// DK Coach — Flamme und Füttern (31.12.2026, Devin: „solange du den am Leben hältst, kriegst du Flammen“, „deine Flamme geht in 3 Stunden aus“, „Proteine, die musst du füttern und auch essen“).
// Nur Rechnen: kein DOM, kein Netz, kein Speicher. Die Ansicht steht in coach-raum.js.
// Leitplanken (viele Kunden sind unter 18):
//  - Er wird höchstens müde. Nie krank, nie dicker oder dünner, er stirbt nie. Kein Wort über Kalorien, Gewicht oder Aussehen. Nichts zu kaufen.
//  - Ein Tag zählt, wenn eine Aufgabe weniger als alle geschafft ist (2 von 3). Ruhetage zählen mit einem Spaziergang, niemand muss jeden Tag trainieren.
//  - Wer krank ist oder eine Pause braucht, tippt auf „Pause“: Die Flamme steht still, bis man zurück ist, auch wenn die App tagelang zu bleibt.
//  - Eiweiß in Portionen (eine Handfläche), nie in Gramm. Hat der Wächter die Zahlen ausgeschaltet, gibt es keine Essens-Aufgabe.

export const schluessel = (p) => 'dk_flamme_' + p.id;   // je Plan: Zwei Konten auf einem Handy teilen sich keine Flamme
export const JOKER_MAX = 3, JOKER_ALLE = 7;     // so viele Joker höchstens; nach so vielen geschafften Tagen kommt einer dazu
export const PORTIONEN = 3, GLAS = 250, GLAESER = 6;   // 6 Gläser = 1,5 Liter (Richtwert der DGE), derselbe Zähler wie unter „Essen“
export const WARN_AB = 6, DRINGEND_AB = 3;      // Stunden vor Mitternacht
const BEHALTEN = 70;                            // so viele Tage bleiben gespeichert

const ganz = (x, von, bis, sonst) => (Number.isInteger(x) && x >= von && x <= bis ? x : sonst);
const zwei = (n) => String(n).padStart(2, '0');
export const iso = (d) => d.getFullYear() + '-' + zwei(d.getMonth() + 1) + '-' + zwei(d.getDate());
// Laufende Nummer des Kalendertags (Ortszeit): über UTC gerechnet, damit die Zeitumstellung keinen Tag verschluckt
export const tagNr = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
export const isoVonNr = (nr) => { const d = new Date(nr * 864e5); return d.getUTCFullYear() + '-' + zwei(d.getUTCMonth() + 1) + '-' + zwei(d.getUTCDate()); };

export const neu = () => ({ v: 1, flamme: 0, bis: null, joker: JOKER_MAX, seit: 0, rekord: 0, pause: null, tage: {}, melden: 0, gemeldet: '' });
// Der gespeicherte Stand, geprüft. Kaputtes gilt als neu.
export function stand(roh) {
  if (!roh || typeof roh !== 'object' || Array.isArray(roh) || roh.v !== 1) return neu();
  const flamme = ganz(roh.flamme, 0, 5000, 0), tage = {}, t = roh.tage && typeof roh.tage === 'object' && !Array.isArray(roh.tage) ? roh.tage : {};
  for (const k of Object.keys(t).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort().slice(-BEHALTEN)) {
    const d = t[k] && typeof t[k] === 'object' ? t[k] : {};
    tage[k] = { p: ganz(d.p, 0, 9, 0), b: d.b === 1 ? 1 : 0, ok: d.ok === 1 ? 1 : 0, frei: d.frei === 1 ? 1 : 0 };
  }
  return { v: 1, flamme, bis: ganz(roh.bis, 0, 60000, null), joker: ganz(roh.joker, 0, JOKER_MAX, JOKER_MAX), seit: ganz(roh.seit, 0, JOKER_ALLE, 0), rekord: Math.max(flamme, ganz(roh.rekord, 0, 5001, 0)), pause: ganz(roh.pause, 0, 60000, null),
    tage, melden: roh.melden === 1 ? 1 : 0, gemeldet: typeof roh.gemeldet === 'string' ? roh.gemeldet.slice(0, 10) : '' };
}
export const tag = (s, k) => s.tage[k] || (s.tage[k] = { p: 0, b: 0, ok: 0, frei: 0 });

