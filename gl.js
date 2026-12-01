// WebGL2 effect pass on top of the finished cover. Our own shaders, written from The Book of Shaders ideas.
// Every effect is optional: without WebGL2 the cover simply stays as drawn.
export const GL_FX = { none: 'None', bloom: 'Bloom', chroma: 'Chromatic edge', warp: 'Liquid', glass: 'Ribbed glass', beams: 'Light beams', grainblur: 'Grain blur', vignettefx: 'Lens' };
const IDS = { bloom: 1, chroma: 2, warp: 3, glass: 4, beams: 5, grainblur: 6, vignettefx: 7 };

const VS = `#version 300 es
out vec2 v; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); v = p; gl_Position = vec4(p * 2. - 1., 0, 1); }`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D img; uniform vec2 res; uniform int fx; uniform float amt, time; uniform vec2 focus;
in vec2 v; out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
vec3 tx(vec2 uv){ return texture(img, clamp(uv, 0., 1.)).rgb; }
void main(){
  vec2 uv = v; vec3 c = tx(uv); float px = 1. / min(res.x, res.y);
  if (fx == 1) {            // bloom: bright parts spread a soft light
    vec3 b = vec3(0); float tot = 0.;
    for (int i = -5; i <= 5; i++) for (int j = -5; j <= 5; j++) { vec2 d = vec2(i, j) * (2. + 8. * amt) * px * vec2(res.y / res.x, 1.); float w = exp(-float(i * i + j * j) / 18.); b += max(tx(uv + d) - .5, 0.) * w; tot += w; }
    c += b / tot * 4. * amt;
  } else if (fx == 2) {     // chromatic edge: colour fringes grow towards the corners
    vec2 d = (uv - .5) * .02 * amt; c = vec3(tx(uv + d).r, c.g, tx(uv - d).b);
  } else if (fx == 3) {     // liquid: slow noise displacement, loops with time
    float t = time * 6.2831; vec2 q = uv + amt * .035 * (vec2(noise(uv * 3. + vec2(cos(t), sin(t))), noise(uv * 3. + 4.1 + vec2(sin(t), cos(t)))) - .5); c = tx(q);
  } else if (fx == 4) {     // ribbed glass: vertical ribs bend the image
    float n = mix(36., 9., amt), rib = fract(uv.x * n * res.x / res.y * .5); vec2 q = uv + vec2((rib - .5) * .05 * amt, 0); c = tx(q) * (1. - .12 * amt * pow(abs(rib - .5) * 2., 3.)) + .05 * amt * smoothstep(.85, 1., 1. - abs(rib - .5) * 2.);
  } else if (fx == 5) {     // light beams: march from the focus, keep only the bright parts
    vec2 d = (uv - focus) * .55 * amt / 48.; vec3 acc = vec3(0); float w = 1.; vec2 s = uv;
    for (int i = 0; i < 48; i++) { s -= d; acc += max(tx(s) - .45, 0.) * w; w *= .965; }
    c += acc / 48. * 3.5 * amt;
  } else if (fx == 6) {     // grain blur: soft blurred colour with heavy grain
    vec3 b = vec3(0); for (int i = -4; i <= 4; i++) for (int j = -4; j <= 4; j++) b += tx(uv + vec2(i, j) * (6. + 30. * amt) * px * vec2(res.y / res.x, 1.));
    c = mix(c, b / 81., .35 + .65 * amt) + (hash(uv * res + fract(time) * 91.) - .5) * (.08 + .14 * amt);
  } else if (fx == 7) {     // lens: barrel bend plus darker edges
    vec2 p = uv - .5; float r2 = dot(p, p); vec2 q = .5 + p * (1. + .25 * amt * r2); c = tx(q) * (1. - amt * .9 * r2 * 1.6);
  }
  o = vec4(c, 1);
}`;

let gl = null, cvs = null, prog = null, loc = {}, broken = false;
function setup() {
  if (gl || broken) return !!gl;
  try {
    cvs = new OffscreenCanvas(4, 4); gl = cvs.getContext('webgl2', { premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) throw 0;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    for (const k of ['img', 'res', 'fx', 'amt', 'time', 'focus']) loc[k] = gl.getUniformLocation(prog, k);
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    return true;
  } catch (e) { broken = true; gl = null; console.warn('Slate: WebGL effects off', e); return false; }
}
export const glAvailable = () => setup();

// runs the effect over ctx's whole canvas, in place
export function applyGL(ctx, G, focus) {
  if (!G || G.fx === 'none' || !IDS[G.fx] || !setup()) return;
  const src = ctx.canvas, w = src.width, h = src.height;
  if (cvs.width !== w || cvs.height !== h) { cvs.width = w; cvs.height = h; }
  gl.viewport(0, 0, w, h); gl.useProgram(prog);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  gl.uniform1i(loc.img, 0); gl.uniform2f(loc.res, w, h); gl.uniform1i(loc.fx, IDS[G.fx]); gl.uniform1f(loc.amt, G.amount ?? .5); gl.uniform1f(loc.time, G.time || 0);
  gl.uniform2f(loc.focus, focus.x, 1 - focus.y);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(cvs, 0, 0); ctx.restore();
}
