// Home: the first screen. Type a title (or add a photo, pick a size) to start a cover, or open one of your designs.
// Built from docs/mockups/home.html. The app passes in what it owns (designs, starting, opening), so this file only lays out the screen.

const P = { // Phosphor regular / fill
  board: ['M46,60a14,14 0 1,0 28,0a14,14 0 1,0 -28,0M46,128a14,14 0 1,0 28,0a14,14 0 1,0 -28,0M46,196a14,14 0 1,0 28,0a14,14 0 1,0 -28,0M114,60a14,14 0 1,0 28,0a14,14 0 1,0 -28,0M114,128a14,14 0 1,0 28,0a14,14 0 1,0 -28,0M114,196a14,14 0 1,0 28,0a14,14 0 1,0 -28,0M182,60a14,14 0 1,0 28,0a14,14 0 1,0 -28,0M182,128a14,14 0 1,0 28,0a14,14 0 1,0 -28,0M182,196a14,14 0 1,0 28,0a14,14 0 1,0 -28,0', 'M41,60a19,19 0 1,0 38,0a19,19 0 1,0 -38,0M41,128a19,19 0 1,0 38,0a19,19 0 1,0 -38,0M41,196a19,19 0 1,0 38,0a19,19 0 1,0 -38,0M109,60a19,19 0 1,0 38,0a19,19 0 1,0 -38,0M109,128a19,19 0 1,0 38,0a19,19 0 1,0 -38,0M109,196a19,19 0 1,0 38,0a19,19 0 1,0 -38,0M177,60a19,19 0 1,0 38,0a19,19 0 1,0 -38,0M177,128a19,19 0 1,0 38,0a19,19 0 1,0 -38,0M177,196a19,19 0 1,0 38,0a19,19 0 1,0 -38,0'],   // nine dots, the board's grid
  home: ['M219.31,108.68l-80-80a16,16,0,0,0-22.62,0l-80,80A15.87,15.87,0,0,0,32,120v96a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V160h32v56a8,8,0,0,0,8,8h64a8,8,0,0,0,8-8V120A15.87,15.87,0,0,0,219.31,108.68ZM208,208H160V152a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8v56H48V120l80-80,80,80Z', 'M224,120v96a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V164a4,4,0,0,0-4-4H108a4,4,0,0,0-4,4v52a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a16,16,0,0,1,4.69-11.31l80-80a16,16,0,0,1,22.62,0l80,80A16,16,0,0,1,224,120Z'],
  designs: ['M216,72H130.67L102.93,51.2a16.12,16.12,0,0,0-9.6-3.2H40A16,16,0,0,0,24,64V200a16,16,0,0,0,16,16H216.89A15.13,15.13,0,0,0,232,200.89V88A16,16,0,0,0,216,72Zm0,128H40V64H93.33L123.2,86.4A8,8,0,0,0,128,88h88Z', 'M232,88V200.89A15.13,15.13,0,0,1,216.89,216H40a16,16,0,0,1-16-16V64A16,16,0,0,1,40,48H93.33a16.12,16.12,0,0,1,9.6,3.2L130.67,72H216A16,16,0,0,1,232,88Z'],
  settings: ['M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Zm109.94-52.79a8,8,0,0,0-3.89-5.4l-29.83-17-.12-33.62a8,8,0,0,0-2.83-6.08,111.91,111.91,0,0,0-36.72-20.67,8,8,0,0,0-6.46.59L128,41.85,97.88,25a8,8,0,0,0-6.47-.6A112.1,112.1,0,0,0,54.73,45.15a8,8,0,0,0-2.83,6.07l-.15,33.65-29.83,17a8,8,0,0,0-3.89,5.4,106.47,106.47,0,0,0,0,41.56,8,8,0,0,0,3.89,5.4l29.83,17,.12,33.62a8,8,0,0,0,2.83,6.08,111.91,111.91,0,0,0,36.72,20.67,8,8,0,0,0,6.46-.59L128,214.15,158.12,231a7.91,7.91,0,0,0,3.9,1,8.09,8.09,0,0,0,2.57-.42,112.1,112.1,0,0,0,36.68-20.73,8,8,0,0,0,2.83-6.07l.15-33.65,29.83-17a8,8,0,0,0,3.89-5.4A106.47,106.47,0,0,0,237.94,107.21Zm-15,34.91-28.57,16.25a8,8,0,0,0-3,3c-.58,1-1.19,2.06-1.81,3.06a7.94,7.94,0,0,0-1.22,4.21l-.15,32.25a95.89,95.89,0,0,1-25.37,14.3L134,199.13a8,8,0,0,0-3.91-1h-.19c-1.21,0-2.43,0-3.64,0a8.08,8.08,0,0,0-4.1,1l-28.84,16.1A96,96,0,0,1,67.88,201l-.11-32.2a8,8,0,0,0-1.22-4.22c-.62-1-1.23-2-1.8-3.06a8.09,8.09,0,0,0-3-3.06l-28.6-16.29a90.49,90.49,0,0,1,0-28.26L61.67,97.63a8,8,0,0,0,3-3c.58-1,1.19-2.06,1.81-3.06a7.94,7.94,0,0,0,1.22-4.21l.15-32.25a95.89,95.89,0,0,1,25.37-14.3L122,56.87a8,8,0,0,0,4.1,1c1.21,0,2.43,0,3.64,0a8.08,8.08,0,0,0,4.1-1l28.84-16.1A96,96,0,0,1,188.12,55l.11,32.2a8,8,0,0,0,1.22,4.22c.62,1,1.23,2,1.8,3.06a8.09,8.09,0,0,0,3,3.06l28.6,16.29A90.49,90.49,0,0,1,222.9,142.12Z', 'M237.94,107.21a8,8,0,0,0-3.89-5.4l-29.83-17-.12-33.62a8,8,0,0,0-2.83-6.08,111.91,111.91,0,0,0-36.72-20.67,8,8,0,0,0-6.46.59L128,41.85,97.88,25a8,8,0,0,0-6.47-.6A111.92,111.92,0,0,0,54.73,45.15a8,8,0,0,0-2.83,6.07l-.15,33.65-29.83,17a8,8,0,0,0-3.89,5.4,106.47,106.47,0,0,0,0,41.56,8,8,0,0,0,3.89,5.4l29.83,17,.12,33.63a8,8,0,0,0,2.83,6.08,111.91,111.91,0,0,0,36.72,20.67,8,8,0,0,0,6.46-.59L128,214.15,158.12,231a7.91,7.91,0,0,0,3.9,1,8.09,8.09,0,0,0,2.57-.42,112.1,112.1,0,0,0,36.68-20.73,8,8,0,0,0,2.83-6.07l.15-33.65,29.83-17a8,8,0,0,0,3.89-5.4A106.47,106.47,0,0,0,237.94,107.21ZM128,168a40,40,0,1,1,40-40A40,40,0,0,1,128,168Z'],
};
const ph = (d, cls = '') => `<svg class="${cls}" aria-hidden="true" viewBox="0 0 256 256" fill="currentColor"><path d="${d}"/></svg>`;
const railBtn = (v, name) => `<button class="h-it" data-v="${v}">${ph(P[v][0], 'o')}${ph(P[v][1], 'f')}${name}</button>`;

