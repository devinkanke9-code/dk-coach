// DK Coach — Schutz (Devins Entscheidungen zu den A-Lizenz-Befunden, 01.12.2026, D:\DK-Coach\arbeit-a-lizenz\ENTSCHEIDUNGEN-DEVIN-0112.md):
//  - Tages-Check vor jedem Training (B18, B21a): Fieber, Ruhepuls, Brust/Atem/Schwindel, Blutdruck, Zucker. Rot = heute gesperrt.
//    Seit 06.12.2026 (Devin: „6 Fragen … ein bisschen schlecht … wie bei der DK-Akademie … fit oder krank“): nur noch „Fit oder krank?“.
//    Krank = heute Pause, Devin bekommt es sofort (o.krankMelden). Blutdruck und Zucker fragt die App nur noch, wenn der Plan es weiß (tc.b / tc.z = 1).
//  - Notfallkarte in jedem Plan (B20): 112, Herzdruckmassage, Defi, „Wo hängt der Defi?“ (nur auf diesem Handy).
//  - Erste Hilfe bei frischer Verletzung (B37): Notfall- und Arztzeichen, erste Tage, die Stelle im Plan pausiert automatisch.
//  - Wächter Essstörung (B43): Warnwort in einer Nachricht an Devin → Kalorien und Gewicht aus, Hilfetelefon.
// Texte und Quellen: wissen/daten/sicherheit.json (über build.js als schutz-daten.js). Alles bleibt auf diesem Handy. Kein Netz, kein HTML aus Text.
// Eigene Ebene (.sz-schicht) statt .blatt: Das 3D-Gym zeichnet nicht, solange ein .blatt offen ist; der Check liegt vor dem Start, die Erste Hilfe über allem.
import { SCHUTZ, BELASTUNG, SCHWERER } from './schutz-daten.js';
import { stand as gesundStand, letzterCheck } from './gesund.js';

const TC = SCHUTZ.tages_check, NK = SCHUTZ.notfallkarte, EH = SCHUTZ.erste_hilfe, EW = SCHUTZ.waechter, WB = SCHUTZ.bremse;
const K_CHECK = 'dk_tagescheck', K_VERL = 'dk_verletzung', K_ES = 'dk_es_schutz', K_DEFI = 'dk_defi_ort';
const lies = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const schreib = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* Speicher voll oder gesperrt */ } };
const heuteText = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const planId = (p) => (p && typeof p.id === 'string' ? p.id.slice(0, 80) : '');
// Stand des Plans (Datum des Plans + Tag des Imports): Schickt Devin einen neuen Plan (anderes Datum), ändert er sich. Pause und Wächter enden damit
// (Devin 01.12.2026: „Nur Devin“ gibt frei). Eigene Tausch-Wünsche des Kunden ändern den Stand nicht. Ein zweiter Plan am selben Tag beendet sie nicht (strenger).
export const planStand = (p) => (p ? String(p.d || '') + ':' + String(p.importiert || '') : '');
let H = null;   // h() der App, kommt mit jedem Aufruf

/* ---------- Ebene über allem (kein .blatt) ---------- */
let SCHICHT = null;
function schichtZu() { if (SCHICHT) { SCHICHT.remove(); SCHICHT = null; document.removeEventListener('keydown', tasteZu); } }
function tasteZu(ev) { if (ev.key === 'Escape') schichtZu(); }
function schicht(titel, unter, inhalt) {
  schichtZu();
  const zu = H('button', { class: 'knopf text klein sz-zu', type: 'button', 'aria-label': 'Schließen', onclick: schichtZu, text: 'Schließen' });
  const karte = H('div', { class: 'sz-karte', role: 'dialog', 'aria-modal': 'true', 'aria-label': titel },
    H('div', { class: 'sz-kopf' }, H('h2', { text: titel }), zu),
    unter ? H('p', { class: 'leise klein', text: unter }) : null,
    ...inhalt);
  SCHICHT = H('div', { class: 'sz-schicht' }, karte);
  document.body.appendChild(SCHICHT);
  document.addEventListener('keydown', tasteZu);
  const erstes = karte.querySelector('button:not(.sz-zu), a');
  if (erstes) setTimeout(() => { try { erstes.focus({ preventScroll: true }); } catch (e) { /* alt */ } }, 30);
  return karte;
}
const tel = (nummer, text) => H('a', { class: 'knopf haupt sz-tel', href: 'tel:' + String(nummer).replace(/[^0-9+]/g, ''), text });

