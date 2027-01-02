// DK Coach — Coach DK im Raum (31.12.2026, Devin: „so dieser Charakter läuft halt im Raum, kannst du draufklicken und dann kommst du in ein Menü … deine Proteine, die musst du füttern“).
// Karte oben auf „Heute“, Menü als Blatt, Flamme oben in der Leiste. Regeln: coach-flamme.js, Bilder: lotse-figur.js. Gespeichert wird nur auf diesem Handy (dk_flamme_…, je Plan).
// Wasser ist derselbe Zähler wie unter „Essen“ (dk_essen_…), Training zählt aus dem Spielstand (spiel.js). Texte kommen nur als textContent in die Seite.
import * as R from './coach-flamme.js';
import { Figur, lade, ruhig, RAUM_MASS as M } from './lotse-figur.js';
import * as Spiel from './spiel.js';
import * as Essen from './essen.js';
import * as Schutz from './schutz.js';

const tage = (n) => n + (n === 1 ? ' Tag' : ' Tage');
let gestaltung = false;
function stil() { if (gestaltung) return; gestaltung = true; const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'coach-raum.css'; document.head.append(l); }

const FLAMME = '<svg viewBox="0 0 24 30" aria-hidden="true"><path class="cr-f1" d="M12.8 1c1 4.600-1.200 7-3.500 9.700C7 13.300 4.500 15.800 4.500 20a7.500 8 0 0 0 15 0c0-3.300-1.400-5.700-3-7.600-.3 1.700-1 2.800-2.300 3.500.8-5.200-.1-11-1.400-14.900z"/><path class="cr-f2" d="M12.300 14.500c.3 2.300-.9 3.400-2 4.700-.8.900-1.400 1.900-1.400 3.200a3.200 3.400 0 0 0 6.400 0c0-1.400-.5-2.500-1.200-3.300-.2.700-.6 1.200-1.100 1.400.2-2.200-.1-4.400-.7-6z"/></svg>';
const ZEICHEN = {
  eiweiss: '<path d="M14.500 4.500a5 5 0 0 1 3.600 8.500c-2.300 2.300-5.500 1.900-7.600 4l-1.300 1.300M14.500 4.500c-3 0-5 2-5.300 4.800-.2 1.900-.7 3-1.900 4.200L6 14.800"/><path d="M6 14.800a1.900 1.900 0 1 0-1.700 3.100 1.900 1.900 0 1 0 3.300 1.700l1.600-1.400"/>',
  wasser: '<path d="M7 4h10l-1.200 16H8.200zM7.600 11h8.800"/>', training: '<path d="M3 10v4M6 7.500v9M18 7.500v9M21 10v4M6 12h12"/>',
  gehen: '<circle cx="13" cy="4.500" r="1.800"/><path d="M12.500 8l-2 5 3 3 .5 5M10.500 13l-3.500 7M12.500 8.500l3 2.500 2.500.5M12 8l-3.500 2-1 3"/>', ruhe: '<path d="M19 14.500A7.500 7.500 0 0 1 9.500 5a7.500 7.500 0 1 0 9.500 9.500z"/>',
  joker: '<path d="M12 3l7 3v5.500c0 4.400-2.900 7.700-7 9.500-4.100-1.800-7-5.100-7-9.500V6z"/><path d="M8.800 12.200l2.300 2.300 4.200-4.600"/>', glocke: '<path d="M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 1.500H5zM10 20.500h4"/>'
};
const zeichen = (h, id) => h('span', { class: 'cr-icon', html: '<svg viewBox="0 0 24 24" aria-hidden="true">' + ZEICHEN[id] + '</svg>' });
const flammeBild = (h, k) => h('span', { class: 'cr-flamme' + (k ? ' ' + k : ''), html: FLAMME });
// Was man wirklich gegessen hat. Eine Portion = eine Handfläche, keine Gramm, keine Kalorien
const EIWEISS = [['Fleisch, Fisch', 'fleisch'], ['Eier', 'ei'], ['Quark, Skyr', 'quark'], ['Bohnen, Tofu', 'tofu'], ['Shake', 'shake']];
const SPEISEN = ['fleisch', 'ei', 'quark', 'tofu', 'shake', 'glas'];   // Reihenfolge im Bild start/lotse-essen.webp
// Was er nach dem Essen sagt (02.01.2027). Nie über Körper, Gewicht oder Kalorien
const DANKE = { fleisch: 'Mmh, genau mein Ding!', ei: 'Ei, ei, ei. Lecker!', quark: 'So schön cremig!', tofu: 'Mmh, das mag ich!', shake: 'Prost! Der war gut.' };
const KRUEMEL = { fleisch: '#d98a3a', ei: '#f4c95a', quark: '#fffdf7', tofu: '#7fb054', shake: '#5cc9c2', glas: '#57b9e6' };
const KUER_NACH = 9;   // Sekunden ohne Tippen, dann macht er etwas (Devin, 02.01.2027: kein Tropfen mehr, dafür Posen, Herumlaufen und Curls)
const KUER = [['seite', 'Side Chest!'], ['laufen', ''], ['stark', 'Double Biceps!'], ['curl', 'Kurz ein paar Curls.'], ['hinten', 'Und von hinten.'], ['essen', ''], ['beine', 'Beine nicht vergessen!']];

