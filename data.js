(function () {
  "use strict";

  const STORAGE_KEY = "badawiki_espejo_team_v4";
  const DEFAULT_DOC = "IVE";

  function nowStr(offsetMinutes = 0) {
    const d = new Date(Date.now() + offsetMinutes * 60000);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function byteLen(str) {
    return new TextEncoder().encode(str || "").length;
  }

  function stripColorMarkup(text) {
    return String(text || "")
      .replace(/\{\{\{#[0-9a-fA-F]{3,8}\s+/g, "")
      .replace(/\}\}\}/g, "");
  }

  function applyColorMarkup(escapedText) {
    let out = String(escapedText || "");
    let guard = 0;
    const hasColorRe = /\{\{\{#[0-9a-fA-F]{3,8}\s+(?:(?!\{\{\{#|\}\}\}).)+\}\}\}/;
    const replaceRe = /\{\{\{(#[0-9a-fA-F]{3,8})\s+((?:(?!\{\{\{#|\}\}\}).)+)\}\}\}/g;
    while (guard < 8 && hasColorRe.test(out)) {
      guard++;
      out = out.replace(replaceRe, (_, hex, inner) => `<span style="color:${hex};">${inner}</span>`);
    }
    return out;
  }

  function svgIdolPortrait(info, opts = {}) {
    if (info.imageUrl) {
      const posMap = { top: "center top", center: "center center", bottom: "center bottom" };
      const objPos = posMap[info.imagePosition] || "center center";
      return `<img class="infobox-photo-img" style="object-position:${objPos};" src="${escapeHtml(info.imageUrl)}" alt="${escapeHtml(stripColorMarkup(info.photoTitle || info.name || "Idol Profile"))}" />`;
    }
    const accent = info.accent || "#00a495";
    const name = escapeHtml(stripColorMarkup(info.photoTitle || info.name || "IDOL"));
    const eng = escapeHtml(stripColorMarkup(info.engName !== undefined ? info.engName : "K-POP ARTIST"));
    const group = escapeHtml(stripColorMarkup(info.groupLabel || "GIRL GROUP"));
    const hideText = Boolean(opts.hideText);
    const uid = "p_" + Math.random().toString(36).slice(2, 7);

    if (info.isTeam) {
      return `<svg viewBox="0 0 380 250" width="100%" style="display:block;background:${accent};">
        <defs>
          <linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${accent}"/>
            <stop offset="100%" stop-color="#191c22"/>
          </linearGradient>
        </defs>
        <rect width="380" height="250" fill="url(#${uid})"/>
        <circle cx="320" cy="44" r="70" fill="#ffffff" opacity="0.08"/>
        <circle cx="52" cy="210" r="80" fill="#ffffff" opacity="0.06"/>
        ${hideText ? "" : `<rect x="16" y="16" width="${Math.max(88, group.length * 10 + 28)}" height="24" rx="12" fill="rgba(0,0,0,0.34)"/>
        <text x="30" y="32" fill="#ffffff" font-size="11.5" font-weight="700" letter-spacing="1">${group}</text>`}
        <g opacity="0.92">
          <circle cx="96" cy="112" r="21" fill="#fde2d8"/>
          <path d="M68 178 Q74 138 96 138 Q118 138 124 178 Z" fill="#ffffff" opacity="0.82"/>
          <circle cx="144" cy="104" r="22" fill="#f9d8cc"/>
          <path d="M114 178 Q121 132 144 132 Q167 132 174 178 Z" fill="#ffffff" opacity="0.9"/>
          <circle cx="190" cy="96" r="24" fill="#fde2d8"/>
          <path d="M157 178 Q165 126 190 126 Q215 126 223 178 Z" fill="#ffffff"/>
          <circle cx="236" cy="104" r="22" fill="#f9d8cc"/>
          <path d="M206 178 Q213 132 236 132 Q259 132 266 178 Z" fill="#ffffff" opacity="0.9"/>
          <circle cx="284" cy="112" r="21" fill="#fde2d8"/>
          <path d="M256 178 Q262 138 284 138 Q306 138 312 178 Z" fill="#ffffff" opacity="0.82"/>
        </g>
        <rect x="0" y="182" width="380" height="68" fill="rgba(0,0,0,0.46)"/>
        ${hideText ? "" : `<text x="190" y="213" fill="#ffffff" font-size="25" font-weight="900" text-anchor="middle" letter-spacing="1">${name}</text>
        <text x="190" y="234" fill="#e5e9f0" font-size="11.5" font-weight="600" letter-spacing="1.4" text-anchor="middle">${eng}</text>`}
      </svg>`;
    }

    return `<svg viewBox="0 0 360 300" width="100%" style="display:block;background:${accent};">
      <defs>
        <linearGradient id="${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${accent}"/>
          <stop offset="100%" stop-color="#1f232a"/>
        </linearGradient>
      </defs>
      <rect width="360" height="300" fill="url(#${uid})"/>
      <circle cx="290" cy="54" r="76" fill="#ffffff" opacity="0.09"/>
      <circle cx="66" cy="248" r="92" fill="#ffffff" opacity="0.06"/>
      <circle cx="180" cy="112" r="46" fill="#fde2d8" opacity="0.95"/>
      <path d="M126 112 Q132 54 180 54 Q228 54 234 112 Q226 84 180 84 Q134 84 126 112 Z" fill="#23252c"/>
      <path d="M108 260 Q116 184 180 184 Q244 184 252 260 Z" fill="#ffffff" opacity="0.92"/>
      ${hideText ? "" : `<rect x="16" y="18" width="${Math.max(72, group.length * 10 + 26)}" height="24" rx="12" fill="rgba(0,0,0,0.32)"/>
      <text x="28" y="34" fill="#ffffff" font-size="11.5" font-weight="700" letter-spacing="1.2">${group}</text>`}
      <rect x="0" y="236" width="360" height="64" fill="rgba(0,0,0,0.42)"/>
      ${hideText ? "" : `<text x="180" y="264" fill="#ffffff" font-size="22" font-weight="800" text-anchor="middle">${name}</text>
      <text x="180" y="284" fill="#e5e9f0" font-size="11.5" font-weight="600" letter-spacing="1.4" text-anchor="middle">${eng}</text>`}
    </svg>`;
  }

  const FLAG_SVGS = {
    KR: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="KR"><rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="4.5" fill="#cd2e3a"/><path d="M10.5 10a4.5 4.5 0 0 0 9 0 2.25 2.25 0 0 1-4.5 0 2.25 2.25 0 0 0-4.5 0z" fill="#0047a0"/><g stroke="#111" stroke-width="1.1"><path d="M5 5l3-2M6 6.2l3-2M7 7.4l3-2"/><path d="M22 3l3 2M21 4.2l3 2M20 5.4l3 2"/><path d="M5 15l3 2M6 13.8l3 2M7 12.6l3 2"/><path d="M22 17l3-2M21 15.8l3-2M20 14.6l3-2"/></g></svg>`,
    US: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="US"><rect width="30" height="20" fill="#fff"/><g fill="#b22234"><rect y="0" width="30" height="1.54"/><rect y="3.08" width="30" height="1.54"/><rect y="6.16" width="30" height="1.54"/><rect y="9.24" width="30" height="1.54"/><rect y="12.32" width="30" height="1.54"/><rect y="15.4" width="30" height="1.54"/><rect y="18.46" width="30" height="1.54"/></g><rect width="12.5" height="10.8" fill="#3c3b6e"/><g fill="#fff"><circle cx="2.5" cy="2.2" r="0.6"/><circle cx="5.5" cy="2.2" r="0.6"/><circle cx="8.5" cy="2.2" r="0.6"/><circle cx="4" cy="4.4" r="0.6"/><circle cx="7" cy="4.4" r="0.6"/><circle cx="10" cy="4.4" r="0.6"/><circle cx="2.5" cy="6.6" r="0.6"/><circle cx="5.5" cy="6.6" r="0.6"/><circle cx="8.5" cy="6.6" r="0.6"/><circle cx="4" cy="8.8" r="0.6"/><circle cx="7" cy="8.8" r="0.6"/><circle cx="10" cy="8.8" r="0.6"/></g></svg>`,
    AU: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="AU"><rect width="30" height="20" fill="#012169"/><rect width="13" height="10" fill="#012169"/><path d="M0 0l13 10M13 0L0 10" stroke="#fff" stroke-width="2"/><path d="M0 0l13 10M13 0L0 10" stroke="#c8102e" stroke-width="1"/><path d="M6.5 0v10M0 5h13" stroke="#fff" stroke-width="3"/><path d="M6.5 0v10M0 5h13" stroke="#c8102e" stroke-width="1.6"/><g fill="#fff"><circle cx="6.5" cy="15" r="1.4"/><circle cx="22" cy="5" r="1"/><circle cx="25" cy="8.5" r="0.9"/><circle cx="20" cy="10.5" r="0.9"/><circle cx="22.5" cy="15.5" r="1.1"/><circle cx="24" cy="12" r="0.6"/></g></svg>`,
    JP: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="JP"><rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="5.5" fill="#bc002d"/></svg>`,
    CN: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="CN"><rect width="30" height="20" fill="#de2910"/><polygon points="5,2.5 5.8,5 8.4,5 6.3,6.5 7.1,9 5,7.4 2.9,9 3.7,6.5 1.6,5 4.2,5" fill="#ffde00"/><circle cx="10" cy="2.5" r="0.7" fill="#ffde00"/><circle cx="11.5" cy="4.5" r="0.7" fill="#ffde00"/><circle cx="11.5" cy="7" r="0.7" fill="#ffde00"/><circle cx="10" cy="9" r="0.7" fill="#ffde00"/></svg>`,
    GB: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="GB"><rect width="30" height="20" fill="#012169"/><path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="3.6"/><path d="M0 0l30 20M30 0L0 20" stroke="#c8102e" stroke-width="1.6"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="5.5"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="3.2"/></svg>`,
    CA: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="CA"><rect width="30" height="20" fill="#fff"/><rect width="7.5" height="20" fill="#d80621"/><rect x="22.5" width="7.5" height="20" fill="#d80621"/><polygon points="15,4 16.5,8 19.5,7.5 17.5,10.5 19.5,12 16,12 16,16 14,16 14,12 10.5,12 12.5,10.5 10.5,7.5 13.5,8" fill="#d80621"/></svg>`,
    TH: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="TH"><rect width="30" height="20" fill="#a51931"/><rect y="3.3" width="30" height="13.4" fill="#f4f5f8"/><rect y="6.6" width="30" height="6.8" fill="#2d2a4a"/></svg>`,
    VN: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="VN"><rect width="30" height="20" fill="#da251d"/><polygon points="15,4 16.8,9.2 22.2,9.2 17.8,12.4 19.5,17.5 15,14.3 10.5,17.5 12.2,12.4 7.8,9.2 13.2,9.2" fill="#ffff00"/></svg>`,
    TW: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="TW"><rect width="30" height="20" fill="#fe0000"/><rect width="15" height="10" fill="#000095"/><circle cx="7.5" cy="5" r="2.8" fill="#fff"/></svg>`,
    PH: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="PH"><rect width="30" height="10" fill="#0038a8"/><rect y="10" width="30" height="10" fill="#ce1126"/><polygon points="0,0 13,10 0,20" fill="#fff"/><circle cx="4.5" cy="10" r="2" fill="#fcd116"/></svg>`,
    ID: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="ID"><rect width="30" height="10" fill="#ce1126"/><rect y="10" width="30" height="10" fill="#fff"/></svg>`,
    FR: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="FR"><rect width="10" height="20" fill="#002395"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ed2939"/></svg>`,
    DE: `<svg class="flag-svg" viewBox="0 0 30 20" aria-label="DE"><rect width="30" height="6.7" fill="#000"/><rect y="6.7" width="30" height="6.7" fill="#dd0000"/><rect y="13.4" width="30" height="6.6" fill="#ffce00"/></svg>`
  };

  const EMOJI_TO_CODE = {
    "🇰🇷": "KR",
    "🇺🇸": "US",
    "🇦🇺": "AU",
    "🇯🇵": "JP",
    "🇨🇳": "CN",
    "🇬🇧": "GB",
    "🇨🇦": "CA",
    "🇹🇭": "TH",
    "🇻🇳": "VN",
    "🇹🇼": "TW",
    "🇵🇭": "PH",
    "🇮🇩": "ID",
    "🇫🇷": "FR",
    "🇩🇪": "DE"
  };

  function renderFlagIcons(codesStr) {
    const raw = String(codesStr || "").trim();
    if (!raw) return `<span style="color:var(--text-muted);font-size:11px;">-</span>`;
    const tokens = raw.split(/[|,/\s]+/).map((t) => t.trim()).filter(Boolean);
    return tokens.map((tok, idx) => {
      const code = (EMOJI_TO_CODE[tok] || tok).toUpperCase();
      const normalized = code === "UK" ? "GB" : code;
      const svg = FLAG_SVGS[normalized] || `<span class="pill-badge" style="margin:0;font-size:10.5px;">${escapeHtml(tok)}</span>`;
      return `${idx > 0 ? '<span class="flag-sep">|</span>' : ""}${svg}`;
    }).join("");
  }

  function registerFootnoteRef(fnCtx, numKey, inlineBody) {
    if (!fnCtx) return "";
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

  function formatCellMarkup(text, docsMap, fnCtx = null) {
    let working = String(text || "");
    const fnTokens = [];

    if (fnCtx) {
      working = working
        .replace(/\{([^{}]+)\}\[(\d+)\]/g, (_, phrase, num) => {
          const idx = fnTokens.length;
          fnTokens.push(registerFootnoteRef(fnCtx, num));
          return `${phrase}@@CELLFN_${idx}@@`;
        })
        .replace(/\[\^(\d+)\]/g, (_, num) => {
          const idx = fnTokens.length;
          fnTokens.push(registerFootnoteRef(fnCtx, num));
          return `@@CELLFN_${idx}@@`;
        })
        .replace(/\[\*\^([^\s\]]+)\s+([^\]]+)\]/g, (_, name, fnBody) => {
          const idx = fnTokens.length;
          const num = fnCtx.nextAuto();
          fnCtx.named[name.trim()] = num;
          fnTokens.push(registerFootnoteRef(fnCtx, num, fnBody.trim()));
          return `@@CELLFN_${idx}@@`;
        })
        .replace(/\[\*@([^\]]+)\]/g, (_, name) => {
          const num = fnCtx.named[name.trim()];
          if (!num) return `[*@${name}]`;
          const idx = fnTokens.length;
          fnTokens.push(registerFootnoteRef(fnCtx, num));
          return `@@CELLFN_${idx}@@`;
        })
        .replace(/\[\*\s*([^\]]+)\]/g, (_, fnBody) => {
          const idx = fnTokens.length;
          const num = fnCtx.nextAuto();
          fnTokens.push(registerFootnoteRef(fnCtx, num, fnBody.trim()));
          return `@@CELLFN_${idx}@@`;
        });
    }

    let out = escapeHtml(working);
    out = out.replace(/&#39;&#39;&#39;((?:(?!&#39;&#39;&#39;).)+)&#39;&#39;&#39;/g, "<strong>$1</strong>");
    out = out.replace(/&#39;&#39;((?:(?!&#39;&#39;).)+)&#39;&#39;/g, "<em>$1</em>");
    out = out.replace(/~~([^~]+)~~/g, "<del>$1</del>");
    out = out.replace(/__([^_]+)__/g, "<u>$1</u>");
    out = out.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, target, label) => {
      const cleanTarget = target.trim();
      const cleanLabel = (label || cleanTarget).trim();
      if (/^https?:\/\//i.test(cleanTarget)) {
        return `<a class="ext-link" href="${escapeHtml(cleanTarget)}" target="_blank" rel="noopener noreferrer">${cleanLabel}</a>`;
      }
      const exists = docsMap ? Boolean(docsMap[cleanTarget]) : true;
      return `<a class="${exists ? "" : "wiki-missing"}" data-nav="${escapeHtml(cleanTarget)}">${cleanLabel}</a>`;
    });
    out = applyColorMarkup(out);
    out = out.replace(/@@CELLFN_(\d+)@@/g, (_, idx) => fnTokens[Number(idx)] || "");
    return out.replace(/\n/g, "<br>");
  }

  function renderIdolNav(payload, currentTitle, docsMap) {
    const accent = payload.accent || "#00a495";
    const textColor = payload.textColor || "#ffffff";
    const logoUrl = payload.logoUrl || "";
    const members = Array.isArray(payload.members) ? payload.members : [];
    const navId = "navbox_" + Math.random().toString(36).slice(2, 7);
    const jsonAttr = escapeHtml(JSON.stringify(payload));

    return `
      <div class="idol-navbox" style="--nav-accent:${escapeHtml(accent)};--nav-text:${escapeHtml(textColor)};" data-idol-nav="${jsonAttr}">
        <div class="idol-navbox-head">
          <div class="idol-navbox-title-wrap">
            ${logoUrl ? `<img class="team-logo-img nav-logo" src="${escapeHtml(logoUrl)}" alt="${escapeHtml(stripColorMarkup(payload.title || "Logo"))}" />` : ""}
            <div class="idol-navbox-title">${applyColorMarkup(escapeHtml(payload.title || "Group"))}</div>
          </div>
          ${payload.subtitle ? `<div class="idol-navbox-subhead">${applyColorMarkup(escapeHtml(payload.subtitle))}</div>` : ""}
        </div>
        <div class="idol-navbox-toggle" data-fold-target="${navId}">[ Expand · Collapse Members ]</div>
        <div class="idol-navbox-body open" id="${navId}">
          ${members.map((m, idx) => {
            const exists = docsMap ? Boolean(docsMap[m]) : true;
            const isCur = m === currentTitle;
            return `${idx > 0 ? '<span style="color:var(--border-main);margin:0 2px;">·</span>' : ""}<a class="idol-member-pill ${isCur ? "is-current" : ""} ${!exists ? "wiki-missing" : ""}" data-nav="${escapeHtml(m)}">${escapeHtml(m)}</a>`;
          }).join("")}
        </div>
      </div>
    `;
  }

  function renderIdolInfobox(payload, docsMap, fnCtx = null) {
    const accent = payload.accent || "#00a495";
    const textColor = payload.textColor || "#ffffff";
    const logoUrl = payload.logoUrl || "";
    const rows = Array.isArray(payload.rows) ? payload.rows : [];
    const jsonAttr = escapeHtml(JSON.stringify(payload));
    return `
      <aside class="infobox idol-infobox" style="--box-accent:${escapeHtml(accent)};--box-text:${escapeHtml(textColor)};" data-idol-infobox="${jsonAttr}">
        <div class="infobox-idol-header">
          <div class="infobox-idol-name-wrap">
            ${logoUrl ? `<img class="team-logo-img infobox-logo" src="${escapeHtml(logoUrl)}" alt="${escapeHtml(stripColorMarkup(payload.name || "Logo"))}" />` : ""}
            <div class="infobox-idol-name">${applyColorMarkup(escapeHtml(payload.name || ""))}</div>
          </div>
          <div class="infobox-idol-sub">${applyColorMarkup(escapeHtml(payload.subName || ""))}</div>
        </div>
        <div class="infobox-photo-wrap">${svgIdolPortrait(payload)}</div>
        <table class="infobox-table">
          <tbody>
            ${rows.map((r) => `
              <tr>
                <th>${applyColorMarkup(escapeHtml(r.label))}</th>
                <td>${formatCellMarkup(r.value, docsMap, fnCtx)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </aside>
    `;
  }

  function renderMemberGrid(payload, docsMap, fnCtx = null) {
    const accent = payload.accent || "#1d76bf";
    const textColor = payload.textColor || "#ffffff";
    const members = Array.isArray(payload.members) ? payload.members : [];
    const jsonAttr = escapeHtml(JSON.stringify(payload));
    return `
      <div class="member-grid-box" style="--mgrid-accent:${escapeHtml(accent)};--mgrid-text:${escapeHtml(textColor)};" data-member-grid="${jsonAttr}">
        <div class="member-grid-head">${applyColorMarkup(escapeHtml(payload.title || "Members"))}</div>
        <div class="member-grid-cells">
          ${members.map((m) => {
            const plainName = stripColorMarkup(m.name || "Member").trim();
            const exists = docsMap ? Boolean(docsMap[plainName]) : false;
            const photoHtml = m.photoUrl
              ? `<img class="member-grid-photo-img" src="${escapeHtml(m.photoUrl)}" alt="${escapeHtml(plainName)}" />`
              : `<div class="member-grid-photo-placeholder"><span>No Photo</span></div>`;
            const nameContent = exists
              ? `<a data-nav="${escapeHtml(plainName)}">${applyColorMarkup(escapeHtml(m.name || "Member"))}</a>`
              : applyColorMarkup(escapeHtml(m.name || "Member"));
            return `
              <div class="member-grid-card" data-mgrid-photo="${escapeHtml(m.photoUrl || "")}">
                <div class="member-grid-photo-wrap">${photoHtml}</div>
                <div class="member-grid-name">${nameContent}</div>
                <div class="member-grid-birth">${formatCellMarkup(m.birth || "", docsMap, fnCtx)}</div>
                <div class="member-grid-flags" data-flags="${escapeHtml(m.flags || "KR")}">${renderFlagIcons(m.flags || "KR")}</div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  function renderIdolDirectoryBlock(docsMap) {
    const teams = [];
    const members = [];
    for (const [title, doc] of Object.entries(docsMap || {})) {
      const revs = Array.isArray(doc?.revisions) ? doc.revisions : Object.values(doc?.revisions || {});
      const rev = revs[revs.length - 1];
      if (!rev || !rev.content) continue;
      const match = rev.content.match(/\{\{\{#!idol_infobox\r?\n([\s\S]*?)\r?\n\}\}\}/);
      if (match) {
        try {
          const info = JSON.parse(match[1]);
          if (info.isTeam) teams.push({ title, info });
          else members.push({ title, info });
        } catch (_) {}
      }
    }
    const renderCards = (list, emptyText) => list.length === 0
      ? `<p style="color:var(--text-muted);font-size:13.5px;margin:8px 0 14px;">${escapeHtml(emptyText)}</p>`
      : `
      <div class="idol-dir-grid">
        ${list.map(({ title, info }) => {
          const subRow = (info.rows || []).find((r) => {
            const lbl = stripColorMarkup(r.label).toLowerCase();
            return lbl === "agency" || lbl === "group" || lbl === "소속사" || lbl === "소속 그룹";
          });
          const debutRow = (info.rows || []).find((r) => {
            const lbl = stripColorMarkup(r.label).toLowerCase();
            return lbl === "debut" || lbl === "debut date" || lbl === "debut day" || lbl === "데뷔" || lbl === "데뷔일";
          });
          return `
            <div class="idol-dir-card" data-nav="${escapeHtml(title)}">
              <div style="height:145px;overflow:hidden;">${svgIdolPortrait(info)}</div>
              <div class="idol-dir-card-meta">
                <div class="idol-dir-card-name">${escapeHtml(title)}</div>
                <div style="color:var(--text-muted);font-size:12px;margin-top:2px;">${escapeHtml(stripColorMarkup(subRow?.value || "").replace(/\[\[|\]\]/g, ""))}</div>
                <div style="color:var(--text-muted);font-size:11.5px;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(stripColorMarkup(debutRow?.value || ""))}</div>
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;
    return `
      <h3 style="margin:10px 0 6px;">Idol Groups (Girl Groups)</h3>
      ${renderCards(teams, "No idol group pages registered yet.")}
      <h3 style="margin:18px 0 6px;">Individual Members</h3>
      ${renderCards(members, "No individual member pages registered yet.")}
    `;
  }

  function renderMainPageBlock() {
    return `
      <div class="mp-intro">
        <h2>The <span class="mp-brand-txt">Sea of Knowledge</span> cultivated together</h2>
        <div>Welcome to <span class="mp-brand-txt">Badawiki</span>!</div>
        <div style="margin-top:8px;">Explore idol group and member wiki pages below.</div>
      </div>
      <div class="mp-directory-box">
        <div class="mp-dir-sec-head">Featured Idol Group Pages</div>
        <div class="mp-dir-row"><span class="mp-dir-badge">IVE</span> <a data-nav="IVE">IVE Group Page</a> · <a data-nav="An Yujin">An Yujin</a> · <a data-nav="Jang Wonyoung">Jang Wonyoung</a></div>
        <div class="mp-dir-row"><span class="mp-dir-badge">aespa</span> <a data-nav="aespa">aespa Group Page</a> · <a data-nav="Karina">Karina</a> · <a data-nav="Winter">Winter</a></div>
        <div class="mp-dir-row"><span class="mp-dir-badge">LE SSERAFIM</span> <a data-nav="LE SSERAFIM">LE SSERAFIM Group Page</a> · <a data-nav="Kim Chaewon">Kim Chaewon</a></div>
        <div class="mp-dir-row"><span class="mp-dir-badge">NewJeans</span> <a data-nav="NewJeans">NewJeans Group Page</a> · <a data-nav="Hanni">Hanni</a></div>
        <div class="mp-dir-row"><span class="mp-dir-badge">Browse</span> <a data-nav="Idol Groups">All Groups &amp; Members Directory</a></div>
      </div>
    `;
  }

  function extractYouTubeId(rawUrl) {
    const s = String(rawUrl || "").trim();
    if (!s) return "";
    if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
    try {
      const normalized = /^https?:\/\//i.test(s) ? s : `https://${s}`;
      const u = new URL(normalized);
      const host = u.hostname.replace(/^www\./i, "").toLowerCase();
      if (host === "youtu.be") {
        const seg = u.pathname.replace(/^\/+/, "").split("/")[0];
        return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : "";
      }
      if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
        const vParam = u.searchParams.get("v");
        if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
        const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})/);
        if (m) return m[1];
      }
    } catch (_) {}
    const fallback = s.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([a-zA-Z0-9_-]{11})/);
    return fallback ? fallback[1] : "";
  }

  function renderLogoShowcase(payload, docsMap, fnCtx = null) {
    const accent = payload.accent || "#1d76bf";
    const textColor = payload.textColor || "#ffffff";
    const topItems = Array.isArray(payload.topItems)
      ? payload.topItems
      : [
          { kind: "logo", imageUrl: "", caption: "logo" },
          { kind: "symbol", imageUrl: "", caption: "symbol" }
        ];
    const showTop = payload.showTop !== false && topItems.length > 0;
    const showPast = payload.showPast !== false;
    const pastItems = Array.isArray(payload.pastItems) ? payload.pastItems : [];
    const pastTitle = payload.pastTitle || "past logos";
    const pastExpanded = Boolean(payload.pastExpanded);
    const pastId = "pastlogos_" + Math.random().toString(36).slice(2, 7);
    const jsonAttr = escapeHtml(JSON.stringify(payload));

    const topHtml = showTop ? `
      <div class="logo-top-box">
        <div class="logo-top-grid">
          ${topItems.map((item) => {
            const kind = item.kind || (/symbol|심볼/i.test(stripColorMarkup(item.caption || "")) ? "symbol" : "logo");
            const cellStyle = `${item.accent ? `--cell-accent:${escapeHtml(item.accent)};` : ""}${item.textColor ? `--cell-text:${escapeHtml(item.textColor)};` : ""}`;
            const defaultCap = kind === "symbol" ? "symbol" : "logo";
            const placeholderLabel = kind === "symbol" ? "No Symbol Image" : "No Logo Image";
            return `
            <div class="logo-top-cell" data-logo-kind="${escapeHtml(kind)}" data-logo-url="${escapeHtml(item.imageUrl || "")}"${cellStyle ? ` style="${cellStyle}"` : ""}>
              <div class="logo-media-wrap">
                ${item.imageUrl
                  ? `<img class="logo-media-img" src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(stripColorMarkup(item.caption || defaultCap))}" />`
                  : `<div class="logo-media-placeholder">${placeholderLabel}</div>`}
              </div>
              <div class="logo-top-caption">${formatCellMarkup(item.caption || defaultCap, docsMap, fnCtx)}</div>
            </div>
          `;
          }).join("")}
        </div>
      </div>
    ` : "";

    const pastHtml = showPast ? `
      <div class="past-logos-box">
        <div class="past-logos-head">
          <span class="past-logos-head-title">${formatCellMarkup(pastTitle, docsMap, fnCtx)}</span>
        </div>
        <div class="past-logos-toggle" data-fold-target="${pastId}">[ Expand/Collapse ]</div>
        <div class="past-logos-body${pastExpanded ? " open" : ""}" id="${pastId}">
          <div class="past-logos-grid">
            ${pastItems.map((item) => `
              <div class="past-logo-cell" data-logo-url="${escapeHtml(item.imageUrl || "")}">
                <div class="logo-media-wrap">
                  ${item.imageUrl
                    ? `<img class="logo-media-img" src="${escapeHtml(item.imageUrl)}" alt="${escapeHtml(stripColorMarkup(item.label || "Past Logo"))}" />`
                    : `<div class="logo-media-placeholder">No Image</div>`}
                </div>
                ${item.label ? `<div class="past-logo-label">${formatCellMarkup(item.label, docsMap, fnCtx)}</div>` : ""}
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    ` : "";

    return `
      <div class="logo-showcase-box" style="--logo-accent:${escapeHtml(accent)};--logo-text:${escapeHtml(textColor)};" data-logo-showcase="${jsonAttr}">
        ${topHtml}
        ${pastHtml}
      </div>
    `;
  }

  function renderTrackCardVideoHtml(youtubeUrl, title = "") {
    const vid = extractYouTubeId(youtubeUrl);
    if (!vid) {
      return `
        <div class="track-card-video-empty">
          <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="5" width="20" height="14" rx="3"/><polygon points="10 9 16 12 10 15 10 9" fill="currentColor"/></svg>
          <span>No YouTube link attached</span>
        </div>
      `;
    }
    const thumbUrl = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
    const watchUrl = `https://www.youtube.com/watch?v=${vid}`;
    const cleanTitle = stripColorMarkup(title || "Watch Video").trim();
    return `
      <div class="track-card-video-stage" data-yt-id="${escapeHtml(vid)}" title="Click to play video">
        <img class="track-card-thumb" src="${escapeHtml(thumbUrl)}" alt="${escapeHtml(cleanTitle)}" onerror="this.onerror=null;this.src='https://i.ytimg.com/vi/${escapeHtml(vid)}/mqdefault.jpg';" />
        <div class="track-card-video-overlay">
          <div class="track-card-video-top">${escapeHtml(cleanTitle)}</div>
          <div class="track-card-play-btn" aria-label="Play YouTube video">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="#ffffff"><polygon points="8 5 19 12 8 19 8 5"/></svg>
          </div>
          <a class="track-card-yt-badge" href="${escapeHtml(watchUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation();">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="#ff0000"><path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8zM9.6 15.6V8.4L15.8 12l-6.2 3.6z"/></svg>
            <span>Watch on YouTube</span>
          </a>
        </div>
      </div>
    `;
  }

  function renderTrackCard(payload, docsMap, fnCtx = null) {
    const accent = payload.accent || "#8ecae6";
    const textColor = payload.textColor || "#ffffff";
    const youtubeUrl = payload.youtubeUrl || "";
    const title = payload.title || "Track Title";
    const trackNo = payload.trackNo !== undefined ? payload.trackNo : "01";
    const duration = payload.duration !== undefined ? payload.duration : "2' 45\"";
    const description = payload.description || "";
    const lyrics = payload.lyrics || "";
    const showLyrics = payload.showLyrics !== false;
    const lyricsTitle = payload.lyricsTitle || "[ View lyrics ]";
    const lyricsId = "lyrics_" + Math.random().toString(36).slice(2, 7);
    const jsonAttr = escapeHtml(JSON.stringify(payload));

    const lyricsHtml = showLyrics
      ? `
        <div class="track-card-lyrics-box">
          <div class="track-card-lyrics-toggle" data-fold-target="${lyricsId}">${formatCellMarkup(lyricsTitle, docsMap, fnCtx)}</div>
          <div class="track-card-lyrics-body" id="${lyricsId}">${lyrics ? formatCellMarkup(lyrics, docsMap, fnCtx) : `<span style="color:var(--text-muted);">No lyrics entered yet.</span>`}</div>
        </div>
      `
      : "";

    return `
      <div class="track-card-box" style="--track-accent:${escapeHtml(accent)};--track-text:${escapeHtml(textColor)};" data-track-card="${jsonAttr}">
        <div class="track-card-video-wrap" data-yt-url="${escapeHtml(youtubeUrl)}">
          ${renderTrackCardVideoHtml(youtubeUrl, title)}
        </div>
        <div class="track-card-info">
          <div class="track-card-title-row">
            <span class="track-card-title">${formatCellMarkup(title, docsMap, fnCtx)}</span>
            ${trackNo ? `<span class="track-card-no">${formatCellMarkup(trackNo, docsMap, fnCtx)}</span>` : ""}
          </div>
          ${duration ? `<div class="track-card-duration">${formatCellMarkup(duration, docsMap, fnCtx)}</div>` : ""}
          ${description ? `<div class="track-card-desc">${formatCellMarkup(description, docsMap, fnCtx)}</div>` : ""}
        </div>
        ${lyricsHtml}
      </div>
    `;
  }

  /** Renders an original-aspect-ratio image frame without cropping or distortion. */
  function renderImageFrame(payload, docsMap, fnCtx = null) {
    if (!payload || typeof payload !== "object") payload = {};
    const imageUrl = payload.imageUrl || "";
    const sizeMode = payload.sizeMode === "fit" ? "fit" : "original";
    const showCaption = Boolean(payload.showCaption);
    const caption = payload.caption !== undefined ? payload.caption : "Image Caption";
    const accent = payload.accent || "#8ecae6";
    const textColor = payload.textColor || "#ffffff";
    const jsonAttr = escapeHtml(JSON.stringify(payload));
    const mediaHtml = imageUrl
      ? `<img class="image-frame-img" src="${escapeHtml(imageUrl)}" alt="${escapeHtml(stripColorMarkup(caption || "Wiki image"))}" />`
      : `<div class="image-frame-placeholder">No Image (Upload or paste URL)</div>`;

    return `
      <div class="image-frame-box ${sizeMode === "fit" ? "is-fit-width" : "is-original-size"}" style="--imgframe-accent:${escapeHtml(accent)};--imgframe-text:${escapeHtml(textColor)};" data-size-mode="${escapeHtml(sizeMode)}" data-image-frame="${jsonAttr}">
        <div class="image-frame-media-wrap" data-img-url="${escapeHtml(imageUrl)}">
          ${mediaHtml}
        </div>
        ${showCaption ? `<div class="image-frame-caption">${formatCellMarkup(caption, docsMap, fnCtx)}</div>` : ""}
      </div>
    `;
  }

  function renderCustomBlock(token, arg, context = {}) {
    const docsMap = context.docs || null;
    const currentTitle = context.title || "";
    const fnCtx = context.fnCtx || null;
    if (token === "mainpage") return renderMainPageBlock();
    if (token === "idol_directory") return renderIdolDirectoryBlock(docsMap);
    if (token === "idol_nav") {
      try {
        return renderIdolNav(JSON.parse(arg || "{}"), currentTitle, docsMap);
      } catch (_) {
        return "";
      }
    }
    if (token === "member_grid") {
      try {
        return renderMemberGrid(JSON.parse(arg || "{}"), docsMap, fnCtx);
      } catch (_) {
        return "";
      }
    }
    if (token === "logo_showcase") {
      try {
        return renderLogoShowcase(JSON.parse(arg || "{}"), docsMap, fnCtx);
      } catch (_) {
        return "";
      }
    }
    if (token === "track_card") {
      try {
        return renderTrackCard(JSON.parse(arg || "{}"), docsMap, fnCtx);
      } catch (_) {
        return "";
      }
    }
    if (token === "image_frame") {
      try {
        return renderImageFrame(JSON.parse(arg || "{}"), docsMap, fnCtx);
      } catch (_) {
        return "";
      }
    }
    if (token === "idol_infobox") {
      return "";
    }
    return "";
  }

  function buildIdolTeamDocContent({
    name,
    subName,
    engName,
    groupLabel,
    accent,
    navTitle,
    navSubtitle,
    members,
    memberCards,
    categories,
    rows,
    overview,
    membersTable,
    activities,
    discography,
    logoShowcase,
    trackCard,
    concept,
    trivia,
    extraNavLinks,
    footnotes
  }) {
    const catTags = categories.map((c) => `[[Category:${c}]]`).join("");
    const navJson = JSON.stringify({
      title: navTitle || name,
      subtitle: navSubtitle,
      accent,
      textColor: "#ffffff",
      logoUrl: "",
      isTeam: true,
      members
    }, null, 2);
    const infoJson = JSON.stringify({
      name,
      subName,
      engName,
      groupLabel: groupLabel || "GIRL GROUP",
      accent,
      textColor: "#ffffff",
      logoUrl: "",
      isTeam: true,
      imageUrl: "",
      rows
    }, null, 2);

    const gridMembers = memberCards || members.map((m) => ({
      name: m,
      birth: "2004. 01. 01. (Age 22)",
      flags: "KR",
      photoUrl: ""
    }));
    const memberGridBlock = `{{{#!member_grid
${JSON.stringify({
  title: name,
  accent: accent || "#1d76bf",
  textColor: "#ffffff",
  members: gridMembers
}, null, 2)}
}}}`;

    const logoSection = logoShowcase
      ? `\n\n== Logo ==\n{{{#!logo_showcase\n${JSON.stringify(logoShowcase, null, 2)}\n}}}`
      : "";

    const trackSection = trackCard
      ? `\n\n=== Featured Track ===\n{{{#!track_card\n${JSON.stringify(trackCard, null, 2)}\n}}}`
      : "";

    const fnBlock = Array.isArray(footnotes) && footnotes.length
      ? "\n\n" + footnotes.map((f, i) => `[^${i + 1}]: ${f}`).join("\n")
      : "";

    return `${catTags}
{{{#!idol_nav
${navJson}
}}}
{{{#!idol_infobox
${infoJson}
}}}
== Overview ==
${overview}

== Members ==
${memberGridBlock}
${membersTable || ""}

== Activities ==
${activities}${logoSection}

== Discography ==
${discography}${trackSection}

== Concept & Style ==
${concept}

== Trivia ==
${trivia}

== See Also ==
{{{#!folding Related Pages & Categories
* [[Idol Groups]]
${members.map((m) => `* [[${m}]]`).join("\n")}
${(extraNavLinks || []).map((l) => `* [[${l}]]`).join("\n")}
}}}${fnBlock}`;
  }

  function buildIdolDocContent({
    name,
    subName,
    engName,
    groupLabel,
    accent,
    navTitle,
    navSubtitle,
    members,
    categories,
    rows,
    overview,
    preDebut,
    postDebut,
    positionSkill,
    activities,
    trivia,
    footnotes
  }) {
    const catTags = categories.map((c) => `[[Category:${c}]]`).join("");
    const navJson = JSON.stringify({
      title: navTitle,
      subtitle: navSubtitle,
      accent,
      textColor: "#ffffff",
      logoUrl: "",
      isTeam: false,
      members
    }, null, 2);
    const infoJson = JSON.stringify({
      name,
      subName,
      engName,
      groupLabel,
      accent,
      textColor: "#ffffff",
      logoUrl: "",
      isTeam: false,
      imageUrl: "",
      rows
    }, null, 2);

    const fnBlock = Array.isArray(footnotes) && footnotes.length
      ? "\n\n" + footnotes.map((f, i) => `[^${i + 1}]: ${f}`).join("\n")
      : "";

    return `${catTags}
{{{#!idol_nav
${navJson}
}}}
{{{#!idol_infobox
${infoJson}
}}}
== Overview ==
${overview}

== Early Life ==
=== Pre-Debut ===
${preDebut}

=== Post-Debut ===
${postDebut}

== Position & Skills ==
${positionSkill}

== Activities ==
${activities}

== Trivia ==
${trivia}

== See Also ==
{{{#!folding Related Pages & Categories
* [[${navTitle}]]
* [[Idol Groups]]
${members.filter((m) => m !== name).map((m) => `* [[${m}]]`).join("\n")}
}}}${fnBlock}`;
  }

  function createIdolTeamTemplate(teamName) {
    return buildIdolTeamDocContent({
      name: teamName,
      subName: `${teamName} · Group Profile`,
      engName: teamName.toUpperCase(),
      groupLabel: "NEW IDOL GROUP",
      accent: "#1d76bf",
      navTitle: teamName,
      navSubtitle: `${teamName} Member Directory (Click to edit)`,
      members: ["Member 1", "Member 2", "Member 3", "Member 4"],
      memberCards: [
        { name: "Member 1", birth: "2007. 07. 06. (Age 19)", flags: "KR | US", photoUrl: "" },
        { name: "Member 2", birth: "September 4, 2007 (Age 19)", flags: "AU", photoUrl: "" },
        { name: "Member 3", birth: "November 9, 2010 (Age 16)", flags: "KR", photoUrl: "" },
        { name: "Member 4", birth: "June 16, 2011 (Age 15)", flags: "JP", photoUrl: "" }
      ],
      categories: [
        "South Korean Idol Groups",
        "4-Member Groups",
        "2026 Debuts",
        "Entertainment Agency"
      ],
      rows: [
        { label: "Debut Day", value: "2026.01.01[^1]" },
        { label: "Agency", value: "Agency Name" },
        { label: "Leader", value: "Member 1" },
        { label: "Members", value: "Member 1, Member 2, Member 3, Member 4" },
        { label: "Fandom", value: "Fandom Name" },
        { label: "Greeting", value: "Team Greeting" },
        { label: "Genre", value: "K-POP, Dance Pop" },
        { label: "Links", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `'''${teamName}''' is a [[South Korea]]n idol group.[^2]\n\n> Official Greeting: "Hello, we are ${teamName}!"`,
      membersTable: "",
      activities: `=== Pre-Debut ===\n* Describe pre-debut preparations and member reveals.\n\n=== Post-Debut ===\n* Describe debut releases and major performances.`,
      logoShowcase: {
        accent: "#1d76bf",
        textColor: "#ffffff",
        showTop: true,
        showPast: true,
        topItems: [
          { kind: "logo", imageUrl: "", caption: "logo" },
          { kind: "symbol", imageUrl: "", caption: "symbol" }
        ],
        pastTitle: `${teamName} past logos`,
        pastExpanded: false,
        pastItems: [
          { imageUrl: "", label: "" },
          { imageUrl: "", label: "" },
          { imageUrl: "", label: "" },
          { imageUrl: "", label: "" }
        ]
      },
      discography: `|| '''Release Date''' || '''Type''' || '''Album''' || '''Title Track''' ||\n|| 2026.00.00 || 1st Single || Debut Single || Title Track ||`,
      trackCard: {
        accent: "#8ecae6",
        textColor: "#ffffff",
        youtubeUrl: "",
        title: `${teamName} Debut Track`,
        trackNo: "01",
        duration: "2' 45\"",
        description: "Attach a YouTube link in Edit mode to show the video thumbnail automatically and edit the track description.",
        lyrics: "Write song lyrics here..."
      },
      concept: `* Describe the group's musical identity and performance concept.`,
      trivia: `* Click '''Edit''' at the top to customize the title, colors, logos, member cards, footnotes, and body content directly.`,
      extraNavLinks: [],
      footnotes: [
        "Pre-debut showcase and debut release details.",
        "Type {text}[n] in edit mode to create footnotes automatically."
      ]
    });
  }

  function createIdolTemplate(name) {
    return buildIdolDocContent({
      name,
      subName: `${name} · Member Profile`,
      engName: name.toUpperCase(),
      groupLabel: "IDOL MEMBER",
      accent: "#00a495",
      navTitle: "Group Name",
      navSubtitle: "Group Member Directory",
      members: [name, "Member 2", "Member 3", "Member 4"],
      categories: [
        "South Korean Idols",
        "Singers",
        "2000 Births",
        "2022 Debuts"
      ],
      rows: [
        { label: "Birth Name", value: `${name}` },
        { label: "Born", value: "January 1, 2000 / Seoul, South Korea" },
        { label: "Nationality", value: "South Korea" },
        { label: "Physical", value: "165cm | Type A | 235mm" },
        { label: "Family", value: "Parents" },
        { label: "Education", value: "High School Graduate" },
        { label: "Agency", value: "Agency Name" },
        { label: "Group", value: "Group Name" },
        { label: "Position", value: "Vocal, Dance" },
        { label: "Debut", value: "2022 Debut Release" },
        { label: "MBTI", value: "ENFP" },
        { label: "Nicknames", value: "Nickname" },
        { label: "Links", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[South Korea]]n singer and idol group member.[^1]`,
      preDebut: `Trained prior to official group debut.`,
      postDebut: `Gained recognition through group promotions and live performances.`,
      positionSkill: `* Known for stable live vocals and expressive stage presence.`,
      activities: `|| '''Year''' || '''Category''' || '''Details''' ||\n|| 2022 ~ Present || Music || Group album promotions ||\n|| 2023 ~ Present || Broadcast || Music shows and variety appearances ||`,
      trivia: `* Click '''Edit''' at the top to edit any section, table, or footnote directly.`,
      footnotes: [
        "Created using the standard individual member profile template."
      ]
    });
  }

  function createInitialState() {
    const docs = {};
    const discussions = {};
    const trending = [
      { keyword: "IVE", count: 260 },
      { keyword: "aespa", count: 242 },
      { keyword: "LE SSERAFIM", count: 225 },
      { keyword: "NewJeans", count: 208 },
      { keyword: "Jang Wonyoung", count: 194 },
      { keyword: "Karina", count: 181 },
      { keyword: "An Yujin", count: 169 },
      { keyword: "Kim Chaewon", count: 155 },
      { keyword: "Hanni", count: 142 },
      { keyword: "Idol Groups", count: 130 }
    ];

    function addDoc(title, content, opts = {}) {
      const rev1Content = opts.prevContent || content;
      const revs = [];
      if (opts.prevContent) {
        revs.push({
          rev: 1,
          content: rev1Content,
          byteLength: byteLen(rev1Content),
          byteDiff: byteLen(rev1Content),
          summary: "Page created",
          author: opts.prevAuthor || "bada_editor",
          actionType: "create",
          createdAt: opts.prevTime || nowStr(-140)
        });
        revs.push({
          rev: 2,
          content,
          byteLength: byteLen(content),
          byteDiff: byteLen(content) - byteLen(rev1Content),
          summary: opts.summary || "Updated categories, infobox, and discography",
          author: opts.author || "121.134.82.19",
          actionType: "edit",
          createdAt: opts.updatedAt || nowStr(-4)
        });
      } else {
        revs.push({
          rev: 1,
          content,
          byteLength: byteLen(content),
          byteDiff: byteLen(content),
          summary: opts.summary || "Page created",
          author: opts.author || "bada_wiki",
          actionType: "create",
          createdAt: opts.updatedAt || nowStr(-8)
        });
      }
      docs[title] = {
        title,
        acl: opts.acl || "all",
        stars: opts.stars || 0,
        starredByUser: false,
        updatedAt: revs[revs.length - 1].createdAt,
        revisions: revs
      };
    }

    const ivePrev = `[[Category:South Korean Girl Groups]][[Category:2021 Debuts]]\n== Overview ==\nA 6-member girl group under [[Starship Entertainment]].`;
    const iveContent = buildIdolTeamDocContent({
      name: "IVE",
      subName: "IVE · Starship Entertainment",
      engName: "I HAVE = IVE",
      groupLabel: "6-Member Girl Group",
      accent: "#d94862",
      navTitle: "IVE",
      navSubtitle: "6-member girl group under Starship Entertainment",
      members: ["An Yujin", "Gaeul", "Rei", "Jang Wonyoung", "Liz", "Leeseo"],
      memberCards: [
        { name: "An Yujin", birth: "2003. 09. 01. (Age 23)", flags: "KR", photoUrl: "" },
        { name: "Gaeul", birth: "2002. 09. 24. (Age 24)", flags: "KR", photoUrl: "" },
        { name: "Rei", birth: "2004. 02. 03. (Age 22)", flags: "JP", photoUrl: "" },
        { name: "Jang Wonyoung", birth: "2004. 08. 31. (Age 22)", flags: "KR", photoUrl: "" }
      ],
      categories: [
        "South Korean Girl Groups",
        "6-Member Girl Groups",
        "2021 Debuts",
        "Starship Entertainment Artists"
      ],
      rows: [
        { label: "Debut Day", value: "December 1, 2021 (1st Single 《ELEVEN》)[^1]" },
        { label: "Agency", value: "[[Starship Entertainment]]" },
        { label: "Leader", value: "[[An Yujin]]" },
        { label: "Members", value: "[[An Yujin]], Gaeul, Rei, [[Jang Wonyoung]], Liz, Leeseo" },
        { label: "Fandom", value: "DIVE" },
        { label: "Greeting", value: "DIVE into IVE! Hello, we are IVE!" },
        { label: "Genre", value: "K-POP, Dance Pop, Electropop" },
        { label: "Links", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `A 6-member multinational girl group under [[Starship Entertainment]].[^2] The group name '''IVE''' stands for "I HAVE", expressing confidence in showing everything they have.\n\n> "DIVE into IVE! Hello, we are IVE!"`,
      membersTable: "",
      activities: `=== Pre-Debut ===\n* In November 2021, the official logo film and six members were revealed sequentially.\n\n=== Post-Debut ===\n* '''2021''': Debuted on December 1 with ''ELEVEN'', winning 13 music show trophies.\n* '''2022''': Achieved consecutive mega-hits with ''LOVE DIVE'' and ''After LIKE'', sweeping major year-end Grand Prizes.\n* '''2023 ~ Present''': Released full-length album ''I've IVE'' (''I AM'', ''Kitsch''), ''I'VE MINE'', and ''IVE SWITCH'' alongside their first world tour.`,
      logoShowcase: {
        accent: "#d94862",
        textColor: "#ffffff",
        showTop: true,
        showPast: true,
        topItems: [
          { kind: "logo", imageUrl: "", caption: "logo" },
          { kind: "symbol", imageUrl: "", caption: "symbol" }
        ],
        pastTitle: "IVE past logos",
        pastExpanded: false,
        pastItems: [
          { imageUrl: "", label: "ELEVEN (2021)" },
          { imageUrl: "", label: "LOVE DIVE (2022)" },
          { imageUrl: "", label: "I've IVE (2023)" },
          { imageUrl: "", label: "IVE SWITCH (2024)" }
        ]
      },
      discography: `|| '''Release Date''' || '''Type''' || '''Album''' || '''Title Track''' ||\n|| 2021.12.01 || 1st Single || ELEVEN || ELEVEN ||\n|| 2022.04.05 || 2nd Single || LOVE DIVE || LOVE DIVE ||\n|| 2022.08.22 || 3rd Single || After LIKE || After LIKE ||\n|| 2023.04.10 || 1st Album || I've IVE || I AM / Kitsch ||\n|| 2023.10.13 || 1st EP || I'VE MINE || Baddie / Either Way / Off The Record ||\n|| 2024.04.29 || 2nd EP || IVE SWITCH || HEYA / Accendio ||`,
      trackCard: {
        accent: "#d94862",
        textColor: "#ffffff",
        youtubeUrl: "https://www.youtube.com/watch?v=6ZUIwj3FgUY",
        title: "I AM",
        trackNo: "02",
        duration: "3' 03\"",
        description: "The title track of IVE's 1st studio album 'I've IVE', pairing soaring vocal harmonies with an empowering anthem.",
        lyrics: "Edit lyrics in inline Edit mode."
      },
      concept: `* '''Self-Confidence & Narcissism Narrative''': Consistently pairs polished pop production with themes of self-assurance and individuality.`,
      trivia: `* Achieved chart-topping success starting from their debut single ''ELEVEN''.\n* The fandom name '''DIVE''' comes from their signature greeting "DIVE into IVE".`,
      extraNavLinks: ["Starship Entertainment", "IZ*ONE"],
      footnotes: [
        "First music show win achieved just 7 days after debut.",
        "Composed of 5 Korean members (An Yujin, Gaeul, Jang Wonyoung, Liz, Leeseo) and 1 Japanese member (Rei)."
      ]
    });

    addDoc("IVE", iveContent, {
      prevContent: ivePrev,
      stars: 3420,
      author: "dive_wiki",
      updatedAt: nowStr(-1),
      summary: "Updated IVE profile, member grid, and discography"
    });

    const aespaContent = buildIdolTeamDocContent({
      name: "aespa",
      subName: "aespa · SM Entertainment",
      engName: "æspa",
      groupLabel: "4-Member Girl Group",
      accent: "#6c5ce7",
      navTitle: "aespa",
      navSubtitle: "4-member girl group under SM Entertainment",
      members: ["Karina", "Giselle", "Winter", "Ningning"],
      memberCards: [
        { name: "Karina", birth: "2000. 04. 11. (Age 26)", flags: "KR", photoUrl: "" },
        { name: "Giselle", birth: "2000. 10. 30. (Age 26)", flags: "JP", photoUrl: "" },
        { name: "Winter", birth: "2001. 01. 01. (Age 25)", flags: "KR", photoUrl: "" },
        { name: "Ningning", birth: "2002. 10. 23. (Age 24)", flags: "CN", photoUrl: "" }
      ],
      categories: [
        "South Korean Girl Groups",
        "4-Member Girl Groups",
        "2020 Debuts",
        "SM Entertainment Artists"
      ],
      rows: [
        { label: "Debut Day", value: "November 17, 2020 (Digital Single 《Black Mamba》)" },
        { label: "Agency", value: "[[SM Entertainment]]" },
        { label: "Leader", value: "[[Karina]]" },
        { label: "Members", value: "[[Karina]], Giselle, [[Winter]], Ningning" },
        { label: "Fandom", value: "MY" },
        { label: "Greeting", value: "Be my æ! Hello, we are aespa!" },
        { label: "Genre", value: "K-POP, Dance, Electronic, Hip-Hop" },
        { label: "Links", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `A 4-member multinational girl group under [[SM Entertainment]]. The name '''aespa''' combines "æ" (Avatar X Experience) and "aspect", meaning experiencing a new world by meeting another self.\n\n> "Be my æ! Hello, we are aespa!"`,
      membersTable: "",
      activities: `=== Pre-Debut ===\n* Revealed with a metaverse concept alongside SM Rookies alumna Ningning.\n\n=== Post-Debut ===\n* '''2020 ~ 2021''': Debuted with ''Black Mamba'', sparked a nationwide syndrome with ''Next Level'', and became million-sellers with ''Savage''.\n* '''2023 ~ Present''': Released ''Spicy'', ''Drama'', and their 1st full album ''Armageddon'' led by mega-hit ''Supernova''.`,
      logoShowcase: {
        accent: "#6c5ce7",
        textColor: "#ffffff",
        showTop: true,
        showPast: true,
        topItems: [
          { kind: "logo", imageUrl: "", caption: "logo" },
          { kind: "symbol", imageUrl: "", caption: "symbol" }
        ],
        pastTitle: "aespa past logos",
        pastExpanded: false,
        pastItems: [
          { imageUrl: "", label: "Black Mamba (2020)" },
          { imageUrl: "", label: "Savage (2021)" },
          { imageUrl: "", label: "MY WORLD (2023)" },
          { imageUrl: "", label: "Armageddon (2024)" }
        ]
      },
      discography: `|| '''Release Date''' || '''Type''' || '''Album''' || '''Title Track''' ||\n|| 2020.11.17 || Single || Black Mamba || Black Mamba ||\n|| 2021.05.17 || Single || Next Level || Next Level ||\n|| 2021.10.05 || 1st EP || Savage || Savage ||\n|| 2023.05.08 || 3rd EP || MY WORLD || Spicy ||\n|| 2024.05.27 || 1st Album || Armageddon || Supernova / Armageddon ||`,
      trackCard: {
        accent: "#6c5ce7",
        textColor: "#ffffff",
        youtubeUrl: "https://www.youtube.com/watch?v=phuiiNCxRMg",
        title: "Supernova",
        trackNo: "01",
        duration: "2' 59\"",
        description: "The pre-release lead track from aespa's 1st studio album 'Armageddon', featuring minimal track beats and metallic synth bass.",
        lyrics: "Edit lyrics in inline Edit mode."
      },
      concept: `* '''Metaverse & Metallic Sound''': Signature heavy synth bass, experimental arrangements, and crisp 4-part vocal harmonies.`,
      trivia: `* Fandom name '''MY''' means "the most precious friend" in KWANGYA where the avatars reside.`,
      extraNavLinks: ["SM Entertainment"]
    });

    addDoc("aespa", aespaContent, { stars: 3180, author: "sm_archiver", updatedAt: nowStr(-3) });

    const lesseraContent = buildIdolTeamDocContent({
      name: "LE SSERAFIM",
      subName: "LE SSERAFIM · Source Music",
      engName: "I'M FEARLESS",
      groupLabel: "5-Member Girl Group",
      accent: "#343a40",
      navTitle: "LE SSERAFIM",
      navSubtitle: "5-member girl group under Source Music",
      members: ["Sakura", "Kim Chaewon", "Huh Yunjin", "Kazuha", "Hong Eunchae"],
      memberCards: [
        { name: "Sakura", birth: "1998. 03. 19. (Age 28)", flags: "JP", photoUrl: "" },
        { name: "Kim Chaewon", birth: "2000. 08. 01. (Age 26)", flags: "KR", photoUrl: "" },
        { name: "Huh Yunjin", birth: "2001. 10. 08. (Age 25)", flags: "KR | US", photoUrl: "" },
        { name: "Kazuha", birth: "2003. 08. 09. (Age 23)", flags: "JP", photoUrl: "" }
      ],
      categories: [
        "South Korean Girl Groups",
        "5-Member Girl Groups",
        "2022 Debuts",
        "Source Music Artists"
      ],
      rows: [
        { label: "Debut Day", value: "May 2, 2022 (1st EP 《FEARLESS》)" },
        { label: "Agency", value: "[[Source Music]] (HYBE)" },
        { label: "Leader", value: "[[Kim Chaewon]]" },
        { label: "Members", value: "Sakura, [[Kim Chaewon]], Huh Yunjin, Kazuha, Hong Eunchae" },
        { label: "Fandom", value: "FEARNOT" },
        { label: "Greeting", value: "Hello, we are LE SSERAFIM!" },
        { label: "Genre", value: "K-POP, Pop, Funk, Latin Pop" },
        { label: "Links", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `A 5-member multinational girl group under [[Source Music]]. The name '''LE SSERAFIM''' is an anagram of "I'M FEARLESS", symbolizing moving forward without being shaken by the world's gaze.`,
      membersTable: "",
      activities: `=== Pre-Debut ===\n* Launched as the first girl group produced jointly by HYBE and Source Music.\n\n=== Post-Debut ===\n* '''2022 ~ Present''': Released hit tracks including ''FEARLESS'', ''ANTIFRAGILE'', ''UNFORGIVEN'', ''Perfect Night'', ''EASY'', and ''CRAZY''.`,
      logoShowcase: {
        accent: "#343a40",
        textColor: "#ffffff",
        showTop: true,
        showPast: true,
        topItems: [
          { kind: "logo", imageUrl: "", caption: "logo" },
          { kind: "symbol", imageUrl: "", caption: "symbol" }
        ],
        pastTitle: "LE SSERAFIM past logos",
        pastExpanded: false,
        pastItems: [
          { imageUrl: "", label: "FEARLESS (2022)" },
          { imageUrl: "", label: "ANTIFRAGILE (2022)" },
          { imageUrl: "", label: "UNFORGIVEN (2023)" },
          { imageUrl: "", label: "EASY (2024)" }
        ]
      },
      discography: `|| '''Release Date''' || '''Type''' || '''Album''' || '''Title Track''' ||\n|| 2022.05.02 || 1st EP || FEARLESS || FEARLESS ||\n|| 2022.10.17 || 2nd EP || ANTIFRAGILE || ANTIFRAGILE ||\n|| 2023.05.01 || 1st Album || UNFORGIVEN || UNFORGIVEN ||\n|| 2024.02.19 || 3rd EP || EASY || EASY ||`,
      trackCard: {
        accent: "#343a40",
        textColor: "#ffffff",
        youtubeUrl: "https://www.youtube.com/watch?v=4vbDFu0PUew",
        title: "FEARLESS",
        trackNo: "02",
        duration: "2' 48\"",
        description: "The debut title track of LE SSERAFIM, built on a bold funk-based alternative pop groove.",
        lyrics: "Edit lyrics in inline Edit mode."
      },
      concept: `* '''Power Performance & Fearless Narrative''': High-intensity choreography paired with autobiographical storytelling.`,
      trivia: `* Fandom name '''FEARNOT''' represents blooming together with fans without fear.`,
      extraNavLinks: ["Source Music", "IZ*ONE"]
    });

    addDoc("LE SSERAFIM", lesseraContent, { stars: 2690, author: "fearnot_kr", updatedAt: nowStr(-6) });

    const njContent = buildIdolTeamDocContent({
      name: "NewJeans",
      subName: "NewJeans · ADOR",
      engName: "New Jeans",
      groupLabel: "5-Member Girl Group",
      accent: "#3b82f6",
      navTitle: "NewJeans",
      navSubtitle: "5-member girl group",
      members: ["Minji", "Hanni", "Danielle", "Haerin", "Hyein"],
      memberCards: [
        { name: "Minji", birth: "2004. 05. 07. (Age 22)", flags: "KR", photoUrl: "" },
        { name: "Hanni", birth: "2004. 10. 06. (Age 22)", flags: "AU | VN", photoUrl: "" },
        { name: "Danielle", birth: "2005. 04. 11. (Age 21)", flags: "KR | AU", photoUrl: "" },
        { name: "Haerin", birth: "2006. 05. 15. (Age 20)", flags: "KR", photoUrl: "" }
      ],
      categories: [
        "South Korean Girl Groups",
        "5-Member Girl Groups",
        "2022 Debuts",
        "ADOR Artists"
      ],
      rows: [
        { label: "Debut Day", value: "July 22, 2022 (1st EP 《New Jeans》)" },
        { label: "Agency", value: "[[ADOR]]" },
        { label: "Leader", value: "None" },
        { label: "Members", value: "Minji, [[Hanni]], Danielle, Haerin, Hyein" },
        { label: "Fandom", value: "Bunnies" },
        { label: "Genre", value: "K-POP, R&B, UK Garage, Dance Pop" },
        { label: "Links", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `A 5-member girl group debuted under [[ADOR]]. Like a favorite pair of jeans worn every day, the name carries the dual meaning of becoming a timeless icon and "New Genes".`,
      membersTable: "",
      activities: `=== Pre-Debut ===\n* Surprise-released the music video for ''Attention'' on July 22, 2022 without prior teasers.\n\n=== Post-Debut ===\n* Delivered easy-listening hits including ''Attention'', ''Hype Boy'', ''Ditto'', ''OMG'', ''Super Shy'', and ''ETA''.`,
      logoShowcase: {
        accent: "#3b82f6",
        textColor: "#ffffff",
        showTop: true,
        showPast: true,
        topItems: [
          { kind: "logo", imageUrl: "", caption: "logo" },
          { kind: "symbol", imageUrl: "", caption: "symbol" }
        ],
        pastTitle: "NewJeans past logos",
        pastExpanded: false,
        pastItems: [
          { imageUrl: "", label: "2022" },
          { imageUrl: "", label: "OMG (2023)" },
          { imageUrl: "", label: "Get Up (2023)" },
          { imageUrl: "", label: "Supernatural (2024)" }
        ]
      },
      discography: `|| '''Release Date''' || '''Type''' || '''Album''' || '''Title Track''' ||\n|| 2022.08.01 || 1st EP || New Jeans || Attention / Hype Boy / Cookie ||\n|| 2023.01.02 || 1st Single || OMG || OMG / Ditto ||\n|| 2023.07.21 || 2nd EP || Get Up || Super Shy / ETA / Cool With You ||`,
      trackCard: {
        accent: "#8ecae6",
        textColor: "#ffffff",
        youtubeUrl: "https://www.youtube.com/watch?v=kcelgrGY1h8",
        title: "New Jeans",
        trackNo: "01",
        duration: "1' 49\"",
        description: "A track weaving seamlessly between UK Garage and Jersey Club rhythms, highlighting trendy vocals and playful lyrics.",
        lyrics: "ALL {{{#2b5ea8 Minji}}} {{{#d96b98 Hanni}}} {{{#c99700 Danielle}}} {{{#7cb342 Haerin}}} {{{#9575cd Hyein}}}\n\nLook it's a new me\nSwitched it up, who's this?\nLook at us NewJeans\nSo fresh, so clean"
      },
      concept: `* '''Y2K Aesthetic & Easy Listening''': Natural R&B grooves and nostalgic visual direction.`,
      trivia: `* Fandom name '''Bunnies''' is represented by their iconic rabbit artwork.`,
      extraNavLinks: ["ADOR"]
    });

    addDoc("NewJeans", njContent, { stars: 2540, author: "bunnies_kr", updatedAt: nowStr(-9) });

    const jangContent = buildIdolDocContent({
      name: "Jang Wonyoung",
      subName: "張員瑛 · Jang Won-young",
      engName: "JANG WON YOUNG",
      groupLabel: "IVE",
      accent: "#d94862",
      navTitle: "IVE",
      navSubtitle: "6-member girl group under Starship Entertainment",
      members: ["An Yujin", "Gaeul", "Rei", "Jang Wonyoung", "Liz", "Leeseo"],
      categories: ["South Korean Female Idols", "Singers", "IVE", "2004 Births", "2018 Debuts"],
      rows: [
        { label: "Birth Name", value: "Jang Wonyoung (張員瑛)" },
        { label: "Born", value: "August 31, 2004\nYongsan-gu, Seoul, South Korea" },
        { label: "Nationality", value: "South Korea" },
        { label: "Physical", value: "173cm | Type O | 245mm" },
        { label: "Family", value: "Parents, Older sister Jang Da-a" },
        { label: "Education", value: "School of Performing Arts Seoul (Graduated)" },
        { label: "Agency", value: "[[Starship Entertainment]]" },
        { label: "Group", value: "[[IVE]] (Former [[IZ*ONE]])" },
        { label: "Position", value: "Vocal, Center" },
        { label: "Debut", value: "Oct 29, 2018 IZ*ONE / Dec 1, 2021 IVE" },
        { label: "MBTI", value: "ENTJ (Estimated)" },
        { label: "Nicknames", value: "Lucky Vicky, Giant Baby" },
        { label: "Links", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[South Korea]]n singer. Member of 6-member girl group [[IVE]] under [[Starship Entertainment]], and former member of [[IZ*ONE]].`,
      preDebut: `* Scouted by [[Starship Entertainment]] and placed 1st overall on a survival audition program.`,
      postDebut: `* Debuted in [[IZ*ONE]] in 2018 and re-debuted with [[IVE]] in 2021.`,
      positionSkill: `* Known for clear vocal tone and captivating stage presence.`,
      activities: `|| '''Category''' || '''Period''' || '''Details''' ||\n|| Music Show MC || 2021 ~ 2023 || KBS2 ''Music Bank'' MC ||\n|| Lyricist || 2023 ~ 2024 || Wrote lyrics for ''Mine'', ''OTT'', ''Blue Heart'' ||`,
      trivia: `* Popularized the optimistic mindset meme "Lucky Vicky".`
    });
    addDoc("Jang Wonyoung", jangContent, { stars: 2480, updatedAt: nowStr(-11) });

    const karinaContent = buildIdolDocContent({
      name: "Karina",
      subName: "KARINA · Yoo Ji-min",
      engName: "KARINA",
      groupLabel: "aespa",
      accent: "#6c5ce7",
      navTitle: "aespa",
      navSubtitle: "4-member girl group under SM Entertainment",
      members: ["Karina", "Giselle", "Winter", "Ningning"],
      categories: ["South Korean Female Idols", "Singers", "aespa", "2000 Births", "2020 Debuts"],
      rows: [
        { label: "Birth Name", value: "Yoo Ji-min (劉知珉)" },
        { label: "Born", value: "April 11, 2000\nSuwon, Gyeonggi-do, South Korea" },
        { label: "Nationality", value: "South Korea" },
        { label: "Physical", value: "168cm | Type B | 230mm" },
        { label: "Family", value: "Parents, Older sister" },
        { label: "Education", value: "Hansol High School (GED)" },
        { label: "Agency", value: "[[SM Entertainment]]" },
        { label: "Group", value: "[[aespa]] (Unit: GOT the beat)" },
        { label: "Position", value: "Leader, Main Dancer, Sub Vocal, Sub Rapper" },
        { label: "Debut", value: "Nov 17, 2020 aespa 《Black Mamba》" },
        { label: "MBTI", value: "ENFP" },
        { label: "Nicknames", value: "Jjangrina, Jiminjung" },
        { label: "Links", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[South Korea]]n singer and leader of [[SM Entertainment]] girl group [[aespa]].`,
      preDebut: `* Cast via social media and trained at [[SM Entertainment]] for about 4 years.`,
      postDebut: `* Debuted in [[aespa]] in 2020 and charted #1 with her solo track ''UP''.`,
      positionSkill: `* Delivers powerful main-dancer choreography alongside rich low-register vocals and rap.`,
      activities: `|| '''Category''' || '''Period''' || '''Details''' ||\n|| Solo Release || 2024 || Digital single ''UP'' chart #1 ||\n|| Variety || 2024 || ''Agents of Mystery'', ''Synchro U'' ||`,
      trivia: `* Known as the "Jiminjung" duo with fellow member [[Winter]].`
    });
    addDoc("Karina", karinaContent, { stars: 2310, updatedAt: nowStr(-13) });

    const yujinContent = buildIdolDocContent({
      name: "An Yujin",
      subName: "安兪眞 · An Yu-jin",
      engName: "AN YU JIN",
      groupLabel: "IVE",
      accent: "#d94862",
      navTitle: "IVE",
      navSubtitle: "6-member girl group under Starship Entertainment",
      members: ["An Yujin", "Gaeul", "Rei", "Jang Wonyoung", "Liz", "Leeseo"],
      categories: ["South Korean Female Idols", "Singers", "IVE", "2003 Births", "2018 Debuts"],
      rows: [
        { label: "Birth Name", value: "An Yujin (安兪眞)" },
        { label: "Born", value: "September 1, 2003\nDaejeon, South Korea" },
        { label: "Nationality", value: "South Korea" },
        { label: "Physical", value: "173cm | Type A | 250mm" },
        { label: "Family", value: "Parents, Older sister" },
        { label: "Education", value: "School of Performing Arts Seoul (GED)" },
        { label: "Agency", value: "[[Starship Entertainment]]" },
        { label: "Group", value: "[[IVE]] (Former [[IZ*ONE]])" },
        { label: "Position", value: "Leader, Vocal, Dance" },
        { label: "Debut", value: "Oct 29, 2018 IZ*ONE / Dec 1, 2021 IVE" },
        { label: "MBTI", value: "ISTP" },
        { label: "Nicknames", value: "An Daengdaeng" },
        { label: "Links", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[South Korea]]n singer and leader of [[IVE]] under [[Starship Entertainment]].`,
      preDebut: `* Joined [[Starship Entertainment]] in 2016 and debuted with [[IZ*ONE]].`,
      postDebut: `* Re-debuted as leader of [[IVE]] in 2021 and stars in variety show ''Earth Arcade''.`,
      positionSkill: `* Possesses strong vocal projection, stable live singing, and energetic dance skills.`,
      activities: `|| '''Category''' || '''Period''' || '''Details''' ||\n|| Music Show MC || 2021 ~ 2022 || SBS ''Inkigayo'' MC ||\n|| Variety || 2022 ~ Present || tvN ''Earth Arcade'' series ||`,
      trivia: `* Forms the "Annyeongz" duo with [[Jang Wonyoung]].`
    });
    addDoc("An Yujin", yujinContent, { stars: 1920, updatedAt: nowStr(-15) });

    const chaewonContent = buildIdolDocContent({
      name: "Kim Chaewon",
      subName: "金采源 · Kim Chae-won",
      engName: "KIM CHAEWON",
      groupLabel: "LE SSERAFIM",
      accent: "#343a40",
      navTitle: "LE SSERAFIM",
      navSubtitle: "5-member girl group under Source Music",
      members: ["Sakura", "Kim Chaewon", "Huh Yunjin", "Kazuha", "Hong Eunchae"],
      categories: ["South Korean Female Idols", "Singers", "LE SSERAFIM", "2000 Births", "2018 Debuts"],
      rows: [
        { label: "Birth Name", value: "Kim Chaewon (金采源)" },
        { label: "Born", value: "August 1, 2000\nGangnam-gu, Seoul, South Korea" },
        { label: "Nationality", value: "South Korea" },
        { label: "Physical", value: "163cm | Type B | 235mm" },
        { label: "Family", value: "Parents, Older sister" },
        { label: "Education", value: "Hanlim Multi Art School (Graduated)" },
        { label: "Agency", value: "[[Source Music]]" },
        { label: "Group", value: "[[LE SSERAFIM]] (Former [[IZ*ONE]])" },
        { label: "Position", value: "Leader, Vocal" },
        { label: "Debut", value: "Oct 29, 2018 IZ*ONE / May 2, 2022 LE SSERAFIM" },
        { label: "MBTI", value: "ISTP" },
        { label: "Nicknames", value: "Ssammu, Baby Cheetah" },
        { label: "Links", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[South Korea]]n singer and leader of [[LE SSERAFIM]] under [[Source Music]].`,
      preDebut: `* Trained while attending Hanlim Multi Art School and debuted with [[IZ*ONE]].`,
      postDebut: `* Re-debuted in 2022 as the leader of [[LE SSERAFIM]].`,
      positionSkill: `* Clear vocal tone that remains steady even during intense choreography.`,
      activities: `|| '''Category''' || '''Period''' || '''Details''' ||\n|| Variety || 2023 || ENA ''HyeMiLeeYeChaePa'' cast ||`,
      trivia: `* Iconic bob hairstyle trademark.`
    });
    addDoc("Kim Chaewon", chaewonContent, { stars: 1640, updatedAt: nowStr(-17) });

    const winterContent = buildIdolDocContent({
      name: "Winter",
      subName: "WINTER · Kim Min-jeong",
      engName: "WINTER",
      groupLabel: "aespa",
      accent: "#6c5ce7",
      navTitle: "aespa",
      navSubtitle: "4-member girl group under SM Entertainment",
      members: ["Karina", "Giselle", "Winter", "Ningning"],
      categories: ["South Korean Female Idols", "Singers", "aespa", "2001 Births", "2020 Debuts"],
      rows: [
        { label: "Birth Name", value: "Kim Min-jeong (金旼炡)" },
        { label: "Born", value: "January 1, 2001\nBusan, South Korea" },
        { label: "Nationality", value: "South Korea" },
        { label: "Physical", value: "163cm | Type A | 225mm" },
        { label: "Family", value: "Parents, Older brother" },
        { label: "Education", value: "Yangsan Samsung High School (GED)" },
        { label: "Agency", value: "[[SM Entertainment]]" },
        { label: "Group", value: "[[aespa]] (Unit: GOT the beat)" },
        { label: "Position", value: "Vocal, Dance" },
        { label: "Debut", value: "Nov 17, 2020 aespa 《Black Mamba》" },
        { label: "MBTI", value: "ISFP" },
        { label: "Nicknames", value: "Kim Winter, Maltese" },
        { label: "Links", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[South Korea]]n singer and member of [[aespa]] under [[SM Entertainment]].`,
      preDebut: `* Cast at a dance festival to join [[SM Entertainment]].`,
      postDebut: `* Debuted in [[aespa]] in 2020 and praised for her crisp high-note vocals.`,
      positionSkill: `* Strong high register and clean dance lines.`,
      activities: `|| '''Category''' || '''Period''' || '''Details''' ||\n|| OST || 2022 ~ Present || Multiple drama OST tracks ||`,
      trivia: `* Forms the popular "Jiminjung" pairing with [[Karina]].`
    });
    addDoc("Winter", winterContent, { stars: 1510, updatedAt: nowStr(-19) });

    const hanniContent = buildIdolDocContent({
      name: "Hanni",
      subName: "HANNI · Hanni Pham",
      engName: "HANNI",
      groupLabel: "NewJeans",
      accent: "#3b82f6",
      navTitle: "NewJeans",
      navSubtitle: "5-member girl group",
      members: ["Minji", "Hanni", "Danielle", "Haerin", "Hyein"],
      categories: ["South Korean Female Idols", "Singers", "NewJeans", "2004 Births", "2022 Debuts"],
      rows: [
        { label: "Birth Name", value: "Hanni Pham" },
        { label: "Born", value: "October 6, 2004\nMelbourne, Victoria, Australia" },
        { label: "Nationality", value: "Australia · Vietnam" },
        { label: "Physical", value: "161.7cm | Type O" },
        { label: "Family", value: "Parents, Younger sister" },
        { label: "Education", value: "Our Lady of Mercy College" },
        { label: "Agency", value: "[[ADOR]]" },
        { label: "Group", value: "[[NewJeans]]" },
        { label: "Position", value: "Vocal, Dance" },
        { label: "Debut", value: "Jul 22, 2022 NewJeans 《Attention》" },
        { label: "MBTI", value: "INFP" },
        { label: "Nicknames", value: "Pham Hanni" },
        { label: "Links", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `Singer and member of [[NewJeans]].`,
      preDebut: `* Passed a global audition to begin training.`,
      postDebut: `* Debuted with [[NewJeans]] in 2022 with a warm vocal tone.`,
      positionSkill: `* Expressive vocal color and rhythmic dance performance.`,
      activities: `|| '''Category''' || '''Period''' || '''Details''' ||\n|| Lyricist || 2022 ~ 2023 || Co-wrote ''Hype Boy'' and ''OMG'' ||`,
      trivia: `* Fluent in multiple languages.`
    });
    addDoc("Hanni", hanniContent, { stars: 1490, updatedAt: nowStr(-21) });

    addDoc("Idol Groups", `[[Category:South Korean Girl Groups]][[Category:Idol Groups]]
== Overview ==
Directory of '''Idol Groups''' and individual member pages on Badawiki. Click any card to open its page, or use '''✨ Create New Group''' or '''Edit''' at the top to create a new page.
{{{#!idol_directory}}}

== Standard Group Page Structure ==
* '''Standard Categories''': South Korean Girl Groups · N-Member Groups · Debut Year · Agency
* '''Standard Infobox''': Debut Day, Agency, Leader, Members, Fandom, Greeting, Genre, Links
* '''Standard Sections''': 1. Overview → 2. Members → 3. Activities → 4. Discography → 5. Concept & Style → 6. Trivia → 7. See Also`, {
      stars: 520,
      updatedAt: nowStr(-5),
      summary: "Idol group directory and template guide"
    });

    addDoc("IZ*ONE", `[[Category:South Korean Girl Groups]]\n== Overview ==\nA project girl group active from 2018 to 2021, featuring [[Jang Wonyoung]], [[An Yujin]], [[Kim Chaewon]], and Sakura.`, {
      stars: 530,
      updatedAt: nowStr(-36)
    });
    addDoc("Starship Entertainment", `[[Category:South Korean Entertainment Agencies]]\n== Overview ==\nA South Korean entertainment agency home to [[IVE]].`, { stars: 210, updatedAt: nowStr(-40) });
    addDoc("SM Entertainment", `[[Category:South Korean Entertainment Agencies]]\n== Overview ==\nA South Korean entertainment company home to [[aespa]].`, { stars: 330, updatedAt: nowStr(-42) });
    addDoc("Source Music", `[[Category:South Korean Entertainment Agencies]]\n== Overview ==\nA label under HYBE home to [[LE SSERAFIM]].`, { stars: 190, updatedAt: nowStr(-44) });
    addDoc("ADOR", `[[Category:South Korean Entertainment Agencies]]\n== Overview ==\nA record label home to [[NewJeans]].`, { stars: 175, updatedAt: nowStr(-46) });

    addDoc("Badawiki:Main", "{{{#!mainpage}}}", {
      acl: "protected",
      stars: 20412,
      author: "admin",
      updatedAt: nowStr(-50),
      summary: "Updated main page"
    });
    addDoc("Badawiki:Policy", "[[Category:Badawiki/Policy]]\n== Overview ==\nGuidelines for editing articles and managing discussions on Badawiki.", {
      acl: "protected",
      stars: 310,
      updatedAt: nowStr(-60)
    });
    addDoc("Badawiki:Help", "[[Category:Badawiki/Help]]\n== Editing, Image Upload & Footnote Guide ==\n* The home page automatically loads the most recently modified page in '''Firebase Realtime Database'''.\n* Click '''Edit''' at the top to edit titles, text colors, logos, member grids, logo/symbol frames, YouTube tracks, TOC order, and footnotes directly.\n* Every frame (Navbox, Infobox, Member Grid, Logo Frame, Symbol Frame, Past Logos Frame, YouTube Track Frame, and Fold Box) has its own '''Delete Frame''' button in Edit mode.\n* Uploaded photos and logos are hosted automatically on '''Cloudinary''' (`secure_url`) at original quality so documents stay lightweight.\n* Type '''{text}[1]''' in edit mode to attach superscript footnote '''[1]''' and edit its explanation at the bottom of the page.", {
      stars: 420,
      updatedAt: nowStr(-65)
    });
    addDoc("Badawiki:Board", "[[Category:Badawiki]]\n== Notice Board ==\n1. Announcements\n2. Edit Requests & Inquiries\n3. New Page Requests", {
      stars: 85,
      updatedAt: nowStr(-70)
    });

    discussions["IVE"] = [
      {
        id: "d_ive_1",
        topic: "Standardizing idol group categories and discography tables",
        kind: "normal",
        status: "open",
        createdAt: nowStr(-35),
        updatedAt: nowStr(-6),
        comments: [
          { num: 1, author: "dive_wiki", body: "Aligned categories and infobox fields across all idol group pages for consistency.", createdAt: nowStr(-35) },
          { num: 2, author: "bada_editor", body: "Updated the member cards and discography columns to match.", createdAt: nowStr(-6) }
        ]
      }
    ];
    discussions["aespa"] = [
      {
        id: "d_aespa_1",
        topic: "Request to update 1st Album Armageddon discography info",
        kind: "edit_request",
        status: "open",
        createdAt: nowStr(-22),
        updatedAt: nowStr(-10),
        comments: [
          { num: 1, author: "sm_archiver", body: "Added double title tracks (Supernova / Armageddon) to the discography table.", createdAt: nowStr(-22) }
        ]
      }
    ];

    return {
      siteName: "Badawiki",
      trendingTitle: "Trending Searches",
      recentTitle: "Recent Changes",
      docs,
      discussions,
      trending,
      user: { loggedIn: false, name: "121.134.82.19" },
      settings: { theme: "light", footnotePopup: true }
    };
  }

  window.BADAWIKI_DATA = {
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
    renderIdolNav,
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
  };
})();
