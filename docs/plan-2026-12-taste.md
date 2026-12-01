# Slate plan: layers, looks and taste

How to make Slate covers look premium, help people with no creative direction, and learn what each person likes.

## 1. Every cover is four layers

Every good post image is built the same way. Slate should show it that way too.

| Layer | What it is | Examples |
|---|---|---|
| **Base** | What fills the frame | Colour, gradient, mesh, texture, photo, line art |
| **Subject** | What the post is about | Your photo, a topic image, an icon or symbol, a product shot |
| **Text** | What the reader needs to know | Kicker, title, short line, byline |
| **Finish** | Small things that make it feel made | Details, stickers, grain, light effects, frame |

What changes:
- The rail becomes **Base, Subject, Text, Finish**, plus **For you** at the top and **Make** for sizes. Today's panels move under these (Styles and Colours go into Base, Photos and Elements into Subject).
- Each layer has a **Shuffle this layer** button. People can keep the text and only try new bases, which is the most common thing they want.
- A small layer strip on the canvas (four chips) shows what is on each layer and selects it.

## 2. Looks: whole covers, not single settings

A **Look** is a full recipe for all four layers, with a name and tags. Examples: *Night sky*, *Swiss editorial*, *Scrapbook*, *Crossword*, *Soft grain*, *Blueprint*.

For someone with no time and no direction:
1. **Make:** say what it is for (sizes) and type the title.
2. **Add a photo or skip.**
3. **Pick one of 6 finished covers.** Each is a Look filled with their title, photo and sizes. One click and they are done.
4. **Optional:** change one layer, or move things.

Looks come from three places: ones we ship (the monthly loop), ones they save (the heart), and **Make another like this**, which copies the last cover's Look onto a new title. That last one matters most. People who post often want a series that looks the same.

**Brand kit (later):** save fonts, colours and a logo once, and every Look uses them.

## 3. Premium by default

Premium mostly comes from restraint and good typography, not more effects.

- **Type pairs, not single fonts.** A display font plus a text font, set by us: *Fraunces + Inter*, *Instrument Serif + Geist*, *Space Grotesk + IBM Plex Mono*, *Playfair + Source Sans*. The kicker is small caps with wide letter spacing, the title is tight, and sizes follow a scale from the short side.
- **Text that fits itself.** The title shrinks or wraps to fit its box and never runs into the safe zone or the subject.
- **Contrast check.** Slate checks text against what is under it and adds a soft scrim or picks a lighter or darker ink when it fails (WCAG 4.5 to 1).
- **Guardrails.** At most 3 colours plus ink, at most 2 details, nothing in the outer 5%. Grain on, but quiet.
- **Better bases.** Mesh and grain gradients, paper, and duotone photos are where most premium covers start, so they get the most care.

## 4. All the Google Fonts

About 1,700 families, all free (OFL or Apache).
- Load from **Fontsource** (`api.fontsource.org`, served from jsDelivr): no key and allowed from any site, and Google never sees the visitor. Loading straight from Google Fonts also works, but sends each visitor's IP to Google.
- The font picker gets search, categories (serif, sans, display, mono, handwriting) and **Used in your covers** at the top.
- Fonts load only when picked or previewed. The recipe stores the family name, so a shared link loads the same font.
- Check the Fontsource API on Context7 before building.

## 5. Taste: learn what each person likes, on their device

Like Instagram showing more bikes after you look at bikes, but private: nothing leaves the browser.

**Signals and weights:**

| Action | Weight |
|---|---|
| Downloaded or saved into site | +5 |
| Heart | +4 |
| Picked a Look or style | +3 |
| Kept it after trying it (did not undo within a minute) | +2 |
| Previewed for more than 2 seconds | +0.5 |
| Skipped in the feed | −1 |
| Picked, then undid at once | −2 |

**How:** every Look, style, theme, font pair and layout has tags (dark, warm, calm, bold, technical, photo, paper, serif). Each action adds its weight to those tags in a small taste profile. Old signals fade (half-life of about 30 days), so taste can change.

**Using it:**
- **For you** ranks Looks by how well their tags match the profile.
- **More like this** on any card finds the nearest Looks by shared tags.
- **About 1 in 5 suggestions is something new** that does not match yet, so people do not get stuck in one look. Instagram mixes in unfamiliar posts the same way.
- **Your usual** chip: the Look they used most in the last month, one click.

A **Taste** page in Settings shows what Slate learned ("You like dark, calm, serif") with a reset button, so it never feels creepy.

## 6. Keep it fresh: the style feed

Higgsfield and Lightroom both show your own image in many looks and let you decide fast. Slate does the same.

- **Try styles:** a full-screen feed showing *your* cover in one new Look at a time. Keys: right arrow or L to keep, left arrow or S to skip, up arrow for more like this. Each answer feeds the taste profile.
- **New this month:** new Looks from the monthly style loop appear in the feed first with a small *New* label, so people meet them without searching.
- **Strength slider on Looks**, like Lightroom presets: 0 to 100% blends from the current cover to the Look.
- **Before and after:** hold B (or press the split button) to compare with the cover before the last Look.

## 7. Making the Slate app itself feel premium

- Fewer controls on screen: one panel per layer, advanced settings folded under *More*.
- One accent colour, calm motion (150 to 200 ms), real thumbnails everywhere, no empty states without a picture.
- Big canvas, quiet chrome, Geist or Inter for the UI.

## Order of work

1. Four-layer rail and layer strip (mockup first)
2. Looks as recipes with tags, 12 to start, plus *Make another like this*
3. Type pairs, text that fits, contrast check
4. Fontsource font picker with search
5. Taste profile, For you, More like this, Taste page
6. Try styles feed with keep and skip, strength slider, before and after
7. Brand kit

## Open questions

- Should the rail change to Base, Subject, Text, Finish now, or should the layers first appear as a strip while today's rail stays?
- Fontsource (private, no key) or Google Fonts directly (simpler, sends IP to Google)?
- Should the style feed open on its own the first time, or wait for a click?
