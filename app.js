const iconPath = (name) => `./icon/${name}.png`;

const AVAILABLE_LEVELS = ["46", "47", "48", "49", "50"];
const MAJOR_ORDER = ["入門", "逆詐称", "弱", "中", "強", "詐称", "別格"];

// Release order and labels from the official music list. Keep the original codes for record IDs.
const VERSION_NAMES = new Map([
  ["CS", "pop'n 家庭用"],
  ["1", "pop'n music"],
  ...Array.from({ length: 8 }, (_, i) => [String(i + 2), `pop'n music ${i + 2}`]),
  // The local catalog also distinguishes the two ee'MALL releases from 2003.
  ["ee", "ee'MALL"],
  ["10", "pop'n music 10"],
  ["ee2", "ee'MALL 2nd avenue"],
  ["11", "pop'n music 11"],
  ["12", "pop'n music 12 いろは"],
  ["13", "pop'n music 13 カーニバル"],
  ["14", "pop'n music 14 FEVER！"],
  ["15", "pop'n music 15 ADVENTURE"],
  ["16", "pop'n music 16 PARTY♪"],
  ["17", "pop'n music 17 THE MOVIE"],
  ["18", "pop'n music 18 せんごく列伝"],
  ["19", "pop'n music 19 TUNE STREET"],
  ["20", "pop'n music 20 fantasia"],
  ["SP", "pop'n music Sunny Park"],
  ["LT", "pop'n music ラピストリア"],
  ["écl", "pop'n music éclale"],
  ["うさ", "pop'n music うさぎと猫と少年の夢"],
  ["pe", "pop'n music peace"],
  ["解", "pop'n music 解明リドルズ"],
  ["UL", "pop'n music UniLab"],
  ["JF", "pop'n music Jam&Fizz"],
  ["HC", "pop'n music High☆Cheers!!"],
]);
const VERSION_ORDER = [...VERSION_NAMES.keys()];

const CLEAR_OPTIONS = [
  { value: "", label: "-" },
  { value: "fail", label: "fail", className: "status-fail" },
  { value: "clear", label: "clear", className: "status-clear" },
  { value: "fc", label: "full combo", className: "status-fc" },
  { value: "perfect", label: "perfect", className: "status-perfect" },
];

const MEDAL_LABELS = {
  c_1: "青●",
  c_2: "青◆",
  c_3: "青★",
  c_4: "緑●",
  c_5: "橙☘",
  c_6: "銅●",
  c_7: "銅◆",
  c_8: "銅★",
  c_9: "銀●",
  c_10: "銀◆",
  c_11: "銀★",
  c_12: "金★",
};

const MEDALS_BY_CLEAR = {
  fail: ["c_1", "c_2", "c_3"],
  clear: ["c_4", "c_5", "c_6", "c_7", "c_8"],
  fc: ["c_9", "c_10", "c_11"],
  perfect: ["c_12"],
};

const DEFAULT_MEDAL_BY_CLEAR = {
  fail: "c_3",
  clear: "c_6",
  fc: "c_9",
  perfect: "c_12",
};

const CLEAR_RANK = {
  fail: 1,
  clear: 2,
  fc: 3,
  perfect: 4,
};

const MEDAL_STATUS_CLASS = {
  c_1: "status-fail",
  c_2: "status-fail",
  c_3: "status-fail",
  c_4: "status-clear-green",
  c_5: "status-clear-orange",
  c_6: "status-clear",
  c_7: "status-clear",
  c_8: "status-clear",
  c_9: "status-fc",
  c_10: "status-fc",
  c_11: "status-fc",
  c_12: "status-perfect",
};

const SCORE_RANKS = [{ value: "", label: "-" }, ...window.POPN_LAMPS.scoreRanks];

const CHART_ITEMS = [
  { value: "fail", label: "fail", color: "#5f7f99" },
  { value: "clear", label: "clear", color: "#ee9068" },
  { value: "fc", label: "full combo", color: "#9aa5ad" },
  { value: "perfect", label: "perfect", color: "#ffbe26" },
  { value: "blank", label: "未记录", color: "#e5e9f3" },
];

const stateByLevel = {};
const migratedStates = new WeakSet();
const songsByLevel = {};
const initialParams = new URLSearchParams(window.location.search);
const initialLevel = initialParams.get("level");
const initialAuthMode = initialParams.get("auth");
let currentLevel = AVAILABLE_LEVELS.includes(initialLevel) ? initialLevel : "46";
let activeFilter = { type: "all" };
let matchesSearch = makeSongSearch("");
const ascendingByField = { difficulty: true, bpm: true, version: true };
let songs = [];
let batchMode = false;
let batchUndo = null;
const selectedSongIds = new Set();
const collapsedLeftMajors = new Set();
const collapsedRightSections = new Set();

const sectionTemplate = document.querySelector("#song-section-template");
const cardTemplate = document.querySelector("#song-card-template");
const songList = document.querySelector("#song-list");
const groupList = document.querySelector("#group-list");
const lampFilter = document.querySelector("#lamp-filter");
const versionFilter = document.querySelector("#version-filter");
const sortBy = document.querySelector("#sort-by");
const searchInput = document.querySelector("#search");
const clearCount = document.querySelector("#clear-count");
const clearProgress = document.querySelector("#clear-progress");
const sortToggle = document.querySelector("#sort-toggle");
const sortLabel = document.querySelector("#sort-label");
const lampPie = document.querySelector("#lamp-pie");
const pieLegend = document.querySelector("#pie-legend");
const currentLevelLabel = document.querySelector("#current-level");
const pageTitle = document.querySelector("#page-title");
const posterButtons = document.querySelectorAll(".poster-buttons button");
const batchToggle = document.querySelector("#batch-toggle");
const batchPanel = document.querySelector("#batch-panel");
const batchSelectionCount = document.querySelector("#batch-selection-count");
const batchSelectionHint = document.querySelector("#batch-selection-hint");
const batchClearSelect = document.querySelector("#batch-clear-select");
const batchMedalSelect = document.querySelector("#batch-medal-select");
const batchRankSelect = document.querySelector("#batch-rank-select");
const batchWriteMode = document.querySelector("#batch-write-mode");
const batchSelectVisible = document.querySelector("#batch-select-visible");
const batchClearSelection = document.querySelector("#batch-clear-selection");
const batchApply = document.querySelector("#batch-apply");
const batchExit = document.querySelector("#batch-exit");
const batchFeedback = document.querySelector("#batch-feedback");
const batchFeedbackText = document.querySelector("#batch-feedback-text");
const batchUndoButton = document.querySelector("#batch-undo");
const profileMenuToggle = document.querySelector("#profile-menu-toggle");
const profileDropdown = document.querySelector("#profile-dropdown");
const profileName = document.querySelector("#profile-name");
const authModal = document.querySelector("#auth-modal");
const authForm = document.querySelector("#auth-form");
const authModalTitle = document.querySelector("#auth-modal-title");
const authModalCopy = document.querySelector("#auth-modal-copy");
const authEmail = document.querySelector("#auth-email");
const authPassword = document.querySelector("#auth-password");
const authDisplayField = document.querySelector("#auth-display-field");
const authDisplayName = document.querySelector("#auth-display-name");
const authSubmit = document.querySelector("#auth-submit");
const messageModal = document.querySelector("#message-modal");
const messageModalTitle = document.querySelector("#message-modal-title");
const messageModalCopy = document.querySelector("#message-modal-copy");
const messageOk = document.querySelector("#message-ok");
const messageCancel = document.querySelector("#message-cancel");
let apiClient = null;
let authMode = "login";
let messageResolver = null;
const authState = {
  user: null,
  profile: null,
};
const songComments = window.createSongComments({
  getApiClient, currentUserId, currentDisplayName, openAuthModal,
});
const NETWORK_RETRY_MESSAGE = "网络加载失败，请检查网络，稍后重试。";
const REGISTER_NETWORK_RETRY_MESSAGE = "注册网络加载失败，请检查网络，稍后重试。";

function getApiClient({ notify = false } = {}) {
  if (apiClient) return apiClient;

  if (!window.POPN_API?.createClient) {
    if (notify) showNotice(NETWORK_RETRY_MESSAGE);
    return null;
  }

  apiClient = window.POPN_API.createClient();
  return apiClient;
}

function closeMessageModal(value = false) {
  messageModal.hidden = true;
  if (messageResolver) {
    messageResolver(value);
    messageResolver = null;
  }
}

