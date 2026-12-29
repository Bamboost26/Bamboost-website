import { createPrinciplesMotion } from './principles-motion.js?v=pace3';

const hero = document.getElementById('home');
const pin = hero.querySelector('.hero-pin');
const canvas = document.getElementById('bamboo-canvas');
const header = document.getElementById('top-bar');
const arrival = hero.querySelector('.hero-arrival');
const reveal = hero.querySelector('.hero-reveal');
const [invisible, unmissable, description, action] = reveal.querySelectorAll('.hero-mask');
const scrollLabel = hero.querySelector('.hero-scroll');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const revealBeats = [
  { element: invisible, start: 0, end: 0.27, lift: 0 },
  { element: unmissable, start: 0.39, end: 0.62, lift: 84 },
  { element: description, start: 0.69, end: 0.88, lift: 76 },
  { element: action, start: 0.79, end: 1, lift: 88 },
];

const clamp = (p) => Math.min(Math.max(p, 0), 1);
function smooth(start, end, progress) {
  const t = clamp((progress - start) / (end - start));
  return t * t * (3 - 2 * t);
}

let artwork;
let sceneModule;
let redraw = false;
let frame = 0;
let lastScrollProgress = -1;
let lastRevealProgress;
let revealTravel = 0;
const principles = createPrinciplesMotion(header, queueFrame);

// Native page scroll seeks the paused timeline. There is no playback clock.
const shot = { progress: 0 };
const timeline = window.gsap?.to(shot, {
  progress: 1,
  duration: 1,
  ease: 'none',
  paused: true,
  onUpdate: () => updateTimeline(shot.progress),
});

function updateTimeline(p) {
  const departure = smooth(0.018, 0.174, p);
  const forest = smooth(0.897, 0.958, p);
  const chrome = smooth(0.4, 0.66, forest);
  pin.style.setProperty('--arrival-opacity', 1 - departure);
  pin.style.setProperty('--arrival-filter', departure > 0 && departure < 1 ? `blur(${departure * 13}px)` : 'none');
  pin.style.setProperty('--grove-air', `${smooth(0.32, 0.70, p) * 100}%`);
  pin.style.setProperty('--forest', `${forest * 100}%`);
  pin.style.setProperty('--art-opacity', 1 - smooth(0.919, 0.964, p));
  pin.style.setProperty('--chrome', `${chrome * 100}%`);
  pin.style.setProperty('--hero-progress', p);
  pin.style.setProperty('--scroll-label', 1 - smooth(0.86, 0.97, p));

  arrival.inert = p >= 0.174;
}

function updateReveal(progress) {
  if (progress === lastRevealProgress) return;
  lastRevealProgress = progress;
  hero.toggleAttribute('data-revealing', progress > 0);
  hero.toggleAttribute('data-finished', progress >= 0.995);
  reveal.inert = progress < 0.94;
  revealBeats.forEach(({ element, start, end, lift }) => {
    const fade = smooth(start, end, progress);
    element.style.setProperty('--line-opacity', fade);
    element.style.setProperty('--line-lift', `${(1 - fade) * lift}%`);
  });
}

function measureReveal() {
  // Reserve scroll room for the words after the camera movement settles.
  revealTravel = Math.min(340, Math.max(170, Math.round(pin.clientHeight * 0.4)));
  hero.style.setProperty('--hero-reveal-travel', `${revealTravel}px`);
}

function showStaticPanels() {
  artwork?.dispose();
  artwork = undefined;
  hero.classList.remove('has-scene', 'is-animated');
  hero.classList.add('is-static');
  scrollLabel.hidden = true;
  timeline?.progress(0, true);
  lastScrollProgress = -1;
  updateTimeline(0);
  updateReveal(0);
  reveal.inert = false;
  queueFrame();
}

