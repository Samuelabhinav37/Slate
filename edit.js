// Geometry for the canvas editor: hit tests, snapping and align. Pure functions, so they are tested without a browser.
// Boxes are { x, y, w, h } in design pixels.

// is (x, y) inside a box turned by deg around its centre
export function hitTurned(b, deg, x, y) {
  if (!b) return false;
  const a = -(deg || 0) * Math.PI / 180, dx = x - (b.x + b.w / 2), dy = y - (b.y + b.h / 2);
  const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
  return Math.abs(lx) <= b.w / 2 && Math.abs(ly) <= b.h / 2;
}

// snap a moving box to the cover's edges and centre and to other boxes' edges and centres, like Canva's smart guides.
// Returns the extra shift to apply and the guide lines to show (null when nothing snapped).
export function snapMove(b, others, W, H, tol) {
  const xs = [0, W / 2, W], ys = [0, H / 2, H];
  for (const o of others) { xs.push(o.x, o.x + o.w / 2, o.x + o.w); ys.push(o.y, o.y + o.h / 2, o.y + o.h); }
  const best = (lines, edges) => {
    let d = null, at = null;
    for (const l of lines) for (const e of edges) { const k = l - e; if (Math.abs(k) <= tol && (d === null || Math.abs(k) < Math.abs(d))) { d = k; at = l; } }
    return [d || 0, at];
  };
  const [dx, gx] = best(xs, [b.x, b.x + b.w / 2, b.x + b.w]), [dy, gy] = best(ys, [b.y, b.y + b.h / 2, b.y + b.h]);
  return { dx, dy, gx, gy };
}

// one box aligns to the cover; several align to the box around them all. Returns [dx, dy] per box.
export function alignShift(boxes, how, W, H) {
  const one = boxes.length === 1;
  const L = one ? 0 : Math.min(...boxes.map(b => b.x)), T = one ? 0 : Math.min(...boxes.map(b => b.y));
  const Rr = one ? W : Math.max(...boxes.map(b => b.x + b.w)), B = one ? H : Math.max(...boxes.map(b => b.y + b.h));
  return boxes.map(b => {
    if (how === 'left') return [L - b.x, 0];
    if (how === 'centre') return [(L + Rr) / 2 - (b.x + b.w / 2), 0];
    if (how === 'right') return [Rr - (b.x + b.w), 0];
    if (how === 'top') return [0, T - b.y];
    if (how === 'middle') return [0, (T + B) / 2 - (b.y + b.h / 2)];
    if (how === 'bottom') return [0, B - (b.y + b.h)];
    return [0, 0];
  });
}
