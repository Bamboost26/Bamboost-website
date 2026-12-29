// The navigation (styles.css, "Floating navigation").
//
// On the hero the full header shows. Once the hero has scrolled away the header
// keeps only its logo at the top left, and a compact bar rises at the bottom
// centre of the screen: Menu and the Free Growth Audit link. Scrolling back into the
// hero brings the header back. The header only fades (it is never moved), so
// the sections that measure it (js/principles-motion.js, js/about.js,
// js/impact.js and others) keep their layout.
//
// The bar turns off-white over dark backgrounds and forest green over light
// ones: it looks at what is painted behind its middle.
//
// Menu (in the bar, or the header's menu button on small screens) opens a full
// screen menu: the rest of the page is made inert, scrolling stops, focus moves
// in, and Escape, the same button or a link closes it again.
(() => {
  const root = document.documentElement;
  const header = document.getElementById('top-bar');
  // The homepage hero, or an inner page's opening section.
  const hero = document.querySelector('[data-nav-hero]') || document.getElementById('home');
  const innerPage = document.body.classList.contains('inner-page');
  const bar = document.querySelector('.fnav');
  const menu = document.getElementById('site-menu');
  if (!header || !bar || !menu) return;
  const barButton = bar.querySelector('.fnav-menu');
  const barLabel = bar.querySelector('.fnav-menu-label');
  const headerButton = header.querySelector('.menu-toggle');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');

  let floating = false;
  let open = false;
  let opener = null;

  // Header or bar --------------------------------------------------------------
  function setFloating(on, animate = true) {
    if (on === floating) return;
    floating = on;
    root.toggleAttribute('data-nav-float', on);
    refreshInert();
    if (animate && !open) fly(on);
  }
  // Past the hero only the logo stays in the header; the rest is put away.
  const headerRest = [...header.children].filter(el => !el.classList.contains('logo'));
  function refreshInert() {
    header.inert = open;
    headerRest.forEach(el => { el.inert = floating; });
    bar.inert = !floating && !open;
  }
  function place(animate = true) {
    const past = hero ? hero.getBoundingClientRect().bottom <= header.offsetHeight : true;
    setFloating(past, animate);
  }

  // On desktops the bar sits at the top right, in the place of the header's
  // Free Growth Audit pill (styles.css); elsewhere at the bottom centre.
  const desktop = matchMedia('(min-width: 62.5rem)');
  function alignBar() {
    const pill = header.querySelector('.btn-pill');
    if (!desktop.matches || !pill) return;
    // The pill keeps its place even while hidden (the header only fades).
    const s = pill.getBoundingClientRect();
    if (!s.width) return;
    bar.style.setProperty('--fn-top', `${Math.round(s.top + (s.height - bar.offsetHeight) / 2)}px`);
    bar.style.setProperty('--fn-right', `${Math.round(root.clientWidth - s.right)}px`);
    menu.style.setProperty('--fn-top', bar.style.getPropertyValue('--fn-top'));
    menu.style.setProperty('--fn-right', bar.style.getPropertyValue('--fn-right'));
  }
  addEventListener('resize', alignBar);
  desktop.addEventListener('change', alignBar);
  document.fonts?.ready.then(alignBar);
  alignBar();

  // Where the bar sits once it is in place (it waits off screen).
  function barBox() {
    const width = bar.offsetWidth;
    const height = bar.offsetHeight;
    const cs = getComputedStyle(bar);
    if (desktop.matches) return { left: parseFloat(cs.left) || 0, top: parseFloat(cs.top) || 0, width, height };
    const bottom = parseFloat(cs.bottom) || 0;
    return { left: (root.clientWidth - width) / 2, top: innerHeight - bottom - height, width, height };
  }

  // The drop ------------------------------------------------------------------------
  // Leaving the hero, the header's Free Growth Audit pill closes into a ball,
  // falls to the bottom of the screen, squashes as it lands and opens out into
  // the bar. Coming back to the hero it plays backwards: the bar closes into
  // the ball, which rises back up into the header and becomes the pill again.
  const headerCta = header.querySelector('.btn-pill');
  const barCta = bar.querySelector('.fnav-cta');
  let flight = null;

  function land() {
    if (!flight) return;
    const { animation, ball, timer } = flight;
    flight = null;
    clearTimeout(timer);
    animation.onfinish = null;
    animation.cancel();
    ball.remove();
    bar.removeAttribute('data-flying');
    root.removeAttribute('data-nav-flying');
  }

  function fly(down) {
    land();
    // On desktops the bar is where the pill was: it simply slides in.
    if (!motion.matches || !headerCta || !barCta || desktop.matches) return;
    const s = headerCta.getBoundingClientRect();
    if (!s.width || s.bottom < 0 || s.top > innerHeight) return;

    tone();
    const t = barBox();
    const d = t.height;
    const cs = getComputedStyle(headerCta);
    // Over the dark hero the pill is only an outline: so is the ball at first.
    const outlined = lightness(cs.backgroundColor) === null;
    const pillBg = outlined ? 'transparent' : cs.backgroundColor;
    const ring = `inset 0 0 0 1px ${outlined ? cs.color : 'transparent'}`;
    const barBg = lastTone === 'dark' ? '#f7f7f2' : '#123b22';

    const ball = document.createElement('div');
    ball.className = 'fnav-ball';
    ball.setAttribute('aria-hidden', 'true');
    ball.style.cssText = `font: ${cs.fontWeight} ${cs.fontSize} / 1 ${cs.fontFamily}; color: ${cs.color};`;
    const label = document.createElement('span');
    label.className = 'fnav-ball-label';
    label.innerHTML = headerCta.innerHTML;
    ball.append(label);

    const box = (x, y, w, h) => ({ left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    // 1. The pill closes into a ball where it stands.
    const bx = s.left + s.width / 2 - d / 2;
    const by = s.top + s.height / 2 - d / 2;
    const frames = [
      { offset: 0, ...box(s.left, s.top, s.width, s.height), backgroundColor: pillBg, boxShadow: ring, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
      { offset: 0.24, ...box(bx, by, d, d), backgroundColor: barBg, boxShadow: 'inset 0 0 0 1px transparent' },
    ];
    // 2. It falls: drifting across to the bar's Free Growth Audit, down with
    //    gravity, so it travels on a curve.
    const ex = t.left + barCta.offsetLeft + barCta.offsetWidth / 2 - d / 2;
    const ey = t.top;
    const steps = 14;
    for (let i = 1; i <= steps; i += 1) {
      const k = i / steps;
      frames.push({ offset: 0.24 + 0.46 * k, ...box(bx + (ex - bx) * (1 - (1 - k) ** 2), by + (ey - by) * k * k, d, d) });
    }
    // 3. It squashes as it lands, then opens out into the bar.
    frames.push({ offset: 0.77, ...box(ex - d * 0.12, ey + d * 0.14, d * 1.24, d * 0.86), easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    frames.push({ offset: 1, ...box(t.left, t.top, t.width, t.height), backgroundColor: barBg });

    root.setAttribute('data-nav-flying', '');
    bar.setAttribute('data-flying', '');
    document.body.append(ball);
    const direction = down ? 'normal' : 'reverse';
    const duration = 1150;
    const animation = ball.animate(frames, { duration, direction, fill: 'both' });
    label.animate([{ opacity: 1 }, { opacity: 0, offset: 0.14 }, { opacity: 0 }], { duration, direction, fill: 'both' });

    flight = { animation, ball, timer: 0 };
    animation.onfinish = () => {
      // The real bar (or pill) fades in over the ball, which then goes.
      bar.removeAttribute('data-flying');
      root.removeAttribute('data-nav-flying');
      if (flight) flight.timer = setTimeout(land, 600);
    };
  }

  // Light or dark behind the bar -------------------------------------------------
  // Many surfaces here ignore the pointer (pinned covers, see-through sections),
  // so for one reading the wide ones are made hit-testable, the stack of
  // elements under the bar's middle is read, and the first that paints a solid
  // colour decides. Pictures and canvases are looked through. Only those few
  // are touched: a rule for every element restyles the whole page each time,
  // which made scrolling stutter.
  let wide = [];
  let wideAt = -Infinity;
  function findWide() {
    wideAt = performance.now();
    wide = [...document.body.querySelectorAll('*')].filter(el => el.offsetWidth >= innerWidth * 0.5);
  }
  function hitStack(x, y) {
    if (!wide.length) findWide();
    const through = wide.filter(el => getComputedStyle(el).pointerEvents === 'none');
    const before = through.map(el => [el.style.getPropertyValue('pointer-events'), el.style.getPropertyPriority('pointer-events')]);
    through.forEach(el => el.style.setProperty('pointer-events', 'auto', 'important'));
    try { return document.elementsFromPoint(x, y); } finally {
      through.forEach((el, i) => {
        if (before[i][0]) el.style.setProperty('pointer-events', ...before[i]);
        else el.style.removeProperty('pointer-events');
      });
    }
  }
  const skip = el => bar.contains(el) || menu.contains(el) || el.closest?.('.contact-float');
  const media = new Set(['IMG', 'VIDEO', 'CANVAS', 'PICTURE', 'svg', 'SVG']);

  function opacityOf(el) {
    let o = 1;
    for (let n = el; n && n !== document.body && o > 0.05; n = n.parentElement) {
      o *= parseFloat(getComputedStyle(n).opacity) || 0;
    }
    return o;
  }
  function lightness(color) {
    // rgb()/rgba() count 0 to 255; color(srgb …), which mixed colours
    // compute to, counts 0 to 1.
    const unit = color.startsWith('color(') ? 1 : 255;
    const m = color.replace(/^color\(\s*[a-z-]+/i, '').match(/[\d.]+(e-?\d+)?/gi);
    if (!m || m.length < 3) return null;
    const alpha = m.length > 3 ? parseFloat(m[3]) : 1;
    if (alpha < 0.5) return null;
    const [r, g, b] = m.slice(0, 3).map(v => {
      const c = parseFloat(v) / unit;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function backdropIsDark(at) {
    const r = barBox();
    const x = at ? at.x : r.left + r.width / 2;
    const y = at ? at.y : r.top + r.height / 2;
    for (const el of hitStack(x, y)) {
      if (skip(el) || media.has(el.tagName) || header.contains(el)) continue;
      if (el === document.documentElement) break;
      const light = lightness(getComputedStyle(el).backgroundColor);
      if (light === null) continue;
      // Only surfaces count, not the cards, bubbles and buttons on them.
      if (el.getBoundingClientRect().width < innerWidth * 0.5 || opacityOf(el) < 0.5) continue;
      return light < 0.3;
    }
    return lightness(getComputedStyle(document.body).backgroundColor) < 0.3;
  }
  let lastTone = '';
  function tone() {
    const next = open ? 'dark' : backdropIsDark() ? 'dark' : 'light';
    if (next === lastTone) return;
    lastTone = next;
    bar.setAttribute('data-backdrop', next);
  }

  // Readings: while scrolling, at most every 120ms, and now and
  // then while still (the pricing dial can turn a section green by dragging).
  let queued = false;
  let lastRead = 0;
  // On the inner pages nothing else colours the header: it turns off-white
  // over dark sections the same way the bar does (on the homepage
  // js/seo-transition.js and js/hero-motion.js look after it).
  const logo = header.querySelector('.logo');
  function headerTone() {
    if (!innerPage || !logo) return;
    const r = logo.getBoundingClientRect();
    header.toggleAttribute('data-night', backdropIsDark({ x: r.left + r.width / 2, y: r.top + r.height / 2 }));
  }

  function frame(time) {
    queued = false;
    place();
    if (time - lastRead > 120) {
      lastRead = time;
      if (floating) tone();
      headerTone();
    }
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  addEventListener('resize', () => { wide = []; });
  setInterval(() => {
    const now = performance.now();
    if (document.hidden || now - lastRead < 250) return; // scrolling: frame() reads
    if (now - wideAt > 3000) findWide(); // sections change as they come to life
    if (floating && !open) tone();
    headerTone();
  }, 500);

  // The menu ------------------------------------------------------------------------
  const outside = () => [...document.body.children].filter(el => el !== bar && el !== menu && el.tagName !== 'SCRIPT');

  function setButtons(expanded) {
    barButton.setAttribute('aria-expanded', String(expanded));
    barLabel.textContent = expanded ? 'Close' : 'Menu';
    if (headerButton) {
      headerButton.setAttribute('aria-expanded', String(expanded));
      headerButton.setAttribute('aria-label', expanded ? 'Close menu' : 'Open menu');
    }
  }

  function openMenu(from) {
    if (open) return;
    land();
    open = true;
    opener = from;
    root.setAttribute('data-menu-open', '');
    menu.setAttribute('data-open', '');
    menu.inert = false;
    outside().forEach(el => { el.inert = true; });
    refreshInert();
    setButtons(true);
    tone();
    window.lenis?.stop();
    // Focus the first link once it has started to come in.
    setTimeout(() => menu.querySelector('.sm-link')?.focus({ preventScroll: true }), motion.matches ? 220 : 0);
  }

  function closeMenu({ restore = true } = {}) {
    if (!open) return;
    open = false;
    root.removeAttribute('data-menu-open');
    menu.removeAttribute('data-open');
    menu.inert = true;
    outside().forEach(el => { el.inert = false; });
    refreshInert();
    setButtons(false);
    window.lenis?.start();
    lastTone = '';
    tone();
    if (restore) {
      // Back to the button that opened it, or, if that one has gone out of
      // view meanwhile, whichever menu button is showing.
      const target = opener && !opener.closest('[inert]') ? opener : floating ? barButton : headerButton;
      target?.focus({ preventScroll: true });
    }
  }

  barButton.addEventListener('click', () => (open ? closeMenu() : openMenu(barButton)));
  headerButton?.addEventListener('click', () => (open ? closeMenu() : openMenu(headerButton)));
  menu.addEventListener('click', event => {
    if (event.target.closest('a')) closeMenu({ restore: false });
  });

  // While the menu is open nothing behind it scrolls or steps: these run before
  // the page's own wheel and key handlers (this script loads first).
  addEventListener('keydown', event => {
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      return;
    }
    if (event.key === 'Tab') {
      // Round and round the bar and the menu.
      const items = [...bar.querySelectorAll('a, button'), ...menu.querySelectorAll('a, button')]
        .filter(el => el.offsetParent !== null || el === barButton);
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' ', 'Home', 'End'].includes(event.key)
      && !event.target.closest?.('a, button')) {
      event.preventDefault();
    }
    event.stopImmediatePropagation();
  }, true);
  const hold = event => {
    if (!open) return;
    event.stopImmediatePropagation();
    if (event.cancelable) event.preventDefault();
  };
  addEventListener('wheel', hold, { capture: true, passive: false });
  addEventListener('touchmove', hold, { capture: true, passive: false });

  // The Services dropdown in the header --------------------------------------------------
  // Opens on hover (CSS) and on click or Enter; Escape, a click elsewhere or
  // moving focus away closes it.
  const drop = header.querySelector('.nav-drop');
  if (drop) {
    const dropBtn = drop.querySelector('.nav-drop-btn');
    const setDrop = on => {
      drop.toggleAttribute('data-open', on);
      dropBtn.setAttribute('aria-expanded', String(on));
    };
    dropBtn.addEventListener('click', () => setDrop(!drop.hasAttribute('data-open')));
    drop.addEventListener('keydown', event => {
      if (event.key === 'Escape' && drop.hasAttribute('data-open')) {
        event.stopPropagation();
        setDrop(false);
        dropBtn.focus();
      }
    });
    drop.addEventListener('focusout', event => { if (!drop.contains(event.relatedTarget)) setDrop(false); });
    document.addEventListener('click', event => { if (!drop.contains(event.target)) setDrop(false); });
    drop.addEventListener('mouseleave', () => { if (!drop.contains(document.activeElement)) setDrop(false); });
  }

  // The hover pill in the header bar ---------------------------------------------------
  // One green pill sits behind the links and glides from one to the next as the
  // pointer (or keyboard focus) moves along the bar; it fades away on leaving.
  const navBar = header.querySelector('.nav');
  if (navBar) {
    const glide = document.createElement('span');
    glide.className = 'nav-glide';
    glide.setAttribute('aria-hidden', 'true');
    navBar.prepend(glide);
    navBar.setAttribute('data-glide', '');
    const items = [...navBar.children].filter(el => el !== glide);
    const target = el => el.classList.contains('nav-drop') ? el.querySelector('.nav-drop-btn') : el;
    let shown = null;
    const moveTo = item => {
      if (item === shown) return;
      if (!item) {
        navBar.removeAttribute('data-glide-on');
        items.forEach(el => el.removeAttribute('data-glide-at'));
        shown = null;
        return;
      }
      const t = target(item);
      const place = () => {
        const left = t.getBoundingClientRect().left - navBar.getBoundingClientRect().left - navBar.clientLeft;
        glide.style.width = `${t.offsetWidth}px`;
        glide.style.height = `${t.offsetHeight}px`;
        glide.style.marginTop = `${t.offsetHeight / -2}px`;
        glide.style.transform = `translateX(${left}px)`;
      };
      if (!shown) {
        // Arriving from outside: appear where the pointer is, without a slide.
        glide.style.transition = 'none';
        place();
        glide.getBoundingClientRect();
        glide.style.transition = '';
      } else {
        place();
      }
      items.forEach(el => el.toggleAttribute('data-glide-at', el === item));
      navBar.setAttribute('data-glide-on', '');
      shown = item;
    };
    const rest = () => moveTo(items.find(el => el.hasAttribute('data-open') || el.matches(':has(:focus-visible)')) || null);
    items.forEach(item => {
      item.addEventListener('pointerenter', () => moveTo(item));
      item.addEventListener('focusin', () => { if (item.matches(':has(:focus-visible)')) moveTo(item); });
    });
    navBar.addEventListener('pointerleave', rest);
    navBar.addEventListener('focusout', () => requestAnimationFrame(() => { if (!navBar.matches(':hover')) rest(); }));
    if (drop) new MutationObserver(() => { if (!navBar.matches(':hover')) rest(); }).observe(drop, { attributes: true, attributeFilter: ['data-open'] });
    // The Services button keeps its width as its arrow shows, but follow it anyway.
    addEventListener('resize', () => { const s = shown; shown = null; if (s) moveTo(s); });
  }

  // Start ------------------------------------------------------------------------------
  menu.inert = true;
  place(false);
  headerTone();
  if (floating) tone();
  refreshInert();
})();
