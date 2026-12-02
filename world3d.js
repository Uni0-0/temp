// 3D 배경: 숲길 → 기차역 → 호수와 배 → 연회장 → 탑 → 갈림길.
// 불러오기에 실패하면 아무 일도 하지 않고, 원래의 그림 배경이 그대로 쓰인다.
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const world = document.getElementById('world'), stage = document.getElementById('stage');
const slides = [...document.querySelectorAll('.slide')];
const canvas = document.createElement('canvas'); canvas.id = 'world3d';
const fade = document.createElement('div'); fade.id = 'fade3d';
const css = document.createElement('style');
css.textContent = `
#world3d{position:absolute;inset:0;width:100%;height:100%;display:block}
#fade3d{position:absolute;inset:0;background:#0B1020;opacity:0;transition:opacity .38s ease;pointer-events:none}
#fade3d.on{opacity:1}
#world.w3d>*:not(#world3d):not(#fade3d){display:none!important}
#stage.dark3d .slide h2,#stage.dark3d .slide .sub,#stage.dark3d .slide .kicker,#stage.dark3d .divider p,#stage.dark3d .divider p b{color:#fff!important;text-shadow:0 0 6px #000,0 0 14px #000,0 0 22px #000!important}
#stage.dark3d .divider .kicker{color:#1A1A1A!important;text-shadow:none!important}`;
document.head.appendChild(css);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let RES = 0; const SIZES = [[1280, 720], [960, 540], [640, 360]];
renderer.setSize(...SIZES[RES], false);
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 1200);
const hemi = new THREE.HemisphereLight(0xffffff, 0x88aa88, 1.2); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(30, 60, 40); scene.add(sun);
scene.add(cam);
const D = () => window.dobbyState || {}, dobbyEl = document.getElementById('dobby3d');

// ── 도우미 ──
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, R = (a, b) => a + rnd() * (b - a);
const TAU = Math.PI * 2, PI = Math.PI, clamp = x => Math.min(1, Math.max(0, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const nz = (x, z) => Math.sin(x * .05 + 1.3) * Math.cos(z * .043 + .7) * .5 + Math.sin(x * .11 + z * .07) * .25 + Math.sin(z * .13 - x * .031 + 2) * .25;
const G = p => { const g = new THREE.Group(); if (p) p.add(g); return g; };
const TV = Math.tan(25 * PI / 180), TH = TV * 16 / 9;
// 카메라 p에서 볼 때 점 t가 화면의 (nx, ny)(−1~1, 오른쪽·위가 +)에 오도록 바라볼 점을 구한다
function aim(p, t, nx, ny){ const dx = t[0] - p[0], dy = t[1] - p[1], dz = t[2] - p[2];
  const yaw = Math.atan2(dx, -dz) - Math.atan(nx * TH), pit = Math.atan2(dy, Math.hypot(dx, dz)) - Math.atan(ny * TV), c = Math.cos(pit) * 40;
  return [p[0] + Math.sin(yaw) * c, p[1] + Math.sin(pit) * 40, p[2] - Math.cos(yaw) * c]; }
const _tc = new THREE.PerspectiveCamera();
function place(obj, p, L, nx, ny, d){ _tc.position.set(...p); _tc.lookAt(...L); _tc.updateMatrixWorld(); obj.position.set(nx * TH * d, ny * TV * d, -d).applyMatrix4(_tc.matrixWorld); obj.quaternion.copy(_tc.quaternion); }
const camPt = (v, nx, ny, d) => cam.localToWorld(v.set(nx * TH * d, ny * TV * d, -d));

const MAT = {
  flat: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: .92, side: THREE.DoubleSide }),
  smooth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }),
  lit: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  cloud: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .93, fog: false }),
  beam: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
};
const gBox = (w, h, d) => new THREE.BoxGeometry(w, h, d), gCyl = (r1, r2, h, s = 12) => new THREE.CylinderGeometry(r1, r2, h, s),
  gCone = (r, h, s = 12, hs = 1) => new THREE.ConeGeometry(r, h, s, hs), gIco = (r, d = 1) => new THREE.IcosahedronGeometry(r, d),
  gLathe = (pts, s = 12) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s);
const gothShape = (w, h) => { const s = new THREE.Shape(), r = w / 2, sh = Math.max(h - w * .9, h * .35); s.moveTo(-r, 0); s.lineTo(r, 0); s.lineTo(r, sh); s.quadraticCurveTo(r, sh + (h - sh) * .6, 0, h); s.quadraticCurveTo(-r, sh + (h - sh) * .6, -r, sh); s.closePath(); return s; };
const gGoth = (w, h) => new THREE.ShapeGeometry(gothShape(w, h), 5);
const gPrism = (w, h, len) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g; };
const gWedge = (l, h, w) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(l, 0); s.lineTo(0, h); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); return g; };
const gHat = (r, h, s = 10) => gLathe([[r * .9, -.14], [r, 0], [r * .8, h * .08], [r * .5, h * .3], [r * .22, h * .62], [.02, h]], s);   // 처마가 벌어진 뾰족지붕
const lumpy = (g, a = .12, ph = 0, xz = false) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++){ const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + a * Math.sin(x * 5.1 + y * 7.3 + z * 3.7 + ph) + a * .5 * Math.sin(x * 11.3 - z * 8.1 + ph * 2); p.setXYZ(i, x * f, xz ? y : y * f, z * f); } return g; };

// 여러 도형을 색(꼭짓점 색)과 함께 한 덩어리로 합친다. 그리는 횟수를 줄이고, 면마다 색을 조금씩 달리해 도형 티를 없앤다.
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _c2 = new THREE.Color();
class Batch {
  constructor(){ this.b = {}; this.pre = null; }
  buf(k){ return this.b[k] || (this.b[k] = { pos: [], nor: [], col: [] }); }
  at(x, y, z, ry, s, fn){ const old = this.pre, m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), new THREE.Vector3(s || 1, s || 1, s || 1)); this.pre = old ? old.clone().multiply(m) : m; fn(); this.pre = old; return this; }
  // o: k(재질 종류) s(크기) rx ry rz order c2(위쪽 색) ao(아래를 어둡게) j(면마다 색 흔들기)
  add(geo, color, x = 0, y = 0, z = 0, o = {}){
    const g = geo.index ? geo.toNonIndexed() : geo, s = o.s === undefined ? [1, 1, 1] : (Array.isArray(o.s) ? o.s : [o.s, o.s, o.s]);
    _e.set(o.rx || 0, o.ry || 0, o.rz || 0, o.order || 'XYZ'); _m.compose(_v.set(x, y, z), _q.setFromEuler(_e), _s.set(...s)); if (this.pre) _m.premultiply(this.pre);
    g.applyMatrix4(_m);
    const p = g.attributes.position.array, nr = g.attributes.normal.array, n = p.length / 3, B = this.buf(o.k || 'flat');
    let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < p.length; i += 3){ if (p[i] < y0) y0 = p[i]; if (p[i] > y1) y1 = p[i]; }
    _c.set(color); if (o.c2 !== undefined) _c2.set(o.c2); const dy = (y1 - y0) || 1; let f = 1;
    for (let i = 0; i < n; i++){ const t = (p[i * 3 + 1] - y0) / dy; let r = _c.r, gg = _c.g, b = _c.b;
      if (o.c2 !== undefined){ r += (_c2.r - r) * t; gg += (_c2.g - gg) * t; b += (_c2.b - b) * t; }
      if (o.j && i % 3 === 0) f = 1 + (rnd() - .5) * 2 * o.j;
      const a = (o.ao ? 1 - o.ao * (1 - t) * (1 - t) : 1) * f;
      B.pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); B.nor.push(nr[i * 3], nr[i * 3 + 1], nr[i * 3 + 2]); B.col.push(r * a, gg * a, b * a); }
    return this;
  }
  tri(a, b, c, col, k = 'flat'){ const B = this.buf(k); B.pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); B.nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0); for (let i = 0; i < 3; i++) B.col.push(col.r, col.g, col.b); return this; }
  quad(a, b, c, d, col, k){ return this.tri(a, b, c, col, k).tri(a, c, d, col, k); }
  build(parent){ const grp = G(parent); for (const k in this.b){ const B = this.b[k], g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.pos), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(B.nor), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(B.col), 3));
      const m = new THREE.Mesh(g, MAT[k]); m.name = k; grp.add(m); } return grp; }
}
// 두 점을 잇는 막대
const seg = (b, A, B, th, color, o = {}) => { const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], L = Math.hypot(dx, dy, dz); b.add(gBox(th, o.h || th, L), color, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2, { ...o, ry: Math.atan2(dx, dz), rx: -Math.asin(dy / L), order: 'YXZ' }); };
const _d = new THREE.Object3D();
function instances(parent, proto, items){ const out = []; if (!items.length) return out;
  proto.children.forEach(ch => { const im = new THREE.InstancedMesh(ch.geometry, ch.material, items.length);
    items.forEach((it, i) => { _d.position.set(it.x, it.y || 0, it.z); _d.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0); const s = it.s || 1; _d.scale.set(it.sx || s, it.sy || s, it.sz || s); _d.updateMatrix(); im.setMatrixAt(i, _d.matrix); if (it.c) im.setColorAt(i, it.c); });
    im.frustumCulled = false; parent.add(im); out.push(im); }); return out; }
function canvasTex(w, h, draw, rx = 1, ry = 1){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; }
const HALO = canvasTex(128, 128, x => { const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.22, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); });
const halo = (color, size, x, y, z, p, op = .8) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(size); s.position.set(x, y, z); if (p) p.add(s); return s; };
function label(text, bg, w = 256, h = 80){
  const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = `800 ${h * 1.05}px Pretendard, "Malgun Gothic", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, c.width / 2, c.height / 2 + 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t });
}

// ── 하늘: 위아래로 색이 변하고, 해·달 둘레가 번진다 ──
const SU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, glow: { value: 0 }, cosR: { value: 2 }, discCol: { value: new THREE.Color() } };
const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: SU,
  vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform vec3 top, hor, low, sunDir, sunCol, discCol; uniform float glow, cosR; varying vec3 d;
void main(){ vec3 n = normalize(d); float h = n.y;
  vec3 c = h > 0.0 ? mix(hor, top, pow(smoothstep(0.0, 0.62, h), 0.75)) : mix(hor, low, smoothstep(0.0, -0.2, h));
  float s = max(dot(n, sunDir), 0.0);
  c += sunCol * (pow(s, 5.0) * 0.22 + pow(s, 50.0) * 0.5) * glow;
  c = mix(c, discCol, smoothstep(cosR, cosR + 0.0005, s));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}` }));
dome.renderOrder = -10; dome.frustumCulled = false; scene.add(dome);
function stars(parent, n, spread = 700){ const sp = new Float32Array(n * 3); for (let i = 0; i < n * 3; i += 3){ const a = R(0, TAU), e = R(.06, 1.5); sp[i] = Math.cos(a) * Math.cos(e) * spread; sp[i + 1] = Math.sin(e) * spread; sp[i + 2] = Math.sin(a) * Math.cos(e) * spread; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); const pts = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: .85 })); pts.frustumCulled = false; parent.add(pts); return pts; }

