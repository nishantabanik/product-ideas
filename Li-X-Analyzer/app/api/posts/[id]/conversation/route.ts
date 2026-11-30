import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/guard";
import { profileFailure, syncInput } from "@/lib/posts/profile-response";
import { syncPostConversation } from "@/lib/posts/profile-store";

export const maxDuration = 60;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireAuth();
  if (denied) return denied;
  try {
    const { id } = await params;
    const { cursor, parentId } = await syncInput(req);
    return NextResponse.json(await syncPostConversation(id, cursor, parentId));
  } catch (error) {
    return profileFailure(error);
  }
}
