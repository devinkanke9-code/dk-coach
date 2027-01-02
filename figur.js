// DK Coach — 3D-Übungsfigur.
// Die Figur wird aus Gelenkpunkten gebaut: eine Bewegungsvorlage (bewegungen.js) sagt pro Zeitpunkt,
// wo Becken, Rumpf, Hände und Füße sind; Ellbogen und Knie rechnet die inverse Kinematik (zwei Knochen).
// Koordinaten: Meter, Y nach oben, Figur schaut nach +Z, ihre linke Seite ist +X.
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { koerper, FigurModell } from './figur-modell.js';
import { baueEinleitung, kategorie } from './einleitung.js';
// Reparatur 09.12.2026 (Hänger beim Öffnen von Gym, PR-Raum, Beispiel und beim Logo): Jede Abfrage an den Grafikchip wartet, bis er alles davor erledigt hat. Auch compileAsync fragt so
// und hing darum am Stück (gemessen 4,7 s). grafikFertig setzt einen Zaun und schaut alle 16 ms ohne Warten nach, ob er durch ist (getSyncParameter blockiert nicht).
// sanftUebersetzen übersetzt die Programme in kleinen Portionen und wartet nach jeder Portion so auf den Grafikchip: Die Seite bleibt bedienbar, der Lade-Hinweis zeigt den Fortschritt.
const pauseKurz = () => new Promise((r) => setTimeout(r, 16));
const mitZaun = (gl) => typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext && typeof gl.fenceSync === 'function';
export async function grafikFertig(R, abbruch = () => false) {
  const gl = R.getContext();
  if (!mitZaun(gl)) { await pauseKurz(); return; }
  const z = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!z) return;
  gl.flush();
  for (let i = 0; i < 900 && !abbruch(); i++) { await pauseKurz(); if (gl.getSyncParameter(z, gl.SYNC_STATUS) === gl.SIGNALED) break; }   // höchstens rund 15 s
  gl.deleteSync(z);
}
export async function sanftUebersetzen(R, wurzel, kam, ziel = wurzel, { jeZaun = 2, fortschritt = null, abbruch = () => false } = {}) {
  if (!mitZaun(R.getContext())) { try { R.compile(wurzel, kam, ziel); } catch (e) {} return !abbruch(); }   // ohne WebGL 2 wie bisher am Stück
  const teile = []; wurzel.traverse((o) => { if (o.material) teile.push(o); });
  let neu = 0, t0 = performance.now();
  for (let i = 0; i < teile.length; i++) {
    if (abbruch()) return false;
    const o = teile[i], kinder = o.children, vor = R.info.programs.length;
    o.children = [];   // nur dieses Teil (die Kinder kommen selbst dran); die Lichter liefert die ganze Szene (ziel), sonst zählten Lichter unter dem Teil doppelt
    try { R.compile(o, kam, ziel); } catch (e) {} finally { o.children = kinder; }
    neu += R.info.programs.length - vor;
    if (neu >= jeZaun) { neu = 0; await grafikFertig(R, abbruch); t0 = performance.now(); if (fortschritt) fortschritt((i + 1) / teile.length); }
    else if (performance.now() - t0 > 12) { await pauseKurz(); t0 = performance.now(); }
  }
  if (!(await programmeBereit(R, abbruch))) return false;
  if (fortschritt) fortschritt(1);
  return !abbruch();
}
// Wartet ohne Anhalten, bis alle Programme gelinkt sind, und benutzt sie dann einmal. Danach zeichnet ein Bild ohne eine einzige Abfrage an den Grafikchip, die Arbeit läuft im Hintergrund
export async function programmeBereit(R, abbruch = () => false) {
  await grafikFertig(R, abbruch);
  for (let n = 0; n < 300 && !abbruch(); n++) { if (R.info.programs.every((p) => !p.isReady || p.isReady())) break; await pauseKurz(); }   // fertig gelinkt (fragt erst jetzt, davor steht nichts mehr an)
  // Das erste Benutzen fragt den Grafikchip nach Fehlern und Namen. Mitten im Bild wartete das auf alles schon Gezeichnete, darum hier vorab, solange nichts ansteht
  let t0 = performance.now();
  for (const p of R.info.programs) { if (abbruch()) return false; try { if (p.getUniforms) { p.getUniforms(); p.getAttributes(); } } catch (e) {} if (performance.now() - t0 > 12) { await pauseKurz(); t0 = performance.now(); } }
  return !abbruch();
}

// griff: Mitte der geschlossenen Faust (dort liegen Stange, Hantel, Griff) vom Handgelenk aus Richtung Finger; griffTief: so weit zur Handfläche hin.
// Beim echten Körper (vermessen am 30.10.): Fingerknöchel des Mittelfingers 11,7 cm vor dem Handgelenk, Handfläche 1,5 cm unter der Knochenlinie;
// die Stange (Radius ~1,6 cm) liegt 1,4 cm vor den Knöcheln quer in der Handfläche
export const MASS = {
  oberarm: 0.29, unterarm: 0.27, oberschenkel: 0.45, unterschenkel: 0.44, griff: 0.103, griffTief: 0.031,
  schulterBreite: 0.205, hueftBreite: 0.095, rumpf: 0.50, hals: 0.07, kopf: 0.105, fussHoehe: 0.07, fussLaenge: 0.24
};
export const HAND_BODEN = 0.12;   // Ziel der Hand tiefer als das (und nichts in der Hand): Hand liegt flach am Boden (Stütz)
// Echter Körper: Sohle liegt so weit unter dem Knöchel (in Richtung der Fußfläche). Ein Fuß auf einer Platte: Knöchel = Auflagepunkt + Normale · SOHLE
export const SOHLE = 0.083;
export const BALLEN = 0.59;   // Knöchel bis Fußballen (Zehengrundgelenk) in Fußlängen
const FUSS_LUFT = 0.2;   // Knöchel höher als das und keine fussFlaeche: Fuß ist in der Luft
// Greifende Hand knickt zur Kleinfingerseite: Die Fingerknöchel liegen schräg in der Hand (Zeigefinger vorn, kleiner Finger hinten),
// so liegen sie parallel zur Stange und alle vier Finger schließen sich gleich um den Griff
export const HAND_ULNAR = 0 * Math.PI / 180;
// So weit winkelt das Handgelenk seitlich ab, damit die Fingerknöchel entlang eines Griffs liegen (Beweglichkeit: Kleinfingerseite ~30–40°, Daumenseite ~15–20°)
const HAND_ULNAR_MAX = 30 * Math.PI / 180, HAND_RADIAL_MAX = 15 * Math.PI / 180;
export const GRIFF_R = 0.016;   // Radius eines Griffs, wenn keiner gemessen werden kann

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RAD = Math.PI / 180;

/* ---------- Rumpf-Rahmen: aus Neigung, Seitneigung und Drehung ---------- */
// Liefert die drei Achsen des Oberkörpers (vor, oben, links) in Weltkoordinaten.
export function rumpfRahmen(r) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((r.neigung || 0) * RAD, (r.drehung || 0) * RAD, -(r.seit || 0) * RAD, 'YXZ'));
  if (r.basis) q.premultiply(r.basis);
  return { oben: V(0, 1, 0).applyQuaternion(q), vor: V(0, 0, 1).applyQuaternion(q), links: V(1, 0, 0).applyQuaternion(q), q };
}

/* ---------- Wirbelsäule ---------- */
// pose.wirbel = { beuge, seit, dreh } in Grad: Brustkorb gegen Becken (beuge + = einrollen, - = überstrecken; seit + = zur linken Seite; dreh + = nach links). pose.rumpf ist dann der Rahmen des Beckens,
// g.R der des Brustkorbs (Schultern, Kopf), g.RB der des Beckens (Hüftgelenke). Ohne pose.wirbel bleibt der Rumpf starr wie bisher: richtig bei allem mit geradem Rücken. Die Biegung verteilt sich gleichmäßig über die Länge
export const wirbelDrehung = (w, anteil = 1) => new THREE.Quaternion().setFromEuler(new THREE.Euler((w.beuge || 0) * anteil * RAD, (w.dreh || 0) * anteil * RAD, -(w.seit || 0) * anteil * RAD, 'YXZ'));
export function wirbelRahmen(RB, w, anteil = 1) {
  const q = RB.q.clone().multiply(wirbelDrehung(w, anteil));
  return { oben: V(0, 1, 0).applyQuaternion(q), vor: V(0, 0, 1).applyQuaternion(q), links: V(1, 0, 0).applyQuaternion(q), q };
}
// Weg vom Becken s Meter die gebogene Achse hinauf
export function wirbelBogen(RB, w, s) {
  const p = V(), n = Math.max(1, Math.ceil(8 * Math.abs(s) / MASS.rumpf)), ds = s / n;
  for (let i = 0; i < n; i++) p.addScaledVector(wirbelRahmen(RB, w, Math.max(0, (i + 0.5) * ds / MASS.rumpf)).oben, ds);
  return p;
}

/* ---------- Zwei-Knochen-IK ---------- */
// Wurzel A, Ziel Z, Längen a/b, Richtung, in die das Mittelgelenk zeigen soll (pol).
export function ik(A, Z, a, b, pol) {
  const d = Z.clone().sub(A);
  let l = d.length();
  const max = (a + b) * 0.9995, min = Math.abs(a - b) + 1e-3;
  const u = l > 1e-6 ? d.clone().divideScalar(l) : V(0, -1, 0);
  l = Math.min(Math.max(l, min), max);
  const cosA = (a * a + l * l - b * b) / (2 * a * l);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  let v = pol.clone().sub(u.clone().multiplyScalar(pol.dot(u)));
  if (v.lengthSq() < 1e-8) v = Math.abs(u.y) < 0.9 ? V(0, 1, 0).sub(u.clone().multiplyScalar(u.y)) : V(0, 0, 1);
  v.normalize();
  const achse = u.clone().cross(v);   // Achse, um die das Gelenk knickt: bleibt auch am gestreckten Arm eindeutig (FigurModell.stelle)
  const M = A.clone().add(u.clone().multiplyScalar(a * cosA)).add(v.multiplyScalar(a * sinA));
  const Ende = A.clone().add(u.multiplyScalar(l));
  return { mitte: M, ende: Ende, achse };
}

// Weich 0…1 und eine ruhige Welle −1…1 aus zwei Sinus ohne gemeinsamen Takt (Atem und kleine Bewegungen)
const glaettung = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
// G17 (10.11., Devin Regel 2: „nichts geht durch den Körper“, Hitbox um den Körper): Rumpf-Hülle aus der echten Haut gemessen (werkzeug/huelle-fit.mjs, stehende Figur).
// Je Höhe u (0 = Becken, 1 = Nacken) eine Ellipse im Rahmen (unten Becken, oben Brustkorb): Halbachse seitlich a, vorn/hinten b, Mitte mz nach vorn (m), je 1 cm kleiner als die Haut
const RUMPF_HUELLE = [[0, 0.141, 0.113, 0.013], [0.17, 0.142, 0.107, 0.036], [0.33, 0.134, 0.093, 0.064], [0.5, 0.184, 0.133, 0.048], [0.67, 0.213, 0.139, 0.039], [0.83, 0.163, 0.121, 0.025], [1, 0.132, 0.083, 0.028]];
export const FAUST_RAD = 0.04;   // halbe Dicke der Faust (m): so weit bleibt die Faustmitte mindestens vor der Hülle
// Liegt p (Faustmitte) in der Rumpf-Hülle plus r? Dann auf die Hülle plus r schieben (in der Ebene der Ellipse, vom Mittelpunkt weg). true = geschoben
export function ausDemRumpf(p, becken, nacken, R, RB, r = FAUST_RAD) {
  const ax = nacken.clone().sub(becken), L = ax.length(); if (L < 1e-4) return false; ax.divideScalar(L);
  const d = p.clone().sub(becken), u = d.dot(ax) / L; if (u < 0 || u > 1) return false;
  let i = 0; while (i < RUMPF_HUELLE.length - 2 && u > RUMPF_HUELLE[i + 1][0]) i++;
  const A = RUMPF_HUELLE[i], B = RUMPF_HUELLE[i + 1], k = (u - A[0]) / (B[0] - A[0]), a = A[1] + (B[1] - A[1]) * k + r, b = A[2] + (B[2] - A[2]) * k + r, mz = A[3] + (B[3] - A[3]) * k;
  const w = glaettung((u - 0.4) / 0.2), li = RB.links.clone().lerp(R.links, w), vo = RB.vor.clone().lerp(R.vor, w);
  li.addScaledVector(ax, -li.dot(ax)).normalize(); vo.addScaledVector(ax, -vo.dot(ax)).addScaledVector(li, -vo.dot(li)).normalize();
  const x = d.dot(li), z = d.dot(vo) - mz, e = (x / a) ** 2 + (z / b) ** 2;
  if (e >= 1) return false;
  const sk = e > 1e-8 ? 1 / Math.sqrt(e) : 0, nx = e > 1e-8 ? x * sk : 0, nz = e > 1e-8 ? z * sk : b;   // liegt er genau in der Mitte: nach vorn
  p.addScaledVector(li, nx - x).addScaledVector(vo, nz - z);
  return true;
}
// G18 (11.11., Devin Regel 2 Runde 2): Körper-Hülle aus der echten Haut für Hand, Unterarm, Faust und Kurzhantel (werkzeug/polar-fit.mjs, stehende Figur): Rumpf (u 0 = Becken … 1 = Nacken)
// und Oberschenkel (u 0 = Hüftgelenk … 1 = Knie, Gesäß unten mit drin). Je Höhe u: Mitte mx (außen bzw. links), mz (vorn) und in 16 Richtungen (22,5°, von außen/links nach vorn) der Abstand der Haut von der Mitte (m)
const HUELLE_RUMPF = [[-0.05,0,0.014,0.145,0.164,0.146,0.122,0.124,0.122,0.146,0.164,0.145,0.147,0.143,0.14,0.124,0.14,0.143,0.147],[0.0333,0,0.015,0.153,0.164,0.154,0.129,0.125,0.129,0.154,0.164,0.153,0.139,0.144,0.14,0.125,0.14,0.144,0.139],[0.1167,0,0.026,0.154,0.157,0.151,0.131,0.126,0.131,0.151,0.157,0.154,0.141,0.145,0.141,0.126,0.141,0.145,0.141],[0.2,0,0.041,0.152,0.154,0.139,0.118,0.113,0.118,0.139,0.154,0.152,0.143,0.136,0.126,0.113,0.126,0.136,0.143],[0.2833,0,0.062,0.148,0.143,0.112,0.105,0.101,0.105,0.112,0.143,0.148,0.147,0.139,0.121,0.102,0.118,0.139,0.147],[0.3667,0,0.059,0.147,0.145,0.133,0.124,0.116,0.124,0.133,0.145,0.147,0.155,0.156,0.141,0.116,0.136,0.156,0.155],[0.45,0,0.05,0.171,0.164,0.162,0.147,0.136,0.147,0.162,0.164,0.171,0.191,0.186,0.165,0.136,0.158,0.186,0.191],[0.5333,0,0.047,0.198,0.177,0.175,0.161,0.147,0.161,0.175,0.177,0.198,0.227,0.222,0.193,0.148,0.171,0.222,0.227],[0.6167,0,0.042,0.215,0.203,0.194,0.166,0.149,0.166,0.194,0.203,0.215,0.239,0.233,0.202,0.151,0.171,0.233,0.239],[0.7,0,0.039,0.218,0.204,0.198,0.169,0.147,0.169,0.198,0.204,0.218,0.238,0.231,0.199,0.149,0.172,0.231,0.238],[0.7833,0,0.032,0.195,0.168,0.183,0.158,0.14,0.158,0.183,0.168,0.195,0.222,0.219,0.187,0.142,0.166,0.219,0.222],[0.8667,0,0.02,0.182,0.163,0.163,0.142,0.119,0.142,0.163,0.163,0.182,0.202,0.203,0.174,0.123,0.145,0.203,0.202],[0.95,-0.005,0.013,0.144,0.148,0.139,0.115,0.092,0.112,0.133,0.139,0.144,0.149,0.148,0.124,0.098,0.113,0.146,0.158],[1.0333,0,0.033,0.123,0.089,0.069,0.074,0.088,0.074,0.069,0.089,0.123,0.135,0.125,0.107,0.088,0.104,0.125,0.135]];
const HUELLE_BEIN = [[-0.1,-0.008,-0.018,0.05,0.07,0.1,0.11,0.055,0.027,0.014,0.007,0.003,0.053,0.102,0.103,0.096,0.083,0.067,0.051],[0,-0.01,-0.003,0.065,0.082,0.107,0.111,0.112,0.056,0.028,0.014,0.007,0.056,0.105,0.116,0.112,0.099,0.081,0.063],[0.1,-0.013,0.002,0.08,0.097,0.11,0.11,0.113,0.132,0.131,0.065,0.08,0.094,0.104,0.117,0.115,0.101,0.082,0.077],[0.2,-0.014,0.013,0.092,0.102,0.106,0.103,0.106,0.113,0.117,0.104,0.092,0.099,0.106,0.108,0.106,0.101,0.099,0.095],[0.3,-0.013,0.011,0.098,0.105,0.107,0.106,0.108,0.114,0.115,0.108,0.098,0.099,0.107,0.11,0.108,0.109,0.108,0.103],[0.4,-0.012,0.008,0.1,0.107,0.109,0.109,0.109,0.11,0.116,0.11,0.099,0.096,0.105,0.108,0.109,0.112,0.11,0.106],[0.5,-0.011,0.006,0.1,0.108,0.11,0.11,0.108,0.102,0.112,0.107,0.099,0.091,0.099,0.105,0.108,0.113,0.109,0.105],[0.6,-0.007,0.003,0.095,0.103,0.108,0.107,0.106,0.102,0.1,0.099,0.095,0.09,0.094,0.101,0.106,0.109,0.104,0.1],[0.7,-0.003,0.001,0.088,0.095,0.104,0.104,0.103,0.096,0.093,0.089,0.088,0.084,0.085,0.096,0.103,0.106,0.101,0.093],[0.8,0,-0.001,0.079,0.088,0.096,0.095,0.094,0.089,0.087,0.082,0.08,0.076,0.079,0.085,0.094,0.099,0.096,0.082],[0.9,0.001,-0.004,0.072,0.075,0.083,0.085,0.082,0.082,0.085,0.074,0.072,0.069,0.069,0.076,0.082,0.088,0.087,0.078],[1,0.003,-0.009,0.063,0.064,0.07,0.079,0.082,0.08,0.068,0.063,0.063,0.061,0.062,0.07,0.082,0.081,0.077,0.073]];
// Formen der Hülle für die Gelenke g (gelenke()): { O, ax, L, tab, rahmen(u) -> [aussen/links, vorn] }
export function huellFormen(g, mitRumpf, mitBeinen = true) {
  const f = [];
  if (mitRumpf) {
    const ax = g.nacken.clone().sub(g.becken), L = ax.length();
    if (L > 1e-4) { ax.divideScalar(L); f.push({ O: g.becken, ax, L, tab: HUELLE_RUMPF, rahmen: (u) => { const w = glaettung((u - 0.4) / 0.2), li = g.RB.links.clone().lerp(g.R.links, w), vo = g.RB.vor.clone().lerp(g.R.vor, w); li.addScaledVector(ax, -li.dot(ax)).normalize(); vo.addScaledVector(ax, -vo.dot(ax)).addScaledVector(li, -vo.dot(li)).normalize(); return [li, vo]; } }); }
  }
  for (const [s, sg] of mitBeinen ? [['l', 1], ['r', -1]] : []) {
    if (!g.knie[s] || !g.huefte[s]) continue;
    const ax = g.knie[s].clone().sub(g.huefte[s]), L = ax.length(); if (L < 1e-4) continue; ax.divideScalar(L);
    const bl = g.knoechel[s].clone().sub(g.huefte[s]).normalize(), kn = g.knie[s].clone().sub(g.huefte[s]); kn.addScaledVector(bl, -kn.dot(bl));
    let vo = kn.length() > 0.01 ? kn : g.zehe[s] && g.ferse[s] ? g.zehe[s].clone().sub(g.ferse[s]) : g.R.vor.clone();
    vo = vo.clone().addScaledVector(ax, -vo.dot(ax)); if (vo.lengthSq() < 1e-8) vo = g.R.vor.clone().addScaledVector(ax, -g.R.vor.dot(ax)); vo.normalize();
    const aus = ax.clone().cross(vo).multiplyScalar(-sg).normalize();
    f.push({ O: g.huefte[s], ax, L, tab: HUELLE_BEIN, rahmen: () => [aus, vo] });
  }
  return f;
}
// Lage von p zu einer Form (plus r): null außerhalb der Höhe; sonst e (< 1 = innen), d (Verschiebung auf die Hülle plus r, vom Mittelpunkt aus), n (Außennormale), tiefe (innen: |d|, sonst 0)
const H_NA = 16, H_DPHI = 2 * Math.PI / H_NA;
function formLage(F, p, r) {
  const d0 = p.clone().sub(F.O), u = d0.dot(F.ax) / F.L, T = F.tab;
  if (u < T[0][0] || u > T[T.length - 1][0]) return null;
  let i = 0; while (i < T.length - 2 && u > T[i + 1][0]) i++;
  const A = T[i], B = T[i + 1], k = (u - A[0]) / (B[0] - A[0]), w = (j) => A[j] + (B[j] - A[j]) * k, [li, vo] = F.rahmen(u);
  const x = d0.dot(li) - w(1), z = d0.dot(vo) - w(2), rho = Math.hypot(x, z);
  let phi = Math.atan2(z, x); if (phi < 0) phi += 2 * Math.PI;
  const fa = phi / H_DPHI, a0 = Math.floor(fa) % H_NA, a1 = (a0 + 1) % H_NA, ka = fa - Math.floor(fa), R0 = w(3 + a0), R1 = w(3 + a1), Rr = R0 + (R1 - R0) * ka + r;
  const er = rho > 1e-6 ? li.clone().multiplyScalar(x / rho).addScaledVector(vo, z / rho) : vo.clone(), et = li.clone().multiplyScalar(-er.dot(vo)).addScaledVector(vo, er.dot(li));
  const n = er.clone().addScaledVector(et, -((R1 - R0) / H_DPHI) / Math.max(Rr, 0.02)).normalize(), e = (rho / Math.max(Rr, 1e-4)) ** 2;
  return { e, d: er.clone().multiplyScalar(Rr - rho), n, tiefe: e < 1 ? Rr - rho : 0, F, u };
}
// Tiefste Lage von p (plus r) in der Hülle (Oberschenkel, mit Rumpf auf Wunsch): { tiefe, d, n, F } oder null (überall draußen)
export function koerperTiefe(g, p, r, mitRumpf = true, mitBeinen = true) {
  let best = null;
  for (const F of huellFormen(g, mitRumpf, mitBeinen)) { const h = formLage(F, p, r); if (h && h.e < 1 && (!best || h.tiefe > best.tiefe)) best = h; }
  return best;
}
// Freie Hand, die in Oberschenkel oder Rumpf steckt (Hand auf der Hüfte, auf dem Oberschenkel): Handfläche liegt flach auf der Haut. Die Mitte der Handfläche bleibt, wo die Vorlage sie
// hinlegt, nur auf der Haut; der Handrücken zeigt von ihr weg, die Finger liegen in der Fläche (Richtung wie zuvor). setze(W, n): Handgelenk W, Normale n. false = steckt nicht drin
const HAND_HALB = 0.012, HAND_GELENK = 0.048;   // halbe Dicke von Fingern und Handfläche; Handgelenk über der Haut (m; flache Hand im Modell: Handfläche 4,4-4,9 cm unter dem Handgelenk, gemessen)
function handAnHaut(g, s, setze) {
  const W0 = g.handgelenk[s], fl = g.flach[s], nk = (fl ? fl : g.handRuecken[s]).clone().normalize();
  let ak = g.handFinger[s].clone(); if (fl) { ak.addScaledVector(nk, -ak.dot(nk)); if (ak.lengthSq() < 1e-6) ak = g.R.oben.clone().addScaledVector(nk, -g.R.oben.dot(nk)); } ak.normalize();
  // Auflage: die Mitte der Hand bleibt, wo die Vorlage sie hinlegt (Faustmitte; flach: 5 cm vor dem Handgelenk), nur auf der Haut. Die Ebene der Hand folgt der Haut unter ihr
  // (Normalen an Handballen, Mitte, Fingern und beiden Rändern gemittelt, zweimal), dann sinkt bzw. hebt sich die Hand entlang der Normale, bis sie die Haut gerade berührt
  const formen = huellFormen(g, true), P = fl ? W0.clone().addScaledVector(ak, 0.05) : g.hand[s].clone();
  // Haut als weiche Mischung aller Formen (an der Hüfte treffen Rumpf und Oberschenkel zusammen): Gewicht nach dem Abstand zur nächsten Form (5 cm), an den Enden einer Form weich auslaufend.
  // So springt die Hand nicht, wenn eine andere Form die nächste wird. Ergebnis: Verschiebung auf die Haut d, Normale n, Abstand sd (+ draußen)
  const haut = (q, r = 0) => {
    const L = []; let smin = Infinity;
    for (const F of formen) { const h = formLage(F, q, r); if (!h) continue; const T = F.tab, rand = glaettung((h.u - T[0][0]) / 0.06) * glaettung((T[T.length - 1][0] - h.u) / 0.06); h.sd = (h.e < 1 ? -h.tiefe : h.d.length()); h.se = h.sd + (1 - rand) * 0.05; h.rand = rand; L.push(h); smin = Math.min(smin, h.se); }
    const d = V(), n = V(); let ws = 0, sd = 0;
    for (const h of L) { const w = h.rand * glaettung(1 - (h.se - smin) / 0.05); if (w <= 0) continue; d.addScaledVector(h.d, w); n.addScaledVector(h.n, w); sd += h.sd * w; ws += w; }
    return ws > 1e-6 && n.lengthSq() > 1e-10 ? { d: d.divideScalar(ws), n: n.normalize(), sd: sd / ws } : null;
  };
  const h0 = haut(P); if (!h0) return false;
  const C = P.clone().add(h0.d), n = h0.n.clone();
  const inEbene = (v) => { const w = v.clone().addScaledVector(n, -v.dot(n)), fb = g.R.oben.clone().negate().addScaledVector(n, g.R.oben.dot(n)); w.addScaledVector(fb, 1 - glaettung(w.length() / 0.4)); return w.lengthSq() > 1e-10 ? w.normalize() : fb.normalize(); };   // Finger in der Fläche; zeigen sie fast senkrecht zur Haut, weich Richtung Füße
  // Richtung der Finger: wie der Unterarm (Ellbogen → Handgelenk), dazu etwas Richtung Füße (der Unterarm kommt oft fast senkrecht auf die Haut: allein drehten die Finger dann schnell; die Fingerrichtung der freien Hand sprang bis 55°)
  const vRef = g.handgelenk[s].clone().sub(g.ellbogen[s]).normalize().addScaledVector(g.R.oben, -0.6);
  let t = inEbene(vRef);
  for (let k = 0; k < 2; k++) { const m = V(), qq = t.clone().cross(n); for (const [x, y] of [[-0.04, 0], [0, 0], [0.05, 0], [0.08, 0], [0.02, 0.04], [0.02, -0.04]]) { const h = haut(C.clone().addScaledVector(t, x).addScaledVector(qq, y)); if (h) m.add(h.n); } if (m.lengthSq() > 1e-8) n.copy(m.normalize()); t = inEbene(vRef); }
  const W = C.clone().addScaledVector(n, HAND_GELENK).addScaledVector(t, -0.06);
  // Proben der flachen Hand: Handgelenk (2,5 cm) und Handfläche/Finger in der Fläche; Abstand zur Haut mit Vorzeichen (+ draußen). Die Hand rückt um den kleinsten Abstand an die Haut heran (bzw. heraus)
  const abstand = (q, r) => { const h = haut(q, r); return !h ? 1 : h.sd; };
  for (let k = 0; k < 4; k++) {
    let dmin = abstand(W, 0.025);
    const qq = t.clone().cross(n);
    for (const [x, y] of [[0.02, 0], [0.06, 0], [0.1, 0], [0.14, 0], [0.06, 0.05], [0.06, -0.05], [0.12, 0.05], [0.12, -0.05], [0.12, 0.09], [0.12, -0.09]]) dmin = Math.min(dmin, abstand(W.clone().addScaledVector(n, -(HAND_GELENK - HAND_HALB)).addScaledVector(t, x).addScaledVector(qq, y), HAND_HALB));
    if (Math.abs(dmin) < 0.002 || dmin > 0.5) break;
    W.addScaledVector(n, -dmin * (dmin < 0 ? 1.1 : 1));
  }
  g.flachFinger = Object.assign({}, g.flachFinger, { [s]: t });   // die Finger liegen genau so in der Fläche, wie oben geprüft (figur-modell.js: flachFinger)
  setze(W, n);
  return true;
}
// G17: Lage des Unterschenkels: ks = wohin die Kniescheibe zeigt (senkrecht zum Schienbein), schien = Knie → Knöchel (Einheitsvektoren); null, wenn nicht bestimmbar
export function kniescheibe(huefte, knie, knoechel, kpol) {
  const schien = knoechel.clone().sub(knie).normalize(), bl = knoechel.clone().sub(huefte).normalize();
  let ks = knie.clone().sub(huefte); ks.addScaledVector(bl, -ks.dot(bl));
  if (ks.length() < 0.01) ks = kpol.clone();
  ks.addScaledVector(schien, -ks.dot(schien));
  return ks.lengthSq() > 1e-8 ? { ks: ks.normalize(), schien } : null;
}
const welle = (z, f, p) => 0.65 * Math.sin(z * f + p) + 0.35 * Math.sin(z * f * 1.73 + p * 2.3);
const grenze = (v, a, b) => Math.max(a, Math.min(b, v));
// Pol am (fast) gestreckten Arm oder Bein (G13, 9.11.): Liegt Ellbogen oder Knie fast auf der Linie Wurzel–Ziel, schrumpft der Anteil des Pols senkrecht zu dieser Linie gegen null (viele Vorlagen setzen
// den Pol als „geplanter Ellbogen minus Mitte der Linie Schulter–Hand“), und seine Richtung wird Zufall: Ellbogenachse, Oberarm und Unterarm drehten sich in einem Bild um bis zu 160° (Kickback) oder in
// wenigen Bildern um 90° (Trizepsstrecker, Trizepsdrücken). Darum geht der Pol dort weich in die Haltrichtung ref über (senkrecht zur Linie): ab 2 cm Anteil senkrecht bleibt er, wie er ist (bit-genau), darunter
// wird er überblendet, unter 4 mm gilt nur ref. Liegt der Pol auf der Gegenseite von ref (Rückwärtsknicken: die Vorlage will über die Streckung hinaus), zählt er bis 3,5 cm nicht. Liefert einen Pol, dessen Anteil
// senkrecht zur Linie die neue Richtung hat; u = Richtung Wurzel → Ziel
const POL_NAH = 0.004, POL_FERN = 0.02, POL_GEGEN = 0.025, POL_UEBER = 0.035;
export function polStabil(pol, u, ref) {
  u = u.clone().normalize();   // Richtung Wurzel → Ziel, auch wenn der Aufrufer sie nicht normiert hat
  const sp = pol.clone().sub(u.clone().multiplyScalar(pol.dot(u))), s = sp.length();
  if (s >= POL_UEBER) return pol;
  const r = ref.clone().sub(u.clone().multiplyScalar(ref.dot(u))), rl = r.length(), quer = rl / (ref.length() || 1);
  if (quer < 0.15) return pol;   // die Haltrichtung liegt selbst fast in der Linie: sie hilft nicht
  r.divideScalar(rl);
  const c = s > 1e-9 ? sp.dot(r) / s : 1, gegen = glaettung(-c);
  const wNah = 1 - glaettung((s - POL_NAH) / (POL_FERN - POL_NAH)), wGegen = 1 - glaettung((s - POL_GEGEN) / (POL_UEBER - POL_GEGEN));
  const w = (wNah + (wGegen - wNah) * gegen) * glaettung((quer - 0.15) / 0.25);
  if (w <= 0) return pol;
  const v = s > 1e-9 ? sp.divideScalar(s).multiplyScalar(1 - w).addScaledVector(r, w) : r.clone();
  if (v.lengthSq() < 1e-8) v.copy(r);
  return v.normalize().multiplyScalar(Math.max(s, 0.05));
}
// Gelenkgrenzen des Arms (Devin, 2.11.: „nicht … komplett 360 Grad drehen … nur 180 Grad … nicht hinter den Rücken … nur vorne“). Schulter: wie weit der Oberarm hinter die Körperebene darf, je nach seiner
// Höhe y im Rumpf (-1 hängt, 0 waagerecht, 1 über Kopf): unten 70° (Rudern, Dips), waagerecht 45°, über Kopf 12°. Unterarm: rund 180° insgesamt, also höchstens 100° zu jeder Seite der neutralen Lage
const hinterGrenze = (y) => (y < 0 ? 70 - 25 * glaettung(1 + y / 0.5) : 45 - 33 * Math.min(1, y / 0.9)) * RAD;
export const UNTERARM_MAX = 100 * RAD;
// Feder: ein Punkt läuft einem anderen mit Verzögerung nach und schwingt aus (Stoff, Stange). Liefert die Abweichung, höchstens max
class Feder {
  constructor(hz, daempfung, max) { this.w = 2 * Math.PI * hz; this.d = daempfung; this.max = max; this.p = null; this.v = V(); this.ab = V(); }
  schritt(punkt, dt) {
    if (!this.p) { this.p = punkt.clone(); return this.ab.set(0, 0, 0); }
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, ww = this.w * this.w, dd = 2 * this.d * this.w;
    for (let i = 0; i < n; i++) {
      this.v.x += (ww * (punkt.x - this.p.x) - dd * this.v.x) * h; this.v.y += (ww * (punkt.y - this.p.y) - dd * this.v.y) * h; this.v.z += (ww * (punkt.z - this.p.z) - dd * this.v.z) * h;
      this.p.addScaledVector(this.v, h);
    }
    return this.ab.copy(this.p).sub(punkt).clampLength(0, this.max);
  }
}
// Arbeitet nur eine Seite (einarmig, einbeinig)? Dann spannt die andere nur wenig an
const seitenAnteil = (g0, g1) => {
  const weg = (s) => g0.hand[s].distanceTo(g1.hand[s]) + g0.knie[s].distanceTo(g1.knie[s]) + g0.knoechel[s].distanceTo(g1.knoechel[s]);
  const l = weg('l'), r = weg('r');
  return l > 2.5 * r + 0.03 ? [1, 0.25] : r > 2.5 * l + 0.03 ? [0.25, 1] : [1, 1];
};
// Kommen Hand, Griff oder Stange an die Brust (Bankdrücken unten, Goblet), wölbt sie sich dort nicht: voll eingeatmet ginge sie sonst bis 1,8 cm tiefer in die
// Stange (Messung 2.11.). Maß ist der Abstand von Händen und Griffmitte zum Brustbein: bis 14 cm flach, ab 22 cm voll
const brustFrei = (g) => {
  const C = g.brust.clone().addScaledVector(g.R.vor, 0.11).addScaledVector(g.R.oben, -0.1), l = g.hand.l, r = g.hand.r;
  return glaettung((Math.min(l.distanceTo(C), r.distanceTo(C), l.clone().add(r).multiplyScalar(0.5).distanceTo(C)) - 0.14) / 0.08);
};