function showMessage(message, { title = "提示", confirm = false } = {}) {
  if (!messageModal || !messageModalCopy || !messageOk || !messageCancel) {
    return Promise.resolve(confirm ? window.confirm(message) : (window.alert(message), true));
  }

  messageModalTitle.textContent = title;
  messageModalCopy.textContent = message;
  messageCancel.hidden = !confirm;
  messageModal.hidden = false;
  messageOk.focus();

  return new Promise((resolve) => {
    messageResolver = resolve;
  });
}

function showNotice(message, title = "提示") {
  return showMessage(message, { title });
}

function showConfirm(message, title = "确认") {
  return showMessage(message, { title, confirm: true });
}

function registrationErrorMessage(error) {
  const detail = `${error?.code || ""} ${error?.message || ""}`.toLowerCase();
  if (detail.includes("player_id_taken") || detail.includes("database error saving new user")) {
    return "注册失败：这个玩家 ID 已被使用，请换一个名称。玩家 ID 不区分大小写。";
  }
  if (detail.includes("already registered") || detail.includes("user_already_exists")) {
    return "这个邮箱已经注册过了，可以直接登录。";
  }
  return error?.message ? `注册失败：${error.message}` : REGISTER_NETWORK_RETRY_MESSAGE;
}

function openAuthModal(mode) {
  authMode = mode;
  const isRegister = mode === "register";

  authModalTitle.textContent = isRegister ? "注册账号" : "登录";
  authModalCopy.textContent = isRegister
    ? "玩家 ID 不区分大小写且不能重复。注册后会立即登录，无需确认邮箱。"
    : "登录后可以上传账号记录，也可以从账号恢复点灯数据。";
  authSubmit.textContent = isRegister ? "注册" : "登录";
  authDisplayField.hidden = !isRegister;
  authDisplayName.required = isRegister;
  authPassword.autocomplete = isRegister ? "new-password" : "current-password";
  authForm.reset();

  if (authState.user?.email) authEmail.value = authState.user.email;
  authModal.hidden = false;
  authEmail.focus();
}

function closeAuthModal(resumeComments = true) {
  authModal.hidden = true;
  if (resumeComments) songComments.resume();
}

function loadState(level) {
  if (!stateByLevel[level]) {
    try {
      stateByLevel[level] = JSON.parse(localStorage.getItem(`popn_clear_lv${level}`) || "{}");
    } catch (error) {
      console.error(error);
      stateByLevel[level] = {};
    }
  }

  const levelSongs = songsByLevel[level];
  if (levelSongs && !migratedStates.has(stateByLevel[level])) {
    const migration = window.POPN_RECORDS.migrateRecords(stateByLevel[level], levelSongs);
    stateByLevel[level] = migration.records;
    migratedStates.add(migration.records);
    // Keep the original browser data intact until the player explicitly saves an edit.
  }
  return stateByLevel[level];
}

function recordForSong(records, song) {
  return window.POPN_RECORDS.resolveSongRecord(records, song) || {};
}

function updateSongRecord(records, song, patch) {
  const next = { ...recordForSong(records, song), ...patch };
  return window.POPN_RECORDS.writeSongRecord(records, song, next);
}

function saveState() {
  localStorage.setItem(`popn_clear_lv${currentLevel}`, JSON.stringify(loadState(currentLevel)));
}

function saveStateForLevel(level) {
  localStorage.setItem(`popn_clear_lv${level}`, JSON.stringify(loadState(level)));
}

function localBackupKey(level = currentLevel) {
  return `popn_clear_local_backup_lv${level}`;
}

function buildLevelSnapshot(level = currentLevel) {
  return {
    app: "popn_clear",
    version: 1,
    type: "level-records",
    level,
    exportedAt: new Date().toISOString(),
    records: loadState(level),
  };
}

function levelStatistics(levelSongs, state) {
  const counts = { fail: 0, clear: 0, fc: 0, perfect: 0, blank: 0 };
  const medalCounts = {};
  let medal = 0;

  levelSongs.forEach((song) => {
    const record = { ...recordForSong(state, song) };
    normalizeRecord(record);
    counts[recordKind(record)] += 1;
    if (record.medal) {
      medal += 1;
      medalCounts[record.medal] = (medalCounts[record.medal] || 0) + 1;
    }
  });

  return { counts, medalCounts, medal, total: levelSongs.length, clear: counts.clear + counts.fc + counts.perfect };
}

function buildAccountSyncPayload(level = currentLevel) {
  const state = loadState(level);
  const levelSongs = songsByLevel[level] || (level === currentLevel ? songs : []);
  const { counts, medal, total, clear } = levelStatistics(levelSongs, state);
  return {
    level,
    total,
    clear,
    fail: counts.fail,
    medal,
    fullCombo: counts.fc,
    perfect: counts.perfect,
    records: state,
    updatedAt: new Date().toISOString(),
  };
}

function currentUserId() {
  return authState.user?.id || "";
}

function preferredDisplayName(user) {
  return (
    user?.user_metadata?.display_name ||
    user?.user_metadata?.name ||
    user?.user_metadata?.nickname ||
    user?.email?.split("@")[0] ||
    "player"
  );
}

function currentDisplayName() {
  if (!authState.user) return "";
  return authState.profile?.display_name || preferredDisplayName(authState.user);
}

function updateProfileName() {
  const signedIn = Boolean(authState.user);
  if (profileName) profileName.textContent = signedIn ? currentDisplayName() : "登录 / 注册";
  document
    .querySelectorAll('[data-auth-action="login"], [data-auth-action="register"]')
    .forEach((button) => button.toggleAttribute("hidden", signedIn));
  document.querySelector('[data-auth-action="logout"]')?.toggleAttribute("hidden", !signedIn);
  songComments.syncUser();
}

async function loadOrCreateProfile(defaultName = "") {
  const client = getApiClient();
  if (!client || !authState.user) return null;
  const resolvedName = defaultName || preferredDisplayName(authState.user);

  const { data, error } = await client
    .from("profiles")
    .select("id, display_name")
    .eq("id", authState.user.id)
    .maybeSingle();

  if (error) throw error;
  if (data) {
    const fallbackName = authState.user.email?.split("@")[0];
    const shouldRefreshName =
      resolvedName &&
      data.display_name !== resolvedName &&
      (!data.display_name || data.display_name === fallbackName || data.display_name === "player");

    if (shouldRefreshName) {
      const { data: updatedProfile, error: updateError } = await client
        .from("profiles")
        .update({ display_name: resolvedName, updated_at: new Date().toISOString() })
        .eq("id", authState.user.id)
        .select("id, display_name")
        .single();

      if (updateError) throw updateError;
      authState.profile = updatedProfile;
      updateProfileName();
      return updatedProfile;
    }

    authState.profile = data;
    updateProfileName();
    return data;
  }

  const displayName = resolvedName;
  const { data: createdProfile, error: insertError } = await client
    .from("profiles")
    .insert({ id: authState.user.id, display_name: displayName })
    .select("id, display_name")
    .single();

  if (insertError) throw insertError;
  authState.profile = createdProfile;
  updateProfileName();
  return createdProfile;
}

async function syncAuthSession(session) {
  authState.user = session?.user || null;
  authState.profile = null;

  if (authState.user) {
    try {
      await loadOrCreateProfile();
    } catch (error) {
      console.error(error);
      authState.profile = null;
    }
  }

  updateProfileName();
}

async function initializeAuth() {
  const client = getApiClient();
  if (!client) {
    updateProfileName();
    return;
  }

  const { data, error } = await client.auth.getSession();
  if (error) {
    console.error(error);
    updateProfileName();
    return;
  }

  await syncAuthSession(data.session);
  client.auth.onAuthStateChange((_event, session) => {
    syncAuthSession(session);
  });
}

async function loginWithEmail() {
  const client = getApiClient({ notify: true });
  if (!client) return;

  const email = authEmail.value.trim();
  const password = authPassword.value;

  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) {
    await showNotice(`登录失败：${error.message}`);
    return;
  }

  closeAuthModal(false);
  await showNotice("登录成功。");
  songComments.resume();
}

