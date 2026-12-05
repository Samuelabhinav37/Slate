// Connects this page to the Slate MCP server on your computer, when you allow it.
// Off by default; turn on in Settings, or open Slate with ?connect.
const PORT = 7457, KEY = 'slate:connect';
const METHODS = ['get', 'set', 'patch', 'undo', 'shuffle', 'ideas', 'snapshot', 'options', 'image', 'looks',
  'boardRead', 'boardNote', 'boardAddImage', 'boardFind', 'boardRemove', 'boardFocus', 'boardImage', 'designGet', 'designNew', 'designChange', 'designPhoto', 'designImage', 'makeSet', 'designZip'];
let ws = null, timer = 0;

export const wanted = () => localStorage.getItem(KEY) === '1';
export function allow(on) { localStorage.setItem(KEY, on ? '1' : '0'); on ? connect() : stop(); }

function connect() {
  clearTimeout(timer);
  if (!wanted() || ws) return;
  ws = new WebSocket(`ws://127.0.0.1:${PORT}`);
  ws.onopen = () => window.slate.setBridge('on');
  ws.onclose = () => { ws = null; window.slate.setBridge('off'); if (wanted()) timer = setTimeout(connect, 2000); };
  ws.onerror = () => {};
  ws.onmessage = async e => {
    let m; try { m = JSON.parse(e.data); } catch { return; }
    if (!METHODS.includes(m.method)) return ws?.send(JSON.stringify({ id: m.id, error: 'Unknown method' }));
    try { ws?.send(JSON.stringify({ id: m.id, result: (await window.slate[m.method](...(m.args || []))) ?? null })); }
    catch (err) { ws?.send(JSON.stringify({ id: m.id, error: err.message || String(err) })); }
  };
}
function stop() { clearTimeout(timer); ws?.close(); ws = null; window.slate.setBridge('off'); }

if (new URLSearchParams(location.search).has('connect')) localStorage.setItem(KEY, '1');
window.slate.bridge = { allow, wanted };
connect();