/* ---------- Pose → Gelenkpunkte ---------- */
// schulterMit { l, r } (0…1, Stapel 06): Anteil, um den sich der Schultergürtel mit dem gehobenen Oberarm hebt (ohne Angabe 1)
// pose: { becken: Vector3, rumpf: {neigung, seit, drehung, basis?}, kopf: {neigung},
//         hand: {l: V, r: V} (Mitte der Faust = wo Stange/Hantel sitzt), ellbogenPol: {l, r}, handflaeche: {l, r} (Richtung, in die die Handfläche zeigt),
//         flach: {l: V, r: V} (Hand liegt flach auf einer Fläche, V = Richtung von der Fläche weg; hand = Handgelenk),
//         greift: {l, r} (Ziel tiefer als HAND_BODEN, trotzdem greifen statt flach aufstützen, z. B. Hantel vom Boden),
//         unterarm: {l, r} (Drehung des Unterarms in Bogenmaß statt handflaeche; nur im Ablauf davor),
//         fuss: {l: V, r: V}, kniePol: {l, r}, fussRicht: {l, r} (Vektor), zehen: {l, r} (Grad, Fersenhub), beinGerade (Beine bleiben gestreckt), kopfBleibt (schulterHub hebt den Kopf nicht mit), schulterVor (m, Schulterblatt gleitet um den Brustkorb) }
// g.hand = Faustmitte (Geräte hängen dort), g.handgelenk = Handgelenk (dort beginnt die Hand des Körpers)
// Griffe einer Kurzhantel in beiden Händen (Devin, 3.11.: „schwebt einfach nur zwischen den Händen … dass die sich aufeinander treffen und die Hantel wirklich perfekt halten“, dann: „Hände aufeinander“).
// C = Mitte der Hantel, U = Achse zum oberen Kopf, vor = vom Körper weg, li = links der Figur. Ergebnis: Ziele der Hände und Lage der Hände (kelch) für gelenke(); kelch.lage: die Lage der Hantel dazu
// Kelchgriff: Die Handflächen liegen von unten am oberen Kopf, die linke direkt darunter, die rechte unter ihr. Die Finger gehen vor dem Griff zur anderen Seite und liegen dort aufeinander, die Spitzen der oberen gehen vorn am Kopf hoch, die Daumen liegen seitlich am Kopf
// innen: Arme über dem Kopf. Die Finger gehen vom Körper weg nach hinten, die Daumen liegen zur Mitte hin um den Griff
export const KELCH_MASS = { hoehe: 0.085, x: 0.068, z: 0.03, dick: 0.015, gamma: 55, wolb: 8, kipp: -5, schwer: 1, kante: 30, unten: { hoehe: 0.071, kipp: 6 }, innen: { hoehe: 0.072, x: 0.089, z: 0, dick: 0.015, gamma: 55, wolb: 15, schwer: 1.25 } };
// Haken: Die Arme hängen, die Handflächen liegen links und rechts am oberen Kopf, die Finger gehen unter ihm durch
export const HAKEN_MASS = { hoehe: 0.105, x: 0.082, z: 0, dick: 0.015, neig: 8, kante: 0.018 };
const KELCH_HAND = 0.06;   // Mitte der Handfläche vom Handgelenk aus
const griffAchsen = (U, vor, li) => { const v = vor.clone().addScaledVector(U, -vor.dot(U)).normalize(); return { v, lk: li ? li.clone().addScaledVector(U, -li.dot(U)).normalize() : U.clone().cross(v).normalize() }; };
const faustBei = (mitte, F, nk) => Object.assign(mitte.addScaledVector(nk, -MASS.griffTief).addScaledVector(F, MASS.griff - KELCH_HAND), { genau: true });
export function kelchGriff(C, U, vor, li = null, innen = false) {
  const m0 = innen ? KELCH_MASS.innen : KELCH_MASS, { v, lk } = griffAchsen(U, vor, li), hand = {}, kelch = {};
  for (const [s, sg] of [['l', 1], ['r', -1]]) {
    const m = !innen && s === 'r' ? Object.assign({}, m0, m0.unten) : m0, w = m.gamma * RAD, ro = m.wolb * RAD, kp = (m.kipp || 0) * RAD;
    const F0 = v.clone().multiplyScalar(Math.cos(w)).addScaledVector(lk, -sg * Math.sin(w)), T = U.clone().cross(F0).multiplyScalar(sg);
    const F = F0.clone().multiplyScalar(Math.cos(kp)).addScaledVector(U, -Math.sin(kp));   // kipp: die Finger gehen nach unten
    const nk = U.clone().multiplyScalar(-Math.cos(kp)).addScaledVector(F0, -Math.sin(kp)).multiplyScalar(Math.cos(ro)).addScaledVector(T, innen ? -Math.sin(ro) : Math.sin(ro));   // Handrücken: nach unten und etwas außen, die Hand wölbt sich um den Kopf
    const mitte = U.clone().multiplyScalar(m.hoehe).addScaledVector(lk, sg * m.x).addScaledVector(v, m.z).addScaledVector(nk, m.dick);
    hand[s] = faustBei(C.clone().add(mitte), F, nk);
    kelch[s] = { finger: F, ruecken: nk, innen, mitte };
  }
  kelch.lage = { C: C.clone(), U: U.clone(), vor: v, li: lk, innen, schwer: m0.schwer };
  return { hand, kelch };
}
export function hakenGriff(C, U, vor, li = null, schwer = 1) {
  const m = HAKEN_MASS, { v, lk } = griffAchsen(U, vor, li), a = m.neig * RAD, hand = {}, kelch = {};
  for (const [s, sg] of [['l', 1], ['r', -1]]) {
    const F = U.clone().multiplyScalar(-Math.cos(a)).addScaledVector(lk, -sg * Math.sin(a)), nk = lk.clone().multiplyScalar(sg * Math.cos(a)).addScaledVector(U, -Math.sin(a));
    const mitte = U.clone().multiplyScalar(m.hoehe).addScaledVector(lk, sg * (m.x + (schwer - 1) * 0.059)).addScaledVector(v, m.z).addScaledVector(nk, m.dick);   // schwere Hantel: Kopf breiter (Fläche zu Fläche)
    hand[s] = faustBei(C.clone().add(mitte), F, nk);
    kelch[s] = { finger: F, ruecken: nk, innen: false, w: 0, mitte };
  }
  kelch.lage = { C: C.clone(), U: U.clone(), vor: v, li: lk, innen: false, schwer };
  return { hand, kelch };
}
// Vom Haken (k 0) in den Kelchgriff (k 1): die Hand rollt um die Kante des Kopfs unter ihn und bleibt dabei an der Hantel
const griffRahmen = (f) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f.finger, f.ruecken, f.finger.clone().cross(f.ruecken)));
export function griffBei(k, C, U, vor, li = null, innen = false, schwer = innen ? KELCH_MASS.innen.schwer : KELCH_MASS.schwer) {
  if (k >= 1) return kelchGriff(C, U, vor, li, innen);
  if (k <= 0) return hakenGriff(C, U, vor, li, schwer);
  const a = hakenGriff(C, U, vor, li, schwer), b = kelchGriff(C, U, vor, li, innen), hand = {}, kelch = {};
  for (const s of ['l', 'r']) {
    const q = griffRahmen(a.kelch[s]).slerp(griffRahmen(b.kelch[s]), k), F = V(1, 0, 0).applyQuaternion(q), nk = V(0, 1, 0).applyQuaternion(q);
    const mitte = a.kelch[s].mitte.clone().lerp(b.kelch[s].mitte, k).addScaledVector(nk, HAKEN_MASS.kante * Math.sin(Math.PI * k));
    hand[s] = faustBei(C.clone().add(mitte), F, nk);
    kelch[s] = { finger: F, ruecken: nk, innen, w: innen ? -k : k, mitte };
  }
  kelch.lage = b.kelch.lage;
  return { hand, kelch };
}

