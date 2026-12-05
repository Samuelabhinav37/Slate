// node start.test.mjs
import assert from 'node:assert/strict';
import { keywords } from './start.js';

assert.equal(keywords('Cats and dogs'), 'Cats and dogs');                                     // short topics as they are
assert.equal(keywords('Ten days walking the Scottish coast', 3), 'walking Scottish coast');   // was "scottish days"
assert.equal(keywords('How I packed for a week of rain', 3), 'packed rain');
assert.match(keywords('A title\nThe gatehouse at Edinburgh castle and the Edinburgh streets'), /edinburgh/);
console.log('start ok');
