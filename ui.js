// Shared navigation and arcade artwork. All icons are local, including offline play.
(() => {
  const paths = {
    home: '<path d="m3 10 9-7 9 7v10H15v-7H9v7H3z"/>',
    sheet: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1M8 12h.1M8 16h.1M12 8h5M12 12h5M12 16h5"/>',
    shuffle: '<path d="M3 6h2c6 0 7 12 13 12h3M18 15l3 3-3 3M3 18h2c2 0 3-1 4-3m5-6c1-2 3-3 5-3h2m-3-3 3 3-3 3"/>',
    room: '<path d="M20 12a8 8 0 0 1-8 7H9l-5 2 1-5a8 8 0 1 1 15-4Z"/><path d="M8 11h.1m3.9 0h.1m3.9 0h.1"/>',
    person: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 6 0 0 1 16 0v2"/>',
    local: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8m-4 0v-4"/>',
    note: '<path fill="currentColor" stroke="none" d="M9 4 22 1v15a4.5 3.5 -20 1 1-2.7-3.3v-6L11.7 8.5v10A4.5 3.5 -20 1 1 9 15.3Z"/>',
    play: '<path d="M6 4q0-2 2-1l13 8q1.5 1 0 2L8 21q-2 1-2-1Z" fill="currentColor"/>',
    book: '<path d="M12 6Q9 3 2 4v15q7-1 10 2 3-3 10-2V4q-7-1-10 2Zm0 0v15"/>',
    search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
    edit: '<path d="M4 15 16 3q1-1 2 0l3 3q1 1 0 2L9 20l-6 1zM14 5l5 5"/>',
    down: '<path d="m6 9 6 6 6-6"/>', next: '<path d="m9 6 6 6-6 6"/>',
    upload: '<path d="M12 16V3m-5 5 5-5 5 5M3 15v4q0 2 2 2h14q2 0 2-2v-4"/>',
    download: '<path d="M12 3v13m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4"/>',
    medal: '<circle cx="12" cy="9" r="7"/><path d="m8 15-2 7 6-3 6 3-2-7M10 9l1.5 1.5L15 7"/>',
    layers: '<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    spark: '<path fill="currentColor" d="M12 2q0 10 10 10-10 0-10 10 0-10-10-10Q12 12 12 2Z"/>',
  };
  const icon = name => `<svg viewBox="0 0 24 24" class="ui-icon" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round">${paths[name]}</svg>`;
  const faces = [
    '<path d="M31 38v5m16-5v5"/>',
    '<path d="M27 43q4-9 8 0m8 0q4-9 8 0"/>',
    '<path d="M31 38v5m21-6-8 4 8 2"/>',
    '<path d="m27 37 7 6-7 1m24-7-7 6 7 1"/>',
    '<path d="m25 35 9 5v4m19-9-9 5v4"/>',
  ];
  function pop(color, face=0) {
    return `<svg class="pop-face" viewBox="0 0 80 80" aria-hidden="true" fill="none" stroke="#232343" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round">
      <circle cx="40" cy="40" r="36" fill="#fff"/><circle cx="40" cy="40" r="32.8" fill="${color}" stroke="none"/>
      <path d="M10 46a31 31 0 0 0 60 0c-14 21-46 21-60 0" fill="#240c55" opacity=".19" stroke="none"/>
      <path d="M11 41q2-28 29-28t29 28q-5-15-29-15T11 41" fill="white" opacity=".32" stroke="none"/>
      <path d="M20 22q7-8 18-8m7 .2 2 .4" stroke="white" stroke-width="4"/>
      <path d="M5 48h70" stroke-width="4"/><path d="M8 50.5h64" stroke="white" stroke-width="3"/>
      <g stroke-width="4.2">${faces[face]}</g></svg>`;
  }
  // The chart ID already includes the table/level, difficulty and variant.
  const banners = new Map();
  async function loadBanners(table) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    try {
      const response = await fetch("./icon/banners/" + table + ".json", { signal: controller.signal, cache: "no-cache" });
      if (!response.ok) return;
      for (const [id, entry] of Object.entries(await response.json())) {
        const token = typeof entry === "string" ? entry : entry?.base;
        if (typeof token === "string" && /^\d+-[a-f0-9]{16}$/.test(token)) {
          banners.set(id, {url: "./icon/banners/" + token + ".png", base: typeof entry !== "string"});
        }
      }
    } catch {
      // A missing index must never prevent access to lamp records.
    } finally {
      clearTimeout(timeout);
    }
  }

  function bannerUrl(id) {
    return banners.get(id)?.url;
  }

  function addBanner(parent, id) {
    const banner = banners.get(id);
    if (!banner) return;
    const image = new Image(244, 58);
    image.className = banner.base ? "song-banner base-cover" : "song-banner";
    if (banner.base) image.title = "此 UPPER 谱面使用同曲原版封面";
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    image.onerror = () => image.remove();
    image.src = banner.url;
    parent.prepend(image);
  }

  const lampTypes = [
    ["perfect", "Perfect", "#ffe136"], ["fc", "FC", "#3dd9ed"], ["clear", "Clear", "#f64942"],
    ["fail", "Fail", "#9ba1ac"], ["blank", "未记录", "#191927"],
  ];

  // The comparison sheet and player dossier use the same chart and exact rank buckets.
  function renderLampStats(panel, { level, counts, total, rankLevels }) {
    const find = selector => panel.querySelector(selector);
    if (!panel.firstElementChild) {
      panel.innerHTML = `
        <div class="compare-totals">
          <h3><span id="compare-level"></span> CLEAR</h3>
          <div id="compare-pie"><strong></strong></div>
          <b id="compare-count"></b>
        </div>
        <div class="compare-ranks">
          <h3>RANK</h3>
          <div id="compare-rank-grid"></div>
        </div>
        <div id="compare-legend"></div>`;
      const grid = find("#compare-rank-grid");
      for (const rank of window.POPN_LAMPS.scoreRanks) {
        if (rank.value === "s_7_failed") continue;
        const entry = document.createElement("span");
        const icon = new Image(21, 21);
        icon.src = "./icon/" + rank.value + ".png";
        icon.alt = "";
        entry.dataset.rank = rank.level;
        entry.append(icon, rank.label, document.createElement("b"));
        grid.append(entry);
      }
      const legend = find("#compare-legend");
      for (const [, , color] of lampTypes) {
        const item = document.createElement("span");
        item.style.setProperty("--color", color);
        legend.append(item);
      }
    }

    const clear = counts.clear + counts.fc + counts.perfect;
    const percent = count => total ? count * 100 / total : 0;
    find("#compare-level").textContent = "Lv." + level;
    find("#compare-count").textContent = clear + " / " + total;
    find("#compare-pie strong").textContent = Math.floor(percent(clear)) + "%";
    const legend = find("#compare-legend");
    let sum = 0;
    const stops = lampTypes.map(([key, label, color], index) => {
      legend.children[index].textContent = label + " " + counts[key];
      const start = sum;
      sum += counts[key];
      return `${color} ${percent(start)}% ${percent(sum)}%`;
    });
    find("#compare-pie").style.background = "conic-gradient(" + stops.join(",") + ")";

    const ranks = Array(13).fill(0);
    for (const rank of rankLevels) {
      if (rank) ranks[rank]++;
    }
    for (const entry of find("#compare-rank-grid").children) {
      entry.lastElementChild.textContent = ranks[entry.dataset.rank];
    }
  }

  window.POPN_UI = { icon, pop, loadBanners, bannerUrl, addBanner, renderLampStats };
  const header = document.querySelector(".site-head");
  if (!header) return;
  const page = header.dataset.page;
  const nav = [
    ["home","首页","index.html"],["sheet","点灯表","sheet.html?level=46"],
    ["shuffle","S-RANDOM","srandom.html?table=5"],["room","交流室",page==="shuffle" ? "srandom-lounge.html" : "lounge.html"]
  ];
  const standalone = page === "home" || page === "shuffle";
  const nameId = page === "room" ? "lounge-profile-name" : "profile-name";
  header.innerHTML = `<div class="head-inner">
    <a class="brand" href="./index.html" aria-label="popn_clear 首页">${pop("#ff4774",2)}<strong>popn<span>_clear</span></strong></a>
    <nav class="site-nav" aria-label="主导航">${nav.map(([key,label,url]) =>
      `<a href="./${url}" ${page===key ? 'aria-current="page"' : ''}>${icon(key)}${label}</a>`).join("")}</nav>
    <div class="account-area"><span class="local-mode" title="成绩自动保存在此浏览器，登录后可以手动同步">${icon("local")}本地模式</span>
    <div class="profile-menu">
      <button class="profile-chip" id="profile-menu-toggle" type="button" aria-expanded="false" aria-controls="profile-dropdown">
        ${icon("person")}<span id="${nameId}">登录 / 注册</span>${icon("down")}
      </button>
      <div class="profile-dropdown" id="profile-dropdown" hidden>
        <button type="button" data-auth-action="login">${icon("person")}登录</button>
        <button type="button" data-auth-action="register">${icon("edit")}注册账号</button>
        <button type="button" data-auth-action="logout" hidden>${icon("next")}退出登录</button>
      </div>
    </div></div></div>`;
  const local = header.querySelector(".local-mode");
  const login = header.querySelector('[data-auth-action="login"]');
  new MutationObserver(() => { local.hidden = login.hidden; }).observe(login, {attributes:true,attributeFilter:["hidden"]});
  document.querySelectorAll("[data-icon]").forEach(el => el.insertAdjacentHTML("afterbegin", icon(el.dataset.icon)));
  if (page === "sheet" || page === "shuffle") {
    const up = document.createElement("button");
    up.type = "button";
    up.className = "back-top";
    up.setAttribute("aria-label", "回到顶部");
    up.innerHTML = icon("down");
    up.addEventListener("click", () => window.scrollTo(0,0));
    document.body.append(up);
    new IntersectionObserver(([entry]) => { up.hidden = entry.isIntersecting; },
      {rootMargin:"400px 0px 0px"}).observe(header);
    up.hidden = true;
  }
  if (!standalone) return;

  const menu = header.querySelector(".profile-dropdown");
  const toggle = header.querySelector(".profile-chip");
  const client = window.POPN_API?.createClient();
  if (!client) {
    toggle.onclick = () => window.alert("账号服务暂不可用，仍可在本机点灯。请稍后刷新页面重试。");
    return;
  }
  const auth = client.auth;
  function showMenu(open) {
    menu.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
  }
  function showSession(session) {
    const user = session?.user;
    header.querySelector("#profile-name").textContent = user ? user.user_metadata?.display_name || user.email.split("@")[0] : "登录 / 注册";
    for (const button of menu.children) button.hidden = (button.dataset.authAction === "logout") !== Boolean(user);
  }
  auth.getSession().then(result => showSession(result.data.session));
  auth.onAuthStateChange((_, session) => showSession(session));
  toggle.onclick = () => showMenu(menu.hidden);
  document.addEventListener("click", event => {
    if (!event.target.closest(".profile-menu")) showMenu(false);
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") showMenu(false); });
  const dialog = document.createElement("dialog");
  dialog.className = "modal-panel";
  dialog.setAttribute("aria-labelledby","account-heading");
  dialog.innerHTML = `<button type="button" class="modal-close" aria-label="关闭">×</button>
    <p class="eyebrow">PLAYER ACCOUNT</p><h2 id="account-heading"></h2>
    <form class="account-form">
      <label>邮箱<input name="email" type="email" required autocomplete="email"></label>
      <label>密码<input name="password" type="password" required></label>
      <label>玩家 ID<input name="nickname" maxlength="24" autocomplete="nickname"></label>
      <span role="alert"></span><button class="modal-primary" type="submit"></button>
    </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  const errorText = dialog.querySelector('[role="alert"]');
  const submit = form.querySelector("button");
  dialog.querySelector(".modal-close").onclick = () => dialog.close();
  dialog.addEventListener("close", () => form.reset());
  menu.onclick = async event => {
    const choice = event.target.closest("button")?.dataset.authAction;
    if (!choice) return;
    showMenu(false);
    if (choice === "logout") {
      const {error} = await auth.signOut();
      if (error) window.alert(error.message);
      return;
    }
    const signup = choice === "register";
    dialog.querySelector("h2").textContent = submit.textContent = signup ? "注册账号" : "登录";
    form.nickname.parentElement.hidden = !signup;
    form.nickname.required = signup;
    form.password.minLength = signup ? 8 : 1;
    form.password.autocomplete = signup ? "new-password" : "current-password";
    form.password.placeholder = signup ? "至少 8 个字符" : "";
    errorText.textContent = "";
    dialog.showModal();
  };
  form.onsubmit = async event => {
    event.preventDefault();
    submit.disabled = true;
    const values = {email: form.email.value.trim(), password: form.password.value};
    try {
      const signup = form.nickname.required;
      const name = form.nickname.value.trim();
      if (signup) {
        if (!name) { errorText.textContent = "请输入玩家 ID。"; return; }
        const result = await client.rpc("player_id_available", { candidate: name });
        if (result.error) throw result.error;
        if (!result.data) { errorText.textContent = "这个玩家 ID 已被使用或格式不正确。"; return; }
      }
      const { data, error } = signup
        ? await auth.signUp({...values, options:{data:{display_name:name}}})
        : await auth.signInWithPassword(values);
      if (error) throw error;
      dialog.close();
      if (signup && !data.session) window.alert("请查看邮箱中的注册确认邮件。");
    } catch (error) {
      errorText.textContent = error.message || "网络连接失败，请稍后重试。";
    } finally {
      submit.disabled = false;
    }
  };
})();
