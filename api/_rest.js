// 휴가 신청과 조출·하원 순번 (/rest, 「오늘 한 장」 /today, 2026-12-31)
// 자료는 첫 화면이 이미 읽는 nori/calendar.json 의 rest 칸 하나에 둔다(읽기 횟수를 안 늘리고, 승인과 순번이 늘 함께 바뀌게).
//   rest.list : 휴가 { id, name, kind, from, to, sub(업무대행), memo, st, at, decidedAt, note, swap: { 날짜: { a, b } } }
//   rest.duty : 주(월요일) → { a 조출, b 하원, a2·b2 대신할 분 }  (놀이터\duty_import.py 가 조출·하원표 엑셀에서 넣음)
// 바뀐 담당은 따로 적어 두지 않고 승인된 휴가의 swap 을 차례로 따라가서 셈한다. 그래서 승인을 되돌리면 순번도 저절로 돌아온다.
const { randomBytes } = require('node:crypto');
const { updateJson, readJson } = require('./_store.js');
const HOLIDAY = require('../nori-holiday.js');
const CAL = 'nori/calendar.json';
const KINDS = ['연차', '오전 반차', '오후 반차', '병가', '교육', '출장'];
const PART = { a: '조출', b: '하원' };

const s = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const today = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const move = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const isDay = (d) => /^20\d{2}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && move(d, 0) === d;
const dow = (d) => new Date(d + 'T00:00:00Z').getUTCDay();
const monday = (d) => move(d, -((dow(d) + 6) % 7));
const work = (d) => ![0, 6].includes(dow(d)) && !HOLIDAY[d];
const md = (d) => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
const isBoss = (me) => me.role === '원장' || !!me.mgr;
const restOf = (c) => ({ list: [], duty: {}, ...((c && c.rest) || {}) });

const covers = (l, d) => l.from <= d && d <= l.to && work(d);
// 오후 반차면 아침 조출은 하고, 오전 반차면 하원은 한다
const misses = (l, d, p) => covers(l, d) && l.kind !== (p === 'a' ? '오후 반차' : '오전 반차');
const okList = (R, not) => R.list.filter((l) => l.st === '승인' && l.id !== not).sort((x, y) => (x.decidedAt < y.decidedAt ? -1 : 1));
// 그날 담당. gap 은 담당이 쉬는데 대신할 분이 아직 없는 휴가
function duty(R, d, p, not) {
  const w = R.duty[monday(d)];
  if (!w || !work(d)) return { n: '' };
  let n = w[p] || '', by = null;
  for (const l of okList(R, not)) if (n && l.name === n && misses(l, d, p)) { n = ((l.swap || {})[d] || {})[p] || ''; by = l; }
  return { n, was: by ? w[p] : '', gap: !n && by ? by.id : '' };
}
const free = (R, d, p, name, l) => name && name !== l.name && !okList(R, l.id).some((x) => x.name === name && covers(x, d)) && duty(R, d, p === 'a' ? 'b' : 'a', l.id).n !== name;
// 이 휴가 때문에 비는 조출·하원과, 표에 적힌 「대신할 분」
function needs(R, l) {
  const out = [];
  for (let d = l.from; d <= l.to; d = move(d, 1)) for (const p of ['a', 'b']) {
    if (!misses(l, d, p) || duty(R, d, p, l.id).n !== l.name) continue;
    const back = (R.duty[monday(d)] || {})[p + '2'];
    out.push({ d, p, to: ((l.swap || {})[d] || {})[p] || (free(R, d, p, back, l) ? back : '') });
  }
  return out;
}
const week = (R, mon) => ({ mon, has: !!R.duty[mon], days: [0, 1, 2, 3, 4].map((i) => { const d = move(mon, i); return { d, hol: HOLIDAY[d] || '', a: duty(R, d, 'a'), b: duty(R, d, 'b'), off: okList(R).filter((l) => covers(l, d)).map((l) => ({ name: l.name, half: /반차/.test(l.kind) ? l.kind.slice(0, 2) : '' })) }; }) });
const firstWeek = (R) => Object.keys(R.duty).sort()[0] || '', lastWeek = (R) => Object.keys(R.duty).sort().pop() || '';
const gaps = (R, from) => okList(R).filter((l) => l.to >= from).flatMap((l) => needs(R, l).filter((x) => x.d >= from && duty(R, x.d, x.p).gap === l.id).map((x) => ({ id: l.id, name: l.name, ...x })));

