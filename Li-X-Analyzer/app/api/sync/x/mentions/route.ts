import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/guard";
import { profileFailure, syncInput } from "@/lib/posts/profile-response";
import { syncProfileMentions } from "@/lib/posts/profile-store";

export const maxDuration = 60;

export async function POST(req: Request) {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const { cursor } = await syncInput(req);
    return NextResponse.json(await syncProfileMentions(cursor));
  } catch (error) {
    return profileFailure(error);
  }
}
