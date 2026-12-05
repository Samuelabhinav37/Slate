import { W, H, setSize, THEME_GROUPS, THEMES, ICONS, FONTS, STYLE_GROUPS, STYLE_NAMES, TREATMENTS, TREAT_NAMES, render, defaultRecipe, themeOf, photoBox, symbolBox, textLayout } from './engine.js';
import { ideas, MOODS } from './ideas.js';
import { USES, SIZES, DEFAULT_SIZE, sizeOf } from './sizes.js';
import { DETAILS, DETAIL_PAIRS, TEXTURES, STICKERS, stickerBox, stickerPath, scatter } from './layers.js';
import { zip, pdf, pictureSnippet, record, videoType } from './export.js';
import { GL_FX, glAvailable } from './gl.js';
import { svgToSymbol, searchIcons, loadIcon, searchPhotos, loadPhoto, moodFrom } from './services.js';
import { askAI, getKey, setKey } from './ai.js';
import { PAIRS, fontList, loadFont, isReady, categoryOf } from './fonts.js';
import { record as learnTags, rank, moreLike, liked, value } from './taste.js';
import { LOOKS, FIELD_NOTES, strengthBase, setStrength } from './looks.js';
import { openStart, photoTags, keywords as keywordsOf } from './start.js';
import { makeHome } from './home.js';
import { makeBoard } from './board.js';
import { NEW, itemBox, colourOf } from './items.js';
import { hitTurned, snapMove, alignShift } from './edit.js';

/* ---------- small helpers ---------- */
const $ = id => document.getElementById(id);
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const clone = o => JSON.parse(JSON.stringify(o));
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full: looks are a nicety */ } };
const get = (o, p) => p.split('.').reduce((a, k) => a?.[k], o);
const set = (o, p, v) => { const k = p.split('.'), last = k.pop(); k.reduce((a, x) => a[x], o)[last] = v; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const pick = a => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => +(a + Math.random() * (b - a)).toFixed(2);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ALL_STYLES = Object.values(STYLE_GROUPS).flat().filter(s => s !== 'plain');
const FX = TREATMENTS.filter(t => !['original', 'soft'].includes(t));
const BLENDS = [['source-over', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['soft-light', 'Soft light'], ['difference', 'Difference'], ['lighten', 'Lighten'], ['darken', 'Darken'], ['luminosity', 'Luminosity']];
const iconSvg = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${p}"/></svg>`;
const deepMerge = (a, b) => { for (const [k, v] of Object.entries(b || {})) a[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' ? deepMerge(a[k], v) : v; return a; };
// _edit marks text being typed into; it never outlives a page load
const normalize = r => { const n = deepMerge(defaultRecipe(r.title || 'Untitled', r.cat || ''), r); delete n.text._edit; n.items.forEach(i => { delete i._edit; if (i.type === 'text') { i.shadow ??= false; i.outline ??= 0; } }); return n; };

/* ---------- state ---------- */
const cv = $('cv'), ctx = cv.getContext('2d', { willReadFrequently: true });
const assets = {};                         // photo id -> ImageBitmap (not saved)
let R, sel = 'none', many = [], panel = 'foryou', editSub = null, size = DEFAULT_SIZE, sizeKey = '', view = 0, preview = null, nextId = Date.now(), shift = 0;   // photo ids stay unique across designs (one shared photo store)
let suggestions = [], aiLooks = [], aiNote = '';
const past = [], future = [];
const moods = new Set(load('slate:moods', ['Dark']));
let looks = load('slate:looks', []), rolls = [];

await Promise.all(Object.entries(FONTS).map(([n, f]) => new FontFace(n, `url(fonts/${f.file})`, { weight: f.w }).load().then(x => document.fonts.add(x)).catch(() => {})));

function start() {
  const fromLink = location.hash.startsWith('#r=') && (() => { try { return JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(3))))); } catch { return null; } })();
  R = normalize(fromLink || load('slate:current', null) || { title: 'Two-Key Lock (Public-Key Cryptography)', cat: 'Cryptography', symbol: { icon: 'key', on: true } });
  if (fromLink) { R.photos = []; history.replaceState(null, '', location.pathname); curId = null; }
  return !!fromLink;
}

/* ---------- history ---------- */
function commit(label) { if (playing) stopPlay(); past.push({ r: JSON.stringify(R), label }); if (past.length > 100) past.shift(); future.length = 0; }
function undo() { const p = past.pop(); if (!p) return; if (lastPick && Date.now() - lastPick.t < 6e4) { learn('undo', lastPick.tags); lastPick = null; } future.push({ r: JSON.stringify(R), label: p.label }); R = JSON.parse(p.r); fixSel(); refresh(true); toast('Undid: ' + p.label); }
function redo() { const f = future.pop(); if (!f) return; past.push({ r: JSON.stringify(R), label: f.label }); R = JSON.parse(f.r); fixSel(); refresh(true); toast('Redid: ' + f.label); }
function fixSel() {
  if (sel === 'many') { many = many.filter(id => boxOf(id)); if (many.length < 2) { sel = many[0] || 'none'; many = []; } return; }
  if (sel !== 'art' && sel !== 'none' && !boxOf(sel)) sel = 'none';
}

/* ---------- drawing ---------- */
let raf = 0, saveT = 0, rebuild = false;
const refs = { drawer: [], ctx: [], pop: [] };
function refresh(full) {
  if (full) rebuild = true;
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(() => {
    applySize();
    if (rebuild) { rebuild = false; buildDrawer(); buildCtx(); }
    draw();
    for (const f of [...refs.drawer, ...refs.ctx, ...refs.pop]) f();
    $('undo').disabled = !past.length; $('redo').disabled = !future.length;
    if (document.activeElement !== $('title')) $('title').value = R.title;
    clearTimeout(saveT); saveT = setTimeout(() => { store('slate:current', R); saveDesign(); }, 600);
  });
}
// the size being edited; every chosen size draws from the same recipe
const activeSize = () => sizeOf(R.sizes.includes(size) ? size : (size = R.sizes[0]), R.customSize);
function applySize() {
  const s = activeSize(), k = s.id + s.w + 'x' + s.h; setSize(s.w, s.h);
  if (k === sizeKey) return; sizeKey = k;
  cv.width = Math.round(W); cv.height = Math.round(H);
  $('board').style.setProperty('--ar', s.w / s.h); $('size').textContent = `${s.name}, ${s.w} × ${s.h}`;
}
/* ---------- linked sizes: master design -> shape rules -> per-size nudges ---------- */
// a preview keeps the main size of the formats it will grow into, so its one picture already follows that format's job
const masterOf = r => (r.formats || r.sizes).includes(r.master) ? r.master : r.sizes[0];
const shapeOf = s => { const a = s.w / s.h; return a < .9 ? 'tall' : a < 1.3 ? 'square' : a > 2.3 ? 'xwide' : 'wide'; };
const TURN = { right: 'bottom', left: 'top', center: 'center', top: 'top', bottom: 'bottom' };
function effective(r, id = size) {
  const s = sizeOf(id, r.customSize), m = sizeOf(masterOf(r), r.customSize), e = clone(r), to = shapeOf(s);
  e.small = Math.min(s.w, s.h) < 500;
  // shortcut: rules only start from a wide master (the usual cover); other masters keep their layout everywhere
  if (r.autoLayout !== false && id !== masterOf(r) && shapeOf(m) === 'wide' && to !== 'wide') {
    if (to === 'tall') {
      e.art.side = TURN[r.art.side] || 'bottom';
      if (r.art.side !== 'center') [e.symbol.x, e.symbol.y] = [r.symbol.y, r.symbol.x];
      e.text.y = e.art.side === 'top' ? .72 : .28; e.text.width = Math.min(1, r.text.width + .3);
    } else if (to === 'square') { e.text.width = Math.min(1, r.text.width + .15); e.art.empty = r.art.empty * .8; }
    else { e.art.empty = Math.min(.85, r.art.empty + .15); e.text.width = r.text.width * .7; e.symbol.size = r.symbol.size * .9; }
  }
  if (id !== masterOf(r) && r.nudge?.[id]) deepMerge(e, clone(r.nudge[id]));
  return e;
}
const isMaster = () => size === masterOf(R);
const nudged = id => !!R.nudge?.[id] && Object.keys(R.nudge[id]).length > 0;
// canvas edits (drag, scroll, arrows, bars) change the master, or only this size when it is not the master
function part(k) {
  if (isMaster()) return R[k];
  const e = effective(R)[k];
  return new Proxy(e, { set(t, key, v) { t[key] = v; const n = ((R.nudge ||= {})[size] ||= {}); (n[k] ||= {})[key] = v; return true; } });
}
function resetSize(id) { commit('Reset to master'); delete R.nudge[id]; refresh(true); }
// run fn at another size, then go back to the active one
function withSize(s, fn) { try { return fn(setSize(s.w, s.h)); } finally { applySize(); } }
function draw() {
  applySize();
  withFonts(preview || R, draw);
  render(ctx, effective(preview || R), assets, { fast: moving });
  $('resetSize').hidden = isMaster() || !nudged(size) || view > 0;
  drawBars(); drawSel();
  const b = $('board'); b.classList.toggle('preview', view > 0); b.classList.toggle('col', view === 2); b.classList.toggle('light', !!themeOf(R).light);
  $('ctx').hidden = view > 0; if (view) $('pop').hidden = true;
  if (view) { $('hdr').style.backgroundImage = `url(${cv.toDataURL('image/jpeg', .85)})`; $('htitle').textContent = R.title; $('hcat').textContent = R.cat || 'Field notes'; }
  $('fav').classList.toggle('on', looks.some(l => l.key === lookKey()));
  $('board').hidden = view === 3; $('sizesv').hidden = view !== 3; if (view === 3) drawSizes();
}
function drawSizes() {
  const box = $('sizesv'), k = JSON.stringify([R.sizes, R.customSize, size, R.master, Object.keys(R.nudge || {})]);
  if (box.dataset.k !== k) {
    box.dataset.k = k; box.innerHTML = '';
    for (const id of R.sizes) {
      const s = sizeOf(id, R.customSize), h = 220, w = Math.round(h * s.w / s.h);
      const b = el(`<button class="szc${id === size ? ' on' : ''}" title="Edit at this size"><canvas width="${Math.min(w, 480)}" height="${Math.round(Math.min(w, 480) * s.h / s.w)}"></canvas><span>${esc(s.name)}</span><small class="mono">${s.w} × ${s.h}</small><small class="warn" hidden>Photo too small</small>${id === masterOf(R) ? '<small class="tag">Master</small>' : nudged(id) ? '<small class="tag">Edited <i role="button" tabindex="0">Reset to master</i></small>' : ''}</button>`);
      b.querySelector('i')?.addEventListener('click', e => { e.stopPropagation(); resetSize(id); });
      b.onclick = () => { size = id; view = 0; document.querySelectorAll('#views button').forEach(x => x.classList.toggle('on', x.dataset.v === '0')); refresh(true); };
      box.append(b);
    }
  }
  [...box.children].forEach((b, i) => {
    const s = sizeOf(R.sizes[i], R.customSize);
    thumb(b.firstChild, () => lite(R), s);
    b.ondblclick = () => { commit('Set master size'); R.master = R.sizes[i]; refresh(true); };
    // photos stay pixels: warn when one is smaller than the area it fills at this size
    b.querySelector('.warn').hidden = !withSize(s, k => R.photos.some(p => p.on && assets[p.id] && assets[p.id].width < photoBox(p).w * k));
  });
}

// thumbnails render a frame at a time so the page never stalls
const thumbQ = [];
function thumb(canvas, recipe, s) { if (thumbQ.some(q => q[0] === canvas)) return; thumbQ.push([canvas, recipe, s]); if (thumbQ.length === 1) requestAnimationFrame(runThumbs); }
function runThumbs() {
  const t0 = performance.now();
  while (thumbQ.length && performance.now() - t0 < 12) {
    const [c, r, s] = thumbQ.shift(); if (!c.isConnected) continue;
    const go = k => render(c.getContext('2d'), effective(typeof r === 'function' ? r() : r, s ? s.id : size), assets, { scale: k, thumb: true });
    if (s) withSize(s, k => go(c.width / s.w * k)); else go(c.width / W);
  }
  if (thumbQ.length) requestAnimationFrame(runThumbs);
}
function card(recipe, label, small, { w = 300, onPick, hover = true, onMore } = {}) {
  const b = el(`<button class="card"><canvas width="${w}" height="${Math.round(w * H / W)}"></canvas><span>${esc(label)}</span>${small ? `<small>${esc(small)}</small>` : ''}${onMore ? '<i class="more" role="button" title="More like this" aria-label="More like this">More like this</i>' : ''}</button>`);
  const r0 = () => typeof recipe === 'function' ? recipe() : recipe;
  thumb(b.firstChild, recipe); withFonts(r0(), () => thumb(b.firstChild, recipe));
  if (hover) { let ht; b.onmouseenter = () => { preview = r0(); draw(); const p = preview; ht = setTimeout(() => learn('preview', tagsOf(p)), 2000); }; b.onmouseleave = () => { clearTimeout(ht); preview = null; draw(); }; }
  b.onclick = e => { if (onMore && e.target.closest('.more')) { onMore(); return; } preview = null; onPick(); lastPick = { t: Date.now(), tags: tagsOf(R) }; learn('pick', lastPick.tags); };
  return b;
}
// a recipe's fonts, loaded once; then() redraws whatever needed them
const fontsOf = r => { const T = r?.text; if (!T) return []; return [...(T.on ? [[T.font, T.w || 600]] : []), ...(T.on && T.kicker ? [[T.kfont || 'Inter', 500]] : []), ...(r.items || []).filter(i => i.type === 'text').map(i => [i.font, i.w || 400])].filter(([f, w]) => !isReady(f, w)); };
const loadFonts = need => Promise.all(need.map(([f, w]) => loadFont(f, w).catch(() => {})));
function withFonts(r, then) { const need = fontsOf(r); if (need.length) loadFonts(need).then(() => then()); }
const lite = r => ({ ...r, finish: { ...r.finish, grain: 0, paper: 0 } });

/* ---------- controls (shared by panels and popovers) ---------- */
const pct = v => Math.round(v * 100);
function field(box, label, path, min = 0, max = 1, step = .01, fmt, refsArr = refs.drawer) {
  fmt = fmt || (min >= 0 && max <= 1 ? pct : v => (+v).toFixed(step >= 1 ? 0 : 2));
  const f = el(`<div class="field"><div class="lb"><span>${label}</span><span class="mono"></span></div><input type="range" min="${min}" max="${max}" step="${step}" aria-label="${label}"></div>`);
  const i = f.querySelector('input'), o = f.querySelector('.mono');
  i.onpointerdown = i.onkeydown = () => { if (!i.dataset.c) { commit('Changed ' + label.toLowerCase()); i.dataset.c = 1; } };
  i.onchange = () => delete i.dataset.c;
  i.oninput = () => { set(R, path, +i.value); refresh(); };
  // double-click resets, like most editors; photo and sticker paths fall back to their own defaults
  const def = get(defaultRecipe('', ''), path) ?? { amount: .3, contrast: 0, bright: 0, sat: 0, highlights: 0, shadows: 0, warm: 0, fade: 0, cz: 1, cx: 0, cy: 0, radius: .12, scale: .42, rotate: 0, opacity: 1, size: .35 }[path.split('.').pop()];
  if (def != null && !path.startsWith('items.')) { f.title = 'Double-click to reset'; i.ondblclick = () => { commit('Reset ' + label.toLowerCase()); set(R, path, def); refresh(); }; }
  refsArr.push(() => { const v = get(R, path); if (v == null) return; i.value = v; o.textContent = fmt(v); });
  box.append(f); return f;
}
function segc(box, label, path, opts, refsArr = refs.drawer, after) {
  const f = el(`<div class="field">${label ? `<div class="lb"><span>${label}</span></div>` : ''}<div class="seg"></div></div>`), s = f.lastChild;
  for (const [v, l] of opts) { const b = el(`<button data-v="${v}">${l}</button>`); b.onclick = () => { commit('Changed ' + (label || path).toLowerCase()); const cur = get(R, path); set(R, path, typeof cur === 'number' ? +v : typeof cur === 'boolean' ? v === 'true' : v); after?.(); refresh(); }; s.append(b); }
  refsArr.push(() => s.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(get(R, path)))));
  box.append(f); return f;
}
function togglec(box, label, path, refsArr = refs.drawer) {
  const f = el(`<div class="tg"><span>${label}</span><button class="sw2" aria-label="${label}"></button></div>`), b = f.lastChild;
  b.onclick = () => { commit((get(R, path) ? 'Turned off ' : 'Turned on ') + label.toLowerCase()); set(R, path, !get(R, path)); refresh(true); };
  refsArr.push(() => b.classList.toggle('on', !!get(R, path)));
  box.append(f); return f;
}
function selectc(box, label, path, opts, refsArr = refs.drawer, full) {
  const f = el(`<div class="field"><div class="lb"><span>${label}</span></div><select class="sel"></select></div>`), s = f.lastChild;
  for (const [v, l] of opts) s.append(new Option(l, v));
  s.onchange = () => { commit('Changed ' + (label || path.split('.').pop()).toLowerCase()); set(R, path, s.value); if (full) rebuild = true; refresh(full); };
  refsArr.push(() => { s.value = get(R, path); });
  box.append(f); return f;
}
function iconGrid(box, path, withNone, refsArr = refs.drawer) {
  const g = el('<div class="icons"></div>');
  for (const [k, p] of Object.entries(ICONS)) {
    if (k === 'none' && !withNone) continue;
    const b = el(`<button title="${k}" aria-label="${k}">${p ? iconSvg(p) : '–'}</button>`);
    b.onclick = () => { commit('Changed symbol'); set(R, path, k); if (path === 'symbol.icon') R.symbol.on = k !== 'none'; refresh(); };
    b.onmouseenter = () => { preview = clone(R); set(preview, path, k); draw(); }; b.onmouseleave = () => { preview = null; draw(); };
    refsArr.push(() => b.classList.toggle('on', get(R, path) === k)); g.append(b);
  }
  box.append(g);
}

/* ---------- ideas ---------- */
function fromIdea(I) {
  const r = normalize({ title: R.title, cat: R.cat, series: R.series });
  r.photos = clone(R.photos); r.text = clone(R.text);
  r.theme = I.theme; r.seed = I.seed ?? Math.floor(Math.random() * 1e6);
  Object.assign(r.art, { style: I.style, side: I.side });
  for (const k of ['density', 'weight', 'empty']) if (I[k] != null) r.art[k] = clamp(+I[k], 0, 1);
  r.symbol.icon = I.icon || 'none'; r.symbol.on = r.symbol.icon !== 'none';
  placeSymbol(r);
  r.finish.fx = I.fx || 'none'; if (r.finish.fx !== 'none') Object.assign(r.finish, { fxAmount: .35, fxMix: .85 });
  r.finish.grunge = I.grunge || 0;
  return r;
}
function placeSymbol(r) {
  const s = r.symbol, side = r.art.side;
  s.x = side === 'left' ? .2 : side === 'right' ? .8 : side === 'center' ? .5 : .72; s.y = side === 'center' ? .5 : side === 'top' ? .2 : side === 'bottom' ? .8 : .72; s.size = side === 'center' ? .3 : .2;
}
function suggest() { suggestions = ideas(R.title + ' ' + (R.cat || ''), [...moods], 6, shift).map(fromIdea); }
async function runAI(btn, status) {
  if (!getKey()) { toast('Add your Claude API key in Settings'); setPanel('settings'); return; }
  btn.classList.add('busy'); status.className = 'status'; status.textContent = 'Asking Claude for ideas';
  try {
    const out = await askAI({ title: R.title, category: R.cat, note: aiNote, moods: [...moods] });
    aiLooks = out.map(l => ({ r: fromIdea({ ...l, fx: l.effect }), why: l.why }));
    status.textContent = '';
    refresh(true);
  } catch (e) { status.className = 'status err'; status.textContent = e.message || 'Could not reach Claude'; }
  btn.classList.remove('busy');
}

/* ---------- shuffle (Space / C / S) ---------- */
function randColours() { R.theme = pick(Object.keys(THEMES)); R.custom = null; R.bg.type = pick(['linear', 'linear', 'radial', 'solid']); R.bg.angle = rnd(0, 1); R.bg.glow = rnd(.2, .8); }
function randShapes() {
  const A = R.art; A.style = pick(ALL_STYLES); A.side = pick(['left', 'right', 'right', 'center']);
  A.density = rnd(.25, .8); A.weight = rnd(.2, .7); A.empty = A.side === 'center' ? rnd(0, .4) : rnd(.35, .7);
  A.barShape = pick(['pyramid', 'v', 'wave', 'noise']); A.barLayout = pick(['linear', 'linear', 'radial', 'orbit']); A.peaks = 1 + Math.floor(Math.random() * 4); A.minDepth = rnd(0, .5); A.gap = rnd(0, .5); A.relief = rnd(.3, 1);
  A.panX = A.panY = 0; A.zoom = 1; R.seed = Math.floor(Math.random() * 1e6); placeSymbol(R);
}
function shuffle(kind) {
  commit(kind === 'C' ? 'Shuffled colours' : kind === 'S' ? 'Shuffled shapes' : 'Shuffled');
  if (kind !== 'S') randColours();
  if (kind !== 'C') randShapes();
  rolls.unshift(JSON.stringify(R)); rolls = rolls.slice(0, 24);
  refresh(true);
}