// 첫 화면 「내 할 일」
function todo(me, add, rest) {
  const R = restOf({ rest }), now = today();
  if (me.role === '원장') { const n = R.list.filter((l) => l.st === '신청').length; add('휴가', `휴가 신청 ${n}건`, '「오늘 한 장」에서 승인해 주세요', '/today', n); }
  if (isBoss(me)) { const n = gaps(R, now).length; add('조출', `조출·하원 담당이 빈 날 ${n}번`, '「오늘 한 장」에서 대신할 분을 정해 주세요', '/today', n); }
  for (const l of R.list) if (l.name === me.name && l.st === '반려' && l.decidedAt > new Date(Date.now() - 7 * 864e5).toISOString()) add('휴가', `${md(l.from)} 휴가 신청이 반려됐어요`, l.note || '원장님께 여쭤봐 주세요', '/rest', 1);
  for (let i = 0; i < 14; i++) for (const p of ['a', 'b']) { const d = move(now, i), x = duty(R, d, p); if (x.was && x.n === me.name) add('조출', `${md(d)} ${PART[p]}을 대신해요`, `${x.was} 선생님이 쉬는 날이에요`, '/rest', 1); }
}

// 「오늘 한 장」에 들어갈 것
function dayView(me, c, names) {
  const R = restOf(c), now = today(), mon = dow(now) === 6 || dow(now) === 0 ? move(monday(now), 7) : monday(now);
  const wait = R.list.filter((l) => l.st === '신청').sort((x, y) => (x.from < y.from ? -1 : 1));
  return { wait: wait.map((l) => ({ ...l, needs: needs(R, l), subOff: okList(R).some((x) => x.name === l.sub && x.from <= l.to && l.from <= x.to) })),
    gaps: gaps(R, now), off: okList(R).filter((l) => covers(l, now)).map((l) => ({ name: l.name, kind: l.kind, sub: l.sub })), week: week(R, !R.duty[mon] && firstWeek(R) > mon ? firstWeek(R) : mon), names };   // 순번이 시작하기 전에는 첫 주를 미리 보인다
}
function view(me, c, names, page) {
  const R = restOf(c), now = today(), boss = isBoss(me), mon = monday(now), weeks = [];
  const start = R.duty[mon] || !firstWeek(R) || firstWeek(R) < mon ? mon : firstWeek(R), last = lastWeek(R);
  // 넉 주씩 넘겨 본다 (page: 보고 싶은 첫 월요일)
  const from = isDay(s(page, 10)) && dow(page) === 1 && page > start && page <= last ? page : start;
  for (let i = 0; i < 4; i++) weeks.push(week(R, move(from, 7 * i)));
  const show = R.list.filter((l) => (boss || l.name === me.name) && l.to >= move(now, -60)).sort((x, y) => (x.from < y.from ? 1 : -1));
  return { ok: true, today: now, page: from, prev: from > start ? (move(from, -28) > start ? move(from, -28) : start) : '', next: move(from, 28) <= last ? move(from, 28) : '', kinds: KINDS, names, weeks, list: show, off: okList(R).filter((l) => l.to >= now && l.from <= move(now, 30)).sort((x, y) => (x.from < y.from ? -1 : 1)).map((l) => ({ name: l.name, from: l.from, to: l.to, half: /반차/.test(l.kind) ? l.kind.slice(0, 2) : '' })),
    base: boss ? Object.fromEntries(weeks.filter((w) => w.has).map((w) => [w.mon, R.duty[w.mon]])) : undefined };
}

