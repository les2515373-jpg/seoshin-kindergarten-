// 서신 놀이터 스킨과 글씨체. 고른 것은 이 기기에만 기억한다(localStorage). 색은 nori-skin.css.
// 머리말에서 바로 불러 화면이 그려지기 전에 색을 정한다. 첫 화면의 「꾸미기」 창은 NoriSkin.open()
(function () {
  const root = document.documentElement;
  const SKINS = [['forest', '숲'], ['sea', '바다'], ['blossom', '벚꽃'], ['violet', '보라라임'], ['plain', '하양']];
  const FONTS = [['square', '반듯한 글씨', 'Do+Hyeon'], ['myeongjo', '또렷한 글씨', 'Hahmlet:wght@700'], ['chubby', '통통한 글씨', 'Bagel+Fat+One'], ['hand', '손글씨', 'Poor+Story'], ['round', '동글한 글씨', 'Jua']];
  const get = (k, list) => { let v = null; try { v = localStorage.getItem(k); } catch (e) {} return list.some((x) => x[0] === v) ? v : list[0][0]; };
  const css = (href) => { if ([...document.querySelectorAll('link')].some((l) => l.getAttribute('href') === href)) return; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.append(l); };
  function apply() {
    const skin = get('nori.skin', SKINS), font = get('nori.font', FONTS);
    root.dataset.skin = skin; root.dataset.font = font;
    css('https://fonts.googleapis.com/css2?family=' + FONTS.find((f) => f[0] === font)[2] + '&display=swap');
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = getComputedStyle(root).getPropertyValue('--bg').trim() || '#F2F5F0';
  }
  apply();
  addEventListener('storage', apply);
  addEventListener('pageshow', apply);   // 뒤로 가기로 돌아왔을 때도 맞춘다

  let dlg = null;
  function open() {
    if (!dlg) {
      for (const f of FONTS) css('https://fonts.googleapis.com/css2?family=' + f[2] + '&text=' + encodeURIComponent('서신놀이터') + '&display=swap');
      dlg = document.createElement('dialog'); dlg.className = 'skin'; dlg.setAttribute('aria-labelledby', 'skH');
      const pick = (name, list, inner) => list.map((x) => `<label><input type="radio" name="${name}" value="${x[0]}">${inner(x)}<b>${x[1]}</b></label>`).join('');
      dlg.innerHTML = `<h2 id="skH">꾸미기</h2>
        <fieldset><legend>스킨</legend><div class="sk">${pick('skin', SKINS, (x) => `<span class="sw" data-skin="${x[0]}"><i></i><i></i><i></i><i></i></span>`)}</div></fieldset>
        <fieldset><legend>글씨체</legend><div class="sk">${pick('font', FONTS, (x) => `<span class="ft" data-font="${x[0]}">놀이터</span>`)}</div></fieldset>
        <p>고르면 바로 바뀌고, 이 기기에서만 그렇게 보여요.</p>
        <button type="button">다 골랐어요</button>`;
      document.body.append(dlg);
      dlg.addEventListener('change', (e) => { try { localStorage.setItem('nori.' + e.target.name, e.target.value); } catch (x) {} apply(); });
      dlg.querySelector('button').onclick = () => dlg.close();
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    }
    dlg.querySelector(`[name=skin][value=${root.dataset.skin}]`).checked = true;
    dlg.querySelector(`[name=font][value=${root.dataset.font}]`).checked = true;
    dlg.showModal();
  }
  window.NoriSkin = { open };
})();
