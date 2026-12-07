// sitemap.xml 을 다시 만든다.
//   node scripts/build-sitemap.mjs            실제로 다시 씀
//   node scripts/build-sitemap.mjs --check    바뀌는지만 알려주고 쓰지 않음 (종료코드 1 = 달라짐)
//
// 지키는 원칙
//   1. lastmod 는 "그 페이지 자료가 실제로 바뀐 날"을 자료 자체에서 읽는다.
//      (letters-data.js 의 최신 호 날짜, archive.js 의 updated 값)
//      → git 기록이 없는 곳(Vercel 빌드)에서도 똑같은 값이 나온다.
//   2. 날짜를 알아낼 수 없으면 "지금 날짜"로 덮지 않고 기존 sitemap.xml 값을 그대로 쓴다.
//      바뀌지 않은 페이지의 날짜가 멋대로 갱신되지 않는다.
//   3. noindex 가 걸린 페이지는 자동으로 뺀다. 비공개 페이지와 api/ 는 애초에 목록에 없다.
//   4. 무슨 일이 생겨도 예외를 밖으로 던지지 않는다. 실패하면 기존 sitemap.xml 을 그대로 두고
//      종료코드 0 으로 끝난다. 빌드가 이것 때문에 깨지지 않는다.

import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://seoshin-kindergarten.vercel.app';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITEMAP = join(root, 'sitemap.xml');
const CHECK = process.argv.includes('--check');

const log = (s) => console.log(s);
const read = (rel) => { try { return readFileSync(join(root, rel), 'utf8'); } catch { return null; } };
const ymd = (d) => new Date(d).toISOString().slice(0, 10);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

// ── 자료에서 날짜를 읽는 방법들 ───────────────────────────────────────────

// letters-data.js 의 맨 위 호: date: '2026.11.30 ~ 12.05'  →  그 주 마지막 날
function newestLetterDate() {
  const t = read('letters-data.js');
  if (!t) return null;
  const m = t.match(/date:\s*'(\d{4})\.(\d{2})\.(\d{2})\s*~\s*(?:(\d{4})\.)?(\d{2})\.(\d{2})'/);
  if (!m) return null;
  const year = m[4] || (m[5] < m[2] ? String(+m[1] + 1) : m[1]); // 12.28 ~ 01.02 처럼 해를 넘길 때
  return `${year}-${m[5]}-${m[6]}`;
}

// archive.js 의 updated: "2026-12-03"
function archiveUpdated() {
  const t = read('data/archive.js');
  const m = t && t.match(/updated:\s*"(\d{4}-\d{2}-\d{2})"/);
  return m ? m[1] : null;
}

// 손으로 적어 둔 날짜 (data/page-dates.json). 자료에서 날짜를 못 읽는 페이지에 쓴다.
// git 기록은 쓰지 않는다. Vercel 빌드에는 기록이 없어서 같은 자료인데 환경마다
// 다른 날짜가 나오고, 배포할 때마다 값이 요동치기 때문이다.
let manual = null;
function manualDate(loc) {
  if (manual === null) {
    try { manual = JSON.parse(read('data/page-dates.json') || '{}'); } catch { manual = {}; }
  }
  return isDate(manual[loc]) ? manual[loc] : null;
}

// 정말 아무것도 없는 새 페이지일 때만 쓴다.
function mtimeDate(rel) {
  try { return ymd(statSync(join(root, rel)).mtime); } catch { return null; }
}

// ── 공개 페이지 목록 ─────────────────────────────────────────────────────
// file  : noindex 검사에 쓸 실제 파일
// date  : 자료에서 날짜를 읽는 함수 (null 을 돌려주면 기존 값을 유지한다)
const PAGES = [
  { loc: '/',             file: 'index.html',   date: newestLetterDate, changefreq: 'weekly',  priority: '1.0' },
  { loc: '/letters.html', file: 'letters.html', date: newestLetterDate, changefreq: 'weekly',  priority: '0.8' },
  { loc: '/play',         file: 'play.html',    date: archiveUpdated,   changefreq: 'weekly',  priority: '0.8' },
  { loc: '/guide',        file: 'guide.html',   date: () => manualDate('/guide'), changefreq: 'monthly', priority: '0.8' },
  // 놀이 전문성 페이지 (2026-12-07 원장님 승인)
  { loc: '/play-philosophy.html', file: 'play-philosophy.html', date: () => manualDate('/play-philosophy.html'), changefreq: 'monthly', priority: '0.8' },
  { loc: '/play-replay.html',     file: 'play-replay.html',     date: () => manualDate('/play-replay.html'),     changefreq: 'monthly', priority: '0.7' },
  { loc: '/play-forest.html',     file: 'play-forest.html',     date: () => manualDate('/play-forest.html'),     changefreq: 'monthly', priority: '0.7' },
];

