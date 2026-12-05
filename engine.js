// Cover engine: draws a cover from a recipe. No DOM, no dependencies.
// render(ctx, recipe, assets, {scale, thumb}) — ctx is any 2D context sized W*scale x H*scale.
import { drawDecor, drawDetails, drawLayout, drawTexture, drawStickers } from './layers.js';
import { drawItems } from './items.js';
import { applyGL } from './gl.js';
export const BASE = 630;
export let W = 1200, H = BASE;
// Draw at any shape. The design space keeps its short side at BASE, so symbol, text and line weight
// are measured from the shorter side and look the same at 2400 × 1000 and 1080 × 1350.
// Returns the pixel scale: render with scale = setSize(w, h) for a w × h image.
export function setSize(w, h) { const k = Math.min(w, h) / BASE; W = w / k; H = h / k; return k; }

/* ---------- themes: bg, bg2 (field gradient), line (art), acc (highlight), ink (text) ---------- */
export const THEME_GROUPS = {
  Dark: {
    ink:      ['Ink',      '#08090a', '#151a18', '#8fe3bf', '#e4fff3', '#f1f5f2'],
    coral:    ['Coral',    '#07181b', '#10292d', '#ff5d5d', '#ffe1d6', '#f4efe9'],
    cobalt:   ['Cobalt',   '#040b2a', '#183ccb', '#cfe0ff', '#ffffff', '#ffffff'],
    field:    ['Field',    '#0c0f1f', '#272d58', '#86b6ff', '#ff9bd6', '#f1f3ff'],
    midnight: ['Midnight', '#05060d', '#11152b', '#7c86ff', '#c9ccff', '#e9eaff'],
    forest:   ['Forest',   '#06110c', '#11291c', '#7fd39a', '#e1f7c8', '#eef6ee'],
    plum:     ['Plum',     '#12061a', '#30103f', '#d68bff', '#ffd0f0', '#f6ecfb'],
  },
  Warm: {
    ember:    ['Ember',    '#5e2309', '#bd5a1c', '#ffb36b', '#ffe4c4', '#fff3e6'],
    signal:   ['Signal',   '#a8180f', '#e2452c', '#ffd5c9', '#ffffff', '#ffffff'],
    terra:    ['Terracotta','#f3e9dc', '#ead6c0', '#c2552d', '#3b1d10', '#2a160c', 1],
    sand:     ['Sand',     '#efe6d2', '#e2d2b0', '#9a6b2f', '#3f2a12', '#2b1d0d', 1],
    sepia:    ['Sepia',    '#2a1d12', '#4a3320', '#e3c28f', '#fff0d4', '#f6ead6'],
    ochre:    ['Ochre',    '#1b1408', '#3a2a0c', '#f2b632', '#fff1c7', '#fbf3df'],
    rose:     ['Rose',     '#2a0d12', '#5a1f2a', '#ff8fa3', '#ffe3e8', '#fff0f2'],
  },
  'Black & white': {
    monoB:    ['Mono black','#000000', '#121212', '#ffffff', '#ffffff', '#ffffff'],
    monoW:    ['Mono white','#ffffff', '#ececec', '#0a0a0a', '#000000', '#0a0a0a', 1],
    graphite: ['Graphite', '#1b1c1e', '#3a3c40', '#c9ccd1', '#ffffff', '#f2f3f5'],
    news:     ['Newsprint','#f1efe8', '#dedad0', '#262421', '#000000', '#1a1917', 1],
    noir:     ['Noir red', '#050505', '#161616', '#e9e9e9', '#ff3b30', '#ffffff'],
    darknet:  ['Darknet',  '#000000', '#0b0b0b', '#f2f2f2', '#e10600', '#ffffff'],
    drafting: ['Drafting blue', '#12346b', '#1b4183', '#dfe9ff', '#ffffff', '#ffffff'],
  },
  Light: {
    paper:    ['Paper',    '#f7f4ff', '#ffe7ef', '#5a58ef', '#ff5d8e', '#15162a', 1],
    sky:      ['Sky',      '#f4f8ff', '#d8e6ff', '#2f6bff', '#8a5cff', '#0f1a33', 1],
    mint:     ['Mint',     '#f1fbf6', '#d5f3e4', '#0f9a6a', '#0b5c40', '#0d2a1f', 1],
    lilac:    ['Lilac',    '#f6f1ff', '#e6dcff', '#7a4cff', '#ff6fb1', '#1d1235', 1],
    bone:     ['Bone',     '#f6f3ec', '#ece6d8', '#1f3a8a', '#d9472b', '#1b1d22', 1],
  },
};
export const THEMES = {};
for (const g of Object.values(THEME_GROUPS)) for (const [k, v] of Object.entries(g))
  THEMES[k] = { name: v[0], bg: v[1], bg2: v[2], line: v[3], acc: v[4], ink: v[5], light: !!v[6] };
export function themeOf(R) { return R.custom ? { ...THEMES[R.theme], ...R.custom } : THEMES[R.theme]; }

/* ---------- thin-line symbols (24 grid) ---------- */
export const ICONS = {
  none: '',
  key: 'M4 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 12h9M18 12v3M21 12v2',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5zM12 15v3',
  unlock: 'M7 11V8a5 5 0 0 1 9.6-2M5 11h14v10H5zM12 15v3',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9c-4.5-1-8-4-8-9V6z',
  check: 'M12 3l8 3v6c0 5-3.5 8-8 9c-4.5-1-8-4-8-9V6zM8.5 12l2.5 2.5 4.5-5',
  chain: 'M10 14l-2.5 2.5a3.2 3.2 0 0 1-4.5-4.5l3-3a3.2 3.2 0 0 1 4.5 0M14 10l2.5-2.5a3.2 3.2 0 0 1 4.5 4.5l-3 3a3.2 3.2 0 0 1-4.5 0M9.5 14.5l5-5',
  hook: 'M14 3v11a5 5 0 1 1-10 0M4 14l2.5-2.5',
  eye: 'M2 12s4-7 10-7s10 7 10 7s-4 7-10 7S2 12 2 12zM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  hash: 'M10 3L8 21M16 3l-2 18M4 9h17M3 15h17',
  seal: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 7l1.5 3.2 3.5.5-2.5 2.4.6 3.4-3.1-1.6-3.1 1.6.6-3.4-2.5-2.4 3.5-.5z',
  wall: 'M3 5h18v14H3zM3 10h18M3 14.5h18M9 5v5M15 5v5M6 10v4.5M12 10v4.5M18 10v4.5M9 14.5V19M15 14.5V19',
  bug: 'M8 9a4 4 0 0 1 8 0v5a4 4 0 0 1-8 0zM12 9v9M8 12H4M20 12h-4M8 16l-3 2M16 16l3 2M8 9L5 6M16 9l3-3M10 5L9 3M14 5l1-2',
  cloud: 'M7 18a4 4 0 0 1-.5-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9z',
  terminal: 'M3 5h18v14H3zM7 10l3 2-3 2M12 15h5',
  finger: 'M7 20c1-2 1.5-4.5 1.5-8a3.5 3.5 0 0 1 7 0c0 1.5 0 3-.3 4.5M12 12c0 3-.5 6-2 8.5M4.5 16c.6-1.5.9-2.8.9-4a6.6 6.6 0 0 1 12.2-3.5M18.6 15c-.2 1.6-.6 3-1.2 4.5',
  wifi: 'M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 19.5h.01',
  user: 'M12 12a4 4 0 1 0 0-8a4 4 0 1 0 0 8M4 21a8 8 0 0 1 16 0',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  chip: 'M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4',
  globe: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18',
  alert: 'M12 3l10 18H2zM12 10v5M12 18h.01',
  door: 'M6 21V4h12v17M3 21h18M14 12h.01',
};

/* ---------- fonts (all shipped by the site) ---------- */
export const FONTS = {
  'Cormorant': { file: 'cormorant-garamond-latin.woff2', w: '600' },
  'EB Garamond': { file: 'eb-garamond-latin-600-normal.woff2', w: '600' },
  'GFS Didot': { file: 'gfs-didot-latin-400-normal.woff2', w: '400' },
  'Inter': { file: 'inter-latin-wght-normal.woff2', w: '600' },
  'Inter Tight': { file: 'inter-tight-latin-600-normal.woff2', w: '600' },
  'Adventor': { file: 'adventor-latin-bold.woff2', w: '700' },
  'JetBrains Mono': { file: 'jetbrains-mono-latin.woff2', w: '500' },
  'Special Elite': { file: 'special-elite-latin.woff2', w: '400' },
  'Pinyon Script': { file: 'pinyon-script-latin.woff2', w: '400' },
  'Homemade Apple': { file: 'homemade-apple-latin.woff2', w: '400' },
  'Press Start 2P': { file: 'press-start-2p-latin.woff2', w: '400' },
};

