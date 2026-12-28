// 비품 대장. 물건은 모두 nori/stock/item.json 한 파일에 모아 둔다(무료 저장소 한도). (2026-12-21)
//   { items: [물건], outs: [폐기 신청], toys: [교구 폐기 신청, _toy.js] }  폐기와 현재량이 한 번에 바뀌어야 해서 같은 파일에 둔다. (폐기 2026-12-21)
// 사진은 nori/stock/pic/<묶음>.json 에 { "물품번호": [jpg base64, ...] }. 한 번 올린 묶음은 안 바뀐다(화면이 기기에 남겨 둔다).
// 현재량은 손으로 못 고친다. 폐기하고 버린 날까지 적었거나, 처음 옮길 때 "확인 필요"가 붙은 것을 관리자가 바로잡을 때만 바뀐다.
const { randomBytes } = require('node:crypto');
const { readJson, writeJson, updateJson, readBin, writeBin } = require('./_store.js');

const FILE = 'nori/stock/item.json';
const MAX = 3000;
const line = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\s]+/g, ' ').trim().slice(0, max);
const count = (v, lo, hi) => { const s = String(v == null ? '' : v).replace(/,/g, '').trim(); if (!/^\d+$/.test(s)) return null; const n = Number(s); return n >= lo && n <= hi ? n : null; };
const kday = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10).replace(/-/g, '.');
const stop = (msg) => { const e = new Error(msg); e.say = msg; throw e; };

// 2026 / 2026.12 / 2026.12.21 (20261221, 2026-12-21 로 적어도 된다)
function day(v) {
  const s = line(v, 20); if (!s) return '';
  const d = s.replace(/\D/g, '');
  const m = /^(\d{4})(\d{2})?(\d{2})?$/.exec(d);
  if (!m || !/^[\d.\-/ ]+$/.test(s) || +m[1] < 1980 || +m[1] > 2100) return null;
  if (m[2] && (+m[2] < 1 || +m[2] > 12)) return null;
  if (m[3] && (+m[3] < 1 || +m[3] > new Date(Date.UTC(+m[1], +m[2], 0)).getUTCDate())) return null;
  return [m[1], m[2], m[3]].filter(Boolean).join('.');
}
const FIELDS = { name: '이름', model: '모델명', bought: '구입일', shop: '구입처', price: '가격', priceNote: '가격 메모', qty: '구입수량', place: '있는 곳', note: '비고' };

function clean(d) {
  const x = { name: line(d.name, 60), model: line(d.model, 80), bought: day(d.bought), shop: line(d.shop, 40),
    price: count(d.price, 0, 1e10), priceNote: line(d.priceNote, 60), qty: count(d.qty, 1, 9999), place: line(d.place, 40), note: line(d.note, 200) };
  if (!x.name) stop('이름을 적어 주세요.');
  if (x.bought === null) stop('구입일은 2026.12.21처럼 적어 주세요. 달까지만 적어도 돼요.');
  if (line(d.price, 20) && x.price === null) stop('가격은 숫자로 적어 주세요.');
  if (x.qty === null) stop('구입수량을 1개 이상 숫자로 적어 주세요.');
  return x;
}
const need = (f) => { if (!f) stop('아직 비품을 옮기지 않았어요.'); return f; };
const find = (f, no) => f.items.find((x) => x.no === Number(no)) || stop('그 비품을 찾지 못했어요.');
const PIC = 'nori/stock/pic/', RE_PIC = /^[0-9a-f]{16}$/;
const FROM = { 2026: 4 };            // 2026년은 한글 조서에 2026-3까지 썼다
const OPEN = ['기다림', '승인'];
const isMgr = (me) => me.role === '원장' || !!me.mgr;
// 아직 안 끝난 폐기 신청에 묶여 있는 수량
const held = (f, no, but) => (f.outs || []).reduce((n, o) => n + (o.id !== but && OPEN.includes(o.state) ? o.lines.filter((l) => l.no === no).reduce((m, l) => m + l.n, 0) : 0), 0);
const findOut = (f, id) => (need(f).outs || []).find((o) => o.id === id) || stop('그 폐기 신청을 찾지 못했어요.');
const same = (b, o) => { if (Number(b.v) !== (o.log || []).length) stop('그 사이 이 신청이 바뀌었어요. 화면을 새로 열어 주세요.'); };
const note = (o, me, what) => { o.log = [...(o.log || []), { at: kday(), by: me.name, what }]; };
const fullDay = (v, msg) => { const d = day(v); if (!d || d.length !== 10) stop(msg); return d; };
// 사진을 묶음 하나로 올린다. pics: { 번호: [base64] } → 묶음 이름 (사진이 없으면 빈 글자)
async function savePics(pics, max) {
  const out = {}; let n = 0, size = 0;
  for (const [no, list] of Object.entries(pics && typeof pics === 'object' ? pics : {})) {
    if (!/^(\d{1,5}|\d{1,2}-\d{1,4}(~\d)?|p)$/.test(no) || !Array.isArray(list)) continue;
    for (const p of list.slice(0, 3)) {
      if (typeof p !== 'string' || !p.startsWith('/9j/') || !/^[A-Za-z0-9+/]+=*$/.test(p)) stop('사진을 읽지 못했어요. 다른 사진으로 해 주세요.');
      (out[no] = out[no] || []).push(p); n++; size += p.length;
    }
  }
  if (!n) return ['', out];
  if (n > max || size > 4e6) stop('사진이 너무 많아요. 몇 장 빼고 다시 해 주세요.');
  const id = randomBytes(8).toString('hex'); await writeJson(PIC + id + '.json', out); return [id, out];
}
const put = (f, item) => ({ data: f, out: { item } });

