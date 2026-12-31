// DK Coach — Coach DK läuft auf der Startseite mit (31.12.2026, Devin: „ein kleiner Charakter, der in der Webseite steht und dich begleitet, indem du runterscrollst“).
// Runter scrollen: Er kommt auf dich zu. Hoch: Er dreht um. Neuer Abschnitt: Er wechselt die Seite und sagt einen kurzen Satz. Dieselben Bilder wie im Raum (lotse-figur.js).
// Eigenständig: nur eine Zeile in index.html. Kennt die Startseite von heute (.rg-…) und die neue (.sn-…). Lädt erst, wenn die Seite steht. Tippen: Satz und „Ausblenden“.
import { Figur, lade, ruhig } from './lotse-figur.js';

// Abschnitt, Haltung, Satz (nur, was dort wirklich steht; keine Versprechen)
const TEILE = [
  ['.rg-reise, .sn-held', 'winken', 'Hi, ich bin Coach DK. Scroll, ich komm mit.'],
  ['.sn-uebung', 'knie', 'Kniebeuge. Ich mach mit.'],
  ['.sn-probe, .rg-held', 'stark', 'So zeig ich dir jede Übung.'],
  ['.rg-vorstellung, .sn-ich', 'ruhe', 'Das ist Devin, dein Coach.'],
  ['.rg-login, .sn-login', 'ruhe', 'Code bekommen? Hier geht es rein.'],
  ['.rg-vision, .sn-lauf', 'stark', 'Die Vision. Hier will ich mal stehen.'],
  ['.rg-angebot, .sn-angebot', 'ruhe', 'So läuft es ab.'],
  ['.rg-kurse, .sn-kurse', 'ruhe', 'Womit fängst du an?'],
  ['.rg-gym, .sn-gym', 'stark', 'Mein Gym. Schau dich um.'],
  ['.st-fuss, .sn-schluss', 'winken', 'Bereit? Dann starte mit der Analyse.']
];
const MERKER = 'dk_lotse', RUHE_TAGE = 30, DOPPELSCHRITT = 150, TEMPO = 2;   // px Scrollweg je Doppelschritt; höchstens so viele Doppelschritte je Sekunde
const aus = () => { try { return Date.now() - (+localStorage.getItem(MERKER) || 0) < RUHE_TAGE * 864e5; } catch (e) { return false; } };
const el = (t, k, x) => { const e = document.createElement(t); e.className = k; if (x) e.textContent = x; return e; };

