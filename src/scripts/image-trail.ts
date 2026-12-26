import { reducedMotion, finePointer } from './media';
import type { PageScope } from './page-scope';

// This photo sets off photo-1010.ts, after which the counter starts again.
const EASTER_EGG = 1010;
const LOAD_AT = 700; // its code is fetched here, long before it is needed

/**
 * Osmo "Rotating Image Trail", unchanged except: fewer photos that stay longer and fade out instead of
 * spinning away (feedback 2026-10-24), typed, every [data-trail-area] on the page, started
 * per page view from app.ts (Swup) with a cleanup, and off with reduced motion. Moving the mouse over
 * the area spawns clones of the items in turn, which pop in and fade out.
 * Touch screens have no cursor: there a virtual one drifts through the area in a slow figure eight
 * while it is on screen, and feeds the same trail.
 */
export function initRotatingImageTrail(scope: PageScope) {
  if (reducedMotion()) return;

  document.querySelectorAll<HTMLElement>('[data-trail-area]').forEach((area) => {
    const collection = area.querySelector('[data-trail-collection]');
    if (!collection) return;

    const items = collection.querySelectorAll<HTMLElement>('[data-trail-item]');
    if (!items.length) return;

    // Distance logic
    let index = 0;
    let lastCloneX: number | null = null;
    let lastCloneY: number | null = null;
    const count = area.querySelector('[data-trail-count]'); // photos "taken" so far, in the viewfinder
    let taken = 0;
    let striking = false;

    const cardWidth = items[0].getBoundingClientRect().width;
    const stepDistance = cardWidth * 1.25; // Osmo 0.5: fewer photos
    const timers = new Set<number>();
    scope.add(() => timers.forEach(clearTimeout));
    const later = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        fn();
      }, ms);
      timers.add(id);
    };

    function spawnTrailItem(x: number, y: number) {
      const original = items[index];
      const clone = original.cloneNode(true) as HTMLElement;

      clone.style.left = x + 'px';
      clone.style.top = y + 'px';
      // Left and right in turn, never the same angle twice in a row
      clone.style.setProperty('--tilt', `${(index % 2 ? 1 : -1) * (3 + Math.random() * 7)}deg`);

      clone.setAttribute('data-trail-item', 'hidden');

      area.appendChild(clone);

      void clone.getBoundingClientRect();

      clone.setAttribute('data-trail-item', 'visible');

      later(() => clone.setAttribute('data-trail-item', 'transition-out'), 2200); // Osmo 400: stays longer
      later(() => clone.remove(), 2800);

      index = (index + 1) % items.length;
      if (count) {
        count.textContent = String(++taken).padStart(3, '0');
        if (taken === LOAD_AT) import('./photo-1010').catch(() => {});
        if (taken === EASTER_EGG) void easterEgg(count);
      }
      lastCloneX = x;
      lastCloneY = y;
    }

    async function easterEgg(counter: Element) {
      striking = true; // no photos meanwhile
      try {
        const { strike1010 } = await import('./photo-1010');
        await strike1010(area, counter, scope);
        taken = 0;
        counter.textContent = '000';
      } catch (error) {
        console.error(error); // offline: just keep counting
      }
      striking = false;
      lastCloneX = lastCloneY = null;
    }

    // Mouse movement logic (x, y relative to the area)
    const trailTo = (x: number, y: number, rect: DOMRect) => {
      if (striking) return;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) {
        lastCloneX = null;
        lastCloneY = null;
        return;
      }

      if (lastCloneX === null || lastCloneY === null) {
        spawnTrailItem(x, y);
        return;
      }

      const dx = x - lastCloneX;
      const dy = y - lastCloneY;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance >= stepDistance) {
        spawnTrailItem(x, y);
      }
    };
    const onMove = (event: MouseEvent) => {
      const rect = area.getBoundingClientRect();
      trailTo(event.clientX - rect.left, event.clientY - rect.top, rect);
      // -1 … 1 from the centre: the title leans away from the cursor (CSS)
      area.style.setProperty('--mx', (((event.clientX - rect.left) / rect.width) * 2 - 1).toFixed(3));
      area.style.setProperty('--my', (((event.clientY - rect.top) / rect.height) * 2 - 1).toFixed(3));
    };
    area.addEventListener('mousemove', onMove);

    // Touch: a virtual cursor on a figure eight (one loop ≈ 9s), only while the area is on screen
    if (!finePointer()) {
      let frame = 0;
      let start = 0;
      const drift = (now: number) => {
        start ||= now;
        const t = (now - start) / 1000;
        const rect = area.getBoundingClientRect();
        const x = rect.width * (0.5 + 0.36 * Math.sin(t * 0.7));
        const y = rect.height * (0.45 + 0.25 * Math.sin(t * 1.4));
        trailTo(x, y, rect);
        frame = scope.frame(drift);
      };
      const visibility = new IntersectionObserver(([entry]) => {
        cancelAnimationFrame(frame);
        if (entry?.isIntersecting) frame = scope.frame(drift);
      });
      scope.add(() => visibility.disconnect());
      visibility.observe(area);
    }
  });
}
