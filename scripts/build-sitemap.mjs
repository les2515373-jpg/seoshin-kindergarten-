// sitemap.xml 을 다시 만든다.
//   node scripts/build-sitemap.mjs
//
// lastmod 는 "그 페이지 내용이 실제로 바뀐 날"이다. git 기록에서 가져오고,
// git 을 못 쓰면 파일 수정일로 대신한다.
//
// 새 공개 페이지가 생기면 아래 PAGES 에 한 줄만 더하면 된다.

import { execFileSync } from 'node:child_process';
import { statSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE = 'https://seoshin-kindergarten.vercel.app';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// loc        : 홈페이지 주소 (사이트 주소 뒤에 붙는 부분)
// watch      : 이 파일들이 바뀌면 그 페이지가 바뀐 것으로 본다
const PAGES = [
  { loc: '/',             watch: ['index.html', 'letters-data.js'], changefreq: 'weekly',  priority: '1.0' },
  { loc: '/letters.html', watch: ['letters.html', 'letters-data.js'], changefreq: 'weekly',  priority: '0.8' },
  { loc: '/play',         watch: ['play.html', 'data/archive.js'],  changefreq: 'weekly',  priority: '0.8' },
  { loc: '/guide',        watch: ['guide.html'],                    changefreq: 'monthly', priority: '0.8' },
];

// 가정통신문 낱장 페이지가 생기면 여기서 자동으로 딸려 들어온다.
const LETTER_DIR = 'letters';

const ymd = (d) => new Date(d).toISOString().slice(0, 10);

function gitDate(rel) {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%ad', '--date=short', '--', rel],
      { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    return out || null;
  } catch { return null; }
}

function lastmod(files) {
  const dates = [];
  for (const f of files) {
    const abs = join(root, f);
    if (!existsSync(abs)) continue;
    dates.push(gitDate(f) || ymd(statSync(abs).mtime));
  }
  if (!dates.length) return ymd(Date.now());
  return dates.sort().at(-1); // 가장 최근 날짜
}

const entries = PAGES.map((p) => ({ ...p, lastmod: lastmod(p.watch) }));

// 가정통신문 낱장 페이지 (site/letters/<id>.html) 가 있으면 전부 넣는다.
const letterDirAbs = join(root, LETTER_DIR);
if (existsSync(letterDirAbs)) {
  for (const name of readdirSync(letterDirAbs).filter((n) => n.endsWith('.html')).sort().reverse()) {
    const rel = `${LETTER_DIR}/${name}`;
    entries.push({
      loc: `/${LETTER_DIR}/${name.replace(/\.html$/, '')}`,
      lastmod: lastmod([rel]),
      changefreq: 'yearly',
      priority: '0.6',
    });
  }
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!--
  이 파일은 scripts/build-sitemap.mjs 가 다시 만듭니다. 직접 고치지 마세요.
  lastmod 는 그 페이지의 내용이 실제로 바뀐 날짜입니다.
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

writeFileSync(join(root, 'sitemap.xml'), xml, 'utf8');
console.log(`sitemap.xml : ${entries.length}개 주소`);
for (const e of entries) console.log(`  ${e.lastmod}  ${e.loc}`);
