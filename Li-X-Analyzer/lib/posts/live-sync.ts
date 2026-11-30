import { db, ensureSchema } from "../db.ts";
import { externalId } from "../ids.ts";
import { fetchLinkedInPost } from "./linkedin.ts";

/**
 * Hybrid live sync engine for X and LinkedIn.
 *
 * Works with zero API keys via public routes:
 *  - X: profile HTML via reader (exact views/replies/reposts/likes per post),
 *    tweet text via oEmbed, timestamps decoded from Snowflake IDs.
 *  - LinkedIn: recent posts discovered through search engines, then each post
 *    fetched via the social crawler (exact text, timestamp, reactions, comments),
 *    plus public comment extraction for networking analysis.
 *
 * If official API keys are present they take priority (X bearer token, LinkedIn
 * OAuth), handled by profile-store.ts.
 */

const READER = "https://r.jina.ai/";
const X_PROFILE = process.env.X_HANDLE || "nishantabanik81";
const LI_SLUG = process.env.LINKEDIN_SLUG || "nishantabanik";

export type LiveTweet = {
  externalId: string;
  url: string;
  content: string;
  publishedAt: string;
  impressions: number;
  likes: number;
  replies: number;
  reposts: number;
};

export type LiveLinkedInPost = {
  externalId: string;
  url: string;
  content: string;
  publishedAt: string;
  likes: number | null;
  comments: number | null;
};

export type LiveComment = {
  platform: "x" | "linkedin";
  externalId: string;
  authorName: string;
  authorUrl: string | null;
  authorHandle: string | null;
  body: string;
  commentedAt: Date;
  postUrl: string;
  likes: number | null;
};

const num = (raw: string | undefined) => (raw ? Number(raw.replace(/,/g, "")) || 0 : 0);

async function reader(url: string, timeoutMs = 45_000, format: "html" | "markdown" = "html"): Promise<string | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(READER + url, {
        // HTML is required for the X profile (markdown drops articles and metrics);
        // markdown is what the LinkedIn post/comment parser expects.
        headers: format === "html" ? { "X-Return-Format": "html" } : {},
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) return await res.text();
    } catch {
      // retry once
    }
  }
  return null;
}

/** X Snowflake -> publish timestamp (ms). */
function snowflakeTime(id: string): string {
  const ms = Number((BigInt(id) >> 22n) + 1288834974657n);
  return new Date(ms).toISOString();
}

/** React-tweet's official syndication token. */
function syndicationToken(id: string): string {
  return (Number(id) / 1e15 * Math.PI).toString(6 ** 2).replace(/(0+|\.)/g, "");
}

