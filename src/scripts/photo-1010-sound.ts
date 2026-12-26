/**
 * The sound of the easter egg (photo-1010.ts). Everything is made here out of noise and plain tones, so there is not
 * one sound file to load. It only starts after someone has clicked in the game themselves, the button in the corner
 * turns it off, and it goes quiet when the tab is out of sight.
 */
interface Extra {
  attack?: number;
  delay?: number;
  /** How narrow the band of noise is. */
  q?: number;
}

/** Noise, made once and beforehand: a click must not have to wait for it. */
function makeGrains() {
  const grains = new Float32Array(64000);
  for (let i = 0; i < grains.length; i++) grains[i] = Math.random() * 2 - 1;
  return grains;
}

/** Every sound once, for whichever output (the tests play them into a file). */
export function voices(ctx: BaseAudioContext, out: AudioNode, grains = makeGrains()) {
  const noise = ctx.createBuffer(1, grains.length, ctx.sampleRate);
  noise.copyToChannel(grains, 0);

  /** Up to its loudest, and away again. */
  const shape = (loud: number, attack: number, length: number, delay: number) => {
    const from = ctx.currentTime + delay;
    const till = from + attack + length;
    const node = ctx.createGain();
    node.gain.setValueAtTime(0.0001, from);
    node.gain.exponentialRampToValueAtTime(loud, from + attack);
    node.gain.exponentialRampToValueAtTime(loud * 0.03, till - length * 0.1);
    node.gain.linearRampToValueAtTime(0, till);
    node.connect(out);
    return { node, from, till };
  };
  const hiss = (type: BiquadFilterType, high: number, low: number, loud: number, length: number, { attack = 0.003, delay = 0, q = 0.7 }: Extra = {}) => {
    const { node, from, till } = shape(loud, attack, length, delay);
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(high, from);
    filter.frequency.exponentialRampToValueAtTime(low, till);
    source.connect(filter).connect(node);
    source.start(from, Math.random());
    source.stop(till);
  };
  const tone = (type: OscillatorType, start: number, end: number, loud: number, length: number, { attack = 0.003, delay = 0 }: Extra = {}) => {
    const { node, from, till } = shape(loud, attack, length, delay);
    const source = ctx.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(start, from);
    source.frequency.exponentialRampToValueAtTime(end, till);
    source.connect(node);
    source.start(from);
    source.stop(till);
  };

  const rumble = (power = 1, delay = 0) => hiss('lowpass', 190, 60, 1.3 * power, 2.2, { attack: 0.18, delay });
  /** Lightning right beside you. */
  const strike = (power = 1) => {
    hiss('highpass', 2600, 700, 0.42 * power, 0.13);
    hiss('lowpass', 1300, 90, 0.9 * power, 0.5 + power * 0.5);
    tone('sine', 125, 34, 0.75 * power, 0.45);
    rumble(0.6 * power, 0.08);
  };
  const glass = (count: number) => {
    for (let i = 0; i < count; i++) {
      const pitch = 2300 + Math.random() * 4600;
      tone('sine', pitch, pitch * 0.98, 0.05, 0.08 + Math.random() * 0.24, { delay: Math.random() * count * 0.011 });
    }
    hiss('highpass', 5200, 3400, 0.16, 0.1 + count * 0.012);
  };

  return {
    rumble,
    strike,
    glass,
    /** The screen falls apart. */
    shatter() {
      strike(1);
      glass(28);
    },
    /** A hit; the longer your combo or rally, the higher. */
    zap(step = 0) {
      tone('square', 420 + step * 55, 110, 0.08, 0.1);
      hiss('bandpass', 4200, 1500, 0.4, 0.08);
      tone('sine', 190, 60, 0.45, 0.12);
    },
    /** The whine of a camera flash filling up. */
    charge(seconds: number) {
      tone('sine', 850, 3600, 0.05, 0.07, { attack: seconds });
      tone('triangle', 425, 1800, 0.035, 0.07, { attack: seconds });
    },
    ready() {
      tone('sine', 1960, 1950, 0.12, 0.45);
      tone('sine', 2940, 2930, 0.05, 0.3);
    },
    heart() {
      tone('sine', 78, 40, 0.9, 0.15);
      tone('sine', 70, 38, 0.6, 0.17, { delay: 0.2 });
      // A phone's speaker cannot get that low: this is what you hear there
      tone('triangle', 190, 95, 0.22, 0.09);
      tone('triangle', 170, 85, 0.15, 0.1, { delay: 0.2 });
    },
    /** He loads his bolt: it swells and swells, and then breaks off. */
    swell(seconds: number) {
      tone('sawtooth', 44, 104, 0.1, 0.03, { attack: seconds });
      tone('sine', 88, 208, 0.16, 0.03, { attack: seconds });
      hiss('bandpass', 260, 1900, 0.2, 0.03, { attack: seconds, q: 1.4 });
    },
    whoosh(power = 1, seconds = 0.3) {
      hiss('bandpass', 380, 2300, 0.55 * power, seconds * 0.45, { attack: seconds * 0.55, q: 1.1 });
    },
    /** Everything slows down. */
    sink() {
      tone('sine', 150, 36, 0.5, 1.9);
    },
    baah() {
      const from = ctx.currentTime;
      const wobble = ctx.createOscillator();
      wobble.frequency.value = 11;
      const depth = ctx.createGain();
      depth.gain.value = 26;
      wobble.connect(depth);
      for (const [pitch, loud] of [[850, 0.75], [1750, 0.4]]) {
        const { node, till } = shape(loud, 0.05, 0.55, 0);
        const source = ctx.createOscillator();
        source.type = 'sawtooth';
        source.frequency.setValueAtTime(330, from);
        source.frequency.linearRampToValueAtTime(255, till);
        depth.connect(source.frequency);
        const mouth = ctx.createBiquadFilter();
        mouth.type = 'bandpass';
        mouth.frequency.value = pitch;
        mouth.Q.value = 4;
        source.connect(mouth).connect(node);
        source.start(from);
        source.stop(till);
      }
      wobble.start(from);
      wobble.stop(from + 0.7);
    },
    /** A balloon with text. */
    /** A page of the book turns. */
    page() {
      hiss('bandpass', 1300, 3600, 0.3, 0.12, { attack: 0.22, q: 0.9 });
      hiss('bandpass', 2600, 900, 0.22, 0.12, { delay: 0.4, attack: 0.02 });
    },
    /** A few notes of a music box, going on where the last page stopped. */
    lull(part: number) {
      const tune = [[523, 659, 784, 659, 880, 784], [698, 587, 659, 523, 587, 440], [494, 440, 415, 330]][part] ?? [];
      tune.forEach((pitch, i) => {
        tone('sine', pitch, pitch, 0.13, 1.1, { delay: 0.5 + i * 0.36 });
        tone('sine', pitch * 4, pitch * 4, 0.018, 0.3, { delay: 0.5 + i * 0.36 });
      });
    },
    stamp() {
      tone('sine', 150, 48, 0.8, 0.2);
      hiss('lowpass', 1500, 200, 0.8, 0.12);
    },
    pop() {
      tone('sine', 300, 700, 0.28, 0.08);
    },
    /** The camera has him sharp. */
    beep() {
      [0, 0.12].forEach((delay) => tone('sine', 2100, 2100, 0.09, 0.06, { delay }));
    },
    shutter() {
      hiss('bandpass', 3200, 2400, 0.6, 0.03);
      hiss('bandpass', 1900, 1400, 0.55, 0.05, { delay: 0.075 });
      tone('sine', 190, 90, 0.25, 0.05, { delay: 0.075 });
    },
    /** All the photos out again. */
    flutter() {
      for (let i = 0; i < 9; i++) hiss('bandpass', 900 + i * 90, 1900, 0.32, 0.06, { delay: 0.1 + i * 0.07, attack: 0.02, q: 1.6 });
    },
  };
}

