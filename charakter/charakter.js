// DK Coach — Charakter aus der Analyse (Devin, 2.11.: „nicht nur ein Bild draufgeklatscht … wie ein Charakter in einem Videospiel … den man selber bauen kann“).
// Es wird nichts aus dem Foto aufgeklebt. Aus den Gesichtspunkten entsteht die Form: Kopf, Kiefer, Nase, Augen und Brauen der Figur rücken dorthin, wo sie beim Menschen im Foto liegen.
// Die Farben bleiben gemalt: Die Hautkarte der Figur behält ihre Zeichnung, aus dem Foto kommt nur die grobe Farbverteilung (Hautton, Wangen, Lippen, Bartschatten; Raster rund 6 mm), dazu Augen-, Brauen- und Haarfarbe.
// Seit 26.12.2026 ohne die Beleuchtung im Foto (Schatten, Farbstich), auf beiden Seiten gleich und weich auslaufend; Bart, Lippen und Brauenstärke sind eigene Merkmale (merkmale in charakterKopf)
// Form und Farbe sind eigene Attribute und werden im Shader dazugerechnet: position bleibt, darum laufen Lidschlag und Mimik weiter
import * as THREE from 'three';
import { GESICHT_REF, FORM_PUNKTE } from './gesicht-ref.js';
import { ANZAHL, PARTNER, duennplatte, glaette, hautAusZiel, hautMessen, farbAnalyse, irisMessen, brauenMessen, haareMessen, bartFarbe, muetzenRand, verdeckt, haarHoehe } from './gesicht.js';

const UNI = { uCharakter: { value: 0 }, uIris: { value: new THREE.Color(0.1, 0.06, 0.03) }, uIrisAn: { value: 0 } };
const glatt = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const linear = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };

