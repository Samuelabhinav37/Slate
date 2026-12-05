// Outside services (Iconify, NASA) and the mood board. Nothing here needs a key.

/* ---------- SVG -> one path string Slate can stroke ---------- */
// Lucide and Tabler draw with path, circle, ellipse, rect, line, polyline and polygon on a 24 grid.
export function svgToSymbol(svg, name = 'custom') {
  const doc = new DOMParser().parseFromString(svg.includes('<svg') ? svg : `<svg xmlns="http://www.w3.org/2000/svg">${svg}</svg>`, 'image/svg+xml');
  const root = doc.querySelector('svg'); if (!root) return null;
  const n = (e, a) => +e.getAttribute(a) || 0, parts = [];
  for (const e of root.querySelectorAll('path, circle, ellipse, rect, line, polyline, polygon')) {
    const t = e.tagName.toLowerCase();
    if (t === 'path') parts.push(e.getAttribute('d') || '');
    else if (t === 'circle' || t === 'ellipse') { const cx = n(e, 'cx'), cy = n(e, 'cy'), rx = n(e, t === 'circle' ? 'r' : 'rx'), ry = t === 'circle' ? rx : n(e, 'ry'); parts.push(`M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0`); }
    else if (t === 'rect') { const x = n(e, 'x'), y = n(e, 'y'), w = n(e, 'width'), h = n(e, 'height'), r = Math.min(n(e, 'rx') || n(e, 'ry'), w / 2, h / 2); parts.push(r ? `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z` : `M${x} ${y}h${w}v${h}h${-w}z`); }
    else if (t === 'line') parts.push(`M${n(e, 'x1')} ${n(e, 'y1')}L${n(e, 'x2')} ${n(e, 'y2')}`);
    else { const p = (e.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number); if (p.length >= 4) parts.push('M' + p.slice(0, 2).join(' ') + 'L' + p.slice(2).join(' ') + (t === 'polygon' ? 'z' : '')); }
  }
  const d = parts.filter(Boolean).join(''); if (!d) return null;
  const vb = (root.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  return { icon: name, d, vb: vb.length === 4 && vb[2] > 0 ? Math.max(vb[2], vb[3]) : +root.getAttribute('width') || 24 };
}

/* ---------- Iconify: only stroke sets with open licences (Lucide ISC, Tabler MIT) ---------- */
const ICONIFY = 'https://api.iconify.design';
export async function searchIcons(q) {
  if (!q.trim()) return [];
  const r = await fetch(`${ICONIFY}/search?query=${encodeURIComponent(q.trim())}&prefixes=lucide,tabler&limit=48`);
  if (!r.ok) throw new Error('search failed');
  return (await r.json()).icons || [];
}
export async function loadIcon(full) {
  const [prefix, name] = full.split(':');
  const r = await fetch(`${ICONIFY}/${prefix}.json?icons=${encodeURIComponent(name)}`); if (!r.ok) throw new Error('icon failed');
  const j = await r.json(), ic = j.icons?.[name]; if (!ic) throw new Error('icon missing');
  const sym = svgToSymbol(ic.body, full); if (!sym) throw new Error('no shapes');
  sym.vb = ic.width || j.width || 24; return sym;
}

/* ---------- Wikimedia Commons: no key, sends CORS headers, most NASA images are there ---------- */
// NASA's own image host blocks cross-origin reads, which would stop the cover from exporting.
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const OPEN = /public domain|^pd|cc0|cc by/i;   // open licences only; CC BY and BY-SA need the credit, which travels with the photo
const strip = h => String(h || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
async function searchCommons(q) {
  const u = `${COMMONS}?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=40&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1280`;
  const r = await fetch(u); if (!r.ok) throw new Error('search failed');
  return Object.values((await r.json()).query?.pages || []).sort((a, b) => a.index - b.index).map(p => {
    const ii = p.imageinfo?.[0], m = ii?.extmetadata || {}, lic = strip(m.LicenseShortName?.value);
    if (!ii?.thumburl || !OPEN.test(lic)) return null;
    const by = strip(m.Artist?.value).slice(0, 60) || 'Unknown';
    return { title: strip(m.ObjectName?.value) || p.title.replace(/^File:/, ''), thumb: ii.thumburl.replace(/\/\d+px-/, '/330px-'), url: ii.thumburl, credit: `${by}, ${lic}, Wikimedia Commons` };
  }).filter(Boolean).slice(0, 24);
}
/* ---------- Openverse: hundreds of millions of openly licensed images, no key; only ones you may change and use commercially ---------- */
// its own thumbnails send no CORS header, so the full image (mostly Flickr, which does) is used for both
const OPENVERSE = 'https://api.openverse.org/v1/images/';
async function searchOpenverse(q) {
  const r = await fetch(`${OPENVERSE}?q=${encodeURIComponent(q)}&page_size=20&license_type=commercial,modification&excluded_source=wikimedia&mature=false`);
  if (!r.ok) throw new Error('search failed');
  return ((await r.json()).results || []).filter(x => x.url && /^https:/.test(x.url)).map(x => ({
    title: x.title || q, thumb: x.url, url: x.url,
    credit: `${(x.creator || 'Unknown').slice(0, 60)}, CC ${x.license === 'cc0' ? '0' : x.license.toUpperCase()} ${x.license_version || ''}`.trim() + `, ${x.source === 'flickr' ? 'Flickr' : x.source} via Openverse`,
  }));
}
// both sources at once, taking turns, so one slow or empty source never leaves the search blank
export async function searchPhotos(q) {
  const [a, b] = await Promise.allSettled([searchCommons(q), searchOpenverse(q)]);
  if (a.status === 'rejected' && b.status === 'rejected') throw new Error('search failed');
  const A = a.value || [], B = b.value || [], out = [];
  for (let i = 0; i < Math.max(A.length, B.length); i++) { if (A[i]) out.push(A[i]); if (B[i]) out.push(B[i]); }
  return out.slice(0, 32);
}
export async function loadPhoto(it) { const b = await (await fetch(it.url)).blob(); b.credit = it.credit; return b; }

/* ---------- mood board: 5 colours by k-means, plus which side carries the weight ---------- */
const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const lum = c => (c[0] * .3 + c[1] * .59 + c[2] * .11) / 255;
const sat = c => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
export function moodFrom(bmp) {
  const S = 48, cv = new OffscreenCanvas(S, S), x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0, S, S);
  const d = x.getImageData(0, 0, S, S).data, px = [];
  for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2]]);
  const byLum = [...px].sort((a, b) => lum(a) - lum(b)); // px keeps pixel order for the edge pass below
  let cs = [0, .25, .5, .75, .99].map(f => byLum[Math.floor(f * (px.length - 1))].slice());
  for (let it = 0; it < 8; it++) {
    const sum = cs.map(() => [0, 0, 0, 0]);
    for (const p of px) { let bi = 0, bd = Infinity; cs.forEach((c, i) => { const dd = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2; if (dd < bd) { bd = dd; bi = i; } }); const s = sum[bi]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
    cs = cs.map((c, i) => sum[i][3] ? sum[i].slice(0, 3).map(v => v / sum[i][3]) : c);
  }
  cs.sort((a, b) => lum(a) - lum(b));
  const light = px.reduce((a, p) => a + lum(p), 0) / px.length > .58, order = light ? [...cs].reverse() : cs;
  const rest = order.slice(2), acc = [...rest].sort((a, b) => sat(b) - sat(a))[0], line = rest.find(c => c !== acc) || rest[0];
  // weight: which half has more detail (edges)
  let L = 0, Rt = 0; for (let y = 1; y < S; y++) for (let x0 = 1; x0 < S; x0++) { const i = y * S + x0, e = Math.abs(lum(px[i]) - lum(px[i - 1])) + Math.abs(lum(px[i]) - lum(px[i - S])); x0 < S / 2 ? L += e : Rt += e; }
  const side = Math.abs(L - Rt) / (L + Rt + 1e-6) < .12 ? 'center' : L > Rt ? 'left' : 'right';
  return { colours: { bg: hex(order[0]), bg2: hex(order[1]), line: hex(line), acc: hex(acc), ink: light ? '#14161c' : '#f4f4f5', light }, side };
}
