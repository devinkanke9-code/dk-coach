// DK Coach — Frisur des Charakters: Glatze bis volles Haar. Haar sind viele Schalen über der Kappe der Figur (wie Fell in Spielen): je höher die Schale, desto weniger und dünnere Strähnen stehen.
// Kurz steht es ab, lang legt es sich vom Wirbel weg nach unten. Die Schalen nutzen die Punkte der Kappe mit, dadurch folgen sie von selbst dem Kopfknochen und der Kopfform aus dem Foto
import * as THREE from 'three';
import { patche, BART_GLSL } from './charakter.js';

const SCHALEN = 20, UNI = { uHaarLang: { value: 0 }, uHaarSeite: { value: 0.6 }, uHaarZahl: { value: SCHALEN } };
const glatt = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

const VERTEX_PARS = `
attribute float schale;
attribute vec3 haarN;
attribute vec3 haarK;
attribute vec2 haarW;
uniform float uHaarLang;
uniform float uHaarSeite;
uniform float uHaarZahl;
varying float vSchale;
varying float vHaarRand;
`;
const VERSATZ = `
vHaarRand = haarW.x;
vSchale = (schale + 1.0) / uHaarZahl;
{
  float dkL = uHaarLang * haarW.x * mix(uHaarSeite, 1.0, haarW.y);
  float dkLegt = smoothstep(0.012, 0.055, uHaarLang);
  transformed += haarN * dkL * vSchale * mix(1.0, mix(0.24, 0.42, haarW.y), dkLegt) + haarK * dkL * vSchale * vSchale * mix(0.15, 1.0, dkLegt);
}
`;
const FRAGMENT_PARS = `
varying float vSchale;
varying float vHaarRand;
`;
// Haaransatz (26.12.2026): Die Kappe endet in großen Dreiecken, das gab eine harte Zackenkante. Bis 6 mm vor dem Rand fallen einzelne Strähnen weg, die Haut darunter ist mitgefärbt (charakter.js)
const RAND = `
{
  vec3 dkRz = floor(vRuhe * vec3(760.0, 420.0, 760.0));
  float dkRa = sqrt(max(vHaarRand, 0.0) / 3.0) * 0.03, dkRr = fract(sin(dot(dkRz, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  if (dkRa < (0.0012 + 0.0055 * dkRr) * smoothstep(-0.006, 0.012, vRuhe.z) - 0.0001) discard;   // nur an Stirn und Schläfe, hinter dem Ohr schließt das Haar an
}
`;
// Zelle je Strähne: Richtung vom Kopfmittelpunkt, achtflächig aufgefaltet (kein Pol am Scheitel). Sind die Zellen kleiner als ein Bildpunkt, bleibt eine dichte Fläche statt Flimmern
const STRAEHNEN = `
{
  vec3 dkD = normalize(vRuhe - vec3(0.0, 1.66, -0.015));
  dkD /= abs(dkD.x) + abs(dkD.y) + abs(dkD.z);
  vec2 dkQ = dkD.y >= 0.0 ? dkD.xz : (1.0 - abs(dkD.zx)) * vec2(dkD.x >= 0.0 ? 1.0 : -1.0, dkD.z >= 0.0 ? 1.0 : -1.0);
  vec2 dkZ = dkQ * 92.0 + vec2(sin(dkQ.y * 31.0), sin(dkQ.x * 29.0)) * 0.7;
  vec2 dkId = floor(dkZ), dkF = fract(dkZ) - 0.5;
  float dkR = fract(sin(dot(dkId, vec2(127.1, 311.7))) * 43758.5453), dkR2 = fract(sin(dot(dkId, vec2(269.5, 183.3))) * 43758.5453);
  float dkFern = smoothstep(0.55, 1.5, fwidth(dkZ.x) + fwidth(dkZ.y));
  float dkHoch = mix(0.5 + 0.5 * dkR, 0.9, dkFern), dkS = vSchale / dkHoch;
  if (dkS > 1.0) discard;
  float dkDick = mix(0.68 * (1.0 - dkS * dkS * dkS * 0.82), 1.0, dkFern);
  dkF += (vec2(dkR2, dkR) - 0.5) * 0.28 * (1.0 - dkFern);
  if (dot(dkF, dkF) > dkDick * dkDick * 0.25) discard;
  diffuseColor.rgb *= 0.3 * mix(0.42, 1.14, vSchale) * mix(0.8 + 0.42 * dkR2, 1.0, dkFern);
}
`;

