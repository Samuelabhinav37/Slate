// Looks: whole covers (base, subject, text, finish) with a name and tags, filled with your title and photos.
// Like Higgsfield moodboards and Lightroom presets: pick a vibe, not settings.
const T = (font, w, o = {}) => ({ on: true, font, w, kicker: true, ...o });
export const LOOKS = [
  { id: 'night-sky', name: 'Night sky', tags: ['dark', 'calm', 'space', 'serif'], pair: ['Fraunces', 600, 'Inter'],
    r: { theme: 'midnight', art: { style: 'constellation', side: 'right', empty: .55, density: .45 }, decor: { on: true, kind: 'stars', where: 'empty', amount: .5, sparkle: .6, glow: .5 }, gl: { fx: 'bloom', amount: .35 }, text: T('Fraunces', 600, { size: .5, width: .5 }), finish: { grain: .3 } } },
  { id: 'swiss', name: 'Swiss editorial', tags: ['light', 'bold', 'editorial', 'sans', 'minimal'], pair: ['Archivo', 700, 'JetBrains Mono'],
    r: { theme: 'paper', bg: { type: 'solid' }, art: { style: 'stripes', side: 'right', empty: .6, weight: .25 }, details: { items: ['rules', 'label'], label: 'No. 01' }, text: T('Archivo', 700, { size: .62, width: .55, tracking: -.15, leading: .1, kfont: 'JetBrains Mono' }), finish: { grain: .12 } } },
  { id: 'scrapbook', name: 'Scrapbook', tags: ['warm', 'paper', 'photo', 'playful', 'hand'], pair: ['Caveat', 600, 'Inter'],
    r: { theme: 'sand', layout: { kind: 'scrapbook' }, texture: { kind: 'paper', amount: .9, blend: 'under' }, art: { style: 'blob', side: 'right', empty: .5 }, text: T('Caveat', 600, { size: .6, width: .15, kicker: false }), photo: { treat: 'warm', mask: 'rect', shadow: true, rotate: -4 }, finish: { grain: .25 } } },
  { id: 'crossword', name: 'Crossword', tags: ['mono', 'editorial', 'photo', 'bold'], pair: ['Archivo Black', 400, 'Archivo'],
    r: { theme: 'news', layout: { kind: 'crossword' }, art: { on: false }, text: { on: false }, symbol: { on: false }, photo: { treat: 'mono', fill: true, mask: 'rect', rotate: 0 }, finish: { grain: .2 } } },
  { id: 'soft-grain', name: 'Soft grain', tags: ['warm', 'calm', 'gradient', 'serif'], pair: ['Instrument Serif', 400, 'Inter'],
    r: { theme: 'rose', bg: { type: 'radial', glow: .7 }, art: { style: 'mesh', side: 'center', empty: .2 }, gl: { fx: 'grainblur', amount: .45 }, text: T('Instrument Serif', 400, { size: .66, width: .6, align: 'center', x: .5 }), symbol: { on: false }, finish: { grain: .55 } } },
  { id: 'blueprint', name: 'Blueprint', tags: ['dark', 'technical', 'blue', 'sans'], pair: ['Space Grotesk', 600, 'IBM Plex Mono'],
    r: { theme: 'cobalt', art: { style: 'isometric', side: 'right', empty: .64, weight: .25 }, details: { items: ['ticks', 'label'], label: 'FIG. 01' }, text: T('Space Grotesk', 600, { size: .46, width: .5, kfont: 'IBM Plex Mono' }), finish: { grain: .2 } } },
  { id: 'terminal', name: 'Terminal', tags: ['dark', 'technical', 'retro', 'mono'], pair: ['JetBrains Mono', 500, 'JetBrains Mono'],
    r: { theme: 'darknet', art: { style: 'circuit', side: 'right', empty: .5 }, text: T('JetBrains Mono', 500, { size: .4, width: .55, kfont: 'JetBrains Mono' }), finish: { grain: .3, scan: .35, vignette: .3 } } },
  { id: 'riso', name: 'Riso poster', tags: ['warm', 'bold', 'print', 'sans'], pair: ['Anton', 400, 'Inter'],
    r: { theme: 'ember', art: { style: 'halftone', side: 'right', empty: .35 }, texture: { kind: 'riso', amount: .6, blend: 'multiply' }, text: T('Anton', 400, { size: .78, width: .56, upper: true, leading: .15 }), finish: { grain: .35 } } },
  { id: 'magazine', name: 'Magazine', tags: ['light', 'editorial', 'photo', 'serif'], pair: ['Playfair Display', 700, 'Source Sans 3'],
    r: { theme: 'bone', details: { items: ['magazine'] }, art: { style: 'contours', side: 'right', empty: .7, weight: .2 }, text: T('Playfair Display', 700, { size: .58, width: .5, kfont: 'Source Sans 3' }), photo: { treat: 'original', fill: true }, finish: { grain: .15 } } },
  { id: 'glass', name: 'Ribbed glass', tags: ['dark', 'modern', 'gradient', 'sans'], pair: ['Geist', 600, 'Geist Mono'],
    r: { theme: 'plum', art: { style: 'fluid', side: 'right', empty: .3 }, gl: { fx: 'glass', amount: .5 }, details: { items: ['glass'] }, text: T('Geist', 600, { size: .5, width: .5, kfont: 'Geist Mono' }), finish: { grain: .25 } } },
  { id: 'woodcut', name: 'Woodcut', tags: ['warm', 'print', 'classic', 'serif'], pair: ['Young Serif', 400, 'Inter'],
    r: { theme: 'sepia', art: { style: 'woodcut', side: 'right', empty: .4 }, texture: { kind: 'kraft', amount: .55, blend: 'multiply' }, text: T('Young Serif', 400, { size: .52, width: .5 }), finish: { grain: .3 } } },
  { id: 'minimal', name: 'Quiet mono', tags: ['mono', 'minimal', 'calm', 'sans'], pair: ['Inter Tight', 600, 'Inter'],
    r: { theme: 'monoB', art: { style: 'contours', side: 'right', empty: .72, weight: .2 }, text: T('Inter Tight', 600, { size: .38, width: .45 }), finish: { grain: .2 } } },
  { id: 'aurora', name: 'Aurora', tags: ['dark', 'calm', 'nature', 'gradient'], pair: ['Newsreader', 600, 'Inter'],
    r: { theme: 'forest', art: { style: 'waves', side: 'bottom', empty: .4 }, decor: { on: true, kind: 'dust', where: 'empty', amount: .35 }, gl: { fx: 'beams', amount: .45 }, text: T('Newsreader', 600, { size: .5, width: .6, y: .3 }), finish: { grain: .3 } } },
  { id: 'pop', name: 'Pop bars', tags: ['bold', 'colourful', 'playful', 'sans'], pair: ['Bricolage Grotesque', 700, 'Inter'],
    r: { theme: 'signal', art: { style: 'bars', side: 'right', barLayout: 'radial', empty: .3 }, text: T('Bricolage Grotesque', 700, { size: .52, width: .36, tracking: -.1 }), finish: { grain: .2 } } },
  { id: 'didot', name: 'Classic Didot', tags: ['light', 'classic', 'serif', 'calm'], pair: ['GFS Didot', 400, 'Inter'],
    r: { theme: 'paper', art: { style: 'ring', side: 'right', empty: .5, weight: .15 }, details: { items: ['corners'] }, text: T('GFS Didot', 400, { size: .58, width: .5 }), finish: { grain: .12 } } },
  { id: 'pixel', name: 'Pixel arcade', tags: ['dark', 'retro', 'bold', 'playful'], pair: ['Press Start 2P', 400, 'JetBrains Mono'],
    r: { theme: 'noir', art: { style: 'dithergrad', side: 'right', empty: .55 }, text: T('Press Start 2P', 400, { size: .3, width: .62, leading: .6, kfont: 'JetBrains Mono' }), finish: { grain: .1, scan: .25 } } },
];

// numbers that make a look stronger or weaker, like Lightroom's preset Amount (0 to 200%)
export const STRENGTH = ['finish.grain', 'finish.vignette', 'finish.scan', 'finish.paper', 'finish.grunge', 'finish.fxAmount', 'gl.amount', 'decor.amount', 'texture.amount', 'bg.glow'];
const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const set = (o, p, v) => { const k = p.split('.'), last = k.pop(); k.reduce((a, x) => a[x], o)[last] = v; };
export function strengthBase(r) { const b = {}; for (const p of STRENGTH) { const v = get(r, p); if (typeof v === 'number') b[p] = v; } return b; }
export function setStrength(r, base, k) { for (const [p, v] of Object.entries(base)) set(r, p, Math.min(1, Math.max(0, v * k))); return r; }
