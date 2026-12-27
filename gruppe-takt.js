// Gruppen-Rundlauf (27.12.2026): der Zeitplan. Reine Rechnung, kein DOM, kein Netz, keine eigene Uhr.
// Dieselbe Datei läuft auf dem Partner-Server und auf allen Handys. Darum sind sie immer an derselben Stelle: Der Server sagt nur, wann es losging,
// wie lange angehalten war und welches Tempo jeder Durchgang hat. Den Rest rechnet jedes Handy selbst, auch kurz ohne Netz.
//
// Plan  = { b: [[Station, Station, Station], …], w: ['a' | 'b' | 'c' | '', …], r: Durchgänge je Runde, t: Tempo am Anfang }
// Runde = drei Stationen. In jedem Schritt steht jeder an einer anderen Station, danach rücken alle eins weiter. So hat nie jemand dieselbe Übung wie ein anderer.

export const ROLLEN = ['a', 'b', 'c'];   // a = Gastgeber. Höchstens drei Leute
export const TEMPO = [[25, 25], [30, 20], [35, 20], [40, 20], [45, 15]];   // je Stufe: Sekunden Übung, Sekunden Wechsel
export const NEUE_RUNDE = [40, 35, 30, 30, 25];   // vor einer neuen Runde etwas länger: neue Stationen anschauen, trinken
export const WARM = 60, KALT = 45;   // Sekunden zusammen aufwärmen und auslaufen
export const GRENZEN = { runden: 6, durchgaenge: 3, sekunden: 45 * 60 };

// Nur diese Stationen gibt es. Der Server nimmt keinen Plan mit etwas anderem an. Welche Übung jemand dort macht, entscheidet sein eigenes Handy (gruppe-plan.js)
export const STATIONEN = ['kniebeugen', 'ausfallschritte', 'wandsitzen', 'beckenheben', 'wadenheben', 'liegestuetz', 'schultertippen', 'superman', 'vierfuessler', 'plank', 'seitstuetz', 'crunches', 'kaefer', 'twist', 'beinheben',
  'bergsteiger', 'hampelmann', 'hohe_knie', 'goblet', 'kreuzheben', 'stepups', 'rudern', 'curls', 'schulterdruecken', 'bankdruecken', 'farmer', 'dips'];

const ganz = (x, von, bis) => Number.isInteger(x) && x >= von && x <= bis;
export function planOk(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p) || Object.keys(p).some((k) => ['b', 'w', 'r', 't'].indexOf(k) < 0)) return false;
  if (!Array.isArray(p.b) || !ganz(p.b.length, 1, GRENZEN.runden) || !ganz(p.r, 1, GRENZEN.durchgaenge) || !ganz(p.t, 0, TEMPO.length - 1)) return false;
  if (!p.b.every((b) => Array.isArray(b) && b.length === 3 && new Set(b).size === 3 && b.every((s) => STATIONEN.indexOf(s) >= 0))) return false;
  if (!Array.isArray(p.w) || p.w.length !== p.b.length || !p.w.every((r) => r === '' || ROLLEN.indexOf(r) >= 0)) return false;
  return ablauf(p, tempoAnfang(p)).gesamt <= GRENZEN.sekunden;
}

export const tempoAnfang = (p) => Array(p.b.length * p.r).fill(p.t);   // ein Wert je Durchgang

/* Alle Abschnitte hintereinander, Zeiten in Sekunden ab dem Start:
   { art: 'warm' | 'wechsel' | 'arbeit' | 'kalt', ab, bis, b: Runde, d: Durchgang in der Runde, g: Durchgang gezählt über alles, i: Schritt 0–2, s: Station gezählt über alles, neu: neue Runde } */
export function ablauf(p, tempo) {
  const teile = []; let t = 0, s = 0;
  const dazu = (art, sek, o) => { teile.push({ art, ab: t, bis: t + sek, ...o }); t += sek; };
  dazu('warm', WARM);
  for (let b = 0; b < p.b.length; b++) for (let d = 0; d < p.r; d++) {
    const g = b * p.r + d, st = tempo[g];
    for (let i = 0; i < 3; i++, s++) {
      const neu = !d && !i;
      dazu('wechsel', neu ? NEUE_RUNDE[st] : TEMPO[st][1], { b, d, g, i, s, neu });
      dazu('arbeit', TEMPO[st][0], { b, d, g, i, s });
    }
  }
  dazu('kalt', KALT);
  return { teile, gesamt: t, stationen: s };
}
// Wer steht in Schritt i wo? Jeder eins versetzt
export const stationVon = (p, teil, rolle) => p.b[teil.b][(teil.i + ROLLEN.indexOf(rolle)) % 3];

/* z = { start, haltSumme, halt: { seit } | null } in ms Server-Zeit. Solange angehalten ist, steht die Zeit */
export const vergangen = (z, jetzt) => (z.halt ? z.halt.seit : jetzt) - z.start - z.haltSumme;
export function stelle(a, ms) {
  const sek = ms / 1000;
  if (sek < 0) return { nr: -1, teil: null, rest: -sek, vorbei: false };
  const nr = a.teile.findIndex((x) => sek < x.bis);
  return nr < 0 ? { nr: a.teile.length, teil: null, rest: 0, vorbei: true } : { nr, teil: a.teile[nr], rest: a.teile[nr].bis - sek, vorbei: false };
}

/* Tempo für den nächsten Durchgang aus den Stimmen des laufenden: −1 leicht, 0 passt, 1 hart.
   Leichter geht schnell, härter nur, wenn es allen zu leicht ist und mindestens zwei das sagen. Immer nur eine Stufe. */
export function tempoNach(tempo, stimmen) {
  const hart = stimmen.filter((x) => x > 0).length, leicht = stimmen.filter((x) => x < 0).length;
  if (hart * 2 >= stimmen.length && hart > 0) return Math.max(0, tempo - 1);
  if (stimmen.length >= 2 && leicht === stimmen.length) return Math.min(TEMPO.length - 1, tempo + 1);
  return tempo;
}