const ACTIONS = {
  'st.list': async () => { const f = await readJson(FILE); return { items: f ? f.items : [], outs: (f && f.outs) || [], toys: (f && f.toys) || [], ready: !!f }; },
  // 넣기(번호 없음)와 고치기. rid 는 화면이 만든 표시로, 같은 것을 두 번 보내도 하나만 들어가게 한다.
  'st.save': (me, b) => {
    const d = clean(b.item || {}), rid = line(b.rid, 40), at = kday();
    return updateJson(FILE, (f) => {
      need(f);
      if (b.no == null) {
        if (!rid) stop('다시 눌러 주세요.');
        const dup = f.items.find((x) => x.rid === rid); if (dup) return { out: { item: dup } };
        if (f.items.length >= MAX) stop('비품이 너무 많아요. 원장님께 말씀해 주세요.');
        const item = { no: f.items.reduce((m, x) => Math.max(m, x.no), 0) + 1, ...d, now: d.qty, check: [], rid, log: [{ at, by: me.name, what: '새로 넣음' }] };
        f.items.push(item); return put(f, item);
      }
      const x = find(f, b.no);
      const diff = Object.keys(FIELDS).filter((k) => (x[k] ?? '') !== (d[k] ?? ''));
      if (!diff.length) return { out: { item: x } };
      if (Number(b.v) !== (x.log || []).length) stop('그 사이 다른 분이 이 비품을 고쳤어요. 목록에서 다시 열어 주세요.');
      const show = (v) => (v == null || v === '' ? '빈칸' : v);
      // 한 번도 줄지 않은 물건의 구입수량을 바로잡으면 현재량도 따라간다. 줄어든 적이 있으면 현재량은 그대로 둔다.
      const whole = x.now === x.qty && !(x.check || []).length;
      if (diff.includes('qty') && d.qty < held(f, x.no)) stop('폐기 신청한 수량보다 적게 적을 수 없어요.');
      if (diff.includes('qty')) { if (whole) x.now = d.qty; else if (x.now != null && d.qty < x.now) stop(`지금 ${x.now}개가 있어서 구입수량을 그보다 적게 적을 수 없어요.`); }
      x.log = [...(x.log || []), { at, by: me.name, what: diff.map((k) => `${FIELDS[k]}: ${show(x[k])} → ${show(d[k])}`).join(', ').slice(0, 400) }];
      Object.assign(x, d); return put(f, x);
    });
  },
  // "확인 필요"를 풀며 실제로 있는 수량을 한 번 바로잡는다
  'st.fix': (me, b) => {
    const now = count(b.now, 0, 9999); if (now === null) stop('지금 있는 수량을 숫자로 적어 주세요. 없으면 0이에요.');
    const why = line(b.why, 100);
    return updateJson(FILE, (f) => {
      const x = find(need(f), b.no);
      if (!(x.check || []).length) stop('이미 확인한 비품이에요. 화면을 새로 열어 주세요.');
      if (x.qty != null && now > x.qty) stop(`구입수량(${x.qty}개)보다 많아요. 구입수량이 틀렸으면 먼저 고쳐 주세요.`);
      x.log = [...(x.log || []), { at: kday(), by: me.name, what: `확인함: 현재량 ${x.now == null ? '빈칸' : x.now} → ${now}${why ? ` (${why})` : ''}` }];
      if (x.qty == null) x.qty = now || null;
      x.now = now; x.check = []; return put(f, x);
    });
  },
  // 잘못 넣은 것: 지우지 않고 취소로 표시한다. 다시 살릴 수 있다.
  'st.cancel': (me, b) => updateJson(FILE, (f) => {
    const x = find(need(f), b.no), off = !!b.off;
    if (!!x.off === off) return { out: { item: x } };
    if (off && held(f, x.no)) stop('폐기 신청이 걸려 있는 비품이에요. 신청을 먼저 정리해 주세요.');
    x.off = off; x.log = [...(x.log || []), { at: kday(), by: me.name, what: off ? '잘못 넣어 취소함' : '취소를 되돌림' }];
    return put(f, x);
  }),
  'st.pic': async (me, b) => { if (!RE_PIC.test(b.id || '')) stop('사진을 찾지 못했어요.'); return { pics: (await readJson(PIC + b.id + '.json', { cached: true })) || {} }; },
  // 물건 사진을 붙이거나 바꾼다
  'st.photo': async (me, b) => {
    const no = Number(b.no); find(need(await readJson(FILE)), no);
    const [id, pics] = await savePics({ [no]: b.pics }, 3); if (!id) stop('사진을 골라 주세요.');
    return updateJson(FILE, (f) => { const x = find(need(f), no); x.log = [...(x.log || []), { at: kday(), by: me.name, what: x.pic ? '사진을 바꿈' : '사진을 붙임' }]; x.pic = { id, n: pics[no].length }; return put(f, x); });
  },

  // ── 폐기: 신청(누구나) → 승인·반려(원장님) → 버린 날 적기(신청한 사람, 관리자). 버린 날을 적어야 현재량이 준다 ──
  'st.out': async (me, b) => {
    const rid = line(b.rid, 40), why = line(b.why, 200), broke = fullDay(b.broke, '망가진 날은 2026.12.21처럼 적어 주세요.');
    if (!rid && !b.id) stop('다시 눌러 주세요.');
    if (!why) stop('왜 폐기하는지 적어 주세요.');
    if (broke > kday()) stop('망가진 날이 오늘보다 뒤예요.');
    const want = Array.isArray(b.lines) ? b.lines : []; if (!want.length || want.length > 10) stop('비품을 1가지에서 10가지까지 골라 주세요.');
    const lines = want.map((l) => ({ no: Number(l.no), n: count(l.n, 1, 9999) }));
    if (new Set(lines.map((l) => l.no)).size !== lines.length) stop('같은 비품이 두 번 들어 있어요.');
    const check = (f) => {
      need(f); const old = b.id ? findOut(f, b.id) : (f.outs || []).find((o) => o.rid === rid);
      if (!b.id && old) return { old };
      if (old) { if (old.by !== me.name) stop('신청한 분만 고칠 수 있어요.'); if (!['기다림', '반려'].includes(old.state)) stop('이미 승인된 신청이라 고칠 수 없어요.'); same(b, old); }
      for (const l of lines) {
        const x = find(f, l.no), free = (x.now || 0) - held(f, l.no, old && old.id);
        if (l.n === null) stop(`${x.name}: 몇 개를 폐기하는지 숫자로 적어 주세요.`);
        if ((x.check || []).length) stop(`${x.name}은(는) 수량 확인이 끝나야 신청할 수 있어요. 관리자에게 말씀해 주세요.`);
        if (x.off || !x.now) stop(`${x.name}은(는) 지금 없는 비품이에요.`);
        if (l.n > free) stop(free > 0 ? `${x.name}은(는) ${free}개까지만 신청할 수 있어요.` : `${x.name}은(는) 이미 폐기 신청이 되어 있어요.`);
      }
      return { mine: old };
    };
    const first = check(await readJson(FILE)); if (first.old) return { outs: [first.old], items: [] };   // 사진을 올리기 전에 먼저 본다
    const [pic, pics] = await savePics(b.pics, 20);
    return updateJson(FILE, (f) => {
      const c = check(f); if (c.old) return { out: { outs: [c.old], items: [] } };
      let o = c.mine; f.outs = f.outs || [];
      if (!o) {
        const y = kday().slice(0, 4);
        o = { id: `${y}-${f.outs.filter((x) => x.id.startsWith(y + '-')).reduce((m, x) => Math.max(m, Number(x.id.slice(5))), (FROM[y] || 1) - 1) + 1}`, rid, by: me.name, log: [] }; f.outs.push(o); note(o, me, '폐기 신청');
      } else note(o, me, '고쳐서 다시 신청');
      const had = Object.fromEntries((o.lines || []).map((l) => [l.no, l]));
      // 새 사진을 안 고른 물건은 전에 올린 사진을 그대로 둔다
      o.lines = lines.map((l) => ({ ...l, pic: pics[l.no] ? { id: pic, n: pics[l.no].length } : (had[l.no] || {}).pic || null }));
      Object.assign(o, { why, broke, at: kday(), state: '기다림', memo: '' });
      return { data: f, out: { outs: [o], items: [] } };
    });
  },
  'st.out.ok': (me, b) => updateJson(FILE, (f) => {
    const o = findOut(f, b.id), memo = line(b.memo, 200);
    if (o.state !== '기다림') stop('이미 처리한 신청이에요. 화면을 새로 열어 주세요.');
    same(b, o); if (!b.ok && !memo) stop('왜 돌려보내는지 적어 주세요.');
    o.state = b.ok ? '승인' : '반려'; o.memo = memo; o.ok = b.ok ? { at: kday(), by: me.name } : null;
    note(o, me, b.ok ? '승인' : `반려: ${memo}`); return { data: f, out: { outs: [o], items: [] } };
  }),
  'st.out.drop': (me, b) => updateJson(FILE, (f) => {
    const o = findOut(f, b.id); if (o.by !== me.name && me.role !== '원장') stop('신청한 분만 거둘 수 있어요.');
    if (o.state === '거둠') return { out: { outs: [o], items: [] } };
    if (o.state === '끝') stop('이미 버린 것으로 적은 신청이에요.');
    o.state = '거둠'; note(o, me, '신청을 거둠'); return { data: f, out: { outs: [o], items: [] } };
  }),
  'st.out.done': (me, b) => {
    const d = { day: fullDay(b.day, '버린 날은 2026.12.21처럼 적어 주세요.'), how: line(b.how, 100), place: line(b.place, 40), parts: line(b.parts, 100) || '없음', etc: line(b.etc, 200) };
    if (d.day > kday()) stop('버린 날이 오늘보다 뒤예요.');
    if (!d.how) stop('어떻게 버렸는지 적어 주세요.'); if (!d.place) stop('있던 곳을 적어 주세요.');
    return updateJson(FILE, (f) => {
      const o = findOut(f, b.id); if (o.by !== me.name && !isMgr(me)) stop('신청한 분이나 관리자만 적을 수 있어요.');
      if (o.state === '끝') return { out: { outs: [o], items: [] } };
      if (o.state !== '승인') stop('원장님이 승인한 뒤에 적을 수 있어요.');
      if (d.day < o.ok.at) stop(`승인한 날(${o.ok.at})보다 앞이에요. 버린 날을 다시 봐 주세요.`);
      const items = o.lines.map((l) => {
        const x = find(f, l.no); if ((x.now || 0) < l.n) stop(`${x.name}의 수량이 맞지 않아요. 원장님께 말씀해 주세요.`);
        x.now -= l.n; l.left = x.now;
        x.lost = [x.lost, o.broke].filter(Boolean).join(', '); x.okd = [x.okd, o.ok.at].filter(Boolean).join(', ');
        x.log = [...(x.log || []), { at: kday(), by: me.name, what: `${l.n}개 폐기 (신청 ${o.id}, 버린 날 ${d.day}), 남은 것 ${x.now}개` }]; return x;
      });
      o.done = { ...d, by: me.name, at: new Date().toISOString() }; o.state = '끝'; o.files = []; note(o, me, `버린 날 ${d.day} 적음`);
      return { data: f, out: { outs: [o], items } };
    });
  },
  // 버린 날을 잘못 적었을 때 원장님이 되돌린다: 수량이 돌아오고 '승인' 상태가 된다
  'st.out.undo': (me, b) => updateJson(FILE, (f) => {
    const o = findOut(f, b.id); if (o.state !== '끝') stop('되돌릴 것이 없어요. 화면을 새로 열어 주세요.'); same(b, o);
    const cut = (s, v) => { const a = String(s || '').split(', '), i = a.lastIndexOf(v); if (i >= 0) a.splice(i, 1); return a.join(', '); };
    const items = o.lines.map((l) => { const x = find(f, l.no); x.now = (x.now || 0) + l.n; delete l.left; x.lost = cut(x.lost, o.broke); x.okd = cut(x.okd, o.ok.at);
      x.log = [...(x.log || []), { at: kday(), by: me.name, what: `폐기(${o.id})를 되돌림, 지금 ${x.now}개` }]; return x; });
    o.state = '승인'; o.done = null; o.files = []; note(o, me, '버린 것으로 적은 것을 되돌림'); return { data: f, out: { outs: [o], items } };
  }),
  'st.file': async (me, b) => {
    const o = findOut(await readJson(FILE), b.id), x = (o.files || [])[Number(b.i)]; if (!x) stop('아직 한글 파일이 없어요.');
    const buf = await readBin(HWP + x.id + '.hwpx'); if (!buf) stop('파일을 찾지 못했어요.');
    return { name: x.name, data: buf.toString('base64') };
  },
};
const HWP = 'nori/files/';
const MGR = new Set(['st.save', 'st.fix', 'st.cancel', 'st.photo']), BOSS = new Set(['st.out.ok', 'st.out.undo']);   // 비품을 넣고 고치는 일은 원장님·관리자

