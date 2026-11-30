import { oauth1Header } from "../comments/oauth1.ts";
import { mentionsToComments, xConfigured } from "../comments/x.ts";
import { metric, ProfileApiError, timestamp, type ProfileAccount, type ProfilePost } from "./profile-types.ts";

type User = { id: string; username: string; name: string; public_metrics?: { followers_count?: number; following_count?: number } };
type Tweet = Parameters<typeof mentionsToComments>[0]["tweets"][number] & {
  note_tweet?: { text?: string };
  public_metrics?: { impression_count?: number; like_count?: number; reply_count?: number; retweet_count?: number; quote_count?: number };
};
type Timeline = { data?: Tweet[]; includes?: { users?: User[] }; meta?: { next_token?: string; result_count?: number }; errors?: unknown[] };

const FIELDS = "author_id,created_at,public_metrics,conversation_id,in_reply_to_user_id,referenced_tweets,note_tweet";
const HANDLE = /^[A-Za-z0-9_]{1,15}$/;
const ID = /^\d{1,22}$/;
const xBearer = () => process.env.X_BEARER_TOKEN?.trim() || "";
const xHandle = () => (process.env.X_USERNAME ?? "").trim().replace(/^@/, "");
export const xProfileConfigured = () => xConfigured() || Boolean(xBearer() && HANDLE.test(xHandle()));
export const xArchiveSearchEnabled = () => process.env.X_FULL_ARCHIVE_SEARCH === "1" && Boolean(xBearer());

async function get<T>(path: string, params: Record<string, string>, userContext = false) {
  const url = new URL((process.env.X_API_BASE || "https://api.x.com").replace(/\/$/, "") + path);
  url.search = new URLSearchParams(params).toString();
  let authorization: string;
  if (xConfigured() && (userContext || !xBearer())) {
    authorization = oauth1Header("GET", url.origin + url.pathname, params, {
      key: process.env.X_API_KEY!, secret: process.env.X_API_SECRET!, token: process.env.X_ACCESS_TOKEN!, tokenSecret: process.env.X_ACCESS_SECRET!,
    });
  } else {
    authorization = `Bearer ${xBearer()}`;
  }
  const res = await fetch(url, { headers: { authorization }, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(12_000) });
  if (res.status === 401) throw new ProfileApiError("X rejected the credentials. Check the developer app keys or bearer token in Settings.", 401);
  if (res.status === 402) throw new ProfileApiError("X API credits are unavailable. Check billing and the spending limit in the X developer console.", 402);
  if (res.status === 403) throw new ProfileApiError("X denied this endpoint. Check developer app access, authentication and credits in the developer console.", 403);
  if (res.status === 429) throw new ProfileApiError("X's API limit was reached. Try again later.", 429);
  if (res.status === 404) throw new ProfileApiError("X could not find the requested account or post. Check X_USERNAME and post visibility.", 404);
  if (!res.ok) throw new ProfileApiError(`X returned HTTP ${res.status}. Try again later.`, res.status);
  return await res.json() as T;
}

export async function xProfile(): Promise<ProfileAccount> {
  const handle = xHandle();
  if (handle && !HANDLE.test(handle)) throw new ProfileApiError("Set X_USERNAME to a valid account handle in Settings.", 400);
  if (!xProfileConfigured()) throw new ProfileApiError("Set X_BEARER_TOKEN and X_USERNAME, or the four X user keys. See Settings.", 409);
  const userContext = xConfigured();
  const r = await get<{ data?: User }>(userContext ? "/2/users/me" : `/2/users/by/username/${handle}`, { "user.fields": "public_metrics" }, userContext);
  const u = r.data;
  if (!u || !ID.test(u.id) || !HANDLE.test(u.username)) throw new ProfileApiError("X did not return a usable account. Check the credentials and account.", 502);
  if (handle && u.username.toLowerCase() !== handle.toLowerCase()) throw new ProfileApiError(`The X user keys belong to @${u.username}, but X_USERNAME is @${handle}. Use credentials for the same account.`, 409);
  return { id: u.id, name: u.name, handle: u.username, followers: metric(u.public_metrics?.followers_count), following: metric(u.public_metrics?.following_count) };
}

