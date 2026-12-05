// Start: type a topic or paste a few lines, see the Field Notes looks at once, then open photos found for the
// topic in each look. Picks, skips and hearts teach taste.js which looks and which kinds of photo you like.
// The app passes in what it owns (rendering, recipes, photos, taste), so this file only lays out the screen.

const STOP = new Set('a an and are as at be but by for from has have how i if in into is it its of on or our so that the their them then there these they this to was we what when where which who why will with you your yours my me mine not can do does just more most about after before over under than also very been being were would could should into out up down off only own same such too each few both all any some no nor yet one two new use used using like make made'.split(' '));

// the few words worth searching for: a short topic as it is, longer text by frequency (names and long words count more)
export function keywords(text, n = 2) {
  const t = text.trim();
  if (t.split(/\s+/).length <= 4) return t;
  // a one-line title names its subject last: "Ten days walking the Scottish coast" -> "Scottish coast"
  if (!t.includes('\n') && t.split(/\s+/).length <= 12) {
    const w = t.replace(/[^\p{L}\p{N}\s'-]/gu, ' ').split(/\s+/).filter(x => x && !STOP.has(x.toLowerCase()) && !/^(\d+\w*|one|two|three|four|five|six|seven|eight|nine|ten|days?|weeks?|months?|years?|hours?|minutes?)$/i.test(x));
    // "failed", "walking": verbs make a photo search miss, so nouns go first when there are any
    const nouns = w.filter(x => !/..(ed|ing)$/i.test(x));
    if (w.length) return (nouns.length ? nouns : w).slice(-3).join(' ');
  }
  // a first line on its own is the title: its words count, but its capitals say nothing
  const lines = t.split('\n'), title = lines.length > 1 ? lines[0] : '', body = lines.length > 1 ? lines.slice(1).join('\n') : t;
  const score = {}, form = {};
  const add = (src, caps) => { for (const m of src.matchAll(/[A-Za-z][A-Za-z'-]{2,}/g)) {
    const w = m[0].toLowerCase().replace(/'s$/, ''), k = w.replace(/(?<!s)s$/, '');   // gatehouse and gatehouses are one word
    if (STOP.has(w) || w.length < 4) continue;
    const name = caps && /^[A-Z]/.test(m[0]) && !/(^|[.!?:\n]\s*)$/.test(src.slice(0, m.index));   // a capital mid-sentence is a name
    score[k] = (score[k] || 0) + 1 + (name ? .8 : 0) + (w.length > 8 ? .6 : 0) - (w.includes('-') ? .4 : 0);
    if (!form[k] || w.length < form[k].length) form[k] = w;
  } };
  add(title, false); add(body, true);
  return Object.entries(score).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => form[x[0]]).join(' ');
}

// what a photo looks like, as taste tags: light or dark, busy or plain, wide or tall, and its first plain word
export function photoTags(bmp, title = '') {
  const c = new OffscreenCanvas(48, 32), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bmp, 0, 0, 48, 32);
  const d = x.getImageData(0, 0, 48, 32).data; let sum = 0, edge = 0, prev = 0;
  for (let i = 0; i < d.length; i += 4) { const v = (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; sum += v; if (i % 192) edge += Math.abs(v - prev); prev = v; }
  const mean = sum / (48 * 32), busy = edge / (48 * 32);
  const word = (title.toLowerCase().match(/[a-z]{4,}/g) || []).find(w => !STOP.has(w));
  return ['pic:' + (mean < .42 ? 'dark' : mean > .6 ? 'light' : 'mid'), 'pic:' + (busy > .09 ? 'busy' : 'plain'),
    'pic:' + (bmp.width >= bmp.height ? 'wide' : 'tall'), ...(word ? ['subj:' + word] : [])];
}

export function openStart(api) {
  const { el, esc, card, looks, rankLooks, rankPhotos, recipeFor, searchPhotos, thumbBitmap, onOpen, learn, recent, remember, toast } = api;
  const box = el(`<div class="start" role="dialog" aria-label="New cover">
    <div class="st-in">
      <div class="st-top"><h2>New cover</h2><button class="ib" data-x aria-label="Close">×</button></div>
      <form class="st-q"><textarea rows="1" placeholder="A topic, or paste a few lines from your post" aria-label="Topic or text"></textarea><button class="pill pri">Find</button></form>
      <div class="chips st-chips"></div>
      <div class="st-status mono"></div>
      <div class="st-photos" role="listbox" aria-label="Photos"></div>
      <div class="st-mode"><button data-m="looks" class="on">Six looks</button><button data-m="photos">Every photo in one look</button></div>
      <div class="st-grid"></div>
    </div></div>`);
  document.body.append(box);
  const $ = s => box.querySelector(s), ta = $('textarea');
  let topic = '', title = '', photos = [], sel = null, mode = 'looks', oneLook = looks[0], gen = 0;
  const close = () => { box.remove(); removeEventListener('keydown', esc_); };
  const esc_ = e => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', esc_);
  $('[data-x]').onclick = close;
  box.onclick = e => { if (e.target === box) close(); };

  const chips = [...new Set([...recent(), 'cryptography', 'passwords', 'network', 'history', 'castle'])].slice(0, 8);
  $('.st-chips').append(...chips.map(c => { const b = el(`<button class="chip" type="button">${esc(c)}</button>`); b.onclick = () => { ta.value = c; go(); }; return b; }));
  ta.oninput = () => { ta.style.height = 'auto'; ta.style.height = Math.min(160, ta.scrollHeight) + 'px'; };
  ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } };
  $('.st-q').onsubmit = e => { e.preventDefault(); go(); };
  box.querySelectorAll('.st-mode button').forEach(b => b.onclick = () => { mode = b.dataset.m; box.querySelectorAll('.st-mode button').forEach(x => x.classList.toggle('on', x === b)); grid(); });

  // the grid: one photo in every look, or every photo in one look
  function grid() {
    const g = $('.st-grid'); g.replaceChildren();
    const ranked = rankLooks(looks);
    const tiles = mode === 'looks' || !photos.length ? ranked.map(L => [L, sel]) : photos.map(p => [oneLook, p]);
    for (const [L, p] of tiles) {
      const r = recipeFor(L, title || 'Your title', topic, p);
      const c = card(r, mode === 'looks' ? L.name : p.title.slice(0, 40), mode === 'looks' ? '' : L.name, { w: 360, hover: false, onPick: () => pick(L, p) });
      const heart = el(`<span class="st-heart" role="button" tabindex="0" aria-label="Like ${esc(L.name)}">♥</span>`);
      heart.onclick = e => { e.stopPropagation(); heart.classList.toggle('on'); learn('heart', [...api.lookTags(L), ...(p?.tags || [])]); };
      const more = mode === 'looks' && photos.length ? el(`<span class="st-all" role="button" tabindex="0">Every photo in this look</span>`) : null;
      if (more) more.onclick = e => { e.stopPropagation(); oneLook = L; box.querySelector('[data-m="photos"]').click(); };
      c.append(heart); if (more) c.append(more);
      g.append(c);
    }
  }
  function strip() {
    const s = $('.st-photos'); s.replaceChildren();
    for (const p of photos) {
      const b = el(`<button role="option" aria-selected="${p === sel}" title="${esc(p.title)} · ${esc(p.credit)}"><img alt="${esc(p.title)}" src="${esc(p.thumb)}"></button>`);
      b.onclick = () => { sel = p; strip(); if (mode !== 'looks') box.querySelector('[data-m="looks"]').click(); else grid(); };
      s.append(b);
    }
  }
  async function pick(L, p) {
    // the photos shown before the one picked were passed over: a small skip for each
    if (p) for (const q of photos.slice(0, photos.indexOf(p))) learn('skip', q.tags);
    remember(topic);
    close();
    await onOpen(L, p, title || topic, topic);
  }
  async function go() {
    const text = ta.value.trim(); if (!text) { ta.focus(); return; }
    const my = ++gen, lines = text.split('\n').map(s => s.trim()).filter(Boolean);
    title = lines[0].length <= 70 ? lines[0].replace(/^#+\s*/, '') : '';
    topic = lines.length === 1 && text.split(/\s+/).length <= 4 ? text : keywords(text);
    // your own photo (from Home) comes first and shows straight away
    let own = [];
    if (api.own) try { const bmp = await createImageBitmap(api.own.blob); own = [{ ...api.own, bmp, tags: api.photoTags(bmp, '') }]; } catch { toast('Could not read your photo'); }
    if (my !== gen) return;
    photos = own; sel = own[0] || null; strip(); grid();   // the looks show straight away, the photos arrive into them
    $('.st-status').textContent = `Searching open-licence photos for “${topic}”…`;
    let found = [];
    try {
      found = await searchPhotos(topic);
      // every word must match on Commons: when that finds little, add each word on its own
      const words = topic.split(/\s+/);
      if (found.length < 8 && words.length > 1) for (const w of words) {
        const seen = new Set(found.map(f => f.url));
        found.push(...(await searchPhotos(w)).filter(f => !seen.has(f.url)));
      }
    } catch (e) { console.warn('photo search', e); if (my === gen) $('.st-status').textContent = own.length ? 'Photo search failed, so only your photo is here' : 'Photo search failed. The looks still work with your own photo'; return; }
    if (my !== gen) return;
    const ready = (await Promise.all(found.slice(0, 16).map(async it => { try { const bmp = await thumbBitmap(it); return { ...it, bmp, tags: api.photoTags(bmp, it.title) }; } catch { return null; } }))).filter(Boolean);
    if (my !== gen) return;
    photos = [...own, ...rankPhotos(ready)]; sel = photos[0] || null;
    $('.st-status').textContent = photos.length ? `${photos.length} photos for “${topic}”. Pick one, pick a look, and it opens in the editor` : 'No open-licence photos for that. Try another word';
    strip(); grid();
  }
  ta.focus();
  if (api.initial) { ta.value = api.initial; go(); }
  return close;
}