export function gelenke(pose) {
  const m = MASS;
  const RB = rumpfRahmen(pose.rumpf || {}), wb = pose.wirbel || null, R = wb ? wirbelRahmen(RB, wb) : RB;
  const becken = pose.becken.clone();
  const brust = wb ? becken.clone().add(wirbelBogen(RB, wb, m.rumpf)) : becken.clone().add(R.oben.clone().multiplyScalar(m.rumpf));
  const kq = new THREE.Quaternion().setFromAxisAngle(R.links, ((pose.kopf && pose.kopf.neigung) || 0) * RAD);
  // Nacken-Übungen (18.11.2026): kopf.seit (Grad, + = Ohr zur linken Schulter), kopf.hals (0…1: so viel der Kopfbewegung macht der Hals mit, statt nur am Kopfgelenk zu drehen),
  // kopf.zurueck (m, Kinn zurückziehen: der Kopf gleitet waagerecht nach hinten). Ohne diese Angaben bleibt alles wie bisher
  if (pose.kopf && pose.kopf.seit) kq.premultiply(new THREE.Quaternion().setFromAxisAngle(R.vor, -pose.kopf.seit * RAD));
  if (pose.kopf && pose.kopf.dreh) kq.premultiply(new THREE.Quaternion().setFromAxisAngle(R.oben, pose.kopf.dreh * RAD));
  const nacken = pose.kopf && (pose.kopf.hals || pose.kopf.zurueck)
    ? brust.clone().add(R.oben.clone().applyQuaternion(new THREE.Quaternion().slerp(kq, pose.kopf.hals || 0)).multiplyScalar(m.hals)).addScaledVector(R.vor, -(pose.kopf.zurueck || 0))
    : brust.clone().add(R.oben.clone().multiplyScalar(m.hals));
  const kopfRicht = R.oben.clone().applyQuaternion(kq);
  const kopf = nacken.clone().add(kopfRicht.multiplyScalar(m.kopf + 0.03));
  // schulterHub (m): Schultern hochziehen (Shrugs), Schultergelenke wandern entlang der Rumpfachse
  const hubS = pose.schulterHub || 0;
  const schulter = {
    l: brust.clone().add(R.links.clone().multiplyScalar(m.schulterBreite)).sub(R.oben.clone().multiplyScalar(0.03 - hubS)),
    r: brust.clone().add(R.links.clone().multiplyScalar(-m.schulterBreite)).sub(R.oben.clone().multiplyScalar(0.03 - hubS))
  };
  const schulterBasis = { l: schulter.l.clone(), r: schulter.r.clone() };   // vor dem Mitdrehen des Schultergürtels (Maß für die Rumpfhöhe)
  // schulterVor (m): Das Schulterblatt gleitet um den Brustkorb, die Schultergelenke wandern entlang R.vor: + vor (auseinander), − zurück (zusammen). Nur für Übungen, die allein daraus bestehen (Schulterblatt-Liegestütz). Ohne Angabe ändert sich nichts
  const vorS = pose.schulterVor || 0;
  if (vorS) { schulter.l.addScaledVector(R.vor, vorS); schulter.r.addScaledVector(R.vor, vorS); }
  if (pose.kopfBleibt) { schulterBasis.l.addScaledVector(R.oben, -hubS); schulterBasis.r.addScaledVector(R.oben, -hubS); }   // Shrugs: der Hub hebt nur den Schultergürtel, sonst streckt er den ganzen Rumpf und der Kopf geht mit
  const huefte = {
    l: becken.clone().add(RB.links.clone().multiplyScalar(m.hueftBreite)).sub(RB.oben.clone().multiplyScalar(0.02)),
    r: becken.clone().add(RB.links.clone().multiplyScalar(-m.hueftBreite)).sub(RB.oben.clone().multiplyScalar(0.02))
  };
  // Schultergürtel geht mit (Devin, 2.11.: „dass die Schultern nicht ausgekugelt werden, wenn sie in der höheren Position gehen … Lat-Pull-Down, generell Übungen, wo die gestreckt
  // sind“): zeigt der Oberarm über die Waagerechte, hebt sich das Schlüsselbein um sein Ende am Brustbein (Oberarm ganz oben 28°, das Schultergelenk steigt um 8 cm, wie beim Menschen).
  // Sonst liegt der ganze Winkel im Schultergelenk und die Haut knickt dort zusammen (FigurModell.stelle dreht den Schlüsselbein-Knochen genauso). Maß ist der Oberarm, nicht die Hand:
  // Hände oben mit Ellbogen unten (Schulterdrücken unten, Polster auf den Schultern) heben nichts. Der Arm bleibt so lang, wie die Vorlage ihn will: eine freie Hand geht mit;
  // hängt oder stützt die Hand fest (Klimmzug, Handstand), sinkt stattdessen der Körper. Im Ablauf davor (fest.ablauf) sind Hände und Körper schon so gerechnet
  // Haltrichtung des Ellbogens (G13, 9.11.): wohin er zeigt, wenn der Pol der Vorlage am gestreckten Arm nichts mehr sagt (polStabil): pose.ellbogenHalt der Vorlage, sonst die Standardrichtung (hinten, leicht außen)
  const polHalt = (s, sg) => (pose.ellbogenHalt && pose.ellbogenHalt[s]) || R.vor.clone().multiplyScalar(-1).add(R.links.clone().multiplyScalar(0.4 * sg));
  const schulterDreh = {}, sink = V(), imAblauf = !!(pose.fest && pose.fest.ablauf);
  let sinkN = 0;
  for (const s of ['l', 'r']) {
    const sg = s === 'l' ? 1 : -1, ziel = pose.hand && pose.hand[s];
    if (!ziel) continue;
    const pol = (pose.ellbogenPol && pose.ellbogenPol[s]) || R.vor.clone().multiplyScalar(-1).add(R.links.clone().multiplyScalar(0.4 * sg));
    const oa = ik(schulter[s], ziel, m.oberarm, m.unterarm + 0.8 * m.griff, polStabil(pol, ziel.clone().sub(schulter[s]), polHalt(s, sg))).mitte.sub(schulter[s]).normalize();
    const mitS = pose.schulterMit && pose.schulterMit[s] != null ? pose.schulterMit[s] : 1;   // Stapel 06 (20.11.): so viel hebt sich der Schultergürtel mit (Dehnungen: Schulter bleibt tief)
    const u = Math.max(0, Math.min(1, (oa.dot(R.oben) - 0.2) / 0.75)), winkel = 28 * RAD * u * u * (3 - 2 * u) * mitS;
    if (winkel < 0.003) continue;
    const seite = R.links.clone().multiplyScalar(sg), q = new THREE.Quaternion().setFromAxisAngle(seite.clone().cross(R.oben).normalize(), winkel);
    const punkt = brust.clone().addScaledVector(R.links, sg * 0.035).addScaledVector(R.oben, 0.009 + hubS);
    const weg = schulter[s].clone().sub(punkt).applyQuaternion(q).add(punkt).sub(schulter[s]);
    const fest = imAblauf || !!(pose.fest && pose.fest[s]) || !!(pose.flach && pose.flach[s]) || (ziel.y < HAND_BODEN && !(pose.greift && pose.greift[s]));
    schulterDreh[s] = { q, punkt, weg, fest };
    if (fest && !imAblauf) { sink.add(weg); sinkN++; }
  }
  if (sinkN) {
    sink.divideScalar(sinkN);
    for (const p of [becken, brust, nacken, kopf, schulter.l, schulter.r, huefte.l, huefte.r, schulterBasis.l, schulterBasis.r]) p.sub(sink);
    for (const d of Object.values(schulterDreh)) d.punkt.sub(sink);
  }
  // Nacken (18.11.2026): wie weit Kinn-zurück und Hals-mitbiegen den Kopf versetzen; der echte Körper (figur-modell.js) setzt den Kopf sonst fest auf den Hals
  const kopfVersatz = pose.kopf && (pose.kopf.hals || pose.kopf.zurueck) ? nacken.clone().sub(brust).addScaledVector(R.oben, -m.hals) : null;
  const out = { kopfVersatz, handHaut: pose.handHaut || null, handHautW: pose.handHautW || null, drehGlatt: !!pose.drehGlatt, flachFinger: pose.flachFinger || null, flachW: pose.flachW || null, flachN: pose.flachN || null, atem: pose.atem || 0, spann: pose.spann || 0, mimik: pose.mimik || null, griffZu: pose.griffZu || null, handAuf: pose.handAuf || null, kelchW: Object.assign({}, pose.kelchW), haken: pose.haken || false, schulterHub: hubS, schulterVor: vorS, schulterBasis, schulterDreh, R, RB, wirbel: wb, becken, brust, nacken, kopf, kopfQ: kq.clone().multiply(R.q), schulter, huefte, ellbogen: {}, ellbogenAchse: {}, hand: {}, handZiel: {}, handgelenk: {}, flach: {}, haelt: {}, faust: pose.faust || {}, handAchse: {}, handRuecken: {}, handKnick: {}, handFinger: {}, handMitte: {}, knie: {}, knoechel: {}, fussZiel: {}, zehe: {}, ballen: {}, ferse: {}, sohleN: {} };
  for (const s of ['l', 'r']) {
    const sg = s === 'l' ? 1 : -1;
    // Arme: Ellbogen zeigt standardmäßig nach hinten-außen
    const hz = ((pose.hand && pose.hand[s]) || schulter[s].clone().add(V(0.05 * sg, -(m.oberarm + m.unterarm + m.griff) * 0.98, 0))).clone();
    const sd = schulterDreh[s];
    if (sd) {
      schulter[s] = schulter[s].clone().sub(sd.punkt).applyQuaternion(sd.q).add(sd.punkt);
      if (!sd.fest) hz.add(sd.weg);   // freie Hand geht mit der Schulter mit: der Arm bleibt so lang, wie die Vorlage ihn will (bei festem Griff sinkt stattdessen der Körper, oben)
      if (!sd.fest && pose.griffRollt) {
        // Griff rollt am Boden (Rollout): bleibt in seiner Höhe und rollt so weit, dass der Arm so lang bleibt
        const lang = hz.distanceTo(schulter[s]), dy = pose.hand[s].y - schulter[s].y, seit = hz.clone().sub(schulter[s]).setY(0).normalize();
        hz.copy(schulter[s]).addScaledVector(seit, Math.sqrt(Math.max(0, lang * lang - dy * dy))).setY(pose.hand[s].y);
      }
    }
    const epol = (pose.ellbogenPol && pose.ellbogenPol[s]) || R.vor.clone().multiplyScalar(-1).add(R.links.clone().multiplyScalar(0.4 * sg));
    const polFuer = (z) => polStabil(epol, z.clone().sub(schulter[s]), polHalt(s, sg));   // Pol für ein Ziel der Hand (G13: am gestreckten Arm stabil, siehe polStabil)
    const knick = ((pose.handKnick && pose.handKnick[s]) || 0) * RAD;
    // Hand-Ausrichtung zu einer Unterarm-Richtung a: Handrücken n (ohne Angabe Obergriff, Fingerknöchel quer zum Körper wie an der
    // Stange), Finger ak und Rücken nk nach dem Handgelenk-Knick (Grad, + = zur Handfläche)
    // Zeigt der Unterarm fast zur Seite (a ∥ links), geht der Handrücken weich zur Vorderseite über, statt zu springen
    // Daumen bei neutral gedrehtem Unterarm (Hammergriff). Ellbogen gebeugt: zeigt vom Unterarm zur Schulter hin (Curl → oben,
    // Rudern → vorn, Außenrotation → zum Kopf). Arm fast gestreckt: am hängenden Arm nach vorn, auf kürzestem Weg mit dem Arm gedreht
    // (vorn gehoben → oben, seitlich gehoben → vorn), nahe über dem Kopf wie über vorn gehoben (nach hinten)
    const daumenNeutral = (a) => {
      const runter = R.oben.clone().negate();
      const q = a.dot(runter) < -0.9999 ? new THREE.Quaternion().setFromAxisAngle(R.links, Math.PI) : new THREE.Quaternion().setFromUnitVectors(runter, a);
      const d = R.vor.clone().applyQuaternion(q);
      const ueberKopf = Math.max(0, Math.min(1, (a.dot(R.oben) - 0.5) / 0.4));
      if (ueberKopf > 0) d.lerp(R.vor.clone().negate(), ueberKopf * ueberKopf * (3 - 2 * ueberKopf));
      const zuS = schulter[s].clone().sub(hz), lang = zuS.length();
      zuS.sub(a.clone().multiplyScalar(zuS.dot(a)));
      const gebeugt = lang > 1e-6 ? Math.max(0, Math.min(1, (zuS.length() / lang - 0.15) / 0.25)) : 0;
      if (gebeugt > 0) d.lerp(zuS.normalize(), gebeugt);
      d.sub(a.clone().multiplyScalar(d.dot(a)));
      return d.lengthSq() > 1e-8 ? d.normalize() : R.vor.clone();
    };
    // Griff in der Faust (armNeu, aus haltErkennen) oder schon im Hingreifen (pose.griffVor, Ablauf davor): Achse und Anteil 0…1
    const griffVor = pose.griffVor && pose.griffVor[s];
    let griffIst = griffVor ? griffVor.achse : null, griffAnteil = griffVor ? griffVor.anteil : 0, knickAchse = null;
    // Drehung des Unterarms: Winkel vom Handrücken des neutralen Unterarms (Knickachse des Ellbogens, nach außen) zum Handrücken n, um die Unterarm-Achse a
    const unterarm = (a, n, achse) => { const nn = achse.clone().multiplyScalar(sg).addScaledVector(a, -achse.dot(a) * sg); return nn.lengthSq() < 1e-8 ? 0 : Math.atan2(nn.clone().cross(n).dot(a), nn.dot(n)); };
    const kelchHand = pose.kelch && pose.kelch[s];
    if (kelchHand) out.kelchW[s] = kelchHand.w != null ? kelchHand.w : kelchHand.innen ? -1 : 1;   // negativ: Daumen zur Mitte (Arme über dem Kopf)
    const ausrichtung = (a, greift = true) => {
      // Kelchgriff (eine Hantel senkrecht in beiden Händen): Finger und Handrücken gibt die Vorlage vor, das Handgelenk nimmt den Winkel zum Unterarm
      if (kelchHand) {
        const nk = kelchHand.ruecken.clone().normalize(), ak = kelchHand.finger.clone().addScaledVector(nk, -kelchHand.finger.dot(nk)).normalize(), n = nk.clone().addScaledVector(a, -nk.dot(a));
        if (n.lengthSq() > 1e-6) { n.normalize(); return { n, ak, nk, k: Math.atan2(-nk.dot(a), nk.dot(n)) }; }
      }
      let n = pose.handflaeche && pose.handflaeche[s] ? pose.handflaeche[s].clone().negate() : a.clone().cross(R.links);
      n.sub(a.clone().multiplyScalar(n.dot(a)));
      const ersatz = R.vor.clone().sub(a.clone().multiplyScalar(R.vor.dot(a)));
      const w = Math.max(0, 1 - n.length() / 0.5);
      if (w > 0) n.add(ersatz.multiplyScalar(w * w));
      if (n.lengthSq() < 1e-8) n = R.oben.clone().sub(a.clone().multiplyScalar(R.oben.dot(a)));
      n.normalize();
      if (knickAchse && pose.unterarm && pose.unterarm[s] != null) {
        const nn = knickAchse.clone().multiplyScalar(sg).addScaledVector(a, -knickAchse.dot(a) * sg);
        if (nn.lengthSq() > 1e-6) n = nn.normalize().applyAxisAngle(a, pose.unterarm[s]);
      }
      // griffAchse (Kurzhantel): 'neutral' = Hammergriff, der Unterarm ist neutral gedreht (Daumen siehe daumenNeutral);
      // { daumen } = Daumen zeigt möglichst dorthin (Y-Heben: nach oben), am Arm, der fast dorthin zeigt, neutral;
      // sonst die Achse des Griffs quer zur Hand (Ober-/Untergriff): die Hand dreht um den Unterarm, bis die Fingerknöchel entlang
      // des Griffs liegen, auf der Seite des Handrückens ohne Griffachse (wie die Vorlage es will)
      const ga = greift && pose.griffAchse && pose.griffAchse[s];
      if (ga === 'neutral' || (ga && ga.daumen)) {
        const T = daumenNeutral(a);
        if (ga.daumen) { const d = ga.daumen.clone(); d.sub(a.clone().multiplyScalar(d.dot(a))); const w = Math.min(1, d.length() / 0.5); if (w > 0) T.lerp(d.normalize(), w).normalize(); }
        const n3 = T.cross(a).multiplyScalar(sg);
        if (n3.lengthSq() > 1e-6) n = n3.normalize();
      } else if (ga) {
        const n2 = a.clone().cross(ga);
        if (n2.lengthSq() > 1e-6) { n2.normalize(); if (n2.dot(n) < 0) n2.negate(); n = n2; }
      }
      // Griff in der Faust: der Unterarm dreht, bis die Griffachse in der Handfläche liegt. Zwei Lösungen (Handrücken hüben oder drüben):
      // die, die der Vorlage näher ist; steht sie quer dazu (Griff längs zur Vorgabe), entscheidet der neutral gedrehte Unterarm
      if (greift && griffIst) {
        const n2 = a.clone().cross(griffIst), quer = Math.max(0, Math.min(1, (n2.length() - 0.25) / 0.25));   // Griff fast in der Linie des Unterarms (Seil): sagt nichts über dessen Drehung, sonst kippt er um
        if (quer > 0) {
          n2.normalize();
          if (griffVor && knickAchse) {
            // Im Ablauf davor: griffVor.achse hat eine Richtung (der Griff liegt so in der Hand wie in der Übung, griffEnde), die Hand fasst ihn also gleich richtig (Ober- oder Untergriff; bis 2.11. griff sie um, solange sie schon
            // hielt, ein Umschlag um 180° in einem Bild), und der Unterarm dreht gleichmäßig dorthin
            if (griffIst.dot(griffVor.achse) < 0) n2.negate();
            n2.negate();
            const t0 = unterarm(a, n, knickAchse), zu = griffVor.dreh || 0, tg = unterarm(a, n2, knickAchse), d = tg - zu;   // Ziel in der Nähe der Drehung, die der Griff in der Übung hat: der Unterarm nimmt den Weg durch seine Mitte und springt nicht bei ±180°
            const nn = knickAchse.clone().multiplyScalar(sg).addScaledVector(a, -knickAchse.dot(a) * sg).normalize();
            n = nn.applyAxisAngle(a, t0 + (zu + Math.atan2(Math.sin(d), Math.cos(d)) - t0) * griffAnteil * quer);
          } else {
            const neutral = daumenNeutral(a).cross(a).multiplyScalar(sg);
            if (n2.dot(n.clone().addScaledVector(neutral, 0.5)) < 0) n2.negate();
            n.lerp(n2, griffAnteil * quer).normalize();
          }
        }
      }
      const achse = a.clone().cross(n).normalize();
      const ak = a.clone().applyAxisAngle(achse, knick), nk = n.clone().applyAxisAngle(achse, knick);
      // Kleinfingerseite = sg · (Handrücken × Finger); die Hand dreht um den Handrücken dorthin (nicht bei flacher Hand)
      if (greift) { const p = nk.clone().cross(ak).multiplyScalar(sg); ak.multiplyScalar(Math.cos(HAND_ULNAR)).add(p.multiplyScalar(Math.sin(HAND_ULNAR))).normalize(); }
      // … und das Handgelenk winkelt seitlich ab, bis die Fingerknöchel entlang des Griffs liegen: zur Kleinfingerseite bis HAND_ULNAR_MAX,
      // zur Daumenseite bis HAND_RADIAL_MAX (was darüber hinausgeht, liegt schräg in der Hand wie bei einer echten Faust)
      if (greift && griffIst) {
        const f = ak.clone().cross(nk).normalize(), h = griffIst.clone().addScaledVector(nk, -griffIst.dot(nk)).normalize();
        let d = Math.atan2(f.clone().cross(h).dot(nk), f.dot(h));
        if (d > Math.PI / 2) d -= Math.PI; else if (d < -Math.PI / 2) d += Math.PI;   // ein Griff hat keine Richtung
        const zuKlein = Math.max(-HAND_RADIAL_MAX, Math.min(HAND_ULNAR_MAX, d * sg));
        ak.applyAxisAngle(nk, zuKlein * sg * griffAnteil);
      }
      return { n, ak, nk };
    };
    const faust = (r) => r.ak.clone().multiplyScalar(m.griff).sub(r.nk.clone().multiplyScalar(m.griffTief));
    let flach = (pose.flach && pose.flach[s]) || (hz.y < HAND_BODEN && !(pose.greift && pose.greift[s]) ? V(0, 1, 0) : null);   // G18: let (handAnHaut legt eine freie Hand nachträglich flach an die Haut)
    let arm;
    // Hand flach am Boden: Handgelenk mindestens so hoch, wie Hand und Unterarm dick sind (sonst taucht der Daumen in den Boden)
    if (flach && !(pose.flach && pose.flach[s]) && hz.y < 0.045) hz.y = 0.045;
    // Schulter-Grenze: Liegt der Ellbogen dahinter, dreht sich der Pol um die Linie Schulter–Hand, bis er gerade drin liegt (die Hand bleibt, wo sie ist), lieber außen herum als zum Körper hin.
    // Liegt die Hand selbst so weit hinten, dass es nicht geht, bleibt der Pol
    const polImGelenk = (ziel, b, pol) => {
      const lage = (p) => { const k = ik(schulter[s], ziel, m.oberarm, b, p), d = k.mitte.clone().sub(schulter[s]).normalize(); return { zuviel: Math.asin(grenze(-d.dot(R.vor), -1, 1)) - hinterGrenze(d.dot(R.oben)), aussen: d.dot(R.links) * sg }; };
      if (lage(pol).zuviel <= 0) return pol;
      const u = ziel.clone().sub(schulter[s]).normalize();
      // Liegt schon die Linie zur Hand an der Grenze, bringt der Ellbogen nichts mehr (der gestreckte Arm hat keinen Spielraum): weich auslaufen, er bleibt, wie die Vorlage ihn will
      const dz = ziel.distanceTo(schulter[s]), beugeW = Math.PI - Math.acos(grenze((m.oberarm ** 2 + b * b - dz * dz) / (2 * m.oberarm * b), -1, 1));
      const w0 = glaettung((-0.02 - (Math.asin(grenze(-u.dot(R.vor), -1, 1)) - hinterGrenze(u.dot(R.oben)))) / 0.12) * glaettung((beugeW / RAD - 20) / 25);
      if (w0 <= 0) return pol;
      // Die Richtung, in der er nach vorn kommt, und wenn beide helfen, die nach außen. Höchstens 70° (reicht das nicht, bleibt er dort; ganz herum hieße: der Ellbogen spränge nach oben)
      const plus = lage(pol.clone().applyAxisAngle(u, 0.05)), minus = lage(pol.clone().applyAxisAngle(u, -0.05)), z0 = lage(pol).zuviel;
      const vz = plus.zuviel < z0 && minus.zuviel < z0 ? (plus.aussen >= minus.aussen ? 1 : -1) : plus.zuviel < minus.zuviel ? 1 : -1;
      let a = 0, c = 1.2;
      for (let w = 0.3; w <= 1.2; w += 0.3) { if (lage(pol.clone().applyAxisAngle(u, vz * w)).zuviel <= 0) { c = w; break; } a = w; }
      if (lage(pol.clone().applyAxisAngle(u, vz * c)).zuviel <= 0) for (let i = 0; i < 6; i++) { const h = (a + c) / 2; if (lage(pol.clone().applyAxisAngle(u, vz * h)).zuviel <= 0) c = h; else a = h; }
      return pol.clone().applyAxisAngle(u, vz * c * w0);
    };
    // Ellbogen → Faust neu legen, wenn die Faust genau auf ziel bleiben soll, und die Punkte der Hand eintragen
    const armLegen = (ziel) => {
      // Kelchgriff: Die Lage der Hand hängt nicht am Unterarm, das Handgelenk steht damit fest (sonst rutscht die Hand mit dem Arm bis 1 cm an der Hantel)
      if (kelchHand) { const W = ziel.clone().sub(faust(ausrichtung(ziel.clone().sub(schulter[s]).normalize()))); return ik(schulter[s], W, m.oberarm, m.unterarm, polImGelenk(W, m.unterarm, polFuer(W))); }
      const zuFaust = (a) => a.clone().multiplyScalar(m.unterarm).add(faust(ausrichtung(a)));
      const zuZiel = ziel.clone().sub(schulter[s]).normalize();
      if (pose.unterarm) knickAchse = ik(schulter[s], ziel, m.oberarm, m.unterarm + m.griff, polFuer(ziel)).achse;
      const b = zuFaust(zuZiel).length();
      const legen = (pol) => {
        const k = ik(schulter[s], ziel, m.oberarm, b, pol);
        if (pose.unterarm) knickAchse = k.achse;
        const u = k.ende.clone().sub(k.mitte).normalize(), a = u.clone(), q = new THREE.Quaternion();
        for (let i = 0; i < 6; i++) a.applyQuaternion(q.setFromUnitVectors(zuFaust(a).normalize(), u)).normalize();
        return { mitte: k.mitte, ende: k.mitte.clone().add(a.multiplyScalar(m.unterarm)), achse: k.achse };
      };
      let pol = polImGelenk(ziel, b, polFuer(ziel)), ar = legen(pol);
      // Griff in der Hand und der Arm (fast) gestreckt: der Griff legt die Hand fest, der Ellbogen dreht frei um die Linie Schulter–Hand. Also dreht er so weit mit, dass der Unterarm nicht über
      // seine Grenze verwunden ist (bei gebeugtem Arm würde das den Ellbogen sichtbar versetzen, da bleibt er)
      const fest = griffIst ? griffAnteil : pose.griffAchse && pose.griffAchse[s] ? 1 : 0;
      if (fest > 0) {
        const alt = knickAchse; knickAchse = null;
        for (let i = 0; i < 2; i++) {
          const a = ar.ende.clone().sub(ar.mitte).normalize(), tau = unterarm(a, ausrichtung(a).n, ar.achse), ge = fest * glaettung((a.dot(ar.mitte.clone().sub(schulter[s]).normalize()) - 0.5) / 0.4);
          if (Math.abs(tau) <= UNTERARM_MAX || ge <= 0) break;
          // Steht die Hand fast gegenüber (nahe 180°), ist die Richtung nicht eindeutig: dort läuft die Korrektur aus, sonst schlüge der Ellbogen beim Durchgang um
          pol = polImGelenk(ziel, b, pol.clone().applyAxisAngle(zuZiel, (tau - Math.sign(tau) * UNTERARM_MAX) * ge * Math.min(1, (Math.PI - Math.abs(tau)) / (35 * RAD)))); ar = legen(pol);
        }
        knickAchse = alt;
      }
      return ar;
    };
    const eintragen = () => {
      knickAchse = arm.achse;
      const a = arm.ende.clone().sub(arm.mitte).normalize(), r = ausrichtung(a, !flach);
      out.ellbogen[s] = arm.mitte; out.ellbogenAchse[s] = arm.achse; out.handgelenk[s] = arm.ende; out.flach[s] = flach;
      out.hand[s] = flach ? arm.ende.clone() : arm.ende.clone().add(faust(r));
      // 02.12.2026 (Stufe 3): Wechselt die Hand im Ablauf davor zwischen locker und flach, gibt mische() den Anteil flachW (0 locker … 1 flach). Die Faustmitte liegt dann
      // entsprechend zwischen Faust und Handgelenk (die Finger öffnen sich in figur-modell.js im selben Maß), statt in einem Bild 5 cm zu springen
      const fw = out.flachW && out.flachW[s] != null ? out.flachW[s] : null;   // out.flachW = pose.flachW, dazu anlegen() mit Anteil (unten)
      if (fw != null) out.hand[s] = arm.ende.clone().add(faust(flach ? ausrichtung(a, true) : r).multiplyScalar(1 - fw));
      out.handAchse[s] = a; out.handRuecken[s] = r.n;
      // handMitte = Mitte der Hand (Leuchten, Coach erklärt)
      out.handKnick[s] = r.k != null ? r.k : knick; out.handFinger[s] = r.ak;
      out.handMitte[s] = arm.ende.clone().sub(a.clone().multiplyScalar(0.035)).add(r.ak.clone().multiplyScalar(0.047));
    };
    if (flach) { arm = ik(schulter[s], hz, m.oberarm, m.unterarm, polImGelenk(hz, m.unterarm, polFuer(hz))); out.handZiel[s] = hz; }
    else {
      // Faustmitte aufs Ziel. Die Hand sitzt starr am Unterarm, also hat Ellbogen → Faust eine feste Länge L: Ellbogen per IK mit L,
      // dann den Unterarm um den kleinen Winkel zwischen Unterarm-Achse und Linie zur Faust zurückdrehen
      const zuFaust = (a) => a.clone().multiplyScalar(m.unterarm).add(faust(ausrichtung(a)));
      const L = zuFaust(hz.clone().sub(schulter[s]).normalize()).length();
      // Die Vorlagen sind für einen Arm ohne Hand (Schulter → Handgelenk R0) gebaut. Fast gestreckte Arme sollen gestreckt bleiben:
      // dort rückt die Faust so weit nach außen, dass der Ellbogen denselben Winkel hat wie gedacht (Stange/Hantel geht mit).
      // Stark gebeugte Arme behalten das Ziel genau (Stange auf der Brust, Hantel an der Schulter). Immer genau: pose.fest (feste Stange)
      // oder ein Ziel mit .genau (Vorlage rechnet schon mit Ellbogen → Faust, z. B. Curl: Ellbogen fest, Unterarm klappt).
      // Ziele ab R0 gelten genau (Fliegende, Seitheben: Arm leicht gebeugt). Geht ein Ziel in der Bewegung über R0 hinweg, springt die
      // Faust dort um bis zu 10 cm (Ellbogen ploppt): solche Vorlagen setzen .genau (Latzug, Bankdrücken, Rudern …)
      const d = hz.distanceTo(schulter[s]), R0 = m.oberarm + m.unterarm;
      const genau = (pose.fest && pose.fest[s]) || (pose.hand && pose.hand[s] && pose.hand[s].genau);
      if (!genau && d > 1e-4 && d < R0) {
        const cosW = Math.max(-1, Math.min(1, (m.oberarm ** 2 + m.unterarm ** 2 - d * d) / (2 * m.oberarm * m.unterarm)));
        const winkel = Math.acos(cosW) / RAD, w = Math.max(0, Math.min(1, (winkel - 110) / 40));
        const dNeu = Math.sqrt(m.oberarm ** 2 + L * L - 2 * m.oberarm * L * cosW);
        if (w > 0) hz.sub(schulter[s]).multiplyScalar(1 + (dNeu / d - 1) * w * w * (3 - 2 * w)).add(schulter[s]);
      }
      // G17 Regel 2: die Faust bleibt vor der Rumpf-Hülle (nicht an einer festen Stange: dort hält die Hand die Stange)
      if (!(pose.fest && pose.fest[s])) ausDemRumpf(hz, becken, nacken, R, RB);
      out.handZiel[s] = hz;
      arm = armLegen(hz);
    }
    eintragen();
    // Griff in der Faust nachträglich berücksichtigen (haltErkennen): die Faust bleibt, wo sie ist, die Hand richtet sich nach dem Griff
    (out.armNeu = out.armNeu || {})[s] = (griffAchse, anteil) => {
      if (flach) return;
      const ziel = out.hand[s].clone();
      griffIst = griffAchse; griffAnteil = Math.max(anteil, griffVor ? griffVor.anteil : 0); knickAchse = null;
      arm = armLegen(ziel); eintragen();
    };
    // G18: Hand nachträglich versetzen (Ende von gelenke(): Faust und Kurzhantel aus dem Oberschenkel) und freie Hand flach an die Haut legen (haltErkennen)
    (out.versetzen = out.versetzen || {})[s] = (dv) => { if (flach) return; hz.add(dv); out.handZiel[s] = hz; arm = armLegen(hz); eintragen(); };
    // anteil < 1 (Stufe 3, Übergang im Ablauf davor): Handgelenk nur so weit zur Haut, Hand und Finger im selben Maß flach (flachW/flachN wie mische()), Handrücken gemischt
    (out.anlegen = out.anlegen || {})[s] = (anteil = 1) => handAnHaut(out, s, (W, n) => {
      if (anteil >= 0.999) { flach = n; hz.copy(W); out.handZiel[s] = hz; arm = ik(schulter[s], W, m.oberarm, m.unterarm, polImGelenk(W, m.unterarm, polFuer(W))); eintragen(); return; }
      if (anteil <= 0.001) return;
      const Wm = out.handgelenk[s].clone().lerp(W, anteil);
      // schon flach (Vorlage bzw. mische): Fläche und Ort gehen weich zur Haut
      if (flach) { flach = flach.clone().lerp(n, anteil).normalize(); hz.copy(Wm); out.handZiel[s] = hz; arm = ik(schulter[s], Wm, m.oberarm, m.unterarm, polImGelenk(Wm, m.unterarm, polFuer(Wm))); eintragen(); return; }
      // gerade im Übergang locker → flach (mische, flachW): der größere Anteil gilt, die Fläche geht von der aus mische zur Haut
      const fw0 = out.flachW && out.flachW[s] != null ? out.flachW[s] : 0, nAlt = out.flachN && out.flachN[s], fw = Math.max(fw0, anteil);
      out.flachW = Object.assign({}, out.flachW, { [s]: fw }); out.flachN = Object.assign({}, out.flachN, { [s]: nAlt ? nAlt.clone().lerp(n, anteil).normalize() : n.clone() });
      hz.copy(Wm); out.handZiel[s] = hz; arm = ik(schulter[s], Wm, m.oberarm, m.unterarm, polImGelenk(Wm, m.unterarm, polFuer(Wm))); eintragen();
      const a = arm.ende.clone().sub(arm.mitte).normalize(); flach = out.flachN[s]; const rF = ausrichtung(a, false); flach = null;
      out.handRuecken[s] = out.handRuecken[s].clone().lerp(rF.n, fw).normalize(); out.handFinger[s] = out.handFinger[s].clone().lerp(rF.ak, fw).normalize();
    });
    // Beine: Knie zeigt nach vorn (leicht außen)
    let fz = (pose.fuss && pose.fuss[s]) || huefte[s].clone().add(V(0.02 * sg, -(m.oberschenkel + m.unterschenkel), 0));
    if (sinkN && !pose.fussBleibt && fz.y > FUSS_LUFT + 0.1) fz = fz.clone().sub(sink);   // hängt der Körper, gehen die Füße in der Luft mit (nicht auf der Box: fussBleibt)
    // Fuß am Boden auf den Zehen (Fußspitze soll nach unten zeigen wie beim Liegestütz, oder Ferse gehoben wie hinten beim Ausfallschritt;
    // die Zehen zeigen dabei nicht vom Bein weg wie in Bauchlage): Knöchel mindestens so hoch, wie er über dem Fußballen steht, wenn der
    // Fuß so weit kippt. Und das Sprunggelenk beugt sich höchstens 40° (Winkel Schienbein–Fuß 130°): liegt das Schienbein flach, kippt
    // der Fuß weiter auf die Zehen (bis 75°) und der Knöchel geht mit hoch. Sonst klappt der Fuß flach unter das Schienbein
    const kpol = (pose.kniePol && pose.kniePol[s]) || V(0.15 * sg, 0, 1);
    // G17 (10.11., Devin: „Zehen aufgestellt wie ein Mensch, nie verdreht oder flach durchgedrückt“): pose.zehenAuf[s] (setzt animation(), bewegungen.js zehenAufstellen) für ein Bein,
    // das mit der Kniescheibe zum Boden liegt (Knien, Vierfüßler, Bauchlage, Stütz), dessen Fuß die Vorlage aber flach nach hinten, auf den Spann oder mit der Spitze vom Knie weg legte.
    // Dann zeigt die Fußspitze zur Kniescheibe hin und etwas zum Knie (wie beim Liegestütz): am Boden stehen Ballen und Zehen, die Ferse ist oben; hebt sich das Bein (Superman, Fire Hydrant),
    // bleibt der Fuß so am Schienbein (nicht verdreht). Steht das Schienbein fast senkrecht, gilt weich wieder die Richtung der Vorlage
    // Eine Fläche mit Normale nach unten (Spann liegt auf dem Boden: Knieliegestütz, Bauchlage) gilt für so ein Bein nicht mehr
    const ffl = pose.fussFlaeche && pose.fussFlaeche[s] && !(pose.zehenAuf && pose.zehenAuf[s] && pose.fussFlaeche[s].y < 0) ? pose.fussFlaeche[s] : null;
    let frP = pose.fussRicht && pose.fussRicht[s];
    if (pose.zehenAuf && pose.zehenAuf[s] && !ffl) {
      const b0 = ik(huefte[s], fz, m.oberschenkel, m.unterschenkel, kpol), lage = kniescheibe(huefte[s], b0.mitte, b0.ende, kpol);
      const w = lage ? glaettung((0.85 - Math.abs(lage.schien.y)) / 0.15) : 0;
      // 27.11.2026 (Ablauf-Prüfung): Im Ablauf davor (pose.fest.ablauf) steht der Knöchel schon erhöht über dem Ballen, das Schienbein steigt zum Fuß hin an und die Kniescheibe kippt um denselben Winkel vom Knie weg:
      // Die Richtung „nach unten und etwas zum Knie“ wurde genau senkrecht, die Fußspitze zeigte dann zufällig nach hinten statt nach vorn (Sprung bei der Übergabe: 15 cm an der Fußspitze bei Vierfüßler, Knien, Stütz).
      // Dort zählt darum die Kniescheibe ohne ihren Anteil in Richtung des liegenden Schienbeins
      let ks = lage ? lage.ks : null;
      if (w > 0 && pose.fest && pose.fest.ablauf) { const sh = V(lage.schien.x, 0, lage.schien.z); if (sh.lengthSq() > 0.04) { sh.normalize(); ks = ks.clone().addScaledVector(sh, -ks.dot(sh)).normalize(); } }
      if (w > 0) frP = (frP || V(0.18 * sg, 0, 1)).clone().normalize().multiplyScalar(1 - w).addScaledVector(ks.clone().addScaledVector(lage.schien, -0.25).normalize(), w);
    }
    const fr0 = frP && frP.clone().normalize();
    // G17: hebt die Vorlage den Fuß eines solchen Beins vom Boden ab (Fire Hydrant, Superman), lösen sich die aufgestellten Zehen weich (über 7 cm), statt am Boden zu kleben
    // 27.11.2026 (Ablauf-Prüfung): nicht im Ablauf davor (pose.fest.ablauf). Dort steht in pose.fuss schon der gerechnete Knöchel, und der liegt bei aufgestellten Zehen immer 9 cm über dem Boden der Vorlage: Das galt als „abgehoben“,
    // die Zehen lagen bis zum letzten Bild flach und sprangen mit dem ersten Bild der Übung um (Vierfüßler, Knien, Stütz: Fußspitze 15 bis 20 cm)
    const abgeh = pose.zehenAuf && pose.zehenAuf[s] && pose.zehenAuf.boden && pose.fuss && pose.fuss[s] && !(pose.fest && pose.fest.ablauf) ? glaettung((pose.fuss[s].y - pose.zehenAuf.boden[s] - 0.03) / 0.07) : 0;
    let zehenNeig = 0;
    if (pose.fuss && pose.fuss[s] && fz.y < FUSS_LUFT + 0.06 && !ffl) {   // bis 27.11.2026 hart bei FUSS_LUFT: jetzt läuft es darüber auf 6 cm aus (rand)
      const neig = Math.max(fr0 ? Math.asin(Math.max(-1, Math.min(1, -fr0.y))) : 0, ((pose.zehen && pose.zehen[s]) || 0) * RAD);
      const vor = fr0 || V(0, 0, 1), hochFuer = (n) => m.fussHoehe * 0.6 + 0.02 + Math.sin(n) * m.fussLaenge * BALLEN;
      const s0 = ik(huefte[s], fz, m.oberschenkel, m.unterschenkel, kpol), schien0 = s0.ende.clone().sub(s0.mitte).normalize();
      // 27.11.2026 (Ablauf-Prüfung): Die Bedingung (über 20° nach unten und nicht in Schienbeinrichtung) schaltete in einem Bild um, sobald das Schienbein in der Bewegung schwenkt (Ausfallschritt nach vorn:
      // Knöchel des hinteren Fußes fiel 4,5 cm; Beincurl sitzend: Fußspitze 6 cm). Innerhalb der alten Grenzen bleibt alles wie bisher (rand = 1), knapp außerhalb läuft es weich aus
      // (0,5–0,65 zur Schienbeinrichtung, Knöchel 20–26 cm hoch; die Grenze 20° Neigung bleibt hart: weich gemacht beugte sie bei der Kniebeuge mit erhöhten Fersen das Knie oben 9° statt höchstens 5°)
      const rand = neig > 20 * RAD ? (1 - glaettung((vor.dot(schien0) - 0.5) / 0.15)) * (1 - glaettung((fz.y - FUSS_LUFT) / 0.06)) : 0;
      if (rand > 0) {
        zehenNeig = Math.min(65 * RAD, neig);
        if (fz.y < hochFuer(zehenNeig)) fz = fz.clone().setY(fz.y + (hochFuer(zehenNeig) - fz.y) * (1 - abgeh) * rand);
        const schien = ik(huefte[s], fz, m.oberschenkel, m.unterschenkel, kpol), sd = schien.ende.clone().sub(schien.mitte).normalize();
        const hor = V(vor.x, 0, vor.z).normalize(), a = sd.dot(hor), b2 = -sd.y, Rr = Math.hypot(a, b2), grenz = Math.cos(130 * RAD);
        let phi = Math.atan2(b2, a); if (phi < 0) phi += 2 * Math.PI;
        if (Rr > Math.abs(grenz) && a * Math.cos(zehenNeig) + b2 * Math.sin(zehenNeig) < grenz) {
          zehenNeig = Math.min(75 * RAD, Math.max(zehenNeig, phi - Math.acos(grenz / Rr)));
          if (fz.y < hochFuer(zehenNeig)) fz = fz.clone().setY(fz.y + (hochFuer(zehenNeig) - fz.y) * (1 - abgeh) * rand);
        }
        zehenNeig *= (1 - abgeh) * rand;
      }
    }
    // Beine, die gestreckt bleiben sollen (Liegestütz, Stütz): Kippt der Fuß auf die Zehen, steigt der Knöchel, das Bein würde kürzer und das Knie knickte durch. pose.beinGerade hält es gestreckt, der Knöchel rückt dafür ein Stück weiter weg
    if (pose.beinGerade) { const d = fz.clone().sub(huefte[s]), L = (m.oberschenkel + m.unterschenkel) * 0.998; if (d.length() < L) fz = huefte[s].clone().add(d.setLength(L)); }
    out.fussZiel[s] = fz;
    const bein = ik(huefte[s], fz, m.oberschenkel, m.unterschenkel, kpol);
    const fehlt = ffl || fz.y < FUSS_LUFT ? bein.ende.distanceTo(fz) : 1;
    if (fehlt > 1e-4 && fehlt < 0.03) { const d = fz.clone().sub(bein.ende); bein.mitte = bein.mitte.clone().addScaledVector(d, m.oberschenkel / (m.oberschenkel + m.unterschenkel)); bein.ende = fz.clone(); }   // die leichte Beugung bleibt
    out.knie[s] = bein.mitte; out.knoechel[s] = bein.ende;
    // Fuß: Richtung (Standard: nach vorn, leicht außen), Fersenhub in Grad.
    // fussFlaeche = Normale der Fläche, auf der der Fuß steht (schräge Platte der Beinpresse, Plattform, Stufe): Die Sohle liegt dann flach
    // in dieser Fläche, die Zehen zeigen dorthin, wohin fussRicht in ihr zeigt, und der Fuß kann nicht seitlich wegrollen.
    // Ohne Fläche wie bisher: am Boden kippt der Fuß um den Knöchel; in der Luft (Beinstrecker, Hängen) liegt die Sohle auf der Seite,
    // die vom Schienbein weg zeigt.
    const flaeche = ffl ? ffl.clone().normalize() : null;
    const hub = zehenNeig > 0 ? Math.max(((pose.zehen && pose.zehen[s]) || 0) * RAD, zehenNeig) : ((pose.zehen && pose.zehen[s]) || 0) * RAD;
    let fr = (frP || V(0.18 * sg, 0, 1)).clone();
    let oben = V(0, 1, 0);
    if (flaeche) {
      fr.sub(flaeche.clone().multiplyScalar(fr.dot(flaeche)));
      if (fr.lengthSq() < 1e-6) fr = R.vor.clone().sub(flaeche.clone().multiplyScalar(R.vor.dot(flaeche)));
      oben = flaeche;
    }
    fr.normalize();
    const sohle = fr.clone().multiplyScalar(Math.cos(hub)).sub(oben.clone().multiplyScalar(Math.sin(hub))).normalize();
    const ky = out.knoechel[s].y;
    if (!flaeche) {
      // Boden: Zehen und Ferse bleiben über dem Boden (Fuß kippt um den Knöchel)
      const versatz = m.fussHoehe * 0.6 + 0.02;
      // vorn zählt der Fußballen (die Zehen knicken im Modell flach auf den Boden, wenn die Ferse hochgeht), hinten die Ferse
      const yMin = (versatz - ky) / (m.fussLaenge * BALLEN), yMax = (ky - versatz) / (m.fussLaenge * 0.25);
      if (yMin <= yMax && (sohle.y < yMin || sohle.y > yMax)) {
        const y = Math.max(-1, Math.min(1, Math.min(Math.max(sohle.y, yMin), yMax)));
        const h = Math.hypot(sohle.x, sohle.z) || 1e-6, neu = Math.sqrt(Math.max(0, 1 - y * y));
        sohle.set(sohle.x / h * neu, y, sohle.z / h * neu);
      }
      // G17: Liegt das Bein auf der Seite (Seitstütz, Copenhagen, Seitlage: Kniescheibe und Schienbein fast waagerecht), liegt der Fuß mit der Außenkante am Boden und dreht mit dem Schienbein (bis 10.11. lag er flach, um 75-90° gegen das Knie verdreht)
      const lgS = kniescheibe(huefte[s], out.knie[s], out.knoechel[s], kpol), seitW = lgS && !(pose.fussLuft && pose.fussLuft[s]) ? glaettung((0.75 - Math.abs(lgS.ks.y)) / 0.25) * glaettung((0.55 - Math.abs(lgS.schien.y)) / 0.2) : 0;
      const luftZweig = ky > FUSS_LUFT || (pose.fussLuft && pose.fussLuft[s]) || abgeh > 0;
      if (luftZweig || seitW > 0) {
        const schien = out.knie[s].clone().sub(out.knoechel[s]);
        schien.sub(sohle.clone().multiplyScalar(schien.dot(sohle)));
        if (schien.lengthSq() > 1e-6) {
          // G13 (9.11.): Bei 20 cm Knöchelhöhe schaltete der Fuß in einem Bild vom Bodenfuß (Spann nach oben) auf die Lage nach dem Schienbein um (Bauchlage, Vierfüßler, Beinheben: bis 180°, der Fuß klappte um).
          // Jetzt dreht er, wenn der Sprung groß wäre (Spann des Bodenfußes und Lage nach dem Schienbein über 15° auseinander, voll ab 40°), auf den nächsten 10 cm Höhe weich dorthin; sonst und darüber bleibt alles wie bisher.
          // Das gilt nur für einen Fuß, der in der Bewegung den Boden berührt (pose.fussBoden, setzt animation()): ein Fuß, der die ganze Zeit schwebt (Skater Squat, hinten), behält seine Lage.
          // Liegen beide genau gegenüber (Bauchlage), geht der Weg immer seitlich nach außen herum (sonst entschied der Zufall die Richtung)
          const luft = schien.normalize(), p = oben.clone().addScaledVector(sohle, -oben.dot(sohle)), pl = p.length();   // p = Bodenspann senkrecht zur Fußrichtung
          // 27.11.2026 (Ablauf-Prüfung): Gemessen wurde nur der Spann quer zur Fußrichtung (p). Zeigt die Fußspitze steil nach oben (Rückenlage: Beinheben, V-Up, Hollow Rock, Dead Bug), liegt p schon wie am Schienbein,
          // der Fuß rechnete aber unter 20 cm mit „oben = senkrecht“ und sprang darüber um 4 bis 6 cm (Ferse und Spitze). Jetzt zählt auch der Winkel zwischen dem alten Oben und der Lage nach dem Schienbein
          const kP = pl > 0.05 ? glaettung((Math.acos(grenze(p.dot(luft) / pl, -1, 1)) - 15 * RAD) / (25 * RAD)) : 0, kO = glaettung((Math.acos(grenze(oben.dot(luft), -1, 1)) - 15 * RAD) / (25 * RAD));
          const k = pose.fussBoden && pose.fussBoden[s] ? Math.max(kP, kO) : 0, w0 = pose.fussLuft && pose.fussLuft[s] ? 1 : pose.zehenAuf && pose.zehenAuf[s] ? Math.max(glaettung((ky - FUSS_LUFT) / 0.1), abgeh) : k * glaettung((ky - FUSS_LUFT) / 0.1) + (1 - k), w = Math.max(luftZweig ? w0 : 0, seitW);   // G17: aufgestellte Zehen strecken sich beim Abheben weich (10 cm)   // G14: pose.fussLuft (Bodenfuß in Bauchlage/Vierfüßler schon in der Lage nach dem Schienbein, nichts schaltet um)
          if (w >= 1) oben = luft;
          else if (w > 0) {
            const gegen = glaettung((-p.dot(luft) / pl - 0.5) / 0.5), aussen = V(sg, 0, 0).addScaledVector(sohle, -sohle.x * sg), roh = oben.clone().multiplyScalar(1 - w).addScaledVector(luft, w);
            if (gegen > 0 && aussen.lengthSq() > 0.09) roh.addScaledVector(aussen.normalize(), gegen * Math.sin(Math.PI * w));
            oben = roh.lengthSq() > 1e-8 ? roh.normalize() : luft;
          }
        }
      }
    }
    out.sohleN[s] = oben;
    out.zehe[s] = out.knoechel[s].clone().add(sohle.clone().multiplyScalar(m.fussLaenge * 0.75)).sub(oben.clone().multiplyScalar(m.fussHoehe * 0.6));
    out.ballen[s] = out.knoechel[s].clone().add(sohle.clone().multiplyScalar(m.fussLaenge * BALLEN)).sub(oben.clone().multiplyScalar(m.fussHoehe * 0.6));
    out.ferse[s] = out.knoechel[s].clone().add(sohle.clone().multiplyScalar(-m.fussLaenge * 0.25)).sub(oben.clone().multiplyScalar(m.fussHoehe * 0.6));
  }
  // G18 (11.11., Devin Regel 2 „nichts geht durch den Körper“, Runde 2): die Faust bleibt aus den Oberschenkeln heraus (Faustmitte mindestens 3,5 cm vor der Haut; Rumpf: ausDemRumpf), eine Kurzhantel
  // in der Hand (Köpfe, khHalten) aus Oberschenkeln und Rumpf. Die Hand rückt dafür auf kürzestem Weg nach außen, die Hantel geht mit (nicht an einer festen Stange, nicht flach, nicht im Kelchgriff)
  // Liegen beide Fäuste dicht beieinander (unter 20 cm: Kettlebell, Seil, enger Griff), halten sie dasselbe: dann rücken beide um dieselbe Strecke (Mittel beider, ohne den Anteil quer zwischen den Fäusten: zwischen den Beinen bzw. vor dem Bauch geht es nur nach vorn), sonst verzöge sich das Gerät
  const frei = (s) => out.versetzen && out.versetzen[s] && !out.flach[s] && !(pose.fest && pose.fest[s]) && !(pose.kelch && pose.kelch[s]) && !pose.haken && pose.hand && pose.hand[s];
  const sperre = (s, paar) => {
    const kopfR = pose.griffAchse && pose.griffAchse['kh_' + s], fa = out.handAchse[s].clone().cross(out.handRuecken[s]).normalize();   // Achse der Faust (Zeigefinger … kleiner Finger)
    let best = paar ? null : koerperTiefe(out, out.hand[s], FAUST_RAD - 0.005, false);   // Faust gegen die Oberschenkel nur einzeln (ein Paar zwischen den Beinen, z. B. Kettlebell-Swing, sprang sonst)
    if (!paar) for (const x of [-0.035, 0.035]) { const h = koerperTiefe(out, out.hand[s].clone().addScaledVector(fa, x), 0.028, false); if (h && (!best || h.tiefe > best.tiefe)) best = h; }   // die Faust ist breit: Knöchel von Zeige- und kleinem Finger
    if (kopfR) { for (const x of [-0.165, -0.09, 0.09, 0.165]) { const h = koerperTiefe(out, out.hand[s].clone().addScaledVector(fa, x), kopfR * 0.88, true); if (h && (!best || h.tiefe > best.tiefe)) best = h; } }
    // Unterarm (Rudern am Ende, Kabel-Seitheben am Start, Arme vor der Brust; nicht bei einem Paar wie Seil oder Kettlebell: dort kam der Oberarm beim Curl nach vorn): nur am Rumpf bis zur Brust (weich bis u 0,8-0,9) und nur mit dem Ellbogen unter der Schulter (weich über 8 cm; Hände hinter dem Kopf und zwischen den Beinen sprangen sonst) und nur bei leichtem Eintauchen (voll bis 2,5 cm, ab 5 cm nicht mehr: so tief hilft das Verschieben der Hand nicht).
    // Punkte auf der Linie Ellbogen → Handgelenk mit der Dicke des Unterarms (2,8-3,8 cm); die Hand rückt so weit, dass der Punkt draußen liegt (ein Punkt bei Anteil f wandert etwa f-mal so weit wie die Hand;
    // gerechnet mit f ab 0,6, damit nahe am Ellbogen nichts springt)
    const wE = glaettung(-out.ellbogen[s].clone().sub(out.schulter[s]).dot(R.oben) / 0.08);   // weich: voll ab 8 cm unter der Schulter
    if (wE > 0 && !paar) for (const [f, r] of [[0.3, 0.038], [0.6, 0.033], [0.85, 0.028]]) { const h = koerperTiefe(out, out.ellbogen[s].clone().lerp(out.handgelenk[s], f), r, true, false); const w = h ? wE * glaettung((0.9 - h.u) / 0.1) * glaettung((0.05 - h.tiefe) / 0.025) / Math.max(f, 0.6) : 0; if (h && w > 0 && (!best || h.tiefe * w > best.tiefe)) { h.d.multiplyScalar(w); h.tiefe *= w; h.unterarm = true; best = h; } }
    if (!best || best.tiefe < 0.001) return null;
    // Faust und Hantel nur zur Seite hin (Hand neben dem Oberschenkel: Farmer Walk, einarmiges Trizepsdrücken, Hand auf dem Knie); liegt sie vor dem Oberschenkel (Ende von Trizepsdrücken, Curl unten),
    // brächte das Verschieben den Oberarm nach vorn (Form-Regeln: Oberarm senkrecht, Ellbogen unten gestreckt): dort bleibt sie (weich zwischen 60 und 85 % seitlich)
    if (!best.unterarm) { const w = glaettung((Math.abs(best.n.dot(R.links)) - 0.6) / 0.25) * glaettung((0.03 - weg[s]) / 0.01); if (w <= 0) return null; best.d.multiplyScalar(w); best.tiefe *= w; }   // insgesamt höchstens rund 3 cm (sonst spreizt der Arm sichtbar ab: Seil-Hammercurl)
    return best;
  };
  const weg = { l: 0, r: 0 };   // wie weit die Faust schon gerückt ist
  for (let it = 0; it < 4; it++) {
    const zusammen = frei('l') && frei('r') && out.hand.l.distanceTo(out.hand.r) < 0.2;
    const b = { l: frei('l') ? sperre('l', zusammen) : null, r: frei('r') ? sperre('r', zusammen) : null };
    if (!b.l && !b.r) break;
    if (zusammen) { const d = b.l && b.r ? b.l.d.clone().add(b.r.d).multiplyScalar(0.5) : (b.l || b.r).d.clone(); const quer = out.hand.l.clone().sub(out.hand.r); if (quer.lengthSq() > 1e-6) d.addScaledVector(quer.normalize(), -d.dot(quer)); d.multiplyScalar(1.05).clampLength(0, 0.05); if (d.length() < 0.001) break; out.versetzen.l(d.clone()); out.versetzen.r(d); }
    else for (const s of ['l', 'r']) if (b[s]) { const d = b[s].d.multiplyScalar(1.05).clampLength(0, 0.05); if (!b[s].unterarm) weg[s] += d.length(); out.versetzen[s](d); }   // höchstens 5 cm je Schritt
  }
  return out;
}

