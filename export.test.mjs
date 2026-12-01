// node export.test.mjs: checks the ZIP and PDF writers byte for byte where it matters
import assert from 'node:assert/strict';
import { crc32, zip, pdf } from './export.js';

const enc = new TextEncoder();
assert.equal(crc32(enc.encode('hello')), 0x3610a686);
assert.equal(crc32(new Uint8Array()), 0);

// ZIP: local header, data, central directory and end record all line up
const z = new Uint8Array(await zip([{ name: 'a.txt', data: 'hi' }, { name: 'b.bin', data: new Uint8Array([1, 2, 3]) }]).arrayBuffer());
const dv = new DataView(z.buffer), u32 = o => dv.getUint32(o, true), u16 = o => dv.getUint16(o, true);
assert.equal(u32(0), 0x04034b50);
assert.equal(new TextDecoder().decode(z.slice(30, 35)), 'a.txt');
assert.equal(new TextDecoder().decode(z.slice(35, 37)), 'hi');
const end = z.length - 22;
assert.equal(u32(end), 0x06054b50);
assert.equal(u16(end + 10), 2);
const cd = u32(end + 16);
assert.equal(u32(cd), 0x02014b50);
assert.equal(u32(cd + 16), crc32(enc.encode('hi')));
const second = u32(cd + 46 + 5 + 42);            // second central entry's local header offset
assert.equal(u32(second), 0x04034b50);
assert.equal(new TextDecoder().decode(z.slice(second + 30, second + 35)), 'b.bin');

// PDF: every xref offset points at its "n 0 obj"
const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const p = new Uint8Array(await pdf([{ jpeg, w: 300, h: 150 }, { jpeg, w: 600, h: 600 }]).arrayBuffer());
const text = new TextDecoder('latin1').decode(p);
assert.ok(text.startsWith('%PDF-1.4') && text.trimEnd().endsWith('%%EOF'));
const xref = +text.match(/startxref\n(\d+)/)[1];
assert.ok(text.slice(xref).startsWith('xref'));
const offs = [...text.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map(m => +m[1]);
assert.equal(offs.length, 8);                    // catalog, pages, 2 x (page, contents, image)
offs.forEach((o, i) => assert.ok(text.slice(o).startsWith(`${i + 1} 0 obj`), 'object ' + (i + 1)));
assert.ok(text.includes('/MediaBox [0 0 72 36]'));  // 300 x 150 px at 300 dpi = 1 x 0.5 inch
console.log('export ok');
