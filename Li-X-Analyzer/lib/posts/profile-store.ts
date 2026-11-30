import { db, ensureSchema } from "../db";
import { getConnection, getState } from "../connections";
import { addComments } from "../comments/store";
import type { LinkedinConn } from "../comments/linkedin";
import { recordSnapshots, type SnapshotInput } from "../pulse/store";
import { linkedinCanReadComments, linkedinCanReadPosts, linkedinComments, linkedinDailyMetrics, linkedinFollowers, linkedinPostMetrics, linkedinPosts, type DailyProfileMetric } from "./linkedin-profile";
import { ProfileApiError, type ProfileAccount, type ProfilePlatform, type ProfilePost, type ProfileSync } from "./profile-types";
import { xPostReplies, xPosts, xProfile, xProfileMentions, xArchiveSearchEnabled } from "./x-profile";

type State = {
  cursor: string | null;
  account: ProfileAccount;
  checkedAt: string;
  oldestId?: string;
  archiveUntil?: string;
  reachedEnd?: boolean;
};
const stateKey = (platform: ProfilePlatform) => `profile:${platform}:timeline`;
const cursorKey = (platform: ProfilePlatform) => stateKey(platform).replace("timeline", "archive");

export async function getProfileState(platform: ProfilePlatform): Promise<State | null> {
  const raw = await getState(stateKey(platform));
  return raw ? JSON.parse(raw) as State : null;
}

async function linkedinConnection() {
  const conn = await getConnection<LinkedinConn>("linkedin");
  if (!conn) throw new ProfileApiError("Connect LinkedIn for profile sync in Settings. Personal post access needs LinkedIn approval.", 409);
  if (conn.expiresAt <= Date.now() / 1000) throw new ProfileApiError("The LinkedIn connection expired. Reconnect in Settings.", 401);
  return conn;
}

async function savePage(platform: ProfilePlatform, posts: ProfilePost[], state: State, archiveKey: string, expectedArchive: string | null, writeArchive: boolean, daily: DailyProfileMetric[]) {
  await ensureSchema();
  const sql = db();
  const saved: SnapshotInput[] = await sql.begin(async (tx): Promise<SnapshotInput[]> => {
    await tx`select pg_advisory_xact_lock(hashtext(${archiveKey}))`;
    if (writeArchive) {
      const [current] = await tx<{ value: string }[]>`select value from sync_state where key = ${archiveKey}`;
      if ((current?.value ?? null) !== expectedArchive) {
        throw new ProfileApiError("Another sync advanced this history. Refresh the page and continue from there.", 409);
      }
      await tx`insert into sync_state (key, value) values (${archiveKey}, ${JSON.stringify(state)})
        on conflict (key) do update set value = excluded.value, updated_at = now()`;
    }
    const stateValue = JSON.stringify(state);
    const updated = await tx`insert into sync_state (key, value) values (${stateKey(platform)}, ${stateValue})
      on conflict (key) do update set value = excluded.value, updated_at = now()
      where (sync_state.value::jsonb->>'checkedAt') <= ${state.checkedAt}
      returning key`;
    if (updated.length && state.account.followers !== undefined) {
      await tx`insert into follower_log (platform, day, total, source)
        values (${platform}, (${state.checkedAt}::timestamptz at time zone 'UTC')::date, ${state.account.followers}, 'profile_api')
        on conflict (platform, day) do update set total = excluded.total, source = excluded.source`;
    }
    if (updated.length && daily.length) {
      const values = JSON.stringify(daily);
      await tx`
        insert into daily_metrics (platform, day, impressions, likes, comments, shares)
        select 'linkedin', day, impressions, likes, comments, shares
        from jsonb_to_recordset(${values}::jsonb) as report(day date, impressions int, likes int, comments int, shares int)
        on conflict (platform, day) do update set
          impressions = coalesce(excluded.impressions, daily_metrics.impressions),
          likes = coalesce(excluded.likes, daily_metrics.likes),
          comments = coalesce(excluded.comments, daily_metrics.comments),
          shares = coalesce(excluded.shares, daily_metrics.shares), updated_at = now()`;
    }
    if (!posts.length) return [];
    const rows = [...new Map(posts.map((p) => [p.externalId, {
      external_id: p.externalId, content: p.text, url: p.url, published_at: p.publishedAt, profile_urn: p.urn ?? null,
      impressions: p.impressions ?? null, likes: p.likes ?? null, comments: p.comments ?? null, shares: p.shares ?? null, engagements: p.engagements ?? null,
    }])).values()];
    const values = JSON.stringify(rows);
    return await tx<SnapshotInput[]>`
      insert into posts (id, platform, external_id, content, url, published_at, profile_urn, profile_synced_at,
                         impressions, likes, comments, shares, engagements, source, state)
      select coalesce(known.id, 'profile_' || ${platform} || '_' || incoming.external_id), ${platform},
             incoming.external_id, incoming.content, incoming.url, incoming.published_at, incoming.profile_urn, ${state.checkedAt}::timestamptz,
             incoming.impressions, incoming.likes, incoming.comments, incoming.shares, incoming.engagements, 'profile_api', 'PUBLISHED'
      from jsonb_to_recordset(${values}::jsonb) as incoming(
        external_id text, content text, url text, published_at timestamptz, profile_urn text, impressions int, likes int, comments int, shares int, engagements int)
      left join lateral (
        select p.id from posts p
        where p.platform = ${platform} and (p.external_id in (incoming.external_id, case when p.platform = 'linkedin' then 'li_' || incoming.external_id end) or p.url = incoming.url)
        order by (p.profile_synced_at is not null) desc, (p.channel_id is not null) desc, (p.impressions is not null) desc, p.id limit 1
      ) known on true
      on conflict (id) do update set
        external_id = excluded.external_id, content = coalesce(nullif(excluded.content, ''), posts.content),
        url = excluded.url, published_at = excluded.published_at, profile_urn = coalesce(excluded.profile_urn, posts.profile_urn),
        profile_synced_at = excluded.profile_synced_at, state = 'PUBLISHED', updated_at = now(),
        impressions = coalesce(excluded.impressions, posts.impressions), likes = coalesce(excluded.likes, posts.likes),
        comments = coalesce(excluded.comments, posts.comments), shares = coalesce(excluded.shares, posts.shares),
        engagements = coalesce(excluded.engagements, posts.engagements)
      where posts.profile_synced_at is null or posts.profile_synced_at <= excluded.profile_synced_at
      returning id as "postId", impressions, likes, comments, shares, clicks`;
  });
  await recordSnapshots(saved.filter((p) => p.impressions !== null)).catch(() => undefined);
  return saved.length;
}