function requireTimeline(page: Timeline) {
  if (page.errors?.length && !page.data?.length) throw new ProfileApiError("X could not read this feed with the current app access.", 403);
  if (!Array.isArray(page.data) && page.meta?.result_count !== 0) throw new ProfileApiError("X returned an unexpected feed. Try again later.", 502);
  return page;
}

export async function xPosts(account: ProfileAccount, cursor: string | null, archiveUntil?: string) {
  const params: Record<string, string> = { max_results: "100", "tweet.fields": FIELDS };
  let page: Timeline;
  if (archiveUntil) {
    if (!xArchiveSearchEnabled()) throw new ProfileApiError("X full-archive search needs an app bearer token and X_FULL_ARCHIVE_SEARCH=1.", 409);
    params.query = `from:${account.handle}`;
    params.until_id = archiveUntil;
    if (cursor) params.next_token = cursor;
    page = requireTimeline(await get<Timeline>("/2/tweets/search/all", params));
  } else {
    if (cursor) params.pagination_token = cursor;
    page = requireTimeline(await get<Timeline>(`/2/users/${account.id}/tweets`, params, xConfigured()));
  }
  const posts = (page.data ?? []).flatMap((t): ProfilePost[] => {
    const publishedAt = timestamp(t.created_at);
    if (!publishedAt || t.author_id !== account.id || !ID.test(t.id)) return [];
    const m = t.public_metrics;
    const likes = metric(m?.like_count);
    const comments = metric(m?.reply_count);
    const shares = metric(m?.retweet_count);
    const quotes = metric(m?.quote_count);
    return [{
      externalId: t.id, publishedAt, text: t.note_tweet?.text ?? t.text,
      url: `https://x.com/${account.handle}/status/${t.id}`, impressions: metric(m?.impression_count), likes, comments, shares,
      engagements: likes !== undefined && comments !== undefined && shares !== undefined ? metric(likes + comments + shares + (quotes ?? 0)) : undefined,
    }];
  });
  return { posts, cursor: page.meta?.next_token ?? null, partial: Boolean(page.errors?.length) };
}

const commentFields = { "tweet.fields": FIELDS, expansions: "author_id", "user.fields": "name,username" };
function commentPage(account: ProfileAccount, page: Timeline, resolvePost: (id: string) => { id: string } | null) {
  const comments = mentionsToComments({
    tweets: (page.data ?? []).map((t) => ({ ...t, text: t.note_tweet?.text ?? t.text })),
    users: new Map((page.includes?.users ?? []).filter((u) => HANDLE.test(u.username)).map((u) => [u.id, u])),
    newestId: null,
  }, account.id, resolvePost);
  return { comments, next: page.meta?.next_token ?? null, partial: Boolean(page.errors?.length) };
}

export async function xPostReplies(account: ProfileAccount, externalId: string, postId: string, cursor: string | null) {
  if (!ID.test(externalId)) throw new ProfileApiError("This post is missing a valid X ID. Sync it again first.", 409);
  const params: Record<string, string> = { ...commentFields, query: `conversation_id:${externalId} is:reply`, max_results: "100" };
  const full = xArchiveSearchEnabled();
  if (cursor) params.next_token = cursor;
  const page = requireTimeline(await get<Timeline>(`/2/tweets/search/${full ? "all" : "recent"}`, params, !xBearer()));
  page.data = page.data?.filter((t) => t.id !== externalId && t.conversation_id === externalId);
  return commentPage(account, page, (id) => id === externalId ? { id: postId } : null);
}

export async function xProfileMentions(account: ProfileAccount, cursor: string | null, resolvePosts: (ids: string[]) => Promise<Map<string, string>>) {
  const params: Record<string, string> = { ...commentFields, max_results: "100" };
  if (cursor) params.pagination_token = cursor;
  const page = requireTimeline(await get<Timeline>(`/2/users/${account.id}/mentions`, params, xConfigured()));
  const ids = [...new Set((page.data ?? []).flatMap((t) => [t.conversation_id, t.referenced_tweets?.find((ref) => ref.type === "replied_to")?.id]).filter((id): id is string => !!id))];
  const byId = await resolvePosts(ids);
  return commentPage(account, page, (id) => byId.has(id) ? { id: byId.get(id)! } : null);
}
