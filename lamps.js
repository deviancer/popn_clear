// A group's medal is the lowest achievement attained on every chart.
(function (root) {
  const badges = {
    fail: ["已游玩", "c_3"], clear: ["全通", "c_6"], diamond: ["全棱", "c_7"],
    star: ["全星", "c_8"], fc: ["全连", "c_9"], silverDiamond: ["全银棱", "c_10"],
    silverStar: ["全银星", "c_11"], perfect: ["全 P", "c_12"],
  };
  const order = Object.keys(badges);
  function tier(record) {
    switch (record?.clear) {
      case "fail": case "failed": return 0;
      case "clear": case "normal": case "easy":
        return record.medal === "c_8" ? 3 : record.medal === "c_7" ? 2 : 1;
      case "fc": return record.medal === "c_11" ? 6 : record.medal === "c_10" ? 5 : 4;
      case "perfect": return 7;
      default: return -1;
    }
  }
  function summarize(songs, read) {
    let lowest = Infinity, cleared = 0;
    for (const song of songs) {
      const value = tier(read(song));
      lowest = Math.min(lowest, value);
      if (value > 0) cleared++;
    }
    const lamp = order[lowest] || "";
    return { lamp, cleared, total: songs.length, badge: badges[lamp] };
  }
  function next(record) {
    const current = tier(record);
    if (current === 7) return { clear: "fail", medal: badges.fail[1] };
    if (current === 0) return { clear: "", medal: "" };
    // Easy/assist clears precede the bronze circle.
    const assist = record?.clear === "clear" && ["c_4", "c_5"].includes(record.medal);
    const index = assist ? 1 : Math.max(1, current + 1);
    return { clear: index === 7 ? "perfect" : index >= 4 ? "fc" : "clear", medal: badges[order[index]][1] };
  }
  // Scores and ranks are entered separately. A missing rank stays ungraded.
  const scoreRanks = [
    { value: "s_12", label: "S+", level: 12 },
    { value: "s_11", label: "S", level: 11 },
    { value: "s_10", label: "AAA", level: 10 },
    { value: "s_9", label: "AA+", level: 9 },
    { value: "s_8", label: "AA", level: 8 },
    { value: "s_7_failed", label: "A+ failed", level: 7 },
    { value: "s_7", label: "A+", level: 7 },
    { value: "s_6", label: "A", level: 6 },
    { value: "s_5", label: "B+", level: 5 },
    { value: "s_4", label: "B", level: 4 },
    { value: "s_3", label: "C", level: 3 },
    { value: "s_2", label: "D", level: 2 },
    { value: "s_1", label: "E", level: 1 },
  ];
  const rankByValue = new Map();
  for (const rank of scoreRanks) {
    rankByValue.set(rank.value, rank);
    rankByValue.set(rank.label.toLowerCase(), rank);
  }
  function scoreRank(value) {
    return typeof value === "string" ? rankByValue.get(value.trim().toLowerCase()) : undefined;
  }
  function countRanks(songs, read) {
    const counts = { AA: 0, AAA: 0, S: 0 };
    for (const song of songs) {
      const level = scoreRank(read(song)?.scoreRank)?.level || 0;
      if (level >= 8) counts.AA++;
      if (level >= 10) counts.AAA++;
      if (level >= 11) counts.S++;
    }
    return counts;
  }
  const api = { summarize, next, scoreRanks, scoreRank, countRanks };
  if (typeof module === "object") module.exports = api;
  else root.POPN_LAMPS = api;
})(globalThis);
