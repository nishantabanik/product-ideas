import Link from "next/link";
import { redirect } from "next/navigation";
import { isAuthed } from "@/lib/auth";
import { getConnection } from "@/lib/connections";
import type { LinkedinConn } from "@/lib/comments/linkedin";
import { db, ensureSchema } from "@/lib/db";
import { linkedinCanReadPosts } from "@/lib/posts/linkedin-profile";
import { getProfileState, profileHistoryAvailable } from "@/lib/posts/profile-store";
import { xArchiveSearchEnabled, xProfileConfigured } from "@/lib/posts/x-profile";
import { BatchUrlIngest, ProfileSyncCard, ReadConversation } from "./client";

export const dynamic = "force-dynamic";
const PAGE_SIZE = 30;
type Query = { platform?: string; sort?: string; q?: string; page?: string };
type Post = {
  id: string; platform: "linkedin" | "x"; content: string; published_at: Date;
  impressions: number | null; likes: number | null; comments: number | null; shares: number | null; profile_synced_at: Date | null;
};
type Person = { platform: string; author_name: string; author_url: string | null; total: number; open: number };
const fmt = (n: number | null) => n === null ? "—" : n.toLocaleString("en-GB");

export default async function LivePostsPage({ searchParams }: { searchParams: Promise<Query> }) {
  if (!(await isAuthed())) redirect("/login");
  const q = await searchParams;
  const platform = q.platform === "linkedin" || q.platform === "x" ? q.platform : "";
  const sort = q.sort === "impressions" || q.sort === "comments" || q.sort === "likes" ? q.sort : "recent";
  const term = typeof q.q === "string" ? q.q.trim().slice(0, 150) : "";
  const page = typeof q.page === "string" && /^\d{1,6}$/.test(q.page) ? Math.max(1, Number(q.page)) : 1;
  await ensureSchema();
  const sql = db();
  const [posts, people, li, liState, xState, liHistory, xHistory] = await Promise.all([
    sql<Post[]>`with canonical as (
      select distinct on (platform, coalesce(external_id, id)) id, platform, content, published_at, impressions, likes, comments, shares, profile_synced_at
      from posts where state = 'PUBLISHED' and published_at is not null and (${platform} = '' or platform = ${platform})
      order by platform, coalesce(external_id, id), profile_synced_at desc nulls last, (impressions is not null) desc, id
    )
    select * from canonical where (${term} = '' or strpos(lower(content), lower(${term})) > 0)
    order by case ${sort} when 'impressions' then impressions when 'comments' then comments when 'likes' then likes end desc nulls last,
      published_at desc, id
    limit ${PAGE_SIZE + 1} offset ${(page - 1) * PAGE_SIZE}`,
    sql<Person[]>`select platform, max(author_name) as author_name, max(author_url) as author_url, count(*)::int as total,
      count(*) filter (where status = 'new')::int as open
      from comments where kind = 'comment' and post_id is not null and source in ('x_api', 'linkedin_api') and (${platform} = '' or platform = ${platform})
      and (author_url is not null or author_name like 'LinkedIn member (%)')
      group by platform, coalesce(author_url, author_name) order by total desc, author_name limit 10`,
    getConnection<LinkedinConn>("linkedin"),
    getProfileState("linkedin"), getProfileState("x"), profileHistoryAvailable("linkedin"), profileHistoryAvailable("x"),
  ]);
  const liReady = Boolean(li && li.expiresAt > Date.now() / 1000 && linkedinCanReadPosts(li));
  const xReady = xProfileConfigured();
  const pageLink = (number: number) => `/live?${new URLSearchParams({ platform, sort, q: term, page: String(number) })}`;

  return (
    <div className="page stack">
      <div className="page-head">
        <div><h1>Profile sync</h1><p>Read our published posts, performance and public conversations from LinkedIn and X.</p></div>
        <Link className="btn ghost" href="/import">Import older exports</Link>
      </div>
      <div className="grid g-2">
        <ProfileSyncCard platform="linkedin" ready={liReady} live history={liHistory} account={liState?.account} checkedAt={liState?.checkedAt}
          setup="Add an approved LinkedIn app for full history, or sync keylessly from your public profile." />
        <ProfileSyncCard archiveEnabled={xArchiveSearchEnabled()} platform="x" ready={xReady} live history={xHistory} account={xState?.account} checkedAt={xState?.checkedAt}
          setup="Add an X bearer token for deeper history, or sync keylessly from your public profile." />
      </div>
      <section className="card stack">
        <div><h2>Paste post URLs</h2><p className="hint">LinkedIn does not let apps list a personal profile's posts, so paste each new LinkedIn post URL here to pull its text, reactions and public comments. X URLs work too.</p></div>
        <BatchUrlIngest platform="linkedin" />
        <BatchUrlIngest platform="x" />
      </section>
      <section className="card stack">
        <div className="card-h"><div><h2>Conversations and networking</h2><p>Open a post below to load its comments and replies. The Comments inbox keeps follow-ups.</p></div>
          <Link href="/comments" className="btn ghost sm">Comments inbox</Link>
        </div>
        {xReady && <ReadConversation endpoint="/api/sync/x/mentions" label="Sync X mentions" nextLabel="Load older mentions" />}
        {people.length > 0 ? (
          <ul>{people.map((person) => (
            <li key={`${person.platform}:${person.author_url ?? person.author_name}`}>
              {person.author_url && /^https:\/\/x\.com\/[\w]{1,15}$/.test(person.author_url)
                ? <a href={person.author_url} target="_blank" rel="noreferrer">{person.author_name}</a> : person.author_name}
              {" · "}{person.platform === "x" ? "X" : "LinkedIn"}{" · "}{person.total} interactions{person.open > 0 ? ` · ${person.open} open` : ""}
            </li>
          ))}</ul>
        ) : <p className="hint">People with saved interactions on our posts will appear here.</p>}
      </section>
      <section className="card stack">
        <div className="card-h"><div><h2>Published posts</h2><p>Choose a post to see performance and its conversation.</p></div></div>
        <form className="row" action="/live">
          <label>Platform <select name="platform" className="input" defaultValue={platform}><option value="">Both</option><option value="linkedin">LinkedIn</option><option value="x">X</option></select></label>
          <label>Sort <select name="sort" className="input" defaultValue={sort}><option value="recent">Most recent</option><option value="impressions">Impressions</option><option value="comments">Comments and replies</option><option value="likes">Reactions and likes</option></select></label>
          <label>Search posts <input name="q" className="input" defaultValue={term} maxLength={150} placeholder="Post text" /></label>
          <button className="btn" type="submit">Apply</button>
        </form>
        {posts.length > 0 ? (
          <div style={{ overflowX: "auto" }}>
            <table className="table">
              <caption className="hint" style={{ textAlign: "left" }}>A dash means the count is unavailable. Saved history can include imports and previous syncs.</caption>
              <thead><tr><th>Post</th><th>Date</th><th>Impressions</th><th>Reactions / likes</th><th>Comments / replies</th><th>Reposts</th></tr></thead>
              <tbody>{posts.slice(0, PAGE_SIZE).map((post) => (
                <tr key={post.id}>
                  <td><Link href={`/posts/${encodeURIComponent(post.id)}`}>{post.content.trim().slice(0, 140) || "Open post"}{post.content.trim().length > 140 ? "…" : ""}</Link><div className="hint">{post.platform === "x" ? "X" : "LinkedIn"} · {post.profile_synced_at ? "Profile synced" : "Saved history"}</div></td>
                  <td>{new Date(post.published_at).toLocaleDateString("en-GB", { timeZone: "Europe/Berlin" })}</td>
                  <td>{fmt(post.impressions)}</td><td>{fmt(post.likes)}</td><td>{fmt(post.comments)}</td><td>{fmt(post.shares)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="hint">No saved posts match these filters.</p>}
        {(page > 1 || posts.length > PAGE_SIZE) && (
          <nav className="row" aria-label="Post pages">
            {page > 1 && <Link className="btn ghost sm" href={pageLink(page - 1)}>Previous page</Link>}
            <span>Page {page}</span>
            {posts.length > PAGE_SIZE && <Link className="btn ghost sm" href={pageLink(page + 1)}>Next page</Link>}
          </nav>
        )}
      </section>
    </div>
  );
}