/* ---------- taste: learned on this device only ---------- */
const taste = load('slate:taste', {});
let lastPick = null, beforeLook = null;
const GROUP_TAG = { Dark: 'dark', Warm: 'warm', 'Black & white': 'mono', Light: 'light' };
const themeTag = Object.fromEntries(Object.entries(THEME_GROUPS).flatMap(([g, l]) => Object.keys(l).map(k => [k, GROUP_TAG[g] || g.toLowerCase()])));
// the trial group is not a taste, so it gets no word of its own
const styleTag = Object.fromEntries(Object.entries(STYLE_GROUPS).flatMap(([g, l]) => l.map(st => [st, g === 'New' ? null : g.toLowerCase()])));
const CAT_TAG = { serif: 'serif', 'sans-serif': 'sans', display: 'bold', handwriting: 'hand', monospace: 'technical' };
const lookOf = r => r?.look && LOOKS.find(l => l.id === r.look.id);
function tagsOf(r) {
  const L = lookOf(r);
  return ['style:' + r.art.style, styleTag[r.art.style], themeTag[r.theme], ...(r.text?.on ? [CAT_TAG[categoryOf(r.text.font)], 'font:' + r.text.font] : []),
    ...(r.photos?.length ? ['photo', ...r.photos.flatMap(p => p.tags || [])] : []), ...(r.texture && r.texture.kind !== 'none' ? ['paper'] : []), ...(L ? ['look:' + L.id, ...L.tags] : [])].filter(Boolean);
}
const lookTags = L => ['look:' + L.id, ...L.tags, themeTag[L.r.theme], ...(L.r.art?.style ? ['style:' + L.r.art.style, styleTag[L.r.art.style]] : [])].filter(Boolean);
function learn(action, tags = tagsOf(R)) { learnTags(taste, tags, action); store('slate:taste', taste); }
// the order is worked out once per visit to the panel, so tiles do not jump while you edit
let lookOrder = null;
const rankedLooks = () => lookOrder ||= rank(taste, LOOKS, lookTags);
// the look used most this month, once it is clearly a habit
const usualLook = () => LOOKS.map(L => [L, value(taste, 'look:' + L.id)]).filter(x => x[1] > 12).sort((a, b) => b[1] - a[1])[0]?.[0];

let brand = load('slate:brand', { on: false, colours: null, font: null, logo: null });
function applyBrand(r) {
  if (!brand.on) return r;
  if (brand.colours) r.custom = { ...brand.colours };
  if (brand.font && r.text.on) Object.assign(r.text, brand.font);
  if (brand.logo) Object.assign(r.symbol, brand.logo, { on: true });
  return r;
}
// a Look filled with this cover's title, photos, symbol and sizes
function lookRecipe(L, from = R) {
  const r = normalize({ title: from.title, cat: from.cat, series: from.series });
  for (const k of ['sizes', 'customSize', 'master', 'autoLayout', 'nudge', 'symbol', 'seed', 'photos', 'items']) r[k] = clone(from[k]);
  const { photo, ...rest } = clone(L.r); deepMerge(r, rest);
  if (photo) r.photos.forEach(p => Object.assign(p, photo));
  applyBrand(r);
  r.look = { id: L.id, k: 1, base: strengthBase(r) };
  return r;
}
function applyLook(L) { const r = lookRecipe(L); commit('Used the ' + L.name.toLowerCase() + ' look'); beforeLook = clone(R); R = r; fixSel(); refresh(true); }
function applyPair([f, w, k]) { commit('Changed type pair'); const it = selItem(); if (it?.type === 'text') Object.assign(it, { font: f, w }); else Object.assign(R.text, { on: true, font: f, w, kfont: k, kicker: R.text.kicker || !!R.cat }); recentFont(f, w); refresh(true); }
function setFont(f, w) { commit('Changed font'); const it = selItem(); if (it?.type === 'text') Object.assign(it, { font: f, w }); else Object.assign(R.text, { on: true, font: f, w }); recentFont(f, w); refresh(true); }
function recentFont(f, w) { const l = load('slate:recentFonts', []).filter(x => x[0] !== f); l.unshift([f, w]); store('slate:recentFonts', l.slice(0, 8)); }
const ALL_PAIRS = Object.values(PAIRS).flat();
// Shuffle one layer, keep the rest
function shuffleLayer(id) {
  if (id === 'base') return shuffle('A');
  commit('Shuffled ' + id);
  if (id === 'subject') { if (R.photos.length) R.photos.forEach(p => p.treat = pick(FX)); else { R.symbol.icon = pick(Object.keys(ICONS).filter(k => k !== 'none')); R.symbol.on = true; } }
  if (id === 'text') { const [f, w, k] = pick(ALL_PAIRS); Object.assign(R.text, { on: true, font: f, w, kfont: k }); }
  if (id === 'finish') {
    R.finish.grain = rnd(.1, .5); R.finish.vignette = rnd(0, .35); R.gl.fx = pick(['none', 'none', 'bloom', 'grainblur', 'beams', 'glass', 'vignettefx']); R.gl.amount = rnd(.3, .6);
    R.details.items = Math.random() < .5 ? [...pick(DETAIL_PAIRS)] : [];
  }
  refresh(true);
}

/* ---------- Try styles: your cover in one look at a time, keep or skip ---------- */
function openFeed() {
  const s = activeSize(); let queue = rankedLooks(), i = 0, grid = false;
  const o = el(`<div class="feed" role="dialog" aria-modal="true" aria-label="Try styles"><div class="fhead"><b>Try styles</b><span class="fn"></span><span class="sp"></span><button class="btn fg">Grid</button><button class="ib fx" aria-label="Close">×</button></div><div class="fbody"></div><div class="fbar"><button class="btn" data-a="skip">Skip <kbd>←</kbd></button><button class="btn" data-a="more">More like this <kbd>↑</kbd></button><button class="btn" data-a="keep">Like <kbd>→</kbd></button><button class="pill pri" data-a="use">Use this <kbd>Enter</kbd></button></div></div>`);
  const body = o.querySelector('.fbody'), name = o.querySelector('.fn');
  const close = () => { o.remove(); document.removeEventListener('keydown', keys, true); };
  function show() {
    body.innerHTML = '';
    if (grid) {
      const g = el('<div class="grid three"></div>');
      for (const L of queue) g.append(card(() => lite(lookRecipe(L)), L.name, null, { w: 260, hover: false, onPick: () => { close(); applyLook(L); } }));
      body.append(g); name.textContent = queue.length + ' looks'; o.querySelector('.fbar').hidden = true; return;
    }
    o.querySelector('.fbar').hidden = false;
    const L = queue[i], r = lookRecipe(L), k0 = Math.min((innerWidth * .82) / s.w, (innerHeight - 190) / s.h);
    const c = el(`<canvas width="${Math.round(s.w * k0)}" height="${Math.round(s.h * k0)}"></canvas>`); body.append(c);
    const paint = () => withSize(s, k => render(c.getContext('2d'), effective(r, s.id), assets, { scale: c.width / s.w * k }));
    paint(); withFonts(r, paint);
    name.textContent = `${L.name}, ${i + 1} of ${queue.length}`;
  }
  function act(a) {
    const L = queue[i];
    if (a === 'skip') { learn('skip', lookTags(L)); i = (i + 1) % queue.length; }
    if (a === 'keep') { learn('keep', lookTags(L)); i = (i + 1) % queue.length; toast('Liked ' + L.name); }
    if (a === 'more') { queue = [L, ...moreLike(lookTags(L), queue.filter(x => x !== L), lookTags)]; i = 1; }
    if (a === 'use') { close(); applyLook(L); learn('pick', lookTags(L)); return; }
    show();
  }
  function keys(e) {
    const k = e.key; e.stopImmediatePropagation();
    if (k === 'Escape') return close();
    if (k.toLowerCase() === 'g') { grid = !grid; return show(); }
    if (grid) return;
    if (k === 'ArrowLeft') act('skip'); else if (k === 'ArrowRight') act('keep'); else if (k === 'ArrowUp') act('more'); else if (k === 'Enter') act('use'); else return;
    e.preventDefault();
  }
  o.querySelector('.fbar').onclick = e => { const b = e.target.closest('[data-a]'); if (b) act(b.dataset.a); };
  o.querySelector('.fx').onclick = close; o.querySelector('.fg').onclick = () => { grid = !grid; show(); };
  document.addEventListener('keydown', keys, true); document.body.append(o); show();
}

/* ---------- My looks ---------- */
const lookKey = () => JSON.stringify({ ...R, photos: [] });
// style usage, kept only in this browser: most used styles list first
const uses = load('slate:uses', {});
function bump() {
  uses[R.art.style] = (uses[R.art.style] || 0) + 1; store('slate:uses', uses); learn('download');
  const { title, cat, series, photos, sizes, customSize, master, nudge, ...look } = R; store('slate:last', look);
}
function toggleFav() {
  const k = lookKey(), i = looks.findIndex(l => l.key === k);
  if (i >= 0) { looks.splice(i, 1); toast('Removed from My looks'); }
  else {
    learn('heart');
    const c = new OffscreenCanvas(300, 158); withSize(SIZES[DEFAULT_SIZE], () => render(c.getContext('2d'), lite(R), assets, { scale: .25, thumb: true }));
    c.convertToBlob({ type: 'image/jpeg', quality: .8 }).then(b => { const fr = new FileReader(); fr.onload = () => { looks.unshift({ key: k, img: fr.result, name: STYLE_NAMES[R.art.style] + ', ' + THEMES[R.theme].name }); looks = looks.slice(0, 60); store('slate:looks', looks); refresh(true); }; fr.readAsDataURL(b); });
    toast('Saved to My looks');
  }
  store('slate:looks', looks); refresh(true);
}

/* ---------- drawer panels ---------- */
const drawer = $('drawer');
// four layers: Base, Subject, Text, Finish. Older panel names land on the right layer and tab
const LAYERS = {
  base: ['Style', '', [['styles', 'Lines'], ['colours', 'Colour'], ['layout', 'Paper']]],
  subject: ['Photos', '', [['photos', 'Photos'], ['elements', 'Icons']]],
  finish: ['Effects', '', [['effects', 'Effects'], ['details', 'Details']]],
};
const WHERE = { ideas: ['foryou'], looks: ['foryou'], make: ['sizes'], base: ['base'], subject: ['subject'], text: ['text'], finish: ['finish'], styles: ['base', 'styles'], colours: ['base', 'colours'], layout: ['base', 'layout'], photos: ['subject', 'photos'], elements: ['subject', 'elements'], effects: ['finish', 'effects'], details: ['finish', 'details'] };
const tabs = load('slate:tabs', { base: 'styles', subject: 'photos', finish: 'effects' });
// what Edit shows: a layer opened by hand (while the selection stays the same), else the selected thing, else the list of everything
function editView() {
  if (editSub && (editSub.rail || editSub.sel === sel)) return editSub.p;   // a panel picked on the rail stays put while you click around the cover
  if (sel === 'art') return 'base';
  if (sel === 'text') return 'text';
  if (sel === 'symbol' || sel.startsWith('sticker:')) { tabs.subject = 'elements'; return 'subject'; }
  if (sel.startsWith('photo:')) { tabs.subject = 'photos'; return 'subject'; }
  if (sel.startsWith('item:')) return 'item';
  return 'list';
}
const inPanel = p => { const [to, tab] = WHERE[p] || [p]; return panel === 'edit' && editView() === to && (!tab || tabs[to] === tab); };
const RAIL = { styles: 'base', colours: 'base', layout: 'base', photos: 'subject', elements: 'subject', effects: 'finish', details: 'finish', make: 'sizes', save: 'sizes', ideas: 'foryou', looks: 'foryou' };
let railP = 'foryou';
function setPanel(p) {
  railP = RAIL[p] || p;
  if (document.body.classList.contains('nodrawer')) closeDrawer(false);
  let [to, tab] = WHERE[p] || [p]; if (tab) { tabs[to] = tab; store('slate:tabs', tabs); }
  if (LAYERS[to] || to === 'text') { editSub = { p: to, sel, rail: railP === to }; to = 'edit'; }
  if (to !== panel) lookOrder = null;
  panel = to; $('pop').hidden = true; document.querySelectorAll('#rail button').forEach(b => b.classList.toggle('on', b.dataset.p === railP)); refresh(true);
}
// clicking the open panel's icon again closes the panel, like Figma and VS Code
function closeDrawer(on) { document.body.classList.toggle('nodrawer', on); store('slate:nodrawer', on); }
$('rail').onclick = e => { const b = e.target.closest('button[data-p]'); if (!b) return; if (b.dataset.p === railP && !document.body.classList.contains('nodrawer')) closeDrawer(true); else setPanel(b.dataset.p); };
$('dclose').onclick = () => closeDrawer(true);
if (load('slate:nodrawer', false)) document.body.classList.add('nodrawer');