async function registerWithEmail() {
  const client = getApiClient();
  if (!client) {
    await showNotice(REGISTER_NETWORK_RETRY_MESSAGE);
    return;
  }

  const email = authEmail.value.trim();
  const password = authPassword.value;
  const displayName = authDisplayName.value.trim();

  if (!displayName) {
    await showNotice("请输入玩家 ID。玩家 ID 不能只包含空格。");
    return;
  }

  const { data: playerIdAvailable, error: availabilityError } = await client.rpc("player_id_available", {
    candidate: displayName,
  });
  if (availabilityError) {
    console.error(availabilityError);
    await showNotice(REGISTER_NETWORK_RETRY_MESSAGE);
    return;
  }
  if (!playerIdAvailable) {
    await showNotice("这个玩家 ID 已被使用或格式不正确，请换一个名称。玩家 ID 不区分大小写。");
    return;
  }

  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: displayName },
    },
  });

  if (error) {
    await showNotice(registrationErrorMessage(error));
    return;
  }

  closeAuthModal(false);
  if (data.session) {
    authState.user = data.user;
    try {
      await loadOrCreateProfile(displayName);
    } catch (profileError) {
      console.error(profileError);
    }
    await showNotice("注册成功，账号已经自动登录。无需确认邮箱，以后可以直接使用邮箱和密码登录。", "注册完成");
  } else {
    await showNotice("注册成功。现在可以直接使用邮箱和密码登录。", "注册完成");
  }
  songComments.resume();
}

async function logoutUser() {
  const client = getApiClient({ notify: true });
  if (!client) return;

  const { error } = await client.auth.signOut();
  if (error) {
    await showNotice(`退出失败：${error.message}`);
    return;
  }

  authState.user = null;
  authState.profile = null;
  updateProfileName();
}

function saveCurrentLevelToLocalBackup() {
  localStorage.setItem(localBackupKey(), JSON.stringify(buildLevelSnapshot()));
  showNotice(`Lv${currentLevel} 已保存到本机浏览器缓存。`);
}

async function loadCurrentLevelFromLocalBackup() {
  const raw = localStorage.getItem(localBackupKey());
  if (!raw) {
    await showNotice(`还没有找到 Lv${currentLevel} 的本地缓存备份。`);
    return;
  }

  try {
    const payload = JSON.parse(raw);
    const records = payload.records;
    if (!records || typeof records !== "object" || Array.isArray(records)) {
      await showNotice("本地缓存数据格式不正确。");
      return;
    }

    const exportedAt = payload.exportedAt ? `\n缓存时间：${new Date(payload.exportedAt).toLocaleString()}` : "";
    const shouldLoad = await showConfirm(`将从本机缓存合并恢复 Lv${currentLevel}。缓存中的内容优先，当前仅有的成绩会保留。${exportedAt}`);
    if (!shouldLoad) return;

    stateByLevel[currentLevel] = window.POPN_RECORDS.mergeRecordMaps(
      loadState(currentLevel),
      records,
      songs,
    );
    saveStateForLevel(currentLevel);
    renderGroups();
    renderSongs();
  } catch (error) {
    await showNotice("读取本地缓存失败。");
    console.error(error);
  }
}

function requireSignedIn() {
  if (authState.user) return true;
  openAuthModal("login");
  return false;
}

function buildActivityMessage(previousSummary, nextPayload, displayName, changedSongCount = 0) {
  if (!previousSummary) {
    return `${displayName} 首次提交了 Lv${nextPayload.level} 点灯记录，clear 总数 ${nextPayload.clear}。`;
  }

  const clearDelta = nextPayload.clear - (previousSummary.clear_count || 0);
  const fcDelta = nextPayload.fullCombo - (previousSummary.fc_count || 0);
  const perfectDelta = nextPayload.perfect - (previousSummary.perfect_count || 0);
  const deltas = [];

  if (clearDelta > 0) deltas.push(`新增 clear ${clearDelta} 首`);
  if (fcDelta > 0) deltas.push(`新增 full combo ${fcDelta} 首`);
  if (perfectDelta > 0) deltas.push(`新增 perfect ${perfectDelta} 首`);

  const changeSummary = deltas.length
    ? deltas.join("，")
    : changedSongCount > 0
      ? `变更 ${changedSongCount} 首歌曲记录`
      : `clear 总数 ${nextPayload.clear}`;
  return `${displayName} 更新了 Lv${nextPayload.level} 数据，${changeSummary}。`;
}

async function saveCurrentLevelToAccount() {
  const client = getApiClient({ notify: true });
  if (!client || !requireSignedIn()) return;

  const userId = currentUserId();
  const displayName = currentDisplayName() || "player";

  try {
    const [summaryResult, recordResult] = await Promise.all([
      client
        .from("level_summaries")
        .select("clear_count, fc_count, perfect_count")
        .eq("user_id", userId)
        .eq("level", Number(currentLevel))
        .maybeSingle(),
      client
        .from("level_records")
        .select("records")
        .eq("user_id", userId)
        .eq("level", Number(currentLevel))
        .maybeSingle(),
    ]);

    if (summaryResult.error) throw summaryResult.error;
    if (recordResult.error) throw recordResult.error;

    // Read and merge before upsert so old aliases, new stable IDs, and any
    // records unknown to this catalog all survive an upload.
    stateByLevel[currentLevel] = window.POPN_RECORDS.mergeRecordMaps(
      recordResult.data?.records || {},
      loadState(currentLevel),
      songs,
    );
    saveStateForLevel(currentLevel);
    renderGroups();
    renderSongs();
    const payload = buildAccountSyncPayload();
    const previousSummary = summaryResult.data;
    const previousRecordRow = recordResult.data;
    const gradeChanges = window.POPN_RECORDS.semanticSongChanges(
      previousRecordRow?.records || {},
      payload.records,
      songs,
    );
    const hasRecordedData = window.POPN_RECORDS.hasRecordedData(payload.records, songs);
    const gradeChanged = gradeChanges.length > 0;
    const shouldPublishSummary = gradeChanged || (!previousSummary && hasRecordedData);
    const shouldWriteRecords = !previousRecordRow || gradeChanged;

    if (!shouldWriteRecords && !shouldPublishSummary) {
      await showNotice(`Lv${currentLevel} 同步完成，没有发现成绩变化。`);
      return;
    }

    const recordRow = {
      user_id: userId,
      level: Number(payload.level),
      records: payload.records,
      updated_at: payload.updatedAt,
    };

    const summaryRow = {
      user_id: userId,
      level: Number(payload.level),
      display_name: displayName,
      total_count: payload.total,
      fail_count: payload.fail,
      clear_count: payload.clear,
      medal_count: payload.medal,
      fc_count: payload.fullCombo,
      perfect_count: payload.perfect,
      updated_at: payload.updatedAt,
    };

    if (shouldWriteRecords) {
      const { error: recordError } = await client.from("level_records").upsert(recordRow, {
        onConflict: "user_id,level",
      });
      if (recordError) throw recordError;
    }

    if (shouldPublishSummary) {
      const { error: summaryError } = await client.from("level_summaries").upsert(summaryRow, {
        onConflict: "user_id,level",
      });
      if (summaryError) throw summaryError;

      const { error: logError } = await client.from("activity_logs").insert({
        user_id: userId,
        display_name: displayName,
        level: Number(payload.level),
        message: buildActivityMessage(previousSummary, payload, displayName, gradeChanges.length),
      });
      if (logError) throw logError;
    }

    await showNotice(
      shouldPublishSummary
        ? `Lv${currentLevel} 已上传至账号，变更 ${gradeChanges.length} 首歌曲记录。`
        : `Lv${currentLevel} 已保存到账号；没有可公开的成绩变化。`,
    );
  } catch (error) {
    console.error(error);
    await showNotice("上传失败，请检查网络后稍后重试。");
  }
}

async function loadCurrentLevelFromAccount() {
  const client = getApiClient({ notify: true });
  if (!client || !requireSignedIn()) return;

  try {
    const { data, error } = await client
      .from("level_records")
      .select("records, updated_at")
      .eq("user_id", currentUserId())
      .eq("level", Number(currentLevel))
      .maybeSingle();

    if (error) throw error;

    if (!data?.records) {
      await showNotice(`账号里还没有 Lv${currentLevel} 的记录。`);
      return;
    }

    const updatedAt = data.updated_at ? `\n账号更新时间：${new Date(data.updated_at).toLocaleString()}` : "";
    const shouldLoad = await showConfirm(`将从账号合并加载 Lv${currentLevel}。账号内容优先，本机仅有的成绩会保留。${updatedAt}`);
    if (!shouldLoad) return;

    // Loading prefers the account on conflicts, but retains local-only and
    // unknown records instead of deleting them.
    stateByLevel[currentLevel] = window.POPN_RECORDS.mergeRecordMaps(
      loadState(currentLevel),
      data.records,
      songs,
    );
    saveStateForLevel(currentLevel);
    renderGroups();
    renderSongs();
    await showNotice(`Lv${currentLevel} 已从账号加载。`);
  } catch (error) {
    console.error(error);
    await showNotice("加载失败，请检查网络后稍后重试。");
  }
}

