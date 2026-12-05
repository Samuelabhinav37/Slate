// Every Google font, loaded on demand from Fontsource (jsDelivr). No key, and Google never sees the visitor.
// The fonts Slate ships in /fonts stay local so the first cover draws offline.
import { FONTS } from './engine.js';

const API = 'https://api.fontsource.org/v1/fonts', CDN = 'https://cdn.jsdelivr.net/fontsource/fonts/';
export const fontId = family => family.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// type pairs: a title face and a small kicker face, grouped by mood like Fonts In Use groups real work
// [title font, title weight, kicker font, tags]
export const PAIRS = {
  Editorial: [['Fraunces', 600, 'Inter'], ['Instrument Serif', 400, 'Inter'], ['Playfair Display', 700, 'Source Sans 3'], ['DM Serif Display', 400, 'DM Sans'], ['Cormorant', 600, 'Inter'], ['Newsreader', 600, 'Inter'], ['EB Garamond', 600, 'Inter Tight']],
  Technical: [['Space Grotesk', 600, 'IBM Plex Mono'], ['Geist', 600, 'Geist Mono'], ['IBM Plex Sans', 600, 'IBM Plex Mono'], ['Archivo', 700, 'JetBrains Mono'], ['Sora', 600, 'Fira Code'], ['JetBrains Mono', 500, 'Inter']],
  Bold: [['Anton', 400, 'Inter'], ['Bebas Neue', 400, 'Inter'], ['Archivo Black', 400, 'Archivo'], ['Syne', 700, 'Inter'], ['Bricolage Grotesque', 700, 'Inter'], ['Unbounded', 600, 'Inter']],
  Warm: [['Young Serif', 400, 'Inter'], ['Lora', 600, 'Nunito Sans'], ['Gloock', 400, 'Inter'], ['Literata', 600, 'Karla'], ['Bitter', 600, 'Inter']],
  Classic: [['GFS Didot', 400, 'Inter'], ['Bodoni Moda', 600, 'Jost'], ['Cinzel', 600, 'Raleway'], ['Libre Baskerville', 700, 'Inter']],
  Handwritten: [['Caveat', 600, 'Inter'], ['Pinyon Script', 400, 'EB Garamond'], ['Homemade Apple', 400, 'Inter'], ['Kalam', 700, 'Inter'], ['Special Elite', 400, 'JetBrains Mono']],
  Retro: [['Press Start 2P', 400, 'JetBrains Mono'], ['Rubik Mono One', 400, 'Space Mono'], ['Shrikhand', 400, 'Inter']],
};
export const PAIR_TAGS = { Editorial: ['serif', 'calm'], Technical: ['technical', 'sans'], Bold: ['bold', 'sans'], Warm: ['warm', 'serif'], Classic: ['serif', 'classic'], Handwritten: ['hand', 'warm'], Retro: ['retro', 'bold'] };
const LOCAL_CAT = { 'Cormorant': 'serif', 'EB Garamond': 'serif', 'GFS Didot': 'serif', 'Inter': 'sans-serif', 'Inter Tight': 'sans-serif', 'Adventor': 'sans-serif', 'JetBrains Mono': 'monospace', 'Special Elite': 'display', 'Pinyon Script': 'handwriting', 'Homemade Apple': 'handwriting', 'Press Start 2P': 'display' };

/* ---------- the list of every font ---------- */
let list = null;
export async function fontList() {
  if (list) return list;
  try { const c = JSON.parse(localStorage.getItem('slate:fontlist')); if (c && Date.now() - c.t < 7 * 864e5) return list = c.l; } catch { /* rebuild */ }
  const r = await fetch(API + '?type=google'); if (!r.ok) throw new Error('Font list ' + r.status);
  list = (await r.json()).filter(f => f.subsets.includes('latin')).map(f => [f.family, f.id, f.category, f.weights]);
  try { localStorage.setItem('slate:fontlist', JSON.stringify({ t: Date.now(), l: list })); } catch { /* storage full: fetch again next time */ }
  return list;
}
export const categoryOf = family => LOCAL_CAT[family] || list?.find(f => f[0] === family)?.[2] || 'sans-serif';

/* ---------- loading one face ---------- */
const loaded = new Map();   // family|weight -> Promise<weight actually loaded>
export const isReady = (family, w) => !!FONTS[family] || loaded.get(family + '|' + w)?.done;
export function loadFont(family, weight = 400) {
  if (FONTS[family]) return Promise.resolve(+FONTS[family].w);
  const k = family + '|' + weight;
  if (loaded.has(k)) return loaded.get(k);
  const p = (async () => {
    let w = weight, face;
    const tryW = async x => { face = new FontFace(family, `url(${CDN}${fontId(family)}@latest/latin-${x}-normal.woff2)`, { weight: String(weight) }); await face.load(); };
    try { await tryW(w); }
    catch {
      // that weight does not exist: take the nearest one this family has
      const info = await (await fetch(`${API}/${fontId(family)}`)).json();
      w = [...info.weights].sort((a, b) => Math.abs(a - weight) - Math.abs(b - weight))[0]; await tryW(w);
    }
    document.fonts.add(face); return w;
  })();
  // settled either way, so a font that fails is not fetched again on every redraw
  p.finally(() => { p.done = true; }).catch(() => {});
  loaded.set(k, p); return p;
}
