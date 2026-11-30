import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/guard";
import { profileFailure } from "@/lib/posts/profile-response";
import { syncProfile } from "@/lib/posts/profile-store";
import { syncLiveLinkedIn } from "@/lib/posts/live-sync";
import { getConnection } from "@/lib/connections";
import type { LinkedinConn } from "@/lib/comments/linkedin";
import { linkedinCanReadPosts } from "@/lib/posts/linkedin-profile";

export const maxDuration = 120;

export async function POST(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const body = await req.clone().json().catch(() => ({})) as { urls?: string[]; older?: boolean };
    // Official API first when the approved app is connected with post access.
    const conn = await getConnection<LinkedinConn>("linkedin").catch(() => null);
    if (conn && conn.expiresAt > Date.now() / 1000 && linkedinCanReadPosts(conn)) {
      return NextResponse.json(await syncProfile("linkedin", body?.older === true));
    }
    // Keyless live sync: search discovery + public crawler, including comments.
    const urls = Array.isArray(body?.urls)
      ? body.urls.filter((u: unknown) => typeof u === "string" && String(u).includes("linkedin.com")).slice(0, 25)
      : undefined;
    const result = await syncLiveLinkedIn({ urls, withComments: true });
    // Fix: LinkedIn has no logged-out post list and search discovery is captcha-blocked, so an empty run is reported, not hidden.
    if (!result.synced) {
      return NextResponse.json({
        ...result,
        error: urls?.length
          ? "LinkedIn did not return these posts. Check the URLs are public posts (linkedin.com/posts/... or /feed/update/urn:li:activity:...)."
          : "LinkedIn does not let any app list a personal profile's posts without its approved Community Management API. Paste today's post URLs below, import the LinkedIn analytics export on the Import page, or connect an approved app in Settings.",
      }, { status: 409 });
    }
    return NextResponse.json({
      synced: result.synced,
      comments: result.comments,
      source: result.source,
      error: result.error,
    });
  } catch (error) {
    return profileFailure(error);
  }
}
