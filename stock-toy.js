// 교구 대장: 찾기, 넣기, 고치기, 폐기 신청, 라벨 뽑기. stock.html, stock-out.js, stock-xlsx.js 와 함께 쓴다. (2026-12-21)
let toys = null, themes = {}, toyAsks = [], tShown = PAGE, tCur = null, tRid = '', tScroll = 0, picked = null, onSheet = [], tHit = [], askNow = null;
const AREAS = ['언어', '수·조작', '탐색·과학', '역할', '쌓기', '미술', '음률', '신체'];
const noOf = (x) => x.id.replace(/~\d+$/, '');                 // 겹친 옛 번호는 보일 때 원래 번호로
const tKey = (x) => x.id.split(/[-~]/).map(Number);
const tOrder = (a, b) => { const [p, q, r = 0] = tKey(a), [s, t, u = 0] = tKey(b); return p - s || q - t || r - u; };
const tNeed = (x) => !x.off && (x.check || []).length > 0;
const tGone = (x) => x.off || (x.n === 0 && !tNeed(x));
const askOf = (id) => toyAsks.find((o) => o.toy === id);
const themeOf = (x) => { const t = tKey(x)[0]; return `${t}. ${themes[t] || ''}`; };
const placeOf = (x) => [x.box && `리빙박스 ${tKey(x)[0]}`, x.place].filter(Boolean).join(' · ');
const tPic = async (x) => (x.pic && (await pics(x.pic.id))[x.pic.k || x.id]) || [];
const newRid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

function tChip(x) {
  if (x.off) return ['gone', '취소'];
  if (askOf(x.id)) return ['wait', '폐기 신청'];
  if (Nori.boss() && tNeed(x)) return ['back', '확인 필요'];
  if (x.n === 0) return ['gone', x.gone && x.gone.moved ? '합침' : '폐기'];
  return ['done', x.n + '개'];
}
// 목록의 작은 사진: 화면에 들어올 때만 부른다
const seen = new IntersectionObserver((list) => {
  for (const e of list) if (e.isIntersecting) {
    seen.unobserve(e.target); const x = toys.find((t) => t.id === e.target.dataset.th);
    if (x) tPic(x).then(([p]) => { if (p) e.target.innerHTML = `<img src="data:image/jpeg;base64,${esc(p)}" alt="">`; }).catch(() => {});
  }
}, { rootMargin: '200px' });

