// 비품 대장: 사진 보기와 폐기 신청. stock.html 의 items, outs, draw() 들을 함께 쓴다. (2026-12-21)

// ── 사진 ─────────────────────────────────────────────────
// 한 번 본 사진 묶음은 이 기기에 남겨 다시 받지 않는다(저장소 읽기 한도).
const PICS = {};
function pics(id) {
  return PICS[id] = PICS[id] || (async () => {
    const url = '/stock-pic/' + id; let c = null;
    try { c = await caches.open('stock-pics'); const r = await c.match(url); if (r) return await r.json(); } catch { c = null; }
    const j = (await api('st.pic', { id })).pics;
    try { if (c) await c.put(url, new Response(JSON.stringify(j))); } catch { /* 자리가 없으면 다음에 다시 받는다 */ }
    return j;
  })().catch((e) => { delete PICS[id]; throw e; });
}
// pic = { id, n } 의 사진들을 상자에 그린다
async function showPics(box, pic, no, name) {
  if (!box || !pic) return;
  box.innerHTML = '<p class="hint">사진을 불러오는 중…</p>';
  try {
    const list = (await pics(pic.id))[no] || [];
    box.innerHTML = list.map((b, i) => `<img src="data:image/jpeg;base64,${esc(b)}" alt="${esc(name)} 사진 ${i + 1}">`).join('');
  } catch { box.innerHTML = '<p class="hint">사진을 불러오지 못했어요.</p>'; }
}
// 휴대폰 사진을 줄인다. 다시 그리므로 찍은 곳 같은 정보는 빠진다.
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url;
    await im.decode().catch(() => { throw new Error('이 사진은 읽을 수 없어요. 다른 사진으로 해 주세요.'); });
    const k = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.72).split(',')[1];
  } finally { URL.revokeObjectURL(url); }
}
const shrinkAll = async (files) => { const r = []; for (const f of [...files].slice(0, 3)) r.push(await shrink(f)); return r; };
function saveAs(data, name) {
  const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 9000);
}
const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

// ── 폐기 ─────────────────────────────────────────────────
const dot = () => Nori.today().replace(/-/g, '.');
const STATE = { 기다림: ['wait', '승인 기다림'], 승인: ['back', '버린 날 적기'], 반려: ['back', '돌아옴'], 끝: ['done', '끝'], 거둠: ['gone', '거둠'] };
const LIVE = ['기다림', '승인', '반려'];
const itemOf = (no) => items.find((x) => x.no === no) || {};
const held = (no, but) => outs.reduce((n, o) => n + (o.id !== but && ['기다림', '승인'].includes(o.state) ? o.lines.filter((l) => l.no === no).reduce((m, l) => m + l.n, 0) : 0), 0);
const canAsk = (x) => !x.off && !need(x) && x.now > 0 && x.now > held(x.no);
const newer = (a, b) => { const [y, n] = a.id.split('-').map(Number), [z, m] = b.id.split('-').map(Number); return z - y || m - n; };
const titleOf = (o) => itemOf(o.lines[0].no).name + (o.lines.length > 1 ? ` 외 ${o.lines.length - 1}가지` : ` ${o.lines[0].n}개`);
let out = null, ask = null;