let muted = false; // stays as chosen until the page is loaded again

export function createSound() {
  let ctx: AudioContext | null = null;
  let all: ReturnType<typeof voices> | null = null;
  let master: GainNode;
  let veil: BiquadFilterNode; // closed, everything sounds as if under water
  let shower: GainNode;
  let raining = 0;
  let resting = false;
  let ended = false;
  let awake = false; // someone clicked in the game
  const grains = makeGrains();

  const pour = () => ctx && shower.gain.setTargetAtTime(raining * 0.05, ctx.currentTime, 0.35);
  const open = () => {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.5;
    veil = ctx.createBiquadFilter();
    veil.type = 'lowpass';
    veil.frequency.value = 18000;
    const press = ctx.createDynamicsCompressor(); // a lot at once never gets too loud
    veil.connect(master).connect(press).connect(ctx.destination);
    all = voices(ctx, veil, grains);

    const drops = ctx.createBufferSource();
    drops.buffer = ctx.createBuffer(1, grains.length, ctx.sampleRate);
    drops.buffer.copyToChannel(grains, 0);
    drops.loop = true;
    const dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 2400;
    shower = ctx.createGain();
    shower.gain.value = 0;
    drops.connect(dull).connect(shower).connect(veil);
    drops.start();
    pour();
  };
  const away = () => void (document.hidden ? ctx?.suspend() : !resting && ctx?.resume());
  document.addEventListener('visibilitychange', away);

  return {
    /** Starting it takes a moment: better now than at the first click. Still silent. */
    prepare() {
      if (ended || muted || ctx) return;
      try {
        open();
        this.rest();
      } catch {
        ended = true;
      }
    },
    /** Only from a click or a tap: before that a browser allows no sound, and we do not want any either. */
    on() {
      if (ended || muted) return;
      awake = true;
      resting = false;
      try {
        if (!ctx) open();
        void ctx?.resume();
      } catch {
        ended = true; // a browser without this: then in silence
      }
    },
    play(which: (voice: ReturnType<typeof voices>) => void) {
      if (all && ctx?.state === 'running' && !muted) which(all);
    },
    /** A phone buzzes along (Android; an iPhone does not let a page do that). */
    buzz(pattern: number | number[]) {
      if (awake && !muted) navigator.vibrate?.(pattern);
    },
    rain(strength: number) {
      raining = strength;
      pour();
    },
    /** Slow motion: everything far away. */
    dull(on: boolean) {
      if (ctx) veil.frequency.setTargetAtTime(on ? 240 : 18000, ctx.currentTime, on ? 0.12 : 0.01);
    },
    /** Off or on; tells whether it is off now. */
    toggle() {
      muted = !muted;
      if (ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.03);
      if (!muted) this.on();
      return muted;
    },
    isOff: () => muted,
    /** Nothing to hear for a while. */
    rest() {
      resting = true;
      void ctx?.suspend();
    },
    end() {
      if (ended) return;
      ended = true;
      document.removeEventListener('visibilitychange', away);
      if (!ctx) return;
      const old = ctx;
      master.gain.setTargetAtTime(0, old.currentTime, 0.12);
      setTimeout(() => void old.close(), 700);
    },
  };
}