// Bart (26.12.2026): das Bartfeld wird im Shader aus der Ruhelage gerechnet (Oberlippe, Kinn, Kiefer bis zu den Koteletten), damit braucht es kein weiteres Attribut. uBart: Farbe und Stärke, bis 0,5 Stoppeln, darüber dichter und mit etwas Dicke
export const BART_GLSL = `
uniform vec4 uBart;
float dkBartFeld(vec3 p) {
  float x = abs(p.x), y = p.y;
  float oben = mix(1.6408 - 0.004 * smoothstep(0.010, 0.030, x), 1.6300 + (x - 0.030) * 1.12, smoothstep(0.029, 0.040, x)) + 0.03 * smoothstep(0.064, 0.072, x);
  float unten = 1.567 + max(0.0, 0.048 - p.z) * 1.15;
  float mund = length(vec2(x / 0.0305, (y - 1.6212) / 0.0092));
  return smoothstep(-0.001, mix(0.0022, mix(0.0150, 0.0085, smoothstep(0.4, 0.7, uBart.a)), smoothstep(0.024, 0.046, x)), oben - y) * smoothstep(0.0, 0.014, y - unten) * smoothstep(-0.012, 0.0, p.z) * smoothstep(0.9, 1.2, mund) * (1.0 - smoothstep(0.0717, 0.0732, x) * (1.0 - smoothstep(0.006, 0.012, p.z)));   // zuletzt: Ohrläppchen frei
}
`;
// eigene: Werte nur für diese Figur (Bart, Haaransatz). Die übrigen gelten wie bisher für alle
export function patche(mat, name, eigene) {
  const alt = mat.onBeforeCompile, vorher = mat.customProgramCacheKey.call(mat), haut = name === 'SuperHero_Male', braue = name === 'Eyebrows';
  mat.onBeforeCompile = (s, r) => {
    if (alt) alt.call(mat, s, r);
    Object.assign(s.uniforms, UNI, eigene || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 kopfForm;\nattribute vec3 kopfNormD;\nattribute vec4 kopfFarbe;\nvarying vec4 vKopfFarbe;' + '\nuniform float uCharakter;' + (haut ? BART_GLSL : ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(objectNormal + kopfNormD * uCharakter);\nvKopfFarbe = vec4(mix(vec3(1.0), kopfFarbe.rgb, uCharakter), kopfFarbe.a);')
      .replace('#include <skinning_vertex>', 'transformed += kopfForm * uCharakter;\n' + (haut ? 'if (uBart.a > 0.5) transformed += normal * dkBartFeld(position) * uCharakter * 0.0022 * smoothstep(0.5, 1.0, uBart.a);\n' : '') + '#include <skinning_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uIris;\nuniform float uIrisAn;\nvarying vec4 vKopfFarbe;' + (braue ? '\nuniform float uCharakter;' : '') + (haut ? '\nuniform float uCharakter;\nuniform vec3 uHaarTon;\nuniform float uHaarSchatten;' + BART_GLSL : ''))
      .replace('#include <roughnessmap_fragment>', `diffuseColor.rgb *= vKopfFarbe.rgb;
#ifdef DK_AUGE
{
  vec2 dkIp = vec2(abs(vRuhe.x) - 0.034, vRuhe.y - 1.699); float dkId = length(dkIp), dkIr = (1.0 - smoothstep(0.0062, 0.0074, dkId)) * uIrisAn;
  float dkH = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb = mix(diffuseColor.rgb, uIris * (0.55 + 2.6 * dkH), dkIr * 0.85);
  // Pupille, dunkler Rand und feine Streifen (26.12.2026): Bei hellen Augen verschwand die Pupille sonst in der Augenfarbe
  float dkIw = atan(dkIp.y, dkIp.x), dkIs = 0.5 + 0.5 * sin(dkIw * 31.0 + 2.0 * sin(dkIw * 7.0)) * sin(dkIw * 53.0);
  diffuseColor.rgb *= mix(1.0, (0.86 + 0.3 * dkIs) * (1.0 - 0.5 * smoothstep(0.0048, 0.0066, dkId)), dkIr);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004), (1.0 - smoothstep(0.0022, 0.0029, dkId)) * (1.0 - smoothstep(0.2, 0.45, dkH)) * uIrisAn);   // der gemalte Lichtpunkt bleibt
}
#endif
` + (braue ? `if (vKopfFarbe.a >= 0.0 && uCharakter > 0.01) {   // Brauen aus Härchen statt eines glatten Balkens (26.12.2026): Ober- und Unterkante fransen aus, innen und außen wird es lichter
  float dkBx = abs(vRuhe.x), dkBt = vKopfFarbe.a, dkBu = (dkBx - dkBt * mix(0.0035, 0.009, smoothstep(0.01, 0.05, dkBx))) / 0.00052, dkBl = exp2(clamp(ceil(log2(max(1e-4, fwidth(dkBu) * 1.3))), 0.0, 2.0)), dkBz = floor(dkBu / dkBl), dkBw = smoothstep(0.9, 1.8, fwidth(dkBu) / dkBl);   // weiter weg gröbere Härchen, ganz weit weg eine ruhige Fläche
  vec3 dkBh = fract(sin(vec3(dkBz * 12.9898, dkBz * 78.233 + 1.7, dkBz * 39.425 + 5.1)) * 43758.5453); dkBh = mix(dkBh, vec3(0.5), dkBw);
  float dkBe = smoothstep(0.0075, 0.019, dkBx) * (1.0 - 0.8 * smoothstep(0.048, 0.063, dkBx)), dkBv = pow(dkBl, -0.9), dkBo = 1.0 - (0.08 + 0.21 * (1.0 - dkBv) + 0.42 * dkBv * dkBh.x) * (1.45 - 0.75 * dkBe), dkBn = (0.05 + 0.17 * (1.0 - dkBv) + 0.34 * dkBv * dkBh.y) * (1.35 - 0.6 * dkBe);   // gröbere Härchen stehen weniger weit vor, sonst wirkt die Braue zackig
  if (mix(1.0, step(dkBn, dkBt) * step(dkBt, dkBo) * step(dkBh.z * 0.8, dkBe + 0.12) * step(dkBx, 0.0575 - 0.004 * dkBh.y), step(0.5, uCharakter)) < 0.5) discard;
  diffuseColor.rgb *= mix(1.0, 0.7 + 0.75 * dkBh.z, uCharakter);
}
` : '') + (haut ? `float dkBart = 0.0, dkRuhig = 0.0;
if (vRuhe.y > 1.55 && vRuhe.z > 0.03) {   // Die Figur ist mit Zornesfalte und hängenden Mundwinkeln gemalt. Mit eigenem Gesicht wird das ruhiger, sonst schaut jeder Kunde böse (26.12.2026)
  vec2 dkZa = vec2(abs(vRuhe.x), vRuhe.y), dkZ1 = (dkZa - vec2(0.007, 1.717)) / vec2(0.015, 0.018), dkZ2 = (dkZa - vec2(0.038, 1.612)) / vec2(0.013, 0.014), dkZ3 = (dkZa - vec2(0.0165, 1.7075)) / vec2(0.0075, 0.008);
  float dkF1 = exp(-dot(dkZ1, dkZ1)), dkF2 = exp(-dot(dkZ2, dkZ2)), dkF3 = exp(-dot(dkZ3, dkZ3));
  dkRuhig = clamp(0.9 * dkF1 + 0.85 * dkF2, 0.0, 0.92) * uCharakter;
  diffuseColor.rgb *= 1.0 + (0.1 * dkF1 + 0.14 * dkF2 + 0.42 * dkF3) * uCharakter;
}
if (vRuhe.y > 1.55) {
  // Härchen: schmale, hohe Zellen; aus der Ferne eine ruhige Fläche statt Flimmern
  vec3 dkHz = vRuhe * vec3(1250.0, 520.0, 1250.0); dkHz.y += sin(vRuhe.x * 900.0) * 0.8;
  float dkHr = fract(sin(dot(floor(dkHz), vec3(127.1, 311.7, 74.7))) * 43758.5453), dkHf = smoothstep(0.7, 2.0, fwidth(dkHz.x) + fwidth(dkHz.y) + fwidth(dkHz.z));
  float dkHg = fract(sin(dot(floor(vRuhe * vec3(420.0, 150.0, 420.0) + vec3(sin(vRuhe.y * 700.0) * 0.4, 0.0, 0.0)), vec3(269.5, 183.3, 246.1))) * 43758.5453);   // Büschel, gut 2 mm
  dkHr = mix(dkHr, 0.35 + 0.3 * dkHg, dkHf);
  if (uBart.a > 0.01) {
    float dkBf = dkBartFeld(vRuhe) * uCharakter, dkVoll = smoothstep(0.45, 1.0, uBart.a), dkRand = smoothstep(dkHr * 0.55, dkHr * 0.55 + 0.35, dkBf);
    dkBart = mix(dkBf * dkBf, dkRand, dkVoll) * (0.62 * smoothstep(0.0, 0.5, uBart.a) * mix(0.45, 1.35, dkHr * (1.0 - dkVoll) + 0.45 * dkVoll) + 0.34 * dkVoll);
    diffuseColor.rgb = mix(diffuseColor.rgb, uBart.rgb * mix(1.0, 0.62 + 0.76 * dkHr, 0.4 + 0.6 * dkVoll), clamp(dkBart, 0.0, 0.96));
  }
  // Haaransatz: Die Haut unter und dicht neben den Haaren ist mitgefärbt, sonst steht eine harte Kante auf nackter Haut
  float dkHs = vKopfFarbe.a * uHaarSchatten * uCharakter;
  if (dkHs > 0.01) diffuseColor.rgb = mix(diffuseColor.rgb, uHaarTon * 0.24, clamp(dkHs * mix(0.74, 1.18, dkHr), 0.0, 0.94));
}
` : '') + '#include <roughnessmap_fragment>');
    if (haut) s.fragmentShader = s.fragmentShader.replace('mapN.xy *= normalScale * (1.0 + 1.1 * vSpiel);', 'mapN.xy *= normalScale * (1.0 + 1.1 * vSpiel);\nmapN.xy *= 1.0 - dkRuhig;').replace('#include <metalnessmap_fragment>', 'roughnessFactor = mix(roughnessFactor, 0.95, clamp(dkBart, 0.0, 1.0));\n#include <metalnessmap_fragment>').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - clamp(dkBart, 0.0, 1.0);\n#endif');
  };
  mat.customProgramCacheKey = () => vorher + '|charakter-' + name;
  mat.needsUpdate = true;
}
const netzName = (figur, m) => { const i = figur.meshes.indexOf(m), k = figur.k.meshes[i]; return k ? k.name : ''; };
export function vorbereiten(figur) {
  if (figur.kopfNetze) return;
  figur.kopfNetze = {};
  const haar = figur.meshes.find((m) => netzName(figur, m) === 'Hair_Buzzed');
  figur.uKopf = { uBart: { value: new THREE.Vector4(0.05, 0.035, 0.025, 0) }, uHaarTon: { value: haar.material.color }, uHaarSchatten: { value: 0 } };   // uHaarTon ist die Haarfarbe selbst: Wer sie ändert, ändert den Ansatz mit
  for (const m of figur.meshes) {
    const n = netzName(figur, m);
    if (n !== 'SuperHero_Male' && n !== 'Eyebrows' && n !== 'Hair_Buzzed' && n !== 'Eyes') continue;
    const g = m.geometry, c = g.attributes.position.count;
    g.setAttribute('kopfForm', new THREE.BufferAttribute(new Float32Array(c * 3), 3));
    g.setAttribute('kopfNormD', new THREE.BufferAttribute(new Float32Array(c * 3), 3));
    g.setAttribute('kopfFarbe', new THREE.BufferAttribute(new Float32Array(c * 4).fill(1), 4));
    patche(m.material, n, n === 'SuperHero_Male' ? figur.uKopf : null);
    figur.kopfNetze[n] = m;
  }
  haarSchatten(figur); brauenRand(figur.kopfNetze.Eyebrows);
}
// Wie hoch ein Punkt in der Braue liegt (0 = Unterkante, 1 = Oberkante), für die Härchen am Rand. Wimpern: -1, dort bleibt alles
function brauenRand(m) {
  const P = m.geometry.attributes.position.array, A = m.geometry.attributes.kopfFarbe, F = A.array, w = wimpern(m), n = P.length / 3, S = 24, x0 = 0.0083, x1 = 0.0622, fach = (x) => Math.max(0, Math.min(S, (Math.abs(x) - x0) / (x1 - x0) * S)), lo = new Float32Array(S + 1).fill(9), hi = new Float32Array(S + 1).fill(-9);
  for (let i = 0; i < n; i++) if (!w[i]) { const k = Math.round(fach(P[i * 3])), y = P[i * 3 + 1]; lo[k] = Math.min(lo[k], y); hi[k] = Math.max(hi[k], y); }
  for (let k = 0; k <= S; k++) if (hi[k] < 0) { const j = k ? k - 1 : lo.findIndex((v) => v < 9); lo[k] = lo[j]; hi[k] = hi[j]; }
  for (let i = 0; i < n; i++) { if (w[i]) { F[i * 4 + 3] = -1; continue; } const t = fach(P[i * 3]), k = Math.min(S - 1, Math.floor(t)), q = t - k, a = lo[k] + (lo[k + 1] - lo[k]) * q, b = hi[k] + (hi[k + 1] - hi[k]) * q; F[i * 4 + 3] = Math.max(0, Math.min(1, (P[i * 3 + 1] - a) / Math.max(1e-4, b - a))); }
  A.needsUpdate = true;
}
// Wie nah ein Hautpunkt an der Haarkappe liegt (1 = darunter, nach 8 mm 0). Kappe fein abgetastet, einmal je Figur
function haarSchatten(figur) {
  const kg = figur.kopfNetze.Hair_Buzzed.geometry, Q = kg.attributes.position.array, I = kg.index.array, Z = 0.01, gitter = new Map(), sch = (x, y, z) => Math.floor(x / Z) * 73856093 ^ Math.floor(y / Z) * 19349663 ^ Math.floor(z / Z) * 83492791;
  for (let t = 0; t < I.length; t += 3) for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4 - a; b++) { const p = [0, 1, 2].map((c) => (Q[I[t] * 3 + c] * a + Q[I[t + 1] * 3 + c] * b + Q[I[t + 2] * 3 + c] * (4 - a - b)) / 4), s = sch(...p); if (!gitter.has(s)) gitter.set(s, []); gitter.get(s).push(p); }
  const g = figur.kopfNetze.SuperHero_Male.geometry, P = figur.k.form ? figur.k.form.ur : g.attributes.position.array, A = g.attributes.kopfFarbe, F = A.array;
  for (let i = 0; i < P.length / 3; i++) {
    F[i * 4 + 3] = 0; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (y < 1.6 || Math.abs(x) > 0.12) continue;
    let d = 1; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (let w = -1; w <= 1; w++) for (const p of gitter.get(sch(x + u * Z, y + v * Z, z + w * Z)) || []) { const e = (p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2; if (e < d) d = e; }
    F[i * 4 + 3] = 1 - glatt((Math.sqrt(d) - 0.0025) / 0.0065);
  }
  A.needsUpdate = true;
}
export function setzeStaerke(wert) { UNI.uCharakter.value = wert; if (irisGemessen) UNI.uIrisAn.value = wert; }
let irisGemessen = false;
export const staerke = () => UNI.uCharakter.value;
export function loesche(figur) {
  setzeStaerke(0); UNI.uIrisAn.value = 0; irisGemessen = false; UNI.uIris.value.setRGB(0.1, 0.06, 0.03);   // auch die Augenfarbe geht auf den Anfang, sonst bleibt die vom alten Foto im Farbfeld stehen
  for (const m of Object.values(figur.kopfNetze || {})) {
    const a = m.geometry.attributes;
    a.kopfForm.array.fill(0); a.kopfNormD.array.fill(0); farbeLeer(a.kopfFarbe.array);
    a.kopfForm.needsUpdate = a.kopfNormD.needsUpdate = a.kopfFarbe.needsUpdate = true;
  }
  if (figur.uKopf) { figur.uKopf.uBart.value.w = 0; if (figur.bartAnzeige) figur.bartAnzeige(); }
  figur.charakterKopf = null; figur.hutHoch = 0;
}
const farbeLeer = (F) => { for (let i = 0; i < F.length; i += 4) F[i] = F[i + 1] = F[i + 2] = 1; };   // der vierte Wert (Haaransatz) bleibt