function buildDrawer() {
  const keep = drawer.scrollTop; drawer.innerHTML = ''; refs.drawer = [];
  if (LAYERS[panel]) layerPanel(drawer, panel); else PANELS[panel](drawer);
  drawer.scrollTop = keep;
}
let nested = false;
const head = (box, t, sub) => { if (nested) return; box.append(el(`<h3>${t}</h3>`)); };
const layerHead = (box, name, sub, id) => { const h = el(`<div class="lhead"><h3>${name}</h3><button class="btn sm q" title="Shuffle this part, keep the rest">Shuffle</button></div>`); h.lastChild.onclick = () => shuffleLayer(id); box.append(h); };
function layerPanel(box, id) {
  const [name, sub, list] = LAYERS[id];
  layerHead(box, name, sub, id);
  const seg = el('<div class="seg tabs" role="tablist"></div>');
  for (const [k, l] of list) { const b = el(`<button role="tab" aria-selected="${tabs[id] === k}" class="${tabs[id] === k ? 'on' : ''}">${l}</button>`); b.onclick = () => setPanel(k); seg.append(b); }
  box.append(seg);
  nested = true; try { PANELS[tabs[id]](box); } finally { nested = false; }
}
function itemPanel(box, it) {
  if (!it) return;
  const ip = k => `items.${R.items.indexOf(it)}.${k}`;
  box.append(el(`<h3>${esc(itemName(it))}</h3>`));
  if (it.type === 'text') {
    const ed = el('<button class="btn">Edit text</button>'); ed.onclick = () => editText(sel); box.append(ed);
    field(box, 'Size', ip('size'), 8, 240, 1, v => Math.round(v)); field(box, 'Width', ip('width'), .05, 1, .01);
    field(box, 'Letter spacing', ip('tracking'), -.1, .4, .01, pct); field(box, 'Line height', ip('leading'), .8, 2, .01);
    segc(box, 'Align', ip('align'), [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']]);
    togglec(box, 'Shadow', ip('shadow')); field(box, 'Outline', ip('outline'), 0, 12, 1, v => Math.round(v));
  } else {
    if (it.type === 'rect' || it.type === 'ellipse') segc(box, 'Fill', ip('fill'), [['true', 'Solid'], ['false', 'Outline']]);
    field(box, 'Line width', ip('stroke'), 1, 40, 1, v => Math.round(v));
    if (it.type === 'rect') field(box, 'Corners', ip('radius'));
    if (it.type === 'line') segc(box, 'Arrow', ip('arrow'), [['false', 'Off'], ['true', 'On']]);
  }
  segc(box, 'Colour', ip('color'), [['ink', 'Ink'], ['acc', 'Accent'], ['line', 'Lines'], ['bg', 'Back']]);
  field(box, 'Opacity', ip('opacity')); field(box, 'Turn', ip('rotate'), -180, 180, 1, v => Math.round(v) + '°');
  if (it.type === 'text') fontBrowser(box);
}
let useTab = '', pairTab = Object.keys(PAIRS)[0], fontQ = '', fontCat = '', fontN = 40, more = null;
const h4 = (box, t, s) => box.append(el(`<h4>${t}${s ? `<span>${s}</span>` : ''}</h4>`));

const PANELS = {
  foryou(box) {
    const acts = el('<div class="lhead"><h3>Looks</h3><span><button class="btn sm q" title="Or hold B">Compare</button><button class="btn sm q">Try many</button></span></div>'), cmp = acts.querySelector('button');
    acts.querySelectorAll('button')[1].onclick = openFeed; cmp.disabled = !beforeLook;
    cmp.onpointerdown = () => { if (beforeLook) { preview = beforeLook; draw(); } }; cmp.onpointerup = cmp.onpointerleave = () => { if (preview === beforeLook) { preview = null; draw(); } };
    box.append(acts);
    const L = lookOf(R);
    if (L && R.look.base) {
      const f = el('<div class="field cur"><div class="lb"><b>' + esc(L.name) + '</b><span class="mono"></span></div><input type="range" min="0" max="2" step=".01" aria-label="Look strength"></div>'), i = f.querySelector('input'), o = f.querySelector('.mono');
      const show = () => { i.value = R.look.k; o.textContent = pct(R.look.k) + '%'; }; show(); f.title = 'Double-click to reset';
      i.onpointerdown = i.onkeydown = () => { if (!i.dataset.c) { commit('Changed look strength'); i.dataset.c = 1; } }; i.onchange = () => delete i.dataset.c;
      i.oninput = () => { R.look.k = +i.value; setStrength(R, R.look.base, R.look.k); show(); refresh(); };
      i.ondblclick = () => { commit('Reset look strength'); R.look.k = 1; setStrength(R, R.look.base, 1); show(); refresh(); };
      box.append(f);
    }
    const last = load('slate:last', null), usual = usualLook();
    if (last || usual) {
      h4(box, 'Again', 'Same look, this title');
      const g = el('<div class="grid"></div>');
      if (last) { const mk = () => normalize({ ...clone(last), title: R.title, cat: R.cat, series: R.series, sizes: R.sizes, customSize: R.customSize, master: R.master, nudge: R.nudge }); g.append(card(() => lite({ ...mk(), photos: R.photos }), 'Make another like this', 'Your last saved cover', { onPick: () => use(mk(), 'Made another like the last one') })); }
      if (usual) g.append(card(() => lite(lookRecipe(usual)), 'Your usual', usual.name, { onPick: () => applyLook(usual) }));
      box.append(g);
    }
    const list = more ? [more, ...moreLike(lookTags(more), LOOKS.filter(x => x !== more), lookTags)] : rankedLooks();
    const hd = el(`<h4>${more ? 'More like ' + esc(more.name) : 'Looks for you'}${more ? '<span><button class="linkb">Show all</button></span>' : ''}</h4>`);
    hd.querySelector('button')?.addEventListener('click', () => { more = null; refresh(true); });
    box.append(hd);
    const g = el('<div class="grid"></div>');
    for (const Lk of list) { const b = card(() => lite(lookRecipe(Lk)), Lk.name, null, { onPick: () => applyLook(Lk), onMore: () => { more = Lk; drawer.scrollTop = 0; refresh(true); } }); refs.drawer.push(() => b.classList.toggle('on', R.look?.id === Lk.id)); g.append(b); }
    box.append(g);
    if (looks.length || rolls.length) { h4(box, 'Saved'); nested = true; try { PANELS.looks(box); } finally { nested = false; } }
    PANELS.ideas(box, true);
  },
  edit(box) {
    const v = editView();
    if (v !== 'list') {
      if (!editSub?.rail) { const bk = el('<button class="back">‹ Whole cover</button>'); bk.onclick = () => { editSub = null; setSel([]); refresh(true); }; box.append(bk); }
      if (v === 'item') return itemPanel(box, selItem());
      return LAYERS[v] ? layerPanel(box, v) : PANELS[v](box);
    }
    head(box, 'Edit', sel === 'many' ? many.length + ' selected' : 'Click anything on the cover, or a row');
    const t = themeOf(R), fin = R.finish.fx !== 'none' ? TREAT_NAMES[R.finish.fx] : R.gl.fx !== 'none' ? GL_FX[R.gl.fx] : R.finish.grain > .05 ? 'Grain' : 'None';
    const row = (name, val, fn, on) => { const b = el(`<button class="erow${on ? ' on' : ''}"><b>${esc(name)}</b><span>${val}</span></button>`); b.onclick = fn; box.append(b); };
    const open = p => () => { editSub = { p, sel }; refresh(true); };
    row('Background', `${R.art.on ? esc(STYLE_NAMES[R.art.style]) : 'Hidden'} <i class="dot" style="background:${t.line}"></i>`, () => { setSel(['art']); refresh(true); });
    row('Title', R.text.on ? esc(R.text.font) : 'Hidden', () => { if (R.text.on) setSel(['text']); else editSub = { p: 'text', sel }; refresh(true); });
    row('Photos and icon', R.photos.length ? R.photos.length + (R.photos.length > 1 ? ' photos' : ' photo') : R.symbol.on && R.symbol.icon !== 'none' ? esc(R.symbol.icon) : 'None', open('subject'));
    row('Finish', esc(fin), open('finish'));
    const added = ORDER().filter(id => id.startsWith('item:') || id.startsWith('sticker:'));
    if (added.length) {
      h4(box, 'Added', 'Top first');
      for (const id of added) { const it = id.startsWith('item:') ? R.items[+id.slice(5)] : null; row(NAME(id), esc(String(it?.type === 'text' ? it.text : '').slice(0, 24)), e => { setSel(e.shiftKey ? [...new Set([...selIds(), id])] : [id]); refresh(true); }, selIds().includes(id)); }
    }
    h4(box, 'Quick');
    const q = el('<div class="chips"><button class="chip">Shuffle all</button><button class="chip">Colours</button><button class="chip">Shapes</button><button class="chip">Look from an image</button></div>'), [a1, a2, a3, a4] = q.children;
    a1.onclick = () => shuffle('A'); a2.onclick = () => shuffle('C'); a3.onclick = () => shuffle('S');
    a4.onclick = () => { const i = el('<input type="file" accept="image/*">'); i.onchange = () => mood(i.files[0]); i.click(); };
    box.append(q);
  },
  save(box) {
    head(box, 'Save', 'Every size comes from this one cover');
    nested = true; try { PANELS.make(box); } finally { nested = false; }
    downloadPanel(box);
    const list = el('<div class="mlist"></div>'); for (const it of exportItems()) addItem(list, it); box.append(list);
  },
  make(box) {
    head(box, 'Sizes');
    const setSizes = (list, label) => { commit(label); const order = [...Object.keys(SIZES), 'custom']; R.sizes = list.length ? list.sort((a, b) => order.indexOf(a) - order.indexOf(b)) : [DEFAULT_SIZE]; refresh(true); };
    const uh = el('<h4>For<select class="hsel" aria-label="What the sizes are for"></select></h4>'), us = uh.lastChild;
    for (const u of USES) us.append(new Option(u.name, u.id));
    useTab = USES.some(u => u.id === useTab) ? useTab : (USES.find(u => u.sizes.some(([k]) => R.sizes.includes(u.id + '-' + k))) || USES[0]).id;
    us.value = useTab; us.onchange = () => { useTab = us.value; refresh(true); };
    box.append(uh);
    for (const u of USES) {
      if (u.id !== useTab) continue;
      const g = el('<div class="sizes-g"></div>');
      for (const [k, name, w, h] of u.sizes) {
        const id = u.id + '-' + k, on = R.sizes.includes(id), sc = 34 / Math.max(w, h);
        const b = el(`<button class="szt${on ? ' on' : ''}" role="checkbox" aria-checked="${on}"><i style="width:${Math.round(w * sc)}px;height:${Math.round(h * sc)}px"></i><span>${name}</span><small class="mono">${w} × ${h}</small></button>`);
        b.onclick = () => setSizes(on ? R.sizes.filter(i => i !== id) : [...R.sizes, id], (on ? 'Removed ' : 'Added ') + name);
        g.append(b);
      }
      box.append(g);
    }
    h4(box, 'Custom');
    const c = el('<div class="wh"><input class="txt" type="number" min="64" max="8000" placeholder="Width" aria-label="Width"><span>×</span><input class="txt" type="number" min="64" max="8000" placeholder="Height" aria-label="Height"><button class="btn">Use</button></div>'), [cw, ch] = c.querySelectorAll('input');
    if (R.customSize) [cw.value, ch.value] = R.customSize;
    c.querySelector('button').onclick = () => {
      const w = Math.round(+cw.value), h = Math.round(+ch.value);
      if (!(w >= 64 && h >= 64 && w <= 8000 && h <= 8000)) { toast('Width and height from 64 to 8000'); return; }
      commit('Set custom size'); R.customSize = [w, h]; if (!R.sizes.includes('custom')) R.sizes.push('custom'); size = 'custom'; refresh(true);
    };
    box.append(c);
    if (R.sizes.length > 1) { const v = el(`<button class="btn">See all ${R.sizes.length} sizes</button>`); v.onclick = () => $('views').querySelector('[data-v="3"]').click(); box.append(v); }
  },
  sizes(box) { PANELS.make(box); },
  elements(box) {
    head(box, 'Elements', 'Stickers, stars and small details');
    h4(box, 'Stickers', 'Click to add');
    const g = el('<div class="stk"></div>'), t = themeOf(R);
    for (const [k, name] of Object.entries(STICKERS)) {
      const b = el(`<button title="${name}" aria-label="${name}"><canvas width="96" height="96"></canvas></button>`), c = b.firstChild.getContext('2d');
      c.translate(48, 48); stickerPath(c, k, 26, t);
      b.onclick = () => { commit('Added a sticker'); R.stickers.push({ kind: k, x: .5, y: .5, size: .35, rotate: 0, outline: false, shadow: true }); sel = 'sticker:' + (R.stickers.length - 1); refresh(true); };
      g.append(b);
    }
    box.append(g);
    const sc = el('<div class="row2"><select class="sel" aria-label="Scatter where"><option value="corners">Corners</option><option value="photo">Around the photo</option><option value="all">Everywhere</option></select><button class="btn">Scatter stars</button></div>');
    sc.lastChild.onclick = () => { commit('Scattered stickers'); R.stickers.push(...scatter('star-gold', 4, sc.firstChild.value, R)); refresh(true); };
    box.append(sc);
    if (R.stickers.length) { const cl = el('<button class="btn">Remove all stickers</button>'); cl.onclick = () => { commit('Removed stickers'); R.stickers = []; sel = 'none'; refresh(true); }; box.append(cl); }
    h4(box, 'Icons', 'Lucide and Tabler, open licence');
    const q = el('<div class="row2"><input class="txt" placeholder="Search icons, for example rocket" aria-label="Search icons"><button class="btn">Search</button></div>'), qi = q.firstChild, res = el('<div class="icons"></div>');
    const go = async () => {
      res.innerHTML = '<p class="note">Searching</p>';
      try {
        const names = await searchIcons(qi.value); res.innerHTML = names.length ? '' : '<p class="note">No icons found</p>';
        for (const n of names) {
          const b = el(`<button title="${esc(n)}" aria-label="${esc(n)}"><img alt="" width="22" height="22" src="https://api.iconify.design/${n.replace(':', '/')}.svg?color=%23e8e8ea"></button>`);
          b.onclick = async () => { try { const sym = await loadIcon(n); commit('Changed symbol'); Object.assign(R.symbol, sym, { on: true }); refresh(true); } catch { toast('Could not load that icon'); } };
          res.append(b);
        }
      } catch { res.innerHTML = '<p class="note">Icon search needs a connection</p>'; }
    };
    q.lastChild.onclick = go; qi.onkeydown = e => { if (e.key === 'Enter') go(); };
    box.append(q, res);
    const up = el('<button class="btn">Upload your own SVG</button>');
    up.onclick = () => { const i = el('<input type="file" accept=".svg,image/svg+xml">'); i.onchange = async () => { const sym = svgToSymbol(await i.files[0].text(), i.files[0].name.replace(/\.svg$/i, '')); if (!sym) { toast('No shapes found in that SVG'); return; } commit('Uploaded a symbol'); Object.assign(R.symbol, sym, { on: true }); refresh(true); }; i.click(); };
    box.append(up);
  },
  details(box) {
    head(box, 'Details', 'Small marks that make it feel made');
    h4(box, 'Decor', 'Fills the empty space');
    togglec(box, 'Show decor', 'decor.on');
    if (R.decor.on) {
      segc(box, 'What', 'decor.kind', [['stars', 'Stars'], ['dust', 'Dust'], ['plus', 'Plus'], ['cross', 'X'], ['constellation', 'Links']]);
      segc(box, 'Where', 'decor.where', [['empty', 'Empty'], ['lines', 'Lines'], ['symbol', 'Symbol'], ['all', 'All']]);
      field(box, 'Amount', 'decor.amount'); field(box, 'Size', 'decor.size'); field(box, 'Sparkle', 'decor.sparkle'); field(box, 'Glow', 'decor.glow');
      segc(box, 'Colour', 'decor.color', [['ink', 'Ink'], ['line', 'Lines'], ['acc', 'Accent']]);
      const rs = el('<button class="btn">New arrangement</button>'); rs.onclick = () => { commit('New decor'); R.decor.seed = (R.decor.seed || 0) + 1; refresh(); }; box.append(rs);
    }

    h4(box, 'Details', 'Up to 2');
    const dg = el('<div class="chips"></div>');
    for (const [id, name] of Object.entries(DETAILS)) {
      const on = R.details.items.includes(id), b = el(`<button class="chip${on ? ' on' : ''}">${name}</button>`);
      b.onclick = () => { commit('Changed details'); const it = R.details.items; if (on) it.splice(it.indexOf(id), 1); else { it.push(id); if (it.length > 2) it.shift(); } refresh(true); };
      dg.append(b);
    }
    box.append(dg);
    const sg = el('<button class="btn">Suggest a pair</button>');
    sg.onclick = () => { commit('Suggested details'); const cur = JSON.stringify(R.details.items), opts = DETAIL_PAIRS.filter(p => JSON.stringify(p) !== cur); R.details.items = [...pick(opts)]; refresh(true); };
    box.append(sg);
    if (R.details.items.some(i => i === 'label')) { const f = el('<div class="field"><input class="txt" placeholder="Label, for example No. 07" aria-label="Label"></div>'), i = f.firstChild; i.value = R.details.label; i.onfocus = () => commit('Changed label'); i.oninput = () => { R.details.label = i.value; refresh(); }; box.append(f); }
  },
  layout(box) {
    head(box, 'Layout', 'One click looks, then the paper they sit on');
    const g = el('<div class="grid three"></div>');
    for (const [k, name] of [['none', 'None'], ['crossword', 'Crossword'], ['scrapbook', 'Scrapbook']]) {
      const b = card(() => ({ ...lite(R), layout: { ...R.layout, kind: k }, ...(k === 'scrapbook' && R.texture.kind === 'none' ? { texture: { kind: 'paper', amount: .9, blend: 'under' } } : {}) }), name, null, { w: 200, onPick: () => { commit('Changed layout'); R.layout.kind = k; if (k === 'scrapbook' && R.texture.kind === 'none') R.texture = { kind: 'paper', amount: .9, blend: 'under' }; if (k === 'crossword') { R.art.on = false; R.photos.forEach(p => { p.treat = 'mono'; p.fill = true; p.mask = 'rect'; p.rotate = 0; }); } refresh(true); } });
      refs.drawer.push(() => b.classList.toggle('on', R.layout.kind === k)); g.append(b);
    }
    box.append(g);
    if (R.layout.kind === 'crossword') {
      field(box, 'Columns', 'layout.cols'); field(box, 'Line weight', 'layout.line'); field(box, 'Cell colour', 'layout.fill');
      const f = el('<div class="field"><input class="txt" placeholder="Words, or leave empty for the title" aria-label="Crossword words"></div>'), i = f.firstChild; i.value = R.layout.quote; i.onfocus = () => commit('Changed words'); i.oninput = () => { R.layout.quote = i.value; refresh(); }; box.append(f);
    }
    if (R.layout.kind === 'scrapbook') field(box, 'Doily size', 'layout.size');
    h4(box, 'Texture', 'Drawn by Slate, any size');
    const tg = el('<div class="grid three"></div>');
    for (const [k, name] of Object.entries(TEXTURES)) {
      const b = card(() => ({ ...lite(R), texture: { ...R.texture, kind: k } }), name, null, { w: 200, onPick: () => { commit('Changed texture'); R.texture.kind = k; refresh(true); } });
      refs.drawer.push(() => b.classList.toggle('on', R.texture.kind === k)); tg.append(b);
    }
    box.append(tg);
    if (R.texture.kind !== 'none') { field(box, 'Strength', 'texture.amount'); selectc(box, 'Blend', 'texture.blend', [['under', 'Under everything'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['soft-light', 'Soft light'], ['source-over', 'Cover']]); }
  },
  ideas(box, inside) {
    if (inside) h4(box, 'From your title', 'Type a title, pick a mood'); else head(box, 'Ideas', 'Type a title, pick a mood, get a good start');
    const ask = el(`<div class="ask"><textarea id="q" spellcheck="false" aria-label="Post title"></textarea><input id="qcat" placeholder="Category, for example Cryptography" aria-label="Category"><input id="qnote" placeholder="Note for AI, for example calm and minimal" aria-label="Note for AI"><div class="row"><span class="sp"></span><button class="ai" id="aiBtn"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/></svg>Ask AI</button><button class="go" id="goBtn">Suggest</button></div></div>`);
    box.append(ask);
    const q = ask.querySelector('#q'), qc = ask.querySelector('#qcat'), qn = ask.querySelector('#qnote');
    q.value = R.title; qc.value = R.cat || ''; qn.value = aiNote;
    q.onfocus = qc.onfocus = () => commit('Changed title');
    q.oninput = () => { R.title = q.value.replace(/\n/g, ' '); refresh(); };
    qc.oninput = () => { R.cat = qc.value; refresh(); };
    qn.oninput = () => aiNote = qn.value;
    q.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); shift = 0; suggest(); refresh(true); } };
    ask.querySelector('#goBtn').onclick = () => { shift = 0; suggest(); refresh(true); };
    const chips = el('<div class="chips"></div>');
    for (const m of MOODS) { const b = el(`<button class="chip${moods.has(m) ? ' on' : ''}">${m}</button>`); b.onclick = () => { moods.has(m) ? moods.delete(m) : moods.add(m); store('slate:moods', [...moods]); shift = 0; suggest(); refresh(true); }; chips.append(b); }
    box.append(chips);
    const status = el('<p class="status"></p>'); box.append(status);
    ask.querySelector('#aiBtn').onclick = e => runAI(e.currentTarget, status);
    if (aiLooks.length) {
      h4(box, 'From AI', 'Hover to preview');
      const g = el('<div class="grid"></div>');
      aiLooks.forEach(l => g.append(card(lite(l.r), STYLE_NAMES[l.r.art.style] + ', ' + THEMES[l.r.theme].name, l.why, { onPick: () => use(l.r, 'Picked an AI look') })));
      box.append(g);
    }
    if (!suggestions.length) suggest();
    h4(box, 'A good start', 'Hover to preview');
    const g = el('<div class="grid"></div>');
    suggestions.forEach(r => g.append(card(lite(r), STYLE_NAMES[r.art.style] + ', ' + THEMES[r.theme].name, null, { onPick: () => use(r, 'Picked a look') })));
    box.append(g);
    const more = el('<button class="btn">More ideas</button>'); more.onclick = () => { shift += 6; suggest(); refresh(true); }; box.append(more);
  },
  styles(box) {
    head(box, 'Lines');
    const sd = selectc(box, 'Lines sit on the', 'art.side', [['left', 'Left'], ['center', 'Centre'], ['right', 'Right'], ['top', 'Top'], ['bottom', 'Bottom']]); sd.lastChild.addEventListener('change', () => { placeSymbol(R); refresh(); });
    for (const [g, list] of Object.entries(STYLE_GROUPS)) {
      box.append(el(`<div class="grp">${g === 'New' ? 'New, try them' : g}</div>`));
      const grid = el('<div class="grid three"></div>');
      for (const st of [...list].sort((a, b) => (uses[b] || 0) - (uses[a] || 0))) { const b = card(() => ({ ...lite(R), photos: [], art: { ...R.art, style: st } }), STYLE_NAMES[st], null, { w: 200, onPick: () => { commit('Changed style'); R.art.style = st; refresh(true); } }); refs.drawer.push(() => b.classList.toggle('on', R.art.style === st)); grid.append(b); }
      box.append(grid);
    }
  },
  colours(box) {
    head(box, 'Colours', 'Hover a swatch to preview');
    for (const [g, list] of Object.entries(THEME_GROUPS)) {
      box.append(el(`<div class="grp">${g}</div>`));
      const sw = el('<div class="sw"></div>');
      for (const k of Object.keys(list)) {
        const t = THEMES[k], b = el(`<button title="${t.name}" aria-label="${t.name}" style="background:linear-gradient(135deg,${t.bg},${t.bg2})"><i style="background:${t.line};box-shadow:-10px 0 0 ${t.acc}"></i></button>`);
        b.onclick = () => { commit('Changed colours'); R.theme = k; R.custom = null; refresh(); };
        b.onmouseenter = () => { preview = { ...R, theme: k, custom: null }; draw(); }; b.onmouseleave = () => { preview = null; draw(); };
        refs.drawer.push(() => b.classList.toggle('on', R.theme === k && !R.custom)); sw.append(b);
      }
      box.append(sw);
    }
    h4(box, 'Look from an image', 'The image itself is not used');
    const mb = el('<button class="drop-z"><b>Take the look of an image</b>drop or paste a pin or screenshot</button>');
    mb.onclick = () => { const i = el('<input type="file" accept="image/*">'); i.onchange = () => mood(i.files[0]); i.click(); };
    mb.ondragover = e => e.preventDefault(); mb.ondrop = e => { e.preventDefault(); e.stopPropagation(); mood(e.dataTransfer.files[0]); };
    box.append(mb);
    h4(box, 'Your own colours');
    const cols = el('<div class="colors"></div>');
    for (const [k, l] of [['bg', 'Back'], ['bg2', 'Back 2'], ['line', 'Lines'], ['acc', 'Accent']]) {
      const lab = el(`<label>${l}<input type="color"></label>`), i = lab.lastChild;
      i.onpointerdown = () => commit('Changed ' + l.toLowerCase() + ' colour');
      i.oninput = () => { R.custom = { ...(R.custom || {}), [k]: i.value }; refresh(); };
      refs.drawer.push(() => { i.value = themeOf(R)[k]; }); cols.append(lab);
    }
    box.append(cols);
    h4(box, 'Background');
    segc(box, '', 'bg.type', [['linear', 'Gradient'], ['radial', 'Radial'], ['solid', 'Solid']]);
    field(box, 'Angle', 'bg.angle', 0, 1, .01, v => Math.round(v * 360) + '°');
    field(box, 'Glow', 'bg.glow');
  },
  photos(box) {
    head(box, 'Photos', 'Add up to 3 and mix them with the lines');
    if (R.photos.length < 3) { const d = el('<button class="drop-z"><b>Add photos</b>or drop them on the cover</button>'); d.onclick = () => $('file').click(); box.append(d); }
    if (R.photos.length) {
      h4(box, 'On the cover');
      const list = el('<div class="plist"></div>');
      R.photos.forEach((p, i) => {
        const row = el(`<button class="prow${sel === 'photo:' + p.id ? ' on' : ''}"><img alt=""><span>Photo ${i + 1}</span><small class="mono">${TREAT_NAMES[p.treat]}</small></button>`);
        const c = document.createElement('canvas'); c.width = 108; c.height = 60; c.getContext('2d').drawImage(assets[p.id], 0, 0, 108, 60); row.querySelector('img').src = c.toDataURL();
        row.onclick = () => { sel = 'photo:' + p.id; refresh(true); }; list.append(row);
      });
      box.append(list);
    }
    h4(box, 'Free photos');
    const q = el('<div class="row2"><input class="txt" placeholder="For example aurora, nebula, forest" aria-label="Search photos"><button class="btn">Search</button></div>'), qi = q.firstChild, res = el('<div class="grid three"></div>');
    const go = async () => {
      res.innerHTML = '<p class="note">Searching</p>';
      try {
        const items = await searchPhotos(qi.value || 'nebula'); res.innerHTML = items.length ? '' : '<p class="note">Nothing found</p>';
        for (const it of items) {
          const b = el(`<button class="card"><img alt="${esc(it.title)}" src="${esc(it.thumb)}" loading="lazy"><small>${esc(it.credit)}</small></button>`);
          b.onclick = async () => { if (R.photos.length >= 3) { toast('Up to 3 photos'); return; } toast('Loading the photo'); try { await addPhotos([await loadPhoto(it)]); } catch { toast('Could not load that photo'); } };
          res.append(b);
        }
      } catch { res.innerHTML = '<p class="note">Search needs a connection</p>'; }
    };
    q.lastChild.onclick = go; qi.onkeydown = e => { if (e.key === 'Enter') go(); };
    box.append(q, res);
    box.append(el('<p class="note">Only open licences are shown. The credit goes into the front matter</p>'));
    const P = selPhoto() || (R.photos.length === 1 ? R.photos[0] : null);
    if (!P) { if (R.photos.length) box.append(el('<p class="note" style="margin-top:16px">Click a photo to adjust it</p>')); return; }
    if (R.photos.length > 1) h4(box, 'Photo ' + (R.photos.indexOf(P) + 1)); adjustFields(box, 'photos.' + R.photos.indexOf(P));
    h4(box, 'Effect');
    const g = el('<div class="grid three"></div>'), i = R.photos.indexOf(P);
    for (const t of TREATMENTS) {
      const mk = () => { const r = lite(R); r.photos = clone(R.photos); r.photos[i].treat = t; return r; };
      const b = card(mk, TREAT_NAMES[t], null, { w: 200, onPick: () => { commit('Changed photo effect'); P.treat = t; refresh(true); } });
      refs.drawer.push(() => b.classList.toggle('on', P.treat === t)); g.append(b);
    }
    box.append(g);
  },
  text(box) {
    layerHead(box, 'Text', '', 'text');
    const add = el('<div class="adds"><button class="add h"><b>Aa</b>Heading</button><button class="add s"><b>Aa</b>Subheading</button><button class="add b"><b>Aa</b>Body</button></div>');
    [...add.children].forEach((b, i) => b.onclick = () => addLayer(['heading', 'subheading', 'body'][i])); box.append(add);
    togglec(box, 'Title', 'text.on');
    if (R.text.on) togglec(box, 'Label above the title', 'text.kicker');
    selectc(box, 'Title shows', 'text.source', [['title', 'Post title'], ['category', 'Category'], ['series', 'Series'], ['custom', 'My own words']], refs.drawer, true);
    if (R.text.source === 'custom') { const f = el('<div class="field"><input class="txt" placeholder="Your words"></div>'), i = f.firstChild; i.value = R.text.custom; i.onfocus = () => commit('Changed text'); i.oninput = () => { R.text.custom = i.value; refresh(); }; box.append(f); }
    const ph = el('<h4>Font pairs<select class="hsel" aria-label="Font pair group"></select></h4>'), pc = ph.lastChild;
    for (const c of Object.keys(PAIRS)) pc.append(new Option(c, c)); pc.value = pairTab; pc.onchange = () => { pairTab = pc.value; refresh(true); };
    box.append(ph);
    const pg = el('<div class="grid"></div>');
    for (const p of PAIRS[pairTab]) {
      const [f, w, k] = p, b = card(() => ({ ...lite(R), text: { ...R.text, font: f, w, kfont: k, kicker: R.text.kicker || !!R.cat } }), f, '+ ' + k, { onPick: () => applyPair(p) });
      refs.drawer.push(() => b.classList.toggle('on', R.text.font === f && R.text.kfont === k)); pg.append(b);
    }
    box.append(pg);
    const rec = load('slate:recentFonts', []);
    if (rec.length) {
      h4(box, 'Recently used');
      const rc = el('<div class="chips"></div>');
      for (const [f, w] of rec) { const b = el(`<button class="chip" style="font-weight:${w}">${esc(f)}</button>`); loadFont(f, w).then(() => b.style.fontFamily = `"${f}"`).catch(() => {}); b.onclick = () => setFont(f, w); rc.append(b); }
      box.append(rc);
    }
    fontBrowser(box);
    textFields(box, refs.drawer);
  },
  effects(box) {
    head(box, 'Effects');
    adjustFields(box, 'finish');
    h4(box, 'Effect');
    const g = el('<div class="grid three"></div>');
    for (const t of ['none', ...FX]) {
      const mk = () => ({ ...R, finish: { ...R.finish, fx: t, fxAmount: R.finish.fx === 'none' ? .35 : R.finish.fxAmount, grain: 0, paper: 0 } });
      const b = card(mk, t === 'none' ? 'None' : TREAT_NAMES[t], null, { w: 200, onPick: () => { commit('Changed effect'); if (R.finish.fx === 'none') R.finish.fxAmount = .35; R.finish.fx = t; refresh(true); } });
      refs.drawer.push(() => b.classList.toggle('on', R.finish.fx === t)); g.append(b);
    }
    box.append(g);
    if (R.finish.fx !== 'none') { field(box, 'Strength', 'finish.fxAmount'); field(box, 'Mix', 'finish.fxMix'); segc(box, 'Colour', 'finish.fxColor', [['theme', 'Theme'], ['mono', 'Black & white']]); }
    h4(box, 'Light and glass', glAvailable() ? '' : 'Needs WebGL2');
    const gg = el('<div class="grid three"></div>');
    for (const [k, name] of Object.entries(GL_FX)) {
      const b = card(() => ({ ...lite(R), gl: { ...R.gl, fx: k } }), name, null, { w: 200, onPick: () => { commit('Changed light effect'); R.gl.fx = k; refresh(true); } });
      refs.drawer.push(() => b.classList.toggle('on', R.gl.fx === k)); gg.append(b);
    }
    box.append(gg);
    if (R.gl.fx !== 'none') field(box, 'Strength', 'gl.amount');
    h4(box, 'Motion');
    selectc(box, 'Movement', 'motion.kind', [['none', 'None'], ['drift', 'Drift'], ['zoom', 'Zoom'], ['turn', 'Turn'], ['twinkle', 'Twinkle'], ['pulse', 'Pulse']], refs.drawer, true);
    if (R.motion.kind !== 'none') {
      field(box, 'Speed', 'motion.speed');
      segc(box, 'Length', 'motion.secs', [['4', '4 s'], ['6', '6 s'], ['10', '10 s']]);
      const row = el('<div class="row2"><button class="btn"></button><button class="btn">Download video</button></div>'), pb = row.firstChild;
      refs.drawer.push(() => pb.textContent = playing ? 'Stop' : 'Play');
      pb.onclick = () => playing ? stopPlay() : play();
      row.lastChild.onclick = e => downloadVideo(e.currentTarget);
      box.append(row);
      if (!videoType()) box.append(el('<p class="note">This browser cannot record video</p>'));
    }
    h4(box, 'Finish');
    field(box, 'Grain', 'finish.grain'); field(box, 'Paper', 'finish.paper'); field(box, 'Grunge', 'finish.grunge');
    field(box, 'Vignette', 'finish.vignette'); field(box, 'Scanlines', 'finish.scan');
    segc(box, 'Frame', 'finish.frame', [['0', 'None'], ['1', 'Line'], ['2', 'Crop marks']]);
  },
  looks(box) {
    head(box, 'My looks', 'Covers you saved with the heart (F)');
    if (!looks.length) box.append(el('<p class="note">Nothing saved yet</p>'));
    const g = el('<div class="grid"></div>');
    looks.forEach((l, i) => {
      const b = el(`<button class="card"><img alt="" src="${l.img}"><span>${esc(l.name)}</span><span class="x" title="Remove" role="button">×</span></button>`);
      b.onclick = e => { if (e.target.classList.contains('x')) { looks.splice(i, 1); store('slate:looks', looks); refresh(true); return; } use({ ...JSON.parse(l.key), title: R.title, cat: R.cat, photos: R.photos }, 'Used a saved look'); };
      g.append(b);
    });
    box.append(g);
    if (rolls.length) {
      h4(box, 'Recent shuffles');
      const g2 = el('<div class="grid three"></div>');
      rolls.forEach(r => g2.append(card(() => lite(JSON.parse(r)), '', null, { w: 200, onPick: () => use(JSON.parse(r), 'Went back to a shuffle') })));
      box.append(g2);
    }
  },
  settings(box) {
    head(box, 'Settings');
    h4(box, 'Claude API key');
    box.append(el('<p class="note">Used only for Ask AI. It stays in this browser and is never part of the page. Get one at console.anthropic.com</p>'));
    const f = el('<div class="field"><input class="txt" type="password" placeholder="sk-ant-..." autocomplete="off" aria-label="Claude API key"></div>'), i = f.firstChild;
    i.value = getKey(); box.append(f);
    const s = el('<button class="btn">Save key</button>'); s.onclick = () => { setKey(i.value); toast(i.value ? 'Key saved' : 'Key removed'); }; box.append(s);
    if (getKey()) { const r = el('<button class="btn danger">Remove key</button>'); r.onclick = () => { setKey(''); refresh(true); toast('Key removed'); }; box.append(r); }
    h4(box, 'Site folder');
    box.append(el(`<p class="note">Save writes the cover into <code>public/images</code> of the folder you pick. ${siteDir ? 'Now: <b>' + esc(siteDir.name) + '</b>' : 'None picked yet'}</p>`));
    const pk = el('<button class="btn">Pick folder</button>'); pk.onclick = () => pickSite(); box.append(pk);
    h4(box, 'AI tools');
    box.append(el(`<p class="note">AI tools like Claude Code can connect and edit the cover with you. ${bridgeState()}</p>`));
    const br = window.slate.bridge;
    if (br) { const f = el('<div class="tg"><span>Let AI tools connect</span><button class="sw2" aria-label="Let AI tools connect"></button></div>'), b = f.lastChild; b.classList.toggle('on', br.wanted()); b.onclick = () => { br.allow(!br.wanted()); b.classList.toggle('on', br.wanted()); }; box.append(f); }
    h4(box, 'Brand kit', 'Set once, every Look uses it');
    const bk = el(`<div class="brand"><span class="bsw">${brand.colours ? ['bg', 'bg2', 'line', 'acc'].map(k => `<i style="background:${brand.colours[k]}"></i>`).join('') : '<small>No colours yet</small>'}</span><small>${brand.font ? esc(brand.font.font) : 'No fonts yet'}</small><small>${brand.logo ? 'Logo set' : 'No logo yet'}</small></div>`);
    box.append(bk);
    const saveBrand = (b, msg) => { brand = b; store('slate:brand', brand); toast(msg); refresh(true); };
    const r1 = el('<div class="row2"><button class="btn">Use these colours</button><button class="btn">Use these fonts</button></div>');
    r1.firstChild.onclick = () => { const t = themeOf(R); saveBrand({ ...brand, colours: { bg: t.bg, bg2: t.bg2, line: t.line, acc: t.acc } }, 'Brand colours saved'); };
    r1.lastChild.onclick = () => saveBrand({ ...brand, font: { font: R.text.font, w: R.text.w, kfont: R.text.kfont } }, 'Brand fonts saved');
    box.append(r1);
    const lg = el(`<button class="btn">${brand.logo ? 'Remove logo' : 'Upload logo, SVG'}</button>`);
    lg.onclick = () => { if (brand.logo) return saveBrand({ ...brand, logo: null }, 'Logo removed'); const i = el('<input type="file" accept=".svg,image/svg+xml">'); i.onchange = async () => { const sym = svgToSymbol(await i.files[0].text(), 'logo'); if (!sym) return toast('No shapes found in that SVG'); saveBrand({ ...brand, logo: sym }, 'Logo saved'); }; i.click(); };
    box.append(lg);
    const bt = el('<div class="tg"><span>Use my brand in Looks</span><button class="sw2" aria-label="Use my brand in Looks"></button></div>');
    bt.lastChild.classList.toggle('on', brand.on); bt.lastChild.onclick = () => saveBrand({ ...brand, on: !brand.on }, brand.on ? 'Brand off' : 'Brand on');
    box.append(bt);
    h4(box, 'Taste', 'Learned in this browser only');
    const words = liked(taste);
    box.append(el(`<p class="note">${words.length ? 'You like ' + words.map(esc).join(', ') : 'Nothing learned yet'}</p>`));
    const rt = el('<button class="btn">Reset taste</button>'); rt.onclick = () => { for (const k of Object.keys(taste)) delete taste[k]; store('slate:taste', taste); toast('Taste reset'); refresh(true); }; box.append(rt);
    h4(box, 'Help');
    const t = el('<button class="btn">Show the first tip again</button>'); t.onclick = () => { localStorage.removeItem('slate:tip'); $('tip').hidden = false; }; box.append(t);
  },
};
function use(r, label) { commit(label); const keepPhotos = R.photos; R = normalize(clone(r)); R.photos = keepPhotos; refresh(true); }
// brightness, contrast and saturation, shared by the whole cover and each photo; double-click a slider to reset
const ADJUST = [['Light', [['bright', 'Brightness'], ['contrast', 'Contrast'], ['highlights', 'Highlights'], ['shadows', 'Shadows']]], ['Colour', [['warm', 'Warmth'], ['sat', 'Saturation'], ['fade', 'Fade', 0]]]];
function adjustFields(box, base, arr = refs.drawer) {
  for (const [g, list] of ADJUST) {
    h4(box, g);
    for (const [k, l, min = -1] of list) { const f = field(box, l, base + '.' + k, min, 1, .01, v => (v > 0 ? '+' : '') + pct(v), arr); f.classList.add('adj', k); if (min) f.classList.add('mid'); }
  }
  const r = el('<button class="btn q reset">Reset all</button>');
  r.onclick = () => { commit('Reset adjustments'); const o = get(R, base); for (const [, list] of ADJUST) for (const [k] of list) o[k] = 0; refresh(true); };
  box.append(r);
}
function textFields(box, arr) {
  field(box, 'Size', 'text.size', 0, 1, .01, undefined, arr); field(box, 'Letter spacing', 'text.tracking', -.3, 1, .01, pct, arr);
  field(box, 'Line height', 'text.leading', 0, 1, .01, undefined, arr); field(box, 'Width', 'text.width', 0, 1, .01, undefined, arr);
  togglec(box, 'Capitals', 'text.upper', arr);
  segc(box, 'Align', 'text.align', [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']], arr);
  segc(box, 'Colour', 'text.color', [['ink', 'Ink'], ['acc', 'Accent'], ['line', 'Lines']], arr);
}
// every Google font, each row set in its own face with your title, like Fonts In Use shows type in real work
const CATS = [['', 'All'], ['serif', 'Serif'], ['sans-serif', 'Sans'], ['display', 'Display'], ['handwriting', 'Handwriting'], ['monospace', 'Mono']];
function fontBrowser(box) {
  h4(box, 'All Google fonts', 'Free, loaded when you see them');
  const q = el('<input class="txt" placeholder="Search fonts, for example grotesk" aria-label="Search fonts">'); q.value = fontQ;
  const cs = el('<div class="chips"></div>'), list = el('<div class="flist"><p class="note">Loading the font list</p></div>'), moreB = el('<button class="btn">More fonts</button>');
  for (const [k, l] of CATS) { const b = el(`<button class="chip${fontCat === k ? ' on' : ''}">${l}</button>`); b.onclick = () => { fontCat = k; fontN = 40; refresh(true); }; cs.append(b); }
  box.append(q, cs, list, moreB);
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); const { f, w } = e.target.dataset; loadFont(f, +w).then(() => e.target.lastChild.style.fontFamily = `"${f}"`).catch(() => {}); }), { root: drawer, rootMargin: '200px' });
  const sample = esc((R.title || 'The quick brown fox').slice(0, 42));
  let timer;
  const paint = all => {
    const t = fontQ.trim().toLowerCase(), picked = new Set(ALL_PAIRS.flatMap(p => [p[0], p[2]]));
    // picked fonts first when nothing is typed, then A to Z
    const hits = all.filter(f => (!fontCat || f[2] === fontCat) && (!t || f[0].toLowerCase().includes(t))).sort((a, b) => t ? 0 : picked.has(b[0]) - picked.has(a[0]));
    list.innerHTML = hits.length ? '' : '<p class="note">No fonts found</p>';
    for (const [f, , cat, ws] of hits.slice(0, fontN)) {
      const w = [...ws].sort((a, b) => Math.abs(a - 600) - Math.abs(b - 600))[0];
      const b = el(`<button class="frow${R.text.font === f ? ' on' : ''}" data-f="${esc(f)}" data-w="${w}"><small>${esc(f)} <i>${CATS.find(c => c[0] === cat)?.[1] || cat}</i></small><span style="font-weight:${w}">${sample}</span></button>`);
      b.onclick = () => setFont(f, w); list.append(b); io.observe(b);
    }
    moreB.hidden = hits.length <= fontN; moreB.textContent = `More fonts, ${hits.length - fontN} left`;
  };
  fontList().then(all => {
    paint(all);
    q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { fontQ = q.value; fontN = 40; paint(all); }, 150); };
    moreB.onclick = () => { fontN += 40; paint(all); };
  }).catch(() => { list.innerHTML = '<p class="note">The font list needs a connection</p>'; moreB.hidden = true; });
}

