// 가정통신문 만들기 (서신 놀이터, 2026-12-19)
// 틀 고르기 → 종이 위 글자를 눌러 바로 고치기 → 저장(놀이터 서버) → A4 인쇄·PDF
// 틀은 두 곳에서 온다: letter-designs.js (기본 틀), 원장님이 이 화면에서 올린 틀 (서버의 letter-tpls).
(function () {
  const { $, esc } = Nori;
  const BUILT = window.LETTER_DESIGNS || [];
  const GROUPS = window.LETTER_GROUPS || [];
  const DRAFT = 'lm.draft';
  const S = { tab: 'letter', items: [], tpls: [], boss: false, design: null, id: null, mine: true, dirty: false, zoom: 1, fitted: true, q: '' };

  // ── 틀 ───────────────────────────────────────────────
  const allTpls = () => BUILT.concat(S.tpls.map((t) => ({ ...t, custom: true, edu: t.kind === 'edu' })));
  const findTpl = (id) => allTpls().find((d) => d.id === id) || null;
  const tplLabel = (d) => d ? (d.custom ? d.name : `${d.label} ${d.name}`) : '지워진 틀';

  // 받은 HTML을 한 번 더 걸러 낸다 (서버도 거르지만, 화면에 넣기 전에 한 번 더)
  const BAD = 'script,iframe,frame,object,embed,link,meta,base,form,input,textarea,button,select,style,template,audio,video,source';
  function clean(html) {
    const doc = new DOMParser().parseFromString('<body>' + html + '</body>', 'text/html');
    doc.body.querySelectorAll(BAD).forEach((n) => n.remove());
    doc.body.querySelectorAll('*').forEach((el) => {
      for (const at of [...el.attributes]) {
        const n = at.name.toLowerCase(), v = at.value.trim().toLowerCase();
        if (n.startsWith('on') || n === 'contenteditable' || n === 'spellcheck') el.removeAttribute(at.name);
        else if ((n === 'href' || n === 'src' || n === 'xlink:href') && !v.startsWith('data:') && !v.startsWith('#')) el.removeAttribute(at.name);
      }
      if (el.classList) { el.classList.remove('lm-ed', 'lm-over'); if (!el.classList.length) el.removeAttribute('class'); }
    });
    const root = doc.body.firstElementChild;
    return root ? root.outerHTML : '';
  }
  function node(html) { const t = document.createElement('template'); t.innerHTML = clean(html); return t.content.firstElementChild; }

  // ── 목록 화면 ─────────────────────────────────────────
  function thumb(d, width = 150) {
    const k = width / d.w;
    const box = document.createElement('div'); box.className = 'thumb'; box.setAttribute('aria-hidden', 'true');
    box.style.width = width + 'px'; box.style.height = Math.round(d.h * k) + 'px';
    const n = node(d.html); if (n) { n.style.transform = `scale(${k})`; box.append(n); }
    return box;
  }
  function tcard(d) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tcard';
    b.setAttribute('aria-label', d.custom ? `새 틀 ${d.name}` : `${d.label} ${d.name}`);
    b.append(thumb(d));
    const nm = document.createElement('span'); nm.className = 'nm';
    nm.innerHTML = `<b>${esc(d.custom ? '새 틀' : d.label)}</b>${esc(d.name)}`;
    b.append(nm);
    b.onclick = () => openNew(d);
    if (d.custom && S.boss) {
      const x = document.createElement('span'); x.className = 'x btn ghost small'; x.textContent = '지우기'; x.setAttribute('role', 'button'); x.tabIndex = 0;
      const del = async (e) => {
        e.stopPropagation();
        if (!confirm(`「${d.name}」 틀을 지울까요? 이 틀로 저장한 통신문은 그대로 남아요.`)) return;
        try { S.tpls = (await Nori.api('l.tpl.del', { id: d.id })).tpls; home(); } catch (err) { alert(err.message); }
      };
      x.onclick = del; x.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') del(e); };
      b.append(x);
    }
    return b;
  }
  function tabs() {
    const T = [['letter', '가정통신문 틀'], ['edu', '부모교육자료 틀'], ['saved', `저장한 것 (${S.items.length})`]];
    $('tabs').replaceChildren(...T.map(([k, t]) => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.textContent = t;
      b.setAttribute('aria-selected', String(S.tab === k)); b.onclick = () => { S.tab = k; home(); }; return b;
    }));
  }
  function home() {
    Nori.view('home'); tabs(); draftBox();
    const pane = $('pane'); pane.replaceChildren();
    if (S.tab === 'saved') return savedList(pane);
    const edu = S.tab === 'edu';
    const mine = BUILT.filter((d) => d.both || (edu ? d.edu : !d.edu));
    for (const g of GROUPS) {
      const list = mine.filter((d) => d.page === g.key); if (!list.length) continue;
      const h = document.createElement('h3'); h.className = 'grp'; h.textContent = g.title; pane.append(h);
      const gal = document.createElement('div'); gal.className = 'gal';
      gal.append(...list.map(tcard)); pane.append(gal);
    }
    const custom = S.tpls.filter((t) => (t.kind === 'edu') === edu).map((t) => ({ ...t, custom: true }));
    if (custom.length) {
      const h = document.createElement('h3'); h.className = 'grp'; h.textContent = '새로 올린 틀'; pane.append(h);
      const gal = document.createElement('div'); gal.className = 'gal'; gal.append(...custom.map(tcard)); pane.append(gal);
    }
    if (S.boss) pane.append(uploadCard(edu));
    else { const p = document.createElement('p'); p.className = 'hint'; p.style.marginTop = '24px'; p.textContent = '새 틀은 원장님과 관리자 선생님이 이 화면에서 더할 수 있어요.'; pane.append(p); }
  }
  function savedList(pane) {
    const box = document.createElement('div');
    box.innerHTML = `<label for="q">찾기</label><input id="q" placeholder="이름이나 쓴 선생님으로 찾기" value="${esc(S.q)}">`;
    const ul = document.createElement('ul'); ul.className = 'list saved';
    pane.append(box, ul);
    const draw = () => {
      const q = S.q.trim();
      const list = S.items.filter((x) => !q || (x.title + ' ' + x.writer).includes(q));
      ul.replaceChildren();
      if (!list.length) { const li = document.createElement('li'); li.className = 'empty'; li.textContent = S.items.length ? '찾는 통신문이 없어요.' : '아직 저장한 통신문이 없어요. 틀을 골라 만들어 보세요.'; ul.append(li); return; }
      for (const x of list) {
        const li = document.createElement('li');
        const b = document.createElement('button'); b.type = 'button';
        b.innerHTML = `<span class="t">${esc(x.title)}</span><span class="m">${esc(tplLabel(findTpl(x.design)))} · ${esc(x.writer)} · ${esc(Nori.ymd(x.updated))}</span><span class="chip ${x.kind === 'edu' ? 'wait' : 'done'}">${x.kind === 'edu' ? '부모교육' : '통신문'}</span>`;
        b.onclick = () => openSaved(x.id);
        li.append(b);
        if (S.boss || x.writer === Nori.me.name) {
          const d = document.createElement('button'); d.type = 'button'; d.className = 'del'; d.textContent = '지우기';
          d.onclick = async () => {
            if (!confirm(`「${x.title}」을(를) 지울까요? 되돌릴 수 없어요.`)) return;
            try { await Nori.api('l.del', { id: x.id }); S.items = S.items.filter((y) => y.id !== x.id); home(); } catch (err) { alert(err.message); }
          };
          li.append(d);
        }
        ul.append(li);
      }
    };
    $('q').oninput = (e) => { S.q = e.target.value; draw(); };
    draw();
  }

  // ── 새 틀 올리기 (원장님·관리자) ─────────────────────────
  // 캔버스에서 받은 .html 파일(또는 그 안의 종이 한 장 HTML)을 올리면 틀이 된다.
  function readTemplate(text) {
    const doc = new DOMParser().parseFromString(text, 'text/html');
    const host = doc.querySelector('x-dc') || doc.body;
    const root = [...host.children].find((el) => el.tagName === 'DIV');
    if (!root) throw new Error('파일 안에서 종이 한 장(맨 바깥 div)을 찾지 못했어요.');
    const html = clean(root.outerHTML);
    if (!html) throw new Error('파일 안에서 종이 한 장을 찾지 못했어요.');
    const px = (k) => { const m = new RegExp('(?:^|;)\\s*' + k + '\\s*:\\s*(\\d+(?:\\.\\d+)?)px').exec(root.getAttribute('style') || ''); return m ? Math.round(Number(m[1])) : 0; };
    let w = px('width'), h = px('height');
    if (!w || !h) {   // 크기가 적혀 있지 않으면 미리 그려서 잰다
      const probe = node(html); probe.style.position = 'absolute'; probe.style.left = '-99999px'; document.body.append(probe);
      w = w || Math.round(probe.offsetWidth) || 794; h = h || Math.round(probe.offsetHeight) || 1123; probe.remove();
    }
    return { html, w, h };
  }
  function uploadCard(edu) {
    const sec = document.createElement('section'); sec.className = 'card upl';
    sec.innerHTML = `<h2>새 틀 올리기</h2>
      <p class="hint">캔버스에서 디자인 파일(.html)을 받아 올리면 이 목록에 틀이 하나 더 생겨요. 지금 고른 칸(${edu ? '부모교육자료' : '가정통신문'})에 들어가요.</p>
      <label for="upFile">디자인 파일 (.html)</label><input id="upFile" type="file" accept=".html,.htm,text/html">
      <label for="upName">틀 이름</label><input id="upName" maxlength="40" placeholder="예: 겨울 눈사람 안">
      <div class="prev" id="upPrev"></div>
      <div class="row" style="margin-top:12px"><button class="btn red" type="button" id="upGo" disabled>틀로 더하기</button></div>
      <p class="msg" id="upMsg" role="status"></p>`;
    let got = null;
    setTimeout(() => {
      $('upFile').onchange = async (e) => {
        const f = e.target.files[0]; got = null; $('upGo').disabled = true; $('upPrev').replaceChildren(); Nori.say($('upMsg'), '');
        if (!f) return;
        try {
          if (f.size > 400000) throw new Error('파일이 너무 커요. 사진이 든 디자인은 사진을 빼고 올려 주세요.');
          got = readTemplate(await f.text());
          if (!$('upName').value) $('upName').value = f.name.replace(/\.(dc\.)?html?$/i, '').slice(0, 40);
          $('upPrev').append(thumb(got, 200)); $('upGo').disabled = false;
          Nori.say($('upMsg'), `종이 크기 ${got.w}×${got.h}. 미리보기가 맞으면 「틀로 더하기」를 눌러요.`, 'ok');
        } catch (err) { Nori.say($('upMsg'), err.message, 'err'); }
      };
      $('upGo').onclick = async () => {
        if (!got) return;
        try {
          const j = await Nori.api('l.tpl.add', { name: $('upName').value, kind: edu ? 'edu' : 'letter', html: got.html, w: got.w, h: got.h });
          S.tpls = j.tpls; home();
        } catch (err) { Nori.say($('upMsg'), err.message, 'err'); }
      };
    });
    return sec;
  }

  // ── 고치기 화면 ───────────────────────────────────────
  const root = () => $('paper').firstElementChild;
  function mount(d, html) {
    S.design = d;
    const n = node(html); $('paper').replaceChildren(n);
    // 글자가 바로 들어 있는 칸만 고칠 수 있게 (그림·틀 모양은 그대로 둔다)
    const walk = (el, inEd) => {
      for (const c of el.children) {
        if (c.namespaceURI !== 'http://www.w3.org/1999/xhtml') continue;   // svg 그림은 건너뜀
        const hasText = [...c.childNodes].some((t) => t.nodeType === 3 && t.textContent.trim());
        if (hasText && !inEd) { c.contentEditable = 'true'; c.spellcheck = false; c.classList.add('lm-ed'); walk(c, true); }
        else walk(c, inEd);
      }
    };
    walk(n, false);
    $('tplName').textContent = '틀: ' + tplLabel(d);
    Nori.view('edit'); fit(); check();
  }
  function openNew(d) {
    if (S.dirty && !confirm('저장하지 않은 글이 있어요. 새로 시작할까요?')) return;
    S.id = null; S.mine = true; S.dirty = false;
    $('ttl').value = ''; $('saveInfo').textContent = '아직 저장하지 않았어요';
    $('copyBtn').hidden = true; Nori.say($('msg'), '');
    mount(d, d.html);
  }
  async function openSaved(id) {
    try {
      const j = await Nori.api('l.get', { id });
      const doc = j.doc;
      const d = findTpl(doc.design) || { id: doc.design, name: '지워진 틀', custom: true, w: doc.w, h: doc.h, html: doc.html };
      S.id = doc.id; S.mine = j.mine; S.dirty = false;
      $('ttl').value = doc.title; $('copyBtn').hidden = false; Nori.say($('msg'), '');
      $('saveInfo').textContent = `${doc.writer} 선생님 · ${Nori.ymd(doc.updated)} 저장` + (j.mine ? '' : ' · 고치면 「다른 이름으로 저장」으로 남겨요');
      mount({ ...d, w: doc.w || d.w, h: doc.h || d.h }, doc.html);
    } catch (err) { alert(err.message); }
  }
  function outHtml() {
    const c = root().cloneNode(true);
    c.style.transform = '';
    return clean(c.outerHTML);
  }

  // 확대·축소
  function applyZoom() {
    const d = S.design, r = root(); if (!d || !r) return;
    r.style.transform = `scale(${S.zoom})`;
    $('paper').style.width = Math.round(d.w * S.zoom) + 'px'; $('paper').style.height = Math.round(d.h * S.zoom) + 'px';
    $('zLabel').textContent = Math.round(S.zoom * 100) + '%';
  }
  function fit() {
    const avail = Math.max(280, $('stage').clientWidth - 8);
    S.zoom = Math.min(1.25, avail / S.design.w); S.fitted = true; applyZoom();
  }
  $('zIn').onclick = () => { S.zoom = Math.min(2, S.zoom + 0.1); S.fitted = false; applyZoom(); };
  $('zOut').onclick = () => { S.zoom = Math.max(0.3, S.zoom - 0.1); S.fitted = false; applyZoom(); };
  $('zFit').onclick = fit;
  addEventListener('resize', () => { if (S.fitted && !$('stage').closest('[hidden]')) fit(); });

  // [ ] 칸 세기, 종이 밖으로 넘친 글 찾기
  const BR = /\[[^\]\n]{0,1500}\]/;
  function check() {
    const r = root(); if (!r) return;
    let left = 0;
    const tw = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) { const m = tw.currentNode.textContent.match(new RegExp(BR.source, 'g')); if (m) left += m.length; }
    $('leftInfo').textContent = left ? `채울 [ ] 칸 ${left}곳 남았어요` : '[ ] 칸을 모두 채웠어요';
    $('nextBtn').hidden = !left;
    // 넘침: 종이 밖으로 나간 칸, 또는 자기 상자보다 글이 길어 잘린 칸
    const R = r.getBoundingClientRect(), z = S.zoom;
    let over = 0;
    r.querySelectorAll('.lm-over').forEach((el) => el.classList.remove('lm-over'));
    r.querySelectorAll('.lm-ed').forEach((el) => {
      const b = el.getBoundingClientRect();
      let bad = b.bottom > R.bottom + 1 || b.right > R.right + 1;
      if (!bad) for (let p = el; p && p !== r.parentElement; p = p.parentElement) {
        const cs = getComputedStyle(p);
        if ((cs.overflow !== 'visible' || cs.overflowY !== 'visible') && p.scrollHeight > p.clientHeight + 2 / z) {
          const pb = p.getBoundingClientRect(); if (b.bottom > pb.bottom + 1) { bad = true; break; }
        }
      }
      if (bad) { el.classList.add('lm-over'); over++; }
    });
    $('overInfo').hidden = !over;
    $('overInfo').textContent = over ? `글이 많아 종이 한 장에 다 들어가지 않아요. 밀리거나 잘린 칸 ${over}곳에 빨간 테두리를 했어요. 방금 늘린 글을 조금 줄여 주세요.` : '';
  }
  $('nextBtn').onclick = () => {
    const r = root(); const tw = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) {
      const t = tw.currentNode, m = BR.exec(t.textContent);
      if (!m) continue;
      const ed = t.parentElement.closest('.lm-ed'); if (!ed) continue;
      ed.focus();
      const rg = document.createRange(); rg.setStart(t, m.index); rg.setEnd(t, m.index + m[0].length);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(rg);
      ed.scrollIntoView({ block: 'center' });
      return;
    }
  };

  // 글 고치기: 붙여넣기는 글자만, Enter는 줄바꿈
  let tCheck = null, tDraft = null;
  $('paper').addEventListener('input', () => {
    S.dirty = true; $('saveInfo').textContent = '저장하지 않은 고침이 있어요';
    clearTimeout(tCheck); tCheck = setTimeout(check, 250);
    clearTimeout(tDraft); tDraft = setTimeout(keepDraft, 800);
  });
  $('paper').addEventListener('paste', (e) => {
    e.preventDefault();
    const t = (e.clipboardData || window.clipboardData).getData('text/plain');
    document.execCommand('insertText', false, t);
  });
  $('paper').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); document.execCommand('insertLineBreak'); }
  });
  $('paper').addEventListener('drop', (e) => e.preventDefault());

  // 저장하지 않은 글은 이 기기에 잠깐 남겨 둔다 (창이 닫혀도 이어 쓰기)
  function keepDraft() {
    if (!S.design || !S.dirty) return;
    try { localStorage.setItem(DRAFT, JSON.stringify({ design: S.design.id, id: S.id, title: $('ttl').value, html: outHtml(), w: S.design.w, h: S.design.h, at: Date.now() })); } catch {}
  }
  function draftBox() {
    let d = null; try { d = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch {}
    $('draftBox').hidden = !d;
    if (!d) return;
    $('draftText').textContent = `저장하지 않은 글이 이 기기에 남아 있어요: ${d.title || tplLabel(findTpl(d.design))}`;
    $('draftGo').onclick = () => {
      const t = findTpl(d.design) || { id: d.design, name: '지워진 틀', custom: true, w: d.w, h: d.h, html: d.html };
      S.id = d.id || null; S.mine = true; S.dirty = true;
      $('ttl').value = d.title || ''; $('copyBtn').hidden = !S.id; $('saveInfo').textContent = '저장하지 않은 고침이 있어요'; Nori.say($('msg'), '');
      mount({ ...t, w: d.w || t.w, h: d.h || t.h }, d.html);
    };
    $('draftDrop').onclick = () => { localStorage.removeItem(DRAFT); draftBox(); };
  }

  // 저장
  async function save(copy) {
    if (!$('ttl').value.trim()) { Nori.say($('msg'), '저장할 이름을 적어 주세요.', 'err'); $('ttl').focus(); return; }
    if (S.id && !S.mine && !copy) { Nori.say($('msg'), '다른 선생님이 쓴 통신문이에요. 「다른 이름으로 저장」을 눌러 주세요.', 'err'); return; }
    Nori.say($('msg'), '저장하는 중이에요…');
    try {
      const d = S.design;
      const j = await Nori.api('l.save', { id: S.id, copy: !!copy, design: d.id, kind: d.edu || d.kind === 'edu' ? 'edu' : 'letter', title: $('ttl').value.trim(), html: outHtml(), w: d.w, h: d.h });
      S.id = j.id; S.mine = true; S.dirty = false; $('copyBtn').hidden = false;
      localStorage.removeItem(DRAFT);
      S.items = (await Nori.api('l.list')).items;
      $('saveInfo').textContent = `${Nori.ymd(j.updated)} 저장했어요`;
      Nori.say($('msg'), '저장했어요. 목록의 「저장한 것」에서 다시 열 수 있어요.', 'ok');
    } catch (err) { Nori.say($('msg'), err.message, 'err'); }
  }
  $('saveBtn').onclick = () => save(false);
  $('copyBtn').onclick = () => { const t = prompt('새 이름', $('ttl').value + ' (사본)'); if (t === null) return; $('ttl').value = t.slice(0, 60); save(true); };
  $('ttl').addEventListener('input', () => { S.dirty = true; });
  $('resetBtn').onclick = () => {
    if (!confirm('이 틀의 처음 글로 되돌릴까요? 지금 고친 글은 사라져요.')) return;
    mount(S.design, S.design.html); S.dirty = true;
  };
  $('backBtn').onclick = () => {
    if (S.dirty) keepDraft();
    S.dirty = false; home();
  };
  addEventListener('beforeunload', (e) => { if (S.dirty) { keepDraft(); e.preventDefault(); e.returnValue = ''; } });

  // 인쇄: 종이 한 장만 A4에 맞춰 찍는다. 글꼴을 다 받은 뒤에 연다.
  async function print(asPdf) {
    const d = S.design; const pa = $('printArea');
    const c = node(outHtml());
    const W = 793, H = 1120;   // A4 (96dpi) 안쪽
    const k = Math.min(W / d.w, H / d.h);
    c.style.transform = `scale(${k})`; c.style.left = Math.max(0, (W - d.w * k) / 2) + 'px';
    pa.replaceChildren(c);
    try {
      const text = c.textContent;
      await Promise.all(['400', '600', '700'].map((w) => document.fonts.load(`${w} 16px Pretendard`, text))
        .concat([document.fonts.load('16px "Nanum Pen Script"', text), document.fonts.load('italic 600 16px "Playfair Display"', text)])
        // 9차부터 쓰는 글꼴: 종이에 실제로 쓰인 것만 기다린다
        .concat(['16px "Black Han Sans"', '16px "Do Hyeon"', '700 16px "Nanum Gothic Coding"', '700 16px "Noto Serif KR"', '900 16px "Noto Serif KR"', '700 16px "Gowun Batang"', '700 16px "Gaegu"', '16px "Jua"']
          .filter((f) => c.innerHTML.includes(f.match(/"([^"]+)"/)[1])).map((f) => document.fonts.load(f, text))));
      await document.fonts.ready;
    } catch {}
    const t = document.title; document.title = $('ttl').value.trim() || '가정통신문';
    if (asPdf) alert('인쇄 창이 열리면 대상(프린터)을 「PDF로 저장」으로 바꾸고 저장을 누르세요.\n여백은 「없음」, 「배경 그래픽」은 켜 두세요.');
    window.print();
    setTimeout(() => { document.title = t; }, 500);
  }
  $('printBtn').onclick = () => print(false);
  $('pdfBtn').onclick = () => print(true);
  addEventListener('afterprint', () => $('printArea').replaceChildren());

  // 시험 주소(브랜치 미리보기, main 제외)에서만: ?demo=1 이면 로그인 없이 이 기기 안에서만 저장하며 화면을 살펴본다 (운영 주소에서는 꺼짐)
  if (/[?&]demo=1\b/.test(location.search) && /-git-(?!main-)[a-z0-9-]+\.vercel\.app$/.test(location.hostname)) {
    const mem = { items: [], docs: {}, tpls: [] };
    Nori.api = async (a, b = {}) => {
      if (a === 'me') return { me: { name: '시험', role: '원장', apps: [] } };
      if (a === 'l.list') return { items: mem.items, tpls: mem.tpls, boss: true };
      if (a === 'l.get') return { doc: mem.docs[b.id], mine: true };
      if (a === 'l.save') { const id = (!b.copy && b.id) || String(Date.now()); const now = new Date().toISOString();
        mem.docs[id] = { ...b, id, writer: '시험', updated: now }; mem.items = mem.items.filter((x) => x.id !== id).concat({ id, title: b.title, design: b.design, kind: b.kind, writer: '시험', updated: now }); return { id, updated: now }; }
      if (a === 'l.del') { mem.items = mem.items.filter((x) => x.id !== b.id); return {}; }
      if (a === 'l.tpl.add') { mem.tpls.push({ id: 'T' + Date.now(), ...b }); return { tpls: mem.tpls }; }
      if (a === 'l.tpl.del') { mem.tpls = mem.tpls.filter((x) => x.id !== b.id); return { tpls: mem.tpls }; }
      return {};
    };
    localStorage.setItem('nori.token', 'demo');
  }

  // 시작
  Nori.start({
    app: 'all', name: '가정통신문 만들기', wide: ['home', 'edit'],
    async onEnter() {
      try { const j = await Nori.api('l.list'); S.items = j.items; S.tpls = j.tpls; S.boss = j.boss; } catch (err) { alert(err.message); }
      home();
    },
  });
})();