/* ---------- Über 20 Wiederholungen → schwerere Variante (Paket 5: B04, B22c, B25a) ----------
   Leichte Lasten wirken nur nah am Versagen, das ist bis Level 4 nicht erlaubt. Darum: Wer bei einer Übung mehr als 20 Wiederholungen schafft, bekommt
   unten eine kleine Karte (kein .blatt, kein Sperren). Eine Übung nennt sie nur, wenn der Plan sie heute sowieso zum Tauschen anbietet (o.wahl: ids aus
   laufWahl, also schon für diesen Kunden geprüft und ohne pausierte Stelle). Sonst: mehr Gewicht oder stärkeres Band, schwerere Übung über Devin.
   Nie bei Sekunden-Übungen, höchstens einmal je Übung und Training. */
let TIPP = null, TIPP_UHR = 0;
function tippZu() { clearTimeout(TIPP_UHR); if (TIPP) { TIPP.remove(); TIPP = null; } }
export function wdhHinweis(u, eintrag, o = {}) {
  if (!u || u.sek || u.wh || !eintrag) return false;
  const wdh = parseInt(String(eintrag.wdh == null ? '' : eintrag.wdh).replace(/[^0-9]/g, ''), 10);
  if (!(wdh > 20 && wdh < 200)) return false;
  if (o.h) H = o.h;
  u.wh = 1;
  const ziel = SCHWERER[u.id], wahl = typeof o.wahl === 'function' ? o.wahl() : [], name = ziel && o.name ? o.name(ziel) : '';
  const erlaubt = !!(ziel && name && wahl.indexOf(ziel) >= 0);
  const text = erlaubt
    ? 'Mehr als 20 Wiederholungen – stark! Nimm beim nächsten Mal mehr Gewicht oder die schwerere Variante: ' + name + '.'
    : 'Mehr als 20 Wiederholungen – stark! Nimm beim nächsten Mal mehr Gewicht oder ein stärkeres Band. Eine schwerere Übung sucht dir Devin aus.';
  tippZeigen('Zeit für mehr', text, o);
  return erlaubt ? ziel : true;
}
function tippZeigen(titel, text, o = {}) {
  tippZu();
  TIPP = H('div', { class: 'sz-tipp', role: 'status' },
    H('small', { class: 'sz-tipp-titel', text: titel }),
    H('p', { text }),
    H('button', { class: 'knopf text klein', type: 'button', onclick: tippZu, text: 'Okay' }));
  document.body.appendChild(TIPP);
  if (o.ansagen) o.ansagen(text);
  TIPP_UHR = setTimeout(tippZu, 9000);
}

/* ---------- Wochen-Check bremst (Paket 6: B38a, B38b) ----------
   Der letzte Wochen-Check (gesund.js, gilt 7 Tage) bremst nur auf diesem Handy: Schlaf „unter 6 Std.“ → im Training 1 Wdh mehr Reserve, keine Bestleistung;
   Stress 4–5 von 5 → diese Woche nicht steigern. Der Plan selbst bleibt, wie Devin ihn geschickt hat. */
