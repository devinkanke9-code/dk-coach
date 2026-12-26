// DK Coach — Gesicht aus dem Foto (Devin, 2.11.: „das Gesicht … wirklich genau … 1:1, wie es auf dem Bild aussieht“).
// MediaPipe Face Landmarker findet 478 Punkte im Foto (läuft nur auf dem Gerät, das Foto bleibt dort). Aus genau diesen Punkten entsteht eine
// Maske mit dem Foto als Textur, sie sitzt fest am Kopfknochen wie der Hut. Der Kopf der Figur rückt mit (Kieferlinie, Nase, Stirn), damit nichts
// durch die Maske kommt und ihr Rand in die Haut übergeht. GESICHT_REF: dieselben Punkte am Gesicht der Figur (Ruhelage, Meter), eingemessen in gesicht-werkstatt.html
import * as THREE from 'three';
import { GESICHT_REF, GESICHT_MESS } from './gesicht-ref.js';

const u = (p) => new URL(p, document.baseURI).href;
let werkzeug = null, laden = null, DREIECKE = null, modell = null;
export const ANZAHL = 468;   // die Iris-Punkte (468–477) zählen nicht zum Netz
const grenze = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), GRAD = 180 / Math.PI;

export function ladeGesicht() {
  if (laden) return laden;
  laden = (async () => {
    const vision = await import(u('ki/vision_bundle.js'));
    if (!modell) {
      const antwort = await fetch(u('ki/gesicht.txt'));
      if (!antwort.ok) throw new Error('gesicht.txt: ' + antwort.status);
      const b64 = atob((await antwort.text()).trim()), b = new Uint8Array(b64.length);
      for (let i = 0; i < b64.length; i++) b[i] = b64.charCodeAt(i);
      modell = b;
    }
    const fileset = { wasmLoaderPath: u('ki/vision_wasm_internal.js'), wasmBinaryPath: u('ki/vision_wasm_internal.wasm') };
    // Bis zu vier Gesichter (26.12.2026): nur so fällt auf, dass noch jemand im Bild ist. Dazu der Gesichtsausdruck (Lächeln, offener Mund, Augen zu)
    werkzeug = await vision.FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetBuffer: modell, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 4, outputFaceBlendshapes: true,
      minFaceDetectionConfidence: 0.3, minFacePresenceConfidence: 0.3, minTrackingConfidence: 0.3
    });
    // Das Netz: je drei aufeinanderfolgende Verbindungen sind ein Dreieck
    const v = vision.FaceLandmarker.FACE_LANDMARKS_TESSELATION; DREIECKE = [];
    for (let i = 0; i + 2 < v.length; i += 3) DREIECKE.push([v[i].start, v[i].end, v[i + 1].end]);
    return werkzeug;
  })();
  laden.catch(() => { laden = null; });
  return laden;
}
// Spiegelpaare des Netzes (26.12.2026, am Netz nachgerechnet): Punkte auf der Mittellinie gehören zu sich selbst, die übrigen sind links und rechts gleich durchgezählt. Dazu die Iris
const MITTE = [0, 1, 2, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 94, 151, 152, 164, 168, 175, 195, 197, 199, 200];
export const PARTNER = (() => {
  const m = new Set(MITTE), p = new Int32Array(478); let k = 248;
  for (let i = 0; i < 248; i++) { if (m.has(i)) p[i] = i; else { p[i] = k; p[k] = i; k++; } }
  for (const [a, b] of [[468, 473], [469, 476], [470, 475], [471, 474], [472, 477]]) { p[a] = b; p[b] = a; }
  return p;
})();
const neigung = (p) => Math.atan2(p[263].y - p[33].y, p[263].x - p[33].x);   // wie schief der Kopf im Bild liegt: Linie durch die äußeren Augenwinkel
// Ausschnitt aus dem Foto. box: { x, y (Mitte), g (Seite) } in Foto-Pixeln, w: so weit ist er gedreht (dann steht der Kopf darin gerade), spiegel: seitenverkehrt
function schneide(quelle, box, kante, spiegel) {
  const c = document.createElement('canvas'); c.width = c.height = kante;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.fillStyle = '#808080'; x.fillRect(0, 0, kante, kante);
  x.translate(kante / 2, kante / 2); if (spiegel) x.scale(-1, 1); x.scale(kante / box.g, kante / box.g); x.rotate(-(box.w || 0)); x.translate(-box.x, -box.y);
  x.drawImage(quelle, 0, 0);
  return c;
}
// Punkt im Ausschnitt (0…1) ↔ Punkt im Foto (Pixel)
function insFoto(p, box, spiegel) {
  const a = (spiegel ? 0.5 - p.x : p.x - 0.5) * box.g, b = (p.y - 0.5) * box.g, c = Math.cos(box.w || 0), s = Math.sin(box.w || 0);
  return { x: box.x + c * a - s * b, y: box.y + s * a + c * b, z: p.z * box.g };
}
function insBild(p, box) { const a = p.x - box.x, b = p.y - box.y, c = Math.cos(box.w || 0), s = Math.sin(box.w || 0); return { x: (c * a + s * b) / box.g + 0.5, y: (c * b - s * a) / box.g + 0.5, z: p.z / box.g }; }
// Dunkle Bilder nur für die Suche aufhellen: Das Modell findet die Punkte dann genauer. Die Farben werden immer am echten Bild gemessen
function heller(c, f) {
  if (!(f > 1.15)) return c;
  const x = c.getContext('2d', { willReadFrequently: true }), b = x.getImageData(0, 0, c.width, c.height), d = b.data, t = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) t[i] = Math.round(255 * Math.min(1, Math.pow(Math.min(1, linear(i) * f), 1 / 2.2)));
  for (let i = 0; i < d.length; i += 4) { d[i] = t[d[i]]; d[i + 1] = t[d[i + 1]]; d[i + 2] = t[d[i + 2]]; }
  x.putImageData(b, 0, 0); return c;
}
async function schaue(c) {
  const fl = await ladeGesicht(), e = fl.detect(c);
  return (e.faceLandmarks || []).map((punkte, i) => { const f = {}; for (const k of (e.faceBlendshapes && e.faceBlendshapes[i] && e.faceBlendshapes[i].categories) || []) f[k.categoryName] = k.score; return { punkte, formen: f }; });
}
const spanneVon = (p, n = ANZAHL) => { let lo = 1e9, hi = -1e9, ob = 1e9, un = -1e9; for (let i = 0; i < n; i++) { const q = p[i]; lo = Math.min(lo, q.x); hi = Math.max(hi, q.x); ob = Math.min(ob, q.y); un = Math.max(un, q.y); } return { x: (lo + hi) / 2, y: (ob + un) / 2, b: hi - lo, h: un - ob }; };

// Ein Gesicht im Ausschnitt; bei mehreren das, das am nächsten an der Mitte liegt (Körperfoto: dort ist der Kopf)
export async function findeGesicht(quelle, box, kante = 768, hell = 1) {
  const c = schneide(quelle, box, kante), alle = await schaue(heller(hell > 1 ? schneide(quelle, box, kante) : c, hell));
  if (!alle.length) return null;
  const mitte = (g) => { const s = spanneVon(g.punkte); return Math.hypot(s.x - 0.5, s.y - 0.5) - 0.5 * s.b; };
  alle.sort((a, b) => mitte(a) - mitte(b));
  return { c, punkte: alle[0].punkte, formen: alle[0].formen, kante, box };
}
// Genauer (neu 26.12.2026): Der Kopf wird gerade gedreht und groß in den Ausschnitt gesetzt, dann aus mehreren leicht anderen Ausschnitten gemessen, auch seitenverkehrt. Das Mittel ist ruhiger als ein einzelner Blick,
// und Links-Rechts-Fehler des Modells heben sich auf. streu: wie weit die Blicke auseinanderliegen (Anteil der Gesichtsbreite), klein = verlässlich
export async function findeGenau(quelle, box, kante = 1024) {
  let fund = await findeGesicht(quelle, box, 640);
  if (!fund) return null;
  let hell = 1;
  for (let r = 0; r < 2; r++) {
    const s = spanneVon(fund.punkte.map((p) => insFoto(p, fund.box))), w = (fund.box.w || 0) + neigung(fund.punkte), g = Math.max(Math.hypot(s.b, s.h) * 1.35, 24);
    const b = { x: s.x, y: s.y, g, w };
    hell = aufhellung(fund);
    const f = await findeGesicht(quelle, b, 640, hell);
    if (!f) break;
    fund = f;
  }
  const b0 = fund.box, alle = [fund.punkte.map((p) => insFoto(p, b0))], formen = [fund.formen];
  for (const [fg, ox, oy, dw, spiegel] of [[1, 0, 0, 0, true], [0.88, 0, 0, 0.05, false], [1.14, 0, 0, -0.05, true], [1, 0.04, 0, -0.07, false], [1, -0.04, 0, 0.07, true], [0.94, 0, 0.04, 0, true], [1.07, 0, -0.04, 0, false]]) {
    const b = { x: b0.x + ox * b0.g, y: b0.y + oy * b0.g, g: b0.g * fg, w: b0.w + dw }, l = await schaue(heller(schneide(quelle, b, 512, spiegel), hell));
    if (!l.length) continue;
    const d = (g) => { const q = insFoto(g.punkte[1], b, spiegel), n = alle[0][1]; return Math.hypot(q.x - n.x, q.y - n.y); }; l.sort((p, q) => d(p) - d(q));
    if (d(l[0]) > b0.g * 0.12) continue;
    const roh = l[0].punkte.map((p) => insFoto(p, b, spiegel)), q = spiegel ? roh.map((_, i) => roh[PARTNER[i]]) : roh;
    alle.push(q); formen.push(spiegel ? Object.fromEntries(Object.entries(l[0].formen).map(([k, v]) => [k.endsWith('Left') ? k.slice(0, -4) + 'Right' : k.endsWith('Right') ? k.slice(0, -5) + 'Left' : k, v])) : l[0].formen);
  }
  const n = alle.length, mittel = alle[0].map((_, i) => { const s = { x: 0, y: 0, z: 0 }; for (const p of alle) { s.x += p[i].x / n; s.y += p[i].y / n; s.z += p[i].z / n; } return s; });
  let streu = 0; for (let i = 0; i < ANZAHL; i++) for (const p of alle) streu += Math.hypot(p[i].x - mittel[i].x, p[i].y - mittel[i].y) / (n * ANZAHL);
  const s = spanneVon(mittel), endBox = { x: s.x, y: s.y - s.h * 0.1, g: Math.max(s.b, s.h) * 1.9, w: b0.w };
  fund = { c: schneide(quelle, endBox, kante), kante, box: endBox, punkte: mittel.map((p) => insBild(p, endBox)), anzahl: n, streu: streu / s.b, breitePx: s.b, formen: {}, quelleB: quelle.naturalWidth || quelle.width, quelleH: quelle.naturalHeight || quelle.height, imFoto: mittel };
  for (const k in formen[0]) fund.formen[k] = formen.reduce((t, f) => t + (f[k] || 0), 0) / formen.length;
  return fund;
}
// Wie viel heller das Gesicht für die Suche werden soll (1 = passt)
function aufhellung(fund) { const h = WANGE.map((i) => fleckLin(fund, fund.punkte[i], 0.012)).filter(Boolean).map((l) => mitteVon(l, 0.4, 0.6)[3]).sort((a, b) => a - b), m = h[Math.floor(h.length / 2)] || 0.3; return grenze(0.28 / Math.max(m, 0.002), 1, 24); }

