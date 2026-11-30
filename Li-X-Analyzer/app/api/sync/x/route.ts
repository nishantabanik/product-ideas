import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/guard";
import { profileFailure } from "@/lib/posts/profile-response";
import { syncProfile } from "@/lib/posts/profile-store";
import { syncLiveX } from "@/lib/posts/live-sync";
import { xProfileConfigured } from "@/lib/posts/x-profile";

export const maxDuration = 120;

export async function POST(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const body = await req.clone().json().catch(() => ({})) as { older?: boolean; urls?: string[] };
    const urls = Array.isArray(body?.urls)
      ? body.urls.filter((u: unknown) => typeof u === "string" && /(?:x|twitter)\.com\/.+\/status/.test(u)).slice(0, 25)
      : undefined;
    // Official API first when credentials exist.
    if (xProfileConfigured() && !urls?.length) {
      return NextResponse.json(await syncProfile("x", body?.older === true));
    }
    // Keyless live sync from the public profile (or pasted post URLs): text, date, likes, replies.
    const result = await syncLiveX(undefined, urls);
    if (result.error) return NextResponse.json({ error: result.error, ...result }, { status: 502 });
    return NextResponse.json(result);
  } catch (error) {
    return profileFailure(error);
  }
}
