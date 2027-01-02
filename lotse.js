// DK Coach — Coach DK ist auf der Startseite der Scrollbalken (31.12.2026, Devin: „startet ganz oben rechts in der Ecke, und wenn du runtergehst, verfolgt er das … anstatt Scroll Wheel … mit realistischem Speed“).
// Runter: Er kommt den rechten Rand herunter auf dich zu. Hoch: Er dreht um. Schnell gescrollt: Er joggt hinterher. Ziehen: Die Seite scrollt mit. Er steht immer da, wo du auf der Seite bist.
// Antippen: Er hält dir den Menü-Knopf auf der linken Hand hin und erklärt ihn. „Mit mir schreiben“ öffnet den kleinen Chat (lotse-chat.js, lädt erst dann).
// Eigenständig: nur eine Zeile in index.html. Kennt die Startseite von heute (.rg-…) und die neue (.sn-…). Lädt erst, wenn die Seite steht.
import { Figur, lade, ruhig } from './lotse-figur.js';

// Abschnitt, Haltung, Satz (nur, was dort wirklich steht; keine Versprechen)
const TEILE = [
  ['.rg-reise, .sn-held', 'winken', 'Hi, ich bin Coach DK. Scroll, ich lauf mit. Tipp mich an.'],
  ['.sn-uebung', 'knie', 'Kniebeuge. Ich mach mit.'],
  ['.sn-probe, .rg-held', 'stark', 'So zeig ich dir jede Übung.'],
  ['.rg-vorstellung, .sn-ich', 'ruhe', 'Das ist Devin, dein Coach.'],
  ['.rg-login, .sn-login', 'ruhe', 'Code bekommen? Hier geht es rein.'],
  ['.sn-preis', 'ruhe', 'Kostet dich nichts.'],
  ['.rg-vision, .sn-lauf', 'stark', 'Die Vision. Hier will ich mal stehen.'],
  ['.rg-angebot, .sn-angebot', 'ruhe', 'So läuft es ab.'],
  ['.rg-kurse, .sn-kurse', 'ruhe', 'Womit fängst du an?'],
  ['.rg-gym, .sn-gym', 'stark', 'Mein Gym. Schau dich um.'],
  ['.st-fuss, .sn-schluss', 'winken', 'Bereit? Dann starte mit der Analyse.']
];
const MERKER = 'dk_lotse', RUHE_TAGE = 30;
const FUSS = 0.935, HAND = [0.835, 0.2];   // Anteile der Zelle: Standlinie, Knopf auf der linken Hand (aus dem Render-Werkzeug)
const aus = () => { try { return Date.now() - (+localStorage.getItem(MERKER) || 0) < RUHE_TAGE * 864e5; } catch (e) { return false; } };
const el = (t, k, x) => { const e = document.createElement(t); e.className = k; if (x) e.textContent = x; if (t === 'button') e.type = 'button'; return e; };
const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
const KLICKBAR = 'a, button, input, textarea, select, summary, label';