/* ---------- context toolbar + popovers ---------- */
const selPhoto = () => R.photos.find(p => 'photo:' + p.id === sel);
const selSticker = () => sel.startsWith('sticker:') ? R.stickers[+sel.slice(8)] : null;

/* ---------- free items: text boxes and shapes you add yourself ---------- */
const selItem = () => sel.startsWith('item:') ? R.items[+sel.slice(5)] : null;
const ITEM_NAMES = { text: 'Text', rect: 'Rectangle', ellipse: 'Circle', line: 'Line' };
const itemName = it => it.type === 'line' && it.arrow ? 'Arrow' : ITEM_NAMES[it.type];
function addLayer(kind) {
  const it = NEW[kind](), n = R.items.length;
  // text takes the cover's own fonts, so it fits the look; each new item steps down a little so they never stack exactly
  if (kind === 'heading') Object.assign(it, { font: R.text.font, w: R.text.w || 700 });
  else if (it.type === 'text') it.font = R.text.kfont || 'Inter';
  it.x = clamp(it.x + (n % 5) * .03, 0, .9); it.y = clamp(it.y + (n % 5) * .04, 0, .9);
  commit('Added ' + itemName(it).toLowerCase()); R.items.push(it); sel = 'item:' + n; refresh(true);
  if (it.type === 'text') setTimeout(() => editText(sel, true), 60);
}
function dupItem() { const it = selItem(); if (!it) return; commit('Duplicated ' + itemName(it).toLowerCase()); R.items.push({ ...clone(it), x: it.x + .03, y: it.y + .04 }); sel = 'item:' + (R.items.length - 1); refresh(true); }
function moveItem(d) {
  const i = +sel.slice(5), j = i + d; if (j < 0 || j >= R.items.length) return;
  commit(d > 0 ? 'Brought forward' : 'Sent back'); [R.items[i], R.items[j]] = [R.items[j], R.items[i]]; sel = 'item:' + j; refresh(true);
}

/* ---------- typing on the canvas: double-click or Enter, like Canva and Express ---------- */
function editText(id, selectAll) {
  const b = boxOf(id); if (!b || $('board').querySelector('.inedit')) return;
  const t = themeOf(R), k = cv.clientWidth / W, before = JSON.stringify(R), ta = el('<textarea class="inedit" spellcheck="false" aria-label="Edit text"></textarea>');
  let o, value, apply, size, lh, font, w, track, color, left, width, align;
  if (id === 'text') {
    const T = part('text'), L = boxOf('text'), maxW = W * (.3 + .6 * T.width);
    value = T.source === 'title' ? R.title : T.source === 'category' ? R.cat : T.source === 'series' ? (R.series || R.cat) : T.custom;
    apply = (v, live) => { v = live ? v.replace(/\n/g, ' ') : v.replace(/\s*\n\s*/g, ' ').trim(); if (!v.trim()) return; if (T.source === 'title') R.title = v; else if (T.source === 'category') R.cat = v; else if (T.source === 'series') R.series = v; else R.text.custom = v; };
    o = R.text; size = L.size; lh = L.lh; font = T.font; w = L.f.w; track = T.tracking * size * .3; color = T.scrim === 'bar' ? (t.light ? '#f5f3ee' : '#0a0a0a') : t[T.color] || t.ink; align = T.align;
    width = maxW; left = align === 'left' ? L.x : align === 'right' ? L.x + L.w - maxW : L.x + L.w / 2 - maxW / 2;
    if (T.upper) ta.style.textTransform = 'uppercase';
  } else {
    o = selItem(); value = o.text; apply = v => { o.text = v; };
    size = o.size; lh = o.size * o.leading; font = o.font; w = o.w || 400; track = o.tracking * size; color = colourOf(o, t); align = o.align; left = b.x; width = b.w;
    if (o.upper) ta.style.textTransform = 'uppercase';
    if (o.rotate) ta.style.transform = `rotate(${o.rotate}deg)`;
  }
  Object.assign(ta.style, { left: left / W * 100 + '%', top: b.y / H * 100 + '%', width: width / W * 100 + '%', font: `${w} ${size * k}px "${font}"`, lineHeight: lh * k + 'px', letterSpacing: track * k + 'px', caretColor: color, textAlign: align });
  ta.value = value;
  const fit = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
  document.body.classList.add('typing'); $('addMenu').hidden = true; closePop(); $('board').append(ta); fit(); ta.focus(); selectAll ? ta.select() : ta.setSelectionRange(value.length, value.length);
  let done = false;
  const finish = () => {
    if (done) return; done = true; document.body.classList.remove('typing'); apply(ta.value); ta.remove();
    const now = JSON.stringify(R); if (now !== before) { past.push({ r: before, label: 'Edited text' }); future.length = 0; }
    refresh(true);
  };
  ta.oninput = () => { apply(ta.value, true); draw(); fit(); };
  ta.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape' || (e.key === 'Enter' && id === 'text' && !e.shiftKey)) { e.preventDefault(); ta.blur(); } };
  ta.onblur = finish;
}

/* ---------- view zoom: Ctrl or pinch to zoom, scroll to pan when zoomed, like Canva and Figma ---------- */
let vz = 1, vx = 0, vy = 0;
function setView(z, px, py) {
  const r = $('board').getBoundingClientRect(), cx = r.left + r.width / 2 - vx, cy = r.top + r.height / 2 - vy;
  px ??= cx + vx; py ??= cy + vy; z = clamp(z, .25, 4);
  vx = px - cx - z / vz * (px - cx - vx); vy = py - cy - z / vz * (py - cy - vy); vz = z;
  if (Math.abs(vz - 1) < .01) { vz = 1; vx = vy = 0; }
  showView();
}
function showView() { $('board').style.transform = vz === 1 ? '' : `translate(${vx}px, ${vy}px) scale(${vz})`; $('zPct').textContent = Math.round(vz * 100) + '%'; }
const zoomBy = f => setView(vz * f);
const fitView = () => { vz = 1; vx = vy = 0; showView(); };
$('stage').addEventListener('wheel', e => {
  if (view || e.target.closest('#drawer, .compare, .pop, .ctx')) return;
  if (e.ctrlKey || e.metaKey) { e.preventDefault(); setView(vz * Math.exp(-e.deltaY * .0025), e.clientX, e.clientY); }
  else if (vz > 1) { e.preventDefault(); vx -= e.deltaX; vy -= e.deltaY; showView(); }
}, { passive: false });
$('zIn').onclick = () => zoomBy(1.25); $('zOut').onclick = () => zoomBy(.8); $('zPct').onclick = fitView;

