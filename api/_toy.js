// 교재교구 대장. 물건은 nori/stock/toy.json 한 파일: { themes: { 13: '가을' }, items: [교구] } (2026-12-21)
//   교구 { id: '13-8', name, n: 지금 개수, area: 영역, place, box: 리빙박스에 있음, note, by, gone: { at, why }, outs: [폐기한 기록], check, pic, old, log }
// 폐기 신청은 비품 파일(item.json)의 toys 에 둔다. 첫 화면 「내 할 일」이 파일을 하나 더 읽지 않게 하려고(저장소 읽기 한도).
//   교구는 서류가 없어서 원장님이 승인하면 바로 개수가 준다. 끝난 신청은 지우고, 기록은 교구에 남긴다.
// 번호는 주제마다 마지막 번호 다음. 폐기한 번호는 다시 쓰지 않는다. 겹친 옛 번호는 뒤에 ~2 를 붙여 따로 둔다.
const { randomBytes } = require('node:crypto');
const { readJson, updateJson } = require('./_store.js');
const { FILE: ITEM, line, count, kday, stop, isMgr, savePics } = require('./_stock.js');

const FILE = 'nori/stock/toy.json';
const MAX = 4000;
const RE_ID = /^\d{1,2}-\d{1,4}(~\d)?$/;
const FIELDS = { name: '이름', n: '개수', area: '영역', place: '있는 곳', box: '리빙박스', note: '비고' };
const need = (f) => { if (!f) stop('아직 교구를 옮기지 않았어요.'); return f; };
const find = (f, id) => need(f).items.find((x) => x.id === id) || stop('그 교구를 찾지 못했어요.');
const log = (x, me, what) => { x.log = [...(x.log || []), { at: kday(), by: me ? me.name : '', what }]; };
const put = (f, item) => ({ data: f, out: { item } });
const same = (b, x) => { if (Number(b.v) !== (x.log || []).length) stop('그 사이 다른 분이 이 교구를 고쳤어요. 목록에서 다시 열어 주세요.'); };
const mine = (me, x) => { if (x.by !== me.name && !isMgr(me)) stop('넣은 분이나 관리자만 고칠 수 있어요.'); };
const asks = (f) => (f && f.toys) || [];
const findAsk = (f, id) => asks(f).find((o) => o.id === id) || stop('이미 처리했거나 거둔 신청이에요. 화면을 새로 열어 주세요.');
const tellAsk = (f) => ({ data: f, out: { toys: asks(f) } });

function clean(d) {
  const x = { name: line(d.name, 60), n: count(d.n, 1, 999), area: line(d.area, 30), place: line(d.place, 40), box: !!d.box, note: line(d.note, 200) };
  if (!x.name) stop('이름을 적어 주세요.');
  if (x.n === null) stop('개수를 1개 이상 숫자로 적어 주세요.');
  return x;
}