function parseDiffText(text, level) {
  const catalog = text
    .split(/\r?\n/)
    // Preserve trailing tabs: an empty final column represents an unset difficulty.
    .filter((line) => line.trim().length > 0)
    .map((line, index) => {
      const columns = line.split("\t");
      const hasLicensedColumn = columns.length >= 8;
      const [versionRaw, licensedRaw, genre, title, bpm, time, notesRaw, difficultyRaw] = hasLicensedColumn
        ? columns
        : [columns[0], "", columns[1], columns[2], columns[3], columns[4], columns[5], columns[6]];
      const difficulty = (difficultyRaw || "").trim() || "未定";
      const group = parseDifficultyGroup(difficulty);
      const version = cleanBracket(versionRaw);
      const versionKey = /^(CS|PMP)/.test(version) ? "CS" : version;
      const speeds = (bpm?.match(/\d+/g) || []).map(Number);
      return {
        sourceIndex: index,
        level,
        version,
        versionKey,
        versionName: VERSION_NAMES.get(versionKey) || versionKey,
        versionOrder: VERSION_NAMES.has(versionKey) ? VERSION_ORDER.indexOf(versionKey) : VERSION_ORDER.length,
        licensed: /\[版\]/.test(licensedRaw || ""),
        genre: (genre || "").trim(),
        title: (title || "").trim(),
        bpm: (bpm || "").trim(),
        bpmLow: speeds.length ? Math.min(...speeds) : 0,
        bpmHigh: speeds.length ? Math.max(...speeds) : 0,
        time: (time || "").trim(),
        notes: Number((notesRaw || "").replace(/[^\d]/g, "")) || 0,
        difficulty,
        major: group.major,
        minor: group.minor,
        minorValue: group.minorValue,
      };
    });

  return window.POPN_RECORDS.attachPublishedLegacyIds(
    window.POPN_RECORDS.prepareSongCatalog(catalog),
    Number(level),
  );
}

function cleanBracket(value = "") {
  return value.trim().replace(/^\[/, "").replace(/\]$/, "");
}

function parseDifficultyGroup(difficulty) {
  const trimmed = difficulty.trim();
  if (!trimmed || trimmed === "未定") {
    return { major: "未定", minor: "未定", minorValue: Number.POSITIVE_INFINITY };
  }

  const major = MAJOR_ORDER.find((name) => trimmed.startsWith(name)) || "未定";
  const rawValue = (trimmed.match(/([+-]\d+(?:\.\d+)?)/) || [])[1];
  const value = Number(rawValue);
  if (!Number.isFinite(value)) {
    return { major, minor: "未定", minorValue: Number.POSITIVE_INFINITY };
  }

  const truncated = Math.trunc(value * 10) / 10;
  const isNegativeZeroBucket = truncated === 0 && rawValue?.startsWith("-");
  const minor = `${major}${formatSignedDecimal(truncated, isNegativeZeroBucket)}`;
  return { major, minor, minorValue: isNegativeZeroBucket ? -0.01 : truncated };
}

function formatSignedDecimal(value, forceNegative = false) {
  const fixed = Math.abs(value).toFixed(1);
  return `${forceNegative || value < 0 ? "-" : "+"}${fixed}`;
}

function orderedMajors() {
  const present = new Set(songs.map((song) => song.major));
  const ordered = MAJOR_ORDER.filter((major) => present.has(major));
  if (!ascendingByField.difficulty) ordered.reverse();
  if (present.has("未定")) ordered.push("未定");
  return ordered;
}

function orderedMinors(major) {
  const minorMap = new Map();
  songs
    .filter((song) => song.major === major)
    .forEach((song) => {
      if (!minorMap.has(song.minor)) {
        minorMap.set(song.minor, song.minorValue);
      }
    });

  const minors = [...minorMap.entries()].sort((a, b) => {
    if (a[1] === b[1]) return a[0].localeCompare(b[0], "ja");
    return a[1] - b[1];
  });
  return (ascendingByField.difficulty ? minors : minors.reverse()).map(([minor]) => minor);
}

function songId(song) {
  return song.id;
}

function fillOptions(select, options) {
  select.replaceChildren(
    ...options.map((option) => {
      const element = document.createElement("option");
      element.value = option.value;
      element.textContent = option.label;
      return element;
    }),
  );
}

function normalizeRecord(record) {
  if (record.clear === "failed") record.clear = "fail";
  if (record.clear === "normal" || record.clear === "easy") record.clear = "clear";
}

function medalOptions(clearValue) {
  return [
    { value: "", label: "-" },
    ...(MEDALS_BY_CLEAR[clearValue] || []).map((name) => ({
      value: name,
      label: MEDAL_LABELS[name],
    })),
  ];
}

function defaultMedalForClear(clearValue) {
  return DEFAULT_MEDAL_BY_CLEAR[clearValue] || "";
}

function medalRank(medalValue) {
  const value = Number((String(medalValue).match(/^c_(\d+)$/) || [])[1]);
  return Number.isFinite(value) ? value : 0;
}

function achievementRank(record) {
  if (!record?.clear) return 0;
  if (record.medal) return medalRank(record.medal);
  return medalRank(defaultMedalForClear(record.clear)) || CLEAR_RANK[record.clear] || 0;
}

function visibleSongs() {
  return songs.filter((song) => songMatches(song));
}

function selectedSongs() {
  return songs.filter((song) => selectedSongIds.has(songId(song)));
}

function setBatchFeedback(message = "", showUndo = false) {
  if (!batchFeedback || !batchFeedbackText || !batchUndoButton) return;
  batchFeedback.hidden = !message;
  batchFeedbackText.textContent = message;
  batchUndoButton.hidden = !showUndo;
}

function updateBatchApply() {
  batchApply.disabled = !selectedSongIds.size || (!batchClearSelect.value && !batchRankSelect.value);
}

function syncBatchSelectionUi() {
  if (!batchPanel) return;

  const selectedCount = selectedSongIds.size;
  const currentSongs = visibleSongs();
  const selectedInCurrent = currentSongs.filter((song) => selectedSongIds.has(songId(song))).length;
  const allCurrentSelected = currentSongs.length > 0 && selectedInCurrent === currentSongs.length;

  batchSelectionCount.textContent = `已选 ${selectedCount} 首`;
  batchSelectionHint.textContent = selectedCount > selectedInCurrent
    ? `当前结果中 ${selectedInCurrent} 首，另有 ${selectedCount - selectedInCurrent} 首已选`
    : "点击卡片，或按难度分组全选";
  batchClearSelection.disabled = selectedCount === 0;
  updateBatchApply();
  batchSelectVisible.disabled = currentSongs.length === 0;
  batchSelectVisible.textContent = allCurrentSelected
    ? `取消当前 ${currentSongs.length} 首`
    : `全选当前 ${currentSongs.length} 首`;

  songList.querySelectorAll(".song-card[data-song-id]").forEach((card) => {
    const selected = selectedSongIds.has(card.dataset.songId);
    const selectButton = card.querySelector(".card-select");
    card.classList.toggle("is-selected", selected);
    selectButton?.setAttribute("aria-pressed", String(selected));
    selectButton?.setAttribute("aria-label", selected ? "取消选择歌曲" : "选择歌曲");
    if (selectButton?.firstElementChild) selectButton.firstElementChild.textContent = selected ? "✓" : "";
  });

  songList.querySelectorAll(".batch-section-select").forEach((button) => {
    const sectionSongs = button.batchSongs || [];
    const sectionSelected = sectionSongs.filter((song) => selectedSongIds.has(songId(song))).length;
    const allSelected = sectionSongs.length > 0 && sectionSelected === sectionSongs.length;
    button.classList.toggle("has-selection", sectionSelected > 0);
    button.setAttribute("aria-pressed", String(allSelected));
    button.textContent = allSelected
      ? `取消 ${sectionSongs.length} 首`
      : sectionSelected > 0
        ? `${sectionSelected}/${sectionSongs.length} 已选`
        : `全选 ${sectionSongs.length} 首`;
  });
}

