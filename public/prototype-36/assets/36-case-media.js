import BiggerPicture from './vendor/bigger-picture-1.1.20/bigger-picture.min.mjs';

const viewer = BiggerPicture({target: document.body});
const controlLabels = {'.bp-x': 'Закрыть', '.bp-prev': 'Предыдущий кадр', '.bp-next': 'Следующий кадр'};

function enableThumbDrag(strip) {
  let gesture;
  const updateOverflow = () => strip.classList.toggle('is-scrollable', strip.scrollWidth > strip.clientWidth);
  new ResizeObserver(updateOverflow).observe(strip);

  strip.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || !strip.classList.contains('is-scrollable')) return;
    if (event.clientY >= strip.getBoundingClientRect().top + strip.clientHeight) return; // Native scrollbar.
    gesture = {id: event.pointerId, x: event.clientX, left: strip.scrollLeft};
  });
  strip.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const delta = event.clientX - gesture.x;
    if (!strip.hasPointerCapture(gesture.id)) {
      if (Math.abs(delta) < 5) return;
      // Capturing on the strip also keeps the drag's click off the thumbnail button.
      strip.setPointerCapture(gesture.id);
      strip.classList.add('is-dragging');
    }
    strip.scrollLeft = gesture.left - delta;
  });
  strip.addEventListener('pointerleave', () => {
    if (gesture && !strip.hasPointerCapture(gesture.id)) gesture = undefined;
  });
  const finish = event => {
    if (gesture?.id !== event.pointerId) return;
    gesture = undefined;
    strip.classList.remove('is-dragging');
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) strip.addEventListener(type, finish);
}

for (const gallery of document.querySelectorAll('[data-case-gallery]')) {
  const frames = [...gallery.querySelectorAll('[data-gallery-frame]')];
  const items = frames.map(frame => {
    const image = frame.querySelector('img');
    const caption = frame.querySelector('.case-caption > span').innerHTML;
    return {img: image.src, alt: image.alt, width: Number(image.getAttribute('width')),
      height: Number(image.getAttribute('height')), caption};
  });
  const openViewer = (position, trigger) => {
    trigger.focus({preventScroll: true});
    viewer.open({
      items: items.map(item => ({...item})), // Bigger Picture attaches state to its items.
      position,
      scale: .9,
      onOpen(panel) {
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.setAttribute('aria-label', 'Экраны проекта');
        for (const [selector, label] of Object.entries(controlLabels)) {
          const control = panel.querySelector(selector);
          if (!control) continue;
          control.setAttribute('aria-label', label);
          control.title = label;
        }
        panel.querySelector('.bp-x')?.focus({preventScroll: true});
      },
    });
  };

  let current = 0;
  gallery.addEventListener('click', event => {
    const link = event.target.closest('a[data-case-zoom]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const frame = link.closest('[data-gallery-frame]');
    openViewer(frame ? frames.indexOf(frame) : current, link);
    event.preventDefault();
  });

  const enhanced = gallery.querySelector('.case-gallery-enhanced');
  if (!enhanced) continue;
  const mount = enhanced.querySelector('.case-inline-viewport');
  const enlarge = enhanced.querySelector('.case-original');
  const caption = enhanced.querySelector('.case-caption > span');
  const tabs = [...enhanced.querySelectorAll('[data-gallery-select]')];
  const live = enhanced.querySelector('.case-gallery-count');
  const strip = enhanced.querySelector('.case-thumbs');
  let focusThumb = false;
  const sync = (_panel, item) => {
    if (!item) return;
    current = item.i;
    caption.innerHTML = items[current].caption;
    enlarge.href = items[current].img;
    live.textContent = `${current + 1} / ${items.length}`;
    tabs.forEach((tab, index) => {
      tab.setAttribute('aria-pressed', String(index === current));
      tab.tabIndex = index === current ? 0 : -1;
    });
    const active = tabs[current].getBoundingClientRect();
    const bounds = strip.getBoundingClientRect();
    strip.scrollLeft += Math.min(0, active.left - bounds.left) + Math.max(0, active.right - bounds.right);
    if (focusThumb || tabs.includes(document.activeElement)) tabs[current].focus({preventScroll: true});
    focusThumb = false;
  };
  enhanced.hidden = false;
  const slider = BiggerPicture({target: mount});
  slider.open({
    items: items.map(({caption, ...item}) => item),
    inline: true,
    noClose: true,
    intro: 'fadeup',
    scale: 1,
    maxZoom: 1,
    onOpen(panel, item) {
      panel.querySelector('.bp-controls')?.setAttribute('hidden', '');
      gallery.querySelector('.case-gallery-fallback').hidden = true;
      sync(panel, item);
    },
    onUpdate: sync,
    onImageClick(_panel, item) {
      openViewer(item.i, enlarge);
      return true;
    },
  });
  enableThumbDrag(strip);
  const wrappedIndex = offset => (current + offset + items.length) % items.length;
  enhanced.querySelector('[data-gallery-prev]').addEventListener('click', () => slider.setPosition(wrappedIndex(-1)));
  enhanced.querySelector('[data-gallery-next]').addEventListener('click', () => slider.setPosition(wrappedIndex(1)));
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => slider.setPosition(index));
    tab.addEventListener('keydown', event => {
      const target = {ArrowLeft: (current + items.length - 1) % items.length, ArrowRight: (current + 1) % items.length, Home: 0, End: items.length - 1}[event.key];
      if (target === undefined) return;
      event.preventDefault();
      if (target === current) return;
      focusThumb = true;
      slider.setPosition(target);
    });
  });
}