let L = null;
class Lotse {
  constructor() {
    this.el = el('aside', 'lotse'); this.el.setAttribute('aria-label', 'Coach DK');
    this.bahn = el('i', 'lotse-bahn');
    this.koerper = el('div', 'lotse-koerper'); this.menue = el('button', 'lotse-menue'); this.menue.setAttribute('aria-label', 'Menü öffnen'); this.menue.hidden = true;
    this.knopf = el('button', 'lotse-figur'); this.knopf.setAttribute('aria-label', 'Coach DK. Antippen: Menü und Fragen'); this.knopf.setAttribute('aria-expanded', 'false');
    this.bild = el('canvas', ''); this.bild.setAttribute('aria-hidden', 'true');
    this.koerper.append(el('i', 'lotse-schatten'), this.menue, this.bild, this.knopf);
    this.blase = el('div', 'lotse-blase'); this.text = el('span', ''); this.text.setAttribute('role', 'status'); this.reden = el('button', 'lotse-reden', 'Mit mir schreiben'); this.weg = el('button', 'lotse-weg', 'Ausblenden'); this.blase.append(this.text, this.reden, this.weg);
    this.el.append(this.bahn, this.koerper, this.blase); document.body.append(this.el);
    this.f = new Figur(this.bild, true); this.modus = 'bahn'; this.v = 0; this.phase = 0; this.raf = 0; this.letzt = 0; this.gesagt = new Set(); this.teil = null; this.fest = false; this.bewegt = 0; this.sagtY = 0; this.uhren = []; this.zeigt = false;
    const an = (z, art, f, o) => { z.addEventListener(art, f, o); this.ab.push(() => z.removeEventListener(art, f, o)); }; this.ab = [];
    an(window, 'scroll', () => this.beimScroll(), { passive: true }); an(window, 'resize', () => this.masse(true)); if (window.visualViewport) an(visualViewport, 'resize', () => this.masse(true));
    for (const a of ['focusin', 'focusout']) an(document, a, (e) => this.el.classList.toggle('tippt', a === 'focusin' && !!e.target.matches && !this.el.contains(e.target) && e.target.matches('input:not([type=checkbox]):not([type=radio]), textarea, select')));
    an(document, 'keydown', (e) => { if (e.key === 'Escape' && this.modus !== 'bahn') { this.zurueck(); this.knopf.focus({ preventScroll: true }); } });
    an(document, 'pointerdown', (e) => { if (this.modus === 'offen' && !this.el.contains(e.target)) this.zurueck(); });
    this.lauf = (t) => { this.raf = 0; const dt = Math.min(0.05, (t - (this.letzt || t)) / 1000); this.letzt = t; if (this.schritt(dt, t)) this.weiter(); else this.letzt = 0; };
    this.ziehen(an);
    this.weg.addEventListener('click', () => { try { localStorage.setItem(MERKER, String(Date.now())); } catch (e) { /* nur für diesen Besuch */ } beenden(); });
    this.menue.addEventListener('click', () => { const m = window.DKMenue && DKMenue.knopf(); this.zurueck(); if (m) m.click(); });
    this.reden.addEventListener('click', () => this.chatten());
    this.masse(false); this.fussY = this.sollY(); this.lage = this.bahnLage(); this.stelle();
    this.uhr = setInterval(() => { if (document.hidden) return; this.durchlassen(); if (performance.now() - this.bewegt > 260) this.ankommen(); this.weiter(); }, 400);
  }
  async los() { await this.f.setze('ruhe'); if (!this.el.isConnected) return; this.el.classList.add('da'); document.documentElement.classList.add('lotse-da'); this.weiter(); for (const n of ['runter', 'hoch', 'joggen', 'jogghoch', 'halten']) lade('b-' + n).catch(() => {}); this.ankommen(); }
  ende() { cancelAnimationFrame(this.raf); clearInterval(this.uhr); this.uhren.forEach(clearTimeout); clearTimeout(this.zuUhr); this.ab.forEach((f) => f()); if (this.chat) this.chat.ende(); document.documentElement.classList.remove('lotse-da', 'lotse-haelt', 'lotse-chattet'); this.el.remove(); }
  weiter() { if (!this.raf && !document.hidden) this.raf = requestAnimationFrame(this.lauf); }