function setSongsSelected(songGroup, selected) {
  songGroup.forEach((song) => {
    if (selected) {
      selectedSongIds.add(songId(song));
    } else {
      selectedSongIds.delete(songId(song));
    }
  });
  syncBatchSelectionUi();
}

function toggleSongSelection(song) {
  const id = songId(song);
  setSongsSelected([song], !selectedSongIds.has(id));
}

function toggleSongGroupSelection(songGroup) {
  const allSelected = songGroup.length > 0 && songGroup.every((song) => selectedSongIds.has(songId(song)));
  setSongsSelected(songGroup, !allSelected);
}

function makeBatchSectionSelect(songGroup) {
  const button = document.createElement("button");
  button.className = "batch-section-select";
  button.type = "button";
  button.textContent = `全选 ${songGroup.length} 首`;
  button.setAttribute("aria-pressed", "false");
  button.batchSongs = songGroup;
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleSongGroupSelection(songGroup);
  });
  return button;
}

function shouldApplyBatchLamp(record, clearValue, medalValue, writeMode) {
  if (writeMode === "blank") return !record.clear;
  if (writeMode === "all") return true;

  const targetRank = medalRank(medalValue) || medalRank(defaultMedalForClear(clearValue));
  return achievementRank(record) <= targetRank;
}

async function applyBatchRecords() {
  const targets = selectedSongs();
  if (!targets.length) return;

  const clearValue = batchClearSelect.value;
  const medalValue = batchMedalSelect.value;
  const rankValue = batchRankSelect.value;
  const rank = window.POPN_LAMPS.scoreRank(rankValue);
  const writeMode = batchWriteMode.value;
  const state = loadState(currentLevel);
  const changes = [];
  let overwriteCount = 0;
  targets.forEach((song) => {
    const previous = recordForSong(state, song);
    const record = window.POPN_RECORDS.comparableRecord(previous);
    const patch = {};
    // A higher lamp must not prevent filling a missing rank, or vice versa.
    if (clearValue && shouldApplyBatchLamp(record, clearValue, medalValue, writeMode)
        && (record.clear !== clearValue || record.medal !== medalValue)) {
      patch.clear = clearValue;
      patch.medal = medalValue;
    }
    const current = window.POPN_LAMPS.scoreRank(record.scoreRank);
    if (rank && rank.value !== current?.value && (writeMode === "all" || !record.scoreRank
        || (writeMode === "upgrade" && rank.level > current?.level))) {
      patch.scoreRank = rank.value;
    } else if (rankValue === "remove" && writeMode === "all" && record.scoreRank) {
      patch.scoreRank = "";
    }
    if (!Object.keys(patch).length) return;
    if ((patch.clear && (record.clear || record.medal)) || ("scoreRank" in patch && record.scoreRank)) {
      overwriteCount++;
    }
    changes.push({ song, previous, patch });
  });

  if (!changes.length) {
    setBatchFeedback(`所选 ${targets.length} 首无需修改，或已被应用范围保护。`);
    return;
  }

  if (writeMode === "all" && overwriteCount) {
    const fields = [clearValue && "灯和奖牌", rankValue && (rankValue === "remove" ? "Rank（清空）" : "Rank")];
    const confirmed = await showConfirm(
      `将修改 ${changes.length} 首歌曲的${fields.filter(Boolean).join("、")}，其中 ${overwriteCount} 首会覆盖已有记录。分数保持不变，是否继续？`,
      "覆盖已有记录",
    );
    if (!confirmed) return;
  }

  changes.forEach(({ song, patch }) => {
    updateSongRecord(state, song, patch);
  });
  saveState();
  batchUndo = { level: currentLevel, changes };
  selectedSongIds.clear();
  renderGroups();
  renderSongs();

  const skippedCount = targets.length - changes.length;
  const skippedCopy = skippedCount ? `，另有 ${skippedCount} 首无需修改或受到保护` : "";
  setBatchFeedback(`已更新 ${changes.length} 首${skippedCopy}。`, true);
  syncBatchSelectionUi();
}

function undoBatchRecords() {
  if (!batchUndo || batchUndo.level !== currentLevel) return;
  const state = loadState(currentLevel);
  const changeCount = batchUndo.changes.length;
  batchUndo.changes.forEach(({ song, previous }) => {
    window.POPN_RECORDS.writeSongRecord(state, song, previous);
  });
  saveState();
  batchUndo = null;
  renderGroups();
  renderSongs();
  setBatchFeedback(`已撤销刚才对 ${changeCount} 首歌曲的批量修改。`);
}

function setBatchMode(enabled) {
  dismissQuick();
  batchMode = enabled;
  compareToggle.disabled = enabled;
  compareToggle.title = enabled ? "请先退出批量编辑" : "";
  document.body.classList.toggle("batch-mode", enabled);
  batchPanel.hidden = !enabled;
  batchToggle.setAttribute("aria-pressed", String(enabled));
  batchToggle.querySelector("strong").textContent = enabled ? "退出批量" : "批量编辑";

  if (!enabled) {
    selectedSongIds.clear();
    batchUndo = null;
    batchClearSelect.value = "";
    batchRankSelect.value = "";
    batchWriteMode.value = "blank";
    removeRankOption.hidden = true;
    updateBatchMedals();
    setBatchFeedback();
  }

  renderSongs();
  syncBatchSelectionUi();
}

function statusClass(record) {
  if (record.medal && MEDAL_STATUS_CLASS[record.medal]) return MEDAL_STATUS_CLASS[record.medal];
  const option = CLEAR_OPTIONS.find((item) => item.value === record.clear);
  return option?.className || "";
}

function applyCardStatus(card, record) {
  Object.values(MEDAL_STATUS_CLASS).forEach((className) => card.classList.remove(className));
  CLEAR_OPTIONS.forEach((option) => {
    if (option.className) card.classList.remove(option.className);
  });
  const className = statusClass(record);
  if (className) card.classList.add(className);
  const unrecordedBadge = card.querySelector(".unrecorded-badge");
  if (unrecordedBadge) unrecordedBadge.hidden = Boolean(record.clear);
}

function updateIcon(img, value) {
  if (!value) {
    img.hidden = true;
    img.removeAttribute("src");
    return;
  }
  img.src = iconPath(value === "s_7_failed" ? "s_7" : value);
  img.hidden = false;
}

function recordKind(record) {
  if (!record?.clear) return "blank";
  if (record.clear === "fc" || record.clear === "perfect" || record.clear === "fail") return record.clear;
  return "clear";
}

function songsForFilter(filter) {
  if (filter.type === "all") return songs;
  if (filter.type === "major") return songs.filter((song) => song.major === filter.major);
  return songs.filter((song) => song.major === filter.major && song.minor === filter.minor);
}

function groupSummary(group) {
  const records = loadState(currentLevel);
  return window.POPN_LAMPS.summarize(group, song => recordForSong(records, song));
}

function badgeMarkup(badge) {
  return badge ? '<img alt="" src="' + iconPath(badge[1]) + '">' + badge[0] : "";
}

function updateProgress() {
  const { counts, clear: cleared, total } = levelStatistics(songs, loadState(currentLevel));
  clearCount.textContent = `${cleared} / ${total}`;
  clearProgress.style.width = `${total ? (cleared / total) * 100 : 0}%`;
  document.querySelector("#percent").textContent = (total ? Math.floor(cleared * 100 / total) : 0) + "%";
  document.querySelector("#level-badge").innerHTML = badgeMarkup(groupSummary(songs).badge) || "CLEAR";
  updatePie(counts, total);
  for (const badge of songList.querySelectorAll(".section-badge")) {
    const summary = groupSummary(songsForFilter(badge.filterGroup));
    badge.innerHTML = badgeMarkup(summary.badge);
  }
}

function updatePie(counts, total) {
  let current = 0;
  const stops = CHART_ITEMS.map((item) => {
    const start = current;
    current += total ? (counts[item.value] / total) * 100 : 0;
    return `${item.color} ${start}% ${current}%`;
  });

  lampPie.style.background = `conic-gradient(${stops.join(", ")})`;
  pieLegend.replaceChildren(
    ...CHART_ITEMS.map((item) => {
      const row = document.createElement("span");
      row.innerHTML = `<i style="background:${item.color}"></i><b>${item.label}</b><em>${counts[item.value]}</em>`;
      return row;
    }),
  );
}

