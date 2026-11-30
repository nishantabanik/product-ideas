"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "./components/icons";
import { useToast } from "./components/toast";

type Target = "postiz" | "linkedin" | "x" | "live";
const ENDPOINTS: Record<Target, string> = {
  postiz: "/api/sync",
  linkedin: "/api/sync/linkedin",
  x: "/api/sync/x",
  live: "/api/sync/linkedin",
};

export default function SyncButton({ label = "Sync from Postiz", ghost = false, target = "postiz" }: {
  label?: string; ghost?: boolean; target?: Target;
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();

  async function run() {
    setBusy(true);
    try {
      const res = await fetch(ENDPOINTS[target], { method: "POST" });
      const data = await res.json();
      if (!res.ok) return toast({ tone: "error", title: "Sync failed", body: data.error });
      if (target === "postiz") {
        toast({
          tone: data.errors?.length ? "info" : "ok",
          title: "Synced from Postiz",
          body: `${data.channels} channels, ${data.posts} posts, ${data.postsWithMetrics} with numbers${data.xAccounts ? ", X account totals refreshed" : ""}.${data.errors?.length ? ` ${data.errors.length} warning(s).` : ""}`,
        });
      } else {
        const cmt = data.comments ? `, ${data.comments} comments` : "";
        const src = data.source ? ` via ${data.source}` : "";
        toast({
          tone: data.synced > 0 ? "ok" : "info",
          title: label,
          body: data.synced > 0
            ? `${data.synced} posts synced${cmt}${src}.`
            : "No new posts found. Post something new and sync again, or paste post URLs in Profile sync.",
        });
      }
      router.refresh();
    } catch {
      toast({ tone: "error", title: "Could not reach the server" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <button className={`btn${ghost ? " ghost" : ""}`} onClick={run} disabled={busy}>
      <Icon name="refresh" size={16} className={busy ? "spin" : ""} />{busy ? "Syncing..." : label}
    </button>
  );
}
