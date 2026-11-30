import { apiBase, version, type LinkedinConn } from "../comments/linkedin.ts";
import type { NewComment } from "../comments/types.ts";
import { metric, ProfileApiError, timestamp, type ProfilePost } from "./profile-types.ts";

type Paging = { total?: number; links?: { rel: string; href: string }[] };
type LinkedInPage<T> = { elements: T[]; paging?: Paging };
type MemberPost = { id: string; author: string; lifecycleState: string; commentary?: string; publishedAt?: number; createdAt?: number };
type MemberComment = {
  id: string;
  actor?: string;
  object?: string;
  commentUrn?: string;
  created?: { time?: number };
  message?: { text?: string };
  likesSummary?: { totalLikes?: number };
};

const PAGE_SIZE = 10;
const POST_URN = /^urn:li:(ugcPost|share):(\d+)$/;
const COMMENT_URN = /^urn:li:comment:\(urn:li:(?:activity|ugcPost|share):\d+,\d+\)$/;

export const linkedinCanReadPosts = (conn: LinkedinConn) => conn.scopes?.includes("r_member_social") === true;
export const linkedinCanReadComments = (conn: LinkedinConn) => conn.scopes?.includes("r_member_social_feed") === true;

async function read<T>(conn: LinkedinConn, path: string, permission: string, signal = AbortSignal.timeout(12_000), finder = false) {
  if (conn.expiresAt <= Date.now() / 1000) throw new ProfileApiError("The LinkedIn connection expired. Reconnect in Settings.", 401);
  const res = await fetch(apiBase() + "/rest/" + path, {
    headers: {
      authorization: `Bearer ${conn.accessToken}`,
      "linkedin-version": version(),
      "x-restli-protocol-version": "2.0.0",
      ...(finder ? { "x-restli-method": "FINDER" } : {}),
    },
    redirect: "error",
    cache: "no-store",
    signal,
  });
  if (res.status === 401) throw new ProfileApiError("LinkedIn rejected the token. Reconnect in Settings.", 401);
  if (res.status === 403) throw new ProfileApiError(`LinkedIn denied access. Check approval for ${permission} in the developer portal, then reconnect in Settings.`, 403);
  if (res.status === 429) throw new ProfileApiError("LinkedIn's API limit was reached. Try again later.", 429);
  if (!res.ok) throw new ProfileApiError(`LinkedIn returned HTTP ${res.status}. Check the API version and app access in Settings.`, res.status);
  return await res.json() as T;
}

function nextOffset(paging: Paging | undefined, start: number, count: number) {
  const link = paging?.links?.find((entry) => entry.rel === "next");
  if (link) {
    const next = Number(new URL(link.href, apiBase()).searchParams.get("start"));
    if (Number.isSafeInteger(next) && next > start) return String(next);
  }
  if (paging?.total !== undefined && start + count < paging.total) return String(start + count);
  return null;
}

export async function linkedinPosts(conn: LinkedinConn, cursor: string | null, signal?: AbortSignal) {
  const start = Number(cursor ?? 0);
  const query = new URLSearchParams({ q: "author", author: conn.personUrn, sortBy: "CREATED", count: String(PAGE_SIZE), start: String(start) });
  const page = await read<LinkedInPage<MemberPost>>(conn, `posts?${query}`, "r_member_social", signal, true);
  const posts = page.elements.flatMap((p): ProfilePost[] => {
    const id = POST_URN.exec(p.id)?.[2];
    const publishedAt = timestamp(p.publishedAt ?? p.createdAt);
    if (!id || !publishedAt || p.author !== conn.personUrn || p.lifecycleState !== "PUBLISHED") return [];
    return [{ externalId: id, urn: p.id, url: `https://www.linkedin.com/feed/update/${p.id}/`, text: p.commentary ?? "", publishedAt }];
  });
  return { posts, cursor: nextOffset(page.paging, start, PAGE_SIZE) };
}

const METRICS = { IMPRESSION: "impressions", REACTION: "likes", COMMENT: "comments", RESHARE: "shares" } as const;