// Wo im Foto der Kopf liegt, aus den Körperpunkten (e: Erkennung auf dem verkleinerten Bild, f: Foto-Pixel je Pixel dort)
export function kopfBox(e, f) {
  const k = e.pkt, sx = (k.sl.x + k.sr.x) / 2, sy = (k.sl.y + k.sr.y) / 2, d = Math.max(Math.hypot(sx - k.nase.x, sy - k.nase.y), 0.6 * Math.abs(k.sl.x - k.sr.x), 0.04 * e.h);
  return { x: k.nase.x * f, y: (k.nase.y - 0.18 * d) * f, g: 2.3 * d * f };
}

// Gesichtsfoto (neu 26.12.2026): erst das ganze Bild, dann in Teilen (kleines Gesicht im großen Bild), dann gedreht (Foto liegt quer oder kopfüber). Danach eng und gerade ums Gesicht in voller Auflösung
export async function findeImSelfie(quelle) {
  const W = quelle.naturalWidth || quelle.width, H = quelle.naturalHeight || quelle.height, G = Math.max(W, H), K = Math.min(W, H);
  const suche = async (boxen, kante) => {
    const da = [];
    for (const b of boxen) for (const g of await schaue(schneide(quelle, b, kante))) {
      const q = g.punkte.map((p) => insFoto(p, b)), s = spanneVon(q), n = Object.assign(s, { w: (b.w || 0) + neigung(g.punkte), gr: Math.max(s.b, s.h) });
      if (s.x < 0 || s.y < 0 || s.x > W || s.y > H) continue;
      if (!da.some((o) => Math.hypot(o.x - n.x, o.y - n.y) < 0.6 * Math.max(o.gr, n.gr))) da.push(n);
    }
    return da;
  };
  const ganz = { x: W / 2, y: H / 2, g: G };
  let da = await suche([ganz], 768);
  if (!da.length) { const l = []; for (const f of [0.6, 0.38]) { const g = K * f * (G / K > 1.5 ? 1.2 : 1), nx = Math.max(1, Math.ceil((W - g) / (g * 0.6)) + 1), ny = Math.max(1, Math.ceil((H - g) / (g * 0.6)) + 1); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) l.push({ x: nx > 1 ? g / 2 + (W - g) * i / (nx - 1) : W / 2, y: ny > 1 ? g / 2 + (H - g) * j / (ny - 1) : H / 2, g }); da = await suche(l.splice(0), 512); if (da.length) break; } }
  if (!da.length) for (const w of [90, -90, 180]) { da = await suche([Object.assign({ w: w / GRAD }, ganz)], 640); if (da.length) break; }
  if (!da.length) return null;
  da.sort((a, b) => b.gr - a.gr);
  const f = await findeGenau(quelle, { x: da[0].x, y: da[0].y, g: da[0].gr * 1.9, w: da[0].w });
  if (f) f.andere = da.slice(1).map((d) => d.gr / da[0].gr);   // weitere Gesichter, Größe im Verhältnis zum größten
  return f;
}
export function schliesseGesicht() { if (werkzeug) { try { werkzeug.close(); } catch (err) { /* schon zu */ } } werkzeug = null; laden = null; }

/* ---------- Foto prüfen (26.12.2026) ---------- */
// Wie gut ist das Foto? { ok, grund (Satz, wenn es nicht geht), note 0–100, stufe, hinweise (kurze Sätze), sonnenbrille, stirnZu, breitePx }. Lieber freundlich ablehnen als ein hässliches Gesicht bauen
export function taugt(fund, passung) {
  const gier = passung.gier * GRAD, nick = passung.nick * GRAD, breitePx = fund.breitePx || spanneVon(fund.punkte).b * fund.box.g, f = fund.formen || {}, h = [], nein = (grund) => ({ ok: false, grund, note: 0, stufe: 'nicht brauchbar', hinweise: [], breitePx, gier, nick });
  const li = lichtAm(fund), an = (fund.andere || []).filter((g) => g > 0.55).length;
  let raus = 0; if (fund.imFoto && fund.quelleB) { const r = -0.01 * fund.breitePx; for (let i = 0; i < ANZAHL; i++) { const p = fund.imFoto[i]; if (p.x < r || p.y < r || p.x > fund.quelleB - r || p.y > fund.quelleH - r) raus++; } }
  if (an) return nein('Auf dem Foto sind mehrere Gesichter. Bitte ein Foto nehmen, auf dem nur eine Person zu sehen ist.');
  if (raus > 8) return nein('Das Gesicht ist am Rand abgeschnitten. Bitte ein Foto nehmen, auf dem der ganze Kopf zu sehen ist.');
  if (Math.abs(gier) > 27) return nein('Der Kopf ist zu weit zur Seite gedreht. Bitte gerade in die Kamera schauen.');
  if (Math.abs(nick) > 24) return nein(nick > 0 ? 'Der Kopf ist zu weit nach unten geneigt oder von oben fotografiert. Bitte die Kamera auf Augenhöhe halten.' : 'Der Kopf ist zu weit nach oben geneigt oder von unten fotografiert. Bitte die Kamera auf Augenhöhe halten.');
  if (breitePx < 64) return nein('Das Gesicht ist auf dem Foto zu klein. Bitte näher rangehen oder ein Foto nur vom Gesicht nehmen.');
  if (li.mitte < 0.012) return nein('Das Foto ist zu dunkel, das Gesicht ist kaum zu erkennen. Bitte ein Foto bei Tageslicht oder hellem Licht von vorn nehmen.');
  if (li.ueber > 0.45) return nein('Das Gesicht ist überbelichtet, fast nur Weiß. Bitte ein Foto ohne Blitz und ohne direkte Sonne nehmen.');
  const kante = schaerfe(fund);
  if (kante > 0.032) return nein('Das Foto ist zu unscharf. Bitte ruhig halten, kurz auf das Gesicht tippen und noch einmal fotografieren.');
  let note = 100; const minus = (n, satz) => { note -= n; if (satz) h.push([n, satz]); };
  if (Math.abs(gier) > 8) minus((Math.abs(gier) - 8) * 2 + 4, 'Der Kopf ist etwas zur Seite gedreht.');
  if (Math.abs(nick) > 10) minus((Math.abs(nick) - 10) * 1.6 + 4, nick > 0 ? 'Der Kopf ist etwas nach unten geneigt.' : 'Der Kopf ist etwas nach oben geneigt.');
  if (breitePx < 170) minus(6 + (170 - breitePx) * 0.25, 'Das Gesicht ist recht klein, näher ran wird genauer.');
  if (kante > 0.0155) minus(12 + (kante - 0.0155) * 1600, 'Das Foto ist etwas unscharf.');
  if (li.mitte < 0.06) minus(8 + (0.06 - li.mitte) * 400, 'Es ist recht dunkel, die Hautfarbe ist geschätzt.');
  if (li.ueber > 0.12) minus(6 + li.ueber * 40, 'Teile des Gesichts sind überbelichtet.');
  if (li.schief > 1.9) minus(5 + grenze((li.schief - 1.9) * 6, 0, 18), 'Das Licht kommt stark von einer Seite.');
  const br = augenVerdeckt(fund, li.haut), stirnZu = stirnVerdeckt(fund);
  if (br) minus(22, 'Sonnenbrille: Augenform und Augenfarbe sind geschätzt. Besser ohne Brille.');
  else if (Math.min(f.eyeBlinkLeft || 0, f.eyeBlinkRight || 0) > 0.55) minus(10, 'Die Augen sind zu, die Augenfarbe bleibt wie eingestellt.');
  const zu = verdeckt(fund);
  if (zu.mund) minus(42, 'Mund und Kinn sind verdeckt (Handy, Hand oder Maske). Dieser Teil bleibt wie an der Startfigur. Besser ein Foto, auf dem das ganze Gesicht frei ist.');
  else if (zu.kinn) minus(20, 'Das Kinn ist verdeckt, die Kinnform ist geschätzt.');
  if (stirnZu) minus(5, 'Haare oder Mütze verdecken die Stirn, die Stirnhöhe ist geschätzt.');
  const la = ((f.mouthSmileLeft || 0) + (f.mouthSmileRight || 0)) / 2;
  if ((f.jawOpen || 0) > 0.25) minus(9, 'Der Mund ist offen, das wird herausgerechnet.'); else if (la > 0.45) minus(5, 'Es wird gelächelt, das wird herausgerechnet.');
  if ((fund.streu || 0) > 0.012) minus((fund.streu - 0.012) * 1500, null);
  note = Math.round(grenze(note, 5, 100)); h.sort((a, b) => b[0] - a[0]);
  return { ok: true, note, stufe: note >= 82 ? 'sehr gut' : note >= 62 ? 'gut' : 'geht so', hinweise: h.map((x) => x[1]), sonnenbrille: br, verdeckt: zu, augenZu: Math.min(f.eyeBlinkLeft || 0, f.eyeBlinkRight || 0) > 0.55, stirnZu, leicht: Math.abs(gier) > 18, breitePx, gier, nick, kante, licht: li };
}

