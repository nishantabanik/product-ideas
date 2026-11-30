import Link from "next/link";
import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";
import { getConnection } from "@/lib/connections";
import { activeGateway, llmStatus } from "@/lib/llm";
import type { CopilotConnection } from "@/lib/llm/copilot";
import { linkedinOAuthConfigured, linkedinReadScopes, type LinkedinConn } from "@/lib/comments/linkedin";
import { xConfigured } from "@/lib/comments/x";
import { xProfileConfigured } from "@/lib/posts/x-profile";
import { CopilotLogin, GatewayForm, LinkedinButtons, TestButton, type GatewayView } from "./controls";

export const dynamic = "force-dynamic";
const MSG: Record<string, string> = { "read-denied": "LinkedIn declined the requested read permissions. Check which scopes the app is approved for, then try again.", notconfigured: "Add the LinkedIn app keys first.", connected: "LinkedIn is connected.", denied: "LinkedIn sign in was cancelled.", state: "That sign in link was not valid. Try again.", error: "LinkedIn did not accept the sign in. Check the app keys and the redirect link." };

const Dot = ({ on }: { on: boolean }) => <span className={`status-dot ${on ? "ok" : "off"}`} />;
const Env = ({ children }: { children: string }) => <code className="env">{children}</code>;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ linkedin?: string }> }) {
  if (!(await isAuthed())) redirect("/login");
  const q = await searchParams;
  const [cop, li, status] = await Promise.all([
    getConnection<CopilotConnection>("copilot").catch(() => null),
    getConnection<LinkedinConn>("linkedin").catch(() => null),
    llmStatus().catch(() => ({ kind: null, label: "", model: null, detail: "" })),
  ]);
  const ag = await activeGateway();
  const gw: GatewayView = { url: ag?.cfg.url ?? "", model: ag?.cfg.model ?? "", style: ag?.cfg.style ?? "", keyHeader: ag?.cfg.keyHeader ?? "", extraHeaders: ag?.cfg.extraHeaders ?? "", hasKey: !!ag?.cfg.key, from: ag?.from ?? null };
  const liOk = !!li && li.expiresAt > Date.now() / 1000;
  const x = xConfigured();
  const liScopes = linkedinReadScopes();

  return (
    <div className="page">
      <div className="page-head"><div><h1>Settings</h1><p>Connections that switch features on. The model gateway and sign ins are saved encrypted in our database. The X and LinkedIn app keys still live in Vercel environment variables.</p></div></div>
      {q.linkedin && MSG[q.linkedin] && <div className="note">{MSG[q.linkedin]}</div>}
      <div className="stack">
        <div className="card stack">
          <div className="card-h" style={{ marginBottom: 0 }}><div><h2><Dot on={status.kind !== null} /> Coach model</h2><p>Writes the coach notes, suggests replies and reads pasted comments. Optional.</p></div></div>
          <p className="hint">{status.kind ? `In use: ${status.label}${status.model ? ` (${status.model})` : ""}. ${status.detail}` : "No model connected yet. Everything else works without one."}</p>
          <h3>Our gateway</h3>
          <GatewayForm g={gw} />
          <h3>GitHub Copilot sign in</h3>
          <p className="hint">Experimental. This uses GitHub's device sign in and Copilot's chat endpoint, which GitHub has not published for apps like ours. It can stop working without notice. When both are set, the gateway wins unless <Env>LLM_PROVIDER=copilot</Env> is set.</p>
          <CopilotLogin connected={!!cop} login={cop?.login} />
          {ag && <TestButton target="llm" provider="gateway" label="Test the gateway" />}
          {cop && <TestButton target="llm" provider="copilot" label="Test GitHub Copilot" />}
        </div>

        <div className="card stack">
          <div className="card-h" style={{ marginBottom: 0 }}><div><h2><Dot on={xProfileConfigured()} /> X profile and replies</h2><p>Use an X developer app. Profile reads and replies use API credits.</p></div></div>
          <dl className="kv">
            <dt>Profile read</dt><dd><Env>X_BEARER_TOKEN</Env> and <Env>X_USERNAME</Env>, or the four user keys below. {xProfileConfigured() ? "Configured" : "Setup needed"}</dd>
            <dt>User keys</dt><dd><Env>X_API_KEY</Env> <Env>X_API_SECRET</Env> <Env>X_ACCESS_TOKEN</Env> <Env>X_ACCESS_SECRET</Env></dd>
            <dt>Older posts and replies</dt><dd><Env>X_FULL_ARCHIVE_SEARCH=1</Env> and an app bearer token after confirming archive access and billing in the X developer console.</dd>
            <dt>Automatic mentions</dt><dd><Env>X_SYNC_LIMIT</Env> controls the existing user-key mention check.</dd>
          </dl>
          {x && <TestButton target="x" />}
          <Link href="/live">Open profile sync</Link>
        </div>

        <div className="card stack">
          <div className="card-h" style={{ marginBottom: 0 }}><div><h2><Dot on={liOk} /> LinkedIn profile and replies</h2><p>The LinkedIn developer app needs approval for each permission it reads.</p></div></div>
          {li && <p className="hint">Connected as {li.name}. {liOk ? "" : "The token has expired."}</p>}
          <dl className="kv">
            <dt>App keys</dt><dd><Env>LINKEDIN_CLIENT_ID</Env> <Env>LINKEDIN_CLIENT_SECRET</Env> {linkedinOAuthConfigured() ? "set" : "not set"}</dd>
            <dt>Profile scopes</dt><dd><Env>LINKEDIN_READ_SCOPES</Env> {liScopes.length ? liScopes.join(", ") : "Add only scopes approved for our app."}</dd>
            <dt>Granted scopes</dt><dd>{liOk ? li?.scopes?.filter((scope) => scope.startsWith("r_member")).join(", ") || "Profile read access is missing" : "Connect for profile sync after approval."}</dd>
            <dt>Redirect link</dt><dd>our site address plus /api/connect/linkedin/callback (set <Env>APP_URL</Env> if it differs)</dd>
          </dl>
          <LinkedinButtons connected={!!li} configured={linkedinOAuthConfigured()} readConfigured={liScopes.length > 0} />
          {li && <TestButton target="linkedin" />}
          <Link href="/live">Open profile sync</Link>
        </div>

        <div className="card stack">
          <div className="card-h" style={{ marginBottom: 0 }}><div><h2><Dot on={!!process.env.POSTIZ_API_KEY} /> Postiz</h2><p>Scheduling and post numbers.</p></div></div>
          <dl className="kv"><dt>Keys</dt><dd><Env>POSTIZ_API_KEY</Env> <Env>POSTIZ_API_URL</Env></dd></dl>
        </div>
      </div>
    </div>
  );
}