export async function linkedinPostMetrics(conn: LinkedinConn, urn: string, signal?: AbortSignal) {
  const match = POST_URN.exec(urn);
  if (!match) throw new ProfileApiError("Sync this LinkedIn post from Profile sync first.", 409);
  const entity = `(${match[1] === "ugcPost" ? "ugc" : "share"}:${encodeURIComponent(urn)})`;
  const stats = await Promise.allSettled(Object.entries(METRICS).map(async ([key, field]) => {
    const data = await read<LinkedInPage<{ count?: number }>>(conn, `memberCreatorPostAnalytics?q=entity&entity=${entity}&queryType=${key}&aggregation=TOTAL`, "r_member_postAnalytics", signal, true);
    return [field, metric(data.elements[0]?.count)] as const;
  }));
  const metrics: Partial<ProfilePost> = Object.fromEntries(stats.flatMap((s) => s.status === "fulfilled" && s.value[1] !== undefined ? [s.value] : []));
  if (metrics.likes !== undefined && metrics.comments !== undefined && metrics.shares !== undefined) {
    metrics.engagements = metric(metrics.likes + metrics.comments + metrics.shares);
  }
  return { metrics, incomplete: stats.some((s) => s.status === "rejected") };
}

export async function linkedinFollowers(conn: LinkedinConn, signal?: AbortSignal) {
  const r = await read<LinkedInPage<{ memberFollowersCount?: number }>>(conn, "memberFollowersCount?q=me", "r_member_profileAnalytics", signal, true);
  return metric(r.elements[0]?.memberFollowersCount);
}

export async function linkedinComments(conn: LinkedinConn, urn: string, postId: string, cursor: string | null, parent?: string) {
  if (!POST_URN.test(urn) || (parent !== undefined && !COMMENT_URN.test(parent))) throw new ProfileApiError("Sync this LinkedIn post from Profile sync first.", 409);
  const start = Number(cursor ?? 0);
  const count = 50;
  const page = await read<LinkedInPage<MemberComment>>(conn, `socialActions/${encodeURIComponent(parent ?? urn)}/comments?start=${start}&count=${count}`, "r_member_social_feed");
  const comments = page.elements.flatMap((c): NewComment[] => {
    const thread = c.commentUrn;
    const parentPost = thread?.match(/urn:li:(?:activity|ugcPost|share):\d+/)?.[0] ?? urn;
    if (!/^\d+$/.test(c.id) || c.actor === conn.personUrn) return [];
    const authorId = c.actor?.match(/^urn:li:person:([\w-]+)$/)?.[1];
    const parameters = new URLSearchParams();
    if (thread && COMMENT_URN.test(thread)) parameters.set("commentUrn", thread);
    return [{
      platform: "linkedin", postId, postRef: urn, externalId: c.id,
      authorName: authorId ? `LinkedIn member (${authorId})` : "LinkedIn member",
      authorHandle: null, authorUrl: null, body: c.message?.text || "[Media comment]",
      commentedAt: timestamp(c.created?.time) ?? null, source: "linkedin_api",
      commentUrl: `https://www.linkedin.com/feed/update/${parentPost}/${parameters.size ? `?${parameters}` : ""}`,
      likes: metric(c.likesSummary?.totalLikes) ?? null,
    }];
  });
  return { comments, next: nextOffset(page.paging, start, count) };
}

type ApiDate = { year: number; month: number; day: number };

function dateLiteral(d: Date) {
  return `(day:${d.getUTCDate()},month:${d.getUTCMonth() + 1},year:${d.getUTCFullYear()})`;
}

export type DailyProfileMetric = { day: string; impressions?: number; likes?: number; comments?: number; shares?: number };

export async function linkedinDailyMetrics(conn: LinkedinConn, now: Date, signal?: AbortSignal) {
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const from = new Date(to.getTime() - 30 * 86_400_000);
  const dateRange = `(start:${dateLiteral(from)},end:${dateLiteral(to)})`;
  const results = await Promise.allSettled(Object.entries(METRICS).map(async ([key, field]) => {
    const data = await read<LinkedInPage<{ count?: number; dateRange?: { start?: ApiDate } }>>(conn, `memberCreatorPostAnalytics?q=me&queryType=${key}&aggregation=DAILY&count=30&dateRange=${dateRange}`, "r_member_postAnalytics", signal, true);
    return { field, elements: data.elements };
  }));
  const byDay = new Map<string, DailyProfileMetric>();
  for (const result of results) {
    if (result.status === "rejected") continue;
    const { field, elements } = result.value;
    for (const item of elements) {
      const d = item.dateRange?.start;
      const value = metric(item.count);
      if (!d || value === undefined) continue;
      const date = new Date(Date.UTC(d.year, d.month - 1, d.day));
      if (date < from || date >= to || date.getUTCDate() !== d.day || date.getUTCMonth() + 1 !== d.month) continue;
      const day = date.toISOString().slice(0, 10);
      const row = byDay.get(day) ?? { day };
      row[field] = value;
      byDay.set(day, row);
    }
  }
  return { daily: [...byDay.values()], incomplete: results.some((r) => r.status === "rejected") };
}