/* ---------- Einpassen auf den Kopf ---------- */
// Größe, Drehung und Lage (Horn): A → B, beides n×3; g: Gewicht je Punkt (26.12.2026), sonst zählen alle gleich
function einpassung(A, B, n, g) {
  const ma = [0, 0, 0], mb = [0, 0, 0]; let sg = 0; for (let i = 0; i < n; i++) sg += g ? g[i] : 1;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) { const w = (g ? g[i] : 1) / sg; ma[c] += A[i * 3 + c] * w; mb[c] += B[i * 3 + c] * w; }
  const S = [0, 0, 0, 0, 0, 0, 0, 0, 0]; let sa = 0;
  for (let i = 0; i < n; i++) {
    const w = g ? g[i] : 1, a = [A[i * 3] - ma[0], A[i * 3 + 1] - ma[1], A[i * 3 + 2] - ma[2]], b = [B[i * 3] - mb[0], B[i * 3 + 1] - mb[1], B[i * 3 + 2] - mb[2]];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) S[r * 3 + c] += w * a[r] * b[c];
    sa += w * (a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
  }
  const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = S;
  const N = [[xx + yy + zz, yz - zy, zx - xz, xy - yx], [yz - zy, xx - yy - zz, xy + yx, zx + xz], [zx - xz, xy + yx, -xx + yy - zz, yz + zy], [xy - yx, zx + xz, yz + zy, -xx - yy + zz]];
  const spur = Math.abs(xx) + Math.abs(xy) + Math.abs(xz) + Math.abs(yx) + Math.abs(yy) + Math.abs(yz) + Math.abs(zx) + Math.abs(zy) + Math.abs(zz) + 1e-9;
  let q = [1, 0, 0, 0];
  for (let it = 0; it < 120; it++) {
    const w = [0, 1, 2, 3].map((r) => N[r][0] * q[0] + N[r][1] * q[1] + N[r][2] * q[2] + N[r][3] * q[3] + 1.5 * spur * q[r]), l = Math.hypot(...w);
    q = w.map((v) => v / l);
  }
  const R = new THREE.Quaternion(q[1], q[2], q[3], q[0]);
  const v = new THREE.Vector3(); let oben = 0;
  for (let i = 0; i < n; i++) { v.set(A[i * 3] - ma[0], A[i * 3 + 1] - ma[1], A[i * 3 + 2] - ma[2]).applyQuaternion(R); oben += (g ? g[i] : 1) * (v.x * (B[i * 3] - mb[0]) + v.y * (B[i * 3 + 1] - mb[1]) + v.z * (B[i * 3 + 2] - mb[2])); }
  return { R, s: oben / sa, ma, mb };
}
const glocke = (v, m, s) => Math.exp(-(((v - m) / s) ** 2)), glatt = (v) => { v = grenze(v, 0, 1); return v * v * (3 - 2 * v); };
// Nachbarn im Netz (einmal), zum Glätten
let _nachbarn = null;
function nachbarn() {
  if (_nachbarn) return _nachbarn;
  const l = Array.from({ length: ANZAHL }, () => new Set()); for (const [a, b, c] of DREIECKE) { l[a].add(b).add(c); l[b].add(a).add(c); l[c].add(a).add(b); }
  return (_nachbarn = l.map((s) => [...s]));
}
export function glaette(F, k, runden, anteil, nur) {
  const nb = nachbarn();
  for (let r = 0; r < runden; r++) { const Q = F.slice(); for (let i = 0; i < ANZAHL; i++) { if (nur && !nur(i)) continue; for (let c = 0; c < k; c++) { let s = 0; for (const j of nb[i]) s += Q[j * k + c]; F[i * k + c] = Q[i * k + c] * (1 - anteil) + anteil * s / nb[i].length; } } }
}
// Wie stark ein Punkt beim Ausrichten zählt: Augen, Nasenrücken, Stirn und Wangenknochen sind fest, Mund und Kiefer bewegen sich (Lachen, offener Mund)
let _fest = null;
function festGewicht() {
  if (_fest) return _fest;
  _fest = new Float64Array(ANZAHL);
  for (let i = 0; i < ANZAHL; i++) { const x = Math.abs(GESICHT_REF[i * 3]), y = GESICHT_REF[i * 3 + 1]; _fest[i] = (0.12 + 0.88 * glatt((y - 1.635) / 0.02)) * (1 - 0.6 * glatt((y - 1.73) / 0.02)) * (1 - 0.6 * glocke(y, 1.722, 0.008) * (x < 0.065 ? 1 : 0)); }
  return _fest;
}
// Gesichtsausdruck herausrechnen (26.12.2026): D = Abstand jedes Punkts zur Grundfigur (Meter). Offener Mund: Unterlippe, Kinn und Kiefer wandern zurück nach oben. Lächeln: Mundwinkel nach innen und unten, Wangen flacher. Brauen hoch oder zusammengezogen: zurück in Ruhe
function neutral(D, fund) {
  const f = fund.formen || {}, R = GESICHT_REF, w2 = (a, b) => ((f[a] || 0) + (f[b] || 0)) / 2, spalt = (D[13 * 3 + 1] + GESICHT_MESS[13 * 3 + 1]) - (D[14 * 3 + 1] + GESICHT_MESS[14 * 3 + 1]) - (GESICHT_MESS[13 * 3 + 1] - GESICHT_MESS[14 * 3 + 1]);
  const auf = Math.max(0, spalt - 0.001), lach = grenze((w2('mouthSmileLeft', 'mouthSmileRight') - 0.12) / 0.75, 0, 1), hoch = grenze(0.6 * (f.browInnerUp || 0) + 0.4 * w2('browOuterUpLeft', 'browOuterUpRight') - 0.15, 0, 1), runter = grenze(w2('browDownLeft', 'browDownRight') - 0.2, 0, 1);
  const kurve = lach > 0.05 ? grenze((D[61 * 3 + 1] + D[291 * 3 + 1]) / 2 - (D[13 * 3 + 1] + D[0 * 3 + 1]) / 2, 0, 0.012) : 0;
  for (let i = 0; i < ANZAHL; i++) {
    const x = R[i * 3], ax = Math.abs(x), sg = x < 0 ? -1 : 1, y = R[i * 3 + 1], z = R[i * 3 + 2];
    if (auf > 0) D[i * 3 + 1] += auf * glatt((1.6255 - y) / 0.004) * glatt((z + 0.005) / 0.06);
    if (lach > 0) {
      const m = glocke(ax, 0.029, 0.015) * glocke(y, 1.6235, 0.013), wa = glocke(ax, 0.045, 0.018) * glocke(y, 1.658, 0.017), li = glocke(ax, 0, 0.022) * glocke(y, 1.629, 0.009);
      D[i * 3] -= sg * lach * 0.0055 * m; D[i * 3 + 1] -= kurve * m; D[i * 3 + 2] += lach * 0.003 * m;
      D[i * 3 + 1] -= lach * 0.003 * wa; D[i * 3 + 2] -= lach * 0.0022 * wa; D[i * 3 + 1] -= lach * 0.0012 * li;
    }
    if (hoch > 0 || runter > 0) D[i * 3 + 1] += (runter * 0.0035 - hoch * 0.006) * glocke(ax, 0.036, 0.034) * glocke(y, 1.72, 0.014);
  }
  return { auf, lach, hoch, runter };
}
// Punkte im Foto → Punkte am Kopf der Figur (Ruhelage). gier/nick/roll: so ist der Kopf im Foto gedreht (Bogenmaß).
// Neu 26.12.2026: Verglichen wird mit GESICHT_MESS, das ist die Grundfigur, durch dasselbe Modell gesehen. Vorher zählte jeder Fehler des Modells als Form: Selbst ein Foto der Grundfigur bekam aufgerissene Augen und spitze Ohren.
// Übertragen wird nur der Unterschied zur Grundfigur, beide Seiten gemittelt, geglättet und nach oben begrenzt (keine Karikatur)
export function einpassen(fund, o = {}) {
  const n = ANZAHL, A = new Float64Array(n * 3), B = GESICHT_MESS, fest = festGewicht(), g = Float64Array.from(fest);
  for (let i = 0; i < n; i++) { const p = fund.punkte[i]; A[i * 3] = p.x; A[i * 3 + 1] = -p.y; A[i * 3 + 2] = -p.z; }
  let e = null; const D = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let r = 0; r < 4; r++) {
    e = einpassung(A, B, n, g);
    for (let i = 0; i < n; i++) { v.set(A[i * 3] - e.ma[0], A[i * 3 + 1] - e.ma[1], A[i * 3 + 2] - e.ma[2]).applyQuaternion(e.R).multiplyScalar(e.s); D[i * 3] = v.x + e.mb[0] - B[i * 3]; D[i * 3 + 1] = v.y + e.mb[1] - B[i * 3 + 1]; D[i * 3 + 2] = v.z + e.mb[2] - B[i * 3 + 2]; }
    for (let i = 0; i < n; i++) g[i] = fest[i] / (1 + (Math.hypot(D[i * 3], D[i * 3 + 1], D[i * 3 + 2]) / 0.006) ** 2);   // was stark abweicht, soll nicht den ganzen Kopf verdrehen
  }
  fund.dreh = e.R.clone();
  const eu = new THREE.Euler().setFromQuaternion(e.R.clone().invert(), 'YXZ'), roh = D.slice(), ausdruck = o.roh ? null : neutral(D, fund);
  if (!o.roh) {
    // Beide Hälften mitteln; ist der Kopf gedreht, zählt die Seite mehr, die zur Kamera zeigt
    const zu = grenze(eu.y / 0.45, -1, 1) * 0.42, S = D.slice();
    for (let i = 0; i < n; i++) { const j = PARTNER[i], a = i === j ? 0.5 : grenze(0.5 + zu * Math.sign(GESICHT_REF[i * 3] || 1), 0, 1), b = 1 - a; D[i * 3] = S[i * 3] * a - S[j * 3] * b; D[i * 3 + 1] = S[i * 3 + 1] * a + S[j * 3 + 1] * b; D[i * 3 + 2] = S[i * 3 + 2] * a + S[j * 3 + 2] * b; }
    glaette(D, 3, 2, 0.5);
    for (let i = 0; i < n; i++) { const R = GESICHT_REF; D[i * 3] *= VERSTAERKT.x + VERSTAERKT.rand * glatt((Math.abs(R[i * 3]) - 0.05) / 0.018) + VERSTAERKT.nase * glocke(R[i * 3], 0, 0.02) * glocke(R[i * 3 + 1], 1.648, 0.014); D[i * 3 + 1] *= VERSTAERKT.y; D[i * 3 + 2] *= VERSTAERKT.z; }
    formGrenzen(D);
    const weg = verdeckt(fund);
    if (weg.mund || weg.kinn) for (let i = 0; i < n; i++) { const y = GESICHT_REF[i * 3 + 1], w = weg.mund ? glatt((y - 1.625) / 0.03) : glatt((y - 1.59) / 0.025); for (let c = 0; c < 3; c++) D[i * 3 + c] *= w; }
  }
  const M = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) M[i] = GESICHT_REF[i] + D[i];
  return { M, s: e.s, R: e.R, ma: e.ma, mb: e.mb, gier: eu.y, nick: eu.x, roll: eu.z, roh, ausdruck };
}
const weich = (v, g) => g * Math.tanh(v / g);
// Das Modell zieht jedes Gesicht Richtung Durchschnitt: An 16 Testköpfen mit bekannter Form kamen Breiten nur zu gut zwei Dritteln an, Nasenflügel noch weniger, Höhen etwa ganz. In die Tiefe sieht ein Foto von vorn fast nichts, darum zählt sie weniger
const VERSTAERKT = { x: 1.35, nase: 0.55, rand: 0.2, y: 1, z: 0.6 };
function formGrenzen(D) {
  const R = GESICHT_REF;
  // Augen als Ganzes: Lage und Größe aus dem Foto, die Lidform bleibt die der Figur. Ob jemand die Augen aufreißt oder kneift, ist keine Kopfform
  for (const sg of [-1, 1]) {
    const [a, b] = sg < 0 ? [33, 133] : [263, 362], cx = sg * 0.034, cy = 1.698, cz = 0.074, t = [0, 1, 2].map((c) => (D[a * 3 + c] + D[b * 3 + c]) / 2), s = grenze(1 + (D[a * 3] - D[b * 3]) * sg / (Math.abs(R[a * 3] - R[b * 3])), 0.9, 1.12);
    t[1] = weich(t[1], 0.007); t[2] = weich(t[2], 0.006);
    for (let i = 0; i < ANZAHL; i++) {
      const dx = R[i * 3] - cx, dy = R[i * 3 + 1] - cy; if (Math.sign(R[i * 3]) !== sg) continue;
      const w = 1 - glatt((Math.hypot(dx / 0.021, dy / 0.0125) - 0.75) / 0.6); if (w <= 0) continue;
      const q = [t[0] + dx * (s - 1), t[1] + dy * (s - 1), t[2] + (R[i * 3 + 2] - cz) * (s - 1)];
      for (let c = 0; c < 3; c++) D[i * 3 + c] += (q[c] - D[i * 3 + c]) * w;
    }
  }
  for (let i = 0; i < ANZAHL; i++) {
    const x = Math.abs(R[i * 3]), y = R[i * 3 + 1], oben = glatt((y - 1.735) / 0.02), rand = glatt((x - 0.062) / 0.012);
    D[i * 3] = weich(D[i * 3], 0.013); D[i * 3 + 1] = weich(D[i * 3 + 1], 0.013) * (1 - 0.55 * oben); D[i * 3 + 2] = weich(D[i * 3 + 2], 0.011) * (1 - 0.45 * oben) * (1 - 0.6 * rand);
  }
}

