// What this person likes, learned on this device only. Actions give points to tags; points fade with a 30 day half-life.
export const WEIGHTS = { download: 5, heart: 4, pick: 3, keep: 3, preview: .5, skip: -1, undo: -2 };
const HALF = 30 * 864e5;

export function record(p, tags, action, now = Date.now()) {
  const w = WEIGHTS[action] ?? 0;
  for (const t of new Set(tags)) { const e = p[t] || { s: 0, t: now }; e.s = e.s * .5 ** ((now - e.t) / HALF) + w; e.t = now; p[t] = e; }
  return p;
}
export const value = (p, t, now = Date.now()) => p[t] ? p[t].s * .5 ** ((now - p[t].t) / HALF) : 0;
export const score = (p, tags, now) => tags.reduce((a, t) => a + value(p, t, now), 0);

// best matches first; every fifth slot goes to something from the lower half so taste can still grow
export function rank(p, items, tagsOf, { explore = true, rand = Math.random } = {}) {
  const top = items.map((it, i) => [it, score(p, tagsOf(it)), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]);
  if (!explore) return top;
  const low = top.splice(Math.ceil(top.length / 2)), out = [];
  for (let i = 0; top.length || low.length; i++) out.push((i % 5 === 4 && low.length) || !top.length ? low.splice(Math.floor(rand() * low.length), 1)[0] : top.shift());
  return out;
}
// nearest items by shared tags
export function moreLike(tags, items, tagsOf) {
  const a = new Set(tags);
  return items.map(it => { const b = tagsOf(it); return [it, b.filter(t => a.has(t)).length / (new Set([...a, ...b]).size || 1)]; }).sort((x, y) => y[1] - x[1]).map(x => x[0]);
}
// the plain words a person would recognise, strongest first
export const liked = (p, n = 5, now) => Object.keys(p).filter(t => !t.includes(':') && value(p, t, now) > 1).sort((a, b) => value(p, b, now) - value(p, a, now)).slice(0, n);