function updateFrame() {
  frame = 0;
  principles.update();
  if (!artwork) {
    const bounds = reveal.getBoundingClientRect();
    const headerCenter = header.offsetHeight / 2;
    const onReveal = hero.classList.contains('is-static')
      && bounds.top <= headerCenter && bounds.bottom > headerCenter;
    header.toggleAttribute('data-night', onReveal);
    return;
  }

  const heroBounds = hero.getBoundingClientRect();
  const scroll = -heroBounds.top;
  const journey = Math.max(1, hero.offsetHeight - pin.clientHeight - revealTravel);
  const p = clamp(scroll / journey);
  const revealStart = journey * 0.953;
  const revealProgress = clamp((scroll - revealStart) / (journey + revealTravel - revealStart));
  updateReveal(revealProgress);
  header.toggleAttribute('data-night', smooth(0.897, 0.958, p) >= 0.702
    && heroBounds.bottom > header.offsetHeight / 2);
  const changed = p !== lastScrollProgress;
  if (changed) {
    lastScrollProgress = p;
    if (timeline) timeline.progress(p);
    else updateTimeline(p);
  }
  if (p < 0.964 && (changed || redraw)) {
    redraw = false;
    try {
      if (!artwork.render(p)) showStaticPanels();
      else if (performance.now() - backdropAt > 150) readLogoBackdrop();
      else {
        // Reading the frame back is slow: a few times a second, and once more
        // when the scroll rests.
        clearTimeout(backdropTimer);
        backdropTimer = setTimeout(() => { redraw = true; queueFrame(); }, 170);
      }
    } catch {
      showStaticPanels();
    }
  }
  // Where the bamboo is dark behind it, the header shows the white logo.
  header.toggleAttribute('data-on-hero', logoOnBamboo && !header.hasAttribute('data-night')
    && heroBounds.bottom > header.offsetHeight / 2);
}

// Reads how light the frame just drawn is behind the header's logo, a line
// through the middle of its letters, and decides which logo reads there. The
// two thresholds keep it from flickering where it is in between.
let logoOnBamboo = false;
let backdropAt = -Infinity;
let backdropTimer = 0;
function readLogoBackdrop() {
  if (!artwork?.lightness) return;
  backdropAt = performance.now();
  const logo = header.querySelector('.logo-img').getBoundingClientRect();
  const area = canvas.getBoundingClientRect();
  const light = artwork.lightness(logo.left - area.left, logo.top + logo.height * 0.4 - area.top, logo.width);
  if (logoOnBamboo ? light > 0.74 : light < 0.66) logoOnBamboo = !logoOnBamboo;
}

function queueFrame() {
  if (!frame && !document.hidden) frame = requestAnimationFrame(updateFrame);
}

async function loadArtwork() {
  if (reducedMotion.matches) {
    showStaticPanels();
    return;
  }
  try {
    sceneModule ??= import('./bamboo.js?v=warm2');
    const { createBambooScene } = await sceneModule;
    if (reducedMotion.matches || artwork) return;
    artwork = createBambooScene(canvas);
    if (!artwork) {
      showStaticPanels();
      return;
    }
    hero.classList.remove('is-static');
    artwork.resize(pin.clientWidth, pin.clientHeight);
    if (!artwork.render(0)) {
      showStaticPanels();
      return;
    }
    hero.classList.add('has-scene', 'is-animated');
    measureReveal();
    scrollLabel.hidden = false;
    updateTimeline(0);
    lastRevealProgress = undefined;
    updateReveal(0);
    queueFrame();
    artwork.warm(() => Math.max(0, lastScrollProgress)).catch(() => {});
  } catch {
    showStaticPanels();
  }
}

window.addEventListener('scroll', queueFrame, { passive: true });
window.addEventListener('resize', queueFrame, { passive: true });
window.addEventListener('pageshow', queueFrame);
new ResizeObserver(() => {
  if (artwork) {
    artwork.resize(pin.clientWidth, pin.clientHeight);
    measureReveal();
    redraw = true;
  }
  queueFrame();
}).observe(pin);

document.addEventListener('visibilitychange', queueFrame);
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  showStaticPanels();
});
canvas.addEventListener('webglcontextrestored', loadArtwork);
reducedMotion.addEventListener('change', loadArtwork);

queueFrame();
loadArtwork();
