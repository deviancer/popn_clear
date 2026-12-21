(function () {
  "use strict";

  const PAGE_SIZE = 10;
  const dateFormat = new Intl.DateTimeFormat("zh-CN", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  async function readCounts(client, level) {
    if (client.songCommentCounts) {
      const { data, error } = await client.songCommentCounts(level);
      if (error) throw error;
      return new Map(data.map(row => [row.song_id, row.count]));
    }

    // The static site uses the existing public Supabase table. Page through
    // identifiers only, so neither comment text nor profiles are downloaded.
    const counts = new Map();
    let before;
    for (;;) {
      let query = client.from("song_comments").select("id,song_id", { count: "exact" })
        .like("song_id", `popn-v2:${level}:%`).order("id", { ascending: false }).limit(1000);
      if (before) query = query.lt("id", before);
      const { data, count, error } = await query;
      if (error) throw error;
      for (const { song_id } of data) counts.set(song_id, (counts.get(song_id) || 0) + 1);
      if (!data.length || data.length >= count) return counts;
      before = data.at(-1).id;
    }
  }

  // Cache only translations of public Wiki text. Match the original as well as the
  // ID to invalidate an edited comment. Storage may be unavailable in private tabs.
  async function translateWiki(slug, comments, allowNetwork) {
    const key = "popn_wiki_zh_v1";
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem(key) || "[]"); } catch { /* optional */ }
    if (!Array.isArray(saved)) saved = [];
    for (const comment of comments) {
      const match = saved.find(row => row?.slug === slug && row.id === comment.id && row.text === comment.text);
      if (match && typeof match.zh === "string") comment.zh = match.zh;
    }
    if (comments.every(c => c.zh)) return;
    const options = { sourceLanguage: "ja", targetLanguage: "zh" };
    let translator;
    try {
      // Only use an already installed model. Never initiate a language pack download.
      if (await window.Translator?.availability(options) === "available") {
        translator = await window.Translator.create(options);
        for (const c of comments) if (!c.zh) c.zh = await translator.translate(c.text);
      }
    } catch { /* Unsupported language pair or browser policy. */ }
    finally { translator?.destroy?.(); }
    if (allowNetwork && comments.some(c => !c.zh)) {
      const { translateBatch } = await import("./supabase/functions/wiki-comments/translate.mjs");
      await translateBatch(comments);
    }
    const fresh = comments.filter(c => c.zh).map(({ id, text, zh }) => ({ slug, id, text, zh }));
    if (!fresh.length) return;
    const rest = saved.filter(row => !fresh.some(c => row?.slug === slug && c.id === row.id));
    try { localStorage.setItem(key, JSON.stringify(fresh.concat(rest).slice(0, 120))); } catch { /* optional */ }
  }

  window.createSongComments = function ({ getApiClient, currentUserId, currentDisplayName, openAuthModal }) {
    const dialog = document.querySelector("#song-comments");
    const find = selector => dialog.querySelector(selector);
    const list = find("#comments-list");
    const status = find("#comments-status");
    const pager = find(".comments-pager");
    const form = find("#comments-form");
    const input = form.querySelector("textarea");
    const error = find("[role=alert]");
    const link = find("#wiki-source");
    let catalog, song, resumeSong, source, page, cursors, wikiPage;
    let generation = 0, chinese = false, writing = false, userId = "";
    let counts = new Map();

    function updateBadge(button, songId) {
      const count = counts.get(songId);
      if (count) {
        button.dataset.count = count > 9 ? "9+" : String(count);
        button.title = (count > 9 ? "至少 10" : count) + " 条站内评论";
        button.setAttribute("aria-description", button.title);
      } else {
        delete button.dataset.count;
        button.title = "歌曲评论";
        button.removeAttribute("aria-description");
      }
    }
    async function loadCounts(level) {
      const pending = new Map();
      counts = pending;
      const client = getApiClient();
      if (!client) return;
      let result;
      try { result = await readCounts(client, level); }
      catch { return; } // Individual discussions can still refresh their badges.
      if (pending !== counts) return;
      // A discussion opened during the request may already have fresher data.
      for (const [id, count] of result) if (!counts.has(id)) counts.set(id, count);
      for (const card of document.querySelectorAll("#song-list .song-card")) {
        if (counts.has(card.dataset.songId)) updateBadge(card.querySelector(".comment-toggle"), card.dataset.songId);
      }
    }
    function setCount(id, count) {
      counts.set(id, count);
      const button = document.querySelector(`#song-list [data-song-id="${CSS.escape(id)}"] .comment-toggle`);
      if (button) updateBadge(button, id);
    }

    function updateForm() {
      find("#comments-length").textContent = input.value.length + " / 500";
      input.disabled = writing;
      form.querySelector("button").disabled = writing || !input.value.trim();
    }
    function syncUser() {
      if (!dialog.open) return;
      if (userId !== currentUserId()) {
        userId = currentUserId();
        input.value = "";
        error.textContent = "";
        if (source === "site") load();
      }
      find("#comments-guest").hidden = !!userId;
      form.hidden = !userId;
      find("#comments-user").textContent = currentDisplayName();
      updateForm();
    }
    function showPage(rows, next, pages) {
      list.replaceChildren(...rows);
      pager.hidden = !page && !next;
      find("#comments-prev").disabled = !page;
      find("#comments-next").disabled = !next;
      pager.querySelector("span").textContent = pages ? (page + 1) + " / " + pages : "第 " + (page + 1) + " 页";
      find(".comments-scroll").scrollTop = 0;
    }

    function commentRow(author, date, text, replyTo) {
      const row = document.createElement("article");
      const head = document.createElement("header");
      const time = element("time", dateFormat.format(new Date(date)));
      time.dateTime = date;
      head.append(element("strong", author));
      if (replyTo) head.append(element("span", "回复 " + replyTo));
      head.append(time);
      row.append(head, element("p", text));
      return row;
    }
    function siteRow(comment) {
      const row = commentRow(comment.profiles?.display_name || "玩家", comment.created_at, comment.content);
      if (comment.user_id === currentUserId()) {
        const remove = element("button", "删除", "comment-delete");
        remove.type = "button";
        remove.onclick = () => {
          if (window.confirm("确定要删除这条评论吗？")) write(comment.id);
        };
        row.firstChild.append(remove);
      }
      return row;
    }
    function wikiRow(comment) {
      const row = commentRow(comment.author, comment.created,
        chinese && comment.zh ? comment.zh : comment.text, comment.replyTo);
      const original = element("a", "原文 ↗");
      original.href = link.href + "#comment-" + comment.id;
      original.target = "_blank";
      original.rel = "noopener noreferrer";
      row.firstChild.append(original);
      return row;
    }
    function retry(message) {
      status.textContent = message;
      const button = element("button", "重试");
      button.type = "button";
      button.onclick = () => load();
      status.append(" ", button);
    }
    async function loadSite(client, token) {
      let query = client.from("song_comments").select("id,user_id,content,created_at,profiles(display_name)")
        .eq("song_id", song.id).order("id", { ascending: false }).limit(PAGE_SIZE + 1);
      if (page) query = query.lt("id", cursors[page]);
      const { data, error } = await query;
      if (token !== generation) return;
      if (error) throw error;
      if (!data.length && page) {
        page--;
        return load();
      }
      // A full page already reaches 9+. Include earlier pages when paging or deleting.
      setCount(song.id, page * PAGE_SIZE + data.length);
      const next = data.length > PAGE_SIZE;
      if (next) cursors[page + 1] = data[PAGE_SIZE - 1].id;
      status.textContent = data.length ? "" : "还没有站内评论，来分享第一条谱面心得吧。";
      showPage(data.slice(0, PAGE_SIZE).map(siteRow), next);
    }
    async function loadWiki(client, token) {
      if (!catalog) {
        const response = await fetch("./diff/wiki-pages.json", { cache: "no-cache" });
        if (!response.ok) throw Error("Wiki catalog unavailable");
        catalog = await response.json();
      }
      if (token !== generation) return;
      const slug = catalog[song.id];
      if (!slug) {
        status.textContent = "暂未收录这张谱面的 Wiki 页面。";
        return;
      }
      link.href = "https://popn.wiki/" + encodeURIComponent("難易度表") + "/" + encodeURIComponent(slug);
      link.textContent = "popn.wiki/難易度表/" + slug + " ↗";
      link.title = link.href;
      const hosted = !client.wikiComments;
      if (wikiPage?.page !== page || (!hosted && chinese && wikiPage.comments.some(c => !c.zh))) {
        const body = { slug, page, translate: !hosted && chinese };
        const result = hosted ? await client.functions.invoke("wiki-comments", { body }) : await client.wikiComments(body);
        if (token !== generation) return;
        if (result.error) throw result.error;
        wikiPage = { ...result.data, page };
      }
      const { comments, count, pages, stale, fetchedAt } = wikiPage;
      if (page && page >= pages) {
        page = Math.max(0, pages - 1);
        return load();
      }
      let limited = wikiPage.limited;
      if (chinese && comments.some(c => !c.zh)) {
        status.textContent = "正在翻译 Wiki 评论…";
        try { await translateWiki(slug, comments, hosted); }
        catch (reason) { limited = reason.cause?.code === "HTTP_429"; }
        if (token !== generation) return;
      }
      const summary = count ? count + " 条评论" : "这张谱面暂无 Wiki 评论";
      status.textContent = summary + (stale ? " · 暂时无法更新，显示上次缓存" : "") +
        (chinese && count ? " · 机器翻译，仅供参考" : "");
      status.title = "获取时间 " + dateFormat.format(new Date(fetchedAt));
      if (chinese && comments.some(c => !c.zh)) {
        retry(limited ? "翻译请求过多，暂时显示原文，请稍后再试。" : "翻译暂不可用，未翻译的评论显示原文。");
      }
      showPage(comments.map(wikiRow), page + 1 < pages, pages);
    }
    async function load() {
      const token = ++generation;
      const wiki = source === "wiki";
      find(".comments-compose").hidden = wiki;
      find(".wiki-bar").hidden = !wiki;
      for (const b of dialog.querySelectorAll("[data-source]")) b.setAttribute("aria-pressed", b.dataset.source === source);
      for (const b of dialog.querySelectorAll("[data-lang]")) b.setAttribute("aria-pressed", b.dataset.lang === (chinese ? "zh" : "ja"));
      status.textContent = wiki && chinese ? "正在读取中文翻译…" : "正在读取评论…";
      status.removeAttribute("title");
      list.replaceChildren();
      pager.hidden = true;
      try {
        const client = getApiClient();
        if (wiki) await loadWiki(client, token);
        else await loadSite(client, token);
      } catch {
        if (token === generation) retry(wiki ? "暂时无法读取 Wiki 评论。" : "暂时无法读取站内评论。");
      }
    }
    async function write(id) {
      const content = input.value.trim();
      if (writing || !userId || (!id && !content)) return;
      const target = song.id, author = userId;
      writing = true;
      error.textContent = "";
      updateForm();
      try {
        const table = getApiClient().from("song_comments");
        const result = await (id ? table.delete().eq("id", id).eq("user_id", author) :
          table.insert({ song_id: target, user_id: author, content }));
        if (result.error) throw result.error;
        // Also update if the dialog closed or switched to Wiki during the write.
        setCount(target, Math.max(0, (counts.get(target) || 0) + (id ? -1 : 1)));
        if (song.id !== target || author !== userId) return;
        if (!id) {
          input.value = "";
          if (source === "site") page = 0;
        }
        if (dialog.open && source === "site") load();
      } catch (reason) {
        if (song.id === target && userId === author) {
          error.textContent = [reason.code, reason.message].includes("song_comment_rate_limited")
            ? "发得太快了，请间隔 15 秒再评论。" : (id ? "删除失败" : "发表失败") + "，请检查登录状态和网络后重试。";
        }
      } finally {
        writing = false;
        updateForm();
      }
    }
    function open(chart) {
      song = chart;
      source = "site";
      page = 0;
      cursors = [];
      wikiPage = null;
      chinese = false;
      userId = currentUserId();
      input.value = error.textContent = link.textContent = "";
      link.removeAttribute("href");
      find("#comments-title").textContent = song.title;
      find("#comments-level").textContent = "Lv." + song.level;
      find("#comments-genre").textContent = song.genre;
      dialog.showModal();
      syncUser();
      load();
    }
    find(".modal-close").onclick = () => dialog.close();
    dialog.onclose = () => { if (!dialog.open) generation++; };
    for (const button of dialog.querySelectorAll("[data-account]")) {
      button.onclick = () => {
        resumeSong = song;
        dialog.close();
        openAuthModal(button.dataset.account);
      };
    }
    for (const button of dialog.querySelectorAll("[data-source]")) {
      button.onclick = () => {
        if (source === button.dataset.source) return;
        source = button.dataset.source;
        page = 0;
        load();
      };
    }
    for (const button of dialog.querySelectorAll("[data-lang]")) {
      button.onclick = () => {
        chinese = button.dataset.lang === "zh";
        load();
      };
    }
    find("#comments-prev").onclick = () => { page--; load(); };
    find("#comments-next").onclick = () => { page++; load(); };
    form.onsubmit = event => { event.preventDefault(); write(); };
    input.oninput = updateForm;
    return { open, syncUser, loadCounts, updateBadge, resume() {
      if (!resumeSong) return;
      open(resumeSong);
      resumeSong = null;
    } };
  };
})();
