// DK Coach — Lauf einschicken (04.12.2026, Devins Fragekarte): Läufe auf diesem Handy merken, prüfen und kurz bewerten.
// Nur Regeln und Zahlen. Kein Netz, keine Seite, kein Zufall: Darum lässt sich alles mit Node prüfen (werkzeug/pruefe-lauf.mjs).
// Schutzregeln (Devin 04.12.2026, auch unter 18):
//  - Punkte gibt spiel.js (20 je km) und zählt sie in den Tagesdeckel von 250. Hier wird nur entschieden, OB ein Lauf zählt.
//  - Unplausibel (Pace außerhalb 2:30–15:00 min/km, mehr als 50 km, derselbe Screenshot zweimal) zählt nicht und bekommt einen freundlichen Hinweis.
//  - Keine Strafen, nichts per Zufall, kein Vergleich mit anderen. Gesundheit und Beschwerden gehen immer an Devin (die Seite bietet „Devin schreiben“).
//  - Gespeichert werden nur Datum, Distanz, Zeit, Punkte und zwei Prüfsummen des Bildes. Das Bild selbst bleibt nie liegen.
// Fachlich (A-Lizenz-Skill, Module 06 und 09): Freizeitläufer laufen am besten den größten Teil locker (Q14, Q15, Evidenz A/B), „locker“ heißt:
// sprechen geht (Sprechtest, Q3, A). Große Sprünge beim Wochenumfang vermeiden; die Faustregel „höchstens etwa 10 % pro Woche“ ist Praxis (Modul 09, Q23, Evidenz D).

export const VERSION = 1;
export const SCHLUESSEL = 'dk_laeufe';
export const REGELN = Object.freeze({
  paceMin: 150,      // 2:30 min/km: schneller läuft kaum jemand, das ist eher ein Lesefehler oder Rad
  paceMax: 900,      // 15:00 min/km: langsamer ist eher Gehen
  kmMin: 0.5,        // darunter ist es kein Lauf zum Einschicken
  kmMax: 50,         // Devin 04.12.2026: bis 50 km
  steigerung: 0.10,  // Hinweis, wenn die Lauf-Woche mehr als 10 % über der letzten liegt (nur Hinweis, nie eine Sperre)
  aehnlich: 4,       // Bild-Prüfsumme (256 Bit): bis zu so vielen anderen Bits allein gilt es als derselbe Screenshot
  aehnlichMitWerten: 38   // … und bis zu so vielen, wenn dazu dieselben Werte gelesen wurden (gemessen an 82 Kopien: neu gespeichert, halb und auf 42 % verkleinert bis 35 Bit;
                          // verschiedene Screenshots mit zufällig denselben Werten erst ab 41 Bit; BERICHT.md)
});
export const GRENZEN = Object.freeze({ laeufe: 100, text: 30000, summe: 1e6 });

