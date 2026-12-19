import { translateBatch } from "./translate.mjs";

// Shared by the Supabase function and the self-hosted Node server.
// The reader only accepts chart slugs and page numbers, never URLs or text to translate.
const DAY = 24 * 60 * 60 * 1000;
const PAGE = 5;

export function validRequest(body) {
  return typeof body?.slug === "string" &&
    /^(?:[\w.-]|[^\x00-\x7f]){1,120}_(?:ex|h|n|easy)$/u.test(body.slug) &&
    Number.isInteger(body.page) && body.page >= 0 && body.page < 200 &&
    typeof body.translate === "boolean";
}

function plainText(node) {
  if (node.type === "text") return node.value;
  if (node.tag === "br") return "\n";
  return (node.children || []).map(plainText).join("") + (node.tag === "p" ? "\n\n" : "");
}

// Nuxt serializes its server-rendered state as a table of references. Read only the
// discussion on the requested page, excluding sidebar activity and private IDs.
export function parseComments(html, slug) {
  const script = html.match(/<script\b[^>]*\bid="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!script) throw Error("Wiki page missing");
  const data = JSON.parse(script[1]);
  const path = "難易度表/" + slug;
  const page = data.find(row => row?.revision != null && data[row.path] === path);
  const discussion = data.find(row => row?.comments != null && row.total != null);
  const rows = data[discussion?.comments];
  if (!page || !Array.isArray(rows) || (!rows.length && data[discussion.total] !== 0)) {
    throw Error("Unexpected Wiki discussion");
  }
  return rows.map(ref => {
    const row = data[ref];
    const id = data[row.id], created = data[row.createdAt], body = data[row.body];
    if (data[row.path] !== path || !Number.isSafeInteger(id) ||
        typeof body !== "string" || !Number.isFinite(Date.parse(created))) {
      throw Error("Unexpected Wiki comment");
    }
    let text = body;
    if (data[row.bodyAst]) {
      try {
        const ast = JSON.parse(data[row.bodyAst]);
        text = plainText(ast.body).replace(/\n{3,}/g, "\n\n").trim() || body;
      } catch { /* Plain Markdown is still safe for textContent. */ }
    }
    return {
      id, created, text,
      author: data[data[row.profiles]?.name] || "匿名",
      replyTo: data[row.replyToName] || null,
    };
  });
}

async function download(url, limit, fetcher) {
  const response = await fetcher(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; popn-clear/1.0; song comments)" },
    signal: AbortSignal.timeout(10000), redirect: "error",
  });
  if (!response.ok) throw Error("Upstream status " + response.status);
  let size = 0, text = "";
  const decoder = new TextDecoder();
  for await (const part of response.body) {
    size += part.length;
    if (size > limit) throw Error("Response too large");
    text += decoder.decode(part, { stream: true });
  }
  return text + decoder.decode();
}

export function wikiReader(cache, fetcher = fetch) {
  const pending = new Map();
  async function read({ slug, page, translate }) {
    let snapshot = await cache.get(slug);
    let stale = false;
    if (!snapshot || Date.now() - Date.parse(snapshot.fetched_at) > DAY) {
      try {
        const url = "https://popn.wiki/" + encodeURIComponent("難易度表") + "/" + encodeURIComponent(slug);
        const comments = parseComments(await download(url, 8 * 1024 * 1024, fetcher), slug);
        const old = new Map(snapshot?.comments.map(c => [c.id, c]));
        for (const c of comments) {
          const prior = old.get(c.id);
          if (prior?.text === c.text && prior.zh) c.zh = prior.zh;
        }
        snapshot = { slug, comments, fetched_at: new Date().toISOString() };
        await cache.put(snapshot);
      } catch (error) {
        if (!snapshot) throw error;
        stale = true;
      }
    }
    const comments = snapshot.comments.slice(page * PAGE, (page + 1) * PAGE);
    let limited = false;
    if (translate && comments.some(c => !c.zh)) {
      try {
        await translateBatch(comments, fetcher);
        await cache.put(snapshot);
      } catch (error) {
        limited = error.cause?.code === "HTTP_429";
      }
    }
    return { comments, count: snapshot.comments.length, pages: Math.ceil(snapshot.comments.length / PAGE),
      fetchedAt: snapshot.fetched_at, stale, limited };
  }

  return async body => {
    if (!validRequest(body)) throw Error("Invalid Wiki request");
    // Serialize refresh and translation of a chart so writes in this worker cannot race.
    const key = body.slug;
    const task = (pending.get(key) || Promise.resolve()).catch(() => {}).then(() => read(body));
    pending.set(key, task);
    try { return await task; }
    finally { if (pending.get(key) === task) pending.delete(key); }
  };
}
