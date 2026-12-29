import { createSeoTransition } from './seo-transition.js?v=reveal';

// Section 03, the bamboo principle (restored from the earlier versions).
// The section pins while the original growth film (assets/bamboo-growth.mp4,
// encoded with a keyframe on every frame so any moment can be shown at once)
// follows the scroll: the shoot, the roots spreading underground, the stalk
// breaking out and rising, the grown bamboo. The statement stays put and
// brightens word by word. Every value comes from the
// scroll position, so it all runs backwards when scrolling up. When the bamboo
// is grown, the zoom-out into Section 04 (js/seo-transition.js) follows.

const clamp = (value) => Math.min(Math.max(value, 0), 1);

// The film plays over this part of the pinned scroll.
const PLAY_FROM = 0.03;
const PLAY_TO = 0.94;
const END_PAD = 0.04; // stay just inside the last frame
const GLIDE = 90; // ms: wheel steps glide instead of jumping

export function createPrinciplesMotion(header, queueFrame) {
  const section = document.getElementById('principles');
  const track = section.querySelector('.principles-growth-track');
  const statement = section.querySelector('.principles-statement');
  const cta = section.querySelector('.principles-cta');
  const video = section.querySelector('.principles-film video');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  let configuration;
  let shown = -1;
  let lastFraction;
  let previous = performance.now();

  motion.addEventListener('change', queueFrame);
  const seoTransition = createSeoTransition({ section, track, cta, header, queueFrame });

  // The statement brightens word by word as the roots spread, as it did before.
  const words = [];
  (function split(element) {
    [...element.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const parts = node.textContent.split(/(\s+)/);
        const fragment = document.createDocumentFragment();
        parts.forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { fragment.append(part); return; }
          const word = document.createElement('span');
          word.className = 'w';
          word.textContent = part;
          words.push(word);
          fragment.append(word);
        });
        node.replaceWith(fragment);
      } else if (node.nodeType === Node.ELEMENT_NODE) split(node);
    });
  }(statement));

  // ---------- The film ----------
  // Each frame is painted into a canvas, so the film moves with the section
  // as a plain image when the zoom-out scales and clips it: a live <video>
  // layer under a transform and a mask can flicker there. Multiplying by the
  // paper turns the film's white ground into the page colour.
  const film = video.parentElement;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  film.append(canvas);
  const paper = getComputedStyle(section).getPropertyValue('--principles-paper').trim() || '#f7f7f2';
  function paint() {
    if (video.readyState < 2) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(film.clientWidth * ratio);
    const height = Math.round(film.clientHeight * ratio);
    if (!width || !height) return;
    if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
    // Contained, standing on the bottom edge, like object-fit: contain.
    const scale = Math.min(width / video.videoWidth, height / video.videoHeight);
    const w = video.videoWidth * scale;
    const h = video.videoHeight * scale;
    context.globalCompositeOperation = 'source-over';
    context.clearRect(0, 0, width, height);
    context.drawImage(video, (width - w) / 2, height - h, w, h);
    context.globalCompositeOperation = 'multiply';
    context.fillStyle = paper;
    context.fillRect((width - w) / 2, height - h, w, h);
  }
  video.addEventListener('loadeddata', paint);
  new ResizeObserver(paint).observe(film);
  let duration = 0;
  let seeking = false;
  let pending = -1;
  function load() {
    if (video.src) return;
    video.preload = 'auto';
    video.src = new URL(`../${video.dataset.src}`, import.meta.url).href;
    video.addEventListener('loadedmetadata', () => {
      duration = video.duration || 10;
      video.pause();
      lastFraction = undefined;
      queueFrame();
    }, { once: true });
  }
  function seek(time) {
    if (seeking) { pending = time; return; }
    if (Math.abs(video.currentTime - time) < 0.004) return;
    seeking = true;
    video.currentTime = time;
  }
  video.addEventListener('seeked', () => {
    seeking = false;
    paint();
    if (pending >= 0) { const time = pending; pending = -1; seek(time); }
  });
  // iOS Safari paints a video only once it has played: prime it on first touch.
  addEventListener('touchstart', () => {
    if (!video.src) load();
    video.play()?.then(() => video.pause()).catch(() => {});
  }, { passive: true, once: true });

  function layout() {
    const height = document.documentElement.clientHeight;
    const top = header.offsetHeight + 6;
    const enabled = motion.matches;
    if (configuration?.height === height && configuration.top === top
      && configuration.enabled === enabled) return configuration;

    const travel = Math.round(height * 2.2);
    section.toggleAttribute('data-growth-motion', enabled);
    section.toggleAttribute('data-growth-wide', enabled);
    section.style.setProperty('--growth-top', `${top}px`);
    section.style.setProperty('--growth-travel', `${travel}px`);
    lastFraction = undefined;
    // The same model the zoom-out into Section 04 expects: the whole stage pins.
    configuration = { height, top, enabled, wide: enabled, compact: false, travel };
    return configuration;
  }

  function showWords(fraction) {
    const lit = clamp(fraction / 0.42) * words.length;
    words.forEach((word, i) => word.style.setProperty('--o', (0.14 + 0.86 * clamp(lit - i)).toFixed(3)));
  }

  function updateGlass() {
    const headerBottom = header.getBoundingClientRect().bottom;
    const bounds = section.getBoundingClientRect();
    const overlaps = bounds.top < headerBottom && bounds.bottom > 0 &&
      [statement, cta].some((element) => {
        const { top, bottom } = element.getBoundingClientRect();
        return top < headerBottom + 4 && bottom > 0;
      });
    header.toggleAttribute('data-principles-glass', overlaps);
  }

  function update() {
    const config = layout();
    const { height, top, enabled, travel } = config;
    seoTransition.measure(config);
    const now = performance.now();
    const elapsed = Math.min(50, Math.max(0, now - previous));
    previous = now;

    const bounds = section.getBoundingClientRect();
    if (bounds.top < height * 2 && bounds.bottom > -height) load();
    if (enabled) {
      const progress = clamp((top - bounds.top) / travel);
      const target = clamp((progress - PLAY_FROM) / (PLAY_TO - PLAY_FROM));
      if (shown < 0 || bounds.bottom < 0 || bounds.top > height) shown = target;
      else shown += (target - shown) * (1 - Math.exp(-elapsed / GLIDE));
      if (Math.abs(target - shown) < 0.0005) shown = target;
      else queueFrame(); // keep gliding towards the scroll position
      if (shown !== lastFraction) {
        lastFraction = shown;
        showWords(shown);
        if (duration) seek(shown * (duration - END_PAD));
      }
    } else if (duration && lastFraction !== 1) {
      lastFraction = 1;
      seek(duration - END_PAD); // the grown bamboo
    }
    seoTransition.update();
    updateGlass();
  }

  return { update };
}