// Hält die Hand etwas? Ja, wenn ein bewegtes Gerät der Vorlage (Stange, Hantel, Griff, Kabel …) oder eine feste Stange die Faustmitte berührt,
// oder wenn irgendein Griff (dünner Zylinder) der Szene durch die Faust läuft (Maschinengriffe, T-Bar: bis 1.11. blieben dort die Finger offen).
// g.haelt[s] = Radius des Griffs (m) oder false: dicker Gummigriff, dünne Stange … so schließen sich die Finger genau darum
const _box = new THREE.Box3(), _gv = new THREE.Vector3(), _ga = new THREE.Vector3(), _gc = new THREE.Vector3();
export function haltErkennen(g, z, festeStangen = [], gruppe = null) {
  const teile = Object.values(z || {}).filter((o) => o && o.isObject3D);
  for (const o of teile) o.updateMatrixWorld(true);
  if (gruppe) gruppe.updateMatrixWorld(true);
  for (const s of ['l', 'r']) {
    const p = g.hand[s];
    // Loser Griff am Kabel (ger.griff): dreht sich mit der Faust, die Hand muss sich nicht nach ihm richten
    const faustAchse = () => g.handFinger[s].clone().cross(g.handRuecken[s].clone().applyAxisAngle(g.handAchse[s].clone().cross(g.handRuecken[s]).normalize(), g.handKnick[s] || 0)).normalize();
    for (const o of teile) if (o.userData.frei && !g.flach[s] && o.position.distanceTo(p) < 0.03) {
      o.quaternion.setFromUnitVectors(o.userData.frei, faustAchse());
      o.updateMatrixWorld(true);
    }
    let griff = !g.flach[s] && gruppe ? griffFinden([gruppe], p) : null;
    const haelt = !g.flach[s] && (griff || teile.some((o) => _box.setFromObject(o).expandByScalar(0.02).containsPoint(p)) || festeStangen.some((b) => b.containsPoint(p)));
    // Starrer Griff in der Faust: die Hand richtet sich nach ihm (Unterarm dreht, Handgelenk winkelt ab; gelenke()), die Faust bleibt
    // am Griff. Weich auf den letzten 2 cm, damit die Hand beim Hingreifen nicht springt. Bänder biegen sich mit der Hand. Liegt er schon
    // richtig (Hantel, die der Faust folgt), bleibt alles
    if (griff && !griff.biegsam && g.armNeu) {
      const anteil = Math.max(0, Math.min(1, (griff.r + 0.015 - griff.abstand) / 0.02));
      if (anteil < 1 || Math.abs(faustAchse().dot(griff.achse)) < 0.99996) g.armNeu[s](griff.achse, anteil);
    }
    if (!griff && haelt) griff = griffFinden(teile, p);
    // pose.faust: Hand ohne Griff zur Faust geschlossen (Arme verschränkt), wie um eine dünne Stange
    g.haelt[s] = haelt ? (griff && griff.r) || GRIFF_R : g.faust && g.faust[s] ? 0.006 : false;
    // G18: freie Hand, die die ganze Übung am Körper liegt (pose.handHaut, bewegungen.js handAufHaut) und nichts hält: liegt in jedem Bild flach auf der Haut (handAnHaut)
    if (!g.haelt[s] && g.handHaut && g.handHaut[s] && g.anlegen && g.anlegen[s]) g.anlegen[s](g.handHautW && g.handHautW[s] != null ? g.handHautW[s] : 1);
  }
}
// Griff an einem Punkt: dünner Zylinder (Gummi über Chrom), dessen Achse durch die Faust läuft; von mehreren der, dessen Oberfläche der
// Faustmitte am nächsten ist. Radius, Achse, Abstand der Achse zur Faustmitte und ob er sich biegt (Gummiband)
const _zylCache = new WeakMap();   // Zylinder je Gruppe, nur einmal zusammengesucht (nicht in userData, siehe unten)
function griffFinden(wurzeln, p) {
  let best = null, wert = Infinity;
  for (const w of wurzeln) {
    // Zylinder der Gruppe nur einmal zusammensuchen (die Geräte stehen nach dem Aufbau fest; läuft je Bild und Hand)
    // Nicht in userData ablegen (09.11.): Object3D.clone() kopiert userData per JSON und scheitert am Kreisverweis Bauteil -> Gruppe (kniebeuge_band warf dadurch bei jedem Öffnen einen Fehler)
    let zyl = _zylCache.get(w);
    if (!zyl) { zyl = []; _zylCache.set(w, zyl); w.traverse((m) => { const par = m.isMesh && m.geometry && m.geometry.parameters; if (par && par.radiusTop > 0 && par.height > 0) zyl.push(m); }); }
    for (const m of zyl) {
    if (!m.visible) continue;
    const par = m.geometry.parameters;
    const sx = _gv.setFromMatrixColumn(m.matrixWorld, 0).length(), sz = _gc.setFromMatrixColumn(m.matrixWorld, 2).length();
    const rr = par.radiusTop * Math.max(sx, sz);
    if (rr < 0.008 || rr > 0.03) continue;
    _ga.setFromMatrixColumn(m.matrixWorld, 1); const halb = _ga.length() * par.height / 2; _ga.normalize();
    _gc.setFromMatrixPosition(m.matrixWorld);
    const d = _gv.copy(p).sub(_gc), t = d.dot(_ga);
    const abstand = d.addScaledVector(_ga, -t).length();
    if (Math.abs(t) > halb + 0.012 || abstand > rr + 0.015 || abstand - rr >= wert) continue;
    wert = abstand - rr; best = { r: rr, abstand, achse: _ga.clone(), biegsam: !!(m.material && m.material.userData && m.material.userData.biegsam) };
    }
  }
  return best;
}
// Feste Stangen der Szene (Klimmzugstange, Barren, Pfosten): Teile, die sich über die Bewegung nicht rühren und in zwei Richtungen
// höchstens 7 cm dick sind. Liegt das Ziel einer Hand daran, greift die Faust genau dort (pose.fest), statt mit dem Arm nach außen zu rücken
export function festeStangen(anim, ger, z) {
  const lage = (t) => {
    const erg = anim.pose(t, z), g = gelenke(erg.pose);
    if (erg.props) erg.props(g, z);
    ger.gruppe.updateMatrixWorld(true);
    return ger.gruppe.children.map((o) => new THREE.Box3().setFromObject(o));
  };
  const zeiten = [0, 0.5, 1].map(lage), boxen = [];
  zeiten[0].forEach((b, i) => {
    if (b.isEmpty() || !zeiten.every((x) => x[i].min.distanceTo(b.min) < 1e-3 && x[i].max.distanceTo(b.max) < 1e-3)) return;
    const d = b.getSize(V()).toArray().sort((x, y) => x - y);
    if (d[1] <= 0.07) boxen.push(b.clone().expandByScalar(0.035));
  });
  return boxen;
}
export function festErkennen(pose, boxen) {
  if (!boxen.length || !pose.hand) return;
  for (const s of ['l', 'r']) {
    const h = pose.hand[s];
    if (h && boxen.some((b) => b.containsPoint(h))) (pose.fest = pose.fest || {})[s] = true;
  }
}

/* ---------- Leben im Stand ---------- */
// 28.11.2026 (Stufe 2, Devin: „Atmung reinkommt … ein bisschen Bewegung“, dezent): Atem und kleine Gewichtsverlagerung für eine Figur, die steht und wartet, als reine Funktion der Zeit (kein Zustand, kein
// Zufall: gleiche Zeit, gleiche Pose). Dieselben Maße wie Ansicht.atme/belebe in der Übungsansicht, damit die Figur im Gym genauso atmet: Atemzug 4,2 s (einatmen 40 %), Brust und Bauch über pose.atem
// (figur-modell.js), Schultern 1,1 cm, Becken höchstens 8 mm zur Seite und 4 mm vor/zurück, Rumpf 0,5° Seitneigung und 0,7° Drehung. Die Füße bleiben, wo sie sind; Hände ohne festen Griff gehen mit dem Becken.
// pose: Pose wie für gelenke() (wird nicht verändert, zurück kommt eine Kopie). sek: laufende Zeit in Sekunden. o.staerke 0…1 (Standard 1), o.ruhig = true → Pose unverändert (Bewegung reduzieren),
// o.nurAtem = true → ohne Gewichtsverlagerung (Sitzen, Liegen, am Gerät)
export function standLeben(pose, sek, o = {}) {
  if (!pose || o.ruhig) return pose;
  const st = o.staerke == null ? 1 : Math.max(0, Math.min(1, o.staerke)), ph = (((sek / 4.2) % 1) + 1) % 1, atem = ph < 0.4 ? glaettung(ph / 0.4) : 1 - glaettung((ph - 0.4) / 0.6);
  const p = Object.assign({}, pose, { atem: st * atem, schulterHub: (pose.schulterHub || 0) + 0.011 * st * atem });
  if (o.nurAtem || !pose.becken) return p;
  const dx = 0.008 * st * welle(sek, 0.53, 0.3), dz = 0.004 * st * welle(sek, 0.37, 2.2), r = pose.rumpf || {};
  p.becken = pose.becken.clone().add(V(dx, 0, dz));
  if (!r.basis) p.rumpf = Object.assign({}, r, { seit: (r.seit || 0) - 0.5 * st * welle(sek, 0.53, 0.3), drehung: (r.drehung || 0) + 0.7 * st * welle(sek, 0.31, 1.1) });
  if (pose.hand) { const hand = {}; for (const s of ['l', 'r']) { const h = pose.hand[s]; if (!h) continue; if (pose.fest && pose.fest[s]) { hand[s] = h; continue; } const n = h.clone().add(V(dx, 0, dz)); if (h.genau) n.genau = h.genau; hand[s] = n; } p.hand = Object.assign({}, pose.hand, hand); }
  return p;
}

/* ---------- T-Shirt ausziehen am Spiegel (Sitzung FIGUR, Stufe 3 B, 02.12.2026) ----------
   Devin: „Du kannst … posen, kannst dein T-Shirt ausziehen … vor den Spiegel. Und da hast du auch wirklich eine Animation, wie du das T-Shirt ausziehst.“
   Reine Rechnung der Zeit wie standLeben: gleiche Zeit gibt die gleiche Pose, kein Zustand. pose: Stehen wie für gelenke(); t: Sekunden seit dem Start; o.H: Blickrichtung (Bogenmaß).
   Ablauf: Die Hände greifen den Saum vorn an der Hüfte (nicht gekreuzt: gekreuzte Unterarme gingen bei diesem Körper durch Bauch oder Brust), ziehen ihn vor dem Bauch bis zur Brust hoch
   (der Stoff rollt sich am Saum zu einem Wulst), die Arme gehen vor dem Gesicht vorbei über den Kopf, der Rest des Shirts rollt über Brust und Schultern hoch und liegt als Bündel in den
   Händen (der Saunahut bleibt auf: es geht nie Stoff über Kopf oder Hut), dann gehen die Arme runter, das Bündel in der rechten Hand, und ein lockerer Wurf legt es neben die Figur.
   Die Hände laufen auf weichen Kurven (Hermite, Tempo stetig) im Rahmen von Becken und Blickrichtung, Anfang und Ende sind genau die übergebene Pose: kein Sprung hinein und hinaus.
   Rückgabe: { pose, stoff }. stoff für FigurModell.shirtAus(): roll (Ruhe-Höhe, unter der kein Stoff mehr ist), wulst (0…1), kopf (0…1: Ärmel gleiten ab), buendel (Größe, Halt, Wurf), fertig. */
export const AUSZIEHEN = { dauer: 3.4, wurf: 2.86, landung: 3.3, ablage: [-0.62, -0.1] };   // ablage: [rechts (minus = rechts), vorn] vom Standpunkt aus, im Blick beim Wurf
const AZ_SPUR = {
  // Hände [zur linken Seite, hoch, nach vorn] ab dem Becken; null = wie die übergebene Pose
  hl: [[0, null], [0.25, [0.21, -0.03, 0.15]], [0.45, [0.125, 0.015, 0.185]], [0.95, [0.135, 0.2, 0.235]], [1.45, [0.14, 0.4, 0.28]], [1.8, [0.13, 0.66, 0.33]], [2.1, [0.11, 0.88, 0.34]], [2.4, [0.24, 0.55, 0.2]], [2.85, null], [3.4, null]],
  hr: [[0, null], [0.25, [-0.21, -0.03, 0.15]], [0.45, [-0.125, 0.015, 0.185]], [0.95, [-0.135, 0.2, 0.235]], [1.45, [-0.14, 0.4, 0.28]], [1.8, [-0.13, 0.66, 0.33]], [2.1, [-0.11, 0.88, 0.34]], [2.3, [-0.26, 0.7, 0.28]], [2.55, [-0.3, 0.45, 0.24]], [2.88, [-0.42, 0.3, 0.12]], [3.4, null]],
  // Ellbogen (wohin sie zeigen) und Handflächen, gleicher Rahmen
  pl: [[0, null], [0.45, [1, -0.2, -0.7]], [1.45, [1, 0, -0.4]], [1.8, [1, 0.2, 0.1]], [2.1, [1, 0.35, 0.3]], [2.4, [1, -0.3, -0.4]], [2.85, null], [3.4, null]],
  pr: [[0, null], [0.45, [-1, -0.2, -0.7]], [1.45, [-1, 0, -0.4]], [1.8, [-1, 0.2, 0.1]], [2.1, [-1, 0.35, 0.3]], [2.3, [-1, 0.1, 0]], [2.55, [-1, -0.4, -0.2]], [2.88, [-1, -0.3, -0.4]], [3.4, null]],
  fl: [[0, null], [0.45, [0, 0.2, -1]], [1.45, [0, 0.2, -1]], [2.1, [-1, 0, 0.2]], [2.85, null], [3.4, null]],
  fr: [[0, null], [0.45, [0, 0.2, -1]], [1.45, [0, 0.2, -1]], [2.1, [1, 0, 0.2]], [2.55, [0.3, 0, -1]], [2.88, [0.3, -0.5, -1]], [3.4, null]],
  // Rumpf nach vorn (Grad; beim Greifen schaut er auf den Saum), Kopf (Grad, plus = gesenkt), Schultern (m, minus = tief: Regel 4 bei Armen über dem Kopf)
  n: [[0, 0], [0.45, 7], [0.95, 5], [1.45, 2], [1.8, 0], [2.1, -2], [2.6, 0], [3.4, 0]],
  k: [[0, 0], [0.45, 16], [0.95, 13], [1.45, 8], [1.8, 3], [2.1, 0], [2.6, 0], [3.4, 0]],
  hub: [[0, 0], [1.6, 0], [2.1, -0.012], [2.6, 0], [3.4, 0]],
  // Schultergürtel hebt sich mit dem Oberarm nur zu diesem Anteil (Regel 4, Devin 20.11.: bei Armen über dem Kopf die Schulter nicht zum Ohr; der Arm dreht im Gelenk)
  mit: [[0, 1], [1.45, 1], [1.8, 0.35], [2.2, 0.35], [2.6, 1], [3.4, 1]],
  // Stoff: Rolllinie (Ruhe-Höhe, Saum 0,955), Wulst, Ärmel
  roll: [[0.45, 0.955], [0.95, 1.14], [1.45, 1.36], [1.8, 1.645]],   // oben am Halsausschnitt genau dann, wenn die Hände dort vorbeikommen: der Stoff geht vom Körper in die Hände
  wulst: [[0.45, 0], [0.7, 1], [1.45, 1], [1.78, 0]],
  kopf: [[1.45, 0], [1.8, 1]]
};
// Hermite durch die Punkte (Tangenten aus den Nachbarn, an den Enden 0): Ort und Tempo stetig. werte: Zahlen oder Arrays (schon aufgelöst)
function azKurve(spur, werte, t) {
  if (typeof werte[0] === 'number') return azKurve(spur, werte.map((x) => [x]), t)[0];
  const n = spur.length;
  if (t <= spur[0][0]) return werte[0];
  if (t >= spur[n - 1][0]) return werte[n - 1];
  let i = 0; while (t > spur[i + 1][0]) i++;
  const t0 = spur[i][0], t1 = spur[i + 1][0], h = t1 - t0, u = (t - t0) / h, u2 = u * u, u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
  // Tangente aus den Nachbarn; 0 an den Enden und wo die Werte umkehren oder stehen bleiben (kein Überschwingen über einen Halt hinaus)
  const steig = (j, k) => { if (j <= 0 || j >= n - 1) return 0; const a = werte[j][k] - werte[j - 1][k], c = werte[j + 1][k] - werte[j][k]; if (a * c <= 1e-12) return 0; return (werte[j + 1][k] - werte[j - 1][k]) / (spur[j + 1][0] - spur[j - 1][0]); };
  const eins = (k) => h00 * werte[i][k] + h10 * h * steig(i, k) + h01 * werte[i + 1][k] + h11 * h * steig(i + 1, k);
  return werte[0].map((_, k) => eins(k));
}
export function ausziehPose(pose, t, o = {}) {
  const H = o.H || 0, links = V(Math.cos(H), 0, -Math.sin(H)), vorn = V(Math.sin(H), 0, Math.cos(H)), oben = V(0, 1, 0), b = pose.becken;
  const zuRahmen = (v, ort) => { const d = ort ? v.clone().sub(b) : v; return [d.dot(links), d.dot(oben), d.dot(vorn)]; };
  const ausRahmen = (a, ort) => { const v = links.clone().multiplyScalar(a[0]).addScaledVector(oben, a[1]).addScaledVector(vorn, a[2]); return ort ? v.add(b) : v; };
  const spur = (name, standard, ort) => { const s = AZ_SPUR[name]; return azKurve(s, s.map((k) => (k[1] == null ? standard : k[1])), t); };
  const p = Object.assign({}, pose);
  const hand = {}, pol = {}, fl = {};
  for (const s of ['l', 'r']) {
    hand[s] = ausRahmen(spur('h' + s, zuRahmen(pose.hand[s], true)), true);
    pol[s] = ausRahmen(spur('p' + s, zuRahmen(pose.ellbogenPol[s].clone().normalize()))).normalize();
    if (pose.handflaeche) fl[s] = ausRahmen(spur('f' + s, zuRahmen(pose.handflaeche[s].clone().normalize()))).normalize();
  }
  p.hand = hand; p.ellbogenPol = pol; if (pose.handflaeche) p.handflaeche = fl;
  const neig = spur('n', 0) * RAD, kopfN = spur('k', 0), hub = spur('hub', 0);
  if (neig && p.rumpf && p.rumpf.basis) p.rumpf = Object.assign({}, p.rumpf, { basis: p.rumpf.basis.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), neig)) });
  if (kopfN) p.kopf = Object.assign({}, p.kopf, { neigung: ((p.kopf && p.kopf.neigung) || 0) + kopfN });
  if (hub) p.schulterHub = (p.schulterHub || 0) + hub;
  const mit = spur('mit', 1); if (mit < 0.999) p.schulterMit = { l: mit, r: mit };
  const L = AUSZIEHEN, faust = { l: t > 0.4 && t < 2.4, r: t > 0.4 && t < L.wurf };
  if (faust.l || faust.r) p.faust = Object.assign({}, p.faust, faust);
  // Stoff
  const roll = t < 0.45 ? -1 : spur('roll', 0.955), wulst = t < 0.45 ? 0 : spur('wulst', 0), kopf = spur('kopf', 0);
  let buendel = null;
  if (t > 1.5) {
    const s = glaettung((t - 1.5) / 0.4);
    if (t < L.wurf) buendel = { s, halt: t < 2.15 ? 0 : glaettung((t - 2.15) / 0.3) };   // halt: 0 = zwischen beiden Händen, 1 = in der rechten
    else {
      const ab = L.ablage, ziel = V(0, 0, 0).addScaledVector(links, ab[0]).addScaledVector(vorn, ab[1]);
      buendel = { s: 1, flug: Math.min(1, (t - L.wurf) / (L.landung - L.wurf)), ziel, liegt: t >= L.landung, platt: glaettung((t - L.landung) / 0.08) };
    }
  }
  return { pose: p, stoff: { roll, wulst, kopf, buendel, fertig: t >= L.dauer } };
}
// Endzustand ohne Animation (Bewegung reduzieren): kein Shirt, das Bündel liegt schon
export function ausziehEnde(o = {}) {
  const H = o.H || 0, links = V(Math.cos(H), 0, -Math.sin(H)), vorn = V(Math.sin(H), 0, Math.cos(H)), ab = AUSZIEHEN.ablage;
  return { roll: 9, wulst: 0, kopf: 1, buendel: { s: 1, flug: 1, ziel: V(0, 0, 0).addScaledVector(links, ab[0]).addScaledVector(vorn, ab[1]), liegt: true, platt: 1 }, fertig: true };
}

/* ---------- Material ---------- */
export const FARBEN = {
  haut: 0xc4927a, hose: 0x1b1c20, schuh: 0xdcdedf, haar: 0x1c1612, dkGold: 0xc29c5e, oberteil: 0x7c8086, socke: 0xf3f3f1,   // Devins Look: graues Tanktop, schwarze Shorts, weiße Socken
  gold: 0xffa53a, metall: 0xb4bcc6, scheibe: 0x2a2f36,
  holz: 0x39404a, polster: 0x232a33, boden: 0x12161c, linie: 0x6b7077, cyan: 0x35c6d4, glut: 0xff7a1a
};
function mat(farbe, opt = {}) { return new THREE.MeshStandardMaterial(Object.assign({ color: farbe, roughness: 0.55, metalness: 0.05 }, opt)); }

/* ---------- Figur (Meshes zwischen Gelenkpunkten) ---------- */
// Muskel → Körperteile, die golden leuchten
export const MUSKEL_TEILE = {
  brust: ['brustkorb'], lat: ['ruecken'], oberer_ruecken: ['ruecken'], trapez: ['nacken', 'ruecken'],
  schulter_vorne: ['schulter_l', 'schulter_r'], schulter_seite: ['schulter_l', 'schulter_r'], schulter_hinten: ['schulter_l', 'schulter_r'],
  bizeps: ['oberarm_l', 'oberarm_r'], trizeps: ['oberarm_l', 'oberarm_r'], unterarme: ['unterarm_l', 'unterarm_r'],
  quadrizeps: ['oberschenkel_l', 'oberschenkel_r'], beinbeuger: ['oberschenkel_l', 'oberschenkel_r'], gesaess: ['gesaess_l', 'gesaess_r'],
  adduktoren: ['oberschenkel_l', 'oberschenkel_r'], abduktoren: ['gesaess_l', 'gesaess_r'], waden: ['unterschenkel_l', 'unterschenkel_r'],
  bauch: ['bauch'], seitlicher_rumpf: ['bauch'], unterer_ruecken: ['bauch']
};
// Kleidung über einem Muskel leuchtet mit
export const LEUCHTET_MIT = { hosenbein_l: 'oberschenkel_l', hosenbein_r: 'oberschenkel_r', hosenbund: 'gesaess_l' };