// Eiweiß-Portionen aus den Einträgen unter „Essen“: je Mahlzeit eine ab 15 g, zwei ab 40 g. So zählt, was schon eingetragen ist, von selbst.
export function portionenAus(eintraege) {
  const m = {};
  for (const e of Array.isArray(eintraege) ? eintraege : []) if (e && typeof e.p === 'number' && e.p > 0) m[e.m || 0] = (m[e.m || 0] || 0) + e.p;
  return Object.values(m).reduce((n, g) => n + (g >= 40 ? 2 : g >= 15 ? 1 : 0), 0);
}

// Die Aufgaben für heute. o: { training (heute Trainingstag), trainiert, frei (Tages-Check rot), bewegt, ml, portionen, ohneEssen }
export function aufgaben(o) {
  const l = [], glas = Math.floor((o.ml || 0) / GLAS);
  if (!o.ohneEssen) l.push({ id: 'eiweiss', name: 'Eiweiß', wert: Math.min(PORTIONEN, o.portionen || 0), ziel: PORTIONEN });
  l.push({ id: 'wasser', name: 'Wasser', wert: Math.min(GLAESER, glas), ziel: GLAESER });
  if (o.frei) l.push({ id: 'bewegung', art: 'ruhe', name: 'Ausruhen', wert: 1, ziel: 1 });
  else if (o.training) l.push({ id: 'bewegung', art: 'training', name: 'Training', wert: o.trainiert ? 1 : 0, ziel: 1 });
  else l.push({ id: 'bewegung', art: 'gehen', name: '10 Minuten gehen', wert: o.bewegt || o.trainiert ? 1 : 0, ziel: 1 });
  for (const a of l) a.fertig = a.wert >= a.ziel;
  return l;
}
export const noetig = (liste) => Math.max(1, liste.length - 1);
// Ausruhen ist von selbst fertig, darum muss mindestens eine Sache wirklich getan sein
export const geschafft = (liste) => liste.filter((a) => a.fertig).length >= noetig(liste) && liste.some((a) => a.fertig && a.art !== 'ruhe');

// Vergangene Tage abrechnen. warOk(iso): zählt der Tag auch ohne Merker (z. B. Training und Wasser stehen schon in den anderen Speichern)? heuteOk: ist heute geschafft?
// Gibt { stand, flamme (mit heute), heute, neu: { joker, geschenkt, aus } }
export function rechne(alt, jetzt, heuteOk, warOk) {
  const s = Object.assign({}, alt), h = tagNr(jetzt), neues = { joker: 0, geschenkt: 0, aus: 0 };
  if (s.bis === null || s.bis > h) s.bis = h - 1;   // zum ersten Mal, oder die Uhr war vorgestellt
  if (s.bis > h - 1) s.bis = h - 1;
  const ok = (nr) => { const k = isoVonNr(nr), t = s.tage[k]; return !!(t && t.ok) || !(t && t.frei) && !!(warOk && warOk(k)); }, frei = (nr) => { const t = s.tage[isoVonNr(nr)]; return !!(t && t.frei); };
  const ab = Math.max(s.bis + 1, h - 2000);
  if (s.pause !== null && s.pause > h) s.pause = h;
  if (s.pause !== null) for (let nr = Math.max(s.pause, ab); nr < h; nr++) { const t = tag(s, isoVonNr(nr)); if (!t.ok) t.frei = 1; }   // Pause: diese Tage zählen weder dafür noch dagegen
  if (ab > s.bis + 1 && s.flamme && s.pause === null) { neues.aus = s.flamme; s.flamme = 0; s.seit = 0; }   // jahrelang weg
  for (let nr = ab; nr < h; nr++) {
    if (ok(nr)) { s.flamme++; s.seit++; if (s.seit >= JOKER_ALLE) { s.seit = 0; if (s.joker < JOKER_MAX) { s.joker++; neues.geschenkt++; } } continue; }
    if (frei(nr) || !s.flamme) continue;
    let fehlt = 1, bis = nr; while (bis + 1 < h && !ok(bis + 1)) { bis++; if (!frei(bis)) fehlt++; }
    if (fehlt <= s.joker) { s.joker -= fehlt; neues.joker += fehlt; } else { neues.aus = s.flamme; s.flamme = 0; s.seit = 0; }   // reichen die Joker nicht, bleiben sie für die nächste Flamme
    nr = bis;
  }
  s.bis = h - 1;
  const flamme = s.flamme + (heuteOk ? 1 : 0);
  s.rekord = Math.max(s.rekord, flamme);
  return { stand: s, flamme, heute: !!heuteOk, neu: neues };
}

