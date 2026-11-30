import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/guard";

export async function GET(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;

  const { searchParams } = new URL(req.url);
  const targetUrl = searchParams.get("url");

  if (!targetUrl) {
    return NextResponse.json({ error: "Missing url parameter" }, { status: 400 });
  }

  try {
    const oembedUrl = `https://publish.twitter.com/oembed?url=${encodeURIComponent(targetUrl)}&omit_script=true`;
    const res = await fetch(oembedUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)"
      },
      signal: AbortSignal.timeout(10_000)
    });

    if (!res.ok) {
      return NextResponse.json({ error: `oEmbed returned HTTP ${res.status}` }, { status: res.status });
    }

    const data = await res.json();

    // Extract plain text from HTML
    const html: string = data.html || "";
    const pMatch = html.match(/<p[^>]*>(.*?)<\/p>/s);
    let plainText = pMatch ? pMatch[1] : "";
    plainText = plainText
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<a\b[^>]*>(.*?)<\/a>/gi, "$1")
      .replace(/<[^>]+>/g, "")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();

    return NextResponse.json({
      ok: true,
      author: data.author_name,
      authorUrl: data.author_url,
      html: data.html,
      text: plainText,
      url: targetUrl
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