// Drehkörper aus einem Profil [Anteil der Länge -0,5…0,5, Radius in m]; Länge 1, Enden geschlossen
function drehkoerper(punkte, seg = 18) {
  const p = [new THREE.Vector2(0, -0.5), ...punkte.map(([y, r]) => new THREE.Vector2(r, y)), new THREE.Vector2(0, 0.5)];
  return new THREE.LatheGeometry(p, seg);
}
// Arm- und Beinform: Radius am Anfang, dickste Stelle (bei Anteil pm), Ende; Enden rund (keine Kante am Gelenk).
// kappe: wie lang die Rundung an den Enden ist (Anteil); klein = Glied geht fast ohne Einschnürung ins Gelenk über
function glied(r0, rMax, r1, pm, kappe = 0.08) {
  const p = [];
  const us = [0.004, 0.015, 0.03, 0.05, 0.08, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85, 0.92, 0.95, 0.97, 0.985, 0.996];
  for (const u of us) {
    const basis = u < pm ? r0 + (rMax - r0) * Math.sin(Math.PI / 2 * u / pm) : r1 + (rMax - r1) * Math.cos(Math.PI / 2 * (u - pm) / (1 - pm));
    const rand = Math.min(u, 1 - u) / kappe;
    p.push([u - 0.5, basis * (rand >= 1 ? 1 : Math.sqrt(1 - (1 - rand) * (1 - rand)))]);
  }
  return drehkoerper(p, 24);
}
/* ---------- Muskulöser Rumpf: eine Fläche aus Querschnitten + Muskeln ---------- */
// Rumpf-Rahmen: x = links, y = Höhe über dem Becken, z = vorn. Der Rumpf ist starr (Becken bis Hals).
// Profil: Höhe, halbe Breite, Tiefe vorn, Tiefe hinten, Rundung (2 = Ellipse, mehr = eckiger). Unten Becken/Po, oben Hals.
const RUMPF_PROFIL = [
  [-0.135, 0.0, 0.0, 0.0, 2.0], [-0.128, 0.07, 0.04, 0.05, 2.0], [-0.112, 0.125, 0.064, 0.078, 2.2], [-0.078, 0.152, 0.08, 0.092, 2.3],
  [-0.038, 0.162, 0.089, 0.095, 2.3], [0.0, 0.155, 0.094, 0.089, 2.2], [0.06, 0.143, 0.097, 0.083, 2.2], [0.12, 0.137, 0.098, 0.083, 2.2],
  [0.18, 0.139, 0.101, 0.087, 2.3], [0.24, 0.149, 0.106, 0.093, 2.4], [0.30, 0.165, 0.11, 0.1, 2.5], [0.36, 0.18, 0.112, 0.106, 2.6],
  [0.41, 0.186, 0.11, 0.108, 2.6], [0.46, 0.178, 0.1, 0.104, 2.6], [0.50, 0.15, 0.083, 0.094, 2.4], [0.535, 0.105, 0.066, 0.075, 2.2],
  [0.56, 0.062, 0.05, 0.056, 2.0], [0.575, 0.0, 0.0, 0.0, 2.0]
];
const glattStufe = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const gauss = (u) => Math.exp(-u * u);
const fenster = (h, a, b, w) => glattStufe((h - a + w) / w) * (1 - glattStufe((h - b) / w));
// Querschnitt in Höhe h (Catmull-Rom zwischen den Zeilen, damit keine Kanten entstehen)
function profil(h) {
  const P = RUMPF_PROFIL;
  let i = 0; while (i < P.length - 2 && h > P[i + 1][0]) i++;
  const u = Math.max(0, Math.min(1, (h - P[i][0]) / (P[i + 1][0] - P[i][0])));
  const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
  const out = [];
  for (let k = 1; k <= 4; k++) out.push(Math.max(0, 0.5 * (2 * b[k] + (-a[k] + c[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * u * u * u)));
  return out;
}
// Muskeln als Beulen und Rinnen (in m nach außen). vorn/hinten: 0…1, wie weit der Punkt auf Vorder-/Rückseite liegt
function muskelRelief(x, h, vorn, hinten) {
  const ax = Math.abs(x);
  let d = 0;
  // Brust: zwei Brustmuskeln mit klarer Unterkante, Rinne am Brustbein
  const brustH = h > 0.405 ? gauss((h - 0.405) / 0.055) : Math.exp(-Math.pow((0.405 - h) / 0.05, 4));
  d += vorn * 0.02 * gauss((ax - 0.08) / 0.065) * brustH;
  d -= vorn * 0.005 * gauss(x / 0.012) * fenster(h, 0.3, 0.47, 0.03);
  // Sixpack: drei Reihen, Mittellinie
  const bauch = vorn * fenster(h, 0.035, 0.285, 0.03);
  let reihen = 0; for (const hr of [0.07, 0.148, 0.226]) reihen += Math.exp(-Math.pow((h - hr) / 0.033, 4));
  d += bauch * 0.008 * Math.exp(-Math.pow((ax - 0.036) / 0.027, 4)) * reihen;
  d -= bauch * 0.004 * gauss(x / 0.008);
  // Seitliche Bauchmuskeln
  d += 0.006 * gauss((ax - 0.13) / 0.03) * gauss((h - 0.12) / 0.07) * (1 - 0.5 * hinten);
  // Latissimus: breite Flügel unter den Armen
  d += hinten * 0.022 * gauss((ax - 0.115) / 0.055) * gauss((h - 0.36) / 0.08);
  // Wirbelsäule: Rinne, daneben die Rückenstrecker
  d -= hinten * 0.008 * gauss(x / 0.014) * fenster(h, 0.0, 0.48, 0.04);
  d += hinten * 0.008 * gauss((ax - 0.032) / 0.018) * gauss((h - 0.12) / 0.09);
  // Trapez: vom Nacken zur Schulter
  d += (0.4 + 0.6 * hinten) * 0.018 * gauss((ax - 0.06) / 0.05) * gauss((h - 0.515) / 0.035);
  // Gesäß: zwei runde Backen, Rinne in der Mitte
  d += hinten * 0.036 * gauss((ax - 0.07) / 0.06) * gauss((h + 0.052) / 0.048);
  d -= hinten * 0.012 * gauss(x / 0.013) * (1 - glattStufe((h + 0.03) / 0.03));
  return d;
}
// Punkt auf der Rumpf-Fläche: Höhe h, Winkel w (0 = vorn, π/2 = links), aus = zusätzlich nach außen (für Bund und Gurt)
export function rumpfPunkt(h, w, aus = 0) {
  const [W, Df, Db, n] = profil(h);
  const s = Math.sin(w), c = Math.cos(w), e = 2 / n, D = c >= 0 ? Df : Db;
  const x = W * Math.sign(s) * Math.pow(Math.abs(s), e);
  const z = D * Math.sign(c) * Math.pow(Math.abs(c), e);
  let nx = x / (W * W + 1e-6), nz = z / (D * D + 1e-6);
  const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
  const d = muskelRelief(x, h, glattStufe((c - 0.15) / 0.45), glattStufe((-c - 0.15) / 0.45)) * Math.min(1, W / 0.06) + aus;
  return V(x + nx * d, h, z + nz * d);
}
// Ein Stück der Fläche (Höhe h0…h1, Winkel w0…w1). Normalen aus der Fläche selbst, damit Nähte zwischen Stücken nicht auffallen
function rumpfStueck(h0, h1, w0, w1, nh, nw) {
  const pos = [], nor = [], idx = [], e = 1e-3;
  for (let i = 0; i <= nh; i++) {
    const h = h0 + (h1 - h0) * i / nh;
    for (let j = 0; j <= nw; j++) {
      const w = w0 + (w1 - w0) * j / nw;
      const p = rumpfPunkt(h, w);
      const n = rumpfPunkt(h, w + e).sub(rumpfPunkt(h, w - e)).cross(rumpfPunkt(h + e, w).sub(rumpfPunkt(h - e, w)));
      if (n.lengthSq() < 1e-14) n.set(0, h > 0.2 ? 1 : -1, 0);
      n.normalize();
      pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z);
    }
  }
  for (let i = 0; i < nh; i++) for (let j = 0; j < nw; j++) {
    const a = i * (nw + 1) + j, b = a + 1, c = a + nw + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  return geo;
}
// Ring um den Rumpf in Höhe h (Hosenbund, Gurt): r = Dicke, hoch = Streckung nach oben/unten
export function rumpfRing(h, aus, r, hoch = 1) {
  const pkt = [];
  for (let j = 0; j < 72; j++) { const p = rumpfPunkt(h, j / 72 * Math.PI * 2, aus); p.y = 0; pkt.push(p); }
  const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pkt, true), 120, r, 10, true);
  geo.scale(1, hoch, 1); geo.translate(0, h, 0);
  return geo;
}
// Deltamuskel: Kappe über dem Schultergelenk, läuft weich in den Oberarm aus (y = 0 am Gelenk, -y = Richtung Ellbogen)
const DELTA = new THREE.LatheGeometry([[0, 0.065], [0.03, 0.06], [0.05, 0.05], [0.066, 0.035], [0.074, 0.015], [0.076, -0.01], [0.073, -0.04],
  [0.066, -0.07], [0.06, -0.1], [0.057, -0.13], [0.055, -0.15], [0, -0.155]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 32);   // von unten nach oben, sonst zeigen die Flächen nach innen
// Hosenbein: oben rund (geht ins Becken über), unten gerader Saum; Länge 1 vom Hüftgelenk abwärts
const HOSENBEIN = drehkoerper([[-0.5, 0.05], [-0.47, 0.075], [-0.42, 0.09], [-0.34, 0.097], [0.0, 0.096], [0.5, 0.093]], 22);
const SEITE = 1.83;   // Winkel, an dem Vorder- und Rückseite aneinanderstoßen (etwas hinter der Flanke)
const BUND = 0.02;    // Oberkante der Shorts über dem Becken

// DK-Logo (Pfade wie im App-Symbol) als Textur für die Shorts
function logoTextur() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#e2bf7e'); g.addColorStop(1, '#a8834a');
  x.fillStyle = g; x.translate(128, 64); x.scale(0.4, 0.4); x.translate(-297, -256);
  x.fill(new Path2D('M132 150h76c62 0 104 42 104 106s-42 106-104 106h-76zM178 196v120h28c35 0 58-24 58-60s-23-60-58-60z'));
  x.fill(new Path2D('M300 150h46v86l62-86h54l-74 98 78 114h-56l-64-96v96h-46z'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

const M4 = new THREE.Matrix4();

export class Figur {
  constructor() {
    this.gruppe = new THREE.Group();
    this.teile = {};
    const haut = mat(FARBEN.haut, { roughness: 0.6, metalness: 0.02 });
    const hose = mat(FARBEN.hose, { roughness: 0.72 });
    const schuh = mat(FARBEN.schuh, { roughness: 0.5 });
    const gold = mat(FARBEN.dkGold, { roughness: 0.35, metalness: 0.6, emissive: FARBEN.dkGold, emissiveIntensity: 0.15 });
    // Arbeitende Muskeln: leuchten orange-gold, je stärker die Anspannung, desto heller (siehe glut())
    this.matMuskel = mat(FARBEN.gold, { emissive: FARBEN.glut, emissiveIntensity: 0.5, roughness: 0.32, metalness: 0.12 });
    const teil = (name, geo, matl, laenge = 1) => {
      const m = new THREE.Mesh(geo, matl); m.castShadow = true;
      m.userData.laenge = laenge; m.userData.mat = matl;
      this.gruppe.add(m); if (name) this.teile[name] = m; return m;
    };
    const kapsel = (name, r, matl, laenge) => teil(name, new THREE.CapsuleGeometry(r, laenge, 6, 14), matl, laenge);
    const kugel = (name, r, matl) => teil(name, new THREE.SphereGeometry(r, 20, 14), matl);
    // Rumpf aus Stücken derselben Fläche: so leuchten Brust, Rücken, Bauch und Po einzeln (arbeitende Muskeln, Coach erklärt)
    this.rumpfTeile = [];
    const rumpfTeil = (name, geo, matl) => { const m = teil(name, geo, matl); this.rumpfTeile.push(m); return m; };
    rumpfTeil('bauch', rumpfStueck(BUND, 0.27, 0, Math.PI * 2, 16, 56), haut);
    rumpfTeil('brustkorb', rumpfStueck(0.27, 0.575, -SEITE, SEITE, 22, 34), haut);
    rumpfTeil('ruecken', rumpfStueck(0.27, 0.575, SEITE, Math.PI * 2 - SEITE, 22, 30), haut);
    rumpfTeil('hosenbund', rumpfStueck(-0.135, BUND, -SEITE, SEITE, 16, 30), hose);
    rumpfTeil('gesaess_l', rumpfStueck(-0.135, BUND, SEITE, Math.PI, 16, 16), hose);
    rumpfTeil('gesaess_r', rumpfStueck(-0.135, BUND, Math.PI, Math.PI * 2 - SEITE, 16, 16), hose);
    // Bund der Shorts: läuft ringsum am Körper entlang
    rumpfTeil(null, rumpfRing(BUND - 0.004, 0.002, 0.008, 2.2), mat(0x34383f, { roughness: 0.55 }));
    kapsel('nacken', 0.056, haut, 0.08);
    // Kopf leicht oval, Haare als Kappe nach hinten gekippt (zeigt, wohin die Figur schaut)
    const kopf = kugel('kopf', MASS.kopf, haut); kopf.scale.set(0.9, 1.08, 1);
    const haarForm = new THREE.SphereGeometry(MASS.kopf * 1.05, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.52); haarForm.rotateX(-0.5);
    const haar = new THREE.Mesh(haarForm, mat(FARBEN.haar, { roughness: 0.9 })); haar.castShadow = true; kopf.add(haar);
    // DK außen auf dem linken Hosenbein
    this.logo = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.05), new THREE.MeshStandardMaterial({
      map: logoTextur(), transparent: true, alphaTest: 0.05, roughness: 0.35, metalness: 0.5,
      emissive: 0xc29c5e, emissiveIntensity: 0.25, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.logo.material.emissiveMap = this.logo.material.map;
    this.gruppe.add(this.logo);
    this.handRuecken = {};
    for (const s of ['l', 'r']) {
      // Muskulös, aber natürlich: Bizeps/Trizeps, kräftige Unterarme, runde Schultern, Oberschenkel und Waden mit Form
      teil('oberarm_' + s, glied(0.058, 0.066, 0.045, 0.38, 0.035), haut); teil('unterarm_' + s, glied(0.046, 0.052, 0.031, 0.2, 0.035), haut);
      const hand = kugel('hand_' + s, 1, haut); hand.scale.set(0.043, 0.052, 0.03);
      // Goldene Knöchel-Leiste auf dem Handrücken: zeigt, ob Ober- oder Untergriff
      const leiste = new THREE.CapsuleGeometry(0.008, 0.05, 4, 8); leiste.rotateZ(Math.PI / 2);
      this.handRuecken[s] = teil(null, leiste, gold);
      teil('schulter_' + s, DELTA, haut);
      teil('oberschenkel_' + s, glied(0.082, 0.089, 0.055, 0.28, 0.035), haut); teil('unterschenkel_' + s, glied(0.052, 0.061, 0.034, 0.27, 0.035), haut);
      teil('hosenbein_' + s, HOSENBEIN, hose);
      kapsel('fuss_' + s, 0.04, schuh, MASS.fussLaenge * 0.8);
      kugel('knie_' + s, 0.055, haut); kugel('ellbogen_' + s, 0.046, haut);
    }
    // Coach erklärt: das Körperteil, um das es gerade geht, leuchtet in der Farbe des Hinweises
    this.matHinweis = mat(FARBEN.cyan, { emissive: FARBEN.cyan, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.1 });
    this.markiere([]);
  }
  markiere(muskeln) { this.muskeln = muskeln || []; this.hervor = null; this.materialien(); }
  // namen: Figur-Teile (z. B. 'knie_l', 'ruecken'); leer = nichts hervorheben
  hebeHervor(namen, farbe) {
    this.hervor = namen && namen.length ? new Set(namen) : null;
    if (farbe != null) { this.matHinweis.color.set(farbe); this.matHinweis.emissive.set(farbe); }
    this.materialien();
  }
  materialien() {
    const an = new Set();
    for (const m of this.muskeln) for (const t of MUSKEL_TEILE[m] || []) an.add(t);
    const h = this.hervor;
    for (const [name, mesh] of Object.entries(this.teile)) {
      mesh.material = h && (h.has(name) || h.has(LEUCHTET_MIT[name])) ? this.matHinweis : an.has(name) || an.has(LEUCHTET_MIT[name]) ? this.matMuskel : mesh.userData.mat;
    }
  }
  // Während ein Körperteil erklärt wird, glühen die Muskeln nur leise (damit der Hinweis heraussticht)
  glut(staerke) { this.matMuskel.emissiveIntensity = this.hervor ? 0.15 : 0.25 + 0.9 * staerke; }
  // Teil zwischen A und B legen; quer = Richtung der Breite (für ovalen Querschnitt), bx/bz = Breite/Tiefe
  static setzeKapsel(mesh, A, B, quer = null, bx = 1, bz = bx) {
    const d = B.clone().sub(A); const l = Math.max(d.length(), 1e-4);
    const y = d.divideScalar(l);
    mesh.position.copy(A).add(B).multiplyScalar(0.5);
    const x = quer ? quer.clone().sub(y.clone().multiplyScalar(quer.dot(y))) : null;
    if (x && x.lengthSq() > 1e-8) { x.normalize(); mesh.quaternion.setFromRotationMatrix(M4.makeBasis(x, y, x.clone().cross(y))); }
    else mesh.quaternion.setFromUnitVectors(V(0, 1, 0), y);
    mesh.scale.set(bx, Math.max(l / mesh.userData.laenge, 0.01), bz);
  }
  stelle(g) {
    const T = this.teile, K = Figur.setzeKapsel, R = g.R;
    for (const m of this.rumpfTeile) { m.position.copy(g.becken); m.quaternion.copy(R.q); }
    K(T.nacken, g.brust, g.nacken.clone().add(R.oben.clone().multiplyScalar(0.02)));
    T.kopf.position.copy(g.kopf); T.kopf.quaternion.copy(g.kopfQ);
    // Logo: außen auf dem linken Hosenbein, Schrift läuft quer zum Bein
    const bein = g.knie.l.clone().sub(g.huefte.l).normalize(), hoch = bein.clone().negate();
    const aussen = R.links.clone().sub(bein.clone().multiplyScalar(R.links.dot(bein))).normalize();
    this.logo.quaternion.setFromRotationMatrix(M4.makeBasis(hoch.clone().cross(aussen), hoch, aussen));
    this.logo.position.copy(g.huefte.l).lerp(g.knie.l, 0.2).add(aussen.multiplyScalar(0.1));
    for (const s of ['l', 'r']) {
      K(T['oberarm_' + s], g.schulter[s], g.ellbogen[s]);
      K(T['unterarm_' + s], g.ellbogen[s], g.handgelenk[s]);
      const a = g.handFinger[s], quer = g.handAchse[s].clone().cross(g.handRuecken[s]).normalize(), n = quer.clone().cross(a).normalize(), hand = T['hand_' + s];
      hand.quaternion.setFromRotationMatrix(M4.makeBasis(quer, a, n));
      hand.position.copy(g.handMitte[s]);
      this.handRuecken[s].quaternion.copy(hand.quaternion);
      this.handRuecken[s].position.copy(g.handMitte[s]).add(n.clone().multiplyScalar(0.026)).add(a.clone().multiplyScalar(0.01));
      // Schulter (Deltamuskel): runde Kappe über dem Gelenk, geht mit dem Oberarm mit
      const arm = g.ellbogen[s].clone().sub(g.schulter[s]).normalize();
      T['schulter_' + s].position.copy(g.schulter[s]).add(R.links.clone().multiplyScalar(s === 'l' ? -0.006 : 0.006));
      T['schulter_' + s].quaternion.setFromUnitVectors(V(0, -1, 0), arm);
      T['ellbogen_' + s].position.copy(g.ellbogen[s]);
      K(T['oberschenkel_' + s], g.huefte[s], g.knie[s]);
      K(T['hosenbein_' + s], g.huefte[s].clone().sub(g.knie[s].clone().sub(g.huefte[s]).multiplyScalar(0.06)), g.huefte[s].clone().lerp(g.knie[s], 0.42));
      K(T['unterschenkel_' + s], g.knie[s], g.knoechel[s]);
      T['knie_' + s].position.copy(g.knie[s]);
      K(T['fuss_' + s], g.ferse[s], g.zehe[s]);
    }
  }
}

/* ---------- Geräte ---------- */
// Abgerundeter Quader (Verfahren wie RoundedBoxGeometry in three.js): Polster mit weichen Kanten, Rahmen aus Vierkantrohr.
// Die mittlere Reihe jeder Seite bildet die flache Fläche, die übrigen Punkte liegen auf den Rundungen. Je Maß nur einmal gebaut
const _rund = new Map();
export function rundGeo(w, h, d, r, teile = 2) {
  r = Math.max(0.0005, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  const key = [w, h, d, r].map((x) => x.toFixed(4)).join(',') + ',' + teile;
  if (_rund.has(key)) return _rund.get(key);
  const n = teile * 2 + 1, geo = new THREE.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed();
  const pos = geo.attributes.position, nor = geo.attributes.normal, p = V(), q = V(), halb = 0.5 / n, kern = V(w / 2 - r, h / 2 - r, d / 2 - r);
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    q.set(p.x - Math.sign(p.x) * halb, p.y - Math.sign(p.y) * halb, p.z - Math.sign(p.z) * halb).normalize();
    pos.setXYZ(i, kern.x * Math.sign(p.x) + q.x * r, kern.y * Math.sign(p.y) + q.y * r, kern.z * Math.sign(p.z) + q.z * r);
    nor.setXYZ(i, q.x, q.y, q.z);
  }
  _rund.set(key, geo); return geo;
}
// Hantelscheibe aus Gummi: Rand, vertiefte Fläche, Nabe mit Loch (Achse Y wie CylinderGeometry, Radius r, Dicke d)
const _scheiben = new Map();
export function scheibenGeo(r, d) {
  const key = r.toFixed(3) + ',' + d.toFixed(3);
  if (_scheiben.has(key)) return _scheiben.get(key);
  const h = d / 2, loch = Math.min(0.026, r * 0.3), nabe = Math.min(r * 0.32, loch + 0.03);
  // Profil gegen den Uhrzeigersinn (Radius, Höhe): unten nach außen, außen hoch, oben nach innen, im Loch hinunter (so zeigen die Flächen nach außen)
  const pkt = [[loch, -h], [nabe, -h], [nabe + 0.01, -0.68 * h], [r * 0.84, -0.68 * h], [r * 0.9, -h], [r - 0.004, -h], [r, -h + 0.004], [r, h - 0.004], [r - 0.004, h],
    [r * 0.9, h], [r * 0.84, 0.68 * h], [nabe + 0.01, 0.68 * h], [nabe, h], [loch, h], [loch, -h]];
  const geo = new THREE.LatheGeometry(pkt.map(([x, y]) => new THREE.Vector2(x, y)), 40);
  _scheiben.set(key, geo); return geo;
}
// Wie ein Teil liegt: vom Ursprung entlang Y (Zylinder, Rohr) zwischen A und B
function legeZwischen(o, A, B, laengeSkalieren = true) {
  const d = B.clone().sub(A); const l = Math.max(d.length(), 1e-4);
  o.position.copy(A).add(B).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(V(0, 1, 0), d.divideScalar(l));
  if (laengeSkalieren) o.scale.set(1, l, 1);
  return l;
}

// ---- DK Line: Hilfen für die neuen Bauteile (je Maß nur einmal gebaut, wie rundGeo) ----
const _zylinder = new Map(), _holme = new Map(), _polsterGeos = new Map(), _schilder = new Map();
export function zylGeo(r, l, seg = 20) {
  const key = r.toFixed(4) + ',' + l.toFixed(4) + ',' + seg;
  if (!_zylinder.has(key)) _zylinder.set(key, new THREE.CylinderGeometry(r, r, l, seg));
  return _zylinder.get(key);
}
// Polster mit gerundeten Kanten (2,5 cm) und feiner Goldnaht (6 mm breit, 4,5 cm vom Rand) auf beiden großen Flächen. Außenmaße wie rundGeo(w, h, d).
// Hier nur die Naht (je Fläche vier Leisten als eine Geometrie, also zwei Geometrien); der Polsterkörper selbst ist rundGeo mit mPolster. Leer, wenn das Polster zu klein für eine Naht ist
function polsterGeo(w, h, d) {
  const key = [w, h, d].map((x) => x.toFixed(4)).join(',');
  if (_polsterGeos.has(key)) return _polsterGeos.get(key);
  const ext = [w, h, d], t = ext.indexOf(Math.min(w, h, d)), u = (t + 1) % 3, v = (t + 2) % 3, eu = ext[u] / 2 - 0.045, ev = ext[v] / 2 - 0.045, ergebnis = [];
  if (eu > 0.03 && ev > 0.03) {
    const leiste = (cu, cv, lu, lv, ct) => {
      const s = [0, 0, 0], c = [0, 0, 0]; s[u] = lu; s[v] = lv; s[t] = 0.0016; c[u] = cu; c[v] = cv; c[t] = ct;
      return new THREE.BoxGeometry(s[0], s[1], s[2]).toNonIndexed().translate(c[0], c[1], c[2]);
    };
    for (const st of [-1, 1]) {   // je Fläche eine Geometrie: vier Leisten
      const ct = st * (ext[t] / 2 + 0.0004), teile = [leiste(0, ev, 2 * eu, 0.006, ct), leiste(0, -ev, 2 * eu, 0.006, ct), leiste(eu, 0, 0.006, 2 * ev, ct), leiste(-eu, 0, 0.006, 2 * ev, ct)];
      let n = 0; for (const g of teile) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
      for (const g of teile) { const p = g.attributes.position, q = g.attributes.normal; for (let i = 0; i < p.count; i++, o++) { pos.set([p.getX(i), p.getY(i), p.getZ(i)], o * 3); nor.set([q.getX(i), q.getY(i), q.getZ(i)], o * 3); } }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); ergebnis.push(geo);
    }
  }
  _polsterGeos.set(key, ergebnis); return ergebnis;
}
// Typenschild (Textur): schwarz, Goldrahmen, DK-Logo links (Pfade wie logoTextur), Übungsname groß, Muskelgruppe klein. Ohne Browser (Node-Prüfungen) ein schlichtes dunkles Material
function schildMaterial(titel, untertitel) {
  const key = titel + '|' + untertitel;
  if (_schilder.has(key)) return _schilder.get(key);
  let m;
  if (typeof document === 'undefined') m = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.5, metalness: 0.3 });
  else {
    const c = document.createElement('canvas'); c.width = 720; c.height = 320;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 720, 320);
    g.addColorStop(0, '#f1d684'); g.addColorStop(0.5, '#b58c2c'); g.addColorStop(1, '#e8c66e');
    x.fillStyle = '#0d0e10'; x.fillRect(0, 0, 720, 320);
    x.strokeStyle = g; x.lineWidth = 14; x.strokeRect(12, 12, 696, 296);
    x.save(); x.fillStyle = g; x.translate(122, 160); x.scale(0.62, 0.62); x.translate(-299, -256);
    x.fill(new Path2D('M132 150h76c62 0 104 42 104 106s-42 106-104 106h-76zM178 196v120h28c35 0 58-24 58-60s-23-60-58-60z'));
    x.fill(new Path2D('M300 150h46v86l62-86h54l-74 98 78 114h-56l-64-96v96h-46z'));
    x.restore();
    x.fillStyle = g; x.fillRect(236, 44, 4, 232);
    x.textAlign = 'left'; x.textBaseline = 'middle';
    const fam = '"Helvetica Neue", Arial, sans-serif', breite = 430, passt = (txt, s) => { x.font = '800 ' + s + 'px ' + fam; return Math.min(s, Math.floor(s * breite / x.measureText(txt).width)); };
    const wort = titel.split(' '), ein = passt(titel, 76);
    x.fillStyle = '#f4f1ea';
    if (wort.length < 2 || ein >= 44) { x.font = '800 ' + ein + 'px ' + fam; x.fillText(titel, 262, untertitel ? 120 : 160); }
    else {
      const mitte = Math.ceil(wort.length / 2), l1 = wort.slice(0, mitte).join(' '), l2 = wort.slice(mitte).join(' '), s = Math.min(passt(l1, 62), passt(l2, 62));
      x.font = '800 ' + s + 'px ' + fam; x.fillText(l1, 262, 98); x.fillText(l2, 262, 98 + s * 1.05);
    }
    if (untertitel) { x.fillStyle = '#d4af37'; x.font = '600 34px ' + fam; x.fillText(untertitel, 262, 250); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.25, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.35 });
  }
  _schilder.set(key, m); return m;
}

export class Geraete {
  constructor() {
    this.gruppe = new THREE.Group();
    this.dyn = [];      // pro Bild neu gesetzte Teile
    // Pulverbeschichteter Stahl, Leder, Chrom, Gummi. Mit der Umgebung der Ansicht (spiegeln()) glänzen sie wie echte Geräte
    this.mMetall = mat(0xe2e6ea, { metalness: 1, roughness: 0.2 });          // Chrom: Stangen, Hülsen, Führungen
    this.mScheibe = mat(0x1c1e22, { roughness: 0.66, metalness: 0.06 });    // Gummi: Hantelscheiben, Räder
    this.mPolster = mat(0x18191c, { roughness: 0.46, metalness: 0 });       // Leder
    this.mRahmen = mat(0x2a2e35, { metalness: 0.3, roughness: 0.46 });      // Rahmen: Stahl, pulverbeschichtet (Lack, darum wenig Metallglanz)
    this.mGold = mat(FARBEN.gold, { metalness: 0.5, roughness: 0.35 });
    this.mKabel = mat(0x9aa1aa, { metalness: 0.75, roughness: 0.32 });      // Stahlseil
    this.mBand = mat(0xc8463c, { roughness: 0.6 }); this.mBand.userData.biegsam = true;   // Gummiband
    this.mSeil = mat(0x1c1e22, { roughness: 0.66, metalness: 0.06 }); this.mSeil.userData.biegsam = true;   // Seilgriff: gibt nach, die Hand richtet sich nicht danach (sonst kippt der Unterarm)
    this.mGummi = mat(0x0f1012, { roughness: 0.85 });                       // Griffe, Füße, Kappen
    this.mSechskant = mat(0x1c1e22, { roughness: 0.58, metalness: 0.06 });
    this.mAkzent = mat(0xff8a3d, { roughness: 0.4, metalness: 0.3 });       // Farbstreifen (Ansicht setzt die Farbe der Seite)
    // DK Line (Auftrag D, 9.11.2026): Designsprache der Maschinen. Rahmen Graphit, Hebel silbern, Kappen und Stecker Gold, Polster schwarz mit Goldnaht
    this.mDK = mat(0x2b2d31, { metalness: 0.5, roughness: 0.55 });          // Rahmen: schwere Rundrohre, matt-metallisch
    this.mHebel = mat(0xc9ccd1, { metalness: 0.7, roughness: 0.35 });       // Hebelarme, Stahlplatten, Rollen: hell als Kontrast
    this.mDKGold = mat(0xd4af37, { metalness: 0.8, roughness: 0.3 });       // Lagerkappen, Stecker, Leisten
    this.mVerkleidung = mat(0x15161a, { metalness: 0.35, roughness: 0.42 });   // Stapelverkleidung
    this.tuerme = [];
  }
  get materialien() { return [this.mMetall, this.mScheibe, this.mPolster, this.mRahmen, this.mGold, this.mKabel, this.mBand, this.mSeil, this.mGummi, this.mSechskant, this.mAkzent, this.mDK, this.mHebel, this.mDKGold, this.mVerkleidung]; }
  // Spiegelungen für alle Geräte-Materialien (Ansicht gibt ihre Umgebung mit)
  spiegeln(env, akzent) {
    for (const m of this.materialien) { m.envMap = env; m.needsUpdate = true; }
    this.mPolster.envMapIntensity = 0.55; this.mScheibe.envMapIntensity = 0.5; this.mSeil.envMapIntensity = 0.5; this.mGummi.envMapIntensity = 0.3; this.mSechskant.envMapIntensity = 0.5;
    if (akzent) this.mAkzent.color.copy(akzent);
  }
  // Alles freigeben, was die Übung gebaut hat (09.11.): Geometrien (auch zwischengespeicherte: drei lädt sie beim nächsten Gebrauch wieder hoch), eigene Materialien samt Texturen (Typenschilder, aus dem Zwischenspeicher genommen).
  // Die gemeinsamen Materialien des Geräts (this.materialien) bleiben. Ohne das wuchs der Grafikspeicher mit jedem Übungswechsel.
  leeren() {
    const gemeinsam = new Set(this.materialien);
    this.gruppe.traverse((o) => {
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
      for (const m of (Array.isArray(o.material) ? o.material : (o.material ? [o.material] : []))) {
        if (gemeinsam.has(m)) continue;
        if (m.map && m.map.dispose) m.map.dispose();
        if (m.dispose) m.dispose();
        if (typeof _schilder !== 'undefined') for (const [k, v] of _schilder) if (v === m) _schilder.delete(k);
      }
    });
    while (this.gruppe.children.length) this.gruppe.remove(this.gruppe.children[0]);
    this.dyn = []; this.tuerme = []; _zylCache.delete(this.gruppe);
  }
  teil(geo, m, pos) { const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; if (pos) o.position.copy(pos); this.gruppe.add(o); return o; }
  // Quader: Polster weich gerundet (Leder), alles andere mit kleiner Kante (Vierkantrohr, Platten)
  box(w, h, d, pos, m, rotX = 0, rotY = 0) {
    m = m || this.mPolster;
    const klein = Math.min(w, h, d), polster = m === this.mPolster;
    const b = this.teil(rundGeo(w, h, d, polster ? Math.min(0.03, klein * 0.4) : Math.min(0.008, klein * 0.3), polster ? 3 : 1), m, pos);
    b.rotation.set(rotX * RAD, rotY * RAD, 0);
    return b;
  }
  // Polster/Platte mit beliebiger Lage: Mitte, Drehung (Quaternion), Größe in eigener Lage
  polster(w, h, d, pos, q, m) { const b = this.box(w, h, d, pos, m || this.mPolster); if (q) b.quaternion.copy(q); return b; }
  // Vierkantrohr zwischen zwei Punkten (Rahmen schräger Maschinen)
  vierkant(A, B, b = 0.06, m) {
    const l = A.distanceTo(B), o = this.teil(rundGeo(b, l, b, Math.min(0.008, b * 0.3), 1), m || this.mRahmen);
    legeZwischen(o, A, B, false); return o;
  }
  zyl(r, l, m, seg = 16) {
    // Große Gummi-Zylinder sind Hantelscheiben: dann mit Rand und Nabe
    const geo = m === this.mScheibe && r >= 0.15 && l <= 0.08 ? scheibenGeo(r, l) : new THREE.CylinderGeometry(r, r, l, Math.max(seg, r > 0.05 ? 32 : seg));
    return this.teil(geo, m);
  }
  stab(A, B, r, m) { // Zylinder zwischen zwei Punkten (für bewegte Teile)
    const z = this.zyl(r, 1, m); this.legeStab(z, A, B); return z;
  }
  legeStab(z, A, B) { legeZwischen(z, A, B); }
  // Langhantel (Olympia, 2,0 m wie bisher): [0] Griffstange, danach Hülsen, Bunde, Scheiben, Verschlüsse (alles entlang X;
  // Vorlagen kürzen über scale.x oder children[i].position.x)
  langhantel() {
    const g = new THREE.Group();
    const quer = (geo, m, x) => { const o = new THREE.Mesh(geo, m); o.rotation.z = Math.PI / 2; o.position.x = x; o.castShadow = true; g.add(o); return o; };
    quer(new THREE.CylinderGeometry(0.014, 0.014, 1.3, 16), this.mMetall, 0);
    for (const sx of [-1, 1]) {
      quer(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 20), this.mMetall, sx * 0.83);     // Hülse
      quer(new THREE.CylinderGeometry(0.036, 0.036, 0.025, 24), this.mMetall, sx * 0.66);    // Bund
      if (Array.isArray(this.scheiben)) { this.scheibenStecken(quer, sx, this.scheiben); continue; }   // Bestleistung: genau die Scheiben, die der Kunde drauf hat
      quer(scheibenGeo(0.225, 0.05), this.mScheibe, sx * 0.78);                                // Scheibe 20 kg
      const rand = quer(new THREE.CylinderGeometry(0.226, 0.226, 0.012, 40, 1, true), this.mAkzent, sx * 0.78); rand.castShadow = false;   // Farbrand
      quer(new THREE.CylinderGeometry(0.03, 0.03, 0.035, 16), this.mGummi, sx * 0.825);       // Verschluss
    }
    this.gruppe.add(g); return g;
  }
  // Scheiben vom Bund nach außen stecken. Passen sie nicht auf die Hülse, werden alle gleichmäßig dünner. 20, 10 und 5 kg haben vollen Durchmesser, die Hantel liegt beim Kreuzheben also richtig auf.
  scheibenStecken(quer, sx, liste) {
    const ART = { 20: [0.225, 0.05, 0x2f6fd0], 10: [0.225, 0.035, 0x2e9e5b], 5: [0.225, 0.024, 0xe8e8e8], 2.5: [0.12, 0.018, 0xc8382e], 1.25: [0.095, 0.014, 0xb9bcc2] };
    const PLATZ = 0.31, summe = liste.reduce((a, s) => a + ART[s][1], 0), f = summe > PLATZ ? PLATZ / summe : 1;
    let x = 0.6725;
    for (const s of liste) {
      const [r, d0, farbe] = ART[s], d = d0 * f;
      quer(scheibenGeo(r, d), this.mScheibe, sx * (x + d / 2));
      const rand = quer(new THREE.CylinderGeometry(r + 0.001, r + 0.001, d * 0.26, 40, 1, true), new THREE.MeshStandardMaterial({ color: farbe, roughness: 0.45 }), sx * (x + d / 2)); rand.castShadow = false;
      x += d;
    }
    quer(new THREE.CylinderGeometry(0.03, 0.03, 0.035, 16), this.mGummi, sx * (x + 0.0175));   // Verschluss
  }
  sz() { const g = this.langhantel(); g.children[0].scale.y = 0.6; g.children.forEach((c, i) => { if (i > 0) c.position.x *= 0.62; c.scale.multiplyScalar(i > 0 ? 0.62 : 1); }); return g; }
  // Runder Hantelkopf (26.12.2026, Devin: „keine Ecken“; vorher ein Sechskant): Gummi mit weicher Kante, außen eine eingelassene Metallscheibe. Bleibt innerhalb des alten Sechskants, darum gelten alle Abstände der Übungen weiter
  kopfGeo(r, h) {
    const f = Math.min(0.014, h * 0.2), p = [new THREE.Vector2(0.0001, -h / 2)]; p.push(new THREE.Vector2(r * 0.5, -h / 2));
    for (let i = 0; i <= 6; i++) { const w = i / 6 * Math.PI / 2; p.push(new THREE.Vector2(r - f + Math.sin(w) * f, -h / 2 + f - Math.cos(w) * f)); }
    p.push(new THREE.Vector2(r + 0.0006, 0));
    for (let i = 6; i >= 0; i--) { const w = i / 6 * Math.PI / 2; p.push(new THREE.Vector2(r - f + Math.sin(w) * f, h / 2 - f + Math.cos(w) * f)); }
    p.push(new THREE.Vector2(r * 0.5, h / 2), new THREE.Vector2(0.0001, h / 2));
    const g = new THREE.LatheGeometry(p, 40); g.parameters = Object.assign(g.parameters || {}, { height: h, radius: r }); return g;
  }
  // Kurzhantel mit Köpfen aus Gummi und gerändeltem Chromgriff (Achse X, Griff in der Mitte). schwer: größere Köpfe (Faktor, Hantel für beide Hände)
  kurzhantel(schwer = 1) {
    const g = new THREE.Group();
    const quer = (geo, m, x) => { const o = new THREE.Mesh(geo, m); o.rotation.z = Math.PI / 2; o.position.x = x; o.castShadow = true; g.add(o); return o; };
    quer(new THREE.CylinderGeometry(0.0165, 0.0165, 0.17, 16), this.mMetall, 0);
    for (const sx of [-1, 1]) {
      quer(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 20), this.mMetall, sx * 0.08);
      const kopf = quer(this.kopfGeo(0.0625 * schwer, 0.085), this.mSechskant, sx * 0.128); kopf.userData.kopf = true;
      const deckel = new THREE.Mesh(new THREE.CylinderGeometry(0.03 * schwer, 0.031 * schwer, 0.0014, 32), this.mMetall); deckel.position.y = -sx * 0.0428; kopf.add(deckel);
    }
    g.userData.kopfR = 0.068 * schwer;
    this.gruppe.add(g); return g;
  }
  // Kettlebell: Kugel mit flachem Boden, Griff mit Hörnern (Griffmitte im Ursprung wie bisher)
  kettlebell() {
    const g = new THREE.Group();
    const r = 0.1, profil = [];
    for (let i = 0; i <= 14; i++) { const w = -Math.PI / 2 + 0.55 + (Math.PI - 0.55 - 0.35) * i / 14; profil.push(new THREE.Vector2(Math.cos(w) * r, Math.sin(w) * r)); }
    profil.unshift(new THREE.Vector2(0, profil[0].y));
    const koerper = new THREE.Mesh(new THREE.LatheGeometry(profil, 28), this.mScheibe); koerper.position.y = -0.13; koerper.castShadow = true; g.add(koerper);
    const bogen = new THREE.CatmullRomCurve3([V(-0.078, -0.075, 0), V(-0.09, -0.02, 0), V(-0.068, 0.012, 0), V(0, 0.02, 0), V(0.068, 0.012, 0), V(0.09, -0.02, 0), V(0.078, -0.075, 0)]);
    const griff = new THREE.Mesh(new THREE.TubeGeometry(bogen, 30, 0.012, 10), this.mScheibe); griff.castShadow = true; g.add(griff);
    this.gruppe.add(g); return g;
  }
  // Kabelgriff: Gummigriff mit Chrom-Enden und Öse für den Karabiner (Achse X)
  // laenge > 0,2: gerade Kabelstange für beide Hände (Chrom, Gummikappen, Drehring in der Mitte für den Karabiner)
  griff(laenge = 0) {
    const w = new THREE.Group();
    const quer = (geo, m, x) => { const o = new THREE.Mesh(geo, m); o.rotation.z = Math.PI / 2; o.position.x = x; o.castShadow = true; w.add(o); return o; };
    if (laenge > 0.2) {
      quer(new THREE.CylinderGeometry(0.0145, 0.0145, laenge, 16), this.mMetall, 0);
      for (const sx of [-1, 1]) quer(new THREE.CylinderGeometry(0.019, 0.019, 0.025, 14), this.mGummi, sx * (laenge / 2 + 0.01));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 18), this.mMetall); ring.position.y = 0.03; w.add(ring);
      const fuss = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 10), this.mMetall); fuss.position.y = 0.012; w.add(fuss);
    } else {
      quer(new THREE.CylinderGeometry(0.017, 0.017, 0.12, 14), this.mGummi, 0);
      for (const sx of [-1, 1]) quer(new THREE.CylinderGeometry(0.021, 0.021, 0.012, 14), this.mMetall, sx * 0.066);
      w.userData.frei = V(1, 0, 0);   // hängt lose am Kabel: dreht sich mit der Faust (haltErkennen), Griffachse lokal X
    }
    this.gruppe.add(w); return w;
  }
  // Fest stehende Geräte
  // Flachbank bzw. Schrägbank: Lederpolster, Stahlrahmen mit T-Füßen und Gummikappen (Polster wie bisher: Mitte z0, Höhe hoehe)
  bank(z0 = -0.2, laenge = 1.15, hoehe = 0.43, neigung = 0, fussZ = null) {
    const g = new THREE.Group();
    const pad = new THREE.Mesh(rundGeo(0.28, 0.07, laenge, 0.028, 3), this.mPolster);
    pad.castShadow = true; pad.receiveShadow = true;
    pad.rotation.x = -neigung * RAD; pad.position.set(0, hoehe, z0); g.add(pad);
    // Unterseite des Polsters an zwei Stellen (vorn/hinten): dort stehen die Beine
    const unter = (u) => V(0, hoehe - 0.035, z0).add(V(0, Math.sin(neigung * RAD) * u, Math.cos(neigung * RAD) * u));
    for (const u of [-laenge * 0.36, laenge * 0.36]) {
      const oben = unter(u), fuss = V(0, 0.03, oben.z);
      const bein = new THREE.Mesh(rundGeo(0.06, Math.max(0.05, oben.y - 0.06), 0.06, 0.008, 1), this.mRahmen); bein.position.set(0, (oben.y + 0.06) / 2, oben.z); bein.castShadow = true; g.add(bein);
      const quer = new THREE.Mesh(rundGeo(0.44, 0.05, 0.07, 0.01, 1), this.mRahmen); quer.position.copy(fuss); quer.castShadow = true; g.add(quer);
      for (const sx of [-1, 1]) { const k = new THREE.Mesh(rundGeo(0.05, 0.02, 0.08, 0.008, 1), this.mGummi); k.position.set(sx * 0.21, 0.01, fuss.z); g.add(k); }
    }
    const traeger = new THREE.Mesh(rundGeo(0.07, 0.05, laenge * 0.72, 0.01, 1), this.mRahmen);
    traeger.rotation.x = -neigung * RAD; traeger.position.copy(unter(0)).add(V(0, -0.03, 0)); g.add(traeger);
    this.gruppe.add(g); return g;
  }
  querbank(z = -0.42, hoehe = 0.43) { // Bank quer zur Figur (Hip Thrust)
    this.box(1.1, 0.07, 0.3, V(0, hoehe, z), this.mPolster);
    for (const sx of [-0.4, 0.4]) { this.box(0.06, hoehe - 0.04, 0.06, V(sx, (hoehe - 0.04) / 2 + 0.02, z), this.mRahmen); this.box(0.07, 0.04, 0.38, V(sx, 0.02, z), this.mRahmen); }
  }
  // Kabelturm: Säule mit Fuß und Kopf, dahinter (vom Trainierenden weg) der Gewichtsblock auf zwei Führungsstangen.
  // Zieht jemand das Kabel länger, hebt sich der Block (nachBild); an der Säule sitzt eine Umlenkrolle, wo das Kabel herauskommt
  turm(pos, hoehe = 2.1) {
    const t = this.box(0.12, hoehe, 0.12, V(pos.x, hoehe / 2, pos.z), this.mRahmen);
    this.box(0.36, 0.04, 0.42, V(pos.x, 0.02, pos.z), this.mRahmen);
    this.box(0.16, 0.05, 0.16, V(pos.x, hoehe + 0.02, pos.z), this.mRahmen);
    const weg = V(pos.x, 0, pos.z); if (weg.lengthSq() < 1e-4) weg.set(0, 0, -1); weg.normalize();
    const mitte = V(pos.x, 0, pos.z).add(weg.clone().multiplyScalar(0.2)), quer = V(-weg.z, 0, weg.x);
    for (const sq of [-1, 1]) this.stab(mitte.clone().add(quer.clone().multiplyScalar(sq * 0.1)).setY(0.04), mitte.clone().add(quer.clone().multiplyScalar(sq * 0.1)).setY(hoehe - 0.05), 0.009, this.mMetall);
    const dreh = Math.atan2(-quer.z, quer.x);   // lokale X-Achse → quer
    this.box(0.3, 0.03, 0.12, mitte.clone().setY(hoehe - 0.04), this.mRahmen).rotation.y = dreh;
    const block = new THREE.Group(); block.position.copy(mitte);
    for (let i = 0; i < 12; i++) {
      const p = new THREE.Mesh(rundGeo(0.24, 0.042, 0.1, 0.006, 1), i === 11 ? this.mAkzent : this.mRahmen);
      p.position.y = 0.06 + i * 0.045; p.castShadow = true; block.add(p);
    }
    block.rotation.y = dreh;
    this.gruppe.add(block);
    const rolle = this.rolle(); rolle.visible = false;
    this.tuerme.push({ pos: V(pos.x, 0, pos.z), hoehe, block, rolle, ruhe: Infinity });
    return t;
  }
  // Umlenkrolle: Rad in einem Gehäuse (Achse X)
  rolle(r = 0.045) {
    const g = new THREE.Group();
    const rad = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.025, 24), this.mMetall); rad.rotation.z = Math.PI / 2; g.add(rad);
    for (const sx of [-1, 1]) { const w = new THREE.Mesh(rundGeo(0.008, r * 2.6, r * 2.6, 0.004, 1), this.mRahmen); w.position.x = sx * 0.02; g.add(w); }
    this.gruppe.add(g); return g;
  }
  // Nach jedem Bild (Ansicht.bild): Kabel, die an einem Turm enden, bekommen dort eine Rolle; je länger das Kabel, desto höher der Block
  nachBild() {
    if (!this.tuerme.length) return;
    const kabel = this.gruppe.children.filter((o) => o.material === this.mKabel && o.visible);
    const ende = V(), A = V(), B = V();
    for (const t of this.tuerme) {
      let best = null, bestD = 0.3;
      for (const k of kabel) {
        const l = k.scale.y; ende.set(0, l / 2, 0).applyQuaternion(k.quaternion);
        A.copy(k.position).add(ende); B.copy(k.position).sub(ende);
        for (const [p, q] of [[A, B], [B, A]]) {
          const d = Math.hypot(p.x - t.pos.x, p.z - t.pos.z);
          if (d < bestD && p.y > 0.05 && p.y < t.hoehe + 0.2) { bestD = d; best = { p: p.clone(), q: q.clone(), l }; }
        }
      }
      if (!best) { t.rolle.visible = false; continue; }
      t.ruhe = Math.min(t.ruhe, best.l);
      const hub = Math.min(0.55, Math.max(0, best.l - t.ruhe));
      t.block.children.forEach((p, i) => { p.position.y = 0.06 + i * 0.045 + (i >= 4 ? hub : 0); });
      t.rolle.visible = true; t.rolle.position.copy(best.p);
      const zug = best.q.clone().sub(best.p).normalize(), achse = zug.clone().cross(V(0, 1, 0));
      if (achse.lengthSq() < 1e-4) achse.set(1, 0, 0);
      t.rolle.quaternion.setFromUnitVectors(V(1, 0, 0), achse.normalize());
    }
  }
  // Klimmzugstation: zwei Pfosten mit Fußplatten, Querstange mit Gummigriffen außen
  stange(hoehe = 2.25, breite = 1.2, z = 0) {
    const s = this.zyl(0.016, breite, this.mMetall); s.rotation.z = Math.PI / 2; s.position.set(0, hoehe, z);
    for (const sx of [-1, 1]) {
      this.box(0.07, hoehe + 0.08, 0.07, V(sx * breite / 2, (hoehe + 0.08) / 2, z), this.mRahmen);
      this.box(0.12, 0.03, 0.5, V(sx * breite / 2, 0.015, z), this.mRahmen);
      this.box(0.09, 0.05, 0.09, V(sx * breite / 2, hoehe, z), this.mRahmen);
    }
    return s;
  }
  matte() { const m = this.box(0.7, 0.005, 1.9, V(0, 0.0025, 0), mat(0x24282f, { roughness: 0.9 })); m.castShadow = false; return m; }
  // ---- DK Line (Auftrag D): neue Bauteile; die alten (vierkant, polster, turm …) bleiben unverändert ----
  // Schweres Rundrohr zwischen den Mitten der beiden runden Enden A und B; d = Durchmesser (Hauptholme 9 bis 10 cm, Streben 6 bis 7 cm)
  holm(A, B, d = 0.095, m) {
    const l = Math.max(A.distanceTo(B), 1e-4), key = d.toFixed(4) + ',' + l.toFixed(4);
    if (!_holme.has(key)) _holme.set(key, new THREE.CapsuleGeometry(d / 2, l, 2, 14));
    const o = this.teil(_holme.get(key), m || this.mDK); legeZwischen(o, A, B, false); return o;
  }
  // Umlenkrolle im Gehäuse: silbernes Rad, zwei graphitfarbene Wangen, goldene Kappe außen; Achse = Richtung der Radachse, pos = Mitte
  rolleDK(pos, achse, r = 0.04) {
    const g = new THREE.Group(); g.position.copy(pos); g.quaternion.setFromUnitVectors(V(0, 1, 0), achse.clone().normalize());
    const teil = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); return o; };
    teil(zylGeo(r, 0.02), this.mHebel, 0); teil(zylGeo(r * 1.4, 0.007), this.mDK, 0.0135); teil(zylGeo(r * 1.4, 0.007), this.mDK, -0.0135); teil(zylGeo(0.013, 0.012, 14), this.mDKGold, 0.0235);
    this.gruppe.add(g); return g;
  }
  // Lagerbock um die Hebelachse (Richtung X) bei P: Gehäuse 9 × 17 × 17 cm, silberne Nabe innen, Goldkappe außen (aussen = +1/-1 in X)
  lagerbock(P, aussen = 1) {
    const g = new THREE.Group(); g.position.copy(P);
    const teil = (geo, m, x, quer) => { const o = new THREE.Mesh(geo, m); o.position.x = x; if (quer) o.rotation.z = Math.PI / 2; o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
    teil(rundGeo(0.09, 0.17, 0.17, 0.03, 1), this.mDK, 0, false); teil(zylGeo(0.058, 0.03, 24), this.mHebel, -aussen * 0.06, true); teil(zylGeo(0.05, 0.02, 24), this.mDKGold, aussen * 0.055, true);
    this.gruppe.add(g); return g;
  }
  // Polster mit Ziernaht (Außenmaße w × h × d wie ein altes Polster, Lage über pos und q)
  polsterGeformt(w, h, d, pos, q) {
    const b = this.teil(rundGeo(w, h, d, 0.025, 2), this.mPolster, pos); if (q) b.quaternion.copy(q);
    for (const ng of polsterGeo(w, h, d)) b.add(new THREE.Mesh(ng, this.mDKGold));   // Goldnaht als Kinder des Polsters (eine je Fläche)
    return b;
  }
  // Typenschild 18 × 8 cm (Blick nach +Z der Gruppe): Logo, Übungsname groß, Muskelgruppe klein
  schild(titel, untertitel = '', w = 0.18, h = 0.08) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(rundGeo(w + 0.012, h + 0.012, 0.006, 0.002, 1), this.mVerkleidung));
    const tafel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), schildMaterial(titel, untertitel)); tafel.position.z = 0.0032; tafel.userData.schrift = true; g.add(tafel);
    this.gruppe.add(g); return g;
  }
  // Gummifuß unter einem Bodenholm (Mitte P am Boden)
  fussDK(P, r = 0.036) { return this.teil(zylGeo(r, 0.0125, 16), this.mGummi, V(P.x, 0.00625, P.z)); }
  // Seilstück (Stahlseil, 8 mm sichtbar; echte Seile haben 5 bis 6 mm, hier fürs Handy etwas dicker) zwischen A und B; mit legeStab neu setzen
  seilTeil(A, B) { const o = this.teil(zylGeo(0.004, 1, 6), this.mKabel); legeZwischen(o, A, B, true); o.castShadow = false; return o; }
}
// Umgebung für Spiegelungen (Chrom, Lack, Leder): kleiner dunkler Raum mit Deckenlicht, Softbox und zwei farbigen Lichtstreifen
const _umgebung = new WeakMap();
function umgebung(renderer, a, b) {
  if (_umgebung.has(renderer)) return _umgebung.get(renderer);
  const raum = new THREE.Scene();
  raum.add(new THREE.Mesh(new THREE.BoxGeometry(14, 7, 14), new THREE.MeshBasicMaterial({ color: 0x16191e, side: THREE.BackSide })));
  const flaeche = (w, h, farbe, staerke, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(farbe).multiplyScalar(staerke), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 1, 0); raum.add(m);
  };
  flaeche(6, 1.2, 0xffffff, 4, [0, 3.4, 0]);
  flaeche(2.4, 3, 0xfff3e2, 3, [5.5, 1.8, 4]);
  flaeche(2.4, 3, 0xdfe8ff, 1.6, [-5.5, 1.6, 3]);
  flaeche(4, 0.4, a || 0xff8a3d, 0.9, [-4, 2.6, -6]);   // farbige Lichtstreifen hoch an der Wand: Glanzlichter auf Chrom, aber kein Farbschleier auf flachen Rahmen
  flaeche(4, 0.4, b || 0x35c6d4, 0.8, [4, 2.4, -6]);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(raum, 0.02).texture;
  pm.dispose();
  _umgebung.set(renderer, tex);
  return tex;
}

