(function () {
  "use strict";

  const {
    STORAGE_KEY,
    DEFAULT_DOC,
    nowStr,
    escapeHtml,
    byteLen,
    stripColorMarkup,
    applyColorMarkup,
    svgIdolPortrait,
    renderFlagIcons,
    extractYouTubeId,
    renderIdolInfobox,
    renderMemberGrid,
    renderLogoShowcase,
    renderTrackCardVideoHtml,
    renderTrackCard,
    renderImageFrame,
    renderCustomBlock,
    createIdolTeamTemplate,
    createIdolTemplate,
    createInitialState
  } = window.BADAWIKI_DATA;

  const firebaseConfig = {
    apiKey: "AIzaSyDolhGHduacAOjNaVvvzmWM8YK-UTrLqFs",
    authDomain: "badawiki-2bc38.firebaseapp.com",
    databaseURL: "https://badawiki-2bc38-default-rtdb.firebaseio.com/",
    projectId: "badawiki-2bc38",
    storageBucket: "badawiki-2bc38.firebasestorage.app",
    messagingSenderId: "18347266456",
    appId: "1:18347266456:web:8f199db0752d1f72f65bed",
    measurementId: "G-ZR2BS7C13C"
  };

  const ADMIN_PASSWORD = "0808";
  const ADMIN_SESSION_KEY = "badawiki_admin_auth_v1";
  const STARRED_KEY = "badawiki_starred_v1";
  const RTDB_ROOT = "badawiki";
  const CLOUDINARY_CLOUD_NAME = "jjhablmd";
  const CLOUDINARY_UPLOAD_PRESET = "badawiki_upload";
  const CLOUDINARY_UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;
  const MAX_RTDB_REVISIONS = 3;

  let rtdb = null;
  try {
    if (window.firebase) {
      if (!window.firebase.apps.length) {
        window.firebase.initializeApp(firebaseConfig);
      }
      rtdb = window.firebase.database();
    }
  } catch (err) {
    console.error("Firebase initialization failed:", err);
  }

  let isPageEditMode = false;
  let isInitialLoading = true;
  let pendingEditImageUrl = null;
  let pendingEditPhotoMeta = null;
  let pendingEditNavLogoUrl = "";
  let pendingEditInfoboxLogoUrl = "";
  let lastEditableRange = null;
  let state = null;
  let toastTimer = null;
  let modalCancelHandler = null;
  let currentFootnotesMap = {};

  function docKey(title) {
    return "doc_" + encodeURIComponent(String(title || "")).replace(/\./g, "%2E");
  }

  function toArray(val) {
    if (Array.isArray(val)) return val.filter((x) => x !== null && x !== undefined);
    if (val && typeof val === "object") return Object.values(val).filter((x) => x !== null && x !== undefined);
    return [];
  }

  function isAdminAuthenticated() {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === "1";
    } catch (_) {
      return false;
    }
  }

  function setAdminAuthenticated(flag) {
    try {
      if (flag) sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
      else sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch (_) {}
  }

  function showToast(message) {
    const el = document.getElementById("saveToast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("show");
    }, 2800);
  }

  function requireAdminAuth(onSuccess, onCancel = null) {
    if (isAdminAuthenticated()) {
      onSuccess();
      return;
    }
    openModal(
      "Admin Password Authentication",
      `
        <p style="margin-top:0;">Enter the admin password to edit and save documents.<br><span style="font-size:12px;color:var(--text-muted);">Once authenticated, you can keep editing until you close your browser.</span></p>
        <input class="form-input" id="adminPassInput" type="password" placeholder="Enter admin password" autocomplete="current-password" />
        <div id="adminPassError" style="color:#d9534f;font-size:12.5px;margin-top:6px;min-height:18px;"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;">
          <button type="button" class="btn-secondary" id="cancelAdminPassBtn">Cancel</button>
          <button type="button" class="btn-primary" id="confirmAdminPassBtn">Confirm</button>
        </div>
      `,
      onCancel
    );
    const input = document.getElementById("adminPassInput");
    const errEl = document.getElementById("adminPassError");
    const submit = () => {
      if (input.value === ADMIN_PASSWORD) {
        setAdminAuthenticated(true);
        modalCancelHandler = null;
        closeModal(false);
        onSuccess();
      } else {
        errEl.textContent = "Incorrect password.";
        input.value = "";
        input.focus();
      }
    };
    document.getElementById("confirmAdminPassBtn").onclick = submit;
    document.getElementById("cancelAdminPassBtn").onclick = () => closeModal(true);
    input.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submit();
      }
    };
    setTimeout(() => input.focus(), 40);
  }

  function getStarredSet() {
    try {
      const raw = localStorage.getItem(STARRED_KEY);
      if (raw) return new Set(JSON.parse(raw));
    } catch (_) {}
    return new Set();
  }

  function saveStarredSet(set) {
    try {
      localStorage.setItem(STARRED_KEY, JSON.stringify([...set]));
    } catch (_) {}
  }

  function relativeTime(isoStr) {
    const ts = new Date(isoStr.replace(" ", "T")).getTime();
    if (Number.isNaN(ts)) return isoStr;
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 10) return "Just now";
    if (diffSec < 60) return `${diffSec}s ago`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    return `${Math.floor(diffHr / 24)}d ago`;
  }

  const NS_ALIAS_MAP = {
    Badawiki: "Badawiki",
    "바다위키": "Badawiki",
    User: "User",
    "사용자": "User",
    Template: "Template",
    "틀": "Template",
    Category: "Category",
    "분류": "Category",
    Help: "Help",
    "도움말": "Help",
    File: "File",
    "파일": "File"
  };

  function splitTitle(fullTitle) {
    const idx = fullTitle.indexOf(":");
    if (idx > 0) {
      const ns = fullTitle.slice(0, idx);
      if (NS_ALIAS_MAP[ns]) {
        return { namespace: NS_ALIAS_MAP[ns], name: fullTitle.slice(idx + 1) };
      }
    }
    return { namespace: "Document", name: fullTitle };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.docs && typeof parsed.docs === "object") {
          return parsed;
        }
      }
    } catch (_) {}
    const init = createInitialState();
    saveState(init);
    return init;
  }

  function saveState(next = state, silent = true) {
    state = next;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      if (!silent && typeof openModal === "function") {
        openModal("Local Cache Quota Exceeded", "Changes were saved to Realtime Database, but your browser's localStorage quota was exceeded.");
      }
      return false;
    }
  }

  function pruneRevisionsForRtdb(rawRevisions) {
    const list = toArray(rawRevisions).filter(Boolean);
    if (list.length <= 1) return list;
    const latestIdx = list.length - 1;
    const filtered = list.filter((rev, idx) => {
      if (idx === latestIdx) return true;
      return !/data:image\//i.test(String(rev?.content || ""));
    });
    return filtered.slice(-MAX_RTDB_REVISIONS);
  }

  function serializeDocForRtdb(doc) {
    const out = {
      title: doc.title,
      acl: doc.acl || "all",
      stars: Number(doc.stars || 0),
      updatedAt: doc.updatedAt || nowStr(),
      revisions: pruneRevisionsForRtdb(doc.revisions)
    };
    if (doc.titleColor) out.titleColor = doc.titleColor;
    return out;
  }

  function hydrateDocFromRtdb(data, starredSet) {
    const title = data.title;
    return {
      title,
      titleColor: data.titleColor || "",
      acl: data.acl || "all",
      stars: Number(data.stars || 0),
      starredByUser: starredSet.has(title),
      updatedAt: data.updatedAt || nowStr(),
      revisions: toArray(data.revisions)
    };
  }

  function hydrateDiscussionsFromRtdb(discObj) {
    const out = {};
    if (!discObj || typeof discObj !== "object") return out;
    for (const item of Object.values(discObj)) {
      if (item && item.title) {
        out[item.title] = toArray(item.threads).map((th) => ({
          ...th,
          comments: toArray(th.comments)
        }));
      }
    }
    return out;
  }

  async function saveDocToRtdb(doc, oldTitle = null) {
    if (!rtdb) throw new Error("Firebase Realtime Database is not connected.");
    try {
      const payload = serializeDocForRtdb(doc);
      await rtdb.ref(`${RTDB_ROOT}/docs/${docKey(doc.title)}`).set(payload);
      if (oldTitle && oldTitle !== doc.title) {
        await rtdb.ref(`${RTDB_ROOT}/docs/${docKey(oldTitle)}`).remove();
      }
    } catch (err) {
      console.error("saveDocToRtdb error:", err);
      throw err;
    }
  }

  function normalizeSiteMetaDefaults() {
    if (!state) return;
    if (!state.siteName || state.siteName === "바다위키") state.siteName = "Badawiki";
    if (!state.trendingTitle || state.trendingTitle === "실시간 검색어") state.trendingTitle = "Trending Searches";
    if (!state.recentTitle || state.recentTitle === "최근 변경") state.recentTitle = "Recent Changes";
    if (state.customFooterHtml && (state.customFooterHtml.includes("이 저작물은") || state.customFooterHtml.includes("크리에이티브 커먼즈"))) {
      state.customFooterHtml = "";
    }
  }

  async function saveMetaToRtdb() {
    if (!rtdb) return;
    normalizeSiteMetaDefaults();
    await rtdb.ref(`${RTDB_ROOT}/meta`).set({
      siteName: state.siteName || "Badawiki",
      trendingTitle: state.trendingTitle || "Trending Searches",
      recentTitle: state.recentTitle || "Recent Changes",
      customFooterHtml: state.customFooterHtml || "",
      customTextColor: state.customTextColor || "",
      customLinkColor: state.customLinkColor || "",
      trending: toArray(state.trending),
      initialized: true
    });
  }

  async function saveDiscussionToRtdb(title) {
    if (!rtdb) return;
    await rtdb.ref(`${RTDB_ROOT}/discussions/${docKey(title)}`).set({
      title,
      threads: toArray(state.discussions[title])
    });
  }

  async function seedRtdbFromInitial(initData) {
    if (!rtdb) return;
    const docsMap = {};
    for (const [title, doc] of Object.entries(initData.docs || {})) {
      docsMap[docKey(title)] = serializeDocForRtdb(doc);
    }
    const discussMap = {};
    for (const [title, threads] of Object.entries(initData.discussions || {})) {
      discussMap[docKey(title)] = { title, threads: toArray(threads) };
    }
    await rtdb.ref(RTDB_ROOT).set({
      meta: {
        siteName: initData.siteName || "Badawiki",
        trendingTitle: initData.trendingTitle || "Trending Searches",
        recentTitle: initData.recentTitle || "Recent Changes",
        customFooterHtml: initData.customFooterHtml || "",
        customTextColor: initData.customTextColor || "",
        customLinkColor: initData.customLinkColor || "",
        trending: toArray(initData.trending),
        initialized: true
      },
      docs: docsMap,
      discussions: discussMap
    });
  }

  state = loadState();

  /* ---------------- Theme & Site Metadata ---------------- */
  function applyTheme() {
    const theme = state.settings.theme || "light";
    if (theme === "light") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", theme);
    }
  }

  function applySiteColors() {
    const rootStyle = document.documentElement.style;
    if (state.customTextColor) rootStyle.setProperty("--text-main", state.customTextColor);
    else rootStyle.removeProperty("--text-main");
    if (state.customLinkColor) rootStyle.setProperty("--link", state.customLinkColor);
    else rootStyle.removeProperty("--link");
  }

  function applySiteChrome() {
    normalizeSiteMetaDefaults();
    applySiteColors();
    const siteName = state.siteName || "Badawiki";
    const brandEl = document.getElementById("brandTitleText");
    if (brandEl) brandEl.textContent = siteName;
    const trendEl = document.getElementById("sideTrendingTitle");
    if (trendEl) trendEl.textContent = state.trendingTitle || "Trending Searches";
    const recEl = document.getElementById("sideRecentTitle");
    if (recEl) recEl.textContent = state.recentTitle || "Recent Changes";
  }

  function normalizeColorToHex(rawColor) {
    if (!rawColor) return "";
    const s = String(rawColor).trim().toLowerCase();
    if (!s || s === "inherit" || s === "transparent" || s === "initial") return "";
    if (/^#[0-9a-f]{6}$/.test(s)) return s;
    if (/^#[0-9a-f]{3}$/.test(s)) {
      return "#" + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    }
    const m = s.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
    if (m) {
      const toHex = (n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, "0");
      return `#${toHex(m[1])}${toHex(m[2])}${toHex(m[3])}`;
    }
    return "";
  }

  function getCurrentAuthor() {
    return state.user.name;
  }

  function getLatestRev(doc) {
    return doc.revisions[doc.revisions.length - 1];
  }

  function extractRedirect(content) {
    const m = content.trim().match(/^#(?:redirect|넘겨주기)\s+\[\[([^\]]+)\]\]/i);
    return m ? m[1].trim() : null;
  }

  function extractCategories(content) {
    const cats = [];
    const re = /\[\[(?:Category|분류):([^\]|]+)(?:\|[^\]]+)?\]\]/gi;
    let m;
    while ((m = re.exec(content)) !== null) {
      const c = m[1].trim();
      if (!cats.includes(c)) cats.push(c);
    }
    return cats;
  }

  function extractInternalLinks(content) {
    const links = [];
    const re = /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|[^\]]+)?\]\]/g;
    let m;
    while ((m = re.exec(content)) !== null) {
      const target = m[1].trim();
      if (!/^(?:category:|분류:|https?:\/\/)/i.test(target)) {
        if (!links.includes(target)) links.push(target);
      }
    }
    return links;
  }

  function getBacklinks(targetTitle) {
    const res = [];
    for (const [t, doc] of Object.entries(state.docs)) {
      if (t === targetTitle) continue;
      const latest = getLatestRev(doc).content;
      if (extractInternalLinks(latest).includes(targetTitle)) {
        res.push({ title: t, isRedirect: Boolean(extractRedirect(latest)) });
      }
    }
    return res;
  }

  function hasOpenDiscussion(title) {
    const list = state.discussions[title] || [];
    return list.some((d) => d.status === "open");
  }

  /* ---------------- Namumark Parser ---------------- */
  function formatInlinePlainMarkup(text) {
    let out = escapeHtml(String(text || ""));
    out = out.replace(/&#39;&#39;&#39;((?:(?!&#39;&#39;&#39;).)+)&#39;&#39;&#39;/g, "<strong>$1</strong>");
    out = out.replace(/&#39;&#39;((?:(?!&#39;&#39;).)+)&#39;&#39;/g, "<em>$1</em>");
    out = out.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    out = out.replace(/__([^_]+)__/g, "<u>$1</u>");
    out = out.replace(/\^\^([^\^]+)\^\^/g, "<sup>$1</sup>");
    out = out.replace(/,,([^,]+),,/g, "<sub>$1</sub>");
    out = out.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, label) => {
      const cleanTarget = target.trim();
      const cleanLabel = (label || cleanTarget).trim();
      if (/^https?:\/\//i.test(cleanTarget)) {
        return `<a class="ext-link" href="${escapeHtml(cleanTarget)}" target="_blank" rel="noopener noreferrer">${cleanLabel}</a>`;
      }
      const exists = Boolean(state && state.docs && state.docs[cleanTarget]);
      return `<a class="${exists ? "" : "wiki-missing"}" data-nav="${escapeHtml(cleanTarget)}">${cleanLabel}</a>`;
    });
    return applyColorMarkup(out);
  }

  function mapNationalityToFlagCodes(rawNat) {
    const s = String(rawNat || "").trim();
    if (!s) return "KR";
    const codes = [];
    const pairs = [
      [/korea|한국|대한민국/i, "KR"],
      [/united states|usa|u\.s\.|미국/i, "US"],
      [/australia|호주/i, "AU"],
      [/japan|일본/i, "JP"],
      [/china|중국/i, "CN"],
      [/uk|united kingdom|britain|영국/i, "GB"],
      [/canada|캐나다/i, "CA"],
      [/thailand|태국/i, "TH"],
      [/vietnam|베트남/i, "VN"],
      [/taiwan|대만/i, "TW"],
      [/philippines|필리핀/i, "PH"],
      [/indonesia|인도네시아/i, "ID"],
      [/france|프랑스/i, "FR"],
      [/germany|독일/i, "DE"]
    ];
    for (const [re, code] of pairs) {
      if (re.test(s) && !codes.includes(code)) codes.push(code);
    }
    return codes.length ? codes.join(" | ") : "KR";
  }

  function parseWikiDocument(rawContent, currentTitle = "") {
    const definedFootnotes = {};
    const toc = [];
    let infoboxPayload = null;
    let navPayload = null;
    let hasMemberGrid = false;
    let hasLogoShowcase = false;
    let hasTrackCard = false;

    const blocks = [];
    let working = String(rawContent || "").replace(/\[\[(?:Category|분류):[^\]]+\]\]\n?/gi, "");
    const hasExplicitNoGrid = /<!--\s*no_member_grid\s*-->/i.test(working);
    const hasExplicitNoLogo = /<!--\s*no_logo_showcase\s*-->/i.test(working);
    const hasExplicitNoTrack = /<!--\s*no_track_card\s*-->/i.test(working);
    working = working.replace(/<!--\s*(?:no_member_grid|no_logo_showcase|no_track_card)\s*-->\r?\n?/gi, "");

    working = working.replace(/^\[\^([^\]]+)\]:[ \t]*(.*)$/gm, (_, numKey, body) => {
      const key = String(numKey).trim();
      if (key) definedFootnotes[key] = String(body || "").trim();
      return "";
    });

    working = working.replace(/\{\{\{#!(idol_nav|idol_infobox|member_grid|logo_showcase|track_card|image_frame)\r?\n([\s\S]*?)\r?\n\}\}\}/g, (_, token, body) => {
      if (token === "idol_infobox") {
        try {
          infoboxPayload = JSON.parse(body);
        } catch (_) {}
        return "";
      }
      if (token === "idol_nav") {
        try {
          navPayload = JSON.parse(body);
        } catch (_) {}
      }
      if (token === "member_grid") hasMemberGrid = true;
      if (token === "logo_showcase") hasLogoShowcase = true;
      if (token === "track_card") hasTrackCard = true;
      const idx = blocks.length;
      blocks.push({ type: "custom", token, arg: body });
      return `\n@@BLOCK_${idx}@@\n`;
    });

    working = working.replace(/\{\{\{#!folding\s+([^\n]+)\r?\n([\s\S]*?)\r?\n\}\}\}/g, (_, title, body) => {
      const idx = blocks.length;
      blocks.push({ type: "folding", title: title.trim(), body });
      return `\n@@BLOCK_${idx}@@\n`;
    });

    working = working.replace(/\{\{\{#!([a-zA-Z0-9_]+)\}\}\}/g, (_, token) => {
      const idx = blocks.length;
      blocks.push({ type: "custom", token, arg: "" });
      return `\n@@BLOCK_${idx}@@\n`;
    });

    if (infoboxPayload && infoboxPayload.isTeam && !hasMemberGrid && !hasExplicitNoGrid) {
      let memberNames = [];
      if (navPayload && Array.isArray(navPayload.members) && navPayload.members.length > 0) {
        memberNames = navPayload.members.map((m) => stripColorMarkup(String(m || "")).trim()).filter(Boolean);
      } else {
        const memRow = (infoboxPayload.rows || []).find((r) => /members?|멤버/i.test(stripColorMarkup(r.label || "")));
        if (memRow && memRow.value) {
          memberNames = stripColorMarkup(memRow.value)
            .replace(/\{([^{}]+)\}\[\d+\]/g, "$1")
            .replace(/\[\^\d+\]|\[\*[^\]]*\]/g, "")
            .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, t, l) => l || t)
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        }
      }
      if (!memberNames.length) {
        memberNames = ["Member 1", "Member 2", "Member 3", "Member 4"];
      }

      const memberInfoByName = {};
      const tableLines = working.split(/\r?\n/).filter((l) => l.trim().startsWith("||"));
      for (const tl of tableLines) {
        const cols = tl.trim().split("||").slice(1, -1).map((c) => c.trim());
        if (cols.length >= 2) {
          const cleanName = stripColorMarkup(cols[0]).replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, t, l) => l || t).replace(/'''|''/g, "").trim();
          const col1 = stripColorMarkup(cols[1]).replace(/'''|''/g, "").trim();
          if (cleanName && /\d{4}/.test(col1)) {
            memberInfoByName[cleanName.toLowerCase()] = {
              birth: col1,
              flags: cols[2] ? mapNationalityToFlagCodes(cols[2]) : "KR"
            };
          }
        }
      }

      const cards = memberNames.map((m) => {
        const matched = memberInfoByName[m.toLowerCase()];
        return {
          name: m,
          birth: matched ? matched.birth : "2007. 01. 01. (Age 19)",
          flags: matched ? matched.flags : "KR",
          photoUrl: ""
        };
      });

      const autoGridPayload = {
        title: infoboxPayload.name || currentTitle || "Members",
        accent: normalizeColorToHex(infoboxPayload.accent) || "#1d76bf",
        textColor: normalizeColorToHex(infoboxPayload.textColor) || "#ffffff",
        members: cards
      };
      const gridIdx = blocks.length;
      blocks.push({ type: "custom", token: "member_grid", arg: JSON.stringify(autoGridPayload) });
      const blockToken = `@@BLOCK_${gridIdx}@@`;
      const memberHeadingRe = /^(={2,6}\s*[^\n]*(?:member|멤버)[^\n]*={2,6})[ \t]*(?:\r?\n|$)/im;
      if (memberHeadingRe.test(working)) {
        working = working.replace(memberHeadingRe, `$1\n${blockToken}\n`);
      } else if (/^(={2,6}\s*.+?\s*={2,6})[ \t]*(?:\r?\n|$)/m.test(working)) {
        working = working.replace(/^(={2,6}\s*.+?\s*={2,6})[ \t]*(?:\r?\n|$)/m, `$1\n${blockToken}\n`);
      } else {
        working = `${blockToken}\n${working}`;
      }
    }

    if (infoboxPayload && infoboxPayload.isTeam && !hasLogoShowcase && !hasExplicitNoLogo) {
      const teamLabel = stripColorMarkup(infoboxPayload.name || currentTitle || "Group").trim();
      const autoLogoPayload = {
        accent: normalizeColorToHex(infoboxPayload.accent) || "#1d76bf",
        textColor: normalizeColorToHex(infoboxPayload.textColor) || "#ffffff",
        showTop: true,
        showPast: true,
        topItems: [
          { imageUrl: "", caption: "logo" },
          { imageUrl: "", caption: "symbol" }
        ],
        pastTitle: `${teamLabel} past logos`,
        pastExpanded: false,
        pastItems: [
          { imageUrl: "", label: "" },
          { imageUrl: "", label: "" },
          { imageUrl: "", label: "" },
          { imageUrl: "", label: "" }
        ]
      };
      const logoIdx = blocks.length;
      blocks.push({ type: "custom", token: "logo_showcase", arg: JSON.stringify(autoLogoPayload) });
      const logoToken = `@@BLOCK_${logoIdx}@@`;
      const logoHeadingRe = /^(={2,6}\s*[^\n]*(?:logo|로고)[^\n]*={2,6})[ \t]*(?:\r?\n|$)/im;
      const discoBeforeRe = /^(={2,6}\s*[^\n]*(?:discography|음반|concept|컨셉)[^\n]*={2,6})/im;
      if (logoHeadingRe.test(working)) {
        working = working.replace(logoHeadingRe, `$1\n${logoToken}\n`);
      } else if (discoBeforeRe.test(working)) {
        working = working.replace(discoBeforeRe, `== Logo ==\n${logoToken}\n\n$1`);
      } else {
        working = `${working.trimEnd()}\n\n== Logo ==\n${logoToken}\n`;
      }
    }

    if (infoboxPayload && infoboxPayload.isTeam && !hasTrackCard && !hasExplicitNoTrack) {
      const teamLabel = stripColorMarkup(infoboxPayload.name || currentTitle || "Group").trim();
      const autoTrackPayload = {
        accent: "#8ecae6",
        textColor: "#ffffff",
        youtubeUrl: "",
        title: `${teamLabel} Featured Track`,
        trackNo: "01",
        duration: "2' 45\"",
        description: "Click Edit at the top to attach a YouTube link (thumbnail loads automatically), edit track info, and write lyrics below.",
        lyrics: ""
      };
      const trackIdx = blocks.length;
      blocks.push({ type: "custom", token: "track_card", arg: JSON.stringify(autoTrackPayload) });
      const trackToken = `@@BLOCK_${trackIdx}@@`;
      const discoHeadingRe = /^(={2,6}\s*[^\n]*(?:discography|track|음반|대표곡)[^\n]*={2,6})[ \t]*(?:\r?\n|$)/im;
      if (discoHeadingRe.test(working)) {
        working = working.replace(discoHeadingRe, `$1\n${trackToken}\n`);
      } else {
        working = `${working.trimEnd()}\n\n== Featured Track ==\n${trackToken}\n`;
      }
    }

    const fnCtx = {
      defined: definedFootnotes,
      ordered: [],
      byKey: {},
      named: {},
      autoCounter: 0,
      nextAuto() {
        this.autoCounter += 1;
        while (this.byKey[String(this.autoCounter)] || Object.prototype.hasOwnProperty.call(this.defined, String(this.autoCounter))) {
          this.autoCounter += 1;
        }
        return String(this.autoCounter);
      }
    };

    function registerFn(numKey, inlineBody) {
      const key = String(numKey);
      if (!fnCtx.byKey[key]) {
        fnCtx.byKey[key] = {
          num: key,
          body: inlineBody !== undefined ? inlineBody : (fnCtx.defined[key] || ""),
          renderedRef: false
        };
        fnCtx.ordered.push(fnCtx.byKey[key]);
      } else if (inlineBody !== undefined && !fnCtx.byKey[key].body) {
        fnCtx.byKey[key].body = inlineBody;
      }
      const isFirst = !fnCtx.byKey[key].renderedRef;
      fnCtx.byKey[key].renderedRef = true;
      const idAttr = isFirst ? ` id="fn-ref-${escapeHtml(key)}"` : "";
      return `<sup class="footnote-ref"${idAttr} data-fn-num="${escapeHtml(key)}" data-fn="${escapeHtml(fnCtx.byKey[key].body)}">[${escapeHtml(key)}]</sup>`;
    }

    function formatInline(text) {
      const fnTokens = [];
      const replaced = String(text || "")
        .replace(/\{([^{}]+)\}\[(\d+)\]/g, (_, phrase, num) => {
          const idx = fnTokens.length;
          fnTokens.push(registerFn(num));
          return `${phrase}@@FN_${idx}@@`;
        })
        .replace(/\[\^(\d+)\]/g, (_, num) => {
          const idx = fnTokens.length;
          fnTokens.push(registerFn(num));
          return `@@FN_${idx}@@`;
        })
        .replace(/\[\*\^([^\s\]]+)\s+([^\]]+)\]/g, (_, name, fnBody) => {
          const idx = fnTokens.length;
          const num = fnCtx.nextAuto();
          fnCtx.named[name.trim()] = num;
          fnTokens.push(registerFn(num, fnBody.trim()));
          return `@@FN_${idx}@@`;
        })
        .replace(/\[\*@([^\]]+)\]/g, (_, name) => {
          const num = fnCtx.named[name.trim()];
          if (!num) return `[*@${name}]`;
          const idx = fnTokens.length;
          fnTokens.push(registerFn(num));
          return `@@FN_${idx}@@`;
        })
        .replace(/\[\*\s*([^\]]+)\]/g, (_, fnBody) => {
          const idx = fnTokens.length;
          const num = fnCtx.nextAuto();
          fnTokens.push(registerFn(num, fnBody.trim()));
          return `@@FN_${idx}@@`;
        });

      let out = formatInlinePlainMarkup(replaced);
      out = out.replace(/@@FN_(\d+)@@/g, (_, idx) => fnTokens[Number(idx)] || "");
      return out;
    }

    function renderLines(src) {
      const lines = src.split(/\r?\n/);
      let html = "";
      let i = 0;
      const counters = [0, 0, 0, 0];
      let currentSecOpen = false;
      let secIdCounter = 0;

      function closeSectionIfNeeded() {
        if (currentSecOpen) {
          html += `</div></section>`;
          currentSecOpen = false;
        }
      }

      while (i < lines.length) {
        const line = lines[i];

        const bm = line.trim().match(/^@@BLOCK_(\d+)@@$/);
        if (bm) {
          const blk = blocks[Number(bm[1])];
          if (blk.type === "custom") {
            html += `<div class="custom-block-wrap" data-custom-token="${escapeHtml(blk.token)}">${renderCustomBlock(blk.token, blk.arg, { docs: state.docs, title: currentTitle, fnCtx })}</div>`;
          } else if (blk.type === "folding") {
            const fid = `fold_${bm[1]}_${Math.random().toString(36).slice(2, 6)}`;
            html += `<div class="fold-block" data-fold-block="1">
              <div class="fold-trigger" data-fold-target="${fid}">[ <span class="fold-title-txt">${escapeHtml(blk.title)}</span> · Expand / Collapse ]</div>
              <div class="fold-content" id="${fid}">${renderLines(blk.body)}</div>
            </div>`;
          }
          i++;
          continue;
        }

        const hm = line.match(/^(={2,6})\s*(.+?)\s*\1\s*$/);
        if (hm) {
          closeSectionIfNeeded();
          const level = hm[1].length - 1;
          const idx = Math.min(level - 1, 3);
          counters[idx]++;
          for (let k = idx + 1; k < 4; k++) counters[k] = 0;
          const numLabel = counters.slice(0, idx + 1).join(".") + ".";
          const rawTitle = hm[2].trim();
          const cleanSlugText = rawTitle.replace(/\{\{\{#[0-9a-fA-F]{3,8}\s+/g, "").replace(/\}\}\}/g, "");
          const slug = "sec-" + cleanSlugText.replace(/\s+/g, "-").replace(/[^\w가-힣-]/g, "");
          toc.push({ level, numLabel, title: rawTitle, slug });

          secIdCounter++;
          const secBodyId = `secbody_${secIdCounter}`;
          const hCls = level === 1 ? "wiki-h2" : level === 2 ? "wiki-h3" : "wiki-h4";
          html += `<section class="wiki-section-block" data-sec-level="${hm[1].length}">
            <div class="wiki-heading ${hCls}" id="${escapeHtml(slug)}" data-sec-toggle="${secBodyId}">
              <span class="wiki-heading-left"><span class="sec-chevron">⌄</span> <span class="wiki-sec-num">${numLabel}</span> <span class="wiki-sec-title-text">${formatInline(rawTitle)}</span></span>
              <a class="wiki-sec-edit" data-sec-edit="${escapeHtml(rawTitle)}">[Edit]</a>
            </div>
            <div class="wiki-sec-body" id="${secBodyId}">`;
          currentSecOpen = true;
          i++;
          continue;
        }

        if (/^-{4,}\s*$/.test(line)) {
          html += `<hr style="border:0;border-top:1px solid var(--border-main);margin:14px 0;">`;
          i++;
          continue;
        }

        if (line.startsWith(">")) {
          const quoteLines = [];
          while (i < lines.length && lines[i].startsWith(">")) {
            quoteLines.push(formatInline(lines[i].replace(/^>\s?/, "")));
            i++;
          }
          html += `<blockquote class="wiki-quote">${quoteLines.join("<br>")}</blockquote>`;
          continue;
        }

        if (line.trim().startsWith("||")) {
          const headerCells = line.trim().split("||").slice(1, -1).map((c) =>
            stripColorMarkup(c).replace(/'''|''|__|~~/g, "").trim().toLowerCase()
          );
          const isLegacyMemberTable =
            headerCells.length >= 4 &&
            (headerCells[0] === "이름" || headerCells[0] === "name") &&
            (headerCells[1] === "생년월일" || headerCells[1] === "birth date") &&
            (headerCells[2] === "국적" || headerCells[2] === "nationality") &&
            (headerCells[3] === "포지션" || headerCells[3] === "position");
          if (isLegacyMemberTable) {
            while (i < lines.length && lines[i].trim().startsWith("||")) {
              i++;
            }
            continue;
          }
          let tbl = `<table class="wiki-table">`;
          let rowIdx = 0;
          while (i < lines.length && lines[i].trim().startsWith("||")) {
            const cells = lines[i].trim().split("||").slice(1, -1);
            tbl += "<tr>";
            for (const c of cells) {
              const tag = rowIdx === 0 ? "th" : "td";
              tbl += `<${tag}>${formatInline(c.trim())}</${tag}>`;
            }
            tbl += "</tr>";
            rowIdx++;
            i++;
          }
          tbl += `</table>`;
          html += tbl;
          continue;
        }

        if (/^\s*\*\s+/.test(line)) {
          html += `<ul style="margin:6px 0 10px;padding-left:22px;">`;
          while (i < lines.length && /^\s*\*\s+/.test(lines[i])) {
            html += `<li>${formatInline(lines[i].replace(/^\s*\*\s+/, ""))}</li>`;
            i++;
          }
          html += `</ul>`;
          continue;
        }

        if (/^\s*\d+\.\s+/.test(line)) {
          html += `<ol style="margin:6px 0 10px;padding-left:22px;">`;
          while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
            html += `<li>${formatInline(lines[i].replace(/^\s*\d+\.\s+/, ""))}</li>`;
            i++;
          }
          html += `</ol>`;
          continue;
        }

        if (!line.trim()) {
          i++;
          continue;
        }

        html += `<p style="margin:6px 0 10px;">${formatInline(line)}</p>`;
        i++;
      }

      closeSectionIfNeeded();
      return html;
    }

    const firstHeadingIdx = working.search(/^={2,6}\s*.+?\s*={2,6}\s*$/m);
    let topHtml = "";
    let bodyHtml = "";
    let infoboxHtml = "";
    if (firstHeadingIdx >= 0) {
      topHtml = renderLines(working.slice(0, firstHeadingIdx));
      infoboxHtml = infoboxPayload ? renderIdolInfobox(infoboxPayload, state.docs, fnCtx) : "";
      bodyHtml = renderLines(working.slice(firstHeadingIdx));
    } else {
      infoboxHtml = infoboxPayload ? renderIdolInfobox(infoboxPayload, state.docs, fnCtx) : "";
      bodyHtml = renderLines(working);
    }

    for (const [k, defBody] of Object.entries(definedFootnotes)) {
      if (!fnCtx.byKey[k]) {
        const entry = { num: k, body: defBody, renderedRef: false };
        fnCtx.byKey[k] = entry;
        fnCtx.ordered.push(entry);
      }
    }
    fnCtx.ordered.sort((a, b) => {
      const na = Number(a.num), nb = Number(b.num);
      if (!Number.isNaN(na) && !Number.isNaN(nb)) return na - nb;
      return String(a.num).localeCompare(String(b.num));
    });
    const footnotes = fnCtx.ordered.map((fn) => ({
      num: String(fn.num),
      body: fn.body || "",
      html: formatInlinePlainMarkup(fn.body || "")
    }));

    return { topHtml, bodyHtml, infoboxHtml, toc, footnotes, infoboxPayload };
  }

  /* ---------------- DOM -> Namumark Serializer ---------------- */
  function wrapColorNamumark(text, node) {
    if (!text) return "";
    const rawCol = (node.style && node.style.color) || (node.tagName === "FONT" ? node.getAttribute("color") : "");
    const hex = normalizeColorToHex(rawCol);
    return hex ? `{{{${hex} ${text}}}}` : text;
  }

  function inlineNodeToNamumark(node) {
    if (node.nodeType === Node.TEXT_NODE) {
      return node.textContent.replace(/\u200B/g, "");
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const tag = node.tagName.toUpperCase();
    if (tag === "BR") return "\n";
    if (tag === "SUP" && node.classList.contains("footnote-ref")) {
      if (node.dataset.fnNum) {
        return `[^${node.dataset.fnNum}]`;
      }
      const fn = node.dataset.fn || "";
      return `[* ${fn}]`;
    }
    if (tag === "A") {
      const text = node.textContent.trim();
      let linkStr;
      if (node.classList.contains("ext-link") && node.getAttribute("href")) {
        const href = node.getAttribute("href");
        linkStr = text && text !== href ? `[[${href}|${text}]]` : `[[${href}]]`;
      } else {
        const target = node.dataset.nav || text;
        if (!target) linkStr = text;
        else linkStr = text && text !== target ? `[[${target}|${text}]]` : `[[${target}]]`;
      }
      return wrapColorNamumark(linkStr, node);
    }
    const inner = [...node.childNodes].map(inlineNodeToNamumark).join("");
    let res = inner;
    if (tag === "STRONG" || tag === "B") res = inner ? `'''${inner}'''` : "";
    else if (tag === "EM" || tag === "I") res = inner ? `''${inner}''` : "";
    else if (tag === "DEL" || tag === "S") res = inner ? `~~${inner}~~` : "";
    else if (tag === "U") res = inner ? `__${inner}__` : "";
    else if (tag === "SUP") res = inner ? `^^${inner}^^` : "";
    else if (tag === "SUB") res = inner ? `,,${inner},,` : "";
    return wrapColorNamumark(res, node);
  }

  function editableRichTextToNamumark(el) {
    if (!el) return "";
    const parts = [];
    for (const ch of el.childNodes) {
      if (ch.nodeType === Node.TEXT_NODE) {
        parts.push(ch.textContent.replace(/\u200B/g, ""));
      } else if (ch.nodeType === Node.ELEMENT_NODE) {
        const t = ch.tagName.toUpperCase();
        if (t === "BR") {
          parts.push("\n");
        } else if (t === "DIV" || t === "P") {
          const inner = wrapColorNamumark([...ch.childNodes].map(inlineNodeToNamumark).join("").replace(/\u00a0/g, " "), ch);
          if (parts.length > 0 && !parts[parts.length - 1].endsWith("\n")) {
            parts.push("\n" + inner);
          } else {
            parts.push(inner);
          }
        } else {
          parts.push(inlineNodeToNamumark(ch));
        }
      }
    }
    return parts.join("").replace(/\u00a0/g, " ").trim();
  }

  function blockContainerToNamumark(container) {
    const out = [];
    for (const node of container.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        const txt = node.textContent.trim();
        if (txt) out.push(txt);
        continue;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) continue;
      const tag = node.tagName.toUpperCase();

      if (node.classList.contains("table-edit-tools")) {
        continue;
      }
      if (node.classList.contains("custom-block-wrap")) {
        const tok = node.dataset.customToken;
        const mgrid = node.querySelector(".member-grid-box");
        const logoBox = node.querySelector(".logo-showcase-box");
        const trackBox = node.querySelector(".track-card-box");
        const imageFrameBox = node.querySelector(".image-frame-box");
        if (mgrid) {
          const headTitleEl = mgrid.querySelector(".member-grid-head-title") || mgrid.querySelector(".member-grid-head");
          const cards = [...mgrid.querySelectorAll(".member-grid-card")].map((card) => {
            const nameEl = card.querySelector(".member-grid-name");
            const birthEl = card.querySelector(".member-grid-birth");
            const flagsWrap = card.querySelector(".member-grid-flags");
            const flagsInput = card.querySelector(".member-grid-flags-input");
            const imgEl = card.querySelector(".member-grid-photo-img");
            const rawFlags = flagsInput ? flagsInput.value.trim() : ((flagsWrap && flagsWrap.dataset.flags) || card.dataset.flags || "KR");
            const photoUrl = imgEl ? imgEl.getAttribute("src") : (card.dataset.mgridPhoto || "");
            const rawName = nameEl ? [...nameEl.childNodes].map((ch) => {
              if (ch.nodeType === Node.ELEMENT_NODE && ch.tagName === "A") return ch.textContent;
              return inlineNodeToNamumark(ch);
            }).join("").replace(/\u200B/g, "").trim() : "Member";
            const rawBirth = birthEl ? [...birthEl.childNodes].map(inlineNodeToNamumark).join("").replace(/\u200B/g, "").trim() : "";
            return {
              name: rawName || "Member",
              birth: rawBirth,
              flags: rawFlags || "KR",
              photoUrl: photoUrl || ""
            };
          });
          const rawTitle = headTitleEl
            ? [...headTitleEl.childNodes].map(inlineNodeToNamumark).join("").replace(/\u200B/g, "").trim()
            : "Members";
          const gridPayload = {
            title: rawTitle || "Members",
            accent: mgrid.style.getPropertyValue("--mgrid-accent").trim() || "#1d76bf",
            textColor: mgrid.style.getPropertyValue("--mgrid-text").trim() || "#ffffff",
            members: cards
          };
          out.push(`{{{#!member_grid\n${JSON.stringify(gridPayload, null, 2)}\n}}}`);
        } else if (logoBox) {
          const topBox = logoBox.querySelector(".logo-top-box");
          const pastBox = logoBox.querySelector(".past-logos-box");
          const pastHeadTitleEl = logoBox.querySelector(".past-logos-head-title");
          const topItems = [...logoBox.querySelectorAll(".logo-top-cell")].map((cell) => {
            const imgEl = cell.querySelector(".logo-media-img");
            const capEl = cell.querySelector(".logo-top-caption");
            const photoUrl = imgEl ? imgEl.getAttribute("src") : (cell.dataset.logoUrl || "");
            const cap = capEl ? editableRichTextToNamumark(capEl) : "";
            const kind = cell.dataset.logoKind || (/symbol|심볼/i.test(cap) ? "symbol" : "logo");
            const cellAccent = cell.style.getPropertyValue("--cell-accent").trim();
            const cellText = cell.style.getPropertyValue("--cell-text").trim();
            const itemObj = {
              kind,
              imageUrl: photoUrl || "",
              caption: cap || (kind === "symbol" ? "symbol" : "logo")
            };
            if (cellAccent) itemObj.accent = cellAccent;
            if (cellText) itemObj.textColor = cellText;
            return itemObj;
          });
          const pastItems = [...logoBox.querySelectorAll(".past-logo-cell")].map((cell) => {
            const imgEl = cell.querySelector(".logo-media-img");
            const lblEl = cell.querySelector(".past-logo-label");
            const photoUrl = imgEl ? imgEl.getAttribute("src") : (cell.dataset.logoUrl || "");
            const lbl = lblEl ? editableRichTextToNamumark(lblEl) : "";
            return { imageUrl: photoUrl || "", label: lbl };
          });
          const logoPayload = {
            accent: logoBox.style.getPropertyValue("--logo-accent").trim() || "#1d76bf",
            textColor: logoBox.style.getPropertyValue("--logo-text").trim() || "#ffffff",
            showTop: Boolean(topBox) && topItems.length > 0,
            showPast: Boolean(pastBox),
            topItems,
            pastTitle: pastHeadTitleEl ? (editableRichTextToNamumark(pastHeadTitleEl) || "past logos") : "past logos",
            pastExpanded: Boolean(logoBox.dataset.pastExpanded === "1"),
            pastItems
          };
          if (!topItems.length && !pastBox) {
            const mc = document.getElementById("mainCard");
            if (mc) mc.dataset.logoFrameDeleted = "1";
            continue;
          }
          out.push(`{{{#!logo_showcase\n${JSON.stringify(logoPayload, null, 2)}\n}}}`);
        } else if (trackBox) {
          const ytInput = trackBox.querySelector(".track-card-yt-input");
          const videoWrap = trackBox.querySelector(".track-card-video-wrap");
          const titleEl = trackBox.querySelector(".track-card-title");
          const noEl = trackBox.querySelector(".track-card-no");
          const durEl = trackBox.querySelector(".track-card-duration");
          const descEl = trackBox.querySelector(".track-card-desc");
          const lyricsBox = trackBox.querySelector(".track-card-lyrics-box");
          const lyricsToggleEl = lyricsBox?.querySelector(".track-card-lyrics-toggle");
          const lyricsEl = lyricsBox?.querySelector(".track-card-lyrics-body");
          const ytUrl = ytInput ? ytInput.value.trim() : (videoWrap?.dataset.ytUrl || "");
          const trackPayload = {
            accent: trackBox.style.getPropertyValue("--track-accent").trim() || "#8ecae6",
            textColor: trackBox.style.getPropertyValue("--track-text").trim() || "#ffffff",
            youtubeUrl: ytUrl,
            title: titleEl ? (editableRichTextToNamumark(titleEl) || "Track Title") : "Track Title",
            trackNo: noEl ? editableRichTextToNamumark(noEl) : "",
            duration: durEl ? editableRichTextToNamumark(durEl) : "",
            description: descEl ? editableRichTextToNamumark(descEl) : "",
            showLyrics: Boolean(lyricsBox),
            lyricsTitle: lyricsToggleEl ? (editableRichTextToNamumark(lyricsToggleEl) || "[ View lyrics ]") : "[ View lyrics ]",
            lyrics: lyricsEl ? editableRichTextToNamumark(lyricsEl) : ""
          };
          out.push(`{{{#!track_card\n${JSON.stringify(trackPayload, null, 2)}\n}}}`);
        } else if (imageFrameBox) {
          const mediaWrap = imageFrameBox.querySelector(".image-frame-media-wrap");
          const imgEl = imageFrameBox.querySelector(".image-frame-img");
          const capEl = imageFrameBox.querySelector(".image-frame-caption");
          const imgUrl = imgEl ? imgEl.getAttribute("src") : (mediaWrap?.dataset.imgUrl || "");
          const imagePayload = {
            imageUrl: imgUrl || "",
            sizeMode: imageFrameBox.dataset.sizeMode === "fit" ? "fit" : "original",
            showCaption: Boolean(capEl),
            caption: capEl ? editableRichTextToNamumark(capEl) : "Image Caption",
            accent: imageFrameBox.style.getPropertyValue("--imgframe-accent").trim() || "#8ecae6",
            textColor: imageFrameBox.style.getPropertyValue("--imgframe-text").trim() || "#ffffff"
          };
          out.push(`{{{#!image_frame\n${JSON.stringify(imagePayload, null, 2)}\n}}}`);
        } else if (tok && tok !== "idol_nav" && tok !== "idol_infobox") {
          out.push(`{{{#!${tok}}}}`);
        }
        continue;
      }
      if (node.classList.contains("fold-block")) {
        const titleEl = node.querySelector(".fold-title-txt");
        const contentEl = node.querySelector(".fold-content");
        const fTitle = (titleEl ? titleEl.textContent : "Expand").trim();
        const fBody = contentEl ? blockContainerToNamumark(contentEl) : "";
        out.push(`{{{#!folding ${fTitle}\n${fBody}\n}}}`);
        continue;
      }
      if (tag === "HR") {
        out.push("----");
        continue;
      }
      if (tag === "BLOCKQUOTE") {
        const qText = [...node.childNodes].map(inlineNodeToNamumark).join("").split(/\n/);
        out.push(qText.map((l) => `> ${wrapColorNamumark(l.trim(), node)}`).join("\n"));
        continue;
      }
      if (tag === "TABLE") {
        const rows = [...node.querySelectorAll("tr")];
        const tableLines = rows.map((tr) => {
          const cells = [...tr.children].map((cell) => {
            const raw = wrapColorNamumark([...cell.childNodes].map(inlineNodeToNamumark).join("").trim(), cell);
            return cell.tagName.toUpperCase() === "TH" && !raw.startsWith("'''") ? `'''${raw}'''` : raw;
          });
          return `|| ${cells.join(" || ")} ||`;
        });
        out.push(tableLines.join("\n"));
        continue;
      }
      if (tag === "UL") {
        const items = [...node.querySelectorAll(":scope > li")];
        out.push(items.map((li) => `* ${wrapColorNamumark([...li.childNodes].map(inlineNodeToNamumark).join("").trim(), li)}`).join("\n"));
        continue;
      }
      if (tag === "OL") {
        const items = [...node.querySelectorAll(":scope > li")];
        out.push(items.map((li, idx) => `${idx + 1}. ${wrapColorNamumark([...li.childNodes].map(inlineNodeToNamumark).join("").trim(), li)}`).join("\n"));
        continue;
      }
      if (tag === "P" || tag === "DIV") {
        const line = wrapColorNamumark([...node.childNodes].map(inlineNodeToNamumark).join("").replace(/\u00a0/g, " ").trim(), node);
        if (line) out.push(line);
      } else {
        const line = inlineNodeToNamumark(node).trim();
        if (line) out.push(line);
      }
    }
    return out.join("\n\n");
  }

  /* ---------------- LCS Line Diff ---------------- */
  function computeLineDiff(oldText, newText) {
    const a = oldText.split(/\r?\n/);
    const b = newText.split(/\r?\n/);
    const n = a.length, m = b.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const ops = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        ops.push({ type: "same", text: a[i] });
        i++; j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ type: "del", text: a[i] });
        i++;
      } else {
        ops.push({ type: "add", text: b[j] });
        j++;
      }
    }
    while (i < n) ops.push({ type: "del", text: a[i++] });
    while (j < m) ops.push({ type: "add", text: b[j++] });
    return ops;
  }

  /* ---------------- Routing & Navigation ---------------- */
  function navigateTo(hashPath) {
    window.location.hash = hashPath;
  }

  function openDoc(title, opts = {}) {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    const doc = state.docs[title];
    if (doc && !opts.ignoreRedirect) {
      const redir = extractRedirect(getLatestRev(doc).content);
      if (redir && state.docs[redir]) {
        navigateTo(`#/w/${encodeURIComponent(redir)}?from=${encodeURIComponent(title)}`);
        return;
      }
    }
    const viewSuffix = opts.view ? `?view=${opts.view}` : "";
    navigateTo(`#/w/${encodeURIComponent(title)}${viewSuffix}`);
  }

  function recordSearch(term) {
    const clean = term.trim();
    if (!clean) return;
    const found = state.trending.find((t) => t.keyword.toLowerCase() === clean.toLowerCase());
    if (found) {
      found.count += 5;
    } else {
      state.trending.push({ keyword: clean, count: 105 });
    }
    state.trending.sort((a, b) => b.count - a.count);
    state.trending = state.trending.slice(0, 12);
    saveState();
    renderSidebar();
    if (!isInitialLoading) {
      saveMetaToRtdb().catch(() => {});
    }
  }

  /* ---------------- Sidebar Rendering ---------------- */
  let tickerIdx = 0;
  function renderSidebar() {
    applySiteChrome();
    const top10 = state.trending.slice(0, 10);
    const tickerEl = document.getElementById("trendingTicker");
    const dropEl = document.getElementById("trendingDropdown");

    if (isPageEditMode) {
      tickerEl.innerHTML = `<div style="width:100%;">
        <div class="sidebar-edit-hint">Edit Trending Searches</div>
        ${top10.map((item, idx) => `
          <div class="trending-edit-row">
            <span class="trending-rank-num">${idx + 1}</span>
            <span class="trending-edit-text" contenteditable="true" data-trend-idx="${idx}">${escapeHtml(item.keyword)}</span>
          </div>
        `).join("")}
      </div>`;
      dropEl.innerHTML = "";
    } else {
      const cur = top10[tickerIdx % top10.length];
      tickerEl.innerHTML = cur
        ? `<span class="trending-rank-num">${(tickerIdx % top10.length) + 1}</span>
           <a data-nav="${escapeHtml(cur.keyword)}">${escapeHtml(cur.keyword)}</a>`
        : "";
      dropEl.innerHTML = `<div class="side-card-head"><span class="side-card-head-left">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 21V9h8v12M3 21v-6h5M16 21v-9h5"/></svg>
        ${escapeHtml(state.trendingTitle || "Trending Searches")}</span></div>` +
        top10.map((item, idx) => `<div class="trending-row">
          <span class="trending-rank-num">${idx + 1}</span>
          <a data-nav="${escapeHtml(item.keyword)}">${escapeHtml(item.keyword)}</a>
        </div>`).join("");
    }

    const allEdits = [];
    for (const [title, doc] of Object.entries(state.docs)) {
      for (const r of doc.revisions) allEdits.push({ title, ...r });
    }
    allEdits.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    document.getElementById("sideRecentList").innerHTML = allEdits.slice(0, 10).map((item) => `
      <div class="recent-row">
        <a class="recent-title" data-nav="${escapeHtml(item.title)}" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</a>
        <span class="recent-time">${relativeTime(item.createdAt)}</span>
      </div>`).join("");
  }

  setInterval(() => {
    if (isPageEditMode) return;
    const top10 = state.trending.slice(0, 10);
    if (!top10.length) return;
    tickerIdx = (tickerIdx + 1) % top10.length;
    const cur = top10[tickerIdx];
    const tickerEl = document.getElementById("trendingTicker");
    if (tickerEl && cur) {
      tickerEl.innerHTML = `<span class="trending-rank-num">${tickerIdx + 1}</span>
        <a data-nav="${escapeHtml(cur.keyword)}">${escapeHtml(cur.keyword)}</a>`;
    }
  }, 3200);

  function getLatestEditedDocTitle() {
    const docs = state?.docs || {};
    const allEdits = [];
    for (const [title, doc] of Object.entries(docs)) {
      const revs = Array.isArray(doc?.revisions) ? doc.revisions : [];
      if (revs.length > 0) {
        for (const r of revs) {
          allEdits.push({ title, ts: r.createdAt || doc.updatedAt || "" });
        }
      } else {
        allEdits.push({ title, ts: doc?.updatedAt || "" });
      }
    }
    allEdits.sort((a, b) => String(b.ts).localeCompare(String(a.ts)));
    if (allEdits.length > 0) return allEdits[0].title;
    const keys = Object.keys(docs);
    return keys.length > 0 ? keys[0] : null;
  }

  function renderEmptyWikiWelcomeView() {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    cleanupChromeEditable();
    applySiteChrome();
    renderSidebar();

    const main = document.getElementById("mainCard");
    if (main) {
      main.dataset.mgridDeleted = "";
      main.dataset.logoFrameDeleted = "";
      main.dataset.trackCardDeleted = "";
    }
    const siteName = state.siteName || "Badawiki";
    document.title = siteName;
    main.innerHTML = `
      <div class="empty-welcome-box">
        <h1 style="margin:0 0 8px;font-size:24px;">Welcome to ${escapeHtml(siteName)}</h1>
        <p style="color:var(--text-muted);margin:0 0 18px;">No documents exist in the database yet. Create your first wiki page below.</p>
        <div class="empty-welcome-controls">
          <input class="form-input" id="firstDocTitleInput" placeholder="Enter document title (e.g. IVE, aespa, My Group)" style="flex:1;min-width:210px;" />
          <select class="form-input" id="firstDocTemplateSelect" style="width:165px;">
            <option value="team">Idol Group Template</option>
            <option value="idol">Solo Member Template</option>
            <option value="blank">Blank Document</option>
          </select>
        </div>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn-primary" id="startFirstDocBtn">✨ Create First Page</button>
          <button type="button" class="btn-secondary" id="seedSampleDocsBtn">Load Sample Documents</button>
        </div>
      </div>
    `;
    document.getElementById("startFirstDocBtn").onclick = () => {
      const title = document.getElementById("firstDocTitleInput").value.trim();
      if (!title) {
        document.getElementById("firstDocTitleInput").focus();
        return;
      }
      const tpl = document.getElementById("firstDocTemplateSelect").value;
      const tplQuery = tpl === "blank" ? "" : `&template=${encodeURIComponent(tpl)}`;
      requireAdminAuth(() => navigateTo(`#/w/${encodeURIComponent(title)}?view=edit${tplQuery}`));
    };
    document.getElementById("firstDocTitleInput").onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        document.getElementById("startFirstDocBtn").click();
      }
    };
    document.getElementById("seedSampleDocsBtn").onclick = () => {
      requireAdminAuth(async () => {
        try {
          const init = createInitialState();
          if (rtdb) await seedRtdbFromInitial(init);
          state.siteName = init.siteName;
          state.trendingTitle = init.trendingTitle;
          state.recentTitle = init.recentTitle;
          state.customFooterHtml = init.customFooterHtml || "";
          state.trending = init.trending;
          state.discussions = init.discussions;
          state.docs = init.docs;
          saveState();
          renderSidebar();
          route();
          showToast("Saved!");
        } catch (err) {
          openModal("Load Failed", `An error occurred while uploading sample documents.<br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`);
        }
      });
    };
  }

  /* ---------------- View Renderers ---------------- */
  function extractNavPayloadFromRaw(rawContent) {
    const m = String(rawContent || "").match(/\{\{\{#!idol_nav\n([\s\S]*?)\n\}\}\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[1]);
    } catch (_) {
      return null;
    }
  }

  function renderDocHeader(title, activeView, doc, opts = {}) {
    const isProtected = doc && doc.acl === "protected";
    const stars = doc ? doc.stars : 0;
    const starText = stars >= 1000 ? (stars / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(stars);
    const openDiscuss = hasOpenDiscussion(title);
    const updatedText = doc ? doc.updatedAt : "New Page";
    const logoUrl = opts.logoUrl || "";
    const titleColorStyle = doc && doc.titleColor ? ` style="color:${escapeHtml(doc.titleColor)};"` : "";

    return `
      <div class="doc-header">
        <div class="doc-title-area">
          <div class="doc-title-row">
            ${logoUrl ? `<img class="team-logo-img doc-title-logo" id="docTitleLogoImg" src="${escapeHtml(logoUrl)}" alt="${escapeHtml(title)} Logo" />` : ""}
            <h1 id="editableDocTitle"${titleColorStyle}>${escapeHtml(title)}</h1>
          </div>
          <div class="doc-meta-time">${doc ? `Last edited: ${escapeHtml(updatedText)}` : "This page has not been created yet."}</div>
        </div>
        <div class="doc-actions">
          <button class="doc-act-btn ${doc && doc.starredByUser ? "star-active" : ""}" id="starDocBtn" title="Star">
            <span class="star-badge">${starText}</span>
            ${doc && doc.starredByUser ? "★" : "☆"}
          </button>
          <button class="doc-act-btn ${activeView === "edit" || activeView === "source" ? "active-tab" : ""}" id="editDocBtn" title="Click to edit the entire page inline">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>
            ${isProtected ? "Edit 🔒" : activeView === "edit" ? "Editing" : "Edit"}
          </button>
          <button class="doc-act-btn ${activeView === "discuss" ? "active-tab" : ""} ${openDiscuss ? "has-discussion" : ""}" id="discussDocBtn">
            Discuss
          </button>
          <button class="doc-act-btn ${activeView === "history" || activeView === "diff" ? "active-tab" : ""}" id="historyDocBtn">
            History
          </button>
          <div class="nav-dropdown-wrap">
            <button class="doc-act-btn" id="moreDocMenuBtn" title="More">⋮</button>
            <div class="dropdown-menu right" id="docMoreDropdown">
              <button class="dropdown-item" id="actNewTeamBtn">✨ Create New Idol Group</button>
              <button class="dropdown-item" id="actSourceEditBtn">Source Editor</button>
              <button class="dropdown-item" id="actBacklinksBtn">Backlinks</button>
              <button class="dropdown-item" id="actRawBtn">View Raw Source</button>
              <button class="dropdown-item" id="actAclBtn">ACL Protection (${isProtected ? "Protected" : "Public"})</button>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  function renderDocView(title, query) {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    applySiteChrome();
    renderSidebar();

    const main = document.getElementById("mainCard");
    if (main) {
      main.dataset.mgridDeleted = "";
      main.dataset.logoFrameDeleted = "";
      main.dataset.trackCardDeleted = "";
    }
    const doc = state.docs[title];
    const fromRedirect = query.get("from");
    const revParam = query.get("rev");
    const siteName = state.siteName || "Badawiki";

    if (!doc) {
      currentFootnotesMap = {};
      document.title = `${title} - ${siteName}`;
      main.innerHTML = `
        ${renderDocHeader(title, "view", null)}
        <div style="border:1px solid var(--border-main);padding:24px;border-radius:4px;background:var(--bg-subtle);text-align:center;">
          <h2 style="margin-top:0;">Document Not Found</h2>
          <p style="color:var(--text-muted);">'<strong>${escapeHtml(title)}</strong>' does not exist yet. Start writing using an idol group, solo member, or blank template.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px;">
            <button class="btn-primary" id="createNewTeamDocBtn">Create Idol Group Page</button>
            <button class="btn-secondary" id="createNewIdolDocBtn">Create Solo Member Page</button>
            <button class="btn-secondary" id="createNewDocBtn">Create Blank Page</button>
            <button class="btn-secondary" id="searchFullTextBtn">Search for '${escapeHtml(title)}'</button>
          </div>
        </div>
      `;
      bindDocHeaderEvents(title, null);
      document.getElementById("createNewTeamDocBtn").onclick = () => requireAdminAuth(() => navigateTo(`#/w/${encodeURIComponent(title)}?view=edit&template=team`));
      document.getElementById("createNewIdolDocBtn").onclick = () => requireAdminAuth(() => navigateTo(`#/w/${encodeURIComponent(title)}?view=edit&template=idol`));
      document.getElementById("createNewDocBtn").onclick = () => requireAdminAuth(() => navigateTo(`#/w/${encodeURIComponent(title)}?view=edit`));
      document.getElementById("searchFullTextBtn").onclick = () => navigateTo(`#/Search?q=${encodeURIComponent(title)}`);
      return;
    }

    const targetRev = revParam ? doc.revisions.find((r) => String(r.rev) === revParam) || getLatestRev(doc) : getLatestRev(doc);
    const content = targetRev.content;
    const cats = extractCategories(content);
    const parsed = parseWikiDocument(content, title);
    const navPayload = extractNavPayloadFromRaw(content);
    const headerLogoUrl = (parsed.infoboxPayload && parsed.infoboxPayload.logoUrl) || (navPayload && navPayload.logoUrl) || "";
    document.title = `${title} - ${siteName}`;

    currentFootnotesMap = {};
    parsed.footnotes.forEach((fn) => {
      currentFootnotesMap[fn.num] = fn.html;
    });

    const catHtml = cats.length > 0
      ? `<div class="category-bar">
          <div class="category-links">
            <span style="font-weight:700;color:var(--text-muted);">Categories:</span>
            ${cats.slice(0, 6).map((c, idx) => `${idx > 0 ? '<span class="cat-sep">|</span>' : ""}<a data-special-cat="${escapeHtml(c)}">${escapeHtml(c)}</a>`).join("")}
            ${cats.length > 6 ? `<span id="extraCats" style="display:none;">${cats.slice(6).map((c) => `<span class="cat-sep">|</span> <a data-special-cat="${escapeHtml(c)}">${escapeHtml(c)}</a>`).join(" ")}</span>` : ""}
          </div>
          ${cats.length > 6 ? `<button class="cat-more-btn" id="toggleCatsBtn">More</button>` : ""}
        </div>`
      : "";

    const tocHtml = parsed.toc.length > 0
      ? `<div class="toc-box">
          <div class="toc-header" id="tocToggleBtn"><span>Table of Contents</span><span>⌄</span></div>
          <ul class="toc-list" id="tocList">
            ${parsed.toc.map((t) => `<li class="toc-item toc-lvl-${Math.min(t.level, 3)}"><a href="#${escapeHtml(t.slug)}" data-scroll-to="${escapeHtml(t.slug)}">${escapeHtml(t.numLabel)}</a> ${applyColorMarkup(escapeHtml(t.title))}</li>`).join("")}
          </ul>
        </div>`
      : "";

    const infoboxHtml = parsed.infoboxHtml || "";

    const splitSection = (parsed.toc.length > 0 || infoboxHtml)
      ? `<div class="article-top-split">
          ${tocHtml}
          ${infoboxHtml}
        </div>`
      : "";

    const footnotesHtml = parsed.footnotes.length > 0
      ? `<div class="footnotes-section" id="docFootnotesSection">
          <ul class="footnotes-list">
            ${parsed.footnotes.map((fn) => `
              <li class="footnote-list-item" id="fn-item-${escapeHtml(fn.num)}">
                <a class="footnote-back-num" data-fn-back="${escapeHtml(fn.num)}" title="Jump back to reference">[${escapeHtml(fn.num)}]</a>
                <span class="footnote-item-text">${fn.html || `<span style="color:var(--text-muted);">(No footnote description)</span>`}</span>
              </li>
            `).join("")}
          </ul>
        </div>`
      : "";

    main.innerHTML = `
      ${renderDocHeader(title, "view", doc, { logoUrl: headerLogoUrl })}
      ${fromRedirect ? `<div class="redirect-banner">Redirected from <strong>${escapeHtml(fromRedirect)}</strong>. (<a data-nav-raw-redir="${escapeHtml(fromRedirect)}">Edit redirect</a>)</div>` : ""}
      ${revParam ? `<div class="redirect-banner">Viewing past revision <strong>r${targetRev.rev}</strong> (${targetRev.createdAt}). <a data-nav="${escapeHtml(title)}">View latest revision</a></div>` : ""}
      ${catHtml}
      ${parsed.topHtml}
      ${splitSection}
      ${parsed.bodyHtml}
      ${footnotesHtml}
      <footer class="doc-footer">
        ${state.customFooterHtml || `This content is available under <strong>CC BY-NC-SA 2.0</strong> unless otherwise noted.<br>Copyright belongs to each contributor. · <em>${escapeHtml(siteName)}</em>`}
      </footer>
    `;

    bindDocHeaderEvents(title, doc);
    const toggleCats = document.getElementById("toggleCatsBtn");
    if (toggleCats) {
      toggleCats.onclick = () => {
        const ex = document.getElementById("extraCats");
        const open = ex.style.display === "inline";
        ex.style.display = open ? "none" : "inline";
        toggleCats.textContent = open ? "More" : "Less";
      };
    }
    const tocBtn = document.getElementById("tocToggleBtn");
    if (tocBtn) {
      tocBtn.onclick = () => document.getElementById("tocList").classList.toggle("collapsed");
    }
  }

  /* ---------------- Full-Page Inline Edit Mode ---------------- */
  function renderFullPageEditView(title, query) {
    isPageEditMode = true;
    document.body.classList.add("is-page-editing");
    applySiteChrome();
    renderSidebar();

    // Make navbar & sidebar titles editable too
    const brandTitleEl = document.getElementById("brandTitleText");
    if (brandTitleEl) brandTitleEl.setAttribute("contenteditable", "true");
    const sideTrendEl = document.getElementById("sideTrendingTitle");
    if (sideTrendEl) sideTrendEl.setAttribute("contenteditable", "true");
    const sideRecEl = document.getElementById("sideRecentTitle");
    if (sideRecEl) sideRecEl.setAttribute("contenteditable", "true");

    const main = document.getElementById("mainCard");
    if (main) {
      main.dataset.mgridDeleted = "";
      main.dataset.logoFrameDeleted = "";
      main.dataset.trackCardDeleted = "";
    }
    const doc = state.docs[title];
    const tplParam = query.get("template");
    const secParam = query.get("section");
    const rawContent = doc
      ? getLatestRev(doc).content
      : tplParam === "team"
        ? createIdolTeamTemplate(title)
        : tplParam === "idol"
          ? createIdolTemplate(title)
          : `[[Category:K-Pop Group]]\n== Overview ==\nWrite an introduction about '''${title}'''.\n\n== Activities ==\nDescribe activities here.\n\n== Trivia ==\nAdd trivia here.`;

    const cats = extractCategories(rawContent);
    const parsed = parseWikiDocument(rawContent, title);
    const navPayloadInit = extractNavPayloadFromRaw(rawContent);
    pendingEditNavLogoUrl = (navPayloadInit && navPayloadInit.logoUrl) || "";
    pendingEditInfoboxLogoUrl = (parsed.infoboxPayload && parsed.infoboxPayload.logoUrl) || "";
    pendingEditImageUrl = parsed.infoboxPayload ? (parsed.infoboxPayload.imageUrl || "") : "";
    pendingEditPhotoMeta = parsed.infoboxPayload ? {
      groupLabel: parsed.infoboxPayload.groupLabel || (parsed.infoboxPayload.isTeam ? "GIRL GROUP" : "K-POP"),
      photoTitle: parsed.infoboxPayload.photoTitle || parsed.infoboxPayload.name || title,
      engName: parsed.infoboxPayload.engName || "",
      isTeam: Boolean(parsed.infoboxPayload.isTeam),
      imagePosition: parsed.infoboxPayload.imagePosition || "center",
      lastSyncedHeaderName: parsed.infoboxPayload.name || title
    } : null;
    const siteName = state.siteName || "Badawiki";
    document.title = `${title} (Editing) - ${siteName}`;

    const catEditorHtml = `
      <div class="category-bar" id="editableCategoryBar">
        <div class="category-links" id="editableCatList">
          <span style="font-weight:700;color:var(--text-muted);">Categories:</span>
          ${cats.map((c) => `
            <span class="edit-cat-chip">
              <span class="edit-cat-text" contenteditable="true">${escapeHtml(c)}</span>
              <button type="button" class="edit-chip-remove" title="Delete category">×</button>
            </span>
          `).join("")}
          <button type="button" class="edit-inline-add-btn" id="addCatChipBtn">+ Add Category</button>
        </div>
      </div>
    `;

    const tocHtml = `
      <div class="toc-box" id="editableTocBox">
        <div class="toc-header"><span>Table of Contents (Drag to Reorder · Add / Remove)</span></div>
        <ul class="toc-list" id="editableTocList"></ul>
        <button type="button" class="edit-inline-add-btn" id="addTocSectionBtn" style="margin-top:8px;width:100%;">+ Add Section</button>
      </div>
    `;

    const infoboxHtml = parsed.infoboxHtml || "";

    const editFootnotesHtml = `
      <div class="footnotes-section" id="editableFootnotesSection">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
          <span style="font-size:12.5px;font-weight:700;color:var(--text-muted);">Footnotes (Bottom of Page · Not listed in TOC) — Tip: type {text or clause}[1] while editing</span>
          <button type="button" class="edit-inline-add-btn" id="addFootnoteRowBtn">+ Add Footnote Row</button>
        </div>
        <div id="editableFootnotesList">
          ${parsed.footnotes.map((fn) => `
            <div class="footnote-edit-row" data-fn-num="${escapeHtml(fn.num)}">
              <span class="footnote-edit-num">[${escapeHtml(fn.num)}]</span>
              <span class="footnote-edit-body" contenteditable="true" data-placeholder="Enter footnote text...">${escapeHtml(fn.body || "")}</span>
              <button type="button" class="edit-chip-remove fn-row-remove" title="Delete footnote">×</button>
            </div>
          `).join("")}
        </div>
      </div>
    `;

    main.innerHTML = `
      <div class="full-edit-banner">
        <div class="full-edit-banner-top">
          <div class="full-edit-badge">✏️ Full-Page Edit Mode — Edit titles, colors, TOC order, logos, footnotes, member cards, and body directly</div>
          <div class="full-edit-controls">
            <button type="button" class="btn-xs" id="addSectionBtn">+ Section</button>
            <button type="button" class="btn-xs" id="addFootnoteBtn">+ Footnote</button>
            <button type="button" class="btn-xs" id="addMemberGridBtn">+ Member Grid</button>
            <button type="button" class="btn-xs" id="addLogoFrameBtn">+ Logo Frame</button>
            <button type="button" class="btn-xs" id="addYouTubeTrackBtn">+ YouTube Track</button>
            <button type="button" class="btn-xs" id="addImageFrameBtn">+ Image Frame</button>
            ${!infoboxHtml ? `<button type="button" class="btn-xs" id="addInfoboxBtn">+ Idol Infobox</button>` : ""}
            <button type="button" class="btn-xs" id="newIdolPromptBtn">✨ New Idol Group</button>
            <button type="button" class="btn-xs" id="switchToSourceBtn">📝 Source Editor</button>
            <button type="button" class="btn-xs" id="fullCancelBtn">Cancel</button>
            <button type="button" class="btn-xs primary" id="fullSaveBtn">💾 Save All</button>
          </div>
        </div>
        <div class="full-edit-banner-bottom">
          <input class="form-input" id="fullEditSummaryInput" type="text" placeholder="Enter edit summary (e.g. Updated profile, member cards, and footnotes)" style="flex:1;min-width:220px;padding:5px 10px;" />
        </div>
        <div class="full-edit-color-bar">
          <div class="color-tool-group" title="Highlight text first, then apply a text color">
            <span>Text Color:</span>
            <input type="color" class="color-tool-input" id="selTextColorInput" value="#d94862" />
            <button type="button" class="btn-xs" id="applySelTextColorBtn">Apply</button>
            <button type="button" class="btn-xs" id="clearSelTextColorBtn">Reset</button>
          </div>
          <div class="color-tool-group" title="Change global body text color across the wiki">
            <span>Global Text:</span>
            <input type="color" class="color-tool-input" id="globalTextColorInput" value="${escapeHtml(state.customTextColor || "#212529")}" />
            <button type="button" class="btn-xs" id="resetGlobalTextColorBtn">Default</button>
          </div>
          <div class="color-tool-group" title="Change global link and section number color">
            <span>Link / Accent:</span>
            <input type="color" class="color-tool-input" id="globalLinkColorInput" value="${escapeHtml(state.customLinkColor || "#0275d8")}" />
            <button type="button" class="btn-xs" id="resetGlobalLinkColorBtn">Default</button>
          </div>
        </div>
      </div>

      ${renderDocHeader(title, "edit", doc, { logoUrl: pendingEditInfoboxLogoUrl || pendingEditNavLogoUrl })}
      ${doc && doc.acl === "protected" ? `<div class="redirect-banner">This document is <strong>ACL Protected</strong>. (Disable ACL protection in the ⋮ menu before saving, or submit an edit request on Discuss.)</div>` : ""}
      ${catEditorHtml}
      <div id="editableTopArea">${parsed.topHtml}</div>
      <div class="article-top-split" id="editableSplitArea">
        ${tocHtml}
        ${infoboxHtml}
      </div>
      <div id="editableBodyArea">${parsed.bodyHtml}</div>
      ${editFootnotesHtml}
      <footer class="doc-footer" id="editableFooter" contenteditable="true">
        ${state.customFooterHtml || `This content is available under <strong>CC BY-NC-SA 2.0</strong> unless otherwise noted.<br>Copyright belongs to each contributor. · <em>${escapeHtml(siteName)}</em>`}
      </footer>
      <input type="file" id="infoboxPhotoFileInput" accept="image/*" style="display:none;" />
      <input type="file" id="teamLogoFileInput" accept="image/*" style="display:none;" />
      <input type="file" id="memberGridPhotoInput" accept="image/*" style="display:none;" />
      <input type="file" id="logoShowcaseFileInput" accept="image/*" style="display:none;" />
      <input type="file" id="imageFrameFileInput" accept="image/*" style="display:none;" />
    `;

    bindDocHeaderEvents(title, doc);
    activateInlineEditors(main);
    bindEditColorControls();
    bindFootnoteEditControls(main);

    if (secParam) {
      const targetHeading = [...main.querySelectorAll(".wiki-sec-title-text")].find((el) => el.textContent.trim() === secParam);
      if (targetHeading) {
        targetHeading.scrollIntoView({ behavior: "smooth", block: "center" });
        targetHeading.focus();
      }
    }

    document.getElementById("addCatChipBtn").onclick = () => {
      const chip = document.createElement("span");
      chip.className = "edit-cat-chip";
      chip.innerHTML = `<span class="edit-cat-text" contenteditable="true">New Category</span><button type="button" class="edit-chip-remove" title="Delete category">×</button>`;
      document.getElementById("editableCatList").insertBefore(chip, document.getElementById("addCatChipBtn"));
      const txtEl = chip.querySelector(".edit-cat-text");
      txtEl.focus();
      bindRemoveButtons(chip);
    };

    const addNewSection = (focusInToc = false) => {
      const bodyArea = document.getElementById("editableBodyArea");
      const secCount = bodyArea.querySelectorAll(":scope > .wiki-section-block").length + 1;
      const uid = "sec_uid_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5);
      const newId = "secbody_new_" + Date.now();
      const secEl = document.createElement("section");
      secEl.className = "wiki-section-block";
      secEl.dataset.secLevel = "2";
      secEl.dataset.secUid = uid;
      secEl.innerHTML = `
        <div class="wiki-heading wiki-h2">
          <span class="wiki-heading-left"><span class="sec-chevron">⌄</span> <span class="wiki-sec-num">${secCount}.</span> <span class="wiki-sec-title-text" contenteditable="true">New Section</span></span>
          <span style="display:inline-flex;gap:6px;align-items:center;">
            <button type="button" class="sec-remove-btn">Delete Section</button>
          </span>
        </div>
        <div class="wiki-sec-body" id="${newId}" contenteditable="true"><p style="margin:6px 0 10px;">Enter content for this section here.</p></div>
      `;
      bodyArea.appendChild(secEl);
      bindRemoveButtons(secEl);
      bindSectionTitleSync(secEl);
      rebuildEditableToc(main);
      if (focusInToc) {
        const tocTitleEl = main.querySelector(`#editableTocList [data-sec-uid="${uid}"] .toc-edit-title`);
        if (tocTitleEl) tocTitleEl.focus();
      } else {
        secEl.querySelector(".wiki-sec-title-text")?.focus();
      }
    };

    document.getElementById("addSectionBtn").onclick = () => addNewSection(false);
    document.getElementById("addTocSectionBtn").onclick = () => addNewSection(true);

    const addGridBtn = document.getElementById("addMemberGridBtn");
    if (addGridBtn) {
      addGridBtn.onclick = () => {
        const bodyArea = document.getElementById("editableBodyArea");
        if (!bodyArea) return;
        const defaultAccent = document.getElementById("infoboxAccentColorInput")?.value || "#1d76bf";
        const gridPayload = {
          title,
          accent: defaultAccent,
          textColor: "#ffffff",
          members: [
            { name: "Member 1", birth: "2007. 07. 06. (Age 19)", flags: "KR | US", photoUrl: "" },
            { name: "Member 2", birth: "September 4, 2007 (Age 19)", flags: "AU", photoUrl: "" },
            { name: "Member 3", birth: "November 9, 2010 (Age 16)", flags: "KR", photoUrl: "" }
          ]
        };
        const wrap = document.createElement("div");
        wrap.className = "custom-block-wrap";
        wrap.dataset.customToken = "member_grid";
        wrap.innerHTML = renderMemberGrid(gridPayload, state.docs);

        const sections = [...bodyArea.querySelectorAll(":scope > .wiki-section-block")];
        const memberSec = sections.find((s) => /member|멤버/i.test(s.querySelector(".wiki-sec-title-text")?.textContent || ""));
        const targetContainer = memberSec ? memberSec.querySelector(".wiki-sec-body") : (sections[0]?.querySelector(".wiki-sec-body") || bodyArea);
        if (targetContainer) {
          const mainCard = document.getElementById("mainCard");
          if (mainCard) mainCard.dataset.mgridDeleted = "";
          targetContainer.prepend(wrap);
          const gridBox = wrap.querySelector(".member-grid-box");
          if (gridBox) activateMemberGridEditor(gridBox, main);
          wrap.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      };
    }

    const resolveInsertTargetContainer = (preferredRe) => {
      const bodyArea = document.getElementById("editableBodyArea");
      if (!bodyArea) return null;
      const sel = window.getSelection();
      const anchor = sel && sel.rangeCount > 0 ? sel.anchorNode : null;
      const activeEl = anchor ? (anchor.nodeType === 1 ? anchor : anchor.parentElement) : null;
      const activeSecBody = activeEl ? activeEl.closest("#editableBodyArea .wiki-sec-body") : null;
      if (activeSecBody) return activeSecBody;
      if (lastEditableRange) {
        const lNode = lastEditableRange.commonAncestorContainer;
        const lEl = lNode.nodeType === 1 ? lNode : lNode.parentElement;
        const lastSecBody = lEl ? lEl.closest("#editableBodyArea .wiki-sec-body") : null;
        if (lastSecBody) return lastSecBody;
      }
      const sections = [...bodyArea.querySelectorAll(":scope > .wiki-section-block")];
      if (preferredRe) {
        const matched = sections.find((s) => preferredRe.test(s.querySelector(".wiki-sec-title-text")?.textContent || ""));
        if (matched) return matched.querySelector(".wiki-sec-body");
      }
      return sections[0]?.querySelector(".wiki-sec-body") || bodyArea;
    };

    const addLogoBtn = document.getElementById("addLogoFrameBtn");
    if (addLogoBtn) {
      addLogoBtn.onclick = () => {
        const defaultAccent = document.getElementById("infoboxAccentColorInput")?.value || "#1d76bf";
        const logoPayload = {
          accent: defaultAccent,
          textColor: "#ffffff",
          showTop: true,
          showPast: true,
          topItems: [
            { imageUrl: "", caption: "logo" },
            { imageUrl: "", caption: "symbol" }
          ],
          pastTitle: `${title} past logos`,
          pastExpanded: false,
          pastItems: [
            { imageUrl: "", label: "" },
            { imageUrl: "", label: "" },
            { imageUrl: "", label: "" },
            { imageUrl: "", label: "" }
          ]
        };
        const wrap = document.createElement("div");
        wrap.className = "custom-block-wrap";
        wrap.dataset.customToken = "logo_showcase";
        wrap.innerHTML = renderLogoShowcase(logoPayload, state.docs);
        const targetContainer = resolveInsertTargetContainer(/logo|로고|concept|symbol/i);
        if (targetContainer) {
          const mainCard = document.getElementById("mainCard");
          if (mainCard) mainCard.dataset.logoFrameDeleted = "";
          targetContainer.appendChild(wrap);
          const box = wrap.querySelector(".logo-showcase-box");
          if (box) activateLogoShowcaseEditor(box, main);
          wrap.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      };
    }

    const addYtBtn = document.getElementById("addYouTubeTrackBtn");
    if (addYtBtn) {
      addYtBtn.onclick = () => {
        const trackPayload = {
          accent: "#8ecae6",
          textColor: "#ffffff",
          youtubeUrl: "",
          title: "New Track",
          trackNo: "01",
          duration: "2' 45\"",
          description: "Enter a description for this track or music video.",
          lyrics: "Enter lyrics here..."
        };
        const wrap = document.createElement("div");
        wrap.className = "custom-block-wrap";
        wrap.dataset.customToken = "track_card";
        wrap.innerHTML = renderTrackCard(trackPayload, state.docs);
        const targetContainer = resolveInsertTargetContainer(/discography|track|song|음반|music|activities/i);
        if (targetContainer) {
          const mainCard = document.getElementById("mainCard");
          if (mainCard) mainCard.dataset.trackCardDeleted = "";
          targetContainer.appendChild(wrap);
          const box = wrap.querySelector(".track-card-box");
          if (box) activateTrackCardEditor(box, main);
          wrap.scrollIntoView({ behavior: "smooth", block: "center" });
          box?.querySelector(".track-card-yt-input")?.focus();
        }
      };
    }

    const addImgFrameBtn = document.getElementById("addImageFrameBtn");
    if (addImgFrameBtn) {
      addImgFrameBtn.onclick = () => {
        const imagePayload = {
          imageUrl: "",
          sizeMode: "original",
          showCaption: false,
          caption: "Image Caption",
          accent: "#8ecae6",
          textColor: "#ffffff"
        };
        const wrap = document.createElement("div");
        wrap.className = "custom-block-wrap";
        wrap.dataset.customToken = "image_frame";
        wrap.innerHTML = renderImageFrame(imagePayload, state.docs);
        const targetContainer = resolveInsertTargetContainer(/discography|album|contents|gallery|track|image|photo|media|음반/i);
        if (targetContainer) {
          targetContainer.appendChild(wrap);
          const box = wrap.querySelector(".image-frame-box");
          if (box) activateImageFrameEditor(box, main);
          wrap.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      };
    }

    const addInfoBtn = document.getElementById("addInfoboxBtn");
    if (addInfoBtn) {
      addInfoBtn.onclick = () => {
        const tplParsed = parseWikiDocument(createIdolTeamTemplate(title), title);
        pendingEditImageUrl = "";
        pendingEditInfoboxLogoUrl = "";
        pendingEditPhotoMeta = null;
        const splitArea = document.getElementById("editableSplitArea");
        splitArea.insertAdjacentHTML("beforeend", tplParsed.infoboxHtml || renderIdolInfobox(tplParsed.infoboxPayload, state.docs));
        addInfoBtn.remove();
        activateInlineEditors(main);
      };
    }

    document.getElementById("newIdolPromptBtn").onclick = () => openNewIdolModal();

    document.getElementById("switchToSourceBtn").onclick = () => {
      isPageEditMode = false;
      document.body.classList.remove("is-page-editing");
      cleanupChromeEditable();
      navigateTo(`#/w/${encodeURIComponent(title)}?view=source`);
    };

    document.getElementById("fullCancelBtn").onclick = () => {
      isPageEditMode = false;
      document.body.classList.remove("is-page-editing");
      cleanupChromeEditable();
      applySiteColors();
      openDoc(title, { ignoreRedirect: true });
    };

    document.getElementById("fullSaveBtn").onclick = () => saveFullPageEdits(title, doc);
  }

  function cleanupChromeEditable() {
    lastEditableRange = null;
    ["brandTitleText", "sideTrendingTitle", "sideRecentTitle"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.removeAttribute("contenteditable");
    });
  }

  function bindRemoveButtons(scopeEl) {
    scopeEl.querySelectorAll(".edit-chip-remove").forEach((btn) => {
      if (btn.classList.contains("fn-row-remove")) {
        btn.onclick = () => btn.closest(".footnote-edit-row")?.remove();
      } else if (btn.classList.contains("mgrid-card-del")) {
        btn.onclick = () => btn.closest(".member-grid-card")?.remove();
      } else {
        btn.onclick = () => btn.closest(".edit-cat-chip, .idol-member-chip")?.remove();
      }
    });
    scopeEl.querySelectorAll(".edit-row-remove").forEach((btn) => {
      btn.onclick = () => btn.closest("tr")?.remove();
    });
    scopeEl.querySelectorAll(".sec-remove-btn").forEach((btn) => {
      btn.onclick = () => {
        btn.closest(".wiki-section-block")?.remove();
        rebuildEditableToc(document.getElementById("mainCard"));
      };
    });
  }

  function getNextEditableFootnoteNum() {
    const nums = [];
    document.querySelectorAll("#editableFootnotesList .footnote-edit-row").forEach((r) => {
      const n = Number(r.dataset.fnNum);
      if (!Number.isNaN(n)) nums.push(n);
    });
    document.querySelectorAll('#mainCard sup.footnote-ref[data-fn-num]').forEach((s) => {
      const n = Number(s.dataset.fnNum);
      if (!Number.isNaN(n)) nums.push(n);
    });
    return nums.length ? Math.max(...nums) + 1 : 1;
  }

  function ensureEditableFootnoteRow(numKey, shouldFocus = false) {
    const list = document.getElementById("editableFootnotesList");
    if (!list) return null;
    const key = String(numKey);
    let row = [...list.querySelectorAll(".footnote-edit-row")].find((r) => r.dataset.fnNum === key);
    if (!row) {
      row = document.createElement("div");
      row.className = "footnote-edit-row";
      row.dataset.fnNum = key;
      row.innerHTML = `
        <span class="footnote-edit-num">[${escapeHtml(key)}]</span>
        <span class="footnote-edit-body" contenteditable="true" data-placeholder="Enter footnote text..."></span>
        <button type="button" class="edit-chip-remove fn-row-remove" title="Delete footnote">×</button>
      `;
      const existingRows = [...list.querySelectorAll(".footnote-edit-row")];
      const nextSibling = existingRows.find((r) => Number(r.dataset.fnNum) > Number(key));
      if (nextSibling) list.insertBefore(row, nextSibling);
      else list.appendChild(row);
      bindRemoveButtons(row);
    }
    if (shouldFocus) {
      row.scrollIntoView({ behavior: "smooth", block: "center" });
      const bodyEl = row.querySelector(".footnote-edit-body");
      if (bodyEl) bodyEl.focus();
    }
    return row;
  }

  function convertCurlyFootnotesInTextNodes(rootEl, keepCaret = true) {
    if (!rootEl || rootEl.closest("#editableFootnotesSection")) return false;
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null);
    const matches = [];
    let node;
    while ((node = walker.nextNode())) {
      const parentEl = node.parentElement;
      if (!parentEl || parentEl.closest("sup.footnote-ref") || parentEl.closest("#editableFootnotesSection")) continue;
      if (/\{[^{}]+\}\[\d+\]/.test(node.nodeValue || "")) {
        matches.push(node);
      }
    }
    if (!matches.length) return false;

    const sel = window.getSelection();
    const anchorNode = sel && sel.rangeCount ? sel.anchorNode : null;
    let lastInsertedAfter = null;

    matches.forEach((textNode) => {
      const text = textNode.nodeValue || "";
      const re = /\{([^{}]+)\}\[(\d+)\]/g;
      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      let m;
      let nodeLastAfter = null;
      const hadCaret = keepCaret && anchorNode === textNode;

      while ((m = re.exec(text)) !== null) {
        const before = text.slice(lastIdx, m.index);
        if (before) frag.appendChild(document.createTextNode(before));
        frag.appendChild(document.createTextNode(m[1]));

        const num = m[2];
        const sup = document.createElement("sup");
        sup.className = "footnote-ref";
        sup.dataset.fnNum = num;
        sup.textContent = `[${num}]`;
        frag.appendChild(sup);
        ensureEditableFootnoteRow(num, false);

        lastIdx = m.index + m[0].length;
        nodeLastAfter = sup;
      }

      const tail = text.slice(lastIdx);
      const tailNode = document.createTextNode(tail || (hadCaret ? "\u200B" : ""));
      if (tail || hadCaret) frag.appendChild(tailNode);

      const parent = textNode.parentNode;
      if (parent) {
        parent.replaceChild(frag, textNode);
        if (hadCaret && nodeLastAfter) {
          lastInsertedAfter = tailNode.parentNode ? tailNode : nodeLastAfter;
        }
      }
    });

    if (keepCaret && lastInsertedAfter && sel) {
      const range = document.createRange();
      if (lastInsertedAfter.nodeType === Node.TEXT_NODE) {
        const offset = lastInsertedAfter.nodeValue === "\u200B" ? 1 : 0;
        range.setStart(lastInsertedAfter, offset);
      } else {
        range.setStartAfter(lastInsertedAfter);
      }
      range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(range);
      lastEditableRange = range.cloneRange();
    }
    return true;
  }

  function convertBlockCurlyFootnotesFallback(rootEl) {
    if (!rootEl || rootEl.closest("#editableFootnotesSection")) return;
    convertCurlyFootnotesInTextNodes(rootEl, false);
    const re = /\{([^{}]+)\}\[(\d+)\]/g;
    if (!re.test(rootEl.textContent || "")) return;
    // Handle multi-node clauses such as {[[Link]] or '''bold'''}[1]
    const rawMarkup = [...rootEl.childNodes].map(inlineNodeToNamumark).join("");
    if (!/\{([^{}]+)\}\[(\d+)\]/.test(rawMarkup)) return;
    rootEl.innerHTML = rootEl.innerHTML.replace(/\{([^{}]+)\}\[(\d+)\]/g, (_, innerHtml, num) => {
      ensureEditableFootnoteRow(num, false);
      return `${innerHtml}<sup class="footnote-ref" data-fn-num="${escapeHtml(num)}">[${escapeHtml(num)}]</sup>`;
    });
  }

  function bindFootnoteEditControls(main) {
    const scope = main || document.getElementById("mainCard");
    if (!scope) return;

    const addRowBtn = document.getElementById("addFootnoteRowBtn");
    if (addRowBtn) {
      addRowBtn.onclick = () => {
        const nextNum = getNextEditableFootnoteNum();
        ensureEditableFootnoteRow(nextNum, true);
      };
    }

    const addFnBtn = document.getElementById("addFootnoteBtn");
    if (addFnBtn) {
      addFnBtn.onmousedown = (e) => e.preventDefault();
      addFnBtn.onclick = () => {
        const nextNum = getNextEditableFootnoteNum();
        const sel = window.getSelection();
        let range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
        if (range) {
          const anchorEl = range.commonAncestorContainer.nodeType === 1
            ? range.commonAncestorContainer
            : range.commonAncestorContainer.parentElement;
          if (!anchorEl || !anchorEl.closest('[contenteditable="true"]') || anchorEl.closest("#editableFootnotesSection")) {
            range = null;
          }
        }
        if (!range && lastEditableRange) {
          const lEl = lastEditableRange.commonAncestorContainer.nodeType === 1
            ? lastEditableRange.commonAncestorContainer
            : lastEditableRange.commonAncestorContainer.parentElement;
          if (lEl && lEl.closest('[contenteditable="true"]') && !lEl.closest("#editableFootnotesSection")) {
            range = lastEditableRange.cloneRange();
          }
        }
        const sup = document.createElement("sup");
        sup.className = "footnote-ref";
        sup.dataset.fnNum = String(nextNum);
        sup.textContent = `[${nextNum}]`;

        if (range) {
          range.collapse(false);
          range.insertNode(sup);
          range.setStartAfter(sup);
          range.collapse(true);
          if (sel) {
            sel.removeAllRanges();
            sel.addRange(range);
          }
          ensureEditableFootnoteRow(nextNum, true);
          showToast(`Footnote [${nextNum}] added — write details at the bottom`);
        } else {
          ensureEditableFootnoteRow(nextNum, true);
          showToast(`Footnote row [${nextNum}] created — use {text}[${nextNum}] anywhere to link it`);
        }
      };
    }

    if (scope.dataset.curlyFnBound !== "1") {
      scope.dataset.curlyFnBound = "1";
      scope.addEventListener("input", (e) => {
        if (!isPageEditMode) return;
        const ce = e.target.closest('[contenteditable="true"]');
        if (!ce || ce.closest("#editableFootnotesSection")) return;
        convertCurlyFootnotesInTextNodes(ce, true);
      });
      scope.addEventListener("focusout", (e) => {
        if (!isPageEditMode) return;
        const ce = e.target.closest('[contenteditable="true"]');
        if (!ce || ce.closest("#editableFootnotesSection")) return;
        convertBlockCurlyFootnotesFallback(ce);
      });
    }
    bindRemoveButtons(scope);
  }

  function bindEditColorControls() {
    const selInput = document.getElementById("selTextColorInput");
    const applyBtn = document.getElementById("applySelTextColorBtn");
    const clearBtn = document.getElementById("clearSelTextColorBtn");
    const globalTextInput = document.getElementById("globalTextColorInput");
    const resetGlobalTextBtn = document.getElementById("resetGlobalTextColorBtn");
    const globalLinkInput = document.getElementById("globalLinkColorInput");
    const resetGlobalLinkBtn = document.getElementById("resetGlobalLinkColorBtn");

    function restoreSelectionInEditable() {
      const sel = window.getSelection();
      if (!sel) return null;
      const anchor = sel.anchorNode;
      const activeEl = anchor ? (anchor.nodeType === 1 ? anchor : anchor.parentElement) : null;
      if (activeEl && activeEl.closest('[contenteditable="true"]') && !sel.isCollapsed) {
        return sel;
      }
      if (lastEditableRange) {
        const rangeNode = lastEditableRange.commonAncestorContainer;
        const rangeEl = rangeNode.nodeType === 1 ? rangeNode : rangeNode.parentElement;
        const ceHost = rangeEl ? rangeEl.closest('[contenteditable="true"]') : null;
        if (ceHost && document.activeElement !== ceHost) {
          ceHost.focus({ preventScroll: true });
        }
        sel.removeAllRanges();
        sel.addRange(lastEditableRange);
        return sel;
      }
      return null;
    }

    function applySelectionColor(hexColor) {
      const sel = restoreSelectionInEditable();
      if (!sel || sel.isCollapsed) {
        showToast("Select some text first to apply a color");
        return;
      }
      const range = sel.getRangeAt(0);
      const docTitleEl = document.getElementById("editableDocTitle");
      if (docTitleEl && docTitleEl.contains(range.commonAncestorContainer)) {
        docTitleEl.style.color = hexColor || "";
        return;
      }
      if (hexColor) {
        try { document.execCommand("styleWithCSS", false, true); } catch (_) {}
        document.execCommand("foreColor", false, hexColor);
      } else {
        const container = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
        if (container) {
          const ceRoot = container.closest('[contenteditable="true"]') || container;
          ceRoot.querySelectorAll("[style*='color'], font[color]").forEach((el) => {
            if (range.intersectsNode(el)) {
              el.style.color = "";
              if (el.tagName === "FONT") el.removeAttribute("color");
            }
          });
        }
      }
      if (sel.rangeCount > 0) {
        lastEditableRange = sel.getRangeAt(0).cloneRange();
      }
    }

    if (applyBtn && selInput) {
      applyBtn.onmousedown = (e) => e.preventDefault();
      applyBtn.onclick = () => applySelectionColor(selInput.value);
      selInput.oninput = () => {
        if (lastEditableRange) applySelectionColor(selInput.value);
      };
    }
    if (clearBtn) {
      clearBtn.onmousedown = (e) => e.preventDefault();
      clearBtn.onclick = () => applySelectionColor(null);
    }

    if (globalTextInput) {
      globalTextInput.oninput = (e) => {
        state.customTextColor = e.target.value;
        applySiteColors();
      };
    }
    if (resetGlobalTextBtn && globalTextInput) {
      resetGlobalTextBtn.onclick = () => {
        state.customTextColor = "";
        globalTextInput.value = "#212529";
        applySiteColors();
      };
    }
    if (globalLinkInput) {
      globalLinkInput.oninput = (e) => {
        state.customLinkColor = e.target.value;
        applySiteColors();
      };
    }
    if (resetGlobalLinkBtn && globalLinkInput) {
      resetGlobalLinkBtn.onclick = () => {
        state.customLinkColor = "";
        globalLinkInput.value = "#0275d8";
        applySiteColors();
      };
    }
  }

  function enableDragReorder(container, itemSelector, onReordered, isHorizontal = false) {
    if (!container || container.dataset.dragBound === "1") return;
    container.dataset.dragBound = "1";
    let draggedEl = null;
    let allowDrag = false;

    container.addEventListener("mousedown", (e) => {
      allowDrag = Boolean(e.target.closest(".drag-handle"));
    });

    container.addEventListener("dragstart", (e) => {
      const item = e.target.closest(itemSelector);
      if (!item || !allowDrag) {
        e.preventDefault();
        return;
      }
      draggedEl = item;
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", "");
      }
    });

    container.addEventListener("dragover", (e) => {
      if (!draggedEl) return;
      const target = e.target.closest(itemSelector);
      if (!target || target === draggedEl || target.parentNode !== container) return;
      e.preventDefault();
      container.querySelectorAll(".drag-over-target").forEach((el) => el.classList.remove("drag-over-target"));
      target.classList.add("drag-over-target");
      const rect = target.getBoundingClientRect();
      const before = isHorizontal
        ? e.clientX < rect.left + rect.width / 2
        : e.clientY < rect.top + rect.height / 2;
      if (before) {
        container.insertBefore(draggedEl, target);
      } else {
        container.insertBefore(draggedEl, target.nextSibling);
      }
    });

    const finishDrag = () => {
      container.querySelectorAll(".drag-over-target").forEach((el) => el.classList.remove("drag-over-target"));
      if (draggedEl) {
        draggedEl = null;
        allowDrag = false;
        if (typeof onReordered === "function") onReordered();
      }
    };

    container.addEventListener("drop", (e) => {
      if (draggedEl) e.preventDefault();
      finishDrag();
    });
    container.addEventListener("dragend", finishDrag);
  }

  function bindSectionTitleSync(sec) {
    const titleTxt = sec.querySelector(".wiki-sec-title-text");
    if (!titleTxt || titleTxt.dataset.syncBound === "1") return;
    titleTxt.dataset.syncBound = "1";
    titleTxt.addEventListener("input", () => {
      const uid = sec.dataset.secUid;
      const tocTitleEl = document.querySelector(`#editableTocList [data-sec-uid="${uid}"] .toc-edit-title`);
      if (tocTitleEl && tocTitleEl !== document.activeElement) {
        tocTitleEl.innerHTML = titleTxt.innerHTML;
      }
    });
  }

  function rebuildEditableToc(main) {
    const scope = main || document.getElementById("mainCard");
    if (!scope) return;
    const bodyArea = scope.querySelector("#editableBodyArea");
    const tocList = scope.querySelector("#editableTocList");
    if (!bodyArea || !tocList) return;

    const secs = [...bodyArea.querySelectorAll(":scope > .wiki-section-block")];
    const counters = [0, 0, 0, 0];
    const rowsHtml = [];

    secs.forEach((sec, idx) => {
      if (!sec.dataset.secUid) {
        sec.dataset.secUid = "sec_uid_" + idx + "_" + Math.random().toString(36).slice(2, 6);
      }
      const uid = sec.dataset.secUid;
      const rawLvl = Number(sec.dataset.secLevel || 2);
      const level = Math.max(1, Math.min(4, rawLvl - 1));
      const cIdx = Math.min(level - 1, 3);
      counters[cIdx]++;
      for (let k = cIdx + 1; k < 4; k++) counters[k] = 0;
      const numLabel = counters.slice(0, cIdx + 1).join(".") + ".";

      const numSpan = sec.querySelector(".wiki-sec-num");
      if (numSpan) numSpan.textContent = numLabel;
      const headingDiv = sec.querySelector(".wiki-heading");
      if (headingDiv) {
        headingDiv.classList.remove("wiki-h2", "wiki-h3", "wiki-h4");
        headingDiv.classList.add(level === 1 ? "wiki-h2" : level === 2 ? "wiki-h3" : "wiki-h4");
      }

      const titleEl = sec.querySelector(".wiki-sec-title-text");
      const titleHtml = titleEl ? titleEl.innerHTML : "Untitled";
      rowsHtml.push(`
        <li class="toc-edit-row toc-lvl-${Math.min(level, 3)}" draggable="true" data-sec-uid="${escapeHtml(uid)}">
          <span class="drag-handle" title="Drag to reorder section">⋮⋮</span>
          <button type="button" class="toc-lvl-btn" data-lvl-delta="-1" title="Promote heading">◀</button>
          <button type="button" class="toc-lvl-btn" data-lvl-delta="1" title="Demote heading">▶</button>
          <span class="toc-num-label">${escapeHtml(numLabel)}</span>
          <span class="toc-edit-title" contenteditable="true">${titleHtml}</span>
          <button type="button" class="edit-chip-remove toc-del-btn" title="Delete section">×</button>
        </li>
      `);
    });

    tocList.innerHTML = rowsHtml.join("") || `<li style="color:var(--text-muted);font-size:12.5px;padding:4px 0;">No sections yet. Click "+ Add Section" below.</li>`;

    tocList.querySelectorAll(".toc-edit-row").forEach((row) => {
      const uid = row.dataset.secUid;
      const targetSec = () => [...bodyArea.querySelectorAll(":scope > .wiki-section-block")].find((s) => s.dataset.secUid === uid);

      const editTitle = row.querySelector(".toc-edit-title");
      if (editTitle) {
        editTitle.addEventListener("input", () => {
          const sec = targetSec();
          const secTitle = sec?.querySelector(".wiki-sec-title-text");
          if (secTitle) secTitle.innerHTML = editTitle.innerHTML;
        });
        editTitle.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            editTitle.blur();
          }
        });
      }

      row.querySelectorAll(".toc-lvl-btn").forEach((btn) => {
        btn.onclick = () => {
          const sec = targetSec();
          if (!sec) return;
          const cur = Number(sec.dataset.secLevel || 2);
          const next = Math.max(2, Math.min(4, cur + Number(btn.dataset.lvlDelta)));
          sec.dataset.secLevel = String(next);
          rebuildEditableToc(scope);
        };
      });

      const delBtn = row.querySelector(".toc-del-btn");
      if (delBtn) {
        delBtn.onclick = () => {
          targetSec()?.remove();
          rebuildEditableToc(scope);
        };
      }
    });

    enableDragReorder(tocList, ".toc-edit-row", () => {
      const orderedUids = [...tocList.querySelectorAll(".toc-edit-row")].map((r) => r.dataset.secUid);
      const secMap = new Map();
      bodyArea.querySelectorAll(":scope > .wiki-section-block").forEach((s) => secMap.set(s.dataset.secUid, s));
      orderedUids.forEach((uid) => {
        const s = secMap.get(uid);
        if (s) bodyArea.appendChild(s);
      });
      rebuildEditableToc(scope);
    }, false);
  }

  function syncTeamLogosInEditView(main) {
    const scope = main || document.getElementById("mainCard");
    if (!scope) return;

    const navWrap = scope.querySelector(".idol-navbox-title-wrap");
    if (navWrap) {
      let img = navWrap.querySelector(".team-logo-img.nav-logo");
      if (pendingEditNavLogoUrl) {
        if (!img) {
          img = document.createElement("img");
          img.className = "team-logo-img nav-logo";
          img.alt = "Team Logo";
          navWrap.prepend(img);
        }
        img.src = pendingEditNavLogoUrl;
      } else if (img) {
        img.remove();
      }
      const clrNav = scope.querySelector("#clearNavLogoBtn");
      if (clrNav) clrNav.style.display = pendingEditNavLogoUrl ? "inline-block" : "none";
    }

    const infoWrap = scope.querySelector(".infobox-idol-name-wrap");
    if (infoWrap) {
      let img = infoWrap.querySelector(".team-logo-img.infobox-logo");
      if (pendingEditInfoboxLogoUrl) {
        if (!img) {
          img = document.createElement("img");
          img.className = "team-logo-img infobox-logo";
          img.alt = "Team Logo";
          infoWrap.prepend(img);
        }
        img.src = pendingEditInfoboxLogoUrl;
      } else if (img) {
        img.remove();
      }
      const clrInfo = scope.querySelector("#clearInfoboxLogoBtn");
      if (clrInfo) clrInfo.style.display = pendingEditInfoboxLogoUrl ? "inline-block" : "none";
    }

    const titleRow = scope.querySelector(".doc-title-row");
    if (titleRow) {
      const effectiveLogo = pendingEditInfoboxLogoUrl || pendingEditNavLogoUrl;
      let img = titleRow.querySelector(".team-logo-img.doc-title-logo");
      if (effectiveLogo) {
        if (!img) {
          img = document.createElement("img");
          img.className = "team-logo-img doc-title-logo";
          img.id = "docTitleLogoImg";
          img.alt = "Team Logo";
          titleRow.prepend(img);
        }
        img.src = effectiveLogo;
      } else if (img) {
        img.remove();
      }
    }
  }

  async function uploadImageToCloudinary(file, uiOpts = {}) {
    if (!file || !file.type.startsWith("image/")) {
      throw new Error("Only image files can be uploaded.");
    }
    const { button = null, statusEl = null } = uiOpts;
    const origBtnText = button ? button.textContent : "";
    const origBtnDisabled = button ? button.disabled : false;
    const origStatusText = statusEl ? statusEl.textContent : "";

    if (button) {
      button.disabled = true;
      button.textContent = "Uploading...";
    }
    if (statusEl) {
      statusEl.textContent = "Uploading...";
    }

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

      const response = await fetch(CLOUDINARY_UPLOAD_URL, {
        method: "POST",
        body: formData
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data || !data.secure_url) {
        const errMsg = data?.error?.message || `Upload failed (HTTP ${response.status})`;
        throw new Error(errMsg);
      }
      return data.secure_url;
    } catch (err) {
      const msg = err?.message || String(err);
      alert(`Image upload failed: ${msg}`);
      throw err;
    } finally {
      if (button && button.isConnected) {
        button.disabled = origBtnDisabled;
        button.textContent = origBtnText;
      }
      if (statusEl && statusEl.isConnected) {
        statusEl.textContent = origStatusText;
      }
    }
  }

  function activateInlineEditors(main) {
    const titleEl = document.getElementById("editableDocTitle");
    if (titleEl) titleEl.setAttribute("contenteditable", "true");

    const openLogoUploadFor = (target, triggerBtn = null) => {
      const logoInput = document.getElementById("teamLogoFileInput");
      if (!logoInput) return;
      logoInput.onchange = async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file || !file.type.startsWith("image/")) return;
        try {
          const secureUrl = await uploadImageToCloudinary(file, { button: triggerBtn });
          if (target === "nav") {
            pendingEditNavLogoUrl = secureUrl;
            if (!pendingEditInfoboxLogoUrl) pendingEditInfoboxLogoUrl = secureUrl;
          } else {
            pendingEditInfoboxLogoUrl = secureUrl;
            if (!pendingEditNavLogoUrl) pendingEditNavLogoUrl = secureUrl;
          }
          syncTeamLogosInEditView(main);
        } catch (_) {}
      };
      logoInput.click();
    };

    const promptLogoUrlFor = (target) => {
      const currentUrl = target === "nav" ? pendingEditNavLogoUrl : pendingEditInfoboxLogoUrl;
      openModal("Enter Team Logo URL", `
        <p style="margin-top:0;">Enter the image URL for the logo shown next to the team name.</p>
        <input class="form-input" id="modalLogoUrlInput" type="url" value="${escapeHtml(/^https?:\/\//i.test(currentUrl) ? currentUrl : "")}" placeholder="https://example.com/logo.png" />
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
          <button type="button" class="btn-secondary" id="cancelLogoUrlModalBtn">Cancel</button>
          <button type="button" class="btn-primary" id="applyLogoUrlModalBtn">Apply</button>
        </div>
      `);
      document.getElementById("cancelLogoUrlModalBtn").onclick = () => closeModal();
      document.getElementById("applyLogoUrlModalBtn").onclick = () => {
        const val = document.getElementById("modalLogoUrlInput").value.trim();
        if (target === "nav") {
          pendingEditNavLogoUrl = val;
          if (val && !pendingEditInfoboxLogoUrl) pendingEditInfoboxLogoUrl = val;
        } else {
          pendingEditInfoboxLogoUrl = val;
          if (val && !pendingEditNavLogoUrl) pendingEditNavLogoUrl = val;
        }
        closeModal();
        syncTeamLogosInEditView(main);
      };
    };

    // Navbox editing
    const navbox = main.querySelector(".idol-navbox");
    if (navbox) {
      let navPayload = {};
      try { navPayload = JSON.parse(navbox.dataset.idolNav || "{}"); } catch (_) {}
      const navHead = navbox.querySelector(".idol-navbox-head");
      const navTitleEl = navbox.querySelector(".idol-navbox-title");
      const navSubEl = navbox.querySelector(".idol-navbox-subhead");
      if (navTitleEl) navTitleEl.setAttribute("contenteditable", "true");
      if (navSubEl) navSubEl.setAttribute("contenteditable", "true");

      if (navHead && !navHead.querySelector("#navAccentColorInput")) {
        navHead.insertAdjacentHTML("beforeend", `
          <div class="header-edit-controls">
            <span>Bg:</span>
            <input type="color" id="navAccentColorInput" value="${escapeHtml(navPayload.accent || "#00a495")}" style="width:24px;height:18px;border:1px solid #fff;padding:0;background:none;cursor:pointer;" />
            <span>Text:</span>
            <input type="color" id="navTextColorInput" value="${escapeHtml(navPayload.textColor || "#ffffff")}" style="width:24px;height:18px;border:1px solid #fff;padding:0;background:none;cursor:pointer;" />
            <button type="button" class="btn-xs" id="uploadNavLogoBtn">🏷️ Logo</button>
            <button type="button" class="btn-xs" id="urlNavLogoBtn" title="Enter Logo URL">🔗</button>
            <button type="button" class="btn-xs" id="clearNavLogoBtn" style="display:${pendingEditNavLogoUrl ? "inline-block" : "none"};">Logo ×</button>
            <button type="button" class="btn-xs" id="deleteNavboxFrameBtn" style="color:#d9534f;">Delete Frame</button>
          </div>
        `);
        document.getElementById("navAccentColorInput").oninput = (e) => {
          navbox.style.setProperty("--nav-accent", e.target.value);
        };
        document.getElementById("navTextColorInput").oninput = (e) => {
          navbox.style.setProperty("--nav-text", e.target.value);
        };
        document.getElementById("uploadNavLogoBtn").onclick = () => openLogoUploadFor("nav", document.getElementById("uploadNavLogoBtn"));
        document.getElementById("urlNavLogoBtn").onclick = () => promptLogoUrlFor("nav");
        document.getElementById("clearNavLogoBtn").onclick = () => {
          pendingEditNavLogoUrl = "";
          syncTeamLogosInEditView(main);
        };
        document.getElementById("deleteNavboxFrameBtn").onclick = () => {
          (navbox.closest(".custom-block-wrap") || navbox).remove();
          pendingEditNavLogoUrl = "";
          syncTeamLogosInEditView(main);
        };
      }

      const body = navbox.querySelector(".idol-navbox-body");
      if (body && !body.querySelector("#editableNavMembers")) {
        body.classList.add("open");
        const members = Array.isArray(navPayload.members) ? navPayload.members : [];
        body.innerHTML = `
          <div style="display:flex;flex-wrap:wrap;gap:6px;justify-content:center;align-items:center;" id="editableNavMembers">
            ${members.map((m) => `
              <span class="edit-cat-chip idol-member-chip" draggable="true">
                <span class="drag-handle" title="Drag to reorder members">⋮⋮</span>
                <span class="edit-nav-member-text" contenteditable="true">${escapeHtml(m)}</span>
                <button type="button" class="edit-chip-remove" title="Remove member">×</button>
              </span>
            `).join("")}
            <button type="button" class="edit-inline-add-btn" id="addNavMemberBtn">+ Member</button>
          </div>
        `;
        const navMembersEl = document.getElementById("editableNavMembers");
        enableDragReorder(navMembersEl, ".idol-member-chip", null, true);
        document.getElementById("addNavMemberBtn").onclick = () => {
          const chip = document.createElement("span");
          chip.className = "edit-cat-chip idol-member-chip";
          chip.setAttribute("draggable", "true");
          chip.innerHTML = `<span class="drag-handle" title="Drag to reorder members">⋮⋮</span><span class="edit-nav-member-text" contenteditable="true">New Member</span><button type="button" class="edit-chip-remove" title="Remove member">×</button>`;
          navMembersEl.insertBefore(chip, document.getElementById("addNavMemberBtn"));
          bindRemoveButtons(chip);
          chip.querySelector(".edit-nav-member-text").focus();
        };
      }
    }

    // Infobox editing
    const infobox = main.querySelector(".infobox.idol-infobox");
    if (infobox) {
      let infoPayload = {};
      try { infoPayload = JSON.parse(infobox.dataset.idolInfobox || "{}"); } catch (_) {}
      if (!pendingEditPhotoMeta) {
        pendingEditPhotoMeta = {
          groupLabel: infoPayload.groupLabel || (infoPayload.isTeam ? "GIRL GROUP" : "K-POP"),
          photoTitle: infoPayload.photoTitle || infoPayload.name || "",
          engName: infoPayload.engName || "",
          isTeam: Boolean(infoPayload.isTeam),
          imagePosition: infoPayload.imagePosition || "center",
          lastSyncedHeaderName: infoPayload.name || ""
        };
      }
      const nameEl = infobox.querySelector(".infobox-idol-name");
      const subEl = infobox.querySelector(".infobox-idol-sub");
      if (nameEl) {
        nameEl.setAttribute("contenteditable", "true");
        nameEl.oninput = () => {
          const nextName = nameEl.textContent.trim();
          const pTitleEl = infobox.querySelector("#editablePhotoTitle");
          if (pendingEditPhotoMeta) {
            if (pTitleEl && pTitleEl.textContent.trim() === pendingEditPhotoMeta.lastSyncedHeaderName) {
              pTitleEl.textContent = nextName;
              pendingEditPhotoMeta.photoTitle = nextName;
            }
            pendingEditPhotoMeta.lastSyncedHeaderName = nextName;
          }
        };
      }
      if (subEl) subEl.setAttribute("contenteditable", "true");

      const headerEl = infobox.querySelector(".infobox-idol-header");
      if (headerEl && !headerEl.querySelector("#infoboxAccentColorInput")) {
        headerEl.insertAdjacentHTML("beforeend", `
          <div class="header-edit-controls">
            <span>Accent:</span>
            <input type="color" id="infoboxAccentColorInput" value="${escapeHtml(infoPayload.accent || "#00a495")}" style="width:24px;height:18px;border:1px solid #fff;padding:0;background:none;cursor:pointer;" />
            <span>Text:</span>
            <input type="color" id="infoboxTextColorInput" value="${escapeHtml(infoPayload.textColor || "#ffffff")}" style="width:24px;height:18px;border:1px solid #fff;padding:0;background:none;cursor:pointer;" />
            <button type="button" class="btn-xs" id="uploadInfoboxLogoBtn">🏷️ Logo</button>
            <button type="button" class="btn-xs" id="urlInfoboxLogoBtn" title="Enter Logo URL">🔗</button>
            <button type="button" class="btn-xs" id="clearInfoboxLogoBtn" style="display:${pendingEditInfoboxLogoUrl ? "inline-block" : "none"};">Logo ×</button>
            <button type="button" class="btn-xs" id="deleteInfoboxFrameBtn" style="color:#d9534f;">Delete Frame</button>
          </div>
        `);
        document.getElementById("infoboxAccentColorInput").oninput = (e) => {
          infobox.style.setProperty("--box-accent", e.target.value);
          if (!pendingEditImageUrl) {
            refreshInfoboxPhotoPreview(infobox, infoPayload);
          }
        };
        document.getElementById("infoboxTextColorInput").oninput = (e) => {
          infobox.style.setProperty("--box-text", e.target.value);
        };
        document.getElementById("uploadInfoboxLogoBtn").onclick = () => openLogoUploadFor("infobox", document.getElementById("uploadInfoboxLogoBtn"));
        document.getElementById("urlInfoboxLogoBtn").onclick = () => promptLogoUrlFor("infobox");
        document.getElementById("clearInfoboxLogoBtn").onclick = () => {
          pendingEditInfoboxLogoUrl = "";
          syncTeamLogosInEditView(main);
        };
        document.getElementById("deleteInfoboxFrameBtn").onclick = () => {
          infobox.remove();
          pendingEditInfoboxLogoUrl = "";
          pendingEditImageUrl = "";
          pendingEditPhotoMeta = null;
          syncTeamLogosInEditView(main);
        };
      }

      const photoWrap = infobox.querySelector(".infobox-photo-wrap");
      if (photoWrap && !photoWrap.querySelector(".infobox-photo-edit-bar")) {
        photoWrap.setAttribute("tabindex", "-1");
        photoWrap.insertAdjacentHTML("beforeend", `
          <div class="infobox-url-inline" id="photoUrlInlineBox">
            <input class="form-input" id="photoUrlInlineInput" type="url" placeholder="Enter image URL (https://...)" style="padding:4px 8px;font-size:12.5px;" />
            <button type="button" class="btn-xs primary" id="applyPhotoUrlBtn">Apply</button>
            <button type="button" class="btn-xs" id="cancelPhotoUrlBtn">Close</button>
          </div>
          <div class="infobox-photo-edit-bar">
            <button type="button" class="btn-xs" id="changePhotoUrlBtn">🖼️ Image URL</button>
            <button type="button" class="btn-xs" id="uploadPhotoFileBtn">📁 Upload File</button>
            <button type="button" class="btn-xs" id="toggleSilhouetteModeBtn"></button>
            <select class="infobox-pos-select" id="photoPositionSelect" title="Vertical photo crop alignment">
              <option value="top">Align: Top</option>
              <option value="center">Align: Center</option>
              <option value="bottom">Align: Bottom</option>
            </select>
            <button type="button" class="btn-xs" id="resetPhotoBtn">↺ Default</button>
          </div>
        `);

        const handlePhotoFile = async (file) => {
          if (!file || !file.type.startsWith("image/")) return;
          const uploadBtn = document.getElementById("uploadPhotoFileBtn");
          const hintEl = infobox.querySelector(".infobox-photo-drop-hint");
          try {
            const secureUrl = await uploadImageToCloudinary(file, { button: uploadBtn, statusEl: hintEl });
            pendingEditImageUrl = secureUrl;
            refreshInfoboxPhotoPreview(infobox, infoPayload);
          } catch (_) {}
        };

        const urlBox = document.getElementById("photoUrlInlineBox");
        const urlInput = document.getElementById("photoUrlInlineInput");
        document.getElementById("changePhotoUrlBtn").onclick = () => {
          const isOpen = urlBox.classList.toggle("open");
          if (isOpen) {
            urlInput.value = /^https?:\/\//i.test(pendingEditImageUrl || "") ? pendingEditImageUrl : "";
            urlInput.focus();
          }
        };
        document.getElementById("applyPhotoUrlBtn").onclick = () => {
          pendingEditImageUrl = urlInput.value.trim();
          urlBox.classList.remove("open");
          refreshInfoboxPhotoPreview(infobox, infoPayload);
        };
        urlInput.onkeydown = (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            document.getElementById("applyPhotoUrlBtn").click();
          } else if (e.key === "Escape") {
            urlBox.classList.remove("open");
          }
        };
        document.getElementById("cancelPhotoUrlBtn").onclick = () => {
          urlBox.classList.remove("open");
        };

        document.getElementById("uploadPhotoFileBtn").onclick = () => {
          document.getElementById("infoboxPhotoFileInput").click();
        };
        document.getElementById("infoboxPhotoFileInput").onchange = (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) handlePhotoFile(file);
        };
        document.getElementById("toggleSilhouetteModeBtn").onclick = () => {
          syncPhotoMetaFromDom(infobox);
          if (pendingEditPhotoMeta) {
            pendingEditPhotoMeta.isTeam = !pendingEditPhotoMeta.isTeam;
          }
          refreshInfoboxPhotoPreview(infobox, infoPayload);
        };
        const posSel = document.getElementById("photoPositionSelect");
        posSel.value = pendingEditPhotoMeta.imagePosition || "center";
        posSel.onchange = () => {
          if (pendingEditPhotoMeta) {
            pendingEditPhotoMeta.imagePosition = posSel.value;
          }
          refreshInfoboxPhotoPreview(infobox, infoPayload);
        };
        document.getElementById("resetPhotoBtn").onclick = () => {
          pendingEditImageUrl = "";
          urlBox.classList.remove("open");
          refreshInfoboxPhotoPreview(infobox, infoPayload);
        };

        photoWrap.addEventListener("paste", (e) => {
          const items = [...(e.clipboardData?.items || [])];
          const imgItem = items.find((it) => it.type.startsWith("image/"));
          if (imgItem) {
            e.preventDefault();
            const f = imgItem.getAsFile();
            if (f) handlePhotoFile(f);
          }
        });

        refreshInfoboxPhotoPreview(infobox, infoPayload);
      }

      const tbody = infobox.querySelector(".infobox-table tbody");
      if (tbody) {
        tbody.querySelectorAll("tr").forEach((tr) => {
          tr.setAttribute("draggable", "true");
          const th = tr.querySelector("th");
          const td = [...tr.children].find((el) => el.tagName === "TD" && !el.classList.contains("infobox-row-drag") && !el.classList.contains("infobox-row-actions"));
          if (th) th.setAttribute("contenteditable", "true");
          if (td) td.setAttribute("contenteditable", "true");
          if (!tr.querySelector(".infobox-row-drag")) {
            tr.insertAdjacentHTML("afterbegin", `<td class="infobox-row-drag"><span class="drag-handle" title="Drag to reorder rows">⋮⋮</span></td>`);
          }
          if (!tr.querySelector(".infobox-row-actions")) {
            tr.insertAdjacentHTML("beforeend", `<td class="infobox-row-actions"><button type="button" class="edit-row-remove" title="Delete row">×</button></td>`);
          }
        });
        enableDragReorder(tbody, "tr", null, false);
        if (!infobox.querySelector("#addInfoboxRowBtn")) {
          infobox.insertAdjacentHTML("beforeend", `
            <div style="padding:6px 8px;text-align:center;border-top:1px solid var(--border-main);background:var(--bg-subtle);">
              <button type="button" class="edit-inline-add-btn" id="addInfoboxRowBtn">+ Add Profile Row</button>
            </div>
          `);
          document.getElementById("addInfoboxRowBtn").onclick = () => {
            const tr = document.createElement("tr");
            tr.setAttribute("draggable", "true");
            tr.innerHTML = `<td class="infobox-row-drag"><span class="drag-handle" title="Drag to reorder rows">⋮⋮</span></td><th contenteditable="true">Label</th><td contenteditable="true">Enter value</td><td class="infobox-row-actions"><button type="button" class="edit-row-remove" title="Delete row">×</button></td>`;
            tbody.appendChild(tr);
            bindRemoveButtons(tr);
            tr.querySelector("th").focus();
          };
        }
      }
    }

    // Member Intro Grids editing
    main.querySelectorAll(".member-grid-box").forEach((gridBox) => {
      activateMemberGridEditor(gridBox, main);
    });

    // Logo Showcase, Track Card & Original Image Frame editing
    main.querySelectorAll(".logo-showcase-box").forEach((logoBox) => {
      activateLogoShowcaseEditor(logoBox, main);
    });
    main.querySelectorAll(".track-card-box").forEach((trackBox) => {
      activateTrackCardEditor(trackBox, main);
    });
    main.querySelectorAll(".image-frame-box").forEach((frameBox) => {
      activateImageFrameEditor(frameBox, main);
    });

    // Sections & Body editing + TOC Sync
    main.querySelectorAll(".wiki-section-block").forEach((sec) => {
      const titleTxt = sec.querySelector(".wiki-sec-title-text");
      if (titleTxt) titleTxt.setAttribute("contenteditable", "true");
      const editLink = sec.querySelector(".wiki-sec-edit");
      if (editLink) {
        editLink.outerHTML = `<button type="button" class="sec-remove-btn">Delete Section</button>`;
      }
      const secBody = sec.querySelector(".wiki-sec-body");
      if (secBody) {
        secBody.classList.remove("collapsed");
        secBody.setAttribute("contenteditable", "true");
      }
      bindSectionTitleSync(sec);
    });
    rebuildEditableToc(main);

    // Fold blocks inside body
    main.querySelectorAll(".fold-block").forEach((fb) => {
      const trig = fb.querySelector(".fold-trigger");
      const trigTitle = fb.querySelector(".fold-title-txt");
      const fContent = fb.querySelector(".fold-content");
      if (trigTitle) trigTitle.setAttribute("contenteditable", "true");
      if (trig && !trig.querySelector(".fold-delete-btn")) {
        trig.insertAdjacentHTML("beforeend", ` <button type="button" class="btn-xs fold-delete-btn" contenteditable="false" style="color:#d9534f;margin-left:8px;">Delete Frame</button>`);
        trig.querySelector(".fold-delete-btn").onclick = (e) => {
          e.stopPropagation();
          fb.remove();
        };
      }
      if (fContent) {
        fContent.classList.add("open");
        fContent.setAttribute("contenteditable", "true");
      }
    });

    // Wiki tables inside sections (members / discography) row add/remove helpers
    main.querySelectorAll(".wiki-sec-body table.wiki-table").forEach((tbl) => {
      if (tbl.nextElementSibling?.classList.contains("table-edit-tools")) return;
      const tools = document.createElement("div");
      tools.className = "table-edit-tools";
      tools.setAttribute("contenteditable", "false");
      tools.innerHTML = `<button type="button" class="edit-inline-add-btn" data-tbl-add="1">+ Add Row</button><button type="button" class="btn-xs" data-tbl-del="1">- Remove Last Row</button><button type="button" class="btn-xs" data-tbl-remove="1" style="color:#d9534f;">× Delete Table</button>`;
      tbl.insertAdjacentElement("afterend", tools);
      tools.querySelector("[data-tbl-add]").onclick = () => {
        const firstRow = tbl.querySelector("tr");
        const colCount = firstRow ? firstRow.children.length : 3;
        const tr = document.createElement("tr");
        for (let c = 0; c < colCount; c++) {
          const td = document.createElement("td");
          td.textContent = c === 0 ? "Item" : "Value";
          tr.appendChild(td);
        }
        (tbl.querySelector("tbody") || tbl).appendChild(tr);
      };
      tools.querySelector("[data-tbl-del]").onclick = () => {
        const rows = tbl.querySelectorAll("tr");
        if (rows.length > 1) rows[rows.length - 1].remove();
      };
      tools.querySelector("[data-tbl-remove]").onclick = () => {
        tools.remove();
        tbl.remove();
      };
    });

    // Top free text (outside custom blocks)
    const topArea = document.getElementById("editableTopArea");
    if (topArea) {
      [...topArea.children].forEach((ch) => {
        if (!ch.classList.contains("custom-block-wrap")) {
          ch.setAttribute("contenteditable", "true");
        }
      });
    }

    syncTeamLogosInEditView(main);
    bindRemoveButtons(main);
  }

  function setMemberCardPhoto(card, url) {
    if (!card) return;
    card.dataset.mgridPhoto = url || "";
    const wrap = card.querySelector(".member-grid-photo-wrap");
    if (!wrap) return;
    const oldMedia = wrap.querySelector(".member-grid-photo-img, .member-grid-photo-placeholder");
    const html = url
      ? `<img class="member-grid-photo-img" src="${escapeHtml(url)}" alt="Member Photo" />`
      : `<div class="member-grid-photo-placeholder"><span>No Photo</span></div>`;
    if (oldMedia) {
      oldMedia.outerHTML = html;
    } else {
      wrap.insertAdjacentHTML("afterbegin", html);
    }
    const clrBtn = wrap.querySelector(".mgrid-photo-clear-btn");
    if (clrBtn) clrBtn.style.display = url ? "inline-block" : "none";
  }

  function activateSingleMemberCard(card) {
    if (!card || card.dataset.cardEditBound === "1") return;
    card.dataset.cardEditBound = "1";
    card.setAttribute("draggable", "true");

    if (!card.querySelector(".member-grid-card-edit-bar")) {
      card.insertAdjacentHTML("afterbegin", `
        <div class="member-grid-card-edit-bar" contenteditable="false">
          <span class="drag-handle" title="Drag to reorder member card">⋮⋮</span>
          <button type="button" class="edit-chip-remove mgrid-card-del" title="Remove member card">×</button>
        </div>
      `);
    }

    const nameEl = card.querySelector(".member-grid-name");
    if (nameEl) {
      const link = nameEl.querySelector("a");
      if (link) {
        const frag = document.createDocumentFragment();
        while (link.firstChild) frag.appendChild(link.firstChild);
        link.replaceWith(frag);
      }
      nameEl.setAttribute("contenteditable", "true");
    }

    const birthEl = card.querySelector(".member-grid-birth");
    if (birthEl) {
      birthEl.setAttribute("contenteditable", "true");
    }

    const photoWrap = card.querySelector(".member-grid-photo-wrap");
    if (photoWrap && !photoWrap.querySelector(".member-grid-photo-btns")) {
      const hasPhoto = Boolean(card.dataset.mgridPhoto || photoWrap.querySelector(".member-grid-photo-img"));
      photoWrap.insertAdjacentHTML("beforeend", `
        <div class="member-grid-photo-btns" contenteditable="false">
          <button type="button" class="btn-xs mgrid-photo-upload-btn" title="Upload photo file">📷</button>
          <button type="button" class="btn-xs mgrid-photo-url-btn" title="Enter photo URL">🔗</button>
          <button type="button" class="btn-xs mgrid-photo-clear-btn" title="Clear photo" style="display:${hasPhoto ? "inline-block" : "none"};">×</button>
        </div>
      `);

      const handleMemberPhotoUpload = async (file) => {
        if (!file || !file.type.startsWith("image/")) return;
        const btn = photoWrap.querySelector(".mgrid-photo-upload-btn");
        const phSpan = photoWrap.querySelector(".member-grid-photo-placeholder span");
        try {
          const secureUrl = await uploadImageToCloudinary(file, { button: btn, statusEl: phSpan });
          setMemberCardPhoto(card, secureUrl);
        } catch (_) {}
      };

      const openFileUpload = () => {
        const input = document.getElementById("memberGridPhotoInput");
        if (!input) return;
        input.onchange = (e) => {
          const file = e.target.files?.[0];
          input.value = "";
          if (file) handleMemberPhotoUpload(file);
        };
        input.click();
      };

      photoWrap.onclick = (e) => {
        if (e.target.closest("button")) return;
        openFileUpload();
      };
      photoWrap.ondragover = (e) => {
        e.preventDefault();
        photoWrap.classList.add("is-dragover");
      };
      photoWrap.ondragleave = () => photoWrap.classList.remove("is-dragover");
      photoWrap.ondrop = (e) => {
        e.preventDefault();
        photoWrap.classList.remove("is-dragover");
        const file = e.dataTransfer?.files?.[0];
        if (file) handleMemberPhotoUpload(file);
      };

      photoWrap.querySelector(".mgrid-photo-upload-btn").onclick = (e) => {
        e.stopPropagation();
        openFileUpload();
      };
      photoWrap.querySelector(".mgrid-photo-url-btn").onclick = (e) => {
        e.stopPropagation();
        const cur = card.dataset.mgridPhoto || "";
        openModal("Member Photo URL", `
          <p style="margin-top:0;">Enter the image URL for this member's portrait card.</p>
          <input class="form-input" id="mgridCardUrlInput" type="url" value="${escapeHtml(/^https?:\/\//i.test(cur) ? cur : "")}" placeholder="https://example.com/member.jpg" />
          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
            <button type="button" class="btn-secondary" id="cancelMgridUrlBtn">Cancel</button>
            <button type="button" class="btn-primary" id="applyMgridUrlBtn">Apply</button>
          </div>
        `);
        document.getElementById("cancelMgridUrlBtn").onclick = () => closeModal();
        document.getElementById("applyMgridUrlBtn").onclick = () => {
          const val = document.getElementById("mgridCardUrlInput").value.trim();
          closeModal();
          if (val) setMemberCardPhoto(card, val);
        };
      };
      photoWrap.querySelector(".mgrid-photo-clear-btn").onclick = (e) => {
        e.stopPropagation();
        setMemberCardPhoto(card, "");
      };
    }

    const flagsWrap = card.querySelector(".member-grid-flags");
    if (flagsWrap && !flagsWrap.querySelector(".member-grid-flags-input")) {
      const currentFlags = flagsWrap.dataset.flags || "KR";
      flagsWrap.setAttribute("contenteditable", "false");
      flagsWrap.innerHTML = `
        <div class="member-grid-flags-preview">${renderFlagIcons(currentFlags)}</div>
        <input type="text" class="member-grid-flags-input" value="${escapeHtml(currentFlags)}" placeholder="e.g. KR | US" title="Country codes: KR, US, AU, JP, CN, GB, CA, TH, VN, TW, PH, ID, FR, DE" />
      `;
      const input = flagsWrap.querySelector(".member-grid-flags-input");
      const preview = flagsWrap.querySelector(".member-grid-flags-preview");
      input.oninput = () => {
        const val = input.value.trim();
        flagsWrap.dataset.flags = val;
        preview.innerHTML = renderFlagIcons(val);
      };
    }

    bindRemoveButtons(card);
  }

  function activateMemberGridEditor(gridBox, main) {
    if (!gridBox) return;
    const customWrap = gridBox.closest(".custom-block-wrap");
    if (customWrap) customWrap.setAttribute("contenteditable", "false");

    const headEl = gridBox.querySelector(".member-grid-head");
    if (headEl && !headEl.querySelector(".mgrid-accent-input")) {
      const existingTitleHtml = headEl.innerHTML;
      headEl.innerHTML = `<span class="member-grid-head-title" contenteditable="true">${existingTitleHtml}</span>`;
      const accentVal = gridBox.style.getPropertyValue("--mgrid-accent").trim() || "#1d76bf";
      const textVal = gridBox.style.getPropertyValue("--mgrid-text").trim() || "#ffffff";
      headEl.insertAdjacentHTML("beforeend", `
        <div class="header-edit-controls" contenteditable="false">
          <span>Accent:</span>
          <input type="color" class="mgrid-accent-input" value="${escapeHtml(normalizeColorToHex(accentVal) || "#1d76bf")}" style="width:24px;height:18px;border:1px solid #fff;padding:0;background:none;cursor:pointer;" />
          <span>Text:</span>
          <input type="color" class="mgrid-text-input" value="${escapeHtml(normalizeColorToHex(textVal) || "#ffffff")}" style="width:24px;height:18px;border:1px solid #fff;padding:0;background:none;cursor:pointer;" />
          <button type="button" class="btn-xs mgrid-delete-btn" style="color:#d9534f;">Delete Frame</button>
        </div>
      `);
      headEl.querySelector(".mgrid-accent-input").oninput = (e) => {
        gridBox.style.setProperty("--mgrid-accent", e.target.value);
      };
      headEl.querySelector(".mgrid-text-input").oninput = (e) => {
        gridBox.style.setProperty("--mgrid-text", e.target.value);
      };
      headEl.querySelector(".mgrid-delete-btn").onclick = () => {
        const mainCard = document.getElementById("mainCard");
        if (mainCard) mainCard.dataset.mgridDeleted = "1";
        (customWrap || gridBox).remove();
      };
    }

    const cellsEl = gridBox.querySelector(".member-grid-cells");
    if (cellsEl) {
      cellsEl.querySelectorAll(".member-grid-card").forEach((card) => activateSingleMemberCard(card));
      enableDragReorder(cellsEl, ".member-grid-card", null, true);
    }

    if (!gridBox.querySelector(".member-grid-footer-tools")) {
      gridBox.insertAdjacentHTML("beforeend", `
        <div class="member-grid-footer-tools" contenteditable="false">
          <button type="button" class="edit-inline-add-btn mgrid-add-card-btn">+ Add Member Card</button>
        </div>
      `);
      gridBox.querySelector(".mgrid-add-card-btn").onclick = () => {
        if (!cellsEl) return;
        const cardHtml = `
          <div class="member-grid-card" data-mgrid-photo="">
            <div class="member-grid-photo-wrap"><div class="member-grid-photo-placeholder"><span>No Photo</span></div></div>
            <div class="member-grid-name">New Member</div>
            <div class="member-grid-birth">2007. 01. 01. (Age 19)</div>
            <div class="member-grid-flags" data-flags="KR">${renderFlagIcons("KR")}</div>
          </div>
        `;
        const tmp = document.createElement("div");
        tmp.innerHTML = cardHtml.trim();
        const newCard = tmp.firstElementChild;
        cellsEl.appendChild(newCard);
        activateSingleMemberCard(newCard);
        newCard.querySelector(".member-grid-name")?.focus();
      };
    }
    if (main) bindFootnoteEditControls(main);
  }

  function setLogoCellImage(cell, url) {
    if (!cell) return;
    cell.dataset.logoUrl = url || "";
    const wrap = cell.querySelector(".logo-media-wrap");
    if (!wrap) return;
    const isPast = cell.classList.contains("past-logo-cell");
    const isSymbol = !isPast && cell.dataset.logoKind === "symbol";
    const emptyText = isPast ? "No Image" : (isSymbol ? "No Symbol Image" : "No Logo Image");
    const oldMedia = wrap.querySelector(".logo-media-img, .logo-media-placeholder");
    const html = url
      ? `<img class="logo-media-img" src="${escapeHtml(url)}" alt="${isSymbol ? "Symbol" : "Logo"}" />`
      : `<div class="logo-media-placeholder">${emptyText}</div>`;
    if (oldMedia) oldMedia.outerHTML = html;
    else wrap.insertAdjacentHTML("afterbegin", html);
    const clrBtn = wrap.querySelector(".logo-media-clear-btn");
    if (clrBtn) clrBtn.style.display = url ? "inline-block" : "none";
  }

  function activateLogoShowcaseCell(cell, isPast) {
    if (!cell || cell.dataset.logoCellBound === "1") return;
    cell.dataset.logoCellBound = "1";
    cell.setAttribute("draggable", "true");

    const logoBox = cell.closest(".logo-showcase-box");
    const kind = !isPast
      ? (cell.dataset.logoKind || (/symbol|심볼/i.test(cell.querySelector(".logo-top-caption")?.textContent || "") ? "symbol" : "logo"))
      : "past";
    if (!isPast) cell.dataset.logoKind = kind;

    if (!cell.querySelector(".logo-cell-edit-bar")) {
      const boxAccent = normalizeColorToHex(
        cell.style.getPropertyValue("--cell-accent") || logoBox?.style.getPropertyValue("--logo-accent") || "#1d76bf"
      ) || "#1d76bf";
      const boxText = normalizeColorToHex(
        cell.style.getPropertyValue("--cell-text") || logoBox?.style.getPropertyValue("--logo-text") || "#ffffff"
      ) || "#ffffff";
      const badgeHtml = !isPast
        ? `<span class="logo-slot-badge${kind === "symbol" ? " is-symbol" : ""}">${kind === "symbol" ? "Symbol Frame" : "Logo Frame"}</span>`
        : "";
      const colorToolsHtml = !isPast
        ? `<span class="logo-cell-color-tools" contenteditable="false">
            <span>Bg:</span>
            <input type="color" class="logo-cell-accent-input" value="${escapeHtml(boxAccent)}" title="Frame background & border color" style="width:20px;height:16px;border:1px solid var(--border-main);padding:0;background:none;cursor:pointer;" />
            <span>Text:</span>
            <input type="color" class="logo-cell-text-input" value="${escapeHtml(boxText)}" title="Caption text color" style="width:20px;height:16px;border:1px solid var(--border-main);padding:0;background:none;cursor:pointer;" />
          </span>`
        : "";

      const delBtnHtml = !isPast
        ? `<button type="button" class="btn-xs logo-cell-del-btn" style="color:#d9534f;" title="Delete this ${kind === "symbol" ? "Symbol Frame" : "Logo Frame"}">Delete Frame</button>`
        : `<button type="button" class="edit-chip-remove logo-cell-del-btn" title="Delete image">×</button>`;

      cell.insertAdjacentHTML("afterbegin", `
        <div class="logo-cell-edit-bar" contenteditable="false">
          <span class="drag-handle" title="Drag to reorder">⋮⋮</span>
          ${badgeHtml}
          ${colorToolsHtml}
          ${delBtnHtml}
        </div>
      `);
      cell.querySelector(".logo-cell-del-btn").onclick = () => {
        const parentTopBox = cell.closest(".logo-top-box");
        const boxRoot = cell.closest(".logo-showcase-box");
        const wrapRoot = boxRoot ? (boxRoot.closest(".custom-block-wrap") || boxRoot) : null;
        cell.remove();
        if (parentTopBox && parentTopBox.querySelectorAll(".logo-top-cell").length === 0) {
          parentTopBox.remove();
        }
        if (boxRoot && boxRoot.querySelectorAll(".logo-top-cell, .past-logos-box").length === 0) {
          const mainCard = document.getElementById("mainCard");
          if (mainCard) mainCard.dataset.logoFrameDeleted = "1";
          if (wrapRoot) wrapRoot.remove();
        }
      };
      const cellAccIn = cell.querySelector(".logo-cell-accent-input");
      if (cellAccIn) {
        cellAccIn.oninput = (e) => cell.style.setProperty("--cell-accent", e.target.value);
      }
      const cellTxtIn = cell.querySelector(".logo-cell-text-input");
      if (cellTxtIn) {
        cellTxtIn.oninput = (e) => cell.style.setProperty("--cell-text", e.target.value);
      }
    }

    const mediaWrap = cell.querySelector(".logo-media-wrap");
    if (mediaWrap && !mediaWrap.querySelector(".logo-media-btns")) {
      const hasImg = Boolean(cell.dataset.logoUrl || mediaWrap.querySelector(".logo-media-img"));
      mediaWrap.insertAdjacentHTML("beforeend", `
        <div class="logo-media-btns" contenteditable="false">
          <button type="button" class="btn-xs logo-media-upload-btn" title="Upload image">📷</button>
          <button type="button" class="btn-xs logo-media-url-btn" title="Image URL">🔗</button>
          <button type="button" class="btn-xs logo-media-clear-btn" title="Clear image" style="display:${hasImg ? "inline-block" : "none"};">×</button>
        </div>
      `);

      const handleLogoCellUpload = async (file) => {
        if (!file || !file.type.startsWith("image/")) return;
        const btn = mediaWrap.querySelector(".logo-media-upload-btn");
        const phEl = mediaWrap.querySelector(".logo-media-placeholder");
        try {
          const secureUrl = await uploadImageToCloudinary(file, { button: btn, statusEl: phEl });
          setLogoCellImage(cell, secureUrl);
        } catch (_) {}
      };

      const openUpload = () => {
        const input = document.getElementById("logoShowcaseFileInput");
        if (!input) return;
        input.onchange = (e) => {
          const file = e.target.files?.[0];
          input.value = "";
          if (file) handleLogoCellUpload(file);
        };
        input.click();
      };

      mediaWrap.onclick = (e) => {
        if (e.target.closest("button")) return;
        openUpload();
      };
      mediaWrap.ondragover = (e) => {
        e.preventDefault();
        mediaWrap.classList.add("is-dragover");
      };
      mediaWrap.ondragleave = () => mediaWrap.classList.remove("is-dragover");
      mediaWrap.ondrop = (e) => {
        e.preventDefault();
        mediaWrap.classList.remove("is-dragover");
        const file = e.dataTransfer?.files?.[0];
        if (file) handleLogoCellUpload(file);
      };

      mediaWrap.querySelector(".logo-media-upload-btn").onclick = (e) => {
        e.stopPropagation();
        openUpload();
      };
      mediaWrap.querySelector(".logo-media-url-btn").onclick = (e) => {
        e.stopPropagation();
        const cur = cell.dataset.logoUrl || "";
        openModal("Logo Image URL", `
          <p style="margin-top:0;">Enter the image URL for this logo slot.</p>
          <input class="form-input" id="logoSlotUrlInput" type="url" value="${escapeHtml(/^https?:\/\//i.test(cur) ? cur : "")}" placeholder="https://example.com/logo.png" />
          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
            <button type="button" class="btn-secondary" id="cancelLogoSlotUrlBtn">Cancel</button>
            <button type="button" class="btn-primary" id="applyLogoSlotUrlBtn">Apply</button>
          </div>
        `);
        document.getElementById("cancelLogoSlotUrlBtn").onclick = () => closeModal();
        document.getElementById("applyLogoSlotUrlBtn").onclick = () => {
          const val = document.getElementById("logoSlotUrlInput").value.trim();
          closeModal();
          setLogoCellImage(cell, val);
        };
      };
      mediaWrap.querySelector(".logo-media-clear-btn").onclick = (e) => {
        e.stopPropagation();
        setLogoCellImage(cell, "");
      };
    }

    if (!isPast) {
      const capEl = cell.querySelector(".logo-top-caption");
      if (capEl) capEl.setAttribute("contenteditable", "true");
    } else {
      let lblEl = cell.querySelector(".past-logo-label");
      if (!lblEl) {
        lblEl = document.createElement("div");
        lblEl.className = "past-logo-label";
        lblEl.textContent = "";
        cell.appendChild(lblEl);
      }
      lblEl.setAttribute("contenteditable", "true");
      lblEl.dataset.placeholder = "Caption (optional)";
    }
  }

  function activateLogoShowcaseEditor(logoBox, main) {
    if (!logoBox) return;
    const customWrap = logoBox.closest(".custom-block-wrap");
    if (customWrap) customWrap.setAttribute("contenteditable", "false");

    let initPayload = {};
    try { initPayload = JSON.parse(logoBox.dataset.logoShowcase || "{}"); } catch (_) {}
    logoBox.dataset.pastExpanded = initPayload.pastExpanded ? "1" : "0";

    const accentVal = normalizeColorToHex(logoBox.style.getPropertyValue("--logo-accent") || initPayload.accent || "#1d76bf") || "#1d76bf";
    const textVal = normalizeColorToHex(logoBox.style.getPropertyValue("--logo-text") || initPayload.textColor || "#ffffff") || "#ffffff";

    if (!logoBox.querySelector(".logo-showcase-toolbar")) {
      logoBox.insertAdjacentHTML("afterbegin", `
        <div class="logo-showcase-toolbar" contenteditable="false">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong>Logo &amp; Symbol Frames</strong>
            <span title="Default color for Past Logos and new frames">Past Accent:</span>
            <input type="color" class="logo-accent-input" value="${escapeHtml(accentVal)}" style="width:24px;height:18px;border:1px solid var(--border-main);padding:0;background:none;cursor:pointer;" />
            <span>Text:</span>
            <input type="color" class="logo-text-input" value="${escapeHtml(textVal)}" style="width:24px;height:18px;border:1px solid var(--border-main);padding:0;background:none;cursor:pointer;" />
          </div>
          <div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;">
            <button type="button" class="btn-xs logo-add-logo-btn">+ Logo Frame</button>
            <button type="button" class="btn-xs logo-add-symbol-btn">+ Symbol Frame</button>
            <button type="button" class="btn-xs logo-add-past-btn">+ Past Logo</button>
            <button type="button" class="btn-xs logo-toggle-past-btn">${logoBox.querySelector(".past-logos-box") ? "Hide Past" : "Show Past"}</button>
            <button type="button" class="btn-xs logo-delete-frame-btn" style="color:#d9534f;">Delete All</button>
          </div>
        </div>
      `);

      logoBox.querySelector(".logo-accent-input").oninput = (e) => {
        logoBox.style.setProperty("--logo-accent", e.target.value);
      };
      logoBox.querySelector(".logo-text-input").oninput = (e) => {
        logoBox.style.setProperty("--logo-text", e.target.value);
      };
      logoBox.querySelector(".logo-delete-frame-btn").onclick = () => {
        const mainCard = document.getElementById("mainCard");
        if (mainCard) mainCard.dataset.logoFrameDeleted = "1";
        (customWrap || logoBox).remove();
      };

      const ensureTopBox = () => {
        let topBox = logoBox.querySelector(".logo-top-box");
        if (!topBox) {
          topBox = document.createElement("div");
          topBox.className = "logo-top-box";
          topBox.innerHTML = `<div class="logo-top-grid"></div>`;
          const toolbar = logoBox.querySelector(".logo-showcase-toolbar");
          toolbar.insertAdjacentElement("afterend", topBox);
        }
        return topBox;
      };

      const ensurePastBox = () => {
        let pastBox = logoBox.querySelector(".past-logos-box");
        if (!pastBox) {
          const pastId = "pastlogos_" + Math.random().toString(36).slice(2, 7);
          pastBox = document.createElement("div");
          pastBox.className = "past-logos-box";
          pastBox.innerHTML = `
            <div class="past-logos-head"><span class="past-logos-head-title" contenteditable="true">past logos</span></div>
            <div class="past-logos-toggle" data-fold-target="${pastId}">[ Expand/Collapse ]</div>
            <div class="past-logos-body open" id="${pastId}"><div class="past-logos-grid"></div></div>
          `;
          logoBox.appendChild(pastBox);
          bindPastHeaderTitle(pastBox);
        }
        return pastBox;
      };

      const addTopFrameCell = (kind) => {
        const topBox = ensureTopBox();
        const grid = topBox.querySelector(".logo-top-grid");
        const cell = document.createElement("div");
        cell.className = "logo-top-cell";
        cell.dataset.logoKind = kind;
        cell.dataset.logoUrl = "";
        const emptyText = kind === "symbol" ? "No Symbol Image" : "No Logo Image";
        const defaultCap = kind === "symbol" ? "symbol" : "logo";
        cell.innerHTML = `
          <div class="logo-media-wrap"><div class="logo-media-placeholder">${emptyText}</div></div>
          <div class="logo-top-caption">${defaultCap}</div>
        `;
        grid.appendChild(cell);
        activateLogoShowcaseCell(cell, false);
        enableDragReorder(grid, ".logo-top-cell", null, true);
      };

      logoBox.querySelector(".logo-add-logo-btn").onclick = () => addTopFrameCell("logo");
      logoBox.querySelector(".logo-add-symbol-btn").onclick = () => addTopFrameCell("symbol");

      logoBox.querySelector(".logo-add-past-btn").onclick = () => {
        const pastBox = ensurePastBox();
        const body = pastBox.querySelector(".past-logos-body");
        if (body) body.classList.add("open");
        const grid = pastBox.querySelector(".past-logos-grid");
        const cell = document.createElement("div");
        cell.className = "past-logo-cell";
        cell.dataset.logoUrl = "";
        cell.innerHTML = `
          <div class="logo-media-wrap"><div class="logo-media-placeholder">No Image</div></div>
          <div class="past-logo-label"></div>
        `;
        grid.appendChild(cell);
        activateLogoShowcaseCell(cell, true);
        enableDragReorder(grid, ".past-logo-cell", null, true);
        logoBox.querySelector(".logo-toggle-past-btn").textContent = "Hide Past";
      };

      const bindPastHeaderTitle = (pastBox) => {
        const headEl = pastBox.querySelector(".past-logos-head");
        const headTitle = pastBox.querySelector(".past-logos-head-title");
        if (headTitle) headTitle.setAttribute("contenteditable", "true");
        if (headEl && !headEl.querySelector(".past-logos-delete-btn")) {
          headEl.insertAdjacentHTML("beforeend", ` <button type="button" class="btn-xs past-logos-delete-btn" contenteditable="false" style="color:#d9534f;margin-left:8px;">Delete Frame</button>`);
          headEl.querySelector(".past-logos-delete-btn").onclick = (e) => {
            e.stopPropagation();
            pastBox.remove();
            const togglePastBtn = logoBox.querySelector(".logo-toggle-past-btn");
            if (togglePastBtn) togglePastBtn.textContent = "Show Past";
            if (logoBox.querySelectorAll(".logo-top-cell, .past-logos-box").length === 0) {
              const mainCard = document.getElementById("mainCard");
              if (mainCard) mainCard.dataset.logoFrameDeleted = "1";
              (customWrap || logoBox).remove();
            }
          };
        }
      };

      logoBox.querySelector(".logo-toggle-past-btn").onclick = (e) => {
        const pastBox = logoBox.querySelector(".past-logos-box");
        if (pastBox) {
          pastBox.remove();
          e.target.textContent = "Show Past";
        } else {
          const pb = ensurePastBox();
          const grid = pb.querySelector(".past-logos-grid");
          if (!grid.children.length) {
            logoBox.querySelector(".logo-add-past-btn").click();
          }
          e.target.textContent = "Hide Past";
        }
      };

      const existingPastBox = logoBox.querySelector(".past-logos-box");
      if (existingPastBox) {
        bindPastHeaderTitle(existingPastBox);
        const pastBody = existingPastBox.querySelector(".past-logos-body");
        if (pastBody) pastBody.classList.add("open");
        const pastGrid = existingPastBox.querySelector(".past-logos-grid");
        if (pastGrid) {
          pastGrid.querySelectorAll(".past-logo-cell").forEach((c) => activateLogoShowcaseCell(c, true));
          enableDragReorder(pastGrid, ".past-logo-cell", null, true);
        }
      }
    }

    const topGrid = logoBox.querySelector(".logo-top-grid");
    if (topGrid) {
      topGrid.querySelectorAll(".logo-top-cell").forEach((c) => activateLogoShowcaseCell(c, false));
      enableDragReorder(topGrid, ".logo-top-cell", null, true);
    }

    if (main) bindFootnoteEditControls(main);
  }

  function activateTrackCardEditor(trackBox, main) {
    if (!trackBox) return;
    const customWrap = trackBox.closest(".custom-block-wrap");
    if (customWrap) customWrap.setAttribute("contenteditable", "false");

    let initPayload = {};
    try { initPayload = JSON.parse(trackBox.dataset.trackCard || "{}"); } catch (_) {}

    const videoWrap = trackBox.querySelector(".track-card-video-wrap");
    const curYtUrl = (videoWrap && videoWrap.dataset.ytUrl) || initPayload.youtubeUrl || "";
    const accentVal = normalizeColorToHex(trackBox.style.getPropertyValue("--track-accent") || initPayload.accent || "#8ecae6") || "#8ecae6";
    const textVal = normalizeColorToHex(trackBox.style.getPropertyValue("--track-text") || initPayload.textColor || "#ffffff") || "#ffffff";

    if (!trackBox.querySelector(".track-card-edit-toolbar")) {
      trackBox.insertAdjacentHTML("afterbegin", `
        <div class="track-card-edit-toolbar" contenteditable="false">
          <div class="track-card-edit-row">
            <span style="font-weight:700;">YouTube Link:</span>
            <input type="url" class="form-input track-card-yt-input" value="${escapeHtml(curYtUrl)}" placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..." style="flex:1;min-width:180px;padding:4px 8px;font-size:12px;" />
            <button type="button" class="btn-xs primary track-card-yt-apply">Apply</button>
            <button type="button" class="btn-xs track-card-yt-clear">Clear</button>
          </div>
          <div class="track-card-edit-row">
            <span>Background:</span>
            <input type="color" class="track-accent-input" value="${escapeHtml(accentVal)}" style="width:24px;height:18px;border:1px solid var(--border-main);padding:0;background:none;cursor:pointer;" />
            <span>Text:</span>
            <input type="color" class="track-text-input" value="${escapeHtml(textVal)}" style="width:24px;height:18px;border:1px solid var(--border-main);padding:0;background:none;cursor:pointer;" />
            <button type="button" class="btn-xs track-toggle-lyrics-btn" style="margin-left:auto;">${trackBox.querySelector(".track-card-lyrics-box") ? "Remove Lyrics Frame" : "+ Lyrics Frame"}</button>
            <button type="button" class="btn-xs track-delete-frame-btn" style="color:#d9534f;">Delete Frame</button>
          </div>
        </div>
      `);

      const ytInput = trackBox.querySelector(".track-card-yt-input");
      const refreshYtThumb = (rawUrl) => {
        const cleanUrl = String(rawUrl || "").trim();
        if (videoWrap) {
          videoWrap.dataset.ytUrl = cleanUrl;
          const titleTxt = trackBox.querySelector(".track-card-title")?.textContent.trim() || "Track";
          videoWrap.innerHTML = renderTrackCardVideoHtml(cleanUrl, titleTxt);
        }
      };

      trackBox.querySelector(".track-card-yt-apply").onclick = () => {
        const val = ytInput.value.trim();
        if (val && !extractYouTubeId(val)) {
          showToast("Could not recognize YouTube video ID from this URL");
          return;
        }
        refreshYtThumb(val);
      };
      ytInput.addEventListener("input", () => {
        const val = ytInput.value.trim();
        if (!val || extractYouTubeId(val)) {
          refreshYtThumb(val);
        }
      });
      ytInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          trackBox.querySelector(".track-card-yt-apply").click();
        }
      });
      trackBox.querySelector(".track-card-yt-clear").onclick = () => {
        ytInput.value = "";
        refreshYtThumb("");
      };

      trackBox.querySelector(".track-accent-input").oninput = (e) => {
        trackBox.style.setProperty("--track-accent", e.target.value);
      };
      trackBox.querySelector(".track-text-input").oninput = (e) => {
        trackBox.style.setProperty("--track-text", e.target.value);
      };
      trackBox.querySelector(".track-delete-frame-btn").onclick = () => {
        const mainCard = document.getElementById("mainCard");
        if (mainCard) mainCard.dataset.trackCardDeleted = "1";
        (customWrap || trackBox).remove();
      };
    }

    const infoEl = trackBox.querySelector(".track-card-info");
    if (infoEl) {
      let titleRow = infoEl.querySelector(".track-card-title-row");
      if (!titleRow) {
        titleRow = document.createElement("div");
        titleRow.className = "track-card-title-row";
        infoEl.prepend(titleRow);
      }
      let titleEl = titleRow.querySelector(".track-card-title");
      if (!titleEl) {
        titleEl = document.createElement("span");
        titleEl.className = "track-card-title";
        titleEl.textContent = "Track Title";
        titleRow.prepend(titleEl);
      }
      titleEl.setAttribute("contenteditable", "true");

      let noEl = titleRow.querySelector(".track-card-no");
      if (!noEl) {
        noEl = document.createElement("span");
        noEl.className = "track-card-no";
        noEl.textContent = "01";
        titleRow.appendChild(noEl);
      }
      noEl.setAttribute("contenteditable", "true");

      let durEl = infoEl.querySelector(".track-card-duration");
      if (!durEl) {
        durEl = document.createElement("div");
        durEl.className = "track-card-duration";
        durEl.textContent = "";
        titleRow.insertAdjacentElement("afterend", durEl);
      }
      durEl.setAttribute("contenteditable", "true");
      durEl.dataset.placeholder = "Duration (e.g. 1' 49\")";

      let descEl = infoEl.querySelector(".track-card-desc");
      if (!descEl) {
        descEl = document.createElement("div");
        descEl.className = "track-card-desc";
        descEl.textContent = "";
        infoEl.appendChild(descEl);
      }
      descEl.setAttribute("contenteditable", "true");
      descEl.dataset.placeholder = "Enter track description...";
    }

    const syncLyricsToggleBtn = () => {
      const btn = trackBox.querySelector(".track-toggle-lyrics-btn");
      if (!btn) return;
      btn.textContent = trackBox.querySelector(".track-card-lyrics-box") ? "Remove Lyrics Frame" : "+ Lyrics Frame";
    };

    const activateLyricsSubFrame = (lyricsBox) => {
      if (!lyricsBox) return;
      if (!lyricsBox.querySelector(".track-card-lyrics-edit-bar")) {
        lyricsBox.insertAdjacentHTML("afterbegin", `
          <div class="track-card-lyrics-edit-bar" contenteditable="false">
            <span class="track-card-lyrics-badge">Lyrics Frame (Editable Header &amp; Body)</span>
            <button type="button" class="btn-xs track-lyrics-del-btn" title="Delete Lyrics Frame">Delete Lyrics Frame</button>
          </div>
        `);
      }
      const delLyricsBtn = lyricsBox.querySelector(".track-lyrics-del-btn");
      if (delLyricsBtn) {
        delLyricsBtn.onclick = () => {
          lyricsBox.remove();
          syncLyricsToggleBtn();
        };
      }
      const toggleEl = lyricsBox.querySelector(".track-card-lyrics-toggle");
      if (toggleEl) {
        toggleEl.setAttribute("contenteditable", "true");
        toggleEl.dataset.placeholder = "[ View lyrics ]";
      }
      const lyricsBody = lyricsBox.querySelector(".track-card-lyrics-body");
      if (lyricsBody) {
        lyricsBody.classList.add("open");
        if (lyricsBody.textContent.trim() === "No lyrics entered yet." && lyricsBody.querySelector("span")) {
          lyricsBody.innerHTML = "";
        }
        lyricsBody.setAttribute("contenteditable", "true");
        lyricsBody.dataset.placeholder = "Write song lyrics here... (Tip: highlight lines and use Text Color above to color member parts)";
      }
    };

    const existingLyricsBox = trackBox.querySelector(".track-card-lyrics-box");
    if (existingLyricsBox) activateLyricsSubFrame(existingLyricsBox);

    const toggleLyricsBtn = trackBox.querySelector(".track-toggle-lyrics-btn");
    if (toggleLyricsBtn) {
      toggleLyricsBtn.onclick = () => {
        const curBox = trackBox.querySelector(".track-card-lyrics-box");
        if (curBox) {
          curBox.remove();
        } else {
          const lyricsId = "lyrics_" + Math.random().toString(36).slice(2, 7);
          const newLyricsBox = document.createElement("div");
          newLyricsBox.className = "track-card-lyrics-box";
          newLyricsBox.innerHTML = `
            <div class="track-card-lyrics-toggle" data-fold-target="${lyricsId}">[ View lyrics ]</div>
            <div class="track-card-lyrics-body open" id="${lyricsId}"></div>
          `;
          trackBox.appendChild(newLyricsBox);
          activateLyricsSubFrame(newLyricsBox);
          if (main) bindFootnoteEditControls(main);
          newLyricsBox.querySelector(".track-card-lyrics-body")?.focus();
        }
        syncLyricsToggleBtn();
      };
    }

    if (main) bindFootnoteEditControls(main);
  }

  function setImageFramePhoto(frameBox, src) {
    if (!frameBox) return;
    const mediaWrap = frameBox.querySelector(".image-frame-media-wrap");
    if (!mediaWrap) return;
    const btnsEl = mediaWrap.querySelector(".image-frame-btns");
    mediaWrap.dataset.imgUrl = src || "";
    mediaWrap.querySelectorAll(".image-frame-img, .image-frame-placeholder").forEach((el) => el.remove());

    if (src) {
      const capEl = frameBox.querySelector(".image-frame-caption");
      const img = document.createElement("img");
      img.className = "image-frame-img";
      img.src = src;
      img.alt = (capEl?.textContent || "Wiki image").trim();
      mediaWrap.prepend(img);
    } else {
      const ph = document.createElement("div");
      ph.className = "image-frame-placeholder";
      ph.textContent = "No Image (Upload or paste URL)";
      mediaWrap.prepend(ph);
    }
    if (btnsEl) mediaWrap.appendChild(btnsEl);
    const clearBtn = mediaWrap.querySelector(".imgframe-clear-btn");
    if (clearBtn) clearBtn.style.display = src ? "inline-block" : "none";
  }

  function activateImageFrameEditor(frameBox, main) {
    if (!frameBox) return;
    const customWrap = frameBox.closest(".custom-block-wrap");
    if (customWrap) customWrap.setAttribute("contenteditable", "false");
    frameBox.classList.add("has-edit");

    let initPayload = {};
    try { initPayload = JSON.parse(frameBox.dataset.imageFrame || "{}"); } catch (_) {}

    const accentVal = normalizeColorToHex(frameBox.style.getPropertyValue("--imgframe-accent") || initPayload.accent || "#8ecae6") || "#8ecae6";
    const textVal = normalizeColorToHex(frameBox.style.getPropertyValue("--imgframe-text") || initPayload.textColor || "#ffffff") || "#ffffff";
    const curSizeMode = frameBox.dataset.sizeMode === "fit" ? "fit" : "original";

    const syncCapBtn = () => {
      const btn = frameBox.querySelector(".imgframe-caption-toggle-btn");
      if (btn) btn.textContent = frameBox.querySelector(".image-frame-caption") ? "Hide Caption" : "+ Caption";
    };

    const bindCaptionEditable = (capEl) => {
      if (!capEl) return;
      capEl.setAttribute("contenteditable", "true");
      capEl.dataset.placeholder = "Image Caption";
    };

    if (!frameBox.querySelector(".image-frame-edit-bar")) {
      frameBox.insertAdjacentHTML("afterbegin", `
        <div class="image-frame-edit-bar" contenteditable="false">
          <span style="font-weight:700;">Image Frame</span>
          <button type="button" class="btn-xs imgframe-size-btn">${curSizeMode === "fit" ? "Size: Fit Width" : "Size: Original"}</button>
          <button type="button" class="btn-xs imgframe-caption-toggle-btn">${frameBox.querySelector(".image-frame-caption") ? "Hide Caption" : "+ Caption"}</button>
          <span>Border:</span>
          <input type="color" class="imgframe-accent-input" value="${escapeHtml(accentVal)}" style="width:24px;height:18px;border:1px solid var(--border-main);padding:0;background:none;cursor:pointer;" />
          <span>Caption Text:</span>
          <input type="color" class="imgframe-text-input" value="${escapeHtml(textVal)}" style="width:24px;height:18px;border:1px solid var(--border-main);padding:0;background:none;cursor:pointer;" />
          <button type="button" class="btn-xs image-frame-del-btn" style="margin-left:auto;">Delete Frame</button>
        </div>
      `);

      const sizeBtn = frameBox.querySelector(".imgframe-size-btn");
      sizeBtn.onclick = () => {
        const nextMode = frameBox.dataset.sizeMode === "fit" ? "original" : "fit";
        frameBox.dataset.sizeMode = nextMode;
        frameBox.classList.toggle("is-fit-width", nextMode === "fit");
        frameBox.classList.toggle("is-original-size", nextMode !== "fit");
        sizeBtn.textContent = nextMode === "fit" ? "Size: Fit Width" : "Size: Original";
      };

      const capToggleBtn = frameBox.querySelector(".imgframe-caption-toggle-btn");
      capToggleBtn.onclick = () => {
        const curCap = frameBox.querySelector(".image-frame-caption");
        if (curCap) {
          curCap.remove();
        } else {
          const cap = document.createElement("div");
          cap.className = "image-frame-caption";
          cap.textContent = "Image Caption";
          frameBox.appendChild(cap);
          bindCaptionEditable(cap);
          if (main) bindFootnoteEditControls(main);
          cap.focus();
        }
        syncCapBtn();
      };

      frameBox.querySelector(".imgframe-accent-input").oninput = (e) => {
        frameBox.style.setProperty("--imgframe-accent", e.target.value);
      };
      frameBox.querySelector(".imgframe-text-input").oninput = (e) => {
        frameBox.style.setProperty("--imgframe-text", e.target.value);
      };
      frameBox.querySelector(".image-frame-del-btn").onclick = () => {
        (customWrap || frameBox).remove();
      };
    }

    const mediaWrap = frameBox.querySelector(".image-frame-media-wrap");
    if (mediaWrap && !mediaWrap.querySelector(".image-frame-btns")) {
      const hasImg = Boolean(mediaWrap.querySelector(".image-frame-img"));
      mediaWrap.insertAdjacentHTML("beforeend", `
        <div class="image-frame-btns" contenteditable="false">
          <button type="button" class="btn-xs imgframe-upload-btn" title="Upload original image">📷</button>
          <button type="button" class="btn-xs imgframe-url-btn" title="Paste image URL">🔗</button>
          <button type="button" class="btn-xs imgframe-clear-btn" title="Clear image" style="display:${hasImg ? "inline-block" : "none"};">×</button>
        </div>
      `);

      const handleImgFrameUpload = async (file) => {
        if (!file || !file.type.startsWith("image/")) return;
        const btn = mediaWrap.querySelector(".imgframe-upload-btn");
        const phEl = mediaWrap.querySelector(".image-frame-placeholder");
        try {
          const secureUrl = await uploadImageToCloudinary(file, { button: btn, statusEl: phEl });
          setImageFramePhoto(frameBox, secureUrl);
        } catch (_) {}
      };

      const openImgUpload = () => {
        const input = document.getElementById("imageFrameFileInput");
        if (!input) return;
        input.onchange = (e) => {
          const file = e.target.files?.[0];
          input.value = "";
          if (file) handleImgFrameUpload(file);
        };
        input.click();
      };

      mediaWrap.onclick = (e) => {
        if (e.target.closest("button")) return;
        openImgUpload();
      };
      mediaWrap.ondragover = (e) => {
        e.preventDefault();
        mediaWrap.classList.add("is-dragover");
      };
      mediaWrap.ondragleave = () => mediaWrap.classList.remove("is-dragover");
      mediaWrap.ondrop = (e) => {
        e.preventDefault();
        mediaWrap.classList.remove("is-dragover");
        const file = e.dataTransfer?.files?.[0];
        if (file) handleImgFrameUpload(file);
      };

      mediaWrap.querySelector(".imgframe-upload-btn").onclick = (e) => {
        e.stopPropagation();
        openImgUpload();
      };
      mediaWrap.querySelector(".imgframe-url-btn").onclick = (e) => {
        e.stopPropagation();
        const cur = mediaWrap.dataset.imgUrl || "";
        const val = prompt("Enter image URL:", cur);
        if (val === null) return;
        setImageFramePhoto(frameBox, val.trim());
      };
      mediaWrap.querySelector(".imgframe-clear-btn").onclick = (e) => {
        e.stopPropagation();
        setImageFramePhoto(frameBox, "");
      };
    }

    const capEl = frameBox.querySelector(".image-frame-caption");
    if (capEl) bindCaptionEditable(capEl);

    if (main) bindFootnoteEditControls(main);
  }

  function syncPhotoMetaFromDom(infobox) {
    if (!pendingEditPhotoMeta || !infobox) return;
    const grpEl = infobox.querySelector("#editablePhotoGroupLabel");
    const ttlEl = infobox.querySelector("#editablePhotoTitle");
    const engEl = infobox.querySelector("#editablePhotoEng");
    if (grpEl) pendingEditPhotoMeta.groupLabel = grpEl.textContent.trim();
    if (ttlEl) pendingEditPhotoMeta.photoTitle = ttlEl.textContent.trim();
    if (engEl) pendingEditPhotoMeta.engName = engEl.textContent.trim();
  }

  function refreshInfoboxPhotoPreview(infobox, infoPayload) {
    const photoWrap = infobox.querySelector(".infobox-photo-wrap");
    if (!photoWrap) return;
    syncPhotoMetaFromDom(infobox);

    const meta = pendingEditPhotoMeta || {
      groupLabel: infoPayload.groupLabel || "GIRL GROUP",
      photoTitle: infoPayload.photoTitle || infoPayload.name || "",
      engName: infoPayload.engName || "",
      isTeam: Boolean(infoPayload.isTeam),
      imagePosition: infoPayload.imagePosition || "center"
    };

    const bar = photoWrap.querySelector(".infobox-photo-edit-bar");
    const urlBox = photoWrap.querySelector("#photoUrlInlineBox");
    const updatedInfo = {
      ...infoPayload,
      name: infobox.querySelector(".infobox-idol-name")?.textContent.trim() || infoPayload.name,
      photoTitle: meta.photoTitle,
      engName: meta.engName,
      groupLabel: meta.groupLabel,
      isTeam: meta.isTeam,
      accent: document.getElementById("infoboxAccentColorInput")?.value || infoPayload.accent,
      imageUrl: pendingEditImageUrl || "",
      imagePosition: meta.imagePosition || "center"
    };

    const hasCustomImage = Boolean(pendingEditImageUrl);
    const stageHtml = `
      <div class="infobox-photo-stage" id="infoboxPhotoStage" title="Click or drag an image to change photo">
        ${svgIdolPortrait(updatedInfo, { hideText: !hasCustomImage })}
        <span class="infobox-photo-drop-hint">📷 Click or Drag Photo</span>
        ${hasCustomImage ? "" : `
          <span class="portrait-edit-badge" id="editablePhotoGroupLabel" contenteditable="true" title="Edit badge label">${escapeHtml(updatedInfo.groupLabel || "GIRL GROUP")}</span>
          <div class="portrait-edit-bottom">
            <div class="portrait-edit-title" id="editablePhotoTitle" contenteditable="true" title="Edit photo title">${escapeHtml(updatedInfo.photoTitle || updatedInfo.name || "")}</div>
            <div class="portrait-edit-sub" id="editablePhotoEng" contenteditable="true" title="Edit photo subtitle">${escapeHtml(updatedInfo.engName || "")}</div>
          </div>
        `}
      </div>
    `;

    const oldStage = photoWrap.querySelector(".infobox-photo-stage");
    const oldMedia = photoWrap.querySelector("svg, img");
    const temp = document.createElement("div");
    temp.innerHTML = stageHtml.trim();
    const newStage = temp.firstElementChild;

    if (oldStage) oldStage.replaceWith(newStage);
    else if (oldMedia) oldMedia.replaceWith(newStage);
    else if (urlBox) photoWrap.insertBefore(newStage, urlBox);
    else if (bar) photoWrap.insertBefore(newStage, bar);

    // Toggle controls visibility based on image mode
    const silBtn = photoWrap.querySelector("#toggleSilhouetteModeBtn");
    const posSel = photoWrap.querySelector("#photoPositionSelect");
    const resetBtn = photoWrap.querySelector("#resetPhotoBtn");
    if (silBtn) {
      silBtn.style.display = hasCustomImage ? "none" : "inline-block";
      silBtn.textContent = meta.isTeam ? "👥 Group Silhouette" : "👤 Solo Silhouette";
    }
    if (posSel) posSel.style.display = hasCustomImage ? "inline-block" : "none";
    if (resetBtn) resetBtn.style.display = hasCustomImage ? "inline-block" : "none";

    // Bind stage interactions
    newStage.onclick = (e) => {
      if (e.target.closest('[contenteditable="true"]')) return;
      document.getElementById("infoboxPhotoFileInput")?.click();
    };
    newStage.ondragover = (e) => {
      e.preventDefault();
      newStage.classList.add("is-dragover");
    };
    newStage.ondragleave = () => {
      newStage.classList.remove("is-dragover");
    };
    newStage.ondrop = async (e) => {
      e.preventDefault();
      newStage.classList.remove("is-dragover");
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith("image/")) {
        const uploadBtn = photoWrap.querySelector("#uploadPhotoFileBtn");
        const hintEl = newStage.querySelector(".infobox-photo-drop-hint");
        try {
          const secureUrl = await uploadImageToCloudinary(file, { button: uploadBtn, statusEl: hintEl });
          pendingEditImageUrl = secureUrl;
          refreshInfoboxPhotoPreview(infobox, infoPayload);
        } catch (_) {}
      }
    };

    const imgEl = newStage.querySelector("img.infobox-photo-img");
    if (imgEl) {
      imgEl.onerror = () => {
        const hint = newStage.querySelector(".infobox-photo-drop-hint");
        if (hint) hint.textContent = "⚠️ Failed to load image (click to re-upload)";
      };
    }

    newStage.querySelectorAll('[contenteditable="true"]').forEach((el) => {
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          el.blur();
        }
      });
      el.addEventListener("input", () => syncPhotoMetaFromDom(infobox));
    });
  }

  function saveFullPageEdits(origTitle, doc) {
    if (doc && doc.acl === "protected") {
      openModal("Permission Denied (ACL)", "This document is ACL-protected. Disable ACL protection from the ⋮ menu or submit an edit request on the Discuss page.");
      return;
    }

    // Flush any pending {text}[n] patterns before serializing
    document.querySelectorAll('#mainCard [contenteditable="true"]').forEach((el) => {
      if (!el.closest("#editableFootnotesSection")) {
        convertBlockCurlyFootnotesFallback(el);
      }
    });

    // 1. Save Site Chrome & Sidebar Trending Edits
    const brandTitleEl = document.getElementById("brandTitleText");
    if (brandTitleEl && brandTitleEl.textContent.trim()) {
      state.siteName = brandTitleEl.textContent.trim();
    }
    const sideTrendEl = document.getElementById("sideTrendingTitle");
    if (sideTrendEl && sideTrendEl.textContent.trim()) {
      state.trendingTitle = sideTrendEl.textContent.trim();
    }
    const sideRecEl = document.getElementById("sideRecentTitle");
    if (sideRecEl && sideRecEl.textContent.trim()) {
      state.recentTitle = sideRecEl.textContent.trim();
    }
    const footerEl = document.getElementById("editableFooter");
    if (footerEl && footerEl.textContent.trim()) {
      state.customFooterHtml = footerEl.innerHTML;
    }
    document.querySelectorAll("[data-trend-idx]").forEach((el) => {
      const idx = Number(el.dataset.trendIdx);
      const val = el.textContent.trim();
      if (state.trending[idx] && val) {
        state.trending[idx].keyword = val;
      }
    });

    // 2. Collect Document Title & Categories
    const docTitleEl = document.getElementById("editableDocTitle");
    const newTitle = (docTitleEl?.textContent || origTitle).trim() || origTitle;
    let docTitleColor = normalizeColorToHex(docTitleEl?.style?.color || "");
    if (!docTitleColor && docTitleEl) {
      const coloredChild = docTitleEl.querySelector("[style*='color'], font[color]");
      if (coloredChild) {
        docTitleColor = normalizeColorToHex(coloredChild.style?.color || coloredChild.getAttribute("color") || "");
      }
    }
    const cats = [...document.querySelectorAll("#editableCatList .edit-cat-text")]
      .map((el) => el.textContent.trim())
      .filter(Boolean);
    const catLine = cats.map((c) => `[[Category:${c}]]`).join("");

    const chunks = [];
    if (catLine) chunks.push(catLine);

    // 3. Collect Idol Navbox
    const navbox = document.querySelector("#editableTopArea .idol-navbox");
    if (navbox) {
      let origNav = {};
      try { origNav = JSON.parse(navbox.dataset.idolNav || "{}"); } catch (_) {}
      const navTitleEl = navbox.querySelector(".idol-navbox-title");
      const navSubEl = navbox.querySelector(".idol-navbox-subhead");
      const navData = {
        title: (navTitleEl ? [...navTitleEl.childNodes].map(inlineNodeToNamumark).join("").trim() : "") || origNav.title || "Group",
        subtitle: navSubEl ? [...navSubEl.childNodes].map(inlineNodeToNamumark).join("").trim() : "",
        accent: document.getElementById("navAccentColorInput")?.value || origNav.accent || "#00a495",
        textColor: document.getElementById("navTextColorInput")?.value || origNav.textColor || "#ffffff",
        logoUrl: pendingEditNavLogoUrl || "",
        isTeam: Boolean(origNav.isTeam),
        members: [...navbox.querySelectorAll(".edit-nav-member-text")].map((el) => el.textContent.trim()).filter(Boolean)
      };
      chunks.push(`{{{#!idol_nav\n${JSON.stringify(navData, null, 2)}\n}}}`);
    }

    // 4. Collect Idol Infobox
    const infobox = document.querySelector("#editableSplitArea .infobox.idol-infobox");
    if (infobox) {
      let origInfo = {};
      try { origInfo = JSON.parse(infobox.dataset.idolInfobox || "{}"); } catch (_) {}
      const rows = [...infobox.querySelectorAll(".infobox-table tbody tr")].map((tr) => {
        const th = tr.querySelector("th");
        const td = [...tr.children].find((el) => el.tagName === "TD" && !el.classList.contains("infobox-row-drag") && !el.classList.contains("infobox-row-actions"));
        if (!th || !td) return null;
        const label = wrapColorNamumark([...th.childNodes].map(inlineNodeToNamumark).join("").trim(), th);
        const value = wrapColorNamumark([...td.childNodes].map(inlineNodeToNamumark).join("").replace(/\u00a0/g, " ").trim(), td);
        return label ? { label, value } : null;
      }).filter(Boolean);

      syncPhotoMetaFromDom(infobox);
      const boxNameEl = infobox.querySelector(".infobox-idol-name");
      const boxSubEl = infobox.querySelector(".infobox-idol-sub");
      const headerNamePlain = boxNameEl?.textContent.trim() || newTitle;
      const headerNameMarkup = boxNameEl ? wrapColorNamumark([...boxNameEl.childNodes].map(inlineNodeToNamumark).join("").trim(), boxNameEl) : newTitle;
      const meta = pendingEditPhotoMeta || {};
      const finalGroupLabel = (meta.groupLabel !== undefined && meta.groupLabel !== "")
        ? meta.groupLabel
        : (origInfo.groupLabel || (meta.isTeam ? "GIRL GROUP" : "K-POP"));
      const finalPhotoTitle = meta.photoTitle && meta.photoTitle !== headerNamePlain ? meta.photoTitle : "";
      const infoData = {
        name: headerNameMarkup || newTitle,
        ...(finalPhotoTitle ? { photoTitle: finalPhotoTitle } : {}),
        subName: boxSubEl ? wrapColorNamumark([...boxSubEl.childNodes].map(inlineNodeToNamumark).join("").trim(), boxSubEl) : (origInfo.subName || ""),
        engName: meta.engName !== undefined ? meta.engName : (origInfo.engName || newTitle.toUpperCase()),
        groupLabel: finalGroupLabel,
        accent: document.getElementById("infoboxAccentColorInput")?.value || origInfo.accent || "#00a495",
        textColor: document.getElementById("infoboxTextColorInput")?.value || origInfo.textColor || "#ffffff",
        logoUrl: pendingEditInfoboxLogoUrl || "",
        isTeam: meta.isTeam !== undefined ? Boolean(meta.isTeam) : Boolean(origInfo.isTeam),
        imageUrl: pendingEditImageUrl || "",
        ...(pendingEditImageUrl ? { imagePosition: meta.imagePosition || "center" } : {}),
        rows
      };
      chunks.push(`{{{#!idol_infobox\n${JSON.stringify(infoData, null, 2)}\n}}}`);
    }

    // 5. Collect Top Non-Navbox Content
    const topArea = document.getElementById("editableTopArea");
    if (topArea) {
      const topClone = topArea.cloneNode(true);
      topClone.querySelectorAll(".idol-navbox").forEach((n) => n.closest(".custom-block-wrap")?.remove() || n.remove());
      const topTxt = blockContainerToNamumark(topClone).trim();
      if (topTxt) chunks.push(topTxt);
    }

    // 6. Collect Sections
    const bodyArea = document.getElementById("editableBodyArea");
    if (bodyArea) {
      const secs = [...bodyArea.querySelectorAll(":scope > .wiki-section-block")];
      if (secs.length > 0) {
        for (const sec of secs) {
          const lvl = Number(sec.dataset.secLevel || 2);
          const eq = "=".repeat(Math.max(2, Math.min(6, lvl)));
          const hEl = sec.querySelector(".wiki-sec-title-text");
          const hTxt = hEl ? (wrapColorNamumark([...hEl.childNodes].map(inlineNodeToNamumark).join("").trim(), hEl) || "Untitled") : "Untitled";
          const bEl = sec.querySelector(".wiki-sec-body");
          const bTxt = bEl ? blockContainerToNamumark(bEl).trim() : "";
          chunks.push(`${eq} ${hTxt} ${eq}\n${bTxt}`);
        }
      } else {
        const freeTxt = blockContainerToNamumark(bodyArea).trim();
        if (freeTxt) chunks.push(freeTxt);
      }
    }

    // 7. Collect Bottom Footnotes
    const fnLines = [...document.querySelectorAll("#editableFootnotesList .footnote-edit-row")]
      .map((row) => {
        const num = (row.dataset.fnNum || "").trim();
        const bodyEl = row.querySelector(".footnote-edit-body");
        const bodyMarkup = bodyEl ? [...bodyEl.childNodes].map(inlineNodeToNamumark).join("").trim() : "";
        return num ? `[^${num}]: ${bodyMarkup}` : "";
      })
      .filter(Boolean);
    if (fnLines.length) chunks.push(fnLines.join("\n"));

    const mainCardEl = document.getElementById("mainCard");
    if (mainCardEl && mainCardEl.dataset.mgridDeleted === "1" && !document.querySelector("#mainCard .member-grid-box")) {
      chunks.push("<!-- no_member_grid -->");
    }
    if (mainCardEl && mainCardEl.dataset.logoFrameDeleted === "1" && !document.querySelector("#mainCard .logo-top-cell, #mainCard .past-logos-box")) {
      chunks.push("<!-- no_logo_showcase -->");
    }
    if (mainCardEl && mainCardEl.dataset.trackCardDeleted === "1" && !document.querySelector("#mainCard .track-card-box")) {
      chunks.push("<!-- no_track_card -->");
    }

    const nextContent = chunks.join("\n\n");
    const summary = (document.getElementById("fullEditSummaryInput")?.value || "").trim() || (doc ? "Inline full-page edit" : "Created new page");
    const ts = nowStr();

    requireAdminAuth(async () => {
      const saveBtn = document.getElementById("fullSaveBtn");
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";
      }

      let targetDoc;
      let renamedFrom = null;
      if (newTitle !== origTitle && doc) {
        renamedFrom = origTitle;
        targetDoc = {
          ...doc,
          title: newTitle,
          titleColor: docTitleColor,
          updatedAt: ts,
          revisions: pruneRevisionsForRtdb([
            ...doc.revisions,
            {
              rev: getLatestRev(doc).rev + 1,
              content: nextContent,
              byteLength: byteLen(nextContent),
              byteDiff: byteLen(nextContent) - getLatestRev(doc).byteLength,
              summary: `${summary} (Renamed: ${origTitle} → ${newTitle})`,
              author: getCurrentAuthor(),
              actionType: "edit",
              createdAt: ts
            }
          ])
        };
      } else if (!state.docs[newTitle]) {
        targetDoc = {
          title: newTitle,
          titleColor: docTitleColor,
          acl: "all",
          stars: 0,
          starredByUser: false,
          updatedAt: ts,
          revisions: [{
            rev: 1,
            content: nextContent,
            byteLength: byteLen(nextContent),
            byteDiff: byteLen(nextContent),
            summary,
            author: getCurrentAuthor(),
            actionType: "create",
            createdAt: ts
          }]
        };
      } else {
        const prev = getLatestRev(state.docs[newTitle]);
        const nextLen = byteLen(nextContent);
        targetDoc = {
          ...state.docs[newTitle],
          titleColor: docTitleColor,
          updatedAt: ts,
          revisions: pruneRevisionsForRtdb([
            ...state.docs[newTitle].revisions,
            {
              rev: prev.rev + 1,
              content: nextContent,
              byteLength: nextLen,
              byteDiff: nextLen - prev.byteLength,
              summary,
              author: getCurrentAuthor(),
              actionType: "edit",
              createdAt: ts
            }
          ])
        };
      }

      try {
        await saveDocToRtdb(targetDoc, renamedFrom);
        await saveMetaToRtdb();
        if (renamedFrom) delete state.docs[renamedFrom];
        state.docs[newTitle] = targetDoc;

        isPageEditMode = false;
        document.body.classList.remove("is-page-editing");
        cleanupChromeEditable();
        saveState();
        renderSidebar();
        openDoc(newTitle, { ignoreRedirect: true });
        showToast("Saved!");
      } catch (err) {
        console.error("Realtime Database save failed:", err);
        openModal("Save Failed", `An error occurred while saving to Firebase Realtime Database.<br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`);
      } finally {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = "💾 Save All";
        }
      }
    });
  }

  /* ---------------- Raw Namumark Source Editor ---------------- */
  function renderSourceEditView(title, query) {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    cleanupChromeEditable();

    const main = document.getElementById("mainCard");
    if (main) {
      main.dataset.mgridDeleted = "";
      main.dataset.logoFrameDeleted = "";
      main.dataset.trackCardDeleted = "";
    }
    const doc = state.docs[title];
    const secParam = query.get("section");
    const initialContent = doc ? getLatestRev(doc).content : createIdolTeamTemplate(title);
    const siteName = state.siteName || "Badawiki";

    document.title = `${title} (Source Edit) - ${siteName}`;
    main.innerHTML = `
      ${renderDocHeader(title, "source", doc)}
      ${doc && doc.acl === "protected" ? `<div class="redirect-banner">This document is <strong>ACL Protected</strong>. (Disable ACL in the ⋮ menu or use <a data-nav="${escapeHtml(title)}" data-view="discuss">Edit Request Discuss</a>.)</div>` : ""}
      <div class="subview-tabs">
        <button class="tab-pill active" id="tabEditMode">Markup Source</button>
        <button class="tab-pill" id="tabPreviewMode">Preview</button>
        <button class="btn-xs" id="toFullPageEditBtn" style="margin-left:auto;">⚡ Switch to Inline Page Editor</button>
        ${secParam ? `<span style="font-size:12.5px;color:var(--text-muted);align-self:center;">Section: ${escapeHtml(secParam)}</span>` : ""}
      </div>
      <div id="editorPane">
        <div class="editor-toolbar">
          <button class="tb-btn" data-wrap="'''|'''"><strong>B</strong> Bold</button>
          <button class="tb-btn" data-wrap="''|''"><em>I</em> Italic</button>
          <button class="tb-btn" data-wrap="~~|~~"><del>S</del> Strike</button>
          <button class="tb-btn" data-wrap="[[|]]">Wiki Link</button>
          <button class="tb-btn" data-wrap="{|}[1]">Footnote {text}[1]</button>
          <button class="tb-btn" data-wrap="== | ==">Heading</button>
          <button class="tb-btn" data-wrap="\n> |\n">Quote</button>
          <button class="tb-btn" data-wrap="\n{{{#!folding Fold Title\n|\n}}}\n">Fold</button>
          <button class="tb-btn" data-wrap="\n|| Col 1 || Col 2 ||\n|| Val 1 || Val 2 ||\n">Table</button>
          <button class="tb-btn" data-wrap="[[Category:|]]">Category</button>
        </div>
        <textarea class="wiki-textarea" id="wikiEditorInput">${escapeHtml(initialContent)}</textarea>
      </div>
      <div id="previewPane" style="display:none;border:1px solid var(--border-main);padding:16px;border-radius:4px;min-height:240px;"></div>
      <div style="margin-top:12px;">
        <label style="display:block;font-size:13px;font-weight:700;margin-bottom:4px;">Edit Summary</label>
        <input class="form-input" id="editSummaryInput" type="text" placeholder="Briefly describe your changes (e.g. typo fix, added footnotes)" />
      </div>
      <div style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <span style="font-size:12.5px;color:var(--text-muted);">Author: <strong>${escapeHtml(getCurrentAuthor())}</strong> · Licensed under CC BY-NC-SA 2.0.</span>
        <div style="display:flex;gap:8px;">
          <button class="btn-secondary" id="cancelEditBtn">Cancel</button>
          <button class="btn-primary" id="saveEditBtn" ${doc && doc.acl === "protected" ? 'style="opacity:0.6"' : ""}>Save</button>
        </div>
      </div>
    `;

    bindDocHeaderEvents(title, doc);
    document.getElementById("toFullPageEditBtn").onclick = () => navigateTo(`#/w/${encodeURIComponent(title)}?view=edit`);

    const textarea = document.getElementById("wikiEditorInput");
    document.querySelectorAll(".tb-btn").forEach((btn) => {
      btn.onclick = () => {
        const [prefix, suffix] = btn.dataset.wrap.split("|");
        const start = textarea.selectionStart, end = textarea.selectionEnd;
        const sel = textarea.value.slice(start, end) || "text";
        textarea.value = textarea.value.slice(0, start) + prefix + sel + suffix + textarea.value.slice(end);
        textarea.focus();
      };
    });

    document.getElementById("tabEditMode").onclick = () => {
      document.getElementById("tabEditMode").classList.add("active");
      document.getElementById("tabPreviewMode").classList.remove("active");
      document.getElementById("editorPane").style.display = "block";
      document.getElementById("previewPane").style.display = "none";
    };
    document.getElementById("tabPreviewMode").onclick = () => {
      document.getElementById("tabPreviewMode").classList.add("active");
      document.getElementById("tabEditMode").classList.remove("active");
      document.getElementById("editorPane").style.display = "none";
      const p = parseWikiDocument(textarea.value, title);
      currentFootnotesMap = {};
      p.footnotes.forEach((fn) => { currentFootnotesMap[fn.num] = fn.html; });
      const pane = document.getElementById("previewPane");
      const previewFootnotesHtml = p.footnotes.length
        ? `<div class="footnotes-section"><ul class="footnotes-list">${p.footnotes.map((fn) => `<li class="footnote-list-item" id="fn-item-${escapeHtml(fn.num)}"><a class="footnote-back-num" data-fn-back="${escapeHtml(fn.num)}">[${escapeHtml(fn.num)}]</a><span class="footnote-item-text">${fn.html}</span></li>`).join("")}</ul></div>`
        : "";
      pane.innerHTML = p.topHtml + (p.infoboxHtml || "") + p.bodyHtml + previewFootnotesHtml;
      pane.style.display = "block";
    };

    document.getElementById("cancelEditBtn").onclick = () => openDoc(title, { ignoreRedirect: true });
    document.getElementById("saveEditBtn").onclick = () => {
      if (doc && doc.acl === "protected") {
        openModal("Permission Denied (ACL)", "This document is ACL-protected. Disable ACL in the ⋮ menu or submit an edit request on the Discuss page.");
        return;
      }
      requireAdminAuth(async () => {
        const saveBtn = document.getElementById("saveEditBtn");
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.textContent = "Saving...";
        }
        const nextContent = textarea.value;
        const summary = document.getElementById("editSummaryInput").value.trim() || (doc ? "Edited source" : "Created new page");
        const ts = nowStr();
        let targetDoc;
        if (!state.docs[title]) {
          targetDoc = {
            title,
            acl: "all",
            stars: 0,
            starredByUser: false,
            updatedAt: ts,
            revisions: [{
              rev: 1,
              content: nextContent,
              byteLength: byteLen(nextContent),
              byteDiff: byteLen(nextContent),
              summary,
              author: getCurrentAuthor(),
              actionType: "create",
              createdAt: ts
            }]
          };
        } else {
          const prev = getLatestRev(state.docs[title]);
          const nextLen = byteLen(nextContent);
          targetDoc = {
            ...state.docs[title],
            updatedAt: ts,
            revisions: pruneRevisionsForRtdb([
              ...state.docs[title].revisions,
              {
                rev: prev.rev + 1,
                content: nextContent,
                byteLength: nextLen,
                byteDiff: nextLen - prev.byteLength,
                summary,
                author: getCurrentAuthor(),
                actionType: "edit",
                createdAt: ts
              }
            ])
          };
        }
        try {
          await saveDocToRtdb(targetDoc);
          state.docs[title] = targetDoc;
          saveState();
          renderSidebar();
          openDoc(title, { ignoreRedirect: true });
          showToast("Saved!");
        } catch (err) {
          console.error("Realtime Database save failed:", err);
          openModal("Save Failed", `An error occurred while saving to Firebase Realtime Database.<br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`);
        } finally {
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = "Save";
          }
        }
      });
    };
  }

  function renderHistoryView(title) {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    cleanupChromeEditable();

    const main = document.getElementById("mainCard");
    if (main) {
      main.dataset.mgridDeleted = "";
      main.dataset.logoFrameDeleted = "";
      main.dataset.trackCardDeleted = "";
    }
    const doc = state.docs[title];
    document.title = `${title} (History) - ${state.siteName || "Badawiki"}`;
    if (!doc) {
      renderDocView(title, new URLSearchParams());
      return;
    }
    const revs = [...doc.revisions].reverse();

    main.innerHTML = `
      ${renderDocHeader(title, "history", doc)}
      <div class="subview-tabs">
        <button class="tab-pill active" data-htab="revs">Revisions</button>
        <button class="tab-pill" data-htab="activity">Activity</button>
        <button class="tab-pill" data-htab="title">Title History</button>
        <button class="btn-primary" id="compareSelectedBtn" style="margin-left:auto;padding:5px 12px;">Compare Selected (Diff)</button>
      </div>
      <div id="historyTabBody">
        <table class="history-table">
          <thead>
            <tr>
              <th style="width:52px;">Diff</th>
              <th style="width:54px;">Rev</th>
              <th>Actions</th>
              <th>Change</th>
              <th>Author</th>
              <th>Summary</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            ${revs.map((r, i) => {
              const diffCls = r.byteDiff >= 0 ? "byte-pos" : "byte-neg";
              const diffSign = r.byteDiff >= 0 ? `+${r.byteDiff}` : String(r.byteDiff);
              return `<tr>
                <td>
                  <input type="radio" name="revOld" value="${r.rev}" ${i === Math.min(1, revs.length - 1) ? "checked" : ""}/>
                  <input type="radio" name="revNew" value="${r.rev}" ${i === 0 ? "checked" : ""}/>
                </td>
                <td><strong>r${r.rev}</strong></td>
                <td style="white-space:nowrap;">
                  <a data-nav-rev="${r.rev}">View</a> ·
                  <a data-raw-rev="${r.rev}">RAW</a> ·
                  <a data-blame-rev="${r.rev}">Blame</a>
                  ${i > 0 ? ` · <a data-rollback-rev="${r.rev}">Revert</a>` : ""}
                </td>
                <td class="${diffCls}">${diffSign}</td>
                <td>${escapeHtml(r.author)}</td>
                <td>${escapeHtml(r.summary)}</td>
                <td style="color:var(--text-muted);font-size:12px;">${escapeHtml(r.createdAt)}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;

    bindDocHeaderEvents(title, doc);
    document.querySelectorAll("[data-htab]").forEach((t) => {
      t.onclick = () => {
        document.querySelectorAll("[data-htab]").forEach((x) => x.classList.remove("active"));
        t.classList.add("active");
        if (t.dataset.htab !== "revs") {
          document.getElementById("historyTabBody").innerHTML = `<div style="padding:16px;border:1px solid var(--border-main);border-radius:4px;">${t.dataset.htab === "activity" ? `Current ACL status: <strong>${doc.acl === "protected" ? "Protected" : "Editable by all"}</strong> · Total revisions: ${doc.revisions.length}` : `Page '<strong>${escapeHtml(title)}</strong>' created at: ${doc.revisions[0].createdAt}`}</div>`;
        } else {
          renderHistoryView(title);
        }
      };
    });

    document.getElementById("compareSelectedBtn").onclick = () => {
      const oldR = document.querySelector('input[name="revOld"]:checked')?.value;
      const newR = document.querySelector('input[name="revNew"]:checked')?.value;
      if (oldR && newR) navigateTo(`#/w/${encodeURIComponent(title)}?view=diff&old=${oldR}&new=${newR}`);
    };

    main.querySelectorAll("[data-nav-rev]").forEach((a) => {
      a.onclick = () => navigateTo(`#/w/${encodeURIComponent(title)}?rev=${a.dataset.navRev}`);
    });
    main.querySelectorAll("[data-raw-rev]").forEach((a) => {
      a.onclick = () => {
        const rv = doc.revisions.find((x) => String(x.rev) === a.dataset.rawRev);
        openModal(`r${rv.rev} Raw Source`, `<pre style="white-space:pre-wrap;font-size:12px;max-height:360px;overflow:auto;background:var(--bg-subtle);padding:10px;border:1px solid var(--border-main);">${escapeHtml(rv.content)}</pre>`);
      };
    });
    main.querySelectorAll("[data-blame-rev]").forEach((a) => {
      a.onclick = () => {
        const rv = doc.revisions.find((x) => String(x.rev) === a.dataset.blameRev);
        const lines = rv.content.split(/\r?\n/).slice(0, 60).map((ln) => `<div style="font-family:monospace;font-size:12px;"><span style="color:var(--brand);margin-right:8px;">r${rv.rev} (${escapeHtml(rv.author)})</span>${escapeHtml(ln)}</div>`).join("");
        openModal(`r${rv.rev} Line Blame`, `<div style="max-height:360px;overflow:auto;">${lines}</div>`);
      };
    });
    main.querySelectorAll("[data-rollback-rev]").forEach((a) => {
      a.onclick = () => {
        requireAdminAuth(async () => {
          const target = doc.revisions.find((x) => String(x.rev) === a.dataset.rollbackRev);
          const latest = getLatestRev(doc);
          const ts = nowStr();
          const nextDoc = {
            ...doc,
            updatedAt: ts,
            revisions: pruneRevisionsForRtdb([
              ...doc.revisions,
              {
                rev: latest.rev + 1,
                content: target.content,
                byteLength: target.byteLength,
                byteDiff: target.byteLength - latest.byteLength,
                summary: `Reverted to revision r${target.rev}`,
                author: getCurrentAuthor(),
                actionType: "revert",
                createdAt: ts
              }
            ])
          };
          try {
            await saveDocToRtdb(nextDoc);
            state.docs[title] = nextDoc;
            saveState();
            renderSidebar();
            renderHistoryView(title);
            showToast("Saved!");
          } catch (err) {
            openModal("Save Failed", `An error occurred while saving the revert.<br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`);
          }
        });
      };
    });
  }

  function renderDiffView(title, query) {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    cleanupChromeEditable();

    const main = document.getElementById("mainCard");
    if (main) {
      main.dataset.mgridDeleted = "";
      main.dataset.logoFrameDeleted = "";
      main.dataset.trackCardDeleted = "";
    }
    const doc = state.docs[title];
    if (!doc) return renderDocView(title, new URLSearchParams());
    const oldNum = Number(query.get("old") || 1);
    const newNum = Number(query.get("new") || doc.revisions[doc.revisions.length - 1].rev);
    const rOld = doc.revisions.find((r) => r.rev === oldNum) || doc.revisions[0];
    const rNew = doc.revisions.find((r) => r.rev === newNum) || getLatestRev(doc);
    const ops = computeLineDiff(rOld.content, rNew.content);

    main.innerHTML = `
      ${renderDocHeader(title, "diff", doc)}
      <div class="subview-tabs">
        <span style="font-weight:700;align-self:center;">Compare: r${rOld.rev} → r${rNew.rev}</span>
        <button class="tab-pill active" id="diffInlineBtn">Inline</button>
        <button class="tab-pill" id="diffSplitBtn">Side-by-Side</button>
        <button class="btn-secondary" style="margin-left:auto;" id="backToHistBtn">Back to History</button>
      </div>
      <div id="diffContainer" style="border:1px solid var(--border-main);border-radius:4px;overflow:hidden;"></div>
    `;
    bindDocHeaderEvents(title, doc);
    document.getElementById("backToHistBtn").onclick = () => navigateTo(`#/w/${encodeURIComponent(title)}?view=history`);

    function drawInline() {
      document.getElementById("diffContainer").innerHTML = ops.map((op) => {
        const cls = op.type === "add" ? "diff-add" : op.type === "del" ? "diff-del" : "";
        const prefix = op.type === "add" ? "+ " : op.type === "del" ? "- " : "  ";
        return `<div class="diff-line ${cls}">${prefix}${escapeHtml(op.text)}</div>`;
      }).join("");
    }
    function drawSplit() {
      const left = ops.filter((o) => o.type !== "add").map((op) => `<div class="diff-line ${op.type === "del" ? "diff-del" : ""}">${escapeHtml(op.text)}</div>`).join("");
      const right = ops.filter((o) => o.type !== "del").map((op) => `<div class="diff-line ${op.type === "add" ? "diff-add" : ""}">${escapeHtml(op.text)}</div>`).join("");
      document.getElementById("diffContainer").innerHTML = `<div class="diff-split"><div>${left}</div><div style="border-left:1px solid var(--border-main);">${right}</div></div>`;
    }
    drawInline();
    document.getElementById("diffInlineBtn").onclick = () => {
      document.getElementById("diffInlineBtn").classList.add("active");
      document.getElementById("diffSplitBtn").classList.remove("active");
      drawInline();
    };
    document.getElementById("diffSplitBtn").onclick = () => {
      document.getElementById("diffSplitBtn").classList.add("active");
      document.getElementById("diffInlineBtn").classList.remove("active");
      drawSplit();
    };
  }

  function renderDiscussView(title) {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    cleanupChromeEditable();

    const main = document.getElementById("mainCard");
    if (main) {
      main.dataset.mgridDeleted = "";
      main.dataset.logoFrameDeleted = "";
      main.dataset.trackCardDeleted = "";
    }
    const doc = state.docs[title] || null;
    const threads = state.discussions[title] || [];
    document.title = `${title} (Discuss) - ${state.siteName || "Badawiki"}`;

    main.innerHTML = `
      ${renderDocHeader(title, "discuss", doc)}
      <div style="border:1px solid var(--border-main);padding:14px;border-radius:4px;background:var(--bg-subtle);margin-bottom:16px;">
        <div style="font-weight:700;margin-bottom:8px;">Start New Discussion / Edit Request</div>
        <div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
          <input class="form-input" id="newThreadTopic" placeholder="Enter discussion topic" style="flex:1;min-width:200px;" />
          <select class="form-input" id="newThreadKind" style="width:160px;">
            <option value="normal">Discussion</option>
            <option value="edit_request">Edit Request</option>
          </select>
        </div>
        <textarea class="form-input" id="newThreadComment" rows="3" placeholder="Write the opening comment (Author: ${escapeHtml(getCurrentAuthor())})"></textarea>
        <div style="text-align:right;margin-top:8px;">
          <button class="btn-primary" id="createThreadBtn">Create Thread</button>
        </div>
      </div>

      ${threads.length === 0 ? `<p style="color:var(--text-muted);">No discussions yet.</p>` : threads.map((th) => {
        const stCls = th.status === "open" ? "status-open" : th.status === "paused" ? "status-paused" : "status-closed";
        const stLabel = th.status === "open" ? "Open" : th.status === "paused" ? "Paused" : "Closed";
        return `
          <div class="thread-card">
            <div class="thread-head">
              <div>
                ${th.kind === "edit_request" ? `<span class="pill-badge" style="background:var(--brand);color:#fff;border:0;">Edit Request</span>` : ""}
                ${escapeHtml(th.topic)}
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="status-badge ${stCls}">${stLabel}</span>
                <select class="form-input" data-status-thread="${th.id}" style="width:auto;padding:2px 6px;font-size:12px;">
                  <option value="open" ${th.status === "open" ? "selected" : ""}>Open</option>
                  <option value="paused" ${th.status === "paused" ? "selected" : ""}>Paused</option>
                  <option value="closed" ${th.status === "closed" ? "selected" : ""}>Closed</option>
                </select>
              </div>
            </div>
            ${th.comments.map((c) => `
              <div class="comment-box">
                <div class="comment-meta">
                  <span><strong>#${c.num}</strong> · ${escapeHtml(c.author)}</span>
                  <span>${escapeHtml(c.createdAt)}</span>
                </div>
                <div>${escapeHtml(c.body)}</div>
              </div>
            `).join("")}
            ${th.status !== "closed" ? `
              <div class="comment-box" style="background:var(--bg-subtle);display:flex;gap:8px;">
                <input class="form-input" data-reply-input="${th.id}" placeholder="Write a reply (Author: ${escapeHtml(getCurrentAuthor())})" />
                <button class="btn-primary" data-reply-btn="${th.id}" style="white-space:nowrap;">Post</button>
              </div>
            ` : ""}
          </div>
        `;
      }).join("")}
    `;

    bindDocHeaderEvents(title, doc);
    document.getElementById("createThreadBtn").onclick = async () => {
      const topic = document.getElementById("newThreadTopic").value.trim();
      const body = document.getElementById("newThreadComment").value.trim();
      const kind = document.getElementById("newThreadKind").value;
      if (!topic || !body) return;
      const ts = nowStr();
      if (!state.discussions[title]) state.discussions[title] = [];
      state.discussions[title].unshift({
        id: "d_" + Date.now(),
        topic,
        kind,
        status: "open",
        createdAt: ts,
        updatedAt: ts,
        comments: [{ num: 1, author: getCurrentAuthor(), body, createdAt: ts }]
      });
      saveState();
      try {
        await saveDiscussionToRtdb(title);
      } catch (err) {
        console.error("Discussion save failed:", err);
      }
      renderDiscussView(title);
    };

    main.querySelectorAll("[data-status-thread]").forEach((sel) => {
      sel.onchange = async () => {
        const th = (state.discussions[title] || []).find((x) => x.id === sel.dataset.statusThread);
        if (th) {
          th.status = sel.value;
          th.updatedAt = nowStr();
          saveState();
          try {
            await saveDiscussionToRtdb(title);
          } catch (err) {
            console.error("Discussion status save failed:", err);
          }
          renderDiscussView(title);
        }
      };
    });

    main.querySelectorAll("[data-reply-btn]").forEach((btn) => {
      btn.onclick = async () => {
        const tid = btn.dataset.replyBtn;
        const input = main.querySelector(`[data-reply-input="${tid}"]`);
        const body = input.value.trim();
        if (!body) return;
        const th = (state.discussions[title] || []).find((x) => x.id === tid);
        if (th) {
          const ts = nowStr();
          th.comments.push({ num: th.comments.length + 1, author: getCurrentAuthor(), body, createdAt: ts });
          th.updatedAt = ts;
          saveState();
          try {
            await saveDiscussionToRtdb(title);
          } catch (err) {
            console.error("Discussion reply save failed:", err);
          }
          renderDiscussView(title);
        }
      };
    });
  }

  function renderSearchView(query) {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    cleanupChromeEditable();

    const q = (query.get("q") || "").trim();
    const main = document.getElementById("mainCard");
    if (main) {
      main.dataset.mgridDeleted = "";
      main.dataset.logoFrameDeleted = "";
      main.dataset.trackCardDeleted = "";
    }
    document.title = `Search: ${q} - ${state.siteName || "Badawiki"}`;
    const matches = [];
    for (const [title, doc] of Object.entries(state.docs)) {
      const text = getLatestRev(doc).content;
      if (title.toLowerCase().includes(q.toLowerCase()) || text.toLowerCase().includes(q.toLowerCase())) {
        const snippet = text
          .replace(/\{\{\{#!(idol_nav|idol_infobox|member_grid|logo_showcase|track_card|image_frame)\r?\n[\s\S]*?\r?\n\}\}\}/g, "")
          .replace(/\{\{\{#![^\}]+\}\}\}/g, "")
          .replace(/\[\[(?:Category|분류):[^\]]+\]\]/gi, "")
          .trim()
          .slice(0, 140);
        matches.push({ title, snippet, updatedAt: doc.updatedAt });
      }
    }
    main.innerHTML = `
      <h1 style="margin-top:0;">Search Results: '${escapeHtml(q)}'</h1>
      <div style="margin-bottom:14px;padding:10px 14px;border:1px solid var(--border-main);border-radius:4px;background:var(--bg-subtle);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <span>${state.docs[q] ? `Exact match: <a data-nav="${escapeHtml(q)}"><strong>${escapeHtml(q)}</strong></a>` : `<strong>'${escapeHtml(q)}'</strong> does not exist yet.`}</span>
        ${!state.docs[q] && q ? `<button class="btn-primary" id="searchCreateBtn">Create '${escapeHtml(q)}' Group Page</button>` : ""}
      </div>
      ${matches.length === 0 ? `<p style="color:var(--text-muted);">No matching documents found.</p>` : matches.map((m) => `
        <div style="padding:10px 0;border-bottom:1px solid var(--border-light);">
          <div style="font-size:16px;font-weight:700;"><a data-nav="${escapeHtml(m.title)}">${escapeHtml(m.title)}</a></div>
          <div style="font-size:13px;color:var(--text-muted);margin-top:3px;">${escapeHtml(m.snippet)}...</div>
        </div>
      `).join("")}
    `;
    const btn = document.getElementById("searchCreateBtn");
    if (btn) btn.onclick = () => requireAdminAuth(() => navigateTo(`#/w/${encodeURIComponent(q)}?view=edit&template=team`));
  }

  function renderRecentChangesPage(query) {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    cleanupChromeEditable();

    const main = document.getElementById("mainCard");
    if (main) {
      main.dataset.mgridDeleted = "";
      main.dataset.logoFrameDeleted = "";
      main.dataset.trackCardDeleted = "";
    }
    document.title = `Recent Changes - ${state.siteName || "Badawiki"}`;
    const filter = query.get("type") || "all";
    const all = [];
    for (const [title, doc] of Object.entries(state.docs)) {
      for (const r of doc.revisions) all.push({ title, ...r });
    }
    all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const filtered = filter === "all" ? all : all.filter((r) => r.actionType === filter);

    main.innerHTML = `
      <h1 style="margin-top:0;">Recent Changes</h1>
      <div class="subview-tabs">
        ${[["all", "All"], ["edit", "Edit"], ["create", "Create"], ["revert", "Revert"]].map(([k, lb]) => `<button class="tab-pill ${filter === k ? "active" : ""}" data-rc-filter="${k}">${lb}</button>`).join("")}
      </div>
      <table class="history-table">
        <thead><tr><th>Document</th><th>Action</th><th>Change</th><th>Author</th><th>Summary</th><th>Time</th></tr></thead>
        <tbody>
          ${filtered.slice(0, 50).map((r) => `<tr>
            <td><a data-nav="${escapeHtml(r.title)}"><strong>${escapeHtml(r.title)}</strong></a></td>
            <td>${r.actionType === "create" ? "Create" : r.actionType === "revert" ? "Revert" : "Edit"}</td>
            <td class="${r.byteDiff >= 0 ? "byte-pos" : "byte-neg"}">${r.byteDiff >= 0 ? "+" + r.byteDiff : r.byteDiff}</td>
            <td>${escapeHtml(r.author)}</td>
            <td>${escapeHtml(r.summary)}</td>
            <td style="color:var(--text-muted);font-size:12px;">${relativeTime(r.createdAt)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    `;
    main.querySelectorAll("[data-rc-filter]").forEach((b) => {
      b.onclick = () => navigateTo(`#/RecentChanges?type=${b.dataset.rcFilter}`);
    });
  }

  function renderRecentDiscussPage(query) {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    cleanupChromeEditable();

    const main = document.getElementById("mainCard");
    if (main) {
      main.dataset.mgridDeleted = "";
      main.dataset.logoFrameDeleted = "";
      main.dataset.trackCardDeleted = "";
    }
    document.title = `Recent Discussions - ${state.siteName || "Badawiki"}`;
    const filter = query.get("status") || "all";
    const rows = [];
    for (const [title, list] of Object.entries(state.discussions)) {
      for (const d of list) rows.push({ title, ...d });
    }
    rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const filtered = filter === "all" ? rows : rows.filter((d) => d.status === filter);

    main.innerHTML = `
      <h1 style="margin-top:0;">Recent Discussions</h1>
      <div class="subview-tabs">
        ${[["all", "All"], ["open", "Open"], ["paused", "Paused"], ["closed", "Closed"]].map(([k, lb]) => `<button class="tab-pill ${filter === k ? "active" : ""}" data-rd-filter="${k}">${lb}</button>`).join("")}
      </div>
      ${filtered.map((d) => {
        const stCls = d.status === "open" ? "status-open" : d.status === "paused" ? "status-paused" : "status-closed";
        const stLabel = d.status === "open" ? "Open" : d.status === "paused" ? "Paused" : "Closed";
        return `<div style="padding:10px 0;border-bottom:1px solid var(--border-light);display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <div>
            <span class="status-badge ${stCls}" style="margin-right:6px;">${stLabel}</span>
            <a data-nav="${escapeHtml(d.title)}" data-view="discuss"><strong>${escapeHtml(d.title)}</strong> - ${escapeHtml(d.topic)}</a>
          </div>
          <span style="font-size:12px;color:var(--text-muted);white-space:nowrap;">${relativeTime(d.updatedAt)}</span>
        </div>`;
      }).join("") || `<p style="color:var(--text-muted);">No discussions found in this state.</p>`}
    `;
    main.querySelectorAll("[data-rd-filter]").forEach((b) => {
      b.onclick = () => navigateTo(`#/RecentDiscuss?status=${b.dataset.rdFilter}`);
    });
  }

  function renderSpecialPage(kind, query) {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    cleanupChromeEditable();

    const main = document.getElementById("mainCard");
    if (main) {
      main.dataset.mgridDeleted = "";
      main.dataset.logoFrameDeleted = "";
      main.dataset.trackCardDeleted = "";
    }
    const titles = Object.keys(state.docs);

    if (kind === "backlinks") {
      const target = query.get("target") || getLatestEditedDocTitle() || DEFAULT_DOC;
      const links = getBacklinks(target);
      main.innerHTML = `<h1 style="margin-top:0;">Pages Linking Here: ${escapeHtml(target)}</h1>
        <p><a data-nav="${escapeHtml(target)}">← Back to document</a></p>
        <ul>${links.length ? links.map((l) => `<li><a data-nav="${escapeHtml(l.title)}">${escapeHtml(l.title)}</a> ${l.isRedirect ? '<span class="pill-badge">Redirect</span>' : ""}</li>`).join("") : "<li>No backlinks found.</li>"}</ul>`;
      return;
    }
    if (kind === "needed") {
      const missing = new Set();
      for (const doc of Object.values(state.docs)) {
        for (const link of extractInternalLinks(getLatestRev(doc).content)) {
          if (!state.docs[link]) missing.add(link);
        }
      }
      main.innerHTML = `<h1 style="margin-top:0;">Wanted Pages</h1>
        <ul>${[...missing].map((m) => `<li><a class="wiki-missing" data-nav="${escapeHtml(m)}">${escapeHtml(m)}</a></li>`).join("") || "<li>None</li>"}</ul>`;
      return;
    }
    if (kind === "orphaned") {
      const orphaned = titles.filter((t) => t !== "Badawiki:Main" && t !== "바다위키:대문" && getBacklinks(t).length === 0);
      main.innerHTML = `<h1 style="margin-top:0;">Orphaned Pages</h1><ul>${orphaned.map((t) => `<li><a data-nav="${escapeHtml(t)}">${escapeHtml(t)}</a></li>`).join("")}</ul>`;
      return;
    }
    if (kind === "uncategorized") {
      const uncat = titles.filter((t) => extractCategories(getLatestRev(state.docs[t]).content).length === 0);
      main.innerHTML = `<h1 style="margin-top:0;">Uncategorized Pages</h1><ul>${uncat.map((t) => `<li><a data-nav="${escapeHtml(t)}">${escapeHtml(t)}</a></li>`).join("") || "<li>All pages are categorized.</li>"}</ul>`;
      return;
    }
    if (kind === "short" || kind === "long") {
      const sorted = [...titles].sort((a, b) => {
        const la = getLatestRev(state.docs[a]).byteLength;
        const lb = getLatestRev(state.docs[b]).byteLength;
        return kind === "short" ? la - lb : lb - la;
      });
      main.innerHTML = `<h1 style="margin-top:0;">${kind === "short" ? "Short Pages" : "Long Pages"}</h1>
        <ul>${sorted.map((t) => `<li><a data-nav="${escapeHtml(t)}">${escapeHtml(t)}</a> <span style="color:var(--text-muted);">(${getLatestRev(state.docs[t]).byteLength} bytes)</span></li>`).join("")}</ul>`;
      return;
    }
    if (kind === "old") {
      const sorted = [...titles].sort((a, b) => state.docs[a].updatedAt.localeCompare(state.docs[b].updatedAt));
      main.innerHTML = `<h1 style="margin-top:0;">Oldest Edited Pages</h1>
        <ul>${sorted.map((t) => `<li><a data-nav="${escapeHtml(t)}">${escapeHtml(t)}</a> <span style="color:var(--text-muted);">(${escapeHtml(state.docs[t].updatedAt)})</span></li>`).join("")}</ul>`;
      return;
    }
    if (kind === "categories") {
      const catMap = {};
      for (const [t, doc] of Object.entries(state.docs)) {
        for (const c of extractCategories(getLatestRev(doc).content)) {
          if (!catMap[c]) catMap[c] = [];
          catMap[c].push(t);
        }
      }
      const selCat = query.get("cat");
      if (selCat) {
        main.innerHTML = `<h1 style="margin-top:0;">Category:${escapeHtml(selCat)}</h1>
          <ul>${(catMap[selCat] || []).map((t) => `<li><a data-nav="${escapeHtml(t)}">${escapeHtml(t)}</a></li>`).join("")}</ul>`;
        return;
      }
      main.innerHTML = `<h1 style="margin-top:0;">Categories</h1>
        <ul>${Object.entries(catMap).map(([c, list]) => `<li><a data-special-cat="${escapeHtml(c)}">${escapeHtml(c)}</a> (${list.length})</li>`).join("")}</ul>`;
      return;
    }
    if (kind === "favorites") {
      const favs = titles.filter((t) => state.docs[t].starredByUser);
      main.innerHTML = `<h1 style="margin-top:0;">Starred Documents</h1>
        <ul>${favs.length ? favs.map((t) => `<li><a data-nav="${escapeHtml(t)}">${escapeHtml(t)}</a></li>`).join("") : "<li>No starred documents yet.</li>"}</ul>`;
      return;
    }
    if (kind === "license") {
      const totalRevs = Object.values(state.docs).reduce((s, d) => s + d.revisions.length, 0);
      main.innerHTML = `<h1 style="margin-top:0;">Wiki Statistics &amp; License</h1>
        <ul>
          <li>Total Pages: <strong>${titles.length}</strong></li>
          <li>Total Revisions: <strong>${totalRevs}</strong></li>
          <li>Content License: <strong>CC BY-NC-SA 2.0</strong></li>
          <li>Skin Theme: <strong>espejo</strong> (Light / Dark / Black Mode)</li>
        </ul>
        <button class="btn-secondary" id="resetWikiDataBtn" style="margin-top:10px;">Reset to Initial Seed Data</button>`;
      document.getElementById("resetWikiDataBtn").onclick = () => {
        requireAdminAuth(async () => {
          try {
            const init = createInitialState();
            if (rtdb) {
              await seedRtdbFromInitial(init);
            }
            localStorage.removeItem(STORAGE_KEY);
            state = {
              ...init,
              user: state.user,
              settings: state.settings
            };
            saveState();
            applyTheme();
            renderSidebar();
            const homeTitle = getLatestEditedDocTitle();
            if (homeTitle) openDoc(homeTitle);
            else navigateTo("#/");
            showToast("Saved!");
          } catch (err) {
            openModal("Reset Failed", `An error occurred while resetting Realtime Database.<br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`);
          }
        });
      };
      return;
    }
    const shuffled = [...titles].sort(() => Math.random() - 0.5).slice(0, 20);
    main.innerHTML = `<h1 style="margin-top:0;">RandomPage</h1><ul>${shuffled.map((t) => `<li><a data-nav="${escapeHtml(t)}">${escapeHtml(t)}</a></li>`).join("")}</ul>`;
  }

  /* ---------------- Event Binding & Routing ---------------- */
  function bindDocHeaderEvents(title, doc) {
    const starBtn = document.getElementById("starDocBtn");
    if (starBtn && doc) {
      starBtn.onclick = async () => {
        const starredSet = getStarredSet();
        doc.starredByUser = !doc.starredByUser;
        if (doc.starredByUser) starredSet.add(title);
        else starredSet.delete(title);
        saveStarredSet(starredSet);
        doc.stars = Math.max(0, Number(doc.stars || 0) + (doc.starredByUser ? 1 : -1));
        saveState();
        route();
        try {
          await saveDocToRtdb(doc);
        } catch (err) {
          console.error("Failed to save star:", err);
        }
      };
    }
    const editBtn = document.getElementById("editDocBtn");
    if (editBtn) {
      editBtn.onclick = () => {
        if (isPageEditMode) {
          saveFullPageEdits(title, doc);
        } else {
          requireAdminAuth(() => navigateTo(`#/w/${encodeURIComponent(title)}?view=edit`));
        }
      };
    }
    const discussBtn = document.getElementById("discussDocBtn");
    if (discussBtn) discussBtn.onclick = () => navigateTo(`#/w/${encodeURIComponent(title)}?view=discuss`);
    const histBtn = document.getElementById("historyDocBtn");
    if (histBtn) histBtn.onclick = () => navigateTo(`#/w/${encodeURIComponent(title)}?view=history`);

    const moreBtn = document.getElementById("moreDocMenuBtn");
    const moreDrop = document.getElementById("docMoreDropdown");
    if (moreBtn && moreDrop) {
      moreBtn.onclick = (e) => {
        e.stopPropagation();
        moreDrop.classList.toggle("open");
      };
      document.getElementById("actNewTeamBtn").onclick = () => requireAdminAuth(() => openNewIdolModal());
      document.getElementById("actSourceEditBtn").onclick = () => requireAdminAuth(() => navigateTo(`#/w/${encodeURIComponent(title)}?view=source`));
      document.getElementById("actBacklinksBtn").onclick = () => navigateTo(`#/Special:backlinks?target=${encodeURIComponent(title)}`);
      document.getElementById("actRawBtn").onclick = () => {
        if (!doc) return;
        openModal(`${title} Raw Source (RAW)`, `<pre style="white-space:pre-wrap;font-size:12px;max-height:360px;overflow:auto;background:var(--bg-subtle);padding:10px;border:1px solid var(--border-main);">${escapeHtml(getLatestRev(doc).content)}</pre>`);
      };
      document.getElementById("actAclBtn").onclick = () => {
        if (!doc) return;
        requireAdminAuth(async () => {
          doc.acl = doc.acl === "protected" ? "all" : "protected";
          try {
            await saveDocToRtdb(doc);
            saveState();
            route();
            showToast("Saved!");
          } catch (err) {
            openModal("Save Failed", `An error occurred while saving ACL settings.<br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`);
          }
        });
      };
    }
  }

  function openNewIdolModal() {
    openModal("Create New Idol Group / Member Page", `
      <p style="margin-top:0;">Enter the name of the idol group (or solo member). Categories, infobox, member grid, and TOC are created automatically and opened in inline edit mode.</p>
      <div style="margin-bottom:10px;">
        <label style="display:block;font-weight:700;margin-bottom:4px;">Template</label>
        <select class="form-input" id="newIdolTemplateType">
          <option value="team" selected>Idol Group (Girl Group) Template</option>
          <option value="idol">Solo Member Template</option>
        </select>
      </div>
      <div style="margin-bottom:12px;">
        <label style="display:block;font-weight:700;margin-bottom:4px;">Name</label>
        <input class="form-input" id="newIdolNameInput" placeholder="e.g. NMIXX, ILLIT, BABYMONSTER, My Group" />
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button class="btn-primary" id="confirmNewIdolBtn">Create &amp; Start Editing</button>
      </div>
    `);
    document.getElementById("confirmNewIdolBtn").onclick = () => {
      const name = document.getElementById("newIdolNameInput").value.trim();
      const tpl = document.getElementById("newIdolTemplateType").value || "team";
      if (!name) return;
      closeModal();
      navigateTo(`#/w/${encodeURIComponent(name)}?view=edit&template=${tpl}`);
    };
  }

  function openModal(title, bodyHtml, onCancel = null) {
    document.querySelectorAll(".dropdown-menu").forEach((m) => m.classList.remove("open"));
    modalCancelHandler = typeof onCancel === "function" ? onCancel : null;
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = bodyHtml;
    document.getElementById("appModal").classList.add("open");
  }
  function closeModal(triggerCancel = false) {
    document.getElementById("appModal").classList.remove("open");
    const cb = modalCancelHandler;
    modalCancelHandler = null;
    if (triggerCancel && cb) cb();
  }

  let fnHideTimer = null;
  function showFootnotePopover(fnRef) {
    if (!state.settings.footnotePopup) return;
    if (fnHideTimer) {
      clearTimeout(fnHideTimer);
      fnHideTimer = null;
    }
    const pop = document.getElementById("footnotePopover");
    const num = fnRef.dataset.fnNum || "";
    const formattedBody = num && Object.prototype.hasOwnProperty.call(currentFootnotesMap, num)
      ? currentFootnotesMap[num]
      : formatInlinePlainMarkup(fnRef.dataset.fn || "");
    const numPrefix = num ? `<span class="footnote-popover-num">[${escapeHtml(num)}]</span> ` : "";
    pop.innerHTML = `${numPrefix}${formattedBody || `<span style="color:var(--text-muted);">(No footnote description)</span>`}`;
    const rect = fnRef.getBoundingClientRect();
    const maxLeft = Math.max(12, window.innerWidth - 416);
    pop.style.left = Math.max(12, Math.min(maxLeft, rect.left)) + "px";
    pop.style.top = (rect.bottom + 8) + "px";
    pop.classList.add("open");
  }

  function scheduleHideFootnotePopover() {
    if (fnHideTimer) clearTimeout(fnHideTimer);
    fnHideTimer = setTimeout(() => {
      const pop = document.getElementById("footnotePopover");
      if (pop) pop.classList.remove("open");
    }, 180);
  }

  function route() {
    const rawHash = window.location.hash || "#/";
    const [pathPart, queryPart] = rawHash.slice(1).split("?");
    const query = new URLSearchParams(queryPart || "");

    document.querySelectorAll(".dropdown-menu").forEach((m) => m.classList.remove("open"));
    document.getElementById("footnotePopover").classList.remove("open");

    if (isInitialLoading) {
      const main = document.getElementById("mainCard");
    if (main) {
      main.dataset.mgridDeleted = "";
      main.dataset.logoFrameDeleted = "";
      main.dataset.trackCardDeleted = "";
    }
      if (main) {
        main.innerHTML = `<div class="loading-state-box">Loading wiki pages from Firebase Realtime Database...</div>`;
      }
      return;
    }

    if (pathPart === "/RecentChanges") return renderRecentChangesPage(query);
    if (pathPart === "/RecentDiscuss") return renderRecentDiscussPage(query);
    if (pathPart === "/Search") return renderSearchView(query);
    if (pathPart.startsWith("/Special:")) return renderSpecialPage(pathPart.slice(9), query);

    let title = null;
    if (pathPart.startsWith("/w/")) {
      title = decodeURIComponent(pathPart.slice(3));
    } else {
      title = getLatestEditedDocTitle();
      if (!title) {
        return renderEmptyWikiWelcomeView();
      }
    }

    const view = query.get("view") || "view";
    if ((view === "edit" || view === "source") && !isAdminAuthenticated()) {
      renderDocView(title, query);
      requireAdminAuth(
        () => route(),
        () => openDoc(title, { ignoreRedirect: true })
      );
      return;
    }
    if (view === "edit") return renderFullPageEditView(title, query);
    if (view === "source") return renderSourceEditView(title, query);
    if (view === "history") return renderHistoryView(title);
    if (view === "diff") return renderDiffView(title, query);
    if (view === "discuss") return renderDiscussView(title);
    return renderDocView(title, query);
  }

  document.addEventListener("selectionchange", () => {
    if (!isPageEditMode) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return;
    const anchor = sel.anchorNode;
    const el = anchor ? (anchor.nodeType === 1 ? anchor : anchor.parentElement) : null;
    if (el && el.closest('[contenteditable="true"]')) {
      lastEditableRange = sel.getRangeAt(0).cloneRange();
    }
  });

  document.addEventListener("mouseover", (e) => {
    if (isPageEditMode) return;
    const fnRef = e.target.closest(".footnote-ref");
    if (fnRef) {
      showFootnotePopover(fnRef);
      return;
    }
    if (e.target.closest("#footnotePopover")) {
      if (fnHideTimer) {
        clearTimeout(fnHideTimer);
        fnHideTimer = null;
      }
    }
  });

  document.addEventListener("mouseout", (e) => {
    if (isPageEditMode) return;
    const fromFn = e.target.closest(".footnote-ref, #footnotePopover");
    const toFn = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest(".footnote-ref, #footnotePopover") : null;
    if (fromFn && !toFn) {
      scheduleHideFootnotePopover();
    }
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".nav-dropdown-wrap")) {
      document.querySelectorAll(".dropdown-menu").forEach((m) => m.classList.remove("open"));
    }
    if (!e.target.closest(".footnote-ref") && !e.target.closest("#footnotePopover")) {
      document.getElementById("footnotePopover").classList.remove("open");
    }

    // In Full-Page Edit Mode, clicking editable text or links inside content/sidebar/brand edits them instead of navigating away
    if (isPageEditMode && e.target.closest('[contenteditable="true"]')) {
      if (e.target.closest("#brandHomeLink")) e.preventDefault();
      return;
    }

    const navEl = e.target.closest("[data-nav]");
    if (navEl) {
      e.preventDefault();
      const view = navEl.dataset.view;
      if (view) navigateTo(`#/w/${encodeURIComponent(navEl.dataset.nav)}?view=${view}`);
      else openDoc(navEl.dataset.nav);
      return;
    }

    const redirRaw = e.target.closest("[data-nav-raw-redir]");
    if (redirRaw) {
      e.preventDefault();
      navigateTo(`#/w/${encodeURIComponent(redirRaw.dataset.navRawRedir)}?view=source`);
      return;
    }

    const spBtn = e.target.closest("[data-special]");
    if (spBtn) {
      e.preventDefault();
      navigateTo(`#/Special:${spBtn.dataset.special}`);
      return;
    }

    const spCat = e.target.closest("[data-special-cat]");
    if (spCat) {
      e.preventDefault();
      navigateTo(`#/Special:categories?cat=${encodeURIComponent(spCat.dataset.specialCat)}`);
      return;
    }

    const foldTrig = e.target.closest("[data-fold-target]");
    if (foldTrig) {
      if (isPageEditMode && foldTrig.isContentEditable) return;
      const target = document.getElementById(foldTrig.dataset.foldTarget);
      if (target) target.classList.toggle("open");
      return;
    }

    const ytStage = e.target.closest(".track-card-video-stage");
    if (ytStage && !isPageEditMode) {
      const vid = ytStage.dataset.ytId;
      if (vid && ytStage.parentElement) {
        ytStage.parentElement.innerHTML = `<iframe class="track-card-iframe" src="https://www.youtube.com/embed/${encodeURIComponent(vid)}?autoplay=1&rel=0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      }
      return;
    }

    const secEdit = e.target.closest("[data-sec-edit]");
    if (secEdit) {
      e.stopPropagation();
      const curTitle = decodeURIComponent((window.location.hash.split("/w/")[1] || "").split("?")[0] || "") || getLatestEditedDocTitle() || DEFAULT_DOC;
      requireAdminAuth(() => navigateTo(`#/w/${encodeURIComponent(curTitle)}?view=edit&section=${encodeURIComponent(secEdit.dataset.secEdit)}`));
      return;
    }

    const secToggle = e.target.closest("[data-sec-toggle]");
    if (secToggle && !isPageEditMode) {
      const body = document.getElementById(secToggle.dataset.secToggle);
      if (body) {
        const collapsed = body.classList.toggle("collapsed");
        const chev = secToggle.querySelector(".sec-chevron");
        if (chev) chev.textContent = collapsed ? ">" : "⌄";
      }
      return;
    }

    const scrollTarget = e.target.closest("[data-scroll-to]");
    if (scrollTarget) {
      e.preventDefault();
      const el = document.getElementById(scrollTarget.dataset.scrollTo);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    const fnBack = e.target.closest("[data-fn-back]");
    if (fnBack) {
      e.preventDefault();
      const num = fnBack.dataset.fnBack;
      const refEl = document.getElementById(`fn-ref-${num}`) || document.querySelector(`.footnote-ref[data-fn-num="${num}"]`);
      if (refEl) {
        refEl.scrollIntoView({ behavior: "smooth", block: "center" });
        refEl.classList.add("footnote-highlight");
        setTimeout(() => refEl.classList.remove("footnote-highlight"), 1400);
      }
      return;
    }

    const fnRef = e.target.closest(".footnote-ref");
    if (fnRef) {
      e.preventDefault();
      const num = fnRef.dataset.fnNum || "";
      document.getElementById("footnotePopover").classList.remove("open");
      if (isPageEditMode && num) {
        const row = [...document.querySelectorAll("#editableFootnotesList .footnote-edit-row")].find((r) => r.dataset.fnNum === num);
        if (row) {
          row.scrollIntoView({ behavior: "smooth", block: "center" });
          const bodyEl = row.querySelector(".footnote-edit-body");
          if (bodyEl) bodyEl.focus();
        }
        return;
      }
      if (num) {
        const targetItem = document.getElementById(`fn-item-${num}`);
        if (targetItem) {
          targetItem.scrollIntoView({ behavior: "smooth", block: "center" });
          targetItem.classList.add("footnote-highlight");
          setTimeout(() => targetItem.classList.remove("footnote-highlight"), 1400);
          return;
        }
      }
      showFootnotePopover(fnRef);
    }
  });

  const brandHomeEl = document.getElementById("brandHomeLink");
  if (brandHomeEl) {
    brandHomeEl.onclick = (e) => {
      if (isPageEditMode) {
        e.preventDefault();
        return;
      }
      e.preventDefault();
      if (window.location.hash === "#/" || window.location.hash === "" || window.location.hash === "#") {
        route();
      } else {
        navigateTo("#/");
      }
    };
  }

  document.getElementById("navRecentChangesBtn").onclick = () => navigateTo("#/RecentChanges");
  document.getElementById("navRecentDiscussBtn").onclick = () => navigateTo("#/RecentDiscuss");
  document.getElementById("specialMenuToggle").onclick = (e) => {
    e.stopPropagation();
    document.getElementById("specialDropdown").classList.toggle("open");
  };
  document.getElementById("userMenuToggle").onclick = (e) => {
    e.stopPropagation();
    const adminTag = isAdminAuthenticated() ? " · Admin Verified" : "";
    document.getElementById("userStatusLabel").textContent = (state.user.loggedIn ? `Signed in: ${state.user.name}` : `Guest (${state.user.name})`) + adminTag;
    const lockBtn = document.getElementById("adminLockBtn");
    if (lockBtn) lockBtn.style.display = isAdminAuthenticated() ? "flex" : "none";
    document.getElementById("userDropdown").classList.toggle("open");
  };
  const adminLockBtn = document.getElementById("adminLockBtn");
  if (adminLockBtn) {
    adminLockBtn.onclick = () => {
      setAdminAuthenticated(false);
      document.getElementById("userDropdown").classList.remove("open");
      showToast("Admin session locked");
      if (isPageEditMode || document.getElementById("wikiEditorInput")) {
        route();
      }
    };
  }
  document.getElementById("randomDocBtn").onclick = () => {
    const titles = Object.keys(state.docs);
    if (!titles.length) {
      navigateTo("#/");
      return;
    }
    openDoc(titles[Math.floor(Math.random() * titles.length)]);
  };

  const searchInput = document.getElementById("globalSearchInput");
  const acList = document.getElementById("autocompleteList");

  function updateAutocomplete() {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) {
      acList.classList.remove("open");
      return;
    }
    const matched = Object.keys(state.docs)
      .filter((t) => t.toLowerCase().includes(q))
      .slice(0, 8);
    if (!matched.length) {
      acList.classList.remove("open");
      return;
    }
    acList.innerHTML = matched.map((t) => {
      const { namespace } = splitTitle(t);
      return `<div class="autocomplete-item" data-ac-title="${escapeHtml(t)}">
        <span>${escapeHtml(t)}</span>
        <span class="autocomplete-ns">${escapeHtml(namespace)}</span>
      </div>`;
    }).join("");
    acList.classList.add("open");
  }

  searchInput.addEventListener("input", updateAutocomplete);
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      acList.classList.remove("open");
      const q = searchInput.value.trim();
      if (!q) return;
      recordSearch(q);
      if (state.docs[q]) openDoc(q);
      else navigateTo(`#/Search?q=${encodeURIComponent(q)}`);
    }
  });
  acList.addEventListener("click", (e) => {
    const item = e.target.closest("[data-ac-title]");
    if (item) {
      acList.classList.remove("open");
      searchInput.value = item.dataset.acTitle;
      recordSearch(item.dataset.acTitle);
      openDoc(item.dataset.acTitle);
    }
  });
  document.getElementById("globalSearchBtn").onclick = () => {
    const q = searchInput.value.trim();
    if (!q) return;
    recordSearch(q);
    navigateTo(`#/Search?q=${encodeURIComponent(q)}`);
  };
  document.getElementById("globalGoBtn").onclick = () => {
    const q = searchInput.value.trim();
    if (!q) return;
    recordSearch(q);
    openDoc(q);
  };

  document.getElementById("openLoginModalBtn").onclick = () => {
    openModal("Account Login / Set Nickname", `
      <p style="margin-top:0;">Enter a contributor nickname or switch to Guest (IP) mode.</p>
      <input class="form-input" id="loginNickInput" value="${state.user.loggedIn ? escapeHtml(state.user.name) : ""}" placeholder="Enter nickname (e.g. bada_user)" />
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
        <button class="btn-secondary" id="logoutIpBtn">Use Guest IP</button>
        <button class="btn-primary" id="confirmLoginBtn">Sign In</button>
      </div>
    `);
    document.getElementById("confirmLoginBtn").onclick = () => {
      const v = document.getElementById("loginNickInput").value.trim();
      if (!v) return;
      state.user = { loggedIn: true, name: v };
      saveState();
      closeModal();
    };
    document.getElementById("logoutIpBtn").onclick = () => {
      state.user = { loggedIn: false, name: "121.134.82.19" };
      saveState();
      closeModal();
    };
  };

  document.getElementById("openSettingsModalBtn").onclick = () => {
    openModal("Wiki Preferences (espejo skin)", `
      <div style="margin-bottom:12px;">
        <label style="display:block;font-weight:700;margin-bottom:4px;">Color Theme</label>
        <select class="form-input" id="themeSelect">
          <option value="light" ${state.settings.theme === "light" ? "selected" : ""}>Light Mode (Default)</option>
          <option value="dark" ${state.settings.theme === "dark" ? "selected" : ""}>Dark Mode (Dark Gray + Orange Links)</option>
          <option value="black" ${state.settings.theme === "black" ? "selected" : ""}>Pure Black Mode (#000000)</option>
        </select>
      </div>
      <div style="margin-bottom:14px;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
          <input type="checkbox" id="footnotePopupCheck" ${state.settings.footnotePopup !== false ? "checked" : ""} />
          <span>Show footnote hover popovers</span>
        </label>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button class="btn-primary" id="saveSettingsBtn">Save Settings</button>
      </div>
    `);
    document.getElementById("saveSettingsBtn").onclick = () => {
      state.settings.theme = document.getElementById("themeSelect").value;
      state.settings.footnotePopup = document.getElementById("footnotePopupCheck").checked;
      saveState();
      applyTheme();
      closeModal();
    };
  };

  document.getElementById("quickThemeCycleBtn").onclick = () => {
    const order = ["light", "dark", "black"];
    state.settings.theme = order[(order.indexOf(state.settings.theme) + 1) % order.length];
    saveState();
    applyTheme();
  };
  document.getElementById("viewFavoritesBtn").onclick = () => navigateTo("#/Special:favorites");

  document.getElementById("scrollTopBtn").onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
  document.getElementById("scrollBottomBtn").onclick = () => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
  document.getElementById("modalCloseBtn").onclick = () => closeModal(true);
  document.getElementById("appModal").onclick = (e) => { if (e.target.id === "appModal") closeModal(true); };

  window.addEventListener("hashchange", route);

  function subscribeRtdbRealtime() {
    if (!rtdb) return;
    let firstMetaSnap = true;
    let firstDocsSnap = true;
    let firstDiscSnap = true;

    rtdb.ref(`${RTDB_ROOT}/meta`).on("value", (snap) => {
      if (firstMetaSnap) {
        firstMetaSnap = false;
        return;
      }
      const m = snap.val();
      if (!m) return;
      state.siteName = m.siteName || "Badawiki";
      state.trendingTitle = m.trendingTitle || "Trending Searches";
      state.recentTitle = m.recentTitle || "Recent Changes";
      state.customFooterHtml = m.customFooterHtml || "";
      state.customTextColor = m.customTextColor || "";
      state.customLinkColor = m.customLinkColor || "";
      const nextTrending = toArray(m.trending);
      if (nextTrending.length) state.trending = nextTrending;
      saveState();
      applySiteChrome();
      renderSidebar();
      if (!isPageEditMode && !document.getElementById("wikiEditorInput")) {
        route();
      }
    });

    rtdb.ref(`${RTDB_ROOT}/docs`).on("value", (snap) => {
      if (firstDocsSnap) {
        firstDocsSnap = false;
        return;
      }
      const docsObj = snap.val();
      const starredSet = getStarredSet();
      const nextDocs = {};
      if (docsObj && typeof docsObj === "object") {
        for (const d of Object.values(docsObj)) {
          if (d && d.title) {
            nextDocs[d.title] = hydrateDocFromRtdb(d, starredSet);
          }
        }
      }
      state.docs = nextDocs;
      saveState();
      renderSidebar();
      if (!isPageEditMode && !document.getElementById("wikiEditorInput")) {
        route();
      }
    });

    rtdb.ref(`${RTDB_ROOT}/discussions`).on("value", (snap) => {
      if (firstDiscSnap) {
        firstDiscSnap = false;
        return;
      }
      state.discussions = hydrateDiscussionsFromRtdb(snap.val());
      saveState();
      if (!isPageEditMode && !document.getElementById("wikiEditorInput")) {
        route();
      }
    });
  }

  async function initRtdbAndLoad() {
    applyTheme();
    applySiteChrome();
    route();

    if (!rtdb) {
      isInitialLoading = false;
      renderSidebar();
      route();
      showToast("Running in offline local cache mode");
      return;
    }

    try {
      const rootSnap = await rtdb.ref(RTDB_ROOT).once("value");
      const rootVal = rootSnap.val();
      const docsVal = rootVal && rootVal.docs ? rootVal.docs : null;
      const metaVal = rootVal && rootVal.meta ? rootVal.meta : null;
      const discVal = rootVal && rootVal.discussions ? rootVal.discussions : null;
      const starredSet = getStarredSet();

      if ((!docsVal || Object.keys(docsVal).length === 0) && !(metaVal && metaVal.initialized)) {
        const init = createInitialState();
        await seedRtdbFromInitial(init);
        state.siteName = init.siteName;
        state.trendingTitle = init.trendingTitle;
        state.recentTitle = init.recentTitle;
        state.customFooterHtml = init.customFooterHtml || "";
        state.trending = init.trending;
        state.discussions = init.discussions;
        state.docs = {};
        for (const [t, d] of Object.entries(init.docs)) {
          state.docs[t] = { ...d, starredByUser: starredSet.has(t) };
        }
      } else {
        if (!metaVal) {
          const init = createInitialState();
          await rtdb.ref(`${RTDB_ROOT}/meta`).set({
            siteName: init.siteName,
            trendingTitle: init.trendingTitle,
            recentTitle: init.recentTitle,
            customFooterHtml: init.customFooterHtml || "",
            trending: toArray(init.trending),
            initialized: true
          });
          state.siteName = init.siteName;
          state.trendingTitle = init.trendingTitle;
          state.recentTitle = init.recentTitle;
          state.customFooterHtml = init.customFooterHtml || "";
          state.trending = init.trending;
        } else {
          state.siteName = metaVal.siteName || "Badawiki";
          state.trendingTitle = metaVal.trendingTitle || "Trending Searches";
          state.recentTitle = metaVal.recentTitle || "Recent Changes";
          state.customFooterHtml = metaVal.customFooterHtml || "";
          state.customTextColor = metaVal.customTextColor || "";
          state.customLinkColor = metaVal.customLinkColor || "";
          const loadedTrending = toArray(metaVal.trending);
          if (loadedTrending.length) {
            state.trending = loadedTrending;
          }
        }

        const nextDocs = {};
        if (docsVal && typeof docsVal === "object") {
          for (const d of Object.values(docsVal)) {
            if (d && d.title) {
              nextDocs[d.title] = hydrateDocFromRtdb(d, starredSet);
            }
          }
        }
        state.docs = nextDocs;
        state.discussions = hydrateDiscussionsFromRtdb(discVal);
      }

      isInitialLoading = false;
      saveState();
      applySiteChrome();
      renderSidebar();
      route();
      subscribeRtdbRealtime();
    } catch (err) {
      console.error("Realtime Database initial load failed:", err);
      isInitialLoading = false;
      renderSidebar();
      route();
      openModal(
        "Realtime Database Connection Notice",
        `Could not load data from Firebase Realtime Database; displaying local cache instead.<br><span style="font-size:12px;color:var(--text-muted);">(Please check Firebase Realtime Database rules or your network connection.)</span><br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`
      );
    }
  }

  initRtdbAndLoad();
})();
