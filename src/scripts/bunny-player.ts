// @ts-nocheck -- Osmo code kept as delivered (untyped JS)
import { reducedMotion } from './media';
import { addVolumeSlider, useChosenVolume } from './volume';
import type { PageScope } from './page-scope';

/**
 * Osmo "Custom Bunny HLS Player (Basic)", unchanged except: hls.js (our own copy, no CDN) is loaded only on pages
 * with a player, it starts per page view from app.ts (Swup) with a cleanup (observers, hls, playback),
 * with reduced motion it does not autoplay (the play button still works), and only what BunnyPlayer.astro
 * uses is left: always lazy (nothing loads before play or scrolling in), one play/pause and one mute control, no size
 * update from the video (data-player-update-size="cover" is CSS only).
 * Added: a volume slider on the sound buttons (volume.ts), and plain mp4 files.
 * Chrome/Firefox play the HLS stream through hls.js, Safari natively.
 */
let hlsLoading: Promise<void> | undefined;
// The Advanced player shares data-bunny-player-init (Osmo) but has its own script (bunny-player-advanced.ts)
const BASIC = '[data-bunny-player-init]:not([data-bunny-player-advanced])';

export function loadHls() {
  // iPhone and newer Safari play the stream themselves (the players choose that too): save them the download
  if ('ManagedMediaSource' in window && document.createElement('video').canPlayType('application/vnd.apple.mpegurl')) return Promise.resolve();
  hlsLoading ??= import('hls.js').then(
    (m) => { window.Hls = m.default; },
    () => { hlsLoading = undefined; }, // without hls.js the player falls back to a plain src; the next page view tries again
  );
  return hlsLoading;
}

/** Runs `start` once, when one of the players comes near the screen: the player code is heavy and most videos sit far down the page. */
export function whenNear(selector, scope, start) {
  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    start();
  }, { rootMargin: '1200px 0px' });
  document.querySelectorAll(selector).forEach((player) => io.observe(player));
  scope.add(() => io.disconnect());
}

/** hls.js gave up (it retries network errors itself): repair a decoding error once, otherwise let the player stop. */
export function onHlsFail(hls, fail) {
  let recovered = false;
  hls.on(Hls.Events.ERROR, (_e, data) => {
    if (!data.fatal) return;
    if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) { recovered = true; hls.recoverMediaError(); }
    else fail();
  });
}

/** One soundtrack at a time: a video that plays with sound pauses the others that do. */
export function pauseOthers(video) {
  if (video.muted) return;
  document.querySelectorAll('[data-bunny-player-init] video, .bunny-dock video, [data-reel-player] video').forEach((v) => {
    if (v !== video && !v.muted && !v.paused) v.pause();
  });
}

/** The play buttons say what they will do. */
export function labelPlayButtons(player, playing) {
  player.querySelectorAll('[data-player-control="playpause"]').forEach((b) => b.setAttribute('aria-label', playing ? 'Video pauzeren' : 'Video afspelen'));
}

/** The sound buttons too. */
export function labelMuteButton(button, muted) {
  button?.setAttribute('aria-label', muted ? 'Geluid aanzetten' : 'Geluid uitzetten');
}

export function initBunnyPlayers(scope: PageScope) {
  if (!document.querySelector(BASIC)) return;
  scope.add(() => {
    document.querySelectorAll(BASIC).forEach((player) => {
      try { player.querySelector('video')?.pause(); } catch (_) {}
      if (player._hls) { try { player._hls.destroy(); } catch (_) {} player._hls = null; }
    });
  });
  whenNear(BASIC, scope, () => loadHls().then(() => {
    if (!scope.signal.aborted) initBunnyPlayerBasic(scope);
  }));
}

/**
 * Dock: a video someone started themselves (not the muted autoplay loops) keeps playing in a small card
 * bottom-right once its player scrolls out of view, and goes home when the player is back in view.
 * The <video> itself moves (same element, same hls.js stream); a synchronous move does not pause it.
 * shortcut: the dock is per page (Swup cleanup closes it), upgrade if it should survive navigation.
 */
let dockEl = null;
let docked = null; // { player, video, next }
let syncDockVolume = () => {};

