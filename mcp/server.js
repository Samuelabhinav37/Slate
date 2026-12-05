#!/usr/bin/env node
// Slate MCP server: lets an AI tool (Claude Code, Claude Desktop, any MCP client)
// work on the cover that is open in your browser. The page connects to this
// process over a local WebSocket; every tool call is relayed to window.slate there.
import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { WebSocketServer } from 'ws';
import { z } from 'zod';

const PORT = +(process.env.SLATE_PORT || 7457);
const SLATE_URL = process.env.SLATE_URL || 'https://samuelabhinav37.github.io/Slate/';

// localhost only, and only pages from Slate's own origins may connect
const ALLOWED = [new URL(SLATE_URL).origin, 'http://localhost', 'http://127.0.0.1'];
let page = null, seq = 0;
const waiting = new Map();
const wss = new WebSocketServer({
  host: '127.0.0.1', port: PORT,
  verifyClient: ({ origin }) => !!origin && ALLOWED.some(a => origin === a || origin.startsWith(a + ':')),
});
wss.on('connection', ws => {
  page?.close(); page = ws;
  console.error('Slate page connected');
  ws.on('message', buf => { let m; try { m = JSON.parse(buf); } catch { return; } const w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); m.error ? w.no(new Error(m.error)) : w.ok(m.result); });
  ws.on('close', () => { if (page === ws) page = null; });
});
wss.on('error', e => console.error('Slate bridge:', e.message));

const pageReady = async () => { for (let i = 0; i < 40 && !page; i++) await new Promise(r => setTimeout(r, 250)); };
async function call(method, ...args) {
  await pageReady();
  if (!page) return Promise.reject(new Error(`Slate is not connected. Open ${SLATE_URL}?connect in Chrome, or turn on "Let AI tools connect" in Slate's Settings.`));
  const id = ++seq;
  return new Promise((ok, no) => {
    waiting.set(id, { ok, no });
    page.send(JSON.stringify({ id, method, args }));
    setTimeout(() => waiting.delete(id) && no(new Error('Slate did not answer in time')), 20000);
  });
}
const text = v => ({ content: [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v, null, 1) }] });
const shot = async () => { const url = await call('snapshot', .5); return { type: 'image', data: url.split(',')[1], mimeType: 'image/jpeg' }; };