/* ---------- Netz ---------- */
// Randschleifen des Netzes: die längste ist der Gesichtsumriss, die anderen sind Augen und Mund (dort hat das Netz Löcher)
function randSchleifen(tri) {
  const kanten = new Map();
  for (const [a, b, c] of tri) for (const [p, q] of [[a, b], [b, c], [c, a]]) { const s = Math.min(p, q) * 1000 + Math.max(p, q); kanten.set(s, (kanten.get(s) || 0) + 1); }
  const nb = new Map(), add = (p, q) => { if (!nb.has(p)) nb.set(p, []); nb.get(p).push(q); };
  for (const [s, z] of kanten) if (z === 1) { const p = Math.floor(s / 1000), q = s % 1000; add(p, q); add(q, p); }
  const frei = new Set(nb.keys()), schleifen = [];
  while (frei.size) {
    const start = frei.values().next().value, l = [start]; frei.delete(start);
    let hier = start;
    for (;;) { const w = nb.get(hier).find((x) => frei.has(x)); if (w === undefined) break; l.push(w); frei.delete(w); hier = w; }
    schleifen.push(l);
  }
  return schleifen.sort((a, b) => b.length - a.length);
}
export function netz() {
  const tri = DREIECKE.map((d) => d.slice()), s = randSchleifen(tri), loecher = [];
  for (const l of s.slice(1)) for (let i = 1; i + 1 < l.length; i++) loecher.push([l[0], l[i], l[i + 1]]);   // Augen und Mund schließen: das Foto zeigt sie ja
  return { tri, loecher, umriss: s[0], schleifen: s };
}
// Dreiecke zeigen nach außen (vom Kopf weg)
function ausrichten(tri, M) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), m = new THREE.Vector3(0, 1.66, -0.02), q = new THREE.Vector3();
  for (const t of tri) {
    a.fromArray(M, t[0] * 3); b.fromArray(M, t[1] * 3); c.fromArray(M, t[2] * 3);
    n.copy(b).sub(a).cross(q.copy(c).sub(a));
    if (n.dot(q.copy(a).add(b).add(c).multiplyScalar(1 / 3).sub(m)) < 0) { const h = t[1]; t[1] = t[2]; t[2] = h; }
  }
  return tri;
}
function normalen(tri, M, n) {
  const N = new Float32Array(n * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), f = new THREE.Vector3(), q = new THREE.Vector3();
  for (const t of tri) {
    a.fromArray(M, t[0] * 3); b.fromArray(M, t[1] * 3); c.fromArray(M, t[2] * 3);
    f.copy(b).sub(a).cross(q.copy(c).sub(a));
    for (const i of t) { N[i * 3] += f.x; N[i * 3 + 1] += f.y; N[i * 3 + 2] += f.z; }
  }
  for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; }
  return N;
}

/* ---------- Durchsichtiger Rand ---------- */
export function randMaske(fund, umriss, muetze, seite = 256) {
  const c = document.createElement('canvas'); c.width = c.height = seite;
  const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, seite, seite); x.fillStyle = '#fff'; x.beginPath();
  umriss.forEach((i, k) => { const p = fund.punkte[i]; if (k) x.lineTo(p.x * seite, p.y * seite); else x.moveTo(p.x * seite, p.y * seite); });
  x.closePath(); x.fill();
  // Breite des Übergangs: ein Zehntel der Gesichtsbreite. Am Umriss selbst ist die Maske schon ganz durchsichtig
  let lo = 1, hi = 0; for (const i of umriss) { lo = Math.min(lo, fund.punkte[i].x); hi = Math.max(hi, fund.punkte[i].x); }
  const R = Math.max(2, Math.round((hi - lo) * seite * 0.1)), bild = x.getImageData(0, 0, seite, seite), d = bild.data, a = new Float32Array(seite * seite), b = new Float32Array(seite * seite);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255;
  // Mütze im Foto: alles, was oberhalb der Brauen nach Mütze aussieht, fällt weg (die 3D-Mütze liegt dort)
  if (muetze) {
    const z = document.createElement('canvas'); z.width = z.height = seite; const zx = z.getContext('2d', { willReadFrequently: true }); zx.drawImage(fund.c, 0, 0, seite, seite);
    const f = zx.getImageData(0, 0, seite, seite).data, p9 = fund.punkte[9], rx = muetze.richt.x, ry = muetze.richt.y;
    for (let y = 0; y < seite; y++) for (let x = 0; x < seite; x++) {
      const i = y * seite + x; if (!a[i]) continue;
      if ((x / seite - p9.x) * rx + (y / seite - p9.y) * ry <= 0) continue;
      const c = [f[i * 4], f[i * 4 + 1], f[i * 4 + 2]];
      if (farbAbstand(c, muetze.farbe) < farbAbstand(c, muetze.stirn)) a[i] = 0;
    }
  }
  const verwische = (von, nach, dx, dy) => {
    for (let z = 0; z < seite; z++) {
      let sum = 0;
      for (let k = -R; k <= R; k++) { const q = Math.max(0, Math.min(seite - 1, k)); sum += dx ? von[z * seite + q] : von[q * seite + z]; }
      for (let k = 0; k < seite; k++) {
        const i = dx ? z * seite + k : k * seite + z; nach[i] = sum / (2 * R + 1);
        const rein = Math.min(seite - 1, k + R + 1), raus = Math.max(0, k - R);
        sum += (dx ? von[z * seite + rein] : von[rein * seite + z]) - (dx ? von[z * seite + raus] : von[raus * seite + z]);
      }
    }
  };
  verwische(a, b, 1, 0); verwische(b, a, 0, 1); verwische(a, b, 1, 0); verwische(b, a, 0, 1);
  for (let i = 0; i < a.length; i++) { const v = Math.max(0, Math.min(1, (a[i] - 0.5) * 2)), w = Math.round(255 * v * v * (3 - 2 * v)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = w; d[i * 4 + 3] = 255; }
  x.putImageData(bild, 0, 0);
  return c;
}

/* ---------- Farbe ---------- */
const linear = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
// Mittlere Hautfarbe (linear) am Rand der Maske und auf den Wangen; Augen, Brauen und Mund liegen weiter innen
const WANGE = [50, 280, 205, 425, 187, 411, 123, 352, 116, 345, 117, 346, 118, 347, 101, 330, 36, 266];
export function hautFarbe(fund) {
  const x = fund.c.getContext('2d', { willReadFrequently: true }), r = Math.max(2, Math.round(fund.kante * 0.006)), werte = [[], [], []];
  for (const i of WANGE) {
    const p = fund.punkte[i], px = Math.round(p.x * fund.kante), py = Math.round(p.y * fund.kante);
    if (px < r || py < r || px >= fund.kante - r || py >= fund.kante - r) continue;
    const d = x.getImageData(px - r, py - r, 2 * r, 2 * r).data;
    for (let k = 0; k < d.length; k += 4) for (let c = 0; c < 3; c++) werte[c].push(linear(d[k + c]));
  }
  if (!werte[0].length) return null;
  return werte.map((w) => { w.sort((a, b) => a - b); return w[Math.floor(w.length / 2)]; });
}

// Farbton im Foto: Studiolicht färbt die Haut (bis tief ins Rot). Das Verhältnis der Kanäle bleibt in dem, was Haut hergibt, die Helligkeit bleibt. Daraus: C für die Maske, T für die ganze Haut
export const HAUT_BASIS = [0.6724, 0.305 * 0.89, 0.15 * 0.82];   // Wange der Figur (Textur mal Materialfarbe), linear
// Unterarm im Foto (frei und hautfarben): Unter der Mütze liegt das Gesicht oft im Schatten, der Arm zeigt den echten Hautton
export function armFarbe(bild, e) {
  const x = bild.getContext('2d', { willReadFrequently: true }), k = bild.width / e.w, r = Math.max(2, Math.round(0.006 * bild.height)), werte = [];
  for (const [a, b] of [[e.pkt.el, e.pkt.hl], [e.pkt.er, e.pkt.hr]]) {
    if (a.sichtbar < 0.5 || b.sichtbar < 0.5) continue;
    const px = (a.x + b.x) / 2, py = (a.y + b.y) / 2;
    if (e.d[Math.round(py) * e.w + Math.round(px)] !== 1) continue;
    const w = fleck(x, 1, px * k, py * k, r, true);
    if (w) { const l = w.map(linear); if (l[0] > l[1] * 1.1 && l[2] < l[1] * 0.95) werte.push(l); }
  }
  if (!werte.length) return null;
  return werte.sort((p, q) => q[1] - p[1])[0];
}
// Materialfarbe der Haut für einen Wunschton (linear)
export const hautAusZiel = (z) => z.map((v, i) => v / HAUT_BASIS[i] * [1, 0.89, 0.82][i]);
export function farbAbgleich(fund, arm) {
  const F = hautFarbe(fund);
  if (!F) return null;
  const hell = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  const Q = arm ? [0, 1, 2].map((i) => (F[i] + arm[i]) / 2) : F, LF = hell(F);
  // Dunkle Bilder sagen wenig über die Haut (Licht im Studio, Schatten der Mütze): unter 0,2 wird der Abstand kleiner gerechnet. Im Editor lässt sich der Ton jederzeit stellen
  const lRoh = arm ? 0.3 * LF + 0.7 * Math.max(LF, hell(arm)) : LF, rg = grenze(Q[0] / Q[1], 1.35, 2.2), bg = grenze(Q[2] / Q[1], 0.35, 0.8), L = lRoh < 0.2 ? 0.2 - (0.2 - lRoh) * 0.6 : lRoh;
  const g = L / (0.2126 * rg + 0.7152 + 0.0722 * bg), ziel = [rg * g, g, bg * g];
  // Die Maske darf ihr Bild nur sanft umfärben, sonst werden die Augen grün: je Kanal höchstens ein gutes Drittel gegen die Helligkeit
  const roh = ziel.map((v, i) => v / F[i]), mittel = hell(ziel) / hell(F), C = roh.map((v) => mittel * grenze(v / mittel, 0.72, 1.38));
  return { F, ziel, C, T: ziel.map((v, i) => v / HAUT_BASIS[i] * [1, 0.89, 0.82][i]) };
}