/* ---------- helpers ---------- */
export function hash(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
export const rgba = (h, a) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
function layer(scale) { const c = new OffscreenCanvas(Math.ceil(W * scale), Math.ceil(H * scale)); const x = c.getContext('2d'); x.scale(scale, scale); return [c, x]; }
export function focus(A) { return { x: A.side === 'left' ? W * .3 : A.side === 'right' ? W * .7 : W * .5, y: A.side === 'top' ? H * .32 : A.side === 'bottom' ? H * .68 : H * .5 }; }

/* ---------- art styles: draw(c, r, A, t) in 1200x630 space ---------- */
export const STYLE_GROUPS = {
  Lines: ['contours', 'fan', 'ribbon', 'waves', 'stripes', 'spiral'],
  Shapes: ['ring', 'orbit', 'band', 'blob', 'fluid', 'concentric'],
  Patterns: ['burst', 'warp', 'pattern', 'grid', 'dots', 'isometric'],
  Networks: ['constellation', 'circuit', 'terrain'],
  Gradients: ['bars', 'mesh', 'plain'],
  // candidates from the December research; keep or drop after trying them
  New: ['truchet', 'voronoi', 'woodcut', 'halftone', 'dithergrad'],
};
export const STYLE_NAMES = { contours: 'Contours', fan: 'Fan', ribbon: 'Ribbon', waves: 'Waves', stripes: 'Stripes', spiral: 'Spiral', ring: 'Ring', orbit: 'Orbit', band: 'Band', blob: 'Blob', fluid: 'Fluid', concentric: 'Concentric', burst: 'Burst', warp: 'Warp', pattern: 'Pattern', grid: 'Grid', dots: 'Dots', isometric: 'Isometric', constellation: 'Constellation', circuit: 'Circuit', terrain: 'Terrain', mesh: 'Mesh', plain: 'Plain', bars: 'Bars', truchet: 'Truchet', voronoi: 'Cells', woodcut: 'Woodcut', halftone: 'Halftone field', dithergrad: 'Dither gradient' };

const lw = (A, a, b) => lerp(a, b, A.weight);
const cnt = (A, a, b) => Math.round(lerp(a, b, A.density));

export const STYLES = {
  // quarter-circle tiles that read as one network; brighter near the focus
  truchet(c, r, A, t) {
    const s = lerp(90, 28, A.density), f = focus(A), reach = Math.hypot(W, H) * .6; c.lineCap = 'round';
    for (let y = 0; y < H + s; y += s) for (let x = 0; x < W + s; x += s) {
      const d = Math.hypot(x - f.x, y - f.y) / reach; c.strokeStyle = rgba(d < .2 ? t.acc : t.line, clamp(1 - d) * .9); c.lineWidth = lerp(1, 5, A.weight);
      c.beginPath(); if (r() < .5) { c.arc(x, y, s / 2, 0, Math.PI / 2); c.moveTo(x + s / 2, y + s); c.arc(x + s, y + s, s / 2, Math.PI, Math.PI * 1.5); }
      else { c.arc(x + s, y, s / 2, Math.PI / 2, Math.PI); c.moveTo(x + s / 2, y); c.arc(x, y + s, s / 2, -Math.PI / 2, 0); } c.stroke();
    }
  },
  // Voronoi cells: each pixel block takes its nearest seed, edges drawn where the nearest seed changes
  voronoi(c, r, A, t) {
    const n = cnt(A, 14, 70), f = focus(A), pts = [...Array(n)].map(() => { const a = r() * 6.28, d = r() ** .7 * Math.max(W, H) * .7; return [f.x + Math.cos(a) * d, f.y + Math.sin(a) * d * .7]; });
    const g = 6, near = (x, y) => { let b = 0, bd = Infinity; pts.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
    c.fillStyle = rgba(t.line, .8);
    for (let y = 0; y < H; y += g) for (let x = 0; x < W; x += g) { const k = near(x, y); if (near(x + g, y) !== k || near(x, y + g) !== k) { const d = Math.hypot(x - f.x, y - f.y) / W; c.globalAlpha = clamp(1.1 - d * 1.4); c.fillRect(x, y, lerp(1, 3, A.weight), lerp(1, 3, A.weight)); } }
    c.globalAlpha = 1; c.fillStyle = t.acc; for (const [x, y] of pts.slice(0, 6)) { c.beginPath(); c.arc(x, y, 2.5, 0, 7); c.fill(); }
  },
  // woodcut: parallel lines that swell and thin over a hidden shape, like an engraving
  woodcut(c, r, A, t) {
    const gap = lerp(16, 6, A.density), f = focus(A), R0 = Math.min(W, H) * lerp(.25, .42, r());
    for (let y = -gap; y < H + gap; y += gap) {
      c.beginPath();
      for (let x = 0; x <= W; x += 4) { const d = Math.hypot(x - f.x, (y - f.y) * 1.2) / R0, bulge = d < 1 ? Math.cos(d * Math.PI / 2) : 0, yy = y + Math.sin(x * .01 + y * .05) * 2 - bulge * gap * 4.5; x ? c.lineTo(x, yy) : c.moveTo(x, yy); }
      c.strokeStyle = rgba(t.line, .8); c.lineWidth = lerp(.6, 2.2, A.weight); c.stroke();
    }
  },
  // halftone dots that grow along a curve
  halftone(c, r, A, t) {
    const gap = lerp(26, 10, A.density), ph = r() * 6, amp = H * lerp(.15, .3, r()), mid = H * .5;
    for (let y = gap / 2; y < H; y += gap) for (let x = gap / 2; x < W; x += gap) {
      const cy = mid + Math.sin(x / W * Math.PI * 2 + ph) * amp, d = Math.abs(y - cy) / (H * .45), s = (1 - d) * gap * lerp(.3, .6, A.weight);
      if (s > .3) { c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = rgba(d < .12 ? t.acc : t.line, .9); c.fill(); }
    }
  },
  // a gradient built from ordered dither dots instead of smooth colour
  dithergrad(c, r, A, t) {
    const px = Math.round(lerp(8, 3, A.density)), f = focus(A), B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], reach = Math.hypot(W, H) * lerp(.4, .7, A.weight);
    c.fillStyle = t.line;
    for (let y = 0, j = 0; y < H; y += px, j++) for (let x = 0, i = 0; x < W; x += px, i++) { const v = 1 - Math.hypot(x - f.x, y - f.y) / reach; if (v > (B[(j % 4) * 4 + (i % 4)] + .5) / 16) c.fillRect(x, y, px - 1, px - 1); }
  },
  contours(c, r, A, t) {
    const n = cnt(A, 10, 46), ph = [r() * 6, r() * 6, r() * 6], amp = lerp(18, 60, r());
    for (let i = 0; i < n; i++) {
      c.beginPath();
      for (let x = -20; x <= W + 20; x += 10) {
        const y = H * .06 + i * (H * .88 / n) + Math.sin(x / 170 + i * .28 + ph[0]) * amp + Math.sin(x / 63 + i * .5 + ph[1]) * amp * .25 + Math.sin(x / 300 + ph[2]) * amp * .8;
        x < 0 ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.strokeStyle = rgba(t.line, .35 + .6 * Math.sin(i / n * Math.PI)); c.lineWidth = lw(A, .8, 3.4); c.stroke();
    }
  },
  fan(c, r, A, t) {
    const right = A.side !== 'left', bx = right ? W * lerp(.78, .9, r()) : W * lerp(.1, .22, r());
    c.fillStyle = t.line; right ? c.fillRect(bx, 0, W - bx, H) : c.fillRect(0, 0, bx, H);
    const oy = H * lerp(.3, .7, r()), n = cnt(A, 10, 50);
    for (let i = 0; i < n; i++) {
      const ty = lerp(-H * .25, H * 1.25, i / (n - 1)), tx = right ? bx - W * .75 : bx + W * .75;
      c.beginPath(); c.moveTo(bx, oy); c.bezierCurveTo(lerp(bx, tx, .5), oy, lerp(bx, tx, .55), ty, tx, ty);
      c.strokeStyle = rgba(t.line, .6); c.lineWidth = lw(A, .7, 2.6); c.stroke();
    }
  },
  ribbon(c, r, A, t) {
    const n = cnt(A, 6, 34), y0 = H * lerp(.15, .85, r()), y1 = H * lerp(.1, .9, r()), bend = lerp(-.45, .45, r());
    const g = c.createLinearGradient(0, 0, W, 0); g.addColorStop(0, rgba(t.line, .15)); g.addColorStop(.4, t.line); g.addColorStop(1, t.acc);
    for (let i = 0; i < n; i++) {
      const o = (i - n / 2) * lerp(5, 15, A.weight * .7 + .3);
      c.beginPath(); c.moveTo(-10, y0 + o); c.bezierCurveTo(W * .35, y0 + o + H * bend, W * .65, y1 + o - H * bend, W + 10, y1 + o * 1.7);
      c.strokeStyle = g; c.lineWidth = lw(A, .8, 3.2); c.stroke();
    }
  },
  waves(c, r, A, t) {
    const n = cnt(A, 3, 9);
    for (let i = 0; i < n; i++) {
      const base = H * (.35 + i * .65 / n), amp = lerp(14, 50, r()), f = lerp(1.2, 3, r()), ph = r() * 6;
      c.beginPath(); c.moveTo(0, H);
      for (let x = 0; x <= W; x += 10) c.lineTo(x, base + Math.sin(x / W * Math.PI * f + ph) * amp);
      c.lineTo(W, H); c.closePath();
      c.fillStyle = rgba(i === n - 1 ? t.acc : t.line, lerp(.12, .7, (i + 1) / n) * lerp(.6, 1, A.weight)); c.fill();
    }
  },
  stripes(c, r, A, t) {
    const n = cnt(A, 6, 40), ang = lerp(-.9, .9, r()), gap = W * 2 / n;
    c.save(); c.translate(W / 2, H / 2); c.rotate(ang);
    for (let i = 0; i < n; i++) { const x = -W + i * gap; c.fillStyle = rgba(i % 7 === 3 ? t.acc : t.line, .75); c.fillRect(x, -W, gap * lerp(.06, .5, A.weight), W * 2); }
    c.restore();
  },
  spiral(c, r, A, t) {
    const f = focus(A), turns = lerp(4, 14, A.density), arms = 1 + Math.floor(r() * 3);
    for (let k = 0; k < arms; k++) {
      c.beginPath();
      for (let a = 0; a < turns * Math.PI * 2; a += .05) { const R = 6 + a * lerp(4, 9, r() * .2 + .4); const x = f.x + Math.cos(a + k * Math.PI * 2 / arms) * R, y = f.y + Math.sin(a + k * Math.PI * 2 / arms) * R * .9; a ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.strokeStyle = rgba(t.line, .7); c.lineWidth = lw(A, .8, 3); c.stroke();
    }
  },
  ring(c, r, A, t) {
    const f = focus(A), R = lerp(120, 230, r());
    c.shadowColor = t.line; c.shadowBlur = 40 * A.glow + 4;
    c.beginPath(); c.arc(f.x, f.y, R, 0, Math.PI * 2); c.strokeStyle = t.acc; c.lineWidth = lw(A, 2, 10); c.stroke();
    c.shadowBlur = 0;
    for (let i = 1, k = cnt(A, 1, 8); i <= k; i++) { c.beginPath(); c.arc(f.x, f.y, R + i * 44, 0, Math.PI * 2); c.strokeStyle = rgba(t.line, .32 - i * .03); c.lineWidth = 1; c.stroke(); }
  },
  orbit(c, r, A, t) {
    const f = focus(A), n = cnt(A, 3, 12), tilt = lerp(-.6, .6, r());
    for (let i = 0; i < n; i++) {
      const rx = 80 + i * lerp(28, 40, r()), ry = rx * lerp(.25, .45, r());
      c.beginPath(); c.ellipse(f.x, f.y, rx, ry, tilt + i * .06, 0, Math.PI * 2); c.strokeStyle = rgba(t.line, .65); c.lineWidth = lw(A, .8, 2.6); c.stroke();
      const a = r() * Math.PI * 2, px = f.x + Math.cos(a) * rx * Math.cos(tilt) - Math.sin(a) * ry * Math.sin(tilt), py = f.y + Math.cos(a) * rx * Math.sin(tilt) + Math.sin(a) * ry * Math.cos(tilt);
      c.beginPath(); c.arc(px, py, lerp(3, 8, r()), 0, 7); c.fillStyle = i % 3 ? t.line : t.acc; c.fill();
    }
  },
  band(c, r, A, t) {
    const a = lerp(-.55, -.18, r()), w = lerp(80, 280, A.density);
    c.save(); c.translate(W * .55, H * .5); c.rotate(a);
    const g = c.createLinearGradient(-W, 0, W, 0); g.addColorStop(0, rgba(t.line, 0)); g.addColorStop(.5, t.line); g.addColorStop(1, t.acc);
    c.fillStyle = g; c.fillRect(-W, -w / 2, W * 2, w);
    c.globalAlpha = .5; c.fillRect(-W, w / 2 + 26, W * 2, lerp(6, 34, A.weight)); c.restore();
  },
  blob(c, r, A, t) {
    const f = focus(A), n = 3 + cnt(A, 0, 3);
    for (let k = n; k > 0; k--) {
      const R = lerp(90, 260, k / n), pts = 8, off = [...Array(pts)].map(() => lerp(.75, 1.2, r()));
      c.beginPath();
      for (let i = 0; i <= pts; i++) {
        const a0 = (i % pts) / pts * Math.PI * 2, a1 = ((i + .5) % pts) / pts * Math.PI * 2, R0 = R * off[i % pts];
        const x = f.x + Math.cos(a0) * R0, y = f.y + Math.sin(a0) * R0 * .85;
        if (!i) c.moveTo(x, y); else c.quadraticCurveTo(f.x + Math.cos(a1 - Math.PI / pts) * R0 * 1.12, f.y + Math.sin(a1 - Math.PI / pts) * R0 * .95, x, y);
      }
      const g = c.createRadialGradient(f.x - R * .3, f.y - R * .3, 0, f.x, f.y, R * 1.2); g.addColorStop(0, rgba(t.acc, .9)); g.addColorStop(1, rgba(t.line, lerp(.25, .8, A.weight)));
      c.fillStyle = g; c.globalAlpha = .55; c.fill(); c.globalAlpha = 1;
    }
  },
  fluid(c, r, A, t) {
    const right = A.side !== 'left';
    for (let L = 0; L < 3; L++) {
      const x0 = right ? W * lerp(.35, .6, r()) + L * 60 : W * lerp(.4, .65, r()) - L * 60;
      c.beginPath();
      if (right) { c.moveTo(W, -10); c.lineTo(x0, -10); c.bezierCurveTo(x0 - 160 + r() * 120, H * .35, x0 + 220 * r(), H * .6, x0 + 60 - r() * 200, H + 10); c.lineTo(W, H + 10); }
      else { c.moveTo(0, -10); c.lineTo(x0, -10); c.bezierCurveTo(x0 + 160 - r() * 120, H * .35, x0 - 220 * r(), H * .6, x0 - 60 + r() * 200, H + 10); c.lineTo(0, H + 10); }
      const g = c.createLinearGradient(x0 - 200, 0, x0 + 400, H); g.addColorStop(0, rgba(t.line, .35 + L * .2)); g.addColorStop(1, rgba(t.acc, .15 + L * .25));
      c.fillStyle = g; c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 40; c.fill();
    }
    c.shadowBlur = 0;
  },
  concentric(c, r, A, t) {
    const f = focus(A), n = cnt(A, 5, 22), rot = lerp(0, .5, r()), round = r() < .5;
    for (let i = n; i > 0; i--) {
      const s = i * lerp(18, 30, A.weight * .5 + .25);
      c.save(); c.translate(f.x, f.y); c.rotate(rot * i / n);
      c.beginPath(); round ? c.roundRect(-s, -s, s * 2, s * 2, s * .25) : c.rect(-s, -s, s * 2, s * 2);
      c.strokeStyle = rgba(i === 3 ? t.acc : t.line, .7); c.lineWidth = lw(A, .8, 2.4); c.stroke(); c.restore();
    }
  },
  burst(c, r, A, t) {
    const f = focus(A), n = cnt(A, 12, 44), rows = 9;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + r() * .05;
      for (let k = 1; k <= rows; k++) {
        const d = 50 + k * k * 9 + r() * 10, x = f.x + Math.cos(a) * d, y = f.y + Math.sin(a) * d, z = lerp(5, 14, A.weight) * (.5 + k / rows);
        c.save(); c.translate(x, y); c.rotate(a + Math.PI * .75);
        c.strokeStyle = rgba(k < 3 ? t.acc : t.line, .9); c.lineWidth = z * .35;
        c.beginPath(); c.moveTo(-z, 0); c.lineTo(0, 0); c.lineTo(0, z); c.stroke(); c.restore();
      }
    }
  },
  warp(c, r, A, t) {
    const f = focus(A), n = cnt(A, 8, 28), pull = lerp(.4, .95, r());
    const P = (x, y) => { const dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy) / 420, k = 1 + pull * Math.exp(-d * d * 2); return [f.x + dx * k, f.y + dy * k]; };
    c.strokeStyle = rgba(t.line, .75); c.lineWidth = lw(A, .7, 2.4);
    for (let i = 0; i <= n; i++) for (const vert of [0, 1]) {
      c.beginPath();
      for (let j = 0; j <= 60; j++) { const u = i / n, v = j / 60; const [x, y] = vert ? P(u * W, v * H) : P(v * W, u * H); j ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke();
    }
  },
  pattern(c, r, A, t) {
    const gap = lerp(110, 46, A.density), path = new Path2D(ICONS[A.patternIcon] || ICONS.lock), f = focus(A);
    for (let y = gap / 2; y < H; y += gap) for (let x = gap / 2; x < W; x += gap) {
      if (Math.hypot(x - f.x, y - f.y) < 140) continue;
      c.save(); c.translate(x - 9, y - 9); c.scale(.75, .75); c.strokeStyle = rgba(r() < .1 ? t.acc : t.line, r() < .1 ? 1 : .6); c.lineWidth = lerp(1.2, 2.8, A.weight); c.lineCap = c.lineJoin = 'round'; c.stroke(path); c.restore();
    }
  },
  grid(c, r, A, t) {
    const sz = lerp(48, 20, A.density);
    for (let y = 0; y < H; y += sz) for (let x = 0; x < W; x += sz) {
      const v = r(); if (v < .55) continue;
      c.fillStyle = rgba(v > .97 ? t.acc : t.line, (v - .55) * lerp(.6, 1.8, A.weight));
      c.fillRect(x + 2, y + 2, sz - 4, sz - 4);
    }
  },
  dots(c, r, A, t) {
    const gap = lerp(30, 12, A.density), f = focus(A), reach = W * lerp(.5, .9, r());
    for (let y = gap / 2; y < H; y += gap) for (let x = gap / 2; x < W; x += gap) {
      const d = Math.hypot(x - f.x, y - f.y) / reach, s = (1 - d) * gap * lerp(.25, .55, A.weight);
      if (s <= .3) continue; c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = rgba(d < .15 ? t.acc : t.line, .85); c.fill();
    }
  },
  isometric(c, r, A, t) {
    const s = lerp(70, 30, A.density), h = s * .577;
    c.strokeStyle = rgba(t.line, .45); c.lineWidth = lw(A, .6, 1.8);
    for (let k = -40; k < 80; k++) {
      c.beginPath(); c.moveTo(k * s, 0); c.lineTo(k * s - H * 1.732, H); c.stroke();
      c.beginPath(); c.moveTo(k * s, 0); c.lineTo(k * s + H * 1.732, H); c.stroke();
    }
    for (let i = 0; i < 6; i++) { // a few raised cubes
      const cx = Math.round(r() * W / s) * s, cy = Math.round(r() * H / (h * 2)) * h * 2, z = s;
      const top = [[cx, cy - z], [cx + s, cy - z + h], [cx, cy - z + 2 * h], [cx - s, cy - z + h]];
      c.beginPath(); top.forEach(([x, y], j) => j ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fillStyle = rgba(i ? t.line : t.acc, .55); c.fill();
      c.beginPath(); c.moveTo(cx - s, cy - z + h); c.lineTo(cx - s, cy + h); c.lineTo(cx, cy + 2 * h); c.lineTo(cx, cy - z + 2 * h); c.closePath(); c.fillStyle = rgba(t.line, .25); c.fill();
      c.beginPath(); c.moveTo(cx + s, cy - z + h); c.lineTo(cx + s, cy + h); c.lineTo(cx, cy + 2 * h); c.lineTo(cx, cy - z + 2 * h); c.closePath(); c.fillStyle = rgba(t.line, .12); c.fill();
    }
  },
  constellation(c, r, A, t) {
    const n = cnt(A, 18, 90), pts = [...Array(n)].map(() => [r() * W, r() * H, r()]);
    const maxD = lerp(170, 110, A.density);
    c.lineWidth = lw(A, .6, 1.8);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); if (d > maxD) continue;
      c.strokeStyle = rgba(t.line, .55 * (1 - d / maxD)); c.beginPath(); c.moveTo(pts[i][0], pts[i][1]); c.lineTo(pts[j][0], pts[j][1]); c.stroke();
    }
    for (const [x, y, v] of pts) { c.beginPath(); c.arc(x, y, v > .93 ? 5 : 2.2, 0, 7); c.fillStyle = v > .93 ? t.acc : t.line; c.fill(); }
  },
  circuit(c, r, A, t) {
    const g = lerp(44, 22, A.density), n = cnt(A, 14, 60);
    c.lineWidth = lw(A, 1, 3); c.lineCap = 'round';
    for (let k = 0; k < n; k++) {
      let x = Math.round(r() * W / g) * g, y = Math.round(r() * H / g) * g, dir = Math.floor(r() * 4);
      c.beginPath(); c.moveTo(x, y); c.strokeStyle = rgba(k % 9 ? t.line : t.acc, .7);
      for (let s = 0, L = 3 + Math.floor(r() * 8); s < L; s++) {
        if (r() < .35) dir = (dir + (r() < .5 ? 1 : 3)) % 4;
        x += [g, 0, -g, 0][dir]; y += [0, g, 0, -g][dir]; c.lineTo(x, y);
      }
      c.stroke(); c.beginPath(); c.arc(x, y, 4, 0, 7); c.fillStyle = c.strokeStyle; c.fill();
    }
  },
  terrain(c, r, A, t) {
    const cols = cnt(A, 8, 26), rows = Math.round(cols * .55), cw = W / cols, ch = H / rows;
    const P = [...Array((rows + 1) * (cols + 1))].map((_, i) => [(i % (cols + 1)) * cw + (r() - .5) * cw * .8, Math.floor(i / (cols + 1)) * ch + (r() - .5) * ch * .8]);
    const at = (i, j) => P[j * (cols + 1) + i];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) for (const tri of [[at(i, j), at(i + 1, j), at(i, j + 1)], [at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]]) {
      c.beginPath(); c.moveTo(...tri[0]); c.lineTo(...tri[1]); c.lineTo(...tri[2]); c.closePath();
      const v = r(); c.fillStyle = rgba(v > .96 ? t.acc : t.line, v * lerp(.12, .4, A.weight)); c.fill();
      c.strokeStyle = rgba(t.line, .18); c.lineWidth = .8; c.stroke();
    }
  },
  mesh(c, r, A, t) {
    const n = cnt(A, 3, 7);
    c.filter = `blur(${lerp(60, 120, 1 - A.weight)}px)`;
    for (let i = 0; i < n; i++) { c.beginPath(); c.arc(r() * W, r() * H, lerp(150, 340, r()), 0, 7); c.fillStyle = rgba([t.line, t.acc, t.bg2][i % 3], .85); c.fill(); }
    c.filter = 'none';
  },
  plain() {},
  // after gradientool: gradient bars shaped by a curve, with relief (shadow, depth, seams)
  bars(c, r, A, t) {
    const n = cnt(A, 6, 30), shape = A.barShape || 'pyramid', lay = A.barLayout || 'linear', peaks = A.peaks || 2, ph = r() * 6, minD = A.minDepth ?? .2;
    const noise = [...Array(n)].map(() => r());
    const hgt = u => { let v;
      if (shape === 'pyramid') v = 1 - Math.abs(2 * u - 1); else if (shape === 'v') v = Math.abs(2 * u - 1);
      else if (shape === 'wave') v = .5 + .5 * Math.sin(u * peaks * Math.PI * 2 + ph); else v = noise[Math.round(u * (n - 1))];
      return clamp(minD + (1 - minD) * v ** lerp(.6, 2.2, A.weight)); };
    const gap = (A.gap ?? 0) * 8, relief = A.relief ?? .6;
    const grad = (x0, y0, x1, y1) => { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, t.acc); g.addColorStop(.45, t.line); g.addColorStop(1, rgba(t.line, 0)); return g; };
    if (lay === 'linear') {
      const bw = W / n;
      for (let i = 0; i < n; i++) {
        const h = hgt(i / (n - 1)) * H, x = i * bw;
        c.fillStyle = grad(0, H, 0, H - h); c.fillRect(x + gap / 2, H - h, bw - gap, h);
        if (relief) {
          const s = c.createLinearGradient(x, 0, x + bw, 0); s.addColorStop(0, `rgba(0,0,0,${.35 * relief})`); s.addColorStop(.3, 'rgba(0,0,0,0)'); s.addColorStop(1, `rgba(0,0,0,${.15 * relief})`); c.fillStyle = s; c.fillRect(x + gap / 2, H - h, bw - gap, h);
          const top = c.createLinearGradient(0, H - h, 0, H - h + 60); top.addColorStop(0, `rgba(0,0,0,${.45 * relief})`); top.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = top; c.fillRect(x + gap / 2, H - h, bw - gap, 60);
        }
      }
    } else {
      const f = focus(A), R0 = lerp(30, 120, A.inner ?? .3);
      for (let i = 0; i < n; i++) {
        const u = i / n;
        if (lay === 'radial') {
          const h = hgt(Math.abs(((u + .25) % 1) * 2 - 1)) * W * .55, a0 = u * Math.PI * 2, a1 = a0 + Math.PI * 2 / n - gap * .004;
          c.beginPath(); c.arc(f.x, f.y, R0, a0, a1); c.arc(f.x, f.y, R0 + h, a1, a0, true); c.closePath();
          const g = c.createRadialGradient(f.x, f.y, R0, f.x, f.y, R0 + h); g.addColorStop(0, t.acc); g.addColorStop(.5, t.line); g.addColorStop(1, rgba(t.line, 0)); c.fillStyle = g; c.fill();
          if (relief) { c.strokeStyle = `rgba(0,0,0,${.4 * relief})`; c.lineWidth = 1.5; c.stroke(); }
        } else {
          const rad = R0 + i * (W * .5 / n), th = W * .5 / n - gap;
          c.beginPath(); c.arc(f.x, f.y, rad + th / 2, 0, 7); c.strokeStyle = rgba(i % 2 ? t.line : t.acc, hgt(i / (n - 1))); c.lineWidth = Math.max(1, th); c.stroke();
        }
      }
    }
  },
};

