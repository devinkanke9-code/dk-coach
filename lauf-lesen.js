// DK Coach — Lauf einschicken (04.12.2026, Devins Fragekarte): Screenshot der Lauf-App auf dem Handy lesen.
// Die Texterkennung (Tesseract.js 7.0.0 mit tesseract.js-core 7.0.0 und dem englischen LSTM-Modell, alles Apache 2.0) liegt auf devin-kanke.com
// unter ki/lauf/ und wird erst beim ersten Screenshot geladen (ca. 7 MB), danach aus dem Offline-Speicher. Das Bild verlässt das Handy nie.
// Alle drei Pfade sind fest eingetragen, damit Tesseract nie auf seine Standard-Adressen im Netz ausweicht; kein Blob-Worker (Schutzschild),
// kein Zwischenspeicher im Browser (cacheMethod 'none'). Kein Netzabruf, keine Adresse, nichts speichern, kein Code aus Text (sicherheit-pruefen.js 5k).
import { werteAusText } from './lauf-text.js';

let laden = null, arbeiter = null, runde = 0, melder = null;
const pfad = (d) => new URL('./ki/lauf/' + d, import.meta.url).href;
export const geladen = () => !!arbeiter;
export function vorbereiten(fortschritt) {
  if (typeof fortschritt === 'function') melder = fortschritt;
  if (!laden) {
    const nr = ++runde;
    laden = import('./ki/lauf/tesseract.esm.min.js').then((T) => (T.default || T).createWorker('eng', 1, {
      workerPath: pfad('worker.min.js'), corePath: pfad(''), langPath: pfad(''), workerBlobURL: false, cacheMethod: 'none', gzip: true,
      logger: (m) => { try { if (melder && m && typeof m.progress === 'number') melder(m.status === 'recognizing text' ? 'lesen' : 'laden', m.progress); } catch (e) { /* Anzeige egal */ } }
    })).then((w) => {
      if (nr !== runde) { try { w.terminate(); } catch (e) { /* egal */ } throw new Error('beendet'); }   // Blatt schon zu: nicht im Speicher liegen lassen
      arbeiter = w; return w;
    });
    laden.catch(() => { if (nr === runde) { laden = null; arbeiter = null; } });
  }
  return laden;
}
// Speicher freigeben (das 3D braucht viel): nach dem Einschicken oder beim Schließen des Blatts, auch mitten im Laden
export function beenden() {
  const w = arbeiter; arbeiter = null; laden = null; melder = null; runde++;
  if (w) { try { w.terminate(); } catch (e) { /* schon weg */ } }
}

/* ---------- Bild vorbereiten ---------- */
export async function bildAus(datei) {
  try { return await createImageBitmap(datei); } catch (e) { /* älteres Safari oder ungewöhnliches Format: über ein Bild-Element */ }
  const url = URL.createObjectURL(datei);
  try {
    const img = new Image();
    await new Promise((ja, nein) => { img.onload = ja; img.onerror = nein; img.src = url; });
    return img;
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
const masse = (b) => ({ w: b.naturalWidth || b.width, h: b.naturalHeight || b.height });
// Statusleiste (Uhrzeit oben) nur bei ganzen Handy-Screenshots abschneiden
const obenWeg = (w, h) => (h / w > 1.7 ? Math.round(h * 0.055) : 0);
// Für die Texterkennung: etwa 1100 Pixel breit, Graustufen, dunkle Themen umgedreht. Farbige Zahlen auf Schwarz (Apple) bleiben hell über den
// hellsten Farbkanal, farbige Zahlen auf Weiß (Strava-Orange) bleiben dunkel über den dunkelsten. Danach Kontrast strecken.
function textBild(bild) {
  const { w: w0, h: h0 } = masse(bild), oben = obenWeg(w0, h0), hNetto = h0 - oben;
  const f = Math.min(1100 / w0, 3600 / hNetto, 2), w = Math.max(1, Math.round(w0 * f)), h = Math.max(1, Math.round(hNetto * f));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(bild, 0, oben, w0, hNetto, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h), p = d.data, n = w * h;
  let hell = 0, proben = 0;
  for (let i = 0; i < n; i += 7) { const j = i * 4; hell += 0.2126 * p[j] + 0.7152 * p[j + 1] + 0.0722 * p[j + 2] > 128 ? 1 : 0; proben++; }
  const dunkel = hell / proben < 0.5, hist = new Uint32Array(256), v = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const j = i * 4, r = p[j], gg = p[j + 1], b = p[j + 2];
    const x = dunkel ? 255 - Math.max(r, gg, b) : Math.min(r, gg, b);
    v[i] = x; hist[x]++;
  }
  let lo = 0, hi = 255, s = 0;
  for (; lo < 255; lo++) { s += hist[lo]; if (s > n * 0.01) break; }
  s = 0; for (; hi > 0; hi--) { s += hist[hi]; if (s > n * 0.01) break; }
  const spanne = Math.max(1, hi - lo);
  for (let i = 0; i < n; i++) { const x = Math.max(0, Math.min(255, Math.round((v[i] - lo) * 255 / spanne))), j = i * 4; p[j] = p[j + 1] = p[j + 2] = x; p[j + 3] = 255; }
  g.putImageData(d, 0, 0);
  return { leinwand: c, oben, dunkel };
}

/* ---------- Prüfsummen gegen doppeltes Einschicken (das Bild selbst wird nicht gespeichert) ---------- */
// Bild-Prüfsumme 16×16 (dHash, 256 Bit): gleich bei derselben Datei, fast gleich, wenn derselbe Screenshot neu gespeichert oder verkleinert wurde
// In Halbierungs-Schritten verkleinern (wie ein Mittelwert über Flächen): Ein direkter Sprung von 1170 auf 17 Pixel nimmt nur einzelne Punkte und
// macht das Ergebnis vom Zufall der Bildgröße abhängig (gemessen: verkleinerte Kopie bis 48 Bit anders, BERICHT.md)
// Totzone 4 (Helligkeit 0–255): auf 42 % verkleinerte Kopien wichen ohne sie bis 56 Bit ab, mit ihr bis 35 (2 und 8 gemessen: schlechter, BERICHT.md)
const TOTZONE = 4;
export function bildPruefsumme(bild, totzone = TOTZONE) {
  const { w: w0, h: h0 } = masse(bild), oben = obenWeg(w0, h0);
  let w = w0, h = h0 - oben, quelle = bild, sx = 0, sy = oben;
  while (w > 34 || h > 32) {
    const w2 = Math.max(17, Math.round(w / 2)), h2 = Math.max(16, Math.round(h / 2));
    const z = document.createElement('canvas'); z.width = w2; z.height = h2;
    const zg = z.getContext('2d'); zg.imageSmoothingEnabled = true; zg.imageSmoothingQuality = 'high';
    zg.drawImage(quelle, sx, sy, w, h, 0, 0, w2, h2);
    quelle = z; sx = 0; sy = 0; w = w2; h = h2;
  }
  const c = document.createElement('canvas'); c.width = 17; c.height = 16;
  const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(quelle, sx, sy, w, h, 0, 0, 17, 16);
  const p = g.getImageData(0, 0, 17, 16).data, grau = (x, y) => { const j = (y * 17 + x) * 4; return 0.299 * p[j] + 0.587 * p[j + 1] + 0.114 * p[j + 2]; };
  let hex = '', nibble = 0, bits = 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    nibble = (nibble << 1) | (grau(x, y) - grau(x + 1, y) > totzone ? 1 : 0); bits++;   // Totzone: in glatten Flächen bleibt das Bit 0, statt vom Bildrauschen zu kippen
    if (bits === 4) { hex += nibble.toString(16); nibble = 0; bits = 0; }
  }
  return hex;
}
// Datei-Prüfsumme: SHA-256, gekürzt auf 128 Bit. Ohne crypto.subtle (sehr altes Handy) ein einfacher Ersatz aus vier FNV-Summen.
async function dateiPruefsumme(datei) {
  const bytes = new Uint8Array(await datei.arrayBuffer());
  try {
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    return Array.from(d.slice(0, 16), (b) => b.toString(16).padStart(2, '0')).join('');
  } catch (e) {
    let aus = '';
    for (const start of [0x811c9dc5, 0x01000193, 0x9e3779b9, 0x7f4a7c15]) {
      let h = start >>> 0;
      for (let i = 0; i < bytes.length; i++) { h ^= bytes[i]; h = Math.imul(h, 0x01000193) >>> 0; }
      aus += h.toString(16).padStart(8, '0');
    }
    return aus;
  }
}

