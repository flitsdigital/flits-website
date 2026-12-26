/**
 * The sound of the easter egg (photo-1010.ts). Everything is made here out of noise and plain tones, so there is not
 * one sound file to load. The rain and the thunder come with the storm, if the browser allows it: only when someone has
 * clicked or tapped anywhere on the site before. Otherwise it starts with the first click in the book. The button in the
 * corner turns it off, and it goes quiet when the tab is out of sight.
 */
interface Extra {
  attack?: number;
  delay?: number;
  /** How narrow the band of noise is. */
  q?: number;
  /** How much of it goes into the hall. */
  wet?: number;
  /** From the left (-1) or the right (1), and where it goes. */
  pan?: number;
  to?: number;
}

/** Noise, made once and beforehand: a click must not have to wait for it. */
function makeGrains() {
  const grains = new Float32Array(64000);
  for (let i = 0; i < grains.length; i++) grains[i] = Math.random() * 2 - 1;
  return grains;
}

const RAIN = 24000; // samples a second: rain has nothing higher in it that you would miss
/** The rush of rain far away: noise as nature makes it, with more low than high in it. The end runs over into the beginning. */
function makeRush() {
  const size = RAIN * 5.3;
  const seam = 4000;
  const wave = new Float32Array(size);
  let [a, b, c] = [0, 0, 0];
  for (let i = 0; i < size + seam; i++) {
    const white = Math.random() * 2 - 1;
    a = 0.99765 * a + white * 0.099;
    b = 0.963 * b + white * 0.2965;
    c = 0.57 * c + white * 1.0527;
    const pink = (a + b + c + white * 0.1848) * 0.1;
    if (i < size) wave[i] = pink;
    else wave[i - size] = wave[i - size] * ((i - size) / seam) + pink * (1 - (i - size) / seam);
  }
  return wave;
}
/** Drops, so many and so soft that they run together: a sharp tick, and rain sounds like a frying pan. Here and there one falls in a puddle. */
function makePatter() {
  const size = Math.round(RAIN * 7.1);
  const wave = new Float32Array(size);
  const drop = (pitch: number, loud: number, rises: number, lasts: number, bend: number) => {
    const start = Math.floor(Math.random() * size);
    const turn = Math.random() * 6;
    for (let i = 0; i < rises + lasts * 4; i++) wave[(start + i) % size] += Math.sin(turn + (i * pitch * (1 + bend * i) * 2 * Math.PI) / RAIN) * loud * (i < rises ? i / rises : Math.exp((rises - i) / lasts));
  };
  for (let n = 0; n < 7500; n++) drop(380 + 2300 * Math.random() ** 1.6, 0.02 + 0.075 * Math.random() ** 3, 18 + Math.random() * 30, 16 + Math.random() * 26, 0);
  for (let n = 0; n < 26; n++) drop(520 + Math.random() * 480, 0.02 + 0.035 * Math.random(), 60, 170 + Math.random() * 120, 0.00025);
  return wave;
}
/** Made one at a time, because together they would hold up the picture. */
const RAINS = [makeRush, makePatter];
/** Two loops, neither as long as the other, so you never hear it go round. `pour` says how hard it rains, 0 … 1. */
export function makeRain(ctx: BaseAudioContext, out: AudioNode, waves: Float32Array<ArrayBuffer>[] = []) {
  while (waves.length < RAINS.length) waves.push(RAINS[waves.length]());
  const loop = (wave: Float32Array<ArrayBuffer>, type: BiquadFilterType, edge: number) => {
    const source = ctx.createBufferSource();
    source.buffer = ctx.createBuffer(2, wave.length, RAIN);
    source.buffer.copyToChannel(wave, 0);
    // On the right the same rain, but from halfway: nobody hears that, and it is all around you
    const half = Math.floor(wave.length / 2);
    source.buffer.copyToChannel(wave.subarray(half), 1);
    source.buffer.copyToChannel(wave.subarray(0, half), 1, wave.length - half);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = edge;
    const loud = ctx.createGain();
    loud.gain.value = 0;
    source.connect(filter).connect(loud).connect(gusts);
    source.start();
    return loud.gain;
  };
  // The wind: a little more, a little less, never the same twice
  const gusts = ctx.createGain();
  gusts.gain.value = 0.85;
  for (const [pitch, far] of [[0.071, 0.16], [0.113, 0.11]]) {
    const slow = ctx.createOscillator();
    slow.frequency.value = pitch;
    const depth = ctx.createGain();
    depth.gain.value = far;
    slow.connect(depth).connect(gusts.gain);
    slow.start();
  }
  const floor = ctx.createBiquadFilter(); // no rumbling
  floor.type = 'highpass';
  floor.frequency.value = 180;
  gusts.connect(floor).connect(out);
  const rush = loop(waves[0], 'lowpass', 2100);
  const patter = loop(waves[1], 'lowpass', 3000);
  return (strength: number, slowly = 0) => {
    // A shower does not begin at once: first only drops, and behind them, slowly, the rest
    rush.setTargetAtTime(0.5 * strength ** 1.4, ctx.currentTime, slowly);
    patter.setTargetAtTime(0.6 * strength ** 0.8, ctx.currentTime, slowly * 0.8);
  };
}