/* ---------- Farben messen (neu 26.12.2026) ---------- */
// Alles am echten Bild, linear. Ein Fleck ist nie ein einzelner Bildpunkt: sortiert nach Helligkeit, Glanz und Schatten fallen weg
const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) LIN[i] = linear(i);
const leucht = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
function pixel(fund) { if (!fund.px || fund.px.c !== fund.c) { const k = fund.c.width; fund.px = { c: fund.c, k, d: fund.c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, k, k).data, b: spanneVon(fund.punkte).b * k }; } return fund.px; }
// Bildpunkte rund um p (r: Anteil der Gesichtsbreite), nach Helligkeit sortiert
function fleckLin(fund, p, r) {
  const { k, d, b } = pixel(fund), R = Math.max(1, Math.round(r * b)), cx = Math.round(p.x * k), cy = Math.round(p.y * k), s = Math.max(1, Math.floor(R / 7)), l = [];
  for (let y = cy - R; y <= cy + R; y += s) for (let x = cx - R; x <= cx + R; x += s) { if (x < 0 || y < 0 || x >= k || y >= k || (x - cx) ** 2 + (y - cy) ** 2 > R * R) continue; const o = (y * k + x) * 4, c = [LIN[d[o]], LIN[d[o + 1]], LIN[d[o + 2]]]; c.push(leucht(c)); l.push(c); }
  if (l.length < 4) return null;
  return l.sort((p, q) => p[3] - q[3]);
}
// Mittel der Werte zwischen zwei Rängen (0…1)
function mitteVon(l, von, bis) { const a = Math.floor(l.length * von), b = Math.max(a + 1, Math.ceil(l.length * bis)), s = [0, 0, 0, 0]; let n = 0; for (let i = a; i < b && i < l.length; i++) { for (let c = 0; c < 4; c++) s[c] += l[i][c]; n++; } return s.map((v) => v / Math.max(1, n)); }
const HAUT_P = [50, 280, 101, 330, 36, 266, 205, 425, 118, 347, 117, 346, 123, 352, 100, 329, 142, 371, 151, 108, 337, 69, 299, 109, 338, 9, 6, 197, 195];
// Handy, Maske oder Schild vor Mund und Kinn (26.12.2026): Lippen sind immer röter als die Haut daneben (an allen Testfotos um 0,34 und mehr). Sind sie es nicht und ist dort auch sonst keine Hautfarbe, steht etwas davor.
// Vorher wurde aus einem schwarzen Handy ein schwarzer Vollbart. mund: Mund und Kinn verdeckt, kinn: nur das Kinn
const ZU = { haut: [9, 8, 168, 6, 151, 108, 337, 118, 347], lippen: [0, 17, 37, 267, 84, 314, 82, 312, 87, 317], ober: [164, 167, 393, 165, 391], kinn: [199, 200, 175, 171, 396, 208, 428, 152, 148, 377] };
const rotTeil = (c) => Math.log((c[0] + 0.003) / (c[1] + 0.003));
export function verdeckt(fund) {
  if (fund.zu) return fund.zu;
  const med = (I) => { const l = I.map((i) => fleckLin(fund, fund.punkte[i], 0.012)).filter(Boolean).map((l) => rotTeil(mitteVon(l, 0.35, 0.65))).sort((a, b) => a - b); return l.length > 2 ? l[Math.floor(l.length / 2)] : null; };
  const h = med(ZU.haut), l = med(ZU.lippen), o = med(ZU.ober), k = med(ZU.kinn), fremd = (v) => v != null && h != null && v < 0.22 && (v - h < -0.12 || h < 0.3 && v < 0.06);   // zweiter Teil: sehr helle Haut hat selbst kaum Rot
  const mund = fremd(l) && (fremd(k) || fremd(o)), kinn = !mund && k != null && h != null && k - h < -0.5 && k < 0.1 && !fremd(o);
  return (fund.zu = { mund, kinn, grenze: mund ? (h + Math.max(...[l, k, o].filter(fremd))) / 2 : -9 });   // grenze: weniger rot als das ist keine Haut, sondern das, was davor steht
}
const aufHaut = (fund, c) => { const z = verdeckt(fund); return !z.mund || rotTeil(c) > z.grenze; };
function lichtAm(fund) {
  const f = HAUT_P.map((i) => ({ i, x: GESICHT_REF[i * 3], l: fleckLin(fund, fund.punkte[i], 0.018) })).filter((q) => q.l).map((q) => ({ i: q.i, x: q.x, c: mitteVon(q.l, 0.4, 0.6) })).filter((q) => aufHaut(fund, q.c)), Y = f.map((q) => q.c[3]).sort((a, b) => a - b), med = (l) => { l = l.map((q) => q.c[3]).sort((a, b) => a - b); return l[Math.floor(l.length / 2)] || 0; };
  const wa = f.filter((q) => q.i !== 9 && !STIRN.includes(q.i)), li = med(wa.filter((q) => q.x < -0.01)), re = med(wa.filter((q) => q.x > 0.01));
  return { mitte: med(wa), schief: Math.max(li, re) / Math.max(1e-4, Math.min(li, re)), hellSeite: li > re ? -1 : 1, ueber: f.filter((q) => Math.max(q.c[0], q.c[1], q.c[2]) > 0.96 && q.c[2] > 0.8).length / f.length, haut: Y[Math.floor(Y.length * 0.6)] || 0, flecken: f };
}
const STIRN = [151, 108, 337, 69, 299, 109, 338];
function stirnVerdeckt(fund) {   // jede Hälfte mit ihrer eigenen Wange verglichen, sonst gilt ein Schatten als Haar
  const hell = (i) => { const l = fleckLin(fund, fund.punkte[i], 0.018); return l ? mitteVon(l, 0.4, 0.6)[3] : 0; }, med = (l) => l.map(hell).sort((a, b) => a - b)[1], li = med([50, 101, 118]), re = med([280, 330, 347]);
  return STIRN.filter((i) => { const x = GESICHT_REF[i * 3]; return hell(i) < 0.42 * (x < -0.006 ? li : x > 0.006 ? re : Math.min(li, re)); }).length >= 3;
}
const AUGE = [[33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246], [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]];
const imVieleck = (V, x, y) => { let d = false; for (let i = 0, j = V.length - 1; i < V.length; j = i++) if ((V[i].y > y) !== (V[j].y > y) && x < (V[j].x - V[i].x) * (y - V[i].y) / (V[j].y - V[i].y) + V[i].x) d = !d; return d; };
// Bildpunkte im offenen Auge: art(r, w) entscheidet nach Abstand zur Irismitte (in Irisradien) und Winkel zur Waagerechten
function imAuge(fund, art) {
  const { k, d } = pixel(fund), p = fund.punkte, l = []; if (p.length < 478) return l;
  AUGE.forEach((V, s) => {
    const m = p[s ? 473 : 468], ring = (s ? [474, 475, 476, 477] : [469, 470, 471, 472]).map((i) => p[i]), rad = ring.reduce((t, q) => t + Math.hypot(q.x - m.x, q.y - m.y), 0) / 4, v = V.map((i) => p[i]), t = spanneVon(v, v.length);
    for (let y = Math.floor((t.y - t.h / 2) * k); y <= (t.y + t.h / 2) * k; y++) for (let x = Math.floor((t.x - t.b / 2) * k); x <= (t.x + t.b / 2) * k; x++) {
      if (x < 0 || y < 0 || x >= k || y >= k || !imVieleck(v, (x + 0.5) / k, (y + 0.5) / k)) continue;
      const ax = (x + 0.5) / k - m.x, ay = (y + 0.5) / k - m.y; if (!art(Math.hypot(ax, ay) / rad, Math.abs(Math.atan2(ay, Math.abs(ax))) * GRAD)) continue;
      const o = (y * k + x) * 4, c = [LIN[d[o]], LIN[d[o + 1]], LIN[d[o + 2]]]; c.push(leucht(c)); l.push(c);
    }
  });
  return l.sort((a, b) => a[3] - b[3]);
}
function augenVerdeckt(fund, haut) {
  const l = imAuge(fund, () => true); if (l.length < 20) return false;
  const um = [31, 261, 230, 450, 229, 449, 119, 348, 27, 257].map((i) => fleckLin(fund, fund.punkte[i], 0.012)).filter(Boolean).map((q) => mitteVon(q, 0.4, 0.6)[3]).sort((a, b) => a - b);
  return mitteVon(l, 0.85, 0.95)[3] < 0.3 * haut && um[Math.floor(um.length * 0.4)] < 0.4 * haut;
}
// Wie breit eine scharfe Kante an Augen und Brauen verläuft (Anteil der Gesichtsbreite): klein = scharf
function schaerfe(fund) {
  const { k, d, b } = pixel(fund), g = (x, y) => { const o = (y * k + x) * 4; return 0.3 * d[o] + 0.59 * d[o + 1] + 0.11 * d[o + 2]; }, werte = [];
  for (const [i, j] of [[70, 133], [300, 362]]) {
    const p = fund.punkte[i], q = fund.punkte[j], x0 = Math.max(2, Math.floor(Math.min(p.x, q.x) * k)), x1 = Math.min(k - 3, Math.ceil(Math.max(p.x, q.x) * k)), y0 = Math.max(2, Math.floor(p.y * k - b * 0.05)), y1 = Math.min(k - 3, Math.ceil(q.y * k + b * 0.05)), G = [], H = [];
    for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 2) { H.push(g(x, y)); G.push(Math.hypot(g(x + 1, y) - g(x - 1, y), g(x, y + 1) - g(x, y - 1)) / 2); }
    if (H.length < 50) continue;
    H.sort((a, c) => a - c); G.sort((a, c) => a - c); werte.push((H[Math.floor(H.length * 0.97)] - H[Math.floor(H.length * 0.03)]) / Math.max(0.3, G[Math.floor(G.length * 0.985)]) / b);
  }
  return werte.length ? Math.min(...werte) : 0;
}
// Hautton (26.12.2026): das Weiße im Auge ist die Vergleichskarte im Foto. Es zeigt, wie hell und wie farbig das Licht war, darum wird aus einem dunklen oder gelben Foto keine dunkle oder gelbe Haut.
// Danach bleibt der Ton in dem, was Haut hergibt. Zurück: F (Haut im Foto), ziel (Hautfarbe), kor (je Kanal: Helligkeit und Farbstich des Lichts, gilt auch für Brauen, Augen, Bart und Haare)
const AUGWEISS = { rg: 1.1, bg: 0.9, y: 0.34 };
export function hautMessen(fund, arm) {
  const f = fund.formen || {}, li = lichtAm(fund), gut = li.flecken.filter((q) => q.c[3] > 0.4 * li.mitte).sort((a, b) => a.c[3] - b.c[3]);
  if (!gut.length) return null;
  const F = mitteVon(gut.map((q) => q.c), 0.5, 0.9).slice(0, 3), LF = leucht(F);
  const w = imAuge(fund, (r) => r > 1.14), W = w.length > 24 ? mitteVon(w, 0.45, 0.9) : null, E = [1, 1, 1]; let sicher = 0, LA = 0;
  if (W && W[3] > 0.3 * LF && W[3] < 0.95 && Math.max(f.eyeBlinkLeft || 0, f.eyeBlinkRight || 0) < 0.5 && W[0] / W[1] < F[0] / F[1] * 1.05) {
    sicher = grenze((w.length - 24) / 180, 0.25, 1) * (W[0] / W[1] > F[0] / F[1] * 0.94 ? 0.6 : 1); const k = 0.7 * sicher;
    E[0] = grenze(W[0] / W[1] / AUGWEISS.rg, 0.6, 1.9) ** k; E[2] = grenze(W[2] / W[1] / AUGWEISS.bg, 0.4, 1.6) ** k; LA = LF / W[3] * AUGWEISS.y;
  }
  const Q = F.map((v, i) => v / E[i]);
  if (arm) for (let i = 0; i < 3; i++) Q[i] = (Q[i] + arm[i] * leucht(Q) / leucht(arm)) / 2;
  const lRoh = arm ? 0.3 * LF + 0.7 * Math.max(LF, leucht(arm)) : LF, lFoto = lRoh < 0.2 ? 0.2 - (0.2 - lRoh) * 0.6 : lRoh;
  // Ist das Foto normal belichtet, gilt vor allem seine Helligkeit; ist es zu dunkel oder zu hell, der Vergleich mit dem Augenweiß
  const normal = glatt((LF - 0.08) / 0.14) * (1 - glatt((LF - 0.6) / 0.15)), wA = LA > 0 ? sicher * (0.85 - 0.6 * normal) : 0, L = grenze(0.985 * Math.exp(Math.log(lFoto) * (1 - wA) + Math.log(grenze(LA || lFoto, 0.025, 0.7)) * wA) ** 1.16, 0.025, 0.64);
  // Kamera und Anzeige machen helle Haut blasser, als sie ist: etwas kräftiger, aber nie außerhalb dessen, was Haut hergibt
  const kraft = 1.35 + 0.4 * glatt((L - 0.12) / 0.25) + 0.7 * glatt((LF - 0.28) / 0.26), rg = grenze((Q[0] / Q[1]) ** kraft, 1.62 - 0.2 * glatt((L - 0.36) / 0.2), 2.5 - 0.95 * glatt((L - 0.12) / 0.5)), bg = grenze((Q[2] / Q[1]) ** kraft, 0.4 + 0.12 * glatt((L - 0.15) / 0.3), 0.8), g = L / (0.2126 * rg + 0.7152 + 0.0722 * bg), ziel = [rg * g, g, bg * g];
  return { F, ziel, kor: E.map((v) => L / leucht(Q) / v), sicher, weiss: W, licht: li };
}
// Iris: nur links und rechts der Pupille (oben und unten liegt das Lid), ohne Pupille und ohne Lichtpunkt
// 26.12.2026: Verglichen wird mit dem Weißen im selben Auge. Beides liegt im selben Schatten, darum bleibt Blau blau. Vorher zählte das Licht auf der Wange: Helle Augen kamen nur mit einem Zehntel bis der Hälfte ihrer Helligkeit an, also fast schwarz.
// Geeicht an fünf Augenfarben unter je drei Lichtern
export function irisMessen(fund, haut) {
  const l = imAuge(fund, (r, w) => r > 0.48 && r < 0.88 && w < 42); if (l.length <= 14) return null; const c = mitteVon(l, 0.3, 0.75).slice(0, 3), W = haut && haut.weiss;
  if (!W || !(haut.sicher > 0)) return haut ? c.map((v, i) => v * haut.kor[i]) : c;
  return c.map((v, i) => [0.57, 0.63, 0.575][i] * grenze(v / Math.max(1e-4, W[i]), 0.002, 1.2) ** 0.72);
}
// Brauen: Farbe (die dunkleren Haare), Dicke (Anteil der Gesichtsbreite), Kontrast zur Haut
export function brauenMessen(fund, hautY) {
  const { b, k } = pixel(fund), p = fund.punkte, dunkel = [], dick = [], M = (a, c) => ({ x: (p[a].x + p[c].x) / 2, y: (p[a].y + p[c].y) / 2 });
  for (const [o, un] of [[[63, 105, 66], [53, 52, 65]], [[293, 334, 296], [283, 282, 295]]]) for (let i = 0; i < 3; i++) {
    const m = M(o[i], un[i]), h = Math.max(0.012 * b / k, Math.hypot(p[o[i]].x - p[un[i]].x, p[o[i]].y - p[un[i]].y) / 2), l = fleckLin(fund, m, h * k / b * 0.9); if (!l) continue;
    dunkel.push(mitteVon(l, 0.12, 0.4)); const prof = [];
    for (let t = -2.4; t <= 1.7; t += 0.1) { const q = fleckLin(fund, { x: m.x, y: m.y + t * h }, 0.006); prof.push(q ? mitteVon(q, 0.3, 0.7)[3] : 1); }
    // Echte Brauen laufen weich aus: Die Grenze liegt näher an der Haut als an der dunkelsten Stelle. Unter der Braue ist es meist schattiger als darüber, darum hat jede Seite ihre eigene
    const tief = Math.min(...prof.slice(12, 31)), mi = prof.indexOf(tief, 12), oben = Math.max(...prof.slice(0, Math.max(3, Math.min(mi, 14)))), unten = Math.max(...prof.slice(Math.min(mi + 1, prof.length - 2))), gr = (v) => Math.max(1e-5, tief) ** 0.35 * v ** 0.65; let a = mi, e = mi; while (a > 0 && prof[a - 1] < gr(oben)) a--; while (e < prof.length - 1 && prof[e + 1] < gr(unten)) e++;
    dick.push((e - a + 1) * 0.1 * h * k / b);
  }
  if (!dunkel.length) return null;
  dunkel.sort((x, y) => x[3] - y[3]); dick.sort((x, y) => x - y); const c = mitteVon(dunkel, 0.2, 0.8);
  return { farbe: c.slice(0, 3), dicke: dick[Math.floor(dick.length / 2)], kontrast: grenze(1 - c[3] / Math.max(1e-4, hautY), 0, 1) };
}
// Haare über der Stirn: in fünf Spalten die Stirn hinauf bis zum Farbwechsel. glatze: darüber kommt gleich der Hintergrund
export function haareMessen(fund, haut) {
  const { k, b } = pixel(fund), p = fund.punkte, a = p[9], o = p[10], dx = o.x - a.x, dy = o.y - a.y, qx = -dy, qy = dx, ql = Math.hypot(qx, qy) || 1, F = haut.F, YF = leucht(F), l = [], ton = (c) => [c[0] / (c[3] + 1e-4), c[2] / (c[3] + 1e-4)];
  const anders = (c, d) => { const y = Math.abs(Math.log((c[3] + 0.004) / (d[3] + 0.004))), t = ton(c), s = ton(d); return y + 0.8 * Math.hypot(t[0] - s[0], t[1] - s[1]); };
  const ecken = [[0.04, 0.05], [0.96, 0.05], [0.04, 0.3], [0.96, 0.3]].map(([x, y]) => fleckLin(fund, { x, y }, 0.04)).filter(Boolean).map((q) => mitteVon(q, 0.4, 0.6)); let kahl = 0, spalten = 0;
  for (const s of [-0.2, -0.1, 0, 0.1, 0.2]) {
    const X = a.x + qx / ql * s * b / k, Y = a.y + qy / ql * s * b / k, stirn = fleckLin(fund, { x: X + dx * 0.55, y: Y + dy * 0.55 }, 0.014); if (!stirn) continue; const st = mitteVon(stirn, 0.4, 0.6); spalten++;
    for (let t = 0.7; t < 2.3; t += 0.05) {
      const q = fleckLin(fund, { x: X + dx * t, y: Y + dy * t }, 0.01); if (!q) break; if (anders(mitteVon(q, 0.4, 0.6), st) < 0.75) continue;
      const da = [0.1, 0.2, 0.3].map((e) => fleckLin(fund, { x: X + dx * (t + e), y: Y + dy * (t + e) }, 0.018)).filter(Boolean).map((e) => mitteVon(e, 0.35, 0.65)); if (!da.length) break;
      const c = da[Math.min(1, da.length - 1)], grund = ecken.length && ecken.some((e) => anders(c, e) < 0.22) && !(c[3] < 0.25 * YF);
      if (grund) { kahl++; break; }
      // Haarfarbe weiter oben messen (26.12.2026): Gleich am Ansatz scheint die Stirn durch die Strähnen, das gab zu helle, rötliche Haare
      const tief = [0.35, 0.5, 0.65, 0.8].map((e) => fleckLin(fund, { x: X + dx * (t + e), y: Y + dy * (t + e) }, 0.02)).filter(Boolean).map((e) => mitteVon(e, 0.35, 0.65)).filter((e) => anders(e, st) > 0.6 && (e[3] < 0.25 * YF || !ecken.some((w) => anders(e, w) < 0.22))).sort((x, y) => x[3] - y[3]);
      l.push({ c: tief.length > 1 ? tief[Math.floor(tief.length / 2)] : c, t }); break;
    }
  }
  if (l.length >= 2) { l.sort((x, y) => x.c[3] - y.c[3]); const m = mitteVon(l.map((e) => e.c), 0.2, 0.8); return { farbe: m.slice(0, 3), ansatz: l.map((e) => e.t).sort((x, y) => x - y)[Math.floor(l.length / 2)], glatze: false }; }
  return { farbe: null, ansatz: null, glatze: kahl >= 3 && spalten >= 4 };
}
// Wie hoch die Haare über dem Ansatz stehen (26.12.2026): in fünf Spalten vom Ansatz hinauf, bis der Hintergrund kommt. Zurück: Höhe über der Stirnmitte in Stirnlängen (Punkt 9 bis 10), oder null, wenn Haare und Hintergrund sich zu ähnlich sind oder der Kopf oben abgeschnitten ist
export function haarHoehe(fund, haare) {
  if (!haare || !haare.farbe) return null;
  const { k, b } = pixel(fund), p = fund.punkte, a = p[9], o = p[10], dx = o.x - a.x, dy = o.y - a.y, qx = -dy, qy = dx, ql = Math.hypot(qx, qy) || 1, H = [...haare.farbe, leucht(haare.farbe)], l = [];
  const ab = (c, d) => Math.abs(Math.log((c[3] + 0.006) / (d[3] + 0.006))) + 0.8 * Math.hypot(c[0] / (c[3] + 0.004) - d[0] / (d[3] + 0.004), c[2] / (c[3] + 0.004) - d[2] / (d[3] + 0.004));
  const bei = (s, t, r) => { const x = a.x + qx / ql * s * b / k + dx * t, y = a.y + qy / ql * s * b / k + dy * t; if (x < 0.005 || y < 0.005 || x > 0.995 || y > 0.995) return null; const q = fleckLin(fund, { x, y }, r); return q && mitteVon(q, 0.3, 0.7); };
  for (const s of [-0.16, -0.08, 0, 0.08, 0.16]) {
    const grund = [-0.85, 0.85].map((q) => bei(q, 1.6, 0.03) || bei(q * 0.85, 1.4, 0.03)).filter(Boolean); if (!grund.length || grund.some((g) => ab(g, H) < 0.45)) continue;
    let t = haare.ansatz + 0.1, leer = 0, oben = null; for (; t < 5; t += 0.05) { const c = bei(s, t, 0.008); if (!c) { if (leer > 1) oben = t - 0.05 * (leer + 1); break; } if (Math.min(...grund.map((g) => ab(c, g))) < 0.6 * ab(c, H)) { if (++leer === 8) { oben = t - 0.35; break; } } else leer = 0; }
    if (oben != null) l.push(oben);
  }
  l.sort((x, y) => x - y); return l.length >= 3 && l[l.length - 1] - l[0] < 0.9 ? l[Math.floor(l.length / 2)] : null;
}
// Je Netzpunkt die Farbe (ohne Glanz und Schatten) und wie körnig es dort ist (Bartstoppeln, Haare)
export function punktFarben(fund) {
  const C = new Float32Array(ANZAHL * 3), K = new Float32Array(ANZAHL), { k, d, b } = pixel(fund), R = Math.max(2, Math.round(b * 0.02)), e = Math.max(1, Math.round(b * 0.004)), y = (X, Y) => { X = grenze(X, 0, k - 1); Y = grenze(Y, 0, k - 1); const o = (Y * k + X) * 4; return Math.log(leucht([LIN[d[o]], LIN[d[o + 1]], LIN[d[o + 2]]]) + 0.004); };
  for (let i = 0; i < ANZAHL; i++) {
    const p = fund.punkte[i], l = fleckLin(fund, p, 0.015); if (l) { const c = mitteVon(l, 0.35, 0.75); for (let q = 0; q < 3; q++) C[i * 3 + q] = c[q]; }
    const cx = Math.round(p.x * k), cy = Math.round(p.y * k), s = Math.max(1, Math.floor(R / 5)); let t = 0, n = 0;
    for (let Y = cy - R; Y <= cy + R; Y += s) for (let X = cx - R; X <= cx + R; X += s) { const v = y(X, Y) - (y(X - e, Y) + y(X + e, Y) + y(X, Y - e) + y(X, Y + e)) / 4; t += v * v; n++; }
    K[i] = Math.sqrt(t / n);
  }
  return { C, K };
}

