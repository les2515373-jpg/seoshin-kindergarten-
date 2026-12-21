// 2면 부모교육자료: 고른 1면의 색·글꼴을 빌려 그린다.
//   LM2.doc(data, layout, pal, headHTML) -> 794×1123 #sheet 가 든 HTML 문서 글
//   layout: 'note' (글 + 카드) | 'cards' (큰 제목 + 카드 6장)
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rich = (s, hl) => esc(s).replace(/\*\*(.+?)\*\*/g, `<span style="background:linear-gradient(transparent 55%, ${hl} 55%);font-weight:700">$1</span>`).replace(/\n/g, '<br>');
  const icon = (name, color, size) => {
    const p = (window.LM_ICONS || {})[name]; if (!p) return '';
    return `<svg viewBox="0 0 40 40" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  };
  // 밝은 바탕인지(글자색 고르기)
  function light(c) {
    const m = String(c).match(/\d+(\.\d+)?/g); if (!m) return true;
    const [r, g, b] = m.map(Number); return (r * 299 + g * 587 + b * 114) / 1000 > 150;
  }
  function soft(c, a) {   // rgb(...) -> rgba(..., a)
    const m = String(c).match(/\d+(\.\d+)?/g); if (!m) return c;
    return `rgba(${m[0]},${m[1]},${m[2]},${a})`;
  }

  const lm = (k) => (k ? ` data-lm="${esc(k)}"` : '');   // 손으로 옮기는 칸 이름표
  function doc(D, layout, P, headHTML) {
    D = D || {};
    const bg = P.bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(P.bg) ? P.bg : '#FFFDF7';
    const ink = P.ink || '#222', main = P.main || ink, acc = P.accent || main, sub = P.sub || acc;
    const hl = P.hl || soft(acc, 0.28);
    const head = P.head || 'inherit', font = P.font || 'Pretendard, sans-serif';
    const tips = (D.tips || []).filter((t) => t.title || t.text || t.icon);
    const says = (D.says || []).filter((t) => t.text);
    const css = `
      #sheet{width:794px;height:1123px;box-sizing:border-box;background:${bg};color:${ink};font-family:${font};display:flex;flex-direction:column;overflow:hidden;word-break:keep-all;overflow-wrap:break-word;padding:40px 46px 0}
      .top{display:flex;justify-content:space-between;align-items:center;font-family:${head};color:${main};font-size:18px}
      .topic{margin-top:22px;display:inline-block;align-self:flex-start;background:${main};color:${light(main) ? ink : '#fff'};border-radius:999px;padding:6px 18px;font-family:${head};font-size:18px}
      h1{margin:14px 0 0;font-family:${head};color:${main};font-size:40px;line-height:1.25;font-weight:700}
      .box{background:#fff;border-radius:20px;padding:18px 22px;margin-top:22px;font-size:14px;line-height:1.75;border:2px solid ${soft(acc, .25)}}
      .h2{font-family:${head};color:${acc};font-size:22px;margin:24px 0 10px}
      .box .h2{margin:0 0 6px}
      .tips{display:grid;gap:14px}
      .tip{background:#fff;border-radius:20px;padding:16px 18px;border:2px solid ${soft(acc, .25)};display:flex;gap:14px;align-items:flex-start}
      .num{flex:0 0 40px;height:40px;border-radius:50%;background:${acc};color:${light(acc) ? ink : '#fff'};display:flex;align-items:center;justify-content:center;font-family:${head};font-size:20px}
      .tip b{display:block;font-family:${head};font-weight:400;color:${main};font-size:19px;margin-bottom:4px}
      .tip p{margin:0;font-size:14px;line-height:1.65}
      .says{display:flex;flex-direction:column;gap:10px}
      .say{background:${soft(main, .1)};border-radius:16px;padding:12px 18px;font-family:${head};font-size:19px;color:${main}}
      .ref{margin-top:18px;font-size:11.5px;color:${soft(ink.startsWith('rgb') ? ink : 'rgb(60,60,60)', .7)}}
      .foot{margin:auto -46px 0;background:${main};color:${light(main) ? ink : '#fff'};padding:12px 46px;display:flex;justify-content:space-between;font-size:12px;font-weight:600}
      .foot span:first-child{font-family:${head};font-weight:400;font-size:16px}
      /* 카드 6장 */
      .cards .tips{grid-template-columns:repeat(3,1fr)}
      .cards .tip{flex-direction:column;align-items:center;text-align:center;padding:18px 14px}
      .cards .ic{width:72px;height:72px;border-radius:50%;background:${soft(acc, .12)};display:flex;align-items:center;justify-content:center}
      .cards h1{font-size:48px}
      .note .tips{grid-template-columns:1fr}
    `;
    const tipHTML = tips.map((t, i) => layout === 'cards'
      ? `<div class="tip"${lm(t.k)}><div class="ic">${icon(t.icon, acc, 44) || `<span class="num">${i + 1}</span>`}</div><b>${esc(t.title)}</b><p>${rich(t.text, hl)}</p></div>`
      : `<div class="tip"${lm(t.k)}>${t.icon ? `<div style="flex:0 0 48px">${icon(t.icon, acc, 44)}</div>` : `<span class="num">${i + 1}</span>`}<div><b>${esc(t.title)}</b><p>${rich(t.text, hl)}</p></div></div>`).join('');
    const body = `
      <div class="top"><span>${esc(D.top)}</span><span>${icon('반짝', sub, 22)}${icon('하트', acc, 22)}</span></div>
      ${D.topic ? `<span class="topic" data-lm="topic" data-lmr="t">${esc(D.topic)}</span>` : ''}
      ${D.key ? `<h1 data-lm="key">${rich(D.key, hl)}</h1>` : ''}
      ${D.why ? `<div class="box" data-lm="why">${D.whyTitle ? `<div class="h2">${esc(D.whyTitle)}</div>` : ''}${rich(D.why, hl)}</div>` : ''}
      ${tips.length ? `${D.tipsTitle ? `<div class="h2" data-lm="tipsTitle">${esc(D.tipsTitle)}</div>` : ''}<div class="tips">${tipHTML}</div>` : ''}
      ${says.length ? `${D.saysTitle ? `<div class="h2" data-lm="saysTitle">${esc(D.saysTitle)}</div>` : ''}<div class="says">${says.map((s) => `<div class="say"${lm(s.k)}>“${esc(s.text)}”</div>`).join('')}</div>` : ''}
      ${D.ref ? `<div class="ref" data-lm="ref">${esc(D.ref)}</div>` : ''}
      <div class="foot"><span>전주시립 서신어린이집</span><span>부모님은 양육의 동반자예요 · 063-251-5373</span></div>`;
    return `<!doctype html><html lang="ko"><head><meta charset="utf-8">${headHTML || ''}<style>body{margin:0}${css}</style></head><body><div id="sheet" class="${layout === 'cards' ? 'cards' : 'note'}">${body}</div></body></html>`;
  }

  function check(d) {
    const sh = d.getElementById('sheet'); if (!sh) return { over: false, els: [] };
    const r = sh.getBoundingClientRect(), foot = sh.querySelector('.foot');
    const over = sh.scrollHeight > sh.clientHeight + 1;
    const limit = r.bottom - (foot ? foot.offsetHeight : 0);
    const els = over ? [...sh.children].filter((el) => el !== foot && el.getBoundingClientRect().bottom > limit) : [];
    return { over, els };
  }
  window.LM2 = { doc, check };
})();
