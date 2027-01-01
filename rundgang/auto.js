// DK Coach — Coach DK im kleinen Supersportwagen (Testversion 31.12.2026, Devin: „der sitzt dann sozusagen auf diesem Auto … der fährt das … und zeigt dann genau die Sachen“).
// Coach DK ist dieselbe Figur wie in den Übungen (figur.js, figur-modell.js), nur kleiner und mit etwas größerem Kopf. Das Auto ist hier gebaut, ohne Dateien.
// Gezeichnet wird in dasselbe Bild wie das Studio, direkt danach: So verdecken Wände und Geräte das Auto richtig.
import * as THREE from 'three';
import { MASS, gelenke } from '../figur.js';
import { FigurModell, BAU, ladeKoerper } from '../figur-modell.js';
import { GOLD, SCHWARZ } from './farben.js';

const RAD = Math.PI / 180, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), klemme = (x, a, b) => Math.min(b, Math.max(a, x)), sanft = (u) => u * u * (3 - 2 * u);
const KLEIN = 0.6, KOPF = 1.36, BEIN = 0.86;   // Größe von Coach DK, Kopf etwas größer, Beine etwas kürzer
const SITZ = V(0, 0.25, -0.15), LENKRAD = V(0, 0.445, 0.115);

/* ---------- Bausteine ---------- */
// Form entlang z aus weichen Querschnitten: st = [{ z, w halbe Breite, b unten, t oben, n Ecken }], Enden rund
function rumpf(st, n = 3.4, ende = 0.09) {
  const L = 44, R = 48, P = [], I = [], z0 = st[0].z, z1 = st[st.length - 1].z;
  const wert = (z, k) => { let i = 0; while (i < st.length - 2 && z >= st[i + 1].z) i++; const a = st[i], b = st[i + 1]; return a[k] + (b[k] - a[k]) * sanft(klemme((z - a.z) / (b.z - a.z), 0, 1)); };
  for (let j = 0; j <= L; j++) { const q = j / L, z = z0 + (z1 - z0) * (q - Math.sin(q * 2 * Math.PI) / (2 * Math.PI) * 0.75), e = Math.min(z - z0, z1 - z), k = e < ende ? Math.sqrt(Math.max(0, 1 - (1 - e / ende) ** 2)) : 1, w = wert(z, 'w') * (0.55 + 0.45 * k) * (j === 0 || j === L ? 0.001 : 1), b = wert(z, 'b'), t = wert(z, 't'), m = (b + t) / 2, h = (t - b) / 2 * (0.4 + 0.6 * k) * (j === 0 || j === L ? 0.001 : 1);
    for (let i = 0; i < R; i++) { const a = i / R * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); P.push(Math.sign(c) * Math.abs(c) ** (2 / n) * w, m + Math.sign(s) * Math.abs(s) ** (2 / n) * h, z); } }
  for (let j = 0; j < L; j++) for (let i = 0; i < R; i++) { const a = j * R + i, b = j * R + (i + 1) % R; I.push(a, b, b + R, a, b + R, a + R); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// DK-Zeichen, dieselbe Form wie im Studio
function dkForm(tiefe) {
  const p = (x, y) => [x + y * 0.077, y], linie = (l) => { const f = new THREE.Shape(); l.forEach(([x, y], i) => { const q = p(x, y); if (i) f.lineTo(...q); else f.moveTo(...q); }); return f; };
  const bo = (x0, y0, ax, ay, bx, by, x1, y1) => Array.from({ length: 12 }, (_, i) => { const t = (i + 1) / 12, w = 1 - t; return [w * w * w * x0 + 3 * w * w * t * ax + 3 * w * t * t * bx + t * t * t * x1, w * w * w * y0 + 3 * w * w * t * ay + 3 * w * t * t * by + t * t * t * y1]; });
  const D = linie([[0, 0], [0.42, 0], ...bo(0.42, 0, 0.8, 0, 0.98, 0.2, 0.98, 0.5), ...bo(0.98, 0.5, 0.98, 0.8, 0.8, 1, 0.42, 1), [0, 1], [0, 0.965], [0.13, 0.94], [0.13, 0.06], [0, 0.035]]); D.holes.push(new THREE.Path(linie([[0.28, 0.05], [0.28, 0.95], [0.4, 0.95], ...bo(0.4, 0.95, 0.66, 0.95, 0.78, 0.76, 0.78, 0.5), ...bo(0.78, 0.5, 0.78, 0.24, 0.66, 0.05, 0.4, 0.05)]).getPoints()));
  const k = (l) => linie(l.map(([x, y]) => [x + 0.74, y - 0.3]));
  return new THREE.ExtrudeGeometry([D, k([[0, 0], [0.36, 0], [0.36, 0.035], [0.25, 0.06], [0.25, 0.94], [0.36, 0.965], [0.36, 1], [0, 1], [0, 0.965], [0.1, 0.94], [0.1, 0.06], [0, 0.035]]), k([[0.25, 0.38], [0.36, 0.5], [0.74, 0.94], [0.62, 0.965], [0.62, 1], [0.95, 1], [0.95, 0.965], [0.82, 0.94], [0.25, 0.3]]), k([[0.36, 0.5], [0.5, 0.62], [0.86, 0.08], [1, 0.035], [1, 0], [0.62, 0], [0.62, 0.035], [0.69, 0.07]])], { depth: tiefe, bevelEnabled: false }).translate(-0.92, -0.36, 0);
}

/* ---------- Karosserie: flacher, offener Supersportwagen ---------- */
// Querschnitte von vorn nach hinten: W Breite (halb), b Boden, m breiteste Stelle, ws/ys Schulter, wi/yi Kante zur Mitte, wc/yc darunter (im Cockpit die Innenwand), t Mitte oben
const SCHNITT = [
  { z: 0.765, W: 0.245, b: 0.07, m: 0.125, ws: 0.19, ys: 0.155, wi: 0.1, yi: 0.165, wc: 0.05, yc: 0.168, t: 0.169 },
  { z: 0.70, W: 0.318, b: 0.058, m: 0.15, ws: 0.262, ys: 0.215, wi: 0.14, yi: 0.208, wc: 0.07, yc: 0.206, t: 0.206 },
  { z: 0.58, W: 0.365, b: 0.055, m: 0.19, ws: 0.305, ys: 0.302, wi: 0.17, yi: 0.25, wc: 0.085, yc: 0.246, t: 0.248 },
  { z: 0.44, W: 0.378, b: 0.055, m: 0.20, ws: 0.312, ys: 0.346, wi: 0.18, yi: 0.285, wc: 0.09, yc: 0.285, t: 0.29 },
  { z: 0.28, W: 0.362, b: 0.055, m: 0.20, ws: 0.298, ys: 0.335, wi: 0.2, yi: 0.332, wc: 0.1, yc: 0.342, t: 0.346 },
  { z: 0.20, W: 0.348, b: 0.055, m: 0.20, ws: 0.288, ys: 0.338, wi: 0.212, yi: 0.354, wc: 0.11, yc: 0.366, t: 0.37 },
  { z: 0.165, W: 0.345, b: 0.055, m: 0.20, ws: 0.287, ys: 0.338, wi: 0.215, yi: 0.352, wc: 0.2, yc: 0.2, t: 0.16 },
  { z: -0.02, W: 0.345, b: 0.055, m: 0.20, ws: 0.29, ys: 0.338, wi: 0.218, yi: 0.346, wc: 0.205, yc: 0.15, t: 0.13 },
  { z: -0.26, W: 0.362, b: 0.055, m: 0.205, ws: 0.298, ys: 0.36, wi: 0.212, yi: 0.378, wc: 0.2, yc: 0.16, t: 0.13 },
  { z: -0.31, W: 0.37, b: 0.055, m: 0.21, ws: 0.302, ys: 0.37, wi: 0.2, yi: 0.418, wc: 0.11, yc: 0.43, t: 0.40 },
  { z: -0.45, W: 0.392, b: 0.06, m: 0.225, ws: 0.318, ys: 0.385, wi: 0.2, yi: 0.418, wc: 0.11, yc: 0.436, t: 0.395 },
  { z: -0.60, W: 0.385, b: 0.085, m: 0.24, ws: 0.312, ys: 0.372, wi: 0.2, yi: 0.39, wc: 0.11, yc: 0.4, t: 0.372 },
  { z: -0.72, W: 0.35, b: 0.13, m: 0.25, ws: 0.29, ys: 0.348, wi: 0.19, yi: 0.358, wc: 0.1, yc: 0.362, t: 0.352 },
  { z: -0.755, W: 0.325, b: 0.15, m: 0.25, ws: 0.27, ys: 0.33, wi: 0.18, yi: 0.338, wc: 0.1, yc: 0.341, t: 0.338 }
];
const RADV = { z: 0.44, r: 0.150 }, RADH = { z: -0.45, r: 0.164 };   // vorn und hinten, hinten größer
const cr = (a, b, c, d, u) => 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
function karosserie() {
  const P = [], I = [], M = 84, T = 7, K = Object.keys(SCHNITT[0]).slice(1), n = SCHNITT.length, R = [];
  for (let j = 0; j <= M; j++) { const q = j / M * (n - 1), i = Math.min(n - 2, Math.floor(q)), u = q - i, s = {}, S = SCHNITT; s.z = S[i].z + (S[i + 1].z - S[i].z) * u;
    const za = S[Math.max(0, i - 1)], zb = S[i], zc = S[i + 1], zd = S[Math.min(n - 1, i + 2)], d = zc.z - zb.z;   // Steigung nach echtem Abstand, gedämpft: kein Überschwingen an engen Schnitten
    for (const k of K) { const sb = (zb[k] - za[k]) / (zb.z - za.z || 1), sc = (zc[k] - zb[k]) / d, sd = (zd[k] - zc[k]) / (zd.z - zc.z || 1), m0 = sb * sc > 0 ? 2 * sb * sc / (sb + sc) : 0, m1 = sc * sd > 0 ? 2 * sc * sd / (sc + sd) : 0, u2 = u * u, u3 = u2 * u; s[k] = (2 * u3 - 3 * u2 + 1) * zb[k] + (u3 - 2 * u2 + u) * m0 * d + (3 * u2 - 2 * u3) * zc[k] + (u3 - u2) * m1 * d; }
    const l = [[0, s.b], [s.W * 0.8, s.b], [s.W * 0.965, s.b + 0.022], [s.W, s.m], [s.ws, s.ys], [s.wi, s.yi], [s.wc, s.yc], [0, s.t]], halb = [];
    for (let a = 0; a < l.length - 1; a++) for (let e = 0; e < T; e++) { const g = (x) => l[klemme(x, 0, l.length - 1)], w = e / T; halb.push([Math.max(0, cr(g(a - 1)[0], g(a)[0], g(a + 1)[0], g(a + 2)[0], w)), cr(g(a - 1)[1], g(a)[1], g(a + 1)[1], g(a + 2)[1], w)]); }
    halb[0][0] = 0; halb.push([0, s.t]); R.push([s.z, [...halb, ...halb.slice(1, -1).reverse().map(([x, y]) => [-x, y])]]); }
  const C = R[0][1].length; for (const [z, l] of R) for (const [x, y] of l) P.push(x, y, z);
  for (let j = 0; j < M; j++) for (let i = 0; i < C; i++) { const a = j * C + i, b = j * C + (i + 1) % C; I.push(a, b + C, b, a, a + C, b + C); }
  for (const [j, um] of [[0, 0], [M, 1]]) { const [z, l] = R[j], m = P.length / 3; P.push(0, (l[0][1] + l[(C / 2) | 0][1]) / 2, z); for (let i = 0; i < C; i++) { const a = j * C + i, b = j * C + (i + 1) % C; I.push(...(um ? [m, b, a] : [m, a, b])); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
// Lack mit Zeichnung: goldene Linien, Lufteinlässe und Radausschnitte entstehen im Farbprogramm, scharf in jeder Größe
function lackStoff() {
  const m = new THREE.MeshPhysicalMaterial({ color: SCHWARZ, roughness: 0.3, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uGold = { value: new THREE.Color(GOLD) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOrt; varying vec3 vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOrt = position; vNo = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOrt; varying vec3 vNo; uniform vec3 uGold;
float lin(float d, float b) { float f = fwidth(d) + 1e-5; return 1. - smoothstep(b - f, b + f, abs(d)); }
float drin(float d) { float f = fwidth(d) + 1e-5; return 1. - smoothstep(-f, f, d); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
float rv = length(vOrt.yz - vec2(${(RADV.r).toFixed(3)}, ${RADV.z})), rh = length(vOrt.yz - vec2(${(RADH.r).toFixed(3)}, ${RADH.z}));
if (abs(vOrt.x) > .215 && vOrt.y < .335 && (rv < ${(RADV.r + 0.018).toFixed(3)} || rh < ${(RADH.r + 0.018).toFixed(3)})) discard;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float ax = abs(vOrt.x), z = vOrt.z, y = vOrt.y, seite = step(.55, abs(vNo.x)), hoch = step(.2, vNo.y);
float innen = step(z, .185) * step(-.29, z) * step(ax, .2155) * step(y, .345);
float gold = lin(ax - .062, .0085) * hoch * (1. - innen) * step(y, .5);
gold = max(gold, lin(y - .083, .005) * step(.3, ax) * step(z, .29) * step(-.285, z));
float ein = max(max(-.30 - z, z + .115), max(y - .315 - z * .12, .165 - (z + .30) * .30 - y)); ein = max(ein, .33 - ax);
float dunkel_ = drin(ein); gold = max(gold, lin(ein - .004, .0035) * step(.33, ax));
float maul = max(max(ax - .205, .098 - y), y - .148 + ax * .08); dunkel_ = max(dunkel_, drin(maul) * step(.68, z));
float maul2 = max(max(.225 - ax, ax - .30), max(.085 - y, y - .165)); dunkel_ = max(dunkel_, drin(maul2) * step(.64, z));
dunkel_ = max(dunkel_, drin(max(ax - .285, max(.205 - y, y - .305))) * step(z, -.73)); dunkel_ = max(dunkel_, innen);
dunkel_ = max(dunkel_, step(y, .066));
for (int i = 0; i < 4; i++) { float lz = z + .40 + float(i) * .055; dunkel_ = max(dunkel_, lin(lz, .012) * step(ax, .085) * hoch); }
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.006), dunkel_); diffuseColor.rgb = mix(diffuseColor.rgb, uGold, gold);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, .9, dunkel_), .26, gold);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor * (1. - dunkel_), .85, gold);')
      .replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1. - dunkel_;');
  };
  return m;
}

function baueAuto() {
  const G = new THREE.Group(), M = THREE.MeshStandardMaterial, lack = lackStoff(), gold = new THREE.MeshPhysicalMaterial({ color: GOLD, roughness: 0.26, metalness: 0.85, clearcoat: 0.6, clearcoatRoughness: 0.15 }), leder = new M({ color: 0xe9e3d8, roughness: 0.6 }), karbon = new THREE.MeshPhysicalMaterial({ color: 0x101113, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
    gummi = new M({ color: 0x141517, roughness: 0.85 }), weiss = new M({ color: 0xffffff, roughness: 0.4 }), dunkel = new M({ color: 0x17181a, roughness: 0.7 }), schacht = new M({ color: 0x050506, roughness: 1, side: THREE.DoubleSide }), licht = new M({ color: 0xffffff, emissive: 0xfff6e8, emissiveIntensity: 2.2 }), ruck = new M({ color: 0xffd9a0, emissive: 0xffb04a, emissiveIntensity: 1.5 }),
    glas = new THREE.MeshPhysicalMaterial({ color: 0x0c0e11, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
  const N = (g, m, x = 0, y = 0, z = 0, eltern = G) => { const e = new THREE.Mesh(g, m); e.position.set(x, y, z); e.castShadow = true; e.receiveShadow = true; eltern.add(e); return e; };
  N(karosserie(), lack);
  // Sitz, Kopfstütze
  { N(rumpf([{ z: -0.13, w: 0.15, b: 0, t: 0.07 }, { z: 0.13, w: 0.15, b: 0, t: 0.07 }], 4, 0.05), leder, 0, 0.135, SITZ.z + 0.03).castShadow = false; const l = N(rumpf([{ z: -0.19, w: 0.15, b: 0, t: 0.08 }, { z: 0.1, w: 0.14, b: 0, t: 0.075 }, { z: 0.2, w: 0.085, b: 0, t: 0.06 }], 4, 0.06), leder, 0, 0.345, SITZ.z - 0.14); l.rotation.x = -Math.PI / 2 - 0.2; }
  // Gewölbte Scheibe wie ein Visier, mit goldener Kante
  { const U = 40, H = 8, P = [], I = [], kante = [], bei = (a, h) => { const c = Math.cos(a), s = Math.sin(a), rx = 0.245 - h * 0.035, rz = 0.37 - h * 0.13; return [Math.sign(s) * Math.abs(s) ** 0.8 * rx, 0.335 + 0.03 * Math.max(0, c) ** 2 + h * 0.155 * (0.45 + 0.55 * Math.max(0, c) ** 0.7), -0.06 + Math.max(0, c) ** 0.85 * rz]; };
    for (let j = 0; j <= H; j++) for (let i = 0; i <= U; i++) { const q = bei((i / U - 0.5) * Math.PI, j / H); P.push(...q); if (j === H) kante.push(V(...q)); } for (let j = 0; j < H; j++) for (let i = 0; i < U; i++) { const a = j * (U + 1) + i; I.push(a, a + 1, a + U + 2, a, a + U + 2, a + U + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const e = N(g, glas); e.castShadow = false; e.renderOrder = 3; N(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(kante), 60, 0.0045, 8), gold); }
  // Räder: Gummi, goldene Doppelspeichen, weiße Nabe; dunkler Schacht dahinter
  const raeder = [], lenk = [];
  for (const [A, br] of [[RADV, 0.05], [RADH, 0.06]]) { const r0 = A.r, rf = r0 * 0.76;
    const reifen = new THREE.LatheGeometry([[rf, -br], [r0 - 0.016, -br - 0.003], [r0 - 0.003, -br + 0.01], [r0, -br * 0.5], [r0, br * 0.5], [r0 - 0.003, br - 0.01], [r0 - 0.016, br + 0.003], [rf, br], [rf, -br]].map((a) => new THREE.Vector2(...a)), 56).rotateZ(Math.PI / 2), topf = new THREE.CylinderGeometry(rf, rf, br * 1.2, 44).rotateZ(Math.PI / 2), rand = new THREE.TorusGeometry(rf, 0.005, 10, 56).rotateY(Math.PI / 2), nabe = new THREE.CylinderGeometry(0.017, 0.02, 0.016, 24).rotateZ(Math.PI / 2), sp = new THREE.BoxGeometry(0.013, rf * 0.94, 0.0095), loch = new THREE.CylinderGeometry(r0 + 0.019, r0 + 0.019, 0.16, 44, 1, true, -0.5, Math.PI + 1).rotateZ(Math.PI / 2);
    for (const s of [-1, 1]) { const achse = new THREE.Group(); achse.position.set(s * (A === RADV ? 0.315 : 0.322), r0, A.z); G.add(achse); const r = new THREE.Group(); achse.add(r); raeder.push({ r, r0 }); if (A === RADV) lenk.push(achse);
      N(reifen, gummi, 0, 0, 0, r); N(topf, dunkel, 0, 0, 0, r); N(rand, gold, s * (br - 0.002), 0, 0, r); N(nabe, weiss, s * (br - 0.004), 0, 0, r);
      for (let i = 0; i < 7; i++) for (const d of [-0.1, 0.1]) { const a = i / 7 * 2 * Math.PI + d, e = N(sp, gold, s * (br - 0.012), Math.cos(a) * rf * 0.5, Math.sin(a) * rf * 0.5, r); e.rotation.x = a - d * 1.7; }
      const l = N(loch, schacht, s * 0.265, r0, A.z); l.castShadow = false; l.scale.set(1, 1, 1); } }
  // Scheinwerfer: schräg nach hinten gezogen, darunter ein Lichtstreifen; hinten zwei Ringe je Seite
  for (const s of [-1, 1]) {
    const k = N(new THREE.SphereGeometry(1, 32, 20), dunkel, s * 0.254, 0.25, 0.64); k.scale.set(0.046, 0.019, 0.078); k.rotation.set(0.62, s * 0.34, 0);
    for (const [x, y, z, g] of [[0.26, 0.247, 0.668, 0.016], [0.247, 0.273, 0.63, 0.013]]) N(new THREE.SphereGeometry(g, 24, 16), licht, s * x, y, z);
    for (const x of [0.15, 0.235]) { N(new THREE.TorusGeometry(0.026, 0.0065, 10, 32), ruck, s * x, 0.262, -0.757); }
    // Spiegel
    { const a = V(s * 0.27, 0.335, 0.15), b = V(s * 0.345, 0.393, 0.125), e = N(new THREE.CylinderGeometry(0.006, 0.008, a.distanceTo(b), 12), karbon); e.position.copy(a).add(b).multiplyScalar(0.5); e.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); } const sp = N(new THREE.SphereGeometry(1, 20, 14), karbon, s * 0.345, 0.397, 0.125); sp.scale.set(0.034, 0.02, 0.024);
    // Flügelhalter
    const h = N(new THREE.BoxGeometry(0.012, 0.13, 0.05), karbon, s * 0.2, 0.43, -0.69); h.rotation.x = -0.25; const ep = N(new THREE.BoxGeometry(0.008, 0.042, 0.145), karbon, s * 0.352, 0.5, -0.72); ep.rotation.x = -0.06;
  }
  // Heckflügel, Frontlippe, Diffusor, Auspuff
  { const f = N(rumpf([{ z: -0.35, w: 0.07, b: -0.008, t: 0.009 }, { z: 0.35, w: 0.07, b: -0.008, t: 0.009 }], 2.2, 0.01), karbon, 0, 0.505, -0.72); f.rotation.set(0, Math.PI / 2, 0); f.rotation.order = 'YXZ';
    N(new THREE.BoxGeometry(0.69, 0.005, 0.01), gold, 0, 0.513, -0.79); const lippe = new THREE.Shape(); lippe.moveTo(-0.335, 0); lippe.quadraticCurveTo(-0.3, 0.13, -0.17, 0.155); lippe.lineTo(0.17, 0.155); lippe.quadraticCurveTo(0.3, 0.13, 0.335, 0); lippe.closePath(); N(new THREE.ExtrudeGeometry(lippe, { depth: 0.01, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2), karbon, 0, 0.066, 0.628); const lg = new THREE.CatmullRomCurve3(lippe.getPoints(20).slice(1, -2).map((q) => V(q.x, 0.061, 0.63 + q.y))); N(new THREE.TubeGeometry(lg, 60, 0.0035, 6), gold);
    for (const x of [-0.2, -0.1, 0.1, 0.2]) N(new THREE.BoxGeometry(0.008, 0.07, 0.14), karbon, x, 0.112, -0.7); for (const s of [-1, 1]) { N(new THREE.TorusGeometry(0.024, 0.005, 10, 28), gold, s * 0.03, 0.2, -0.768); N(new THREE.CylinderGeometry(0.023, 0.023, 0.05, 24, 1, true).rotateX(Math.PI / 2), schacht, s * 0.03, 0.2, -0.746); } }
  // Lenkrad
  const rad = new THREE.Group(); rad.position.copy(LENKRAD); rad.rotation.x = -0.75; G.add(rad); const dr = new THREE.Group(); rad.add(dr);
  N(new THREE.TorusGeometry(0.08, 0.0105, 12, 44), dunkel, 0, 0, 0, dr); N(new THREE.CylinderGeometry(0.02, 0.02, 0.014, 20).rotateX(Math.PI / 2), gold, 0, 0, 0, dr); for (const a of [0, 1.9, -1.9]) { const e = N(new THREE.BoxGeometry(0.013, 0.076, 0.008), dunkel, Math.sin(a) * 0.04, -Math.cos(a) * 0.04, 0, dr); e.rotation.z = a; } N(new THREE.CylinderGeometry(0.011, 0.011, 0.12, 12).rotateX(Math.PI / 2), dunkel, 0, 0, -0.06, rad);
  // Weißes Logo: beide Türen, Bug und Heck
  const dk = dkForm(0.05); for (const s of [-1, 1]) { const e = N(dk, weiss, s * 0.342, 0.172, 0.055); e.rotation.y = s * Math.PI / 2; e.scale.set(0.105, 0.105, 0.12); }
  { const e = N(dk, weiss, 0, 0.222, 0.655); e.rotation.x = -1.16; e.scale.set(0.062, 0.062, 0.16); const h = N(dk, weiss, 0, 0.262, -0.752); h.rotation.y = Math.PI; h.scale.set(0.062, 0.062, 0.12); }
  return { G, raeder, lenk, lenkrad: dr };
}

/* ---------- Coach DK sitzt ---------- */
const zuFigur = (p) => p.clone().sub(SITZ).divideScalar(KLEIN).add(V(0, 1, 0));   // Punkt am Auto → Punkt in den Maßen der Figur (Becken liegt dort bei y = 1)
function mitMassen(tun) { const a = [BAU.kopf, MASS.oberschenkel, MASS.unterschenkel]; BAU.kopf *= KOPF; MASS.oberschenkel *= BEIN; MASS.unterschenkel *= BEIN; try { return tun(); } finally { [BAU.kopf, MASS.oberschenkel, MASS.unterschenkel] = a; } }
const seiten = (f) => ({ l: f('l', 1), r: f('r', -1) });

export async function coachAuto(welt, { schwach = false } = {}) {
  const url = new URL('../koerper.bin', import.meta.url).href; await ladeKoerper(url, fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }));   // zweiter Versuch, falls der erste scheitert
  const szene = new THREE.Scene(), alles = new THREE.Group(), R = welt.malerei; szene.add(alles);
  const auto = baueAuto(); alles.add(auto.G);
  const f = new FigurModell(); f.u.uHose.value.set(0x15161a); f.u.uOberteil.value.set(0xffffff); f.u.uSocke.value.set(0xffffff); f.u.uSchuh.value.set(0xffffff); f.markiere([]); f.gruppe.scale.setScalar(KLEIN); f.gruppe.position.copy(SITZ).add(V(0, -KLEIN, 0)); auto.G.add(f.gruppe);
  // Das DK auf dem weißen Saunahut ist hier gold statt rot
  f.gruppe.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) if (m.onBeforeCompile && /uLogoAn/.test(m.onBeforeCompile.toString()) && !m.dkGold) { const vor = m.onBeforeCompile; m.dkGold = true; m.onBeforeCompile = (x, y) => { vor.call(m, x, y); x.fragmentShader = x.fragmentShader.replace('dkL.rgb * (', 'vec3(0.46, 0.27, 0.07) * ('); }; m.customProgramCacheKey = () => 'hut-gold'; } });
  f.gruppe.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  // Licht hängt an der Kamera: Sein Gesicht ist überall gut zu sehen
  const hemi = new THREE.HemisphereLight(0xe8eef4, 0x3a3236, 1.0), haupt = new THREE.DirectionalLight(0xfff3e6, 2.5), kante = new THREE.DirectionalLight(0xffffff, 2.2), kante2 = new THREE.DirectionalLight(0xffc98a, 1.3); szene.add(hemi, haupt, haupt.target, kante, kante.target, kante2, kante2.target);
  haupt.castShadow = true; haupt.shadow.mapSize.set(schwach ? 512 : 1024, schwach ? 512 : 1024); haupt.shadow.bias = -0.0008; haupt.shadow.normalBias = 0.012; haupt.shadow.radius = 4; Object.assign(haupt.shadow.camera, { left: -0.95, right: 0.95, top: 0.95, bottom: -0.95, near: 0.5, far: 8 }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  // Schatten am Boden
  const sc = document.createElement('canvas'); sc.width = sc.height = 128; { const x = sc.getContext('2d'), g = x.createRadialGradient(64, 64, 8, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(0.5, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const schatten = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.05).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })); schatten.position.y = 0.022; schatten.renderOrder = -1; alles.add(schatten);

  // Aus der Fahrersicht endet die Figur am Hals: Eine Schnittebene nimmt den Kopf weg, Arme, Hände und Beine bleiben
  const KOPFTEILE = f.hut ? [f.hut] : [], halsEbene = new THREE.Plane(V(0, -1, 0), 1000); R.localClippingEnabled = true; for (const m of f.meshes) for (const x of [].concat(m.material)) x.clippingPlanes = [halsEbene];
  let zeit = 0, tempo = 0, weg = 0, altR = null, innen = false, blinzel = 2, kopfD = 0, kopfN = 0, zeig = 0, winkt = 0, lehn = 0, schraeg = 0, mund = 0, redet = false, einschlag = 0, richt = 0; const alt = V(), jetzt = V(), auge = V(), _m = new THREE.Matrix4();
  const lenkL = zuFigur(LENKRAD.clone().add(V(0.077, 0.01, -0.004))), lenkR = zuFigur(LENKRAD.clone().add(V(-0.077, 0.01, -0.004)));
  function pose(kam) {
    // Kopf zur Kamera, unterwegs mehr nach vorn
    auto.G.updateMatrixWorld(); auge.copy(kam.position); auto.G.worldToLocal(auge).sub(V(0, 0.87, SITZ.z)); let g = Math.atan2(auge.x, auge.z) / RAD, n = Math.atan2(-auge.y, Math.hypot(auge.x, auge.z)) / RAD; const steht = 1 - klemme(tempo / 1.2, 0, 1), hin = Math.abs(g) > 130 ? 0.35 : 1; g = innen ? 0 : klemme(g, -78, 78) * (0.25 + 0.75 * steht) * hin; n = innen ? 0 : klemme(n, -28, 14) * (0.2 + 0.8 * steht);
    const u = sanft(klemme(winkt, 0, 1)), oben = 1 + MASS.rumpf - 0.03, SB = MASS.schulterBreite, atem = Math.sin(zeit * 2.1);
    const rumpfD = klemme(g * 0.3, -20, 20) * steht; kopfD += (klemme(g - rumpfD, -58, 58) - kopfD) * 0.16; kopfN += (n - kopfN) * 0.16;
    const seite = kopfD + rumpfD >= 0 ? 'l' : 'r', sg = seite === 'l' ? 1 : -1, hand = { l: lenkL.clone(), r: lenkR.clone() }, pol = seiten((_, s) => V(s * 0.9, -1, -0.25)), flaeche = seiten((_, s) => V(-s * 0.4, -0.5, 0.75)), knick = { l: 0, r: 0 }, dl = einschlag * 0.09; hand.l.y -= dl; hand.r.y += dl;
    if (u > 0) { const oben2 = V(sg * (SB + 0.2 + 0.07 * Math.sin(zeit * 9)), oben + 0.33, 0.14); hand[seite].lerp(oben2, u); hand[seite].z += 0.12 * Math.sin(Math.PI * u); pol[seite].lerp(V(sg, -0.7, -0.1), u); flaeche[seite].lerp(V(0, 0.05, 1), u); }
    if (zeit > blinzel + 0.16) blinzel = zeit + 1.8 + 3 * Math.random(); const bl = zeit > blinzel ? Math.sin(Math.PI * Math.min(1, (zeit - blinzel) / 0.16)) : 0; mund += ((redet ? 0.5 + 0.5 * Math.sin(zeit * 15) * Math.sin(zeit * 6.3) : 0) - mund) * 0.3;
    const p = { becken: V(0, 1, 0), rumpf: { basis: new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), (-7 + lehn) * RAD), drehung: rumpfD * 0.35 }, wirbel: { dreh: rumpfD * 0.65, seit: schraeg }, kopf: { neigung: kopfN + 6, dreh: kopfD }, hand, ellbogenPol: pol, handflaeche: flaeche, handKnick: knick,
      fuss: seiten((_, s) => V(s * 0.12, 0.83, 0.61)), fussRicht: seiten((_, s) => V(s * 0.15, 0.55, 1)), kniePol: seiten((_, s) => V(s * 0.25, 1, 0.1)), zehen: {}, flach: { l: null, r: null }, handAuf: u > 0.4 ? { [seite]: true } : undefined, spann: 0.1, atem: 0.5 + 0.5 * atem, mimik: { an: 0, bl, mund: mund * 1.2, bx: 0, by: 0, la: 0.95 } };
    mitMassen(() => f.stelle(gelenke(p)));
  }
  const lichtAn = (kam) => { const o = alles.position, r = V().setFromMatrixColumn(kam.matrixWorld, 0), v = innen ? V(-Math.sin(alles.rotation.y), 0, -Math.cos(alles.rotation.y)) : V().subVectors(kam.position, o).setY(0).normalize(); haupt.target.position.copy(o).setY(0.5); haupt.position.copy(o).addScaledVector(v, 2.2).addScaledVector(r, -1.5).add(V(0, 3.1, 0)); kante.target.position.copy(haupt.target.position); kante.position.copy(o).addScaledVector(v, -2.4).addScaledVector(r, 1.8).add(V(0, 2.4, 0)); kante2.target.position.copy(haupt.target.position); kante2.position.copy(o).addScaledVector(v, -1.8).addScaledVector(r, -2.4).add(V(0, 1.2, 0)); haupt.target.updateMatrixWorld(); kante.target.updateMatrixWorld(); kante2.target.updateMatrixWorld(); };
  // ort = { x, z, r Fahrtrichtung, raum }. Das Auto fährt in jedem Raum nur geradeaus; beim Sprung in den nächsten Raum rollen die Räder einfach weiter
  function fahre(ort, dt) {
    zeit += dt; jetzt.set(ort.x, 0, ort.z); const ds = altR === ort.raum ? (jetzt.x - alt.x) * Math.sin(ort.r) + (jetzt.z - alt.z) * Math.cos(ort.r) : tempoS * dt;
    const v = dt > 0 ? ds / dt : tempoS, w = 1 - Math.exp(-dt * 9), besch = v - tempoS; tempoS += besch * w; tempo = Math.abs(tempoS); alt.copy(jetzt); altR = ort.raum; const wild = klemme((tempo - 1.5) / 10, 0, 1);
    lehn += (klemme(-besch * 0.9, -7, 7) - lehn) * w; einschlag = wild * 0.16 * Math.sin(zeit * 11); weg += ds;
    alles.position.copy(jetzt); alles.rotation.y = ort.r + wild * 0.018 * Math.sin(zeit * 11 - 0.6); auto.G.rotation.z = wild * 0.012 * Math.sin(zeit * 13); auto.G.rotation.x = -lehn * 0.004; auto.G.position.y = tempo > 0.05 ? 0.005 * Math.sin(weg * 9) * Math.min(1, tempo / 3) : 0;
    for (const { r, r0 } of auto.raeder) r.rotation.x = weg / r0; for (const a of auto.lenk) a.rotation.y = einschlag * 0.7; auto.lenkrad.rotation.z = -einschlag * 1.6; alles.updateMatrixWorld();
  }
  // Blick vom Fahrersitz: gier = zur Seite, nick = hoch und runter
  const AUGE = V(0, 0.85, -0.235);
  function auge_(kam, gier, nick) { kam.position.copy(AUGE); auto.G.localToWorld(kam.position); kam.rotation.set(nick, alles.rotation.y + Math.PI + gier, auto.G.rotation.z, 'YXZ'); }
  function zeige(kam, dt, drin) {
    innen = drin; winkt += ((zeig > 0 && !innen ? 1 : 0) - winkt) * (1 - Math.exp(-dt * 8)); if (zeig > 0 && tempo < 0.6) zeig -= dt; if (tempo > 2) zeig = Math.min(zeig, 0);
    kopfAn(!innen); pose(kam); lichtAn(kam);
  }
  let tempoS = 0;
  const stoffe = new Set(); szene.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) if ('envMapIntensity' in m) stoffe.add(m); });
  const umA = (W) => { const t = W.umDrin.value, s = W.hell.value * 0.75; if (szene.environment !== t) szene.environment = t; for (const m of stoffe) m.envMapIntensity = s; };   // das Studio spiegelt sich im Lack
  // Nach dem Studio ins selbe Bild; die Farben laufen hier über die Standard-Kette von three.js
  function male(kam) {
    if (!alles.visible) return; umA(welt.W); const a = R.outputColorSpace, b = R.toneMapping, c = R.toneMappingExposure; R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.25; R.render(szene, kam); R.outputColorSpace = a; R.toneMapping = b; R.toneMappingExposure = c;
  }
  // Aus dem Auto heraus sind Kopf und Hut ausgeblendet
  const kopfAn = (an) => { for (const o of KOPFTEILE) o.visible = an; halsEbene.constant = an ? 1000 : 0.605; };
  const _k = V(), ECKEN = [[0.3, 0.72], [-0.3, 0.72], [0.37, -0.45], [-0.37, -0.45]];   // die tiefste Ecke zählt, das Auto ist lang
  // Wo er auf dem Bildschirm ist (Pixel): Mitte, Höhe, sichtbar
  function platz(kam, b, h) { const oben = _k.set(0, 1.08, SITZ.z).applyMatrix4(auto.G.matrixWorld).project(kam), ox = oben.x, oy = oben.y, oz = oben.z, u = _k.set(0, 0.02, 0).applyMatrix4(auto.G.matrixWorld).project(kam).clone(); let tief = u.y; for (const [x, z] of ECKEN) { _k.set(x, 0.03, z).applyMatrix4(auto.G.matrixWorld).project(kam); if (_k.z < 1) tief = Math.min(tief, _k.y); } return { x: (ox + u.x) / 4 * b + b / 2, oben: (1 - oy) / 2 * h, unten: (1 - tief) / 2 * h, da: oz < 1 && u.z < 1 && Math.abs(ox) < 1.1 }; }
  return { fahre, zeige, auge: auge_, male, platz, szene, alles, winke: (s = 2.2) => { zeig = s; }, rede: (an) => { redet = an; }, get tempo() { return tempo; }, ende() { szene.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const m of o.material ? [].concat(o.material) : []) m.dispose(); }); } };
}
