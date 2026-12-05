// Board: every design in every size, live, on one dotted board, next to the things you collect for it
// (photos, pins, notes). Click a cover to work on it here; drag its font, colours, icon or look onto another.
// The board is also what AI tools read and write (window.slate.board), so a person and Claude share one surface.
// The app passes in what it owns (recipes, rendering, photos), so this file only runs the board.

const K = .2;          // world px per cover px: every size keeps its real proportions
const CELL = 24, MINZ = .08, MAXZ = 4;
const KEY = 'slate:board';
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function makeBoard(api) {
  const { el, esc } = api;
  let S = load(), z = S.view?.z || .5, px = S.view?.px ?? 120, py = S.view?.py ?? 140, tz = null, ax = 0, ay = 0, raf = 0, izT = 0;
  let sel = null, tool = 'select', drag = null, space = false;

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || { items: [] }; } catch { return { items: [] }; } }
  let saveT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { S.view = { z, px, py }; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { api.toast('The board is too full to save'); } }, 300); };

  const box = el(`<div class="bd" hidden>
    <div class="bd-board"><div class="bd-world"></div></div><div class="bd-ui"></div>
    <div class="bd-top"><div class="bd-chip"><img src="icon.svg" width="30" height="30" alt=""><span class="crumb">Slate /</span><b>Board</b></div><div class="sp"></div>
      <button class="bd-btn" data-home>Home</button><button class="bd-btn pri" data-new>New cover</button></div>
    <div class="bd-nav"><div class="bd-mini" aria-label="Overview"></div><div class="bd-zoom"><button data-z="-" aria-label="Zoom out">−</button><button class="pct" data-z="fit" title="See everything (Shift+1)">100%</button><button data-z="+" aria-label="Zoom in">+</button></div></div>
    <div class="bd-strip" hidden></div>
    <div class="bd-tools" role="toolbar" aria-label="Tools">
      ${tl('select', 'Select  V', '<path d="M5 3.5 19 10l-6.2 1.8L10 18.5z"/>')}${tl('hand', 'Hand  H', '<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v6.5M14 10.5V5.5a1.5 1.5 0 0 1 3 0V13M8 12V9.5a1.5 1.5 0 0 0-3 0V14a7 7 0 0 0 7 7h1a6 6 0 0 0 6-6v-4.5a1.5 1.5 0 0 0-3 0"/>')}<span class="sep"></span>
      ${tl('text', 'Text  T', '<path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/>')}${tl('note', 'Note  N', '<path d="M4.5 4.5h15v10l-5 5h-10z"/><path d="M14.5 19.5v-5h5"/>')}${tl('stamp', 'Stamp  E', '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>')}${tl('photo', 'Add image', '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m20.5 16-5-5-8.5 8"/>')}
      <span class="sep"></span><form class="bd-find"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><input placeholder="Find photos to add" aria-label="Find photos to add to the board"></form>
    </div>
    <div class="bd-help"><button aria-label="Close">×</button><b>Your board</b>
      <div><span class="k">Scroll</span>Zoom</div><div><span class="k">Drag</span>Move around, or move a design by its title</div>
      <div><span class="k">Click</span>A cover to work on it here</div><div><span class="k">Drag a chip</span>Font, colours, icon or look onto another cover</div>
      <div><span class="k">Drop</span>Images or pins from anywhere, or paste them</div></div>
    <div class="bd-pop" hidden></div><input type="file" accept="image/*" multiple hidden></div>`);
  function tl(t, tip, path) { return `<button class="bd-tl${t === 'select' ? ' on' : ''}" data-t="${t}" data-tip="${tip}" aria-label="${tip.split('  ')[0]}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg></button>`; }
  document.body.append(box);
  const $ = s => box.querySelector(s), $$ = s => [...box.querySelectorAll(s)];
  const board = $('.bd-board'), world = $('.bd-world'), ui = $('.bd-ui'), pop = $('.bd-pop');
  if (localStorage.getItem('slate:boardHelp') === '0') $('.bd-help').remove();
  else $('.bd-help button').onclick = () => { $('.bd-help').remove(); localStorage.setItem('slate:boardHelp', '0'); };

  /* ---------- view: one paint per frame, smooth zoom toward the cursor ---------- */
  function apply() { if (!raf) raf = requestAnimationFrame(paint); }
  function paint() {
    raf = 0;
    if (tz != null) {
      const wx = (ax - px) / z, wy = (ay - py) / z;
      z = Math.abs(tz - z) < tz * .003 ? tz : z + (tz - z) * .32; px = ax - wx * z; py = ay - wy * z;
      if (z === tz) tz = null; else raf = requestAnimationFrame(paint);
    }
    world.style.transform = `translate3d(${px}px,${py}px,0) scale(${z})`;
    let c = CELL * z; while (c < 14) c *= 2;   // the grid spaces out instead of turning to mush
    board.style.backgroundSize = `${c * 5}px ${c * 5}px, ${c}px ${c}px`;
    board.style.backgroundPosition = `${px}px ${py}px, ${px}px ${py}px`;
    $('.pct').textContent = Math.round(z * 100) + '%';
    overlay(); miniView(); save();
    clearTimeout(izT); izT = setTimeout(() => { world.style.setProperty('--iz', (1 / z).toFixed(3)); overlay(); }, 140);
  }
  const toWorld = (x, y) => [(x - px) / z, (y - py) / z];
  const zoomAt = (nz, cx = innerWidth / 2, cy = innerHeight / 2) => { tz = clamp(nz, MINZ, MAXZ); ax = cx; ay = cy; apply(); };
  const zNow = () => tz ?? z;
  function fly([x0, y0, x1, y1], pad = 120, max = 1.2, ms = 600) {
    const W = innerWidth - pad * 2, H = innerHeight - pad * 2 - 60;
    const fz = clamp(Math.min(max, W / Math.max(1, x1 - x0), H / Math.max(1, y1 - y0)), MINZ, MAXZ), tx = innerWidth / 2 - (x0 + x1) / 2 * fz, ty = (innerHeight - 40) / 2 - (y0 + y1) / 2 * fz;
    tz = null; const [sz, sx, sy] = [z, px, py], t0 = performance.now();
    const step = t => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); z = sz + (fz - sz) * e; px = sx + (tx - sx) * e; py = sy + (ty - sy) * e; cancelAnimationFrame(raf); paint(); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function bounds(nodes = [...world.children]) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const n of nodes) { const x = parseFloat(n.style.left), y = parseFloat(n.style.top); x0 = Math.min(x0, x); y0 = Math.min(y0, y - 70); x1 = Math.max(x1, x + n.offsetWidth); y1 = Math.max(y1, y + n.offsetHeight); }
    return x0 > x1 ? [0, 0, 800, 500] : [x0, y0, x1, y1];
  }
  const fitAll = () => fly(bounds());
  $$('[data-z]').forEach(b => b.onclick = () => b.dataset.z === 'fit' ? fitAll() : zoomAt(zNow() * (b.dataset.z === '+' ? 1.4 : 1 / 1.4)));
  board.addEventListener('wheel', e => {
    e.preventDefault();
    const mouse = e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY));
    if (mouse && e.shiftKey) { px -= e.deltaY; apply(); return; }
    if (mouse || e.ctrlKey || e.metaKey) { const d = e.deltaY * (e.deltaMode === 1 ? 40 : 1); zoomAt(zNow() * (mouse ? Math.pow(1.0022, -d) : Math.exp(-d * .012)), e.clientX, e.clientY); }
    else { px -= e.deltaX; py -= e.deltaY; apply(); }
  }, { passive: false });

  /* ---------- items ---------- */
  const item = id => S.items.find(i => i.id === id);
  const nodeOf = id => world.querySelector(`[data-id="${id}"]`);
  // a design lays out its sizes: wide ones stacked on the left, the rest in a row beside them
  function layout(sizes, custom) {
    const out = [], wide = [], rest = [];
    for (const id of sizes) { const s = api.sizeOf(id, custom); (s.w / s.h >= 1.3 ? wide : rest).push(s); }
    // gaps leave room for the size labels, which keep their screen size when zoomed out
    let y = 0, colW = 0; for (const s of wide) { out.push([s, 0, y]); y += s.h * K + 80; colW = Math.max(colW, s.w * K); }
    let x = wide.length ? colW + 56 : 0, h = 0;
    for (const s of rest) { out.push([s, x, 0]); x += s.w * K + 40; h = Math.max(h, s.h * K); }
    return { out, w: Math.max(colW, x - 40), h: Math.max(y - 80, h) };
  }
  function drawDesign(it) {
    const d = api.design(it.design); let n = nodeOf(it.id);
    if (!d) { n?.remove(); S.items = S.items.filter(x => x !== it); save(); return; }
    if (!n) { n = el(`<div class="bd-grp" data-id="${it.id}"><div class="gt"><b></b><span></span></div></div>`); world.append(n); }
    n.style.left = it.x + 'px'; n.style.top = it.y + 'px';
    n.querySelector('.gt b').textContent = d.title || 'Untitled';
    n.querySelector('.gt span').textContent = d.r.look?.id ? api.lookName(d.r.look.id) : '';
    const L = layout(d.r.sizes, d.r.customSize), keep = new Set();
    n.style.width = L.w + 'px'; n.style.height = L.h + 'px';
    for (const [s, x, y] of L.out) {
      keep.add(s.id);
      let f = n.querySelector(`.fr[data-s="${s.id}"]`);
      if (!f) { f = el(`<div class="fr" data-s="${s.id}"><div class="lb"><span>${esc(s.name)}</span><i>${s.w} × ${s.h}</i></div><div class="pic"><canvas></canvas></div></div>`); n.append(f); }
      Object.assign(f.style, { left: x + 'px', top: y + 'px', width: s.w * K + 'px', height: s.h * K + 'px' });
      queue(it.design, s.id, f.querySelector('canvas'));
    }
    n.querySelectorAll('.fr').forEach(f => keep.has(f.dataset.s) || f.remove());
    if (sel && sel.closest('.bd-grp') === n && !sel.isConnected) select(null);
  }
  // covers draw one at a time, so the board stays smooth while it fills in
  const jobs = new Map(); let busy = false;
  function queue(design, size, canvas) { jobs.set(design + '|' + size, { design, size, canvas }); if (!busy) run(); }
  async function run() {
    busy = true;
    while (jobs.size) {
      const [k, j] = jobs.entries().next().value; jobs.delete(k);
      const d = api.design(j.design); if (!d || !j.canvas.isConnected) continue;
      const s = api.sizeOf(j.size, d.r.customSize);
      try { await api.draw(j.canvas, d.r, j.size, Math.min(900, Math.round(s.w * K * 2))); } catch (e) { console.warn('board draw', e); }
      await new Promise(r => setTimeout(r));
    }
    busy = false;
  }
  function drawImage(it) {
    let n = nodeOf(it.id);
    if (!n) {
      n = el(`<div class="bd-img" data-id="${it.id}"><img alt="" draggable="false"><div class="sw"></div><span class="cap"></span></div>`); world.append(n);
      const img = n.querySelector('img');
      api.getBlob(it.blob).then(b => { img.src = b ? URL.createObjectURL(b) : it.url || ''; });
    }
    Object.assign(n.style, { left: it.x + 'px', top: it.y + 'px', width: it.w + 'px', '--r': (it.r || 0) + 'deg' });
    n.querySelector('.cap').textContent = it.title || '';
    n.querySelector('.sw').innerHTML = it.colours ? ['bg', 'bg2', 'line', 'acc'].map(k => `<i style="background:${it.colours[k]}"></i>`).join('') : '';
    n.querySelector('.sw').title = it.colours ? 'Drag these colours onto a cover' : '';
  }
  function drawNote(it) {
    let n = nodeOf(it.id);
    if (!n) {
      n = el(`<div class="${it.kind === 'text' ? 'bd-txt' : 'bd-note'}" data-id="${it.id}" contenteditable="true" spellcheck="false"></div>`); world.append(n);
      n.textContent = it.text || '';
      n.oninput = () => { it.text = n.textContent; save(); };
    }
    n.className = (it.kind === 'text' ? 'bd-txt' : 'bd-note ' + (it.color || '')).trim();
    Object.assign(n.style, { left: it.x + 'px', top: it.y + 'px', '--r': (it.r || 0) + 'deg' });
  }
  const drawItem = it => it.kind === 'design' ? drawDesign(it) : it.kind === 'image' ? drawImage(it) : drawNote(it);
  function add(it) { it.id ||= uid('i'); S.items.push(it); drawItem(it); save(); miniBuild(); return it; }
  function removeItem(id) { S.items = S.items.filter(i => i.id !== id); nodeOf(id)?.remove(); save(); miniBuild(); }
  // a free spot to the right of everything, or near a given item
  function spot(w = 600, near) {
    const [x0, y0, x1] = bounds();
    if (near) { const n = nodeOf(near); if (n) return [parseFloat(n.style.left) + n.offsetWidth + 160, parseFloat(n.style.top)]; }
    return world.children.length ? [x1 + 200, y0 + 70] : [0, 0];
  }
  // every saved design gets a place on the board the first time the board opens
  function sync() {
    const have = new Set(S.items.filter(i => i.kind === 'design').map(i => i.design));
    let x = 0, y = 0, rowH = 0;
    for (const d of api.designs().sort((a, b) => b.t - a.t)) {
      if (have.has(d.id)) continue;
      const L = layout(d.r.sizes, d.r.customSize);
      if (S.items.length && !world.children.length) [x, y] = [0, 0];
      if (have.size || S.items.some(i => i.kind === 'design')) { const [sx, sy] = spot(L.w); add({ kind: 'design', design: d.id, x: sx, y: sy }); continue; }
      if (x > 1800) { x = 0; y += rowH + 200; rowH = 0; }
      add({ kind: 'design', design: d.id, x, y }); x += L.w + 200; rowH = Math.max(rowH, L.h);
    }
  }

  /* ---------- selection: the bar above a cover, and the style chips under it ---------- */
  let ring = null, bar = null, chips = null, dims = null, editBox = null;
  const designOf = f => item(f?.closest('.bd-grp')?.dataset.id);
  function select(f, zoomTo = false) {
    $$('.fr.sel').forEach(x => x.classList.remove('sel')); closePop(); stopEdit();
    ring?.remove(); bar?.remove(); chips?.remove(); dims?.remove(); ring = bar = chips = dims = null; sel = f;
    if (!f) return;
    f.classList.add('sel');
    const it = designOf(f), d = api.design(it.design), s = api.sizeOf(f.dataset.s, d.r.customSize), st = api.styleOf(d.r);
    ring = el('<div class="bd-ring"><i></i><i></i><i></i><i></i></div>');
    dims = el(`<div class="bd-dims">${s.w} × ${s.h}</div>`);
    bar = el(`<div class="bd-bar">
      <button data-a="text"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/></svg>Text</button>
      <button data-a="font"><span class="aa" style="font-family:'${esc(st.font)}'">Aa</span>${esc(st.font)}</button>
      <button data-a="colours"><span class="dots">${st.colours.map(c => `<i style="background:${c}"></i>`).join('')}</span>Colours</button>
      <button data-a="icon">${st.icon ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${st.iconPath}"/></svg>` : ''}Icon</button>
      <button data-a="look">${esc(st.look || 'Look')}</button>
      <button data-a="mood">Mood</button><span class="sep"></span>
      <button data-a="sizes">Sizes</button><button data-a="more">More like this</button><button data-a="open" class="pri">Open</button></div>`);
    bar.onpointerdown = e => e.stopPropagation();
    bar.onclick = e => { const b = e.target.closest('button'); if (b) act(b.dataset.a, b, it, f); };
    // style chips: drag one onto another cover to give it that font, those colours, that icon or that look
    chips = el(`<div class="bd-chips"><small>Drag onto a cover</small>
      <span class="chipd" data-part="font"><span class="aa" style="font-family:'${esc(st.font)}'">Aa</span>${esc(st.font)}</span>
      <span class="chipd" data-part="colours"><span class="dots">${st.colours.map(c => `<i style="background:${c}"></i>`).join('')}</span>Colours</span>
      ${st.icon ? `<span class="chipd" data-part="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="${st.iconPath}"/></svg>${esc(st.icon)}</span>` : ''}
      ${st.look ? `<span class="chipd" data-part="look">${esc(st.look)}</span>` : ''}
      <span class="chipd" data-part="style">Whole style</span></div>`);
    chips.onpointerdown = e => { const c = e.target.closest('.chipd'); if (!c) return; e.stopPropagation(); e.preventDefault(); startCarry(e, { part: c.dataset.part, from: it.design, label: c.innerHTML }); };
    ui.append(ring, dims, bar, chips);
    overlay();
    if (zoomTo) focusOn(f);
  }
  function overlay() {
    if (sel && !sel.isConnected) return select(null);
    if (!sel || !ring) return;
    const r = sel.getBoundingClientRect(), off = r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight;
    [ring, dims, bar, chips].forEach(n => n.style.visibility = off ? 'hidden' : '');
    Object.assign(ring.style, { left: r.left - 3 + 'px', top: r.top - 3 + 'px', width: r.width + 6 + 'px', height: r.height + 6 + 'px' });
    const hb = bar.offsetWidth / 2 + 12, cx = clamp(r.left + r.width / 2, hb, innerWidth - hb);
    Object.assign(bar.style, { left: cx + 'px', top: Math.max(r.top - 48, 120) + 'px' });
    const hc = chips.offsetWidth / 2 + 12;
    Object.assign(chips.style, { left: clamp(r.left + r.width / 2, hc, innerWidth - hc) + 'px', top: Math.min(r.bottom + 14, innerHeight - 150) + 'px' });
    Object.assign(dims.style, { left: r.right - 4 + 'px', top: r.bottom + 6 + 'px' });
    if (editBox) Object.assign(editBox.style, { left: clamp(r.left + r.width / 2, 260, innerWidth - 260) + 'px', top: Math.max(r.top - 48, 120) + 'px' });
    if (!pop.hidden && pop.anchor?.isConnected) placePop(pop.anchor);
  }
  function focusOn(f) {
    const r = f.getBoundingClientRect(), [x0, y0] = toWorld(r.left, r.top), [x1, y1] = toWorld(r.right, r.bottom);
    fly([x0, y0 - 40, x1, y1 + 60], 180, 2.2);
  }

  /* ---------- editing a design from the board ---------- */
  // every change goes through the app, which saves it and redraws all sizes here
  const change = (it, label, fn) => { api.update(it.design, fn, label); drawDesign(it); select(sel, false); };
  function stopEdit() { editBox?.remove(); editBox = null; }
  function editText(it) {
    closePop(); stopEdit();
    const d = api.design(it.design);
    editBox = el(`<div class="bd-edit"><input value="${esc(d.r.text.custom && d.r.text.source !== 'title' ? d.r.text.custom : d.title)}" aria-label="Cover text" spellcheck="true"><button>Done</button></div>`);
    editBox.onpointerdown = e => e.stopPropagation();
    const i = editBox.querySelector('input'); let t = 0;
    i.oninput = () => { clearTimeout(t); t = setTimeout(() => { api.update(it.design, r => { r.title = i.value; r.text.on = true; r.text.source = 'title'; }, 'Changed the text'); drawDesign(it); }, 120); };
    i.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); stopEdit(); } };
    editBox.querySelector('button').onclick = stopEdit;
    ui.append(editBox); overlay(); i.focus(); i.select();
  }
  function closePop() { pop.hidden = true; pop.anchor = null; $$('.bd-bar button.on').forEach(b => b.classList.remove('on')); }
  function placePop(b) { const r = b.getBoundingClientRect(); pop.style.left = clamp(r.left, 12, innerWidth - pop.offsetWidth - 12) + 'px'; pop.style.top = (r.top > innerHeight / 2 ? r.top - pop.offsetHeight - 10 : r.bottom + 10) + 'px'; }
  function openPop(b, html, cls = '') {
    const was = pop.anchor === b; closePop(); if (was) return null;
    pop.className = 'bd-pop ' + cls; pop.innerHTML = html; pop.hidden = false; pop.anchor = b; b.classList.add('on'); placePop(b); return pop;
  }
  pop.onpointerdown = e => e.stopPropagation();
  function act(a, b, it, f) {
    const d = api.design(it.design);
    if (a === 'open') return api.open(it.design, f.dataset.s);
    if (a === 'text') return editText(it);
    if (a === 'more') return more(it, f);
    if (a === 'font') {
      const p = openPop(b, Object.entries(api.PAIRS).map(([g, list]) => `<h4>${g}</h4>` + list.map(([fam, w, k]) => `<button class="mi" data-f="${esc(fam)}" data-w="${w}" data-k="${esc(k)}"><span class="aa" style="font-family:'${esc(fam)}';font-weight:${w}">${esc(d.title.slice(0, 22) || 'Aa')}</span><small>${esc(fam)}</small></button>`).join('')).join(''), 'tall');
      if (p) { p.querySelectorAll('[data-f]').forEach(m => api.loadFont(m.dataset.f, +m.dataset.w).then(() => m.querySelector('.aa').style.fontFamily = `'${m.dataset.f}'`)); p.onclick = e => { const m = e.target.closest('[data-f]'); if (m) change(it, 'Changed the font', r => Object.assign(r.text, { on: true, font: m.dataset.f, w: +m.dataset.w, kfont: m.dataset.k })); }; }
    }
    if (a === 'colours') {
      const imgs = S.items.filter(i => i.kind === 'image' && i.colours);
      const p = openPop(b, (imgs.length ? '<h4>From your board</h4>' + imgs.map(i => `<button class="mi" data-img="${i.id}"><span class="dots">${['bg', 'bg2', 'line', 'acc'].map(k => `<i style="background:${i.colours[k]}"></i>`).join('')}</span><small>${esc(i.title || 'Image')}</small></button>`).join('') : '') + '<h4>Themes</h4>' + Object.entries(api.THEMES).slice(0, 40).map(([k, t]) => `<button class="mi" data-th="${k}"><span class="dots">${[t.bg, t.bg2, t.line, t.acc].map(c => `<i style="background:${c}"></i>`).join('')}</span><small>${esc(t.name)}</small></button>`).join(''), 'tall');
      if (p) p.onclick = e => { const m = e.target.closest('.mi'); if (!m) return; if (m.dataset.th) change(it, 'Changed colours', r => { r.theme = m.dataset.th; r.custom = null; }); else applyPart(item(m.dataset.img), it); };
    }
    if (a === 'icon') {
      const p = openPop(b, '<div class="icons">' + Object.entries(api.ICONS).map(([k, path]) => `<button data-i="${k}" title="${k}">${path ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>` : 'None'}</button>`).join('') + '</div>', 'wide');
      if (p) p.onclick = e => { const m = e.target.closest('[data-i]'); if (m) change(it, 'Changed the icon', r => { r.symbol.icon = m.dataset.i; r.symbol.on = m.dataset.i !== 'none'; }); };
    }
    if (a === 'look') {
      const p = openPop(b, api.looks.map(L => `<button class="mi" data-l="${L.id}">${esc(L.name)}</button>`).join(''), 'tall');
      if (p) p.onclick = e => { const m = e.target.closest('[data-l]'); if (m) change(it, 'Used a look', r => api.applyLook(r, m.dataset.l)); };
    }
    if (a === 'sizes') {
      const p = openPop(b, api.USES.map(u => `<h4>${esc(u.name)}</h4>` + u.sizes.map(([k, n, w, h]) => { const id = u.id + '-' + k; return `<button class="mi ${d.r.sizes.includes(id) ? 'on' : ''}" data-s="${id}">${esc(n)}<small>${w} × ${h}</small></button>`; }).join('')).join(''), 'tall');
      if (p) p.onclick = e => { const m = e.target.closest('[data-s]'); if (!m) return; const id = m.dataset.s; change(it, 'Changed sizes', r => { r.sizes = r.sizes.includes(id) ? (r.sizes.length > 1 ? r.sizes.filter(x => x !== id) : r.sizes) : [...r.sizes, id]; }); m.classList.toggle('on', api.design(it.design).r.sizes.includes(id)); };
    }
    if (a === 'mood') moodPad(b, it);
  }
  // mood pad: up is louder (contrast), right is richer (colour). One drag, every size follows
  function moodPad(b, it) {
    const f0 = api.design(it.design).r.finish, m = [clamp(.5 + (f0.sat || 0) / 2, 0, 1), clamp(.5 + (f0.contrast || 0) / 2, 0, 1)];
    const p = openPop(b, `<div class="hd"><b>Mood</b><span class="mv"></span></div><div class="pad"><span class="ax" style="left:8px;bottom:6px">Quiet</span><span class="ax" style="left:8px;top:6px">Loud</span><span class="ax" style="right:8px;bottom:6px">Rich</span><i class="dot"></i></div>
      <div class="pre"><button data-m=".3,.3">Calm</button><button data-m=".8,.85">Bold</button><button data-m=".3,.8">Moody</button><button data-m=".5,.5">Even</button></div>`, 'mood');
    if (!p) return;
    const pad = p.querySelector('.pad'), dot = p.querySelector('.dot'); let t = 0;
    const set = ([x, y]) => {
      dot.style.left = x * 100 + '%'; dot.style.top = (1 - y) * 100 + '%';
      p.querySelector('.mv').textContent = (y > .6 ? 'Loud' : y < .4 ? 'Quiet' : 'Even') + ', ' + (x > .6 ? 'rich' : x < .4 ? 'plain' : 'balanced');
      clearTimeout(t); t = setTimeout(() => { api.update(it.design, r => Object.assign(r.finish, { contrast: +((y - .5) * 2 * .6).toFixed(2), sat: +((x - .5) * 2 * .7).toFixed(2), bright: +((y - .5) * .1).toFixed(2) }), 'Changed the mood'); drawDesign(it); }, 60);
    };
    set(m);
    const at = e => { const r = pad.getBoundingClientRect(); return [clamp((e.clientX - r.left) / r.width, 0, 1), clamp(1 - (e.clientY - r.top) / r.height, 0, 1)]; };
    pad.onpointerdown = e => { pad.setPointerCapture(e.pointerId); set(at(e)); pad.onpointermove = ev => set(at(ev)); };
    pad.onpointerup = () => pad.onpointermove = null;
    p.querySelectorAll('.pre button').forEach(x => x.onclick = () => set(x.dataset.m.split(',').map(Number)));
  }
  // More like this: new designs in other looks, beside this one
  function more(it, f) {
    closePop();
    const ids = api.variations(it.design, f.dataset.s, 4);
    const n = nodeOf(it.id); let x = parseFloat(n.style.left) + n.offsetWidth + 160, y = parseFloat(n.style.top);
    const made = ids.map((id, i) => add({ kind: 'design', design: id, x: x + (i % 2) * 320, y: y + Math.floor(i / 2) * 240 }));
    made.forEach((m, i) => { const g = nodeOf(m.id); g.classList.add('in'); g.style.animationDelay = i * 90 + 'ms'; });
    setTimeout(() => fly(bounds(made.map(m => nodeOf(m.id))), 160, 1.1), 150);
    api.toast('Four more in looks you have not tried on this one');
  }

  /* ---------- carrying a style chip or an image onto a cover ---------- */
  let carry = null;
  function startCarry(e, what) {
    const g = el(`<div class="bd-ghost">${what.label}</div>`); document.body.append(g);
    carry = { ...what, ghost: g };
    let over = null;   // the cover under the pointer, kept from the last move
    const move = ev => { g.style.left = ev.clientX + 'px'; g.style.top = ev.clientY + 'px'; over = frameAt(ev.clientX, ev.clientY); $$('.fr.drop').forEach(x => x !== over && x.classList.remove('drop')); over?.classList.add('drop'); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); g.remove(); $$('.fr.drop').forEach(x => x.classList.remove('drop')); if (over) applyPart(carry, designOf(over)); carry = null; };
    move(e); addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
  const frameAt = (x, y) => document.elementsFromPoint(x, y).find(n => n.classList?.contains('fr') && world.contains(n));
  // what: a style chip { part, from } or a board image item
  async function applyPart(what, it) {
    if (!it || !what) return;
    if (what.kind === 'image') {
      const b = await api.getBlob(what.blob);
      if (what.part === 'colours' || !b) { if (!what.colours) return api.toast('That image has no colours to use'); change(it, 'Used colours from an image', r => { r.custom = { ...what.colours }; }); return; }
      await api.addPhoto(it.design, b, what.title || ''); drawDesign(it); select(sel); return api.toast('Photo added to the cover');
    }
    if (what.from === it.design) return;
    const src = api.design(what.from)?.r; if (!src) return;
    const name = { font: 'font', colours: 'colours', icon: 'icon', look: 'look', style: 'style' }[what.part];
    change(it, 'Took the ' + name + ' from ' + api.design(what.from).title, r => api.copyPart(src, r, what.part));
    api.toast('Took the ' + name);
  }

  /* ---------- pointer: pan, select, move, place ---------- */
  function setTool(t) {
    tool = t; $$('.bd-tl').forEach(b => b.classList.toggle('on', b.dataset.t === t));
    board.classList.toggle('hand', t === 'hand'); board.classList.toggle('place', t === 'text' || t === 'note' || t === 'stamp');
    const s = $('.bd-strip');
    if (t === 'note') { s.innerHTML = '<small>Note</small>' + [['', '#f7e58c'], ['pink', '#f9b4c8'], ['blue', '#b9d8ff'], ['mint', '#b8f0cf']].map(([k, c]) => `<button data-c="${k}" class="${k === noteC ? 'on' : ''}"><span class="cl" style="background:${c}"></span></button>`).join(''); s.hidden = false; s.onclick = e => { const b = e.target.closest('button'); if (b) { noteC = b.dataset.c; setTool('note'); } }; }
    else if (t === 'stamp') { s.innerHTML = '<small>Stamp a cover</small>' + [['love', '♥'], ['no', '✕']].map(([k, c]) => `<button data-k="${k}" class="${k === stampK ? 'on' : ''}">${c}</button>`).join(''); s.hidden = false; s.onclick = e => { const b = e.target.closest('button'); if (b) { stampK = b.dataset.k; setTool('stamp'); } }; }
    else s.hidden = true;
  }
  let noteC = '', stampK = 'love';
  $$('.bd-tl').forEach(b => b.onclick = () => b.dataset.t === 'photo' ? $('input[type=file]').click() : setTool(b.dataset.t));
  $('input[type=file]').onchange = e => { addFiles([...e.target.files]); e.target.value = ''; };

  board.addEventListener('pointerdown', e => {
    if (e.button === 1 || space || tool === 'hand') return startPan(e);
    const f = e.target.closest('.fr'), gt = e.target.closest('.gt'), im = e.target.closest('.bd-img'), nt = e.target.closest('.bd-note, .bd-txt');
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    if (tool === 'stamp') { if (f) stamp(f, stampK, wx, wy); return; }
    if (tool === 'text' || tool === 'note') {
      if (nt) return;
      const it = add({ kind: tool, text: '', color: noteC, x: wx - (tool === 'note' ? 110 : 0), y: wy - 30, r: tool === 'note' ? +(Math.random() * 6 - 3).toFixed(1) : 0 });
      setTool('select'); setTimeout(() => nodeOf(it.id)?.focus()); e.preventDefault(); return;
    }
    if (nt && document.activeElement === nt) return;   // typing inside a note
    if (im && e.target.closest('.sw')) { e.preventDefault(); const it = item(im.dataset.id); return startCarry(e, { ...it, part: 'colours', label: im.querySelector('.sw').outerHTML + 'Colours' }); }
    const target = gt ? gt.parentElement : f ? f.closest('.bd-grp') : im || nt;
    if (target) {
      if (f) { if (sel !== f) select(f); } else if (!nt) select(null);
      drag = { el: target, x: e.clientX, y: e.clientY, l: parseFloat(target.style.left), t: parseFloat(target.style.top), moved: false, f, im };
      board.setPointerCapture(e.pointerId); return;
    }
    select(null); document.activeElement?.blur?.(); startPan(e);
  });
  function startPan(e) { drag = { pan: true, x: e.clientX, y: e.clientY, px, py }; board.classList.add('grabbing'); board.setPointerCapture(e.pointerId); }
  board.addEventListener('pointermove', e => {
    if (!drag) return;
    if (drag.pan) { px = drag.px + e.clientX - drag.x; py = drag.py + e.clientY - drag.y; apply(); return; }
    const dx = (e.clientX - drag.x) / z, dy = (e.clientY - drag.y) / z;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4 / z) return;
    drag.moved = true; drag.el.classList.add('moving');
    const snap = v => e.altKey ? v : Math.round(v / 12) * 12;
    drag.el.style.left = snap(drag.l + dx) + 'px'; drag.el.style.top = snap(drag.t + dy) + 'px';
    if (drag.im) { drag.el.style.pointerEvents = 'none'; const t = frameAt(e.clientX, e.clientY); drag.el.style.pointerEvents = ''; $$('.fr.drop').forEach(x => x !== t && x.classList.remove('drop')); t?.classList.add('drop'); drag.over = t; }
    overlay();
  });
  board.addEventListener('pointerup', () => {
    if (!drag) return; board.classList.remove('grabbing');
    const d = drag; drag = null;
    if (d.pan) return;
    d.el.classList.remove('moving');
    const it = item(d.el.dataset.id);
    if (d.moved && it) { it.x = parseFloat(d.el.style.left); it.y = parseFloat(d.el.style.top); save(); miniBuild(); }
    if (d.im && d.over) { d.over.classList.remove('drop'); applyPart(it, designOf(d.over)); it.x = d.l; it.y = d.t; drawItem(it); save(); }
    else if (!d.moved && d.f) focusOn(d.f);   // a plain click on a cover takes you to it
  });
  board.addEventListener('dblclick', e => { const f = e.target.closest('.fr'); if (f) editText(designOf(f)); });
  function stamp(f, k, wx, wy) {
    const it = designOf(f), d = api.design(it.design), g = nodeOf(it.id);
    const s = el(`<div class="bd-stamp ${k}" style="left:${wx - parseFloat(g.style.left) - parseFloat(f.style.left)}px;top:${wy - parseFloat(g.style.top) - parseFloat(f.style.top)}px">${k === 'love' ? '♥' : '✕'}</div>`);
    f.append(s); setTimeout(() => s.remove(), 1600);
    api.learn(k === 'love' ? 'heart' : 'skip', d.r);
    api.toast(k === 'love' ? 'Noted. More like this one' : 'Noted. Less like this one');
  }

  /* ---------- the mood board: drop or paste images and pins ---------- */
  async function addFiles(files, at) {
    let [x, y] = at || spot(200);
    for (const f of files.filter(f => f.type.startsWith('image/'))) { await addImage(f, f.name.replace(/\.\w+$/, ''), '', [x, y]); x += 260; }
  }
  async function addImage(blob, title = '', url = '', [x, y] = spot(200)) {
    let colours = null, w = 220;
    try { const bmp = await createImageBitmap(blob); colours = api.moodFrom(bmp).colours; w = clamp(Math.round(220 * Math.sqrt(bmp.width / bmp.height)), 160, 320); } catch { /* not an image we can read */ }
    const key = uid('b'); await api.putBlob(key, blob);
    return add({ kind: 'image', blob: key, title, url, colours, x, y, w, r: +(Math.random() * 6 - 3).toFixed(1) });
  }
  // a link from another tab: fetch the image if the site allows it, else keep the link
  async function addUrl(url, title = '', at) {
    try { const r = await fetch(url, { mode: 'cors' }); if (!r.ok) throw 0; const b = await r.blob(); if (!b.type.startsWith('image/')) throw 0; return addImage(b, title || url.split('/').pop().slice(0, 40), url, at); }
    catch { return add({ kind: 'image', url, title: title || 'Linked image', colours: null, x: (at || spot())[0], y: (at || spot())[1], w: 220, r: 0 }); }
  }
  board.addEventListener('dragover', e => { e.preventDefault(); board.classList.add('dropping'); });
  board.addEventListener('dragleave', () => board.classList.remove('dropping'));
  board.addEventListener('drop', async e => {
    e.preventDefault(); board.classList.remove('dropping');
    const at = toWorld(e.clientX, e.clientY), files = [...e.dataTransfer.files];
    if (files.length) return addFiles(files, at);
    const html = e.dataTransfer.getData('text/html'), src = html && html.match(/<img[^>]+src="([^"]+)"/)?.[1];
    const url = src || e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain');
    if (/^https?:/.test(url)) addUrl(url.replace(/&amp;/g, '&'), html?.match(/alt="([^"]*)"/)?.[1] || '', at);
  });
  addEventListener('paste', e => {
    if (box.hidden || e.target.closest?.('input, [contenteditable="true"]')) return;
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) { e.preventDefault(); return addFiles(files, toWorld(innerWidth / 2, innerHeight / 2)); }
    const t = e.clipboardData?.getData('text/plain')?.trim();
    if (/^https?:\S+$/.test(t)) { e.preventDefault(); addUrl(t, '', toWorld(innerWidth / 2, innerHeight / 2)); }
    else if (t) { e.preventDefault(); const [x, y] = toWorld(innerWidth / 2 - 110, innerHeight / 2 - 80); add({ kind: 'note', text: t.slice(0, 400), x, y, r: -1.5 }); }
  });
  // find photos (Commons, open licence) and lay the first few out as a row on the board
  $('.bd-find').onsubmit = async e => { e.preventDefault(); const i = $('.bd-find input'), q = i.value.trim(); if (!q) return; i.value = ''; await find(q); };
  async function find(q, n = 6) {
    api.toast(`Finding photos for “${q}”`);
    let list = []; try { list = (await api.searchPhotos(q)).slice(0, n); } catch { return api.toast('Photo search failed'); }
    const [x0, y0] = spot(); const made = [];
    const note = add({ kind: 'text', text: q, x: x0, y: y0 - 10 }); made.push(note);
    for (const [i, p] of list.entries()) {
      try { const b = await api.loadThumb(p); made.push(await addImage(b, p.title.slice(0, 40), p.url, [x0 + i * 250, y0 + 60])); } catch { /* skip that one */ }
    }
    fly(bounds(made.map(m => nodeOf(m.id)).filter(Boolean)), 140, 1);
    return made;
  }

  /* ---------- keys ---------- */
  addEventListener('keydown', e => {
    if (box.hidden) return;
    if (e.target.closest?.('input, [contenteditable="true"]')) { if (e.key === 'Escape') e.target.blur(); return; }
    const k = e.key.toLowerCase();
    if (k === ' ') { space = true; board.classList.add('hand'); e.preventDefault(); return; }
    if (e.shiftKey && e.code === 'Digit1') return fitAll();
    if (e.shiftKey && e.code === 'Digit2' && sel) return focusOn(sel);
    if (k === '=' || k === '+') return zoomAt(zNow() * 1.4);
    if (k === '-') return zoomAt(zNow() / 1.4);
    if (k === 'escape') { if (!pop.hidden) closePop(); else { select(null); setTool('select'); } return; }
    if ((k === 'delete' || k === 'backspace') && document.activeElement === document.body) {
      const n = world.querySelector('.picked'); if (n) { removeItem(n.dataset.id); return; }
      if (sel) { const it = designOf(sel); select(null); removeItem(it.id); api.toast('Taken off the board. The design is still in Your designs'); }
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'enter' && sel) return editText(designOf(sel));
    if (k === 'v') setTool('select'); if (k === 'h') setTool('hand'); if (k === 't') setTool('text'); if (k === 'n') setTool('note'); if (k === 'e') setTool('stamp');
  });
  addEventListener('keyup', e => { if (e.key === ' ') { space = false; board.classList.toggle('hand', tool === 'hand'); } });
  // picked images and notes can be deleted with Delete
  world.addEventListener('pointerdown', e => { $$('.picked').forEach(n => n.classList.remove('picked')); e.target.closest('.bd-img, .bd-note, .bd-txt')?.classList.add('picked'); });

  /* ---------- minimap ---------- */
  let MM = null;
  function miniBuild() {
    const m = $('.bd-mini'), all = [...world.children]; if (!all.length) { m.innerHTML = ''; MM = null; return; }
    const [x0, y0, x1, y1] = bounds(all), s = Math.min(164 / (x1 - x0), 96 / (y1 - y0)), ox = (184 - (x1 - x0) * s) / 2, oy = (116 - (y1 - y0) * s) / 2;
    MM = { x0, y0, s, ox, oy };
    m.innerHTML = all.map(n => `<i class="${n.classList.contains('bd-grp') ? '' : 'm'}" style="left:${ox + (parseFloat(n.style.left) - x0) * s}px;top:${oy + (parseFloat(n.style.top) - y0) * s}px;width:${Math.max(2, n.offsetWidth * s)}px;height:${Math.max(2, n.offsetHeight * s)}px"></i>`).join('') + '<b></b>';
    miniView();
  }
  function miniView() {
    if (!MM) return; const { x0, y0, s, ox, oy } = MM, b = $('.bd-mini b'); if (!b) return;
    const [vx0, vy0] = toWorld(0, 0), [vx1, vy1] = toWorld(innerWidth, innerHeight), L = Math.max(0, ox + (vx0 - x0) * s), T = Math.max(0, oy + (vy0 - y0) * s);
    Object.assign(b.style, { left: L + 'px', top: T + 'px', width: Math.max(0, Math.min(184, ox + (vx1 - x0) * s) - L) + 'px', height: Math.max(0, Math.min(116, oy + (vy1 - y0) * s) - T) + 'px' });
  }
  $('.bd-mini').onpointerdown = e => {
    const m = e.currentTarget, go = ev => { if (!MM) return; const r = m.getBoundingClientRect(), wx = MM.x0 + (ev.clientX - r.left - MM.ox) / MM.s, wy = MM.y0 + (ev.clientY - r.top - MM.oy) / MM.s; tz = null; px = innerWidth / 2 - wx * z; py = innerHeight / 2 - wy * z; apply(); };
    m.setPointerCapture(e.pointerId); go(e); m.onpointermove = go; m.onpointerup = () => m.onpointermove = null;
  };

  $('[data-home]').onclick = () => api.home();
  $('[data-new]').onclick = () => api.home();
  document.addEventListener('pointerdown', e => { if (!box.hidden && !e.target.closest('.bd-pop, .bd-bar')) closePop(); });
  addEventListener('resize', () => !box.hidden && apply());

  /* ---------- the board as data: what AI tools and the app read and write ---------- */
  const designSummary = it => { const d = api.design(it.design); if (!d) return null; const st = api.styleOf(d.r); return { id: it.id, kind: 'design', design: it.design, title: d.title, sizes: d.r.sizes, font: st.font, colours: st.colours, icon: st.icon, look: st.look, x: it.x, y: it.y }; };
  const data = {
    read: () => S.items.map(it => it.kind === 'design' ? designSummary(it) : { id: it.id, kind: it.kind, title: it.title, text: it.text, url: it.url, colours: it.colours, x: it.x, y: it.y }).filter(Boolean),
    addNote: (text, color = '') => { const [x, y] = spot(); return add({ kind: 'note', text, color, x, y, r: -1.5 }).id; },
    addImageUrl: async (url, title = '') => (await addUrl(url, title)).id,
    find: async (q, n) => (await find(q, n)).map(m => m.id),
    place: (design, near) => { const on = S.items.find(i => i.kind === 'design' && i.design === design); if (on) return on.id; const [x, y] = spot(600, near); const it = add({ kind: 'design', design, x, y }); setTimeout(() => data.focus(it.id), 50); return it.id; },
    redraw: design => S.items.filter(i => i.kind === 'design' && i.design === design).forEach(drawDesign),
    remove: removeItem,
    image: async id => { const it = item(id); const b = it?.blob && await api.getBlob(it.blob); return b || null; },
    focus: id => { const n = nodeOf(id); if (n) fly(bounds([n]), 160, 1.4); },
  };

  return {
    show() {
      box.hidden = false; document.body.classList.add('at-board');
      sync(); S.items.forEach(drawItem); miniBuild();
      world.style.setProperty('--iz', (1 / z).toFixed(3)); apply();
      if (!S.view) setTimeout(fitAll, 60);
    },
    hide() { box.hidden = true; document.body.classList.remove('at-board'); select(null); },
    get open() { return !box.hidden; },
    redraw: data.redraw,
    data,
  };
}
