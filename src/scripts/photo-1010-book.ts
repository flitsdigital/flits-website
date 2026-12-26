import cloudSvg from '../assets/photo-1010/cloud.svg?raw';
import logoSvg from '../assets/brand/logo.svg?raw';
import zeusSvg from '../assets/photo-1010/zeus.svg?raw';

/**
 * The story book in the easter egg (photo-1010.ts): how it came that Zeus is angry. A real book, with a thick block of
 * pages between two boards, that you leaf through yourself. It is a pop-up book: on every page the picture folds up out
 * of the paper. On a wide screen it lies open with the picture on the left and the text on the right; on a phone you see
 * one page with both. At the end the power goes out in town, and then with Zeus himself: that is why it is dark when you have to find him.
 */
interface Leaf {
  text: string;
  /** Comes down on the page as a stamp when the text has been read. */
  stamp?: string;
  /** What is printed on the paper, `high` units high and 400 wide. */
  paper: (high: number) => string;
  /** What folds up out of it, from the back to the front. Drawn in 400 × 400, standing on the lower edge. */
  pops: string[];
}

const WORD = 210; // ms between two words
const TURN = 950;
const LANDED = TURN * 0.86; // from then on a picture can stand up without going through the paper
const STRIPS = 6; // a page that turns is cut into strips, so it can bend
const OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const SOFT = 'cubic-bezier(0.45, 0, 0.25, 1)';

// ---------------------------------------------------------------- drawing
const BOLT = 'M-330 22L-92 -38L-104 -6L98 -46L86 -12L330 -30L92 42L104 10L-98 48L-86 16Z';

/** Zeus as a figure in the book. What he holds takes the place of the bolt in his fist, so it moves along with it. */
const figure = (box: string, holds = '') => {
  const drawing = zeusSvg.replace('<svg ', `<svg class="book__zeus" ${box} `);
  if (!holds) return drawing;
  const [before, after] = drawing.split('<g class="z-bolt">');
  const end = after.indexOf('</g></g>') + 8; // the bolt is one group in another
  return `${before}<g class="z-bolt">${holds}</g>${after.slice(end)}`;
};
const cloud = (box: string, look = '') => cloudSvg.replace('<svg ', `<svg class="book__cloud ${look}" ${box} `);
/** A cloud on a fine day. */
const puff = (x: number, y: number, size: number) => `<path fill="#fff" transform="translate(${x} ${y}) scale(${size})" d="M-44 20a17 17 0 0 1 4 -33a24 24 0 0 1 42 -13a20 20 0 0 1 34 12a17 17 0 0 1 8 34z"/>`;
const rays = (x: number, y: number, r: number, count: number, look: string) =>
  `<path ${look} d="${Array.from({ length: count }, (_, i) => {
    const at = (n: number) => `${(x + Math.cos((n / count) * Math.PI * 2) * r).toFixed(1)} ${(y + Math.sin((n / count) * Math.PI * 2) * r).toFixed(1)}`;
    return `M${x} ${y}L${at(i - 0.25)}L${at(i + 0.25)}Z`;
  }).join('')}"/>`;
const stars = (high: number) =>
  [[40, 0.1], [96, 0.22], [150, 0.07], [214, 0.16], [292, 0.08], [352, 0.2], [372, 0.42], [28, 0.4], [68, 0.55], [330, 0.32]]
    .map(([x, y], i) => `<path class="book__star" style="animation-delay:${i * -0.37}s" transform="translate(${x} ${(y * high).toFixed()}) scale(${1 + (i % 3) * 0.35})" d="M0 -7L2 -2L7 0L2 2L0 7L-2 2L-7 0L-2 -2Z"/>`)
    .join('');

/** A Greek key: `size` is a fifth of its height. It runs along all four sides, with a small block in the corners. */
const greek = (x: number, y: number, w: number, h: number, size: number) => {
  const deep = size * 4;
  const side = (length: number) => {
    const count = Math.round(length / (size * 5.5));
    const keys = Array.from({ length: count }, (_, i) => `M${i * 5.5 + 0.75} 4V0h4v2.6h-2v-1.200`).join('');
    return [length / (count * 5.5), `<path d="M0 4H${count * 5.5}${keys}"/>`] as const;
  };
  const [across, row] = side(w - deep * 2);
  const [down, column] = side(h - deep * 2);
  const block = (a: number, b: number) => `<path d="M${a} ${b}h4v4h-4zM${a + 1.500} ${b + 1.500}h1v1h-1z"/>`;
  const [r, b] = [w / size - 4, h / size - 4];
  return `<g fill="none" stroke-width="0.85">
    <g transform="translate(${x + deep} ${y + deep}) scale(${across} ${-size})">${row}</g><g transform="translate(${x + deep} ${y + h - deep}) scale(${across} ${size})">${row}</g>
    <g transform="matrix(0 ${down} ${-size} 0 ${x + deep} ${y + deep})">${column}</g><g transform="matrix(0 ${down} ${size} 0 ${x + w - deep} ${y + deep})">${column}</g>
    <g transform="translate(${x} ${y}) scale(${size})">${block(0, 0)}${block(r, 0)}${block(0, b)}${block(r, b)}</g></g>`;
};

