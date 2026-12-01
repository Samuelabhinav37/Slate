# Slate

Make abstract editorial covers for blog posts, right in the browser.

**Open it:** https://samuelabhinav37.github.io/Slate/

Type a post title, pick a mood, and Slate shows six covers that are a good start. Click one, then change anything: drag the lines, scroll to zoom, swap colours, add up to three photos, try effects. Every cover is 1200 × 630, ready for a blog header and link previews.

## What is in it

- **Ideas.** Six starting covers from your title and moods, made offline. **Ask AI** gets six more from Claude (needs your own API key, see below).
- **24 styles.** Lines, shapes, patterns, networks and gradient bars, each with live previews and a compare strip of 12 styles along the bottom.
- **26 colour themes.** Dark, warm, black and white and light, plus your own colours.
- **Photos.** Up to 3 per cover, with 23 effects (duotone, dither, halftone, screenprint, crosshatch, VHS and more), shapes and blends.
- **Text.** Optional, with 11 fonts.
- **Effects.** One effect over the whole cover, plus grain, paper, grunge, vignette, scanlines and frames.
- **Scale bars.** Bottom moves, left moves up and down, right sets zoom or size, for whatever is selected. Double-click a bar to reset it.
- **My looks.** Save covers you like with the heart (F).
- **History.** Undo, redo and a list of recent changes.
- **Header preview.** See the cover as a post header with a glass title pane.

## Keys

| Key | Does |
|---|---|
| Space | Shuffle everything |
| C | Shuffle colours |
| S | Shuffle shapes |
| F | Save to My looks |
| Arrows | Nudge (Shift for bigger steps) |
| Delete | Remove the selected photo |
| Esc | Back to the lines |
| Ctrl+Z, Ctrl+Shift+Z | Undo, redo |
| Ctrl+S | Save into your site folder |

## Saving

- **Save into my site** (Chrome or Edge): pick your site folder once. Slate writes `public/images/<post-slug>.og.jpg` and copies the front matter lines (`ogImage`, `ogImageAlt`).
- **Download** a JPG (1200 × 630) or a sharp PNG (2400 × 1260).
- **Copy link** shares the exact cover as a URL. **Copy recipe** gives the JSON.

## Ask AI

Settings → Claude API key. The key stays in your browser's storage and is only sent to Anthropic when you press Ask AI. Get one at [console.anthropic.com](https://console.anthropic.com).

## Let AI tools work on your cover (MCP)

Slate comes with a small MCP server, so Claude Code, Claude Desktop or any MCP client can read the open cover, make small changes you watch live, look at the result and undo. Changes show up in Slate's history like your own.

```sh
git clone https://github.com/Samuelabhinav37/Slate.git
cd Slate/mcp && npm install
claude mcp add slate -- node "$(pwd)/server.js"
```

Then open **https://samuelabhinav37.github.io/Slate/?connect** in Chrome (or turn on *Let AI tools connect* in Settings). The top bar shows **AI connected**. Ask your AI tool something like "move the lines a little left and make it warmer".

Tools: `slate_get_cover`, `slate_change`, `slate_set_cover`, `slate_snapshot`, `slate_ideas`, `slate_shuffle`, `slate_undo`, `slate_options`.

The server only listens on `127.0.0.1:7457` and only accepts the Slate page. Set `SLATE_PORT` or `SLATE_URL` to change them, for example when running Slate locally.

## Run it locally

It is plain HTML and JavaScript with no build step:

```sh
python -m http.server 8000
```

Then open http://localhost:8000. Tests for the offline ideas: `node ideas.test.mjs`.

## Fonts

All fonts are open licence (SIL OFL, Apache 2.0 or the GUST licence for TeX Gyre Adventor).
