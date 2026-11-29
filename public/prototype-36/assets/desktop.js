/* Standalone window manager. All operations are local; no shell or message API. */
(() => {
  'use strict';
  const desktop = document.querySelector('#desktop');
  const windows = [...desktop.querySelectorAll('.window')];
  const initial = new Map(windows.map(win => [win, {style: win.getAttribute('style'), hidden: win.hidden}]));
  const status = document.querySelector('#desktop-status');
  let layer = 1;
  document.documentElement.classList.add('js');

  const dockButton = id => document.querySelector(`[data-open="${id}"]`);
  const title = win => win.querySelector('h2').textContent.trim();
  function activate(win) {
    windows.forEach(item => item.classList.toggle('is-active', item === win));
    win.style.zIndex = String(++layer);
  }
  function announce(message) { status.textContent = message; }
  function show(win, focus = true) {
    if (win.hidden) { win.hidden = false; win.classList.add('revealed'); }
    dockButton(win.id).setAttribute('aria-pressed', 'true');
    activate(win);
    if (focus) win.querySelector('.drag-handle').focus({preventScroll:true});
    announce(`Открыто окно «${title(win)}».`);
  }
  function hide(win) {
    win.hidden = true;
    dockButton(win.id).setAttribute('aria-pressed', 'false');
    dockButton(win.id).focus({preventScroll:true});
    announce(`Окно «${title(win)}» скрыто. Вернуть его можно на нижней панели.`);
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
    win.querySelector('[data-action="maximize"]').setAttribute('aria-label', `${expanded ? 'Восстановить размер' : 'Развернуть'}: ${title(win)}`);
    activate(win);
    announce(`Окно «${title(win)}»: ${expanded ? 'развёрнуто' : 'исходный размер'}.`);
  }
  function move(win, x, y) {
    const nextX = Math.max(12, Math.min(desktop.clientWidth - win.offsetWidth - 12, x));
    const nextY = Math.max(12, Math.min(desktop.clientHeight - win.offsetHeight - 12, y));
    win.style.setProperty('--x', `${nextX}px`);
    win.style.setProperty('--y', `${nextY}px`);
  }
  // A keyboard user must never land on a primary action behind a moved window.
  document.querySelector('.intro').addEventListener('focusin', event => {
    const target = event.target.getBoundingClientRect();
    let restored = false;
    windows.filter(win => !win.hidden).forEach(win => {
      const rect = win.getBoundingClientRect();
      if (rect.left < target.right && rect.right > target.left && rect.top < target.bottom && rect.bottom > target.top) {
        win.setAttribute('style', initial.get(win).style);
        win.classList.remove('is-maximized','is-active','is-dragging');
        delete win.dataset.savedStyle;
        win.querySelector('[data-action="maximize"]').setAttribute('aria-label', `Развернуть: ${title(win)}`);
        restored = true;
      }
    });
    if (restored) announce('Расположение перекрывающих окон восстановлено, чтобы показать выбранную ссылку.');
  });
  windows.forEach(win => {
    win.addEventListener('pointerdown', () => activate(win));
    win.addEventListener('focusin', () => activate(win));
    win.addEventListener('animationend', () => win.classList.remove('revealed'));
    win.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', () => button.dataset.action === 'maximize' ? maximize(win) : hide(win)));
    win.addEventListener('keydown', event => {
      if (event.key === 'Escape' && win.classList.contains('is-maximized')) { maximize(win); event.preventDefault(); }
    });
    const handle = win.querySelector('.drag-handle');
    let drag = null;
    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0 || win.classList.contains('is-maximized')) return;
      drag = {x:event.clientX, y:event.clientY, left:win.offsetLeft, top:win.offsetTop};
      handle.setPointerCapture(event.pointerId);
      win.classList.add('is-dragging');
    });
    handle.addEventListener('pointermove', event => { if (drag) move(win, drag.left + event.clientX - drag.x, drag.top + event.clientY - drag.y); });
    const stop = () => { drag = null; win.classList.remove('is-dragging'); };
    handle.addEventListener('pointerup', stop); handle.addEventListener('pointercancel', stop); handle.addEventListener('lostpointercapture', stop);
    handle.addEventListener('keydown', event => {
      const deltas = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
      if (!deltas[event.key] || win.classList.contains('is-maximized')) return;
      event.preventDefault(); const [dx,dy] = deltas[event.key], step = event.shiftKey ? 48 : 16;
      move(win, win.offsetLeft + dx*step, win.offsetTop + dy*step);
      announce(`«${title(win)}»: позиция ${win.offsetLeft}, ${win.offsetTop}.`);
    });
  });
  document.querySelectorAll('[data-open]').forEach(button => button.addEventListener('click', () => show(document.getElementById(button.dataset.open))));
  document.querySelector('#reset').addEventListener('click', () => {
    windows.forEach(win => {
      const original = initial.get(win);
      win.setAttribute('style', original.style); win.hidden = original.hidden;
      win.classList.remove('is-maximized','is-active','is-dragging','revealed');
      delete win.dataset.savedStyle;
      win.querySelector('[data-action="maximize"]').setAttribute('aria-label', `Развернуть: ${title(win)}`);
      dockButton(win.id).setAttribute('aria-pressed', String(!win.hidden));
    }); layer = 1;
    announce('Исходное расположение окон восстановлено.');
  });
  const projects = {
    interno: {name:'Интерно', description:'Каталог товаров для сна · Nuxt', image:'interno-home.jpg', path:'interno', board:true},
    enterplan: {name:'EnterPlan', description:'ERP: товары, остатки и маркетплейсы · Vue', image:'enterplan-products.jpg', path:'enterplan', board:true},
    avito: {name:'AI Avito Admin', description:'Внутренний сервис автоматизации · в разработке', image:'ai-avito-admin-playground.png', path:'ai-avito-admin', board:false}
  };
  document.querySelectorAll('[data-project]').forEach(button => button.addEventListener('click', () => {
    const project = projects[button.dataset.project];
    document.querySelectorAll('[data-project]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    const img = document.querySelector('#project-image');
    img.src = `assets/${project.image}`; img.alt = `${project.name} — ${project.description}`; img.classList.toggle('board-image',project.board);
    document.querySelector('#project-name').textContent = project.name;
    document.querySelector('#project-description').textContent = project.description;
    ['#project-preview','#project-link'].forEach(selector => document.querySelector(selector).href = `https://andyvi.ru/works/${project.path}`);
    document.querySelector('#project-preview').setAttribute('aria-label', `Открыть кейс ${project.name}`);
    announce(`Выбран проект ${project.name}.`);
  }));
  const output = document.querySelector('#terminal-output');
  const input = document.querySelector('#terminal-input');
  function print(text) { const line = document.createElement('p'); line.textContent = text; output.append(line); while(output.children.length > 20) output.firstElementChild.remove(); output.scrollTop = output.scrollHeight; }
  document.querySelector('#terminal-form').addEventListener('submit', event => {
    event.preventDefault(); const command = input.value.trim().toLowerCase(); if (!command) return;
    input.value = '';
    if (command === 'clear') { output.replaceChildren(); return; }
    print(`› ${command}`);
    if (command === 'help') print('projects — проекты; contact — контакты; clear — очистить.');
    else if (command === 'projects' || command === 'contact') {
      show(document.getElementById(command), false);
      print(command === 'projects' ? 'Окно проектов открыто.' : 'Контакты открыты. Выберите Telegram или почту.');
    } else print('Неизвестная команда. Введите help.');
  });
})();