  // ---------- Maße: Der Weg beginnt oben in der Ecke und endet über dem runden Menü ----------
  masse(neu) {
    this.b = document.documentElement.clientWidth; this.h = window.innerHeight; this.breit = this.b >= 900; const gross = this.breit ? 300 : 232;
    this.H = gross; this.B = gross * 0.75; this.koerper.style.width = this.B + 'px'; this.koerper.style.height = gross + 'px'; this.klein = (this.breit ? 138 : 92) / gross;
    const m = window.DKMenue && DKMenue.knopf(), r = m && m.getBoundingClientRect(); this.unten = (r && r.height && r.top > this.h / 2 ? r.top : this.h - 78) - 10; this.oben = 10 + this.H * this.klein * 0.86 * 0.92;
    this.bahn.style.top = this.oben - 14 + 'px'; this.bahn.style.height = Math.max(0, this.unten - this.oben + 14) + 'px'; this.bahn.style.right = (this.breit ? 26 : 18) + 'px';
    if (neu) { if (ruhig()) this.fussY = this.sollY(); this.weiter(); this.platz(); if (ruhig()) { this.lage = this.zielLage(); this.stelle(); } }
  }
  weite() { return Math.max(1, document.documentElement.scrollHeight - window.innerHeight); }
  sollY() { return this.oben + (this.unten - this.oben) * klemme(window.scrollY / this.weite(), 0, 1); }
  tiefe() { return 0.86 + 0.24 * klemme((this.fussY - this.oben) / Math.max(1, this.unten - this.oben), 0, 1); }   // weiter unten = näher bei dir = etwas größer
  bahnLage() { return { x: this.b - (this.breit ? 27 : 19), y: this.fussY, s: this.klein * this.tiefe() }; }
  zielLage() {
    if (this.modus === 'offen') return { x: this.b - this.B / 2 - (this.breit ? 24 : 8), y: klemme(this.fussY + this.H * 0.3, this.H + 6, this.h - 18), s: 1 };
    if (this.modus === 'chat' && this.chat) { const r = this.chat.kasten(), frei = r.top - (window.visualViewport ? visualViewport.offsetTop : 0), s = klemme((frei - 6) / this.H, 0, this.breit ? 0.62 : 0.66); return { x: r.right - this.B * s * 0.42 - 8, y: r.top + 3, s: s < 0.3 ? 0.001 : s }; }
    return this.bahnLage();
  }
  stelle() { const l = this.lage; this.koerper.style.transform = 'translate3d(' + (l.x - this.B / 2).toFixed(2) + 'px,' + (l.y - this.H * FUSS).toFixed(2) + 'px,0) scale(' + l.s.toFixed(4) + ')'; }

  // ---------- Scrollen und Ziehen ----------
  beimScroll() { this.bewegt = performance.now(); if (!ruhig()) this.el.classList.add('rollt'); if (this.modus === 'offen' && Math.abs(window.scrollY - this.offenY) > 60) this.zurueck(); else if (this.modus === 'bahn' && Math.abs(window.scrollY - this.sagtY) > 320) this.zu(); if (ruhig()) { this.fussY = this.sollY(); if (this.modus === 'bahn') { this.lage = this.bahnLage(); this.stelle(); } } this.weiter(); }
  ziehen(an) {
    let g = null;
    this.knopf.addEventListener('pointerdown', (e) => { if (this.modus !== 'bahn' || e.button) return; g = { y: e.clientY, ab: e.clientY - this.fussY, zog: false }; try { this.knopf.setPointerCapture(e.pointerId); } catch (x) { /* ohne geht es auch */ } });
    this.knopf.addEventListener('pointermove', (e) => { if (!g) return; if (!g.zog && Math.abs(e.clientY - g.y) < 7) return; if (!g.zog) { g.zog = true; this.zieht = true; this.zu(); this.el.classList.add('zieht'); }
      const y = klemme(e.clientY - g.ab, this.oben, this.unten); this.griffY = y; window.scrollTo({ top: (y - this.oben) / Math.max(1, this.unten - this.oben) * this.weite(), behavior: 'instant' }); this.weiter(); });
    const los = () => { if (!g) return; this.zog = g.zog; g = null; this.zieht = false; this.el.classList.remove('zieht'); };
    an(window, 'pointerup', los); an(window, 'pointercancel', los);
    this.knopf.addEventListener('click', () => { if (this.zog) { this.zog = false; return; } if (this.modus === 'bahn') this.oeffne(); else if (this.modus === 'offen') this.zurueck(); });
  }
  // Liegt ein Knopf oder Feld der Seite unter ihm, geht der Tipp dorthin durch
  durchlassen() {
    if (this.modus !== 'bahn' || this.zieht) { this.el.classList.remove('durch'); return; }
    const r = this.knopf.getBoundingClientRect(); let da = false;
    for (const q of [0.15, 0.5, 0.85]) for (const p of [0.12, 0.5]) for (const e of document.elementsFromPoint(Math.min(this.b - 2, r.left + r.width * p), r.top + r.height * q)) { if (this.el.contains(e) || e.closest('.mn')) continue; if (e.closest(KLICKBAR)) da = true; break; }
    this.el.classList.toggle('durch', da);
  }

