// Free layers you add yourself: text boxes, rectangles, circles, lines and arrows.
// Like Adobe Express and Canva, each is a box (left, top, width, height in design space fractions) with rotation, colour
// and opacity, and the list order is the layer order. Colours can be theme keys (ink, acc, line, bg) so a new Look recolours them.
import { W, H, FONTS } from './engine.js';

export const NEW = {
  heading: () => ({ type: 'text', text: 'Add a heading', font: 'Inter', w: 700, size: 72, x: .08, y: .1, width: .6, align: 'left', color: 'ink', upper: false, tracking: -.02, leading: 1.05, rotate: 0, opacity: 1, shadow: false, outline: 0 }),
  subheading: () => ({ type: 'text', text: 'Add a subheading', font: 'Inter', w: 600, size: 40, x: .08, y: .4, width: .55, align: 'left', color: 'ink', upper: false, tracking: 0, leading: 1.15, rotate: 0, opacity: 1 }),
  body: () => ({ type: 'text', text: 'Add a little bit of body text', font: 'Inter', w: 400, size: 24, x: .08, y: .6, width: .45, align: 'left', color: 'ink', upper: false, tracking: 0, leading: 1.35, rotate: 0, opacity: 1 }),
  rect: () => ({ type: 'rect', x: .4, y: .3, w: .2, h: .4 * W / H * .5, color: 'acc', fill: true, stroke: 4, radius: 0, rotate: 0, opacity: 1 }),
  ellipse: () => ({ type: 'ellipse', x: .42, y: .3, w: .16, h: .16 * W / H, color: 'acc', fill: true, stroke: 4, rotate: 0, opacity: 1 }),
  line: () => ({ type: 'line', x: .3, y: .5, w: .4, h: 0, color: 'ink', stroke: 4, arrow: false, rotate: 0, opacity: 1 }),
  arrow: () => ({ type: 'line', x: .3, y: .5, w: .4, h: 0, color: 'ink', stroke: 4, arrow: true, rotate: 0, opacity: 1 }),
};
export const colourOf = (it, t) => t[it.color] || it.color;
const weightOf = it => FONTS[it.font] ? FONTS[it.font].w : String(it.w || 400);

// wrap a text item into lines; sizes are in design px
export function textLines(c, it) {
  c.font = `${weightOf(it)} ${it.size}px "${it.font}"`; c.letterSpacing = `${it.tracking * it.size}px`;
  const maxW = it.width * W, lines = [];
  for (const para of String(it.upper ? it.text.toUpperCase() : it.text).split('\n')) {
    let cur = '';
    for (const w of para.split(/ +/)) { const s = cur ? cur + ' ' + w : w; if (c.measureText(s).width > maxW && cur) { lines.push(cur); cur = w; } else cur = s; }
    lines.push(cur);
  }
  return lines;
}
// the box in design px; lines need about 2 px of room so a line item stays easy to grab
export function itemBox(it, c) {
  if (it.type === 'text') { const n = c ? textLines(c, it).length : 1; return { x: it.x * W, y: it.y * H, w: it.width * W, h: n * it.size * it.leading }; }
  if (it.type === 'line') { const pad = Math.max(10, it.stroke * 2); return { x: it.x * W, y: it.y * H - pad, w: it.w * W, h: pad * 2 }; }
  return { x: it.x * W, y: it.y * H, w: it.w * W, h: it.h * H };
}

export function drawItems(c, R, t, hide = -1) {
  (R.items || []).forEach((it, i) => {
    if (i === hide) return;                 // the one being typed into is shown by the editor instead
    const b = itemBox(it, c), col = colourOf(it, t);
    c.save(); c.globalAlpha = it.opacity ?? 1;
    c.translate(b.x + b.w / 2, b.y + b.h / 2); c.rotate((it.rotate || 0) * Math.PI / 180); c.translate(-b.w / 2, -b.h / 2);
    c.fillStyle = c.strokeStyle = col; c.lineWidth = it.stroke || 1; c.lineCap = c.lineJoin = 'round';
    if (it.type === 'text') {
      const lines = textLines(c, it); c.textBaseline = 'top';
      if (it.shadow) { c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = it.size * .18; c.shadowOffsetY = it.size * .06; }
      lines.forEach((l, k) => {
        const lw = c.measureText(l).width, x = it.align === 'center' ? (b.w - lw) / 2 : it.align === 'right' ? b.w - lw : 0, y = k * it.size * it.leading + (it.size * it.leading - it.size) / 2;
        if (it.outline > 0) { c.lineWidth = it.outline * 2; c.strokeStyle = t.bg; c.strokeText(l, x, y); }   // drawn under the fill, so the outline sits outside the letters
        c.fillText(l, x, y);
      });
    } else if (it.type === 'rect') {
      c.beginPath(); c.roundRect(0, 0, b.w, b.h, Math.min(b.w, b.h) / 2 * (it.radius || 0)); it.fill ? c.fill() : c.stroke();
    } else if (it.type === 'ellipse') {
      c.beginPath(); c.ellipse(b.w / 2, b.h / 2, Math.abs(b.w / 2), Math.abs(b.h / 2), 0, 0, Math.PI * 2); it.fill ? c.fill() : c.stroke();
    } else if (it.type === 'line') {
      const y = b.h / 2, head = Math.max(10, it.stroke * 3.2);
      c.beginPath(); c.moveTo(0, y); c.lineTo(it.arrow ? b.w - head * .6 : b.w, y); c.stroke();
      if (it.arrow) { c.beginPath(); c.moveTo(b.w, y); c.lineTo(b.w - head, y - head * .6); c.lineTo(b.w - head, y + head * .6); c.closePath(); c.fill(); }
    }
    c.restore();
  });
}
