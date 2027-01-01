import Swup from 'swup';
import SwupHeadPlugin from '@swup/head-plugin';
import SwupA11yPlugin from '@swup/a11y-plugin';
import SwupPreloadPlugin from '@swup/preload-plugin';
import { initWidgetSlots } from './widget-slots';
import { initRadialSliders } from './radial-slider';
import { initClocks } from './clock';
import { initProjectArchive } from './project-archive';
import { initProcessSteps } from './process-steps';
import { initLogoWallCycle } from './logo-wall';
import { initLogoDice } from './logo-dice';
import { initAccordions } from './accordion';
import { initQueuedScrollReveal } from './queued-reveal';
import { initNumberOdometer } from './odometer';
import { initAnimatedGrid } from './grid-overlay';
import { initRotatingImageTrail } from './image-trail';
import { initRotatingText } from './rotating-text';
import { initContactModal } from './contact-modal';
import { initContactForms } from './contact-form';
import { initWeather } from './weather';
import { initChristmas } from './christmas';
import { initSpotify } from './spotify';
import { initPageSpeed } from './pagespeed';
import { initReviewsWidget } from './reviews-widget';
import { initOfficeWidget } from './office-widget';
import { initStoriesWidget } from './stories-widget';
import { initStudioPosts } from './studio-posts';
import { initBunnyPlayers } from './bunny-player';
import { initBunnyPlayersAdvanced } from './bunny-player-advanced';
import { initReelPlayers } from './reel-player';
import { initVideoPickers } from './video-picker';
import { initStoryModals } from './story-modal';
import { initFooterLogo } from './footer-logo';
import { initCheckSectionThemeScroll } from './section-theme';
import { createScope, type PageScope } from './page-scope';
import { reviewPages } from '../data/site';

/**
 * One script for every page. Swup swaps only #swup (the page content) and #nav-back; navbar and
 * footer stay. The swap itself is instant; motion.css animates the new hero's content in.
 * Scripts inside new content are not run by Swup, so everything that belongs to page content
 * starts here on each page view and is cleaned up before the content is replaced.
 */
const pageInits: ((scope: PageScope) => (() => void) | void)[] = [initCheckSectionThemeScroll, initWidgetSlots, initRadialSliders, initClocks, initProjectArchive, initProcessSteps, initLogoWallCycle, initLogoDice, initAccordions, initQueuedScrollReveal, initNumberOdometer, initRotatingImageTrail, initRotatingText, initWeather, initChristmas, initSpotify, initPageSpeed, initReviewsWidget, initOfficeWidget, initStoriesWidget, initStudioPosts, initContactForms, initBunnyPlayers, initBunnyPlayersAdvanced, initReelPlayers, initVideoPickers, initStoryModals, initFooterLogo];

let scope: PageScope;
// One init at a time: a section that throws must not stop the others, and what it registered before throwing still goes.
const mount = () => {
  scope = createScope();
  for (const init of pageInits) {
    try {
      const cleanup = init(scope);
      if (cleanup) scope.add(cleanup);
    } catch (error) {
      console.error(error);
    }
  }
};
const unmount = () => scope.dispose();

mount();
initAnimatedGrid(); // once: the overlay sits outside #swup
initContactModal(); // once: the modal sits outside #swup too

// iOS Low Power Mode (and slow phones) run requestAnimationFrame at ~30fps; there is no API that says so directly.
// A median frame over 25ms sets html[data-low-power]: the radial fans stop drifting by themselves.
// shortcut: measured once per full page load, so switching Low Power Mode mid-visit counts from the next full load.
const frames: number[] = [];
const sampleFrame = (t: number) => {
  frames.push(t);
  if (frames.length < 21) return void requestAnimationFrame(sampleFrame);
  const deltas = frames.slice(1).map((f, i) => f - frames[i]).sort((a, b) => a - b);
  document.documentElement.toggleAttribute('data-low-power', deltas[10] > 25);
};
requestAnimationFrame(sampleFrame);

const swup = new Swup({
  containers: ['#swup', '#nav-back'],
  // No out/in animation on the page itself (it would expose the body background); see motion.css.
  animationSelector: false,
  // Review pages keep their own scripts: plain full page loads (as do links marked data-no-swup).
  // They have no #swup themselves, so links on them load normally too.
  ignoreVisit: (url, { el } = {}) =>
    !document.getElementById('swup') ||
    !!el?.closest('[data-no-swup]') ||
    reviewPages.some((p) => new URL(url, location.origin).pathname.startsWith(p)),
  plugins: [new SwupHeadPlugin({ awaitAssets: true }), new SwupA11yPlugin(), new SwupPreloadPlugin()],
});

swup.hooks.on('visit:start', () => {
  document.documentElement.removeAttribute('data-landing'); // the home entry animation is for the first load only
  document.dispatchEvent(new CustomEvent('flits:navigate')); // navbar closes its menus
});
swup.hooks.before('content:replace', unmount);
// Right after the swap (before paint): the new hero's content arrives, the yellow line flashes.
let arriving: number | undefined;
swup.hooks.on('content:replace', () => {
  const html = document.documentElement;
  html.classList.remove('is-arriving');
  void html.offsetWidth; // restart the animations on quick successive visits
  html.classList.add('is-arriving');
  clearTimeout(arriving);
  arriving = window.setTimeout(() => html.classList.remove('is-arriving'), 800);
});
swup.hooks.on('page:view', mount);
