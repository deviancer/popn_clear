// The comparison view borrows the normal sheet's list, cards and record handlers.
window.createSongCompare = function ({ list, renderCard, makeSongSearch, matchesLamp, read, statistics, iconPath }) {
  const view = document.querySelector("#compare-view");
  const find = selector => view.querySelector(selector);
  const message = find(".compare-message");
  const query = find("#compare-query");
  const filter = find("#compare-filter");
  const results = find("#compare-results");
  const rail = find(".compare-rail");
  const position = find("#compare-position");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const steps = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 };
  const lampTypes = [
    ["perfect", "Perfect", "#ffe136"], ["fc", "FC", "#3dd9ed"], ["clear", "Clear", "#f64942"],
    ["fail", "Fail", "#9ba1ac"], ["blank", "未记录", "#191927"],
  ];
  let catalog, metadata, level, request, motion;
  let sequence = [], index = 0, order = "title";
  try {
    if (localStorage.getItem("popn_compare_order") === "genre") order = "genre";
  } catch { /* Use title order when storage is unavailable. */ }
  const remembered = new Map();
  filter.replaceChildren(...Array.from(document.querySelector("#lamp-filter").options, option => option.cloneNode(true)));

  // Rows in diff/compare.json follow title order within each level. Fields are
  // decoded stable chart id, artist, title initial, genre position and genre initial.
  // Readings of kanji titles cannot be recovered by sorting their display text.
  function loadMetadata() {
    if (!request) {
      request = fetch("./diff/compare.json?v=20261224-1")
        .then(response => {
          if (!response.ok) throw Error("无法读取对照顺序");
          return response.json();
        })
        .then(rows => new Map(rows.map(([id, artist, titleKey, genre, genreKey], title) =>
          [id, { artist, titleKey, genre, genreKey, title }])))
        .catch(error => { request = null; throw error; });
    }
    return request;
  }

  function loading(text = "正在读取曲目…") {
    motion?.cancel();
    catalog = null;
    sequence = [];
    message.textContent = text;
    message.hidden = false;
    results.replaceChildren();
    list.replaceChildren();
  }

  function setActive(enabled) {
    view.hidden = !enabled;
    if (enabled) find(".compare-clip").append(list);
    loading();
  }

  async function render(songs, currentLevel) {
    if (!songs.length) return;
    if (catalog !== songs) {
      loading();
      catalog = songs;
      level = currentLevel;
      query.value = "";
      filter.value = "all";
      try {
        metadata = await loadMetadata();
      } catch {
        if (catalog === songs) loading("对照顺序读取失败，请点击等级重试。");
        return;
      }
      if (catalog !== songs) return;
      try {
        if (!remembered.has(level)) remembered.set(level, localStorage.getItem("popn_compare_" + level));
      } catch { /* Keep the selection in memory when storage is unavailable. */ }
      arrange(remembered.get(level));
      message.hidden = true;
    }
    if (!sequence.length) return;
    list.replaceChildren();
    display();
    updateStats();
    search();
  }

  function arrange(selectedId) {
    const byGenre = order === "genre";
    sequence = catalog.map(song => {
      const info = metadata.get(decodeURIComponent(song.id));
      const label = (byGenre ? song.genre : song.title).normalize("NFKC");
      // A chart can arrive in the daily difficulty update before its reading is known.
      const first = label[0]?.toUpperCase() || "#";
      const fallback = /[ァ-ヶ]/.test(first) ? String.fromCharCode(first.charCodeAt(0) - 96)
        : /[ぁ-んA-Z0-9]/.test(first) ? first : "#";
      const key = info ? (byGenre ? info.genreKey : info.titleKey) : fallback;
      const bucket = /[ぁ-ん]/.test(key) ? 0 : /\d/.test(key) ? 1 : key === "#" ? 3 : 2;
      return { song, key, bucket, artist: info?.artist || "", rank: info?.[order] ?? Infinity };
    });
    sequence.sort((a, b) => a.bucket - b.bucket || a.rank - b.rank || a.song.sourceIndex - b.song.sourceIndex);
    index = Math.max(0, sequence.findIndex(entry => entry.song.id === selectedId));
    for (const button of view.querySelectorAll("[data-order]")) {
      button.setAttribute("aria-pressed", String(button.dataset.order === order));
    }
  }

  function wrap(n) {
    return (n % sequence.length + sequence.length) % sequence.length;
  }

  function display(delta = 0) {
    const current = sequence[index];
    const cards = new Map(Array.from(list.children, card => [card.dataset.songId, card]));
    const visible = [];
    for (let offset = -2; offset <= 5; offset++) {
      const { song, artist } = sequence[wrap(index + offset)];
      const card = cards.get(song.id) || renderCard(song);
      const selected = offset === 0;
      card.classList.toggle("is-current", selected);
      card.querySelector(".control-grid").hidden = !selected;
      card.querySelector(".edit-toggle").setAttribute("aria-expanded", String(selected));
      card.querySelector(".song-version").textContent = [artist, song.versionName].filter(Boolean).join(" · ");
      card.querySelector(".song-main").title = [song.title, song.genre, artist].filter(Boolean).join("\n");
      visible.push(card);
    }
    motion?.cancel();
    list.replaceChildren(...visible);
    position.textContent = (index + 1) + " / " + sequence.length;
    rail.firstElementChild.textContent = current.key;
    rail.style.setProperty("--progress", 100 * index / Math.max(1, sequence.length - 1) + "%");
    markCurrent();

    // Only move the eight visible cards. Interrupting a slide never queues another frame loop.
    if (delta && !reducedMotion.matches && list.animate) {
      const distance = Math.sign(delta) * (Math.abs(delta) === 1 ? 40 : 64);
      motion = list.animate([
        { transform: "translateY(" + distance + "px)", opacity: 0.68 },
        { transform: "translateY(0)", opacity: 1 },
      ], { duration: 155, easing: "cubic-bezier(.2,.75,.35,1)" });
    }
    if (remembered.get(level) !== current.song.id) {
      remembered.set(level, current.song.id);
      try { localStorage.setItem("popn_compare_" + level, current.song.id); } catch { /* In-memory fallback. */ }
    }
  }

  function move(delta, repeat = false) {
    if (!sequence.length || !delta) return;
    index = wrap(index + delta);
    display(repeat ? 0 : delta);
  }

  function edit(song) {
    const target = sequence.findIndex(entry => entry.song.id === song.id);
    if (target < 0) return;
    move(target - index);
    list.querySelector(".is-current .clear-select").focus({ preventScroll: true });
  }

  function updateStats() {
    if (!sequence.length) return;
    const { total, clear, counts } = statistics();
    find("#compare-level").textContent = "Lv." + level;
    find("#compare-count").textContent = clear + " / " + total;
    find("#compare-pie strong").textContent = Math.floor(clear * 100 / total) + "%";
    let sum = 0;
    const stops = [];
    const legend = lampTypes.map(([key, label, color]) => {
      const start = sum;
      sum += counts[key];
      stops.push(color + " " + start / total * 100 + "% " + sum / total * 100 + "%");
      const item = document.createElement("span");
      item.style.setProperty("--color", color);
      item.textContent = label + " " + counts[key];
      return item;
    });
    find("#compare-pie").style.background = "conic-gradient(" + stops.join(",") + ")";
    find("#compare-legend").replaceChildren(...legend);

    const ranks = Array(13).fill(0);
    for (const song of catalog) {
      const rank = window.POPN_LAMPS.scoreRank(read(song).scoreRank);
      if (rank) ranks[rank.level]++;
    }
    const grid = find("#compare-rank-grid");
    if (!grid.children.length) {
      for (const rank of window.POPN_LAMPS.scoreRanks) {
        if (rank.value === "s_7_failed") continue;
        const entry = document.createElement("span");
        const icon = new Image(21, 21);
        icon.src = iconPath(rank.value);
        icon.alt = "";
        entry.dataset.rank = rank.level;
        entry.append(icon, rank.label, document.createElement("b"));
        grid.append(entry);
      }
    }
    for (const entry of grid.children) entry.lastElementChild.textContent = ranks[entry.dataset.rank];
    if (filter.value !== "all") search();
  }

  function markCurrent() {
    results.querySelector("[aria-current]")?.removeAttribute("aria-current");
    const selector = results.classList.contains("shortcuts")
      ? '[data-group*="' + sequence[index].key + '"]' : '[data-index="' + index + '"]';
    results.querySelector(selector)?.setAttribute("aria-current", "true");
  }

  function shortcutLine(groups) {
    const line = document.createElement("div");
    line.className = "index-line";
    for (const group of groups) {
      const target = sequence.findIndex(item => group.includes(item.key));
      if (target < 0) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.index = target;
      button.dataset.group = group;
      button.textContent = group.length > 5 ? group[0] + "–" + group.at(-1) : group[0];
      line.append(button);
    }
    return line;
  }

  function search() {
    const text = query.value.normalize("NFKC").toLowerCase().trim();
    const shortcuts = !text && filter.value === "all";
    const matches = find("#compare-matches");
    results.classList.toggle("shortcuts", shortcuts);
    if (shortcuts) {
      matches.textContent = "按首字跳转";
      results.replaceChildren(
        shortcutLine(["あいうえお", "かきくけこ", "さしすせそ", "たちつてと", "なにぬねの",
          "はひふへほ", "まみむめも", "やゆよ", "らりるれろ", "わをん"]),
        shortcutLine(["0123456789", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "#"]),
      );
      markCurrent();
      return;
    }
    const match = makeSongSearch(text);
    const rows = [];
    sequence.forEach(({ song, artist }, i) => {
      if (!match(song) && !artist.normalize("NFKC").toLowerCase().includes(text)) return;
      if (!matchesLamp(song, filter.value)) return;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.index = i;
      if (i === index) button.setAttribute("aria-current", "true");
      const title = document.createElement("strong");
      const detail = document.createElement("small");
      title.textContent = song.title;
      detail.textContent = [song.genre, artist, "BPM " + song.bpm].filter(Boolean).join(" · ");
      const number = document.createElement("b");
      number.textContent = i + 1;
      button.append(number, title, detail);
      rows.push(button);
    });
    matches.textContent = rows.length + " 首";
    results.replaceChildren(...(rows.length ? rows : ["没有找到匹配的谱面"]));
  }

  for (const button of view.querySelectorAll("[data-step]")) {
    button.addEventListener("click", () => move(Number(button.dataset.step)));
  }
  for (const button of view.querySelectorAll("[data-order]")) {
    button.addEventListener("click", () => {
      if (!sequence.length || button.dataset.order === order) return;
      const selected = sequence[index].song.id;
      order = button.dataset.order;
      try { localStorage.setItem("popn_compare_order", order); } catch { /* In-memory fallback. */ }
      arrange(selected);
      display();
      search();
    });
  }
  query.addEventListener("input", () => { search(); results.scrollTop = 0; });
  filter.addEventListener("change", () => { search(); results.scrollTop = 0; });
  results.addEventListener("click", event => {
    const button = event.target.closest("[data-index]");
    if (!button) return;
    move(Number(button.dataset.index) - index);
    find(".compare-songs").scrollIntoView({ block: "nearest" });
  });
  document.addEventListener("keydown", event => {
    if (view.hidden || !sequence.length || !Object.hasOwn(steps, event.key) || event.defaultPrevented ||
        event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.closest("input,select,textarea,[contenteditable]") ||
        document.querySelector("dialog[open],.modal-backdrop:not([hidden]),.app-shell[inert]")) return;
    event.preventDefault();
    move(steps[event.key], event.repeat);
  });

  return { get active() { return !view.hidden; }, setActive, loading, render, edit, updateStats };
};
