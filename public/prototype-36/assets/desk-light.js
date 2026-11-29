/* 36 «Рабочий стол с лентой» (33 + лента технологий из 34): оконный менеджер (по мотивам desktop.js из 07), вкладки проектов и локальный терминал.
   Сцена получает события wall:select, wall:layout, wall:open, wall:drop, wall:motion. Оболочки и сети нет, все команды локальные. */
(() => {
  'use strict';
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const desktop = $('.desktop');
  const windows = [...desktop.querySelectorAll('.window')];
  const initial = new Map(windows.map(win => [win, {style: win.getAttribute('style'), hidden: win.hidden}]));
  const status = $('#status');
  const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, {detail}));
  const layout = () => emit('wall:layout');
  const announce = text => { status.textContent = text; };
  let layer = 1;

  // Вход один раз: после первого кадра сцены (или через 4 с, если сцена не стартовала).
  const enter = () => root.classList.add('in');
  window.addEventListener('wall:intro', enter, {once: true});
  const arm = () => setTimeout(enter, 4000);
  if (window.__loader && window.__loader.state === 'loading') window.addEventListener('loader:done', arm, {once: true});
  else arm();

  const dockButton = id => $(`[data-open="${id}"]`);
  const title = win => $('h2', win).textContent.trim();
  const narrow = () => matchMedia('(max-width:1279px)').matches;
  const rectOfWin = win => {
    if (narrow()) { const r = win.getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height}; }
    const d = desktop.getBoundingClientRect();
    return {x: d.left + win.offsetLeft, y: d.top + win.offsetTop, w: win.offsetWidth, h: win.offsetHeight};
  };
  const setMaxLabel = (win, expanded) => $('[data-action="maximize"]', win).setAttribute('aria-label', `${expanded ? 'Восстановить размер' : 'Развернуть'}: ${title(win)}`);

  function activate(win) {
    windows.forEach(item => item.classList.toggle('is-active', item === win));
    win.style.zIndex = String(++layer);
  }
  function show(win, focus = true) {
    const wasHidden = win.hidden;
    if (wasHidden) { win.hidden = false; win.classList.add('revealed'); }
    dockButton(win.id).setAttribute('aria-pressed', 'true');
    activate(win);
    if (focus) (narrow() ? $('[data-action="minimize"]', win) : $('.drag-handle', win)).focus({preventScroll: true});
    if (narrow() && wasHidden) win.scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest'});
    announce(`Открыто окно «${title(win)}».`);
    layout();
    if (wasHidden) { emit('wall:open', {id: win.id, rect: rectOfWin(win)}); setTimeout(layout, 240); }
  }
  function hide(win, focusDock = true) {
    win.hidden = true;
    win.classList.remove('is-dragging');
    dockButton(win.id).setAttribute('aria-pressed', 'false');
    if (focusDock) dockButton(win.id).focus({preventScroll: true});
    announce(`Окно «${title(win)}» скрыто. Вернуть его можно на нижней панели.`);
    layout();
  }
  function maximize(win) {
    const expanded = win.classList.toggle('is-maximized');
    if (expanded) {
      win.dataset.savedStyle = win.getAttribute('style');
      win.style.setProperty('--x', '32px'); win.style.setProperty('--y', '20px');
      win.style.setProperty('--w', `${desktop.clientWidth - 64}px`);
      win.style.setProperty('--h', `${desktop.clientHeight - 40}px`);
    } else {
      win.setAttribute('style', win.dataset.savedStyle);
      delete win.dataset.savedStyle;
    }
    setMaxLabel(win, expanded);
    activate(win);
    announce(`Окно «${title(win)}»: ${expanded ? 'развёрнуто' : 'исходный размер'}.`);
    layout();
    emit('wall:drop', {id: win.id, rect: rectOfWin(win), kind: 'maximize'});
  }
  function move(win, x, y) {
    const nextX = Math.max(12, Math.min(desktop.clientWidth - win.offsetWidth - 12, x));
    const nextY = Math.max(12, Math.min(desktop.clientHeight - win.offsetHeight - 12, y));
    win.style.setProperty('--x', `${nextX}px`);
    win.style.setProperty('--y', `${nextY}px`);
    layout();
  }
  function restore(win) {
    win.setAttribute('style', initial.get(win).style);
    win.classList.remove('is-maximized', 'is-active', 'is-dragging', 'revealed');
    delete win.dataset.savedStyle;
    setMaxLabel(win, false);
  }

  // Клавиатурный пользователь не должен попадать на основное действие под сдвинутым окном.
  $('.offer').addEventListener('focusin', event => {
    const target = event.target.getBoundingClientRect();
    let restored = false;
    windows.filter(win => !win.hidden).forEach(win => {
      const rect = win.getBoundingClientRect();
      if (rect.left < target.right && rect.right > target.left && rect.top < target.bottom && rect.bottom > target.top) { restore(win); restored = true; }
    });
    if (restored) { announce('Расположение перекрывающих окон восстановлено, чтобы показать выбранную ссылку.'); layout(); }
  });

  windows.forEach(win => {
    setMaxLabel(win, false);
    win.addEventListener('pointerdown', () => activate(win));
    win.addEventListener('focusin', () => activate(win));
    win.addEventListener('animationend', () => { win.classList.remove('revealed'); layout(); });
    win.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', () => button.dataset.action === 'maximize' ? maximize(win) : hide(win)));
    win.addEventListener('keydown', event => {
      if (event.key === 'Escape' && win.classList.contains('is-maximized')) { maximize(win); event.preventDefault(); }
    });
    const bar = $('.titlebar', win), handle = $('.drag-handle', win);
    let drag = null;
    bar.addEventListener('pointerdown', event => {
      if (event.button !== 0 || narrow() || event.target.closest('.window-controls') || win.classList.contains('is-maximized')) return;
      drag = {x: event.clientX, y: event.clientY, left: win.offsetLeft, top: win.offsetTop, moved: false, id: event.pointerId};
      try { bar.setPointerCapture(event.pointerId); } catch (e) { /* synthetic pointer */ }
      win.classList.add('is-dragging');
      handle.focus({preventScroll: true});
    });
    bar.addEventListener('pointermove', event => {
      if (!drag) return;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (dx || dy) drag.moved = true;
      move(win, drag.left + dx, drag.top + dy);
    });
    const stop = () => {
      if (!drag) return;
      const moved = drag.moved; drag = null; win.classList.remove('is-dragging');
      if (moved) { layout(); emit('wall:drop', {id: win.id, rect: rectOfWin(win), kind: 'drag'}); }
    };
    bar.addEventListener('pointerup', stop); bar.addEventListener('pointercancel', stop); bar.addEventListener('lostpointercapture', stop);
    let keyTimer = 0;
    handle.addEventListener('keydown', event => {
      const deltas = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]};
      if (!deltas[event.key] || narrow() || win.classList.contains('is-maximized')) return;
      event.preventDefault(); const [dx, dy] = deltas[event.key], step = event.shiftKey ? 48 : 16;
      move(win, win.offsetLeft + dx * step, win.offsetTop + dy * step);
      announce(`«${title(win)}»: позиция ${win.offsetLeft}, ${win.offsetTop}.`);
      clearTimeout(keyTimer); keyTimer = setTimeout(() => emit('wall:drop', {id: win.id, rect: rectOfWin(win), kind: 'key'}), 350);
    });
  });

  // Нижняя панель: кнопки переключают окна.
  document.querySelectorAll('[data-open]').forEach(button => button.addEventListener('click', () => {
    const win = document.getElementById(button.dataset.open);
    if (win.hidden) show(win, true); else hide(win);
  }));
  $('#reset').addEventListener('click', () => {
    windows.forEach(win => {
      restore(win); win.hidden = initial.get(win).hidden;
      dockButton(win.id).setAttribute('aria-pressed', String(!win.hidden));
    });
    layer = 1;
    announce('Исходное расположение окон восстановлено.');
    layout();
    emit('wall:drop', {id: 'projects', rect: rectOfWin($('#projects')), kind: 'reset'});
  });

  // Размер окна браузера изменился: развёрнутые окна подгоняются, остальные не выходят за рабочий стол.
  window.addEventListener('resize', () => requestAnimationFrame(() => {
    if (narrow()) { layout(); return; }
    windows.forEach(win => {
      if (win.hidden) return;
      if (win.classList.contains('is-maximized')) {
        win.style.setProperty('--w', `${desktop.clientWidth - 64}px`);
        win.style.setProperty('--h', `${desktop.clientHeight - 40}px`);
        return;
      }
      const x = win.offsetLeft, y = win.offsetTop;
      if (x > desktop.clientWidth - win.offsetWidth - 12 || y > desktop.clientHeight - win.offsetHeight - 12) move(win, x, y);
    });
    layout();
  }));

  // Проекты (факты из 13).
  const projects = [
    {name: 'Интерно', kind: 'Каталог товаров для сна', slug: 'interno', tape: ['Nuxt', 'Vue', 'TypeScript', 'Decap CMS']},
    {name: 'EnterPlan', kind: 'ERP для селлеров маркетплейсов', slug: 'enterplan', tape: ['Vue', 'TypeScript', 'Pinia', 'Chart.js']},
    {name: 'AI Avito Admin', kind: 'Внутреннее приложение', slug: 'ai-avito-admin', tape: ['Vue', 'TypeScript', 'n8n', 'Polza']}
  ];
  const tabs = [...document.querySelectorAll('[data-select]')];
  const shots = [...document.querySelectorAll('.shot')];
  // Лента технологий: подсвечен стек выбранного проекта.
  const tapeEl = $('.tape'), marquee = $('.marquee');
  const techs = [...document.querySelectorAll('.tech')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tapeUser = false, tapeGlobal = true, current = 0;
  const lit = i => {
    const set = projects[i].tape;
    techs.forEach(t => t.classList.toggle('on', set.includes(t.dataset.tech)));
    $('#tape-status').textContent = `Технологии проекта «${projects[i].name}»: ${set.join(', ')}`;
  };
  const pulse = () => {
    if (!tapeEl || reducedMotion || !tapeGlobal) return;
    tapeEl.classList.remove('pulse'); void tapeEl.offsetWidth; tapeEl.classList.add('pulse');
  };
  lit(0);
  window.addEventListener('wall:intro', pulse, {once: true});
  window.addEventListener('wall:select', pulse);
  window.addEventListener('wall:open', pulse);
  window.addEventListener('wall:drop', event => { if (event.detail && event.detail.kind === 'reset') pulse(); });
  const tapeSync = () => marquee && marquee.classList.toggle('paused', tapeUser || !tapeGlobal);
  const tbtn = $('#marquee-toggle');
  if (tbtn) tbtn.addEventListener('click', () => {
    tapeUser = !tapeUser; tapeSync();
    tbtn.setAttribute('aria-pressed', String(tapeUser));
    tbtn.setAttribute('aria-label', tapeUser ? 'Запустить ленту технологий' : 'Остановить ленту технологий');
    tbtn.querySelector('use').setAttribute('href', tapeUser ? '#play' : '#pause');
  });

  const select = (i, focus) => {
    const p = projects[i];
    current = i; lit(i);
    tabs.forEach((t, k) => t.setAttribute('aria-pressed', String(k === i)));
    shots.forEach((s, k) => s.classList.toggle('on', k === i));
    $('#project-index').textContent = `0${i + 1} / 03`;
    $('#project-name').textContent = p.name;
    $('#project-kind').textContent = p.kind;
    const casePath = `${document.documentElement.dataset.basePath}/works/${p.slug}`;
    $('#case-link').href = casePath;
    $('#project-preview').href = casePath;
    $('#project-preview').setAttribute('aria-label', `Открыть кейс: ${p.name}`);
    announce(`Выбран проект: ${p.name}`);
    const win = $('#projects');
    emit('wall:select', {index: i, rect: win.hidden ? null : rectOfWin(win)});
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', e => {
      const d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
      if (d) { e.preventDefault(); select((i + d + tabs.length) % tabs.length, true); }
    });
  });

  // Терминал: help, projects, contact, clear. Не подключён к оболочке.
  const output = $('#terminal-output'), input = $('#terminal-input');
  const print = text => { const line = document.createElement('p'); line.textContent = text; output.append(line); while (output.children.length > 20) output.firstElementChild.remove(); output.scrollTop = output.scrollHeight; };
  output.replaceChildren();
  print('help · projects · contact · stack · clear');
  $('#terminal-form').addEventListener('submit', event => {
    event.preventDefault(); const command = input.value.trim().toLowerCase(); if (!command) return;
    input.value = '';
    if (command === 'clear') { output.replaceChildren(); return; }
    print(`› ${command}`);
    if (command === 'help') print('projects — открыть проекты; contact — открыть контакты; stack — стек выбранного проекта; clear — очистить.');
    else if (command === 'stack') {
      lit(current); pulse();
      print(`${projects[current].name}: ${projects[current].tape.join(', ')}. Подсвечено на ленте.`);
    } else if (command === 'projects' || command === 'contact') {
      show(document.getElementById(command), false);
      print(command === 'projects' ? 'Окно проектов открыто.' : 'Контакты открыты. Выберите Telegram или почту.');
    } else print('Неизвестная команда. Введите help.');
  });

  // Пауза: импульсы бегут непрерывно дольше 5 с, поэтому есть кнопка остановки.
  const btn = $('#motion');
  if (btn) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const set = on => {
      tapeGlobal = on; tapeSync();
      btn.setAttribute('aria-pressed', String(!on));
      $('span', btn).textContent = on ? 'Остановить анимацию' : 'Включить анимацию';
      btn.querySelector('use').setAttribute('href', on ? '#pause' : '#play');
      emit('wall:motion', {on});
    };
    if (reduced) set(false);
    btn.addEventListener('click', () => set(btn.getAttribute('aria-pressed') === 'true'));
  }
})();