// Farbverteilung ohne Beleuchtung (26.12.2026). karte: Farbe der gemalten Haut an jedem Netzpunkt (linear), damit nur zählt, was am Foto anders ist als an der Figur.
// Aus den Richtungen der Oberfläche wird das Licht geschätzt und abgezogen (Seitenlicht macht sonst eine Gesichtshälfte dunkel). Übrig bleibt je Punkt: heller/dunkler, röter, blauer. Dazu Lippenfarbe und Bart
const BART_P = { lippe: [164, 167, 393, 165, 391, 92, 322, 37, 267], kinn: [199, 200, 175, 171, 396, 208, 428, 32, 262, 201, 421, 194, 418], kiefer: [135, 364, 169, 394, 210, 430, 214, 434, 192, 416, 138, 367, 170, 395, 136, 365], wange: [50, 280, 101, 330, 118, 347, 117, 346, 36, 266] };
const LIPPE_P = [[0, 13], [37, 82], [267, 312], [39, 81], [269, 311], [17, 14], [84, 87], [314, 317], [181, 178], [405, 402]];
const mitte50 = (l) => { l = l.filter((v) => Number.isFinite(v)).sort((a, b) => a - b); return l.length ? l[Math.floor(l.length / 2)] : 0; };
export function farbAnalyse(fund, haut, karte, stirnZu) {
  const n = ANZAHL, R = GESICHT_REF, { C, K } = punktFarben(fund), N = normalen(ausrichten(DREIECKE.map((d) => [...d]), R), R, n), D = new Float32Array(n * 3), W = new Float32Array(n), YF = leucht(haut.F), ln = (v) => Math.log(Math.max(v, 1e-4));
  const kH = [0, 1, 2].map((c) => mitte50(HAUT_P.map((i) => ln(karte[i * 3 + c]))));   // gemalter Hautton der Figur
  const kippe = passungNormale(fund), zu = verdeckt(fund);
  for (let i = 0; i < n; i++) {
    const x = Math.abs(R[i * 3]), y = R[i * 3 + 1], c = [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]], Y = leucht(c);
    for (let q = 0; q < 3; q++) D[i * 3 + q] = ln(c[q] / haut.F[q]) - (ln(karte[i * 3 + q]) - kH[q]);
    let w = 1;
    if (Math.hypot((x - 0.034) / 0.026, (y - 1.699) / 0.0135) < 1) w = 0;                       // Augen
    if (y > 1.703 && y < 1.735 && x > 0.004 && x < 0.066) w = 0;                                // Brauen
    if (Math.hypot(x / 0.034, (y - 1.621) / 0.0115) < 1) w = 0;                                 // Mund
    if (y > 1.637 && y < 1.6475 && x < 0.017) w = 0;                                            // Nasenlöcher
    if (x > 0.069) w *= 0.3; if (y > 1.755) w *= 0.3; if (stirnZu && y > 1.725) w = 0;
    if (Y < 0.12 * YF || Math.max(...c) > 0.97) w = 0;
    if (kippe && kippe(N, i) < 0.3) w = 0;
    if (zu.mund && (y < 1.652 || !aufHaut(fund, c)) || zu.kinn && y < 1.612) w = 0;
    W[i] = w;
  }
  // Licht je Farbkanal: Helligkeit = a + b·Richtung, Ausreißer (Haare, Bart, Schatten) zählen kaum
  const licht = [0, 1, 2].map((q) => {
    let g = Float32Array.from(W, (w, i) => w * (R[i * 3 + 1] < 1.65 ? 0.25 : 1)), b = [0, 0, 0, 0];
    for (let r = 0; r < 6; r++) {
      const A = [0, 1, 2, 3].map(() => new Float64Array(5));
      for (let i = 0; i < n; i++) { if (!g[i]) continue; const v = [1, N[i * 3], N[i * 3 + 1], N[i * 3 + 2]]; for (let a = 0; a < 4; a++) { for (let e = 0; e < 4; e++) A[a][e] += g[i] * v[a] * v[e]; A[a][4] += g[i] * v[a] * D[i * 3 + q]; } }
      for (let a = 0; a < 4; a++) A[a][a] += a ? 0.6 : 1e-6;
      for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) if (i !== k) { const f = A[i][k] / A[k][k]; for (let j = k; j < 5; j++) A[i][j] -= f * A[k][j]; }
      b = A.map((z, i) => z[4] / z[i]);
      for (let i = 0; i < n; i++) if (W[i]) { const e = (D[i * 3 + q] - b[0] - b[1] * N[i * 3] - b[2] * N[i * 3 + 1] - b[3] * N[i * 3 + 2]) / 0.16; g[i] = W[i] * (R[i * 3 + 1] < 1.65 ? 0.25 : 1) / (1 + e * e * (e < 0 ? 2 : 1)); }
    }
    return b;
  });
  const E = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) { const b = licht[q]; E[i * 3 + q] = D[i * 3 + q] - b[0] - b[1] * N[i * 3] - b[2] * N[i * 3 + 1] - b[3] * N[i * 3 + 2]; }
  const Y = (i) => 0.45 * E[i * 3] + 0.45 * E[i * 3 + 1] + 0.1 * E[i * 3 + 2], rot = (i) => E[i * 3] - E[i * 3 + 1];
  // Bart: dunkler, weniger rot und körniger als die Wangen
  // Kommt das Licht stark von einer Seite, zählt nur die helle: Ein Schlagschatten am Kinn ist kein Bart
  const sl = haut.licht && haut.licht.schief > 1.7 ? haut.licht.hellSeite : 0, stark = sl ? grenze(2.4 - haut.licht.schief, 0, 1) : 1;
  const feld = (l0) => { const l = sl ? l0.filter((i) => R[i * 3] * sl > 0.004) : l0; return { y: mitte50(l.map(Y)), r: mitte50(l.map(rot)), k: mitte50(l.map((i) => K[i])) }; }, wa = feld(BART_P.wange), bart = {}; for (const t of ['lippe', 'kinn', 'kiefer']) { const f = feld(BART_P[t]); bart[t] = { y: (f.y - wa.y) * (f.y < wa.y ? stark : 1), r: f.r - wa.r, k: f.k / Math.max(wa.k, 0.004) }; }
  // Lippen gegen die Haut daneben, so wie sie die Figur schon gemalt hat
  const M = (a, b) => ({ x: (fund.punkte[a].x + fund.punkte[b].x) / 2, y: (fund.punkte[a].y + fund.punkte[b].y) / 2 }), lp = LIPPE_P.map(([a, b]) => { const l = fleckLin(fund, M(a, b), 0.01); return l ? mitteVon(l, 0.35, 0.65) : null; }).filter(Boolean).sort((a, b) => a[3] - b[3]);
  const lippe = lp.length > 5 && !zu.mund ? mitteVon(lp, 0.3, 0.7).slice(0, 3).map((v, q) => ln(v / haut.F[q]) - licht[q][0] - licht[q][3] * 0.85) : null;
  return { E, W, K, licht, bart, lippe, wa };
}
function passungNormale(fund) { const q = fund.dreh; if (!q) return null; const v = new THREE.Vector3(0, 0, 1).applyQuaternion(q); return (N, i) => N[i * 3] * v.x + N[i * 3 + 1] * v.y + N[i * 3 + 2] * v.z; }
export function bartFarbe(fund) { const l = [199, 200, 175, 208, 428, 262, 32, 210, 430, 164].map((i) => fleckLin(fund, fund.punkte[i], 0.02)).filter(Boolean).map((q) => mitteVon(q, 0.2, 0.6)).sort((a, b) => a[3] - b[3]); return l.length > 4 ? mitteVon(l, 0.2, 0.7).slice(0, 3) : null; }

