// Extra layers drawn on the cover: decor, details, layouts, textures and stickers.
// All of them work in the design space (W x H, short side 630) like the styles do.
import { W, H, rng, hash, rgba, symbolBox, focus } from './engine.js';

const lerp = (a, b, t) => a + (b - a) * t;
const SAFE = () => Math.min(W, H) * .05;   // details stay inside this margin

/* ---------- even spacing: best-candidate sampling, seeded so it holds still while you edit ---------- */
function spread(r, n, ok, tries = 8) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    let best = null, bd = -1;
    for (let k = 0; k < tries; k++) {
      const p = [r() * W, r() * H]; if (!ok(p[0], p[1])) continue;
      let d = Infinity; for (const q of pts) d = Math.min(d, (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2);
      if (d > bd) { bd = d; best = p; }
    }
    if (best) pts.push(best);
  }
  return pts;
}
function sparkle(c, x, y, s) { c.beginPath(); c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s); c.fill(); }

/* ---------- decor: stars, dust and marks in the empty space ---------- */
// busy(x, y) says whether the lines cover that point
export function drawDecor(c, R, t, busy) {
  const D = R.decor; if (!D?.on) return;
  const r = rng(hash(R.title) + 31 + (D.seed || 0)), S = R.symbol, sb = S.on && S.icon !== 'none' ? symbolBox(S) : null;
  const n = Math.round(lerp(10, 220, D.amount) * (R.small ? .5 : 1)), col = t[D.color] || t.ink;
  const nearSym = (x, y) => sb && Math.hypot(x - sb.x - sb.w / 2, y - sb.y - sb.h / 2) < sb.w * 1.6;
  const ok = {
    empty: (x, y) => !busy(x, y) && !nearSym(x, y),
    lines: (x, y) => busy(x, y) && !nearSym(x, y),
    symbol: (x, y) => sb && !nearSym(x, y) && Math.hypot(x - sb.x - sb.w / 2, y - sb.y - sb.h / 2) < sb.w * 3.2,
    all: () => true,
  }[D.where] || (() => true);
  const pts = spread(r, n, ok);
  const z = lerp(.6, 2.4, D.size);
  c.save(); c.fillStyle = c.strokeStyle = col; c.lineCap = 'round';
  if (D.kind === 'constellation') {
    c.lineWidth = .7; c.globalAlpha = .35;
    for (const p of pts) { let best = null, bd = (Math.min(W, H) * .16) ** 2; for (const q of pts) { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (q !== p && d < bd && q[0] > p[0]) { bd = d; best = q; } } if (best) { c.beginPath(); c.moveTo(...p); c.lineTo(...best); c.stroke(); } }
  }
  pts.forEach(([x, y], i) => {
    const s = (r() ** 3 * 3 + .4) * z;           // most tiny, a few bright
    // phase (0..1) makes each star twinkle on its own beat in moving covers
    c.globalAlpha = lerp(.35, 1, r()) * (D.phase == null ? 1 : .55 + .45 * Math.sin((D.phase + i * .137) * Math.PI * 2));
    c.shadowColor = col; c.shadowBlur = D.glow * 14 * (s > z * 1.5 ? 1 : .3);
    if (D.kind === 'plus' || D.kind === 'cross') {
      c.lineWidth = .9; c.save(); c.translate(x, y); if (D.kind === 'cross') c.rotate(Math.PI / 4);
      c.beginPath(); c.moveTo(-s * 2, 0); c.lineTo(s * 2, 0); c.moveTo(0, -s * 2); c.lineTo(0, s * 2); c.stroke(); c.restore();
    } else if ((D.kind === 'stars' || D.kind === 'constellation') && r() < D.sparkle * .4 && s > z) sparkle(c, x, y, s * 3.2);
    else { c.beginPath(); c.arc(x, y, D.kind === 'dust' ? s * .45 : s * .7, 0, 7); c.fill(); }
  });
  c.restore();
}

