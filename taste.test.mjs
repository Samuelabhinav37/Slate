// node taste.test.mjs
import assert from 'node:assert/strict';
import { record, value, rank, moreLike, liked } from './taste.js';

const day = 864e5, t0 = 1e12, p = {};
record(p, ['dark', 'serif'], 'download', t0);
assert.equal(value(p, 'dark', t0), 5);
assert.ok(Math.abs(value(p, 'dark', t0 + 30 * day) - 2.5) < 1e-9);          // half-life
record(p, ['dark'], 'skip', t0);
assert.equal(value(p, 'dark', t0), 4);

const items = 'abcdefghij'.split(''), tags = { a: ['light'], b: ['dark'], c: ['dark', 'serif'] }, of = x => tags[x] || [];
const plain = rank(p, items, of, { explore: false });
assert.deepEqual(plain.slice(0, 2), ['c', 'b']);                            // best matches first
const mixed = rank(p, items, of, { rand: () => 0 });
assert.equal(mixed.length, items.length); assert.deepEqual([...mixed].sort(), items);
assert.deepEqual(mixed.slice(0, 4), plain.slice(0, 4));
assert.ok(plain.indexOf(mixed[4]) >= 5);                                     // fifth slot comes from the lower half

assert.equal(moreLike(['dark', 'serif'], ['a', 'b', 'c'], of)[0], 'c');
record(p, ['look:x'], 'pick', t0);
assert.deepEqual(liked(p, 5, t0), ['serif', 'dark']);                        // ids stay out of the words
console.log('taste ok');
