(() => {
  const controls = document.getElementById('project-filters');
  const grid = document.getElementById('project-grid');
  const count = document.getElementById('project-count');
  const empty = document.getElementById('project-empty');
  const reset = document.getElementById('project-reset');
  const clear = document.getElementById('project-clear');
  const query = controls.elements.namedItem('query');
  const category = controls.elements.namedItem('category');
  const sort = controls.elements.namedItem('sort');
  const normalize = value => value.normalize('NFKC').toLocaleLowerCase('ru').replaceAll('ё', 'е').trim().replace(/\s+/g, ' ');
  const collator = new Intl.Collator('ru', {numeric: true, sensitivity: 'base'});
  const cards = [...grid.children].map(card => {
    const fields = card.querySelectorAll('.project-type,h3,.project-summary,.project-tag');
    const tags = new Map([...card.querySelectorAll('.project-tag')].map(tag => [tag.dataset.category, tag]));
    return {card, tags, title: card.querySelector('h3').textContent,
      text: normalize([...fields].map(node => node.textContent).join(' ') + ' ' + card.dataset.search)};
  });
  let appliedSort = 'selected';
  let ready = false;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = 'cubic-bezier(.2,.7,.2,1)';
  const settle = () => {
    grid.querySelectorAll('[data-ghost]').forEach(ghost => ghost.remove());
    for (const {card} of cards) {
      card.getAnimations().forEach(animation => animation.cancel());
      card.classList.remove('is-entering');
    }
  };
  const snapshot = () => {
    const origin = grid.getBoundingClientRect();
    return {origin, rects: new Map(cards.filter(({card}) => !card.hidden).map(({card}) => [card, card.getBoundingClientRect()]))};
  };
  const animate = before => {
    let order = 0;
    for (const {card} of cards) {
      const from = before.rects.get(card);
      if (card.hidden) {
        if (!from || grid.hidden) continue;
        const ghost = card.cloneNode(true);
        ghost.hidden = false;
        ghost.inert = true;
        ghost.dataset.ghost = '';
        ghost.setAttribute('aria-hidden', 'true');
        Object.assign(ghost.style, {position: 'absolute', margin: '0', pointerEvents: 'none', zIndex: '2',
          left: `${from.left - before.origin.left}px`, top: `${from.top - before.origin.top}px`, width: `${from.width}px`, height: `${from.height}px`});
        grid.append(ghost);
        ghost.animate([{opacity: 1, transform: 'none', filter: 'none'}, {opacity: 0, transform: 'translateY(-10px) scale(.96)', filter: 'brightness(1.6) saturate(.6)'}],
          {duration: 240, easing: 'ease-in', fill: 'forwards'}).finished.then(() => ghost.remove(), () => ghost.remove());
        continue;
      }
      const to = card.getBoundingClientRect();
      const delay = Math.min(order++ * 45, 360);
      if (from) {
        const dx = from.left - to.left;
        const dy = from.top - to.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
        card.animate([{transform: `translate(${dx}px,${dy}px)`}, {transform: 'none'}], {duration: 520, delay: Math.min(delay, 200), easing: EASE, fill: 'backwards'});
      } else {
        card.style.setProperty('--d', `${delay}ms`);
        card.classList.add('is-entering');
        card.animate([{opacity: 0, transform: 'translateY(18px) scale(.97)', clipPath: 'inset(0 0 100% 0)'}, {opacity: 1, transform: 'none', clipPath: 'inset(0 0 0 0)'}],
          {duration: 520, delay, easing: EASE, fill: 'backwards'}).finished.then(() => card.classList.remove('is-entering'), () => card.classList.remove('is-entering'));
      }
    }
  };
  let stateKey = '';
  const render = () => {
    const key = JSON.stringify([normalize(query.value), category.value, sort.value]);
    if (ready && key === stateKey) return;
    stateKey = key;
    const play = ready && !motion.matches && !grid.hidden;
    if (ready) settle();
    const before = play ? snapshot() : null;
    const needle = normalize(query.value);
    if (sort.value !== appliedSort) {
      const sorted = sort.value === 'selected' ? cards : [...cards].sort((a, b) =>
        (sort.value === 'title-desc' ? -1 : 1) * collator.compare(a.title, b.title));
      grid.append(...sorted.map(({card}) => card));
      appliedSort = sort.value;
    }
    let visible = 0;
    const selected = category.value;
    for (const item of cards) {
      const match = (selected === 'all' || item.tags.has(selected)) && item.text.includes(needle);
      item.card.hidden = !match;
      for (const [key, tag] of item.tags) tag.classList.toggle('is-selected', key === selected);
      visible += Number(match);
    }
    count.textContent = `${visible} из ${cards.length}`;
    empty.hidden = visible !== 0;
    grid.hidden = visible === 0;
    reset.disabled = !query.value && category.value === 'all' && sort.value === 'selected';
    if (before && !grid.hidden) animate(before);
    if (ready && !motion.matches) count.animate([{color: '#fff', textShadow: '0 0 10px #efa97c'}, {}], {duration: 600, easing: 'ease-out'});
  };
  controls.addEventListener('submit', event => event.preventDefault());
  controls.addEventListener('input', render);
  controls.addEventListener('change', render);
  controls.addEventListener('reset', event => {
    event.preventDefault();
    query.value = query.defaultValue;
    category.value = 'all';
    sort.value = 'selected';
    render();
  });
  clear.addEventListener('click', () => {
    controls.reset();
    const filterWindow = controls.closest('.win-ctl');
    const filterMin = filterWindow.querySelector('[data-action=minimize]');
    if (filterWindow.classList.contains('is-collapsed')) filterMin.click();
    const catalog = grid.closest('.win-ctl');
    const target = catalog.classList.contains('is-maximized') ? catalog.querySelector('[data-action=maximize]') : query;
    target.focus();
  });
  controls.hidden = false;
  render();
  ready = true;
})();
