// 서신 놀이터 서버. 하나의 함수가 세 가지를 맡는다.
//   1. 계정: 이름 + 비밀번호 하나로 놀이터의 앱에 들어간다. 원장님이 선생님을 더하고 "처음 코드"를 건넨다.
//   2. 내부결재: 선생님이 기안을 올리고 원장님이 결재·반려한다. 결재된 문서는 원 컴퓨터가 받아 한글 파일로 저장한다.
//   3. 고쳐 주세요 우체통: 누구나 넣고, 원 컴퓨터의 관리자 열쇠로만 읽는다.
// 저장소: Vercel Blob (private). nori/users.json, nori/secret.json, nori/gyeol/<id>.json, nori/mail/<id>.json
// 관리자 열쇠: 평가제와 같은 EVAL_ADMIN_HASH (이 PC의 평가제\점검페이지\admin-key.txt)
const { createHash, createHmac, timingSafeEqual, randomBytes, scryptSync, randomInt } = require('node:crypto');
const stock = require('./_stock.js');
const toy = require('./_toy.js');
const plan = require('./_plan.js');
const check = require('./_check.js');
const rest = require('./_rest.js');
const { readJson, writeJson, updateJson, delJson, listNames, readAll, resetBundles, readBin, writeBin } = require('./_store.js');

const ADMIN_HASH = process.env.EVAL_ADMIN_HASH || '';
const USERS = 'nori/users.json';
const SECRET = 'nori/secret.json';
const MAIL = 'nori/mail/';
const GYEOL = 'nori/gyeol/';
const MAX_MAIL = 500;
const MAX_GYEOL = 3000;
const TOKEN_DAYS = 30;
const MAIL_APPS = ['내부결재', '서명 확인서', '활동보고', '채용·연수대장', '비품·교구 대장', '비품 대장', '평가제 준비', '운영문서', '교사 면담', '가정통신문', '놀이 아카이브', '오늘 한 장', '휴가·조출', '실무도구', '식단 알레르기', '놀이터', '그 밖의 것'];
const APP_KEYS = ['gyeol', 'sign', 'staff'];   // 계정으로 여는 앱
const SIGN = 'nori/sign/';
const EDU = 'nori/edu/';
// 공유폴더 교육 관리대장에서 옮긴 지난 기록은 한 파일(old.json 의 many)에 모아 둔다. 하나씩 올리면 저장소 한도를 많이 써서 (2026-12-26). 번호는 old- 로 시작.
const EDU_OLD = EDU + 'old.json';
const eduAll = async (opt) => (await readAll(EDU, opt)).flatMap((d) => (Array.isArray(d.many) ? d.many : [d]));
const REPORT = 'nori/report/';   // 활동보고(안전교육·소방훈련·행사·지역), 2026-12-10 다시 놀이터로
const RPLAN = 'nori/safety-plan.json';
const R_KINDS = ['안전', '소방', '행사', '지역'];
const BOOK = 'nori/staffbook.json';
const CAL = 'nori/calendar.json';   // 정해진 서류 달력 (2026-12-10)
const LM_HIDE = 'nori/letters-hide.json';   // 통신문 만들기: 원장님이 모두의 목록에서 뺀 디자인 (2026-12-22)

// ── 정해진 서류 달력: 매월/반기/매년 정해진 날까지 할 서류 ──
// 원장님이 고치기 전 처음 목록은 원에서 이미 매달 하고 있는 것만 넣는다(법 조항을 지어내지 않는다).
const CAL_SEED = [
  { id: 'fire', title: '소방대피훈련일지', every: '월', day: 31, before: 7, where: '놀이터 활동보고 › 소방훈련', who: '모두' },
  { id: 'safety', title: '안전교육일지', every: '월', day: 31, before: 7, where: '놀이터 활동보고 › 안전교육', who: '모두' },
];
const CAL_MAX = 150;
const pad2 = (n) => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
// 몇 달에 한 번인가. 「늘」은 날마다·주마다·그때그때 하는 일이라 마감이 없다 (2027-01-02 업무분장을 달력에)
const STEP = { '월': 1, '두달': 2, '분기': 3, '반기': 6, '년': 12 };
const monthsOf = (it) => (STEP[it.every] ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((m) => (m - (it.month || 1) + 12) % STEP[it.every] === 0) : []);
// 맡은 사람이 적힌 일은 그 사람에게만 알린다. 담당 자리만 있고 이름이 없거나 마감이 지난 일은 원장님·관리자에게도
const forMe = (it, me, boss, left) => ((it.to || []).length ? it.to.includes(me.name) || (boss && left < 0) : !it.duty || boss);
// 다음에 챙길 날: 끝내지 않은 가장 이른 마감(지난 것은 40일까지 계속 보인다)
function calNext(it, today) {
  const y0 = Number(today.slice(0, 4));
  const months = monthsOf(it);
  const done = new Set(it.done || []);
  const t0 = new Date(today + 'T00:00:00Z');
  for (const y of [y0 - 1, y0, y0 + 1]) for (const m of months) {
    const due = `${y}-${pad2(m)}-${pad2(Math.min(it.day, lastDay(y, m)))}`;
    const left = Math.round((new Date(due + 'T00:00:00Z') - t0) / 864e5);
    if (left < (it.quiet ? 0 : -40) || done.has(due) || (it.since && due < it.since)) continue;   // 더하기 전 마감은 안 셈
    return { due, left };
  }
  return null;
}
function cleanCal(d) {
  const every = STEP[d.every] || d.every === '늘' ? d.every : '월';
  const n = (v, lo, hi, dv) => { const x = Math.round(Number(v)); return x >= lo && x <= hi ? x : dv; };
  return { title: str(d.title, 40), every, month: n(d.month, 1, 12, 1), day: n(d.day, 1, 31, 31), before: n(d.before, 0, 60, 7),
           where: str(d.where, 120), who: d.who === '원장' ? '원장' : '모두', duty: str(d.duty, 30),
           to: [...new Set((Array.isArray(d.to) ? d.to : String(d.to || '').split(/[,·]/)).map((x) => str(x, 10)).filter(Boolean))].slice(0, 8), quiet: !!d.quiet };
}
// 원 컴퓨터(관리자 열쇠): 업무분장표와 지침의 업무를 한 번에 넣기 (놀이터\duty_add.py). 이름이 같은 일은 새로 넣지 않고 빈 담당만 채운다
async function calAddMany(list, dry) {
  const u = await users(), names = new Set(u.list.map((x) => x.name)), head = u.list.find((x) => x.role === '원장'), none = new Set();
  const got = (Array.isArray(list) ? list.slice(0, CAL_MAX) : []).map((d) => {
    const it = cleanCal(d); it.since = /^\d{4}-\d{2}-\d{2}$/.test(d.since || '') ? d.since : koToday();
    it.to = it.to.map((n) => (n === '@원장' ? (head ? head.name : n) : n)).filter((n) => names.has(n) || (none.add(n), false));
    return it;
  });
  if (!got.length || got.some((x) => x.title.length < 2)) return [400, { error: '넣을 업무가 없거나 이름이 빈 것이 있어요.' }];
  await calendar();
  return [200, await updateJson(CAL, (file) => {
    const tag = (t) => t.replace(/\s/g, ''), have = new Map(file.items.map((x) => [tag(x.title), x])), added = [], filled = [];
    for (const it of got) {
      const old = have.get(tag(it.title));
      if (!old) { const x = { id: newId().slice(-6), ...it, done: [] }; have.set(tag(it.title), x); file.items.push(x); added.push(it.title); }
      else if (!old.duty && !(old.to || []).length && (it.duty || it.to.length)) { old.duty = it.duty; old.to = it.to; filled.push(it.title); }
    }
    const out = { ok: true, added, filled, same: got.length - added.length - filled.length, noAccount: [...none], dry: !!dry };
    if (file.items.length > CAL_MAX) return { out: { error: '업무가 너무 많아요.' } };
    return dry || !(added.length + filled.length) ? { out } : { data: file, out };
  })];
}
async function calendar() {
  const c = await readJson(CAL);
  if (c) {   // 활동보고가 놀이터로 옮겨 오면서 처음 목록의 '어디서'도 바꾼다 (2026-12-10)
    for (const it of c.items) if (/^운영문서 사이트 › (소방훈련|안전교육)$/.test(it.where || '')) it.where = it.where.replace('운영문서 사이트', '놀이터 활동보고');
    return c;
  }
  const since = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
  const first = { items: CAL_SEED.map((x) => ({ ...x, since, done: [] })) };
  await writeJson(CAL, first);
  return first;
}

