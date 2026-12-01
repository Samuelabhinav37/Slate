# Slate

Make abstract editorial covers for blog posts, right in the browser.

**Open it:** https://samuelabhinav37.github.io/Slate/

Type a post title, pick a mood, and Slate shows six covers that are a good start. Click one, then change anything: drag the lines, scroll to zoom, swap colours, add up to three photos, try effects. Every cover is 1200 × 630, ready for a blog header and link previews.

## What is in it

- **Three panels.** For you picks a look, Edit lists everything on the cover and opens what you click, Save holds sizes and downloads. Every cover is a Background (what fills the frame), a Subject (your photo, symbol or stickers), Text and a Finish (details, effects, grain). Each layer has its own Shuffle, so you can keep the text and only try new bases.
- **For you.** 30 Looks, whole covers with a name like *Night sky*, *Swiss editorial* or *Riso poster*, filled with your title and photos. Hover to preview, click to use, *More like this* on any card. A strength slider runs from 0 to 200%, and holding B shows the cover before the Look. *Make another like this* puts your last saved cover's look on a new title.
- **Try styles.** Your cover in one Look at a time. Arrow keys skip, like or find more like it, Enter uses it, G shows a grid.
- **Taste.** Downloads, hearts, picks and skips teach Slate what you like, so For you puts those Looks first and still mixes in something new. It stays in this browser, fades over about a month, and Settings shows what it learned with a reset.
- **Make.** Pick what the cover is for (blog post, social, dev platforms, newsletter, video, store, print or a custom size). Every size is redrawn sharp from one design. Tall sizes turn the layout on their own, and you can nudge one size without touching the rest (*Reset to master* undoes it). The **Sizes** tab shows them all.
- **Ideas.** Six starting covers from your title and moods, made offline. **Ask AI** gets six more from Claude (needs your own API key, see below).
- **29 styles.** Lines, shapes, patterns, networks, gradient bars and five new ones to try (Truchet, cells, woodcut, halftone field, dither gradient), each with live previews of 12 styles along the bottom.
- **26 colour themes.** Dark, warm, black and white and light, plus your own colours.
- **Photos.** Up to 3 per cover, pasted, dropped or found on Wikimedia Commons (open licences only, the credit goes into the front matter). 23 effects, plus adjust (brightness, contrast, saturation, black and white), crop and flip, fill the cover, shapes, corners, border, shadow and blends.
- **Elements.** Stickers (stars, tape, clips, stamps, hand-drawn marks) with outline and shadow, scatter, Decor (stars and dust that fill the empty space), Details (ruler frame, crosshair, mono label, dot grid, magazine edges, up to 2), and icon search from Lucide and Tabler or your own SVG.
- **Layout.** Crossword and scrapbook looks in one click, and textures drawn by Slate (paper, kraft, newsprint, riso, photocopy, folds, torn edge).
- **Look from an image.** Paste or drop any image on the Colour tab to take its colours, side, paper and type. The image itself is never used.
- **Text.** Hand-picked type pairs (Editorial, Technical, Bold, Warm, Classic, Handwritten, Retro) shown on your own cover, a small line above the title, and every Google font with your title set in each, loaded from Fontsource only when you see it. Titles shrink to fit, keep a 5% margin, and get a soft backing when the contrast is too low.
- **Brand kit.** Save your colours, fonts and SVG logo once in Settings and every Look uses them.
- **Effects.** One effect over the whole cover, light and glass effects drawn with WebGL (bloom, chromatic edge, liquid, ribbed glass, light beams, grain blur, lens), grain, paper, grunge, vignette, scanlines and frames.
- **Motion.** Drift, zoom, turn, twinkle or pulse as a seamless loop, downloaded as MP4 or WebM.
- **Scale bars.** Bottom moves, left moves up and down, right sets zoom or size, for whatever is selected. Double-click a bar to reset it.
- **My looks.** Save covers you like with the heart (F); they show in For you.
- **History.** Undo, redo and a list of recent changes.
- **Header preview.** See the cover as a post header with a glass title pane.

## Keys

| Key | Does |
|---|---|
| Space | Shuffle everything |
| C | Shuffle colours |
| S | Shuffle shapes |
| F | Save to My looks |
| B (hold) | Compare with the cover before the last Look |
| Arrows | Nudge (Shift for bigger steps) |
| Delete | Remove the selected photo |
| Esc | Stop typing, then clear the selection |
| Enter | Type into the selected text |
| Shift+Enter | Select the background |
| Shift+click, drag on empty space | Select several things |
| T, R, O, L | Add text, a rectangle, a circle, a line |
| Ctrl+D, Ctrl+], Ctrl+[ | Duplicate, bring forward, send back |
| Ctrl + scroll, Ctrl+0 | Zoom the view, fit |
| Ctrl+\ | Hide every panel |
| Ctrl+Z, Ctrl+Shift+Z | Undo, redo |
| Ctrl+S | Save into your site folder |

## Saving

- **Save into my site** (Chrome or Edge): pick your site folder once. Slate writes `public/images/<post-slug>.og.jpg` plus every chosen size as JPG and WebP, and copies the front matter lines (`ogImage`, `ogImageAlt`).
- **Download** JPG, PNG, WebP, PDF (one page per size, 300 dpi) or video, at 1x or 2x, for this size or all of them in one ZIP. **Download everything** adds the recipe, the `<picture>` code and photo credits to the ZIP.
- **Copy picture code** gives a `<picture>` tag with the wide header for desktop and the 4:5 one for phones.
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

Then open http://localhost:8000. Tests: `node ideas.test.mjs` (offline ideas), `node export.test.mjs` (ZIP and PDF writers) `node taste.test.mjs` (taste ranking) and `node edit.test.mjs` (hit tests, snapping, align).

## Fonts

All fonts are open licence (SIL OFL, Apache 2.0 or the GUST licence for TeX Gyre Adventor).
