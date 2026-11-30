(function () {
  "use strict";

  const STORAGE_KEY = "badawiki_espejo_store_v3";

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

  /* ---------------- Visual SVG Artworks & Logos ---------------- */
  function svgTokkiMark(size = 24) {
    return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="tokkiHolo" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#9db4eb"/>
          <stop offset="50%" stop-color="#e8dcc0"/>
          <stop offset="100%" stop-color="#e4a7d0"/>
        </linearGradient>
      </defs>
      <ellipse cx="22" cy="18" rx="6" ry="15" transform="rotate(-12 22 18)" fill="url(#tokkiHolo)"/>
      <ellipse cx="42" cy="18" rx="6" ry="15" transform="rotate(12 42 18)" fill="url(#tokkiHolo)"/>
      <ellipse cx="32" cy="40" rx="20" ry="16" fill="url(#tokkiHolo)"/>
      <circle cx="25" cy="38" r="2.4" fill="#0b0c10"/>
      <circle cx="39" cy="38" r="2.4" fill="#0b0c10"/>
      <path d="M29.5 44Q32 47.5 34.5 44" stroke="#0b0c10" stroke-width="2" stroke-linecap="round" fill="none"/>
    </svg>`;
  }

  function svgNewJeansWordmark(height = 28) {
    return `<svg height="${height}" viewBox="0 0 210 44" fill="none" aria-label="NewJeans">
      <defs>
        <linearGradient id="njHoloText" x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0%" stop-color="#9db4eb"/>
          <stop offset="30%" stop-color="#cfd8fa"/>
          <stop offset="55%" stop-color="#e8dcc0"/>
          <stop offset="80%" stop-color="#e4a7d0"/>
          <stop offset="100%" stop-color="#b6a3f0"/>
        </linearGradient>
      </defs>
      <text x="105" y="32" fill="url(#njHoloText)" font-family="'Arial Rounded MT Bold','Pretendard',sans-serif" font-size="30" font-weight="900" font-style="italic" text-anchor="middle" letter-spacing="-0.5">NewJeans</text>
    </svg>`;
  }

  function svgAlbumCover(bg1, bg2, title, sub) {
    return `<svg viewBox="0 0 80 80" width="54" height="54" style="display:block;margin:0 auto;border-radius:4px;">
      <defs><linearGradient id="alb_${escapeHtml(title.replace(/\W/g, ""))}" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
      <rect width="80" height="80" rx="6" fill="url(#alb_${escapeHtml(title.replace(/\W/g, ""))})"/>
      <circle cx="40" cy="30" r="11" fill="rgba(255,255,255,0.88)"/>
      <text x="40" y="57" fill="#ffffff" font-size="10" font-weight="800" text-anchor="middle">${escapeHtml(title)}</text>
      <text x="40" y="70" fill="rgba(255,255,255,0.85)" font-size="7.5" text-anchor="middle">${escapeHtml(sub)}</text>
    </svg>`;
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

  /* ---------------- NewJeans Custom Components ---------------- */
  const MEMBER_PROFILES = {
    minji: {
      stage: "민지", en: "MINJI", doc: "민지(NewJeans)", emoji: "🐻",
      color: "#3b82f6", grad: "#2563eb, #1e3a8a",
      real: "김민지 (Kim Min-ji)",
      birth: "2004년 5월 7일", birthplace: "강원도 춘천시",
      nat: "🇰🇷 대한민국", body: "169cm, A형", mbti: "ESTJ",
      edu: "만천초(전학) → 신사초(졸) → 신사중(졸) → 한림연예예술고(연예과/졸)",
      brand: "샤넬 코리아 (패션·뷰티·워치&주얼리 3부문 동시 앰버서더)",
      nick: "곰아지, 곰돌이, 백구, 밍디, 포챠코, 곰무원",
      note: "맏언니, 클래식한 비주얼과 안정적인 중저음 보컬"
    },
    hanni: {
      stage: "하니", en: "HANNI", doc: "하니(NewJeans)", emoji: "🐰",
      color: "#ec4899", grad: "#db2777, #831843",
      real: "Phạm Ngọc Hân / Han Ngoc Pham (Hanni Pham)",
      birth: "2004년 10월 6일", birthplace: "오스트레일리아 빅토리아주 멜버른",
      nat: "🇦🇺 호주 · 🇻🇳 베트남 (복수국적)", body: "162cm, O형, 240mm", mbti: "INFP",
      edu: "Sacred Heart Primary School(졸) → Our Lady of Mercy College(중퇴)",
      brand: "구찌(GUCCI) 글로벌 앰버서더 · UGG",
      nick: "팜하니, 빵하니, 뿅오리, 아기토끼, 팜토끼, 코코팜",
      note: "뛰어난 리듬감과 댄스·보컬, 〈Hype Boy〉·〈OMG〉 작사 참여"
    },
    haerin: {
      stage: "해린", en: "HAERIN", doc: "해린(NewJeans)", emoji: "🐱",
      color: "#10b981", grad: "#059669, #064e3b",
      real: "강해린 (姜諧潾, Gang Haerin)",
      birth: "2006년 5월 15일", birthplace: "서울특별시",
      nat: "🇰🇷 대한민국", body: "164.5cm, B형, 245mm", mbti: "ISTP",
      edu: "서울보라매초(전학) → 귀인초(졸) → 평촌중(중퇴) → 중·고졸 검정고시",
      brand: "디올(Dior) 글로벌 앰버서더 (주얼리·패션·뷰티)",
      nick: "아기고양이, 냥냥이, 강고양이, 케로로",
      note: "고양이상 비주얼, 정교한 풋워크와 섬세한 춤선"
    },
    hyein: {
      stage: "혜인", en: "HYEIN", doc: "혜인(NewJeans)", emoji: "🦌",
      color: "#8b5cf6", grad: "#7c3aed, #4c1d95",
      real: "이혜인 (李惠仁, Lee Hye-in)",
      birth: "2008년 4월 21일", birthplace: "인천광역시 미추홀구 문학동",
      nat: "🇰🇷 대한민국", body: "170cm, O형, 왼손잡이", mbti: "ISFP",
      edu: "서울문학초(졸) → 중졸 검정고시",
      brand: "루이비통(Louis Vuitton) 공식 글로벌 앰버서더",
      nick: "아기사슴, 막내온탑, 혠니, 햄스터",
      note: "막내, 키즈 모델·유쏘걸 출신, 감성적인 음색과 높은 피지컬"
    },
    danielle: {
      stage: "다니엘", en: "DANIELLE", doc: "다니엘(가수)", emoji: "🌻",
      color: "#f59e0b", grad: "#d97706, #78350f", former: true,
      real: "Danielle June Marsh / 모지혜 (牟智慧)",
      birth: "2005년 4월 11일", birthplace: "오스트레일리아 뉴사우스웨일스주 뉴캐슬",
      nat: "🇦🇺 호주 · 🇰🇷 대한민국 (복수국적)", body: "165cm, AB형", mbti: "ENFP",
      edu: "문산초(전학) → Valentine Public School",
      brand: "버버리(BURBERRY) · 셀린느(CELINE) 글로벌 앰버서더",
      nick: "모다니, 해바라기, 에리얼",
      note: "디즈니 《인어공주》 한국어 더빙 '에리얼' 역 · 2025.12.29 계약 해지 통보"
    }
  };

  function renderNewJeansNavbox() {
    return `
      <div class="nj-navbox">
        <div class="nj-navbox-head">
          ${svgTokkiMark(24)}
          <img src="assets/nwjns-logo.png" alt="nwjns" class="nj-logo-img" />
          <a data-nav="NewJeans" style="display:inline-flex;align-items:center;text-decoration:none;"><span class="nj-holo-text" style="font-size:15px;">NewJeans</span></a>
          <span style="font-weight:600;font-size:12px;color:#c9bed6;">· 뉴진스</span>
        </div>
        <div class="nj-navbox-toggle" data-fold-target="nj-navbox-list">[ 펼치기 · 접기 ]</div>
        <div class="nj-navbox-body open" id="nj-navbox-list">
          <table class="nj-navbox-grid">
            <tr>
              <th>멤버</th>
              <td>
                <a data-nav="민지(NewJeans)"><strong>민지</strong></a> ·
                <a data-nav="하니(NewJeans)"><strong>하니</strong></a> ·
                <a data-nav="해린(NewJeans)"><strong>해린</strong></a> ·
                <a data-nav="혜인(NewJeans)"><strong>혜인</strong></a>
                <span class="nj-former-tag">전 멤버: <a data-nav="다니엘(가수)">다니엘</a></span>
              </td>
            </tr>
            <tr>
              <th>한국 음반</th>
              <td>
                <a data-nav="NewJeans/음반">미니 1집 《New Jeans》</a> ·
                <a data-nav="NewJeans/음반">싱글 1집 《OMG》</a> ·
                <a data-nav="NewJeans/음반">미니 2집 《Get Up》</a> ·
                <a data-nav="NewJeans/음반">리믹스 《NJWMX》</a> ·
                <a data-nav="NewJeans/음반">더블 싱글 《How Sweet》</a>
              </td>
            </tr>
            <tr>
              <th>일본 · 참여</th>
              <td>
                <a data-nav="NewJeans/음반">일본 싱글 《Supernatural》</a> ·
                <a data-nav="NewJeans/음반">《Zero》</a> ·
                <a data-nav="NewJeans/음반">《GODS》</a>
              </td>
            </tr>
            <tr>
              <th>하위 문서</th>
              <td>
                <a data-nav="NewJeans/음반">음반</a> ·
                <a data-nav="NewJeans/활동">활동</a> ·
                <a data-nav="NewJeans/논란 및 사건 사고">논란 및 사건 사고</a>
              </td>
            </tr>
            <tr>
              <th>관련 문서</th>
              <td>
                <a data-nav="ADOR">ADOR</a> ·
                <a data-nav="Bunnies">Bunnies (버니즈)</a> ·
                <a data-nav="Bunnies">빙키봉</a> ·
                <a data-nav="NewJeans/활동">Phoning</a> ·
                <a data-nav="틀:NewJeans">틀:NewJeans</a>
              </td>
            </tr>
          </table>
        </div>
      </div>
    `;
  }

  function renderNewJeansInfobox() {
    return `
      <aside class="nj-infobox">
        <div class="nj-infobox-head">
          <div style="display:flex;align-items:center;justify-content:center;gap:6px;">
            ${svgTokkiMark(22)}
            <img src="assets/nwjns-logo.png" alt="nwjns" class="nj-logo-img" style="height:40px;" />
            ${svgNewJeansWordmark(26)}
          </div>
          <div class="nj-holo-text" style="font-size:12px;margin-top:2px;">뉴진스 · ADOR</div>
        </div>
        <div class="nj-infobox-photo-wrap">
          <img src="assets/newjeans-group.jpg" alt="NewJeans" class="nj-infobox-photo" />
          <div class="nj-photo-caption">▲ NewJeans</div>
        </div>
        <table class="nj-infobox-table">
          <tr>
            <th>데뷔일</th>
            <td>
              <strong>2022년 7월 22일</strong><sup class="footnote-ref" data-fn="〈Attention〉 뮤직비디오 및 음원 선공개 기준.">[1]</sup><br>
              <strong>2022년 8월 1일</strong><sup class="footnote-ref" data-fn="첫 번째 미니 앨범 《New Jeans》 음반 정식 발매일.">[2]</sup>
            </td>
          </tr>
          <tr><th>장르</th><td>댄스 팝, R&amp;B, 힙합, 저지 클럽, 뉴 잭 스윙</td></tr>
          <tr><th>소속사</th><td><a data-nav="ADOR">ADOR</a> (어도어)</td></tr>
          <tr><th>레이블</th><td>하이브 레이블즈 · Geffen Records(미국)</td></tr>
          <tr>
            <th>구성원</th>
            <td>
              <a data-nav="민지(NewJeans)">민지</a>,
              <a data-nav="하니(NewJeans)">하니</a>,
              <a data-nav="해린(NewJeans)">해린</a>,
              <a data-nav="혜인(NewJeans)">혜인</a>
            </td>
          </tr>
          <tr>
            <th>전 구성원</th>
            <td><a data-nav="다니엘(가수)">다니엘</a> <span style="font-size:11.5px;color:var(--text-muted);">(~2025년 12월)</span></td>
          </tr>
          <tr>
            <th>팬덤</th>
            <td><a data-nav="Bunnies"><strong>Bunnies</strong> (버니즈)</a> <span style="font-size:11.5px;color:var(--text-muted);">(2022.10.29 창단)</span></td>
          </tr>
          <tr><th>응원봉</th><td><a data-nav="Bunnies">빙키봉</a> (토끼봉)</td></tr>
          <tr><th>상징색</th><td>공식 단일 상징색 없음<sup class="footnote-ref" data-fn="고정 상징색을 두지 않고 앨범 콘셉트에 맞춰 데님 블루·파스텔톤 등을 유연하게 활용한다.">[3]</sup></td></tr>
          <tr>
            <th>관련 사이트</th>
            <td>
              <span class="pill-badge">🌐 공식 사이트</span>
              <span class="pill-badge pill-yt">▶ YouTube</span>
              <span class="pill-badge">📷 Instagram</span>
              <span class="pill-badge">𝕏 X</span>
              <span class="pill-badge">🎵 TikTok</span>
              <span class="pill-badge">📱 Phoning</span>
            </td>
          </tr>
        </table>
      </aside>
    `;
  }

  function renderMemberInfobox(key) {
    const m = MEMBER_PROFILES[key];
    if (!m) return "";
    return `
      <aside class="nj-infobox">
        <div class="nj-member-banner">
          <div class="nj-member-avatar" style="border-color:${m.color};">${m.emoji}</div>
          <div style="font-size:20px;font-weight:800;"><span class="nj-holo-text">${escapeHtml(m.stage)}</span> <span style="font-size:13px;font-weight:500;color:#d6cce3;">(${escapeHtml(m.en)})</span></div>
          <div style="font-size:12px;color:#b8afc8;">NewJeans ${m.former ? "전 구성원" : "구성원"}</div>
        </div>
        <table class="nj-infobox-table">
          <tr><th>본명</th><td>${escapeHtml(m.real)}</td></tr>
          <tr><th>출생</th><td>${escapeHtml(m.birth)}<br><span style="font-size:12px;color:var(--text-muted);">${escapeHtml(m.birthplace)}</span></td></tr>
          <tr><th>국적</th><td>${escapeHtml(m.nat)}</td></tr>
          <tr><th>신체</th><td>${escapeHtml(m.body)}</td></tr>
          <tr><th>학력</th><td>${escapeHtml(m.edu)}</td></tr>
          <tr><th>MBTI</th><td><strong>${escapeHtml(m.mbti)}</strong></td></tr>
          <tr><th>소속사</th><td><a data-nav="ADOR">ADOR</a> (어도어)</td></tr>
          <tr><th>소속 그룹</th><td><a data-nav="NewJeans">NewJeans</a>${m.former ? ' <span class="nj-former-tag">전 멤버</span>' : ""}</td></tr>
          <tr><th>앰버서더</th><td>${escapeHtml(m.brand)}</td></tr>
          <tr><th>별명</th><td>${escapeHtml(m.nick)}</td></tr>
        </table>
      </aside>
    `;
  }

  function renderNewJeansMembers() {
    const rows = Object.values(MEMBER_PROFILES);
    return `
      <table class="nj-data-table">
        <thead>
          <tr><th>활동명</th><th>본명</th><th>출생 · 국적</th><th>신체 · MBTI</th><th>앰버서더 및 특징</th></tr>
        </thead>
        <tbody>
          ${rows.map((m) => `<tr>
            <td style="white-space:nowrap;">
              <span class="nj-member-badge">
                <span class="nj-member-dot" style="background:${m.color};"></span>
                <a data-nav="${escapeHtml(m.doc)}">${escapeHtml(m.stage)}</a>
              </span>
              ${m.former ? `<span class="nj-former-tag">전 멤버</span>` : ""}
            </td>
            <td>${escapeHtml(m.real)}</td>
            <td>${escapeHtml(m.birth)}<br><span style="font-size:12px;color:var(--text-muted);">${escapeHtml(m.nat)}</span></td>
            <td style="white-space:nowrap;">${escapeHtml(m.body)}<br><strong>${escapeHtml(m.mbti)}</strong></td>
            <td><strong>${escapeHtml(m.brand)}</strong><br><span style="font-size:12.5px;color:var(--text-muted);">${escapeHtml(m.note)}</span></td>
          </tr>`).join("")}
        </tbody>
      </table>
    `;
  }

  function renderNewJeansDiscography() {
    const albums = [
      { title: "New Jeans", sub: "1st EP", date: "2022.08.01", kind: "EP", kindCls: "", tracks: "Attention, Hype Boy, Cookie, Hurt", c1: "#4f83cc", c2: "#22467c" },
      { title: "OMG", sub: "1st Single", date: "2023.01.02", kind: "싱글", kindCls: "", tracks: "OMG, Ditto (선공개)", c1: "#e0566b", c2: "#99263a" },
      { title: "Zero", sub: "Collab", date: "2023.04.03", kind: "COLLAB.", kindCls: "collab", tracks: "Zero (코카-콜라 제로 CM)", c1: "#2d3436", c2: "#b71540" },
      { title: "Get Up", sub: "2nd EP", date: "2023.07.21", kind: "EP", kindCls: "", tracks: "Super Shy, ETA, Cool With You, ASAP", c1: "#74b9ff", c2: "#0984e3" },
      { title: "GODS", sub: "LoL Worlds", date: "2023.10.04", kind: "OST.", kindCls: "ost", tracks: "GODS (2023 롤드컵 주제곡)", c1: "#c59b27", c2: "#4b3810" },
      { title: "NJWMX", sub: "Remix", date: "2023.12.19", kind: "리믹스", kindCls: "collab", tracks: "Ditto / OMG / Attention / Hype Boy 리믹스", c1: "#636e72", c2: "#2d3436" },
      { title: "How Sweet", sub: "Double", date: "2024.05.24", kind: "싱글", kindCls: "", tracks: "How Sweet, Bubble Gum", c1: "#00b894", c2: "#007965" },
      { title: "Supernatural", sub: "JP Debut", date: "2024.06.21", kind: "일본 싱글", kindCls: "jp", tracks: "Supernatural, Right Now", c1: "#fd79a8", c2: "#6c5ce7" }
    ];
    return `
      <table class="nj-data-table">
        <thead>
          <tr><th>자켓</th><th>구분</th><th>음반명</th><th>발매일</th><th>주요 수록곡</th></tr>
        </thead>
        <tbody>
          ${albums.map((a) => `<tr>
            <td class="nj-album-cover-cell">${svgAlbumCover(a.c1, a.c2, a.title, a.sub)}</td>
            <td style="text-align:center;"><span class="nj-type-pill ${a.kindCls}">${escapeHtml(a.kind)}</span></td>
            <td><a data-nav="NewJeans/음반"><strong>《${escapeHtml(a.title)}》</strong></a></td>
            <td style="white-space:nowrap;">${escapeHtml(a.date)}</td>
            <td>${escapeHtml(a.tracks)}</td>
          </tr>`).join("")}
        </tbody>
      </table>
    `;
  }

  function renderNewJeansMvGrid() {
    return `
      <div class="media-grid-2">
        <div class="media-grid-cell">${renderVideoCard("Attention MV", "NewJeans (뉴진스) 'Attention' Official MV", "", "#1c1e2a", "#08090d")}</div>
        <div class="media-grid-cell">${renderVideoCard("Ditto MV (side A)", "NewJeans (뉴진스) 'Ditto' Official MV (side A)", "", "#4b5563", "#181d26")}</div>
        <div class="media-grid-cell">${renderVideoCard("Super Shy MV", "NewJeans (뉴진스) 'Super Shy' Official MV", "", "#2b7a78", "#17252a")}</div>
        <div class="media-grid-cell">${renderVideoCard("How Sweet MV", "NewJeans (뉴진스) 'How Sweet' Official MV", "", "#8e44ad", "#241633")}</div>
      </div>
    `;
  }

  /* ---------------- Front Page & Drama Components ---------------- */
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
            <a class="ext-link" data-nav="바다위키:게시판">공지</a> · <a class="ext-link" data-nav="바다위키:게시판">그루터기</a> · <a class="ext-link" data-nav="바다위키:게시판">편집 요청</a> · <a class="ext-link" data-nav="바다위키:게시판">신고</a> · <a class="ext-link" data-nav="바다위키:게시판">문의</a> · <a class="ext-link" data-nav="바다위키:게시판">토론 문의</a>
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
            바다위키에서 <a data-nav="바다위키:기본방침">운영진</a>을 상시 모집합니다.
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
          <div>주요 추천 문서: <a data-nav="NewJeans"><strong>NewJeans (뉴진스)</strong></a> · <a data-nav="100일의 거짓말">100일의 거짓말</a></div>
        </div>
        <div class="mp-project-foot"><a href="#/Special:categories" data-special="categories">프로젝트 · 분류 목록</a></div>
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
          <tr><th>출연</th><td>김유정, 박진영, 김현주, 이무생, 진선규 外</td></tr>
          <tr><th>스트리밍</th><td>🇰🇷 : <span class="pill-tving">TVING</span> | <span class="pill-netflix">NETFLIX</span></td></tr>
          <tr class="grade-row"><th>시청 등급</th><td>🇰🇷 <strong>15</strong> 15세 이상 시청가</td></tr>
        </table>
      </aside>
    `;
  }

  function renderVideoCard(title, headline, subDesc, bg1, bg2) {
    return `
      <div class="video-thumb" data-video-title="${escapeHtml(title)}" style="background:linear-gradient(135deg, ${bg1}, ${bg2});">
        <div class="video-thumb-top">
          <span style="background:#e50914;color:#fff;padding:1px 5px;border-radius:999px;font-size:10px;font-weight:800;">MV</span>
          <span>${escapeHtml(title)}</span>
        </div>
        <div class="yt-play-btn">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg>
        </div>
        <div class="video-thumb-bottom">${escapeHtml(headline)}</div>
      </div>
      <div class="media-caption-bar">▲ ${escapeHtml(title)}</div>
      ${subDesc ? `<div class="media-desc-box"><strong>${escapeHtml(headline)}</strong><div style="margin-top:4px;color:var(--text-muted);">${escapeHtml(subDesc)}</div></div>` : ""}
    `;
  }

  function renderCustomBlock(token) {
    switch (token) {
      case "mainpage": return renderMainPageBlock();
      case "newjeans_navbox": return renderNewJeansNavbox();
      case "newjeans_infobox": return "";
      case "newjeans_members": return renderNewJeansMembers();
      case "newjeans_discography": return renderNewJeansDiscography();
      case "newjeans_mv_grid": return renderNewJeansMvGrid();
      case "drama_top_nav": return renderDramaTopNav();
      case "drama_infobox": return "";
      case "video_special_id":
        return `<div class="media-card-single">${renderVideoCard("스페셜 ID", "[스페셜 ID] 1932년 경성, 가장 위험한 거짓말이 시작된다", "밀정이 된 경성 최고의 소매치기와 조선총독부 엘리트 통역관의 100일간 첩보 로맨스", "#3c4a54", "#1b1d21")}</div>`;
      case "teaser_grid":
        return `<div class="media-grid-2">
          <div class="media-grid-cell">${renderVideoCard("D-100 티저", "100일의 거짓말 D-100 티저", "", "#2c221e", "#121316")}</div>
          <div class="media-grid-cell">${renderVideoCard("잠입 티저", "총독부 잠입이 시작된다", "", "#222b33", "#121316")}</div>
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
        return `<div class="media-card-single" style="max-width:440px;">${svgPosterArt("main")}<div style="padding:14px 16px;font-size:13.5px;">1932년 경성, 역사의 소용돌이 속 진심과 거짓에 관한 이야기</div></div>`;
      default:
        return "";
    }
  }

  function renderInfoboxForContent(rawContent) {
    if (rawContent.includes("{{{#!newjeans_infobox}}}")) return renderNewJeansInfobox();
    if (rawContent.includes("{{{#!drama_infobox}}}")) return renderDramaInfobox();
    const mm = rawContent.match(/\{\{\{#!member_infobox_([a-z]+)\}\}\}/);
    if (mm) return renderMemberInfobox(mm[1]);
    return "";
  }

  /* ---------------- Seed Data ---------------- */
  function createInitialState() {
    const docs = {};
    const discussions = {};
    const trending = [
      { keyword: "뉴진스", count: 320 },
      { keyword: "NewJeans", count: 295 },
      { keyword: "ADOR", count: 215 },
      { keyword: "민지(NewJeans)", count: 198 },
      { keyword: "하니(NewJeans)", count: 184 },
      { keyword: "100일의 거짓말", count: 162 },
      { keyword: "해린(NewJeans)", count: 149 },
      { keyword: "Bunnies", count: 138 },
      { keyword: "노시환", count: 120 },
      { keyword: "스즈키 세이야", count: 109 }
    ];

    function addDoc(title, content, opts = {}) {
      const revs = [];
      if (opts.prevContent) {
        revs.push({
          rev: 1,
          content: opts.prevContent,
          byteLength: byteLen(opts.prevContent),
          byteDiff: byteLen(opts.prevContent),
          summary: "문서 생성",
          author: opts.prevAuthor || "bada_editor",
          actionType: "create",
          createdAt: opts.prevTime || nowStr(-180)
        });
        revs.push({
          rev: 2,
          content,
          byteLength: byteLen(content),
          byteDiff: byteLen(content) - byteLen(opts.prevContent),
          summary: opts.summary || "최신 근황 및 표 보강",
          author: opts.author || "121.134.82.19",
          actionType: "edit",
          createdAt: opts.updatedAt || nowStr(-1)
        });
      } else {
        revs.push({
          rev: 1,
          content,
          byteLength: byteLen(content),
          byteDiff: byteLen(content),
          summary: opts.summary || "문서 생성",
          author: opts.author || "admin",
          actionType: "create",
          createdAt: opts.updatedAt || nowStr(-5)
        });
      }
      docs[title] = {
        title,
        aliases: opts.aliases || [],
        acl: opts.acl || "all",
        stars: opts.stars || 0,
        starredByUser: false,
        updatedAt: revs[revs.length - 1].createdAt,
        revisions: revs
      };
    }

    const newJeansPrev = `[[분류:NewJeans]][[분류:대한민국의 걸그룹]][[분류:2022년 데뷔]]
== 개요 ==
[[ADOR]] 소속의 대한민국 걸그룹. 2022년 7월 22일 〈Attention〉으로 데뷔하였다.`;

    const newJeansContent = `[[분류:NewJeans]][[분류:2022년 데뷔]][[분류:대한민국의 걸그룹]][[분류:ADOR 소속 아티스트]][[분류:하이브 레이블즈]][[분류:빌보드 200 1위 아티스트]][[분류:한국대중음악상 수상자]]
{{{#!newjeans_navbox}}}
{{{#!newjeans_infobox}}}
== 개요 ==
> '''“매일 찾게 되고 언제 입어도 질리지 않는 진(Jeans)처럼 시대의 아이콘이 되겠다”'''라는 포부와 '''“New Genes(새로운 유전자)”'''가 되겠다는 각오를 담은 이름.

[[ADOR|어도어(ADOR)]] 소속으로 2022년 7월 22일 〈Attention〉 뮤직비디오·음원 선공개로 깜짝 데뷔하고, 같은 해 8월 1일 미니 1집 《New Jeans》를 발매한 대한민국의 걸그룹이다.[* 당시 별도의 티저 프로모션 없이 뮤직비디오를 기습 공개하는 파격적인 전략으로 큰 화제를 모았다.]

신선한 Y2K 레트로 감성과 이지 리스닝(Easy-listening) 계열의 음악으로 국내외 음원 차트와 빌보드 메인 차트에서 신드롬급 흥행을 기록했다. 2024년 소속사·모회사 간 경영권 갈등과 전속계약 분쟁 이후 법원 판결에 따라 4인 멤버가 순차 복귀했으며, 2025년 말 [[다니엘(가수)|다니엘]]의 전속계약 해지 통보로 5인 완전체 활동은 무산된 상태다.

== 멤버 ==
{{{#!newjeans_members}}}

== 특징 ==
=== 그룹명과 콘셉트 ===
* '''NewJeans'''는 유행을 타지 않고 오래 사랑받는 청바지(Jean)와 새로운 세대(New Genes)의 중의적 의미를 가진다.
* 과장된 세계관이나 강렬한 걸크러시 위주였던 4세대 걸그룹 시장에 자연스러운 10대 감성, Y2K 스타일링, 과하지 않은 이지 리스닝 팝·R&B 사운드를 전면에 내세워 트렌드를 바꾸었다.
* 크리에이티브 디렉팅과 반희수 유튜브 채널('Ban Heesoo') 등 독창적인 미디어 스토리텔링으로 호평을 받았다.

=== 보컬 및 퍼포먼스 ===
* 멤버 전원 뚜렷한 개인 음색과 자연스러운 가창력을 바탕으로 과도한 고음 지르기 대신 곡의 그루브와 무드를 살리는 보컬 디렉팅을 구사한다.
* 힙합·저지 클럽·올드스쿨 댄스를 기반으로 한 경쾌하고 역동적인 군무가 강점이다.

== 음반 ==
상세 목록과 차트 성적은 [[NewJeans/음반]] 문서를 참고하십시오.
{{{#!newjeans_discography}}}

== 빌보드 및 주요 성적 ==
* '''미국 빌보드 200 1위:''' 미니 2집 《Get Up》이 K-팝 걸그룹 최단기간(데뷔 약 1년)으로 메인 앨범 차트 '''빌보드 200 1위'''에 올랐다.
* '''빌보드 Hot 100 진입:''' 〈Ditto〉, 〈OMG〉, 〈Super Shy〉, 〈ETA〉, 〈Cool With You〉 등 다수 곡을 동시 및 연속 진입시켰다.
* '''국내 음원 기록:''' 〈Ditto〉가 멜론 일간·주간 차트 역대 최장기간 연속 1위 및 2023년 연간 차트 1위를 석권했다.

== 수상 경력 ==
* '''한국대중음악상(KMA):''' 제21회 올해의 노래(〈Ditto〉), 최우수 케이팝 노래(〈Ditto〉), 최우수 케이팝 음반(《Get Up》) 등 3관왕
* '''MAMA Awards / Melon Music Awards(MMA):''' 올해의 아티스트상·올해의 노래상·올해의 앨범상 등 대상 다수 수상
* '''글로벌 시상식:''' 빌보드 뮤직 어워드(BBMAs) 톱 글로벌 K-팝 아티스트 수상, 일본 레코드 대상 우수작품상, 뮤직 어워드 재팬(MAJ) 베스트 K-팝 송 인 재팬 수상

== 뮤직비디오 ==
{{{#!newjeans_mv_grid}}}

== 활동 ==
세부 방송·공연·화보 타임라인은 [[NewJeans/활동]] 문서를 참고하십시오.
* 데뷔 직후 음악방송, 자체 유튜브 콘텐츠, 전용 팬 소통 앱 '''Phoning(포닝)''', 국내외 대형 페스티벌(롤라팔루자 시카고, 서머소닉 등) 및 도쿄돔 팬미팅 《Bunnies Camp 2024》 등을 성황리에 개최했다.
* 여러 글로벌 명품 브랜드 및 IT·식음료 캠페인 모델로도 활발히 활동했다.

== 팬덤 ==
* 공식 팬클럽명은 [[Bunnies|'''Bunnies'''(버니즈)]]이며 2022년 10월 29일 창단되었다.
* 뉴진스의 마스코트인 토끼(Tokki)에서 유래했으며, 공식 응원봉 이름은 토끼 모양의 '''빙키봉'''이다.

== 여담 ==
* 길거리 인터뷰에서 유래한 '''"뉴진스의 하입보이요"''' 밈과 '''"뉴진스럽다"'''라는 신조어가 대중적으로 널리 쓰였다.
* 데뷔 앨범부터 모든 멤버가 수록곡 작사에 직·간접적으로 참여하며 음악적 역량을 넓혔다.

== 논란 및 사건 사고 ==
세부 경과는 [[NewJeans/논란 및 사건 사고]] 문서를 참고하십시오.
* '''2024년 경영권 분쟁 및 전속계약 해지 선언:''' 2024년 4월 하이브-어도어 경영권 갈등 이후 11월 멤버들이 전속계약 해지를 선언하고 독자 활동(NJZ 등)을 시도했다.
* '''2025년 법원 판결 및 4인 복귀:''' 가처분 인용에 이어 본안 및 항소심에서 법원이 어도어와의 전속계약이 유효하다(2029년까지)고 판결하면서, 민지·하니·해린·혜인 등 멤버들이 순차적으로 어도어로 복귀했다.
* '''다니엘 계약 해지 및 손해배상 소송(2025.12 ~ 2026):''' 2025년 12월 29일 어도어는 [[다니엘(가수)|다니엘]]에게 전속계약 해지를 통보하고 다니엘 측·민희진 전 대표 등을 상대로 수백억 원대 손해배상 소송을 제기했다. 2026년 2월 민희진 전 대표가 풋옵션 1심에서 승소하는 등 민·형사 공방이 이어지고 있다.`;

    addDoc("NewJeans", newJeansContent, {
      prevContent: newJeansPrev,
      aliases: ["뉴진스", "New Jeans", "뉴진", "NJZ"],
      stars: 1842,
      author: "bada_kpop",
      updatedAt: nowStr(-1),
      summary: "멤버 현황, 음반 표 및 2024~2026 법적 분쟁·복귀 경과 반영"
    });

    addDoc("뉴진스", "#redirect [[NewJeans]]", {
      aliases: ["뉴진스"],
      stars: 15,
      updatedAt: nowStr(-2),
      summary: "정식 표제어 NewJeans로 넘겨주기"
    });

    addDoc("NewJeans/음반", `[[분류:NewJeans]][[분류:음반 목록]]
== 개요 ==
[[NewJeans]]가 발매한 한국·일본 및 참여 음반 전체 목록이다.
{{{#!newjeans_discography}}}

== 한국 음반 ==
* '''미니 1집 《New Jeans》''' (2022.08.01): Attention, Hype Boy, Cookie, Hurt
* '''싱글 1집 《OMG》''' (2023.01.02): Ditto(선공개), OMG
* '''미니 2집 《Get Up》''' (2023.07.21): Super Shy, ETA, Cool With You, New Jeans, Get Up, ASAP
* '''리믹스 《NJWMX》''' (2023.12.19)
* '''더블 싱글 《How Sweet》''' (2024.05.24): How Sweet, Bubble Gum

== 일본 음반 ==
* '''더블 싱글 《Supernatural》''' (2024.06.21): Supernatural, Right Now

== 참여 및 OST ==
* 〈Zero〉 (코카-콜라 제로 콜라보, 2023.04)
* 〈아름다운 구속〉 (드라마 《너의 시간 속으로》 OST, 2023.09)
* 〈GODS〉 (2023 리그 오브 레전드 월드 챔피언십 주제곡, 2023.10)`, {
      aliases: ["뉴진스 음반", "뉴진스 노래"],
      stars: 342,
      updatedAt: nowStr(-4)
    });

    addDoc("NewJeans/활동", `[[분류:NewJeans]]
== 주요 연혁 및 활동 ==
1. '''2022년:''' 〈Attention〉 기습 데뷔, 미니 1집 흥행, 연말 시상식 신인상·대상 석권
2. '''2023년:''' 〈Ditto〉·〈OMG〉·《Get Up》 글로벌 히트, 롤라팔루자 시카고·서머소닉 무대, 빌보드 200 1위
3. '''2024년:''' 《How Sweet》 및 일본 데뷔 싱글 《Supernatural》 발매, 도쿄돔 팬미팅 《Bunnies Camp 2024》 개최
4. '''2025년~2026년:''' 전속계약 유효확인 소송 결과에 따른 어도어 복귀 절차 및 활동 재정비

== 소통 플랫폼 ==
* 전용 팬 소통 앱 '''Phoning(포닝)''' 라이브 및 사진·일정 공유`, {
      aliases: ["뉴진스 활동"],
      stars: 190,
      updatedAt: nowStr(-6)
    });

    addDoc("NewJeans/논란 및 사건 사고", `[[분류:NewJeans]][[분류:엔터테인먼트 사건·사고]]
== 어도어·하이브 경영권 분쟁 및 전속계약 소송 (2024~2026) ==
=== 1. 갈등 발단 및 전속계약 해지 선언 (2024) ===
* 2024년 4월 하이브의 어도어 감사 착수 및 8월 민희진 전 대표 해임 이후 갈등이 격화되었다.
* 2024년 11월 멤버들이 긴급 기자회견을 열고 전속계약 해지를 선언하며 독자 활동(NJZ 등)을 시도했다.

=== 2. 법원 판단 및 어도어 복귀 (2025) ===
* 2025년 3월 어도어가 제기한 기획사 지위 보전 가처분 신청을 법원이 전부 인용했다.
* 이어 본안 소송 및 항소심에서도 법원은 전속계약(2029년 만료)이 유효하다고 판단했고, 민지·하니·해린·혜인이 순차 복귀 의사를 밝히며 복귀 절차를 밟았다.

=== 3. 다니엘 계약 해지 및 손해배상 소송 (2025.12 ~ 2026) ===
* 2025년 12월 29일 어도어는 [[다니엘(가수)|다니엘]]에게 전속계약 해지를 통보하여 5인 완전체 복귀는 무산되었다.
* 어도어는 다니엘 측 및 민희진 전 대표 등을 상대로 약 330억~430억 원대 손해배상 청구 소송을 제기했다.
* 2026년 2월 민희진 전 대표가 하이브를 상대로 한 255억 원대 풋옵션 1심 소송에서 승소한 뒤 일괄 종결을 제안했으나, 양측의 법적 공방은 계속되고 있다.`, {
      aliases: ["뉴진스 논란", "뉴진스 소송", "NJZ"],
      stars: 520,
      updatedAt: nowStr(-3)
    });

    addDoc("민지(NewJeans)", `[[분류:NewJeans]][[분류:대한민국의 여성 가수]][[분류:2004년 출생]]
{{{#!newjeans_navbox}}}
{{{#!member_infobox_minji}}}
== 개요 ==
[[ADOR]] 소속 걸그룹 [[NewJeans]]의 멤버. 팀의 맏언니로 클래식하고 단정한 비주얼과 차분한 리더십으로 팀의 중심을 잡는다.

== 데뷔 전 ==
* 강원도 춘천시 출신으로 서울 신사초등학교와 신사중학교를 거쳐 한림연예예술고등학교 연예과를 졸업했다.
* 연습생 시절 방탄소년단의 〈Permission to Dance〉 뮤직비디오에 출연한 바 있다.

== 포지션 및 특징 ==
* 부드럽고 안정적인 중저음 음색이 특징이며, 라이브 무대에서 또렷한 발성과 흔들림 없는 호흡을 보여준다.
* 팀 내 맏언니로서 방송 인터뷰나 공식 석상에서 팀을 대표해 차분하게 발언하는 역할을 자주 맡는다.

== 개인 활동 ==
* '''샤넬(CHANEL) 앰버서더:''' 2023년 2월 샤넬 코리아의 '''패션·뷰티·워치&amp;주얼리''' 3개 부문 공식 앰버서더로 동시 발탁되었다.(샤넬 코리아 최초 3부문 동시 발탁)
* 엘르, 보그 등 다수의 패션 매거진 커버 및 브랜드 캠페인 화보에 참여했다.

== 별명 및 여담 ==
* 별명: 곰아지, 곰돌이, 백구, 밍디, 포챠코, 곰무원, 체대여신 김민지 등
* MBTI는 '''ESTJ'''이며 깔끔하고 계획적인 성향으로 알려져 있다.`, { aliases: ["민지", "김민지"], stars: 465, updatedAt: nowStr(-8), summary: "민지 상세 프로필·학력·샤넬 앰버서더 정보 보강" });

    addDoc("하니(NewJeans)", `[[분류:NewJeans]][[분류:호주의 여성 가수]][[분류:베트남의 여성 가수]][[분류:2004년 출생]]
{{{#!newjeans_navbox}}}
{{{#!member_infobox_hanni}}}
== 개요 ==
[[ADOR]] 소속 걸그룹 [[NewJeans]]의 멤버. 호주 멜버른 출신의 베트남계 호주인으로, 뛰어난 음색과 댄스·작사 실력을 갖춘 올라운더 멤버다.

== 데뷔 전 ==
* 호주 멜버른에서 태어나 Sacred Heart Primary School을 졸업하고 Our Lady of Mercy College를 중퇴했다.
* 2019년 빅히트·쏘스뮤직 글로벌 오디션(멜버른)에 합격해 연습생 생활을 시작했으며, 〈Permission to Dance〉 뮤직비디오에도 함께 출연했다.

== 포지션 및 특징 ==
* 맑고 세련된 음색과 탄탄한 리듬감을 바탕으로 멜로디 라인과 애드리브를 폭넓게 소화한다.
* 데뷔 앨범부터 〈Hype Boy〉, 〈OMG〉 등의 작사에 직접 참여하며 음악적 재능을 드러냈다.

== 개인 활동 ==
* '''구찌(GUCCI) 글로벌 앰버서더:''' 글로벌 패션 아이콘으로서 밀라노 패션위크 참석 및 구찌 글로벌 캠페인 모델로 활약했다.
* 어그(UGG) 등 다수 글로벌 브랜드 앰버서더 및 일본 도쿄돔 팬미팅 솔로 무대(〈푸른 산호초〉 커버 등)로 큰 화제를 모았다.

== 별명 및 여담 ==
* 별명: 팜하니, 빵하니, 뿅오리, 아기토끼, 팜토끼, 코코팜, 포도알 등
* MBTI는 '''INFP'''이며 영어·베트남어·한국어 3개 국어를 구사한다.`, { aliases: ["하니", "팜하니"], stars: 492, updatedAt: nowStr(-9), summary: "하니 상세 프로필·국적·구찌 앰버서더 정보 보강" });

    addDoc("해린(NewJeans)", `[[분류:NewJeans]][[분류:대한민국의 여성 가수]][[분류:2006년 출생]]
{{{#!newjeans_navbox}}}
{{{#!member_infobox_haerin}}}
== 개요 ==
[[ADOR]] 소속 걸그룹 [[NewJeans]]의 멤버. 독보적인 고양이상 비주얼과 정교한 댄스 실력으로 국내외 팬덤의 두터운 지지를 받고 있다.

== 데뷔 전 ==
* 서울특별시 출신으로 서울보라매초를 거쳐 귀인초등학교를 졸업했고, 평촌중학교를 중퇴한 뒤 중학교·고등학교 졸업 학력 검정고시에 합격했다.

== 포지션 및 특징 ==
* 고음을 맑게 뽑아내는 안정적인 보컬과 정확하고 깔끔한 안무 강약 조절이 강점이다.
* 특히 빠른 스텝이 요구되는 풋워크 구간과 힙합·저지 클럽 기반 안무에서 두드러진 춤선을 보여준다.

== 개인 활동 ==
* '''디올(Dior) 글로벌 앰버서더:''' 2023년 4월 주얼리 부문 글로벌 앰버서더 및 패션·뷰티 하우스 앰버서더로 발탁되어 파리 패션위크와 글로벌 캠페인에 참여했다.

== 별명 및 여담 ==
* 별명: 아기고양이, 냥냥이, 강고양이, 케로로 등
* MBTI는 '''ISTP'''로 차분하고 엉뚱한 매력이 특징이다.`, { aliases: ["해린", "강해린"], stars: 438, updatedAt: nowStr(-11), summary: "해린 상세 프로필·학력·디올 앰버서더 정보 보강" });

    addDoc("혜인(NewJeans)", `[[분류:NewJeans]][[분류:대한민국의 여성 가수]][[분류:2008년 출생]]
{{{#!newjeans_navbox}}}
{{{#!member_infobox_hyein}}}
== 개요 ==
[[ADOR]] 소속 걸그룹 [[NewJeans]]의 막내 멤버. 만 14세에 데뷔해 막내답지 않은 깊은 감성의 보컬과 모델 출신다운 피지컬로 주목받았다.

== 데뷔 전 ==
* 인천광역시 미추홀구 문학동 출신으로 어린 시절 키즈 모델과 어린이 걸그룹(유쏘걸, 플레이위드미클럽) 및 EBS 프로그램 등 다양한 방송 활동을 경험했다.
* 중학교 졸업 학력 검정고시에 합격했다.

== 포지션 및 특징 ==
* 170cm의 장신과 풍부한 표정 연기, 소울풀하고 짙은 보컬 톤이 강점이다.
* 2024년 발등 미세 골절 부상으로 일부 활동을 쉬었으나 회복 후 도쿄돔 팬미팅 등에 복귀했다.

== 개인 활동 ==
* '''루이비통(Louis Vuitton) 글로벌 앰버서더:''' 2022년 12월 만 14세의 나이로 공식 글로벌 앰버서더에 발탁되어 파리 패션쇼 및 화보 활동을 펼쳤다.

== 별명 및 여담 ==
* 별명: 아기사슴, 막내온탑, 혠니, 햄스터 등
* 왼손잡이이며 MBTI는 과거 ENFP에서 '''ISFP'''로 변경되었다.`, { aliases: ["혜인", "이혜인"], stars: 385, updatedAt: nowStr(-12), summary: "혜인 상세 프로필·키즈모델 이력·루이비통 앰버서더 정보 보강" });

    addDoc("다니엘(가수)", `[[분류:대한민국의 여성 가수]][[분류:호주의 여성 가수]][[분류:2005년 출생]]
{{{#!newjeans_navbox}}}
{{{#!member_infobox_danielle}}}
== 개요 ==
걸그룹 [[NewJeans]]의 '''전 멤버'''. 호주 뉴캐슬 출신의 한국·호주 복수국적자로, 2022년 7월부터 2025년 12월까지 NewJeans 멤버로 활동했다.

== 데뷔 전 ==
* 어린 시절 한국에 거주하며 문산초등학교를 다녔고(이후 호주 Valentine Public School 진학), 2011년 tvN 《레인보우 유치원》 등 어린이 방송 프로그램과 키즈 모델로 활동했다.

== 포지션 및 특징 ==
* 청량하고 밝은 음색과 뛰어난 표현력을 지녔으며, 〈Attention〉·〈Hype Boy〉·〈Super Shy〉 등 다수 곡의 작사에 참여했다.

== 개인 활동 ==
* '''버버리(BURBERRY) · 셀린느(CELINE) 앰버서더:''' 2023년 1월 버버리 글로벌 앰버서더 발탁을 비롯해 셀린느 글로벌 캠페인·화보 등에서 활약했다.
* '''영화 《인어공주》 더빙:''' 2023년 디즈니 실사 영화 《인어공주》 한국어 더빙판의 주인공 '에리얼' 역을 맡아 OST 〈저곳으로 (Part of Your World)〉를 가창했다.

== 전속계약 해지 및 최근 근황 ==
* 어도어·하이브 경영권 및 전속계약 분쟁 과정 후인 2025년 12월 29일, 어도어로부터 전속계약 해지를 통보받고 팀에서 제외되었다.
* 이후 어도어가 다니엘 측 및 민희진 전 대표 등을 상대로 제기한 손해배상 소송 공방이 진행 중이다. (세부 내용은 [[NewJeans/논란 및 사건 사고]] 참고)`, { aliases: ["다니엘", "모지혜"], stars: 360, updatedAt: nowStr(-13), summary: "다니엘 상세 프로필·인어공주·버버리·셀린느 및 2025.12 계약 해지 반영" });

    addDoc("틀:NewJeans", "[[분류:틀]][[분류:NewJeans]]\n{{{#!newjeans_navbox}}}\n== 설명 ==\n[[NewJeans]] 관련 문서 상단에 삽입되는 둘러보기 틀이다.", { aliases: ["뉴진스 틀"], stars: 44, updatedAt: nowStr(-14) });
    addDoc("Bunnies", "[[분류:NewJeans]][[분류:팬덤]]\n== 개요 ==\n[[NewJeans]]의 공식 팬덤. 2022년 10월 29일 창단되었으며 공식 응원봉은 토끼 모양의 '''빙키봉'''이다.", { aliases: ["버니즈", "빙키봉"], stars: 142, updatedAt: nowStr(-16) });
    addDoc("ADOR", "[[분류:대한민국의 연예 기획사]][[분류:하이브]]\n== 개요 ==\n하이브 산하 레이블이자 [[NewJeans]]의 소속사. (All Doors One Room)", { aliases: ["어도어"], stars: 175, updatedAt: nowStr(-17) });

    addDoc("바다위키:대문", "{{{#!mainpage}}}", {
      acl: "protected",
      stars: 20412,
      author: "admin",
      updatedAt: "2026-10-10 00:16:05",
      summary: "운영 알림 및 대문 링크 갱신"
    });

    const dramaContent = `[[분류:100일의 거짓말]][[분류:2026년 드라마]][[분류:tvN 토일 드라마]]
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

== 줄거리 ==
밀정이 된 경성 최고의 소매치기와 조선총독부 엘리트 통역관이 적의 심장부에서 마주하며 벌어지는 100일간의 첩보 로맨스.`;

    addDoc("100일의 거짓말", dramaContent, {
      stars: 47,
      author: "drama_wiki",
      updatedAt: nowStr(-20),
      summary: "인포박스 및 예고편 정리"
    });

    addDoc("노시환", "[[분류:대한민국의 야구 선수]]\n== 개요 ==\n[[한화 이글스]] 소속 내야수.", { stars: 312, updatedAt: nowStr(-25) });
    addDoc("주일석", "[[분류:인물]]\n== 개요 ==\n화제의 키워드 인물 샘플이다.", { stars: 18, updatedAt: nowStr(-28) });
    addDoc("스즈키 세이야", "[[분류:일본의 야구 선수]]\n== 개요 ==\n메이저 리그 베이스볼 [[시카고 컵스]] 소속 외야수.", { stars: 64, updatedAt: nowStr(-30) });
    addDoc("바다위키:기본방침", "[[분류:바다위키/규정]]\n== 개요 ==\n바다위키의 문서·토론·이용자·운영 관리 방침.", { acl: "protected", stars: 410, updatedAt: nowStr(-40) });
    addDoc("바다위키:도움말", "[[분류:바다위키/도움말]]\n== 나무마크 기초 문법 ==\n* 굵게: '''텍스트'''\n* 취소선: ~~텍스트~~\n* 각주: [* 내용]\n* 링크: [[문서명]]", { stars: 520, updatedAt: nowStr(-45) });
    addDoc("바다위키:게시판", "[[분류:바다위키]]\n== 게시판 안내 ==\n1. 공지사항\n2. 편집 요청 및 문의", { stars: 88, updatedAt: nowStr(-50) });
    addDoc("tvN 토일 드라마", "[[분류:tvN 드라마]]\n== 개요 ==\ntvN의 주말 드라마 블록. 대표작: [[100일의 거짓말]]", { stars: 120, updatedAt: nowStr(-55) });
    addDoc("틀:tvN 토일 드라마", "#redirect [[tvN 토일 드라마]]", { stars: 12, updatedAt: nowStr(-60) });
    addDoc("백일의 거짓말", "#redirect [[100일의 거짓말]]", { stars: 2, updatedAt: nowStr(-65) });
    addDoc("고립된 연습 문서", "== 연습장 ==\n역링크가 없는 테스트 문서입니다. [[분류:연습]]", { stars: 1, updatedAt: nowStr(-90) });
    addDoc("분류 없는 메모", "== 메모 ==\n아직 분류가 지정되지 않은 짧은 문서.", { stars: 0, updatedAt: nowStr(-120) });

    discussions["NewJeans"] = [
      {
        id: "nj_d1",
        topic: "멤버 구성 변경(4인 체제 및 전 멤버 다니엘) 표기 합의",
        kind: "normal",
        status: "open",
        createdAt: nowStr(-35),
        updatedAt: nowStr(-4),
        comments: [
          { num: 1, author: "bada_kpop", body: "2025년 12월 29일 어도어의 전속계약 해지 통보에 따라 인포박스와 멤버 표에서 전 구성원으로 분리 표기하는 것을 제안합니다.", createdAt: nowStr(-35) },
          { num: 2, author: "bunnies_1029", body: "객관적인 사실관계에 맞춰 인포박스와 논란 문단에 일관되게 반영하는 데 동의합니다.", createdAt: nowStr(-4) }
        ]
      },
      {
        id: "nj_d2",
        topic: "빌보드·한국대중음악상 수상 기록 최신화 요청",
        kind: "edit_request",
        status: "open",
        createdAt: nowStr(-18),
        updatedAt: nowStr(-10),
        comments: [
          { num: 1, author: "211.45.10.8", body: "MAJ(뮤직 어워드 재팬) 베스트 K-팝 송 인 재팬 수상 내역 추가를 요청합니다.", createdAt: nowStr(-18) }
        ]
      }
    ];

    discussions["100일의 거짓말"] = [
      {
        id: "d1",
        topic: "스페셜 회차 편성 표기 정리",
        kind: "normal",
        status: "open",
        createdAt: nowStr(-60),
        updatedAt: nowStr(-20),
        comments: [
          { num: 1, author: "drama_wiki", body: "16부작 + 스페셜 1부작 표기 확인 부탁드립니다.", createdAt: nowStr(-60) }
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
    renderInfoboxForContent,
    renderCustomBlock,
    createInitialState
  };
})();