/* ---------- Stand ---------- */
let BEISPIEL = null;   // im Beispiel nur für diese Sitzung, nichts gespeichert
const beispielStand = () => { const s = R.neu(), h = R.tagNr(new Date()); s.flamme = 6; s.rekord = 9; s.joker = 2; s.bis = h - 1; for (let i = 1; i < 7; i++) R.tag(s, R.isoVonNr(h - i)).ok = 1; R.tag(s, R.iso(new Date())).p = 1; return { s, ml: 500 }; };
function daten(c) {
  const p = c.plan, jetzt = c.jetzt ? c.jetzt() : new Date(), bsp = p.id === 'beispiel', heute = R.iso(jetzt);
  if (bsp && !BEISPIEL) BEISPIEL = beispielStand();
  const key = R.schluessel(p), vorher = bsp ? null : c.lies(key, null); let s = bsp ? BEISPIEL.s : R.stand(vorher);
  const essenKey = 'dk_essen_' + p.id, essen = bsp ? { tage: {} } : Essen.stand(c.lies(essenKey, null)), spiel = bsp ? null : c.lies(Spiel.SCHLUESSEL, null), liste = spiel && Array.isArray(spiel.einheitenListe) ? spiel.einheitenListe : [];
  const trainiertAm = (k) => { const [j, m, t] = k.split('-').map(Number), a = p.id + '|' + j + '-' + m + '-' + t + '|'; return liste.some((e) => typeof e === 'string' && e.indexOf(a) === 0) || !!(!bsp && c.erledigt && c.erledigt(j + '-' + m + '-' + t)); };   // zu Ende gemacht oder alle Übungen abgehakt, wie auf der Wochen-Karte
  const frei = s.pause !== null || Schutz.checkStand(p) === 'rot', ohneEssen = Schutz.zahlenAus(p) || !p.e, wt = (jetzt.getDay() + 6) % 7;
  const fuer = (k, wochentag, istFrei) => { const t = s.tage[k] || {}, e = essen.tage[k] || {}; return R.aufgaben({ training: c.trainingstag(wochentag), trainiert: trainiertAm(k), frei: istFrei, bewegt: !!t.b, ml: bsp ? BEISPIEL.ml : e.w || 0, portionen: (t.p || 0) + R.portionenAus(e.e), ohneEssen }); };
  // Ohne Ernährungsteil im Plan (p.e) fragt er nie nach Essen. In der Pause steht die Flamme still: Nur was vorher schon geschafft war, bleibt geschafft
  const auf = fuer(heute, wt, frei), ok = s.pause !== null ? !!(s.tage[heute] && s.tage[heute].ok) : R.geschafft(auf);
  const warOk = bsp ? null : (k) => { const [j, m, t] = k.split('-').map(Number); return !(s.tage[k] && s.tage[k].frei) && R.geschafft(fuer(k, (new Date(j, m - 1, t).getDay() + 6) % 7, false)); };
  const r = R.rechne(s, jetzt, ok, warOk), t = R.tag(r.stand, heute); s = r.stand; t.ok = ok ? 1 : 0; t.frei = frei ? 1 : 0;
  if (bsp) BEISPIEL.s = s; else { const leer = vorher === null && !s.flamme && s.pause === null && !s.melden && !Object.values(s.tage).some((x) => x.p || x.b || x.ok); if (!leer && JSON.stringify(vorher) !== JSON.stringify(s)) c.schreib(key, s); }   // nichts zu merken: nichts anlegen
  if ((r.neu.aus || r.neu.joker) && !frei) NEUES = { plan: p.id, tag: heute, was: r.neu };
  const neu = NEUES && NEUES.plan === p.id && NEUES.tag === heute && !auf.some((a) => a.wert > 0 && a.art !== 'ruhe') ? NEUES.was : null;   // die Nachricht bleibt, bis man das Erste getan hat
  const lage = R.lage(r.flamme, ok, frei, jetzt), rest = R.restText(R.restMs(jetzt)), bew = auf.find((a) => a.id === 'bewegung');
  return { c, p, s, t, key, ohneEssen, bsp, jetzt, heute, auf, ok, frei, flamme: r.flamme, lage, rest, essen, essenKey, fertig: auf.filter((a) => a.fertig).length, ml: bsp ? BEISPIEL.ml : (essen.tage[heute] || {}).w || 0,
    haltung: R.haltung(auf, lage, jetzt.getHours(), frei),
    spruch: R.spruch({ name: bsp ? '' : c.name, stunde: jetzt.getHours(), liste: auf, lage, rest, neu, training: bew.art === 'training', trainiert: bew.fertig, frei }) };
}
let NEUES = null;
const sichern = (d) => { if (!d.bsp) d.c.schreib(d.key, d.s); };
const flammeText = (d) => !d.flamme ? 'Flamme ist aus' : d.lage === 'sicher' ? (d.frei ? 'Pause, Flamme wartet' : 'Heute sicher') : 'Noch ' + d.rest;

/* ---------- Der Raum: Bild, Flamme in der Schale, Figur ---------- */
class Raum {
  constructor(h, tippen) {
    this.leinwand = h('canvas', { class: 'cr-figur', 'aria-hidden': 'true' }); this.schatten = h('i', { class: 'cr-schatten', 'aria-hidden': 'true' }); this.feuer = h('span', { class: 'cr-feuer', 'aria-hidden': 'true', html: FLAMME });
    this.el = h(tippen ? 'button' : 'div', { class: 'cr-raum', type: tippen ? 'button' : null, onclick: tippen || null }, h('i', { class: 'cr-schein', 'aria-hidden': 'true' }), this.feuer, this.schatten, this.leinwand);
    this.f = new Figur(this.leinwand); this.x = -0.15; this.z = 0; this.ziel = null; this.weg = 0; this.haltung = 'ruhe'; this.beschaeftigt = false; this.warte = 3; this.sichtbar = true; this.letzt = 0; this.raf = 0;
    this.lauf = (t) => { this.raf = 0; if (!this.el.isConnected) { this.halt(); return; } this.schritt(Math.min(0.1, (t - (this.letzt || t)) / 1000)); this.letzt = t; this.weiter(); };
    this.seh = typeof IntersectionObserver === 'function' ? new IntersectionObserver((e) => { this.sichtbar = e[e.length - 1].isIntersecting; this.weiter(); }) : null;
    this.beiSicht = () => this.weiter();
  }
  los() { if (this.seh) this.seh.observe(this.el); document.addEventListener('visibilitychange', this.beiSicht); this.stelle(); this.f.setze(this.haltung === 'muede' ? 'muede' : 'ruhe').then(() => { this.el.classList.add('da'); this.weiter(); }).catch(() => { this.el.classList.add('ohne'); }); return this; }
  halt() { cancelAnimationFrame(this.raf); this.raf = 0; if (this.seh) this.seh.disconnect(); document.removeEventListener('visibilitychange', this.beiSicht); }
  weiter() { if (!this.raf && this.sichtbar && !this.pausiert && !document.hidden && !ruhig()) { this.raf = requestAnimationFrame(this.lauf); } else if (!this.sichtbar || document.hidden) this.letzt = 0; }
  setze(d) {
    this.el.dataset.lage = d.lage; const neu = d.haltung === 'muede' ? 'muede' : 'ruhe', anders = neu !== this.haltung; this.haltung = neu; this.stolz = d.haltung === 'stark';
    if (anders && !this.beschaeftigt && this.ziel === null && this.f.folge) this.f.setze(neu).catch(() => {});
  }
  // x: Meter zur Seite, z: Meter nach vorn. Weiter vorn ist er größer und steht tiefer im Bild (Kamera 7,7 m weg, 1,6 m hoch, wie im Render-Werkzeug)
  stelle() { const g = 7.7 / (7.7 - this.z), s = this.el.style; s.setProperty('--x', (this.x * g).toFixed(4)); s.setProperty('--g', g.toFixed(4)); s.setProperty('--y', (0.078 * this.z * g).toFixed(4)); }
  // Vor dem Gehen dreht er sich um, danach wieder nach vorn
  geheZu(x, z) {
    const seite = x > this.x ? 'rechts' : 'links'; this.beschaeftigt = true;
    Promise.all([lade('g-' + seite), this.f.setze('dreh-' + seite, { mal: 1, fertig: () => { this.beschaeftigt = false; this.f.setze(seite).then((ok) => { if (ok && !this.beschaeftigt) { this.ziel = x; this.weg = 0; this.von = [this.x, this.z, z]; this.seite = seite; } }).catch(() => {}); } })]).catch(() => { this.beschaeftigt = false; });
  }
  angekommen() { this.ziel = null; this.warte = 1.4 + Math.random() * 2.4; this.beschaeftigt = true; const z = () => { this.beschaeftigt = false; this.f.setze(this.haltung).catch(() => {}); }; this.f.setze('dreh-' + this.seite, { mal: 1, rueck: true, fertig: z }).catch(z); }
  // Einmal etwas vormachen (trinken, essen, jubeln), dann wieder ruhig stehen
  async spiele(name, mal = 1) {
    this.ziel = null; this.beschaeftigt = true; const zurueck = () => { this.beschaeftigt = false; this.warte = 1.4 + Math.random() * 2.2; this.f.setze(this.haltung).catch(() => {}); };
    try { if (ruhig()) { await this.f.setze(name); this.f.t = Math.round(this.f.art(name)[1] * 0.42); this.f.zeichne(); setTimeout(zurueck, 1100); return; } await this.f.setze(name, { mal, fertig: zurueck }); this.weiter(); } catch (e) { zurueck(); }
  }
  schritt(dt) {
    if (this.ziel !== null && !this.beschaeftigt) {   // gehen: 0,63 m je Doppelschritt (kurze Beine, 02.01.2027), darum rutschen die Füße nicht
      const [x0, z0, z1] = this.von, ganz = Math.hypot(this.ziel - x0, z1 - z0) || 1, s = 0.5 * dt; this.weg += s; const u = Math.min(1, this.weg / ganz); this.x = x0 + (this.ziel - x0) * u; this.z = z0 + (z1 - z0) * u; this.stelle(); this.f.tick(dt, this.weg / 0.628);
      if (u >= 1) this.angekommen();
      return;
    }
    this.f.tick(dt);
    if (this.beschaeftigt || this.haltung === 'muede') return;
    this.warte -= dt; if (this.warte > 0) return;
    this.warte = 6; const w = Math.random();
    // Meistens geht er ein Stück, dazwischen schaut er sich um, streckt sich, winkt oder zeigt die Arme
    if (this.stolz && w < 0.25) { this.spiele('stark', 2); return; }
    if (w > 0.6) { this.spiele(w > 0.93 ? 'winken' : w > 0.76 ? 'umsehen' : 'strecken', w > 0.93 ? 2 : 1); return; }
    const orte = [-0.95, -0.5, -0.1, 0.36].filter((x) => Math.abs(x - this.x) > 0.35), x = orte[Math.floor(Math.random() * orte.length)]; this.geheZu(x, x > 0.2 ? 0.25 + Math.random() * 0.2 : Math.random() * 0.45);   // rechts bleibt er vor der Feuerschale
  }
}