let L = null;
class Lotse {
  constructor() {
    this.el = el('aside', 'lotse'); this.el.setAttribute('aria-label', 'Coach DK');
    this.knopf = el('button', 'lotse-figur'); this.knopf.type = 'button'; this.knopf.setAttribute('aria-label', 'Coach DK. Antippen für Tipp und Ausblenden'); this.knopf.setAttribute('aria-expanded', 'false');
    this.bild = el('canvas', ''); this.bild.setAttribute('aria-hidden', 'true'); this.knopf.append(el('i', 'lotse-schatten'), this.bild);
    this.blase = el('div', 'lotse-blase'); this.text = el('span', ''); this.weg = el('button', 'lotse-weg', 'Ausblenden'); this.weg.type = 'button'; this.blase.append(this.text, this.weg);
    this.el.append(this.blase, this.knopf); document.body.append(this.el);
    this.f = new Figur(this.bild); this.y = this.wechselY = window.scrollY; this.offen = 0; this.phase = 0; this.richtung = 1; this.letzteBewegung = 0; this.seite = 'links'; this.x = 0; this.ziel = null; this.teil = null; this.gesagt = new Set(); this.modus = 'ruhe'; this.raf = 0; this.letzt = 0; this.uhren = [];
    this.beimScroll = () => { const y = Math.max(0, window.scrollY), d = y - this.y; this.y = y; if (!d) return; if (Math.abs(d) < 900) { this.offen = Math.min(DOPPELSCHRITT * 1.2, this.offen + Math.abs(d)); this.richtung = d > 0 ? 1 : -1; } this.letzteBewegung = performance.now(); if (this.fest || Math.abs(y - this.sagtY) > 320) this.zu(); this.weiter(); };
    this.beimMass = () => { if (this.breit !== window.innerWidth) { this.breit = window.innerWidth; this.x = this.ort(this.seite); this.ziel = null; this.stelle(); } };
    this.beiFokus = (e) => this.el.classList.toggle('tippt', e.type === 'focusin' && !!e.target.matches && e.target.matches('input:not([type=checkbox]):not([type=radio]), textarea, select'));
    this.lauf = (t) => { this.raf = 0; const dt = Math.min(0.08, (t - (this.letzt || t)) / 1000); this.letzt = t; if (this.schritt(dt, t)) this.weiter(); else this.letzt = 0; };
    this.knopf.addEventListener('click', () => (this.fest ? this.zu() : this.antippen()));
    this.weg.addEventListener('click', () => { try { localStorage.setItem(MERKER, String(Date.now())); } catch (e) { /* nur für diesen Besuch */ } beenden(); });
    this.beiTaste = (e) => { if (e.key === 'Escape' && this.fest) this.zu(); };
    window.addEventListener('scroll', this.beimScroll, { passive: true }); window.addEventListener('resize', this.beimMass); document.addEventListener('focusin', this.beiFokus); document.addEventListener('focusout', this.beiFokus); document.addEventListener('keydown', this.beiTaste);
    this.breit = window.innerWidth; this.x = this.ort('links'); this.stelle();
    this.uhr = setInterval(() => { if (!document.hidden && performance.now() - this.letzteBewegung > 220) this.ankommen(); this.weiter(); }, 400);
  }
  async los() { await this.f.setze('ruhe'); if (!this.el.isConnected) return; this.el.classList.add('da'); this.weiter(); lade('gehen').catch(() => {}); this.ankommen(); }
  ende() { cancelAnimationFrame(this.raf); clearInterval(this.uhr); this.uhren.forEach(clearTimeout); clearTimeout(this.zuUhr); window.removeEventListener('scroll', this.beimScroll); window.removeEventListener('resize', this.beimMass); document.removeEventListener('focusin', this.beiFokus); document.removeEventListener('focusout', this.beiFokus); document.removeEventListener('keydown', this.beiTaste); this.el.remove(); }
  weiter() { if (!this.raf && !document.hidden) this.raf = requestAnimationFrame(this.lauf); }
  stelle() { this.el.style.transform = 'translate3d(' + Math.round(this.x) + 'px,0,0)'; }
  // Wo er stehen darf: links am Rand oder rechts neben dem runden Menü
  ort(seite) { const b = this.el.offsetWidth || 84, w = document.documentElement.clientWidth; return seite === 'links' ? Math.max(4, w * 0.02) : w - b - (w < 700 ? 82 : 104); }
  // Was liegt unter ihm? Knöpfe, Felder und Überschriften sollen frei bleiben
  verdeckt(x) {
    const b = this.el.offsetWidth || 84, h = this.knopf.offsetHeight || 112, unten = window.innerHeight - 10;
    for (const [px, py] of [[.5, .15], [.25, .5], [.75, .5], [.5, .85]]) for (const e of document.elementsFromPoint(x + b * px, unten - h * (1 - py))) {
      if (this.el.contains(e) || e.closest('.mn')) continue;
      if (e.closest('a, button, input, textarea, select, summary, label, h1, h2, canvas')) return true;
      if (e.matches('section, main, body')) break;
    }
    return false;
  }
  abschnitt() { const y = window.innerHeight * 0.55; let da = null; for (const t of TEILE) for (const e of document.querySelectorAll(t[0])) { const r = e.getBoundingClientRect(); if (r.height > 20 && r.top <= y && r.bottom >= y) da = t; }
    const r = document.documentElement; return window.scrollY + window.innerHeight >= r.scrollHeight - 60 && window.scrollY > 200 ? TEILE[TEILE.length - 1] : da; }
  // Die Seite steht: Platz prüfen, bei einem neuen Abschnitt hinübergehen, zeigen, sagen
  ankommen() {
    if (!this.f.folge || this.fest || this.ziel !== null || !this.el.offsetWidth || document.hidden) return;
    if (Math.abs(this.x - this.ort(this.seite)) > 4 && window.innerWidth < 700 && !ruhig()) { this.geheNach(this.seite, null); return; }   // unterwegs angetippt: jetzt weitergehen
    const t = this.abschnitt(), neu = t && !this.gesagt.has(t), hier = this.verdeckt(this.ort(this.seite)), drueben = this.seite === 'links' ? 'rechts' : 'links';
    if (t) this.teil = t;
    const breit = window.innerWidth >= 700, weit = !breit && Math.abs(this.y - this.wechselY) > window.innerHeight * 1.1;   // langer Abschnitt: ab und zu die Seite wechseln
    const wechseln = (hier || weit || (!breit && neu && this.gesagt.size > 0)) && !this.verdeckt(this.ort(drueben));
    this.el.classList.toggle('duckt', hier && !wechseln);
    if (neu && (wechseln || !hier)) this.gesagt.add(t);   // weggeduckt sagt er nichts, dann kommt der Satz beim nächsten Mal
    if (wechseln) this.wechselY = this.y;
    if (wechseln && breit && !ruhig()) {   // breiter Bildschirm: nicht quer durchs Bild laufen, sondern drüben auftauchen
      this.zu(); this.el.classList.add('duckt'); this.seite = drueben;
      this.uhren.push(setTimeout(() => { this.x = this.ort(drueben); this.el.dataset.seite = drueben; this.stelle(); this.el.classList.remove('duckt'); if (neu) this.zeige(t); }, 380)); return;
    }
    if (wechseln && !ruhig()) { this.geheNach(drueben, neu ? t : null); return; }
    if (wechseln) { this.seite = drueben; this.el.dataset.seite = drueben; this.x = this.ort(drueben); this.stelle(); }
    if (neu && !hier) this.zeige(t);
  }
  geheNach(seite, t) { this.zu(); this.f.setze(seite === 'rechts' ? 'rechts' : 'links').then((ok) => { if (!ok) return; this.modus = 'quer'; this.ziel = this.ort(seite); this.seite = seite; this.danach = t; this.weg0 = 0; this.weiter(); }).catch(() => {}); }
  zeige(t) { this.sage(t[2]); if (t[1] !== 'ruhe' && !ruhig()) { this.modus = 'zeigt'; this.f.setze(t[1], { mal: t[1] === 'winken' ? 3 : t[1] === 'knie' ? 2 : 1, fertig: () => this.stehen() }).catch(() => this.stehen()); this.weiter(); } }
  stehen() { this.modus = 'ruhe'; this.f.setze('ruhe').catch(() => {}); }
  sage(text, fest) { clearTimeout(this.zuUhr); this.text.textContent = text; this.sagtY = this.y; this.fest = !!fest; this.el.dataset.seite = this.seite; this.el.classList.add('sagt'); this.el.classList.toggle('fest', !!fest); this.knopf.setAttribute('aria-expanded', String(!!fest)); 
    const b = this.blase; b.style.translate = ''; const l = this.x + b.offsetLeft, w = document.documentElement.clientWidth, v = l < 8 ? 8 - l : l + b.offsetWidth > w - 8 ? w - 8 - l - b.offsetWidth : 0; if (v) b.style.translate = Math.round(v) + 'px 0';   // immer ganz im Bild
    if (!fest) this.zuUhr = setTimeout(() => this.zu(), 4200); }
  antippen() { if (this.ziel !== null) { this.ziel = null; this.danach = null; this.offen = 0; this.stehen(); } this.sage(this.teil ? this.teil[2] : TEILE[0][2], true); }
  zu() { clearTimeout(this.zuUhr); this.fest = false; this.el.classList.remove('sagt', 'fest'); this.knopf.setAttribute('aria-expanded', 'false'); }
  // Ein Bild weiter; false = nichts mehr zu tun, dann schläft die Schleife bis zum nächsten Scrollen
  schritt(dt, t) {
    if (!this.f.folge) return false;
    if (ruhig()) return false;
    const massstab = (this.knopf.offsetHeight || 112) / 2.164;   // px je Meter
    if (this.ziel !== null) {   // quer hinüber: echter Schritt, nichts rutscht
      const r = Math.sign(this.ziel - this.x), s = Math.min(Math.abs(this.ziel - this.x), 1.5 * massstab * dt); this.x += r * s; this.weg0 += s; this.stelle(); this.f.tick(dt, this.weg0 / (1.08 * massstab));
      if (Math.abs(this.ziel - this.x) < 0.5) { this.ziel = null; this.offen = 0; const d = this.danach; this.danach = null; this.modus = 'ruhe'; if (d && this.teil === d) { this.f.setze('ruhe').catch(() => {}); this.zeige(d); } else this.stehen(); }
      return true;
    }
    if (this.offen > 1) {   // mitlaufen: Der Scrollweg wird zum Schritt, das Tempo bleibt menschlich
      const folge = this.richtung > 0 ? 'vorne' : 'hinten';
      if (this.modus !== folge) { this.modus = folge; this.f.setze(folge).catch(() => {}); }
      const s = Math.min(this.offen, Math.max(this.offen * 6 * dt, 30 * dt), DOPPELSCHRITT * TEMPO * dt); this.offen -= s; this.phase += s / DOPPELSCHRITT;
      if (this.f.folge === folge) this.f.tick(dt, this.phase); else this.f.tick(dt);
      return true;
    }
    if (this.modus === 'vorne' || this.modus === 'hinten') { if (t - this.letzteBewegung > 160) this.stehen(); this.f.tick(dt); return true; }
    this.f.tick(dt); return true;
  }
}
function beenden() { if (L) { L.ende(); L = null; } }
// Nur auf der Startseite (body.start), nie in der App, bei der Code-Eingabe oder im Training
function pruefen() {
  const soll = document.body.classList.contains('start') && !!document.querySelector('.rg-reise, .sn') && !aus();
  if (!soll) { beenden(); return; }
  if (L) return;
  L = new Lotse(); L.los().catch(() => beenden());   // Bilder fehlen: dann eben ohne ihn
}
function anfangen() {
  if (navigator.connection && navigator.connection.saveData) return;   // Datensparen: nichts zusätzlich laden
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = new URL('lotse.css', import.meta.url).href; l.onload = () => { pruefen(); let u = 0; const spaeter = () => { clearTimeout(u); u = setTimeout(pruefen, 120); }; new MutationObserver(spaeter).observe(document.body, { attributes: true, attributeFilter: ['class'] }); const a = document.getElementById('ansicht'); if (a) new MutationObserver(spaeter).observe(a, { childList: true }); }; document.head.append(l);
}
const bald = () => setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(anfangen, { timeout: 2500 }) : anfangen()), 900);
if (document.readyState === 'complete') bald(); else window.addEventListener('load', bald, { once: true });
