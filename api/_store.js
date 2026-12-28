// 놀이터 저장소. 문서마다 파일 하나(원본)와, 종류마다 문서를 모아 둔 묶음 하나(사본)를 둔다. (2026-12-21)
// 왜 묶음인가: 무료 저장소는 한 달에 올리기·목록 보기를 2,000번 넘기면 30일 동안 통째로 막힌다.
//   화면을 열 때마다 목록을 보고 문서를 하나씩 읽는 대신, 묶음 하나만 읽는다.
// 묶음은 사본이라 지워도 된다. 없으면 다음에 읽을 때 목록을 한 번 보고 다시 만든다.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const same = (d) => d;
// 서명은 그림이 커서 묶음에는 누가 언제 서명했는지만 넣는다. 그림은 원래 문서에 있다.
const noImages = (d) => ({ ...d, signs: Object.fromEntries(Object.entries(d.signs || {}).map(([k, v]) => [k, { at: v && v.at }])) });
const BUNDLES = {
  'nori/mail/': { name: 'nori/all/mail.json', slim: same },
  'nori/gyeol/': { name: 'nori/all/gyeol.json', slim: same },
  'nori/sign/': { name: 'nori/all/sign.json', slim: noImages },
  'nori/edu/': { name: 'nori/all/edu.json', slim: same },
  'nori/report/': { name: 'nori/all/report.json', slim: same },
};
const TRIES = 8;
const JSON_TYPE = 'application/json';