/* ---------- Karte oben auf „Heute“ ---------- */
let KARTE = null, C = null, GEGRUESST = false, LETZTES_X = null;
export function karte(c) {
  try {
    stil(); C = c;
    if (KARTE) { LETZTES_X = KARTE.raum.x; KARTE.raum.halt(); }
    const h = c.h, oeffnen = () => menue(c), raum = new Raum(h, oeffnen), text = h('b', { class: 'cr-spruch' }), unter = h('small'), knopf = h('button', { class: 'knopf haupt klein cr-knopf', type: 'button', onclick: oeffnen });
    const punkte = h('span', { class: 'cr-punkte', 'aria-hidden': 'true' });
    const el = h('section', { class: 'cr-karte', 'aria-label': 'Coach DK' }, raum.el, h('div', { class: 'cr-fuss' }, h('div', { class: 'cr-worte' }, text, h('span', { class: 'cr-zeile' }, punkte, unter)), knopf));
    if (LETZTES_X !== null) raum.x = LETZTES_X;
    KARTE = { el, raum, male() {
      const d = daten(c); raum.setze(d); el.dataset.lage = d.lage; if (text.textContent !== d.spruch) text.textContent = d.spruch;
      punkte.replaceChildren(...d.auf.map((a) => h('i', { class: a.fertig ? 'voll' : '' }))); unter.textContent = d.fertig + ' von ' + d.auf.length + ' heute';
      knopf.textContent = d.fertig === d.auf.length ? 'Ansehen' : d.ohneEssen ? 'Öffnen' : 'Füttern'; raum.el.setAttribute('aria-label', 'Coach DK öffnen. ' + d.spruch); return d;
    } };
    KARTE.male(); requestAnimationFrame(() => { raum.los(); if (!GEGRUESST) { GEGRUESST = true; setTimeout(() => { if (raum.el.isConnected && raum.haltung !== 'muede' && !raum.beschaeftigt) raum.spiele('winken', 3); }, 900); } });
    setTimeout(() => { if (raum.el.isConnected && !ruhig()) for (const b of ['g-dreh-links', 'g-links', 'g-dreh-rechts', 'g-rechts']) lade(b).catch(() => {}); }, 1200);
    return el;
  } catch (e) { console.warn('Raum', e); return null; }   // „Heute“ geht immer auf
}

/* ---------- Kompakte Karte (02.01.2027, Umbau Kundenbereich): Coach DK als kleine Tagesaufgabe unter START statt großer Bühne davor. Gleiche Daten, gleiches Menü, eine ruhige Figur ---------- */
export function kompakt(c) {
  try {
    stil(); C = c; if (KARTE) KARTE.raum.halt();
    const h = c.h, leinwand = h('canvas', { class: 'kd-gesicht', width: '216', height: '216' }), f = new Figur(document.createElement('canvas')), titel = h('b', { class: 'kd-spruch' }), unter = h('small'), knopf = h('button', { class: 'knopf klein kd-coach-knopf', type: 'button', onclick: () => menue(c) });
    const el = h('section', { class: 'kd-coach', 'aria-label': 'Coach DK' }, h('button', { class: 'kd-coach-bild', type: 'button', 'aria-label': 'Coach DK öffnen', onclick: () => menue(c) }, leinwand), h('div', { class: 'kd-coach-text' }, titel, unter), knopf);
    let haltung = '';
    const raum = { x: 0, el, halt() {}, weiter() {}, letzt: 0, pausiert: false };   // die große Bühne gibt es hier nicht; das Menü fragt nur, ob sie ruht
    KARTE = { el, raum, male() {
      const d = daten(c), neu = d.haltung === 'muede' ? 'muede' : 'ruhe'; titel.textContent = d.spruch; unter.textContent = d.fertig + ' von ' + d.auf.length + ' Aufgaben heute';
      knopf.textContent = d.fertig === d.auf.length ? 'Ansehen' : d.ohneEssen ? 'Öffnen' : 'Füttern'; el.dataset.lage = d.lage;
      if (neu !== haltung) { haltung = neu; f.setze(neu).then(() => { f.zeichne(); const x = leinwand.getContext('2d'); x.imageSmoothingQuality = 'high'; x.clearRect(0, 0, 216, 216); x.drawImage(f.c, 104, 100, 152, 152, 0, 0, 216, 216); el.classList.add('da'); }).catch(() => el.classList.add('ohne')); }
      return d;
    } };
    KARTE.male();
    return el;
  } catch (e) { console.warn('Coach-Karte', e); return null; }
}

