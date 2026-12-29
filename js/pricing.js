// Section 07, Pricing: the receipt (pricing.css).
// With motion, the stage holds while the page scrolls through the section,
// and the scroll unrolls the receipt: --u runs 0 to 1 as the paper feeds
// out. Each keyword item is struck through just after it has printed, and
// "Performance." prints in once the paper reaches it; both follow --u, so
// they track the paper exactly. The statement and link then come in (--pe).
// With reduced motion, or without GSAP, nothing holds and the receipt is
// shown whole (the CSS defaults).
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = value => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const sine = value => 0.5 - Math.cos(Math.PI * clamp(value)) / 2;

const section = document.getElementById('pricing');
const { gsap, ScrollTrigger } = window;
const motion = matchMedia('(prefers-reduced-motion: no-preference)');

if (section) section.chromeLevel = () => 1; // forest green: the header is light

if (section && gsap && ScrollTrigger && motion.matches) {
  gsap.registerPlugin(ScrollTrigger);
  section.setAttribute('data-pr-live', '');

  const paper = section.querySelector('.pr-paper');
  const items = [...section.querySelectorAll('.pr-item')];
  const basis = section.querySelector('.pr-basis');
  const START = 0.045; // a sliver of paper already out: the logo's top edge
  const UNROLL = [0.03, 0.7]; // the share of the scroll spent unrolling
  const END = [0.74, 0.86]; // and bringing in the statement and link

  // Where each printed line ends, as a share of the paper's length.
  let marks = { items: items.map(() => 1), basis: 1 };
  const measure = () => {
    const height = paper.offsetHeight || 1;
    const foot = element => (element.offsetTop + element.offsetHeight) / height;
    marks = { items: items.map(foot), basis: foot(basis) };
    last = -1;
    render(progress);
  };

  let progress = 0;
  let last = -1;
  const set = (element, name, value) => element.style.setProperty(name, value.toFixed(4));
  function render(p) {
    progress = p;
    if (p === last) return;
    last = p;
    const u = START + (1 - START) * sine((p - UNROLL[0]) / (UNROLL[1] - UNROLL[0]));
    set(section, '--u', u);
    set(section, '--roll', 1 - smooth((u - 0.93) / 0.07));
    items.forEach((item, i) => set(item, '--s', smooth((u - marks.items[i] - 0.015) / 0.075)));
    set(section, '--pb', smooth((u - marks.basis + 0.01) / 0.06));
    set(section, '--pe', smooth((p - END[0]) / (END[1] - END[0])));
  }

  render(0);
  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: self => render(self.progress),
    onRefresh: self => render(self.progress),
  });
  new ResizeObserver(measure).observe(paper);
  document.fonts.ready.then(measure);
}
