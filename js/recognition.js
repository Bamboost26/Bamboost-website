// Section 04, Recognition: a group chat of the questions people ask Google,
// answered by Bamboost.
//
// One master GSAP timeline, scrubbed by ScrollTrigger across the section,
// drives a handful of numbers. render() turns them into the whole picture,
// so every frame is a pure function of scroll position and the sequence
// reverses exactly:
//
//   arrive    Section 03's shrinking frame (js/seo-transition.js) has become one
//             large search bar; the first question is typed into it, and the
//             bar settles as the first message of a chat beside "Sound familiar?"
//   journey   the questions arrive like messages in a group chat, one per
//             scroll step, all on the left; the conversation moves up and the
//             oldest fade (on phones, under the heading). After the last
//             question Bamboost is typing on the right, and its reply,
//             "We've got you.", takes the typing indicator's place.
//
//   outro     the reply grows to fill the screen in forest green, its words to
//             the middle. The About section (js/about.js) pins over this last
//             frame and carries on from it: the words dissolve into dust that
//             gathers into Bamboost's logo.
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = value => {
  const t = clamp(value);
  return t * t * (3 - 2 * t);
};
const inOut = value => {
  const t = clamp(value);
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
};
const lerp = (a, b, t) => a + (b - a) * t;
// Eases out past the end and back, for a message landing with a little give.
const backOut = value => {
  const t = clamp(value) - 1;
  const s = 1.25;
  return 1 + t * t * ((s + 1) * t + s);
};

const MOVE = 0.5; // Share of each step's scroll spent bringing in the next message; the rest holds.
const STEP = 0.45; // Scroll length of each message step, in screens.
const SEG = { // Scroll length of each phase, in screens.
  arrive: 1.6,
  journey: 12 * STEP, // ten more questions, the typing indicator, the reply
  hold: 0.7, // the reply stays before it grows
  outro: 1.2, // the reply fills the screen
};
// Plus the pinned screen itself.
const PACE = 0.65; // The real scroll for each screen above.
const SCREENS = Object.values(SEG).reduce((sum, value) => sum + value, 0) * PACE + 1;

// The search bar Section 03's frame turns into.
const PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const MIC = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-3.08A7 7 0 0 0 19 11h-2Z"/></svg>';
const LENS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 9.5V8A2.5 2.5 0 0 1 6 5.500h1.500L9 3.500h6l1.500 2H18A2.5 2.5 0 0 1 20.500 8v1.500M3.500 15v2.500A2.500 2.500 0 0 0 6 20h5.500"/><circle cx="12" cy="12.500" r="3.500" fill="currentColor" stroke="none"/><circle cx="18.700" cy="18.500" r="2" fill="currentColor" stroke="none"/></svg>';
const AI_MODE = '<span class="rq-ai"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10.500 5.500a6 6 0 1 0 5.700 7.200M14.600 16l5.200 5.200"/><path d="M18 1.500c.5 2.900 1.600 4 4.500 4.500-2.900.5-4 1.600-4.500 4.500-.5-2.900-1.600-4-4.500-4.500 2.900-.5 4-1.600 4.500-4.500Z" fill="currentColor" stroke="none"/></svg><span>AI Mode</span></span>';

const section = document.getElementById('recognition');
const { gsap, ScrollTrigger } = window;
const motion = matchMedia('(prefers-reduced-motion: no-preference)');
if (section && gsap && ScrollTrigger && motion.matches) start();

