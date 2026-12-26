/**
 * Volume slider for every sound button: a pill that slides up out of the button on hover (or when the button has
 * keyboard focus). The button itself still turns the sound on and off. Touch screens keep only the button: phones have
 * their own volume keys, and iOS doesn't let a page set the volume. Look: styles/volume.css.
 */
let level = 1; // the volume chosen last: every next video starts with it

export function addVolumeSlider(button: HTMLElement | null, getVideo: () => HTMLVideoElement | undefined) {
  if (!button) return () => {};
  const panel = document.createElement('div');
  panel.className = 'volume';
  panel.innerHTML = '<input type="range" min="0" max="100" step="1" aria-label="Volume" aria-orientation="vertical">';
  const input = panel.firstElementChild as HTMLInputElement;
  button.classList.add('volume-button');
  button.after(panel);

  const sync = () => {
    const video = getVideo();
    if (!video) return;
    const value = video.muted ? 0 : Math.round(video.volume * 100);
    if (Number(input.value) !== value) input.value = String(value);
    input.style.setProperty('--volume', String(value / 100));
    input.setAttribute('aria-valuetext', `${value}%`);
  };
  input.addEventListener('input', () => {
    const video = getVideo();
    if (!video) return;
    const value = Number(input.value) / 100;
    // All the way down is "sound off": the volume itself stays, so the button brings it back
    if (value) video.volume = level = value;
    video.muted = !value;
    sync();
  });
  // Mouse: let go of the focus, or the controls of the big player would stay in view
  input.addEventListener('pointerup', () => input.blur());
  sync();
  return sync;
}

/** Before a video plays: the volume chosen on another video counts here too. */
export function useChosenVolume(video: HTMLVideoElement) {
  if (video.volume !== level) video.volume = level;
}
