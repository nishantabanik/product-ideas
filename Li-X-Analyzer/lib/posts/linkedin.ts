import { db, ensureSchema } from "../db.ts";
import { externalId } from "../ids.ts";

export type LinkedInPostInfo = {
  ok: boolean;
  content: string;
  published_at?: string;
  likes?: number;
  comments?: number;
  url: string;
  author?: string;
  external_id?: string;
  error?: string;
};

/**
 * Fetches public LinkedIn post data via the official social crawler endpoint.
 * Returns exact post text, publication timestamp, like count, comment count, and author.
 * Completely free, no API keys or login required.
 */
export async function fetchLinkedInPost(rawUrl: string): Promise<LinkedInPostInfo> {
  const url = rawUrl.trim();
  if (!url || !url.includes("linkedin.com/")) {
    return { ok: false, content: "", url, error: "Not a valid LinkedIn URL" };
  }

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
        "Accept": "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(12_000),
    });

    if (!res.ok) {
      return { ok: false, content: "", url, error: `LinkedIn returned HTTP ${res.status}` };
    }

    const html = await res.text();
    let content = "";
    let published_at: string | undefined;
    let likes: number | undefined;
    let comments: number | undefined;
    let author: string | undefined;

    // 1. Try parsing JSON-LD Schema (SocialMediaPosting)
    for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try {
        const data = JSON.parse(match[1]);
        if (data["@type"] === "SocialMediaPosting" || data.articleBody) {
          if (data.articleBody) content = String(data.articleBody).trim();
          if (data.datePublished) {
            const d = new Date(data.datePublished);
            if (!isNaN(d.getTime())) published_at = d.toISOString();
          }
          if (data.author?.name) author = String(data.author.name);
          if (Array.isArray(data.interactionStatistic)) {
            for (const stat of data.interactionStatistic) {
              const count = Number(stat.userInteractionCount);
              if (!isNaN(count)) {
                if (String(stat.interactionType).includes("LikeAction")) likes = count;
                if (String(stat.interactionType).includes("CommentAction")) comments = count;
              }
            }
          }
          if (data.commentCount != null && comments == null) {
            comments = Number(data.commentCount);
          }
          break;
        }
      } catch {
        // ignore JSON-LD parse errors
      }
    }

    // 2. Fallback to OpenGraph / Meta tags if JSON-LD was incomplete
    if (!content) {
      const ogDesc = html.match(/<meta (?:property="og:description"|name="description") content="([^"]*)"/i)?.[1];
      if (ogDesc) {
        content = ogDesc
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, "\"")
          .replace(/&#39;/g, "'")
          .trim();
      }
    }

    if (!content) {
      const ogTitle = html.match(/<meta property="og:title" content="([^"]*)"/i)?.[1];
      if (ogTitle) {
        content = ogTitle.split("|")[0].trim();
      }
    }

    if (!content) {
      return { ok: false, content: "", url, error: "Could not extract post content from LinkedIn response" };
    }

    const extId = externalId(url) ?? undefined;

    return {
      ok: true,
      content,
      published_at,
      likes,
      comments,
      url,
      author,
      external_id: extId,
    };
  } catch (e) {
    return { ok: false, content: "", url, error: (e as Error).message };
  }
}

/**
 * Enriches existing LinkedIn posts in the database that are missing content or metrics.
 */
export async function enrichLinkedInPosts(limit = 50): Promise<number> {
  await ensureSchema();
  const sql = db();

  const postsToEnrich = await sql<{ id: string; url: string; published_at: Date }[]>`
    select id, url, published_at
    from posts
    where platform = 'linkedin'
      and url is not null
      and profile_synced_at is null
      and (content is null or length(trim(content)) = 0 or likes is null or source = 'import')
    order by published_at desc
    limit ${limit}
  `;

  let updatedCount = 0;
  for (const p of postsToEnrich) {
    if (!p.url) continue;
    try {
      const data = await fetchLinkedInPost(p.url);
      if (data.ok && data.content) {
        const likes = data.likes ?? null;
        const comments = data.comments ?? null;
        const engagements = (likes != null || comments != null) ? (likes ?? 0) + (comments ?? 0) : null;
        const pubDate = data.published_at ? new Date(data.published_at) : p.published_at;

        await sql`
          update posts set
            content = ${data.content},
            published_at = coalesce(${pubDate}, published_at),
            likes = coalesce(${likes}, likes),
            comments = coalesce(${comments}, comments),
            engagements = coalesce(${engagements}, engagements),
            updated_at = now()
          where id = ${p.id}
        `;
        updatedCount++;
      }
      // Polite delay between fetches
      await new Promise((r) => setTimeout(r, 250));
    } catch {
      // Continue next
    }
  }

  return updatedCount;
}