/* ---------- handles: corners scale, side handles set how wide text wraps ---------- */
$('selbox').querySelectorAll('i').forEach(h => h.onpointerdown = e => {
  e.stopPropagation(); e.preventDefault(); if (sel === 'art' || sel === 'none' || sel === 'many') return;
  const b = boxOf(sel); if (!b) return;
  const side = h.dataset.h === 'w' || h.dataset.h === 'e', east = h.dataset.h === 'e';
  const c = [b.x + b.w / 2, b.y + b.h / 2], [x, y] = toCover(e), d0 = Math.max(4, Math.hypot(x - c[0], y - c[1]));
  const o = objOf(sel), it = selItem(), orig = clone(o), T = sel === 'text' ? part('text') : null;
  commit((side ? 'Changed width of ' : 'Resized ') + NAME(sel).toLowerCase()); h.setPointerCapture(e.pointerId); hideTip(); clearTimeout(moveT); moving = true;
  h.onpointermove = ev => {
    const [mx, my] = toCover(ev);
    if (side) {
      const dx = mx - x;
      if (it) { it.width = clamp(orig.width + (east ? dx : -dx) / W, .03, 1.5); if (!east) it.x = orig.x + orig.width - it.width; }
      else if (T) {
        const px0 = W * (.3 + .6 * orig.width), grow = (east ? dx : -dx) * (T.align === 'center' ? 2 : 1);
        T.width = clamp(((px0 + grow) / W - .3) / .6, 0, 1);
        if ((T.align === 'left' && !east) || (T.align === 'right' && east)) T.x = orig.x + dx / W;
      }
      refresh(); return;
    }
    const f = Math.hypot(mx - c[0], my - c[1]) / d0;
    if (it) {
      if (it.type === 'text') { it.size = clamp(orig.size * f, 6, 400); it.width = clamp(orig.width * f, .03, 1.5); }
      else { it.w = clamp(orig.w * f, .01, 2); it.h = clamp(orig.h * f, 0, 2); }
      const nb = itemBox(it, ctx); it.x = (c[0] - nb.w / 2) / W; if (it.type === 'line') it.y = orig.y; else it.y = (c[1] - nb.h / 2) / H;
    } else if (T) { const px = (24 + 86 * orig.size) * f; T.size = clamp((px - 24) / 86, 0, 1); }
    else if (selPhoto()) o.scale = clamp(orig.scale * f, .1, 1.2);
    else if ('size' in o) o.size = clamp(orig.size * f, .02, 1);
    refresh();
  };
  h.onpointerup = () => { h.onpointermove = null; settle(); refresh(true); };
});
// turn: grab just outside a corner, like Figma; snaps every 45 degrees, Shift for 15
$('selbox').querySelectorAll('u').forEach(r => r.onpointerdown = e => {
  e.stopPropagation(); e.preventDefault(); const o = rotOf(), b = boxOf(sel); if (!o || !b) return;
  const c = [b.x + b.w / 2, b.y + b.h / 2], [x, y] = toCover(e), a0 = Math.atan2(y - c[1], x - c[0]) * 180 / Math.PI, r0 = o.rotate || 0;
  commit('Turned ' + NAME(sel).toLowerCase()); r.setPointerCapture(e.pointerId); clearTimeout(moveT); moving = true;
  r.onpointermove = ev => {
    const [mx, my] = toCover(ev); let a = r0 + Math.atan2(my - c[1], mx - c[0]) * 180 / Math.PI - a0; a = ((a + 540) % 360) - 180;
    const st = ev.shiftKey ? 15 : 45, near = Math.round(a / st) * st; if (ev.shiftKey || Math.abs(a - near) < 4) a = near;
    o.rotate = Math.round(a); refresh();
  };
  r.onpointerup = () => { r.onpointermove = null; settle(); refresh(true); };
});

/* ---------- align: one thing to the cover, several to each other ---------- */
function alignSel(how) {
  const ids = selIds(); if (!ids.length) return;
  const E = effective(R), sh = alignShift(ids.map(i => boxOf(i, E)), how, W, H);
  commit('Aligned ' + how); ids.forEach((id, k) => { const o = objOf(id); o.x += sh[k][0] / W; o.y += sh[k][1] / H; }); refresh();
}
const ALIGN_IC = { left: 'M4 4v16M8 8h10M8 16h6', centre: 'M12 4v16M6 8h12M8 16h8', right: 'M20 4v16M6 8h10M10 16h6', top: 'M4 4h16M8 8v10M16 8v6', middle: 'M4 12h16M8 6v12M16 8v8', bottom: 'M4 20h16M8 6v10M16 10v6' };
function alignPop(b) {
  const g = el('<div class="aligns"></div>');
  for (const [how, p] of Object.entries(ALIGN_IC)) { const x = el(`<button title="Align ${how}" aria-label="Align ${how}">${iconSvg(p)}</button>`); x.onclick = () => alignSel(how); g.append(x); }
  b.append(g);
}

/* ---------- copy and paste objects, also between covers and tabs ---------- */
document.addEventListener('copy', e => {
  if (e.target.closest?.('input, textarea')) return;
  const ids = selIds().filter(i => i.startsWith('item:') || i.startsWith('sticker:')); if (!ids.length) return;
  e.preventDefault(); e.clipboardData.setData('text/plain', 'slate:' + JSON.stringify(ids.map(i => [i.split(':')[0], objOf(i)])));
});
function pasteObjects(text) {
  let list; try { list = JSON.parse(text.slice(6)); } catch { return false; }
  commit('Pasted'); const ids = [];
  for (const [k, o] of list) { const n = { ...o, x: o.x + .03, y: o.y + .04 }; delete n._edit; if (k === 'item') { R.items.push(n); ids.push('item:' + (R.items.length - 1)); } else if (k === 'sticker') { R.stickers.push(n); ids.push('sticker:' + (R.stickers.length - 1)); } }
  setSel(ids); refresh(true); return true;
}