const PLAY_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="bunny-dock__play"><path d="M6 12V5.01c0-.96 1.04-1.56 1.87-1.08L14 7.43l6.1 3.48c.84.48.84 1.7 0 2.17L14 16.57l-6.13 3.5C7.04 20.55 6 19.95 6 18.99V12Z"/></svg>';
const PAUSE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true" class="bunny-dock__pause"><path d="M16 5v14M8 5v14"/></svg>';
const SOUND_ON_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="bunny-dock__sound-on"><path d="M3 8.99998V15H7L12 20V3.99998L7 8.99998H3ZM16.5 12C16.5 10.23 15.48 8.70998 14 7.96998V16.02C15.48 15.29 16.5 13.77 16.5 12ZM14 3.22998V5.28998C16.89 6.14998 19 8.82998 19 12C19 15.17 16.89 17.85 14 18.71V20.77C18.01 19.86 21 16.28 21 12C21 7.71998 18.01 4.13998 14 3.22998Z"/></svg>';
const SOUND_OFF_SVG = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="bunny-dock__sound-off"><path d="M16.5 12C16.5 10.23 15.48 8.71 14 7.97V10.18L16.45 12.63C16.48 12.43 16.5 12.22 16.5 12ZM19 12C19 12.94 18.8 13.82 18.46 14.64L19.97 16.15C20.63 14.91 21 13.5 21 12C21 7.72 18.01 4.14 14 3.23V5.29C16.89 6.15 19 8.83 19 12ZM4.27 3L3 4.27L7.73 9H3V15H7L12 20V13.27L16.25 17.52C15.58 18.04 14.83 18.45 14 18.7V20.76C15.38 20.45 16.63 19.81 17.69 18.95L19.73 21L21 19.73L12 10.73L4.27 3ZM12 4L9.91 6.09L12 8.18V4Z"/></svg>';

function syncDock() {
  if (!docked || !dockEl) return;
  const playing = !docked.video.paused;
  dockEl.toggleAttribute('data-playing', playing);
  dockEl.querySelector('[data-dock="toggle"]').setAttribute('aria-label', playing ? 'Video pauzeren' : 'Video afspelen');
  dockEl.toggleAttribute('data-muted', docked.video.muted);
  labelMuteButton(dockEl.querySelector('[data-dock="mute"]'), docked.video.muted);
  syncDockVolume();
}

function getDock() {
  if (dockEl) return dockEl;
  dockEl = document.createElement('div');
  dockEl.className = 'bunny-dock';
  dockEl.setAttribute('role', 'region');
  dockEl.setAttribute('aria-label', 'Video');
  dockEl.innerHTML =
    '<button type="button" class="bunny-dock__back" data-dock="back" aria-label="Terug naar de video"></button>' +
    '<button type="button" class="bunny-dock__btn bunny-dock__toggle" data-dock="toggle">' + PLAY_SVG + PAUSE_SVG + '</button>' +
    '<button type="button" class="bunny-dock__btn bunny-dock__mute" data-dock="mute">' + SOUND_ON_SVG + SOUND_OFF_SVG + '</button>' +
    '<button type="button" class="bunny-dock__btn bunny-dock__close" data-dock="close" aria-label="Video stoppen en sluiten">' +
    '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 3l6 6M9 3l-6 6"/></svg></button>';
  dockEl.addEventListener('click', (e) => {
    const action = e.target.closest('[data-dock]')?.dataset.dock;
    if (!docked || !action) return;
    const { player, video } = docked;
    if (action === 'toggle') video.paused ? video.play().catch(() => {}) : video.pause();
    else if (action === 'mute') video.muted = !video.muted;
    else if (action === 'close') { video.pause(); undock(); }
    else if (action === 'back') {
      player.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' }); // in view again → it goes home
    }
  });
  syncDockVolume = addVolumeSlider(dockEl.querySelector('[data-dock="mute"]'), () => docked?.video);
  document.body.append(dockEl);
  void dockEl.offsetWidth; // first frame hidden, so the first dock transitions in
  return dockEl;
}

function dock(player, video) {
  if (docked?.video === video) return;
  if (docked) { docked.video.pause(); undock(); }
  const dockBox = getDock();
  const r = player.getBoundingClientRect();
  dockBox.style.setProperty('--ar', String(r.width / r.height || 16 / 9)); // the crop the visitor was watching
  docked = { player, video, next: video.nextSibling };
  dockBox.prepend(video);
  player.setAttribute('data-player-docked', '');
  video.addEventListener('play', syncDock);
  video.addEventListener('pause', syncDock);
  video.addEventListener('volumechange', syncDock);
  syncDock();
  dockBox.setAttribute('data-shown', '');
}