export function bremse(p, jetzt = Date.now()) {
  if (!p || !p.id) return null;
  const c = letzterCheck(gesundStand(lies('dk_gesund_' + p.id, null)), jetzt);
  if (!c) return null;
  const schlaf = c.sh === WB.schlaf_option, stress = c.sr >= WB.stress_ab;
  return schlaf || stress ? { schlaf, stress } : null;
}
const bremsText = (b) => (b.schlaf && b.stress ? WB.texte.beides : b.schlaf ? WB.texte.schlaf : WB.texte.stress);
export function rirBremse(rir, p) {
  const b = bremse(p);
  if (!b || !b.schlaf || !Array.isArray(rir) || !rir.length) return rir;
  return rir.map((x) => (Number.isFinite(+x) ? +x + WB.reserve_plus : x));
}
// Atem-Hinweis je Übung (Paket 8: B08a): at aus dem Plan (1 = schwere freie Grundübung, 2 = Pressatmung verboten), sonst Standard
export function atemText(at) { const T = SCHUTZ.atem || {}; return at === 2 ? T.c : at === 1 ? T.b : T.a; }
export function keinPR(p) { const b = bremse(p); return b && b.schlaf ? WB.texte.kein_pr : ''; }
// Level 1 in den ersten 4 Wochen (Paket 8: B06): „Kraft kommt zuerst vom Lernen …“ auf Heute, 28 Tage ab dem Datum des Plans
export function einsteigerKarte(o = {}) {
  if (o.h) H = o.h;
  const p = o.plan, t = SCHUTZ.einsteiger;
  if (!p || p.id === 'beispiel' || +p.l !== 1 || !t || !/^\d{4}-\d{2}-\d{2}$/.test(String(p.d || ''))) return null;
  const tage = (Date.now() - new Date(p.d + 'T00:00:00').getTime()) / 86400000;
  if (!(tage >= 0 && tage < 28)) return null;
  return H('section', { class: 'block sz-einsteiger' }, H('h2', { text: 'Gut zu wissen' }), H('p', { text: t }));
}
export function bremsKarte(o = {}) {
  if (o.h) H = o.h;
  const b = bremse(o.plan); if (!b) return null;
  return H('section', { class: 'block sz-bremse' }, H('h2', { text: WB.titel }), H('p', { text: bremsText(b) }), H('p', { class: 'leise klein', text: WB.texte.gilt }));
}
export function bremsTipp(p, o = {}) {
  const b = bremse(p); if (!b) return false;
  if (o.h) H = o.h;
  tippZeigen(WB.titel, bremsText(b), o);
  return true;
}