/* ---------- Prüfen ---------- */
const istObjekt = (o) => { if (o === null || typeof o !== 'object' || Array.isArray(o)) return false; const p = Object.getPrototypeOf(o); return p === Object.prototype || p === null; };
const ganz = (x, von, bis) => (Number.isInteger(x) && x >= von && x <= bis ? x + 0 : null);
const zahl = (x, von, bis) => (typeof x === 'number' && Number.isFinite(x) && x >= von && x <= bis ? x + 0 : null);
function datumPruefen(s) {
  const m = typeof s === 'string' ? /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s) : null;
  if (!m) return null;
  const j = +m[1], mo = +m[2], t = +m[3], d = new Date(Date.UTC(j, mo - 1, t));
  return j >= 2000 && j <= 2100 && d.getUTCFullYear() === j && d.getUTCMonth() === mo - 1 && d.getUTCDate() === t ? j + '-' + mo + '-' + t : null;
}
const HEX = (n) => new RegExp('^[0-9a-f]{' + n + '}$');
const H32 = HEX(32), H64 = HEX(64);
function laufPruefen(x) {
  if (!istObjekt(x)) return null;
  const l = { d: datumPruefen(x.d), km: zahl(x.km, 0, 100), s: ganz(x.s, 0, 48 * 3600), p: ganz(x.p, 0, 10000), h: typeof x.h === 'string' && H32.test(x.h) ? x.h : null,
    b: typeof x.b === 'string' && H64.test(x.b) ? x.b : null, z: x.z === true || x.z === false ? x.z : null,
    lk: x.lk === undefined ? -1 : zahl(x.lk, -1, 1000), ls: x.ls === undefined ? -1 : ganz(x.ls, -1, 48 * 3600) };   // gelesene Werte (−1 = nicht gelesen), nur für die Doppelt-Prüfung
  for (const k of Object.keys(l)) if (l[k] === null) return null;
  return l;
}
const leererStand = () => ({ laeufe: [], summe: { km: 0, anzahl: 0, punkte: 0 } });
function pruefe(roh) {
  if (typeof roh === 'string') { if (roh.length > GRENZEN.text) return null; roh = JSON.parse(roh); }
  if (!istObjekt(roh) || roh.v !== VERSION || !Array.isArray(roh.laeufe) || roh.laeufe.length > GRENZEN.laeufe || !istObjekt(roh.summe)) return null;
  const laeufe = [];
  for (let i = 0; i < roh.laeufe.length; i++) { const l = laufPruefen(roh.laeufe[i]); if (!l) return null; laeufe.push(l); }
  const summe = { km: zahl(roh.summe.km, 0, GRENZEN.summe), anzahl: ganz(roh.summe.anzahl, 0, GRENZEN.summe), punkte: ganz(roh.summe.punkte, 0, GRENZEN.summe) };
  if (summe.km === null || summe.anzahl === null || summe.punkte === null) return null;
  return { laeufe, summe };
}

/* ---------- Speicher: ein Schlüssel, nur Text. Tests tauschen ihn aus (setzeSpeicher), im Browser ist es localStorage. ---------- */
const istSpeicher = (s) => !!s && typeof s.lies === 'function' && typeof s.schreibe === 'function';
const browserSpeicher = {
  lies() { try { return typeof localStorage === 'undefined' ? null : localStorage.getItem(SCHLUESSEL); } catch (e) { return null; } },
  schreibe(k, text) { try { if (typeof localStorage === 'undefined') return false; localStorage.setItem(SCHLUESSEL, text); return true; } catch (e) { return false; } }
};
let eingesetzt = null;
export function setzeSpeicher(s) { eingesetzt = istSpeicher(s) ? s : null; }
const speicherWahl = (s) => (istSpeicher(s) ? s : eingesetzt || browserSpeicher);
function lesen(sp) {   // null = kaputt (gilt als leer), undefined = nicht lesbar (dann nichts schreiben)
  let roh; try { roh = sp.lies(SCHLUESSEL); } catch (e) { return undefined; }
  if (roh == null) return leererStand();
  try { return pruefe(roh); } catch (e) { return null; }
}
function schreiben(sp, s) {
  try { const text = JSON.stringify({ v: VERSION, laeufe: s.laeufe, summe: s.summe }); if (text.length > GRENZEN.text) return false; return sp.schreibe(SCHLUESSEL, text) !== false; } catch (e) { return false; }
}
export function stand(speicher) { try { return lesen(speicherWahl(speicher)) || leererStand(); } catch (e) { return leererStand(); } }

/* ---------- Zeit wie in spiel.js: Tag in Ortszeit, Woche Montag bis Sonntag ---------- */
function zeitVon(jetzt) {
  const ms = Number.isFinite(jetzt) && jetzt > 9.47e11 && jetzt < 4.1e12 ? jetzt : Date.now();
  const d = new Date(ms), j = d.getFullYear(), m = d.getMonth(), t = d.getDate();
  return { ms, tag: j + '-' + (m + 1) + '-' + t, woche: wocheVon(j, m, t), tagNr: Math.floor(Date.UTC(j, m, t) / 864e5) };
}
const wocheVon = (j, m, t) => Math.floor((Date.UTC(j, m, t) / 864e5 + 3) / 7);
const tagTeile = (s) => { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s); return m ? [+m[1], +m[2] - 1, +m[3]] : null; };
const wocheAus = (s) => { const t = tagTeile(s); return t ? wocheVon(t[0], t[1], t[2]) : -1; };
const tagNrAus = (s) => { const t = tagTeile(s); return t ? Math.floor(Date.UTC(t[0], t[1], t[2]) / 864e5) : -1; };

