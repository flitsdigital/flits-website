import test from 'node:test';
import assert from 'node:assert/strict';
import { photoPart, themeFor } from './nav-contrast.ts';

test('a dark photo gives a light menu text (dark theme), a light photo the other way round', () => {
  assert.equal(themeFor(0.1), 'dark');
  assert.equal(themeFor(0.9), 'light');
});

test('around the middle the current theme stays', () => {
  assert.equal(themeFor(0.48, false, 'light'), 'light');
  assert.equal(themeFor(0.48, false, 'dark'), 'dark');
});

test('on a photo the text stays white until the photo is really light', () => {
  assert.equal(themeFor(0.55), 'light');
  assert.equal(themeFor(0.55, true), 'dark');
  assert.equal(themeFor(0.8, true), 'light');
});

test('the part of a cropped photo under the menu', () => {
  // 200×100 photo in a 100×100 box: the middle half shows, so the left half of the box is 25–50% of the photo
  const box = { left: 0, top: 0, width: 100, height: 100 };
  assert.deepEqual(photoPart(box, { width: 200, height: 100 }, { left: 0, top: 0, width: 50, height: 50 }), { x0: 0.25, y0: 0, x1: 0.5, y1: 0.5 });
});

test('a menu part that sticks out stays within the photo', () => {
  const p = photoPart({ left: 0, top: 0, width: 100, height: 100 }, { width: 100, height: 100 }, { left: -50, top: 90, width: 400, height: 40 });
  assert.deepEqual(p, { x0: 0, y0: 0.9, x1: 1, y1: 1 });
});
