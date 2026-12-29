/**
 * The reel in ReelResult: a small mp4 from public/videos, so no HLS. Nothing loads until the visitor presses play;
 * from then on the browser's own controls do the work.
 */
import type { PageScope } from './page-scope';
import { pauseOthers, pauseOutOfView } from './bunny-player';
import { useChosenVolume } from './volume';

export function initReelPlayers(scope: PageScope) {
  document.querySelectorAll<HTMLElement>('[data-reel-player]').forEach((reel) => {
    const video = reel.querySelector('video');
    const button = reel.querySelector('button');
    if (!video || !button) return;
    const { signal } = scope;
    const playing = (on: boolean) => {
      reel.toggleAttribute('data-playing', on);
      video.controls = on;
    };
    button.addEventListener('click', () => {
      useChosenVolume(video);
      playing(true);
      video.focus({ preventScroll: true }); // the button goes away
      video.play().catch(() => playing(false));
    }, { signal });
    video.addEventListener('play', () => pauseOthers(video), { signal });
    video.addEventListener('ended', () => {
      if (document.fullscreenElement === video) document.exitFullscreen();
      video.currentTime = 0;
      playing(false);
    }, { signal });
    pauseOutOfView(reel, video, scope);
    scope.add(() => video.pause());
  });
}