/* ---------- Add menu ---------- */
$('addBtn').onclick = e => { e.stopPropagation(); $('addMenu').hidden = !$('addMenu').hidden; };
$('addMenu').querySelectorAll('[data-add]').forEach(b => b.onclick = () => { $('addMenu').hidden = true; addLayer(b.dataset.add); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('#addMenu, #addBtn')) $('addMenu').hidden = true; });
const pp = k => `photos.${R.photos.indexOf(selPhoto())}.${k}`;
function buildCtx() {
  const c = $('ctx'); c.innerHTML = ''; refs.ctx = [];
  const btn = (label, fn, html) => { const b = el(`<button>${html || ''}${label}</button>`); b.onclick = () => fn(b); c.append(b); return b; };
  const pop = (label, build) => btn(label, b => openPop(b, build));
  const div = () => c.append(el('<span class="d"></span>'));
  const title = t => c.append(el(`<span class="t">${t}</span>`));
  const P = selPhoto();
  if (sel === 'many') {
    title(many.length + ' selected'); pop('Align', alignPop); div(); btn('Delete', removeSel);
  } else if (sel === 'art') {
    title('Background');
    btn(STYLE_NAMES[R.art.style] + ' ▾', () => setPanel('styles'));
    const cb = btn('Colour', () => setPanel('colours'), '<span class="dot"></span>'); refs.ctx.push(() => cb.firstChild.style.background = themeOf(R).line);
    pop('Shape', b => { segc(b, 'Side', 'art.side', [['left', 'Left'], ['center', 'Centre'], ['right', 'Right'], ['top', 'Top'], ['bottom', 'Bottom']], refs.pop, () => placeSymbol(R)); field(b, 'Density', 'art.density', 0, 1, .01, undefined, refs.pop); field(b, 'Thickness', 'art.weight', 0, 1, .01, undefined, refs.pop); field(b, 'Fade', 'art.empty', 0, 1, .01, undefined, refs.pop); });
    pop('Position', b => { field(b, 'Move', 'art.panX', -.5, .5, .01, pct, refs.pop); field(b, 'Up and down', 'art.panY', -.5, .5, .01, pct, refs.pop); field(b, 'Zoom', 'art.zoom', .5, 2.5, .01, v => pct(v) + '%', refs.pop); field(b, 'Turn', 'art.rotate', -180, 180, 1, v => Math.round(v) + '°', refs.pop); field(b, 'Opacity', 'art.opacity', 0, 1, .01, undefined, refs.pop); selectc(b, 'Blend', 'art.blend', BLENDS, refs.pop); });
    if (R.art.style === 'bars') pop('Bars', b => { segc(b, 'Shape', 'art.barShape', [['pyramid', 'Pyramid'], ['v', 'V'], ['wave', 'Wave'], ['noise', 'Noise']], refs.pop); segc(b, 'Layout', 'art.barLayout', [['linear', 'Straight'], ['radial', 'Radial'], ['orbit', 'Orbit']], refs.pop); field(b, 'Peaks', 'art.peaks', 1, 6, 1, undefined, refs.pop); field(b, 'Lowest bar', 'art.minDepth', 0, 1, .01, undefined, refs.pop); field(b, 'Gap', 'art.gap', 0, 1, .01, undefined, refs.pop); field(b, 'Relief', 'art.relief', 0, 1, .01, undefined, refs.pop); field(b, 'Inner space', 'art.inner', 0, 1, .01, undefined, refs.pop); });
    if (R.art.style === 'pattern') pop('Pattern', b => iconGrid(b, 'art.patternIcon', false, refs.pop));
    div(); btn('Shuffle', () => shuffle('S'));
    const hb = btn('', () => { commit(R.art.on ? 'Hid lines' : 'Showed lines'); R.art.on = !R.art.on; refresh(); }); refs.ctx.push(() => hb.textContent = R.art.on ? 'Hide' : 'Show');
  } else if (sel === 'symbol') {
    title('Symbol');
    pop('Icon', b => iconGrid(b, 'symbol.icon', true, refs.pop));
    pop('Size', b => { field(b, 'Size', 'symbol.size', 0, 1, .01, undefined, refs.pop); field(b, 'Line', 'symbol.stroke', 0, 1, .01, undefined, refs.pop); field(b, 'Glow', 'symbol.glow', 0, 1, .01, undefined, refs.pop); });
    pop('Colour', b => segc(b, 'Colour', 'symbol.color', [['acc', 'Accent'], ['line', 'Lines'], ['ink', 'Ink']], refs.pop));
    pop('Align', alignPop);
    div(); btn('Centre', () => { commit('Centred symbol'); R.symbol.x = .5; R.symbol.y = .5; refresh(); });
    btn('Remove', () => { commit('Removed symbol'); R.symbol.on = false; sel = 'none'; refresh(true); });
  } else if (sel === 'text') {
    // one row like Canva and Adobe Express: font, size stepper, colour, align, then spacing and effects in small popovers
    btn(R.text.font + ' ▾', () => setPanel('text')).classList.add('fontb');
    const px = v => Math.round(24 + (110 - 24) * v), st = el('<span class="step"><button aria-label="Smaller">−</button><input aria-label="Text size" inputmode="numeric"><button aria-label="Bigger">+</button></span>'), [dn, inp, up] = st.children;
    const setPx = n => { n = Math.max(24, Math.min(110, n)); commit('Changed text size'); R.text.size = (n - 24) / 86; refresh(); };
    dn.onclick = () => setPx(px(R.text.size) - 2); up.onclick = () => setPx(px(R.text.size) + 2);
    inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { setPx(+inp.value || px(R.text.size)); inp.blur(); } };
    inp.onchange = () => setPx(+inp.value || px(R.text.size));
    refs.ctx.push(() => { if (document.activeElement !== inp) inp.value = px(R.text.size); }); c.append(st);
    div();
    const COL = ['ink', 'acc', 'line'], cb = btn('', () => { commit('Changed text colour'); R.text.color = COL[(COL.indexOf(R.text.color) + 1) % 3]; refresh(); }, '<span class="dot"></span>');
    cb.title = 'Colour'; cb.setAttribute('aria-label', 'Text colour'); refs.ctx.push(() => cb.firstChild.style.background = themeOf(R)[R.text.color] || themeOf(R).ink);
    const AL = ['left', 'center', 'right'], AI = { left: 'M4 6h16M4 12h10M4 18h13', center: 'M4 6h16M7 12h10M5 18h14', right: 'M4 6h16M10 12h10M7 18h13' };
    const ab = btn('', () => { commit('Changed text align'); R.text.align = AL[(AL.indexOf(R.text.align) + 1) % 3]; refresh(true); }, `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="${AI[R.text.align] || AI.left}"/></svg>`);
    ab.title = 'Align'; ab.setAttribute('aria-label', 'Align text');
    pop('Spacing', b => { field(b, 'Letter spacing', 'text.tracking', -.3, 1, .01, pct, refs.pop); field(b, 'Line height', 'text.leading', 0, 1, .01, v => (.95 + .45 * v).toFixed(2), refs.pop); field(b, 'Box width', 'text.width', 0, 1, .01, v => pct(v) + '%', refs.pop); });
    pop('Effects', b => { selectc(b, 'Behind the text', 'text.scrim', [['auto', 'Shade when needed'], ['bar', 'Solid bar'], ['off', 'Nothing']], refs.pop); togglec(b, 'Capitals', 'text.upper', refs.pop); });
    div(); pop('Position', alignPop);
    btn('Hide', () => { commit('Hid text'); R.text.on = false; sel = 'none'; refresh(true); });
  } else if (selItem()) {
    const it = selItem(), ip = k => `items.${R.items.indexOf(it)}.${k}`;
    title(itemName(it));
    if (it.type === 'text') {
      btn(it.font + ' ▾', () => setPanel('edit'));
      btn('Edit', () => editText(sel));
      pop('Size', b => { field(b, 'Size', ip('size'), 8, 240, 1, v => Math.round(v), refs.pop); field(b, 'Width', ip('width'), .05, 1, .01, undefined, refs.pop); field(b, 'Letter spacing', ip('tracking'), -.1, .4, .01, pct, refs.pop); field(b, 'Line height', ip('leading'), .8, 2, .01, undefined, refs.pop); segc(b, 'Align', ip('align'), [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']], refs.pop); segc(b, 'Capitals', ip('upper'), [['false', 'Off'], ['true', 'On']], refs.pop); segc(b, 'Shadow', ip('shadow'), [['false', 'Off'], ['true', 'On']], refs.pop); field(b, 'Outline', ip('outline'), 0, 12, .5, v => (+v).toFixed(1), refs.pop); });
    }
    const cb = pop('Colour', b => {
      segc(b, 'Colour', ip('color'), [['ink', 'Ink'], ['acc', 'Accent'], ['line', 'Lines'], ['bg', 'Back']], refs.pop);
      const ci = el('<label class="cpick"><span>Any colour</span><input type="color"></label>'), inp = ci.lastChild;
      try { inp.value = colourOf(it, themeOf(R)); } catch { /* theme colour is not a hex */ }
      inp.onpointerdown = () => commit('Changed colour'); inp.oninput = () => { it.color = inp.value; refresh(); }; b.append(ci);
      if (it.type === 'rect' || it.type === 'ellipse') segc(b, 'Fill', ip('fill'), [['true', 'Solid'], ['false', 'Outline']], refs.pop);
      if (it.type !== 'text') field(b, 'Line width', ip('stroke'), 1, 40, 1, v => Math.round(v), refs.pop);
      if (it.type === 'rect') field(b, 'Corners', ip('radius'), 0, 1, .01, undefined, refs.pop);
      if (it.type === 'line') segc(b, 'Arrow', ip('arrow'), [['false', 'Off'], ['true', 'On']], refs.pop);
    });
    cb.insertAdjacentHTML('afterbegin', '<span class="dot"></span>'); refs.ctx.push(() => cb.firstChild.style.background = colourOf(it, themeOf(R)));
    pop('Position', b => { if (it.type !== 'text') { field(b, 'Width', ip('w'), .01, 1, .01, undefined, refs.pop); if (it.type !== 'line') field(b, 'Height', ip('h'), .01, 1, .01, undefined, refs.pop); } field(b, 'Turn', ip('rotate'), -180, 180, 1, v => Math.round(v) + '°', refs.pop); field(b, 'Opacity', ip('opacity'), 0, 1, .01, undefined, refs.pop); });
    pop('Align', alignPop);
    div(); btn('Forward', () => moveItem(1)); btn('Back', () => moveItem(-1)); btn('Duplicate', dupItem); btn('Delete', removeSel);
  } else if (P) {
    title('Photo ' + (R.photos.indexOf(P) + 1));
    btn(TREAT_NAMES[P.treat] + ' ▾', () => setPanel('photos'));
    pop('Adjust', b => {
      field(b, 'Brightness', pp('bright'), -1, 1, .01, pct, refs.pop); field(b, 'Contrast', pp('contrast'), -1, 1, .01, pct, refs.pop); field(b, 'Saturation', pp('sat'), -1, 1, .01, pct, refs.pop);
      field(b, 'Effect strength', pp('amount'), 0, 1, .01, undefined, refs.pop);
      segc(b, 'Black and white', pp('bw'), [['false', 'Off'], ['true', 'On']], refs.pop); segc(b, 'Invert', pp('invert'), [['false', 'Off'], ['true', 'On']], refs.pop);
      const r = el('<button class="btn">Reset adjustments</button>'); r.onclick = () => { commit('Reset adjustments'); Object.assign(P, { bright: 0, contrast: 0, sat: 0, highlights: 0, shadows: 0, warm: 0, fade: 0, amount: .3, bw: false, invert: false }); refresh(); }; b.append(r);
    });
    pop('Crop', b => {
      segc(b, 'Fill the cover', pp('fill'), [['false', 'Off'], ['true', 'On']], refs.pop);
      field(b, 'Zoom in', pp('cz'), 1, 3, .01, v => pct(v) + '%', refs.pop); field(b, 'Slide across', pp('cx'), -1, 1, .01, pct, refs.pop); field(b, 'Slide down', pp('cy'), -1, 1, .01, pct, refs.pop);
      segc(b, 'Flip', pp('flip'), [['false', 'Off'], ['true', 'On']], refs.pop);
      const r = el('<button class="btn">Reset crop</button>'); r.onclick = () => { commit('Reset crop'); Object.assign(P, { cz: 1, cx: 0, cy: 0, flip: false }); refresh(); }; b.append(r);
    });
    pop('Shape', b => { segc(b, 'Shape', pp('mask'), [['rect', 'Square'], ['rounded', 'Round'], ['circle', 'Circle'], ['arch', 'Arch'], ['fade', 'Fade']], refs.pop); field(b, 'Corners', pp('radius'), 0, .5, .01, undefined, refs.pop); segc(b, 'Border', pp('border'), [['false', 'Off'], ['true', 'On']], refs.pop); segc(b, 'Shadow', pp('shadow'), [['false', 'Off'], ['true', 'On']], refs.pop); });
    pop('Size', b => { field(b, 'Size', pp('scale'), .1, 1.2, .01, v => pct(v) + '%', refs.pop); field(b, 'Turn', pp('rotate'), -45, 45, 1, v => Math.round(v) + '°', refs.pop); field(b, 'Opacity', pp('opacity'), 0, 1, .01, undefined, refs.pop); selectc(b, 'Blend', pp('blend'), BLENDS, refs.pop); });
    pop('Align', alignPop);
    div(); btn('Delete', removeSel);
  } else if (selSticker()) {
    const k = selSticker(), sp = key => `stickers.${R.stickers.indexOf(k)}.${key}`;
    title(STICKERS[k.kind]);
    pop('Size', b => { field(b, 'Size', sp('size'), 0, 1, .01, undefined, refs.pop); field(b, 'Turn', sp('rotate'), -180, 180, 1, v => Math.round(v) + '°', refs.pop); });
    pop('Look', b => { segc(b, 'White outline', sp('outline'), [['false', 'Off'], ['true', 'On']], refs.pop); segc(b, 'Shadow', sp('shadow'), [['false', 'Off'], ['true', 'On']], refs.pop); });
    pop('Align', alignPop);
    div(); btn('Duplicate', () => { commit('Duplicated a sticker'); R.stickers.push({ ...clone(k), x: clamp(k.x + .04, 0, 1), y: clamp(k.y + .04, 0, 1) }); sel = 'sticker:' + (R.stickers.length - 1); refresh(true); });
    btn('Delete', removeSel);
  }
}
let popFor = null;
function openPop(b, build) {
  $('addMenu').hidden = true;
  const p = $('pop');
  if (!p.hidden && popFor === b.textContent) { closePop(); return; }
  closePop(); popFor = b.textContent; b.classList.add('open');
  p.innerHTML = ''; refs.pop = []; build(p); p.hidden = false;
  const sr = $('stage').getBoundingClientRect(), br = b.getBoundingClientRect();
  p.style.left = clamp(br.left - sr.left - 20, 10, sr.width - 290) + 'px';
  refresh();
}
function closePop() { $('pop').hidden = true; popFor = null; refs.pop = []; document.querySelectorAll('.ctx .open').forEach(x => x.classList.remove('open')); }
document.addEventListener('pointerdown', e => { if (!e.target.closest('#pop, #ctx')) closePop(); if (!e.target.closest('.menu, #saveBtn, #histBtn, #slateBtn')) closeMenus(); });

/* ---------- photos stay across reloads: the files live in IndexedDB, the recipe keeps their settings ---------- */
let dbP;
const photoDb = () => dbP ||= new Promise((ok, no) => { const r = indexedDB.open('slate-photos', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const idbDo = async (mode, fn) => { const db = await photoDb(); return new Promise((ok, no) => { const tx = db.transaction('photos', mode), q = fn(tx.objectStore('photos')); tx.oncomplete = () => ok(q.result); tx.onerror = () => no(tx.error); }); };
// shortcut: blobs of deleted photos stay until the same id is reused; fine for a handful of photos, add cleanup if storage complaints appear
const putPhoto = (id, blob) => { navigator.storage?.persist?.(); return idbDo('readwrite', st => st.put(blob, id)).catch(() => {}); };
const getPhoto = id => idbDo('readonly', st => st.get(id)).catch(() => null);
async function restorePhotos() {
  const keep = [];
  for (const p of R.photos) { const b = await getPhoto(p.id); if (!b) continue; try { assets[p.id] = await createImageBitmap(b); keep.push(p); } catch { /* unreadable: drop it */ } }
  R.photos = keep; nextId = Math.max(nextId, ...keep.map(p => p.id + 1)); fixSel(); refresh(true);
}
async function saveProject() {
  const photos = {};
  for (const p of R.photos) { const b = await getPhoto(p.id); if (b) photos[p.id] = await new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ slate: 1, recipe: R, photos })], { type: 'application/json' })); a.download = slug() + '.slate'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function openProject() {
  const i = el('<input type="file" accept=".slate,.json,application/json">');
  i.onchange = async () => {
    const f = i.files[0]; if (!f) return;
    try {
      const d = JSON.parse(await f.text()); if (!d.recipe) throw new Error('no recipe');
      const r = normalize(d.recipe), keep = [];
      for (const p of r.photos || []) { const u = d.photos?.[p.id]; if (!u) continue; const b = await (await fetch(u)).blob(), id = nextId++; assets[id] = await createImageBitmap(b); putPhoto(id, b); keep.push({ ...p, id }); }
      commit('Opened ' + f.name); r.photos = keep; R = r; setSel([]); refresh(true);
    } catch { toast('Not a Slate project file'); }
  };
  i.click();
}

/* ---------- photos ---------- */
function photoEntry(id, bmp, n = 0, credit = '') {
  return { id, on: true, x: [.72, .3, .5][n], y: [.5, .45, .62][n], scale: n ? .28 : .42, aspect: bmp.height / bmp.width, rotate: 0, treat: 'duotone', amount: .3, contrast: 0, bright: 0, highlights: 0, shadows: 0, warm: 0, fade: 0, invert: false, mask: n ? 'rounded' : 'rect', opacity: 1, blend: 'source-over', border: false, flip: false, sat: 0, bw: false, cz: 1, cx: 0, cy: 0, radius: .12, shadow: false, credit, fill: false };
}
async function addPhotos(files) {
  for (const f of [...files].filter(f => f.type.startsWith('image/'))) {
    if (R.photos.length >= 3) { toast('Up to 3 photos'); break; }
    let bmp; try { bmp = await createImageBitmap(f); } catch { toast('Could not read that image'); continue; }
    const id = nextId++, n = R.photos.length; assets[id] = bmp; putPhoto(id, f); commit('Added a photo');
    R.photos.push(photoEntry(id, bmp, n, f.credit));
    sel = 'photo:' + id;
  }
  if (!inPanel('photos')) setPanel('photos'); else refresh(true);
}
function removeSel() {
  if (sel === 'many') {
    commit('Deleted ' + many.length + ' things');
    const idx = p => many.filter(i => i.startsWith(p)).map(i => +i.slice(p.length)).sort((a, b) => b - a);
    idx('item:').forEach(i => R.items.splice(i, 1)); idx('sticker:').forEach(i => R.stickers.splice(i, 1));
    R.photos = R.photos.filter(p => !many.includes('photo:' + p.id));
    if (many.includes('text')) R.text.on = false; if (many.includes('symbol')) R.symbol.on = false;
    setSel([]); refresh(true); return;
  }
  if (sel.startsWith('item:')) { commit('Deleted ' + itemName(selItem()).toLowerCase()); R.items.splice(+sel.slice(5), 1); sel = 'none'; refresh(true); return; }
  if (sel.startsWith('sticker:')) { commit('Deleted a sticker'); R.stickers.splice(+sel.slice(8), 1); sel = 'none'; refresh(true); return; }
  const i = R.photos.findIndex(p => 'photo:' + p.id === sel); if (i < 0) return; commit('Deleted a photo'); R.photos.splice(i, 1); sel = 'none'; refresh(true); }
$('file').onchange = e => { addPhotos(e.target.files); e.target.value = ''; };
const board = $('board');
board.ondragover = e => { e.preventDefault(); board.classList.add('dragover'); };
board.ondragleave = () => board.classList.remove('dragover');
board.ondrop = e => { e.preventDefault(); board.classList.remove('dragover'); addPhotos(e.dataTransfer.files); };

/* ---------- canvas: select, drag, zoom ---------- */
function boxOf(id, R = effective(cur())) { // what is drawn at this size
  if (id === 'symbol') return R.symbol.on && R.symbol.icon !== 'none' ? symbolBox(R.symbol) : null;
  if (id === 'text') { if (!R.text.on) return null; const t = R.text.source === 'title' ? R.title : R.text.source === 'category' ? R.cat : R.text.source === 'series' ? (R.series || R.cat) : R.text.custom; return textLayout(ctx, R.text, t || ' '); }
  if (id.startsWith('sticker:')) { const k = R.stickers[+id.slice(8)]; return k ? stickerBox(k) : null; }
  if (id.startsWith('item:')) { const it = R.items[+id.slice(5)]; return it ? itemBox(it, ctx) : null; }
  const p = R.photos.find(p => 'photo:' + p.id === id); return p && p.on ? photoBox(p) : null;
}
const cur = () => R;
const objOf = id => id.startsWith('item:') ? R.items[+id.slice(5)] : id.startsWith('sticker:') ? R.stickers[+id.slice(8)] : id === 'text' ? part('text') : id === 'symbol' ? part('symbol') : R.photos.find(p => 'photo:' + p.id === id);
const toCover = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * W, (e.clientY - b.top) / b.height * H]; };
const ORDER = () => [...R.items.map((_, i) => 'item:' + i).reverse(), ...R.stickers.map((_, i) => 'sticker:' + i).reverse(), 'text', 'symbol', ...R.photos.map(p => 'photo:' + p.id).reverse()];
const inBox = (b, x, y) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
const turnOf = id => id.startsWith('item:') || id.startsWith('sticker:') || id.startsWith('photo:') ? objOf(id)?.rotate || 0 : 0;
function hitAt(x, y) { const E = effective(R); return ORDER().find(id => hitTurned(boxOf(id, E), turnOf(id), x, y)) || null; }
const othersOf = ids => { const E = effective(R); return ORDER().filter(i => !ids.includes(i)).map(i => boxOf(i, E)).filter(Boolean); };
const unionOf = ids => { const E = effective(R), bs = ids.map(i => boxOf(i, E)).filter(Boolean); if (!bs.length) return null; const x = Math.min(...bs.map(q => q.x)), y = Math.min(...bs.map(q => q.y)); return { x, y, w: Math.max(...bs.map(q => q.x + q.w)) - x, h: Math.max(...bs.map(q => q.y + q.h)) - y }; };
const NAME = id => id === 'text' ? 'Title' : id === 'symbol' ? 'Icon' : id.startsWith('item:') ? itemName(R.items[+id.slice(5)]) : id.startsWith('sticker:') ? 'Sticker' : 'Photo';
const selIds = () => sel === 'many' ? many : sel === 'none' || sel === 'art' ? [] : [sel];
function setSel(ids) { many = ids.length > 1 ? ids : []; sel = ids.length > 1 ? 'many' : ids[0] || 'none'; rebuild = true; }
const isTextSel = () => sel === 'text' || selItem()?.type === 'text';
const rotOf = () => selItem() || selSticker() || selPhoto();
const place = (n, b) => Object.assign(n.style, { display: 'block', left: b.x / W * 100 + '%', top: b.y / H * 100 + '%', width: b.w / W * 100 + '%', height: b.h / H * 100 + '%' });
function drawSel() {
  const sb = $('selbox'); $('bgLabel').classList.toggle('on', sel === 'art'); $('bgLabel').hidden = !!view;
  let b = null;
  if (sel === 'art') b = { x: 0, y: 0, w: W, h: H };
  else if (sel === 'many') { const E = effective(R), bs = many.map(id => boxOf(id, E)).filter(Boolean); if (bs.length) { const x0 = Math.min(...bs.map(q => q.x)), y0 = Math.min(...bs.map(q => q.y)); b = { x: x0, y: y0, w: Math.max(...bs.map(q => q.x + q.w)) - x0, h: Math.max(...bs.map(q => q.y + q.h)) - y0 }; } }
  else if (sel !== 'none') b = boxOf(sel);
  if (!b || view || $('board').querySelector('.inedit')) { sb.style.display = $('sz').style.display = 'none'; return; }
  const o = sel === 'many' ? null : rotOf();
  sb.className = 'selbox' + (sel === 'art' ? ' bg' : '') + (sel === 'many' ? ' many' : '') + (o ? ' turn' : '') + (isTextSel() ? ' side' : '');
  sb.style.transform = o?.rotate ? `rotate(${o.rotate}deg)` : '';
  $('sz').innerHTML = sel === 'many' ? `<b>${many.length} selected</b>` : `<b>${(sel === 'art' ? 'Background' : NAME(sel))}</b>${Math.round(b.w)} × ${Math.round(b.h)}`;
  // the size tag stays upright under the turned box, like Figma
  const rad = (o?.rotate || 0) * Math.PI / 180, hh = (Math.abs(b.w * Math.sin(rad)) + Math.abs(b.h * Math.cos(rad))) / 2;
  Object.assign($('sz').style, { display: sel === 'art' ? 'none' : 'block', left: (b.x + b.w / 2) / W * 100 + '%', top: Math.min(H, b.y + b.h / 2 + hh) / H * 100 + '%' });
  const x0 = clamp(b.x, 0, W), y0 = clamp(b.y, 0, H); place(sb, { x: x0, y: y0, w: clamp(b.x + b.w, 0, W) - x0, h: clamp(b.y + b.h, 0, H) - y0 });
}
// hover: a thin outline on what a click would pick, like Figma
function showHover(id) {
  const h = $('hoverbox'), b = id && id !== sel && !many.includes(id) && !view && !$('board').querySelector('.inedit') ? boxOf(id) : null;
  if (!b) { h.style.display = 'none'; return; }
  const r = id.startsWith('item:') || id.startsWith('sticker:') || id.startsWith('photo:') ? objOf(id)?.rotate : 0;
  place(h, b); h.style.transform = r ? `rotate(${r}deg)` : '';
}
// guide lines sit where the snap happened: a number is a design x or y, true means the centre
const guides = (gx, gy) => {
  for (const [n, v, k, D] of [['gx', gx, 'left', W], ['gy', gy, 'top', H]]) { const e = $(n), p = v === true ? D / 2 : typeof v === 'number' ? v : null; e.style.display = p == null ? 'none' : 'block'; if (p != null) e.style[k] = p / D * 100 + '%'; }
};
let drag = null, moving = false, moveT = 0;
// while something moves the cover skips its slowest finish (grain), then draws it in full once it stops
const settle = (ms = 0) => { clearTimeout(moveT); moving = true; moveT = setTimeout(() => { moving = false; refresh(); }, ms); };
cv.onpointerdown = e => {
  if (view) return;
  closePop(); $('hoverbox').style.display = 'none';
  const [x, y] = toCover(e), hit = hitAt(x, y);
  // Shift adds or removes one thing
  if (e.shiftKey && hit) { const ids = selIds(); setSel(ids.includes(hit) ? ids.filter(i => i !== hit) : [...ids, hit]); refresh(); return; }
  cv.setPointerCapture(e.pointerId);
  // empty space: clear, then a drag draws a box; the background only moves once it is picked
  if (!hit && sel !== 'art') { if (sel !== 'none') { setSel([]); } drag = { marq: true, x0: x, y0: y, x1: x, y1: y }; refresh(); return; }
  if (sel === 'many' && many.includes(hit)) { drag = { group: many.map(id => { const o = objOf(id); return [o, o.x, o.y]; }), x0: x, y0: y, moved: false, b0: unionOf(many), others: othersOf(many) }; cv.classList.add('grabbing'); return; }
  const id = hit || 'art';
  if (id !== sel) { setSel([id]); }
  const o = id === 'art' ? null : objOf(id);
  const A = part('art'), b = id.startsWith('item:') ? boxOf(id) : null;
  drag = { hit: id, x0: x, y0: y, o: o || A, ox: o ? o.x : A.panX, oy: o ? o.y : A.panY, moved: false, b0: id === 'art' ? null : boxOf(id), others: id === 'art' ? [] : othersOf([id]) };
  cv.classList.add('grabbing'); refresh();
};
cv.onpointermove = e => {
  const [x, y] = toCover(e);
  if (!drag) { if (!e.buttons) showHover(hitAt(x, y)); return; }
  if (drag.marq) { drag.x1 = x; drag.y1 = y; place($('marq'), { x: Math.min(x, drag.x0), y: Math.min(y, drag.y0), w: Math.abs(x - drag.x0), h: Math.abs(y - drag.y0) }); return; }
  const dx = (x - drag.x0) / W, dy = (y - drag.y0) / H;
  if (!drag.moved) { if (Math.hypot(x - drag.x0, y - drag.y0) < 3) return; drag.moved = true; clearTimeout(moveT); moving = true; commit(drag.group ? 'Moved ' + drag.group.length + ' things' : drag.hit === 'art' ? 'Moved lines' : 'Moved ' + NAME(drag.hit).toLowerCase()); hideTip(); }
  if (drag.group || drag.hit !== 'art') {
    // smart guides: edges and centres snap to the cover and to everything else; hold Alt to move freely
    const sx = x - drag.x0, sy = y - drag.y0, tol = 6 * W / cv.getBoundingClientRect().width;
    const s = drag.b0 && !e.altKey ? snapMove({ x: drag.b0.x + sx, y: drag.b0.y + sy, w: drag.b0.w, h: drag.b0.h }, drag.others, W, H, tol) : { dx: 0, dy: 0, gx: null, gy: null };
    const mx = (sx + s.dx) / W, my = (sy + s.dy) / H;
    if (drag.group) for (const [o, ox, oy] of drag.group) { o.x = ox + mx; o.y = oy + my; }
    else { drag.o.x = drag.ox + mx; drag.o.y = drag.oy + my; }
    guides(s.gx, s.gy); refresh(); return;
  }
  let px = drag.ox + dx, py = drag.oy + dy; const sx = Math.abs(px) < .012, sy = Math.abs(py) < .012;
  drag.o.panX = clamp(sx ? 0 : px, -.5, .5); drag.o.panY = clamp(sy ? 0 : py, -.5, .5); guides(sx || null, sy || null);
  refresh();
};
cv.onpointerup = () => {
  if (drag?.marq) {
    $('marq').style.display = 'none';
    const r = { x: Math.min(drag.x0, drag.x1), y: Math.min(drag.y0, drag.y1), w: Math.abs(drag.x1 - drag.x0), h: Math.abs(drag.y1 - drag.y0) };
    if (r.w > 4 || r.h > 4) { const E = effective(R); setSel(ORDER().filter(id => { const b = boxOf(id, E); return b && b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y; })); refresh(); }
  }
  if (drag?.moved) settle(); drag = null; cv.classList.remove('grabbing'); guides(null, null);
};
cv.onpointerleave = () => { if (!drag) $('hoverbox').style.display = 'none'; };
$('bgLabel').onclick = () => { setSel(['art']); refresh(true); };
let wheelT = 0;
cv.addEventListener('wheel', e => {
  if (view || e.ctrlKey || e.metaKey || vz > 1 || sel === 'none' || sel === 'many') return;   // the stage zooms and pans the view
  e.preventDefault();
  if (performance.now() - wheelT > 600) commit(sel === 'art' ? 'Zoomed lines' : 'Resized ' + sel.split(':')[0]);
  wheelT = performance.now(); hideTip(); settle(250);
  const f = e.deltaY < 0 ? 1.05 : 1 / 1.05, P = selPhoto();
  if (sel === 'art' || sel === 'symbol' || sel === 'text') { const o = part(sel === 'art' ? 'art' : sel), k = sel === 'art' ? 'zoom' : 'size'; o[k] = sel === 'art' ? clamp(o[k] * f, .5, 2.5) : clamp(o[k] * f, .02, 1); }
  else if (P) P.scale = clamp(P.scale * f, .1, 1.2);
  else if (selSticker()) selSticker().size = clamp(selSticker().size * f, .05, 1);
  else if (selItem()) { const it = selItem(); if (it.type === 'text') it.size = clamp(it.size * f, 6, 400); else { it.w = clamp(it.w * f, .01, 2); it.h = clamp(it.h * f, 0, 2); } }
  refresh();
}, { passive: false });
cv.ondblclick = () => { if (sel === 'text' || selItem()?.type === 'text') editText(sel); else if (sel.startsWith('photo')) setPanel('photos'); else if (sel === 'art') setPanel('styles'); };

/* ---------- scale bars: bottom = across, left = up/down, right = size ---------- */
function barSpec() {
  const P = selPhoto();
  if (sel === 'art') return { o: part('art'), x: ['panX', -.5, .5, 0], y: ['panY', -.5, .5, 0], z: ['zoom', .5, 2.5, 1], cap: ['Move', 'Up', 'Zoom'], fx: v => (v > 0 ? '+' : '') + pct(v), fz: v => pct(v) + '%' };
  const o = sel === 'symbol' ? part('symbol') : sel === 'text' ? part('text') : P || selSticker(); if (!o) return null;
  const z = P ? ['scale', .1, 1.2, .42] : selSticker() ? ['size', 0, 1, .35] : ['size', 0, 1, sel === 'text' ? .45 : .2];
  return { o, x: ['x', 0, 1, .5], y: ['y', 0, 1, .5], z, cap: ['Across', 'Down', 'Size'], fx: v => pct(v), fz: v => pct(v) + '%' };
}
// the handles and the size tag replace the rulers; slate:rulers in storage brings them back
const RULERS = load('slate:rulers', false);
function drawBars() {
  const s = RULERS ? barSpec() : null; for (const id of ['bx', 'by', 'bz']) $(id).hidden = !s || !!view; if (!s) return;
  const fr = ([k, a, b]) => (s.o[k] - a) / (b - a);
  $('hx').style.left = `calc(${clamp(fr(s.x), 0, 1) * 100}% - 16px)`; $('hx').textContent = s.fx(s.o[s.x[0]]);
  $('hy').style.top = `calc(${clamp(fr(s.y), 0, 1) * 100}% - 9px)`; $('hy').textContent = s.fx(s.o[s.y[0]]);
  $('hz').style.top = `calc(${(1 - clamp(fr(s.z), 0, 1)) * 100}% - 9px)`; $('hz').textContent = s.fz(s.o[s.z[0]]);
  [$('cx').textContent, $('cy').textContent, $('cz').textContent] = s.cap;
  $('bx').title = s.cap[0] + '. Double-click to reset'; $('by').title = s.cap[1] + '. Double-click to reset'; $('bz').title = s.cap[2] + '. Double-click to reset';
}
for (const [id, axis] of [['bx', 'x'], ['by', 'y'], ['bz', 'z']]) {
  const bar = $(id);
  const at = e => {
    const s = barSpec(); if (!s) return; const [k, a, b, mid] = s[axis], r = bar.getBoundingClientRect();
    let f = axis === 'x' ? (e.clientX - r.left) / r.width : (e.clientY - r.top) / r.height; if (axis === 'z') f = 1 - f;
    let v = a + clamp(f, 0, 1) * (b - a); if (Math.abs(v - mid) < (b - a) * .015) v = mid;
    s.o[k] = +v.toFixed(3); refresh();
  };
  bar.onpointerdown = e => { clearTimeout(moveT); moving = true; commit('Changed ' + (barSpec()?.cap[{ x: 0, y: 1, z: 2 }[axis]] || '').toLowerCase()); bar.setPointerCapture(e.pointerId); bar.classList.add('drag'); hideTip(); at(e); };
  bar.onpointermove = e => bar.classList.contains('drag') && at(e);
  bar.onpointerup = () => { bar.classList.remove('drag'); settle(); };
  bar.ondblclick = () => { const s = barSpec(); if (!s) return; commit('Reset ' + s.cap[{ x: 0, y: 1, z: 2 }[axis]].toLowerCase()); const [k, , , mid] = s[axis]; s.o[k] = mid; refresh(); };
}

/* ---------- top bar ---------- */
$('title').oninput = e => { R.title = e.target.value; refresh(); };
$('title').onfocus = () => commit('Changed title');
$('undo').onclick = undo; $('redo').onclick = redo; $('fav').onclick = toggleFav;
$('views').onclick = e => { const v = e.target.closest('button')?.dataset.v; if (v == null) return; view = +v; delete $('sizesv').dataset.k; document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); refresh(); };
function menu(id, anchor, items, top) {
  const m = $(id); closeMenus(); m.innerHTML = ''; top?.(m);
  for (const it of items) { if (it === '-') { m.append(el('<hr>')); continue; } const b = el(`<button class="${it.on ? 'on' : ''}"><span>${esc(it.label)}</span>${it.small ? `<small>${esc(it.small)}</small>` : ''}</button>`); b.onclick = () => { closeMenus(); it.fn(); }; m.append(b); }
  const r = anchor.getBoundingClientRect(); m.hidden = false; m.style.top = r.bottom + 6 + 'px'; m.style.left = Math.min(innerWidth - m.offsetWidth - 10, r.right - m.offsetWidth) + 'px';
}
const closeMenus = () => { $('saveMenu').hidden = $('histMenu').hidden = $('slateMenu').hidden = true; };
function showHistory(anchor) {
  const items = [{ label: 'Now', small: '', on: true, fn: () => {} }, ...past.slice(-20).reverse().map((p, i) => ({ label: p.label, small: i ? '' : 'last change', fn: () => { for (let k = 0; k <= i; k++) undo(); } }))];
  if (items.length === 1) items.push({ label: 'No changes yet', fn: () => {} });
  menu('histMenu', anchor, items);
}
$('histBtn').onclick = e => showHistory(e.currentTarget);
// the Slate menu holds the file things: new, open, save, history, settings
$('slateBtn').onclick = e => {
  const b = e.currentTarget; if (!$('slateMenu').hidden) return closeMenus();
  menu('slateMenu', b, [
    { label: 'Home', fn: () => goHome() },
    { label: 'Board', fn: () => showBoard() },
    { label: 'New cover', fn: () => goHome() },
    { label: 'Open project', fn: openProject },
    { label: 'Save project', small: 'with photos', fn: saveProject },
    '-',
    { label: 'History', fn: () => setTimeout(() => showHistory(b)) },
    { label: 'Copy design as JSON', fn: () => copy(JSON.stringify({ ...R, photos: [] }, null, 1), 'Design copied') },
    { label: 'Paste design', fn: pasteRecipe },
    '-',
    { label: 'Settings', fn: () => setPanel('settings') },
  ]);
  const m = $('slateMenu'), r = b.getBoundingClientRect(); m.style.left = r.left + 'px';
};
const dl = load('slate:dl', { fmt: 'jpg', all: false, scale: 1 });
const FORMATS = [['jpg', 'JPG', 'Share anywhere'], ['png', 'PNG', 'Sharp edges, bigger file'], ['webp', 'WebP', 'Smallest file for your site'], ['pdf', 'PDF', 'Print, one page per size'], ['video', 'Video', 'The motion loop as MP4 or WebM']];
function downloadPanel(m) {
  const fmts = FORMATS.filter(([k]) => k !== 'video' || R.motion.kind !== 'none');
  if (!fmts.some(f => f[0] === dl.fmt)) dl.fmt = 'jpg';
  const multi = R.sizes.length > 1 && dl.fmt !== 'video'; if (!multi) dl.all = false;
  const ids = () => dl.all ? R.sizes : [activeSize().id];
  const box = el('<div class="dlp"><div class="dlh">Export</div></div>');
  const row = (label, ctl) => { const f = el(`<div class="dlr"><span>${label}</span></div>`); f.append(ctl); box.append(f); };
  const keep = fn => { fn(); store('slate:dl', dl); redraw(); };
  const ss = el('<select class="txt" aria-label="Size"></select>');
  for (const id of R.sizes) { const z = sizeOf(id, R.customSize); ss.append(new Option(`${z.name}, ${z.w} × ${z.h}`, id)); }
  if (multi) ss.append(new Option(`All ${R.sizes.length} sizes`, 'all'));
  ss.value = dl.all ? 'all' : activeSize().id;
  ss.onchange = () => keep(() => { dl.all = ss.value === 'all'; if (!dl.all) { size = ss.value; refresh(true); } });
  row('Size', ss);
  const fs = el('<select class="txt" aria-label="File type"></select>');
  for (const [k, name] of fmts) fs.append(new Option(name, k)); fs.value = dl.fmt;
  fs.onchange = () => keep(() => { dl.fmt = fs.value; });
  row('File', fs);
  if (['jpg', 'png', 'webp'].includes(dl.fmt)) {
    const sg = el('<div class="seg"></div>');
    for (const v of [1, 2]) { const b = el(`<button class="${dl.scale === v ? 'on' : ''}">${v}x</button>`); b.onclick = e => { e.stopPropagation(); keep(() => { dl.scale = v; }); }; sg.append(b); }
    row('Scale', sg);
  }
  const z = activeSize(), n = dl.fmt === 'video' ? 1 : ids().length, k = dl.fmt === 'pdf' || dl.fmt === 'video' ? 1 : dl.scale;
  const go = el('<button class="pill pri dlb">Download</button>');
  go.onclick = async () => {
    closeMenus(); const list = ids().map(id => sizeOf(id, R.customSize));
    if (dl.fmt === 'video') return downloadVideo();
    if (dl.fmt === 'pdf') return downloadPdf(list);
    if (list.length > 1) return downloadZip([dl.fmt], list, dl.scale);
    save(await blobOf(dl.fmt, dl.scale, list[0]), fileName(dl.fmt, list[0]));
  };
  box.append(go, el(`<p class="dln">${n > 1 ? `${n} files in one ZIP` : `${Math.round(z.w * k)} × ${Math.round(z.h * k)} px`}</p>`));
  m.append(box, el('<hr>'));
  function redraw() { const left = m.style.left; m.innerHTML = ''; downloadPanel(m); for (const it of exportItems()) addItem(m, it); m.style.left = left; }
}
function addItem(m, it) { if (it === '-') { m.append(el('<hr>')); return; } const b = el(`<button class="${it.on ? 'on' : ''}"><span>${esc(it.label)}</span>${it.small ? `<small>${esc(it.small)}</small>` : ''}</button>`); b.onclick = () => { closeMenus(); it.fn(); }; m.append(b); }
const exportItems = () => [
  ...(R.sizes.length > 1 ? [{ label: 'All sizes as ZIP', small: 'JPG and WebP', fn: () => downloadZip() }] : []),
  { label: siteDir ? 'Save into ' + siteDir.name : 'Save to my site', small: siteDir ? 'public/images' : '', fn: saveToSite },
  { label: 'Copy link', fn: () => copy(shareLink(), 'Link copied') },
  { label: 'Copy post front matter', fn: () => copy(frontMatter(), 'Front matter copied') },
  ...(R.sizes.includes('blog-header') && R.sizes.includes('blog-mobile') ? [{ label: 'Copy picture code', fn: () => copy(picture(), 'Picture code copied') }] : []),
];
$('saveBtn').onclick = e => { if (!$('saveMenu').hidden) return closeMenus(); menu('saveMenu', e.currentTarget, exportItems(), m => downloadPanel(m)); };

