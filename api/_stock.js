// 비품 대장. 물건은 모두 nori/stock/item.json 한 파일에 모아 둔다(무료 저장소 한도). (2026-12-21)
// 현재량은 손으로 못 고친다. 폐기가 승인되거나, 처음 옮길 때 "확인 필요"가 붙은 것을 관리자가 바로잡을 때만 바뀐다.
const { readJson, updateJson } = require('./_store.js');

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
const put = (f, item) => ({ data: f, out: { item } });

const ACTIONS = {
  'st.list': async () => { const f = await readJson(FILE); return { items: f ? f.items : [], ready: !!f }; },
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
    x.off = off; x.log = [...(x.log || []), { at: kday(), by: me.name, what: off ? '잘못 넣어 취소함' : '취소를 되돌림' }];
    return put(f, x);
  }),
};
const MGR = new Set(['st.save', 'st.fix', 'st.cancel']);   // 비품을 넣고 고치는 일은 원장님·관리자

async function run(me, b) {
  const fn = Object.hasOwn(ACTIONS, b.action) && ACTIONS[b.action];
  if (!fn) return [400, { error: '알 수 없는 일이에요.' }];
  if (MGR.has(b.action) && me.role !== '원장' && !me.mgr) return [403, { error: '비품은 원장님과 관리자만 넣고 고칠 수 있어요.' }];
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
module.exports = { FILE, run, importAll };