// 같은 파일의 plan(월별 일정표)은 그대로 두고 서류 목록만 바꾼다
const putCal = (c) => updateJson(CAL, (d) => ({ data: { ...d, items: c.items } }));

// 저장소는 _store.js. 종류별 묶음만 읽으므로 listNames 를 여기서 새로 부르지 말 것(무료 한도).
const FILES = 'nori/files/';   // 원 컴퓨터가 만든 hwpx를 올려 두고 웹에서 받기

// ── 작은 도구 ─────────────────────────────────────────────
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
const text = (v, max) => String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max);
const sha = (s) => createHash('sha256').update(String(s)).digest('hex');
const hashPw = (pw, salt) => scryptSync(String(pw), Buffer.from(salt, 'hex'), 32).toString('hex');
const newId = () => new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14) + '-' + randomBytes(3).toString('hex');
const isAdmin = (key) => !!ADMIN_HASH && !!key && same(sha(key), ADMIN_HASH);
const RE_NAME = /^[가-힣A-Za-z][가-힣A-Za-z ]{0,9}$/;
const RE_ID = /^(?:old-)?\d{14}-[0-9a-f]{6}$/;

let secretKey = null;   // 한 번 정하면 안 바뀌므로 읽은 것을 기억해 둔다
async function secret() {
  if (secretKey) return secretKey;
  let s = await readJson(SECRET);
  if (!s) { s = { k: randomBytes(32).toString('hex') }; await writeJson(SECRET, s); }
  return (secretKey = s.k);
}
async function users() { return (await readJson(USERS)) || { list: [] }; }
const findUser = (u, name) => u.list.find((x) => x.name === name);
const appsOf = (x) => (x.role === '원장' ? APP_KEYS : (x.apps || APP_KEYS).filter((k) => APP_KEYS.includes(k)));
const publicUser = (x) => ({ name: x.name, role: x.role, mgr: !!x.mgr, jum: !!x.jum, apps: appsOf(x), ready: !!x.hash, code: !!x.codeHash && !x.hash });