function drawToys() {
  if (!toys) return;
  const words = $('tq').value.toLowerCase().split(/\s+/).filter(Boolean), whole = squash($('tq').value), theme = $('tTheme').value, show = $('tShow').value;
  tHit = toys.filter((x) => {
    if ((show === 'now' && tGone(x)) || (show === 'gone' && !tGone(x)) || (show === 'need' && !tNeed(x))) return false;
    if (theme && tKey(x)[0] !== +theme) return false;
    if (!whole || noOf(x) === whole) return true;
    const t = squash([x.name, x.area, x.place, x.note, themeOf(x)].join(' ')); return t.includes(whole) || words.every((w) => t.includes(w));
  }).sort((a, b) => (noOf(b) === whole) - (noOf(a) === whole) || tOrder(a, b));
  $('tCount').textContent = tHit.length ? `${tHit.length}가지` : '';
  $('toys').innerHTML = tHit.slice(0, tShown).map((x) => {
    const on = picked && picked.has(x.id), [k, t] = picked ? (on ? ['done', '✓ 고름'] : ['gone', '고르기']) : tChip(x);
    return `<li><button type="button" data-toy="${x.id}"${picked ? ` aria-pressed="${!!on}"` : ''}><span class="th"${x.pic ? ` data-th="${x.id}"` : ''}></span><span class="t"><b>${noOf(x)}</b> ${esc(x.name)}</span><span class="m">${esc([x.area, placeOf(x)].filter(Boolean).join(' · ') || '있는 곳이 안 적혀 있어요')}</span><span class="chip ${k}">${t}</span></button></li>`;
  }).join('') || `<li class="empty">${show === 'now' ? '지금 있는 교구에서는 못 찾았어요. 위에서 「모두」로 바꾸면 폐기한 것까지 찾아요.' : '찾는 교구가 없어요.'}</li>`;
  seen.disconnect(); for (const el of $('toys').querySelectorAll('[data-th]')) seen.observe(el);
  $('tMore').hidden = tHit.length <= tShown;
  $('pickBar').hidden = !picked; $('tPick').hidden = !!picked;
  if (picked) { const e = left(picked.size); $('pickN').textContent = picked.size ? `${picked.size}개 골랐어요. A4 ${Math.ceil(picked.size / 6)}장${e ? `, ${e}개 더 담을 수 있어요` : '이 꽉 찼어요'}` : '라벨을 뽑을 교구를 눌러 주세요. 한 장에 6개씩 들어가요'; $('pickGo').disabled = !picked.size; }
}
async function loadToys() {
  if (toys) return true;
  $('tCount').textContent = '교구를 불러오는 중…';
  try {
    const j = await api('ty.list'); if (!j.ready) { $('tCount').textContent = '아직 교구를 옮기지 않았어요.'; return false; }
    toys = j.items; themes = j.themes;
  } catch (e) { $('tCount').textContent = e.message; return false; }
  const list = Object.entries(themes).sort((a, b) => a[0] - b[0]), opt = () => list.map(([k, v]) => new Option(`${k}. ${v}`, k));
  $('tTheme').replaceChildren(new Option('모든 주제', ''), ...opt()); $('y-theme').replaceChildren(...opt());
  $('areas').replaceChildren(...[...new Set([...AREAS, ...toys.map((x) => x.area).filter(Boolean)])].map((a) => new Option(a)));
  $('tPlaces').replaceChildren(...[...new Set(toys.filter((x) => !tGone(x)).map((x) => x.place).filter(Boolean))].sort().map((a) => new Option(a)));
  [...$('tShow').options].filter((o) => o.value === 'need').forEach((o) => o.remove());
  if (Nori.boss() && toys.some(tNeed)) $('tShow').add(new Option('확인 필요', 'need'));
  $('tAdd').hidden = $('tPick').hidden = $('tXls').hidden = false; drawToys(); return true;
}