function undock() {
  if (!docked) return;
  const { player, video, next } = docked;
  docked = null;
  video.removeEventListener('play', syncDock);
  video.removeEventListener('pause', syncDock);
  video.removeEventListener('volumechange', syncDock);
  player.insertBefore(video, next);
  player.removeAttribute('data-player-docked');
  dockEl?.removeAttribute('data-shown');
}

function initBunnyPlayerBasic(scope) {
  scope.add(() => { // added after the pause-all cleanup, so it runs first: the video goes home, then pauses
    undock();
    dockEl?.remove();
    dockEl = null;
  });
  document.querySelectorAll(BASIC).forEach(function(player) {
    var src = player.getAttribute('data-player-src');
    if (!src) return;

    var video = player.querySelector('video');
    if (!video) return;

    try { video.pause(); } catch(_) {}
    try { video.removeAttribute('src'); video.load(); } catch(_) {}

    // Attribute helpers
    function setStatus(s) {
      if (player.getAttribute('data-player-status') !== s) {
        player.setAttribute('data-player-status', s);
      }
    }
    function setActivated(v) { player.setAttribute('data-player-activated', v ? 'true' : 'false'); }
    if (!player.hasAttribute('data-player-activated')) setActivated(false);

    // Flags
    var autoplay   = player.getAttribute('data-player-autoplay') === 'true'; // a muted background loop
    var autostart  = autoplay && !reducedMotion(); // with reduced motion it stays a muted loop, but waits for play

    // Used to suppress 'ready' flicker when user just pressed play in lazy modes
    var pendingPlay = false;

    // Autoplay forces muted + loop; IO will drive play/pause
    video.muted = !!autoplay;
    if (autoplay) video.loop = true;

    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.playsInline = true;
    if (typeof video.disableRemotePlayback !== 'undefined') video.disableRemotePlayback = true;
    if (autoplay) video.autoplay = false;

    var canPlayNativeHls = !!video.canPlayType('application/vnd.apple.mpegurl');
    var preferNativeHls = canPlayNativeHls && 'ManagedMediaSource' in window;
    var canUseHlsJs = !!(window.Hls && Hls.isSupported()) && !preferNativeHls;

    var syncVolume = addVolumeSlider(player.querySelector('[data-player-control="mute"]'), () => video);

    // Attach media only once (for actual playback)
    var isAttached = false;
    var resumeAt = -1; // after a failure: where to pick up again (-1 = the start)
    var lastPauseBy = ''; // 'io' | 'manual' | ''
    function attachMediaOnce() {
      if (isAttached) return;
      isAttached = true;

      if (player._hls) { try { player._hls.destroy(); } catch(_) {} player._hls = null; }

      if (preferNativeHls || src.endsWith('.mp4')) { // an mp4 from public/videos needs no hls.js
        video.preload = 'auto';
        video.src = src;
        video.addEventListener('loadedmetadata', function() {
          readyIfIdle(player, pendingPlay);
        }, { once: true });
      } else if (canUseHlsJs) {
        // hls.js guesses 500 kbps before it has measured anything, so it opened on 360p. Guess 10 Mbps (enough for 1080p)
        // and let it step down on slow connections; never above what the player's size (× pixel ratio) can show.
        var hls = new Hls({ maxBufferLength: 10, abrEwmaDefaultEstimate: 1e7, capLevelToPlayerSize: true, startPosition: resumeAt });
        onHlsFail(hls, failed);
        hls.attachMedia(video);
        hls.on(Hls.Events.MEDIA_ATTACHED, function() { hls.loadSource(src); });
        hls.on(Hls.Events.MANIFEST_PARSED, function() {
          readyIfIdle(player, pendingPlay);
        });
        player._hls = hls;
      } else {
        // Fallback if not HLS
        video.src = src;
      }
    }

    // The stream failed: back to paused instead of an endless spinner; pressing play loads it again
    function failed() {
      resumeAt = video.currentTime || -1;
      pendingPlay = false;
      video.pause();
      if (player._hls) { player._hls.destroy(); player._hls = null; }
      isAttached = false;
      labelPlayButtons(player, false); // unloading drops the pause event
      setStatus('paused');
    }
    video.addEventListener('error', function() { if (!player._hls && isAttached) failed(); }); // native HLS; hls.js reports its own

    // Lazy: nothing loads until play or scrolling in
    video.preload = 'none';

    // Toggle play/pause
    function togglePlay() {
      if (video.paused || video.ended) {
        attachMediaOnce();
        pendingPlay = true;
        lastPauseBy = '';
        setStatus('loading');
        safePlay(video, function() { pendingPlay = false; setStatus('paused'); });
      } else {
        lastPauseBy = 'manual';
        video.pause();
      }
    }

    // Controls (delegated)
    player.addEventListener('click', function(e) {
      var btn = e.target.closest('[data-player-control]');
      if (!btn || !player.contains(btn)) return;
      var type = btn.getAttribute('data-player-control');
      if (type === 'play' || type === 'pause' || type === 'playpause') togglePlay();
      else if (type === 'mute') video.muted = !video.muted;
    });

    // Media event wiring
    video.addEventListener('play', function() { useChosenVolume(video); setActivated(true); setStatus('playing'); pauseOthers(video); labelPlayButtons(player, true); });
    video.addEventListener('playing', function() { pendingPlay = false; setStatus('playing'); });
    video.addEventListener('pause', function() { pendingPlay = false; setStatus('paused'); labelPlayButtons(player, false); });
    video.addEventListener('waiting', function() { setStatus('loading'); });
    video.addEventListener('volumechange', function() {
      player.setAttribute('data-player-muted', String(video.muted));
      labelMuteButton(player.querySelector('[data-player-control="mute"]'), video.muted);
      syncVolume();
      if (!video.paused) pauseOthers(video); // turning the sound on: still one soundtrack at a time
    });
    video.addEventListener('canplay', function() { readyIfIdle(player, pendingPlay); });
    video.addEventListener('ended', function() { pendingPlay = false; setStatus('paused'); setActivated(false); if (docked?.video === video) undock(); });

    // Played by hand (with sound): dock it while it plays and the player is (mostly) out of view
    if (!autoplay) {
      var dockIo = new IntersectionObserver(function(entries) {
        var entry = entries[entries.length - 1];
        if (entry.intersectionRatio >= 0.25) { if (docked?.video === video) undock(); }
        else if (!video.paused && !besideTheCentre(player)) dock(player, video);
      }, { threshold: [0, 0.25] }); // 0 too: started while already mostly out of view, it still docks on the way out
      scope.add(() => dockIo.disconnect());
      dockIo.observe(player);
    }

    // Hover (basic: active on enter, idle on leave)
    function setHover(state) {
      if (player.getAttribute('data-player-hover') !== state) {
        player.setAttribute('data-player-hover', state);
      }
    }
    player.addEventListener('pointerenter', function(){ setHover('active'); });
    player.addEventListener('pointerleave', function(){ setHover('idle'); });

    // In-view auto play/pause (only when autoplay is true)
    if (autoplay) {
      var io = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          var inView = entry.isIntersecting && entry.intersectionRatio > 0;
          if (inView) {
            if (!autostart) return;
            attachMediaOnce();
            if ((lastPauseBy === 'io') || (video.paused && lastPauseBy !== 'manual')) {
              setStatus('loading');
              if (video.paused) togglePlay();
              lastPauseBy = '';
            }
          } else {
            if (!video.paused && !video.ended) {
              lastPauseBy = 'io';
              video.pause();
            }
          }
        });
      }, { threshold: 0.1 });
      scope.add(() => io.disconnect());
      io.observe(player);
    }
  });

  // In a slider: a video that already starts while its card is still on the way in from the side stays in its card
  function besideTheCentre(player) {
    var item = player.closest('[data-radial-slider-track] > *');
    return !!item && !item.hasAttribute('data-radial-slider-active');
  }

  // Helper: Ready status guard
  function readyIfIdle(player, pendingPlay) {
    if (!pendingPlay &&
        player.getAttribute('data-player-activated') !== 'true' &&
        player.getAttribute('data-player-status') === 'idle') {
      player.setAttribute('data-player-status', 'ready');
    }
  }

  // Helper: safe programmatic play
  // Refused (e.g. iOS Low Power Mode blocks autoplay): show the play button instead of the spinner
  function safePlay(video, refused) {
    var p = video.play();
    if (p && typeof p.then === 'function') p.catch(function(){ if (video.paused) refused(); });
  }
}
