const gallery = document.querySelector('.services-gallery');
// The section is off-white, so the header stays dark over it (js/seo-transition.js
// asks) until the Local SEO card has grown into the forest green of Section 06.
gallery.chromeLevel = () => ((parseFloat(gallery.style.getPropertyValue('--gallery-cover')) || 0) > 0.5 ? 1 : 0);
const pin = gallery.querySelector('.services-gallery-pin');
const stage = gallery.querySelector('.services-gallery-stage');
const viewport = gallery.querySelector('.services-gallery-window');
const track = gallery.querySelector('.services-gallery-track');
const tiles = [...track.children];
const progress = gallery.querySelector('.services-gallery-progress span');
const count = gallery.querySelector('.services-gallery-count');
const header = document.querySelector('#top-bar');
const pointer = matchMedia('(pointer: fine)');
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
const lastStop = tiles.length;
const lastTile = tiles.length - 1;
const exitTile = tiles[lastTile];
// An exit run after the last card, into Section 06 (Results): the other cards
// turn away, the Local SEO card flips over to its plain forest green back and
// grows to fill the screen, the green that Section 06 opens in.
const followed = Boolean(document.getElementById('impact'));
const FLIP_END = 0.42; // the flip, over this share of the exit run…
const GROW_AT = 0.5; // …then, from here to the end, the card fills the screen
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = value => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const inOut = value => {
  const t = clamp(value);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
const lerp = (a, b, t) => a + (b - a) * t;
const formatNumber = value => String(value).padStart(2, '0');
let headerHeight = 0;
let scrollStep = 0;
let orbitWidth = 0;
let orbitPitch = 0;
let orbitDepth = 0;
let pinned = false;
let introTravel = 0;
let exitTravel = 0;
let lastExit;
let lastIntro;
let lastProgress;
let blurReset;
let lastShown;
let frame;
let destination;
let queuedStop;
let scrollTween;
let wheelAt = -Infinity;
let wheelDirection;
let wheelMagnitude = 0;
let wheelPeak = 0;
let wheelOwned = false;
// Seconds for one card to come in: the same however hard the wheel is turned.
const CARD_GLIDE = 0.45;
// A mouse wheel turned on and on brings in card after card, each resting this
// long (ms) before the next.
const CARD_REST = 120;
let settledAt = -Infinity;

// "Our Services" comes into focus word by word as the section scrolls up into
// view: each word rises out of a blur, a little after the one before. Scrubbed
// by scroll, so it blurs again when scrolling back up.
const titleWords = [...gallery.querySelectorAll('.services-gallery-title .sg-word')];
let lastFocus;
function focusTitle(top) {
  const height = window.innerHeight || 1;
  const focus = clamp((height - top) / (height * 0.8));
  if (focus === lastFocus) return;
  lastFocus = focus;
  titleWords.forEach((word, index) => {
    const shown = smooth((focus - index * 0.18) / 0.7);
    word.style.opacity = shown.toFixed(3);
    word.style.filter = shown >= 1 ? '' : `blur(${(18 * (1 - shown)).toFixed(2)}px)`;
    word.style.transform = shown >= 1 ? '' : `translateY(${(0.35 * (1 - shown)).toFixed(3)}em)`;
  });
}

function update() {
  frame = undefined;
  const { top } = pin.getBoundingClientRect();

  const travelled = headerHeight - top;
  const intro = introTravel ? clamp(travelled / introTravel) : 1;
  if (intro !== lastIntro) {
    // The heading's own arrival is timed by js/seo-transition.js.
    const body = smooth((intro - 0.46) / 0.54);
    stage.style.setProperty('--seo-body-opacity', body);
    stage.style.setProperty('--seo-body-lift', `${16 * (1 - body)}px`);
    gallery.toggleAttribute('data-seo-body-visible', pinned ? intro === 1 : body > 0);
    lastIntro = intro;
  }

  if (motion.matches) focusTitle(top);

  if (!pinned) return;
  const scrolled = travelled - introTravel;
  const position = clamp(scrolled / scrollStep, 0, lastStop);
  // After the last stop the Local SEO card holds centre while Section 05 takes over.
  const exit = exitTravel ? clamp((scrolled - lastStop * scrollStep) / exitTravel) : 0;
  if (position === lastProgress && exit === lastExit) { if (exitTravel) followHeading(); return; }
  const titleFade = smooth((position - 0.08) / 0.44);
  const reveal = smooth((position - 0.19) / 0.67);
  const firstCard = smooth((position - 0.28) / 0.62);
  const leaving = smooth(exit / 0.42);
  stage.style.setProperty('--title-opacity', 1 - titleFade);
  stage.style.setProperty('--title-lift', -14 * titleFade + 'px');
  if (motion.matches) stage.style.setProperty('--title-blur', (12 * titleFade).toFixed(2) + 'px');
  stage.style.setProperty('--controls-opacity', smooth((position - 0.48) / 0.39) * (1 - smooth(exit / 0.22)));
  if (exit !== lastExit) exitTile.inert = exit > 0.2;

  // Peak between stops and quickly clear if scrolling pauses mid-turn.
  const turn = position - Math.floor(position);
  const blur = position <= 1 || lastProgress === undefined ? 0 : Math.sin(turn * Math.PI) * 3.5;
  window.clearTimeout(blurReset);
  stage.style.setProperty('--card-motion-blur', blur.toFixed(2) + 'px');
  if (blur > 0) {
    blurReset = window.setTimeout(() => stage.style.removeProperty('--card-motion-blur'), 100);
  }

  const tileProgress = position - 1;
  const shown = position < 0.87 ? -1 : Math.round(tileProgress);
  progress.style.setProperty('--gallery-progress', Math.max(0, tileProgress) * 100 + '%');
  if (shown !== lastShown) {
    count.textContent = formatNumber(Math.max(0, shown) + 1) + ' / ' + formatNumber(tiles.length);
    tiles.forEach((tile, index) => tile.toggleAttribute('data-gallery-current', index === shown));
    lastShown = shown;
  }

  // An evenly spaced helix turns around a vertical axis. At each stop the
  // nearest tile faces forward while the previous and next tiles curve away.
  tiles.forEach((tile, index) => {
    if (index === 0 && position <= 1) {
      tile.style.setProperty('--card-transform', `translate3d(0, ${24 * (1 - firstCard)}px, 0)`);
      tile.style.setProperty('--card-opacity', firstCard);
      tile.style.setProperty('--card-light', 1);
      return;
    }

    // On exit the earlier cards keep turning along the helix and out of view.
    const distance = index - tileProgress - (index < lastTile ? leaving * 0.95 : 0);
    const away = Math.abs(distance);
    const angle = distance * 0.97;
    const arc = Math.sin(angle);
    const x = arc * orbitWidth;
    const y = distance * orbitPitch;
    const z = (Math.cos(angle) - 1) * orbitDepth;
    const yaw = -clamp(angle, -1.6, 1.6) * 49;
    const light = 1 - 0.29 * clamp(away);
    const visibility = 1 - smooth((away - 0.52) / 1.37);
    tile.style.setProperty('--card-transform', `translate3d(${x}px, ${y}px, ${z}px) rotateY(${yaw}deg) rotateZ(${arc * 6}deg)`);
    const exitFade = index === lastTile ? 1 : 1 - smooth(exit / 0.36);
    tile.style.setProperty('--card-opacity', reveal * visibility * smooth((position - 0.60) / 0.40) * exitFade);
    tile.style.setProperty('--card-light', light);
  });
  if (exitTravel) { exitCard(exit); followHeading(); }
  lastProgress = position;
  lastExit = exit;
}

// The Local SEO card turns over: edge-on, halfway, it changes to its plain
// forest green back (so nothing reads mirrored), and comes round facing
// forward again. It then grows from its own box to the whole screen, its
// corners squaring off, and the section behind it turns the same green.
function exitCard(exit) {
  const flip = inOut(exit / FLIP_END);
  const grow = inOut((exit - GROW_AT) / (1 - GROW_AT));
  const back = flip > 0.5;
  exitTile.toggleAttribute('data-gallery-back', back);
  stage.toggleAttribute('data-gallery-growing', grow > 0);
  gallery.toggleAttribute('data-gallery-covering', grow > 0);
  gallery.style.setProperty('--gallery-cover', grow.toFixed(3));
  if (exit <= 0) {
    exitTile.style.removeProperty('border-radius');
    // Back above the hand-over: the next section's heading is not shown yet.
    gallery.removeAttribute('data-gallery-handed');
    return; // the helix places it
  }
  const box = track.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const sx = lerp(1, width / box.width, grow);
  const sy = lerp(1, height / box.height, grow);
  const dx = (width / 2 - (box.left + box.width / 2)) * grow;
  const dy = (height / 2 - (box.top + box.height / 2)) * grow;
  const angle = back ? (flip - 1) * 180 : flip * 180;
  const lift = Math.sin(flip * Math.PI) * 60; // it comes forward a little as it turns
  exitTile.style.setProperty('--card-transform',
    `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, ${lift.toFixed(1)}px) rotateY(${angle.toFixed(2)}deg) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`);
  // The card's 0.7rem corners, kept round while it stretches, then squared.
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const radius = lerp(0.7 * rem, 0, grow);
  exitTile.style.borderRadius = `${(radius / sx).toFixed(2)}px / ${(radius / sy).toFixed(2)}px`;
  exitTile.style.setProperty('--gallery-exit-shadow', (1 - grow).toFixed(3));
  // The heading on its back: unstretched and in as it comes round.
  exitTile.style.setProperty('--back-opacity', smooth((flip - 0.55) / 0.35).toFixed(3));
  gallery.toggleAttribute('data-gallery-handed', grow >= 0.999);
  backScale = [sx, sy];
  backGrow = grow;
}

// The heading on the card's back becomes Section 06's heading: as the card
// grows it moves onto that heading's place and size (js/impact.js holds it in
// the middle of the screen), and once the card fills the screen Section 06
// shows its own there and this one goes.
const backText = exitTile.querySelector('.services-gallery-back p');
const nextSection = document.getElementById('impact');
const nextTitle = document.querySelector('#impact-title > span');
let backScale = [1, 1];
let backGrow = 0;
function followHeading() {
  if (!backText) return;
  const [sx, sy] = backScale;
  let dx = 0;
  let dy = 0;
  let k = 1;
  const next = nextSection?.hasAttribute('data-im-live') && nextTitle ? textBox(nextTitle) : null;
  const own = textBox(backText.firstElementChild);
  if (next && own && own.width) {
    // Where this heading would be unmoved: the middle of the card.
    const card = exitTile.getBoundingClientRect();
    const cx = card.left + card.width / 2;
    const cy = card.top + card.height / 2;
    const natural = own.width / (parseFloat(backText.dataset.k) || 1);
    k = 1 + (next.width / natural - 1) * backGrow;
    dx = (next.left + next.width / 2 - cx) * backGrow;
    dy = (next.top + next.height / 2 - cy) * backGrow;
  }
  backText.dataset.k = k;
  backText.style.transform = `translate(${(dx / sx).toFixed(2)}px, ${(dy / sy).toFixed(2)}px) scale(${(k / sx).toFixed(4)}, ${(k / sy).toFixed(4)})`;
}
function textBox(element) {
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
}

function requestUpdate() {
  if (frame === undefined) frame = requestAnimationFrame(update);
}

function measure() {
  cancelStep();
  headerHeight = header.offsetHeight;
  gallery.style.setProperty('--gallery-top', headerHeight + 'px');
  const height = window.innerHeight;
  introTravel = parseFloat(gallery.style.getPropertyValue('--seo-intro-travel')) || 0;
  scrollStep = Math.round(pointer.matches ? clamp(height * 0.34, 195, 325) : clamp(height * 0.54, 280, 440));
  gallery.toggleAttribute('data-gallery-pinned', motion.matches);
  const stageHeight = stage.offsetHeight;
  pinned = motion.matches && headerHeight + stageHeight <= height + 1;
  gallery.toggleAttribute('data-gallery-pinned', pinned);
  const flowHeight = pinned ? stageHeight : introTravel ? stage.offsetHeight : 0;
  exitTravel = pinned && followed ? Math.round(clamp(height, 560, 1000)) : 0;
  gallery.style.setProperty('--gallery-stage-height', flowHeight + 'px');
  gallery.style.setProperty('--gallery-travel', (pinned ? scrollStep * lastStop + exitTravel : 0) + 'px');
  // Where the exit run into Section 06 starts and how long it lasts.
  gallery.style.setProperty('--gallery-exit-at', introTravel + scrollStep * lastStop + 'px');
  gallery.style.setProperty('--gallery-exit-travel', exitTravel + 'px');
  if (!exitTravel) {
    exitTile.inert = false;
    exitTile.removeAttribute('data-gallery-back');
    exitTile.style.removeProperty('border-radius');
    exitTile.style.removeProperty('--gallery-exit-shadow');
    stage.removeAttribute('data-gallery-growing');
    gallery.removeAttribute('data-gallery-covering');
    gallery.style.removeProperty('--gallery-cover');
  }
  orbitWidth = clamp(stage.clientWidth * 0.47, 145, 565);
  orbitPitch = clamp(stageHeight * 0.29, 130, 230);
  orbitDepth = clamp(stage.clientWidth * 0.33, 145, 350);
  lastProgress = undefined;
  lastExit = undefined;
  lastIntro = undefined;
  requestUpdate();
  gallery.dispatchEvent(new Event('gallery-layout'));
}

function galleryPosition() {
  return headerHeight - pin.getBoundingClientRect().top - introTravel;
}

function cancelStep() {
  scrollTween?.kill();
  scrollTween = undefined;
  destination = undefined;
  queuedStop = undefined;
}

function showStop(index, animate = true) {
  cancelStep();
  moveToStop(index, animate ? CARD_GLIDE : 0);
}

function moveToStop(index, duration) {
  // Settle any smooth-scroll glide first, so it cannot pull against the step.
  window.lenis?.scrollTo(window.scrollY, { immediate: true, force: true });
  const scroll = { y: window.scrollY };
  const top = scroll.y + index * scrollStep - galleryPosition();
  if (!duration || !window.gsap) {
    window.scrollTo({ top, behavior: duration ? 'smooth' : 'instant' });
    requestUpdate();
    return;
  }

  destination = index;
  scrollTween = window.gsap.to(scroll, {
    y: top,
    duration,
    ease: 'power2.inOut',
    onUpdate: () => window.scrollTo({ top: scroll.y, behavior: 'instant' }),
    onComplete: () => {
      scrollTween = undefined;
      destination = undefined;
      settledAt = performance.now();
      if (queuedStop === undefined) return;
      const followingStop = index + Math.sign(queuedStop - index);
      queuedStop = undefined;
      // The next card comes in at the same pace as any other, never faster.
      moveToStop(followingStop, CARD_GLIDE);
    }
  });
}

function isSteppingIn(direction, position) {
  return destination !== undefined && Math.sign(destination * scrollStep - position) === direction;
}

function nextStop(position, direction) {
  if (position < -1 || position > scrollStep * lastStop + 1) return;
  const scheduledStop = isSteppingIn(direction, position) ? queuedStop : undefined;
  const current = scheduledStop ?? destination ?? Math.round(clamp(position / scrollStep, 0, lastStop));
  const next = clamp(current + direction, 0, lastStop);
  if (next !== current) return next;
  // Keep the end tile onscreen until its transition has settled.
  if (Math.abs(position - current * scrollStep) > 1) return current;
}

function advanceTo(index, direction, position) {
  if (isSteppingIn(direction, position)) {
    if (index !== destination) queuedStop = index;
  } else if (index !== destination) {
    showStop(index);
  }
}

function capGlideAtCards() {
  const lenis = window.lenis;
  if (!lenis || !scrollStep) return;
  const entry = window.scrollY - galleryPosition(); // where the first card is in place
  if (lenis.targetScroll > entry + 1) lenis.scrollTo(entry, { force: true });
}

function handleWheel(event) {
  if (!pinned || !pointer.matches || !event.cancelable || event.ctrlKey || event.shiftKey) return;
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY) || !event.deltaY) return;
  const position = galleryPosition();
  // Keep the CTA transition and the title reveal on native vertical scroll.
  if (position < -introTravel - 1) {
    wheelOwned = false;
    // Smooth scrolling takes this one; once it has, keep its glide from
    // running past the first card (it would carry on through the cards).
    if (event.deltaY > 0) queueMicrotask(capGlideAtCards);
    return;
  }
  const mode = event.deltaMode;
  const delta = event.deltaY * (mode === 1 ? 16 : mode === 2 ? window.innerHeight : 1);
  const direction = Math.sign(delta);
  const magnitude = Math.abs(delta);
  const interval = event.timeStamp - wheelAt;
  // One gesture moves one card, then it pauses. A gesture ends after a short
  // silence; a trackpad's momentum tail (even, steady events) never counts
  // as a new one, so the cards never run on by themselves. A swipe that
  // clearly starts again (a jump in strength), or a turn, does.
  // A jump only counts once the last swipe has died down to half its peak,
  // so a wheel spun hard and fast (uneven, bunched events) stays one scroll.
  const fresh = interval > 180
    || direction !== wheelDirection
    || (interval >= 32 && magnitude >= 16 && magnitude > wheelMagnitude * 1.75 && wheelMagnitude < wheelPeak * 0.5);
  // Whole, equal notches come from a mouse wheel, never from a momentum tail.
  const turning = magnitude >= 80 && magnitude === wheelMagnitude && performance.now() - settledAt > CARD_REST;
  wheelAt = event.timeStamp;
  wheelMagnitude = magnitude;
  wheelPeak = fresh ? magnitude : Math.max(wheelPeak, magnitude);

  // While a card is gliding in, the wheel is held: however hard or long it is
  // turned, that is still the one scroll. Only a separate scroll, begun after
  // a pause, is kept for one more card once this one has settled.
  if (destination !== undefined && wheelOwned) {
    event.preventDefault();
    if (interval > 180 || direction !== wheelDirection) {
      wheelDirection = direction;
      const following = clamp(destination + direction, 0, lastStop);
      queuedStop = following !== destination ? following : undefined;
    }
    return;
  }
  if (!fresh && !turning && wheelOwned) {
    event.preventDefault();
    return;
  }

  wheelDirection = direction;
  const end = lastStop * scrollStep;
  let next = nextStop(position, direction);
  if (direction > 0 && position < -1 && position + delta >= 0) next = 0;
  if (direction < 0 && position > end + 1 && position + delta <= end) next = lastStop;
  wheelOwned = next !== undefined;
  if (!wheelOwned) {
    if (direction > 0 && position < 0) queueMicrotask(capGlideAtCards);
    return;
  }
  event.preventDefault();
  advanceTo(next, direction, position);
}