async function run(me, b) {
  const fn = Object.hasOwn(ACTIONS, b.action) && ACTIONS[b.action];
  if (!fn) return [400, { error: '알 수 없는 일이에요.' }];
  if (MGR.has(b.action) && !isMgr(me)) return [403, { error: '비품은 원장님과 관리자만 넣고 고칠 수 있어요.' }];
  if (BOSS.has(b.action) && me.role !== '원장') return [403, { error: '폐기 승인은 원장님만 할 수 있어요.' }];
  try { return [200, await fn(me, b)]; } catch (e) { if (e.say) return [400, { error: e.say }]; throw e; }
}

// 처음 한 번만. 이미 있으면 덮어쓰지 않는다.
function importAll(list) {
  if (!Array.isArray(list) || !list.length || list.length > MAX) return { error: '자료가 없어요.' };
  const at = kday(), seen = new Set(), items = [];
  for (const d of list) {
    const no = count(d.no, 1, 99999); if (!no || seen.has(no) || !line(d.name, 60)) return { error: `번호나 이름이 이상해요: ${line(d.no, 10)}` };
    seen.add(no);
    const old = Object.fromEntries(Object.entries(d.old || {}).filter(([, v]) => v !== '' && v != null).map(([k, v]) => [line(k, 20), line(v, 120)]));
    items.push({ no, name: line(d.name, 60), model: line(d.model, 80), bought: line(d.bought, 20), shop: line(d.shop, 40), price: count(d.price, 0, 1e10), priceNote: line(d.priceNote, 60),
      qty: count(d.qty, 0, 9999), now: count(d.now, 0, 9999), place: line(d.place, 40), note: line(d.note, 200), lost: line(d.lost, 100), okd: line(d.okd, 100),
      check: (Array.isArray(d.check) ? d.check : []).slice(0, 5).map((c) => line(c, 200)), old, log: [{ at, by: '', what: '예전 비품대장에서 옮김' }] });
  }
  items.sort((x, y) => x.no - y.no);
  return updateJson(FILE, (f) => (f ? { out: { error: '이미 비품이 들어 있어서 넣지 않았어요.' } } : { data: { items }, out: { ok: true, count: items.length } }));
}