function filterKey(filter) {
  if (filter.type === "all") return "all";
  if (filter.type === "major") return `major:${filter.major}`;
  return `sub:${filter.major}:${filter.minor}`;
}

function isActive(filter) {
  return filterKey(activeFilter) === filterKey(filter);
}

const groupToggle = document.querySelector("#group-toggle");
function showGroups(open) {
  groupList.classList.toggle("open", open);
  groupToggle.setAttribute("aria-expanded", String(open));
}
groupToggle.addEventListener("click", () => showGroups(!groupList.classList.contains("open")));

function makeGroupButton(filter, label, className = "") {
  const { lamp, cleared, total, badge } = groupSummary(songsForFilter(filter));
  const button = document.createElement("button");
  button.className = "group-button " + className + (lamp ? " lamp-" + lamp : "");
  button.setAttribute("aria-pressed", String(isActive(filter)));
  button.type = "button";
  button.innerHTML = '<strong></strong><b>' + badgeMarkup(badge) + '</b><span>' + cleared + '/' + total + '</span>';
  button.firstElementChild.textContent = label;
  button.addEventListener("click", () => {
    activeFilter = isActive(filter) && filter.type !== "all" ? { type: "all" } : filter;
    renderGroups();
    showGroups(false);
    showResults();
  });
  return button;
}

function makeMajorGroupRow(major) {
  const filter = { type: "major", major };
  const row = document.createElement("div");
  const collapsed = collapsedLeftMajors.has(leftMajorKey(major));
  row.className = "group-row";
  row.append(makeGroupButton(filter, major, "major"));
  row.append(makeCollapseButton(collapsed, () => {
    toggleSet(collapsedLeftMajors, leftMajorKey(major));
    renderGroups();
  }));
  return row;
}

function makeCollapseButton(collapsed, onClick) {
  const button = document.createElement("button");
  button.className = "collapse-button";
  button.type = "button";
  button.setAttribute("aria-label", collapsed ? "展开" : "收起");
  button.textContent = collapsed ? "+" : "−";
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    onClick();
  });
  return button;
}

function toggleSet(set, key) {
  if (set.has(key)) {
    set.delete(key);
  } else {
    set.add(key);
  }
}

function leftMajorKey(major) {
  return `${currentLevel}:left:${major}`;
}

function rightSectionKey(type, major, minor = "") {
  return `${currentLevel}:right:${type}:${major}:${minor}`;
}

function renderGroups() {
  if (comparison.active) return;
  const allFilter = { type: "all" };
  const nodes = [makeGroupButton(allFilter, "全部")];

  orderedMajors().forEach((major) => {
    nodes.push(makeMajorGroupRow(major));
    if (!collapsedLeftMajors.has(leftMajorKey(major))) {
      orderedMinors(major).forEach((minor) => {
        const filter = { type: "sub", major, minor };
        nodes.push(
          makeGroupButton(
            filter,
            minor === "未定" ? "未定" : minor.replace(major, ""),
            "minor",
          ),
        );
      });
    }
  });

  const scroll = groupList.scrollTop;
  groupList.replaceChildren(...nodes);
  groupList.scrollTop = scroll;
  groupToggle.lastChild.textContent = activeFilter.minor || activeFilter.major || "全部分组";
}

function makeSongSearch(value) {
  const query = value.normalize("NFKC").trim().toLowerCase();
  if (!query) return () => true;
  const speed = query.match(/^(bpm\s*[:：]?\s*)?(\d+)(?:\s*[-~〜]\s*(\d+))?$/);
  if (speed) {
    const low = Number(speed[2]);
    const high = Number(speed[3]);
    // Match the displayed endpoints only. A song marked 90～200 need not play at 180.
    return (song) => {
      const match = speed[3] ? song.bpmLow === low && song.bpmHigh === high
        : song.bpmLow === low || song.bpmHigh === low;
      return match || (!speed[1] && (song.genre.includes(query) || song.title.includes(query)));
    };
  }
  return (song) => `${song.genre} ${song.title} ${song.difficulty} ${song.version} ${song.versionName}`
    .normalize("NFKC").toLowerCase().includes(query);
}

function songMatches(song) {
  const filterOk =
    activeFilter.type === "all" ||
    (activeFilter.type === "major" && song.major === activeFilter.major) ||
    (activeFilter.type === "sub" && song.major === activeFilter.major && song.minor === activeFilter.minor);
  if (!filterOk || !matchesSearch(song)) return false;
  if (versionFilter.value !== "all" && song.versionKey !== versionFilter.value) return false;
  return matchesLamp(song, lampFilter.value);
}

function matchesLamp(song, mode) {
  if (mode === "all") return true;
  const record = { ...recordForSong(loadState(currentLevel), song) };
  normalizeRecord(record);
  const kind = recordKind(record);
  const passed = kind !== "blank" && kind !== "fail";
  if (mode === "pending") return !passed;
  if (mode === "passed") return passed;
  return mode === kind;
}

const quickToast = document.querySelector("#quick-toast");
let quickUndo, quickTimer;
function dismissQuick() {
  quickToast.hidden = true;
  clearTimeout(quickTimer);
  quickUndo = null;
}
document.querySelector("#quick-undo").addEventListener("click", () => {
  if (!quickUndo) return;
  const { song, previous } = quickUndo;
  const records = loadState(currentLevel);
  if (previous) window.POPN_RECORDS.writeSongRecord(records, song, previous);
  else for (const id of [song.id, ...song.legacyIds]) delete records[id];
  saveState();
  dismissQuick();
  renderGroups();
  renderSongs();
});

function renderCard(song) {
  const node = cardTemplate.content.firstElementChild.cloneNode(true);
  const find = selector => node.querySelector(selector);
  const main = find(".song-main");
  const edit = find(".edit-toggle");
  const controls = find(".control-grid");
  const clear = find(".clear-select");
  const medal = find(".medal-select");
  const score = find(".score-input");
  const rank = find(".score-rank-select");
  node.dataset.songId = songId(song);
  window.POPN_UI.addBanner(find(".song-content"), song.id);
  find(".genre").textContent = song.genre;
  find(".title").textContent = song.title;
  find(".song-version").textContent = song.versionName;
  find(".notes").textContent = song.notes || "–";
  find(".bpm").textContent = song.bpm || "–";
  find(".difficulty").textContent = song.difficulty;
  find(".danger-badge").hidden = Number(song.notes) < 1537;
  edit.innerHTML = window.POPN_UI.icon("edit");
  edit.setAttribute("aria-label", "编辑成绩 " + song.title);
  const comment = find(".comment-toggle");
  comment.innerHTML = window.POPN_UI.icon("room");
  comment.setAttribute("aria-label", "歌曲评论 " + song.title);
  songComments.updateBadge(comment, song.id);
  comment.addEventListener("click", () => songComments.open(song));
  fillOptions(clear, CLEAR_OPTIONS);
  fillOptions(rank, SCORE_RANKS);

  function refresh(record) {
    normalizeRecord(record);
    clear.value = record.clear || "";
    fillOptions(medal, medalOptions(record.clear));
    medal.value = record.medal || "";
    score.value = record.score ?? "";
    rank.value = window.POPN_LAMPS.scoreRank(record.scoreRank)?.value || "";
    applyCardStatus(node, record);
    updateIcon(find(".medal-preview"), medal.value || defaultMedalForClear(clear.value));
    updateIcon(find(".score-preview"), rank.value);
    find(".score-value").textContent = score.value;
    main.setAttribute("aria-label", song.title + " " + (MEDAL_LABELS[medal.value] || clear.value || "未点灯") +
      (batchMode ? "，切换选择" : "，快速点灯"));
  }
  function commit(patch) {
    dismissQuick();
    const next = updateSongRecord(loadState(currentLevel), song, patch);
    saveState();
    if (comparison.active) {
      if ("clear" in patch) refresh(next);
      if ("clear" in patch || "scoreRank" in patch) comparison.updateStats();
      return;
    }
    if ("clear" in patch) {
      renderGroups();
      // Let the player finish entering a score even if the new lamp no longer matches.
      if (songMatches(song) || !controls.hidden) {
        refresh(next);
        updateProgress();
      } else {
        renderSongs();
      }
    }
  }
  refresh(recordForSong(loadState(currentLevel), song));
  find(".card-select").addEventListener("click", () => toggleSongSelection(song));
  main.addEventListener("click", () => {
    if (batchMode) return toggleSongSelection(song);
    const previous = window.POPN_RECORDS.resolveSongRecord(loadState(currentLevel), song);
    const patch = window.POPN_LAMPS.next(previous);
    if (previous?.medal === patch.medal && previous.clear === patch.clear) return;
    commit(patch);
    quickUndo = { song, previous };
    const label = patch.clear === "fail" ? "Failed" : MEDAL_LABELS[patch.medal] || "未点灯";
    document.querySelector("#quick-text").textContent = label + "  ·  " + song.title;
    quickToast.hidden = false;
    quickTimer = setTimeout(dismissQuick, 6500);
  });
  edit.addEventListener("click", () => {
    if (comparison.active) return comparison.edit(song);
    controls.hidden = !controls.hidden;
    edit.setAttribute("aria-expanded", String(!controls.hidden));
    if (controls.hidden && !songMatches(song)) renderSongs();
  });
  clear.addEventListener("change", () => commit({clear: clear.value, medal: defaultMedalForClear(clear.value)}));
  medal.addEventListener("change", () => commit({clear: clear.value, medal: medal.value}));
  score.addEventListener("input", () => {
    if (score.value) score.value = Math.trunc(Math.min(100000, Math.max(0, Number(score.value))));
    commit({score: score.value});
    find(".score-value").textContent = score.value;
  });
  rank.addEventListener("change", () => {
    commit({scoreRank: rank.value});
    updateIcon(find(".score-preview"), rank.value);
  });
  return node;
}