// Mitte der Bewegung einer Übung (19.11.2026, Devin: „gerade auf den Körper zoomst, auf die Bewegung, die gerade aktuell ausgeführt wird“). Gelenke über einen Durchlauf, jedes gewichtet mit
// seinem Weg (mittlere quadratische Abweichung): Was sich bewegt, zieht die Mitte zu sich (Hände beim Curl, Hüfte und Knie bei der Kniebeuge, der Kopf bei Nackenübungen); ruhende
// Gelenke zählen wenig mit, bei Halteübungen bleibt es so in der Körpermitte. groesse: wie groß der Bereich ist, in dem sich die stark bewegten Gelenke aufhalten (m), daraus der Mindestabstand.
// Nur die Pose der Vorlage, ohne props (keine Geräte, keine Nebenwirkung). Koordinaten der Übung (Figur im Ursprung)
// Fokus je Hauptmuskel (20.11.2026): Gewicht je Gelenkgruppe. Drücken: Schultern, Ellbogen, Hände; Ziehen: Schultern und Ellbogen; Bizeps und Trizeps: Ellbogen und Hände;
// Beine: Knie und Hüfte; Waden: Knöchel; Rumpf: Brust und Becken; Nacken: Kopf
const FOKUS = {
  brust: { schulter: 1, ellbogen: 1, hand: 0.6, brust: 0.6 },
  schulter_vorne: { schulter: 1, ellbogen: 1, hand: 0.5 }, schulter_seite: { schulter: 1, ellbogen: 1, hand: 0.5 }, schulter_hinten: { schulter: 1, ellbogen: 1, hand: 0.5 },
  trizeps: { ellbogen: 1, hand: 0.8, schulter: 0.4 }, bizeps: { ellbogen: 1, hand: 0.8, schulter: 0.3 }, unterarme: { hand: 1, ellbogen: 0.6 },
  lat: { schulter: 1, ellbogen: 1, hand: 0.4, brust: 0.4 }, oberer_ruecken: { schulter: 1, ellbogen: 1, hand: 0.4, brust: 0.4 },
  trapez: { schulter: 1, kopf: 0.4, brust: 0.3 }, nacken: { kopf: 1, schulter: 0.2 },
  quadrizeps: { knie: 1, becken: 0.6, knoechel: 0.3 }, gesaess: { becken: 1, knie: 0.6 }, beinbeuger: { knie: 0.8, becken: 0.8 },
  adduktoren: { becken: 0.8, knie: 0.8 }, abduktoren: { becken: 0.8, knie: 0.8 }, waden: { knoechel: 1, knie: 0.3 },
  bauch: { brust: 1, becken: 0.8, schulter: 0.5, kopf: 0.3 }, seitlicher_rumpf: { brust: 1, becken: 1, schulter: 0.4 }, unterer_ruecken: { brust: 0.8, becken: 1, schulter: 0.3 },
};
const PUNKT_GRUPPE = ['kopf', 'kopf', 'brust', 'becken', 'hand', 'hand', 'ellbogen', 'ellbogen', 'knie', 'knie', 'knoechel', 'knoechel', 'schulter', 'schulter'];
// muskeln (Hauptmuskeln der Übung): mit Fokus. Gewicht = Fokus × (0,15 + 0,85 × Weg im Verhältnis zum meistbewegten Fokuspunkt); ohne Muskeln wie bisher (Schultern zählen dann nicht)
export function bewegungsMitte(animation, zustand, n = 16, muskeln = null) {
  // Kopf als Stirn und Scheitel: der Kopf dreht um den Hals, sein Gelenkpunkt selbst wandert dabei kaum (Nackenübungen)
  const punkte = (g) => [V(0, 0, 0.1).applyQuaternion(g.kopfQ).add(g.kopf), V(0, 0.1, 0).applyQuaternion(g.kopfQ).add(g.kopf), g.brust, g.becken, g.hand.l, g.hand.r, g.ellbogen.l, g.ellbogen.r, g.knie.l, g.knie.r, g.knoechel.l, g.knoechel.r, g.schulter.l, g.schulter.r];
  const reihen = [];
  try { for (let i = 0; i < n; i++) { const e = animation.pose(i / n, zustand); if (!e || !e.pose) return null; reihen.push(punkte(gelenke(e.pose)).map((p) => p.clone())); } } catch (e) { return null; }
  const k = reihen[0].length, mittel = [], streu = [];
  for (let j = 0; j < k; j++) {
    const m = V(); for (const r of reihen) m.add(r[j]); m.divideScalar(n);
    let s = 0; for (const r of reihen) s += r[j].distanceToSquared(m); mittel.push(m); streu.push(s / n);
  }
  // Ruhende Gelenke zählen je ein Zwanzigstel des am meisten bewegten mit (Halteübung, alles ruht: Mitte der Gelenke)
  const fokus = PUNKT_GRUPPE.map((gr) => (muskeln || []).reduce((a, m) => a + ((FOKUS[m] || {})[gr] || 0), 0)), mitFokus = fokus.some((x) => x > 0);
  const sMax = Math.max(...streu.slice(0, 12)), eps = Math.max(0.05 * sMax, 1e-5), sMaxF = Math.max(1e-9, ...streu.filter((s, j) => fokus[j] > 0));
  const gew = mitFokus ? streu.map((s, j) => fokus[j] * (0.15 + 0.85 * s / sMaxF)) : streu.map((s, j) => (j < 12 ? s + eps : 0)), mitte = V(); let summe = 0;
  for (let j = 0; j < k; j++) { mitte.addScaledVector(mittel[j], gew[j]); summe += gew[j]; }
  mitte.divideScalar(summe);
  const wMax = Math.max(...gew), box = new THREE.Box3();
  const fMax = Math.max(...fokus);
  for (let j = 0; j < k; j++) if (mitFokus ? fokus[j] >= fMax * 0.25 : gew[j] >= wMax * 0.25) for (const r of reihen) box.expandByPoint(r[j]);
  const gr = box.getSize(V());
  return { mitte, groesse: Math.max(mitFokus ? 0.45 : 0.3, gr.x, gr.y, gr.z) };
}
// Saunahut im Ablauf vor der Übung: mit eigenen Geräten durchgehen (die Szene bleibt, wie sie ist), damit Vorschaubild und Live-Ansicht
// dasselbe zeigen. Taucht der Hut irgendwo in ein Gerät (Latzug-Stange beim Hinsetzen, Schulterpolster …), bleibt er für die Übung weg
function hutImAblauf(animation, figur) {
  try {
    const ger = new Geraete(), z = animation.aufbau ? animation.aufbau(ger) : {};
    const ein = baueEinleitung(animation, ger, z, (animation.kameraRicht || V(0.62, 0.32, 0.72)).clone().normalize());
    for (let s = 0; s < ein.dauer; s += 0.2) {
      const g = gelenke(ein.pose(s));
      if (ein.gehtMit(s)) { const erg = animation.pose(ein.tStart, z); if (erg.props) erg.props(g, z); }
      ger.nachBild(); figur.stelle(g);
      figur.gruppe.updateMatrixWorld(true); ger.gruppe.updateMatrixWorld(true);
      if (!figur.hutFrei(ger.gruppe)) return false;
    }
  } catch (e) { /* Ablauf nicht baubar: dann zählt nur die Übung */ }
  return true;
}
// Dieselben Schritte wie hutImAblauf, aber als Schnappschüsse für die Hut-Suche (FigurModell.hutSchnapp): Hut ausweichen oder ablegen muss auch dort passen
function hutAblaufSchnapp(animation, figur) {
  const aus = [];
  try {
    const ger = new Geraete(), z = animation.aufbau ? animation.aufbau(ger) : {};
    const ein = baueEinleitung(animation, ger, z, (animation.kameraRicht || V(0.62, 0.32, 0.72)).clone().normalize());
    for (let s = 0; s < ein.dauer; s += 0.2) {
      const g = gelenke(ein.pose(s));
      if (ein.gehtMit(s)) { const erg = animation.pose(ein.tStart, z); if (erg.props) erg.props(g, z); }
      ger.nachBild(); figur.stelle(g);
      figur.gruppe.updateMatrixWorld(true); ger.gruppe.updateMatrixWorld(true);
      aus.push(figur.hutSchnapp(ger.gruppe, g));
    }
  } catch (e) { /* Ablauf nicht baubar: dann zählt nur die Übung */ }
  return aus;
}

/* ---------- Ansicht: Szene, Kamera, Drehen mit dem Finger ---------- */
// Weiches Leuchten als Textur (für Lichtkegel am Boden und Partikel)
function leuchtTextur(innen, aussen) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, innen); g.addColorStop(1, aussen);
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Leuchtender Ring (Markierung um das erklärte Körperteil)
function ringTextur() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  x.strokeStyle = '#fff'; x.shadowColor = '#fff'; x.shadowBlur = 14; x.lineWidth = 7;
  x.beginPath(); x.arc(64, 64, 46, 0, Math.PI * 2); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------- Coach erklärt: Körperteile ---------- */
// punkte(g): wo die Markierung sitzt (je Seite bei paarigen Teilen), teile: Figur-Teile, die leuchten, blick: beste Kamera
const paar = (x) => [{ s: 'l', v: x.l }, { s: 'r', v: x.r }];
const mitteVon = (a, b, u = 0.5) => a.clone().lerp(b, u);
export const HINWEIS = {
  knie: { punkte: (g) => paar(g.knie), teile: ['knie', 'unterschenkel'], blick: 'schraeg' },
  bein: { punkte: (g) => [{ s: 'l', v: mitteVon(g.huefte.l, g.knie.l) }, { s: 'r', v: mitteVon(g.huefte.r, g.knie.r) }], teile: ['oberschenkel', 'hosenbein'], blick: 'schraeg' },
  fuss: { punkte: (g) => [{ s: 'l', v: mitteVon(g.knoechel.l, g.zehe.l) }, { s: 'r', v: mitteVon(g.knoechel.r, g.zehe.r) }], teile: ['fuss'], blick: 'schraeg' },
  huefte: { punkte: (g) => [{ v: g.becken.clone().sub(g.R.vor.clone().multiplyScalar(0.06)) }], teile: ['gesaess', 'hosenbund'], blick: 'seite' },
  ruecken: { punkte: (g) => [{ v: mitteVon(g.becken, g.brust, 0.55).sub(g.R.vor.clone().multiplyScalar(0.13)) }], teile: ['ruecken'], blick: 'seite' },
  bauch: { punkte: (g) => [{ v: mitteVon(g.becken, g.brust, 0.4).add(g.R.vor.clone().multiplyScalar(0.12)) }], teile: ['bauch'], blick: 'seite' },
  brust: { punkte: (g) => [{ v: g.brust.clone().sub(g.R.oben.clone().multiplyScalar(0.12)).add(g.R.vor.clone().multiplyScalar(0.13)) }], teile: ['brustkorb'], blick: 'schraeg' },
  schulter: { punkte: (g) => paar(g.schulter), teile: ['schulter'], blick: 'schraeg' },
  kopf: { punkte: (g) => [{ v: g.kopf }], teile: ['kopf', 'nacken'], blick: 'seite' },
  ellbogen: { punkte: (g) => paar(g.ellbogen), teile: ['ellbogen', 'oberarm'], blick: 'seite' },
  arme: { punkte: (g) => [{ s: 'l', v: mitteVon(g.ellbogen.l, g.hand.l, 0.3) }, { s: 'r', v: mitteVon(g.ellbogen.r, g.hand.r, 0.3) }], teile: ['oberarm', 'unterarm', 'ellbogen'], blick: 'seite' },
  hand: { punkte: (g) => paar(g.handMitte || g.hand), teile: ['hand', 'unterarm'], blick: 'schraeg' }
};
// Farbe als CSS-Text für Canvas-Texturen (getHex liefert sRGB)
const rgba = (c, a) => { const x = c.getHex(); return 'rgba(' + (x >> 16 & 255) + ',' + (x >> 8 & 255) + ',' + (x & 255) + ',' + a + ')'; };
const HINWEIS_FARBE = { technik: 0x35c6d4, fehler: 0xff4b3a, vorsicht: 0xffa53a };

/* ---------- ZEIGEN (Coach KI „frag mich“, 07.12.2026) ----------
   Devin: „… direkt mit dem 3D-Modell das erklären … genau dieser Muskel darf man jetzt nicht anspannen … dass du kein Hohlkreuz machst, dass du einen geraden Rücken hast“.
   Eine Antwort der Antwortbank hat zeigen: { gruen: [...], rot: [...], linie: 'ruecken-gerade', phase: 0…1, zeitlupe: true }.
   Namen: Körperteile wie HINWEIS (knie, fuss, huefte, ruecken, bauch, schulter, kopf, brust, ellbogen, hand, arme, bein) oder feiner die Muskeln aus daten.js
   (ZEIGEN_MUSKELN, weich um den Muskelbauch wie das goldene Leuchten). Unbekannte Namen werden übergangen. */
export const ZEIGEN_MUSKELN = ['brust', 'lat', 'oberer_ruecken', 'trapez', 'schulter_vorne', 'schulter_seite', 'schulter_hinten', 'bizeps', 'trizeps', 'unterarme',
  'quadrizeps', 'beinbeuger', 'gesaess', 'adduktoren', 'abduktoren', 'waden', 'bauch_muskel', 'seitlicher_rumpf', 'unterer_ruecken'];