/* ---------- Lesen ---------- */
function zeilenAus(data) {
  const zeilen = [];
  for (const b of (data && data.blocks) || []) for (const pa of b.paragraphs || []) for (const z of pa.lines || []) {
    const woerter = (z.words || []).filter((w) => w && w.text && w.bbox && w.confidence > 15).map((w) => ({ text: w.text, x0: w.bbox.x0, y0: w.bbox.y0, x1: w.bbox.x1, y1: w.bbox.y1 }));
    if (woerter.length) zeilen.push({ woerter });
  }
  return zeilen;
}
const MAX_BYTES = 30 * 1024 * 1024;
// datei: File aus <input type="file">. Antwort: { werte (siehe lauf-text.js, oder null), h, b, dauer } oder { fehler: 'bild' | 'gross' | 'laden' }
export async function lesen(datei, fortschritt, opt = {}) {   // opt.psm: nur für die Messung (werkzeug/messen.html), sonst ['11', '3']
  if (!datei || typeof datei.size !== 'number' || !/^image\//.test(datei.type || 'image/')) return { fehler: 'bild' };
  if (datei.size > MAX_BYTES) return { fehler: 'gross' };
  const start = Date.now();
  let bild;
  try { bild = await bildAus(datei); } catch (e) { return { fehler: 'bild' }; }
  const [h, b] = await Promise.all([dateiPruefsumme(datei), Promise.resolve(bildPruefsumme(bild))]);
  const tb = textBild(bild);
  if (bild.close) try { bild.close(); } catch (e) { /* egal */ }
  let w;
  try { w = await vorbereiten(fortschritt); } catch (e) { return { fehler: 'laden', h, b }; }
  const hoehe = tb.oben ? 0 : tb.leinwand.height;
  // Erst „verstreuter Text“ (Kacheln mit Zahlen), passt Zeit ÷ Distanz nicht zur Pace, ein zweiter Blick als ganzer Block
  let werte = null; const durchgaenge = [];
  for (const psm of Array.isArray(opt.psm) ? opt.psm : ['11', '3']) {
    await w.setParameters({ tessedit_pageseg_mode: psm });
    const r = await w.recognize(tb.leinwand, {}, { text: false, blocks: true });
    const zeilen = zeilenAus(r.data), neu = werteAusText({ zeilen, breite: tb.leinwand.width, hoehe });
    if (opt.mitText) durchgaenge.push({ psm, werte: neu, text: zeilen.map((z) => z.woerter.map((x) => x.text).join(' ')).join('\n') });
    if (neu && (!werte || neu.sicherheit > werte.sicherheit)) werte = neu;
    if (werte && werte.stimmig) break;
  }
  return { werte, h, b, dauer: Date.now() - start, durchgaenge: opt.mitText ? durchgaenge : undefined };
}
