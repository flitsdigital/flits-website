import { gsap, CustomEase, osmo } from './gsap';
import { reducedMotion, finePointer } from './media';
import { radiusFor, arcPosition, wrapCentered, stepFor, rescaleOffset } from './radial-geometry';
import type { PageScope } from './page-scope';

/**
 * Radial Slider — items ride along a large circle and tilt with it.
 * Built on the Osmo "Radial Text Marquee" approach (GSAP, viewport pause, reduced motion),
 * adapted from text on a path to elements on an arc.
 *
 * [data-radial-slider-init]       wrapper
 *   -speed      px per second of drift: on hover with a mouse, always on touch    default 0
 *   -auto       px per second it always drifts with a mouse too, not only on hover   default 0 (off)
 *   -angle      tilt in degrees between neighbours (0 = straight row)     default 10
 *   -shape      arch (∩, sides drop) | valley (∪, sides rise)             default arch
 *   -equal      present: every item gets the height of the tallest one
 *   -drag       present: grab the items with the mouse or a finger and pull them along; they glide out on release
 *   -scroll     degrees the whole fan turns while it scrolls through the viewport   default 0
 * [data-radial-slider-track]      direct children are the items, the first one starts in the centre
 *                                 (it is also the only one shown before the script runs); the centre one gets
 *                                 [data-radial-slider-active] (style it in the section); a <video> in an item
 *                                 pauses when the item leaves the centre; stepping on while it plays starts the next one
 * [data-radial-slider-prev|next]  optional buttons: move one item, with easing; the wrapper gets
 *                                 --radial-slider-hand-x (centre of the gap beside the middle item)
 *                                 --radial-slider-item-height (only with equal: the tallest item)
 * --radial-slider-gap             optional CSS override of GAP in px, e.g. smaller on phones
 */
/** Visible space between neighbours, the same in every slider on the site (feedback 2026-10-24). */
const GAP = 96;
/** How far before the slider scrolls into view its photos start loading. */
const PRELOAD_MARGIN = '1500px 0px';
/** Pointer travel in px before a press counts as a drag. */
const DRAG_THRESHOLD = 4;
/** Fastest glide after letting go, in px per second. */
const MAX_FLING = 3000;

/** A GSAP ease from CSS: `cubic-bezier(a, b, c, d)` becomes a CustomEase, anything else is a GSAP ease name. */
function easeFromCss(value: string) {
  const bezier = value.match(/cubic-bezier\(([^)]+)\)/);
  if (!bezier) return value || 'expo.out';
  const [a, b, c, d] = bezier[1].split(',').map(parseFloat);
  return CustomEase.create('radial-intro', `M0,0 C${a},${b} ${c},${d} 1,1`);
}