const ZEIGEN_NAMEN = { po: 'gesaess', nacken: 'kopf', oberschenkel: 'bein', unterschenkel: 'knie', wade: 'waden', rumpf: 'bauch', bauchmuskeln: 'bauch_muskel', oberarm: 'ellbogen', unterarm: 'hand', schultern: 'schulter', fuesse: 'fuss', beine: 'bein', 'ruecken-unten': 'unterer_ruecken', 'ruecken-oben': 'oberer_ruecken' };
export const ZEIGEN_GRUEN = 0x34c759, ZEIGEN_ROT = 0xff3b30;
// Liste von Namen → { teile: Figur-Teile mit Seite, muskeln: Muskel-Namen für figur-modell.js }
export function zeigeTeileAus(liste, figurTeile) {
  const teile = [], muskeln = [];
  for (const roh of liste || []) {
    const n = ZEIGEN_NAMEN[roh] || roh, def = HINWEIS[n];
    if (def) { for (const t of def.teile) { if (figurTeile && figurTeile[t]) teile.push(t); else teile.push(t + '_l', t + '_r'); } }
    else if (ZEIGEN_MUSKELN.includes(n)) muskeln.push(n === 'bauch_muskel' ? 'bauch' : n);
  }
  return { teile, muskeln };
}
// Linien als gerade Stäbe: Liste von [a, b] in Koordinaten der Szene. Sie liegen neben bzw. hinter dem Körper, nie in ihm (geprüft mit zeigen/werkzeug/linien-mess.mjs).
//  ruecken-gerade: hinter dem Rücken vom Kreuzbein bis zwischen die Schulterblätter (wie der Stab-Test: liegt der Rücken gerade, berührt er beide Enden)
//  koerper-gerade: Schulter – Hüfte – Knöchel als eine Gerade, seitlich neben dem Körper auf der Seite der Kamera (Plank, Liegestütz)
//  knie-fuss: je Bein vom Mittelfuß zum Knie, etwas davor (das Knie zeigt in Richtung der Zehen)
//  unterarm-senkrecht: je Arm senkrecht durch den Ellbogen nach oben, etwas außen (der Unterarm steht senkrecht unter der Last)
export const ZEIGEN_LINIEN = ['ruecken-gerade', 'koerper-gerade', 'knie-fuss', 'unterarm-senkrecht'];
export function zeigenLinien(art, g, kamera) {
  const R = g.R, mitte = (a, b) => a.clone().add(b).multiplyScalar(0.5), quer = (p) => Math.abs(p.clone().sub(g.becken).dot(R.links));
  if (art === 'ruecken-gerade' || art === 'ruecken') return [[g.becken.clone().addScaledVector(R.vor, -0.12).addScaledVector(R.oben, 0.03), g.brust.clone().addScaledVector(R.oben, -0.07).addScaledVector(R.vor, -0.14)]];
  if (art === 'koerper-gerade') {
    // Knie gebeugt (Hüftbrücke, Hip Thrust, Beincurl im Liegen): Schulter – Hüfte – Knie; sonst bis zum Knöchel. Seitlich so weit, dass Hände, Ellbogen, Knie und Füße innen bleiben
    const sm = mitte(g.schulter.l, g.schulter.r), km = mitte(g.knie.l, g.knie.r), fm = mitte(g.knoechel.l, g.knoechel.r), hm = mitte(g.huefte.l, g.huefte.r);
    const beuge = km.clone().sub(hm).normalize().dot(fm.clone().sub(km).normalize()) < 0.85, ende = beuge ? km : fm;
    let breit = 0.2; for (const k of ['hand', 'ellbogen', 'schulter', 'knie', 'knoechel', 'zehe']) for (const x of ['l', 'r']) breit = Math.max(breit, quer(g[k][x]));
    const seite = kamera && kamera.clone().sub(g.becken).dot(R.links) < 0 ? -1 : 1, versatz = R.links.clone().multiplyScalar((breit + 0.1) * seite);
    return [[sm.add(versatz), ende.clone().add(versatz)]];
  }
  if (art === 'knie-fuss') return ['l', 'r'].filter((x) => g.knoechel[x].y < 0.2 && g.knie[x].y - g.knoechel[x].y > 0.25).map((x) => {
    const vor = g.zehe[x].clone().sub(g.ferse[x]).setY(0).normalize(), fuss = mitte(g.knoechel[x], g.zehe[x]).addScaledVector(vor, 0.03).setY(Math.max(0.05, g.zehe[x].y + 0.04));
    return [fuss, g.knie[x].clone().addScaledVector(vor, 0.08)];
  });
  if (art === 'unterarm-senkrecht') return ['l', 'r'].map((x) => { const aus = R.links.clone().multiplyScalar(x === 'l' ? 0.11 : -0.11), e = g.ellbogen[x].clone().add(aus); return [e, e.clone().add(new THREE.Vector3(0, 0.38, 0))]; });
  return [];
}
export class Ansicht {
  // opt: standbild (Vorschaubild, ohne Steuerung), hintergrund (Farbe), effekte (Leuchtboden, Partikel, Farblichter; Hintergrund kommt dann aus dem CSS)
  constructor(canvas, opt = {}) {
    this.canvas = canvas;
    // 30.11.2026 (Strand-Gym Stufe 2a, Vorschlag der Sitzung FIGUR): bei „Bewegung reduzieren“ kein Atem, kein Wiegen, kein Blick zur Kamera, kein Nachschwingen der Kleidung; die Übung selbst läuft weiter
    this.lebendig = !opt.standbild && !(opt.ruhig != null ? opt.ruhig : (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)); this.lebenZeit = 0; this.lebenArt = null;   // Atem und kleine Bewegungen nur in der Live-Ansicht, Vorschaubilder stehen still
    this.effekte = !!opt.effekte && !opt.standbild;
    this.einleitung = opt.einleitung != null ? !!opt.einleitung : !opt.standbild;   // Ablauf vor der Übung (hinlaufen, greifen)
    // Farben der Bühne (Kantenlicht, Bodenring, Pulse, Funken): aus der Farbwelt der Seite (buehne.js gibt sie mit), sonst Orange/Türkis
    this.mischung = opt.hell ? THREE.NormalBlending : THREE.AdditiveBlending;   // Leuchteffekte: auf hellem Grund wäre „additiv“ unsichtbar
    this.farbeA = new THREE.Color(opt.farbeA || 0xffa53a); this.farbeB = new THREE.Color(opt.farbeB || 0x35c6d4);
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: this.effekte, preserveDrawingBuffer: !!opt.standbild });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.15;
    this.szene = new THREE.Scene();
    if (this.effekte) this.renderer.setClearColor(0x000000, 0);
    else this.szene.background = new THREE.Color(opt.hintergrund != null ? opt.hintergrund : 0x101214);
    this.kamera = new THREE.PerspectiveCamera(35, 1, 0.05, 50);
    this.kamera.position.set(2.6, 1.6, 3.2);
    // Licht wie in einem hellen Raum (Devin, 2.11.: „mehr realistischer“): Boden wirft warm zurück, Hauptlicht kräftiger, Figur bekommt auch Schatten von sich selbst (FigurModell: receiveShadow)
    const hemi = new THREE.HemisphereLight(0xe2e7ee, opt.hell ? 0xb4cfdf : 0x5e5044, 1.3); this.szene.add(hemi);
    const sonne = new THREE.DirectionalLight(0xfff1de, 1.85); sonne.position.set(2.5, 4.5, 3); sonne.castShadow = true;
    sonne.shadow.normalBias = 0.05; sonne.shadow.bias = -0.001;
    sonne.shadow.mapSize.set(1024, 1024); Object.assign(sonne.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -1, near: 0.5, far: 12 });
    sonne.shadow.radius = 3.2; this.szene.add(sonne);
    // Zwei farbige Kantenlichter: Farbe A von hinten links, Farbe B von hinten rechts
    // Kantenlichter nur noch mit einem Hauch der Farbwelt: kräftig farbig (bis 2.11.) färbten sie die Haut grün und orange
    const weiss = new THREE.Color(0xffffff);
    const kante = new THREE.DirectionalLight(this.farbeA.clone().lerp(weiss, 0.7), 0.85); kante.position.set(-3, 2.5, -3); this.szene.add(kante);
    const kante2 = new THREE.DirectionalLight(this.farbeB.clone().lerp(weiss, 0.7), 0.7); kante2.position.set(3, 1.8, -2.5); this.szene.add(kante2);
    const fuell = new THREE.DirectionalLight(0xffeee0, 0.38); fuell.position.set(-1.8, 1.0, 3.6); this.szene.add(fuell);
    const boden = new THREE.Mesh(new THREE.CircleGeometry(2.2, 64), mat(opt.hell ? 0xf2fafe : FARBEN.boden, { roughness: 0.9, emissive: opt.hell ? 0xcfeaf8 : 0x000000, emissiveIntensity: opt.hell ? 0.42 : 0, transparent: this.effekte, opacity: this.effekte ? 0.92 : 1 }));
    boden.rotation.x = -Math.PI / 2; boden.receiveShadow = true; this.szene.add(boden);
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.17, 2.2, 96), new THREE.MeshBasicMaterial({ color: this.effekte || opt.hell ? this.farbeB : 0x3a3226, transparent: true, opacity: this.effekte ? 0.55 : 1 }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.002; this.szene.add(ring);
    if (this.effekte) this.effekteBauen();
    // Echter Körper (figur-modell.js), sobald koerper.bin geladen ist (app.js lädt ihn mit); sonst die gebaute Figur
    this.figur = koerper() ? new FigurModell() : new Figur(); this.szene.add(this.figur.gruppe);
    this.geraete = new Geraete(); this.szene.add(this.geraete.gruppe);
    this.geraete.spiegeln(umgebung(this.renderer, this.farbeA, this.farbeB), this.farbeA);
    if (!opt.standbild) {
      this.steuerung = new OrbitControls(this.kamera, canvas);
      this.steuerung.enableDamping = true; this.steuerung.enablePan = false;
      this.steuerung.minDistance = 1.8; this.steuerung.maxDistance = 7;
      this.steuerung.maxPolarAngle = Math.PI * 0.53;
      this.steuerung.autoRotate = true; this.steuerung.autoRotateSpeed = 1.6;
      this.steuerung.zoomToCursor = false;   // 19.11.2026: nicht mehr zu den Fingern (zog oft nach unten), sondern zur Bewegung der Übung (kameraFolgt, bewegungsMitte)
      canvas.addEventListener('pointerdown', () => { this.steuerung.autoRotate = false; this.drehZiel = null; if (this.beiDrehStopp) this.beiDrehStopp(); });
    }
    this.ziel = V(0, 0.85, 0);
    this.uebung = null; this.zeit = 0; this.laeuft = true; this.tempo = 1; this.drehZiel = null;
    // Coach erklärt: festT = Stelle, an der die Figur anhält; fokus = Kamera-Ziel beim Heranzoomen
    this.festT = null; this.tJetzt = 0; this.fokus = null; this.hinweisAktiv = null; this.basisAbstand = 3;
    if (!opt.standbild) this.hinweisBauen();
    this.groesse();
  }
  // Zwei Markierungen (für linke und rechte Seite): weiches Leuchten + Ring, der nach außen pulsiert; sichtbar durch den Körper
  hinweisBauen() {
    const glanz = leuchtTextur('rgba(255,255,255,0.95)', 'rgba(255,255,255,0)'), ring = ringTextur();
    const sprite = (map) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, blending: this.mischung }));
      s.renderOrder = 10; s.visible = false; this.szene.add(s); return s;
    };
    this.marken = [0, 1].map(() => ({ glanz: sprite(glanz), ring: sprite(ring) }));
  }
  // p: { teil, art, t } → Figur fährt zur Stelle t und bleibt stehen, Teil leuchtet, Kamera dreht hin und zoomt etwas heran.
  // p ohne teil (z. B. Vorsicht-Hinweis) oder null → Figur bewegt sich wieder, Kamera zurück.
  hinweis(p) {
    const def = p && HINWEIS[p.teil];
    if (!def || !this.uebung) {
      if (this.festT != null) this.zeit = ((this.uebung && this.uebung.dauer) || [1])[0] * this.tJetzt;   // dort weiterlaufen, wo die Figur steht
      this.festT = null; this.hinweisAktiv = null;
      this.figur.hebeHervor(null);
      for (const m of this.marken || []) m.glanz.visible = m.ring.visible = false;
      if (this.fokus) this.fokus = { ziel: this.ziel.clone(), abstand: this.basisAbstand, zurueck: true };
      return;
    }
    const farbe = HINWEIS_FARBE[p.art] || HINWEIS_FARBE.technik;
    this.festT = p.t != null ? p.t : this.tJetzt;
    // Arbeitet nur eine Seite (einarmig, einbeinig)? Dann nur diese Seite zeigen
    let seiten = ['l', 'r'];
    if (this.g0 && this.g1) {
      const weg = (s) => def.punkte(this.g0).concat(def.punkte(this.g1)).filter((x) => x.s === s).map((x) => x.v);
      const dl = weg('l'), dr = weg('r');
      if (dl.length === 2 && dr.length === 2) {
        const l = dl[0].distanceTo(dl[1]), r = dr[0].distanceTo(dr[1]);
        if (l > 2.5 * r + 0.03) seiten = ['l']; else if (r > 2.5 * l + 0.03) seiten = ['r'];
      }
    }
    this.hinweisAktiv = { def, seiten };
    const namen = [];
    for (const n of def.teile) { if (this.figur.teile[n]) namen.push(n); else for (const s of seiten) namen.push(n + '_' + s); }
    this.figur.hebeHervor(namen, farbe);
    for (const m of this.marken || []) { m.glanz.material.color.set(farbe); m.ring.material.color.set(farbe); }
    // Kamera: beste Seite für dieses Körperteil, an der Stelle, wo die Figur gleich steht
    const g = gelenke(this.uebung.pose(this.festT, this.zustand).pose);
    const w = this.blickWinkel(def.blick, g);
    if (w != null && this.steuerung) { this.steuerung.autoRotate = false; this.drehZiel = w; }
    const pkt = this.hinweisPunkte(g);
    const mitte = pkt.reduce((a, v) => a.add(v), V()).divideScalar(Math.max(pkt.length, 1));
    this.fokus = { ziel: this.ziel.clone().lerp(mitte, 0.3), abstand: this.basisAbstand * 0.86 };
  }
  hinweisPunkte(g) {
    const h = this.hinweisAktiv;
    return h ? h.def.punkte(g).filter((x) => !x.s || h.seiten.includes(x.s)).map((x) => x.v) : [];
  }
  // ZEIGEN: z aus der Antwortbank (siehe zeigeTeileAus); null = zurück zum normalen Ablauf. Rückgabe: true, wenn etwas gezeigt wird.
  // phase: die Figur gleitet dorthin und hält an (Zeitlupe: langsam, rund 3 s); Zeitlupe ohne phase: die Übung läuft mit 35 % Tempo.
  // Kamera wie beim Coach-Hinweis: beste Seite für das erste rote Teil (sonst das erste grüne, bei der Rückenlinie von der Seite), etwas heran.
  zeigeAntwort(z) {
    const an = z && this.uebung && ((z.gruen && z.gruen.length) || (z.rot && z.rot.length) || z.linie || z.phase != null || z.zeitlupe);
    if (!an) {
      if (!this.zeigenAn) return false;
      if (this.festT != null) this.zeit = ((this.uebung && this.uebung.dauer) || [1])[0] * this.tJetzt;
      this.festT = null; this.tempo = this.zeigenAn.tempoVorher; this.zeigenAn = null;
      if (this.figur.zeigeTeile) this.figur.zeigeTeile(null); else if (this.figur.hebeHervor) this.figur.hebeHervor(null);
      for (const st of this.staebe || []) st.visible = false;
      if (this.fokus) this.fokus = { ziel: this.ziel.clone(), abstand: this.basisAbstand, zurueck: true };
      return false;
    }
    if (this.hinweisAktiv) this.hinweis(null);
    const gr = zeigeTeileAus(z.gruen, this.figur.teile), ro = zeigeTeileAus(z.rot, this.figur.teile);
    const tempoVorher = this.zeigenAn ? this.zeigenAn.tempoVorher : this.tempo;
    if (this.figur.zeigeTeile) {
      this.figur.matHinweis.color.set(ZEIGEN_GRUEN); this.figur.matHinweis.emissive.set(ZEIGEN_GRUEN); this.figur.matHinweis.emissiveIntensity = 0.75;
      if (this.figur.u && this.figur.u.uRotFarbe) this.figur.u.uRotFarbe.value.set(ZEIGEN_ROT);
      this.figur.zeigeTeile(gr, ro);
    } else if (this.figur.hebeHervor) this.figur.hebeHervor(gr.teile.length ? gr.teile : ro.teile, gr.teile.length ? ZEIGEN_GRUEN : ZEIGEN_ROT);   // alte gebaute Figur: nur eine Farbe
    const linie = z.linie === 'ruecken' ? 'ruecken-gerade' : ZEIGEN_LINIEN.includes(z.linie) ? z.linie : null;
    this.zeigenAn = { z, linie, tempoVorher, langsam: !!z.zeitlupe && z.phase != null, zeit: 0 };
    this.tempo = z.zeitlupe && z.phase == null ? tempoVorher * 0.35 : tempoVorher;
    if (z.phase != null) this.festT = Math.max(0, Math.min(1, +z.phase)); else this.festT = null;
    if (linie && !this.staebe) {   // zwei Stäbe (je Seite), beim ersten Mal gebaut; weiß gerändert, damit sie auf hellem und dunklem Grund zu sehen sind
      const m = new THREE.MeshBasicMaterial({ color: ZEIGEN_GRUEN, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
      const rohrG = new THREE.CylinderGeometry(0.009, 0.009, 1, 12), kugelG = new THREE.SphereGeometry(0.019, 14, 10);
      this.staebe = [0, 1].map(() => { const st = new THREE.Group(); st.add(new THREE.Mesh(rohrG, m), new THREE.Mesh(kugelG, m), new THREE.Mesh(kugelG, m)); st.renderOrder = 9; st.visible = false; this.szene.add(st); return st; });
    }
    for (const st of this.staebe || []) st.visible = false;
    // Kamera
    const erst = (ro.teile.length || ro.muskeln.length ? z.rot : z.gruen) || [], name = ZEIGEN_NAMEN[erst[0]] || erst[0], def = HINWEIS[name];
    const tZ = this.festT != null ? this.festT : this.tJetzt, g = gelenke(this.uebung.pose(tZ, this.zustand).pose);
    const w = this.blickWinkel(linie === 'ruecken-gerade' || linie === 'koerper-gerade' ? 'seite' : linie === 'knie-fuss' ? 'vorn' : def ? def.blick : 'schraeg', g);
    let wz = w;
    if (wz != null && linie === 'ruecken-gerade') { const hinten = Math.atan2(-g.R.vor.x, -g.R.vor.z), d = Math.atan2(Math.sin(hinten - wz), Math.cos(hinten - wz)); wz += Math.sign(d) * Math.min(Math.abs(d), 0.75); }   // schräg von hinten: Scheiben und Arme verdecken den Rücken von der Seite
    if (wz != null && this.steuerung) { this.steuerung.autoRotate = false; this.drehZiel = wz; }
    const pkt = def ? def.punkte(g).map((x) => x.v) : [g.becken.clone().lerp(g.brust, 0.5)];
    const mitte = pkt.reduce((a, v) => a.add(v), V()).divideScalar(Math.max(pkt.length, 1));
    this.fokus = { ziel: this.ziel.clone().lerp(mitte, 0.3), abstand: this.basisAbstand * 0.86 };
    return true;
  }
  // Jedes Bild, nur solange gezeigt wird: rote Streifen wandern, Rot pulsiert, die Rückenlinie folgt dem Rücken (sonst rechnet hier nichts)
  zeigenZeit(dt) {
    const za = this.zeigenAn; if (!za) return;
    za.zeit += dt;
    const u = this.figur.u;
    if (u && u.uRotZeit) { u.uRotZeit.value = za.zeit; u.uRotPuls.value = 0.55 + 0.3 * Math.sin(za.zeit * 4.2); }
    if (this.staebe) {
      const L = za.linie && this.gAktuell ? zeigenLinien(za.linie, this.gAktuell, this.kamera.position) : [];
      this.staebe.forEach((st, i) => {
        st.visible = i < L.length; if (!st.visible) return;
        const [p0, p1] = L[i], d = p1.clone().sub(p0), l = Math.max(1e-4, d.length()), [rohr, k0, k1] = st.children;
        rohr.position.copy(p0).addScaledVector(d, 0.5); rohr.quaternion.setFromUnitVectors(V(0, 1, 0), d.multiplyScalar(1 / l)); rohr.scale.set(1, l, 1);
        k0.position.copy(p0); k1.position.copy(p1);
      });
    }
  }
  // Blickwinkel (Azimut) für seite/schraeg/vorn, aus der Ausrichtung der Figur; nimmt die Möglichkeit, die am nächsten liegt
  blickWinkel(art, g) {
    if (!this.steuerung) return null;
    const winkel = (v) => (Math.hypot(v.x, v.z) > 0.35 ? Math.atan2(v.x, v.z) : null);
    const seite = winkel(g.R.links);
    if (seite == null) return null;
    let vorn = winkel(g.R.vor);
    if (vorn == null) vorn = seite - Math.PI / 2;
    const kand = art === 'seite' ? [seite, seite + Math.PI] : art === 'vorn' ? [vorn] : [vorn + 0.7, vorn - 0.7];
    const jetzt = this.steuerung.getAzimuthalAngle();
    const abst = (w) => Math.abs(Math.atan2(Math.sin(w - jetzt), Math.cos(w - jetzt)));
    return kand.sort((a, b) => abst(a) - abst(b))[0];
  }
  // Wo das erklärte Körperteil gerade auf dem Bildschirm ist (Pixel im Canvas), für den Pfeil
  hinweisBildschirm() {
    if (!this.hinweisAktiv || !this.gAktuell) return null;
    const pkt = this.hinweisPunkte(this.gAktuell);
    if (!pkt.length) return null;
    const v = pkt.reduce((a, b) => a.add(b), V()).divideScalar(pkt.length).project(this.kamera);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    return { x: (this.gespiegelt ? 1 - v.x : v.x + 1) / 2 * w, y: (1 - v.y) / 2 * h, sichtbar: v.z < 1 };
  }
  // Andere Seite (02.01.2027, Kundenwunsch: nicht nur rechter Arm und linkes Bein, auch andersherum): dieselbe geprüfte Bewegung als Spiegelbild. Gespiegelt wird das fertige Bild,
  // so bleiben Gelenke, Geräte und Griffe genau gleich; DK-Logo und Typenschilder drehen sich zurück und bleiben lesbar.
  andereSeite(an) {
    this.gespiegelt = !!an;
    this.canvas.style.transform = an ? 'scaleX(-1)' : '';
    if (this.figur.logoSpiegeln) this.figur.logoSpiegeln(this.gespiegelt);
    this.schriftDrehen();
    if (this.steuerung) this.steuerung.rotateSpeed = Math.abs(this.steuerung.rotateSpeed) * (an ? -1 : 1);   // der Finger zieht weiter in die richtige Richtung
  }
  schriftDrehen() { this.geraete.gruppe.traverse((o) => { if (o.userData.schrift) o.scale.x = this.gespiegelt ? -1 : 1; }); }
  hinweisZeit(dt) {
    if (!this.marken) return;
    const pkt = this.gAktuell ? this.hinweisPunkte(this.gAktuell) : [];
    const jetzt = performance.now() / 1000;
    this.marken.forEach((m, i) => {
      const an = i < pkt.length;
      m.glanz.visible = m.ring.visible = an;
      if (!an) return;
      m.glanz.position.copy(pkt[i]); m.ring.position.copy(pkt[i]);
      m.glanz.scale.setScalar(0.24 + 0.05 * Math.sin(jetzt * 4));
      const u = (jetzt * 0.9 + i * 0.5) % 1;
      m.ring.scale.setScalar(0.1 + 0.3 * u); m.ring.material.opacity = 1 - u;
    });
    if (this.hinweisAktiv) this.figur.matHinweis.emissiveIntensity = 0.7 + 0.5 * Math.sin(jetzt * 4);
  }
  // Kamera weich zum Fokus schieben und heranzoomen (bzw. zurück)
  fokusZeit(dt) {
    if (!this.fokus || !this.steuerung) return;
    const k = Math.min(1, dt * 2.5), z = this.steuerung.target;
    const neu = z.clone().lerp(this.fokus.ziel, k);
    this.kamera.position.add(neu.clone().sub(z)); z.copy(neu);
    const off = this.kamera.position.clone().sub(z), l = off.length();
    off.setLength(l + (this.fokus.abstand - l) * k);
    this.kamera.position.copy(z).add(off);
    if (this.fokus.zurueck && z.distanceTo(this.fokus.ziel) < 0.003 && Math.abs(l - this.fokus.abstand) < 0.005) this.fokus = null;
  }
  // Leuchtender Bodenkreis, Pulsringe und schwebende Lichtpunkte
  effekteBauen() {
    const kegel = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: leuchtTextur(rgba(this.farbeA, 0.55), rgba(this.farbeA, 0)), transparent: true, depthWrite: false, blending: this.mischung }));
    kegel.rotation.x = -Math.PI / 2; kegel.position.y = 0.004; this.szene.add(kegel); this.kegel = kegel;
    this.pulse = [0, 1].map((i) => {
      const r = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.66, 96), new THREE.MeshBasicMaterial({ color: i ? this.farbeB : this.farbeA, transparent: true, depthWrite: false, blending: this.mischung }));
      r.rotation.x = -Math.PI / 2; r.position.y = 0.006; this.szene.add(r); return r;
    });
    const n = 140, pos = new Float32Array(n * 3), farbe = new Float32Array(n * 3);
    const gold = this.farbeA.clone().lerp(new THREE.Color(0xffffff), 0.25), tuerkis = this.farbeB.clone().lerp(new THREE.Color(0xffffff), 0.25);
    this.partikelTempo = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const w = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 1.7;
      pos.set([Math.cos(w) * r, Math.random() * 2.6, Math.sin(w) * r], i * 3);
      farbe.set((Math.random() < 0.6 ? gold : tuerkis).toArray(), i * 3);
      this.partikelTempo[i] = 0.05 + Math.random() * 0.12;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(farbe, 3));
    this.partikel = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.035, map: leuchtTextur('rgba(255,255,255,1)', 'rgba(255,255,255,0)'), vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: this.mischung }));
    this.szene.add(this.partikel);
  }
  effekteZeit(dt, t) {
    if (!this.effekte) return;
    const p = this.partikel.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { let y = p.getY(i) + this.partikelTempo[i] * dt; if (y > 2.6) y = 0; p.setY(i, y); }
    p.needsUpdate = true;
    this.partikel.rotation.y += dt * 0.05;
    const jetzt = performance.now() / 1000;
    this.pulse.forEach((r, i) => {
      const u = (jetzt * 0.45 + i * 0.5) % 1;
      r.scale.setScalar(0.8 + u * 2.2); r.material.opacity = 0.65 * (1 - u);
    });
    this.kegel.material.opacity = 0.75 + 0.25 * t;
  }
  // Kamera um die Figur drehen (Grad), weich animiert; die Übung läuft dabei weiter
  drehe(grad) {
    if (!this.steuerung) return;
    this.steuerung.autoRotate = false;
    const basis = this.drehZiel != null ? this.drehZiel : this.steuerung.getAzimuthalAngle();
    this.drehZiel = basis + grad * RAD;
  }
  autoDrehen(an) { if (this.steuerung) { this.steuerung.autoRotate = an; this.drehZiel = null; } }
  setzeAzimut(w) {
    const z = this.steuerung.target, off = this.kamera.position.clone().sub(z);
    const sph = new THREE.Spherical().setFromVector3(off); sph.theta = w;
    this.kamera.position.copy(z).add(V().setFromSpherical(sph)); this.kamera.lookAt(z);
  }
  groesse() {
    const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 300;
    this.renderer.setSize(w, h, false); this.kamera.aspect = w / h; this.kamera.updateProjectionMatrix();
  }
  // Die fünf Zeitpunkte der Übung als Schnappschüsse (ohne Atmen und Wackeln: dieselbe Lage in Standbild und Live-Ansicht)
  hutSchnappUebung() {
    const f = this.figur, snaps = [], leb = this.lebendig; this.lebendig = false;
    try { for (const t of [0, 0.25, 0.5, 0.75, 1]) { this.bild(t); f.gruppe.updateMatrixWorld(true); this.geraete.gruppe.updateMatrixWorld(true); snaps.push(f.hutSchnapp(this.geraete.gruppe, this.gAktuell)); } } finally { this.lebendig = leb; }
    return snaps;
  }
  // Hut-Lage anwenden: k = auf dem Kopf mit kleiner Korrektur (a m anheben, b Grad nach vorn, c Grad zur Seite) · f = abgelegt bei (a, b, c) = (x, y, z) · w = bleibt weg. Setzt auch die Kamera-Box des Huts
  hutSetze(plan, snaps, kamera, hutBox) {
    const f = this.figur; f.hutKorr = f.hutFest = null; hutBox.makeEmpty(); this.hutPlan = plan;
    if (plan.art === 'k') {
      const K = plan.a || plan.b || plan.c ? f.hutKorrBauen(plan.a, plan.b, plan.c) : null;
      f.hutKorr = K; this.hutArt = K ? 'korrigiert' : 'normal';
      for (const s of snaps) hutBox.union(f.hutBox.clone().applyMatrix4(s.A.clone().multiply(K || new THREE.Matrix4()).multiply(s.T)));
      return true;
    }
    if (plan.art === 'f') { const h = f.hutAblegeMatrix(plan.a, plan.b, plan.c, kamera); f.hutFest = h.M; this.hutArt = 'abgelegt'; hutBox.union(f.hutBox.clone().applyMatrix4(h.W)); return true; }
    this.hutArt = 'weg'; return false;
  }
  // Gerechnete Lage aus HUT_TABELLE e = [Prüfsumme, Art, a, b, c]: gilt nur, solange Pose und Geräte noch dieselben sind; sonst null (dann geht es wie früher weiter und hutAusweichen rechnet neu)
  hutAusTabelle(animation, hutBox, e) {
    try {
      const snaps = this.hutSchnappUebung();
      if (this.figur.hutPruefsumme(snaps) !== e[0]) return null;
      this.hutSumme = e[0];
      return this.hutSetze({ art: e[1], a: e[2], b: e[3], c: e[4] }, snaps, animation.kameraRicht || V(0.62, 0.32, 0.72), hutBox);
    } catch (err) { return null; }
  }
  // Der Hut passt nicht wie gewohnt auf den Kopf und die Tabelle kennt die Übung nicht (mehr): eine feste Lage für die ganze Übung suchen (FigurModell: erst kleine Korrektur auf dem Kopf, sonst
  // neben dem Kopf ablegen). Das Ergebnis merkt sich die Ansicht (hutMerk). Fehler heißen nur: Hut bleibt weg, wie bisher
  hutAusweichen(animation, hutBox) {
    const f = this.figur;
    try {
      const snaps = this.hutSchnappUebung(), summe = f.hutPruefsumme(snaps), kamera = animation.kameraRicht || V(0.62, 0.32, 0.72);
      const schl = animation.schluessel ? animation.schluessel + '|' + summe + '|' + Math.round(snaps[0].T.elements[13] * 1000) : null;
      this.hutSumme = summe;
      let plan = schl && this.hutMerk && this.hutMerk.get(schl);
      if (!plan) {
        const alle = snaps.concat(hutAblaufSchnapp(animation, f)), korr = f.hutKorrekturSuchen(alle, this.hutVarianten || [0]), fest = !korr && f.hutAblegenSuchen(alle, snaps.length, kamera);
        plan = korr ? { art: 'k', a: korr.k.hoch, b: korr.k.nick, c: korr.k.roll } : fest ? { art: 'f', a: fest.x, b: fest.y, c: fest.z } : { art: 'w' };
        if (schl) (this.hutMerk || (this.hutMerk = new Map())).set(schl, plan);
      }
      return this.hutSetze(plan, snaps, kamera, hutBox);
    } catch (e) { /* Hut bleibt weg, wie bisher */ }
    f.hutKorr = f.hutFest = null; this.hutArt = 'weg';
    return false;
  }
  // uebung: { aufbau(geraete) → state, pose(t, state) → {pose, props}, ziel?: Vector3, abstand? }
  zeige(animation, muskeln) {
    this.hinweis(null); this.fokus = null;
    this.figur.hutFest = null; this.figur.hutKorr = null; this.hutArt = 'normal'; this.hutPlan = null;   // neue Übung: Hut zuerst wie gewohnt auf den Kopf
    this.geraete.leeren();
    this.uebung = animation;
    this.zustand = animation.aufbau ? animation.aufbau(this.geraete) : {};
    this.stangen = festeStangen(animation, this.geraete, this.zustand);
    if (this.gespiegelt) this.schriftDrehen();
    this.figur.markiere(muskeln || []);
    // Bewegung ausmessen: Figur + Geräte über mehrere Zeitpunkte, daraus Mittelpunkt und Abstand
    // Saunahut (FigurModell): bleibt nur auf, wenn er über die Übung und den Ablauf davor nirgends in Boden oder Gerät taucht
    const box = new THREE.Box3(), hut = this.figur.hut, hutBox = new THREE.Box3();
    let hutAuf = !!hut && !this.figur.ohneHut;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      this.bild(t);
      if (t === 0) { this.g0 = this.gAktuell; this.lebenArt = kategorie(this.g0); } else if (t === 1) this.g1 = this.gAktuell;
      this.figur.gruppe.updateMatrixWorld(true); this.geraete.gruppe.updateMatrixWorld(true);
      box.expandByObject(this.figur.gruppe);
      if (hutAuf) { hutAuf = this.figur.hutFrei(this.geraete.gruppe); hutBox.union(this.figur.hutBox.clone().applyMatrix4(hut.matrixWorld)); }
    }
    // Gerechnete Hut-Lage für diese Übung (Tabelle ganz unten, mit Prüfsumme)? Sonst wie früher prüfen und, wenn der Hut nicht passt, eine Lage suchen
    const tab = hut && !this.figur.ohneHut && this.figur.hutSchnapp && !this.hutOhneTabelle && animation.schluessel && HUT_TABELLE[animation.schluessel], tabHut = tab ? this.hutAusTabelle(animation, hutBox, tab) : null;
    if (tabHut !== null) hutAuf = tabHut;
    else {
      // Den ganzen Ablauf davor durchzurechnen dauert bis 2 s und hält das Scrollen an. Für die normale Figur am 30.12.2026 bei allen 418 Übungen geprüft: ändert nie etwas. Neue Übungen mit hutAblauf = true prüfen
      if (this.hutAblauf && hutAuf && new THREE.Box3().setFromObject(this.geraete.gruppe).max.y > 0.3) hutAuf = hutImAblauf(animation, this.figur);   // Matte, Stufe, Hanteln am Boden stören nie
      if (hut && !hutAuf && !this.figur.ohneHut && this.figur.hutSchnapp) hutAuf = this.hutAusweichen(animation, hutBox);   // sonst kleine Korrektur oder ablegen
    }
    if (hut) { hut.visible = hutAuf; if (this.figur.haarAnzeige) this.figur.haarAnzeige(); }
    if (this.figur.brustTeil) this.brust = this.figur.brustTeil(this.g0, this.g1, animation.schluessel);   // obere, mittlere oder untere Brust
    if (this.lebendig && this.figur.spannung) this.figur.spannung(...seitenAnteil(this.g0, this.g1));
    if (hutAuf) box.union(hutBox);
    const nurFigur = box.clone();
    box.expandByObject(this.geraete.gruppe);
    // Geräte zählen nur halb (eine lange Stange soll die Figur nicht winzig machen)
    const mitte = nurFigur.getCenter(V()).lerp(box.getCenter(V()), 0.35);
    const groesse = nurFigur.getSize(V()).lerp(box.getSize(V()), 0.25);
    const radius = Math.max(groesse.length() * 0.42, groesse.y * 0.56, 0.55);
    const fov = this.kamera.fov * RAD;
    const hFov = 2 * Math.atan(Math.tan(fov / 2) * this.kamera.aspect);
    const ab = (radius / Math.sin(Math.min(fov, hFov) / 2)) * (this.effekte ? 1.12 : 1.02);
    // Live-Ansicht: Knöpfe liegen unten über dem Bild, darum Figur etwas nach oben rücken
    if (this.effekte) mitte.y -= radius * 0.16;
    this.ziel.copy(mitte); this.basisAbstand = ab;
    // Mitte der Bewegung und wie nah man heran darf: so nah, dass die ganze Bewegung noch ins Bild passt (19.11.2026)
    const bw = bewegungsMitte(animation, this.zustand, 16, muskeln);
    this.bewegMitte = bw ? bw.mitte : null; this.bewegGroesse = bw ? bw.groesse : null; this.bewegNah = bw ? Math.max(0.5, Math.min(ab * 0.5, bw.groesse * 0.75 / Math.tan(Math.min(fov, hFov) / 2))) : Math.min(ab * 0.55, 0.95);
    if (this.steuerung) { this.steuerung.target.copy(mitte); this.steuerung.minDistance = this.bewegNah; this.steuerung.maxDistance = ab * 1.8; }
    const richt = (animation.kameraRicht || V(0.62, 0.32, 0.72)).clone().normalize();
    this.kamera.position.copy(mitte).add(richt.multiplyScalar(ab));
    this.kamera.lookAt(mitte);
    if (this.effekte) { for (const o of [this.kegel, ...this.pulse]) o.position.set(mitte.x, o.position.y, mitte.z); this.partikel.position.set(mitte.x, 0, mitte.z); }
    this.drehZiel = null;
    this.zeit = 0;
    // Ablauf davor (hinlaufen, aufheben, hinsetzen, greifen): nur in der Live-Ansicht, nicht bei Standbildern
    this.intro = null;
    if (this.einleitung) {
      try { this.intro = baueEinleitung(animation, this.geraete, this.zustand, richt.clone()); this.introZeit = 0; } catch (e) { this.intro = null; }
    }
    this.anstrengung = 0; this.mundWert = 0; this.spannWert = 0; this.blickKopf = 0; this.blickFest = null; this.blickPunkt = null; this.folgePunkte = null; this.federn = null; if (this.figur) this.figur.hutLage = null; this.stillZeit = 0;   // neue Übung: Gesicht und Muskeln fangen entspannt an
    // Wo die Hände greifen werden: dorthin schaut er kurz vorher
    this.griffOrte = {};
    if (this.intro && this.lebendig) for (const s of ['l', 'r']) {
      const p = this.intro.griffPlan && this.intro.griffPlan[s], h = p && this.intro.pose(p.an).hand;
      if (h && h[s]) this.griffOrte[s] = h[s].clone();
    }
  }
  // Die Figur lebt (Devin, 1.11.: „ausatmen, dass der Körper ein bisschen hochgeht und wieder runter … von der Brust her“, „leichte
  // Bewegungen, wenn man da steht … nicht die ganze Zeit still“, keine Zuckungen; 2.11.: „mehr aus der Brust atmen … Gesicht … ein bisschen
  // verzieht, weil es schwer ist … kleine Details“). Läuft nach der echten Zeit, auch in Pausen, und liegt über der Bewegung der Übung.
  // Atem: Brust und Bauch wölben sich (uAtem im Shader), Schultern und Kopf heben sich. In der Übung im Takt der Wiederholung: bei der Anstrengung
  // ausatmen, beim Zurückgehen einatmen; sonst frei (rund 4 s, einatmen schneller). stand = { atemZiel, anstrengung, mund, spann } aus takt()
  atme(pose, stand = null) {
    const z = this.lebenZeit, dt = Math.min(0.1, Math.max(0, z - (this.lebenVorher == null ? z : this.lebenVorher))); this.lebenVorher = z; this.lebenDt = dt;
    const ph = (z / 4.2) % 1, frei = ph < 0.4 ? glaettung(ph / 0.4) : 1 - glaettung((ph - 0.4) / 0.6);
    const zieh = (alt, ziel, tempo) => (alt == null ? ziel : alt + (ziel - alt) * Math.min(1, dt * tempo));   // weich, kein Sprung zwischen Übung und Pause
    this.atemWert = zieh(this.atemWert, stand && stand.atemZiel != null ? stand.atemZiel : frei, 7);
    this.spannWert = zieh(this.spannWert, stand ? stand.spann : pose.spannZiel || 0, 6);
    this.laecheln = zieh(this.laecheln, this.laechelZiel || 0, 3);
    pose.spann = this.spannWert;
    this.anstrengung = zieh(this.anstrengung, stand ? stand.anstrengung : pose.anstrengungZiel || 0, 5);
    this.mundWert = zieh(this.mundWert, stand ? stand.mund : 0, 9);
    const atem = this.atemWert, an = this.anstrengung;
    pose.atem = atem;
    pose.schulterHub = (pose.schulterHub || 0) + 0.011 * atem;
    // Lidschlag alle 2,5–6 s, dauert rund 0,17 s
    if (this.blinzelAb == null) this.blinzelAb = z + 1.5;
    if (z > this.blinzelAb + 0.17) this.blinzelAb = z + 2.5 + 3.5 * Math.random();
    const bl = z > this.blinzelAb ? Math.sin(Math.PI * Math.min(1, (z - this.blinzelAb) / 0.17)) : 0;
    // Blick: die Augen wandern alle 0,8–3,5 s um wenige Grad und springen schnell dorthin, unter Last bleiben sie fast geradeaus
    if (this.blickAb == null || z > this.blickAb) { this.blickAb = z + 0.8 + 2.7 * Math.random(); this.blickZiel = [(Math.random() - 0.5) * 0.22, (Math.random() - 0.5) * 0.1]; }
    const fest = this.blickFest;   // schaue(): gerade auf einen bestimmten Punkt
    this.blickX = zieh(this.blickX, fest ? fest[0] : this.blickZiel[0] * (1 - 0.7 * an), 30); this.blickY = zieh(this.blickY, fest ? fest[1] : this.blickZiel[1] * (1 - 0.7 * an), 30);
    pose.mimik = { an, bl, mund: this.mundWert, bx: this.blickX, by: this.blickY, la: this.laecheln };
    // Kopf: langsam und wenig, zwei überlagerte Wellen ohne gemeinsamen Takt (wirkt nicht wie eine Schleife); bei Anstrengung etwas vor
    pose.kopf = Object.assign({}, pose.kopf, { neigung: ((pose.kopf && pose.kopf.neigung) || 0) + 1.2 * welle(z, 0.71, 1.9) + 2.5 * an, dreh: ((pose.kopf && pose.kopf.dreh) || 0) + 1.8 * welle(z, 0.47, 0.4) });
  }
  // Wo steht die Wiederholung: Anstrengung 0…1 (hoch beim Hochdrücken/Ziehen, etwas auch beim Absenken, wird über die ersten Wiederholungen stärker),
  // Atem und Mund (beim Anstrengen ausatmen, Lippen öffnen sich etwas), Spannung der Muskeln (beim Hochdrücken wachsend, oben voll, beim Absenken nachlassend, nie ganz weg).
  // Ohne laufende Übung (Pause, Coach zeigt eine Stelle): null. Gleichmäßige Abläufe (nur eine Richtung, z. B. Marsch): gleichbleibend, Atem frei
  takt() {
    const dauer = this.uebung && this.uebung.dauer;
    if (!this.laeuft || this.festT != null || this.intro) return null;
    const d = dauer || [1.0, 0.4, 2.0, 0.5], ges = d[0] + d[1] + d[2] + d[3], x = this.zeit % ges, muede = 0.7 + 0.3 * Math.min(1, this.zeit / 20);
    if (this.uebung.belastung) { const w = this.uebung.belastung(this.tJetzt); return { atemZiel: 1 - w, anstrengung: muede * (0.25 + 0.6 * w), mund: 0.5 * w, spann: muede * (0.45 + 0.55 * w) }; }   // Seitenwechsel in einem Durchgang: beim Strecken ausatmen, beim Zurückkommen einatmen
    if (d[2] < 0.01 || d[0] < 0.01) return { atemZiel: null, anstrengung: muede * 0.5, mund: 0, spann: muede * 0.7 };
    if (x < d[0]) { const u = x / d[0]; return { atemZiel: 1 - glaettung(u), anstrengung: muede * (0.6 + 0.4 * Math.sin(Math.PI * u)), mund: Math.sin(Math.PI * u), spann: muede * (0.45 + 0.55 * glaettung(u)) }; }
    if (x < d[0] + d[1]) return { atemZiel: 0, anstrengung: muede * 0.45, mund: 0.1, spann: muede };
    if (x < d[0] + d[1] + d[2]) { const u = (x - d[0] - d[1]) / d[2]; return { atemZiel: glaettung(u), anstrengung: muede * (0.4 + 0.35 * u), mund: 0, spann: muede * (1 - 0.55 * glaettung(u)) }; }
    return { atemZiel: 1, anstrengung: muede * 0.75, mund: 0, spann: muede * 0.45 };
  }
  // Dazu: Im Stand verlagert sich das Gewicht (Becken unter 1 cm, Rumpf unter 1°), im Sitzen nur der Rumpf; die Füße bleiben stehen. Hände an
  // losem Gerät wackeln um Millimeter, unter Last etwas mehr (Griff und Stange gehen mit), an festen Stangen nicht; die Hand drückt den Griff unter Last fester
  belebe(pose) {
    this.atme(pose, this.takt());
    const still = !this.laeuft && this.festT == null;   // Pause: er schaut dich an und lächelt leicht, solange du nicht hinter ihm stehst
    this.schaue(pose, still ? pose.blickPunkt || this.kamera.position : null, still ? 1 : 0, still);
    // Steht er länger: alle paar Sekunden rollt er locker die Schultern
    this.stillZeit = still ? (this.stillZeit || 0) + (this.lebenDt || 0) : 0;
    if (this.stillZeit > 3) { const u = ((this.stillZeit - 3) % 7) / 1.6; if (u < 1) pose.schulterHub = (pose.schulterHub || 0) + 0.03 * Math.sin(Math.PI * u) ** 2; }
    if (this.figur.glanz) this.figur.glanz(Math.min(1, this.zeit / 40));
    const z = this.lebenZeit, art = this.lebenArt, stand = art === 'stehen', sitz = art === 'sitzen', last = this.anstrengung || 0, wackel = 0.0012 + 0.0012 * last;
    const dx = stand ? 0.008 * welle(z, 0.53, 0.3) : 0, dz = stand ? 0.004 * welle(z, 0.37, 2.2) : 0;
    if (stand || sitz) {
      const faktor = stand ? 1 : 0.5, r = pose.rumpf || {};
      pose.rumpf = Object.assign({}, r, { seit: (r.seit || 0) - 0.5 * faktor * welle(z, 0.53, 0.3), drehung: (r.drehung || 0) + 0.7 * faktor * welle(z, 0.31, 1.1) });
    }
    if (dx || dz) pose.becken = pose.becken.clone().add(V(dx, 0, dz));
    if (pose.hand) {
      const hand = {};
      for (const s of ['l', 'r']) {
        const h = pose.hand[s]; if (!h) continue;
        if (pose.fest && pose.fest[s]) { hand[s] = h; continue; }
        const n = h.clone().add(V(dx + wackel * welle(z, 6.1, 0.2), wackel * welle(z, 5.3, 1.3), dz + wackel * welle(z, 7.3, 2.6)));
        if (h.genau) n.genau = h.genau;
        hand[s] = n;
      }
      pose.hand = Object.assign({}, pose.hand, hand);
    }
    const druck = 1.02 + 0.03 * last + 0.012 * welle(z, 1.5, 0);
    pose.griffZu = { l: druck, r: druck };
  }
  // Kopf und Augen schauen zu einem Punkt (ziel 0…1): die Augen springen hin, der Kopf kommt weich nach, den Rest des Winkels halten die Augen. Steht der Punkt
  // hinter ihm, lässt er es. Kopf bis 42° zur Seite, 28° hoch, 38° runter
  schaue(pose, punkt, ziel, laecheln = false) {
    if (punkt) this.blickPunkt = punkt.clone();
    this.laechelZiel = 0; this.blickFest = null;
    if (pose.kopfStill) { this.blickKopf = 0; return; }   // Nacken schwer (18.11.2026): Gerät am Kopf, die Hände halten es (Scheibe): kein Blick zur Kamera
    if (!this.blickPunkt || (ziel < 0.01 && this.blickKopf < 0.005)) { this.blickKopf = 0; return; }
    const g = gelenke(pose), auge = V(0, -0.09, 0.07).applyQuaternion(g.kopfQ).add(g.kopf);
    const d = this.blickPunkt.clone().sub(auge).applyQuaternion(g.kopfQ.clone().invert());
    const gier = Math.atan2(d.x, d.z) / RAD, nick = Math.atan2(-d.y, Math.hypot(d.x, d.z)) / RAD;
    if (Math.abs(gier) > 75) ziel = 0;
    this.blickKopf += (ziel - this.blickKopf) * Math.min(1, (this.lebenDt || 0) * 4.5);
    const gk = grenze(gier, -42, 42) * this.blickKopf, nk = grenze(nick, -28, 38) * this.blickKopf;
    pose.kopf = Object.assign({}, pose.kopf, { neigung: (pose.kopf.neigung || 0) + nk, dreh: (pose.kopf.dreh || 0) + gk });
    if (ziel > 0.01) { this.blickFest = [grenze((gier - gk) * RAD, -0.38, 0.38), grenze((nk - nick) * RAD, -0.25, 0.25)]; if (laecheln) this.laechelZiel = 1; }
  }
  // Wohin er im Ablauf schaut: kurz bevor sich eine Hand auf den Weg macht zum Griff, bis sie zugegriffen hat
  griffBlick(sek) {
    const plan = this.intro.griffPlan || {}, summe = V();
    let w = 0, n = 0;
    for (const s of ['l', 'r']) {
      const p = plan[s], o = this.griffOrte && this.griffOrte[s];
      if (!p || !o) continue;
      const g = glaettung((sek - p.an + p.weg + 0.4) / 0.25) * (1 - glaettung((sek - p.an - 0.1) / 0.4));
      if (g > 0.001) { summe.addScaledVector(o, g); n += g; w = Math.max(w, g); }
    }
    return n ? { punkt: summe.divideScalar(n), w } : null;
  }
  // Was dem Körper nachschwingt: Saum von Shirt und Hosenbeinen, die Enden einer beladenen Langhantel (kommt sie aus dem Takt, federn die Scheiben)
  schwingt(g) {
    const dt = this.lebenDt || 0, f = this.figur;
    if (!dt || !f.u || !f.u.uStoff) return;
    const F = this.federn || (this.federn = { top: new Feder(2.4, 0.62, 0.012), l: new Feder(2.3, 0.55, 0.016), r: new Feder(2.3, 0.55, 0.016), stange: new Feder(3.2, 0.16, 0.05), alt: {}, e: { hut: 1, top: 0, l: 0, r: 0 } });
    const z = this.lebenZeit || 0, tempo = (name, p) => { const a = F.alt[name], v = a ? a.distanceTo(p) / dt : 0; if (a) a.copy(p); else F.alt[name] = p.clone(); return Math.min(1, v / 0.55); };
    const huell = (name, v, an = 9, ab = 1.6) => { F.e[name] += (v - F.e[name]) * Math.min(1, dt * (v > F.e[name] ? an : ab)); return F.e[name]; };   // reagiert schnell, klingt langsam aus
    // Hut (Devin, 2.11.: „ein bisschen wackeln … wie ein bisschen locker“; 3.11.: „wackelt viel zu sehr“, „vielleicht sogar teilweise Standbild“; 4.11.: „nicht mehr bewegt, wenn er sich bewegt“): Er sitzt fest auf dem Kopf, bei jeder Bewegung des Körpers, auch in der Übung.
    // Nur wer still steht, dessen Hut wogt noch ganz leise. Das blendet weich ein und aus, damit nichts ruckt, und bleibt über die Pause einer Wiederholung aus; es fängt aus an, sonst ruckt er beim Losgehen
    if (f.hut && (f.hutFest || f.hut.userData.fest)) { f.hut.userData.schwung.value.set(0, 0); f.hut.userData.glocke.value.set(0, 0); f.hutLage = null; }   // abgelegt oder fester Hut (31.12.2026): nichts wackelt
    else if (f.hut && f.hut.visible) {
      const bewegt =Math.max(tempo('hut', g.kopf), 0.6 * Math.max(tempo('hl', g.hand.l), tempo('hr', g.hand.r), tempo('kl', g.knie.l), tempo('kr', g.knie.r), tempo('fl', g.knoechel.l), tempo('fr', g.knoechel.r)));
      const still = 1 - huell('hut', Math.min(1, bewegt * 5), 5, 0.7);
      f.hut.userData.schwung.value.set(still * 0.004 * Math.sin(z * 2.9), still * 0.003 * Math.sin(z * 2.3 + 2));
      const dq = new THREE.Quaternion().setFromEuler(new THREE.Euler(still * 0.005 * Math.sin(z * 1.7 + 1), 0, still * 0.006 * Math.sin(z * 2.3))), P = V(0, 1.83, -0.012), P2 = P.clone().applyQuaternion(dq);
      f.hutLage = (f.hutLage || new THREE.Matrix4()).compose(P.clone().sub(P2), dq, V(1, 1, 1));
      f.hut.userData.glocke.value.set(0.0009 * still, z * 8.5);
    }
    // Shirt und Hosenbeine laufen nach, der Saum wellt sich, solange sie in Bewegung sind. 26.12.2026 (Devin: „dass da nicht zu viel gewackelt wird“): stark gedämpft, höchstens 1,6 cm, ein Drittel der Welle; der Stoff folgt ruhig und schwingt nicht nach
    const v0 = F.top.schritt(g.becken, dt), v1 = F.l.schritt(g.knie.l, dt), v2 = F.r.schritt(g.knie.r, dt);
    f.u.uStoff.value[0].copy(v0); f.u.uStoff.value[1].copy(v1); f.u.uStoff.value[2].copy(v2);
    f.u.uWelle.value.set(0.05 * huell('top', tempo('top', g.becken)), 0.004 + 0.06 * huell('l', tempo('l', g.knie.l)), 0.004 + 0.06 * huell('r', tempo('r', g.knie.r)));
    f.u.uStoffZeit.value = z;
    const lh = this.zustand && this.zustand.lh;
    if (lh && lh.children.length >= 11 && lh.children[0].scale.y === 1) {
      const th = (0.02 - F.stange.schritt(lh.position, dt).y) * grenze((lh.position.y - 0.25) / 0.2, 0, 1);   // Ruhe: Scheiben hängen etwas (rund 1 cm), bremst oder beschleunigt die Stange, schwingen sie; am Boden liegen sie auf
      for (let i = 1; i < lh.children.length; i++) {
        const c = lh.children[i], b = c.userData.lage || (c.userData.lage = { x: c.position.x, y: c.position.y, r: c.rotation.z }), sg = Math.sign(b.x), hebel = Math.abs(b.x) - 0.3;
        c.position.x = sg * (0.3 + hebel * Math.cos(th)); c.position.y = b.y - hebel * Math.sin(th); c.rotation.z = b.r - sg * th;
      }
    }
  }
  // Zoom zur Bewegung (19.11.2026, Devin: „gerade auf den Körper zoomst, auf die Bewegung, die gerade aktuell ausgeführt wird … wenn du da reinzoomst, zoomst du nach unten, aber nicht
  // zu der Übung“): Je näher die Kamera kommt, desto mehr wandert ihr Ziel von der Mitte der Übung (die für die Knöpfe unten etwas tiefer liegt) zur Mitte der Bewegung
  // (bewegungsMitte: Hände beim Curl, Hüfte und Knie bei der Kniebeuge, der Kopf bei Nackenübungen). Beim Rauszoomen geht es wieder zur Mitte. Bis dahin zoomte es zu den Fingern
  // (zoomToCursor) und blieb danach am nächsten Gelenk hängen, beides zog oft nach unten
  kameraFolgt(dt) {
    const st = this.steuerung;
    if (!st || this.fokus) return;
    const z = st.target, l = this.kamera.position.distanceTo(z), nah = this.basisAbstand * 0.9;
    const u = this.bewegMitte ? glaettung((nah - l) / Math.max(0.05, nah - st.minDistance)) : 0;
    const soll = u > 0 ? this.ziel.clone().lerp(this.bewegMitte, u) : this.ziel;
    if (z.distanceTo(soll) > 0.002) { const neu = z.clone().lerp(soll, Math.min(1, dt * 4)); this.kamera.position.add(neu.clone().sub(z)); z.copy(neu); }
  }
  // Ein Bild des Ablaufs davor: Geräte gehen erst mit, wenn die Hände sie gegriffen haben
  introBild(sek) {
    const pose = this.intro.pose(sek);
    if (this.lebendig) {
      this.atme(pose);
      const b = this.griffBlick(sek), anfang = sek < 1.2;   // kommt rein, schaut dich kurz an; dann zum Griff
      this.schaue(pose, b ? b.punkt : anfang ? this.kamera.position : null, b ? b.w : anfang ? 1 : 0, !b && anfang);
    }
    const g = gelenke(pose);
    if (this.lebendig) g.atem *= brustFrei(g);
    this.gAktuell = g;
    if (this.intro.gehtMit(sek)) { const erg = this.uebung.pose(this.intro.tStart, this.zustand); if (erg.props) erg.props(g, this.zustand); }
    if (this.lebendig) this.schwingt(g);
    this.geraete.nachBild();
    haltErkennen(g, this.zustand, this.stangen || [], this.geraete.gruppe);
    this.figur.stelle(g);
    this.figur.glut(0);
  }
  bild(t) {
    if (!this.uebung) return;
    if (this.zustand) this.zustand.runter = !!this.runter;   // für Übungen, die hoch anders aussehen als runter (Zottman Curl)
    const erg = this.uebung.pose(t, this.zustand);
    const griffAchse = this.zustand && this.zustand.griffAchse;
    if (griffAchse && !erg.pose.griffAchse) erg.pose.griffAchse = griffAchse;
    festErkennen(erg.pose, this.stangen || []);
    if (this.lebendig) this.belebe(erg.pose);
    const g = gelenke(erg.pose);
    if (this.lebendig) g.atem *= brustFrei(g);
    this.gAktuell = g;
    if (erg.props) erg.props(g, this.zustand);
    // Erstes Bild mit Kurzhantel: erst props kennt die Griffachse, also die Hand gleich danach ausrichten (sonst springt sie im nächsten Bild)
    if (!griffAchse && this.zustand && this.zustand.griffAchse) return this.bild(t);
    if (this.lebendig) this.schwingt(g);
    this.geraete.nachBild();   // Kabelrollen, Gewichtsblock folgt dem Kabel
    haltErkennen(g, this.zustand, this.stangen || [], this.geraete.gruppe);   // erst die Geräte setzen, dann weiß die Hand, ob sie zur Faust wird
    this.figur.stelle(g);
    this.figur.glut(t);
  }
  // Tempo: hoch (konzentrisch) 1 s, oben 0,4 s, runter 2 s, unten 0,4 s
  phase(sek) {
    const dauer = this.uebung && this.uebung.dauer || [1.0, 0.4, 2.0, 0.5];
    const ges = dauer.reduce((a, b) => a + b, 0);
    let x = sek % ges;
    this.runter = x >= dauer[0] + dauer[1];
    const glatt = (u) => (this.uebung && this.uebung.gleichmaessig ? u : u * u * (3 - 2 * u));   // gleichmäßig: die Vorlage bremst selbst (Seitenwechsel in einem Durchgang)
    if (x < dauer[0]) {
      let u = x / dauer[0];
      // Es wird schwer: mitten im Hochdrücken wird er langsamer, umso mehr, je länger die Übung läuft (nicht bei Halten, Sprüngen, Seitenwechseln)
      if (this.lebendig && dauer[0] >= 0.8 && dauer[2] > 0.01 && dauer[0] !== 1.5 && !(this.uebung && this.uebung.gleichmaessig)) u += (0.25 + 0.3 * Math.min(1, this.zeit / 20)) * Math.sin(2 * Math.PI * u) / (2 * Math.PI);
      return glatt(u);
    }
    x -= dauer[0]; if (x < dauer[1]) return 1;
    x -= dauer[1]; if (x < dauer[2]) return 1 - glatt(x / dauer[2]);
    return 0;
  }
  start() {
    let vorher = performance.now(), mess = 0, messN = 0;
    const schleife = (jetzt) => {
      this._raf = requestAnimationFrame(schleife);
      // Nicht zu sehen (Pause im Training, Blatt zu, weggescrollt, App im Hintergrund): nichts rechnen und die Zeit anhalten; danach geht es dort weiter, wo es stand (17.11.2026)
      if (this.ruhen || !this.canvas.isConnected || document.hidden) { vorher = jetzt; return; }
      // Schafft das Gerät das Bild nicht (im Schnitt unter 30 Bilder/s über 2 s), wird es etwas weniger scharf gerechnet: die Bewegung bleibt flüssig
      if (jetzt - vorher < 100) { mess += jetzt - vorher; messN++; }
      if (mess > 2000) { if (mess / messN > 34 && this.renderer.getPixelRatio() > 1) this.renderer.setPixelRatio(Math.max(1, this.renderer.getPixelRatio() * 0.8)); mess = 0; messN = 0; }
      const dt = Math.min((jetzt - vorher) / 1000, 0.1); vorher = jetzt;
      this.lebenZeit += dt;
      if (this.laeuft) this.zeit += dt * this.tempo * (this.lebendig ? 1 + 0.05 * welle(this.lebenZeit, 0.37, 0.9) : 1);   // kein Takt wie vom Metronom: jede Wiederholung etwas anders
      let t = 0;
      if (this.uebung) {
        // Coach erklärt: Figur gleitet zur Stelle festT und bleibt dort stehen
        if (this.festT != null) this.intro = null;
        if (this.intro) {
          if (this.laeuft) this.introZeit += dt * this.tempo;
          if (this.introZeit < this.intro.dauer) this.introBild(this.introZeit);
          else { this.zeit = this.intro.tStart > 0.5 ? (this.uebung.dauer || [1.0, 0.4, 2.0, 0.5])[0] : 0; this.intro = null; }
        }
        if (!this.intro) {
          if (this.festT != null) { this.tJetzt += (this.festT - this.tJetzt) * Math.min(1, dt * (this.zeigenAn && this.zeigenAn.langsam ? 0.75 : 3)); t = this.tJetzt; }   // ZEIGEN mit Zeitlupe: langsam hin
          else { t = this.phase(this.zeit); this.tJetzt = t; }
          this.bild(t);
        }
      }
      this.effekteZeit(dt, t);
      this.hinweisZeit(dt);
      this.zeigenZeit(dt);
      this.fokusZeit(dt);
      if (this.steuerung && this.drehZiel != null) {
        const jetzt = this.steuerung.getAzimuthalAngle();
        let d = this.drehZiel - jetzt; d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) < 0.003) this.drehZiel = null; else this.setzeAzimut(jetzt + d * Math.min(1, dt * 7));
      }
      this.kameraFolgt(dt);
      if (this.steuerung) this.steuerung.update();
      this.renderer.render(this.szene, this.kamera);
      if (this.beiBild) this.beiBild();
    };
    this._raf = requestAnimationFrame(schleife);
  }
  stopp() { cancelAnimationFrame(this._raf); }
  standbild(t) { this.bild(t); this.renderer.render(this.szene, this.kamera); }
  entsorgen() { this.stopp(); this.renderer.dispose(); if (this.steuerung) this.steuerung.dispose(); }
}

