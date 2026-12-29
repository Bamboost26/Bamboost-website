// What's growing on socials (socials.css). With motion, the section holds
// while the seven reel cards, stacked behind the middle one, spread out into
// the fan: one value, --so-e (0 stacked, 1 open), scrubbed by ScrollTrigger
// and read by every card's rotation, turn and scale in CSS. The heading and
// the line beneath come in as the section arrives (--so-in). With reduced
// motion, or without GSAP, the fan is shown open.
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = value => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const inOut = value => {
  const t = clamp(value);
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
};

const section = document.getElementById('socials');
const { gsap, ScrollTrigger } = window;
const motion = matchMedia('(prefers-reduced-motion: no-preference)');

if (section && gsap && ScrollTrigger && motion.matches) {
  gsap.registerPlugin(ScrollTrigger);
  section.setAttribute('data-so-live', '');
  let last = -1;
  const render = p => {
    // p: 0 as the section's top reaches the top of the screen, 1 as it leaves.
    if (p === last) return;
    last = p;
    section.style.setProperty('--so-e', inOut((p - 0.05) / 0.7).toFixed(4));
  };
  const arrive = p => {
    // p: 0 as the section enters from below, 1 as its top reaches the top.
    section.style.setProperty('--so-in', smooth((p - 0.35) / 0.5).toFixed(3));
  };
  render(0);
  arrive(0);
  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: self => render(self.progress),
    onRefresh: self => render(self.progress),
  });
  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'top top',
    scrub: true,
    onUpdate: self => arrive(self.progress),
    onRefresh: self => arrive(self.progress),
  });
}