// ── 저장소 바로 부르기 (미리보기: NORI_LOCAL_DIR 이 있으면 그 폴더에) ──────────
const LOCAL = process.env.NORI_LOCAL_DIR;
const localName = (n) => path.join(LOCAL, n.replace(/\//g, '_'));
const sdk = () => require('@vercel/blob');

// cached: 저장소 앞의 사본에서 읽는다. 사본에 있으면 읽기 한도(한 달 10,000번)를 안 쓰지만, 고친 것이 길면 60초 늦게 보인다.
//   안 바뀌는 파일(사진 묶음, 한글 파일)이나 조금 늦어도 되는 알림에만 쓴다. 계정·결재·서명과 고치려고 읽는 것에는 쓰지 말 것. (2026-12-28)
async function readRaw(name, { cached } = {}) {   // 없으면 null, 못 읽으면 예외
  if (LOCAL) {
    const f = localName(name); if (!fs.existsSync(f)) return null;
    const buf = fs.readFileSync(f); return { buf, tag: createHash('sha1').update(buf).digest('hex') };
  }
  // 압축해서 받으면 꼬리표가 W/"…" 로 바뀌어 ifMatch 저장이 늘 거절된다(큰 파일만). 압축하지 말라고 한다. (2026-12-21)
  const r = await sdk().get(name, { access: 'private', useCache: !!cached, headers: { 'accept-encoding': 'identity' } });
  if (r === null || r === undefined) return null;
  if (r.statusCode !== 200 || !r.stream) throw new Error('storage ' + r.statusCode);
  return { buf: Buffer.from(await new Response(r.stream).arrayBuffer()), tag: r.blob && String(r.blob.etag || '').replace(/^W\//, '') };
}
// only: { ifMatch } 읽은 뒤 안 바뀌었을 때만 / { create: true } 아직 없을 때만 / 없으면 그냥 덮어쓰기
async function writeRaw(name, body, contentType, only = {}) {
  if (LOCAL) {
    fs.mkdirSync(LOCAL, { recursive: true });
    if (only.create && fs.existsSync(localName(name))) throw new Error('already exists');
    if (only.ifMatch) { const now = await readRaw(name); if (!now || now.tag !== only.ifMatch) throw new Error('changed'); }
    fs.writeFileSync(localName(name), body); return;
  }
  const opt = { access: 'private', addRandomSuffix: false, contentType, allowOverwrite: !only.create };
  if (only.ifMatch) opt.ifMatch = only.ifMatch;
  await sdk().put(name, body, opt);
}
async function delRaw(name) {
  if (LOCAL) { const f = localName(name); if (fs.existsSync(f)) fs.unlinkSync(f); return; }
  await sdk().del(name);
}
async function listNames(prefix) {       // 한도를 쓰는 일이라 묶음을 만들 때와 백업에서만 부른다
  if (LOCAL) {
    if (!fs.existsSync(LOCAL)) return [];
    const p = prefix.replace(/\//g, '_');
    return fs.readdirSync(LOCAL).filter((f) => f.startsWith(p)).map((f) => prefix + f.slice(p.length));
  }
  const out = []; let cursor;
  do { const r = await sdk().list({ prefix, cursor, limit: 1000 }); out.push(...r.blobs.map((x) => x.pathname)); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  return out;
}

// ── 묶음 ─────────────────────────────────────────────────
const bundleOf = (name) => { const p = Object.keys(BUNDLES).find((x) => name.startsWith(x)); return p ? { prefix: p, ...BUNDLES[p] } : null; };
const keyOf = (b, name) => name.slice(b.prefix.length).replace(/\.json$/, '');

async function readBundle(b, opt) {
  const r = await readRaw(b.name, opt); if (!r) return null;
  try { const j = JSON.parse(r.buf.toString('utf8')); return j && j.items ? { items: j.items, tag: r.tag } : { items: null, tag: r.tag }; } catch { return { items: null, tag: r.tag }; }
}
// 원본을 모두 읽어 만든다. 하나라도 못 읽으면 예외(모자란 묶음을 남기지 않으려고).
async function scan(b) {
  const names = (await listNames(b.prefix)).filter((n) => n.endsWith('.json'));
  const items = {};
  for (let i = 0; i < names.length; i += 20) {
    await Promise.all(names.slice(i, i + 20).map(async (n) => {
      const r = await readRaw(n); if (!r) return;             // 그 사이 지워짐
      let d; try { d = JSON.parse(r.buf.toString('utf8')); } catch { return; }   // 깨진 파일은 건너뜀
      if (d) items[keyOf(b, n)] = b.slim(d);
    }));
  }
  return items;
}
const listOf = (items) => Object.keys(items).sort().map((k) => items[k]);
async function putBundle(b, items, only) {
  try { await writeRaw(b.name, JSON.stringify({ items }), JSON_TYPE, only); return true; } catch { return false; }
}
// 문서 하나가 바뀐 것을 묶음에 옮긴다. 늘 원본을 다시 읽어 넣으므로 순서가 엇갈려도 마지막 것이 남는다.
async function sync(b, name) {
  try {
    for (let i = 0; i < TRIES; i++) {
      if (i) await new Promise((r) => setTimeout(r, 30 * i + Math.random() * 90 * i));
      const old = await readBundle(b);
      if (old && !old.items) break;                            // 깨진 묶음: 지우고 다시 만들게
      if (!old) { if (await putBundle(b, await scan(b), { create: true })) return; continue; }
      const r = await readRaw(name);
      if (r) old.items[keyOf(b, name)] = b.slim(JSON.parse(r.buf.toString('utf8'))); else delete old.items[keyOf(b, name)];
      if (await putBundle(b, old.items, { ifMatch: old.tag })) return;
    }
  } catch { /* 아래에서 묶음을 지워, 다음에 읽을 때 다시 만들게 한다 */ }
  await delRaw(b.name);
}

// ── 밖에서 쓰는 것 ─────────────────────────────────────────
async function readJson(name, opt) { const r = await readRaw(name, opt); return r ? JSON.parse(r.buf.toString('utf8')) : null; }
async function writeJson(name, obj) {
  await writeRaw(name, JSON.stringify(obj), JSON_TYPE);
  const b = bundleOf(name); if (b) await sync(b, name);
}
// 여러 사람이 함께 쓰는 파일 하나를 고친다. 그 사이 다른 사람이 바꿨으면 다시 읽어서 fn 을 한 번 더 부른다.
// fn(지금 내용 또는 null) 은 { data, out } 을 돌려준다. data 가 없으면 저장하지 않는다. 같은 일을 두 번 해도 괜찮게 만들 것.
async function updateJson(name, fn) {
  let last;
  for (let i = 0; i < TRIES; i++) {
    if (i) await new Promise((r) => setTimeout(r, 30 * i + Math.random() * 90 * i));
    const r = await readRaw(name);
    const { data, out } = fn(r ? JSON.parse(r.buf.toString('utf8')) : null);
    if (!data) return out;
    try { await writeRaw(name, JSON.stringify(data), JSON_TYPE, r ? { ifMatch: r.tag } : { create: true }); } catch (e) { last = e; continue; }
    const b = bundleOf(name); if (b) await sync(b, name);
    return out;
  }
  console.error('updateJson', name, last && last.name, last && last.message);
  throw last;
}
async function delJson(name) {
  await delRaw(name);
  const b = bundleOf(name); if (b) await sync(b, name);
}
async function readAll(prefix, { cached } = {}) {
  const b = { prefix, ...BUNDLES[prefix] };
  if (cached) { const c = await readBundle(b, { cached }).catch(() => null); if (c && c.items) return listOf(c.items); }   // 사본에 없으면 아래로
  const got = await readBundle(b);
  let items = got && got.items;
  if (!items) {
    if (got) await delRaw(b.name);
    items = await scan(b);
    await putBundle(b, items, { create: true });               // 그 사이 다른 쪽이 만들었으면 그것을 둔다
  }
  return listOf(items);
}
async function resetBundles() { for (const b of Object.values(BUNDLES)) await delRaw(b.name); }
// 한글 파일은 올릴 때마다 새 이름이라 안 바뀐다
const readBin = async (name) => { const r = await readRaw(name, { cached: true }).catch(() => null); return r ? r.buf : null; };
const writeBin = (name, buf) => writeRaw(name, buf, 'application/octet-stream');

module.exports = { readJson, writeJson, updateJson, delJson, listNames, readAll, resetBundles, readBin, writeBin };
