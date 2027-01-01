// Shared by every page. Loaded in the head without defer, because 'pagereveal' fires before the page's first paint.
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, mouse = matchMedia('(hover:hover)');

// Chrome may build a page ahead of the click: hold videos and timers until it is really on screen
const onScreen = f => document.prerendering ? document.addEventListener('prerenderingchange', f, { once: true }) : f();

/* ---------- page change: a panel on Home grows into its project's page, and shrinks back ---------- */
// the file name without .html; Home is ''
const key = url => new URL(url).pathname.split('/').pop().replace(/\.html$/, '').replace(/^index$/, '');
const here = key(location.href);
const store = {
  get() { try { return JSON.parse(sessionStorage.vt || 'null') } catch { return null } },
  set(v) { try { sessionStorage.vt = JSON.stringify(v) } catch {} }
};
const homePanel = page => $(`.panel[data-page="${page}"]`);
const seen = e => { const r = e?.getBoundingClientRect(); return !!r && r.bottom > 0 && r.top < innerHeight };
// a preview video plays over its first frame; only the size this screen needs is loaded, and none with reduced motion
const film = panel => {
  let v = panel.querySelector('video');
  if (v || calm) return v;
  v = document.createElement('video');
  v.muted = v.loop = v.playsInline = true;
  v.preload = 'auto';
  v.src = `${panel.dataset.video}-${matchMedia('(max-width:800px)').matches ? 'narrow' : 'wide'}.mp4`;
  panel.append(v);
  return v;
};
const play = v => v?.play().catch(() => {}); // a phone saving power may refuse; the picture stays
// what a playing video shows right now, so the next page can hold that picture until its own copy gets there
const still = v => {
  if (!v || v.readyState < 2 || !v.currentTime) return {};
  const c = document.createElement('canvas'), w = Math.min(v.videoWidth, 1280);
  c.width = w; c.height = w * v.videoHeight / v.videoWidth;
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  return { time: v.currentTime, frame: c.toDataURL('image/jpeg', .8) };
};
const carryOn = (panel, { time, frame }) => {
  const v = film(panel);
  if (!v) return;
  if (frame) {
    const img = new Image();
    img.alt = ''; img.src = frame;
    panel.append(img);
    v.addEventListener('timeupdate', function there() {
      if (v.seeking || v.readyState < 3 || v.currentTime < time) return;
      img.remove(); v.removeEventListener('timeupdate', there);
    });
    v.currentTime = time;
  }
  play(v);
};
const name = (panel, art) => {
  panel.style.viewTransitionName = 'panel';
  const a = panel.querySelector('.art');
  if (art && a) a.style.viewTransitionName = 'art';
};
const clear = () => {
  $$('.panel,.art,.head').forEach(e => e.style.viewTransitionName = '');
  for (const k of ['vt', 'site', 'swap']) delete root.dataset[k];
};

let clicked = null;
addEventListener('click', e => { clicked = e.target.closest('a') }, true);

// leaving a page: name the panel that moves, and tell the next page what is coming
addEventListener('pageswap', e => {
  if (!e.viewTransition || !e.activation) return;
  const to = key(e.activation.entry.url), last = store.get();
  let panel, page, dir, swap;
  if (!here) {
    dir = 'in'; page = to;
    const from = clicked && (clicked.closest('.panel') || clicked.closest('.feat')?.querySelector('.panel') || (clicked.closest('.intro') && $('.hero')));
    panel = from || homePanel(to);
    swap = panel === $('.hero');
  } else if (!to) {
    dir = 'out'; page = here; panel = $('.big');
    swap = last?.page === here && last.swap;
    // the live site or video steps aside so its picture can shrink back home
    $$('.big iframe').forEach(f => f.style.display = 'none');
  }
  if (!seen(panel)) return store.set(null);
  name(panel, !swap);
  store.set({ dir, page, swap, ...still(panel.querySelector('video')) });
});

// arriving: name the matching panel here, so the browser moves one into the other
addEventListener('pagereveal', e => {
  const s = store.get();
  clear();
  if (!e.viewTransition || !s || (s.dir === 'in' ? s.page !== here : here)) return;
  const panel = s.dir === 'in' ? $('.big') : s.swap ? $('.hero') : homePanel(s.page);
  if (!seen(panel)) return;
  name(panel, !s.swap);
  if (s.dir === 'in') $('.head').style.viewTransitionName = 'title';
  root.dataset.vt = s.dir;
  if (s.swap) root.dataset.swap = '';
  else if (panel.classList.contains('site')) root.dataset.site = '';
  if (panel.dataset.video) carryOn(panel, s);
  e.viewTransition.finished.finally(clear);
});
// a page kept in memory comes back with its live site or video showing again
addEventListener('pageshow', e => { if (e.persisted) $$('.big iframe').forEach(f => f.style.display = '') });

// first visit to Home: the sentence, panel and photo rise in
if (!here && !calm && !location.hash && !document.referrer.startsWith(location.origin)) {
  root.classList.add('first');
  setTimeout(() => root.classList.remove('first'), 1100);
}