function drawOuts() {
  const order = Object.keys(STATE), live = outs.filter((o) => LIVE.includes(o.state)).length + toyAsks.length;
  $('tabOut').innerHTML = '폐기' + (live ? `<span class="n">${live}</span>` : '');
  const kids = toyAsks.map((o) => {
    const [k, t] = o.state === '승인' ? ['back', '마저 처리하기'] : STATE[o.state];
    return `<li><button type="button" data-ask="${esc(o.toy)}"><span class="no">${esc(o.toy.replace(/~.*/, ''))}</span><span class="t">${esc(o.name)} ${o.n}개</span><span class="m">교구 · ${esc(o.by)} · ${esc(o.at)}</span><span class="chip ${k}">${t}</span></button></li>`;
  });
  $('outs').innerHTML = kids.concat([...outs].sort((a, b) => order.indexOf(a.state) - order.indexOf(b.state) || newer(a, b)).map((o) => {
    const [k, t] = STATE[o.state];
    return `<li><button type="button" data-id="${o.id}"><span class="no">${o.id.slice(2)}</span><span class="t">${esc(titleOf(o))}</span><span class="m">${esc(o.by)} · ${esc(o.at)}</span><span class="chip ${k}">${t}</span></button></li>`;
  })).join('') || '<li class="empty">아직 폐기 신청이 없어요. 「비품」이나 「교구」에서 물건을 찾아 누르면 「폐기 신청」 단추가 있어요.</li>';
}
function openOut(id, msg) {
  out = outs.find((o) => o.id === id); if (!out) return tab('out');
  const o = out, mine = o.by === Nori.me.name, king = Nori.me.role === '원장', d = o.done;
  const kv = [['폐기 이유', o.why], ['망가진 날', o.broke], ['신청', `${o.by}, ${o.at}`], ['승인', o.ok && `${o.ok.by}, ${o.ok.at}`]]
    .concat(d ? [['버린 날', d.day], ['버린 방법', d.how], ['있던 곳', d.place], ['쓸 수 있는 부품', d.parts], ['기타', d.etc]] : []).filter(([, v]) => v);
  const files = (o.files || []).map((f, i) => (f.id ? `<button class="btn ghost small" type="button" data-file="${i}">${esc(f.name.replace(/\(놀이터\).*$/, ''))}</button>` : '')).join('');
  $('outCard').innerHTML = `<h2>폐기 신청 ${o.id}</h2><p style="margin:0 0 8px"><span class="chip ${STATE[o.state][0]}">${STATE[o.state][1]}</span></p>
    ${o.memo ? `<div class="memo-box">원장님 말씀: ${esc(o.memo)}</div>` : ''}
    ${o.lines.map((l) => { const x = itemOf(l.no); return `<div class="line"><b>${l.no}번 ${esc(x.name)}</b> ${l.n}개 폐기 <span class="hint">(${o.state === '끝' ? `남은 것 ${l.left}개` : `지금 ${x.now}개`}${x.bought ? `, ${esc(x.bought)} 구입` : ''})</span><div class="pics" data-pic="${l.no}"></div></div>`; }).join('')}
    <dl class="kv">${kv.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
    <details><summary>지금까지 있었던 일</summary><ul class="log">${o.log.map((l) => `<li>${esc(l.at)} ${esc(l.what)} (${esc(l.by)})</li>`).join('')}</ul></details>
    ${o.state !== '끝' ? '' : (o.files || []).length ? `<h3>한글 서류</h3><div class="row">${files}</div><p class="hint">공유폴더 「38. 비품대장」에도 저장했어요.</p>` : '<h3>한글 서류</h3><p class="hint">원 컴퓨터가 켜져 있으면 낮 동안 한 시간에 한 번 저절로 만들어요.</p>'}
    <div class="row" style="margin-top:16px">
      ${mine && ['기다림', '반려'].includes(o.state) ? '<button class="btn small" type="button" id="oEdit">고치기</button>' : ''}
      ${(mine || king) && LIVE.includes(o.state) ? '<button class="btn ghost small" type="button" id="oDrop">신청 거두기</button>' : ''}
      ${king && o.state === '끝' ? '<button class="btn ghost small" type="button" id="oUndo">버린 날을 잘못 적었어요 (되돌리기)</button>' : ''}</div>`;
  for (const l of o.lines) { const x = itemOf(l.no); showPics($('outCard').querySelector(`[data-pic="${l.no}"]`), l.pic || x.pic, l.no, x.name); }
  $('okForm').hidden = !(king && o.state === '기다림'); $('okMemo').value = '';
  $('doneForm').hidden = !(o.state === '승인' && (mine || Nori.boss()));
  $('d-day').value = dot(); $('d-how').value = ''; $('d-parts').value = '없음'; $('d-etc').value = ''; $('d-place').value = itemOf(o.lines[0].no).place || '';
  if ($('oEdit')) $('oEdit').onclick = () => openAsk(o);
  if ($('oDrop')) $('oDrop').onclick = () => { if (confirm('이 폐기 신청을 거둘까요? 비품 수량은 그대로예요.')) outSend($('oDrop'), 'st.out.drop', { id: o.id }, '신청을 거뒀어요.'); };
  if ($('oUndo')) $('oUndo').onclick = () => { if (confirm('버린 것으로 적은 것을 되돌릴까요? 수량이 다시 늘고 「버린 날 적기」로 돌아가요. 이미 만든 한글 서류는 공유폴더에 남으니 직접 지워 주세요.')) outSend($('oUndo'), 'st.out.undo', { id: o.id, v: o.log.length }, '되돌렸어요.'); };
  for (const b of $('outCard').querySelectorAll('[data-file]')) b.onclick = async () => {
    b.disabled = true;
    try { const j = await api('st.file', { id: o.id, i: b.dataset.file }); saveAs(bytes(j.data), j.name); } catch (e) { say($('outMsg'), e.message, 'err'); }
    b.disabled = false;
  };
  say($('outMsg'), msg || '', 'ok'); Nori.view('outItem');
}
function outTook(j) {
  for (const x of j.items) { const i = items.findIndex((y) => y.no === x.no); if (i >= 0) items[i] = x; }
  for (const o of j.outs) { const i = outs.findIndex((y) => y.id === o.id); if (i >= 0) outs[i] = o; else outs.push(o); }
  draw(); drawOuts();
}
async function outSend(btn, action, body, done, msg = $('outMsg')) {
  btn.disabled = true; say(msg, '저장하는 중…');
  try { const j = await api(action, body); outTook(j); openOut(j.outs[0].id, done); } catch (e) { say(msg, e.message, 'err'); } finally { btn.disabled = false; }
}