function openToy(id, msg) {
  const x = tCur = toys.find((t) => t.id === id); if (!x) return tab('toy');
  const boss = Nori.boss(), king = Nori.me.role === '원장', o = askOf(id), mine = o && o.by === Nori.me.name, can = !x.off && x.n > 0, edit = can && (boss || x.by === Nori.me.name), moved = x.gone && x.gone.moved;
  const kv = [['주제', themeOf(x)], ['영역', x.area], ['있는 곳', placeOf(x)], ['비고', x.note], ['폐기한 날', x.gone && !moved && (x.gone.at || '날짜가 안 적혀 있어요')], [moved ? '옮긴 곳' : '폐기 이유', x.gone && x.gone.why]].filter(([, v]) => v);
  const old = Object.entries(x.old || {}), btn = (yes, i, k, t) => (yes ? `<button class="btn ${k} small" type="button" id="${i}">${t}</button>` : '');
  $('toyCard').innerHTML = `<h2><span class="no">${noOf(x)}</span>${esc(x.name)}</h2><div class="pics" id="toyPics"></div>
    <p class="now">${x.off ? '잘못 넣어 취소한 교구예요' : x.n ? `지금 ${x.n}개 있어요` : moved ? '다른 교구에 합쳤어요' : '폐기해서 지금은 없어요'}</p>
    <dl class="kv">${kv.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    ${boss && tNeed(x) ? `<div class="need"><b>확인할 것이 있어요</b><ul>${x.check.map((c) => `<li>${esc(c)}</li>`).join('')}</ul><div class="row" style="margin-top:10px">${btn(true, 'yCheck', 'green', '확인했어요')}</div><p class="hint">틀린 것은 먼저 고치고, 없는 교구면 「폐기 신청」을 해 주세요.</p></div>` : ''}
    <details><summary>지금까지 있었던 일</summary><ul class="log">${(x.log || []).map((l) => `<li>${esc(l.at)} ${esc(l.what)}${l.by ? ` (${esc(l.by)})` : ''}</li>`).join('')}</ul>
      ${old.length ? `<p class="hint">예전 대장에 적혀 있던 그대로: ${old.map(([k, v]) => `${esc(k)} "${esc(v)}"`).join(', ')}</p>` : ''}</details>
    <div class="row" style="margin-top:16px">${btn(edit, 'yEdit', '', '고치기')}${btn(can, 'yLabel', 'ghost', '라벨 뽑기')}${btn(can && !o, 'yOut', 'red', '폐기 신청')}
      ${btn(boss && (can || x.off) && !o, 'yOff', 'ghost', x.off ? '취소 되돌리기' : '잘못 넣었어요 (취소)')}${btn(king && !x.off && ((x.outs || []).length || x.gone), 'yUndo', 'ghost', '폐기 되돌리기')}</div>
    ${edit ? '<label for="yPic">사진 붙이기, 바꾸기 (3장까지, 물건만 나오게)</label><input type="file" id="yPic" accept="image/*" multiple style="font-size:15px">' : ''}`;
  tPic(x).then((l) => { if (tCur === x && $('toyPics')) $('toyPics').innerHTML = l.map((b, i) => `<img src="data:image/jpeg;base64,${esc(b)}" alt="${esc(x.name)} 사진 ${i + 1}">`).join(''); }).catch(() => {});
  $('toyAsk').hidden = !o; $('yAskForm').hidden = true; $('yOkForm').hidden = !(o && king && o.state !== '반려'); $('yMemo').value = '';
  if (o) {
    const [k, t] = o.state === '승인' ? ['back', '마저 처리하기'] : STATE[o.state], open = o.state !== '승인';
    $('toyAsk').innerHTML = `<h2>폐기 신청</h2><p style="margin:0 0 8px"><span class="chip ${k}" style="display:inline-block">${t}</span></p>${o.memo ? `<div class="memo-box">원장님 말씀: ${esc(o.memo)}</div>` : ''}
      <dl class="kv"><dt>폐기 수량</dt><dd>${o.n}개</dd><dt>이유</dt><dd>${esc(o.why)}</dd><dt>신청</dt><dd>${esc(o.by)}, ${esc(o.at)}</dd></dl>
      <div class="row" style="margin-top:14px">${btn(mine && open, 'yAskEdit', '', '고치기')}${btn((mine || king) && open, 'yAskDrop', 'ghost', '신청 거두기')}</div>`;
  }
  const on = (i, fn) => { if ($(i)) $(i).onclick = fn; };
  on('yAskEdit', () => askToy(o));
  on('yAskDrop', () => { if (confirm('이 폐기 신청을 거둘까요?')) toySend($('yAskDrop'), 'ty.ask.drop', { ask: o.id }, '신청을 거뒀어요.'); });
  on('yEdit', () => toyForm(x)); on('yLabel', () => labels([x])); on('yOut', () => askToy(null));
  on('yCheck', () => toySend($('yCheck'), 'ty.check', { id }, '확인한 것으로 바꿨어요.'));
  on('yOff', () => { if (x.off || confirm(`${noOf(x)} ${x.name}을(를) 취소로 표시할까요? 버린 교구면 「폐기 신청」을 눌러 주세요.`)) toySend($('yOff'), 'ty.cancel', { id, off: !x.off }, x.off ? '되돌렸어요.' : '취소로 표시했어요.'); });
  on('yUndo', () => { if (confirm('폐기를 되돌릴까요? 개수가 다시 늘어요.')) toySend($('yUndo'), 'ty.undo', { id, v: x.log.length }, '되돌렸어요.'); });
  if ($('yPic')) $('yPic').onchange = async (e) => {
    try { say($('toyMsg'), '사진을 줄이는 중…'); const p = await shrinkAll(e.target.files); if (p.length) await toySend(e.target, 'ty.photo', { id, pics: p }, '사진을 붙였어요.'); } catch (err) { say($('toyMsg'), err.message, 'err'); }
  };
  say($('toyMsg'), msg || '', 'ok'); Nori.view('toy');
}
async function toySend(btn, action, body, done, msg = $('toyMsg')) {
  btn.disabled = true; say(msg, '저장하는 중…');
  try {
    const j = await api(action, body); if (j.toys) toyAsks = j.toys;
    if (j.item) { const i = toys.findIndex((t) => t.id === j.item.id); if (i < 0) toys.push(j.item); else toys[i] = j.item; }
    drawToys(); drawOuts(); openToy(j.item ? j.item.id : tCur.id, typeof done === 'function' ? done(j.item) : done);
  } catch (e) { say(msg, e.message, 'err'); } finally { btn.disabled = false; }
}
function askToy(o) {
  askNow = o; tRid = newRid(); $('y-an').value = o ? o.n : 1; $('y-an').parentElement.hidden = tCur.n === 1; $('y-why').value = o ? o.why : ''; $('yAskMax').textContent = `(${tCur.n}개까지)`;
  $('yAskForm').hidden = false; say($('yAskMsg'), ''); $('yAskForm').scrollIntoView({ block: 'center' }); $('y-why').focus({ preventScroll: true });
}
const TF = ['name', 'n', 'area', 'place', 'note'];
function toyForm(x) {
  tCur = x; tRid = newRid();
  $('toyFormT').textContent = x ? `${noOf(x)} 고치기` : '교구 새로 넣기'; $('toyFormGo').textContent = x ? '저장' : '넣기';
  $('yNew').hidden = $('yNewPic').hidden = !!x; $('y-pic').value = '';
  if (!x && $('tTheme').value) $('y-theme').value = $('tTheme').value;
  for (const k of TF) $('y-' + k).value = x ? x[k] ?? '' : k === 'n' ? '1' : '';
  $('y-box').checked = x ? !!x.box : true; say($('toyFormMsg'), ''); Nori.view('toyForm');
}

