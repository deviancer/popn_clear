"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { validRequest, wikiReader, parseComments } = require("../supabase/functions/wiki-comments/wiki.mjs");
const { translateBatch } = require("../supabase/functions/wiki-comments/translate.mjs");

const page = { slug: "test_ex", page: 0, translate: false };
const html = (text = "難しい") => '<script type="application/json" id="__NUXT_DATA__">' +
  JSON.stringify([{ path: 1, revision: 2 }, "難易度表/test_ex", 1, { comments: 4, total: 2 }, [5],
    { id: 6, path: 1, body: 7, createdAt: 8, profiles: 9, replyToName: 10 }, 42, text,
    "2026-01-01T00:00:00Z", { name: 11 }, "player", "wiki author"]) + "</script>";

test("catalog contains a distinct valid Wiki link for each stable chart ID", () => {
  global.window = {};
  require("../record-identity");
  const pages = require("../diff/wiki-pages.json");
  const seen = new Set();
  for (let level = 46; level <= 50; level++) {
    const songs = fs.readFileSync(path.join(__dirname, "../diff", level + ".txt"), "utf8")
      .split(/\r?\n/).filter(Boolean).map(line => {
        const [genre, title] = line.split("\t").slice(-6);
        return { genre, title, level };
      });
    for (const song of window.POPN_RECORDS.prepareSongCatalog(songs)) {
      const slug = pages[song.id];
      assert.ok(validRequest({ ...page, slug }), song.id);
      assert.ok(!seen.has(slug), slug);
      seen.add(slug);
    }
  }
  delete global.window;
});

test("Wiki request isolation, on-demand translation, cache reuse and stale fallback", async () => {
  let row, calls = [], down = false, source = html();
  const read = wikiReader({ get: async () => structuredClone(row), put: async next => { row = structuredClone(next); } },
    async url => {
      calls.push(String(url));
      if (down) return new Response("", { status: 503 });
      if (String(url).startsWith("https://popn.wiki/")) return new Response(source);
      assert.equal(url.origin, "https://translate.googleapis.com");
      assert.equal(url.searchParams.get("q"), "難しい");
      return Response.json([[["很难"]]]);
    });
  for (const slug of ["../path_ex", "https://fake/test_ex", "test?foo_ex", "%2e_ex", "abc"]) {
    await assert.rejects(read({ ...page, slug }));
  }
  assert.throws(() => parseComments(source, "other_ex"));
  assert.throws(() => parseComments("<html></html>", "test_ex"));
  const one = await read(page);
  assert.equal(calls.length, 1);
  assert.equal(one.comments[0].author, "wiki author");
  assert.equal(one.comments[0].replyTo, "player");
  const zh = { ...page, translate: true };
  assert.equal((await read(zh)).comments[0].zh, "很难");
  assert.equal((await read(zh)).comments[0].text, "難しい");
  assert.equal(calls.length, 2);
  row.fetched_at = "2020-01-01";
  down = true;
  assert.equal((await read(zh)).stale, true);
  down = false;
  source = html("変更");
  assert.equal((await read(page)).comments[0].zh, undefined);
  down = true;
  assert.equal((await read(zh)).comments[0].text, "変更");
});

test("translation preserves chart terms and never assigns a merged response to two authors", async () => {
  const comments = [{ text: "罰44フィバマイナ2" }, { text: "ラス殺し" }];
  await assert.rejects(translateBatch(comments, async () => Response.json([[["合并结果"]]])), /Incomplete/);
  assert.ok(comments.every(c => !c.zh));
  await translateBatch(comments, async (url, options) => {
    assert.equal(options.credentials, "omit");
    assert.equal(options.referrerPolicy, "no-referrer");
    assert.ok(!url.searchParams.get("q").includes("ラス殺し"));
    return Response.json([[[url.searchParams.get("q")]]]);
  });
  assert.deepEqual(comments.map(c => c.zh), ["BAD 44 FEVER −2", "尾杀"]);
});

test("short Wiki pages share one request and respect translator rate limits", async () => {
  const comments = Array.from({ length: 5 }, (_, i) => ({ text: "コメント" + i }));
  let calls = 0;
  await translateBatch(comments, async url => {
    calls++;
    return Response.json([[[url.searchParams.get("q").replaceAll("コメント", "评论")]]]);
  });
  assert.equal(calls, 1);
  assert.deepEqual(comments.map(c => c.zh), ["评论0", "评论1", "评论2", "评论3", "评论4"]);
  const limited = async () => {
    calls++;
    return new Response("", { status: 429, headers: { "Retry-After": "90" } });
  };
  await assert.rejects(translateBatch([{ text: "テスト" }], limited), /unavailable/);
  await assert.rejects(translateBatch([{ text: "テスト" }], limited), /paused/);
  assert.equal(calls, 2);
});

test("Supabase roles allow public reading, restrict writes and isolate the Wiki cache", async t => {
  try { require.resolve("@electric-sql/pglite"); }
  catch (error) {
    if (error.code === "MODULE_NOT_FOUND") return t.skip("Install @electric-sql/pglite to test PostgreSQL roles");
    throw error;
  }
  const { PGlite } = require("@electric-sql/pglite");
  const db = new PGlite();
  try {
    const alice = "00000000-0000-0000-0000-000000000001", bob = "00000000-0000-0000-0000-000000000002";
    await db.exec("create role anon; create role authenticated; create role service_role bypassrls;" +
      "create schema auth; grant usage on schema auth to authenticated;" +
      "create function auth.uid() returns uuid language sql as $$ select current_setting('test.uid')::uuid $$;" +
      "create table profiles(id uuid primary key); insert into profiles values ('" + alice + "'),('" + bob + "')");
    await db.exec(fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261219074210_song_comments.sql"), "utf8"));
    await db.exec(fs.readFileSync(path.join(__dirname, "../supabase/migrations/20261219075515_restrict_wiki_cache.sql"), "utf8"));
    await db.exec("set role service_role; insert into wiki_comment_cache values ('test_ex','[]',now()); reset role");
    const post = "insert into song_comments(song_id,user_id,content) values('popn-v2:46:N:EX:test','" + alice + "','ok')";
    await db.exec("set role anon");
    await assert.rejects(db.exec(post), /permission denied/);
    await db.exec("set role authenticated; set test.uid = '" + bob + "'");
    await assert.rejects(db.exec(post), /mismatch|row-level security/);
    await db.exec("set test.uid = '" + alice + "'");
    await db.exec(post);
    await assert.rejects(db.exec(post), /song_comment_rate_limited/);
    await assert.rejects(db.exec("update song_comments set content='x'"), /permission denied/);
    await assert.rejects(db.exec("select * from wiki_comment_cache"), /permission denied/);
    await db.exec("set test.uid = '" + bob + "'; delete from song_comments; set role anon");
    assert.equal((await db.query("select * from song_comments")).rows.length, 1);
    await db.exec("set role authenticated; set test.uid = '" + alice + "'; delete from song_comments");
    assert.equal((await db.query("select * from song_comments")).rows.length, 0);
  } finally { await db.close(); }
});