// --- HUT_TABELLE (erzeugt von werkzeug/baue-hut-tabelle.js, nicht von Hand ändern) ---
// 28.12.2026 am Mac für den lockeren Hut neu gerechnet (im Browser mit derselben Suche, hutVarianten 0 und 1,8 cm).
// Gerechnete Hut-Lagen (G9-H, 9.11.). Schlüssel = animation.schluessel, Wert = [Prüfsumme, Art, a, b, c]: k = auf dem Kopf [m anheben, Grad nach vorn, Grad zur Seite], f = abgelegt [x, y, z in m], w = bleibt weg
const HUT_TABELLE = {
  "rudern:{\"art\":\"umgekehrt\",\"knie\":true,\"tisch\":true,\"standVersatz\":[0,0,-0.25]}": [2544509903,"k",0.005,0,0],   // tisch_rudern_knie
  "liegestuetz:{\"art\":\"handstand\",\"standVersatz\":[0,0,0.2]}": [3894832943,"f",0.5216,0,0.2296],   // handstand_wand_halten
  "beincurl:{\"art\":\"gleiten_einbeinig\"}": [1919560627,"f",0.44,0,-0.652],   // beincurl_handtuch_einbeinig
  "rumpfuebung:{\"art\":\"rueckenstrecker_maschine\"}": [1767564426,"w"],   // rueckenstrecker_maschine
  "liegestuetz:{\"art\":\"erhoeht\"}": [2664198677,"f",0.2598,0.005,0.7093],   // liegestuetz_fuesse_erhoeht
  "bankdruecken:{\"last\":\"kurzhanteln\",\"art\":\"boden\"}": [2536951367,"k",0,-10,5],   // kurzhantel_bodendruecken
  "bankdruecken:{\"last\":\"kurzhanteln\",\"art\":\"ueberzug\"}": [1338568135,"k",0,-15,0],   // kurzhantel_pullover
  "liegestuetz:{\"art\":\"pike\"}": [2384873787,"f",0.15,0.005,0.703],   // pike_liegestuetz
  "liegestuetz:{\"art\":\"pike_erhoeht\"}": [3680548504,"f",0.0932,0.005,0.7256],   // pike_liegestuetz_erhoeht
  "liegestuetz:{\"art\":\"handstand_liegestuetz\",\"standVersatz\":[0,0,0.2]}": [4266402239,"f",0.5216,0,0.2542],   // handstand_liegestuetz_wand
  "schulterheben:{\"art\":\"reverse_fly\",\"last\":\"kurzhanteln\",\"brustgestuetzt\":true}": [558603626,"w"],   // kurzhantel_reverse_flys
  "klimmzug:{\"art\":\"bauchlage\"}": [725460952,"k",0.005,15,0],   // bauchlage_latzug_handtuch
  "klimmzug:{\"art\":\"band\"}": [2216347844,"w"],   // klimmzug_band_assistiert
  "rudern:{\"art\":\"brustgestuetzt\",\"last\":\"kurzhanteln\"}": [2928920741,"w"],   // kurzhantel_rudern_brustgestuetzt
  "schulterzug:{\"art\":\"yt_bauchlage\"}": [2006813661,"f",-0.22,0.005,-0.7955],   // bauchlage_ytw
  "schulterheben:{\"art\":\"ytw\",\"last\":\"kurzhanteln\",\"brustgestuetzt\":true}": [1505613618,"w"],   // schraegbank_y_heben
  "curl:{\"art\":\"maschine\"}": [3737795106,"k",0,-5,0],   // bizeps_maschine
  "trizeps:{\"art\":\"ueberkopf\",\"last\":\"kurzhantel\"}": [3144465022,"w"],   // kurzhantel_trizeps_ueberkopf
  "bankdruecken:{\"last\":\"sz\",\"art\":\"stirn\"}": [2168129996,"f",0.2598,0,-0.2117],   // sz_stirndruecken
  "rumpfuebung:{\"art\":\"rueckenstrecker_sanft\"}": [1324918100,"f",0.5216,0,-0.2746],   // rueckenstrecker_bauchlage_sanft
  "hueftheben:{\"art\":\"bridge\",\"last\":\"keine\"}": [3192935272,"f",0.44,0,-0.4476],   // glute_bridge
  "rumpfuebung:{\"art\":\"rueckenstrecker\"}": [482999759,"w"],   // rueckenstrecker_45
  "beincurl:{\"art\":\"gleiten\"}": [2715885511,"f",0.44,0,-0.652],   // beincurl_handtuch
  "rumpfuebung:{\"art\":\"crunch\"}": [200654065,"f",-0.27,0.005,-0.8437],   // crunch
  "rumpfuebung:{\"art\":\"kabelcrunch\"}": [1315871401,"w"],   // kabelcrunch
  "curl:{\"art\":\"scott\",\"last\":\"kurzhanteln\",\"einarmig\":true}": [2433074192,"k",0,-20,-10],   // scott_curl_kurzhantel
  "curl:{\"art\":\"spider\",\"last\":\"kurzhanteln\"}": [1898629158,"w"],   // spider_curl
  "rumpfuebung:{\"art\":\"situp\"}": [2734822232,"w"],   // sit_up
  "rumpfuebung:{\"art\":\"fahrrad\"}": [3317231972,"f",-0.18,0.005,-0.66],   // fahrrad_crunch
  "rumpfuebung:{\"art\":\"negativ_crunch\"}": [3161798667,"k",0.02,0,5],   // negativ_crunch
  "klimmzug:{\"art\":\"latzug\",\"maschine\":true}": [3388222223,"w"],   // latzug_maschine
  "schulterdruecken:{\"art\":\"arnold\",\"sitzend\":true}": [3016562967,"w"],   // arnold_press
  "kniebeuge:{\"ablaufBand\":\"schlinge\",\"last\":\"band\"}": [3150353983,"k",0.03,-15,5],   // kniebeuge_band
  "hueftheben:{\"art\":\"einbeinig\"}": [866012923,"f",0.44,0,-0.4476],   // glute_bridge_einbeinig
  "hueftheben:{\"art\":\"marsch\"}": [955821466,"f",0.44,0,-0.4541],   // glute_bridge_marsch
  "vierfuessler:{\"art\":\"katze_kuh\"}": [3864341468,"k",0,-5,0],   // katze_kuh
  "dehnung:{\"art\":\"kindshaltung\"}": [3152083156,"f",0.5216,0,-0.1177],   // kindshaltung
  "schulterzug:{\"art\":\"nacken_halten_hand_vorn_hinten\"}": [2299154361,"k",0,-5,0],   // nacken_halten_hand_vorn_hinten
  "schulterzug:{\"art\":\"nacken_halten_hand_seite\"}": [933508207,"w"],   // nacken_halten_hand_seite
  "schulterzug:{\"art\":\"kopf_heben_vierfuessler\"}": [3750492127,"k",0,-5,0],   // kopf_heben_vierfuessler
  "schulterzug:{\"art\":\"kopf_heben_rueckenlage_bank\"}": [2397400375,"f",0.2898,0,-0.2834],   // kopf_heben_rueckenlage_bank
  "schulterzug:{\"art\":\"kopf_heben_seitlage\"}": [1326669170,"k",0.02,5,-20],   // kopf_heben_seitlage
  "schulterzug:{\"art\":\"ball_wand_nacken_vorn\"}": [943648522,"k",0,-25,0],   // ball_wand_nacken_vorn
  "schulterzug:{\"art\":\"ball_wand_nacken_seite\"}": [1923907903,"w"],   // ball_wand_nacken_seite
  "schulterzug:{\"art\":\"kinn_zurueck_liegend\"}": [3455342814,"f",0.3477,0.005,-0.454],   // kinn_zurueck_liegend
  "schulterzug:{\"art\":\"nacken_halten_band_vorn_hinten\"}": [2708048524,"w"],   // nacken_halten_band_vorn_hinten
  "schulterzug:{\"art\":\"nacken_halten_band_seite\"}": [2503766734,"w"],   // nacken_halten_band_seite
  "schulterzug:{\"art\":\"kopf_heben_vierfuessler_band\"}": [2746545682,"f",-0.425,0,-1.0741],   // kopf_heben_vierfuessler_band
  "schulterzug:{\"art\":\"kopf_heben_rueckenlage_scheibe\"}": [487840462,"f",0.2898,0,-0.2834],   // kopf_heben_rueckenlage_scheibe
  "schulterzug:{\"art\":\"kopf_heben_bauchlage_scheibe\"}": [3257273985,"f",0.425,0,-0.4961],   // kopf_heben_bauchlage_scheibe
  "schulterzug:{\"art\":\"kopf_heben_seitlage_scheibe\"}": [2924655444,"f",0.1164,0.005,-0.7695],   // kopf_heben_seitlage_scheibe
  "schulterzug:{\"art\":\"nacken_halten_kabel_vorn\"}": [1284884431,"w"],   // nacken_halten_kabel_vorn
  "schulterzug:{\"art\":\"nacken_halten_kabel_seite\"}": [4208934257,"w"],   // nacken_halten_kabel_seite
  "hueftheben:{\"art\":\"bridge\",\"last\":\"langhantel\"}": [3926378656,"f",0.425,0,-0.5615],   // glute_bridge_langhantel
  "bankdruecken:{\"last\":\"kurzhanteln\",\"art\":\"boden\",\"griff\":\"neutral\"}": [1247325745,"k",0,-10,5],   // kurzhantel_bodendruecken_hammer
  "rumpfuebung:{\"art\":\"rueckenstrecker_ghd\"}": [3091969412,"w"],   // ghd_rueckenstrecker
  "kniebeuge:{\"last\":\"ssb\"}": [236292874,"k",0.02,25,0],   // ssb_kniebeuge
  "dehnung:{\"art\":\"trizeps_ueberkopf\"}": [604588983,"w"],   // trizeps_dehnung_ueberkopf
  "besondere:{\"art\":\"halo\"}": [486601276,"w"],   // kettlebell_halo
  "besondere:{\"art\":\"hindu\"}": [2866034867,"f",0.5216,0,0.4911],   // hindu_liegestuetz
  "besondere:{\"art\":\"drachenfahne\"}": [517120936,"k",0.01,25,0],   // drachenfahne
};
// --- ENDE HUT_TABELLE ---

export { THREE, V, RAD };