/** Fetch text, date and exact engagement for one tweet (likes + replies) without keys. */
async function tweetMetrics(id: string): Promise<{ likes: number; replies: number; text: string; createdAt: string | null; author: string | null } | null> {
  try {
    const res = await fetch(
      `https://cdn.syndication.twimg.com/tweet-result?id=${id}&lang=en&token=${syndicationToken(id)}`,
      { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" }, signal: AbortSignal.timeout(8_000) }
    );
    if (!res.ok) return null;
    const j = await res.json() as { favorite_count?: number; conversation_count?: number; text?: string; created_at?: string; user?: { screen_name?: string } };
    return {
      likes: j.favorite_count ?? 0,
      replies: j.conversation_count ?? 0,
      text: (j.text ?? "").replace(/\s*https:\/\/t\.co\/\w+$/, "").trim(),
      createdAt: j.created_at ?? null,
      author: j.user?.screen_name ?? null,
    };
  } catch {
    return null;
  }
}

async function tweetText(url: string): Promise<string> {
  try {
    const res = await fetch(`https://publish.twitter.com/oembed?url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(8_000) });
    if (!res.ok) return "";
    const j = await res.json() as { html?: string };
    const p = j.html?.match(/<p[^>]*>([\s\S]*?)<\/p>/);
    if (!p) return "";
    return p[1]
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<a[^>]*pic\.twitter\.com[^<]*<\/a>/gi, "")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();
  } catch {
    return "";
  }
}

/** Discover the user's recent LinkedIn posts through search engines (no login). */
async function discoverLinkedInPosts(): Promise<string[]> {
  const urls: string[] = [];
  const seen = new Set<string>();
  const add = (u: string) => {
    const clean = u.replace(/[),.]+$/, "").trim();
    if (!clean.includes("/posts/") && !clean.includes("/feed/update/")) return;
    const key = externalId(clean) || clean;
    if (seen.has(key)) return;
    seen.add(key);
    urls.push(clean);
  };

  const queries = [
    `site:linkedin.com/posts/nishantabanik linkedin.com/posts`,
    `"linkedin.com/posts/nishantabanik"`,
    `site:linkedin.com "nishantabanik_" "activity-" OR "share-"`,
  ];
  for (const q of queries) {
    try {
      const res = await fetch(
        `https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}`,
        { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" }, signal: AbortSignal.timeout(15_000) }
      );
      if (!res.ok) continue;
      const html = await res.text();
      for (const m of html.matchAll(/uddg=([^&"']+)&/g)) {
        const u = decodeURIComponent(decodeURIComponent(m[1]));
        if (u.startsWith("http")) add(u);
      }
      for (const m of html.matchAll(/https:\/\/www\.linkedin\.com\/posts\/[a-z0-9_-]+[^"'\s<)]+/g)) add(m[0]);
    } catch {
      // try next engine
    }
  }
  return urls;
}

/** Parse the reader's public LinkedIn post page: text, author, timestamp, comment bodies. */
async function linkedInPostWithComments(url: string): Promise<{
  info: Awaited<ReturnType<typeof fetchLinkedInPost>> | null;
  comments: LiveComment[];
}> {
  const md = await reader(url, 45_000, "markdown");
  const comments: LiveComment[] = [];
  let info: Awaited<ReturnType<typeof fetchLinkedInPost>> | null = null;

  // Post itself: exact data via the crawler (JSON-LD) is most reliable.
  const fetched = await fetchLinkedInPost(url);
  if (fetched.ok) info = fetched;

  if (md) {
    // Published time from reader ("Published Time: 2026-11-04T15:23:29.481Z")
    const pub = md.match(/Published Time:\s*(\d{4}-\d{2}-\d{2}T[\d:.]+Z)/)?.[1];
    if (pub && info && !info.published_at) info.published_at = pub;
    if (pub && !info) {
      info = { ok: true, content: "", url, published_at: pub };
    }

    // Comments: each block after "Report this comment" holds the comment body,
    // the author name precedes the marker ("NAME  2mo  |").
    const chunks = md.split("Report this comment");
    for (let i = 1; i < chunks.length; i++) {
      const chunk = chunks[i];
      const body = chunk.match(/\)\s*\n\n([^|]{5,600}?)(?=\n\n\||\n\n\*|$)/)?.[1];
      const prev = chunks[i - 1].slice(-500);
      const author = prev.match(/\[([A-Z][^|\]]{2,60})\]\(https:\/\/(?:[a-z]{2}\.)?linkedin\.com\/in\/([\w-]+)[^)]*public_post_comment_actor-name\)/);
      const ago = prev.match(/(\d+\s?(?:d|w|mo|y))\s*(?:\||\n)/)?.[1];
      if (!body) continue;
      const bodyText = body.trim();
      if (!bodyText || bodyText.startsWith("[")) continue;
      const commentedAt = ago ? relativeToDate(ago, new Date(info?.published_at ?? Date.now())) : new Date();
      comments.push({
        platform: "linkedin",
        externalId: `${LI_SLUG}-cmt-${i}-${externalId(url) ?? i}`,
        authorName: author?.[1]?.trim() ?? "LinkedIn member",
        authorUrl: author ? `https://www.linkedin.com/in/${author[2]}` : null,
        authorHandle: author?.[2] ?? null,
        body: bodyText,
        commentedAt,
        postUrl: url,
        likes: null,
      });
    }
  }
  return { info, comments };
}

function relativeToDate(ago: string, base: Date): Date {
  const m = ago.match(/(\d+)\s?(d|w|mo|y)/);
  if (!m) return base;
  const n = Number(m[1]);
  const d = new Date(base);
  if (m[2] === "d") d.setDate(d.getDate() - n);
  if (m[2] === "w") d.setDate(d.getDate() - n * 7);
  if (m[2] === "mo") d.setMonth(d.getMonth() - n);
  if (m[2] === "y") d.setFullYear(d.getFullYear() - n);
  return d;
}

async function saveXPost(t: LiveTweet): Promise<void> {
  const sql = db();
  const postId = `x_${t.externalId}`;
  const day = t.publishedAt.slice(0, 10);
  await sql`
    insert into posts (
      id, external_id, platform, content, published_at, state, url, source,
      impressions, likes, comments, shares, engagements, profile_synced_at, updated_at
    ) values (
      ${postId}, ${t.externalId}, 'x', ${t.content}, ${t.publishedAt}, 'PUBLISHED', ${t.url}, 'x_live',
      ${t.impressions}, ${t.likes}, ${t.replies}, ${t.reposts}, ${t.likes + t.replies + t.reposts}, now(), now()
    )
    on conflict (id) do update set
      content = excluded.content,
      published_at = excluded.published_at,
      url = excluded.url,
      impressions = greatest(posts.impressions, excluded.impressions),
      likes = greatest(posts.likes, excluded.likes),
      comments = greatest(posts.comments, excluded.comments),
      shares = greatest(posts.shares, excluded.shares),
      engagements = greatest(posts.engagements, excluded.engagements),
      profile_synced_at = now(),
      updated_at = now()`;
  await sql`
    insert into daily_metrics (platform, day, impressions, engagements, likes, comments, shares, clicks)
    values ('x', ${day}, ${t.impressions}, ${t.likes + t.replies + t.reposts}, ${t.likes}, ${t.replies}, ${t.reposts}, 0)
    on conflict (platform, day) do update set
      impressions = greatest(daily_metrics.impressions, excluded.impressions),
      engagements = greatest(daily_metrics.engagements, excluded.engagements),
      likes = greatest(daily_metrics.likes, excluded.likes),
      comments = greatest(daily_metrics.comments, excluded.comments),
      shares = greatest(daily_metrics.shares, excluded.shares)`;
}