function kappenWerte(g) {
  const P = g.attributes.position, I = g.index.array, n = P.count, nb = Array.from({ length: n }, () => new Set()), kanten = new Map();
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = I[t + e], b = I[t + (e + 1) % 3], s = a < b ? a * n + b : b * n + a;
    nb[a].add(b); nb[b].add(a); kanten.set(s, (kanten.get(s) || 0) + 1);
  }
  // Abstand zum Rand der Kappe (m): dort läuft das Haar auf null aus
  const ab = new Float32Array(n).fill(9), p = (i) => new THREE.Vector3().fromBufferAttribute(P, i);
  for (const [s, z] of kanten) if (z === 1) { ab[Math.floor(s / n)] = 0; ab[s % n] = 0; }
  for (let r = 0; r < 14; r++) for (let v = 0; v < n; v++) for (const u of nb[v]) { const d = ab[u] + p(u).distanceTo(p(v)); if (d < ab[v]) ab[v] = d; }
  // Glatte Normalen aus den Dreiecken, zeigen vom Kopf weg
  const N = new Float32Array(n * 3), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let t = 0; t < I.length; t += 3) {
    const a = p(I[t]); e1.copy(p(I[t + 1])).sub(a); e2.copy(p(I[t + 2])).sub(a); e1.cross(e2);
    for (let k = 0; k < 3; k++) { N[I[t + k] * 3] += e1.x; N[I[t + k] * 3 + 1] += e1.y; N[I[t + k] * 3 + 2] += e1.z; }
  }
  const K = new Float32Array(n * 3), W = new Float32Array(n * 2), mitte = new THREE.Vector3(0, 1.67, -0.015), wirbel = new THREE.Vector3(0, 1.8, -0.05), nn = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const v = p(i); nn.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]).normalize();
    if (nn.dot(q.copy(v).sub(mitte)) < 0) nn.negate();
    N[i * 3] = nn.x; N[i * 3 + 1] = nn.y; N[i * 3 + 2] = nn.z;
    // Strich: vom Wirbel weg, an der Oberfläche entlang und etwas nach unten
    q.copy(v).sub(wirbel); q.addScaledVector(nn, -q.dot(nn)); if (q.lengthSq() < 1e-6) q.set(0, 0, 1); q.normalize().multiplyScalar(0.7); q.y -= 0.6; q.addScaledVector(nn, -0.5 * q.dot(nn)); q.normalize();
    K[i * 3] = q.x; K[i * 3 + 1] = q.y; K[i * 3 + 2] = q.z;
    W[i * 2] = glatt(ab[i] / 0.03); W[i * 2 + 1] = glatt((v.y - 1.71) / 0.06);
  }
  return { N, K, W };
}