function makeSection(title, count, headingClass = "", collapseKey = "", selectableSongs = []) {
  const section = sectionTemplate.content.firstElementChild.cloneNode(true);
  section.classList.add(headingClass);
  section.querySelector("h2").textContent = title;
  section.querySelector(".section-heading span").textContent = `${count} 首`;
  const heading = section.querySelector(".section-heading");
  const first = selectableSongs[0];
  const badge = heading.querySelector(".section-badge");
  if (!collapseKey) badge.remove();
  else badge.filterGroup = headingClass === "major-section"
    ? { type: "major", major: first.major }
    : { type: "sub", major: first.major, minor: first.minor };
  if (batchMode && selectableSongs.length) {
    heading.append(makeBatchSectionSelect(selectableSongs));
  }
  if (collapseKey) {
    const collapsed = collapsedRightSections.has(collapseKey);
    heading.append(makeCollapseButton(collapsed, () => {
      toggleSet(collapsedRightSections, collapseKey);
      renderSongs();
    }));
    section.classList.toggle("collapsed", collapsed);
  }
  return section;
}

function orderedMinorSongs(major, minor) {
  const group = songsForFilter({ type: "sub", major, minor });
  return ascendingByField.difficulty || major === "未定" ? group : group.reverse();
}

function posterData(pendingOnly = false) {
  const state = loadState(currentLevel);
  const groups = orderedMajors().flatMap(major => orderedMinors(major).map(minor => {
    const group = orderedMinorSongs(major, minor);
    const { cleared, total } = groupSummary(group);
    const selected = pendingOnly ? group.filter(song => matchesLamp(song, "pending")) : group;
    return {
      major, minor, cleared, total,
      songs: selected.map(song => {
        const record = window.POPN_RECORDS.comparableRecord(recordForSong(state, song));
        return { id: song.id, title: song.title, genre: song.genre, clear: record.clear, medal: record.medal };
      }),
    };
  })).filter(group => group.songs.length);
  return {
    level: currentLevel,
    pendingOnly,
    ascending: ascendingByField.difficulty,
    color: getComputedStyle(document.body).getPropertyValue("--level").trim(),
    player: currentDisplayName(),
    stats: levelStatistics(songs, state),
    groups,
  };
}

for (const button of posterButtons) {
  button.addEventListener("click", () => {
    const data = posterData(button.id === "poster-pending");
    if (!data.groups.length) return showNotice(`Lv.${data.level} 已全部通关！`);
    window.POPN_POSTER.open(data);
  });
}

function renderDifficultySections(fragment) {
  const majors =
    activeFilter.type === "all"
      ? orderedMajors()
      : orderedMajors().filter((major) => major === activeFilter.major);

  majors.forEach((major) => {
    const majorVisible = songs.filter((song) => song.major === major && songMatches(song));
    if (!majorVisible.length) return;

    const majorKey = rightSectionKey("major", major);
    const majorCollapsed = collapsedRightSections.has(majorKey);
    const majorSection = makeSection(major, majorVisible.length, "major-section", majorKey, majorVisible);
    const majorList = majorSection.querySelector(".song-list");
    fragment.append(majorSection);
    if (majorCollapsed) return;

    orderedMinors(major).forEach((minor) => {
      if (activeFilter.type === "sub" && activeFilter.minor !== minor) return;
      const minorSongs = orderedMinorSongs(major, minor).filter(songMatches);
      if (!minorSongs.length) return;

      const minorSection = makeSection(
        minor,
        minorSongs.length,
        "minor-section",
        rightSectionKey("minor", major, minor),
        minorSongs,
      );
      const list = minorSection.querySelector(".song-list");
      if (!collapsedRightSections.has(rightSectionKey("minor", major, minor))) {
        minorSongs.forEach((song) => list.append(renderCard(song)));
      }
      majorList.append(minorSection);
    });
  });
}

function renderSortedSongs(fragment) {
  const results = visibleSongs();
  if (!results.length) return;
  const byBpm = sortBy.value === "bpm";
  const sortAscending = ascendingByField[sortBy.value];
  const direction = sortAscending ? 1 : -1;
  results.sort((a, b) => {
    const difference = byBpm ? a.bpmHigh - b.bpmHigh || a.bpmLow - b.bpmLow : a.versionOrder - b.versionOrder;
    return difference * direction || a.sourceIndex - b.sourceIndex;
  });
  const title = byBpm ? (sortAscending ? "最高 BPM 从低到高" : "最高 BPM 从高到低")
    : (sortAscending ? "版本从早到晚" : "版本从晚到早");
  const section = makeSection(title, results.length, "minor-section", "", results);
  section.querySelector(".song-list").append(...results.map(renderCard));
  fragment.append(section);
}

function renderSongs() {
  if (comparison.active) return comparison.render(songs, currentLevel);
  const fragment = document.createDocumentFragment();
  if (sortBy.value === "difficulty") renderDifficultySections(fragment);
  else renderSortedSongs(fragment);

  if (!fragment.childElementCount) fragment.append("没有匹配的乐曲，试试其他分组或关键词。");
  songList.replaceChildren(fragment);
  updateProgress();
  if (batchMode) syncBatchSelectionUi();
}

function updateLevelNav() {
  document.querySelectorAll(".level-pill[data-level]").forEach((button) => {
    const isActiveLevel = button.dataset.level === currentLevel;
    button.classList.toggle("active", isActiveLevel);
    button.classList.toggle("muted", !isActiveLevel);
  });
  const index = AVAILABLE_LEVELS.indexOf(currentLevel);
  document.body.dataset.key = index + 1;
  document.querySelector("#level-face").innerHTML = window.POPN_UI.pop("var(--level)", index);
  currentLevelLabel.textContent = currentLevel;
  pageTitle.textContent = `Lv${currentLevel} 难度表`;
  document.title = `popn_clear - Lv${currentLevel} 难度表`;
}

let levelMessage = "正在读取曲目…";
function showLevelMessage(text) {
  levelMessage = text;
  if (comparison.active) comparison.loading(text);
  else songList.textContent = text;
}

async function loadLevel(level) {
  if (!AVAILABLE_LEVELS.includes(level)) return;
  dismissQuick();
  currentLevel = level;
  songs = [];
  for (const button of posterButtons) button.disabled = true;
  groupList.replaceChildren();
  showLevelMessage("正在读取曲目…");
  showGroups(false);
  selectedSongIds.clear();
  batchUndo = null;
  setBatchFeedback();
  activeFilter = { type: "all" };
  matchesSearch = makeSongSearch("");
  searchInput.value = "";
  versionFilter.value = "all";
  lampFilter.value = "all";
  updateLevelNav();

  try {
    if (!songsByLevel[level]) {
      const banners = window.POPN_UI.loadBanners(level);
      const response = await fetch("./diff/" + level + ".txt", { cache: "no-store" });
      if (!response.ok) throw Error(response.statusText);
      const [text] = await Promise.all([response.text(), banners]);
      songsByLevel[level] = parseDiffText(text, level);
    }
  } catch (error) {
    if (level === currentLevel) showLevelMessage("曲目加载失败，请点击等级重试。");
    return;
  }
  if (level !== currentLevel) return;
  try { localStorage.setItem("popn_clear_last", JSON.stringify({ type:"normal", id:level })); }
  catch (error) { console.warn("无法保存上次浏览的难度", error); }
  songs = songsByLevel[level];
  const versions = new Map(songs.map((song) => [song.versionKey, song]));
  fillOptions(versionFilter, [
    { value: "all", label: "全部版本" },
    ...[...versions.values()].sort((a, b) => a.versionOrder - b.versionOrder)
      .map((song) => ({ value: song.versionKey, label: song.versionName })),
  ]);
  for (const button of posterButtons) button.disabled = !songs.length;
  songComments.loadCounts(level);
  loadState(level);
  renderGroups();
  renderSongs();
}