/** The front: gold on purple linen, with Zeus stepping out of his medal. */
const cover = (high: number) => {
  const tall = high > 550;
  const r = tall ? 128 : 112;
  const [x, y] = [211, tall ? 318 : 281];
  const title = tall ? 146 : 128;
  const band = tall ? 474 : 408;
  const word = (dy: number, fill: string) => `<text x="${x}" y="${title + dy}" text-anchor="middle" font-size="106" textLength="284" lengthAdjust="spacingAndGlyphs" fill="${fill}">ZEUS</text>`;
  return `<svg viewBox="0 0 400 ${high}" preserveAspectRatio="none">
    <defs>
      <linearGradient id="book-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffcc0"/><stop offset="0.3" stop-color="#fff301"/><stop offset="0.72" stop-color="#e2bd00"/><stop offset="1" stop-color="#fff56a"/></linearGradient>
      <linearGradient id="book-shine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff56a"/><stop offset="0.35" stop-color="#d8b400"/><stop offset="0.6" stop-color="#fffbb0"/><stop offset="1" stop-color="#c9a200"/></linearGradient>
      <radialGradient id="book-medal"><stop offset="0" stop-color="#8f5cb4"/><stop offset="1" stop-color="#2d1140"/></radialGradient>
      <clipPath id="book-step"><path d="M0 0H400V${y + r / 2}H${x + r * 0.866}A${r} ${r} 0 0 1 ${x - r} ${y}H0Z"/></clipPath>
      <clipPath id="book-round"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath>
      <path id="book-arc" d="M60 ${band + 44}Q${x} ${band + 22} ${x * 2 - 60} ${band + 44}"/>
    </defs>
    <g stroke="url(#book-shine)">${greek(36, 14, 350, high - 28, 3.7)}</g>
    <g fill="none" stroke="#d8b400"><rect x="57" y="35" width="308" height="${high - 70}" stroke-width="1.4"/><rect x="61" y="39" width="300" height="${high - 78}" stroke-width="0.6"/></g>
    ${[6, 5, 4, 3, 2, 1].map((n) => word(n, n > 4 ? '#1d0626' : '#94750a')).join('')}${word(0, 'url(#book-gold)')}
    <circle cx="${x}" cy="${y + 5}" r="${r + 9}" fill="#1d0626" opacity="0.5"/><circle cx="${x}" cy="${y}" r="${r + 9}" fill="url(#book-shine)"/><circle cx="${x}" cy="${y}" r="${r + 4}" fill="#3a1a4d"/><circle cx="${x}" cy="${y}" r="${r + 2}" fill="url(#book-shine)"/>
    <circle cx="${x}" cy="${y}" r="${r}" fill="url(#book-medal)"/><g clip-path="url(#book-round)">${rays(x, y - 10, r * 1.3, 22, 'fill="#fff301" opacity="0.85"')}<circle cx="${x}" cy="${y - 10}" r="${r * 0.62}" fill="#fff9a8" opacity="0.35"/></g>
    <g clip-path="url(#book-step)">${figure(`x="${x - r * 1.56}" y="${y - r * 1.52}" width="${r * 3.18}" height="${r * 2.65}"`)}</g>
    <g clip-path="url(#book-round)">${cloud(`x="${x - r * 1.5}" y="${y + r * 0.42}" width="${r * 3}" height="${r * 0.79}"`)}</g>
    <g><path fill="#a98700" d="M62 ${band + 20}L34 ${band + 28}L47 ${band + 48}L30 ${band + 70}L88 ${band + 61}V${band + 20}ZM360 ${band + 20}L388 ${band + 28}L375 ${band + 48}L392 ${band + 70}L334 ${band + 61}V${band + 20}Z"/><path fill="#5e4a00" d="M62 ${band + 54}L88 ${band + 61}V${band + 49}ZM360 ${band + 54}L334 ${band + 61}V${band + 49}Z"/>
    <path fill="url(#book-gold)" d="M62 ${band + 12}Q${x} ${band - 12} 360 ${band + 12}V${band + 54}Q${x} ${band + 30} 62 ${band + 54}Z"/><path fill="none" stroke="#a98700" d="M66 ${band + 16}Q${x} ${band - 7} 356 ${band + 16}M66 ${band + 49}Q${x} ${band + 25.500} 356 ${band + 49}"/>
    <text font-size="33" fill="#2d1140"><textPath href="#book-arc" startOffset="50%" text-anchor="middle" textLength="256" lengthAdjust="spacingAndGlyphs">SOLLICITEERT</textPath></text></g>
  </svg>`;
};

/** The mountain where he lives. */
const temple = (x: number, y: number, size: number) => `<g transform="translate(${x} ${y}) scale(${size})">
  <path fill="#cdb6da" d="M-8 34L70 -4L148 34Z"/><path fill="#8a63a6" d="M14 29L70 3L126 29Z"/><circle cx="70" cy="19" r="6" fill="#fff301"/>
  <rect x="-8" y="34" width="156" height="11" fill="#f1e8f5"/><rect x="4" y="45" width="132" height="70" fill="#4a2560"/>
  ${[0, 1, 2, 3, 4].map((i) => `<rect x="${4 + i * 28.500}" y="45" width="18" height="70" fill="#dccde7"/><path fill="#a983c0" d="M${17 + i * 28.500} 45h5v70h-5z"/><path fill="#f1e8f5" d="M${1 + i * 28.500} 45h24v6h-24zM${1 + i * 28.500} 109h24v6h-24z"/>`).join('')}
  <path fill="#cdb6da" d="M-8 115h156v9H-8z"/><path fill="#a983c0" d="M-18 124h176v10H-18z"/></g>`;