// ── 땅·길·나무·산·구름 ──
function terrain(parent, w, d, cx, cz, cell, hfn, colfn, jit = .05){
  const nx = Math.round(w / cell), nd = Math.round(d / cell), b = new Batch(), c = new THREE.Color();
  const P = (i, j) => { const x = cx - w / 2 + i * w / nx, z = cz - d / 2 + j * d / nd; return [x, hfn(x, z), z]; };
  for (let j = 0; j < nd; j++) for (let i = 0; i < nx; i++){ const a = P(i, j), b1 = P(i + 1, j), c1 = P(i + 1, j + 1), d1 = P(i, j + 1);
    colfn((a[0] + c1[0]) / 2, (a[2] + c1[2]) / 2, (a[1] + c1[1]) / 2, c); c.multiplyScalar(1 + (rnd() - .5) * 2 * jit); b.tri(a, d1, b1, c); c.multiplyScalar(1 + (rnd() - .5) * jit); b.tri(b1, d1, c1, c); }
  return b.build(parent);
}
// 길: 가장자리가 흙빛으로 번지고, 판돌마다 색이 조금씩 다른 띠
function ribbon(b, pt, n, wid, hfn, col, edge, lift = .1){
  let prev = null; const c = new THREE.Color(), ce = new THREE.Color(edge);
  for (let i = 0; i <= n; i++){ const t = i / n, [x, z] = pt(t), [xa, za] = pt(Math.max(0, t - .002)), [xb, zb] = pt(Math.min(1, t + .002));
    let tx = xb - xa, tz = zb - za; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; const nx = tz, nzz = -tx, w = wid * (1 + .13 * Math.sin(i * 1.7) + .07 * Math.sin(i * .6 + 1));
    const P = (k, up) => { const px = x + nx * k, pz = z + nzz * k; return [px, hfn(px, pz) + up, pz]; };
    const cur = [P(-w - .9, .02), P(-w, lift), P(0, lift + .03), P(w, lift), P(w + .9, .02)];
    if (prev){ b.quad(prev[0], prev[1], cur[1], cur[0], ce); b.quad(prev[3], prev[4], cur[4], cur[3], ce);
      c.set(col).multiplyScalar(1 + (rnd() - .5) * .12); b.quad(prev[1], prev[2], cur[2], cur[1], c); c.set(col).multiplyScalar(1 + (rnd() - .5) * .12); b.quad(prev[2], prev[3], cur[3], cur[2], c); }
    prev = cur; }
}
const mk = fn => { const b = new Batch(); fn(b); return b.build(); };
const TREE = [
  mk(b => { b.add(gCyl(.13, .24, 1.9, 6), 0x5A4636, 0, .9, 0);                                            // 침엽수
    [[1.6, 2.5, 1.1], [1.28, 2.3, 2.2], [.96, 2.1, 3.2], [.62, 1.9, 4.2]].forEach(([r, h, y]) => b.add(gCone(r, h, 7), 0x2C6E50, R(-.07, .07), y + h / 2, R(-.07, .07), { c2: 0x62A873, ry: R(0, 6), rz: R(-.05, .05), j: .08 })); }),
  mk(b => { b.add(gCyl(.15, .3, 2.8, 6), 0x5E4A3A, 0, 1.3, 0, { rz: .05 });                                // 둥근 활엽수
    [[1.55, 0, 3.9, 0, .86], [1.15, .95, 3.3, .3, .9], [1.05, -.85, 3.5, -.4, .9], [.95, .15, 4.9, .2, .9], [.9, -.2, 3.2, .95, .85]].forEach(([r, x, y, z, sy], k) => b.add(lumpy(gIco(1, 1), .13, k * 1.7), 0x3F8650, x, y, z, { s: [r, r * sy, r], c2: 0x8FC873, j: .06, ry: k })); }),
  mk(b => { b.add(gCyl(.09, .16, 2.2, 5), 0x8A7B66, 0, 1.1, 0); b.add(lumpy(gIco(1, 1), .1, 3), 0x4D9058, 0, 4.1, 0, { s: [.85, 2.5, .85], c2: 0xA6CF82, j: .06 }); }),   // 키 큰 미루나무
];
const BUSH = mk(b => { b.add(lumpy(gIco(1, 1), .14, 1), 0x3F8650, 0, .5, 0, { s: [1.1, .7, 1], c2: 0x86C070, j: .06 }); b.add(lumpy(gIco(1, 1), .14, 4), 0x3F8650, .8, .4, .3, { s: [.7, .5, .7], c2: 0x86C070, j: .06 }); });
const ROCK = mk(b => { b.add(lumpy(gIco(1, 0), .2, 2), 0x8F8B82, 0, .25, 0, { s: [.6, .4, .5], c2: 0xC6C1B4, j: .06 }); });
const FLOWER = mk(b => { for (let k = 0; k < 5; k++){ const x = R(-.5, .5), z = R(-.5, .5), h = R(.25, .5); b.add(gCyl(.015, .02, h, 3), 0x5E9A52, x, h / 2, z); b.add(gIco(.09, 0), 0xffffff, x, h + .05, z); } for (let k = 0; k < 4; k++) b.add(gCone(.07, R(.3, .5), 3), 0x6FAE5E, R(-.5, .5), .2, R(-.5, .5), { rz: R(-.3, .3) }); });
const LAMPP = mk(b => { const I = 0x2E2A28; b.add(gCyl(.16, .28, .5, 8), I, 0, .25, 0); b.add(gCyl(.06, .1, 3.7, 6), I, 0, 2.3, 0, { k: 'smooth' }); b.add(gBox(.9, .05, .05), I, 0, 3.75, 0); b.add(gCyl(.13, .06, .16, 6), I, 0, 4.2, 0);
  b.add(gCyl(.25, .25, .06, 4), I, 0, 4.3, 0, { ry: PI / 4 }); b.add(gCyl(.3, .2, .6, 4), 0xFFDF90, 0, 4.62, 0, { k: 'lit', c2: 0xFFF7D6, ry: PI / 4 }); b.add(gCone(.44, .36, 4), I, 0, 5.1, 0, { ry: PI / 4 }); b.add(gIco(.07, 0), I, 0, 5.32, 0); });
const SHADOW = (() => { const g = new THREE.CircleGeometry(1, 14); g.rotateX(-PI / 2); const grp = G(); grp.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x16241A, transparent: true, opacity: .2, depthWrite: false }))); return grp; })();
// 가짜 그림자: 해 반대쪽으로 길게 늘인 어두운 원반
const shadowItem = (x, y, z, s, sd) => ({ x: x + sd[0] * s * .6, y: y + .07, z: z + sd[1] * s * .6, ry: Math.atan2(-sd[1], sd[0]), sx: s * 1.6, sy: 1, sz: s });
// rule(x,z): 0이면 심지 않고, 숫자면 그 크기까지만 키운다
function grove(parent, n, [x0, x1, z0, z1], rule, hfn, o = {}){
  const lists = [[], [], []], sh = [], w = o.mix || [.5, .32, .18], tint = o.tint || [1, 1, 1], sd = o.sd || [-.6, .5];
  for (let i = 0; i < n; i++){ let x, z, lim = 0, t = 0; do { x = R(x0, x1); z = R(z0, z1); lim = rule(x, z); } while (!lim && ++t < 20); if (!lim) continue;
    const f = nz(x * 1.7 + 40, z * 1.7 - 20) * .5 + .5 + R(-.22, .22), k = f < w[0] ? 0 : f < w[0] + w[1] ? 1 : 2, s = Math.min(lim, R(.75, 1.75)), y = hfn(x, z);
    lists[k].push({ x, y: y - .12, z, ry: R(0, TAU), rx: R(-.05, .05), rz: R(-.05, .05), s, sy: s * R(.9, 1.2), c: new THREE.Color(R(.8, 1.08) * tint[0], R(.88, 1.08) * tint[1], R(.74, 1) * tint[2]) });
    if (o.shadow && o.shadow(x, z)) sh.push(shadowItem(x, y, z, s * 1.5, sd)); }
  lists.forEach((l, k) => instances(parent, TREE[k], l)); instances(parent, SHADOW, sh);
}
function mountains(parent, z, col, top, o = {}){ const b = new Batch(), w = o.w || 320; for (let x = -w; x <= w; x += R(26, 52)){ const h = R(o.h0 || 30, o.h1 || 72), r = h * R(.8, 1.15); b.add(lumpy(gCone(1, 1, 7, 3), .16, x, true), col, x, h / 2 - 5, z + R(-22, 22), { s: [r, h, r], c2: top, ry: R(0, 6), j: .05 }); } return b.build(parent); }
function clouds(parent, n, y, zr, shade = 0xD5E3EF, top = 0xffffff, xr = 300){ const b = new Batch(); for (let i = 0; i < n; i++){ const cx = R(-xr, xr), cy = y + R(0, 34), cz = R(zr[0], zr[1]), w = R(1, 1.9), m = 3 + Math.floor(R(0, 3));
    for (let k = 0; k < m; k++){ const r = R(4.5, 7.5) * w * (1 - Math.abs(k - (m - 1) / 2) / m * .8); b.add(lumpy(gIco(1, 1), .09, i + k), shade, cx + (k - (m - 1) / 2) * 5.6 * w, cy + r * .2, cz + R(-2, 2), { k: 'cloud', c2: top, s: [r * 1.3, r * .52, r] }); } } return b.build(parent); }

// ── 뾰족탑 학교 (독자 설계: 큰 강당, 버팀벽, 천문대 돔, 높이가 다른 둥근 탑) ──
function school(parent, lit = 1){
  const b = new Batch(), S1 = 0xD9D1BF, S1b = 0xF0E9D8, S2 = 0xB4AB98, S3 = 0x8F8878, RF = 0x5B4E8A, RFt = 0x8576BA, RF2 = 0x43376F, WD = 0x4A372B, Y = 1;
  const win = (x, y, z, ry, w = .8, h = 1.9) => { const nx = Math.sin(ry), nq = Math.cos(ry), dark = lit < 2 && rnd() < (lit ? .22 : 1);
    b.add(gGoth(w + .3, h + .3), S3, x + nx * .04, y - .12, z + nq * .04, { ry }); b.add(gGoth(w, h), dark ? 0x3A4560 : 0xFFBE55, x + nx * .08, y, z + nq * .08, { ry, k: 'lit', c2: dark ? 0x62708F : 0xFFF2B8 });
    b.add(gBox(.07, h * .82, .05), S3, x + nx * .1, y + h * .41, z + nq * .1, { ry }); };
  const tower = (x, z, r, h, rc, rh, y0 = Y, nw = 1) => {
    b.add(gCyl(r * 1.1, r * 1.24, 1.2, 12), S3, x, y0 + .6, z); b.add(gCyl(r * .96, r * 1.05, h, 14), S1, x, y0 + h / 2, z, { k: 'smooth', c2: S1b, ao: .28 });
    b.add(gCyl(r * 1.05, r * 1.05, .28, 14), S2, x, y0 + h * .55, z); b.add(gCyl(r * 1.22, r * .98, .9, 14), S2, x, y0 + h - .15, z); b.add(gCyl(r * 1.24, r * 1.24, .36, 14), S3, x, y0 + h + .47, z);
    b.add(gHat(r * 1.44, rh, 10), rc, x, y0 + h + .65, z, { c2: RFt, j: .07, ry: R(0, 1) });
    b.add(gCyl(.04, .04, 1.4, 4), 0x2E2A28, x, y0 + h + rh + 1.2, z); b.add(gIco(.17, 0), 0xE0B040, x, y0 + h + rh + 1.9, z);
    if (nw) for (let yy = y0 + 3.2, k = 0; yy < y0 + h - 2.4; yy += 3.3, k++){ const a = [-.5, .45, -.1, .8, -.85][k % 5]; win(x + Math.sin(a) * r * 1.04, yy, z + Math.cos(a) * r * 1.04, a, .62, 1.5); } };
  // 테라스, 난간, 계단
  b.add(gBox(31, 6, 19), S3, 0, -2, 0, { c2: S2, j: .03 });
  for (let x = -15; x <= 15; x += 1.5) if (Math.abs(x - 1) > 3.4) b.add(gBox(.7, .7, .5), S2, x, Y + .35, 9.2);
  for (let k = 0; k < 5; k++) b.add(gBox(6.2, .3, .8), S2, 1, .86 - k * .3, 9.9 + k * .8);
  // 큰 강당
  b.add(gBox(14, 8.5, 8), S1, 1, Y + 4.25, 0, { c2: S1b, ao: .22 }); b.add(gBox(14.5, .9, 8.5), S3, 1, Y + .45, 0); b.add(gBox(14.5, .32, 8.5), S2, 1, Y + 8.5, 0);
  b.add(gPrism(9.6, 5.6, 15.2), RF, 1, Y + 8.66, 0, { ry: PI / 2, c2: RFt, j: .07 });
  for (let k = 0; k < 6; k++){ const x = -5.4 + k * 2.56; b.add(gBox(.56, 6.6, .75), S2, x, Y + 3.3, 4.32, { ao: .25 }); b.add(gPrism(.56, .8, .75), S3, x, Y + 6.6, 4.32); }
  for (const k of [0, 1, 3, 4]) win(-4.12 + k * 2.56, Y + 1.9, 4.0, 0, 1.0, 4.4);
  for (const x of [-3.2, 1, 5.2]){ b.add(gBox(1.1, 1.5, 1.3), S1, x, Y + 10.95, 2.75); b.add(gPrism(1.5, .8, 1.7), RF2, x, Y + 11.7, 2.75); win(x, Y + 10.5, 3.4, 0, .5, .95); }
  b.add(gBox(.8, 2.6, .8), S2, 6.4, Y + 12.6, -1.2); b.add(gBox(1, .2, 1), S3, 6.4, Y + 13.9, -1.2); b.add(gBox(.7, 2.2, .7), S2, -4.2, Y + 12.4, -1);
  // 현관 (박공지붕과 뾰족아치 문)
  b.add(gBox(3.6, 5.2, 1.9), S1, 1, Y + 2.6, 4.95, { c2: S1b, ao: .2 }); b.add(gPrism(4.2, 2.3, 2.4), RF2, 1, Y + 5.2, 5.0, { c2: RF, j: .06 });
  b.add(gGoth(2.5, 4.0), S3, 1, Y, 5.92); b.add(gGoth(2, 3.6), WD, 1, Y, 5.96, { c2: 0x6A4E3A }); b.add(gBox(.06, 3.2, .04), 0x2E2A28, 1, Y + 1.6, 5.98); b.add(gGoth(.7, 1), 0xFFC860, 1, Y + 5.6, 6.22, { k: 'lit', c2: 0xFFF2B8 });
  // 왼쪽 날개 건물과 굴뚝
  b.add(gBox(10, 5.6, 6.4), S1, -11, Y + 2.8, -.4, { c2: S1b, ao: .22 }); b.add(gBox(10.3, .28, 6.7), S2, -11, Y + 5.6, -.4); b.add(gBox(10.3, .8, 6.7), S3, -11, Y + .4, -.4);
  b.add(gPrism(7.6, 3.8, 10.6), RF2, -11, Y + 5.72, -.4, { ry: PI / 2, c2: RF, j: .07 });
  for (let k = 0; k < 4; k++){ win(-14.5 + k * 2.3, Y + 1.1, 2.8, 0, .8, 1.5); win(-14.5 + k * 2.3, Y + 3.4, 2.8, 0, .7, 1.4); }
  b.add(gBox(.7, 2, .7), S2, -13, Y + 8.6, -1);
  // 천문대 (팔각 탑 위의 청록 돔과 망원경)
  b.add(gCyl(3.3, 3.5, 1.2, 8), S3, -17.6, Y + .6, .6); b.add(gCyl(3, 3.1, 11, 8), S1, -17.6, Y + 5.5, .6, { c2: S1b, ao: .25 }); b.add(gCyl(3.35, 3.05, .7, 8), S2, -17.6, Y + 11.2, .6);
  b.add(new THREE.SphereGeometry(3.1, 12, 6, 0, TAU, 0, PI / 2), 0x4F9FAE, -17.6, Y + 11.5, .6, { k: 'smooth', c2: 0xA9DADB }); b.add(gBox(.9, 2.6, .5), 0x28324A, -17.1, Y + 13.2, 2.75, { rx: -.8 });
  b.add(gCyl(.24, .34, 3.4, 8), 0xC9A24A, -17.1, Y + 14.3, 3.1, { k: 'smooth', rx: .85 }); win(-17.6, Y + 3, 3.72, 0, .7, 1.6); win(-17.6, Y + 7, 3.7, 0, .7, 1.6);
  // 둥근 탑들
  tower(11, 1.5, 3.3, 17, RF, 8.5); tower(4.5, -3.6, 2.3, 24, RF2, 9.5); tower(-8.6, -3.8, 1.7, 13, RF, 5.6);
  b.add(gCyl(3.4, 2.5, .6, 12), S2, 4.5, Y + 18.6, -3.6); b.add(gCyl(3.45, 3.45, .5, 12), S3, 4.5, Y + 19.1, -3.6);
  b.add(gCone(1.2, 1.7, 10), S2, 8.2, Y + 4.7, 4.1, { rx: PI }); tower(8.2, 4.1, 1.1, 5.5, RF2, 3.4, Y + 5.5, 0); win(8.2, Y + 7.6, 5.26, 0, .45, 1.1);
  b.add(gBox(1.7, .95, .05), 0x2D9BB2, 5.4, Y + 36.3, -3.6, { c2: 0x54BCD0 });                               // 깃발 (자료의 청록색)
  return b.build(parent);
}

