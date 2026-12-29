// The closing (closing.css). Every value comes from where the page is
// scrolled, so it plays the same way forwards and backwards:
//   u, in screens since the closing's top reached the bottom of the screen:
//   (the call to action stays on the off-white; the footer is forest)
//   0.75     "It's time to be" rises out of its mask
//   0.95     "Unmissable." rises in, small
//   1.25–2.1 it grows until it almost fills the width (one scale, so its
//            letters keep their proportions), the line above and the text
//            below moving with its edges
//   2.0      the line and the link come up
//   then the call to action scrolls away and the footer comes in (js/footer.js).

const closing = document.querySelector('.closing');
if (closing) start();

function start() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const pin = closing.querySelector('.cl-pin');
  const maskA = closing.querySelector('.cl-a');
  const lineA = maskA.querySelector(':scope > span');
  const maskU = closing.querySelector('.cl-u');
  const moveU = closing.querySelector('.cl-u-move');
  const textU = closing.querySelector('.cl-u-text');
  const after = closing.querySelector('.cl-after');
  const footer = closing.querySelector('.cl-footer');

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const inOut = t => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };

  let uHeight = 0;
  let queued = false;

  // The header is light once the green footer is under it (js/seo-transition.js asks).
  closing.chromeLevel = () => (footer.getBoundingClientRect().top < 64 ? 1 : 0);

  // "Unmissable." at the size where it spans 92% of the width.
  function size() {
    textU.style.transform = 'none';
    maskU.style.setProperty('--cl-u-size', '100px');
    const w = textU.getBoundingClientRect().width || 1;
    const target = Math.min(document.documentElement.clientWidth * 0.8, 1500);
    maskU.style.setProperty('--cl-u-size', `${((100 * target) / w).toFixed(2)}px`);
    uHeight = maskU.getBoundingClientRect().height;
  }

  function live() {
    return !reduce.matches;
  }

  function apply() {
    const on = live();
    closing.toggleAttribute('data-cl-live', on);
    size();
    if (!on) {
      // Everything simply in place.
      [maskA, lineA, moveU, textU, after].forEach(el => { el.style.transform = ''; el.style.opacity = ''; });
      maskU.style.clipPath = '';
      return;
    }
    render();
  }

  function render() {
    queued = false;
    if (!closing.hasAttribute('data-cl-live')) return;
    const vh = innerHeight;
    const u = (vh - closing.getBoundingClientRect().top) / vh;


    // "It's time to be".
    const aIn = smooth((u - 0.75) / 0.32);
    // "Unmissable.": in small, then grown.
    const k0 = Math.min(0.42, (innerWidth < 640 ? 0.6 : 0.42));
    const k = k0 + (1 - k0) * inOut((u - 1.15) / 0.65);
    const uIn = smooth((u - 0.95) / 0.32);
    const gap = (uHeight * (1 - k)) / 2; // the space its shrinking leaves above and below

    maskA.style.transform = `translate3d(0, ${gap.toFixed(1)}px, 0)`;     // sits just above the word
    lineA.style.transform = `translate3d(0, ${((1 - aIn) * 105).toFixed(1)}%, 0)`; // rises out of its mask
    lineA.style.opacity = aIn.toFixed(3);
    textU.style.transform = `scale(${k.toFixed(4)})`;
    moveU.style.transform = `translate3d(0, ${((1 - uIn) * uHeight * k * 1.05).toFixed(1)}px, 0)`;
    // The mask follows the word's drawn size, so it rises out of its own edge.
    const clip = Math.max(0, gap - uHeight * 0.04);
    maskU.style.clipPath = `inset(${clip.toFixed(1)}px -20% ${clip.toFixed(1)}px -20%)`;

    // The line and the link.
    const sIn = smooth((u - 1.7) / 0.3);
    after.style.transform = `translate3d(0, ${(-gap + (1 - sIn) * 24).toFixed(1)}px, 0)`;
    after.style.opacity = sIn.toFixed(3);

  }

  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', () => { size(); queue(); });
  let lastW = 0;
  new ResizeObserver(() => {
    if (document.documentElement.clientWidth === lastW) return;
    lastW = document.documentElement.clientWidth;
    size(); queue();
  }).observe(document.documentElement);
  reduce.addEventListener('change', apply);
  document.fonts?.ready.then(() => { size(); queue(); });
  apply();
}
