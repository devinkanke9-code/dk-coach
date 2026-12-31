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
const EIWEISS = [['Fleisch, Fisch', 'happen'], ['Eier', 'happen'], ['Quark, Skyr', 'happen'], ['Bohnen, Tofu', 'happen'], ['Shake', 'shake']];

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
    this.f = new Figur(this.leinwand); this.x = -0.15; this.ziel = null; this.weg = 0; this.haltung = 'ruhe'; this.beschaeftigt = false; this.warte = 5; this.sichtbar = true; this.letzt = 0; this.raf = 0;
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
  stelle() { this.el.style.setProperty('--x', this.x.toFixed(4)); }
  // Einmal etwas vormachen (trinken, essen, jubeln), dann wieder ruhig stehen
  async spiele(name, mal = 1) {
    this.ziel = null; this.beschaeftigt = true; const zurueck = () => { this.beschaeftigt = false; this.warte = 6; this.f.setze(this.haltung).catch(() => {}); };
    try { if (ruhig()) { await this.f.setze(name); this.f.t = 5; this.f.zeichne(); setTimeout(zurueck, 1100); return; } await this.f.setze(name, { mal, fertig: zurueck }); this.weiter(); } catch (e) { zurueck(); }
  }
  schritt(dt) {
    if (this.ziel !== null && !this.beschaeftigt) {   // gehen: 1,08 m je Doppelschritt, darum rutschen die Füße nicht
      const r = Math.sign(this.ziel - this.x), s = Math.min(Math.abs(this.ziel - this.x), 0.62 * dt); this.x += r * s; this.weg += s; this.stelle(); this.f.tick(dt, this.weg / 1.08);
      if (Math.abs(this.ziel - this.x) < 0.004) { this.ziel = null; this.warte = 7 + Math.random() * 6; this.f.setze(this.haltung).catch(() => {}); }
      return;
    }
    this.f.tick(dt);
    if (this.beschaeftigt || this.haltung === 'muede') return;
    this.warte -= dt; if (this.warte > 0) return;
    this.warte = 9;
    if (this.stolz && Math.random() < 0.4) { this.spiele('stark', 2); return; }
    const orte = [-0.95, -0.15, 0.42].filter((x) => Math.abs(x - this.x) > 0.3), z = orte[Math.floor(Math.random() * orte.length)];
    this.f.setze(z > this.x ? 'rechts' : 'links').then((ok) => { if (ok && !this.beschaeftigt) { this.ziel = z; this.weg = 0; } }).catch(() => {});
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
    lade('gehen').catch(() => {});
    return el;
  } catch (e) { console.warn('Raum', e); return null; }   // „Heute“ geht immer auf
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
  stil(); const h = c.h, raum = new Raum(h, null), teile = h('div', { class: 'cr-teile' }), sag = h('p', { class: 'cr-sag', role: 'status' }), wurzel = h('div', { class: 'cr-menue' }, h('div', { class: 'cr-buehne' }, raum.el, sag), teile);
  let d = null, gesagt = '', geaendert = false;
  const male = () => {
    d = daten(c); raum.setze(d); wurzel.dataset.lage = d.lage; const t = gesagt || d.spruch; if (sag.textContent !== t) sag.textContent = t;
    const k = teile.contains(document.activeElement) ? document.activeElement.getAttribute('data-k') : null;
    teile.replaceChildren(...[flammenBlock(), ...d.auf.map(zeile), pausenBlock(), erinnerung(), wieBlock()].filter(Boolean));
    if (k) { const z = teile.querySelector('[data-k="' + k + '"]:not([disabled])') || teile.querySelector('[data-k="' + k.split('-')[0] + '"]:not([disabled])') || teile.querySelector('[data-k="' + k.split('-')[0] + '-weg"]:not([disabled])'); if (z) try { z.focus({ preventScroll: true }); } catch (e) { /* nichts */ } }
  };
  // Vor jeder Änderung frisch lesen: Unter „Essen“, in einem zweiten Fenster oder durch die Erinnerung kann sich etwas getan haben
  let davor = { fertig: 0, ok: false };
  const lesen = () => { d = daten(c); davor = { fertig: d.fertig, ok: d.ok }; };
  // Nach jeder Änderung: speichern, zeichnen, reagieren
  const getan = (folge, worte) => {
    const { fertig: vorher, ok: okVorher } = davor; geaendert = true; sichern(d); gesagt = ''; male(); const alles = d.fertig === d.auf.length && vorher < d.fertig, sicher = d.ok && !okVorher;
    if (folge) { gesagt = alles ? 'Alles geschafft. Starker Tag!' : sicher ? 'Geschafft. ' + tage(d.flamme) + ' am Stück.' : worte; sag.textContent = gesagt; raum.spiele(folge).then(() => {}); if (alles || sicher) setTimeout(() => { if (raum.el.isConnected) raum.spiele(alles ? 'jubel' : 'stark', 2); }, ruhig() ? 1300 : 2300);
      try { if (window.DKGefuehl) window.DKGefuehl.spiel(alles || sicher ? 'aufstieg' : 'haken'); } catch (e) { /* Ton ist Beiwerk */ } }
    frisch();
  };
  const wasser = (n) => { lesen(); const ml = Math.max(0, Math.min(10000, d.ml + n * R.GLAS)); if (d.bsp) BEISPIEL.ml = ml; else { const t = d.essen.tage[d.heute] || (d.essen.tage[d.heute] = { e: [], w: 0, hk: [] }); t.w = ml; c.schreib(d.essenKey, d.essen); } getan(n > 0 ? 'glas' : null, 'Ah, das tut gut.'); };
  const eiweiss = (n, folge) => { lesen(); d.t.p = Math.max(0, Math.min(9, d.t.p + n)); getan(n > 0 ? folge : null, 'Lecker, danke!'); };
  const bewegt = (an) => { lesen(); d.t.b = an ? 1 : 0; getan(an ? 'knie' : null, 'Schön, wir bleiben in Bewegung.'); };
  const pause = (an) => { lesen(); d.s.pause = an ? R.tagNr(d.jetzt) : null; if (!an) d.t.frei = 0; getan(null); };
  const balken = (a) => h('span', { class: 'cr-balken', 'aria-hidden': 'true' }, Array.from({ length: a.ziel }, (_, i) => h('i', { class: i < a.wert ? 'voll' : '' })));
  const kopfzeile = (a, icon, unter, ...knoepfe) => h('div', { class: 'cr-kopfzeile' }, zeichen(h, icon), h('div', { class: 'cr-name' }, h('b', { text: a.name }), h('small', { text: unter })), ...knoepfe);
  const minus = (k, name, aus, tun) => h('button', { class: 'cr-rund', type: 'button', 'data-k': k + '-weg', 'aria-label': name, disabled: aus || null, onclick: tun, text: '−' });
  function zeile(a) {
    const art = a.art || a.id, cl = 'cr-aufgabe' + (a.fertig ? ' fertig' : '');
    if (a.id === 'eiweiss') return h('section', { class: cl, 'aria-label': 'Eiweiß füttern' },
      kopfzeile(a, 'eiweiss', a.wert + ' von ' + a.ziel + ' Portionen', minus('eiweiss', 'Eine Portion weniger', d.t.p <= 0, () => eiweiss(-1))), balken(a),
      a.fertig ? null : [h('p', { class: 'cr-frage', text: 'Was hast du gegessen?' }), h('div', { class: 'cr-wahl' }, EIWEISS.map(([n, f], i) => h('button', { class: 'cr-speise', type: 'button', 'data-k': i ? 'eiweiss-' + i : 'eiweiss', onclick: () => eiweiss(1, f), text: n }))), h('p', { class: 'cr-klein', text: 'Eine Portion ist so groß wie deine Handfläche. Erst selbst essen, dann füttern.' })]);
    if (a.id === 'wasser') return h('section', { class: cl, 'aria-label': 'Wasser' }, kopfzeile(a, 'wasser', a.wert + ' von ' + a.ziel, minus('wasser', 'Ein Glas weniger', d.ml <= 0, () => wasser(-1)), h('button', { class: 'cr-plus', type: 'button', 'data-k': 'wasser', 'aria-label': 'Ein Glas getrunken', onclick: () => wasser(1), text: '+ Glas' })), balken(a));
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
      h('div', { class: 'cr-reihe' }, flammeBild(h, 'gross' + (d.flamme ? '' : ' aus')), h('div', { class: 'cr-wert' }, h('b', { text: d.flamme ? tage(d.flamme) : 'Noch aus' }), h('small', { text: d.flamme ? flammeText(d) : 'Schaff ' + R.noetig(d.auf) + ' von ' + d.auf.length + ', dann brennt sie' })),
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
  if (KARTE) { KARTE.raum.pausiert = true; }
  male(); BLATT = { el: wurzel, male }; TAG = d.heute;
  c.blatt('Coach DK', null, wurzel, () => { raum.halt(); BLATT = null; if (geaendert && c.neu) setTimeout(c.neu, 0); if (KARTE) { KARTE.raum.pausiert = false; KARTE.raum.letzt = 0; KARTE.raum.weiter(); } });
  requestAnimationFrame(() => raum.los()); lade('tun').catch(() => {});
}
// Beim Abmelden
export function weg() { BEISPIEL = null; NEUES = null; }
