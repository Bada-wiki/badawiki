(function () {
  "use strict";

  const STORAGE_KEY = "badawiki_espejo_team_v3";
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

  function svgIdolPortrait(info, opts = {}) {
    if (info.imageUrl) {
      const posMap = { top: "center top", center: "center center", bottom: "center bottom" };
      const objPos = posMap[info.imagePosition] || "center center";
      return `<img class="infobox-photo-img" style="object-position:${objPos};" src="${escapeHtml(info.imageUrl)}" alt="${escapeHtml(stripColorMarkup(info.photoTitle || info.name || "아이돌 프로필"))}" />`;
    }
    const accent = info.accent || "#00a495";
    const name = escapeHtml(stripColorMarkup(info.photoTitle || info.name || "아이돌"));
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
        ${hideText ? "" : `<rect x="16" y="16" width="${Math.max(88, group.length * 12 + 30)}" height="24" rx="12" fill="rgba(0,0,0,0.34)"/>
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
      ${hideText ? "" : `<rect x="16" y="18" width="${Math.max(72, (info.groupLabel || "").length * 12 + 28)}" height="24" rx="12" fill="rgba(0,0,0,0.32)"/>
      <text x="28" y="34" fill="#ffffff" font-size="11.5" font-weight="700" letter-spacing="1.2">${group}</text>`}
      <rect x="0" y="236" width="360" height="64" fill="rgba(0,0,0,0.42)"/>
      ${hideText ? "" : `<text x="180" y="264" fill="#ffffff" font-size="22" font-weight="800" text-anchor="middle">${name}</text>
      <text x="180" y="284" fill="#e5e9f0" font-size="11.5" font-weight="600" letter-spacing="1.4" text-anchor="middle">${eng}</text>`}
    </svg>`;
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

  function formatCellMarkup(text, docsMap) {
    let out = escapeHtml(text || "");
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
            ${logoUrl ? `<img class="team-logo-img nav-logo" src="${escapeHtml(logoUrl)}" alt="${escapeHtml(payload.title || "로고")}" />` : ""}
            <div class="idol-navbox-title">${applyColorMarkup(escapeHtml(payload.title || "소속 그룹"))}</div>
          </div>
          ${payload.subtitle ? `<div class="idol-navbox-subhead">${applyColorMarkup(escapeHtml(payload.subtitle))}</div>` : ""}
        </div>
        <div class="idol-navbox-toggle" data-fold-target="${navId}">[ 멤버 둘러보기 펼치기 · 접기 ]</div>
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

  function renderIdolInfobox(payload, docsMap) {
    const accent = payload.accent || "#00a495";
    const textColor = payload.textColor || "#ffffff";
    const logoUrl = payload.logoUrl || "";
    const rows = Array.isArray(payload.rows) ? payload.rows : [];
    const jsonAttr = escapeHtml(JSON.stringify(payload));
    return `
      <aside class="infobox idol-infobox" style="--box-accent:${escapeHtml(accent)};--box-text:${escapeHtml(textColor)};" data-idol-infobox="${jsonAttr}">
        <div class="infobox-idol-header">
          <div class="infobox-idol-name-wrap">
            ${logoUrl ? `<img class="team-logo-img infobox-logo" src="${escapeHtml(logoUrl)}" alt="${escapeHtml(payload.name || "로고")}" />` : ""}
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
                <td>${formatCellMarkup(r.value, docsMap)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </aside>
    `;
  }

  function renderIdolDirectoryBlock(docsMap) {
    const teams = [];
    const members = [];
    for (const [title, doc] of Object.entries(docsMap || {})) {
      const revs = Array.isArray(doc?.revisions) ? doc.revisions : Object.values(doc?.revisions || {});
      const rev = revs[revs.length - 1];
      if (!rev || !rev.content) continue;
      const match = rev.content.match(/\{\{\{#!idol_infobox\n([\s\S]*?)\n\}\}\}/);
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
            const lbl = stripColorMarkup(r.label);
            return lbl === "소속사" || lbl === "소속 그룹";
          });
          const debutRow = (info.rows || []).find((r) => {
            const lbl = stripColorMarkup(r.label);
            return lbl === "데뷔" || lbl === "데뷔일";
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
      <h3 style="margin:10px 0 6px;">아이돌 팀 (걸그룹)</h3>
      ${renderCards(teams, "아직 등록된 아이돌 팀 문서가 없습니다.")}
      <h3 style="margin:18px 0 6px;">개인 멤버</h3>
      ${renderCards(members, "아직 등록된 개인 멤버 문서가 없습니다.")}
    `;
  }

  function renderMainPageBlock() {
    return `
      <div class="mp-intro">
        <h2>여러분이 가꾸어 나가는 <span class="mp-brand-txt">지식의 바다</span></h2>
        <div><span class="mp-brand-txt">바다위키</span>에 오신 것을 환영합니다!</div>
        <div style="margin-top:8px;">아래에서 여자 아이돌 팀과 멤버 문서를 바로 탐색해 보세요.</div>
      </div>
      <div class="mp-directory-box">
        <div class="mp-dir-sec-head">여자 아이돌 팀 대표 문서</div>
        <div class="mp-dir-row"><span class="mp-dir-badge">IVE</span> <a data-nav="IVE">IVE 팀 문서</a> · <a data-nav="안유진">안유진</a> · <a data-nav="장원영">장원영</a></div>
        <div class="mp-dir-row"><span class="mp-dir-badge">aespa</span> <a data-nav="aespa">aespa 팀 문서</a> · <a data-nav="카리나">카리나</a> · <a data-nav="윈터">윈터</a></div>
        <div class="mp-dir-row"><span class="mp-dir-badge">LE SSERAFIM</span> <a data-nav="LE SSERAFIM">LE SSERAFIM 팀 문서</a> · <a data-nav="김채원">김채원</a></div>
        <div class="mp-dir-row"><span class="mp-dir-badge">NewJeans</span> <a data-nav="NewJeans">NewJeans 팀 문서</a> · <a data-nav="하니">하니</a></div>
        <div class="mp-dir-row"><span class="mp-dir-badge">모아보기</span> <a data-nav="여자 아이돌">아이돌 팀 · 멤버 전체 목록</a></div>
      </div>
    `;
  }

  function renderCustomBlock(token, arg, context = {}) {
    const docsMap = context.docs || null;
    const currentTitle = context.title || "";
    if (token === "mainpage") return renderMainPageBlock();
    if (token === "idol_directory") return renderIdolDirectoryBlock(docsMap);
    if (token === "idol_nav") {
      try {
        return renderIdolNav(JSON.parse(arg || "{}"), currentTitle, docsMap);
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
    categories,
    rows,
    overview,
    membersTable,
    activities,
    discography,
    concept,
    trivia,
    extraNavLinks
  }) {
    const catTags = categories.map((c) => `[[분류:${c}]]`).join("");
    const navJson = JSON.stringify({
      title: navTitle || name,
      subtitle: navSubtitle,
      accent,
      isTeam: true,
      members
    }, null, 2);
    const infoJson = JSON.stringify({
      name,
      subName,
      engName,
      groupLabel: groupLabel || "GIRL GROUP",
      accent,
      isTeam: true,
      imageUrl: "",
      rows
    }, null, 2);

    return `${catTags}
{{{#!idol_nav
${navJson}
}}}
{{{#!idol_infobox
${infoJson}
}}}
== 개요 ==
${overview}

== 멤버 ==
${membersTable}

== 활동 ==
${activities}

== 음반 ==
${discography}

== 특징 및 컨셉 ==
${concept}

== 여담 ==
${trivia}

== 둘러보기 ==
{{{#!folding 관련 팀 · 멤버 및 분류 보기
* [[여자 아이돌]]
${members.map((m) => `* [[${m}]]`).join("\n")}
${(extraNavLinks || []).map((l) => `* [[${l}]]`).join("\n")}
}}}`;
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
    trivia
  }) {
    const catTags = categories.map((c) => `[[분류:${c}]]`).join("");
    const navJson = JSON.stringify({
      title: navTitle,
      subtitle: navSubtitle,
      accent,
      isTeam: false,
      members
    }, null, 2);
    const infoJson = JSON.stringify({
      name,
      subName,
      engName,
      groupLabel,
      accent,
      isTeam: false,
      imageUrl: "",
      rows
    }, null, 2);

    return `${catTags}
{{{#!idol_nav
${navJson}
}}}
{{{#!idol_infobox
${infoJson}
}}}
== 개요 ==
${overview}

== 생애 ==
=== 데뷔 전 ===
${preDebut}

=== 데뷔 이후 ===
${postDebut}

== 포지션 및 실력 ==
${positionSkill}

== 활동 ==
${activities}

== 여담 ==
${trivia}

== 둘러보기 ==
{{{#!folding 관련 문서 및 분류 보기
* [[${navTitle}]]
* [[여자 아이돌]]
${members.filter((m) => m !== name).map((m) => `* [[${m}]]`).join("\n")}
}}}`;
  }

  function createIdolTeamTemplate(teamName) {
    return buildIdolTeamDocContent({
      name: teamName,
      subName: `${teamName} · Girl Group Profile`,
      engName: teamName.toUpperCase(),
      groupLabel: "NEW GIRL GROUP",
      accent: "#00a495",
      navTitle: teamName,
      navSubtitle: `${teamName} 멤버 둘러보기 (클릭하여 직접 수정)`,
      members: ["멤버 1", "멤버 2", "멤버 3", "멤버 4"],
      categories: [
        "대한민국의 걸그룹",
        "4인조 걸그룹",
        "2026년 데뷔",
        "소속사명 소속"
      ],
      rows: [
        { label: "데뷔일", value: "2026년 0월 0일 (데뷔 앨범명)" },
        { label: "소속사", value: "소속사명" },
        { label: "리더", value: "멤버 1" },
        { label: "멤버", value: "멤버 1, 멤버 2, 멤버 3, 멤버 4" },
        { label: "팬덤", value: "팬덤명" },
        { label: "구호", value: "팀 인사 구호" },
        { label: "장르", value: "K-POP, 댄스 팝" },
        { label: "관련 링크", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `'''${teamName}'''은(는) [[대한민국]]의 걸그룹이다.[* 상단의 '편집' 모드에서 팀 소개와 팀명 의미를 자유롭게 수정하세요.]\n\n> 공식 인사: "안녕하세요, ${teamName}입니다!"`,
      membersTable: `|| '''이름''' || '''생년월일''' || '''국적''' || '''포지션''' || '''비고''' ||\n|| 멤버 1 || 2004.01.01 || 대한민국 || 리더, 메인보컬 || ||\n|| 멤버 2 || 2005.03.15 || 대한민국 || 메인댄서, 보컬 || ||\n|| 멤버 3 || 2005.08.20 || 대한민국 || 래퍼, 댄스 || ||\n|| 멤버 4 || 2006.11.02 || 대한민국 || 보컬, 막내 || ||`,
      activities: `=== 데뷔 전 ===\n* 팀 결성 및 데뷔 준비 과정을 작성하세요.\n\n=== 데뷔 이후 ===\n* 데뷔 싱글 및 주요 방송·공연 활동 내역을 작성하세요.`,
      discography: `|| '''발매일''' || '''구분''' || '''음반명''' || '''타이틀곡''' ||\n|| 2026.00.00 || 싱글 1집 || 데뷔 싱글 || 타이틀곡 ||`,
      concept: `* 팀이 지향하는 음악적 색깔과 퍼포먼스 컨셉을 서술합니다.`,
      trivia: `* 상단의 '''편집''' 버튼을 누르면 팀명, 분류, 인포박스, 멤버 표, 음반 표, 본문까지 화면 전체를 클릭해서 새 아이돌 팀으로 자유롭게 바꿀 수 있습니다.`,
      extraNavLinks: []
    });
  }

  function createIdolTemplate(name) {
    return buildIdolDocContent({
      name,
      subName: `${name} · Idol Profile`,
      engName: name.toUpperCase(),
      groupLabel: "GIRL GROUP",
      accent: "#00a495",
      navTitle: "소속 그룹명",
      navSubtitle: "소속 그룹 멤버 둘러보기",
      members: [name, "멤버2", "멤버3", "멤버4"],
      categories: [
        "대한민국의 여자 아이돌",
        "대한민국의 여가수",
        "2000년 출생",
        "2022년 데뷔",
        "서울특별시 출신 인물"
      ],
      rows: [
        { label: "본명", value: `${name} (漢字)` },
        { label: "출생", value: "2000년 1월 1일 / 대한민국 서울특별시" },
        { label: "국적", value: "대한민국" },
        { label: "신체", value: "165cm | A형 | 235mm" },
        { label: "가족", value: "부모님" },
        { label: "학력", value: "고등학교 졸업" },
        { label: "소속사", value: "소속사명" },
        { label: "소속 그룹", value: "소속 그룹명" },
        { label: "포지션", value: "보컬, 댄스" },
        { label: "데뷔", value: "2022년 데뷔 음반" },
        { label: "MBTI", value: "ENFP" },
        { label: "별명", value: "대표 별명" },
        { label: "관련 링크", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[대한민국]]의 가수. 걸그룹 멤버로 활동하고 있다.[* 이 문서는 여자 아이돌 공통 양식을 기반으로 작성되었습니다.]`,
      preDebut: `연습생 시절을 거쳐 데뷔를 준비했다.`,
      postDebut: `데뷔 이후 그룹 활동과 다양한 무대를 통해 인지도를 쌓았다.`,
      positionSkill: `* 안정적인 라이브 보컬과 깔끔한 퍼포먼스 표현력을 강점으로 갖는다.`,
      activities: `|| '''연도''' || '''분류''' || '''내용''' ||\n|| 2022 ~ 현재 || 음반 || 그룹 앨범 활동 참여 ||\n|| 2023 ~ 현재 || 방송 || 음악 방송 및 예능 출연 ||`,
      trivia: `* 상단의 '''편집''' 버튼을 누르면 이름, 분류, 인포박스, 본문까지 화면 전체를 클릭해서 바로 수정할 수 있습니다.`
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
      { keyword: "장원영", count: 194 },
      { keyword: "카리나", count: 181 },
      { keyword: "안유진", count: 169 },
      { keyword: "김채원", count: 155 },
      { keyword: "하니", count: 142 },
      { keyword: "여자 아이돌", count: 130 }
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
          summary: "문서 생성",
          author: opts.prevAuthor || "bada_editor",
          actionType: "create",
          createdAt: opts.prevTime || nowStr(-140)
        });
        revs.push({
          rev: 2,
          content,
          byteLength: byteLen(content),
          byteDiff: byteLen(content) - byteLen(rev1Content),
          summary: opts.summary || "공통 분류·인포박스 및 음반 표 정리",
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
          summary: opts.summary || "문서 생성",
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

    // 1. Flagship Girl Group Team Pages (IVE as default homepage)
    const ivePrev = `[[분류:대한민국의 걸그룹]][[분류:2021년 데뷔]]\n== 개요 ==\n[[스타쉽엔터테인먼트]] 소속 6인조 걸그룹.`;
    const iveContent = buildIdolTeamDocContent({
      name: "IVE",
      subName: "아이브 · 스타쉽엔터테인먼트",
      engName: "I HAVE = IVE",
      groupLabel: "6인조 걸그룹",
      accent: "#d94862",
      navTitle: "IVE",
      navSubtitle: "스타쉽엔터테인먼트 소속 6인조 걸그룹",
      members: ["안유진", "가을", "레이", "장원영", "리즈", "이서"],
      categories: [
        "대한민국의 걸그룹",
        "6인조 걸그룹",
        "2021년 데뷔",
        "스타쉽엔터테인먼트 소속"
      ],
      rows: [
        { label: "데뷔일", value: "2021년 12월 1일 (싱글 1집 《ELEVEN》)" },
        { label: "소속사", value: "[[스타쉽엔터테인먼트]]" },
        { label: "리더", value: "[[안유진]]" },
        { label: "멤버", value: "[[안유진]], 가을, 레이, [[장원영]], 리즈, 이서" },
        { label: "팬덤", value: "DIVE (다이브)" },
        { label: "구호", value: "DIVE into IVE! 안녕하세요, IVE입니다!" },
        { label: "장르", value: "K-POP, 댄스 팝, 일렉트로팝" },
        { label: "관련 링크", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[스타쉽엔터테인먼트]] 소속의 6인조 다국적 걸그룹.[* 한국인 멤버 5명(안유진, 가을, 장원영, 리즈, 이서)과 일본인 멤버 1명(레이)으로 구성되어 있다.] 팀명 '''IVE'''는 'I HAVE'의 축약형으로, '우리가 가진 것들을 당당하게 보여주겠다'는 의미를 담고 있다.\n\n> "DIVE into IVE! 안녕하세요, IVE입니다!"`,
      membersTable: `|| '''이름''' || '''생년월일''' || '''국적''' || '''포지션''' || '''비고''' ||\n|| [[안유진]] || 2003.09.01 || 대한민국 || 리더, 보컬, 댄스 || 전 [[IZ*ONE]] ||\n|| 가을 || 2002.09.24 || 대한민국 || 래퍼, 댄스 || 팀 내 맏언니 ||\n|| 레이 || 2004.02.03 || 일본 || 래퍼, 보컬 || ||\n|| [[장원영]] || 2004.08.31 || 대한민국 || 보컬, 센터 || 전 [[IZ*ONE]] ||\n|| 리즈 || 2004.11.21 || 대한민국 || 메인보컬 || ||\n|| 이서 || 2007.02.21 || 대한민국 || 보컬 || 막내 ||`,
      activities: `=== 데뷔 전 ===\n* 2021년 11월 공식 로고 필름을 시작으로 멤버 6인이 순차적으로 공개되며 큰 화제를 모았다.\n\n=== 데뷔 이후 ===\n* '''2021년''': 12월 1일 싱글 1집 《ELEVEN》으로 데뷔해 데뷔 일주일 만에 음악방송 1위를 기록하며 13관왕을 달성했다.\n* '''2022년''': 《LOVE DIVE》와 《After LIKE》를 연달아 히트시키며 각종 연말 시상식 대상과 신인상을 동시에 석권했다.\n* '''2023년 ~ 현재''': 첫 정규 앨범 《I've IVE》의 〈I AM〉, 〈Kitsch〉를 비롯해 《I'VE MINE》, 《IVE SWITCH》 등을 발매하고 첫 월드 투어를 성공적으로 이어갔다.`,
      discography: `|| '''발매일''' || '''구분''' || '''음반명''' || '''타이틀곡''' ||\n|| 2021.12.01 || 싱글 1집 || ELEVEN || ELEVEN ||\n|| 2022.04.05 || 싱글 2집 || LOVE DIVE || LOVE DIVE ||\n|| 2022.08.22 || 싱글 3집 || After LIKE || After LIKE ||\n|| 2023.04.10 || 정규 1집 || I've IVE || I AM / Kitsch ||\n|| 2023.10.13 || 미니 1집 || I'VE MINE || Baddie / Either Way / Off The Record ||\n|| 2024.04.29 || 미니 2집 || IVE SWITCH || 해야 (HEYA) / Accendio ||`,
      concept: `* '''자기애와 주체성''': 데뷔 이래 '나르시시즘'과 자기 확신이라는 일관된 서사를 세련된 팝 사운드와 화려한 비주얼로 풀어내며 MZ세대의 폭넓은 지지를 받았다.`,
      trivia: `* 데뷔곡 〈ELEVEN〉부터 연속으로 음원 차트 1위를 기록하며 4세대 걸그룹 대표 음원 강자로 자리매김했다.\n* 팬덤명 '''DIVE'''는 인사 구호 'DIVE into IVE'에서 유래했다.`,
      extraNavLinks: ["스타쉽엔터테인먼트", "IZ*ONE"]
    });

    addDoc("IVE", iveContent, {
      prevContent: ivePrev,
      stars: 3420,
      author: "dive_wiki",
      updatedAt: nowStr(-1),
      summary: "IVE 팀 공통 분류·인포박스·멤버 표 및 음반 목록 정리"
    });

    const aespaContent = buildIdolTeamDocContent({
      name: "aespa",
      subName: "에스파 · SM엔터테인먼트",
      engName: "æspa",
      groupLabel: "4인조 걸그룹",
      accent: "#6c5ce7",
      navTitle: "aespa",
      navSubtitle: "SM엔터테인먼트 소속 4인조 걸그룹",
      members: ["카리나", "지젤", "윈터", "닝닝"],
      categories: [
        "대한민국의 걸그룹",
        "4인조 걸그룹",
        "2020년 데뷔",
        "SM엔터테인먼트 소속"
      ],
      rows: [
        { label: "데뷔일", value: "2020년 11월 17일 (디지털 싱글 《Black Mamba》)" },
        { label: "소속사", value: "[[SM엔터테인먼트]]" },
        { label: "리더", value: "[[카리나]]" },
        { label: "멤버", value: "[[카리나]], 지젤, [[윈터]], 닝닝" },
        { label: "팬덤", value: "MY (마이)" },
        { label: "구호", value: "Be my æ! 안녕하세요, aespa입니다!" },
        { label: "장르", value: "K-POP, 댄스, 일렉트로닉, 힙합" },
        { label: "관련 링크", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[SM엔터테인먼트]] 소속의 4인조 다국적 걸그룹. 팀명 '''aespa'''는 'Avatar X Experience'를 표현한 'æ'와 양면이라는 뜻의 'aspect'를 결합해 '자신의 또 다른 자아인 아바타를 만나 새로운 세계를 경험한다'는 의미를 지닌다.\n\n> "Be my æ! 안녕하세요, aespa입니다!"`,
      membersTable: `|| '''이름''' || '''생년월일''' || '''국적''' || '''포지션''' || '''비고''' ||\n|| [[카리나]] || 2000.04.11 || 대한민국 || 리더, 메인댄서, 서브보컬, 서브래퍼 || ||\n|| 지젤 || 2000.10.30 || 일본 || 메인래퍼, 서브보컬 || ||\n|| [[윈터]] || 2001.01.01 || 대한민국 || 보컬, 댄스 || ||\n|| 닝닝 || 2002.10.23 || 중국 || 메인보컬 || 막내 ||`,
      activities: `=== 데뷔 전 ===\n* SM 루키즈 출신 닝닝을 포함해 각 멤버의 티저가 공개되며 메타버스 세계관 그룹으로 주목받았다.\n\n=== 데뷔 이후 ===\n* '''2020년 ~ 2021년''': 〈Black Mamba〉로 데뷔한 뒤 〈Next Level〉의 대성공으로 전국적인 신드롬을 일으켰고, 〈Savage〉로 첫 밀리언셀러에 올랐다.\n* '''2023년 ~ 현재''': 〈Spicy〉, 〈Drama〉에 이어 첫 정규 앨범 《Armageddon》의 선공개곡 〈Supernova〉가 장기 집권하며 연말 대상들을 휩쓸었다.`,
      discography: `|| '''발매일''' || '''구분''' || '''음반명''' || '''타이틀곡''' ||\n|| 2020.11.17 || 싱글 || Black Mamba || Black Mamba ||\n|| 2021.05.17 || 싱글 || Next Level || Next Level ||\n|| 2021.10.05 || 미니 1집 || Savage || Savage ||\n|| 2023.05.08 || 미니 3집 || MY WORLD || Spicy ||\n|| 2024.05.27 || 정규 1집 || Armageddon || Supernova / Armageddon ||`,
      concept: `* '''메타버스 & 쇠맛 사운드''': 강렬한 신스 베이스와 SMP 계보를 잇는 실험적 편곡, 4인 멤버의 탁월한 보컬 화음이 시그니처로 꼽힌다.`,
      trivia: `* 팬덤명 '''MY'''는 아바타 'æ'가 존재하는 광야에서 '가장 소중한 친구'를 의미한다.`,
      extraNavLinks: ["SM엔터테인먼트"]
    });

    addDoc("aespa", aespaContent, { stars: 3180, author: "sm_archiver", updatedAt: nowStr(-3) });

    const lesseraContent = buildIdolTeamDocContent({
      name: "LE SSERAFIM",
      subName: "르세라핌 · 쏘스뮤직",
      engName: "I'M FEARLESS",
      groupLabel: "5인조 걸그룹",
      accent: "#343a40",
      navTitle: "LE SSERAFIM",
      navSubtitle: "쏘스뮤직 소속 5인조 걸그룹",
      members: ["사쿠라", "김채원", "허윤진", "카즈하", "홍은채"],
      categories: [
        "대한민국의 걸그룹",
        "5인조 걸그룹",
        "2022년 데뷔",
        "쏘스뮤직 소속"
      ],
      rows: [
        { label: "데뷔일", value: "2022년 5월 2일 (미니 1집 《FEARLESS》)" },
        { label: "소속사", value: "[[쏘스뮤직]] (HYBE)" },
        { label: "리더", value: "[[김채원]]" },
        { label: "멤버", value: "사쿠라, [[김채원]], 허윤진, 카즈하, 홍은채" },
        { label: "팬덤", value: "FEARNOT (피어나)" },
        { label: "구호", value: "안녕하세요, LE SSERAFIM입니다!" },
        { label: "장르", value: "K-POP, 팝, 펑크, 라틴 팝" },
        { label: "관련 링크", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[쏘스뮤직]] 소속의 5인조 다국적 걸그룹. 팀명 '''LE SSERAFIM'''은 'IM FEARLESS'의 애너그램으로, 세상의 시선에 흔들리지 않고 두려움 없이 앞으로 나아가겠다는 자기 확신을 담고 있다.`,
      membersTable: `|| '''이름''' || '''생년월일''' || '''국적''' || '''포지션''' || '''비고''' ||\n|| 사쿠라 || 1998.03.19 || 일본 || 보컬 || 전 [[IZ*ONE]] ||\n|| [[김채원]] || 2000.08.01 || 대한민국 || 리더, 보컬 || 전 [[IZ*ONE]] ||\n|| 허윤진 || 2001.10.08 || 대한민국 · 미국 || 보컬 || ||\n|| 카즈하 || 2003.08.09 || 일본 || 보컬, 댄스, 래퍼 || ||\n|| 홍은채 || 2006.11.10 || 대한민국 || 보컬, 댄스 || 막내 ||`,
      activities: `=== 데뷔 전 ===\n* 하이브와 쏘스뮤직이 협력하여 런칭한 첫 걸그룹으로 데뷔 전부터 큰 관심을 받았다.\n\n=== 데뷔 이후 ===\n* '''2022년 ~ 현재''': 〈FEARLESS〉, 〈ANTIFRAGILE〉, 〈UNFORGIVEN〉, 〈이브, 프시케 그리고 푸른 수염의 아내〉, 〈Perfect Night〉, 〈EASY〉, 〈CRAZY〉 등 강렬한 퍼포먼스 곡들을 연달아 히트시켰다.`,
      discography: `|| '''발매일''' || '''구분''' || '''음반명''' || '''타이틀곡''' ||\n|| 2022.05.02 || 미니 1집 || FEARLESS || FEARLESS ||\n|| 2022.10.17 || 미니 2집 || ANTIFRAGILE || ANTIFRAGILE ||\n|| 2023.05.01 || 정규 1집 || UNFORGIVEN || UNFORGIVEN ||\n|| 2024.02.19 || 미니 3집 || EASY || EASY ||`,
      concept: `* '''파워 퍼포먼스 & 두려움 없는 서사''': 고난도 안무와 멤버들의 자전적 이야기를 녹여낸 무대 연출이 강점이다.`,
      trivia: `* 팬덤명 '''FEARNOT'''은 두려움 없이 나아가는 르세라핌과 팬이 만나 새롭게 '피어난다'는 중의적 의미를 담고 있다.`,
      extraNavLinks: ["쏘스뮤직", "IZ*ONE"]
    });

    addDoc("LE SSERAFIM", lesseraContent, { stars: 2690, author: "fearnot_kr", updatedAt: nowStr(-6) });

    const njContent = buildIdolTeamDocContent({
      name: "NewJeans",
      subName: "뉴진스 · 어도어",
      engName: "New Jeans",
      groupLabel: "5인조 걸그룹",
      accent: "#3b82f6",
      navTitle: "NewJeans",
      navSubtitle: "5인조 걸그룹",
      members: ["민지", "하니", "다니엘", "해린", "혜인"],
      categories: [
        "대한민국의 걸그룹",
        "5인조 걸그룹",
        "2022년 데뷔",
        "어도어 소속"
      ],
      rows: [
        { label: "데뷔일", value: "2022년 7월 22일 (미니 1집 《New Jeans》)" },
        { label: "소속사", value: "[[어도어]]" },
        { label: "리더", value: "없음 (공식 리더 미지정)" },
        { label: "멤버", value: "민지, [[하니]], 다니엘, 해린, 혜인" },
        { label: "팬덤", value: "Bunnies (버니즈)" },
        { label: "장르", value: "K-POP, R&B, UK 개러지, 댄스 팝" },
        { label: "관련 링크", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[어도어]]에서 데뷔한 5인조 걸그룹. 매일 찾게 되고 언제 입어도 질리지 않는 진(Jean)처럼 시대의 아이콘이 되겠다는 포부와 'New Genes'라는 중의적 의미를 담고 있다.`,
      membersTable: `|| '''이름''' || '''생년월일''' || '''국적''' || '''포지션''' || '''비고''' ||\n|| 민지 || 2004.05.07 || 대한민국 || 보컬, 댄스 || 맏언니 ||\n|| [[하니]] || 2004.10.06 || 호주 · 베트남 || 보컬, 댄스 || ||\n|| 다니엘 || 2005.04.11 || 대한민국 · 호주 || 보컬 || ||\n|| 해린 || 2006.05.15 || 대한민국 || 보컬, 댄스 || ||\n|| 혜인 || 2008.04.21 || 대한민국 || 보컬 || 막내 ||`,
      activities: `=== 데뷔 전 ===\n* 별도의 사전 티저 없이 2022년 7월 22일 〈Attention〉 뮤직비디오를 기습 공개하며 화제를 모았다.\n\n=== 데뷔 이후 ===\n* 〈Attention〉, 〈Hype Boy〉, 〈Ditto〉, 〈OMG〉, 〈Super Shy〉, 〈ETA〉 등 이지리스닝 기반 히트곡들을 연이어 발표했다.`,
      discography: `|| '''발매일''' || '''구분''' || '''음반명''' || '''타이틀곡''' ||\n|| 2022.08.01 || 미니 1집 || New Jeans || Attention / Hype Boy / Cookie ||\n|| 2023.01.02 || 싱글 1집 || OMG || OMG / Ditto ||\n|| 2023.07.21 || 미니 2집 || Get Up || Super Shy / ETA / Cool With You ||`,
      concept: `* '''Y2K 감성 & 이지리스닝''': 과도한 믹스팝 대신 자연스러운 R&B와 아날로그 감성의 비주얼 디렉팅으로 대중성을 확보했다.`,
      trivia: `* 팬덤명 '''Bunnies'''(토끼)를 상징으로 한 토끼 아이콘 아트워크가 대표적이다.`,
      extraNavLinks: ["어도어"]
    });

    addDoc("NewJeans", njContent, { stars: 2540, author: "bunnies_kr", updatedAt: nowStr(-9) });

    // 2. Individual Idol Member Pages (linked from Team pages & navboxes)
    const jangContent = buildIdolDocContent({
      name: "장원영",
      subName: "張員瑛 · Jang Won-young",
      engName: "JANG WON YOUNG",
      groupLabel: "IVE",
      accent: "#d94862",
      navTitle: "IVE",
      navSubtitle: "스타쉽엔터테인먼트 소속 6인조 걸그룹",
      members: ["안유진", "가을", "레이", "장원영", "리즈", "이서"],
      categories: ["대한민국의 여자 아이돌", "대한민국의 여가수", "IVE", "2004년 출생", "2018년 데뷔", "서울특별시 출신 인물"],
      rows: [
        { label: "본명", value: "장원영 (張員瑛)" },
        { label: "출생", value: "2004년 8월 31일\n서울특별시 용산구 이촌동" },
        { label: "국적", value: "대한민국" },
        { label: "신체", value: "173cm | O형 | 245mm" },
        { label: "가족", value: "부모님, 언니 장다아" },
        { label: "학력", value: "서울신용산초등학교 → 용강중학교 → 서울공연예술고등학교" },
        { label: "소속사", value: "[[스타쉽엔터테인먼트]]" },
        { label: "소속 그룹", value: "[[IVE]] (전 [[IZ*ONE]])" },
        { label: "포지션", value: "보컬, 센터" },
        { label: "데뷔", value: "2018년 10월 29일 IZ*ONE / 2021년 12월 1일 IVE" },
        { label: "MBTI", value: "ENTJ (추정)" },
        { label: "별명", value: "원영적 사고, 럭키비키, 갓기" },
        { label: "관련 링크", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[대한민국]]의 가수. [[스타쉽엔터테인먼트]] 소속 6인조 걸그룹 [[IVE]]의 멤버이며, 전 [[IZ*ONE]] 멤버이다.`,
      preDebut: `* 길거리 캐스팅을 통해 [[스타쉽엔터테인먼트]]에 입사한 뒤 서바이벌 프로그램 최종 1위로 발탁되었다.`,
      postDebut: `* 2018년 [[IZ*ONE]] 데뷔에 이어 2021년 [[IVE]]로 재데뷔하여 활발히 활동하고 있다.`,
      positionSkill: `* 맑은 음색의 보컬과 무대 위에서 돋보이는 표현력을 강점으로 갖는다.`,
      activities: `|| '''구분''' || '''시기''' || '''활동 내용''' ||\n|| 음악방송 MC || 2021 ~ 2023 || KBS2 《뮤직뱅크》 MC ||\n|| 작사 참여 || 2023 ~ 2024 || 〈Mine〉, 〈OTT〉, 〈Blue Heart〉 작사 ||`,
      trivia: `* 긍정적인 사고방식을 뜻하는 '원영적 사고(럭키비키)'로 큰 화제를 모았다.`
    });
    addDoc("장원영", jangContent, { stars: 2480, updatedAt: nowStr(-11) });

    const karinaContent = buildIdolDocContent({
      name: "카리나",
      subName: "KARINA · 본명 유지민",
      engName: "KARINA",
      groupLabel: "aespa",
      accent: "#6c5ce7",
      navTitle: "aespa",
      navSubtitle: "SM엔터테인먼트 소속 4인조 걸그룹",
      members: ["카리나", "지젤", "윈터", "닝닝"],
      categories: ["대한민국의 여자 아이돌", "대한민국의 여가수", "aespa", "2000년 출생", "2020년 데뷔", "경기도 출신 인물"],
      rows: [
        { label: "본명", value: "유지민 (劉知珉)" },
        { label: "출생", value: "2000년 4월 11일\n경기도 수원시 팔달구 지동" },
        { label: "국적", value: "대한민국" },
        { label: "신체", value: "168cm | B형 | 230mm" },
        { label: "가족", value: "부모님, 언니" },
        { label: "학력", value: "한솔고등학교 (중퇴) / 검정고시 (합격)" },
        { label: "소속사", value: "[[SM엔터테인먼트]]" },
        { label: "소속 그룹", value: "[[aespa]] (유닛: GOT the beat)" },
        { label: "포지션", value: "리더, 메인댄서, 서브보컬, 서브래퍼" },
        { label: "데뷔", value: "2020년 11월 17일 aespa 《Black Mamba》" },
        { label: "MBTI", value: "ENFP" },
        { label: "별명", value: "짱리나, 지민정" },
        { label: "관련 링크", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[대한민국]]의 가수. [[SM엔터테인먼트]] 소속 4인조 걸그룹 [[aespa]]의 리더이다.`,
      preDebut: `* SNS 캐스팅을 통해 [[SM엔터테인먼트]]에서 약 4년간 연습생 생활을 했다.`,
      postDebut: `* 2020년 [[aespa]]로 데뷔해 다수의 히트곡과 솔로곡 〈UP〉으로 큰 인기를 얻었다.`,
      positionSkill: `* 메인댄서로서 파워풀한 퍼포먼스와 중저음 보컬·랩을 모두 소화한다.`,
      activities: `|| '''구분''' || '''시기''' || '''활동 내용''' ||\n|| 솔로 음원 || 2024 || 〈UP〉 음원 발매 및 차트 1위 ||\n|| 예능 출연 || 2024 || 《미스터리 수사단》, 《싱크로유》 ||`,
      trivia: `* 멤버 [[윈터]]와 '지민정' 조합으로 사랑받고 있다.`
    });
    addDoc("카리나", karinaContent, { stars: 2310, updatedAt: nowStr(-13) });

    const yujinContent = buildIdolDocContent({
      name: "안유진",
      subName: "安兪眞 · An Yu-jin",
      engName: "AN YU JIN",
      groupLabel: "IVE",
      accent: "#d94862",
      navTitle: "IVE",
      navSubtitle: "스타쉽엔터테인먼트 소속 6인조 걸그룹",
      members: ["안유진", "가을", "레이", "장원영", "리즈", "이서"],
      categories: ["대한민국의 여자 아이돌", "대한민국의 여가수", "IVE", "2003년 출생", "2018년 데뷔", "대전광역시 출신 인물"],
      rows: [
        { label: "본명", value: "안유진 (安兪眞)" },
        { label: "출생", value: "2003년 9월 1일\n대전광역시 서구 둔산동" },
        { label: "국적", value: "대한민국" },
        { label: "신체", value: "173cm | A형 | 250mm" },
        { label: "가족", value: "부모님, 언니" },
        { label: "학력", value: "서울공연예술고등학교 (중퇴) / 검정고시 (합격)" },
        { label: "소속사", value: "[[스타쉽엔터테인먼트]]" },
        { label: "소속 그룹", value: "[[IVE]] (전 [[IZ*ONE]])" },
        { label: "포지션", value: "리더, 보컬, 댄스" },
        { label: "데뷔", value: "2018년 10월 29일 IZ*ONE / 2021년 12월 1일 IVE" },
        { label: "MBTI", value: "ISTP" },
        { label: "별명", value: "안댕댕, 맑눈광" },
        { label: "관련 링크", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[대한민국]]의 가수. [[스타쉽엔터테인먼트]] 소속 6인조 걸그룹 [[IVE]]의 리더이다.`,
      preDebut: `* 2016년 [[스타쉽엔터테인먼트]]에 입사하여 연습생 생활을 거쳐 [[IZ*ONE]]으로 데뷔했다.`,
      postDebut: `* 2021년 [[IVE]] 리더로 재데뷔했으며 예능 《뿅뿅 지구오락실》에서도 활약 중이다.`,
      positionSkill: `* 탄탄한 성량과 안정적인 라이브, 에너제틱한 안무 소화력을 갖추고 있다.`,
      activities: `|| '''구분''' || '''시기''' || '''활동 내용''' ||\n|| 음악방송 MC || 2021 ~ 2022 || SBS 《인기가요》 MC ||\n|| 예능 출연 || 2022 ~ 현재 || 《뿅뿅 지구오락실》 시리즈 ||`,
      trivia: `* [[장원영]]과 '안녕즈' 조합으로 불린다.`
    });
    addDoc("안유진", yujinContent, { stars: 1920, updatedAt: nowStr(-15) });

    const chaewonContent = buildIdolDocContent({
      name: "김채원",
      subName: "金采源 · Kim Chae-won",
      engName: "KIM CHAEWON",
      groupLabel: "LE SSERAFIM",
      accent: "#343a40",
      navTitle: "LE SSERAFIM",
      navSubtitle: "쏘스뮤직 소속 5인조 걸그룹",
      members: ["사쿠라", "김채원", "허윤진", "카즈하", "홍은채"],
      categories: ["대한민국의 여자 아이돌", "대한민국의 여가수", "LE SSERAFIM", "2000년 출생", "2018년 데뷔", "서울특별시 출신 인물"],
      rows: [
        { label: "본명", value: "김채원 (金采源)" },
        { label: "출생", value: "2000년 8월 1일\n서울특별시 강남구 개포동" },
        { label: "국적", value: "대한민국" },
        { label: "신체", value: "163cm | B형 | 235mm" },
        { label: "가족", value: "부모님, 언니" },
        { label: "학력", value: "한림연예예술고등학교 (졸업)" },
        { label: "소속사", value: "[[쏘스뮤직]]" },
        { label: "소속 그룹", value: "[[LE SSERAFIM]] (전 [[IZ*ONE]])" },
        { label: "포지션", value: "리더, 보컬" },
        { label: "데뷔", value: "2018년 10월 29일 IZ*ONE / 2022년 5월 2일 LE SSERAFIM" },
        { label: "MBTI", value: "ISTP" },
        { label: "별명", value: "쌈무, 아기치타" },
        { label: "관련 링크", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[대한민국]]의 가수. [[쏘스뮤직]] 소속 5인조 걸그룹 [[LE SSERAFIM]]의 리더이다.`,
      preDebut: `* 한림연예예술고등학교 재학 중 연습생 생활을 거쳐 [[IZ*ONE]]으로 데뷔했다.`,
      postDebut: `* 2022년 [[LE SSERAFIM]]의 리더로 재데뷔하며 강렬한 무대 존재감을 보여주고 있다.`,
      positionSkill: `* 청아한 음색과 격렬한 퍼포먼스 중에도 흔들리지 않는 보컬이 특징이다.`,
      activities: `|| '''구분''' || '''시기''' || '''활동 내용''' ||\n|| 예능 출연 || 2023 || ENA 《혜미리예채파》 고정 ||`,
      trivia: `* 단발 스타일링이 트레이드마크다.`
    });
    addDoc("김채원", chaewonContent, { stars: 1640, updatedAt: nowStr(-17) });

    const winterContent = buildIdolDocContent({
      name: "윈터",
      subName: "WINTER · 본명 김민정",
      engName: "WINTER",
      groupLabel: "aespa",
      accent: "#6c5ce7",
      navTitle: "aespa",
      navSubtitle: "SM엔터테인먼트 소속 4인조 걸그룹",
      members: ["카리나", "지젤", "윈터", "닝닝"],
      categories: ["대한민국의 여자 아이돌", "대한민국의 여가수", "aespa", "2001년 출생", "2020년 데뷔", "부산광역시 출신 인물"],
      rows: [
        { label: "본명", value: "김민정 (金旼炡)" },
        { label: "출생", value: "2001년 1월 1일\n부산광역시 중구 남포동" },
        { label: "국적", value: "대한민국" },
        { label: "신체", value: "163cm | A형 | 225mm" },
        { label: "가족", value: "부모님, 오빠" },
        { label: "학력", value: "양산삼성고등학교 (중퇴) / 검정고시 (합격)" },
        { label: "소속사", value: "[[SM엔터테인먼트]]" },
        { label: "소속 그룹", value: "[[aespa]] (유닛: GOT the beat)" },
        { label: "포지션", value: "보컬, 댄스" },
        { label: "데뷔", value: "2020년 11월 17일 aespa 《Black Mamba》" },
        { label: "MBTI", value: "ISFP" },
        { label: "별명", value: "김윈터, 말티쥬" },
        { label: "관련 링크", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[대한민국]]의 가수. [[SM엔터테인먼트]] 소속 4인조 걸그룹 [[aespa]]의 멤버이다.`,
      preDebut: `* 댄스 페스티벌 캐스팅으로 [[SM엔터테인먼트]]에 입사했다.`,
      postDebut: `* 2020년 [[aespa]]로 데뷔해 청량한 고음 보컬로 사랑받고 있다.`,
      positionSkill: `* 단단한 고음 처리와 정석적인 춤선을 갖춘 멤버이다.`,
      activities: `|| '''구분''' || '''시기''' || '''활동 내용''' ||\n|| OST 참여 || 2022 ~ 현재 || 다수의 드라마 OST 참여 ||`,
      trivia: `* [[카리나]]와의 '지민정' 조합으로 인기가 높다.`
    });
    addDoc("윈터", winterContent, { stars: 1510, updatedAt: nowStr(-19) });

    const hanniContent = buildIdolDocContent({
      name: "하니",
      subName: "HANNI · Hanni Pham",
      engName: "HANNI",
      groupLabel: "NewJeans",
      accent: "#3b82f6",
      navTitle: "NewJeans",
      navSubtitle: "5인조 걸그룹",
      members: ["민지", "하니", "다니엘", "해린", "혜인"],
      categories: ["대한민국의 여자 아이돌", "대한민국의 여가수", "NewJeans", "2004년 출생", "2022년 데뷔"],
      rows: [
        { label: "본명", value: "하니 팜 (Hanni Pham)" },
        { label: "출생", value: "2004년 10월 6일\n호주 빅토리아 주 멜버른" },
        { label: "국적", value: "호주 · 베트남" },
        { label: "신체", value: "161.7cm | O형" },
        { label: "가족", value: "부모님, 여동생" },
        { label: "학력", value: "Our Lady of Mercy College (졸업)" },
        { label: "소속사", value: "[[어도어]]" },
        { label: "소속 그룹", value: "[[NewJeans]]" },
        { label: "포지션", value: "보컬, 댄스" },
        { label: "데뷔", value: "2022년 7월 22일 NewJeans 《Attention》" },
        { label: "MBTI", value: "INFP" },
        { label: "별명", value: "팜하니, 빵사즈" },
        { label: "관련 링크", value: "[[https://instagram.com|Instagram]] · [[https://youtube.com|YouTube]]" }
      ],
      overview: `[[NewJeans]]의 멤버로 활동한 가수이다.`,
      preDebut: `* 글로벌 오디션을 거쳐 연습생 생활을 시작했다.`,
      postDebut: `* 2022년 [[NewJeans]]로 데뷔해 부드러운 음색으로 주목받았다.`,
      positionSkill: `* 포근한 음색과 리듬감 있는 퍼포먼스를 보여준다.`,
      activities: `|| '''구분''' || '''시기''' || '''활동 내용''' ||\n|| 작사 참여 || 2022 ~ 2023 || 〈Hype Boy〉, 〈OMG〉 작사 ||`,
      trivia: `* 다국어 소통 능력이 뛰어나다.`
    });
    addDoc("하니", hanniContent, { stars: 1490, updatedAt: nowStr(-21) });

    addDoc("여자 아이돌", `[[분류:대한민국의 걸그룹]][[분류:대한민국의 여자 아이돌]]
== 개요 ==
바다위키에 등재된 '''여자 아이돌 팀(걸그룹)'''과 개인 멤버 문서 모아보기입니다. 카드를 클릭하면 해당 문서로 이동하며, 상단의 '''✨ 새 아이돌 팀 만들기''' 또는 '''편집''' 버튼으로 직접 새 팀을 만들 수 있습니다.
{{{#!idol_directory}}}

== 아이돌 팀 공통 문서 구성 기준 ==
걸그룹 문서들에서 공통적으로 포함되는 핵심 항목만 유지하고 있습니다.
* '''공통 분류''': 대한민국의 걸그룹 · N인조 걸그룹 · 데뷔 연도 · 소속사 소속
* '''공통 팀 인포박스''': 데뷔일, 소속사, 리더, 멤버, 팬덤, 구호, 장르, 관련 링크
* '''공통 팀 목차''': 1. 개요 → 2. 멤버(표) → 3. 활동(데뷔 전/데뷔 이후) → 4. 음반(표) → 5. 특징 및 컨셉 → 6. 여담 → 7. 둘러보기`, {
      stars: 520,
      updatedAt: nowStr(-5),
      summary: "아이돌 팀 중심 디렉터리 및 공통 양식 안내"
    });

    addDoc("아이돌 팀", "#redirect [[여자 아이돌]]", { stars: 14, updatedAt: nowStr(-25) });
    addDoc("대한민국의 여자 아이돌", "#redirect [[여자 아이돌]]", { stars: 10, updatedAt: nowStr(-30) });
    addDoc("걸그룹", "#redirect [[여자 아이돌]]", { stars: 8, updatedAt: nowStr(-32) });

    addDoc("IZ*ONE", `[[분류:대한민국의 걸그룹]]\n== 개요 ==\n2018년부터 2021년까지 활동한 한일 합작 프로젝트 걸그룹. [[장원영]], [[안유진]], [[김채원]] 등이 소속되어 활동했다.`, {
      stars: 530,
      updatedAt: nowStr(-36)
    });
    addDoc("스타쉽엔터테인먼트", `[[분류:대한민국의 연예 기획사]]\n== 개요 ==\n[[IVE]] 등이 소속된 대한민국의 연예 기획사.`, { stars: 210, updatedAt: nowStr(-40) });
    addDoc("SM엔터테인먼트", `[[분류:대한민국의 연예 기획사]]\n== 개요 ==\n[[aespa]] 등이 소속된 대한민국의 종합 엔터테인먼트 기업.`, { stars: 330, updatedAt: nowStr(-42) });
    addDoc("쏘스뮤직", `[[분류:대한민국의 연예 기획사]]\n== 개요 ==\n[[LE SSERAFIM]]이 소속된 하이브 산하 레이블.`, { stars: 190, updatedAt: nowStr(-44) });
    addDoc("어도어", `[[분류:대한민국의 연예 기획사]]\n== 개요 ==\n[[NewJeans]]가 소속된 레이블.`, { stars: 175, updatedAt: nowStr(-46) });

    addDoc("바다위키:대문", "{{{#!mainpage}}}", {
      acl: "protected",
      stars: 20412,
      author: "admin",
      updatedAt: nowStr(-50),
      summary: "대문 안내 갱신"
    });
    addDoc("바다위키:기본방침", "[[분류:바다위키/규정]]\n== 개요 ==\n바다위키의 문서 관리 방침과 토론 관리 방침을 안내하는 문서입니다.", {
      acl: "protected",
      stars: 310,
      updatedAt: nowStr(-60)
    });
    addDoc("바다위키:도움말", "[[분류:바다위키/도움말]]\n== 기초 문법 및 전체 편집 안내 ==\n* 사이트 첫 화면에는 '''Firebase Realtime Database'''에 저장된 문서 중 가장 최근에 수정된 문서가 자동으로 표시됩니다.\n* 상단의 '''편집''' 버튼을 누르면 홈페이지 전체 요소를 클릭하여 직접 수정할 수 있습니다.\n* '''✨ 새 아이돌 팀 만들기''' 기능으로 새로운 걸그룹 팀 페이지를 바로 생성할 수 있습니다.\n* 수정한 문서와 이미지, 토론 내용은 '''Firebase Realtime Database'''에 실시간 저장되며, 편집/저장 시 관리자 인증이 필요합니다.", {
      stars: 420,
      updatedAt: nowStr(-65)
    });
    addDoc("바다위키:게시판", "[[분류:바다위키]]\n== 게시판 안내 ==\n1. 공지사항\n2. 편집 요청 및 문의\n3. 문서 등재 문의", {
      stars: 85,
      updatedAt: nowStr(-70)
    });

    discussions["IVE"] = [
      {
        id: "d_ive_1",
        topic: "아이돌 팀 공통 분류 및 음반 표 양식 통일 제안",
        kind: "normal",
        status: "open",
        createdAt: nowStr(-35),
        updatedAt: nowStr(-6),
        comments: [
          { num: 1, author: "dive_wiki", body: "걸그룹 팀 문서 간 통일성을 위해 공통 분류(대한민국의 걸그룹, N인조 걸그룹, 데뷔 연도, 소속사 소속) 위주로 정리했습니다.", createdAt: nowStr(-35) },
          { num: 2, author: "bada_editor", body: "멤버 표와 음반 표도 동일한 열 구성으로 맞추어 두었습니다.", createdAt: nowStr(-6) }
        ]
      }
    ];
    discussions["aespa"] = [
      {
        id: "d_aespa_1",
        topic: "정규 1집 Armageddon 음반 정보 업데이트 요청",
        kind: "edit_request",
        status: "open",
        createdAt: nowStr(-22),
        updatedAt: nowStr(-10),
        comments: [
          { num: 1, author: "sm_archiver", body: "음반 목록 표에 정규 1집 더블 타이틀곡(Supernova / Armageddon)을 반영했습니다.", createdAt: nowStr(-22) }
        ]
      }
    ];

    return {
      siteName: "바다위키",
      trendingTitle: "실시간 검색어",
      recentTitle: "최근 변경",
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
    applyColorMarkup,
    svgIdolPortrait,
    renderIdolNav,
    renderIdolInfobox,
    renderCustomBlock,
    createIdolTeamTemplate,
    createIdolTemplate,
    createInitialState
  };
})();