/** A house or a flat; every window is a lamp that can go out. */
const house = (x: number, top: number, wide: number, columns: number, rows: number, roof: 'flat' | 'point' | 'tower', color: string, shade: string) => {
  const gap = wide / (columns + 0.5);
  const lamps = Array.from({ length: columns * rows }, (_, i) => {
    const [column, row] = [i % columns, Math.floor(i / columns)];
    const at = `x="${(x + gap * (column + 0.45)).toFixed(1)}" y="${top + 12 + row * 19}" width="${(gap * 0.6).toFixed(1)}" height="11" rx="1"`;
    return `<rect ${at} fill="#1d0626" opacity="0.5"/>${(i * 7 + columns) % 5 === 0 ? '' : `<rect class="book__lamp" ${at}/>`}`;
  }).join('');
  const lid = {
    flat: `<path fill="${shade}" d="M${x - 2} ${top - 4}h${wide + 4}v7h-${wide + 4}z"/><path stroke="${shade}" stroke-width="2" d="M${x + wide * 0.7} ${top}v-20m-5 5h10"/>`,
    point: `<path fill="${shade}" d="M${x - 5} ${top + 1}L${x + wide / 2} ${top - wide * 0.55}L${x + wide + 5} ${top + 1}Z"/>`,
    tower: `<path fill="${shade}" d="M${x - 3} ${top + 1}L${x + wide / 2} ${top - wide * 2}L${x + wide + 3} ${top + 1}Z"/>`,
  }[roof];
  return `<rect x="${x}" y="${top}" width="${wide}" height="${402 - top}" fill="${color}"/><path fill="${shade}" d="M${x + wide * 0.86} ${top}h${wide * 0.14}V402h-${wide * 0.14}z"/>${lid}${lamps}`;
};
const letter =
  '<g class="book__letter"><g transform="rotate(8 960 320)" fill="#1d0626"><rect x="838" y="22" width="244" height="318" rx="10" fill="#fff" stroke="#1d0626" stroke-width="12"/><text x="960" y="146" text-anchor="middle" font-size="118">CV</text><path d="M872 178h176v16H872zM872 210h136v16H872z" opacity="0.4"/></g></g>';
const camera =
  '<g transform="translate(957 300) rotate(-4)"><g transform="translate(-10 -96)"><rect x="-150" y="-92" width="300" height="196" rx="30" fill="#fff"/><rect x="-150" y="-40" width="300" height="100" fill="#8a63a6"/><rect x="-62" y="-128" width="124" height="48" rx="12" fill="#dccde7"/><circle r="80" fill="#1d0626"/><circle r="56" fill="#5b3475"/><circle r="32" fill="#1d0626"/><circle cx="-18" cy="-18" r="12" fill="#fff"/><path fill="#fff301" d="M-52 -206L52 -206L66 -124L-66 -124Z"/><g transform="translate(0 -170) scale(3.4)"><path class="book__shot" d="M0 -118L16 -44L72 -92L46 -24L120 -30L56 12L110 62L36 42L40 116L-4 56L-54 110L-46 38L-124 48L-62 6L-110 -56L-38 -28Z"/></g></g></g>';

/** The jagged cloud of a blow, as in a comic. */
const burst = (x: number, y: number, r: number, count: number) =>
  Array.from({ length: count * 2 }, (_, i) => {
    const far = r * (i % 2 ? 0.66 : 0.88 + ((i * 7) % 5) * 0.045);
    return `${i ? 'L' : 'M'}${(x + Math.sin((i / count) * Math.PI) * far).toFixed(1)} ${(y - Math.cos((i / count) * Math.PI) * far).toFixed(1)}`;
  }).join('') + 'Z';
/** The fuses of the old kind, "stops" of porcelain, and the black holes they leave. */
const fuses = () => {
  const row = (inside: string) => [106, 168.6, 231.3, 294].map((x) => `<g transform="translate(${x} 352)">${inside}</g>`).join('');
  return `${row('<circle r="25" fill="#cdb6da"/><circle r="20" fill="#140218"/><path class="book__soot" fill="#140218" d="M0 -33L6 -23L20 -26L19 -13L30 -4L20 5L25 19L10 18L2 31L-6 19L-20 24L-19 9L-30 3L-20 -8L-24 -21L-9 -20Z"/>')}
      ${row('<g class="book__fuse"><circle r="21" fill="#a983c0"/><circle cy="-3" r="21" fill="#fff"/><circle cy="-3" r="13" fill="#dccde7"/><circle cy="-3" r="7.500" fill="#fff301" stroke="#d8b400" stroke-width="2"/></g>')}`;
};

const night = (high: number, x: number, y: number, look: string) => `<rect width="400" height="${high}" fill="url(#book-${look})"/>${rays(x, y, 700, 18, 'fill="#fff" opacity="0.045"')}<circle cx="${x}" cy="${y}" r="150" fill="#cdb6da" opacity="0.12"/><circle cx="${x}" cy="${y}" r="105" fill="#cdb6da" opacity="0.16"/>`;
const shades = `<svg width="0" height="0"><defs>${[['dusk', '#1d0626', '#7a479d'], ['day', '#7f57a0', '#e9dcf0'], ['late', '#0f0216', '#4a2560']]
  .map(([name, from, to]) => `<linearGradient id="book-${name}" x1="0" y1="0" x2="0" y2="1"><stop offset="0.1" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`)
  .join('')}</defs></svg>`;

