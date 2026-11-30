(function () {
  "use strict";

  const {
    STORAGE_KEY,
    nowStr,
    escapeHtml,
    byteLen,
    renderInfoboxForContent,
    renderCustomBlock,
    createInitialState
  } = window.BADAWIKI_DATA;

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

  let state = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.docs && parsed.docs["NewJeans"]) {
          return parsed;
        }
      }
    } catch (_) {}
    const init = createInitialState();
    saveState(init);
    return init;
  }

  function saveState(next = state) {
    state = next;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  state = loadState();

  /* ---------------- Theme & Helpers ---------------- */
  function applyTheme() {
    const theme = state.settings.theme || "light";
    if (theme === "light") {
      document.documentElement.removeAttribute("data-theme");
    } else {
      document.documentElement.setAttribute("data-theme", theme);
    }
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
  function parseWikiDocument(rawContent) {
    const footnotes = [];
    const namedFootnotes = {};
    const toc = [];
    const hasInfobox = rawContent.includes("{{{#!newjeans_infobox}}}") || rawContent.includes("{{{#!drama_infobox}}}") || /\{\{\{#!member_infobox_[a-z]+\}\}\}/.test(rawContent);

    const blocks = [];
    let working = rawContent.replace(/\[\[분류:[^\]]+\]\]\n?/g, "");

    working = working.replace(/\{\{\{#!folding\s+([^\n]+)\n([\s\S]*?)\n\}\}\}/g, (_, title, body) => {
      const idx = blocks.length;
      blocks.push({ type: "folding", title: title.trim(), body });
      return `\n@@BLOCK_${idx}@@\n`;
    });

    working = working.replace(/\{\{\{#!([a-zA-Z0-9_]+)\}\}\}/g, (_, token) => {
      const idx = blocks.length;
      blocks.push({ type: "custom", token });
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

      // Bold & Italic after escapeHtml (single quotes are &#39;)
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
          html += `</div>`;
          currentSecOpen = false;
        }
      }

      while (i < lines.length) {
        const line = lines[i];

        const bm = line.trim().match(/^@@BLOCK_(\d+)@@$/);
        if (bm) {
          const blk = blocks[Number(bm[1])];
          if (blk.type === "custom") {
            const isInfoboxToken = blk.token === "drama_infobox" || blk.token === "newjeans_infobox" || blk.token.startsWith("member_infobox_");
            if (!(isInfoboxToken && toc.length === 0)) {
              html += renderCustomBlock(blk.token);
            }
          } else if (blk.type === "folding") {
            const fid = `fold_${bm[1]}_${Math.random().toString(36).slice(2, 6)}`;
            html += `<div class="fold-block">
              <div class="fold-trigger" data-fold-target="${fid}">[ ${escapeHtml(blk.title)} · 펼치기 / 접기 ]</div>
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
          const slug = "sec-" + rawTitle.replace(/\s+/g, "-").replace(/[^\w가-힣-]/g, "");
          toc.push({ level, numLabel, title: rawTitle, slug });

          secIdCounter++;
          const secBodyId = `secbody_${secIdCounter}`;
          const hCls = level === 1 ? "wiki-h2" : level === 2 ? "wiki-h3" : "wiki-h4";
          html += `<div class="wiki-heading ${hCls}" id="${escapeHtml(slug)}" data-sec-toggle="${secBodyId}">
            <span class="wiki-heading-left"><span class="sec-chevron">⌄</span> <span class="wiki-sec-num">${numLabel}</span> ${formatInline(rawTitle)}</span>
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

    return { topHtml, bodyHtml, toc, footnotes, hasInfobox };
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
  }

  /* ---------------- Sidebar Rendering ---------------- */
  let tickerIdx = 0;
  function renderSidebar() {
    const top10 = state.trending.slice(0, 10);
    const cur = top10[tickerIdx % top10.length];
    const tickerEl = document.getElementById("trendingTicker");
    tickerEl.innerHTML = `<span class="trending-rank-num">${(tickerIdx % top10.length) + 1}</span>
      <a data-nav="${escapeHtml(cur.keyword)}">${escapeHtml(cur.keyword)}</a>`;

    const dropEl = document.getElementById("trendingDropdown");
    dropEl.innerHTML = `<div class="side-card-head"><span class="side-card-head-left">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 21V9h8v12M3 21v-6h5M16 21v-9h5"/></svg>
      실시간 검색어</span></div>` +
      top10.map((item, idx) => `<div class="trending-row">
        <span class="trending-rank-num">${idx + 1}</span>
        <a data-nav="${escapeHtml(item.keyword)}">${escapeHtml(item.keyword)}</a>
      </div>`).join("");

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
    tickerIdx = (tickerIdx + 1) % Math.min(10, state.trending.length);
    const top10 = state.trending.slice(0, 10);
    const cur = top10[tickerIdx];
    const tickerEl = document.getElementById("trendingTicker");
    if (tickerEl && cur) {
      tickerEl.innerHTML = `<span class="trending-rank-num">${tickerIdx + 1}</span>
        <a data-nav="${escapeHtml(cur.keyword)}">${escapeHtml(cur.keyword)}</a>`;
    }
  }, 3200);

  /* ---------------- View Renderers ---------------- */
  function renderDocHeader(title, activeView, doc) {
    const isProtected = doc && doc.acl === "protected";
    const stars = doc ? doc.stars : 0;
    const starText = stars >= 1000 ? `${Math.floor(stars / 1000)}k` : String(stars);
    const openDiscuss = hasOpenDiscussion(title);
    const updatedText = doc ? doc.updatedAt : "새 문서";

    return `
      <div class="doc-header">
        <div class="doc-title-area">
          <h1>${escapeHtml(title)}</h1>
          <div class="doc-meta-time">${doc ? `최근 수정 시각: ${escapeHtml(updatedText)}` : "아직 생성되지 않은 문서입니다."}</div>
        </div>
        <div class="doc-actions">
          <button class="doc-act-btn ${doc && doc.starredByUser ? "star-active" : ""}" id="starDocBtn" title="즐겨찾기">
            <span class="star-badge">${starText}</span>
            ${doc && doc.starredByUser ? "★" : "☆"}
          </button>
          <button class="doc-act-btn ${activeView === "edit" ? "active-tab" : ""}" id="editDocBtn">
            ${isProtected ? "편집 🔒" : "편집"}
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
    const main = document.getElementById("mainCard");
    const doc = state.docs[title];
    const fromRedirect = query.get("from");
    const revParam = query.get("rev");

    if (!doc) {
      document.title = `${title} - 바다위키`;
      main.innerHTML = `
        ${renderDocHeader(title, "view", null)}
        <div style="border:1px solid var(--border-main);padding:24px;border-radius:4px;background:var(--bg-subtle);text-align:center;">
          <h2 style="margin-top:0;">해당 문서를 찾을 수 없습니다.</h2>
          <p style="color:var(--text-muted);">'<strong>${escapeHtml(title)}</strong>' 문서는 아직 존재하지 않습니다. 직접 새 문서를 작성해 보세요.</p>
          <div style="display:flex;gap:10px;justify-content:center;margin-top:16px;">
            <button class="btn-primary" id="createNewDocBtn">새 문서 만들기</button>
            <button class="btn-secondary" id="searchFullTextBtn">본문에서 '${escapeHtml(title)}' 검색</button>
          </div>
        </div>
      `;
      bindDocHeaderEvents(title, null);
      document.getElementById("createNewDocBtn").onclick = () => navigateTo(`#/w/${encodeURIComponent(title)}?view=edit`);
      document.getElementById("searchFullTextBtn").onclick = () => navigateTo(`#/Search?q=${encodeURIComponent(title)}`);
      return;
    }

    const targetRev = revParam ? doc.revisions.find((r) => String(r.rev) === revParam) || getLatestRev(doc) : getLatestRev(doc);
    const content = targetRev.content;
    const cats = extractCategories(content);
    const parsed = parseWikiDocument(content);
    document.title = `${title} - 바다위키`;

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
            ${parsed.toc.map((t) => `<li class="toc-item toc-lvl-${Math.min(t.level, 3)}"><a href="#${escapeHtml(t.slug)}" data-scroll-to="${escapeHtml(t.slug)}">${escapeHtml(t.numLabel)}</a> ${escapeHtml(t.title)}</li>`).join("")}
          </ul>
        </div>`
      : "";

    const splitSection = (parsed.toc.length > 0 || parsed.hasInfobox)
      ? `<div class="article-top-split">
          ${tocHtml}
          ${parsed.hasInfobox ? renderInfoboxForContent(content) : ""}
        </div>`
      : "";

    const footnotesHtml = parsed.footnotes.length > 0
      ? `<div class="footnotes-section">
          <strong>각주</strong>
          <ol>${parsed.footnotes.map((fn) => `<li>${escapeHtml(fn)}</li>`).join("")}</ol>
        </div>`
      : "";

    main.innerHTML = `
      ${renderDocHeader(title, "view", doc)}
      ${fromRedirect ? `<div class="redirect-banner"><strong>${escapeHtml(fromRedirect)}</strong>에서 넘어왔습니다. (<a data-nav-raw-redir="${escapeHtml(fromRedirect)}">넘겨주기 문서 편집</a>)</div>` : ""}
      ${revParam ? `<div class="redirect-banner">현재 과거 리비전 <strong>r${targetRev.rev}</strong> (${targetRev.createdAt})을(를) 열람하고 있습니다. <a data-nav="${escapeHtml(title)}">최신 버전으로 이동</a></div>` : ""}
      ${catHtml}
      ${parsed.topHtml}
      ${splitSection}
      ${parsed.bodyHtml}
      ${footnotesHtml}
      <footer class="doc-footer">
        이 저작물은 <strong>CC BY-NC-SA 2.0 KR</strong>에 따라 이용할 수 있습니다. (단, 라이선스가 명시된 일부 문서 및 삽화 제외)<br>
        기여하신 문서의 저작권은 각 기여자에게 있으며, 각 기여자는 기여하신 부분의 저작권을 갖습니다. · <em>espejo skin clone</em>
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

  function renderEditView(title, query) {
    const main = document.getElementById("mainCard");
    const doc = state.docs[title];
    const secParam = query.get("section");
    const initialContent = doc ? getLatestRev(doc).content : `[[분류:새 문서]]\n== 개요 ==\n'''${title}'''에 대한 설명을 작성하세요.\n\n== 상세 ==\n여기에 상세 내용을 입력합니다.[* 각주 예시]`;

    document.title = `${title} (편집) - 바다위키`;
    main.innerHTML = `
      ${renderDocHeader(title, "edit", doc)}
      ${doc && doc.acl === "protected" ? `<div class="redirect-banner">이 문서는 <strong>ACL 보호</strong> 상태입니다. (더보기 ⋮ 메뉴에서 ACL 해제 또는 <a data-nav="${escapeHtml(title)}" data-view="discuss">편집 요청 토론</a>을 이용할 수 있습니다.)</div>` : ""}
      <div class="subview-tabs">
        <button class="tab-pill active" id="tabEditMode">편집기</button>
        <button class="tab-pill" id="tabPreviewMode">미리보기</button>
        ${secParam ? `<span style="margin-left:auto;font-size:12.5px;color:var(--text-muted);align-self:center;">문단 편집: ${escapeHtml(secParam)}</span>` : ""}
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
      const p = parseWikiDocument(textarea.value);
      const pane = document.getElementById("previewPane");
      pane.innerHTML = p.topHtml + p.bodyHtml + (p.footnotes.length ? `<div class="footnotes-section"><strong>각주</strong><ol>${p.footnotes.map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ol></div>` : "");
      pane.style.display = "block";
    };

    document.getElementById("cancelEditBtn").onclick = () => openDoc(title, { ignoreRedirect: true });
    document.getElementById("saveEditBtn").onclick = () => {
      if (doc && doc.acl === "protected") {
        openModal("편집 권한 부족 (ACL)", "이 문서는 보호 설정되어 있습니다. 우측 ⋮ 메뉴에서 ACL을 해제하거나 토론에서 편집 요청을 작성해 주세요.");
        return;
      }
      const nextContent = textarea.value;
      const summary = document.getElementById("editSummaryInput").value.trim() || (doc ? "문서 편집" : "새 문서 생성");
      const ts = nowStr();
      if (!state.docs[title]) {
        state.docs[title] = {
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
        state.docs[title].revisions.push({
          rev: prev.rev + 1,
          content: nextContent,
          byteLength: nextLen,
          byteDiff: nextLen - prev.byteLength,
          summary,
          author: getCurrentAuthor(),
          actionType: "edit",
          createdAt: ts
        });
        state.docs[title].updatedAt = ts;
      }
      saveState();
      renderSidebar();
      openDoc(title, { ignoreRedirect: true });
    };
  }

  function renderHistoryView(title) {
    const main = document.getElementById("mainCard");
    const doc = state.docs[title];
    document.title = `${title} (역사) - 바다위키`;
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
        const target = doc.revisions.find((x) => String(x.rev) === a.dataset.rollbackRev);
        const latest = getLatestRev(doc);
        const ts = nowStr();
        doc.revisions.push({
          rev: latest.rev + 1,
          content: target.content,
          byteLength: target.byteLength,
          byteDiff: target.byteLength - latest.byteLength,
          summary: `r${target.rev} 버전으로 되돌리기`,
          author: getCurrentAuthor(),
          actionType: "revert",
          createdAt: ts
        });
        doc.updatedAt = ts;
        saveState();
        renderSidebar();
        renderHistoryView(title);
      };
    });
  }

  function renderDiffView(title, query) {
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
    const main = document.getElementById("mainCard");
    const doc = state.docs[title] || null;
    const threads = state.discussions[title] || [];
    document.title = `${title} (토론) - 바다위키`;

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
    document.getElementById("createThreadBtn").onclick = () => {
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
      renderDiscussView(title);
    };

    main.querySelectorAll("[data-status-thread]").forEach((sel) => {
      sel.onchange = () => {
        const th = (state.discussions[title] || []).find((x) => x.id === sel.dataset.statusThread);
        if (th) {
          th.status = sel.value;
          th.updatedAt = nowStr();
          saveState();
          renderDiscussView(title);
        }
      };
    });

    main.querySelectorAll("[data-reply-btn]").forEach((btn) => {
      btn.onclick = () => {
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
          renderDiscussView(title);
        }
      };
    });
  }

  function renderSearchView(query) {
    const q = (query.get("q") || "").trim();
    const main = document.getElementById("mainCard");
    document.title = `검색: ${q} - 바다위키`;
    const matches = [];
    for (const [title, doc] of Object.entries(state.docs)) {
      const text = getLatestRev(doc).content;
      const aliasHit = (doc.aliases || []).some((a) => a.toLowerCase().includes(q.toLowerCase()));
      if (title.toLowerCase().includes(q.toLowerCase()) || aliasHit || text.toLowerCase().includes(q.toLowerCase())) {
        const snippet = text.replace(/\{\{\{#![^\}]+\}\}\}/g, "").replace(/\[\[분류:[^\]]+\]\]/g, "").trim().slice(0, 140);
        matches.push({ title, snippet, updatedAt: doc.updatedAt });
      }
    }
    main.innerHTML = `
      <h1 style="margin-top:0;">검색 결과: '${escapeHtml(q)}'</h1>
      <div style="margin-bottom:14px;padding:10px 14px;border:1px solid var(--border-main);border-radius:4px;background:var(--bg-subtle);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;">
        <span>${state.docs[q] ? `정확히 일치하는 문서: <a data-nav="${escapeHtml(q)}"><strong>${escapeHtml(q)}</strong></a>` : `<strong>'${escapeHtml(q)}'</strong> 문서가 아직 없습니다.`}</span>
        ${!state.docs[q] && q ? `<button class="btn-primary" id="searchCreateBtn">'${escapeHtml(q)}' 문서 만들기</button>` : ""}
      </div>
      ${matches.length === 0 ? `<p style="color:var(--text-muted);">검색어가 포함된 문서를 찾지 못했습니다.</p>` : matches.map((m) => `
        <div style="padding:10px 0;border-bottom:1px solid var(--border-light);">
          <div style="font-size:16px;font-weight:700;"><a data-nav="${escapeHtml(m.title)}">${escapeHtml(m.title)}</a></div>
          <div style="font-size:13px;color:var(--text-muted);margin-top:3px;">${escapeHtml(m.snippet)}...</div>
        </div>
      `).join("")}
    `;
    const btn = document.getElementById("searchCreateBtn");
    if (btn) btn.onclick = () => navigateTo(`#/w/${encodeURIComponent(q)}?view=edit`);
  }

  function renderRecentChangesPage(query) {
    const main = document.getElementById("mainCard");
    document.title = "최근 변경 - 바다위키";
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
    const main = document.getElementById("mainCard");
    document.title = "최근 토론 - 바다위키";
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
    const main = document.getElementById("mainCard");
    const titles = Object.keys(state.docs);

    if (kind === "backlinks") {
      const target = query.get("target") || "100일의 거짓말";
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
        localStorage.removeItem(STORAGE_KEY);
        state = loadState();
        applyTheme();
        renderSidebar();
        openDoc("NewJeans");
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
      starBtn.onclick = () => {
        doc.starredByUser = !doc.starredByUser;
        doc.stars += doc.starredByUser ? 1 : -1;
        saveState();
        route();
      };
    }
    const editBtn = document.getElementById("editDocBtn");
    if (editBtn) editBtn.onclick = () => navigateTo(`#/w/${encodeURIComponent(title)}?view=edit`);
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
      document.getElementById("actBacklinksBtn").onclick = () => navigateTo(`#/Special:backlinks?target=${encodeURIComponent(title)}`);
      document.getElementById("actRawBtn").onclick = () => {
        if (!doc) return;
        openModal(`${title} 원본 (RAW)`, `<pre style="white-space:pre-wrap;font-size:12px;max-height:360px;overflow:auto;background:var(--bg-subtle);padding:10px;border:1px solid var(--border-main);">${escapeHtml(getLatestRev(doc).content)}</pre>`);
      };
      document.getElementById("actAclBtn").onclick = () => {
        if (!doc) return;
        doc.acl = doc.acl === "protected" ? "all" : "protected";
        saveState();
        route();
      };
    }
  }

  function openModal(title, bodyHtml) {
    document.querySelectorAll(".dropdown-menu").forEach((m) => m.classList.remove("open"));
    document.getElementById("modalTitle").textContent = title;
    document.getElementById("modalBody").innerHTML = bodyHtml;
    document.getElementById("appModal").classList.add("open");
  }
  function closeModal() {
    document.getElementById("appModal").classList.remove("open");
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
    const rawHash = window.location.hash || "#/w/" + encodeURIComponent("NewJeans");
    const [pathPart, queryPart] = rawHash.slice(1).split("?");
    const query = new URLSearchParams(queryPart || "");

    document.querySelectorAll(".dropdown-menu").forEach((m) => m.classList.remove("open"));
    document.getElementById("footnotePopover").classList.remove("open");

    if (pathPart === "/RecentChanges") return renderRecentChangesPage(query);
    if (pathPart === "/RecentDiscuss") return renderRecentDiscussPage(query);
    if (pathPart === "/Search") return renderSearchView(query);
    if (pathPart.startsWith("/Special:")) return renderSpecialPage(pathPart.slice(9), query);

    const title = pathPart.startsWith("/w/") ? decodeURIComponent(pathPart.slice(3)) : "NewJeans";
    const view = query.get("view") || "view";
    if (view === "edit") return renderEditView(title, query);
    if (view === "history") return renderHistoryView(title);
    if (view === "diff") return renderDiffView(title, query);
    if (view === "discuss") return renderDiscussView(title);
    return renderDocView(title, query);
  }

  document.addEventListener("mouseover", (e) => {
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
      navigateTo(`#/w/${encodeURIComponent(redirRaw.dataset.navRawRedir)}?view=edit`);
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
      const curTitle = decodeURIComponent((window.location.hash.split("/w/")[1] || "").split("?")[0] || "바다위키:대문");
      navigateTo(`#/w/${encodeURIComponent(curTitle)}?view=edit&section=${encodeURIComponent(secEdit.dataset.secEdit)}`);
      return;
    }

    const secToggle = e.target.closest("[data-sec-toggle]");
    if (secToggle) {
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
      return;
    }

    const videoCard = e.target.closest("[data-video-title]");
    if (videoCard) {
      openModal(`예고편 / 영상 미리보기 — ${videoCard.dataset.videoTitle}`, `
        <div style="background:#111;color:#fff;padding:36px 20px;border-radius:4px;text-align:center;">
          <div style="font-size:28px;color:#ff0000;margin-bottom:8px;">▶</div>
          <div style="font-weight:700;font-size:15px;">${escapeHtml(videoCard.dataset.videoTitle)}</div>
          <div style="font-size:12.5px;color:#aaa;margin-top:6px;">로컬 오프라인 데모 환경에서는 유튜브 플레이어 시뮬레이션 창이 표시됩니다.</div>
        </div>
      `);
    }
  });

  document.getElementById("navRecentChangesBtn").onclick = () => navigateTo("#/RecentChanges");
  document.getElementById("navRecentDiscussBtn").onclick = () => navigateTo("#/RecentDiscuss");
  document.getElementById("specialMenuToggle").onclick = (e) => {
    e.stopPropagation();
    document.getElementById("specialDropdown").classList.toggle("open");
  };
  document.getElementById("userMenuToggle").onclick = (e) => {
    e.stopPropagation();
    document.getElementById("userStatusLabel").textContent = state.user.loggedIn ? `로그인: ${state.user.name}` : `비로그인 (${state.user.name})`;
    document.getElementById("userDropdown").classList.toggle("open");
  };
  document.getElementById("randomDocBtn").onclick = () => {
    const titles = Object.keys(state.docs);
    openDoc(titles[Math.floor(Math.random() * titles.length)]);
  };

  const searchInput = document.getElementById("globalSearchInput");
  const acList = document.getElementById("autocompleteList");

  function findExactOrAliasDoc(q) {
    if (state.docs[q]) return q;
    const lower = q.toLowerCase();
    for (const [title, doc] of Object.entries(state.docs)) {
      if (title.toLowerCase() === lower) return title;
      if ((doc.aliases || []).some((a) => a.toLowerCase() === lower)) return title;
    }
    return null;
  }

  function updateAutocomplete() {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) {
      acList.classList.remove("open");
      return;
    }
    const matched = Object.entries(state.docs)
      .filter(([t, doc]) => t.toLowerCase().includes(q) || (doc.aliases || []).some((a) => a.toLowerCase().includes(q)))
      .map(([t]) => t)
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
      const hit = findExactOrAliasDoc(q);
      if (hit) openDoc(hit);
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
    openDoc(findExactOrAliasDoc(q) || q);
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
  document.getElementById("modalCloseBtn").onclick = closeModal;
  document.getElementById("appModal").onclick = (e) => { if (e.target.id === "appModal") closeModal(); };

  window.addEventListener("hashchange", route);

  applyTheme();
  renderSidebar();
  route();
})();