/* ---------- photo treatments (cached per photo + params) ---------- */
export const TREATMENTS = ['original', 'mono', 'noir', 'warm', 'duotone', 'tritone', 'threshold', 'posterize', 'bayer', 'atkinson', 'halftone', 'lines', 'pixel', 'riso', 'glitch', 'ascii', 'soft', 'crt', 'crosshatch', 'contour', 'pixelsort', 'vhs', 'screen', 'blueprint', 'film'];
export const TREAT_NAMES = { blueprint: 'Blueprint', film: 'Film streaks', original: 'Original', mono: 'Mono', noir: 'Noir', warm: 'Warm film', duotone: 'Duotone', tritone: 'Tritone', threshold: '1-bit', posterize: 'Posterize', bayer: 'Dither', atkinson: 'Atkinson', halftone: 'Halftone', lines: 'Line screen', pixel: 'Pixel', riso: 'Riso', glitch: 'Glitch', ascii: 'ASCII', soft: 'Soft blur', crt: 'CRT', crosshatch: 'Crosshatch', contour: 'Contour', pixelsort: 'Pixel sort', vhs: 'VHS', screen: 'Screenprint' };
const BAYER8 = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
const cache = new Map();

// returns a canvas of the photo at size w x h, treated
// One tone curve for the cover and for photos, built like Lightroom's light panel. Brightness bends the midtones
// (a gamma, so pure black and white stay put), contrast is an S-curve around the middle, highlights and shadows
// each move one end only, fade lifts the blacks and lowers the whites. Returns 256 values, or null when nothing is set
export function toneCurve(A) {
  const b = A.bright || 0, c = A.contrast || 0, hl = A.highlights || 0, sh = A.shadows || 0, fd = A.fade || 0;
  if (!b && !c && !hl && !sh && !fd) return null;
  const out = new Float32Array(256), g = 2 ** (-b * 1.3), p = 2 ** (c * 1.4), ss = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
  for (let i = 0; i < 256; i++) {
    let x = (i / 255) ** g;
    x = x < .5 ? .5 * (2 * x) ** p : 1 - .5 * (2 - 2 * x) ** p;
    const wh = ss(.4, 1, x), ws = 1 - ss(0, .6, x);
    x += hl * .35 * wh * (hl > 0 ? 1 - x : x);
    x += sh * .35 * ws * (sh > 0 ? 1 - x : x);
    x = fd * .14 + x * (1 - fd * .26);
    out[i] = clamp(x);
  }
  return out;
}
// the whole picture: the curve on each channel, warmth moves red against blue most in the midtones, then saturation
export function adjustPixels(d, A) {
  const curve = toneCurve(A), wm = (A.warm || 0) * 22, sat = 1 + (A.sat || 0);
  if (!curve && !wm && sat === 1) return false;
  const lut = new Uint8ClampedArray(256), rl = new Uint8ClampedArray(256), bl = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) { const v = curve ? curve[i] * 255 : i, m = 1 - Math.abs(v / 127.5 - 1) * .5; lut[i] = v; rl[i] = v + wm * m; bl[i] = v - wm * m; }
  for (let i = 0; i < d.length; i += 4) {
    let r = rl[d[i]], g = lut[d[i + 1]], b = bl[d[i + 2]];
    if (sat !== 1) { const L = r * .2126 + g * .7152 + b * .0722; r = L + (r - L) * sat; g = L + (g - L) * sat; b = L + (b - L) * sat; }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  return true;
}
export function treated(bmp, P, t, w, h) {
  w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h));
  const key = [P.id, P.treat, P.amount, P.contrast, P.bright, P.highlights, P.shadows, P.fade, P.warm, P.invert, P.flip, P.sat, P.bw, P.cz, P.cx, P.cy, t.bg, t.line, t.acc, w, h].join('|');
  if (!P.nocache && cache.has(key)) return cache.get(key);
  if (cache.size > 40) cache.delete(cache.keys().next().value);
  const cv = new OffscreenCanvas(w, h), x = cv.getContext('2d', { willReadFrequently: true });
  // crop: zoom in (cz) and slide the photo inside its frame (cx, cy from -1 to 1)
  const k = Math.max(w / bmp.width, h / bmp.height) * (P.cz || 1), dw = bmp.width * k, dh = bmp.height * k;
  const f = []; if (P.treat === 'soft') f.push(`blur(${lerp(2, 30, P.amount)}px)`); if (P.sat) f.push(`saturate(${1 + P.sat})`); if (P.bw) f.push('grayscale(1)');
  x.filter = f.join(' ') || 'none';
  if (P.flip) { x.translate(w, 0); x.scale(-1, 1); }
  x.drawImage(bmp, (w - dw) / 2 + (P.cx || 0) * (w - dw) / 2, (h - dh) / 2 + (P.cy || 0) * (h - dh) / 2, dw, dh); x.filter = 'none'; x.setTransform(1, 0, 0, 1, 0, 0);
  if (P.treat === 'original' && !toneCurve(P) && !P.warm && !P.invert) { cache.set(key, cv); return cv; }
  const im = x.getImageData(0, 0, w, h), d = im.data, N = w * h;
  // luminance with auto levels, contrast and brightness
  const L = new Float32Array(N); let lo = 1, hi = 0;
  for (let i = 0; i < N; i++) { const v = (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255; L[i] = v; if (i % 16 === 0) { if (v < lo) lo = v; if (v > hi) hi = v; } }
  const span = Math.max(.05, hi - lo), tc = toneCurve(P);
  for (let i = 0; i < N; i++) { let v = clamp((L[i] - lo) / span); if (tc) v = tc[Math.round(v * 255)]; L[i] = P.invert ? 1 - v : v; }
  const A = rgb(t.bg), B = rgb(t.line), C = rgb(t.acc);
  const put = (i, c) => { d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255; };
  const mix = (a, b, v) => [lerp(a[0], b[0], v), lerp(a[1], b[1], v), lerp(a[2], b[2], v)];
  const two = v => mix(A, B, v), three = v => v < .5 ? mix(A, B, v * 2) : mix(B, C, (v - .5) * 2);
  const amt = P.amount;
  switch (P.treat) {
    case 'original': for (let i = 0; i < N; i++) { const f = L[i] / Math.max(.01, (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255); put(i, [d[i * 4] * f, d[i * 4 + 1] * f, d[i * 4 + 2] * f]); } break;
    case 'mono': for (let i = 0; i < N; i++) { const v = L[i] * 255; put(i, [v, v, v]); } break;
    case 'noir': for (let i = 0; i < N; i++) { const v = clamp((L[i] - .5) * 2.2 + .5) ** 1.2 * 255; put(i, [v, v, v]); } break;
    case 'warm': for (let i = 0; i < N; i++) { const v = L[i]; put(i, [lerp(40, 255, v), lerp(26, 236, v ** 1.05), lerp(18, 205, v ** 1.2)]); } break;
    case 'duotone': for (let i = 0; i < N; i++) put(i, two(L[i])); break;
    case 'tritone': for (let i = 0; i < N; i++) put(i, three(L[i])); break;
    case 'threshold': { const th = lerp(.3, .7, amt); for (let i = 0; i < N; i++) put(i, L[i] > th ? B : A); } break;
    case 'posterize': { const lv = Math.round(lerp(2, 6, amt)), pal = [A, mix(A, B, .5), B, mix(B, C, .5), C]; for (let i = 0; i < N; i++) { const q = Math.round(L[i] * (lv - 1)) / (lv - 1); put(i, pal[Math.round(q * (pal.length - 1))]); } } break;
    case 'bayer': { const px = Math.max(1, Math.round(lerp(1, 6, amt))); for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) { const sx = x2 - x2 % px, sy = y - y % px, v = L[sy * w + sx]; put(y * w + x2, v > (BAYER8[(sy / px % 8) * 8 + (sx / px % 8)] + .5) / 64 ? B : A); } } break;
    case 'atkinson': { const px = Math.max(1, Math.round(lerp(1, 5, amt))), sw = Math.ceil(w / px), sh = Math.ceil(h / px), E = new Float32Array(sw * sh);
      for (let y = 0; y < sh; y++) for (let x2 = 0; x2 < sw; x2++) E[y * sw + x2] = L[Math.min(h - 1, y * px) * w + Math.min(w - 1, x2 * px)];
      for (let y = 0; y < sh; y++) for (let x2 = 0; x2 < sw; x2++) { const i = y * sw + x2, o = E[i], n = o > .5 ? 1 : 0, e = (o - n) / 8; E[i] = n;
        for (const [dx, dy] of [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]]) { const xx = x2 + dx, yy = y + dy; if (xx >= 0 && xx < sw && yy < sh) E[yy * sw + xx] += e; } }
      for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) put(y * w + x2, E[Math.floor(y / px) * sw + Math.floor(x2 / px)] ? B : A); } break;
    case 'pixel': { const px = Math.max(2, Math.round(lerp(4, 28, amt))); for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) put(y * w + x2, three(Math.round(L[(y - y % px) * w + (x2 - x2 % px)] * 5) / 5)); } break;
    case 'glitch': { const r = rng(P.id * 13 + 7), off = new Int16Array(h); let cur = 0; for (let y = 0; y < h; y++) { if (r() < .04) cur = r() < .5 ? 0 : Math.round((r() - .5) * w * .12 * (amt + .3)); off[y] = cur; }
      const sh = Math.round(lerp(3, 16, amt)), src = new Uint8ClampedArray(d);
      for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) { const xs = clamp(x2 - off[y], 0, w - 1), i = y * w + x2, a = L[y * w + clamp(xs - sh, 0, w - 1)], b2 = L[y * w + xs], c2 = L[y * w + clamp(xs + sh, 0, w - 1)];
        const base = two(b2); if (P.bw) { const g = (a - c2) * 90; put(i, [clamp(base[0] + g, 0, 255), clamp(base[1] + g, 0, 255), clamp(base[2] + g, 0, 255)]); continue; }   // black and white: the split shows as light and shade, not red and blue
        put(i, [clamp(base[0] + (a - b2) * 180, 0, 255), base[1], clamp(base[2] + (c2 - b2) * 180, 0, 255)]); } void src; } break;
    case 'pixelsort': { const thr = lerp(.25, .75, 1 - amt), src = new Uint8ClampedArray(d);
      for (let y = 0; y < h; y++) { let x0 = -1;
        for (let x2 = 0; x2 <= w; x2++) { const on = x2 < w && L[y * w + x2] > thr;
          if (on && x0 < 0) x0 = x2;
          if (!on && x0 >= 0) { const run = []; for (let k = x0; k < x2; k++) run.push(k); run.sort((a, b) => L[y * w + a] - L[y * w + b]);
            run.forEach((k, j) => { const s2 = (y * w + k) * 4, o = (y * w + x0 + j) * 4; d[o] = src[s2]; d[o + 1] = src[s2 + 1]; d[o + 2] = src[s2 + 2]; }); x0 = -1; } } } } break;
    case 'vhs': { const r = rng(P.id === 'fx' ? 3 : P.id * 7 + 3), sh = Math.round(lerp(3, 12, amt)), src = new Uint8ClampedArray(d); let off = 0;
      for (let y = 0; y < h; y++) { if (r() < .03) off = r() < .6 ? 0 : Math.round((r() - .5) * 40 * (amt + .2));
        for (let x2 = 0; x2 < w; x2++) { const xs = clamp(x2 - off, 0, w - 1), o = (y * w + x2) * 4;
          d[o] = src[(y * w + clamp(xs - sh, 0, w - 1)) * 4]; d[o + 1] = src[(y * w + xs) * 4 + 1]; d[o + 2] = src[(y * w + clamp(xs + sh, 0, w - 1)) * 4 + 2];
          if (y % 3 === 0) { d[o] *= .8; d[o + 1] *= .8; d[o + 2] *= .8; } } } } break;
    case 'screen': { const r = rng(7), grit = lerp(.15, .6, amt), hiT = .82;
      for (let i = 0; i < N; i++) { const v = L[i], n = (r() - .5) * grit; put(i, v > hiT + n * .5 ? C : v + n > .5 ? B : A); } } break;
    case 'blueprint': { // traced edges in the line colour on the background, a little tone kept in the darks
      for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) { const i = y * w + x2, l = x2 ? L[i - 1] : L[i], r2 = x2 < w - 1 ? L[i + 1] : L[i], u = y ? L[i - w] : L[i], dn = y < h - 1 ? L[i + w] : L[i];
        const e = clamp((Math.abs(r2 - l) + Math.abs(dn - u)) * lerp(2.5, 6, amt)); put(i, mix(mix(A, B, (1 - L[i]) * .08), B, e)); } } break;
    case 'film': { const r = rng(P.id === 'fx' ? 5 : P.id * 11 + 5), g = lerp(.06, .2, amt); // soft black and white, grain, darker corners
      for (let y = 0; y < h; y++) for (let x2 = 0; x2 < w; x2++) { const i = y * w + x2, dx = x2 / w - .5, dy = y / h - .5, v = clamp((.07 + L[i] * .86 + (r() - .5) * g) * (1 - (dx * dx + dy * dy) * .9)) * 255; put(i, [v, v, v]); } } break;
    default: for (let i = 0; i < N; i++) put(i, two(L[i]));
  }
  if (P.warm) adjustPixels(d, { warm: P.warm });
  x.putImageData(im, 0, 0);
  // vector-ish treatments drawn on top of a flat bg
  if (['halftone', 'lines', 'riso', 'ascii', 'crt', 'crosshatch', 'contour'].includes(P.treat)) {
    const Ls = L;
    if (P.treat !== 'crt') { x.fillStyle = t.bg; x.fillRect(0, 0, w, h); }
    // halftone: the grid is turned 45°; dots grow where the photo is closest to the ink
    if (P.treat === 'halftone') { const st = lerp(6, 24, amt), inkDark = B[0] + B[1] + B[2] < A[0] + A[1] + A[2]; x.fillStyle = t.line; x.save(); x.translate(w / 2, h / 2); x.rotate(Math.PI / 4); x.translate(-w / 2, -h / 2);
      const D = Math.hypot(w, h) / 2; for (let y = h / 2 - D; y < h / 2 + D; y += st) for (let x2 = w / 2 - D; x2 < w / 2 + D; x2 += st) {   // the rotated grid must cover the whole picture, wide or tall
         const sx = Math.round((x2 - w / 2) * Math.SQRT1_2 - (y - h / 2) * Math.SQRT1_2 + w / 2), sy = Math.round((x2 - w / 2) * Math.SQRT1_2 + (y - h / 2) * Math.SQRT1_2 + h / 2); if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue; const v = Ls[sy * w + sx]; x.beginPath(); x.arc(x2, y, st * .62 * Math.sqrt(inkDark ? 1 - v : v), 0, 7); x.fill(); }
      x.restore(); }
    if (P.treat === 'lines') { const st = lerp(5, 18, amt); x.fillStyle = t.line; for (let y = 0; y < h; y += st) { x.beginPath(); x.moveTo(0, y + st / 2); for (let x2 = 0; x2 <= w; x2 += 2) { const v = Ls[Math.min(h - 1, Math.round(y + st / 2)) * w + Math.min(w - 1, x2)]; x.lineTo(x2, y + st / 2 - v * st * .48); } for (let x2 = w; x2 >= 0; x2 -= 2) { const v = Ls[Math.min(h - 1, Math.round(y + st / 2)) * w + Math.min(w - 1, x2)]; x.lineTo(x2, y + st / 2 + v * st * .48); } x.fill(); } }
    if (P.treat === 'riso') { const st = lerp(4, 10, amt), r = rng(P.id); x.globalCompositeOperation = t.light ? 'multiply' : 'screen';
      for (const [col, dx, dy, inv] of [[t.line, 0, 0, 0], [t.acc, st * .8, st * .5, 1]]) { x.fillStyle = col; x.globalAlpha = .85;
        for (let y = 0; y < h; y += st) for (let x2 = 0; x2 < w; x2 += st) { let v = Ls[Math.min(h - 1, y) * w + Math.min(w - 1, x2)]; if (inv) v = v * v; if (v + (r() - .5) * .25 > .5 - (inv ? .1 : 0)) x.fillRect(x2 + dx, y + dy, st * .9, st * .9); } }
      x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; }
    if (P.treat === 'ascii') { const st = Math.round(lerp(8, 20, amt)), ch = ' .:-=+*#%@'; x.font = `${st}px "JetBrains Mono", monospace`; x.textBaseline = 'top';
      for (let y = 0; y < h; y += st) for (let x2 = 0; x2 < w; x2 += st * .62) { const v = Ls[Math.min(h - 1, y) * w + Math.min(w - 1, Math.round(x2))]; x.fillStyle = v > .85 ? t.acc : t.line; x.fillText(ch[Math.floor(v * (ch.length - 1))], x2, y); } }
    if (P.treat === 'crosshatch') { const st = lerp(5, 14, amt); x.strokeStyle = t.line; x.lineWidth = 1;
      // four hatch directions, each drawn where the image is darker than its level
      for (const [lvl, ang] of [[.2, 0], [.4, Math.PI / 4], [.6, -Math.PI / 4], [.8, Math.PI / 2]]) {
        const ca = Math.cos(ang), sa = Math.sin(ang), D = Math.hypot(w, h);
        for (let k = -D; k < D; k += st) { x.beginPath(); let down = false;
          for (let s2 = -D; s2 < D; s2 += 3) { const xx = w / 2 + s2 * ca - k * sa, yy = h / 2 + s2 * sa + k * ca;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) { down = false; continue; }
            if (1 - Ls[Math.floor(yy) * w + Math.floor(xx)] > lvl) { down ? x.lineTo(xx, yy) : x.moveTo(xx, yy); down = true; } else down = false; }
          x.stroke(); } } }
    if (P.treat === 'contour') { const lv = Math.round(lerp(4, 14, amt));
      for (let y = 0; y < h - 1; y++) for (let x2 = 0; x2 < w - 1; x2++) { const a = Math.floor(Ls[y * w + x2] * lv), b = Math.floor(Ls[y * w + x2 + 1] * lv), c2 = Math.floor(Ls[(y + 1) * w + x2] * lv);
        if (a !== b || a !== c2) { x.fillStyle = a > lv * .8 ? t.acc : t.line; x.fillRect(x2, y, 1.2, 1.2); } } }
  }
  if (P.treat === 'blueprint') { const st = Math.max(12, Math.round(w / 24)); x.fillStyle = t.line; x.globalAlpha = .12;
    for (let g = st; g < w; g += st) x.fillRect(g, 0, 1, h); for (let g = st; g < h; g += st) x.fillRect(0, g, w, 1); x.globalAlpha = 1; }
  if (P.treat === 'film') { const r = rng(P.id === 'fx' ? 9 : P.id * 17 + 9); // the dashed diagonal streaks of a scratched negative
    x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = Math.max(1, w / 600); const n = 2 + Math.round(amt * 4);
    for (let b = 0; b < n; b++) { const bx = r() * w * 1.1, bw = w * (.02 + r() * .04); for (let y = 0; y < h; y += 5) { const cx = bx + (h - y) / 1.9; x.beginPath();
      for (let k = 0; k < bw; k += 6) if (Math.sin(y * 1.7 + k) > -.2) { x.moveTo(cx + k, y); x.lineTo(cx + k + 3, y - 5); } x.stroke(); } } }
  if (P.treat === 'crt') { const st = Math.round(lerp(3, 8, amt)); x.fillStyle = 'rgba(0,0,0,.45)'; for (let y = 0; y < h; y += st) x.fillRect(0, y, w, Math.max(1, st / 2));
      const g = x.createRadialGradient(w / 2, h / 2, h * .3, w / 2, h / 2, w * .7); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  cache.set(key, cv);
  return cv;
}