const LEAVES: Leaf[] = [
  {
    text: 'Zeus zocht een baan met een beetje spanning.',
    paper: (high) => `${night(high, 200, high - 210, 'dusk')}${stars(high)}
      <path class="book__bolt" d="M60 0L34 92L62 88L26 196L96 72L68 78L98 0Z"/><path class="book__bolt" style="animation-delay:-1.6s" d="M340 0L356 70L334 68L354 150L310 54L332 56L318 0Z"/>`,
    pops: [
      `${temple(14, 158, 0.86)}${temple(276, 186, 0.6)}${cloud('x="-4" y="258" width="600" height="157"', 'is-far')}`,
      figure('x="-20" y="66" width="386" height="322"'),
      cloud('x="-14" y="300" width="560" height="147"'),
    ],
  },
  {
    text: 'Dus solliciteerde hij bij Flits.',
    paper: (high) => `<rect width="400" height="${high}" fill="url(#book-day)"/>${rays(96, high - 330, 700, 20, 'fill="#fff" opacity="0.16"')}<circle cx="96" cy="${high - 330}" r="46" fill="#fff301"/><circle cx="96" cy="${high - 330}" r="60" fill="#fff301" opacity="0.25"/>
      <g opacity="0.75">${puff(236, high - 420, 1)}${puff(30, high - 226, 0.8)}${puff(330, high - 300, 0.7)}</g>
      <path fill="#b795ca" d="M0 ${high - 120}h30v-40h36v22h30v-60h34v78h40v-30h40V${high}H0z" opacity="0.6"/>`,
    pops: [
      `<rect x="186" y="46" width="200" height="356" fill="#fff"/><path fill="#dccde7" d="M364 46h22v356h-22z"/><path fill="#5b3475" d="M174 30h224v20H174z"/><path fill="#3a1a4d" d="M174 44h224v6H174z"/>
      ${[0, 1, 2].map((i) => `<rect x="${200 + i * 54}" y="124" width="42" height="68" rx="3" fill="#8a63a6"/><path fill="#cdb6da" d="M${200 + i * 54} 172l32 -48h10l-42 62z"/>`).join('')}
      <rect x="198" y="60" width="156" height="48" rx="6" fill="#140218"/>${logoSvg.replace('<svg ', '<svg x="218" y="69" ').replace(/width="\d+"/, 'width="116"').replace(/height="\d+"/, 'height="30"')}
      <rect x="292" y="246" width="66" height="156" rx="4" fill="#5b3475"/><rect x="302" y="258" width="46" height="60" rx="3" fill="#fff9a8"/><circle cx="302" cy="334" r="4.500" fill="#fff301"/><rect x="200" y="248" width="80" height="78" rx="4" fill="#fff9a8" stroke="#5b3475" stroke-width="5"/><path fill="#fff301" d="M236 250h8v74h-8z" opacity="0.6"/>
      <path fill="#fff301" d="M192 214h176l14 34H178z"/><path fill="#d8b400" d="M221 214h29l-4 34h-34zM280 214h29l5 34h-34zM339 214h29l14 34h-34z"/><path fill="#fff301" d="M178 248h34a17 11 0 0 1 -34 0M246 248h34a17 11 0 0 1 -34 0M314 248h34a17 11 0 0 1 -34 0"/><path fill="#d8b400" d="M212 248h34a17 11 0 0 1 -34 0M280 248h34a17 11 0 0 1 -34 0M348 248h34a17 11 0 0 1 -34 0"/>`,
      `<g class="book__comes">${figure('x="-52" y="126" width="346" height="288"', letter)}</g>`,
      `<path fill="#3a1a4d" d="M-20 366H400V402H-20z"/><path fill="#5b3475" d="M-20 360H400V370H-20z"/><path fill="#d8b400" d="M6 384h40v5h-40zM86 384h40v5h-40zM166 384h40v5h-40zM246 384h40v5h-40zM326 384h40v5h-40z"/>
      <path fill="#8a63a6" d="M352 340h34l-5 34h-24z"/><path fill="#6d4c86" d="M349 334h40v9h-40z"/><path fill="#5b3475" d="M369 336C348 322 342 300 350 284C362 296 366 312 369 326C370 306 376 290 390 280C396 302 386 322 369 336Z"/>`,
    ],
  },
  {
    text: 'Na zijn proeffoto zat heel Emmen zonder stroom.',
    stamp: 'Afgewezen.',
    paper: (high) => `${night(high, 200, high - 250, 'late')}${stars(high)}<circle cx="338" cy="${high - 372}" r="24" fill="#fff9a8"/><circle cx="328" cy="${high - 378}" r="22" fill="#1d0626"/>`,
    pops: [
      figure('x="2" y="24" width="396" height="330"', camera),
      `${house(-6, 246, 50, 3, 9, 'flat', '#4a2560', '#3a1a4d')}${house(52, 262, 36, 2, 8, 'tower', '#5b3475', '#4a2560')}${house(98, 280, 46, 2, 7, 'point', '#4a2560', '#3a1a4d')}${house(262, 276, 40, 2, 7, 'point', '#5b3475', '#4a2560')}${house(310, 244, 44, 3, 9, 'flat', '#4a2560', '#3a1a4d')}${house(358, 268, 40, 2, 7, 'tower', '#5b3475', '#4a2560')}`,
      `${house(18, 316, 48, 3, 5, 'point', '#7d579a', '#5b3475')}${house(74, 330, 56, 3, 4, 'flat', '#6d4c86', '#5b3475')}${house(268, 328, 50, 3, 4, 'point', '#7d579a', '#5b3475')}${house(326, 312, 56, 3, 5, 'flat', '#6d4c86', '#5b3475')}<path fill="#3a1a4d" d="M-20 386H400V402H-20z"/>
      <rect x="156" y="346" width="7" height="56" fill="#dccde7"/><rect x="237" y="346" width="7" height="56" fill="#dccde7"/><rect x="138" y="318" width="124" height="40" rx="6" fill="#fff301" stroke="#140218" stroke-width="4"/><text x="200" y="346" text-anchor="middle" font-size="24" fill="#140218">EMMEN</text>`,
    ],
  },
  {
    text: 'Toen sloegen bij Zeus de stoppen door.',
    paper: (high) => `<rect width="400" height="${high}" fill="url(#book-late)"/>${rays(200, high - 230, 700, 20, 'fill="#fff301" opacity="0.13"')}
      <path class="book__bolt" d="M52 0L26 92L54 88L18 196L88 72L60 78L90 0Z"/><path class="book__bolt" style="animation-delay:-1.6s" d="M348 0L364 70L342 68L362 150L318 54L340 56L326 0Z"/>`,
    pops: [
      `<path fill="#5b3475" d="${burst(200, 190, 182, 15)}"/><path fill="#fff301" d="${burst(200, 190, 154, 15)}"/><path fill="#fffbb0" d="${burst(200, 190, 104, 15)}"/>`,
      `<g class="book__wild">${figure('x="4" y="34" width="392" height="326"')}</g>`,
      `<rect x="52" y="304" width="296" height="98" rx="10" fill="#3a1a4d"/><rect x="58" y="304" width="284" height="92" rx="8" fill="#8a63a6"/><rect x="66" y="312" width="268" height="78" rx="6" fill="#6d4c86"/>
      <g fill="#cdb6da"><circle cx="75" cy="321" r="3"/><circle cx="325" cy="321" r="3"/><circle cx="75" cy="381" r="3"/><circle cx="325" cy="381" r="3"/></g>${fuses()}`,
    ],
  },
];

