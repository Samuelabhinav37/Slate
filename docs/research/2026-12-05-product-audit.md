# Slate product audit (2026-12-05)

A product manager's read of Slate as it stands on `feat/field-notes-2026-12`, plus the live site. Every finding below was seen in the running app (Chrome, 1710 px and 390 px wide) unless marked otherwise.

## Verdict

Slate makes good-looking covers. As a product it is still three apps sharing one window: a Canva-style editor, a Figma-style board, and a generator (Make covers). They don't agree on how a cover starts, what a "look" is, or where your work lives. A new user can't tell which door to use, and the best part (Make covers) is behind the least obvious button.

## Scorecard

| Area | Score | Why |
|---|---|---|
| Output quality | 6/10 | Looks are tasteful, but editorial. They read as magazine covers, not click-winning thumbnails |
| First five minutes | 3/10 | 9 ways to start a cover, 2 different generators |
| Photos | 4/10 | Free sources, often off-topic (a dirt road for "sail on a cold lake"), CC BY-SA credit that YouTube and Instagram users won't add |
| Formats | 5/10 | Every format gets the same layout, rescaled. Only YouTube and Slide get their own adjustments |
| Kai | 3/10 | Knows about 8 commands by pattern match. Anything else ("make it more fun") misses |
| Phone | 2/10 | Editor works. The board can't be used |
| Shipping | 1/10 | The live site is the 2 Dec build. Home, the board and Make covers are not live |
| Reliability | 7/10 | No console errors on any screen. 7 test files pass |

## Per format

| Format | What's bad | Fix |
|---|---|---|
| YouTube thumbnail | Seen at about 170 px wide. Titles of 6–8 words still wrap to 3 lines. "Photo in a box" looks (Orbit, Tile mosaic, Woodcut) shrink the subject to a stamp. No face, no single focal point, which is what thumbnails that get clicked have | Ask for or write a 3–5 word hook separate from the title. Full-bleed photo for YouTube in every look. A "focus" crop on the photo's subject |
| Instagram portrait | The wide layout squeezed in: title top-left, photo box bottom-right, big empty middle | Its own layout: photo fills the top two thirds, title on a band at the bottom |
| Story | Title in the top fifth, where Instagram draws the profile bar; nothing in the bottom third; mostly empty pattern | Keep the title out of the top 14% and bottom 20% (the app's UI), centre the subject, title in the middle third |
| Slide | Calm and fine, but it is the "main" size so every other format inherits a slide composition | Make the photo-led format the main one, not the slide |
| Link preview / blog header | Fine, the original use case. Not offered in Make covers at all | Add "Blog" as a format in Make covers |

## Flow problems

1. **Too many starts.** Home box, the + button, 8 size icons, Board > Make covers, Board > New cover, Board > Blank cover, editor > New, Slate menu > New cover. Two of them lead to different generators (Start uses the 6 Field Notes looks; Make covers uses the 31 taste-ranked looks).
2. **The best flow is hidden.** Make covers only lives on the board. Home's big box opens the older Start dialog.
3. **Naming drifts.** "Make a cover for your next post", "Make covers", "New cover", "Blank cover", "New". Looks vs Styles vs Looks panel.
4. **The board is the wrong landing.** After making, people land on an infinite canvas holding every old set. The minimap shows a long column of past rows. Finding today's covers takes zooming.
5. **Home mislabels sets.** A made cover shows as "YouTube thumbnail" on Home even when it has 4 formats.
6. **Taste is invisible.** The ranking learns from hearts and Use this, but nothing says so, and the first preview is nearly always Magazine and Orbit.
7. **AI needs your own API key.** Settings asks for a Claude key. Most people will never do that, so Ask AI is dead for them, and Kai falls back to pattern matching.
8. **Personal-tool leaks.** Settings shows "Site folder: writes into public/images". That only makes sense for the owner's blog.

## Quality and polish

- Settings drawer shows a native Windows scrollbar with arrow buttons.
- 17 form fields have no id or name (Chrome issue panel); labels for screen readers are missing on some.
- `app.js` is 152 KB and the shipped code is about 450 KB unminified. Fine on a laptop, slow on a phone.
- Board on phone: the toolbar is cut off on the left, the minimap covers the covers, the top buttons wrap onto two lines, Kai covers the search field.

## Fixed in this pass (local, unpushed)

| Commit | Fix |
|---|---|
| ceb2f04 | Make covers shows 3 previews of one photo at one size first (3 drawings, not 12); Use this makes every format |
| ceb2f04 | YouTube titles bigger and wider; previews already follow their format's job |
| ceb2f04 | Title backing now catches busy photos (it checked only the average brightness) |
| ceb2f04 | New covers no longer carry the sample cover's key icon |
| ceb2f04 | Photo search skips verbs and "my": "sourdough", not "sourdough failed" |
| 2014026 | The small label no longer repeats the title |

## How to combine

One flow, three depths:

1. **Home = Make.** The Home box becomes Make covers: what it's about, formats, optional photo or video. Retire the Start dialog; its 6 Field Notes looks join the main pool.
2. **Pick on Home, not the board.** 3 previews appear right under the box. Use this, 3 more, or "other photo".
3. **Your covers.** Use this opens a simple page for that cover: every format in a row, Download all, Kai beside it for changes.
4. **Editor as drill-in.** Click one format to fine-tune it. That's the only way into the editor.
5. **Board as the archive.** The board stays for people who want to lay sets side by side; it stops being where new work lands.

## Where to improve, in order

| # | Work | Why first |
|---|---|---|
| 1 | Ship: push, merge, deploy | Nothing here exists for users until it's live |
| 2 | Home = Make covers, retire Start | Removes the biggest confusion |
| 3 | Per-format layouts for Instagram and Story (safe zones, photo-led) | Half the formats look like squeezed slides |
| 4 | YouTube: full-bleed photo, 3–5 word hook field | The format people judge hardest |
| 5 | Photos: Pexels (no credit needed), subject check, "other photo" button | Off-topic photos sink good layouts |
| 6 | Kai without a key: a small server proxy, or keep it honest about what it can do | Right now it fails quietly |
| 7 | Phone layout for the board, or hide the board on phones | Today it is broken there |

## Research behind this

Apps people use for the same job show a few options at one size, then resize after the pick:

- Adobe Express (Firefly) generates about four options per prompt, then resizes the one you keep. Source: [CapCut roundup](https://www.capcut.com/resource/best-7-ai-thumbnail-generators-for-youtube), secondary.
- Thumbmagic returns two thumbnail variants per generation. Source: [Dreamina roundup](https://dreamina.capcut.com/ai-image/ai-youtube-thumbnail-tools), secondary, by a competitor.
- Microsoft Designer returns several options, then resizes to about 20 social layouts. Source: [Microsoft 365 blog](https://www.microsoft.com/en-us/microsoft-365/blog/?p=269767).
- Canva Magic Design suggests several designs; Magic Switch then resizes, Pro only. Sources: [Canva help](https://www.canva.com/help/use-magic-design/), [Canva Magic Design](https://www.canva.com/magic-design/).

Counts come from secondary sources and change often.