  // ---------- Bewegung ----------
  // Ein Bild weiter; false = nichts mehr zu tun, dann schläft die Schleife bis zum nächsten Scrollen
  schritt(dt, t) {
    if (!this.f.folge || ruhig()) return false;
    if (t - this.bewegt > 900 && !this.laeuft) this.el.classList.remove('rollt');
    if (this.modus !== 'bahn' || this.kommt) {   // groß werden, zum Chat, zurück an den Rand
      if (this.modus !== 'bahn') this.fussY += (this.sollY() - this.fussY) * Math.min(1, dt * 6);
      const z = this.zielLage(), k = 1 - Math.exp(-dt * 11), l = this.lage; for (const n of ['x', 'y', 's']) l[n] += (z[n] - l[n]) * k;
      if (this.kommt && Math.abs(z.x - l.x) + Math.abs(z.y - l.y) < 0.8) this.kommt = false;
      this.stelle(); this.f.tick(dt); return true;
    }
    const hoehe = this.H * this.lage.s, gehen = hoehe * 0.3, laufen = hoehe * 0.5, ziel = this.zieht ? this.griffY : this.sollY(), d = ziel - this.fussY, weit = Math.abs(d);
    if (this.zieht) { const s = klemme(d, -900 * dt, 900 * dt); this.fussY += s; this.v = s / Math.max(dt, 0.001); this.laeuft = weit > 0.4 || Math.abs(this.v) > 4; }
    else {   // Tempo wie ein Mensch: anlaufen, gehen, bei großem Abstand joggen, rechtzeitig abbremsen
      if (!this.laeuft && weit > 5) this.laeuft = true;
      if (this.laeuft) {
        const max = klemme(weit * 1.5, gehen * 0.8, laufen * (weit > 240 ? 2.7 : 2.05)), brems = Math.sqrt(2 * 150 * weit) + 5, soll = Math.sign(d) * Math.min(max, brems), a = 190 * dt;
        this.v += klemme(soll - this.v, -a, a); const s = this.v * dt;
        if (weit < 0.6 || (Math.sign(s) === Math.sign(d) && Math.abs(s) >= weit)) { this.fussY = ziel; this.v = 0; this.laeuft = false; } else this.fussY += s;
      }
    }
    if (this.laeuft) {
      const v = Math.abs(this.v); this.schnell = this.schnell ? v > gehen * 1.15 : v > gehen * 1.6; this.zeigt = false;
      if (v > 1.5) { const folge = this.v > 0 ? (this.schnell ? 'joggen' : 'runter') : (this.schnell ? 'jogghoch' : 'hoch'); if (this.will !== folge) { this.will = folge; this.f.setze(folge).catch(() => {}); } }
      this.phase += v * dt / (this.schnell ? laufen * klemme(v / (laufen * 2), 1, 1.35) : gehen); this.f.tick(dt, this.f.folge === this.will ? this.phase : null);   // Schritt hängt am Weg: Die Füße rutschen nicht
    } else { if (this.will !== 'ruhe' && !this.zeigt) this.stehen(); this.f.tick(dt); }
    this.lage = this.bahnLage(); this.stelle(); if (this.el.classList.contains('sagt')) this.platz();
    return true;
  }
  stehen() { this.zeigt = false; this.will = 'ruhe'; this.f.setze('ruhe').catch(() => {}); }
  geste(name, mal = 1) { if (ruhig()) return; this.zeigt = true; this.will = name; const nr = this.gesteNr = (this.gesteNr || 0) + 1, aus2 = () => { if (nr === this.gesteNr && this.will === name) { if (this.modus === 'offen') this.halte(); else this.stehen(); } }; this.f.setze(name, { mal, fertig: aus2 }).catch(aus2); this.weiter(); }

