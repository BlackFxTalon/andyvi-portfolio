/* Page transitions: cover on link click, open after the next page loads. */
(function () {
  var d = document, root = d.documentElement, KEY = 'pt36';
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  var el = null, busy = false;
  function build(label) {
    var n = d.createElement('div');
    n.id = 'pt';
    n.setAttribute('aria-hidden', 'true');
    n.innerHTML = '<div class="pt-half pt-top"></div><div class="pt-half pt-bot"></div>' +
      '<div class="pt-wrap"><div class="pt-seam"></div></div>' +
      '<div class="pt-label"><span>Прокладка маршрута</span><b></b><i></i></div>';
    n.querySelector('b').textContent = label;
    return n;
  }
  function route(url) {
    var base = root.getAttribute('data-base-path') || '';
    var p = url.pathname;
    if (base && p.indexOf(base) === 0) p = p.slice(base.length);
    p = p.replace(/index\.html$/, '').replace(/\/$/, '') || '/';
    return '→ ' + p;
  }
  // Arrival: the previous page left a flag, so start covered and open once loaded.
  var flag = null;
  try { flag = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch (e) {}
  if (flag && Date.now() - flag.t < 6000) {
    el = build(flag.l);
    el.className = 'pt-instant is-on';
    root.appendChild(el);
    var opened = false;
    var open = function () {
      if (opened) return; opened = true;
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        el.classList.remove('pt-instant');
        void el.offsetWidth;
        el.classList.remove('is-on');
        setTimeout(function () { if (el && el.parentNode) el.parentNode.removeChild(el); el = null; }, 900);
      }); });
    };
    if (d.readyState === 'complete') setTimeout(open, 80);
    else addEventListener('load', function () { setTimeout(open, 80); });
    setTimeout(open, 2500);
  }
  function leave(url) {
    if (busy) return; busy = true;
    var label = route(url);
    try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), l: label })); } catch (e) {}
    if (el && el.parentNode) el.parentNode.removeChild(el);
    el = build(label);
    root.appendChild(el);
    void el.offsetWidth;
    el.classList.add('is-on');
    setTimeout(function () { location.href = url.href; }, 620);
    setTimeout(function () { if (busy && el) { el.classList.remove('is-on'); busy = false; } }, 5000);
  }
  d.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var url;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return;
    if (url.pathname === location.pathname && url.search === location.search) return;
    e.preventDefault();
    leave(url);
  });
  addEventListener('pageshow', function (e) {
    if (e.persisted && el) { el.classList.remove('is-on'); busy = false; }
    else if (e.persisted) busy = false;
  });
})();
