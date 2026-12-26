/**
 * The colour of the menu (logo and links together, the back link, the WhatsApp button) follows what is really
 * under it: a photo or a coloured block. The section theme alone is not enough, a project card often sits under only half the bar.
 */
export type Theme = 'light' | 'dark';
type Box = { left: number; top: number; width: number; height: number };

const GRID = 32; // a photo is read as 32×32 pixels: enough to tell light from dark

/**
 * Around the turning point the current theme stays, so the colour doesn't flicker. On a photo that point lies higher:
 * white text (with a soft shadow) stays readable on a busy photo, dark text only on a really light one.
 */
export function themeFor(brightness: number, photo = false, current?: Theme): Theme {
  const middle = photo ? 0.64 : 0.47;
  if (Math.abs(brightness - middle) < 0.05 && current) return current;
  return brightness > middle ? 'light' : 'dark';
}

/** Which part of the photo (0–1 on both axes) is under `part`, for a photo that fills `box` with object-fit: cover. */
export function photoPart(box: Box, natural: { width: number; height: number }, part: Box) {
  const scale = Math.max(box.width / natural.width, box.height / natural.height);
  const [w, h] = [natural.width * scale, natural.height * scale];
  const x = part.left - box.left + (w - box.width) / 2;
  const y = part.top - box.top + (h - box.height) / 2;
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  return { x0: clamp(x / w), y0: clamp(y / h), x1: clamp((x + part.width) / w), y1: clamp((y + part.height) / h) };
}

const brightnessOf = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

const pixels = new WeakMap<HTMLImageElement, { src: string; data: Uint8ClampedArray | null }>();
function pixelsOf(img: HTMLImageElement) {
  if (!img.complete || !img.naturalWidth) return null;
  const known = pixels.get(img);
  if (known?.src === img.currentSrc) return known.data;
  let data: Uint8ClampedArray | null = null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = GRID;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, GRID, GRID);
    data = ctx.getImageData(0, 0, GRID, GRID).data;
  } catch {
    // A photo from another domain can't be read: what lies behind it decides
  }
  pixels.set(img, { src: img.currentSrc, data });
  return data;
}

/** Brightness (0–1) of the photo under `part`; null when it can't be read or is see-through there. */
function photoBrightness(img: HTMLImageElement, part: Box) {
  const data = pixelsOf(img);
  if (!data) return null;
  const p = photoPart(img.getBoundingClientRect(), { width: img.naturalWidth, height: img.naturalHeight }, part);
  const cell = (n: number) => Math.min(GRID - 1, Math.floor(n * GRID));
  let [sum, alpha, count] = [0, 0, 0];
  for (let y = cell(p.y0); y <= cell(p.y1); y++) {
    for (let x = cell(p.x0); x <= cell(p.x1); x++) {
      const i = (y * GRID + x) * 4;
      sum += brightnessOf(data[i], data[i + 1], data[i + 2]);
      alpha += data[i + 3] / 255;
      count++;
    }
  }
  return alpha / count > 0.9 ? sum / count : null;
}

function colourBrightness(el: Element) {
  const [r, g, b, a = 1] = getComputedStyle(el).backgroundColor.match(/[\d.]+/g)?.map(Number) ?? [];
  return b !== undefined && a > 0.9 ? brightnessOf(r, g, b) : null;
}

/** What lies under one part of the menu: the first photo or coloured block that is not a small label. */
function under(part: HTMLElement, fallback: Theme): { brightness: number; photo: boolean } {
  const plain = (theme: string) => ({ brightness: theme === 'light' ? 1 : 0, photo: false });
  const box = part.getBoundingClientRect();
  for (const el of document.elementsFromPoint(box.left + box.width / 2, box.top + box.height / 2)) {
    if (el.closest('[data-nav-status]')) continue;
    // Only the page itself: then the section decides. On home the dark hero is still being uncovered at the first look,
    // so its spot was read as white and the menu stayed dark on dark until the first scroll
    if (el === document.body || el === document.documentElement) break;
    const section = el.getAttribute('data-theme-section');
    if (section) return plain(section);
    if (el.getBoundingClientRect().width < box.width) continue; // a label or avatar is not a background
    // A backdrop lies under a dark veil and belongs to its (dark) section
    const photo = el instanceof HTMLImageElement && !el.closest('.photo-backdrop');
    const brightness = photo ? photoBrightness(el, box) : colourBrightness(el);
    if (brightness !== null) return { brightness, photo };
  }
  return plain(fallback);
}

/**
 * Sets data-nav-part="light|dark" on every part, and data-nav-photo when it is on a photo. Parts with the same
 * data-nav-group choose one colour together. `fallback` is the theme of the section under the bar.
 */
export function updateNavContrast(parts: NodeListOf<HTMLElement>, fallback: Theme) {
  const groups = new Map<string | HTMLElement, HTMLElement[]>();
  parts.forEach((part) => {
    const key = part.dataset.navGroup ?? part;
    groups.set(key, [...(groups.get(key) ?? []), part]);
  });
  const results = [...groups.values()].map((group) => {
    const found = group.map((part) => under(part, fallback));
    const photo = found.filter((f) => f.photo).length * 2 >= group.length;
    const brightness = found.reduce((sum, f) => sum + f.brightness, 0) / group.length;
    return { group, photo, theme: themeFor(brightness, photo, (group[0].dataset.navPart || undefined) as Theme | undefined) };
  });
  // Written after all the reading, so the browser lays the page out once
  for (const { group, photo, theme } of results) {
    for (const part of group) {
      if (part.dataset.navPart !== theme) part.dataset.navPart = theme;
      part.toggleAttribute('data-nav-photo', photo);
    }
  }
}