/* ---------- Mütze ---------- */
const farbAbstand = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function fleck(x, kante, px, py, r, pixel) {
  px = Math.round(px * kante); py = Math.round(py * kante); r = Math.round(r);
  if (!pixel && (px < r || py < r || px >= kante - r || py >= kante - r)) return null;
  if (r < 1) return null;
  const d = x.getImageData(px - r, py - r, 2 * r, 2 * r).data, w = [[], [], []];
  for (let k = 0; k < d.length; k += 4) for (let c = 0; c < 3; c++) w[c].push(d[k + c]);
  return w.map((l) => { l.sort((p, q) => p - q); return l[Math.floor(l.length / 2)]; });
}
// Vom Punkt zwischen den Brauen die Stirn hinauf, bis die Farbe zur Mütze kippt. t = 1 wäre der obere Rand des Gesichtsnetzes
export function muetzenRand(fund) {
  const x = fund.c.getContext('2d', { willReadFrequently: true }), K = fund.kante, a = fund.punkte[9], b = fund.punkte[10], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy);
  const stirn = fleck(x, K, a.x + dx * 0.3, a.y + dy * 0.3, Math.max(2, K * 0.008)), farbe = fleck(x, K, a.x + dx * 1.7, a.y + dy * 1.7, Math.max(3, K * 0.015));
  if (!stirn || !farbe) return null;
  let t = 1.7;
  for (let q = 0.3; q < 1.7; q += 0.02) {
    const c = fleck(x, K, a.x + dx * q, a.y + dy * q, 2);
    if (c && farbAbstand(c, farbe) < farbAbstand(c, stirn)) { t = q; break; }
  }
  return { t, farbe, stirn, richt: { x: dx / l, y: dy / l } };
}
// Haarfarbe (linear) über der Stirn, wenn keine Mütze da ist
export function haarFarbe(fund) {
  const x = fund.c.getContext('2d', { willReadFrequently: true }), K = fund.kante, a = fund.punkte[9], b = fund.punkte[10], dx = b.x - a.x, dy = b.y - a.y;
  const stirn = fleck(x, K, a.x + dx * 0.6, a.y + dy * 0.6, Math.max(2, K * 0.008));
  if (!stirn) return null;
  for (let t = 0.9; t < 2; t += 0.05) { const c = fleck(x, K, a.x + dx * t, a.y + dy * t, Math.max(2, K * 0.008)); if (c && farbAbstand(c, stirn) > 70) { const n = fleck(x, K, a.x + dx * (t + 0.12), a.y + dy * (t + 0.12), Math.max(2, K * 0.008)); return (n || c).map(linear); } }
  return null;
}

/* ---------- Kopf verformen ---------- */
// Dünnplatten-Abbildung: Stützpunkte c → Ziele z. Dreidimensional mit φ(r) = r. Löst einmal (n+4)², danach ist jeder Punkt eine Summe
export function duennplatte(c, z, n, glatt, merk) {
  const G = n + 4, Y = [new Float64Array(G), new Float64Array(G), new Float64Array(G)];
  let A = merk && merk.A, reihe = merk && merk.reihe;
  for (let i = 0; i < n; i++) for (let d = 0; d < 3; d++) Y[d][i] = z[i * 3 + d];
  if (!A) {
    A = new Float64Array(G * G);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < i; j++) { const r = Math.hypot(c[i * 3] - c[j * 3], c[i * 3 + 1] - c[j * 3 + 1], c[i * 3 + 2] - c[j * 3 + 2]); A[i * G + j] = r; A[j * G + i] = r; }
      A[i * G + i] = -glatt;   // Vorzeichen: φ(r) = r ist bedingt negativ definit, nur so glättet es (mit + wird die Matrix bei eng liegenden Punkten fast singulär)
      A[i * G + n] = 1; A[n * G + i] = 1;
      for (let d = 0; d < 3; d++) { A[i * G + n + 1 + d] = c[i * 3 + d]; A[(n + 1 + d) * G + i] = c[i * 3 + d]; }
    }
    // Gauß mit Spaltensuche; die Faktoren bleiben links in der Matrix stehen
    reihe = new Int32Array(G); for (let i = 0; i < G; i++) reihe[i] = i;
    for (let k = 0; k < G; k++) {
      let best = k, m = Math.abs(A[reihe[k] * G + k]);
      for (let i = k + 1; i < G; i++) { const v = Math.abs(A[reihe[i] * G + k]); if (v > m) { m = v; best = i; } }
      const t = reihe[k]; reihe[k] = reihe[best]; reihe[best] = t;
      const rk = reihe[k] * G, pv = A[rk + k] || 1e-12;
      for (let i = k + 1; i < G; i++) {
        const ri = reihe[i] * G, f = A[ri + k] / pv;
        A[ri + k] = f;
        if (f === 0) continue;
        for (let j = k + 1; j < G; j++) A[ri + j] -= f * A[rk + j];
      }
    }
    if (merk) { merk.A = A; merk.reihe = reihe; }
  }
  for (let k = 0; k < G; k++) for (let i = k + 1; i < G; i++) {
    const f = A[reihe[i] * G + k];
    if (f !== 0) for (const y of Y) y[reihe[i]] -= f * y[reihe[k]];
  }
  const W = [new Float64Array(G), new Float64Array(G), new Float64Array(G)];
  for (let d = 0; d < 3; d++) for (let k = G - 1; k >= 0; k--) {
    const rk = reihe[k] * G; let s = Y[d][reihe[k]];
    for (let j = k + 1; j < G; j++) s -= A[rk + j] * W[d][j];
    W[d][k] = s / (A[rk + k] || 1e-12);
  }
  return (x, y, zz, aus) => {
    let a = 0, b = 0, e = 0;
    for (let i = 0; i < n; i++) { const p = x - c[i * 3], q = y - c[i * 3 + 1], u = zz - c[i * 3 + 2], r = Math.sqrt(p * p + q * q + u * u); a += W[0][i] * r; b += W[1][i] * r; e += W[2][i] * r; }
    aus[0] = a + W[0][n] + W[0][n + 1] * x + W[0][n + 2] * y + W[0][n + 3] * zz;
    aus[1] = b + W[1][n] + W[1][n + 1] * x + W[1][n + 2] * y + W[1][n + 3] * zz;
    aus[2] = e + W[2][n] + W[2][n + 1] * x + W[2][n + 2] * y + W[2][n + 3] * zz;
  };
}

