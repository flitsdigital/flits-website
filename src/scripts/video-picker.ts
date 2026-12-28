/** VideoPicker: the video that starts comes forward (bunny-player.ts already pauses the others). */
import type { PageScope } from './page-scope';

export function initVideoPickers(scope: PageScope) {
  document.querySelectorAll<HTMLElement>('[data-video-picker]').forEach((picker) => {
    const slots = [...picker.children] as HTMLElement[];
    const placeOf = (slot: HTMLElement) => slot.style.getPropertyValue('--at');
    // media events don't bubble: listen on the way down
    picker.addEventListener('play', (e) => {
      const chosen = slots.find((slot) => slot.contains(e.target as Node));
      if (!chosen) return;
      // Three videos: the chosen one trades places with the one in the middle
      const middle = slots.find((slot) => placeOf(slot) === '0');
      if (middle && middle !== chosen) {
        middle.style.setProperty('--at', placeOf(chosen));
        chosen.style.setProperty('--at', '0');
      }
      slots.forEach((slot) => slot.toggleAttribute('data-active', slot === chosen));
    }, { capture: true, signal: scope.signal });
  });
}
