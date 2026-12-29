// Section 03 → Section 04: the camera pulls away.
// The principles section, as it fills the viewport, shrinks towards the centre
// of the screen into a floating, softly rounded frame. Behind it the plain green
// surface shows on all four sides. The frame then empties and changes shape
// into Section 04's first search bar (drawn by js/recognition.js from the frame
// reported here), and Section 04, Recognition, takes over, its off-white
// coming in over the green. Every frame is a pure function of scroll
// position, so it reverses.

const clamp = value => Math.min(1, Math.max(0, value));
const smooth = value => value * value * (3 - 2 * value);

const revealAt = 0.03; // The zoom-out begins.
const shrunkAt = 0.6; // The frame reaches its smallest size, about 0.35.
const fadeFrom = 0.59; // Section 04's search bar now covers the frame fully…
const coverAt = 0.6; // …so it goes before the bar changes shape.
const handoverAt = 0.73; // Section 04 comes to the front.
const MIN_SCALE = 0.35;
const RADIUS = 24;
const COVER_END = 1.32; // The green runs on past the zoom-out, behind Section 04's arrival.

export function createSeoTransition({ section, track, cta, header, queueFrame }) {
  // The section that takes over (js/recognition.js); its stage pins at the top.
  const next = document.getElementById('recognition');
  // The forest green sections (About, Section 05): the header and contact
  // button are light over them.
  const greens = [...document.querySelectorAll('[data-chrome-light], #services-gallery')];
  const atlas = track.querySelector('.principles-atlas');
  const body = document.body;
  const nav = header.querySelector('.nav');
  const menu = header.querySelector('.menu-toggle');
  const chrome = [
    header.querySelector('.logo'), nav, menu,
    header.querySelector('.btn-pill'), document.querySelector('.contact-float'),
  ];
  // The green surface behind the shrinking frame.
  const cover = document.createElement('div');
  cover.className = 'seo-transition-cover';
  cover.setAttribute('aria-hidden', 'true');
  cover.hidden = true;
  body.append(cover);

  const { gsap, ScrollTrigger } = window;
  if (gsap && ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  const ease = gsap?.parseEase('sine.inOut') ?? smooth;
  const playhead = { progress: 0 };
  let timeline;
  let scrollStart;
  let triggerDirty;
  let measured;
  let layout;
  let dirty = true;
  let lastProgress;
  let lastChrome;
  let lastHandoff = null;
  let framed = false;

  const resize = new ResizeObserver(() => {
    dirty = true;
    queueFrame();
  });
  resize.observe(atlas);
  resize.observe(cta);
  resize.observe(header);
  // Section 04 goes live after this is created; measure again then.
  next?.addEventListener('rq-ready', () => {
    dirty = true;
    queueFrame();
  });

  // The zoom is a transform on the section. Lift it before anything measures
  // the section, so every reading is of its untransformed layout.
  function releaseFrame() {
    if (!framed) return;
    framed = false;
    section.style.removeProperty('transform');
    section.style.removeProperty('transform-origin');
    section.style.removeProperty('clip-path');
    section.style.removeProperty('opacity');
    section.style.removeProperty('visibility');
    lastProgress = undefined;
  }

  function measure(config) {
    releaseFrame();
    if (!dirty && measured === config) return;
    dirty = false;
    triggerDirty = true;
    measured = config;
    layout = lastProgress = undefined;
    lastChrome = undefined;

    section.style.removeProperty('--seo-hold');
    next?.style.removeProperty('--seo-overlap');
    const { height, top, travel, wide, compact } = config;
    const enabled = config.enabled && Boolean(next?.hasAttribute('data-rq-live'));
    const short = enabled && !wide && !compact;
    section.toggleAttribute('data-seo-handoff', enabled);
    section.toggleAttribute('data-seo-short', short);
    next?.toggleAttribute('data-seo-transition', enabled);

    if (enabled) {
      const source = wide ? section : track;
      let start = top - travel;
      if (short) {
        // In a short viewport the atlas pins when the CTA has scrolled into view.
        const ctaBottom = cta.getBoundingClientRect().bottom - atlas.getBoundingClientRect().top;
        start = Math.min(height * 0.24, height - ctaBottom - 20);
        section.style.setProperty('--seo-short-top', `${start}px`);
      }

      const duration = Math.round(height * 1.3);
      // Section 04's stage pins at the very top of the screen.
      const gap = next.getBoundingClientRect().top - source.getBoundingClientRect().top + start;
      const hold = duration * handoverAt;
      // At handover the next stage meets its sticky top. Until then the
      // extended principles pin remains in front of the overlapping Section 04.
      section.style.setProperty('--seo-hold', `${hold + Math.max(0, -gap)}px`);
      next.style.setProperty('--seo-overlap', `${Math.max(0, gap)}px`);
      layout = { source, start, duration };
    } else {
      timeline?.scrollTrigger.kill();
      timeline?.kill();
      timeline = undefined;
    }
    next?.dispatchEvent(new Event('seo-transition-layout'));
  }

  let run = 0; // The same progress, not stopped at 1: the green cover runs on past it.
  let lead = -1; // The same again, before it starts too: negative until then.

  function scrollProgress() {
    if (!layout) return (run = 0);
    const distance = layout.start - layout.source.getBoundingClientRect().top;
    lead = distance / layout.duration;
    run = Math.max(0, lead);
    if (!gsap || !ScrollTrigger) return clamp(distance / layout.duration);

    const start = window.scrollY - distance;
    if (!timeline) {
      scrollStart = start;
      timeline = gsap.fromTo(playhead, { progress: 0 }, {
        progress: 1,
        duration: 1,
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          start: () => scrollStart,
          end: () => scrollStart + layout.duration,
          scrub: true,
        },
      });
    } else if (triggerDirty || Math.abs(start - scrollStart) > 0.5) {
      scrollStart = start;
      timeline.scrollTrigger.refresh();
    }
    triggerDirty = false;
    timeline.scrollTrigger.update();
    return playhead.progress;
  }

  function updateFrame(progress, shrink, fade) {
    if (progress === lastProgress && framed) return;
    lastProgress = progress;
    if (progress <= revealAt) return;

    // Clip the section to the part that fills the viewport, then scale that
    // part about the viewport's centre. The clip lives in the section's own
    // coordinates, so its radius is divided by the scale to read as RADIUS.
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    const bounds = section.getBoundingClientRect();
    const scale = 1 - (1 - MIN_SCALE) * shrink - 0.05 * fade;
    const radius = RADIUS * smooth(clamp(shrink / 0.5)) / scale;
    const top = Math.max(0, -bounds.top);
    const bottom = Math.max(0, bounds.bottom - height);
    framed = true;
    section.style.transformOrigin = `${width / 2}px ${height / 2 - bounds.top}px`;
    section.style.transform = `scale(${scale.toFixed(4)})`;
    section.style.clipPath = `inset(${top.toFixed(1)}px 0 ${bottom.toFixed(1)}px 0 round ${radius.toFixed(2)}px)`;
    section.style.opacity = (1 - fade).toFixed(4);
    section.style.visibility = fade >= 1 ? 'hidden' : '';
  }

  function updateChrome(bounds, amount) {
    if (bounds.bottom <= header.offsetHeight / 2) amount = 0;
    // Section 04 provides chromeHandoff as its off-white comes in over the
    // green, so each element returns to its dark treatment.
    let handoff = next?.chromeHandoff?.() ?? null;
    const middle = header.offsetHeight / 2;
    // A section may say how light the header should be over it
    // (chromeLevel, js/about.js: 1 over its green, 0 over its off-white).
    const over = greens.find(element => {
      const green = element.getBoundingClientRect();
      return green.top <= middle && green.bottom > middle;
    });
    if (over) {
      amount = typeof over.chromeLevel === 'function' ? over.chromeLevel() : 1;
      handoff = null;
    }
    if (amount === lastChrome && !handoff && !lastHandoff) return;
    lastChrome = amount;
    lastHandoff = handoff;
    let active = false;
    chrome.forEach((element, index) => {
      const value = amount * (handoff ? 1 - handoff(element.getBoundingClientRect()) : 1);
      element.style.setProperty('--seo-chrome', value);
      active ||= value > 0;
    });
    body.toggleAttribute('data-seo-theme', active);
  }

  // Scrolling back into the principles, marks the green cover as reversing
  // (data-reversing) until scrolling stops or turns.
  let lastRunForDirection;
  let reverseTimer = 0;
  function trackDirection(active) {
    const previous = lastRunForDirection;
    lastRunForDirection = run;
    if (!active) {
      clearTimeout(reverseTimer);
      cover.removeAttribute('data-reversing');
      return;
    }
    if (previous === undefined || Math.abs(run - previous) < 0.0004) return;
    if (run > previous) {
      clearTimeout(reverseTimer);
      cover.removeAttribute('data-reversing');
      return;
    }
    cover.setAttribute('data-reversing', '');
    clearTimeout(reverseTimer);
    reverseTimer = setTimeout(() => cover.removeAttribute('data-reversing'), 520);
  }

  function update() {
    const bounds = next ? next.getBoundingClientRect() : { top: Infinity, bottom: Infinity };
    const progress = scrollProgress();
    // Give the section its own layer just before the zoom-out, so scaling it
    // reuses one rendering instead of redrawing it every frame (which can
    // flicker on a section this tall).
    section.toggleAttribute('data-seo-zooming', Boolean(layout) && lead > -0.35 && run < 1);
    const shrink = ease(clamp((progress - revealAt) / (shrunkAt - revealAt)));
    const fade = smooth(clamp((progress - fadeFrom) / (coverAt - fadeFrom)));
    const foreground = Boolean(layout && progress >= handoverAt && bounds.top <= 2);
    next?.toggleAttribute('data-seo-foreground', foreground);
    // The green cover stays on past the zoom-out; Section 04 turns
    // see-through in front of it meanwhile.
    cover.hidden = !layout || progress <= revealAt || run >= COVER_END;
    next?.toggleAttribute('data-seo-see-through', foreground && !cover.hidden);
    trackDirection(!cover.hidden && progress < handoverAt);
    updateFrame(progress, shrink, fade);

    // Section 04 lays its first search bar over the frame, empties it, and
    // changes its shape (js/recognition.js); it needs the frame's box.
    if (next?.frameHandoff) {
      const width = document.documentElement.clientWidth;
      const height = document.documentElement.clientHeight;
      const scale = 1 - (1 - MIN_SCALE) * shrink - 0.05 * fade;
      next.frameHandoff(layout ? {
        progress,
        handoverAt,
        x: width * (1 - scale) / 2,
        y: height * (1 - scale) / 2,
        w: width * scale,
        h: height * scale,
        radius: RADIUS * smooth(clamp(shrink / 0.5)),
      } : null);
    }

    // The header and contact button turn light as the frame's edge pulls clear
    // of them and the green shows behind (the frame shrinks symmetrically, so
    // its bottom edge clears the contact button at the same time).
    let chromeAmount = Number(bounds.top <= header.offsetHeight / 2);
    if (layout) {
      const scale = 1 - (1 - MIN_SCALE) * shrink;
      const edge = document.documentElement.clientHeight / 2 * (1 - scale);
      const size = header.offsetHeight;
      chromeAmount = progress <= revealAt ? 0 : Math.max(fade, smooth(clamp((edge - size * 0.3) / (size * 0.7))));
    }
    updateChrome(bounds, chromeAmount);
  }

  return { measure, update };
}
