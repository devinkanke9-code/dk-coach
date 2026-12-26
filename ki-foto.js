// DK Coach — Foto vom Essen (26.11.2026, KI-Plan Stufe C/D, Devin: „Google AIY Food“). Läuft nur auf dem Handy: Das Bild-Modell (Google AIY Food V1, Apache 2.0)
// und die Laufzeit (MediaPipe Tasks Vision 1.2.3) liegen auf devin-kanke.com unter ki/ und werden erst beim ersten Foto geladen (ca. 36 MB), danach aus dem Offline-Speicher.
// Das Foto verlässt das Handy nie. Das Modell sagt nur, welche Klassen es sieht; welches Essen das ist und welche Zahlen gelten, entscheidet die Liste (essen-foto-daten.js).
// Der Kunde bestätigt immer selbst. Kein Netz außer den eigenen Dateien, kein Speicher, kein Code aus Text (sicherheit-pruefen.js 5i).
// 26.12.2026: Laden mit Fortschritt, Abbrechen und Prüfung der Dateien. Mehrere Bildausschnitte statt nur das ganze Bild, damit auch die Teile eines Tellers auftauchen.
// Vorverarbeitung geprüft: Das Modell will 192 × 192 RGB (0 bis 255), MediaPipe rechnet das selbst um. Nur Quadrate geben, sonst staucht MediaPipe das Bild.
const DATEIEN = [   // Name, Größe in Bytes (nur für den Fortschritt), Anfang der Datei (gegen Fehlerseiten, z. B. die Anmeldeseite im Hotel-WLAN)
  ['vision_bundle.js', 155990], ['vision_wasm_internal.js', 336624], ['vision_wasm_internal.wasm', 14665716, [0, 0, 97, 115, 109]], ['aiy_food_v1.tflite', 21151551, [4, 84, 70, 76, 51]]];
const GESAMT = DATEIEN.reduce((a, d) => a + d[1], 0), STILL_MS = 30000;   // so lange ohne ein einziges Byte: Verbindung hängt
const KANTE = 192;
const pfad = (d) => new URL('./ki/' + d, import.meta.url).href;
let laden = null, fertig = false, abbruch = null, hoeren = null;
export const geladen = () => fertig;
export const MEGABYTE = Math.round(GESAMT / 1e6);
// Liegt alles schon im Offline-Speicher? Dann muss die App nicht auf die 36 MB hinweisen
export async function imSpeicher() {
  if (fertig) return true;
  try { for (const d of DATEIEN) if (!(await caches.match(pfad(d[0])))) return false; return true; } catch (e) { return false; }
}
const fehler = (art) => Object.assign(new Error('Bild-Erkennung: ' + art), { art });   // art: netz | abbruch | geraet

