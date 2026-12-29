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
  document.querySelectorAll('[data-bunny-player-init] video, [data-reel-player] video').forEach((v) => {
    if (v !== video && !v.muted && !v.paused) v.pause();
  });
}

/**
 * A video someone started themselves pauses once (most of) it has scrolled out of view, and stays paused
 * (feedback 2026-12-28). Not while it is full screen or picture-in-picture: then it is still being watched.
 */
export function pauseOutOfView(player, video, scope) {
  const io = new IntersectionObserver((entries) => {
    if (entries[entries.length - 1].intersectionRatio >= 0.25 || video.paused) return;
    if (document.fullscreenElement || document.webkitFullscreenElement || video.webkitDisplayingFullscreen) return;
    if (document.pictureInPictureElement === video) return;
    // In a slider: a video that already starts while its card is still on the way in from the side plays on
    const item = player.closest('[data-radial-slider-track] > *');
    if (item && !item.hasAttribute('data-radial-slider-active')) return;
    video.pause();
  }, { threshold: [0, 0.25] }); // 0 too: started while already mostly out of view, it still pauses on the way out
  io.observe(player);
  scope.add(() => io.disconnect());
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

function initBunnyPlayerBasic(scope) {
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
    video.addEventListener('ended', function() { pendingPlay = false; setStatus('paused'); setActivated(false); });

    if (!autoplay) pauseOutOfView(player, video, scope);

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
