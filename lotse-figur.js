// DK Coach — kleiner Coach DK als fertige Bilder (31.12.2026). Dieselbe Figur wie in den 3D-Übungen, vorher gerendert (start/lotse-*.webp).
// Kein 3D auf dem Handy: startet sofort, ruckelt nicht, braucht kaum Akku. Benutzt vom Raum auf „Heute“ (coach-raum.js) und auf der Startseite (lotse.js).
export const BREIT = 240, HOCH = 320, BILDER = 12;
export const RAUM_MASS = { figur: 1 / 1.36, meter: 0.3352, schaleX: 0.6224, schaleY: 0.6199, boden: 0.8291 };   // Anteile der Raumhöhe (schaleX: der Bildbreite), aus dem Render-Werkzeug
// Bogen, Zeile, Bilder je Sekunde; weich: zwischen den Bildern überblenden (langsame Bewegungen)
export const FOLGEN = {
  vorne: ['gehen', 0, 10], hinten: ['gehen', 1, 10], links: ['gehen', 2, 10], rechts: ['gehen', 3, 10],
  ruhe: ['ruhe', 0, 2.6, true], winken: ['ruhe', 1, 13], stark: ['ruhe', 2, 5, true], muede: ['ruhe', 3, 2.6, true],
  jubel: ['tun', 0, 15], knie: ['tun', 1, 7, true], shake: ['tun', 2, 6, true], glas: ['tun', 3, 6, true], happen: ['tun', 4, 6, true]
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
  constructor(canvas) { this.c = canvas; canvas.width = BREIT; canvas.height = HOCH; this.x = canvas.getContext('2d'); this.folge = null; this.t = 0; this.alt = null; this.blende = 1; this.bild = {}; this.reihe = 0; }
  // Folge wechseln, sobald ihr Bogen da ist (bis dahin läuft die alte weiter). mal: so oft, danach fertig()
  async setze(name, { mal = 0, fertig = null } = {}) {
    const nr = ++this.reihe, f = FOLGEN[name], b = await lade(f[0]);
    if (nr !== this.reihe) return false;
    this.bild[f[0]] = b;
    if (this.folge === name && !mal) return true;
    if (this.folge && !ruhig()) { this.alt = [this.folge, this.t]; this.blende = 0; } else { this.alt = null; this.blende = 1; }   // „Weniger Bewegung“: ohne Überblenden, sonst bliebe die alte Haltung stehen
    this.folge = name; this.t = 0; this.mal = mal; this.fertig = fertig; this.zeichne(); return true;
  }
  // dt in Sekunden; gibt true zurück, wenn neu gezeichnet wurde. phase (0..1) statt Zeit: das Gehen hängt am Weg, so rutschen die Füße nicht
  tick(dt, phase = null) {
    if (!this.folge) return false;
    const vorher = this.t; this.t = phase === null ? this.t + dt * FOLGEN[this.folge][2] : phase * BILDER;
    if (this.mal && this.t >= this.mal * BILDER - 1) { this.t = this.mal * BILDER - 1; const f = this.fertig; this.mal = 0; this.fertig = null; if (f) f(); }
    const blende = this.blende < 1; if (blende) this.blende = Math.min(1, this.blende + dt / 0.15);
    if (!blende && !FOLGEN[this.folge][3] && Math.floor(vorher) === Math.floor(this.t)) return false;
    this.zeichne(); return true;
  }
  zeichne() {
    const x = this.x; x.clearRect(0, 0, BREIT, HOCH);
    if (this.alt && this.blende < 1) { x.globalAlpha = 1 - this.blende; this.einBild(...this.alt); x.globalAlpha = this.blende; }
    this.einBild(this.folge, this.t); x.globalAlpha = 1;
  }
  einBild(name, t) {
    const [bogen, zeile, , weich] = FOLGEN[name], b = this.bild[bogen], x = this.x; if (!b) return;
    const i = ((Math.floor(t) % BILDER) + BILDER) % BILDER, rest = t - Math.floor(t), a = x.globalAlpha;
    x.drawImage(b, i * BREIT, zeile * HOCH, BREIT, HOCH, 0, 0, BREIT, HOCH);
    if (weich && rest > 0.04 && !(this.mal && i === BILDER - 1)) { x.globalAlpha = a * rest; x.drawImage(b, ((i + 1) % BILDER) * BREIT, zeile * HOCH, BREIT, HOCH, 0, 0, BREIT, HOCH); x.globalAlpha = a; }
  }
}