// Tabbing reveals the focused card even when it is behind the others.
track.addEventListener('focusin', event => {
  if (!pinned) return;
  const index = tiles.indexOf(event.target.closest('.services-gallery-tile'));
  if (index >= 0 && Math.abs(galleryPosition() - (index + 1) * scrollStep) > 1) showStop(index + 1, false);
});

viewport.addEventListener('keydown', event => {
  if (!pinned || event.target !== viewport) return;
  const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!direction) return;
  event.preventDefault();
  const position = galleryPosition();
  const next = nextStop(position, direction);
  if (next !== undefined) advanceTo(next, direction, position);
});

window.addEventListener('keydown', event => {
  if (!pinned || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Home' || event.key === 'End') cancelStep();
  if (event.target !== viewport && event.target !== document.body) return;
  const direction = { ArrowUp: -1, ArrowDown: 1, PageUp: -1, PageDown: 1, ' ': event.shiftKey ? -1 : 1 }[event.key];
  if (!direction) return;
  const position = galleryPosition();
  const next = nextStop(position, direction);
  if (next === undefined) return;
  event.preventDefault();
  if (!event.repeat) advanceTo(next, direction, position);
});

// While the cards step with the wheel, smooth scrolling (js/smooth-scroll.js)
// leaves the wheel to them, exactly as handleWheel decides: it listens in the
// capture phase, so it has already claimed (prevented) the event or not. Past
// the last card, the wheel goes back to smooth scrolling for Section 05.
window.bamboostWheelOwner = data => (data?.event
  ? data.event.defaultPrevented
  : pinned && pointer.matches && galleryPosition() >= -introTravel - 1);

gallery.setAttribute('data-gallery-ready', '');
progress.style.setProperty('--gallery-mark', 100 / tiles.length + '%');
new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting) window.addEventListener('wheel', handleWheel, { passive: false, capture: true });
  else {
    window.removeEventListener('wheel', handleWheel, { capture: true });
    wheelOwned = false;
  }
}, { rootMargin: '300px' }).observe(gallery);
window.addEventListener('pointerdown', cancelStep, { passive: true });
window.addEventListener('scroll', requestUpdate, { passive: true });