// Wie lange brennt sie noch? Bis Mitternacht Ortszeit (an Tagen mit Zeitumstellung stimmt es auch).
export function restMs(jetzt) { return new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() + 1).getTime() - jetzt.getTime(); }
export function restText(ms) {
  const min = Math.max(1, Math.ceil(ms / 60000));
  if (min < 60) return min + (min === 1 ? ' Minute' : ' Minuten');
  const std = Math.round(min / 60); return std + (std === 1 ? ' Stunde' : ' Stunden');
}
// aus: keine Flamme · sicher: heute geschafft oder Pause · offen: noch Zeit · knapp: ab 18 Uhr · dringend: ab 21 Uhr
export function lage(flamme, heuteOk, frei, jetzt) {
  if (!flamme) return 'aus';
  if (heuteOk || frei) return 'sicher';
  const std = restMs(jetzt) / 36e5;
  return std <= DRINGEND_AB ? 'dringend' : std <= WARN_AB ? 'knapp' : 'offen';
}
// Wann soll heute die Meldung kommen? null = keine (keine Flamme, schon geschafft, schon gemeldet, schon Mitternacht)
export function meldenUm(s, flamme, heuteOk, frei, jetzt) {
  if (!s.melden || !flamme || heuteOk || frei || s.gemeldet === iso(jetzt)) return null;
  const um = jetzt.getTime() + restMs(jetzt) - DRINGEND_AB * 36e5;
  return Math.max(jetzt.getTime(), um);
}

// Was er sagt: kurz, freundlich, nie über Körper oder Gewicht. o: { name, stunde, liste, lage, rest, neu, joker, training, trainiert, frei }
export function spruch(o) {
  const n = o.name ? ', ' + o.name : '', fertig = o.liste.filter((a) => a.fertig).length, f = (id) => o.liste.find((a) => a.id === id), offen = (id) => f(id) && !f(id).fertig;
  if (o.neu && o.neu.aus) return 'Schön, dass du da bist' + n + '. Wir zünden sie neu an.';
  if (o.neu && o.neu.joker) return 'Ein Joker hat unsere Flamme gerettet.';
  if (o.frei) return 'Heute ruhen wir uns aus. Die Flamme wartet.';
  if (fertig === o.liste.length) return 'Alles geschafft' + n + '. Starker Tag!';
  if (o.lage === 'dringend') return 'Flamme geht in ' + o.rest + ' aus.';
  if (o.lage === 'sicher') return 'Die Flamme ist für heute sicher.';
  if (o.lage === 'knapp') return f('eiweiss') ? 'Heute fehlt noch was. Kurz füttern?' : 'Heute fehlt noch was. Das schaffen wir.';
  if (o.training && !o.trainiert && o.stunde >= 11) return 'Heute ist Training. Ich bin bereit.';
  if (offen('eiweiss') && f('eiweiss').wert === 0) return o.stunde < 11 ? 'Guten Morgen' + n + '. Was gibt es zum Frühstück?' : 'Ich hab Hunger. Was hast du gegessen?';
  if (offen('wasser')) return 'Ein Glas Wasser wäre jetzt gut.';
  return 'Läuft gut heute. Weiter so.';
}
// Wie er dasteht: stark (alles geschafft), muede (Flamme ist aus oder am Abend noch nichts getan), sonst ruhe
export function haltung(liste, lageJetzt, stunde, frei) {
  const fertig = liste.filter((a) => a.fertig).length;
  if (frei) return 'ruhe';
  if (fertig === liste.length) return 'stark';
  return lageJetzt === 'dringend' || (stunde >= 18 && !liste.some((a) => a.wert > 0)) ? 'muede' : 'ruhe';
}
