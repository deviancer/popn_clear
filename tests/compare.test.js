"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const read = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
const rows = JSON.parse(read("diff/compare.json"));
const window = {};
vm.runInNewContext(read("record-identity.js"), { window });

test("both comparison orders have one entry per chart, including UPPER and HYPER", () => {
  for (const level of [46, 47, 48, 49, 50]) {
    const expected = read("diff/" + level + ".txt").split(/\r?\n/).filter(line => line.trim()).map(line => {
      const [genre, title] = line.split("\t").slice(-6);
      return decodeURIComponent(window.POPN_RECORDS.stableSongId({ level, genre: genre.trim(), title: title.trim() }));
    });
    const titles = rows.filter(([id]) => id.startsWith("popn-v2:" + level + ":"));
    assert.deepEqual(titles.map(row => row[0]).sort(), expected.sort());
    const genres = [...titles].sort((a, b) => a[3] - b[3]);
    assert.equal(new Set(genres.map(row => row[3])).size, expected.length);
    for (const [, artist, titleKey, position, genreKey] of titles) {
      assert.ok(artist.trim() && Number.isFinite(position));
      for (const key of [titleKey, genreKey]) assert.match(key, /^[あ-ん0-9A-Z#]$/u);
    }
    for (const keys of [titles.map(row => row[2]), genres.map(row => row[4])]) {
      const groups = keys.map(key => /[あ-ん]/u.test(key) ? 0 : /\d/.test(key) ? 1 : key === "#" ? 3 : 2);
      assert.deepEqual(groups, [...groups].sort());
    }
  }
});

test("Lv.47 title neighbours match the cabinet around なまいきプリンセス", () => {
  const titles = rows.map(([id]) => id.replace(/^popn-v2:\d+:[NU]:[A-Z]+:/, ""));
  const index = rows.findIndex(([id]) => id === "popn-v2:47:N:EX:なまいきプリンセス");
  assert.deepEqual(titles.slice(index - 2, index + 3), [
    "突然ゴルゴンゾーラ", "嘆きの樹 (BEMANI SYMPHONY Arr.)", "なまいきプリンセス", "猫侍の逆襲", "螺子之人",
  ]);
});
