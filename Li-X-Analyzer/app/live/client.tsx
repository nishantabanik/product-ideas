"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ProfileAccount, ProfilePlatform, ProfileSync } from "@/lib/posts/profile-types";

type Props = {
  platform: ProfilePlatform;
  ready: boolean;
  setup: string;
  history: boolean;
  account?: ProfileAccount;
  checkedAt?: string;
  archiveEnabled?: boolean;
  live?: boolean;
};

export function ProfileSyncCard({ platform, ready, setup, history, account, checkedAt, archiveEnabled, live }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<"latest" | "history" | null>(null);
  const [message, setMessage] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const stop = useRef(false);
  const label = platform === "x" ? "X" : "LinkedIn";

  useEffect(() => () => { stop.current = true; }, []);

  async function sync(older: boolean) {
    stop.current = false;
    setBusy(older ? "history" : "latest");
    setMessage("");
    setWarnings([]);
    let count = 0;
    let next: boolean;
    try {
      do {
        const res = await fetch(`/api/sync/${platform}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ older }),
        });
        const data: ProfileSync & { error?: string; comments?: number } = await res.json();
        if (!res.ok) throw new Error(data.error || `Could not sync ${label}.`);
        count += Number(data.synced) || 0;
        next = Boolean(data.next) && data.next;
        setMessage(data.comments
          ? `${count} posts saved or refreshed. ${data.comments} public comments read.`
          : `${count} posts saved or refreshed.`);
        const incoming = Array.isArray(data.warnings) ? data.warnings : [];
        if (incoming.length) setWarnings((current) => [...new Set([...current, ...incoming])]);
      } while (older && next && !stop.current);
      if (stop.current && next) setMessage(`Paused after saving or refreshing ${count} posts. We can resume later.`);
      else if (count === 0) setMessage("The API returned no posts on this page.");
    } catch (error) {
      const detail = error instanceof Error ? error.message : `Could not sync ${label}.`;
      setMessage(count ? `${count} posts saved or refreshed. ${detail}` : detail);
    } finally {
      setBusy(null);
      router.refresh();
    }
  }

  return (
    <section className="card stack">
      <div>
        <h2>{label}</h2>
        {account && <p>{account.name}{account.handle ? ` (@${account.handle})` : ""}</p>}
        <p className="hint">{checkedAt ? `Last checked ${new Date(checkedAt).toLocaleString("en-GB", { timeZone: "Europe/Berlin" })} (Berlin)` : "First sync pending"}</p>
      </div>
      {account && (
        <div className="row">
          {account.followers !== undefined && <span>{account.followers.toLocaleString()} followers</span>}
          {account.following !== undefined && <span>{account.following.toLocaleString()} following</span>}
          {account.followers !== undefined && <Link href="/analytics/growth">Follower growth</Link>}
        </div>
      )}
      {ready || live ? (
        <div className="row">
          <button type="button" className="btn" onClick={() => void sync(false)} disabled={busy !== null}>{busy === "latest" ? "Syncing…" : "Sync latest posts"}</button>
          {ready && history && <button type="button" className="btn ghost" onClick={() => void sync(true)} disabled={busy !== null}>{busy === "history" ? "Syncing older posts…" : "Sync older posts"}</button>}
          {busy === "history" && <button type="button" className="btn ghost sm" onClick={() => { stop.current = true; }}>Pause after this page</button>}
        </div>
      ) : (
        <p className="hint">{setup} <Link href="/settings">Open Settings</Link></p>
      )}
      {live && !ready && <p className="hint">Running keyless live sync from your public profile — no API keys required. Add official API keys in Settings later for deeper history.</p>}
      {platform === "x" && <p className="hint">API reads use X credits. X provides up to 3,200 recent posts in its timeline.{archiveEnabled ? " Full-archive search can load older public posts and replies." : ""}</p>}
      <div aria-live="polite">
        {message && <p className="hint">{message}</p>}
        {warnings.map((warning) => <p key={warning} className="hint">{warning}</p>)}
      </div>
    </section>
  );
}

export function BatchUrlIngest({ platform }: { platform: "linkedin" | "x" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const label = platform === "x" ? "X" : "LinkedIn";

  async function ingest() {
    const input = document.getElementById(`batch-urls-${platform}`) as HTMLTextAreaElement | null;
    const raw = input?.value ?? "";
    const urls = raw.split(/\n+/).map((u) => u.trim()).filter((u) => u.length > 8).slice(0, 25);
    if (!urls.length) { setMessage("Paste at least one post URL."); return; }
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(`/api/sync/${platform}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ urls }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Could not ingest the ${label} posts.`);
      setMessage(`Saved or refreshed ${data.synced} post${data.synced === 1 ? "" : "s"}${data.comments ? ` and read ${data.comments} public comments` : ""}.`);
      if (input) input.value = "";
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : `Could not ingest the ${label} posts.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
      <textarea id={`batch-urls-${platform}`} rows={2} className="input" style={{ flex: 1, minWidth: 260 }}
        placeholder={`Paste up to 25 ${label} post URLs, one per line`} />
      <button type="button" className="btn" onClick={() => void ingest()} disabled={busy}>{busy ? "Ingesting…" : `Ingest ${label} URLs`}</button>
      {message && <span className="hint" aria-live="polite">{message}</span>}
    </div>
  );
}

export function ReadConversation({ endpoint, label, nextLabel, parentId }: { endpoint: string; label: string; nextLabel: string; parentId?: string }) {
  const router = useRouter();
  const [cursor, setCursor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function load(older: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ cursor: older ? cursor : null, parentId }),
      });
      const result: { error?: string; fetched: number; added: number; next: string | null; partial: boolean } = await response.json();
      if (!response.ok) throw new Error(result.error || "This conversation could not be synced.");
      setCursor(result.next === cursor && older ? null : result.next);
      setMessage(result.fetched
        ? `${result.fetched} interactions read. ${result.added} new in Comments.${result.partial ? " The platform returned a partial page." : ""}`
        : "The platform returned no interactions in this page.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "This conversation could not be synced.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="row">
      <button type="button" className="btn sm" disabled={busy} onClick={() => void load(false)}>{busy ? "Loading…" : label}</button>
      {cursor && <button type="button" className="btn ghost sm" disabled={busy} onClick={() => void load(true)}>{nextLabel}</button>}
      <span role="status" className="hint">{message}</span>
    </div>
  );
}
