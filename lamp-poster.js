// Print the level from its records, independently of viewport size and collapsed sections.
(() => {
  const baseWidth = 1440, margin = 28, rail = 182;
  const inset = 12, columnGap = 10, rowGap = 9;
  const cellStyle = { height: 96, title: 27, genre: 21, gap: 4 };
  const cover = { width: 246, height: 60, gap: 16 };
  const coverSpace = cover.width + cover.gap;
  const ink = "#232342", muted = "#5b607e";
  const family = 'Nunito, "Yu Gothic", Meiryo, "Microsoft YaHei UI", "PingFang SC", sans-serif';
  const groupColors = {
    "入門": "#c2f3f4", "逆詐称": "#c2f3f4", "弱": "#aff1d5", "中": "#b5dcff",
    "強": "#ffc0cb", "詐称": "#ffce9a", "別格": "#d9c7ff", "未定": "#e2e6f1",
  };
  const medalColors = [
    "#e6eaf3", "#b2d1f5", "#b2d1f5", "#b2d1f5", "#cdf4e3", "#ffeac1",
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
  async function loadCovers(job) {
    const { urls, images, controller } = job;
    const pending = urls.values();
    const active = new Set();
    function stop() {
      for (const image of active) image.removeAttribute("src");
    }
    async function worker() {
      while (!controller.signal.aborted) {
        const next = pending.next();
        if (next.done) return;
        const url = next.value;
        const image = new Image();
        active.add(image);
        try {
          image.src = url;
          await image.decode();
          if (!controller.signal.aborted) images.set(url, image);
        } catch {
          // Keep this cell text-only; the other covers are independent.
        } finally {
          active.delete(image);
          job.done++;
          if (coverJob === job && !controller.signal.aborted) coverProgress(job);
        }
      }
    }
    const timeout = setTimeout(() => controller.abort(), 20000);
    controller.signal.addEventListener("abort", stop);
    try {
      await Promise.all(Array.from({length: Math.min(8, urls.size)}, worker));
    } finally {
      clearTimeout(timeout);
      controller.signal.removeEventListener("abort", stop);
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

  function frame(ctx, width, y, h, draw) {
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

  function text(ctx, value, x, y, size, color = ink, align = "center", max = baseWidth, weight = 900) {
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

  function banner(ctx, { player, level, pendingOnly }, mascot, width) {
    const extra = width - baseWidth;
    ctx.save();
    box(ctx, 0, 26, width, 190, 0, "#2bc8e8");
    ctx.clip();
    // The rays, rainbow and stars echo the home banner.
    ctx.save();
    ctx.translate(1120 + extra, 118);
    ctx.fillStyle = "#ffffff23";
    for (let i = 0; i < 20; i++) {
      ctx.rotate(Math.PI / 10);
      ctx.fill(new Path2D("M0 0L2400 -184V184Z"));
    }
    ctx.restore();
    for (let y = 30; y < 216; y += 15) {
      for (let x = 30; x < 435 - y; x += 15) disc(ctx, x, y, 3.5, "#ffffff55");
    }
    ctx.save();
    ctx.translate(extra, 0);
    const rainbow = new Path2D("M775 360C960 142 900 -54 1430 -60");
    ["white", "#ff508a", "#ff943d", "#ffe348", "#66e592", "white"].forEach((color, i) => {
      ctx.save();
      ctx.translate(i * 18, i * 18);
      ctx.strokeStyle = color;
      ctx.lineWidth = i === 0 || i === 5 ? 10 : 29;
      ctx.stroke(rainbow);
      ctx.restore();
    });
    for (const [x, y, r] of [[814,238,41],[888,250,72],
      [937,241,49],[1317,251,62],[1402,236,88]]) disc(ctx, x, y, r, "#fff");
    ctx.restore();
    disc(ctx, 18, 224, 70, "#fff");
    disc(ctx, 96, 243, 61, "#fff");
    const star = new Path2D("M0-28 8-10 28-8 13 6 17 26 0 16-17 26-13 6-28-8-8-10Z");
    const stars = [[65,69,.65],[770 + extra,64,.8],[1361 + extra,61,.78],[222,170,.5]];
    if (extra > 300) stars.push([620 + extra / 2, 68, .5]);
    for (const [x, y, size] of stars) {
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
    const size = Math.max(36, Math.min(72, 72 * (576 + extra) / ctx.measureText(player).width));
    ctx.font = "1000 " + size + "px " + family;
    ctx.lineWidth = size * .15;
    ctx.strokeStyle = ink;
    ctx.strokeText(player, 245, 146, 576 + extra);
    ctx.fillStyle = "white";
    ctx.fillText(player, 245, 145, 576 + extra);
    ctx.translate((pendingOnly ? 1018 : 1118) + extra, 121);
    ctx.rotate(-.065);
    ctx.textAlign = "center";
    ctx.font = "108px Titan";
    ctx.lineWidth = 16;
    ctx.strokeText("Lv." + level, 0, 7);
    ctx.strokeText("Lv." + level, 0, 0);
    ctx.fillText("Lv." + level, 0, 0);
    if (pendingOnly) {
      box(ctx, 178, -32, 168, 72, 20, ink);
      box(ctx, 183, -27, 158, 57, 15, "#ffe348");
      text(ctx, "未clear", 262, 0, 40, ink, "center", 145, 1000);
    }
    ctx.restore();
  }

  function header(ctx, data, art, width) {
    const { stats } = data;
    const { counts } = stats;
    const clearColor = data.level === "46" ? "#8594ab" : data.color;
    const failColor = "#344e73", unplayedColor = "#e2e7f2";
    frame(ctx, width, 26, 430, () => {
      banner(ctx, data, art.mascot, width);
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
        const step = (width - 255) / metrics.length;
        const x = 202 + step * (i + .5);
        if (i) box(ctx, x - step / 2, 252, 2, 68, 1, "#dce1ef");
        text(ctx, label, x + (color ? 13 : 0), 259, 25, muted);
        if (color) disc(ctx, x - ctx.measureText(label).width / 2 - 5, 259, 9, color);
        text(ctx, value, x, 309, 49, ink, "center", 210);
      });
      medals.forEach((id, i) => {
        const step = (width - 108) / medals.length;
        const x = 54 + step * i;
        box(ctx, x, 362, step - 5, 67, 13, medalColors[i + 1]);
        icon(ctx, art.icons[id], x + step * .28, 395, 47);
        text(ctx, stats.medalCounts[id] || 0, x + step * .70, 397, 29, ink, "center", 46);
      });
    });
  }

  function footer(ctx, y, { logo }, width) {
    ctx.textAlign = "left";
    ctx.font = "46px Titan";
    ctx.fillStyle = ink;
    ctx.fillText("popn", 40, y);
    ctx.fillStyle = "#ff457c";
    ctx.fillText("_clear", 40 + ctx.measureText("popn").width, y);
    text(ctx, "定数数据  ·  popn.wiki", width / 2, y, 26, muted);
    text(ctx, "Developed by", width - 388, y, 23, muted, "right");
    ctx.drawImage(logo, width - 368, y - 22, 326, 326 * logo.naturalHeight / logo.naturalWidth);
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
    const largeText = columns < 3 && !song.banner;
    const titleSize = cellStyle.title + (largeText ? 3 : 0);
    const genreSize = cellStyle.genre + (largeText ? 1 : 0);
    const available = w - 96 - (song.banner ? coverSpace : 0);
    const rows = [];
    function addLines(value, size, color, weight) {
      if (!value) return;
      ctx.font = weight + " " + size + "px " + family;
      for (const line of titleLines(ctx, value, available)) {
        const measured = ctx.measureText(line).width;
        // Slightly reduce unusually long unbreakable words before fitting the line.
        const fitted = Math.max(size - 3, Math.min(size, Math.floor(size * available * 1.1 / measured)));
        rows.push({ line, size: fitted, color, weight });
      }
    }
    // The genre already includes the chart type, e.g. (H) or (EX).
    addLines(song.genre, genreSize, muted, 800);
    addLines(song.title, titleSize, song.clear ? ink : muted, 900);
    const contentHeight = rows.reduce((sum, row) => sum + row.size + gap, 0);
    return { ...song, rows, contentHeight };
  }

  function layout(ctx, groups, columns, width, headerScale) {
    const sections = [];
    // Keep the same column boundaries across all difficulty groups, including partial rows.
    const w = (width - 2 * margin - rail - 2 * inset - (columns - 1) * columnGap) / columns;
    let y = 482 + Math.round((headerScale - 1) * 430);
    for (const { major, minor, songs, cleared, total } of groups) {
      let section = sections.at(-1);
      if (section?.major !== major) {
        if (section) y += 22;
        section = { major, width, cellWidth: w, y, bands: [] };
        sections.push(section);
      }
      const band = { minor, cleared, total, y, rows: [] };
      section.bands.push(band);
      y += inset;
      for (let i = 0; i < songs.length; i += columns) {
        if (i) y += rowGap;
        const cells = songs.slice(i, i + columns).map(song => measureCell(ctx, song, w, columns));
        const h = Math.max(cellStyle.height, ...cells.map(cell => cell.contentHeight + 16));
        band.rows.push({ cells, y, h });
        y += h;
      }
      y += inset;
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
    for (const row of song.rows) {
      const lineHeight = row.size + cellStyle.gap;
      const cy = top + lineHeight / 2;
      text(ctx, row.line, x + 80, cy, row.size, row.color, "left", w - 96, row.weight);
      top += lineHeight;
    }
  }

  function sectionRows(ctx, { major, width, cellWidth, bands, y, h }, icons) {
    frame(ctx, width, y, h, () => {
      box(ctx, margin, y, rail, h, 0, groupColors[major]);
      const labelX = margin + rail / 2;
      for (const band of bands) {
        const center = band.y + band.h / 2;
        if (band.y !== y) {
          box(ctx, margin, band.y - 1, rail, 2, 0, "#ffffffce");
          box(ctx, margin + rail, band.y - 1, width - 2 * margin - rail, 2, 0, "#dce1ef");
        }
        const label = band.minor.replace(major, major + " ").trim();
        text(ctx, label, labelX, center - 15, 33, ink, "center", rail - 18);
        text(ctx, band.cleared + " / " + band.total, labelX, center + 22, 24, "#3c4564");
        for (const row of band.rows) {
          row.cells.forEach((song, i) => {
            const x = margin + rail + inset + i * (cellWidth + columnGap);
            songCell(ctx, icons, song, x, row.y, cellWidth, row.h);
          });
        }
      }
    });
  }

  async function render(data, art, columns, withCovers) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { alpha: false });
    const width = withCovers ? baseWidth + (columns - 2) * 660 : columns === 4 ? 1840 : baseWidth;
    const headerScale = Math.min(1.32, (width - 2 * margin) / (baseWidth - 2 * margin));
    const { sections, height } = layout(ctx, data.groups, columns, width, headerScale);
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
    ctx.save();
    ctx.translate(margin, 26);
    ctx.scale(headerScale, headerScale);
    ctx.translate(-margin, -26);
    header(ctx, data, art, (width - 2 * margin) / headerScale + 2 * margin);
    ctx.restore();
    for (const section of sections) sectionRows(ctx, section, art.icons);
    footer(ctx, height - 56, art, width);
    showProgress("正在生成 PNG", 96);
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
  const loading = document.querySelector("#poster-loading");
  const status = document.querySelector("#poster-status");
  const count = document.querySelector("#poster-count");
  const progress = document.querySelector("#poster-progress");
  const warning = document.querySelector("#poster-warning");
  const options = dialog.querySelector(".poster-options");
  const pending = document.querySelector("#poster-pending");
  const preferenceKey = "popn_clear_poster_options";
  let snapshot, assets, images, coverJob, timer, revision = 0;

  function showProgress(message, percent, detail = "") {
    if (status.textContent !== message) status.textContent = message;
    count.textContent = detail;
    progress.hidden = false;
    progress.max = 100;
    progress.value = percent;
  }

  function coverProgress({done, total}) {
    if (total) showProgress("正在加载封面", 88 * done / total, done + " / " + total);
  }

  function prepareCovers(groups) {
    if (!coverJob) {
      const urls = new Set();
      for (const group of groups) {
        for (const song of group.songs) {
          const url = window.POPN_UI.bannerUrl(song.id);
          if (url && !images.has(url)) urls.add(url);
        }
      }
      coverJob = { urls, images, controller:new AbortController(), done:0, total:urls.size };
      coverJob.ready = loadCovers(coverJob);
    }
    coverProgress(coverJob);
    return coverJob.ready;
  }

  function stopCovers() {
    coverJob?.controller.abort();
    coverJob = null;
  }

  function settings() {
    return {
      withCovers: options.querySelector('[name="poster-art"]:checked').value === "on",
      columns: Number(options.querySelector('[name="poster-columns"]:checked').value),
    };
  }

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
    warning.hidden = true;
    scroll.scrollTo(0, 0);
  }

  function refresh(delay = 0, retry = false) {
    reset();
    const current = revision;
    const { withCovers, columns } = settings();
    const ascending = options.querySelector('[name="poster-order"]:checked').value === "asc";
    const pendingOnly = pending.getAttribute("aria-pressed") === "true";
    const data = { ...snapshot, pendingOnly, player: name.value.trim() || "本地玩家" };
    if (!withCovers) stopCovers();
    loading.hidden = false;
    if (pendingOnly) {
      // Only filter the song rows. Keep the original level and group totals.
      data.groups = snapshot.groups.map(group => ({
        ...group, songs: group.songs.filter(song => !song.clear || song.clear === "fail"),
      })).filter(group => group.songs.length);
      if (!data.groups.length) {
        count.textContent = "";
        progress.hidden = true;
        status.textContent = "Lv." + data.level + " 已全部通关！";
        return;
      }
    }
    if (coverJob?.total) coverProgress(coverJob);
    else showProgress("正在准备点灯表", 0);
    timer = setTimeout(async () => {
      try {
        if (retry && withCovers) {
          await window.POPN_UI.loadBanners(snapshot.level);
          if (revision !== current) return;
        }
        assets ??= artwork(snapshot.level, snapshot.color);
        const [art] = await Promise.all([assets, withCovers && prepareCovers(data.groups)]);
        if (revision !== current) return;
        let missing = 0, hasCovers = false;
        if (withCovers) {
          data.groups = data.groups.map(group => ({
            ...group, songs: group.songs.map(song => {
              const banner = images.get(window.POPN_UI.bannerUrl(song.id));
              if (banner) hasCovers = true;
              else missing++;
              return { ...song, banner };
            }),
          }));
        }
        if (ascending !== snapshot.ascending) {
          const rated = data.groups.filter(group => group.major !== "未定");
          const unrated = data.groups.filter(group => group.major === "未定");
          data.groups = rated.reverse().map(group => ({
            ...group, songs: [...group.songs].reverse(),
          })).concat(unrated);
        }
        showProgress("正在绘制点灯表", withCovers ? 90 : 20);
        // Give the browser a chance to paint the progress before drawing the sheet.
        await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
        if (revision !== current) return;
        const blob = await render(data, art, columns, hasCovers);
        if (revision !== current) return;
        preview.src = save.href = URL.createObjectURL(blob);
        await preview.decode();
        if (revision !== current) return;
        zoom.style.setProperty("--poster-zoom-width", Math.max(1920, preview.naturalWidth) + "px");
        progress.value = 100;
        loading.hidden = true;
        zoom.hidden = false;
        if (missing) {
          warning.querySelector("span").textContent = missing + " 首暂缺封面，已保留文字。";
          warning.hidden = false;
        }
      } catch (error) {
        if (revision !== current) return;
        console.error(error);
        stopCovers();
        assets = null;
        reset();
        count.textContent = "";
        progress.hidden = true;
        status.textContent = "无法生成点灯表，请刷新页面后重试。";
      }
    }, delay);
  }

  function open(data) {
    snapshot = data;
    images = new Map();
    let pref;
    try { pref = JSON.parse(localStorage.getItem(preferenceKey)); } catch {}
    const auto = innerWidth <= 768 ? 2 : innerWidth < 1200 ? 3 : 4;
    const columns = [2,3,4].includes(pref?.columns) ? pref.columns : auto;
    options.querySelector('[name="poster-order"][value="' + (data.ascending ? "asc" : "desc") + '"]').checked = true;
    options.querySelector('[name="poster-columns"][value="' + columns + '"]').checked = true;
    options.querySelector('[name="poster-art"][value="' + (pref?.withCovers === false ? "off" : "on") + '"]').checked = true;
    dialog.querySelector(".poster-mascot").innerHTML = window.POPN_UI.pop(data.color, Number(data.level) - 46);
    name.value = data.player;
    setPendingOnly(false);
    dialog.showModal();
  }

  function setPendingOnly(pendingOnly) {
    stopCovers();
    pending.setAttribute("aria-pressed", String(pendingOnly));
    save.download = "popn_clear-Lv" + snapshot.level + (pendingOnly ? "-未clear" : "") + ".png";
    document.querySelector("#poster-title").textContent = "Lv." + snapshot.level + (pendingOnly ? " 未clear" : "") + " 点灯表";
    dialog.querySelector(".poster-hint span").textContent = pendingOnly ? "FAIL 和 NO PLAY " : "本级全部曲目";
    const { total, clear, counts } = snapshot.stats;
    preview.alt = pendingOnly
      ? `未clear 共 ${counts.fail + counts.blank} 首，失败 ${counts.fail} 首，未游玩 ${counts.blank} 首`
      : `共 ${total} 首，已通关 ${clear} 首，Full Combo ${counts.fc} 首，Perfect ${counts.perfect} 首，失败 ${counts.fail} 首，未游玩 ${counts.blank} 首`;
    refresh();
  }

  pending.addEventListener("click", () => setPendingOnly(pending.getAttribute("aria-pressed") !== "true"));
  options.addEventListener("change", () => {
    try { localStorage.setItem(preferenceKey, JSON.stringify(settings())); } catch {}
    refresh();
  });
  warning.querySelector("button").addEventListener("click", () => {
    stopCovers();
    refresh(0, true);
  });
  name.addEventListener("input", () => refresh(300));
  dialog.querySelector(".modal-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    reset();
    stopCovers();
    snapshot = assets = images = null;
    name.value = "";
  });
  window.POPN_POSTER = { open };
})();