function build() {
  const s = new McpServer({ name: 'slate', version: '1.0.0' });
  s.registerTool('slate_get_cover', {
    description: 'Read the cover open in Slate as a recipe (JSON). Keys: theme, art (style, side, density, weight, empty, panX, panY, zoom, rotate...), symbol, text, photos, finish. Values are mostly 0 to 1.',
    inputSchema: z.object({}),
  }, async () => text(await call('get')));
  s.registerTool('slate_options', {
    description: 'List what Slate can use: styles, themes, icons, effects, photo effects, fonts, blends.',
    inputSchema: z.object({}),
  }, async () => text(await call('options')));
  s.registerTool('slate_change', {
    description: 'Make a small change to the cover by merging a partial recipe, for example {"art":{"panX":-0.1}} to move the lines left, or {"theme":"ember"}. The person sees it live and can undo it. Returns a picture of the result.',
    inputSchema: z.object({ patch: z.record(z.string(), z.any()), label: z.string().optional().describe('Short history label, like "Moved lines left"') }),
  }, async ({ patch, label }) => { await call('patch', patch, label || 'AI changed the cover'); return { content: [{ type: 'text', text: 'Done' }, await shot()] }; });
  s.registerTool('slate_set_cover', {
    description: 'Replace the whole recipe (photos stay). Use slate_change for small edits.',
    inputSchema: z.object({ recipe: z.record(z.string(), z.any()), label: z.string().optional() }),
  }, async ({ recipe, label }) => { await call('set', recipe, label || 'AI set the cover'); return { content: [{ type: 'text', text: 'Done' }, await shot()] }; });
  s.registerTool('slate_snapshot', {
    description: 'See the cover as it looks now.',
    inputSchema: z.object({}),
  }, async () => ({ content: [await shot()] }));
  s.registerTool('slate_ideas', {
    description: 'Get six starting looks for a title, made offline from Slate\'s word list. Moods can be Warm, Dark, Black & white, Red, Light, Calm, Minimal, Bold, Dither, Halftone, Gritty, Retro.',
    inputSchema: z.object({ title: z.string(), moods: z.array(z.string()).optional() }),
  }, async ({ title, moods }) => text((await call('ideas', title, moods || [])).map(r => ({ theme: r.theme, art: { style: r.art.style, side: r.art.side }, symbol: { icon: r.symbol.icon }, finish: { fx: r.finish.fx } }))));
  s.registerTool('slate_shuffle', {
    description: 'Shuffle the cover: "A" everything, "C" colours only, "S" shapes only.',
    inputSchema: z.object({ kind: z.enum(['A', 'C', 'S']).optional() }),
  }, async ({ kind }) => { await call('shuffle', kind || 'A'); return { content: [await shot()] }; });
  s.registerTool('slate_undo', {
    description: 'Undo the last change.',
    inputSchema: z.object({}),
  }, async () => { await call('undo'); return { content: [await shot()] }; });

  /* the board: a shared mood board of designs, images, pins and notes */
  const img = url => ({ type: 'image', data: url.split(',')[1], mimeType: 'image/jpeg' });
  s.registerTool('slate_board_read', {
    description: 'Read the Slate board: every design (id, title, sizes, font, colours, icon, look) and everything the person collected (images with their colours, notes, text). Start here to learn their taste before making something.',
    inputSchema: z.object({}),
  }, async () => text(await call('boardRead')));
  s.registerTool('slate_board_image', {
    description: 'Look at an image the person put on the board (by item id from slate_board_read).',
    inputSchema: z.object({ id: z.string() }),
  }, async ({ id }) => { const u = await call('boardImage', id); return u ? { content: [img(u)] } : text('That item has no image'); });
  s.registerTool('slate_board_find', {
    description: 'Search open-licence photos (Wikimedia Commons) and add the best few to the board under a label. Use when the person asks you to find something; otherwise reuse what is already on the board.',
    inputSchema: z.object({ query: z.string(), count: z.number().int().min(1).max(12).optional() }),
  }, async ({ query, count }) => text({ added: await call('boardFind', query, count || 6) }));
  s.registerTool('slate_board_add_image', {
    description: 'Add an image to the board from a URL.',
    inputSchema: z.object({ url: z.string().url(), title: z.string().optional() }),
  }, async ({ url, title }) => text({ id: await call('boardAddImage', url, title || '') }));
  s.registerTool('slate_board_note', {
    description: 'Leave a sticky note on the board, for example why you made a choice.',
    inputSchema: z.object({ text: z.string(), color: z.enum(['', 'pink', 'blue', 'mint']).optional() }),
  }, async ({ text: t, color }) => text({ id: await call('boardNote', t, color || '') }));
  s.registerTool('slate_looks', {
    description: 'List the named looks a design can start from.',
    inputSchema: z.object({}),
  }, async () => text(await call('looks')));
  s.registerTool('slate_design_new', {
    description: 'Make a new design on the board. sizes are size ids from slate_options (e.g. blog-header, social-ig, social-story). Start from a look id, or copy the style of an existing design with "from", then refine with "recipe" (a partial recipe like in slate_change). "photo" is a board image id to use. Returns the id and a picture.',
    inputSchema: z.object({ title: z.string(), sizes: z.array(z.string()).min(1), look: z.string().optional(), from: z.string().optional().describe('Design id whose style to reuse'), recipe: z.record(z.string(), z.any()).optional(), photo: z.string().optional(), near: z.string().optional().describe('Board item id to place it beside') }),
  }, async o => { const id = await call('designNew', o); return { content: [{ type: 'text', text: JSON.stringify({ id }) }, img(await call('designImage', id))] }; });
  s.registerTool('slate_make_set', {
    description: 'The main way to make covers: one idea becomes 3 (or more) styles, each made in every format, laid out on the board as one row per style. Each format follows its own job (the YouTube one keeps five words or fewer and more contrast; a slide stays calmer). Pass set (from an earlier result) to add more styles to the same set; skip lists look ids already used. Returns the new design ids; refine them with slate_design_change, the person downloads a row from the board.',
    inputSchema: z.object({ title: z.string(), sizes: z.array(z.string()).min(1).optional().describe('Default video-yt, social-ig, social-story, video-slide'), count: z.number().int().min(1).max(6).optional(), set: z.string().optional(), skip: z.array(z.string()).optional() }),
  }, async o => { const ids = await call('makeSet', o); return { content: [{ type: 'text', text: JSON.stringify({ ids }) }, ...await Promise.all(ids.map(async id => img(await call('designImage', id))))] }; });
  s.registerTool('slate_design_get', {
    description: 'Read one design on the board as a full recipe.',
    inputSchema: z.object({ id: z.string() }),
  }, async ({ id }) => text(await call('designGet', id)));
  s.registerTool('slate_design_change', {
    description: 'Change a design on the board by merging a partial recipe. All its sizes follow. Returns a picture.',
    inputSchema: z.object({ id: z.string(), patch: z.record(z.string(), z.any()), label: z.string().optional() }),
  }, async ({ id, patch, label }) => { await call('designChange', id, patch, label); return { content: [img(await call('designImage', id))] }; });
  s.registerTool('slate_design_photo', {
    description: 'Put a board image into a design as its main photo.',
    inputSchema: z.object({ id: z.string(), image: z.string().describe('Board image item id') }),
  }, async ({ id, image }) => { await call('designPhoto', id, image); return { content: [img(await call('designImage', id))] }; });
  s.registerTool('slate_design_image', {
    description: 'See a design at one of its sizes.',
    inputSchema: z.object({ id: z.string(), size: z.string().optional() }),
  }, async ({ id, size }) => ({ content: [img(await call('designImage', id, size))] }));
  return s;
}

serveStdio(build);
console.error(`Slate MCP ready. Waiting for the page on ws://127.0.0.1:${PORT}`);