/* ---------- Form ---------- */
// Die Einstellregler (Werte -1…1), gerechnet auf den Punkten in der Ruhelage: jeder wirkt in seinem weichen Bereich, die Dünnplatte nimmt das Netz mit
function mitReglern(M, regler) {
  const R = regler || {}, v = (n) => R[n] || 0, b = v('breite'), ki = v('kiefer'), c = v('kinn'), wa = v('wangen'), st = v('stirn'), ab = v('augenAbstand'), ag = v('augenGroesse'), br = v('brauen'), n = v('nase'), nb = v('naseBreite'), mw = v('mundBreite'), li = v('lippen'), Q = Float32Array.from(M);
  for (let i = 0; i < ANZAHL; i++) {
    const x = M[i * 3], y = M[i * 3 + 1], z = M[i * 3 + 2], ax = Math.abs(x), sg = x >= 0 ? 1 : -1;
    const unten = glatt((1.705 - y) / 0.05);
    let nx = x * (1 + 0.12 * b * unten), ny = y, nz = z;
    nx += x * 0.2 * ki * glatt((1.645 - y) / 0.04) * glatt((ax - 0.015) / 0.03);
    if (y < 1.625) ny -= 0.016 * c * (1.625 - y) / 0.04;
    const gw = Math.exp(-(((ax - 0.052) / 0.024) ** 2) - (((y - 1.655) / 0.024) ** 2)) * glatt((z - 0.02) / 0.03);
    nz += 0.007 * wa * gw; nx += sg * 0.005 * wa * gw;
    if (y > 1.725) ny += (y - 1.725) * 0.4 * st;
    const ga = Math.exp(-(((ax - 0.034) / 0.02) ** 2) - (((y - 1.699) / 0.014) ** 2));
    nx += sg * (0.005 * ab * ga + (ax - 0.034) * 0.22 * ag * ga); ny += (y - 1.699) * 0.22 * ag * ga;
    ny += 0.005 * br * Math.exp(-(((ax - 0.036) / 0.026) ** 2) - (((y - 1.726) / 0.01) ** 2));
    const g = Math.exp(-((x / 0.022) ** 2) - (((y - 1.652) / 0.03) ** 2)) * glatt((z - 0.06) / 0.03);
    nz += 0.012 * n * g; nx += x * 0.3 * n * g + x * 0.3 * nb * Math.exp(-((x / 0.024) ** 2) - (((y - 1.647) / 0.012) ** 2));
    const gm = Math.exp(-((x / 0.034) ** 2) - (((y - 1.6235) / 0.012) ** 2)), gl = Math.exp(-((x / 0.028) ** 2) - (((y - 1.6235) / 0.011) ** 2));
    nx += x * 0.24 * mw * gm; ny += (y - 1.6235) * 0.45 * li * gl; nz += 0.004 * li * gl;
    Q[i * 3] = nx; Q[i * 3 + 1] = ny; Q[i * 3 + 2] = nz;
  }
  return Q;
}
function formRechnen(figur, Z, dicke = 1) {
  const k = figur.k, kopf = k.index.Head, netze = figur.kopfNetze, haut = netze.SuperHero_Male, roh = (m) => (k.form && m === haut ? k.form.ur : m.geometry.attributes.position.array);
  const P0 = roh(haut), n = P0.length / 3;
  // Stützpunkte: Gesicht plus Haltestellen an Hinterkopf, Scheitel und Hals. Sie ändern sich nie, nur die Ziele
  if (!figur.formStuetzen) {
    const gi = haut.geometry.attributes.skinIndex.array, gw = haut.geometry.attributes.skinWeight.array, ws = new Float32Array(n), halt = [], gitter = new Set();
    for (let i = 0; i < n; i++) {
      let w = 0; for (let j = 0; j < 4; j++) if (gi[i * 4 + j] === kopf) w += gw[i * 4 + j] / 255;
      ws[i] = w; if (w <= 0) continue;
      const x = P0[i * 3], y = P0[i * 3 + 1], z = P0[i * 3 + 2];
      if (z >= 0.012 && y >= 1.565 && y <= 1.77) continue;
      const s = Math.round(x / 0.03) + ',' + Math.round(y / 0.03) + ',' + Math.round(z / 0.03);
      if (!gitter.has(s)) { gitter.add(s); halt.push(x, y, z); }
    }
    const pk = FORM_PUNKTE, N = pk.length + halt.length / 3, C = new Float64Array(N * 3);
    pk.forEach((i, q) => { for (let d = 0; d < 3; d++) C[q * 3 + d] = GESICHT_REF[i * 3 + d]; });
    for (let i = 0; i < halt.length; i++) C[pk.length * 3 + i] = halt[i];
    figur.formStuetzen = { ws, N, C, merk: {} };
  }
  const { ws, N, C, merk } = figur.formStuetzen, pk = FORM_PUNKTE, W = Float64Array.from(C);
  pk.forEach((i, q) => { for (let d = 0; d < 3; d++) W[q * 3 + d] = Z[i * 3 + d]; });
  // Ohren und Seiten des Kopfs gehen mit dem Gesichtsrand mit, nach hinten läuft es aus (26.12.2026). Vorher standen sie fest: Breite Gesichter quetschten das Ohr, schmale zogen es spitz
  const seite = [0, 1].map((s) => { const l = s ? [454, 323, 361, 356] : [234, 93, 132, 127], d = [0, 0, 0]; for (const i of l) for (let c = 0; c < 3; c++) d[c] += (Z[i * 3 + c] - GESICHT_REF[i * 3 + c]) / l.length; return d; });
  for (let q = pk.length; q < N; q++) { const x = C[q * 3], y = C[q * 3 + 1], z = C[q * 3 + 2], w = glatt((z + 0.075) / 0.07) * glatt((y - 1.575) / 0.05) * (1 - glatt((y - 1.72) / 0.06)) * glatt((Math.abs(x) - 0.015) / 0.04); if (w > 0) for (let c = 0; c < 3; c++) W[q * 3 + c] += seite[x > 0 ? 1 : 0][c] * w; }
  const f = duennplatte(C, W, N, 0.004, merk), aus = [0, 0, 0];
  // Haut (mit Gewicht am Kopf), Brauen und Haare folgen, die Augäpfel gehen als Ganzes mit
  const setze = (m, gew) => {
    const P = roh(m), A = m.geometry.attributes.kopfForm, F = A.array, c = P.length / 3;
    for (let i = 0; i < c; i++) {
      const w = gew ? gew[i] : 1;
      if (w <= 0) { F[i * 3] = F[i * 3 + 1] = F[i * 3 + 2] = 0; continue; }
      f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], aus);
      F[i * 3] = (aus[0] - P[i * 3]) * w; F[i * 3 + 1] = (aus[1] - P[i * 3 + 1]) * w; F[i * 3 + 2] = (aus[2] - P[i * 3 + 2]) * w;
    }
    A.needsUpdate = true;
  };
  setze(haut, ws); setze(netze.Eyebrows); setze(netze.Hair_Buzzed);
  if (dicke !== 1) brauenDick(netze.Eyebrows, dicke);
  const aug = netze.Eyes, Pa = aug.geometry.attributes.position.array, Fa = aug.geometry.attributes.kopfForm.array;
  const breite = (a, b, X) => Math.hypot(X[a * 3] - X[b * 3], X[a * 3 + 1] - X[b * 3 + 1], X[a * 3 + 2] - X[b * 3 + 2]);
  for (const [sg, a, b] of [[-1, 33, 133], [1, 362, 263]]) {
    const cx = sg * 0.034, cy = 1.699, cz = 0.066, s = Math.max(0.85, Math.min(1.2, breite(a, b, Z) / breite(a, b, GESICHT_REF)));
    f(cx, cy, cz, aus);
    for (let i = 0; i < Pa.length / 3; i++) if (Pa[i * 3] * sg > 0) {
      Fa[i * 3] = aus[0] + (Pa[i * 3] - cx) * s - Pa[i * 3]; Fa[i * 3 + 1] = aus[1] + (Pa[i * 3 + 1] - cy) * s - Pa[i * 3 + 1]; Fa[i * 3 + 2] = aus[2] + (Pa[i * 3 + 2] - cz) * s - Pa[i * 3 + 2];
    }
  }
  aug.geometry.attributes.kopfForm.needsUpdate = true;
  // Normalen der Haut neu: verschweißte Punkte, nur wo sich etwas bewegt
  const g = haut.geometry, I = g.index.array, Fo = g.attributes.kopfForm.array, No = g.attributes.normal.array, q = g.attributes.normal.normalized ? 1 / 127 : 1, D = g.attributes.kopfNormD.array;
  if (!haut.userData.ortId) { const ort = new Map(), id = new Int32Array(n); let z = 0; for (let i = 0; i < n; i++) { const s = Math.round(P0[i * 3] * 1e5) + ',' + Math.round(P0[i * 3 + 1] * 1e5) + ',' + Math.round(P0[i * 3 + 2] * 1e5); let v = ort.get(s); if (v === undefined) ort.set(s, (v = z++)); id[i] = v; } haut.userData.ortId = id; haut.userData.ortN = z; }
  const id = haut.userData.ortId, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Vector3(), r = new THREE.Vector3();
  // Richtung je verschweißtem Punkt, winkelgewichtet (26.12.2026): lange schmale Dreiecke ziehen sie sonst schief, das gab Knicke im Licht
  const richtungen = (mit) => {
    const NN = new Float64Array(haut.userData.ortN * 3), e2 = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), hole = (o, i) => o.set(P0[i * 3] + mit * Fo[i * 3], P0[i * 3 + 1] + mit * Fo[i * 3 + 1], P0[i * 3 + 2] + mit * Fo[i * 3 + 2]);
    for (let t = 0; t < I.length; t += 3) {
      const i0 = I[t], i1 = I[t + 1], i2 = I[t + 2];
      if (ws[i0] <= 0 && ws[i1] <= 0 && ws[i2] <= 0) continue;
      hole(a, i0); hole(b, i1); hole(c, i2); e.copy(b).sub(a).cross(e2.copy(c).sub(a)).normalize();
      for (const [m, p, q2, i] of [[a, b, c, i0], [b, c, a, i1], [c, a, b, i2]]) { const w = u.copy(p).sub(m).angleTo(v.copy(q2).sub(m)) || 0, o = id[i] * 3; NN[o] += e.x * w; NN[o + 1] += e.y * w; NN[o + 2] += e.z * w; }
    }
    for (let o = 0; o < NN.length; o += 3) { const l = Math.hypot(NN[o], NN[o + 1], NN[o + 2]) || 1; NN[o] /= l; NN[o + 1] /= l; NN[o + 2] /= l; }
    return NN;
  };
  // Nur der Unterschied zur unverformten Figur kommt zu ihren eigenen Normalen dazu: Wo sich nichts bewegt, bleibt sie, wie sie gemacht wurde
  const N0 = haut.userData.richtung0 || (haut.userData.richtung0 = richtungen(0)), NN = richtungen(1), k0 = new THREE.Vector3(), k1 = new THREE.Vector3(), dr = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    if (ws[i] <= 0) { D[i * 3] = D[i * 3 + 1] = D[i * 3 + 2] = 0; continue; }
    const v = id[i] * 3; dr.setFromUnitVectors(k0.fromArray(N0, v), k1.fromArray(NN, v)); r.set(No[i * 3] * q, No[i * 3 + 1] * q, No[i * 3 + 2] * q); e.copy(r).applyQuaternion(dr).sub(r);
    const w = Math.min(1, ws[i] * 1.5); D[i * 3] = e.x * w; D[i * 3 + 1] = e.y * w; D[i * 3 + 2] = e.z * w;
  }
  g.attributes.kopfNormD.needsUpdate = true;
}

