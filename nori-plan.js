/* 월별 일정표 (첫 화면, 2026-12-26). 자료는 api/_plan.js 가 주고, 되풀이 일정의 날짜는 여기서 편다.
   넓은 화면은 달력 칸, 휴대폰은 날짜별 목록. 토·일은 일정이 있을 때만 칸이 생긴다. */
(function () {
  const TK = 'nori.token', VIEW = 'nori.plan.view', WORK = 'nori.plan.work';
  const CLS = ['전체', '시냇물반', '샘물반', '강물반', '바다반', '하늘반'];
  const KINDS = ['행사', '반 활동', '훈련·점검', '회의·교육'];
  const KC = { '업무': 'k5', '행사': 'k1', '반 활동': 'k2', '훈련·점검': 'k3', '회의·교육': 'k4' };
  const DOW = '일월화수목금토';
  // 쉬는 날: 해마다 한 번 더한다. 2027 음력 명절은 음력 달력으로 맞춰 봄
  const HOLIDAY = window.NORI_HOLIDAY || {};   // nori-holiday.js

  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const p2 = (n) => String(n).padStart(2, '0');
  const D = (d) => new Date(d + 'T00:00:00Z');
  const iso = (t) => t.toISOString().slice(0, 10);
  const add = (d, n) => iso(new Date(D(d).getTime() + n * 864e5));
  const dow = (d) => D(d).getUTCDay();
  const last = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
  const nth = (d) => Math.ceil(Number(d.slice(8)) / 7);
  const isLast = (d) => Number(d.slice(8)) + 7 > last(d.slice(0, 7));
  const md = (d) => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;
  const mdw = (d) => `${md(d)}(${DOW[dow(d)]})`;
  const today = (() => { const n = new Date(); return `${n.getFullYear()}-${p2(n.getMonth() + 1)}-${p2(n.getDate())}`; })();
  const monday = (d) => add(d, -((dow(d) + 6) % 7));
  const moveMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number); return iso(new Date(Date.UTC(y, m - 1 + n, 1))).slice(0, 7); };
  const schoolEnd = (d) => { const y = Number(d.slice(0, 4)) + (Number(d.slice(5, 7)) > 2 ? 1 : 0); return `${y}-02-${p2(last(y + '-02'))}`; };

  function hit(x, d) {   // 이 일정이 그날 있나
    if (!x.rep) return d >= x.date && d <= (x.end || x.date);
    if (d < x.date || d > x.until || dow(d) !== dow(x.date) || (x.skip || []).includes(d) || HOLIDAY[d]) return false;   // 되풀이는 쉬는 날을 건너뛴다
    if (x.rep === 'week') return true;
    if (x.rep === 'last') return isLast(d);
    if (x.rep === 'two') return nth(d) <= 4 && nth(d) % 2 === nth(x.date) % 2;
    if (nth(d) !== nth(x.date)) return false;
    return x.rep !== 'nth2' || (Number(d.slice(5, 7)) - Number(x.date.slice(5, 7))) % 2 === 0;
  }
  function repText(rep, d) {
    const w = DOW[dow(d)] + '요일', n = nth(d);
    return { '': '한 번만', week: `매주 ${w}`, two: `매달 ${n % 2 ? '1·3' : '2·4'}번째 ${w}`, nth: `매달 ${n}번째 ${w}`, nth2: `두 달에 한 번, ${n}번째 ${w}`, last: `매달 마지막 ${w}` }[rep];
  }
  const repsFor = (d) => ['', 'week', ...(nth(d) <= 4 ? ['two', 'nth', 'nth2'] : []), ...(isLast(d) ? ['last'] : [])];

  let onCal = null, box, data = null, cal = null, ym = today.slice(0, 7), wk = monday(today), dlg, note = '';
  const narrow = matchMedia('(max-width: 619px)');
  let work = localStorage.getItem(WORK) || 'all';   // 업무: all 모두 / my 내 것만 / no 숨기기
  let view = localStorage.getItem(VIEW) || (narrow.matches ? 'week' : 'month');

  const call = (action, body) => fetch('/api/nori', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, token: localStorage.getItem(TK), all: !!(data && data.all), ...body }) })
    .then(async (r) => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || '저장하지 못했어요. 다시 해 주세요.'); return j; });

  // 업무와 서류 마감: 정해진 업무 달력에서. 주말이나 쉬는 날이면 그 앞 평일 칸에 보인다. 다 한 일은 ✓ 로 남는다
  const STEP = { '월': 1, '두달': 2, '분기': 3, '반기': 6, '년': 12 };
  function dues(months) {
    const out = [];
    if (work !== 'no') for (const it of (cal && cal.items) || []) for (const m of months) {
      if (!STEP[it.every] || (Number(m.slice(5)) - (it.month || 1) + 12) % STEP[it.every]) continue;
      if (work === 'my' && ((it.to || []).length ? !it.to.includes(cal.me) : it.duty)) continue;
      const due = `${m}-${p2(Math.min(it.day, last(m)))}`;
      if (it.since && due < it.since) continue;
      const done = (it.done || []).includes(due);
      let day = due; while ([0, 6].includes(dow(day)) || HOLIDAY[day]) day = add(day, -1);
      out.push({ src: 'due', kind: '업무', id: it.id, due, done, date: day, title: `${done ? '✓ ' : ''}${it.title}${day === due ? '' : ` (${Number(due.slice(8))}일까지)`}`, name: it.title, cls: [], where: it.where, duty: it.duty, to: it.to || [], quiet: it.quiet });
    }
    return out;
  }
  const same = (a) => String(a).replace(/\s/g, '');
  function onDay(d, due) {
    const mine = data.items.filter((x) => hit(x, d));
    const ev = data.events.filter((e) => d >= e.date && d <= (e.end || e.date) && !mine.some((x) => same(x.title) === same(e.title)))
      .map((e) => ({ ...e, src: 'event', kind: '행사', cls: [] }));
    const all = [...mine, ...ev].sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || (a.time || '').localeCompare(b.time || ''));
    return [...all, ...due.filter((x) => x.date === d)];
  }
  // 쉬는 선생님(승인된 휴가)은 하루에 한 줄로 모아 맨 아래에
  function offOn(d) {
    const l = [0, 6].includes(dow(d)) || HOLIDAY[d] ? [] : (data.off || []).filter((x) => d >= x.from && d <= x.to);
    return l.length ? [{ src: 'off', kind: '쉬는 선생님', cls: [], title: '쉼 ' + l.map((x) => x.name + (x.tag ? `(${x.tag})` : '')).join(', ') }] : [];
  }
  const who = (x) => (!x.cls || !x.cls.length || x.cls[0] === '전체' ? '' : x.cls.length === 1 ? x.cls[0] : x.cls.map((c) => c.replace('반', '')).join('·') + '반');

  let shown = [];
  function chip(x, d) {
    shown.push([x, d]);
    const w = who(x);
    return `<button type="button" class="ev ${x.src === 'off' ? 'k0' : KC[x.kind] || 'k2'}${x.done ? ' fin' : x.src === 'due' && !x.quiet && x.due < today ? ' late' : ''}" data-ev="${shown.length - 1}">${esc(x.title)}${w || x.time ? `<i>${esc([w, x.time].filter(Boolean).join(' '))}</i>` : ''}</button>`;
  }
  function draw() {
    if (!data) return;
    shown = [];
    const month = view === 'month';
    const from = month ? ym + '-01' : wk, to = month ? `${ym}-${p2(last(ym))}` : add(wk, 6);
    const due = dues([...new Set([from.slice(0, 7), to.slice(0, 7), moveMonth(to.slice(0, 7), 1)])]);
    const days = []; for (let d = from; d <= to; d = add(d, 1)) days.push({ d, list: [...onDay(d, due), ...offOn(d)], hol: HOLIDAY[d] || '' });
    const weekend = days.some((x) => [0, 6].includes(dow(x.d)) && x.list.some((e) => e.rep || !e.end));
    const cols = weekend ? 7 : 5;
    const at = (d) => (dow(d) + 6) % 7;
    const name = month ? `${Number(ym.slice(0, 4))}년 ${Number(ym.slice(5))}월` : `${md(from)} ~ ${md(add(from, cols - 1))}`;
    let body;
    if (narrow.matches) {
      const rows = days.filter((x) => (at(x.d) < cols && (!month || x.d === today)) || (at(x.d) < cols && (x.list.length || x.hol)));
      body = `<ul class="pl-list">${rows.map((x) => `<li class="${x.d === today ? 'now' : x.d < today ? 'past' : ''}${x.hol ? ' hol' : ''}"><button type="button" class="dn" data-day="${x.d}" aria-label="${mdw(x.d)} 일정 더하기"><b>${Number(x.d.slice(8))}</b>${DOW[dow(x.d)]}${x.d === today ? '<em>오늘</em>' : ''}</button>
        <div>${x.hol ? `<span class="hn">${x.hol}</span>` : ''}${x.list.map((e) => chip(e, x.d)).join('') || (x.hol ? '' : '<span class="none">일정 없음</span>')}</div></li>`).join('') || '<li><div class="none">이달에 넣은 일정이 없어요.</div></li>'}</ul>`;
    } else {
      const lead = Math.min(at(days.find((x) => at(x.d) < cols).d), cols);
      const cells = days.filter((x) => at(x.d) < cols);
      body = `<div class="pl-grid" style="--c:${cols}">${[...'월화수목금토일'].slice(0, cols).map((w) => `<span class="wd">${w}</span>`).join('')}${'<div class="off"></div>'.repeat(lead)}${cells.map((x) =>
        `<div class="${x.d === today ? 'now' : x.d < today ? 'past' : ''}${x.hol ? ' hol' : ''}"><button type="button" class="dn" data-day="${x.d}" aria-label="${mdw(x.d)} 일정 더하기"><b>${Number(x.d.slice(8))}</b>${x.d === today ? '<em>오늘</em>' : ''}${x.hol ? `<span class="hn">${x.hol}</span>` : '<span class="plus" aria-hidden="true">+</span>'}</button>${x.list.map((e) => chip(e, x.d)).join('')}</div>`).join('')}${'<div class="off"></div>'.repeat((cols - (lead + cells.length) % cols) % cols)}</div>`;
    }
    box.innerHTML = `<div class="pl-top"><h2 id="plan-h">${name} 일정<small>오늘은 ${mdw(today)}</small></h2>
        <div class="pl-nav"><button type="button" data-go="-1" aria-label="${month ? '지난달' : '지난주'}">‹</button><button type="button" data-go="0">${month ? '이번 달' : '이번 주'}</button><button type="button" data-go="1" aria-label="${month ? '다음 달' : '다음 주'}">›</button></div>
        <button type="button" data-view>${month ? '한 주만 보기' : '한 달 보기'}</button><button type="button" class="main" data-new>일정 더하기</button></div>
      ${body}
      <div class="pl-foot"><span class="lg">${KINDS.map((k) => `<span class="ev ${KC[k]}">${k}</span>`).join('')}<span class="ev k5">업무</span><span class="ev k0">쉬는 선생님</span></span><label class="pl-work">업무 <select data-work>${[['all', '모두 보기'], ['my', '내 업무만'], ['no', '숨기기']].map(([k, t]) => `<option value="${k}" ${work === k ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${month ? '<button type="button" data-copy>이달 일정 복사</button>' : ''}<span class="pl-msg" role="status">${esc(note)}</span></div>`;
    note = '';
  }

  // 교사회의자료에 붙일 글: 같은 일정은 날짜를 한 줄에 모은다. 서류 마감은 뺀다
  function copyText() {
    const g = new Map();
    for (let i = 1; i <= last(ym); i++) {
      const d = `${ym}-${p2(i)}`;
      for (const x of onDay(d, [])) {
        const long = !x.rep && x.end;
        if (long && d !== x.date && i !== 1) continue;
        const k = [x.title, who(x), x.time, dow(d), long ? x.id : ''].join('|');
        if (!g.has(k)) g.set(k, { x, d, long, days: [] });
        g.get(k).days.push(i);
      }
    }
    return [...g.values()].map(({ x, days, d, long }) => {
      const when = long ? `${mdw(x.date)} ~ ${mdw(x.end)}` : `${Number(ym.slice(5))}월 ${days.map((n) => n + '일').join(', ')}(${DOW[dow(d)]})`;
      return `* ${when} - ${x.title}${x.time ? ' ' + x.time : ''}${x.place ? ', ' + x.place : ''}${who(x) ? ' / ' + who(x) : ''}`;
    }).join('\n');
  }
  async function copy() {
    const t = copyText();
    if (!t) { note = '이달에 넣은 일정이 없어요.'; return draw(); }
    try { await navigator.clipboard.writeText(t); }
    catch { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); }
    note = '복사했어요. 회의자료에 붙여 넣으세요.'; draw();
  }

  const take = (j) => { data = j.plan; dlg.close(); draw(); };
  function open(html) { dlg.innerHTML = `<div class="sheet">${html}</div>`; if (!dlg.open) dlg.showModal(); }
  const fail = (e) => { const m = dlg.querySelector('.err'); if (m) m.textContent = e.message; };

  function detail(x, d) {
    if (x.src === 'off') return open(`<p class="kind">쉬는 선생님</p><h3>${mdw(d)}</h3><p class="what">${esc(x.title.slice(2))}</p>
      <div class="row"><button type="button" class="close" data-x>닫기</button><a class="go" href="/rest">휴가 신청 열기</a></div>`);
    if (x.src === 'due') {
      open(`<p class="kind">업무</p><h3>${esc(x.name)}</h3><p class="what">${mdw(x.due)}까지${x.done ? ', 다 했어요' : ''}${x.duty || x.to.length ? `<br>맡은 사람: ${esc([x.duty, x.to.join(', ')].filter(Boolean).join(', '))}` : ''}</p>
        <p class="where">${esc(x.where)}</p><p class="err" role="alert"></p>
        <div class="row"><button type="button" class="close" data-x>닫기</button>${x.quiet ? '' : `<button type="button" class="go" data-fin>${x.done ? '다시 할 일로' : '다 했어요'}</button>`}</div>`);
      const f = dlg.querySelector('[data-fin]');
      if (f) f.onclick = () => { f.disabled = true; call('cal.done', { id: x.id, due: x.due, off: x.done }).then((j) => { dlg.close(); (onCal || ((c) => { cal = c; draw(); }))(j); }).catch((e) => { f.disabled = false; fail(e); }); };
      return;
    }
    const when = !x.rep && x.end ? `${mdw(x.date)} ~ ${mdw(x.end)}` : mdw(d);
    const from = x.src === 'event' ? '결재된 행사 기안이나 행사 기록에서 왔어요. 날짜는 활동보고에서 고쳐요.' : `${x.by} 선생님이 넣었어요.`;
    open(`<p class="kind">${esc(x.kind)}</p><h3>${esc(x.title)}</h3>
      <p class="what">${esc([when, x.time, x.place, x.src ? x.where : who(x) || '전체'].filter(Boolean).join(', '))}${x.rep ? `<br>${esc(repText(x.rep, x.date))} (${mdw(x.until)}까지)` : ''}</p>
      <p class="where">${esc(from)}</p>
      ${!x.src && x.mine ? `<div class="pl-acts"><button type="button" data-a="edit">고치기</button>${x.rep ? '<button type="button" data-a="p.skip">이날만 빼기</button><button type="button" data-a="p.stop">이날부터 그만하기</button>' : '<button type="button" data-a="p.del">지우기</button>'}</div>` : ''}
      <p class="err" role="alert"></p>
      <div class="row"><button type="button" class="close" data-x>닫기</button>${x.src === 'event' ? `<a class="go" href="/report?id=${esc(x.id)}">활동보고 열기</a>` : ''}</div>`);
    dlg.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => {
      const a = b.dataset.a; if (a === 'edit') return form(x);
      if (!confirm(a === 'p.del' ? '이 일정을 지울까요?' : a === 'p.skip' ? `${mdw(d)} 하루만 뺄까요?` : `${mdw(d)}부터 이 일정을 그만할까요?`)) return;
      b.disabled = true; call(a, { id: x.id, day: d }).then(take).catch((e) => { b.disabled = false; fail(e); });
    });
  }

  function form(x, day) {
    const it = x || { date: day || (view === 'month' && ym !== today.slice(0, 7) ? ym + '-01' : today), end: '', title: '', cls: ['전체'], time: '', place: '', kind: '반 활동', rep: '', until: '' };
    open(`<h3>${x ? '일정 고치기' : '일정 더하기'}</h3><form class="pl-form">
      <label>무엇을 하나요<input name="title" maxlength="60" required value="${esc(it.title)}" placeholder="예: 창의체험관 견학"></label>
      <p class="note">아이 이름은 적지 말아 주세요. 생일은 「생일축하식 10명」처럼 적어요.</p>
      <div class="two"><label>날짜<input type="date" name="date" required value="${it.date}"></label><label>시간 (없어도 돼요)<input type="time" name="time" value="${it.time}"></label></div>
      <fieldset><legend>누가</legend>${CLS.map((c) => `<label class="pick"><input type="checkbox" name="cls" value="${c}" ${it.cls.includes(c) ? 'checked' : ''}><span>${c}</span></label>`).join('')}</fieldset>
      <fieldset><legend>어떤 일정</legend>${KINDS.map((k) => `<label class="pick"><input type="radio" name="kind" value="${k}" ${it.kind === k ? 'checked' : ''}><span>${k}</span></label>`).join('')}</fieldset>
      <label>되풀이<select name="rep"></select></label>
      <label data-if="one">끝나는 날 (여러 날일 때만)<input type="date" name="end" value="${it.end || ''}"></label>
      <label data-if="rep">언제까지<input type="date" name="until" value="${it.until || schoolEnd(it.date)}"></label>
      <label>장소 (없어도 돼요)<input name="place" maxlength="40" value="${esc(it.place || '')}"></label>
      ${x && x.rep ? '<p class="note">되풀이되는 날이 모두 함께 바뀌어요. 하루만 바꾸려면 「이날만 빼기」를 하고 새로 넣어 주세요.</p>' : ''}
      <p class="err" role="alert"></p>
      <div class="row"><button type="button" class="close" data-x>그만</button><button class="go" type="submit">${x ? '고친 것 저장' : '일정 더하기'}</button></div></form>`);
    const f = dlg.querySelector('form'), rep = f.rep;
    let autoUntil = !x || !x.rep;
    const sync = () => {
      const d = f.date.value; if (!d) return;
      const keep = rep.options.length ? rep.value : it.rep, list = repsFor(d);
      rep.innerHTML = list.map((r) => `<option value="${r}">${repText(r, d)}</option>`).join('');
      rep.value = list.includes(keep) ? keep : '';
      if (autoUntil) f.until.value = schoolEnd(d);
      show();
    };
    const show = () => { f.querySelector('[data-if=one]').hidden = !!rep.value; f.querySelector('[data-if=rep]').hidden = !rep.value; };
    f.date.onchange = sync; rep.onchange = show; f.until.oninput = () => { autoUntil = false; };
    f.querySelectorAll('[name=cls]').forEach((c) => c.onchange = () => {   // 전체와 반은 같이 고르지 않는다
      const all = f.querySelector('[value="전체"]'), rest = [...f.querySelectorAll('[name=cls]')].filter((o) => o !== all);
      if (c === all) { if (all.checked) rest.forEach((o) => { o.checked = false; }); } else if (c.checked) all.checked = false;
      if (!all.checked && !rest.some((o) => o.checked)) all.checked = true;
    });
    f.onsubmit = (e) => {
      e.preventDefault(); const b = f.querySelector('[type=submit]'); b.disabled = true;
      const v = Object.fromEntries(new FormData(f)); v.cls = new FormData(f).getAll('cls');
      call('p.save', { id: x && x.id, item: v }).then((j) => { ym = v.date.slice(0, 7); wk = monday(v.date); note = x ? '고쳤어요.' : '일정을 넣었어요.'; take(j); }).catch((err) => { b.disabled = false; fail(err); });
    };
    sync(); f.title.focus && f.querySelector('[name=title]').focus();
  }

  async function go(n) {
    if (view === 'month') ym = n ? moveMonth(ym, n) : today.slice(0, 7); else wk = n ? add(wk, 7 * n) : monday(today);
    if (n < 0 && !data.all && (view === 'month' ? ym + '-01' : wk) < data.from) { try { data = (await call('p.list', { all: true })).plan; } catch (e) { note = e.message; } }
    draw();
    const b = box.querySelector(`[data-go="${n}"]`); if (b) b.focus();
  }
  function start(home) {
    box = document.getElementById('plan');
    if (!box || !home || !home.plan) return;
    data = home.plan; cal = home.cal; box.hidden = false;
    dlg = document.createElement('dialog'); dlg.className = 'pl-dlg'; dlg.setAttribute('aria-label', '일정'); document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-x]')) dlg.close(); });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
      if (s.go !== undefined) go(Number(s.go));
      else if (s.view !== undefined) {
        view = view === 'month' ? 'week' : 'month'; localStorage.setItem(VIEW, view);
        if (view === 'month') ym = add(wk, 3).slice(0, 7); else wk = monday(ym === today.slice(0, 7) ? today : ym + '-01');
        draw(); box.querySelector('[data-view]').focus();
      } else if (s.new !== undefined) form(null, view === 'week' && (today < wk || today > add(wk, 6)) ? wk : '');
      else if (s.copy !== undefined) copy();
      else if (s.day) form(null, s.day);
      else if (s.ev) detail(...shown[Number(s.ev)]);
    });
    box.addEventListener('change', (e) => { if (!e.target.matches('[data-work]')) return; work = e.target.value; localStorage.setItem(WORK, work); draw(); box.querySelector('[data-work]').focus(); });
    narrow.addEventListener('change', draw);
    draw();
  }
  // 다른 화면(오늘 한 장)에서 하루 일정만 받아 갈 때
  const on = (d, p) => { const keep = data; data = p; const r = onDay(d, []); data = keep; return r.map((x) => ({ ...x, who: who(x) })); };
  window.NoriPlan = { on, start, setCal(c, redraw) { cal = c; onCal = redraw || onCal; if (data) draw(); } };
})();
