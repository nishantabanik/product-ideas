import crypto from "crypto";
import { db, ensureSchema } from "@/lib/db";
import { externalId } from "@/lib/ids";

export type IngestPostInput = {
  platform: "linkedin" | "x";
  content: string;
  url?: string | null;
  published_at?: string | Date | null;
  impressions?: number | null;
  likes?: number | null;
  comments?: number | null;
  shares?: number | null;
  engagements?: number | null;
  source?: string;
};

export async function ingestPost(input: IngestPostInput) {
  await ensureSchema();
  const sql = db();

  const platform = input.platform;
  const content = (input.content ?? "").trim();
  const url = (input.url ?? "").trim() || null;
  const pub = input.published_at ? new Date(input.published_at) : new Date();
  const source = input.source ?? "manual";

  const impressions = input.impressions != null ? Math.max(0, Number(input.impressions)) : null;
  const likes = input.likes != null ? Math.max(0, Number(input.likes)) : null;
  const comments = input.comments != null ? Math.max(0, Number(input.comments)) : null;
  const shares = input.shares != null ? Math.max(0, Number(input.shares)) : null;

  const engagements = input.engagements != null
    ? Math.max(0, Number(input.engagements))
    : (likes != null || comments != null || shares != null)
      ? (likes ?? 0) + (comments ?? 0) + (shares ?? 0)
      : null;

  const extId = url ? externalId(url) : null;
  const id = extId ? `${platform}_${extId}` : `man_${platform}_${crypto.randomBytes(8).toString("hex")}`;

  // Check if post already exists by external_id or id or url
  let existingId: string | null = null;
  if (extId) {
    const [row] = await sql<{ id: string }[]>`select id from posts where external_id = ${extId} or id = ${id} limit 1`;
    if (row) existingId = row.id;
  }
  if (!existingId && url) {
    const [row] = await sql<{ id: string }[]>`select id from posts where url = ${url} limit 1`;
    if (row) existingId = row.id;
  }

  if (existingId) {
    await sql`
      update posts set
        content = case when length(${content}) > 0 then ${content} else content end,
        url = coalesce(${url}, url),
        published_at = coalesce(${pub}, published_at),
        impressions = coalesce(${impressions}, impressions),
        likes = coalesce(${likes}, likes),
        comments = coalesce(${comments}, comments),
        shares = coalesce(${shares}, shares),
        engagements = coalesce(${engagements}, engagements),
        source = case when source = 'postiz' then source else ${source} end,
        updated_at = now()
      where id = ${existingId}
    `;
  } else {
    await sql`
      insert into posts (
        id, platform, content, url, published_at, state, source,
        impressions, likes, comments, shares, engagements, external_id, updated_at
      ) values (
        ${id}, ${platform}, ${content}, ${url}, ${pub}, 'PUBLISHED', ${source},
        ${impressions}, ${likes}, ${comments}, ${shares}, ${engagements}, ${extId}, now()
      )
      on conflict (id) do update set
        content = excluded.content,
        url = excluded.url,
        published_at = excluded.published_at,
        impressions = excluded.impressions,
        likes = excluded.likes,
        comments = excluded.comments,
        shares = excluded.shares,
        engagements = excluded.engagements,
        updated_at = now()
    `;
  }

  // If impressions are present, update daily_metrics and channel_metrics
  if (impressions != null) {
    const day = pub.toISOString().slice(0, 10);
    await sql`
      insert into daily_metrics (platform, day, impressions, engagements)
      values (${platform}, ${day}, ${impressions}, ${engagements ?? 0})
      on conflict (platform, day) do update set
        impressions = greatest(daily_metrics.impressions, excluded.impressions),
        engagements = greatest(daily_metrics.engagements, excluded.engagements)
    `;
  }

  const [saved] = await sql`select * from posts where id = ${existingId ?? id}`;
  return saved;
}
