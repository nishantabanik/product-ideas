import assert from "node:assert/strict";
import { test } from "node:test";
import { authorizeUrl, type LinkedinConn } from "../comments/linkedin.ts";
import { parseLinkedinCommentLink } from "../comments/links.ts";
import { linkedinComments, linkedinDailyMetrics, linkedinPostMetrics, linkedinPosts } from "./linkedin-profile.ts";
import { xPostReplies, xPosts, xProfile, xProfileMentions } from "./x-profile.ts";

const linkedin: LinkedinConn = {
  accessToken: "fixture", personUrn: "urn:li:person:test", expiresAt: Math.floor(Date.now() / 1000) + 600, name: "Member",
};
const date = "2026-11-24T10:30:00.000Z";
const mockJson = (data: unknown, status = 200) => Response.json(data, { status });

test("LinkedIn read consent adds only the configured approved scopes", () => {
  const prior = process.env.LINKEDIN_READ_SCOPES;
  try {
    process.env.LINKEDIN_READ_SCOPES = "r_member_social, r_member_postAnalytics unknown";
    const plain = new URL(authorizeUrl("https://app.test", "state")).searchParams.get("scope");
    const profile = new URL(authorizeUrl("https://app.test", "state", true)).searchParams.get("scope");
    assert.equal(plain, "openid profile w_member_social");
    assert.equal(profile, "openid profile w_member_social r_member_social r_member_postAnalytics");
  } finally {
    if (prior === undefined) delete process.env.LINKEDIN_READ_SCOPES;
    else process.env.LINKEDIN_READ_SCOPES = prior;
  }
});

test("LinkedIn reads our published posts and follows a short page's explicit cursor", async (t) => {
  t.mock.method(globalThis, "fetch", async (value: string, init: RequestInit) => {
    const url = new URL(value);
    assert.equal(url.pathname, "/rest/posts");
    assert.equal(url.searchParams.get("author"), linkedin.personUrn);
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer fixture");
    assert.equal(new Headers(init.headers).get("x-restli-method"), "FINDER");
    return mockJson({
      elements: [
        { id: "urn:li:ugcPost:123", author: linkedin.personUrn, lifecycleState: "PUBLISHED", publishedAt: Date.parse(date), commentary: "Text here" },
        { id: "urn:li:share:124", author: linkedin.personUrn, lifecycleState: "DRAFT", createdAt: Date.parse(date) },
        { id: "urn:li:share:125", author: "urn:li:person:other", lifecycleState: "PUBLISHED", publishedAt: Date.parse(date) },
      ],
      paging: { links: [{ rel: "next", href: "/rest/posts?start=10" }] },
    });
  });
  const r = await linkedinPosts(linkedin, null);
  assert.equal(r.cursor, "10");
  assert.deepEqual(r.posts, [{ externalId: "123", urn: "urn:li:ugcPost:123", url: "https://www.linkedin.com/feed/update/urn:li:ugcPost:123/", text: "Text here", publishedAt: date }]);
});

test("LinkedIn distinguishes zero from unavailable per-post and daily metrics", async (t) => {
  t.mock.method(globalThis, "fetch", async (value: string) => {
    const url = new URL(value);
    const type = url.searchParams.get("queryType");
    const daily = url.searchParams.get("q") === "me";
    if (!daily) assert.equal(url.searchParams.get("entity"), "(ugc:urn:li:ugcPost:123)");
    if (type === "IMPRESSION") return mockJson({}, 403);
    if (type === "COMMENT") return mockJson({ elements: [] });
    return mockJson({ elements: [{
      count: type === "REACTION" ? 0 : 3,
      dateRange: { start: { year: 2026, month: 11, day: 24 } },
    }] });
  });
  assert.deepEqual(await linkedinPostMetrics(linkedin, "urn:li:ugcPost:123"), { metrics: { likes: 0, shares: 3 }, incomplete: true });
  assert.deepEqual(await linkedinDailyMetrics(linkedin, new Date("2026-11-25T12:00:00Z")), { daily: [{ day: "2026-11-24", likes: 0, shares: 3 }], incomplete: true });
});

test("LinkedIn thread replies retain the parent post and link used by the reply tool", async (t) => {
  const urn = "urn:li:ugcPost:123";
  const parent = "urn:li:comment:(urn:li:activity:123,991)";
  t.mock.method(globalThis, "fetch", async (value: string) => {
    assert.equal(decodeURIComponent(new URL(value).pathname), `/rest/socialActions/${parent}/comments`);
    return mockJson({ elements: [
      { id: "992", actor: "urn:li:person:alice", commentUrn: "urn:li:comment:(urn:li:activity:123,992)", message: { text: "Hello" } },
      { id: "993", actor: linkedin.personUrn, message: { text: "Our reply" } },
    ] });
  });
  const r = await linkedinComments(linkedin, urn, "stored-post", null, parent);
  assert.equal(r.comments.length, 1);
  assert.equal(r.comments[0].postId, "stored-post");
  assert.equal(r.comments[0].body, "Hello");
  assert.equal(parseLinkedinCommentLink(r.comments[0].commentUrl)?.commentId, "992");
});

