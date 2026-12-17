// Gast-Regeln (15.12.2026): Was der Trainingspartner ohne Konto anders macht als der Kunde.
// Wir kennen sein Alter nicht. Darum gilt für ihn dieselbe Grenze wie im Generator bei unbekanntem Alter
// (app/engine.js, „Sprünge erst ab 18“, Liste SPRUENGE). Der Ersatz ist das Feld „regression“ aus wissen/daten.
// test/pruefe-gast-regeln.mjs vergleicht beides mit dem Projekt und schlägt an, sobald sich dort etwas ändert.

// Übung erst ab 18 → leichtere Übung für den Gast
export const AB_18 = {
  sprung_kniebeuge: 'kniebeuge_kg',
  box_sprung: 'step_up',
  sprung_ausfallschritt: 'ausfallschritt_rueckwaerts',
  plyo_liegestuetz: 'liegestuetz'
};

// Keine Maximalversuche und nichts nahe daran: Unter 8 Wiederholungen macht der Gast 8–12 mit leichterem Gewicht.
// Wert: wissen/daten/regeln_training.json → intensitaet.kraft.wdh_nach_level["1"]
export const GAST_WDH = [8, 12];

const hat = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
export const erstAb18 = (id) => hat(AB_18, id);
export const zuSchwer = (w, sek) => !sek && !!w && w[0] < GAST_WDH[0];

// Devin, 15.12.2026: „Höchstens 3“ Sätze je Übung für den Gast, weil wir sein Alter nicht kennen (wie der Generator unter 18).
export const GAST_SAETZE = 3;

/* Aus den Übungen des Trainings (LAUF.uebungen bzw. Plan) wird der Sitzungsplan. Nur diese Felder gehen raus:
   i Übungs-ID, s Sätze, w [von, bis] Wiederholungen oder Sekunden, k 1 = Sekunden, p Pause in Sekunden, g/gw/gs = Übung, Wiederholungen und Sätze für den Gast.
   Nie: Gewicht, Beschwerden, Hinweise, Namen, eigene Texte. */
export function sitzungsPlan(uebungen) {
  const ganz = (x, von, bis, sonst) => Math.min(bis, Math.max(von, Math.round(Number.isFinite(+x) ? +x : sonst)));   // gleiche Grenzen wie server-kern.js (GRENZEN) und kompakt.js
  return uebungen.map((u) => {
    const sek = u.k || u.sek ? 1 : 0, von = ganz(u.w && u.w[0], 1, 1000, 1), w = [von, ganz(u.w && u.w[1], von, 1000, von)];
    const e = { i: /^[a-z0-9_]{1,60}$/.test(u.i) ? u.i : 'eigene', s: ganz(u.s, 1, 20, 1), w, k: sek, p: ganz(u.p, 0, 3600, 60) };   // „eigene“: von Devin frei benannt, der Name bleibt auf dem Handy des Kunden
    if (erstAb18(e.i)) e.g = AB_18[e.i];
    if (zuSchwer(w, sek)) e.gw = GAST_WDH.slice();
    if (e.s > GAST_SAETZE) e.gs = GAST_SAETZE;
    return e;
  });
}

// Der Server prüft selbst nach: Ein Plan, der dem Gast etwas ab 18 oder mehr als 3 Sätze gibt, wird nicht angenommen.
export function gastSicher(plan) {
  return plan.every((u) => !erstAb18(u.g || u.i) && (u.gs || u.s) <= GAST_SAETZE && (!zuSchwer(u.w, u.k) || (!!u.gw && !zuSchwer(u.gw, u.k))));
}