// 부엉이 (편지를 물고 난다)
function makeOwl(){
  const g = G(), BR = 0xA9825A, BR2 = 0x7E5F40, CR = 0xF3E9D4, b = new Batch();
  b.add(gIco(.5, 2), BR, 0, 0, 0, { k: 'smooth', s: [.95, 1, 1.5], c2: 0xC8A277 }); b.add(gIco(.4, 2), CR, 0, -.12, .18, { k: 'smooth', s: [.95, .9, 1.25] });
  b.add(gIco(.44, 2), BR, 0, .3, .62, { k: 'smooth', s: [1.1, .95, .95], c2: 0xC8A277 });
  for (const k of [-1, 1]){ b.add(gCyl(.2, .2, .05, 12), CR, k * .19, .33, 1.0, { k: 'smooth', rx: PI / 2 }); b.add(gIco(.075, 1), 0x23252B, k * .19, .34, 1.03, { k: 'smooth' }); b.add(gCone(.09, .26, 4), BR2, k * .3, .74, .56, { rz: -k * .35 }); }
  b.add(gCone(.06, .16, 4), 0xE0B040, 0, .22, 1.08, { rx: PI / 2 + .5 });
  for (const k of [-1, 0, 1]) b.add(gBox(.26, .05, .62), BR2, k * .16, -.06, -.95, { ry: k * .28, rx: .15 });                  // 꼬리깃
  b.add(gBox(.56, .36, .04), 0xFBF7EC, 0, -.02, 1.2, { rx: -.3 }); b.add(gBox(.12, .12, .05), 0xB3262B, 0, -.02, 1.23, { rx: -.3 });   // 편지와 봉인
  g.add(b.build());
  const wings = [-1, 1].map(k => { const piv = G(g), tip = G(piv); piv.position.set(k * .36, .14, .05); tip.position.set(k * 1.05, 0, 0);
    const s1 = new THREE.Shape(); s1.moveTo(0, .42); s1.lineTo(1.05, .5); s1.lineTo(1.05, -.42); s1.lineTo(.7, -.54); s1.lineTo(.35, -.5); s1.lineTo(0, -.4); s1.closePath();
    const s2 = new THREE.Shape(); s2.moveTo(0, .5); s2.quadraticCurveTo(.75, .52, 1.2, .2); s2.lineTo(1.02, .06); s2.lineTo(1.14, -.08); s2.lineTo(.9, -.16); s2.lineTo(.98, -.32); s2.lineTo(.7, -.36); s2.lineTo(.72, -.5); s2.lineTo(.35, -.52); s2.lineTo(0, -.42); s2.closePath();
    const wing = (s, c) => { const ge = new THREE.ShapeGeometry(s); ge.rotateX(PI / 2); if (k < 0) ge.scale(-1, 1, 1); return mk(bb => bb.add(ge, c, 0, 0, 0, { j: .05 })); };
    piv.add(wing(s1, BR)); tip.add(wing(s2, BR2)); return [piv, tip, k]; });
  g.userData.flap = t => wings.forEach(([p, tp, k]) => { p.rotation.z = k * Math.sin(t * 8) * .5; tp.rotation.z = k * Math.sin(t * 8 - .9) * .45; });
  return g;
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
// pos(k, v)가 주는 길을 따라 날린다
function fly(owl, pos, k, t){ pos(k, _a); pos(Math.min(1, k + .02), _b); owl.position.copy(_a); if (_b.distanceToSquared(_a) > 1e-6) owl.lookAt(_b); owl.userData.flap(t); }

// 증기 기관차 (앞이 +x)
function makeTrain(){
  const g = G(), RED = 0xA72A2E, RED2 = 0xCF4A44, BLK = 0x25272D, GD = 0xE0B040, CREAM = 0xF3E5C6, WN = 0xFFE7A6, rz = PI / 2;
  g.add(mk(b => {
    b.add(gBox(7.9, .28, 2.3), BLK, .7, 1.2, 0); b.add(gCyl(1.02, 1.02, 4.6, 14), RED, 1.7, 2.36, 0, { k: 'smooth', rz, c2: RED2 }); b.add(gCyl(1.08, 1.08, .9, 14), BLK, 4.3, 2.36, 0, { k: 'smooth', rz }); b.add(gCyl(.55, .55, .1, 12), 0x3C4048, 4.78, 2.36, 0, { rz });
    for (const x of [.3, 1.8, 3.2]) b.add(gCyl(1.05, 1.05, .12, 14), GD, x, 2.36, 0, { k: 'smooth', rz });
    b.add(gLathe([[.27, 0], [.24, .9], [.34, 1.22], [.46, 1.38], [.42, 1.46]], 10), BLK, 4.25, 3.25, 0, { k: 'smooth' }); b.add(gLathe([[.44, 0], [.44, .3], [.3, .55], [0, .62]], 10), GD, 2.4, 3.3, 0, { k: 'smooth' }); b.add(gLathe([[.3, 0], [.3, .2], [.2, .4], [0, .45]], 8), BLK, .9, 3.3, 0, { k: 'smooth' });
    b.add(gBox(2.5, 2.9, 2.4), RED, -1.9, 2.75, 0, { c2: RED2 }); b.add(gCyl(1.5, 1.5, 3.1, 12), BLK, -1.9, 4.05, 0, { k: 'smooth', rz, s: [.3, 1, 1] }); b.add(gBox(.7, 1.5, 2.44), GD, -3.0, 2.2, 0);
    for (const z of [1.22, -1.22]){ b.add(gBox(1.2, .95, .05), WN, -1.75, 3.35, z, { k: 'lit' }); b.add(gCyl(.4, .4, 1.2, 10), BLK, 3.9, .95, z * .98, { k: 'smooth', rz }); b.add(gBox(5.2, .12, .08), 0x9AA0A8, 1.5, .78, z * 1.05); }
    b.add(gBox(.3, .75, 2.5), RED, 5.05, 1.05, 0); b.add(gWedge(1.3, .95, 2.2), BLK, 5.2, .15, 0); b.add(gCyl(.22, .22, .3, 8), 0xFFF4C8, 4.85, 3.62, 0, { k: 'lit', rz }); b.add(gBox(.3, .3, .34), BLK, 4.6, 3.55, 0);
    // 탄수차
    b.add(gBox(3.7, .3, 2.3), BLK, -5.6, 1.2, 0); b.add(gBox(3.6, 1.9, 2.3), RED, -5.6, 2.3, 0, { c2: RED2 }); b.add(gBox(3.66, .12, 2.36), GD, -5.6, 3.2, 0); b.add(lumpy(gIco(1, 1), .2, 2), 0x23232A, -5.6, 3.2, 0, { s: [1.6, .5, .95] });
    // 객차 셋
    for (let c = 0; c < 3; c++){ const x = -11.6 - c * 8.7;
      b.add(gBox(7.6, .3, 2.1), BLK, x, 1.2, 0); b.add(gBox(7.9, 1.3, 2.3), RED, x, 1.95, 0, { c2: RED2 }); b.add(gBox(7.9, 1.25, 2.3), CREAM, x, 3.2, 0); b.add(gBox(7.94, .1, 2.34), GD, x, 2.6, 0);
      b.add(gCyl(1.24, 1.24, 8.1, 12), 0x3C4048, x, 3.78, 0, { k: 'smooth', rz, s: [.36, 1, 1] }); b.add(gBox(.9, .14, .3), BLK, x + 4.3, 1.3, 0);
      for (const z of [1.16, -1.16]){ for (let k = -2; k <= 2; k++) b.add(gBox(.95, .78, .05), WN, x + k * 1.32, 3.2, z, { k: 'lit' }); for (const dx of [-3.55, 3.55]) b.add(gBox(.5, 1.9, .05), RED2, x + dx, 2.5, z); } }
  }));
  const wg = mk(b => { b.add(gCyl(1, 1, .2, 16), BLK, 0, 0, 0, { rx: PI / 2 }); b.add(gCyl(.8, .8, .22, 16), RED, 0, 0, 0, { rx: PI / 2 }); for (let k = 0; k < 3; k++) b.add(gBox(1.7, .16, .26), BLK, 0, 0, 0, { rz: k * PI / 3 }); b.add(gCyl(.22, .22, .3, 8), BLK, 0, 0, 0, { rx: PI / 2 }); }).children[0].geometry;
  const ws = []; for (const z of [1.18, -1.18]){ for (const x of [-.4, 1.35, 3.1]) ws.push([x, .8, z]); ws.push([4.5, .46, z], [-4.6, .52, z], [-6.6, .52, z]); for (let c = 0; c < 3; c++) for (const dx of [-3, -2, 2, 3]) ws.push([-11.6 - c * 8.7 + dx, .5, z]); }
  const wm = new THREE.InstancedMesh(wg, MAT.flat, ws.length); wm.frustumCulled = false; g.add(wm);
  g.userData.roll = dist => { ws.forEach(([x, r, z], i) => { _d.position.set(x, r, z); _d.rotation.set(0, 0, -dist / r); _d.scale.setScalar(r); _d.updateMatrix(); wm.setMatrixAt(i, _d.matrix); }); wm.instanceMatrix.needsUpdate = true; };
  g.userData.roll(0);
  const puffs = [], pg = lumpy(gIco(.7, 1), .1, 1), pm = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .8, roughness: 1, flatShading: true });
  for (let i = 0; i < 9; i++){ const p = new THREE.Mesh(pg, pm.clone()); p.userData.o = i / 9; g.add(p); puffs.push(p); }
  // v: 달리는 정도(1이면 연기가 뒤로 길게, 0이면 위로)
  g.userData.smoke = (t, v = 1) => puffs.forEach(p => { const u = (t * .4 + p.userData.o) % 1; p.position.set(4.25 - u * (1.5 + v * 9), 4.9 + u * (7 - v * 2), Math.sin(u * 9 + p.userData.o * 6) * .5); p.scale.setScalar(.45 + u * 2.3); p.rotation.y = u * 3; p.material.opacity = .85 * (1 - u) * Math.min(1, u / .08); });
  return g;
}

// ── 장면 여섯 개 ──
const SETS = {};
const pathX = z => Math.sin(z / 26) * 7;

