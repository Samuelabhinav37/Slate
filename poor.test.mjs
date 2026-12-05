// node poor.test.mjs
import assert from 'node:assert/strict';
import { poorUnder } from './engine.js';

// a fake 2D context: getImageData returns the given pixels
const ctx = px => ({ getTransform: () => ({ a: 1 }), getImageData: (x, y, w, h) => ({ data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => px(Math.floor(i / 4))[i % 4]) }) });
const black = 0, white = 1;
assert.equal(poorUnder(ctx(() => [255, 255, 255, 255]), 0, 0, 20, 20, black), 0);   // black on white reads
assert.equal(poorUnder(ctx(() => [20, 20, 20, 255]), 0, 0, 20, 20, black), 1);      // black on near black fails
const half = poorUnder(ctx(i => i % 2 ? [255, 255, 255, 255] : [30, 30, 30, 255]), 0, 0, 20, 20, black);
assert.ok(half > .3 && half < .7);   // a busy mix fails in part, which the average alone would hide
assert.equal(poorUnder(ctx(() => [0, 0, 0, 255]), 0, 0, 20, 20, white), 0);
console.log('poor ok');