export async function syncProfile(platform: ProfilePlatform, older: boolean): Promise<ProfileSync> {
  const checkedAt = new Date().toISOString();
  const key = cursorKey(platform);
  const raw = await getState(key);
  const archive = raw ? JSON.parse(raw) as State : null;
  const warnings: string[] = [];

  const conn = platform === "linkedin" ? await linkedinConnection() : null;
  if (conn && !linkedinCanReadPosts(conn)) {
    throw new ProfileApiError("LinkedIn enabled sign-in but personal post read access is missing. Get approval for r_member_social and reconnect for profile sync in Settings.", 403);
  }
  const account: ProfileAccount = conn ? { id: conn.personUrn, name: conn.name } : await xProfile();
  const same = archive?.account.id === account.id;
  const canContinueArchive = platform === "x" && xArchiveSearchEnabled() && same && archive.oldestId && !archive.reachedEnd;
  if (older && (!same || (!archive.cursor && !canContinueArchive))) throw new ProfileApiError("Start with Sync latest posts before loading older pages.", 409);
  const cursor = older && same ? archive.cursor : null;
  const writeArchive = older || !same;
  const archiveUntil = older && same && platform === "x" ? archive.archiveUntil ?? (!cursor ? archive.oldestId : undefined) : undefined;
  let page;
  let daily: DailyProfileMetric[] = [];
  if (conn) {
    const signal = AbortSignal.timeout(18_000);
    page = await linkedinPosts(conn, cursor, signal);
    const canReadMetrics = conn.scopes?.includes("r_member_postAnalytics");
    const canReadFollowers = conn.scopes?.includes("r_member_profileAnalytics");

    if (!canReadMetrics) warnings.push("LinkedIn post metrics need approval for r_member_postAnalytics.");
    if (!canReadFollowers) warnings.push("LinkedIn follower counts need approval for r_member_profileAnalytics.");

    const accountDaily = canReadMetrics && !older ? linkedinDailyMetrics(conn, new Date(checkedAt), signal) : null;
    const followers = canReadFollowers
      ? linkedinFollowers(conn, signal).catch(() => { warnings.push("LinkedIn follower totals were unavailable. Check r_member_profileAnalytics and API quota."); return undefined; })
      : Promise.resolve(undefined);
    let incomplete = false;
    if (canReadMetrics) {
      for (let i = 0; i < page.posts.length; i += 3) {
        if (signal.aborted) { incomplete = true; break; }
        await Promise.all(page.posts.slice(i, i + 3).map(async (post) => {
          const result = await linkedinPostMetrics(conn, post.urn!, signal);
          Object.assign(post, result.metrics);
          incomplete ||= result.incomplete;
        }));
      }
    }
    if (incomplete) warnings.push("Some LinkedIn metrics were unavailable. Check r_member_postAnalytics and API quota.");
    account.followers = await followers;
    const dailyResult = await accountDaily;
    if (dailyResult?.incomplete) warnings.push("Some LinkedIn daily totals were unavailable.");
    daily = dailyResult?.daily ?? [];
  } else {
    const xPage = await xPosts(account, cursor, archiveUntil);
    if (xPage.partial) warnings.push("X returned a partial page. Some posts or fields may be missing.");
    page = xPage;
  }
  if (page.cursor && page.cursor === cursor) throw new ProfileApiError("The platform repeated the same page cursor. Try syncing again later.", 502);
  const state: State = { account, checkedAt, cursor: page.cursor };
  if (platform === "x") {
    const ids = page.posts.map((post) => post.externalId);
    if (same && archive.oldestId) ids.push(archive.oldestId);
    state.oldestId = ids.sort((a, b) => a.length - b.length || a.localeCompare(b))[0];
    state.archiveUntil = archiveUntil;
    state.reachedEnd = Boolean(archiveUntil && !page.cursor);
  }
  const saved = await savePage(platform, page.posts, state, key, raw, writeArchive, daily);
  return { synced: saved, next: hasHistory(platform, writeArchive ? state : archive), account, warnings };
}