{ // 1) 숲길: 멀리 언덕 위에 학교가 보이고, 장을 넘길수록 앞으로 걷는다
  const g = G(scene); SETS.forest = { g, dark: false, fog: [90, 620], sky: { top: 0x9DCDF0, hor: 0xF1F4EC, low: 0xCFE3C4, sun: [.55, .5, -.6], sunCol: 0xFFE9B8, glow: .7 }, hemi: [0xffffff, 0x7DA36F, 1.2], sun: [0xFFF3DD, 1.55, [50, 60, 20]] };
  const HZ = -262, HH = 46, T = [6.75, 100, HZ], SD = [-.75, -.3];
  const hill = (x, z) => HH * (1 - sstep(27, 104, Math.hypot(x / 1.25, z - HZ)));
  const fh = (x, z) => { const d = Math.abs(x - pathX(z)), hl = hill(x, z); return hl + (nz(x, z) * 1.7 + 1.1) * sstep(8, 26, d) * (1 - Math.min(1, hl / 10)) + sstep(34, 120, d) * 8 * (1 - Math.min(1, hl / 20)); };
  const A = new THREE.Color(0x7DB86C), B2 = new THREE.Color(0x5FA263), C2 = new THREE.Color(0xA3C878), E2 = new THREE.Color(0x7E9A6E);
  terrain(g, 620, 520, 0, -190, 6.5, fh, (x, z, y, c) => { const d = Math.abs(x - pathX(z)), n = nz(x * 2.3, z * 2.3) * .5 + .5; c.copy(A).lerp(B2, n).lerp(C2, (1 - sstep(3, 13, d)) * .55 + sstep(.4, .9, nz(x * .7 + 9, z * .7)) * .4); const hl = hill(x, z); if (hl > 2 && hl < HH - 1) c.lerp(E2, .45); });
  const pb = new Batch(); ribbon(pb, t => { const z = 40 - t * 286; return [pathX(z) * (1 - sstep(-170, -200, z)) + 1.5 * sstep(-170, -200, z) + Math.sin((z + 180) / 11) * 9 * sstep(-178, -196, z) * (1 - sstep(-226, -244, z)), z]; }, 150, 2.2, (x, z) => fh(x, z) + (z < -160 ? .3 : 0), 0xE4D4AF, 0xB7B67C); pb.build(g);
  grove(g, 290, [-150, 150, -330, 50], (x, z) => { const d = Math.abs(x - pathX(z)); const left = x < pathX(z); if (d < (left ? (z > -60 ? 30 : 18) : 11) || Math.hypot(x / 1.25, z - HZ) < 38) return 0; return d < 30 ? 1 : 2; }, fh, { shadow: (x, z) => Math.abs(x - pathX(z)) < 46 && z > -165, sd: SD });
  const lamps = [], sh = [], rocks = [], flowers = [], bushes = [], FC = [0xffffff, 0xFFE27A, 0xF4A6C0, 0xC9B5F2].map(c => new THREE.Color(c));
  for (let k = 0; k < 9; k++){ const z = 16 - k * 18, s = 1, x = pathX(z) + s * 4.7; lamps.push({ x, y: 0, z }); sh.push(shadowItem(x, 0, z, .7, SD)); }
  for (let z = 36; z > -170; z -= R(1.2, 3.4)){ const s = rnd() < .5 ? -1 : 1, x = pathX(z) + s * R(3.4, 8), y = fh(x, z), q = rnd();
    if (q < .22){ const sc = R(.6, 1.5); rocks.push({ x, y, z, s: sc, ry: R(0, 6) }); sh.push(shadowItem(x, y, z, sc * .6, SD)); } else if (q < .78) flowers.push({ x, y, z, s: R(.8, 1.5), ry: R(0, 6), c: FC[Math.floor(R(0, 4))] }); else { const sc = R(.7, 1.3); bushes.push({ x: x + s * 2.5, y: fh(x + s * 2.5, z), z, s: sc, ry: R(0, 6) }); sh.push(shadowItem(x + s * 2.5, y, z, sc * 1.1, SD)); } }
  instances(g, LAMPP, lamps); instances(g, ROCK, rocks); instances(g, FLOWER, flowers); instances(g, BUSH, bushes); instances(g, SHADOW, sh);
  mountains(g, -520, 0xA9BFD9, 0xDDE8F2, { w: 420, h0: 50, h1: 105 }); mountains(g, -440, 0x8FAACB, 0xC5D6E8, { w: 400, h0: 34, h1: 70 });
  const sc = school(g); sc.position.set(0, HH - .6, HZ); sc.scale.setScalar(1.5);
  const cl = clouds(g, 15, 120, [-520, -180]);
  const owl = makeOwl(); g.add(owl); owl.scale.setScalar(1.3);
  SETS.forest.cam = o => { const z = 24 - (o.k + (o.sub || 0) * .16) * 18,   // 같은 자리에 머무는 장도 길을 조금씩 나아간다
     p = [pathX(z), 3.6, z], n = o.i === 0 ? [.62, .38] : o.wide ? [.64, .46] : [.62, .84]; return [p, aim(p, T, n[0], n[1])]; };
  SETS.forest.tick = (t, o) => { cam.updateMatrixWorld(); cl.position.x = Math.sin(t * .02) * 30;
    if (o.i === 13 || o.i === 14) fly(owl, (k, v) => { camPt(v, .05 + k * .3, .6, 16); v.lerp(_s.set(T[0] - 8, T[1] - 16, T[2] + 12), Math.pow(k, 1.6)); v.y += Math.sin(k * PI) * 1.5; }, (t * .1) % 1, t);   // 컨택 메일: 학교 쪽으로
    else if (o.i === 0) fly(owl, (k, v) => camPt(v, -1.25 + k * 2.5, -.24 + Math.sin(k * 11) * .04, 30), (t * .07) % 1, t);
    else if (o.i === 6) fly(owl, (k, v) => camPt(v, -.1 + k * 1.3, .72 + Math.sin(k * 9) * .03, 42), (t * .08) % 1, t);
    else fly(owl, (k, v) => v.set(T[0] - 6 + Math.cos(k * TAU) * 24, T[1] - 10 + Math.sin(k * TAU * 2) * 3, T[2] + 16 + Math.sin(k * TAU) * 14), (t * .05) % 1, t); };
}
{ // 2) 기차역: 붉은 증기 기관차가 들어와 선다
  const g = G(scene); SETS.station = { g, dark: false, fog: [90, 460], sky: { top: 0x9CCBEA, hor: 0xF4EEDC, low: 0xD5E2C2, sun: [-.5, .45, -.7], sunCol: 0xFFE9B0, glow: .6 }, hemi: [0xffffff, 0x9AA890, 1.2], sun: [0xFFF6E0, 1.5, [-30, 60, 50]] };
  const P = [0, 3.3, 25], L = aim(P, [0, 1.2, 0], 0, -.6), b = new Batch(), I = 0x2E2A28, RFc = 0x4E427E;
  terrain(g, 130, 40, 0, 24, 2.5, () => 0, (x, z, y, c) => c.set(0xCFC6B4), .045);                                    // 가까운 승강장(판돌)
  b.add(gBox(130, 1.5, .5), 0x9F968A, 0, -.76, 3.8); b.add(gBox(130, .06, .5), 0xE9D873, 0, .03, 4.9);
  b.add(gBox(240, .5, 5.4), 0x8E8473, 0, -1.25, 0, { j: .04 }); for (let x = -110; x < 110; x += 1.5) b.add(gBox(.45, .16, 3.4), 0x4A372B, x, -.95, 0); for (const z of [1.18, -1.18]) b.add(gBox(240, .16, .14), 0x6A6560, 0, -.82, z);
  b.add(gBox(130, 1.5, 9), 0xBDB6A6, 0, -.75, -8.2, { j: .03 }); b.add(gBox(130, .06, .5), 0xE9D873, 0, .03, -4.4);
  // 역 건물: 긴 지붕, 차양, 시계가 달린 박공
  b.add(gBox(44, 6.4, 6), 0xE4D5B4, 0, 3.2, -16.5, { c2: 0xF3EAD2, ao: .22 }); b.add(gBox(44.4, .8, 6.4), 0x9F968A, 0, .4, -16.5); b.add(gPrism(8.6, 4.4, 47), RFc, 0, 6.4, -16.5, { ry: PI / 2, c2: 0x7C6DB0, j: .07 });
  for (let x = -18; x <= 18; x += 4){ if (Math.round(x / 4) % 2){ b.add(gGoth(2.1, 3.8), 0x9F968A, x, 0, -13.46); b.add(gGoth(1.7, 3.5), 0x4A372B, x, 0, -13.42, { c2: 0x6A4E3A }); } else { b.add(gGoth(1.9, 3.2), 0x9F968A, x, 1.2, -13.46); b.add(gGoth(1.5, 2.9), 0xFFC860, x, 1.35, -13.42, { k: 'lit', c2: 0xFFF2B8 }); } }
  b.add(gBox(48, .22, 6.6), RFc, 0, 5.1, -10.4, { rx: .1, c2: 0x6A5EA0 }); b.add(gBox(48, .5, .08), 0xF3EAD2, 0, 4.55, -7.15);
  for (let x = -22; x <= 22; x += 8.8){ b.add(gCyl(.11, .15, 4.8, 6), I, x, 2.4, -7.5, { k: 'smooth' }); seg(b, [x, 3.7, -7.5], [x + 1.2, 4.7, -7.5], .08, I); seg(b, [x, 3.7, -7.5], [x - 1.2, 4.7, -7.5], .08, I); }
  b.add(gBox(7, 5.4, 1.4), 0xE4D5B4, 0, 8.6, -14.3, { c2: 0xF3EAD2 }); b.add(gPrism(7.8, 3.2, 1.9), RFc, 0, 11.3, -14.3, { c2: 0x7C6DB0 });
  b.add(gCyl(1.7, 1.7, .2, 20), 0xE0B040, 0, 9, -13.6, { rx: PI / 2 }); b.add(gCyl(1.5, 1.5, .24, 20), 0xFBF7EC, 0, 9, -13.58, { rx: PI / 2 }); b.add(gBox(.12, 1.1, .05), I, 0, 9.5, -13.44); b.add(gBox(.8, .1, .05), I, .36, 9, -13.44);
  for (const x of [-15, 14]){ b.add(gBox(1.1, 3, 1.1), 0xC9B892, x, 9.8, -17); b.add(gBox(1.3, .25, 1.3), 0x9F968A, x, 11.4, -17); }
  // 가까운 승강장의 짐수레와 가방, 새장
  b.at(10.6, 0, 8.6, -.35, 1, () => { b.add(gBox(2.4, .12, 1.3), 0x6B5140, 0, .5, 0); for (const x of [-.9, .9]) b.add(gCyl(.3, .3, .1, 10), I, x, .3, .7, { rx: PI / 2 }); seg(b, [1.2, .5, 0], [1.7, 1.5, 0], .07, I);
    b.add(gBox(1.3, .7, .9), 0x7A4B34, -.4, .92, 0, { c2: 0x9A6444, j: .04 }); b.add(gBox(1.34, .08, .94), 0xE0B040, -.4, 1.0, 0); b.add(gBox(.9, .5, .7), 0x2F6E7E, -.5, 1.53, .05, { c2: 0x4B95A6 }); b.add(gBox(.94, .06, .74), 0xE0B040, -.5, 1.6, .05);
    b.add(gCyl(.3, .3, .5, 8), 0xC9A24A, .65, .82, 0, { k: 'smooth' }); b.add(new THREE.SphereGeometry(.3, 8, 4, 0, TAU, 0, PI / 2), 0xC9A24A, .65, 1.07, 0, { k: 'smooth' }); });
  b.build(g);
  // 머리 위에 걸린 시간표 게시판과 시계 (제목 오른쪽의 빈 하늘에 온다). 글자는 읽히지 않는 줄무늬뿐이다.
  const board = G(g); place(board, P, L, .53, .7, 11);
  board.add(mk(bb => { bb.add(gBox(5.7, 1.42, .16), I, 0, 0, -.06); for (const x of [-2.2, 2.2]) bb.add(gBox(.06, 5, .06), I, x, 3.1, -.06); bb.add(gCyl(.78, .78, .14, 20), I, -2.05, 0, .02, { rx: PI / 2 }); bb.add(gCyl(.66, .66, .16, 20), 0xFBF7EC, -2.05, 0, .04, { rx: PI / 2, k: 'lit' }); bb.add(gBox(.07, .5, .03), I, -2.05, .2, .14, { k: 'lit' }); bb.add(gBox(.36, .07, .03), I, -1.9, 0, .14, { k: 'lit' }); }));
  board.add(new THREE.Mesh(new THREE.PlaneGeometry(3.9, 1.18), new THREE.MeshBasicMaterial({ map: canvasTex(512, 156, (x, w, h) => { x.fillStyle = '#2C2550'; x.fillRect(0, 0, w, h); x.fillStyle = '#F3E5C6'; x.fillRect(18, 14, 150, 16); x.fillStyle = '#6E66A0'; x.fillRect(18, 40, w - 36, 2);
    [['#8E7BE0', 54], ['#3FB3C8', 100]].forEach(([c, y]) => { x.fillStyle = c; x.beginPath(); x.roundRect(18, y, 96, 34, 8); x.fill(); x.fillStyle = '#F3E5C6'; x.fillRect(132, y + 6, 190, 9); x.fillStyle = '#A9A2CC'; x.fillRect(132, y + 21, 120, 7); x.fillStyle = '#FFD27A'; x.fillRect(w - 130, y + 8, 112, 16); }); }) })));
  board.children[1].position.set(.75, 0, .04);
  const th = (x, z) => 4 + nz(x, z) * 5 + sstep(-30, -160, z) * 10;
  terrain(g, 700, 300, 0, -172, 12, th, (x, z, y, c) => c.set(0x7DB36F).lerp(_c.set(0xA3C878), nz(x * 2, z * 2) * .5 + .5));
  grove(g, 110, [-170, 170, -120, -24], () => 2, th); mountains(g, -330, 0x9DB4D2, 0xD3E0EE, { h0: 40, h1: 90 }); const cl = clouds(g, 10, 95, [-320, -120]);
  instances(g, LAMPP, [-33, -11, 11, 33].map(x => ({ x, y: 0, z: -11.4 })));
  const train = makeTrain(); train.position.y = -.74; g.add(train);
  SETS.station.cam = () => [P, L];
  SETS.station.enter = () => { SETS.station.t0 = performance.now(); };
  SETS.station.tick = t => { const k = clamp((performance.now() - (SETS.station.t0 || 0)) / 4200), e = 1 - Math.pow(1 - k, 3), x = -118 + e * 131.2; train.position.x = x; train.userData.roll(x); train.userData.smoke(t * (1.5 - e * .5), 1 - e); cl.position.x = Math.sin(t * .02) * 30; };
}
{ // 3) 호수: 등불을 단 배가 불 켜진 학교로 다가간다
  const g = G(scene); SETS.lake = { g, dark: true, fog: [70, 640], sky: { top: 0x10163A, hor: 0x4A4688, low: 0x1A2350, sun: [.181, .404, -.897], sunCol: 0x9FB0FF, glow: 1.0, disc: .034, discCol: 0xFFF6DC }, hemi: [0xA9B4F0, 0x26315A, 1.0], sun: [0xCFD6FF, .9, [18, 40, -90]] };
  mesh0(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ color: 0x1F3068, roughness: .3, metalness: .45, emissive: 0x0C1638, emissiveIntensity: .9 }), g).rotation.x = -PI / 2;
  const rb = new Batch(); rb.add(lumpy(gCyl(.72, 1, 1, 10), .1, 1, true), 0x2E3548, 0, 10, -124, { s: [40, 22, 27], c2: 0x5A6480, j: .07 }); rb.add(lumpy(gCone(1, 1, 9, 3), .16, 1, true), 0x2A3044, 0, 5, -122, { s: [70, 16, 46], c2: 0x4A5470, j: .07 });
  for (const [x, z, s] of [[-58, -112, 9], [52, -106, 7], [70, -126, 12], [-76, -130, 6]]) rb.add(lumpy(gCone(1, 1, 6, 2), .2, x, true), 0x2E3548, x, s * .35, z, { s: [s, s * 1.1, s * .8], c2: 0x55607C, j: .07 });
  rb.add(gBox(7, 3, 5), 0x6E6A70, 20, 1.5, -86, { c2: 0x8F8B90 }); rb.add(gPrism(6, 2.4, 8), 0x43376F, 20, 3, -86, { ry: PI / 2 }); rb.add(gBox(1.6, 1.8, .1), 0xFFC860, 20, 1.2, -83.4, { k: 'lit' }); rb.add(gBox(14, .3, 2), 0x5A4636, 20, .5, -80, { ry: PI / 2 });   // 선착장
  rb.build(g);
  const sc = school(g, 2); sc.position.set(0, 21, -124); sc.scale.setScalar(1.6);
  halo(0xFFC870, 150, 0, 48, -118, g, .22); halo(0xFFD890, 9, 20, 2, -83, g, .7); halo(0xFFF6DC, 150, .181 * 800, .404 * 800, -.897 * 800, g, .35);
  mountains(g, -520, 0x3A4380, 0x565CA0, { w: 500, h0: 50, h1: 120 }); mountains(g, -400, 0x242C5A, 0x363E78, { w: 460, h0: 30, h1: 70 }); stars(g, 420);
  // 잔물결과 달빛 길, 물에 비친 창 불빛
  const NR = 300, rip = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: .4, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), NR), rp = [];
  for (let i = 0; i < NR; i++){ let x, z, w, c; if (i < 120){ const s = 26 + Math.pow(rnd(), 1.4) * 420, sp = 1.2 + s * .045; x = .198 * s + R(-sp, sp); z = 30 - .98 * s; w = R(1.5, 4) * (1 + s * .012); c = _c.set(0xC9D4FF).multiplyScalar(R(.5, 1) * sstep(10, 120, s) * .9 + .1); }
    else if (i < 190){ x = R(-34, 34); z = R(-98, -44); w = R(1.5, 5); c = _c.set(0xFFC870).multiplyScalar(R(.35, .9) * (1 - Math.abs(x) / 50)); } else { x = R(-160, 160); z = R(-140, 34); w = R(2, 7); c = _c.set(0x6F86D8).multiplyScalar(R(.2, .5)); }
    rp.push([x, z, w, R(.12, .32) * (1 + Math.abs(z - 30) * .004), R(0, 6), R(.8, 2.2)]); rip.setColorAt(i, c); }
  rip.frustumCulled = false; g.add(rip);
  // 배: 뱃머리가 솟은 나룻배, 노, 뱃머리 등불
  const boat = G(g); { const b = new Batch(), L = 6, W = 2.3, N = 10, c = new THREE.Color(); let prev = null;
    const st = i => { const t = i / N, z = (t - .42) * L, hw = W / 2 * (t < .5 ? Math.pow(Math.sin(t / .5 * PI / 2), .7) : 1 - (t - .5) * .45), top = .55 + .55 * Math.pow(1 - t, 2.2) + .08 * t, keel = -.3 + .65 * Math.pow(1 - t, 3); return [[-hw, top, z], [-hw * .82, keel + (top - keel) * .35, z], [0, keel, z], [hw * .82, keel + (top - keel) * .35, z], [hw, top, z]]; };
    for (let i = 0; i <= N; i++){ const cur = st(i); if (prev){ for (let k = 0; k < 4; k++){ c.set(k === 0 || k === 3 ? 0xC79A6E : 0xA47A56).multiplyScalar(1 + (rnd() - .5) * .12); b.quad(prev[k], prev[k + 1], cur[k + 1], cur[k], c); } seg(b, prev[0], cur[0], .13, 0x4A372B); seg(b, prev[4], cur[4], .13, 0x4A372B); } prev = cur; }
    c.set(0x6B4E3A); b.tri(prev[0], prev[1], prev[2], c).tri(prev[0], prev[2], prev[4], c).tri(prev[2], prev[3], prev[4], c);
    for (const t of [.45, .78]){ const s = st(Math.round(t * N)); b.add(gBox(s[4][0] * 1.9, .1, .5), 0xD2AA80, 0, s[4][1] - .22, s[4][2]); }
    for (const k of [-1, 1]){ seg(b, [k * .9, .75, .5], [k * 2.7, .05, 2.2], .07, 0xB89A78); b.add(gBox(.3, .05, .8), 0xB89A78, k * 2.8, .02, 2.3, { ry: k * .85 }); }
    seg(b, [0, 1.0, -2.45], [0, 2.1, -2.6], .07, 0x2E2A28); seg(b, [0, 2.1, -2.6], [0, 2.2, -3.0], .07, 0x2E2A28); seg(b, [0, 2.2, -3.0], [0, 1.95, -3.0], .04, 0x2E2A28);
    b.add(gCyl(.2, .14, .4, 4), 0xFFDF90, 0, 1.7, -3.0, { k: 'lit', c2: 0xFFF7D6, ry: PI / 4 }); b.add(gCone(.28, .2, 4), 0x2E2A28, 0, 2.0, -3.0, { ry: PI / 4 });
    boat.add(b.build()); halo(0xFFD070, 3.2, 0, 1.7, -3.0, boat, .85); }
  const others = [[-13, -22, .4], [10, -40, -.2], [-5, -60, .1], [24, -52, -.5]].map(([x, z, ry]) => { const o = boat.clone(); o.position.set(x, .25, z); o.rotation.y = ry; g.add(o); return o; });
  g.remove(boat); cam.add(boat); boat.visible = false; SETS.lake.boat = boat; { const l = new THREE.PointLight(0xFFC070, 14, 9); l.position.set(0, 1.9, -1.2); boat.add(l); }
  SETS.lake.enter = () => { SETS.lake.t0 = performance.now(); D().walkUntil = 0; others.forEach((o, i) => o.position.z = [-22, -40, -60, -52][i]); };
  SETS.lake.leave = () => { boat.visible = false; if (dobbyEl) dobbyEl.style.translate = ''; };
  SETS.lake.cam = () => { const z = 30 - sstep(0, 1, (performance.now() - (SETS.lake.t0 || 0)) / 11000) * 40, p = [0, 3.4, z]; return [p, aim(p, [0, 34, -124], .5, .1)]; };
  SETS.lake.tick = t => { const bob = Math.sin(t * 1.6) * .06; boat.visible = true; boat.scale.setScalar(.7); boat.position.set(-4.3, -2.72 + bob, -7.2); boat.rotation.set(.05 + Math.sin(t * 1.1) * .02, -.95, Math.sin(t * 1.3) * .04);
    if (dobbyEl) dobbyEl.style.translate = `0 ${(-bob * 105).toFixed(1)}px`; others.forEach((o, i) => { o.position.y = .25 + Math.sin(t * 1.4 + i) * .08; o.position.z -= .01; o.rotation.z = Math.sin(t * 1.2 + i * 2) * .04; });
    rp.forEach((r, i) => { _d.position.set(r[0], .05, r[1]); _d.rotation.set(0, 0, 0); _d.scale.set(r[2] * (.55 + .45 * Math.sin(t * r[5] + r[4])), 1, r[3]); _d.updateMatrix(); rip.setMatrixAt(i, _d.matrix); }); rip.instanceMatrix.needsUpdate = true; };
}
{ // 4) 연회장: 문이 안쪽으로 열리고, 촛불이 둥둥 떠 있다
  const g = G(scene); SETS.hall = { g, dark: true, fog: [45, 190], sky: { top: 0x070B24, hor: 0x1B1F48, low: 0x0B0E22, sun: [0, 1, 0], sunCol: 0x000000, glow: 0 }, hemi: [0xFFD9A8, 0x2A2033, .8], sun: [0xBFD0FF, .35, [40, 40, -10]] };
  const W = 32, L = 110, H = 24, Z0 = 30, Z1 = Z0 - L, b = new Batch(), ST = 0x9A9080, ST2 = 0x7C7366, WD = 0x7A5A46, WD2 = 0x4A372B, GD = 0xE0B040;
  const stone = (rx, ry, base = [122, 113, 102]) => canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#4E473F'; x.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let c = -1; c < 2; c++){ const f = R(.86, 1.12); x.fillStyle = `rgb(${base.map(v => Math.round(v * f)).join(',')})`; x.fillRect(c * 128 + (r % 2 ? 64 : 0) + 2, r * 64 + 2, 124, 60); x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(c * 128 + (r % 2 ? 64 : 0) + 2, r * 64 + 2, 124, 5); } }, rx, ry);
  const floorT = canvasTex(256, 256, (x, w, h) => { for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++){ x.fillStyle = (r + c) % 2 ? '#8E8272' : '#75695B'; x.fillRect(c * 128, r * 128, 128, 128); x.strokeStyle = 'rgba(40,34,28,.6)'; x.lineWidth = 3; x.strokeRect(c * 128 + 1.5, r * 128 + 1.5, 125, 125); } }, W / 8, (L + 40) / 8);
  const pl = (w, h, tex, x, y, z, rx, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .95 })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); g.add(m); return m; };
  pl(W, L + 40, floorT, 0, 0, Z0 + 20 - (L + 40) / 2, -PI / 2, 0); pl(L, H + 8, stone(L / 8, 4), -W / 2, H / 2 + 4, (Z0 + Z1) / 2, 0, PI / 2); pl(L, H + 8, stone(L / 8, 4), W / 2, H / 2 + 4, (Z0 + Z1) / 2, 0, -PI / 2); pl(W, H + 8, stone(4, 4), 0, H / 2 + 4, Z1, 0, 0);
  // 벽기둥과 뾰족아치 갈비뼈, 달빛이 드는 높은 창
  const rib = new THREE.Shape(); rib.moveTo(-15.4, 15.5); rib.quadraticCurveTo(-14.6, 23.5, 0, 26); rib.quadraticCurveTo(14.6, 23.5, 15.4, 15.5); rib.lineTo(14.3, 15.5); rib.quadraticCurveTo(13.6, 22.4, 0, 24.7); rib.quadraticCurveTo(-13.6, 22.4, -14.3, 15.5); rib.closePath();
  for (let z = 18; z > Z1 + 6; z -= 12){ b.add(new THREE.ExtrudeGeometry(rib, { depth: .9, bevelEnabled: false, curveSegments: 8 }), ST, 0, 0, z - .45, { c2: 0xB9AE9C });
    for (const s of [-1, 1]){ const x = s * (W / 2 - .9); b.add(gBox(1.7, 1.2, 1.7), ST2, x, .6, z); b.add(gCyl(.6, .68, 14.4, 8), ST, x, 8.3, z, { k: 'smooth', c2: 0xB9AE9C, ao: .3 }); b.add(gCyl(1.0, .62, .9, 8), ST2, x, 15.5, z);
      b.add(gGoth(3.6, 12.6), ST2, s * (W / 2 - .06), 5.2, z - 6, { ry: -s * PI / 2 }); b.add(gGoth(3, 12), 0x8FA8E8, s * (W / 2 - .1), 5.5, z - 6, { ry: -s * PI / 2, k: 'lit', c2: 0xE8F0FF }); b.add(gBox(.1, 10, .14), ST2, s * (W / 2 - .16), 10.5, z - 6);
      if (s > 0){ const zz = z - 6, c = _c.set(0xBFD0FF); b.quad([W / 2 - .2, 16.5, zz - 1.4], [W / 2 - .2, 16.5, zz + 1.4], [3.5, 0, zz + 4.4], [3.5, 0, zz + 1.2], c, 'beam'); } } }
  // 긴 탁자 넷: 가대 다리, 걸상, 접시와 잔
  const goblet = () => gLathe([[.16, 0], [.05, .06], [.04, .3], [.17, .44], [.19, .62]], 6);
  for (const x of [-11.6, -5.6, 5.6, 11.6]){ for (let z = 16; z > -56; z -= 6) b.add(gBox(2.6, .24, 5.96), WD, x, 2.1, z - 3, { j: .05, c2: 0x8E6C54 });
    for (const s of [-1, 1]) for (let z = 16; z > -56; z -= 9){ b.add(gBox(.9, .16, 8.9), WD2, x + s * 2.05, 1.15, z - 4.5, { j: .06, c2: 0x5E4636 }); b.add(gBox(.16, 1.1, .7), WD2, x + s * 2.05, .55, z - 1); b.add(gBox(.16, 1.1, .7), WD2, x + s * 2.05, .55, z - 8); }
    for (let z = 15; z > -56; z -= 8.8){ b.add(gBox(.24, 2.2, .24), WD2, x - .7, 1.05, z, { rz: -.3 }); b.add(gBox(.24, 2.2, .24), WD2, x + .7, 1.05, z, { rz: .3 }); b.add(gBox(1.9, .14, .2), WD2, x, .7, z); }
    for (let z = 14.4, k = 0; z > -55; z -= 3.1, k++){ const s = k % 2 ? 1 : -1; b.add(gCyl(.4, .3, .06, 8), GD, x + s * .65, 2.26, z); if (k % 3 === 0) b.add(goblet(), GD, x - s * .55, 2.22, z + .5, { k: 'smooth' }); if (k % 5 === 2){ b.add(gCyl(.5, .3, .22, 8), 0x8A6548, x - s * .4, 2.33, z - .9); for (let q = 0; q < 4; q++) b.add(gIco(.16, 0), [0xC8443F, 0xE9A23B, 0x8FB04A][q % 3], x - s * .4 + R(-.22, .22), 2.5, z - .9 + R(-.22, .22)); } } }
  // 장마다 오른쪽 아래 구석에 놓이는 소품: 수업은 책, 연구는 두루마리와 깃펜, 행정은 장부와 도장
  b.at(6.2, 2.22, 0.4, .3, 1.5, () => { [[0x2F7F92, 1, .2], [0x554596, .92, .16], [0xB45309, .84, .18]].forEach(([c, w, h], k) => { b.add(gBox(w, h, .7), c, k * .05, .1 + k * .2, 0, { ry: k * .25 }); b.add(gBox(w - .06, h - .06, .66), 0xF3E9D4, k * .05 + .04, .1 + k * .2, .03, { ry: k * .25 }); }); b.add(gBox(.7, .05, .5), 0xF3E9D4, .9, .03, .5, { ry: -.4 }); });
  b.at(6.3, 2.22, -11.6, .25, 1.5, () => { b.add(gBox(1.5, .02, .8), 0xF6ECD6, 0, .02, 0); for (const s of [-1, 1]) b.add(gCyl(.1, .1, .86, 8), 0xEADDBF, s * .78, .1, 0, { rx: PI / 2, k: 'smooth' }); for (let k = 0; k < 4; k++) b.add(gBox(1.1, .01, .03), 0x6E6A70, -.05, .035, -.24 + k * .16);
    b.add(gCyl(.13, .16, .2, 8), 0x23252B, 1.15, .1, -.25, { k: 'smooth' }); b.add(gCone(.09, .95, 4), 0xFBF7EC, 1.22, .62, -.25, { rz: -.35, rx: PI, s: [1, 1, .25] }); b.add(gCyl(.08, .08, .5, 8), 0xEADDBF, -.2, .08, .75, { rz: PI / 2, ry: .5, k: 'smooth' }); });
  b.at(6.3, 2.22, -23.6, .3, 1.5, () => { b.add(gBox(1.7, .07, 1.05), 0x1F5E4A, 0, .035, 0); for (const s of [-1, 1]){ b.add(gBox(.78, .08, .95), 0xF6ECD6, s * .41, .1, 0, { rz: s * .06 }); for (let k = 0; k < 5; k++) b.add(gBox(.56, .01, .025), 0x8A8590, s * .41, .15, -.3 + k * .14); } b.add(gBox(.06, .012, .9), 0xB3262B, .02, .15, .1);
    b.add(gCyl(.13, .16, .26, 8), 0x7A5A46, 1.25, .13, .2, { k: 'smooth' }); b.add(gIco(.11, 1), 0x7A5A46, 1.25, .36, .2, { k: 'smooth' }); for (let k = 0; k < 3; k++) b.add(gCyl(.1, .1, .08 + k * .07, 8), GD, 1.1 + k * .22, .04 + k * .035, -.4, { k: 'smooth' }); });
  // 안쪽 단상: 윗자리 탁자와 높은 등받이 의자, 큰 창
  b.add(gBox(W, 1.2, 9), ST2, 0, .6, Z1 + 4.5, { c2: ST }); b.add(gBox(W, .3, .8), ST, 0, .15, Z1 + 9.4); b.add(gBox(20, .3, 2.6), WD, 0, 3.3, Z1 + 6, { c2: 0x8E6C54 }); for (const x of [-9, 9]) b.add(gBox(.4, 2, 2), WD2, x, 2.2, Z1 + 6);
  for (let x = -8; x <= 8; x += 4){ b.add(gGoth(1.5, x ? 4.2 : 5.2), WD2, x, 1.2, Z1 + 3.6, { c2: 0x6A4E3A }); b.add(gBox(1.5, .25, 1.3), WD2, x, 2.6, Z1 + 4.2); }
  [[0, 4.6, 15], [-6.4, 3.4, 11.5], [6.4, 3.4, 11.5]].forEach(([x, w, h], k) => { b.add(gGoth(w + .6, h + .6), ST2, x, 5.2, Z1 + .08); b.add(gGoth(w, h), k ? 0x7E6FD0 : 0x3FA7BE, x, 5.5, Z1 + .12, { k: 'lit', c2: 0xF2F6FF }); b.add(gBox(.14, h * .8, .1), ST2, x, 5.5 + h * .4, Z1 + .16); });
  // 문 벽: 바깥 얼굴과 아치 틀, 횃불
  for (const [w, h, x, y] of [[29, 40, -21.5, 20], [29, 40, 21.5, 20], [14, 22, 0, 29]]){ const m = new THREE.Mesh(gBox(w, h, 1.2), new THREE.MeshStandardMaterial({ map: stone(w / 8, h / 8), roughness: .95 })); m.position.set(x, y, Z0 + .6); g.add(m); }
  const arch = new THREE.Shape(); arch.moveTo(-8.2, 0); arch.lineTo(-8.2, 17); arch.quadraticCurveTo(-7.6, 23.8, 0, 25.4); arch.quadraticCurveTo(7.6, 23.8, 8.2, 17); arch.lineTo(8.2, 0); arch.lineTo(7, 0); arch.lineTo(7, 17); arch.quadraticCurveTo(6.5, 22.6, 0, 24); arch.quadraticCurveTo(-6.5, 22.6, -7, 17); arch.lineTo(-7, 0); arch.closePath();
  b.add(new THREE.ExtrudeGeometry(arch, { depth: .7, bevelEnabled: false, curveSegments: 8 }), ST, 0, 0, Z0 + 1.2, { c2: 0xC4B9A6 });
  const tym = new THREE.Shape(); tym.moveTo(-7, 18); tym.lineTo(7, 18); tym.quadraticCurveTo(6.4, 22.6, 0, 24); tym.quadraticCurveTo(-6.4, 22.6, -7, 18); tym.closePath();
  b.add(new THREE.ShapeGeometry(tym, 8), 0xD99A45, 0, 0, Z0 + 1.3, { k: 'lit', c2: 0xFFE9A8 }); for (const x of [-3.5, 0, 3.5]) b.add(gBox(.25, 6, .2), ST2, x, 21, Z0 + 1.4); b.add(gBox(14.6, .7, .9), ST2, 0, 18, Z0 + 1.5);
  for (let k = 0; k < 3; k++) b.add(gBox(22 + k * 3, .4, 2), ST2, 0, .2 - k * .4 + .4, Z0 + 2.4 + k * 1.6);
  const torches = [-10.6, 10.6].map(x => { seg(b, [x, 8.5, Z0 + 1.2], [x, 9.6, Z0 + 2.2], .16, 0x2E2A28); b.add(gCone(.34, .7, 6), 0x2E2A28, x, 9.8, Z0 + 2.2, { rx: PI }); return [halo(0xFFA040, 9, x, 10.6, Z0 + 2.3, g, .8), mesh0(lumpy(gIco(.36, 1), .2), new THREE.MeshBasicMaterial({ color: 0xFFC060 }), g, x, 10.5, Z0 + 2.2)]; });
  b.build(g); stars(g, 500, 600);
  // 떠 있는 촛불
  const N = 120, cand = new THREE.InstancedMesh(new THREE.CylinderGeometry(.11, .13, .9, 8), new THREE.MeshStandardMaterial({ color: 0xF3EAD3, emissive: 0x4A3414, emissiveIntensity: .7 }), N), flame = new THREE.InstancedMesh(new THREE.ConeGeometry(.13, .42, 6), new THREE.MeshBasicMaterial({ color: 0xFFC86A }), N);
  const cp = Array.from({ length: N }, () => [R(-13, 13), R(7.4, 14.5), R(-72, 22), R(0, 6.28), R(.5, 1.2)]); cand.frustumCulled = flame.frustumCulled = false; g.add(cand, flame);
  const lamp = new THREE.PointLight(0xFFC070, 950, 130); lamp.position.set(0, 12, -6); g.add(lamp); const out = new THREE.PointLight(0xFFB060, 420, 70); out.position.set(0, 9, Z0 + 12); g.add(out);
  // 문짝: 세로 널, 쇠띠, 고리 손잡이. 안쪽으로 열린다.
  const leaf = k => mk(bb => { for (let i = 0; i < 7; i++) bb.add(gBox(.98, 18, .5), WD2, k * (i + .5), 9, 0, { j: .05, c2: 0x6A4E3A }); for (const y of [3, 9, 15]){ bb.add(gBox(6.2, .4, .62), 0x2E2A28, k * 3.2, y, 0); bb.add(gCone(.3, .7, 4), 0x2E2A28, k * 6.5, y, 0, { rz: -k * PI / 2, s: [1, 1, 1.1] }); }
    for (const z of [.34, -.34]) bb.add(new THREE.TorusGeometry(.45, .08, 6, 14), GD, k * 6.1, 8, z); });
  const doorL = G(g), doorR = G(g); doorL.position.set(-7, 0, Z0 + .6); doorR.position.set(7, 0, Z0 + .6); doorL.add(leaf(1)); doorR.add(leaf(-1));
  const el = () => performance.now() - (SETS.hall.t0 || 0), ease = x => x * x * (3 - 2 * x), open = () => ease(clamp((el() - 500) / 2400)), walk = () => ease(clamp((el() - 1100) / 3100));
  SETS.hall.enter = () => { SETS.hall.t0 = performance.now(); const d = D(); d.dir = 1; d.walkUntil = performance.now() + 4200; };
  SETS.hall.cam = o => { const z = 52 - walk() * 30 - o.k * 12; return [[0, 5.2, z], [0, 6.2 + (1 - walk()) * 3, z - 30]]; };
  SETS.hall.tick = t => { const e = open(); doorL.rotation.y = e * 1.5; doorR.rotation.y = -e * 1.5; lamp.position.z = cam.position.z - 16;
    torches.forEach(([h, f], i) => { const s = 1 + Math.sin(t * 11 + i * 2) * .12; h.scale.setScalar(9 * s); f.scale.set(1, 1.3 * s, 1); });
    cp.forEach((c, i) => { const y = c[1] + Math.sin(t * c[4] + c[3]) * .5; _d.position.set(c[0], y, c[2]); _d.rotation.set(0, 0, 0); _d.scale.setScalar(1); _d.updateMatrix(); cand.setMatrixAt(i, _d.matrix); _d.position.y = y + .64; _d.scale.set(1, 1.1 + Math.sin(t * 9 + c[3]) * .22, 1); _d.updateMatrix(); flame.setMatrixAt(i, _d.matrix); });
    cand.instanceMatrix.needsUpdate = flame.instanceMatrix.needsUpdate = true; };
}
{ // 5) 탑: 노을 속에서 바깥 계단을 따라 한 층씩 올라간다. 꼭대기 방에 빈 의자 셋.
  const AZ = .5, g = G(scene); SETS.tower = { g, dark: false, fog: [110, 640], sky: { top: 0xB7A6DA, hor: 0xFFCB98, low: 0xE6A77C, sun: [-.305, .06, -.95], sunCol: 0xFFB060, glow: 1.3, disc: .036, discCol: 0xFFF0C8 }, hemi: [0xFFE3C8, 0x8A7A6A, 1.15], sun: [0xFFB070, 1.7, [95, 34, -31]] };
  const b = new Batch(), S1 = 0xD9CDB8, S1b = 0xF3E6CF, S2 = 0xB4A894, S3 = 0x8F8676, RF = 0x5B4E8A, WD = 0x4A372B, TR = y => 7 - y * .016, SD = [-.95, .31];
  const th = (x, z) => { const d = Math.hypot(x, z); return (nz(x, z) * 1.1 + 1.1) * sstep(14, 50, d) + sstep(110, 280, d) * 10; };
  terrain(g, 760, 760, 0, -60, 9, th, (x, z, y, c) => c.set(0x86AE6E).lerp(_c.set(0xB9BE74), nz(x * 2, z * 2) * .5 + .5).lerp(_c2.set(0xC9A46A), sstep(.2, .9, nz(x * .6 + 5, z * .6)) * .35));
  ribbon(b, t => [Math.sin(AZ + .35) * (8 + t * 90) + Math.sin(t * 5) * 4, Math.cos(AZ + .35) * (8 + t * 90)], 40, 1.8, th, 0xE6D3AC, 0xB9AE7C);
  b.add(gCyl(7.7, 8.8, 3, 18), S3, 0, 1.5, 0, { j: .04 }); b.add(gCyl(TR(60), TR(0), 60, 20), S1, 0, 30, 0, { k: 'smooth', c2: S1b, ao: .2 });
  for (let y = 12; y < 60; y += 12) b.add(gCyl(TR(y) + .22, TR(y) + .22, .5, 20), S2, 0, y, 0);
  // 탑을 감아 오르는 바깥 계단과 난간
  let pp = null; for (let k = 0; k < 118; k++){ const y = .4 + k * .5, a = AZ - 1.3 + k * .16, r = TR(y), sx = Math.sin(a), cz = Math.cos(a);
    b.add(gBox(2.1, .26, 1.45), S1b, sx * (r + .95), y, cz * (r + .95), { ry: a - PI / 2, j: .05 }); b.add(gBox(1.7, 1.0, 1.5), S2, sx * (r + .7), y - .62, cz * (r + .7), { ry: a - PI / 2, j: .04 });
    if (k % 2 === 0){ const p = [sx * (r + 1.9), y + 1.3, cz * (r + 1.9)]; b.add(gBox(.12, 1.3, .12), WD, p[0], y + .7, p[2]); if (pp) seg(b, pp, p, .1, WD); pp = p; } }
  for (let y = 7, k = 0; y < 56; y += 5.2, k++){ const a = AZ - 1.3 + (y / .5) * .16 + PI * .9, r = TR(y) + .02; b.add(gGoth(1.5, 2.7), S3, Math.sin(a) * r, y - .1, Math.cos(a) * r, { ry: a }); b.add(gGoth(1.1, 2.3), 0xFFBE55, Math.sin(a) * (r + .05), y, Math.cos(a) * (r + .05), { ry: a, k: 'lit', c2: 0xFFF2B8 }); }
  { const a = AZ + .35, r = TR(1) + .35; b.add(gGoth(3, 4.6), S3, Math.sin(a) * r, 0, Math.cos(a) * r, { ry: a }); b.add(gGoth(2.3, 4.1), WD, Math.sin(a) * (r + .06), 0, Math.cos(a) * (r + .06), { ry: a, c2: 0x6A4E3A }); }
  // 꼭대기 방: 기둥 여덟, 낮은 난간, 뾰족지붕
  const FY = 63; b.add(gCyl(8.7, 6.1, 2.6, 20), S2, 0, 61.3, 0, { k: 'smooth', c2: S1 }); b.add(gCyl(8.9, 8.9, .5, 20), S3, 0, FY - .25, 0); b.add(gCyl(8.4, 8.4, .06, 20), 0xC8B79C, 0, FY + .03, 0);
  const cols = []; for (let k = 0; k < 8; k++){ const a = AZ + (k + .5) * TAU / 8, p = [Math.sin(a) * 8.1, FY, Math.cos(a) * 8.1]; cols.push(p); b.add(gCyl(.34, .42, 5.4, 8), S1, p[0], FY + 2.7, p[2], { k: 'smooth', c2: S1b }); b.add(gBox(1, .4, 1), S2, p[0], FY + 5.4, p[2], { ry: a }); }
  cols.forEach((p, k) => { const q = cols[(k + 1) % 8]; seg(b, [p[0], FY + .45, p[2]], [q[0], FY + .45, q[2]], .28, S2, { h: .9 }); });
  b.add(gCyl(8.9, 8.9, .8, 20), S2, 0, FY + 6, 0); b.add(gCyl(7.8, 7.8, .06, 20), 0xFFD890, 0, FY + 5.55, 0, { k: 'lit' }); b.add(gHat(10.4, 15, 14), RF, 0, FY + 6.5, 0, { c2: 0x8576BA, j: .07 });
  b.add(gCyl(.07, .07, 5, 5), 0x2E2A28, 0, FY + 23.5, 0); b.add(gBox(2.6, 1.3, .06), 0x2D9BB2, 1.4, FY + 25, 0, { c2: 0x54BCD0 }); b.add(gCyl(.04, .04, 1.6, 4), 0x2E2A28, 0, FY + 4.8, 0); b.add(gCyl(.3, .22, .6, 4), 0xFFDF90, 0, FY + 3.8, 0, { k: 'lit', c2: 0xFFF7D6 });
  for (const da of [-.62, 0, .62]){ const a = AZ + da; b.at(Math.sin(a) * 3.6, FY, Math.cos(a) * 3.6, a, 1.25, () => {                                  // 빈 의자 셋 (심사위원석)
    b.add(gBox(1.3, .2, 1.2), WD, 0, 1.0, 0); for (const [x, z] of [[-.55, .5], [.55, .5], [-.55, -.5], [.55, -.5]]) b.add(gBox(.14, 1, .14), WD, x, .5, z);
    b.add(gGoth(1.3, 3.0), WD, 0, 1.0, -.56, { c2: 0x7A5A46 }); b.add(gBox(1.3, 2, .1), WD, 0, 2, -.6); b.add(gBox(1.08, .16, 1), 0x554596, 0, 1.17, .04, { c2: 0x7C6DB0 }); b.add(gGoth(.8, 1.7), 0x554596, 0, 1.5, -.5, { c2: 0x7C6DB0 });
    for (const s of [-1, 1]){ b.add(gBox(.12, .1, 1.1), WD, s * .62, 1.7, 0); b.add(gBox(.12, .7, .12), WD, s * .62, 1.35, .48); } }); }
  b.build(g); halo(0xFFD890, 26, 0, FY + 3.6, 0, g, .5);
  mesh0(new THREE.CircleGeometry(1, 20).rotateX(-PI / 2), SHADOW.children[0].material, g, SD[0] * 42, .25, SD[1] * 42).scale.set(52, 1, 9); g.children[g.children.length - 1].rotation.y = Math.atan2(-SD[1], SD[0]);   // 탑의 긴 그림자
  const ws = school(g); ws.position.set(-150, 2, -110); ws.rotation.y = .7; ws.scale.setScalar(1.15);
  grove(g, 150, [-200, 200, -240, 90], (x, z) => { const d = Math.hypot(x, z); return d < 20 || Math.hypot(x + 150, z + 110) < 34 ? 0 : d < 60 ? 1.1 : 2; }, th, { tint: [1.08, .98, .82], mix: [.35, .4, .25], shadow: (x, z) => Math.hypot(x, z) < 90, sd: SD });
  mountains(g, -470, 0xC9A2B4, 0xF2C9A8, { w: 520, h0: 40, h1: 95 }); mountains(g, -380, 0xA98AA8, 0xDDB09C, { w: 480, h0: 26, h1: 60 });
  const cl = clouds(g, 13, 105, [-460, -160], 0xF0A98E, 0xFFEBD2, 380);
  const C = (d, y) => [Math.sin(AZ) * d, y, Math.cos(AZ) * d], P = [C(108, 6), C(46, 33), C(35, FY + 2.4)];
  const CAMS = [[P[0], aim(P[0], [0, 30, 0], .58, .1)], [P[1], aim(P[1], [0, 42, 0], .62, .6)], [P[2], aim(P[2], [0, FY + 3.2, 0], .62, .62)]];
  SETS.tower.cam = o => CAMS[Math.min(2, o.k)];
  SETS.tower.tick = t => { cl.position.x = Math.sin(t * .02) * 30; };
}
{ // 6) 갈림길: 해가 뜨고, 세 갈래 길과 이정표, 멀리 돌다리 위로 떠나는 기차
  const g = G(scene); SETS.cross = { g, dark: false, fog: [100, 640], sky: { top: 0xA6D0EE, hor: 0xFFE3A8, low: 0xDCCB86, sun: [.469, .1, -.882], sunCol: 0xFFD070, glow: 1.5, disc: .05, discCol: 0xFFF6D0 }, hemi: [0xFFF4D8, 0x9DB07A, 1.2], sun: [0xFFE0A0, 1.6, [70, 30, -60]] };
  const b = new Batch(), SP = [5, 0, 8], SD = [-.76, .65];
  const PATHS = [s => [-s * .62 - Math.sin(s / 28) * 5, -s * .8], s => [Math.sin(s / 35) * 8, -s], s => [s * .62 + Math.sin(s / 30) * 5, -s * .8]];
  const near = (x, z) => { let d = z > 0 ? Math.abs(x + Math.sin(z / 14) * 1.2) : 99; if (z <= 2) for (const [k, p] of [[.8, PATHS[0]], [1, PATHS[1]], [.8, PATHS[2]]]) d = Math.min(d, Math.abs(x - p(Math.max(0, -z) / k)[0])); return d; };
  const ch = (x, z) => (nz(x, z) * 2 + 1.2) * sstep(6, 24, near(x, z)) + sstep(70, 220, Math.hypot(x, z)) * (6 + nz(x * .5, z * .5) * 7);
  terrain(g, 800, 640, 0, -200, 8, ch, (x, z, y, c) => c.set(0x8DBE74).lerp(_c.set(0xB5CC7C), nz(x * 2, z * 2) * .5 + .5).lerp(_c2.set(0xE6CB73), sstep(.05, .6, nz(x * .55 + 3, z * .55 - 7)) * sstep(8, 30, near(x, z)) * .85));
  ribbon(b, t => [-Math.sin((1 - t) * 60 / 14) * 1.2, 60 - t * 60], 30, 2.3, ch, 0xE8D8B0, 0xBDB67C); PATHS.forEach(p => ribbon(b, t => p(t * 200), 90, 2.0, ch, 0xE8D8B0, 0xBDB67C));
  // 길가 울타리
  for (const s of [-1, 1]){ let pp = null; for (let z = 46; z > 9; z -= 3.2){ const x = -Math.sin(z / 14) * 1.2 + s * 4.4, y = ch(x, z); if (s > 0 && Math.abs(z - SP[2]) < 3){ pp = null; continue; } b.add(gBox(.2, 1.3, .2), 0x8A6548, x, y + .6, z, { ry: R(-.2, .2), rz: R(-.06, .06) }); const p = [x, y + 1.05, z]; if (pp){ seg(b, pp, p, .1, 0x9A7556); seg(b, [pp[0], pp[1] - .5, pp[2]], [p[0], p[1] - .5, p[2]], .1, 0x9A7556); } pp = p; } }
  // 돌다리(아치 구름다리)
  const via = new THREE.Shape(); via.moveTo(-290, -6); via.lineTo(290, -6); via.lineTo(290, 22); via.lineTo(-290, 22); via.closePath();
  for (let x = -276; x <= 276; x += 23){ const h = new THREE.Path(); h.moveTo(x - 8, -6); h.lineTo(x + 8, -6); h.lineTo(x + 8, 9); h.absarc(x, 9, 8, 0, PI, false); h.lineTo(x - 8, -6); via.holes.push(h); }
  b.add(new THREE.ExtrudeGeometry(via, { depth: 4.6, bevelEnabled: false, curveSegments: 5 }), 0xB9AE98, 0, 0, -262.3, { c2: 0xE9DDC2 }); b.add(gBox(580, .7, 5.4), 0xA29884, 0, 22.3, -260);
  // 이정표: 뾰족한 기둥, 돌무지, 화살표 모양 널
  b.add(gCyl(.13, .2, 7.6, 6), 0x7A5A46, SP[0], 3.8, SP[2], { rz: .02, c2: 0x9A7556 }); b.add(gCone(.22, .5, 6), 0x5E4636, SP[0], 7.8, SP[2]);
  for (let k = 0; k < 6; k++) b.add(lumpy(gIco(1, 0), .2, k), 0x9A968C, SP[0] + Math.cos(k * 1.1) * .5, .2, SP[2] + Math.sin(k * 1.1) * .5, { s: R(.3, .5), c2: 0xC6C1B4 });
  b.build(g); instances(g, SHADOW, [shadowItem(SP[0], 0, SP[2], 1.3, SD)]);
  [[0x1B7385, '국가연구소', -1, .12], [0x554596, '기업연구소', 1, .34], [0x047857, '박사', 1, -.12]].forEach(([c, txt, dir, ry], i) => { const bd = G(g); bd.position.set(SP[0] + dir * .5, 6.6 - i * 1.42, SP[2] + .22); bd.rotation.set(0, ry, R(-.03, .03));
    const s = new THREE.Shape(); s.moveTo(-2.3, -.56); s.lineTo(1.7, -.56); s.lineTo(2.45, 0); s.lineTo(1.7, .56); s.lineTo(-2.3, .56); s.closePath(); const ge = new THREE.ExtrudeGeometry(s, { depth: .16, bevelEnabled: false }); ge.translate(1.4, 0, -.08); if (dir < 0) ge.scale(-1, 1, 1);
    bd.add(mk(bb => bb.add(ge, new THREE.Color(c).multiplyScalar(.72).getHex(), 0, 0, 0, { k: 'lit' }))); const lb = new THREE.Mesh(new THREE.PlaneGeometry(3.3, .94), label(txt, '#' + c.toString(16).padStart(6, '0'), 280, 80)); lb.position.set(dir * 1.25, 0, .1); bd.add(lb); });
  const fl = [], rk = [], FC = [0xffffff, 0xFFE27A, 0xF4A6C0, 0xC9B5F2].map(c => new THREE.Color(c));
  for (let i = 0; i < 150; i++){ const x = R(-40, 40), z = R(-50, 50), d = near(x, z); if (d < 2.8 || d > 12) continue; if (rnd() < .2) rk.push({ x, y: ch(x, z), z, s: R(.5, 1.2), ry: R(0, 6) }); else fl.push({ x, y: ch(x, z), z, s: R(.9, 1.6), ry: R(0, 6), c: FC[Math.floor(R(0, 4))] }); }
  instances(g, FLOWER, fl); instances(g, ROCK, rk);
  grove(g, 130, [-230, 230, -250, 60], (x, z) => near(x, z) < 16 || Math.hypot(x - 2, z - 22) < 28 ? 0 : near(x, z) < 40 ? 1.1 : 2, ch, { tint: [1.06, 1.02, .8], mix: [.2, .5, .3], shadow: (x, z) => Math.hypot(x, z) < 80, sd: SD });
  mountains(g, -520, 0xCDBE9C, 0xF6E3B4, { w: 560, h0: 22, h1: 42 }); mountains(g, -430, 0xB5B08E, 0xE6D6A6, { w: 500, h0: 14, h1: 28 }); const cl = clouds(g, 12, 100, [-460, -160], 0xF6D9A8, 0xFFF7E4, 380);
  const train = makeTrain(); train.position.set(-160, 22.7, -260); train.scale.setScalar(1.3); g.add(train);
  const owl = makeOwl(); owl.scale.setScalar(1.2); g.add(owl);
  const T1 = [SP[0], 4.4, SP[2]], T3 = [SP[0], 6.6, SP[2]], PS = [[-2, 3.6, 30], [-2.5, 3.7, 25.5], [-.5, 3.9, 24], [11.5, 3.6, 29]];
  const CAMS = [[PS[0], aim(PS[0], T1, .58, -.19)], [PS[1], aim(PS[1], T3, .66, .72)], [PS[2], aim(PS[2], T3, .64, .7)], [PS[3], aim(PS[3], T1, -.68, -.12)]];
  // 마지막 장: 가까운 철길에 선 기차. 도비가 맨 뒤 난간에 타고 떠난다. (rig 안의 좌표 = 마지막 장 카메라에서 본 좌표)
  const rig = G(g), RY = -2.85, RD = -11, TS = 1.2, X0 = 42.2, guideEl = document.getElementById('guide');
  { _tc.position.set(...PS[3]); _tc.lookAt(...CAMS[3][1]); _tc.updateMatrixWorld(); rig.position.copy(_tc.position); rig.quaternion.copy(_tc.quaternion); }
  rig.add(mk(b => { b.add(gBox(400, 3, 4.8), 0x8E8672, 0, RY - 1.5, RD, { c2: 0xB9AF96 }); for (const z of [1.18, -1.18]) b.add(gBox(400, .14, .12), 0x5A5F68, 0, RY + .07, RD + z * TS); for (let x = -70; x <= 70; x += 1.15) b.add(gBox(.32, .1, 3.3), 0x6B5340, x, RY + .04, RD); }));
  const train2 = makeTrain(); train2.scale.setScalar(TS); train2.position.set(X0, RY, RD); rig.add(train2);
  train2.add(mk(b => { const BLK = 0x25272D, GD = 0xE0B040; b.add(gBox(1.8, .2, 2.2), BLK, -33.8, 1.3, 0); b.add(gBox(1.8, .08, .08), GD, -33.8, 2.35, -1.05); for (const x of [-34.65, -33.0]) b.add(gBox(.08, 1, .08), GD, x, 1.85, -1.05); b.add(gBox(.08, .08, 2.18), GD, -34.66, 2.35, 0); b.add(gBox(.08, 1, .08), GD, -34.66, 1.85, 1.05); b.add(gBox(.5, .35, .35), 0xD23B32, -34.75, 1.75, 0, { k: 'lit' }); }));
  rig.visible = false; let wasFin = false, f0 = 0, gone = false;
  const relDobby = () => { if (!dobbyEl) return; const st = dobbyEl.style; st.translate = st.scale = st.transition = st.transformOrigin = st.visibility = ''; };
  SETS.cross.leave = () => { wasFin = false; rig.visible = false; relDobby(); };
  SETS.cross.cam = o => CAMS[Math.min(3, o.k)];
  SETS.cross.tick = (t, o) => {
    if (o.fin !== wasFin){ wasFin = o.fin; f0 = performance.now(); gone = false; if (!o.fin) relDobby(); }
    rig.visible = o.fin; const el = (performance.now() - f0) / 1000; train.visible = !o.fin || el > 9;
    if (o.fin){ const m = Math.max(0, el - 4.2), dx = m < 8 ? .55 * m * m : 35.2 + 8.8 * (m - 8); train2.position.x = X0 + dx; train2.userData.roll(dx / TS); train2.userData.smoke(t, clamp(m / 3));
      if (dobbyEl){ rig.updateWorldMatrix(true, true); _a.set(-33.8, 1.42, .6); train2.localToWorld(_a); cam.updateMatrixWorld(); cam.worldToLocal(_a); const dep = Math.max(.1, -_a.z), ax = 640 + _a.x / (TH * dep) * 640, ay = 360 - _a.y / (TV * dep) * 360, sc = 2.9 * 360 / (TV * dep) / 223, st = dobbyEl.style;
        st.transition = 'none'; st.transformOrigin = '50% 82%'; st.translate = `${(ax - 1100).toFixed(1)}px ${(ay - 522.4).toFixed(1)}px`; st.scale = sc.toFixed(3); st.visibility = ax > 1480 ? 'hidden' : ''; }
      if (el > 10.5 && !gone){ gone = true; if (guideEl) guideEl.classList.add('off'); } }
    const x = o.fin ? -150 + Math.max(0, el - 9) * 12 : -300 + ((t * 9) % 600); train.position.x = x; train.userData.roll(x / 1.3); train.userData.smoke(t, 1); cl.position.x = Math.sin(t * .02) * 30;
    sun.intensity = 1.5 + o.u * .45; hemi.intensity = 1.15 + o.u * .2;                                                       // 장이 넘어갈수록 밝아진다
    owl.visible = o.fin; if (o.fin){ cam.updateMatrixWorld(); fly(owl, (k, v) => { camPt(v, -.2 - k * .5, .1 + k * .5, 11); v.lerp(camPt(_s, -.9, .62, 150), k * k); }, (t * .1) % 1, t); } };   // 마지막 장: 다음 편지를 물고 숲 쪽으로
}
function mesh0(geo, mat, parent, x = 0, y = 0, z = 0){ const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); if (parent) parent.add(o); return o; }

