// 서신 놀이터로 돌아가는 작은 단추. 놀이터에서 여는 모든 페이지 왼쪽 아래에 붙는다.
// <script src="/nori-back.js" data-always></script>  선생님만 보는 페이지: 늘 보인다
// <script src="/nori-back.js"></script>              부모님도 보는 페이지(가정통신문, 놀이 아카이브):
//                                                    놀이터에서 들어왔을 때(?from=nori)만 보인다(이 탭에서 기억)
(function () {
  var me = document.currentScript;
  var always = me && me.hasAttribute('data-always');
  var KEY = 'nori.from';
  try {
    if (/[?&]from=nori\b/.test(location.search)) sessionStorage.setItem(KEY, '1');
    if (!always && sessionStorage.getItem(KEY) !== '1') return;
  } catch (e) { if (!always) return; }

  function add() {
    if (document.getElementById('noriBack')) return;
    var a = document.createElement('a');
    a.id = 'noriBack';
    a.href = '/nori';
    a.textContent = '← 놀이터';
    a.setAttribute('aria-label', '서신 놀이터 첫 화면으로');
    var s = a.style;
    s.position = 'fixed'; s.left = '14px'; s.bottom = 'calc(14px + env(safe-area-inset-bottom, 0px))'; s.zIndex = '2147483000';
    s.background = '#fff'; s.color = '#26332C'; s.border = '1.5px solid #26332C'; s.font = "700 15px/1 'Jua','Gowun Dodum',sans-serif";
    s.padding = '11px 16px'; s.borderRadius = '999px'; s.textDecoration = 'none';
    s.boxShadow = '0 4px 14px rgba(0,0,0,.12)';
    a.addEventListener('focus', function () { s.outline = '3px solid #2F7DE1'; s.outlineOffset = '2px'; });
    a.addEventListener('blur', function () { s.outline = 'none'; });
    document.body.appendChild(a);
    var css = document.createElement('style');
    css.textContent = '@media print { #noriBack { display: none !important; } }';
    document.head.appendChild(css);
  }
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();
