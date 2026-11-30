(function () {
  "use strict";

  const STORAGE_KEY = "badawiki_espejo_store_v1";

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

  function svgPosterArt(variant) {
    if (variant === "netflix-kr" || variant === "netflix-en") {
      const isEn = variant === "netflix-en";
      return `<svg viewBox="0 0 320 400" width="100%" style="display:block;background:#9c9689;">
        <defs><linearGradient id="sky${variant}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#b9b2a4"/><stop offset="100%" stop-color="#6e6659"/></linearGradient></defs>
        <rect width="320" height="400" fill="url(#sky${variant})"/>
        <path d="M0 70 L200 10 L320 40 L320 90 L0 110 Z" fill="#4f4a42" opacity="0.7"/>
        <rect x="14" y="10" width="76" height="36" fill="#222a33" stroke="#d5cfc2"/>
        <text x="52" y="34" fill="#e6e0d2" font-size="14" font-weight="bold" text-anchor="middle">KEIJO</text>
        <circle cx="132" cy="148" r="22" fill="#e9cfc2"/>
        <path d="M100 180 Q132 166 164 180 L178 395 L88 395 Z" fill="#8b3419"/>
        <circle cx="238" cy="142" r="22" fill="#dec2b3"/>
        <path d="M204 176 Q238 164 268 178 L272 395 L198 395 Z" fill="#2c3038"/>
        <text x="160" y="275" fill="#ffffff" font-family="Georgia,serif" font-size="${isEn ? 28 : 34}" font-weight="700" text-anchor="middle" style="text-shadow:0 2px 8px #000">${isEn ? "100 Days" : "100일의"}</text>
        <text x="160" y="318" fill="#ffffff" font-family="Georgia,serif" font-size="${isEn ? 26 : 36}" font-weight="700" text-anchor="middle" style="text-shadow:0 2px 8px #000">${isEn ? "of Deception" : "거짓말"}</text>
        <text x="160" y="372" fill="#e50914" font-size="14" font-weight="800" text-anchor="middle">${isEn ? "ONLY ON NETFLIX | OCTOBER 10" : "넷플릭스에서 10월 10일 공개"}</text>
      </svg>`;
    }
    return `<svg viewBox="0 0 400 500" width="100%" style="display:block;background:#8c877c;">
      <defs>
        <linearGradient id="stationSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#c9c2b2"/>
          <stop offset="55%" stop-color="#8b8272"/>
          <stop offset="100%" stop-color="#3c3730"/>
        </linearGradient>
      </defs>
      <rect width="400" height="500" fill="url(#stationSky)"/>
      <path d="M0 80 L250 15 L400 45 L400 110 L0 135 Z" fill="#46433e" opacity="0.72"/>
      <rect x="18" y="38" width="95" height="66" fill="#202a36" stroke="#b9b09c" stroke-width="2"/>
      <text x="65" y="68" fill="#ede7d9" font-size="22" font-weight="700" text-anchor="middle">城京</text>
      <text x="65" y="92" fill="#ede7d9" font-size="15" font-weight="700" text-anchor="middle">KEIJO</text>
      <text x="310" y="130" fill="#2f2a24" font-family="Georgia,serif" font-size="38" font-weight="700" text-anchor="middle">100일의</text>
      <text x="315" y="176" fill="#2f2a24" font-family="Georgia,serif" font-size="40" font-weight="700" text-anchor="middle">거짓말</text>
      <circle cx="176" cy="240" r="24" fill="#efd4c6"/>
      <ellipse cx="176" cy="222" rx="23" ry="11" fill="#222"/>
      <path d="M140 270 Q176 256 212 272 L228 485 L125 485 Z" fill="#9c3c1e"/>
      <circle cx="295" cy="228" r="24" fill="#e2c5b6"/>
      <path d="M258 262 Q295 248 332 266 L336 485 L254 485 Z" fill="#2d323b"/>
      <text x="200" y="348" fill="#f5efe2" font-size="13" letter-spacing="2" text-anchor="middle" style="text-shadow:0 1px 4px #000">1932년 경성, 가장 위험한 거짓말이 시작된다</text>
      <text x="388" y="485" fill="#f5efe2" font-size="11.5" font-weight="700" text-anchor="end">10/10 [토] 첫 방송 | [토일] 밤 9:10 tvN</text>
    </svg>`;
  }

  function renderMainPageBlock() {
    return `
      <div class="mp-intro">
        <h2>여러분이 가꾸어 나가는 <span class="mp-brand-txt">지식의 바다</span></h2>
        <div><span class="mp-brand-txt">바다위키</span>에 오신 것을 환영합니다!</div>
        <div style="margin-top:8px;">바다위키는 누구나 기여할 수 있는 위키입니다.<br>검증되지 않았거나 편향된 내용이 있을 수 있습니다.</div>
      </div>

      <div class="mp-guide-box">
        <div class="mp-guide-row">
          <div class="mp-guide-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm1 16h-2v-2h2zm2.07-7.75l-.9.92A3.4 3.4 0 0 0 13 14h-2v-.5a4 4 0 0 1 1.17-2.83l1.24-1.26A2 2 0 0 0 12 6a2 2 0 0 0-2 2H8a4 4 0 0 1 8 0 3.18 3.18 0 0 1-.93 2.25z"/></svg></div>
          <div class="mp-guide-content">
            <div class="mp-guide-title">바다위키에 처음 오셨나요?</div>
            먼저 <a data-nav="바다위키:기본방침">바다위키의 규정</a>과 <a data-nav="바다위키:도움말">CCL 위반 등 자주 하는 실수</a>, <a data-nav="바다위키:도움말">도움말</a>을 확인해 보세요.
          </div>
        </div>
        <div class="mp-guide-row">
          <div class="mp-guide-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"/></svg></div>
          <div class="mp-guide-content">
            <div class="mp-guide-title">바다위키 게시판</div>
            <a class="ext-link" data-nav="바다위키:게시판">공지</a> · <a class="ext-link" data-nav="바다위키:게시판">그루터기</a> · <a class="ext-link" data-nav="바다위키:게시판">편집 요청</a> · <a class="ext-link" data-nav="바다위키:게시판">신고</a> · <a class="ext-link" data-nav="바다위키:게시판">문의</a> · <a class="ext-link" data-nav="바다위키:게시판">토론 문의</a> · <a class="ext-link" data-nav="바다위키:게시판">다중 계정 검사</a> · <a class="ext-link" data-nav="바다위키:게시판">제재 소명</a> · <a class="ext-link" data-nav="바다위키:게시판">개발 문의</a>
          </div>
        </div>
        <div class="mp-guide-row">
          <div class="mp-guide-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 3l6.5 6.5-2.1 2.1-6.5-6.5zm-3.2 3.2l6.5 6.5-1.4 1.4-6.5-6.5zM3 19h10v2H3zm4.8-7.4l1.4 1.4-4.2 4.2-1.4-1.4z"/></svg></div>
          <div class="mp-guide-content">
            <div class="mp-guide-title">권리침해 문의</div>
            권리자의 임시조치 및 저작권 침해 관련 방법이 <a data-nav="바다위키:도움말">권리침해 도움말</a>에 설명되어 있습니다.
          </div>
        </div>
        <div class="mp-guide-row">
          <div class="mp-guide-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M6 21h12M4 7h16M7 7l-3 6h6l-3-6zM17 7l-3 6h6l-3-6z"/></svg></div>
          <div class="mp-guide-content">
            <div class="mp-guide-title">중재 제도</div>
            토론 중재 요청을 받고 있습니다. <a class="ext-link" data-nav="바다위키:게시판">게시판</a>에서 요청하실 수 있습니다.
          </div>
        </div>
        <div class="mp-guide-row">
          <div class="mp-guide-icon"><svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5zm-1.1 13.5L7.4 12l1.4-1.4 2.1 2.1 4.3-4.3 1.4 1.4z"/></svg></div>
          <div class="mp-guide-content">
            <div class="mp-guide-title">운영진 지원</div>
            바다위키에서 <a data-nav="바다위키:기본방침">운영진</a>을 상시 모집합니다. <a class="ext-link" data-nav="바다위키:게시판">이곳</a>에서 지원하실 수 있습니다.
            <div class="fold-block" style="border:0;margin:4px 0 0;">
              <div class="fold-trigger" style="justify-content:flex-start;padding:2px 0;" data-fold-target="fold-admin-apply">[ 지원 전 참고 사항 펼치기 · 접기 ]</div>
              <div class="fold-content" id="fold-admin-apply">최근 3개월 이상 정상적인 편집·토론 참여 이력이 있는 로그인 사용자를 대상으로 지원이 가능합니다.</div>
            </div>
          </div>
        </div>
      </div>

      <div class="mp-project-box">
        <div class="mp-project-head">바다위키 프로젝트</div>
        <div class="mp-project-body">
          <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="var(--brand)" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><circle cx="8" cy="9" r="1.5"/><circle cx="16" cy="9" r="1.5"/><circle cx="12" cy="15.5" r="1.5"/><path d="M9.3 10L11.2 14.2M14.7 10L12.8 14.2"/></svg>
          <div>프로젝트에 참여해서 관련 문서에 기여의 손길을 보내주세요!<br><span style="color:var(--text-muted)">최근 개설된 프로젝트: 한국 드라마 정리 프로젝트, 다크모드 가독성 개선</span></div>
        </div>
        <div class="mp-project-foot"><a href="#/Special:categories" data-special="categories">프로젝트 · 분류 목록</a></div>
      </div>

      <div class="mp-directory-box">
        <div class="mp-dir-sec-head">바다위키의 규정</div>
        <div class="mp-dir-row"><span class="mp-dir-badge">기본방침</span> <a data-nav="바다위키:기본방침">문서 관리 방침</a> · <a data-nav="바다위키:기본방침">토론 관리 방침</a> · <a data-nav="바다위키:기본방침">이용자 관리 방침</a> · <a data-nav="바다위키:기본방침">운영 관리 방침</a></div>
        <div class="mp-dir-row"><span class="mp-dir-badge">편집지침</span> <a data-nav="바다위키:기본방침">일반 문서</a> · <a data-nav="바다위키:기본방침">특수 문서</a> · <a data-nav="바다위키:기본방침">특정 분야</a> (인문사회 · 과학기술 · 문화예술) · 등재 기준 · 표제어</div>
        <div class="mp-dir-row"><span class="mp-dir-badge">편집합의</span> <a data-nav="바다위키:기본방침">일반 문서</a> · <a data-nav="바다위키:기본방침">특수 문서</a> · <a data-nav="바다위키:기본방침">특정 분야</a> · 등재 기준</div>
        <div class="mp-dir-row"><span class="mp-dir-badge">프로젝트</span> <a data-nav="바다위키:기본방침">프로젝트 지침</a></div>

        <div class="mp-dir-sec-head">바다위키의 도움말</div>
        <div class="mp-dir-row"><span class="mp-dir-badge">FAQ</span> <a data-nav="바다위키:도움말">바다위키</a> · 계정 · 문서 열람 · 편집 및 역사 페이지 · 이미지 업로드 · 문서 이동 · 기타 문의</div>
        <div class="mp-dir-row"><span class="mp-dir-badge">도움말</span> <a data-nav="바다위키:도움말">규정</a> · <a data-nav="바다위키:도움말">기능</a> · <a data-nav="바다위키:도움말">편집</a> · <a data-nav="바다위키:도움말">문법</a> (심화 · 수식 · CSS · 개발) · 토론 · 설정 · 소명 · 권리침해 · 자주 하는 실수</div>

        <div class="mp-dir-sec-head">바다위키의 운영</div>
        <div class="mp-dir-row"><span class="mp-dir-badge">운영진</span> 관리자 · 중재자 · 역대 운영진 · 운영진 지원 · 운영 도움말 · 운영위원회 · 운영회의</div>
        <div class="mp-dir-row"><span class="mp-dir-badge">기타</span> 접근 제한 · 봇 리스트 · 투명성 보고서 · 소급 적용 규정 일람 · 공지 목록 · 규정 개정 토론 시행규칙</div>

        <div class="mp-dir-sec-head">바다위키의 기능</div>
        <div class="mp-dir-row"><span class="mp-dir-badge">메타 문서</span> <a data-special="categories">분류</a> · 프로젝트 · <a data-nav="틀:tvN 토일 드라마">틀</a> · 보존문서 · <a data-special="needed">작성이 필요한 문서</a></div>
        <div class="mp-dir-row"><span class="mp-dir-badge">기능</span> 계정 · <a data-nav="바다위키:게시판">게시판</a> · <a data-nav="고립된 연습 문서">연습장</a> · <a data-special="license">통계 및 라이선스</a></div>
      </div>

      <div class="mp-notice-box">
        <h3 class="mp-notice-title">주요 운영 알림</h3>
        <ul class="mp-notice-list">
          <li>2026년 제1회 (비상) 비정기 운영회의의 합의안에 의해 <a data-nav="바다위키:기본방침">바다위키:v5 엔진 업데이트 의견 수렴</a> 문서가 생성되었습니다.</li>
          <li><a data-nav="바다위키:기본방침">바다위키:편집지침/특정 분야/문화예술</a>에서 인터넷 유명인의 비판, 논란, 사건 사고 서술 규정이 개정되었습니다. <a class="ext-link" data-nav="바다위키:대문" data-view="history">변경 내용 보기</a></li>
          <li><a data-nav="바다위키:기본방침">바다위키:기본방침/토론 관리 방침</a>에서 2.5.1. 이의 제기 중 중재 요청의 이의 효력 부정 규정이 신설되었습니다.</li>
        </ul>
      </div>

      <div class="mp-notice-box">
        <h3 class="mp-notice-title">최근 운영 토론</h3>
        <ul class="mp-notice-list">
          <li><a data-nav="바다위키:기본방침">바다위키:기본방침/토론 관리 방침</a>에서 알림 기능을 활용한 호출 방법 추가에 관한 <a class="ext-link" data-nav="100일의 거짓말" data-view="discuss">토론</a>이 진행 중입니다.</li>
          <li><a data-nav="바다위키:기본방침">바다위키:편집합의/등재 기준</a>에서 제도권 언론 보도 횟수 산정 기준 보완에 관한 <a class="ext-link" data-nav="바다위키:대문" data-view="discuss">토론</a>이 진행 중입니다.</li>
        </ul>
      </div>
    `;
  }

  function renderDramaTopNav() {
    return `
      <div class="wiki-navbox">
        <div class="wiki-navbox-head"><span style="color:#d60f19;font-style:italic;font-weight:900;">tvN</span> 토일 드라마</div>
        <div class="wiki-navbox-toggle" data-fold-target="tvn-navbox-list">[ 펼치기 · 접기 ]</div>
        <div class="wiki-navbox-body" id="tvn-navbox-list">
          <a data-nav="tvN 토일 드라마">tvN 토일 드라마 전체 목록</a> · 〈포핸즈〉 → <strong><a data-nav="100일의 거짓말">100일의 거짓말</a></strong> (2026) → 후속작 예정
        </div>
      </div>
      <div class="drama-subbar">
        <div class="drama-subbar-logo">100일의 거짓말</div>
        <div class="drama-subbar-links">
          <a href="#sec-등장인물">[ 등장인물 ]</a>
          <a href="#sec-방영-목록-및-시청률">[ 방영 목록 ]</a>
          <a href="#sec-개요">[ OST ]</a>
          <a data-nav="tvN 토일 드라마">[ 관련 문서 ]</a>
        </div>
      </div>
    `;
  }

  function renderDramaInfobox() {
    return `
      <aside class="infobox">
        <div class="infobox-header">
          <div style="font-size:12px;">tvN 20주년 특별기획</div>
          <div style="font-size:16px;font-weight:800;">100일의 거짓말 <span style="font-weight:500;">(2026)</span></div>
          <div style="font-size:12px;">100 Days of Deception</div>
        </div>
        <div class="infobox-poster">${svgPosterArt("main")}</div>
        <table class="infobox-table">
          <tr><th>언어별 제목</th><td><div class="fold-trigger" style="padding:2px;" data-fold-target="lang-titles">[ 펼치기 · 접기 ]</div><div class="fold-content" id="lang-titles">영어: 100 Days of Deception<br>일본어: 100日の嘘</div></td></tr>
          <tr><th>장르</th><td><a data-nav="100일의 거짓말">시대극</a>, 첩보, 액션, 로맨스</td></tr>
          <tr><th>방송 시간</th><td>토 · 일 / 오후 09:10 ~</td></tr>
          <tr><th>방송 기간</th><td>2026년 10월 10일 ~ 2026년 11월 29일</td></tr>
          <tr><th>방송 횟수</th><td>16부작 + 스페셜 1부작<sup class="footnote-ref" data-fn="스페셜 회차는 종영 직후 비하인드 특집으로 편성되었다.">[SP]</sup></td></tr>
          <tr><th>기획</th><td><a data-nav="tvN 토일 드라마">스튜디오드래곤</a> by CJ ENM</td></tr>
          <tr><th>제작사</th><td>스튜디오드래곤, 낭만크루</td></tr>
          <tr><th>채널</th><td><a data-nav="tvN 토일 드라마">tvN</a></td></tr>
          <tr><th>추가 채널</th><td>tvN DRAMA, tvN STORY, DRAMAcube, Dramax</td></tr>
          <tr><th rowspan="3">제작진</th><td><table class="infobox-table" style="margin:-6px -8px;width:calc(100% + 16px);"><tr><th class="infobox-subth">연출</th><td>유인식, 김윤진</td></tr><tr><th class="infobox-subth">극본</th><td>류보리</td></tr></table></td></tr>
          <tr><td style="padding:3px;"><div class="fold-trigger" style="padding:2px;" data-fold-target="staff-more">[ 펼치기 · 접기 ]</div><div class="fold-content" id="staff-more">책임프로듀서: 김지연 / 음악: 남혜승</div></td></tr>
          <tr><td style="display:none"></td></tr>
          <tr><th>출연</th><td>김유정, 박진영, 김현주, 이무생, 진선규 外</td></tr>
          <tr><th>촬영 기간</th><td>2026년 3월 9일 ~ 2026년 9월 21일</td></tr>
          <tr><th>스트리밍</th><td>🇰🇷 : <span class="pill-tving">TVING</span> | <span class="pill-netflix">NETFLIX</span><br>🌐 : <span class="pill-netflix">NETFLIX</span></td></tr>
          <tr class="grade-row"><th>시청 등급</th><td>🇰🇷 <strong>15</strong> 15세 이상 시청가 <span style="font-weight:400;font-size:11.5px;">(주제, 언어, 모방위험, 폭력성)</span></td></tr>
          <tr><th>관련 사이트</th><td>
            <span class="pill-badge">🏠 공식홈</span>
            <span class="pill-badge pill-yt">▶ tvN DRAMA</span>
            <span class="pill-badge pill-yt">▶ 디글 :Diggle</span>
            <span class="pill-badge pill-yt">▶ Netflix K-Content</span>
          </td></tr>
        </table>
      </aside>
    `;
  }

  function renderVideoCard(title, headline, subDesc, bg1, bg2) {
    return `
      <div class="video-thumb" data-video-title="${escapeHtml(title)}" style="background:linear-gradient(135deg, ${bg1}, ${bg2});">
        <div class="video-thumb-top">
          <span style="background:#e50914;color:#fff;padding:1px 5px;border-radius:999px;font-size:10px;font-weight:800;">tvN</span>
          <span>${escapeHtml(title)}</span>
        </div>
        <div class="yt-play-btn">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg>
        </div>
        <div class="video-thumb-bottom">${escapeHtml(headline)}</div>
      </div>
      <div class="media-caption-bar">▲ ${escapeHtml(title)}</div>
      ${subDesc ? `<div class="media-desc-box"><strong>1932년 경성, 가장 위험한 거짓말이 시작된다</strong><div style="margin-top:4px;color:var(--text-muted);">${escapeHtml(subDesc)}</div></div>` : ""}
    `;
  }

  function renderCustomBlock(token) {
    switch (token) {
      case "mainpage": return renderMainPageBlock();
      case "drama_top_nav": return renderDramaTopNav();
      case "drama_infobox": return "";
      case "video_special_id":
        return `<div class="media-card-single">${renderVideoCard("스페셜 ID", "[스페셜 ID] 1932년 경성, 가장 위험한 거짓말이 시작된다", "밀정이 된 경성 최고의 소매치기와 조선총독부의 엘리트 통역관이 적의 심장부에서 마주하며 벌어지는 100일간의 첩보 로맨스", "#3c4a54", "#1b1d21")}</div>`;
      case "teaser_grid":
        return `<div class="media-grid-2">
          <div class="media-grid-cell">${renderVideoCard("D-100 티저", "100일의 거짓말 D-100 티저", "", "#2c221e", "#121316")}</div>
          <div class="media-grid-cell">${renderVideoCard("잠입 티저", "꿈을 위한 위험한 거짓말 · 총독부 잠입이 시작된다", "", "#222b33", "#121316")}</div>
          <div class="media-grid-cell">${renderVideoCard("거짓말 티저", "“좋아해요” 진심일까, 또 다른 거짓말일까", "", "#1d2d28", "#101214")}</div>
          <div class="media-grid-cell">${renderVideoCard("캐릭터 티저", "1932년 경성, 거짓말 속 얽혀가는 다섯 사람", "", "#3a3026", "#161412")}</div>
          <div class="media-grid-cell">${renderVideoCard("하이라이트", "거짓말과 진심이 뒤엉킨 1932년 경성의 이야기", "", "#362523", "#141214")}</div>
          <div class="media-grid-cell">${renderVideoCard("종합 예고", "거짓말로 시작된 인연, 걷잡을 수 없이 얽혀가는 운명", "", "#252f2b", "#111315")}</div>
        </div>`;
      case "poster_grid":
        return `<div class="media-grid-2">
          <div class="media-grid-cell">${svgPosterArt("main")}<div class="media-caption-bar">▲ 잠입 포스터</div></div>
          <div class="media-grid-cell">${svgPosterArt("netflix-kr")}<div class="media-caption-bar">▲ 거짓말 포스터</div></div>
        </div>`;
      case "netflix_poster_grid":
        return `<div class="media-grid-2">
          <div class="media-grid-cell">${svgPosterArt("netflix-kr")}</div>
          <div class="media-grid-cell">${svgPosterArt("netflix-en")}</div>
        </div>
        <div class="media-caption-bar" style="margin-top:-16px;margin-bottom:16px;border:1px solid var(--border-main);">▲ 경성역 포스터</div>`;
      case "intent_card":
        return `<div class="media-card-single" style="max-width:440px;">
          ${svgPosterArt("main")}
          <div style="padding:14px 16px;font-size:13.5px;line-height:1.7;">
            충남 예산에 있는 충의사(윤봉길 의사의 사당)의 맞은편에는<br>윤봉길 의사의 생가가 있다.<br><br>
            어릴 적 그곳에서 멀지 않은 곳에 살았던 까닭에<br>
            봄이 되는 계절이 돌아오면 우리 가족은<br>
            생가 마당에서 흐드러지는 모란꽃을 보며 봄을 느꼈다.<br>
            봄나들이의 마무리는 충의사
          </div>
        </div>`;
      default:
        return "";
    }
  }

  function createInitialState() {
    const docs = {};
    const discussions = {};
    const trending = [
      { keyword: "주일석", count: 198 },
      { keyword: "스즈키 세이야", count: 184 },
      { keyword: "김규하", count: 170 },
      { keyword: "권대원", count: 159 },
      { keyword: "치지직컵", count: 147 },
      { keyword: "꿈꾸던 어른이 되었나요?", count: 132 },
      { keyword: "100일의 거짓말", count: 128 },
      { keyword: "이진우", count: 114 },
      { keyword: "노시환", count: 109 },
      { keyword: "감컴퍼니", count: 96 }
    ];

    function addDoc(title, content, opts = {}) {
      const id = title;
      const rev1Content = opts.prevContent || content;
      const rev2Content = content;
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
          createdAt: opts.prevTime || nowStr(-120)
        });
        revs.push({
          rev: 2,
          content: rev2Content,
          byteLength: byteLen(rev2Content),
          byteDiff: byteLen(rev2Content) - byteLen(rev1Content),
          summary: opts.summary || "내용 보강 및 각주 정리",
          author: opts.author || "121.134.82.19",
          actionType: "edit",
          createdAt: opts.updatedAt || nowStr(-3)
        });
      } else {
        revs.push({
          rev: 1,
          content: rev2Content,
          byteLength: byteLen(rev2Content),
          byteDiff: byteLen(rev2Content),
          summary: opts.summary || "문서 생성",
          author: opts.author || "admin",
          actionType: "create",
          createdAt: opts.updatedAt || nowStr(-5)
        });
      }
      docs[id] = {
        title,
        acl: opts.acl || "all",
        stars: opts.stars || 0,
        starredByUser: false,
        updatedAt: revs[revs.length - 1].createdAt,
        revisions: revs
      };
    }

    addDoc("바다위키:대문", "{{{#!mainpage}}}", {
      acl: "protected",
      stars: 20412,
      author: "admin",
      updatedAt: "2026-10-10 00:16:05",
      summary: "운영 알림 및 대문 링크 갱신"
    });

    const dramaPrev = `[[분류:100일의 거짓말]][[분류:2026년 드라마]][[분류:tvN 토일 드라마]]
== 개요 ==
2026년 10월 10일부터 방영 예정인 [[tvN 토일 드라마]].
1932년 경성을 배경으로 한 첩보 로맨스 작품이다.`;

    const dramaContent = `[[분류:100일의 거짓말]][[분류:2026년 드라마]][[분류:tvN 토일 드라마]][[분류:스튜디오드래곤/드라마]][[분류:넷플릭스 동시 방영 드라마]][[분류:일제강점기/창작물]][[분류:독립운동/드라마]]
{{{#!drama_top_nav}}}
{{{#!drama_infobox}}}
== 개요 ==
{{{#!video_special_id}}}
[[2026년]] [[10월 10일]]부터 [[11월 29일]]까지 〈포핸즈〉의 후속으로 방영된 [[tvN 토일 드라마]]이자 tvN 20주년 특별기획 드라마.[* 16부작과 스페셜 1부작으로 편성되었다.]

== 공개 정보 ==
=== 예고편 ===
{{{#!teaser_grid}}}

=== 포스터 ===
{{{#!poster_grid}}}

==== 넷플릭스 ====
{{{#!netflix_poster_grid}}}

=== 메이킹 ===
{{{#!folding 100일의 거짓말 메이킹
* [[https://youtube.com|공식 메이킹 영상 재생목록]]
* 1932년 경성역 세트 비하인드 및 의상 코멘터리
}}}

=== 스틸컷 ===
{{{#!folding 100일의 거짓말 스틸컷
* [[https://instagram.com|공식 SNS 스틸컷]]
* [[https://tvn.cjenm.com|홈페이지 스틸컷]]
}}}

== 기획의도 ==
{{{#!intent_card}}}

== 줄거리 ==
밀정이 된 경성 최고의 소매치기와 조선총독부 엘리트 통역관이 적의 심장부에서 마주하며 벌어지는 100일간의 첩보 로맨스.[* 1932년 경성이라는 시대적 긴장감 속에서 인물 간의 신뢰와 거짓을 교차 배치한다.]

== 등장인물 ==
* '''이윤''' (김유정): 미국행을 꿈꾸던 경성 최고의 소매치기 출신 밀정.
* '''태수''' (박진영): 조선총독부 엘리트 통역관.
* '''정난''' (김현주): 독립운동 조직의 핵심 조력자.
* '''김무성''' (이무생), '''한성호''' (진선규)

== 방영 목록 및 시청률 ==
|| '''회차''' || '''방영일''' || '''부제''' || '''닐슨 전국 시청률''' ||
|| 1화 || 2026.10.10 || 경성역의 두 그림자 || 6.4% ||
|| 2화 || 2026.10.11 || 백 일의 계약 || 7.1% ||
|| 16화 || 2026.11.29 || 마지막 거짓말 || 11.8% ||

== 평가 ==
=== 호평 ===
시대극 특유의 미장센과 배우들의 섬세한 감정선, 긴장감 있는 첩보 연출이 돋보였다는 평가가 많다.

=== 혹평 ===
중반부 서브 플롯의 전개 속도가 다소 느리다는 지적이 일부 존재했다.

== 둘러보기 ==
{{{#!folding 관련 틀 및 문서 보기
* [[tvN 토일 드라마]]
* [[틀:tvN 토일 드라마]]
* [[스튜디오드래곤]]
* [[노시환]] / [[주일석]]
}}}`;

    addDoc("100일의 거짓말", dramaContent, {
      prevContent: dramaPrev,
      stars: 47,
      author: "drama_wiki",
      updatedAt: nowStr(-1),
      summary: "인포박스, 예고편·포스터 그리드 및 방영 시청률 추가"
    });

    addDoc("노시환", "[[분류:대한민국의 야구 선수]][[분류:한화 이글스]]\n== 개요 ==\n[[한화 이글스]] 소속 내야수. 강타자로 활약하며 실시간 검색어에 자주 오르내린다.\n\n> 타석에서는 언제나 과감한 스윙을 추구한다.", {
      stars: 312,
      updatedAt: nowStr(-2),
      summary: "최근 경기 기록 업데이트"
    });
    addDoc("주일석", "[[분류:인물]]\n== 개요 ==\n화제의 키워드로 실시간 검색어 1위에 오른 인물 항목 샘플이다.", {
      stars: 18,
      updatedAt: nowStr(-3),
      summary: "기본 개요 작성"
    });
    addDoc("스즈키 세이야", "[[분류:일본의 야구 선수]]\n== 개요 ==\n메이저 리그 베이스볼 [[시카고 컵스]] 소속 외야수.", {
      stars: 64,
      updatedAt: nowStr(-4),
      summary: "시즌 기록 반영"
    });
    addDoc("치지직컵", "[[분류:e스포츠 대회]][[분류:치지직]]\n== 개요 ==\n인터넷 방송 플랫폼 [[치지직]]에서 주최하는 게임 이벤트 대회.", {
      stars: 95,
      updatedAt: nowStr(-6),
      summary: "참가 팀 목록 보완"
    });
    addDoc("바다위키:기본방침", "[[분류:바다위키/규정]]\n== 개요 ==\n바다위키의 [[문서 관리 방침]], [[토론 관리 방침]], 이용자 관리 방침을 총괄하는 최상위 규정 문서.", {
      acl: "protected",
      stars: 410,
      updatedAt: nowStr(-15),
      summary: "토론 합의 반영"
    });
    addDoc("바다위키:도움말", "[[분류:바다위키/도움말]]\n== 나무마크 기초 문법 ==\n* 굵게: '''텍스트'''\n* 기울임: ''텍스트''\n* 취소선: ~~텍스트~~\n* 밑줄: __텍스트__\n* 위첨자: ^^텍스트^^ / 아래첨자: ,,텍스트,,\n* 각주: [* 각주 내용] 또는 [*^이름 내용] / [*@이름]\n* 내부 링크: [[문서명]]\n* 접기: {{{#!folding 제목 내용}}}", {
      stars: 520,
      updatedAt: nowStr(-22),
      summary: "문법 예시 보강"
    });
    addDoc("바다위키:게시판", "[[분류:바다위키]]\n== 게시판 안내 ==\n1. 공지사항\n2. 편집 요청 및 문의\n3. 신고 및 제재 소명\n4. 개발 문의", {
      stars: 88,
      updatedAt: nowStr(-30)
    });
    addDoc("tvN 토일 드라마", "[[분류:tvN 드라마]]\n== 개요 ==\n매주 토요일과 일요일 밤 9시 10분에 방송되는 [[tvN]]의 주말 드라마 블록.\n\n== 주요 작품 ==\n* 〈포핸즈〉\n* [[100일의 거짓말]]", {
      stars: 120,
      updatedAt: nowStr(-10)
    });
    addDoc("틀:tvN 토일 드라마", "#redirect [[tvN 토일 드라마]]", {
      stars: 12,
      updatedAt: nowStr(-35),
      summary: "tvN 토일 드라마 문서로 연결"
    });
    addDoc("백일의 거짓말", "#redirect [[100일의 거짓말]]", {
      stars: 2,
      updatedAt: nowStr(-40),
      summary: "100일의 거짓말로 넘겨주기"
    });
    addDoc("고립된 연습 문서", "== 연습장 ==\n다른 문서에서 링크되지 않은 테스트용 문서입니다. [[분류:연습]]", {
      stars: 1,
      updatedAt: nowStr(-90)
    });
    addDoc("분류 없는 메모", "== 메모 ==\n아직 분류 태그가 지정되지 않은 짧은 문서.", {
      stars: 0,
      updatedAt: nowStr(-120)
    });

    discussions["100일의 거짓말"] = [
      {
        id: "d1",
        topic: "스페셜 회차 편성 표기 및 인포박스 각주 정리",
        kind: "normal",
        status: "open",
        createdAt: nowStr(-45),
        updatedAt: nowStr(-5),
        comments: [
          { num: 1, author: "drama_wiki", body: "16부작 + 스페셜 1부작 표기에 [SP] 각주를 붙이는 것이 깔끔할 것 같습니다.", createdAt: nowStr(-45) },
          { num: 2, author: "editor_ks", body: "동의합니다. 방영 횟수 행에 반영해 두었습니다.", createdAt: nowStr(-5) }
        ]
      },
      {
        id: "d2",
        topic: "OST 트랙 리스트 추가 요청",
        kind: "edit_request",
        status: "open",
        createdAt: nowStr(-20),
        updatedAt: nowStr(-12),
        comments: [
          { num: 1, author: "211.45.10.8", body: "Part 1~4 공식 발매 곡명을 문서에 반영 요청드립니다.", createdAt: nowStr(-20) }
        ]
      }
    ];

    discussions["바다위키:대문"] = [
      {
        id: "d3",
        topic: "v5(espejo) 스킨 대문 아이콘 배지 간격 조정 의견 수렴",
        kind: "normal",
        status: "closed",
        createdAt: nowStr(-400),
        updatedAt: nowStr(-200),
        comments: [
          { num: 1, author: "admin", body: "대문 5단 안내 표의 청록 아이콘 간격을 통일했습니다.", createdAt: nowStr(-400) }
        ]
      }
    ];

    return {
      docs,
      discussions,
      trending,
      user: { loggedIn: false, name: "121.134.82.19" },
      settings: { theme: "light", footnotePopup: true }
    };
  }

  window.BADAWIKI_DATA = {
    STORAGE_KEY,
    nowStr,
    escapeHtml,
    byteLen,
    renderDramaInfobox,
    renderCustomBlock,
    createInitialState
  };
})();