// Brauen dünner oder kräftiger: jede Stelle rückt zur Mittellinie der Braue hin oder von ihr weg, dünne liegen auch flacher auf
// Im Netz der Brauen stecken auch die Wimpern (eigene Stücke darunter). Sie bleiben, wo sie sind; vorher rutschten beim Schmalermachen die Brauen aufs Auge und die Wimpern aufs Lid (26.12.2026)
function wimpern(m) {
  if (m.userData.wimpern) return m.userData.wimpern;
  const P = m.geometry.attributes.position.array, I = m.geometry.index.array, n = P.length / 3, ort = new Map(), id = new Int32Array(n), v = [];
  for (let i = 0; i < n; i++) { const s = Math.round(P[i * 3] * 2e4) + ',' + Math.round(P[i * 3 + 1] * 2e4) + ',' + Math.round(P[i * 3 + 2] * 2e4); let k = ort.get(s); if (k === undefined) { ort.set(s, (k = v.length)); v.push(k); } id[i] = k; }
  const f = (a) => { while (v[a] !== a) a = v[a] = v[v[a]]; return a; };
  for (let t = 0; t < I.length; t += 3) { v[f(id[I[t]])] = f(id[I[t + 1]]); v[f(id[I[t + 1]])] = f(id[I[t + 2]]); }
  const hoch = new Map(); for (let i = 0; i < n; i++) { const k = f(id[i]); hoch.set(k, Math.max(hoch.get(k) || 0, P[i * 3 + 1])); }
  return (m.userData.wimpern = Uint8Array.from(id, (k) => (hoch.get(f(k)) < 1.7085 ? 1 : 0)));
}
function brauenDick(m, f) {
  const P = m.geometry.attributes.position.array, A = m.geometry.attributes.kopfForm, F = A.array, n = P.length / 3, S = 12, x0 = 0.007, x1 = 0.063, lo = new Float32Array(S + 1).fill(9), hi = new Float32Array(S + 1).fill(-9), fach = (x) => Math.max(0, Math.min(S, (Math.abs(x) - x0) / (x1 - x0) * S));
  const wimper = wimpern(m);
  for (let i = 0; i < n; i++) { if (wimper[i]) continue; const k = Math.round(fach(P[i * 3])), y = P[i * 3 + 1]; lo[k] = Math.min(lo[k], y); hi[k] = Math.max(hi[k], y); }
  let mi = Array.from(lo, (v, k) => (v + hi[k]) / 2); for (let r = 0; r < 3; r++) mi = mi.map((v, k) => (mi[Math.max(0, k - 1)] + 2 * v + mi[Math.min(S, k + 1)]) / 4);
  for (let i = 0; i < n; i++) { if (wimper[i]) continue; const t = fach(P[i * 3]), k = Math.min(S - 1, Math.floor(t)), y = mi[k] + (mi[k + 1] - mi[k]) * (t - k); F[i * 3 + 1] += (P[i * 3 + 1] - y) * (f - 1); if (f < 1) F[i * 3 + 2] -= 0.0016 * (1 - f); }
  A.needsUpdate = true;
}