/* ---------- Bild-Prüfsummen ---------- */
export function bitAbstand(a, b) {   // Hamming-Abstand zweier gleich langer Hex-Texte
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return Infinity;
  let n = 0;
  for (let i = 0; i < a.length; i++) { let x = parseInt(a[i], 16) ^ parseInt(b[i], 16); while (x) { n += x & 1; x >>= 1; } }
  return n;
}

/* ---------- Prüfen, ob ein Lauf zählt ---------- */
// l: { km, sek, h (32 Hex: SHA-256 des Bildes, gekürzt), b (64 Hex: Bild-Prüfsumme 16×16), lk, ls (gelesen) }. Antwort: { ok, grund, text }
export function plausibel(l, speicher) {
  const R = REGELN;
  if (!l || !Number.isFinite(l.km) || !Number.isFinite(l.sek)) return { ok: false, grund: 'werte', text: 'Trag bitte Distanz und Zeit ein.' };
  if (l.km < R.kmMin) return { ok: false, grund: 'kurz', text: 'Ein Lauf zählt ab ' + String(R.kmMin).replace('.', ',') + ' km. Beim nächsten Mal klappt das bestimmt.' };
  if (l.km > R.kmMax) return { ok: false, grund: 'weit', text: 'Mehr als ' + R.kmMax + ' km auf einmal nimmt die App nicht an. Stimmt die Distanz? Sonst schreib Devin.' };
  const pace = l.sek / l.km;
  if (pace < R.paceMin) return { ok: false, grund: 'schnell', text: 'Das wären unter 2:30 Minuten pro Kilometer. Das passt eher zu Rad oder einem Lesefehler. Prüf bitte Distanz und Zeit.' };
  if (pace > R.paceMax) return { ok: false, grund: 'langsam', text: 'Das wären über 15 Minuten pro Kilometer, das ist eher Gehen. Gehen zählt hier nicht, ist aber trotzdem gut für dich.' };
  const st = stand(speicher);
  for (const x of st.laeufe) if (doppelt(l, x)) return { ok: false, grund: 'doppelt', text: 'Diesen Lauf hast du schon eingeschickt. Jeder Lauf zählt einmal. Schick gern deinen nächsten!' };
  return { ok: true, grund: '', text: '' };
}
// Derselbe Screenshot? neu: { km, sek, h, b, lk, ls } (lk/ls = von der Texterkennung gelesen, sonst −1), alt: gespeicherter Lauf.
// 1. dieselbe Datei · 2. fast dasselbe Bild · 3. ähnliches Bild und dieselben gelesenen Werte (auch wenn der Kunde sie danach geändert hat)
// · 4. ähnliches Bild und dieselben bestätigten Werte. Verschiedene Läufe derselben App unterscheiden sich in den Zahlen, darum zählen die Werte mit.
const gleich = (km1, s1, km2, s2) => km1 >= 0 && km2 >= 0 && s1 >= 0 && s2 >= 0 && Math.abs(km1 - km2) < 0.015 && Math.abs(s1 - s2) <= 1;
export function doppelt(neu, x) {
  if (!neu || !x) return false;
  if (neu.h && x.h === neu.h) return true;
  const bits = neu.b ? bitAbstand(x.b, neu.b) : Infinity;
  if (bits <= REGELN.aehnlich) return true;
  if (bits > REGELN.aehnlichMitWerten) return false;
  const lk = Number.isFinite(neu.lk) ? neu.lk : -1, ls = Number.isFinite(neu.ls) ? neu.ls : -1;
  return gleich(lk, ls, x.lk, x.ls) || gleich(neu.km, neu.sek, x.km, x.s);
}

