(function () {
  "use strict";

  const {
    STORAGE_KEY,
    DEFAULT_DOC,
    nowStr,
    escapeHtml,
    byteLen,
    applyColorMarkup,
    svgIdolPortrait,
    renderIdolInfobox,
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

  let rtdb = null;
  try {
    if (window.firebase) {
      if (!window.firebase.apps.length) {
        window.firebase.initializeApp(firebaseConfig);
      }
      rtdb = window.firebase.database();
    }
  } catch (err) {
    console.error("Firebase 초기화 실패:", err);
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
      "관리자 비밀번호 인증",
      `
        <p style="margin-top:0;">문서 편집 및 저장을 실행하려면 관리자 비밀번호를 입력하세요.<br><span style="font-size:12px;color:var(--text-muted);">한 번 인증하면 브라우저를 닫기 전까지 재입력 없이 수정할 수 있습니다.</span></p>
        <input class="form-input" id="adminPassInput" type="password" placeholder="관리자 비밀번호 입력" autocomplete="current-password" />
        <div id="adminPassError" style="color:#d9534f;font-size:12.5px;margin-top:6px;min-height:18px;"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;">
          <button type="button" class="btn-secondary" id="cancelAdminPassBtn">취소</button>
          <button type="button" class="btn-primary" id="confirmAdminPassBtn">확인</button>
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
        errEl.textContent = "비밀번호가 일치하지 않습니다.";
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
    if (diffSec < 10) return "방금 전";
    if (diffSec < 60) return `${diffSec}초 전`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}분 전`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}시간 전`;
    return `${Math.floor(diffHr / 24)}일 전`;
  }

  function splitTitle(fullTitle) {
    const idx = fullTitle.indexOf(":");
    if (idx > 0) {
      const ns = fullTitle.slice(0, idx);
      if (["바다위키", "사용자", "틀", "분류", "도움말", "파일"].includes(ns)) {
        return { namespace: ns, name: fullTitle.slice(idx + 1) };
      }
    }
    return { namespace: "문서", name: fullTitle };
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
        openModal("로컬 캐시 용량 초과", "Realtime Database에는 저장되었으나 브라우저 로컬 캐시(localStorage) 용량을 초과했습니다.");
      }
      return false;
    }
  }

  function serializeDocForRtdb(doc) {
    const out = {
      title: doc.title,
      acl: doc.acl || "all",
      stars: Number(doc.stars || 0),
      updatedAt: doc.updatedAt || nowStr(),
      revisions: toArray(doc.revisions)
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
    if (!rtdb) throw new Error("Firebase Realtime Database가 연결되어 있지 않습니다.");
    const payload = serializeDocForRtdb(doc);
    await rtdb.ref(`${RTDB_ROOT}/docs/${docKey(doc.title)}`).set(payload);
    if (oldTitle && oldTitle !== doc.title) {
      await rtdb.ref(`${RTDB_ROOT}/docs/${docKey(oldTitle)}`).remove();
    }
  }

  async function saveMetaToRtdb() {
    if (!rtdb) return;
    await rtdb.ref(`${RTDB_ROOT}/meta`).set({
      siteName: state.siteName || "바다위키",
      trendingTitle: state.trendingTitle || "실시간 검색어",
      recentTitle: state.recentTitle || "최근 변경",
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
        siteName: initData.siteName || "바다위키",
        trendingTitle: initData.trendingTitle || "실시간 검색어",
        recentTitle: initData.recentTitle || "최근 변경",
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
    applySiteColors();
    const siteName = state.siteName || "바다위키";
    const brandEl = document.getElementById("brandTitleText");
    if (brandEl) brandEl.textContent = siteName;
    const trendEl = document.getElementById("sideTrendingTitle");
    if (trendEl) trendEl.textContent = state.trendingTitle || "실시간 검색어";
    const recEl = document.getElementById("sideRecentTitle");
    if (recEl) recEl.textContent = state.recentTitle || "최근 변경";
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
    const re = /\[\[분류:([^\]|]+)(?:\|[^\]]+)?\]\]/g;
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
      if (!target.startsWith("분류:") && !target.startsWith("http://") && !target.startsWith("https://")) {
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
  function parseWikiDocument(rawContent, currentTitle = "") {
    const footnotes = [];
    const namedFootnotes = {};
    const toc = [];
    let infoboxPayload = null;

    const blocks = [];
    let working = rawContent.replace(/\[\[분류:[^\]]+\]\]\n?/g, "");

    working = working.replace(/\{\{\{#!(idol_nav|idol_infobox)\n([\s\S]*?)\n\}\}\}/g, (_, token, body) => {
      if (token === "idol_infobox") {
        try {
          infoboxPayload = JSON.parse(body);
        } catch (_) {}
        return "";
      }
      const idx = blocks.length;
      blocks.push({ type: "custom", token, arg: body });
      return `\n@@BLOCK_${idx}@@\n`;
    });

    working = working.replace(/\{\{\{#!folding\s+([^\n]+)\n([\s\S]*?)\n\}\}\}/g, (_, title, body) => {
      const idx = blocks.length;
      blocks.push({ type: "folding", title: title.trim(), body });
      return `\n@@BLOCK_${idx}@@\n`;
    });

    working = working.replace(/\{\{\{#!([a-zA-Z0-9_]+)\}\}\}/g, (_, token) => {
      const idx = blocks.length;
      blocks.push({ type: "custom", token, arg: "" });
      return `\n@@BLOCK_${idx}@@\n`;
    });

    function formatInline(text) {
      let out = text
        .replace(/\[\*\^([^\s\]]+)\s+([^\]]+)\]/g, (_, name, fnBody) => {
          const num = footnotes.length + 1;
          footnotes.push(fnBody.trim());
          namedFootnotes[name.trim()] = num;
          return `@@FN_${num}@@`;
        })
        .replace(/\[\*@([^\]]+)\]/g, (_, name) => {
          const num = namedFootnotes[name.trim()];
          return num ? `@@FN_${num}@@` : `[*@${name}]`;
        })
        .replace(/\[\*\s*([^\]]+)\]/g, (_, fnBody) => {
          const num = footnotes.length + 1;
          footnotes.push(fnBody.trim());
          return `@@FN_${num}@@`;
        });

      out = escapeHtml(out);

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
        const exists = Boolean(state.docs[cleanTarget]);
        return `<a class="${exists ? "" : "wiki-missing"}" data-nav="${escapeHtml(cleanTarget)}">${cleanLabel}</a>`;
      });

      out = applyColorMarkup(out);

      out = out.replace(/@@FN_(\d+)@@/g, (_, num) => {
        const fnText = footnotes[Number(num) - 1] || "";
        return `<sup class="footnote-ref" data-fn="${escapeHtml(fnText)}">[${num}]</sup>`;
      });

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
            html += `<div class="custom-block-wrap" data-custom-token="${escapeHtml(blk.token)}">${renderCustomBlock(blk.token, blk.arg, { docs: state.docs, title: currentTitle })}</div>`;
          } else if (blk.type === "folding") {
            const fid = `fold_${bm[1]}_${Math.random().toString(36).slice(2, 6)}`;
            html += `<div class="fold-block" data-fold-block="1">
              <div class="fold-trigger" data-fold-target="${fid}">[ <span class="fold-title-txt">${escapeHtml(blk.title)}</span> · 펼치기 / 접기 ]</div>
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
              <a class="wiki-sec-edit" data-sec-edit="${escapeHtml(rawTitle)}">[편집]</a>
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
    if (firstHeadingIdx >= 0) {
      topHtml = renderLines(working.slice(0, firstHeadingIdx));
      bodyHtml = renderLines(working.slice(firstHeadingIdx));
    } else {
      bodyHtml = renderLines(working);
    }

    return { topHtml, bodyHtml, toc, footnotes, infoboxPayload };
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
      return node.textContent;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return "";
    const tag = node.tagName.toUpperCase();
    if (tag === "BR") return "\n";
    if (tag === "SUP" && node.classList.contains("footnote-ref")) {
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
        if (tok && tok !== "idol_nav" && tok !== "idol_infobox") {
          out.push(`{{{#!${tok}}}}`);
        }
        continue;
      }
      if (node.classList.contains("fold-block")) {
        const titleEl = node.querySelector(".fold-title-txt");
        const contentEl = node.querySelector(".fold-content");
        const fTitle = (titleEl ? titleEl.textContent : "펼치기").trim();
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
        <div class="sidebar-edit-hint">실시간 검색어 직접 편집</div>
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
        ${escapeHtml(state.trendingTitle || "실시간 검색어")}</span></div>` +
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
    const siteName = state.siteName || "바다위키";
    document.title = siteName;
    main.innerHTML = `
      <div class="empty-welcome-box">
        <h1 style="margin:0 0 8px;font-size:24px;">${escapeHtml(siteName)}에 오신 것을 환영합니다</h1>
        <p style="color:var(--text-muted);margin:0 0 18px;">현재 데이터베이스에 저장된 문서가 아직 없습니다. 아래에서 첫 번째 위키 문서를 작성해 보세요.</p>
        <div class="empty-welcome-controls">
          <input class="form-input" id="firstDocTitleInput" placeholder="새 문서 제목 입력 (예: 아이브, 에스파, 내 문서)" style="flex:1;min-width:210px;" />
          <select class="form-input" id="firstDocTemplateSelect" style="width:150px;">
            <option value="team">아이돌 팀 양식</option>
            <option value="idol">개인 멤버 양식</option>
            <option value="blank">빈 문서 양식</option>
          </select>
        </div>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn-primary" id="startFirstDocBtn">✨ 첫 문서 작성하기</button>
          <button type="button" class="btn-secondary" id="seedSampleDocsBtn">기본 샘플 문서 불러오기</button>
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
          showToast("저장되었습니다");
        } catch (err) {
          openModal("불러오기 실패", `샘플 문서 업로드 중 오류가 발생했습니다.<br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`);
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
    const updatedText = doc ? doc.updatedAt : "새 문서";
    const logoUrl = opts.logoUrl || "";
    const titleColorStyle = doc && doc.titleColor ? ` style="color:${escapeHtml(doc.titleColor)};"` : "";

    return `
      <div class="doc-header">
        <div class="doc-title-area">
          <div class="doc-title-row">
            ${logoUrl ? `<img class="team-logo-img doc-title-logo" id="docTitleLogoImg" src="${escapeHtml(logoUrl)}" alt="${escapeHtml(title)} 로고" />` : ""}
            <h1 id="editableDocTitle"${titleColorStyle}>${escapeHtml(title)}</h1>
          </div>
          <div class="doc-meta-time">${doc ? `최근 수정 시각: ${escapeHtml(updatedText)}` : "아직 생성되지 않은 문서입니다."}</div>
        </div>
        <div class="doc-actions">
          <button class="doc-act-btn ${doc && doc.starredByUser ? "star-active" : ""}" id="starDocBtn" title="즐겨찾기">
            <span class="star-badge">${starText}</span>
            ${doc && doc.starredByUser ? "★" : "☆"}
          </button>
          <button class="doc-act-btn ${activeView === "edit" || activeView === "source" ? "active-tab" : ""}" id="editDocBtn" title="클릭하면 홈페이지 전체를 바로 편집할 수 있습니다">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>
            ${isProtected ? "편집 🔒" : activeView === "edit" ? "편집 중" : "편집"}
          </button>
          <button class="doc-act-btn ${activeView === "discuss" ? "active-tab" : ""} ${openDiscuss ? "has-discussion" : ""}" id="discussDocBtn">
            토론
          </button>
          <button class="doc-act-btn ${activeView === "history" || activeView === "diff" ? "active-tab" : ""}" id="historyDocBtn">
            역사
          </button>
          <div class="nav-dropdown-wrap">
            <button class="doc-act-btn" id="moreDocMenuBtn" title="더 보기">⋮</button>
            <div class="dropdown-menu right" id="docMoreDropdown">
              <button class="dropdown-item" id="actNewTeamBtn">✨ 새 아이돌 팀 만들기</button>
              <button class="dropdown-item" id="actSourceEditBtn">마크업 소스 편집</button>
              <button class="dropdown-item" id="actBacklinksBtn">역링크 (여기를 가리키는 문서)</button>
              <button class="dropdown-item" id="actRawBtn">원본 보기 (RAW)</button>
              <button class="dropdown-item" id="actAclBtn">ACL 보호 설정 (${isProtected ? "잠금됨" : "전체 허용"})</button>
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
    const doc = state.docs[title];
    const fromRedirect = query.get("from");
    const revParam = query.get("rev");
    const siteName = state.siteName || "바다위키";

    if (!doc) {
      document.title = `${title} - ${siteName}`;
      main.innerHTML = `
        ${renderDocHeader(title, "view", null)}
        <div style="border:1px solid var(--border-main);padding:24px;border-radius:4px;background:var(--bg-subtle);text-align:center;">
          <h2 style="margin-top:0;">해당 문서를 찾을 수 없습니다.</h2>
          <p style="color:var(--text-muted);">'<strong>${escapeHtml(title)}</strong>' 문서는 아직 존재하지 않습니다. 아이돌 팀 또는 개인 양식으로 바로 작성해 보세요.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:16px;">
            <button class="btn-primary" id="createNewTeamDocBtn">새 아이돌 팀 양식으로 만들기</button>
            <button class="btn-secondary" id="createNewIdolDocBtn">개인 멤버 양식으로 만들기</button>
            <button class="btn-secondary" id="createNewDocBtn">빈 문서로 만들기</button>
            <button class="btn-secondary" id="searchFullTextBtn">본문에서 '${escapeHtml(title)}' 검색</button>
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

    const catHtml = cats.length > 0
      ? `<div class="category-bar">
          <div class="category-links">
            <span style="font-weight:700;color:var(--text-muted);">분류:</span>
            ${cats.slice(0, 6).map((c, idx) => `${idx > 0 ? '<span class="cat-sep">|</span>' : ""}<a data-special-cat="${escapeHtml(c)}">${escapeHtml(c)}</a>`).join("")}
            ${cats.length > 6 ? `<span id="extraCats" style="display:none;">${cats.slice(6).map((c) => `<span class="cat-sep">|</span> <a data-special-cat="${escapeHtml(c)}">${escapeHtml(c)}</a>`).join(" ")}</span>` : ""}
          </div>
          ${cats.length > 6 ? `<button class="cat-more-btn" id="toggleCatsBtn">더 보기</button>` : ""}
        </div>`
      : "";

    const tocHtml = parsed.toc.length > 0
      ? `<div class="toc-box">
          <div class="toc-header" id="tocToggleBtn"><span>목차</span><span>⌄</span></div>
          <ul class="toc-list" id="tocList">
            ${parsed.toc.map((t) => `<li class="toc-item toc-lvl-${Math.min(t.level, 3)}"><a href="#${escapeHtml(t.slug)}" data-scroll-to="${escapeHtml(t.slug)}">${escapeHtml(t.numLabel)}</a> ${applyColorMarkup(escapeHtml(t.title))}</li>`).join("")}
          </ul>
        </div>`
      : "";

    const infoboxHtml = parsed.infoboxPayload ? renderIdolInfobox(parsed.infoboxPayload, state.docs) : "";

    const splitSection = (parsed.toc.length > 0 || infoboxHtml)
      ? `<div class="article-top-split">
          ${tocHtml}
          ${infoboxHtml}
        </div>`
      : "";

    const footnotesHtml = parsed.footnotes.length > 0
      ? `<div class="footnotes-section">
          <strong>각주</strong>
          <ol>${parsed.footnotes.map((fn) => `<li>${escapeHtml(fn)}</li>`).join("")}</ol>
        </div>`
      : "";

    main.innerHTML = `
      ${renderDocHeader(title, "view", doc, { logoUrl: headerLogoUrl })}
      ${fromRedirect ? `<div class="redirect-banner"><strong>${escapeHtml(fromRedirect)}</strong>에서 넘어왔습니다. (<a data-nav-raw-redir="${escapeHtml(fromRedirect)}">넘겨주기 문서 편집</a>)</div>` : ""}
      ${revParam ? `<div class="redirect-banner">현재 과거 리비전 <strong>r${targetRev.rev}</strong> (${targetRev.createdAt})을(를) 열람하고 있습니다. <a data-nav="${escapeHtml(title)}">최신 버전으로 이동</a></div>` : ""}
      ${catHtml}
      ${parsed.topHtml}
      ${splitSection}
      ${parsed.bodyHtml}
      ${footnotesHtml}
      <footer class="doc-footer">
        ${state.customFooterHtml || `이 저작물은 <strong>CC BY-NC-SA 2.0 KR</strong>에 따라 이용할 수 있습니다. (단, 라이선스가 명시된 일부 문서 및 삽화 제외)<br>기여하신 문서의 저작권은 각 기여자에게 있으며, 각 기여자는 기여하신 부분의 저작권을 갖습니다. · <em>${escapeHtml(siteName)}</em>`}
      </footer>
    `;

    bindDocHeaderEvents(title, doc);
    const toggleCats = document.getElementById("toggleCatsBtn");
    if (toggleCats) {
      toggleCats.onclick = () => {
        const ex = document.getElementById("extraCats");
        const open = ex.style.display === "inline";
        ex.style.display = open ? "none" : "inline";
        toggleCats.textContent = open ? "더 보기" : "접기";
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
    const doc = state.docs[title];
    const tplParam = query.get("template");
    const secParam = query.get("section");
    const rawContent = doc
      ? getLatestRev(doc).content
      : tplParam === "team"
        ? createIdolTeamTemplate(title)
        : tplParam === "idol"
          ? createIdolTemplate(title)
          : `[[분류:대한민국의 걸그룹]]\n== 개요 ==\n'''${title}'''에 대한 설명을 작성하세요.\n\n== 활동 ==\n여기에 활동 내역을 입력합니다.\n\n== 여담 ==\n여기에 여담을 입력합니다.`;

    const cats = extractCategories(rawContent);
    const parsed = parseWikiDocument(rawContent, title);
    const navPayloadInit = extractNavPayloadFromRaw(rawContent);
    pendingEditNavLogoUrl = (navPayloadInit && navPayloadInit.logoUrl) || "";
    pendingEditInfoboxLogoUrl = (parsed.infoboxPayload && parsed.infoboxPayload.logoUrl) || "";
    pendingEditImageUrl = parsed.infoboxPayload ? (parsed.infoboxPayload.imageUrl || "") : "";
    pendingEditPhotoMeta = parsed.infoboxPayload ? {
      groupLabel: parsed.infoboxPayload.groupLabel || (parsed.infoboxPayload.isTeam ? "걸그룹" : "K-POP"),
      photoTitle: parsed.infoboxPayload.photoTitle || parsed.infoboxPayload.name || title,
      engName: parsed.infoboxPayload.engName || "",
      isTeam: Boolean(parsed.infoboxPayload.isTeam),
      imagePosition: parsed.infoboxPayload.imagePosition || "center",
      lastSyncedHeaderName: parsed.infoboxPayload.name || title
    } : null;
    const siteName = state.siteName || "바다위키";
    document.title = `${title} (전체 편집 중) - ${siteName}`;

    const catEditorHtml = `
      <div class="category-bar" id="editableCategoryBar">
        <div class="category-links" id="editableCatList">
          <span style="font-weight:700;color:var(--text-muted);">분류:</span>
          ${cats.map((c) => `
            <span class="edit-cat-chip">
              <span class="edit-cat-text" contenteditable="true">${escapeHtml(c)}</span>
              <button type="button" class="edit-chip-remove" title="분류 삭제">×</button>
            </span>
          `).join("")}
          <button type="button" class="edit-inline-add-btn" id="addCatChipBtn">+ 분류 추가</button>
        </div>
      </div>
    `;

    const tocHtml = `
      <div class="toc-box" id="editableTocBox">
        <div class="toc-header"><span>목차 (드래그 순서 · 추가/삭제)</span></div>
        <ul class="toc-list" id="editableTocList"></ul>
        <button type="button" class="edit-inline-add-btn" id="addTocSectionBtn" style="margin-top:8px;width:100%;">+ 목차 추가</button>
      </div>
    `;

    const infoboxHtml = parsed.infoboxPayload ? renderIdolInfobox(parsed.infoboxPayload, state.docs) : "";

    main.innerHTML = `
      <div class="full-edit-banner">
        <div class="full-edit-banner-top">
          <div class="full-edit-badge">✏️ 전체 페이지 편집 모드 — 제목, 글자색, 목차 순서, 로고, 프레임, 본문까지 직접 수정하세요</div>
          <div class="full-edit-controls">
            <button type="button" class="btn-xs" id="addSectionBtn">+ 문단 추가</button>
            ${!infoboxHtml ? `<button type="button" class="btn-xs" id="addInfoboxBtn">+ 아이돌 팀 인포박스 추가</button>` : ""}
            <button type="button" class="btn-xs" id="newIdolPromptBtn">✨ 새 아이돌 팀 만들기</button>
            <button type="button" class="btn-xs" id="switchToSourceBtn">📝 소스 편집</button>
            <button type="button" class="btn-xs" id="fullCancelBtn">취소</button>
            <button type="button" class="btn-xs primary" id="fullSaveBtn">💾 전체 저장</button>
          </div>
        </div>
        <div class="full-edit-banner-bottom">
          <input class="form-input" id="fullEditSummaryInput" type="text" placeholder="편집 요약을 입력하세요 (예: 프로필 및 활동 내용 수정)" style="flex:1;min-width:220px;padding:5px 10px;" />
        </div>
        <div class="full-edit-color-bar">
          <div class="color-tool-group" title="편집 중인 텍스트를 드래그해 선택한 뒤 색상을 적용하세요">
            <span>선택 글자색:</span>
            <input type="color" class="color-tool-input" id="selTextColorInput" value="#d94862" />
            <button type="button" class="btn-xs" id="applySelTextColorBtn">적용</button>
            <button type="button" class="btn-xs" id="clearSelTextColorBtn">초기화</button>
          </div>
          <div class="color-tool-group" title="사이트 전체 기본 본문 글자색 변경">
            <span>전체 글자색:</span>
            <input type="color" class="color-tool-input" id="globalTextColorInput" value="${escapeHtml(state.customTextColor || "#212529")}" />
            <button type="button" class="btn-xs" id="resetGlobalTextColorBtn">기본</button>
          </div>
          <div class="color-tool-group" title="링크 및 목차 번호 색상 변경">
            <span>링크·번호색:</span>
            <input type="color" class="color-tool-input" id="globalLinkColorInput" value="${escapeHtml(state.customLinkColor || "#0275d8")}" />
            <button type="button" class="btn-xs" id="resetGlobalLinkColorBtn">기본</button>
          </div>
        </div>
      </div>

      ${renderDocHeader(title, "edit", doc, { logoUrl: pendingEditInfoboxLogoUrl || pendingEditNavLogoUrl })}
      ${doc && doc.acl === "protected" ? `<div class="redirect-banner">이 문서는 <strong>ACL 보호</strong> 상태입니다. (우측 ⋮ 메뉴에서 ACL 해제 후 저장하거나 토론을 이용하세요.)</div>` : ""}
      ${catEditorHtml}
      <div id="editableTopArea">${parsed.topHtml}</div>
      <div class="article-top-split" id="editableSplitArea">
        ${tocHtml}
        ${infoboxHtml}
      </div>
      <div id="editableBodyArea">${parsed.bodyHtml}</div>
      <footer class="doc-footer" id="editableFooter" contenteditable="true">
        ${state.customFooterHtml || `이 저작물은 <strong>CC BY-NC-SA 2.0 KR</strong>에 따라 이용할 수 있습니다. (단, 라이선스가 명시된 일부 문서 및 삽화 제외)<br>기여하신 문서의 저작권은 각 기여자에게 있으며, 각 기여자는 기여하신 부분의 저작권을 갖습니다. · <em>${escapeHtml(siteName)}</em>`}
      </footer>
      <input type="file" id="infoboxPhotoFileInput" accept="image/*" style="display:none;" />
      <input type="file" id="teamLogoFileInput" accept="image/*" style="display:none;" />
    `;

    bindDocHeaderEvents(title, doc);
    activateInlineEditors(main);
    bindEditColorControls();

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
      chip.innerHTML = `<span class="edit-cat-text" contenteditable="true">새 분류</span><button type="button" class="edit-chip-remove" title="분류 삭제">×</button>`;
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
          <span class="wiki-heading-left"><span class="sec-chevron">⌄</span> <span class="wiki-sec-num">${secCount}.</span> <span class="wiki-sec-title-text" contenteditable="true">새 문단</span></span>
          <span style="display:inline-flex;gap:6px;align-items:center;">
            <button type="button" class="sec-remove-btn">문단 삭제</button>
          </span>
        </div>
        <div class="wiki-sec-body" id="${newId}" contenteditable="true"><p style="margin:6px 0 10px;">여기에 새 문단 내용을 입력하세요.</p></div>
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

    const addInfoBtn = document.getElementById("addInfoboxBtn");
    if (addInfoBtn) {
      addInfoBtn.onclick = () => {
        const tplParsed = parseWikiDocument(createIdolTeamTemplate(title), title);
        pendingEditImageUrl = "";
        pendingEditInfoboxLogoUrl = "";
        pendingEditPhotoMeta = null;
        const splitArea = document.getElementById("editableSplitArea");
        splitArea.insertAdjacentHTML("beforeend", renderIdolInfobox(tplParsed.infoboxPayload, state.docs));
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
      btn.onclick = () => btn.closest(".edit-cat-chip, .idol-member-chip")?.remove();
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
        showToast("먼저 색을 바꿀 텍스트를 마우스로 드래그해 선택하세요");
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
      const titleHtml = titleEl ? titleEl.innerHTML : "제목";
      rowsHtml.push(`
        <li class="toc-edit-row toc-lvl-${Math.min(level, 3)}" draggable="true" data-sec-uid="${escapeHtml(uid)}">
          <span class="drag-handle" title="드래그하여 목차 순서 변경">⋮⋮</span>
          <button type="button" class="toc-lvl-btn" data-lvl-delta="-1" title="상위 목차로">◀</button>
          <button type="button" class="toc-lvl-btn" data-lvl-delta="1" title="하위 목차로">▶</button>
          <span class="toc-num-label">${escapeHtml(numLabel)}</span>
          <span class="toc-edit-title" contenteditable="true">${titleHtml}</span>
          <button type="button" class="edit-chip-remove toc-del-btn" title="목차 및 문단 삭제">×</button>
        </li>
      `);
    });

    tocList.innerHTML = rowsHtml.join("") || `<li style="color:var(--text-muted);font-size:12.5px;padding:4px 0;">등록된 목차가 없습니다. 아래 버튼으로 추가하세요.</li>`;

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
          img.alt = "팀 로고";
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
          img.alt = "팀 로고";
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
          img.alt = "팀 로고";
          titleRow.prepend(img);
        }
        img.src = effectiveLogo;
      } else if (img) {
        img.remove();
      }
    }
  }

  function readLogoFileAsDataUrl(file, callback) {
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || "");
      if (file.type === "image/gif" || file.type === "image/svg+xml" || file.size <= 100 * 1024) {
        callback(rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxSide = 240;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h) {
          callback(rawUrl);
          return;
        }
        if (w > maxSide || h > maxSide) {
          const ratio = Math.min(maxSide / w, maxSide / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          callback(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const pngUrl = canvas.toDataURL("image/png");
        callback(pngUrl && pngUrl.length < rawUrl.length ? pngUrl : rawUrl);
      };
      img.onerror = () => callback(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  }

  function activateInlineEditors(main) {
    const titleEl = document.getElementById("editableDocTitle");
    if (titleEl) titleEl.setAttribute("contenteditable", "true");

    const openLogoUploadFor = (target) => {
      const logoInput = document.getElementById("teamLogoFileInput");
      if (!logoInput) return;
      logoInput.onchange = (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file || !file.type.startsWith("image/")) return;
        readLogoFileAsDataUrl(file, (dataUrl) => {
          if (target === "nav") {
            pendingEditNavLogoUrl = dataUrl;
            if (!pendingEditInfoboxLogoUrl) pendingEditInfoboxLogoUrl = dataUrl;
          } else {
            pendingEditInfoboxLogoUrl = dataUrl;
            if (!pendingEditNavLogoUrl) pendingEditNavLogoUrl = dataUrl;
          }
          syncTeamLogosInEditView(main);
        });
      };
      logoInput.click();
    };

    const promptLogoUrlFor = (target) => {
      const currentUrl = target === "nav" ? pendingEditNavLogoUrl : pendingEditInfoboxLogoUrl;
      openModal("팀 로고 이미지 URL 입력", `
        <p style="margin-top:0;">팀명 옆에 표시할 로고 이미지 주소를 입력하세요.</p>
        <input class="form-input" id="modalLogoUrlInput" type="url" value="${escapeHtml(/^https?:\/\//i.test(currentUrl) ? currentUrl : "")}" placeholder="https://example.com/logo.png" />
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
          <button type="button" class="btn-secondary" id="cancelLogoUrlModalBtn">취소</button>
          <button type="button" class="btn-primary" id="applyLogoUrlModalBtn">적용</button>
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
            <span>배경색:</span>
            <input type="color" id="navAccentColorInput" value="${escapeHtml(navPayload.accent || "#00a495")}" style="width:24px;height:18px;border:1px solid #fff;padding:0;background:none;cursor:pointer;" />
            <span>글자색:</span>
            <input type="color" id="navTextColorInput" value="${escapeHtml(navPayload.textColor || "#ffffff")}" style="width:24px;height:18px;border:1px solid #fff;padding:0;background:none;cursor:pointer;" />
            <button type="button" class="btn-xs" id="uploadNavLogoBtn">🏷️ 로고</button>
            <button type="button" class="btn-xs" id="urlNavLogoBtn" title="로고 URL 입력">🔗</button>
            <button type="button" class="btn-xs" id="clearNavLogoBtn" style="display:${pendingEditNavLogoUrl ? "inline-block" : "none"};">로고 ×</button>
          </div>
        `);
        document.getElementById("navAccentColorInput").oninput = (e) => {
          navbox.style.setProperty("--nav-accent", e.target.value);
        };
        document.getElementById("navTextColorInput").oninput = (e) => {
          navbox.style.setProperty("--nav-text", e.target.value);
        };
        document.getElementById("uploadNavLogoBtn").onclick = () => openLogoUploadFor("nav");
        document.getElementById("urlNavLogoBtn").onclick = () => promptLogoUrlFor("nav");
        document.getElementById("clearNavLogoBtn").onclick = () => {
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
                <span class="drag-handle" title="드래그하여 멤버 순서 변경">⋮⋮</span>
                <span class="edit-nav-member-text" contenteditable="true">${escapeHtml(m)}</span>
                <button type="button" class="edit-chip-remove" title="멤버 삭제">×</button>
              </span>
            `).join("")}
            <button type="button" class="edit-inline-add-btn" id="addNavMemberBtn">+ 멤버</button>
          </div>
        `;
        const navMembersEl = document.getElementById("editableNavMembers");
        enableDragReorder(navMembersEl, ".idol-member-chip", null, true);
        document.getElementById("addNavMemberBtn").onclick = () => {
          const chip = document.createElement("span");
          chip.className = "edit-cat-chip idol-member-chip";
          chip.setAttribute("draggable", "true");
          chip.innerHTML = `<span class="drag-handle" title="드래그하여 멤버 순서 변경">⋮⋮</span><span class="edit-nav-member-text" contenteditable="true">새 멤버</span><button type="button" class="edit-chip-remove" title="멤버 삭제">×</button>`;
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
          groupLabel: infoPayload.groupLabel || (infoPayload.isTeam ? "걸그룹" : "K-POP"),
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
            <span>강조색:</span>
            <input type="color" id="infoboxAccentColorInput" value="${escapeHtml(infoPayload.accent || "#00a495")}" style="width:24px;height:18px;border:1px solid #fff;padding:0;background:none;cursor:pointer;" />
            <span>글자색:</span>
            <input type="color" id="infoboxTextColorInput" value="${escapeHtml(infoPayload.textColor || "#ffffff")}" style="width:24px;height:18px;border:1px solid #fff;padding:0;background:none;cursor:pointer;" />
            <button type="button" class="btn-xs" id="uploadInfoboxLogoBtn">🏷️ 로고</button>
            <button type="button" class="btn-xs" id="urlInfoboxLogoBtn" title="로고 URL 입력">🔗</button>
            <button type="button" class="btn-xs" id="clearInfoboxLogoBtn" style="display:${pendingEditInfoboxLogoUrl ? "inline-block" : "none"};">로고 ×</button>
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
        document.getElementById("uploadInfoboxLogoBtn").onclick = () => openLogoUploadFor("infobox");
        document.getElementById("urlInfoboxLogoBtn").onclick = () => promptLogoUrlFor("infobox");
        document.getElementById("clearInfoboxLogoBtn").onclick = () => {
          pendingEditInfoboxLogoUrl = "";
          syncTeamLogosInEditView(main);
        };
      }

      const photoWrap = infobox.querySelector(".infobox-photo-wrap");
      if (photoWrap && !photoWrap.querySelector(".infobox-photo-edit-bar")) {
        photoWrap.setAttribute("tabindex", "-1");
        photoWrap.insertAdjacentHTML("beforeend", `
          <div class="infobox-url-inline" id="photoUrlInlineBox">
            <input class="form-input" id="photoUrlInlineInput" type="url" placeholder="이미지 주소(https://...) 입력" style="padding:4px 8px;font-size:12.5px;" />
            <button type="button" class="btn-xs primary" id="applyPhotoUrlBtn">적용</button>
            <button type="button" class="btn-xs" id="cancelPhotoUrlBtn">닫기</button>
          </div>
          <div class="infobox-photo-edit-bar">
            <button type="button" class="btn-xs" id="changePhotoUrlBtn">🖼️ 이미지 URL</button>
            <button type="button" class="btn-xs" id="uploadPhotoFileBtn">📁 파일 업로드</button>
            <button type="button" class="btn-xs" id="toggleSilhouetteModeBtn"></button>
            <select class="infobox-pos-select" id="photoPositionSelect" title="사진 세로 위치 맞춤">
              <option value="top">위치: 상단</option>
              <option value="center">위치: 중앙</option>
              <option value="bottom">위치: 하단</option>
            </select>
            <button type="button" class="btn-xs" id="resetPhotoBtn">↺ 기본 프로필</button>
          </div>
        `);

        const handlePhotoFile = (file) => {
          if (!file || !file.type.startsWith("image/")) return;
          readImageFileAsDataUrl(file, (dataUrl) => {
            pendingEditImageUrl = dataUrl;
            refreshInfoboxPhotoPreview(infobox, infoPayload);
          });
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
            tr.insertAdjacentHTML("afterbegin", `<td class="infobox-row-drag"><span class="drag-handle" title="드래그하여 항목 순서 변경">⋮⋮</span></td>`);
          }
          if (!tr.querySelector(".infobox-row-actions")) {
            tr.insertAdjacentHTML("beforeend", `<td class="infobox-row-actions"><button type="button" class="edit-row-remove" title="행 삭제">×</button></td>`);
          }
        });
        enableDragReorder(tbody, "tr", null, false);
        if (!infobox.querySelector("#addInfoboxRowBtn")) {
          infobox.insertAdjacentHTML("beforeend", `
            <div style="padding:6px 8px;text-align:center;border-top:1px solid var(--border-main);background:var(--bg-subtle);">
              <button type="button" class="edit-inline-add-btn" id="addInfoboxRowBtn">+ 프로필 항목 추가</button>
            </div>
          `);
          document.getElementById("addInfoboxRowBtn").onclick = () => {
            const tr = document.createElement("tr");
            tr.setAttribute("draggable", "true");
            tr.innerHTML = `<td class="infobox-row-drag"><span class="drag-handle" title="드래그하여 항목 순서 변경">⋮⋮</span></td><th contenteditable="true">항목</th><td contenteditable="true">내용 입력</td><td class="infobox-row-actions"><button type="button" class="edit-row-remove" title="행 삭제">×</button></td>`;
            tbody.appendChild(tr);
            bindRemoveButtons(tr);
            tr.querySelector("th").focus();
          };
        }
      }
    }

    // Sections & Body editing + TOC Sync
    main.querySelectorAll(".wiki-section-block").forEach((sec) => {
      const titleTxt = sec.querySelector(".wiki-sec-title-text");
      if (titleTxt) titleTxt.setAttribute("contenteditable", "true");
      const editLink = sec.querySelector(".wiki-sec-edit");
      if (editLink) {
        editLink.outerHTML = `<button type="button" class="sec-remove-btn">문단 삭제</button>`;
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
      const trigTitle = fb.querySelector(".fold-title-txt");
      const fContent = fb.querySelector(".fold-content");
      if (trigTitle) trigTitle.setAttribute("contenteditable", "true");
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
      tools.innerHTML = `<button type="button" class="edit-inline-add-btn" data-tbl-add="1">+ 표 행 추가</button><button type="button" class="btn-xs" data-tbl-del="1">- 마지막 행 삭제</button>`;
      tbl.insertAdjacentElement("afterend", tools);
      tools.querySelector("[data-tbl-add]").onclick = () => {
        const firstRow = tbl.querySelector("tr");
        const colCount = firstRow ? firstRow.children.length : 3;
        const tr = document.createElement("tr");
        for (let c = 0; c < colCount; c++) {
          const td = document.createElement("td");
          td.textContent = c === 0 ? "항목" : "내용";
          tr.appendChild(td);
        }
        (tbl.querySelector("tbody") || tbl).appendChild(tr);
      };
      tools.querySelector("[data-tbl-del]").onclick = () => {
        const rows = tbl.querySelectorAll("tr");
        if (rows.length > 1) rows[rows.length - 1].remove();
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

  function readImageFileAsDataUrl(file, callback) {
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = String(reader.result || "");
      if (file.type === "image/gif" || file.type === "image/svg+xml" || file.size <= 180 * 1024) {
        callback(rawUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxSide = 1000;
        let w = img.naturalWidth || img.width;
        let h = img.naturalHeight || img.height;
        if (!w || !h) {
          callback(rawUrl);
          return;
        }
        if (w > maxSide || h > maxSide) {
          const ratio = Math.min(maxSide / w, maxSide / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          callback(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL("image/webp", 0.86);
        callback(compressed && compressed.length < rawUrl.length ? compressed : rawUrl);
      };
      img.onerror = () => callback(rawUrl);
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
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
      <div class="infobox-photo-stage" id="infoboxPhotoStage" title="클릭하거나 이미지를 끌어다 놓아 사진 변경">
        ${svgIdolPortrait(updatedInfo, { hideText: !hasCustomImage })}
        <span class="infobox-photo-drop-hint">📷 클릭 · 드래그로 사진 변경</span>
        ${hasCustomImage ? "" : `
          <span class="portrait-edit-badge" id="editablePhotoGroupLabel" contenteditable="true" title="배지 문구 직접 수정">${escapeHtml(updatedInfo.groupLabel || "GIRL GROUP")}</span>
          <div class="portrait-edit-bottom">
            <div class="portrait-edit-title" id="editablePhotoTitle" contenteditable="true" title="사진 제목 직접 수정">${escapeHtml(updatedInfo.photoTitle || updatedInfo.name || "")}</div>
            <div class="portrait-edit-sub" id="editablePhotoEng" contenteditable="true" title="사진 부제목 직접 수정">${escapeHtml(updatedInfo.engName || "")}</div>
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
      silBtn.textContent = meta.isTeam ? "👥 단체 실루엣" : "👤 개인 실루엣";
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
    newStage.ondrop = (e) => {
      e.preventDefault();
      newStage.classList.remove("is-dragover");
      const file = e.dataTransfer?.files?.[0];
      if (file && file.type.startsWith("image/")) {
        readImageFileAsDataUrl(file, (dataUrl) => {
          pendingEditImageUrl = dataUrl;
          refreshInfoboxPhotoPreview(infobox, infoPayload);
        });
      }
    };

    const imgEl = newStage.querySelector("img.infobox-photo-img");
    if (imgEl) {
      imgEl.onerror = () => {
        const hint = newStage.querySelector(".infobox-photo-drop-hint");
        if (hint) hint.textContent = "⚠️ 이미지를 불러올 수 없습니다 (클릭하여 재선택)";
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
      openModal("편집 권한 부족 (ACL)", "이 문서는 보호 설정되어 있습니다. 우측 ⋮ 메뉴에서 ACL을 해제하거나 토론에서 편집 요청을 작성해 주세요.");
      return;
    }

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
    const catLine = cats.map((c) => `[[분류:${c}]]`).join("");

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
        title: (navTitleEl ? [...navTitleEl.childNodes].map(inlineNodeToNamumark).join("").trim() : "") || origNav.title || "그룹",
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
        : (origInfo.groupLabel || (meta.isTeam ? "걸그룹" : "K-POP"));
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
          const hTxt = hEl ? (wrapColorNamumark([...hEl.childNodes].map(inlineNodeToNamumark).join("").trim(), hEl) || "제목") : "제목";
          const bEl = sec.querySelector(".wiki-sec-body");
          const bTxt = bEl ? blockContainerToNamumark(bEl).trim() : "";
          chunks.push(`${eq} ${hTxt} ${eq}\n${bTxt}`);
        }
      } else {
        const freeTxt = blockContainerToNamumark(bodyArea).trim();
        if (freeTxt) chunks.push(freeTxt);
      }
    }

    const nextContent = chunks.join("\n\n");
    const summary = (document.getElementById("fullEditSummaryInput")?.value || "").trim() || (doc ? "전체 페이지 직접 편집" : "새 문서 생성");
    const ts = nowStr();

    requireAdminAuth(async () => {
      const saveBtn = document.getElementById("fullSaveBtn");
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "저장 중...";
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
          revisions: [
            ...doc.revisions,
            {
              rev: getLatestRev(doc).rev + 1,
              content: nextContent,
              byteLength: byteLen(nextContent),
              byteDiff: byteLen(nextContent) - getLatestRev(doc).byteLength,
              summary: `${summary} (표제어 변경: ${origTitle} → ${newTitle})`,
              author: getCurrentAuthor(),
              actionType: "edit",
              createdAt: ts
            }
          ]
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
          revisions: [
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
          ]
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
        showToast("저장되었습니다");
      } catch (err) {
        console.error("Realtime Database 저장 실패:", err);
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = "💾 전체 저장";
        }
        openModal("저장 실패", `Firebase Realtime Database 저장 중 오류가 발생했습니다.<br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`);
      }
    });
  }

  /* ---------------- Raw Namumark Source Editor ---------------- */
  function renderSourceEditView(title, query) {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    cleanupChromeEditable();

    const main = document.getElementById("mainCard");
    const doc = state.docs[title];
    const secParam = query.get("section");
    const initialContent = doc ? getLatestRev(doc).content : createIdolTeamTemplate(title);
    const siteName = state.siteName || "바다위키";

    document.title = `${title} (소스 편집) - ${siteName}`;
    main.innerHTML = `
      ${renderDocHeader(title, "source", doc)}
      ${doc && doc.acl === "protected" ? `<div class="redirect-banner">이 문서는 <strong>ACL 보호</strong> 상태입니다. (더보기 ⋮ 메뉴에서 ACL 해제 또는 <a data-nav="${escapeHtml(title)}" data-view="discuss">편집 요청 토론</a>을 이용할 수 있습니다.)</div>` : ""}
      <div class="subview-tabs">
        <button class="tab-pill active" id="tabEditMode">나무마크 소스 편집</button>
        <button class="tab-pill" id="tabPreviewMode">미리보기</button>
        <button class="btn-xs" id="toFullPageEditBtn" style="margin-left:auto;">⚡ 전체 페이지 직접 편집으로 전환</button>
        ${secParam ? `<span style="font-size:12.5px;color:var(--text-muted);align-self:center;">문단: ${escapeHtml(secParam)}</span>` : ""}
      </div>
      <div id="editorPane">
        <div class="editor-toolbar">
          <button class="tb-btn" data-wrap="'''|'''"><strong>B</strong> 굵게</button>
          <button class="tb-btn" data-wrap="''|''"><em>I</em> 기울임</button>
          <button class="tb-btn" data-wrap="~~|~~"><del>S</del> 취소선</button>
          <button class="tb-btn" data-wrap="[[|]]">내부 링크</button>
          <button class="tb-btn" data-wrap="[* |]">각주</button>
          <button class="tb-btn" data-wrap="== | ==">제목</button>
          <button class="tb-btn" data-wrap="\n> |\n">인용구</button>
          <button class="tb-btn" data-wrap="\n{{{#!folding 접기 제목\n|\n}}}\n">접기</button>
          <button class="tb-btn" data-wrap="\n|| 열1 || 열2 ||\n|| 값1 || 값2 ||\n">표</button>
          <button class="tb-btn" data-wrap="[[분류:|]]">분류</button>
        </div>
        <textarea class="wiki-textarea" id="wikiEditorInput">${escapeHtml(initialContent)}</textarea>
      </div>
      <div id="previewPane" style="display:none;border:1px solid var(--border-main);padding:16px;border-radius:4px;min-height:240px;"></div>
      <div style="margin-top:12px;">
        <label style="display:block;font-size:13px;font-weight:700;margin-bottom:4px;">편집 요약 (Summary)</label>
        <input class="form-input" id="editSummaryInput" type="text" placeholder="수정 사유를 간단히 입력하세요 (예: 오탈자 수정, 내용 보강)" />
      </div>
      <div style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
        <span style="font-size:12.5px;color:var(--text-muted);">기여자 표기: <strong>${escapeHtml(getCurrentAuthor())}</strong> · CC BY-NC-SA 2.0 KR 라이선스에 동의합니다.</span>
        <div style="display:flex;gap:8px;">
          <button class="btn-secondary" id="cancelEditBtn">취소</button>
          <button class="btn-primary" id="saveEditBtn" ${doc && doc.acl === "protected" ? 'style="opacity:0.6"' : ""}>저장</button>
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
        const sel = textarea.value.slice(start, end) || "텍스트";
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
      const pane = document.getElementById("previewPane");
      pane.innerHTML = p.topHtml + (p.infoboxPayload ? renderIdolInfobox(p.infoboxPayload, state.docs) : "") + p.bodyHtml + (p.footnotes.length ? `<div class="footnotes-section"><strong>각주</strong><ol>${p.footnotes.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ol></div>` : "");
      pane.style.display = "block";
    };

    document.getElementById("cancelEditBtn").onclick = () => openDoc(title, { ignoreRedirect: true });
    document.getElementById("saveEditBtn").onclick = () => {
      if (doc && doc.acl === "protected") {
        openModal("편집 권한 부족 (ACL)", "이 문서는 보호 설정되어 있습니다. 우측 ⋮ 메뉴에서 ACL을 해제하거나 토론에서 편집 요청을 작성해 주세요.");
        return;
      }
      requireAdminAuth(async () => {
        const saveBtn = document.getElementById("saveEditBtn");
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.textContent = "저장 중...";
        }
        const nextContent = textarea.value;
        const summary = document.getElementById("editSummaryInput").value.trim() || (doc ? "문서 편집" : "새 문서 생성");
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
            revisions: [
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
            ]
          };
        }
        try {
          await saveDocToRtdb(targetDoc);
          state.docs[title] = targetDoc;
          saveState();
          renderSidebar();
          openDoc(title, { ignoreRedirect: true });
          showToast("저장되었습니다");
        } catch (err) {
          console.error("Realtime Database 저장 실패:", err);
          if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.textContent = "저장";
          }
          openModal("저장 실패", `Firebase Realtime Database 저장 중 오류가 발생했습니다.<br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`);
        }
      });
    };
  }

  function renderHistoryView(title) {
    isPageEditMode = false;
    document.body.classList.remove("is-page-editing");
    cleanupChromeEditable();

    const main = document.getElementById("mainCard");
    const doc = state.docs[title];
    document.title = `${title} (역사) - ${state.siteName || "바다위키"}`;
    if (!doc) {
      renderDocView(title, new URLSearchParams());
      return;
    }
    const revs = [...doc.revisions].reverse();

    main.innerHTML = `
      ${renderDocHeader(title, "history", doc)}
      <div class="subview-tabs">
        <button class="tab-pill active" data-htab="revs">문서 역사</button>
        <button class="tab-pill" data-htab="activity">문서 활동</button>
        <button class="tab-pill" data-htab="title">표제어 역사</button>
        <button class="btn-primary" id="compareSelectedBtn" style="margin-left:auto;padding:5px 12px;">선택 리비전 비교 (Diff)</button>
      </div>
      <div id="historyTabBody">
        <table class="history-table">
          <thead>
            <tr>
              <th style="width:52px;">비교</th>
              <th style="width:54px;">리비전</th>
              <th>작업</th>
              <th>증감</th>
              <th>기여자</th>
              <th>편집 요약</th>
              <th>시각</th>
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
                  <a data-nav-rev="${r.rev}">보기</a> ·
                  <a data-raw-rev="${r.rev}">RAW</a> ·
                  <a data-blame-rev="${r.rev}">Blame</a>
                  ${i > 0 ? ` · <a data-rollback-rev="${r.rev}">되돌리기</a>` : ""}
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
          document.getElementById("historyTabBody").innerHTML = `<div style="padding:16px;border:1px solid var(--border-main);border-radius:4px;">${t.dataset.htab === "activity" ? `현재 ACL 상태: <strong>${doc.acl === "protected" ? "보호됨" : "전체 편집 가능"}</strong> · 누적 리비전 ${doc.revisions.length}건` : `표제어 '<strong>${escapeHtml(title)}</strong>' 생성 시각: ${doc.revisions[0].createdAt}`}</div>`;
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
        openModal(`r${rv.rev} 원본 소스 (RAW)`, `<pre style="white-space:pre-wrap;font-size:12px;max-height:360px;overflow:auto;background:var(--bg-subtle);padding:10px;border:1px solid var(--border-main);">${escapeHtml(rv.content)}</pre>`);
      };
    });
    main.querySelectorAll("[data-blame-rev]").forEach((a) => {
      a.onclick = () => {
        const rv = doc.revisions.find((x) => String(x.rev) === a.dataset.blameRev);
        const lines = rv.content.split(/\r?\n/).slice(0, 60).map((ln) => `<div style="font-family:monospace;font-size:12px;"><span style="color:var(--brand);margin-right:8px;">r${rv.rev} (${escapeHtml(rv.author)})</span>${escapeHtml(ln)}</div>`).join("");
        openModal(`r${rv.rev} 줄 단위 작성 추적 (Blame)`, `<div style="max-height:360px;overflow:auto;">${lines}</div>`);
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
            revisions: [
              ...doc.revisions,
              {
                rev: latest.rev + 1,
                content: target.content,
                byteLength: target.byteLength,
                byteDiff: target.byteLength - latest.byteLength,
                summary: `r${target.rev} 버전으로 되돌리기`,
                author: getCurrentAuthor(),
                actionType: "revert",
                createdAt: ts
              }
            ]
          };
          try {
            await saveDocToRtdb(nextDoc);
            state.docs[title] = nextDoc;
            saveState();
            renderSidebar();
            renderHistoryView(title);
            showToast("저장되었습니다");
          } catch (err) {
            openModal("저장 실패", `되돌리기 저장 중 오류가 발생했습니다.<br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`);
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
        <span style="font-weight:700;align-self:center;">비교: r${rOld.rev} → r${rNew.rev}</span>
        <button class="tab-pill active" id="diffInlineBtn">인라인 보기</button>
        <button class="tab-pill" id="diffSplitBtn">나란히 보기</button>
        <button class="btn-secondary" style="margin-left:auto;" id="backToHistBtn">역사 목록</button>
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
    const doc = state.docs[title] || null;
    const threads = state.discussions[title] || [];
    document.title = `${title} (토론) - ${state.siteName || "바다위키"}`;

    main.innerHTML = `
      ${renderDocHeader(title, "discuss", doc)}
      <div style="border:1px solid var(--border-main);padding:14px;border-radius:4px;background:var(--bg-subtle);margin-bottom:16px;">
        <div style="font-weight:700;margin-bottom:8px;">새 토론 / 편집 요청 생성</div>
        <div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
          <input class="form-input" id="newThreadTopic" placeholder="토론 주제를 입력하세요" style="flex:1;min-width:200px;" />
          <select class="form-input" id="newThreadKind" style="width:150px;">
            <option value="normal">일반 토론</option>
            <option value="edit_request">편집 요청</option>
          </select>
        </div>
        <textarea class="form-input" id="newThreadComment" rows="3" placeholder="첫 번째 의견을 작성하세요 (기여자: ${escapeHtml(getCurrentAuthor())})"></textarea>
        <div style="text-align:right;margin-top:8px;">
          <button class="btn-primary" id="createThreadBtn">스레드 생성</button>
        </div>
      </div>

      ${threads.length === 0 ? `<p style="color:var(--text-muted);">아직 등록된 토론이 없습니다.</p>` : threads.map((th) => {
        const stCls = th.status === "open" ? "status-open" : th.status === "paused" ? "status-paused" : "status-closed";
        const stLabel = th.status === "open" ? "열린 토론" : th.status === "paused" ? "중지된 토론" : "닫힌 토론";
        return `
          <div class="thread-card">
            <div class="thread-head">
              <div>
                ${th.kind === "edit_request" ? `<span class="pill-badge" style="background:var(--brand);color:#fff;border:0;">편집 요청</span>` : ""}
                ${escapeHtml(th.topic)}
              </div>
              <div style="display:flex;align-items:center;gap:6px;">
                <span class="status-badge ${stCls}">${stLabel}</span>
                <select class="form-input" data-status-thread="${th.id}" style="width:auto;padding:2px 6px;font-size:12px;">
                  <option value="open" ${th.status === "open" ? "selected" : ""}>열림</option>
                  <option value="paused" ${th.status === "paused" ? "selected" : ""}>중지</option>
                  <option value="closed" ${th.status === "closed" ? "selected" : ""}>닫힘</option>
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
                <input class="form-input" data-reply-input="${th.id}" placeholder="의견 작성 (비로그인 시 IP 기록: ${escapeHtml(getCurrentAuthor())})" />
                <button class="btn-primary" data-reply-btn="${th.id}" style="white-space:nowrap;">전송</button>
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
        console.error("토론 저장 실패:", err);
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
            console.error("토론 상태 저장 실패:", err);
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
            console.error("토론 댓글 저장 실패:", err);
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
    document.title = `검색: ${q} - ${state.siteName || "바다위키"}`;
    const matches = [];
    for (const [title, doc] of Object.entries(state.docs)) {
      const text = getLatestRev(doc).content;
      if (title.toLowerCase().includes(q.toLowerCase()) || text.toLowerCase().includes(q.toLowerCase())) {
        const snippet = text
          .replace(/\{\{\{#!(idol_nav|idol_infobox)\n[\s\S]*?\n\}\}\}/g, "")
          .replace(/\{\{\{#![^\}]+\}\}\}/g, "")
          .replace(/\[\[분류:[^\]]+\]\]/g, "")
          .trim()
          .slice(0, 140);
        matches.push({ title, snippet, updatedAt: doc.updatedAt });
      }
    }
    main.innerHTML = `
      <h1 style="margin-top:0;">검색 결과: '${escapeHtml(q)}'</h1>
      <div style="margin-bottom:14px;padding:10px 14px;border:1px solid var(--border-main);border-radius:4px;background:var(--bg-subtle);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <span>${state.docs[q] ? `정확히 일치하는 문서: <a data-nav="${escapeHtml(q)}"><strong>${escapeHtml(q)}</strong></a>` : `<strong>'${escapeHtml(q)}'</strong> 문서가 아직 없습니다.`}</span>
        ${!state.docs[q] && q ? `<button class="btn-primary" id="searchCreateBtn">'${escapeHtml(q)}' 새 아이돌 팀 만들기</button>` : ""}
      </div>
      ${matches.length === 0 ? `<p style="color:var(--text-muted);">검색어가 포함된 문서를 찾지 못했습니다.</p>` : matches.map((m) => `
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
    document.title = `최근 변경 - ${state.siteName || "바다위키"}`;
    const filter = query.get("type") || "all";
    const all = [];
    for (const [title, doc] of Object.entries(state.docs)) {
      for (const r of doc.revisions) all.push({ title, ...r });
    }
    all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const filtered = filter === "all" ? all : all.filter((r) => r.actionType === filter);

    main.innerHTML = `
      <h1 style="margin-top:0;">최근 변경</h1>
      <div class="subview-tabs">
        ${[["all", "전체"], ["edit", "편집"], ["create", "생성"], ["revert", "되돌리기"]].map(([k, lb]) => `<button class="tab-pill ${filter === k ? "active" : ""}" data-rc-filter="${k}">${lb}</button>`).join("")}
      </div>
      <table class="history-table">
        <thead><tr><th>문서</th><th>유형</th><th>증감</th><th>기여자</th><th>편집 요약</th><th>시각</th></tr></thead>
        <tbody>
          ${filtered.slice(0, 50).map((r) => `<tr>
            <td><a data-nav="${escapeHtml(r.title)}"><strong>${escapeHtml(r.title)}</strong></a></td>
            <td>${r.actionType === "create" ? "생성" : r.actionType === "revert" ? "되돌리기" : "편집"}</td>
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
    document.title = `최근 토론 - ${state.siteName || "바다위키"}`;
    const filter = query.get("status") || "all";
    const rows = [];
    for (const [title, list] of Object.entries(state.discussions)) {
      for (const d of list) rows.push({ title, ...d });
    }
    rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const filtered = filter === "all" ? rows : rows.filter((d) => d.status === filter);

    main.innerHTML = `
      <h1 style="margin-top:0;">최근 토론</h1>
      <div class="subview-tabs">
        ${[["all", "전체"], ["open", "열린 토론"], ["paused", "중지된 토론"], ["closed", "닫힌 토론"]].map(([k, lb]) => `<button class="tab-pill ${filter === k ? "active" : ""}" data-rd-filter="${k}">${lb}</button>`).join("")}
      </div>
      ${filtered.map((d) => {
        const stCls = d.status === "open" ? "status-open" : d.status === "paused" ? "status-paused" : "status-closed";
        const stLabel = d.status === "open" ? "열린 토론" : d.status === "paused" ? "중지" : "닫힘";
        return `<div style="padding:10px 0;border-bottom:1px solid var(--border-light);display:flex;justify-content:space-between;align-items:center;gap:10px;">
          <div>
            <span class="status-badge ${stCls}" style="margin-right:6px;">${stLabel}</span>
            <a data-nav="${escapeHtml(d.title)}" data-view="discuss"><strong>${escapeHtml(d.title)}</strong> - ${escapeHtml(d.topic)}</a>
          </div>
          <span style="font-size:12px;color:var(--text-muted);white-space:nowrap;">${relativeTime(d.updatedAt)}</span>
        </div>`;
      }).join("") || `<p style="color:var(--text-muted);">해당 상태의 토론이 없습니다.</p>`}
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
    const titles = Object.keys(state.docs);

    if (kind === "backlinks") {
      const target = query.get("target") || getLatestEditedDocTitle() || DEFAULT_DOC;
      const links = getBacklinks(target);
      main.innerHTML = `<h1 style="margin-top:0;">여기를 가리키는 문서: ${escapeHtml(target)}</h1>
        <p><a data-nav="${escapeHtml(target)}">← 문서로 돌아가기</a></p>
        <ul>${links.length ? links.map((l) => `<li><a data-nav="${escapeHtml(l.title)}">${escapeHtml(l.title)}</a> ${l.isRedirect ? '<span class="pill-badge">넘겨주기</span>' : ""}</li>`).join("") : "<li>역링크가 없습니다.</li>"}</ul>`;
      return;
    }
    if (kind === "needed") {
      const missing = new Set();
      for (const doc of Object.values(state.docs)) {
        for (const link of extractInternalLinks(getLatestRev(doc).content)) {
          if (!state.docs[link]) missing.add(link);
        }
      }
      main.innerHTML = `<h1 style="margin-top:0;">작성이 필요한 문서</h1>
        <ul>${[...missing].map((m) => `<li><a class="wiki-missing" data-nav="${escapeHtml(m)}">${escapeHtml(m)}</a></li>`).join("") || "<li>없음</li>"}</ul>`;
      return;
    }
    if (kind === "orphaned") {
      const orphaned = titles.filter((t) => t !== "바다위키:대문" && getBacklinks(t).length === 0);
      main.innerHTML = `<h1 style="margin-top:0;">고립된 문서</h1><ul>${orphaned.map((t) => `<li><a data-nav="${escapeHtml(t)}">${escapeHtml(t)}</a></li>`).join("")}</ul>`;
      return;
    }
    if (kind === "uncategorized") {
      const uncat = titles.filter((t) => extractCategories(getLatestRev(state.docs[t]).content).length === 0);
      main.innerHTML = `<h1 style="margin-top:0;">분류가 되지 않은 문서</h1><ul>${uncat.map((t) => `<li><a data-nav="${escapeHtml(t)}">${escapeHtml(t)}</a></li>`).join("") || "<li>모든 문서에 분류가 있습니다.</li>"}</ul>`;
      return;
    }
    if (kind === "short" || kind === "long") {
      const sorted = [...titles].sort((a, b) => {
        const la = getLatestRev(state.docs[a]).byteLength;
        const lb = getLatestRev(state.docs[b]).byteLength;
        return kind === "short" ? la - lb : lb - la;
      });
      main.innerHTML = `<h1 style="margin-top:0;">${kind === "short" ? "내용이 짧은 문서" : "내용이 긴 문서"}</h1>
        <ul>${sorted.map((t) => `<li><a data-nav="${escapeHtml(t)}">${escapeHtml(t)}</a> <span style="color:var(--text-muted);">(${getLatestRev(state.docs[t]).byteLength} byte)</span></li>`).join("")}</ul>`;
      return;
    }
    if (kind === "old") {
      const sorted = [...titles].sort((a, b) => state.docs[a].updatedAt.localeCompare(state.docs[b].updatedAt));
      main.innerHTML = `<h1 style="margin-top:0;">편집된 지 오래된 문서</h1>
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
        main.innerHTML = `<h1 style="margin-top:0;">분류:${escapeHtml(selCat)}</h1>
          <ul>${(catMap[selCat] || []).map((t) => `<li><a data-nav="${escapeHtml(t)}">${escapeHtml(t)}</a></li>`).join("")}</ul>`;
        return;
      }
      main.innerHTML = `<h1 style="margin-top:0;">분류 목록</h1>
        <ul>${Object.entries(catMap).map(([c, list]) => `<li><a data-special-cat="${escapeHtml(c)}">${escapeHtml(c)}</a> (${list.length})</li>`).join("")}</ul>`;
      return;
    }
    if (kind === "favorites") {
      const favs = titles.filter((t) => state.docs[t].starredByUser);
      main.innerHTML = `<h1 style="margin-top:0;">내 즐겨찾기 문서</h1>
        <ul>${favs.length ? favs.map((t) => `<li><a data-nav="${escapeHtml(t)}">${escapeHtml(t)}</a></li>`).join("") : "<li>즐겨찾기(☆)한 문서가 없습니다.</li>"}</ul>`;
      return;
    }
    if (kind === "license") {
      const totalRevs = Object.values(state.docs).reduce((s, d) => s + d.revisions.length, 0);
      main.innerHTML = `<h1 style="margin-top:0;">위키 통계 및 라이선스</h1>
        <ul>
          <li>총 문서 수: <strong>${titles.length}</strong>개</li>
          <li>총 리비전 수: <strong>${totalRevs}</strong>건</li>
          <li>콘텐츠 라이선스: <strong>CC BY-NC-SA 2.0 KR</strong></li>
          <li>스킨 테마: <strong>espejo</strong> 구현체 (라이트 / 다크 / 블랙 모드 지원)</li>
        </ul>
        <button class="btn-secondary" id="resetWikiDataBtn" style="margin-top:10px;">초기 시드 데이터로 초기화</button>`;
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
            showToast("저장되었습니다");
          } catch (err) {
            openModal("초기화 실패", `Realtime Database 초기화 중 오류가 발생했습니다.<br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`);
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
          console.error("즐겨찾기 저장 실패:", err);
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
        openModal(`${title} 원본 (RAW)`, `<pre style="white-space:pre-wrap;font-size:12px;max-height:360px;overflow:auto;background:var(--bg-subtle);padding:10px;border:1px solid var(--border-main);">${escapeHtml(getLatestRev(doc).content)}</pre>`);
      };
      document.getElementById("actAclBtn").onclick = () => {
        if (!doc) return;
        requireAdminAuth(async () => {
          doc.acl = doc.acl === "protected" ? "all" : "protected";
          try {
            await saveDocToRtdb(doc);
            saveState();
            route();
            showToast("저장되었습니다");
          } catch (err) {
            openModal("저장 실패", `ACL 설정 저장 중 오류가 발생했습니다.<br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`);
          }
        });
      };
    }
  }

  function openNewIdolModal() {
    openModal("새 아이돌 팀 / 멤버 문서 만들기", `
      <p style="margin-top:0;">새로 만들 아이돌 팀(또는 멤버) 이름을 입력하세요. 공통 분류·인포박스·목차가 자동 생성되며 전체 편집 모드로 바로 열립니다.</p>
      <div style="margin-bottom:10px;">
        <label style="display:block;font-weight:700;margin-bottom:4px;">문서 양식</label>
        <select class="form-input" id="newIdolTemplateType">
          <option value="team" selected>아이돌 팀 (걸그룹) 양식</option>
          <option value="idol">개인 아이돌 멤버 양식</option>
        </select>
      </div>
      <div style="margin-bottom:12px;">
        <label style="display:block;font-weight:700;margin-bottom:4px;">이름</label>
        <input class="form-input" id="newIdolNameInput" placeholder="예: NMIXX, ILLIT, BABYMONSTER, 나만의 걸그룹" />
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button class="btn-primary" id="confirmNewIdolBtn">생성 및 전체 편집 시작</button>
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

  function showFootnotePopover(fnRef) {
    if (!state.settings.footnotePopup) return;
    const pop = document.getElementById("footnotePopover");
    pop.textContent = fnRef.dataset.fn;
    const rect = fnRef.getBoundingClientRect();
    const cardRect = document.getElementById("mainCard").getBoundingClientRect();
    const maxLeft = Math.min(window.innerWidth - 350, cardRect.right - 344);
    pop.style.left = Math.max(12, Math.min(maxLeft, rect.left)) + "px";
    pop.style.top = (rect.bottom + 8) + "px";
    pop.classList.add("open");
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
        main.innerHTML = `<div class="loading-state-box">Firebase Realtime Database에서 위키 문서를 불러오는 중입니다...</div>`;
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
    if (fnRef) showFootnotePopover(fnRef);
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
      const target = document.getElementById(foldTrig.dataset.foldTarget);
      if (target) target.classList.toggle("open");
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

    const fnRef = e.target.closest(".footnote-ref");
    if (fnRef) {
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
    const adminTag = isAdminAuthenticated() ? " · 관리자 인증됨" : "";
    document.getElementById("userStatusLabel").textContent = (state.user.loggedIn ? `로그인: ${state.user.name}` : `비로그인 (${state.user.name})`) + adminTag;
    const lockBtn = document.getElementById("adminLockBtn");
    if (lockBtn) lockBtn.style.display = isAdminAuthenticated() ? "flex" : "none";
    document.getElementById("userDropdown").classList.toggle("open");
  };
  const adminLockBtn = document.getElementById("adminLockBtn");
  if (adminLockBtn) {
    adminLockBtn.onclick = () => {
      setAdminAuthenticated(false);
      document.getElementById("userDropdown").classList.remove("open");
      showToast("관리자 인증이 해제되었습니다");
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
    openModal("계정 로그인 / 닉네임 설정", `
      <p style="margin-top:0;">기여자 이름으로 사용할 닉네임을 입력하거나 비로그인(IP) 모드로 전환합니다.</p>
      <input class="form-input" id="loginNickInput" value="${state.user.loggedIn ? escapeHtml(state.user.name) : ""}" placeholder="닉네임 입력 (예: bada_user)" />
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
        <button class="btn-secondary" id="logoutIpBtn">비로그인(IP) 전환</button>
        <button class="btn-primary" id="confirmLoginBtn">로그인 적용</button>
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
    openModal("위키 환경설정 (espejo 스킨)", `
      <div style="margin-bottom:12px;">
        <label style="display:block;font-weight:700;margin-bottom:4px;">화면 테마</label>
        <select class="form-input" id="themeSelect">
          <option value="light" ${state.settings.theme === "light" ? "selected" : ""}>라이트 모드 (기본)</option>
          <option value="dark" ${state.settings.theme === "dark" ? "selected" : ""}>다크 모드 (어두운 회색 + 주황 링크)</option>
          <option value="black" ${state.settings.theme === "black" ? "selected" : ""}>완전 블랙 모드 (#000000)</option>
        </select>
      </div>
      <div style="margin-bottom:14px;">
        <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
          <input type="checkbox" id="footnotePopupCheck" ${state.settings.footnotePopup !== false ? "checked" : ""} />
          <span>각주 미리보기 팝업 사용</span>
        </label>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button class="btn-primary" id="saveSettingsBtn">설정 저장</button>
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
      state.siteName = m.siteName || "바다위키";
      state.trendingTitle = m.trendingTitle || "실시간 검색어";
      state.recentTitle = m.recentTitle || "최근 변경";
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
      showToast("오프라인(로컬) 모드로 실행 중입니다");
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
          state.siteName = metaVal.siteName || "바다위키";
          state.trendingTitle = metaVal.trendingTitle || "실시간 검색어";
          state.recentTitle = metaVal.recentTitle || "최근 변경";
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
      console.error("Realtime Database 초기 로드 실패:", err);
      isInitialLoading = false;
      renderSidebar();
      route();
      openModal(
        "Realtime Database 연결 알림",
        `Firebase Realtime Database에서 데이터를 불러오지 못해 로컬 캐시 데이터로 표시합니다.<br><span style="font-size:12px;color:var(--text-muted);">(Firebase 콘솔의 Realtime Database 규칙 또는 네트워크 상태를 확인해 주세요.)</span><br><code style="font-size:12px;">${escapeHtml(err?.message || String(err))}</code>`
      );
    }
  }

  initRtdbAndLoad();
})();