/** Every sound once, for whichever output (the tests play them into a file). */
export function voices(ctx: BaseAudioContext, out: AudioNode, grains = makeGrains()) {
  const noise = ctx.createBuffer(1, grains.length, ctx.sampleRate);
  noise.copyToChannel(grains, 0);

  // A hall around it: without it everything sounds as if it comes out of a tin
  const room = ctx.createConvolver();
  const size = Math.round(ctx.sampleRate * 1.7);
  const echo = ctx.createBuffer(2, size, ctx.sampleRate);
  for (const side of [0, 1]) {
    const wall = echo.getChannelData(side);
    let soft = 0;
    for (let i = 0; i < size; i++) {
      const left = 1 - i / size;
      soft += (grains[(i * (side ? 3 : 1) + side * 977) % grains.length] - soft) * (0.12 + 0.6 * left * left); // the longer it lasts, the duller
      wall[i] = soft * left ** 3;
    }
  }
  room.buffer = echo;
  room.connect(out);

  /** To the output: a bit to one side, and part of it into the hall. */
  const place = (node: AudioNode, from: number, till: number, { wet = 0, pan = 0, to = pan }: Extra) => {
    let end = node;
    if (pan || to) {
      const side = ctx.createStereoPanner();
      side.pan.setValueAtTime(pan, from);
      side.pan.linearRampToValueAtTime(to, till);
      end = node.connect(side);
    }
    end.connect(out);
    if (!wet) return;
    const send = ctx.createGain();
    send.gain.value = wet;
    end.connect(send).connect(room);
  };
  /** Up to its loudest, and away again. */
  const shape = (loud: number, attack: number, length: number, delay: number, extra: Extra = {}) => {
    const from = ctx.currentTime + delay;
    const till = from + attack + length;
    const node = ctx.createGain();
    node.gain.setValueAtTime(0.0001, from);
    node.gain.exponentialRampToValueAtTime(loud, from + attack);
    node.gain.exponentialRampToValueAtTime(loud * 0.03, till - length * 0.1);
    node.gain.linearRampToValueAtTime(0, till);
    place(node, from, till, extra);
    return { node, from, till };
  };
  const grain = (type: BiquadFilterType, high: number, low: number, q: number, from: number, till: number, node: AudioNode) => {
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
  const hiss = (type: BiquadFilterType, high: number, low: number, loud: number, length: number, extra: Extra = {}) => {
    const { node, from, till } = shape(loud, extra.attack ?? 0.003, length, extra.delay ?? 0, extra);
    grain(type, high, low, extra.q ?? 0.7, from, till, node);
  };
  /** Noise that crackles: paper, sparks, a rolling thunder. `rough` is how much it crackles, `beats` how many times a second. */
  const rustle = (type: BiquadFilterType, high: number, low: number, loud: number, length: number, { delay = 0, q = 0.8, rough = 0.8, beats = 110, top = 1, ...extra }: Extra & { rough?: number; beats?: number; top?: number } = {}) => {
    const from = ctx.currentTime + delay;
    const count = Math.max(8, Math.round(length * beats));
    const curve = Float32Array.from({ length: count }, (_, i) => loud * Math.sin(Math.PI * (i / (count - 1)) ** top) * (1 - rough + rough * Math.random() ** 1.7));
    curve[0] = curve[count - 1] = 0;
    const node = ctx.createGain();
    node.gain.setValueAtTime(0, from);
    node.gain.setValueCurveAtTime(curve, from, length);
    place(node, from, from + length, extra);
    grain(type, high, low, q, from, from + length, node);
  };
  const tone = (type: OscillatorType, start: number, end: number, loud: number, length: number, extra: Extra = {}) => {
    const { node, from, till } = shape(loud, extra.attack ?? 0.003, length, extra.delay ?? 0, extra);
    const source = ctx.createOscillator();
    source.type = type;
    source.frequency.setValueAtTime(start, from);
    source.frequency.exponentialRampToValueAtTime(end, till);
    source.connect(node);
    source.start(from);
    source.stop(till);
  };
  /** Something small of metal or glass: the high tones in it are gone first. */
  const bell = (pitch: number, loud: number, length: number, extra: Extra = {}) => {
    for (const [times, part, lasts] of [[1, 1, 1], [2.76, 0.32, 0.55], [5.4, 0.12, 0.3]]) if (pitch * times < 15000) tone('sine', pitch * times, pitch * times, loud * part, length * lasts, extra);
  };
  /** Something heavy: a dull blow with a tick on top, which is what a phone lets you hear of it. */
  const thump = (pitch: number, loud: number, length: number, extra: Extra = {}) => {
    tone('sine', pitch * 2.2, pitch, loud, length, extra);
    tone('triangle', pitch * 4, pitch * 2, loud * 0.22, length * 0.4, extra);
    hiss('lowpass', 1400, 260, loud * 0.6, length * 0.45, extra);
  };

  const rumble = (power = 1, delay = 0) => {
    rustle('lowpass', 240, 80, 1.5 * power, 2.7, { delay, rough: 0.75, beats: 9, top: 0.55, wet: 0.5 });
    rustle('lowpass', 620, 160, 0.35 * power, 1.7, { delay, rough: 0.9, beats: 16, top: 0.5, wet: 0.4 });
  };
  /** Thunder a long way off: no crack, it only rolls, and comes back from the clouds. */
  const distant = (power = 1, pan = 0) => {
    const roll = { pan, to: pan * 0.3, wet: 0.7 };
    rustle('lowpass', 210, 70, 2.6 * power, 3.4, { ...roll, rough: 0.7, beats: 7, top: 0.6 });
    rustle('lowpass', 420, 130, 0.8 * power, 2.2, { ...roll, delay: 0.12, rough: 0.85, beats: 11, top: 0.55 }); // this part a phone lets you hear too
    rustle('lowpass', 260, 80, 1.5 * power, 2.4, { pan: -pan * 0.6, to: 0, wet: 0.8, delay: 1.5, rough: 0.8, beats: 6, top: 0.7 });
  };
  /** Lightning right beside you: it tears, it breaks, and it rolls away. */
  const strike = (power = 1) => {
    for (let i = 0; i < 6; i++) hiss('highpass', 3800 - i * 420, 1200, 0.34 * power * (1 - i * 0.1), 0.03 + Math.random() * 0.03, { delay: i * 0.017 + Math.random() * 0.008, pan: Math.random() - 0.5, wet: 0.25 });
    rustle('bandpass', 3400, 900, 0.5 * power, 0.42, { delay: 0.02, rough: 0.95, beats: 70, top: 0.4, wet: 0.35 });
    hiss('lowpass', 1500, 80, 0.85 * power, 0.45 + power * 0.45, { delay: 0.03, wet: 0.3 });
    tone('sine', 140, 32, 0.8 * power, 0.55, { delay: 0.02 });
    rumble(0.6 * power, 0.12);
  };
  const glass = (count: number) => {
    for (let i = 0; i < Math.min(count, 16); i++) bell(1900 + Math.random() * 3600, 0.045, 0.12 + Math.random() * 0.4, { delay: (Math.random() ** 1.6) * count * 0.022, pan: Math.random() * 1.4 - 0.7, wet: 0.35 });
    hiss('highpass', 5600, 3200, 0.2, 0.06 + count * 0.004);
    rustle('highpass', 4200, 6000, 0.16, 0.15 + count * 0.022, { rough: 1, beats: 60, top: 0.5, wet: 0.2 });
  };
  const whoosh = (power = 1, seconds = 0.3) => {
    rustle('bandpass', 340, 2100, 0.75 * power, seconds, { rough: 0.12, q: 1.2, top: 1.5, pan: -0.5, to: 0.5, wet: 0.2 });
    rustle('lowpass', 180, 620, 0.5 * power, seconds * 1.15, { rough: 0.1, top: 1.4 });
  };
  const click = (delay: number, loud: number) => {
    hiss('highpass', 5200, 3800, loud * 0.7, 0.012, { delay });
    hiss('bandpass', 2300, 1500, loud, 0.035, { delay, q: 2.2, wet: 0.1 });
    tone('triangle', 420, 160, loud * 0.3, 0.03, { delay });
  };
  /** A string of a lyre, plucked: a bit of noise that runs round and gets rounder every time, as in a real string. */
  const strings = new Map<number, AudioBuffer>();
  const pluck = (pitch: number, loud: number, extra: Extra = {}) => {
    const round = Math.round(ctx.sampleRate / pitch);
    let string = strings.get(round);
    if (!string) {
      string = ctx.createBuffer(1, Math.round(ctx.sampleRate * 2.6), ctx.sampleRate);
      const wave = string.getChannelData(0);
      let soft = 0;
      for (let i = 0; i < round; i++) wave[i] = soft += (grains[(i * 7) % grains.length] - soft) * 0.35; // a finger, not a pick
      for (let i = round; i < wave.length; i++) wave[i] = 0.9975 * (0.5 * wave[i - round] + 0.5 * wave[Math.max(0, i - round - 1)]);
      for (let i = 0; i < wave.length; i++) wave[i] *= 1 - i / wave.length;
      strings.set(round, string);
    }
    const from = ctx.currentTime + (extra.delay ?? 0);
    const source = ctx.createBufferSource();
    source.buffer = string;
    const body = ctx.createBiquadFilter(); // the wood
    body.type = 'peaking';
    body.frequency.value = 260;
    body.Q.value = 0.9;
    body.gain.value = 7;
    const node = ctx.createGain();
    node.gain.value = loud;
    source.connect(body).connect(node);
    place(node, from, from + 2.6, extra);
    source.start(from);
  };
  /** A hand across the strings, from low to high. */
  const strum = (pitches: number[], loud: number, delay = 0, between = 0.055) =>
    pitches.forEach((pitch, i) => pluck(pitch, loud * (0.85 + Math.random() * 0.3), { delay: delay + i * between + Math.random() * 0.012, pan: i * 0.16 - 0.35, wet: 0.45 }));

  const STEPS = [0, 2, 4, 7, 9]; // five notes that always go together
  const note = (n: number, base = 392) => base * 2 ** (STEPS[n % 5] / 12 + Math.floor(n / 5));

  return {
    rumble,
    distant,
    strike,
    glass,
    whoosh,
    /** The screen falls apart. */
    shatter() {
      strike(1);
      glass(28);
    },
    /** A hit; the longer your combo or rally, the higher. */
    zap(step = 0) {
      const { node, from, till } = shape(0.3, 0.002, 0.15, 0, { wet: 0.15 });
      const buzz = ctx.createOscillator();
      buzz.type = 'sawtooth';
      buzz.frequency.setValueCurveAtTime(Float32Array.from({ length: 24 }, (_, i) => note(step) * (0.4 + Math.random() * 1.6) * (1 - i / 40)), from, till - from);
      const body = ctx.createBiquadFilter();
      body.type = 'bandpass';
      body.frequency.value = 1500 + step * 120;
      body.Q.value = 0.8;
      buzz.connect(body).connect(node);
      buzz.start(from);
      buzz.stop(till);
      rustle('highpass', 5200, 2600, 0.62, 0.16, { rough: 1, beats: 150, top: 0.45, wet: 0.12 });
      thump(62, 0.65, 0.16);
      bell(note(step, 784), 0.075, 0.4, { delay: 0.015, wet: 0.5 });
    },
    /** The whine of a camera flash filling up. */
    charge(seconds: number) {
      tone('sine', 900, 4200, 0.045, 0.08, { attack: seconds, wet: 0.2 });
      tone('sine', 907, 4226, 0.03, 0.08, { attack: seconds, wet: 0.2 });
      tone('triangle', 450, 2100, 0.03, 0.08, { attack: seconds });
    },
    ready() {
      bell(1568, 0.09, 0.9, { wet: 0.6 });
      bell(2349, 0.045, 0.7, { delay: 0.07, wet: 0.6 });
    },
    heart() {
      tone('sine', 82, 40, 0.9, 0.17);
      tone('sine', 72, 37, 0.62, 0.2, { delay: 0.21 });
      // A phone's speaker cannot get that low: this is what you hear there
      tone('triangle', 190, 95, 0.22, 0.09, { wet: 0.12 });
      tone('triangle', 170, 85, 0.15, 0.1, { delay: 0.21, wet: 0.12 });
    },
    /** He loads his bolt: it swells and swells, and then breaks off. */
    swell(seconds: number) {
      for (const [pitch, loud] of [[55, 0.09], [55.6, 0.09], [82.5, 0.06]]) tone('sawtooth', pitch * 0.8, pitch * 2, loud, 0.03, { attack: seconds });
      tone('sine', 88, 220, 0.16, 0.03, { attack: seconds });
      rustle('bandpass', 700, 4200, 0.3, seconds, { rough: 1, beats: 45, top: 3, q: 0.9, wet: 0.25 });
      hiss('bandpass', 260, 2100, 0.2, 0.03, { attack: seconds, q: 1.4 });
    },
    /** Everything slows down, or the power goes. */
    sink() {
      tone('sine', 220, 34, 0.42, 1.9, { wet: 0.25 });
      tone('triangle', 440, 60, 0.1, 1.5, { wet: 0.3 });
      hiss('lowpass', 900, 90, 0.16, 1.5);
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
    // ---------------------------------------------------------------- the book
    /** It comes up out of the clouds: air, and a heavy book. */
    rise() {
      whoosh(0.5, 0.9);
      thump(58, 0.25, 0.4, { delay: 1, wet: 0.5 });
    },
    /** The cover goes open: it creaks, and falls on the table. */
    cover() {
      rustle('bandpass', 420, 780, 0.5, 0.5, { rough: 1, beats: 34, q: 7, wet: 0.15 });
      rustle('bandpass', 700, 2200, 0.16, 0.7, { delay: 0.1, rough: 0.3, pan: 0.4, to: -0.4 });
      thump(78, 0.5, 0.18, { delay: 0.84, pan: -0.3, wet: 0.3 });
    },
    /** A page: picked up, bent through the air, and down on the other side. */
    page(forth = true) {
      const side = forth ? 0.55 : -0.55;
      rustle('highpass', 3600, 5200, 0.34, 0.16, { delay: 0.17, pan: side, rough: 1, beats: 170, top: 0.7 });
      rustle('bandpass', 1500, 3400, 0.6, 0.42, { delay: 0.24, pan: side, to: 0, rough: 0.85, beats: 130, wet: 0.12 });
      rustle('bandpass', 420, 900, 0.5, 0.5, { delay: 0.34, pan: side * 0.6, to: -side * 0.6, rough: 0.2, top: 1.2 });
      rustle('bandpass', 2800, 1100, 0.55, 0.3, { delay: 0.68, pan: 0, to: -side, rough: 0.9, beats: 140, top: 0.8, wet: 0.12 });
      thump(120, 0.16, 0.08, { delay: 0.98, pan: -side, wet: 0.15 });
      hiss('bandpass', 1500, 600, 0.3, 0.07, { delay: 0.98, pan: -side });
    },
    /** The picture folds up out of the paper, one layer after the other. */
    popup(layers: number) {
      for (let i = 0; i < layers; i++) {
        rustle('bandpass', 900 + i * 260, 2600 + i * 500, 0.4, 0.2, { delay: i * 0.13, rough: 0.8, beats: 150, pan: -0.4, wet: 0.1 });
        tone('triangle', 210 + i * 60, 420 + i * 120, 0.11, 0.09, { delay: 0.1 + i * 0.13, pan: -0.4 });
      }
    },
    /** The lamps of the town go out, one by one. */
    lamps() {
      for (let i = 0; i < 11; i++) {
        const delay = 0.04 + i * 0.078;
        hiss('bandpass', 2600 - i * 130, 1700 - i * 90, 0.5, 0.025, { delay, q: 3, pan: ((i * 5) % 11) / 8 - 0.65 });
        tone('triangle', 900 - i * 55, 500 - i * 32, 0.12, 0.05, { delay, wet: 0.2 });
      }
    },
    /** All the pages back at once … */
    riffle() {
      [0.16, 0.24, 0.32].forEach((delay, i) => rustle('bandpass', 1300 + i * 300, 3200, 0.5, 0.42, { delay, rough: 0.9, beats: 150, pan: -0.6, to: 0.4, wet: 0.1 }));
      rustle('bandpass', 380, 1100, 0.6, 0.6, { delay: 0.3, rough: 0.15, top: 2 });
    },
    /** … and shut. */
    clap() {
      thump(66, 0.95, 0.26, { wet: 0.45 });
      hiss('bandpass', 1700, 700, 0.7, 0.06, { wet: 0.4 });
      rustle('highpass', 2400, 1200, 0.12, 0.5, { delay: 0.05, rough: 0.5, top: 0.4, wet: 0.3 }); // dust
    },
    /** The light flickers, and is gone. */
    flicker() {
      for (const [delay, length] of [[0, 0.09], [0.2, 0.13]]) {
        tone('sawtooth', 100, 98, 0.06, length, { delay });
        rustle('highpass', 4200, 3000, 0.24, length, { delay, rough: 1, beats: 160 });
      }
      tone('triangle', 260, 38, 0.24, 0.9, { delay: 0.36, wet: 0.35 });
      thump(52, 0.4, 0.3, { delay: 0.36, wet: 0.5 });
    },
    /** One hand across the strings with every page, and no tune: bold, then hopeful, and at the end it is not right. */
    lyre(part: number) {
      strum([[82.4, 123.5, 164.8, 247, 329.6], [98, 146.8, 196, 246.9, 293.7, 392], [82.4, 123.5, 174.6, 233.1], [73.4, 110, 146.8, 207.7, 293.7]][part] ?? [], 0.27, 1.1, [0.055, 0.055, 0.13, 0.03][part]);
    },
    /** A fuse that blows: it jumps out of its socket and falls on the floor. */
    fuse(n: number) {
      const pan = n * 0.25 - 0.4;
      thump(150 + n * 22, 0.6, 0.07, { pan, wet: 0.25 });
      hiss('bandpass', 2400, 700, 0.7, 0.05, { q: 1.2, pan, wet: 0.15 });
      rustle('highpass', 3400, 2200, 0.35, 0.16, { delay: 0.02, rough: 0.9, beats: 170, top: 0.5, pan });
      for (const [delay, loud] of [[0.52, 0.09], [0.63, 0.05], [0.7, 0.025]]) tone('triangle', 1150 + n * 90, 1080 + n * 90, loud, 0.05, { delay, pan: pan * 1.6, wet: 0.2 });
    },
    /** A word with current on it. */
    spark() {
      for (const delay of [0, 0.09 + Math.random() * 0.05]) {
        rustle('highpass', 3800, 2600, 0.6, 0.07 + Math.random() * 0.05, { delay, rough: 0.9, beats: 190, top: 0.5, pan: 0.3, wet: 0.1 });
        hiss('bandpass', 2600, 900, 0.4, 0.025, { delay, q: 1.5, pan: 0.3 });
        tone('sawtooth', 110, 96, 0.05, 0.06, { delay, pan: 0.3 });
      }
    },
    stamp() {
      thump(74, 0.85, 0.2, { wet: 0.3 });
      hiss('bandpass', 1100, 500, 0.6, 0.05);
      rustle('bandpass', 2400, 1600, 0.2, 0.12, { delay: 0.16, rough: 0.9 }); // it comes loose from the paper
    },
    /** A balloon with text. */
    pop() {
      tone('sine', 260, 760, 0.6, 0.09, { wet: 0.12 });
      tone('sine', 520, 1300, 0.15, 0.06, { delay: 0.02 });
    },
    /** The camera has him sharp. */
    beep() {
      [0, 0.12].forEach((delay) => (tone('sine', 2093, 2093, 0.16, 0.07, { delay, wet: 0.08 }), tone('sine', 4186, 4186, 0.018, 0.04, { delay })));
    },
    /** The mirror up, the mirror down, and the film winds on. */
    shutter() {
      click(0, 0.6);
      click(0.07, 0.75);
      rustle('bandpass', 1500, 2100, 0.12, 0.2, { delay: 0.12, rough: 0.7, beats: 75, q: 2.5 });
    },
    /** All the photos out again. */
    flutter() {
      for (let i = 0; i < 9; i++) rustle('bandpass', 1100 + i * 110, 2600, 0.4, 0.13, { delay: 0.08 + i * 0.07, rough: 0.8, beats: 150, pan: ((i * 4) % 9) / 6 - 0.65, wet: 0.12 });
    },
  };
}

let muted = false; // stays as chosen until the page is loaded again

export function createSound() {
  let ctx: AudioContext | null = null;
  let all: ReturnType<typeof voices> | null = null;
  let master: GainNode;
  let veil: BiquadFilterNode; // closed, everything sounds as if under water
  let shower: ReturnType<typeof makeRain>;
  const waves: Float32Array<ArrayBuffer>[] = [];
  let raining = 0;
  let resting = false;
  let ended = false;
  let awake = false; // from the storm on
  const grains = makeGrains();

  const pour = (slowly = 1.1) => ctx && shower(raining, slowly);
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

    shower = makeRain(ctx, veil, waves);
    pour();
  };
  /** Waiting for a browser that does not allow it yet; if the game stops before that, it never will. */
  const wake = () => ctx?.resume().catch(() => {});
  const away = () => void (document.hidden ? ctx?.suspend().catch(() => {}) : !resting && wake());
  document.addEventListener('visibilitychange', away);

  return {
    /** Half of the rain: call it twice, in time. Whatever is missing is made when the sound starts. */
    soak() {
      if (!ended && !muted && waves.length < RAINS.length) waves.push(RAINS[waves.length]());
    },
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
    /** With the storm, and again with every click or tap: without one, ever, a browser allows no sound. */
    on() {
      if (ended || muted) return;
      awake = true;
      resting = false;
      try {
        if (!ctx) open();
        void wake();
      } catch {
        ended = true; // a browser without this: then in silence
      }
    },
    play(which: (voice: ReturnType<typeof voices>) => void) {
      const [voice, asked] = [all, performance.now()];
      if (!voice || !ctx || muted || !awake) return;
      if (ctx.state === 'running') which(voice);
      // The first click wakes it up, and that takes a moment: that click should be heard too
      else if (!resting) ctx.resume().then(() => !muted && !ended && performance.now() - asked < 400 && which(voice), () => {});
    },
    /** A phone buzzes along (Android; an iPhone does not let a page do that). */
    buzz(pattern: number | number[]) {
      if (awake && !muted && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(pattern);
    },
    rain(strength: number) {
      const more = strength > raining;
      raining = strength;
      pour(more ? 1.7 : 0.6); // it comes slower than it goes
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
      void ctx?.suspend().catch(() => {});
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
