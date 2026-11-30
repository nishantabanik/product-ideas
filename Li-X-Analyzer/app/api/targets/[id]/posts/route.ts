import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/guard";
import { listTargetPosts, fetchAndSaveTargetPost } from "@/lib/targets/posts";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAuth();
  if (denied) return denied;

  const { id } = await params;
  try {
    const posts = await listTargetPosts(id);
    return NextResponse.json({ ok: true, posts });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await requireAuth();
  if (denied) return denied;

  const { id } = await params;
  let body: { url?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!body.url || typeof body.url !== "string") {
    return NextResponse.json({ error: "Post URL is required" }, { status: 400 });
  }

  const result = await fetchAndSaveTargetPost(id, body.url);
  if (!result.ok) {
    return NextResponse.json({ error: result.error || "Failed to fetch post" }, { status: 400 });
  }

  return NextResponse.json({ ok: true, post: result.post });
}