/* ---------- Tages-Check (B18, B21a) ---------- */
// Fit oder krank (06.12.2026): Texte hier statt in sicherheit.json, damit nur schutz.js sich ändert. Brustdruck & Co. stehen beim Krank-Knopf und auf „Gute Besserung“.
const FK = {
  frage: 'Wie geht’s dir heute?',
  unter: 'Bist du krank, ist heute Pause. Devin sieht es, und es geht nichts verloren.',
  fit: ['Fit', 'Los geht’s'],
  krank: ['Krank', 'Heute Pause'],
  titel: 'Gute Besserung',
  text: 'Heute ist Pause, ohne schlechtes Gewissen. Erst wenn du wieder gesund und fieberfrei bist, locker einsteigen.',
  herz: 'Brustdruck, ungewohnte Atemnot, Schwindel oder Herzstolpern? Lass das ärztlich abklären. Ist es stark oder geht es in Ruhe nicht weg: sofort 112.',
  gemeldet: 'Devin weiß Bescheid.',
  offen: 'Devin weiß es noch nicht.',
  melden: 'Devin Bescheid sagen',
  dochFit: 'Doch fit – heute trainieren'
};
function checkHeute(p) {
  const c = lies(K_CHECK, null);
  if (!c || typeof c !== 'object' || c.d !== heuteText() || c.p !== planId(p)) return null;
  if (c.r === 'gruen' || c.r === 'rot' || c.r === 'fit' || c.r === 'krank') return c;
  if (c.r === 'warte' && typeof c.bis === 'number') return c;
  return null;
}
// Nach „Fit“ nur noch, was der Plan sicher weiß: Blutdruck (tc.b = 1) und Zucker (tc.z = 1), ohne „Hab ich nicht“. Weiß der Plan es nicht, fragt die App nicht mehr.
function checkFragen(p) {
  const tc = p && p.tc && typeof p.tc === 'object' ? p.tc : null;
  return TC.fragen.filter((f) => f.nur && tc && (f.nur === 'bluthochdruck' ? tc.b : tc.z) === 1).map((f) => ({ f, ohne: false }));
}
// true = darf gleich starten. Sonst zeigt die App die Frage (oder die Sperre) und ruft weiter() erst, wenn alles gut ist.
export function vorTraining(p, weiter, o = {}) {
  if (!p || p.id === 'beispiel') return true;   // Beispielplan (Vorschau ohne eigenen Plan): kein Check
  if (o.h) H = o.h;
  if (!H) return true;
  const c = checkHeute(p);
  if (c && (c.r === 'gruen' || c.r === 'fit')) return true;
  if (c && c.r === 'krank') { krankSchicht(p, weiter, o); return false; }
  if (c && c.r === 'rot') { gesperrt(p, c, o); return false; }
  if (c && c.r === 'warte' && Date.now() < c.bis) { warten(p, c, o); return false; }
  if (c && c.r === 'warte') { checkZeigen(p, weiter, o); return false; }   // Zucker neu messen: nur die Fragen, nicht nochmal fit oder krank
  fitFrage(p, weiter, o);
  return false;
}
// Zwei große Knöpfe wie in der DK Akademie
function fitKnoepfe(p, weiter, o, schicht) {
  const knopf = (klasse, [b, s], onclick) => H('button', { class: 'knopf ' + klasse, type: 'button', onclick }, H('b', { text: b }), H('span', { text: s }));
  return H('div', { class: 'sz-fk-wahl' },
    knopf('haupt sz-fk-fit', FK.fit, () => fitGewaehlt(p, weiter, o, schicht)),
    knopf('sz-fk-krank', FK.krank, () => { krankSetzen(p, o); if (schicht) krankSchicht(p, weiter, o); else if (o.neu) o.neu(); }));
}
function fitFrage(p, weiter, o) { schicht(FK.frage, FK.unter, [fitKnoepfe(p, weiter, o, true)]); }
function fitGewaehlt(p, weiter, o, inSchicht) {
  if (checkFragen(p).length) { checkZeigen(p, weiter, o); return; }   // Bluthochdruck oder Zucker im Plan: diese eine oder zwei Fragen noch
  schreib(K_CHECK, { d: heuteText(), p: planId(p), r: 'fit' });
  if (inSchicht) schichtZu();
  weiter();
}
// Krank: merken und Devin sofort Bescheid sagen. s = Zeitpunkt der Meldung, damit ein zweiter Versuch bei Devin nicht doppelt ankommt.
function krankSetzen(p, o) {
  const c = { d: heuteText(), p: planId(p), r: 'krank', s: Date.now(), g: 0 };
  schreib(K_CHECK, c);
  if (o.toast) o.toast('Gute Besserung. Heute ist Pause.');
  krankSenden(p, c, o);
}
function krankSenden(p, c, o) {
  if (typeof o.krankMelden !== 'function' || o.eingang === false || c.g === 1 || c.sendet) return;   // ohne Kunden-Eingang: Knopf „Per E-Mail an Devin“
  c.sendet = 1;
  Promise.resolve(o.krankMelden(p, c.s)).then((ok) => ok, () => false).then((ok) => {
    delete c.sendet;
    const jetzt = checkHeute(p);
    if (ok && jetzt && jetzt.r === 'krank' && jetzt.s === c.s) { jetzt.g = 1; schreib(K_CHECK, jetzt); }
    if (!ok && o.toast) o.toast('Senden hat gerade nicht geklappt. Tipp auf „' + FK.melden + '“.');
    if (SCHICHT && SCHICHT.querySelector('.sz-krank')) krankSchicht(p, null, o);
    if (o.neu) o.neu();
  });
}
// Inhalt von „Gute Besserung“: auf Heute als Karte und vor dem Start als Ebene
function krankInhalt(p, weiter, o) {
  const c = checkHeute(p) || {}, gemeldet = c.g === 1;
  const melden = gemeldet ? null : typeof o.krankMelden === 'function' && o.eingang !== false
    ? H('button', { class: 'knopf', type: 'button', onclick: (e) => { e.currentTarget.disabled = true; e.currentTarget.textContent = 'Sende …'; krankSenden(p, c, o); }, text: FK.melden })
    : o.krankLink ? H('a', { class: 'knopf', href: o.krankLink(p, c.s), text: 'Per E-Mail an Devin' }) : null;
  return [
    H('p', { text: FK.text }),
    H('p', { class: 'sz-fk-status' + (gemeldet ? ' gut' : ''), role: 'status', text: gemeldet ? '✓ ' + FK.gemeldet : FK.offen }),
    melden,
    H('p', { class: 'leise klein', text: FK.herz }),
    H('button', { class: 'knopf text', type: 'button', onclick: () => { schreib(K_CHECK, null); schichtZu(); fitGewaehlt(p, weiter || o.neu || (() => {}), o, false); }, text: FK.dochFit })
  ];
}
function krankSchicht(p, weiter, o) { const k = schicht(FK.titel, null, krankInhalt(p, weiter, o)); k.classList.add('sz-krank'); }
// Karte auf „Heute“ (nur an einem Trainingstag, app.js entscheidet): erst „Fit oder krank?“, nach „Krank“ die Karte „Gute Besserung“, nach „Fit“ nichts
export function heuteFrage(o = {}) {
  if (o.h) H = o.h;
  const p = o.plan;
  if (!p || p.id === 'beispiel' || !H) return null;
  const c = checkHeute(p);
  if (c && c.r === 'krank') return H('section', { class: 'block sz-krank-karte', 'aria-label': FK.titel },
    H('span', { class: 'sz-fk-marke', text: 'Heute · Pause' }), H('h2', { text: FK.titel }), ...krankInhalt(p, null, o));
  if (c) return null;
  return H('section', { class: 'block sz-fk-karte', 'aria-label': FK.frage },
    H('h2', { text: FK.frage }), H('p', { class: 'leise klein', text: FK.unter }), fitKnoepfe(p, o.neu || (() => {}), o, false));
}
function checkZeigen(p, weiter, o) {
  const liste = checkFragen(p), antwort = {};
  const fertig = H('button', { class: 'knopf haupt', type: 'button', disabled: true, text: 'Weiter' });
  const zeile = ({ f, ohne }) => {
    const knoepfe = H('div', { class: 'sz-wahl', role: 'group', 'aria-label': f.text });
    const wahl = (wert, text) => H('button', { class: 'sz-wahl-knopf', type: 'button', 'aria-pressed': 'false', 'data-w': wert, onclick: () => {
      antwort[f.id] = wert;
      knoepfe.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-w') === wert)));
      fertig.disabled = liste.some((x) => !antwort[x.f.id]);
    }, text });
    knoepfe.append(wahl('ja', 'Ja'), wahl('nein', 'Nein'));
    if (ohne) knoepfe.append(wahl('nicht', 'Hab ich nicht'));
    return H('div', { class: 'sz-frage' }, H('p', { text: f.text }), f.hilfe && ohne ? H('p', { class: 'leise klein', text: f.hilfe }) : (f.hilfe && f.id === 'ruhepuls' ? H('p', { class: 'leise klein', text: f.hilfe }) : null), knoepfe);
  };
  fertig.addEventListener('click', () => {
    const rot = liste.filter(({ f }) => antwort[f.id] === 'ja').map(({ f }) => f);
    const nurZucker = rot.length > 0 && rot.every((f) => f.neu_nach_min);
    if (!rot.length) { schreib(K_CHECK, { d: heuteText(), p: planId(p), r: 'gruen' }); schichtZu(); if (o.toast) o.toast(TC.gruen); weiter(); return; }
    if (nurZucker) { const c = { d: heuteText(), p: planId(p), r: 'warte', bis: Date.now() + rot[0].neu_nach_min * 60000, w: rot.map((f) => f.id) }; schreib(K_CHECK, c); warten(p, c, o); return; }
    const c = { d: heuteText(), p: planId(p), r: 'rot', w: rot.map((f) => f.id) };
    schreib(K_CHECK, c); gesperrt(p, c, o);
  });
  schicht(TC.titel, 'Wegen deines Plans noch ' + (liste.length === 1 ? 'eine Frage' : liste.length + ' Fragen') + '. Ehrlich antworten schützt dich.', [...liste.map(zeile), fertig]);
}
function rotTexte(c) { return (c.w || []).map((id) => (TC.fragen.find((f) => f.id === id) || {}).rot).filter(Boolean); }
function gesperrt(p, c, o) {
  const texte = rotTexte(c);
  schicht('Heute kein Training', null, [
    H('div', { class: 'meldung stopp' }, ...texte.map((t) => H('p', { text: t }))),
    texte.some((t) => /112/.test(t)) ? tel('112', 'Notruf 112') : null,
    H('p', { class: 'leise klein', text: TC.gesperrt }),
    o.frage ? H('button', { class: 'knopf', type: 'button', onclick: () => { schichtZu(); o.frage('Mein Check vor dem Training war heute rot: '); }, text: 'Devin Bescheid sagen' }) : null
  ]);
}
function warten(p, c, o) {
  const min = Math.max(1, Math.ceil((c.bis - Date.now()) / 60000));
  schicht('Erst Zucker messen', null, [
    H('div', { class: 'meldung' }, ...rotTexte(c).map((t) => H('p', { text: t }))),
    H('p', { class: 'leise klein', text: Date.now() < c.bis ? 'Den Check kannst du in ' + min + ' Minute' + (min === 1 ? '' : 'n') + ' neu machen.' : 'Du kannst den Check jetzt neu machen.' })
  ]);
}
export function checkStand(p) { const c = checkHeute(p); return c ? c.r : ''; }

