// 월별 일정표 (첫 화면, 2026-12-26). 자료는 서류 달력과 같은 nori/calendar.json 의 plan 칸.
// 첫 화면이 이미 읽는 파일이라 읽기 횟수가 늘지 않는다(무료 한도).
// 넣기는 누구나, 고치기·지우기는 넣은 사람과 원장님·관리자. 아이 이름은 넣지 않는다(화면에도 적어 둠).
// 되풀이 일정은 규칙 하나만 저장하고 날짜는 화면(nori-plan.js)이 편다.
const { randomBytes } = require('node:crypto');
const { readJson, updateJson, readAll } = require('./_store.js');
const { offFor } = require('./_rest.js');
const PLAN = 'nori/calendar.json', REPORT = 'nori/report/';
const CLS = ['전체', '시냇물반', '샘물반', '강물반', '바다반', '하늘반'];
const KINDS = ['행사', '반 활동', '훈련·점검', '회의·교육'];
const REPS = ['', 'week', 'two', 'nth', 'nth2', 'last'];
const MAX = 3000, KEEP = 100;   // 첫 화면에는 지난 100일부터만 보낸다

const s = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && new Date(d + 'T00:00:00Z').toISOString().slice(0, 10) === d;
const move = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const today = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const isBoss = (me) => me.role === '원장' || !!me.mgr;

function clean(d) {
  const date = s(d.date, 10), title = s(d.title, 60);
  if (!isDay(date) || date < '2020-01-01' || date > '2099-12-31') return { error: '날짜를 골라 주세요.' };
  if (title.length < 2) return { error: '무엇을 하는지 적어 주세요.' };
  const rep = REPS.includes(d.rep) ? d.rep : '';
  let end = s(d.end, 10); if (!isDay(end) || end === date || rep) end = '';
  if (end && end < date) return { error: '끝나는 날이 시작하는 날보다 빨라요.' };
  if (end && end > move(date, 60)) return { error: '한 일정은 두 달까지만 넣을 수 있어요.' };
  let until = '';
  if (rep) {
    until = s(d.until, 10);
    if (!isDay(until) || until < date) return { error: '언제까지 되풀이할지 골라 주세요.' };
    if (until > move(date, 430)) return { error: '되풀이는 한 해 남짓까지만 넣을 수 있어요.' };
  }
  let cls = CLS.filter((c) => Array.isArray(d.cls) && d.cls.includes(c));
  if (!cls.length || cls.includes('전체') || cls.length === CLS.length - 1) cls = ['전체'];
  return { item: { date, end, title, cls, time: /^\d{2}:\d{2}$/.test(d.time || '') ? d.time : '', place: s(d.place, 40), kind: KINDS.includes(d.kind) ? d.kind : '반 활동', rep, until } };
}

// reports 를 주면(첫 화면) 다시 읽지 않는다
async function view(me, { reports, all, plan, rest } = {}) {
  const from = all ? '' : move(today(), -KEEP);
  const [{ plan: p, rest: r }, rs] = await Promise.all([plan ? { plan, rest } : readJson(PLAN).then((c) => c || {}), reports || readAll(REPORT)]);
  const boss = isBoss(me);
  const items = ((p && p.items) || []).filter((x) => (x.until || x.end || x.date) >= from)
    .map((x) => ({ ...x, mine: boss || x.by === me.name }));
  // 결재된 행사 기안과 행사 기록은 활동보고에서 그대로 보인다
  const events = rs.filter((r) => r.kind === '행사' && r.data && !r.data.날짜모름 && isDay(r.data.날짜 || '') && (r.data.끝날 || r.data.날짜) >= from)
    .map((r) => ({ id: r.id, date: r.data.날짜, end: isDay(r.data.끝날 || '') && r.data.끝날 > r.data.날짜 ? r.data.끝날 : '', title: s(r.data.활동내용 || r.data.기안제목, 60) })).filter((r) => r.title);
  return { items, events, off: offFor(r, from), all: !!all, from };
}

async function run(me, b) {
  if (b.action === 'p.list') return [200, { ok: true, plan: await view(me, { all: !!b.all }) }];
  const id = s(b.id, 20), day = s(b.day, 10), boss = isBoss(me);
  let c = null;
  if (b.action === 'p.save') { c = clean(b.item || {}); if (c.error) return [400, { error: c.error }]; }
  else if (!['p.del', 'p.skip', 'p.stop'].includes(b.action)) return [400, { error: 'unknown' }];
  if (/^p\.(skip|stop)$/.test(b.action) && !isDay(day)) return [400, { error: '날짜를 찾지 못했어요.' }];
  const newId = id || 'p' + randomBytes(6).toString('hex');
  const now = new Date().toISOString();
  const out = await updateJson(PLAN, (file) => {   // file.items 는 서류 달력이라 건드리지 않는다
    if (!file) return { out: { code: 409, error: '첫 화면을 다시 열어 주세요.' } };
    const d = file.plan = file.plan || { items: [] };
    if (!id && b.action === 'p.save') {
      if (d.items.length >= MAX) return { out: { code: 400, error: '일정이 너무 많아요. 원장님께 알려 주세요.' } };
      d.items.push({ id: newId, ...c.item, by: me.name, at: now });
      return { data: file, out: { plan: d, rest: file.rest } };
    }
    const it = d.items.find((x) => x.id === id);
    if (!it) return { out: { code: 404, error: '그 사이 지워진 일정이에요. 화면을 다시 열어 주세요.' } };
    if (!boss && it.by !== me.name) return { out: { code: 403, error: '넣은 선생님과 원장님만 고칠 수 있어요.' } };
    if (b.action === 'p.save') {
      if (it.date !== c.item.date || it.rep !== c.item.rep) delete it.skip;
      Object.assign(it, c.item, { at: now });
    } else if (b.action === 'p.skip') it.skip = [...new Set([...(it.skip || []), day])].slice(-80);
    else if (b.action === 'p.stop' && day > it.date) it.until = move(day, -1);
    else d.items = d.items.filter((x) => x !== it);
    return { data: file, out: { plan: d, rest: file.rest } };
  });
  if (out.error) return [out.code, { error: out.error }];
  return [200, { ok: true, plan: await view(me, { all: !!b.all, plan: out.plan, rest: out.rest }) }];
}
// 원 컴퓨터(관리자 열쇠): 원장님이 사진이나 회의자료로 주신 한 달 일정을 한 번에 넣기 (놀이터\plan_add.py)
// 하나라도 틀리면 아무것도 안 넣고, 날짜와 이름이 같은 것은 건너뛴다. dry 면 세어 보기만
async function addMany(list, by, dry) {
  const got = (Array.isArray(list) ? list.slice(0, 60) : []).map(clean), bad = got.find((g) => g.error);
  if (!got.length || bad) return [400, { error: bad ? bad.error : '넣을 일정이 없어요.' }];
  const at = new Date().toISOString();
  return [200, await updateJson(PLAN, (file) => {
    const d = file.plan = file.plan || { items: [] }, tag = (x) => x.date + '|' + x.title.replace(/\s/g, ''), have = new Set(d.items.map(tag));
    const fresh = got.map((g) => g.item).filter((x) => !have.has(tag(x)) && have.add(tag(x)));
    const out = { ok: true, added: fresh.map((x) => `${x.date} ${x.title}`), same: got.length - fresh.length, dry: !!dry };
    if (dry || !fresh.length) return { out };
    d.items.push(...fresh.map((x) => ({ id: 'p' + randomBytes(6).toString('hex'), ...x, by, at })));
    return { data: file, out };
  })];
}
module.exports = { run, view, addMany };