const page = (inside: string, look = '') => `<div class="book__face ${look}">${inside}<i class="book__shade"></i></div>`;
const print = (inside: string, high: number) => `<svg class="book__print" viewBox="0 0 400 ${high}" preserveAspectRatio="none">${inside}</svg>`;
const border = (high: number) => print(`<g stroke="#5b3475" opacity="0.32">${greek(18, 18, 364, high - 36, 2.400)}</g>`, high);
const mark = `<svg class="book__mark" viewBox="-560 -60 1120 120"><path d="${BOLT}"/><path d="M-550 -4h170v8h-170zM380 -4h170v8h-170z"/></svg>`;
const words = (text: string) =>
  text
    .split(' ')
    .map((word, i) => (i ? `<span${word.startsWith('spanning') ? ' class="book__live"' : ''}>${word}</span>` : `<span class="book__first"><b>${word[0]}</b>${word.slice(1)}</span>`))
    .join(' ');
const arrow = '<svg viewBox="0 0 24 24"><path d="M4 12h15M13 5.500L19.500 12L13 18.500"/></svg>';

export type BookEvent = 'open' | 'zap' | 'fuse' | 'turn' | 'back' | 'up' | 'shot' | 'out' | 'light' | 'stamp' | 'close' | 'end';

/**
 * Builds the book, closed, below the edge of the screen. `plan` puts steps on the clock of the show; `on` hears what
 * happens in it, for the sound and what the rest of the screen does with it. No page turns by itself.
 */
