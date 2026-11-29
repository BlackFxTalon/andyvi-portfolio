/* 36-win: окна страницы можно двигать за ручку, сворачивать до заголовка и разворачивать на весь экран (как на главной 36 и в 36d).
   Только оформление: формы и ссылки внутри не затрагиваются. Положение и размер не сохраняются. */
(() => {
  const root = document.documentElement;
  const status = document.getElementById('status');
  const narrow = matchMedia('(max-width:1279px)');
  const TOP = 76; // нижняя граница меню плюс зазор
  const say = t => { if (status) status.textContent = t; };
  const wins = [...document.querySelectorAll('.win-ctl')];
  let top = 10, maxed = null;

  wins.forEach(win => {
    const title = win.querySelector('h2').textContent.trim();
    const grip = win.querySelector('[data-grip]');
    const btnMin = win.querySelector('[data-action=minimize]');
    const btnMax = win.querySelector('[data-action=maximize]');
    const pos = {x: 0, y: 0};
    let ph = null;

    const apply = () => {
      win.style.setProperty('--dx', pos.x + 'px');
      win.style.setProperty('--dy', pos.y + 'px');
      win.classList.toggle('is-moved', pos.x !== 0 || pos.y !== 0);
    };
    const raise = () => { win.style.zIndex = win.classList.contains('is-maximized') ? '' : String(++top); };
    const clamp = (x, y) => {
      const r = win.getBoundingClientRect(), hx = r.left - pos.x, hy = r.top - pos.y;
      return [Math.round(Math.max(12 - hx, Math.min(innerWidth - win.offsetWidth - 12 - hx, x))),
              Math.round(Math.max(TOP - hy, Math.min(innerHeight - 56 - hy, y)))];
    };
    const moveTo = (x, y) => { [pos.x, pos.y] = clamp(x, y); apply(); };
    const resetPos = () => { pos.x = 0; pos.y = 0; apply(); };

    const collapse = on => {
      if (on && win.classList.contains('is-maximized')) maximize(false, false);
      win.classList.toggle('is-collapsed', on);
      btnMin.setAttribute('aria-expanded', String(!on));
      btnMin.setAttribute('aria-label', (on ? 'Развернуть из заголовка: ' : 'Свернуть: ') + title);
      say(on ? `Окно «${title}» свёрнуто до заголовка.` : `Окно «${title}» развёрнуто из заголовка.`);
    };
    function maximize(on, announce = true) {
      if (on) {
        if (maxed && maxed !== win) maxed.dispatchEvent(new CustomEvent('win:restore'));
        if (win.classList.contains('is-collapsed')) collapse(false);
        ph = document.createElement('div'); // держит место в сетке, пока окно вынесено из потока
        ph.className = 'win-ph'; ph.setAttribute('aria-hidden', 'true'); ph.style.height = win.offsetHeight + 'px';
        win.before(ph);
        resetPos();
        win.style.zIndex = '';
        maxed = win;
      } else { ph?.remove(); ph = null; if (maxed === win) maxed = null; }
      win.classList.toggle('is-maximized', on);
      root.classList.toggle('has-max', Boolean(maxed));
      btnMax.setAttribute('aria-label', (on ? 'Восстановить размер' : 'Развернуть') + ': ' + title);
      if (announce) say(on ? `Окно «${title}» развёрнуто на весь экран. Escape возвращает размер.` : `Окно «${title}»: исходный размер.`);
    }
    win.addEventListener('win:restore', () => maximize(false, false));

    btnMin.addEventListener('click', () => collapse(!win.classList.contains('is-collapsed')));
    btnMax.addEventListener('click', () => maximize(!win.classList.contains('is-maximized')));
    win.addEventListener('keydown', e => {
      if (e.key === 'Escape' && win.classList.contains('is-maximized')) { e.preventDefault(); maximize(false); btnMax.focus(); }
    });
    win.addEventListener('pointerdown', () => { if (pos.x || pos.y) raise(); });
    narrow.addEventListener('change', () => { if (narrow.matches) { maximize(false, false); resetPos(); } });

    let drag = null;
    grip.addEventListener('pointerdown', e => {
      if (e.button !== 0 || win.classList.contains('is-maximized') || narrow.matches) return;
      drag = {px: e.clientX - pos.x, py: e.clientY - pos.y};
      grip.setPointerCapture(e.pointerId);
      win.classList.add('is-dragging');
      raise();
    });
    grip.addEventListener('pointermove', e => { if (drag) moveTo(e.clientX - drag.px, e.clientY - drag.py); });
    const stop = () => { drag = null; win.classList.remove('is-dragging'); };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => grip.addEventListener(n, stop));
    grip.addEventListener('dblclick', () => { resetPos(); say(`Окно «${title}» возвращено на место.`); });
    grip.addEventListener('keydown', e => {
      const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
      if (!d || win.classList.contains('is-maximized') || narrow.matches) return;
      e.preventDefault();
      const step = e.shiftKey ? 48 : 16;
      moveTo(pos.x + d[0] * step, pos.y + d[1] * step);
      raise();
      say(`Окно «${title}»: сдвиг ${pos.x}, ${pos.y}.`);
    });
  });
})();