/* ---------- Flamme oben in der Leiste: auf jeder Seite der App ---------- */
let CHIP = null;
export function leiste(c) {
  try {
    const platz = document.querySelector('.kopf-innen'); if (!platz) return;
    if (!c || !c.plan) { C = null; if (CHIP) CHIP.remove(); CHIP = null; planeMeldung(); return; }
    stil(); C = c;
    if (!CHIP) { CHIP = c.h('button', { class: 'cr-chip', type: 'button', onclick: () => { if (C && !document.querySelector('.blatt.offen')) menue(C); } }); }
    if (!CHIP.isConnected) platz.insertBefore(CHIP, platz.querySelector('#wer'));
    maleChip(daten(c)); planeMeldung();
  } catch (e) { console.warn('Flamme', e); }
}
function maleChip(d) {
  if (!CHIP) return; const h = d.c.h, eilig = d.lage === 'knapp' || d.lage === 'dringend', kurz = d.rest.replace(' Stunden', ' Std.').replace(' Stunde', ' Std.').replace(' Minuten', ' Min.').replace(' Minute', ' Min.');
  CHIP.dataset.lage = d.lage; CHIP.setAttribute('aria-label', d.flamme ? 'Deine Flamme: ' + tage(d.flamme) + '. ' + flammeText(d) + '. Öffnen' : 'Deine Flamme ist aus. Öffnen');
  CHIP.replaceChildren(flammeBild(h, d.flamme ? '' : 'aus'), h('b', { text: String(d.flamme) }), eilig ? h('small', { text: kurz }) : '');
}
// Alles, was offen ist, auf den neuesten Stand bringen (nach dem Füttern, jede Minute, nach Mitternacht)
let TAG = null;
export function frisch() {
  if (!C || !C.plan) return;
  try { const d = daten(C); maleChip(d); if (KARTE && KARTE.el.isConnected) KARTE.male(); if (BLATT && BLATT.el.isConnected && TAG && TAG !== d.heute) BLATT.male(); TAG = d.heute; planeMeldung(); } catch (e) { console.warn('Flamme', e); }
}
setInterval(() => { if (!document.hidden) frisch(); }, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) frisch(); });

/* ---------- Erinnerung ----------
   Ehrlich: Ohne Push-Server kommt sie nur, solange die App im Hintergrund noch offen ist. Ist sie ganz zu, kann eine Web-App sich nicht selbst melden. */
let WECKER = 0;
const kannMelden = () => typeof Notification === 'function';
function planeMeldung() {
  clearTimeout(WECKER); WECKER = 0; if (!C || !C.plan || C.plan.id === 'beispiel' || !kannMelden() || Notification.permission !== 'granted') return;
  const d = daten(C), um = R.meldenUm(d.s, d.flamme, d.ok, d.frei, d.jetzt); if (um === null) return;
  WECKER = setTimeout(melde, Math.min(2147483000, Math.max(0, um - d.jetzt.getTime())));
}
async function melde() {
  if (!C || !C.plan) return; const d = daten(C), um = R.meldenUm(d.s, d.flamme, d.ok, d.frei, d.jetzt); if (um === null) return;
  if (um > d.jetzt.getTime() + 2000) { planeMeldung(); return; }   // Das Handy hat geschlafen, es ist schon der nächste Tag: neu stellen statt morgens melden
  d.s.gemeldet = d.heute; sichern(d);
  if (!document.hidden) return;   // wer gerade in der App ist, sieht es oben in der Leiste, das zählt als erinnert
  const titel = 'Deine Flamme geht in ' + d.rest + ' aus', o = { body: d.ohneEssen ? 'Kurz reinschauen, dann bleibt sie an.' : 'Kurz füttern, dann bleibt sie an.', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'dk-flamme', lang: 'de' };
  try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) await reg.showNotification(titel, o); else new Notification(titel, o); } catch (e) { console.warn('Meldung', e); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) planeMeldung(); });