/* ---------- Notfallkarte (B20) ---------- */
export function notfallKarte(o = {}) {
  if (o.h) H = o.h;
  const feld = H('input', { class: 'eingabe', type: 'text', maxlength: '120', autocomplete: 'off', id: 'sz-defi', placeholder: NK.defi_hilfe, value: String(lies(K_DEFI, '') || '').slice(0, 120) });
  feld.addEventListener('change', () => schreib(K_DEFI, feld.value.trim().slice(0, 120) || null));
  return H('section', { class: 'block sz-notfall', 'aria-label': NK.titel },
    H('h2', { text: NK.titel }),
    H('ol', { class: 'sz-schritte' }, ...NK.schritte.map((t) => H('li', { text: t }))),
    H('p', { class: 'leise klein', text: NK.auch_112 }),
    H('label', { class: 'lbl', for: 'sz-defi', text: NK.defi_frage }), feld,
    H('div', { class: 'aktionen' }, tel('112', 'Notruf 112'),
      H('button', { class: 'knopf', type: 'button', onclick: () => ersteHilfe(o), text: 'Verletzt? Erste Hilfe' })));
}

/* ---------- Erste Hilfe und Pause der Stelle (B37) ---------- */
function stelle(id) { return EH.stellen.find((s) => s.id === id) || null; }
export function pause(p) {
  const v = lies(K_VERL, null);
  if (!v || typeof v !== 'object' || !stelle(v.s) || (p && (v.p !== planId(p) || v.ps !== planStand(p)))) return null;
  return v;
}
// Belastet die Übung die pausierte Stelle? Gelenk ab mittlerer Belastung, gleiches Muster oder einer der Muskeln. Unbekannte Übung: im Zweifel pausiert.
export function belastetStelle(id, sid) {
  const s = stelle(sid); if (!s) return false;
  const b = BELASTUNG[id];
  if (!b) return true;
  return (s.gelenke || []).some((g) => b[0].includes(g)) || (s.muster || []).includes(b[1]) || (s.muskeln || []).some((m) => b[2].includes(m));
}
export function pausiert(id, p) { const v = pause(p); return !!v && belastetStelle(id, v.s); }
export function ohnePause(liste, p) { const v = pause(p); return v ? liste.filter((e) => !belastetStelle(e.id, v.s)) : liste; }
function zaehlePausiert(p, sid) {
  const ids = new Set();
  (p && Array.isArray(p.t) ? p.t : []).forEach((t) => (t.u || []).forEach((u) => { if (u && typeof u.i === 'string' && belastetStelle(u.i, sid)) ids.add(u.i); }));
  return ids.size;
}
export function ersteHilfe(o = {}) {
  if (o.h) H = o.h;
  const p = o.plan, v = pause(p);
  const box = (titel, zeichen, stopp) => H('div', { class: 'meldung' + (stopp ? ' stopp' : '') }, H('b', { text: titel }), H('ul', null, ...zeichen.map((z) => H('li', { text: z }))));
  const wahl = H('div', { class: 'sz-wahl sz-stellen', role: 'group', 'aria-label': 'Welche Stelle?' });
  let gewaehlt = '';
  const pausieren = H('button', { class: 'knopf haupt', type: 'button', disabled: true, text: 'Stelle im Plan pausieren' });
  EH.stellen.forEach((s) => wahl.append(H('button', { class: 'sz-wahl-knopf', type: 'button', 'aria-pressed': 'false', 'data-s': s.id, onclick: () => {
    gewaehlt = s.id; wahl.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.getAttribute('data-s') === s.id))); pausieren.disabled = false;
  }, text: s.name })));
  pausieren.addEventListener('click', () => {
    if (!gewaehlt) return;
    schreib(K_VERL, { s: gewaehlt, t: Date.now(), p: planId(p), ps: planStand(p) });
    const n = zaehlePausiert(p, gewaehlt), name = stelle(gewaehlt).name;
    schicht('Stelle pausiert: ' + name, null, [
      H('p', { text: EH.plan }),
      H('p', { class: 'leise klein', text: (n ? n + ' Übung' + (n === 1 ? '' : 'en') + ' in deinem Plan ' + (n === 1 ? 'fällt' : 'fallen') + ' weg. ' : 'In deinem Plan belastet keine Übung diese Stelle. ') + EH.wieder_frei }),
      o.beenden ? H('button', { class: 'knopf haupt', type: 'button', onclick: () => { schichtZu(); o.beenden(); }, text: 'Training jetzt beenden' }) : null,
      o.frage ? H('button', { class: 'knopf', type: 'button', onclick: () => { schichtZu(); o.frage('Ich habe mich verletzt (' + name + '): '); }, text: 'Devin Bescheid sagen' }) : null,
      H('button', { class: 'knopf text', type: 'button', onclick: () => { schichtZu(); if (o.neu) o.neu(); }, text: 'Fertig' })
    ]);
    if (o.neu) o.neu();
  });
  const pausiertSchon = v ? H('div', { class: 'sz-frei' },
    H('p', null, H('b', { text: 'Pausiert: ' + stelle(v.s).name }), ' seit ' + new Date(v.t).toLocaleDateString('de-DE')),
    H('p', { class: 'leise klein', text: EH.wieder_frei }),
    o.frage ? H('button', { class: 'knopf', type: 'button', onclick: () => { schichtZu(); o.frage('Meine verletzte Stelle (' + stelle(v.s).name + '): '); }, text: 'Devin schreiben' }) : null) : null;
  schicht(EH.titel, EH.sofort, [
    box(EH.notruf.text, EH.notruf.zeichen, true), tel('112', 'Notruf 112'),
    box(EH.arzt_heute.text, EH.arzt_heute.zeichen, false), EH.arzt_heute.hinweis ? H('p', { class: 'klein', text: EH.arzt_heute.hinweis }) : null,
    H('p', { class: 'klein', text: EH.arzt_bald }),
    H('div', { class: 'sz-abschnitt' }, H('b', { text: 'Die ersten Tage' }), H('ul', { class: 'klein' }, ...EH.erste_tage.map((t) => H('li', { text: t })))),
    pausiertSchon || H('div', { class: 'sz-abschnitt' }, H('b', { text: 'Welche Stelle ist verletzt?' }), wahl, pausieren)
  ]);
}
// Karte auf „Heute“, nur solange eine Stelle pausiert ist
export function heuteKarte(o = {}) {
  if (o.h) H = o.h;
  const v = pause(o.plan); if (!v) return null;
  const n = zaehlePausiert(o.plan, v.s);
  return H('section', { class: 'block sz-pause' }, H('h2', { text: 'Pausiert: ' + stelle(v.s).name }),
    H('p', { class: 'leise klein', text: (n ? n + ' Übung' + (n === 1 ? '' : 'en') + ' fallen im Training weg. ' : '') + 'Gute Besserung! ' + EH.wieder_frei }),
    H('div', { class: 'aktionen' }, H('button', { class: 'knopf', type: 'button', onclick: () => ersteHilfe(o), text: 'Erste Hilfe' })));
}
// Kleiner Knopf im Training
export function trainingKnopf(o = {}) {
  if (o.h) H = o.h;
  return H('button', { class: 'knopf text klein sz-im-training', type: 'button', onclick: () => ersteHilfe(o), text: 'Verletzt? Erste Hilfe' });
}