test("X bearer reads the configured account, timeline and long text without guessing impressions", async (t) => {
  const prior = process.env;
  process.env = { NODE_ENV: "test", X_BEARER_TOKEN: "fixture", X_USERNAME: "@OurAccount" };
  t.after(() => { process.env = prior; });
  t.mock.method(globalThis, "fetch", async (value: URL, init: RequestInit) => {
    const url = new URL(value);
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer fixture");
    switch (url.pathname) {
      case "/2/users/by/username/OurAccount":
        return mockJson({ data: { id: "100", username: "OurAccount", name: "Our account", public_metrics: { followers_count: 321, following_count: 50 } } });
      case "/2/users/100/tweets":
        assert.equal(url.searchParams.get("pagination_token"), "last-page");
        return mockJson({
          meta: { result_count: 2, next_token: "another-page" },
          data: [
            { id: "200", text: "Short", note_tweet: { text: "Long" }, author_id: "100", created_at: date, public_metrics: { like_count: 0, reply_count: 1, retweet_count: 2 } },
            { id: "300", text: "Other account", author_id: "101", created_at: date },
          ],
        });
      default: assert.fail(url.pathname);
    }
  });
  const account = await xProfile();
  assert.equal(account.followers, 321);
  assert.equal(account.following, 50);
  const page = await xPosts(account, "last-page");
  assert.equal(page.cursor, "another-page");
  assert.equal(page.posts.length, 1);
  assert.equal(page.posts[0].text, "Long");
  assert.equal(page.posts[0].impressions, undefined);
  assert.equal(page.posts[0].likes, 0);
  assert.equal(page.posts[0].engagements, 3);
});

test("X reply search scopes the thread and paginated mentions link to stored posts", async (t) => {
  const prior = process.env;
  process.env = { NODE_ENV: "test", X_BEARER_TOKEN: "fixture", X_FULL_ARCHIVE_SEARCH: "1" };
  t.after(() => { process.env = prior; });
  t.mock.method(globalThis, "fetch", async (value: URL) => {
    const url = new URL(value);
    if (url.pathname === "/2/tweets/search/all") {
      assert.equal(url.searchParams.get("query"), "conversation_id:200 is:reply");
      assert.equal(url.searchParams.get("next_token"), "previous");
    } else {
      assert.equal(url.pathname, "/2/users/100/mentions");
      assert.equal(url.searchParams.get("pagination_token"), "previous");
    }
    return mockJson({
      data: [{ id: "202", text: "Reply", author_id: "101", conversation_id: "200", created_at: date, referenced_tweets: [{ type: "replied_to", id: "201" }] }],
      includes: { users: [{ id: "101", username: "somebody", name: "Somebody" }] },
      meta: { next_token: "more" },
    });
  });
  const account = { id: "100", name: "My account", handle: "OurAccount" };
  const replies = await xPostReplies(account, "200", "stored", "previous");
  assert.equal(replies.next, "more");
  assert.equal(replies.comments[0].postId, "stored");
  assert.equal(replies.comments[0].authorUrl, "https://x.com/somebody");
  const mentions = await xProfileMentions(account, "previous", async (ids) => {
    assert.deepEqual(ids, ["200", "201"]);
    return new Map([["200", "stored"]]);
  });
  assert.equal(mentions.comments[0].postId, "stored");
});

test("X credit errors explain what to check and never become an empty successful page", async (t) => {
  const prior = process.env;
  process.env = { NODE_ENV: "test", X_BEARER_TOKEN: "fixture", X_USERNAME: "OurAccount" };
  t.after(() => { process.env = prior; });
  t.mock.method(globalThis, "fetch", async () => mockJson({}, 402));
  await assert.rejects(xProfile, /API credits/);
});

test("X full archive continues below the last timeline ID with an app bearer", async (t) => {
  const prior = process.env;
  process.env = { NODE_ENV: "test", X_BEARER_TOKEN: "fixture", X_FULL_ARCHIVE_SEARCH: "1" };
  t.after(() => { process.env = prior; });
  t.mock.method(globalThis, "fetch", async (value: URL, init: RequestInit) => {
    const url = new URL(value);
    assert.equal(url.pathname, "/2/tweets/search/all");
    assert.equal(url.searchParams.get("until_id"), "200");
    assert.equal(url.searchParams.get("query"), "from:OurAccount");
    assert.equal(url.searchParams.get("next_token"), "archive-next");
    assert.equal(new Headers(init.headers).get("authorization"), "Bearer fixture");
    return mockJson({ meta: { result_count: 0 } });
  });
  const account = { id: "100", name: "My account", handle: "OurAccount" };
  assert.deepEqual(await xPosts(account, "archive-next", "200"), { posts: [], cursor: null, partial: false });
});