async function saveLinkedInPost(p: LiveLinkedInPost, comments: LiveComment[]): Promise<void> {
  const sql = db();
  const postId = `li_${p.externalId}`;
  const day = p.publishedAt.slice(0, 10);
  const engagements = (p.likes ?? 0) + (p.comments ?? 0);
  await sql`
    insert into posts (
      id, external_id, platform, content, published_at, state, url, source,
      impressions, likes, comments, shares, engagements, profile_synced_at, updated_at
    ) values (
      ${postId}, ${p.externalId}, 'linkedin', ${p.content}, ${p.publishedAt}, 'PUBLISHED', ${p.url}, 'li_live',
      ${null}, ${p.likes ?? 0}, ${p.comments ?? 0}, 0, ${engagements}, now(), now()
    )
    on conflict (id) do update set
      content = excluded.content,
      published_at = excluded.published_at,
      url = excluded.url,
      likes = greatest(posts.likes, excluded.likes),
      comments = greatest(posts.comments, excluded.comments),
      engagements = greatest(posts.engagements, excluded.engagements),
      profile_synced_at = now(),
      updated_at = now()`;
  await sql`
    insert into daily_metrics (platform, day, impressions, engagements, likes, comments, shares, clicks)
    values ('linkedin', ${day}, 0, ${engagements}, ${p.likes ?? 0}, ${p.comments ?? 0}, 0, 0)
    on conflict (platform, day) do update set
      impressions = greatest(daily_metrics.impressions, excluded.impressions),
      engagements = greatest(daily_metrics.engagements, excluded.engagements),
      likes = greatest(daily_metrics.likes, excluded.likes),
      comments = greatest(daily_metrics.comments, excluded.comments)`;
  for (const c of comments) {
    await sql`
      insert into comments (id, platform, post_id, external_id, author_name, author_handle, author_url, body, commented_at, source, status, comment_url, likes)
      values (${c.externalId}, 'linkedin', ${postId}, ${c.externalId}, ${c.authorName}, ${c.authorHandle}, ${c.authorUrl}, ${c.body}, ${c.commentedAt}, 'linkedin_api', 'new', ${c.postUrl}, ${c.likes})
      on conflict (platform, external_id) do update set
        body = excluded.body,
        author_name = excluded.author_name,
        author_url = excluded.author_url,
        likes = greatest(comments.likes, excluded.likes),
        commented_at = excluded.commented_at`;
  }
}