const LETTER_DIR = 'letters'; // 통신문 낱장 페이지가 생기면 여기서 자동으로 들어온다

function main() {
  // 기존 sitemap 의 날짜를 기억해 둔다 (알아낼 수 없는 페이지는 이 값을 유지)
  const before = {};
  const old = existsSync(SITEMAP) ? readFileSync(SITEMAP, 'utf8') : '';
  for (const m of old.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)) {
    before[m[1].replace(SITE, '')] = m[2];
  }

  const entries = [];
  const skipped = [];
  const warned = [];

  const add = (p) => {
    const html = read(p.file);
    if (html === null) {
      // 고정 공개 페이지의 파일이 안 보이면 빌드가 덜 된 것일 가능성이 크다.
      // 사이트맵에서 조용히 빼버리면 날짜 기억까지 잃으므로, 기존 줄을 그대로 살려 둔다.
      if (!p.discovered && isDate(before[p.loc])) {
        entries.push({ ...p, lastmod: before[p.loc], kept: true });
        warned.push(`${p.loc} (파일이 안 보여 기존 줄 유지)`);
      } else {
        skipped.push(`${p.loc} (파일 없음)`);
      }
      return;
    }
    if (/name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) {
      skipped.push(`${p.loc} (noindex)`); return;
    }
    // 날짜를 고르는 순서: ① 자료에서 읽은 날 ② 기존 sitemap 값(멋대로 갱신 금지)
    //                    ③ 파일 수정일 ④ 오늘 — ③④ 는 처음 보는 페이지일 때만 쓰인다.
    let d = null;
    try { d = p.date(); } catch { d = null; }
    if (!isDate(d)) d = before[p.loc];
    if (!isDate(d)) d = mtimeDate(p.file) || ymd(Date.now());
    entries.push({ ...p, lastmod: d, kept: d === before[p.loc] });
  };

  PAGES.forEach(add);

  const dirAbs = join(root, LETTER_DIR);
  if (existsSync(dirAbs)) {
    for (const name of readdirSync(dirAbs).filter((n) => n.endsWith('.html')).sort().reverse()) {
      const loc = `/${LETTER_DIR}/${name.replace(/\.html$/, '')}`;
      add({
        loc,
        file: `${LETTER_DIR}/${name}`,
        // 통신문 낱장은 한 번 만들면 내용이 바뀌지 않는다.
        // page-dates.json 에 적어 두면 그 날짜를, 없으면 기존 sitemap 값을 쓴다.
        date: () => manualDate(loc),
        changefreq: 'yearly', priority: '0.6', discovered: true,
      });
    }
  }

  if (!entries.length) { log('주소를 하나도 못 만들어 sitemap.xml 을 건드리지 않았습니다.'); return 0; }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!--
  이 파일은 scripts/build-sitemap.mjs 가 다시 만듭니다. 직접 고치지 마세요.
  lastmod 는 그 페이지의 자료가 실제로 바뀐 날짜입니다.
-->
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map((e) => `  <url>
    <loc>${SITE}${e.loc}</loc>
    <lastmod>${e.lastmod}</lastmod>
    <changefreq>${e.changefreq}</changefreq>
    <priority>${e.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;

  const changed = xml !== old;
  for (const e of entries) log(`  ${e.lastmod}  ${e.loc}${e.kept ? '  (그대로)' : ''}`);
  for (const s of skipped) log(`  제외       ${s}`);
  for (const s of warned)  log(`  주의       ${s}`);

  if (CHECK) { log(changed ? '달라집니다.' : '바뀔 것이 없습니다.'); return changed ? 1 : 0; }
  if (!changed) { log('바뀔 것이 없어 그대로 둡니다.'); return 0; }
  writeFileSync(SITEMAP, xml, 'utf8');
  log(`sitemap.xml 을 다시 썼습니다 (주소 ${entries.length}개).`);
  return 0;
}

let code = 0;
try { code = main(); }
catch (e) { log(`만들지 못했습니다. 기존 sitemap.xml 을 그대로 둡니다: ${e.message}`); code = 0; }
process.exit(CHECK ? code : 0);