export function vorbereiten(figur) {
  if (figur.schalen) return;
  const kappe = figur.kopfNetze.Hair_Buzzed, q = kappe.geometry, g = new THREE.InstancedBufferGeometry(), { N, K, W } = kappenWerte(q);
  for (const name of Object.keys(q.attributes)) g.setAttribute(name, q.attributes[name]);
  g.setIndex(q.index);
  g.setAttribute('haarN', new THREE.BufferAttribute(N, 3)); g.setAttribute('haarK', new THREE.BufferAttribute(K, 3)); g.setAttribute('haarW', new THREE.BufferAttribute(W, 2));
  g.setAttribute('schale', new THREE.InstancedBufferAttribute(Float32Array.from({ length: SCHALEN }, (_, i) => i), 1));
  g.instanceCount = SCHALEN;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.62, side: THREE.DoubleSide });
  mat.defines = Object.assign({}, mat.defines, { DK_HAAR: 1 });
  mat.color = kappe.material.color;   // dieselbe Farbe wie die Kappe: Editor und Foto stellen nur dort ein
  mat.onBeforeCompile = (s) => figur.shader(s);
  patche(mat, 'schale');
  const alt = mat.onBeforeCompile, schluessel = mat.customProgramCacheKey.call(mat);
  mat.onBeforeCompile = (s, r) => {
    alt.call(mat, s, r);
    Object.assign(s.uniforms, UNI);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERTEX_PARS).replace('#include <skinning_vertex>', VERSATZ + '#include <skinning_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAGMENT_PARS).replace('#include <map_fragment>', RAND + STRAEHNEN);
  };
  mat.customProgramCacheKey = () => schluessel + '|schalen';
  // Die Kappe selbst bekommt denselben ausgefransten Rand
  q.setAttribute('haarW', g.attributes.haarW);
  const km = kappe.material, kAlt = km.onBeforeCompile, kKey = km.customProgramCacheKey.call(km);
  km.onBeforeCompile = (s, r) => {
    kAlt.call(km, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 haarW;\nvarying float vHaarRand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHaarRand = haarW.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHaarRand;').replace('#include <map_fragment>', RAND + '#include <map_fragment>');
  };
  km.customProgramCacheKey = () => kKey + '|rand'; km.needsUpdate = true;
  const m = new THREE.SkinnedMesh(g, mat);
  m.bindMode = 'detached'; m.bind(figur.skelett, new THREE.Matrix4());
  m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.visible = false;
  figur.gruppe.add(m);
  figur.schalen = m;
  figur.haarAnzeige = () => {
    const cm = figur.haarCm == null ? 0.6 : figur.haarCm, hut = figur.hut.visible && !figur.hutFest;   // abgelegt (liegt am Boden): die Haare sind zu sehen
    kappe.visible = cm > 0;   // 28.12.2026: auch unter dem Hut, er sitzt jetzt locker und man sieht Schläfen und Nacken (die langen Schalen bleiben weg, sie kämen durch den Filz)
    m.visible = !hut && cm >= 0.3 && !figur.haarAus;
    figur.uKopf.uHaarSchatten.value = kappe.visible && !figur.haarAus ? 0.95 : 0;
  };
  figur.haarAnzeige();
  bartVorbereiten(figur);
}
/* ---------- Bart (26.12.2026) ---------- */
// Dichter Bart: dieselbe Idee wie bei den Haaren, Schalen über der Haut am Kiefer. Sie nutzen die Punkte der Haut mit (kein zweites Netz im Speicher), nur die Liste der Dreiecke ist eigen. Stoppeln malt allein der Haut-Shader
const BART_SCHALEN = 12;
const stufe = (a, b, v) => glatt((v - a) / (b - a)), misch = (a, b, t) => a + (b - a) * t;
function bartFeld(px, y, z) {   // wie dkBartFeld in charakter.js
  const x = Math.abs(px), oben = misch(1.6408 - 0.004 * stufe(0.01, 0.03, x), 1.63 + (x - 0.03) * 1.12, stufe(0.029, 0.04, x)) + 0.03 * stufe(0.064, 0.072, x), unten = 1.567 + Math.max(0, 0.048 - z) * 1.15, mund = Math.hypot(x / 0.0305, (y - 1.6212) / 0.0092);
  return stufe(-0.001, misch(0.0022, 0.0075, stufe(0.024, 0.04, x)), oben - y) * stufe(0, 0.014, y - unten) * stufe(-0.012, 0, z) * stufe(0.9, 1.2, mund) * (1 - stufe(0.0717, 0.0732, x) * (1 - stufe(0.006, 0.012, z)));
}
function bartVorbereiten(figur) {
  const haut = figur.kopfNetze.SuperHero_Male, q = haut.geometry, P = figur.k.form ? figur.k.form.ur : q.attributes.position.array, I = q.index.array, liste = [], g = new THREE.InstancedBufferGeometry(), im = (i) => P[i * 3 + 1] > 1.54 && P[i * 3 + 1] < 1.72 && Math.abs(P[i * 3]) < 0.1 && bartFeld(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) > 0.02;
  for (let t = 0; t < I.length; t += 3) if (im(I[t]) || im(I[t + 1]) || im(I[t + 2])) liste.push(I[t], I[t + 1], I[t + 2]);
  for (const n of ['position', 'normal', 'skinIndex', 'skinWeight', 'spann', 'pec', 'leucht', 'kleid', 'kopfForm', 'kopfNormD', 'kopfFarbe']) if (q.attributes[n]) g.setAttribute(n, q.attributes[n]);
  g.setIndex(liste); g.setAttribute('schale', new THREE.InstancedBufferAttribute(Float32Array.from({ length: BART_SCHALEN }, (_, i) => i), 1)); g.instanceCount = BART_SCHALEN;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  mat.onBeforeCompile = (s) => figur.shader(s);
  patche(mat, 'bart', figur.uKopf); const fett = { da: false };   // Fettschichten (koerperform.js): Bei viel Körperfett wird das Kinn dicker, der Bart muss mit, sonst steckt er in der Haut
  const alt = mat.onBeforeCompile, schluessel = mat.customProgramCacheKey.call(mat);
  mat.onBeforeCompile = (s, r) => {
    alt.call(mat, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float schale;\nvarying float vSchale;\nvarying float vBart;' + BART_GLSL).replace('#include <skinning_vertex>', `
vSchale = (schale + 1.0) / ${BART_SCHALEN}.0; vBart = dkBartFeld(position) * uCharakter;
{
  float dkL = mix(0.0025, 0.0115, smoothstep(0.5, 1.0, uBart.a)) * smoothstep(0.0, 0.7, vBart) * mix(0.55, 1.0, smoothstep(0.012, 0.03, length(position.xy - vec2(0.0, 1.622))));
  vec3 dkAb = vec3(0.0, -1.0, 0.12) + normal * dot(normal, vec3(0.0, 1.0, -0.12));
  transformed += normal * dkL * vSchale * 0.62 + dkAb * dkL * vSchale * vSchale * 0.75;
}
#include <skinning_vertex>`);
    if (fett.da) {
      s.uniforms.uForm = figur.uForm;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 fettD1;\nattribute vec3 fettD2;\nuniform vec4 uForm;').replace('#include <skinning_vertex>', 'transformed += fettD1 * uForm.z + fettD2 * uForm.w;\n#include <skinning_vertex>');
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSchale;\nvarying float vBart;' + BART_GLSL).replace('#include <map_fragment>', `
{
  vec3 dkD = normalize(vRuhe - vec3(0.0, 1.66, -0.015)); dkD /= abs(dkD.x) + abs(dkD.y) + abs(dkD.z);
  vec2 dkQ = dkD.y >= 0.0 ? dkD.xz : (1.0 - abs(dkD.zx)) * vec2(dkD.x >= 0.0 ? 1.0 : -1.0, dkD.z >= 0.0 ? 1.0 : -1.0), dkZ = dkQ * 104.0 + vec2(sin(dkQ.y * 47.0), sin(dkQ.x * 43.0)) * 0.8, dkId = floor(dkZ), dkF = fract(dkZ) - 0.5;
  float dkR = fract(sin(dot(dkId, vec2(127.1, 311.7))) * 43758.5453), dkR2 = fract(sin(dot(dkId, vec2(269.5, 183.3))) * 43758.5453), dkFern = smoothstep(0.55, 1.5, fwidth(dkZ.x) + fwidth(dkZ.y));
  float dkHoch = mix(0.45 + 0.55 * dkR, 0.85, dkFern) * smoothstep(0.12 + 0.35 * dkR2, 0.75, vBart), dkS = vSchale / max(dkHoch, 0.001);
  if (dkS > 1.0) discard;
  float dkDick = mix(0.8 * (1.0 - dkS * dkS * 0.75), 1.0, dkFern);
  dkF += (vec2(dkR2, dkR) - 0.5) * 0.28 * (1.0 - dkFern);
  if (dot(dkF, dkF) > dkDick * dkDick * 0.25) discard;
  diffuseColor.rgb = uBart.rgb * mix(0.4, 1.35, vSchale) * mix(0.75 + 0.5 * dkR2, 1.0, dkFern);
}
`);
  };
  mat.customProgramCacheKey = () => schluessel + '|bartschalen' + (fett.da ? '|fett' : '');
  const m = new THREE.SkinnedMesh(g, mat);
  m.bindMode = 'detached'; m.bind(figur.skelett, new THREE.Matrix4());
  m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.visible = false;
  figur.gruppe.add(m);
  figur.bartNetz = m;
  figur.bartAnzeige = () => {
    const f = figur.k.form;
    if (!fett.da && figur.uForm && f && f.d1 && f.d2) { g.setAttribute('fettD1', new THREE.BufferAttribute(f.d1, 3)); g.setAttribute('fettD2', new THREE.BufferAttribute(f.d2, 3)); fett.da = true; mat.needsUpdate = true; }
    m.visible = figur.uKopf.uBart.value.w > 0.5 && !figur.haarAus;
  };
  figur.bartAnzeige();
}

// cm: 0 = Glatze, unter 0,3 nur die Kappe, darüber Strähnen. Lang wird es auch an den Seiten länger
export function setzeLaenge(figur, cm) {
  vorbereiten(figur);
  figur.haarCm = cm;
  const zahl = Math.max(8, Math.min(SCHALEN, Math.round(6 + cm * 4)));
  UNI.uHaarLang.value = cm / 100; UNI.uHaarSeite.value = 0.42 + 0.48 * glatt(cm / 6); UNI.uHaarZahl.value = zahl;
  figur.schalen.geometry.instanceCount = zahl;
  figur.haarAnzeige();
}
// Während der Analyse aus: die Messung soll den Kopf sehen, nicht die Haare
export function zeitweiseAus(figur, aus) { if (!figur.schalen) return; figur.haarAus = aus; figur.haarAnzeige(); if (figur.bartAnzeige) figur.bartAnzeige(); }
