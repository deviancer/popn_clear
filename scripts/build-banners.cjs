"use strict";
// Offline build. Use the site's own chart IDs, including its UPPER and Unicode rules.
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const assert = require("node:assert/strict");
const sran = require("../srandom-data.js");
global.window = {};
require("../record-identity.js");
const { stableSongId } = window.POPN_RECORDS;
const root = path.dirname(__dirname);
const archive = path.join(root, "lamp-covers-local");
const dest = path.join(root, "icon", "banners");
const manifest = path.join(archive, "manifest.json");
if (!fs.existsSync(manifest)) throw new Error("Restore lamp-covers-local from backup first. See BANNER_UPDATE.md");
const { songs } = require(manifest);
const byId = new Map(songs.map(s => [s.songId, s]));
assert.equal(byId.size, songs.length);
const normalize = s => s.normalize("NFKC").toLowerCase().replace(/[\s\u202c]/gu, "")
  .replace(/〜/g, "~").replace(/[♥❤]/g, "♡").replace(/[’′]/g, "'").replace(/‐/g, "-");
const index = new Map();
for (const song of songs) {
  for (const key of new Set([normalize(song.title), normalize(song.genre)])) {
    if (!index.has(key)) index.set(key, []);
    index.get(key).push(song);
  }
}
const aliases = new Map([
  ["已経忍不住了", 1697], ["ませまてぃっく♥ま×ま=まじっく!", 854],
  ["CHIP'N RIDDIM", 443], ["Übertreffen", 369], ["uən", 1690], ['ピアノ協奏曲第1番 "蠍火"', 714],
  ["good night mommy", 1117], ["Sweet Sweet Sweet.", 1028], ["完全無欠の無重力ダイブ)", 1047],
  ["ハッピーハードコア(Sweet Sweet Magic)", 1792], ["Keep the Faith(麻雀格闘倶楽部)", 1832],
  ["朱と碧のランページ(ReGLOSS)", 1976], ["カジノファイヤーことみちゃん(ReGLOSS)", 1974],
  ["カドルコア(hotchpotch pop ver.)(ReGLOSS)", 1975], ["カドルコア(guitar pop ver.)", 1291],
].map(([key, id]) => [normalize(key), id]));
// Only these reviewed S-RANDOM rows use a previous level. Never pick the closest level.
const previous = new Map([
  [1572,48], [1951,47], [134,46], [1425,45], [1466,44], [2067,46], [283,45], [605,45],
  [1256,44], [386,41], [2081,42], [620,45], [1831,44], [1421,42], [1551,45], [13,43],
  [1449,43], [1707,45], [367,45], [1490,44], [1580,44], [850,41], [1702,31], [364,45],
  [469,43], [1671,42], [228,41], [286,43], [200,42], [711,41], [464,41], [445,41],
  [365,40], [112,36], [229,45], [137,39],
]);
function match(row, isSran) {
  const genre = row.genre.replace(/\s*※暫定$/, "");
  const chart = genre.match(/\((EX|H|N|EASY)\)$/)?.[1];
  assert.ok(chart, row.genre);
  const upper = /Ⓤ|\(UPPER\)/.test(genre) || row.title?.endsWith("Ⓤ") === true;
  const key = normalize((isSran ? genre.replace(/\((EX|H|N|EASY)\)$/, "") : row.title).replace(/(?:Ⓤ|\(UPPER\))$/, ""));
  let pool = (index.get(key) || []).filter(s => isSran || normalize(s.title) === key);
  let method = isSran ? "genre-or-title" : "title";
  if (!pool.length && byId.has(aliases.get(key))) {
    pool = [byId.get(aliases.get(key))];
    method = "alias";
  }
  if (isSran && !pool.length) {
    const part = key.match(/^(.+)\(([^()]+)\)$/);
    if (part) {
      pool = (index.get(part[2]) || []).filter(s => normalize(s.title) === part[2]);
      method = "parenthesized-title";
    }
  }
  pool = pool.filter(s => s.upper === upper && s.levels[chart] != null);
  let candidates = pool.filter(s => s.levels[chart] === Number(row.level));
  if (isSran && !candidates.length) {
    candidates = pool.filter(s => previous.get(s.songId) === Number(row.level));
    method += "+previous-level";
  }
  if (candidates.length !== 1) return {reason: candidates.length ? "ambiguous" : "no-match"};
  const s = candidates[0];
  if (isSran && !s.file && s.baseCoverId) {
    // Only manually verified versions may reuse artwork. Preserve both identities.
    const base = byId.get(s.baseCoverId);
    if (!base?.file) return {songId:s.songId, method, reason:"no-image"};
    assert.ok(s.upper && !base.upper && base.title === s.title && base.artist === s.artist);
    return {songId:s.songId, method, baseCoverId:s.baseCoverId};
  }
  return {songId:s.songId, method, ...(s.file ? {} : {reason:"no-image"})};
}
const read = name => fs.readFileSync(path.join(root, "diff", name + ".txt"), "utf8");
const save = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
const links = [], missing = [], files = new Map(), tables = new Map();
for (const s of songs) {
  assert.ok(Number.isSafeInteger(s.songId) && s.songId > 0, s.title);
  if (!s.file) continue;
  assert.equal(s.file, "images/" + String(s.songId).padStart(4, "0") + ".png");
  const data = fs.readFileSync(path.join(archive, s.file));
  assert.equal(createHash("sha256").update(data).digest("hex"), s.sha256, s.file);
  assert.equal(data.readUInt32BE(16), s.width);
  assert.equal(data.readUInt32BE(20), s.height);
}
for (const name of ["46","47","48","49","50", ...sran.TABLE_IDS.map(t => "Sran" + t)]) {
  const isSran = name.startsWith("Sran");
  const rows = isSran ? sran.parseSrandomText(read(name), name.slice(4)).songs :
    read(name).split(/\r?\n/).filter(line => line.trim()).map(line => {
      const [genre, title] = line.split("\t").slice(-6);
      const row = {level:name, genre:genre.trim(), title:title.trim()};
      return {...row, id:stableSongId(row)};
    });
  const ids = new Set(), map = {};
  for (const row of rows) {
    assert.ok(!ids.has(row.id), row.id);
    ids.add(row.id);
    const result = match(row, isSran);
    const link = {chartId:row.id, table:name, level:Number(row.level), genre:row.genre, title:row.title, ...result};
    links.push(link);
    if (result.reason) {
      missing.push(link);
      continue;
    }
    const s = byId.get(result.baseCoverId || result.songId);
    link.file = s.file;
    const token = s.songId + "-" + s.sha256.slice(0, 16);
    map[row.id] = result.baseCoverId ? {base:token} : token;
    files.set(token + ".png", path.join(archive, s.file));
  }
  tables.set(name, map);
  console.log(name, Object.keys(map).length, "/", rows.length);
}
console.log(files.size, "site banners,", missing.length, "unresolved");
for (const row of missing) console.log(row.table, row.genre, row.title || "", row.reason);
if (!missing.length && fs.existsSync(dest)) {
  for (const file of fs.readdirSync(dest)) {
    if (file.endsWith(".png") && !files.has(file)) console.log("Unreferenced after rebuild:", file);
  }
}
if (process.argv.includes("--check")) {
  process.exitCode = missing.length ? 1 : 0;
  return;
}
save(path.join(archive, "missing.json"), missing);
if (missing.length) {
  console.error("Resolve lamp-covers-local/missing.json before replacing the site indexes.");
  process.exitCode = 1;
  return;
}
fs.mkdirSync(dest, {recursive:true});
for (const [file, source] of files) {
  const target = path.join(dest, file);
  if (!fs.existsSync(target) || !fs.readFileSync(source).equals(fs.readFileSync(target))) fs.copyFileSync(source, target);
}
for (const [name, map] of tables) save(path.join(dest, name + ".json"), map);
save(path.join(archive, "bindings.json"), links);
save(path.join(archive, "base-covers.json"), links.filter(row => row.baseCoverId));
// A plain script lets the archive open directly via file:// without running a server.
const gallery = songs.map(({songId, title, genre, artist, upper, file, source, sourcePage, baseCoverId}) =>
  ({songId, title, genre, artist, upper, file, source, sourcePage, baseCoverId:file ? null : baseCoverId, charts:[]}));
const cards = new Map(gallery.map(s => [s.songId, s]));
for (const row of links) {
  const card = cards.get(row.songId);
  if (card) card.charts.push(row);
  else gallery.push({title:row.genre, genre:"", artist:"", upper:row.genre.includes("(UPPER)"), charts:[row]});
}
fs.writeFileSync(path.join(archive, "gallery.js"), "const catalog = " + JSON.stringify(gallery) + ";\n");
