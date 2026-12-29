import { gsap, ScrollTrigger } from './gsap';
import { finePointer, reducedMotion } from './media';
import type { PageScope } from './page-scope';

/**
 * Everything that moves on /waarom: the flames on "BRAND", the guess-the-brand cards, the text that lights up,
 * the five things that get one look, and the checklist. Each part works on its own data attribute and does nothing
 * on the other pages. With reduced motion everything still works, it just does not move.
 */
export function initBrandPage(scope: PageScope) {
  const all = <T extends HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];
  const { signal } = scope;
  const timers = new Set<number>();
  const later = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      fn();
    }, ms);
    timers.add(id);
    return id;
  };
  scope.add(() => timers.forEach((id) => clearTimeout(id)));

  /* ---------- Flames: "BRAND" burns for a moment and goes out by itself; hover or tap lights it again ---------- */
  all('[data-brand-fire]').forEach((fire) => {
    if (reducedMotion()) return;
    let out: number | undefined;
    const light = () => {
      clearTimeout(out);
      fire.dataset.brandFire = 'lit';
    };
    const extinguish = (ms: number) => {
      clearTimeout(out);
      out = later(() => {
        fire.dataset.brandFire = 'out'; // the smoke is a CSS animation on this state
      }, ms);
    };
    later(light, 350);
    later(() => extinguish(0), 3200);
    fire.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && light(), { signal });
    fire.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && extinguish(250), { signal });
    fire.addEventListener(
      'click',
      () => {
        light();
        if (!finePointer()) extinguish(2400);
      },
      { signal },
    );
  });

  /* ---------- Guess the brand: a card turns over; after the third one the last word gets its yellow marker ---------- */
  all('[data-brand-quiz]').forEach((quiz) => {
    const cards = all<HTMLButtonElement>('[data-brand-card]', quiz);
    const seen = new Set<HTMLElement>();
    const show = (card: HTMLElement, open: boolean) => {
      card.setAttribute('aria-expanded', String(open));
      card.querySelector('[data-card-front]')!.setAttribute('aria-hidden', String(open));
      card.querySelector('[data-card-back]')!.setAttribute('aria-hidden', String(!open));
    };
    cards.forEach((card) => {
      show(card, false);
      card.addEventListener(
        'click',
        () => {
          show(card, card.getAttribute('aria-expanded') !== 'true');
          seen.add(card);
          quiz.toggleAttribute('data-quiz-done', seen.size === cards.length);
        },
        { signal },
      );
    });
  });

  /* ---------- Five things: from five looks to one, tile by tile, as if a roller goes over them ---------- */
  all('[data-brand-switch]').forEach((demo) => {
    const options = all<HTMLButtonElement>('[data-switch-to]', demo);
    const set = (state: string) => {
      demo.dataset.brandSwitch = state;
      options.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.switchTo === state)));
      all('[data-switch-text]', demo).forEach((el) => el.setAttribute('aria-hidden', String(el.dataset.switchText !== state)));
    };
    let touched = false;
    options.forEach((b) =>
      b.addEventListener(
        'click',
        () => {
          touched = true;
          set(b.dataset.switchTo!);
        },
        { signal },
      ),
    );
    set('messy');
    // Who only scrolls sees it too: once, when most of it is on screen
    const stage = demo.querySelector('[data-switch-stage]')!;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        later(() => !touched && set('whole'), 1800);
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    io.observe(stage);
    scope.add(() => io.disconnect());
  });

  /* ---------- Checklist: the bolt fills up and the line under it follows the score ---------- */
  all('[data-brand-check]').forEach((check) => {
    const boxes = all<HTMLInputElement>('input[type="checkbox"]', check);
    const score = check.querySelector<HTMLElement>('[data-check-score]')!;
    const line = check.querySelector<HTMLElement>('[data-check-line]')!;
    // [from this score, line]; the last one that fits counts
    const lines = JSON.parse(check.dataset.brandCheck!) as [number, string][];
    const update = () => {
      const n = boxes.filter((b) => b.checked).length;
      check.style.setProperty('--score', String(n / boxes.length));
      check.toggleAttribute('data-check-full', n === boxes.length);
      score.textContent = String(n);
      line.textContent = lines.filter(([from]) => n >= from).at(-1)![1];
    };
    boxes.forEach((b) => b.addEventListener('change', update, { signal }));
    update(); // the browser may have kept the ticks after a reload
  });

  /* ---------- Text that lights up word by word while you scroll ---------- */
  if (reducedMotion()) return;
  const ctx = gsap.context(() => {
    all('[data-brand-words]').forEach((text) => {
      gsap.fromTo(
        all('[data-word]', text),
        { opacity: 0.14 },
        { opacity: 1, ease: 'none', stagger: 0.1, duration: 0.4, scrollTrigger: { trigger: text, start: 'top 78%', end: 'bottom 55%', scrub: 0.4 } },
      );
      all('[data-word-icon]', text).forEach((icon) => {
        ScrollTrigger.create({ trigger: icon, start: 'top 62%', onEnter: () => icon.setAttribute('data-word-icon', 'on'), onLeaveBack: () => icon.setAttribute('data-word-icon', '') });
      });
    });
  });
  scope.add(() => ctx.revert());
}