/* ---------- saving ---------- */
const slug = () => R.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cover';
// the share image keeps its old names so the site's front matter still matches
const fileName = (fmt, s = SIZES[DEFAULT_SIZE]) => s.id === DEFAULT_SIZE && fmt !== 'webp' ? slug() + (fmt === 'jpg' ? '.og.jpg' : '.png') : `${slug()}-${s.id.split('-').pop()}-${s.w}x${s.h}.${fmt}`;
const altText = () => `Abstract ${STYLE_NAMES[R.art.style].toLowerCase()} lines in ${THEMES[R.theme].name.toLowerCase()} colours${R.symbol.on && R.symbol.icon !== 'none' ? ' with a ' + R.symbol.icon + ' symbol' : ''}`;
const credits = () => R.photos.filter(p => p.on && p.credit).map(p => p.credit);
const frontMatter = () => `ogImage: /images/${fileName('jpg')}\nogImageAlt: "${altText()}"` + (credits().length ? `\n# Photo: ${credits().join(', ')}` : '');
const shareLink = () => location.origin + location.pathname + '#r=' + btoa(unescape(encodeURIComponent(JSON.stringify({ ...R, photos: [] }))));
async function blobOf(fmt, scale, s = activeSize()) {
  const c = new OffscreenCanvas(Math.round(s.w * scale), Math.round(s.h * scale));
  withSize(s, k => render(c.getContext('2d'), effective(R, s.id), assets, { scale: k * scale }));
  return c.convertToBlob({ type: mime(fmt), quality: .9 });
}
async function download(fmt, scale, s = activeSize()) { save(await blobOf(fmt, scale, s), fileName(fmt, s)); }
const mime = fmt => ({ jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }[fmt]);
const bytes = async b => new Uint8Array(await b.arrayBuffer());
const save = (blob, name) => { bump(); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); toast('Downloaded ' + name); };
const picture = () => { const f = id => { const s = sizeOf(id); return { jpg: '/images/' + fileName('jpg', s), webp: '/images/' + fileName('webp', s), w: s.w, h: s.h }; }; return pictureSnippet(f('blog-header'), f('blog-mobile'), altText()); };
async function downloadZip(fmts = ['jpg', 'webp'], list = R.sizes.map(id => sizeOf(id, R.customSize)), scale = 1) {
  toast('Making the ZIP'); const files = [];
  for (const s of list) for (const fmt of fmts) files.push({ name: fileName(fmt, s), data: await bytes(await blobOf(fmt, scale, s)) });
  files.push({ name: slug() + '.recipe.json', data: JSON.stringify({ ...R, photos: R.photos.map(({ id, ...p }) => p) }, null, 1) });
  if (R.sizes.includes('blog-header') && R.sizes.includes('blog-mobile')) files.push({ name: 'picture.html', data: picture() });
  if (credits().length) files.push({ name: 'credits.txt', data: credits().join('\n') });
  save(zip(files), slug() + '-covers.zip');
}
async function downloadPdf(list = R.sizes.map(id => sizeOf(id, R.customSize))) {
  toast('Making the PDF'); const pages = [];
  for (const s of list) { pages.push({ jpeg: await bytes(await blobOf('jpg', 1, s)), w: s.w, h: s.h }); }
  save(pdf(pages), slug() + '.pdf');
}

/* ---------- moving covers ---------- */
// frame t in [0, 1) of a loop: every change is a sine so the end meets the start
function animFrame(r, t) {
  const m = r.motion, a = clone(r), k = .4 + m.speed * 1.2, s = Math.sin(t * Math.PI * 2), c = Math.cos(t * Math.PI * 2);
  if (m.kind === 'drift') { a.art.panX += .04 * k * s; a.art.panY += .025 * k * c; }
  else if (m.kind === 'zoom') a.art.zoom *= 1 + .08 * k * (1 - c) / 2;
  else if (m.kind === 'turn') a.art.rotate += 5 * k * s;
  else if (m.kind === 'twinkle') { a.decor.on = true; a.decor.phase = t * Math.max(1, Math.round(k * 2)); }
  else if (m.kind === 'pulse') { a.symbol.glow = Math.min(1, r.symbol.glow * (.5 + .5 * (1 - c) / 2) + .3 * (1 - c) / 2); a.bg.glow = r.bg.glow * (.75 + .25 * s); }
  a.gl = { ...a.gl, time: t };
  return a;
}
let playing = 0;
function play() { const t0 = performance.now(), secs = +R.motion.secs || 6; const tick = now => { if (!playing) return; preview = animFrame(R, ((now - t0) / 1000 / secs) % 1); draw(); playing = requestAnimationFrame(tick); }; playing = requestAnimationFrame(tick); refresh(true); }
function stopPlay() { cancelAnimationFrame(playing); playing = 0; preview = null; refresh(true); }
async function downloadVideo(btn) {
  if (playing) stopPlay();
  const s = activeSize(), long = Math.max(s.w, s.h), q = long > 1920 ? 1920 / long : 1, w = Math.round(s.w * q / 2) * 2, h = Math.round(s.h * q / 2) * 2, secs = +R.motion.secs || 6;
  if (btn) btn.disabled = true; toast(`Recording ${secs} seconds`);
  try {
    const blob = await record(w, h, secs, (ctx2, t) => withSize(s, k => render(ctx2, { ...effective(animFrame(R, t), s.id), finish: { ...R.finish, grain: 0, paper: 0 } }, assets, { scale: k * q })), p => { if (btn) btn.textContent = Math.round(p * 100) + '%'; });
    save(blob, `${slug()}-${s.id.split('-').pop()}-${w}x${h}.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`);
  } catch (e) { toast(e.message || 'Could not record the video'); }
  if (btn) { btn.disabled = false; btn.textContent = 'Download video'; }
}
async function copy(text, msg) { try { await navigator.clipboard.writeText(text); toast(msg); } catch { prompt('Copy this', text); } }
async function pasteRecipe() {
  let t; try { t = await navigator.clipboard.readText(); } catch { t = prompt('Paste a recipe'); }
  try { const r = JSON.parse(t); if (!r.art || !r.theme) throw 0; use(r, 'Pasted a recipe'); toast('Recipe pasted'); } catch { toast('That is not a Slate recipe'); }
}
// site folder (File System Access, Chrome and Edge)
const idb = (mode, fn) => new Promise((ok, no) => { const r = indexedDB.open('slate', 1); r.onupgradeneeded = () => r.result.createObjectStore('h'); r.onsuccess = () => { const q = fn(r.result.transaction('h', mode).objectStore('h')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }; r.onerror = () => no(r.error); });
let siteDir = await idb('readonly', s => s.get('site')).catch(() => null);
async function pickSite() {
  if (!window.showDirectoryPicker) { toast('Saving into a folder needs Chrome or Edge'); return null; }
  try { siteDir = await showDirectoryPicker({ mode: 'readwrite', id: 'slate-site' }); await idb('readwrite', s => s.put(siteDir, 'site')); refresh(true); toast('Saving into ' + siteDir.name); return siteDir; } catch { return null; }
}
async function saveToSite() {
  bump();
  if (!siteDir && !(await pickSite())) { if (!window.showDirectoryPicker) download('jpg', 1); return; }
  if ((await siteDir.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await siteDir.requestPermission({ mode: 'readwrite' })) !== 'granted') { toast('Slate needs permission to write there'); return; }
  let dir = siteDir;
  try { dir = await (await siteDir.getDirectoryHandle('public')).getDirectoryHandle('images', { create: true }); } catch { /* not a site repo: save at the top of the folder */ }
  // the share image always goes in for ogImage, plus every chosen size
  const list = [...new Set([DEFAULT_SIZE, ...R.sizes])].map(id => sizeOf(id, R.customSize));
  for (const s of list) for (const fmt of ['jpg', 'webp']) { const fh = await dir.getFileHandle(fileName(fmt, s), { create: true }), w = await fh.createWritable(); await w.write(await blobOf(fmt, 1, s)); await w.close(); }
  copy(frontMatter(), `Saved ${list.length > 1 ? list.length + ' sizes' : fileName('jpg')}. Front matter copied`);
}

/* ---------- mood board + paste ---------- */
async function mood(file) {
  if (!file?.type?.startsWith('image/')) return;
  let bmp; try { bmp = await createImageBitmap(file); } catch { toast('Could not read that image'); return; }
  const m = moodFrom(bmp); commit('Look from an image'); R.custom = m.colours; R.art.side = m.side; placeSymbol(R);
  // light images get quiet paper and a serif; dark ones get grain and a soft glow
  if (m.colours.light) { R.texture = { kind: 'paper', amount: .45, blend: 'multiply' }; R.finish.grain = .15; R.gl.fx = 'none'; if (R.text.on) Object.assign(R.text, { font: 'Fraunces', w: 600, kfont: 'Inter' }); }
  else { R.texture.kind = 'none'; R.finish.grain = .35; R.gl = { ...R.gl, fx: 'bloom', amount: .3 }; if (R.text.on) Object.assign(R.text, { font: 'Space Grotesk', w: 600, kfont: 'IBM Plex Mono' }); }
  refresh(true); toast('Look taken from the image');
}
// paste an image: colours on the Colours panel, a photo anywhere else
document.addEventListener('paste', e => {
  if (e.target.closest?.('input, textarea')) return;
  const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith('image/'));
  if (!f) { const t = e.clipboardData?.getData('text/plain') || ''; if (t.startsWith('slate:') && pasteObjects(t)) e.preventDefault(); return; }
  e.preventDefault(); inPanel('colours') ? mood(f) : addPhotos([f]);
});

/* ---------- keyboard ---------- */
document.addEventListener('keydown', e => {
  if (home.open || e.target.closest('input, textarea, select')) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && k === 'y') { e.preventDefault(); redo(); return; }
  if (mod && k === 's') { e.preventDefault(); saveToSite(); return; }
  if (mod && e.key === '\\') { e.preventDefault(); if (document.body.classList.toggle('zen')) toast('Ctrl + \\ brings the panels back'); return; }
  if (mod && (k === '=' || k === '+')) { e.preventDefault(); zoomBy(1.25); return; }
  if (mod && k === '-') { e.preventDefault(); zoomBy(.8); return; }
  if (mod && k === '0') { e.preventDefault(); fitView(); return; }
  if (mod && k === 'd' && selItem()) { e.preventDefault(); dupItem(); return; }
  if (mod && k === ']' && selItem()) { e.preventDefault(); moveItem(1); return; }
  if (mod && k === '[' && selItem()) { e.preventDefault(); moveItem(-1); return; }
  if (mod) return;
  if (k === 't') { addLayer('heading'); return; }
  if (k === 'r') { addLayer('rect'); return; }
  if (k === 'o') { addLayer('ellipse'); return; }
  if (k === 'l') { addLayer('line'); return; }
  if (k === 'enter' && e.shiftKey) { setSel(['art']); refresh(true); return; }
  if (k === 'enter' && (sel === 'text' || selItem()?.type === 'text')) { e.preventDefault(); editText(sel); return; }
  if (e.code === 'Space') { e.preventDefault(); shuffle('A'); }
  else if (k === 'c') shuffle('C');
  else if (k === 's') shuffle('S');
  else if (k === 'f') toggleFav();
  else if (k === 'b' && beforeLook && !e.repeat) { preview = beforeLook; draw(); }
  else if (k === 'escape') { closePop(); closeMenus(); if (sel !== 'none' || editSub) { editSub = null; setSel([]); refresh(true); } }
  else if ((k === 'delete' || k === 'backspace') && (selPhoto() || selSticker() || selItem() || sel === 'many')) removeSel();
  else if (k.startsWith('arrow')) {
    e.preventDefault(); const st = e.shiftKey ? .02 : .004;
    if (sel === 'none') return;
    if (sel === 'many') { commit('Nudged ' + many.length + ' things'); for (const id of many) { const o = objOf(id); if (k === 'arrowleft') o.x -= st; if (k === 'arrowright') o.x += st; if (k === 'arrowup') o.y -= st; if (k === 'arrowdown') o.y += st; } refresh(); return; }
    const o = sel === 'art' ? null : objOf(sel), kx = o ? 'x' : 'panX', ky = o ? 'y' : 'panY', t = o || part('art');
    commit('Nudged ' + (o ? sel.split(':')[0] : 'lines'));
    if (k === 'arrowleft') t[kx] -= st; if (k === 'arrowright') t[kx] += st; if (k === 'arrowup') t[ky] -= st; if (k === 'arrowdown') t[ky] += st;
    refresh();
  }
});

document.addEventListener('keyup', e => { if (e.key.toLowerCase() === 'b' && preview === beforeLook && beforeLook) { preview = null; draw(); } });

/* ---------- tip + toast ---------- */
function hideTip() { if (!$('tip').hidden) { $('tip').hidden = true; localStorage.setItem('slate:tip', '1'); } }
$('tipX').onclick = hideTip;
$('tip').hidden = true;
function toast(t) { const n = $('toast'); n.textContent = t; n.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => n.classList.remove('on'), 2200); }

/* ---------- AI tools bridge: one small API the MCP link (and the console) drive ---------- */
let bridge = { state: 'off' };
const bridgeState = () => bridge.state === 'on' ? 'Connected now.' : 'Run the Slate MCP server on your computer to connect. See the README.';
window.slate = {
  version: 1,
  get: () => clone({ ...R, photos: R.photos.map(({ id, ...p }) => ({ id, ...p })) }),
  set: (r, label = 'AI changed the cover') => { commit(label); const ph = R.photos; R = normalize(clone(r)); R.photos = ph; fixSel(); refresh(true); return true; },
  patch: (p, label = 'AI changed the cover') => { commit(label); const ph = R.photos; deepMerge(R, clone({ ...p, photos: undefined })); R.photos = ph; if (p.photos) p.photos.forEach((q, i) => R.photos[i] && Object.assign(R.photos[i], q)); fixSel(); refresh(true); return true; },
  undo: () => { undo(); return true; },
  shuffle: kind => { shuffle(kind || 'A'); return window.slate.get(); },
  ideas: (title, m = []) => ideas(title || R.title, m).map(fromIdea),
  // one size of the cover as a JPEG data URL, laid out by the linked-size rules (for previews of every size)
  image: async (id, scale = .5) => { const b = await blobOf('jpg', scale, sizeOf(id, R.customSize)); return new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); },
  snapshot: async (scale = .5) => { const b = await blobOf('jpg', scale); return new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); },
  options: () => ({ sizes: Object.fromEntries(Object.entries(SIZES).map(([k, s]) => [k, `${s.name} ${s.w}x${s.h}`])), styles: STYLE_GROUPS, themes: Object.fromEntries(Object.entries(THEMES).map(([k, t]) => [k, t.name])), icons: Object.keys(ICONS), effects: ['none', ...FX], photoEffects: TREATMENTS, fonts: Object.keys(FONTS), blends: BLENDS.map(b => b[0]) }),
  frontMatter, altText, shareLink,
  setBridge(state) { bridge.state = state; $('live').hidden = state !== 'on'; if (panel === 'settings') refresh(true); },
};