// ── 어느 장이 어느 장면인가 ──
const kind = s => { const ch = s.dataset.ch, t = s.dataset.title || '', div = s.classList.contains('divider');
  if (ch === 'intro') return 'forest';
  if (ch === 'ch1') return t.startsWith('1.8') ? 'station' : 'forest';
  if (ch === 'ch2') return div ? 'lake' : 'hall';
  if (ch === 'ch3') return 'tower';
  return 'cross'; };
const MAP = slides.map(s => kind(s));
// 장마다: 그 장면 안에서 몇 번째 자리인가(k), 진행(u), 넓게 보이는 장인가(wide). 같은 자리에 머무는 장(data-same-scene)은 k가 늘지 않는다.
const U = (() => { const cnt = {}; let sub = 0; const out = slides.map((s, i) => { const m = MAP[i]; if (!(m in cnt)){ cnt[m] = 0; sub = 0; } else if (!s.hasAttribute('data-same-scene')){ cnt[m]++; sub = 0; } else sub++; return { i, k: cnt[m], sub, u: 0, wide: s.matches('.divider,.cover,.finale'), fin: s.classList.contains('finale') }; });
  out.forEach((o, i) => o.u = cnt[MAP[i]] ? o.k / cnt[MAP[i]] : 0); return out; })();