const ACTIONS = {
  'ty.list': async () => { const f = await readJson(FILE); return { items: f ? f.items : [], themes: f ? f.themes : {}, ready: !!f }; },
  // 넣기(id 없음, 누구나)와 고치기(넣은 사람, 관리자)
  'ty.save': async (me, b) => {
    const d = clean(b.item || {}), rid = line(b.rid, 40), theme = count(b.theme, 1, 99);
    if (!b.id) {
      if (!rid) stop('다시 눌러 주세요.');
      const f = need(await readJson(FILE)); if (!Object.hasOwn(f.themes, String(theme))) stop('주제를 골라 주세요.');
      const dup = f.items.find((x) => x.rid === rid); if (dup) return { item: dup };
      if (f.items.length >= MAX) stop('교구가 너무 많아요. 원장님께 말씀해 주세요.');
    }
    const [pid, pics] = b.id ? [''] : await savePics({ p: b.pics }, 3);
    return updateJson(FILE, (f) => {
      need(f);
      if (!b.id) {
        const dup = f.items.find((x) => x.rid === rid); if (dup) return { out: { item: dup } };
        const no = f.items.reduce((m, x) => { const [t, s] = x.id.split(/[-~]/).map(Number); return t === theme ? Math.max(m, s) : m; }, 0) + 1;
        const x = { id: `${theme}-${no}`, ...d, by: me.name, gone: null, check: [], rid, pic: pid ? { id: pid, n: pics.p.length, k: 'p' } : null }; log(x, me, '새로 넣음');
        f.items.push(x); return put(f, x);
      }
      const x = find(f, b.id); mine(me, x); if (!x.n || x.off) stop('지금 없는 교구라 고칠 수 없어요.');
      const diff = Object.keys(FIELDS).filter((k) => (x[k] ?? '') !== d[k] && !(k === 'box' && !!x.box === d.box)); if (!diff.length) return { out: { item: x } };
      same(b, x); const show = (v) => (v === true ? '있음' : v === false ? '없음' : v == null || v === '' ? '빈칸' : v);
      if (diff.includes('n') && d.n < x.n) stop('개수를 줄이려면 「폐기 신청」을 눌러 주세요.');
      log(x, me, diff.map((k) => `${FIELDS[k]}: ${show(x[k])} → ${show(d[k])}`).join(', ').slice(0, 400));
      Object.assign(x, d); return put(f, x);
    });
  },
  'ty.photo': async (me, b) => {
    mine(me, find(await readJson(FILE), b.id));
    const [id, pics] = await savePics({ p: b.pics }, 3); if (!id) stop('사진을 골라 주세요.');
    return updateJson(FILE, (f) => { const x = find(f, b.id); log(x, me, x.pic ? '사진을 바꿈' : '사진을 붙임'); x.pic = { id, n: pics.p.length, k: 'p' }; return put(f, x); });
  },
  // 옮길 때 붙은 「확인 필요」를 푼다. 실제로 없으면 폐기 신청으로 이어진다.
  'ty.check': (me, b) => updateJson(FILE, (f) => {
    const x = find(f, b.id); if (!(x.check || []).length) return { out: { item: x } };
    x.check = []; log(x, me, `확인함${line(b.why, 100) ? `: ${line(b.why, 100)}` : ''}`); return put(f, x);
  }),
  'ty.cancel': async (me, b) => {
    const off = !!b.off; if (off && asks(await readJson(ITEM)).some((o) => o.toy === b.id)) stop('폐기 신청이 걸려 있는 교구예요. 신청을 먼저 정리해 주세요.');
    return updateJson(FILE, (f) => { const x = find(f, b.id); if (!!x.off === off) return { out: { item: x } }; x.off = off; log(x, me, off ? '잘못 넣어 취소함' : '취소를 되돌림'); return put(f, x); });
  },

  // ── 폐기: 신청(누구나) → 승인·반려(원장님) ──
  'ty.ask': async (me, b) => {
    const rid = line(b.rid, 40), n = count(b.n, 1, 999), why = line(b.why, 200);
    if (!rid && !b.ask) stop('다시 눌러 주세요.');
    if (n === null) stop('몇 개를 폐기하는지 숫자로 적어 주세요.'); if (!why) stop('왜 폐기하는지 적어 주세요.');
    const x = find(await readJson(FILE), b.id);
    if (!x.n || x.off) stop('지금 없는 교구예요.'); if (n > x.n) stop(`${x.n}개까지만 신청할 수 있어요.`);
    return updateJson(ITEM, (f) => {
      if (!f) stop('비품 대장을 먼저 옮겨 주세요.'); f.toys = asks(f);
      const old = b.ask ? findAsk(f, b.ask) : f.toys.find((o) => o.rid === rid);
      if (!b.ask && old) return { out: { toys: f.toys } };
      if (old) { if (old.by !== me.name || old.toy !== x.id) stop('신청한 분만 고칠 수 있어요.'); if (!['기다림', '반려'].includes(old.state)) stop('이미 승인된 신청이라 고칠 수 없어요.'); }
      else if (f.toys.some((o) => o.toy === x.id)) stop('이미 폐기 신청이 되어 있는 교구예요.');
      const o = old || { id: 't' + randomBytes(5).toString('hex'), rid, toy: x.id, by: me.name, v: 0 }; if (!old) f.toys.push(o);
      Object.assign(o, { name: x.name, n, why, at: kday(), state: '기다림', memo: '', v: o.v + 1 }); return tellAsk(f);
    });
  },
  'ty.ask.drop': (me, b) => updateJson(ITEM, (f) => {
    const o = asks(f).find((y) => y.id === b.ask); if (!o) return { out: { toys: asks(f) } };
    if (o.by !== me.name && me.role !== '원장') stop('신청한 분만 거둘 수 있어요.'); if (o.state === '승인') stop('이미 승인된 신청이에요.');
    f.toys = f.toys.filter((y) => y !== o); return tellAsk(f);
  }),
  // 두 파일을 고치므로 차례가 있다: 신청을 '승인'으로 잠그고 → 교구 개수를 줄이고 → 신청을 지운다.
  // 가운데서 끊기면 '승인'으로 남고, 다시 누르면 이어서 한다(같은 신청으로 두 번 줄지 않는다).
  'ty.ask.ok': async (me, b) => {
    const memo = line(b.memo, 200); if (!b.ok && !memo) stop('왜 돌려보내는지 적어 주세요.');
    const { o, toys } = await updateJson(ITEM, (f) => {
      const y = findAsk(f, b.ask); if (y.state === '승인' && b.ok) return { out: { o: y } };
      if (y.state !== '기다림' || Number(b.v) !== y.v) stop('그 사이 이 신청이 바뀌었어요. 화면을 새로 열어 주세요.');
      y.state = b.ok ? '승인' : '반려'; y.memo = memo; y.v++; return { data: f, out: { o: y, toys: f.toys } };
    });
    if (!b.ok) return { toys };
    const { item } = await updateJson(FILE, (f) => {
      const x = find(f, o.toy); x.outs = x.outs || []; if (x.outs.some((y) => y.id === o.id)) return { out: { item: x } };
      const n = Math.min(o.n, x.n); x.n -= n; x.outs.push({ id: o.id, n, at: kday(), why: o.why }); x.check = x.n ? x.check : [];
      if (!x.n) x.gone = { at: kday(), why: o.why };
      log(x, me, `${n}개 폐기 승인 (신청 ${o.by}: ${o.why}), 남은 것 ${x.n}개`); return put(f, x);
    });
    return { item, ...await updateJson(ITEM, (f) => { f.toys = asks(f).filter((y) => y.id !== o.id); return tellAsk(f); }) };
  },
  // 폐기를 되돌린다(원장님). 예전 대장에서 폐기로 옮겨 온 것도 실제로 있으면 살릴 수 있다.
  'ty.undo': (me, b) => updateJson(FILE, (f) => {
    const x = find(f, b.id); same(b, x); const last = (x.outs || []).pop(); if (!last && !x.gone) stop('되돌릴 것이 없어요.');
    x.n += last ? last.n : 1; x.gone = null; log(x, me, `폐기를 되돌림, 지금 ${x.n}개`); return put(f, x);
  }),
};
const MGR = new Set(['ty.check', 'ty.cancel']), BOSS = new Set(['ty.ask.ok', 'ty.undo']);

