// 서신 놀이터 앱들이 같이 쓰는 로그인과 서버 부르기.
// 쓰는 법: Nori.start({ app: 'sign', name: '서명 확인서', onEnter(me) { ... } })
(function () {
  const TOKEN = 'nori.token';
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const N = { $, esc, me: null };

  N.api = async function (action, body = {}) {
    const r = await fetch('/api/nori', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action, token: localStorage.getItem(TOKEN), ...body }) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { localStorage.removeItem(TOKEN); N.me = null; N.showLogin(); throw new Error(j.error || '다시 로그인해 주세요.'); }
    if (!r.ok) throw new Error(j.error || '잠시 뒤에 다시 해 주세요.');
    return j;
  };
  N.say = (el, text, kind) => { el.className = 'msg' + (kind ? ' ' + kind : ''); el.textContent = text || ''; };
  N.ymd = (s) => { if (!s) return ''; const d = new Date(s.length === 10 ? s + 'T00:00:00' : s); return `${d.getFullYear()}. ${String(d.getMonth() + 1).padStart(2, '0')}. ${String(d.getDate()).padStart(2, '0')}.`; };
  N.md = (s) => { if (!s) return ''; const d = new Date(s.length === 10 ? s + 'T00:00:00' : s); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
  N.today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  N.boss = () => !!N.me && (N.me.role === '원장' || !!N.me.mgr);   // 원장님 또는 관리자

  // 머리띠 + 로그인 상자를 그려 넣는다
  function chrome(name) {
    const top = document.createElement('header'); top.className = 'top';
    top.innerHTML = `<div class="in"><a class="back" href="/nori">← 놀이터</a><h1>${esc(name)}</h1>
      <div class="who" id="nkWho" hidden><span id="nkName"></span><br><button type="button" id="nkOut">로그아웃</button></div></div>`;
    document.body.prepend(top);
    const box = document.createElement('section'); box.className = 'card'; box.id = 'nkLogin'; box.hidden = true;
    box.innerHTML = `<h2 id="nkLT">로그인</h2><form id="nkForm">
      <label for="nkN">이름</label><input id="nkN" autocomplete="username" required maxlength="10">
      <div id="nkCodeRow" hidden><label for="nkC">원장님께 받은 처음 코드 (6자리)</label><input id="nkC" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></div>
      <label for="nkP" id="nkPL">비밀번호</label><input id="nkP" type="password" autocomplete="current-password" required>
      <div id="nkP2Row" hidden><label for="nkP2">비밀번호 한 번 더</label><input id="nkP2" type="password" autocomplete="new-password"></div>
      <div class="row" style="margin-top:14px"><button class="btn" type="submit" id="nkGo">들어가기</button>
      <button class="linkish" type="button" id="nkToggle">처음이에요 (코드로 비밀번호 만들기)</button></div>
      <p class="msg" id="nkMsg" role="status"></p></form>
      <p class="hint">내부결재와 같은 이름·비밀번호로 들어가요.</p>`;
    $('wrap').prepend(box);
    let codeMode = false;
    $('nkToggle').onclick = () => {
      codeMode = !codeMode;
      $('nkCodeRow').hidden = !codeMode; $('nkP2Row').hidden = !codeMode;
      $('nkLT').textContent = codeMode ? '처음 비밀번호 만들기' : '로그인';
      $('nkPL').textContent = codeMode ? '새 비밀번호 (6자 이상)' : '비밀번호';
      $('nkGo').textContent = codeMode ? '비밀번호 정하고 들어가기' : '들어가기';
      $('nkToggle').textContent = codeMode ? '비밀번호가 있어요 (로그인)' : '처음이에요 (코드로 비밀번호 만들기)';
    };
    $('nkForm').onsubmit = async (e) => {
      e.preventDefault(); N.say($('nkMsg'), '');
      try {
        if (codeMode && $('nkP').value !== $('nkP2').value) throw new Error('두 비밀번호가 달라요.');
        const j = codeMode ? await N.api('claim', { name: $('nkN').value.trim(), code: $('nkC').value.trim(), pw: $('nkP').value })
                           : await N.api('login', { name: $('nkN').value.trim(), pw: $('nkP').value });
        localStorage.setItem(TOKEN, j.token); N.me = j.me; $('nkP').value = ''; $('nkP2').value = '';
        enter();
      } catch (err) { N.say($('nkMsg'), err.message, 'err'); }
    };
    $('nkOut').onclick = () => { localStorage.removeItem(TOKEN); N.me = null; N.showLogin(); };
  }

  let opt = null;
  N.showLogin = () => {
    for (const el of document.querySelectorAll('[data-view]')) el.hidden = true;
    $('nkLogin').hidden = false; $('nkWho').hidden = true;
  };
  N.view = (name) => {
    $('nkLogin').hidden = true;
    for (const el of document.querySelectorAll('[data-view]')) el.hidden = el.dataset.view !== name;
    $('wrap').classList.toggle('wide', (opt.wide || []).includes(name));
    window.scrollTo(0, 0);
  };
  function enter() {
    if (opt.app !== 'all' && !N.me.apps.includes(opt.app)) { N.showLogin(); N.say($('nkMsg'), opt.name + '을(를) 열 수 없는 계정이에요. 원장님께 말씀해 주세요.', 'err'); return; }
    $('nkWho').hidden = false; $('nkName').textContent = N.me.name + (N.me.role === '원장' ? ' 원장님' : N.me.mgr ? ' 선생님 (관리)' : ' 선생님');
    opt.onEnter(N.me);
  }
  N.start = async (o) => {
    opt = o; chrome(o.name);
    if (!localStorage.getItem(TOKEN)) return N.showLogin();
    try { N.me = (await N.api('me')).me; enter(); } catch { N.showLogin(); }
  };
  // 한글 파일 받기: 원 컴퓨터가 저장하며 올려 둔 hwpx를 내려받는다
  N.download = async (app, id) => {
    const j = await N.api('file', { app, id });
    const bin = atob(j.data), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([u8], { type: 'application/octet-stream' }));
    const a = document.createElement('a'); a.href = url; a.download = j.name; document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  // PDF로 저장: 인쇄 창에서 'PDF로 저장'을 고르면 된다
  N.pdf = (title) => {
    const t = document.title; if (title) document.title = title;
    alert('인쇄 창이 열리면 프린터(대상)를 「PDF로 저장」으로 바꾸고 저장을 누르세요.');
    window.print(); setTimeout(() => { document.title = t; }, 500);
  };
  window.Nori = N;
})();
