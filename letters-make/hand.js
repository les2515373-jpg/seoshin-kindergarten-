// 손으로 고치기: 글씨체·크기, 칸 끌어 옮기기, 사진 넣기 (2026-12-21 원장님 요청)
//   HAND.init({ state, save, redraw, later, frame, say })   화면 시작할 때 한 번
//   HAND.apply(doc, side)   글을 채운 문서에 글씨체·자리·사진을 얹는다(그릴 때마다)
//   HAND.draw()             미리보기 위의 손잡이를 다시 그린다
// 자리는 디자인마다(2면은 모양마다) 따로 기억한다. 사진은 이 기기 브라우저(IndexedDB)에만 있고 인터넷에 올라가지 않는다.
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // [보이는 이름, 구글 글꼴 이름, 굵기(없으면 한 가지)]
  const FONTS = [
    ['주아 (동글동글)', 'Jua'], ['도현 (또렷한 제목)', 'Do Hyeon'], ['고운돋움 (단정)', 'Gowun Dodum'], ['고운바탕 (차분)', 'Gowun Batang', '400;700'],
    ['나눔고딕 (기본)', 'Nanum Gothic', '400;700'], ['본고딕 (기본)', 'Noto Sans KR', '400;700'], ['나눔명조 (책 글씨)', 'Nanum Myeongjo', '400;700'],
    ['개구 (아이 글씨)', 'Gaegu', '400;700'], ['하이멜로디 (손글씨)', 'Hi Melody'], ['감자꽃 (손글씨)', 'Gamja Flower'], ['푸어스토리 (손글씨)', 'Poor Story'],
    ['나눔펜 (펜글씨)', 'Nanum Pen Script'], ['싱글데이 (귀여운)', 'Single Day'], ['해바라기 (가는 제목)', 'Sunflower', '300;700'], ['검은고딕 (아주 굵은)', 'Black Han Sans'],
  ];
  // 글씨 단계: [이름표, 이름, 어디에 쓰이는지(1면), (2면), 크기 막대 가장 작게]
  const ROLES = [
    ['d', '대제목', '맨 위 큰 글씨', '핵심 한 문장', 60], ['m', '중간제목', '행사·소식·인사 제목', '「왜 그럴까요?」 같은 묶음 제목', 70],
    ['s', '소제목', '행사 옆 작은 제목, 「서신 소식」', '주제, 카드 제목, 해 볼 말', 70], ['b', '내용', '설명 글, 공지', '설명 글', 80],
  ];
  // 막대: [저장 칸, 이름, 가장 작게, 가장 크게, 한 칸, 그대로 값]. ls = 자간(글자 크기의 100분의 몇을 더하는지), lh = 행간(원래의 몇 %)
  const BARS = [['z', '크기', 0, 140, 2, 100], ['ls', '자간(글자 사이)', -10, 30, 1, 0], ['lh', '행간(줄 사이)', 70, 180, 5, 100]];
  const barText = (k, v) => (k === 'z' ? v + '%' : k === 'ls' ? (v ? (v > 0 ? '넓게 +' : '좁게 ') + v : '그대로') : v === 100 ? '그대로' : (v > 100 ? '넓게 ' : '좁게 ') + v + '%');
  const fam = (n) => `'${n}', 'Gowun Dodum', sans-serif`;
  let A = null, on = false, sel = null;
  const undo = [], pics = new Map();   // pics: id -> 그림 글(data URL)

  // ── 저장 모양 ──
  const X = () => {
    const S = A.state(), x = S.x = S.x || {};
    x.f = x.f || {}; x.z = x.z || {}; x.ls = x.ls || {}; x.lh = x.lh || {}; x.pos = x.pos || {}; x.ph = x.ph || { 1: [], 2: [] };
    for (const s of [1, 2]) for (const k of ['z', 'ls', 'lh']) x[k][s] = x[k][s] || {};
    // 제목을 하나로 묶어 쓰던 때(t)의 저장은 중간·소제목으로 옮긴다
    if (x.f.t) { x.f.m = x.f.m || x.f.t; x.f.s = x.f.s || x.f.t; } delete x.f.t;
    for (const s of [1, 2]) { const z = x.z[s]; if (z.t) { z.m = z.m || z.t; z.s = z.s || z.t; } delete z.t; }
    for (const [r] of ROLES) { x.f[r] = x.f[r] || ''; for (const s of [1, 2]) { x.z[s][r] = x.z[s][r] || 1; x.ls[s][r] = x.ls[s][r] || 0; x.lh[s][r] = x.lh[s][r] || 1; } }
    return x;
  };
  const side = () => A.state().tab || 1;
  const posKey = (s) => (s === 1 ? '1:' + A.state().design : '2:' + A.state().lay);
  const posOf = (s) => { const p = X().pos, k = posKey(s); return p[k] = p[k] || {}; };
  function remember() { undo.push(JSON.stringify(X())); if (undo.length > 40) undo.shift(); $('hUndo').disabled = false; }

  // ── 사진 창고(IndexedDB) ──
  const dbp = () => new Promise((ok, no) => {
    const r = indexedDB.open('lm-photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('p');
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  async function store(mode, fn) {
    const db = await dbp();
    return new Promise((ok, no) => {
      const t = db.transaction('p', mode), q = fn(t.objectStore('p'));
      t.oncomplete = () => { db.close(); ok(q && q.result); };
      t.onerror = t.onabort = () => { db.close(); no(t.error); };
    });
  }
  async function loadPics() {
    const ph = X().ph, used = new Set([...ph[1], ...ph[2]].map((p) => p.id));
    try {
      for (const id of await store('readonly', (s) => s.getAllKeys())) {
        if (used.has(id)) pics.set(id, await store('readonly', (s) => s.get(id)));
        else await store('readwrite', (s) => s.delete(id));
      }
    } catch (e) { /* 창고를 못 여는 브라우저: 이번에 넣은 사진만 쓴다 */ }
    for (const s of [1, 2]) ph[s] = ph[s].filter((p) => pics.has(p.id));
  }
  async function shrink(file) {   // 긴 쪽 1600px. 배경이 비치는 그림(PNG 등)은 비침을 살린다
    const url = URL.createObjectURL(file);
    try {
      const im = new Image(); im.src = url; await im.decode();
      const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const clear = /png|webp|gif|svg/.test(file.type);
      return { data: clear ? c.toDataURL('image/webp', 0.92) : c.toDataURL('image/jpeg', 0.9), r: c.height / c.width };
    } finally { URL.revokeObjectURL(url); }
  }
  async function addFiles(files) {
    const list = [...files]; if (!list.length) return;
    const s = side(), bad = []; let kept = true, n = 0;
    A.say('사진을 넣는 중이에요.');
    remember();
    for (const f of list) {
      try {
        const g = await shrink(f), id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
        pics.set(id, g.data);
        try { await store('readwrite', (st) => st.put(g.data, id)); } catch (e) { kept = false; }
        const i = X().ph[s].length;
        X().ph[s].push({ id, x: 267 + (i % 5) * 26, y: 380 + (i % 5) * 26, w: Math.round(Math.min(260, 300 / g.r)), shape: 'round', rot: 0, back: false });
        sel = id; n++;
      } catch (e) { bad.push(f.name); }
    }
    if (!n) { undo.pop(); $('hUndo').disabled = !undo.length; } else { const last = sel; setOn(true); await commit(); sel = last; draw(); }
    if (bad.length) A.say(`열 수 없는 사진이 있어요: ${bad.join(', ')}. 아이폰 사진(HEIC)이면 JPG로 바꿔서 넣어 주세요.`, 'err');
    else if (!kept) A.say('사진을 넣었어요. 이 기기에는 남길 자리가 없어서 화면을 닫으면 사라져요. 다 고치면 바로 저장해 주세요.', 'err');
    else A.say('사진을 넣었어요. 끌어서 옮기고, 오른쪽 아래 동그라미로 크기를 바꾸세요.', 'ok');
  }

  // ── 문서에 얹기 ──
  const sheetOf = (doc) => doc.getElementById('sheet') || doc.body.firstElementChild;
  function applyFonts(doc, sheet, s) {
    const x = X(), z = x.z[s], ls = x.ls[s], lhs = x.lh[s], pos = posOf(s);
    const names = new Set([...ROLES.map(([q]) => x.f[q]), ...Object.values(pos).map((p) => p.f)].filter(Boolean));
    let link = doc.getElementById('lmFonts');
    const href = names.size ? 'https://fonts.googleapis.com/css2?' + FONTS.filter((f) => names.has(f[1])).map((f) => 'family=' + f[1].replace(/ /g, '+') + (f[2] ? ':wght@' + f[2] : '')).join('&') + '&display=swap' : '';
    if (!href) { if (link) link.remove(); }
    else if (!link || link.getAttribute('href') !== href) {
      if (link) link.remove();
      link = doc.createElement('link'); link.id = 'lmFonts'; link.rel = 'stylesheet'; link.crossOrigin = 'anonymous';
      const l = link; l.dataset.wait = '1'; l.onload = l.onerror = () => { delete l.dataset.wait; };
      link.href = href; doc.head.append(link);
    }
    doc.lmFit = null;
    if (!names.size && ROLES.every(([q]) => z[q] === 1 && !ls[q] && lhs[q] === 1)) return;
    const win = doc.defaultView, todo = [], own1 = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join('');
    // 1면 대제목: 칸 밖(머리)의 26px 이상 글씨. 없는 디자인은 인사 제목이 대제목
    const isBig = (el) => s === 1 && !el.closest('svg,[data-lm]') && /[가-힣A-Za-z]/.test(own1(el)) && parseFloat(win.getComputedStyle(el).fontSize) >= 26;
    const greetBig = s === 1 && ![...sheet.querySelectorAll('*')].some(isBig);
    // 먼저 원래 크기를 모두 재고, 그다음 한꺼번에 바꾼다
    const lines = new Map();   // 줄 간격을 바꿀 상자 -> [글자 크기에 대한 비율]
    for (const el of sheet.querySelectorAll('*')) {
      if (el.closest('svg') || ![...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) continue;
      const cs = win.getComputedStyle(el), fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight);
      const role = el.closest('[data-lmr]'), box = el.closest('[data-lm]'), big = !box && isBig(el);
      if (!box && !big) continue;   // 머리의 작은 글과 맨 아래 줄은 디자인 글씨를 지킨다
      const r = big || (greetBig && el.closest('[data-lmg]')) ? 'd' : role ? role.dataset.lmr : (fs >= 19 ? 'm' : 'b');
      const own = box && (pos[box.dataset.lm] || {}).f, name = own || x.f[r];
      const t = { el, big: z[r] !== 1, fs: fs * z[r], lh: (lh || lhs[r] === 1 ? lh / fs || 0 : 1.2) * lhs[r], ls: ls[r] ? (parseFloat(cs.letterSpacing) || 0) / fs + ls[r] / 100 : null, name: big || /[가-힣\d]/.test(el.textContent) ? name : '' };
      if (lhs[r] !== 1) {
        t.line = true;
        // 글이 span 안에만 있으면 줄 높이는 바깥 상자가 정하므로 그 상자도 함께 바꾼다
        for (let q = el; q !== sheet && win.getComputedStyle(q).display === 'inline' && q.parentElement !== sheet;) {
          q = q.parentElement; if (lines.has(q)) break;
          const c = win.getComputedStyle(q), f = parseFloat(c.fontSize); lines.set(q, (parseFloat(c.lineHeight) / f || 1.2) * lhs[r]);
        }
      }
      if (big && (t.name || t.big || t.line || t.ls !== null)) Object.assign(t, { fit: fs, z: z.d, tallBy: Math.max(1, lhs.d), wide: Math.max(0, ls.d / 100) * fs * z.d * own1(el).trim().length, bleed: textBox(el).right > sheet.getBoundingClientRect().right, was: el.getBoundingClientRect(), tall: /^vertical/.test(cs.writingMode) });
      todo.push(t);
    }
    for (const [q, v] of lines) q.style.setProperty('line-height', v.toFixed(3), 'important');
    for (const t of todo) {
      if (t.name) {
        t.el.style.setProperty('font-family', fam(t.name), 'important');
        if (!(FONTS.find((f) => f[1] === t.name) || [])[2]) t.el.style.setProperty('font-weight', '400', 'important');
      }
      if (t.big) {
        t.el.style.setProperty('font-size', t.fs.toFixed(2) + 'px', 'important');
      }
      if ((t.big || t.line) && t.lh) t.el.style.setProperty('line-height', t.lh.toFixed(3), 'important');
      if (t.ls !== null) t.el.style.setProperty('letter-spacing', t.ls.toFixed(3) + 'em', 'important');
    }
    const fits = todo.filter((t) => t.fit); if (fits.length) doc.lmFit = () => fitBig(fits, sheet);
  }
  // 대제목은 자리가 꽉 짜여 있다: 새 글씨가 원래 자리보다 넓거나 줄이 늘면 같은 크기끼리 함께 줄인다
  const textBox = (el) => { const g = el.ownerDocument.createRange(); g.selectNodeContents(el); return g.getBoundingClientRect(); };
  function fitBig(fits, sheet) {
    const groups = new Map(); for (const t of fits) { if (!groups.has(t.fit)) groups.set(t.fit, []); groups.get(t.fit).push(t); }
    const pg = sheet.getBoundingClientRect();
    const bad = (t) => {
      if (t.bleed) return false;   // 처음부터 종이 밖으로 흘러가게 그린 띠 글씨는 그대로
      const b = t.el.getBoundingClientRect(), x = textBox(t.el), long = t.tall ? 'height' : 'width', side = t.tall ? 'width' : 'height';
      return x[long] > Math.max(t.was[long], 1) * t.z * 1.02 + 1 + t.wide || b[side] > t.was[side] * t.z * t.tallBy * 1.3 + 2 || x.right > pg.right - 6 || x.bottom > pg.bottom - 6;
    };
    for (const g of groups.values()) for (let k = 1, i = 0; i < 16 && g.some(bad); i++) { k *= 0.95; for (const t of g) t.el.style.setProperty('font-size', (t.fs * k).toFixed(2) + 'px', 'important'); }
  }
  function place(el, p, sheet) {
    const dx = p.x || 0, dy = p.y || 0, k = p.s || 1, win = el.ownerDocument.defaultView;
    el.style.translate = dx || dy ? `${dx}px ${dy}px` : ''; el.style.scale = k !== 1 ? String(k) : '';
    if (!dx && !dy && k === 1) return;
    const cs = win.getComputedStyle(el);
    if (cs.transform === 'none') el.style.transformOrigin = '0 0';   // 기울어진 칸은 원래 축을 지킨다
    if (cs.position === 'static') el.style.position = 'relative';
    el.style.zIndex = '20';
    // 바깥 상자에 가려 잘리지 않게
    for (let q = el.parentElement; q && q !== sheet; q = q.parentElement) if (win.getComputedStyle(q).overflow !== 'visible') q.style.overflow = 'visible';
  }
  const SHAPE = {
    plain: '', round: 'border-radius:18px;', circle: 'border-radius:50%;aspect-ratio:1;object-fit:cover;',
    frame: 'border:9px solid #fff;border-bottom-width:26px;box-shadow:0 3px 10px rgba(0,0,0,.28);',
  };
  function stylePic(im, p) {
    im.style.cssText = `position:absolute;left:${p.x}px;top:${p.y}px;width:${p.w}px;height:auto;max-width:none;max-height:none;margin:0;padding:0;box-sizing:border-box;display:block;z-index:${p.back ? -1 : 40};rotate:${p.rot || 0}deg;${SHAPE[p.shape] || ''}`;
  }
  function apply(doc, s) {
    const sheet = sheetOf(doc); if (!sheet) return;
    // 화면에서도 글자 폭을 반올림하지 않게: 미리보기와 저장한 그림의 줄 바뀌는 자리가 같아진다
    doc.documentElement.style.textRendering = 'geometricPrecision';
    applyFonts(doc, sheet, s);
    const pos = posOf(s);
    for (const el of sheet.querySelectorAll('[data-lm]')) if (pos[el.dataset.lm]) place(el, pos[el.dataset.lm], sheet);
    const ph = X().ph[s].filter((p) => pics.has(p.id));
    if (!ph.length) return;
    if (doc.defaultView.getComputedStyle(sheet).position === 'static') sheet.style.position = 'relative';
    sheet.style.isolation = 'isolate'; sheet.style.overflow = 'hidden';
    for (const p of ph) {
      const im = doc.createElement('img'); im.dataset.ph = p.id; im.alt = ''; im.src = pics.get(p.id);
      stylePic(im, p); sheet.append(im);
    }
  }
  async function ready(doc) {   // 새로 부른 글씨체와 사진이 올 때까지(글씨체는 길어도 5초씩)
    const link = doc.getElementById('lmFonts');
    for (let i = 0; i < 50 && link && link.dataset.wait; i++) await new Promise((r) => setTimeout(r, 100));
    if (doc.body) void doc.body.offsetHeight;   // 배치를 해야 필요한 글꼴 조각을 부른다
    try { await Promise.race([doc.fonts.ready, new Promise((r) => setTimeout(r, 5000))]); } catch (e) { /* 계속 */ }
    if (doc.lmFit) { doc.lmFit(); doc.lmFit = null; }
    await Promise.all([...doc.querySelectorAll('img[data-ph]')].map((i) => i.decode().catch(() => {})));
  }
  function check(doc, fn) {   // 사진은 빼고 글만 한 장에 들어가는지 본다
    const a = [...doc.querySelectorAll('img[data-ph]')]; a.forEach((i) => { i.style.display = 'none'; });
    try { return fn(doc); } finally { a.forEach((i) => { i.style.display = 'block'; }); }
  }

  // ── 손잡이 ──
  const doc = () => A.frame(side()).contentDocument;
  const target = (key) => { const d = doc(); return d && [...d.querySelectorAll('[data-lm],[data-ph]')].find((e) => (e.dataset.ph || e.dataset.lm) === key); };
  const boxes = () => [...$('ov').querySelectorAll('.hb')];
  const boxOf = (key) => boxes().find((b) => b.dataset.key === key);
  const photo = (key) => X().ph[side()].find((p) => p.id === key);
  function frameBox(b, el) {
    const r = el.getBoundingClientRect();
    b.style.left = r.left + 'px'; b.style.top = r.top + 'px'; b.style.width = r.width + 'px'; b.style.height = r.height + 'px';
  }
  function draw() {
    if (!A) return;
    const ov = $('ov'), a = document.activeElement, had = a && a.classList.contains('hb') ? a.dataset.key : '';
    ov.hidden = !on; ov.replaceChildren();
    if (on && doc()) {
      if (sel && !target(sel)) sel = null;
      for (const el of doc().querySelectorAll('[data-lm],[data-ph]')) {
        if (!el.getBoundingClientRect().height) continue;
        const key = el.dataset.ph || el.dataset.lm, b = document.createElement('div');
        b.className = 'hb' + (el.dataset.ph ? ' ph' : '') + (key === sel ? ' on' : ''); b.dataset.key = key; b.tabIndex = 0;
        b.setAttribute('role', 'button'); b.setAttribute('aria-label', el.dataset.ph ? '사진 옮기기' : '칸 옮기기: ' + el.textContent.trim().slice(0, 14));
        if (key === sel) b.innerHTML = '<i class="hz" title="크기 바꾸기"></i>';
        frameBox(b, el); ov.append(b);
      }
      if (had && boxOf(had)) boxOf(had).focus({ preventScroll: true });
    }
    bar();
  }
  function bar() {
    const t = $('hBar'); t.hidden = !on; if (!on) return;
    const p = sel && photo(sel);
    if (!sel) t.innerHTML = '<span class="tiny">옮길 칸이나 사진을 눌러서 끌어 보세요. 오른쪽 아래 동그라미를 끌면 크기가 바뀌어요.</span>';
    else if (p) {
      t.innerHTML = `<select data-h="shape" aria-label="사진 모양">${[['plain', '네모'], ['round', '모서리 둥글게'], ['circle', '동그라미'], ['frame', '하얀 테두리']].map(([v, n]) => `<option value="${v}" ${p.shape === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
        <label class="rot">기울기 <input type="range" min="-30" max="30" step="1" value="${p.rot || 0}" data-h="rot"></label>
        <button class="ib" type="button" data-h="back">${p.back ? '글 앞으로' : '글 뒤로'}</button><button class="ib del" type="button" data-h="del">사진 빼기</button>`;
    } else {
      const q = posOf(side())[sel] || {};
      t.innerHTML = `<select data-h="font" aria-label="이 칸 글씨체"><option value="">이 칸 글씨체: 전체와 같게</option>${FONTS.map((f) => `<option value="${f[1]}" ${q.f === f[1] ? 'selected' : ''}>${esc(f[0])}</option>`).join('')}</select>
        <button class="ib" type="button" data-h="home">제자리로</button>`;
    }
  }
  function commit() { A.save(); return A.redraw(side()); }
  function setOn(v) {
    on = v; $('hMove').setAttribute('aria-pressed', v); $('hMove').textContent = v ? '옮기기 끝내기' : '손으로 옮기기';
    if (!v) sel = null; draw();
  }
  // 다른 칸이나 종이 가운데에 가까우면 착 붙기
  function snapLines(key) {
    const xs = [397], ys = [561.5];
    for (const b of boxes()) if (b.dataset.key !== key) {
      const [l, t, w, h] = ['left', 'top', 'width', 'height'].map((k) => parseFloat(b.style[k]));
      xs.push(l, l + w / 2, l + w); ys.push(t, t + h / 2, t + h);
    }
    return { xs, ys };
  }
  function near(edges, lines) {
    let best = null;
    for (const e of edges) for (const l of lines) { const d = l - e; if (Math.abs(d) <= 5 && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, l }; }
    return best;
  }
  function guide(cls, hit) {
    let g = $('ov').querySelector('.' + cls);
    if (!hit) { if (g) g.remove(); return; }
    if (!g) { g = document.createElement('div'); g.className = 'g ' + cls; $('ov').append(g); }
    g.style[cls === 'gx' ? 'left' : 'top'] = hit.l + 'px';
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const spot = (key) => Object.assign({ x: 0, y: 0, s: 1 }, posOf(side())[key]);

  function drag(e) {
    const hb = e.target.closest('.hb');
    if (!hb) { if (sel) { sel = null; draw(); } return; }
    if (e.button) return;
    e.preventDefault();
    const key = hb.dataset.key, resize = e.target.classList.contains('hz');
    if (sel !== key) { sel = key; draw(); }
    const ov = $('ov'), b = boxOf(key), el = target(key); if (!el || !b) return;
    b.focus({ preventScroll: true });
    const sheet = sheetOf(doc()), k = ov.getBoundingClientRect().width / 794, x0 = e.clientX, y0 = e.clientY;
    let p = photo(key), q = p || spot(key);
    const from = Object.assign({}, q), r0 = el.getBoundingClientRect(), pg = sheet.getBoundingClientRect(), lines = snapLines(key);
    let moved = false;
    const mv = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      let dx = (ev.clientX - x0) / k, dy = (ev.clientY - y0) / k;
      if (!moved) { if (Math.hypot(dx * k, dy * k) < 4) return; moved = true; remember(); if (!p) posOf(side())[key] = q; }
      if (resize) {
        const f = Math.max((r0.width + dx) / r0.width, (r0.height + dy) / r0.height);
        if (p) p.w = Math.round(clamp(from.w * f, 40, 794)); else q.s = +clamp(from.s * f, 0.5, 2).toFixed(3);
      } else {
        // 칸은 종이 안에, 사진은 가운데가 종이 안에 있게
        const lx = p ? r0.width / 2 : 0, ly = p ? r0.height / 2 : 0;
        dx = clamp(dx, Math.min(0, pg.left - lx - r0.left), Math.max(0, pg.right + lx - r0.right));
        dy = clamp(dy, Math.min(0, pg.top - ly - r0.top), Math.max(0, pg.bottom + ly - r0.bottom));
        const gx = near([r0.left + dx, r0.left + dx + r0.width / 2, r0.right + dx], lines.xs), gy = near([r0.top + dy, r0.top + dy + r0.height / 2, r0.bottom + dy], lines.ys);
        if (gx) dx += gx.d; if (gy) dy += gy.d;
        guide('gx', gx); guide('gy', gy);
        q.x = Math.round(from.x + dx); q.y = Math.round(from.y + dy);
      }
      if (p) stylePic(el, p); else place(el, q, sheet);
      frameBox(b, el);
    };
    const up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      if (moved) commit();
    };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  function delPhoto() { remember(); const ph = X().ph, s = side(); ph[s] = ph[s].filter((p) => p.id !== sel); sel = null; commit(); }
  function keys(e) {
    const hb = e.target.closest('.hb'); if (!hb) return;
    const key = hb.dataset.key, p = photo(key);
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel = key; draw(); return; }
    if (e.key === 'Escape') { sel = null; draw(); return; }
    if ((e.key === 'Delete' || e.key === 'Backspace') && p) { e.preventDefault(); sel = key; delPhoto(); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
    e.preventDefault(); if (!e.repeat) remember();
    const q = p || (posOf(side())[key] = spot(key)), n = e.shiftKey ? 10 : 1;
    q.x += d[0] * n; q.y += d[1] * n;
    const el = target(key); if (p) stylePic(el, p); else place(el, q, sheetOf(doc()));
    frameBox(hb, el); A.save();
  }

  // ── 글씨체·크기 칸 ──
  function drawFonts() {
    const x = X(), sd = side(), val = (k, r) => (k === 'ls' ? x.ls[sd][r] : Math.round(x[k][sd][r] * 100));
    $('hF').innerHTML = ROLES.map(([r, name, w1, w2, min]) => `<div class="fr"><b>${name}</b><small>${sd === 1 ? w1 : w2}</small>
      <select data-f="${r}" aria-label="${name} 글씨체"><option value="">디자인 그대로</option>${FONTS.map((f) => `<option value="${f[1]}" ${x.f[r] === f[1] ? 'selected' : ''}>${esc(f[0])}</option>`).join('')}</select>
      ${BARS.map(([k, label, lo, hi, step]) => `<label>${label} <span>${barText(k, val(k, r))}</span><input type="range" data-${k}="${r}" min="${lo || min}" max="${hi}" step="${step}" value="${val(k, r)}" aria-label="${name} ${label}"></label>`).join('')}
      <button type="button" class="lk" data-reset="${r}">${name} 처음대로</button></div>`).join('');
    $('hZn').textContent = `글씨체는 1면과 2면에 같이 들어가고, 크기와 자간, 행간은 지금 보는 ${sd}면만 바뀌어요.` + (sd === 1 ? ' 대제목은 자리를 넘으면 저절로 조금 작아져요. 그림으로 그려진 글씨는 바뀌지 않아요.' : '');
  }

  async function init(o) {
    A = o; X(); await loadPics(); drawFonts();
    let first = true;
    $('hF').addEventListener('change', (e) => {
      const r = e.target.dataset.f; if (e.target.type === 'range') first = true; if (!r) return;
      remember(); X().f[r] = e.target.value; A.save(); A.redraw(1); A.redraw(2);
    });
    $('hF').addEventListener('input', (e) => {
      const b = BARS.find(([q]) => e.target.dataset[q]); if (!b) return;
      if (first) { remember(); first = false; }
      const k = b[0], v = +e.target.value;
      X()[k][side()][e.target.dataset[k]] = k === 'ls' ? v : v / 100;
      e.target.previousElementSibling.textContent = barText(k, v); A.save(); A.later(side());
    });
    $('hF').addEventListener('click', (e) => {
      const r = e.target.dataset.reset; if (!r) return;
      remember(); const x = X(), sd = side(); x.f[r] = ''; x.z[sd][r] = 1; x.ls[sd][r] = 0; x.lh[sd][r] = 1;
      drawFonts(); $('hF').querySelector(`[data-reset="${r}"]`).focus(); A.save(); A.redraw(1); A.redraw(2);
    });
    $('hMove').onclick = () => setOn(!on);
    $('hPic').onclick = () => $('hFile').click();
    $('hFile').onchange = async () => { const f = [...$('hFile').files]; $('hFile').value = ''; await addFiles(f); };
    $('hUndo').onclick = () => {
      const u = undo.pop(); if (!u) return;
      A.state().x = JSON.parse(u); $('hUndo').disabled = !undo.length; drawFonts(); A.save(); A.redraw(1); A.redraw(2);
    };
    $('hHome').onclick = () => {
      if (!confirm(`${side()}면에서 옮긴 칸을 모두 제자리로 돌릴까요? 사진은 그대로 있어요.`)) return;
      remember(); X().pos[posKey(side())] = {}; sel = null; commit();
    };
    $('ov').addEventListener('pointerdown', drag); $('ov').addEventListener('keydown', keys);
    const hb = $('hBar'); let rot0 = true;
    hb.addEventListener('click', (e) => {
      const h = e.target.dataset.h; if (!sel) return;
      if (h === 'del') delPhoto();
      if (h === 'back') { remember(); const p = photo(sel); p.back = !p.back; commit(); }
      if (h === 'home') { remember(); delete posOf(side())[sel]; commit(); }
    });
    hb.addEventListener('input', (e) => {
      if (e.target.dataset.h !== 'rot') return;
      if (rot0) { remember(); rot0 = false; }
      const p = photo(sel), el = target(sel); p.rot = +e.target.value; stylePic(el, p); frameBox(boxOf(sel), el);
    });
    hb.addEventListener('change', (e) => {
      const h = e.target.dataset.h;
      if (h === 'rot') { rot0 = true; commit(); }
      if (h === 'shape') { remember(); photo(sel).shape = e.target.value; commit(); }
      if (h === 'font') { remember(); posOf(side())[sel] = Object.assign(spot(sel), { f: e.target.value }); commit(); }
    });
    const st = $('stage');
    st.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
    st.addEventListener('drop', (e) => { if (e.dataTransfer.files.length) { e.preventDefault(); addFiles(e.dataTransfer.files); } });
  }
  window.HAND = { init, apply, ready, check, draw, tab() { sel = null; drawFonts(); draw(); } };
})();
