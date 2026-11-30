import { db, ensureSchema } from "../db.ts";
import { fetchLinkedInPost } from "../posts/linkedin.ts";
import { createHash } from "node:crypto";

export type TargetPost = {
  id: string;
  targetId: string;
  platform: string;
  content: string;
  url: string | null;
  likes: number | null;
  comments: number | null;
  publishedAt: string | null;
  createdAt: string;
};

function hashId(str: string): string {
  return "tp_" + createHash("sha256").update(str).digest("hex").slice(0, 16);
}

export async function listTargetPosts(targetId: string): Promise<TargetPost[]> {
  await ensureSchema();
  const rows = await db()<
    {
      id: string;
      target_id: string;
      platform: string;
      content: string;
      url: string | null;
      likes: number | null;
      comments: number | null;
      published_at: Date | null;
      created_at: Date;
    }[]
  >`
    select id, target_id, platform, content, url, likes, comments, published_at, created_at
    from target_posts
    where target_id = ${targetId}
    order by coalesce(published_at, created_at) desc
    limit 20
  `;

  return rows.map((r) => ({
    id: r.id,
    targetId: r.target_id,
    platform: r.platform,
    content: r.content,
    url: r.url,
    likes: r.likes,
    comments: r.comments,
    publishedAt: r.published_at ? new Date(r.published_at).toISOString() : null,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}

export async function countTargetPosts(): Promise<Record<string, number>> {
  await ensureSchema();
  const rows = await db()<{ target_id: string; count: number }[]>`
    select target_id, count(*)::int as count
    from target_posts
    group by target_id
  `;
  const map: Record<string, number> = {};
  for (const r of rows) {
    map[r.target_id] = r.count;
  }
  return map;
}

export async function fetchAndSaveTargetPost(
  targetId: string,
  url: string
): Promise<{ ok: boolean; post?: TargetPost; error?: string }> {
  await ensureSchema();
  const cleanUrl = url.trim();
  if (!cleanUrl.startsWith("http")) {
    return { ok: false, error: "Please enter a valid post URL" };
  }

  try {
    const isLinkedIn = cleanUrl.includes("linkedin.com");
    if (isLinkedIn) {
      const data = await fetchLinkedInPost(cleanUrl);
      if (!data.ok || !data.content) {
        return { ok: false, error: "Could not extract post content from LinkedIn URL" };
      }

      const id = hashId(cleanUrl);
      const publishedAt = data.published_at ? new Date(data.published_at) : null;

      await db()`
        insert into target_posts (id, target_id, platform, content, url, likes, comments, published_at, created_at)
        values (${id}, ${targetId}, 'linkedin', ${data.content}, ${cleanUrl}, ${data.likes ?? null}, ${data.comments ?? null}, ${publishedAt}, now())
        on conflict (id) do update set
          content = excluded.content,
          likes = coalesce(excluded.likes, target_posts.likes),
          comments = coalesce(excluded.comments, target_posts.comments),
          published_at = coalesce(excluded.published_at, target_posts.published_at)
      `;

      return {
        ok: true,
        post: {
          id,
          targetId,
          platform: "linkedin",
          content: data.content,
          url: cleanUrl,
          likes: data.likes ?? null,
          comments: data.comments ?? null,
          publishedAt: publishedAt ? publishedAt.toISOString() : null,
          createdAt: new Date().toISOString(),
        },
      };
    } else {
      // X post oEmbed fetch
      const oembedUrl = `https://publish.twitter.com/oembed?url=${encodeURIComponent(cleanUrl)}`;
      const res = await fetch(oembedUrl);
      if (!res.ok) {
        return { ok: false, error: "Could not fetch tweet details from X" };
      }
      const json = await res.json();
      const rawHtml = String(json.html || "");
      const match = rawHtml.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
      const text = match
        ? match[1]
            .replace(/<br\s*\/?>/gi, "\n")
            .replace(/<[^>]+>/g, "")
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">")
            .replace(/&quot;/g, '"')
            .trim()
        : rawHtml.replace(/<[^>]+>/g, "").trim();

      const id = hashId(cleanUrl);
      await db()`
        insert into target_posts (id, target_id, platform, content, url, likes, comments, published_at, created_at)
        values (${id}, ${targetId}, 'x', ${text}, ${cleanUrl}, null, null, now(), now())
        on conflict (id) do update set content = excluded.content
      `;

      return {
        ok: true,
        post: {
          id,
          targetId,
          platform: "x",
          content: text,
          url: cleanUrl,
          likes: null,
          comments: null,
          publishedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        },
      };
    }
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}