export function makeBook(wide: boolean, plan: (list: [number, () => void][]) => void, on: (event: BookEvent, page: number) => void) {
  const root = document.createElement('div');
  root.className = `storm__book is-closed ${wide ? 'is-wide' : ''}`;
  const COUNT = LEAVES.length;
  const TOWN = LEAVES.findIndex(({ stamp }) => stamp); // the page where the power goes out
  const [high, plate] = wide ? [513, 513] : [600, 330]; // of a page, and of the picture on it; a page is 400 wide
  const right = LEAVES.map(({ text, stamp, paper }, i) =>
    page(
      `${wide ? '' : `<div class="book__plate">${print(paper(plate), plate)}</div>`}<div class="book__text ${stamp ? 'has-stamp' : ''}">${border(high - (wide ? 0 : plate))}<p>${words(text)}</p>${stamp ? `<b class="book__stamp">${stamp}</b>` : mark}<small>${1011 - COUNT + i}</small></div><i class="book__corner"></i>`,
    ),
  );
  const leaves = [`<div class="book__cover">${cover(high)}<i class="book__gleam"></i></div>`, ...right].map((front, i) => {
    // On the back of each leaf is the picture that goes with the next text
    const back = i < COUNT ? page(wide ? print(LEAVES[i].paper(plate), plate) : '', 'book__back') : '';
    return `<div class="book__leaf">${front}${i ? '' : '<div class="book__cover book__inside"></div>'}${back}</div>`;
  });
  const stages = LEAVES.map(({ pops }) => `<div class="book__stage">${pops.map((inside, i) => `<div class="book__pop" style="--deep:${i}"><svg viewBox="0 0 400 400">${inside}</svg></div>`).join('')}</div>`);
  root.innerHTML = `${shades}<div class="book__light"></div><div class="book__tilt"><div class="book__body"><div class="book__board"></div><div class="book__spine"></div><div class="book__edge"></div><div class="book__ribbon"></div>${leaves.join('')}${stages.join('')}</div></div>
    <button class="book__go is-back" type="button" tabindex="-1" aria-label="Vorige bladzijde">${arrow}</button><button class="book__go is-next" type="button" tabindex="-1" aria-label="Volgende bladzijde">${arrow}</button>`;

  const all = <T extends Element = HTMLElement>(name: string, from: Element = root) => [...from.querySelectorAll<T>(name)];
  const [body, tilted, light] = ['body', 'tilt', 'light'].map((name) => root.querySelector<HTMLElement>(`.book__${name}`)!);
  const [backward, forward] = all('.book__go');
  const leaf = all('.book__leaf');
  const stage = all('.book__stage');
  const play = (el: Element, frames: Keyframe[], duration: number, easing = OUT, delay = 0) => el.animate(frames, { duration, easing, delay, fill: 'both' });

  let open = -1; // the page that lies open
  let turn = 0; // only the steps of this page still count
  let busy = true; // rising, turning, or over
  let thick = 0; // px: of the block of pages
  let finale: (() => void) | null = null; // the end of the page with the stamp: nobody turns past that
  const soon = (list: [number, () => void][]) => {
    const own = turn;
    plan(list.map(([ms, step]) => [ms, () => own === turn && step()]));
  };
  const rest = (i: number, turned: boolean) => `translateZ(${thick + (turned ? i : COUNT - i) * 0.7 + 0.5}px) rotateY(${turned ? -180 : 0}deg)`;
  const pose = (x: number, y: number, aside: number) => `rotateX(${x}deg) rotateY(${y}deg) translateX(${wide ? aside : 0}%) translateZ(${thick / -2}px)`;

  // ---------------------------------------------------------------- the pictures
  /** The picture stands up out of the paper, or lies down again. */
  const raise = (i: number, up: boolean, delay = 0) => {
    const el = stage[i];
    if (up) el.classList.add('is-up');
    else plan([[320, () => el.classList.remove('is-up')]]); // when it is out of sight
    const floor = thick + COUNT * 0.7 + 1; // clear of all the leaves, also when the book is small and thin
    all('.book__pop', el).forEach((pop, n, { length }) => {
      const lying = { transform: `translateZ(${floor + 1}px) rotateX(-88deg) scaleY(1)`, opacity: 0 };
      const at = (angle: number, stretch = 1) => ({ transform: `translateZ(${(floor + thick * (0.15 + n * 0.55)).toFixed(1)}px) rotateX(${angle}deg) scaleY(${stretch})`, opacity: 1 });
      if (up) play(pop, [lying, { ...at(-64), offset: 0.12 }, { ...at(0, 1.07), offset: 0.55 }, { ...at(0, 0.98), offset: 0.78 }, at(0)], 820, 'ease-out', delay + n * 130);
      else play(pop, [at(0), { ...at(-70), offset: 0.9 }, lying], 230, 'ease-in', (length - 1 - n) * 35);
    });
  };
  const town = () => [stage[TOWN], leaf[TOWN + 1]]; // where the lamps are, and the text beside it
  let gone: Animation[] = []; // the light that went out; it comes back when you leaf back
  /** Flash … and all the lamps of the town go out, one by one. */
  const powerCut = () => {
    gone.push(play(town()[0].querySelector('.book__shot')!, [{ opacity: 0, transform: 'scale(0.2)' }, { opacity: 1, transform: 'scale(1.25)', offset: 0.18 }, { opacity: 0, transform: 'scale(1.5)' }], 520));
    on('shot', open);
  };
  const dimmed = () => (wide ? [...all('.book__pop', town()[0]), leaf[TOWN].querySelector('.book__back .book__print')!] : [...all('.book__pop', town()[0]), town()[1].querySelector('.book__plate')!]);
  const lampsOut = () => {
    const lamps = all('.book__lamp', town()[0]);
    lamps.forEach((el, i) => gone.push(play(el, [{ opacity: 1 }, { opacity: 0.2 }, { opacity: 0.9 }, { opacity: 0 }], 200, 'steps(3)', ((i * 13) % lamps.length) * (850 / lamps.length))));
    dimmed().forEach((el) => gone.push(play(el, [{ filter: 'brightness(1)' }, { filter: 'brightness(0.32)' }], 900, 'ease-in', 200)));
    on('out', open);
  };

  // ---------------------------------------------------------------- the pages
  /** What there is to do now: the arrows, and the corner of the page that curls up. */
  const offer = (yes: boolean) => {
    root.classList.toggle('is-read', yes);
    forward.classList.add('is-shown');
    backward.classList.toggle('is-shown', open > 0);
  };
  /** The word with current on it gives a shock, now and then. */
  const live = root.querySelector<HTMLElement>('.book__live')!;
  const shock = () => {
    const ink = '#2d1140';
    const line = (color: string) => `0.035em 0 ${color}, -0.035em 0 ${color}, 0 0.035em ${color}, 0 -0.035em ${color}`;
    const [off, lit] = [{ color: ink, textShadow: line('transparent') }, { color: '#fff301', textShadow: line(ink) }];
    live.animate([off, { ...lit, offset: 0.06 }, { ...lit, offset: 0.24 }, { ...off, offset: 0.27 }, { ...off, offset: 0.38 }, { ...lit, offset: 0.42 }, { ...lit, offset: 0.76 }, { ...off, offset: 0.79 }, off], 430);
    live.animate([0, -1, 1, -0.7, 0.9, -0.4, 0.2, 0].map((n) => ({ transform: `translate(${n * 0.045}em, ${n * -0.025}em) rotate(${n * 1.6}deg)` })), { duration: 330, composite: 'add' });
    on('zap', open);
    soon([[2300 + Math.random() * 2300, shock]]);
  };
  const seen = new Set<number>();
  /** They jump out one after the other, and he can no longer keep still. */
  const blow = () => {
    const wild = stage[open].querySelector('.book__wild')!;
    const holes = all('.book__soot', stage[open]);
    soon(
      all('.book__fuse', stage[open]).map((el, n) => [
        n * 210,
        () => {
          const aside = [-46, -20, 24, 50][n];
          play(el, [{ transform: 'none', opacity: 1, easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' }, { transform: `translate(${aside}px, ${-120 - (n % 2) * 34}px) rotate(${aside * 5}deg)`, opacity: 1, offset: 0.42, easing: 'cubic-bezier(0.6, 0, 0.9, 0.6)' }, { transform: `translate(${aside * 2.1}px, 90px) rotate(${aside * 12}deg)`, opacity: 1, offset: 0.97 }, { transform: `translate(${aside * 2.1}px, 90px) rotate(${aside * 12}deg)`, opacity: 0 }], 820);
          play(holes[n], [{ opacity: 0, transform: 'scale(0.3)' }, { opacity: 1, transform: 'scale(1.1)', offset: 0.4 }, { opacity: 1, transform: 'none' }], 200);
          wild.animate([0, -1, 1, -0.6, 0.4, 0].map((k) => ({ transform: `translate(${k * (3 + n * 1.6)}px, ${Math.abs(k) * -2}px)` })), { duration: 260 });
          on('fuse', n);
        },
      ]),
    );
  };
  const read = (delay: number, forth: boolean) => {
    const { text, stamp } = LEAVES[open];
    const face = leaf[open + 1];
    const spans = all('.book__text p span', face);
    const start = delay + TURN * 0.7;
    raise(open, true, delay + LANDED);
    if (!open) soon([[seen.has(0) ? start + 500 : start + spans.indexOf(live) * WORD + 420, shock]]);
    if (seen.has(open) && (!stamp || !forth)) return offer(true);
    seen.add(open);
    offer(false);
    if (stamp) {
      gone.forEach((a) => a.cancel());
      gone = [];
    }
    spans.forEach((el, i) => play(el, [{ opacity: 0, transform: 'translateY(0.25em)' }, { opacity: 1, transform: 'none' }], 380, OUT, start + i * WORD));
    const done = start + spans.length * WORD;
    if (open === COUNT - 1) return soon([[done + 60, blow], [done + 1350, () => offer(true)]]);
    if (!stamp) return soon([[done + 100, () => offer(true)]]);
    const flash = text.split(' ').findIndex((word) => word.startsWith('proeffoto'));
    const stamped = face.querySelector('.book__stamp')!;
    let out = false;
    const cut = () => ((out = true), powerCut(), soon([[620, lampsOut]]));
    const end = (wait: number): [number, () => void][] => [
      [
        wait,
        () => {
          finale = null;
          gone.push(play(stamped, [{ opacity: 0, transform: 'rotate(-4deg) scale(2.6)' }, { opacity: 1, transform: 'rotate(-8deg) scale(0.94)', offset: 0.6 }, { opacity: 1, transform: 'rotate(-8deg)' }], 240, 'ease-in'));
          tilted.animate([0, 1, -0.6, 0.3, 0].map((n) => ({ rotate: `${n * 0.8}deg` })), { duration: 320, delay: 140 });
          soon([
            [140, () => on('stamp', open)],
            // Everything jumps along with the blow. That also draws the dark picture at an angle once, or the book would falter when it closes
            [
              170,
              () => {
                const hop = (el: Element, transform: string) => el.animate([{ transform: 'none' }, { transform, offset: 0.35 }, { transform: 'none' }], { duration: 420, easing: 'ease-out', composite: 'add' });
                all('.book__pop', town()[0]).forEach((el) => hop(el, 'rotateX(-5deg)'));
                hop(leaf[TOWN], 'rotateY(2.5deg)');
              },
            ],
          ]);
        },
      ],
      [wait + 700, () => offer(true)],
    ];
    soon([[start + (flash + 1) * WORD + 500, cut], ...end(done + 1300)]);
    // A click before that: read at once, and straight to the stamp
    finale = () => {
      finale = null;
      turn++;
      spans.forEach((el) => play(el, [{ opacity: 1, transform: 'none' }], 150));
      if (!out) cut();
      soon(end(out ? 900 : 1500));
    };
  };

  /**
   * Paper that really bends: a copy of the leaf in strips from the spine to the edge, each hanging on the one before it.
   * It lies unseen on the leaf until that turns. Made strip by strip while you read, because all at once it would falter.
   */
  const curls: { el: HTMLElement; strips: HTMLElement[] }[] = [];
  const addStrip = (i: number) => {
    if (!curls[i]) {
      const el = document.createElement('div');
      el.className = 'book__curl';
      el.style.transform = `translateZ(${thick}px)`;
      leaf[i].after(el);
      curls[i] = { el, strips: [] };
    }
    const { el, strips } = curls[i];
    const n = strips.length;
    if (n === STRIPS) return;
    const strip = document.createElement('div');
    strip.className = 'book__strip';
    all('.book__face', leaf[i]).forEach((face, far) => {
      const side = document.createElement('div');
      side.className = `book__side ${far ? 'is-far' : ''}`;
      side.style.setProperty('--at', `${far ? STRIPS - 1 - n : n}`);
      side.append(face.cloneNode(true), ...['book__dusk', 'book__dusk is-edge'].map((className) => Object.assign(document.createElement('i'), { className })));
      strip.append(side);
    });
    (strips[n - 1] ?? el).append(strip);
    strips.push(strip);
  };
  const curl = (i: number) => {
    for (let n = 0; n < STRIPS; n++) addStrip(i); // whatever is still missing
    return curls[i];
  };
  /** First the edge is ahead, because that is where you hold it; then it stays behind on the air under it. */
  const bend = (i: number, forth: boolean, delay: number) => {
    const { el, strips } = curl(i);
    const timing = { duration: TURN, delay };
    const steps = Array.from({ length: 17 }, (_, n) => n / 16);
    const angle = (t: number, n: number) => {
      const far = t * t * (3 - 2 * t) + 0.34 * (n / (STRIPS - 1) - 0.35) * Math.sin(2 * Math.PI * t);
      return -180 * Math.min(1, Math.max(0, far));
    };
    const way = forth ? steps : steps.map((t) => 1 - t);
    // Backwards is the same the other way round, but then too the edge goes first
    const turned = (t: number, n: number) => (forth ? angle(t, n) : -180 - angle(1 - t, n));
    el.animate(way.map((t) => ({ transform: `translateZ(${(thick + (t * i + (1 - t) * (COUNT - i)) * 0.7 + 0.8 + Math.sin(Math.PI * t) * thick * 0.4).toFixed(2)}px)` })), timing);
    strips.forEach((strip, n) => {
      strip.animate(way.map((t) => ({ transform: `rotateY(${(turned(t, n) - (n ? turned(t, n - 1) : 0)).toFixed(2)}deg)${n ? '' : ` skewY(${(Math.sin(Math.PI * t) * (forth ? -4 : 4)).toFixed(2)}deg)`}` })), timing);
      [...strip.children].slice(0, 2).forEach((side, far) => {
        side.animate([{ opacity: 1 }, { opacity: 1 }], timing);
        // Shade runs on from one strip into the next: each has one for its left and one for its right side
        const shade = (t: number, k: number) => Math.sin((-turned(t, Math.min(STRIPS - 1, Math.max(0, k))) * Math.PI) / 180) ** 1.4 * (far ? 0.42 : 0.62);
        all('.book__dusk', side as HTMLElement).forEach((dusk, right) => {
          const k = n + (right === far ? 0 : 1);
          dusk.animate(way.map((t) => ({ opacity: (shade(t, k - 1) + shade(t, k)) / 2 })), timing);
        });
      });
    });
    all('.book__face', leaf[i]).forEach((face) => face.animate([{ opacity: 0 }, { opacity: 0 }], timing));
  };
  /** One leaf over, forward or back. The boards are stiff, paper bends; light and shade run over it. */
  const flip = (i: number, forth: boolean, delay: number, length = TURN) => {
    const el = leaf[i];
    if (i && length === TURN) bend(i, forth, delay);
    const [from, to] = [rest(i, !forth), rest(i, forth)];
    const lift = `translateZ(${thick * 1.6}px) rotateY(-90deg) skewY(${forth ? -5 : 5}deg)`;
    el.animate(i ? [{ transform: `${from} skewY(0deg)` }, { transform: lift, offset: 0.5 }, { transform: `${to} skewY(0deg)` }] : [{ transform: from }, { transform: to }], { duration: length, delay, easing: SOFT, fill: 'both' });
    all('.book__shade', el).forEach((shade) => play(shade, [{ opacity: 0 }, { opacity: 0.75, offset: 0.5 }, { opacity: 0 }], length, SOFT, delay));
    const under = leaf[i + 1]?.querySelector('.book__shade'); // the leaf casts its shadow on the one it uncovers
    if (under) play(under, [{ opacity: forth ? 0.8 : 0 }, { opacity: forth ? 0 : 0.8 }], length, SOFT, delay);
    // … and on the one it comes down on
    const below = i > 1 && leaf[i - 1].querySelector('.book__back .book__shade');
    if (below) play(below, [{ opacity: 0 }, { opacity: 0, offset: 0.45 }, { opacity: 0.7, offset: 0.8 }, { opacity: 0 }], length, 'linear', delay);
  };
  /** Shut: the picture lies down, all the leaves come back, it falls to and sinks away. */
  const close = () => {
    raise(open, false);
    on('close', open);
    for (let i = open; i >= 0; i--) flip(i, false, 170 + (open - i) * 80, 560);
    play(body, [{ transform: pose(0, 0, 0) }, { transform: pose(9, -26, -25) }], 900, SOFT, 150);
    play(light, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.6)' }], 700, SOFT, 200);
    const shut = 170 + open * 80 + 520;
    play(root, [{ opacity: 1, transform: 'none', easing: 'ease-out' }, { opacity: 1, transform: 'translateY(-3%)', offset: 0.25, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' }, { opacity: 1, transform: 'translateY(150%) rotate(5deg)' }], 700, 'linear', shut + 130);
    soon([[shut, () => on('end', open)]]);
  };
  const move = (forth: boolean) => {
    if (busy) return;
    if (forth && finale) return finale();
    if (!forth && open < 1) return;
    finale = null;
    turn++;
    if (forth && open === COUNT - 1) {
      busy = true;
      root.classList.remove('is-read');
      [backward, forward].forEach((el) => el.classList.remove('is-shown'));
      return close();
    }
    busy = true;
    const delay = open < 0 ? 0 : 200;
    if (open >= 0) raise(open, false);
    if (open === TOWN) on('light', open);
    flip(forth ? open + 1 : open, forth, delay);
    const first = open < 0;
    if (first) {
      root.classList.remove('is-closed');
      play(body, [{ transform: pose(9, -26, -25) }, { transform: pose(0, 0, 0) }], TURN * 1.15, SOFT);
      play(light, [{ opacity: 0.55, transform: 'scale(0.8)' }, { opacity: 1, transform: 'none' }], TURN * 1.3);
    }
    open += forth ? 1 : -1;
    on(first ? 'open' : forth ? 'turn' : 'back', open);
    const next = open + 1;
    soon([
      [delay + LANDED, () => on('up', open)],
      [delay + TURN * 0.7, () => (busy = false)],
      ...(next < COUNT ? Array.from({ length: STRIPS }, (_, n): [number, () => void] => [delay + TURN * 1.5 + n * 90, () => addStrip(next)]) : []),
    ]);
    read(delay, forth);
  };
  backward.addEventListener('click', () => move(false));
  forward.addEventListener('click', () => move(true));

  return {
    root,
    next: () => move(true),
    back: () => move(false),
    /** A click beside the arrows: on the left page back, anywhere else on. */
    click: (x: number) => {
      const r = body.getBoundingClientRect();
      move(!(wide && open > 0 && x > r.left && x < r.left + r.width / 2));
    },
    /** It turns along with the pointer; x and y run from -1 to 1. */
    tilt: (x: number, y: number) => tilted.style.setProperty('transform', `rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg)`),
    /** Up out of the clouds, once around, and then it waits for you. */
    rise() {
      thick = leaf[0].offsetWidth * 0.085;
      leaf.forEach((el, i) => (el.style.transform = rest(i, false)));
      play(root, [{ opacity: 1, transform: 'translateY(135%)' }, { opacity: 1, transform: 'none' }], 1500, 'cubic-bezier(0.2, 0.85, 0.3, 1.06)');
      play(body, [{ transform: pose(24, -386, -25) }, { transform: pose(9, -26, -25) }], 1900, 'cubic-bezier(0.2, 0.7, 0.2, 1)');
      play(light, [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 0.55, transform: 'scale(0.8)' }], 1600, OUT, 500);
      soon([[1500, () => ((busy = false), offer(true))]]);
    },
    /** Where the word with current on it is on the screen. */
    live: () => live.getBoundingClientRect(),
    /** Where the book lies: left, top, width and height. Closed it is only half as wide. */
    place: (): [number, number, number, number] => {
      const { left, top, width, height } = root.getBoundingClientRect();
      return wide && open < 0 ? [left + width / 4, top, width / 2, height] : [left, top, width, height];
    },
  };
}

/** The last page: it lies on the website when all is over, and the photo of Zeus is stuck in it. */
export function lastPage(wide: boolean) {
  const el = document.createElement('div');
  el.className = `storm__book storm__last ${wide ? 'is-wide' : ''}`;
  const end = `<div class="book__text">${wide ? border(513) : ''}${mark}<p>Einde</p>${wide ? mark : ''}</div>`;
  el.innerHTML = `<div class="book__under"></div>${wide ? page(end, 'book__left') : ''}${page(wide ? border(513) : end)}`;
  return el;
}
