// Print the level from its records, independently of viewport size and collapsed sections.
(() => {
  const width = 1440, margin = 28, rail = 182, startY = 482;
  const cellStyle = { height: 96, title: 27, genre: 21, score: 22, gap: 4 };
  const cover = { width: 246, height: 60, gap: 16 };
  const coverSpace = cover.width + cover.gap;
  const ink = "#232342", muted = "#5b607e";
  const family = 'Nunito, "Yu Gothic", Meiryo, "Microsoft YaHei UI", "PingFang SC", sans-serif';
  const groupColors = {
    "入門": "#c2f3f4", "逆詐称": "#c2f3f4", "弱": "#aff1d5", "中": "#b5dcff",
    "強": "#ffc0cb", "詐称": "#ffce9a", "別格": "#d9c7ff", "未定": "#e2e6f1",
  };
  const medalColors = [
    "#e6eaf3", "#d7e8fa", "#d7e8fa", "#d7e8fa", "#cdf4e3", "#ffeac1",
    "#ffe2d1", "#ffe2d1", "#ffe2d1", "#e4e5fd", "#e4e5fd", "#e4e5fd", "#fff09e",
  ];
  const medals = Array.from({ length: 12 }, (_, i) => "c_" + (i + 1));

  async function loadImage(url) {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  }

  // Cards are lazy-loaded and may be filtered out. Export from the level snapshot.
  async function loadCovers(data) {
    const queue = new Map();
    for (const group of data.groups) {
      for (const song of group.songs) {
        const url = window.POPN_UI.bannerUrl(song.id);
        if (!url) continue;
        if (!queue.has(url)) queue.set(url, []);
        queue.get(url).push(song);
      }
    }
    const pending = queue.entries();
    const active = new Set();
    let stopped = false;
    function stop() {
      stopped = true;
      for (const image of active) image.removeAttribute("src");
    }
    async function worker() {
      while (!stopped) {
        const next = pending.next();
        if (next.done) return;
        const [url, songs] = next.value;
        const image = new Image();
        active.add(image);
        try {
          image.src = url;
          await image.decode();
          for (const song of songs) song.banner = image;
        } catch {
          // Keep this cell text-only; the other covers are independent.
        } finally {
          active.delete(image);
        }
      }
    }
    const timeout = setTimeout(stop, 20000);
    dialog.addEventListener("close", stop);
    try {
      await Promise.all(Array.from({length: Math.min(8, queue.size)}, worker));
    } finally {
      clearTimeout(timeout);
      dialog.removeEventListener("close", stop);
    }
  }

  async function artwork(level, color) {
    const face = window.POPN_UI.pop(color, Number(level) - 46)
      .replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" ');
    const [mascot, logo, icons] = await Promise.all([
      loadImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(face)),
      loadImage("./icon/DeviancerENE-en.png"),
      Promise.all(medals.map(id => loadImage("./icon/" + id + ".png"))),
      document.fonts.load("64px Titan"), document.fonts.load("900 28px Nunito"),
    ]);
    return { mascot, logo, icons: Object.fromEntries(medals.map((id, i) => [id, icons[i]])) };
  }

  function box(ctx, x, y, w, h, r, color) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function frame(ctx, y, h, draw) {
    const w = width - margin * 2;
    box(ctx, margin, y + 5, w, h, 26, ink);
    box(ctx, margin, y, w, h, 26, "white");
    ctx.save();
    ctx.clip();
    draw();
    ctx.restore();
    ctx.beginPath();
    ctx.roundRect(margin, y, w, h, 26);
    ctx.lineWidth = 3;
    ctx.strokeStyle = ink;
    ctx.stroke();
  }

  function text(ctx, value, x, y, size, color = ink, align = "center", max = width, weight = 900) {
    ctx.font = weight + " " + size + "px " + family;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(String(value), x, y, max);
  }

  function icon(ctx, image, cx, cy, size) {
    const ratio = size / Math.max(image.naturalWidth, image.naturalHeight);
    const w = image.naturalWidth * ratio, h = image.naturalHeight * ratio;
    ctx.drawImage(image, cx - w / 2, cy - h / 2, w, h);
  }

  function disc(ctx, x, y, r, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function banner(ctx, { player, level }, mascot) {
    ctx.save();
    box(ctx, 0, 26, width, 190, 0, "#2bc8e8");
    ctx.clip();
    // The rays, rainbow and stars echo the home banner.
    ctx.save();
    ctx.translate(1120, 118);
    ctx.fillStyle = "#ffffff23";
    for (let i = 0; i < 20; i++) {
      ctx.rotate(Math.PI / 10);
      ctx.fill(new Path2D("M0 0L1500 -115V115Z"));
    }
    ctx.restore();
    for (let y = 30; y < 216; y += 15) {
      for (let x = 30; x < 435 - y; x += 15) disc(ctx, x, y, 3.5, "#ffffff55");
    }
    const rainbow = new Path2D("M775 360C960 142 900 -54 1430 -60");
    ["white", "#ff508a", "#ff943d", "#ffe348", "#66e592", "white"].forEach((color, i) => {
      ctx.save();
      ctx.translate(i * 18, i * 18);
      ctx.strokeStyle = color;
      ctx.lineWidth = i === 0 || i === 5 ? 10 : 29;
      ctx.stroke(rainbow);
      ctx.restore();
    });
    for (const [x, y, r] of [[18,224,70],[96,243,61],[814,238,41],[888,250,72],
      [937,241,49],[1317,251,62],[1402,236,88]]) disc(ctx, x, y, r, "#fff");
    const star = new Path2D("M0-28 8-10 28-8 13 6 17 26 0 16-17 26-13 6-28-8-8-10Z");
    for (const [x, y, size] of [[65,69,.65],[770,64,.8],[1361,61,.78],[222,170,.5]]) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(x % 2 ? -.25 : .28);
      ctx.scale(size, size);
      ctx.fillStyle = "#ffe348";
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 5;
      ctx.stroke(star);
      ctx.fill(star);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(146, 121);
    ctx.rotate(-.19);
    icon(ctx, mascot, 0, 0, 152);
    ctx.restore();
    box(ctx, 246, 58, 158, 38, 19, ink);
    text(ctx, "PLAYER ID", 325, 78, 24, "white");
    ctx.textAlign = "left";
    ctx.font = "1000 72px " + family;
    const size = Math.max(36, Math.min(72, 72 * 576 / ctx.measureText(player).width));
    ctx.font = "1000 " + size + "px " + family;
    ctx.lineWidth = size * .15;
    ctx.strokeStyle = ink;
    ctx.strokeText(player, 245, 146, 576);
    ctx.fillStyle = "white";
    ctx.fillText(player, 245, 145, 576);
    ctx.translate(1118, 121);
    ctx.rotate(-.065);
    ctx.textAlign = "center";
    ctx.font = "108px Titan";
    ctx.lineWidth = 16;
    ctx.strokeText("Lv." + level, 0, 7);
    ctx.strokeText("Lv." + level, 0, 0);
    ctx.fillText("Lv." + level, 0, 0);
    ctx.restore();
  }

  function header(ctx, data, art) {
    const { stats } = data;
    const { counts } = stats;
    const clearColor = data.level === "46" ? "#8594ab" : data.color;
    const failColor = "#344e73", unplayedColor = "#e2e7f2";
    frame(ctx, 26, 430, () => {
      banner(ctx, data, art.mascot);
      // FC and P are already included in CLEAR. Leave the unplayed arc empty.
      const angle = count => (count / stats.total * 2 - .5) * Math.PI;
      function arc(from, to, color) {
        if (from === to) return;
        ctx.beginPath();
        ctx.arc(124, 286, 47, angle(from), angle(to));
        ctx.lineWidth = 12;
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      arc(0, stats.total, unplayedColor);
      arc(0, stats.clear, clearColor);
      arc(stats.clear, stats.clear + counts.fail, failColor);
      text(ctx, Math.floor(stats.clear * 100 / stats.total) + "%", 124, 287, 26, ink, "center", 76);
      const metrics = [
        ["CLEAR", stats.clear + " / " + stats.total, clearColor],
        ["FULL COMBO", counts.fc], ["PERFECT", counts.perfect],
        ["FAIL", counts.fail, failColor], ["NO PLAY", counts.blank, unplayedColor],
      ];
      metrics.forEach(([label, value, color], i) => {
        const x = 321 + 237 * i;
        if (i) box(ctx, x - 119, 252, 2, 68, 1, "#dce1ef");
        text(ctx, label, x + (color ? 13 : 0), 259, 25, muted);
        if (color) disc(ctx, x - ctx.measureText(label).width / 2 - 5, 259, 9, color);
        text(ctx, value, x, 309, 49, ink, "center", 210);
      });
      medals.forEach((id, i) => {
        const x = 54 + 111 * i;
        box(ctx, x, 362, 106, 67, 13, medalColors[i + 1]);
        icon(ctx, art.icons[id], x + 31, 395, 47);
        text(ctx, stats.medalCounts[id] || 0, x + 78, 397, 29, ink, "center", 46);
      });
    });
  }

  function footer(ctx, y, { logo }) {
    ctx.textAlign = "left";
    ctx.font = "46px Titan";
    ctx.fillStyle = ink;
    ctx.fillText("popn", 40, y);
    ctx.fillStyle = "#ff457c";
    ctx.fillText("_clear", 40 + ctx.measureText("popn").width, y);
    text(ctx, "定数数据  ·  popn.wiki", 721, y, 26, muted);
    text(ctx, "Developed by", 1052, y, 23, muted, "right");
    ctx.drawImage(logo, 1072, y - 22, 326, 326 * logo.naturalHeight / logo.naturalWidth);
  }

  // Keep Latin words together where possible. Very long names grow the row.
  function titleLines(ctx, title, maxWidth) {
    const width = ctx.measureText(title).width;
    if (width <= maxWidth * 1.1) return [title];
    const target = width / Math.ceil(width / (maxWidth * 1.06));
    const lines = [];
    let line = "";
    for (const word of title.match(/(?:[-A-Za-z0-9'’]+|.)Ⓤ?(?:\((?:EX|H|N|EASY)\))?/gu) || []) {
      const next = ctx.measureText(line + word).width;
      const end = next > maxWidth * 1.08 || (next > target && ctx.measureText(line).width > target * .82);
      if (line && end && !/^[Ⓤ!?！？」』、。・〜～)\s]$/u.test(word)) {
        lines.push(line);
        line = "";
      }
      if (line || word.trim()) line += word;
    }
    if (line && lines.length && ctx.measureText(lines.at(-1) + line).width <= maxWidth * 1.1) {
      lines[lines.length - 1] += line;
    } else if (line) lines.push(line);
    return lines.map(value => value.trimEnd());
  }

  function measureCell(ctx, song, w, columns) {
    const { gap } = cellStyle;
    const scoreSize = song.banner ? 20 : cellStyle.score;
    const largeText = columns < 3 && !song.banner;
    const titleSize = cellStyle.title + (largeText ? 3 : 0);
    const genreSize = cellStyle.genre + (largeText ? 1 : 0);
    const score = [song.rank, song.score].filter(v => v || v === 0).join("  ");
    ctx.font = "900 " + scoreSize + "px " + family;
    const scoreWidth = Math.min(ctx.measureText(score).width, 160);
    const available = w - 96 - (song.banner ? coverSpace : 0);
    const rows = [];
    function addLines(value, size, color, weight) {
      if (!value) return;
      ctx.font = weight + " " + size + "px " + family;
      for (const line of titleLines(ctx, value, available)) {
        const measured = ctx.measureText(line).width;
        // Slightly reduce unusually long unbreakable words before fitting the line.
        const fitted = Math.max(size - 3, Math.min(size, Math.floor(size * available * 1.1 / measured)));
        rows.push({ line, size: fitted, color, weight, width: measured * fitted / size });
      }
    }
    // The genre already includes the chart type, e.g. (H) or (EX).
    addLines(song.genre, genreSize, muted, 800);
    addLines(song.title, titleSize, song.clear ? ink : muted, 900);
    const fitsScore = row => !song.banner && row && row.width + scoreWidth + 16 <= available;
    const sideScore = score && rows.every(fitsScore);
    if (score && !sideScore) {
      const inline = [rows[0], rows.at(-1)].find(fitsScore);
      if (inline) inline.score = score;
      else addLines(score, scoreSize, muted, 900);
    }
    const contentHeight = rows.reduce((sum, row) => sum + row.size + gap, 0);
    return { ...song, rows, contentHeight, sideScore: sideScore ? score : "" };
  }

  function layout(ctx, groups) {
    const sections = [];
    let y = startY;
    for (const { major, minor, songs, cleared } of groups) {
      let section = sections.at(-1);
      if (section?.major !== major) {
        if (section) y += 22;
        section = { major, y, bands: [] };
        sections.push(section);
      }
      const band = { minor, cleared, total: songs.length, y, rows: [] };
      section.bands.push(band);
      y += 12;
      // Balance the last rows, e.g. seven charts occupy 3 + 2 + 2.
      for (let i = 0; i < songs.length;) {
        const remaining = songs.length - i;
        const count = Math.ceil(remaining / Math.ceil(remaining / 3));
        const columns = count === 3 && songs.slice(i, i + count).some(s => s.banner) ? 2 : count;
        const w = (width - margin * 2 - rail - 14) / columns - 10;
        const cells = songs.slice(i, i + columns).map(song => measureCell(ctx, song, w, columns));
        const h = Math.max(cellStyle.height, ...cells.map(cell => cell.contentHeight + 16));
        band.rows.push({ cells, y, w, h });
        y += h + 9;
        i += columns;
      }
      y += 3;
      band.h = y - band.y;
      section.h = y - section.y;
    }
    return { sections, height: y + 124 };
  }

  function songCell(ctx, icons, song, x, y, w, h) {
    const number = medals.indexOf(song.medal) + 1;
    const center = y + h / 2;
    const fill = medalColors[number || ({ clear: 6, fc: 9, perfect: 12, fail: 3 }[song.clear] || 0)];
    box(ctx, x, y, w, h, 13, fill);
    if (number) {
      icon(ctx, icons[song.medal], x + 41, center, 56);
    } else if (song.clear) {
      const labels = { clear: ["CLEAR"], fc: ["FULL", "COMBO"], perfect: ["PERFECT"], fail: ["FAIL"] };
      const lines = labels[song.clear] || [];
      lines.forEach((label, i) => {
        text(ctx, label, x + 41, center + (i - (lines.length - 1) / 2) * 20, 19, ink, "center", 65);
      });
    } else {
      disc(ctx, x + 41, center, 20, "#fff");
      ctx.strokeStyle = "#aeb8ce";
      ctx.lineWidth = 3;
      ctx.stroke();
      box(ctx, x + 31, center - 2, 20, 4, 2, "#aeb8ce");
    }
    if (song.banner) {
      const { naturalWidth, naturalHeight } = song.banner;
      const scale = Math.min(1, cover.width / naturalWidth, cover.height / naturalHeight);
      const bw = naturalWidth * scale, bh = naturalHeight * scale;
      const bx = Math.round(x + 80 + (cover.width - bw) / 2), by = Math.round(center - bh / 2);
      box(ctx, bx - 1, by - 1, bw + 2, bh + 2, 3, "#2323424d");
      ctx.drawImage(song.banner, bx, by, bw, bh);
      x += coverSpace;
      w -= coverSpace;
    }
    let top = center - song.contentHeight / 2;
    if (song.sideScore) text(ctx, song.sideScore, x + w - 16, center, cellStyle.score, muted, "right", 160);
    for (const row of song.rows) {
      const lineHeight = row.size + cellStyle.gap;
      const cy = top + lineHeight / 2;
      text(ctx, row.line, x + 80, cy, row.size, row.color, "left", w - 96, row.weight);
      if (row.score) text(ctx, row.score, x + w - 16, cy, cellStyle.score, muted, "right", 160);
      top += lineHeight;
    }
  }

  function sectionRows(ctx, { major, bands, y, h }, icons) {
    frame(ctx, y, h, () => {
      box(ctx, margin, y, rail, h, 0, groupColors[major]);
      for (const band of bands) {
        const center = band.y + band.h / 2;
        if (band.y !== y) {
          box(ctx, margin, band.y - 1, rail, 2, 0, "#ffffffce");
          box(ctx, margin + rail, band.y - 1, width - 2 * margin - rail, 2, 0, "#dce1ef");
        }
        const label = band.minor.replace(major, major + " ").trim();
        text(ctx, label, margin + rail / 2, center - 15, 33, ink, "center", rail - 18);
        text(ctx, band.cleared + " / " + band.total, margin + rail / 2, center + 22, 24, "#3c4564");
        for (const row of band.rows) {
          row.cells.forEach((song, i) => {
            songCell(ctx, icons, song, margin + rail + 12 + i * (row.w + 10), row.y, row.w, row.h);
          });
        }
      }
    });
  }

  async function render(data, art) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { alpha: false });
    const { sections, height } = layout(ctx, data.groups);
    // Leave headroom on mobile browsers with a 16-megapixel canvas limit.
    const mobile = navigator.maxTouchPoints > 0 || matchMedia("(max-width: 768px)").matches;
    const scale = mobile
      ? Math.min(1, Math.sqrt(14000000 / (width * height)), 10000 / height)
      : Math.min(1, Math.sqrt(32000000 / (width * height)), 24000 / height);
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    ctx.scale(scale, scale);
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = "#f6f8ff";
    ctx.fillRect(0, 0, width, height);
    const tile = document.createElement("canvas");
    tile.width = tile.height = 21;
    disc(tile.getContext("2d"), 8, 8, 1.8, "#d8dff1");
    ctx.fillStyle = ctx.createPattern(tile, "repeat");
    ctx.fillRect(0, 0, width, height);
    header(ctx, data, art);
    for (const section of sections) sectionRows(ctx, section, art.icons);
    footer(ctx, height - 56, art);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    canvas.width = canvas.height = 0;
    if (!blob) throw new Error("PNG encoding failed");
    return blob;
  }

  const dialog = document.querySelector("#poster-dialog");
  const name = document.querySelector("#poster-name");
  const preview = document.querySelector("#poster-image");
  const zoom = document.querySelector("#poster-zoom");
  const scroll = dialog.querySelector(".poster-scroll");
  const save = document.querySelector("#poster-save");
  const status = document.querySelector("#poster-status");
  let snapshot, assets, timer, revision = 0;

  zoom.addEventListener("click", event => {
    const rect = preview.getBoundingClientRect();
    const left = scroll.scrollLeft, top = scroll.scrollTop;
    const x = event.detail ? event.clientX - rect.left : left + scroll.clientWidth / 2;
    const y = event.detail ? event.clientY - rect.top : top + scroll.clientHeight / 2;
    zoom.setAttribute("aria-pressed", String(zoom.getAttribute("aria-pressed") !== "true"));
    // Keep the selected song under the pointer as the image changes size.
    const delta = preview.clientWidth / rect.width - 1;
    scroll.scrollTo(left + delta * x, top + delta * y);
  });

  function reset() {
    clearTimeout(timer);
    revision++;
    if (save.hasAttribute("href")) URL.revokeObjectURL(save.href);
    save.removeAttribute("href");
    preview.removeAttribute("src");
    zoom.hidden = true;
    zoom.setAttribute("aria-pressed", "false");
  }

  function refresh(delay = 0) {
    reset();
    const current = revision;
    status.textContent = "正在生成点灯表…";
    status.hidden = false;
    timer = setTimeout(async () => {
      try {
        assets ??= Promise.all([artwork(snapshot.level, snapshot.color), loadCovers(snapshot)]);
        const [art] = await assets;
        if (revision !== current) return;
        const blob = await render({ ...snapshot, player: name.value.trim() || "本地玩家" }, art);
        if (revision !== current) return;
        preview.src = save.href = URL.createObjectURL(blob);
        status.hidden = true;
        zoom.hidden = false;
      } catch (error) {
        if (revision !== current) return;
        console.error(error);
        status.textContent = "无法生成点灯表，请刷新页面后重试。";
      }
    }, delay);
  }

  function open(data) {
    snapshot = data;
    name.value = data.player;
    save.download = "popn_clear-Lv" + data.level + ".png";
    document.querySelector("#poster-title").textContent = "Lv." + data.level + " 点灯表";
    const { total, clear, counts } = data.stats;
    preview.alt = `共 ${total} 首，已通关 ${clear} 首，Full Combo ${counts.fc} 首，Perfect ${counts.perfect} 首，失败 ${counts.fail} 首，未游玩 ${counts.blank} 首`;
    refresh();
    dialog.showModal();
  }

  name.addEventListener("input", () => refresh(300));
  dialog.querySelector(".modal-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    reset();
    snapshot = assets = null;
    name.value = "";
  });
  window.POPN_POSTER = { open };
})();