// Chrome gets pages ready by itself (the speculationrules in each head; Home builds all its project pages up front).
// A setting, an ad blocker or a low battery can stop that, other browsers don't do it, and GitHub's files go out of date after
// ten minutes, which would make the next click wait. So keep the pages and shared files fresh in the browser's cache too.
const warm = () => {
  if (document.hidden || document.prerendering) return;
  const pages = $$('a[href]').filter(a => a.origin === location.origin && !a.pathname.endsWith('.pdf')).map(a => a.origin + a.pathname);
  const files = performance.getEntriesByType('resource').map(r => r.name).filter(u => u.startsWith(location.origin) && !u.endsWith('.mp4'));
  new Set([...pages, ...files]).forEach(u => fetch(u, { priority: 'low' }).catch(() => {}));
};
onScreen(() => document.readyState === 'complete' ? warm() : addEventListener('load', warm));
setInterval(warm, 240000);
addEventListener('visibilitychange', warm);
// back from the browser's memory, the pages it had ready are gone: ask for them again
addEventListener('pageshow', e => {
  if (!e.persisted) return;
  const old = $('script[type=speculationrules]'), s = document.createElement('script');
  s.type = old.type; s.textContent = old.textContent;
  old.replaceWith(s);
});

addEventListener('DOMContentLoaded', () => {
  /* ---------- header ---------- */
  const head = $('header'), ct = $('.ct');
  let last = scrollY;
  addEventListener('scroll', () => {
    const y = Math.max(0, scrollY), d = y - last;
    if (y < 80) head.classList.remove('away');
    else if (Math.abs(d) < 6) return;
    else head.classList.toggle('away', d > 0);
    last = y;
  }, { passive: true });
  // the line draws in under the first link you point at, slides to the next, and rests on the page you are on
  const nav = $('nav'), on = nav.querySelector('[aria-current]');
  const put = (x, w) => { nav.style.setProperty('--x', x + 'px'); nav.style.setProperty('--w', w + 'px') };
  const under = a => {
    if (!nav.classList.contains('line')) { nav.classList.remove('slide'); put(a.offsetLeft, 0); getComputedStyle(nav, '::after').width }
    nav.classList.add('line', 'slide');
    put(a.offsetLeft, a.offsetWidth);
  };
  const rest = () => on ? under(on) : nav.classList.remove('line');
  // placed without moving, on arrival and whenever the links shift
  const settle = () => { if (on) { nav.classList.remove('slide'); nav.classList.add('line'); put(on.offsetLeft, on.offsetWidth) } else rest() };
  nav.querySelectorAll(':scope>a').forEach(a => a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') under(a) }));
  nav.addEventListener('pointerleave', rest);
  ct.addEventListener('pointerenter', rest);
  settle();
  document.fonts.ready.then(settle);
  addEventListener('resize', settle);
  addEventListener('pageshow', e => { if (e.persisted) settle() });
  // a mouse opens Contact by pointing, so its click must not shut it; touch and keyboard still toggle
  ct.addEventListener('mouseenter', () => { if (mouse.matches) ct.open = true });
  ct.addEventListener('mouseleave', () => { if (mouse.matches) ct.open = false });
  ct.firstElementChild.addEventListener('click', e => { if (e.detail && mouse.matches) e.preventDefault() });
  addEventListener('click', e => { if (!ct.contains(e.target)) ct.open = false });
  // your name goes back to where you were on Home, if that is where you came from
  head.firstElementChild.addEventListener('click', e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || !here || !self.navigation?.canGoBack) return;
    const before = navigation.entries()[navigation.currentEntry.index - 1];
    if (before && key(before.url) === '') { e.preventDefault(); navigation.back() }
  });

  /* ---------- footer ---------- */
  $('#copy').addEventListener('click', e => {
    const b = e.currentTarget, say = t => { b.textContent = t; setTimeout(() => b.textContent = 'Copy', 1600) };
    navigator.clipboard.writeText('adammhannigan@gmail.com').then(() => say('Copied'), () => say('Press the address'));
  });

  /* ---------- Home ---------- */
  // each site video starts from the top as soon as it comes into view, and rewinds once it is off
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { const v = film(e.target); if (e.intersectionRatio >= .2) play(v) }
    else { const v = e.target.querySelector('video'); if (v) { v.pause(); v.currentTime = 0 } }
  }), { threshold: [0, .2] });
  $$('.sec [data-video]').forEach(p => io.observe(p));
  // and is loaded before you get there
  onScreen(() => $$('.sec [data-video]').forEach(film));

  // Lately opens on hover with a mouse, on tap or Enter otherwise
  const row = li => $$('.lately li').forEach(l => { l.classList.toggle('open', l === li); l.firstElementChild.setAttribute('aria-expanded', l === li) });
  $$('.lately li').forEach(li => {
    li.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') row(li) });
    li.firstElementChild.addEventListener('click', e => row(li.classList.contains('open') && e.pointerType !== 'mouse' ? null : li));
  });
  $('.lately')?.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') row(null) });

  /* ---------- project pages ---------- */
  const top = $('.big[data-video]');
  if (top) onScreen(() => play(film(top)));
  // graphs grow once, when they are scrolled to
  const grow = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.replace('wait', 'grow'); grow.unobserve(e.target) } }), { threshold: .4 });
  if (!calm) $$('.graph').forEach(g => { g.classList.add('wait'); grow.observe(g) });
});
