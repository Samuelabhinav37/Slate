// node tone.test.mjs
import assert from 'node:assert/strict';
import { toneCurve, adjustPixels } from './engine.js';

assert.equal(toneCurve({}), null, 'no sliders, no curve');
const up = toneCurve({ bright: .6 });
assert.ok(up[128] > .6, 'brightness lifts the midtones');
assert.equal(up[0], 0); assert.equal(up[255], 1);   // ends stay: whites do not clip early
const con = toneCurve({ contrast: .6 });
assert.ok(con[64] < 64 / 255 && con[192] > 192 / 255, 'contrast darkens darks and lightens lights');
assert.ok(Math.abs(con[128] - 128 / 255) < .01, 'contrast pivots on the middle');
const hl = toneCurve({ highlights: -1 });
assert.ok(hl[230] < 230 / 255 && Math.abs(hl[40] - 40 / 255) < .01, 'highlights only touch the bright end');
const sh = toneCurve({ shadows: 1 });
assert.ok(sh[30] > 30 / 255 && Math.abs(sh[220] - 220 / 255) < .01, 'shadows only touch the dark end');
const fd = toneCurve({ fade: 1 });
assert.ok(fd[0] > .1 && fd[255] < .9, 'fade lifts black and lowers white');
for (const c of [up, con, hl, sh, fd]) for (let i = 1; i < 256; i++) assert.ok(c[i] >= c[i - 1] - 1e-6, 'curve never folds back');
const px = new Uint8ClampedArray([128, 128, 128, 255]);
adjustPixels(px, { warm: 1 });
assert.ok(px[0] > 128 && px[2] < 128, 'warmth adds red and takes blue');
console.log('tone ok');