Object.values(SETS).forEach(s => s.g.visible = false);

let dead = false, slow = 0, frames = 0, avg = 16;
let curSet = null, curU = U[0], tgt = [new THREE.Vector3(), new THREE.Vector3()], pos = new THREE.Vector3(), look = new THREE.Vector3(), snap = true, swapTimer = null;
function apply(name){
  if (curSet){ SETS[curSet].g.visible = false; if (SETS[curSet].leave) SETS[curSet].leave(); }
  curSet = name; const s = SETS[name]; s.g.visible = true;
  hemi.color.set(s.hemi[0]); hemi.groundColor.set(s.hemi[1]); hemi.intensity = s.hemi[2];
  sun.color.set(s.sun[0]); sun.intensity = s.sun[1]; sun.position.set(...s.sun[2]);
  stage.classList.toggle('dark3d', !!s.dark); if (s.enter) s.enter(); snap = true;
}
function go(i){
  if (dead) return; if (!world.classList.contains('w3d')) world.classList.add('w3d');
  const name = MAP[i]; curU = U[i];
  if (name === curSet) return;
  clearTimeout(swapTimer);
  if (!curSet){ apply(name); return; }
  if (!fade.classList.contains('on')) fade.classList.add('on');
  swapTimer = setTimeout(() => { apply(name); setTimeout(() => fade.classList.remove('on'), 60); }, 400);
}
const active = () => slides.findIndex(s => s.classList.contains('active'));
let lastI = -1;
new MutationObserver(() => { const i = active(); if (i >= 0 && i !== lastI){ lastI = i; go(i); } else if (!dead && !world.classList.contains('w3d')) world.classList.add('w3d'); }).observe(stage, { subtree: true, attributes: true, attributeFilter: ['class'] });