// ── 라벨: 예전 라벨 파일과 같은 크기(88.8 × 96mm), A4 가로 한 장에 여섯 개 ──
const left = (n) => (6 - n % 6) % 6;                                // 마지막 장에 남는 자리
async function labels(list) {
  onSheet = list; const e = left(list.length); $('labelMore').hidden = !e;
  const head = `라벨 ${list.length}개, A4 ${Math.ceil(list.length / 6)}장이에요.${e ? ` 마지막 장에 ${e}개 더 담을 수 있어요.` : ''}`; let miss = 0; const cards = [];
  Nori.view('labels'); $('labelGo').disabled = true; $('labelN').textContent = head + ' 사진을 불러오는 중…'; $('sheets').innerHTML = '';
  for (const x of list) {
    const [p] = await tPic(x).catch(() => { miss++; return []; });
    cards.push(`<table class="label"><tr class="l1"><th>분류<br>번호</th><td>${noOf(x)}</td></tr><tr class="l2"><th>교구<br>사진</th><td>${p ? `<img src="data:image/jpeg;base64,${esc(p)}" alt="">` : ''}</td></tr><tr class="l3"><th>교구명</th><td${x.name.length > 26 ? ' class="s"' : ''}>${esc(x.name)}${x.n > 1 ? ` X${x.n}` : ''}</td></tr><tr class="l4"><th>영역</th><td>${esc((x.area || '').split('·').join(' · '))}</td></tr></table>`);
  }
  for (let i = 0; i < cards.length; i += 6) $('sheets').insertAdjacentHTML('beforeend', `<div class="sheet">${cards.slice(i, i + 6).join('')}</div>`);
  const blank = list.filter((x) => !x.area).length;
  await Promise.all([...$('sheets').querySelectorAll('img')].map((im) => im.decode().catch(() => {})));
  $('labelN').textContent = head + (miss ? ' 사진을 몇 장 못 불러왔어요. 돌아갔다가 다시 해 주세요.' : '') + (blank ? ` 영역이 빈 것이 ${blank}개 있어요.` : ''); $('labelGo').disabled = false;
}