const keepOption = { value: "", label: "不修改" };
fillOptions(batchClearSelect, [keepOption, ...CLEAR_OPTIONS.slice(1)]);
fillOptions(batchRankSelect, [keepOption, ...window.POPN_LAMPS.scoreRanks, { value: "remove", label: "清空 Rank" }]);
const removeRankOption = batchRankSelect.lastElementChild;
removeRankOption.hidden = true;

function updateBatchMedals() {
  const clear = batchClearSelect.value;
  // Let a medal selected directly determine the corresponding lamp.
  fillOptions(batchMedalSelect, clear ? medalOptions(clear) : [
    keepOption, ...Object.entries(MEDAL_LABELS).map(([value, label]) => ({ value, label })),
  ]);
  batchMedalSelect.value = defaultMedalForClear(clear);
  updateBatchApply();
}
updateBatchMedals();

batchToggle?.addEventListener("click", () => {
  setBatchMode(!batchMode);
});

batchExit?.addEventListener("click", () => {
  setBatchMode(false);
  batchToggle.focus();
});

batchClearSelect.addEventListener("change", updateBatchMedals);
batchMedalSelect.addEventListener("change", () => {
  const medal = batchMedalSelect.value;
  if (!batchClearSelect.value && medal) {
    batchClearSelect.value = Object.keys(MEDALS_BY_CLEAR).find(key => MEDALS_BY_CLEAR[key].includes(medal));
    updateBatchMedals();
    batchMedalSelect.value = medal;
  }
});
batchRankSelect.addEventListener("change", updateBatchApply);
batchWriteMode.addEventListener("change", () => {
  removeRankOption.hidden = batchWriteMode.value !== "all";
  if (removeRankOption.hidden && batchRankSelect.value === "remove") batchRankSelect.value = "";
  updateBatchApply();
});

batchSelectVisible?.addEventListener("click", () => {
  toggleSongGroupSelection(visibleSongs());
});

batchClearSelection?.addEventListener("click", () => {
  selectedSongIds.clear();
  syncBatchSelectionUi();
});

batchApply?.addEventListener("click", applyBatchRecords);
batchUndoButton?.addEventListener("click", undoBatchRecords);

function showResults() {
  renderSongs();
  const area = document.querySelector(".song-area");
  if (area.getBoundingClientRect().top < 0) area.scrollIntoView({block:"start"});
}

lampFilter.addEventListener("change", showResults);
versionFilter.addEventListener("change", showResults);
searchInput.addEventListener("input", () => {
  matchesSearch = makeSongSearch(searchInput.value);
  showResults();
});

function updateSort() {
  const sortAscending = ascendingByField[sortBy.value];
  sortLabel.textContent = sortAscending ? "↑" : "↓";
  sortToggle.setAttribute("aria-pressed", String(!sortAscending));
  showResults();
}

sortBy.addEventListener("change", updateSort);
sortToggle.addEventListener("click", () => {
  ascendingByField[sortBy.value] = !ascendingByField[sortBy.value];
  if (sortBy.value === "difficulty") renderGroups();
  updateSort();
});

function setProfileMenuOpen(open) {
  if (!profileMenuToggle || !profileDropdown) return;
  profileMenuToggle.setAttribute("aria-expanded", String(open));
  profileDropdown.hidden = !open;
}

profileMenuToggle?.addEventListener("click", (event) => {
  event.stopPropagation();
  setProfileMenuOpen(profileDropdown.hidden);
});

document.querySelector(".sync-actions")?.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button || !songs.length) return;
  dismissQuick();
  if (batchMode) setBatchMode(false);
  const shell = document.querySelector(".app-shell");
  const header = document.querySelector(".site-head");
  shell.inert = header.inert = true;
  try {
    await ({
      "save-local": saveCurrentLevelToLocalBackup,
      "load-local": loadCurrentLevelFromLocalBackup,
      "save-account": saveCurrentLevelToAccount,
      "load-account": loadCurrentLevelFromAccount,
    })[button.dataset.action]();
  } finally {
    shell.inert = header.inert = false;
  }
});

profileDropdown?.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-auth-action]");
  if (!button) return;

  setProfileMenuOpen(false);

  if (button.dataset.authAction === "login") {
    openAuthModal("login");
  }

  if (button.dataset.authAction === "register") {
    openAuthModal("register");
  }

  if (button.dataset.authAction === "logout") {
    await logoutUser();
  }
});

authForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (authMode === "register") {
    await registerWithEmail();
  } else {
    await loginWithEmail();
  }
});

document.querySelectorAll('[data-modal-close="auth"]').forEach((button) => {
  button.addEventListener("click", () => closeAuthModal());
});

document.querySelectorAll('[data-modal-close="message"]').forEach((button) => {
  button.addEventListener("click", () => closeMessageModal(false));
});

messageOk?.addEventListener("click", () => closeMessageModal(true));
messageCancel?.addEventListener("click", () => closeMessageModal(false));

document.addEventListener("click", (event) => {
  if (!event.target.closest(".profile-menu")) {
    setProfileMenuOpen(false);
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    if (document.querySelector("#poster-dialog").open) return;
    setProfileMenuOpen(false);
    if (!authModal?.hidden) {
      closeAuthModal();
    } else if (!messageModal?.hidden) {
      closeMessageModal(false);
    } else if (batchMode) {
      setBatchMode(false);
      batchToggle.focus();
    }
  }
});

const compareToggle = document.querySelector("#compare-toggle");
const comparison = window.createSongCompare({
  list: songList, renderCard, makeSongSearch, matchesLamp,
  read: song => recordForSong(loadState(currentLevel), song),
  statistics: () => levelStatistics(songs, loadState(currentLevel)),
});

function setComparison(enabled) {
  document.querySelector(".main-grid").hidden = enabled;
  document.body.classList.toggle("comparing", enabled);
  compareToggle.setAttribute("aria-pressed", String(enabled));
  compareToggle.querySelector("span").textContent = enabled ? "返回难度表" : "对照点灯模式";
  comparison.setActive(enabled);
  if (!enabled) batchPanel.before(songList);
  if (!songs.length) return showLevelMessage(levelMessage);
  renderGroups();
  renderSongs();
}

function updateSheetUrl(level) {
  const url = new URL(window.location.href);
  url.searchParams.set("level", level);
  if (comparison.active) url.searchParams.set("mode", "compare");
  else url.searchParams.delete("mode");
  window.history.replaceState(null, "", url);
}

compareToggle.addEventListener("click", () => {
  setComparison(!comparison.active);
  updateSheetUrl(currentLevel);
});
if (initialParams.get("mode") === "compare") setComparison(true);

document.querySelectorAll(".level-pill[data-level]").forEach((button) => {
  button.addEventListener("click", () => {
    const nextLevel = button.dataset.level;
    updateSheetUrl(nextLevel);
    loadLevel(nextLevel);
  });
});

loadLevel(currentLevel).catch((error) => {
  showLevelMessage("曲目加载失败，请点击等级重试。");
  console.error(error);
});

updateProfileName();
initializeAuth();
if (new URLSearchParams(window.location.search).get("auth") === "confirmed") {
  showNotice("现在可以使用邮箱和密码登录，无需确认邮箱。", "注册完成");
  const cleanUrl = new URL(window.location.href);
  cleanUrl.searchParams.delete("auth");
  window.history.replaceState(null, "", `${cleanUrl.pathname}${cleanUrl.search}`);
}
if (initialAuthMode === "login" || initialAuthMode === "register") {
  openAuthModal(initialAuthMode);
}