async function makeToken(x) {
  const exp = Date.now() + TOKEN_DAYS * 864e5;
  const body = Buffer.from(JSON.stringify({ n: x.name, v: x.ver || 0, e: exp })).toString('base64url');
  return body + '.' + createHmac('sha256', await secret()).update(body).digest('base64url');
}
async function who(token) {
  if (!token || typeof token !== 'string' || token.length > 400) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const good = createHmac('sha256', await secret()).update(body).digest('base64url');
  if (!same(sig, good)) return null;
  let p; try { p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch { return null; }
  if (!p || p.e < Date.now()) return null;
  const u = await users();
  const x = findUser(u, p.n);
  if (!x || !x.hash || (x.ver || 0) !== p.v) return null;
  return x;
}
// 처음 비밀번호를 정할 때 쓰는 6자리 코드 (30일, 2026-12-31 원장님: 7일은 짧아 두 번이나 끝남)
// 계정이 있는지 없는지 드러나지 않게 늘 같은 글
const LOGIN_NO = '이름이나 비밀번호가 맞지 않아요. 비밀번호를 아직 안 만들었으면 아래 「처음이에요」를 눌러 원장님께 받은 코드로 만들어 주세요.';
function giveCode(x) {
  const code = String(randomInt(0, 1e6)).padStart(6, '0');
  x.codeSalt = randomBytes(8).toString('hex');
  x.codeHash = hashPw(code, x.codeSalt);
  x.codeExp = Date.now() + 30 * 864e5;
  return code;
}

// ── 내부결재 ───────────────────────────────────────────────
const KINDS = ['구입', '행사', '일반'];
function cleanDoc(d) {
  const items = Array.isArray(d.items) ? d.items.slice(0, 12).map((it) => ({ k: str(it && it.k, 20), v: text(it && it.v, 400).trim() })).filter((it) => it.k || it.v) : [];
  return {
    kind: KINDS.includes(d.kind) ? d.kind : '일반',
    title: str(d.title, 80),
    lead: text(d.lead, 1500).trim(),
    items,
    budget: str(d.budget, 120),
    attach: str(d.attach, 200),
    helpers: Array.isArray(d.helpers) ? [...new Set(d.helpers.map((h) => str(h, 10)).filter(Boolean))].slice(0, 4) : [],
  };
}
// 우체통에서 고친 일 (알림판)
async function fixedMails() {
  const mails = (await readAll(MAIL, { cached: true })).slice(-60).filter((m) => m.done && m.doneNote);
  mails.sort((x, y) => (x.doneAt < y.doneAt ? 1 : -1));
  return mails.slice(0, 3).map((m) => ({ app: m.app, note: m.doneNote, at: m.doneAt }));
}
const koToday = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
const calView = (c, boss, me) => ({ me: me && me.name, items: c.items.filter((it) => boss || it.who !== '원장').map((it) => ({ ...it, next: calNext(it, koToday()) })), boss });
const canSee = (me, g) => me.role === '원장' || g.writer === me.name || (g.helpers || []).includes(me.name);

module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  if (!b || typeof b !== 'object') return res.status(400).json({ error: 'bad request' });
  const ok = (o) => res.status(200).json(o || { ok: true });
  const no = (n, msg) => res.status(n).json({ error: msg });
  const a = String(b.action || '');

  try {
    // ── 우체통 ──
    if (a === 'post') {
      const t = str(b.text, 800);
      if (t.length < 2) return no(400, '내용을 적어 주세요.');
      if (b.hp) return ok();
      const items = await readAll(MAIL);
      if (items.length >= MAX_MAIL) return no(507, '우체통이 가득 찼어요. 원장님께 말씀해 주세요.');
      const id = newId();
      await writeJson(MAIL + id + '.json', { id, at: new Date().toISOString(), app: MAIL_APPS.includes(b.app) ? b.app : '그 밖의 것', who: str(b.who, 20), text: t });
      return ok();
    }
    if (a === 'list' || a === 'done') {
      if (!isAdmin(b.key)) return no(403, 'forbidden');
      if (a === 'done') {
        const id = str(b.id, 40); if (!RE_ID.test(id)) return no(400, 'bad id');
        const m = await readJson(MAIL + id + '.json'); if (!m) return no(404, 'not found');
        m.done = true; m.doneAt = new Date().toISOString(); m.doneNote = str(b.note, 200);
        await writeJson(MAIL + id + '.json', m); return ok();
      }
      const mails = (await readAll(MAIL)).sort((x, y) => (x.at < y.at ? 1 : -1));
      return ok({ mails });
    }
    if (a === 'fixed') {
      return ok({ fixed: await fixedMails() });
    }

    // ── 계정 ──
    // 원 컴퓨터에서만: 원장 계정 만들기/처음 코드 다시 받기
    if (a === 'bootstrap') {
      if (!isAdmin(b.key)) return no(403, 'forbidden');
      const name = str(b.name, 10); if (!RE_NAME.test(name)) return no(400, '이름을 확인해 주세요.');
      const u = await users();
      let x = findUser(u, name);
      if (!x) { x = { name, role: '원장', apps: APP_KEYS.slice() }; u.list.unshift(x); }
      x.role = '원장';
      const code = giveCode(x);
      await writeJson(USERS, u);
      return ok({ code });
    }
    if (a === 'claim') {                    // 처음 코드로 비밀번호 정하기
      const u = await users(); const x = findUser(u, str(b.name, 10));
      const pw = String(b.pw || '');
      if (!x || !x.codeHash || x.codeExp < Date.now()) return no(403, '코드가 맞지 않거나 기한이 지났어요. 원장님께 새 코드를 받아 주세요.');
      if ((x.fails || 0) >= 8 && x.lockUntil > Date.now()) return no(429, '여러 번 틀려서 10분 동안 잠겼어요.');
      if (!same(hashPw(str(b.code, 6), x.codeSalt), x.codeHash)) { x.fails = (x.fails || 0) + 1; if (x.fails >= 8) x.lockUntil = Date.now() + 6e5; await writeJson(USERS, u); return no(403, '코드가 맞지 않아요.'); }
      if (pw.length < 6 || pw.length > 64) return no(400, '비밀번호는 6자 이상으로 정해 주세요.');
      x.salt = randomBytes(16).toString('hex'); x.hash = hashPw(pw, x.salt); x.ver = (x.ver || 0) + 1;
      delete x.codeHash; delete x.codeSalt; delete x.codeExp; x.fails = 0;
      await writeJson(USERS, u);
      return ok({ token: await makeToken(x), me: publicUser(x) });
    }
    if (a === 'login') {
      const u = await users(); const x = findUser(u, str(b.name, 10));
      if (!x || !x.hash) return no(403, LOGIN_NO);
      if (x.lockUntil > Date.now()) return no(429, '여러 번 틀려서 10분 동안 잠겼어요.');
      if (!same(hashPw(String(b.pw || ''), x.salt), x.hash)) {
        x.fails = (x.fails || 0) + 1; if (x.fails >= 8) { x.lockUntil = Date.now() + 6e5; x.fails = 0; }
        await writeJson(USERS, u); return no(403, LOGIN_NO);
      }
      if (x.fails) { x.fails = 0; await writeJson(USERS, u); }
      return ok({ token: await makeToken(x), me: publicUser(x) });
    }

    // 여기부터는 로그인한 사람만
    const me = await who(b.token);
    if (!me) return no(401, '다시 로그인해 주세요.');

    if (a === 'me') return ok({ me: publicUser(me) });
    if (a === 'chpw') {
      const u = await users(); const x = findUser(u, me.name);
      if (!same(hashPw(String(b.old || ''), x.salt), x.hash)) return no(403, '지금 비밀번호가 맞지 않아요.');
      const pw = String(b.pw || ''); if (pw.length < 6 || pw.length > 64) return no(400, '비밀번호는 6자 이상으로 정해 주세요.');
      x.salt = randomBytes(16).toString('hex'); x.hash = hashPw(pw, x.salt); x.ver = (x.ver || 0) + 1;
      await writeJson(USERS, u);
      return ok({ token: await makeToken(x) });
    }
    // 할 일 모음: 놀이터 알림판에 "나한테 남은 일"을 모아 보여 준다 (2026-12-10)
    if (a === 'todo') {
      const apps = appsOf(me), boss = me.role === '원장' || !!me.mgr, items = [];
      const add = (tag, text, sub, url, n) => { if (n) items.push({ tag, text, sub, url, n }); };
      const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);   // 한국 날짜
      const jobs = [];
      if (apps.includes('gyeol')) jobs.push(readAll(GYEOL).then((all) => {
        const mine = all.filter((g) => g.writer === me.name);
        if (me.role === '원장') add('결재', `결재 기다리는 기안 ${all.filter((g) => g.status === '결재대기').length}건`, '내부결재에서 결재해 주세요', '/gyeol', all.filter((g) => g.status === '결재대기').length);
        add('결재', `반려된 기안 ${mine.filter((g) => g.status === '반려').length}건`, '고쳐서 다시 올려 주세요', '/gyeol', mine.filter((g) => g.status === '반려').length);
        add('결재', `저장만 해 둔 기안 ${mine.filter((g) => g.status === '작성중').length}건`, '다 쓰면 올려 주세요', '/gyeol', mine.filter((g) => g.status === '작성중').length);
      }));
      if (apps.includes('sign')) jobs.push(readAll(SIGN).then((all) => {
        const live = all.filter((d) => !d.draft);
        const mine = live.filter((d) => (d.targets || []).includes(me.name) && !(d.signs || {})[me.name]);
        add('서명', `서명할 문서 ${mine.length}건`, mine.slice(0, 2).map((d) => d.title).join(', '), '/sign', mine.length);
        if (boss) {
          const open = live.filter((d) => (d.targets || []).some((t) => !(d.signs || {})[t]));
          add('서명', `서명을 다 못 받은 문서 ${open.length}건`, '서명 확인서에서 누가 남았는지 보기', '/sign', open.length);
        }
      }));
      if (apps.includes('staff')) jobs.push(eduAll({ cached: true }).then((edu) => {   // 첫 화면 알림만. 대장(t.list)은 늘 새로 읽는다
        const dueOf = (name) => {
          const last = edu.filter((e) => e.who === name && String(e.kind).startsWith('보수교육')).sort((x, y) => (x.date < y.date ? 1 : -1))[0];
          if (!last || !/^\d{4}-\d{2}-\d{2}$/.test(last.date)) return null;
          const due = (Number(last.date.slice(0, 4)) + 3) + last.date.slice(4);
          return Math.round((new Date(due) - new Date(today)) / 864e5);
        };
        const left = dueOf(me.name);
        if (left !== null && left <= 180) add('연수', left < 0 ? '보수교육 기한이 지났어요' : `보수교육 기한 ${left}일 남음`, '채용·연수대장에서 확인', '/staff', 1);
        const y = today.slice(0, 4);
        if (Number(today.slice(5, 7)) >= 10) {
          const miss = ['필수 의무교육', '안전공제회 교육', '동승자 교육', '심폐소생술'].filter((k) => !edu.some((e) => e.who === me.name && e.kind === k && (k === '동승자 교육'
            ? (Number(String(e.date).slice(0, 4)) + 2) + String(e.date).slice(4) >= today : String(e.date).startsWith(y))));   // 통학버스 교육은 받은 날부터 2년 (2026-12-26 원장님)
          add('연수', `올해 필수교육 ${miss.length}가지 기록 없음`, miss.join(', '), '/staff', miss.length);
        }
        if (boss) {
          const names = [...new Set(edu.map((e) => e.who))].filter((n) => n !== me.name);
          const soon = names.filter((n) => { const d = dueOf(n); return d !== null && d <= 90; }).length;
          add('연수', `보수교육 기한이 90일 안인 선생님 ${soon}명`, '채용·연수대장에서 확인', '/staff', soon);
        }
      }));
      let sched = null; const calP = calendar();
      jobs.push(readAll(REPORT).then(async (all) => {   // 결재된 행사 기안에서 미리 넣은 행사 관리대장
        const mine = all.filter((r) => r.writer === me.name && r.data && r.data.기안 && !r.ask && !r.stored);
        for (const r of mine) add('활동', `행사 관리대장 채우기: ${r.data.활동내용 || r.data.기안제목}`, '결재된 기안에서 가져왔어요. 참석 원아와 활동평가를 채워 주세요', '/report?id=' + r.id, 1);
        sched = await plan.view(me, { reports: all, plan: (await calP).plan || { items: [] }, rest: (await calP).rest }).catch(() => null);   // 월별 일정표
      }));
      jobs.push(stock.todo(me, add).catch(() => {}));   // 비품 폐기
      let cal = null, fixed = [];
      jobs.push(fixedMails().then((f) => { fixed = f; }).catch(() => {}));
      jobs.push(calP.then((c) => {
        cal = calView(c, boss, me);
        check.todo(me, add, c.check);   // 안전 점검표
        rest.todo(me, add, c.rest);     // 휴가와 조출·하원
        const today2 = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
        for (const it of c.items) {
          if (it.who === '원장' && !boss) continue;
          const nx = calNext(it, today2);
          if (!nx || it.quiet || nx.left > it.before || !forMe(it, me, boss, nx.left)) continue;
          add('달력', nx.left < 0 ? `${it.title} (마감 ${-nx.left}일 지남)` : nx.left === 0 ? `${it.title} 오늘 마감` : `${it.title} 마감 ${nx.left}일 남음`,
              `${Number(nx.due.slice(5, 7))}월 ${Number(nx.due.slice(8))}일까지${it.duty ? ', ' + it.duty : ''}${it.where ? ', ' + it.where : ''}`, '/nori#cal', 1);
        }
      }));
      await Promise.all(jobs);
      return ok({ items, me: publicUser(me), cal, fixed, plan: sched });   // 첫 화면은 이것 하나만 부른다
    }
    if (a.startsWith('st.')) { const [code, out] = await stock.run(me, b); return res.status(code).json(out); }   // 비품 대장
    if (a.startsWith('ty.')) { const [code, out] = await toy.run(me, b); return res.status(code).json(out); }   // 교구 대장
    if (a.startsWith('p.')) { if (a === 'p.save') await calendar(); const [code, out] = await plan.run(me, b); return res.status(code).json(out); }   // 월별 일정표
    if (a.startsWith('c.')) { if (a !== 'c.get') await calendar(); const [code, out] = await check.run(me, b, users); return res.status(code).json(out); }   // 안전 점검표
    if (a.startsWith('v.')) { if (a !== 'v.get') await calendar(); const [code, out] = await rest.run(me, b, users); return res.status(code).json(out); }   // 휴가 신청, 조출·하원
    if (a === 'day') {                      // 「오늘 한 장」: 원장님과 관리자가 아침에 보는 한 화면 (2026-12-31)
      const boss = me.role === '원장';
      if (!boss && !me.mgr) return no(403, '원장님과 관리자만 볼 수 있어요.');
      const more = [], add = (tag, text, sub, url, n) => { if (n) more.push({ tag, text, sub, url }); };
      const [c, u, docs, signs, sheets] = await Promise.all([calendar(), users(), boss ? readAll(GYEOL) : [], readAll(SIGN), check.day(), stock.todo(me, add).catch(() => {})]);
      const open = signs.filter((d) => !d.draft).map((d) => ({ id: d.id, title: d.title, date: d.date, left: (d.targets || []).filter((t) => !(d.signs || {})[t]).length })).filter((d) => d.left);
      const due = calView(c, true).items.filter((it) => it.next && it.next.left <= Math.max(31, it.before)).map((it) => ({ title: it.title, ...it.next })).sort((x, y) => x.left - y.left).slice(0, 5);
      const planView = await plan.view(me, { plan: c.plan || { items: [] } }).catch(() => null);
      return ok({ today: koToday(), me: publicUser(me), docs: docs.filter((g) => g.status === '결재대기').sort((x, y) => (x.updated < y.updated ? -1 : 1)), more, signs: open, due, plan: planView,
        check: check.dayView(c.check, sheets), rest: rest.dayView(me, c, u.list.map((x) => x.name)) });
    }
    if (a.startsWith('cal.')) {
      const boss = me.role === '원장' || !!me.mgr;
      const c = await calendar();
      const view = () => ok(calView(c, boss, me));
      if (a === 'cal.list') return view();
      if (a === 'cal.done') {                 // 이번 마감은 끝냈어요 (보는 사람 누구나)
        const it = c.items.find((x) => x.id === str(b.id, 20)); const due = str(b.due, 10);
        if (!it || !/^\d{4}-\d{2}-\d{2}$/.test(due)) return no(400, '항목을 찾지 못했어요.');
        if (it.who === '원장' && !boss) return no(403, '원장님 항목이에요.');
        it.done = b.off ? (it.done || []).filter((x) => x !== due) : [...new Set([...(it.done || []), due])].slice(-24);
        await putCal(c); return view();
      }
      if (!boss) return no(403, '원장님과 관리자만 고칠 수 있어요.');
      if (a === 'cal.save') {
        const d = cleanCal(b.item || {}); if (d.title.length < 2) return no(400, '서류 이름을 적어 주세요.');
        const id = str(b.id, 20);
        const it = id && c.items.find((x) => x.id === id);
        if (d.to.length) { const u = await users(), x = d.to.find((n) => !findUser(u, n)); if (x) return no(400, `놀이터 계정에 「${x}」라는 이름이 없어요.`); }
        if (it) { if (!(b.item && 'quiet' in b.item)) d.quiet = !!it.quiet; Object.assign(it, d); }
        else { if (c.items.length >= CAL_MAX) return no(400, '항목이 너무 많아요.'); c.items.push({ id: newId().slice(-6), ...d, since: new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), done: [] }); }
        await putCal(c); return view();
      }
      if (a === 'cal.del') { c.items = c.items.filter((x) => x.id !== str(b.id, 20)); await putCal(c); return view(); }
      return no(400, 'unknown');
    }
    if (a.startsWith('lm.')) {               // 통신문 만들기 디자인 목록
      const cur = (await readJson(LM_HIDE)) || { ids: [] };
      if (a === 'lm.hidden') return ok({ ids: cur.ids });
      if (a === 'lm.hide') {
        if (me.role !== '원장') return no(403, '원장님만 모두의 목록에서 지울 수 있어요.');
        const id = str(b.id, 40); if (!/^[A-Za-z0-9_-]+$/.test(id)) return no(400, '디자인을 찾지 못했어요.');
        const ids = cur.ids.filter((x) => x !== id); if (b.on) ids.push(id);
        await writeJson(LM_HIDE, { ids: ids.slice(-300) }); return ok({ ids: ids.slice(-300) });
      }
      return no(400, 'unknown');
    }
    if (a === 'staff') {                    // 협조자 고르기용 이름 목록
      const u = await users();
      return ok({ names: u.list.filter((x) => x.hash).map((x) => x.name) });
    }

    // 원장님만: 선생님 계정
    if (a.startsWith('user.')) {
      if (me.role !== '원장') return no(403, '원장님만 할 수 있어요.');
      const u = await users();
      if (a === 'user.list') return ok({ users: u.list.map(publicUser) });
      const name = str(b.name, 10);
      if (a === 'user.add') {
        if (!RE_NAME.test(name)) return no(400, '이름을 한글로 적어 주세요.');
        if (findUser(u, name)) return no(409, '이미 있는 이름이에요.');
        if (u.list.length >= 60) return no(400, '계정이 너무 많아요.');
        const x = { name, role: '교사', apps: APP_KEYS.slice() };
        const code = giveCode(x); u.list.push(x);
        await writeJson(USERS, u); return ok({ code });
      }
      const x = findUser(u, name); if (!x) return no(404, '없는 이름이에요.');
      if (a === 'user.code') {              // 비밀번호를 잊었을 때: 새 처음 코드
        if (x.role === '원장') return no(400, '원장님 계정은 원 컴퓨터에서 다시 받아요.');
        delete x.hash; delete x.salt; x.ver = (x.ver || 0) + 1;
        const code = giveCode(x); await writeJson(USERS, u); return ok({ code });
      }
      if (a === 'user.mgr') {               // 서류 관리를 함께 맡을 선생님 (3명까지)
        if (b.on && !x.mgr && u.list.filter((y) => y.mgr).length >= 3) return no(400, '관리자는 3명까지 정할 수 있어요.');
        x.mgr = !!b.on; await writeJson(USERS, u); return ok();
      }
      if (a === 'user.jum') {               // 주임교사 표시 (결재 칸의 주임 자리에 들어감)
        x.jum = !!b.on; await writeJson(USERS, u); return ok();
      }
      if (a === 'user.apps') {
        x.apps = (Array.isArray(b.apps) ? b.apps : []).filter((k) => APP_KEYS.includes(k));
        await writeJson(USERS, u); return ok();
      }
      if (a === 'user.del') {
        if (x.role === '원장') return no(400, '원장님 계정은 지울 수 없어요.');
        u.list = u.list.filter((y) => y !== x); await writeJson(USERS, u); return ok();
      }
      return no(400, 'unknown');
    }

    // 한글 파일 받기 (원 컴퓨터가 저장하며 올려 둔 것)
    if (a === 'file') {
      const id = str(b.id, 40); if (!RE_ID.test(id)) return no(400, 'bad id');
      let g = null;
      if (b.app === 'g' && appsOf(me).includes('gyeol')) { g = await readJson(GYEOL + id + '.json'); if (g && !canSee(me, g)) g = null; }
      if (b.app === 'r') g = await readJson(REPORT + id + '.json');
      if (!g || !g.fileId) return no(404, '아직 한글 파일이 없어요. 원 컴퓨터가 저장하면 받을 수 있어요.');
      const buf = await readBin(FILES + g.fileId + '.hwpx');
      if (!buf) return no(404, '파일을 찾지 못했어요.');
      return ok({ name: (g.stored || (g.title + '.hwpx')).split(/[\/]/).pop(), data: buf.toString('base64') });
    }

    // 활동보고: 안전교육·소방훈련·행사·지역사회연계. 교직원 누구나 보고 쓰며, 원 컴퓨터가 30분마다 받아 한글로 저장한다.
    if (a.startsWith('r.')) {
      const boss = me.role === '원장' || !!me.mgr;
      const kind = R_KINDS.includes(b.kind) ? b.kind : null;
      const brief = (r) => ({ id: r.id, kind: r.kind, key: r.key, title: r.data.활동명 || r.data.활동내용 || '', date: r.data.날짜 || r.key.slice(0, 10),
        writer: r.writer, status: r.stored && r.storedAt >= r.updated ? '저장됨' : r.ask ? '저장 기다림' : '작성중', stored: r.stored || '', fileId: r.fileId || '' });
      if (a === 'r.list') {
        if (!kind) return no(400, '어떤 기록인지 골라 주세요.');
        const year = /^\d{4}$/.test(b.year || '') ? b.year : null;
        const all = (await readAll(REPORT)).filter((r) => r.kind === kind && (!year || (r.data.날짜 || r.key).startsWith(year)));
        all.sort((x, y) => (y.data.날짜 || y.key).localeCompare(x.data.날짜 || x.key));
        return ok({ list: all.map(brief), plan: kind === '안전' ? await readJson(RPLAN) : null });
      }
      if (a === 'r.get') {
        const r = RE_ID.test(str(b.id, 40)) ? await readJson(REPORT + str(b.id, 40) + '.json') : null;
        if (!r) return no(404, '기록을 찾지 못했어요.');
        return ok({ doc: r, view: brief(r), plan: r.kind === '안전' ? await readJson(RPLAN) : null });
      }
      if (a === 'r.save') {                   // ask: true 면 '한글로 저장해 주세요'
        if (!kind) return no(400, '어떤 기록인지 골라 주세요.');
        const data = {};
        for (const [k, v] of Object.entries(b.data || {})) if (/^[가-힣0-9]{1,8}$/.test(k)) data[k] = text(v, 3000);
        const day = /^\d{4}-\d{2}-\d{2}$/.test(data.날짜 || '') ? data.날짜 : null;
        if (!day) return no(400, '날짜를 골라 주세요.');
        const id = str(b.id, 40);
        let r = RE_ID.test(id) ? await readJson(REPORT + id + '.json') : null;
        const all = await readAll(REPORT);
        if (r && r.writer !== me.name && !boss && r.kind !== '안전' && r.kind !== '소방') return no(403, '쓴 사람과 원장님만 고칠 수 있어요.');
        // 안전교육·소방훈련은 날짜마다 한 장. 같은 날 것이 이미 있으면 그 기록을 고친다.
        if (!r && (kind === '안전' || kind === '소방')) r = all.find((x) => x.kind === kind && x.key === day) || null;
        const now = new Date().toISOString();
        if (!r) r = { id: newId(), kind, key: kind === '안전' || kind === '소방' ? day : `${day}-${randomBytes(2).toString('hex')}`, writer: me.name, created: now };
        else if ((kind === '안전' || kind === '소방') && r.key !== day) {
          if (all.some((x) => x.kind === kind && x.key === day && x.id !== r.id)) return no(409, '그 날짜에는 이미 쓴 일지가 있어요.');
          r.key = day;
        } else if (r.key.slice(0, 10) !== day) r.key = `${day}-${r.key.slice(11) || randomBytes(2).toString('hex')}`;
        r.data = data; r.updated = now; r.by = me.name;
        r.ask = b.ask ? now : null;
        await writeJson(REPORT + r.id + '.json', r);
        return ok({ doc: r, view: brief(r) });
      }
      if (a === 'r.del') {
        const id = str(b.id, 40); const r = RE_ID.test(id) ? await readJson(REPORT + id + '.json') : null;
        if (!r) return no(404, '기록을 찾지 못했어요.');
        if (r.writer !== me.name && !boss) return no(403, '쓴 사람과 원장님만 지울 수 있어요.');
        if (r.stored) return no(400, '이미 한글로 저장된 기록이에요. 공유폴더의 파일은 원 컴퓨터에서 지워 주세요.');
        await delJson(REPORT + id + '.json');
        return ok({});
      }
      return no(400, 'unknown');
    }

    // 내부결재
    if (a.startsWith('g.')) {
      if (!appsOf(me).includes('gyeol')) return no(403, '내부결재를 열 수 없는 계정이에요. 원장님께 말씀해 주세요.');
      if (a === 'g.list') {
        const all = (await readAll(GYEOL)).filter((g) => canSee(me, g) && (g.status !== '작성중' || g.writer === me.name));
        all.sort((x, y) => (x.updated < y.updated ? 1 : -1));
        return ok({ docs: all });
      }
      if (a === 'g.save') {
        const d = cleanDoc(b.doc || {});
        const draft = !!b.draft;                  // 저장하기: 나만 보는 작성중
        if (d.title.length < (draft ? 1 : 2)) return no(400, '제목을 적어 주세요.');
        if (!draft && d.lead.length < 5) return no(400, '본문을 적어 주세요.');
        const now = new Date().toISOString();
        const st = draft ? '작성중' : '결재대기', what = draft ? '저장' : '올림';
        let g;
        if (b.id) {
          const id = str(b.id, 40); if (!RE_ID.test(id)) return no(400, 'bad id');
          g = await readJson(GYEOL + id + '.json');
          if (!g) return no(404, '없는 문서예요.');
          if (g.writer !== me.name) return no(403, '올린 사람만 고칠 수 있어요.');
          if (g.status === '결재') return no(400, '결재가 끝난 문서는 고칠 수 없어요.');
          const was = g.status;
          Object.assign(g, d, { status: st, updated: now });
          g.log.push({ at: now, who: me.name, what: draft ? '저장' : was === '작성중' ? '올림' : '다시 올림' });
        } else {
          if ((await readAll(GYEOL)).length >= MAX_GYEOL) return no(507, '저장 공간이 가득 찼어요.');
          g = { id: newId(), ...d, writer: me.name, status: st, created: now, updated: now, log: [{ at: now, who: me.name, what }] };
        }
        await writeJson(GYEOL + g.id + '.json', g);
        return ok({ doc: g });
      }
      const id = str(b.id, 40); if (!RE_ID.test(id)) return no(400, 'bad id');
      const g = await readJson(GYEOL + id + '.json');
      if (!g || !canSee(me, g)) return no(404, '없는 문서예요.');
      if (a === 'g.decide') {
        if (me.role !== '원장') return no(403, '원장님만 결재할 수 있어요.');
        if (g.status !== '결재대기') return no(400, '결재를 기다리는 문서가 아니에요.');
        const now = new Date().toISOString();
        g.status = b.approve ? '결재' : '반려';
        g.memo = str(b.memo, 300); g.decidedAt = now; g.decidedBy = me.name; g.updated = now;
        g.log.push({ at: now, who: me.name, what: g.status + (g.memo ? ': ' + g.memo : '') });
        await writeJson(GYEOL + id + '.json', g);
        return ok({ doc: g });
      }
      if (a === 'g.del') {
        if (g.writer !== me.name && me.role !== '원장') return no(403, '올린 사람만 지울 수 있어요.');
        if (g.status === '결재') return no(400, '결재가 끝난 문서는 지울 수 없어요.');
        await delJson(GYEOL + id + '.json');
        return ok();
      }
      return no(400, 'unknown');
    }

    // ── 서명 확인서: 원장님이 올리면 선생님들이 휴대폰으로 서명 ──
    if (a.startsWith('s.')) {
      if (!appsOf(me).includes('sign')) return no(403, '서명 확인서를 열 수 없는 계정이에요.');
      const boss = me.role === '원장' || !!me.mgr;   // 원장님과 원장님이 정한 관리자
      if (a === 's.list') {
        const all = (await readAll(SIGN)).filter((d) => boss || (!d.draft && (d.targets || []).includes(me.name)));
        all.sort((x, y) => (x.created < y.created ? 1 : -1));
        // 서명 그림은 여기 없다(누가 언제 서명했는지만). 그림은 s.get 으로 한 장씩.
        return ok({ docs: all });
      }
      if (a === 's.save') {
        if (!boss) return no(403, '원장님과 관리자만 올릴 수 있어요.');
        const d = b.doc || {};
        const doc = { kind: str(d.kind, 12) || '기타', title: str(d.title, 80), date: str(d.date, 10), body: text(d.body, 4000).trim(),
                      targets: Array.isArray(d.targets) ? [...new Set(d.targets.map((n) => str(n, 10)).filter(Boolean))].slice(0, 40) : [] };
        if (doc.title.length < 2) return no(400, '제목을 적어 주세요.');
        doc.draft = !!b.draft;                   // 저장하기: 아직 선생님들께 안 보임
        if (!doc.draft && !doc.targets.length) return no(400, '서명할 사람을 골라 주세요.');
        const now = new Date().toISOString();
        let g;
        if (b.id) {
          const id = str(b.id, 40); if (!RE_ID.test(id)) return no(400, 'bad id');
          g = await readJson(SIGN + id + '.json'); if (!g) return no(404, '없는 문서예요.');
          if (Object.keys(g.signs || {}).length && g.body !== doc.body) return no(400, '서명을 받기 시작한 뒤에는 내용을 고칠 수 없어요. 새로 올려 주세요.');
          Object.assign(g, doc, { updated: now });
        } else {
          if ((await readAll(SIGN)).length >= 2000) return no(507, '저장 공간이 가득 찼어요.');
          g = { id: newId(), ...doc, signs: {}, writer: me.name, created: now, updated: now };
        }
        await writeJson(SIGN + g.id + '.json', g); return ok({ doc: g });
      }
      const id = str(b.id, 40); if (!RE_ID.test(id)) return no(400, 'bad id');
      const g = await readJson(SIGN + id + '.json');
      if (!g || !(boss || (!g.draft && (g.targets || []).includes(me.name)))) return no(404, '없는 문서예요.');
      if (a === 's.get') {                    // 선생님에게는 다른 사람 서명 그림을 보내지 않는다
        return ok({ doc: boss ? g : { ...g, signs: Object.fromEntries(Object.entries(g.signs || {}).map(([k, v]) => [k, k === me.name ? v : { at: v.at }])) } });
      }
      if (a === 's.sign') {
        const img = String(b.img || '');
        if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(img) || img.length > 60000) return no(400, '서명을 다시 그려 주세요.');
        if (!(g.targets || []).includes(me.name)) return no(403, '서명할 사람이 아니에요.');
        g.signs = g.signs || {}; g.signs[me.name] = { img, at: new Date().toISOString() };
        await writeJson(SIGN + id + '.json', g); return ok();
      }
      if (a === 's.del') {
        if (!boss) return no(403, '원장님과 관리자만 지울 수 있어요.');
        await delJson(SIGN + id + '.json'); return ok();
      }
      return no(400, 'unknown');
    }


    // ── 채용·연수대장 ──
    if (a.startsWith('t.')) {
      if (!appsOf(me).includes('staff')) return no(403, '채용·연수대장을 열 수 없는 계정이에요.');
      const boss = me.role === '원장' || !!me.mgr;   // 원장님과 원장님이 정한 관리자
      if (a === 't.list') {
        const book = (await readJson(BOOK)) || { people: {} };
        let edu = await eduAll();
        if (!boss) { edu = edu.filter((e) => e.who === me.name); book.people = book.people[me.name] ? { [me.name]: book.people[me.name] } : {}; }
        edu.sort((x, y) => (x.date < y.date ? 1 : -1));
        return ok({ book, edu });
      }
      if (a === 't.person') {                // 원장님: 한 사람의 입사일·직책·서류 확인
        if (!boss) return no(403, '원장님과 관리자만 고칠 수 있어요.');
        const name = str(b.name, 10); if (!RE_NAME.test(name)) return no(400, '이름을 확인해 주세요.');
        const book = (await readJson(BOOK)) || { people: {} };
        if (b.remove) { delete book.people[name]; await writeJson(BOOK, book); return ok({ book }); }
        const p = b.person || {};
        const docs = {}; for (const [k, v] of Object.entries(p.docs || {}).slice(0, 40)) { const kk = str(k, 30); if (kk) docs[kk] = str(v, 10); }
        const must = {}; for (const [k, v] of Object.entries(p.must || {}).slice(0, 20)) { const kk = str(k, 20); if (kk) must[kk] = str(v, 10); }
        if (Object.keys(book.people).length >= 80 && !book.people[name]) return no(400, '사람이 너무 많아요.');
        book.people[name] = { role: str(p.role, 12), joined: str(p.joined, 10), career: str(p.career, 30), left: str(p.left, 10), docs, must, memo: str(p.memo, 300) };
        await writeJson(BOOK, book); return ok({ book });
      }
      if (a === 't.edu') {                   // 연수 한 건 더하기/고치기 (선생님은 자기 것만)
        const e = b.edu || {};
        const who = boss ? str(e.who, 10) : me.name;
        if (!RE_NAME.test(who)) return no(400, '교육생 이름을 확인해 주세요.');
        const rec = { who, date: str(e.date, 10), date2: str(e.date2, 10), kind: str(e.kind, 20), title: str(e.title, 100), place: str(e.place, 60), hours: str(e.hours, 10),
                      teacher: str(e.teacher, 40), content: text(e.content, 2000).trim(), apply: text(e.apply, 1000).trim() };
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rec.date)) return no(400, '교육 날짜를 골라 주세요.');
        if (rec.title.length < 2) return no(400, '교육명을 적어 주세요.');
        const now = new Date().toISOString();
        let g;
        if (b.id) {
          const id = str(b.id, 40); if (!RE_ID.test(id)) return no(400, 'bad id');
          if (id.startsWith('old-')) {
            const r = await updateJson(EDU_OLD, (d) => {
              const x = d && d.many.find((e) => e.id === id);
              if (!x) return { out: [404, '없는 기록이에요.'] };
              if (!boss && x.who !== me.name) return { out: [403, '자기 기록만 고칠 수 있어요.'] };
              Object.assign(x, rec, { updated: now }); return { data: d, out: x };
            });
            return Array.isArray(r) ? no(...r) : ok({ edu: r });
          }
          g = await readJson(EDU + id + '.json'); if (!g) return no(404, '없는 기록이에요.');
          if (!boss && g.who !== me.name) return no(403, '자기 기록만 고칠 수 있어요.');
          Object.assign(g, rec, { updated: now });
        } else {
          if ((await eduAll()).length >= 5000) return no(507, '저장 공간이 가득 찼어요.');
          g = { id: newId(), ...rec, by: me.name, created: now, updated: now };
        }
        await writeJson(EDU + g.id + '.json', g); return ok({ edu: g });
      }
      if (a === 't.edudel') {
        const id = str(b.id, 40); if (!RE_ID.test(id)) return no(400, 'bad id');
        if (id.startsWith('old-')) {
          const r = await updateJson(EDU_OLD, (d) => {
            const x = d && d.many.find((e) => e.id === id);
            if (!x) return { out: [404, '없는 기록이에요.'] };
            if (!boss && x.who !== me.name) return { out: [403, '자기 기록만 지울 수 있어요.'] };
            return { data: { ...d, many: d.many.filter((e) => e !== x) }, out: null };
          });
          return r ? no(...r) : ok();
        }
        const g = await readJson(EDU + id + '.json'); if (!g) return no(404, '없는 기록이에요.');
        if (!boss && g.who !== me.name) return no(403, '자기 기록만 지울 수 있어요.');
        await delJson(EDU + id + '.json'); return ok();
      }
      return no(400, 'unknown');
    }
    return no(400, 'unknown action');
  } catch (e) {
    return no(500, '잠시 뒤에 다시 해 주세요.');
  }
};