// Welche Seite (x in Ruhelage) vom Fotografen wegzeigt: dort stehen die Punkte im Foto enger, als sie am Kopf liegen
function fernSeite(fund, M) {
  let l = 0, r = 0;
  const seite = (a, b) => Math.hypot(fund.punkte[a].x - fund.punkte[b].x, fund.punkte[a].y - fund.punkte[b].y);
  l = seite(1, 454); r = seite(1, 234);   // Nasenspitze bis Umriss, links und rechts vom Betrachter aus
  return M[454 * 3] > 0 ? (l < r ? 1 : -1) : (l < r ? -1 : 1);
}

// Kopfpunkte der Figur (einmal je Körper): Haut mit Gewicht am Kopfknochen, Haare und Brauen ganz. Merkt sich die Ruhelage
function kopfPunkte(k) {
  if (k.kopfPunkte) return k.kopfPunkte;
  const kopf = k.index.Head, liste = [];
  for (const m of k.meshes) {
    if (m.mat !== 'haut' && m.mat !== 'haar') continue;
    const P = k.form && k.form.m === m ? k.form.ur : m.pos.array, gi = m.gel, gw = m.gew, nr = [], w = [];   // ohne Glätten: das rechnet setzeStaerke dazu
    for (let i = 0; i < m.pos.count; i++) {
      let g = 0; for (let j = 0; j < 4; j++) if (gi.getComponent(i, j) === kopf) g += gw.getComponent(i, j);
      if (m.mat === 'haar') g = 1;
      if (g > 0) { nr.push(i); w.push(g); }
    }
    const ur = new Float32Array(nr.length * 3); nr.forEach((i, q) => { ur[q * 3] = P[i * 3]; ur[q * 3 + 1] = P[i * 3 + 1]; ur[q * 3 + 2] = P[i * 3 + 2]; });
    liste.push({ m, nr: new Int32Array(nr), w: new Float32Array(w), ur });
  }
  return (k.kopfPunkte = liste);
}
// Stützpunkte, die festbleiben: Hinterkopf, Scheitel, Hals (aus den Punkten der Haut), damit nur das Gesicht rückt
function halteStellen(k) {
  const t = kopfPunkte(k).find((x) => x.m.mat === 'haut'), aus = [];
  const gitter = new Set();
  for (let q = 0; q < t.nr.length; q++) {
    const x = t.ur[q * 3], y = t.ur[q * 3 + 1], z = t.ur[q * 3 + 2];
    const hinten = z < 0.012, hals = y < 1.565, oben = y > 1.77;
    if (!hinten && !hals && !oben) continue;
    const s = Math.round(x / 0.03) + ',' + Math.round(y / 0.03) + ',' + Math.round(z / 0.03);
    if (gitter.has(s)) continue;
    gitter.add(s); aus.push(x, y, z);
  }
  return aus;
}

// Maske und Kopfform aufs Modell legen. stark: 0…1 wandert der Kopf (Übergang), die Maske blendet mit ein
export function legeAuf(figur, fund, passung, o = {}) {
  entferne(figur);
  const k = figur.k, n = ANZAHL, { tri, loecher, umriss } = netz(), M = passung.M;
  const alle = ausrichten(tri.concat(loecher), M), N = normalen(alle, M, n);
  // Stützpunkte: jeder Gesichtspunkt plus Haltestellen; der Kopf bleibt innen knapp hinter der Maske, am Umriss liegt er auf
  const halt = halteStellen(k), H = halt.length / 3, C = new Float64Array((n + H) * 3), Z = new Float64Array((n + H) * 3), ring = new Int32Array(n).fill(9), nachbarn = Array.from({ length: n }, () => []);
  for (const [a, b, c] of tri) { nachbarn[a].push(b, c); nachbarn[b].push(a, c); nachbarn[c].push(a, b); }
  for (const i of umriss) ring[i] = 0;
  for (let h = 0; h < 4; h++) for (let i = 0; i < n; i++) if (ring[i] === h) for (const j of nachbarn[i]) if (ring[j] > h + 1) ring[j] = h + 1;
  for (let i = 0; i < n; i++) {
    const zurueck = [0.0005, 0.002, 0.004, 0.008, 0.01][Math.min(4, ring[i])];   // innen weit hinter die Maske, am Umriss liegt der Kopf auf

    for (let d = 0; d < 3; d++) { C[i * 3 + d] = GESICHT_REF[i * 3 + d]; Z[i * 3 + d] = M[i * 3 + d] - N[i * 3 + d] * zurueck; }
  }
  for (let i = 0; i < H * 3; i++) { C[n * 3 + i] = halt[i]; Z[n * 3 + i] = halt[i]; }
  const f = duennplatte(C, Z, n + H, 0.0005);
  const aus = [0, 0, 0];
  const teile = kopfPunkte(k).map((t) => {
    const Ziel = new Float32Array(t.ur.length);
    for (let q = 0; q < t.nr.length; q++) {
      const x = t.ur[q * 3], y = t.ur[q * 3 + 1], z = t.ur[q * 3 + 2];
      f(x, y, z, aus);
      Ziel[q * 3] = x + (aus[0] - x) * t.w[q]; Ziel[q * 3 + 1] = y + (aus[1] - y) * t.w[q]; Ziel[q * 3 + 2] = z + (aus[2] - z) * t.w[q];
    }
    return { t, Ziel };
  });
  // Maske. Ist der Kopf im Foto gedreht, fehlt die abgewandte Wange: Diese Hälfte bekommt die Stelle der zugewandten (Partnerpunkt gespiegelt an der Gesichtsmitte)
  const geo = new THREE.BufferGeometry(), uv = new Float32Array(n * 2), partner = PARTNER;
  const ferne = Math.abs(passung.gier) > 18 * Math.PI / 180 ? fernSeite(fund, M) : 0;
  for (let i = 0; i < n; i++) { const q = ferne && M[i * 3] * ferne > 0.004 ? partner[i] : i; uv[i * 2] = fund.punkte[q].x; uv[i * 2 + 1] = 1 - fund.punkte[q].y; }
  geo.setAttribute('position', new THREE.BufferAttribute(M.slice(), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(alle.flat());
  const tex = new THREE.CanvasTexture(fund.c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const hutAn = o.hut !== false, rm = hutAn ? muetzenRand(fund) : null;
  const rand = new THREE.CanvasTexture(randMaske(fund, umriss, rm));
  // Das Foto hat sein Licht schon: gut die Hälfte leuchtet selbst, keine Filmkurve, kein Schatten vom Hut. So bleiben die Farben wie im Bild
  const mat = new THREE.MeshStandardMaterial({ map: tex, alphaMap: rand, transparent: true, opacity: 1, roughness: 0.7, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.42, toneMapped: false });
  const maske = new THREE.Mesh(geo, mat);
  maske.matrixAutoUpdate = false; maske.frustumCulled = false; maske.receiveShadow = false; maske.renderOrder = 2;
  figur.gruppe.add(maske);
  figur.gesichtMaske = maske;
  const aus3 = figur.meshes.filter((m) => m.material.defines && (m.material.defines.DK_AUGE || (hutAn && m.material.defines.DK_HAAR)));
  for (const m of aus3) m.visible = false;
  figur.hut.visible = hutAn;
  // Mütze sitzt, wo sie im Foto sitzt (Rand vorn der 3D-Mütze in Ruhe: y 1,7133)
  figur.hutHoch = 0;
  if (rm) { const y = M[9 * 3 + 1] + rm.t * (M[10 * 3 + 1] - M[9 * 3 + 1]); figur.hutHoch = Math.max(-0.005, Math.min(0.035, y - 1.7133)); }
  // Hautfarbe: die ganze Haut nimmt den Ton des Gesichts an, damit Hals und Maske zusammenpassen
  const farbe = o.farbe || farbAbgleich(fund, o.arm);
  mat.color.setRGB(0.5, 0.5, 0.5);
  if (farbe) { mat.color.setRGB(farbe.C[0] * 0.5, farbe.C[1] * 0.5, farbe.C[2] * 0.5); mat.emissive.setRGB(farbe.C[0], farbe.C[1], farbe.C[2]); if (!figur.hautFarbeUr) figur.hautFarbeUr = figur.koerperMesh.material.color.clone(); figur.koerperMesh.material.color.setRGB(farbe.T[0], farbe.T[1], farbe.T[2]); }
  if (!hutAn) { const h = haarFarbe(fund); if (h) for (const m of figur.meshes) if (m.material.defines && m.material.defines.DK_HAAR) { if (!m.userData.farbeUr) m.userData.farbeUr = m.material.color.clone(); m.material.color.setRGB(Math.min(1.1, h[0] / 0.3), Math.min(1.1, h[1] / 0.3), Math.min(1.1, h[2] / 0.3)); } }
  figur.gesichtTeile = teile; figur.gesichtAugen = aus3; figur.gesichtFarbe = farbe; figur.gesichtRand = rm;
  // Maske folgt dem Kopf wie der Hut
  if (!figur.stelleOhneMaske) {
    figur.stelleOhneMaske = figur.stelle;
    figur.stelle = function (g) {
      const b = this.stelleOhneMaske(g);
      if (this.gesichtMaske) { this.gesichtMaske.matrix.copy(this.A[this.k.index.Head]); this.gesichtMaske.matrixWorldNeedsUpdate = true; if (this.hutHoch && !this.hutFest) { this.hut.matrix.multiply(_hoch.makeTranslation(0, hutVersatz(this.hutHoch), 0)); } }
      return b;
    };
  }
  figur.kopfNeu = () => setzeStaerke(figur, figur.kopfWert == null ? 1 : figur.kopfWert);
  setzeStaerke(figur, 1);
  return { maske, teile };
}
const _hoch = new THREE.Matrix4();
// Die neue Mütze (26.12.2026) sitzt von sich aus 1,72 cm höher; hutHoch (auch in gespeicherten Charakteren) zählt ab der alten Höhe 1,7133. Höchstens 6 mm tiefer als normal: darunter kommt die Stirn durch den Stoff
const hutVersatz = (h) => Math.max(-0.006, h - 0.0172);
export function setzeStaerke(figur, s) {
  figur.kopfWert = s;
  if (figur.gesichtMaske) figur.gesichtMaske.material.opacity = s;
  for (const { t, Ziel } of figur.gesichtTeile || []) {
    const P = t.m.pos.array, form = figur.k.form && figur.k.form.m === t.m ? figur.k.form : null, G = figur.glattWert || 0;
    for (let q = 0; q < t.nr.length; q++) { const i = t.nr[q] * 3; for (let d = 0; d < 3; d++) P[i + d] = t.ur[q * 3 + d] + (Ziel[q * 3 + d] - t.ur[q * 3 + d]) * s + (form ? form.d[i + d] * G : 0); }
    t.m.pos.needsUpdate = true;
  }
}
export function entferne(figur) {
  if (figur.gesichtMaske) {
    setzeStaerke(figur, 0);
    figur.gruppe.remove(figur.gesichtMaske);
    figur.gesichtMaske.geometry.dispose(); figur.gesichtMaske.material.map.dispose(); figur.gesichtMaske.material.alphaMap.dispose(); figur.gesichtMaske.material.dispose();
    figur.gesichtMaske = null; figur.gesichtTeile = null; figur.kopfNeu = null;
    for (const m of figur.gesichtAugen || []) m.visible = true;
    figur.hutHoch = 0;
    if (figur.hautFarbeUr) figur.koerperMesh.material.color.copy(figur.hautFarbeUr);
    for (const m of figur.meshes) if (m.userData.farbeUr) m.material.color.copy(m.userData.farbeUr);
  }
}
