// 가정통신문 만들기 화면
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'lm.draft.v1';
  const DS = window.LM_DESIGNS;
  const byId = (id) => DS.items.find((x) => x.id === id) || DS.items[0];

  // 처음 예시 글: 25안 크리스마스호 원문(디자인들이 이 글로 만들어져 있음)
  const DEF1 = {
    range: '2026. 12. 21 ~ 2027. 1. 2', label: '12월 4주~마지막 주', headline: 'Merry Christmas',
    events: [
      { date: '2026-12-21', kicker: '유아교육진흥원', title: '실내체험관 나들이', body: '설레는 크리스마스 주간이 시작되는 월요일, **우리 강물, 바다, 하늘 반 친구들에게 반짝이는 즐거움을 선물하고자 익산에 위치한 유아교육진흥원 실내체험관으로 특별한 나들이를 다녀옵니다.**\n테마별 체험관에서 다양한 과학 원리를 호기심 가득한 눈으로 살펴보고, 친구들과 역할 놀이로 이야기를 만들며, 신나게 몸을 움직이고 상상을 펼쳐보는 풍성한 놀이 시간을 보내고 오겠습니다.' },
      { date: '2026-12-22', kicker: '반짝반짝 크리스마스', title: '매직&벌룬 아트쇼', body: '우리 서신 친구들을 위한 특별한 공연! **알록달록한 풍선이 순식간에 멋진 작품으로 변신하고, 눈을 뗄 수 없는 환상적인 마술이 펼쳐지는 시간** 속에서 우리 아이들의 웃음꽃이 활짝 피어날 예정입니다. 원내에서 즐겁게 관람하며, 우리 서신 친구들에게 크리스마스의 설렘과 동심을 가득 채우는 즐거운 선물 같은 하루를 보내겠습니다.' },
      { date: '2026-12-24', kicker: '해피 크리스마스 파티', title: '달콤쿠킹데이 ‘◡’', body: '크리스마스의 달콤한 행복을 직접 만들어보는 시간을 준비했어요. 시냇물반의 「딸바 눈사람 산타」, 샘물반의 「코 빨간 루돌프는 4살」, 강물반의 「크리스마스 토스트 아트」, 바다반의 「크리스마스에 만난 달콤한 루돌프」, 하늘반의 「크리스마스 과자집」까지\n**달콤한 향기가 교실에 가득 찰 무렵 우리 아이들을 위해 먼 길을 달려온 반가운 손님, 서신 산타도 깜짝 방문할 예정입니다.**' },
    ],
    notices: [{ text: '12월 23일(수) : 소방대피 훈련 진행' }],
    news: [{ title: '겨울 자율등원기간\n12월 28일(월) ~ 1월 5일(화)', body: '겨울 자율등원 기간 동안 한 해를 마무리하며, 가정에서 우리 아이들과 따뜻하고 포근한 연말연시 보내시길 바랍니다. 어린이집에서 함께하는 친구들과도 변함없이 안전하고 즐거운 하루를 이어가겠습니다.', tail: '반짝이는 새해, **1월 6일(수)**에 건강한 모습으로 다시 만나 반갑게 인사해요! ‘◡’' }],
    free: [],
    greetTitle: '안녕, 2026! 정말 고마웠어.',
    greetBody: '안녕하세요! 한 해의 마지막 장을 함께 넘기는 12월 넷째 주, 서신어린이집입니다. ‘◡’ 요즘 우리 아이들은 ‘크리스마스’라는 말만 들어도 눈을 반짝이며 저마다의 소원을 속삭입니다. 봄날 낯선 교실 앞에서 엄마 손을 꼭 잡던 아이들이, 이제는 친구의 손을 먼저 잡아 주는 다정한 모습으로 한 해를 마무리하고 있습니다. 키가 자란 만큼 마음도 함께 자란 2026년, 그 모든 순간을 믿고 함께해 주신 부모님께 진심으로 감사드립니다. 아이들이 손꼽아 기다려 온 이번 주도 설렘과 웃음으로 가득 채워 가겠습니다. 아이들의 반짝이는 마음이 가정 안에도 포근하게 퍼지기를 바라며, 따뜻하고 행복한 연말 보내세요. 메리 크리스마스 & 해피 뉴 이어!',
  };
  const DEF2 = {
    top: '부모 배움 노트 · 가정통신문 2쪽',
    topic: '이번 주 주제 · 아이가 "싫어!"라고 할 때',
    key: '"싫어!"는 **내 생각이 생겼어요**라는 말이에요',
    whyTitle: '왜 그럴까요?',
    why: '두세 살 무렵 아이는 엄마 아빠와 내가 서로 다른 사람이라는 걸 알아 가요. 그래서 무엇이든 스스로 정하고 싶어 하고, 그 마음을 가장 짧게 꺼내는 말이 "싫어"예요. 고집이 세진 게 아니라 마음이 자라는 중이라고 봐 주세요.',
    tipsTitle: '이렇게 해 보세요',
    tips: [
      { icon: '손', title: '둘 중에 고르게 해 주세요', text: '"옷 입자" 대신 "빨간 옷 입을까, 파란 옷 입을까?" 하고 물으면 아이는 스스로 정했다고 느껴요.' },
      { icon: '말풍선', title: '마음부터 말로 받아 주세요', text: '"더 놀고 싶었구나." 이 한마디에 울음이 한결 빨리 잦아들어요.' },
      { icon: '시계', title: '끝나는 때를 미리 알려 주세요', text: '"긴 바늘이 6에 오면 정리하자." 미리 말해 두면 실랑이가 줄어요.' },
    ],
    saysTitle: '오늘 저녁 해 볼 말',
    says: [{ text: '그렇게 하고 싶었구나.' }, { text: '이거 할래, 저거 할래? 네가 골라 봐.' }],
    ref: '',
  };
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // 칸 짜임
  const F1 = [
    { title: '② 머리', fields: [['range', '기간'], ['label', '주 이름'], ['headline', '영문 큰 글씨 (있는 디자인만, 비우면 숨겨요)']] },
    { list: 'events', title: '행사', one: '행사', min: 0, blank: () => ({ date: '', kicker: '', title: '', body: '' }),
      fields: [['date', '날짜', 'date'], ['kicker', '작은 제목'], ['title', '제목'], ['body', '내용', 'area']] },
    { list: 'notices', title: '공지 한 줄', one: '공지', blank: () => ({ text: '' }), fields: [['text', '한 줄 (예: 1월 6일(수) : 소방대피 훈련)']] },
    { list: 'news', title: '서신 소식', one: '소식', blank: () => ({ title: '', body: '' }),
      fields: [['title', '제목 (두 번째 줄에 기간을 적어요)', 'area2'], ['body', '내용', 'area'], ['tail', '끝맺음 한 줄 (첫 소식에만, 비우면 숨겨요)', 'first']] },
    { list: 'free', title: '자유 칸', one: '자유 칸', note: '날짜 없이 행사 모양을 빌려 쓰는 칸이에요.', blank: () => ({ kicker: '', title: '', body: '' }),
      fields: [['kicker', '작은 제목'], ['title', '제목'], ['body', '내용', 'area']] },
    { title: '인사', fields: [['greetTitle', '인사 제목'], ['greetBody', '인사말', 'area']] },
  ];
  const F2 = [
    { title: '② 머리', fields: [['top', '맨 위 한 줄 (날짜·호수)'], ['topic', '이번 주 주제'], ['key', '핵심 한 문장 (크게 나와요)', 'area2']] },
    { title: '설명', fields: [['whyTitle', '작은 제목'], ['why', '내용', 'area']] },
    { list: 'tips', title: '실천 카드', one: '카드', head: 'tipsTitle', blank: () => ({ icon: '', title: '', text: '' }),
      fields: [['icon', '그림', 'icon'], ['title', '제목'], ['text', '설명', 'area']] },
    { list: 'says', title: '해 볼 말', one: '말', head: 'saysTitle', blank: () => ({ text: '' }), fields: [['text', '한마디']] },
    { title: '참고', fields: [['ref', '참고 자료 (출처를 확인한 것만, 비우면 숨겨요)']] },
  ];

  let started = false;
  let S = null;   // { design, lay, tab, d1, d2 }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* 저장 공간 없음 */ } };
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) { S = null; }
    if (!S || !S.d1) S = { design: 'NLXmas', lay: 'note', tab: 1, d1: clone(DEF1), d2: clone(DEF2) };
    if (!DS.items.some((x) => x.id === S.design)) S.design = 'NLXmas';
    named();
  }

  // 칸마다 바뀌지 않는 이름(k): 순서를 바꾸거나 빼도 손으로 옮긴 자리가 그 칸을 따라간다
  function named() {
    for (const l of [S.d1.events, S.d1.notices, S.d1.news, S.d1.free, S.d2.tips, S.d2.says]) for (const it of l || []) if (!it.k) it.k = 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // ── 글 칸 그리기 ─────────────────────────────
  function fieldHTML(path, [k, label, kind], val, idx) {
    const id = 'f_' + path.replace(/\W/g, '_');
    if (kind === 'first' && idx > 0) return '';
    if (kind === 'icon') {
      const names = Object.keys(window.LM_ICONS);
      return `<label>${esc(label)}</label><div class="tip-ic" data-path="${path}">
        <button type="button" data-ic="" aria-pressed="${!val}" title="번호">1</button>
        ${names.map((n) => `<button type="button" data-ic="${esc(n)}" aria-pressed="${val === n}" title="${esc(n)}" aria-label="${esc(n)}"><svg viewBox="0 0 40 40" width="26" height="26" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${window.LM_ICONS[n]}</svg></button>`).join('')}</div>`;
    }
    const v = esc(val || '');
    if (kind === 'area' || kind === 'area2' || kind === 'first') return `<label for="${id}">${esc(label)}</label><textarea id="${id}" data-path="${path}" ${kind === 'area2' || kind === 'first' ? 'style="min-height:58px"' : ''}>${v}</textarea>`;
    if (kind === 'date') return `<label for="${id}">${esc(label)}</label><input type="date" id="${id}" data-path="${path}" value="${v}">`;
    return `<label for="${id}">${esc(label)}</label><input id="${id}" data-path="${path}" value="${v}">`;
  }
  function drawForm(side) {
    const F = side === 1 ? F1 : F2, D = side === 1 ? S.d1 : S.d2, box = $(side === 1 ? 'form1' : 'form2');
    box.innerHTML = F.map((sec, si) => {
      if (!sec.list) return `<section class="sec"><header><h2>${esc(sec.title)}</h2></header>${sec.fields.map((f) => fieldHTML(f[0], f, D[f[0]])).join('')}</section>`;
      const arr = D[sec.list] || [];
      return `<section class="sec" data-list="${sec.list}"><header><h2>${esc(sec.title)}</h2><span class="tiny">${arr.length}개</span></header>
        ${sec.note ? `<p class="tiny" style="margin:2px 0 0">${esc(sec.note)}</p>` : ''}
        ${sec.head ? fieldHTML(sec.head, [sec.head, '묶음 제목'], D[sec.head]) : ''}
        ${arr.map((it, i) => `<div class="item"><div class="bar"><b>${esc(sec.one)} ${i + 1}</b>
          <button class="ib" type="button" data-mv="${sec.list}:${i}:-1" ${i === 0 ? 'disabled' : ''} aria-label="위로">↑</button>
          <button class="ib" type="button" data-mv="${sec.list}:${i}:1" ${i === arr.length - 1 ? 'disabled' : ''} aria-label="아래로">↓</button>
          <button class="ib" type="button" data-cp="${sec.list}:${i}">복사</button>
          <button class="ib del" type="button" data-rm="${sec.list}:${i}">빼기</button></div>
          ${sec.fields.map((f) => fieldHTML(`${sec.list}.${i}.${f[0]}`, f, it[f[0]], i)).join('')}</div>`).join('')}
        <button class="add" type="button" data-add="${sec.list}:${si}">+ ${esc(sec.one)} 더하기</button></section>`;
    }).join('') + (side === 1 ? '<p class="tiny">**두 별표** 사이에 쓴 글은 그 디자인의 형광펜 모양으로 나와요. 빈 칸은 저절로 숨어요.</p>' : '<p class="tiny">**두 별표** 사이 글은 형광펜으로 나와요.</p>');
  }
  // 이 디자인에만 따로 적힌 글(표지 날짜, 꾸밈말). 비우면 숨긴다
  let decoKey = '';
  function drawDeco(list) {
    let box = $('deco'); if (!box) { box = document.createElement('section'); box.id = 'deco'; box.className = 'sec'; }
    if (box.parentElement !== $('form1')) $('form1').append(box);
    box.hidden = !list.length;
    const key = S.design + list.map((x) => x.o).join('|');
    if (key !== decoKey || !box.children.length) {
      decoKey = key;
      box.innerHTML = `<header><h2>이 디자인에만 있는 글</h2><span class="tiny">${list.length}개</span></header><p class="tiny" style="margin:2px 0 0">그림이나 표지에 따로 적힌 글이에요. 날짜는 저절로 바뀌지만 한 번 확인해 주세요. 비우면 숨겨요.</p>
        <div class="decos">${list.map((x) => `<input data-deco="${esc(x.o)}" aria-label="원래 글: ${esc(x.o)}">`).join('')}</div>`;
    }
    for (const i of box.querySelectorAll('[data-deco]')) if (i !== document.activeElement) { const x = list.find((q) => q.o === i.dataset.deco); if (x) i.value = x.v; }
  }
  $('form1').addEventListener('input', (e) => {
    const o = e.target.dataset.deco; if (o == null) return;
    S.deco = S.deco || {}; (S.deco[S.design] = S.deco[S.design] || {})[o] = e.target.value; save(); later(1);
  });
  function setPath(D, path, v) {
    const p = path.split('.'); let o = D;
    for (let i = 0; i < p.length - 1; i++) o = o[p[i]];
    o[p[p.length - 1]] = v;
  }
  function getPath(D, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), D); }
  function onForm(side) {
    const box = $(side === 1 ? 'form1' : 'form2'), F = side === 1 ? F1 : F2;
    const D = () => (side === 1 ? S.d1 : S.d2);
    box.addEventListener('input', (e) => {
      const p = e.target.dataset.path; if (!p) return;
      setPath(D(), p, e.target.value); save(); later(side);
    });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const d = D();
      if (b.dataset.ic != null) {
        const p = b.parentElement.dataset.path; setPath(d, p, b.dataset.ic);
        for (const x of b.parentElement.children) x.setAttribute('aria-pressed', x === b);
        save(); later(side); return;
      }
      if (b.dataset.add) {
        const [list, si] = b.dataset.add.split(':'); const arr = d[list] = d[list] || [];
        const it = F[+si].blank();
        if (list === 'events' && arr.length && arr[arr.length - 1].date) {
          const t = new Date(arr[arr.length - 1].date + 'T00:00:00'); t.setDate(t.getDate() + 1);
          it.date = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
        }
        arr.push(it); named(); redraw(side, list, arr.length - 1); return;
      }
      if (b.dataset.rm) {
        const [list, i] = b.dataset.rm.split(':'); const arr = d[list];
        const it = arr[+i]; const has = Object.entries(it).some(([k, v]) => k !== 'k' && String(v || '').trim());
        if (has && !confirm('이 칸을 뺄까요? 쓴 글도 같이 지워져요.')) return;
        arr.splice(+i, 1); redraw(side, list); return;
      }
      if (b.dataset.mv) {
        const [list, i, dir] = b.dataset.mv.split(':'); const arr = d[list], j = +i + +dir;
        [arr[+i], arr[j]] = [arr[j], arr[+i]]; redraw(side, list, j); return;
      }
      if (b.dataset.cp) {
        const [list, i] = b.dataset.cp.split(':');
        copy(itemText(list, d[list][+i]), '이 칸 글을 복사했어요. 캔바 글상자에 붙여 넣으세요.');
      }
    });
  }
  function redraw(side, list, focusIdx) {
    save(); drawForm(side); now(side);
    if (focusIdx != null) {
      const el = $(side === 1 ? 'form1' : 'form2').querySelector(`[data-path^="${list}.${focusIdx}."]`);
      if (el) { el.closest('.item').scrollIntoView({ block: 'nearest' }); if (el.focus) el.focus({ preventScroll: true }); }
    }
  }

  // ── 글 복사 ─────────────────────────────
  const plain = (s) => String(s || '').replace(/\*\*(.+?)\*\*/g, '$1');
  function dateLabel(iso) {
    if (!iso) return ''; const d = new Date(iso + 'T00:00:00'); if (isNaN(d)) return '';
    return `${d.getMonth() + 1}월 ${d.getDate()}일(${LM.W[d.getDay()]})`;
  }
  function itemText(list, it) {
    if (list === 'events') return [dateLabel(it.date), it.kicker, it.title, plain(it.body)].filter(Boolean).join('\n');
    if (list === 'tips') return [it.title, plain(it.text)].filter(Boolean).join('\n');
    return Object.entries(it).filter(([k, v]) => k !== 'date' && k !== 'icon' && k !== 'k' && v).map(([, v]) => plain(v)).join('\n');
  }
  function allText(side) {
    const out = [];
    if (side === 1) {
      const d = S.d1;
      out.push(`[머리]\n${[d.range, d.label, d.headline].filter(Boolean).join('\n')}`);
      d.events.forEach((e, i) => out.push(`[행사 ${i + 1}]\n${itemText('events', e)}`));
      d.notices.forEach((e) => out.push(`[공지]\n${e.text}`));
      d.news.forEach((e, i) => out.push(`[서신 소식 ${i + 1}]\n${itemText('news', e)}`));
      (d.free || []).forEach((e, i) => out.push(`[자유 칸 ${i + 1}]\n${itemText('free', e)}`));
      out.push(`[인사]\n${d.greetTitle}\n${plain(d.greetBody)}`);
    } else {
      const d = S.d2;
      out.push(`[머리]\n${[d.top, d.topic, plain(d.key)].filter(Boolean).join('\n')}`);
      if (d.why) out.push(`[${d.whyTitle || '설명'}]\n${plain(d.why)}`);
      d.tips.forEach((e, i) => out.push(`[${d.tipsTitle || '실천 카드'} ${i + 1}]\n${itemText('tips', e)}`));
      if (d.says.length) out.push(`[${d.saysTitle || '해 볼 말'}]\n${d.says.map((s) => '“' + s.text + '”').join('\n')}`);
      if (d.ref) out.push(`[참고]\n${d.ref}`);
    }
    return out.join('\n\n');
  }
  async function copy(text, okMsg) {
    try { await navigator.clipboard.writeText(text); Nori.say($('msg'), okMsg, 'ok'); }
    catch (e) {
      const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select();
      const ok = document.execCommand('copy'); t.remove();
      Nori.say($('msg'), ok ? okMsg : '복사가 안 됐어요. 글을 길게 눌러 직접 복사해 주세요.', ok ? 'ok' : 'err');
    }
  }

  // ── 미리보기 ─────────────────────────────
  let pal = null, head = '', ready1 = false, fit1 = null, fit2 = null;
  const fr1 = () => $('fr1'), fr2 = () => $('fr2');
  function loadDesign() {
    ready1 = false; pal = null;
    const it = byId(S.design);
    $('curName').textContent = `지금: ${it.n}안 ${it.name}`;
    fr1().onload = async () => {
      const doc = fr1().contentDocument;
      try { await doc.fonts.ready; } catch (e) { /* 글꼴 기다리기 실패해도 계속 */ }
      LM.map(doc); pal = LM.palette(doc);
      head = [...doc.head.querySelectorAll('link[rel~="stylesheet"],link[href*="fonts"]')].map((l) => l.outerHTML).join('');
      ready1 = true; now(1); now(2);
    };
    fr1().src = '/letters-make/d/' + it.id + '.html';
    drawCanva();
  }
  const timers = {};
  function later(side) { clearTimeout(timers[side]); timers[side] = setTimeout(() => now(side), 250); }
  function mark(doc, els) {
    for (const el of els) { el.style.outline = '3px solid #E0322B'; el.style.outlineOffset = '-2px'; }
  }
  const seq = { 1: 0, 2: 0 };
  function now(side, quiet) {   // 다 그려지면 끝나는 약속을 돌려준다
    if (!ready1) return Promise.resolve();
    const my = ++seq[side];
    if (side === 1) {
      const doc = fr1().contentDocument;
      const M = LM.render(doc, Object.assign({}, S.d1, { deco: (S.deco || {})[S.design] }));
      drawDeco(M.deco);
      HAND.apply(doc, 1);
      const go = () => { if (my !== seq[1]) return; fit1 = HAND.check(doc, LM.check); if (!quiet) mark(doc, fit1.els); showFit(); if (S.tab === 1) HAND.draw(); };
      return HAND.ready(doc).then(go, go);
    } else {
      const doc = fr2().contentDocument;
      doc.open(); doc.write(LM2.doc(S.d2, S.lay, pal || {}, head)); doc.close();
      HAND.apply(doc, 2);
      const go = () => { if (my !== seq[2]) return; fit2 = HAND.check(doc, LM2.check); if (!quiet) mark(doc, fit2.els); showFit(); if (S.tab === 2) HAND.draw(); };
      return HAND.ready(doc).then(go, go);
    }
  }
  function showFit() {
    const f = S.tab === 1 ? fit1 : fit2, box = $('fit');
    if (!f) { box.innerHTML = ''; return; }
    const bits = [];
    if (f.over) bits.push(`<p class="warn">한 장을 넘었어요. 빨간 줄이 쳐진 칸의 글을 줄이거나 칸을 하나 빼 주세요.</p>`);
    if (f.miss && f.miss.length) bits.push(`<p class="warn">이 디자인에서는 「${esc(f.miss.join(', '))}」 자리를 못 찾았어요. 다른 디자인을 골라 주세요.</p>`);
    box.innerHTML = bits.join('') || '<p class="okay">한 장에 잘 들어가요.</p>';
  }
  let zoomed = false;
  function scale() {
    const st = $('stage'), pv = st.parentElement, cs = getComputedStyle(pv), w = pv.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const k = zoomed ? 1 : Math.min(1, w / 794);
    st.style.width = Math.min(w, 794 * k) + 'px'; st.style.height = (1123 * k) + 'px';
    st.style.overflow = zoomed ? 'auto' : 'hidden';
    for (const f of [fr1(), fr2(), $('ov')]) f.style.transform = `scale(${k})`;
    $('ov').style.setProperty('--k', k);
  }

  // ── 디자인 고르기 ─────────────────────────────
  // 마음에 안 드는 디자인은 목록에서 지운다.
  // 원장님이 지우면 서버에 남아 모든 선생님 목록에서 빠지고, 선생님이 지우면 그 기기에서만 빠진다. (12-22)
  const HKEY = 'lm.hide.v1';
  let mine = []; try { mine = JSON.parse(localStorage.getItem(HKEY)) || []; } catch (e) { mine = []; }
  mine = mine.filter((id) => DS.items.some((x) => x.id === id));
  let shared = [], hidden = mine.slice();
  const isBoss = () => !!Nori.me && Nori.me.role === '원장';
  const mix = () => { hidden = [...new Set([...shared, ...mine])].filter((id) => DS.items.some((x) => x.id === id)); };
  const saveHidden = () => { mix(); try { localStorage.setItem(HKEY, JSON.stringify(mine)); } catch (e) { /* 저장 공간 없음 */ } };
  // 선생님 화면에서는 원장님이 지운 것을 「지운 디자인」에 넣지 않는다(되살릴 수 없으니).
  const binOf = () => (isBoss() ? hidden : mine.filter((id) => !shared.includes(id)));
  function loadShared() {
    Nori.api('lm.hidden').then((j) => { shared = Array.isArray(j.ids) ? j.ids : []; mix(); drawGroups(true); }).catch(() => { /* 못 받으면 내 목록만 */ });
  }
  function drawGroups(stay) {
    const g = $('grp'), keep = g.value;
    const nice = (n) => n.replace(/^\d+차\s*/, '').replace(/\s*\d+안$/, '');
    g.innerHTML = `<option value="all">전체 보기 (${DS.items.length - hidden.length}안)</option>` + DS.groups.map((n, i) => `<option value="${i}">${esc(nice(n))} (${DS.items.filter((x) => x.g === i && !hidden.includes(x.id)).length}안)</option>`).join('')
      + (binOf().length ? `<option value="hidden">지운 디자인 (${binOf().length}안)</option>` : '');
    const back = [...g.options].some((o) => o.value === keep); g.value = back ? keep : 'all'; drawThumbs(stay && back);
    g.onchange = () => { note(''); drawThumbs(); };
  }
  function drawThumbs(stay) {
    const gv = $('grp').value, box = $('thumbs'), top = box.scrollTop;
    const inBin = gv === 'hidden';
    $('thumbs').innerHTML = DS.items.filter((x) => inBin ? binOf().includes(x.id) : !hidden.includes(x.id) && (gv === 'all' || x.g === +gv)).map((x) => `<div class="tw"><button type="button" class="thumb" data-id="${x.id}" aria-pressed="${x.id === S.design}" title="${esc(x.name)}">
      <div class="f"><iframe loading="lazy" tabindex="-1" aria-hidden="true" src="/letters-make/d/${x.id}.html"></iframe></div><span>${x.n}안 ${esc(x.name)}</span></button>`
      + (inBin ? `<button type="button" class="hx back" data-show="${x.id}">${shared.includes(x.id) ? '모두에게 되살리기' : '목록에 되살리기'}</button>` : `<button type="button" class="hx" data-hide="${x.id}" title="${x.n}안을 목록에서 지우기" aria-label="${x.n}안을 목록에서 지우기">×</button>`) + '</div>').join('');
    const on = box.querySelector('[aria-pressed="true"]');
    box.scrollTop = stay ? top : on ? on.offsetTop - box.offsetTop - 10 : 0;
  }
  function note(html) { const n = $('hnote'); n.hidden = !html; n.innerHTML = html || ''; }
  $('hnote').addEventListener('click', (e) => {
    const id = e.target.closest('[data-undo]') && e.target.closest('[data-undo]').dataset.undo; if (!id) return;
    note(''); unhide(id);
  });
  async function setShared(id, on) {
    try { const j = await Nori.api('lm.hide', { id, on }); shared = j.ids; mix(); drawGroups(true); return true; }
    catch (e) { note(esc(e.message || '잠시 뒤에 다시 해 주세요.')); return false; }
  }
  async function unhide(id) {
    mine = mine.filter((h) => h !== id); saveHidden();
    if (shared.includes(id) && isBoss()) return setShared(id, false);
    drawGroups(true); return true;
  }
  $('thumbs').addEventListener('click', (e) => {
    const hx = e.target.closest('[data-hide],[data-show]');
    if (hx) {
      const id = hx.dataset.hide || hx.dataset.show, it = DS.items.find((x) => x.id === id);
      if (hx.dataset.hide) {
        if (DS.items.length - hidden.length <= 1) return;
        if (isBoss()) {
          hx.disabled = true;
          setShared(id, true).then((done) => { if (done) note(`${it.n}안을 모든 선생님 목록에서 지웠어요.<button type="button" data-undo="${id}">되돌리기</button>`); });
          return;
        }
        mine.push(id); saveHidden(); drawGroups(true);
        note(`${it.n}안을 목록에서 지웠어요. 이 기기에서만 안 보이고, 다른 선생님 목록에는 그대로 있어요.<button type="button" data-undo="${id}">되돌리기</button>`);
      } else {
        const all = shared.includes(id);
        unhide(id).then((done) => { if (done) note(all ? `${it.n}안을 모든 선생님 목록에 되살렸어요.` : `${it.n}안을 목록에 되살렸어요.`); });
      }
      return;
    }
    const b = e.target.closest('.thumb'); if (!b) return;
    S.design = b.dataset.id; save();
    for (const x of $('thumbs').querySelectorAll('.thumb')) x.setAttribute('aria-pressed', x === b);
    loadDesign();
  });

  // ── 탭 ─────────────────────────────
  function setTab(t) {
    S.tab = t; save();
    $('tab1').setAttribute('aria-selected', t === 1); $('tab2').setAttribute('aria-selected', t === 2);
    $('pick1').hidden = t !== 1; $('pick2').hidden = t !== 2;
    $('form1').hidden = t !== 1; $('form2').hidden = t !== 2;
    fr1().hidden = t !== 1; fr2().hidden = t !== 2;
    $('pvTitle').textContent = `③ 미리보기 · ${t}면`;
    for (const b of document.querySelectorAll('[data-lay]')) b.setAttribute('aria-pressed', b.dataset.lay === S.lay);
    showFit(); drawCanva(); HAND.tab();
  }
  $('tab1').onclick = () => setTab(1);
  $('tab2').onclick = () => setTab(2);
  for (const b of document.querySelectorAll('[data-lay]')) b.onclick = () => { S.lay = b.dataset.lay; save(); setTab(2); now(2); };

  // ── 저장 ─────────────────────────────
  const which = () => (document.querySelector('input[name=which]:checked') || {}).value || '1';
  const pages = () => which().split('').map(Number);
  function fname(side, ext) {
    const lab = (S.d1.label || '').replace(/[\\/:*?"<>|~]/g, ' ').replace(/\s+/g, ' ').trim();
    return `가정통신문${lab ? ' ' + lab : ''} ${side}면.${ext}`;
  }
  function cleanFor(side) {   // 빨간 표시 없이 다시 그린다
    return now(side, true).then(() => new Promise((r) => setTimeout(r, 120)));
  }
  function overCheck(list) {
    const bad = list.filter((s) => (s === 1 ? fit1 : fit2) && (s === 1 ? fit1 : fit2).over);
    return !bad.length || confirm(`${bad.join('·')}면이 한 장을 넘어서 글이 잘려 보일 수 있어요. 그래도 저장할까요?`);
  }
  function needLib(win) {
    if (win.htmlToImage) return Promise.resolve();
    // 이 도구는 글자 크기를 몰래 줄인다(12.5px -> 11.9px). 그 부분만 빼야 미리보기와 똑같이 나온다
    return fetch('https://cdn.jsdelivr.net/npm/html-to-image@1.11.11/dist/html-to-image.js').then((r) => { if (!r.ok) throw 0; return r.text(); }).then((t) => {
      const s = win.document.createElement('script');
      s.textContent = t.replace(/Math\.floor\((parseFloat\(\w+\.substring\(0,\w+\.length-2\)\))\)-\.1/, '$1');
      win.document.head.append(s); if (!win.htmlToImage) throw 0;
    }).catch(() => { throw new Error('그림 저장 도구를 못 불러왔어요. 인터넷을 확인해 주세요.'); });
  }
  $('saveJpg').onclick = async () => {
    const list = pages(); if (!overCheck(list)) return;
    const btn = $('saveJpg'); btn.disabled = true; Nori.say($('msg'), '그림을 만드는 중이에요. 잠깐만 기다려 주세요.');
    try {
      for (const side of list) {
        await cleanFor(side);
        const fr = side === 1 ? fr1() : fr2(), win = fr.contentWindow, doc = fr.contentDocument;
        await needLib(win);
        const node = doc.getElementById('sheet') || doc.body.firstElementChild;
        const prev = fr.style.transform, wasHidden = fr.hidden;
        fr.style.transform = 'none'; if (wasHidden) { fr.hidden = false; fr.style.visibility = 'hidden'; }
        let url;
        try { await new Promise((r) => requestAnimationFrame(r)); url = await win.htmlToImage.toJpeg(node, { quality: 0.95, pixelRatio: 1080 / node.offsetWidth, width: node.offsetWidth, height: node.offsetHeight }); }
        finally { fr.style.transform = prev; if (wasHidden) { fr.hidden = true; fr.style.visibility = ''; } }
        if (!url || url.length < 1000) throw new Error('그림이 비어서 나왔어요. PDF로 저장해 보세요.');
        const a = document.createElement('a'); a.href = url; a.download = fname(side, 'jpg'); document.body.append(a); a.click(); a.remove();
      }
      Nori.say($('msg'), '그림을 저장했어요. 내려받기 폴더를 확인해 주세요.', 'ok');
    } catch (e) { Nori.say($('msg'), e.message || '그림 저장이 안 됐어요. PDF로 저장해 보세요.', 'err'); }
    finally { btn.disabled = false; now(S.tab === 1 ? 1 : 2); scale(); }
  };
  $('savePdf').onclick = async () => {
    const list = pages(); if (!overCheck(list)) return;
    const area = $('printArea'); area.innerHTML = ''; area.className = 'prep';   // 화면 밖에 펼쳐야 글씨체를 불러온다
    const loads = [];
    for (const side of list) {
      await cleanFor(side);
      const doc = (side === 1 ? fr1() : fr2()).contentDocument;
      const html = '<!doctype html>' + doc.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/gi, '');
      const f = document.createElement('iframe'); f.title = side + '면';
      loads.push(new Promise((r) => { f.onload = () => (f.contentDocument.fonts ? f.contentDocument.fonts.ready : Promise.resolve()).then(() => HAND.ready(f.contentDocument)).then(r, r); }));
      f.srcdoc = html; area.append(f);
    }
    await Promise.all(loads);
    const t = document.title; document.title = fname(list.join(''), 'pdf').replace(/\.pdf$/, '').replace(/ 12면$/, ' 1·2면');
    alert('인쇄 창이 열리면 프린터(대상)를 「PDF로 저장」으로 바꾸고, 여백은 「없음」으로 두고 저장을 누르세요.');
    window.print();
    setTimeout(() => { document.title = t; area.innerHTML = ''; area.className = ''; now(1); now(2); }, 800);
  };

  // ── 캔바 ─────────────────────────────
  function drawCanva() {
    const it = byId(S.design), url = S.tab === 1 ? it.canva : (it.canva2 || '');
    $('canva').disabled = !url;
    $('canvaNote').textContent = url ? '캔바 틀이 새 창으로 열려요. 「글 모두 복사」나 칸마다 「복사」를 눌러 글을 붙여 넣으세요.'
      : `이 디자인(${S.tab}면)은 아직 캔바 틀이 없어요. 원장님이 캔바로 보내 두시면 열 수 있어요.`;
  }
  $('canva').onclick = () => {
    const it = byId(S.design), url = S.tab === 1 ? it.canva : it.canva2;
    if (url) window.open(url, '_blank', 'noopener');
  };
  $('copyAll').onclick = () => copy(allText(S.tab), `${S.tab}면 글을 모두 복사했어요.`);
  $('reset').onclick = () => {
    if (!confirm(`${S.tab}면에 쓴 글을 지우고 처음 예시 글로 되돌릴까요?`)) return;
    if (S.tab === 1) { S.d1 = clone(DEF1); S.deco = {}; } else S.d2 = clone(DEF2);
    named(); save(); drawForm(S.tab); now(S.tab);
  };
  $('zoom').onclick = () => { zoomed = !zoomed; $('zoom').textContent = zoomed ? '맞춤' : '크게'; scale(); };
  window.addEventListener('resize', scale);
  // 휴대폰: 글 칸과 미리보기 사이를 오가는 단추
  let toPv = true;
  $('jump').onclick = () => {
    const el = toPv ? document.querySelector('.pv') : $(S.tab === 1 ? 'form1' : 'form2');
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  window.addEventListener('scroll', () => {
    const pv = document.querySelector('.pv'); if (!pv) return;
    toPv = pv.getBoundingClientRect().top > innerHeight * 0.5;
    $('jump').textContent = toPv ? '미리보기 ↓' : '글 쓰기 ↑';
  }, { passive: true });

  async function init() {
    if (started) return; started = true;
    load();
    await HAND.init({ state: () => S, save, redraw: now, later, frame: (s) => (s === 1 ? fr1() : fr2()), say: (t, c) => Nori.say($('msg'), t, c) });
    drawGroups(); loadShared(); drawForm(1); drawForm(2); onForm(1); onForm(2);
    // 첫 화면에 2면 문서가 있도록
    const d2 = fr2().contentDocument; d2.open(); d2.write('<!doctype html><body></body>'); d2.close();
    setTab(S.tab || 1); scale(); loadDesign();
    $('jump').hidden = false;
  }
  window.LMApp = { init, state: () => S, allText };
  Nori.start({ app: 'all', name: '가정통신문 만들기', wide: ['make'], onEnter() { Nori.view('make'); init(); scale(); } });
})();
