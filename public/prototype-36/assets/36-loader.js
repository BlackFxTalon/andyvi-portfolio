/* Загрузочный экран 36 («Трассировка»). Ведёт прогресс в --p (0..1), графика считается в 36-loader-core.css.
   data-wait: «fonts» ждёт шрифты, «fonts scene» ещё и готовность WebGL-сцены; пока они не готовы, прогресс стоит на 50-75%.
   data-once показывает экран один раз в этом браузере: флаг ld36 хранится в localStorage (повтор по ?loader). Пока экран виден, страница под ним inert,
   а вступление сцены стоит на месте: оно смотрит на window.__loader.state. По завершении уходит событие loader:done. */
(() => {
  const root = document.documentElement;
  const loader = document.getElementById('loader');
  if (!loader) return;
  const outputs = loader.querySelectorAll('output');
  const stageEl = loader.querySelector('.ld-stage');
  const live = loader.querySelector('.sr');
  const stages = (loader.dataset.stages || '').split('|').filter(Boolean);
  const wait = new Set((loader.dataset.wait || 'fonts').split(/\s+/));
  const once = 'once' in loader.dataset;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const DURATION = Number(loader.dataset.duration) || 2800;
  const state = window.__loader = {state: 'loading', p: 0, runs: 0, tasks: {}};
  let raf = 0, failsafe = 0, hideTimer = 0, finishTimer = 0, lastStage = -1, tasks = {}, inerted = [];

  if (root.classList.contains('ld-skip')) {
    state.state = 'done';
    state.p = 1;
    loader.hidden = true;
    root.classList.add('ld-ready');
    return;
  }

  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const paint = p => {
    state.p = p;
    loader.style.setProperty('--p', p.toFixed(4));
    const text = `${Math.round(p * 100)}%`;
    for (const out of outputs) out.textContent = text;
    if (stageEl && stages.length) {
      const index = Math.min(stages.length - 1, Math.floor(p * stages.length));
      if (index !== lastStage) { lastStage = index; stageEl.textContent = stages[index]; }
    }
  };
  const covered = () => [...document.body.children].filter(el => el !== loader && !/^(script|style|svg)$/i.test(el.tagName));
  const release = () => { for (const el of inerted) el.inert = false; inerted = []; };
  const finish = () => {
    if (state.state === 'done') return;
    cancelAnimationFrame(raf);
    clearTimeout(failsafe);
    clearTimeout(finishTimer);
    paint(1);
    state.state = 'done';
    release();
    loader.classList.add('is-done');
    root.classList.add('ld-ready');
    if (live) live.textContent = 'Страница загружена';
    if (once) { try { localStorage.setItem('ld36', '1'); } catch {} }
    hideTimer = setTimeout(() => { loader.hidden = true; }, 700);
    window.dispatchEvent(new Event('loader:done'));
  };
  const start = () => {
    state.runs += 1;
    state.state = 'loading';
    lastStage = -1;
    clearTimeout(hideTimer);
    clearTimeout(finishTimer);
    tasks = {fonts: false, scene: !wait.has('scene')};
    state.tasks = tasks;
    loader.hidden = false;
    loader.classList.remove('is-done');
    root.classList.remove('ld-ready');
    release();
    inerted = covered().filter(el => !el.inert);
    for (const el of inerted) el.inert = true;
    if (live) live.textContent = 'Загрузка';
    paint(0);
    if (reduce.matches) { paint(1); finishTimer = setTimeout(finish, 300); return; }
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(() => { tasks.fonts = true; }));
    void loader.offsetWidth;
    const t0 = performance.now();
    let last = t0, p = 0, closing = false;
    const tick = now => {
      const dt = Math.min(.05, (now - last) / 1000);
      last = now;
      if (!tasks.scene && (root.dataset.gl === 'ready' || root.dataset.gl === 'failed')) tasks.scene = true;
      const cap = .5 + (tasks.fonts ? .25 : 0) + (tasks.scene ? .25 : 0);
      p = Math.min(ease(Math.min(1, (now - t0) / DURATION)), cap, p + dt * 1.1);
      paint(p);
      if (p >= 1) {
        if (!closing) { closing = true; finishTimer = setTimeout(finish, 280); }
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    failsafe = setTimeout(finish, DURATION + 4500);
  };
  document.querySelector('button.replay')?.addEventListener('click', () => { cancelAnimationFrame(raf); clearTimeout(failsafe); start(); });
  start();
})();
