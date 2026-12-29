// 평가제 준비 점검표 저장소. 선생님들이 함께 쓰는 암호 하나로 들어온다.
// 저장소: Vercel Blob (private).  eval/config.json = 암호 확인값, eval/state.json = 점검 내용, eval/data.json = 지표 자료
const { scryptSync, randomBytes, timingSafeEqual, createHash, createDecipheriv } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const CONFIG = 'eval/config.json';
const STATE = 'eval/state.json';
const DATA = 'eval/data.json';
// 원 컴퓨터만 가진 열쇠의 확인값. 지표 자료와 공유폴더 확인 결과를 올릴 때만 쓴다(점검 내용은 읽지 못한다).
const ADMIN_HASH = process.env.EVAL_ADMIN_HASH || '';   // 코드에 적지 않는다. Vercel 환경변수에만 둔다.

// 미리보기용: EVAL_LOCAL_DIR 이 있으면 Blob 대신 그 폴더에 저장한다.
const LOCAL = process.env.EVAL_LOCAL_DIR;
// cached: 저장소 앞의 사본에서 읽어 읽기 한도(한 달 10,000번)를 아낀다. 길면 60초 늦으니 점검 내용·암호에는 쓰지 않는다. (2026-12-28)
async function readJson(name, cached) {
  if (LOCAL) {
    const f = path.join(LOCAL, name.replace(/\//g, '_'));
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
  }
  const { get } = require('@vercel/blob');
  const r = await get(name, { access: 'private', useCache: !!cached });
  if (r === null || r === undefined) return null;                    // 진짜 없음
  if (r.statusCode === 200 && r.stream) return JSON.parse(await new Response(r.stream).text());
  throw new Error('storage ' + r.statusCode);                        // 못 읽음 -> 막는다
}
async function writeJson(name, obj) {
  if (LOCAL) { fs.mkdirSync(LOCAL, { recursive: true }); fs.writeFileSync(path.join(LOCAL, name.replace(/\//g, '_')), JSON.stringify(obj)); return; }
  const { put } = require('@vercel/blob');
  await put(name, JSON.stringify(obj), { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json' });
}

// 선생님이 올린 파일(사진, 문서). eval/up/<id>.<확장자> 에 따로 둔다.
const UP_TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf', hwp: 'application/x-hwp', hwpx: 'application/octet-stream', docx: 'application/octet-stream', xlsx: 'application/octet-stream', pptx: 'application/octet-stream' };
const UP_MAX = 3300000;
const localFile = (name) => path.join(LOCAL, name.replace(/\//g, '_'));
async function readBin(name) {
  if (LOCAL) return fs.existsSync(localFile(name)) ? fs.readFileSync(localFile(name)) : null;
  const { get } = require('@vercel/blob');
  const r = await get(name, { access: 'private', useCache: true });   // 올린 파일은 이름이 늘 새것이라 안 바뀐다
  if (r === null || r === undefined) return null;                    // 진짜 없음
  if (r.statusCode !== 200 || !r.stream) throw new Error('storage ' + r.statusCode);
  return Buffer.from(await new Response(r.stream).arrayBuffer());
}
async function writeBin(name, buf, type) {
  if (LOCAL) { fs.mkdirSync(LOCAL, { recursive: true }); fs.writeFileSync(localFile(name), buf); return; }
  const { put } = require('@vercel/blob');
  await put(name, buf, { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: type });
}
async function delBin(name) {
  try {
    if (LOCAL) { if (fs.existsSync(localFile(name))) fs.unlinkSync(localFile(name)); return; }
    const { del } = require('@vercel/blob');
    await del(name);
  } catch (e) { /* 이미 없으면 그대로 둔다 */ }
}

// 면담 연습에 더한 질문(연령별, 연장반, 조리실, 답 맞추기). 저장소가 공개라 암호화해 두고, 로그인한 사람에게만 풀어서 준다.
// Blob 을 읽지 않으므로 읽기 한도와 상관없다. 열쇠(EVAL_TALK_KEY)가 없으면 예전 화면 그대로 보인다.
let talkX;
function talkExtra() {
  if (talkX !== undefined) return talkX;
  talkX = null;
  try {
    const raw = Buffer.from(require('./_talkx.js'), 'base64');
    const d = createDecipheriv('aes-256-gcm', Buffer.from(process.env.EVAL_TALK_KEY || '', 'hex'), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    talkX = JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8'));
  } catch (e) { talkX = null; }
  return talkX;
}

const hashPw = (pw, salt) => scryptSync(String(pw), Buffer.from(salt, 'hex'), 32).toString('hex');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const str = (v, max) => String(v == null ? '' : v).slice(0, max);

const emptyState = () => ({ rev: 0, at: '', set: { month: '2027-01', date: '', classes: ['만1세 시냇물반', '만2세 샘물반', '만3세 강물반', '만4세 바다반', '만5세 하늘반'] }, r: {}, lv: {}, an: {}, doc: {}, c: {}, up: {}, auto: null });

const RE_CLS = /^[^|<>]{1,20}$/;
const RE_CONTENT = /^[1-6]-[1-4]-[1-9]$/;
const RE_ITEM = /^[1-6]-[1-4]$/;
const RE_DOC = /^[a-z]{2,12}$/;

function applyOp(st, op, now) {
  if (!op || typeof op !== 'object') return;
  if (op.t === 'r' || op.t === 'doc') {
    const [cls, id] = String(op.k || '').split('|');
    if (!RE_CLS.test(cls || '') || !(op.t === 'r' ? RE_CONTENT : RE_DOC).test(id || '')) return;
    if (cls !== '원 전체' && !st.set.classes.includes(cls)) return;
    const box = op.t === 'r' ? st.r : st.doc;
    if (!box[op.k] && Object.keys(box).length >= 3000) return;
    const cur = box[op.k] || {};
    if ('s' in op) cur.s = (Number.isInteger(op.s) && op.s >= 0 && op.s <= 3) ? op.s : null;
    if ('m' in op) cur.m = str(op.m, 400);
    if ('h' in op && op.t === 'r') { if (op.h) cur.h = 1; else delete cur.h; }
    cur.by = str(op.by, 20); cur.at = now;
    if (cur.s == null && !cur.m && !cur.h) delete box[op.k]; else box[op.k] = cur;
  } else if (op.t === 'say') {
    // 한마디: 지표(반|번호)나 면담 질문(Q|q번호)에 서로 남기는 짧은 글
    const [a, id] = String(op.k || '').split('|');
    const okKey = (a === 'Q' && /^q\d{1,3}$/.test(id || '')) || (RE_CONTENT.test(id || '') && (a === '원 전체' || st.set.classes.includes(a)));
    if (!okKey) return;
    st.c = st.c || {};
    const list = st.c[op.k] || [];
    if (op.del) {
      const i = list.findIndex((x) => x.id === op.del && x.by === str(op.by, 20));
      if (i >= 0) list.splice(i, 1);
    } else {
      const m = str(op.m, 500).trim();
      if (!m || !/^[a-z0-9]{6,16}$/.test(op.id || '') || list.some((x) => x.id === op.id)) return;
      if (!st.c[op.k] && Object.keys(st.c).length >= 2000) return;
      list.push({ id: op.id, m, by: str(op.by, 20), at: now });
      if (list.length > 40) list.shift();
    }
    if (list.length) st.c[op.k] = list; else delete st.c[op.k];
  } else if (op.t === 'lv') {
    if (!RE_ITEM.test(op.k || '')) return;
    if (Number.isInteger(op.v) && op.v >= 1 && op.v <= 5) st.lv[op.k] = op.v; else delete st.lv[op.k];
  } else if (op.t === 'an') {
    if (!/^[1-6]$/.test(String(op.k)) && op.k !== 'parent') return;
    if (!['good', 'fix', 'ask'].includes(op.f)) return;
    st.an[op.k] = st.an[op.k] || {};
    st.an[op.k][op.f] = str(op.v, 3000);
  } else if (op.t === 'set') {
    const v = op.v || {};
    if (/^20\d\d-(0[1-9]|1[0-2])$/.test(v.month || '')) st.set.month = v.month;
    if ('date' in v) st.set.date = /^20\d\d-\d\d-\d\d$/.test(v.date || '') ? v.date : '';
    if (Array.isArray(v.classes)) {
      const cl = v.classes.map((x) => str(x, 20).trim()).filter((x) => RE_CLS.test(x));
      if (cl.length >= 1 && cl.length <= 20) st.set.classes = [...new Set(cl)];
    }
  }
}

let isSet = false;   // 암호는 한 번 정하면 없어지지 않으므로 '정했다'는 것만 기억한다
module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = null; } }
  if (!b || typeof b !== 'object') return res.status(400).json({ error: 'bad request' });

  try {
    if (b.action === 'status') return res.status(200).json({ setup: (isSet = isSet || !!(await readJson(CONFIG))) });

    // 처음 한 번만: 함께 쓸 암호 정하기
    if (b.action === 'setup') {
      if (await readJson(CONFIG)) return res.status(403).json({ error: 'already set' });
      // 처음 암호를 정할 때도 관리자 키가 있어야 한다
      if (!ADMIN_HASH) return res.status(503).json({ error: 'setup disabled' });
      if (!same(createHash('sha256').update(String(b.adminKey || '')).digest('hex'), ADMIN_HASH)) {
        await wait(700);
        return res.status(403).json({ error: 'forbidden' });
      }
      const pw = String(b.pw || '');
      if (pw.length < 6 || pw.length > 60) return res.status(400).json({ error: 'short' });
      const salt = randomBytes(16).toString('hex');
      await writeJson(CONFIG, { salt, hash: hashPw(pw, salt), at: new Date().toISOString() });
      return res.status(200).json({ ok: true });
    }

    const admin = ['putdata', 'auto', 'uplist', 'file'].includes(b.action) && b.adminKey && ADMIN_HASH
      && same(createHash('sha256').update(String(b.adminKey)).digest('hex'), ADMIN_HASH);
    // 놀이터 계정으로 들어온 사람은 공용 암호 없이 통과 (비밀번호 하나로, 2026-12-10)
    const noriUser = !admin && b.token ? await require('./nori.js').who(b.token).catch(() => null) : null;
    if (!admin && !noriUser) {                                       // 공용 암호는 그 암호로 들어올 때만 읽는다
      const c = await readJson(CONFIG);
      if (!c) return res.status(404).json({ error: 'not set up' });
      if (!same(hashPw(b.pw || '', c.salt), c.hash)) { await wait(700); return res.status(403).json({ error: 'forbidden' }); }
    }
    if (b.action === 'chpw' && noriUser && noriUser.role !== '원장') return res.status(403).json({ error: 'forbidden' });

    if (b.action === 'login') return res.status(200).json({ ok: true });

    if (b.action === 'chpw') {
      const pw = String(b.newPw || '');
      if (pw.length < 6 || pw.length > 60) return res.status(400).json({ error: 'short' });
      const salt = randomBytes(16).toString('hex');
      await writeJson(CONFIG, { salt, hash: hashPw(pw, salt), at: new Date().toISOString() });
      return res.status(200).json({ ok: true });
    }

    if (b.action === 'data') {
      const d = await readJson(DATA, true);
      if (!d) return res.status(404).json({ error: 'no data' });
      const x = b.haveTalk === undefined ? null : talkExtra();
      const more = x && x.ver !== b.haveTalk ? { talk: x } : {};
      if (b.have && b.have === d.ver) return res.status(200).json({ same: true, ...more });
      return res.status(200).json({ data: d, ...more });
    }
    if (b.action === 'putdata') {
      const d = b.data;
      if (!d || !Array.isArray(d.areas) || d.areas.length !== 6 || JSON.stringify(d).length > 900000) return res.status(400).json({ error: 'bad data' });
      await writeJson(DATA, d);
      return res.status(200).json({ ok: true, ver: d.ver });
    }

    const st = Object.assign(emptyState(), (await readJson(STATE)) || {});

    if (b.action === 'get') {
      if (b.rev != null && b.rev === st.rev) return res.status(200).json({ same: true });
      return res.status(200).json({ state: st });
    }
    if (b.action === 'patch') {
      const ops = Array.isArray(b.ops) ? b.ops.slice(0, 200) : [];
      const now = new Date().toISOString();
      for (const op of ops) applyOp(st, op, now);
      st.rev = (st.rev || 0) + 1; st.at = now;
      await writeJson(STATE, st);
      return res.status(200).json({ state: st });
    }
    // 선생님이 올린 파일과 사진
    st.up = st.up || {};
    if (b.action === 'uplist') return res.status(200).json({ up: st.up });
    if (b.action === 'upload') {
      const [cls, id] = String(b.k || '').split('|');
      if (!RE_DOC.test(id || '') || !(cls === '원 전체' || st.set.classes.includes(cls))) return res.status(400).json({ error: 'bad key' });
      const name = str(b.name, 80).replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ').trim() || '파일';
      const ext = (name.match(/\.([A-Za-z0-9]{2,5})$/) || [])[1];
      if (!ext || !UP_TYPES[ext.toLowerCase()]) return res.status(400).json({ error: 'type' });
      if (typeof b.b64 !== 'string' || b.b64.length > UP_MAX * 1.4) return res.status(400).json({ error: 'big' });
      const buf = Buffer.from(b.b64, 'base64');
      if (!buf.length || buf.length > UP_MAX) return res.status(400).json({ error: 'big' });
      const list = st.up[b.k] || [];
      if (list.length >= 20 || Object.values(st.up).reduce((n, l) => n + l.length, 0) >= 800) return res.status(400).json({ error: 'full' });
      const fid = randomBytes(8).toString('hex');
      await writeBin('eval/up/' + fid + '.' + ext.toLowerCase(), buf, UP_TYPES[ext.toLowerCase()]);
      list.push({ id: fid, ext: ext.toLowerCase(), name, by: str(b.by, 20), at: new Date().toISOString(), size: buf.length });
      st.up[b.k] = list; st.rev = (st.rev || 0) + 1;
      await writeJson(STATE, st);
      return res.status(200).json({ state: st });
    }
    if (b.action === 'file' || b.action === 'delfile') {
      if (!/^[a-f0-9]{16}$/.test(b.id || '')) return res.status(400).json({ error: 'bad id' });
      let meta = null, key = null;
      for (const k of Object.keys(st.up)) { const m = st.up[k].find((x) => x.id === b.id); if (m) { meta = m; key = k; break; } }
      if (!meta) return res.status(404).json({ error: 'no file' });
      const fname = 'eval/up/' + meta.id + '.' + meta.ext;
      if (b.action === 'file') {
        const buf = await readBin(fname);
        if (!buf) return res.status(404).json({ error: 'no file' });
        return res.status(200).json({ name: meta.name, type: UP_TYPES[meta.ext], b64: buf.toString('base64') });
      }
      await delBin(fname);
      st.up[key] = st.up[key].filter((x) => x.id !== b.id);
      if (!st.up[key].length) delete st.up[key];
      st.rev = (st.rev || 0) + 1;
      await writeJson(STATE, st);
      return res.status(200).json({ state: st });
    }
    // 원 컴퓨터가 공유폴더를 살펴본 결과 올리기
    if (b.action === 'auto') {
      const a = b.auto || {};
      if (typeof a !== 'object' || JSON.stringify(a).length > 60000) return res.status(400).json({ error: 'bad auto' });
      st.auto = { at: new Date().toISOString(), items: a.items || {}, note: str(a.note, 300) };
      st.rev = (st.rev || 0) + 1;
      await writeJson(STATE, st);
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ error: 'unknown action' });
  } catch (e) {
    return res.status(500).json({ error: 'server', detail: String((e && e.message) || e).slice(0, 200) });
  }
};