function maskPath(c, m, x, y, w, h, rad = .12) {
  c.beginPath();
  if (m === 'circle') c.ellipse(x + w / 2, y + h / 2, Math.min(w, h) / 2, Math.min(w, h) / 2, 0, 0, 7);
  else if (m === 'rounded') c.roundRect(x, y, w, h, Math.min(w, h) * rad);
  else if (m === 'arch') { c.moveTo(x, y + h); c.lineTo(x, y + w / 2); c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y + h); c.closePath(); }
  else c.rect(x, y, w, h);
}

export function photoBox(P) { if (P.fill) return { x: 0, y: 0, w: W, h: H }; const w = W * P.scale, h = w * (P.aspect || .75); return { x: P.x * W - w / 2, y: P.y * H - h / 2, w, h }; }
export function symbolBox(S) { const z = lerp(30, 220, S.size); return { x: S.x * W - z / 2, y: S.y * H - z / 2, w: z, h: z }; }

/* text measured + wrapped; returns lines and box. With fit on, the title shrinks to at most 3 lines and stays inside a 5% margin */
const fontOf = T => FONTS[T.font] || { w: String(T.w || 600) };
export function textLayout(c, T, text, kick = '') {
  const f = fontOf(T), maxW = W * lerp(.3, .9, T.width), words = (T.upper ? text.toUpperCase() : text).split(/\s+/);
  let size = lerp(24, 110, T.size), lines;
  for (;;) {
    c.font = `${f.w} ${size}px "${T.font}"`; c.letterSpacing = `${T.tracking * size * .3}px`;
    lines = []; let cur = '';
    for (const w of words) { const s = cur ? cur + ' ' + w : w; if (c.measureText(s).width > maxW && cur) { lines.push(cur); cur = w; } else cur = s; }
    if (cur) lines.push(cur);
    const tooWide = lines.some(l => c.measureText(l).width > W * .9);
    if (T.fit === false || size < 20 || (lines.length <= 3 && !tooWide && size * lines.length * 1.2 < H * .7)) break;
    size *= .92;
  }
  const lh = size * lerp(.95, 1.4, T.leading), bw = Math.max(...lines.map(l => c.measureText(l).width), 10), bh = lh * lines.length;
  const ks = kick ? Math.max(11, size * .24) : 0, kh = kick ? ks * 2.1 : 0;
  let x = T.align === 'left' ? T.x * W : T.align === 'right' ? T.x * W - bw : T.x * W - bw / 2, y = T.y * H - bh / 2;
  if (T.fit !== false) { const m = 0; x = clamp(x, m, Math.max(m, W - m - bw)); y = clamp(y, m + kh, Math.max(m + kh, H - m - bh)); }
  return { lines, size, lh, x, y, w: bw, h: bh, f, kick, ks, kh };
}
const relLum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
// average luminance of what is already drawn under a box (device pixels, sampled)
// the share of the area under the text that reads below 4.5 to 1 against ink: a busy photo can pass on average and still fail
export function poorUnder(ctx, x, y, w, h, li) {
  try {
    const k = ctx.getTransform().a, d = ctx.getImageData(Math.max(0, x * k), Math.max(0, y * k), Math.max(1, w * k), Math.max(1, h * k)).data;
    let poor = 0, n = 0; const lin = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
    for (let i = 0; i < d.length; i += 4 * 7) { const bg = .2126 * lin(d[i]) + .7152 * lin(d[i + 1]) + .0722 * lin(d[i + 2]); if ((Math.max(bg, li) + .05) / (Math.min(bg, li) + .05) < 4.5) poor++; n++; }
    return n ? poor / n : null;
  } catch { return null; }   // a tainted canvas cannot be read: skip the check
}

