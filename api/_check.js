// 안전 점검표 (/check, 2026-12-31). 날마다 적는 아홉 장(함께 쓰는 곳 넷, 보육실 다섯)과 한 달에 한 장(month)
// 기록은 한 해에 한 파일 nori/check/2027.json. 양호(○)는 적지 않고 아닌 것만 bad 에 남긴다.
// 담당, 쉰 날, 최근 적은 날은 첫 화면이 이미 읽는 nori/calendar.json 의 check 칸에 둔다(읽기 횟수를 안 늘리려고).
// 지난날을 나중에 적으면 적은 때(at)가 그대로 남고, 화면과 종이에 「나중에 적음」으로 보인다.
const { readJson, updateJson } = require('./_store.js');
const SHEETS = require('../check-items.js'), HOLIDAY = require('../nori-holiday.js');
const CAL = 'nori/calendar.json', KEYS = Object.keys(SHEETS), DAILY = KEYS.filter((k) => !SHEETS[k].every), MONTHLY = KEYS.filter((k) => SHEETS[k].every), BACK = 14;
const file = (y) => `nori/check/${y}.json`;

const s = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const today = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const move = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const isDay = (d) => /^20\d{2}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d)) && move(d, 0) === d;
const isBoss = (me) => me.role === '원장' || !!me.mgr;
const workday = (d, off) => ![0, 6].includes(new Date(d + 'T00:00:00Z').getUTCDay()) && !HOLIDAY[d] && !(off || {})[d];
const openOf = (f) => Object.values(f.d).reduce((n, day) => n + Object.values(day).reduce((m, r) => m + r.bad.filter((x) => !x.fix).length, 0), 0);

// 첫 화면 「내 할 일」. c 는 calendar.json 의 check 칸
function todo(me, add, c) {
  if (!c) return;
  const now = today(), done = c.done || {}, who = c.who || {}, has = (k, d) => (done[k] || []).includes(d);
  const mine = DAILY.filter((k) => who[k] === me.name && !has(k, now));
  if (workday(now, c.off)) add('점검', '오늘 안전 점검을 적어 주세요', mine.map((k) => SHEETS[k].name).join(', '), '/check', mine.length);
  let miss = 0;
  for (let d = now.slice(0, 8) + '01'; d < now; d = move(d, 1)) if (workday(d, c.off)) miss += DAILY.filter((k) => (c.start || {})[k] <= d && !has(k, d) && (isBoss(me) || who[k] === me.name)).length;
  add('점검', `이달에 빠진 안전 점검 ${miss}번`, '안전 점검표에서 어느 날인지 보기', '/check', miss);
  // 한 달에 한 번: 담당에게는 1일부터, 원장님·관리자에게는 적기 시작한 뒤 정한 날이 지나도 없을 때
  const late = (k) => Number(now.slice(8)) > SHEETS[k].due;
  const left = MONTHLY.filter((k) => !(done[k] || []).some((d) => d.startsWith(now.slice(0, 7))) && (who[k] === me.name || (isBoss(me) && (c.start || {})[k] && late(k))));
  for (const k of left) add('점검', `${Number(now.slice(5, 7))}월 월별 안전 점검을 적어 주세요`, late(k) ? `매월 ${SHEETS[k].due}일까지인데 아직 없어요` : `매월 ${SHEETS[k].due}일까지`, '/check', 1);
  if (isBoss(me)) { const n = Object.values(c.open || {}).reduce((a, b) => a + b, 0); add('점검', `점검에서 나온 조치할 곳 ${n}곳`, '고쳤으면 「조치했어요」를 눌러 주세요', '/check', n); }
}

async function view(me, ym, users) {
  const [f, c] = await Promise.all([readJson(file(ym.slice(0, 4))), readJson(CAL)]);
  const k = (c && c.check) || {}, days = {}, open = [];
  for (const [d, day] of Object.entries((f && f.d) || {})) {
    if (d.startsWith(ym)) days[d] = day;
    for (const [sheet, r] of Object.entries(day)) for (const x of r.bad) if (!x.fix) open.push({ d, sheet, by: r.by, ...x });
  }
  const out = { ok: true, ym, today: today(), days, open: open.sort((a, b) => (a.d < b.d ? 1 : -1)), who: k.who || {}, off: k.off || {}, start: k.start || {}, back: BACK };
  if (isBoss(me)) out.people = (await users()).list.map((x) => x.name);
  return out;
}

const editCheck = (fn) => updateJson(CAL, (cal) => { const c = cal.check = cal.check || {}; fn(c); return { data: cal, out: null }; });

