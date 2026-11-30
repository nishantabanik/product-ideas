import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/auth";
import { saveConnection } from "@/lib/connections";
import { exchangeCode, linkedinReadScopes } from "@/lib/comments/linkedin";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const back = (q: string) => NextResponse.redirect(new URL(`/settings?${q}`, url));
  if (!(await isAuthed())) return NextResponse.redirect(new URL("/login", url));
  const cookie = req.headers.get("cookie")?.match(/(?:^|;\s*)lix_li_state=([a-f0-9]{32})\.(read|basic)(?:;|$)/);
  if (!cookie || cookie[1] !== url.searchParams.get("state")) return back("linkedin=state");
  if (url.searchParams.get("error")) return back(cookie[2] === "read" ? "linkedin=read-denied" : "linkedin=denied");
  try {
    await saveConnection("linkedin", await exchangeCode(url.searchParams.get("code") ?? "", url.origin, cookie[2] === "read" ? ["openid", "profile", "w_member_social", ...linkedinReadScopes()] : undefined));
    const res = back("linkedin=connected");
    res.cookies.delete({ name: "lix_li_state", path: "/api/connect/linkedin" });
    return res;
  } catch {
    return back("linkedin=error");
  }
}
