import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/guard";
import { ingestPost, type IngestPostInput } from "@/lib/posts/ingest";

export async function POST(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;

  try {
    const body = await req.json();
    if (!body) return NextResponse.json({ error: "Missing body" }, { status: 400 });

    if (Array.isArray(body)) {
      const results = [];
      for (const item of body) {
        if (!item.platform || !["linkedin", "x"].includes(item.platform)) {
          continue;
        }
        const saved = await ingestPost(item as IngestPostInput);
        results.push(saved);
      }
      return NextResponse.json({ ok: true, count: results.length, posts: results });
    }

    if (!body.platform || !["linkedin", "x"].includes(body.platform)) {
      return NextResponse.json({ error: "platform must be 'linkedin' or 'x'" }, { status: 400 });
    }

    const saved = await ingestPost(body as IngestPostInput);
    return NextResponse.json({ ok: true, post: saved });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