/* ---------- Farbe ---------- */
// Grobe Farbverteilung aus dem Foto gegen die eigene Karte der Figur: Zeichnung der Karte bleibt, Ton kommt aus dem Foto. Um die Augen bleibt es wie gemalt (sonst wandern dunkle Schatten aufs Lid)
function hautKarte(figur) {
  if (figur.hautKarte) return figur.hautKarte;
  const im = figur.k.tex.haut.image, S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, S, S);
  return (figur.hautKarte = { S, d: x.getImageData(0, 0, S, S).data });
}
const zeigeLinear = (K, S, u, v, aus) => {
  const fx = Math.max(0, Math.min(S - 1.001, u * S - 0.5)), fy = Math.max(0, Math.min(S - 1.001, v * S - 0.5)), x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
  for (let c = 0; c < 3; c++) { const a = K[(y0 * S + x0) * 4 + c], b = K[(y0 * S + x0 + 1) * 4 + c], d = K[((y0 + 1) * S + x0) * 4 + c], e = K[((y0 + 1) * S + x0 + 1) * 4 + c]; aus[c] = linear((a * (1 - tx) + b * tx) * (1 - ty) + (d * (1 - tx) + e * tx) * ty); }
};
// Je Kopfpunkt die nächsten Netzpunkte mit weichem Gewicht (einmal je Figur). Zum Hals, zu den Ohren und zur Seite hin läuft das Gewicht auf null aus, darum gibt es keinen Rand
function farbNetz(figur) {
  if (figur.farbNetz) return figur.farbNetz;
  const { P, N, q } = kopfLage(figur), U = figur.kopfNetze.SuperHero_Male.geometry.attributes.uv.array, ix = kopfIndizes(figur), Z = 6, R = GESICHT_REF, liste = [], nah = Array.from({ length: ANZAHL }, () => []), karte = hautKarte(figur), b = [0, 0, 0];
  for (const i of ix) {
    const w = glatt((N[i * 3 + 2] * q - 0.25) / 0.3), x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (w <= 0 || y < 1.55 || y > 1.79) continue;
    const beste = []; for (let k = 0; k < ANZAHL; k++) { const d = (R[k * 3] - x) ** 2 + (R[k * 3 + 1] - y) ** 2 + (R[k * 3 + 2] - z) ** 2; if (d < 0.0009) beste.push([d, k]); }
    if (!beste.length) continue; beste.sort((p, r) => p[0] - r[0]); beste.length = Math.min(Z, beste.length);
    const d0 = Math.sqrt(beste[0][0]), g = beste.map(([d]) => Math.exp(-d / 0.00005 + beste[0][0] / 0.00005)), s = g.reduce((p, r) => p + r, 0), aus = w * (1 - glatt((d0 - 0.007) / 0.02));
    liste.push([i, aus, beste.map((p) => p[1]), g.map((v) => v / s)]); nah[beste[0][1]].push(i);
  }
  // gemalte Farbe der Haut an den Netzpunkten
  const K = new Float32Array(ANZAHL * 3);
  for (let k = 0; k < ANZAHL; k++) {
    let l = nah[k]; if (!l.length) { let d = 1, e = -1; for (const i of ix) { const f = (R[k * 3] - P[i * 3]) ** 2 + (R[k * 3 + 1] - P[i * 3 + 1]) ** 2 + (R[k * 3 + 2] - P[i * 3 + 2]) ** 2; if (f < d) { d = f; e = i; } } l = [e]; }
    for (const i of l) { zeigeLinear(karte.d, karte.S, U[i * 2], U[i * 2 + 1], b); for (let c = 0; c < 3; c++) K[k * 3 + c] += b[c] / l.length; }
  }
  // Lippen: Fläche innerhalb des Lippenrands, innen voll, zum Rand weich
  const V = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185].map((k) => [R[k * 3], R[k * 3 + 1]]), lippen = [];
  for (const i of ix) {
    const x = P[i * 3], y = P[i * 3 + 1]; if (P[i * 3 + 2] < 0.05 || Math.abs(x) > 0.034 || y < 1.605 || y > 1.636) continue;
    let d = 1, drin = false; for (let a = 0, e = V.length - 1; a < V.length; e = a++) { const [ax, ay] = V[a], [ex, ey] = V[e], t = Math.max(0, Math.min(1, ((x - ax) * (ex - ax) + (y - ay) * (ey - ay)) / ((ex - ax) ** 2 + (ey - ay) ** 2))); d = Math.min(d, Math.hypot(x - ax - t * (ex - ax), y - ay - t * (ey - ay))); if ((ay > y) !== (ey > y) && x < (ex - ax) * (y - ay) / (ey - ay) + ax) drin = !drin; }
    const w = glatt((drin ? d : -d) / 0.0022 + 0.35); if (w > 0) lippen.push([i, w]);
  }
  const lk = [0, 13, 14, 17, 37, 267, 84, 314, 82, 312, 87, 317].reduce((s, k) => s.map((v, c) => v + Math.log(K[k * 3 + c]) / 12), [0, 0, 0]);
  return (figur.farbNetz = { liste, K, lippen, lk });
}
const weich = (v, g) => g * Math.tanh(v / g), med = (l) => { l = l.slice().sort((a, b) => a - b); return l[Math.floor(l.length / 2)] || 0; };
const WANGEN = [50, 280, 101, 330, 118, 347, 117, 346, 36, 266, 205, 425];
// Grobe Farbverteilung aus dem Foto: Wangen, Nase, Stirn, Bartschatten. Beide Seiten gemittelt (Schatten stehen fast immer nur auf einer), geglättet, begrenzt
function farbeRechnen(figur, an, bart) {
  const { liste, K } = farbNetz(figur), { E, W } = an, n = ANZAHL, F = new Float32Array(n * 4), S = new Float32Array(n * 4), FA = figur.kopfNetze.SuperHero_Male.geometry.attributes.kopfFarbe.array;
  for (let i = 0; i < n; i++) {
    const y = GESICHT_REF[i * 3 + 1], ax = Math.abs(GESICHT_REF[i * 3]), feld = bart.a > 0.05 ? glatt((1.65 + Math.max(0, ax - 0.03) * 0.9 - y) / 0.012) : 0, w = W[i] * (1 - feld);
    const l = 0.3 * E[i * 3] + 0.6 * E[i * 3 + 1] + 0.1 * E[i * 3 + 2]; const u = glatt((1.645 - y) / 0.03); F[i * 4] = (l + 0.39 * u) * (1 - 0.5 * u) * w; F[i * 4 + 1] = (E[i * 3] - l - 0.09 * u) * w; F[i * 4 + 2] = (E[i * 3 + 2] - l + 0.09 * u) * w; F[i * 4 + 3] = w;   // u: Unter dem Mund kommt fast immer weniger Licht an. Das galt als dunklere Haut, an Testköpfen mit gleichmäßiger Haut immer um denselben Betrag; er wird jetzt abgezogen (26.12.2026)
  }
  for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) S[i * 4 + c] = F[i * 4 + c] + F[PARTNER[i] * 4 + c];
  glaette(S, 4, 5, 0.6);
  const Q = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const g = S[i * 4 + 3], s = 1 / (g + 0.25), l = weich(S[i * 4] * s, 0.16), r = weich(S[i * 4 + 1] * s, 0.09), b = weich(S[i * 4 + 2] * s, 0.12), gr = -(0.3 * r + 0.1 * b) / 0.6; Q[i * 3] = l + r; Q[i * 3 + 1] = l + gr; Q[i * 3 + 2] = l + b; }
  // Die Wangen tragen den Hautton: Verteilung so verschieben, dass sie dort null ist
  for (let c = 0; c < 3; c++) { const m = med(WANGEN.map((i) => Q[i * 3 + c])); for (let i = 0; i < n; i++) Q[i * 3 + c] -= m; }
  farbeLeer(FA);
  for (const [i, w, pk, gw] of liste) for (let c = 0; c < 3; c++) { let v = 0; pk.forEach((k, j) => { v += gw[j] * Q[k * 3 + c]; }); FA[i * 4 + c] = Math.exp(v * w); }
}
// Lippenton: eigener Faktor je Kanal, liegt nur auf den Lippen (im groben Raster des Kundenlinks ginge er verloren)
function lippenAuf(figur, f, weg) {
  if (!f) return; const FA = figur.kopfNetze.SuperHero_Male.geometry.attributes.kopfFarbe.array;
  for (const [i, w] of farbNetz(figur).lippen) for (let c = 0; c < 3; c++) { const m = 1 + (f[c] - 1) * w; FA[i * 4 + c] *= weg ? 1 / m : m; }
}
// Bart: an Oberlippe und Kinn (oder Kiefer) dunkler oder viel körniger als die Wangen. Lieber keinen Bart als einen falschen: ein Schatten unter der Nase oder unter dem Kinn allein reicht nicht.
// Zurück: a 0 = keiner, bis 0,5 Stoppeln, darüber dichter Bart
function bartAus(b) {
  const an = (f, k0) => Math.min(1, Math.max(0, -f.y - 0.16) * 0.75) + Math.min(0.42, Math.max(0, f.k - k0) * 0.045), l = an(b.lippe, 3.2), k = an(b.kinn, 3.4), j = Math.min(1, Math.max(0, -b.kiefer.y - 0.2) * 0.75);
  const p = Math.min(l, Math.max(k, 0.8 * j)), voll = 0.5 * l + 0.35 * k + 0.15 * j;
  return { a: p < 0.12 ? 0 : Math.round(Math.max(0.2, Math.min(1, p < 0.25 ? Math.min(voll, 0.45) : voll)) * 100) / 100, roh: [l, k, j] };
}