/* ---------- details: quiet, precise extras, at most 2 ---------- */
export const DETAILS = { ticks: 'Ruler frame', corners: 'Corner marks', cross: 'Crosshair', label: 'Mono label', grid: 'Dot grid', rules: 'Rule lines', glass: 'Glass panel', halo: 'Halo', magazine: 'Magazine edges' };
export const DETAIL_PAIRS = [['ticks', 'label'], ['cross', 'grid'], ['rules', 'label'], ['halo', 'grid'], ['magazine', 'cross'], ['corners', 'label'], ['glass', 'ticks']];
const mono = (c, size) => { c.font = `500 ${size}px "JetBrains Mono"`; c.letterSpacing = size * .12 + 'px'; c.textBaseline = 'middle'; };
export function drawDetails(c, R, t, pass) {
  const items = R.details?.items || []; if (!items.length) return;
  const m = SAFE(), S = R.symbol, sb = S.on && S.icon !== 'none' ? symbolBox(S) : null, f = sb ? { x: sb.x + sb.w / 2, y: sb.y + sb.h / 2 } : focus(R.art);
  const a = (R.small ? .45 : 1) * .3, ink = t.ink, u = Math.min(W, H) / 630;
  c.save(); c.strokeStyle = rgba(ink, a); c.fillStyle = rgba(ink, a * 2.2); c.lineWidth = u;
  const label = (R.details.label || [R.series || R.cat || 'Notes', 'No. ' + String((hash(R.title) % 90) + 10)].join('   ')).toUpperCase();
  for (const id of items) {
    if (pass === 'under' && id === 'glass' && sb) {
      const p = sb.w * .55; c.save(); c.fillStyle = rgba(ink, .06); c.strokeStyle = rgba(ink, .18); c.beginPath(); c.roundRect(sb.x - p, sb.y - p, sb.w + p * 2, sb.h + p * 2, p * .6); c.fill(); c.stroke(); c.restore();
    }
    if (pass !== 'over') continue;
    if (id === 'ticks' || id === 'corners') {
      if (id === 'ticks') { c.strokeRect(m, m, W - m * 2, H - m * 2); for (let x = m; x <= W - m; x += 12 * u) { const L = Math.round((x - m) / (12 * u)) % 5 ? 4 : 9; c.beginPath(); c.moveTo(x, m); c.lineTo(x, m + L * u); c.moveTo(x, H - m); c.lineTo(x, H - m - L * u); c.stroke(); } }
      else for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [m, H - m, 1, -1], [W - m, H - m, -1, -1]]) { c.beginPath(); c.moveTo(x, y + sy * 18 * u); c.lineTo(x, y); c.lineTo(x + sx * 18 * u, y); c.stroke(); }
    } else if (id === 'cross') {
      const L = (sb ? sb.w : 80) * 1.2; c.beginPath(); c.moveTo(f.x - L, f.y); c.lineTo(f.x + L, f.y); c.moveTo(f.x, f.y - L); c.lineTo(f.x, f.y + L); c.stroke();
      c.beginPath(); c.arc(f.x, f.y, L * .35, 0, 7); c.stroke();
    } else if (id === 'label') { mono(c, 11 * u); c.fillText(label, m * 1.6, m * 1.6); }
    else if (id === 'magazine') {
      mono(c, 10 * u); c.textAlign = 'left'; c.fillText((R.series || R.cat || 'Field notes').toUpperCase(), m * 1.6, m * 1.6);
      c.textAlign = 'right'; c.fillText('VOL. ' + String((hash(R.title) % 9) + 1).padStart(3, '0'), W - m * 1.6, m * 1.6);
      c.textAlign = 'center'; c.fillText(new Date().getFullYear() + '', W / 2, H - m * 1.6); c.textAlign = 'left';
    } else if (id === 'grid') {
      const side = R.art.side, g = 18 * u, x0 = side === 'right' ? m : side === 'left' ? W / 2 : m, x1 = side === 'right' ? W / 2 : W - m;
      const y0 = side === 'bottom' ? m : side === 'top' ? H / 2 : m, y1 = side === 'top' ? H - m : side === 'bottom' ? H / 2 : H - m;
      for (let x = x0 + g; x < x1; x += g) for (let y = y0 + g; y < y1; y += g) c.fillRect(x, y, u, u);
    } else if (id === 'rules') { for (const y of [m * 2.2, H - m * 2.2]) { c.beginPath(); c.moveTo(m, y); c.lineTo(W - m, y); c.stroke(); } }
    else if (id === 'halo' && sb) { c.save(); c.strokeStyle = rgba(t.acc, .4); c.shadowColor = t.acc; c.shadowBlur = 18; c.beginPath(); c.arc(f.x, f.y, sb.w * .85, 0, 7); c.stroke(); c.restore(); }
  }
  c.restore();
}

