// Smooth scrolling with Lenis (assets/vendor/lenis), driven by GSAP's ticker
// so every ScrollTrigger and scroll-driven animation reads the same, eased
// scroll position on the same frame. Lenis scrolls the real window, so sticky
// sections and the page's own scroll listeners keep working as they are.
// While the service cards own the wheel (js/services-gallery.js steps one card
// per notch), Lenis stands aside. Off when the visitor prefers reduced motion.
//
// The wheel moves the page its true distance everywhere, animations included,
// with only a short ease. How long an animation takes to scroll through is set
// by its section's height, never by slowing the wheel.
(() => {
  const { Lenis, gsap, ScrollTrigger } = window;
  if (!Lenis || !matchMedia('(prefers-reduced-motion: no-preference)').matches) return;

  const LEAD = 1; // how far a hard spin may run ahead of the page, in screens

  function holdLead(data) {
    const { event } = data;
    if (event.type !== 'wheel' || event.ctrlKey || !data.deltaY) return;
    const direction = Math.sign(data.deltaY);
    const ahead = Math.max(0, (lenis.targetScroll - lenis.animatedScroll) * direction);
    // Never quite 0, or the browser would scroll the page itself.
    data.deltaY = direction * Math.max(0.1, Math.min(Math.abs(data.deltaY), innerHeight * LEAD - ahead));
  }

  const lenis = new Lenis({
    lerp: 0.18,
    wheelMultiplier: 1,
    anchors: true,
    autoRaf: !gsap,
    virtualScroll: (data) => {
      if (window.bamboostWheelOwner?.(data)) return false;
      holdLead(data);
      return true;
    },
  });
  window.lenis = lenis;

  if (gsap) {
    if (ScrollTrigger) lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
  }
})();