/* ---------- Merken (erst nach plausibel(), vor dem Punkte-Vergeben: So zählt ein Lauf nie doppelt) ---------- */
export function merken(l, jetzt = Date.now(), speicher) {
  try {
    const sp = speicherWahl(speicher), alt = lesen(sp);
    if (alt === undefined || !plausibel(l, sp).ok) return false;
    const s = alt || leererStand(), zeit = zeitVon(jetzt);
    const lk = Number.isFinite(l.lk) ? Math.round(l.lk * 100) / 100 : -1, ls = Number.isFinite(l.ls) ? Math.round(l.ls) : -1;
    const eintrag = laufPruefen({ d: zeit.tag, km: Math.round(l.km * 100) / 100, s: Math.round(l.sek), p: 0, h: l.h, b: l.b, z: l.korrigiert === true, lk, ls });
    if (!eintrag) return false;
    const laeufe = s.laeufe.concat([eintrag]); while (laeufe.length > GRENZEN.laeufe) laeufe.shift();
    const summe = { km: Math.min(GRENZEN.summe, Math.round((s.summe.km + eintrag.km) * 100) / 100), anzahl: Math.min(GRENZEN.summe, s.summe.anzahl + 1), punkte: s.summe.punkte };
    return schreiben(sp, { laeufe, summe });
  } catch (e) { return false; }
}
// Punkte aus spiel.js beim letzten Lauf eintragen (nur zur Anzeige auf der Rang-Seite)
export function punkteMerken(plus, speicher) {
  try {
    const sp = speicherWahl(speicher), s = lesen(sp);
    if (!s || !s.laeufe.length || !Number.isInteger(plus) || plus < 0) return false;
    const letzter = s.laeufe[s.laeufe.length - 1];
    letzter.p = Math.min(10000, letzter.p + plus);
    s.summe.punkte = Math.min(GRENZEN.summe, s.summe.punkte + plus);
    return schreiben(sp, s);
  } catch (e) { return false; }
}

/* ---------- Kurze Bewertung (immer gleich für gleiche Daten) ---------- */
const komma1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
const komma2 = (x) => (Math.round(x * 100) / 100).toFixed(2).replace('.', ',');
const zwei = (n) => String(n).padStart(2, '0');
const zeitT = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60; return h ? h + ':' + zwei(m) + ':' + zwei(r) : m + ':' + zwei(r); };

