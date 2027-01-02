// Musik läuft weiter (02.01.2027, Kundenwunsch: „wenn DK Coach erklärt, konnte kein YouTube im Hintergrund laufen“).
// iPhone und iPad (Safari ab 16.4): „ambient“ mischt die Stimme mit dem, was schon läuft, statt es anzuhalten. „transient“ wäre passender, bleibt dort aber laut WebKit-Fehler 264473 stumm.
// Folge von „ambient“: Steht der Stummschalter am iPhone auf stumm, schweigt auch die Stimme. Darum sagt die Blase das dort dazu (STUMM_HINWEIS).
// Andere Browser kennen die Einstellung nicht: dort ändert sich nichts. Nach dem letzten Satz geht es zurück auf „auto“, sonst hört die Spracherkennung nichts.
const sitzung = () => (typeof navigator !== 'undefined' && navigator.audioSession) || null;
let offen = 0;
export const kannMischen = () => !!sitzung();
export const STUMM_HINWEIS = 'Kein Ton? Dann ist dein iPhone auf stumm.';
export function mischen() { offen++; const s = sitzung(); if (s) try { s.type = 'ambient'; } catch (e) { /* alter Browser: wie bisher */ } }
export function mischenAus() { offen = Math.max(0, offen - 1); const s = sitzung(); if (s && !offen) try { s.type = 'auto'; } catch (e) { /* egal */ } }