async function run(me, b, users) {
  const names = (await users()).list.map((x) => x.name), chief = me.role === '원장', boss = isBoss(me), now = today(), at = new Date().toISOString();
  const bad = (code, error) => ({ out: { code, error } });
  if (b.action === 'v.get') return [200, view(me, await readJson(CAL), names, b.page)];
  let make = null;
  if (b.action === 'v.ask') {
    const name = boss && b.name ? s(b.name, 10) : me.name, kind = s(b.kind, 6), from = s(b.from, 10), sub = s(b.sub, 10);
    const to = /반차/.test(kind) || !b.to ? from : s(b.to, 10);
    const err = !names.includes(name) ? '놀이터 계정에 없는 이름이에요.' : !KINDS.includes(kind) ? '어떤 휴가인지 골라 주세요.' : !isDay(from) || !isDay(to) ? '날짜를 골라 주세요.'
      : to < from ? '끝나는 날이 시작하는 날보다 빨라요.' : from < move(now, -31) || to > move(now, 400) ? '지난 한 달부터 앞으로 한 해까지만 신청할 수 있어요.' : to > move(from, 60) ? '한 번에 두 달까지만 신청할 수 있어요.'
      : sub && (!names.includes(sub) || sub === name) ? '업무대행할 선생님을 다시 골라 주세요.' : '';
    if (err) return [400, { error: err }];
    let any = false; for (let d = from; d <= to; d = move(d, 1)) any = any || work(d);
    if (!any) return [400, { error: '고른 날이 모두 쉬는 날이에요.' }];
    make = { id: 'v' + randomBytes(6).toString('hex'), name, kind, from, to, sub, memo: s(b.memo, 100), st: '신청', at, by: me.name };
  } else if (!['v.cancel', 'v.decide', 'v.undo', 'v.sub', 'v.duty'].includes(b.action)) return [400, { error: 'unknown' }];
  if (['v.decide', 'v.undo'].includes(b.action) && !chief) return [403, { error: '휴가 승인은 원장님만 할 수 있어요.' }];
  if (['v.sub', 'v.duty'].includes(b.action) && !boss) return [403, { error: '조출·하원 담당은 원장님과 관리자가 고쳐요.' }];

  const out = await updateJson(CAL, (c) => {
    if (!c) return bad(409, '첫 화면을 다시 열어 주세요.');
    const R = c.rest = restOf(c), done = { data: c, out: { cal: c } };
    if (make) {
      if (R.list.some((l) => l.name === make.name && l.st !== '반려' && l.from <= make.to && make.from <= l.to && !(/반차/.test(l.kind) && /반차/.test(make.kind) && l.kind !== make.kind))) return bad(400, '그 날짜에 이미 신청한 휴가가 있어요.');
      R.list.push(make); return done;
    }
    if (b.action === 'v.duty') {
      const mon = s(b.mon, 10), w = isDay(mon) && Object.hasOwn(R.duty, mon) ? R.duty[mon] : null; if (!w) return bad(404, '그 주의 조출표가 없어요.');
      const a = s(b.a, 12), x = s(b.b, 12);
      if (!a || !x || [a, x].some((n) => !names.includes(n) && ![w.a, w.b].includes(n))) return bad(400, '선생님을 골라 주세요.');
      if (a === x) return bad(400, '조출과 하원을 같은 분이 맡을 수 없어요.');
      Object.assign(w, { a, b: x }); return done;
    }
    const l = R.list.find((x) => x.id === s(b.id, 20));
    if (!l) return bad(404, '그 사이 거둔 신청이에요. 화면을 다시 열어 주세요.');
    // 대신할 분 확인: 계정에 있고, 그날 쉬지 않고, 같은 날 다른 담당이 아닐 것. 비워 두면 「빈 날」로 남아 다시 묻는다
    const put = (list) => {
      const swap = { ...l.swap };
      for (const x of list) {
        const d = s(x && x.d, 10), p = x && x.p, to = s(x && x.to, 12), w = isDay(d) ? R.duty[monday(d)] || {} : {};
        if (!isDay(d) || !Object.hasOwn(PART, p) || !misses(l, d, p)) return '날짜를 찾지 못했어요. 화면을 다시 열어 주세요.';
        if (to && !names.includes(to) && w[p + '2'] !== to) return '놀이터 계정에 없는 이름이에요.';
        if (to && !free(R, d, p, to, l)) return `${to} 선생님은 ${md(d)}에 쉬거나 다른 담당이에요. 다른 분을 골라 주세요.`;
        swap[d] = { ...swap[d], [p]: to };
      }
      l.swap = swap; return '';
    };
    if (b.action === 'v.cancel') {
      if (l.name !== me.name && l.by !== me.name && !chief) return bad(403, '신청한 선생님과 원장님만 거둘 수 있어요.');
      if (l.st === '승인' && !chief) return bad(400, '승인된 휴가는 원장님께 말씀해 주세요.');
      R.list = R.list.filter((x) => x !== l); return done;
    }
    if (b.action === 'v.undo') { l.st = '신청'; delete l.decidedAt; delete l.note; delete l.swap; return done; }
    if (b.action === 'v.sub') {
      if (l.st !== '승인') return bad(400, '아직 승인하지 않은 휴가예요.');
      const e = put([b]); return e ? bad(400, e) : done;
    }
    if (l.st !== '신청') return bad(400, '이미 정한 신청이에요.');
    if (b.ok) { const e = put((Array.isArray(b.swap) ? b.swap : []).slice(0, 130)); if (e) return bad(400, e); }
    Object.assign(l, { st: b.ok ? '승인' : '반려', decidedAt: at, note: s(b.note, 100) });
    return done;
  });
  if (out.error) return [out.code, { error: out.error }];
  return [200, b.day ? { ok: true, rest: dayView(me, out.cal, names) } : view(me, out.cal, names, b.page)];
}