// 신청서. o 가 있으면 고치기, 없으면 물건 하나로 새로 쓰기
function openAsk(o, no) {
  ask = o ? { id: o.id, v: o.log.length, lines: o.lines.map((l) => ({ ...l, files: null })) }
    : { rid: Date.now().toString(36) + Math.random().toString(36).slice(2, 10), lines: [{ no, n: 1, files: null }] };
  $('askT').textContent = o ? `폐기 신청 ${o.id} 고치기` : '폐기 신청';
  $('a-why').value = o ? o.why : ''; $('a-broke').value = o ? o.broke : dot(); $('askGo').textContent = o ? '다시 신청' : '신청하기';
  $('askItems').replaceChildren(...items.filter(canAsk).map((x) => new Option(`${x.no} ${x.name}`))); $('a-more').value = '';
  drawAsk(); say($('askMsg'), ''); Nori.view('ask');
}
function drawAsk() {
  $('askLines').innerHTML = ask.lines.map((l, i) => {
    const x = itemOf(l.no), max = (x.now || 0) - held(l.no, ask.id);
    const tip = l.files ? `사진 ${l.files.length}장을 골랐어요.` : l.pic ? `전에 올린 사진 ${l.pic.n}장이 있어요. 새로 고르면 바뀌어요.` : x.pic ? '안 고르면 비품 대장에 있는 사진이 서류에 들어가요.' : '물건만 나오게 찍어 주세요. 아이가 나온 사진은 올리지 마세요.';
    return `<div class="line"><b>${l.no}번 ${esc(x.name)}</b> <span class="hint">(${max}개까지)</span>
      <div class="row" style="margin-top:6px"><label for="n${i}" style="margin:0">폐기 수량</label><input id="n${i}" data-n="${i}" inputmode="numeric" maxlength="4" value="${esc(l.n)}" style="width:5em">
      ${ask.lines.length > 1 ? `<button class="linkish" type="button" data-del="${i}">빼기</button>` : ''}</div>
      <label for="p${i}">사진 (3장까지, 안 넣어도 돼요)</label><input id="p${i}" data-p="${i}" type="file" accept="image/*" multiple><p class="hint">${tip}</p></div>`;
  }).join('');
}
$('askLines').oninput = (e) => { if (e.target.dataset.n) ask.lines[e.target.dataset.n].n = e.target.value; };
$('askLines').onchange = async (e) => {
  if (!e.target.dataset.p || !e.target.files.length) return;
  const l = ask.lines[e.target.dataset.p]; $('askGo').disabled = true; say($('askMsg'), '사진을 줄이는 중…');
  try { l.files = await shrinkAll(e.target.files); say($('askMsg'), ''); e.target.nextElementSibling.textContent = `사진 ${l.files.length}장을 골랐어요.`; } catch (err) { say($('askMsg'), err.message, 'err'); }
  $('askGo').disabled = false;
};
$('askLines').onclick = (e) => { if (e.target.dataset.del) { ask.lines.splice(e.target.dataset.del, 1); drawAsk(); } };
$('a-add').onclick = () => {
  const no = parseInt($('a-more').value, 10), x = items.find((y) => y.no === no);
  const bad = !x ? '번호를 적거나 목록에서 골라 주세요.' : ask.lines.some((l) => l.no === no) ? '이미 넣은 비품이에요.' : !canAsk(x) ? `${no}번 ${x.name}은(는) 지금 신청할 수 없어요.` : ask.lines.length >= 10 ? '한 번에 10가지까지예요.' : '';
  if (!bad) { ask.lines.push({ no, n: 1, files: null }); $('a-more').value = ''; drawAsk(); }
  say($('askMsg'), bad, 'err');
};
$('a-more').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('a-add').click(); } };
$('askForm').onsubmit = (e) => {
  e.preventDefault();
  outSend($('askGo'), 'st.out', { id: ask.id, v: ask.v, rid: ask.rid, why: $('a-why').value, broke: $('a-broke').value, lines: ask.lines.map((l) => ({ no: l.no, n: l.n })),
    pics: Object.fromEntries(ask.lines.filter((l) => l.files).map((l) => [l.no, l.files])) }, '신청했어요. 원장님이 승인하면 첫 화면 「내 할 일」에 떠요.', $('askMsg'));
};
$('askBack').onclick = () => (ask.id ? openOut(ask.id) : openItem(ask.lines[0].no));
$('okForm').onsubmit = (e) => {
  e.preventDefault(); const ok = !!e.submitter && e.submitter.value === 'ok';
  outSend(e.submitter || $('okNo'), 'st.out.ok', { id: out.id, v: out.log.length, ok, memo: $('okMemo').value }, ok ? '승인했어요. 버린 뒤 날짜를 적으면 수량이 줄어요.' : '돌려보냈어요.');
};
$('okMemo').onkeydown = (e) => { if (e.key === 'Enter') e.preventDefault(); };   // 엔터로 승인되지 않게
$('doneForm').onsubmit = (e) => {
  e.preventDefault();
  outSend($('doneGo'), 'st.out.done', { id: out.id, day: $('d-day').value, how: $('d-how').value, place: $('d-place').value, parts: $('d-parts').value, etc: $('d-etc').value }, '적었어요. 수량이 줄었고, 한글 서류는 원 컴퓨터가 만들어요.');
};
$('outs').onclick = async (e) => {
  const a = e.target.closest('button[data-ask]'); if (a) { if (await loadToys()) openToy(a.dataset.ask); else tab('toy'); return; }
  const b = e.target.closest('button[data-id]'); if (b) openOut(b.dataset.id); };
document.querySelector('[data-outback]').onclick = () => tab('out');
function tab(t) {
  for (const [k, n] of [['list', 'List'], ['toy', 'Toy'], ['out', 'Out']]) { $('tab' + n).setAttribute('aria-selected', String(t === k)); $('pane' + n).hidden = t !== k; }
  Nori.view('main'); if (t === 'toy') loadToys();
}
$('tabList').onclick = () => tab('list'); $('tabOut').onclick = () => tab('out'); $('tabToy').onclick = () => tab('toy');
