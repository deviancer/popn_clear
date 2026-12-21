"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { TABLE_IDS, parseSrandomText } = require("../srandom-data.js");
const root = path.join(__dirname, "..");
const dir = path.join(root, "icon", "banners");
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const window = {};
vm.runInNewContext(read("record-identity.js"), { window });
const maps = {};
for (const table of ["46", "47", "48", "49", "50", ...TABLE_IDS.map(n => "Sran" + n)]) {
  maps[table] = JSON.parse(read("icon/banners/" + table + ".json"));
}

test("banner keys follow chart identity through punctuation, UPPER and reordered rows", () => {
  const all = {};
  for (const [table, map] of Object.entries(maps)) {
    const text = read("diff/" + table + ".txt");
    const ids = table.startsWith("Sran")
      ? parseSrandomText(text, table.slice(4)).songs.map(song => song.id)
      : text.split(/\r?\n/).filter(line => line.trim()).map(line => {
          const [genre, title] = line.split("\t").slice(-6);
          return window.POPN_RECORDS.stableSongId({ level: table, genre: genre.trim(), title: title.trim() });
        });
    assert.deepEqual(Object.keys(map).sort(), ids.sort(), table);
    Object.assign(all, map);
  }
  const get = (level, version, chart, title) =>
    all[["popn-v2", level, version, chart, encodeURIComponent(title)].join(":")];
  assert.match(get(48, "N", "EX", "雪上断火"), /^297-/);
  assert.match(get(50, "N", "EX", "F/S"), /^1830-/);
  assert.match(get(49, "N", "EX", "uən"), /^1690-/);
  assert.match(get(50, "N", "EX", "Popperz Chronicle"), /^1297-/);
  const upper = get(50, "U", "EX", "Popperz Chronicle");
  assert.match(upper, /^1298-/);
  assert.equal(upper, get(46, "U", "H", "Popperz Chronicle"));
  assert.equal(upper, maps.Sran1["sran:v1:1:50:Popperz%20Chronicle(UPPER)(EX)"]);
  // Reviewed exceptions can be retired individually as UPPER artwork is found.
  const allowedBases = new Map([
    ["フォーエバーフレンズ(UPPER)(EX)", 846],
    ["only my railgun(UPPER)(EX)", 900006],
    ["夏祭り(UPPER)(EX)", 900005],
    ["シュガーソングとビターステップ(UPPER)(EX)", 900007],
  ]);
  for (const [key, value] of Object.entries(all)) {
    if (typeof value === "string") continue;
    assert.match(key, /^sran:v1:\d+:\d+:/);
    assert.deepEqual(Object.keys(value), ["base"]);
    const baseId = allowedBases.get(decodeURIComponent(key.split(":").at(-1)));
    assert.ok(baseId && value.base.startsWith(baseId + "-"), key);
  }
});

test("only referenced, content-addressed banner PNGs are shipped", () => {
  const names = new Set();
  for (const entry of Object.values(maps).flatMap(Object.values)) {
    const token = typeof entry === "string" ? entry : entry.base;
    assert.match(token, /^\d+-[a-f0-9]{16}$/);
    const name = token + ".png";
    if (names.has(name)) continue;
    names.add(name);
    const file = fs.readFileSync(path.join(dir, name));
    assert.equal(file.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", name);
    assert.equal(file.subarray(-8, -4).toString(), "IEND", name);
    const ratio = file.readUInt32BE(16) / file.readUInt32BE(20);
    assert.ok(ratio > 4 && ratio < 4.3, name);
    assert.equal(createHash("sha256").update(file).digest("hex").slice(0, 16), token.split("-")[1]);
  }
  assert.deepEqual(fs.readdirSync(dir).filter(f => f.endsWith(".png")).sort(), [...names].sort());
});
