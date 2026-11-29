/* Внутренние страницы 36: вход после первого кадра сцены и кнопка паузы анимации. Оболочки и сети нет. */
(() => {
  const root = document.documentElement;
  const enter = () => root.classList.add('in');
  window.addEventListener('wall:intro', enter, {once: true});
  setTimeout(enter, 4000);

  const btn = document.getElementById('motion');
  if (!btn) return;
  const label = btn.querySelector('span');
  const icon = btn.querySelector('use');
  const set = on => {
    btn.setAttribute('aria-pressed', String(!on));
    label.textContent = on ? 'Остановить анимацию' : 'Включить анимацию';
    icon.setAttribute('href', on ? '#pause' : '#play');
    window.dispatchEvent(new CustomEvent('wall:motion', {detail: {on}}));
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) set(false);
  btn.addEventListener('click', () => set(btn.getAttribute('aria-pressed') === 'true'));
})();