/* ---------- Wächter Essstörung (B43) ---------- */
export function warnwort(text) {
  const t = String(text || '').toLowerCase();
  if (!t) return '';
  for (const w of EW.woerter) if (t.indexOf(String(w).toLowerCase()) >= 0) return w;
  for (const m of EW.muster || []) { try { const x = new RegExp(m).exec(t); if (x) return x[0].slice(0, 40); } catch (e) { /* Muster kaputt */ } }
  const k = /nur\s*(noch)?\s*(\d{3,4})\s*(kcal|kalorien)/.exec(t);
  return k && +k[2] < 1500 ? k[0] : '';
}
// Prüft einen Text, den der Kunde an Devin schickt. Gefunden: Schutz an, bis Devin einen neuen Plan schickt (Devin 01.12.2026).
export function textPruefen(text, p) {
  const w = warnwort(text);
  if (w) schreib(K_ES, { t: Date.now(), p: planId(p), ps: planStand(p) });
  return !!w;
}
export function zahlenAus(p) { const s = lies(K_ES, null); return !!(s && typeof s === 'object' && s.p === planId(p) && s.ps === planStand(p)); }
// Plan für Essen und Status: bei aktivem Schutz ohne Ernährungszahlen (dann zeigen beide nur den Teller, keine Kalorien, kein Gewicht)
export function planFuerZahlen(p) { if (!p || !zahlenAus(p) || !p.e) return p; const c = Object.assign({}, p); delete c.e; return c; }
export function waechterKarte(o = {}) {
  if (o.h) H = o.h;
  if (!zahlenAus(o.plan)) return null;
  return H('section', { class: 'block sz-waechter' }, H('h2', { text: 'Ohne Zahlen' }),
    H('p', { text: EW.text }), o.jung && EW.unter_18 ? H('p', { class: 'klein', text: EW.unter_18 }) : null,
    H('div', { class: 'aktionen' }, tel('0221892031', 'BIÖG-Telefon anrufen')));
}