// A smooth-scroll glide that began before the cards (or a long one inside
// them) is cut short at the next card, so it stops there and pauses instead
// of running on through the cards untouched. Gliding out past the first or
// the last card is left alone.
window.addEventListener('scroll', () => {
  const lenis = window.lenis;
  if (!pinned || !pointer.matches || scrollTween || !lenis || !scrollStep) return;
  const target = lenis.targetScroll;
  const left = target - window.scrollY;
  if (!Number.isFinite(target) || Math.abs(left) < 2) return;
  const direction = Math.sign(left);
  const position = galleryPosition();
  const end = lastStop * scrollStep;
  if (direction > 0 && position >= end - 1) return;
  if (direction < 0 && position <= 1) return;
  if (direction < 0 && position > end + 1) return;
  const index = clamp(direction > 0 ? Math.ceil((position + 1) / scrollStep) : Math.floor((position - 1) / scrollStep), 0, lastStop);
  const stopY = window.scrollY + index * scrollStep - position;
  if ((direction > 0 && target > stopY + 1) || (direction < 0 && target < stopY - 1)) {
    lenis.scrollTo(stopY, { force: true });
  }
}, { passive: true });
window.addEventListener('resize', measure, { passive: true });
gallery.addEventListener('seo-transition-layout', measure);

pointer.addEventListener('change', measure);
motion.addEventListener('change', measure);
const resize = new ResizeObserver(measure);
resize.observe(viewport);
resize.observe(header);
document.fonts.ready.then(measure);
measure();