// Haare und Brauen: Licht im Studio färbt sie gern rot; Kanäle wie bei echtem Haar begrenzen
function natuerlich(c) { const g = Math.max(0.002, c[1]), rg = Math.max(1, Math.min(2.2, c[0] / g)), bg = Math.max(0.3, Math.min(1, c[2] / g)), h = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], n = h / (0.2126 * rg + 0.7152 + 0.0722 * bg); return [rg * n, n, bg * n]; }
// Augen haben eigene Grenzen (26.12.2026): Blau und Grün gibt es, die Haar-Grenzen machten daraus Grau
function augenTon(c) { const g = Math.max(0.004, c[1]), rg = Math.max(0.42, Math.min(2.4, c[0] / g)), bg = Math.max(0.22, Math.min(2, c[2] / g)), h = Math.max(0.028, Math.min(0.3, 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2])), n = h / (0.2126 * rg + 0.7152 + 0.0722 * bg); return [rg * n, n, bg * n]; }
const haarWert = (c) => c.map((v) => v / 0.3), brauenWert = (c) => c.map((v) => v / 0.2);

/* ---------- Merkmale ---------- */
// Was zusätzlich zu Form und Farbverteilung gilt: bart { a: 0–1, c: Hex }, brauen (Dicke, 1 = wie die Figur), lippen (Faktor je Kanal). Alte Charaktere haben keine, dann bleibt alles wie früher
const ZAHL01 = (v, lo, hi, sonst) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : sonst);
function merkmaleSauber(m) {
  m = m && typeof m === 'object' ? m : {}; const b = m.bart || {};
  return { bart: { a: ZAHL01(b.a, 0, 1, 0), c: /^#[0-9a-f]{6}$/i.test(b.c) ? b.c : '#2a1d14' }, brauen: ZAHL01(m.brauen, 0.4, 1.4, 1), lippen: Array.isArray(m.lippen) && m.lippen.length === 3 ? m.lippen.map((v) => ZAHL01(v, 0.5, 1.6, 1)) : null };
}
function bartAuf(figur, b) { const c = new THREE.Color(b.c); figur.uKopf.uBart.value.set(c.r, c.g, c.b, b.a); if (figur.bartAnzeige) figur.bartAnzeige(); }
export const merkmale = (figur) => merkmaleSauber(figur.charakterKopf && figur.charakterKopf.merkmale);
// Editor: Bart oder Brauenstärke von Hand ändern, geht auch ohne Foto
export function setzeMerkmale(figur, neu) {
  vorbereiten(figur); const z = figur.charakterKopf || ohneFoto(figur), alt = merkmaleSauber(z.merkmale), m = (z.merkmale = merkmaleSauber({ ...alt, ...neu, bart: { ...alt.bart, ...(neu.bart || {}) } }));
  bartAuf(figur, m.bart); if (m.brauen !== alt.brauen) formRechnen(figur, mitReglern(z.passung.M, z.regler), m.brauen);
}

// Bartfarbe: dichter Bart direkt vom Kinn, Stoppeln wie die Brauen (dazwischen ist zu viel Haut im Bild). Nie heller als ein mittleres Blond
function bartTon(fund, a, haar, braue, mal) {
  if (!a) return null; let c = a > 0.6 ? bartFarbe(fund) : null; c = c ? mal(c) : braue || haar || [0.04, 0.026, 0.018];
  const n = natuerlich(c), h = 0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2], f = Math.min(1, 0.22 / h); return '#' + new THREE.Color().setRGB(...n.map((v) => Math.max(0.006, v * f))).getHexString();
}

// Haarlänge in Millimetern aus der Höhe über der Stirn. Geeicht an der Figur mit bekannten Längen, die Neigung des Kopfs ist herausgerechnet. Kurz geschoren ist auf ein paar Millimeter nicht zu unterscheiden, dann null (bleibt, wie es eingestellt ist). Mehr als 2,2 cm setzt der Scanner nie: Die Figur hat überall gleich lange Haare, echte Seiten sind fast immer kürzer, und längere decken die Ohren zu
export function haarMm(t, passung) {
  if (t == null) return null; const M = passung.M, h = M[28] + t * (M[31] - M[28]) - 1.7133 - 0.0013 * passung.nick * 180 / Math.PI;
  return h < 0.09 || h > 0.19 ? null : h < 0.107 ? null : h < 0.112 ? 13 : h < 0.116 ? 18 : 22;
}

/* ---------- Alles zusammen ---------- */
// Dicke der Brauen an der Grundfigur, mit demselben Verfahren gemessen (Anteil der Gesichtsbreite)
const BRAUE_GRUND = 0.044;   // 26.12.2026 neu geeicht an fünf bekannten Dicken, mit den Härchen gemessen
// fund, passung aus gesicht.js; o: { hut, arm, regler, pruefung (Ergebnis von taugt) }. Merkt sich den Zustand für die Regler
export function bauen(figur, fund, passung, o = {}) {
  vorbereiten(figur);
  // Unscharfes Foto oder uneinige Blicke: Die Punkte sind dann ungenau, also näher an der Grundfigur bleiben statt Fehler zu formen
  const wackel = Math.max(((o.pruefung && o.pruefung.kante || 0) - 0.012) / 0.016, ((fund.streu || 0) - 0.007) / 0.02), ruhig = 1 - 0.6 * glatt(wackel);
  if (ruhig < 0.995) passung = { ...passung, M: Float32Array.from(passung.M, (v, i) => GESICHT_REF[i] + (v - GESICHT_REF[i]) * ruhig) };
  const pr = o.pruefung || {}, haut = hautMessen(fund, o.arm) || { F: [0.4, 0.25, 0.17], ziel: [0.5, 0.31, 0.2], kor: [1, 1, 1] }, netz = farbNetz(figur), an = farbAnalyse(fund, haut, netz.K, pr.stirnZu || o.hut), mal = (c) => c.map((v, i) => v * haut.kor[i]), netze = figur.kopfNetze;
  const br = pr.sonnenbrille ? null : brauenMessen(fund, 0.2126 * haut.F[0] + 0.7152 * haut.F[1] + 0.0722 * haut.F[2]), haare = o.hut ? null : haareMessen(fund, haut), iris = pr.sonnenbrille || pr.augenZu ? null : irisMessen(fund, haut), zu = verdeckt(fund), bart = zu.mund || zu.kinn ? { a: 0, roh: [0, 0, 0] } : bartAus(an.bart);
  const lk = an.lippe ? an.lippe.map((v, c) => v - (netz.lk[c] - med(WANGEN.map((i) => Math.log(netz.K[i * 3 + c]))))) : null, ll = lk ? weich(0.3 * lk[0] + 0.6 * lk[1] + 0.1 * lk[2], 0.22) : 0, l0 = lk ? 0.3 * lk[0] + 0.6 * lk[1] + 0.1 * lk[2] : 0;
  const m = merkmaleSauber({ bart: { a: bart.a, c: bartTon(fund, bart.a, haare && haare.farbe ? mal(haare.farbe) : null, br ? mal(br.farbe) : null, mal) }, brauen: br ? 1 + (Math.max(0.6, Math.min(1.3, br.dicke / BRAUE_GRUND)) - 1) * glatt((br.kontrast - 0.35) / 0.35) : 1, lippen: lk ? lk.map((v) => Math.exp(ll + weich(v - l0, 0.2))) : null });
  if (!figur.farbenUr) figur.farbenUr = { haut: figur.koerperMesh.material.color.clone(), haar: netze.Hair_Buzzed.material.color.clone(), brauen: netze.Eyebrows.material.color.clone() };
  formRechnen(figur, mitReglern(passung.M, o.regler), m.brauen);
  farbeRechnen(figur, an, m.bart); lippenAuf(figur, m.lippen); figur.kopfNetze.SuperHero_Male.geometry.attributes.kopfFarbe.needsUpdate = true;
  bartAuf(figur, m.bart);
  figur.koerperMesh.material.color.setRGB(...hautAusZiel(haut.ziel));
  if (iris) { UNI.uIris.value.setRGB(...augenTon(iris)); irisGemessen = true; }
  if (br && br.kontrast > 0.12) netze.Eyebrows.material.color.setRGB(...brauenWert(natuerlich(mal(br.farbe))));
  figur.hut.visible = !!o.hut; netze.Hair_Buzzed.visible = !o.hut; if (figur.haarAnzeige) figur.haarAnzeige();
  if (haare && haare.farbe) netze.Hair_Buzzed.material.color.setRGB(...haarWert(natuerlich(mal(haare.farbe))));
  figur.hutHoch = 0;
  const muetze = o.hut ? muetzenRand(fund) : null;
  if (muetze) { const M = passung.M, y = M[9 * 3 + 1] + muetze.t * (M[10 * 3 + 1] - M[9 * 3 + 1]); figur.hutHoch = Math.max(-0.005, Math.min(0.035, y - 1.7133)); }
  huetchenMit(figur);
  figur.charakterKopf = { passung, regler: o.regler || {}, merkmale: m, gemessen: { haut, an, br, haare, iris, bart, haarMm: haarMm(haarHoehe(fund, haare), passung) } };
  return figur.charakterKopf;
}
const _hoch = new THREE.Matrix4();
// Die neue Mütze (26.12.2026) sitzt von sich aus 1,72 cm höher; hutHoch (auch in gespeicherten Charakteren) zählt ab der alten Höhe 1,7133. Höchstens 6 mm tiefer als normal: darunter kommt die Stirn durch den Stoff
const hutVersatz = (h) => Math.max(-0.006, h - 0.0172);
// Mütze wandert mit (wie der Rand im Foto)
function huetchenMit(figur) {
  if (figur.stelleOhneCharakter) return;
  figur.stelleOhneCharakter = figur.stelle;
  figur.stelle = function (g) { const b = this.stelleOhneCharakter(g); if (this.hutHoch && !this.hutFest && UNI.uCharakter.value > 0) this.hut.matrix.multiply(_hoch.makeTranslation(0, hutVersatz(this.hutHoch) * UNI.uCharakter.value, 0)); return b; };
}
// Ohne Foto: die Figur selbst ist der Ausgangspunkt, die Regler formen von dort
function ohneFoto(figur) { huetchenMit(figur); figur.hutHoch = 0; return (figur.charakterKopf = { passung: { M: GESICHT_REF }, regler: {}, ohneFoto: true }); }
// Regler im Editor: nur die Form neu, geht auch ganz ohne Foto
export function regler(figur, werte) {
  vorbereiten(figur);
  const z = figur.charakterKopf || ohneFoto(figur);
  z.regler = werte; formRechnen(figur, mitReglern(z.passung.M, werte), merkmaleSauber(z.merkmale).brauen);
}
export function irisFarbe(hex) { UNI.uIris.value.set(hex); }
export const irisWert = () => '#' + UNI.uIris.value.getHexString();

/* ---------- Editor und Speichern ---------- */
export const netzVon = (figur, name) => figur.kopfNetze[name];
export function setzeMuetze(figur, an) { figur.hut.visible = an; figur.kopfNetze.Hair_Buzzed.visible = !an; if (figur.haarAnzeige) figur.haarAnzeige(); }
export function setzeIris(hex) { UNI.uIris.value.set(hex); UNI.uIrisAn.value = 1; irisGemessen = true; }
export const irisHex = () => '#' + UNI.uIris.value.getHexString();
// Der Charakter ohne Foto: Punkte der Form, Farben je Kopfpunkt als Bytes. Das ist alles, was zum Anzeigen nötig ist
const zuB64 = (b) => { let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return btoa(t); };
const ausB64 = (t) => { const s2 = atob(t), b = new Uint8Array(s2.length); for (let i = 0; i < s2.length; i++) b[i] = s2.charCodeAt(i); return b; };
function kopfIndizes(figur) {
  const g = figur.kopfNetze.SuperHero_Male.geometry, gi = g.attributes.skinIndex.array, gw = g.attributes.skinWeight.array, kopf = figur.k.index.Head, c = g.attributes.position.count, aus = [];
  for (let i = 0; i < c; i++) { let k = 0; for (let j = 0; j < 4; j++) if (gi[i * 4 + j] === kopf) k += gw[i * 4 + j] / 255; if (k >= 0.5) aus.push(i); }
  return aus;
}
export function sichern(figur) {
  const z = figur.charakterKopf; if (!z) return null;
  const me = merkmaleSauber(z.merkmale);
  if (z.ohneFoto) return { ohneFoto: true, regler: z.regler || {}, merkmale: me };
  const FA = figur.kopfNetze.SuperHero_Male.geometry.attributes.kopfFarbe.array, ix = kopfIndizes(figur), b = new Uint8Array(ix.length * 3);
  ix.forEach((i, q) => { for (let c = 0; c < 3; c++) b[q * 3 + c] = Math.max(0, Math.min(255, Math.round(FA[i * 4 + c] * 100))); });
  return { M: Array.from(z.passung.M, (v) => +v.toFixed(4)), farbe: zuB64(b), regler: z.regler || {}, hutHoch: figur.hutHoch || 0, iris: irisGemessen, merkmale: { ...me, lippen: null } };   // der Lippenton steckt hier schon in farbe
}
export function wiederherstellen(figur, d) {
  vorbereiten(figur);
  const me = merkmaleSauber(d.merkmale);
  if (d.ohneFoto) { figur.charakterKopf = null; ohneFoto(figur).merkmale = me; regler(figur, d.regler); bartAuf(figur, me.bart); setzeStaerke(1); return; }
  const passung = { M: d.form ? formAusKurz(d.form) : Float32Array.from(d.M) };
  formRechnen(figur, mitReglern(passung.M, d.regler), me.brauen);
  const g = figur.kopfNetze.SuperHero_Male.geometry, FA = g.attributes.kopfFarbe.array, ix = kopfIndizes(figur);
  if (d.raster) farbeAusKurz(figur, d.raster, ix);
  else { const b = ausB64(d.farbe); ix.forEach((i, q) => { for (let c = 0; c < 3; c++) FA[i * 4 + c] = b[q * 3 + c] / 100; }); }
  lippenAuf(figur, me.lippen); bartAuf(figur, me.bart);
  g.attributes.kopfFarbe.needsUpdate = true;
  figur.hutHoch = d.hutHoch || 0; irisGemessen = !!d.iris;
  huetchenMit(figur);
  figur.charakterKopf = { passung, regler: d.regler || {}, merkmale: me };
  setzeStaerke(1);
}

/* ---------- Kurzform für den Kundenlink ---------- */
// Der Link soll kurz bleiben, darum ein Zeichen je Wert, und zwar nur der Schritt zum Nachbarn: Das packt sich gut. Mitgerechnet wird, was beim Entpacken herauskommt, so laufen die Rundungen nicht weg.
// Form: Abstand der tragenden Punkte zur Figur, von oben nach unten. Farbe: grobes Raster in der Vorderansicht (1 cm), zu den Seiten läuft sie aus wie beim Messen. Haut, Augen und Haare stehen sowieso als Farbe dabei
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', FORM_SCHRITT = 0.0005, FARBE_SCHRITT = 0.02, RASTER = { x0: -0.1, y0: 1.54, d: 0.01, sp: 21, ze: 29 };
function zuZeichen(werte, schritt) { let alt = 0, t = ''; for (const v of werte) { const q = Math.max(-32, Math.min(31, Math.round((v - alt) / schritt))); alt += q * schritt; t += ABC[q + 32]; } return t; }
function ausZeichen(t, schritt) { const a = new Float32Array(t.length); let alt = 0; for (let i = 0; i < t.length; i++) { alt += (ABC.indexOf(t[i]) - 32) * schritt; a[i] = alt; } return a; }
const KURZ_PUNKTE = [...new Set([...FORM_PUNKTE, 33, 133, 362, 263])].sort((a, b) => Math.round(GESICHT_REF[b * 3 + 1] / 0.008) - Math.round(GESICHT_REF[a * 3 + 1] / 0.008) || GESICHT_REF[a * 3] - GESICHT_REF[b * 3]);
function formZuKurz(M) { let t = ''; for (let d = 0; d < 3; d++) t += zuZeichen(KURZ_PUNKTE.map((i) => M[i * 3 + d] - GESICHT_REF[i * 3 + d]), FORM_SCHRITT); return t; }
function formAusKurz(t) { const M = Float32Array.from(GESICHT_REF), n = KURZ_PUNKTE.length; for (let d = 0; d < 3; d++) { const a = ausZeichen(t.slice(d * n, (d + 1) * n), FORM_SCHRITT); KURZ_PUNKTE.forEach((i, q) => { M[i * 3 + d] += a[q]; }); } return M; }
// Schlangenlinie durchs Raster, damit auch am Zeilenende der Nachbar nah ist
const rasterStelle = (q) => { const z = Math.floor(q / RASTER.sp), s = q - z * RASTER.sp; return z * RASTER.sp + (z % 2 ? RASTER.sp - 1 - s : s); };
const kopfLage = (figur) => { const g = figur.kopfNetze.SuperHero_Male.geometry; return { P: figur.k.form ? figur.k.form.ur : g.attributes.position.array, N: g.attributes.normal.array, q: g.attributes.normal.normalized ? 1 / 127 : 1 }; };
function farbeZuKurz(figur, ix) {
  const { P, N, q } = kopfLage(figur), FA = figur.kopfNetze.SuperHero_Male.geometry.attributes.kopfFarbe.array, { x0, y0, d, sp, ze } = RASTER, S = new Float32Array(sp * ze * 3), W = new Float32Array(sp * ze);
  for (const i of ix) {
    const w = glatt((N[i * 3 + 2] * q - 0.5) / 0.25); if (w <= 0) continue;
    const gx = (P[i * 3] - x0) / d, gy = (P[i * 3 + 1] - y0) / d, x = Math.floor(gx), y = Math.floor(gy), tx = gx - x, ty = gy - y;
    if (x < 0 || y < 0 || x >= sp - 1 || y >= ze - 1) continue;
    for (const [a, b, g] of [[x, y, (1 - tx) * (1 - ty)], [x + 1, y, tx * (1 - ty)], [x, y + 1, (1 - tx) * ty], [x + 1, y + 1, tx * ty]]) { const o = b * sp + a; W[o] += w * g; for (let c = 0; c < 3; c++) S[o * 3 + c] += w * g * (FA[i * 4 + c] - 1); }
  }
  for (let o = 0; o < sp * ze; o++) if (W[o] > 0) for (let c = 0; c < 3; c++) S[o * 3 + c] /= W[o];
  // Stellen ohne Punkt nehmen den Wert der Nachbarn, sonst liefe die Farbe zum Rand hin falsch aus
  for (let r = 0; r < 3; r++) { const W2 = W.slice(), S2 = S.slice(); for (let y = 0; y < ze; y++) for (let x = 0; x < sp; x++) { const o = y * sp + x; if (W[o] > 0) continue; let z = 0; const a = [0, 0, 0]; for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + e, v = y + f; if (u < 0 || v < 0 || u >= sp || v >= ze) continue; const p = v * sp + u; if (W[p] > 0) { z++; for (let c = 0; c < 3; c++) a[c] += S[p * 3 + c]; } } if (z) { W2[o] = 1; for (let c = 0; c < 3; c++) S2[o * 3 + c] = a[c] / z; } } W.set(W2); S.set(S2); }
  let t = ''; for (let c = 0; c < 3; c++) { const l = new Array(sp * ze); for (let q2 = 0; q2 < sp * ze; q2++) l[q2] = S[rasterStelle(q2) * 3 + c]; t += zuZeichen(l, FARBE_SCHRITT); }
  return t;
}
function farbeAusKurz(figur, t, ix) {
  const { P, N, q } = kopfLage(figur), FA = figur.kopfNetze.SuperHero_Male.geometry.attributes.kopfFarbe.array, { x0, y0, d, sp, ze } = RASTER, S = new Float32Array(sp * ze * 3);
  for (let c = 0; c < 3; c++) { const a = ausZeichen(t.slice(c * sp * ze, (c + 1) * sp * ze), FARBE_SCHRITT); for (let q2 = 0; q2 < sp * ze; q2++) S[rasterStelle(q2) * 3 + c] = a[q2]; }
  for (const i of ix) {
    const w = glatt((N[i * 3 + 2] * q - 0.25) / 0.3), gx = (P[i * 3] - x0) / d, gy = (P[i * 3 + 1] - y0) / d, x = Math.floor(gx), y = Math.floor(gy), tx = gx - x, ty = gy - y;
    for (let c = 0; c < 3; c++) {
      if (w <= 0 || x < 0 || y < 0 || x >= sp - 1 || y >= ze - 1) { FA[i * 4 + c] = 1; continue; }
      const o = y * sp + x, v = (S[o * 3 + c] * (1 - tx) + S[(o + 1) * 3 + c] * tx) * (1 - ty) + (S[(o + sp) * 3 + c] * (1 - tx) + S[(o + sp + 1) * 3 + c] * tx) * ty;
      FA[i * 4 + c] = 1 + v * w;
    }
  }
}
// Was in den Kundenlink kommt. Die Regler stehen bei den übrigen Werten
export function sichernKurz(figur) {
  const z = figur.charakterKopf; if (!z) return null;
  const me = merkmaleSauber(z.merkmale), mk = {};   // nur, was vom Üblichen abweicht: So bleibt der Link kurz und alte Leser stört nichts
  if (me.bart.a > 0.01) mk.ba = [Math.round(me.bart.a * 100), me.bart.c.slice(1)];
  if (Math.abs(me.brauen - 1) > 0.01) mk.br = Math.round(me.brauen * 100);
  if (me.lippen) mk.li = me.lippen.map((v) => Math.round(v * 100));
  if (z.ohneFoto) return { ohneFoto: true, ...mk };
  lippenAuf(figur, me.lippen, true); const raster = farbeZuKurz(figur, kopfIndizes(figur)); lippenAuf(figur, me.lippen);   // das Raster ohne Lippenton, der steht einzeln dabei
  return { ...mk, form: formZuKurz(z.passung.M), raster, hutHoch: Math.round((figur.hutHoch || 0) * 1e4) / 1e4, iris: irisGemessen ? 1 : 0 };
}
