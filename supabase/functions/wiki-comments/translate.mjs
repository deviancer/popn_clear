// Translate game terms separately so the Japanese translator does not
// reinterpret a Chinese term or a gauge/score abbreviation as a name.
const terms = {
  ラス殺し: "尾杀", ラスト殺し: "尾杀", 逆詐称: "定级偏高", 詐称: "定级偏低",
  ソフラン: "变速", フルコン: "FC", 同時押し: "同时押", ボーダー: "通关线",
  弐寺: "IIDX", シュレ猫: "薛定谔的猫", 譜面: "谱面", 乱打: "乱打",
};
function prepare(text, replacements) {
  const mark = term => {
    const id = replacements.push(term) - 1;
    return "[PN" + id + "]";
  };
  return text.replace(/(\d{2})初になりました/g, "Lv.$1を初めてクリアしました")
    .replace(/初(4\d|50)(?!\d)/g, "Lv.$1初クリア")
    .replace(/罰\s*(\d+)/g, (_, count) => mark("BAD " + count) + " ")
    .replace(/フィバマイナ(?:ス)?\s*(\d+)/g, (_, count) => mark("FEVER −" + count))
    .replace(/ラス殺し|ラスト殺し|逆詐称|詐称|ソフラン|フルコン|同時押し|ボーダー|弐寺|シュレ猫|譜面|乱打/g,
      term => mark(terms[term]));
}

let retryAt = 0;
export async function translateBatch(comments, fetcher = fetch) {
  const missing = comments.filter(c => !c.zh);
  if (!missing.length) return;
  if (retryAt > Date.now()) throw Error("Translation paused", { cause: { code: "HTTP_429" } });
  const chunks = [];
  const glossary = new Map();
  for (const comment of missing) {
    const replacements = [];
    glossary.set(comment, replacements);
    const text = /\[PN\d+\]/i.test(comment.text) ? comment.text : prepare(comment.text, replacements);
    const parts = text.match(/\[PN\d+\]|[\s\S]/gu) || [];
    while (parts.length) chunks.push({ comment, text: parts.splice(0, 450).join("") });
  }
  // Bound URL length and keep comments distinct. A failed or ambiguous batch
  // must never assign a translation to the wrong author.
  const translated = new Map();
  while (chunks.length) {
    const group = [chunks.shift()];
    let query = group[0].text;
    while (chunks.length && query.length + chunks[0].text.length < 680 &&
           !group[0].text.includes("===") && !chunks[0].text.includes("===")) {
      group.push(chunks.shift());
      query += "\n\n===\n\n" + group.at(-1).text;
    }
    const url = new URL("https://translate.googleapis.com/translate_a/single");
    url.search = new URLSearchParams({ client: "gtx", sl: "ja", tl: "zh-CN", dt: "t", q: query });
    const response = await fetcher(url, {
      signal: AbortSignal.timeout(10000), credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
    });
    if (!response.ok) {
      if (response.status === 429) {
        const after = response.headers.get("Retry-After");
        const when = Number(after) > 0 ? Date.now() + Number(after) * 1000 : Date.parse(after);
        retryAt = Math.max(Date.now() + 60000, when || 0);
      }
      await response.body?.cancel();
      throw Error("Translation unavailable", { cause: { code: "HTTP_" + response.status } });
    }
    const result = await response.json();
    const full = result[0].map(piece => piece[0]).join("");
    const lines = group.length === 1 ? [full] : full.split(/\s*===\s*/);
    if (lines.length !== group.length || lines.some(line => !line.trim())) throw Error("Incomplete translation");
    group.forEach(({ comment }, i) => translated.set(comment, (translated.get(comment) || "") + lines[i].trim()));
  }
  for (const [comment, text] of translated) {
    const replacements = glossary.get(comment);
    comment.zh = text.replace(/\[\s*PN\s*(\d+)\s*\]/gi, (token, i) => replacements[i] ?? token);
  }
}
