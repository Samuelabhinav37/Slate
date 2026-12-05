// Board: every design in every size, live, on one dotted board, next to the things you collect for it
// (photos, pins, notes). Click a cover to work on it here; drag its font, colours, icon or look onto another.
// The board is also what AI tools read and write (window.slate.board), so a person and Claude share one surface.
// The app passes in what it owns (recipes, rendering, photos), so this file only runs the board.

const K = .2;          // world px per cover px: every size keeps its real proportions
const CELL = 24, MINZ = .08, MAXZ = 4;
const KEY = 'slate:board';
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const FORMATS = [['video-yt', 'YouTube'], ['social-ig', 'Instagram'], ['social-story', 'Story'], ['video-slide', 'Slide']];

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
      <button class="bd-btn" data-home>Home</button><button class="bd-btn" data-blank>Blank cover</button><button class="bd-btn" data-new>New cover</button><button class="bd-btn pri" data-make>Make covers</button></div>
    <div class="bd-nav"><div class="bd-mini" aria-label="Overview"></div><div class="bd-zoom"><button data-z="-" aria-label="Zoom out">−</button><button class="pct" data-z="fit" title="See everything (Shift+1)">100%</button><button data-z="+" aria-label="Zoom in">+</button></div></div>
    <div class="bd-strip" hidden></div>
    <div class="bd-tools" role="toolbar" aria-label="Tools">
      ${tl('select', 'Select  V', '<path d="M5 3.5 19 10l-6.2 1.8L10 18.5z"/>')}${tl('hand', 'Hand  H', '<path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4a1.5 1.5 0 0 1 3 0v6.5M14 10.5V5.5a1.5 1.5 0 0 1 3 0V13M8 12V9.5a1.5 1.5 0 0 0-3 0V14a7 7 0 0 0 7 7h1a6 6 0 0 0 6-6v-4.5a1.5 1.5 0 0 0-3 0"/>')}<span class="sep"></span>
      ${tl('text', 'Text  T', '<path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/>')}${tl('note', 'Note  N', '<path d="M4.5 4.5h15v10l-5 5h-10z"/><path d="M14.5 19.5v-5h5"/>')}${tl('stamp', 'Stamp  E', '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>')}${tl('photo', 'Add image', '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m20.5 16-5-5-8.5 8"/>')}
      <span class="sep"></span><form class="bd-find"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg><input placeholder="Find photos to add" aria-label="Find photos to add to the board"></form>
    </div>
    <div class="bd-help"><button aria-label="Close">×</button><b>Your board</b>
      <div><span class="k">Make</span>Say what your video or post is about. You get 3 styles to pick from</div>
      <div><span class="k">Use this</span>Makes every format of the style you pick</div><div><span class="k">Kai</span>Ask for changes, like warmer or a bigger title</div>
      <div><span class="k">Download</span>Every format of a style in one ZIP</div><div><span class="k">Click</span>Words on a cover to change them</div></div>
    <form class="bd-make" hidden><h3>Make covers</h3>
      <textarea rows="2" placeholder="What is your video or post about?" aria-label="What it is about"></textarea>
      <div class="mk-f" role="group" aria-label="Formats">${FORMATS.map(([id, n]) => `<button type="button" data-s="${id}">${n}</button>`).join('')}</div>
      <label class="mk-drop"><input type="file" accept="image/*,video/*" multiple hidden><span class="mk-add">Add your photo or video</span><span class="mk-got"></span></label>
      <div class="mk-row"><button type="button" class="bd-btn" data-x>Close</button><button class="bd-btn pri">Make 3 styles</button></div></form>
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
    // labels keep their screen size only up to 2.4x, so they never outgrow the covers; size names hide when far out
    clearTimeout(izT); izT = setTimeout(() => { world.style.setProperty('--iz', Math.min(1 / z, 2.4).toFixed(3)); world.classList.toggle('far', z < .4); overlay(); }, 140);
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
  function layout(sizes, custom, row) {
    const out = [], wide = [], rest = [];
    if (row) {
      const ss = sizes.map(id => api.sizeOf(id, custom)), h = Math.max(...ss.map(s => s.h * K)); let x = 0;
      for (const s of ss) { out.push([s, x, h - s.h * K]); x += s.w * K + 40; }
      return { out, w: x - 40, h };
    }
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
    const L = layout(d.r.sizes, d.r.customSize, !!d.r.set), keep = new Set();
    rowActions(n, it, d);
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
      const L = layout(d.r.sizes, d.r.customSize, !!d.r.set);
      if (S.items.length && !world.children.length) [x, y] = [0, 0];
      if (have.size || S.items.some(i => i.kind === 'design')) { const [sx, sy] = spot(L.w); add({ kind: 'design', design: d.id, x: sx, y: sy }); continue; }
      if (x > 1800) { x = 0; y += rowH + 200; rowH = 0; }
      add({ kind: 'design', design: d.id, x, y }); x += L.w + 200; rowH = Math.max(rowH, L.h);
    }
  }

  /* ---------- selection: a ring and one bar of plain buttons; the part under the pointer lights up ---------- */
  let ring = null, bar = null, hint = null, dims = null, editBox = null, editing = null;
  const designOf = f => item(f?.closest('.bd-grp')?.dataset.id);
  const NAMES = { text: 'Title', background: 'Background', photo: 'Photo', symbol: 'Icon', rect: 'Shape', ellipse: 'Shape', line: 'Line' };
  const partName = p => p.id.startsWith('item:') && p.type === 'text' ? 'Text' : NAMES[p.type] || 'Shape';
  const partOf = (f, x, y) => { const r = f.getBoundingClientRect(); return api.partAt(designOf(f).design, f.dataset.s, (x - r.left) / r.width, (y - r.top) / r.height); };
  const partRect = (f, p) => { const r = f.getBoundingClientRect(); return { left: r.left + p.box.x * r.width, top: r.top + p.box.y * r.height, width: p.box.w * r.width, height: p.box.h * r.height }; };
  const hover = el('<div class="bd-part"><span></span></div>'); ui.append(hover); hover.hidden = true;
  function showPart(n, f, p, label) { const b = partRect(f, p); Object.assign(n.style, { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' }); n.firstChild.textContent = label; n.hidden = false; }

  function select(f, zoomTo = false) {
    $$('.fr.sel').forEach(x => x.classList.remove('sel')); closePop(); stopEdit();
    ring?.remove(); bar?.remove(); hint?.remove(); dims?.remove(); ring = bar = hint = dims = null; sel = f;
    if (!f) return;
    f.classList.add('sel');
    const it = designOf(f), d = api.design(it.design), s = api.sizeOf(f.dataset.s, d.r.customSize), st = api.styleOf(d.r);
    ring = el('<div class="bd-ring"><i></i><i></i><i></i><i></i></div>');
    dims = el(`<div class="bd-dims">${esc(s.name)} ${s.w} × ${s.h}</div>`);
    bar = el(`<div class="bd-bar">
      <button data-a="add"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 6V4.5h14V6M12 4.5v15M9 19.5h6"/></svg>Add text</button><span class="sep"></span>
      <button data-a="font"><span class="aa" style="font-family:'${esc(st.font)}'">Aa</span>Font</button>
      <button data-a="colours"><span class="dots">${st.colours.map(c => `<i style="background:${c}"></i>`).join('')}</span>Colours</button>
      <button data-a="photo"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m20.5 16-5-5-8.5 8"/></svg>Photo</button>
      <button data-a="icon">${st.icon ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${st.iconPath}"/></svg>` : ''}Icon</button>
      <button data-a="look">Look</button><span class="sep"></span>
      <button data-a="more">More</button><button data-a="open" class="pri">Open</button></div>`);
    bar.onpointerdown = e => e.stopPropagation();
    bar.onclick = e => { const b = e.target.closest('button'); if (b) act(b.dataset.a, b, it, f); };
    hint = el('<div class="bd-hint">Click the words to change them, or drag the title, photo, icon or background onto another cover</div>');
    ui.append(ring, dims, bar, hint);
    overlay();
    if (zoomTo) focusOn(f);
  }
  function overlay() {
    hover.hidden = true;
    if (sel && !sel.isConnected) return select(null);
    if (!sel || !ring) return;
    const r = sel.getBoundingClientRect(), off = r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight;
    [ring, dims, bar, hint].forEach(n => n.style.visibility = off ? 'hidden' : '');
    Object.assign(ring.style, { left: r.left - 3 + 'px', top: r.top - 3 + 'px', width: r.width + 6 + 'px', height: r.height + 6 + 'px' });
    const hb = bar.offsetWidth / 2 + 12, cx = clamp(r.left + r.width / 2, hb, innerWidth - hb);
    Object.assign(bar.style, { left: cx + 'px', top: Math.max(r.top - 14, 120) + 'px' });
    const hh = hint.offsetWidth / 2 + 12;
    Object.assign(hint.style, { left: clamp(r.left + r.width / 2, hh, innerWidth - hh) + 'px', top: Math.min(r.bottom + 34, innerHeight - 120) + 'px' });
    Object.assign(dims.style, { left: r.left + 'px', top: r.bottom + 8 + 'px' });
    hint.hidden = !!editBox;
    if (editBox && editing) {
      const b = partRect(editing.f, editing.p);
      showPart(editing.ring, editing.f, editing.p, partName(editing.p));
      Object.assign(editBox.style, { left: clamp(b.left, 12, innerWidth - editBox.offsetWidth - 12) + 'px', top: Math.min(b.top + b.height + 10, innerHeight - editBox.offsetHeight - 100) + 'px' });
    }
    if (!pop.hidden && pop.anchor?.isConnected) placePop(pop.anchor);
  }
  function focusOn(f) {
    const r = f.getBoundingClientRect(), [x0, y0] = toWorld(r.left, r.top), [x1, y1] = toWorld(r.right, r.bottom);
    fly([x0, y0 - 40, x1, y1 + 90], 180, 2.2);
  }

  /* ---------- editing a design from the board ---------- */
  // every change goes through the app, which saves it and redraws all sizes here
  const change = (it, label, fn) => { api.update(it.design, fn, label); drawDesign(it); select(sel, false); };
  function stopEdit() { editBox?.remove(); editing?.ring.remove(); editBox = null; editing = null; }
  // edit the words of one part (the title or a text box) in a field right under it; the cover updates as you type
  function editText(f, p) {
    closePop(); stopEdit();
    const it = designOf(f), d = api.design(it.design);
    editBox = el(`<div class="bd-edit"><textarea rows="2" aria-label="${partName(p)}" spellcheck="true">${esc(api.textOf(d.r, p.id))}</textarea><button>Done</button></div>`);
    editing = { f, p, ring: el('<div class="bd-part on"><span></span></div>') };
    editBox.onpointerdown = e => e.stopPropagation();
    const i = editBox.querySelector('textarea'); let t = 0;
    i.oninput = () => { clearTimeout(t); t = setTimeout(async () => {
      await api.setText(it.design, p.id, i.value); drawDesign(it);
      const nb = api.partBox(it.design, f.dataset.s, p.id); if (nb && editing) { editing.p = { ...editing.p, box: nb }; overlay(); }
    }, 120); };
    i.onkeydown = e => { if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') { e.preventDefault(); stopEdit(); overlay(); } };
    editBox.querySelector('button').onclick = () => { stopEdit(); overlay(); };
    ui.append(editing.ring, editBox); overlay(); i.focus(); i.select();
  }
  function closePop() { pop.hidden = true; pop.anchor = null; $$('.bd-bar button.on').forEach(b => b.classList.remove('on')); }
  function placePop(b) { const r = b.getBoundingClientRect(); pop.style.left = clamp(r.left, 12, innerWidth - pop.offsetWidth - 12) + 'px'; pop.style.top = (r.top > innerHeight / 2 ? r.top - pop.offsetHeight - 10 : r.bottom + 10) + 'px'; }
  function openPop(b, html, cls = '') {
    const was = pop.anchor === b; closePop(); if (was) return null;
    pop.className = 'bd-pop ' + cls; pop.innerHTML = html; pop.hidden = false; pop.anchor = b; b.classList.add('on'); placePop(b); return pop;
  }
  pop.onpointerdown = e => e.stopPropagation();
  const photoIn = el('<input type="file" accept="image/*" hidden>'); box.append(photoIn);
  function act(a, b, it, f) {
    const d = api.design(it.design);
    if (a === 'open') return api.open(it.design, f.dataset.s);
    if (a === 'add') {
      change(it, 'Added text', r => { r.items.push({ ...api.NEW.heading(), text: 'New text', color: 'ink' }); });
      const n = api.design(it.design).r.items.length - 1, nb = api.partBox(it.design, f.dataset.s, 'item:' + n);
      if (nb) editText(sel, { id: 'item:' + n, type: 'text', box: nb });
      return;
    }
    if (a === 'more') {
      const p = openPop(b, '<button class="mi" data-m="mood">Mood</button><button class="mi" data-m="sizes">Sizes</button><button class="mi" data-m="like">More like this</button><button class="mi" data-m="off">Take off the board</button>');
      if (p) p.onclick = e => { const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return; closePop();
        if (m === 'like') more(it, f); else if (m === 'off') { select(null); removeItem(it.id); api.toast('Taken off the board, still in Your designs'); } else act(m, b, it, f); };
      return;
    }
    if (a === 'photo') {
      const imgs = S.items.filter(i => i.kind === 'image' && nodeOf(i.id));
      const p = openPop(b, (imgs.length ? '<h4>From your board</h4><div class="thumbs">' + imgs.map(i => `<button data-img="${i.id}" title="${esc(i.title || '')}"><img src="${nodeOf(i.id).querySelector('img').src}" alt=""></button>`).join('') + '</div>' : '') + '<button class="mi" data-up>Upload a photo</button>', 'wide');
      if (p) p.onclick = e => { const m = e.target.closest('button'); if (!m) return; closePop();
        if (m.dataset.up !== undefined) { photoIn.onchange = async () => { const fl = photoIn.files[0]; photoIn.value = ''; if (fl) { await api.addPhoto(it.design, fl, ''); drawDesign(it); select(sel); } }; photoIn.click(); }
        else applyPart({ ...item(m.dataset.img), part: 'photo' }, it); };
      return;
    }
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

  /* ---------- carrying a part of one cover (or a board image) onto another cover ---------- */
  let carry = null;
  function startCarry(e, what) {
    hover.hidden = true;
    const g = el(`<div class="bd-ghost">${what.label}</div>`); document.body.append(g);
    carry = { ...what, ghost: g };
    let over = null;   // the cover under the pointer, kept from the last move
    const move = ev => { g.style.left = ev.clientX + 'px'; g.style.top = ev.clientY + 'px'; over = frameAt(ev.clientX, ev.clientY); $$('.fr.drop').forEach(x => x !== over && x.classList.remove('drop')); over?.classList.add('drop'); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); g.remove(); $$('.fr.drop').forEach(x => x.classList.remove('drop')); if (over) applyPart(carry, designOf(over)); carry = null; };
    move(e); addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
  const frameAt = (x, y) => document.elementsFromPoint(x, y).find(n => n.classList?.contains('fr') && world.contains(n));
  // a dragged part: the title or a text box carries its font, a photo itself, the icon itself, the background its colours and look
  function carryOf(f, p) {
    const it = designOf(f), r = api.design(it.design).r, st = api.styleOf(r);
    if (p.type === 'text') { const font = p.id.startsWith('item:') ? r.items[+p.id.slice(5)].font : st.font; return { part: 'font', ref: p.id, from: it.design, label: `<span class="aa" style="font-family:'${esc(font)}'">Aa</span>${esc(font)}` }; }
    if (p.type === 'photo') return { part: 'photo', ref: p.id, from: it.design, label: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="m20.5 16-5-5-8.5 8"/></svg>Photo' };
    if (p.type === 'symbol') return { part: 'icon', from: it.design, label: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="${st.iconPath}"/></svg>${esc(st.icon)} icon` };
    return { part: 'look', from: it.design, label: `<span class="dots">${st.colours.map(c => `<i style="background:${c}"></i>`).join('')}</span>Colours and look` };
  }
  // what: a part of a cover { part, ref, from } or a board image item
  async function applyPart(what, it) {
    if (!it || !what) return;
    if (what.kind === 'image') {
      const b = await api.getBlob(what.blob);
      if (what.part === 'colours' || !b) { if (!what.colours) return api.toast('That image has no colours to use'); change(it, 'Used colours from an image', r => { r.custom = { ...what.colours }; }); return api.toast('Took the colours'); }
      await api.addPhoto(it.design, b, what.title || ''); drawDesign(it); select(sel); return api.toast('Photo added');
    }
    if (what.from === it.design) return;
    const src = api.design(what.from)?.r; if (!src) return;
    const name = { font: 'font', colours: 'colours', icon: 'icon', look: 'colours and look', style: 'style', photo: 'photo' }[what.part];
    change(it, 'Took the ' + name + ' from ' + api.design(what.from).title, r => api.copyPart(src, r, what.part, what.ref || ''));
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
    // on a cover: a click selects it (and edits words), a drag carries the part under the pointer
    if (f && !gt) { drag = { cover: true, f, part: partOf(f, e.clientX, e.clientY), x: e.clientX, y: e.clientY }; board.setPointerCapture(e.pointerId); return; }
    const target = gt ? gt.parentElement : im || nt;
    if (target) {
      if (!nt) select(null);
      drag = { el: target, x: e.clientX, y: e.clientY, l: parseFloat(target.style.left), t: parseFloat(target.style.top), moved: false, im };
      board.setPointerCapture(e.pointerId); return;
    }
    select(null); document.activeElement?.blur?.(); startPan(e);
  });
  function startPan(e) { drag = { pan: true, x: e.clientX, y: e.clientY, px, py }; board.classList.add('grabbing'); board.setPointerCapture(e.pointerId); }
  let hovT = 0;
  board.addEventListener('pointermove', e => {
    if (!drag) {   // light up the part under the pointer, at most once a frame
      if (hovT || carry || editBox) return;
      hovT = requestAnimationFrame(() => { hovT = 0; const f = frameAt(e.clientX, e.clientY); if (!f) { hover.hidden = true; return; } const p = partOf(f, e.clientX, e.clientY); if (p) showPart(hover, f, p, partName(p)); });
      return;
    }
    if (drag.pan) { px = drag.px + e.clientX - drag.x; py = drag.py + e.clientY - drag.y; apply(); return; }
    if (drag.cover) {
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 5) return;
      const c = carryOf(drag.f, drag.part); drag = null; startCarry(e, c); return;
    }
    const dx = (e.clientX - drag.x) / z, dy = (e.clientY - drag.y) / z;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4 / z) return;
    drag.moved = true; drag.el.classList.add('moving');
    const snap = v => e.altKey ? v : Math.round(v / 12) * 12;
    drag.el.style.left = snap(drag.l + dx) + 'px'; drag.el.style.top = snap(drag.t + dy) + 'px';
    if (drag.im) { drag.el.style.pointerEvents = 'none'; const t = frameAt(e.clientX, e.clientY); drag.el.style.pointerEvents = ''; $$('.fr.drop').forEach(x => x !== t && x.classList.remove('drop')); t?.classList.add('drop'); drag.over = t; }
    overlay();
  });
  board.addEventListener('pointerleave', () => hover.hidden = true);
  board.addEventListener('pointerup', () => {
    if (!drag) return; board.classList.remove('grabbing');
    const d = drag; drag = null;
    if (d.pan) return;
    if (d.cover) {
      if (sel !== d.f) select(d.f, true);
      if (d.part?.type === 'text') editText(d.f, d.part);
      return;
    }
    d.el.classList.remove('moving');
    const it = item(d.el.dataset.id);
    if (d.moved && it) { it.x = parseFloat(d.el.style.left); it.y = parseFloat(d.el.style.top); save(); miniBuild(); }
    if (d.im && d.over) { d.over.classList.remove('drop'); applyPart(it, designOf(d.over)); it.x = d.l; it.y = d.t; drawItem(it); save(); }
  });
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

  /* ---------- sets: one idea, a row per style, a column per format ---------- */
  S.sets ||= {};
  const setRows = set => S.items.filter(i => i.kind === 'design' && api.design(i.design)?.r.set === set).sort((a, b) => a.y - b.y);
  function rowActions(n, it, d) {
    let a = n.querySelector('.ga');
    n.classList.toggle('set', !!d.r.set);
    if (!d.r.set) { a?.remove(); return; }
    const draft = !!d.r.formats;
    if (a && a.dataset.draft !== String(draft)) { a.remove(); a = null; }
    if (!a) {
      a = el(draft ? `<div class="ga" data-draft="true"><button data-a="use" class="pri">Use this</button><button data-a="more">3 more</button></div>`
        : `<div class="ga" data-draft="false"><button data-a="keep" aria-label="Keep this style">♥</button><button data-a="zip">Download</button><button data-a="more">3 more</button></div>`); n.append(a);
      a.onpointerdown = e => e.stopPropagation();
      a.onclick = e => { const b = e.target.closest('button'); if (b) rowDo(b.dataset.a, it); };
    }
    n.classList.toggle('draft', draft);
    a.querySelector('[data-a="keep"]')?.classList.toggle('on', !!d.r.kept);
    n.classList.toggle('kept', !!d.r.kept);
  }
  async function rowDo(a, it) {
    const d = api.design(it.design); if (!d) return;
    if (a === 'keep') { const on = !d.r.kept; api.update(it.design, r => { r.kept = on; }, on ? 'Kept this style' : 'Unkept'); if (on) api.learn('heart', d.r); drawDesign(it); return; }
    if (a === 'zip') { api.toast('Making the ZIP'); return api.zipDesign(it.design); }
    if (a === 'more') return makeMore(d.r.set);
    if (a === 'use') return useDraft(it);
  }
  // the picked style gets every format, on a row of its own under the set
  async function useDraft(it) {
    const d = api.design(it.design); if (!d?.r.formats) return;
    const others = setRows(d.r.set).filter(i => i !== it), bottom = Math.max(...others.map(i => i.y + nodeOf(i.id).offsetHeight), it.y + nodeOf(it.id).offsetHeight);
    const left = Math.min(...setRows(d.r.set).map(i => i.x));
    await api.update(it.design, r => { r.sizes = r.formats; delete r.formats; r.kept = true; }, 'Used this style');
    api.learn('heart', d.r);
    Object.assign(it, { x: left, y: bottom + 220 }); drawDesign(it); save();
    fly(bounds([nodeOf(it.id)]), 140, 1);
  }
  // photos the person gave stay with the set, so "3 more" uses them too
  let making = null;
  // one make at a time, so a double click on 3 more never makes two sets
  function make(o) { return making || (making = makeNow(o).finally(() => { making = null; })); }
  async function makeNow({ title, sizes, blobs = [], count = 3, set, skip = [], preview = false }) {
    const photos = (await Promise.all(blobs.map(k => api.getBlob(k)))).filter(Boolean).map(blob => ({ blob }));
    const res = await api.makeSet({ title, sizes, photos, count, skip, set, preview });
    S.sets[res.set] ||= { title, sizes, blobs, preview, looks: [] };
    S.sets[res.set].looks.push(...res.looks); S.last = res.set;
    const rows = setRows(res.set), bottom = rows.length ? Math.max(...rows.map(i => i.y + nodeOf(i.id).offsetHeight)) : 0;
    let [x, y] = rows.length ? [Math.min(...rows.map(i => i.x)), bottom + 220] : spot();
    const made = [];
    for (const id of res.ids) {   // previews sit side by side to compare; full styles get a row each
      const it = add({ kind: 'design', design: id, x, y }); made.push(it);
      if (preview) x += nodeOf(it.id).offsetWidth + 160; else y += nodeOf(it.id).offsetHeight + 220;
    }
    mk.hidden = true; fly(bounds(made.map(m => nodeOf(m.id))), 140, 1);
    return made;
  }
  const makeMore = set => { const st = S.sets[set]; if (!st) return api.toast('Make a set first'); api.toast('Making 3 more styles'); return make({ ...st, set, skip: st.looks }); };

  // the Make panel: a line about it, the formats, an optional photo or video
  const mk = $('.bd-make'), mkIn = mk.querySelector('input[type=file]');
  let mkSizes = JSON.parse(localStorage.getItem('slate:makeSizes') || 'null') || FORMATS.map(f => f[0]), mkBlobs = [];
  const mkPaint = () => { mk.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('on', mkSizes.includes(b.dataset.s))); mk.querySelector('.mk-got').textContent = mkBlobs.length ? (mkBlobs.length === 1 ? '1 picture' : mkBlobs.length + ' pictures') : 'Optional'; };
  mk.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
    const id = b.dataset.s; mkSizes = mkSizes.includes(id) ? mkSizes.filter(x => x !== id) : FORMATS.map(f => f[0]).filter(x => x === id || mkSizes.includes(x));
    if (!mkSizes.length) mkSizes = [id];
    localStorage.setItem('slate:makeSizes', JSON.stringify(mkSizes)); mkPaint();
  });
  async function takeFiles(files) {
    for (const f of files) {
      const blobs = f.type.startsWith('video/') ? await framesOf(f) : f.type.startsWith('image/') ? [f] : [];
      for (const b of blobs) { const it = await addImage(b, f.name.replace(/\.\w+$/, '')); mkBlobs.push(it.blob); }
    }
    mkPaint();
  }
  mkIn.onchange = () => { takeFiles([...mkIn.files]); mkIn.value = ''; };
  mk.ondragover = e => { e.preventDefault(); e.stopPropagation(); };
  mk.ondrop = e => { e.preventDefault(); e.stopPropagation(); takeFiles([...e.dataTransfer.files]); };
  const openMake = (text = '') => { mk.hidden = false; mkPaint(); const t = mk.querySelector('textarea'); if (text) t.value = text; t.focus(); };
  mk.querySelector('[data-x]').onclick = () => { mk.hidden = true; };
  mk.querySelector('textarea').onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); mk.requestSubmit(); } };
  mk.onsubmit = async e => {
    e.preventDefault(); const t = mk.querySelector('textarea'), title = t.value.trim(); if (!title) return t.focus();
    const go = mk.querySelector('.pri'); go.disabled = true; go.textContent = 'Making…';
    try { await make({ title, sizes: mkSizes, blobs: mkBlobs, preview: true }); mk.hidden = true; t.value = ''; mkBlobs = []; }
    catch (err) { console.warn('make', err); api.toast('Could not make those covers'); }
    go.disabled = false; go.textContent = 'Make 3 styles';
  };
  $('[data-make]').onclick = () => openMake();
  // a few frames from a video become its photos: the same video in every cover
  async function framesOf(file, n = 3) {
    const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = URL.createObjectURL(file);
    try {
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; });
      const out = [];
      for (let i = 1; i <= n; i++) {
        v.currentTime = v.duration * i / (n + 1); await new Promise(ok => { v.onseeked = ok; });
        const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
        out.push(await new Promise(ok => c.toBlob(ok, 'image/jpeg', .9)));
      }
      return out;
    } catch { api.toast('Could not read that video'); return []; } finally { URL.revokeObjectURL(v.src); }
  }

  /* ---------- Kai on the board: say what you want, Kai changes the covers ---------- */
  // which rows a request means: the one picked, else the kept ones, else the newest set
  function targets() {
    if (sel) return [designOf(sel)];
    const rows = setRows(S.last), kept = rows.filter(i => api.design(i.design)?.r.kept);
    return kept.length ? kept : rows;
  }
  const TWEAKS = [
    [/warm/, r => { r.finish.warm = clamp(r.finish.warm + .25, -1, 1); }, 'Warmer'],
    [/cool|cold|blue/, r => { r.finish.warm = clamp(r.finish.warm - .25, -1, 1); }, 'Cooler'],
    [/bright|light/, r => { r.finish.bright = clamp(r.finish.bright + .08, -.5, .5); }, 'Brighter'],
    [/dark/, r => { r.finish.bright = clamp(r.finish.bright - .08, -.5, .5); }, 'Darker'],
    [/pop|punch|bold|contrast|stand out/, r => { r.finish.contrast = clamp(r.finish.contrast + .2, -1, 1); r.finish.sat = clamp(r.finish.sat + .15, -1, 1); }, 'More punch'],
    [/calm|soft|quiet|subtle/, r => { r.finish.contrast = clamp(r.finish.contrast - .15, -1, 1); r.finish.sat = clamp(r.finish.sat - .15, -1, 1); }, 'Calmer'],
    [/bigger|larger|huge/, r => { r.text.size = clamp(r.text.size * 1.2, .1, 1); }, 'Bigger title'],
    [/smaller|tiny/, r => { r.text.size = clamp(r.text.size * .85, .1, 1); }, 'Smaller title'],
  ];
  const HELP = [{ label: 'Warmer', text: 'Warmer' }, { label: 'Bigger title', text: 'Bigger title' }, { label: '3 more styles', text: '3 more styles' }, { label: 'Download', text: 'Download' }];
  async function respond(q) {
    const t = q.toLowerCase().trim(), rows = targets(), has = rows.length > 0;
    if (/^(hi|hey|hello|help)\b|what can/.test(t)) return { text: has ? 'Tell me what to change, like warmer or a bigger title. Press the heart on a row to keep it' : 'Tell me what your video or post is about and I will make covers for it', kind: 'hello', choices: has ? HELP : [] };
    if (/download|save|export|zip/.test(t)) {
      if (!has) return { text: 'Nothing to download yet. Tell me what it is about first', kind: 'miss' };
      for (const it of rows) await api.zipDesign(it.design);
      return { text: rows.length === 1 ? 'Your covers are downloading' : `Downloading ${rows.length} styles`, kind: 'found' };
    }
    if (/\b(more|another|other|different|new)\b.*\b(styles?|ideas?|options?|ones?)\b|^more$/.test(t)) {
      if (!S.last) return { text: 'Tell me what it is about first', kind: 'miss' };
      await makeMore(S.last); return { text: 'Here are 3 more styles', kind: 'found', choices: HELP };
    }
    const photo = t.match(/(?:photo|picture|image) of (.+)/);
    if (photo && has) {
      let list = []; try { list = await api.searchPhotos(photo[1]); } catch { /* none */ }
      let i = 0;
      for (const it of rows) for (; i < list.length; i++) { try { const b = await api.loadPhoto(list[i]); await api.addPhoto(it.design, b, list[i].credit); drawDesign(it); i++; break; } catch { /* try the next */ } }
      return { text: i ? `New photos of ${photo[1]}` : `I found no open-licence photos of ${photo[1]}`, kind: i ? 'found' : 'miss' };
    }
    const title = q.match(/(?:title|call it|rename(?: it)? to|say)\s*[:"]?\s*(.+?)"?$/i);
    if (title && has) { for (const it of rows) { await api.setText(it.design, 'text', title[1]); drawDesign(it); } return { text: 'New title', kind: 'found' }; }
    const tw = TWEAKS.filter(([re]) => re.test(t));
    if (tw.length && has) {
      for (const it of rows) { api.update(it.design, r => { tw.forEach(([, fn]) => fn(r)); }, tw.map(x => x[2]).join(', ')); drawDesign(it); }
      return { text: rows.length === 1 ? 'Done' : `Done on ${rows.length} styles`, kind: 'found', choices: HELP };
    }
    if (t.split(/\s+/).length >= 2 && !t.endsWith('?')) {
      await make({ title: q.trim().replace(/^make (me )?(covers? )?(for|about)\s+/i, ''), sizes: mkSizes, blobs: [], preview: true });
      return { text: 'Here are 3 styles. Pick one and I make every format', kind: 'found', choices: HELP };
    }
    return { text: has ? 'Try warmer, darker, bigger title, a photo of something, 3 more styles, or download' : 'Tell me what your video or post is about', kind: 'miss' };
  }
  let chat = null;
  function startKai() {
    if (chat) return; if (!window.KaiChat) return void setTimeout(startKai, 800);   // home loads Kai's scripts
    try {
      chat = window.KaiChat({ mount: box, launcher: 'corner', kaiSrc: 'kai/', storageKey: 'kai-watch-slate-board', respond,
        hello: { title: 'Hi, I’m Kai.', text: 'Tell me what your video or post is about. I’ll make covers for every format, and you change them by talking to me.' },
        chips: [{ label: 'What can you do?', text: 'help' }, { label: 'Warmer', text: 'Warmer' }, { label: 'Download', text: 'Download' }],
        placeholder: 'Tell Kai what to make or change', status: 'Here to make covers', welcome: 'Tell me what to make' });
    } catch (e) { console.warn('Kai did not load', e); }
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
    if ((k === 'arrowdown' || k === 'arrowup') && sel && api.design(designOf(sel).design)?.r.set) {
      const it = designOf(sel), rows = setRows(api.design(it.design).r.set), n = rows[rows.indexOf(it) + (k === 'arrowdown' ? 1 : -1)];
      const f = n && nodeOf(n.id)?.querySelector(`.fr[data-s="${sel.dataset.s}"]`) || n && nodeOf(n.id)?.querySelector('.fr');
      if (f) { e.preventDefault(); select(f); focusOn(f); } return;
    }
    if (k === 'enter' && sel) { const b = api.partBox(designOf(sel).design, sel.dataset.s, 'text'); if (b) editText(sel, { id: 'text', type: 'text', box: b }); return; }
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
  $('[data-blank]').onclick = () => { const id = api.blank(), bid = data.place(id); setTimeout(() => { const f = nodeOf(bid)?.querySelector('.fr'); if (f) select(f); }, 700); api.toast('Drag a title, photo, icon or background from any cover onto it'); };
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
    make: (o = {}) => { const st = o.set && S.sets[o.set]; return make(st ? { ...st, ...o, set: o.set, skip: o.skip || st.looks } : { sizes: mkSizes, blobs: [], ...o }); },
    redraw: design => S.items.filter(i => i.kind === 'design' && i.design === design).forEach(drawDesign),
    remove: removeItem,
    image: async id => { const it = item(id); const b = it?.blob && await api.getBlob(it.blob); return b || null; },
    focus: id => { const n = nodeOf(id); if (n) fly(bounds([n]), 160, 1.4); },
  };

  return {
    show() {
      box.hidden = false; document.body.classList.add('at-board');
      sync(); S.items.forEach(drawItem); miniBuild();
      world.style.setProperty('--iz', Math.min(1 / z, 2.4).toFixed(3)); world.classList.toggle('far', z < .4); apply();
      if (!S.view) setTimeout(fitAll, 60);
      startKai(); if (!S.last) openMake();
    },
    hide() { box.hidden = true; document.body.classList.remove('at-board'); select(null); },
    get open() { return !box.hidden; },
    redraw: data.redraw,
    data,
  };
}