// 원 컴퓨터용(관리자 열쇠): 결재가 끝났는데 아직 한글로 저장하지 않은 문서 받기 / 저장했다고 표시
const base = module.exports;
// 저장했다고 표시 + 한글 파일(data, base64)을 올려 두면 웹에서 '한글 파일 받기'로 받을 수 있다.
// 관리대장처럼 한 파일에 여러 보고가 들어가면 ids 로 한 번에.
async function markStored(prefix, b) {
  const ids = (Array.isArray(b.ids) ? b.ids : [b.id]).map((x) => str(x, 40)).filter((x) => RE_ID.test(x)).slice(0, 500);
  let fileId = null;
  if (typeof b.data === 'string' && b.data.length < 4000000) { fileId = newId(); await writeBin(FILES + fileId + '.hwpx', Buffer.from(b.data, 'base64')); }
  const now = new Date().toISOString();
  for (const id of ids) {
    const g = await readJson(prefix + id + '.json'); if (!g) continue;
    g.stored = str(b.file, 200); g.storedAt = now; if (fileId) g.fileId = fileId;
    await writeJson(prefix + id + '.json', g);
  }
  return { ok: true, fileId };
}
module.exports = async (req, res) => {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  // 원 컴퓨터로 백업 (2026-12-10): 자료 이름 목록 → 여러 번에 나눠 받기. 로그인 열쇠(secret)와 한글 파일 사본은 빼고.
  if (req.method === 'POST' && b && (b.action === 'backup.list' || b.action === 'backup.get')) {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try {
      const ok = (n) => typeof n === 'string' && n.startsWith('nori/') && n.endsWith('.json') && n !== SECRET;
      if (b.action === 'backup.list') {
        const names = [USERS, BOOK, CAL, RPLAN, stock.FILE, toy.FILE];
        for (const p of [MAIL, GYEOL, SIGN, EDU, REPORT]) names.push(...await listNames(p));
        names.push(...check.files());
        return res.status(200).json({ names: [...new Set(names)].filter(ok) });
      }
      const want = (Array.isArray(b.names) ? b.names : []).filter(ok).slice(0, 60);
      const out = {};
      for (const n of want) out[n] = await readJson(n).catch(() => null);
      return res.status(200).json({ data: out });
    } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  // 예전 비품대장을 처음 한 번 옮겨 넣는다 (놀이터\stock_import.py)
  if (req.method === 'POST' && b && b.action === 'st.import') {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try { const r = await stock.importAll(b.items); return res.status(r.error ? 400 : 200).json(r); } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  // 비품 폐기 서류 만들기와 사진 (놀이터\stock_papers.py, stock_photos.py, backup.py)
  if (req.method === 'POST' && b && ['st.pending', 'st.stored', 'st.pic.get', 'st.pic.import'].includes(b.action)) {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try { const [code, out] = await stock.admin(b, users); return res.status(code).json(out); } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  // 예전 교재교구대장을 주제 하나씩 옮겨 넣는다 (놀이터\toy_import.py)
  if (req.method === 'POST' && b && ['ty.import', 'ty.pic.import'].includes(b.action)) {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try { const [code, out] = await toy.admin(b); return res.status(code).json(out); } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  // 묶음(사본)을 지워 다음에 읽을 때 원본에서 다시 만들게 한다
  if (req.method === 'POST' && b && b.action === 'bundle.reset') {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try { await resetBundles(); return res.status(200).json({ ok: true }); } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  // 원 컴퓨터의 운영문서 사이트: 저장한 회의록을 서명 확인서 '저장한 글'(아직 선생님께 안 보임)로 보낸다 (2026-12-10)
  if (req.method === 'POST' && b && b.action === 's.import') {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try {
      const d = b.doc || {};
      const ref = str(d.ref, 40);
      if (!/^[가-힣a-z]+:\d{4}-\d{2}-\d{2}$/.test(ref)) return res.status(400).json({ error: '어느 문서인지 알 수 없어요.' });
      const old = (await readAll(SIGN)).find((x) => x.ref === ref);
      if (old) return res.status(200).json({ ok: true, id: old.id, already: true, draft: !!old.draft });
      const u = await users();
      const names = new Set(u.list.map((x) => x.name));
      const boss = (u.list.find((x) => x.role === '원장') || {}).name || '원장';
      const now = new Date().toISOString();
      const g = { id: newId(), kind: '회의록 공람', title: str(d.title, 80), date: str(d.date, 10), body: text(d.body, 4000).trim(), ref,
                  targets: Array.isArray(d.targets) ? [...new Set(d.targets.map((n) => str(n, 10)).filter((n) => names.has(n)))].slice(0, 40) : [],
                  draft: true, signs: {}, writer: boss, created: now, updated: now };
      if (g.title.length < 2) return res.status(400).json({ error: '제목이 없어요.' });
      await writeJson(SIGN + g.id + '.json', g);
      return res.status(200).json({ ok: true, id: g.id, targets: g.targets.length });
    } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  // 원 컴퓨터(관리자 열쇠): 공유폴더에 이미 있는 입사 서류를 '받음'으로 적는다. 파일은 받지 않고 날짜만, 빈칸만 채운다. 입사일(joined)도 같은 방법으로 (놀이터\staff_docs.py, 2026-12-26 원장님 요청)
  if (req.method === 'POST' && b && b.action === 't.docs') {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try {
      const names = new Set((await users()).list.map((x) => x.name));
      const joined = b.joined || {}, day = /^\d{4}-\d{2}-\d{2}$/;
      const want = [...new Set([...Object.keys(b.people || {}), ...Object.keys(joined)])].slice(0, 40).map((n) => [n, (b.people || {})[n]]);
      const out = await updateJson(BOOK, (old) => {
        const book = old || { people: {} }, added = {}, skipped = [];
        for (const [name, docs] of want) {
          if (!RE_NAME.test(name) || !names.has(name)) { skipped.push(name); continue; }
          const p = book.people[name] || { role: '', joined: '', career: '', left: '', docs: {}, must: {}, memo: '' };
          p.docs = p.docs || {};
          added[name] = 0;
          for (const [k, v] of Object.entries(docs || {}).slice(0, 40)) {
            const kk = str(k, 30);
            if (kk && !p.docs[kk] && day.test(v)) { p.docs[kk] = v; added[name]++; }
          }
          if (!p.joined && day.test(joined[name])) { p.joined = joined[name]; added[name]++; }
          if (added[name]) book.people[name] = p;
        }
        const n = Object.values(added).reduce((x, y) => x + y, 0);
        return { data: n && !b.dry ? book : null, out: { added, skipped, dry: !!b.dry } };
      });
      return res.status(200).json(out);
    } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  if (req.method === 'POST' && b && ['v.import', 'v.approved'].includes(b.action)) {   // 원 컴퓨터(관리자 열쇠): 조출·하원표 넣기 (놀이터\duty_import.py), 승인된 휴가 내보내기 (놀이터\leave_sync.py)
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try { if (b.action === 'v.import') await calendar(); const [code, out] = b.action === 'v.import' ? await rest.importDuty(b) : await rest.approved(b); return res.status(code).json(out); } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  if (req.method === 'POST' && b && b.action === 'cal.add') {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try { const [code, out] = await calAddMany(b.list, b.dry); return res.status(code).json(out); } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  if (req.method === 'POST' && b && b.action === 'p.add') {   // 원 컴퓨터(관리자 열쇠): 한 달 일정 한 번에 넣기
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try {
      const head = (await users()).list.find((x) => x.role === '원장'); await calendar();
      const [code, out] = await plan.addMany(b.list, head ? head.name : '원장님', b.dry); return res.status(code).json(out);
    } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  // 원 컴퓨터(관리자 열쇠): 공유폴더 교육 관리대장의 지난 연수 기록 넣기 (놀이터\edu_import.py, 2026-12-26 원장님 요청). 계정 있는 사람만, 이미 있는 것은 건너뜀
  if (req.method === 'POST' && b && b.action === 't.eduadd') {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try {
      const names = new Set((await users()).list.map((x) => x.name)), day = /^\d{4}-\d{2}-\d{2}$/, now = new Date().toISOString();
      const tag = (e) => [e.who, e.date, e.title].join('|');
      const have = new Set((await eduAll()).map(tag));
      const out = await updateJson(EDU_OLD, (old) => {
        const d = old || { id: 'old', many: [] }, seen = new Set([...have, ...d.many.map(tag)]);
        let added = 0, same = 0, skipped = 0;
        for (const e of (Array.isArray(b.list) ? b.list : []).slice(0, 1000)) {
          const rec = { who: str(e.who, 10), date: str(e.date, 10), date2: str(e.date2, 10), kind: str(e.kind, 20), title: str(e.title, 100), place: str(e.place, 60), hours: str(e.hours, 10),
            teacher: str(e.teacher, 40), content: text(e.content, 2000).trim(), apply: text(e.apply, 1000).trim() };
          if (!names.has(rec.who) || !day.test(rec.date) || (rec.date2 && !day.test(rec.date2)) || rec.title.length < 2) { skipped++; continue; }
          if (seen.has(tag(rec))) { same++; continue; }
          seen.add(tag(rec)); added++;
          d.many.push({ id: 'old-' + newId(), ...rec, by: '교육 관리대장', created: now, updated: now });
        }
        return { data: added && !b.dry ? d : null, out: { added, same, skipped, dry: !!b.dry } };
      });
      return res.status(200).json(out);
    } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  // 원 컴퓨터(관리자 열쇠): 교직원 명단으로 놀이터 계정 한꺼번에 만들기. 없는 이름만 '교사'로 더하고 처음 코드를 돌려준다 (2026-12-11 원장님 요청)
  if (req.method === 'POST' && b && b.action === 'user.seed') {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try {
      const u = await users(); const out = [];
      for (const n of (Array.isArray(b.names) ? b.names : []).slice(0, 40)) {
        const name = str(n, 10);
        if (!RE_NAME.test(name) || findUser(u, name) || u.list.length >= 60) continue;
        const x = { name, role: '교사', apps: APP_KEYS.slice() };
        out.push({ name, code: giveCode(x) }); u.list.push(x);
      }
      if (out.length) await writeJson(USERS, u);
      return res.status(200).json({ added: out });
    } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  // 원 컴퓨터(관리자 열쇠): 비밀번호를 아직 안 정했고 처음 코드 기한도 지난 선생님만 새 코드를 한꺼번에 (2026-12-21 원장님 요청)
  // 쓰고 있는 계정(using)과 코드가 아직 살아 있는 계정(waiting), 원장 계정은 건드리지 않는다.
  if (req.method === 'POST' && b && b.action === 'user.recode') {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try {
      const u = await users(); const made = [], using = [], waiting = [];
      for (const x of u.list) {
        if (x.role === '원장') continue;
        if (x.hash) using.push(x.name);
        else if (x.codeHash && x.codeExp > Date.now()) waiting.push(x.name);
        else { x.fails = 0; delete x.lockUntil; if (!b.dry) made.push({ name: x.name, code: giveCode(x) }); else made.push({ name: x.name }); }
      }
      if (made.length && !b.dry) await writeJson(USERS, u);
      return res.status(200).json({ made, using, waiting });
    } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  if (req.method === 'POST' && b && ['r.pending', 'r.stored', 'r.plan', 'r.import'].includes(b.action)) {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try {
      if (b.action === 'r.pending') {         // '한글로 저장' 누른 뒤 아직 저장 안 했거나, 저장 뒤 고친 것
        const docs = (await readAll(REPORT)).filter((r) => r.ask && !(r.storedAt && r.storedAt >= r.updated));
        return res.status(200).json({ docs });
      }
      if (b.action === 'r.plan') {            // 안전교육 연간계획(주제만)
        await writeJson(RPLAN, { rows: Array.isArray(b.rows) ? b.rows.slice(0, 80) : [], 담당: b.담당 && typeof b.담당 === 'object' ? b.담당 : {}, at: new Date().toISOString() });
        return res.status(200).json({ ok: true });
      }
      if (b.action === 'r.import') {          // 결재된 행사 기안 → 행사 관리대장 '작성중'
        const g = b.doc || {}; const gid = str(g.gid, 40);
        if (!RE_ID.test(gid)) return res.status(400).json({ error: 'bad id' });
        const old = (await readAll(REPORT)).find((r) => r.data && r.data.기안 === gid);
        if (old) return res.status(200).json({ ok: true, id: old.id, already: true });
        const day = /^\d{4}-\d{2}-\d{2}$/.test(g.day || '') ? g.day : new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
        const now = new Date().toISOString();
        const r = { id: newId(), kind: '행사', key: `${day}-${randomBytes(2).toString('hex')}`, writer: str(g.writer, 10), created: now, updated: now,
          data: { 활동내용: str(g.name, 80), 날짜: day, 끝날: '', 참석원아: '', 소요예산: str(g.budget, 120), 활동평가: '', 기안: gid, 기안제목: str(g.title, 80), ...(g.day ? {} : { 날짜모름: true }) } };
        await writeJson(REPORT + r.id + '.json', r);
        return res.status(200).json({ ok: true, id: r.id });
      }
      return res.status(200).json(await markStored(REPORT, b));
    } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  if (req.method === 'POST' && b && (b.action === 'g.pending' || b.action === 'g.stored')) {
    res.setHeader('cache-control', 'no-store');
    if (!isAdmin(b.key)) return res.status(403).json({ error: 'forbidden' });
    try {
      if (b.action === 'g.pending') {
        const docs = (await readAll(GYEOL)).filter((g) => g.status === '결재' && !g.stored);
        return res.status(200).json({ docs });
      }
      return res.status(200).json(await markStored(GYEOL, b));
    } catch (e) { return res.status(500).json({ error: 'server' }); }
  }
  return base(req, res);
};
module.exports.who = who;   // 평가제 api가 놀이터 로그인을 그대로 쓰게 (2026-12-10)