// ── 원 컴퓨터(관리자 열쇠): 한글 서류 만들기, 예전 사진 넣기, 사진 백업 ──
async function admin(b, users) {
  try {
    if (b.action === 'st.pic.get') return [200, await ACTIONS['st.pic'](null, b)];
    if (b.action === 'st.pic.import') {
      const f = need(await readJson(FILE)), pics = Object.fromEntries(Object.entries(b.pics || {}).filter(([no]) => f.items.some((x) => x.no === Number(no) && !x.pic)));
      const [id, got] = await savePics(pics, 40); if (!id) return [200, { count: 0 }];
      return [200, await updateJson(FILE, (g) => { let n = 0; for (const x of g.items) if (got[x.no] && !x.pic) { x.pic = { id, n: got[x.no].length }; n++; } return { data: g, out: { count: n } }; })];
    }
    if (b.action === 'st.pending') {   // 버린 날까지 적었는데 아직 한글로 안 만든 것. 리스트에는 그해 것을 모두 싣는다
      const f = (await readJson(FILE)) || { items: [] }, outs = f.outs || [], todo = outs.filter((o) => o.state === '끝' && !(o.files || []).length);
      if (!todo.length) return [200, { todo: [] }];
      const u = await users(), done = outs.filter((o) => o.state === '끝'), nos = new Set(done.flatMap((o) => o.lines.map((l) => l.no)));
      return [200, { todo: todo.map((o) => o.id), outs: done, items: f.items.filter((x) => nos.has(x.no)), boss: (u.list.find((x) => x.role === '원장') || {}).name || '', jum: (u.list.find((x) => x.jum) || {}).name || '' }];
    }
    if (b.action === 'st.stored') {    // files: [{ name, data }]. 그 사이 되돌렸으면(done 시각이 다르면) 붙이지 않는다
      const list = (Array.isArray(b.files) ? b.files : []).slice(0, 3), o = findOut(await readJson(FILE), b.id);
      if (!list.length) stop('파일이 없어요.');
      if (!o.done || o.done.at !== b.at) return [200, { ok: false }];
      const files = []; for (const x of list) { const id = randomBytes(8).toString('hex'); if (x.data) await writeBin(HWP + id + '.hwpx', Buffer.from(x.data, 'base64')); files.push({ id: x.data ? id : '', name: line(x.name, 120) }); }
      return [200, await updateJson(FILE, (f) => { const p = findOut(f, b.id); if (!p.done || p.done.at !== b.at) return { out: { ok: false } }; p.files = files; return { data: f, out: { ok: true } }; })];
    }
    return [400, { error: '알 수 없는 일이에요.' }];
  } catch (e) { if (e.say) return [400, { error: e.say }]; throw e; }
}
// 첫 화면 「내 할 일」
async function todo(me, add) {
  const f = await readJson(FILE), outs = [...((f && f.outs) || []), ...((f && f.toys) || [])]; if (!outs.length) return;
  const kids = (s) => (f.toys || []).filter((o) => o.state === s).length, done = (f.outs || []).filter((o) => o.state === '승인' && o.by === me.name).length;
  const n = (s, mine) => outs.filter((o) => o.state === s && (!mine || o.by === me.name)).length;
  if (me.role === '원장') add('비품', `폐기 승인 기다리는 것 ${n('기다림') + kids('승인')}건`, '비품·교구 대장에서 승인해 주세요', '/stock#out', n('기다림') + kids('승인'));
  add('비품', `버린 날을 적을 폐기 ${done}건`, '승인됐어요. 버린 뒤 날짜와 방법을 적어 주세요', '/stock#out', done);
  add('비품', `돌아온 폐기 신청 ${n('반려', true)}건`, '고쳐서 다시 신청하거나 거둬 주세요', '/stock#out', n('반려', true));
}
module.exports = { FILE, run, importAll, admin, todo, line, count, kday, stop, isMgr, savePics };