/* ---------- Start: topic or pasted lines -> Field Notes looks -> photos in those looks -> editor ---------- */
let tempId = 90000;
function newCover(initial, { sizeId = DEFAULT_SIZE, custom = null, photo = null } = {}) {
  let order = null;
  openStart({ el, esc, toast, learn, initial, own: photo, searchPhotos, looks: FIELD_NOTES, lookTags, photoTags,
    card: (r, label, small, o) => card(r, label, small, o),
    rankLooks: l => order ||= rank(taste, l, lookTags),
    rankPhotos: list => rank(taste, list, p => p.tags),
    thumbBitmap: async it => createImageBitmap(await (await fetch(it.thumb)).blob()),
    recent: () => load('slate:topics', []),
    remember: t => store('slate:topics', [t, ...load('slate:topics', []).filter(x => x !== t)].slice(0, 5)),
    recipeFor(L, title, topic, p) {
      const from = normalize({ title, cat: topic });
      if (p) { p.pid ||= tempId++; assets[p.pid] = p.bmp; from.photos = [{ ...photoEntry(p.pid, p.bmp, 0, p.credit), tags: p.tags }]; }
      return lookRecipe(L, from);
    },
    async onOpen(L, p, title, topic) {
      const from = normalize({ title, cat: topic.replace(/^\w/, c => c.toUpperCase()) });
      Object.assign(from, { sizes: [sizeId], master: sizeId, customSize: custom });
      if (p) {
        toast('Opening the full photo…');
        try { const blob = p.blob || await loadPhoto(p), bmp = await createImageBitmap(blob), id = nextId++;
          assets[id] = bmp; putPhoto(id, blob); from.photos = [{ ...photoEntry(id, bmp, 0, p.credit), tags: p.tags }]; }
        catch { toast('That photo would not load, so the look opens without it'); }
      }
      saveDesign(); curId = newDesignId(); past.length = future.length = 0; beforeLook = null;
      R = lookRecipe(L, from); size = sizeId; sel = 'none'; many = []; fixSel(); home.hide(); refresh(true);
      learn('pick', tagsOf(R));
    },
  });
}
$('newBtn').onclick = () => goHome();
document.querySelector('.rail .logo').onclick = () => goHome('designs');

/* ---------- designs: every cover kept in this browser, listed on Home ---------- */
// shortcut: all designs live in one localStorage key with small JPEG thumbs; fine for dozens, move to IndexedDB if quota errors appear
let curId = load('slate:curId', null), savedJson = '';
const designs = () => load('slate:designs', []);
const newDesignId = () => 'd' + Date.now().toString(36);
function thumbOf() {
  const k = 360 / Math.max(cv.width, cv.height), c = document.createElement('canvas');
  c.width = Math.round(cv.width * k); c.height = Math.round(cv.height * k);
  c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .8);
}
function saveDesign() {
  const j = JSON.stringify(R); if (j === savedJson) return; savedJson = j;
  curId ||= newDesignId(); store('slate:curId', curId);
  const l = designs(), old = l.find(d => d.id === curId), s = activeSize();
  const d = { id: curId, title: R.title, size: s.id, custom: R.customSize, t: old && JSON.stringify(old.r) === j ? old.t : Date.now(), thumb: preview ? old?.thumb : thumbOf(), r: R };
  store('slate:designs', [...l.filter(x => x.id !== curId), d]);
  if (home.open) home.list();
}
async function openDesign(id) {
  const d = designs().find(x => x.id === id); if (!d) return;
  saveDesign();
  curId = id; store('slate:curId', id); R = normalize(clone(d.r)); savedJson = JSON.stringify(R);
  past.length = future.length = 0; beforeLook = null; size = d.size; sel = 'none'; many = [];
  home.hide(); refresh(true); restorePhotos();
}
function goHome(v = 'home') { clearTimeout(saveT); store('slate:current', R); saveDesign(); home.show(v); }
const home = makeHome({ el, esc, USES, sizeOf, designs,
  start: ({ text, sizeId, custom, photo }) => newCover(text, { sizeId, custom, photo }),
  open: openDesign,
  duplicate(id) { const l = designs(), d = l.find(x => x.id === id); if (d) store('slate:designs', [...l, { ...clone(d), id: newDesignId(), title: d.title + ' copy', r: { ...clone(d.r), title: d.title + ' copy' }, t: Date.now() }]); },
  rename(id, t) { const l = designs(), d = l.find(x => x.id === id); if (!d) return; d.title = d.r.title = t; store('slate:designs', l); if (id === curId) { R.title = t; savedJson = JSON.stringify(R); store('slate:current', R); } },
  remove(id) { store('slate:designs', designs().filter(x => x.id !== id)); if (id === curId) { curId = null; store('slate:curId', null); savedJson = JSON.stringify(R); } toast('Design deleted'); },
  settings() { home.hide(); setPanel('settings'); },
  board: () => showBoard(),
});

/* ---------- Board: all designs live, plus the things collected for them ---------- */
const designById = id => { const d = designs().find(x => x.id === id); return d && { ...d, r: id === curId ? R : normalize(d.r) }; };
async function photosFor(r) { for (const p of r.photos || []) if (!assets[p.id]) { const b = await getPhoto(p.id); if (b) try { assets[p.id] = await createImageBitmap(b); } catch { /* unreadable */ } } }
// any design at any size, laid out by the linked-size rules
async function drawDesign(c, r, sizeId, w) {
  const s = sizeOf(sizeId, r.customSize); await Promise.all([photosFor(r), loadFonts(fontsOf(r))]);
  c.width = w; c.height = Math.round(w * s.h / s.w);
  withSize(s, k => render(c.getContext('2d'), effective(r, sizeId), assets, { scale: k * w / s.w, thumb: w < 360 }));
}
// change a saved design; the open one goes through history so Undo works
async function updateDesign(id, fn, label = 'Changed on the board') {
  if (id === curId) { commit(label); R = fn(R) || R; fixSel(); refresh(true); clearTimeout(saveT); store('slate:current', R); saveDesign(); return; }
  const l = designs(), d = l.find(x => x.id === id); if (!d) return;
  const n = normalize(d.r); d.r = fn(n) || n; d.title = d.r.title; d.t = Date.now();
  store('slate:designs', l);
  const c = document.createElement('canvas'), s = sizeOf(d.size, d.r.customSize);
  await drawDesign(c, d.r, d.size, s.w >= s.h ? 360 : Math.round(360 * s.w / s.h));
  const l2 = designs(), d2 = l2.find(x => x.id === id); if (d2) { d2.thumb = c.toDataURL('image/jpeg', .8); store('slate:designs', l2); }
}
const LOOK_KEYS = ['theme', 'custom', 'bg', 'art', 'finish', 'texture', 'gl', 'decor', 'layout'];
// ref names the exact part when it matters: 'item:2' for a text box's font, 'photo:<id>' for a photo
function copyPart(src, r, part, ref = '') {
  if (part === 'font' && ref.startsWith('item:')) { const t = src.items[+ref.slice(5)]; if (t) Object.assign(r.text, { on: true, font: t.font, w: t.w, upper: t.upper }); return r; }
  if (part === 'photo') {
    const q = src.photos.find(p => 'photo:' + p.id === ref) || src.photos[0]; if (!q) return r;
    if (r.photos[0]) Object.assign(r.photos[0], { id: q.id, aspect: q.aspect, treat: q.treat, amount: q.amount, bw: q.bw, credit: q.credit, on: true }); else r.photos.push(clone(q));
    return r;
  }
  if (part === 'font' || part === 'style') Object.assign(r.text, { on: true, font: src.text.font, w: src.text.w, kfont: src.text.kfont, upper: src.text.upper, tracking: src.text.tracking });
  if (part === 'colours') { r.theme = src.theme; r.custom = clone(src.custom); }
  if (part === 'icon' || part === 'style') r.symbol = { ...r.symbol, icon: src.symbol.icon, on: src.symbol.on, stroke: src.symbol.stroke, glow: src.symbol.glow };
  if (part === 'look' || part === 'style') { for (const k of LOOK_KEYS) if (src[k] !== undefined) r[k] = clone(src[k]); if (src.look) r.look = clone(src.look); else delete r.look; r.photos.forEach((p, i) => { const q = src.photos[i] || src.photos[0]; if (q) Object.assign(p, { treat: q.treat, amount: q.amount, contrast: q.contrast, bw: q.bw, fade: q.fade }); }); }
  return r;
}
function newDesign({ title = 'Untitled', sizes = [DEFAULT_SIZE], look, recipe, from } = {}) {
  const base = from ? clone(designById(from).r) : normalize({ title });
  base.title = title; base.sizes = sizes; base.master = sizes[0];
  const L = look && LOOKS.find(x => x.id === look || x.name.toLowerCase() === String(look).toLowerCase());
  let r = L ? lookRecipe(L, base) : base;
  if (recipe) { r = normalize(deepMerge(r, clone({ ...recipe, photos: undefined }))); }
  return storeDesign(r);
}
/* ---------- sets: one idea -> a few styles, each made in every format the user picked ---------- */
// each format has its own job: a YouTube thumbnail wins a click at a small size, a slide sits calmly behind a speaker
export function shortTitle(t, n = 5) {
  const w = t.trim().split(/\s+/); if (w.length <= n) return t.trim();
  const head = t.split(/[:—–|]| - /)[0].trim(); if (head.split(/\s+/).length <= n) return head;
  // only articles go: dropping more turns "How I packed for a week of rain" into "How packed week rain"
  const lean = w.filter((x, i) => i === 0 || !/^(the|a|an)$/i.test(x));
  return lean.length <= n ? lean.join(' ').replace(/[,;.:-]+$/, '') : t.trim();
}
const JOBS = {
  'video-yt': (t, r) => ({ title: shortTitle(t, 5), text: { size: Math.min(1, r.text.size * 1.6), width: Math.max(r.text.width, .72) }, finish: { contrast: .22, sat: .12 } }),
  'video-slide': () => ({ finish: { contrast: -.08, sat: -.06 } }),
};
function storeDesign(r) {
  const id = newDesignId() + Math.random().toString(36).slice(2, 4);
  store('slate:designs', [...designs(), { id, title: r.title, size: r.sizes[0], custom: r.customSize, t: Date.now(), thumb: '', r }]);
  updateDesign(id, x => x);   // makes its Home thumbnail
  return id;
}
async function photoFor(p) {
  const blob = p.blob || await loadPhoto(p), bmp = await createImageBitmap(blob), pid = nextId++;
  assets[pid] = bmp; await putPhoto(pid, blob); return photoEntry(pid, bmp, 0, p.credit || blob.credit || '');
}
// photos: [{ blob, credit }] from the user, or found for the topic; skip: look ids the set already has
// preview: each style is drawn in the first format only, on the same photo, so the styles compare fairly and fast;
// picking one (useDesign) then makes its other formats
async function makeSet({ title, topic = title, sizes = ['video-yt', 'social-ig', 'social-story', 'video-slide'], photos = [], count = 3, skip = [], set = 'set' + Date.now().toString(36), preview = false }) {
  // the best-liked look first, then each next one as unlike the ones picked as the top ten allow
  const pool = rank(taste, LOOKS.filter(L => L.r.text?.on !== false), lookTags).filter(L => !skip.includes(L.id)).slice(0, 12), looks = pool.splice(0, 1);
  while (looks.length < count && pool.length) {
    const seen = new Set(looks.flatMap(lookTags)), score = L => lookTags(L).filter(t => seen.has(t)).length;
    looks.push(pool.splice(pool.indexOf(pool.reduce((a, b) => score(b) < score(a) ? b : a)), 1)[0]);
  }
  let pics = photos;
  if (!pics.length) try {
    const w = keywordsOf(topic, 3).split(' ');
    pics = await searchPhotos(w.join(' '));
    if (pics.length < count && w.length > 2) pics.push(...await searchPhotos(w.slice(-2).join(' ')));
    pics = pics.slice(0, count * 2);
  } catch { pics = []; }
  const wide = id => sizeOf(id).w / sizeOf(id).h >= 1.3, master = sizes.find(id => id !== 'video-yt' && wide(id)) || sizes[0], ids = [];
  let first = 0;   // the first photo that loads; in a preview every style uses it
  for (const [i, L] of looks.entries()) {
    // a label that repeats the title is noise, so the label only shows a topic that differs from it
    const from = normalize({ title, cat: topic === title ? '' : topic.replace(/^\w/, c => c.toUpperCase()) });
    Object.assign(from, { sizes, master });
    for (let k = 0; k < pics.length; k++) {   // a photo that will not load is passed over
      const at = preview ? first + k : (i + k) % pics.length; if (at >= pics.length) break;
      try { from.photos = [await photoFor(pics[at])]; if (preview) first = at; break; } catch { /* next one */ }
    }
    const r = lookRecipe(L, from);
    r.nudge = {}; for (const id of sizes) if (id !== master && JOBS[id]) r.nudge[id] = JOBS[id](title, r);
    if (JOBS[master]) deepMerge(r, JOBS[master](title, r));
    r.set = set;
    if (preview && sizes.length > 1) { r.formats = sizes; r.sizes = [sizes[0]]; }
    ids.push(storeDesign(r));
  }
  return { set, ids, looks: looks.map(L => L.id) };
}
async function zipDesign(id) {
  const d = designById(id); if (!d) return;
  const name = (d.r.title || 'cover').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cover', files = [];
  for (const sid of d.r.sizes) {
    const s = sizeOf(sid, d.r.customSize), c = document.createElement('canvas');
    await drawDesign(c, d.r, sid, s.w);
    files.push({ name: `${name}-${sid}-${s.w}x${s.h}.jpg`, data: await bytes(await new Promise(ok => c.toBlob(ok, 'image/jpeg', .92))) });
  }
  const cr = [...new Set(d.r.photos.filter(p => p.on && p.credit).map(p => p.credit))];
  if (cr.length) files.push({ name: 'credits.txt', data: cr.join('\n') });
  save(zip(files), name + '-covers.zip');
}
async function addBoardPhoto(id, blob, credit = '') {
    const bmp = await createImageBitmap(blob), pid = nextId++; assets[pid] = bmp; await putPhoto(pid, blob);
    // the first photo is swapped, keeping where it sits and how it is treated
    await updateDesign(id, r => { if (r.photos[0]) Object.assign(r.photos[0], { id: pid, aspect: bmp.height / bmp.width, credit, on: true }); else r.photos.push(photoEntry(pid, bmp, 0, credit)); return r; }, 'Added a photo from the board');
}
// which part of a design is at a point of one of its sizes (fx, fy are 0 to 1), with its box in the same units
function partAt(id, sizeId, fx, fy) {
  const d = designById(id); if (!d) return null;
  return withSize(sizeOf(sizeId, d.r.customSize), () => {
    const E = effective(d.r, sizeId), x = fx * W, y = fy * H;
    const ids = [...E.items.map((_, i) => 'item:' + i).reverse(), 'text', 'symbol', ...E.photos.map(p => 'photo:' + p.id).reverse()];
    for (const pid of ids) {
      const o = pid.startsWith('item:') ? E.items[+pid.slice(5)] : pid.startsWith('photo:') ? E.photos.find(p => 'photo:' + p.id === pid) : null, b = boxOf(pid, E);
      if (b && hitTurned(b, o?.rotate || 0, x, y)) return { id: pid, type: o?.type || (pid.startsWith('photo:') ? 'photo' : pid), box: { x: b.x / W, y: b.y / H, w: b.w / W, h: b.h / H }, rotate: o?.rotate || 0 };
    }
    return { id: 'background', type: 'background', box: { x: 0, y: 0, w: 1, h: 1 }, rotate: 0 };
  });
}
function partBox(id, sizeId, pid) {
  const d = designById(id); if (!d) return null;
  return withSize(sizeOf(sizeId, d.r.customSize), () => { const b = boxOf(pid, effective(d.r, sizeId)); return b && { x: b.x / W, y: b.y / H, w: b.w / W, h: b.h / H }; });
}
const textOf = (r, pid) => pid.startsWith('item:') ? r.items[+pid.slice(5)]?.text || '' : r.text.source === 'title' || !r.text.custom ? r.title : r.text.custom;
const bd = makeBoard({ partAt, partBox, textOf, NEW,
  setText: (id, pid, t) => updateDesign(id, r => { if (pid.startsWith('item:')) { const it = r.items[+pid.slice(5)]; if (it) it.text = t; } else if (r.text.source === 'title' || !r.text.custom) { r.title = t; r.text.on = true; } else r.text.custom = t; }, 'Changed the text'),
  blank: () => newDesign({ title: 'Untitled', sizes: ['blog-header'], recipe: { art: { on: false }, symbol: { on: false }, text: { on: true, font: 'Inter', w: 700, size: .5 }, bg: { type: 'solid' }, finish: { grain: 0 } } }), el, esc, toast, USES, sizeOf, PAIRS, THEMES, ICONS, looks: LOOKS, loadFont, moodFrom, searchPhotos,
  designs: () => designs().map(d => d.id === curId ? { ...d, r: R } : { ...d, r: normalize(d.r) }),
  design: designById,
  draw: drawDesign,
  update: updateDesign,
  copyPart,
  lookName: id => [...LOOKS, ...FIELD_NOTES].find(L => L.id === id)?.name || '',
  makeSet, zipDesign, tagsOf, loadPhoto,
  applyLook: (r, id) => lookRecipe(LOOKS.find(L => L.id === id), r),
  styleOf: r => { const t = themeOf(r), icon = r.symbol.on && r.symbol.icon !== 'none' ? r.symbol.icon : ''; return { font: r.text.font, colours: [t.bg, t.bg2, t.line, t.acc], icon, iconPath: ICONS[icon] || '', look: lookOf(r)?.name || '' }; },
  variations(id, sizeId) {
    const d = designById(id), tried = d.r.look?.id;
    return rankedLooks().filter(L => L.id !== tried).slice(0, 4).map(L => newDesign({ title: d.title, sizes: d.r.sizes, look: L.id, from: id }));
  },
  addPhoto: (id, blob, credit) => addBoardPhoto(id, blob, credit),
  learn: (action, r) => learn(action, tagsOf(r)),
  getBlob: k => k ? getPhoto(k) : null,
  putBlob: (k, b) => putPhoto(k, b),
  loadThumb: async p => (await fetch(p.thumb)).blob(),
  open(id, sizeId) { bd.hide(); if (id !== curId) openDesign(id); else home.hide(); if (sizeId) { size = sizeId; refresh(true); } },
  home: () => { bd.hide(); goHome(); },
});
function showBoard() { clearTimeout(saveT); store('slate:current', R); saveDesign(); home.hide(); bd.show(); }
// the board for AI tools: read it, collect onto it, and make or change designs on it
const onBoard = () => { if (!bd.open) showBoard(); return bd.data; };
const dataUrl = b => new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); });
Object.assign(window.slate, {
  boardRead: () => onBoard().read(),
  boardNote: (text, color) => onBoard().addNote(text, color),
  boardAddImage: (url, title) => onBoard().addImageUrl(url, title),
  boardFind: (q, n) => onBoard().find(q, n),
  boardRemove: id => onBoard().remove(id),
  boardFocus: id => onBoard().focus(id),
  // an image collected on the board, small enough to look at
  async boardImage(id) {
    const b = await onBoard().image(id); if (!b) return null;
    const bmp = await createImageBitmap(b), k = Math.min(1, 800 / Math.max(bmp.width, bmp.height)), c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); return dataUrl(await c.convertToBlob({ type: 'image/jpeg', quality: .85 }));
  },
  designGet: id => clone(designById(id)?.r ?? null),
  // one idea -> count styles, each in every size; rows land on the board under the set's other rows
  async makeSet(o = {}) { const B = onBoard(); return (await B.make(o)).map(it => it.design); },
  designZip: id => zipDesign(id),
  async designNew(o = {}) { const id = newDesign(o); const B = onBoard(); B.place(id, o.near); if (o.photo) { const b = await B.image(o.photo); if (b) await addBoardPhoto(id, b); } B.redraw(id); return id; },
  async designChange(id, patch, label = 'AI changed the design') { await updateDesign(id, r => { const ph = r.photos; deepMerge(r, clone({ ...patch, photos: undefined })); r.photos = ph; if (patch.photos) patch.photos.forEach((q, i) => r.photos[i] && Object.assign(r.photos[i], q)); }, label); onBoard().redraw(id); return true; },
  async designPhoto(id, boardImage) { const b = await onBoard().image(boardImage); if (!b) throw new Error('No such image on the board'); await addBoardPhoto(id, b); onBoard().redraw(id); return true; },
  async designImage(id, sizeId, w = 900) { const d = designById(id); if (!d) throw new Error('No such design'); const c = document.createElement('canvas'); await drawDesign(c, d.r, sizeId || d.r.sizes[0], w); return c.toDataURL('image/jpeg', .85); },
  looks: () => LOOKS.map(L => ({ id: L.id, name: L.name, tags: L.tags })),
});

const shared = start();
if (!shared) home.show();
refresh(true);
await restorePhotos();   // before the first save, so the Home thumbnail has its photos
import('./bridge.js').catch(() => {});
