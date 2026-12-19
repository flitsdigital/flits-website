import { reducedMotion } from './media';
import { easeOut } from './motion';
import { initContactSteps } from './contact-form';

/**
 * The "Start een project" modal (ContactModal.astro): every link to /contact opens it instead of the
 * page ("Klik dan hier" and links marked data-no-modal still go there). The steps themselves:
 * initContactSteps (contact-form.ts), shared with the page form.
 * Runs once: the modal lives outside the Swup container.
 */
export function initContactModal() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-contact-modal]');
  if (!dialog) return;
  const form = dialog.querySelector('form')!;
  const steps = initContactSteps(form, {
    doneLabel: 'Sluiten',
    onDone: () => close(),
    onTitle: (id) => dialog.setAttribute('aria-labelledby', id),
  });

  // Closing leaves the way it came in (CSS: rises in on desktop, slides up as a sheet on phones), then
  // really closes. Opening again mid-way just cancels the exit.
  let exit: Animation[] = [];
  function stopExit() {
    exit.forEach((a) => a.cancel());
    exit = [];
  }

  function open() {
    stopExit();
    if (!dialog!.open) dialog!.showModal();
  }

  function close() {
    if (!dialog!.open || exit.length) return;
    const sheet = matchMedia('(max-width: 767px)').matches;
    const card = reducedMotion()
      ? [{ opacity: 1 }, { opacity: 0 }]
      : sheet
        ? [{ transform: 'none' }, { transform: 'translateY(100%)' }]
        : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(0.75rem) scale(0.98)' }];
    const timing = { duration: sheet ? 240 : 180, easing: easeOut(), fill: 'forwards' as const };
    exit = [dialog!.animate(card, timing)];
    try {
      exit.push(dialog!.animate([{ opacity: 1 }, { opacity: 0 }], { ...timing, duration: 150, pseudoElement: '::backdrop' }));
    } catch {
      // Firefox can't animate ::backdrop from script and throws; the card's exit below must still close the dialog
    }
    exit[0].finished.then(
      () => {
        dialog!.close();
        stopExit(); // drop the faded-out end state, so the next open's CSS entrance shows
      },
      () => {},
    );
  }

  dialog.querySelector('[data-contact-modal-close]')!.addEventListener('click', close);
  // A click on the backdrop lands on the dialog itself, outside the card
  // (pressed there too: selecting text and letting go outside the card must not close it).
  let pressedBackdrop = false;
  dialog.addEventListener('pointerdown', (e) => (pressedBackdrop = e.target === dialog));
  dialog.addEventListener('click', (e) => e.target === dialog && pressedBackdrop && close());
  // Escape: animate out too, instead of the browser's instant close
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  // Sent: start fresh next time
  dialog.addEventListener('close', () => steps.sent() && steps.reset());
  // A page change (e.g. "Klik dan hier") closes it; the dialog itself stays across Swup visits
  document.addEventListener('flits:navigate', close);

  // Capture phase, before Swup's link handling sees the click
  document.addEventListener(
    'click',
    (e) => {
      const link = (e.target as Element).closest?.<HTMLAnchorElement>('a[href]');
      // Also /contact/ and /contact#…, not only the exact href
      if (!link || link.hasAttribute('data-no-modal') || link.origin !== location.origin || link.pathname.replace(/\/$/, '') !== '/contact') return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab etc. still works
      e.preventDefault();
      e.stopPropagation();
      open();
    },
    true,
  );
}