async function hole(name, anfang, signal, dazu) {
  const r = await fetch(pfad(name), { signal });
  if (!r.ok || !r.body) throw fehler('netz');
  const leser = r.body.getReader(), stuecke = [];
  let n = 0;
  for (;;) { const { done, value } = await leser.read(); if (done) break; stuecke.push(value); n += value.length; dazu(value.length); }
  const alles = new Uint8Array(n);
  let p = 0; for (const s of stuecke) { alles.set(s, p); p += s.length; }
  if (anfang && !anfang.slice(1).every((b, i) => alles[anfang[0] + i] === b)) {   // falsche Datei nicht im Offline-Speicher lassen, sonst ginge es nie wieder
    try { for (const k of await caches.keys()) if (k.startsWith('dk-ki-')) await (await caches.open(k)).delete(pfad(name)); } catch (e) { /* ohne Speicher nichts zu tun */ }
    throw fehler('netz');
  }
  return alles;
}
async function starten() {
  const halt = abbruch = new AbortController();
  let da = 0, uhr = 0, haengt = false;
  const wecker = () => { clearTimeout(uhr); uhr = setTimeout(() => { haengt = true; halt.abort(); }, STILL_MS); };
  const dazu = (n) => { da += n; wecker(); if (hoeren) hoeren(Math.min(1, da / GESAMT)); };
  let modell;
  try {
    wecker();
    for (const [name, , anfang] of DATEIEN) modell = await hole(name, anfang, halt.signal, dazu);   // nacheinander: braucht weniger Speicher; das Modell kommt zuletzt
  } catch (e) { throw halt.signal.aborted && !haengt ? fehler('abbruch') : fehler('netz'); } finally { clearTimeout(uhr); }
  try {
    const mp = await import('./ki/vision_bundle.js');
    const k = await mp.ImageClassifier.createFromOptions({ wasmLoaderPath: pfad('vision_wasm_internal.js'), wasmBinaryPath: pfad('vision_wasm_internal.wasm') },
      // CPU statt GPU: Im GPU-Modus gab es auf dem iPhone falsche Ergebnisse (Recherche 26.11.2026, MODELLE.md)
      { baseOptions: { modelAssetBuffer: modell, delegate: 'CPU' }, runningMode: 'IMAGE', maxResults: 40, displayNamesLocale: 'en' });
    if (halt.signal.aborted) { k.close(); throw fehler('abbruch'); }
    fertig = true;
    return k;
  } catch (e) { throw e.art ? e : fehler('geraet'); }
}
// fortschritt(0 … 1) meldet das Laden. Läuft es schon, hört der neue Aufruf einfach mit.
export function vorbereiten(fortschritt) {
  if (fortschritt) hoeren = fortschritt;
  if (!laden) { const l = laden = starten(); l.catch(() => { if (laden === l) laden = null; }); }
  return laden;
}
export function abbrechen() { hoeren = null; if (!fertig && abbruch) { abbruch.abort(); laden = null; } }   // gleich wieder startbar

// Quadrat (Leinwand) → [{ i: Klassen-Nummer, s: Wahrscheinlichkeit }]
export async function erkennen(bild) {
  const k = await vorbereiten();
  const r = k.classify(bild), liste = r && r.classifications && r.classifications[0] ? r.classifications[0].categories || [] : [];
  return liste.map((c) => ({ i: c.index, s: c.score })).filter((c) => Number.isInteger(c.i) && c.s >= 0 && c.s <= 1);
}

// Licht und Farbe: zu dunkel, fast leer (Wand, Decke, Finger vor der Linse), Anteil Grün
export function licht(leinwand) {
  const n = 48, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(leinwand, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data;
  let summe = 0, quadrat = 0, gruen = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], h = 0.299 * r + 0.587 * g + 0.114 * b;
    summe += h; quadrat += h * h;
    if (g > 45 && g > r * 1.06 && g > b * 1.25) gruen++;
  }
  const mittel = summe / (n * n), streuung = Math.sqrt(Math.max(0, quadrat / (n * n) - mittel * mittel));
  return { dunkel: mittel < 30, leer: streuung < 7, gruen: gruen / (n * n) };
}

// Ausschnitte: Hauptbilder (Mitte, bei Hoch- und Querformat auch beide Enden, dazu die Mitte näher) und ein Raster aus 3 × 3 kleineren Quadraten
export function ausschnitte(b, h) {
  const s = Math.min(b, h), l = [[(b - s) / 2, (h - s) / 2, s, 1]];
  if (Math.max(b, h) / s > 1.2) l.push([0, 0, s, 1], [b - s, h - s, s, 1]);
  l.push([(b - s * 0.7) / 2, (h - s * 0.7) / 2, s * 0.7, 1]);
  const g = s * 0.5;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) l.push([(b - g) * i / 2, (h - g) * j / 2, g, 0]);
  return l.map(([x, y, seite, haupt]) => ({ x, y, seite, haupt: haupt === 1 }));
}