// l: { km, sek } (der neue Lauf, schon gemerkt oder nicht), o: { jung (unter 18 oder unbekannt), beschwerden, jetzt }
// Antwort: { kopf, zeilen: [Text], woche: { jetzt, letzte, hinweis } , gesundheit: Text | null }
export function bewertung(l, o = {}, speicher) {
  const zeit = zeitVon(o.jetzt), st = stand(speicher);
  const pace = l.sek / l.km;
  // Der neue Lauf liegt vielleicht schon in der Liste (gemerkt), dann nicht doppelt zählen
  const alle = st.laeufe.slice(), letzter = alle[alle.length - 1];
  const schonDrin = !!letzter && letzter.d === zeit.tag && Math.abs(letzter.km - l.km) < 0.006 && Math.abs(letzter.s - l.sek) <= 1;
  const vorher = schonDrin ? alle.slice(0, -1) : alle;
  const kopf = 'Stark gelaufen! ' + komma2(l.km) + ' km in ' + zeitT(l.sek) + ' (' + zeitT(pace) + ' /km).';
  const zeilen = [];
  // Beschwerden: keine Trainingstipps, nur der Weg zu Devin
  if (o.beschwerden) {
    return { kopf: 'Lauf eingetragen: ' + komma2(l.km) + ' km in ' + zeitT(l.sek) + '.', zeilen: ['Danke, dass du es sagst. Schreib Devin kurz, was wehtut und seit wann. Bis er sich meldet, lieber Pause vom Laufen. Bei starken Schmerzen geh bitte zur Ärztin oder zum Arzt.'],
      woche: wocheRechnen(vorher, l, zeit), gesundheit: 'Beim Laufen hatte ich Beschwerden: ' };
  }
  const letzte5 = vorher.slice(-5);
  if (!letzte5.length) zeilen.push('Dein erster Lauf hier. Ab dem nächsten siehst du, wie sich dein Tempo entwickelt.');
  else {
    const schnitt = letzte5.reduce((a, x) => a + x.s, 0) / letzte5.reduce((a, x) => a + x.km, 0), diff = pace - schnitt, schwelle = Math.max(5, schnitt * 0.02);
    const kmSchnitt = letzte5.reduce((a, x) => a + x.km, 0) / letzte5.length, lang = l.km >= kmSchnitt * 1.3 && l.km - kmSchnitt >= 1.5;
    const laengster = vorher.length >= 2 && l.km > Math.max(...vorher.map((x) => x.km)) + 0.005;
    const n = letzte5.length, nText = n === 1 ? 'deinem letzten Lauf' : 'dem Schnitt deiner letzten ' + n + ' Läufe';
    if (laengster) zeilen.push('Dein längster Lauf bisher. Richtig gut!');
    else if (lang) zeilen.push('Ein langer Lauf: ' + komma1(l.km) + ' km, deutlich mehr als sonst (' + komma1(kmSchnitt) + ' km).');
    if (diff <= -schwelle) zeilen.push(Math.round(-diff) + ' Sekunden pro km schneller als ' + nText + '. Stark! Der nächste Lauf darf wieder locker sein: Die meisten Läufe ruhig, nur wenige schnell, so wirst du am besten fitter.');
    else if (diff >= schwelle) zeilen.push(lang || laengster ? 'Ruhigeres Tempo als sonst, bei der Länge genau richtig.' : 'Ruhiger als ' + nText + '. Lockere Läufe sind die Grundlage: Du solltest dabei noch sprechen können.');
    else zeilen.push('Tempo wie bei ' + nText + ': schön gleichmäßig.');
    // Erholung: gestern oder heute schon gelaufen und dieser Lauf war schnell oder lang
    const zuletzt = vorher[vorher.length - 1], abstandTage = zuletzt ? zeit.tagNr - tagNrAus(zuletzt.d) : 99;
    if (abstandTage <= 1 && (diff <= -schwelle || lang || laengster)) zeilen.push('Du bist ' + (abstandTage === 0 ? 'heute schon' : 'gestern auch') + ' gelaufen. Gönn deinem Körper jetzt einen Ruhetag oder einen ganz lockeren Tag.');
    if (abstandTage >= 14 && abstandTage < 99) zeilen.push('Schön, dass du wieder läufst. Nach einer Pause die ersten Läufe locker und etwas kürzer halten.');
  }
  const woche = wocheRechnen(vorher, l, zeit);
  if (woche.hinweis) zeilen.push(woche.hinweis + (o.jung ? ' Gerade unter 18 gilt: lieber langsam steigern.' : ''));
  return { kopf, zeilen, woche, gesundheit: null };
}
// Lauf-Kilometer dieser Woche (mit dem neuen Lauf) und der letzten. Hinweis nur, wenn letzte Woche gelaufen wurde und diese mehr als 10 % darüber liegt.
function wocheRechnen(vorher, l, zeit) {
  let jetzt = l.km, letzte = 0;
  for (const x of vorher) { const w = wocheAus(x.d); if (w === zeit.woche) jetzt += x.km; else if (w === zeit.woche - 1) letzte += x.km; }
  const hinweis = letzte > 0 && jetzt > letzte * (1 + REGELN.steigerung) + 1e-9
    ? 'Diese Woche schon ' + komma1(jetzt) + ' km, letzte Woche ' + komma1(letzte) + ' km. Große Sprünge lieber vermeiden: Steiger deine Lauf-Kilometer pro Woche um höchstens etwa 10 %.'
    : null;
  return { jetzt: Math.round(jetzt * 100) / 100, letzte: Math.round(letzte * 100) / 100, hinweis };
}

// Für die Rang-Seite: Summe und diese Woche
export function ueberblick(jetzt = Date.now(), speicher) {
  const st = stand(speicher), zeit = zeitVon(jetzt);
  const woche = st.laeufe.filter((x) => wocheAus(x.d) === zeit.woche).reduce((a, x) => a + x.km, 0);
  return { punkte: st.summe.punkte, km: st.summe.km, anzahl: st.summe.anzahl, wocheKm: Math.round(woche * 100) / 100 };
}
