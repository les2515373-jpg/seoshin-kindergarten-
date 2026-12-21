// 가정통신문 만들기: 디자인(듀엣 예시)에 글을 채워 넣는 엔진.
// 예시들은 모두 25안 크리스마스호 원문으로 채워져 있어서, 그 원문 글자를 찾아 칸 자리를 알아낸다.
//   LM.map(doc)            디자인 문서에서 칸 자리를 찾는다(한 번).
//   LM.render(doc, data)   원래 모습으로 되돌린 뒤 글을 채운다.
//   LM.check(doc)          한 장을 넘는지, 넘친 묶음을 돌려준다.
(function () {
  const W = ['일', '월', '화', '수', '목', '금', '토'];

  // 25안 원문
  const ORIG = {
    range: '2026. 12. 21 ~ 2027. 1. 2',
    label: '12월 4주~마지막 주',
    events: [
      { d: [12, 21, 1], kicker: '유아교육진흥원', title: '실내체험관 나들이', bodyStart: '설레는 크리스마스 주간이' },
      { d: [12, 22, 2], kicker: '반짝반짝 크리스마스', title: '매직&벌룬 아트쇼', bodyStart: '우리 서신 친구들을 위한 특별한 공연' },
      { d: [12, 24, 4], kicker: '해피 크리스마스 파티', title: '달콤쿠킹데이', bodyStart: '크리스마스의 달콤한 행복을' },
    ],
    notice: '소방대피 훈련',
    newsTitle: '겨울 자율등원기간',
    newsBodyStart: '겨울 자율등원 기간 동안',
    greetTitle: '안녕, 2026! 정말 고마웠어.',
    greetBodyStart: '안녕하세요! 한 해의 마지막 장을',
  };

  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const txt = (el) => norm(el.textContent);

  // 글자가 들어 있는 가장 작은 요소
  function smallest(root, pred) {
    let best = null;
    for (const el of root.querySelectorAll('*')) {
      if (el.closest('svg') || el.tagName === 'STYLE' || el.tagName === 'SCRIPT') continue;
      if (!pred(txt(el), el)) continue;
      if (!best || best.contains(el)) best = el;
    }
    return best;
  }
  function all(root, pred) {   // 조건에 맞는 가장 작은 요소들(서로 겹치지 않게)
    const hits = [...root.querySelectorAll('*')].filter((el) => !el.closest('svg') && pred(txt(el), el));
    return hits.filter((el) => !hits.some((o) => o !== el && el.contains(o)));
  }
  function lca(a, b) {
    if (!a) return b; if (!b) return a;
    let x = a; while (x && !x.contains(b)) x = x.parentElement; return x;
  }
  // 다른 묶음 글자를 품지 않는 한에서 위로 넓힌다
  function widen(el, stopTexts, limit) {
    let x = el;
    while (x.parentElement && x.parentElement !== limit) {
      const t = txt(x.parentElement);
      if (stopTexts.some((s) => t.includes(s))) break;
      x = x.parentElement;
    }
    return x;
  }

  LM_map.cache = new WeakMap();
  function LM_map(doc) {
    if (LM_map.cache.has(doc)) return LM_map.cache.get(doc);
    const sheet = doc.getElementById('sheet') || doc.body.firstElementChild;
    const M = { sheet, pristine: sheet.innerHTML, ok: [], miss: [] };
    LM_map.cache.set(doc, M);
    return M;
  }

  // 지금 DOM에서 칸 자리를 찾는다(render 때마다 원래 모습에서 다시 찾음)
  function locate(sheet) {
    const L = { events: [], notices: [], news: [], miss: [] };
    const titles = ORIG.events.map((e) => e.title);
    ORIG.events.forEach((e, i) => {
      const others = titles.filter((_, j) => j !== i);
      const body = smallest(sheet, (t) => t.startsWith(e.bodyStart) && t.length > 60);
      // 제목이 표지 목록이나 사진 이름표에 한 번 더 나오는 디자인: 본문과 가장 가까운 것이 진짜 제목, 나머지는 따라 바꾼다
      const near = (el) => (body ? lca(el, body).querySelectorAll('*').length : 0);
      const cand = all(sheet, (t) => t.startsWith(e.title) && t.length < e.title.length + 26).sort((a, b) => near(a) - near(b));
      const title = cand[0];
      const kicker = smallest(sheet, (t) => t === e.kicker) || smallest(title || sheet, (t) => t.endsWith(e.kicker) && t.length < e.kicker.length + 4);
      if (!title || !body) { L.miss.push('행사' + (i + 1)); return; }
      let block = lca(lca(title, body), kicker);
      // 날짜까지 품도록 넓힌다(다른 행사를 품지 않는 데까지)
      const stop = others.concat([ORIG.greetTitle, ORIG.newsTitle]), hasDay = (b) => new RegExp(`(^|\\D)${e.d[1]}(\\D|$)`).test(txt(b).replace(txt(body), ''));
      const tight = widen(block, stop.concat([ORIG.notice, 'SEO SHIN', ORIG.range]), sheet);   // 공지·원 이름은 되도록 품지 않는다
      block = hasDay(tight) ? tight : widen(block, stop, sheet);
      const echo = cand.slice(1).map((el) => ({ el, row: widen(el, others.concat([ORIG.greetTitle, ORIG.newsTitle, ORIG.notice, 'SEO SHIN', ORIG.range, e.bodyStart]), sheet) }));
      L.events.push({ block, title, kicker, body, d: e.d, echo });
    });
    // 공지 띠
    const nt = smallest(sheet, (t) => t.includes(ORIG.notice) && t.length < 40);
    if (nt) {
      let pill = nt;
      while (pill.parentElement && pill.parentElement !== sheet && txt(pill.parentElement) === txt(nt)) pill = pill.parentElement;
      L.notices.push({ block: pill, text: nt });
    }
    // 서신 소식
    const nTitle = smallest(sheet, (t) => t.startsWith(ORIG.newsTitle) && t.length < 45);
    const nBody = smallest(sheet, (t) => t.startsWith(ORIG.newsBodyStart));
    if (nTitle && nBody) {
      const block = lca(nTitle, nBody);
      // 제목과 기간이 따로 떨어진 디자인
      let date = null;
      if (!txt(nTitle).includes('12월 28일')) date = smallest(block, (t) => t.startsWith('12월 28일') && t.length < 30);
      L.news.push({ block, title: nTitle, body: nBody, date });
    } else L.miss.push('서신 소식');
    // 소식 끝맺음 한 줄(반짝이는 새해, 1월 6일(수)에 ...)
    L.tail = smallest(sheet, (t) => t.startsWith('반짝이는 새해') && t.includes('반갑게') && t.length < 70);
    L.greetTitle = smallest(sheet, (t) => t === ORIG.greetTitle);
    if (!L.greetTitle) {   // 여러 줄로 쪼갠 제목(예: 안녕, / 2026! / 고마웠어)
      const nos = (t) => t.replace(/\s/g, '');
      const g = smallest(sheet, (t) => nos(t).startsWith('안녕,2026!') && nos(t).length < 20);
      if (g) { const kids = [...g.children]; if (kids.length > 1) { kids.slice(1).forEach((k) => { k.remove(); }); } L.greetTitle = kids[0] || g; }
    }
    L.greetBody = smallest(sheet, (t) => t.startsWith(ORIG.greetBodyStart));
    if (!L.greetTitle) L.miss.push('인사 제목');
    if (!L.greetBody) L.miss.push('인사말');
    return L;
  }

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // 본문: **강조**는 원래 형광펜 모양으로, 줄바꿈은 <br>
  function setRich(el, text, emStyle, boldStyle) {
    const html = esc(text || '').replace(/\*\*(.+?)\*\*/g, (_, m) => `<span style="${emStyle || 'font-weight:700'}">${m}</span>`).replace(/\n/g, '<br>');
    el.innerHTML = html;
  }
  function emStyleOf(el) {
    const s = el.querySelector('span[style],b,strong');
    return s ? (s.getAttribute('style') || 'font-weight:700') : '';
  }
  // 요소 안 글자 조각 바꾸기(꾸밈은 그대로)
  function replaceInText(root, pairs, skip) {
    const tw = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = []; while (tw.nextNode()) nodes.push(tw.currentNode);
    for (const n of nodes) {
      if (skip && skip.some((s) => s && s.contains(n))) continue;
      let v = n.nodeValue, changed = false;
      for (const [re, to] of pairs) { const nv = v.replace(re, to); if (nv !== v) { v = nv; changed = true; } }
      if (changed) n.nodeValue = v;
    }
  }
  function setPlain(el, text, keep) {   // 가장 긴 글자 조각에 넣고 나머지 글자는 지운다(꾸밈 유지). keep 안 글자는 그대로
    const tw = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = []; while (tw.nextNode()) if (norm(tw.currentNode.nodeValue) && !(keep && keep !== el && keep.contains(tw.currentNode))) nodes.push(tw.currentNode);
    if (!nodes.length) { el.textContent = text; return; }
    const main = nodes.reduce((a, b) => (norm(b.nodeValue).length > norm(a.nodeValue).length ? b : a));
    for (const n of nodes) if (n !== main) n.nodeValue = '';
    main.nodeValue = text;
  }
  function setLines(el, text) {   // 줄바꿈이 있는 제목
    if (!/\n/.test(text)) { setPlain(el, text); return; }
    el.innerHTML = esc(text).replace(/\n/g, '<br>');
  }

  function dateParts(iso) {
    if (!iso) return null;
    const d = new Date(iso + 'T00:00:00'); if (isNaN(d)) return null;
    return { m: d.getMonth() + 1, d: d.getDate(), w: W[d.getDay()] };
  }
  function datePairs(o, n) {
    const [om, od] = o; const ow = W[(o[2] + 0) % 7];
    if (!n) return [[new RegExp(`${om}\\.${od}|\\(${ow}\\)|${ow}요일|\\b${od}\\b|${om}월`, 'g'), '']];
    return [
      [new RegExp(`\\b${om}\\.${od}\\b`, 'g'), `${n.m}.${n.d}`],
      [new RegExp(`${om}월\\s*${od}일`, 'g'), `${n.m}월 ${n.d}일`],
      [new RegExp(`\\(${ow}\\)`, 'g'), `(${n.w})`],
      [new RegExp(`\\[${ow}\\]`, 'g'), `[${n.w}]`],
      [new RegExp(`(·\\s*)${ow}(\\s*)$`), `$1${n.w}$2`],
      [new RegExp(`${ow}요일`, 'g'), `${n.w}요일`],
      [new RegExp(`^${od}$`), `${n.d}`],
      [new RegExp(`${om}월`, 'g'), `${n.m}월`],
      [new RegExp(`^\\s*${ow}\\s*$`), n.w],
    ];
  }

  function fillEvent(slot, ev, isFree) {
    const skip = [slot.title, slot.kicker, slot.body];
    if (isFree || !ev.date) {
      // 날짜 자리 숨기기: 블록 안에서 제목·작은 제목·본문을 품지 않은 날짜 조각들
      for (const el of slot.block.querySelectorAll('*')) {
        if (skip.some((s) => s && (s === el || el.contains(s) || s.contains(el)))) continue;
        if (/^\(?[일월화수목금토]\)?$|^\d{1,2}(\.\d{1,2})?( \([일월화수목금토]\))?$|요일$/.test(txt(el)) && !el.querySelector('*:not(br)')) el.style.visibility = 'hidden';
      }
    } else replaceInText(slot.block, datePairs(slot.d, dateParts(ev.date)), skip);
    // 작은 제목이 날짜와 한 줄에 붙은 디자인
    const ok = (ORIG.events.find((e) => e.d === slot.d) || {}).kicker;
    const oi = ORIG.events.findIndex((e) => e.d === slot.d);
    if (oi >= 0) replaceInText(slot.block, [[new RegExp('^(' + NAMES[oi][0].source + ')(?=\\.txt$)'), String(ev.title || '새 소식').replace(/[\s‘’◡]+/g, '')]], skip);   // 창 이름(나들이.txt)
    if (ok) replaceInText(slot.block, [[ev.kicker ? ok : new RegExp('\\s*·?\\s*' + ok), ev.kicker || '']], skip);
    const inner = slot.kicker && slot.title.contains(slot.kicker) && slot.kicker !== slot.title;
    if (ev.title) setPlain(slot.title, ev.title, slot.kicker); else if (!inner) slot.title.style.display = 'none';
    if (slot.kicker) {
      const pre = inner ? (txt(slot.kicker).match(/^[\/·\-]\s*/) || [''])[0] : '';
      if (ev.kicker) setPlain(slot.kicker, pre + ev.kicker); else slot.kicker.style.display = 'none';
    }
    setRich(slot.body, ev.body, slot.em);
    if (!ev.body) slot.body.style.display = 'none';
  }

  // 묶음을 n개로: 원래 자리를 차례로 쓰고, 모자라면 마지막 자리 뒤에 복제, 남으면 숨김
  function slots(list, n, relocate) {
    const out = [];
    for (let i = 0; i < n; i++) {
      if (i < list.length) { out.push(list[i]); continue; }
      const src = list[(i % list.length)], last = out[out.length - 1];
      const clone = src.block.cloneNode(true);
      last.block.after(clone);
      out.push(relocate(src, clone));
    }
    for (let i = n; i < list.length; i++) list[i].block.style.display = 'none';
    return out;
  }
  // 복제한 블록 안에서 같은 칸을 찾는다(경로로)
  function pathOf(root, el) { const p = []; while (el && el !== root) { p.unshift([...el.parentElement.children].indexOf(el)); el = el.parentElement; } return p; }
  function byPath(root, p) { let x = root; for (const i of p) x = x && x.children[i]; return x; }
  function relocator(keys) {
    return (src, clone) => {
      const r = { block: clone, d: src.d, em: src.em };
      for (const k of keys) r[k] = src[k] ? (src[k] === src.block ? clone : byPath(clone, pathOf(src.block, src[k]))) : null;
      return r;
    };
  }

  // ── 디자인에만 따로 적힌 옛 글(표지 날짜, 노선도, "12월 넷째 주" 같은 꾸밈말) ──
  // 날짜·요일·주는 저절로 바꾸고, D.deco[원래 글]에 적은 것이 있으면 그것을 쓴다. M.deco 로 목록을 돌려주어 화면에서 고치게 한다.
  const OLD = /12\.\s?2\d|12월|2026|2027|\bDEC|christmas|크리스마스|나들이|아트쇼|쿠킹|훈련|자율등원|겨울|1\.6/i;
  const NAMES = [[/실내체험관 나들이|나들이/], [/매직&벌룬 아트쇼|아트쇼/], [/달콤쿠킹데이( ‘◡’)?|쿠킹데이/]];
  const EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const NTH = ['', '첫째', '둘째', '셋째', '넷째', '다섯째'];
  function oldTexts(sheet) {
    const tw = sheet.ownerDocument.createTreeWalker(sheet, NodeFilter.SHOW_TEXT), out = [];
    while (tw.nextNode()) {
      const n = tw.currentNode, o = norm(n.nodeValue), svg = n.parentElement.closest('svg');
      if (!o || /^(STYLE|SCRIPT)$/.test(n.parentElement.tagName)) continue;
      if (o === ORIG.range || o.includes(ORIG.label) || /12월\s*4주|merry christmas/i.test(o)) continue;   // 머리 칸에서 바꾸는 글
      if (OLD.test(o) || (svg ? /^[1-3]\d$/ : /^[1-9]\d?$/).test(o)) out.push({ n, o, raw: n.nodeValue });
    }
    return out;
  }
  function autoOld(o, D, nums) {
    const evs = D.events || [], first = dateParts((evs.find((e) => e.date) || {}).date);
    const rm = String(D.range || '').match(/(\d{4})\D+(\d{1,2})/), lm = String(D.label || '').match(/(\d{1,2})월\s*(\d)주/);
    const m = lm ? +lm[1] : rm ? +rm[2] : first && first.m, w = lm && +lm[2], y = rm && rm[1];
    if (/^\d+$/.test(o)) return nums.includes('12') ? (o === '12' && m ? String(m) : o === '4' && w ? String(w) : o) : o;
    const half = String(D.range || '').split('~');
    if (/^2026\. 12\. 21$/.test(o)) return half[0].trim() || o;
    if (/^~ 2027\. 1\. 2$/.test(o)) return half[1] ? '~ ' + half[1].trim() : '';
    if (/^12\.21 ~ 1\.2$/.test(o)) return String(D.range || '').replace(/\d{4}\.\s*/g, '').replace(/(\d)\.\s+(\d)/g, '$1.$2');
    let v = o, gone = false;
    ORIG.events.forEach((e, i) => {
      const day = new RegExp(`12\\.${e.d[1]}|12월 ${e.d[1]}일`), name = NAMES[i][0];
      if (!day.test(v) && !name.test(v)) return;
      const ev = evs[i], n = ev && dateParts(ev.date); if (!ev) { gone = true; return; }
      if (n) v = v.replace(new RegExp(`12\\.${e.d[1]}`), `${n.m}.${n.d}`).replace(`12월 ${e.d[1]}일`, `${n.m}월 ${n.d}일`).replace(`(${W[e.d[2]]})`, `(${n.w})`).replace(new RegExp(`^${W[e.d[2]]}(?= · )`), n.w);
      if (!ev.title.startsWith(e.title)) v = v.replace(name, () => (/\.txt$/.test(o) ? ev.title.replace(/[\s‘’◡]+/g, '') : ev.title));
      v = v.replace(e.kicker, ev.kicker || '');
    });
    if (gone) return '';
    if (/12\.23|훈련/.test(v)) {   // 공지 날짜
      const t = ((D.notices || [])[0] || {}).text; if (!t) return '';
      const q = t.match(/(\d{1,2})월\s*(\d{1,2})일(?:\s*\(([일월화수목금토])\))?/), rest = t.split(':').slice(1).join(':').trim() || t;
      if (!q && /12\.23/.test(v)) return '';
      v = v.replace('12.23', q ? `${q[1]}.${q[2]}` : '').replace('(수)', q && q[3] ? `(${q[3]})` : '').replace('훈련', rest).trim();
    }
    if (y) v = v.replace('2026', y);
    if (m) v = v.replace(/12월/g, m + '월').replace(/\bDECEMBER\b/g, EN[m - 1].toUpperCase()).replace(/\bDEC\b/g, EN[m - 1].slice(0, 3).toUpperCase()).replace(/^(\d{4})\.12(?=\D|$)/, `$1.${m}`).replace(/\((\d{4})\.12\.4\)/, `($1.${m}.${w || 1})`);
    if (w) v = v.replace(/넷째/g, NTH[w] || w + '째').replace(/WEEK 4/g, 'WEEK ' + w).replace(/\bW4\b/g, 'W' + w);
    if (first && /^\d{4}\.\d+\.21$/.test(v)) v = v.replace(/21$/, first.d);
    return v;
  }
  const hidden = (el) => { for (let q = el; q && q.style; q = q.parentElement) if (q.style.display === 'none') return true; return false; };   // 뺀 칸 안의 글
  function fillOlds(olds, D, newsBox) {
    const list = [], live = olds.filter((x) => {
      const el = x.n.parentElement; if (!x.n.isConnected || x.n.nodeValue !== x.raw || hidden(el) || el.closest('[data-lmr],[data-lme]')) return false;
      const box = el.closest('[data-lm]'); if (!box || /^(greet|newsHead)/.test(box.dataset.lm)) return true;
      // 칸 안: 날짜는 이미 바꾸었으니 옛 이름과 소식 달력 숫자만
      return /나들이|아트쇼|쿠킹|자율등원|크리스마스/.test(x.o) || (/^\d+$/.test(x.o) && box === newsBox);
    });
    const nums = live.map((x) => x.o);
    for (const x of live) {
      const auto = autoOld(x.o, D, nums), mine = (D.deco || {})[x.o], v = mine != null ? mine : auto, el = x.n.parentElement;
      x.n.nodeValue = x.raw.replace(x.raw.trim(), () => v);
      if (!v && !norm(el.textContent)) el.style.visibility = 'hidden';
      if (!list.some((q) => q.o === x.o)) list.push({ o: x.o, v });
    }
    return list;
  }

  // 이름표: data-lm = 옮길 수 있는 칸, data-lmr = 중간제목(m)·소제목(s)·내용(b). 대제목(맨 위 큰 글씨)은 hand.js가 크기로 찾는다
  const tag = (el, name) => { if (name) el.dataset.lm = name; };
  const role = (s) => { for (const [k, r] of [['title', 'm'], ['date', 'm'], ['kicker', 's']]) if (s[k]) s[k].dataset.lmr = r; if (s.body) s.body.dataset.lmr = 'b'; };
  function render(doc, data) {
    const M = LM_map(doc);
    M.sheet.innerHTML = M.pristine;
    const L = locate(M.sheet);
    M.miss = L.miss;
    const olds = oldTexts(M.sheet);
    const D = data || {};
    // 머리: 기간, 주 이름, 영문 제목
    const pairs = [];
    if (D.range) pairs.push([new RegExp(ORIG.range.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), D.range]);
    if (D.label != null) {
      pairs.push([new RegExp(ORIG.label, 'g'), D.label]);
      const short = (D.label.match(/^\d+월\s*\d+주/) || [''])[0];
      if (short) pairs.push([/12월\s*4주/g, short]);
      const q = short.match(/(\d+)월\s*(\d)주/);   // 기간 뒤에 붙은 '· 12월 넷째 주'
      if (q && NTH[+q[2]]) pairs.push([/^(\s*\d{4}\..*·\s*)12월 넷째 주/, `$1${q[1]}월 ${NTH[+q[2]]} 주`]);
    }
    if (D.headline) {
      pairs.push([/Merry Christmas/g, D.headline]);
      pairs.push([/MERRY CHRISTMAS/g, D.headline.toUpperCase()]);
    }
    if (pairs.length) replaceInText(M.sheet, pairs);
    if (D.headline === '') for (const el of all(M.sheet, (t) => /^merry christmas$/i.test(t))) el.style.visibility = 'hidden';

    L.events.forEach((s) => { s.em = emStyleOf(s.body); });
    // 행사 + 자유 칸 (자유 칸은 행사 모양을 빌려 쓰고 날짜는 숨김)
    const evs = (D.events || []).map((e) => ({ e, free: false })).concat((D.free || []).map((e) => ({ e, free: true })));
    if (L.events.length) {
      L.events.forEach((s, i) => (s.echo || []).forEach(({ el, row }) => {   // 표지 목록 같은 곳의 같은 제목
        const ev = evs[i] && evs[i].e; if (!ev) { row.style.display = 'none'; return; }
        row.dataset.lme = '1';
        if (ev.date) replaceInText(row, datePairs(s.d, dateParts(ev.date)), [el]);
        setPlain(el, ev.title || '');
      }));
      const re = relocator(['title', 'kicker', 'body']);
      const S = slots(L.events, evs.length, (src, clone) => {
        const r = re(src, clone), n = smallest(clone, (t) => t.includes(ORIG.notice) && t.length < 40);   // 공지까지 복제되면 뺀다
        if (n && ![r.title, r.kicker, r.body].some((x) => x && x.contains(n))) n.remove();
        return r;
      });
      S.forEach((s, i) => { fillEvent(s, evs[i].e, evs[i].free); tag(s.block, evs[i].e.k); role(s); });
    }
    // 공지
    if (L.notices.length) {
      const src = L.notices[0];
      const prefix = (txt(src.text).match(/^[*※·•]\s*/) || [''])[0];
      const S = slots(L.notices, (D.notices || []).length, relocator(['text']));
      S.forEach((s, i) => { setPlain(s.text, prefix + (D.notices[i].text || '')); tag(s.block, D.notices[i].k); s.text.dataset.lmr = 'b'; });
    }
    // 서신 소식
    if (L.news.length) {
      L.news.forEach((s) => { s.em = emStyleOf(s.body); });
      L.tailIn = !!(L.tail && L.news[0].body.contains(L.tail));
      const S = slots(L.news, (D.news || []).length, relocator(['title', 'body', 'date']));
      S.forEach((s, i) => {
        const n = D.news[i];
        const lines = String(n.title || '').split('\n');
        if (s.date) {
          if (lines[0]) setPlain(s.title, lines[0]); else s.title.style.display = 'none';
          if (lines.length > 1) setPlain(s.date, lines.slice(1).join(' ')); else s.date.style.display = 'none';
        } else if (n.title) setLines(s.title, n.title); else s.title.style.display = 'none';
        setRich(s.body, (n.body || '') + (i === 0 && L.tailIn && n.tail ? '\n' + n.tail : ''), s.em);
        tag(s.block, n.k); role(s);
      });
      if (!(D.news || []).length) { // 소식이 없으면 '서신 소식' 머리까지 숨김
        const head = smallest(M.sheet, (t) => t === '서신 소식');
        if (head) { let box = head; while (box.parentElement && box.parentElement !== M.sheet && !txt(box.parentElement).includes(ORIG.greetTitle) && txt(box.parentElement).length < 30) box = box.parentElement; box.style.display = 'none'; }
      }
    }
    if (L.tail) {
      const t = (D.news && D.news[0] && D.news[0].tail) || '';
      if (L.tailIn) { /* 본문에 이어 붙였음 */ }
      else if (t) setRich(L.tail, t, emStyleOf(L.tail)); else L.tail.style.display = 'none';
    }
    if (L.greetTitle) { if (D.greetTitle) setPlain(L.greetTitle, D.greetTitle); else L.greetTitle.style.visibility = 'hidden'; }
    if (L.greetBody) setRich(L.greetBody, D.greetBody || '', emStyleOf(L.greetBody));
    // 손으로 옮길 수 있는 칸 이름표(hand.js). 인사는 제목과 글이 한 상자면 함께 움직인다
    let nh = smallest(M.sheet, (t) => t === '서신 소식');
    while (nh && nh.parentElement !== M.sheet && txt(nh.parentElement) === '서신 소식') nh = nh.parentElement;
    if (nh && !nh.closest('[data-lm]')) tag(nh, 'newsHead');
    const gb = L.greetTitle && L.greetBody && lca(L.greetTitle, L.greetBody);
    if (gb && gb !== M.sheet && !gb.closest('[data-lm]') && !gb.querySelector('[data-lm]')) tag(gb, 'greet');
    else for (const [el, n] of [[L.greetTitle, 'greetTitle'], [L.greetBody, 'greetBody']]) if (el && !el.closest('[data-lm]') && !el.querySelector('[data-lm]')) tag(el, n);
    if (nh) nh.dataset.lmr = 's';
    if (L.greetTitle) { L.greetTitle.dataset.lmr = 'm'; L.greetTitle.dataset.lmg = '1'; }
    if (L.greetBody) L.greetBody.dataset.lmr = 'b';
    M.deco = fillOlds(olds, D, L.news[0] && L.news[0].block);
    return M;
  }

  // 넘침 검사: 시트 밖으로 나간 요소, 스스로 잘린 상자
  function check(doc) {
    const M = LM_map(doc), sh = M.sheet, r = sh.getBoundingClientRect();
    const over = [];
    for (const el of sh.querySelectorAll('*')) {
      if (el.closest('svg') || !el.offsetParent) continue;
      if (!norm(el.textContent) || el.children.length > 3) continue;
      const b = el.getBoundingClientRect();
      if (b.height && (b.bottom > r.bottom + 4 || b.right > r.right + 4)) over.push(el);
      else if (el.ownerDocument.defaultView.getComputedStyle(el).overflow === 'hidden' && el.scrollHeight > el.clientHeight + 3) over.push(el);
    }
    return { over: over.length > 0, els: over, miss: M.miss };
  }

  // 1면 색·글꼴 뽑기(2면 짝 만들 때)
  function palette(doc) {
    const M = LM_map(doc), sh = M.sheet, g = (el) => el && doc.defaultView.getComputedStyle(el);
    const L = locate(sh);
    const s = g(sh), gt = g(L.greetTitle), et = g(L.events[0] && L.events[0].title), kt = g(L.events[0] && L.events[0].kicker);
    const em = L.events[0] && L.events[0].body.querySelector('span[style]');
    const emBg = em ? (em.style.background || em.style.backgroundColor || '') : '';
    const hl = (emBg.match(/#[0-9a-f]{3,6}|rgba?\([^)]*\)/gi) || []).pop() || '';
    return {
      bg: s.backgroundColor, ink: s.color, font: s.fontFamily,
      main: gt ? gt.color : s.color, head: gt ? gt.fontFamily : s.fontFamily,
      accent: et ? et.color : s.color, sub: kt ? kt.color : s.color, hl,
    };
  }

  window.LM = { map: LM_map, render, check, palette, ORIG, W };
})();
