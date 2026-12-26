import { gsap, ScrollTrigger } from './gsap';
import { reducedMotion } from './media';
import type { PageScope } from './page-scope';

/**
 * Logo wall on /over-ons: every few seconds one tile turns a quarter, like a die, to the next logo.
 * One tile at a time, never the same place twice in a row; the logo that left joins the back of the queue,
 * so no logo is on the wall twice. Only while the wall is on screen and the tab is visible.
 * With reduced motion the tiles crossfade.
 */
export function initLogoDice(scope: PageScope) {
  const pause = 2.6; // seconds of rest between two tiles

  document.querySelectorAll<HTMLElement>('[data-logo-dice]').forEach((wall) => {
    const spare = wall.querySelector<HTMLTemplateElement>('[data-logo-dice-spare]');
    const cells = Array.from(wall.querySelectorAll<HTMLElement>('[data-logo-dice-cell]'));
    if (!spare || cells.length < 2) return;
    const queue = Array.from(spare.content.cloneNode(true).childNodes).filter((n): n is HTMLElement => n instanceof HTMLElement);
    if (!queue.length) return;

    const still = reducedMotion();
    let order: HTMLElement[] = [];
    let last: HTMLElement | undefined;
    let inView = false;
    let busy = false;
    let timer: gsap.core.Tween | undefined;
    const seen = () => inView && !document.hidden && !scope.signal.aborted;

    const nextCell = () => {
      if (!order.length) {
        order = gsap.utils.shuffle(cells.slice());
        if (order[0] === last) order.push(order.shift()!);
      }
      return (last = order.shift()!);
    };

    const wait = () => {
      timer?.kill();
      if (seen() && !busy) timer = gsap.delayedCall(pause, turnTile);
    };

    async function turnTile() {
      busy = true;
      const incoming = queue.shift()!;
      // The logo has to be there before the die turns
      const img = incoming.querySelector('img');
      if (img) {
        img.loading = 'eager';
        await img.decode().catch(() => {});
      }
      if (!seen()) {
        queue.unshift(incoming);
        busy = false;
        return wait();
      }

      const cell = nextCell();
      const outgoing = cell.firstElementChild as HTMLElement;
      const done = () => {
        cell.replaceChildren(incoming);
        gsap.set([outgoing, incoming], { clearProps: 'all' });
        queue.push(outgoing);
        busy = false;
        wait();
      };

      if (still) {
        cell.prepend(incoming);
        const fade = gsap.to(outgoing, { autoAlpha: 0, duration: 0.6, onComplete: done });
        scope.add(() => fade.kill());
        return;
      }

      // The two tiles become the front and the bottom of a die, as deep as the tile is high
      const half = cell.offsetHeight / 2;
      const die = document.createElement('div');
      die.className = 'logo-die';
      cell.append(die);
      die.append(outgoing, incoming);
      gsap.set(outgoing, { z: half });
      incoming.style.transform = `rotateX(-90deg) translateZ(${half}px)`;

      const turn = { angle: 0 };
      const render = () => {
        const tipped = Math.sin((turn.angle * Math.PI) / 90); // 0 flat, 1 halfway
        // A turning die is taller than its face: step back halfway, so it stays clear of its neighbours
        die.style.transform = `scale(${1 - 0.2 * tipped}) translateZ(${-half}px) rotateX(${turn.angle}deg)`;
        die.style.setProperty('--edge', String(tipped));
        outgoing.style.filter = `brightness(${1 - 0.22 * (turn.angle / 90)})`;
        incoming.style.filter = `brightness(${0.78 + 0.22 * (turn.angle / 90)})`;
      };
      render();
      const roll = gsap.to(turn, { angle: 90, duration: 1.1, ease: 'power3.inOut', onUpdate: render, onComplete: done });
      scope.add(() => roll.kill());
    }

    const trigger = ScrollTrigger.create({
      trigger: wall,
      start: 'top 80%',
      end: 'bottom 20%',
      onToggle: (self) => {
        inView = self.isActive;
        wait();
      },
    });
    inView = trigger.isActive;
    wait();
    scope.add(() => {
      trigger.kill();
      timer?.kill();
    });
    document.addEventListener('visibilitychange', wait, { signal: scope.signal });
  });
}
