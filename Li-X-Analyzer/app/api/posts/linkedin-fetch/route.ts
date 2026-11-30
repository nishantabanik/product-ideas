import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/guard";
import { fetchLinkedInPost } from "@/lib/posts/linkedin";

export async function GET(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;

  const url = new URL(req.url).searchParams.get("url");
  if (!url) {
    return NextResponse.json({ ok: false, error: "Missing url parameter" }, { status: 400 });
  }

  const result = await fetchLinkedInPost(url);
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: result.error || "Failed to fetch LinkedIn post" }, { status: 400 });
  }

  return NextResponse.json({ ok: true, post: result });
}