/* ---------- the whole cover ---------- */
// the main cover keeps its last line layer: dragging text or shapes leaves the lines as they are
let artCache = { key: '', cv: null, busy: null };
export function render(ctx, R, assets, { scale = 1, thumb = false, fast = false } = {}) {
  const t = themeOf(R), r = rng(hash(R.title) + R.seed * 7919), Art = R.art, f = focus(Art);
  ctx.save(); ctx.setTransform(scale, 0, 0, scale, 0, 0);
  // 1. background
  const B = R.bg;
  if (B.on) {
    if (B.type === 'solid') ctx.fillStyle = t.bg;
    else if (B.type === 'radial') { const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, W * .9); g.addColorStop(0, t.bg2); g.addColorStop(1, t.bg); ctx.fillStyle = g; }
    else { const a = B.angle * Math.PI * 2, dx = Math.cos(a) * W / 2, dy = Math.sin(a) * H / 2, g = ctx.createLinearGradient(W / 2 - dx, H / 2 - dy, W / 2 + dx, H / 2 + dy); g.addColorStop(0, t.bg); g.addColorStop(1, t.bg2); ctx.fillStyle = g; }
    ctx.fillRect(0, 0, W, H);
    if (B.glow > 0) { const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, W * .6); g.addColorStop(0, rgba(t.line, .3 * B.glow)); g.addColorStop(1, rgba(t.line, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  } else { ctx.fillStyle = t.bg; ctx.fillRect(0, 0, W, H); }
  drawTexture(ctx, R, 'under');
  // 2. art on its own layer, then faded on the empty side
  let artLayer = null;
  const artKey = !thumb && JSON.stringify([Art, B.glow, t, R.title, R.seed, W, H, scale]);
  if (Art.on && Art.style !== 'plain' && artKey && artKey === artCache.key) {
    artLayer = artCache.cv;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Art.opacity; ctx.globalCompositeOperation = Art.blend; ctx.drawImage(artLayer, 0, 0); ctx.restore();
  } else if (Art.on && Art.style !== 'plain') {
    const [cv, a] = layer(scale); artLayer = cv; if (artKey) artCache = { key: artKey, cv, busy: null };
    // grow just enough while panned so the edge of the art never shows
    const px = Art.panX || 0, py = Art.panY || 0, grow = 1 + 2 * Math.max(Math.abs(px), Math.abs(py));
    a.save(); a.translate(W / 2 + px * W, H / 2 + py * H); a.rotate(Art.rotate * Math.PI / 180); a.scale(Art.zoom * grow, Art.zoom * grow); a.translate(-W / 2, -H / 2);
    STYLES[Art.style](a, r, { ...Art, glow: B.glow }, t); a.restore();
    if (Art.empty > 0) {
      a.globalCompositeOperation = 'destination-in';
      let m;
      if (Art.side === 'center') { m = a.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * lerp(.95, .4, Art.empty)); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); }
      else { const e = Art.empty * .62, far = Art.side === 'right' || Art.side === 'bottom', v = Art.side === 'top' || Art.side === 'bottom'; m = v ? a.createLinearGradient(0, far ? 0 : H, 0, far ? H : 0) : a.createLinearGradient(far ? 0 : W, 0, far ? W : 0, 0); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(Math.max(.01, e - .05), 'rgba(0,0,0,0)'); m.addColorStop(Math.min(.99, e + .22), '#000'); m.addColorStop(1, '#000'); }
      a.fillStyle = m; a.fillRect(0, 0, W, H); a.globalCompositeOperation = 'source-over';
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = Art.opacity; ctx.globalCompositeOperation = Art.blend; ctx.drawImage(cv, 0, 0); ctx.restore();
  }
  drawLayout(ctx, R, t, 'under');
  // 3. photos (up to 3)
  for (const P of R.photos) {
    const bmp = assets[P.id]; if (!P.on || !bmp) continue;
    const bx = photoBox(P), img = treated(bmp, P, t, bx.w * (thumb ? .35 : 1), bx.h * (thumb ? .35 : 1));
    ctx.save(); ctx.globalAlpha = P.opacity; ctx.globalCompositeOperation = P.blend;
    ctx.translate(bx.x + bx.w / 2, bx.y + bx.h / 2); ctx.rotate(P.rotate * Math.PI / 180); ctx.translate(-bx.w / 2, -bx.h / 2);
    if (P.mask === 'fade') {
      const [cv, a] = layer(scale); a.drawImage(img, 0, 0, bx.w, bx.h); a.globalCompositeOperation = 'destination-in';
      const g = a.createRadialGradient(bx.w / 2, bx.h / 2, Math.min(bx.w, bx.h) * .25, bx.w / 2, bx.h / 2, Math.max(bx.w, bx.h) * .6); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); a.fillStyle = g; a.fillRect(0, 0, bx.w, bx.h);
      ctx.drawImage(cv, 0, 0, cv.width / scale, cv.height / scale);
    } else {
      if (P.shadow) { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 14; maskPath(ctx, P.mask, 0, 0, bx.w, bx.h, P.radius); ctx.fillStyle = '#000'; ctx.fill(); ctx.restore(); }
      maskPath(ctx, P.mask, 0, 0, bx.w, bx.h, P.radius); ctx.clip(); ctx.drawImage(img, 0, 0, bx.w, bx.h);
    }
    if (P.border) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; maskPath(ctx, P.mask === 'fade' ? 'rect' : P.mask, 0, 0, bx.w, bx.h); ctx.strokeStyle = rgba(t.ink, .5); ctx.lineWidth = 2; ctx.stroke(); }
    ctx.restore();
  }
  drawLayout(ctx, R, t, 'over');
  // decor reads where the lines are from a small copy of the art layer
  if (R.decor?.on) {
    let busy = () => false;
    if (artLayer) { const sw = 160, sh = Math.max(1, Math.round(160 * H / W)); let d = artLayer === artCache.cv && artCache.busy;
      if (!d) { const sm = new OffscreenCanvas(sw, sh), sx = sm.getContext('2d', { willReadFrequently: true }); sx.drawImage(artLayer, 0, 0, sw, sh); d = sx.getImageData(0, 0, sw, sh).data; if (artLayer === artCache.cv) artCache.busy = d; } // thin lines are faint after shrinking, so look at the 5 x 5 cells around the point
      busy = (x, y) => { const cx = Math.floor(x / W * sw), cy = Math.floor(y / H * sh); for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = cx + i, Y = cy + j; if (X >= 0 && Y >= 0 && X < sw && Y < sh && d[(Y * sw + X) * 4 + 3] > 18) return true; } return false; }; }
    drawDecor(ctx, R, t, busy);
  }
  drawDetails(ctx, R, t, 'under');
  // 4. symbol
  const S = R.symbol;
  if (S.on && S.icon !== 'none') {
    const bx = symbolBox(S), vb = ICONS[S.icon] ? 24 : S.vb || 24;
    ctx.save(); ctx.translate(bx.x, bx.y); ctx.scale(bx.w / vb, bx.w / vb);
    ctx.strokeStyle = t[S.color]; ctx.lineWidth = lerp(.8, 2.6, S.stroke); ctx.lineCap = ctx.lineJoin = 'round';
    ctx.shadowColor = t.line; ctx.shadowBlur = 20 * S.glow; ctx.lineWidth *= vb / 24; ctx.stroke(new Path2D(ICONS[S.icon] ?? S.d ?? '')); ctx.restore();
  }
  // light and glass run under the text, so titles stay sharp and readable
  if (R.gl?.fx && R.gl.fx !== 'none') { const fo = focus(Art); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); applyGL(ctx, R.gl, { x: fo.x / W, y: fo.y / H }); ctx.restore(); }
  // 5. text
  const T = R.text;
  if (T.on && !T._edit) {   // hidden while it is being typed into on the canvas
    const txt = T.source === 'title' ? R.title : T.source === 'category' ? R.cat : T.source === 'series' ? (R.series || R.cat) : T.custom;
    const kick = T.kicker ? (T.source === 'category' ? R.series : R.cat) || '' : '';
    const L = textLayout(ctx, T, txt || ' ', kick), ink = t[T.color];
    // contrast check (WCAG 4.5 to 1): when the text would be hard to read, lay a soft scrim under it
    if (T.scrim !== 'off' && T.scrim !== 'bar') {
      const pad = L.size * .7, li = relLum(ink), poor = poorUnder(ctx, L.x, L.y - L.kh, L.w, L.h + L.kh, li);
      if (poor != null && poor > .2) {
        ctx.save(); ctx.filter = `blur(${pad * .7}px)`; ctx.fillStyle = li > .4 ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.62)';
        ctx.beginPath(); ctx.roundRect(L.x - pad * .6, L.y - L.kh - pad * .5, L.w + pad * 1.2, L.h + L.kh + pad, pad * .6); ctx.fill(); ctx.restore();
      }
    }
    if (kick) {
      ctx.save(); ctx.font = `500 ${L.ks}px "${T.kfont || 'Inter'}"`; ctx.letterSpacing = `${L.ks * .18}px`; ctx.textBaseline = 'top'; ctx.fillStyle = ink; ctx.globalAlpha = .78;
      const kw = ctx.measureText(kick.toUpperCase()).width, kx = T.align === 'left' ? L.x : T.align === 'right' ? L.x + L.w - kw : L.x + (L.w - kw) / 2;
      ctx.fillText(kick.toUpperCase(), kx, L.y - L.kh - (T.scrim === 'bar' ? L.size * .14 : 0)); ctx.restore();   // a bar title reaches up into the gap, so the label steps up with it
    }
    ctx.save(); ctx.font = `${L.f.w} ${L.size}px "${T.font}"`; ctx.letterSpacing = `${T.tracking * L.size * .3}px`; ctx.textBaseline = 'top'; ctx.fillStyle = ink;
    const bar = T.scrim === 'bar';   // newspaper style: a solid block behind each line, text knocked out of it
    L.lines.forEach((l, i) => { const lwid = ctx.measureText(l).width; const x = T.align === 'left' ? L.x : T.align === 'right' ? L.x + L.w - lwid : L.x + (L.w - lwid) / 2;
      if (bar) { const p = L.size * .14; ctx.fillStyle = t.light ? '#0a0a0a' : '#f5f3ee'; ctx.fillRect(x - p, L.y + i * L.lh + (L.lh - L.size) / 2 - p * .6, lwid + p * 2, L.size + p * 1.4); ctx.fillStyle = t.light ? '#f5f3ee' : '#0a0a0a'; }
      ctx.fillText(l, x, L.y + i * L.lh + (L.lh - L.size) / 2); });
    ctx.restore();
  }
  drawDetails(ctx, R, t, 'over');
  drawTexture(ctx, R);
  drawStickers(ctx, R, t);
  drawItems(ctx, R, t);
  // 6. finish
  const F = R.finish;
  if (F.vignette > 0) { const g = ctx.createRadialGradient(W / 2, H / 2, H * .35, W / 2, H / 2, W * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${.7 * F.vignette})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  if (F.scan > 0) { ctx.fillStyle = `rgba(0,0,0,${.28 * F.scan})`; for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1.6); }
  if (F.grunge > 0) {
    const g = rng(42), n = Math.round(F.grunge * 2600);
    for (let i = 0; i < n; i++) { const x = g() * W, y = g() * H, s = g() ** 3 * 4 + .4; ctx.fillStyle = g() < .5 ? `rgba(0,0,0,${.6 * F.grunge})` : rgba(t.ink, .35 * F.grunge); ctx.fillRect(x, y, s, s * (g() < .1 ? 6 : 1)); }
    ctx.strokeStyle = rgba(t.ink, .18 * F.grunge); ctx.lineWidth = .8;
    for (let i = 0; i < 14 * F.grunge; i++) { const x = g() * W, y = g() * H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (g() - .5) * 220, y + (g() - .5) * 40); ctx.stroke(); }
  }
  if (F.frame) { ctx.strokeStyle = rgba(t.ink, .28); ctx.lineWidth = 2; ctx.strokeRect(28, 28, W - 56, H - 56); if (F.frame === 2) { for (const [x, y] of [[28, 28], [W - 28, 28], [28, H - 28], [W - 28, H - 28]]) { ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x + 10, y); ctx.moveTo(x, y - 10); ctx.lineTo(x, y + 10); ctx.stroke(); } } }
  ctx.restore();
  if (F.fx && F.fx !== 'none') {
    const cvs = ctx.canvas, snap = new OffscreenCanvas(cvs.width, cvs.height); snap.getContext('2d').drawImage(cvs, 0, 0);
    const ft = F.fxColor === 'mono' ? { ...t, bg: t.light ? '#ffffff' : '#000000', line: t.light ? '#000000' : '#ffffff', acc: t.light ? '#000000' : '#ffffff' } : t;
    const out = treated(snap, { id: 'fx', treat: F.fx, amount: F.fxAmount, contrast: 0, bright: 0, invert: 0, nocache: true }, ft, cvs.width, cvs.height);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = F.fxMix; ctx.drawImage(out, 0, 0); ctx.restore();
  }
  // whole-cover adjustments, like the light sliders in VSCO: run after every effect so they move the final picture
  if (F.bright || F.contrast || F.sat || F.highlights || F.shadows || F.fade || F.warm) {
    const im = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
    if (adjustPixels(im.data, F)) ctx.putImageData(im, 0, 0);
  }
  if (!thumb && !fast && (F.grain > 0 || F.paper > 0)) {
    const w = ctx.canvas.width, h = ctx.canvas.height, im = ctx.getImageData(0, 0, w, h), d = im.data, gr = rng(99), amt = F.grain * 40, pr = rng(5);
    let blot = 0;
    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      if (F.paper > 0 && p % w === 0) blot = (pr() - .5) * F.paper * 14;
      const n = (gr() - .5) * amt + blot * Math.sin(p * .013); d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    ctx.putImageData(im, 0, 0);
  }
}