/** Starts every slider on the page; ticker, observers and tweens go with the page scope. */
export function initRadialSliders(scope: PageScope) {
  const reduceMotion = reducedMotion();

  document.querySelectorAll<HTMLElement>('[data-radial-slider-init]').forEach((wrap) => {
    const track = wrap.querySelector<HTMLElement>('[data-radial-slider-track]');
    if (!track || !track.children.length) return;

    const num = (name: string, fallback: number) => Number(wrap.getAttribute(`data-radial-slider-${name}`) ?? fallback);
    const speed = reduceMotion ? 0 : num('speed', 0);
    const auto = reduceMotion ? 0 : num('auto', 0);
    const scrollTurn = reduceMotion ? 0 : num('scroll', 0);
    const angle = num('angle', 10);
    const shape = wrap.getAttribute('data-radial-slider-shape') === 'valley' ? 'valley' : 'arch';

    const originals = Array.from(track.children) as HTMLElement[];
    let items = [...originals];
    let step = 0;
    let radius = 1;
    let loop = 1;
    const state = { offset: 0 };
    let target = 0;
    let stepping: gsap.core.Tween | null = null;

    // Clone the set until the loop is comfortably wider than the visible area, so nothing pops in.
    const equal = wrap.hasAttribute('data-radial-slider-equal');
    const draggable = wrap.hasAttribute('data-radial-slider-drag');

    const layout = () => {
      if (equal) {
        // Reset first so a resize can shrink them again, then match the tallest.
        originals.forEach((el) => (el.style.minHeight = ''));
        const tallest = Math.max(...originals.map((el) => el.offsetHeight));
        items.forEach((el) => (el.style.minHeight = `${tallest}px`));
        wrap.style.setProperty('--radial-slider-item-height', `${tallest}px`);
      }
      const first = originals[0];
      const gap = parseFloat(getComputedStyle(wrap).getPropertyValue('--radial-slider-gap')) || GAP;
      const prevStep = step;
      const nextStep = stepFor(first.offsetWidth, first.offsetHeight, gap, angle);
      if (prevStep && Math.abs(nextStep - prevStep) > 0.5) {
        // The spacing really changed: finish a running step (it aims at the old spacing) and
        // keep the same item centred. Same spacing (e.g. the observer's first call): leave tweens alone.
        stepping?.progress(1);
        ({ offset: state.offset, target } = rescaleOffset(state.offset, prevStep, nextStep));
      }
      step = nextStep;
      radius = radiusFor(step, angle);
      wrap.style.setProperty('--radial-slider-hand-x', `${first.offsetWidth / 2 + gap / 2}px`);
      // Centre of the circle, relative to the track's middle, so CSS can rotate the whole fan along
      // its own arc (entry variant 12): below for arch (∩), above for valley (∪).
      if (Number.isFinite(radius)) track.style.setProperty('--radial-arc-origin', `${shape === 'arch' ? radius : -radius}px`);
      // Enough for the screen in either orientation: the video players start after this, so clones made later have dead buttons
      const widest = Math.max(wrap.clientWidth, screen.width, screen.height);
      // On a circle a half turn is all that can show: more items would only fill the bottom of it
      while (items.length * step < widest + 4 * step && items.length * angle < 180) {
        originals.forEach((el) => {
          const clone = el.cloneNode(true) as HTMLElement;
          clone.setAttribute('aria-hidden', 'true');
          clone.inert = !draggable; // inert items cannot be grabbed
          track.appendChild(clone);
          items.push(clone);
        });
      }
      loop = items.length * step;
      render();
    };

    // The item a running step goes to. The one it leaves is marked right away, not only once it is past the centre,
    // so its buttons can fade out as it sets off (video fan).
    const isTarget = (i: number) => Math.abs(wrapCentered(i * step + target, loop)) < step / 2;
    const markLeaving = (el: HTMLElement, i: number) =>
      el.toggleAttribute('data-radial-slider-leaving', !!stepping && el.hasAttribute('data-radial-slider-active') && !isTarget(i));

    const render = () => {
      items.forEach((el, i) => {
        const s = wrapCentered(i * step + state.offset, loop);
        const { x, y, rotation } = arcPosition(s, radius, shape);
        // z-index in tenths of a step, not px: a per-frame change forces a repaint instead of a cheap transform
        gsap.set(el, { x, y, rotation, xPercent: -50, yPercent: -50, zIndex: 1000 - Math.round((Math.abs(s) / step) * 10) });
        // Past a quarter turn an item hangs upside down on the bottom half of the circle, far below in the page
        // (screen made narrower after loading): never show it
        el.style.visibility = Math.abs(rotation) > 90 ? 'hidden' : '';
        const active = Math.abs(s) < step / 2;
        if (active === el.hasAttribute('data-radial-slider-active')) return;
        el.toggleAttribute('data-radial-slider-active', active);
        markLeaving(el, i);
        // A video stops once its item leaves the centre (video fan)
        if (!active) el.querySelectorAll('video').forEach((v) => v.pause());
        // A clone is only usable (e.g. its play button) while it is the centre item
        if (!originals.includes(el)) {
          el.inert = !active && !draggable;
          el.toggleAttribute('aria-hidden', !active);
        }
      });
    };

    // Drift on the GSAP ticker. With a mouse: only while hovering, or always (slower) with -auto. Touch screens have no hover, so there
    // it drifts by itself while on screen, and a tap toggles a lasting pause (WCAG 2.2.2).
    // The speed eases up and down over ~0.3s instead of jumping.
    const canHover = finePointer();
    const onHover = canHover && !auto;
    const pace = canHover && auto ? auto : speed;
    let hovered = false;
    let paused = false;
    let inView = true;
    let velocity = 0;
    let held = false; // pressed or being dragged
    if (speed > 0) {
      const drift = (_t: number, deltaMs: number) => {
        if (held) return;
        const lowPower = document.documentElement.hasAttribute('data-low-power'); // set in app.ts
        const moving = (onHover ? hovered : inView && !paused) && !stepping && !lowPower;
        velocity += ((moving ? pace : 0) - velocity) * Math.min(1, deltaMs / 300);
        if (Math.abs(velocity) < 0.5) return;
        state.offset -= (velocity * deltaMs) / 1000;
        render();
      };
      gsap.ticker.add(drift);
      scope.add(() => gsap.ticker.remove(drift));
      if (onHover) {
        wrap.addEventListener('pointerenter', () => (hovered = true));
        wrap.addEventListener('pointerleave', () => (hovered = false));
      } else {
        if (!canHover) wrap.addEventListener('click', (e) => {
          if (!(e.target as Element).closest('button')) paused = !paused;
        });
        const visibility = new IntersectionObserver((e) => (inView = !!e[0]?.isIntersecting));
        visibility.observe(wrap);
        scope.add(() => visibility.disconnect());
      }
    }

    // Drag: the items follow the pointer one to one. On release their speed goes to the drift ticker above,
    // which eases it back to the normal drift (or to a stop), so a flick glides on.
    if (draggable) {
      let lastX = 0;
      let lastTime = 0;
      let travel = 0;
      let flick = 0;
      let dragged = false;
      wrap.addEventListener('dragstart', (e) => e.preventDefault()); // the browser's own "drag this image"
      wrap.addEventListener('pointerdown', (e) => {
        if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest('button')) return;
        stepping?.kill();
        stepping = null;
        held = true;
        dragged = false;
        lastX = e.clientX;
        lastTime = e.timeStamp;
        travel = flick = velocity = 0;
      });
      wrap.addEventListener('pointermove', (e) => {
        if (!held || !e.isPrimary) return;
        const dx = e.clientX - lastX;
        travel += dx;
        if (!dragged) {
          if (Math.abs(travel) < DRAG_THRESHOLD) {
            lastX = e.clientX;
            return;
          }
          dragged = true;
          wrap.setPointerCapture(e.pointerId); // keeps following outside the slider
          wrap.toggleAttribute('data-radial-slider-dragging', true);
        }
        const elapsed = Math.max(1, e.timeStamp - lastTime);
        flick = 0.7 * ((dx / elapsed) * 1000) + 0.3 * flick;
        lastX = e.clientX;
        lastTime = e.timeStamp;
        state.offset += dx;
        render();
      });
      const release = (e: PointerEvent) => {
        if (!held || !e.isPrimary) return;
        held = false;
        wrap.removeAttribute('data-radial-slider-dragging');
        // Held still before letting go: no glide
        if (dragged && e.type === 'pointerup' && e.timeStamp - lastTime < 100) velocity = -gsap.utils.clamp(-MAX_FLING, MAX_FLING, flick);
      };
      // On window: a press that never became a drag has no capture, and can end outside the slider
      window.addEventListener('pointerup', release);
      window.addEventListener('pointercancel', release);
      scope.add(() => {
        window.removeEventListener('pointerup', release);
        window.removeEventListener('pointercancel', release);
      });
      // The click that ends a drag is not a tap (a tap pauses the drift on touch screens)
      wrap.addEventListener(
        'click',
        (e) => {
          if (!dragged) return;
          dragged = false;
          e.stopImmediatePropagation();
          e.preventDefault();
        },
        true,
      );
    }

    // Watching a video and stepping on: the next one plays too, with the sound as it was. Started inside the click
    // itself, because Safari only lets a video with sound begin there.
    const playNext = () => {
      const playing = items.map((el) => el.querySelector('video')).find((v) => v && !v.paused && !v.ended);
      if (!playing) return;
      const next = items.find((_, i) => isTarget(i));
      const video = next?.querySelector('video');
      if (!next || !video || video === playing) return;
      const { muted } = playing;
      playing.pause();
      video.muted = muted;
      if (video.paused) next.querySelector<HTMLElement>('[data-player-control="playpause"]')?.click();
    };

    // Steps chain from the previous target, so two quick clicks move two items.
    const go = (dir: 1 | -1) => {
      if (!stepping) target = Math.round(state.offset / step) * step;
      target -= dir * step;
      stepping?.kill();
      playNext();
      stepping = gsap.to(state, {
        offset: target,
        duration: reduceMotion ? 0 : 0.8, // the curve starts slowly, so a touch longer than 0.7s
        ease: osmo,
        onUpdate: render,
        onComplete: () => (stepping = null),
      });
      items.forEach(markLeaving);
    };
    wrap.querySelector('[data-radial-slider-prev]')?.addEventListener('click', () => go(-1));
    wrap.querySelector('[data-radial-slider-next]')?.addEventListener('click', () => go(1));
    // Without hand buttons: the slider itself takes focus and the arrow keys move it
    if (!wrap.querySelector('[data-radial-slider-prev]')) {
      wrap.tabIndex = 0;
      wrap.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        go(e.key === 'ArrowLeft' ? -1 : 1);
      });
    }
    scope.add(() => stepping?.kill());

    layout();
    // Entry intro, switched on from CSS (--radial-intro: <steps>): the items glide in along their own
    // arc from `steps` places further on, so they "roll" into the circle instead of popping in.
    const introSteps = parseFloat(getComputedStyle(wrap).getPropertyValue('--radial-intro')) || 0;
    if (introSteps && !reduceMotion) {
      const to = state.offset;
      state.offset = to + introSteps * step;
      render();
      stepping = gsap.to(state, {
        offset: to,
        duration: parseFloat(getComputedStyle(wrap).getPropertyValue('--radial-intro-duration')) || 1.6,
        delay: parseFloat(getComputedStyle(wrap).getPropertyValue('--radial-intro-delay')) || 0,
        ease: easeFromCss(getComputedStyle(wrap).getPropertyValue('--radial-intro-ease').trim()),
        onUpdate: render,
        onComplete: () => (stepping = null),
      });
    }
    // Scroll: the whole fan turns as one around the centre of its own circle (--radial-arc-origin, see the
    // track's CSS), scrubbed (0.6s catch-up) on the Osmo curve; it keeps turning until the fan is a full
    // screen past the top, so the turn is spread over a long scroll
    if (scrollTurn) {
      const turn = gsap.to(track, {
        rotation: -scrollTurn,
        ease: osmo,
        scrollTrigger: { trigger: wrap, start: 'top bottom', end: 'bottom -100%', scrub: 0.6 },
      });
      scope.add(() => {
        turn.scrollTrigger?.kill();
        turn.kill();
      });
    }
    // Lazy photos beside the screen are clipped by the section, so the browser would only fetch them once they
    // slide into view: an empty card. Fetch the whole set while the slider is still below the screen.
    const preload = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        wrap.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((img) => (img.loading = 'eager'));
        preload.disconnect();
      },
      { rootMargin: PRELOAD_MARGIN },
    );
    preload.observe(wrap);
    scope.add(() => preload.disconnect());
    const resize = new ResizeObserver(() => scope.frame(layout));
    scope.add(() => resize.disconnect());
    resize.observe(wrap);
    document.fonts?.ready.then(layout); // card heights change once the web fonts arrive
    wrap.dataset.radialSliderReady = '';
  });
}