async function run(me, b, users) {
  const boss = isBoss(me), now = today(), day = s(b.day, 10), sheet = s(b.sheet, 10), at = new Date().toISOString();
  const show = async (ym) => [200, await view(me, ym, users)], bad = (code, error) => [code, { error }];
  if (b.action === 'c.get') return show(/^20\d{2}-(0[1-9]|1[0-2])$/.test(b.ym || '') ? b.ym : now.slice(0, 7));
  if (b.action === 'c.who') {
    if (!boss) return bad(403, '담당은 원장님과 관리자가 정해요.');
    const names = (await users()).list.map((x) => x.name), who = {};
    for (const k of KEYS) { const n = s((b.who || {})[k], 10); if (n && !names.includes(n)) return bad(400, '놀이터 계정에 없는 이름이에요.'); if (n) who[k] = n; }
    await editCheck((c) => { c.who = who; });
    return show(now.slice(0, 7));
  }
  if (!isDay(day)) return bad(400, '날짜를 골라 주세요.');
  if (b.action === 'c.off') {
    if (!boss) return bad(403, '쉬는 날은 원장님과 관리자가 정해요.');
    const why = s(b.why, 12);
    await editCheck((c) => { c.off = c.off || {}; if (why) c.off[day] = why; else delete c.off[day]; });
    return show(day.slice(0, 7));
  }
  const S = Object.hasOwn(SHEETS, sheet) ? SHEETS[sheet] : null; if (!S) return bad(400, '점검표를 찾지 못했어요.');
  let rec = null;
  if (b.action === 'c.save') {
    if (day > now) return bad(400, '아직 오지 않은 날은 적을 수 없어요.');
    if (day < move(now, -BACK) && !boss) return bad(400, `${BACK}일이 지난 날은 원장님과 관리자만 적을 수 있어요.`);
    const marks = Array.isArray(b.marks) ? b.marks : [], ok = S.marks.map((m) => m[0]);
    if (marks.length !== S.items.length || marks.some((m) => !m || !ok.includes(m.m))) return bad(400, '아직 고르지 않은 항목이 있어요.');
    const list = marks.map((m, i) => ({ i, m: m.m, memo: s(m.memo, 100) })).filter((m) => m.m !== '○');
    if (list.some((m) => m.memo.length < 2)) return bad(400, '○가 아닌 항목은 무엇이 그런지 한 줄 적어 주세요.');
    rec = { by: me.name, at, n: S.items.length, bad: list };
  } else if (!['c.del', 'c.fix'].includes(b.action)) return bad(400, 'unknown');
  const how = s(b.how, 100), idx = Number(b.i);
  if (b.action === 'c.fix' && how.length < 2) return bad(400, '어떻게 조치했는지 한 줄 적어 주세요.');

  const out = await updateJson(file(day.slice(0, 4)), (f) => {
    f = f || { d: {} };
    const old = (f.d[day] || {})[sheet];
    if (b.action === 'c.fix') {
      const x = old && old.bad.find((y) => y.i === idx);
      if (!x) return { out: { code: 404, error: '그 사이 바뀐 기록이에요. 화면을 다시 열어 주세요.' } };
      Object.assign(x, { fix: how, fixBy: me.name, fixAt: at });
    } else {
      const twin = S.every && b.action === 'c.save' && Object.keys(f.d).find((d) => d !== day && d.startsWith(day.slice(0, 7)) && f.d[d][sheet]);
      if (twin) return { out: { code: 409, error: `이달 점검은 ${Number(twin.slice(8))}일에 이미 적었어요. 그 기록을 열어 고쳐 주세요.` } };
      if (old && old.by !== me.name && !boss) return { out: { code: 403, error: `${old.by} 선생님이 이미 적었어요. 적은 선생님과 원장님만 고칠 수 있어요.` } };
      if (b.action === 'c.del') { if (old) { delete f.d[day][sheet]; if (!Object.keys(f.d[day]).length) delete f.d[day]; } }
      else {
        // 고쳐 적어도 처음 적은 사람과 때, 이미 한 조치는 남긴다
        if (old) { rec.by = old.by; rec.at = old.at; rec.edit = { by: me.name, at }; for (const x of rec.bad) { const o = old.bad.find((y) => y.i === x.i && y.m === x.m); if (o && o.fix) Object.assign(x, { fix: o.fix, fixBy: o.fixBy, fixAt: o.fixAt }); } }
        (f.d[day] = f.d[day] || {})[sheet] = rec;
      }
    }
    return { data: f, out: { open: openOf(f) } };
  });
  if (out.error) return bad(out.code, out.error);
  await editCheck((c) => {
    c.open = { ...c.open, [day.slice(0, 4)]: out.open };
    if (b.action === 'c.fix') return;
    const done = c.done = c.done || {}, set = new Set(done[sheet] || []);
    if (b.action === 'c.save') { set.add(day); const st = c.start = c.start || {}; if (!st[sheet] || day < st[sheet]) st[sheet] = day; } else set.delete(day);
    done[sheet] = [...set].sort().slice(-60);
  });
  return show(day.slice(0, 7));
}
// 「오늘 한 장」: 점검표마다 오늘 적었는지, 최근 이레에 빠진 날이 있는지
const day = () => readJson(file(today().slice(0, 4)));
function dayView(c, f) {
  const now = today(), k = c || {}, open = Object.values(k.open || {}).reduce((a, b) => a + b, 0);
  const rows = DAILY.map((key) => {
    const r = (((f && f.d) || {})[now] || {})[key], miss = [];
    for (let d = move(now, -7); d < now; d = move(d, 1)) if (workday(d, k.off) && (k.start || {})[key] <= d && !((k.done || {})[key] || []).includes(d)) miss.push(d);
    return { name: SHEETS[key].name, who: (k.who || {})[key] || '', at: r ? r.at : '', bad: r ? r.bad.filter((x) => !x.fix).length : 0, miss };
  });
  for (const k of MONTHLY) {
    const d = Object.keys((f && f.d) || {}).find((x) => x.startsWith(now.slice(0, 7)) && f.d[x][k]), r = d && f.d[d][k];
    rows.push({ name: SHEETS[k].name, who: (c && c.who || {})[k] || '', month: true, due: SHEETS[k].due, at: r ? r.at : '', on: d || '', bad: r ? r.bad.filter((x) => !x.fix).length : 0, miss: [] });
  }
  return { rows, open, rest: !workday(now, k.off) };
}
// 백업할 파일: 올해와 지난해
const files = () => { const y = Number(today().slice(0, 4)); return [file(y - 1), file(y)]; };
module.exports = { run, todo, files, day, dayView };
