import css from '../styles/photo-1010.css?inline';
import sheepSvg from '../assets/photo-1010/sheep.svg?raw';
import zeusSvg from '../assets/photo-1010/zeus.svg?raw';
import cloudSvg from '../assets/photo-1010/cloud.svg?raw';
import type { PageScope } from './page-scope';
import { type BookEvent, lastPage, makeBook } from './photo-1010-book';
import { createSound } from './photo-1010-sound';

/**
 * Easter egg: photo 1010 in the viewfinder (image-trail.ts). The story: Zeus applied for a job at Flits, blew every
 * fuse in Emmen with his test photo and was turned down. It starts small and builds up, with a rest between the parts:
 * 1. the counter falters, it gets dark, light far away  2. rain, clouds, the photos are blown into the sky, and a story
 *    book comes up that tells all this (photo-1010-book.ts); its last picture goes dark, and so does everything else
 * 3. in that dark you look for Zeus with a ball of lightning; every find lights up half of the number
 * 4. silence; turned down, him? He throws his portfolio at your screen, which breaks  5. the fight, in three parts:
 *    hit him, find him between two sheep, and one long rally that ends in slow motion with his own ball. Whoever does
 *    nothing sees it happen by itself.
 * 6. he gives in, finds the camera and wants to be in a photo himself, with your time under it. The polaroid lies on
 * the last page of the book and stays until you click it: he wakes up in there, and all the photos fly out again. Then the counter starts at 0.
 * The sound (photo-1010-sound.ts) starts with the rain, or with the first click if the browser does not allow it yet.
 * Only the button in the book ends it. Clicks, keys and scrolling never do, and after turning the phone it goes on.
 * image-trail.ts loads this file (with its CSS and drawings) shortly before photo 1010, so no page carries it.
 * Never more than three bright flashes a second: faster is dangerous for people with photosensitive epilepsy.
 */

type Point = [x: number, y: number];
type Bolt = { from: Point; to: Point; born: number; life: number; width: number; paths: Point[][]; drawn: number };
type Shard = { x: number; y: number; vx: number; vy: number; size: number; turn: number; spin: number; color: string };
/** A piece of the broken screen on its way down. */
interface Falling {
  shape: Point[];
  glint: number;
  cx: number;
  cy: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  spin: number;
  flip: number;
  nearer: number;
}
type Step = [ms: number, step: (now: number) => void];

const OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const SOFT = 'cubic-bezier(0.45, 0, 0.3, 1)';
const BACK = 'cubic-bezier(0.3, 1.5, 0.5, 1)'; // a little too far, then back
/** The bolt in flight: the same drawing as in his hand (zeus.svg), tip to the left. */
const BOLT =
  '<path class="a" transform="translate(5 13)" d="M-330 22L-92 -38L-104 -6L98 -46L86 -12L330 -30L92 42L104 10L-98 48L-86 16Z"/><path class="g" d="M-330 22L-92 -38L-104 -6L98 -46L86 -12L330 -30L92 42L104 10L-98 48L-86 16Z"/><path class="h" d="M-236 6L-72 -22L-82 2L78 -28L68 -4L236 -16L74 26L84 6L-76 32L-66 10Z"/>';
/** A jagged line: every piece is split halfway, and the middle is pushed aside by less each time. */
function jagged(from: Point, to: Point, spread: number): Point[] {
  let line: Point[] = [from, to];
  for (let push = spread; push > 5; push /= 2) {
    line = line.flatMap((p, i): Point[] => {
      const next = line[i + 1];
      if (!next) return [p];
      return [p, [(p[0] + next[0]) / 2 + (Math.random() - 0.5) * push, (p[1] + next[1]) / 2 + (Math.random() - 0.5) * push * 0.5]];
    });
  }
  return line;
}

/** The main bolt first, then the side branches, which keep going roughly the same way. */
function fork(from: Point, to: Point): Point[][] {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const main = jagged(from, to, length * 0.3);
  const branches = [0.2, 0.38, 0.55, 0.72].map((at) => {
    const start = main[Math.floor(main.length * at)];
    const side = Math.random() < 0.5 ? -1 : 1;
    const reach = length * (0.12 + Math.random() * 0.2);
    const end: Point = [start[0] + side * reach, start[1] + Math.sign(to[1] - from[1] || 1) * reach * 0.9];
    return jagged(start, end, reach * 0.4);
  });
  return [main, ...branches];
}

/** Glass hit at one point: lines to every side and rings between them. The pieces in between are what falls out. */
interface Glass {
  hit: Point;
  lines: { from: Point; to: Point; stage: number }[];
  pieces: { shape: Point[]; stage: number; glint: number }[];
  /** When each stage of the breaking began; the crack goes in three jerks. */
  born: number[];
}
function crackGlass(hit: Point, w: number, h: number): Glass {
  const count = w > h ? 15 : 12;
  const far = Math.hypot(w, h) * 0.7;
  const rings = [0.06, 0.16, 0.32, 0.56, 1];
  const stageOf = [0, 0, 1, 2, 2];
  const turned = Math.random();
  const grid = Array.from({ length: count }, (_, i) => {
    const angle = ((i + turned + Math.random() * 0.55) / count) * Math.PI * 2;
    return rings.map((ring): Point => {
      const reach = far * ring * (ring < 1 ? 0.82 + Math.random() * 0.36 : 1);
      const bend = angle + (Math.random() - 0.5) * 0.09;
      return [hit[0] + Math.cos(bend) * reach, hit[1] + Math.sin(bend) * reach];
    });
  });
  const lines: Glass['lines'] = [];
  const pieces: Glass['pieces'] = [];
  const piece = (shape: Point[], stage: number) => pieces.push({ shape, stage, glint: Math.random() < 0.3 ? 0.06 + Math.random() * 0.16 : 0 });
  grid.forEach((ray, i) => {
    const next = grid[(i + 1) % count];
    rings.forEach((_, k) => {
      const stage = stageOf[k];
      const [a, b, c, d] = [k ? ray[k - 1] : hit, ray[k], next[k], k ? next[k - 1] : hit];
      lines.push({ from: a, to: b, stage });
      if (k < 4 && Math.random() < 0.8) lines.push({ from: b, to: c, stage });
      if (!k) piece([a, b, c], stage);
      else if (Math.random() < 0.45) piece([a, b, c, d], stage);
      else {
        lines.push({ from: a, to: c, stage });
        piece([a, b, c], stage);
        piece([a, c, d], stage);
      }
    });
  });
  return { hit, lines, pieces, born: [] };
}

/** The drawing as it stands at this moment, as a picture: every shape takes its colour and pose along. */
async function photograph(svg: SVGSVGElement, [x, y, width, height]: number[], pixels: number): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const shapes = copy.querySelectorAll<SVGElement>('*');
  svg.querySelectorAll('*').forEach((el, i) => {
    const now = getComputedStyle(el);
    shapes[i].style.cssText = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'opacity', 'transform', 'transform-origin', 'transform-box']
      .map((name) => `${name}:${now.getPropertyValue(name)}`)
      .join(';');
  });
  copy.setAttribute('viewBox', `${x} ${y} ${width} ${height}`);
  copy.setAttribute('width', `${Math.ceil(pixels)}`);
  copy.setAttribute('height', `${Math.ceil((pixels * height) / width)}`);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode();
  return image;
}

/** What of the drawing is in the picture of him as light: x, y, width, height; two units are one pixel. */
const LIT = [-100, -150, 1400, 1250];
/** His hair on end: 0 = as it hangs, 1 = straight up. */
const HAIR: [name: string, up: (n: number) => string][] = [
  ['.zl', (n) => `rotate(${n * 17}deg)`],
  ['.zr', (n) => `rotate(${n * -17}deg)`],
  ['.z-top', (n) => `scale(${1 + n * 0.05}, ${1 + n * 0.24})`],
];

/** What the graphics card has to see once beforehand, in groups. */
const WARM = [['cloud', 'sky'], ['rays', 'halo', 'glow'], ['zeus'], ['number i'], ['boss', 'goal', 'combo', 'bubble'], ['book'], ['dim', 'pop', 'spill', 'white', 'focus']];

/** One point of a spray of sparks; it is drawn as a streak along its own way. */
type Spark = { x: number; y: number; vx: number; vy: number; left: number; life: number; size: number; fall: number; color: string };
/** Electricity over the glass: a tree that grows out of one point. `at` is how far along it a piece begins. */
type Vein = { from: Point; to: Point; at: number; depth: number };
function growVeins(hit: Point, reach: number): Vein[][] {
  const veins: Vein[][] = [[], [], []];
  const step = reach * 0.032;
  const grow = (from: Point, angle: number, length: number, depth: number, at: number) => {
    let point = from;
    let way = angle;
    for (let gone = 0; gone < length; gone += step) {
      way += (Math.random() - 0.5) * 0.75 + (angle - way) * 0.25;
      const size = step * (0.6 + Math.random() * 0.8);
      const next: Point = [point[0] + Math.cos(way) * size, point[1] + Math.sin(way) * size];
      veins[depth].push({ from: point, to: next, at: at + gone, depth });
      if (depth < 2 && gone > step && Math.random() < 0.24) grow(next, way + (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.5), (length - gone) * (0.35 + Math.random() * 0.35), depth + 1, at + gone);
      point = next;
    }
  };
  const arms = 11;
  for (let i = 0; i < arms; i++) grow(hit, ((i + Math.random() * 0.6) / arms) * Math.PI * 2, reach * (0.6 + Math.random() * 0.5), 0, 0);
  return veins;
}
/** A round light, painted once and then stamped wherever something glows. */
function lamp(stops: [at: number, color: string][]): HTMLCanvasElement {
  const board = document.createElement('canvas');
  board.width = board.height = 256;
  const ink = board.getContext('2d')!;
  const light = ink.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([at, color]) => light.addColorStop(at, color));
  ink.fillStyle = light;
  ink.fillRect(0, 0, 256, 256);
  return board;
}

/** How far someone is: after turning the phone the show goes on from there, drawn anew in the new size. */
interface Kept {
  at: 'book' | 'search' | 'throw' | 'won';
  playedFor: number;
  wonIn: number;
}

