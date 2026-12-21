(() => {
  const levels = document.getElementById("levels");
  const buttons = document.querySelectorAll("[data-mode]");
  const resume = document.getElementById("resume");
  const cache = new Map();
  function read(key) {
    try { return JSON.parse(localStorage.getItem("popn_clear_" + key)) || {}; }
    catch { return {}; }
  }
  function url(isSran, id) {
    return isSran ? "./srandom.html?table=" + id : "./sheet.html?level=" + id;
  }
  function summary(isSran, id, text) {
    if (isSran) {
      const api = window.POPN_SRANDOM_DATA;
      const songs = api.parseSrandomText(text, id).songs;
      const legacy = id === 5 ? api.remapRecordTable(read("sran0"), "0", "5") : {};
      const records = {...legacy, ...read("sran" + id)};
      const cleared = songs.filter(song => ["clear","easy-clear"].includes(api.recordStatus(records, song))).length;
      return {total:songs.length, cleared};
    }
    const api = window.POPN_RECORDS;
    const rows = text.split(/\r?\n/).filter(row => row.trim()).map((row, sourceIndex) => {
      const [genre, title] = row.split("\t").slice(-6);
      return {level:id, sourceIndex, genre:genre.trim(), title:title.trim()};
    });
    const songs = api.attachPublishedLegacyIds(api.prepareSongCatalog(rows), id);
    const records = read("lv" + id);
    return window.POPN_LAMPS.summarize(songs, song => api.resolveSongRecord(records, song));
  }
  async function fillCard(card, isSran, id) {
    const name = (isSran ? "Sran" : "") + id;
    const info = card.querySelector(".card-info");
    try {
      if (!cache.has(name)) {
        const response = await fetch("./diff/" + name + ".txt", {cache:"no-store"});
        if (!response.ok) throw Error("无法载入 " + name);
        cache.set(name, await response.text());
      }
      const {total,cleared,badge} = summary(isSran,id,cache.get(name));
      const percent = total ? Math.floor(cleared * 100 / total) : 0;
      const label = badge && cleared === total ? `<img src="./icon/${badge[1]}.png" alt="">${badge[0]}` : "CLEAR";
      info.innerHTML = `<span class="level-count"><b>${label}</b><span><strong>${cleared}</strong> / ${total}</span></span>
        <span class="level-bar"><i><i style="width:${percent}%"></i></i><b>${percent}%</b></span>`;
    } catch (error) {
      console.warn(error);
      info.textContent = "进度暂不可用";
    }
  }
  function render(isSran) {
    buttons.forEach(b => b.setAttribute("aria-pressed", String((b.dataset.mode === "sran") === isSran)));
    levels.replaceChildren();
    for (let i = 0; i < 5; i++) {
      const id = isSran ? Number(window.POPN_SRANDOM_DATA.TABLES_EASY_FIRST[i]) : 46 + i;
      const card = document.createElement("a");
      card.className = "level-card" + (isSran ? " sran" : "");
      card.href = url(isSran, id);
      card.dataset.key = i + 1;
      card.innerHTML = `<div class="level-art"><span><small>${isSran ? "Sran" : "Lv."}</small>${id}</span>
        ${POPN_UI.pop("var(--level)",i)}${POPN_UI.icon("spark")}${POPN_UI.icon("spark")}</div>
        <div class="card-info">读取进度中…</div>`;
      levels.append(card);
      fillCard(card,isSran,id);
    }
  }
  function refresh() {
    const last = read("last");
    const sran = last.type === "sran";
    if ((sran ? /^[1-5]$/ : /^(4[6-9]|50)$/).test(last.id)) {
      resume.href = url(sran,last.id);
      resume.querySelector("span").textContent = "继续 " + (sran ? "Sran " : "Lv.") + last.id;
    }
    render(sran);
  }
  buttons.forEach(b => b.onclick = () => render(b.dataset.mode === "sran"));
  document.getElementById("help").onclick = () => document.querySelector(".guide").showModal();
  refresh();
  window.addEventListener("pageshow", e => { if (e.persisted) refresh(); });
  window.addEventListener("storage", () => render(buttons[1].getAttribute("aria-pressed") === "true"));
})();