// 원 컴퓨터(관리자 열쇠): 조출·하원표 넣기. 보낸 주만 바꾸고 휴가는 건드리지 않는다
async function importDuty(b) {
  const got = Object.entries(b.duty || {}).slice(0, 120), rows = {};
  for (const [mon, w] of got) {
    const r = Object.fromEntries(['a', 'b', 'a2', 'b2'].map((k) => [k, s(w && w[k], 12)]));
    if (!isDay(mon) || dow(mon) !== 1 || !r.a || !r.b || r.a === r.b) return [400, { error: `${s(mon, 10)} 주를 확인해 주세요.` }];
    rows[mon] = r;
  }
  if (!got.length) return [400, { error: '넣을 주가 없어요.' }];
  return [200, await updateJson(CAL, (c) => {
    const R = restOf(c), diff = Object.keys(rows).filter((m) => JSON.stringify(R.duty[m]) !== JSON.stringify(rows[m]));
    const res = { ok: true, weeks: got.length, changed: diff.length, dry: !!b.dry };
    if (b.dry || !diff.length || !c) return { out: res };
    c.rest = { ...R, duty: { ...R.duty, ...rows } };
    return { data: c, out: res };
  })];
}
// 원 컴퓨터(관리자 열쇠): 승인된 휴가를 쉬는 날을 뺀 하루씩으로 (놀이터\leave_sync.py 가 운영문서 사이트 연차 대장에 맞춘다)
async function approved(b) {
  const from = isDay(s(b.from, 10)) ? s(b.from, 10) : '', c = await readJson(CAL);
  if (!c) return [409, { error: '휴가 기록을 읽지 못했어요.' }];   // 빈 목록으로 답하면 대장에서 모두 지워지므로 멈춘다
  const days = [];
  for (const l of okList(restOf(c))) for (let d = l.from; d <= l.to; d = move(d, 1)) if (d >= from && work(d)) days.push({ id: l.id, date: d, name: l.name, kind: l.kind });
  return [200, { ok: true, days }];
}
// 월별 일정표에 보일 쉬는 선생님. 모두가 보는 화면이라 연차인지 병가인지는 보내지 않는다(교육·출장과 반차만 적음)
const offFor = (rest, from) => okList(restOf({ rest })).filter((l) => l.to >= from).map((l) => ({ name: l.name, from: l.from, to: l.to, tag: /반차/.test(l.kind) ? l.kind.slice(0, 2) : /교육|출장/.test(l.kind) ? l.kind : '' }));
module.exports = { offFor, run, todo, dayView, importDuty, approved };