  // ---------- Kurzer Satz zum Abschnitt ----------
  abschnitt() { const welt = window.DKWelten && DKWelten.szene(); if (welt) return TEILE.find((t) => welt.matches(t[0])) || null; /* 02.01.2027: ein Bildschirm, eine Welt (welten.js) */
    const y = window.innerHeight * 0.55; let da = null; for (const t of TEILE) for (const e of document.querySelectorAll(t[0])) { if (window.scrollY > window.innerHeight && e.matches('.sn-held')) continue; /* das Titelfoto bleibt hinter allem stehen: begrüßt wird nur oben */ const r = e.getBoundingClientRect(); if (r.height > 20 && r.top <= y && r.bottom >= y) da = t; }
    return window.scrollY >= this.weite() - 60 && window.scrollY > 200 ? TEILE[TEILE.length - 1] : da; }
  ankommen() {
    if (!this.f.folge || this.modus !== 'bahn' || this.laeuft || this.kommt || this.zieht || !this.el.offsetWidth) return;
    if (this.el.classList.contains('sagt') && !this.fest && !this.frei()) this.zu();   // weitergescrollt, jetzt liegt Text darunter
    const t = this.abschnitt(), hier = window.scrollY + '/' + window.innerWidth; if (!t || this.gesagt.has(t) || this.besetzt === hier) return;
    if (this.el.classList.contains('sagt')) { this.zu(); return; }   // erst der alte Satz weg, der neue kommt beim nächsten Takt
    this.text.textContent = t[2]; this.el.classList.remove('fest'); this.platz(); if (!this.frei()) { this.besetzt = hier; return; }   // Text im Weg: Der Satz kommt, sobald Platz ist
    this.gesagt.add(t); this.sage(t[2]); if (t[1] !== 'ruhe') this.geste(t[1], t[1] === 'winken' ? 3 : t[1] === 'knie' ? 2 : 1);
  }
  // Liegt sichtbarer Text, ein Knopf oder ein Feld der Seite unter der Sprechblase? (01.01.2027)
  frei() {
    const b = this.blase.getBoundingClientRect(), g = document.createRange(), gesehen = new Set();
    for (let i = 0; i <= 10; i++) for (let k = 0; k <= 4; k++) {
      const e = document.elementsFromPoint(b.left + 1 + (b.width - 2) * i / 10, b.top + 1 + (b.height - 2) * k / 4).find((n) => !this.el.contains(n));   // nur das Oberste zählt: Das Titelfoto bleibt beim Scrollen hinter den Abschnitten stehen
      if (!e || gesehen.has(e)) continue; gesehen.add(e);
      if (e.closest(KLICKBAR)) return false;
      for (const n of e.childNodes) if (n.nodeType === 3 && n.data.trim()) { g.selectNodeContents(n); for (const q of g.getClientRects()) if (q.left < b.right + 3 && q.right > b.left - 3 && q.top < b.bottom + 3 && q.bottom > b.top - 3) return false; }
    }
    return true;
  }
  sage(text, fest) { clearTimeout(this.zuUhr); this.text.textContent = text; this.sagtY = window.scrollY; this.fest = !!fest; this.el.classList.toggle('fest', !!fest); this.platz(); this.el.classList.add('sagt'); if (!fest) this.zuUhr = setTimeout(() => this.zu(), 4200); }
  // Sprechblase links neben ihm, immer ganz im Bild
  platz() { if (!this.el.classList.contains('sagt') && !this.text.textContent) return; const l = this.modus === 'offen' ? this.zielLage() : this.lage, kb = this.modus === 'offen' ? this.B * 0.4 : this.B * l.s * 0.27, b = this.blase; b.style.maxWidth = Math.min(this.breit ? 300 : 236, l.x - kb - 18) + 'px';
    const h = b.offsetHeight, y = klemme(l.y - this.H * l.s * 0.72 - h * 0.35, 8, this.h - h - 12); b.style.transform = 'translate3d(' + Math.round(l.x - kb - 8 - b.offsetWidth) + 'px,' + Math.round(y) + 'px,0)'; }
  zu() { clearTimeout(this.zuUhr); this.fest = false; this.el.classList.remove('sagt', 'fest'); }

