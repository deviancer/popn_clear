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
  const api = { summarize, next };
  if (typeof module === "object") module.exports = api;
  else root.POPN_LAMPS = api;
})(globalThis);