function start() {
  gsap.registerPlugin(ScrollTrigger);
  section.setAttribute('data-rq-live', '');

  const stage = section.querySelector('.rq-stage');
  const field = section.querySelector('.rq-field');
  const heading = field.querySelector('.rq-heading');
  const questions = [...field.querySelectorAll('.rq-msg:not(.rq-typing, .rq-reply)')];
  const typing = field.querySelector('.rq-typing');
  const reply = field.querySelector('.rq-reply');
  // Every entry of the chat in order; the reply takes the typing indicator's place.
  const items = [...questions, typing, reply];
  const T = questions.length; // the typing indicator's index
  const LAST = items.length - 1; // the reply's
  const titles = [...heading.querySelectorAll('.rq-title')];
  const subs = [...heading.querySelectorAll('.rq-sub, .rq-head-cta')];
  const header = document.getElementById('top-bar');

  // Section 03's frame becomes the first question. js/seo-transition.js reports
  // the frame's box while it shrinks; this card covers it, empties it, turns
  // into a large search bar, and, once the section has taken over, has the
  // question typed into it before settling as the first message.
  const card = document.createElement('div');
  card.className = 'rq-bar rq-card';
  card.setAttribute('aria-hidden', 'true');
  card.innerHTML = `${PLUS}<span class="rq-q"></span><span class="rq-tools">${MIC}${LENS}${AI_MODE}</span>`;
  document.body.append(card);
  const cardWords = card.querySelector('.rq-q');
  const question = questions[0].querySelector('.rq-q').textContent.trim();
  const principles = document.getElementById('principles');
  let frameState = null;
  let big = { w: 0, h: 0, font: 20 };
  let bubble = { dx: 0, dy: 0, w: 0, h: 0, font: 16, radius: 16 }; // the first message's bubble
  let typed = -1;
  const settleOf = a => inOut((a - 0.4) / 0.25);

  const S = { arrive: 0, journey: 0, outro: 0 };

  // The reply grows to fill the screen.
  const take = stage.querySelector('.rq-takeover');
  const takeWords = take.querySelector('.rq-take-reply');
  let replyBox = { dx: 0, dy: 0, w: 0, h: 0, padX: 0, padY: 0, font: 16, radius: 12, textW: 0, textH: 0, big: 1 };
  let takeBox = null; // the green's box on screen, in the stage's coordinates
  let W = 0;
  let H = 0;
  let homes = []; // each entry's box, in the conversation's own coordinates
  let feed = { anchor: 0, top: 0 }; // where the newest entry ends; where older ones fade out
  let paper = 0; // how far the off-white has come in
  let slide = 0; // how far right a new message starts

  let refreshTimer = 0;
  const refresh = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 120);
  };

  // Layout ----------------------------------------------------------------

  // Wide screens: "Sound familiar?" on the left, the conversation on the right:
  // the questions on its left edge, Bamboost on its right. Phones and narrow
  // screens: the heading at the top, the conversation below it.
  function measure() {
    W = stage.clientWidth;
    H = stage.clientHeight;
    if (!W || !H) return;
    const compact = W < 900;
    section.toggleAttribute('data-rq-compact', compact);
    section.style.height = `${Math.round(SCREENS * H)}px`;

    const side = clamp(W * 0.042, 20, 64); // the page's own side padding
    const left = side;
    // About 45% of the width for the headline, 55% for the conversation.
    const colL = compact ? 16 : W * 0.47;
    // The right edge mirrors the left: Bamboost's bubble ends as far from the
    // right as the heading starts from the left (its little tail goes past).
    const colR = compact ? W - 20 : W - side;
    const colW = colR - colL;
    heading.style.maxWidth = compact ? `${W - 40}px` : `${W * 0.45 - left}px`;
    items.forEach(item => { item.style.maxWidth = `${colW * (compact ? 0.86 : 0.74)}px`; });
    const head = { w: heading.offsetWidth, h: heading.offsetHeight };
    let place;
    let headBottom = 0;
    if (compact) {
      const top = header.offsetHeight + 18;
      headBottom = top + head.h;
      place = { left: '20px', top: `${top}px`, translate: '0 0', textAlign: 'left' };
    } else {
      // High in the screen, like a poster's headline, without running off the bottom.
      const top = Math.max(header.offsetHeight + 12, Math.min(header.offsetHeight + H * 0.07, H - head.h - 32));
      place = { left: `${left}px`, top: `${top}px`, translate: '0 0', textAlign: 'left' };
    }
    Object.assign(heading.style, place);

    // Short enough on wide screens that a question never crosses the heading.
    slide = compact ? W * 0.45 : Math.min(W * 0.12, 180);
    const gap = compact ? 18 : 36;
    let y = 0;
    homes = [];
    items.forEach((item, i) => {
      const w = item.offsetWidth;
      const h = item.offsetHeight;
      if (i === LAST) y = homes[T].y; // in the typing indicator's place
      // Right-hand messages line up by the bubble itself, not its tail.
      const body = item.querySelector('.rq-bubble');
      const bodyRight = body ? body.offsetLeft + body.offsetWidth : w;
      homes.push({ x: i >= T ? colR - bodyRight : colL, y, w, h });
      y += h + gap;
    });
    // The newest message ends a little above the WhatsApp button (fixed in
    // the bottom right corner), so the button never covers the reply.
    const float = document.querySelector('.contact-float');
    const floatBox = float?.getBoundingClientRect();
    const floatTop = floatBox && floatBox.height ? floatBox.top : Infinity;
    feed = {
      anchor: Math.min(compact ? H - 86 : H * 0.8, floatTop - 14),
      top: compact ? headBottom + 14 : header.offsetHeight + 28,
    };
    const first = questions[0].querySelector('.rq-bubble');
    const firstStyle = getComputedStyle(first);
    bubble = {
      dx: first.offsetLeft,
      dy: first.offsetTop,
      w: first.offsetWidth,
      h: first.offsetHeight,
      font: parseFloat(firstStyle.fontSize) || 16,
      radius: parseFloat(firstStyle.borderTopLeftRadius) || 16,
    };

    // The large search bar the frame turns into: as wide as the whole question,
    // so the typed words fill it (on phones, as wide as the screen allows).
    big.font = W < 700 ? 17 : clamp(W * 0.0155, 18, 24);
    card.toggleAttribute('data-compact', W < 700);
    card.toggleAttribute('data-phone', W < 700);
    card.style.width = 'auto';
    card.style.height = 'auto';
    card.style.fontSize = `${big.font}px`;
    cardWords.textContent = question;
    const fits = Math.ceil(card.offsetWidth) + 4;
    const room = W < 700 ? W - 32 : W * 0.8;
    big.w = Math.min(fits, room);
    card.toggleAttribute('data-compact', W < 700 || fits > room);
    card.style.width = `${big.w}px`;
    big.h = card.offsetHeight;
    // The reply's bubble, where the green starts, and how large its words grow.
    const rb = reply.querySelector('.rq-bubble');
    const rbStyle = getComputedStyle(rb);
    const rq = rb.querySelector('.rq-q');
    // The words alone, without the room left at the end for the time.
    const words = document.createRange();
    words.selectNodeContents(rq.firstChild);
    const wordsBox = words.getBoundingClientRect();
    // Undo the message's own entrance scale, if any.
    const shown = rq.getBoundingClientRect().width / Math.max(1, rq.offsetWidth) || 1;
    replyBox = {
      dx: rb.offsetLeft,
      dy: rb.offsetTop,
      w: rb.offsetWidth,
      h: rb.offsetHeight,
      padX: rq.offsetLeft, // where the words sit inside the bubble (below the name)
      padY: rq.offsetTop,
      font: parseFloat(rbStyle.fontSize) || 16,
      radius: parseFloat(rbStyle.borderTopLeftRadius) || 12,
      textW: wordsBox.width / shown || rq.offsetWidth,
      textH: rq.offsetHeight,
    };
    const bigFont = compact ? W * 0.13 : Math.min(W * 0.085, H * 0.15, 140);
    replyBox.big = Math.min(bigFont / replyBox.font, (W * 0.88) / Math.max(1, replyBox.textW));
    // The words are set at their final, large size and scaled down from it
    // (drawOutro), so they stay sharp all the way: scaling small text up
    // enlarges its pixels.
    takeWords.style.fontSize = `${replyBox.font * replyBox.big}px`;
    takeWords.style.width = `${Math.ceil((replyBox.textW + 1) * replyBox.big)}px`;

    typed = -1;
    if (principles) card.style.setProperty('--rq-card-from', getComputedStyle(principles).backgroundColor);
    render();
    section.dispatchEvent(new Event('rq-measured'));
  }

  // Geometry --------------------------------------------------------------

  // How many entries have arrived at journey position j (fractional while the
  // next one comes in): each step holds, then brings in the next entry.
  function progressOf(j) {
    const k = Math.floor(j);
    if (k >= LAST) return LAST;
    return k + inOut((j - k - (1 - MOVE)) / MOVE);
  }
  // How far the conversation has moved up, so the newest entry ends at the anchor.
  function offsetAt(p) {
    const k = Math.min(LAST, Math.floor(p));
    const next = Math.min(LAST, k + 1);
    const end = i => homes[i].y + homes[i].h;
    return feed.anchor - lerp(end(k), end(next), p - k);
  }

  // Render ----------------------------------------------------------------

  const fixed = value => value.toFixed(2);

  function render() {
    if (!W || !homes.length) return;
    // The off-white comes in over Section 03's green while the first question
    // is typed, solid before that green goes.
    paper = smooth((S.arrive - 0.05) / 0.3);
    stage.style.setProperty('--rq-bg', paper.toFixed(3));
    const p = progressOf(S.journey);
    const off = offsetAt(p);
    const first = smooth((settleOf(S.arrive) - 0.7) / 0.3); // takes over from the search bar
    // The reply grows into the green; the rest of the chat gives way.
    // Grows over most of the phase, then holds for the About section to take over.
    const o = S.outro;
    const grow = inOut(o / 0.85);
    const away = 1 - smooth(grow / 0.45);
    items.forEach((item, i) => {
      const b = homes[i];
      const arrived = i ? smooth(p - (i - 1)) : first;
      // Each new message slides in from its own side, like a chat app, with a
      // slight overshoot as it lands: the questions from the left, Bamboost
      // (typing, then its reply) from the right.
      const side = i >= T ? 1 : -1;
      const x = b.x + (i ? (1 - backOut(arrived)) * slide * side : 0);
      const y = b.y + off;
      const scale = i ? 0.94 + 0.06 * arrived : 1;
      // Older messages fade as they move up past the top of the conversation.
      // Full strength early in the entrance, so the words read while they rise.
      let opacity = (i ? smooth(arrived / 0.25) : arrived) * smooth((y - feed.top) / 56);
      // The typing indicator gives way as the reply comes in.
      if (i === T) opacity *= 1 - smooth((p - T) / 0.45);
      // The green takes the reply's place.
      opacity *= i === LAST ? Number(o <= 0) : away;
      item.style.transform = `translate3d(${fixed(x)}px, ${fixed(y)}px, 0) scale(${scale.toFixed(4)})`;
      item.style.opacity = opacity.toFixed(3);
    });
    typing.toggleAttribute('data-on', p > T - 1 && p < LAST);

    // The heading holds still: it arrives with the first message, the
    // supporting line just after.
    const headIn = smooth((S.arrive - 0.5) / 0.3);
    const subIn = smooth((S.arrive - 0.6) / 0.3);
    // Hidden (and so not clickable) while it is not on screen.
    heading.style.visibility = headIn > 0.01 && away > 0.01 ? '' : 'hidden';
    heading.style.opacity = away.toFixed(3);
    titles.forEach(element => {
      element.style.opacity = headIn.toFixed(3);
      element.style.transform = `translateY(${fixed((1 - headIn) * 24)}px)`;
    });
    subs.forEach(element => {
      element.style.opacity = subIn.toFixed(3);
      element.style.transform = `translateY(${fixed((1 - subIn) * 16)}px)`;
    });

    drawCard();
    drawOutro(o, grow);
  }

  // "We've got you." grows from its bubble to fill the screen, its words to the
  // middle, where the About section picks them up.
  function drawOutro(o, grow) {
    if (o <= 0) {
      take.style.visibility = 'hidden';
      takeBox = null;
      return;
    }
    const home = homes[LAST];
    const from = { x: home.x + replyBox.dx, y: home.y + offsetAt(LAST) + replyBox.dy, w: replyBox.w, h: replyBox.h };
    const box = { x: lerp(from.x, 0, grow), y: lerp(from.y, 0, grow), w: lerp(from.w, W, grow), h: lerp(from.h, H, grow) };
    takeBox = box;
    take.style.visibility = 'visible';
    take.style.transform = `translate3d(${fixed(box.x)}px, ${fixed(box.y)}px, 0)`;
    take.style.width = `${fixed(box.w)}px`;
    take.style.height = `${fixed(box.h)}px`;
    take.style.borderRadius = `${fixed(lerp(replyBox.radius, 0, grow))}px`;
    const scale = lerp(1, replyBox.big, grow);
    const tx = lerp(replyBox.padX, (box.w - replyBox.textW * scale) / 2, grow);
    const ty = lerp(replyBox.padY, (box.h - replyBox.textH * scale) / 2, grow);
    takeWords.style.transform = `translate3d(${fixed(tx)}px, ${fixed(ty)}px, 0) scale(${(scale / replyBox.big).toFixed(5)})`;
  }

  // Where the reply's words end up, in the stage's coordinates, so the About
  // section can draw them in exactly the same place.
  section.replyEnd = () => {
    if (!W || !homes.length) return null;
    const scale = replyBox.big;
    return {
      text: takeWords.textContent,
      x: (W - replyBox.textW * scale) / 2,
      y: (H - replyBox.textH * scale) / 2,
      font: replyBox.font * scale,
      lineBox: replyBox.textH * scale,
      width: replyBox.textW * scale,
      W,
      H,
    };
  };

  // Section 03's frame → the large search bar → the first message.
  function drawCard() {
    const f = frameState;
    const a = S.arrive;
    const settle = settleOf(a);
    if (!W || !homes.length || (a <= 0 && (!f || f.progress <= 0.5)) || settle >= 1) {
      card.style.visibility = 'hidden';
      return;
    }
    const before = a <= 0; // Still Section 03's zoom-out.
    const cover = before ? smooth((f.progress - 0.5) / 0.1) : 1;
    const morph = before ? inOut((f.progress - 0.6) / (f.handoverAt - 0.6)) : 1;
    const frame = stage.getBoundingClientRect();
    const ox = frame.left;
    const oy = before ? 0 : frame.top;
    const bigBox = { x: ox + (W - big.w) / 2, y: oy + (H - big.h) / 2, w: big.w, h: big.h };
    const home = homes[0];
    const homeBox = { x: ox + home.x + bubble.dx, y: oy + home.y + offsetAt(0) + bubble.dy, w: bubble.w, h: bubble.h };
    const from = before ? f : bigBox;
    const to = before ? bigBox : homeBox;
    const t = before ? morph : settle;
    const box = { x: lerp(from.x, to.x, t), y: lerp(from.y, to.y, t), w: lerp(from.w, to.w, t), h: lerp(from.h, to.h, t) };
    const pill = big.h / 2;
    const radius = before ? lerp(f.radius, pill, morph) : lerp(pill, bubble.radius, settle);
    const chars = before ? 0 : Math.round(question.length * clamp((a - 0.04) / 0.3));
    if (chars !== typed) {
      typed = chars;
      cardWords.textContent = question.slice(0, chars);
    }
    const content = before ? smooth((morph - 0.55) / 0.45) : 1;
    card.toggleAttribute('data-typing', content > 0.5 && settle <= 0);
    card.style.visibility = 'visible';
    card.style.transform = `translate3d(${fixed(box.x)}px, ${fixed(box.y)}px, 0)`;
    card.style.width = `${fixed(box.w)}px`;
    card.style.height = `${fixed(box.h)}px`;
    card.style.borderRadius = `${fixed(radius)}px`;
    card.style.fontSize = `${fixed(before ? big.font : lerp(big.font, bubble.font, settle))}px`;
    // It hands over to the first message as it lands.
    card.style.opacity = (cover * (1 - smooth((settle - 0.7) / 0.3))).toFixed(3);
    card.style.setProperty('--rq-card-mix', smooth(morph).toFixed(3));
    card.style.setProperty('--rq-card-content', content.toFixed(3));
    card.style.setProperty('--rq-card-icons', (1 - smooth(settle / 0.3)).toFixed(3));
  }
  section.frameHandoff = state => {
    frameState = state;
    drawCard();
  };

  // The header and contact button are light over Section 03's green
  // (js/seo-transition.js sets them) and return to their dark treatment as
  // this section's off-white comes in.
  // The green the reply grows into turns them light again where it covers them.
  section.chromeHandoff = () => {
    if (paper <= 0) return null;
    if (!takeBox) return () => paper;
    const frame = stage.getBoundingClientRect();
    return rect => {
      const x = rect.left + rect.width / 2 - frame.left - takeBox.x;
      const y = rect.top + rect.height / 2 - frame.top - takeBox.y;
      const covered = x >= 0 && y >= 0 && x <= takeBox.w && y <= takeBox.h;
      return covered ? 0 : paper;
    };
  };

  // The master timeline -----------------------------------------------------

  measure();
  // It starts as this section's stage pins, at the moment it takes over from
  // Section 03's zoom-out (which pulls it up to meet that moment).
  const timeline = gsap.timeline({
    defaults: { ease: 'none' },
    onUpdate: render,
    scrollTrigger: { trigger: section, start: 'top top', end: 'bottom bottom', scrub: true },
  });
  timeline
    .to(S, { arrive: 1, duration: SEG.arrive })
    .to(S, { journey: LAST, duration: SEG.journey })
    .to({}, { duration: SEG.hold })
    .to(S, { outro: 1, duration: SEG.outro });

  // Re-measure when the screen changes; re-read trigger positions when the
  // page above changes height (or Section 03 changes the overlap).
  new ResizeObserver(() => {
    measure();
    refresh();
  }).observe(stage);
  new ResizeObserver(refresh).observe(document.body);
  section.addEventListener('seo-transition-layout', refresh);
  document.fonts.ready.then(() => {
    measure();
    refresh();
  });
  section.dispatchEvent(new Event('rq-ready'));
}