  // ---------- Antippen: Menü-Knopf auf der linken Hand ----------
  halte() { this.will = 'halten'; this.f.setze('halten').catch(() => {}); }
  oeffne() {
    this.modus = 'offen'; this.offenY = window.scrollY; this.laeuft = false; this.v = 0; this.kommt = false; this.zeigt = false; this.knopf.setAttribute('aria-expanded', 'true'); this.halte();
    const m = window.DKMenue && DKMenue.knopf(), z = this.zielLage(), sofort = ruhig();
    if (sofort) { this.lage = z; this.stelle(); }
    this.menue.hidden = !m; if (m) {   // derselbe Knopf wie unten rechts: Er nimmt ihn sich und hält ihn hoch
      const g = m.querySelector('.mn-knopf-grund'), r = m.getBoundingClientRect(), k = g.cloneNode(true); k.className = 'lotse-menue-grund'; k.querySelectorAll('.mn-kreuz').forEach((x) => x.remove()); this.menue.replaceChildren(k);
      this.menue.style.left = this.B * HAND[0] + 'px'; this.menue.style.top = this.H * HAND[1] + 'px';
      if (!sofort && this.menue.animate) { const hx = z.x + this.B * (HAND[0] - 0.5), hy = z.y - this.H * (FUSS - HAND[1]); this.menue.animate([{ translate: (r.left + r.width / 2 - hx) + 'px ' + (r.top + r.height / 2 - hy) + 'px', offset: 0 }, { translate: '0 -14px', offset: 0.75 }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.2,.75,.3,1)' }); }
      document.documentElement.classList.add('lotse-haelt');
    }
    this.sage(m ? 'Drück hier, dann öffnet sich das Menü: App ansehen, 3D-Übung, Analyse und Einloggen.' : 'Hi, ich bin Coach DK. Frag mich etwas.', true); this.weiter();
  }
  zurueck() {
    if (this.modus === 'bahn') return; if (this.chat) { this.chat.ende(); this.chat = null; }
    this.modus = 'bahn'; this.menue.hidden = true; document.documentElement.classList.remove('lotse-haelt', 'lotse-chattet'); this.el.classList.remove('chat'); this.knopf.setAttribute('aria-expanded', 'false'); this.zu(); this.kommt = !ruhig(); this.fussY = this.sollY(); this.stehen();
    if (ruhig()) { this.lage = this.bahnLage(); this.stelle(); } this.bewegt = performance.now(); this.weiter();
  }
  // ---------- Kleiner Chat ----------
  async chatten() {
    this.zu(); this.menue.hidden = true; document.documentElement.classList.remove('lotse-haelt'); document.documentElement.classList.add('lotse-chattet'); this.el.classList.add('chat'); this.modus = 'chat';
    try { const m = await import('./lotse-chat.js'); if (this.modus !== 'chat' || this.chat) return; this.chat = new m.Chat({ halter: this.el, zu: () => { this.zurueck(); this.knopf.focus({ preventScroll: true }); }, weg: () => this.zurueck(), geste: (n, k) => this.geste(n, k) }); this.geste('winken', 2); if (ruhig()) { this.stehen(); this.lage = this.zielLage(); this.stelle(); } this.weiter(); }
    catch (e) { this.zurueck(); this.sage('Der Chat lädt gerade nicht. Versuch es gleich nochmal.'); }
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
