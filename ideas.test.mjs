// Run: node ideas.test.mjs
import assert from 'node:assert/strict';
import { ideas } from './ideas.js';
import { THEMES, STYLES, ICONS } from './engine.js';

const a = ideas('Two-Key Lock (Public-Key Cryptography)');
assert.equal(a.length, 6);
assert.equal(a[0].icon, 'key');
for (const x of [...a, ...ideas('Phishing 101', ['Warm', 'Gritty']), ...ideas('anything', ['Black & white', 'Minimal'], 6, 6)]) {
  assert.ok(THEMES[x.theme], 'theme ' + x.theme);
  assert.ok(STYLES[x.style], 'style ' + x.style);
  assert.ok(ICONS[x.icon], 'icon ' + x.icon);
}
assert.ok(ideas('Phishing 101', ['Warm']).every(x => ['ember', 'terra', 'sand', 'ochre', 'sepia', 'rose'].includes(x.theme)));
assert.equal(ideas('x', ['Gritty'])[0].fx, 'screen');
assert.equal(ideas('Phishing kits').at(0).icon, 'hook');
console.log('ideas ok');