async function run(me, b) {
  const fn = Object.hasOwn(ACTIONS, b.action) && ACTIONS[b.action];
  if (!fn) return [400, { error: '알 수 없는 일이에요.' }];
  if (MGR.has(b.action) && !isMgr(me)) return [403, { error: '원장님과 관리자만 할 수 있어요.' }];
  if (BOSS.has(b.action) && me.role !== '원장') return [403, { error: '원장님만 할 수 있어요.' }];
  try { return [200, await fn(me, b)]; } catch (e) { if (e.say) return [400, { error: e.say }]; throw e; }
}

// ── 원 컴퓨터(관리자 열쇠): 예전 대장을 주제 하나씩 옮긴다 (놀이터\toy_import.py). 이미 있는 주제는 건드리지 않는다 ──
async function admin(b) {
  try {
    if (b.action === 'ty.import') {
      const t = count(b.theme, 1, 99), name = line(b.name, 20), list = Array.isArray(b.items) ? b.items : [], seen = new Set();
      if (!t || !name || !list.length || list.length > 500) stop('자료가 없어요.');
      const items = list.map((d) => {
        const id = line(d.id, 12); if (!RE_ID.test(id) || !id.startsWith(t + '-') || seen.has(id) || !line(d.name, 60)) stop(`번호나 이름이 이상해요: ${id}`); seen.add(id);
        const n = count(d.n, 0, 999); if (n === null) stop(`개수가 이상해요: ${id}`);
        const x = { id, name: line(d.name, 60), n, area: line(d.area, 30), place: line(d.place, 40), box: !!d.box, note: line(d.note, 200), by: '',
          gone: n ? null : { at: line(d.gone && d.gone.at, 10), why: line(d.gone && d.gone.why, 100), ...(d.gone && d.gone.moved ? { moved: true } : {}) },
          check: (Array.isArray(d.check) ? d.check : []).slice(0, 5).map((c) => line(c, 200)), pic: null, old: Object.fromEntries(Object.entries(d.old || {}).slice(0, 5).map(([k, v]) => [line(k, 20), line(v, 120)])) };
        log(x, null, '예전 교재교구대장에서 옮김'); return x;
      });
      return [200, await updateJson(FILE, (f) => {
        const g = f || { themes: {}, items: [] }; if (Object.hasOwn(g.themes, String(t))) stop('이미 옮긴 주제라 넣지 않았어요.');
        g.themes[t] = name; g.items.push(...items); return { data: g, out: { ok: true, count: items.length } };
      })];
    }
    if (b.action === 'ty.pic.import') {
      const f = need(await readJson(FILE)), pics = Object.fromEntries(Object.entries(b.pics || {}).filter(([id]) => f.items.some((x) => x.id === id && !x.pic)));
      const [id, got] = await savePics(pics, 60); if (!id) return [200, { count: 0 }];
      return [200, await updateJson(FILE, (g) => { let n = 0; for (const x of g.items) if (got[x.id] && !x.pic) { x.pic = { id, n: got[x.id].length }; n++; } return { data: g, out: { count: n } }; })];
    }
    return [400, { error: '알 수 없는 일이에요.' }];
  } catch (e) { if (e.say) return [400, { error: e.say }]; throw e; }
}
module.exports = { FILE, run, admin };
