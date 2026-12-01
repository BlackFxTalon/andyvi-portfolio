/* 36D: команды терминала показывают секции профиля. Окно двигается за ручку, сворачивается и разворачивается как окна главной 36.
   Только чтение, ввод никуда не отправляется. Положение и размер не сохраняются. */
(() => {
  const root = document.documentElement;
  const win = document.getElementById('term');
  const slot = document.getElementById('term-slot');
  const grip = document.getElementById('term-grip');
  const btnMin = win.querySelector('[data-action=minimize]');
  const btnMax = win.querySelector('[data-action=maximize]');
  const status = document.getElementById('status');
  const screen = document.getElementById('screen');
  const form = document.getElementById('line');
  const input = document.getElementById('cmd-in');
  const outs = [...screen.querySelectorAll('.out')];
  const narrow = matchMedia('(max-width:1279px)');
  const TOP = 76; // нижняя граница меню плюс зазор
  const pos = {x: 0, y: 0};
  const say = t => { status.textContent = t; };

  /* ---------- окно ---------- */
  const apply = () => {
    win.style.setProperty('--dx', pos.x + 'px');
    win.style.setProperty('--dy', pos.y + 'px');
    win.classList.toggle('is-moved', pos.x !== 0 || pos.y !== 0);
  };
  const clamp = (x, y) => {
    const s = slot.getBoundingClientRect(), w = win.offsetWidth;
    return [Math.round(Math.max(12 - s.left, Math.min(innerWidth - s.left - w - 12, x))),
            Math.round(Math.max(TOP - s.top, Math.min(innerHeight - 56 - s.top, y)))];
  };
  const moveTo = (x, y) => { [pos.x, pos.y] = clamp(x, y); apply(); };
  const resetPos = () => { pos.x = 0; pos.y = 0; apply(); };

  const collapse = on => {
    if (on && win.classList.contains('is-maximized')) maximize(false, false);
    win.classList.toggle('is-collapsed', on);
    btnMin.setAttribute('aria-expanded', String(!on));
    btnMin.setAttribute('aria-label', (on ? 'Развернуть из заголовка: ' : 'Свернуть: ') + 'Терминал');
    say(on ? 'Окно «Терминал» свёрнуто до заголовка.' : 'Окно «Терминал» развёрнуто из заголовка.');
  };
  const maximize = (on, announce = true) => {
    if (on) {
      if (win.classList.contains('is-collapsed')) collapse(false);
      slot.style.minHeight = win.offsetHeight + 'px'; // страница не прыгает, пока окно вынесено из потока
      resetPos();
    } else slot.style.minHeight = '';
    win.classList.toggle('is-maximized', on);
    root.classList.toggle('has-max', on);
    btnMax.setAttribute('aria-label', (on ? 'Восстановить размер' : 'Развернуть') + ': Терминал');
    if (announce) say(on ? 'Окно «Терминал» развёрнуто на весь экран. Escape возвращает размер.' : 'Окно «Терминал»: исходный размер.');
  };

  btnMin.addEventListener('click', () => collapse(!win.classList.contains('is-collapsed')));
  btnMax.addEventListener('click', () => maximize(!win.classList.contains('is-maximized')));
  win.addEventListener('keydown', e => {
    if (e.key === 'Escape' && win.classList.contains('is-maximized')) { e.preventDefault(); maximize(false); btnMax.focus(); }
  });
  narrow.addEventListener('change', () => { if (narrow.matches) { maximize(false, false); resetPos(); } });

  let drag = null;
  grip.addEventListener('pointerdown', e => {
    if (e.button !== 0 || win.classList.contains('is-maximized') || narrow.matches) return;
    drag = {px: e.clientX - pos.x, py: e.clientY - pos.y};
    grip.setPointerCapture(e.pointerId);
    win.classList.add('is-dragging');
  });
  grip.addEventListener('pointermove', e => { if (drag) moveTo(e.clientX - drag.px, e.clientY - drag.py); });
  const stop = () => { drag = null; win.classList.remove('is-dragging'); };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => grip.addEventListener(n, stop));
  grip.addEventListener('dblclick', () => { resetPos(); say('Окно «Терминал» возвращено на место.'); });
  grip.addEventListener('keydown', e => {
    const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
    if (!d || win.classList.contains('is-maximized') || narrow.matches) return;
    e.preventDefault();
    const step = e.shiftKey ? 48 : 16;
    moveTo(pos.x + d[0] * step, pos.y + d[1] * step);
    say(`Окно «Терминал»: сдвиг ${pos.x}, ${pos.y}.`);
  });

  /* ---------- команды ---------- */
  const MAP = {whoami: 'who', skills: 'skills', experience: 'career', approach: 'approach', principles: 'principles', strengths: 'strengths'};
  const HELP = 'Команды: ' + [...Object.keys(MAP), 'all', 'help', 'clear', 'reset'].join(', ') + '.';
  let msg = null;
  const note = (text, err) => {
    msg?.remove();
    msg = document.createElement('p');
    msg.className = err ? 'err' : '';
    msg.textContent = text;
    screen.append(msg);
  };
  const show = ids => outs.forEach(o => { o.hidden = !ids.includes(o.dataset.sec); });
  const run = raw => {
    const c = raw.trim().toLowerCase();
    if (!c) return;
    if (win.classList.contains('is-collapsed')) collapse(false);
    if (c === 'all') { show(outs.map(o => o.dataset.sec)); msg?.remove(); return; }
    if (c === 'clear') { show([]); note('Экран очищен. ' + HELP); return; }
    if (c === 'help') { note(HELP); return; }
    if (c === 'reset') { resetPos(); maximize(false, false); note('Окно возвращено на место.'); return; }
    if (MAP[c]) { show([MAP[c]]); msg?.remove(); document.getElementById(MAP[c] + '-p').scrollIntoView({block: 'nearest'}); return; }
    note(`command not found: ${c}. ${HELP}`, true);
  };
  form.addEventListener('submit', e => { e.preventDefault(); run(input.value); input.value = ''; input.focus(); });
  document.querySelectorAll('.cmd').forEach(b => b.addEventListener('click', () => run(b.dataset.cmd)));
  window.addEventListener('wall:motion', e => root.classList.toggle('paused', !e.detail.on));
  run('whoami');
})();