/* ---------- layouts: crossword and scrapbook in one click ---------- */
export function drawLayout(c, R, t, pass) {
  const Y = R.layout; if (!Y || Y.kind === 'none') return;
  if (Y.kind === 'scrapbook' && pass === 'under') {
    // a lace doily behind the first photo, or behind the middle when there is none
    // with no photo it sits on the far side, clear of the title
    const p = R.photos.find(q => q.on), cx = p ? p.x * W : W * .74, cy = p ? p.y * H : H / 2, rad = Math.min(W, H) * lerp(.22, .42, Y.size ?? .5);
    c.save(); c.fillStyle = '#fbfaf6'; c.shadowColor = 'rgba(0,0,0,.18)'; c.shadowBlur = 10; c.shadowOffsetY = 3;
    c.beginPath(); const n = 28; for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, rr = rad * (i % 2 ? .93 : 1); c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); } c.fill();
    c.shadowColor = 'transparent'; c.fillStyle = 'rgba(0,0,0,.07)';
    for (let ring = .35; ring < .9; ring += .14) for (let i = 0; i < 40 * ring; i++) { const a = i / (40 * ring) * Math.PI * 2; c.beginPath(); c.arc(cx + Math.cos(a) * rad * ring, cy + Math.sin(a) * rad * ring, rad * .025, 0, 7); c.fill(); }
    c.restore();
    return;
  }
  if (Y.kind !== 'crossword' || pass !== 'over') return;
  const words = (Y.quote || R.title).toUpperCase().replace(/[^A-Z0-9 ]/g, '').split(/\s+/).filter(Boolean), r = rng(hash(R.title) + 7);
  // lines of words with one empty cell between them; the grid widens until every word fits on a full row, so nothing is cut or lost
  const pack = n => { const L = []; for (const w of words) { const last = L[L.length - 1]; if (last && last.join(' ').length + 1 + w.length <= n - 2) last.push(w); else L.push([w]); } return L; };
  let cols = Math.max(Math.round(lerp(6, 18, Y.cols ?? .5)), Math.max(1, ...words.map(w => w.length)) + 2), lines = pack(cols);
  while (lines.length > Math.floor(H / (W / cols)) - 2 && cols < 40) lines = pack(++cols);
  const cw = W / cols, rows = Math.ceil(H / cw), lw = lerp(.5, 2.4, Y.line ?? .3), lastFull = Math.max(1, Math.floor(H / cw) - 1);
  // each line sits on its own spaced row, starting at a seeded column
  const placed = new Map(), step = Math.max(1, Math.floor((lastFull) / Math.max(1, lines.length)));
  lines.forEach((ws, i) => { const s = ws.join(' '), row = Math.min(lastFull, 1 + i * step), start = 1 + Math.floor(r() * Math.max(1, cols - s.length - 1)); [...s].forEach((ch, k) => { if (ch !== ' ') placed.set(row * cols + start + k, ch); }); });
  c.save();
  for (const [k, ch] of placed) {
    const x = (k % cols) * cw, y = Math.floor(k / cols) * cw;
    c.fillStyle = rgba(t.acc, lerp(.35, .85, Y.fill ?? .5)); c.fillRect(x, y, cw, cw);
    c.fillStyle = t.ink; c.font = `700 ${cw * .62}px Inter`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch, x + cw / 2, y + cw * .54);
  }
  c.strokeStyle = rgba(t.ink, .55); c.lineWidth = lw; c.beginPath();
  for (let i = 1; i < cols; i++) { c.moveTo(i * cw, 0); c.lineTo(i * cw, H); }
  for (let j = 1; j < rows; j++) { c.moveTo(0, j * cw); c.lineTo(W, j * cw); }
  c.stroke(); c.restore();
}