// Treffer aller Ausschnitte zusammenfassen. runden: [{ haupt, werte: { id: Wahrscheinlichkeit } }], finde(id) → Eintrag (fa = Familie, se = selten), salate = ids, gruen = Anteil im Bild.
// Ergebnis: { teile, weitere }. teile: höchstens 4, je Familie nur der beste, { id, s (0 bis 1), sicher }. weitere: ids für „etwas anderes“, das wahrscheinlichste zuerst.
export function zusammenfassen(runden, finde, salate, gruen) {
  const haupt = runden.filter((r) => r.haupt), raster = runden.filter((r) => !r.haupt), je = {}, familie = (id) => finde(id).fa || id;
  const jeFamilie = (r) => { const f = {}; for (const [id, s] of Object.entries(r.werte)) f[familie(id)] = (f[familie(id)] || 0) + s; return f; };
  const fHaupt = haupt.map(jeFamilie), fRaster = raster.map(jeFamilie);
  for (const r of runden) for (const [id, s] of Object.entries(r.werte)) je[id] = (je[id] || 0) + (r.haupt ? 0.7 * s / haupt.length : 0.3 * s / raster.length);
  const reihe = Object.keys(je).sort((a, b) => je[b] - je[a]), gesehen = {}, liste = [];
  for (const id of reihe) {
    const fa = familie(id); if (gesehen[fa]) continue; gesehen[fa] = 1;
    const h = fHaupt.map((x) => x[fa] || 0), r = fRaster.map((x) => x[fa] || 0);
    const mittel = h.reduce((a, x) => a + x, 0) / Math.max(1, h.length), klar = r.filter((x) => x >= 0.3).length, spitze = Math.max(0, ...r);
    // Das ganze Bild zählt voll. Ein Teil des Tellers zählt nur, wenn ihn ein Ausschnitt klar oder mehrere halbwegs sehen.
    let s = Math.min(1, Math.max(mittel, klar >= 2 ? spitze * 0.6 : klar === 1 && spitze >= 0.45 ? spitze * 0.45 : 0));
    if (finde(id).se) s = s * 0.4 / (s * 0.4 + 1 - s);   // seltenes Essen: nur bei klarem Treffer
    liste.push({ id, s, sicher: s >= 0.65 && klar >= 2 && Math.min(...h) >= 0.35 });
  }
  if (gruen >= 0.08 && salate && !liste.some((x) => x.sicher)) {
    const s = salate.reduce((a, id) => a + (je[id] || 0), 0);
    if (s >= 0.15) { const rest = liste.filter((x) => !salate.includes(x.id)); liste.length = 0; liste.push({ id: salate[0], s: Math.min(0.6, s + gruen), sicher: false }, ...rest); reihe.unshift(salate[0]); }
  }
  liste.sort((a, b) => b.s - a.s);
  return { teile: liste.filter((x) => x.s >= 0.15).slice(0, 4), weitere: [...new Set(reihe)].slice(0, 12) };
}

// Ein Foto (Leinwand) untersuchen. liste = zusammen() aus essen-foto-daten.js. weiter() → false bricht ab (Kunde hat das Blatt geschlossen), dann kommt null.
export async function untersuchen(leinwand, liste, salate, weiter) {
  const hell = licht(leinwand);
  if (hell.dunkel || hell.leer) return Object.assign(hell, { teile: [], weitere: [] });
  const c = document.createElement('canvas'); c.width = c.height = KANTE;
  const x = c.getContext('2d', { willReadFrequently: true }), runden = [];
  x.imageSmoothingQuality = 'high';
  for (const a of ausschnitte(leinwand.width, leinwand.height)) {
    if (weiter && !weiter()) return null;
    x.drawImage(leinwand, a.x, a.y, a.seite, a.seite, 0, 0, KANTE, KANTE);
    const werte = {};
    for (const t of await erkennen(c)) { const id = liste.klasse(t.i); if (id) werte[id] = (werte[id] || 0) + t.s; }
    runden.push({ haupt: a.haupt, werte });
    await new Promise((f) => setTimeout(f, 0));   // die Seite bleibt bedienbar
  }
  c.width = c.height = 1;   // Speicher gleich freigeben (iPhone)
  return Object.assign(hell, zusammenfassen(runden, liste.finde, salate, hell.gruen));
}