export async function syncLiveX(username = X_PROFILE, urls?: string[]): Promise<{ synced: number; source: string; error?: string }> {
  await ensureSchema();
  // Per-post engagement read from the profile HTML when X renders it (views, reposts).
  const shown = new Map<string, { views: number; replies: number; reposts: number; likes: number }>();
  const ids: string[] = [];
  const add = (id: string | undefined) => { if (id && /^\d{10,22}$/.test(id) && !ids.includes(id)) ids.push(id); };
  // Fix: X's logged-out page has no <article> metrics most of the time, so post IDs are taken from status links
  // in either HTML or markdown, and text/date/likes/replies come from the public syndication endpoint.
  for (const u of urls ?? []) add(u.match(/\/status(?:es)?\/(\d+)/)?.[1]);
  if (!urls?.length) {
    const own = new RegExp(`/${username}/status/(\\d+)`, "gi");
    const html = await reader(`https://x.com/${username}`, 60_000);
    for (const art of html?.split(/<article\b/).slice(1) ?? []) {
      const id = art.match(/\/status\/(\d+)/)?.[1];
      if (!id) continue;
      shown.set(id, {
        views: num(art.match(/aria-label="([\d,]+) views"/i)?.[1]),
        replies: num(art.match(/aria-label="([\d,]+) Repl(?:y|ies)/i)?.[1]),
        reposts: num(art.match(/aria-label="([\d,]+) reposts?/i)?.[1]),
        likes: num(art.match(/aria-label="([\d,]+) Likes?/i)?.[1]),
      });
    }
    for (const m of html?.matchAll(own) ?? []) add(m[1]);
    if (!ids.length) {
      const md = await reader(`https://x.com/${username}`, 60_000, "markdown");
      for (const m of md?.matchAll(own) ?? []) add(m[1]);
    }
    if (!ids.length) return { synced: 0, source: "reader", error: `We could not read any posts from the public X profile @${username}. X may be blocking logged-out reads right now. Paste post URLs below, or add X API keys in Settings.` };
  }
  let synced = 0;
  for (const id of ids.slice(0, 40)) {
    const exact = await tweetMetrics(id);
    if (exact?.author && exact.author.toLowerCase() !== username.toLowerCase()) continue;
    const s = shown.get(id);
    const url = `https://x.com/${username}/status/${id}`;
    const text = exact?.text || await tweetText(url);
    const tweet: LiveTweet = {
      externalId: id,
      url,
      content: text || `Post on X (@${username})`,
      publishedAt: exact?.createdAt ?? snowflakeTime(id),
      impressions: s?.views ?? 0,
      likes: exact?.likes ?? s?.likes ?? 0,
      replies: exact?.replies ?? s?.replies ?? 0,
      reposts: s?.reposts ?? 0,
    };
    await saveXPost(tweet);
    synced++;
  }
  return { synced, source: "reader+syndication" };
}

export async function syncLiveLinkedIn(opts?: {
  urls?: string[];
  daysBack?: number;
  withComments?: boolean;
}): Promise<{ synced: number; comments: number; source: string; error?: string }> {
  await ensureSchema();
  const daysBack = opts?.daysBack ?? 120;
  const cutoff = Date.now() - daysBack * 86_400_000;

  // 1. Discover recent post URLs (search engines index LinkedIn posts quickly).
  const discovered = opts?.urls?.length ? opts.urls : await discoverLinkedInPosts();

  // 2. Also refresh known posts from the database in the window.
  const sql = db();
  const known = await sql<{ url: string }[]>`
    select distinct url from posts
    where platform = 'linkedin' and url like '%linkedin.com%'
      and published_at is not null and published_at > now() - interval '120 days'
    order by url`;
  const allUrls = [...new Set([...discovered, ...known.map((k) => k.url)])].filter(Boolean);

  let synced = 0;
  let commentCount = 0;
  let idx = 0;
  for (const url of allUrls) {
    idx++;
    // Small concurrency: 3 at a time keeps us fast but polite.
    const batch = [url];
    while (batch.length < 3 && idx < allUrls.length) {
      idx++;
      batch.push(allUrls[idx]);
    }
    const results = await Promise.all(batch.map((u) => linkedInPostWithComments(u).catch(() => ({ info: null, comments: [] as LiveComment[] }))));
    for (let b = 0; b < batch.length; b++) {
      const res = results[b];
      if (!res.info?.ok || !res.info.content) continue;
      const published = res.info.published_at ? new Date(res.info.published_at).getTime() : 0;
      if (published && published < cutoff) continue;
      const ext = res.info.external_id || externalId(res.info.url);
      if (!ext) continue;
      const post: LiveLinkedInPost = {
        externalId: ext,
        url: res.info.url,
        content: res.info.content,
        publishedAt: res.info.published_at || new Date().toISOString(),
        likes: res.info.likes ?? null,
        comments: res.info.comments ?? null,
      };
      await saveLinkedInPost(post, opts?.withComments === false ? [] : res.comments);
      synced++;
      commentCount += res.comments.length;
    }
    if (idx >= 24) break; // cap per run: discovery + refresh across sessions
  }
  return { synced, comments: commentCount, source: discovered.length ? "search+rawler" : "crawler" };
}

/** Refresh engagement numbers on all recent LinkedIn posts already in the DB. */
export async function refreshLinkedInMetrics(limit = 30): Promise<number> {
  await ensureSchema();
  const sql = db();
  const rows = await sql<{ id: string; url: string }[]>`
    select id, url from posts
    where platform = 'linkedin' and url like '%linkedin.com%'
    order by published_at desc nulls last
    limit ${limit}`;
  let updated = 0;
  for (const r of rows) {
    const info = await fetchLinkedInPost(r.url).catch(() => null);
    if (!info?.ok) continue;
    const likes = info.likes ?? null;
    const comments = info.comments ?? null;
    const engagements = likes != null || comments != null ? (likes ?? 0) + (comments ?? 0) : null;
    await sql`
      update posts set
        likes = coalesce(${likes}, likes),
        comments = coalesce(${comments}, comments),
        engagements = coalesce(${engagements}, engagements),
        updated_at = now()
      where id = ${r.id}`;
    updated++;
  }
  return updated;
}
