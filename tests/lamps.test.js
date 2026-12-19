"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { summarize, next } = require("../lamps");
const read = record => record;
const lamp = (...records) => summarize(records, read).lamp;
const medal = n => ({
  clear: n === 12 ? "perfect" : n >= 9 ? "fc" : n >= 4 ? "clear" : "fail",
  medal: "c_" + n,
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
test("quick taps start at bronze, advance once, and stop at perfect", () => {
  for (const start of [null, {}, medal(1), medal(4), medal(5)]) assert.deepEqual(next(start), medal(6));
  for (let i = 6; i <= 12; i++) assert.deepEqual(next(medal(i)), medal(Math.min(12,i+1)));
});
