// node edit.test.mjs
import assert from 'node:assert/strict';
import { hitTurned, snapMove, alignShift } from './edit.js';

const b = { x: 100, y: 100, w: 200, h: 40 };
assert.ok(hitTurned(b, 0, 290, 110), 'inside a straight box');
assert.ok(!hitTurned(b, 90, 290, 110), 'a corner of the straight box is outside once it is turned 90 degrees');
assert.ok(hitTurned(b, 90, 200, 210), 'turned 90 degrees it reaches down');
assert.ok(!hitTurned(null, 0, 0, 0));

// near the cover centre: snaps the box centre to W/2
let s = snapMove({ x: 497, y: 10, w: 200, h: 50 }, [], 1200, 630, 6);
assert.equal(s.dx, 3); assert.equal(s.gx, 600);
// near another box's left edge
s = snapMove({ x: 104, y: 300, w: 50, h: 50 }, [{ x: 100, y: 0, w: 80, h: 80 }], 1200, 630, 6);
assert.equal(s.dx, -4); assert.equal(s.gx, 100);
// too far: nothing snaps
s = snapMove({ x: 140, y: 200, w: 10, h: 10 }, [], 1200, 630, 6);
assert.deepEqual([s.dx, s.dy, s.gx, s.gy], [0, 0, null, null]);

// one box aligns to the cover
assert.deepEqual(alignShift([{ x: 50, y: 50, w: 100, h: 100 }], 'right', 1200, 630), [[1050, 0]]);
assert.deepEqual(alignShift([{ x: 50, y: 50, w: 100, h: 100 }], 'middle', 1200, 630), [[0, 215]]);
// several align to each other
assert.deepEqual(alignShift([{ x: 0, y: 0, w: 10, h: 10 }, { x: 100, y: 50, w: 20, h: 10 }], 'left', 1200, 630), [[0, 0], [-100, 0]]);
assert.deepEqual(alignShift([{ x: 0, y: 0, w: 10, h: 10 }, { x: 100, y: 50, w: 20, h: 10 }], 'bottom', 1200, 630), [[0, 50], [0, 0]]);
console.log('edit ok');
