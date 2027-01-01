// DK Coach — kleiner Coach DK als fertige Bilder (31.12.2026). Dieselbe Figur wie in den 3D-Übungen, vorher gerendert (start/lotse-*.webp).
// Kein 3D auf dem Handy: startet sofort, ruckelt nicht, braucht kaum Akku. Benutzt vom Raum auf „Heute“ (coach-raum.js) und auf der Startseite (lotse.js).
export const RAUM_MASS = { figur: 1 / 1.36, meter: 0.3352, schaleX: 0.6224, schaleY: 0.6199, boden: 0.8291 };   // Anteile der Raumhöhe (schaleX: der Bildbreite), aus dem Render-Werkzeug
// Startseite (31.12.2026, Devin: „startet oben rechts in der Ecke … anstatt Scroll Wheel ist er das und läuft gleichzeitig“): Kamera etwas höher, damit er den Rand herunterkommt.
// Je Bewegung eine Datei start/lotse-b-<name>.webp, sechs Bilder je Reihe: [Breite, Bilder, Bilder je Sekunde, weich, Höhe]
export const BAHN = {
  runter: [116, 16, 16, false, 320], hoch: [112, 16, 16, false, 320], joggen: [120, 14, 20, false, 320], jogghoch: [128, 14, 20, false, 320],
  ruhe: [192, 16, 3.4, true, 480], halten: [260, 12, 3.4, true, 480], winken: [264, 12, 13, false, 480], stark: [244, 10, 5, true, 480], knie: [240, 14, 8, true, 480]
};
// Raum auf „Heute“ und im Menü (31.12.2026, Devin: „Qualität auf dem Handy … ein bisschen verschärfen“, „lebendiger, 3D-formiger“): dort steht er bis zu 480 echte Pixel hoch, darum eigene, größere Bilder.
// Je Bewegung eine Datei start/lotse-g-<name>.webp, sechs Bilder je Reihe: [Breite, Bilder, Bilder je Sekunde, weich]. Geladen wird nur, was er gerade macht
export const G_BREIT = 360, G_HOCH = 480, G_REIHE = 6;
export const GROSS = {
  ruhe: [192, 24, 5.2, true], rechts: [240, 16, 13], links: [240, 16, 13], 'dreh-rechts': [184, 6, 20], 'dreh-links': [200, 6, 20], umsehen: [200, 32, 7, true], strecken: [360, 28, 9, true],
  winken: [264, 12, 13], stark: [248, 12, 5, true], muede: [160, 16, 3.5, true], jubel: [248, 16, 20], knie: [264, 16, 9, true], shake: [184, 14, 7, true], glas: [184, 14, 7, true], happen: [192, 14, 7, true]
};
const LADEN = {};
export function lade(bogen) {
  return LADEN[bogen] || (LADEN[bogen] = new Promise((gut, schlecht) => {
    const b = new Image(); b.decoding = 'async';
    b.onload = () => Promise.race([b.decode ? b.decode().catch(() => {}) : 0, new Promise((w) => setTimeout(w, 500))]).then(() => gut(b));   // höchstens eine halbe Sekunde: Im verdeckten Fenster meldet sich decode() sonst nie
    b.onerror = () => { delete LADEN[bogen]; schlecht(new Error('Bild fehlt: ' + bogen)); };
    b.src = new URL('start/lotse-' + bogen + '.webp', import.meta.url).href;
  }));
}
export const ruhig = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };

export class Figur {
  constructor(canvas, bahn = false) { this.tafel = bahn ? BAHN : GROSS; this.vor = bahn ? 'b-' : 'g-'; this.B = G_BREIT; this.H = G_HOCH; this.c = canvas; canvas.width = this.B; canvas.height = this.H; this.x = canvas.getContext('2d'); this.x.imageSmoothingQuality = 'high'; this.folge = null; this.t = 0; this.alt = null; this.blende = 1; this.bild = {}; this.reihe = 0; }
  // Datei, Zahl der Bilder, Bilder je Sekunde, weich
  art(name) { const g = this.tafel[name]; return [this.vor + name, g[1], g[2], g[3]]; }
  // Folge wechseln, sobald ihr Bogen da ist (bis dahin läuft die alte weiter). mal: so oft, danach fertig()
  async setze(name, { mal = 0, fertig = null, rueck = false } = {}) {   // rueck: rückwärts (aus dem Gehen zurück nach vorn drehen)
    const nr = ++this.reihe, f = this.art(name), b = await lade(f[0]);
    if (nr !== this.reihe) return false;
    this.bild[f[0]] = b;
    if (this.folge === name && !mal) return true;
    if (this.folge && !ruhig()) { this.alt = [this.folge, this.t, this.rueck]; this.blende = 0; } else { this.alt = null; this.blende = 1; }   // „Weniger Bewegung“: ohne Überblenden, sonst bliebe die alte Haltung stehen
    this.folge = name; this.t = 0; this.mal = mal; this.fertig = fertig; this.rueck = rueck; this.zeichne(); return true;
  }
  // dt in Sekunden; gibt true zurück, wenn neu gezeichnet wurde. phase (0..1) statt Zeit: das Gehen hängt am Weg, so rutschen die Füße nicht
  tick(dt, phase = null) {
    if (!this.folge) return false;
    const vorher = this.t, [, n, tempo, weich] = this.art(this.folge); this.t = phase === null ? this.t + dt * tempo : phase * n;
    if (this.mal && this.t >= this.mal * n - 1) { this.t = this.mal * n - 1; const f = this.fertig; this.mal = 0; this.fertig = null; if (f) f(); }
    const blende = this.blende < 1; if (blende) this.blende = Math.min(1, this.blende + dt / 0.15);
    if (!blende && !weich && Math.floor(vorher) === Math.floor(this.t)) return false;
    this.zeichne(); return true;
  }
  zeichne() {
    const x = this.x; x.clearRect(0, 0, this.B, this.H);
    if (this.alt && this.blende < 1) { x.globalAlpha = Math.min(1, 2 - 2 * this.blende); this.einBild(...this.alt); x.globalAlpha = Math.min(1, 2 * this.blende); }   // erst das neue Bild dazu, dann das alte weg: so scheint der Raum nie durch ihn durch
    this.einBild(this.folge, this.t, this.rueck); x.globalAlpha = 1;
  }
  einBild(name, t, rueck) {
    const [bogen, n, , weich] = this.art(name), b = this.bild[bogen], x = this.x; if (!b) return;
    let i = ((Math.floor(t) % n) + n) % n; const rest = t - Math.floor(t), a = x.globalAlpha; if (rueck) i = n - 1 - i;
    const [w, , , , hoch = G_HOCH] = this.tafel[name], s = G_HOCH / hoch, male = (k) => x.drawImage(b, (k % G_REIHE) * w, Math.floor(k / G_REIHE) * hoch, w, hoch, (G_BREIT - w * s) / 2, 0, w * s, G_HOCH);
    male(i);
    if (weich && rest > 0.04 && !(this.mal && i === n - 1)) { x.globalAlpha = a * rest; male((i + 1) % n); x.globalAlpha = a; }
  }
}