export function strike1010(area: HTMLElement, counter: Element, scope: PageScope, was?: Kept): Promise<void> {
  return new Promise((resolve) => {
    const kept: Kept = { ...(was ?? { at: 'book', playedFor: 0, wonIn: 0 }) };
    const style = document.createElement('style');
    style.textContent = css;
    const storm = document.createElement('div');
    storm.className = 'storm is-locked'; // nobody took 1010 photos to lose it all to one wrong click
    storm.setAttribute('aria-hidden', 'true');
    const cloud = (name: string) => `<div class="storm__cloud storm__cloud--${name}">${cloudSvg}</div>`;
    const ten = '<span><i data-n="1">1<u>1</u></i><i data-n="0">0<u>0</u></i></span>';
    // The light on the clouds: from above, and dark underneath
    const lights = [['mid', '#7b4c99', '#3f2056'], ['low', '#4d2566', '#210a2e'], ['far-mid', '#4d2866', '#2c1240'], ['far-low', '#361648', '#1c0727']]
      .map(([name, from, to]) => `<linearGradient id="storm-${name}" gradientUnits="userSpaceOnUse" x1="0" y1="80" x2="0" y2="430"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`)
      .join('');
    storm.innerHTML = `
      <svg class="storm__lights" width="0" height="0"><defs>${lights}</defs></svg>
      <div class="storm__catch"></div>
      <div class="storm__dark"></div>
      <div class="storm__glow"></div>
      <div class="storm__photo">
        <button class="storm__card" type="button" tabindex="-1">Foto 1010</button>
        <div class="storm__scene">
          <div class="storm__camera">
            <div class="storm__sky"></div><div class="storm__rays"></div>
            ${cloud('back')}
            <div class="storm__pop"></div>
            <div class="storm__number">${ten}${ten}</div>
            <div class="storm__halo"></div>
            <div class="storm__zeus is-dark">${zeusSvg}<canvas class="storm__lit" width="700" height="625"></canvas></div>
            ${cloud('left')}${cloud('right')}
          </div>
        </div>
      </div>
      <div class="storm__dim"></div>
      <div class="storm__spill"></div>
      <svg class="storm__thrown" viewBox="-340 -60 680 130">${BOLT}</svg>
      <canvas class="storm__bolts"></canvas>
      <div class="storm__focus"></div>
      <div class="storm__label storm__tip">Klik op de foto</div>
      <div class="storm__goal"></div>
      <div class="storm__bubble"></div>
      <div class="storm__boss"><div class="storm__life"><i></i><b></b></div></div>
      <div class="storm__combo"></div>
      <div class="storm__story"></div>
      <div class="storm__bar">
        <button class="storm__sound" type="button" tabindex="-1" aria-label="Geluid"><svg viewBox="0 0 24 24"><path class="on" d="M4 9.5v5h3.5L12 18.500V5.500L7.500 9.500Z"/><path class="wave" d="M15.500 9.200a4 4 0 0 1 0 5.600M18 6.700a7.500 7.500 0 0 1 0 10.600"/><path class="none" d="M16 9.500l5 5m0-5l-5 5"/></svg></button>
        <button class="storm__stop" type="button" tabindex="-1">Stoppen</button>
      </div>
      <div class="storm__white"></div>`;
    document.head.append(style);
    document.body.append(storm);
    area.classList.add('is-1010');

    const find = <T extends Element = HTMLElement>(name: string) => storm.querySelector<T>(name)!;
    const all = (name: string) => [...storm.querySelectorAll<HTMLElement>(name)];
    const [dark, glow, white, photo, card, scene, camera, sky, rays, pop, number, halo, zeus, dim, focus, tip, goal, boss, combo, bubble, story, soundButton, stopButton] = [
      'dark', 'glow', 'white', 'photo', 'card', 'scene', 'camera', 'sky', 'rays', 'pop', 'number', 'halo', 'zeus', 'dim', 'focus', 'tip', 'goal', 'boss', 'combo', 'bubble', 'story', 'sound', 'stop',
    ].map((name) => find(`.storm__${name}`));
    const spill = find('.storm__spill');
    const thrown = find<SVGElement>('.storm__thrown');
    const clouds = all('.storm__cloud');
    const digits = all('.storm__number i');
    const shines = all('.storm__number u'); // the gold on them
    const [arm, fore, held, peace, left, reach, mouth, grin, pupils, eyes, browL, browR, winkLid, winkLine] = [
      'z-arm', 'z-fore', 'z-bolt', 'z-peace', 'z-left', 'z-reach', 'z-mouth', 'z-grin', 'z-pupils', 'z-eyes', 'bl', 'br', 'l1', 'z-wink',
    ].map((name) => find<SVGElement>(`.${name}`));
    const lids = all('.y');
    const fingers = [1, 2].map((n) => all(`.f${n}`)); // of the peace sign: tucked away behind his fist
    const covers = all('.z-lid'); // his eyelids: 0 = open, 1 = shut
    const head = all('.z-head, .z-eyes, .z-brows'); // drawn apart, they move as one
    const loose = all('.z-b2, .z-b1, .z-b0, .zl, .zr, .z-toga');
    const canvas = find<HTMLCanvasElement>('.storm__bolts');
    const pen = canvas.getContext('2d')!;
    // One canvas pixel per CSS pixel: light has no sharp edge, and a phone has a quarter of the work
    // Its own size and not that of the window: a scroll bar takes room too, and then everything drawn would be beside him
    const w = (canvas.width = canvas.clientWidth);
    const h = (canvas.height = canvas.clientHeight);
    const page = document.documentElement;
    const [askedW, askedH] = [page.clientWidth, page.clientHeight];
    const [yellow, night] = ['--color-brand-500', '--color-dark-900'].map((name) => getComputedStyle(area).getPropertyValue(name));

    // The photos lying there now: copies, because image-trail.ts clears its own away in the meantime
    const lying = (was ? [] : [...area.querySelectorAll<HTMLElement>(':scope > [data-trail-item="visible"]')]).map((item) => {
      const copy = item.cloneNode(true) as HTMLElement;
      copy.style.willChange = 'transform';
      copy.querySelector('img')!.style.animation = 'none';
      item.style.visibility = 'hidden';
      area.append(copy);
      return copy;
    });

    const listening = new AbortController();
    const locked = new AbortController(); // until the photo is taken the page stays where it is
    const sound = createSound();
    let invited: HTMLElement | null = null; // what stays behind for a moment when all is over
    /** The scroll bar is not ours to cover, but it can be dark as well. */
    const darkBar = (on: boolean) => (page.style.scrollbarColor = on ? '#3b1c4f #0c0111' : '');
    /** On a phone on its side the last page of the book is smaller than the title under it. */
    const hideTitle = (on: boolean) => {
      const title = area.querySelector<HTMLElement>('.showreel__title');
      if (title) title.style.visibility = on ? 'hidden' : '';
    };
    const cleanup = () => {
      listening.abort();
      locked.abort();
      darkBar(false);
      hideTitle(false);
      sound.end();
      [storm, ...lying].forEach((el) => el.remove());
      if (!invited) style.remove();
      area.classList.remove('is-1010');
    };
    scope.add(cleanup); // also when someone clicks to another page halfway

    let place = ''; // where the polaroid lies: the end of its transform

    // ---------------------------------------------------------------- moving
    /** With 1 as the duration it is there at once: 0, because in 1 ms the first picture would still show where it came from. */
    const play = (el: Element, frames: Keyframe[], duration: number, easing = 'ease-out') =>
      el.animate(frames, { duration: duration > 1 ? duration : 0, easing, fill: 'forwards' });
    const fade = (el: Element, opacity: number, duration: number) => play(el, [{ opacity }], duration, 'ease-in-out');
    /** From wherever it is now to this turn. */
    const turn = (el: Element, degrees: number, duration: number, easing = OUT) =>
      play(el, [{ transform: `rotate(${degrees}deg)` }], duration, easing);
    /** The head turns; beard, hair and toga follow a moment later and swing on. */
    const nod = (degrees: number, duration: number, easing = OUT, swing = 5) => {
      head.forEach((el) => turn(el, degrees, duration, easing));
      loose.forEach((el, i) =>
        el.animate([0, -swing, swing * 0.55, swing * -0.25, 0].map((d) => ({ transform: `rotate(${d}deg)` })), {
          duration: 1100,
          delay: 40 + i * 45,
          easing: 'ease-in-out',
          composite: 'add',
        }),
      );
    };
    const brows = (up: number, tilt: number, duration = 260) => {
      play(browL, [{ transform: `translateY(${-up}px) rotate(${tilt}deg)` }], duration, BACK);
      play(browR, [{ transform: `translateY(${-up}px) rotate(${-tilt}deg)` }], duration, BACK);
    };
    const shut = (far: number, duration = 200) => covers.forEach((el) => play(el, [{ transform: `scaleY(${far})` }], duration, OUT));
    /** Light runs over the gold of the number. */
    const glint = () => shines.forEach((el, i) => el.animate([{ backgroundPosition: '140% 0, 0 0' }, { backgroundPosition: '-40% 0, 0 0' }], { duration: 900, delay: i * 110, easing: 'ease-in-out' }));
    let saying: Animation | null = null; // his mouth, while there is a balloon
    const speak = (wide: number, open: number, duration = 200) => {
      play(mouth, [{ transform: `scale(${wide}, ${open})` }], duration, OUT);
      if (saying?.playState !== 'running') return;
      // He goes on talking: the newest animation wins, so his words go on top again
      const { currentTime, effect } = saying;
      saying.cancel();
      saying = mouth.animate((effect as KeyframeEffect).getKeyframes() as unknown as Keyframe[], effect!.getTiming() as KeyframeAnimationOptions);
      saying.currentTime = currentTime;
    };
    /** His mouth follows the words: tall for an a, round for an o, wide for an e, shut at a full stop. With every word goes a small nod. */
    const chat = (text: string, ms: number) => {
      const beats = [...text.toLowerCase().matchAll(/[aeiouyé]+|[ .,!?]/g)].map(([beat]) => beat);
      const lengths = beats.map((beat) => (beat === ' ' ? 0.35 : /[.,!?]/.test(beat) ? 1.3 : 1));
      const step = Math.min(150, (ms - 420) / lengths.reduce((sum, n) => sum + n, 0));
      const frames: { at: number; transform: string }[] = [];
      let at = 130;
      let fresh = true;
      beats.forEach((beat, i) => {
        const long = lengths[i] * step;
        if (/[ .,!?]/.test(beat)) fresh = true;
        else {
          const [wide, open] = /a/.test(beat) ? [1.05, 1.55] : /[ou]/.test(beat) ? [0.7, 1.3] : [1.2, 1];
          frames.push({ at, transform: 'scale(0.85, 0.3)' }, { at: at + long * 0.55, transform: `scale(${wide}, ${open})` });
          if (fresh)
            head.forEach((el) =>
              el.animate([{ transform: 'none' }, { transform: 'translateY(9px) rotate(1.2deg)', offset: 0.4 }, { transform: 'none' }], { duration: Math.max(240, long * 1.8), delay: at, easing: 'ease-in-out', composite: 'add' }),
            );
          fresh = false;
        }
        at += long;
        if (/[.,!?]/.test(beat)) frames.push({ at: at - long * 0.7, transform: 'scale(0.8, 0.25)' });
      });
      const duration = at + 120; // it begins and ends with his mouth as it was: no frame for that
      saying?.cancel();
      saying = mouth.animate(frames.sort((a, b) => a.at - b.at).map((f) => ({ transform: f.transform, offset: f.at / duration, easing: 'ease-in-out' })), { duration });
    };
    const flash = (strength: number, duration = 420) => play(white, [{ opacity: strength }, { opacity: 0 }], duration);
    const farAway = (x: number, strength: number) => {
      glow.style.setProperty('--x', `${x}%`);
      play(glow, [0, strength, strength * 0.3, strength * 0.75, 0].map((opacity) => ({ opacity })), 900, 'ease-in-out');
    };
    const calm = Math.min(1, Math.max(0.45, innerWidth / 1000)); // on a phone the same shake would show the edge
    /** What fills the screen gets a little bigger meanwhile, or you would see its edge. */
    const shake = (el: Element, size: number, duration: number) => {
      const room = el === canvas || (el === scene && !place) ? 2 * size * calm * Math.max(1 / w, 0.6 / h) : 0;
      return el.animate(
        [0, -1, 0.8, -0.6, 0.5, -0.3, 0.15, 0].map((n, i) => ({
          transform: `translate(${n * size * calm}px, ${(i % 2 ? 0.6 : -0.6) * n * size * calm}px) scale(${1 + Math.abs(n) * room})`,
        })),
        { duration },
      );
    };

    // ---------------------------------------------------------------- drawing: rain, lightning, splinters
    let bolts: Bolt[] = [];
    let shards: Shard[] = [];
    let shocks: { x: number; y: number; turn: number; size: number; born: number }[] = []; // small ones, as in a comic, around a word in the book
    let rain = 0; // 0 … 1
    let wind = 0;
    let charge = 0; // when he started to load the bolt; 0 = not
    let swing = 0; // when he threw: his hand leaves a trail of light
    let trail: { at: Point; born: number }[] = [];
    let flying = false; // lines of speed round the bolt on its way
    let glass: Glass | null = null;
    let falling: Falling[] = [];
    let picture: CanvasPattern | null = null; // what was on the screen when it broke
    let sparks: Spark[] = [];
    let veins: { tree: Vein[][]; born: number; gone: number } | null = null;
    let beam: { born: number; gone: number; drawn: number; strands: Point[][] } | null = null;
    let bloom: { at: Point; born: number; power: number } | null = null;
    let rush = 0; // when the bolt starts its last dash at you
    let hitLight: { born: number; power: number; hold: number } | null = null; // he is hit
    let raised: Animation[] = []; // his hair, on end
    let blaze: HTMLCanvasElement | null = null; // he, as nothing but light
    let game: ((now: number, dt: number) => void) | null = null; // the game, while it runs
    let pace = 1; // slow motion below 1
    let struck = 0; // until when the number crackles
    let heard = 0; // the rain as you hear it
    let seen = 0; // … and as you see it: it does not start or stop all at once
    let dry: [number, number, number, number] | null = null; // where the book is
    /** Something struck: the strips of the number jump, for a moment. */
    const crackle = (ms = 420) => {
      struck = clock + ms;
      number.classList.add('is-struck');
    };
    const hitAt: Point = [w / 2, h * 0.47];
    const span = Math.hypot(w, h);
    const small = Math.min(w, h);
    const glowing = lamp([[0, 'rgb(255 255 240 / 1)'], [0.18, 'rgb(255 250 150 / 0.85)'], [0.45, 'rgb(255 243 1 / 0.3)'], [1, 'rgb(255 200 1 / 0)']]);
    const clear = lamp([[0, 'rgb(0 0 0 / 1)'], [0.45, 'rgb(0 0 0 / 0.9)'], [1, 'rgb(0 0 0 / 0)']]);
    const shine = ([x, y]: Point, r: number, alpha: number) => {
      pen.globalAlpha = Math.max(0, Math.min(1, alpha));
      pen.drawImage(glowing, x - r, y - r, r * 2, r * 2);
    };
    const spray = ([x, y]: Point, count: number, speed: number, { angle = 0, wide = Math.PI * 2, life = 0.55, size = 2.4, fall = 1.6 } = {}) => {
      for (let i = 0; i < count; i++) {
        const way = angle + (Math.random() - 0.5) * wide;
        const fast = speed * (0.25 + Math.random() * 0.9);
        const long = life * (0.5 + Math.random() * 0.8);
        sparks.push({ x, y, vx: Math.cos(way) * fast, vy: Math.sin(way) * fast, left: long, life: long, size: size * (0.5 + Math.random()), fall, color: Math.random() < 0.4 ? '#fff' : yellow });
      }
    };
    /** Lightning as a body instead of a line: thin at the top, thick where it comes at you. */
    const ribbon = (path: Point[], thin: number, thick: number, color: string, alpha: number) => {
      const sides = path.map(([x, y], i) => {
        const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const half = (thin + (thick - thin) * (i / (path.length - 1)) ** 1.7) / 2;
        return [((a[1] - b[1]) / long) * half, ((b[0] - a[0]) / long) * half, x, y];
      });
      pen.globalAlpha = alpha;
      pen.fillStyle = color;
      pen.beginPath();
      sides.forEach(([dx, dy, x, y]) => pen.lineTo(x + dx, y + dy));
      [...sides].reverse().forEach(([dx, dy, x, y]) => pen.lineTo(x - dx, y - dy));
      pen.fill();
    };
    const inFlight = (x: number, y: number, turned: number, size: number) => `translate(${x}px, ${y}px) rotate(${turned}deg) scale(${size})`;
    /** Draws the scene as it is now, for the pieces to carry. The bolt is stuck meanwhile: nothing moves. */
    const keepPicture = async () => {
      const board = document.createElement('canvas');
      board.width = w;
      board.height = h;
      const ink = board.getContext('2d')!;
      const light = ink.createRadialGradient(w / 2, h * 0.45, 0, w / 2, h * 0.45, Math.hypot(w / 2, h * 0.55));
      light.addColorStop(0, '#6b3a8c');
      light.addColorStop(0.45, '#2d1140');
      light.addColorStop(0.8, night);
      ink.fillStyle = light;
      ink.fillRect(0, 0, w, h);
      const [cx, cy] = middle(rays);
      const turned = (parseFloat(getComputedStyle(rays).rotate) || 0) - 90;
      ink.fillStyle = 'rgb(255 243 1 / 0.16)';
      for (let d = 0; d < 360; d += 15) {
        ink.beginPath();
        ink.moveTo(cx, cy);
        ink.arc(cx, cy, w + h, ((turned + d) * Math.PI) / 180, ((turned + d + 6) * Math.PI) / 180);
        ink.fill();
      }
      const around = (el: HTMLElement) => {
        const now = getComputedStyle(el);
        const [ox, oy] = now.transformOrigin.split(' ').map(parseFloat);
        return new DOMMatrix().translate(el.offsetLeft + ox, el.offsetTop + oy).multiply(new DOMMatrix(now.transform)).translate(-ox, -oy);
      };
      const pose = around(camera).multiply(around(zeus));
      const unit = zeus.offsetWidth / 1200;
      const boxes = clouds.map((el) => el.querySelector('svg')!.getBoundingClientRect());
      const zoom = boxes[0].width / 1600;
      const [him, ...sky] = await Promise.all([
        photograph(zeus.querySelector('svg')!, [-150, -150, 1500, 1300], 1500 * unit),
        ...clouds.map((el) => photograph(el.querySelector('svg')!, [-100, -20, 1800, 900], 1800 * zoom)),
      ]);
      const drift = (i: number) => {
        ink.setTransform(i ? 1 : -1, 0, 0, 1, i ? boxes[i].left : boxes[i].right, boxes[i].top); // the far one is mirrored
        ink.drawImage(sky[i], -100 * zoom, -20 * zoom, 1800 * zoom, 900 * zoom);
      };
      drift(0);
      ink.setTransform(pose);
      ink.drawImage(him, -150 * unit, -150 * unit, 1500 * unit, 1300 * unit);
      drift(1);
      drift(2);
      picture = pen.createPattern(board, 'no-repeat');
    };
    /** The glass gives way: every piece goes its own way, the ones in the middle first. */
    const shatter = (now: number) => {
      falling = (glass?.pieces ?? []).map(({ shape, glint }) => {
        const cx = shape.reduce((sum, p) => sum + p[0], 0) / shape.length;
        const cy = shape.reduce((sum, p) => sum + p[1], 0) / shape.length;
        const [dx, dy] = [cx - hitAt[0], cy - hitAt[1]];
        const away = Math.hypot(dx, dy) || 1;
        const speed = Math.hypot(w, h) * (0.25 + Math.random() * 0.45);
        return {
          shape, glint, cx, cy, x: cx, y: cy,
          vx: (dx / away) * speed,
          vy: (dy / away) * speed - h * 0.1,
          born: now + (away / Math.hypot(w, h)) * 260,
          spin: (Math.random() - 0.5) * 5,
          flip: (Math.random() - 0.5) * 11,
          nearer: 0.3 + Math.random() * 1.3,
        };
      });
      glass = null;
    };
    const drops = Array.from({ length: Math.min(150, Math.round(w / 7)) }, () => ({
      x: Math.random(),
      y: Math.random(),
      depth: 0.5 + Math.random() * 0.5,
    }));
    const bolt = (from: Point, to: Point, now: number, life: number, width: number) =>
      bolts.push({ from, to, born: now, life, width, paths: [], drawn: -Infinity });
    const middle = (el: Element): Point => {
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };
    const splinter = (x: number, y: number, count = 46, color = yellow, big = 1) => {
      shards = Array.from({ length: count }, () => {
        const angle = Math.random() * Math.PI * 2;
        const speed = (0.35 + Math.random()) * Math.max(w, h) * 0.95;
        return {
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - h * 0.3,
          size: (10 + Math.random() * 26) * big,
          color,
          turn: angle,
          spin: (Math.random() - 0.5) * 14,
        };
      });
    };
    const line = (path: Point[], width: number, color: string, alpha: number) => {
      pen.globalAlpha = alpha;
      pen.strokeStyle = color;
      pen.lineWidth = width;
      pen.beginPath();
      path.forEach(([x, y]) => pen.lineTo(x, y));
      pen.stroke();
    };
    /** The light on him: it stays for a moment and then runs off, down into the clouds, with a white edge. */
    const lit = find<HTMLCanvasElement>('.storm__lit');
    const litPen = lit.getContext('2d')!;
    const drawHit = (now: number) => {
      const { born, power, hold } = hitLight!;
      const gone = Math.max(0, (now - born - hold) / 300);
      const { width, height } = lit;
      litPen.setTransform(1, 0, 0, 1, 0, 0);
      litPen.clearRect(0, 0, width, height);
      if (gone >= 1 || !blaze) return void (hitLight = null);
      const top = (-0.4 + 1.3 * gone ** 1.4) * height;
      const mask = litPen.createLinearGradient(0, top, 0, top + height * 0.4);
      mask.addColorStop(0, 'rgb(0 0 0 / 0)');
      mask.addColorStop(1, `rgb(0 0 0 / ${power})`);
      const edge = litPen.createLinearGradient(0, top, 0, top + height * 0.6);
      edge.addColorStop(0, '#fff');
      edge.addColorStop(0.5, 'rgb(255 255 255 / 0.85)');
      edge.addColorStop(1, 'rgb(255 255 255 / 0)');
      // Along with his head
      const { a, b } = new DOMMatrix(getComputedStyle(head[0]).transform);
      const [px, py] = [(600 - LIT[0]) / 2, (560 - LIT[1]) / 2];
      litPen.translate(px, py);
      litPen.rotate(Math.atan2(b, a));
      litPen.translate(-px, -py);
      litPen.globalCompositeOperation = 'source-over';
      litPen.drawImage(blaze, 0, 0);
      litPen.setTransform(1, 0, 0, 1, 0, 0);
      litPen.globalCompositeOperation = 'source-atop';
      litPen.fillStyle = edge;
      litPen.fillRect(0, 0, width, height);
      litPen.globalCompositeOperation = 'destination-in';
      litPen.fillStyle = mask;
      litPen.fillRect(0, 0, width, height);
    };
    /** Makes him of light, once, while there is nothing to do yet. */
    const makeBlaze = async () => {
      const copy = document.createElement('div');
      copy.className = 'storm__zeus is-shocked';
      copy.append(zeus.querySelector('svg')!.cloneNode(true));
      HAIR.forEach(([name, up]) => (copy.querySelector<SVGElement>(name)!.style.transform = up(1)));
      zeus.after(copy);
      const image = await photograph(copy.querySelector('svg')!, LIT, lit.width);
      copy.remove();
      const board = document.createElement('canvas');
      Object.assign(board, { width: lit.width, height: lit.height });
      board.getContext('2d')!.drawImage(image, 0, 0, lit.width, lit.height);
      blaze = board;
    };
    /**
     * The first time something is drawn in a new way, the graphics card has to get ready for it: up to a quarter of a second.
     * So all of it comes by once before anything moves, too faint to see: here on the canvas, and WARM for the rest.
     */
    let warming = false;
    const warmUp = () => {
      const dot: Point[] = [[w / 2, h / 2], [w / 2 + 40, h / 2 + 30], [w / 2 + 70, h / 2]];
      const faint = 0.004;
      for (const mode of ['source-over', 'lighter'] as const) {
        pen.globalCompositeOperation = mode;
        [1.5, 9, 40].forEach((width) => line(dot, width, yellow, faint));
        shine(dot[0], small * 0.3, faint);
        for (const fill of [yellow, pen.createPattern(clear, 'no-repeat')!]) {
          pen.globalAlpha = faint;
          pen.fillStyle = fill;
          pen.beginPath();
          dot.forEach((at) => pen.lineTo(...at));
          pen.fill();
        }
      }
      pen.globalCompositeOperation = 'destination-out';
      pen.globalAlpha = faint;
      pen.drawImage(clear, 0, 0, w, h);
      pen.globalCompositeOperation = 'source-over';
      pen.fillStyle = '#0c0111';
      pen.fillRect(0, 0, w, h);
      if (blaze) hitLight ??= { born: clock, power: faint, hold: 0 };
    };
    const draw = (now: number, dt: number) => {
      pen.clearRect(0, 0, w, h);
      if (warming) warmUp();
      game?.(now, dt);
      if (hitLight) drawHit(now);
      if (struck && now > struck) {
        struck = 0;
        number.classList.remove('is-struck');
      }
      if (heard !== rain) sound.rain((heard = rain));
      seen += (rain - seen) * (1 - Math.exp(-dt * (rain > seen ? 2.5 : 10)));
      if (seen > 0.004) {
        pen.save();
        if (dry) {
          // Behind the book, not through what you are reading
          pen.beginPath();
          pen.rect(0, 0, w, h);
          pen.rect(...dry);
          pen.clip('evenodd');
        }
        pen.globalAlpha = 0.4;
        pen.strokeStyle = '#d6c5e2';
        pen.lineWidth = 1.5;
        pen.beginPath();
        for (const d of drops.slice(0, Math.round(drops.length * seen))) {
          d.y += d.depth * 2.1 * dt;
          d.x -= d.depth * wind * dt;
          if (d.y > 1.05) [d.x, d.y] = [Math.random() * (1 + wind * 0.5), -0.1];
          const length = d.depth * 0.06;
          pen.moveTo(d.x * w, d.y * h);
          pen.lineTo((d.x + (wind * length) / 2.1) * w, (d.y - length) * h);
        }
        pen.stroke();
        pen.restore();
      }
      if (charge) {
        // Behind him, so that you see the bolt in his fist
        const [x, y] = middle(held);
        const r = camera.getBoundingClientRect();
        const zoom = r.width / camera.offsetWidth;
        const grown = Math.min(1, (now - charge) / 1300);
        halo.style.transform = `translate(${(x - r.left) / zoom}px, ${(y - r.top) / zoom}px) scale(${(0.35 + 0.65 * grown) * (0.95 + Math.random() * 0.1)})`;
        halo.style.opacity = `${0.5 + 0.5 * grown}`;
      }
      if (swing) {
        if (now - swing < 330) trail.push({ at: middle(held), born: now });
        trail = trail.filter((t) => now - t.born < 260);
        trail.slice(1).forEach((t, i) => {
          const left = 1 - (now - t.born) / 260;
          line([trail[i].at, t.at], Math.min(w, h) * 0.06 * left, yellow, 0.45 * left);
          line([trail[i].at, t.at], Math.min(w, h) * 0.018 * left, '#fff', 0.8 * left);
        });
      }
      if (flying)
        for (let i = 0; i < 26; i++) {
          const angle = Math.random() * Math.PI * 2;
          const near = Math.hypot(w, h) * (0.24 + Math.random() * 0.14);
          const far = near + Math.hypot(w, h) * (0.08 + Math.random() * 0.2);
          line([[w / 2 + Math.cos(angle) * near, h / 2 + Math.sin(angle) * near], [w / 2 + Math.cos(angle) * far, h / 2 + Math.sin(angle) * far]], 1 + Math.random() * 3, '#fff', 0.45);
        }
      if (glass) {
        const grown = (stage: number) => (stage < glass!.born.length ? Math.min(1, (now - glass!.born[stage]) / 80) : 0);
        for (const { shape, stage, glint } of glass.pieces) {
          if (!glint || grown(stage) < 1) continue;
          pen.globalAlpha = glint;
          pen.fillStyle = '#fff';
          pen.beginPath();
          shape.forEach(([x, y]) => pen.lineTo(x, y));
          pen.fill();
        }
        for (const { from, to, stage } of glass.lines) {
          const part = grown(stage);
          if (!part) continue;
          const end: Point = [from[0] + (to[0] - from[0]) * part, from[1] + (to[1] - from[1]) * part];
          line([[from[0] + 1.5, from[1] + 2.5], [end[0] + 1.5, end[1] + 2.5]], 3.5, '#140218', 0.6);
          line([from, end], 3 - stage * 0.6, '#fff', 0.95);
        }
      }
      // ---- everything that gives light, added up
      pen.globalCompositeOperation = 'lighter';
      if (charge && Math.random() < 0.8) {
        // Light is sucked into the bolt from all around
        const [x, y] = middle(held);
        const angle = Math.random() * Math.PI * 2;
        const far = small * (0.35 + Math.random() * 0.3);
        sparks.push({ x: x + Math.cos(angle) * far, y: y + Math.sin(angle) * far, vx: -Math.cos(angle) * far * 2.6, vy: -Math.sin(angle) * far * 2.6, left: 0.36, life: 0.36, size: 2.6, fall: 0, color: yellow });
      }
      if (flying) {
        const at = middle(thrown);
        const near = rush ? Math.min(1, (now - rush) / 230) ** 2 : 0;
        shine(at, small * (0.3 + 1.1 * near), 0.35 + 0.65 * near);
        spray(at, 2, small * 0.6, { life: 0.4, fall: 0.4 });
      }
      if (beam) {
        const gone = beam.gone ? (now - beam.gone) / 220 : 0;
        if (gone >= 1) beam = null;
        else {
          const power = Math.min(1, (now - beam.born) / 60) * (1 - gone);
          if (now - beam.drawn > 48) {
            const top: Point = [w * 0.74, -h * 0.08];
            beam.strands = [jagged(top, hitAt, span * 0.12), ...[0.07, 0.13, 0.13, 0.18].map((wide) => jagged([top[0] + (Math.random() - 0.5) * w * 0.25, top[1]], hitAt, span * wide))];
            beam.drawn = now;
          }
          const [body, ...strands] = beam.strands;
          ribbon(body, small * 0.03, small * 0.3 * power, yellow, 0.16 * power);
          ribbon(body, small * 0.016, small * 0.16 * power, yellow, 0.5 * power);
          ribbon(body, small * 0.007, small * 0.075 * power, '#fff', power);
          for (const strand of strands) {
            line(strand, 9, yellow, 0.18 * power);
            line(strand, 2.2, '#fff', 0.85 * power);
          }
        }
      }
      if (veins) {
        const front = (1 - (1 - Math.min(1, (now - veins.born) / 560)) ** 2.4) * span * 0.9;
        const power = veins.gone ? 1 - (now - veins.gone) / 260 : 0.86 + 0.14 * Math.sin(now / 45);
        if (power <= 0) veins = null;
        else
          veins.tree.forEach((branch, depth) => {
            pen.beginPath();
            for (const v of branch) {
              if (v.at > front) continue;
              pen.moveTo(...v.from);
              pen.lineTo(...v.to);
            }
            for (const [width, color, alpha] of [[15 - depth * 4, yellow, 0.14], [6 - depth * 1.5, yellow, 0.45], [2.4 - depth * 0.6, '#fff', 1]] as [number, string, number][]) {
              pen.globalAlpha = alpha * power;
              pen.strokeStyle = color;
              pen.lineWidth = width;
              pen.stroke();
            }
          });
      }
      if (bloom) {
        const t = (now - bloom.born) / 1000;
        const pouring = beam && !beam.gone; // as long as the sky pours in, it keeps shining
        const strength = Math.max(pouring ? 0.6 : 0, Math.exp(-t * 6) * bloom.power);
        if (strength < 0.03) bloom = null;
        else {
          // The first moment it blinds you, then it draws back to the place where it struck
          shine(bloom.at, small * (0.3 + 1.5 * strength), strength);
          shine(bloom.at, small * 0.3 * (0.6 + strength), strength);
        }
      }
      bolts = bolts.filter((b) => now - b.born < b.life);
      for (const b of bolts) {
        // A new shape every 70ms makes it crackle
        if (now - b.drawn > 70) {
          b.paths = fork(b.from, b.to);
          b.drawn = now;
        }
        const strength = 1 - (now - b.born) / b.life;
        b.paths.forEach((path, i) => {
          const width = b.width * (i ? 0.4 : 1);
          line(path, width * 7, yellow, 0.14 * strength);
          line(path, width * 3, yellow, 0.4 * strength);
          line(path, width, '#fff', Math.min(1, strength * 1.6));
        });
      }
      shocks = shocks.filter((s) => now - s.born < 150);
      if (shocks.length) {
        // On paper light shows nothing: these are drawn in ink
        pen.save();
        pen.globalCompositeOperation = 'source-over';
        pen.globalAlpha = 1;
        pen.lineJoin = 'round';
        for (const s of shocks) {
          const out = Math.min(1, (now - s.born) / 60);
          const long = s.size * (0.5 + 0.5 * out);
          pen.setTransform(Math.cos(s.turn), Math.sin(s.turn), -Math.sin(s.turn), Math.cos(s.turn), s.x + Math.cos(s.turn) * s.size * 0.3 * out, s.y + Math.sin(s.turn) * s.size * 0.3 * out);
          pen.beginPath();
          for (const [x, y] of [[0, -0.2], [0.58, -0.24], [0.5, -0.05], [1, -0.02], [0.36, 0.3], [0.44, 0.08], [0, 0.1]]) pen.lineTo(x * long, y * long);
          pen.closePath();
          pen.lineWidth = s.size * 0.14;
          pen.strokeStyle = '#2d1140';
          pen.stroke();
          pen.fillStyle = yellow;
          pen.fill();
        }
        pen.restore();
      }
      sparks = sparks.filter((s) => (s.left -= dt) > 0);
      for (const s of sparks) {
        const drag = 1 - 2.2 * dt * Math.min(1, s.fall);
        s.vx *= drag;
        s.vy = s.vy * drag + s.fall * h * 0.7 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        line([[s.x, s.y], [s.x - s.vx * 0.035, s.y - s.vy * 0.035]], s.size, s.color, s.left / s.life);
      }
      pen.globalCompositeOperation = 'source-over';
      // The pieces of the screen: each still carries its part of the picture, and tumbles past you
      falling = falling.filter((p) => p.y < h * 1.5 && now - p.born < 950);
      for (const p of falling) {
        const t = Math.max(0, now - p.born) / 1000;
        if (t) {
          p.vy += h * 3.4 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
        }
        const tilt = Math.cos(t * p.flip);
        const near = 1 + t * p.nearer;
        const left = Math.min(1, (0.95 - t) / 0.3); // gone before they hide him
        pen.save();
        pen.translate(p.x, p.y);
        pen.rotate(t * p.spin);
        pen.scale(near * (Math.abs(tilt) < 0.06 ? 0.06 : tilt), near);
        pen.translate(-p.cx, -p.cy);
        pen.beginPath();
        p.shape.forEach(([x, y]) => pen.lineTo(x, y));
        pen.closePath();
        pen.globalAlpha = left;
        pen.fillStyle = picture ?? '#2d1140';
        pen.fill();
        pen.globalAlpha = left * Math.min(0.75, p.glint + 0.5 * (1 - Math.abs(tilt))); // light runs over it as it turns
        pen.fillStyle = '#fff';
        pen.fill();
        pen.globalAlpha = left * 0.9;
        pen.strokeStyle = '#fff';
        pen.lineWidth = 2;
        pen.stroke();
        pen.restore();
      }
      // Splinters, until they have fallen off the screen
      shards = shards.filter((s) => s.y < h + 40);
      pen.globalAlpha = 1;
      for (const s of shards) {
        pen.fillStyle = s.color;
        s.vy += h * 2.4 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.turn += s.spin * dt;
        const [c, d] = [Math.cos(s.turn) * s.size, Math.sin(s.turn) * s.size];
        pen.beginPath();
        pen.moveTo(s.x + c, s.y + d);
        pen.lineTo(s.x - d * 0.35, s.y + c * 0.35);
        pen.lineTo(s.x - c * 0.7, s.y - d * 0.7);
        pen.fill();
      }
    };
    pen.lineJoin = pen.lineCap = 'round';

    // The clock. `plan` puts steps on it, counted from now; it stands still while the polaroid lies there.
    let clock = 0;
    let turning = 0;
    let ticked = 0; // the time of the last picture
    let steps: Step[] = [];
    const plan = (list: Step[]) => {
      steps = [...steps, ...list.map(([ms, step]): Step => [clock + ms, step])].sort((one, other) => one[0] - other[0]);
    };
    const start = () => {
      const id = ++turning;
      ticked = 0;
      const tick = (time: number) => {
        if (id !== turning) return;
        const passed = (ticked ? time - ticked : 0) * pace;
        ticked = time;
        clock += passed;
        while (id === turning && steps.length && steps[0][0] <= clock) steps.shift()![1](clock);
        if (id !== turning) return;
        draw(clock, Math.min(passed, 50 * pace) / 1000);
        scope.frame(tick);
      };
      scope.frame(tick);
    };
    const halt = () => {
      turning++;
      steps = [];
    };
    /** Someone looks at another tab: everything waits, and goes on where it was. */
    let waiting: Animation[] = [];
    document.addEventListener('visibilitychange', () => {
      ticked = 0;
      if (document.hidden) {
        waiting = [storm, ...lying].flatMap((el) => el.getAnimations({ subtree: true })).filter((a) => a.playState === 'running');
        waiting.forEach((a) => a.pause());
      } else {
        waiting.forEach((a) => a.playState === 'paused' && a.play());
        waiting = [];
      }
    }, { signal: listening.signal });
    const finish = () => {
      halt();
      cleanup();
      resolve();
    };

    // ---------------------------------------------------------------- the show
    /** Strike n (0 … 3) burns its digit into the sky, each harder than the last. */
    const burn = (n: number) => (now: number) => {
      const [x, y] = middle(digits[n]);
      crackle();
      sound.play((s) => (s.zap(n * 2), s.ready()));
      spray([x, y], 46 + n * 14, small * 1.5, { life: 0.7, size: 3 });
      bolt([x + (n % 2 ? 1 : -1) * w * 0.12, -20], [x, y], now, 380, 3 + n);
      bloom = { at: [x, y], born: now, power: 0.6 + n * 0.12 };
      shake(scene, 10 + n * 6, 420);
      play(
        digits[n],
        [
          { opacity: 1, transform: `scale(${1.15 + n * 0.12})`, color: '#fff' },
          { opacity: 1, transform: 'scale(1)', color: yellow },
        ],
        420,
        OUT,
      );
    };
    /** While he loads the bolt, the sky pours lightning into it, faster and faster. */
    const load: Step[] = [0, 330, 620, 860, 1050].map((ms, i) => [
      3350 + ms,
      (now) => {
        const from = ([[w * 0.55, -20], [w + 20, h * 0.2], [w * 0.95, -20], [w * 0.3, -20], [w + 20, h * 0.6]] as Point[])[i];
        bolt(from, middle(held), now, 300, 3 + i * 0.7);
        sound.play((s) => s.zap(i * 2));
        shake(scene, 4 + i * 3, 280);
      },
    ]);

    /** The story: a line or two on their own, at a quiet moment. What he says himself is yellow. */
    const tell = (lines: string[], ms: number, look: string, gap = 0) => {
      story.className = `storm__story ${look}`;
      story.replaceChildren(...lines.map((text) => Object.assign(document.createElement('span'), { textContent: text })));
      [...story.children].forEach((el, i) => {
        const long = ms - i * gap;
        el.animate([{ opacity: 0, transform: 'translateY(0.35em)', easing: OUT }, { opacity: 1, transform: 'none', offset: 260 / long }, { opacity: 1, transform: 'none', offset: 1 - 240 / long }, { opacity: 0, transform: 'none' }], { duration: long, delay: i * gap });
      });
    };
    const LOW = '0 36%'; // the clouds in front, out of the way of the book
    /** What happens in the book is felt outside it. */
    const inBook = (event: BookEvent, page: number) => {
      if (event === 'turn' || event === 'back') sound.play((s) => (s.page(event === 'turn'), s.lyre(page)));
      else if (event === 'up') sound.play((s) => (s.popup(3), page ? 0 : s.distant(0.5, -0.4)));
      else if (event === 'zap') {
        const { left, top, width, height } = book.live();
        // Where there is no text: at both ends of the word, and under it
        const spots = [[1.03, 0.2, -30], [1.05, 0.75, 14], [0.8, 1.02, 62], [0.45, 1.06, 95], [0.14, 1.02, 118], [-0.03, 0.3, 200]];
        const jump = (now: number) => {
          spots.sort(() => Math.random() - 0.5).slice(0, 3).forEach(([x, y, angle]) =>
            shocks.push({ x: left + width * x, y: top + height * y, turn: ((angle + (Math.random() - 0.5) * 24) * Math.PI) / 180, size: height * (0.5 + Math.random() * 0.35), born: now }),
          );
          spray([left + width * (0.2 + Math.random() * 0.6), top + height], 6, small * 0.3, { life: 0.4, size: 2, fall: 0.9 });
        };
        sound.play((s) => s.spark());
        jump(clock);
        plan([[170, jump]]);
      }
      else if (event === 'fuse') {
        sound.play((s) => s.fuse(page)); // here it is which of the four
        sound.buzz(12);
        shake(scene, 3 + page * 1.5, 200);
      } else if (event === 'open') {
        sound.play((s) => (s.cover(), s.lyre(page)));
        plan([[500, () => (dry = book.place())]]);
        spray([w / 2, h * 0.5], 70, small * 0.9, { life: 1.1, size: 3, fall: 0.5 });
      } else if (event === 'light') fade(dim, 0, 500);
      else if (event === 'shot') {
        flash(0.6, 520);
        sound.play((s) => (s.shutter(), s.strike(0.5)));
        shake(scene, 8, 400);
      } else if (event === 'out') {
        sound.play((s) => (s.lamps(), s.sink()));
        fade(dim, 0.25, 900);
      } else if (event === 'stamp') {
        sound.play((s) => s.stamp());
        sound.buzz(40);
        shake(scene, 9, 260);
      } else if (event === 'close') {
        read(false);
        dry = null;
        sound.play((s) => s.riffle());
        fade(dim, 0, 600);
      } else goDark();
    };
    /** The book falls shut, the light flickers and goes out, and in the dark he is hiding. */
    const goDark = () => {
      sound.play((s) => s.clap());
      sound.buzz(35);
      shake(scene, 10, 300);
      spray([w / 2, h * 0.5], 46, small * 0.8, { life: 0.8, size: 2.5, fall: 0.6 });
      plan([
        [180, () => (sound.play((s) => s.flicker()), play(spill, [0, 0.8, 0.8, 0.3, 0.3, 1].map((opacity, i) => ({ opacity, offset: [0, 0.1, 0.25, 0.36, 0.55, 1][i] })), 620, 'linear'))],
        [
          900,
          () => {
            book.root.remove();
            clouds.slice(1).forEach((el) => play(el, [{ translate: '0 0' }], 1));
            fade(dim, 0, 1);
            rain = 0.4;
            wind = 0.3;
            kept.at = 'search';
            seek();
          },
        ],
        [1050, () => spill.remove()],
      ]);
    };
    let reading = false;
    const read = (on: boolean) => {
      reading = on;
      storm.classList.toggle('is-reading', on); // only here there is a button to stop
    };
    /** Under the dark the section comes back into the middle: that is where the photo will lie. */
    const recentre = () => {
      const r = area.getBoundingClientRect();
      const middle = (r.top + r.height / 2) / h;
      if (middle < 0.3 || middle > 0.7) area.scrollIntoView({ block: 'center', behavior: 'instant' });
    };
    const cover = () => {
      covered = true;
      darkBar(true);
      storm.classList.add('is-covering'); // the page is out of sight
      play(dark, [{ opacity: 1 }], 1); // and stays so when the scene shakes
      recentre();
    };
    const book = makeBook(w > h, (list) => plan(list), inBook);
    clouds[1].before(book.root);
    // Everyone who comes later is made now, one at a time, while nothing moves yet. Halfway the show it would falter
    const flock: HTMLElement[] = [];
    /** A sheep: in the dark it has the same eyes. */
    const makeSheep = () => {
      const el = document.createElement('div');
      el.className = 'storm__sheep';
      el.innerHTML = sheepSvg;
      const fake = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      fake.classList.add('fake');
      fake.append(...[...zeus.querySelectorAll('.z-b1, .z-b2, .z-tl, .z-tr, .z-head > :is(.g, .a), .z-brows')].map((part) => part.cloneNode(true)));
      el.firstElementChild!.append(fake);
      zeus.after(el);
      flock.push(el);
    };
    let onlyEyes: HTMLElement | null = null; // for the silence: a copy of him of which only the eyes show
    const ready: Step[] = [
      [60, () => void makeBlaze()],
      [200, () => (warming = true)],
      [400, () => (warming = false)],
      // … and the rest of it, a little at a time: all at once, the page would stand still for a second
      ...WARM.flatMap((names, i): Step[] => {
        const parts = names.flatMap((name) => all(`.storm__${name}`));
        return [
          [430 + i * 330, () => parts.forEach((el) => el.classList.add('is-warming'))],
          [430 + i * 330 + 270, () => parts.forEach((el) => el.classList.remove('is-warming'))],
        ];
      }),
      [1950, makeSheep],
      [2250, makeSheep],
      ...[1700, 2400].map((ms): Step => [ms, () => sound.soak()]),
      [2550, () => sound.prepare()],
      [
        2850,
        () => {
          onlyEyes = zeus.cloneNode(true) as HTMLElement;
          onlyEyes.classList.add('is-hidden');
          onlyEyes.style.opacity = '0';
          zeus.after(onlyEyes);
        },
      ],
    ];
    const before: Step[] = [
      // 1. Something is wrong
      [600, () => fade(dark, 0.45, 2800)],
      [1500, () => farAway(15, 0.3)],
      [2700, () => farAway(85, 0.45)],
      [2800, () => shake(area, 3, 700)],
      // 2. The storm comes up
      [3000, () => ((rain = 0.25), (wind = 0.15), sound.on())],
      // Thunder after every light, and each time sooner: it is coming this way
      [3550, () => sound.play((s) => s.distant(0.5, 0.6))],
      [4600, () => sound.play((s) => s.distant(0.75, 0.2))],
      [5250, () => sound.play((s) => s.distant(1, -0.5))],
      [
        3500,
        () => {
          const title = area.querySelector('.showreel__title');
          title?.animate([0, -3, 2, -5, 3, -7, 4, -8, 0].map((d) => ({ transform: `skewX(${d}deg)` })), { duration: 3600, easing: 'ease-in-out' });
          const r = area.getBoundingClientRect();
          lying.forEach((item, i) => {
            const dx = r.width / 2 - item.offsetLeft;
            const dy = r.height * 0.1 - item.offsetTop;
            item.animate(
              [
                { transform: 'translate(-50%, -50%) rotate(var(--tilt))', opacity: 1 },
                { transform: `translate(calc(-50% - ${Math.sign(dx) * 30}px), calc(-50% + 14px)) rotate(${i % 2 ? 14 : -14}deg)`, opacity: 1, offset: 0.25 },
                { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${i % 2 ? 540 : -540}deg) scale(0.05)`, opacity: 1 },
              ],
              { duration: 1300, delay: i * Math.min(230, 1900 / lying.length), easing: 'cubic-bezier(0.6, 0, 0.9, 0.7)', fill: 'forwards' },
            );
          });
        },
      ],
      [4000, () => ((rain = 0.5), (wind = 0.3), farAway(60, 0.5))],
      [4600, () => clouds.forEach((el, i) => play(el, [{ translate: i ? LOW : '0 0' }], 2700 + i * 250, SOFT))],
      [4900, () => (fade(sky, 1, 1700), farAway(25, 0.6), (rain = 0.7), (wind = 0.45))],
      [6650, cover],
      // Time for a story. It goes on raining, softer
      [6400, () => ((rain = 0.5), (wind = 0.25), book.rise(), sound.play((s) => s.rise()))],
      [8000, () => (dry ??= book.place())],
      [6700, () => read(true)], // and from here on it is up to you
    ];
    /** After turning the phone: dark, a moment to get ready, and on with it. */
    const again: Step[] = [
      [0, () => (cover(), (rain = 0.4), (wind = 0.3))],
      [2650, () => sound.on()],
      [
        2950,
        () => {
          if (kept.at === 'throw') clouds.forEach((el) => fade(el, 0, 1)); // he comes out of the dark
          else fade(sky, 1, 500);
          clouds.forEach((el, i) => play(el, [{ translate: i && kept.at === 'book' ? LOW : '0 0' }], 600, SOFT));
          if (kept.at === 'book') {
            book.rise();
            sound.play((s) => s.rise());
            plan([[300, () => read(true)], [1600, () => (dry ??= book.place())]]);
            return;
          }
          book.root.remove();
          spill.remove();
          if (kept.at === 'won') beaten();
          else seek();
        },
      ],
    ];
    const back = w > h ? -3 : -13; // a phone has less room beside him
    let wonIn = kept.wonIn; // seconds: how long it took to beat him, if someone really did it
    let balloon = [0, 0]; // half its width, and its height
    const hang = ([x, y]: Point) => {
      const [half, tall] = balloon;
      const left = Math.max(half + 12, Math.min(w - half - 12, x));
      Object.assign(bubble.style, { left: `${left}px`, top: `${Math.max(tall + 24, y)}px` });
      bubble.style.setProperty('--point', `${Math.max(-half + 22, Math.min(half - 22, x - left))}px`);
    };
    /** Someone says something: a balloon with its point at a place on the screen. */
    const talk = (text: string, at: Point, ms: number) => {
      bubble.textContent = text;
      balloon = [bubble.offsetWidth / 2, bubble.offsetHeight];
      hang(at);
      bubble.getAnimations().forEach((a) => a.cancel());
      sound.play((s) => s.pop());
      const pop = 180 / ms;
      bubble.animate([{ scale: 0, rotate: '-8deg', easing: BACK }, { scale: 1, rotate: '-3deg', offset: pop }, { scale: 1, rotate: '-3deg', offset: 1 - pop * 0.6 }, { scale: 0, rotate: '-3deg' }], { duration: ms });
    };
    const silence = () => {
      if (!bubble.getAnimations().length) return;
      bubble.getAnimations().forEach((a) => a.cancel());
      bubble.animate([{ scale: 1, rotate: '-3deg' }, { scale: 0, rotate: '-3deg' }], { duration: 110, easing: 'ease-in' });
    };
    /** … and when it is him, you see it. */
    const says = (text: string, at: Point, ms: number) => (talk(text, at, ms), chat(text, ms));
    const HOLD = 500; // the silence before he strikes
    const anger = ([
      // 4. Silence. In the dark, two eyes
      [
        0,
        () => {
          rain = 0;
          [sky, ...clouds].forEach((el) => fade(el, 0, 350));
          digits.forEach((el) => fade(el, 0, 350));
          play(zeus, [{ opacity: 0 }], 1);
        },
      ],
      // While all is black, the browser draws what comes next: too faint to see, but ready. So nothing falters when he appears
      [
        420,
        () => {
          zeus.classList.remove('is-dark');
          play(eyes, [{ opacity: 1 }], 1);
          play(zeus, [{ opacity: 0.002, translate: '0 0', scale: 1 }], 1);
          [sky, rays, ...clouds].forEach((el) => play(el, [{ opacity: 0.002 }], 1));
          play(camera, [{ transform: 'scale(1)' }, { transform: 'scale(1)', offset: 0.414, easing: 'ease-in-out' }, { transform: 'scale(1.1)' }], 5930, 'linear'); // up to the throw
        },
      ],
      [
        800,
        () => {
          const parts = [...onlyEyes!.querySelectorAll('.y')];
          play(onlyEyes!, [{ opacity: 1, translate: '0 14%', scale: 1 }, { opacity: 1, translate: '0 14%', scale: 1, offset: 0.63, easing: SOFT }, { opacity: 1, translate: '0 0', scale: 1 }], 2400, 'linear');
          play(onlyEyes!.querySelector('.z-eyes')!, [{ opacity: 1 }], 1);
          parts.forEach((el) => play(el, [{ transform: 'scale(1, 0)' }, { transform: 'scale(1, 0.35)' }], 700, OUT));
          plan([[800, () => parts.forEach((el) => play(el, [{ transform: 'scale(1, 0)' }, { transform: 'scale(1.12, 1.25)' }, { transform: 'scale(1)' }], 460))]]);
        },
      ],
      // Turned down, him?
      [1050, () => tell(['Afgewezen?', 'Ik?!'], 1750, 'is-his', 800)],
      ...[500, 1350].map((ms): Step => [ms, () => (sound.play((s) => s.heart()), sound.buzz([30, 120, 30]))]),
      [1800, () => shake(scene, 5, 800)],
      [
        2350,
        (now) => {
          bolt([w * 0.1, -20], [w * 0.2, h * 0.85], now, 520, 8);
          bolt([w * 0.92, -20], [w * 0.8, h * 0.85], now, 520, 8);
          onlyEyes?.remove();
          play(zeus, [{ opacity: 1, translate: '0 0', scale: 1 }], 1);
          [sky, ...clouds].forEach((el) => fade(el, 1, 60));
          play(rays, [{ opacity: 0 }, { opacity: 1 }], 500);
          flash(0.85, 480);
          sound.play((s) => s.strike(0.8));
          shake(scene, 22, 560);
          nod(-2, 300, OUT, 9);
          brows(-4, 5);
          rain = 0.5;
        },
      ],
      // The sky hands him the bolt, and he loads it until everything trembles
      [
        2800,
        () => {
          turn(arm, 0, 460, BACK);
          turn(fore, 0, 540, BACK);
          nod(-4, 420);
          speak(1, 1.1, 260);
        },
      ],
      [
        3250,
        (now) => {
          charge = now;
          sound.play((s) => s.swell(2.2));
          play(held, [{ opacity: 1, transform: 'rotate(-160deg) scale(0.1)' }, { opacity: 1, transform: 'rotate(34deg) scale(1.2)' }, { opacity: 1, transform: 'rotate(22deg)' }], 420);
        },
      ],
      ...load,
      // Winds up: slowly, his whole body with it …
      [4400, () => (tell(['Hier is mijn', 'portfolio!'], 1420, 'is-his is-high'), shake(story, 7, 1200))],
      [
        4550,
        () => {
          turn(arm, -12, 900, SOFT);
          turn(fore, 38, 900, SOFT); // the fist far behind him, clear of his head
          turn(held, -8, 900, SOFT);
          nod(9, 900, SOFT, 6);
          brows(-9, 9, 500);
          speak(0.9, 0.3, 400);
          play(zeus, [{ transform: 'none' }, { transform: `translate(${back}%, 3%) scale(0.93) rotate(6deg)` }], 900, SOFT);
        },
      ],
      // … holds it, and for a moment there is nothing at all: no rain, no sound …
      [5450, () => ((rain = 0), shake(zeus.firstElementChild!, 7, 380))],
      // … and there it goes: arm over his head and across, he leans after it
      [
        5820,
        (now) => {
          swing = now;
          charge = 0;
          sound.play((s) => s.whoosh(1, 0.34));
          fade(halo, 0, 200);
          play(arm, [{ transform: 'rotate(-12deg)' }, { transform: 'rotate(-20deg)', offset: 0.25 }, { transform: 'rotate(12deg)' }], 340, 'cubic-bezier(0.5, 0, 0.6, 1)');
          play(
            fore,
            [
              { transform: 'rotate(38deg)' },
              { transform: 'rotate(50deg)', offset: 0.25 },
              { transform: 'rotate(-20deg) scale(1.2)', offset: 0.65 },
              { transform: 'rotate(-84deg) scale(1.25)' }, // the fist comes at you
            ],
            340,
            'cubic-bezier(0.5, 0, 0.6, 1)',
          );
          nod(-10, 280, 'ease-in', 14);
          speak(1.25, 1.8, 160);
          play(
            zeus,
            [
              { transform: `translate(${back}%, 3%) scale(0.93) rotate(6deg)` },
              { transform: 'translate(-2%, 3%) scale(1.16) rotate(-7deg)', offset: 0.45 },
              { transform: 'translate(-1%, 2%) scale(1.1) rotate(-5deg)' },
            ],
            1100,
            OUT,
          );
        },
      ],
      // It leaves his hand and turns over in slow motion, with the light going out around it. Then it comes at you: whirling, glowing, blinding
      [
        6040,
        () => {
          const [x, y] = middle(held);
          play(held, [{ opacity: 0 }], 1);
          flying = true;
          fade(dim, 1, 350);
          play(
            thrown,
            [
              { opacity: 1, transform: inFlight(x, y, 45, 1.05), easing: 'cubic-bezier(0.2, 0.6, 0.5, 1)' },
              { opacity: 1, transform: inFlight(w * 0.57, h * 0.33, 200, 1.15), offset: 0.28, easing: 'linear' },
              { opacity: 1, transform: inFlight(w * 0.53, h * 0.36, 285, 1.3), offset: 0.77, easing: 'cubic-bezier(0.6, 0, 0.9, 0.5)' },
              { opacity: 1, transform: inFlight(...hitAt, 285 + 620, 3.4) },
            ],
            1085,
            'linear',
          );
        },
      ],
      [6890, (now) => ((rush = now), shake(scene, 6, 230), sound.play((s) => s.whoosh(1.3, 0.26)))],
      [
        7125,
        (now) => {
          flying = false;
          rush = 0;
          sound.play((s) => (s.strike(1), s.glass(8)));
          sound.buzz(90);
          play(thrown, [{ opacity: 0 }], 1);
          // The whole sky discharges through it into the glass
          bloom = { at: hitAt, born: now, power: 1.6 };
          beam = { born: now, gone: 0, drawn: -Infinity, strands: [] };
          veins = { tree: growVeins(hitAt, span * 0.62), born: now + 40, gone: 0 };
          glass = crackGlass(hitAt, w, h);
          glass.born.push(now + 90);
          spray(hitAt, 90, span * 0.95, { life: 0.75, size: 3 });
          shake(scene, 38, 380);
          shake(canvas, 10, 380);
          void keepPicture();
        },
      ],
      // Will it hold? No
      ...[7340, 7530].map(
        (ms, i): Step => [
          ms,
          (now) => {
            glass?.born.push(now);
            sound.play((s) => (s.glass(9 + i * 4), s.zap()));
            shake(scene, 14 + i * 9, 190);
            shake(canvas, 6 + i * 4, 190);
            const ends = glass?.lines.filter((l) => l.stage === i + 1) ?? [];
            for (let n = 0; n < 6; n++) spray(ends[Math.floor(Math.random() * ends.length)].from, 5, small * 0.7, { life: 0.4 });
          },
        ],
      ),
      // 1010
      [
        7725,
        (now) => {
          // The screen flies apart, and behind it, on yellow, it is there
          shatter(now);
          crackle(900);
          sound.play((s) => s.shatter());
          sound.buzz([60, 40, 160]);
          play(pop, [{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], 900, 'ease-in-out');
          play(camera, [{ transform: 'none' }], 1);
          shines.forEach((el) => play(el, [{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], 900, 'ease-in-out'));
          plan([[1000, glint]]);
          digits.forEach((el) => play(el, [{ opacity: 1, transform: 'none', color: night }, { opacity: 1, transform: 'none', color: night, offset: 0.35 }, { opacity: 1, transform: 'none', color: yellow }], 900, 'ease-in-out'));
          if (beam) beam.gone = now;
          if (veins) veins.gone = now;
          fade(dim, 0, 200);
          spray(hitAt, 120, span * 1.1, { life: 0.9, size: 3.4 });
          bloom = { at: hitAt, born: now, power: 1.5 };
          play(number, [{ scale: 2.6 }, { scale: 1 }], 320, 'cubic-bezier(0.2, 0.9, 0.2, 1.15)');
          play(zeus, [{ transform: 'none' }], 600, BACK);
          nod(0, 460, OUT, 9);
          shake(scene, 38, 650);
          bolt([w * 0.25, -20], [w * 0.1, h], now, 420, 6);
          bolt([w * 0.75, -20], [w * 0.92, h], now, 420, 6);
          splinter(w / 2, h * 0.42);
          rain = 0.4;
        },
      ],
      // Fist in the air, he shakes with laughter
      [
        8235,
        () => {
          turn(arm, -14, 420, BACK);
          turn(fore, 12, 480, BACK);
          brows(8, -2);
          const laugh = { duration: 250, iterations: 5, easing: 'ease-in-out' };
          head.forEach((el) => el.animate([{ transform: 'none' }, { transform: 'translateY(-13px) rotate(-1.5deg)' }, { transform: 'none' }], laugh));
          mouth.animate([{ transform: 'scale(1.1, 0.9)' }, { transform: 'scale(1.2, 1.7)' }, { transform: 'scale(1.1, 0.9)' }], laugh);
        },
      ],
      [
        8585,
        (now) => {
          const [x, y] = middle(fore);
          bolt([x + w * 0.04, -20], [x, y], now, 460, 6);
          spray([x, y], 40, small, { life: 0.5, size: 3 });
          shake(number, 20, 420);
          crackle();
          sound.play((s) => s.strike(0.6));
          // … and has a new one in his hand: he is not done
          play(held, [{ opacity: 1, transform: 'rotate(-160deg) scale(0.1)' }, { opacity: 1, transform: 'rotate(34deg) scale(1.2)' }, { opacity: 1, transform: 'rotate(22deg)' }], 420);
        },
      ],
      [9150, () => (rain = 0.3)],
    ] as Step[]).map(([ms, step]): Step => [ms < 1800 ? ms : ms + HOLD, step]);
    const near = w > h ? -36 : -41; // the hand beside his face; on a phone closer, or it is not in the picture
    const selfie = ([
      // 6. Beaten: he hangs there, and a last spark jumps out of his hair
      [150, () => nod(5, 700, SOFT, 3)],
      [350, () => says('Oké. Afgewezen.', [middle(eyes)[0], middle(eyes)[1] - zeus.offsetHeight * 0.24], 1700)],
      ...[500, 1050, 1500].map((ms, i): Step => [ms, () => spray([middle(eyes)[0] + [-0.12, 0.14, 0.02][i] * zeus.offsetHeight, middle(eyes)[1] - zeus.offsetHeight * 0.14], 9, small * 0.5, { angle: -Math.PI / 2, wide: 1.6, life: 0.6 })]),
      // Hold on. Is that a camera?
      [
        2150,
        () => {
          rain = 0;
          shut(0, 130);
          lids.forEach((el) => play(el, [{ transform: 'scale(1.12, 1.3)' }, { transform: 'scale(1)' }], 300));
          speak(0.45, 0.5, 160);
          brows(24, -9, 200);
          nod(-6, 360, BACK);
          says('Wacht', [middle(eyes)[0], middle(eyes)[1] - zeus.offsetHeight * 0.24], 700);
        },
      ],
      [
        2830,
        () => {
          says('Sta ik er goed op?', [middle(eyes)[0], middle(eyes)[1] - zeus.offsetHeight * 0.24], 1300);
          nod(5, 420, BACK);
          brows(14, -4, 260);
        },
      ],
      // He grabs it; for a photo of him he has a moment
      [
        2850,
        () => {
          fade(left, 0, 80);
          sound.play((s) => s.whoosh(0.8, 0.22));
          play(reach, [{ opacity: 1, transform: 'rotate(-20deg) scale(0.4)' }, { opacity: 1, transform: 'none' }], 260, OUT);
          shake(scene, 30, 480);
          play(camera, [{ transform: 'none' }, { transform: 'translateY(-3%) scale(1.3) rotate(-7deg)' }], 420, BACK);
          clouds.slice(1).forEach((el) => play(el, [{ translate: '0 0' }, { translate: '0 26%' }], 500, OUT));
          // … and the other hand comes up beside his face
          turn(arm, 0, 420, BACK);
          turn(fore, near, 470, BACK);
          const [x, y] = middle(eyes);
          Object.assign(focus.style, { left: `${x}px`, top: `${y + h * 0.04}px` });
          play(focus, [{ opacity: 0, scale: 1.7 }, { opacity: 1, scale: 1.15 }, { opacity: 1, scale: 1.25 }, { opacity: 1, scale: 1 }], 620, 'ease-in-out');
        },
      ],
      // His fist opens: two fingers, always together. One on its own is another sign
      [
        3270,
        () => {
          fade(peace, 1, 160);
          play(fore, [{ transform: `rotate(${near}deg)` }, { transform: `rotate(${near - 9}deg)` }, { transform: `rotate(${near + 3}deg)` }, { transform: `rotate(${near}deg)` }], 520, 'ease-in-out');
          fingers.forEach((parts, i) =>
            parts.forEach((el) => el.animate([{ transform: 'scale(0.9, 0)' }, { transform: 'scale(0.94, 1.12)', offset: 0.55 }, { transform: 'scale(1.02, 0.96)', offset: 0.78 }, { transform: 'none' }], { duration: 380 - i * 40, easing: 'ease-out', fill: 'forwards' })),
          );
          sound.play((s) => s.whoosh(0.3, 0.1));
        },
      ],
      [
        3600,
        () => {
          fade(mouth, 0, 60);
          fade(grin, 1, 60);
          brows(10, -3);
          nod(6, 320, BACK);
        },
      ],
      [3780, () => prepare()],
      [3860, () => (focus.classList.add('is-sharp'), sound.play((s) => s.beep()))],
      [
        4020,
        () => {
          play(winkLid, [{ transform: 'scaleY(1)' }], 110);
          plan([[80, () => fade(winkLine, 1, 50)]]);
          play(browR, [{ transform: 'translateY(4px) rotate(4deg)' }], 140);
        },
      ],
      [4620, () => click()],
      [5520, () => wait()],
    ] as Step[]).map(([ms, step]): Step => [ms < 2850 ? ms : ms + 1400, step]);

    /** He stands there as the fight left him, for whoever turned the phone just after it. */
    const beaten = () => {
      [onlyEyes, ...flock].forEach((el) => el?.remove());
      zeus.classList.remove('is-dark');
      play(zeus, [{ opacity: 0, translate: '0 0', scale: 1 }, { opacity: 1, translate: '0 0', scale: 1 }], 500);
      [eyes, pupils, ...shines].forEach((el) => fade(el, 1, 1));
      digits.forEach((el) => play(el, [{ opacity: 0, transform: 'none', color: yellow }, { opacity: 1, transform: 'none', color: yellow }], 500));
      clouds[1].style.zIndex = clouds[2].style.zIndex = '2';
      fade(rays, 1, 500);
      turn(arm, 92, 1);
      turn(fore, 70, 1);
      shut(0.56, 1);
      brows(12, -15, 1);
      speak(0.6, 0.35, 1);
      plan([[700, () => plan(selfie)]]);
    };

    // ---------------------------------------------------------------- the game: find Zeus
    // It is pitch dark and you are the lightning: a ball of it follows the pointer and lights what is near. First he hides,
    // then he runs, and after his throw he comes up big: the fight.
    let covered = false; // the storm hides the page
    let mouse: Point | null = null;
    let strike = (_at: Point) => {};
    let point = (_at: Point, _jump: boolean) => {};

    /** The circles the clouds are drawn with: how high a cloud comes at a place is then a sum instead of a search. */
    const puffs = [...cloudSvg.match(/class="top" d="([^"]*)"/)![1].matchAll(/M(-?[\d.]+) (-?[\d.]+)a([\d.]+)/g)].map(([, x, y, r]) => [Number(x) + Number(r), Number(y), Number(r)]);

    const seek = () => {
      const wide = w > h;
      const tall = zeus.offsetHeight;
      const centre: Point = [zeus.offsetLeft + zeus.offsetWidth / 2, zeus.offsetTop + tall / 2];
      const near = clouds.slice(1).map((el) => el.querySelector('svg')!);
      const look = [zeus, ...flock].map((el) => el.querySelector<SVGElement>('.z-pupils, .z-look')!);
      const big = wide ? 0.4 : 0.5; // his size while he hides

      /** Someone behind the clouds: Zeus or a sheep. */
      interface Hider {
        el: HTMLElement;
        x: number;
        y: number; // the edge of the cloud there, following it softly
        up: number; // 0 = down behind the cloud, 1 = looking over it
        wants: number;
        size: number;
        lean: number;
        /** Hit: he flies off and falls behind the clouds. */
        fly: { x: number; y: number; vx: number; vy: number; turn: number; spin: number } | null;
      }
      const hider = (el: HTMLElement): Hider => ({ el, x: w / 2, y: h, up: 0, wants: 0, size: big, lean: 0, fly: null });
      const him = hider(zeus);
      const sheep = flock.map(hider);
      const everyone = [him, ...sheep];

      const FIGHT = 2;
      let round = 0; // 0 = he hides, 1 = he runs, 2 = the fight
      let began = 0; // this round
      let open = false; // he can be hit now
      let played = false; // someone is really playing
      let own = 0; // how often someone really hit the big one
      let startedAt = 0;
      let playedFor = kept.playedFor; // searching and fighting; the throw in between does not count
      // The fight has three parts with one thing to do in each, and a rest in between
      const LIFE = 40;
      const LEFT = [20, 11, 0]; // what he has left at the end of each part (the marks on his bar: photo-1010.css)
      const RALLY = 6; // the last part: this many times back, and the last one is for him
      let part = 1;
      let misses = 0; // in the rally
      let slowed: Animation[] = [];
      let split: { next: number } | null = null; // the second part: he sits between two sheep that look like him, a little
      let dived = -Infinity;
      let high = 0.075; // how far his face comes above the clouds
      let streak = 0; // hits in a row
      let lastThick = -Infinity;
      let speaker: { who: Hider; at: Point; above: number; until: number } | null = null; // the balloon goes along with him
      const quote = (who: Hider, text: string, above: number, ms: number) => {
        const [x, y] = face(who);
        speaker = { who, at: [x, y - above], above, until: clock + ms };
        (who === him ? says : talk)(text, speaker.at, ms);
      };
      let life = LIFE;
      let lastHit = 0;
      let lastTouch = 0;
      let stunned = -Infinity;
      let spot = w / 2; // where he goes
      let sway = 0;
      let hits = 0;
      let grown = big;
      let dying = 0;
      let volley: { from: Point; to: Point; at: Point; r: number; born: number; flight: number; rally: number; back: number; arcs: Point[][]; drawn: number } | null = null;
      let way = 1; // which way he runs
      /** Between the game (0) and how he stands there in the show (1): whole, in the middle. He moves from one to the other. */
      let pose = { from: 0, to: 0, born: 0, ms: 1 };
      const stage = () => {
        const t = Math.max(0, Math.min(1, (clock - pose.born) / pose.ms));
        return pose.from + (pose.to - pose.from) * t * t * (3 - 2 * t);
      };
      let lightOn = true; // your ball of lightning; without it you cannot strike
      let light = 0;
      let gloom = 0.988; // how dark it is, 0 … 1
      let wantsGloom = 0.988;
      let lit: Point[] = []; // the digits that are on: they give light too
      let burstAt = 0; // a strike lights up everything for a moment
      let orbs: { from: Point; n: number; born: number }[] = [];
      let ball: Point = mouse ?? [w / 2, h * 0.6]; // where your pointer already is
      let aimAt: Point | null = mouse;
      let arcs: { path: Point[]; hot: boolean }[] = [];
      let arcsDrawn = 0;
      let shift = [0, 0]; // the clouds give way a little to the pointer

      const ease = (from: number, to: number, speed: number, dt: number) => from + (to - from) * (1 - Math.exp(-speed * dt));
      /** Where his face is on the screen. */
      const face = (who: Hider): Point => (who.fly ? [who.fly.x, who.fly.y] : [who.x, who.y - high * tall * who.size + (1 - who.up) * 0.5 * tall * who.size]);
      const hush = () => goal.animate([{ opacity: 0 }], { duration: 220, fill: 'forwards' });
      const say = (text: string) => {
        goal.getAnimations().forEach((a) => a.cancel());
        goal.textContent = text;
        goal.animate([{ opacity: 0, transform: 'translateY(0.5em)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: OUT });
      };
      const later = (ms: number, step: Step[1]) => plan([[ms, step]]);

      const shuffle = () => {
        const places = (wide ? [0.2, 0.5, 0.8] : [0.18, 0.5, 0.82]).sort(() => Math.random() - 0.5);
        everyone.forEach((who, i) => (who.x = places[i] * w));
      };
      const begin = (n: number) => {
        round = n;
        began = clock;
        open = true;
        him.fly = null;
        him.up = 0;
        him.wants = 1;
        him.size = big;
        fade(pupils, 1, n === FIGHT ? 350 : 1);
        wantsGloom = [0.988, 0.982, 0.74][n];
        if (n !== 1) startedAt = clock;
        if (n === 0) him.x = w * (ball[0] < w / 2 ? 0.8 : 0.2); // not right under your light: you have to find him
        if (n === 1) him.x = w * 0.12;
        if (n === FIGHT) {
          // He comes down out of the show, into the fight, while his life fills up
          him.x = spot = w * 0.5;
          him.up = 1;
          him.size = grown = wide ? 0.7 : 0.84;
          pose = { from: 1, to: 0, born: clock, ms: 1000 };
          open = false;
          later(1000, () => {
            open = true;
            lastTouch = clock;
            say('Versla Zeus');
            shake(scene, 12, 500);
            sound.play((s) => s.rumble(0.8));
          });
          brows(-10, 10, 400);
          speak(0.9, 0.3, 300);
          lastTouch = clock;
          boss.classList.add('is-on');
          boss.style.setProperty('--life', '1');
          [...boss.firstElementChild!.children].forEach((el) => el.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 950, easing: 'ease-in-out' }));
        }
        if (n < FIGHT) say(['Zoek Zeus', 'Hij rent weg'][n]);
      };

      /** Lightning from the sky to a place on the screen. */
      const blast = (at: Point, hard: number, thick = 1) => {
        bolt([at[0] + (Math.random() - 0.5) * w * 0.3, -20], at, clock, 260 + hard * 160, (2.5 + hard * 5) * thick);
        if (hard > 0.5) crackle();
        if (hard > 0.5 || thick > 2) bolt([at[0] + (Math.random() - 0.5) * w * 0.7, -20], at, clock, 240, 3);
        spray(at, 14 + hard * 46, small * (0.7 + hard * 0.9), { angle: -Math.PI / 2, wide: 4.6 });
      };
      const knock = (who: Hider) => {
        const [x, y] = face(who);
        who.fly = { x, y, vx: (x < w / 2 ? 1 : -1) * w * (0.08 + Math.random() * 0.08), vy: -h * 1.05, turn: 0, spin: (Math.random() < 0.5 ? -1 : 1) * 620 };
      };
      /** He is all light, and it runs off him; his hair stands on end. */
      const shock = (power: number, hold = 50) => {
        hitLight = { born: clock, power, hold };
        raised.forEach((a) => a.cancel());
        raised = HAIR.map(([name, up]) =>
          find(name).animate([0, 1, 0.75, 0.95, 0.5, -0.12, 0].map((n, i) => ({ transform: up(n * power), offset: [0, 0.07, 0.2, 0.34, 0.55, 0.8, 1][i] })), { duration: 850, easing: 'ease-in-out', composite: 'add' }),
        );
      };
      const calmDown = () => {
        speak(0.8, 0.2, 1);
        brows(0, 0, 1);
      };
      /** In the dark he comes to get it, for the throw and then the fight. */
      const comes = () => {
        kept.at = 'throw';
        calmDown();
        pause();
        zeus.classList.add('is-dark');
        fade(pupils, 0, 1);
        fade(eyes, 0, 1);
        plan(anger);
        plan([[9500 + HOLD, fight]]);
      };
      const caught = () => {
        const n = round;
        const at = face(him);
        open = false;
        hush();
        burstAt = clock;
        blast(at, 1);
        sound.play((s) => (s.strike(0.7), s.charge(0.5)));
        sound.buzz(40);
        shake(scene, 20 + n * 5, 380);
        shock(1);
        brows(30, -12, 80);
        speak(1.15, 1.7, 80);
        later(130, () => {
          knock(him);
          // Two digits at a time: that is how many flashes you take from him
          orbs = [0, 1].map((i) => ({ from: at, n: n * 2 + i, born: clock + i * 110 }));
        });
        if (!n)
          later(1700, () => {
            calmDown();
            begin(1);
          });
        else {
          kept.playedFor = playedFor = clock - startedAt;
          // 1010, for a moment it is all yours. Then everything goes out, and he comes to get it
          later(1900, () => {
            wantsGloom = 1;
            lightOn = false;
            rain = 0;
            [sky, ...clouds, ...digits].forEach((el) => fade(el, 0, 420));
          });
          later(2350, comes);
        }
      };

      /** Five in a row and everything counts double, ten and it counts three times. One miss and it is over. */
      const times = () => (streak < 5 ? 1 : streak < 10 ? 2 : 3);
      const tally = (hit: boolean) => {
        const before = times();
        streak = hit ? streak + 1 : 0;
        const after = times();
        if (after > 1) combo.textContent = `Combo ×${after}`;
        if (hit && after > 1) combo.animate([{ scale: after > before ? 1.5 : 1.2, opacity: 1 }, { scale: 1, opacity: 1 }], { duration: after > before ? 320 : 140, easing: OUT, fill: 'forwards' });
        if (after > before) spray([w / 2, h * 0.9], 30, small, { angle: -Math.PI / 2, wide: 2.4 });
        if (!hit && before > 1) combo.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(1.2em) rotate(8deg)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' });
      };
      const endCombo = () => {
        streak = 0;
        combo.animate([{ opacity: 0 }], { duration: 200, fill: 'forwards' });
      };
      const rise = () => {
        shuffle();
        spot = him.x;
        everyone.forEach((who) => ((who.fly = null), (who.up = 0), (who.wants = 1)));
      };
      /** Everyone down behind the clouds, and up again in another order. */
      const swap = (ms = 420) => {
        if (!split) return;
        dived = clock;
        split.next = clock + ms + 2300;
        everyone.forEach((who) => (who.wants = 0));
        later(ms, () => {
          if (split) rise();
        });
      };
      /** The rest between two parts: he is gone, it is dark, and you only hear your own heart. */
      const rest = (ms: number, next: () => void) => {
        open = false;
        him.wants = 0;
        hush();
        rain = 0;
        wantsGloom = 0.97;
        [450, 1150].filter((at) => at < ms - 200).forEach((at) => later(at, () => (sound.play((s) => s.heart()), sound.buzz([25, 130, 25]))));
        later(ms, () => {
          open = true;
          rain = 0.3;
          next();
        });
      };
      /** Part two: he hides between the sheep, who wear his wreath and a false beard. */
      const divide = () => {
        part = 2;
        endCombo();
        spray(face(him), 90, small * 1.6, { life: 0.7, size: 3 });
        rest(1750, () => {
          high = 0.13;
          grown = wide ? 0.44 : 0.4;
          everyone.forEach((who) => (who.size = grown));
          flock.forEach((el) => el.classList.add('is-disguised'));
          wantsGloom = 0.95;
          split = { next: clock + 2800 };
          dived = clock;
          rise();
          sound.play((s) => s.whoosh(0.6, 0.3));
          say('Welke is echt?');
        });
      };
      /** Part three: he comes up big, and it is between you and him. */
      const unite = () => {
        part = 3;
        split = null;
        sheep.forEach((s) => s.up > 0.4 && knock(s));
        sheep.forEach((s) => (s.wants = 0));
        rest(1750, () => {
          high = 0.075;
          grown = wide ? 0.8 : 0.94;
          him.size = grown;
          him.x = spot = w / 2;
          him.fly = null;
          him.up = 0;
          him.wants = 1;
          wantsGloom = 0.6;
          shake(scene, 14, 500);
          sound.play((s) => s.strike(0.5));
          later(900, () => serve(0));
        });
      };
      const drain = (left: number, hard: boolean) => {
        life = left;
        boss.style.setProperty('--life', String(life / LIFE));
        boss.animate([-1, 0.8, -0.5, 0.3, 0].map((n) => ({ transform: `translateX(${n * (hard ? 14 : 6)}px)` })), { duration: hard ? 360 : 200 });
      };
      /** The big one is hit: by a click, or hard, by his own ball. */
      const wound = (damage: number, hard = false) => {
        const [x, y] = face(him);
        // The thick ones at most three times a second, however fast someone clicks
        const thick = clock - lastThick > 350 ? [1, 1, 1.9, 3][times()] : 1;
        if (clock - lastThick > 350) {
          lastThick = clock;
          if (!hard) shock(0.55, 20);
        }
        const side = hits % 2 ? 1 : -1;
        hits++;
        if (hits === 1) quote(him, 'Ik flits al drieduizend jaar!', 0.24 * tall * him.size, 1900);
        lastHit = clock;
        drain(Math.max(LEFT[part - 1], life - damage), hard);
        sound.play((s) => (hard ? s.strike(1) : s.zap(Math.min(12, streak))));
        sound.buzz(hard ? [80, 40, 140] : 14);
        const spent = 1 - life / LIFE; // the weaker he gets, the harder it looks
        const at: Point = [x + (Math.random() - 0.5) * 0.22 * tall * him.size, y + (Math.random() - 0.5) * 0.08 * tall * him.size];
        blast(at, hard ? 1 : 0.3 + spent * 0.35, thick);
        splinter(...at, hard ? 34 : 5 + damage * 3, '#fff', hard ? 0.6 : 0.35); // tufts of hair
        shake(scene, hard ? 30 : 6 + spent * 8 + damage * 3, hard ? 480 : 200);
        // Knocked back, and he comes up again
        him.size = grown * (hard ? 0.82 : 0.94);
        him.up = hard ? 0.62 : 0.88;
        him.x += side * w * (hard ? 0.06 : 0.018);
        nod(side * (hard ? 16 : 8), 120, BACK, 8);
        brows(hard ? 30 : 12, -8, 60);
        speak(1.1, hard ? 1.7 : 1.2, 70);
        const now = clock;
        later(hard ? 480 : 230, () => {
          if (dying || lastHit !== now) return;
          brows(-10 - spent * 8, 10 + spent * 5, 160);
          if (!volley) speak(0.9, 0.3, 160);
        });
        if (hard) {
          shock(1);
          burstAt = clock;
          bloom = { at: [x, y], born: clock, power: 0.8 };
        }
        if (!life) return fall();
        if (life === LEFT[part - 1]) return part === 1 ? divide() : unite();
        if (part === 2) return swap();
        if (clock - dived < 900) return;
        wantsGloom = 0.74 - spent * 0.3;
        grown = (wide ? 0.7 : 0.84) * (1 + spent * 0.22);
        if (hits < 4) return;
        // He does not stay where he is any more, and later he dives and comes up somewhere else
        const elsewhere = () => w * (wide ? 0.24 + Math.random() * 0.52 : 0.32 + Math.random() * 0.36);
        if (hits > 6 && hits % 4 === 0) {
          dived = clock;
          him.wants = 0;
          later(430, () => {
            if (part > 1) return;
            him.x = spot = elsewhere();
            him.wants = 1;
          });
        } else if (hits % 2) spot = elsewhere();
      };
      /** A ball of lightning, at you. Send it back and he hits it again, faster every time: one long rally. */
      const flightOf = (rally: number) => Math.max(620, 1350 * 0.87 ** rally) * (1 + misses * 0.15);
      const serve = (rally: number) => {
        if (dying) return;
        him.wants = 1;
        const from = face(him);
        const side = from[0] > w / 2 ? -1 : 1;
        const to: Point = [w / 2 + side * w * (wide ? 0.16 : 0.2), h * (wide ? 0.42 : 0.5)];
        volley = { from, to, at: from, r: 0, born: clock + 620, flight: flightOf(rally), rally, back: 0, arcs: [], drawn: 0 };
        sound.play((s) => s.charge(0.6));
        brows(-24, 18, 300);
        speak(1.25, 1.9, 420);
        shake(zeus.firstElementChild!, 6, 620);
        say('Sla terug');
      };
      /** You hit it. The last time everything slows down, and he sees it coming. */
      const sendBack = () => {
        if (!volley) return;
        volley.back = clock;
        volley.to = volley.at;
        spray(volley.at, 50, small * 1.3, { life: 0.5, size: 3 });
        const { rally } = volley;
        sound.play((s) => (s.zap(4 + rally * 2), s.whoosh(0.5, 0.2)));
        sound.buzz(25);
        shake(scene, 14, 220);
        if (rally < RALLY - 1) return;
        pace = 0.12;
        sound.dull(true);
        sound.play((s) => s.sink());
        slowed = storm.getAnimations({ subtree: true }).filter((a) => a.playState === 'running');
        slowed.forEach((a) => (a.playbackRate = 0.15));
        hush();
        fade(dim, 0.9, 500);
        const [x, y] = face(him);
        for (const el of [scene, canvas]) {
          el.style.transformOrigin = `${x}px ${y}px`;
          play(el, [{ scale: 1 }, { scale: 1.22 }], 2300, SOFT);
        }
        lids.forEach((el) => play(el, [{ transform: 'scale(1.15, 1.32)' }], 260, BACK));
        brows(30, -13, 260);
        speak(0.5, 0.6, 260);
        nod(0, 300, OUT, 0);
      };
      const fullSpeed = () => {
        pace = 1;
        sound.dull(false);
        slowed.forEach((a) => (a.playbackRate = 1));
        slowed = [];
        fade(dim, 0, 160);
        [scene, canvas].forEach((el) => play(el, [{ scale: 1.22 }, { scale: 1 }], 420, OUT));
        lids.forEach((el) => play(el, [{ transform: 'none' }], 120));
      };
      /** His life is gone: light breaks out of him on all sides, faster and faster, until he bursts. */
      const fall = () => {
        open = false;
        dying = clock;
        // A little help along the way does not matter, as long as someone fought
        if (own >= 10) kept.wonIn = wonIn = (playedFor + clock - startedAt) / 1000;
        kept.at = 'won';
        volley = null;
        spot = him.x;
        hush();
        brows(32, -14, 120);
        speak(1.25, 1.9, 200);
        wantsGloom = 0.8;
        [0, 260, 480, 660, 810, 930, 1030, 1110].forEach((ms, i) =>
          later(ms, () => {
            const [x, y] = face(him);
            const unit = tall * him.size;
            const at: Point = [x + (Math.random() - 0.5) * unit * 0.45, y + (Math.random() - 0.6) * unit * 0.25];
            spray(at, 22, small * 0.9, { life: 0.5 });
            sound.play((s) => s.zap(i * 2));
            splinter(...at, 5, i % 2 ? yellow : '#fff', 0.4);
            shake(scene, 6 + i * 3, 220);
            nod(i % 2 ? 10 : -10, 90, OUT, 4);
          }),
        );
        later(1180, () => shock(1, 170));
        later(1300, () => {
          const at = face(him);
          dying = 0;
          lightOn = false;
          // Out of the light he comes up again, in the middle: worn out
          pose = { from: 0, to: 1, born: clock + 200, ms: 1150 };
          shut(0.56, 1);
          brows(12, -15, 200);
          speak(0.6, 0.35, 200);
          rain = 0.25;
          wind = 0.15;
          fade(rays, 1, 1300);
          bloom = { at, born: clock, power: 1.6 };
          crackle(700);
          sound.play((s) => s.strike(1));
          sound.buzz([120, 50, 200]);
          burstAt = clock;
          spray(at, 170, span * 0.95, { life: 1, size: 3.6 });
          shake(scene, 40, 620);
          boss.classList.remove('is-on');
          wantsGloom = 0; // the storm is over
          later(650, glint);
        });
        later(2700, () => {
          pause();
          play(zeus, [{ opacity: 1, translate: '0 0', scale: 1 }], 1); // exactly where the game left him
          flock.forEach((el) => el.remove());
          plan(selfie);
        });
      };

      /** Part one counts your combo; in part two every find is a third of the bar. */
      const strikeHim = () => {
        if (part === 1) tally(true);
        wound(part === 1 ? times() : 3);
      };
      strike = (at) => {
        if (!lightOn) return;
        point(at, true);
        const reach = (who: Hider) => Math.max(56, (round === FIGHT ? 0.18 : 0.24) * tall * who.size);
        const on = (who: Hider) => !who.fly && who.up > 0.4 && Math.hypot(at[0] - face(who)[0], at[1] - face(who)[1]) < reach(who);
        if (clock < stunned) return;
        if (volley) {
          // His ball is on its way: only that counts now
          const flown = (clock - volley.born) / volley.flight;
          if (!volley.back && flown > 0.22 && Math.hypot(at[0] - volley.at[0], at[1] - volley.at[1]) < Math.max(64, volley.r * 0.8)) {
            own++;
            sendBack();
          } else spray(at, 6, small * 0.4);
          return;
        }
        if (open && on(him) && (round < FIGHT || part < 3)) {
          if (round < FIGHT) caught();
          else if (clock - lastHit > 90) {
            own++;
            strikeHim();
          }
          return;
        }
        const lamb = split && open ? sheep.find(on) : undefined;
        blast(at, 0.25);
        sound.play((s) => (lamb ? s.baah() : s.zap()));
        // A miss, unless he was just diving away
        if (round === FIGHT && part === 1 && open && clock - lastHit > 250 && clock - dived > 800) tally(false);
        if (lamb) {
          // It does not let itself be chased away
          const [x, y] = face(lamb);
          quote(lamb, 'Bèèh!', 0.2 * tall * lamb.size, 1100);
          lamb.el.animate([{ transform: 'none' }, { transform: 'scale(1.18, 0.86)' }, { transform: 'translateY(-9%) scale(0.94, 1.12)' }, { transform: 'scale(1.08, 0.94)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
          splinter(x, y, 6, '#fff', 0.3); // tufts of wool
          if (lamb.el.classList.contains('is-disguised')) {
            // There goes the beard
            const el = lamb.el;
            el.querySelector('.fake')!.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(40px, -90px) rotate(18deg)', opacity: 1, offset: 0.35 }, { transform: 'translate(90px, 260px) rotate(70deg)', opacity: 0 }], { duration: 620, easing: 'ease-in' });
            later(600, () => el.classList.remove('is-disguised'));
          }
          shake(scene, 9, 260);
          return;
        }
        // Next to him: he ducks for a moment
        shake(scene, 5, 200);
        if (open && round < FIGHT && Math.hypot(at[0] - him.x, at[1] - him.y) < small * 0.45) {
          him.wants = 0.15;
          later(380, () => open && (him.wants = 1));
        }
      };
      point = (at, jump) => {
        played = true;
        lastTouch = clock;
        aimAt = at;
        if (jump) ball = [...at];
      };

      const move = (now: number, dt: number) => {
        // ---- where everything is
        const free = !aimAt; // nobody there: the ball wanders by itself
        const to: Point = aimAt ?? [w * (0.5 + 0.36 * Math.sin(now / 900)), h * (0.68 + 0.08 * Math.sin(now / 520))];
        const [oldX, oldY] = ball;
        ball = [ease(ball[0], to[0], free ? 3 : 20, dt), ease(ball[1], to[1], free ? 3 : 20, dt)];
        const boxes = near.map((svg) => svg.getBoundingClientRect());
        const edge = (x: number) => {
          let top = h;
          for (const box of boxes) {
            const unit = 1600 / box.width;
            const u = (x - box.left) * unit;
            for (const [cx, cy, r] of puffs) if (Math.abs(u - cx) < r) top = Math.min(top, box.top + (cy - Math.sqrt(r * r - (u - cx) ** 2)) / unit);
          }
          return top;
        };
        const time = now - began;
        if (open && round === 1) {
          // Over the hills of cloud, there and back, faster and faster
          him.x += way * w * (wide ? 0.3 : 0.42) * (1 + Math.min(1, time / 7000) * 0.6) * dt;
          if (him.x > w * 0.9) way = -1;
          if (him.x < w * 0.1) way = 1;
        }
        him.lean = ease(him.lean, open && round === 1 ? way * 13 : 0, 9, dt);
        if (open && round === 0) {
          // A look, down again, and up somewhere else
          const beat = time % 3000;
          if (beat > 2500) him.wants = 0;
          else if (beat < 300 && !him.wants) {
            him.x = w * (0.14 + ((him.x / w - 0.14 + 0.24 + Math.random() * 0.24) % 0.72));
            him.up = 0;
            him.wants = 1;
          }
        }
        const idle = !played || now - lastTouch > 6000;
        if (open && round === FIGHT) {
          const rage = 1 - life / LIFE;
          sway += dt * (2.6 + rage * 3.4);
          if (split && now > split.next) swap();
          him.x = ease(him.x, spot + (split ? 0 : 1) * Math.sin(sway) * w * (wide ? 0.05 : 0.035), 7, dt);
          him.size = ease(him.size, grown, 9, dt);
          if (!split && Math.random() < dt * (3 + rage * 8)) spray(face(him), 3, small * 0.6);
          if (rage > 0.3 && !volley && !split && Math.random() < dt * rage * 2.5) {
            // He crackles
            const [x, y] = face(him);
            const angle = Math.random() * Math.PI * 2;
            const far = 0.4 * tall * him.size;
            bolt([x, y], [x + Math.cos(angle) * far, y + Math.sin(angle) * far * 0.7], now, 160, 1.5);
          }
        }
        // Nobody plays, or it takes too long: then it happens by itself
        if (open && round < FIGHT && him.up > 0.8 && time > (played ? 13000 : [4200, 2600][round])) caught();
        if (open && round === FIGHT && part < 3 && idle && him.up > (split ? 0.9 : 0.6) && time > 1300 && now - lastHit > (split ? 1700 : 140)) strikeHim();
        if (dying) {
          him.x = ease(him.x, spot, 6, dt) + (Math.random() - 0.5) * 10;
          him.size = ease(him.size, grown * 1.15, 2, dt);
          him.up = 1;
        }

        shift = [ease(shift[0], ball[0] / w - 0.5, 5, dt), ease(shift[1], ball[1] / h - 0.5, 5, dt)];
        clouds.forEach((el, i) => (el.style.transform = `translate3d(${shift[0] * [12, -26, -48][i]}px, ${shift[1] * [-5, -8, -14][i]}px, 0)`));
        for (const who of everyone) {
          const unit = tall * who.size;
          if (who.fly) {
            who.fly.vy += h * 2.9 * dt;
            who.fly.x += who.fly.vx * dt;
            who.fly.y += who.fly.vy * dt;
            who.fly.turn += who.fly.spin * dt;
            if (who.fly.y > h + unit) {
              who.fly = null;
              who.up = who.wants = 0;
            } else spray([who.fly.x, who.fly.y], 1, small * 0.3);
          } else {
            who.up = ease(who.up, who.wants, who.wants > who.up ? 9 : 14, dt);
            const top = Math.min(...[-0.07, 0, 0.07].map((d) => edge(who.x + d * unit)));
            who.y = Math.abs(top - who.y) > h * 0.3 ? top : ease(who.y, top, 16, dt);
          }
          const [x, y] = face(who);
          const hop = !who.fly && round === 1 && open ? Math.abs(Math.sin(now / 105)) * 0.035 * unit : 0;
          // Point (600, 335) of the drawings, between the eyes, comes at (x, y)
          const show = who === him ? stage() : 0;
          const size = who.size + (1 - who.size) * show;
          const atX = x + (centre[0] - x) * show;
          const atY = y - hop + (centre[1] - 0.165 * tall - y + hop) * show;
          // Out of sight is under the screen: hiding him would have every part of the drawing worked out again
          const under = who.up < 0.02 && !who.fly ? h * 1.5 : 0;
          who.el.style.translate = `${atX - centre[0]}px ${atY - (centre[1] - 0.165 * tall * size) + under}px`;
          who.el.style.scale = `${size}`;
          who.el.style.rotate = `${(who.fly ? who.fly.turn : who.lean) * (1 - show)}deg`;
        }
        if (speaker) {
          const { who, at, above, until } = speaker;
          const [x, y] = face(who);
          if (who.fly || who.wants < 0.5) silence();
          else hang((speaker.at = [ease(at[0], x, 9, dt), ease(at[1], y - above, 5, dt)]));
          if (who.fly || who.wants < 0.5 || now > until) speaker = null;
        }
        // They all keep an eye on you, and at the very end he on the ball
        const target = pace < 1 && volley ? volley.at : ball;
        everyone.forEach((who, i) => {
          const [x, y] = face(who);
          const away = Math.hypot(target[0] - x, target[1] - y) || 1;
          const turned = Math.min(1, away / 90);
          look[i].style.transform = `translate(${((target[0] - x) / away) * 9 * turned}px, ${((target[1] - y) / away) * 5 * turned}px)`;
        });

        // ---- the dark, with holes in it where there is light
        const lightning = Math.max(0, 1 - (now - burstAt) / 620);
        const far = Math.max(0, 1 - Math.abs((now % 4100) - 200) / 260) * 0.12; // now and then far away
        gloom = ease(gloom, wantsGloom * (1 - lightning) * (1 - far), lightning ? 30 : pose.from ? 3 : 5, dt);
        pen.globalAlpha = gloom;
        pen.fillStyle = '#0c0111';
        pen.fillRect(0, 0, w, h);
        pen.globalCompositeOperation = 'destination-out';
        const hole = ([x, y]: Point, rx: number, ry: number, alpha: number) => {
          pen.globalAlpha = alpha;
          pen.drawImage(clear, x - rx, y - ry, rx * 2, ry * 2);
        };
        light = ease(light, lightOn ? 1 : 0, 7, dt);
        const awake = light * Math.max(0, Math.min(1, (now - stunned) / 250)); // after a hit by Zeus your light is out for a moment
        const flicker = 1 + Math.sin(now / 37) * 0.02 + Math.sin(now / 91) * 0.03;
        const sight = small * (round === FIGHT ? 0.34 : 0.235) * flicker;
        hole(ball, sight, sight, awake);
        if (pace < 1) hole(face(him), tall * him.size * 0.42, tall * him.size * 0.34, 0.95);
        lit.forEach((at) => hole(at, digits[0].offsetWidth * 1.15, digits[0].offsetHeight * 0.95, 0.95));
        // Eyes glow in the dark
        for (const who of everyone) {
          if (who.up < 0.5 || who.fly || (who === him && stage())) continue;
          const [x, y] = face(who);
          for (const side of [-1, 1]) hole([x + side * 0.046 * tall * who.size, y], 0.045 * tall * who.size, 0.026 * tall * who.size, (round < FIGHT ? 0.28 : 0.65) * Math.min(1, (who.up - 0.5) * 4));
        }
        pen.globalCompositeOperation = 'lighter';

        // ---- the ball. Its sparks are drawn to Zeus: that is how you find him
        const [zx, zy] = face(him);
        const distance = Math.hypot(zx - ball[0], zy - ball[1]);
        const warm = open && !split && him.up > 0.4 ? Math.max(0, 1 - distance / (small * 0.55)) : 0;
        if (now - arcsDrawn > 55) {
          arcsDrawn = now;
          arcs = Array.from({ length: 5 + Math.round(warm * 4) }, (_, i) => {
            const hot = i >= 4 && warm > 0;
            const toHim = Math.atan2(zy - ball[1], zx - ball[0]);
            const angle = hot ? toHim + (Math.random() - 0.5) * 0.5 : Math.random() * Math.PI * 2;
            const reach = hot ? Math.min(distance, small * (0.12 + warm * 0.34)) : small * (0.03 + Math.random() * 0.05);
            return { hot, path: jagged(ball, [ball[0] + Math.cos(angle) * reach, ball[1] + Math.sin(angle) * reach], reach * 0.5) };
          });
        }
        const speed = Math.hypot(ball[0] - oldX, ball[1] - oldY);
        if (speed > 3) spray(ball, Math.min(4, Math.ceil(speed / 14)), small * 0.2, { life: 0.45, fall: 0.8 });
        shine(ball, small * (0.13 + warm * 0.05) * (0.7 + times() * 0.3) * flicker, 0.5 * awake);
        for (const { path, hot } of arcs) {
          line(path.map(([x, y]) => [x + ball[0] - oldX, y + ball[1] - oldY]), hot ? 5 : 3.5, yellow, 0.35 * awake);
          line(path, hot ? 1.8 : 1.2, '#fff', 0.95 * awake);
        }
        shine(ball, small * 0.035, awake);

        // ---- the ball he throws
        if (volley) {
          const v = volley;
          let power = 1;
          if (v.back) {
            const t = Math.min(1, (now - v.back) / (pace < 1 ? 260 : 220 - v.rally * 18));
            const goalAt = face(him);
            const s = pace < 1 ? t ** 3 : t; // the last one hangs there first, so you see his face
            v.at = [v.to[0] + (goalAt[0] - v.to[0]) * s, v.to[1] + (goalAt[1] - v.to[1]) * s];
            v.r *= 1 - 1.5 * dt;
            spray(v.at, 7, small * 0.5, { life: 0.4 });
            if (t === 1) {
              if (v.rally < RALLY - 1) {
                // He has it: there it comes again, to the other side
                const side = v.to[0] > w / 2 ? -1 : 1;
                volley = {
                  ...v,
                  from: goalAt,
                  at: goalAt,
                  to: [w / 2 + side * w * (0.12 + Math.random() * 0.15), h * (wide ? 0.36 + Math.random() * 0.12 : 0.42 + Math.random() * 0.1)],
                  born: now,
                  flight: flightOf(v.rally + 1),
                  rally: v.rally + 1,
                  back: 0,
                };
                spray(goalAt, 40, small * 1.2, { life: 0.45, size: 3 });
                shake(scene, 12 + v.rally * 5, 240);
                nod(side * 14, 110, BACK, 8);
                him.size = grown * 1.08;
                drain(life - 1, false); // even stopping it hurts
                sound.play((s) => (s.zap(v.rally * 2), s.whoosh(0.7, 0.24)));
              } else {
                // His own lightning
                volley = null;
                fullSpeed();
                wound(life, true);
              }
            }
          } else if (now < v.born) {
            // First he draws the light together
            const t = 1 - (v.born - now) / 620;
            v.at = v.from = face(him);
            v.r = small * 0.13 * t;
            power = t;
            const angle = Math.random() * Math.PI * 2;
            const far = small * (0.3 + Math.random() * 0.25);
            sparks.push({ x: v.at[0] + Math.cos(angle) * far, y: v.at[1] + Math.sin(angle) * far, vx: -Math.cos(angle) * far * 2.6, vy: -Math.sin(angle) * far * 2.6, left: 0.34, life: 0.34, size: 2.6, fall: 0, color: yellow });
          } else {
            // Towards you: it hardly moves any more, but gets bigger and bigger
            const t = (now - v.born) / v.flight;
            const s = 1 - (1 - Math.min(1, t)) ** 2.4;
            v.at = [v.from[0] + (v.to[0] - v.from[0]) * s, v.from[1] + (v.to[1] - v.from[1]) * s - Math.sin(s * Math.PI) * h * 0.06];
            v.r = small * (0.1 + 0.2 * t * t) * (1 + v.rally * 0.12);
            spray(v.at, 2, small * 0.35, { life: 0.4 });
            if (idle && t > 0.7) sendBack();
            else if (t >= 1) {
              // Too late: it hits you, and your light goes out
              volley = null;
              stunned = now + 750;
              misses++;
              // He gets some of it back, and serves again
              const again = Math.max(0, v.rally - 2);
              drain(LEFT[1] - again, true);
              later(1100, () => serve(again));
              sound.play((s) => s.strike(0.8));
              sound.buzz(140);
              bloom = { at: v.at, born: now, power: 0.8 };
              spray(v.at, 60, small * 1.4, { life: 0.6, size: 3 });
              shake(scene, 32, 480);
              shake(canvas, 12, 480);
              speak(1.05, 1.1, 120);
              brows(-14, 14, 120);
              lastTouch = now;
            }
          }
          if (now - v.drawn > 50) {
            v.drawn = now;
            v.arcs = Array.from({ length: 9 }, () => {
              const angle = Math.random() * Math.PI * 2;
              const reach = v.r * (0.8 + Math.random() * 0.9);
              return jagged([0, 0], [Math.cos(angle) * reach, Math.sin(angle) * reach], reach * 0.5);
            });
          }
          shine(v.at, v.r * 2.6, 0.7 * power);
          for (const arc of v.arcs) {
            const path = arc.map(([x, y]): Point => [x + v.at[0], y + v.at[1]]);
            line(path, 6, yellow, 0.35 * power);
            line(path, 2, '#fff', 0.95 * power);
          }
          shine(v.at, v.r * 1.1, power);
        }
        // ---- light breaks out of him
        if (dying) {
          const t = Math.min(1, (now - dying) / 1300);
          const [x, y] = face(him);
          pen.fillStyle = yellow;
          for (let i = 0; i < 11; i++) {
            const on = Math.min(1, Math.max(0, t * 1.5 - i * 0.05) * 1.6);
            if (!on) continue;
            const angle = i * 2.4 + (now - dying) / (i % 2 ? 1500 : -1900);
            const half = 0.02 + 0.075 * t * on;
            const far = span * on;
            pen.globalAlpha = 0.16 + 0.24 * t;
            pen.beginPath();
            pen.moveTo(x, y);
            pen.lineTo(x + Math.cos(angle - half) * far, y + Math.sin(angle - half) * far);
            pen.lineTo(x + Math.cos(angle + half) * far, y + Math.sin(angle + half) * far);
            pen.fill();
          }
          shine([x, y], small * (0.15 + 0.6 * t * t), 0.4 + 0.6 * t);
        }

        // ---- what he loses: a light that flies to its place in the number
        for (const orb of orbs) {
          if (now < orb.born) continue;
          const t = Math.min(1, (now - orb.born) / 520);
          const s = t * t * (3 - 2 * t);
          const [ax, ay] = orb.from;
          const [bx, by] = middle(digits[orb.n]);
          const [mx, my] = [(ax + bx) / 2 + (bx > ax ? -1 : 1) * w * 0.1, Math.min(ay, by) - h * 0.12];
          const at: Point = [(1 - s) ** 2 * ax + 2 * s * (1 - s) * mx + s * s * bx, (1 - s) ** 2 * ay + 2 * s * (1 - s) * my + s * s * by];
          shine(at, small * (0.12 + 0.06 * Math.sin(now / 40)), 1);
          spray(at, 4, small * 0.35, { life: 0.5, fall: 0.8 });
          if (t < 1) continue;
          lit = [...lit, [bx, by]];
          burn(orb.n)(now);
          orbs = orbs.filter((other) => other !== orb);
        }
        pen.globalCompositeOperation = 'source-over';
      };

      /** The game stands still, and he is himself again for the show. */
      const pause = () => {
        game = null;
        storm.classList.remove('is-seeking');
        [zeus, ...flock].forEach((el) => Object.assign(el.style, { translate: '', scale: '', rotate: '' }));
        const looked = look[0].style.transform || 'none';
        look[0].style.transform = '';
        look[0].animate([{ transform: looked }, { transform: 'none' }], { duration: 300 });
        nod(0, 300, SOFT, 0);
        clouds.forEach((el) => el.animate([{ transform: el.style.transform || 'none' }, { transform: 'none' }], { duration: 400, easing: SOFT }));
        clouds.forEach((el) => (el.style.transform = ''));
      };
      const resume = () => {
        zeus.getAnimations().forEach((a) => a.cancel()); // from here on he is moved picture by picture
        zeus.classList.remove('is-dark');
        storm.classList.add('is-seeking');
        fade(eyes, 1, 1);
        play(zeus, [{ opacity: 1 }], 1);
        game = move;
      };
      /** The number stands there now, and gives light. */
      const fight = () => {
        // The arm with the bolt goes down with him
        turn(arm, 92, 900, SOFT);
        turn(fore, 70, 900, SOFT);
        later(700, () => fade(held, 0, 200));
        fade(rays, 0, 800);
        lightOn = true;
        light = 0;
        rain = 0.35;
        wind = 0.3;
        gloom = 0;
        shift = [0, 0];
        lit = digits.map(middle);
        everyone.forEach((who) => ((who.up = who.wants = 0), (who.fly = null)));
        resume();
        begin(FIGHT);
      };

      resume();
      clouds[1].style.zIndex = clouds[2].style.zIndex = '2';
      if (kept.at === 'throw') lightOn = false;
      else digits.forEach((el) => play(el, [{ opacity: 0, color: '#fff' }, { opacity: 0.16, color: '#fff' }], 700)); // the places still empty
      later(700, () => (kept.at === 'throw' ? comes() : begin(0)));
    };

    // ---------------------------------------------------------------- the polaroid
    let frozen: Animation[] = [];
    let last: HTMLElement; // the page of the book under it
    let lastTop = 0;
    let develop = () => {};
    /** Lays the card and the page ready under the scene, where nobody sees them: at the click itself there is no time to draw them. */
    const prepare = () => {
      const cropW = Math.min(w, h * 0.8);
      const cropH = cropW / 0.8;
      const x = (w - cropW) / 2;
      const y = h - cropH; // at the bottom, where he is
      const edge = cropW * 0.055;
      if (wonIn) {
        card.replaceChildren(...['Zeus verslagen', `in ${wonIn.toFixed(1).replace('.', ',')} seconden`].map((text) => Object.assign(document.createElement('span'), { textContent: text })));
        card.classList.add('has-time');
      }
      Object.assign(card.style, {
        left: `${x - edge}px`,
        top: `${y - edge}px`,
        width: `${cropW + edge * 2}px`,
        height: `${cropH + edge * 4.4}px`,
        borderRadius: `${edge * 0.6}px`,
        padding: `0 0 ${edge * (wonIn ? 0.6 : 1.05)}px`,
        fontSize: `${edge * (wonIn ? 1.2 : 1.5)}px`,
        visibility: 'visible',
      });
      recentre();
      const r = area.getBoundingClientRect();
      const low = h < 500; // a phone on its side: smaller, so all of it fits under the menu bar
      const size = Math.min(320, w * 0.62, h * (low ? 0.33 : 0.42)) / cropW;
      const highest = cropH * size * 0.56 + 134; // room above it for the tip and the menu bar
      const lands = low ? highest : Math.max(Math.min(r.top + r.height / 2, h * 0.65), highest);
      // On the last page of the book: on the right one, or on a phone above the text
      const wide = w > h;
      const card2 = [cropW + edge * 2, cropH + edge * 4.4].map((n) => n * size);
      const pageW = wide ? card2[0] * 1.3 : Math.min(card2[0] * 1.24, w * 0.92);
      const pageH = wide ? card2[1] * 1.2 : card2[1] + pageW * 0.48;
      const dx = wide ? pageW / 2 : 0;
      const top = lands - (cropH / 2 + edge) * size - (wide ? (pageH - card2[1]) / 2 : pageW * 0.07);
      last = lastPage(wide);
      last.style.cssText = `--page:${pageW}px;--h:${pageH}px;top:${(lastTop = top)}px;margin-top:0`;
      photo.before(last);
      play(last, [{ opacity: 1 }], 1);
      develop = () => {
        if (low) hideTitle(true);
        scene.style.clipPath = `inset(${y}px ${x}px 0 ${x}px)`;
        photo.style.transformOrigin = `50% ${y + cropH / 2}px`;
        play(last, [{ opacity: 1, transform: `translateY(${h}px) rotate(8deg)` }, { opacity: 1, transform: 'none' }], 760, OUT); // slides in under the photo
        place = `translate(${dx}px, ${lands - (y + cropH / 2)}px) rotate(-5deg) scale(${size})`;
        tip.style.left = `${w / 2 + dx - cropH * size * 0.05}px`;
        tip.style.top = `${lands - cropH * size * 0.56 - 14}px`;
        play(
          photo,
          [{ transform: 'scale(0.94)' }, { transform: place.replace('-5deg', '-8deg').replace(/scale\((.+)\)/, (_, s) => `scale(${s * 0.93})`), offset: 0.7 }, { transform: place }],
          680,
          'cubic-bezier(0.5, 0, 0.2, 1)',
        );
      };
    };
    const click = () => {
      storm.classList.remove('is-covering', 'is-locked');
      locked.abort();
      darkBar(false);
      bolts = [];
      shards = [];
      frozen = scene.getAnimations({ subtree: true }).filter((a) => a.playState === 'running');
      frozen.forEach((a) => a.pause());
      dark.style.display = focus.style.display = 'none'; // the page is back behind it
      lying.forEach((el) => el.remove());
      flash(1, 560);
      number.classList.remove('is-struck');
      sound.play((s) => s.shutter());
      sound.buzz(20);
      develop();
    };

    /** It lies on the page and scrolls along until someone clicks it. Nothing runs meanwhile. */
    const wait = () => {
      halt();
      sound.rest();
      Object.assign(storm.style, { position: 'absolute', inset: 'auto', left: '0', top: `${scrollY}px`, width: '100%', height: `${h}px` });
      storm.classList.add('is-waiting');
      card.addEventListener('click', wake, { once: true, signal: listening.signal });
    };

    /** Zeus was in a photo, now you: one line and the site's own button, which goes away by itself. */
    const invite = () => {
      const button = document.querySelector('a.btn--primary[href="/contact"]')?.cloneNode(true) as HTMLElement | undefined;
      const title = area.querySelector('.showreel__title');
      if (!button || !title) return;
      const box = document.createElement('div');
      box.className = 'storm-invite';
      button.className = 'btn btn--primary';
      box.append(Object.assign(document.createElement('p'), { textContent: 'Ook op de foto?' }), button);
      const [t, a] = [title, area].map((el) => el.getBoundingClientRect());
      box.style.top = `${(h < 500 ? t.top + t.height / 2 : t.bottom + 28) - a.top}px`; // a phone on its side has no room under the title
      area.append(box);
      invited = box;
      let id = 0;
      const gone = () => {
        clearTimeout(id);
        box.remove();
        style.remove();
      };
      const leave = () => {
        if (box.matches(':hover, :focus-within')) id = window.setTimeout(leave, 1500);
        else {
          box.classList.add('is-leaving');
          id = window.setTimeout(gone, 400);
        }
      };
      id = window.setTimeout(leave, 9000);
      scope.add(gone);
    };

    /** He comes alive in there, and lets the photos out. */
    const wake = () => {
      const top = storm.getBoundingClientRect().top;
      sound.on();
      storm.classList.remove('is-waiting');
      Object.assign(storm.style, { position: '', inset: '', left: '', top: '', width: '', height: '' });
      last.style.top = `${lastTop + top}px`;
      photo.style.top = `${top}px`; // over the whole screen again, with the photo where it was
      frozen.forEach((a) => a.play());
      const [x, y] = middle(card);
      start();
      plan([
        [
          0,
          () => {
            play(photo, [{ transform: place }, { transform: `${place} scale(1.12)` }], 300, BACK);
            lids.forEach((el) => play(el, [{ transform: 'scale(1.15, 1.35)' }, { transform: 'scale(1)' }], 260));
            fade(winkLine, 0, 40);
            shut(0, 110);
            brows(26, -10, 160);
            nod(-5, 260, BACK);
          },
        ],
        [
          650,
          () => {
            fade(pupils, 0, 80);
            fade(grin, 0, 60);
            fade(mouth, 1, 60);
            speak(1.2, 1.7);
            brows(-8, 8, 160);
            nod(4, 200, BACK, 9);
          },
        ],
        ...[700, 860, 1010, 1150, 1280].map(
          (ms, i): Step => [ms, (now) => ([scene, card].forEach((el) => shake(el, 14 + i * 12, 150)), sound.play((s) => s.zap(i * 2)), bolt([x, y], [x + (i % 2 ? 1 : -1) * w * (0.12 + i * 0.05), y - h * (0.3 - i * 0.12)], now, 200, 2 + i * 0.6))],
        ),
        [1000, () => play(photo, [{ transform: `${place} scale(1.12)` }, { transform: `${place} scale(1.35) rotate(3deg)` }], 420, 'ease-in')],
        [
          1430,
          (now) => {
            counter.textContent = '000';
            area.classList.remove('is-1010');
            hideTitle(false);
            photo.style.display = 'none';
            play(last, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translateY(-6%) rotate(-3deg)', offset: 0.2, easing: 'ease-in' }, { opacity: 1, transform: `translateY(${h}px) rotate(14deg)` }], 800);
            flash(0.85, 480);
            sound.play((s) => (s.strike(1), s.flutter()));
            sound.buzz([60, 40, 120]);
            shake(area, 18, 520);
            ([[0, 0], [w, 0], [0, h], [w, h]] as Point[]).forEach((corner) => bolt([x, y], corner, now, 460, 6));
            splinter(x, y);
            // Every photo flies out in its own arc
            area.querySelectorAll('[data-trail-collection] img').forEach((img, i, list) => {
              const polaroid = document.createElement('div');
              polaroid.className = 'storm__flying';
              polaroid.append(img.cloneNode());
              storm.append(polaroid);
              const angle = -Math.PI / 2 + ((i + 0.5) / list.length - 0.5) * 3.4;
              const speed = 0.75 + ((i * 7) % 5) * 0.11;
              const vx = Math.cos(angle) * w * 0.62 * speed;
              const vy = Math.sin(angle) * h * 1.15 * speed - h * 0.25;
              const spin = (i % 2 ? 1 : -1) * (90 + ((i * 53) % 200));
              const frames = Array.from({ length: 13 }, (_, n) => {
                const t = (n / 12) * 1.9;
                return {
                  opacity: 1,
                  transform: `translate(${x + vx * t}px, ${y + vy * t + h * 1.15 * t * t}px) rotate(${spin * t}deg) scale(${Math.min(1, 0.25 + t * 2.4)})`,
                };
              });
              polaroid.animate(frames, { duration: 1900 });
            });
          },
        ],
        [2500, invite],
        [3350, finish],
      ]);
    };

    // ---------------------------------------------------------------- stopping
    let stopping = false;
    const stop = () => {
      if (!reading || stopping) return;
      stopping = true;
      halt();
      storm.animate([{ opacity: 0 }], { duration: 250, fill: 'forwards' });
      const id = window.setTimeout(finish, 250);
      scope.add(() => clearTimeout(id));
    };
    const { signal } = listening;
    let from: number | null = null; // where the finger went down on the book
    addEventListener('pointerdown', (event) => {
      if (!covered) return;
      if (reading && !(event.target as Element).closest('.storm__bar')) {
        sound.on(); // the arrows too
        if (!(event.target as Element).closest('button')) from = event.clientX;
      }
      else if (storm.classList.contains('is-seeking') && !(event.target as Element).closest('button')) {
        sound.on();
        strike([event.clientX, event.clientY]);
      }
    }, { signal });
    // In the book: a click, or a swipe over the page
    addEventListener('pointerup', (event) => {
      if (from === null) return;
      const far = event.clientX - from;
      from = null;
      if (!reading) return;
      if (Math.abs(far) < 30) book.click(event.clientX);
      else if (far < 0) book.next();
      else book.back();
    }, { signal });
    // A tap only counts for sound when the finger is up again
    addEventListener('touchend', (event) => covered && !(event.target as Element).closest('.storm__bar') && sound.on(), { signal, passive: true });
    soundButton.classList.toggle('is-off', sound.isOff());
    soundButton.addEventListener('click', () => soundButton.classList.toggle('is-off', sound.toggle()), { signal });
    addEventListener('pointermove', (event) => {
      if (event.pointerType === 'mouse') mouse = [event.clientX, event.clientY];
      if (storm.classList.contains('is-seeking')) point([event.clientX, event.clientY], false);
      else if (reading && event.pointerType === 'mouse') book.tilt((event.clientX / w) * 2 - 1, (event.clientY / h) * 2 - 1);
    }, { signal });
    // Scrolling does nothing until the photo is taken
    const still = (event: Event) => event.cancelable && event.preventDefault();
    addEventListener('wheel', still, { signal: locked.signal, passive: false });
    addEventListener('touchmove', still, { signal: locked.signal, passive: false });
    addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if ([' ', 'Enter'].includes(event.key) && (event.target as Element).closest?.('.storm')) return; // our own buttons
      if (![' ', 'Enter', 'ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      if (!reading) return;
      sound.on();
      if (event.key === 'ArrowLeft') book.back();
      else if (['ArrowRight', ' ', 'Enter'].includes(event.key)) book.next();
    }, { signal: locked.signal });
    stopButton.addEventListener('click', stop, { signal });
    // Turned phone or resized window: nothing is in its place any more. Drawn anew, it goes on where it was
    let turned = 0;
    scope.add(() => clearTimeout(turned));
    addEventListener('resize', () => {
      const wider = page.clientWidth !== askedW;
      if (place) return wider ? finish() : undefined;
      if (stopping || !(turned || wider || Math.abs(page.clientHeight - askedH) > askedH * 0.25)) return;
      if (!turned) {
        halt();
        sound.rest();
        storm.classList.add('is-turning');
      }
      clearTimeout(turned);
      turned = window.setTimeout(() => {
        cleanup();
        resolve(strike1010(area, counter, scope, kept));
      }, 350);
    }, { signal });

    start();
    plan([...ready, ...(was ? again : before)]);
  });
}