const reT = () => { tShown = PAGE; drawToys(); };
$('tq').oninput = $('tTheme').onchange = $('tShow').onchange = reT;
$('tMore').onclick = () => { tShown += PAGE; drawToys(); };
$('toys').onclick = (e) => {
  const b = e.target.closest('[data-toy]'); if (!b) return; const id = b.dataset.toy;
  if (!picked) { tScroll = window.scrollY; openToy(id); return; }
  if (!picked.delete(id)) picked.add(id);
  const y = window.scrollY; drawToys(); window.scrollTo(0, y); $('toys').querySelector(`[data-toy="${id}"]`).focus({ preventScroll: true });
};
$('tAdd').onclick = () => { tScroll = window.scrollY; toyForm(null); };
$('tPick').onclick = () => { picked = new Set(); $('tShow').value = 'now'; reT(); };
$('pickAll').onclick = () => { for (const x of tHit) if (x.n) picked.add(x.id); drawToys(); };
$('pickEnd').onclick = () => { picked = null; drawToys(); };
$('pickGo').onclick = () => labels(toys.filter((x) => picked.has(x.id)).sort(tOrder));
$('labelGo').onclick = () => window.print();
$('labelMore').onclick = () => { picked = new Set(onSheet.map((x) => x.id)); $('tq').value = ''; $('tShow').value = 'now'; tab('toy'); reT(); window.scrollTo(0, 0); };
$('labelBack').onclick = () => (picked || !tCur ? tab('toy') : openToy(tCur.id));
document.querySelector('[data-toyback]').onclick = () => { tCur = null; tab('toy'); window.scrollTo(0, tScroll); };
$('toyFormBack').onclick = () => (tCur ? openToy(tCur.id) : tab('toy'));
$('toyForm').onsubmit = async (e) => {
  e.preventDefault(); const go = $('toyFormGo'), x = tCur; if (go.disabled) return;
  const item = { box: $('y-box').checked, ...Object.fromEntries(TF.map((k) => [k, $('y-' + k).value])) };
  if (x) return toySend(go, 'ty.save', { id: x.id, v: x.log.length, item }, '저장했어요.', $('toyFormMsg'));
  go.disabled = true; say($('toyFormMsg'), '사진을 줄이는 중…'); let p;
  try { p = await shrinkAll($('y-pic').files); } catch (err) { go.disabled = false; return say($('toyFormMsg'), err.message, 'err'); }
  toySend(go, 'ty.save', { rid: tRid, theme: $('y-theme').value, item, pics: p }, (y) => `${noOf(y)}번으로 넣었어요. 「라벨 뽑기」로 라벨을 붙여 주세요.`, $('toyFormMsg'));
};
$('yAskForm').onsubmit = (e) => { e.preventDefault(); toySend($('yAskGo'), 'ty.ask', { id: tCur.id, ask: askNow ? askNow.id : undefined, rid: tRid, n: $('y-an').value, why: $('y-why').value }, '신청했어요. 원장님이 승인하면 대장에서 빠져요.', $('yAskMsg')); };
$('yOkForm').onsubmit = (e) => {
  e.preventDefault(); const ok = !!e.submitter && e.submitter.value === 'ok', o = askOf(tCur.id);
  toySend(e.submitter || $('yOkNo'), 'ty.ask.ok', { ask: o.id, v: o.v, ok, memo: $('yMemo').value }, ok ? '승인했어요. 개수가 줄었어요.' : '돌려보냈어요.');
};
$('yMemo').onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault(); };   // 엔터로 승인되지 않게
$('tXls').onclick = () => {
  const t = $('tTheme').value, rows = toys.filter((x) => !x.off && (!t || tKey(x)[0] === +t)).sort(tOrder), name = t ? `${t}. ${themes[t]}` : '전체';
  excel($('tXls'), $('tXlsMsg'), rows, { ...TOY_SHEET, title: `서신어린이집 교재교구대장 ${name} (${dot()})`, file: `교재교구대장 ${name}(놀이터)(${dot().slice(2)}).xlsx` });
};