function hasHistory(platform: ProfilePlatform, state: State) {
  return Boolean((state.cursor && (!state.archiveUntil || xArchiveSearchEnabled()))
    || (platform === "x" && xArchiveSearchEnabled() && state.oldestId && !state.reachedEnd));
}

export async function profileHistoryAvailable(platform: ProfilePlatform) {
  const raw = await getState(cursorKey(platform));
  return raw ? hasHistory(platform, JSON.parse(raw) as State) : false;
}

export async function syncPostConversation(postId: string, cursor: string | null, parentId?: string) {
  await ensureSchema();
  const sql = db();
  const [post] = await sql<{ platform: ProfilePlatform; external_id: string | null; profile_urn: string | null }[]>`
    select platform, external_id, profile_urn from posts where id = ${postId} and state = 'PUBLISHED'`;
  if (!post) throw new ProfileApiError("That post could not be found.", 404);
  let page;
  if (post.platform === "x") {
    if (!post.external_id) throw new ProfileApiError("This X post has no platform ID. Sync its profile first.", 409);
    page = await xPostReplies(await xProfile(), post.external_id, postId, cursor);
  } else {
    const conn = await linkedinConnection();
    if (!linkedinCanReadComments(conn)) throw new ProfileApiError("LinkedIn comments need approval for r_member_social_feed. Reconnect for profile sync in Settings after approval.", 403);
    if (!post.profile_urn) throw new ProfileApiError("Sync this LinkedIn post from Profile sync first.", 409);
    if (cursor && !/^\d{1,10}$/.test(cursor)) throw new ProfileApiError("That comment cursor is invalid. Load the latest comments again.", 400);
    let parent: string | undefined;
    if (parentId) {
      const [row] = await sql<{ comment_url: string | null }[]>`select comment_url from comments where id = ${parentId} and post_id = ${postId} and source = 'linkedin_api'`;
      parent = row?.comment_url ? new URL(row.comment_url).searchParams.get("commentUrn") ?? undefined : undefined;
      if (!parent) throw new ProfileApiError("That LinkedIn comment thread could not be found.", 404);
    }
    page = await linkedinComments(conn, post.profile_urn, postId, cursor, parent);
  }
  const result = await addComments(page.comments, true);
  return { fetched: page.comments.length, added: result.added, next: page.next, partial: "partial" in page && page.partial === true };
}

export async function syncProfileMentions(cursor: string | null) {
  await ensureSchema();
  const page = await xProfileMentions(await xProfile(), cursor, async (ids) => {
    if (!ids.length) return new Map();
    const rows = await db()<{ id: string; external_id: string }[]>`select distinct on (external_id) id, external_id from posts
      where platform = 'x' and external_id = any(${ids}) order by external_id, profile_synced_at desc nulls last, id`;
    return new Map(rows.map((row) => [row.external_id, row.id]));
  });
  const result = await addComments(page.comments, true);
  return { fetched: page.comments.length, added: result.added, next: page.next, partial: page.partial };
}