/* ---------- Menü ---------- */
let BLATT = null;
export function menue(c) {
  stil(); const h = c.h, teile = h('div', { class: 'cr-teile' }), sag = h('p', { class: 'cr-sag', role: 'status' }), werte = h('div', { class: 'cr-werte' });
  const buehne = h('div', { class: 'cr-buehne' }), wurzel = h('div', { class: 'cr-menue' }, buehne, teile), figur = status3d(c, h, wurzel, { fuettern: (art) => (art === 'glas' ? wasser(1) : eiweiss(1, art)), sage: (t) => { gesagt = t; sag.textContent = t; } });
  let raum = null;   // ohne 3D (altes Gerät, Laden klappt nicht): der Raum wie auf „Heute“
  const mitRaum = () => { raum = new Raum(h, null); buehne.classList.remove('cr-status'); buehne.replaceChildren(raum.el, sag); if (d) raum.setze(d); if (wurzel.isConnected) raum.los(); };
  if (figur) { buehne.classList.add('cr-status'); buehne.append(figur.el, h('div', { class: 'cr-neben' }, sag, werte)); figur.beiFehler = mitRaum; }
  let d = null, gesagt = '', geaendert = false;
  const male = () => {
    if (figur && figur.zieht) { figur.danach = male; return; }   // nichts unter dem Finger austauschen
    d = daten(c); if (raum) raum.setze(d); else if (figur) figur.setze(d); wurzel.dataset.lage = d.lage; werte.replaceChildren(...kurzwerte()); const t = gesagt || d.spruch; if (sag.textContent !== t) sag.textContent = t;
    const k = teile.contains(document.activeElement) ? document.activeElement.getAttribute('data-k') : null;
    teile.replaceChildren(...[...d.auf.map(zeile), flammenBlock(), pausenBlock(), erinnerung(), wieBlock()].filter(Boolean));
    if (k) { const z = teile.querySelector('[data-k="' + k + '"]:not([disabled])') || teile.querySelector('[data-k="' + k.split('-')[0] + '"]:not([disabled])') || teile.querySelector('[data-k="' + k.split('-')[0] + '-weg"]:not([disabled])'); if (z) try { z.focus({ preventScroll: true }); } catch (e) { /* nichts */ } }
  };
  // Vor jeder Änderung frisch lesen: Unter „Essen“, in einem zweiten Fenster oder durch die Erinnerung kann sich etwas getan haben
  let davor = { fertig: 0, ok: false };
  const lesen = () => { d = daten(c); davor = { fertig: d.fertig, ok: d.ok }; };
  // Nach jeder Änderung: speichern, zeichnen, reagieren
  const getan = (folge, worte) => {
    const { fertig: vorher, ok: okVorher } = davor; geaendert = true; sichern(d); gesagt = ''; male(); const alles = d.fertig === d.auf.length && vorher < d.fertig, sicher = d.ok && !okVorher;
    if (folge) { gesagt = alles ? 'Alles geschafft. Starker Tag!' : sicher ? 'Geschafft. ' + tage(d.flamme) + ' am Stück.' : worte; sag.textContent = gesagt; const danach = alles || sicher ? (alles ? 'jubel' : 'stark') : null; if (raum) { raum.spiele(SPEISEN.includes(folge) && folge !== 'glas' && folge !== 'shake' ? 'happen' : folge); if (danach) setTimeout(() => { if (raum.el.isConnected) raum.spiele(danach, 2); }, ruhig() ? 1300 : 2300); } else if (figur) figur.spiele(folge, danach);
      try { if (window.DKGefuehl) window.DKGefuehl.spiel(alles || sicher ? 'aufstieg' : 'haken'); } catch (e) { /* Ton ist Beiwerk */ } }
    frisch();
  };
  const wasser = (n) => { lesen(); const ml = Math.max(0, Math.min(10000, d.ml + n * R.GLAS)); if (d.bsp) BEISPIEL.ml = ml; else { const t = d.essen.tage[d.heute] || (d.essen.tage[d.heute] = { e: [], w: 0, hk: [] }); t.w = ml; c.schreib(d.essenKey, d.essen); } getan(n > 0 ? 'glas' : null, 'Ah, das tut gut.'); };
  const eiweiss = (n, folge) => { lesen(); d.t.p = Math.max(0, Math.min(9, d.t.p + n)); getan(n > 0 ? folge : null, DANKE[folge] || 'Lecker, danke!'); };
  const bewegt = (an) => { lesen(); d.t.b = an ? 1 : 0; getan(an ? 'knie' : null, 'Schön, wir bleiben in Bewegung.'); };
  const pause = (an) => { lesen(); d.s.pause = an ? R.tagNr(d.jetzt) : null; if (!an) d.t.frei = 0; getan(null); };
  const balken = (a) => h('span', { class: 'cr-balken', 'aria-hidden': 'true' }, Array.from({ length: a.ziel }, (_, i) => h('i', { class: i < a.wert ? 'voll' : '' })));
  const kopfzeile = (a, icon, unter, ...knoepfe) => h('div', { class: 'cr-kopfzeile' }, zeichen(h, icon), h('div', { class: 'cr-name' }, h('b', { text: a.name }), h('small', { text: unter })), ...knoepfe);
  const minus = (k, name, aus, tun) => h('button', { class: 'cr-rund', type: 'button', 'data-k': k + '-weg', 'aria-label': name, disabled: aus || null, onclick: tun, text: '−' });
  const speise = (name, art, k, tun) => h('button', { class: 'cr-speise', type: 'button', 'data-k': k, 'data-art': art, onclick: (e) => { if (figur && !raum) figur.gib(e.currentTarget, art); else tun(); } }, speiseBild(h, art), h('span', { text: name }));
  // Rechts neben ihm: Flamme und die drei Aufgaben auf einen Blick
  const kurzwerte = () => [h('div', { class: 'cr-kurzflamme' }, flammeBild(h, 'gross' + (d.flamme ? '' : ' aus')), h('div', { class: 'cr-wert' }, h('b', { text: d.flamme ? tage(d.flamme) : 'Noch aus' }), h('small', { text: d.flamme ? flammeText(d) : 'Schaff ' + R.noetig(d.auf) + ' von ' + d.auf.length }))),
    h('ul', { class: 'cr-kurz' }, d.auf.map((a) => h('li', { class: a.fertig ? 'fertig' : '' }, h('span', { class: 'cr-kurzname' }, h('b', { text: a.name }), h('span', { text: a.fertig ? '✓' : a.ziel > 1 ? a.wert + ' von ' + a.ziel : 'offen' })), balken(a))))];
  function zeile(a) {
    const art = a.art || a.id, cl = 'cr-aufgabe' + (a.fertig ? ' fertig' : '');
    if (a.id === 'eiweiss') return h('section', { class: cl, 'aria-label': 'Eiweiß füttern' },
      kopfzeile(a, 'eiweiss', a.wert + ' von ' + a.ziel + ' Portionen', minus('eiweiss', 'Eine Portion weniger', d.t.p <= 0, () => eiweiss(-1))), balken(a),
      a.fertig ? null : [h('p', { class: 'cr-frage', text: figur && !raum ? 'Was hast du gegessen? Zieh es ihm zum Mund.' : 'Was hast du gegessen?' }), h('div', { class: 'cr-wahl' }, EIWEISS.map(([n, f], i) => speise(n, f, i ? 'eiweiss-' + i : 'eiweiss', () => eiweiss(1, f)))), h('p', { class: 'cr-klein', text: 'Eine Portion ist so groß wie deine Handfläche. Erst selbst essen, dann füttern.' })]);
    if (a.id === 'wasser') return h('section', { class: cl, 'aria-label': 'Wasser' }, kopfzeile(a, 'wasser', a.wert + ' von ' + a.ziel, minus('wasser', 'Ein Glas weniger', d.ml <= 0, () => wasser(-1)), h('button', { class: 'cr-plus cr-glas', type: 'button', 'data-k': 'wasser', 'data-art': 'glas', 'aria-label': 'Ein Glas getrunken', onclick: (e) => { if (figur && !raum) figur.gib(e.currentTarget, 'glas'); else wasser(1); } }, speiseBild(h, 'glas'), h('span', { text: '+ Glas' }))), balken(a));
    const unter = { ruhe: 'Heute zählt Erholung', training: a.fertig ? 'Geschafft' : 'Zählt von selbst, wenn du es beendest', gehen: 'Ruhetag: locker reicht' }[art];
    return h('section', { class: cl, 'aria-label': a.name }, kopfzeile(a, art, unter, art === 'ruhe' || (a.fertig && !d.t.b) ? h('span', { class: 'cr-haken', role: 'img', 'aria-label': 'Erledigt', text: '✓' })
      : art === 'training' ? h('button', { class: 'cr-plus', type: 'button', 'data-k': 'bewegung', onclick: () => { c.blattZu(); setTimeout(() => c.zumTraining(), 60); }, text: 'Los' })
      : a.fertig ? h('button', { class: 'cr-haken', type: 'button', 'data-k': 'bewegung', 'aria-label': 'Erledigt. Antippen nimmt es zurück', onclick: () => bewegt(false), text: '✓' })
      : h('button', { class: 'cr-plus', type: 'button', 'data-k': 'bewegung', onclick: () => bewegt(true), text: 'Gemacht' })));
  }
  function flammenBlock() {
    const nr = R.tagNr(d.jetzt), woche = Array.from({ length: 7 }, (_, i) => { const n = nr - 6 + i, k = R.isoVonNr(n), t = d.s.tage[k], heute = i === 6; return { name: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][new Date(n * 864e5).getUTCDay()], art: t && t.ok ? 'ok' : t && t.frei ? 'frei' : heute ? 'heute' : 'nix', heute }; });
    const wort = { ok: 'geschafft', frei: 'Pause', heute: 'noch offen', nix: 'nicht gezählt' };
    return h('section', { class: 'cr-stand', 'aria-label': 'Deine Flamme' },
      h('div', { class: 'cr-reihe' }, figur && !raum ? h('div', { class: 'cr-name' }, h('b', { text: 'Deine Woche' }), h('small', { text: d.s.joker + (d.s.joker === 1 ? ' Joker rettet' : ' Joker retten') + ' deine Flamme' })) : [flammeBild(h, 'gross' + (d.flamme ? '' : ' aus')), h('div', { class: 'cr-wert' }, h('b', { text: d.flamme ? tage(d.flamme) : 'Noch aus' }), h('small', { text: d.flamme ? flammeText(d) : 'Schaff ' + R.noetig(d.auf) + ' von ' + d.auf.length + ', dann brennt sie' }))],
        h('span', { class: 'cr-joker', role: 'img', 'aria-label': d.s.joker + ' von ' + R.JOKER_MAX + ' Jokern' }, [0, 1, 2].map((i) => h('i', { class: i < d.s.joker ? 'da' : '' }, zeichen(h, 'joker'))))),
      h('ol', { class: 'cr-woche' }, woche.map((x) => h('li', { class: x.art + (x.heute ? ' jetzt' : ''), 'aria-label': x.name + ': ' + wort[x.art] }, h('i', { 'aria-hidden': 'true' }), h('span', { 'aria-hidden': 'true', text: x.heute ? 'Heute' : x.name })))));
  }
  function pausenBlock() {
    const an = d.s.pause !== null; if (d.frei && !an) return null;   // der Tages-Check hat das Training heute gesperrt
    return h('section', { class: 'cr-aufgabe', 'aria-label': 'Pause' }, h('div', { class: 'cr-kopfzeile' }, zeichen(h, 'ruhe'), h('div', { class: 'cr-name' }, h('b', { text: an ? 'Pause läuft' : 'Krank oder im Urlaub?' }), h('small', { text: an ? 'Die Flamme wartet, bis du zurück bist' : 'Die Flamme wartet auf dich' })),
      h('button', { class: an ? 'cr-plus' : 'cr-leise', type: 'button', 'data-k': 'pause', onclick: () => pause(!an), text: an ? 'Bin zurück' : 'Pause' })));
  }
  function wieBlock() {
    const n = R.noetig(d.auf) + ' von ' + d.auf.length;
    return h('details', { class: 'cr-wie' }, h('summary', { text: 'So bleibt die Flamme an' }), h('ul', null, ['Schaff jeden Tag ' + n + ' Aufgaben. Um Mitternacht wird gezählt.', 'An Ruhetagen reicht ein Spaziergang. Du musst nie jeden Tag trainieren.', 'Krank oder im Urlaub? Tipp auf Pause, dann wartet die Flamme auf dich.', 'Verpasst du einen Tag, rettet ein Joker die Flamme. Alle ' + R.JOKER_ALLE + ' Tage kommt einer zurück, höchstens ' + R.JOKER_MAX + '.'].map((t) => h('li', { text: t }))), d.s.rekord ? h('p', { class: 'cr-klein', text: 'Dein Rekord: ' + tage(d.s.rekord) + '.' }) : null);
  }
  function erinnerung() {
    if (d.bsp || !kannMelden()) return null;
    const an = d.s.melden === 1 && Notification.permission === 'granted', zu = Notification.permission === 'denied';
    const schalten = async () => { if (!an && Notification.permission !== 'granted') { try { await Notification.requestPermission(); } catch (e) { /* nein */ } } d = daten(c); d.s.melden = !an && Notification.permission === 'granted' ? 1 : 0; sichern(d); male(); planeMeldung(); };
    return h('section', { class: 'cr-aufgabe cr-erinnern' }, h('div', { class: 'cr-kopfzeile' }, zeichen(h, 'glocke'), h('div', { class: 'cr-name' }, h('b', { text: 'Um 21 Uhr erinnern' }), h('small', { text: zu ? 'In den Einstellungen deines Browsers gesperrt' : 'Wenn die Flamme in 3 Stunden ausgeht' })),
      h('button', { class: 'cr-schalter', type: 'button', role: 'switch', 'data-k': 'melden', 'aria-checked': String(an), 'aria-label': 'Um 21 Uhr erinnern', disabled: zu || null, onclick: schalten }, h('i'))), h('p', { class: 'cr-klein', text: 'Kommt nur, solange die App im Hintergrund offen ist.' }));
  }
  if (!figur) mitRaum();
  if (KARTE) { KARTE.raum.pausiert = true; }
  male(); BLATT = { el: wurzel, male }; TAG = d.heute;
  c.blatt('Coach DK', null, wurzel, () => { if (raum) raum.halt(); if (figur) figur.halt(); BLATT = null; if (geaendert && c.neu) setTimeout(c.neu, 0); if (KARTE) { KARTE.raum.pausiert = false; KARTE.raum.letzt = 0; KARTE.raum.weiter(); } });
  requestAnimationFrame(() => { if (raum) raum.los(); else figur.los(); });
}

