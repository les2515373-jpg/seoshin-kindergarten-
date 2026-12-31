// 배포할 파일만 골라 dist/ 에 담는다.
//   node scripts/build-site.mjs
//
// 왜 이렇게 하나
//   Vercel 은 따로 정해 주지 않으면 저장소에 있는 파일을 거의 그대로 내보낸다.
//   그러면 홈페이지에 쓰지 않는 파일(작업용 스크립트, 내부 기록 등)까지 주소만 알면 열린다.
//   그래서 "내보낼 것"을 여기에 손으로 적어 두고, 목록에 없는 것은 아예 복사하지 않는다.
//   새 페이지를 공개하려면 아래 PUBLIC 목록에 한 줄 더하면 된다. 적지 않으면 나가지 않는다.
//
// 지키는 원칙
//   1. 목록에 없는 파일은 dist 에 들어가지 않는다 (몰라서 새는 일이 없게).
//   2. 목록에 적었는데 파일이 없으면 빌드를 실패시킨다 (조용히 빠진 채 배포되지 않게).
//   3. api/ 는 여기서 다루지 않는다. Vercel 이 저장소의 api 폴더를 따로 읽어
//      서버 함수로 만든다. 소스가 그대로 공개되지 않는다.

import { readdirSync, statSync, mkdirSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'dist');

// ── 내보낼 것 ────────────────────────────────────────────────────────────
// 파일 하나하나, 또는 폴더 통째로. 폴더는 안쪽까지 전부 들어간다.
const PUBLIC = [
  // 홈페이지
  'index.html',
  'play.html',
  'guide.html',
  'letters.html',
  'letters-data.js',
  'letters.css',
  'letters.js',
  'letters-make.html',
  'letters-make/designs.js',
  'letters-make/engine.js',
  'letters-make/side2.js',
  'letters-make/icons.js',
  'letters-make/hand.js',
  'letters-make/app.js',
  { dir: 'letters-make/d' },

  // 암호로 막아 둔 페이지 (주소는 열리지만 내용은 서버가 막는다)
  'eval.html',
  'teacher-talk.html',
  'teacher-talk-view.html',
  'teacher-talk-q.js',
  'teacher-talk-sw.js',

  // 서신 놀이터: 선생님 도구 첫 화면 (검색에는 안 나오게 noindex)
  'nori.html',
  'gyeol.html',
  'sign.html',
  'staff.html',
  'report.html',
  'stock.html',
  'stock-out.js',
  'stock-xlsx.js', 'stock-toy.js',
  'nori-kit.css',
  'nori-kit.js',
  'nori-back.js',
  'nori-menu.js',
  'nori-holiday.js',
  'check.html',
  'check-items.js',
  'today.html',
  'rest.html',
  'nori-plan.js',
  'nori-plan.css',
  'nori-skin.js',
  'nori-skin.css',

  // 원내용 도구 모음
  { dir: 'tools' },

  // 놀이 아카이브 자료
  'data/archive.js',

  // 사진
  { dir: 'images' },

  // 검색엔진용
  'robots.txt',
  'sitemap.xml',
  'favicon.svg',
  'nori-icon.svg',
  'nori-icon-180.png',
  'nori-icon-192.png',
  'nori-icon-512.png',
  'nori.webmanifest',

  // 놀이 전문성 페이지 (2026-12-07 원장님 승인)
  'play-philosophy.html',
  'play-replay.html',
  'play-forest.html',
];

// 목록에 없어서 일부러 빼는 것 (사람이 읽으라고 적어 둠)
const WHY_LEFT_OUT = [
  'api/          서버 함수. Vercel 이 따로 처리한다. 소스는 공개되지 않는다',
  'scripts/      배포할 때만 쓰는 작업용 프로그램',
  'data/page-dates.json   사이트맵 날짜 메모. 홈페이지가 쓰지 않는다',
  'package.json, vercel.json, node_modules/   설정과 라이브러리',
  '목록에 없는 그 밖의 모든 파일',
];

// ── 복사 ────────────────────────────────────────────────────────────────
let files = 0;
function copyFile(rel) {
  const from = join(root, rel);
  if (!existsSync(from)) throw new Error(`내보낼 파일이 없습니다: ${rel}`);
  const to = join(OUT, rel);
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  files++;
}
function copyDir(rel) {
  const from = join(root, rel);
  if (!existsSync(from)) throw new Error(`내보낼 폴더가 없습니다: ${rel}`);
  for (const name of readdirSync(from)) {
    const child = `${rel}/${name}`;
    if (statSync(join(root, child)).isDirectory()) copyDir(child);
    else copyFile(child);
  }
}

console.log('dist 폴더를 새로 만듭니다.');
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

for (const item of PUBLIC) {
  if (typeof item === 'string') copyFile(item);
  else copyDir(item.dir);
}

console.log(`내보낸 파일 ${files}개.`);
console.log('일부러 뺀 것:');
for (const s of WHY_LEFT_OUT) console.log('  - ' + s);

// 혹시라도 새어 나간 것이 없는지 마지막으로 한 번 더 본다.
const FORBIDDEN = [/^api\//, /^scripts\//, /^node_modules\//, /^\.git/, /package\.json$/, /vercel\.json$/, /page-dates\.json$/];
const seen = [];
(function walk(dir, rel) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const r = rel ? `${rel}/${name}` : name;
    if (statSync(p).isDirectory()) walk(p, r);
    else seen.push(r);
  }
})(OUT, '');
const leaked = seen.filter((r) => FORBIDDEN.some((re) => re.test(r)));
if (leaked.length) {
  console.error('들어가면 안 되는 파일이 들어갔습니다:', leaked);
  process.exit(1);
}
console.log(`확인 완료. dist 안에 모두 ${seen.length}개 파일이 있습니다.`);
