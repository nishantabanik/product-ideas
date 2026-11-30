import { NextResponse } from "next/server";
import { ProfileApiError } from "./profile-types";

export function profileFailure(error: unknown) {
  if (error instanceof ProfileApiError) return NextResponse.json({ error: error.message }, { status: error.status });
  if (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name)) {
    return NextResponse.json({ error: "The platform took too long to respond. Try syncing again." }, { status: 504 });
  }
  console.error("Profile sync failed:", error instanceof Error ? error.name : "Unknown");
  return NextResponse.json({ error: "The profile sync could not finish. Check the app and database connection, then try again." }, { status: 502 });
}

export async function syncInput(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ProfileApiError("Send a valid sync request.", 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ProfileApiError("Send a valid sync request.", 400);
  const input = body as Record<string, unknown>;
  if (input.cursor != null && (typeof input.cursor !== "string" || input.cursor.length > 1024 || !/^[\x21-\x7e]+$/.test(input.cursor))) {
    throw new ProfileApiError("That page cursor is invalid. Refresh the feed first.", 400);
  }
  if (input.parentId != null && (typeof input.parentId !== "string" || !/^cm_linkedin_\d{1,22}$/.test(input.parentId))) {
    throw new ProfileApiError("That comment thread is invalid.", 400);
  }
  return {
    older: input.older === true,
    cursor: typeof input.cursor === "string" ? input.cursor : null,
    parentId: typeof input.parentId === "string" ? input.parentId : undefined,
  };
}
