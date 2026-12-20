// 서신 놀이터 서버. 하나의 함수가 세 가지를 맡는다.
//   1. 계정: 이름 + 비밀번호 하나로 놀이터의 앱에 들어간다. 원장님이 선생님을 더하고 "처음 코드"를 건넨다.
//   2. 내부결재: 선생님이 기안을 올리고 원장님이 결재·반려한다. 결재된 문서는 원 컴퓨터가 받아 한글 파일로 저장한다.
//   3. 고쳐 주세요 우체통: 누구나 넣고, 원 컴퓨터의 관리자 열쇠로만 읽는다.
// 저장소: Vercel Blob (private). nori/users.json, nori/secret.json, nori/gyeol/<id>.json, nori/mail/<id>.json
// 관리자 열쇠: 평가제와 같은 EVAL_ADMIN_HASH (이 PC의 평가제\점검페이지\admin-key.txt)
const { createHash, createHmac, timingSafeEqual, randomBytes, scryptSync, randomInt } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ADMIN_HASH = process.env.EVAL_ADMIN_HASH || '';
const USERS = 'nori/users.json';
const SECRET = 'nori/secret.json';
const MAIL = 'nori/mail/';
const GYEOL = 'nori/gyeol/';
const MAX_MAIL = 500;
const MAX_GYEOL = 3000;
const TOKEN_DAYS = 30;
const MAIL_APPS = ['내부결재', '서명 확인서', '활동보고', '채용·연수대장', '평가제 준비', '운영문서', '교사 면담', '가정통신문', '놀이 아카이브', '실무도구', '식단 알레르기', '놀이터', '그 밖의 것'];
const APP_KEYS = ['gyeol', 'sign', 'staff'];   // 계정으로 여는 앱
const SIGN = 'nori/sign/';
const EDU = 'nori/edu/';
const REPORT = 'nori/report/';   // 활동보고(안전교육·소방훈련·행사·지역), 2026-12-10 다시 놀이터로
const RPLAN = 'nori/safety-plan.json';
const R_KINDS = ['안전', '소방', '행사', '지역'];
const BOOK = 'nori/staffbook.json';
const CAL = 'nori/calendar.json';   // 정해진 서류 달력 (2026-12-10)
const LETTER = 'nori/letter/';            // 가정통신문 만들기: 선생님이 쓴 통신문 한 장씩 (2026-12-19)
const LINDEX = 'nori/letter-index.json';  // 그 목록 (본문 없이 제목·틀·쓴 사람만)
const LTPL = 'nori/letter-tpls.json';     // 원장님이 화면에서 올린 새 틀
const MAX_LETTER = 3000, MAX_TPL = 40, MAX_HTML = 200000;
// 종이 한 장 HTML만 받는다: 스크립트, 다른 주소로 나가는 것, 입력칸은 막는다
function safeHtml(v) {
  const h = String(v == null ? '' : v);
  if (h.length < 20 || h.length > MAX_HTML) return null;
  if (!/^\s*<div[\s>]/i.test(h)) return null;
  if (/<\s*\/?\s*(script|iframe|frame|object|embed|link|meta|base|form|input|textarea|button|select|style|template|audio|video|source)\b/i.test(h)) return null;
  if (/\son[a-z]+\s*=/i.test(h) || /javascript:|vbscript:|expression\s*\(/i.test(h)) return null;
  if (/url\(\s*['"]?(?!data:|#)/i.test(h) || /\s(src|href|srcset|xlink:href)\s*=\s*['"]?(?!data:|#)/i.test(h)) return null;
  return h;
}

// ── 정해진 서류 달력: 매월/반기/매년 정해진 날까지 할 서류 ──
// 원장님이 고치기 전 처음 목록은 원에서 이미 매달 하고 있는 것만 넣는다(법 조항을 지어내지 않는다).
const CAL_SEED = [
  { id: 'fire', title: '소방대피훈련일지', every: '월', day: 31, before: 7, where: '놀이터 활동보고 › 소방훈련', who: '모두' },
  { id: 'safety', title: '안전교육일지', every: '월', day: 31, before: 7, where: '놀이터 활동보고 › 안전교육', who: '모두' },
];
const pad2 = (n) => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
// 다음에 챙길 날: 끝내지 않은 가장 이른 마감(지난 것은 40일까지 계속 보인다)
function calNext(it, today) {
  const y0 = Number(today.slice(0, 4));
  const months = it.every === '월' ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
    : it.every === '반기' ? [it.month, ((it.month + 5) % 12) + 1].sort((a, b) => a - b) : [it.month];
  const done = new Set(it.done || []);
  const t0 = new Date(today + 'T00:00:00Z');
  for (const y of [y0 - 1, y0, y0 + 1]) for (const m of months) {
    const due = `${y}-${pad2(m)}-${pad2(Math.min(it.day, lastDay(y, m)))}`;
    const left = Math.round((new Date(due + 'T00:00:00Z') - t0) / 864e5);
    if (left < -40 || done.has(due) || (it.since && due < it.since)) continue;   // 더하기 전 마감은 안 셈
    return { due, left };
  }
  return null;
}
function cleanCal(d) {
  const every = ['월', '반기', '년'].includes(d.every) ? d.every : '월';
  const n = (v, lo, hi, dv) => { const x = Math.round(Number(v)); return x >= lo && x <= hi ? x : dv; };
  return { title: str(d.title, 40), every, month: n(d.month, 1, 12, 1), day: n(d.day, 1, 31, 31), before: n(d.before, 0, 60, 7),
           where: str(d.where, 60), who: d.who === '원장' ? '원장' : '모두' };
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

// ── 저장소 (미리보기: NORI_LOCAL_DIR 이 있으면 그 폴더에) ──────────────
const LOCAL = process.env.NORI_LOCAL_DIR;
const localName = (n) => path.join(LOCAL, n.replace(/\//g, '_'));
async function readJson(name) {
  if (LOCAL) { const f = localName(name); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; }
  const { get } = require('@vercel/blob');
  const r = await get(name, { access: 'private', useCache: false });
  if (r === null || r === undefined) return null;
  if (r.statusCode === 200 && r.stream) return JSON.parse(await new Response(r.stream).text());
  throw new Error('storage ' + r.statusCode);
}
async function writeJson(name, obj) {
  if (LOCAL) { fs.mkdirSync(LOCAL, { recursive: true }); fs.writeFileSync(localName(name), JSON.stringify(obj)); return; }
  const { put } = require('@vercel/blob');
  await put(name, JSON.stringify(obj), { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json' });
}
async function delJson(name) {
  if (LOCAL) { const f = localName(name); if (fs.existsSync(f)) fs.unlinkSync(f); return; }
  const { del } = require('@vercel/blob');
  await del(name);
}
async function listNames(prefix) {
  if (LOCAL) {
    if (!fs.existsSync(LOCAL)) return [];
    const p = prefix.replace(/\//g, '_');
    return fs.readdirSync(LOCAL).filter((f) => f.startsWith(p)).map((f) => prefix + f.slice(p.length));
  }
  const { list } = require('@vercel/blob');
  const out = []; let cursor;
  do { const r = await list({ prefix, cursor, limit: 1000 }); out.push(...r.blobs.map((x) => x.pathname)); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  return out;
}
// 한글 파일 (원 컴퓨터가 만든 hwpx를 올려 두고 웹에서 받기)
const FILES = 'nori/files/';
async function writeBin(name, buf) {
  if (LOCAL) { fs.mkdirSync(LOCAL, { recursive: true }); fs.writeFileSync(localName(name), buf); return; }
  const { put } = require('@vercel/blob');
  await put(name, buf, { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/octet-stream' });
}
async function readBin(name) {
  if (LOCAL) { const f = localName(name); return fs.existsSync(f) ? fs.readFileSync(f) : null; }
  const { get } = require('@vercel/blob');
  const r = await get(name, { access: 'private', useCache: false });
  if (!r || r.statusCode !== 200 || !r.stream) return null;
  return Buffer.from(await new Response(r.stream).arrayBuffer());
}
const readAll = async (prefix) => (await Promise.all((await listNames(prefix)).map((n) => readJson(n).catch(() => null)))).filter(Boolean);

// ── 작은 도구 ─────────────────────────────────────────────
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const str = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, max);
const text = (v, max) => String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, max);
const sha = (s) => createHash('sha256').update(String(s)).digest('hex');
const hashPw = (pw, salt) => scryptSync(String(pw), Buffer.from(salt, 'hex'), 32).toString('hex');
const newId = () => new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14) + '-' + randomBytes(3).toString('hex');
const isAdmin = (key) => !!ADMIN_HASH && !!key && same(sha(key), ADMIN_HASH);
const RE_NAME = /^[가-힣A-Za-z][가-힣A-Za-z ]{0,9}$/;
const RE_ID = /^\d{14}-[0-9a-f]{6}$/;

async function secret() {
  let s = await readJson(SECRET);
  if (!s) { s = { k: randomBytes(32).toString('hex') }; await writeJson(SECRET, s); }
  return s.k;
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
// 처음 비밀번호를 정할 때 쓰는 6자리 코드 (7일)
function giveCode(x) {
  const code = String(randomInt(0, 1e6)).padStart(6, '0');
  x.codeSalt = randomBytes(8).toString('hex');
  x.codeHash = hashPw(code, x.codeSalt);
  x.codeExp = Date.now() + 7 * 864e5;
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
      const items = await listNames(MAIL);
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
      const names = (await listNames(MAIL)).slice(-60);
      const mails = (await Promise.all(names.map((n) => readJson(n).catch(() => null)))).filter((m) => m && m.done && m.doneNote);
      mails.sort((x, y) => (x.doneAt < y.doneAt ? 1 : -1));
      return ok({ fixed: mails.slice(0, 3).map((m) => ({ app: m.app, note: m.doneNote, at: m.doneAt })) });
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
      if (!x || !x.hash) return no(403, '이름이나 비밀번호가 맞지 않아요.');
      if (x.lockUntil > Date.now()) return no(429, '여러 번 틀려서 10분 동안 잠겼어요.');
      if (!same(hashPw(String(b.pw || ''), x.salt), x.hash)) {
        x.fails = (x.fails || 0) + 1; if (x.fails >= 8) { x.lockUntil = Date.now() + 6e5; x.fails = 0; }
        await writeJson(USERS, u); return no(403, '이름이나 비밀번호가 맞지 않아요.');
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
      if (apps.includes('staff')) jobs.push(readAll(EDU).then((edu) => {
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
          const miss = ['필수 의무교육', '안전공제회 교육', '동승자 교육', '심폐소생술'].filter((k) => !edu.some((e) => e.who === me.name && e.kind === k && String(e.date).startsWith(y)));
          add('연수', `올해 필수교육 ${miss.length}가지 기록 없음`, miss.join(', '), '/staff', miss.length);
        }
        if (boss) {
          const names = [...new Set(edu.map((e) => e.who))].filter((n) => n !== me.name);
          const soon = names.filter((n) => { const d = dueOf(n); return d !== null && d <= 90; }).length;
          add('연수', `보수교육 기한이 90일 안인 선생님 ${soon}명`, '채용·연수대장에서 확인', '/staff', soon);
        }
      }));
      jobs.push(readAll(REPORT).then((all) => {   // 결재된 행사 기안에서 미리 넣은 행사 관리대장
        const mine = all.filter((r) => r.writer === me.name && r.data && r.data.기안 && !r.ask && !r.stored);
        for (const r of mine) add('활동', `행사 관리대장 채우기: ${r.data.활동내용 || r.data.기안제목}`, '결재된 기안에서 가져왔어요. 참석 원아와 활동평가를 채워 주세요', '/report?id=' + r.id, 1);
      }));
      jobs.push(calendar().then((c) => {
        const today2 = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
        for (const it of c.items) {
          if (it.who === '원장' && !boss) continue;
          const nx = calNext(it, today2);
          if (!nx || nx.left > it.before) continue;
          add('달력', nx.left < 0 ? `${it.title} (마감 ${-nx.left}일 지남)` : nx.left === 0 ? `${it.title} 오늘 마감` : `${it.title} 마감 ${nx.left}일 남음`,
              `${Number(nx.due.slice(5, 7))}월 ${Number(nx.due.slice(8))}일까지${it.where ? ', ' + it.where : ''}`, '/nori#cal', 1);
        }
      }));
      await Promise.all(jobs);
      return ok({ items });
    }
    if (a.startsWith('cal.')) {
      const boss = me.role === '원장' || !!me.mgr;
      const c = await calendar();
      const today = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);
      const view = () => ok({ items: c.items.filter((it) => boss || it.who !== '원장').map((it) => ({ ...it, next: calNext(it, today) })), boss });
      if (a === 'cal.list') return view();
      if (a === 'cal.done') {                 // 이번 마감은 끝냈어요 (보는 사람 누구나)
        const it = c.items.find((x) => x.id === str(b.id, 20)); const due = str(b.due, 10);
        if (!it || !/^\d{4}-\d{2}-\d{2}$/.test(due)) return no(400, '항목을 찾지 못했어요.');
        if (it.who === '원장' && !boss) return no(403, '원장님 항목이에요.');
        it.done = [...new Set([...(it.done || []), due])].slice(-24);
        await writeJson(CAL, c); return view();
      }
      if (!boss) return no(403, '원장님과 관리자만 고칠 수 있어요.');
      if (a === 'cal.save') {
        const d = cleanCal(b.item || {}); if (d.title.length < 2) return no(400, '서류 이름을 적어 주세요.');
        const id = str(b.id, 20);
        const it = id && c.items.find((x) => x.id === id);
        if (it) Object.assign(it, d);
        else { if (c.items.length >= 40) return no(400, '항목이 너무 많아요.'); c.items.push({ id: newId().slice(-6), ...d, since: new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10), done: [] }); }
        await writeJson(CAL, c); return view();
      }
      if (a === 'cal.del') { c.items = c.items.filter((x) => x.id !== str(b.id, 20)); await writeJson(CAL, c); return view(); }
      return no(400, 'unknown');
    }
    // 가정통신문 만들기: 교직원 누구나 쓰고 보고, 쓴 사람과 원장님·관리자가 고치고 지운다. 틀 올리기는 원장님·관리자만.
    if (a.startsWith('l.')) {
      const boss = me.role === '원장' || !!me.mgr;
      const idx = async () => (await readJson(LINDEX)) || { list: [] };
      const tpls = async () => (await readJson(LTPL)) || { list: [] };
      if (a === 'l.list') {
        const [i, t] = await Promise.all([idx(), tpls()]);
        return ok({ items: i.list.slice().sort((x, y) => (x.updated < y.updated ? 1 : -1)), tpls: t.list, boss });
      }
      if (a === 'l.get') {
        const id = str(b.id, 40); const d = RE_ID.test(id) ? await readJson(LETTER + id + '.json') : null;
        if (!d) return no(404, '통신문을 찾지 못했어요.');
        return ok({ doc: d, mine: d.writer === me.name || boss });
      }
      if (a === 'l.save') {
        const html = safeHtml(b.html); if (!html) return no(400, '저장할 수 없는 내용이 들어 있어요. 화면을 새로 고친 뒤 다시 해 주세요.');
        const title = str(b.title, 60) || '제목 없는 통신문';
        const design = str(b.design, 40); if (!/^[A-Za-z0-9_-]{1,40}$/.test(design)) return no(400, '틀을 다시 골라 주세요.');
        const i = await idx(); const now = new Date().toISOString();
        let id = b.copy ? '' : str(b.id, 40), d = null;
        if (id) {
          if (!RE_ID.test(id)) return no(400, 'bad id');
          d = await readJson(LETTER + id + '.json');
          if (d && d.writer !== me.name && !boss) return no(403, '쓴 선생님과 원장님만 고칠 수 있어요. 「다른 이름으로 저장」을 눌러 주세요.');
        }
        if (!d) { if (i.list.length >= MAX_LETTER) return no(507, '저장 칸이 가득 찼어요. 지난 통신문을 지워 주세요.'); id = newId(); d = { id, writer: me.name, created: now }; }
        Object.assign(d, { title, design, kind: b.kind === 'edu' ? 'edu' : 'letter', w: Math.round(Number(b.w)) || 794, h: Math.round(Number(b.h)) || 1123, html, updated: now, by: me.name });
        await writeJson(LETTER + id + '.json', d);
        i.list = i.list.filter((x) => x.id !== id);
        i.list.push({ id, title, design, kind: d.kind, writer: d.writer, updated: now, by: me.name });
        await writeJson(LINDEX, i);
        return ok({ id, updated: now });
      }
      if (a === 'l.del') {
        const id = str(b.id, 40); if (!RE_ID.test(id)) return no(400, 'bad id');
        const d = await readJson(LETTER + id + '.json');
        if (d && d.writer !== me.name && !boss) return no(403, '쓴 선생님과 원장님만 지울 수 있어요.');
        if (d) await delJson(LETTER + id + '.json');
        const i = await idx(); i.list = i.list.filter((x) => x.id !== id); await writeJson(LINDEX, i);
        return ok();
      }
      if (a === 'l.tpl.add' || a === 'l.tpl.del') {
        if (!boss) return no(403, '새 틀은 원장님과 관리자 선생님만 올릴 수 있어요.');
        const t = await tpls();
        if (a === 'l.tpl.del') { t.list = t.list.filter((x) => x.id !== str(b.id, 40)); await writeJson(LTPL, t); return ok({ tpls: t.list }); }
        const html = safeHtml(b.html); if (!html) return no(400, '이 파일은 틀로 쓸 수 없어요. 캔버스에서 받은 디자인 파일(.html)인지 확인해 주세요.');
        const name = str(b.name, 40); if (name.length < 2) return no(400, '틀 이름을 적어 주세요.');
        if (t.list.length >= MAX_TPL) return no(400, '올린 틀이 너무 많아요. 안 쓰는 틀을 지워 주세요.');
        const n = (v, lo, hi) => { const x = Math.round(Number(v)); return x >= lo && x <= hi ? x : 0; };
        const w = n(b.w, 200, 2000), h = n(b.h, 200, 3000); if (!w || !h) return no(400, '종이 크기를 읽지 못했어요.');
        t.list.push({ id: 'T' + newId().replace('-', ''), name, kind: b.kind === 'edu' ? 'edu' : 'letter', w, h, html, by: me.name, at: new Date().toISOString() });
        await writeJson(LTPL, t);
        return ok({ tpls: t.list });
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
          if ((await listNames(GYEOL)).length >= MAX_GYEOL) return no(507, '저장 공간이 가득 찼어요.');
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
        // 선생님에게는 다른 사람 서명 그림을 보내지 않는다
        return ok({ docs: boss ? all : all.map((d) => ({ ...d, signs: Object.fromEntries(Object.entries(d.signs || {}).map(([k, v]) => [k, k === me.name ? v : { at: v.at }])) })) });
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
          if ((await listNames(SIGN)).length >= 2000) return no(507, '저장 공간이 가득 찼어요.');
          g = { id: newId(), ...doc, signs: {}, writer: me.name, created: now, updated: now };
        }
        await writeJson(SIGN + g.id + '.json', g); return ok({ doc: g });
      }
      const id = str(b.id, 40); if (!RE_ID.test(id)) return no(400, 'bad id');
      const g = await readJson(SIGN + id + '.json');
      if (!g || !(boss || (!g.draft && (g.targets || []).includes(me.name)))) return no(404, '없는 문서예요.');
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
        let edu = await readAll(EDU);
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
          g = await readJson(EDU + id + '.json'); if (!g) return no(404, '없는 기록이에요.');
          if (!boss && g.who !== me.name) return no(403, '자기 기록만 고칠 수 있어요.');
          Object.assign(g, rec, { updated: now });
        } else {
          if ((await listNames(EDU)).length >= 5000) return no(507, '저장 공간이 가득 찼어요.');
          g = { id: newId(), ...rec, by: me.name, created: now, updated: now };
        }
        await writeJson(EDU + g.id + '.json', g); return ok({ edu: g });
      }
      if (a === 't.edudel') {
        const id = str(b.id, 40); if (!RE_ID.test(id)) return no(400, 'bad id');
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
        const names = [USERS, BOOK, CAL, RPLAN];
        for (const p of [MAIL, GYEOL, SIGN, EDU, REPORT]) names.push(...await listNames(p));
        return res.status(200).json({ names: [...new Set(names)].filter(ok) });
      }
      const want = (Array.isArray(b.names) ? b.names : []).filter(ok).slice(0, 60);
      const out = {};
      for (const n of want) out[n] = await readJson(n).catch(() => null);
      return res.status(200).json({ data: out });
    } catch (e) { return res.status(500).json({ error: 'server' }); }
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
          data: { 활동내용: str(g.name, 80), 날짜: day, 끝날: '', 참석원아: '', 소요예산: str(g.budget, 120), 활동평가: '', 기안: gid, 기안제목: str(g.title, 80) } };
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
