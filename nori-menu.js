// 서신 놀이터 첫 화면의 메뉴 타일 (2026-12-26 원장님: 한눈에 보이게 타일로)
// 새 메뉴는 MENU의 맞는 묶음에 한 줄 더한다. 그림은 ICON에 48×48으로 그린다.
//   to: 여는 주소 / sheet: 놀이기구 쪽지(nori.html SPOTS) 열기 / jump: 이 화면 안의 자리로
//   who: '원장'이면 원장님, '관리'면 원장님과 관리자에게만 보인다 / badge: 할 일 개수를 붙일 주소
(function () {
  const DOCS = 'http://192.168.219.171:8080/#/';
  // 그림 색은 스킨을 따라간다(nori-skin.css). T만 도드라지는 색이라 그림마다 조금씩만 쓴다.
  const T = 'var(--i3)', Y = 'var(--i2)', B = 'var(--i4)', G = 'var(--i4)', L = 'var(--i1)', P = 'var(--i2)', S = 'var(--i1)';

  const paper = '<path d="M11 6h18l8 8v28H11z" fill="#fff"/><path d="M29 6v8h8" fill="none"/>';
  const line = (d) => `<path d="${d}" fill="none"/>`;
  const ICON = {
    journal: `<rect x="9" y="6" width="30" height="36" rx="4" fill="${Y}"/><path d="M16 6v36" fill="none"/><rect x="21" y="13" width="13" height="9" rx="1.5" fill="#fff"/>`,
    observe: `<rect x="6" y="24" width="17" height="17" rx="2" fill="${Y}"/><circle cx="28" cy="19" r="12" fill="${S}"/><path d="M37 28l7 8" fill="none" stroke-width="5"/>${line('M23 19q5-6 10 0')}`,
    meeting: `<path d="M6 8h26v17H18l-6 6v-6H6z" fill="${S}"/><path d="M22 29v3h11l6 6v-6h4V17h-7" fill="${Y}"/>${line('M12 14h14M12 19h9')}`,
    ops: `<rect x="9" y="9" width="30" height="33" rx="3" fill="${P}"/><rect x="14" y="15" width="20" height="22" fill="#fff"/><rect x="18" y="5" width="12" height="8" rx="2" fill="${B}"/>${line('M18 21h12M18 26h12M18 31h7')}`,
    stamp: `<path d="M19 24c0-5-3-6-3-11a8 8 0 0 1 16 0c0 5-3 6-3 11z" fill="${T}"/><rect x="10" y="24" width="28" height="10" rx="3" fill="${T}"/>${line('M9 41h30')}`,
    write: `${paper}${line('M16 19h12M16 25h8')}<path d="M24 36l2-7 13-13 5 5-13 13z" fill="${Y}"/>`,
    flag: `${line('M13 5v38')}<path d="M13 8c9-5 15 5 25 0v17c-10 5-16-5-25 0z" fill="${T}"/><path d="M7 43h12" fill="none"/>`,
    sign: `${paper}${line('M16 17h10M16 23h15')}<path d="M15 35c3-8 6-6 5-2s4 3 6-1 4 3 7 1" fill="none" stroke="${B}" stroke-width="3"/>`,
    cap: `<path d="M24 9L4 19l20 10 20-10z" fill="${B}"/><path d="M12 24v9c6 6 18 6 24 0v-9L24 30z" fill="${S}"/>${line('M40 21v12')}<circle cx="40" cy="35" r="2.6" fill="${Y}"/>`,
    hire: `<path d="M5 12h14l4 5h20v24H5z" fill="${Y}"/><circle cx="24" cy="25" r="4.5" fill="#fff"/><path d="M15 38c1-8 17-8 18 0z" fill="#fff"/>`,
    team: `<circle cx="16" cy="16" r="7" fill="${Y}"/><circle cx="33" cy="18" r="6" fill="#fff"/><path d="M4 40c0-19 24-19 24 0z" fill="${B}"/><path d="M31 40h13c0-13-9-15-15-11" fill="${S}"/>`,
    cup: `<path d="M9 18h24v14a9 9 0 0 1-9 9h-6a9 9 0 0 1-9-9z" fill="${P}"/><path d="M33 22h4a5 5 0 0 1 0 11h-4" fill="none"/>${line('M16 12q-3-3 0-6M25 12q-3-3 0-6')}`,
    key: `<circle cx="16" cy="19" r="11" fill="${Y}"/><circle cx="14" cy="17" r="3.5" fill="#fff"/><path d="M24 27l16 15M34 36l4-5M29 32l4-4" fill="none" stroke-width="3.4"/>`,
    shield: `<path d="M24 5l16 5v13c0 10-7 16-16 20C15 39 8 33 8 23V10z" fill="${G}"/><path d="M16 23l6 6 11-12" fill="none" stroke="#fff" stroke-width="4.4"/>`,
    fire: `<rect x="14" y="16" width="18" height="27" rx="5" fill="${T}"/><path d="M19 16v-5h8v5" fill="#fff"/><path d="M14 9h14M27 11c10 0 11 6 11 14" fill="none"/><rect x="18" y="25" width="10" height="9" fill="#fff"/>`,
    party: `${line('M17 25q1 9 7 18M33 25q-3 9-9 18')}<ellipse cx="16" cy="15" rx="9" ry="11" fill="${T}"/><ellipse cx="33" cy="15" rx="9" ry="11" fill="${Y}"/>`,
    town: `<path d="M5 24l12-11 12 11v18H5z" fill="${P}"/><rect x="13" y="30" width="8" height="12" fill="#fff"/>${line('M37 30v12')}<circle cx="37" cy="22" r="8.5" fill="${G}"/>`,
    carrot: `<path d="M30 14c5 4 6 9 2 13L8 42l12-25c3-5 6-6 10-3z" fill="${T}"/><path d="M31 15c-1-6 2-9 6-10 0 5-1 7-4 10 4-3 8-3 10-1-3 4-7 5-10 3" fill="${G}"/>${line('M20 24l5 4M16 31l4 3')}`,
    cal: `<rect x="6" y="9" width="36" height="33" rx="4" fill="#fff"/><path d="M6 19V13a4 4 0 0 1 4-4h28a4 4 0 0 1 4 4v6z" fill="${T}"/>${line('M15 5v8M33 5v8M14 27h4M22 27h4M30 27h4M14 34h4M22 34h4')}`,
    box: `<path d="M24 6l18 8v20l-18 9-18-9V14z" fill="${Y}"/><path d="M6 14l18 9 18-9M24 23v20" fill="none"/><path d="M15 10l18 9v7" fill="none"/>`,
    blocks: `<rect x="5" y="25" width="17" height="17" rx="2" fill="${B}"/><circle cx="34" cy="33" r="9" fill="${Y}"/><path d="M14 7l10 17H4z" fill="${T}" transform="translate(9 0)"/>`,
    bin: `<path d="M11 15h26l-3 28H14z" fill="${S}"/><path d="M7 15h34M18 15V8h12v7M20 22l1 14M28 22l-1 14" fill="none"/>`,
    check: `${paper}<path d="M15 19l3 3 5-6M15 30l3 3 5-6" fill="none" stroke="${G}" stroke-width="3.4"/>${line('M27 21h6M27 32h6')}`,
    folder: `<path d="M5 11h14l4 5h20v25H5z" fill="${B}"/><path d="M12 8h24v14H12z" fill="#fff"/><path d="M5 20h38v21H5z" fill="${S}"/>`,
    door: `<rect x="10" y="5" width="28" height="38" fill="${P}"/><path d="M17 11l15-4v36H17z" fill="#fff"/><circle cx="28" cy="26" r="1.8" fill="var(--ink)"/>${line('M5 43h38')}`,
    mic: `<rect x="17" y="5" width="14" height="23" rx="7" fill="${L}"/><path d="M10 21c0 18 28 18 28 0M24 35v8M16 43h16" fill="none"/>`,
    chart: `${paper}<rect x="16" y="28" width="5" height="9" fill="${Y}"/><rect x="22.5" y="22" width="5" height="15" fill="${G}"/><rect x="29" y="18" width="5" height="19" fill="${T}"/>`,
    letter: `<rect x="5" y="11" width="38" height="28" rx="3" fill="#fff"/><path d="M5 13l19 15 19-15" fill="none"/><path d="M24 24c-5-4-6-6-4-8 2-1 3 0 4 2 1-2 2-3 4-2 2 2 1 4-4 8z" fill="${T}"/>`,
    photo: `<rect x="10" y="5" width="32" height="27" rx="3" fill="${Y}"/><rect x="5" y="12" width="33" height="30" rx="3" fill="#fff"/><path d="M9 36l8-11 6 7 4-4 7 8z" fill="${G}"/><circle cx="29" cy="20" r="3" fill="${T}"/>`,
    face: `<circle cx="24" cy="24" r="18" fill="${Y}"/><path d="M8 17h32v9H8z" fill="${L}"/>${line('M17 33q7 5 14 0')}`,
    pdf: `<path d="M5 6h15l6 6v18H5z" fill="#fff"/><rect x="22" y="20" width="21" height="22" rx="2" fill="${S}"/><path d="M25 38l6-8 4 5 2-2 3 5z" fill="${G}"/><path d="M10 14h8M10 20h10" fill="none" stroke="${T}" stroke-width="3"/>`,
    qr: `<rect x="6" y="6" width="36" height="36" rx="4" fill="#fff"/><rect x="11" y="11" width="10" height="10" fill="${B}"/><rect x="27" y="11" width="10" height="10" fill="${B}"/><rect x="11" y="27" width="10" height="10" fill="${B}"/><path d="M28 28h3M36 28v4M28 36h4M36 37h1" fill="none" stroke-width="3.4"/>`,
    phone: `<path d="M14 6l6 10-4 5c2 5 6 9 11 11l5-4 10 6c0 5-4 9-9 8C18 39 9 30 6 15c-1-5 3-9 8-9z" fill="${Y}"/><path d="M29 7h13v13H29z" fill="#fff"/><path d="M32.5 10.5l6 6M38.5 10.5l-6 6" fill="none" stroke="${T}" stroke-width="3"/>`,
    gov: `${paper}${line('M16 15h9M16 21h15M16 27h9')}<rect x="25" y="28" width="15" height="15" rx="2" fill="#fff" stroke="${T}" stroke-width="3"/><path d="M29.5 33h6M29.5 38h6" fill="none" stroke="${T}"/>`,
    mail: `<path d="M7 20a9 9 0 0 1 9-9h16a9 9 0 0 1 9 9v13H7z" fill="${T}"/><path d="M7 33V20a9 9 0 0 1 18 0v13z" fill="${Y}"/><path d="M12 22h8M24 33v10M33 11V4h7v4h-7" fill="none"/>`,
    home: `<path d="M5 23L24 7l19 16v19H5z" fill="${Y}"/><path d="M3 25L24 7l21 18" fill="none" stroke="${T}" stroke-width="4"/><rect x="19" y="28" width="10" height="14" fill="#fff"/>`,
  };

  const MENU = [
    { name: '보육 기록', note: '원 와이파이에서만 열려요', items: [
      { t: '보육일지', i: 'journal', to: DOCS + '일지' },
      { t: '놀이·관찰', i: 'observe', to: DOCS + '관찰' },
      { t: '무단결석', i: 'phone', to: DOCS + '결석' },
      { t: '회의록', i: 'meeting', to: DOCS + '회의' },
      { t: '운영일지', i: 'ops', to: DOCS + '운영' },
      { t: '일지 확인', i: 'stamp', to: DOCS + '관리', who: '원장' },
    ] },
    { name: '결재·서명·마감', items: [
      { t: '오늘 한 장', i: 'chart', to: '/today', who: '관리', badge: '/today' },
      { t: '기안 쓰기', i: 'write', to: '/gyeol#new' },
      { t: '내부결재', i: 'flag', to: '/gyeol', badge: '/gyeol' },
      { t: '공문 쓰기', i: 'gov', to: DOCS + '공문', who: '원장' },
      { t: '서명 확인서', i: 'sign', to: '/sign', badge: '/sign' },
      { t: '월별 일정표', i: 'cal', jump: 'plan' },
      { t: '업무 달력', i: 'folder', jump: 'cal' },
    ] },
    { name: '안전·행사·식단', items: [
      { t: '안전 점검', i: 'check', to: '/check', badge: '/check' },
      { t: '안전교육', i: 'shield', to: '/report?kind=안전' },
      { t: '소방훈련', i: 'fire', to: '/report?kind=소방' },
      { t: '행사 기록', i: 'party', to: '/report?kind=행사', badge: '/report' },
      { t: '지역 연계', i: 'town', to: '/report?kind=지역' },
      { t: '식단 알레르기', i: 'carrot', sheet: 'menu' },
    ] },
    { name: '비품과 교구', items: [
      { t: '비품 찾기', i: 'box', to: '/stock' },
      { t: '교구·라벨', i: 'blocks', to: '/stock#toy' },
      { t: '폐기 신청', i: 'bin', to: '/stock#out', badge: '/stock' },
    ] },
    { name: '교직원', items: [
      { t: '휴가 신청', i: 'cal', to: '/rest', badge: '/rest' },
      { t: '연수 기록', i: 'cap', to: '/staff', badge: '/staff' },
      { t: '연차 대장', i: 'folder', to: DOCS + '관리?to=연차', who: '원장' },
      { t: '신입 서류', i: 'hire', to: '/staff#newdocs' },
      { t: '선생님 현황', i: 'team', to: '/staff#people', who: '관리' },
      { t: '교사 면담', i: 'cup', to: '/teacher-talk.html' },
      { t: '놀이터 계정', i: 'key', to: '/gyeol#users', who: '원장' },
    ] },
    { name: '평가제', items: [
      { t: '지표 점검', i: 'check', to: '/eval#check' },
      { t: '평가 서류', i: 'folder', to: '/eval#docs' },
      { t: '현장 체크', i: 'door', to: '/eval#field' },
      { t: '면담 연습', i: 'mic', to: '/eval#talk' },
      { t: '점검 보고서', i: 'chart', to: '/eval#report' },
    ] },
    { name: '통신문과 사진', items: [
      { t: '가정통신문', i: 'letter', to: '/letters-make' },
      { t: '놀이 아카이브', i: 'photo', to: '/play?from=nori' },
      { t: '얼굴 가리기', i: 'face', to: '/tools/#photo' },
      { t: 'PDF 바꾸기', i: 'pdf', to: '/tools/#pdf' },
      { t: '비율·QR', i: 'qr', to: '/tools/#ratio' },
      { t: '홈페이지', i: 'home', to: '/' },
      { t: '우체통', i: 'mail', jump: 'mail' },
    ] },
  ];

  const root = document.getElementById('menu');
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  // home: 첫 화면 자료(로그인 전이면 null). 원장님·관리자 메뉴와 할 일 개수는 이것이 온 뒤에 붙는다.
  function draw(home) {
    const me = home && home.me, boss = !!me && me.role === '원장', mgr = boss || !!(me && me.mgr);
    const sees = (x) => !x.who || (x.who === '원장' ? boss : mgr);
    const count = (url) => ((home && home.items) || []).filter((it) => String(it.url || '').split(/[?#]/)[0] === url).length;
    root.innerHTML = MENU.map((g, n) => {
      const items = g.items.filter((x) => sees(x) && (!['cal', 'plan'].includes(x.jump) || (home && home[x.jump])));
      return `<section class="mg" aria-labelledby="mg${n}">
        <h3 id="mg${n}">${g.name}${g.note ? `<small>${g.note}</small>` : ''}<span>${items.length}가지</span></h3>
        <ul>${items.map((x) => {
          const c = x.badge ? count(x.badge) : 0;
          return `<li><a href="${esc(x.to || '#' + (x.jump || ''))}"${x.sheet ? ` data-sheet="${x.sheet}"` : ''}${x.jump ? ` data-jump="${x.jump}"` : ''}>
            <span class="ic"><svg viewBox="0 0 48 48" aria-hidden="true">${ICON[x.i]}</svg>${c ? `<b class="cnt">${c}<i>건 남음</i></b>` : ''}</span><span class="nm">${x.t}</span></a></li>`;
        }).join('')}</ul></section>`;
    }).join('');
  }
  window.NoriMenu = { draw };
})();