/* ---------- textures drawn by Slate: no licence questions, any size ---------- */
export const TEXTURES = { none: 'None', paper: 'Paper', kraft: 'Kraft', newsprint: 'Newsprint', card: 'Card', fibres: 'Fibres', riso: 'Riso grain', photocopy: 'Photocopy', folds: 'Folds', torn: 'Torn edge' };
const texCache = new Map();
function texture(kind, w, h, seed) {
  const key = [kind, w, h, seed].join('|'); if (texCache.has(key)) return texCache.get(key);
  if (texCache.size > 6) texCache.delete(texCache.keys().next().value);
  const cv = new OffscreenCanvas(w, h), x = cv.getContext('2d'), r = rng(seed), im = x.createImageData(w, h), d = im.data;
  const base = { paper: [240, 236, 226], kraft: [196, 160, 112], newsprint: [226, 222, 210], card: [246, 244, 238], fibres: [236, 230, 218], riso: [128, 128, 128], photocopy: [128, 128, 128], folds: [128, 128, 128], torn: [128, 128, 128] }[kind];
  const noise = { paper: 10, kraft: 22, newsprint: 16, card: 5, fibres: 8, riso: 70, photocopy: 40, folds: 6, torn: 0 }[kind];
  for (let i = 0; i < d.length; i += 4) { const n = (r() - .5) * noise; d[i] = base[0] + n; d[i + 1] = base[1] + n; d[i + 2] = base[2] + n; d[i + 3] = 255; }
  x.putImageData(im, 0, 0);
  if (kind === 'fibres' || kind === 'kraft') { x.strokeStyle = 'rgba(90,70,40,.12)'; x.lineWidth = .6; for (let i = 0; i < w * h / 900; i++) { const a = r() * 6.3, L = 4 + r() * 14, px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + 1) * L / 2, py + Math.sin(a + 1) * L / 2, px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke(); } }
  if (kind === 'photocopy') { x.fillStyle = 'rgba(0,0,0,.5)'; for (let i = 0; i < w * h / 1400; i++) x.fillRect(r() * w, r() * h, r() * 2.5, r() * 2.5); }
  if (kind === 'folds') for (const [x0, y0, x1, y1] of [[w / 2, 0, w / 2, h], [0, h / 2, w, h / 2]]) { const g = x.createLinearGradient(x0 === x1 ? x0 - 30 : 0, y0 === y1 ? y0 - 30 : 0, x0 === x1 ? x0 + 30 : 0, y0 === y1 ? y0 + 30 : 0); g.addColorStop(0, 'rgba(128,128,128,0)'); g.addColorStop(.48, 'rgba(70,70,70,.5)'); g.addColorStop(.52, 'rgba(230,230,230,.6)'); g.addColorStop(1, 'rgba(128,128,128,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  texCache.set(key, cv); return cv;
}
// pass 'under' draws right after the background (paper under everything), 'over' on top of the art
export function drawTexture(c, R, pass = 'over') {
  const X = R.texture; if (!X || X.kind === 'none' || (X.blend === 'under') !== (pass === 'under')) return;
  const cv = c.canvas, w = Math.min(cv.width, 1600), h = Math.round(cv.height * w / cv.width);
  if (X.kind === 'torn') {
    // torn paper strips along the top and bottom edges
    const r = rng(hash(R.title) + 3), m = Math.min(W, H) * lerp(.03, .1, X.amount);
    c.save(); c.fillStyle = '#f3efe6'; c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 8;
    for (const top of [true, false]) { c.beginPath(); c.moveTo(0, top ? 0 : H); for (let x = 0; x <= W; x += 8) c.lineTo(x, top ? m + r() * m * .5 : H - m - r() * m * .5); c.lineTo(W, top ? 0 : H); c.fill(); }
    c.restore(); return;
  }
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = X.amount; c.globalCompositeOperation = X.blend === 'under' ? 'multiply' : X.blend || 'multiply';
  c.drawImage(texture(X.kind, w, h, hash(R.title) % 997), 0, 0, cv.width, cv.height); c.restore();
}

/* ---------- stickers ---------- */
export const STICKERS = { 'star-gold': 'Gold star', 'star-silver': 'Silver star', 'star-flat': 'Flat star', sparkle: 'Sparkle', tape: 'Tape', clip: 'Paper clip', stamp: 'Stamp', circle: 'Hand circle', arrow: 'Hand arrow', heart: 'Heart' };
function star(c, R5, r5) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r5 : R5; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); }
export function stickerPath(c, kind, s, t) {
  // draws centred at 0,0 with size s; returns nothing
  const metal = (a, b) => { const g = c.createLinearGradient(-s, -s, s, s); g.addColorStop(0, a); g.addColorStop(.5, b); g.addColorStop(1, a); return g; };
  if (kind.startsWith('star')) { star(c, s, s * .45); c.fillStyle = kind === 'star-gold' ? metal('#b8860b', '#ffe08a') : kind === 'star-silver' ? metal('#8d939c', '#f2f4f7') : t.acc; c.fill(); }
  else if (kind === 'sparkle') { c.fillStyle = t.acc; sparkle(c, 0, 0, s); }
  else if (kind === 'tape') { c.fillStyle = 'rgba(236,226,190,.82)'; c.beginPath(); c.moveTo(-s * 1.4, -s * .32); for (let i = 0; i <= 6; i++) c.lineTo(-s * 1.4 + (i % 2) * 3, -s * .32 + i * s * .107); c.lineTo(s * 1.4, s * .32); for (let i = 0; i <= 6; i++) c.lineTo(s * 1.4 - (i % 2) * 3, s * .32 - i * s * .107); c.fill(); }
  else if (kind === 'clip') { c.strokeStyle = metal('#7d838c', '#e6e9ee'); c.lineWidth = s * .09; c.beginPath(); c.moveTo(-s * .2, s * .6); c.lineTo(-s * .2, -s * .6); c.arc(0, -s * .6, s * .2, Math.PI, 0); c.lineTo(s * .2, s * .8); c.arc(-s * .05, s * .8, s * .25, 0, Math.PI); c.lineTo(-s * .3, -s * .3); c.stroke(); }
  else if (kind === 'stamp') { c.strokeStyle = c.fillStyle = rgba(t.acc, .85); c.lineWidth = s * .06; c.beginPath(); c.arc(0, 0, s, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, s * .8, 0, 7); c.stroke(); c.font = `700 ${s * .32}px Inter`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('OK', 0, 0); }
  else if (kind === 'circle') { c.strokeStyle = t.acc; c.lineWidth = s * .07; c.lineCap = 'round'; c.beginPath(); c.ellipse(0, 0, s * 1.2, s * .8, -.1, .3, Math.PI * 2.15); c.stroke(); }
  else if (kind === 'arrow') { c.strokeStyle = t.acc; c.lineWidth = s * .07; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-s, s * .4); c.quadraticCurveTo(-s * .2, -s * .5, s, -s * .2); c.moveTo(s * .6, -s * .55); c.lineTo(s, -s * .2); c.lineTo(s * .55, s * .1); c.stroke(); }
  else if (kind === 'heart') { c.fillStyle = t.acc; c.beginPath(); c.moveTo(0, s * .8); c.bezierCurveTo(-s * 1.4, -s * .1, -s * .6, -s * 1.1, 0, -s * .4); c.bezierCurveTo(s * .6, -s * 1.1, s * 1.4, -s * .1, 0, s * .8); c.fill(); }
}
export const stickerBox = k => { const s = Math.min(W, H) * lerp(.03, .16, k.size); return { x: k.x * W - s * 1.4, y: k.y * H - s * 1.4, w: s * 2.8, h: s * 2.8, s }; };
export function drawStickers(c, R, t) {
  for (const k of R.stickers || []) {
    const b = stickerBox(k);
    c.save(); c.translate(k.x * W, k.y * H); c.rotate((k.rotate || 0) * Math.PI / 180);
    // stacked tight white drop-shadows read as a die-cut outline, for filled and line stickers alike
    const o = (b.s * .05).toFixed(1), f = [];
    if (k.outline) f.push(...Array(4).fill(`drop-shadow(0 0 ${o}px #fff)`));
    if (k.shadow) f.push(`drop-shadow(0 ${(b.s * .08).toFixed(1)}px ${(b.s * .2).toFixed(1)}px rgba(0,0,0,.35))`);
    if (f.length) c.filter = f.join(' ');
    stickerPath(c, k.kind, b.s, t);
    c.restore();
  }
}
// scatter many at once along the Decor rules
export function scatter(kind, n, where, R, rand = Math.random) {
  const out = [], spots = where === 'corners' ? [[.08, .1], [.92, .1], [.08, .9], [.92, .9]] : null;
  for (let i = 0; i < n; i++) {
    const [x, y] = spots ? spots[i % 4] : where === 'photo' && R.photos[0] ? [R.photos[0].x + Math.cos(i * 2.4) * .22, R.photos[0].y + Math.sin(i * 2.4) * .3] : [.05 + rand() * .9, .06 + rand() * .88];
    out.push({ kind, x: +x.toFixed(3), y: +y.toFixed(3), size: +(.25 + rand() * .25).toFixed(2), rotate: Math.round((rand() - .5) * 40), outline: false, shadow: true });
  }
  return out;
}
