"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { summarize, next, scoreRank, countRanks } = require("../lamps");
const read = record => record;
const lamp = (...records) => summarize(records, read).lamp;
const medal = n => ({
  clear: n === 12 ? "perfect" : n >= 9 ? "fc" : n >= 4 ? "clear" : "fail",
  medal: "c_" + n,
});

test("rank totals count each qualifying chart at every threshold", () => {
  const ranks = (...values) => countRanks(values, scoreRank => ({ scoreRank }));
  assert.deepEqual(ranks("s_8", "s_9", "s_10", "s_11", "s_12"), { AA: 5, AAA: 3, S: 2 });
  assert.deepEqual(ranks("s_11"), { AA: 1, AAA: 1, S: 1 });
  assert.deepEqual(ranks("s_7_failed", "s_7", "s_1", "", null, "s_99"), { AA: 0, AAA: 0, S: 0 });
  assert.deepEqual(countRanks([undefined, { score: "100000" }, { scoreRank: "s" }], read),
    { AA: 1, AAA: 1, S: 1 });
  assert.equal(scoreRank("s_7_failed").level, scoreRank("s_7").level);
  assert.ok(scoreRank("s_10").level > scoreRank("s_9").level);
});

test("each group displays the best medal earned by every member", () => {
  assert.equal(lamp(), "");
  assert.equal(lamp(undefined, medal(12)), "");
  assert.equal(lamp({score: "90000"}, medal(7)), "");
  assert.equal(lamp(medal(3), medal(8)), "fail");
  assert.equal(lamp(medal(4), medal(7)), "clear");
  assert.equal(lamp({clear:"normal"}, medal(8)), "clear");
  assert.equal(lamp(medal(8), medal(7), medal(11)), "diamond");
  assert.equal(lamp(medal(9), medal(8), medal(12)), "star");
  assert.equal(lamp(medal(9), medal(10)), "fc");
  assert.equal(lamp(medal(10), medal(11)), "silverDiamond");
  assert.equal(lamp(medal(11), medal(12)), "silverStar");
  assert.equal(lamp(medal(12), medal(12)), "perfect");
  assert.equal(summarize([undefined,medal(1),medal(4),medal(10),medal(12)], read).cleared, 3);
});
test("quick taps cycle through perfect, failed, blank and bronze", () => {
  const blank = { clear: "", medal: "" };
  for (const start of [null, {}, medal(4), medal(5)]) assert.deepEqual(next(start), medal(6));
  for (const failed of [medal(1), medal(2), medal(3), { clear: "failed" }]) assert.deepEqual(next(failed), blank);
  let record = blank;
  for (let round = 0; round < 2; round++) {
    for (const expected of [6, 7, 8, 9, 10, 11, 12, 3, null]) {
      record = next(record);
      assert.deepEqual(record, expected ? medal(expected) : blank);
    }
  }
});
