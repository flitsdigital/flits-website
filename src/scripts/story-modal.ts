import type { PageScope } from './page-scope';

/**
 * The founders' stories on /over-ons (StoryModal.astro): a photo with data-story-open="<dialog id>" opens its
 * modal. Escape is the browser's own; the way in and out is CSS.
 */
export function initStoryModals({ signal }: PageScope) {
  document.querySelectorAll<HTMLDialogElement>('[data-story-modal]').forEach((dialog) => {
    const close = () => dialog.close();
    document.querySelector(`[data-story-open="${dialog.id}"]`)?.addEventListener('click', () => dialog.showModal(), { signal });
    dialog.querySelector('[data-story-close]')!.addEventListener('click', close, { signal });
    // A click on the backdrop lands on the dialog itself
    // (pressed there too: selecting text and letting go outside the card must not close it).
    let pressedBackdrop = false;
    dialog.addEventListener('pointerdown', (e) => (pressedBackdrop = e.target === dialog), { signal });
    dialog.addEventListener('click', (e) => e.target === dialog && pressedBackdrop && close(), { signal });
    document.addEventListener('flits:navigate', close, { signal }); // browser back while it is open
  });
}
