// DK Coach — Farben des Rundgangs (31.12.2026, Devin: „Rot passt nicht da rein. Einfach edel machen. Also wir lassen es Gold … die Platten weiß … das Logo überall weiß“).
// Ändert nur die Farbwerte der Stoffe im Speicher dieser Seite. Form und Licht des Studios bleiben, die Startseite bleibt, wie sie ist.
export const GOLD = 0xc99a52, WEISS = 0xffffff, SCHWARZ = 0x0b0c0e;
export const LICHT = { neutral: 0.45, bogen: [0.50, 0.335, 0.165] };   // warmes Licht wird etwas weißer, der Bogen am Eingang ist gold
export function faerben(S) {
  const f = (n, o) => Object.assign(S[n], o);
  f('gold', { f: [0.72, 0.49, 0.22] }); f('bronze', { f: [0.50, 0.335, 0.165] }); f('creme', { f: [0.060, 0.059, 0.060] }); f('taupe', { f: [0.055, 0.054, 0.055] }); f('logo', { f: [3.6, 3.6, 3.6], glanz: 0.1 }); f('scheibe', { f: [0.80, 0.79, 0.77], glanz: 0.1 });
  f('boden', { f: [0.028, 0.029, 0.031] }); f('weg', { f: [0.058, 0.059, 0.062] }); f('decke', { f: [0.050, 0.050, 0.052] }); f('dach', { f: [0.040, 0.040, 0.043] });
  f('fassade', { f: [0.034, 0.034, 0.036] }); f('wand', { f: [0.046, 0.046, 0.048] }); f('lamelle', { f: [0.050, 0.050, 0.052] }); f('braun', { f: [0.048, 0.047, 0.048] }); f('spind', { f: [0.050, 0.050, 0.053] });
  f('led', { leucht: [[13, 8.8, 4.6], [12, 8.0, 4.0]] }); f('strahler', { leucht: [[60, 54, 46], [32, 28, 23]] }); f('ledDecke', { leucht: [[12.5, 12.0, 11.2], [9.5, 9.0, 8.3]] }); f('lampe', { leucht: [[14, 11.5, 8.4], [11, 8.6, 5.8]] });
}