// the drawn size icons (64 x 64), each its own colour
const G = (id, a, b, x2 = 1, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const SH = '<filter id="hsh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="2" stdDeviation="1.6" flood-color="#000" flood-opacity=".35"/></filter>';
const svg = (inner, defs = '') => `<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><defs>${SH}${defs}</defs><g filter="url(#hsh)">${inner}</g></svg>`;
const USE = [
  ['blog-share', 'Link preview', svg(`<rect x="7" y="13" width="50" height="40" rx="6" fill="#f4f4f7"/><path d="M7 19a6 6 0 0 1 6-6h38a6 6 0 0 1 6 6v17H7z" fill="url(#g1)"/><circle cx="45" cy="21" r="4" fill="#ffe27a"/><path d="M7 36l13-11 9 7 8-6 20 10z" fill="#ffffff" opacity=".55"/><rect x="12" y="41" width="30" height="3.5" rx="1.7" fill="#c9c9d3"/><rect x="12" y="47" width="20" height="3" rx="1.5" fill="#dedee6"/>`, G('g1', '#4aa8ff', '#7b61ff')),
    'This is the picture people see when you paste your link in LinkedIn, X, Slack or a chat. Some apps crop it to a square, so I keep your title near the middle'],
  ['blog-header', 'Blog header', svg(`<rect x="5" y="11" width="54" height="42" rx="6" fill="#ffffff"/><path d="M5 17a6 6 0 0 1 6-6h42a6 6 0 0 1 6 6v3H5z" fill="#ff8a3d"/><circle cx="11" cy="15.5" r="1.6" fill="#fff"/><circle cx="16" cy="15.5" r="1.6" fill="#fff"/><circle cx="21" cy="15.5" r="1.6" fill="#fff"/><rect x="10" y="24" width="44" height="14" rx="2.5" fill="url(#g2)"/><path d="M10 38l12-8 8 5 7-4 17 7z" fill="#fff" opacity=".5"/><rect x="10" y="42" width="34" height="3.5" rx="1.7" fill="#d4d4dc"/><rect x="10" y="48" width="24" height="3" rx="1.5" fill="#e4e4ea"/>`, G('g2', '#ffb347', '#ff6b3d', 1, 0)),
    'Blog headers are wide. Phones cut off the sides, so I keep the title in the middle third'],
  ['social-ig', 'Instagram post', svg(`<rect x="17" y="5" width="30" height="54" rx="7" fill="#f6f6f9"/><rect x="21" y="13" width="22" height="26" rx="3" fill="url(#g3)"/><circle cx="32" cy="26" r="6" fill="none" stroke="#fff" stroke-width="2.2"/><circle cx="38.5" cy="18" r="1.4" fill="#fff"/><rect x="21" y="43" width="16" height="3" rx="1.5" fill="#cfcfd8"/><rect x="21" y="49" width="11" height="3" rx="1.5" fill="#e0e0e7"/><rect x="28" y="8" width="8" height="2" rx="1" fill="#d9d9e0"/>`, G('g3', '#ffb03d', '#e8407a')),
    'This is the tallest feed post Instagram allows. Your profile grid trims the top and bottom a little, so nothing important goes there'],
  ['social-story', 'Story', svg(`<rect x="19" y="4" width="26" height="56" rx="7" fill="url(#g4)"/><rect x="23" y="9" width="8" height="2" rx="1" fill="#fff"/><rect x="33" y="9" width="8" height="2" rx="1" fill="#fff" opacity=".5"/><circle cx="32" cy="30" r="7.5" fill="none" stroke="#fff" stroke-width="2"/><circle cx="32" cy="30" r="4.5" fill="#fff" opacity=".9"/><rect x="23" y="49" width="18" height="5" rx="2.5" fill="#fff" opacity=".35"/>`, G('g4', '#9b5cf6', '#ec4f8f', 0, 1)),
    'In a story your name sits at the top and the reply bar at the bottom. I keep the words in the middle'],
  ['video-yt', 'YouTube thumbnail', svg(`<rect x="5" y="14" width="54" height="34" rx="9" fill="url(#g5)"/><path d="M27 23.5l12 7.5-12 7.5z" fill="#fff"/><rect x="11" y="52" width="42" height="3" rx="1.5" fill="#5a5a66"/><rect x="11" y="52" width="18" height="3" rx="1.5" fill="#ff4d4d"/>`, G('g5', '#ff5a4e', '#d92a2a')),
    'Thumbnails show up tiny on phones. Three or four big words work best, and the video length covers the bottom right corner'],
  ['social-igsq', 'Square post', svg(`<rect x="10" y="10" width="44" height="44" rx="9" fill="url(#g6)"/><circle cx="41" cy="22" r="5" fill="#fff3a6"/><path d="M10 43l14-14 10 9 7-6 13 11v2a9 9 0 0 1-9 9H19a9 9 0 0 1-9-9z" fill="#fff" opacity=".55"/>`, G('g6', '#18c2a8', '#2f86ff')),
    'Square works on almost every feed. A safe pick if you are not sure'],
  ['news-banner', 'Email header', svg(`<rect x="7" y="18" width="50" height="34" rx="5" fill="#f5b333"/><rect x="13" y="9" width="38" height="30" rx="3" fill="#ffffff"/><rect x="16" y="12" width="32" height="10" rx="2" fill="url(#g7)"/><rect x="16" y="25" width="22" height="2.6" rx="1.3" fill="#d4d4dc"/><path d="M7 23l25 16 25-16v24a5 5 0 0 1-5 5H12a5 5 0 0 1-5-5z" fill="#ffc94f"/><path d="M7 47l19-13M57 47L38 34" stroke="#e59e1a" stroke-width="1.5"/>`, G('g7', '#4aa8ff', '#18c2a8', 1, 0)),
    'Some email apps hide images until the reader allows them, so the email should still make sense without it'],
  ['custom', 'Custom size', svg(`<rect x="9" y="9" width="46" height="46" rx="12" fill="#ebe7ff"/><path d="M21 27v-6h6M43 27v-6h-6M21 37v6h6M43 37v6h-6" fill="none" stroke="#6d4dff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`)],
];
const KB = [
  { id: 'size', keywords: ['size', 'sizes', 'which', 'where', 'platform', 'dimensions'], reply: 'Tell me where the post is going and I’ll pick the size. A blog wants a Blog header and a Link preview. Instagram wants an Instagram post or a Story.' },
  { id: 'good', keywords: ['good', 'tips', 'better', 'look', 'nice', 'cover'], reply: 'A good cover has one idea. A short title, big type, one photo and plenty of quiet space around the words.' },
  { id: 'photo', keywords: ['photo', 'image', 'picture', 'own', 'upload'], reply: 'Add your own with Add photo, or leave it to me and I’ll find one that fits your topic.' },
  { id: 'font', keywords: ['font', 'fonts', 'type', 'text', 'title'], reply: 'Big titles read best in a bold sans. I keep it to one font and at most two sizes.' },
  { id: 'colour', keywords: ['colour', 'color', 'colours', 'colors'], reply: 'I take the colours from your photo, so the title and the picture belong together.' },
];
const EX = ['Password managers, a field guide', 'Why I moved my blog off WordPress', 'Zero trust in plain words', 'Ten days walking the Scottish coast'];
const TABS = [['All', null], ['Blog', ['blog', 'dev', 'news']], ['Social', ['social']], ['Video', ['video']]];

const ago = t => {
  const m = (Date.now() - t) / 6e4;
  if (m < 1) return 'Edited just now';
  if (m < 60) return `Edited ${Math.round(m)} min ago`;
  if (m < 1440) { const h = Math.round(m / 60); return `Edited ${h} hour${h > 1 ? 's' : ''} ago`; }
  const d = Math.round(m / 1440); return d === 1 ? 'Edited yesterday' : d < 7 ? `Edited ${d} days ago` : `Edited ${new Date(t).toLocaleDateString()}`;
};

// api: { el, esc, USES, sizeOf, designs(), start({ text, sizeId, custom, photo }), open(id), duplicate(id), rename(id, t), remove(id), settings(), board() }
export function makeHome(api) {
  const { el, esc } = api;
  const box = el(`<div class="home" id="home" hidden>
  <nav class="h-rail" aria-label="Main">
    <div class="h-logo"><img src="icon.svg" width="34" height="34" alt="Slate"></div>
    <button class="h-new" aria-label="New cover" title="New cover"><svg width="20" height="20" aria-hidden="true" viewBox="0 0 256 256" fill="currentColor"><path d="M224,128a8,8,0,0,1-8,8H136v80a8,8,0,0,1-16,0V136H40a8,8,0,0,1,0-16h80V40a8,8,0,0,1,16,0v80h80A8,8,0,0,1,224,128Z"/></svg></button>
    ${railBtn('home', 'Home')}${railBtn('board', 'Board')}${railBtn('designs', 'Designs')}<div class="grow"></div>${railBtn('settings', 'Settings')}
  </nav>
  <div class="h-main">
    <div class="h-top"><div class="sp"></div>
      <label class="h-search"><svg width="17" height="17" aria-hidden="true" viewBox="0 0 256 256" fill="currentColor"><path d="M229.66,218.34l-50.07-50.06a88.11,88.11,0,1,0-11.31,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"/></svg><input placeholder="Search" aria-label="Search your designs"><kbd>Ctrl K</kbd></label>
    </div>
    <div class="h-v" data-view="home">
      <div class="h-hero">
        <h1>Make a cover for your next post</h1>
        <div class="h-ask">
          <textarea placeholder="Paste your post title, or a few lines from it" aria-label="Post title or a few lines from it"></textarea>
          <div class="row">
            <button class="h-q" data-photo><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 5 5 3-3 5 5"/></svg><span class="lbl">Add photo</span></button><input type="file" accept="image/*" hidden>
            <button class="h-q" data-size><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="6" width="18" height="12" rx="1.5"/></svg><span class="lbl">Link preview</span><svg class="chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6"/></svg></button>
            <div class="sp"></div>
            <button class="h-go" aria-label="Start"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>
          </div>
        </div>
        <div class="h-icons" aria-label="Start with a size"></div>
      </div>
      <section class="h-recent" hidden><h2>Recent designs<button class="h-link" data-all>See all</button></h2><div class="h-grid"></div></section>
    </div>
    <div class="h-v" data-view="designs" hidden>
      <h1 class="h-pt">Your designs</h1>
      <div class="h-bar"><span class="h-tabs" role="tablist">${TABS.map(([n], i) => `<button role="tab" aria-selected="${!i}">${n}</button>`).join('')}</span></div>
      <div class="h-grid" data-all-grid></div>
      <p class="h-empty" hidden>Nothing here yet</p>
    </div>
  </div>
  <div class="h-dlg" hidden><div class="in" role="dialog" aria-label="Pick a size">
    <nav>${api.USES.map((u, i) => `<button data-u="${i}" class="${i ? '' : 'on'}">${esc(u.name)}</button>`).join('')}</nav>
    <div class="list"></div>
  </div></div>
</div>`);
  document.body.append(box);
  const $ = s => box.querySelector(s), $$ = s => [...box.querySelectorAll(s)];
  const ta = $('.h-ask textarea'), file = $('.h-ask input[type=file]');
  let sizeId = 'blog-share', custom = null, photo = null, tab = 0, chat = null;

  /* ---------- views ---------- */
  function view(v) {
    if (v === 'settings') return api.settings();
    if (v === 'board') return api.board();
    $$('.h-rail [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    $$('.h-v').forEach(x => x.hidden = x.dataset.view !== v);
    list(); box.querySelector('.h-main').scrollTo(0, 0);
  }
  $$('.h-rail [data-v]').forEach(b => b.onclick = () => view(b.dataset.v));
  $('.h-new').onclick = () => { view('home'); ta.focus(); };
  $('[data-all]').onclick = () => view('designs');
  $$('.h-tabs button').forEach((b, i) => b.onclick = () => { tab = i; $$('.h-tabs button').forEach(x => x.setAttribute('aria-selected', x === b)); list(); });
  $('.h-search input').oninput = () => { if ($('[data-view=designs]').hidden) view('designs'); else list(); };

  /* ---------- designs ---------- */
  function cardOf(d) {
    const s = api.sizeOf(d.size, d.custom), wide = s.w / s.h >= 1.4;
    const c = el(`<div class="h-card"><button class="h-tile" aria-label="Open ${esc(d.title)}"><span class="th" style="aspect-ratio:${s.w}/${s.h};${wide ? 'width:100%' : 'height:100%'}">${d.thumb ? `<img alt="" src="${esc(d.thumb)}">` : ''}</span></button>
      <button class="h-more" aria-label="More for ${esc(d.title)}" aria-haspopup="menu">⋯</button>
      <div class="h-menu" role="menu" hidden><button role="menuitem" data-a="open">Open</button><button role="menuitem" data-a="duplicate">Duplicate</button><button role="menuitem" data-a="rename">Rename</button><hr><button role="menuitem" class="del" data-a="remove">Delete</button></div>
      <div class="nm">${esc(d.title || 'Untitled')}</div><div class="mt">${esc(s.name)}</div><div class="mt">${ago(d.t)}</div></div>`);
    c.querySelector('.h-tile').onclick = () => api.open(d.id);
    const m = c.querySelector('.h-menu');
    c.querySelector('.h-more').onclick = e => { e.stopPropagation(); const was = m.hidden; closeMenus(); m.hidden = !was; };
    m.onclick = e => {
      const a = e.target.dataset.a; if (!a) return;
      if (a === 'open') return api.open(d.id);
      if (a === 'duplicate') api.duplicate(d.id);
      if (a === 'remove') api.remove(d.id);
      if (a === 'rename') {
        const nm = c.querySelector('.nm'), i = el(`<input class="nm-in" aria-label="Name">`); i.value = d.title; nm.replaceWith(i); i.focus(); i.select();
        let done = false; const fin = ok => { if (done) return; done = true; if (ok && i.value.trim()) api.rename(d.id, i.value.trim()); list(); };
        i.onkeydown = k => { if (k.key === 'Enter') fin(true); if (k.key === 'Escape') { k.stopPropagation(); fin(false); } };
        i.onblur = () => fin(true);
        return closeMenus();
      }
      list();
    };
    return c;
  }
  const closeMenus = () => $$('.h-menu').forEach(m => m.hidden = true);
  box.addEventListener('click', e => { if (!e.target.closest('.h-more')) closeMenus(); });
  function list() {
    const all = api.designs().sort((a, b) => b.t - a.t);
    $('.h-recent').hidden = !all.length;
    $('.h-recent .h-grid').replaceChildren(...all.slice(0, 4).map(cardOf));
    const q = $('.h-search input').value.trim().toLowerCase(), uses = TABS[tab][1];
    const shown = all.filter(d => (!q || (d.title || '').toLowerCase().includes(q)) && (!uses || uses.includes(api.sizeOf(d.size, d.custom).use)));
    $('[data-all-grid]').replaceChildren(...shown.map(cardOf));
    $('.h-empty').hidden = shown.length > 0;
  }

  /* ---------- size ---------- */
  const setSize = (id, c = null) => {
    sizeId = id; custom = c;
    const s = api.sizeOf(id, c), u = USE.find(x => x[0] === id);
    $('[data-size] .lbl').textContent = u ? u[1] : id === 'custom' ? `${c[0]} × ${c[1]}` : s.name;
    $$('.h-ic').forEach(b => b.classList.toggle('on', b.dataset.id === id));
  };
  $('.h-icons').innerHTML = USE.map(([id, n, ic]) => `<button class="h-ic" data-id="${id}">${ic}<span>${n}</span></button>`).join('');
  $$('.h-ic').forEach(b => b.onclick = () => {
    const u = USE.find(x => x[0] === b.dataset.id);
    if (u[0] === 'custom') return dialog(0);
    setSize(u[0]); chat?.kai.pointAt(b); say(u[3]);
  });
  const dlg = $('.h-dlg');
  function dialog(i) {
    dlg.hidden = false;
    $$('.h-dlg nav button').forEach(b => b.classList.toggle('on', +b.dataset.u === i));
    const u = api.USES[i], l = $('.h-dlg .list'), [cw, ch] = custom || [1200, 630];
    const shape = (w, h, m = 80) => { const k = m / Math.max(w, h); return `<i style="width:${Math.round(w * k)}px;height:${Math.round(h * k)}px"></i>`; };
    l.innerHTML = `<h3>${esc(u.name)}<button aria-label="Close" data-x>×</button></h3>` + u.sizes.map(([k, n, w, h]) => `<button class="h-sz" data-id="${u.id}-${k}"><span class="box">${shape(w, h)}</span>${esc(n)}<small>${w} × ${h}</small></button>`).join('')
      + `<form class="h-custom">Custom<input inputmode="numeric" value="${cw}" aria-label="Width"> × <input inputmode="numeric" value="${ch}" aria-label="Height"> px<div class="sp"></div><button class="h-pri">Use</button></form>`;
    l.querySelectorAll('.h-sz').forEach(b => b.onclick = () => { setSize(b.dataset.id); dlg.hidden = true; });
    l.querySelector('[data-x]').onclick = () => dlg.hidden = true;
    l.querySelector('form').onsubmit = e => {
      e.preventDefault();
      const [w, h] = [...l.querySelectorAll('form input')].map(x => Math.round(+x.value));
      if (!(w >= 100 && h >= 100 && w <= 8000 && h <= 8000)) return say('Pick a width and height between 100 and 8000 pixels', 'miss');
      setSize('custom', [w, h]); dlg.hidden = true;
    };
  }
  $$('.h-dlg nav button').forEach(b => b.onclick = () => dialog(+b.dataset.u));
  $('[data-size]').onclick = () => dialog(Math.max(0, api.USES.findIndex(u => u.id === api.sizeOf(sizeId, custom).use)));
  dlg.onclick = e => { if (e.target === dlg) dlg.hidden = true; };
  dlg.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); dlg.hidden = true; } });

  /* ---------- photo ---------- */
  $('[data-photo]').onclick = () => file.click();
  const clearPhoto = () => { if (photo) URL.revokeObjectURL(photo.thumb); photo = null; file.value = ''; $('[data-photo] .lbl').textContent = 'Add photo'; };
  file.onchange = () => {
    const f = file.files[0]; if (!f) return;
    clearPhoto(); photo = { blob: f, thumb: URL.createObjectURL(f), title: f.name, credit: '' };
    const l = $('[data-photo] .lbl'); l.innerHTML = `<img alt=""> <span></span><span class="x" role="button" aria-label="Remove photo">×</span>`;
    l.querySelector('img').src = photo.thumb;
    l.querySelector('span').textContent = f.name.length > 18 ? f.name.slice(0, 16) + '…' : f.name;
    l.querySelector('.x').onclick = e => { e.stopPropagation(); clearPhoto(); };
    say('Nice photo. I’ll keep your title away from the busiest part of it.');
  };

  /* ---------- start ---------- */
  function go() {
    const text = ta.value.trim();
    if (!text) { ta.focus(); return say('Tell me what the post is about first. A title is enough.', 'miss'); }
    chat?.kai.do('hop');
    api.start({ text, sizeId, custom, photo });
  }
  $('.h-go').onclick = go;
  ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } };

  // the topic box types out example titles until you click into it
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const base = ta.placeholder; let i = 0, n = 0, back = false;
    const tick = () => {
      if (box.hidden || document.activeElement === ta || ta.value) { ta.placeholder = base; return setTimeout(tick, 600); }
      const w = EX[i]; n += back ? -1 : 1; ta.placeholder = w.slice(0, n) + (n < w.length || back ? '|' : '');
      if (!back && n === w.length) { back = true; return setTimeout(tick, 1800); }
      if (back && n === 0) { back = false; i = (i + 1) % EX.length; return setTimeout(tick, 400); }
      setTimeout(tick, back ? 22 : 55);
    };
    setTimeout(tick, 1400);
  }
  const h1 = $('.h-hero h1');
  h1.innerHTML = h1.textContent.split(' ').map((w, i) => `<span class="w" style="animation-delay:${i * 70}ms">${w}</span>`).join(' ');

  /* ---------- Kai: the portfolio's corner Kai, unchanged ---------- */
  function say(t, how = 'found') { if (chat) setTimeout(() => { chat.say(t, 2500 + t.length * 45); chat.kai.react(how, t.length); }, 50); }
  const kaiReady = (async () => {
    try {
      for (const f of ['kai-life', 'kai-watch', 'kai-chat']) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = `kai/${f}.js`; s.onload = ok; s.onerror = no; document.head.append(s); });
      chat = window.KaiChat({
        mount: box, kb: KB, launcher: 'corner', kaiSrc: 'kai/', storageKey: 'kai-watch-slate',
        hello: { title: 'Hi, I’m Kai.', text: 'Tell me what your post is about and I’ll help you pick a size and a look.' },
        chips: [{ label: 'Which size do I need?', topic: 'size' }, { label: 'What makes a good cover?', topic: 'good' }, { label: 'Can I use my own photo?', topic: 'photo' }],
        placeholder: 'Ask about covers', status: 'Here to help with covers', welcome: 'Need a hand with your cover?',
      });
    } catch (e) { console.warn('Kai did not load', e); }
  })();

  addEventListener('keydown', e => { if (!box.hidden && e.ctrlKey && e.key.toLowerCase() === 'k') { e.preventDefault(); $('.h-search input').focus(); } });

  return {
    show(v = 'home') { box.hidden = false; document.body.classList.add('at-home'); view(v); if (v === 'home') ta.focus(); },
    hide() { box.hidden = true; document.body.classList.remove('at-home'); chat?.close?.(); },
    get open() { return !box.hidden; },
    clear() { ta.value = ''; clearPhoto(); },
    list, kaiReady,
  };
}
