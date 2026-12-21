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
      const title = smallest(sheet, (t) => t.startsWith(e.title) && t.length < e.title.length + 26);
      const kicker = smallest(sheet, (t) => t === e.kicker) || smallest(title || sheet, (t) => t.endsWith(e.kicker) && t.length < e.kicker.length + 4);
      const body = smallest(sheet, (t) => t.startsWith(e.bodyStart) && t.length > 60);
      if (!title || !body) { L.miss.push('행사' + (i + 1)); return; }
      let block = lca(lca(title, body), kicker);
      // 날짜까지 품도록 넓힌다(다른 행사를 품지 않는 데까지)
      block = widen(block, others.concat([ORIG.greetTitle, ORIG.newsTitle]), sheet);
      L.events.push({ block, title, kicker, body, d: e.d });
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

  function render(doc, data) {
    const M = LM_map(doc);
    M.sheet.innerHTML = M.pristine;
    const L = locate(M.sheet);
    M.miss = L.miss;
    const D = data || {};
    // 머리: 기간, 주 이름, 영문 제목
    const pairs = [];
    if (D.range) pairs.push([new RegExp(ORIG.range.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), D.range]);
    if (D.label != null) {
      pairs.push([new RegExp(ORIG.label, 'g'), D.label]);
      const short = (D.label.match(/^\d+월\s*\d+주/) || [''])[0];
      if (short) pairs.push([/12월\s*4주/g, short]);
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
      const S = slots(L.events, evs.length, relocator(['title', 'kicker', 'body']));
      S.forEach((s, i) => fillEvent(s, evs[i].e, evs[i].free));
    }
    // 공지
    if (L.notices.length) {
      const src = L.notices[0];
      const prefix = (txt(src.text).match(/^[*※·•]\s*/) || [''])[0];
      const S = slots(L.notices, (D.notices || []).length, relocator(['text']));
      S.forEach((s, i) => setPlain(s.text, prefix + (D.notices[i].text || '')));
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