/* ---------- Status: Coach DK in 3D, drehen, füttern, Hunger (coach-3d.js) ---------- */
const speiseBild = (h, art) => { const e = h('i', { class: 'cr-bild', 'aria-hidden': 'true' }); e.style.backgroundPositionX = SPEISEN.indexOf(art) * 20 + '%'; return e; };
let KANN3D = null;
const kann3d = () => { if (KANN3D === null) { try { const g = document.createElement('canvas').getContext('webgl2'); KANN3D = !!g; const e = g && g.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } catch (e) { KANN3D = false; } } return KANN3D; };
function status3d(c, h, wurzel, { fuettern, sage }) {
  if (!c.coach3d || !kann3d()) return null;
  const canvas = h('canvas', { class: 'cr-drei', tabindex: '0', role: 'img', 'aria-label': 'Coach DK in 3D. Ziehen oder Pfeiltasten drehen ihn' }), vorab = h('canvas', { class: 'cr-vorab', 'aria-hidden': 'true' }), tipp = h('span', { class: 'cr-tipp', 'aria-hidden': 'true', text: 'Dreh mich' });
  const el = h('div', { class: 'cr-dreh' }, vorab, canvas, tipp), warten = (ms) => new Promise((r) => setTimeout(r, ms)), mitte = (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; };
  let c3 = null, mod = null, d = null, zu = false, uhr = 0, ohne = 0, letzte = 0, griff = null, hand = null, gast = null, tipps = 0; const bild = new Figur(vorab);
  const S = { el, zieht: false, danach: null, beiFehler: null,
    los() {
      bild.setze(d && d.haltung === 'muede' ? 'muede' : 'ruhe').catch(() => {});   // sofort zu sehen, bis die 3D-Figur da ist
      c.coach3d().then((m) => {
        mod = m; if (zu) { m.frei(); return; } c3 = new m.Coach3D(canvas, m.F, m.K, { ruhig: ruhig() }); c3.beiFehler = fehler; if (d) c3.grundhaltung(d.haltung === 'muede' ? 'muede' : 'ruhe'); c3.los(); el.classList.add('da'); window.dkCoach3d = c3;
        if (d && d.haltung !== 'muede' && !ruhig()) c3.tue('winken', 0.85, 2);
      }).catch((e) => { console.warn('Coach DK in 3D', e); fehler(); });
      letzte = performance.now(); uhr = setInterval(sekunde, 500);
    },
    halt() { zu = true; clearInterval(uhr); fallen(); if (c3) c3.halt(); if (mod) mod.frei(); c3 = null; window.removeEventListener('pointermove', folgen); window.removeEventListener('pointerdown', folgen); if (window.dkCoach3d) delete window.dkCoach3d; },
    setze(neu) { d = neu; if (c3) c3.grundhaltung(d.haltung === 'muede' ? 'muede' : 'ruhe'); },
    // Antippen statt Ziehen: Das Essen fliegt zu ihm
    async gib(knopf, art) {
      if (S.zieht || S.ebenGezogen) return; if (!c3) { fuettern(art); return; }
      const [x, y] = mitte(knopf.querySelector('.cr-bild') || knopf), g = geist(art, x, y); S.zieht = true; stoeren(); c3.grundhaltung('bitte'); c3.naehe(true); c3.nachVorn();
      if (!ruhig()) { const t0 = performance.now(), dauer = 820; await new Promise((fertig) => { const s = () => { if (!c3) { fertig(); return; } const u = Math.min(1, (performance.now() - t0) / dauer), v = u * u * (3 - 2 * u), m = c3.mundOrt(), px = x + (m.x - x) * v, py = y + (m.y - y) * v - 46 * Math.sin(Math.PI * u); g.hin(px, py, 1 - 0.35 * v); c3.schau(px, py); c3.mundAuf(u > 0.5 ? 1 : 0); if (u < 1) requestAnimationFrame(s); else fertig(); }; s(); }); }
      g.weg(); S.zieht = false; S.danach = null; if (!zu) fuettern(art);
    },
    // Erst essen, dann der Jubel
    async spiele(folge, danach) {
      stoeren(); if (!c3) return; c3.mundAuf(0); c3.schauFrei();
      c3.grundhaltung(d && d.haltung === 'muede' ? 'muede' : 'ruhe');
      if (SPEISEN.includes(folge)) {
        c3.naehe(true); setTimeout(() => { if (c3 && !zu) mampf(folge); }, folge === 'glas' || folge === 'shake' ? 1250 : 950); await c3.iss(folge); await warten(ruhig() ? 200 : 500);
        if (c3 && !S.zieht && !ruhig()) { if (folge === 'glas') { c3.naehe(false); await warten(260); } if (c3) await c3.tue(folge === 'glas' ? 'huepf' : 'bauch', folge === 'glas' ? 0.9 : 1.9, 1); } if (c3 && !S.zieht) c3.naehe(false);
      } else if (folge === 'knie') { c3.naehe(false); await c3.tue('knie', 1.9, 2); }
      if (c3 && danach) { c3.naehe(false); await warten(250); if (c3) c3.tue(danach, danach === 'jubel' ? 0.95 : 2.2, danach === 'jubel' ? 3 : 1); }
    } };
  // Krümel (oder Tropfen) am Mund und ein kleines Herz, wenn es schmeckt
  const mampf = (art) => {
    if (ruhig()) return; const m = c3.mundOrt(), b = wurzel.getBoundingClientRect(), e = h('div', { class: 'cr-mampf', 'aria-hidden': 'true', style: 'left:' + (m.x - b.left).toFixed(0) + 'px;top:' + (m.y - b.top).toFixed(0) + 'px;--kr:' + KRUEMEL[art] },
      Array.from({ length: 9 }, (_, i) => { const w = Math.PI * (0.05 + 0.9 * i / 8), r = 30 + 22 * ((i * 7) % 3); return h('i', { style: '--x:' + (Math.cos(w) * r).toFixed(0) + 'px;--y:' + (-Math.sin(w) * r * 0.7).toFixed(0) + 'px;--d:' + (i % 3) * 60 + 'ms' }); }),
      h('span', { class: 'cr-herz', html: '<svg viewBox="0 0 24 24"><path d="M12 20.5C5.5 15.6 3 12.4 3 8.9 3 6.2 5.1 4.2 7.6 4.2c1.8 0 3.4 1 4.4 2.6 1-1.6 2.6-2.6 4.4-2.6 2.5 0 4.6 2 4.6 4.7 0 3.5-2.5 6.7-9 11.6z"/></svg>' }));
    wurzel.append(e); setTimeout(() => e.remove(), 1500);
  };
  const fehler = () => { if (zu) return; const f = S.beiFehler; S.halt(); if (f) f(); };
  // Jede halbe Sekunde: Passiert gerade nichts, zeigt er etwas aus der Kür. Jeden Spruch sagt er nur einmal, und bei „Weniger Bewegung“ bleibt er ruhig stehen
  let dran = 0;
  const stoeren = () => { ohne = 0; if (c3) c3.kuerEnde(); };
  const sekunde = () => {
    const t = performance.now(), dt = Math.min(1, (t - letzte) / 1000); letzte = t; if (!wurzel.isConnected) { S.halt(); return; } if (document.hidden || !c3 || ruhig() || S.zieht || griff || c3.aktion || c3.kuerLaeuft || c3.grund !== 'ruhe') return;
    ohne += dt; if (ohne < KUER_NACH) return; ohne = KUER_NACH - 5; const [was, wort] = KUER[dran % KUER.length], neu = dran++ < KUER.length;
    if (was === 'essen') { const ks = wurzel.querySelectorAll('.cr-speise .cr-bild'), k = ks[Math.floor(Math.random() * ks.length)]; if (!k) return; c3.nachVorn(); c3.schau(...mitte(k), 0.75); setTimeout(() => { if (c3 && !S.zieht && !c3.aktion) c3.tue('bauch', 1.9).then(() => { if (c3 && !S.zieht) c3.schauFrei(); }); }, 900); return; }
    if (neu && wort) sage(wort); c3.naehe(false); c3.kuer(was);
  };
  // Blick: Maus oder Finger, überall im Fenster
  const folgen = (e) => { if (!c3) return; if (e.type === 'pointerdown' || e.pointerType !== 'mouse') ohne = 0; if (S.zieht || griff || c3.kuerLaeuft) return; clearTimeout(gast); c3.schau(e.clientX, e.clientY); gast = setTimeout(() => { if (c3 && !S.zieht && !c3.kuerLaeuft) c3.schauFrei(); }, e.pointerType === 'mouse' ? 4000 : 1600); };
  window.addEventListener('pointermove', folgen, { passive: true }); window.addEventListener('pointerdown', folgen, { passive: true });
  // Drehen: ziehen in jede Richtung. Kurz antippen: Er zeigt was
  canvas.addEventListener('pointerdown', (e) => { if (e.button || !c3) return; griff = { x: e.clientX, y: e.clientY, weit: 0 }; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* dann eben ohne */ } });
  canvas.addEventListener('pointermove', (e) => { if (!griff || !c3) return; const dx = e.clientX - griff.x, dy = e.clientY - griff.y; griff.x = e.clientX; griff.y = e.clientY; griff.weit += Math.abs(dx) + Math.abs(dy); if (griff.weit > 5) { c3.drehe(dx, dy); el.classList.add('gedreht'); } });
  const losgelassen = (e) => { if (!griff) return; const kurz = griff.weit <= 5; griff = null; if (kurz && c3 && e.type === 'pointerup' && !c3.aktion && !c3.kuerLaeuft) { ohne = 0; const was = ['stark', 'seite', 'huepf', 'hinten', 'beine', 'curl'][tipps++ % 6]; if (ruhig() || was === 'huepf') c3.tue(ruhig() ? 'stark' : was, ruhig() ? 1.2 : 1.7); else c3.kuer(was); } };
  canvas.addEventListener('pointerup', losgelassen); canvas.addEventListener('pointercancel', losgelassen);
  canvas.addEventListener('keydown', (e) => { const r = { ArrowLeft: [-26, 0], ArrowRight: [26, 0], ArrowUp: [0, -18], ArrowDown: [0, 18] }[e.key]; if (r && c3) { e.preventDefault(); c3.drehe(...r); el.classList.add('gedreht'); } });
  // Essen in der Hand: hängt am Finger, er schaut ihm nach. Loslassen am Mund füttert, sonst fliegt es zurück
  const geist = (art, x, y) => { const g = speiseBild(h, art); g.classList.add('cr-geist'); wurzel.append(g); const o = { hin(px, py, s = 1) { const b = wurzel.getBoundingClientRect(); g.style.transform = 'translate(' + (px - b.left).toFixed(1) + 'px,' + (py - b.top).toFixed(1) + 'px) translate(-50%,-50%) scale(' + s.toFixed(3) + ')'; }, weg() { g.remove(); }, el: g }; o.hin(x, y); return o; };
  const fallen = () => { if (!hand) return; if (hand.g) hand.g.weg(); hand.knopf.classList.remove('cr-gezogen'); hand = null; S.zieht = false; };
  wurzel.addEventListener('pointerdown', (e) => { const k = e.target.closest && e.target.closest('[data-art]'); if (!k || e.button || !c3 || S.zieht || k.disabled) return; hand = { knopf: k, art: k.dataset.art, x: e.clientX, y: e.clientY, id: e.pointerId, g: null }; });
  const ziehen = (e) => {
    if (!hand || e.pointerId !== hand.id || !c3) return;
    if (!hand.g) { if (Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < 7) return; S.zieht = true; hand.g = geist(hand.art, e.clientX, e.clientY); hand.knopf.classList.add('cr-gezogen'); try { hand.knopf.setPointerCapture(e.pointerId); } catch (x) { /* geht auch so */ } stoeren(); c3.grundhaltung('bitte'); c3.naehe(true); c3.nachVorn(); sage('Ist das für mich?'); }
    const hoch = e.pointerType === 'mouse' ? 0 : 34, x = e.clientX, y = e.clientY - hoch; hand.o = [x, y]; hand.g.hin(x, y, 1.12); c3.schau(x, y); const m = c3.mundOrt(), nah = Math.hypot(x - m.x, y - m.y); c3.mundAuf(Math.min(1, Math.max(0, (150 - nah) / 90))); hand.nah = nah < 74; hand.g.el.classList.toggle('nah', hand.nah);   // am Handy über dem Finger, sonst sieht man es nicht
  };
  const loslassen = (e) => {
    if (!hand || e.pointerId !== hand.id) return; const x = hand; if (!x.g) { hand = null; return; }
    S.ebenGezogen = true; setTimeout(() => { S.ebenGezogen = false; }, 60);   // der Klick nach dem Ziehen zählt nicht noch einmal
    const b = canvas.getBoundingClientRect(), da = e.type === 'pointerup' && (x.nah || (x.o[0] > b.left && x.o[0] < b.right && x.o[1] > b.top && x.o[1] < b.bottom));
    hand = null; x.knopf.classList.remove('cr-gezogen'); if (da) { x.g.weg(); S.zieht = false; S.danach = null; fuettern(x.art); return; }
    x.g.el.classList.add('zurueck'); x.g.hin(...mitte(x.knopf.querySelector('.cr-bild') || x.knopf), 1); setTimeout(() => x.g.weg(), 260); S.zieht = false; sage('Och, fast!'); if (c3) { c3.grundhaltung(d && d.haltung === 'muede' ? 'muede' : 'ruhe'); c3.mundAuf(0); c3.schauFrei(); c3.naehe(false); } if (S.danach) { const f = S.danach; S.danach = null; f(); }
  };
  wurzel.addEventListener('pointermove', ziehen); wurzel.addEventListener('pointerup', loslassen); wurzel.addEventListener('pointercancel', loslassen);
  return S;
}
// Beim Abmelden
export function weg() { BEISPIEL = null; NEUES = null; }
