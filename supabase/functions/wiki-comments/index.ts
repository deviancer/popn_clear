import { validRequest, wikiReader } from "./wiki.mjs";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, authorization, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Cache-Control": "no-store",
};
const keys: string[] = Object.values(JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}"));
const secret = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") || "{}").default;
const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const headers: Record<string, string> = secret ? { apikey: secret } :
  { apikey: service, Authorization: "Bearer " + service };
const table = Deno.env.get("SUPABASE_URL") + "/rest/v1/wiki_comment_cache";
const read = wikiReader({
  async get(slug: string) {
    const url = new URL(table);
    url.searchParams.set("slug", "eq." + slug);
    const res = await fetch(url, { headers });
    if (!res.ok) throw Error("Cache unavailable");
    return (await res.json())[0];
  },
  async put(row: object) {
    const res = await fetch(table, { method: "POST", headers: { ...headers,
      "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" }, body: JSON.stringify(row) });
    if (!res.ok) throw Error("Cache write failed");
    await res.body?.cancel();
  },
});

Deno.serve(async req => {
  const respond = (status: number, body: object) => Response.json(body, { status, headers: cors });
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return respond(405, { error: "POST required" });
  const key = req.headers.get("apikey");
  if (!key || !keys.includes(key)) return respond(401, { error: "Invalid API key" });
  const request = await req.json().catch(() => null);
  if (!validRequest(request)) return respond(400, { error: "Invalid chart" });
  // Hosted clients translate public text in the browser. The shared Edge IP
  // is rate limited by the translation service.
  try { return respond(200, await read({ ...request, translate: false })); }
  catch (error) {
    console.warn(error instanceof Error ? error.message : "Wiki unavailable");
    return respond(502, { error: "Wiki unavailable" });
  }
});