/* ---------- a fresh recipe ---------- */
export function defaultRecipe(title, cat) {
  return {
    title, cat, series: '', seed: 1, sizes: ['blog-share'], customSize: null, master: null, autoLayout: true, nudge: {},
    decor: { on: false, kind: 'stars', where: 'empty', amount: .4, size: .4, sparkle: .4, glow: .4, color: 'ink', seed: 0 },
    details: { items: [], label: '' },
    layout: { kind: 'none', cols: .5, line: .3, fill: .5, quote: '', size: .5 },
    texture: { kind: 'none', amount: .5, blend: 'multiply' },
    stickers: [], items: [],
    gl: { fx: 'none', amount: .5, time: 0 },
    motion: { kind: 'none', speed: .5, secs: 6 }, theme: 'cobalt', custom: null,
    bg: { on: true, type: 'linear', angle: .12, glow: .5 },
    art: { on: true, style: 'contours', side: 'right', density: .5, weight: .35, empty: .5, zoom: 1, rotate: 0, opacity: 1, blend: 'source-over', patternIcon: 'lock', panX: 0, panY: 0, barShape: 'pyramid', barLayout: 'linear', peaks: 2, minDepth: .2, gap: .2, relief: .6, inner: .3 },
    photos: [],
    symbol: { on: false, icon: 'key', size: .2, stroke: .4, color: 'acc', glow: .5, x: .8, y: .72 },
    text: { on: false, source: 'title', custom: '', font: 'Cormorant', w: 600, kicker: false, kfont: 'Inter', fit: true, scrim: 'auto', size: .45, tracking: 0, leading: .3, width: .55, upper: false, align: 'left', color: 'ink', x: .08, y: .5 },
    finish: { bright: 0, contrast: 0, highlights: 0, shadows: 0, warm: 0, sat: 0, fade: 0, grain: .35, vignette: 0, scan: 0, paper: 0, frame: 0, grunge: 0, fx: 'none', fxColor: 'theme', fxAmount: .3, fxMix: 1 },
  };
}