world.append(canvas, fade); world.classList.add('w3d');
{ const i = active(); lastI = i; go(i >= 0 ? i : 0); }

const bg = new THREE.Color();
let last = performance.now();
function giveUp(){ dead = true; world.classList.remove('w3d'); stage.classList.remove('dark3d'); canvas.remove(); fade.remove(); if (dobbyEl){ const st = dobbyEl.style; st.translate = st.scale = st.transition = st.transformOrigin = st.visibility = ''; } renderer.dispose(); window.world3d.dead = true; }
function frame(now){
  if (dead) return;
  const raw = now - last; frames++;
  if (frames > 12 && raw < 2000){ avg += (raw - avg) * .1; if (avg > 70) slow++; else slow = Math.max(0, slow - 1); }
  if (slow > 40){ slow = 0; avg = 16; if (++RES < SIZES.length) renderer.setSize(...SIZES[RES], false); else return giveUp(); }
  window.world3d.ms = Math.round(avg); window.world3d.res = RES;
  const dt = Math.min(.05, raw / 1000), t = now / 1000; last = now;
  const s = SETS[curSet];
  if (s){
    const [p, l] = s.cam(curU); tgt[0].set(...p); tgt[1].set(...l);
    if (snap){ pos.copy(tgt[0]); look.copy(tgt[1]); snap = false; }
    const a = 1 - Math.exp(-dt * 2.2); pos.lerp(tgt[0], a); look.lerp(tgt[1], a);
    cam.position.copy(pos); const walking = curSet !== 'lake' && now < (D().walkUntil || 0);
    cam.position.y += walking ? Math.abs(Math.sin(t * 9.5)) * .13 : Math.sin(t * 1.1) * .04; cam.lookAt(look);
    if (s.tick) s.tick(t, curU);
    const k = s.sky; SU.top.value.set(k.top); SU.hor.value.set(k.hor); SU.low.value.set(k.low); SU.sunDir.value.set(...k.sun).normalize(); SU.sunCol.value.set(k.sunCol); SU.glow.value = k.glow; SU.cosR.value = k.disc ? Math.cos(k.disc) : 2; SU.discCol.value.set(k.discCol || 0xffffff);
    dome.position.copy(cam.position); bg.set(k.hor); scene.background = bg; if (!scene.fog) scene.fog = new THREE.Fog(bg, 60, 520); scene.fog.color.copy(bg);
    scene.fog.near = s.fog[0]; scene.fog.far = s.fog[1];
    renderer.render(scene, cam);
  }
  requestAnimationFrame(frame);
}
window.world3d = { go, SETS, ms: 0, res: 0, dead: false };
requestAnimationFrame(frame);
