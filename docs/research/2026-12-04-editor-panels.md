# How editors handle a selected photo and its panels (Mobbin, 2026-12-04)

Notes to check against the user's Figma, Canva and Adobe Express videos.

## Figma (UI3)
- Right panel follows the selection: Alignment icons, Position X Y, Dimensions W H, Rotation, then Appearance (opacity slider + number + eye, corner radius, blend mode), then Fill, Stroke, Effects, each with "+"
- Empty sections are one line with "+", like Paper
- Floating toolbar for images (crop, adjust, Effects) sits above the canvas top centre, not on the object
- https://mobbin.com/screens/7fa6ee08-0c06-493f-a74f-f7afe12c72f4 , https://mobbin.com/screens/191cfaed-67f6-4b79-8573-002d8639ec06

## Canva
- Selecting a photo puts a context bar along the top of the canvas: Edit, Replace, BG Remover, Eraser, colour dots, border, corner, crop, Flip, transparency, Animate, Position
- A small bar under/over the object: Ask Canva, rotate, lock, duplicate, delete, "…" (right-click style menu with shortcuts: Copy, Copy style, Paste, Duplicate, Delete, Layer, Align to page, Lock)
- Each bar button opens a small popover right under it (Flip H/V, Transparency slider + number, stroke styles + weight)
- "Edit" opens a left panel: Select All / Element / Area, Tools grid, Filters row, Shadows
- Adjust: Auto-adjust button, White balance (Temperature, Tint), Light (Brightness, Contrast, Highlights, Shadows ...), Texture (Sharpness, Clarity, Vignette), Reset adjustments pinned at the bottom
- Every slider has a number box; colour sliders show the colour in the track
- https://mobbin.com/screens/46b03a28-a767-4137-953d-71d3309e0bbc , https://mobbin.com/screens/9a0cd93d-2b46-49b2-89e0-956599061933 , https://mobbin.com/screens/b27ab047-2b29-45d8-9d77-861c022bff71

## Adobe Express
- Selected photo: small floating bar above it with words not icons only (Opacity, Apply adjustments, Apply effects, crop, replace, delete, "…")
- Left panel with tabs Edit / Effects / Animation
- Edit: AI tools as picture tiles (Remove background, Erase, Remove object, Insert object), then plain buttons Adjust, Corners, Position, Opacity
- Adjustments: Light (Contrast, Brightness, Highlights, Shadows), Color (Saturation with a colour track, Warmth blue to yellow), Detail (Sharpen, Blur), Reset all at the bottom, number box per slider
- Effects: Filters, Tones, Shadow as thumbnail grids with "None" first and "View all"
- https://mobbin.com/screens/15393f71-78ed-4543-8503-62789ef324e1 , https://mobbin.com/screens/2159160d-fbbf-4d3b-85db-9768b8e472d8

## Others
- Telegram editor: one long right column of sliders, value in the label row, centre-zero tracks fill from the middle
- Squarespace, Wix: right or left Adjust column with an icon per slider, Reset at the bottom, Auto Enhance toggle

## What repeats everywhere
1. Number box next to every slider
2. Groups: Light, Colour, Detail or Texture, with one Reset all at the bottom
3. Centre-zero sliders fill from the middle; colour sliders paint their track
4. Filters or looks are thumbnail grids with None first
5. A small bar near the selection for quick actions, the full panel for detail
6. Right-click / "…" menu with shortcuts

## Already in Slate's mockup v3.1
1 to 3, 5, 6. Missing: Auto button, Detail group (sharpen, blur), "None" first in Effects

## Watch for in the videos
- What opens when you click a bar button: popover, panel, or both
- Does the panel change when nothing is selected
- Live preview while dragging, and does undo take one step per drag
- How text editing starts and ends (double click, Escape, click outside)

## From the user's videos (2026-12-04)
- Figma (16 s): left rail switches the left panel (File = Pages + Layers tree, Assets, Tools). Nothing selected: right panel shows Page colour + %, Styles +, Export (1x, PNG, Export button). Text layer selected (click in layers list or canvas): right panel becomes Text with Position (align icons, X Y, rotation), Layout (resizing, W H), Appearance (opacity, radius), Typography (font, weight, size, line height, letter spacing, align), Fill +. Selection on canvas shows only an outline and a size tag (66 x 18). Tool dock bottom centre
- Canva (40 s, editor in the last 6 s): text selected gives a wide bar along the top of the canvas (font, - 16 +, colour A, B I U S, aA, align, list, spacing, transparency, Effects, Animate, Position, copy style) plus a small bar above the text (Ask Canva, rotate, lock, ...). Left panel stays the library (Uploads)
- Adobe Express (57 s): home, Get started size picker (Custom size, Square, Landscape, Portrait), empty editor with a small floating bar above the page (Edit page, Resize) when nothing is selected; recording ends on a loading screen
