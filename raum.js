// DK Coach — Trainingsraum (02.11.2026, Devin: „… einen Raum, wo die ganzen Geräte stehen … ein Weg … am Ende die Tür“, dann „wie ein kleines Videospiel … wie Mario, nächstes Level … nur in 3D … POV von oben … reingehen“).
// Der Trainingstag als kleines 3D-Spiel: Die Figur läuft von oben gesehen den Weg entlang von Station zu Station, an der Station taucht die Kamera ein und die Figur trainiert, am Ende geht es durch die Tür.
// Eine Ansicht (figur.js) zeichnet alles. Sie rechnet mit Figur und Gerät im Ursprung, darum bewegt sich nicht die Figur durch die Halle, sondern die Halle (Gruppe raum) wird unter ihr verschoben.
// An der Station liegt die Halle so, dass die Station im Ursprung liegt. Kamera (K), Figur (F, H) und Stationen rechnen in Hallen-Koordinaten: Eingang bei z > 0, der Weg führt nach -z.

const el = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; };
const glatt = (u) => u * u * (3 - 2 * u);
const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
const winkelDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const ruheL = (u, v) => { const s = Math.sin(u * 12.9898 + v * 78.233) * 43758.5453; return s - Math.floor(s); };   // fester „Zufall“ (Live-Gym: Marmor, Pflanzen, Deko)
const STILL = typeof window !== 'undefined' && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
// Reparatur 09.12.2026 (Hänger beim Öffnen von Gym und PR-Raum): Übersetzen in Portionen und Warten auf den Grafikchip ohne Anhalten, siehe figur.js
import { grafikFertig, sanftUebersetzen } from './figur.js';

// Halle und Kamera als reine Rechnung (ohne Browser): raumOeffnen baut die Halle damit, und messe-kamera.mjs prüft sie für jede Station und jeden Winkel.
// Maße seit 07.11.2026 (Paket G1, Devin: „der Raum soll größer sein“, die Kamera ging beim Drehen durch die Wand): Breite 20 statt 12 m, Stationen 3,6 statt 3,2 m neben dem Gang,
// Fach 6,2 statt 5,2 m, Wände 4,6 statt 3,2 m hoch und mit Decke. Die Kamera kreist an der Station mit Radius 3,7 bis 9,1 m (Handy hochkant, Median 6,4 m): Station bis Wand sind jetzt 6,25 statt 2,65 m.
// 16.11.2026 (Devin: „das Gym komplett größer … mehr Platz, dass du dich nicht so eng fühlst … dass du direkt die Maschinen siehst“): Breite 28 statt 20 m, Decke 5,6 statt 4,6 m, Fach 8 statt 6,2 m, Geräte 5 statt 3,6 m neben dem Gang
// 27.11.2026 (Strand-Gym Stufe 1, Devin: „nicht so schnell rumläufst … soll schon ein bisschen laufen, aber nicht zu viel laufen“): Fach 6 statt 8 m. So liegt die nächste Station bei ruhigem Tempo
// (2 m/s) höchstens rund 5 Sekunden entfernt (gemessen: Weg vom Platz nach der Übung bis in den Kreis der nächsten Station rund 8,6 m), und die Halle wird kürzer.
// 30.11.2026 (Strand-Gym Stufe 2a, Devin: „die Decken sind hoch“): Halle 9 statt 5,6 m hoch. Der PR-Raum nimmt Math.max(WAND_PR, WAND_STD) und ist damit ebenfalls 9 m hoch.
const BREITE = 28, WAND = 9.0, FACH = 6, SEITE_X = 5, STATION_R = 2.1, TUER_B = 4, TUER_H = 3.6;
const WAND_D = 0.3, RAND = 0.4, ENDE_ABSTAND = 9, ORBIT_Y_MIN = 0.6, ORBIT_Y_MAX = Math.min(3.4, WAND - 0.2), FOV_MAX = 80;   // Wanddicke, Abstand der Kamera zu jeder Wand, Höhen beim Wischen, weiteste Sicht beim Heranrücken
const FIGUR_RAND = 1.5;   // so nah an die Wand (Mitte der Wand) darf die Figur beim Laufen: Zwischen Figur und Kamera hinter ihr bleibt noch mindestens 0,95 m, die Kamera sitzt nie in der Figur
const SCHIENEN_X = [SEITE_X - 0.6, BREITE / 2 - 3];
const TERRASSE = 6, WAAGE_X = -(BREITE / 2 - 3.5), WAAGE_Z = 3.0, WAAGE_R = 1.1, WAAGE_W = Math.PI / 2 - 0.3;   // Breite der Holzterrasse rund um die Halle; die Waage im Eingang (Mitte und Halbmesser der Trefferfläche)   // LED-Schienen unter der Decke (über den Stationsreihen und weiter außen), im Boden gespiegelt
const SPIEGEL_X = -(BREITE / 2 - 3.2), SPIEGEL_Z = -5.5, SPIEGEL_R = 1.1, SPIEGEL_W = -Math.PI / 2, SPIEGEL_LAENGE = 8;   // der Posing-Platz vor der Spiegelwand (linke Wand), die Figur schaut zur Wand
const PR_TUER_X = BREITE / 2 - 4.8, PR_TUER_Z = 3.4, PR_TUER_W = -Math.PI / 2 + 0.3;   // Tür zum PR-Raum, gegenüber der Waage (im Studio rechts, weil die Waage links steht; im Gym ohne Studio stand sie bei x −5,2 mit W = π/2 − 0,3)
const frei = (rich, ab, von, bis) => (rich > 1e-9 ? (bis - ab) / rich : rich < -1e-9 ? (von - ab) / rich : Infinity);   // wie viele Schritte in Richtung rich man von ab aus kommt, bis die Grenze von oder bis erreicht ist

// Maße der Halle für n Stationen. innen = Innenseiten der Wände, kasten = wo die Kamera sein darf (RAND Abstand zu jeder Wand, 0,2 m unter der Decke)
const WAND_STD = WAND, WAND_PR = 7.6;   // 29.11.2026 (Devin: „den Raum erhöhen“): Der PR-Raum ist höher als die Halle (nie niedriger, falls die Halle einmal höher wird)
// Galerie (Stufe 2a, Devin: „du hast eine zweite Etage … ist nicht so eine ganze zweite Etage, ist so eine Hälfte … du kannst Treppen steigen“): an der linken Wand, GAL_T tief ab der Wandmitte,
// Boden oben auf GAL_Y, Platte GAL_D dick, vorderes Ende bei GAL_VORN (davor bleiben Waage und Eingang hoch; Spiegel und Posing-Platz liegen darunter: Spiegel bis 3,7 m, Unterseite der Platte 4,3 m). Treppe aus Beton an der linken Wand vom Eingang hinauf bis zum vorderen Ende.
const GAL_T = 6.15, GAL_Y = 4.6, GAL_D = 0.3, GAL_VORN = -1.3, TREPPE_N = 24;   // Stufe 2c: Wendeltreppe mit 24 Stufen (je 19,2 cm hoch)   // Stufe 2h (Devin 01.12.: „Ja, Galerie zuerst“): 6 m tief ab der Innenseite der Wand (vorher 4,5, also 4,35 m), Höhe und Platte wie vorher
export function hallenMass(n, wand = WAND, haus = false) {   // haus (Stufe 2a): mit Galerie und Treppe (nur die Halle, nicht der PR-Raum)
  const zStart = 3.6, zAnfang = zStart + 3.4, zStation = (i) => -2 - i * FACH, zEnde = zStation(Math.max(1, n) - 1) - ENDE_ABSTAND;
  const innen = { xMin: -BREITE / 2 + WAND_D / 2, xMax: BREITE / 2 - WAND_D / 2, zMin: zEnde + WAND_D / 2, zMax: zAnfang - WAND_D / 2 };
  const galerie = haus ? { xMin: innen.xMin, xMax: -BREITE / 2 + GAL_T, zMin: innen.zMin, zMax: GAL_VORN, unten: GAL_Y - GAL_D, oben: GAL_Y } : null;
  // Stufe 2c (30.11.2026, Devin: „Die Treppe soll so eine Spirale sein, nicht so eine normale Treppe“): Wendeltreppe vorn links, eineinviertel Umdrehungen im Uhrzeigersinn (von oben gesehen, sinn = −1).
  // Mitte (mx, mz) 1,6 m vor dem vorderen Ende der Galerie, Säule rI, außen rA, Gehlinie rW. Stufe i liegt zwischen den Winkeln w0 + sinn·i·dW und w0 + sinn·(i+1)·dW (Punkt = Mitte + r·(sin w, cos w)),
  // Oberkante (i+1)·hoehe/n; an der Gehlinie ist eine Stufe 34 cm tief (der Schuh ist rund 28 cm lang, mit 360° waren es innen nur 23 cm).
  // Anfang vorn (w0 = 0): man kommt aus der Halle (von +x) und geht nach −x auf die erste Stufe. Ende an der Wandseite (Winkel −π/2), dort geht man geradeaus (−z) über den Absatz (bruecke, Höhe der
  // Galerie, von der Wand bis zur Säule) auf die Galerie. gelaender: die Glasgeländer oben (Strecken x0, z0 → x1, z1). xMin … zUnten: der Kasten um die Treppe.
  const tmx = -11.9, tmz = GAL_VORN + 1.6, tra = 1.55, gx1 = -BREITE / 2 + GAL_T, bx1 = tmx - 0.18, gkx = gx1 - 0.06, gkz = GAL_VORN - 0.06;
  const treppe = haus ? { art: 'wendel', mx: tmx, mz: tmz, rI: 0.18, rA: tra, rW: 1.05, n: TREPPE_N, hoehe: GAL_Y, w0: 0, sinn: -1, dreh: 2.5 * Math.PI, saeule: GAL_Y + 1.1,
    xMin: tmx - tra, xMax: tmx + tra, zOben: tmz - tra, zUnten: tmz + tra, bruecke: { xMin: innen.xMin, xMax: bx1, zMin: GAL_VORN - 0.05, zMax: tmz } } : null;
  // Stufe 2d (30.11.2026): Sauna hinten auf der Galerie. Kabine an der Wand (Glasfront zur Galerie, Tür rechts), davor die Relax-Ecke mit Liege (Füße zur Halle).
  // sitz/liege: Platz der Figur (x, z, Blick h, Sitz- bzw. Liegehöhe y über dem Boden der Galerie) und der Kreis am Boden, in dem sie sich setzt bzw. hinlegt
  // Stufe 2h (Devin 30.11.: „die Sauna … ein bisschen größer, für 7 Leute zugänglich“, „ein bisschen Spa-Bereich oder Chill-Area, wo man sich hinlegen kann“): Kabine 4,4 × 4,2 m (vorher 3,6 × 3,4),
  // Bank über Eck (hinten und links, Stufen 0,45 und 0,9 m hoch wie vorher), 7 Handtücher = 7 Plätze (einer davon ist der Platz der Figur), Ofen vorn links hinter dem Glas.
  // Glastür 1,25 m (wie vorher) mit Griff, Angel rechts außen, schwingt nach außen auf (tuerAuf = Winkel, 0 = zu; in 2h steht sie offen, fast flach vor dem Holz rechts, so bleibt der Blick durch die Glasfront frei). Geradeaus gegenüber der Tür
  // an der Rückwand ein leeres Brett auf Augenhöhe für die Sanduhr (Stufe 2i). Davor der Spa: bis zu drei Liegen, gebaut wie die Liege aus 2d und nur in z versetzt (1,8 m Abstand:
  // ihr Kreis liegt 0,9 m daneben, der Weg dorthin bleibt frei), dazwischen Pflanzen und Laternen. Wie viele Liegen, richtet sich nach der Länge der Galerie (kurze Halle: weniger).
  // spaEnde: bis hierher (z) reichen Sauna und Spa, die übrige Einrichtung der Galerie beginnt erst davor. liege = erste Liege (wie in 2d).
  if (galerie) { const a0 = innen.xMin, c0 = innen.zMin, c1 = c0 + 4.2, d = 0.08, LA = 1.8, liegen = [];
    const nL = klemme(Math.floor((galerie.zMax - 1.0 - 1.3 - 1.8 - c1) / LA) + 1, 1, 3);
    for (let i = 0; i < nL; i++) { const zl = c1 + 1.8 + i * LA; liegen.push({ gelenk: a0 + 1.0, x: a0 + 1.08, z: zl, y: 0.35, lehne: 35, h: Math.PI / 2, x0: a0 + 0.3, x1: a0 + 2.3, b: 0.7, kreis: { x: a0 + 1.55, z: zl + 0.9 } }); }
    galerie.sauna = { xMin: a0, xMax: a0 + 4.4, zMin: c0, zMax: c1, h: 2.3, d, tuer: [a0 + 2.75, a0 + 4.0], tuerAuf: 0,   // Stufe 2i: zu als Grundstand (tuerAuf ist zur Laufzeit der Winkel der Tür)
      bank: { x0: a0 + d, x1: a0 + 2.9, oben: [c0 + d, c0 + 0.6, 0.9], unten: [c0 + 0.6, c0 + 1.15, 0.45], ux0: a0 + 0.6 },   // hinten (die untere Stufe beginnt erst nach der Ecke)
      bankL: { z0: c0 + 0.6, z1: c0 + 3.3, oben: [a0 + d, a0 + 0.6, 0.9], unten: [a0 + 0.6, a0 + 1.15, 0.45], uz0: c0 + 1.15 },   // links
      ofen: { x0: a0 + 0.2, x1: a0 + 0.72, z0: c1 - 0.72, z1: c1 - 0.2, h: 0.85 },
      brett: { x0: a0 + 3.175, x1: a0 + 3.575, y: 1.42, z0: c0 + d, z1: c0 + d + 0.2 },   // Oberkante des Bretts: hier steht in 2i die Sanduhr (Mitte der Tür: x = a0 + 3,375)
      tuecher: [[a0 + 0.5, a0 + 1.0, c0 + 0.14, c0 + 0.56, 0.9], [a0 + 1.25, a0 + 1.75, c0 + 0.14, c0 + 0.56, 0.9], [a0 + 2.0, a0 + 2.5, c0 + 0.14, c0 + 0.56, 0.9],
        [a0 + 1.36, a0 + 1.84, c0 + 0.64, c0 + 1.1, 0.45], [a0 + 2.2, a0 + 2.68, c0 + 0.64, c0 + 1.1, 0.45], [a0 + 0.12, a0 + 0.56, c0 + 1.2, c0 + 2.95, 0.9], [a0 + 0.64, a0 + 1.11, c0 + 2.3, c0 + 2.8, 0.45]],
      sitz: { x: a0 + 1.6, z: c0 + 0.95, h: 0, y: 0.45, kreis: { x: a0 + 1.6, z: c0 + 1.75 } },
      liegen, liege: liegen[0],
      pflanzen: [{ x: a0 + 0.45, z: c1 + 0.75 }, ...liegen.map((L) => ({ x: a0 + 0.45, z: L.z + 0.9 }))],
      laternen: liegen.map((L) => ({ x: a0 + 0.14, z: L.z + 0.9 })),
      spaEnde: liegen[nL - 1].z + 1.35 };
  }
  // Stufe 2j: Rekord-Wand an der linken Wand vorn auf der Galerie (Tafel 3,2 × 2,2 m, Unterkante 0,9 m über dem Boden der Galerie), davor der Platz zum Lesen (Kreis)
  if (galerie) { const zW = GAL_VORN - 3.0; if (!galerie.sauna || galerie.sauna.spaEnde <= zW - 1.6) galerie.rekord = { x: innen.xMin, z: zW, b: 3.2, h: 2.2, y: 0.9, stand: { x: innen.xMin + 1.35, z: zW } }; }
  if (galerie) galerie.gelaender = [[gkx, innen.zMin, gkx, GAL_VORN], [bx1, gkz, gx1, gkz], [bx1 - 0.04, GAL_VORN, bx1 - 0.04, tmz - 0.18], [innen.xMin, tmz - 0.04, tmx - tra + 0.05, tmz - 0.04]];
  return { n, breite: BREITE, wand, fach: FACH, seiteX: SEITE_X, stationR: STATION_R, rand: RAND, orbitY: [ORBIT_Y_MIN, ORBIT_Y_MAX], tuerB: TUER_B, tuerH: TUER_H, figurRand: FIGUR_RAND, terrasse: TERRASSE, waage: { x: WAAGE_X, z: WAAGE_Z, r: WAAGE_R }, spiegel: { x: SPIEGEL_X, z: SPIEGEL_Z, r: SPIEGEL_R, laenge: SPIEGEL_LAENGE, w: SPIEGEL_W },
    zStart, zAnfang, zEnde, zStation, laenge: zAnfang - zEnde, zMitte: (zAnfang + zEnde) / 2,
    stationX: (i) => (i % 2 === 0 ? -SEITE_X : SEITE_X), stationWinkel: (i) => (i % 2 === 0 ? Math.PI / 2 - 0.38 : -Math.PI / 2 + 0.38),
    innen, kasten: { xMin: innen.xMin + RAND, xMax: innen.xMax - RAND, zMin: innen.zMin + RAND, zMax: innen.zMax - RAND, yMin: 0.3, yMax: wand - 0.2 }, galerie, treppe };
}
// Kamera in der Halle halten: Der Arm von von (Figur oder Mitte der Station) zur gewünschten Kamera zu wird kürzer, wo er an eine Wand stößt (gleiche Richtung), und die Höhe bleibt unter der Decke.
// Steht von selbst draußen (Figur vor der Tür), wird die Kamera in den Kasten geschoben. So geht sie nie durch eine Wand und nie nach draußen.
export function kameraImRaum(h, von, zu) {
  const k = h.kasten, ax = zu.x - von.x, az = zu.z - von.z;
  const drin = von.x >= k.xMin && von.x <= k.xMax && von.z >= k.zMin && von.z <= k.zMax;
  const s = drin ? Math.max(0, Math.min(1, frei(ax, von.x, k.xMin, k.xMax), frei(az, von.z, k.zMin, k.zMax))) : 1;
  return { x: klemme(von.x + ax * s, k.xMin, k.xMax), y: klemme(zu.y, k.yMin, k.yMax), z: klemme(von.z + az * s, k.zMin, k.zMax), s };
}
// Stufe 2c: Wendeltreppe, Galerie-Platte und Brücke als feste Teile für die Kamera. Liegt der Punkt (x, y, z) näher als m an der Säule, an einer Stufe, an der Platte oder an der Brücke?
// glas: auch die Glasgeländer (Treppe außen, Galerie, Brücke) zählen; das gilt nur für den Platz der Kamera, durch Glas darf sie sehen. platte = false: Platte und Brücke zählen nicht (unten regelt das hausKamera).
// Stufe 2d: Die Saunakabine als feste Teile für die Kamera: Seitenwände, Dach, Holzstück rechts der Tür und Sturz darüber, Ofen. Die Glasfront zählt nur als Glas (glas = true):
// Durch sie darf die Kamera sehen, in ihr stehen nicht. y0 = Boden der Galerie.
// Stufe 2d: Darf die Sauna-Uhr erscheinen? Nur wenn auf dem Handy irgendwo ein Alter ab 18 steht und nirgends unter 18 (Alter unbekannt: nein). lies(Schlüssel) → gespeicherter Wert oder null.
// Quellen: Charakter von Devin (dk_konten[konto].c.al), eigener Charakter (dk_meine_figur_<konto>.c.al), Analyse-Entwurf (dk_analyse_<konto>.a.alter), Plan (dk_plaene[aktiv].e.ju = unter 18).
export function saunaErwachsen(lies) {
  const zahl = (v) => (v == null || v === '' || !isFinite(+v) ? null : +v), alter = [];
  const id = lies('dk_konto'), ko = id && (lies('dk_konten') || {})[id];
  if (ko && ko.c) alter.push(zahl(ko.c.al));
  if (id) { const m = lies('dk_meine_figur_' + id); if (m && m.c) alter.push(zahl(m.c.al)); const an = lies('dk_analyse_' + id); if (an && an.a) alter.push(zahl(an.a.alter)); }
  const pid = lies('dk_aktiv'), pl = pid && (lies('dk_plaene') || {})[pid];
  if (pl && pl.e && pl.e.ju === 1) return false;
  const da = alter.filter((x) => x != null);
  if (da.some((x) => x < 18)) return false;   // Stufe 2g: irgendwo unter 18 = keine Uhr (das Strengere gilt, auch gegen das Zeichen im Plan)
  if (pl && pl.e && pl.e.vj === 1) return true;   // Stufe 2g: Zeichen „volljährig“ im Plan (kompakt.js setzt e.vj nur bei bekanntem Alter ab 18)
  return da.length > 0;
}
// Stufe 2j: Weltrekorde (nur Zahlen, ohne Namen, ohne Länder, ohne Logos). Stand und Quelle je Zahl; voller Name der Quelle und Link:
//   Kniebeuge: International Powerlifting Federation (IPF), World Records, Classic, Open (Männer: Squat 491,0 kg, 120+; Frauen: Squat 330,5 kg, 84+), abgerufen 02.12.2026 — https://ipf.powerlifting.sport/record/data/MSYmMSYmMS4wJiZDbGFzc2lj und https://ipf.powerlifting.sport/record/data/MSYmMiYmMS4wJiZDbGFzc2lj (Seite: https://www.powerlifting.sport/championships/records)
//   Bankdrücken: International Powerlifting Federation (IPF), World Records, Classic, Open, Abschnitt „Bench Press“ im Kraftdreikampf (Männer 291,5 kg, 120+; Frauen 167,0 kg, 84+), abgerufen 02.12.2026 — https://ipf.powerlifting.sport/record/data/MSYmMSYmMS4wJiZDbGFzc2lj und https://ipf.powerlifting.sport/record/data/MSYmMiYmMS4wJiZDbGFzc2lj
//   Kreuzheben: International Powerlifting Federation (IPF), World Records, Classic, Open (Männer: Deadlift 411,5 kg, 120+; Frauen: Deadlift 298,5 kg, 84+), abgerufen 02.12.2026 — https://ipf.powerlifting.sport/record/data/MSYmMSYmMS4wJiZDbGFzc2lj und https://ipf.powerlifting.sport/record/data/MSYmMiYmMS4wJiZDbGFzc2lj
export const REKORDE = Object.freeze([{"id":"kniebeuge","bl":"kniebeuge","name":"Kniebeuge","art":"ohne Ausrüstung, offene Altersklasse","m":{"kg":491,"klasse":"Klasse über 120 kg"},"f":{"kg":330.5,"klasse":"Klasse über 84 kg"},"stand":"12/2026","quelle":"offizielle Rekordliste des Weltverbands für Kraftdreikampf"},{"id":"bankdruecken","bl":"langhantel_bankdruecken","name":"Bankdrücken","art":"ohne Ausrüstung, im Kraftdreikampf, offene Altersklasse","m":{"kg":291.5,"klasse":"Klasse über 120 kg"},"f":{"kg":167,"klasse":"Klasse über 84 kg"},"stand":"12/2026","quelle":"offizielle Rekordliste des Weltverbands für Kraftdreikampf"},{"id":"kreuzheben","bl":"kreuzheben","name":"Kreuzheben","art":"ohne Ausrüstung, offene Altersklasse","m":{"kg":411.5,"klasse":"Klasse über 120 kg"},"f":{"kg":298.5,"klasse":"Klasse über 84 kg"},"stand":"12/2026","quelle":"offizielle Rekordliste des Weltverbands für Kraftdreikampf"}]);
// Darf der beste 1er neben dem Weltrekord stehen? Nur ab 18 (wie die Sauna-Uhr: Alter ab 18 bekannt, nirgends unter 18, nicht „unter 18“ im Plan) UND der Plan erlaubt Maximalversuche
// (Feld m = 1: Devins Regel, nur Erwachsene ab Level 3 ohne Beschwerden) UND ein Level im Plan, falls vorhanden, ist mindestens 3. Sonst nur Wiederholungen und Info.
export const kgText = (kg) => String(kg).replace('.', ',') + ' kg';   // deutsche Schreibweise (330,5 kg)
export function rekordVergleichErlaubt(lies) {
  try {
    if (!saunaErwachsen(lies)) return false;
    const pid = lies('dk_aktiv'), pl = pid && (lies('dk_plaene') || {})[pid];
    if (!pl || pl.m !== 1) return false;
    if (typeof pl.l === 'number' && pl.l < 3) return false;
    return true;
  } catch (e) { return false; }
}
// Bester 1er aus den Bestleistungen (dk_bestleistung, Format von bestleistung.js): der schwerste Eintrag mit genau 1 Wiederholung, sonst null. Dein Rekord (beste) wie im PR-Raum.
export function rekordEigene(lies, bl) {
  const s = lies('dk_bestleistung'), ok = (e) => e && isFinite(e.kg) && e.kg > 0 && e.kg <= 500 && Number.isInteger(e.w) && e.w >= 1 && e.w <= 30;
  if (!bl || !s || s.v !== 1) return { beste: null, einer: null };
  const beste = s.l && ok(s.l[bl]) ? { kg: s.l[bl].kg, w: s.l[bl].w } : null, alle = [...(beste ? [beste] : []), ...((s.h && Array.isArray(s.h[bl]) ? s.h[bl] : []).filter(ok))];
  const einer = alle.filter((e) => e.w === 1).reduce((m, e) => (!m || e.kg > m.kg ? { kg: e.kg, w: 1 } : m), null);
  return { beste, einer };
}
export function saunaFest(sa, y0, x, y, z, m, glas) {
  const box = (x0, x1, y1a, y1b, z0, z1) => x > x0 - m && x < x1 + m && y > y0 + y1a - m && y < y0 + y1b + m && z > z0 - m && z < z1 + m;
  const { xMin: a0, xMax: a1, zMin: c0, zMax: c1, h: H, d } = sa, [t0, t1] = sa.tuer, o = sa.ofen, b = sa.brett;
  if (box(a0, a0 + d, 0, H, c0, c1) || box(a1 - d, a1, 0, H, c0, c1) || box(a0, a1, H - 0.06, H, c0, c1) || box(t1, a1, 0, H, c1 - d, c1) || box(t0, t1, 2.05, H, c1 - d, c1) || box(o.x0, o.x1, 0, o.h, o.z0, o.z1)) return true;
  if (b && box(b.x0, b.x1, b.y - 0.2, b.y, b.z0, b.z1)) return true;   // Stufe 2h: Brett für die Sanduhr
  if (!glas) return false;
  if (box(a0, t0, 0, H, c1 - 0.05, c1)) return true;
  // Stufe 2i: die Tür genau im Rahmen ihres Blatts (u längs ab der Angel, v quer mit Griffen), nicht als Kiste um das schräge Blatt
  const w = sa.tuerAuf || 0, dx = x - (t1 - 0.01), dz = z - (c1 + 0.01), u = -dx * Math.cos(w) + dz * Math.sin(w), v = dx * Math.sin(w) + dz * Math.cos(w);
  return u > -m && u < t1 - t0 - 0.03 + m && v > -0.115 - m && v < 0.07 + m && y > y0 + 0.04 - m && y < y0 + 2.04 + m;
}
// Stufe 2h: Glastür der Sauna als Kiste um das Blatt (x0, x1, z0, z1) bei ihrem Winkel tuerAuf, Rand r. Angel rechts außen (t1, Vorderkante), Blatt 1,07 m, schwingt nach außen (+z) und nach rechts.
export function saunaTuerKiste(sa, r = 0) {
  const w = sa.tuerAuf || 0, hx = sa.tuer[1] - 0.01, hz = sa.zMax + 0.01, l = sa.tuer[1] - sa.tuer[0] - 0.03, ex = hx - Math.cos(w) * l, ez = hz + Math.sin(w) * l;
  return [Math.min(hx, ex) - 0.05 - r, Math.max(hx, ex) + 0.05 + r, Math.min(hz, ez) - 0.05 - r, Math.max(hz, ez) + 0.05 + r];
}
export const imSauna = (sa, p) => !!sa && p.x > sa.xMin && p.x < sa.xMax && p.z > sa.zMin && p.z < sa.zMax;
// Stufe 2d: Ist die Figur draußen, steht die Kamera nie in der Kabine (sonst sähe sie von innen durch die Glasfront hinaus): dann rückt sie vor die Glasfront. p wird verändert.
export function saunaHalten(h, F, p) {
  const sa = h.galerie && h.galerie.sauna, Fy = F.y || 0;
  if (sa && Fy > 0.5 && !imSauna(sa, F) && imSauna(sa, p) && p.y < Fy + sa.h + 0.3) { p.z = sa.zMax + 0.5; while (p.z < sa.zMax + 1.6 && saunaFest(sa, h.galerie.oben, p.x, p.y, p.z, 0.12, true)) p.z += 0.1; }   // Stufe 2h: 0,5 statt 0,35; Stufe 2i: steht dort gerade die offene Tür, weiter vor
  return p;
}
// Stufe 2d: Kamera, solange die Figur in der Kabine ist: draußen vor der Glasfront (nicht vor der Tür), 2 m über dem Boden, Blick auf die Figur. Reine Rechnung.
// Stufe 2i (Reparatur): Die Kamera sucht vor der Glasfront (2 m hoch, 1,6 m vor dem Glas) die Stelle, von der aus Kopf, Brust und Sanduhr frei zu sehen sind: kein Pfosten, kein Rahmen,
// kein Holz dazwischen, und die Figur selbst verdeckt die Sanduhr nicht. Gemerkt je 4 cm Weg der Figur. Beim Umdrehen der Sanduhr (saunaKameraNah) fährt sie nah heran (in der Kabine, links vom Brett).
let saunaNahK = 0, saunaKamMerk = null;
export function saunaKameraNah(k) { saunaNahK = klemme(k, 0, 1); }
export const sanduhrMitte = (sa, y0) => ({ x: (sa.brett.x0 + sa.brett.x1) / 2, y: y0 + sa.brett.y + 0.15, z: (sa.brett.z0 + sa.brett.z1) / 2 });
// festes Holz der Kabine für die Sicht: Wände, Dach, Holz und Sturz an der Tür, Ofen, Brett (saunaFest), dazu Pfosten und Sockel der Glasfront und der Rahmen der Tür (bei ihrem Winkel)
export function saunaHolzFest(sa, y0, x, y, z, m) {
  if (saunaFest(sa, y0, x, y, z, m, false)) return true;
  const { xMin: a0, zMax: c1, h: H, d } = sa, [t0, t1] = sa.tuer, yy = y - y0;
  if (z > c1 - d - m && z < c1 + m && yy > -m && yy < H + m) for (const px of [a0 + d, (a0 + t0) / 2, t0, t1]) if (Math.abs(x - px) < 0.03 + m) return true;
  if (z > c1 - d - m && z < c1 + m && yy < 0.08 + m && x > a0 - m && x < t0 + m) return true;
  const w = sa.tuerAuf || 0, dx = x - (t1 - 0.01), dz = z - (c1 + 0.01), u = -dx * Math.cos(w) + dz * Math.sin(w), v = dx * Math.sin(w) + dz * Math.cos(w), l = t1 - t0 - 0.03;
  if (Math.abs(v + 0.0225) < 0.1 + m && u > -m && u < l + m && yy > 0.04 - m && yy < 2.04 + m && (u < 0.06 || u > l - 0.13 || yy < 0.1 || yy > 1.98)) return true;
  return false;
}
// Ist die Sicht von a nach b frei? (alle 4 cm, die letzten 12 cm vor b zählen nicht); koerper = { x, z }: die Figur als Säule (Radius 0,3 m, 1,9 m hoch) darf auch nicht dazwischen sein
export function saunaSichtFrei(sa, y0, a, b, koerper) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz), n = Math.max(2, Math.ceil(L / 0.04));
  for (let i = 1; i < n; i++) {
    const u = i / n; if ((1 - u) * L < 0.12) break;
    const x = a.x + dx * u, y = a.y + dy * u, z = a.z + dz * u;
    if (saunaHolzFest(sa, y0, x, y, z, 0)) return false;
    if (koerper && y < y0 + 1.9 && Math.hypot(x - koerper.x, z - koerper.z) < 0.3) return false;
  }
  return true;
}
export function saunaKamera(h, F) {
  const sa = h.galerie.sauna, Fy = F.y || 0, y0 = h.galerie.oben, hg = sanduhrMitte(sa, y0), key = Math.round(F.x * 25) + ',' + Math.round(F.z * 25) + ',' + (sa.tuerAuf || 0).toFixed(2);
  let best = saunaKamMerk && saunaKamMerk.key === key && saunaKamMerk.sa === sa ? saunaKamMerk.p : null;
  if (!best) {
    const ziele = [[{ x: F.x, y: Fy + 1.62, z: F.z }, null], [{ x: F.x, y: Fy + 1.2, z: F.z }, null], [hg, { x: F.x, z: F.z }]];
    let bw = Infinity;
    for (let x = sa.xMin + 0.4; x <= sa.xMax + 0.6 + 1e-9; x += 0.1) {
      const p = { x, y: Fy + 1.95, z: sa.zMax + 1.6 }; let zu = 0;
      for (const [z, k] of ziele) if (!saunaSichtFrei(sa, y0, p, z, k)) zu++;
      const w = zu * 10 + Math.abs(x - (F.x - 0.3));
      if (w < bw) { bw = w; best = p; }
    }
    saunaKamMerk = { key, sa, p: best };
  }
  let p = { x: best.x, y: best.y, z: best.z }, blick = { x: (F.x * 2 + hg.x) / 3, y: Fy + 1.0, z: (F.z * 2 + hg.z) / 3 };
  kameraFrei(h, { x: F.x, y: Fy + 1.2, z: F.z }, p, true, false);
  if (saunaNahK > 0) {   // nah an die Sanduhr: links vom Brett in der Kabine, über der Bank, Blick auf die Sanduhr
    const k = saunaNahK * saunaNahK * (3 - 2 * saunaNahK), n = { x: hg.x - 1.0, y: Fy + 1.75, z: sa.zMin + 1.1 };
    p = { x: p.x + (n.x - p.x) * k, y: p.y + (n.y - p.y) * k, z: p.z + (n.z - p.z) * k };
    blick = { x: blick.x + (hg.x - blick.x) * k, y: blick.y + (hg.y - 0.05 - blick.y) * k, z: blick.z + (hg.z - blick.z) * k };
  }
  return { pos: p, blick, s: 1 };
}
export function treppeFest(h, x, y, z, m, glas, platte = true) {
  const g = h.galerie, t = h.treppe; if (!g) return false;
  const im = (r) => r && x > r.xMin - m && x < r.xMax + m && z > r.zMin - m && z < r.zMax + m;
  if (platte && y > g.unten - m && y < g.oben + m && (im(g) || im(t && t.bruecke))) return true;
  if (glas && g.gelaender && y > g.oben - m && y < g.oben + 1.1 + m) for (const [x0, z0, x1, z1] of g.gelaender) {
    const ax = x1 - x0, az = z1 - z0, l2 = ax * ax + az * az || 1, s = klemme(((x - x0) * ax + (z - z0) * az) / l2, 0, 1);
    if (Math.hypot(x - x0 - ax * s, z - z0 - az * s) < m) return true;
  }
  if (platte && g.sauna && saunaFest(g.sauna, g.oben, x, y, z, m, glas)) return true;   // Stufe 2d: Saunakabine
  if (!t) return false;
  const dx = x - t.mx, dz = z - t.mz, r = Math.hypot(dx, dz);
  if (r < t.rI + m) return y < t.saeule + m;
  if (r > t.rA + m) return false;
  const auf = t.hoehe / t.n, dW = t.dreh / t.n, s = t.sinn || 1, rund = 2 * Math.PI / dW, du = (m + 0.04) / Math.max(0.3, r) / dW + 0.11;   // 0,11: Vorsprung der Stufe darüber
  const u0 = ((((s * (Math.atan2(dx, dz) - t.w0)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / dW;   // u am Winkel des Punktes (erste Umdrehung), weitere alle rund Stufen
  for (let u = u0 - rund; u < t.n + du; u += rund) for (let k = Math.floor(u - du); k <= Math.floor(u + du); k++) { if (k < 0 || k >= t.n) continue; const o = (k + 1) * auf; if (y > o - 0.06 - m && y < o + m) return true; }
  if (glas && r > t.rA - 0.05 - m) for (let u = u0 - rund; u <= t.n + du; u += rund) { if (u < -du) continue; const b = klemme(u, 0, t.n) * auf; if (y > b - m && y < b + 1.1 + m) return true; }
  return false;
}
// Stufe 2c: Die Kamera soll bei p stehen und auf z (Figur) schauen. Der Strahl von z zu p endet 0,25 m vor dem ersten festen Teil (treppeFest). Wird er dabei kürzer als 70 %, versucht sie es
// 1 m tiefer (unter der Galerie), 1,2 m und 2,4 m höher und nimmt den ersten Platz, der weit genug frei ist (sonst den mit dem längsten Strahl). Steht sie dann in einem Glasgeländer, rückt sie
// auf dem Strahl davor. platte wie bei treppeFest; varianten = false: nur kürzen (für die schon geglättete Kamera). p wird verändert und zurückgegeben. Reine Rechnung, geprüft mit werkzeug/pruefe-kamera-2c.mjs.
export function kameraFrei(h, z, p, platte = true, varianten = true) {
  if (!h.treppe) return p;
  const yMax = h.kasten ? h.kasten.yMax : 99, strahl = (q) => {
    const dx = q.x - z.x, dy = q.y - z.y, dz = q.z - z.z, L = Math.hypot(dx, dy, dz), n = Math.max(1, Math.ceil(L / 0.08));
    let s = 1; for (let i = 1; i <= n; i++) { const u = i / n; if (treppeFest(h, z.x + dx * u, z.y + dy * u, z.z + dz * u, 0.25, false, platte)) { s = Math.max(0, (i - 1) / n - 0.25 / Math.max(0.25, L)); break; } }
    return { s, L, dx, dy, dz };
  };
  let best = null;
  for (const hoch of varianten ? [0, -1.0, 1.2, 2.4] : [0]) {
    const q = { x: p.x, y: Math.min(yMax, p.y + hoch), z: p.z }, e = strahl(q);
    if (!best || e.s * e.L > best.e.s * best.e.L + 0.3) best = { q, e };
    if (e.s >= 0.7) { best = { q, e }; break; }
  }
  const { e } = best; let s = e.s;
  while (s > 0 && treppeFest(h, z.x + e.dx * s, z.y + e.dy * s, z.z + e.dz * s, 0.2, true, platte)) s = Math.max(0, s - 0.05);
  p.x = z.x + e.dx * s; p.y = z.y + e.dy * s; p.z = z.z + e.dz * s;
  return p;
}
// Stufe 2c: Kamera auf der Treppe. kamW wie beim Gehen (Winkel um die Figur), der Arm ist kürzer und höher als in der Halle, der Blick geht auf die Figur; kameraFrei hält sie von Säule, Stufen,
// Platte und Brücke fern und aus den Glasgeländern. Reine Rechnung, geprüft mit werkzeug/pruefe-kamera-2c.mjs.
export function treppenKamera(h, F, kamW, kamZ, nick) {
  const k = h.kasten, Fy = F.y || 0, L = 4.4 * kamZ, phi = klemme(0.4 - (nick || 0) * 0.9, 0.05, 1.2), dx = Math.sin(kamW), dz = Math.cos(kamW), z = { x: F.x, y: Fy + 1.3, z: F.z };
  const p = { x: klemme(F.x + dx * L * Math.cos(phi), k.xMin, k.xMax), y: Math.min(k.yMax, z.y + L * Math.sin(phi)), z: klemme(F.z + dz * L * Math.cos(phi), k.zMin, k.zMax) };
  kameraFrei(h, z, p, true); saunaHalten(h, F, p);   // Stufe 2h: oben an der Treppe nie in der Kabine (bei kurzer Halle liegt die größere Sauna in Reichweite)
  return { pos: p, blick: { x: F.x - dx * 0.6, y: Fy + 1.0 + (nick || 0) * 2.5, z: F.z - dz * 0.6 }, s: 1 };
}
// Galerie (Stufe 2a) für die Kamera beim Gehen unten: Sie bleibt unter der Platte (und der Brücke), die Sicht von der Figur (Augenhöhe 1,35 m) zur Kamera geht nie durch die Platte.
// Stufe 2c: Danach hält sie Abstand zur Wendeltreppe (Säule und Stufen, kameraFrei). p wird verändert und zurückgegeben. Reine Rechnung, geprüft mit werkzeug/pruefe-kamera-2c.mjs.
export function hausKamera(h, F, p) {
  const g = h.galerie, t = h.treppe; if (!g) return p;
  const m = 0.3, AUG = 1.35, OBEN = g.unten - 0.25, b = t && t.bruecke, im = (r, x, z) => r && x > r.xMin - m && x < r.xMax + m && z > r.zMin - m && z < r.zMax + m, unterGal = (x, z) => im(g, x, z) || im(b, x, z);
  for (let i = 1; i <= 16; i++) {   // die Strecke Figur → Kamera in 16 Schritten: liegt ein Stück unter der Platte, darf die Kamera nur so hoch, dass die Sicht dort unter der Platte bleibt
    const u = i / 16, x = F.x + (p.x - F.x) * u, z = F.z + (p.z - F.z) * u;
    if (unterGal(x, z)) { const yMax = AUG + (OBEN - AUG) / u; if (p.y > yMax) p.y = yMax; }
  }
  if (t) kameraFrei(h, { x: F.x, y: AUG, z: F.z }, p, false, false);   // unten nur kürzen (höher ginge sie in die Platte)
  return p;
}
// Kreis der Kamera um die Station (Mitte, Radius r, Winkel w, Höhe y, Sicht fov in Grad). Stößt der Kreis an eine Wand, rückt die Kamera näher an die Figur heran; die Sicht wird dann weiter,
// damit die Figur gleich groß im Bild bleibt (höchstens FOV_MAX). Der gemerkte Radius r bleibt, sobald man von der Wand wegdreht, ist der Abstand wieder da.
export function umlaufKamera(h, o) {
  const p = kameraImRaum(h, o.mitte, { x: o.mitte.x + Math.sin(o.w) * o.r, y: o.y, z: o.mitte.z + Math.cos(o.w) * o.r });
  const r = Math.hypot(p.x - o.mitte.x, p.z - o.mitte.z), d0 = Math.hypot(o.r, o.y - o.mitte.y), d1 = Math.max(0.5, Math.hypot(r, p.y - o.mitte.y));
  const q = d0 / d1, reserve = 1 + 0.05 * klemme((q - 1) / 0.05, 0, 1);   // 5 % mehr Sicht, sobald die Kamera gekürzt ist (gemessen: der Umriss flacher Übungen wie Bauchlage ragt sonst knapp aus dem Bild)
  const fov = o.fov ? Math.min(FOV_MAX, Math.max(o.fov, 2 * Math.atan(Math.tan(o.fov * Math.PI / 360) * q * reserve) * 180 / Math.PI)) : 0;
  return { x: p.x, y: p.y, z: p.z, r, fov };
}
// Kamera beim Gehen: hinter und über der Figur (kamW = Winkel um sie herum, kamZ = Zoom), in der Halle gehalten. Wird der Arm an der Wand kürzer, geht der Blick weniger weit voraus (s), so bleibt die Figur im Bild.
// Entwurf nach Messung (Figur ganz im Bild bei jedem Zoom von 0,55 bis 2,3 und jedem Winkel, hochkant und quer): Arm 6 m × kamZ hinter der Figur, Höhe 4,4 m × kamZ (an der Decke gekappt), Blick 0,5 m voraus.
export function folgeKamera(h, F, kamW, kamZ, spieler, nick) {
  const dx = Math.sin(kamW), dz = Math.cos(kamW);
  // Live-Gym (10.11.2026): wie in einem Spiel in dritter Person, Kamera hinter und etwas über der Figur, der Blick geht weit in die Halle (Vorlage: Figur unten in der Mitte, Horizont im oberen Drittel).
  // nick hebt den Blick (positiv: nach oben sehen, die Kamera geht dabei tiefer), bleibt stehen, bis man ihn wieder ändert
  if (spieler === 'live') {
    const Fy = F.y || 0, L = 8.2 * kamZ, phi = klemme(0.17 - (nick || 0) * 0.9, -0.12, 1.15), y = Fy + 1.35 + L * Math.sin(phi), hz = L * Math.cos(phi);   // Stufe 2c: Fy = Höhe der Figur (oben auf der Galerie GAL_Y)   // 16.11.: weiter hinten und etwas höher (Devin: „bessere POV von hinten“), die Figur ist kleiner, man sieht die Halle
    // 27.11.2026 (Strand-Gym Stufe 1, Glas): Die Figur darf bis an die Scheibe, näher als der Rand, in dem die Kamera bleibt. Darum beginnt der Arm an der Figur, in den Kasten geholt
    // (ohne Sprung an dessen Rand). Bleibt hinter der Figur weniger als 0,95 m Platz (das gab es vorher nie), steigt die Kamera höher und schaut zur Figur hinunter: So sitzt sie nie in ihr.
    const k = h.kasten, vx = klemme(F.x, k.xMin, k.xMax), vz = klemme(F.z, k.zMin, k.zMax);
    const p = kameraImRaum(h, { x: vx, z: vz }, { x: vx + dx * hz, y, z: vz + dz * hz }), vor = 4 * Math.max(0.35, p.s);
    const blick = { x: F.x - dx * vor, y: Fy + 1.35 - (y - Fy - 1.35) * 0.6 + (nick || 0) * 3, z: F.z - dz * vor };
    const l = Math.hypot(p.x - F.x, p.z - F.z), L0 = 0.95;
    if (l < L0) {
      const u = 1 - l / L0, D = Math.hypot(L0, p.y - Fy - 1.35) + u * 1.7, g = u * u * (3 - 2 * u);
      p.y = Math.min(k.yMax, Math.max(p.y, Fy + 1.35 + Math.sqrt(Math.max(0, D * D - l * l))));
      blick.x += (F.x - dx * 0.35 - blick.x) * g; blick.y += (Fy + 1.0 - blick.y) * g; blick.z += (F.z - dz * 0.35 - blick.z) * g;
    }
    if (Fy > 0.5 && h.galerie && imSauna(h.galerie.sauna, F)) return saunaKamera(h, F);   // Stufe 2d: in der Saunakabine von vorn durch die Glasfront
    if (Fy > 0.5) { kameraFrei(h, { x: F.x, y: Fy + 1.35, z: F.z }, p, true); saunaHalten(h, F, p); p.x = klemme(p.x, k.xMin, k.xMax); p.z = klemme(p.z, k.zMin, k.zMax); }   // Stufe 2c: oben auf der Galerie nie in die Platte, nie durch sie hindurch, im Raum
    else hausKamera(h, F, p);   // Stufe 2a: unter der Galerie bleiben, nie durch die Platte sehen; Stufe 2c: Abstand zur Wendeltreppe
    return { pos: p, blick, s: p.s };
  }
  const arm = spieler ? { h: 4.5 * kamZ, y: 0.9 + 3.5 * kamZ, voraus: 0.9, ziel: 0.95 } : { h: 6 * kamZ, y: 4.4 * kamZ, voraus: 0.5, ziel: 0.8 };   // eigener Charakter: groß im Bild
  const p = kameraImRaum(h, F, { x: F.x + dx * arm.h, y: arm.y, z: F.z + dz * arm.h });
  // Kürzt die Wand den Arm, steigt die Kamera dafür höher (gleiche Armlänge, soweit die Decke es zulässt): So bleibt die Figur gleich groß und ganz im Bild (gemessen: zu nah und zu tief schneidet sie sonst seitlich ab)
  if (p.s < 1) { const l = Math.hypot(p.x - F.x, p.z - F.z), d0 = Math.hypot(arm.h, arm.y - arm.ziel); p.y = Math.min(h.kasten.yMax, Math.max(p.y, arm.ziel + Math.sqrt(Math.max(0, d0 * d0 - l * l)))); }
  return { pos: p, blick: { x: F.x - dx * arm.voraus * p.s, y: arm.ziel, z: F.z - dz * arm.voraus * p.s }, s: p.s };
}
// Wo die Kamera an der Waage beginnt: von der Gangseite, im Hochformat etwas weiter weg und die Figur höher im Bild, weil unten die Karte liegt. Rückgabe wie bei den Stationen (Bahn für umlaufKamera, senken für orbit.versatz)
export function waageSicht(h, hochkant) {
  const senken = hochkant ? 1.0 : 0.4;   // hochkant etwas weiter weg und höher im Bild: Die Karte ist mit den Pose-Knöpfen höher
  return { senken, bahn: { mitte: { x: h.waage.x, y: 0.95 - senken, z: h.waage.z }, r: hochkant ? 4.7 : 4.6, w: WAAGE_W, y: 1.9 } };
}
// Wo die Kamera an der Station beginnt (aus der Voreinstellung der Ansicht: sichtLokal = Kamera, zielLokal = Mitte, beide in Koordinaten der Station), umgerechnet in Hallen-Koordinaten.
// opt: hochkant (Handy), nah (Probetag mit kleiner Karte), spieler (eigener Charakter). Steht hier, damit Node dieselbe Rechnung messen kann.
// Kamera am Spiegel: schräg von hinten (auf der Seite zur Halle hin, ohne Gerät im Weg), so sieht man die Figur und ihr Spiegelbild nebeneinander (hochkant ist der Bildwinkel schmal, darum nur 15° neben der Achse); die Bahn läuft wie bei der Waage um die Figur
export function spiegelSicht(h, hochkant) {
  const senken = hochkant ? 0.75 : 0.35;
  return { senken, bahn: { mitte: { x: h.spiegel.x, y: 0.95 - senken, z: h.spiegel.z }, r: hochkant ? 4.6 : 4.8, w: Math.PI / 2 + (hochkant ? 0.26 : 0.5), y: 1.8 } };
}
export function stationsSicht(s, opt) {
  const c = Math.cos(s.winkel), n = Math.sin(s.winkel), z = s.zielLokal, l = s.sichtLokal;
  const aus = (v) => ({ x: v.x * c + v.z * n + s.pos.x, y: v.y, z: -v.x * n + v.z * c + s.pos.z });
  const f = opt.nah ? (opt.hochkant ? 1.08 : 0.98) : opt.hochkant ? 1.4 : 1.14;
  const blick = aus(z), sicht = aus({ x: z.x + (l.x - z.x) * f, y: z.y + (l.y - z.y) * f, z: z.z + (l.z - z.z) * f });
  const senken = opt.hochkant ? (opt.nah ? 0.72 : opt.spieler ? 1.65 : 0.95) : 0.42;   // Figur steht oben im Bild, unten liegt die Karte (eigener Charakter: ganz über der Karte)
  blick.y -= senken;
  sicht.y = klemme(sicht.y, 1, 3);
  return { sicht, blick, senken };
}
const TEMPO = 2.8, SCHRITT = 0.36;   // Laufen in m/s, Schrittlänge

// Farbwelten (seit 09.11.2026 Fitnessstudio-Look, Devin: „modern, schwarz, nicht hell … die Stimmung folgt der Farbwelt“): Innenraum immer dunkel, Schwarz-Gold am dunkelsten und mit gedimmten Lichtern,
// Klar in Graphit mit kaltweißem Licht, Lagune in dunklem Petrol mit Aqua-Licht. Draußen (Himmel, Meer, Glas) bleibt je Farbwelt hell oder Nacht. studio = Stoffe für Wände, Decke, Fassade, Dach und die DK-Zeichen.
const FARBEN_LAGUNE = {
  himmel: 0x86cbee, nebel: 0x92d2f0, see: true, tuer: 0x14c7b6, schatten: '0,0,0',
  bodenA: '#22343D', bodenB: '#17262D', fuge: 'rgba(127,245,230,.10)', bodenLicht: 'rgba(72,232,214,.26)', bodenLicht0: 'rgba(72,232,214,0)',
  seiten: [0x2b4854, 0x213a45, 0x35606f, 0x172c35, 0x274350, 0x1d3540], led: 0x7ff5e6, halo: 0x48e8d6, haloStark: 0.62,
  ring: 0x14c7b6, ringAus: 0x3e8fa8, ringFertig: 0x0fa899, teller: 0x2f4b58, tellerSicht: 0.86, tellerFertig: 0.85,
  rahmen: 0x1c2a31, polster: 0x0b3a44, gummi: 0x0e171b, metall: 0x7ff5e6, glas: 0x6fd8ea,
  schild: { grund: 'rgba(11,24,31,.94)', text: '#F2FBFC', text2: '#9DB8C0', a: '#4FE3D3', b: '#25A5D3', kreis: '#06232B' },
  wegA: [0.3, 0.96, 0.88], wegB: [0.2, 0.78, 0.98], wegDunkel: 0.34, deck: 0x2b4450, strich: [0.35, 0.95, 0.9],
  // Meer, Himmel und Glas (09.11.2026): tropische Lagune mit türkisem Wasser
  himmelOben: '#43B3EE', himmelHorizont: '#D2F2FB', sonne: '#FFF3C8', meerNah: '#46DCD2', meerFern: '#1A97CF', schaum: '#FFFFFF', glitzer: '#FFFFFF',
  glasTon: '#BFEFFF', glasStark: 0.12, glanzStark: 0.36, sprosse: '#0F1B21', holz: ['#8E7556', '#7A6247'], palme: ['#1C8458', '#66D48F'], waage: '#FFB02E',
  studio: { wand: '#1F313A', wandB: '#14232A', wandLinie: 'rgba(127,245,230,.34)', decke: '#101D23', deckeLinie: 'rgba(127,245,230,.12)', fassade: '#0F1B21', fassadeLinie: 'rgba(127,245,230,.28)', dach: '#0E181D', logoA: '#7FF5E6', logoB: '#25D3C2', plakat: '#0C1A21', rahmen: '#14C7B6' }
};
const FARBEN_KLAR = {
  himmel: 0xf5f5f7, nebel: 0xf5f5f7, see: false, tuer: 0x0071e3, schatten: '0,0,0', aussen: '#ECECEF', aussenLinie: 'rgba(0,0,0,.05)',
  bodenA: '#34363D', bodenB: '#26282E', fuge: 'rgba(255,255,255,.07)', bodenLicht: 'rgba(160,200,255,.2)', bodenLicht0: 'rgba(160,200,255,0)',
  seiten: [0x3d3f47, 0x30323a, 0x4b4e59, 0x202228, 0x373a42, 0x2b2d34], led: 0xdce8ff, halo: 0x6aa8ff, haloStark: 0.5,
  ring: 0x2f8bff, ringAus: 0x6f7686, ringFertig: 0x30b35a, teller: 0x42454f, tellerSicht: 0.86, tellerFertig: 0.88,
  rahmen: 0x24262c, polster: 0x101114, gummi: 0x17181c, metall: 0xcfd7e3, glas: 0x9ab8de,
  schild: { grund: 'rgba(20,21,25,.94)', text: '#F5F7FA', text2: '#A4AAB6', a: '#4AA3FF', b: '#0A6BE0', kreis: '#0A0B0E' },
  wegA: [0.45, 0.72, 1], wegB: [0.25, 0.58, 1], wegDunkel: 0.32, deck: 0x40434c, strich: [0.4, 0.7, 1],
  // Meer, Himmel und Glas: ruhig und hell, Rahmen in Graphit, das Wasser fast weiß-blau
  himmelOben: '#DCE7F4', himmelHorizont: '#F8F9FC', sonne: '#FFFFFF', meerNah: '#DCE9F6', meerFern: '#C2D5E9', schaum: '#FFFFFF', glitzer: '#FFFFFF',
  glasTon: '#DDEBFA', glasStark: 0.12, glanzStark: 0.4, sprosse: '#1D1E22', holz: ['#A39683', '#928572'], palme: ['#8CA597', '#C6D8CC'], waage: '#FF9F0A',
  studio: { wand: '#383A42', wandB: '#2A2C33', wandLinie: 'rgba(255,255,255,.2)', decke: '#222328', deckeLinie: 'rgba(255,255,255,.08)', fassade: '#212226', fassadeLinie: 'rgba(255,255,255,.16)', dach: '#1C1D21', logoA: '#FFFFFF', logoB: '#9CC7F2', plakat: '#1C1D21', rahmen: '#0071E3' }
};
const FARBEN_GOLD = {
  himmel: 0x050507, nebel: 0x07070a, see: false, tuer: 0xf0cd74, schatten: '0,0,0', aussen: '#08080B', aussenLinie: 'rgba(139,92,246,.26)',
  bodenA: '#101015', bodenB: '#09090C', fuge: 'rgba(236,200,110,.11)', bodenLicht: 'rgba(139,92,246,.3)', bodenLicht0: 'rgba(139,92,246,0)',
  seiten: [0x1a1a20, 0x141418, 0xe0b95b, 0x0e0e11, 0x1d1d23, 0x121216], led: 0xb794ff, halo: 0x8b5cf6, haloStark: 0.8,
  ring: 0xf0cd74, ringAus: 0x7a6a3c, ringFertig: 0xcc9a33, teller: 0x2c2c36, tellerSicht: 0.9, tellerFertig: 0.95,
  rahmen: 0x1b1b20, polster: 0x0f0f13, gummi: 0x0a0a0c, metall: 0xe8c468, glas: 0x6b4fb0,
  schild: { grund: 'rgba(16,16,21,.96)', text: '#F5F1E7', text2: '#BDB7A8', a: '#F7DE93', b: '#CC9A33', kreis: '#1B1304' },
  wegA: [0.97, 0.87, 0.58], wegB: [0.8, 0.6, 0.2], wegDunkel: 0.24, deck: 0x17171c, strich: [0.98, 0.86, 0.52],
  // Meer, Himmel und Glas: Nacht, dunkles Wasser mit Gold und Lila im Glitzer, goldene Rahmen
  himmelOben: '#04040A', himmelHorizont: '#2A1646', sonne: '#F0CD74', meerNah: '#13133A', meerFern: '#08081A', schaum: '#9B7CF0', glitzer: '#F7DE93',
  glasTon: '#6B4FB0', glasStark: 0.1, glanzStark: 0.3, sprosse: '#E8C468', holz: ['#2B2119', '#1F1812'], palme: ['#0E1218', '#3A2D5C'], waage: '#F0CD74',
  studio: { wand: '#131318', wandB: '#0A0A0D', wandLinie: 'rgba(232,196,104,.38)', decke: '#08080B', deckeLinie: 'rgba(139,92,246,.14)', fassade: '#0B0B0F', fassadeLinie: 'rgba(232,196,104,.3)', dach: '#0A0A0D', logoA: '#F7DE93', logoB: '#CC9A33', plakat: '#0F0F14', rahmen: '#E8C468' }
};

// Tag und Nacht draußen (Devin 09.11.2026: „dass man einstellen kann, ob Tag oder Nacht ist, dann sieht man den Mond“). Ohne Wahl gilt, was die Farbwelt vorgibt (Schwarz-Gold Nacht, sonst Tag).
// AUSSEN_TAG und AUSSEN_NACHT gelten für die Farbwelten, die selbst nicht Tag beziehungsweise Nacht sind; palme und holz sind die Farben bei Tag (bei Nacht dunkelt ein Ton sie ab), ton* die Abdunklung bei Nacht.
const AUSSEN_TAG = { himmelOben: '#43B3EE', himmelHorizont: '#D2F2FB', sonne: '#FFF3C8', meerNah: '#46DCD2', meerFern: '#1A97CF', schaum: '#FFFFFF', glitzer: '#FFFFFF', glasTon: '#BFEFFF', palme: ['#1C8458', '#66D48F'], holz: ['#8E7556', '#7A6247'], lichtStark: 1.0 };
const AUSSEN_NACHT = { himmelOben: '#02050F', himmelHorizont: '#15284E', sonne: '#E9F1FF', meerNah: '#0E2C58', meerFern: '#050F26', schaum: '#86AEEA', glitzer: '#DCEAFF', glasTon: '#27406B', lichtStark: 0.8 };
// Live-Gym (10.11.2026, Devin: „genau das hier, was du in den Bildern siehst, einmal für dunkel und einmal für hell … sehr realistisch … wie GTA 6, nur für das Fitnessstudio“):
// schwarzer Marmor mit goldenen Adern, warme goldene LED statt Lila, die Nacht in tiefem Blau, die helle Fassung ist der Abend mit tiefer Sonne. Gilt in jeder Farbwelt, die Vorlage ist schwarz-gold.
const FARBEN_LIVE = Object.assign({}, FARBEN_GOLD, {
  led: 0xffd9a0, halo: 0xffb45a, haloStark: 0.75, bodenLicht: 'rgba(255,200,120,.18)', bodenLicht0: 'rgba(255,200,120,0)', aussenLinie: 'rgba(232,196,104,.26)', glas: 0x2a3446,
  himmelOben: '#020611', himmelHorizont: '#1A2B4E', sonne: '#FFE4B0', meerNah: '#0A1D3A', meerFern: '#030A1A', schaum: '#7E9AC6', glitzer: '#FFE0A0',
  glasTon: '#1C2A42', glasStark: 0.07, glanzStark: 0.2, palme: ['#0E1712', '#2B4433'],
  studio: Object.assign({}, FARBEN_GOLD.studio, { decke: '#050506', deckeLinie: 'rgba(232,196,104,.07)', wand: '#0E0E11', wandB: '#060607' })
});
FARBEN_LIVE.sprosse = '#1E1C19'; FARBEN_LIVE.ringAus = 0x4a4130; FARBEN_LIVE.teller = 0x09090b; FARBEN_LIVE.tellerSicht = 0.35; FARBEN_LIVE.tellerFertig = 0.45;   // die runden Platten unter den Geräten nur angedeutet, der Marmor bleibt sichtbar
// Fünf Farbwelten (28.11.2026, Look 5 der Sitzung LOOK): Licht und Akzente des Gyms folgen der gewählten Welt. Die Werte stehen in D:/DK-Coach/arbeit-look5/farben.json unter welten.<name>.gym
// und sind hier fest eingetragen, weil die App diese Datei nicht ausliefert (ändert LOOK die Farben, hier nachziehen). Technische Namen: champagner = Ozean (Start), gold = Sherry (seit 07.12.2026, vorher Abendrot),
// sport = Dämmerung, lagune = Lagune, klar = Morgenrot. Die drei dunklen Welten bauen auf dem Look der Vorlage auf (schwarzer Marmor), die zwei hellen auf dem hellen Stein.
// Gym-Welten (09.12.2026): sechs Welten aus arbeit-design/farben/farben.json (Block gym). Hell ist nur noch DK Hell (lagune), „klar“ = Wasser ist dunkel.
// Devins Verläufe (15.12.2026): Licht und Akzente aus arbeit-farbverlauf/farben.json (Block gym). champagner = Wald, klar = Meer, gold = Sand, wild = Beere
const GYM_WELT = {
  obsidian: { himmelOben: '#292E2E', himmelUnten: '#2C3636', licht: '#B7C5C3', lichtStaerke: 0.75, schein: '#BFD3CE', akzent: '#BFD3CE', akzent2: '#6F8A86', led: '#6F8A86', nacht: true },
  champagner: { himmelOben: '#1E382A', himmelUnten: '#1F4933', licht: '#A7D9BE', lichtStaerke: 0.75, schein: '#8BE3AE', akzent: '#8BE3AE', akzent2: '#4FB27C', led: '#4FB27C', nacht: true },
  klar: { himmelOben: '#203142', himmelUnten: '#213C57', licht: '#A7C9E6', lichtStaerke: 0.75, schein: '#8CC8F5', akzent: '#8CC8F5', akzent2: '#4E92CC', led: '#4E92CC', nacht: true },
  gold: { himmelOben: '#373025', himmelUnten: '#4E3D28', licht: '#E4CBAD', lichtStaerke: 0.75, schein: '#F0CB8C', akzent: '#F0CB8C', akzent2: '#C9975A', led: '#C9975A', nacht: true },
  wild: { himmelOben: '#3B283A', himmelUnten: '#4C2C48', licht: '#DEB5D3', lichtStaerke: 0.75, schein: '#F2A9DA', akzent: '#F2A9DA', akzent2: '#BC6AA6', led: '#BC6AA6', nacht: true }
};
const hexZahl = (h) => parseInt(h.slice(1), 16), hexTeile = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const hexMisch = (a, b, t) => { const x = hexTeile(a), y = hexTeile(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const hexRgba = (h, al) => 'rgba(' + hexTeile(h).join(',') + ',' + al + ')';
// Palette einer Welt: der bisherige Look (basis) mit Himmel, Licht und Akzenten der Welt
function weltPalette(basis, w) {
  const a = w.akzent, b = w.akzent2, hellA = hexMisch(a, '#FFFFFF', 0.45), hellB = hexMisch(b, '#FFFFFF', 0.35), teil = (h) => hexTeile(h).map((v) => +(v / 255).toFixed(3));
  return Object.assign({}, basis, {
    welt: w, led: hexZahl(hexMisch(w.led, '#FFFFFF', 0.3)), halo: hexZahl(w.schein), tuer: hexZahl(a), ring: hexZahl(a), ringFertig: hexZahl(b), waage: b, metall: hexZahl(hexMisch('#D5DAE2', b, 0.3)),
    bodenLicht: hexRgba(w.schein, 0.2), bodenLicht0: hexRgba(w.schein, 0), aussenLinie: hexRgba(a, 0.26), wegA: teil(hellB), wegB: teil(a), strich: teil(hellB),
    himmelOben: w.himmelOben, himmelHorizont: w.himmelUnten, sonne: hexMisch(w.licht, '#FFFFFF', 0.3), glitzer: hexMisch(w.licht, '#FFFFFF', 0.4),
    schild: Object.assign({}, basis.schild, { a: hellB, b: a }),
    studio: Object.assign({}, basis.studio, { logoA: hellB, logoB: a, rahmen: a, wandLinie: hexRgba(a, 0.36), fassadeLinie: hexRgba(a, 0.3), deckeLinie: hexRgba(a, 0.1) })
  });
}
const AUSSEN_ABEND = { himmelOben: '#3F70B3', himmelHorizont: '#F7A66A', sonne: '#FFD995', meerNah: '#2E7C98', meerFern: '#1A4B76', schaum: '#FFF1DE', glitzer: '#FFE3A8', glasTon: '#D9DCE0', palme: ['#1E5A38', '#62A35E'], holz: ['#8E7556', '#7A6247'], lichtStark: 1.0 };

function zeichne(breite, hoehe, malen) {
  const c = document.createElement('canvas'); c.width = breite; c.height = hoehe;
  malen(c.getContext('2d'), breite, hoehe);
  return c;
}
function runde(x, l, o, b, h, r) { x.beginPath(); x.moveTo(l + r, o); x.arcTo(l + b, o, l + b, o + h, r); x.arcTo(l + b, o + h, l, o + h, r); x.arcTo(l, o + h, l, o, r); x.arcTo(l, o, l + b, o, r); x.closePath(); }
const SCHRIFT = '-apple-system, "SF Pro Display", "Segoe UI", system-ui, sans-serif';
// Gerät fürs Gym (27.11.2026, Strand-Gym Stufe 1): ein Eintrag auf diesem Gerät, kein Netz. { ok, stufe, ms } = die Start-Messung lief durch, { schwach, ms } = zu langsam fürs Gym,
// offen = Starts, die nie bis zum Urteil kamen und nicht normal geschlossen wurden (Seite abgestürzt, Speicher voll). Die App liest den Eintrag vor der Wahl „Ins Gym gehen“ oder „Nur mein Plan“.
const GERAET_KEY = 'dk_gym_geraet';
const geraetLies = () => { try { const g = JSON.parse(localStorage.getItem(GERAET_KEY) || '{}'); return g && typeof g === 'object' ? g : {}; } catch (e) { return {}; } };
const geraetSchreib = (g) => { try { localStorage.setItem(GERAET_KEY, JSON.stringify(g)); } catch (e) {} };
// Strand-Gym (27.11.2026): Größe und Anordnung der Gym-Anzeige, einmal je Seite eingehängt. Steht hier und nicht in buehne.css, weil dort Farben und Ecken in einer Hand bleiben sollen;
// hier stehen nur Maße, Abstände und Sichtbarkeit, die Farben kommen aus den vorhandenen Variablen (--live-…).
function weltStil() {
  if (document.getElementById('dk-welt-stil')) return;
  const s = document.createElement('style'); s.id = 'dk-welt-stil';
  s.textContent = [
    // Plan am PC: die Zahl steht in der zweiten Zeile, das kleine Feld bleibt weg
    '.raum.live .live-plan:not(.klein) .live-plan-zahl { display: none; }',
    // Plan am Handy: eine Zeile (Fortschritt, nächste Übung, Pfeil), mindestens 44 px hoch zum Antippen
    '.raum.live .live-plan.klein { width: max-content; min-width: 128px; max-width: calc(100% - 128px); }',
    '.raum.live .live-plan.klein .live-plan-kopf { grid-template-columns: auto minmax(0, 1fr) auto; gap: 8px; min-height: 44px; padding: 4px 10px 4px 12px; }',
    '.raum.live .live-plan.klein.zu .live-plan-kopf { border-bottom-width: 0; }',
    '.raum.live .live-plan.klein .live-plan-kopf svg, .raum.live .live-plan.klein .live-plan-titel small { display: none; }',
    '.raum.live .live-plan.klein .live-plan-zahl { font-style: normal; font-weight: 700; font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; color: var(--live-gold); }',
    '.raum.live .live-plan.klein .live-plan-titel b { font-size: 14px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '.raum.live .live-plan.klein .live-plan-liste { width: min(262px, calc(100vw - 150px)); max-height: min(46vh, 320px); overflow-y: auto; overscroll-behavior: contain; }',
    // Knüppel am Handy (Stufe 2b, Devin: „dass man nicht den direkt sieht … durchsichtbar. Sieht man nur leicht“): in Ruhe 40 % Deckkraft, beim Anfassen 85 %
    '.raum.live .raum-stick { opacity: .5; transition: opacity .18s ease, transform .22s cubic-bezier(.2,.8,.2,1); }',
    '.raum.live .raum-stick.an { opacity: .96; }',
    // Stufe 2k (13.12.2026, Devin: „schöner Joystick, der besser aussieht und besser funktioniert“): Ring mit Richtungsmarken, Knopf mit Glanz; beim Ziehen ohne Verzögerung, beim Loslassen federt er zurück
    '.raum.live .raum-stick { width: 118px; height: 118px; background: radial-gradient(circle, rgba(255,255,255,.04) 0 40%, rgba(255,255,255,.13) 41% 100%); border: 1.5px solid rgba(255,255,255,.36); box-shadow: 0 12px 30px -14px rgba(0,0,0,.6), inset 0 0 0 9px rgba(255,255,255,.05), inset 0 1px 0 rgba(255,255,255,.3); }',
    '.raum.live .raum-stick::before { content: ""; position: absolute; inset: 7px; border-radius: 50%; pointer-events: none; background: conic-gradient(from -11deg, rgba(255,255,255,.95) 0 22deg, transparent 22deg 90deg, rgba(255,255,255,.55) 90deg 112deg, transparent 112deg 180deg, rgba(255,255,255,.55) 180deg 202deg, transparent 202deg 270deg, rgba(255,255,255,.55) 270deg 292deg, transparent 292deg); -webkit-mask: radial-gradient(circle, transparent 0 78%, #000 80% 92%, transparent 94%); mask: radial-gradient(circle, transparent 0 78%, #000 80% 92%, transparent 94%); }',
    '.raum.live .raum-stick i { width: 54px; height: 54px; background: radial-gradient(circle at 34% 28%, rgba(255,255,255,.6), rgba(255,255,255,0) 46%), var(--akzent-verlauf); box-shadow: 0 6px 16px -6px rgba(0,0,0,.6), inset 0 -3px 8px rgba(0,0,0,.22), inset 0 1px 0 rgba(255,255,255,.5); transition: transform .2s cubic-bezier(.2,.8,.2,1); }',
    '.raum.live .raum-stick.an i { transition: none; }',
    '.raum.live .raum-stick.frei { transition: opacity .18s ease; }',
    '@media (prefers-reduced-motion: reduce) { .raum.live .raum-stick, .raum.live .raum-stick i { transition: opacity .18s ease; } }'
  ].join('\n');
  document.head.append(s);
}

// spieler (optional): der eigene Charakter statt der Standardfigur. { name, bauen(ansicht, M) vor dem Aufbau der Stationen, haltung(pose, winkel) im Gehen und Stehen }. Dann: Kamera näher dran, Einstieg durch die Tür, Name über dem Kopf, „Hier trainieren“ am Gerät
// Rückfall-Bremse für langsame Handys (Empfehlung von 3D-Ablauf): Solange der Spiegel gezeichnet wird, kommt die ganze Halle je Bild zweimal dran. Wird es dauerhaft langsam, kommt erst eine kleinere
// Textur, dann eine noch kleinere, zuletzt bleibt der Spiegel dunkles Glas. Maßstab ist der Bildabstand mit Spiegel im Vergleich zu den Bildern ohne Spiegel (so löst ein Handy im Stromsparmodus,
// das ohnehin nur 30 Bilder zeigt, die Bremse nicht aus). Reine Rechnung, wird in pruefe-bremse.mjs mit künstlichen Bildabständen geprüft.
export function spiegelBremse(opt = {}) {
  const FENSTER = opt.fenster || 45, GRENZE = opt.grenze || 24, FAKTOR = opt.faktor || 1.35, STUFEN = opt.stufen || [1, 0.67, 0.42];   // Bilder je Urteil, ms, Faktor zu ohne Spiegel, Faktoren der Texturgröße
  let stufe = 0, ohne = 0, summe = 0, n = 0, aus = false;
  return {
    get skala() { return aus ? 0 : STUFEN[stufe]; }, get aus() { return aus; },
    // dt: Abstand zum vorigen Bild in ms, mitSpiegel: ob im vorigen Bild der Spiegel gezeichnet wurde. Gibt zurück: 0 nichts, 1 kleinere Textur, 2 aus
    messe(dt, mitSpiegel) {
      if (aus || !(dt > 2 && dt < 250)) { summe = 0; n = 0; return 0; }   // Lücken (Tab im Hintergrund, Ladepause) zählen nicht
      if (!mitSpiegel) { ohne = ohne ? ohne * 0.95 + dt * 0.05 : dt; summe = 0; n = 0; return 0; }
      summe += dt; n++;
      if (n < FENSTER) return 0;
      const mittel = summe / n; summe = 0; n = 0;
      if (mittel > GRENZE && mittel > (ohne || 16.7) * FAKTOR) { if (stufe < STUFEN.length - 1) { stufe++; return 1; } aus = true; return 2; }
      return 0;
    }
  };
}
// Spiegel mit echtem Spiegelbild (09.11.2026, nach dem Muster des Reflektors von three.js, aber ohne eigenes Zeichenziel): Vor dem Bildschirm-Bild wird die Szene aus der gespiegelten Kamera
// in einen kleinen Teil des Bildschirms gezeichnet und in eine Textur kopiert (copyFramebufferToTexture), danach zeichnet das normale Bild darüber. So nimmt die Spiegelzeichnung genau die Programme des
// normalen Bildes (nichts muss extra übersetzt werden, kein Ruckeln beim ersten Blick) und hat denselben Farbton. Gezeichnet wird nur, wenn der Spiegel im Bild ist und die Kamera in der Halle steht.
// Leuchten (Live-Gym, 10.11.2026, Devin: „richtig gute Grafik … wie GTA 6“): helle Stellen (LED, Leuchtschrift, Sonne) bekommen einen weichen Schein wie in einem Spiel.
// Nach dem fertigen Bild wird es kopiert, nur das Helle bleibt, wird in zwei kleinen Bildern (ein Viertel und ein Achtel) weichgezeichnet und darübergelegt. Kostet wenig, weil die Weichzeichnung klein rechnet.
// Form vereinfachen (31.12.2026, Rückmeldung „das Gym ruckelt, die Statuen flackern“): alle Punkte in einem kleinen Würfel (zelle, Meter) werden einer, Dreiecke darin fallen weg. Die Richtungen (nor) werden
// gemittelt, so bleibt die Fläche rund. Aus der Ferne sieht das gleich aus, zeichnet sich aber viel schneller und glitzert nicht mehr. Reine Rechnung, geprüft in test/gym-regeln.js.
export function formVereinfachen(pos, nor, idx, zelle) {
  const nr = new Map(), von = new Int32Array(pos.length / 3), P = [], N = [], n = [], I = [];
  for (let i = 0; i < von.length; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], k = Math.floor(x / zelle) + '/' + Math.floor(y / zelle) + '/' + Math.floor(z / zelle);
    let j = nr.get(k); if (j === undefined) { j = n.length; nr.set(k, j); n.push(0); P.push(0, 0, 0); N.push(0, 0, 0); }
    von[i] = j; n[j]++; P[j * 3] += x; P[j * 3 + 1] += y; P[j * 3 + 2] += z; for (let c = 0; c < 3; c++) N[j * 3 + c] += nor[i * 3 + c];
  }
  for (let j = 0; j < n.length; j++) { const l = Math.hypot(N[j * 3], N[j * 3 + 1], N[j * 3 + 2]) || 1; for (let c = 0; c < 3; c++) { P[j * 3 + c] /= n[j]; N[j * 3 + c] /= l; } }
  const da = new Set();
  for (let i = 0; i < idx.length; i += 3) {
    const a = von[idx[i]], b = von[idx[i + 1]], c = von[idx[i + 2]]; if (a === b || b === c || a === c) continue;
    const m = Math.min(a, b, c), k = m === a ? a + '/' + b + '/' + c : m === b ? b + '/' + c + '/' + a : c + '/' + a + '/' + b; if (da.has(k)) continue; da.add(k); I.push(a, b, c);
  }
  return { pos: P, nor: N, idx: I };
}
// Qualität im Lauf (31.12.2026): Was tun, wenn die Bilder zu langsam kommen? mittel: Abstand der Bilder in ms, arbeit: was ein Bild wirklich braucht (Rechnen und Grafikchip) in ms.
// Kommen sie langsam, obwohl die Arbeit locker reicht, begrenzt der Browser selbst (Stromsparmodus: 30 Bilder). Unschärfer machen hilft dann nichts. Sonst eine Stufe tiefer, bei starkem Ruckeln gleich zwei.
export function stufenSchritt(mittel, arbeit) { if (arbeit < mittel * 0.6) return 0; return mittel > 27 ? 2 : 1; }
function leuchtenBauen(THREE) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), szeneQ = new THREE.Scene(), kam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; szeneQ.add(quad);
  const vs = 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', o = { vertexShader: vs, depthTest: false, depthWrite: false };
  const hellM = new THREE.ShaderMaterial(Object.assign({ uniforms: { t: { value: null }, schwelle: { value: 0.75 } },
    fragmentShader: 'uniform sampler2D t; uniform float schwelle; varying vec2 vU; void main(){ vec3 c = texture2D(t, vU).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(schwelle, 1.0, l), 1.0); }' }, o));
  const weichM = new THREE.ShaderMaterial(Object.assign({ uniforms: { t: { value: null }, schritt: { value: new THREE.Vector2() } },
    fragmentShader: 'uniform sampler2D t; uniform vec2 schritt; varying vec2 vU; void main(){ vec3 c = texture2D(t, vU).rgb * 0.227; c += (texture2D(t, vU + schritt * 1.385).rgb + texture2D(t, vU - schritt * 1.385).rgb) * 0.316; c += (texture2D(t, vU + schritt * 3.231).rgb + texture2D(t, vU - schritt * 3.231).rgb) * 0.07; gl_FragColor = vec4(c, 1.0); }' }, o));
  const mischM = new THREE.ShaderMaterial(Object.assign({ uniforms: { a: { value: null }, b: { value: null }, stark: { value: 0.8 } }, transparent: true, blending: THREE.AdditiveBlending,
    fragmentShader: 'uniform sampler2D a, b; uniform float stark; varying vec2 vU; void main(){ gl_FragColor = vec4((texture2D(a, vU).rgb * 0.7 + texture2D(b, vU).rgb * 1.1) * stark, 1.0); }' }, o));
  const ziel = () => new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), r1 = ziel(), r2 = ziel(), r3 = ziel(), r4 = ziel();
  const gr = new THREE.Vector2(), ursprung = new THREE.Vector2(0, 0), neueFolge = +THREE.REVISION >= 166; let fb = null, fbB = 0, fbH = 0, kaputt = false;
  const lauf = (R, m, z) => { quad.material = m; R.setRenderTarget(z); R.render(szeneQ, kam); };
  const weich = (R, von, zu, b, h) => { weichM.uniforms.t.value = von.texture; weichM.uniforms.schritt.value.set(1 / b, 0); lauf(R, weichM, zu); weichM.uniforms.t.value = zu.texture; weichM.uniforms.schritt.value.set(0, 1 / h); lauf(R, weichM, von); };
  return {
    an: true, stark: 0.8, schwelle: 0.75,
    zeichne(R) {   // nach dem normalen Bild aufrufen
      if (!this.an || kaputt || this.stark <= 0.01) return;
      R.getDrawingBufferSize(gr); const b = gr.x, h = gr.y; if (b < 16 || h < 16) return;
      const b4 = b >> 2, h4 = h >> 2, b8 = b >> 3, h8 = h >> 3;
      if (!fb || fbB !== b || fbH !== h) { if (fb) fb.dispose(); fb = new THREE.FramebufferTexture(b, h); fb.minFilter = fb.magFilter = THREE.LinearFilter; fbB = b; fbH = h; r1.setSize(b4, h4); r2.setSize(b4, h4); r3.setSize(b8, h8); r4.setSize(b8, h8); }
      const alt = R.getRenderTarget(), klar = R.autoClear;
      try {
        R.setRenderTarget(null); if (neueFolge) R.copyFramebufferToTexture(fb, ursprung); else R.copyFramebufferToTexture(ursprung, fb);
        hellM.uniforms.t.value = fb; hellM.uniforms.schwelle.value = this.schwelle; lauf(R, hellM, r1);
        weich(R, r1, r2, b4, h4);
        weichM.uniforms.t.value = r1.texture; weichM.uniforms.schritt.value.set(0, 0); lauf(R, weichM, r3);   // verkleinern
        weich(R, r3, r4, b8, h8); weich(R, r3, r4, b8, h8);
        mischM.uniforms.a.value = r1.texture; mischM.uniforms.b.value = r3.texture; mischM.uniforms.stark.value = this.stark;
        R.autoClear = false; lauf(R, mischM, null);
      } catch (e) { kaputt = true; }   // geht es auf einem Gerät nicht, bleibt das Bild ohne Schein
      finally { R.autoClear = klar; R.setRenderTarget(alt); }
    },
    vorbereiten(R) {   // Reparatur 09.12.2026: die drei Schein-Programme vorab übersetzen, je mit dem Ziel, in das sie zeichnen. Sonst wartete ihr erstes Benutzen mitten im ersten Bild auf alles schon Gezeichnete (gemessen 2,0 s)
      const alt = R.getRenderTarget(), war = quad.material;
      try { for (const [m, z] of [[hellM, r1], [weichM, r2], [mischM, null]]) { quad.material = m; R.setRenderTarget(z); R.compile(szeneQ, kam); } } catch (e) {} finally { quad.material = war; R.setRenderTarget(alt); }
    },
    entsorgen() { if (fb) fb.dispose(); for (const r of [r1, r2, r3, r4]) r.dispose(); }
  };
}
function spiegelFlaeche(THREE, breite, hoehe, opt) {
  const uni = Object.assign({ tSpiegel: { value: null }, textureMatrix: { value: new THREE.Matrix4() }, tonung: { value: new THREE.Color(opt.tonung) }, stark: { value: opt.stark } }, opt.uni);
  // opt.stoff (Live-Gym, 10.11.2026): eigener Stoff für dieselbe Spiegelrechnung, so spiegelt auch der Marmorboden; opt.skala 0 = gerade nicht zeichnen (Qualitätsstufe)
  const mat = opt.stoff ? opt.stoff(uni) : new THREE.ShaderMaterial({ uniforms: uni, fog: false, toneMapped: false,
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vT; varying vec2 vU; void main(){ vT = textureMatrix * vec4(position, 1.0); vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: ['uniform sampler2D tSpiegel; uniform vec3 tonung; uniform float stark; varying vec4 vT; varying vec2 vU;',
      'void main(){',
      '  vec3 c = texture2DProj(tSpiegel, vT).rgb * tonung * stark;   // schon im Farbraum des Bildschirms (Tonwerte und Kodierung wie das normale Bild)',
      '  float rand = smoothstep(0.0, 0.012, min(min(vU.x, 1.0 - vU.x), min(vU.y, 1.0 - vU.y)));',
      '  float glanz = smoothstep(0.0, 0.5, 0.5 - abs(fract(vU.x * 1.3 + vU.y * 0.5) - 0.5)) * 0.045;',
      '  gl_FragColor = vec4(c * mix(0.5, 1.0, rand) + glanz, 1.0);',
      '}'].join('\n') });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(breite, hoehe), mat), virt = new THREE.PerspectiveCamera();
  const refPos = new THREE.Vector3(), camPos = new THREE.Vector3(), rot = new THREE.Matrix4(), normal = new THREE.Vector3(), view = new THREE.Vector3(), look = new THREE.Vector3(), ziel = new THREE.Vector3();
  const ebene = new THREE.Plane(), klipp = new THREE.Vector4(), q = new THREE.Vector4(), fr = new THREE.Frustum(), pv = new THREE.Matrix4(), vp = new THREE.Vector4(), gr = new THREE.Vector2(), ursprung = new THREE.Vector2(0, 0);
  let fb = null, fbB = 0, fbH = 0, ausgefallen = false, letzt = 0, letzteMitSpiegel = false, halbDran = false, gezeichnet = 0;
  const bremse = spiegelBremse(), neueFolge = +THREE.REVISION >= 166;   // copyFramebufferToTexture: three bis r165 nimmt (Ort, Textur), ab r166 (Textur, Ort)
  // Vor dem normalen Bild aufrufen (nach Kamera und Figur). Gibt zurück, ob gezeichnet wurde.
  const zeichne = (renderer, szene, kamera) => {
    const jetzt = performance.now(), takt = jetzt - letzt; letzt = jetzt;
    let drinnen = true; try { drinnen = !opt.innen || !!opt.innen(); } catch (e) { ausgefallen = true; uni.tSpiegel.value = null; }   // ein Fehler hier darf den Bildlauf nicht anhalten; der Spiegel bleibt dunkles Glas
    if (!opt.ohneBremse && !opt.voll && bremse.messe(takt, letzteMitSpiegel) === 2) uni.tSpiegel.value = null;   // dauerhaft zu langsam: der Spiegel bleibt dunkles Glas (der Boden hat seine eigene Stufenregel)
    letzteMitSpiegel = false;
    if (ausgefallen || (bremse.aus && !opt.voll) || !drinnen || !opt.skala) return false;   // von außen (Einstiegsflug) liegt der Spiegel hinter der Wand
    const alt = renderer.getRenderTarget(), schatten = renderer.shadowMap.autoUpdate; renderer.getViewport(vp);
    try {
      kamera.updateMatrixWorld(); kamera.matrixWorldInverse.copy(kamera.matrixWorld).invert();
      pv.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse); fr.setFromProjectionMatrix(pv); mesh.updateMatrixWorld(true);
      if (!fr.intersectsObject(mesh)) return false;
      refPos.setFromMatrixPosition(mesh.matrixWorld); camPos.setFromMatrixPosition(kamera.matrixWorld);
      rot.extractRotation(mesh.matrixWorld); normal.set(0, 0, 1).applyMatrix4(rot);
      view.subVectors(refPos, camPos);
      if (view.dot(normal) > 0) return false;   // die Kamera steht hinter dem Spiegel
      renderer.getDrawingBufferSize(gr);
      // opt.halb (31.12.2026): nur jedes zweite Bild neu spiegeln (Marmorboden am Handy). Bild und Lage (textureMatrix) stammen immer aus demselben Durchgang, darum bleibt die Spiegelung an ihrem Platz
      halbDran = !halbDran; if (opt.halb && halbDran && fb && fbB === Math.max(64, Math.round(gr.x * opt.skala)) && fbH === Math.max(64, Math.round(gr.y * opt.skala)) && jetzt - gezeichnet < 60) return false;
      gezeichnet = jetzt;
      const bs = opt.voll ? 1 : bremse.skala, bw = Math.max(64, Math.round(gr.x * opt.skala * bs)), bh = Math.max(64, Math.round(gr.y * opt.skala * bs)), pr = renderer.getPixelRatio();   // opt.voll (20.11.): beim Posen ohne Bremse
      if (!fb || fbB !== bw || fbH !== bh) { if (fb) fb.dispose(); fb = new THREE.FramebufferTexture(bw, bh); fb.minFilter = fb.magFilter = THREE.LinearFilter; fbB = bw; fbH = bh; uni.tSpiegel.value = fb; }   // 19.11.2026: weich gefiltert (FramebufferTexture nimmt sonst den nächsten Bildpunkt, Devin: „der Spiegel ist richtig pixelig“)
      view.reflect(normal).negate(); view.add(refPos);
      rot.extractRotation(kamera.matrixWorld);
      look.set(0, 0, -1).applyMatrix4(rot).add(camPos);
      ziel.subVectors(refPos, look); ziel.reflect(normal).negate(); ziel.add(refPos);
      virt.position.copy(view); virt.up.set(0, 1, 0).applyMatrix4(rot).reflect(normal); virt.lookAt(ziel);
      virt.far = kamera.far; virt.near = kamera.near; virt.updateMatrixWorld(); virt.projectionMatrix.copy(kamera.projectionMatrix); virt.layers.mask = opt.nurDrinnen ? 1 : kamera.layers.mask;
      uni.textureMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
      uni.textureMatrix.value.multiply(virt.projectionMatrix).multiply(virt.matrixWorldInverse).multiply(mesh.matrixWorld);
      // schräge Nahebene: Alles hinter dem Spiegel (die Wand, draußen) bleibt weg
      ebene.setFromNormalAndCoplanarPoint(normal, refPos); ebene.applyMatrix4(virt.matrixWorldInverse);
      klipp.set(ebene.normal.x, ebene.normal.y, ebene.normal.z, ebene.constant);
      const pm = virt.projectionMatrix;
      q.x = (Math.sign(klipp.x) + pm.elements[8]) / pm.elements[0]; q.y = (Math.sign(klipp.y) + pm.elements[9]) / pm.elements[5]; q.z = -1; q.w = (1 + pm.elements[10]) / pm.elements[14];
      klipp.multiplyScalar(2 / klipp.dot(q));
      pm.elements[2] = klipp.x; pm.elements[6] = klipp.y; pm.elements[10] = klipp.z + 1 - 0.003; pm.elements[14] = klipp.w;
      uni.tSpiegel.value = fb; mesh.visible = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(null); renderer.setViewport(0, 0, bw / pr, bh / pr);
      renderer.render(szene, virt);
      if (neueFolge) renderer.copyFramebufferToTexture(fb, ursprung); else renderer.copyFramebufferToTexture(ursprung, fb);   // die Reihenfolge der Argumente hängt von der three-Fassung ab (hier r160: Ort, Textur)
      letzteMitSpiegel = true;
      return true;
    } catch (e) { ausgefallen = true; uni.tSpiegel.value = null; return false; }   // geht auf einem alten Gerät etwas schief, bleibt der Spiegel dunkles Glas und das Bild läuft weiter
    finally { renderer.setRenderTarget(alt); renderer.shadowMap.autoUpdate = schatten; renderer.setViewport(vp); mesh.visible = true; }
  };
  return { mesh, zeichne, entsorgen() { if (fb) fb.dispose(); mat.dispose(); mesh.geometry.dispose(); } };
}

// pr (optional): Die Halle ist der PR-Raum. { rang, titel, level, ausgang }, die Übungen tragen scheiben und wert. prTuer (optional): Im Gym steht die Tür zum PR-Raum, der Aufruf kommt, wenn die Figur durch ist. abTuer: Die Figur kommt gerade aus dem PR-Raum zurück.
export async function raumOeffnen({ lade3d, titel, uebungen, beiStation, beiStationWeg, beiZu, spieler, status, pr, prTuer, abTuer, test, beiSchwach, frei: umsehen }) {   // im Raum heißt der Schalter „umsehen“: frei() gibt es hier schon (Figur freistellen)   // frei (27.12.2026, Devin: „im Fitnessstudio rumlaufen“): nur umsehen, keine Reihenfolge, kein Weg zur nächsten Station, an den Geräten zeigt die Figur die Übung, nichts zählt   // beiSchwach(ms) (optional, 27.11.): das Gerät ist für das Gym zu langsam, die App wechselt zu „Nur mein Plan“   // status (optional): liefert den Spielstand für die Waage im Eingang; ohne ihn gibt es keine Waage
  // 29.11.2026 (Devin: „beim PA-Raum die Kamerasicht, wenn du reinkommst, besser machen … den Raum erhöhen … genauso wie beim wo du deinen Trainingsplan siehst, normal bewegen“):
  // Der PR-Raum ist höher (WAND gilt ab hier je Raum) und hat Kamera und Steuerung wie die Halle (PRK). Plan, Karte, Statuen und Einführung der Halle bleiben nur in der Halle (LIVE).
  const WAND = pr ? Math.max(WAND_PR, WAND_STD) : WAND_STD, PRK = !!pr;
  const LIVE = !pr;   // Live-Gym: frei laufen (WASD, Maus, zwei Knüppel), Anzeige wie im Spiel, Einrichtung der Vorlage
  const SELBST = !STILL;   // 27.11.2026 (Strand-Gym Stufe 1): selbst laufen, kein Springen und kein Hinlaufen per Antippen (bei „Bewegung reduzieren“ bleibt der direkte Weg)
  const LOOKL = true;   // Look der Vorlage (Farben, Marmor mit Spiegelung, Glasdach, Schein, Qualitätsstufen) seit 10.11. nachts auch im PR-Raum; dort bleiben orangenes Licht, Gummiplatten und Scheiben
  const LOOK = document.documentElement.dataset.look, GOLD = LOOK !== 'lagune', WELT = GYM_WELT[LOOK] || GYM_WELT.champagner, P = weltPalette(GOLD ? FARBEN_LIVE : LOOK === 'klar' ? FARBEN_KLAR : FARBEN_LAGUNE, WELT);   // 28.11.: fünf Welten (Look 5), Licht und Akzente aus GYM_WELT
  const WA = WELT.akzent, WB = WELT.akzent2, WHELL = hexMisch(WB, '#FFFFFF', 0.55);   // Akzent, zweiter Akzent und ein heller Ton daraus (für Leuchtschrift und Lichtlinien)   // seit 18.11.2026 folgt der Raum der Farbwahl: Schwarz-Gold und Sport dunkel (Vorlage), Klar und Lagune hell
  let zeitWahl = null; try { zeitWahl = localStorage.getItem('dk_gym_zeit'); } catch (e) {}
  const nativNacht = GOLD, zeitNacht = zeitWahl === 'nacht' || (zeitWahl !== 'tag' && nativNacht);   // Tag oder Nacht: ohne Wahl gilt die Farbwelt (Schwarz-Gold ist Nacht)
  const TAGP = nativNacht ? (LOOKL ? AUSSEN_ABEND : AUSSEN_TAG) : P, NACHTP = nativNacht ? P : AUSSEN_NACHT;   // die Farben für draußen bei Tag und bei Nacht (Live-Gym: der helle Stand ist der Abend)
  // Oberfläche
  const wurzel = el('div', 'raum'); wurzel.setAttribute('role', 'dialog'); wurzel.setAttribute('aria-modal', 'true'); wurzel.setAttribute('aria-label', pr ? 'PR-Raum' : 'Trainingsraum');
  const bild = el('canvas', 'raum-bild'); bild.setAttribute('aria-label', 'Begehbares Gym mit den Geräten des Tages, von oben');
  const zu = el('button', 'raum-zu', '✕'); zu.type = 'button'; zu.setAttribute('aria-label', 'Raum verlassen');
  const kopf = el('div', 'raum-kopf'), kopfT = el('b', null, titel || 'Dein Gym heute'), kopfS = el('span', 'raum-stand');
  const punkte = el('div', 'raum-punkte'); if (!pr && !umsehen) uebungen.forEach(() => punkte.append(el('i')));
  const kopfText = el('div', 'raum-kopftext'); kopfText.append(kopfT, kopfS); kopf.append(zu, kopfText, punkte);
  const tipp = el('div', 'raum-tipp', pr ? (matchMedia('(pointer: coarse)').matches ? 'Knüppel: laufen · Wischen: umsehen · Kreis am Gerät: PR eintragen' : 'WASD: laufen · Maus ziehen: umsehen · Kreis am Gerät: PR eintragen') : spieler ? 'Knüppel: laufen · Wischen: Kamera' + (status ? ' · Waage: Status' : '') : 'Station' + (status ? ', Waage' : '') + ' oder Spiegel antippen · Knüppel: selbst laufen');
  const stick = el('div', 'raum-stick'), stickK = el('i'); stick.append(stickK); stick.setAttribute('aria-hidden', 'true');
  const weiter = el('button', 'raum-weiter'); weiter.type = 'button';
  const unten = el('div', 'raum-unten'); unten.append(stick, weiter);
  const karte = el('section', 'raum-karte'), kKopf = el('div', 'raum-karte-kopf'), kNr = el('span', 'raum-nr'), kZurueck = el('button', 'raum-zurueck', 'Zurück'), kInhalt = el('div', 'raum-inhalt'); kZurueck.type = 'button';
  // Griff zum Runterwischen (07.11.2026, Devin: „damit du es einfach runtersliden kannst, damit du nur die Übung siehst … wieder hochsliden, wenn du fertig bist“)
  const kGriff = el('button', 'raum-griff'), kTitel = el('div', 'raum-kopf-links'), kName = el('b', 'raum-kname'); kGriff.type = 'button'; kGriff.append(el('i'));
  kGriff.setAttribute('aria-label', 'Karte nach unten schieben'); kGriff.setAttribute('aria-expanded', 'true');
  kTitel.append(kNr, kName); kKopf.append(kTitel, kZurueck); karte.append(kGriff, kKopf, kInhalt);
  const meldung = el('div', 'raum-meldung'); meldung.setAttribute('role', 'status');
  const popEl = el('div', 'raum-pop'), blitz = el('div', 'raum-blitz');
  const laden = el('div', 'raum-laden'), ladenT = el('p', null, 'Dein Gym wird aufgebaut …'); laden.append(el('i', 'raum-kreis'), ladenT);
  const ladenZu = el('button', 'knopf klein raum-abbrechen', 'Abbrechen'); ladenZu.type = 'button'; laden.append(ladenZu); ladenZu.addEventListener('click', () => schliessen(false));   // Ausweg, solange es lädt
  const ende = el('div', 'raum-ende');
  wurzel.append(bild, kopf, tipp, unten, karte, meldung, popEl, blitz, laden, ende);
  wurzel.classList.add('faehrt');
  document.body.append(wurzel);

  let letzterTipp = null, erkAn = false, a = null, offen = true, beobachter = null, sichtBeob = null, aufraeumen = null, spiegelEnde = null, livePlan = null, liveKarte = null;   // livePlan, liveKarte: Anzeige im Live-Gym
  // Start-Merker (27.11.): gezählt wird beim Öffnen, gelöscht beim Urteil der Start-Messung, beim normalen Schließen und beim Verlassen der Seite. Bleibt er stehen, ist die Seite im Gym abgestürzt
  const merkerWeg = () => { if (pr || test) return; const g = geraetLies(); if (g.offen) { delete g.offen; geraetSchreib(g); } };
  if (!pr && !test) { const g = geraetLies(); if (!g.schwach) { g.offen = (g.offen || 0) + 1; geraetSchreib(g); } window.addEventListener('pagehide', merkerWeg); }
  function schliessen(geschafft, still) {
    if (!offen) return; offen = false;
    merkerWeg(); window.removeEventListener('pagehide', merkerWeg);
    try { if (erkLauf) erkLauf.ende(); } catch (e) { /* lädt noch: erkLauf ist noch nicht angelegt (Fund von LOOK, 30.11.2026) */ }
    if (beobachter) beobachter.disconnect();
    if (sichtBeob) sichtBeob.disconnect();
    if (aufraeumen) aufraeumen();
    try { if (saunaEnde) saunaEnde(); } catch (e) { /* lädt noch: noch nicht angelegt */ }   // Stufe 2d: Sauna-Zeit beim Schließen speichern
    if (spiegelEnde) spiegelEnde();
    if (a) { a.entsorgen(); if (a.renderer.forceContextLoss) a.renderer.forceContextLoss(); }
    wurzel.remove();
    if (beiZu && !still) beiZu(!!geschafft);
  }
  zu.addEventListener('click', () => schliessen(false));

  let M, stehen;
  try { M = await lade3d(); stehen = (await import('./einleitung.js')).stehen; } catch (e) { schliessen(false, true); throw e; }   // 25.12.2026: Raum weg, app.js sagt Bescheid (vorher blieb der Ladekreis ohne Ausweg stehen)
  if (!offen) return;
  const { THREE, V, Ansicht, gelenke, standLeben } = M;   // standLeben (Sitzung FIGUR, 28.11.): Atem und Gewichtsverlagerung im Stand
  const Y = V(0, 1, 0), css = (n) => getComputedStyle(wurzel).getPropertyValue(n).trim();

  try { a = new Ansicht(bild, { hell: !GOLD, hintergrund: P.himmel, farbeA: css('--verlauf-a'), farbeB: css('--verlauf-b') }); } catch (e) { schliessen(false, true); throw e; }   // Handy ohne 3D (WebGL)
  a.steuerung.dispose();
  a.steuerung = { autoRotate: false, target: V(), minDistance: 0, maxDistance: 0, update() {}, dispose() {}, getAzimuthalAngle: () => 0 };   // die Kamera führt der Raum selbst
  if (spieler && spieler.bauen) { try { await spieler.bauen(a, M); } catch (e) { schliessen(false, true); throw e; } if (!offen) return; }
  const hochkant = () => bild.clientHeight > bild.clientWidth * 1.2;
  const sichtOben = () => (hochkant() ? 60 : 44), sichtStation = () => (hochkant() ? 56 : 42);
  a.kamera.near = 0.1; a.kamera.far = 1200; a.kamera.fov = sichtOben(); a.kamera.updateProjectionMatrix();
  const szene = a.szene;
  for (const o of szene.children) if (o.isMesh && /Circle|Ring/.test(o.geometry.type)) o.visible = false;   // Boden und Ring der Bühne: hier nicht
  if (GOLD && !LOOKL) { const lila = new THREE.DirectionalLight(0x9b6cff, spieler ? 0.5 : 1.5); lila.position.set(-1, 5, -2.5); szene.add(lila); }
  if (LIVE) { const warm = new THREE.DirectionalLight(hexZahl(hexMisch(WELT.licht, '#FFFFFF', 0.25)), 1.1 * WELT.lichtStaerke / 0.75 * (GOLD ? 1 : 0.6)); warm.position.set(-2, 5, -3); szene.add(warm); }   // Live-Gym: warmes Licht von den goldenen LED
  const lichter = szene.children.filter((o) => o.isDirectionalLight);
  let kameraLicht = null;   // eigener Charakter: warmes Licht aus Richtung der Kamera, so stimmt der Hautton von jeder Seite
  if (spieler) { kameraLicht = new THREE.DirectionalLight(0xfff0e4, GOLD ? 1.1 : 0.6); szene.add(kameraLicht); }
  const halle = hallenMass(uebungen.length, WAND, LIVE);   // Stufe 2a: Galerie und Treppe nur in der Halle
  szene.fog = new THREE.Fog(P.himmelHorizont,Math.max(70, halle.laenge + 30), 520 + halle.laenge);
  // Geräte passend zum Raum
  const gm = a.geraete;
  gm.mRahmen.color.set(P.rahmen); gm.mPolster.color.set(P.polster); gm.mGummi.color.set(P.gummi);
  if (P.metall) { gm.mMetall.color.set(P.metall); gm.mKabel.color.set(P.metall); }
  // Gym-Grafik c (09.12.2026, Auftrag: „Metall, Gummi und Polster unterscheidbar“): nur der Glanz der gemeinsamen Geräte-Stoffe, keine Form, keine Farbe, kein Platz. Leder mit weichem Schimmer,
  // Gummi ganz matt, Rahmen als glänzender Pulverlack, Chrom klarer. Gilt nur im Gym (eigene Ansicht, eigene Stoffe). Formen (Schrauben, Griffe) stehen in figur.js und bleiben.
  gm.mPolster.roughness = 0.52; gm.mPolster.envMapIntensity = 0.75; gm.mGummi.roughness = 0.92; gm.mGummi.envMapIntensity = 0.15; gm.mScheibe.roughness = 0.72; gm.mScheibe.envMapIntensity = 0.35;
  gm.mRahmen.roughness = 0.36; gm.mRahmen.metalness = 0.4; gm.mDK.roughness = 0.42; gm.mMetall.roughness = 0.14;

  const tex = (c, wdh) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (wdh) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const grund = (farbe, opt) => new THREE.MeshBasicMaterial(Object.assign({ color: farbe, toneMapped: false }, opt));
  const flach = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); return m; };
  /* Gym-Grafik b (09.12.2026, Auftrag: „schwebende Anzeige über den Stationen edel statt billig: saubere Kanten, feiner Schein, lesbar, kein Flackern“): ein Stil für alle schwebenden Schilder
     (Station, Spiegel, Waage, PR-Tür, Ziel): dunkles Glas mit feinem Verlauf, haarfeine Kante in den Farben der Welt, zarter Schein ringsum, Plakette mit Fassung und Glanz. Alles in dieselbe Leinwand gemalt:
     ein Sprite wie bisher (verblasst als Ganzes, die Prüfseite liest material.map). Leinwand 768 Punkte breit: die Pille ist so fein wie vorher (708 Punkte), der Rand ringsum trägt den Schein,
     der Grafikspeicher bleibt wie vorher (die Schilder sind erst ab gut 4 m Abstand zu sehen, feiner bringt nichts). Die Pille ist auf dem Bildschirm genau so groß wie vorher (pilleMass). Keine neuen Wörter, gleiche Schrift. */
  const pilleRand = (B) => [Math.round(B * 0.039), Math.round(B * 0.0264)];   // Rand links/rechts und oben/unten für den Schein
  const pilleMass = (altB, altH, altPB, altPH, B) => { const [rl, ro] = pilleRand(B), pb = B - 2 * rl, ph = pb * altPH / altPB, H = Math.round(ph + 2 * ro); return { B, H, k: ph / altPH, sx: (altPB / altB) / (pb / B), sy: (altPH / altH) / (ph / H) }; };
  const PILLE = pilleMass(720, 180, 708, 152, 768);   // Station, Spiegel, Waage, PR-Tür: 768 × 192, Pille 708 × 152
  const kreisPfad = (x, cx, cy, r) => { x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); };
  function pilleMalen(x, B, H, { altPH = 152, symbol = null, symbolSchrift = '600 68px', zeilen = [], schrift = '600 50px', zeilenAbst = 56, textFarbe = P.schild.text, a = P.schild.a, b = P.schild.b }) {
    const [l, o] = pilleRand(B), w = B - 2 * l, h = H - 2 * o, r = h / 2, k = h / altPH, px = (s) => s.replace(/(\d+)px/, (_, n) => Math.round(n * k) + 'px ') + SCHRIFT;
    x.clearRect(0, 0, B, H);
    x.save(); x.shadowColor = hexRgba(a, 0.5); x.shadowBlur = 18 * k; x.fillStyle = P.schild.grund; runde(x, l, o, w, h, r); x.fill(); x.restore();   // Schein ringsum (nur außen sichtbar)
    x.fillStyle = P.schild.grund; runde(x, l, o, w, h, r); x.fill();
    const glas = x.createLinearGradient(0, o, 0, o + h); glas.addColorStop(0, 'rgba(255,255,255,0.11)'); glas.addColorStop(0.42, 'rgba(255,255,255,0.025)'); glas.addColorStop(1, 'rgba(0,0,0,0.14)');
    x.fillStyle = glas; runde(x, l, o, w, h, r); x.fill();
    const kante = x.createLinearGradient(l, 0, l + w, 0); kante.addColorStop(0, hexRgba(a, 0.95)); kante.addColorStop(0.55, hexRgba(b, 0.45)); kante.addColorStop(1, hexRgba(a, 0.8));
    x.strokeStyle = kante; x.lineWidth = 1.9 * k; runde(x, l + 0.95 * k, o + 0.95 * k, w - 1.9 * k, h - 1.9 * k, r - 0.95 * k); x.stroke();   // haarfeine Kante
    const glanz = x.createLinearGradient(0, o, 0, o + h * 0.5); glanz.addColorStop(0, 'rgba(255,255,255,0.22)'); glanz.addColorStop(1, 'rgba(255,255,255,0)');
    x.strokeStyle = glanz; x.lineWidth = 1.2 * k; runde(x, l + 4.5 * k, o + 4.5 * k, w - 9 * k, h - 9 * k, r - 4.5 * k); x.stroke();   // Lichtkante innen oben
    let tx = B / 2, mitte = true;
    if (symbol != null) {   // Plakette: Fassung, Verlauf in den Farben der Welt, Glanz oben links, feine Innenlinie
      const cx = l + 84 * k, cy = o + h / 2, mr = 60 * k;
      x.fillStyle = hexRgba(a, 0.22); kreisPfad(x, cx, cy, mr + 5 * k); x.fill();
      const mg = x.createLinearGradient(cx - mr, cy - mr, cx + mr, cy + mr); mg.addColorStop(0, a); mg.addColorStop(1, b); x.fillStyle = mg; kreisPfad(x, cx, cy, mr); x.fill();
      const gg = x.createRadialGradient(cx - mr * 0.38, cy - mr * 0.48, 1, cx - mr * 0.2, cy - mr * 0.3, mr * 0.95); gg.addColorStop(0, 'rgba(255,255,255,0.5)'); gg.addColorStop(0.55, 'rgba(255,255,255,0)'); x.fillStyle = gg; kreisPfad(x, cx, cy, mr); x.fill();
      x.strokeStyle = 'rgba(255,255,255,0.32)'; x.lineWidth = 1.2 * k; kreisPfad(x, cx, cy, mr - 4 * k); x.stroke();
      x.fillStyle = P.schild.kreis; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = px(symbolSchrift); x.fillText(symbol, cx, cy + 5 * k);
      tx = l + 166 * k; mitte = false;
    }
    x.textAlign = mitte ? 'center' : 'left'; x.textBaseline = 'middle'; x.font = px(schrift); x.fillStyle = textFarbe;
    x.save(); x.shadowColor = 'rgba(0,0,0,0.45)'; x.shadowBlur = 4.5 * k; x.shadowOffsetY = 1.1 * k;
    zeilen.forEach((z, i) => x.fillText(z, tx, o + h / 2 + 3 * k + (i - (zeilen.length - 1) / 2) * zeilenAbst * k, mitte ? w - 45 * k : 520 * k));
    x.restore();
  }
  const kiste = (b, h, t) => {   // Kiste mit festen Farben je Seite: bleibt beim Stationswechsel gleich hell
    const g = new THREE.BoxGeometry(b, h, t), c = [], farbe = new THREE.Color();
    for (const x of P.seiten) { farbe.set(x); for (let i = 0; i < 4; i++) c.push(farbe.r, farbe.g, farbe.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
  };

  /* ---------- Plan der Halle ---------- */
  const raum = new THREE.Group(); szene.add(raum);
  const N = uebungen.length, { zStart, zStation, zEnde, zAnfang, laenge: LAENGE, zMitte } = halle;
  const stationen = uebungen.map((u, i) => {
    const links = i % 2 === 0, x = halle.stationX(i);
    return { i, u, links, d: u.d, pos: V(x, 0, zStation(i)), winkel: halle.stationWinkel(i), fertig: !!u.fertig, anim: null, statisch: null };
  });
  const ausLokal = (s, v) => v.clone().applyAxisAngle(Y, s.winkel).add(s.pos);

  /* ---------- Umgebung: Himmel mit Sonne und Meer, das auf die Halle zuläuft (09.11.2026, Devin: „freier … du guckst nach draußen, dann siehst du das Meer … moderner, schöner, mit mehr Design“) ---------- */
  // Farben für Schattierungen kommen als „#RRGGBB“ und gehen ungewandelt in die Schattierer (wie bei wegA und wegB)
  const rgb = (h) => new THREE.Vector3(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  // Himmel: eine große Kugel um alles, im Bildraum „Welt“ (nicht in der Halle), dreht aber mit der Halle mit (legeHalle), so bleibt die Sonne am selben Platz
  const himmelU = { oben: { value: rgb(P.himmelOben) }, horizont: { value: rgb(P.himmelHorizont) }, sonne: { value: rgb(P.sonne) }, sonneRicht: { value: (LOOKL ? V(0.82, 0.075, -0.45) : V(0.78, 0.3, 0.55)).normalize() }, mondRicht: { value: (LOOKL ? V(0.76, 0.17, -0.5) : V(0.78, 0.155, 0.5)).normalize() }, nacht: { value: 0 }, abend: { value: LOOKL ? 1 : 0 } };   // Live-Gym: tiefe Abendsonne vorn rechts, durch die Glasfront zu sehen
  const himmel = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), new THREE.ShaderMaterial({ uniforms: himmelU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vR; void main(){ vR = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vR; uniform vec3 oben, horizont, sonne, sonneRicht, mondRicht; uniform float nacht, abend;
      float hsh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main(){
        vec3 r = normalize(vR); float h = clamp(r.y, 0.0, 1.0);
        vec3 c = mix(horizont, oben, pow(h, 0.5));
        float s = max(dot(r, sonneRicht), 0.0);
        c += sonne * (pow(s, 700.0) * 1.3 + pow(s, 14.0) * 0.2 + (pow(s, 5.0) * 0.38 + pow(s, 60.0) * 0.5) * abend) * (1.0 - nacht);   // abend: großer warmer Hof um die tiefe Sonne (Live-Gym)
        float m = dot(r, mondRicht);
        float scheibe = smoothstep(0.99935, 0.99965, m);
        c += sonne * (0.82 + 0.18 * sin(r.x * 1400.0 + r.y * 900.0) * sin(r.z * 1100.0)) * scheibe * nacht;
        c += sonne * (pow(max(m, 0.0), 260.0) * 0.45 + pow(max(m, 0.0), 16.0) * 0.1) * nacht;
        vec3 q = floor(r * 280.0);
        c += vec3(0.85, 0.9, 1.0) * step(0.9984, hsh(q)) * (0.35 + 0.65 * hsh(q + 3.1)) * smoothstep(0.1, 0.5, r.y) * nacht * (1.0 - scheibe);
        gl_FragColor = vec4(c, 1.0);
      }` }));
  himmel.renderOrder = -10; himmel.frustumCulled = false; szene.add(himmel);
  // Meer: Farbe von flach (nah an der Halle) zu tief, Schaumbänder wandern auf die Terrassen zu, Glitzer; zum Horizont geht es in die Farbe des Himmels über
  const meerU = { zeit: { value: 0 }, zOff: { value: zMitte }, nah: { value: rgb(P.meerNah) }, fern: { value: rgb(P.meerFern) }, schaum: { value: rgb(P.schaum) }, glitzer: { value: rgb(P.glitzer) }, nebel: { value: rgb(P.himmelHorizont) },
    kante: { value: new THREE.Vector3(BREITE / 2 + TERRASSE, zAnfang + 10, zEnde - 8) }, lichtV: { value: V(0, 1, 0) }, lichtC: { value: V(1, 1, 1) } };
  const meerGeo = new THREE.PlaneGeometry(1800, 1800); meerGeo.rotateX(-Math.PI / 2);
  const meer = new THREE.Mesh(meerGeo, new THREE.ShaderMaterial({ uniforms: meerU, fog: false,
    // Der Abstand zur Kamera wird erst im Bildpunkt aus der Lage im Blickraum gerechnet (ein Abstand je Ecke der riesigen Fläche wäre über das ganze Meer falsch gemittelt).
    // Wellen (09.11.2026): drei Wellenzüge geben die Steigung, daraus kommen Lichtspiegelung von Sonne oder Mond (Glanzpfad), Spiegelung des Horizonts am flachen Blickwinkel und Hell und Dunkel der Wellen
    vertexShader: 'varying vec2 vP; varying vec3 vV, vNx, vNy, vNz; uniform float zOff; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = mv.xyz; vP = position.xz + vec2(0.0, zOff); vNx = normalMatrix * vec3(1.0, 0.0, 0.0); vNy = normalMatrix * vec3(0.0, 1.0, 0.0); vNz = normalMatrix * vec3(0.0, 0.0, 1.0); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec2 vP; varying vec3 vV, vNx, vNy, vNz; uniform float zeit; uniform vec3 nah, fern, schaum, glitzer, nebel, kante, lichtV, lichtC;
      void main(){
        float vD = length(vV);
        float dx = max(abs(vP.x) - kante.x, 0.0), dz = max(max(vP.y - kante.y, kante.z - vP.y), 0.0);
        float d = length(vec2(dx, dz));
        float tief = smoothstep(0.0, 90.0, d);
        vec3 c = mix(nah, fern, pow(tief, 0.7));
        float w = sin(d * 0.55 + zeit * 1.1 + sin(vP.y * 0.07 + zeit * 0.2) * 2.0 + sin(vP.x * 0.05) * 1.5);
        float band = smoothstep(0.8, 1.0, w) * (1.0 - smoothstep(0.0, 60.0, d)) * 0.55;
        c += (schaum - c) * band;
        vec2 d1 = vec2(0.90, 0.44), d2 = vec2(-0.42, 0.91), d3 = vec2(0.24, -0.97);
        vec2 g = d1 * cos(dot(d1, vP) * 0.9 + zeit * 0.9) * 0.054 + d2 * cos(dot(d2, vP) * 1.7 + zeit * 1.3) * 0.070 + d3 * cos(dot(d3, vP) * 2.9 + zeit * 2.0) * 0.060;
        g *= 1.0 - smoothstep(25.0, 220.0, vD);
        vec3 nH = normalize(vec3(-g.x, 1.0, -g.y));
        vec3 nV = normalize(nH.x * vNx + nH.y * vNy + nH.z * vNz);
        vec3 V = normalize(-vV);
        float fr = pow(1.0 - max(dot(nV, V), 0.0), 4.0);
        c = mix(c, nebel * 0.85 + 0.06, fr * 0.5);
        c *= 0.92 + 0.5 * (g.x * 0.9 + g.y * 0.6);
        vec3 R = reflect(-V, nV);
        float sp = max(dot(R, lichtV), 0.0);
        c += lichtC * (pow(sp, 700.0) * 2.2 + pow(sp, 70.0) * 0.3) * (1.0 - smoothstep(80.0, 420.0, vD));
        float spiel = 0.5 + 0.5 * sin(vP.x * 0.9 + vP.y * 0.7 + zeit * 1.4) * sin(vP.x * 0.5 - vP.y * 0.8 - zeit * 0.9);
        c = mix(c, c * 1.08 + 0.02, spiel * 0.35 * (1.0 - tief));
        // Glitzer: einzelne runde Funken, je Feld ein eigener Takt (ein Muster aus Sinuswellen sah wie ein Gitter aus), weit weg nicht mehr (sonst flimmert es)
        vec2 zelle = floor(vP * 1.3), innen = fract(vP * 1.3) - 0.5; float hz = fract(sin(dot(zelle, vec2(12.9898, 78.233))) * 43758.5453);
        float fk = pow(max(0.0, sin(zeit * (0.8 + hz) * 2.0 + hz * 40.0)), 20.0) * step(0.6, hz) * pow(smoothstep(0.5, 0.0, length(innen)), 2.0) * (1.0 - smoothstep(8.0, 70.0, vD));
        c += glitzer * fk * 0.9;
        c = mix(c, nebel, smoothstep(80.0, 560.0, vD));
        gl_FragColor = vec4(c, 1.0);
      }` }));
  meer.position.set(0, -0.45, zMitte); meer.renderOrder = -5; raum.add(meer);

  /* ---------- Boden der Halle: Platten, Spiegelung der LED-Schienen ---------- */
  const bodenT = tex(zeichne(2048, 512, (x, b, h) => {
    const g = x.createLinearGradient(0, 0, b, 0); g.addColorStop(0, P.bodenB); g.addColorStop(0.5, P.bodenA); g.addColorStop(1, P.bodenB); x.fillStyle = g; x.fillRect(0, 0, b, h);
    const streifenX = (mx, br) => { const s = x.createLinearGradient(mx - br, 0, mx + br, 0); s.addColorStop(0, P.bodenLicht0); s.addColorStop(0.5, P.bodenLicht); s.addColorStop(1, P.bodenLicht0); x.fillStyle = s; x.fillRect(mx - br, 0, br * 2, h); };
    for (const sx of SCHIENEN_X) { streifenX(b * (0.5 - sx / BREITE), b * 0.84 / BREITE); streifenX(b * (0.5 + sx / BREITE), b * 0.84 / BREITE); }
    const s = x.createLinearGradient(0, h * 0.34, 0, h * 0.66); s.addColorStop(0, P.bodenLicht0); s.addColorStop(0.5, P.bodenLicht); s.addColorStop(1, P.bodenLicht0); x.fillStyle = s; x.fillRect(0, h * 0.34, b, h * 0.32);
    x.strokeStyle = P.fuge; x.lineWidth = 2;
    const spalten = Math.round(BREITE / 2); for (let i = 1; i < spalten; i++) { x.beginPath(); x.moveTo(b * i / spalten, 0); x.lineTo(b * i / spalten, h); x.stroke(); }
    x.beginPath(); x.moveTo(0, 1); x.lineTo(b, 1); x.stroke();
    x.strokeStyle = P.studio.wandLinie; x.lineWidth = 5;   // schmale Lichtlinie 0,6 m vor jeder Längswand (Studio-Look)
    for (const sx of [0.6, BREITE - 0.6]) { x.beginPath(); x.moveTo(b * sx / BREITE, 0); x.lineTo(b * sx / BREITE, h); x.stroke(); }
  }), true);
  bodenT.repeat.set(1, LAENGE / FACH);
  /* Live-Gym: polierter schwarzer Marmor mit goldenen und hellen Adern in großen Platten (1,25 m), der die Halle spiegelt (Spiegelrechnung wie die Spiegelwand, unscharf wie echter Stein, am flachen Blick stärker).
     Ein Bild deckt 4 × 4 Platten (5 m), die Adern laufen über die Fugen; die Fugen rechnet der Schattierer. Der Spiegel wird je nach Qualitätsstufe kleiner oder abgeschaltet (dann bleibt der Glanz der Platten). */
  let bodenSp = null, bodenOpt = null;
  if (LOOKL) {
    const GR = matchMedia('(pointer: coarse)').matches ? 1024 : 2048;
    const marmor = new THREE.CanvasTexture(zeichne(GR, GR, (x, b, h) => {
      x.fillStyle = GOLD ? '#0b0b0d' : '#E2E5EA'; x.fillRect(0, 0, b, h);   // hell: heller Marmor (18.11.)
      for (let k = 0; k < 90; k++) {   // weiche Wolken im Stein
        const px = ruheL(k, 1) * b, py = ruheL(k, 2) * h, r = (0.05 + ruheL(k, 3) * 0.22) * b, g = x.createRadialGradient(px, py, 0, px, py, r), w = ruheL(k, 4) > 0.5;
        g.addColorStop(0, w ? (GOLD ? 'rgba(60,54,48,0.16)' : 'rgba(255,255,255,0.3)') : (GOLD ? 'rgba(0,0,0,0.35)' : 'rgba(120,128,140,0.14)')); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r);
      }
      const ader = (k, farbe, breite, schritte) => {   // eine Ader: ein unruhiger Weg mit Verzweigungen, dreimal versetzt gezeichnet, damit sie über den Rand nahtlos weiterläuft
        let px = ruheL(k, 5) * b, py = ruheL(k, 6) * h, w = ruheL(k, 7) * Math.PI * 2; const weg = [[px, py]];
        for (let i = 0; i < schritte; i++) { w += (ruheL(k * 31 + i, 8) - 0.5) * 0.9; const l = b * (0.01 + ruheL(k + i, 9) * 0.02); px += Math.cos(w) * l; py += Math.sin(w) * l; weg.push([px, py]); }
        for (const ox of [-b, 0, b]) for (const oy of [-h, 0, h]) {
          x.beginPath(); weg.forEach(([qx, qy], i) => (i ? x.lineTo(qx + ox, qy + oy) : x.moveTo(qx + ox, qy + oy))); x.strokeStyle = farbe; x.lineWidth = breite; x.stroke();
        }
      };
      x.lineCap = 'round'; x.lineJoin = 'round';
      x.shadowColor = GOLD ? hexRgba(WA, 0.4) : 'rgba(120,130,150,0.3)'; x.shadowBlur = b / 500;
      for (let k = 0; k < 10; k++) ader(k, (GOLD ? 'rgba(' + hexTeile(hexMisch(WA, '#C9B089', 0.35)).join(',') + ',' : 'rgba(' + hexTeile(hexMisch(WA, '#767E8C', 0.6)).join(',') + ',') + (0.16 + ruheL(k, 10) * 0.3).toFixed(2) + ')', b / 1500 + ruheL(k, 11) * b / 1000, 60 + Math.floor(ruheL(k, 12) * 80));
      x.shadowBlur = 0;
      for (let k = 16; k < 46; k++) ader(k, (GOLD ? 'rgba(190,175,150,' : 'rgba(255,255,255,') + (0.08 + ruheL(k, 10) * 0.14).toFixed(2) + ')', b / 1400, 30 + Math.floor(ruheL(k, 12) * 50));
      for (let k = 0; k < 2600; k++) { x.fillStyle = 'rgba(255,240,210,' + (ruheL(k, 13) * 0.06).toFixed(3) + ')'; x.fillRect(ruheL(k, 14) * b, ruheL(k, 15) * h, 1.5, 1.5); }
    }));
    marmor.wrapS = marmor.wrapT = THREE.RepeatWrapping; marmor.anisotropy = 8;   // ungewandelt (wie das Spiegelbild schon im Farbraum des Bildschirms)
    bodenSp = spiegelFlaeche(THREE, BREITE, LAENGE, bodenOpt = { skala: 0.5, ohneBremse: true, nurDrinnen: true, innen: () => K.pos.y < WAND && K.pos.x > -BREITE / 2 && K.pos.x < BREITE / 2 && K.pos.z < zAnfang && K.pos.z > zEnde,
      uni: { marmor: { value: marmor }, wdh: { value: new THREE.Vector2(BREITE / 5, LAENGE / 5) }, an: { value: 1 }, glanzStark: { value: 0.62 } },
      stoff: (uni) => new THREE.ShaderMaterial({ uniforms: uni, fog: false, toneMapped: false,
        vertexShader: 'uniform mat4 textureMatrix; varying vec4 vT; varying vec2 vU; varying vec3 vW; void main(){ vT = textureMatrix * vec4(position, 1.0); vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `uniform sampler2D tSpiegel, marmor; uniform vec2 wdh; uniform float an, glanzStark; varying vec4 vT; varying vec2 vU; varying vec3 vW;
          void main(){
            vec2 st = vU * wdh; vec3 c = texture2D(marmor, st).rgb;
            vec2 f = fract(st * 4.0), fr = min(f, 1.0 - f); float rand = min(fr.x, fr.y), fuge = smoothstep(0.0, 0.006, rand);   // Fugen der Platten
            c *= mix(0.25, 1.0, fuge); c += vec3(0.05, 0.04, 0.03) * (1.0 - smoothstep(0.006, 0.016, rand)) * fuge;
            vec3 v = normalize(cameraPosition - vW); float fres = 0.22 + 0.78 * pow(1.0 - clamp(v.y, 0.0, 1.0), 4.0);
            if (an > 0.5) {
              vec2 uv = vT.xy / vT.w, ver = (c.rg - 0.05) * 0.012;   // die Adern verziehen das Bild ein wenig, ein Hauch Unschärfe wie bei Stein
              vec2 d = vec2(0.0016, 0.0022);
              vec3 r = texture2D(tSpiegel, uv + ver).rgb * 0.36 + (texture2D(tSpiegel, uv + ver + d).rgb + texture2D(tSpiegel, uv + ver - d).rgb + texture2D(tSpiegel, uv + ver + vec2(-d.x, d.y)).rgb + texture2D(tSpiegel, uv + ver + vec2(d.x, -d.y)).rgb) * 0.16;
              float k = glanzStark * fres * fuge; c = c * (1.0 - k * 0.6) + r * k;
            }
            gl_FragColor = vec4(c, 1.0);
          }` }) });
    bodenSp.mesh.rotation.x = -Math.PI / 2; bodenSp.mesh.position.set(0, 0, zMitte); bodenSp.mesh.renderOrder = -1; raum.add(bodenSp.mesh);
  } else raum.add(flach(new THREE.PlaneGeometry(BREITE, LAENGE), grund(0xffffff, { map: bodenT }), 0, 0, zMitte));
  // Terrassen aus Holz rund um die Halle, dazu je ein Steg ins Meer vor dem Eingang und hinter dem Ziel
  const holzT = tex(zeichne(256, 256, (x, b, h) => {
    for (let i = 0; i < 8; i++) { x.fillStyle = TAGP.holz[i % 2]; x.fillRect(i * 32, 0, 32, h); }   // acht Bohlen nebeneinander
    x.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 0; i < 8; i++) { x.fillRect(i * 32, 0, 2, h); x.fillRect(i * 32, (i * 97) % h, 32, 2); }   // Fugen und versetzte Stöße
  }), true);
  const holzMats = [];
  const planken = (b, l, x, y, z) => { const t = holzT.clone(); t.needsUpdate = true; t.repeat.set(b / 1.6, l / 1.6); const m = flach(new THREE.PlaneGeometry(b, l), grund(0xffffff, { map: t }), x, y, z); raum.add(m); holzMats.push(m.material); return m; };
  for (const s of [-1, 1]) planken(TERRASSE, LAENGE, s * (BREITE / 2 + TERRASSE / 2), -0.02, zMitte);   // Terrassen an den Längsseiten
  planken(BREITE + 2 * TERRASSE, 10, 0, -0.02, zAnfang + 5);   // Vorplatz am Eingang
  planken(BREITE + 2 * TERRASSE, 8, 0, -0.02, zEnde - 4);   // Terrasse hinter dem Ziel
  planken(TUER_B + 1.2, 16, 0, -0.01, zAnfang + 18);   // Steg ins Meer vor dem Eingang
  planken(TUER_B + 1.2, 30, 0, -0.01, zEnde - 23);   // Steg ins Meer hinter dem Ziel

  /* ---------- Glashalle (09.11.2026): Sockel, Glas mit Glanz, schmale Sprossen und ein Balken oben; das Dach bleibt offen (Himmel, Sonne), nur Sparren und LED-Schienen ---------- */
  const wandM = grund(0xffffff, { vertexColors: true });
  const glasM = new THREE.MeshBasicMaterial({ color: P.glasTon, transparent: true, opacity: P.glasStark, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const sprosseM = grund(P.sprosse), sprosseGeo = new THREE.BoxGeometry(1, 1, 1), m4 = new THREE.Matrix4(), qNull = new THREE.Quaternion();
  const glanzT = tex(zeichne(256, 128, (x, b, h) => {   // drei schräge Lichtbänder wie Spiegelungen im Glas
    for (const [px, br, al] of [[30, 40, 0.55], [105, 14, 0.35], [160, 52, 0.4]]) {
      const g = x.createLinearGradient(px, 0, px + br, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,' + al + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(px, 0); x.lineTo(px + br, 0); x.lineTo(px + br - 46, h); x.lineTo(px - 46, h); x.closePath(); x.fill();
    }
  }), true);
  // Eine Glasfront von (x0, z0) nach (x1, z1) in Hallen-Koordinaten, von der Höhe y0 bis y0 + h. Gibt die Gruppe zurück (zum Ausblenden)
  function glasFront(x0, z0, x1, z1, y0, h, opt) {
    const o = Object.assign({ raster: 2.45, dick: 0.1, sockel: 0, balken: false, riegel: [] }, opt), dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / o.raster));
    const g = new THREE.Group(); g.position.set((x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2); g.rotation.y = Math.atan2(-dz, dx); raum.add(g);
    g.add(new THREE.Mesh(new THREE.PlaneGeometry(L, h), glasM));
    const t = glanzT.clone(); t.needsUpdate = true; t.repeat.set(Math.max(1, L / 9), 1);
    const glanz = new THREE.Mesh(new THREE.PlaneGeometry(L, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: P.glanzStark, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    glanz.position.z = 0.012; g.add(glanz);
    const sp = new THREE.InstancedMesh(sprosseGeo, sprosseM, n + 1 + o.riegel.length);
    for (let i = 0; i <= n; i++) { m4.compose(V(-L / 2 + i * L / n, 0, 0), qNull, V(o.dick, h, o.dick * 1.6)); sp.setMatrixAt(i, m4); }
    o.riegel.forEach((ry, j) => { m4.compose(V(0, ry - y0 - h / 2, 0), qNull, V(L, o.dick * 0.8, o.dick * 1.6)); sp.setMatrixAt(n + 1 + j, m4); });   // waagerechte Riegel (Stufe 2a, hohe Glasfront)
    sp.instanceMatrix.needsUpdate = true; sp.frustumCulled = false; g.add(sp);
    if (o.sockel) { const s = new THREE.Mesh(kiste(L, o.sockel, 0.3), wandM); s.position.y = -h / 2 - o.sockel / 2; g.add(s); }
    if (o.balken) { const b = new THREE.Mesh(kiste(L, 0.3, 0.34), wandM); b.position.y = h / 2 + 0.15; g.add(b); }
    return g;
  }
  const SOCKEL = LIVE ? 0.12 : 0.5, hGlas = WAND - SOCKEL,   // Stufe 2a: in der Halle Glas vom Boden bis unter die Decke (unten nur eine schmale Kante)
  wandVorn = [], wandHinten = [];
  /* Studio-Gebäude (09.11.2026, Devin: „… wie ein richtiges, modernes Fitnessstudio, modern, schwarz, nicht hell … von außen Wände und ein Flachdach, von oben nicht hineinsehen“):
     Wände zu, Dach zu, das Meer nur durch die Glasfront rechts. Dach und Decke sind ein Quader: Die Oberseite sieht man nur von oben, die Unterseite nur von unten, dazwischen gibt es keinen Durchblick. */
  const ST = P.studio;
  const ruhe = (u, v) => { const s = Math.sin(u * 12.9898 + v * 78.233) * 43758.5453; return s - Math.floor(s); };   // fester „Zufall“ für feines Korn, damit die Flächen nicht flach wirken
  const korn = (x, b, h, n, a, sal) => { for (let k = 0; k < n; k++) { x.fillStyle = 'rgba(255,255,255,' + (ruhe(k, sal) * a).toFixed(3) + ')'; x.fillRect(ruhe(k, sal + 1) * b, ruhe(k, sal + 2) * h, 2, 2); } };
  const wandT = tex(zeichne(1024, 1024, (x, b, h) => {   // Innenwand: vier Platten je Feld, dunkle Fugen mit feinem Lichtrand, Sockelleiste mit Lichtlinie
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, ST.wandB); g.addColorStop(0.5, ST.wand); g.addColorStop(1, ST.wandB); x.fillStyle = g; x.fillRect(0, 0, b, h);
    for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(i * b / 4 - 3, 0, 6, h); x.fillStyle = ST.wandLinie; x.globalAlpha = 0.3; x.fillRect(i * b / 4 + 3, 0, 2, h); x.globalAlpha = 1; }
    x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, h * 0.9, b, h * 0.1);
    x.fillStyle = ST.wandLinie; x.fillRect(0, h * 0.9 - 3, b, 5);
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 0, b, h * 0.05);
    korn(x, b, h, 1500, 0.035, 1);
  }), true);
  const fassadeT = tex(zeichne(1024, 1024, (x, b, h) => {   // Außenwand: dunkle Platten mit schmalen Lichtlinien oben und unten
    x.fillStyle = ST.fassade; x.fillRect(0, 0, b, h);
    for (let i = 0; i < 4; i++) { x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(i * b / 4 - 2, 0, 4, h); }
    x.fillStyle = ST.fassadeLinie; x.fillRect(0, h * 0.04, b, 4); x.fillRect(0, h * 0.9, b, 3);
    korn(x, b, h, 1200, 0.03, 5);
  }), true);
  const deckeT = tex(zeichne(512, 512, (x, b, h) => {   // Akustikdecke: Platten mit feiner Fuge und Lamellen
    x.fillStyle = ST.decke; x.fillRect(0, 0, b, h);
    x.strokeStyle = ST.deckeLinie; x.lineWidth = 3; x.strokeRect(2, 2, b - 4, h - 4);
    x.fillStyle = 'rgba(255,255,255,.025)'; for (let i = 0; i < 16; i++) x.fillRect(0, i * h / 16, b, 2);
  }), true);
  deckeT.repeat.set(BREITE / 3.1, LAENGE / 3.1);
  const dachT = tex(zeichne(512, 512, (x, b, h) => {   // Dachhaut in Bahnen
    x.fillStyle = ST.dach; x.fillRect(0, 0, b, h);
    x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(0, 0, b, 3); x.fillRect(0, 0, 3, h);
    korn(x, b, h, 600, 0.04, 8);
  }), true);
  dachT.repeat.set(BREITE / 2.4, LAENGE / 2.4);
  // Stoff für eine Wandfläche der Länge laenge ab Höhe y0 mit Höhe h (die Platten bleiben überall gleich groß)
  const flaeche = (T, laenge, y0, h) => { const t = T.clone(); t.needsUpdate = true; t.repeat.set(Math.max(0.2, laenge / FACH), h / WAND); t.offset.set(0, y0 / WAND); return grund(0xffffff, { map: t }); };
  const obenM = grund(ST.dach);
  // Wandquader von (x0, z0) bis (x1, z1); innen: welche Seite in die Halle schaut ('+x', '-x', '+z' oder '-z'), die anderen sind Außenwand
  const wandKasten = (x0, x1, z0, z1, y0, y1, innen) => {
    const bx = x1 - x0, bz = z1 - z0, h = y1 - y0, laengs = innen === '+x' || innen === '-x', len = laengs ? bz : bx;
    const mi = flaeche(wandT, len, y0, h), ma = flaeche(fassadeT, len, y0, h), m = [ma, ma, obenM, obenM, ma, ma];
    m[{ '+x': 0, '-x': 1, '+z': 4, '-z': 5 }[innen]] = mi;
    const k = new THREE.Mesh(new THREE.BoxGeometry(bx, h, bz), m); k.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return k;
  };
  const wandL = new THREE.Group(); raum.add(wandL);   // linke Längswand: zu (Spiegel und DK-Tafeln kommen dazu)
  wandL.add(wandKasten(-BREITE / 2 - WAND_D / 2, -BREITE / 2 + WAND_D / 2, zEnde + WAND_D / 2, zAnfang - WAND_D / 2, 0, WAND, '+x'));
  const wandR = glasFront(BREITE / 2, zAnfang, BREITE / 2, zEnde, SOCKEL, hGlas, { sockel: SOCKEL, balken: true, riegel: LIVE && WAND > 7 ? [3.1, 6.2] : [] });   // rechte Längswand: die Glasfront zum Meer
  for (const z of [zAnfang, zEnde]) {   // Stirnwände mit Türöffnung (Eingang und Ziel)
    const liste = z === zAnfang ? wandVorn : wandHinten, innen = z === zAnfang ? '-z' : '+z', z0 = z - WAND_D / 2, z1 = z + WAND_D / 2;
    for (const m of [wandKasten(-BREITE / 2 - WAND_D / 2, -TUER_B / 2, z0, z1, 0, WAND, innen), wandKasten(TUER_B / 2, BREITE / 2 + WAND_D / 2, z0, z1, 0, WAND, innen), wandKasten(-TUER_B / 2, TUER_B / 2, z0, z1, TUER_H, WAND, innen)]) { raum.add(m); liste.push(m); }
  }
  // Flachdach mit Rand; die Unterseite des Quaders ist die Decke
  const fassM = grund(0xffffff, { map: fassadeT }), dachM = grund(0xffffff, { map: dachT }), deckeM = grund(0xffffff, LOOKL ? { map: deckeT, transparent: true, opacity: 0.96, depthWrite: false } : { map: deckeT });   // Live-Gym: Glasdach, nachts fast schwarz, am Abend sieht man den Himmel
  const dachPlatte = new THREE.Mesh(new THREE.BoxGeometry(BREITE + 2 * WAND_D, 0.35, LAENGE + 2 * WAND_D), [fassM, fassM, dachM, deckeM, fassM, fassM]);
  dachPlatte.position.set(0, WAND + 0.175, zMitte); raum.add(dachPlatte);
  if (LOOKL) {   // Glasdach: dunkle Träger quer und längs, die LED-Schienen sitzen darunter
    const balkenM = grund(0x0b0b0e), bh = 0.16, by = WAND - 0.09 + bh / 2;
    for (let z = zAnfang - FACH / 2; z > zEnde; z -= FACH) { const b = new THREE.Mesh(new THREE.BoxGeometry(BREITE, bh, 0.26), balkenM); b.position.set(0, by, z); raum.add(b); }
    for (const x of [...SCHIENEN_X, ...SCHIENEN_X.map((v) => -v)]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, bh, LAENGE), balkenM); b.position.set(x, by + 0.002, zMitte); raum.add(b); }
  }
  /* Stufe 2l (13.12.2026, Devin: „dass die Decke aus Natur besteht, aus Blättern und Pflanzen, wenn man nach oben guckt“): Blätterdach unter dem Glasdach.
     Büschel aus Blättern als flache Karten (ein Bild, selbst gemalt, Farben der Welt wie die Palmen), dicht an der Decke (über der höchsten Kamera: sie hängen nie im Bild), mit Lücken,
     durch die der Himmel schaut; das Lichtband über dem Gang bleibt frei. Ranken hängen an Glasfront, Rück- und Eingangswand von der Decke (näher an der Wand, als die Kamera kommt).
     Auf dem Boden liegen am Tag weiche Sonnenflecken (Licht fällt durch die Blätter), nachts sind sie aus. Ebene 2: Der Marmorboden spiegelt das Dach nicht (kein zweiter Durchgang).
     Bewegung seit Stufe 2o über windAn (Wind). 3 Zeichenaufrufe. laubM und fleckenM folgen Tag und Nacht (siehe tagNacht). */
  let laubM = null, fleckenM = null, laubTest = null;
  if (LIVE && LOOKL) {
    const gruen = TAGP.palme || ['#1C8458', '#66D48F'], q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), m4l = new THREE.Matrix4(), c4 = new THREE.Color();
    const blatt = (c, l, br, ton) => { c.fillStyle = hexMisch(gruen[0], gruen[1], ton); c.beginPath(); c.moveTo(-l / 2, 0); c.quadraticCurveTo(0, -br, l / 2, 0); c.quadraticCurveTo(0, br, -l / 2, 0); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-l / 2 + 3, 0); c.lineTo(l / 2 - 3, 0); c.stroke(); };
    const laubT = tex(zeichne(256, 256, (c, b, h) => {   // ein Büschel: 30 spitze Blätter mit Mittelrippe in den Grüntönen der Welt, dazwischen bleibt es durchsichtig
      c.clearRect(0, 0, b, h);
      for (let i = 0; i < 30; i++) { const l = 44 + ruheL(i, 5.2) * 52; c.save(); c.translate(30 + ruheL(i, 3.1) * (b - 60), 30 + ruheL(i, 7.7) * (h - 60)); c.rotate(ruheL(i, 1.3) * Math.PI * 2); blatt(c, l, l * (0.3 + ruheL(i, 9.4) * 0.14), 0.12 + ruheL(i, 2.2) * 0.8); c.restore(); }
    }));
    const rankeT = tex(zeichne(128, 512, (c, b, h) => {   // Ranke: drei geschwungene Triebe von oben nach unten, links und rechts kleine Blätter
      c.clearRect(0, 0, b, h);
      for (let s = 0; s < 3; s++) { const x0 = 26 + s * 38, lang = h * (0.62 + ruheL(s, 4.4) * 0.36), wx = (y) => x0 + Math.sin(y / 46 + s * 2.1) * 11;
        c.strokeStyle = hexMisch(gruen[0], '#3A2A1C', 0.35); c.lineWidth = 2.2; c.beginPath(); for (let y = 0; y <= lang; y += 8) c[y ? 'lineTo' : 'moveTo'](wx(y), y); c.stroke();
        for (let y = 10, k = 0; y < lang; y += 17, k++) { c.save(); c.translate(wx(y), y); c.rotate((k % 2 ? 1 : -1) * (0.9 + ruheL(k, s) * 0.5) + Math.PI / 2); c.translate(13, 0); blatt(c, 26 - 8 * (y / lang), 7.5, 0.15 + ruheL(k + 9, s) * 0.8); c.restore(); } }
    }));
    laubM = new THREE.MeshBasicMaterial({ map: laubT, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false });
    const karte = new THREE.PlaneGeometry(1, 1, 3, 3); karte.rotateX(-Math.PI / 2);   // Stufe 2o: 3 × 3 Felder, damit sich die Karte im Wind wellen kann
    const orte = [], yL = WAND - 0.17;
    for (let z = zEnde + 0.9; z < zAnfang - 0.6; z += 1.25) for (let x = -BREITE / 2 + 0.8; x < BREITE / 2 - 0.5; x += 1.25) {
      if (Math.abs(x) < 2.7) continue;   // Lichtband über dem Gang
      const r = ruheL(x * 1.7 + 0.3, z * 0.9); if (r < 0.2) continue;   // Lücken
      orte.push([x + (ruheL(x, z) - 0.5) * 0.9, yL + ruheL(z, x) * 0.1, z + (ruheL(x + 3, z) - 0.5) * 0.9, r]);
    }
    const dach = new THREE.InstancedMesh(karte, laubM, orte.length);
    orte.forEach(([x, y, z, r], i) => { const g = 2.0 + r * 0.9; e4.set((ruheL(i, 0.7) - 0.5) * 0.07, r * 6.283, (ruheL(i, 1.9) - 0.5) * 0.07); q4.setFromEuler(e4); m4l.compose(V(x, y, z), q4, V(g, 1, g)); dach.setMatrixAt(i, m4l); dach.setColorAt(i, c4.setScalar(0.72 + ruheL(i, 6.1) * 0.36)); });
    dach.instanceMatrix.needsUpdate = true; if (dach.instanceColor) dach.instanceColor.needsUpdate = true; dach.frustumCulled = false; dach.layers.set(2); raum.add(dach);
    // Ranken: stehende Karten dicht an der Wand, oben an der Decke
    const rankeM = new THREE.MeshBasicMaterial({ map: rankeT, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false }), rOrte = [];
    for (let z = zEnde + 1.2; z < zAnfang - 1.2; z += 1.3) if (ruheL(z, 2.5) > 0.25) rOrte.push([BREITE / 2 - WAND_D / 2 - 0.16, z, -Math.PI / 2, ruheL(z, 8.8)]);   // Glasfront
    for (let x = -BREITE / 2 + 1.2; x < BREITE / 2 - 1.2; x += 1.3) { if (ruheL(x, 5.1) > 0.3) rOrte.push([x, zEnde + WAND_D / 2 + 0.16, 0, ruheL(x, 1.1)]); if (ruheL(x, 9.3) > 0.3) rOrte.push([x, zAnfang - WAND_D / 2 - 0.16, Math.PI, ruheL(x, 4.2)]); }   // Rückwand, Eingangswand
    const ranken = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 1, 4), rankeM, rOrte.length);
    rOrte.forEach(([x, z, w, r], i) => { const hh = 1.2 + r * 1.0, bb = 0.55 + ruheL(i, 3.3) * 0.25; q4.setFromAxisAngle(Y, w); m4l.compose(V(x, WAND - 0.12 - hh / 2, z), q4, V(bb, hh, 1)); ranken.setMatrixAt(i, m4l); ranken.setColorAt(i, c4.setScalar(0.75 + ruheL(i, 7.4) * 0.3)); });
    ranken.instanceMatrix.needsUpdate = true; if (ranken.instanceColor) ranken.instanceColor.needsUpdate = true; ranken.frustumCulled = false; ranken.layers.set(2); raum.add(ranken); laubM.userData.ranke = rankeM;
    // Sonnenflecken auf dem Boden: weiche helle Flecken (ein Bild, gekachelt), addiert; nur am Tag
    const fleckT = tex(zeichne(512, 512, (c, b, h) => { c.clearRect(0, 0, b, h);
      for (let i = 0; i < 46; i++) { const x = ruheL(i, 11.3) * b, y = ruheL(i, 17.9) * h, r = 16 + ruheL(i, 23.1) * 44;
        for (const [ox, oy] of [[0, 0], [b, 0], [-b, 0], [0, h], [0, -h]]) { const g = c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); g.addColorStop(0, 'rgba(255,240,205,.75)'); g.addColorStop(0.55, 'rgba(255,236,196,.3)'); g.addColorStop(1, 'rgba(255,236,196,0)'); c.fillStyle = g; c.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r); } }
    }), true);
    fleckT.repeat.set(BREITE / 13, LAENGE / 13);
    fleckenM = new THREE.MeshBasicMaterial({ map: fleckT, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
    const flecken = new THREE.Mesh(new THREE.PlaneGeometry(BREITE - 1.2, LAENGE - 1.2), fleckenM); flecken.rotation.x = -Math.PI / 2; flecken.position.set(0, 0.02, zMitte); flecken.renderOrder = 1; flecken.layers.set(2); raum.add(flecken);
    // Pflanztröge an der Rückwand, links und rechts der Zieltür: Holzkasten mit Farn (stehende Blätter-Karten über Kreuz). Sie stehen hinter der Linie, bis zu der die Figur läuft (kein Hindernis nötig).
    const farn = [], zt = zEnde + WAND_D / 2 + 0.36, trogM = grund(GOLD ? '#3B2A1D' : '#8A6B4A');
    for (const sx of [-1, 1]) { const x0 = Math.min(sx * 2.9, sx * 12.3), x1 = Math.max(sx * 2.9, sx * 12.3), trog = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.42, 0.46), trogM); trog.position.set((x0 + x1) / 2, 0.21, zt); raum.add(trog);
      for (let x = x0 + 0.3; x < x1 - 0.2; x += 0.42) farn.push([x, zt + (ruheL(x, 2.2) - 0.5) * 0.12, ruheL(x, 6.6)]); }
    const farnM = new THREE.MeshBasicMaterial({ map: laubT, alphaTest: 0.5, side: THREE.DoubleSide, toneMapped: false }); laubM.userData.farn = farnM;   // Stufe 2o: eigener Stoff, der Farn bewegt sich anders als das Dach
    const farnI = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 2, 3), farnM, farn.length * 2);
    farn.forEach(([x, z, r], i) => { for (let k = 0; k < 2; k++) { const g = 0.8 + r * 0.45; q4.setFromAxisAngle(Y, r * 3.1 + k * Math.PI / 2); m4l.compose(V(x, 0.4 + g * 0.42, z), q4, V(g, g, 1)); farnI.setMatrixAt(i * 2 + k, m4l); farnI.setColorAt(i * 2 + k, c4.setScalar(0.7 + ruheL(i, k + 3.3) * 0.4)); } });
    farnI.instanceMatrix.needsUpdate = true; if (farnI.instanceColor) farnI.instanceColor.needsUpdate = true; farnI.frustumCulled = false; raum.add(farnI);
    laubTest = { karten: orte.length, ranken: rOrte.length, farn: farn.length, yMin: yL - 0.1, dach, flecken };
  }
  const randM = grund(ST.fassade);
  for (const [bx, bz, px, pz] of [[BREITE + 2 * WAND_D, 0.2, 0, zAnfang + WAND_D - 0.1], [BREITE + 2 * WAND_D, 0.2, 0, zEnde - WAND_D + 0.1], [0.2, LAENGE + 2 * WAND_D, -BREITE / 2 - WAND_D + 0.1, zMitte], [0.2, LAENGE + 2 * WAND_D, BREITE / 2 + WAND_D - 0.1, zMitte]]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(bx, 0.45, bz), randM); r.position.set(px, WAND + 0.35 + 0.225, pz); raum.add(r);
  }
  // Geländer aus Glas am Rand der Längsterrassen
  for (const s of [-1, 1]) glasFront(s * (BREITE / 2 + TERRASSE), zAnfang, s * (BREITE / 2 + TERRASSE), zEnde, 0, 1.0, { raster: 3, dick: 0.07 });
  // Palmen (09.11.2026, Devin: „bessere Qualität von Palmen“): geringelter, gebogener Stamm, sechzehn Wedel mit Mittelrippe und Fiedern; eine Form, viele Plätze; die Farben gelten für den Tag, bei Nacht dunkelt ein Ton sie ab
  function palmenGeo() {
    const pos = [], farbe = [], wind = [], idx = [], c0 = new THREE.Color(TAGP.palme[0]), c1 = new THREE.Color(TAGP.palme[1]), stamm = new THREE.Color(TAGP.holz[1]).multiplyScalar(0.7), ring = new THREE.Color(TAGP.holz[1]).multiplyScalar(0.45);
    const punkt = (x, y, z, c, w = 0) => { pos.push(x, y, z); farbe.push(c.r, c.g, c.b); wind.push(w); return pos.length / 3 - 1; };   // w: Gewicht für den Wind (Gym-Grafik 09.12.)
    const HS = 4.6, RINGE = 10, SEITEN = 8, biege = (u) => 0.6 * u * u;
    for (let i = 0; i <= RINGE; i++) { const u = i / RINGE, r = 0.19 - 0.075 * u + (i % 2 ? 0.012 : 0); for (let j = 0; j < SEITEN; j++) { const w = j / SEITEN * Math.PI * 2; punkt(biege(u) + Math.cos(w) * r, u * HS, Math.sin(w) * r, i % 2 ? stamm : ring); } }
    for (let i = 0; i < RINGE; i++) for (let j = 0; j < SEITEN; j++) { const p = i * SEITEN + j, q = i * SEITEN + (j + 1) % SEITEN; idx.push(p, q, p + SEITEN, q, q + SEITEN, p + SEITEN); }
    const sx = biege(1), WEDEL = 14, SEG = 12;
    for (let k = 0; k < WEDEL; k++) {
      const az = k / WEDEL * Math.PI * 2 + k * 0.55, hub = 0.5 + 0.32 * Math.sin(k * 1.9), L = 2.5 + 0.4 * Math.sin(k * 2.7), cx = Math.cos(az), cz = Math.sin(az), sa = -cz, sb = cx;   // sa, sb: waagerecht quer zum Wedel
      const R = [];
      for (let s = 0; s <= SEG; s++) { const t = s / SEG, aus = t * L * Math.cos(hub), auf = t * L * Math.sin(hub) - 1.7 * t * t; R.push([sx + cx * aus, HS + auf, cz * aus]); }
      let vorher = -1;
      for (let s = 0; s <= SEG; s++) {   // Mittelrippe als schmaler Streifen
        const t = s / SEG, br = 0.035 * (1 - t * 0.6), c = c0.clone().lerp(c1, t * 0.7), px = R[s][0], py = R[s][1], pz = R[s][2];
        const l = punkt(px - sa * br, py, pz - sb * br, c, t); punkt(px + sa * br, py, pz + sb * br, c, t);
        if (vorher >= 0) idx.push(vorher, vorher + 1, l, vorher + 1, l + 1, l);
        vorher = l;
      }
      for (let s = 1; s < SEG; s++) {   // Fiedern: je Rippenstück links und rechts ein schmales Dreieck, nach außen und unten gebogen
        const t = s / SEG, len = 1.05 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08)) * (1 - 0.3 * t) + 0.12, c = c0.clone().lerp(c1, t), a = R[s], b = R[s + 1];
        for (const seite of [-1, 1]) {
          const tx = (a[0] + b[0]) / 2 + sa * seite * len + cx * len * 0.22, ty = (a[1] + b[1]) / 2 - len * 0.7, tz = (a[2] + b[2]) / 2 + sb * seite * len + cz * len * 0.22;
          const i0 = punkt(a[0], a[1], a[2], c, t), i1 = punkt(b[0], b[1], b[2], c, (s + 1) / SEG), i2 = punkt(tx, ty, tz, c1.clone().lerp(c0, 0.15 + 0.2 * (1 - t)), Math.min(1.25, t + 0.25));   // Fiederspitzen flattern etwas mehr
          idx.push(i0, i1, i2);
        }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(farbe, 3)); g.setAttribute('windB', new THREE.Float32BufferAttribute(wind, 1)); g.setIndex(idx); return g;
  }
  /* Gym-Grafik a (09.12.2026, Auftrag: „Palmen und Pflanzen mit leichter Windbewegung“): Wind im Vertex-Shader, keine neuen Zeichenaufrufe (Instancing bleibt), kein Rechnen je Bild auf dem Prozessor.
     Der Stamm schwingt kaum (oben rund 4 cm), die Wedel wippen (Spitzen rund 8 cm), jede Pflanze in eigener Phase (aus ihrem Platz in der Halle, die Halle bewegt sich um die Figur, darum windRaum).
     Drinnen (Zimmerpalmen, Kübelpflanzen, Agaven) nur ein Hauch. Bei „Bewegung reduzieren“ ist windStark 0: genau die alte Form, nichts bewegt sich. */
  const windU = { zeit: { value: 0 }, stark: { value: STILL ? 0 : 1 }, innen: { value: BREITE / 2 }, raum: { value: new THREE.Matrix4() }, fein: { value: 1 }, arten: [] };
  /* Stufe 2o „Wind“ (14.12.2026, Devin: „dass die Pflanzen so ein kleines Bewegen haben … nicht alle gleichzeitig, aber alle so in entgegengesetzten Richtungen. Ein Blatt hat vier verschiedene Bewegungen“):
     - Jede Pflanze hat ihren eigenen Takt und ihre eigene Richtung (Zufall aus ihrem Platz, bis rund 115 Grad zum Hauptwind verdreht; Palmen draußen nur bis 40 Grad).
     - Böen laufen als Welle durch die Halle (rund 20 m lang, 1,8 m/s), dazu eine langsamere quer.
     - Je Blatt vier Bewegungen übereinander: Schwanken, Flattern, Drehen, Biegen. Neu bewegt: Blätterdach ('dach'), Ranken ('ranke'), Farn ('farn').
     - windU.fein ist 0, wenn das Gerät zu langsam ist (wie Wolken und Möwen): dann kein Flattern und nur 60 % Ausschlag.
     Alles bleibt im Vertex-Shader, keine neuen Zeichenaufrufe. Bei „Bewegung reduzieren“ ist windStark 0: nichts bewegt sich. */
  const windAn = (mat, art) => {
    const KARTE = {
      dach: `wV = wDir * 0.07 * sin(wT * 0.9 * wTakt + wPh) * wBoe
          + wN * (0.012 * wF * sin(wT * 5.3 + wPh * 3.0 + uv.x * 11.0 + uv.y * 7.0) * (0.35 + 0.65 * wBoe)
            + 0.05 * (uv.x - 0.5) * sin(wT * 1.3 * wTakt + wPh * 1.7)
            + 0.02 * cos((uv.y - 0.5) * 3.1416) * sin(wT * 0.62 + wPh * 0.8) * wBoe);`,
      ranke: `float wH = 1.0 - uv.y;
        wV = wX * 0.07 * wH * sin(wT * 0.9 * wTakt + wPh) * wBoe
          + wN * (0.06 * wH * wH * (0.55 + 0.45 * sin(wT * 0.7 * wTakt + wPh * 0.6)) * wBoe
            + 0.07 * (uv.x - 0.5) * wH * sin(wT * 1.4 * wTakt + wPh * 1.3)
            + 0.01 * wF * wH * sin(wT * 6.1 + wPh * 4.0 + uv.y * 14.0));`,
      farn: `float wH = uv.y;
        wV = wDir * wH * wH * (0.045 * sin(wT * 1.1 * wTakt + wPh) + 0.06 * wBoe * sin(wT * 0.5 + wPh * 0.7))
          + wN * wH * (0.06 * (uv.x - 0.5) * sin(wT * 1.6 * wTakt + wPh * 2.1) + 0.012 * wF * sin(wT * 6.5 + wPh * 5.0 + uv.x * 9.0));`,
    };
    const bewegung = art === 'palme'
      ? `float wH = clamp(position.y / 4.6, 0.0, 1.0), wB = windB * windB;
        float wStamm = wH * wH * 0.04 * (sin(wT * 0.8 * wTakt + wPh) + 0.35 * sin(wT * 1.9 + wPh * 1.7));
        float wWedel = wB * (0.08 * sin(wT * 2.1 * wTakt + wPh * 2.0 + dot(position.xz, vec2(1.3, 1.1))) + 0.02 * wF * sin(wT * 5.7 + wPh + dot(position.xz, vec2(3.1, 2.7))));
        transformed += wR * (wStamm + wB * 0.03) * wBoe * wSt; transformed.y += wWedel * wBoe * wSt;
        transformed.xz += vec2(-position.z, position.x) * wB * 0.02 * sin(wT * 0.9 * wTakt + wPh * 1.3) * wBoe * wSt;`
      : art === 'segel' ? `transformed.z += position.z * 0.22 * sin(wT * 1.3 + wPh * 3.0) * wSt;`   // Segel: der Bauch atmet mit dem Wind (Gym-Grafik d)
      : KARTE[art] ? `vec3 wX = normalize(wL[0].xyz), wN = normalize(wL[${art === 'dach' ? 1 : 2}].xyz), wDir = vec3(wD.x, 0.0, wD.y), wV;
        ${KARTE[art]}
        transformed += (transpose(mat3(wL)) * wV) / max(vec3(dot(wL[0].xyz, wL[0].xyz), dot(wL[1].xyz, wL[1].xyz), dot(wL[2].xyz, wL[2].xyz)), vec3(1e-6)) * wSt;`
      : `float wB = uv.y * uv.y, wBl = wB * (0.032 * sin(wT * 1.5 * wTakt + wPh * 2.0 + dot(position.xz, vec2(2.1, 1.7))) + 0.035 * wBoe * sin(wT * 0.55 + wPh));
        transformed += wR * wBl * wSt; transformed.y += (0.4 * wBl + uv.y * 0.007 * wF * sin(wT * 6.3 + dot(position, vec3(7.0, 5.0, 6.0)))) * wSt;
        transformed.xz += vec2(-position.z, position.x) * wB * 0.035 * sin(wT * 1.1 * wTakt + wPh * 3.0) * wSt;`;
    windU.arten.push(art);
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.windZeit = windU.zeit; sh.uniforms.windStark = windU.stark; sh.uniforms.windInnen = windU.innen; sh.uniforms.windRaum = windU.raum; sh.uniforms.windFein = windU.fein;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float windZeit, windStark, windInnen, windFein;\nuniform mat4 windRaum;' + (art === 'palme' ? '\nattribute float windB;' : ''))
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          #ifdef USE_INSTANCING
            mat4 wL = windRaum * modelMatrix * instanceMatrix;
          #else
            mat4 wL = windRaum * modelMatrix;
          #endif
          vec2 wO = wL[3].xz; float wSk = max(length(wL[0].xyz), 1e-4), wPh = wO.x * 0.37 + wO.y * 0.29, wT = windZeit, wF = windFein;
          float wZ = fract(sin(wPh * 12.9898) * 43758.5453), wTakt = 0.8 + 0.45 * wZ;
          float wBoe = 0.3 + 0.7 * smoothstep(-0.35, 1.0, 0.65 * sin(dot(wO, vec2(0.17, 0.26)) - wT * 0.55) + 0.35 * sin(dot(wO, vec2(-0.21, 0.09)) - wT * 0.31 + 1.7));
          float wSt = windStark * (0.6 + 0.4 * wF) * (abs(wO.x) < windInnen ? ${art === 'palme' ? '0.6' : '1.0'} : 1.0);
          float wA = (wZ - 0.5) * ${art === 'palme' ? '1.4' : '4.0'}; vec2 wD = vec2(0.8 * cos(wA) - 0.6 * sin(wA), 0.8 * sin(wA) + 0.6 * cos(wA));
          vec3 wR = transpose(mat3(wL)) * vec3(wD.x, 0.0, wD.y) / wSk;
          ${bewegung}
        }`);
    };
    mat.customProgramCacheKey = () => 'dk-wind2-' + art;
  };
  if (laubM) { windAn(laubM, 'dach'); windAn(laubM.userData.ranke, 'ranke'); windAn(laubM.userData.farn, 'farn'); }
  const palmenOrte = [];
  for (let z = zAnfang - 2, i = 0; z > zEnde + 4; z -= 11, i++) for (const s of [-1, 1]) palmenOrte.push([s * (BREITE / 2 + 4.6 + ((i * 7 + (s > 0 ? 3 : 0)) % 3) * 0.45), z - (s > 0 ? 4 : 0), 0.9 + ((i * 13 + (s > 0 ? 2 : 0)) % 5) * 0.08]);   // Stufe 2a: 4,6 m vor der Wand, die Wedel (bis rund 3,9 m weit) reichten sonst durch Wand und Glas in die Halle
  palmenOrte.push([-(BREITE / 2 + 3.5), zAnfang + 5.5, 1.1], [BREITE / 2 + 3.5, zAnfang + 5, 1.0], [-(BREITE / 2 + 2.5), zEnde - 5, 1.0], [BREITE / 2 + 2.5, zEnde - 5.5, 1.15]);
  const palmen = new THREE.InstancedMesh(palmenGeo(), grund(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), palmenOrte.length);
  palmenOrte.forEach(([x, z, sk], i) => { m4.compose(V(x, 0, z), new THREE.Quaternion().setFromAxisAngle(Y, i * 2.4), V(sk, sk, sk)); palmen.setMatrixAt(i, m4); });
  palmen.instanceMatrix.needsUpdate = true; palmen.frustumCulled = false; raum.add(palmen); windAn(palmen.material, 'palme');

  /* ---------- LED: leuchtende Schienen oben, Lichtschein drumherum ---------- */
  const scheinT = tex(zeichne(32, 128, (x, b, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, b, h); }));
  const scheinM = grund(P.halo, { map: scheinT, transparent: true, depthWrite: false, opacity: P.haloStark, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const scheinTL = scheinT.clone(); scheinTL.center.set(0.5, 0.5); scheinTL.rotation = Math.PI / 2; scheinTL.needsUpdate = true;
  const scheinML = scheinM.clone(); scheinML.map = scheinTL;
  const ledM = grund(P.led, { fog: false });
  const leiste = (langs, laenge, x, y, z) => {
    const m = new THREE.Mesh(langs ? new THREE.BoxGeometry(0.07, 0.07, laenge) : new THREE.BoxGeometry(laenge, 0.07, 0.07), ledM); m.position.set(x, y, z); raum.add(m);
    raum.add(flach(new THREE.PlaneGeometry(langs ? 1.1 : laenge, langs ? laenge : 1.1), langs ? scheinML : scheinM, x, y, z));
  };
  leiste(true, LAENGE, -BREITE / 2 + 0.35, WAND - 0.1, zMitte); leiste(true, LAENGE, BREITE / 2 - 0.35, WAND - 0.1, zMitte);   // unter dem Balken an den Glasfronten
  for (const sx of SCHIENEN_X) { leiste(true, LAENGE - 1, -sx, WAND - 0.1, zMitte); leiste(true, LAENGE - 1, sx, WAND - 0.1, zMitte); }   // Schienen unter den Sparren
  for (let z = zAnfang - FACH / 2; z > zEnde; z -= FACH) leiste(false, SCHIENEN_X[1] * 2, 0, WAND - 0.1, z);
  leiste(true, LAENGE - 0.6, -BREITE / 2 + 0.55, 0.07, zMitte); leiste(false, BREITE - 1.2, 0, 0.07, zEnde + 0.6);   // Lichtleisten am Wandfuß links und vor der Zielwand (Studio-Look)

  /* ---------- Türen: Eingang (Flügel weiter unten), Ziel mit Glasflügeln, die am Ende aufgehen ---------- */
  const rahmenM = grund(P.tuer, { transparent: true, opacity: 0.6, fog: false }), rahmenA = grund(P.tuer, { fog: false });
  const rahmen = (z, m) => { for (const [b, h, x, y] of [[0.14, TUER_H + 0.14, -TUER_B / 2, TUER_H / 2], [0.14, TUER_H + 0.14, TUER_B / 2, TUER_H / 2], [TUER_B + 0.14, 0.14, 0, TUER_H]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(b, h, 0.14), m); r.position.set(x, y, z); raum.add(r); (z === zAnfang ? wandVorn : wandHinten).push(r); } };
  rahmen(zAnfang, rahmenA); rahmen(zEnde, rahmenM);
  const tuerGlas = grund(P.glas, { transparent: true, opacity: 0.3, depthWrite: false });
  const fluegelL = new THREE.Mesh(new THREE.BoxGeometry(TUER_B / 2 - 0.04, TUER_H, 0.06), tuerGlas), fluegelR = fluegelL.clone();
  fluegelL.position.set(-TUER_B / 4, TUER_H / 2, zEnde); fluegelR.position.set(TUER_B / 4, TUER_H / 2, zEnde); raum.add(fluegelL, fluegelR);
  const TUER_P = pilleMass(640, 128, 628, 112, 768), tuerSchild = zeichne(TUER_P.B, TUER_P.H, () => {}), tuerTex = tex(tuerSchild);   // Gym-Grafik b: Stil wie die Stationsschilder
  const schild = new THREE.Sprite(new THREE.SpriteMaterial({ map: tuerTex, transparent: true, depthWrite: false, toneMapped: false, fog: false })); schild.scale.set(4.2 * TUER_P.sx, 0.84 * TUER_P.sy, 1); schild.position.set(0, TUER_H + 0.5, zEnde + 0.2); schild.renderOrder = 6; raum.add(schild);
  function schildMalen(fertig) {
    pilleMalen(tuerSchild.getContext('2d'), TUER_P.B, TUER_P.H, { altPH: 112, schrift: '600 54px', zeilen: [pr ? (pr.ausgang || 'Zurück') : umsehen ? 'Ausgang' : fertig ? 'Raus, geschafft!' : 'Ziel'] });
    tuerTex.needsUpdate = true;
  }
  schildMalen(false);

  /* ---------- Eingang (09.11.2026, Devin: „die Figur öffnet die Tür, geht hinein“): zwei Flügel aus getöntem Glas mit schwarzem Rahmen, die vor der Figur nach innen aufschwingen ---------- */
  const eingangFl = [], flRahmenM = grund(ST.fassade), flGlasM = grund(P.glas, { transparent: true, opacity: 0.38, depthWrite: false }), griffM = grund(P.tuer, { fog: false });
  for (const s of [-1, 1]) {
    const g = new THREE.Group(), b = TUER_B / 2 - 0.04; g.position.set(s * (TUER_B / 2 - 0.02), 0, zAnfang);
    const glas = new THREE.Mesh(new THREE.BoxGeometry(b, TUER_H - 0.1, 0.04), flGlasM); glas.position.set(-s * b / 2, TUER_H / 2, 0); g.add(glas);
    for (const [bb, hh, px, py] of [[b, 0.12, -s * b / 2, TUER_H - 0.1], [b, 0.14, -s * b / 2, 0.07], [0.1, TUER_H - 0.1, -s * 0.05, TUER_H / 2], [0.1, TUER_H - 0.1, -s * (b - 0.05), TUER_H / 2]]) { const t = new THREE.Mesh(new THREE.BoxGeometry(bb, hh, 0.08), flRahmenM); t.position.set(px, py, 0); g.add(t); }
    const griff = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.1, 0.16), griffM); griff.position.set(-s * (b - 0.22), 1.05, 0); g.add(griff);
    raum.add(g); wandVorn.push(g); eingangFl.push({ g, s });
  }

  /* ---------- DK im Raum: Das Zeichen kommt aus dem App-Symbol (icon.svg), dazu beleuchtete Tafeln innen und außen, ein Schildband über dem Eingang, das Logo auf dem Dach und im Boden ---------- */
  const D_PFAD = new Path2D('M132 150h76c62 0 104 42 104 106s-42 106-104 106h-76zM178 196v120h28c35 0 58-24 58-60s-23-60-58-60z'), K_PFAD = new Path2D('M300 150h46v86l62-86h54l-74 98 78 114h-56l-64-96v96h-46z');
  const dkZeichen = (x, mx, my, hoehe, a, b) => {   // das D und das K, Mitte bei (mx, my), Gesamthöhe hoehe in Bildpunkten
    const s = hoehe / 212; x.save(); x.translate(mx, my); x.scale(s, s); x.translate(-297, -256);
    const g = x.createLinearGradient(132, 150, 462, 362); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fill(D_PFAD); x.fill(K_PFAD); x.restore();
  };
  const namenZug = (x, px, py, gross, klein, a, b, breite) => {   // DEVIN KANKE und darunter COACH
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = a; x.font = '800 ' + gross + 'px ' + SCHRIFT; x.fillText('DEVIN', px, py - gross * 0.86, breite); x.fillText('KANKE', px, py + gross * 0.1, breite);
    x.fillStyle = b; x.font = '700 ' + klein + 'px ' + SCHRIFT; x.fillText('C O A C H', px + 4, py + gross * 0.98, breite);
  };
  const plakatT = tex(zeichne(1024, 512, (x, b, h) => {   // breite Tafel: dunkles Feld mit feinem Lichtrahmen, links das DK, rechts der Name
    x.fillStyle = ST.plakat; runde(x, 8, 8, b - 16, h - 16, 44); x.fill();
    x.strokeStyle = ST.rahmen; x.globalAlpha = 0.85; x.lineWidth = 6; runde(x, 8, 8, b - 16, h - 16, 44); x.stroke(); x.globalAlpha = 1;
    dkZeichen(x, 240, h / 2, 290, ST.logoA, ST.logoB); namenZug(x, 440, h / 2, 96, 54, ST.logoA, ST.logoB, 540);
  }));
  const quadratT = tex(zeichne(512, 512, (x, b, h) => {   // quadratische Tafel nur mit dem DK
    x.fillStyle = ST.plakat; runde(x, 8, 8, b - 16, h - 16, 52); x.fill();
    x.strokeStyle = ST.rahmen; x.globalAlpha = 0.85; x.lineWidth = 6; runde(x, 8, 8, b - 16, h - 16, 52); x.stroke(); x.globalAlpha = 1;
    dkZeichen(x, b / 2, h / 2, 270, ST.logoA, ST.logoB);
  }));
  const bandT = tex(zeichne(2048, 256, (x, b, h) => {   // Schildband über der Eingangstür: DK und der ganze Name in einer Zeile
    x.fillStyle = ST.plakat; runde(x, 6, 6, b - 12, h - 12, 40); x.fill();
    x.strokeStyle = ST.rahmen; x.globalAlpha = 0.85; x.lineWidth = 6; runde(x, 6, 6, b - 12, h - 12, 40); x.stroke(); x.globalAlpha = 1;
    dkZeichen(x, 190, h / 2, 170, ST.logoA, ST.logoB);
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillStyle = ST.logoA; x.font = '800 118px ' + SCHRIFT; x.fillText('DEVIN KANKE', 330, h / 2 - 2, 1000);
    x.fillStyle = ST.logoB; x.font = '700 74px ' + SCHRIFT; x.fillText('COACH', 1380, h / 2 + 6, 560);
  }));
  const dachLogoT = tex(zeichne(1024, 1024, (x, b, h) => {   // auf dem Dach: das DK groß und darunter der Name (von oben gelesen, oben ist die Zielseite)
    x.globalAlpha = 0.92; dkZeichen(x, b / 2, h * 0.42, 560, ST.logoA, ST.logoB); x.globalAlpha = 1;
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = ST.logoA; x.font = '800 110px ' + SCHRIFT; x.fillText('DEVIN KANKE COACH', b / 2, h * 0.85, b - 80);
  }));
  const bodenLogoT = tex(zeichne(512, 512, (x, b, h) => { x.globalAlpha = 0.2; dkZeichen(x, b / 2, h / 2, 300, ST.logoA, ST.logoB); }));
  const tafel = (tx, br, ho, px, py, pz, dreh, ziel) => {   // Tafel an der Wand (Fläche schaut nach +z, dreh dreht um die Höhenachse); ziel: Gruppe oder Liste, damit sie mit der Wand verschwindet
    const m = new THREE.Mesh(new THREE.PlaneGeometry(br, ho), grund(0xffffff, { map: tx, transparent: true, depthWrite: false, fog: false }));
    m.position.set(px, py, pz); m.rotation.y = dreh; m.renderOrder = 2; raum.add(m);
    if (Array.isArray(ziel)) ziel.push(m); else if (ziel) ziel.add(m);
    return m;
  };
  for (const s of [-1, 1]) {
    tafel(plakatT, 4.4, 2.2, s * 5.7, 2.35, zEnde + WAND_D / 2 + 0.02, 0, wandHinten);   // Zielwand innen, links und rechts neben der Tür
    tafel(plakatT, 4.4, 2.2, s * 5.7, 2.45, zAnfang - WAND_D / 2 - 0.02, Math.PI, wandVorn);   // Eingangswand innen
    tafel(quadratT, 3.2, 3.2, s * 6.2, 2.1, zAnfang + WAND_D / 2 + 0.02, 0, wandVorn);   // Fassade außen
  }
  tafel(bandT, 6.4, 0.8, 0, TUER_H + 0.5, zAnfang + WAND_D / 2 + 0.02, 0, wandVorn);   // Schildband über der Eingangstür
  for (const z of [...(halle.treppe ? [] : [WAAGE_Z]), ...Array.from({ length: 6 }, (_, i) => halle.spiegel.z - halle.spiegel.laenge / 2 - 3.2 - i * 2 * FACH)].filter((zz) => zz > zEnde + 4)) tafel(quadratT, 2.6, 2.6, -BREITE / 2 + WAND_D / 2 + 0.02, 2.5, z, Math.PI / 2, wandL);   // DK-Tafeln an der linken Wand: hinter der Waage und hinter dem Spiegel (der Spiegel bleibt frei)
  tafel(quadratT, 6, 6, -BREITE / 2 - WAND_D / 2 - 0.02, 2.4, zMitte, -Math.PI / 2, wandL);   // außen an der linken Wand
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), grund(0xffffff, { map: dachLogoT, transparent: true, depthWrite: false, fog: false })); m.rotation.x = -Math.PI / 2; m.position.set(0, WAND + 0.35 + 0.012, zMitte); m.renderOrder = 2; raum.add(m); }   // Logo auf dem Dach
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), grund(0xffffff, { map: bodenLogoT, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.011, zAnfang - 1.9); m.renderOrder = 1; raum.add(m); }   // Zeichen im Boden hinter der Tür

  /* ---------- Spiegel (09.11.2026, Devin: „Spiegel, an denen man posen kann“): Spiegelwand an der linken Wand mit echtem Spiegelbild, davor der Posing-Platz ---------- */
  const SP = halle.spiegel, spiegelXWand = -BREITE / 2 + WAND_D / 2, spiegelHoehe = 3, spiegelY = 0.5 + spiegelHoehe / 2;
  const spiegelOpt = { skala: 0.6 }, spiegelF = spiegelFlaeche(THREE, SP.laenge, spiegelHoehe, Object.assign(spiegelOpt, { innen: () => K.pos.x > halle.innen.xMin && K.pos.x < halle.innen.xMax && K.pos.z > halle.innen.zMin && K.pos.z < halle.innen.zMax && K.pos.y < WAND, tonung: GOLD ? '#f6eedb' : LOOK === 'klar' ? '#eef2fb' : '#e6fbf7', stark: 0.92 }));   // spiegelOpt.skala: beim Posen am Spiegel 1 (scharf), sonst 0,6
  spiegelF.mesh.position.set(spiegelXWand + 0.02, spiegelY, SP.z); spiegelF.mesh.rotation.y = Math.PI / 2; wandL.add(spiegelF.mesh);
  const spRahmenM = grund(ST.fassade);
  for (const [bz, bh, zc, yc] of [[SP.laenge + 0.24, 0.12, SP.z, 0.5 - 0.06], [SP.laenge + 0.24, 0.12, SP.z, 0.5 + spiegelHoehe + 0.06], [0.12, spiegelHoehe, SP.z - SP.laenge / 2 - 0.06, spiegelY], [0.12, spiegelHoehe, SP.z + SP.laenge / 2 + 0.06, spiegelY], [0.07, spiegelHoehe, SP.z - SP.laenge / 6, spiegelY], [0.07, spiegelHoehe, SP.z + SP.laenge / 6, spiegelY]]) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, bh, bz), spRahmenM); r.position.set(spiegelXWand + 0.045, yc, zc); wandL.add(r);
  }
  leiste(true, SP.laenge + 0.24, spiegelXWand + 0.12, 0.5 + spiegelHoehe + 0.16, SP.z);   // Lichtband über dem Spiegel
  const spiegel = { pos: V(SP.x, 0, SP.z), r: SP.r, istSpiegel: true, schild: null };
  {
    const g = new THREE.Group(); g.position.copy(spiegel.pos); g.rotation.y = SP.w; raum.add(g);
    const teller = flach(new THREE.CircleGeometry(SP.r, 48), grund(P.teller, { transparent: true, opacity: P.tellerSicht, depthWrite: false }), 0, 0.006, 0);
    const ring = flach(new THREE.RingGeometry(SP.r - 0.07, SP.r, 64), grund(P.ring, { transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.009, 0);
    const marken = grund(P.ring, { transparent: true, opacity: 0.4, depthWrite: false }), sohlen = [-0.2, 0.2].map((x) => { const t = flach(new THREE.CircleGeometry(0.17, 24), marken, x, 0.01, 0.04); t.scale.set(1, 1.9, 1); t.renderOrder = 2; return t; });   // zwei Fußmarken zum Draufstellen
    teller.renderOrder = 1; ring.renderOrder = 1; g.add(teller, ring, ...sohlen);
    const sc = zeichne(720, 180, () => {}), st = tex(sc);
    const ssp = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, toneMapped: false, fog: false })); ssp.scale.set(2.8 * PILLE.sx, 0.7 * PILLE.sy, 1); ssp.position.set(spiegel.pos.x, 2.85, spiegel.pos.z); ssp.renderOrder = 5; raum.add(ssp);
    pilleMalen(sc.getContext('2d'), PILLE.B, PILLE.H, { symbol: 'P', symbolSchrift: '800 60px', schrift: '600 52px', zeilen: ['Posen am Spiegel'] }); st.needsUpdate = true;   // Gym-Grafik b
    spiegel.schild = ssp;
  }
  spiegelEnde = () => spiegelF.entsorgen();
  /* T-Shirt am Spiegel (Sitzung FIGUR, Stufe 3 B, 02.12.2026; Devin: „… dein T-Shirt ausziehen … vor den Spiegel. Und da hast du auch wirklich eine Animation, wie du das T-Shirt ausziehst“).
     Ohne Shirt sieht die normale Figur aus wie ein eigener Charakter „oben ohne“ (charakter/kleidung.js: Bund der Shorts, Nabel, Brust). Das kommt jetzt beim Laden dazu, damit alle Programme beim
     Vorwärmen unten mit übersetzt werden (sonst hinge es am Spiegel kurz). Klappt das Laden nicht (ohne Internet, nie geladen), zieht die Figur das Shirt nicht aus und posiert wie bisher. */
  if (!spieler && a.figur && !a.figur.kleidungBereit) { try { (await import('./charakter/kleidung.js')).vorbereiten(a.figur, { hoseImSchattierer: true }); } catch (e) {} if (!offen) return; }   // hoseImSchattierer: die Shorts-Punkte teilt sie mit allen Figuren der Seite, daran ändert sich nichts
  if (a.figur && a.figur.shirtVorwaermen) a.figur.shirtVorwaermen();

  /* ---------- Weg: leuchtende Punkte wie auf einer Spielkarte, Licht läuft bis zur nächsten Station ---------- */
  const wegPunkte = [V(0, 0.014, zStart)];
  stationen.forEach((s) => wegPunkte.push(V(s.links ? -0.55 : 0.55, 0.014, s.pos.z)));
  wegPunkte.push(V(0, 0.014, zEnde + 2.4), V(0, 0.014, zEnde - 0.6));
  const wegKurve = new THREE.CatmullRomCurve3(wegPunkte, false, 'catmullrom', 0.5);
  const WEG_L = wegKurve.getLength(), STUECKE = Math.ceil(WEG_L * 4), pos = [], uv = [], idx = [], WEG_B = 0.34;
  const wegFein = wegKurve.getSpacedPoints(STUECKE);
  wegFein.forEach((p, i) => {
    const q = wegFein[Math.min(i + 1, STUECKE)], o = wegFein[Math.max(i - 1, 0)], n = V(-(q.z - o.z), 0, q.x - o.x).normalize();
    pos.push(p.x + n.x * WEG_B, p.y, p.z + n.z * WEG_B, p.x - n.x * WEG_B, p.y, p.z - n.z * WEG_B);
    uv.push(i / STUECKE, 0, i / STUECKE, 1);
    if (i < STUECKE) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  });
  const wegGeo = new THREE.BufferGeometry(); wegGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wegGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wegGeo.setIndex(idx);
  const wegU = { zeit: { value: 0 }, von: { value: 0 }, bis: { value: 0 }, laenge: { value: WEG_L }, breite: { value: WEG_B * 2 }, a: { value: new THREE.Vector3(...P.wegA) }, b: { value: new THREE.Vector3(...P.wegB) }, dunkel: { value: P.wegDunkel } };
  const wegMat = new THREE.ShaderMaterial({ uniforms: wegU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vU; uniform float zeit, von, bis, laenge, breite, dunkel; uniform vec3 a, b;
      void main(){
        float m = vU.x * laenge, abstand = 0.72;
        vec2 p = vec2((fract(m / abstand) - 0.5) * abstand, (vU.y - 0.5) * breite);
        float d = length(p), r = 0.2;
        vec3 farbe = mix(a, b, 0.5 + 0.5 * sin(m * 0.5));
        float welle = 0.5 + 0.5 * sin((m - zeit * 3.0) * 1.3);
        float punkt = smoothstep(r, r - 0.04, d), schein = smoothstep(r + 0.14, r, d) * 0.3;
        float jetzt = vU.x >= von && vU.x < bis ? 1.0 : 0.0, war = vU.x < von ? 1.0 : 0.0;
        float staerke = war * 0.5 + (1.0 - war - jetzt) * dunkel;
        gl_FragColor = vec4(farbe, max(punkt, schein * war) * staerke);
      }` });
  const weg = new THREE.Mesh(wegGeo, wegMat); weg.renderOrder = 2; raum.add(weg);
  const wegIndex = (p) => { let beste = 0, d = 1e9; wegFein.forEach((q, i) => { const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < d) { d = e; beste = i; } }); return beste; };
  function route(von, nach) {
    const iA = wegIndex(von), iB = wegIndex(nach), pkt = [], schritt = iA < iB ? 3 : -3;
    if (Math.abs(iA - iB) > 6) for (let i = iA + schritt; schritt > 0 ? i < iB - 2 : i > iB + 2; i += schritt) pkt.push(V(wegFein[i].x, 0, wegFein[i].z));
    pkt.push(nach.clone().setY(0));
    return pkt;
  }

  /* ---------- Stationen: Gerät steht schon da (Stand des Ablaufs davor), Schild, Ring ---------- */
  const schattenT = tex(zeichne(256, 256, (x, b) => { const g = x.createRadialGradient(b / 2, b / 2, 10, b / 2, b / 2, b / 2); const f = P.schatten; g.addColorStop(0, 'rgba(' + f + ',.46)'); g.addColorStop(0.7, 'rgba(' + f + ',.16)'); g.addColorStop(1, 'rgba(' + f + ',0)'); x.fillStyle = g; x.fillRect(0, 0, b, b); }));
  const platte = new THREE.CircleGeometry(STATION_R, 64), ringGeo = new THREE.RingGeometry(STATION_R - 0.08, STATION_R, 96);
  function namensSchild(s) {
    const c = zeichne(PILLE.B, PILLE.H, () => {}), t = tex(c);   // Gym-Grafik b: feinere Leinwand, gleiche Größe auf dem Bildschirm
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); sp.scale.set((spieler ? 2.8 : 3.6) * PILLE.sx, (spieler ? 0.7 : 0.9) * PILLE.sy, 1); sp.renderOrder = 5;
    s.schildMalen = () => {
      const x = c.getContext('2d'), F2 = P.schild;
      x.font = '600 ' + Math.round(50 * PILLE.k) + 'px ' + SCHRIFT;   // Umbruch wie bisher (510 von 720 Punkten), auf die feinere Leinwand umgerechnet
      const zeilen = []; let z = '';
      for (const w of s.u.name.split(' ')) { const neu = z ? z + ' ' + w : w; if (x.measureText(neu).width > 510 * PILLE.k && z) { zeilen.push(z); z = w; } else z = neu; } zeilen.push(z);
      const zwei = pr ? [s.u.name, s.u.wert || 'Noch offen'] : zeilen.slice(0, 2); if (!pr && zeilen.length > 2) zwei[1] += ' …';
      pilleMalen(x, PILLE.B, PILLE.H, { symbol: pr ? 'PR' : s.fertig ? '✓' : String(s.i + 1), symbolSchrift: pr ? '700 50px' : '600 68px', schrift: '600 50px', zeilen: zwei, textFarbe: s.fertig ? F2.text2 : F2.text });
      t.needsUpdate = true;
    };
    s.schildMalen();
    return sp;
  }
  // Das Gerät im Stand vor dem Ablauf als feste Kopie in die Halle stellen. Gibt die Höhe zurück (für das Schild)
  function geraetBauen(s) {
    let oben = 1.5;
    if (s.anim) {
      try {
        a.geraete.scheiben = Array.isArray(s.u.scheiben) ? s.u.scheiben : null;   // PR-Raum: genau die Scheiben des Kunden
        a.zeige(s.anim, s.d.m || []);
        if (a.intro) {
          const p0 = a.intro.pose(0); a.introBild(0);
          if (p0.becken) s.startLokal = V(p0.becken.x, 0, p0.becken.z);
          if (p0.rumpf && p0.rumpf.basis) { const v = V(0, 0, 1).applyQuaternion(p0.rumpf.basis); s.startW = Math.atan2(v.x, v.z); }
        } else a.bild(0);
        a.geraete.gruppe.updateMatrixWorld(true);
        const kopie = LIVE ? zusammenfassen(a.geraete.gruppe) : a.geraete.gruppe.clone(true);   // Live-Gym: je Stoff ein Netz (ein Kabelzug hatte über 100 Teile, die Halle wird für Boden und Spiegel mehrmals gezeichnet)
        if (LIVE) { kopie.position.copy(a.geraete.gruppe.position); kopie.quaternion.copy(a.geraete.gruppe.quaternion); kopie.scale.copy(a.geraete.gruppe.scale); }
        // Die feste Kopie bekommt eigene Geometrien (Befund von Devin 09.11.: nach der Station waren die Geräte in der Halle weg). Das Gerät im Ablauf teilt seine Geometrien mit der Kopie und gibt sie beim Wechsel frei (leeren);
        // danach zeichnet drei die geteilten Teile der festen Kopie nicht mehr. Je Gerät wird jede Geometrie nur einmal kopiert.
        const eigene = new Map();
        kopie.traverse((o) => {
          if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; }
          if ((o.isMesh || o.isLine || o.isPoints) && o.geometry && o.geometry.clone) { let g = eigene.get(o.geometry); if (!g) { g = o.geometry.clone(); eigene.set(o.geometry, g); } o.geometry = g; }
          if (o.matrixAutoUpdate) { o.updateMatrix(); o.matrixAutoUpdate = false; }   // zusammengefasste Teile haben ihre Lage schon fest
        });
        if (s.statisch) s.gruppe.remove(s.statisch);
        s.gruppe.add(kopie); s.statisch = kopie;
        const box = new THREE.Box3().setFromObject(a.geraete.gruppe); if (isFinite(box.max.y)) oben = Math.max(oben, box.max.y);
      } catch (e) { s.anim = null; }
    }
    a.uebung = null; a.intro = null; a.geraete.leeren();
    return oben;
  }
  for (let i = 0; i < N; i++) {
    const s = stationen[i], g = new THREE.Group();
    g.position.copy(s.pos); g.rotation.y = s.winkel; raum.add(g);
    s.teller = flach(platte, grund(P.teller, { transparent: true, opacity: P.tellerSicht, depthWrite: false }), 0, 0.006, 0);
    s.ring = flach(ringGeo, grund(P.ringAus, { transparent: true, opacity: 0.9, depthWrite: false }), 0, 0.009, 0);
    s.teller.renderOrder = 1; s.ring.renderOrder = 1;
    const schatten = flach(new THREE.CircleGeometry(STATION_R * 0.86, 32), grund(0xffffff, { map: schattenT, transparent: true, depthWrite: false }), 0, 0.01, 0); schatten.renderOrder = 1;
    g.add(s.teller, s.ring, schatten);
    s.anim = s.d && s.d.a ? M.animation(s.d.a) : null;
    s.gruppe = g;
    s.startLokal = V(0, 0, 1.8); s.startW = Math.PI;
    const oben = geraetBauen(s);
    const sp = namensSchild(s); sp.position.set(s.pos.x, Math.min(oben, 2.5) + 0.75, s.pos.z); raum.add(sp); s.schild = sp; if (LIVE) { sp.scale.multiplyScalar(0.6); sp.position.y += 0.35; }   // Live-Gym: kleinere Namensschilder, der Raum bleibt frei
    s.start = ausLokal(s, s.startLokal); s.startH = s.startW + s.winkel;
    ladenT.textContent = 'Dein Gym wird aufgebaut … ' + Math.round((i + 1) / Math.max(1, N) * 100) + ' %';
    await new Promise((r) => setTimeout(r));
    if (!offen) return;
  }
  // Echter Schatten nur um die Figur (sie steht im Ursprung), Ring unter der Figur, Lichtsäule über der nächsten Station
  const schattenFlaeche = flach(new THREE.PlaneGeometry(9, 9), new THREE.ShadowMaterial({ opacity: GOLD ? 0.5 : 0.28 }), 0, 0.016, 0); schattenFlaeche.receiveShadow = true; schattenFlaeche.renderOrder = 3; szene.add(schattenFlaeche);
  const spielerRing = flach(new THREE.RingGeometry(0.46, 0.56, 48), grund(P.ring, { transparent: true, opacity: 0.85, depthWrite: false }), 0, 0.02, 0); spielerRing.renderOrder = 3; szene.add(spielerRing);
  const saeuleT = tex(zeichne(16, 128, (x, b, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,.75)'); x.fillStyle = g; x.fillRect(0, 0, b, h); }));
  const lichtSaeule = new THREE.Mesh(new THREE.CylinderGeometry(STATION_R * 0.98, STATION_R * 0.98, 3.2, 48, 1, true), grund(P.ring, { map: saeuleT, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: GOLD ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false, opacity: 0.55 }));
  lichtSaeule.renderOrder = 4; raum.add(lichtSaeule);
  // Stufe 2e (Alex, „Nächste Station klar erkennbar“): ruhiger Pfeil über dem Gerät der nächsten Station, in der Farbe des Lichtkegels; er steht still und blinkt nicht
  const ZEICHEN_Y = 3.62, zeichen = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.52, 12, 1), grund(P.ring, { transparent: true, opacity: 1, fog: false }));
  zeichen.rotation.x = Math.PI; zeichen.renderOrder = 4; zeichen.visible = false; raum.add(zeichen);

  /* ---------- Waage im Eingang (09.11.2026, Devin: „im Eingang eine Waage … wenn du da draufgehst, kommst du in den Statusbereich“): zeigt den Spielstand, nie das Körpergewicht ---------- */
  const waage = status ? { pos: V(halle.waage.x, 0, halle.waage.z), r: halle.waage.r, istWaage: true, schild: null } : null;
  const boote = [], hindernisse = [], hindernisseOben = [];   // Stufe 2c: hindernisseOben gelten auf der Galerie;   // Live-Gym: Boote auf dem Meer; Hindernisse, durch die die Figur nicht läuft ({ x, z, r } Kreis oder { box: [x0, x1, z0, z1] })
  let sprint = false;   // Live-Gym: rennen (Shift am PC, Knüppel ganz an den Rand ziehen am Handy)   // Live-Gym: Boote auf dem Meer, schaukeln leicht
  const LOUNGE_Z = halle.spiegel.z - halle.spiegel.laenge / 2 - 3.2 - FACH;   // Live-Gym: Lounge und Leuchtschrift an der linken Wand, zwischen den DK-Tafeln
  let waageSchirmMalen = () => {};
  if (waage) {
    const g = new THREE.Group(); g.position.copy(waage.pos); g.rotation.y = WAAGE_W; raum.add(g);
    const teller = flach(new THREE.CircleGeometry(waage.r, 48), grund(P.teller, { transparent: true, opacity: P.tellerSicht, depthWrite: false }), 0, 0.006, 0);
    const ring = flach(new THREE.RingGeometry(waage.r - 0.07, waage.r, 64), grund(P.waage, { transparent: true, opacity: 0.95, depthWrite: false }), 0, 0.009, 0);
    teller.renderOrder = 1; ring.renderOrder = 1;
    const fuss = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.82, 0.05, 48), grund(P.gummi)); fuss.position.y = 0.04;
    const platte = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.78, 0.035, 48), grund(P.deck)); platte.position.y = 0.083;
    const led = flach(new THREE.RingGeometry(0.6, 0.66, 64), grund(P.waage), 0, 0.103, 0);
    const trittM = grund(P.waage, { transparent: true, opacity: 0.4, depthWrite: false }), tritte = [-0.2, 0.2].map((x) => { const t = flach(new THREE.CircleGeometry(0.17, 24), trittM, x, 0.104, 0.04); t.scale.set(1, 1.9, 1); t.renderOrder = 2; return t; });   // zwei Trittflächen, damit man sie als Waage erkennt
    const saeule = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.1), grund(P.gummi)); saeule.position.set(0, 0.575, -0.95);
    const schirmC = zeichne(256, 160, () => {}), schirmT = tex(schirmC);
    const schirm = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.6), grund(0xffffff, { map: schirmT })); schirm.position.set(0, 1.28, -0.92); schirm.rotation.x = -0.22;
    g.add(teller, ring, fuss, platte, led, ...tritte, saeule, schirm);
    waageSchirmMalen = (st) => {   // das Display auf der Säule: Level und Titel, ohne Spielstand eine Einladung
      const x = schirmC.getContext('2d'); x.clearRect(0, 0, 256, 160);
      x.fillStyle = '#0B1620'; runde(x, 4, 4, 248, 152, 22); x.fill(); x.strokeStyle = P.waage; x.lineWidth = 4; runde(x, 4, 4, 248, 152, 22); x.stroke();
      x.fillStyle = P.waage; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 62px ' + SCHRIFT; x.fillText(st ? 'LV ' + st.level : 'Status', 128, 66, 230);
      x.fillStyle = '#F4F7FA'; x.font = '600 30px ' + SCHRIFT; x.fillText(st ? st.titel : 'Tipp mich an', 128, 120, 230);
      schirmT.needsUpdate = true;
    };
    const schildC = zeichne(PILLE.B, PILLE.H, () => {}), schildT = tex(schildC);
    const wsp = new THREE.Sprite(new THREE.SpriteMaterial({ map: schildT, transparent: true, depthWrite: false, toneMapped: false, fog: false })); wsp.scale.set(2.8 * PILLE.sx, 0.7 * PILLE.sy, 1); wsp.position.set(waage.pos.x, 2.85, waage.pos.z); wsp.renderOrder = 5; raum.add(wsp);
    pilleMalen(schildC.getContext('2d'), PILLE.B, PILLE.H, { symbol: '★', symbolSchrift: '700 60px', schrift: '600 52px', zeilen: ['Dein Status'], a: P.waage }); schildT.needsUpdate = true;   // Gym-Grafik b
    waage.schild = wsp;
    let st0 = null; try { st0 = status(); } catch (e) {}
    waageSchirmMalen(st0);
  }

  /* ---------- Tür zum PR-Raum (09.11.2026, Devin: „in einen anderen Raum gehen … da ist eine Tür“): steht gegenüber der Waage. Antippen oder hindurchgehen, dann öffnet die App den PR-Raum ---------- */
  /* ---------- Mehr Geräte als Deko (10.11.2026, Devin: „dass es wirklich aussieht wie ein Fitnessstudio“, Antwort: „Mehr Geräte als Deko“) ----------
     Kopien der festen Geräte des Tages stehen an den Längsseiten, zur Hallenmitte gedreht, ohne Bedienung (wie in einem echten Studio gibt es Geräte mehrfach). Je Gerät werden die Teile je Stoff zu einem Netz
     zusammengefasst (wenige Zeichenaufrufe). Frei bleiben Spiegelwand und Posing-Platz, die Waage und rechts vorn Eingang und PR-Tür. Kommt die Kamera nah, wird das Gerät ausgeblendet, damit es nie den Blick versperrt. */
  function zusammenfassen(quelle) {
    quelle.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(quelle.matrixWorld).invert(), gruppen = new Map(), aus = new THREE.Group();
    quelle.traverse((o) => {
      if ((!o.isMesh && !o.isLine) || !o.visible) return;
      const rel = new THREE.Matrix4().copy(inv).multiply(o.matrixWorld);
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) { const k = o.clone(false); k.matrixAutoUpdate = false; k.matrix.copy(rel); aus.add(k); return; }   // Sonderfälle: einzeln übernehmen
      const a = o.geometry.attributes, art = ['normal', 'uv', 'color'].filter((k) => a[k]), schl = o.material.uuid + '|' + art.join(',') + '|' + (a.color ? a.color.itemSize : 0);
      (gruppen.get(schl) || gruppen.set(schl, { mat: o.material, art, teile: [] }).get(schl)).teile.push([o.geometry, rel]);
    });
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    for (const { mat, art, teile } of gruppen.values()) {
      const pos = [], felder = { normal: [], uv: [], color: [] }, idx = []; let basis = 0, cGroesse = 3;
      for (const [g, m] of teile) {
        const p = g.attributes.position, n = p.count; nm.getNormalMatrix(m);
        for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); }
        if (art.includes('normal')) for (let i = 0; i < n; i++) { v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(nm).normalize(); felder.normal.push(v.x, v.y, v.z); }
        if (art.includes('uv')) for (let i = 0; i < n; i++) felder.uv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
        if (art.includes('color')) { const c = g.attributes.color; cGroesse = c.itemSize; for (let i = 0; i < n; i++) for (let j = 0; j < c.itemSize; j++) felder.color.push(c.array[i * c.itemSize + j]); }
        if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + basis); else for (let i = 0; i < n; i++) idx.push(i + basis);
        basis += n;
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      if (art.includes('normal')) geo.setAttribute('normal', new THREE.Float32BufferAttribute(felder.normal, 3));
      if (art.includes('uv')) geo.setAttribute('uv', new THREE.Float32BufferAttribute(felder.uv, 2));
      if (art.includes('color')) geo.setAttribute('color', new THREE.Float32BufferAttribute(felder.color, cGroesse));
      geo.setIndex(basis > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1)); geo.computeBoundingSphere();
      const netz = new THREE.Mesh(geo, mat); netz.matrixAutoUpdate = false; aus.add(netz);
    }
    return aus;
  }
  const deko = [];
  if (!pr) {
    const vorlagen = stationen.filter((s) => s.statisch).map((s) => zusammenfassen(s.statisch));
    const matteT = tex(zeichne(256, 256, (x, b, h) => { x.fillStyle = '#16181d'; x.fillRect(0, 0, b, h); x.strokeStyle = 'rgba(255,255,255,0.22)'; x.lineWidth = 4; x.strokeRect(8, 8, b - 16, h - 16); })), matteM = grund(0xffffff, { map: matteT });   // Gummimatte unter jedem Deko-Gerät
    if (vorlagen.length) {
      const SPG = halle.spiegel, frei = (x, z) => {
        if (x < 0 && z > SPG.z - SPG.laenge / 2 - 1.8 && z < SPG.z + SPG.laenge / 2 + 1.8) return false;   // Spiegelwand und Posing-Platz
        if (waage && Math.hypot(x - waage.pos.x, z - waage.pos.z) < 3.2) return false;   // Waage
        if (x > 0 && z > zAnfang - 7.5) return false;   // rechts vorn: Eingang und PR-Tür
        if (LIVE && x > 0 && z > zAnfang - 13) return false;   // Live-Gym: rechts vorn steht die Kurzhantel-Ablage
        if (LIVE && x < 0 && z < LOUNGE_Z + 5 && z > LOUNGE_Z - 5) return false;
        if (halle.treppe && x < 0 && z > halle.treppe.zOben - 1.8) return false;   // Stufe 2a: links vorn steht die Treppe   // Live-Gym: links die Lounge unter der Leuchtschrift
        return true;
      };
      let k = 0;
      for (let z = zAnfang - 3.5; z > zEnde + 2.5 && deko.length < 10; z -= 4.8) for (const sx of [-1, 1]) {
        const x = sx * (BREITE / 2 - 2.2); if (!frei(x, z) || deko.length >= 10) continue;
        const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
        g.add(flach(new THREE.PlaneGeometry(3.4, 3.4), matteM, 0, 0.004, 0), vorlagen[k++ % vorlagen.length].clone()); raum.add(g); deko.push(g); if (LIVE) hindernisse.push({ x, z, r: 1.7 });
      }
    }
  }
  /* ---------- Stufe 2m (13.12.2026, Devin: „mehr Deko“, „sehr realistisch“): Deko-Inseln und Licht. ----------
     Inseln: gegenüber jeder Station (auf der anderen Seite des Gangs) ist der Boden frei; dort stehen ab der zweiten Station abwechselnd vier Inseln. Alle Teile liegen in EINEM Netz;
     das Licht ist eingerechnet (Farbe × Neigung zur Sonne von der Glasfront), darum sehen sie nicht flach aus und kosten keinen Lichtrechner. Die Figur läuft um sie herum (Hindernis).
     Schatten: weiche dunkle Flecken unter Stationen, Deko-Geräten und Inseln; dunklere Bodenränder an den Wänden und unter der Galerie. Sonnenstrahlen von der Glasfront nur am Tag. */
  let strahlenM = null, test2m = null;
  if (LIVE && LOOKL) {
    const q0 = new THREE.Quaternion(), qX = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), qZ = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2), SONNE = V(0.5, 0.8, 0.33).normalize();
    const pos = [], col = [], idx = [], v3 = new THREE.Vector3(), n3 = new THREE.Vector3(), c3 = new THREE.Color(), nm = new THREE.Matrix3();
    const dazu = (geo, m, farbe) => { const p = geo.attributes.position, nn = geo.attributes.normal, n0 = pos.length / 3, gi = geo.index; nm.getNormalMatrix(m);
      for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v3.x, v3.y, v3.z); n3.fromBufferAttribute(nn, i).applyMatrix3(nm).normalize();
        c3.set(farbe).multiplyScalar(0.5 + 0.62 * Math.max(0, n3.dot(SONNE)) + 0.1 * Math.max(0, n3.y)); col.push(c3.r, c3.g, c3.b); }
      if (gi) for (let i = 0; i < gi.count; i++) idx.push(gi.getX(i) + n0); else for (let i = 0; i < p.count; i++) idx.push(n0 + i); geo.dispose(); };
    const insel = (cx, cz, yaw) => { const M0 = new THREE.Matrix4().compose(V(cx, 0, cz), new THREE.Quaternion().setFromAxisAngle(Y, yaw), V(1, 1, 1));
      return (geo, x, y, z, farbe, q) => dazu(geo, new THREE.Matrix4().copy(M0).multiply(new THREE.Matrix4().compose(V(x, y, z), q || q0, V(1, 1, 1))), farbe); };
    const EISEN = '#2A2C33', CHROM = '#C9CCD3', HOLZA = GOLD ? '#8A6540' : '#C39A6B', HOLZB = GOLD ? '#6E4E30' : '#A9824F', GUMMI = '#1C1D21', AKZ = hexMisch(WA, '#FFFFFF', 0.1), MATTE2 = hexMisch(WA, '#20222A', 0.55);
    const kugel = (r) => new THREE.SphereGeometry(r, 12, 8), rolle = (r, l) => new THREE.CylinderGeometry(r, r, l, 14), kiste = (b, h, t) => new THREE.BoxGeometry(b, h, t);
    const ARTEN = [
      (T) => {   // Kettlebells: niedrige Ablage mit fünf Kugelhanteln, drei schwere davor am Boden
        T(kiste(1.7, 0.05, 0.46), 0, 0.42, 0, EISEN); for (const [x, z] of [[-0.8, -0.19], [0.8, -0.19], [-0.8, 0.19], [0.8, 0.19]]) T(kiste(0.05, 0.42, 0.05), x, 0.21, z, EISEN);
        const kb = (x, y, z, r, f) => { T(kugel(r), x, y + r, z, f); T(new THREE.TorusGeometry(r * 0.62, r * 0.16, 6, 12, Math.PI), x, y + r * 1.75, z, CHROM); };
        for (let i = 0; i < 5; i++) kb(-0.66 + i * 0.33, 0.445, 0, 0.1 + i * 0.012, i % 2 ? GUMMI : AKZ);
        for (let i = 0; i < 3; i++) kb(-0.45 + i * 0.45, 0, 0.55, 0.15 + i * 0.012, GUMMI); },
      (T) => {   // Sprungboxen aus Holz, daneben ein Ständer mit Medizinbällen
        T(kiste(0.75, 0.75, 0.75), -0.55, 0.375, 0, HOLZA); T(kiste(0.6, 0.6, 0.6), 0.2, 0.3, 0.05, HOLZB); T(kiste(0.5, 0.45, 0.5), -0.5, 0.975, 0, HOLZB);
        T(kiste(0.5, 0.04, 1.1), 0.95, 0.3, 0, EISEN); for (const z of [-0.5, 0.5]) T(kiste(0.5, 0.3, 0.04), 0.95, 0.15, z, EISEN);
        for (let i = 0; i < 3; i++) T(kugel(0.17), 0.95, 0.49, -0.36 + i * 0.36, i === 1 ? AKZ : GUMMI); T(kugel(0.19), 0.35, 0.19, 0.62, AKZ); },
      (T) => {   // Matten-Ecke: zwei Matten, Korb mit gerollten Matten, Faszienrolle, zwei Kurzhanteln
        T(kiste(0.66, 0.014, 1.8), -0.5, 0.007, 0, MATTE2); T(kiste(0.66, 0.014, 1.8), 0.28, 0.007, 0.05, '#3A3D46');
        T(kiste(0.5, 0.36, 0.5), 1.0, 0.18, -0.55, HOLZA); for (const [x, z, f] of [[0.9, -0.62, MATTE2], [1.08, -0.6, '#3A3D46'], [1.0, -0.45, AKZ]]) T(rolle(0.085, 0.66), x, 0.5, z, f);
        T(rolle(0.075, 0.45), 0.28, 0.09, -0.55, AKZ, qZ);
        for (const z of [0.5, 0.72]) { T(rolle(0.02, 0.3), 1.0, 0.07, z, CHROM, qZ); for (const dx of [-0.13, 0.13]) T(rolle(0.07, 0.08), 1.0 + dx, 0.07, z, GUMMI, qZ); } },
      (T) => {   // Scheibenständer: Pfosten auf Kreuzfuß, sechs Dorne mit Hantelscheiben
        T(kiste(0.09, 1.3, 0.09), 0, 0.65, 0, EISEN); T(kiste(1.0, 0.06, 0.12), 0, 0.03, 0, EISEN); T(kiste(0.12, 0.06, 1.0), 0, 0.03, 0, EISEN);
        [[0.38, 0.225], [0.72, 0.19], [1.06, 0.16]].forEach(([y, r], k) => { for (const sx of [-1, 1]) { T(rolle(0.025, 0.34), sx * 0.2, y, 0, CHROM, qZ); for (let j = 0; j < 3 - k % 2; j++) T(rolle(r, 0.045), sx * (0.1 + j * 0.055), y, 0, j % 2 ? EISEN : GUMMI, qZ); } });
        T(kiste(1.1, 0.42, 0.3), 0.2, 0.21, 0.85, HOLZB); T(kiste(1.14, 0.05, 0.34), 0.2, 0.445, 0.85, GUMMI); }
    ];
    const inseln = [], schatten = [];
    for (let i = 1; i < uebungen.length && inseln.length < 5; i++) { const cx = -halle.stationX(i), cz = halle.zStation(i);
      if (cz < zEnde + 5 || (halle.treppe && cx < 0 && cz > halle.treppe.zOben - 3)) continue;   // nicht vor der Zieltür, nicht an der Treppe
      ARTEN[(i - 1) % ARTEN.length](insel(cx, cz, (ruheL(i, 4.4) - 0.5) * 1.2 + (cx > 0 ? Math.PI : 0))); inseln.push([cx, cz]); hindernisse.push({ x: cx, z: cz, r: 1.15 }); schatten.push([cx, cz, 3.1]); }
    if (pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeBoundingSphere();
      const me = new THREE.Mesh(g, wandM); me.matrixAutoUpdate = false; raum.add(me); }
    // weiche Schatten unter Stationen, Deko-Geräten und Inseln
    for (let i = 0; i < uebungen.length; i++) schatten.push([halle.stationX(i), halle.zStation(i), 4.0]); for (const g of deko) schatten.push([g.position.x, g.position.z, 3.6]);
    const rund = tex(zeichne(128, 128, (c, b, h) => { c.clearRect(0, 0, b, h); const g = c.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.55, 'rgba(0,0,0,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, b, h); }));
    const flach = new THREE.PlaneGeometry(1, 1); flach.rotateX(-Math.PI / 2);
    const schI = new THREE.InstancedMesh(flach, new THREE.MeshBasicMaterial({ map: rund, transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, fog: false }), schatten.length), m4s = new THREE.Matrix4();
    schatten.forEach(([x, z, s], i) => { m4s.compose(V(x, 0.016, z), q0, V(s, 1, s)); schI.setMatrixAt(i, m4s); }); schI.instanceMatrix.needsUpdate = true; schI.frustumCulled = false; schI.layers.set(2); raum.add(schI);
    // dunklere Ränder am Boden (an den Wänden) und unter der Galerie
    const randT = tex(zeichne(256, 256, (c, b, h) => { c.clearRect(0, 0, b, h); for (const [x0, y0, x1, y1] of [[0, 0, 40, 0], [b, 0, b - 40, 0], [0, 0, 0, 22], [0, h, 0, h - 22]]) { const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, b, h); } }));
    const randM2 = new THREE.MeshBasicMaterial({ map: randT, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, fog: false });
    const rand = new THREE.Mesh(new THREE.PlaneGeometry(BREITE - 0.3, LAENGE - 0.3), randM2); rand.rotation.x = -Math.PI / 2; rand.position.set(0, 0.012, zMitte); rand.layers.set(2); raum.add(rand);
    if (halle.galerie) { const G2 = halle.galerie, gt = tex(zeichne(64, 8, (c, b, h) => { const g = c.createLinearGradient(0, 0, b, 0); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(0.75, 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.clearRect(0, 0, b, h); c.fillStyle = g; c.fillRect(0, 0, b, h); }));
      const ug = new THREE.Mesh(new THREE.PlaneGeometry(G2.xMax - G2.xMin + 1.2, G2.zMax - G2.zMin), new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false, toneMapped: false, fog: false })); ug.rotation.x = -Math.PI / 2; ug.position.set((G2.xMin + G2.xMax + 1.2) / 2, 0.014, (G2.zMin + G2.zMax) / 2); ug.layers.set(2); raum.add(ug); }
    // Sonnenstrahlen von der Glasfront (nur am Tag): fünf schräge, durchscheinende Bahnen, oben am Fenster hell, zum Boden hin aus
    { const sp = [], su = [], si = [], xt = BREITE / 2 - 0.5, yt = WAND - 0.9, xb = BREITE / 2 - 10.5, n = Math.min(5, Math.max(2, Math.floor(LAENGE / 9)));
      for (let k = 0; k < n; k++) { const z = zAnfang - 4 - k * (LAENGE - 9) / Math.max(1, n - 1), w = 1.5 + ruheL(k, 8.2) * 0.9, o = sp.length / 3;
        sp.push(xt, yt, z - w, xt, yt, z + w, xb, 0.05, z + w + 1.3, xb, 0.05, z - w - 1.3); su.push(0, 1, 1, 1, 1, 0, 0, 0); si.push(o, o + 1, o + 2, o, o + 2, o + 3); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); sg.setIndex(si);
      const st = tex(zeichne(64, 128, (c, b, h) => { c.clearRect(0, 0, b, h); const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,236,196,1)'); g.addColorStop(1, 'rgba(255,236,196,0)'); c.fillStyle = g; c.fillRect(0, 0, b, h);
        c.globalCompositeOperation = 'destination-in'; const s2 = c.createLinearGradient(0, 0, b, 0); s2.addColorStop(0, 'rgba(0,0,0,0)'); s2.addColorStop(0.5, 'rgba(0,0,0,1)'); s2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = s2; c.fillRect(0, 0, b, h); }));
      strahlenM = new THREE.MeshBasicMaterial({ map: st, transparent: true, opacity: 0.11, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, fog: false });
      const sm = new THREE.Mesh(sg, strahlenM); sm.frustumCulled = false; sm.layers.set(2); sm.renderOrder = 3; raum.add(sm); test2m = { strahlen: n }; }
    test2m = Object.assign(test2m || {}, { inseln, schatten: schatten.length, dreiecke: idx.length / 3 });
  }
  /* ---------- Haus (Strand-Gym Stufe 2a, 30.11.2026): Galerie an der linken Wand auf Stahlstützen mit Glasgeländer, gerade Treppe aus Beton vom Eingang hinauf, unten ein geschlossenes Glastor
     (die Treppe ist in 2a nicht begehbar). Wenige Zeichenaufrufe: Platte 1 Netz (Farben je Seite), Stufen, Geländer und Handläufe 1 Netz (Farben je Punkt), Glas 1 Netz, Stützen 1 Netz (einzeln
     ausblendbar), Lichtleiste unter der Kante 2. Stufen, Geländer, Glas und Stützen liegen auf Ebene 2: Der Marmorboden spiegelt sie nicht (spart dort einen Durchgang), Kamera und Wandspiegel sehen sie. ---------- */
  let saeulenNah = null, pflanzenTest = null, saunaSchein = null; const saeulenOrte = [], GROSS_Z = [];   // GROSS_Z (Stufe 2b): Plätze der großen Poster über der Galerie
  // Stufe 2h: Holz (saunaHolzM) und Lichtleisten (saunaLichtM) der Sauna haben eigene Stoffe, der Schein über dem Ofen folgt saunaHell. saunaDimmen(f): 1 = wie gebaut, kleiner = dunkler
  // (für Stufe 2i, ohne neues Licht in der Szene: kein neuer Schattierer). saunaTuer: Gruppe der Glastür, ihr Winkel ist rotation.y
  let saunaHolzM = null, saunaLichtM = null, saunaTuer = null, saunaHell = 1;
  // Stufe 2i: saunaTuerH = Hindernis der Tür (Kiste folgt dem Winkel), sanduhrTeile = Gruppe der Sanduhr; sanduhrStellen(p, w): p = Anteil des Sandes unten (0 … 1), w = Kippwinkel
  let saunaTuerH = null, sanduhrTeile = null, rekordWand = null;   // Stufe 2j: rekordWand = Lage aus hallenMass (galerie.rekord)
  const sanduhrStellen = (p, w, laeuft) => { const S = sanduhrTeile; if (!S) return; const o = Math.cbrt(Math.max(0, 1 - p)), u = Math.cbrt(Math.max(0, p));
    S.sOben.visible = o > 0.02; S.sOben.scale.setScalar(Math.max(0.02, o)); S.sOben.position.y = 0.012 + 0.0375 * o;
    S.sUnten.visible = u > 0.02; S.sUnten.scale.setScalar(Math.max(0.02, u)); S.sUnten.position.y = -0.12 + 0.0375 * u;
    S.strahl.visible = !!laeuft && p < 1; S.kipp.rotation.x = w || 0; };
  const saunaDimmen = (f) => { saunaHell = klemme(+f || 0, 0.1, 1); const k = saunaHell;   // Stufe 2i (Reparatur): dunkel = Holz fast im Schatten und warm, Leisten warm und hell, Ofenschein kräftiger
    const s = 0.2 + 0.8 * k, L = Math.pow(s, 2.2);   // in angezeigter Helligkeit gerechnet (sRGB): dunkel wirkt rund 28 %, mittel 60 %, hell wie gebaut
    if (saunaHolzM) saunaHolzM.color.setRGB(L, L * (0.72 + 0.28 * k), L * (0.5 + 0.5 * k)); if (saunaLichtM) saunaLichtM.color.setRGB(1, 0.72 + 0.28 * k, 0.45 + 0.55 * k); };
  const treppeHoehe = (z) => (halle.treppe && z > halle.treppe.zOben - 0.2 && z < halle.treppe.zUnten + 0.2 ? halle.treppe.hoehe : 0);   // Stufe 2c: an der Wand neben der Wendeltreppe erst über ihr
  if (halle.galerie) {
    const G = halle.galerie, T = halle.treppe, gx0 = -BREITE / 2, gx1 = G.xMax, gz0 = zEnde, gz1 = G.zMax, gzM = (gz0 + gz1) / 2, gL = gz1 - gz0;
    const BETON = GOLD ? '#36373B' : '#C9C7C2', BETON_HELL = GOLD ? '#4B4C51' : '#DFDDD8', STAHL = GOLD ? '#141519' : '#3B3E45', LAUF = hexMisch(GOLD ? '#2A2B30' : '#4A4D55', WA, 0.25);
    const v3 = new THREE.Vector3(), c3 = new THREE.Color();
    const sammel = () => { const pos = [], col = [], idx = [];
      return { dazu(geo, m, farbe) {   // farbe: Farbe, oder (Seite 0–5 einer Kiste) => Farbe
        const p = geo.attributes.position, n0 = pos.length / 3, gi = geo.index;
        for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v3.x, v3.y, v3.z); c3.set(typeof farbe === 'function' ? farbe(Math.floor(i / 4)) : farbe); col.push(c3.r, c3.g, c3.b); }
        if (gi) for (let i = 0; i < gi.count; i++) idx.push(gi.getX(i) + n0); else for (let i = 0; i < p.count; i++) idx.push(n0 + i);
        geo.dispose(); },
        netz(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
          g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1)); g.computeBoundingSphere(); const me = new THREE.Mesh(g, mat); me.matrixAutoUpdate = false; return me; } }; };
    const lage = (x, y, z, q) => new THREE.Matrix4().compose(V(x, y, z), q || qNull, V(1, 1, 1));
    // Platte: oben ein dunkler Boden, unten die Decke der Halle, Kanten aus Beton (eine Kiste, ein Stoff)
    { const s = sammel(), farben = [BETON, BETON, GOLD ? '#2B2723' : '#B7A68F', ST.decke, BETON, BETON];
      s.dazu(new THREE.BoxGeometry(gx1 - gx0, GAL_D, gL), lage((gx0 + gx1) / 2, GAL_Y - GAL_D / 2, gzM), (f) => farben[f]); raum.add(s.netz(wandM)); }
    // Stufe 2c: Wendeltreppe. Säule, 24 Stufen als Keile um die Säule (3,5 cm Vorsprung über die Stufe darunter), außen ein Glasband mit Handlauf und Pfosten; Absatz zur Galerie (Brücke).
    const stahl = sammel(), glas = sammel(), auf = T.hoehe / T.n, dW = T.dreh / T.n, B = T.bruecke;
    const wp = (w, r, y) => V(T.mx + Math.sin(w) * r, y, T.mz + Math.cos(w) * r), tang = (w) => V(Math.cos(w), 0, -Math.sin(w));
    const stab = (p0, p1, d, farbe) => { const r = p1.clone().sub(p0), l = r.length(); stahl.dazu(new THREE.BoxGeometry(d, d, l), new THREE.Matrix4().compose(p0.clone().add(p1).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), r.normalize()), V(1, 1, 1)), farbe); };
    const keil = (a0, a1, r0, r1, y0, y1, farben) => {   // Keil als Vierecke (je 4 Ecken, außen gegen den Uhrzeigersinn); farben(Seite): 0 oben, 1 unten, 2 außen, 3 innen, 4 Anfang, 5 Ende
      const pos = [], idx = [], seiten = [], S = 3;
      const viereck = (a, b, c, d, n, seite) => { const k = pos.length / 3, e1 = b.clone().sub(a), e2 = c.clone().sub(a), dreh = e1.cross(e2).dot(n) < 0; for (const v of dreh ? [a, d, c, b] : [a, b, c, d]) pos.push(v.x, v.y, v.z); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); seiten.push(seite); };
      for (let j = 0; j < S; j++) {
        const wa = a0 + (a1 - a0) * j / S, wb = a0 + (a1 - a0) * (j + 1) / S, wm = (wa + wb) / 2, rad = V(Math.sin(wm), 0, Math.cos(wm));
        viereck(wp(wa, r0, y1), wp(wa, r1, y1), wp(wb, r1, y1), wp(wb, r0, y1), V(0, 1, 0), 0);
        viereck(wp(wa, r0, y0), wp(wb, r0, y0), wp(wb, r1, y0), wp(wa, r1, y0), V(0, -1, 0), 1);
        viereck(wp(wa, r1, y0), wp(wb, r1, y0), wp(wb, r1, y1), wp(wa, r1, y1), rad, 2);
        viereck(wp(wa, r0, y0), wp(wa, r0, y1), wp(wb, r0, y1), wp(wb, r0, y0), rad.clone().negate(), 3);
      }
      viereck(wp(a0, r0, y0), wp(a0, r1, y0), wp(a0, r1, y1), wp(a0, r0, y1), tang(a0).negate(), 4);
      viereck(wp(a1, r0, y0), wp(a1, r0, y1), wp(a1, r1, y1), wp(a1, r1, y0), tang(a1), 5);
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx);
      stahl.dazu(q, new THREE.Matrix4(), (f) => farben(seiten[f]));
    };
    stahl.dazu(new THREE.CylinderGeometry(T.rI, T.rI, T.saeule, 18), lage(T.mx, T.saeule / 2, T.mz), STAHL);   // Säule (oben Pfosten des Handlaufs)
    const sn = T.sinn || 1, nase = sn > 0 ? 4 : 5;   // die Vorderkante (zur Stufe darunter, 3,5 cm vorstehend) dunkel
    for (let i = 0; i < T.n; i++) keil(sn > 0 ? T.w0 + i * dW - 0.035 : T.w0 - (i + 1) * dW, sn > 0 ? T.w0 + (i + 1) * dW : T.w0 - i * dW + 0.035, T.rI - 0.01, T.rA, (i + 1) * auf - 0.06, (i + 1) * auf, (s) => (s === 0 ? BETON_HELL : s === nase ? LAUF : BETON));
    const rG = T.rA - 0.05, band = [], hand = [];
    for (let i = 0; i <= T.n; i++) { const w = T.w0 + sn * i * dW, y = i * auf; band.push(wp(w, rG, y + 0.06), wp(w, rG, y + 1.0)); hand.push(wp(w, rG, y + 1.05)); if (i % 2 === 0 && i < T.n) stab(wp(w, rG, y), wp(w, rG, y + 1.05), 0.045, STAHL); }
    for (let i = 0; i < T.n; i++) stab(hand[i], hand[i + 1], 0.06, LAUF);
    { const pos = [], idx = []; band.forEach((v) => pos.push(v.x, v.y, v.z)); for (let i = 0; i < T.n; i++) { const k = i * 2; idx.push(k, k + 1, k + 3, k, k + 3, k + 2); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); glas.dazu(q, new THREE.Matrix4(), '#ffffff'); }
    { const farben = [BETON, BETON, GOLD ? '#2B2723' : '#B7A68F', ST.decke, BETON, BETON];   // Absatz wie die Platte
      stahl.dazu(new THREE.BoxGeometry(B.xMax - B.xMin, GAL_D, B.zMax - B.zMin), lage((B.xMin + B.xMax) / 2, GAL_Y - GAL_D / 2, (B.zMin + B.zMax) / 2), (f) => farben[f]); }
    // Glasgeländer oben (Galerie zur Halle, vorn neben dem Absatz, Absatz zur Säule hin und das Stück zwischen Treppe und Wand): Glas, Handlauf, Pfosten
    const GY = GAL_Y;
    for (const [x0, z0, x1, z1] of G.gelaender) {
      const L = Math.hypot(x1 - x0, z1 - z0), q = new THREE.Quaternion().setFromAxisAngle(Y, Math.atan2(-(z1 - z0), x1 - x0)), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      glas.dazu(new THREE.PlaneGeometry(L, 1.0), lage(mx, GY + 0.52, mz, q), '#ffffff');
      stahl.dazu(new THREE.BoxGeometry(L, 0.06, 0.07), lage(mx, GY + 1.07, mz, q), LAUF);
      const k = Math.max(1, Math.round(L / 1.45)); for (let j = 0; j <= k; j++) stahl.dazu(new THREE.BoxGeometry(0.05, 1.05, 0.05), lage(x0 + (x1 - x0) * j / k, GY + 0.53, z0 + (z1 - z0) * j / k), STAHL);
    }
    const stahlNetz = stahl.netz(wandM), glasNetzM = glas.netz(glasM);
    // Stützen: runde Stahlstützen unter der Kante, alle FACH Meter; eine Stütze nah an der Kamera wird ausgeblendet (sie stünde sonst als Balken im Bild)
    for (let z = gz1 - 0.2; z > gz0 + 0.8; z -= FACH) saeulenOrte.push([gx1 - 0.25, Math.abs(z - SPIEGEL_Z) < 3.2 ? SPIEGEL_Z - 3.2 : z]);   // Stufe 2h: Die Kante liegt jetzt 1,65 m weiter in der Halle; die Stütze vor dem Posing-Platz rückt darum 1,2 m nach hinten (sie stünde sonst am PC zwischen Kamera und Figur)
    const saeulen = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, G.unten, 14), grund(STAHL), saeulenOrte.length), aus0 = new THREE.Matrix4().makeScale(0, 0, 0), weg = saeulenOrte.map(() => false);
    const saeuleSetzen = (i) => saeulen.setMatrixAt(i, weg[i] ? aus0 : lage(saeulenOrte[i][0], G.unten / 2, saeulenOrte[i][1]));
    saeulenOrte.forEach((_, i) => saeuleSetzen(i)); saeulen.instanceMatrix.needsUpdate = true; saeulen.frustumCulled = false;
    saeulenNah = (k) => { let neu = false; saeulenOrte.forEach(([x, z], i) => { const w = Math.hypot(k.x - x, k.z - z) < 0.9 && k.y < G.unten; if (w !== weg[i]) { weg[i] = w; saeuleSetzen(i); neu = true; } }); if (neu) saeulen.instanceMatrix.needsUpdate = true; };
    for (const me of [stahlNetz, glasNetzM, saeulen]) { me.layers.set(2); raum.add(me); }
    leiste(true, gL - 0.4, gx1 - 0.12, G.unten - 0.05, gzM);   // warme Lichtlinie unter der Kante der Galerie
    // Stufe 2b (30.11.2026): Die Galerie ist eingerichtet, man sieht von unten, dass hier trainiert wird: Bänke, Matten, eine Kurzhantel-Ablage (ein Netz, Ebene 2).
    // Stufe 2c: Die Galerie ist begehbar; Bänke und Ablagen sind Hindernisse oben (Matten liegen flach). Hinten bleiben 6 m frei für die Sauna (Stufe 2d), darum beginnt die Einrichtung erst 7,3 m vor der Rückwand.
    { const ein = sammel(), PAD = GOLD ? '#1E2026' : '#2E3138', MATTE = hexMisch(GOLD ? '#2B2D33' : '#8E9097', WA, 0.3), HG = GAL_Y;
      const drin = (z) => z > (G.sauna ? G.sauna.spaEnde + 1.0 : gz0 + 7.3) && z < gz1 - 1;   // Stufe 2c: vorher gz0 + 1,2   // Stufe 2h: erst vor dem Spa
      // Änderung 30.11. (Hauptsitzung): oben bleibt an der Kante ein freier Gang von mindestens 1,2 m (hier rund 2,4 m), Möbel und Pflanzen stehen an der Wand, zwischen den großen Postern
      for (let z = gz1 - 7.8; drin(z); z -= 9) {   // Hantelbank: Polster, zwei Füße
        ein.dazu(new THREE.BoxGeometry(0.42, 0.1, 1.25), lage(-12.75, HG + 0.45, z), PAD); hindernisseOben.push({ box: [-12.96, -12.54, z - 0.63, z + 0.63] });
        for (const dz of [-0.45, 0.45]) ein.dazu(new THREE.BoxGeometry(0.36, 0.4, 0.06), lage(-12.75, HG + 0.2, z + dz), LAUF);
      }
      for (let z = gz1 - 10; drin(z); z -= 18) ein.dazu(new THREE.BoxGeometry(0.95, 0.03, 1.9), lage(-12.75, HG + 0.015, z), MATTE);   // Matten
      for (let z0 = gz1 - 19; drin(z0 - 1.1); z0 -= 18) {   // Kurzhantel-Ablage an der Wand: Gestell und sechs Paar Hanteln
        ein.dazu(new THREE.BoxGeometry(0.5, 0.05, 2.2), lage(-13.45, HG + 0.62, z0), STAHL); hindernisseOben.push({ box: [-13.72, -13.18, z0 - 1.1, z0 + 1.1] });
        for (const dz of [-1.05, 1.05]) ein.dazu(new THREE.BoxGeometry(0.05, 0.62, 0.05), lage(-13.45, HG + 0.31, z0 + dz), STAHL);
        for (let i = 0; i < 6; i++) for (const dx of [-0.13, 0.13]) { const r = 0.05 + i * 0.008; ein.dazu(new THREE.CylinderGeometry(r, r, 0.07, 10), lage(-13.45 + dx, HG + 0.65 + r, z0 - 0.9 + i * 0.36, new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2)), GOLD ? '#1A1B1F' : '#2B2D32'); }
      }
      const einNetz = ein.netz(wandM); einNetz.layers.set(2); raum.add(einNetz); }
    for (let z = gz1 - 3 - (G.rekord ? 9 : 0); z > (G.sauna ? G.sauna.spaEnde + 1.2 : gz0 + 7.2); z -= 9) GROSS_Z.push(z);   // Stufe 2j: das erste große Poster weicht der Rekord-Wand
    if (G.rekord) {   // Stufe 2j: Rekord-Wand: dunkle Tafel mit Leuchtschrift (einmal auf eine Leinwand gemalt), davor ein Kreis am Boden. 2 Zeichenaufrufe, keine Bewegung
      const RW = G.rekord, xw = -BREITE / 2 + WAND_D / 2 + 0.03; rekordWand = RW;
      const bild = zeichne(1024, 704, (c, b, h) => {
        c.fillStyle = 'rgba(10,11,14,0.96)'; c.fillRect(0, 0, b, h);
        c.shadowColor = WHELL; c.shadowBlur = 18; c.strokeStyle = WHELL; c.lineWidth = 6; c.strokeRect(14, 14, b - 28, h - 28); c.shadowBlur = 0;
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#FFFFFF'; c.font = '800 74px ' + SCHRIFT; c.shadowColor = WHELL; c.shadowBlur = 22; c.fillText('WELTREKORDE', b / 2, 84); c.shadowBlur = 0;
        c.fillStyle = '#B9BEC8'; c.font = '600 26px ' + SCHRIFT; c.fillText("Kraftdreikampf ohne Ausrüstung · offene Klasse · Stand 12/2026", b / 2, 140);
        const n = REKORDE.length, y0 = 196, dy = Math.min(118, (h - 70 - y0) / n);
        REKORDE.forEach((r, i) => { const y = y0 + i * dy + dy / 2;
          c.textAlign = 'left'; c.fillStyle = '#FFFFFF'; c.font = '700 40px ' + SCHRIFT; c.fillText(r.name, 70, y - 14); c.fillStyle = '#9AA0AB'; c.font = '500 20px ' + SCHRIFT; c.fillText(r.art, 70, y + 22, 400);   // schmal halten: rechts stehen die Zahlen
          c.textAlign = 'right'; c.shadowColor = WHELL; c.shadowBlur = 16; c.fillStyle = WHELL; c.font = '800 46px ' + SCHRIFT;
          c.fillText((r.m ? 'M ' + kgText(r.m.kg) : '') + (r.m && r.f ? '   ' : '') + (r.f ? 'F ' + kgText(r.f.kg) : ''), b - 70, y); c.shadowBlur = 0; });
        c.textAlign = 'center'; c.fillStyle = '#9AA0AB'; c.font = '500 22px ' + SCHRIFT; c.fillText('M = Männer · F = Frauen · Antippen für Quelle und Vergleich', b / 2, h - 44); });
      const tafel = new THREE.Mesh(new THREE.PlaneGeometry(RW.b, RW.h), grund(0xffffff, { map: tex(bild) }));
      tafel.position.set(xw, GAL_Y + RW.y + RW.h / 2, RW.z); tafel.rotation.y = Math.PI / 2; tafel.layers.set(2); raum.add(tafel);
      const ring = new THREE.RingGeometry(0.34, 0.4, 40); ring.rotateX(-Math.PI / 2); const rm = new THREE.Mesh(ring, grund(new THREE.Color(WHELL))); rm.position.set(RW.stand.x, GAL_Y + 0.006, RW.stand.z); rm.layers.set(2); raum.add(rm);
      hindernisseOben.push({ box: [xw - 0.05, xw + 0.06, RW.z - RW.b / 2, RW.z + RW.b / 2], kurz: true });
    }   // Stufe 2c: nicht an der Wand der Sauna-Fläche (hinten 6 m)   // Stufe 2h: nicht über Sauna und Spa
    // Stufe 2d (30.11.2026, Devin: „einen Saunaraum rein … so einen chilligen Vibe, hast dann so ein Feuer … so ein Relax-Area … kannst dich hinlegen oder hinsetzen“):
    // Kabine aus Holz (innen hell und warm), Glasfront, Bänke, Ofen mit glühenden Steinen und einem ruhigen Schein (ein Bild, atmet langsam, bei „Bewegung reduzieren“ fest), warme Lichtleisten.
    // Stufe 2h (Maße in hallenMass): Sauna für 7 mit Bank über Eck und 7 Handtüchern, Ofen vorn links (von außen sieht man das Feuer), Glastür mit Griff als eigene Gruppe mit Angel rechts,
    // leeres Brett für die Sanduhr. Davor der Spa: Liegen wie in 2d, Pflanzen, Laternen und eine warme Leiste am Boden der Wand, ein Holzdeck. Nichts bewegt sich außer dem Schein.
    // Netze: Holz der Sauna (saunaHolzM), Glas, Lichtleisten (saunaLichtM), Tür (Rahmen und Glas), Spa, Schein: 7 Zeichenaufrufe (vorher 3).
    if (G.sauna) {
      const SA = G.sauna, Y0 = GAL_Y, hz = sammel(), gs = sammel(), li = sammel(), spa = sammel(), { xMin: a0, xMax: a1, zMin: c0, zMax: c1, h: H2, d } = SA, [t0, t1] = SA.tuer, B = SA.bank, BL = SA.bankL, O = SA.ofen;
      const HOLZ = GOLD ? '#5E4029' : '#A97B50', HOLZ_I = GOLD ? '#9A6B42' : '#D9AE7C', HOLZ_D = GOLD ? '#3A2819' : '#7C5636', KISSEN = GOLD ? '#2E2A26' : '#E8DCC8', GRUEN = GOLD ? '#2F5A3A' : '#4E8A5A';
      const TUCH = GOLD ? '#CFC2AC' : '#F4EEE4', DECK = GOLD ? '#3B2A1D' : '#B98E62', WARM = '#FFC27A';
      const kiste = (x0, x1, y0, y1, z0, z1, farbe, q, ziel) => (ziel || hz).dazu(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), lage((x0 + x1) / 2, Y0 + (y0 + y1) / 2, (z0 + z1) / 2, q), farbe);
      kiste(a0, a0 + d, 0, H2, c0, c1, (f) => (f === 0 ? HOLZ_I : HOLZ));            // linke Wand (innen +x hell)
      kiste(a1 - d, a1, 0, H2, c0, c1, (f) => (f === 1 ? HOLZ_I : HOLZ));            // rechte Wand
      kiste(a0 + d, a1 - d, 0, H2, c0, c0 + d, (f) => (f === 4 ? HOLZ_I : HOLZ));    // Rückwand
      kiste(a0, a1, H2 - 0.06, H2, c0, c1, (f) => (f === 3 ? HOLZ_I : HOLZ_D));     // Dach (unten hell)
      kiste(t1, a1 - d, 0, H2, c1 - d, c1, HOLZ_D);                                   // Holz rechts der Tür
      kiste(t0, t1, 2.05, H2, c1 - d, c1, HOLZ_D);                                    // Sturz über der Tür
      for (const x of [a0 + d, (a0 + t0) / 2, t0, t1]) kiste(x - 0.03, x + 0.03, 0, H2, c1 - d, c1, HOLZ_D);   // Rahmen der Glasfront und Türpfosten
      kiste(a0, t0, 0, 0.08, c1 - d, c1, HOLZ_D);                                     // Sockel unter dem Glas
      gs.dazu(new THREE.PlaneGeometry(t0 - a0 - d, H2 - 0.14), lage((a0 + d + t0) / 2, Y0 + 0.08 + (H2 - 0.14) / 2, c1 - 0.04), '#ffffff');   // Glasfront
      // Bank über Eck: hinten und links je zwei Stufen (Oberseite hell), Rückenbretter an beiden Wänden
      kiste(B.x0, B.x1, 0, B.oben[2], B.oben[0], B.oben[1], (f) => (f === 2 ? HOLZ_I : HOLZ));
      kiste(B.ux0, B.x1, 0, B.unten[2], B.unten[0], B.unten[1], (f) => (f === 2 ? HOLZ_I : HOLZ));
      kiste(BL.oben[0], BL.oben[1], 0, BL.oben[2], BL.z0, BL.z1, (f) => (f === 2 ? HOLZ_I : HOLZ));
      kiste(BL.unten[0], BL.unten[1], 0, BL.unten[2], BL.uz0, BL.z1, (f) => (f === 2 ? HOLZ_I : HOLZ));
      for (let i = 0; i < 3; i++) { const y = 1.12 + i * 0.16; kiste(B.x0, B.x1, y, y + 0.1, c0 + d, c0 + d + 0.03, HOLZ_I); kiste(a0 + d, a0 + d + 0.03, y, y + 0.1, BL.z0, BL.z1, HOLZ_I); }
      // 7 Plätze: Handtücher auf den Bänken (eines liegt dort, wo die Figur sitzt)
      for (const [x0, x1, z0, z1, y] of SA.tuecher) kiste(x0, x1, y, y + 0.008, z0, z1, TUCH);
      // Lichtleisten (dimmbar): unter der Kante der oberen Bänke und oben an der Rückwand über einer Blende (weiches Licht von oben)
      kiste(B.x0 + 0.05, B.x1 - 0.05, B.oben[2] - 0.08, B.oben[2] - 0.05, B.oben[1] - 0.01, B.oben[1] + 0.01, '#FFB36B', null, li);
      kiste(BL.oben[1] - 0.01, BL.oben[1] + 0.01, BL.oben[2] - 0.08, BL.oben[2] - 0.05, BL.z0 + 0.05, BL.z1 - 0.05, '#FFB36B', null, li);
      kiste(a0 + d + 0.05, a1 - d - 0.05, H2 - 0.2, H2 - 0.17, c0 + d, c0 + d + 0.02, '#FFC488', null, li);
      kiste(a0 + d, a1 - d, H2 - 0.34, H2 - 0.22, c0 + d + 0.05, c0 + d + 0.07, HOLZ_I);   // Blende unter der oberen Leiste
      // Ofen vorn links: Stahlkorpus, Korb mit Steinen (die mittleren glühen), Holzgitter zur Kabine hin; Schein über den Steinen
      kiste(O.x0, O.x1, 0, 0.7, O.z0, O.z1, '#26221F');
      kiste(O.x0 - 0.02, O.x1 + 0.02, 0.7, 0.74, O.z0 - 0.02, O.z1 + 0.02, '#1A1715');
      const om = [(O.x0 + O.x1) / 2, (O.z0 + O.z1) / 2];
      for (let i = 0; i < 14; i++) { const w = i * 2.4, r = 0.05 + (i % 3) * 0.07, glut = i % 3 === 0 || i < 3; hz.dazu(new THREE.IcosahedronGeometry(0.055 + (i % 2) * 0.015, 0), lage(om[0] + Math.cos(w) * r, Y0 + 0.78 + (i % 4) * 0.02, om[1] + Math.sin(w) * r), glut ? (i < 3 ? '#FF8A3A' : '#E0561E') : '#3D3834'); }
      kiste(O.x1 + 0.08, O.x1 + 0.12, 0, 0.8, O.z0 - 0.15, c1 - d, HOLZ); kiste(a0 + d, O.x1 + 0.12, 0, 0.8, O.z0 - 0.15, O.z0 - 0.11, HOLZ);   // Gitter rechts und hinten
      { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
        g.addColorStop(0, 'rgba(255,170,90,0.9)'); g.addColorStop(0.35, 'rgba(255,120,50,0.35)'); g.addColorStop(1, 'rgba(255,90,30,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
        const tx = new THREE.CanvasTexture(c); if ('colorSpace' in tx) tx.colorSpace = THREE.SRGBColorSpace;
        saunaSchein = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.5, toneMapped: false }));
        saunaSchein.position.set(om[0], Y0 + 0.95, om[1]); saunaSchein.scale.set(1.3, 1.1, 1); saunaSchein.layers.set(2); raum.add(saunaSchein); }
      // Brett für die Sanduhr (Stufe 2i): geradeaus gegenüber der Tür an der Rückwand, auf Augenhöhe, zwei Konsolen darunter; bleibt in 2h leer
      { const R = SA.brett; kiste(R.x0, R.x1, R.y - 0.04, R.y, R.z0, R.z1, HOLZ_D); for (const x of [R.x0 + 0.05, R.x1 - 0.07]) kiste(x, x + 0.02, R.y - 0.2, R.y - 0.04, R.z0, R.z0 + 0.12, HOLZ_D); }
      // Glastür: eigene Gruppe, Angel rechts außen (t1), Blatt (nach −x) mit Holzrahmen, Griff innen und außen am freien Ende. Winkel SA.tuerAuf (0 = zu, schwingt nach außen); Stufe 2i dreht die Gruppe
      { const g = new THREE.Group(), tf = sammel(), tg = sammel(), tb = t1 - t0 - 0.03, mz = -0.0225, lt = (x, y, z) => lage(x, y, z);
        tg.dazu(new THREE.PlaneGeometry(tb - 0.1, 1.88), lt(-tb / 2, 1.04, mz), '#ffffff');
        for (const [bx, by, x, y] of [[tb, 0.06, -tb / 2, 0.07], [tb, 0.06, -tb / 2, 2.01], [0.05, 2.0, -0.025, 1.04], [0.05, 2.0, -tb + 0.025, 1.04]]) tf.dazu(new THREE.BoxGeometry(bx, by, 0.045), lt(x, y, mz), HOLZ_D);
        for (const s of [-1, 1]) { tf.dazu(new THREE.BoxGeometry(0.03, 0.42, 0.03), lt(-tb + 0.1, 1.05, mz + s * 0.075), HOLZ_D); for (const y of [0.88, 1.22]) tf.dazu(new THREE.BoxGeometry(0.02, 0.02, 0.05), lt(-tb + 0.1, y, mz + s * 0.045), HOLZ_D); }
        g.position.set(t1 - 0.01, Y0, c1 + 0.01); g.rotation.y = SA.tuerAuf || 0; raum.add(g); saunaTuer = g;
        saunaHolzM = wandM.clone();
        for (const me of [tf.netz(saunaHolzM), tg.netz(glasM)]) { me.layers.set(2); g.add(me); } }
      // Stufe 2i: Sanduhr auf dem Brett: Holzrahmen (zwei Scheiben, drei Stäbe), Glas (gedrechselt), Sand oben und unten als Kegel, feiner Strahl. Die innere Gruppe kippt beim Umdrehen.
      { const R = SA.brett, g = new THREE.Group(), kipp = new THREE.Group(), fr = sammel(), gl = sammel(), HU = 0.3, sandM = grund(new THREE.Color(GOLD ? '#C9A46A' : '#E2C08A'));
        g.position.set((R.x0 + R.x1) / 2, Y0 + R.y, (R.z0 + R.z1) / 2); kipp.position.y = HU / 2; g.add(kipp);
        for (const y of [-HU / 2 + 0.01, HU / 2 - 0.01]) fr.dazu(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 12), lage(0, y, 0), HOLZ_D);
        for (let i = 0; i < 3; i++) { const w = i * 2.094; fr.dazu(new THREE.CylinderGeometry(0.007, 0.007, HU - 0.04, 6), lage(Math.sin(w) * 0.062, 0, Math.cos(w) * 0.062), HOLZ_D); }
        gl.dazu(new THREE.LatheGeometry([[0.004, -0.13], [0.04, -0.125], [0.055, -0.09], [0.045, -0.045], [0.012, -0.008], [0.006, 0], [0.012, 0.008], [0.045, 0.045], [0.055, 0.09], [0.04, 0.125], [0.004, 0.13]].map(([r, y]) => new THREE.Vector2(r, y)), 12), new THREE.Matrix4(), '#ffffff');
        const kegel = () => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.075, 12), sandM); m.layers.set(2); kipp.add(m); return m; }, sOben = kegel(), sUnten = kegel(); sOben.rotation.x = Math.PI;
        const strahl = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.11, 5), sandM); strahl.position.y = -0.058; strahl.layers.set(2); kipp.add(strahl);
        for (const me of [fr.netz(saunaHolzM), gl.netz(glasM)]) { me.layers.set(2); kipp.add(me); }
        raum.add(g); sanduhrTeile = { g, kipp, sOben, sUnten, strahl }; sanduhrStellen(1, 0, false); }
      // Kreis am Boden in der Kabine: hier setzt sich die Figur (warmer Ring)
      { const ring = new THREE.RingGeometry(0.34, 0.4, 40); ring.rotateX(-Math.PI / 2); hz.dazu(ring, lage(SA.sitz.kreis.x, Y0 + 0.006, SA.sitz.kreis.z), GOLD ? '#C9874A' : '#C27A3E'); }
      // Spa: Holzdeck, Liegen (wie in 2d: Rahmen, Kissen, Lehne 35° zur Wand hin, Füße), je ein Kreis neben der Liege, Pflanzen und Laternen am Kopfende, warme Leiste am Fuß der Wand
      const k2 = (x0, x1, y0, y1, z0, z1, farbe, q) => kiste(x0, x1, y0, y1, z0, z1, farbe, q, spa), zd0 = c1 + 0.35, zd1 = SA.spaEnde - 0.2;
      { const deck = new THREE.PlaneGeometry(3.0, zd1 - zd0); deck.rotateX(-Math.PI / 2); spa.dazu(deck, lage(a0 + 1.5, Y0 + 0.003, (zd0 + zd1) / 2), DECK); }
      k2(a0 + 0.01, a0 + 0.04, 0.04, 0.07, zd0, zd1, WARM);   // warme Leiste am Fuß der Wand
      for (const L of SA.liegen) {
        const lz = L.z, lb = L.b / 2, lg = L.gelenk, la = L.lehne * Math.PI / 180, qL = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI - la), lang = 0.85;
        k2(lg, L.x1, L.y - 0.1, L.y - 0.04, lz - lb, lz + lb, HOLZ);
        k2(lg + 0.02, L.x1 - 0.02, L.y - 0.04, L.y, lz - lb + 0.02, lz + lb - 0.02, KISSEN);
        for (const [x, z] of [[lg + 0.05, lz - lb + 0.05], [lg + 0.05, lz + lb - 0.05], [L.x1 - 0.05, lz - lb + 0.05], [L.x1 - 0.05, lz + lb - 0.05]]) k2(x - 0.03, x + 0.03, 0, L.y - 0.1, z - 0.03, z + 0.03, HOLZ_D);
        { const cx = lg - Math.cos(la) * lang / 2, cy = L.y + Math.sin(la) * lang / 2, n = V(Math.sin(la), Math.cos(la), 0);   // Lehne: Mitte und Richtung nach oben-vorn (Normale)
          spa.dazu(new THREE.BoxGeometry(lang, 0.06, L.b), lage(cx - n.x * 0.07, Y0 + cy - n.y * 0.07, lz, qL), HOLZ);
          spa.dazu(new THREE.BoxGeometry(lang - 0.04, 0.04, L.b - 0.04), lage(cx - n.x * 0.02, Y0 + cy - n.y * 0.02, lz, qL), KISSEN);   // Oberseite des Kissens = Fläche der Lehne durch das Gelenk
          k2(lg - Math.cos(la) * lang - 0.03, lg - Math.cos(la) * lang + 0.03, 0, L.y + Math.sin(la) * lang - 0.12, lz - lb + 0.05, lz - lb + 0.11, HOLZ_D);
          k2(lg - Math.cos(la) * lang - 0.03, lg - Math.cos(la) * lang + 0.03, 0, L.y + Math.sin(la) * lang - 0.12, lz + lb - 0.11, lz + lb - 0.05, HOLZ_D); }
        const ring = new THREE.RingGeometry(0.34, 0.4, 40); ring.rotateX(-Math.PI / 2); spa.dazu(ring, lage(L.kreis.x, Y0 + 0.009, L.kreis.z), GOLD ? '#C9874A' : '#C27A3E');
      }
      for (const p of SA.pflanzen) {   // Pflanze: Topf und Blätter
        spa.dazu(new THREE.CylinderGeometry(0.22, 0.17, 0.42, 12), lage(p.x, Y0 + 0.21, p.z), GOLD ? '#1C1C1E' : '#E9E4DC');
        for (let i = 0; i < 16; i++) { const w = i * 2.4 + p.z, kipp = 0.3 + (i % 4) * 0.14, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.cos(w) * kipp, w, Math.sin(w) * kipp));
          spa.dazu(new THREE.BoxGeometry(0.045, 0.6 + (i % 3) * 0.16, 0.012), lage(p.x + Math.sin(w) * 0.08, Y0 + 0.7, p.z + Math.cos(w) * 0.08, q), i % 2 ? GRUEN : (GOLD ? '#3B6B47' : '#5E9B68')); } }
      for (const p of SA.laternen) {   // Laterne: dunkler Rahmen, warmes Glas (leuchtet ruhig, ohne Flackern)
        k2(p.x - 0.08, p.x + 0.08, 0.02, 0.3, p.z - 0.08, p.z + 0.08, WARM); k2(p.x - 0.1, p.x + 0.1, 0, 0.02, p.z - 0.1, p.z + 0.1, HOLZ_D); k2(p.x - 0.1, p.x + 0.1, 0.3, 0.33, p.z - 0.1, p.z + 0.1, HOLZ_D);
        for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) k2(p.x + sx * 0.085 - 0.012, p.x + sx * 0.085 + 0.012, 0.02, 0.3, p.z + sz * 0.085 - 0.012, p.z + sz * 0.085 + 0.012, HOLZ_D); }
      saunaLichtM = grund(0xffffff, { vertexColors: true });
      for (const me of [hz.netz(saunaHolzM), gs.netz(glasM), li.netz(saunaLichtM), spa.netz(wandM)]) { me.layers.set(2); raum.add(me); }
      saunaDimmen(1);
      // Hindernisse oben: Wände der Kabine (Tür frei, rechts auch außen), Bänke, Ofen mit Gitter, Brett, offene Tür, Liegen, Pflanzen, Laternen
      // 20 cm Rand an Wänden, Glas und Bank, dazu die 35 cm, die jede Kiste beim Gehen ohnehin bekommt (gemessen in 2d: läuft die Figur mit dem Knüppel dagegen, tritt der vordere Fuß sonst bis 4 cm hinein; mit 12 cm Rand)
      const RD = 0.2, tk = saunaTuerKiste(SA, -0.05);   // Kiste eng um das Blatt: die Körpermitte hält ohnehin 35 cm Abstand zu jeder Kiste
      // kurz: davor werden die Schritte kürzer (wie vor der Glasfront), damit die Fußspitze nicht hineintritt, wenn man mit dem Knüppel dagegen drückt
      hindernisseOben.push({ box: [a0, a0 + d + RD, c0, c1], kurz: true }, { box: [a1 - d - RD, a1 + RD, c0, c1 + RD], kurz: true }, { box: [a0, t0, c1 - d - RD, c1 + RD], kurz: true }, { box: [t1, a1, c1 - d - RD, c1 + RD], kurz: true },
        { box: [a0, B.x1 + RD, c0, B.unten[1] + RD], kurz: true }, { box: [a0, BL.unten[1] + RD, BL.z0, BL.z1 + RD], kurz: true }, { box: [a0, O.x1 + 0.12 + RD, O.z0 - 0.15 - RD, c1], kurz: true },
        { box: [SA.brett.x0, SA.brett.x1, c0, SA.brett.z1], kurz: true }, (saunaTuerH = { box: [tk[0], tk[1], tk[2], tk[3]], kurz: true }),   // Brett und Tür (Körpermitte bleibt 35 cm davor; durch die offene Tür bleiben 50 cm für die Körpermitte); Stufe 2i: die Kiste der Tür folgt ihrem Winkel
        ...SA.liegen.map((L) => ({ box: [L.x0 - 0.1, L.x1 + 0.1, L.z - L.b / 2 - 0.1, L.z + L.b / 2 + 0.1], kurz: true })), ...SA.pflanzen.map((p) => ({ x: p.x, z: p.z, r: 0.35 })), ...SA.laternen.map((p) => ({ x: p.x, z: p.z, r: 0.22 })));
    }   // große Poster über der Galerie (an der linken Wand)
    // Hindernisse: Stützen und die Wendeltreppe samt Raum darunter (die Figur läuft nicht hinein; Stufe 2c: hinauf geht es nur über den Treppen-Modus)
    // Abstand wie an der Glasfront: Der Körper reicht beim Gehen rund 0,5 m vor die Körpermitte (Hand, Fußspitze), darum halten Stützen und die Stirn der Treppe mehr Abstand als die Figur breit ist
    for (const [x, z] of saeulenOrte) hindernisse.push({ x, z, r: 0.5 });
    hindernisse.push({ x: T.mx, z: T.mz, r: T.rA + 0.2, treppe: true });
  }
  /* ---------- Poster an den Wänden (10.11.2026, Devin: „irgendwelche Bodybuilder an der Wand“): die eigene Figur in vier Posen, beim Laden einmal gerendert (in einen Teil des Bildschirms, ausgelesen,
     mit Rahmen, DK und Namen auf eine Leinwand gemalt). Keine Bilddateien, keine echten Personen. Plätze: Eingangs- und Zielwand außen neben den DK-Tafeln, links an freien Wandstücken. Nicht im PR-Raum. */
  // Live-Gym: Legenden mit erfundenen Namen (keine echten Personen; echte Namen und Gesichter bräuchten Rechte). Die Figur ist die DK-Figur in Posen.
  const LEGENDEN = ['ATLAS', 'TITAN', 'KOLOSS', 'HERKULES'];
  /* Live-Gym (10.11.2026, Devin: „Bodybuilder-Legenden … cool ästhetisch, du fühlst dich zu Hause“): zwei goldene Statuen auf schwarzen Sockeln links und rechts der Zieltür.
     Die Figur wird in die Pose gestellt und ihre Form einmal fest abgegossen (die Knochen auf die Punkte gerechnet), danach kostet eine Statue nur noch zwei Zeichenaufrufe. */
  const statuen = [];
  const statuenNah = (p) => { for (const s of statuen) { const d = Math.hypot(p.x - s.x, p.z - s.z), nah = d < (s.nah.visible ? 7.6 : 6.8); s.nah.visible = nah; s.fern.visible = !nah; } };   // zwei Grenzen, damit es an der Kante nicht hin und her springt
  function statuenMachen() {
    if (!LIVE || !a.figur.meshes) return;
    const altH = H, env = a.geraete.mMetall && a.geraete.mMetall.envMap;
    const gold = new THREE.MeshStandardMaterial({ color: 0xd9b066, metalness: 1, roughness: 0.3, envMap: env || null, envMapIntensity: 1.2 }), sockelM = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.25, metalness: 0.3 });
    const goldFern = gold.clone(); goldFern.roughness = 0.42;   // aus der Ferne etwas matter, sonst blitzen einzelne Bildpunkte
    const v = new THREE.Vector3();
    try {
      [[0, -3.3, 0], [7, 3.3, 1]].forEach(([nr, x, li]) => {   // Statuen: Front Double Biceps und Most Muscular (Nummern seit 19.11.2026 mit acht Posen)
        const p = POSEN[nr]; if (!p) return; H = 0;
        const pose = stehen(V(0, 0, 0), 0); posAlt = posNr = nr; posT = 1; posMix = 1; posAn = true; posAuto = false; posAnwenden(pose, 0);
        a.figur.stelle(mitFaust(gelenke(pose), pose)); a.figur.gruppe.updateMatrixWorld(true);
        const inv = new THREE.Matrix4().copy(a.figur.gruppe.matrixWorld).invert(), pos = [], idx = []; let o = 0;
        for (const m of a.figur.meshes) {
          if (!m.isSkinnedMesh || !m.userData.koerper) continue;   // nur der Körper: eine klassische Statue ohne Kleidung (die Kleidung ist ein Schattierer-Trick und lässt sich nicht abgießen)
          m.skeleton.update(); const g = m.geometry, pp = g.attributes.position, rel = new THREE.Matrix4().copy(inv).multiply(m.matrixWorld);
          for (let i = 0; i < pp.count; i++) { v.fromBufferAttribute(pp, i); m.applyBoneTransform(i, v); v.applyMatrix4(rel); pos.push(v.x, v.y, v.z); }
          if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + o); else for (let i = 0; i < pp.count; i++) idx.push(i + o);
          o += pp.count;
        }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
        const st = new THREE.Group(); st.position.set(x, 0, zEnde + 2.5); raum.add(st); hindernisse.push({ x, z: zEnde + 2.5, r: 0.8 });
        const sockel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 1.15), sockelM); sockel.position.y = 0.45; st.add(sockel);
        const band = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 1.18), gold); band.position.y = 0.89; st.add(band);   // 31.12.2026: 1 cm über dem Sockel. Vorher lagen beide Oberkanten genau aufeinander und flackerten
        // 31.12.2026: zwei Fassungen. Nah die genaue (67 000 Dreiecke), ab rund 7 m eine leichte (die Statuen stehen am Ende der Halle und sind fast immer weit weg im Bild, dazu noch einmal im Bodenspiegel)
        const leicht = formVereinfachen(pos, geo.attributes.normal.array, idx, 0.022), geoF = new THREE.BufferGeometry();
        geoF.setAttribute('position', new THREE.Float32BufferAttribute(leicht.pos, 3)); geoF.setAttribute('normal', new THREE.Float32BufferAttribute(leicht.nor, 3)); geoF.setIndex(leicht.idx);
        const figur = new THREE.Mesh(geo, gold), figurF = new THREE.Mesh(geoF, goldFern); figur.visible = false; figur.name = 'StatueNah'; figurF.name = 'StatueFern';
        for (const f of [figur, figurF]) { f.position.y = 0.91; f.scale.setScalar(1.08); f.castShadow = false; st.add(f); }
        statuen.push({ x, z: zEnde + 2.5, nah: figur, fern: figurF });
        const schildT = tex(zeichne(512, 160, (c, b, h) => { c.fillStyle = '#0c0c0e'; c.fillRect(0, 0, b, h); c.strokeStyle = '#D9B066'; c.lineWidth = 5; c.strokeRect(8, 8, b - 16, h - 16); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#F2D48A'; c.font = '800 64px ' + SCHRIFT; c.fillText(LEGENDEN[li], b / 2, 66); c.fillStyle = '#B9B2A2'; c.font = '600 26px ' + SCHRIFT; c.fillText('DK LEGENDE', b / 2, 122); }));
        const tafelS = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.28), grund(0xffffff, { map: schildT })); tafelS.position.set(0, 0.5, 0.58); st.add(tafelS);
      });
    } catch (e) { /* geht das Abgießen nicht, gibt es eben keine Statuen */ }
    finally { H = altH; posAn = false; posMix = 0; }
  }
  /* Eigene Legenden-Poster (Stufe 2b, 30.11.2026, Auftrag: „klassische Posen als Schattenriss im Stil alter Bodybuilding-Plakate … dazu Devins eigene Figur und DK-Sprüche“):
     warmer Verlauf mit Strahlen in den Farben der Welt, die DK-Figur in der Pose, abwechselnd als dunkler Schattenriss und als echte Figur; Titel ist der Name der Pose, darunter ein DK-Spruch.
     Keine echten Personen, keine Namen, keine fremden Marken. Leinwand 300 × 450 Bildpunkte. */
  const POSE_TITEL = ['DOPPELBIZEPS', 'LATSPREAD', 'SEITLICHE BRUST', 'RÜCKEN-BIZEPS', 'RÜCKEN-LAT', 'SEITLICHER TRIZEPS', 'BAUCH UND BEINE', 'MOST MUSCULAR'];
  const SPRUECHE = ['DK · DRANBLEIBEN', 'DK · JEDE WIEDERHOLUNG ZÄHLT', 'DK · SAUBER VOR SCHWER', 'DK · DEIN TRAINING, DEIN WEG', 'DK · DISZIPLIN', 'DK · STÄRKER ALS GESTERN'];
  function plakat(bild, nr, i) {
    const bw = bild.width, bh = bild.height, schatten = i % 2 === 0, fig = document.createElement('canvas'); fig.width = bw; fig.height = bh;
    if (schatten) {   // Schattenriss: was nicht Hintergrund ist (Hintergrund beim Rendern #15141C), wird dunkle Druckfarbe
      const d = bild.data, tinte = hexTeile(hexMisch('#120D0A', WB, 0.12));
      for (let p = 0; p < d.length; p += 4) { const weg = Math.abs(d[p] - 21) + Math.abs(d[p + 1] - 20) + Math.abs(d[p + 2] - 28); d[p] = tinte[0]; d[p + 1] = tinte[1]; d[p + 2] = tinte[2]; d[p + 3] = weg > 24 ? 255 : weg > 10 ? 120 : 0; }
    }
    fig.getContext('2d').putImageData(bild, 0, 0);
    return zeichne(300, 450, (x, b, h) => {
      const hell = hexMisch(WA, '#F4E3C4', 0.55), g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, hexMisch(WB, '#1A1410', 0.35)); g.addColorStop(0.58, hell); g.addColorStop(1, '#1A1410'); x.fillStyle = g; x.fillRect(0, 0, b, h);
      x.save(); x.translate(b / 2, h * 0.5); for (let k = 0; k < 24; k++) { x.rotate(Math.PI / 12); x.fillStyle = k % 2 ? 'rgba(255,244,222,0.12)' : 'rgba(0,0,0,0.05)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(-34, -h); x.lineTo(34, -h); x.closePath(); x.fill(); } x.restore();
      if (!schatten) { x.globalAlpha = 0.96; }
      x.drawImage(fig, 18, 30, b - 36, (b - 36) * bh / bw); x.globalAlpha = 1;
      if (!schatten) { const v = x.createRadialGradient(b / 2, h * 0.42, b * 0.3, b / 2, h * 0.45, b * 0.9); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(20,14,10,0.45)'); x.fillStyle = v; x.fillRect(0, 0, b, h); }
      x.fillStyle = 'rgba(18,13,10,0.92)'; x.fillRect(0, h - 92, b, 92);
      x.strokeStyle = '#F4E3C4'; x.lineWidth = 5; x.strokeRect(7, 7, b - 14, h - 14);
      dkZeichen(x, 44, 38, 30, '#F4E3C4', hexMisch(WA, '#F4E3C4', 0.3));
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#F4E3C4'; x.font = '900 31px ' + SCHRIFT; x.fillText(POSE_TITEL[nr] || '', b / 2, h - 60, b - 26);
      x.fillStyle = hexMisch(WA, '#FFFFFF', 0.35); x.font = '700 14px ' + SCHRIFT; x.fillText(SPRUECHE[i % SPRUECHE.length], b / 2, h - 26, b - 26);
    });
  }
  async function posterMachen() {   // Reparatur 09.12.2026: asynchron, damit das Zeichnen der Poster das Gym nicht am Stück anhält
    if (pr) return;
    const R = a.renderer, gl = R.getContext(), pxr = R.getPixelRatio(), bw = 240, bh = 360, puffer = new Uint8Array(bw * bh * 4), leinwaende = [];
    const posterNr = (LIVE ? [0, 1, 2, 3, 6, 7] : [0, 2, 3, 7]).filter((n) => POSEN[n]);   // Stufe 2b: sechs Posen in der Halle   // Front Double Biceps, Side Chest, Back Double Biceps, Most Muscular
    const kam = new THREE.PerspectiveCamera(28, bw / bh, 0.1, 40); kam.position.set(0, 1.12, 4.6); kam.lookAt(0, 1.0, 0); kam.updateMatrixWorld(true);
    const versteckt = []; for (const o of szene.children) if (o !== a.figur.gruppe && !o.isLight && o.visible) { versteckt.push(o); o.visible = false; }
    const hg = szene.background, nebel = szene.fog, altH = H, vp = new THREE.Vector4(); R.getViewport(vp);
    szene.background = new THREE.Color(0x15141c); szene.fog = null;
    try {
      await sanftUebersetzen(R, a.figur.gruppe, kam, szene, { abbruch: () => !offen });   // Reparatur 09.12.2026: die Figur ohne Nebel vorab übersetzen
      for (const nr of posterNr) {
        if (!offen) break;
        const p = POSEN[nr], legende = LEGENDEN[leinwaende.length % LEGENDEN.length]; H = p.dreh || 0;   // die Rückenposen zeigen den Rücken
        const pose = stehen(V(0, 0, 0), H); posAlt = posNr = nr; posT = 1; posMix = 1; posAn = true; posAuto = false; posAnwenden(pose, 0);
        a.figur.stelle(mitFaust(gelenke(pose), pose));
        R.setRenderTarget(null); R.setViewport(0, 0, bw / pxr, bh / pxr); R.render(szene, kam);
        await grafikFertig(R, () => !offen);   // Reparatur 09.12.2026: erst ohne Warten fertig zeichnen lassen, dann lesen
        gl.readPixels(0, 0, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, puffer);
        const bild = new ImageData(bw, bh); for (let y = 0; y < bh; y++) bild.data.set(puffer.subarray((bh - 1 - y) * bw * 4, (bh - y) * bw * 4), y * bw * 4);   // von unten nach oben gelesen
        if (LIVE) { leinwaende.push(plakat(bild, nr, leinwaende.length)); continue; }   // Stufe 2b: eigene Legenden-Poster
        leinwaende.push(zeichne(300, 450, (x, b, h) => {
          const fig = document.createElement('canvas'); fig.width = bw; fig.height = bh; fig.getContext('2d').putImageData(bild, 0, 0);
          x.fillStyle = '#15141c'; x.fillRect(0, 0, b, h); x.drawImage(fig, 14, 14, b - 28, (b - 28) * bh / bw);
          const v = x.createRadialGradient(b / 2, h * 0.42, b * 0.25, b / 2, h * 0.45, b * 0.85); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); x.fillStyle = v; x.fillRect(0, 0, b, h);
          x.fillStyle = 'rgba(10,10,14,0.88)'; x.fillRect(0, h - 74, b, 74);
          x.strokeStyle = P.schild.a; x.lineWidth = 6; x.strokeRect(5, 5, b - 10, h - 10);
          dkZeichen(x, 46, 40, 34, P.schild.a, P.schild.b);
          x.fillStyle = P.schild.text; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 26px ' + SCHRIFT; x.fillText(LIVE ? legende : p.name.toUpperCase(), b / 2, h - 44, b - 30);
          x.fillStyle = P.schild.a; x.font = '600 14px ' + SCHRIFT; x.fillText(LIVE ? 'DK LEGENDE · ' + p.name.toUpperCase() : 'DK COACH', b / 2, h - 18, b - 24);
        }));
      }
    } catch (e) { leinwaende.length = 0; }   // geht das Rendern nicht, gibt es eben keine Poster
    finally { for (const o of versteckt) o.visible = true; szene.background = hg; szene.fog = nebel; H = altH; posAn = false; posMix = 0; R.setViewport(vp); }
    if (!leinwaende.length) return;
    const tx = leinwaende.map((c) => tex(c)), plaetze = [];
    for (const s of [-1, 1]) { plaetze.push([s * (BREITE / 2 - 1.15), 2.3, zAnfang - WAND_D / 2 - 0.03, Math.PI, wandVorn]); plaetze.push([s * (BREITE / 2 - 1.15), 2.3, zEnde + WAND_D / 2 + 0.03, 0, wandHinten]); }
    for (let z = halle.spiegel.z - halle.spiegel.laenge / 2 - 3.2 - FACH; z > zEnde + 3; z -= 2 * FACH) if (!LIVE || Math.abs(z - LOUNGE_Z) > 1) plaetze.push([-BREITE / 2 + WAND_D / 2 + 0.03, 2.6, z, Math.PI / 2, null]);
    plaetze.forEach(([x, y, z, dreh, ziel], i) => tafel(tx[i % tx.length], 1.5, 2.25, x, y, z, dreh, ziel));
    GROSS_Z.forEach((z, i) => tafel(tx[(i + 2) % tx.length], 2.0, 3.0, -BREITE / 2 + WAND_D / 2 + 0.03, 7.35, z, Math.PI / 2, wandL).layers.set(2));   // Stufe 2b: große Poster über der Galerie, von der ganzen Halle zu sehen
  }
  const prT = prTuer ? { pos: V(PR_TUER_X, 0, PR_TUER_Z), r: 1.5, istTuer: true, schild: null, vorn: V(PR_TUER_X - 3.2, 0, PR_TUER_Z - 0.4), raus: Math.atan2(-3.2, -0.4) } : null;
  let naheTuer = false, tuerUnterwegs = false, freiGesehen = null;   // freiGesehen (nur rumlaufen): das Gerät, das man gerade angesehen hat. Solange man noch im Kreis steht, bietet der große Knopf den Ausgang an
  if (prT) {
    const g = new THREE.Group(); g.position.copy(prT.pos); g.rotation.y = PR_TUER_W; raum.add(g); prT.gruppe = g;
    const wand = new THREE.Mesh(kiste(3.6, TUER_H + 0.3, 0.36), grund(0xffffff, { vertexColors: true })); wand.position.set(0, (TUER_H + 0.3) / 2, -0.22);
    const glutT = tex(zeichne(256, 512, (x, b, h) => {
      const v = x.createLinearGradient(0, h, 0, 0); v.addColorStop(0, P.schild.a); v.addColorStop(0.55, P.schild.b); v.addColorStop(1, P.schild.grund); x.fillStyle = v; x.fillRect(0, 0, b, h);
      const r = x.createRadialGradient(b / 2, h * 0.62, 10, b / 2, h * 0.62, b * 0.75); r.addColorStop(0, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, b, h);
    }));
    const glut = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 3), grund(0xffffff, { map: glutT })); glut.position.set(0, 1.5, -0.03);
    const rahmenTuer = grund(P.tuer, { fog: false });
    for (const [b, h, x, y] of [[0.16, 3.16, -1.03, 1.58], [0.16, 3.16, 1.03, 1.58], [2.22, 0.16, 0, 3.08]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(b, h, 0.2), rahmenTuer); r.position.set(x, y, 0); g.add(r); }
    const tritt = flach(new THREE.CircleGeometry(1.25, 48), grund(P.ring, { transparent: true, opacity: 0.22, depthWrite: false }), 0, 0.012, 1.3); tritt.renderOrder = 1;
    g.add(wand, glut, tritt);
    // Türflügel: zwei Flügel mit Griffleisten, die zum Gang hin aufschwingen, wenn die Figur nah ist; dahinter bleibt der Lichtschein
    const fluegelM = grund(0x14161b, { fog: false }), griffM = grund(P.tuer, { fog: false }), randM = grund(P.tuer, { transparent: true, opacity: 0.18, fog: false }); prT.fluegel = [];
    for (const sg of [-1, 1]) {
      const dreh = new THREE.Group(); dreh.name = 'pr-fluegel'; dreh.position.set(sg * 1.0, 0, 0.03); g.add(dreh);
      const blatt = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.0, 0.07), fluegelM); blatt.position.set(-sg * 0.5, 1.5, 0);
      const leiste = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.4, 0.09), griffM); leiste.position.set(-sg * 0.86, 1.4, 0.03);
      const rand = new THREE.Mesh(new THREE.BoxGeometry(0.94, 2.9, 0.01), randM); rand.position.set(-sg * 0.5, 1.5, 0.04);
      dreh.add(blatt, leiste, rand); prT.fluegel.push({ dreh, sg });
    }
    prT.auf = 0; prT.glutMat = glut.material;
    const schildC = zeichne(PILLE.B, PILLE.H, () => {}), schildT = tex(schildC);
    const psp = new THREE.Sprite(new THREE.SpriteMaterial({ map: schildT, transparent: true, depthWrite: false, toneMapped: false, fog: false })); psp.scale.set(2.8 * PILLE.sx, 0.7 * PILLE.sy, 1); psp.position.set(prT.pos.x - 0.2, TUER_H + 0.75, prT.pos.z); psp.renderOrder = 5; raum.add(psp);
    pilleMalen(schildC.getContext('2d'), PILLE.B, PILLE.H, { symbol: 'PR', symbolSchrift: '700 50px', schrift: '600 56px', zeilen: ['PR-Raum'] }); schildT.needsUpdate = true;   // Gym-Grafik b
    prT.schild = psp;
  }
  if (pr && pr.titel) {   // Devin: „da siehst du deinen Rang auf jeden Fall“: große Tafel über der Tür
    const c = zeichne(1024, 300, (x, b, h) => {
      const F2 = P.schild; x.fillStyle = F2.grund; runde(x, 6, 6, b - 12, h - 12, 60); x.fill(); x.strokeStyle = F2.a; x.lineWidth = 6; runde(x, 6, 6, b - 12, h - 12, 60); x.stroke();
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = F2.text2; x.font = '600 58px ' + SCHRIFT; x.fillText('Dein Rang ' + (pr.level || ''), b / 2, 88, b - 80);
      const g = x.createLinearGradient(0, 130, 0, 260); g.addColorStop(0, F2.a); g.addColorStop(1, F2.b); x.fillStyle = g; x.font = '800 118px ' + SCHRIFT; x.fillText(pr.titel, b / 2, 196, b - 80);
    });
    const tafel = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c), transparent: true, depthWrite: false, toneMapped: false, fog: false })); tafel.scale.set(5.2, 1.52, 1); tafel.position.set(0, 3.1, zEnde + 4.2); tafel.renderOrder = 6; raum.add(tafel);
  }

  let namensTafel = null;
  if (spieler && spieler.name) {
    const t = zeichne(640, 128, (x, b) => { x.font = '800 60px ' + SCHRIFT; const w = Math.min(b - 8, x.measureText(spieler.name).width + 70); x.fillStyle = P.schild.grund; runde(x, (b - w) / 2, 10, w, 108, 54); x.fill(); x.fillStyle = P.schild.text; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(spieler.name, b / 2, 67, b - 50); });
    namensTafel = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(t), transparent: true, depthWrite: false, depthTest: false, toneMapped: false, fog: false }));   // Der Name bleibt auch vor einem Gerät lesbar
    namensTafel.scale.set(1.5, 0.3, 1); namensTafel.position.set(0, 2.2, 0); namensTafel.renderOrder = 7; szene.add(namensTafel);
  }
  /* ---------- Figur und Kamera ---------- */
  const F = V(0, 0, zAnfang + 4), K = { pos: V(15, 16, zAnfang + 28), blick: V(-1, 2.2, zAnfang - 8), fov: sichtOben() };   // erst das Gebäude schräg von oben (Flachdach, Fassade, Glasfront zum Meer)
  let H = Math.PI, zielH = Math.PI, ph = 0, schrittL = 0, gang = null, warte = 0, nachWarte = null, hupf = 0;
  let hallenWinkel = 0, aktiv = null, kamFlug = null, modus = 'draussen', orbit = null, zeit = 0, gehX = 0, gehY = 0;
  let kamNick = 0, kamStickX = 0, kamStickY = 0, kamStickId = null, kamHand = -1e9;   // kamHand: wann zuletzt selbst umgesehen wurde (danach dreht die Kamera eine Weile nicht von selbst)   // Kamera-Joystick (09.11.2026): drehen und nach oben oder unten sehen
  let kamW = 0, kamZ = 1, bisZiel = 0, vonZiel = 0, tuerOffen = 0, auftritt = null, nahe = null;
  let kamDreh = null, kamNickZiel = null, naheZiel = false;   // Weg zeigen (27.11.): Winkel, zu dem die Kamera gerade weich dreht; naheZiel: alles geschafft und die Figur steht vor der Zieltür
  let tuerEin = spieler ? 1 : 0, tuerEinZiel = tuerEin, tuerSicht = false, reach = 0, reachZiel = 0, einstiegLaeuft = !spieler;   // Eingangstür (0 zu, 1 auf), Blick von draußen auf die Tür, Hand zum Türgriff
  const legeHalle = (p, w) => {
    const delta = w - hallenWinkel; hallenWinkel = w;
    raum.rotation.y = -w; raum.position.set(p.x, p.y || 0, p.z).applyAxisAngle(Y, -w).negate();   /* Stufe 2c: die Halle sinkt, wenn die Figur höher steht (Treppe, Galerie) */ raum.updateMatrixWorld(true); himmel.rotation.y = -w;   // die Sonne bleibt am selben Platz der Halle
    if (delta) for (const l of lichter) l.position.applyAxisAngle(Y, -delta);
  };
  const legeKamera = () => {
    a.kamera.position.copy(raum.localToWorld(K.pos.clone()));
    a.kamera.lookAt(raum.localToWorld(K.blick.clone()));
    if (Math.abs(a.kamera.fov - K.fov) > 0.01) { a.kamera.fov = K.fov; a.kamera.updateProjectionMatrix(); }
  };
  const verfolgen = () => {
    if (LIVE || PRK) {   // PR-Raum (29.11.): dieselbe Kamera wie in der Halle, auch mit eigenem Charakter
      const k = trep ? treppenKamera(halle, F, kamW, kamZ, kamNick) : folgeKamera(halle, F, kamW, kamZ, 'live', kamNick), p = V(k.pos.x, k.pos.y, k.pos.z);   // Stufe 2c: auf der Treppe eigene Kamera
      // Live-Gym (Devin: „Kamera wie im Spiel … geht nie durch Wände oder Geräte“): Steht zwischen Figur und Kamera ein Gerät, Möbel oder eine Statue (unter 2,6 m Höhe), rückt die Kamera davor heran
      const dx = p.x - F.x, dz = p.z - F.z, L = Math.hypot(dx, dz); let frei = 1;
      if (L > 0.5 && ebene === 'unten') for (let t = 1.0 / L; t <= 1; t += 0.15 / L) {
        const x = F.x + dx * t, z = F.z + dz * t, y = 1.35 + (p.y - 1.35) * t; if (y > 2.6) break;
        const drin = stationen.some((s) => s.i !== aktiv && Math.hypot(x - s.pos.x, z - s.pos.z) < 1.25) || hindernisse.some((h) => (h.box ? x > h.box[0] - 0.2 && x < h.box[1] + 0.2 && z > h.box[2] - 0.2 && z < h.box[3] + 0.2 : Math.hypot(x - h.x, z - h.z) < h.r + 0.2));
        if (drin) { frei = Math.max(1.3 / L, t - 0.2 / L); break; }
      }
      if (frei < 1) { p.x = F.x + dx * frei; p.z = F.z + dz * frei; p.y = 1.35 + (p.y - 1.35) * frei + (1 - frei) * 0.9; }   // näher heran und etwas höher, so bleibt die Figur im Bild
      if (liveKegel) for (let i = 0; i < lampeKegel.count; i++) { const o = lampenOrte[i]; if (Math.hypot(p.x - o[0], p.z - o[1]) < 0.8 && p.y > LAMPE_Y - 0.55 && LAMPE_Y - 0.55 > (F.y || 0) + 1.6) p.y = LAMPE_Y - 0.55; }   // Stufe 2b: nicht durch Hängelampen und ihre Schnüre
      return { pos: p, blick: V(k.blick.x, k.blick.y, k.blick.z), fov: hochkant() ? 68 : 54 };
    }
    const k = folgeKamera(halle, F, kamW, kamZ, !!spieler);   // geht nie durch eine Wand, nie über die Decke; dein Charakter ist groß im Bild
    return { pos: V(k.pos.x, k.pos.y, k.pos.z), blick: V(k.blick.x, k.blick.y + kamNick * 9, k.blick.z), fov: sichtOben() };   // kamNick hebt den Blick (Joystick der Kamera), so sieht man auch den Mond
  };
  const vorTuer = () => ({ pos: V(0, 2.5, zAnfang + 7.6), blick: V(0, 1.75, zAnfang), fov: sichtOben() });   // der Blick von draußen auf die Eingangstür
  function kameraZu(ziel, dauer, dann) {
    kamFlug = { vonPos: K.pos.clone(), vonBlick: K.blick.clone(), vonFov: K.fov, ziel: typeof ziel === 'function' ? ziel : () => ziel, u: 0, dauer: STILL ? 0.01 : dauer, dann };
  }
  function setzeAktiv(i) {
    const s = stationen[i];
    aktiv = i;
    legeHalle(s.pos, s.winkel);
    a.figur.gruppe.position.y = 0;
    a.kamera.fov = sichtStation(); a.kamera.updateProjectionMatrix();
    a.geraete.scheiben = Array.isArray(s.u.scheiben) ? s.u.scheiben : null;
    a.zeige(s.anim, s.d.m || []);
    s.sichtLokal = a.kamera.position.clone(); s.zielLokal = a.ziel.clone();
    if (s.statisch) s.statisch.visible = false;
    spielerRing.visible = false; if (namensTafel) namensTafel.visible = false;
    legeKamera();
  }
  function frei(p, w) {
    if (aktiv != null && stationen[aktiv].statisch) stationen[aktiv].statisch.visible = true;
    aktiv = null; a.uebung = null; a.intro = null; a.geraete.leeren(); a.figur.markiere([]);
    for (const s of stationen) if (s.veraltet) { s.veraltet = false; geraetBauen(s); }   // PR-Raum: Das Gerät zeigt jetzt die neuen Scheiben
    a.figur.hutFest = null; a.figur.hutKorr = null;   // zwischen den Stationen sitzt der Hut wieder auf dem Kopf
    if (a.figur.hut) { a.figur.hut.visible = !a.figur.ohneHut; if (a.figur.haarAnzeige) a.figur.haarAnzeige(); }
    F.set(p.x, 0, p.z); ebene = 'unten'; trep = null; sitzt = null; H = zielH = w; legeHalle(F, 0); spielerRing.visible = true; if (namensTafel) namensTafel.visible = true;
  }
  const offeneZahl = () => stationen.filter((s) => !s.fertig).length;
  const freiZeigen = () => nahe != null && nahe !== freiGesehen;
  const naechste = () => { if (pr || umsehen) return null; const s = stationen.find((x) => !x.fertig); return s ? s.i : null; };   // im PR-Raum gibt es keine Reihenfolge, die Tür ist offen

  // Stufe 2e (Alex, Punkt 3a): Zeile „Nächste Station: <Übung>“, solange man läuft (nicht an der Station, nicht im Einstieg, nicht in der Sauna, wo die Uhr an derselben Stelle steht)
  const naechstZeile = el('div', 'raum-naechste'); naechstZeile.setAttribute('aria-live', 'polite');
  naechstZeile.style.cssText = 'position:absolute;left:max(12px,calc(50% - 400px));right:max(116px,calc(50% - 400px));top:74px;display:none;justify-content:center;pointer-events:none;z-index:5';
  const nzIn = el('div'), nzName = el('b');
  nzIn.style.cssText = 'max-width:100%;box-sizing:border-box;padding:7px 14px;border-radius:14px;background:var(--glas-dicht,rgba(14,14,18,.8));color:var(--text,#F5F1E7);border:1px solid var(--glas-rand,rgba(255,255,255,.16));font-size:15px;font-weight:500;line-height:1.3;text-align:center';
  nzName.style.cssText = 'font-size:17px;font-weight:700';
  nzIn.append('Nächste Station: ', nzName); naechstZeile.append(nzIn); wurzel.append(naechstZeile);
  let nzWar = '';
  function naechstTakt() {
    const n = naechste(), zeigen = LIVE && n != null && (modus === 'gehen' || modus === 'lauf') && !einstiegLaeuft && !saunaDrin(), k = zeigen ? 'n' + n + ':' + stationen[n].u.name : '';   /* Stufe 2f: neuer Name nach einem Tausch */
    if (k === nzWar) return;
    nzWar = k; naechstZeile.style.display = zeigen ? 'flex' : 'none'; if (zeigen) nzName.textContent = stationen[n].u.name;
  }
  function stand() {
    if (pr) {
      kopfS.textContent = pr.rang || ''; weiter.textContent = ''; vonZiel = 0; bisZiel = 1; wegU.von.value = 0;
      if (nahe != null) weiter.append(el('small', null, 'PR eintragen'), el('b', null, stationen[nahe].u.name));
      else weiter.append(el('small', null, LOOKL ? 'Direkt zurück' : 'Zur Tür'), el('b', null, pr.ausgang || 'Zurück'));
      schildMalen(true); lichtSaeule.visible = false; rahmenM.opacity = 1;
      return;
    }
    if (umsehen) {
      if (modus === 'gehen' && nahe !== freiGesehen) freiGesehen = null;
      kopfS.textContent = 'Zählt nicht als Training'; weiter.textContent = ''; vonZiel = 0; bisZiel = 1; wegU.von.value = 0;
      if (naheTuer) weiter.append(el('small', null, 'Tür öffnen'), el('b', null, 'PR-Raum'));
      else if (freiZeigen()) weiter.append(el('small', null, 'Übung ansehen'), el('b', null, stationen[nahe].u.name));
      else weiter.append(el('small', null, 'Genug gesehen?'), el('b', null, 'Gym verlassen'));
      schildMalen(true); lichtSaeule.visible = false; rahmenM.opacity = 1;
      return;
    }
    const fertig = N - offeneZahl(), n = naechste();
    if (livePlan) livePlan.auffrischen();
    kopfS.textContent = fertig + ' von ' + N + ' geschafft';
    [...punkte.children].forEach((p, i) => { p.className = stationen[i].fertig ? 'an' : i === n ? 'jetzt' : ''; });
    const anteil = (z) => wegIndex(V(0, 0, z)) / STUECKE;
    vonZiel = n == null ? anteil(zEnde + 2.4) : n === 0 ? 0 : anteil(stationen[n - 1].pos.z);
    bisZiel = n == null ? 1 : anteil(stationen[n].pos.z);
    wegU.von.value = vonZiel;
    weiter.textContent = '';
    if (naheTuer) weiter.append(el('small', null, 'Tür öffnen'), el('b', null, 'PR-Raum'));
    else if (nahe != null && !stationen[nahe].fertig) weiter.append(el('small', null, 'Hier trainieren'), el('b', null, stationen[nahe].u.name));
    else if (n == null) weiter.append(el('small', null, !SELBST || naheZiel ? 'Alles geschafft' : 'Alles geschafft · lauf zur Tür'), el('b', null, !SELBST ? 'Zur Tür' : naheZiel ? 'Rausgehen' : 'Weg zeigen'));
    else weiter.append(el('small', null, 'Zur nächsten Station'), el('b', null, stationen[n].u.name));   // Stufe 2e: „Zur nächsten Station“; zeigt wie bisher den Weg, bei „Bewegung reduzieren“ geht es direkt hin
    if (n == null) { schildMalen(true); lichtSaeule.visible = false; rahmenM.opacity = 1; }
    else { lichtSaeule.visible = true; lichtSaeule.position.set(stationen[n].pos.x, 1.6, stationen[n].pos.z); }
  }
  wurzel.dkTest = () => {   // nur lesen, für den Rundgang am PC
    const n = naechste(), st = n != null ? stationen[n] : null; let sp = null;
    const r = bild.getBoundingClientRect(), wo = (q, hy) => { const v = raum.localToWorld(q.pos.clone().setY(hy == null ? 0.7 : hy)).project(a.kamera);   /* Stufe 2c: Höhe wählbar */ return v.z < 1 ? { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height } : null; };
    if (st) sp = wo(st);
    return { x: F.x, z: F.z, kamW, modus, n, sp, alle: stationen.map((q) => ({ i: q.i, fertig: !!q.fertig, sp: wo(q) })), ebene, y: F.y, tipp: letzterTipp, gang: !!gang, aktiv, saunaSp: saunaZiele ? saunaZiele.map((s) => ({ art: s.istSauna, nr: s.nr, sp: wo(s, s.y) })) : null, sitzt: sitzt ? sitzt.art : null, ziele: stationen.map((q) => [+q.start.x.toFixed(2), +q.start.z.toFixed(2)]), namen: stationen.map((q) => q.u.name), ids: stationen.map((q) => q.u.id), dosen: stationen.map((q) => q.u.dosis || ''), geraet: stationen.map((q) => (q.statisch ? q.statisch.uuid.slice(0, 8) : null)), schildV: stationen.map((q) => (q.schild && q.schild.material.map ? q.schild.material.map.version : null)), figur: aktiv != null ? stationen[aktiv].u.id : null, kname: kName.textContent, gerechnet: zaehler.gerechnet, zeichen: zeichen.visible ? { x: +zeichen.position.x.toFixed(2), z: +zeichen.position.z.toFixed(2), sp: wo({ pos: zeichen.position }, ZEICHEN_Y) } : null, nst: naechstZeile.style.display !== 'none' ? nzName.textContent : null, zs: zsWar, satzBei, kamAbw: orbit && orbit.heim ? +Math.abs(winkelDiff(orbit.w, orbit.heim.w)).toFixed(2) : null, treppeSp: treppeZiel ? (ebene === 'unten' ? wo(treppeZiel) : wo({ pos: V(TR.mx, 0, TR.mz).setY(0) }, TR.hoehe - 1.2)) : null };   // Stufe 2c: Ebene, Höhe, Treppe im Bild (oben ein Punkt weiter oben in der Treppe)
  };
  function modusSetzen(m) {
    modus = m; if (m !== 'gehen') kamDreh = null;
    wurzel.classList.toggle('an-station', m === 'station');
    wurzel.classList.toggle('faehrt', m === 'draussen' || m === 'lauf');
    if (m !== 'station' && a && a.zeigenAn) a.zeigeAntwort(null);   // ZEIGEN (Coach KI): weg von der Station, Figur wieder normal
    if (m !== 'station' && erkAn) { erkKnopf.hidden = true; drehHinweis.style.opacity = '0'; orbitZiel = null; if (erkLauf) erkLauf.ende(); }   // weg von der Übung: Erklärung und Knopf weg
  }
  function pop(klein, gross) {
    popEl.textContent = ''; popEl.append(el('small', null, klein), gross); popEl.classList.remove('an'); void popEl.offsetWidth; popEl.classList.add('an');
  }
  function lauf(punkte2, dann) { if (ebene !== 'unten' && TR) nachUnten(); gang = { punkte: punkte2, i: 0, dann, v: (gang && gang.v) || gehV || 0 }; }   // v: das Tempo läuft weiter, wenn ein neues Ziel kommt
  // 17.11. (gleiche Aktion, gleiche Wirkung): Eigene Eingabe (Knüppel, Tasten, Boden antippen) beendet einen Weg, den die Figur von selbst geht (zum Gerät, zur Waage, zum Spiegel, zur Tür).
  // Vorher blieb sie danach im Zustand „läuft“ hängen: Knüppel, großer Knopf und Kreis gingen nicht mehr. Kurz vor dem Ankommen (Kamera fährt schon ans Gerät) zählt die Eingabe nicht.
  function selbstGehen() {
    if (tuerAni) return false;   // Stufe 2i: während des Tür-Gangs bricht der Knüppel den Weg nicht ab
    if (modus !== 'lauf') return modus === 'gehen';
    if (ankommt || aktiv != null || waageAktiv || spiegelAktiv) return false;
    if (gang && LOOKL) {   // 17.11. abends (Kombitest: Weg zum Gerät mit W abgebrochen, Fuß glitt bis 21 cm): die Figur behält ihr Tempo und ihre Richtung und biegt weich ab, statt auf der Stelle zu stoppen
      const z = gang.punkte[gang.i] || F, dx = z.x - F.x, dz = z.z - F.z, l = Math.hypot(dx, dz), v = Math.min(gang.v || 0, JOGG);
      if (l > 0.01 && v > 0.05) { gehVx = dx / l * v; gehVz = dz / l * v; gehV = v; gehDx = dx / l; gehDz = dz / l; }
    }
    gang = null; warte = 0; nachWarte = null; tuerUnterwegs = false; modusSetzen('gehen'); kameraZu(verfolgen, 0.5);
    return true;
  }

  /* Zur Station laufen, kurz drehen, dann taucht die Kamera ein und die Figur geht ins Gerät */
  function zurStation(i) {
    if (modus === 'draussen') return;
    tipp.classList.add('weg'); karte.classList.remove('offen'); orbit = null;
    stationen.forEach((x) => { x.schild.visible = true; });
    if (aktiv != null) frei(stationen[aktiv].start, stationen[aktiv].startH);
    modusSetzen('lauf');
    const s = stationen[i];
    lauf(route(F, s.start), () => { zielH = s.startH; warte = STILL ? 0 : LOOKL ? 0.34 : 0.22; nachWarte = () => ankommen(i); });
    kameraZu(verfolgen, 0.7);
  }
  // Stufe 2f: Kamerabahn um die Figur an der Station (vorher mitten in ankommen; jetzt auch für den Tausch an der Station)
  function stationsBahn(s) {
    const nah = spieler && spieler.karteKlein;   // Probetag mit kleiner Karte: Figur groß. Die Karte der App mit den Sätzen ist höher, dort bleibt es beim normalen Abstand
    const sv = stationsSicht(s, { hochkant: hochkant(), nah: !!nah, spieler: !!spieler });   // die Rechnung steht oben (reine Funktion, wird auch gemessen)
    const blick = V(sv.blick.x, sv.blick.y, sv.blick.z), sicht = V(sv.sicht.x, sv.sicht.y, sv.sicht.z), off = sicht.clone().sub(blick);
    // Bahn der Kamera um die Figur: gemerkt werden Radius, Winkel und Höhe; an der Wand kürzt umlaufKamera den Radius in jedem Bild, so geht sie nie durch die Wand
    const bahn = { mitte: blick, r: Math.hypot(off.x, off.z), w: Math.atan2(off.x, off.z), y: sicht.y, fov: sichtStation(), versatz: sv.senken, heben: 0, hebenZiel: 0 }, start = umlaufKamera(halle, bahn);
    // Zoom zur Bewegung (19.11.2026, Devin: „in eine Maschine geht, dass wir da so ranzoomen können … gerade auf den Körper, auf die Bewegung“): Mitte der Bewegung der Übung (figur.js
    // bewegungsMitte) in die Halle gerechnet; beim Heranzoomen wandert das Ziel der Kamera dorthin, und sie darf so nah, dass die Bewegung gerade noch ins Bild passt (mindestens 0,6 m)
    if (s.anim && a.bewegMitte) {
      const c = Math.cos(s.winkel), n = Math.sin(s.winkel), b = a.bewegMitte;
      bahn.mitte0 = blick.clone(); bahn.beweg = V(b.x * c + b.z * n + s.pos.x, b.y, -b.x * n + b.z * c + s.pos.z);
      bahn.rNah = Math.max(0.6, Math.min(bahn.r * 0.6, (a.bewegGroesse || 0.6) * 0.75 / Math.tan(sichtStation() * Math.PI / 360)));
    }
    return { bahn, start, blick };
  }
  function ankommen(i) {
    ankommt = true; kreisSperre = i;   // nach „Zurück“ steht die Figur im Kreis: erst nach dem Verlassen startet er wieder
    const s = stationen[i];
    F.copy(s.start); H = zielH = s.startH;
    if (s.anim) setzeAktiv(i);
    else { s.sichtLokal = V(0.8, 1.6, 4.2); s.zielLokal = V(0, 0.9, 0); }
    pop(pr ? 'PR-Raum' : umsehen ? 'Schau zu' : 'Station ' + (i + 1), s.u.name);
    s.schild.visible = false; lichtSaeule.visible = false;
    const { bahn, start, blick } = stationsBahn(s);   // Stufe 2f: Rechnung in stationsBahn (auch nach einem Tausch)
    kameraZu({ pos: V(start.x, start.y, start.z), blick, fov: start.fov || sichtStation() }, 1.5, () => {
      orbit = bahn; bahn.heim = { w: bahn.w, r: bahn.r, y: bahn.y }; ankommt = false;   // Stufe 2e: Blick der Station für „Zurück zum Satz“
      if (umsehen) freiGesehen = i; kNr.textContent = pr ? s.u.name : umsehen ? 'Nur ansehen' : 'Station ' + (i + 1) + ' von ' + N; kNr.dataset.station = i; kInhalt.textContent = ''; kName.textContent = pr ? (s.u.wert || 'Noch offen') : s.u.name; karteUnten(false, true);
      if (s.fertig || !beiStation) kInhalt.append(el('h2', null, s.u.name), el('p', 'raum-dosis', s.u.dosis || ''), el('p', 'raum-klein', s.fertig ? 'Diese Station hast du schon geschafft.' : umsehen ? 'Die Figur zeigt dir die Bewegung. Zum Trainieren tippst du auf „Heute“ auf START.' : (s.u.pause || '')));
      else if (pr) beiStation(i, kInhalt);
      else if (satzBei === i) beiStation(i, kInhalt);   // Stufe 2e: hier lief schon ein Satz, die Karte kommt ohne „Übung starten“ wieder
      else startSchirm(i);
      karte.classList.add('offen'); modusSetzen('station');
      stationHilfe(i);
    });
  }
  /* 17.11.2026 nachts (Devin: „dass da kein Standbild ist … du kannst die Übung wirklich reinzoomen, rauszoomen, 360 Grad, du kannst die Übung genau noch erklären lassen. Auch in dem Fitnessstudio … DK-Erklärung“):
     An der Übung im Gym: kurzer Hinweis zum Drehen und Zoomen und der Knopf „Coach DK erklärt“ wie in der App (Figur hält an, Körperteil leuchtet, Pfeil und Text, ohne Stimme; die Kamera dreht zur besten Seite).
     Die Erklärung kommt aus buehne.js und coach.js der App; fehlen sie (Seite „Mein Charakter“), gibt es den Knopf nicht. */
  let erkMod = null, erkLauf = null, erkBild = null, orbitZiel = null, stationHinweise = 0;
  const erkFlaeche = el('div', 'raum-erklaer'); erkFlaeche.style.cssText = 'position:absolute;left:0;top:0;right:0;height:0;pointer-events:none;z-index:6';
  const erkKnopf = el('button', 'erklaer-knopf'), erkWelle = el('span', 'ek-welle'); erkWelle.setAttribute('aria-hidden', 'true'); erkKnopf.type = 'button'; erkKnopf.hidden = true; erkKnopf.style.pointerEvents = 'auto'; erkKnopf.style.bottom = '14px'; erkKnopf.append(erkWelle, 'Coach DK erklärt');
  const drehHinweis = el('div', null, ''); drehHinweis.setAttribute('aria-hidden', 'true'); drehHinweis.style.cssText = 'position:absolute;left:50%;bottom:76px;transform:translateX(-50%);max-width:calc(100% - 32px);width:max-content;padding:8px 14px;border-radius:999px;font-size:13px;text-align:center;background:var(--live-glas,rgba(14,14,18,.72));color:var(--live-text,#F5F1E7);border:1px solid var(--live-rand,rgba(232,196,104,.28));opacity:0;transition:opacity .3s;pointer-events:none';
  // 29.11.2026: buehne.css gibt .erklaer-knopf „display: inline-flex“, das schlug das hidden-Attribut: Nach „Zurück“ vom Gerät blieb „Coach DK erklärt“ stehen (PR-Raum und Halle). Jetzt versteckt hidden ihn wirklich
  Object.defineProperty(erkKnopf, 'hidden', { configurable: true, get() { return this.style.display === 'none'; }, set(v) { this.style.display = v ? 'none' : ''; } }); erkKnopf.removeAttribute('hidden'); erkKnopf.hidden = true;   // Stufe 2e: das Attribut vom ersten Setzen weg (die App-Seite hat [hidden] { display: none !important })
  erkFlaeche.append(drehHinweis, erkKnopf); wurzel.append(erkFlaeche); erkAn = true;
  // Stufe 2e (Alex, Punkt 2): „Zurück zum Satz“. satzBei = Station, deren Satz-Karte zuletzt offen war und die noch nicht geschafft ist
  let satzBei = null, zsWar = '', zsMass = '';
  const zsKnopf = (ort) => {
    const b = el('button', 'raum-zursatz', 'Zurück zum Satz'); b.type = 'button'; b.dataset.ort = ort;
    b.style.cssText = 'position:absolute;display:none;min-height:44px;padding:0 18px;border-radius:22px;font:inherit;font-size:15px;font-weight:600;line-height:1;color:var(--text,#F5F1E7);background:var(--glas-dicht,rgba(14,14,18,.82));border:1px solid var(--glas-rand,rgba(255,255,255,.22));box-shadow:0 8px 22px -10px rgba(0,0,0,.5);pointer-events:auto;white-space:nowrap;cursor:pointer;-webkit-tap-highlight-color:transparent;z-index:6';
    return b;
  };
  const zsStation = zsKnopf('station'), zsWeg = zsKnopf('weg');
  zsStation.style.left = '50%'; zsStation.style.transform = 'translateX(-50%)'; zsStation.style.bottom = '14px';
  erkFlaeche.append(zsStation); wurzel.append(zsWeg);
  const satzKarteOffen = () => modus === 'station' && satzBei != null && +kNr.dataset.station === satzBei && karte.classList.contains('offen') && !!kInhalt.querySelector('.tm');
  const kameraWeg = () => !!(orbit && orbit.heim && !orbit.heimZiel && (Math.abs(winkelDiff(orbit.w, orbit.heim.w)) > 0.6 || Math.abs(orbit.r / orbit.heim.r - 1) > 0.25 || Math.abs(orbit.y - orbit.heim.y) > 0.5));
  function zsTakt() {
    const an = satzKarteOffen() && (!!erkLauf || karte.classList.contains('unten') || kameraWeg()) ? 's'
      : LIVE && satzBei != null && stationen[satzBei] && !stationen[satzBei].fertig && (modus === 'gehen' || modus === 'lauf') && !einstiegLaeuft && !ankommt ? 'w' : '';
    if (an !== zsWar) { zsWar = an; zsStation.style.display = an === 's' ? '' : 'none'; zsWeg.style.display = an === 'w' ? '' : 'none'; zsMass = ''; }
    if (an === 's') {   // über der Erklärung bzw. über „Coach DK erklärt“, sonst unten über der Karte
      if (drehHinweis.style.opacity !== '0') drehHinweis.style.opacity = '0';   // der Dreh-Hinweis stünde an derselben Stelle
      const bl = erkFlaeche.querySelector('.erklaer-blase'), unten = bl && !bl.classList.contains('oben') ? 10 + bl.offsetHeight + 10 : !erkKnopf.hidden ? 14 + erkKnopf.offsetHeight + 10 : 14;
      const u = unten + 'px'; if (zsStation.style.bottom !== u) zsStation.style.bottom = u;
    } else if (an === 'w') {   // über dem großen Knopf, rechts bündig mit ihm
      const rw = wurzel.getBoundingClientRect(), rk = weiter.getBoundingClientRect(), m = Math.round(rw.right - rk.right) + ',' + Math.round(rw.bottom - rk.top + 10);
      if (m !== zsMass) { zsMass = m; const [r, b] = m.split(','); zsWeg.style.right = Math.max(8, +r) + 'px'; zsWeg.style.bottom = b + 'px'; }
    }
  }
  zsStation.addEventListener('click', () => {
    if (!satzKarteOffen()) return;
    if (erkLauf) { try { erkLauf.ende(); } catch (e) { /* schon zu Ende */ } }
    karteUnten(false); drehHinweis.style.opacity = '0';
    if (orbit && orbit.heim) { orbitZiel = orbit.heim.w; orbit.heimZiel = true; }
    zsTakt();
  });
  zsWeg.addEventListener('click', () => {
    const i = satzBei;
    if (i == null || !stationen[i] || stationen[i].fertig || (modus !== 'gehen' && modus !== 'lauf')) return;
    if (ebene !== 'unten' || trep) { ebeneWechsel('unten'); trep = null; }   // auch von der Galerie, der Treppe oder aus der Sauna
    saunaNach = null; direktZur(i);
  });
  const erkHoehe = () => {   // Fläche über der Karte, aus dem Layout (nicht aus der laufenden Bewegung der Karte): Karte unten = nur ihr Kopf zählt
    const offenK = karte.classList.contains('offen'), unten = karte.classList.contains('unten'), blick = parseFloat(karte.style.getPropertyValue('--raum-blick')) || 64;
    const oben = offenK ? karte.offsetTop + (unten ? karte.offsetHeight - blick : 0) : wurzel.clientHeight, h = Math.max(160, Math.round(oben - 6)) + 'px';
    if (erkFlaeche.style.height !== h) erkFlaeche.style.height = h;
  };
  const erkLaden = () => (beiStation || umsehen ? erkMod || (erkMod = Promise.all([import('./buehne.js'), import('./coach.js')]).then(([b, c]) => (b.erklaerung && c.erklaerPunkte ? { erklaerung: b.erklaerung, punkte: c.erklaerPunkte } : null)).catch(() => null)) : null);
  function stationHilfe(i) {
    const s = stationen[i]; erkKnopf.hidden = true; erkHoehe();
    if (!s || pr || modus !== 'station') return;
    if (stationHinweise++ < 2) {   // die ersten zwei Male: so dreht und zoomt man
      drehHinweis.textContent = matchMedia('(pointer: coarse)').matches ? 'Wischen: rundum drehen · Zwei Finger: zoomen' : 'Ziehen: rundum drehen · Mausrad: zoomen';
      drehHinweis.style.opacity = '1'; setTimeout(() => { drehHinweis.style.opacity = '0'; }, 3800);
    }
    const L = erkLaden(); if (!L) return;
    L.then((m) => { if (!m || !offen || modus !== 'station' || aktiv !== i || erkLauf || !s.d || !s.d.a || !m.punkte(s.d).length) return; erkKnopf.dataset.station = i; erkHoehe(); erkKnopf.hidden = false; });
  }
  // ZEIGEN (Coach KI „frag mich“, 07.12.2026): an der Station zeigt die Figur eine Antwort (Grün, Rot, Rückenlinie, Anhalten an phase; figur.js zeigeAntwort).
  // Die Kamera führt der Raum: der gute Blickwinkel der Ansicht wird wie beim Coach-Hinweis in die Kamerabahn der Halle umgerechnet. z = null: zurück. Nur an einer Station (aktiv)
  function zeigeAntwortStation(z) {
    if (!a || !a.zeigeAntwort) return false;
    if (modus !== 'station' || aktiv == null) { if (a.zeigenAn) a.zeigeAntwort(null); return false; }
    const st = a.steuerung, wJetzt = () => { const d = a.kamera.position.clone().sub(a.ziel); return Math.atan2(d.x, d.z); };
    const alt = st.getAzimuthalAngle; st.getAzimuthalAngle = wJetzt;
    a.drehZiel = null; const r = a.zeigeAntwort(z); const w = a.drehZiel; a.drehZiel = null; a.fokus = null; st.getAzimuthalAngle = alt;
    if (r && w != null && orbit) { const zz = a.ziel.clone(), lz = raum.worldToLocal(zz.clone()), lr = raum.worldToLocal(zz.clone().add(V(Math.sin(w), 0, Math.cos(w)))); orbitZiel = Math.atan2(lr.x - lz.x, lr.z - lz.z); }
    return r;
  }
  erkKnopf.addEventListener('click', () => {
    const i = +erkKnopf.dataset.station, s = stationen[i];
    if (!erkMod || erkLauf || modus !== 'station' || aktiv !== i) return;
    erkMod.then((m) => {
      if (!m || erkLauf || modus !== 'station' || aktiv !== i) return;
      const warUnten = karte.classList.contains('unten'); karteUnten(true);   // die Karte geht nach unten, die Figur ist groß zu sehen
      erkKnopf.hidden = true; drehHinweis.style.opacity = '0'; erkHoehe();
      const st = a.steuerung, wJetzt = () => { const d = a.kamera.position.clone().sub(a.ziel); return Math.atan2(d.x, d.z); };
      const vertreter = {   // die Ansicht des Gyms für die Erklärung: Kamera führt der Raum (orbit), die Figur und das Leuchten die Ansicht
        autoDrehen() {},
        hinweis(p) {
          const alt = st.getAzimuthalAngle; st.getAzimuthalAngle = wJetzt;   // die nächste gute Seite von hier aus
          a.drehZiel = null; a.hinweis(p); const w = a.drehZiel; a.drehZiel = null; a.fokus = null; st.getAzimuthalAngle = alt;
          if (p && w != null && orbit) {   // Winkel der Ansicht in den Winkel der Kamerabahn in der Halle umrechnen
            const z = a.ziel.clone(), lz = raum.worldToLocal(z.clone()), lr = raum.worldToLocal(z.clone().add(V(Math.sin(w), 0, Math.cos(w))));
            orbitZiel = Math.atan2(lr.x - lz.x, lr.z - lz.z);
          }
        },
        hinweisBildschirm() { return a.hinweisBildschirm(); },
        zeigeAntwort: (z) => zeigeAntwortStation(z),   // ZEIGEN (Coach KI)
        get beiBild() { return erkBild; }, set beiBild(f) { erkBild = f; }
      };
      erkLauf = m.erklaerung(vertreter, s.d, erkFlaeche, () => { erkLauf = null; erkBild = null; orbitZiel = null; if (offen && modus === 'station' && aktiv === i) { karteUnten(warUnten); erkHoehe(); erkKnopf.hidden = false; } });
      const blase = erkFlaeche.querySelector('.erklaer-blase'); if (blase) { blase.style.pointerEvents = 'auto'; blase.style.maxWidth = '560px'; blase.style.marginInline = 'auto'; }   // am PC nicht über die ganze Breite
    });
  });
  function startSchirm(i) {   // 16.11.2026: eindeutiger Start, die Zeit der Übung läuft erst ab hier
    const s = stationen[i], b = el('button', 'raum-start'); b.type = 'button'; b.append(el('i', 'raum-start-zeichen', '▶'), el('span', null, 'Übung starten'));
    kInhalt.append(el('h2', null, s.u.name), el('p', 'raum-dosis', s.u.dosis || ''), b, el('p', 'raum-klein', 'Die Figur zeigt dir die Bewegung. Danach tippst du nach jedem Satz auf „Satz fertig“.'));
    b.addEventListener('click', () => { if (+kNr.dataset.station !== i || !karte.classList.contains('offen') || !b.isConnected) return; kInhalt.textContent = ''; satzBei = i; beiStation(i, kInhalt); });   // Stufe 2e: satzBei für „Zurück zum Satz“
    setTimeout(() => { try { if (FEIN_ZEIGER) b.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }
  /* Direkt zur nächsten Übung (16.11.2026): kein Laufen nötig, kurzer Blitz, die Figur steht an der Station */
  function direktZur(i) {
    if (modus === 'draussen' || modus === 'station' || !stationen[i]) return;
    tipp.classList.add('weg'); karte.classList.remove('offen'); orbit = null; gang = null; warte = 0; nachWarte = null; gehX = gehY = 0;
    stationen.forEach((x) => { x.schild.visible = true; });
    if (aktiv != null) frei(stationen[aktiv].start, stationen[aktiv].startH);
    blitz.classList.remove('an'); void blitz.offsetWidth; blitz.classList.add('an');
    modusSetzen('lauf');
    ankommen(i);
  }
  // Stufe 2f (Devin: „Ja, im Gym auch“): Übung an der Station getauscht oder „Rückgängig“. Die Station stellt sich an Ort und Stelle um: Schild, Dosis, Gerät und Figur.
  // Kein Weg nötig: Das neue Gerät steht dort, wo die Station ist. Steht die Figur gerade hier, zeigt sie gleich die neue Übung; die Satz-Karte der App bleibt, wie sie ist.
  function stationTauschen(i, neu) {
    const s = stationen[i];
    if (!s || pr || !neu || !neu.id || s.u.id === neu.id) return false;
    s.u = Object.assign({}, s.u, { id: neu.id, name: neu.name || neu.id, dosis: neu.dosis || '' });
    s.d = neu.d || { n: s.u.name, m: [] };
    const hier = aktiv === i || (modus === 'station' && +kNr.dataset.station === i);
    if (hier) { a.uebung = null; a.intro = null; a.geraete.leeren(); a.figur.markiere([]); }
    s.anim = s.d && s.d.a ? M.animation(s.d.a) : null;
    s.startLokal = V(0, 0, 1.8); s.startW = Math.PI;
    if (!s.anim && s.statisch) { s.gruppe.remove(s.statisch); s.statisch = null; }   // neue Übung ohne 3D: kein altes Gerät stehen lassen
    const oben = geraetBauen(s);
    s.start = ausLokal(s, s.startLokal); s.startH = s.startW + s.winkel;
    s.schildMalen(); s.schild.position.y = Math.min(oben, 2.5) + 0.75 + (LIVE ? 0.35 : 0);
    if (hier) {
      F.copy(s.start); H = zielH = s.startH; legeHalle(F, 0);
      if (s.anim) setzeAktiv(i); else { if (aktiv != null && stationen[aktiv].statisch) stationen[aktiv].statisch.visible = true; aktiv = null; s.sichtLokal = V(0.8, 1.6, 4.2); s.zielLokal = V(0, 0.9, 0); }
      kName.textContent = s.u.name;
      const { bahn, start, blick } = stationsBahn(s);
      bahn.heim = { w: bahn.w, r: bahn.r, y: bahn.y }; orbit = null; orbitZiel = null;
      kameraZu({ pos: V(start.x, start.y, start.z), blick, fov: start.fov || sichtStation() }, 0.9, () => { orbit = bahn; });
      if (erkLauf) { try { erkLauf.ende(); } catch (e) { /* schon zu Ende */ } }
      stationHilfe(i);   // „Coach DK erklärt“ für die neue Übung
    }
    stand();
    return true;
  }
  function zurueckZurKarte(hochspringen) {
    karte.classList.remove('offen'); orbit = null;
    stationen.forEach((x) => { x.schild.visible = true; });
    const i = +kNr.dataset.station, s = stationen[i];
    if (beiStationWeg) beiStationWeg(i);
    blitz.classList.remove('an'); void blitz.offsetWidth; blitz.classList.add('an');
    // 27.11. (Strand-Gym Stufe 1, kurze Wege): Nach der Übung steht die Figur am Rand des Kreises, auf der Seite zur nächsten Station (ist alles geschafft: zur Zieltür; nur „Zurück“: zum Gang).
    // Vorher stand sie am Platz vor dem Gerät, oft auf der abgewandten Seite, und musste erst um das eigene Gerät herum (gemessen bis 9,6 s bis zur nächsten Station statt rund 4 s).
    const n0 = naechste(), zm = umsehen ? V(0, 0, s.pos.z) : n0 == null ? V(0, 0, zEnde) : n0 === i ? V(0, 0, s.pos.z) : stationen[n0].pos, ax = zm.x - s.pos.x, az = zm.z - s.pos.z, al = Math.hypot(ax, az) || 1;
    if (SELBST && LOOKL) frei(V(s.pos.x + ax / al * 1.9, 0, s.pos.z + az / al * 1.9), Math.atan2(ax, az)); else frei(s.start, s.startH);
    stand();
    const n = naechste(), ziel = umsehen ? V(0, 0, s.pos.z) : n == null ? V(0, 0, zEnde) : stationen[n].start;
    zielH = Math.atan2(ziel.x - F.x, ziel.z - F.z);
    if (STRAFE) kamW = zielH + Math.PI;   // die Kamera geht hinter die Figur, Blick zur nächsten Übung
    if (hochspringen) hupf = 1;
    modusSetzen('gehen');
    kameraZu(verfolgen, 1.1);
  }
  function funken() {
    if (STILL) return;
    const mx = wurzel.clientWidth / 2, my = wurzel.clientHeight * 0.42;
    for (let i = 0; i < 26; i++) {
      const f = el('i', 'dk-funke' + (i % 2 ? ' b' : '')), w = i / 26 * Math.PI * 2, d = 80 + (i * 37) % 130;
      f.style.left = mx + 'px'; f.style.top = my + 'px'; f.style.setProperty('--dx', Math.cos(w) * d + 'px'); f.style.setProperty('--dy', Math.sin(w) * d + 'px');
      wurzel.append(f); setTimeout(() => f.remove(), 700);
    }
  }
  function stationFertig(i, bonus) {   // bonus (optional, aus dem Spielstand): { plus: Punkte, levelAuf: { level, titel } | null }, nur zum Anzeigen
    const s = stationen[i]; if (!s || !offen) return;
    s.fertig = true; s.schildMalen(); funken(); if (satzBei === i) satzBei = null;   // Stufe 2e
    if (navigator.vibrate) { try { navigator.vibrate(14); } catch (e) {} }
    stand();
    pop((bonus && bonus.plus > 0 ? '+' + bonus.plus + ' Punkte · ' : '') + (N - offeneZahl()) + ' von ' + N, offeneZahl() ? 'Station geschafft' : 'Alles geschafft');
    if (bonus && bonus.levelAuf) setTimeout(() => { if (offen) pop('Neuer Rang: ' + bonus.levelAuf.level, bonus.levelAuf.titel); }, 1600);   // erst die Punkte lesen lassen (auch bei „Bewegung reduzieren“), nur sehen, kein Ton
    if (waage) { let st = null; try { st = status(); } catch (e) {} waageSchirmMalen(st); }   // das Display an der Waage zeigt gleich den neuen Stand
    zurueckZurKarte(true);
  }
  // Die Tür steht beim Reinlaufen hinter der Figur: Der kleine Knopf schickt sie von überall hin
  if (prT) { const b = el('button', 'raum-pr-knopf', 'PR-Raum'); b.type = 'button'; b.setAttribute('aria-label', 'Direkt in den PR-Raum'); b.addEventListener('click', () => zurPrTuer(LOOKL)); wurzel.append(b); }
  // Zur Tür gehen, durch, Blende, dann öffnet die App den PR-Raum
  function zurPrTuer(direkt) {   // direkt (16.11., Devin: „nicht dahin laufen zur Tür, sondern direkt teleportiert“): Knopf bringt sofort hinein; durch die Tür laufen geht weiter
    if (!prT || modus === 'draussen' || modus === 'station' || tuerUnterwegs) return;
    tuerUnterwegs = true;
    if (direkt) { tipp.classList.add('weg'); karte.classList.remove('offen'); ende.classList.add('offen'); setTimeout(() => { schliessen(false, true); prTuer(); }, STILL ? 0 : 380); return; }
    tipp.classList.add('weg'); karte.classList.remove('offen'); orbit = null;
    stationen.forEach((x) => { x.schild.visible = true; });
    if (aktiv != null) frei(stationen[aktiv].start, stationen[aktiv].startH);
    modusSetzen('lauf');
    lauf([...route(F, prT.vorn), prT.pos.clone()], () => { ende.classList.add('offen'); setTimeout(() => { schliessen(false, true); prTuer(); }, STILL ? 0 : 480); });
    kameraZu(verfolgen, 0.7);
  }
  /* Waage: hinlaufen (antippen) oder draufgehen, dann zeigt die Karte den Spielstand. Drehen und Karte runterwischen gehen wie an einer Station. */
  let waageAktiv = false, waageGesperrt = false, waageZeit = 0, kreisSperre = null, kreisZeit = 0;
  // G19 (16.11., Vorgaben von 3D-Ablauf, Devin: „lass den Charakter viel natürlicher wirken“): Gehen 1,5 m/s, Joggen (Sprint, Weg zum Gerät) 2,6–2,8 m/s, Schritte aus dem zurückgelegten Weg,
  // Anlaufen und Anhalten weich, Drehen höchstens 265 °/s, im Stand Atmen und Gewichtsverlagerung
  let gangX = 0, gangZ = -1, gangVX = 0, gangVZ = 0, haltSperre = 0, drehT = 0, zugJetzt = 1, gehV = 0, gehVx = 0, gehVz = 0, gehDx = 0, gehDz = -1, vGlatt = 0, ankommt = false, gegenEingabe = false; const fussFest = { l: { an: false, x: 0, z: 0, dx: 0, dz: 0, ab: 0 }, r: { an: false, x: 0, z: 0, dx: 0, dz: 0, ab: 0 } }, fussZuletzt = { l: null, r: null }, fussAus = { l: null, r: null }; let fussAusT = 0, warLauf = false, standT = 0, standSchritt = null, standLetzt = null, warAktiv = false; const standAnker = { l: { an: false, x: 0, z: 0, h: 0 }, r: { an: false, x: 0, z: 0, h: 0 } }, fussWeltZuletzt = { l: null, r: null }; const GEH = 1.5, GEH_V = 2.2, JOGG_OBEN = 2.7, JOGG = 3.4 /* Stufe 2k (13.12.2026, Devin: „dass der Charakter noch schneller geht“): unten 3,4 statt 2,7 m/s (26 % schneller); oben auf der Galerie bleibt es bei 2,7 (JOGG_OBEN: Geländer, Sauna, Liegen, Tür). Davor: */ /* 30.11. (Stufe 2b, Devin: „ich würde sogar 50 % schneller machen. Oder, 35 wäre am besten“): 35 % schneller. GEH und GEH_V (Bezug für Schrittlänge und Armschwung) bleiben: Die Schritte werden länger statt nur schneller, so gleiten die Füße beim Anhalten, Wenden und in Kurven weniger (gemessen mit werkzeug/messe-fuss.js, im Bericht 2b). Davor: 27.11. (Strand-Gym Stufe 1): ruhiges Gehen 2 m/s statt Sprint 4 m/s; der Name bleibt, es ist das höchste Tempo */, FV = V(0, 0, 0), LEINE = 0.07; let selbstBewegt = false, kamWVor = null; /* Gang 3 (20.11.): selbstBewegt = in diesem Bild selbst gelaufen; kamWVor = Kamerawinkel im letzten Bild */ const armVers = { l: { v: 0, y: 0, s: 0 }, r: { v: 0, y: 0, s: 0 } }; let armK = 0, armVor = 1, armVX = 0, armVZ = 0, armFX = null, armFZ = 0;   // lockerer Gang (18.11.)   // kreis*: in den Kreis einer Station laufen startet sie (16.11.)
  function zurWaage() {
    if (!waage || modus === 'draussen' || waageAktiv || spiegelAktiv) return;
    tipp.classList.add('weg'); karte.classList.remove('offen'); orbit = null;
    stationen.forEach((x) => { x.schild.visible = true; });
    if (aktiv != null) frei(stationen[aktiv].start, stationen[aktiv].startH);
    modusSetzen('lauf');
    lauf(route(F, waage.pos), () => { zielH = WAAGE_W; warte = STILL ? 0 : LOOKL ? 0.34 : 0.22; nachWarte = statusZeigen; });
    kameraZu(verfolgen, 0.7);
  }
  function statusKarte() {   // Inhalt der Karte aus dem Spielstand: Level, Balken, Punkte, Serie, Einheiten, nächstes Ziel (alles Text, nichts Fremdes in die Seite)
    let st = null; try { st = status(); } catch (e) {}
    waageSchirmMalen(st); kInhalt.textContent = '';
    if (!st) { const pz0 = posChipsBauen(); kInhalt.append(el('h2', null, 'Dein Status'), el('p', 'raum-klein', 'Dein Spielstand ist gerade nicht da. Später nochmal versuchen.'), pz0[0], pz0[1]); posChipsFaerben(); return; }
    const kopf = el('div', 'raum-status-kopf'); kopf.append(el('b', null, 'Rang ' + st.level), el('span', null, st.titel));
    const balken = el('div', 'raum-status-balken'), fuell = el('i'); fuell.style.width = Math.round(klemme(+st.anteil || 0, 0, 1) * 100) + '%'; balken.append(fuell);
    const bis = el('p', 'raum-klein', st.naechstes ? 'Noch ' + st.naechstes.fehlt + (st.naechstes.fehlt === 1 ? ' Punkt' : ' Punkte') + ' bis Rang ' + st.naechstes.nr + ' · ' + st.naechstes.titel : 'Höchster Rang erreicht. Stark!');
    const werte = el('div', 'raum-status-werte');
    for (const [zahl, text] of [[st.punkte, 'Punkte'], [st.serieWochen, st.serieWochen === 1 ? 'Woche in Folge' : 'Wochen in Folge'], [st.einheiten, st.einheiten === 1 ? 'Einheit' : 'Einheiten']]) { const d = el('div'); d.append(el('b', null, String(zahl)), el('small', null, text)); werte.append(d); }
    kInhalt.append(kopf, balken, bis, werte); if (st.ziel) kInhalt.append(el('p', 'raum-klein raum-ziel', st.ziel));
    const pz = posChipsBauen(); kInhalt.append(pz[0], pz[1]); posChipsFaerben();   // Posen auf der Waage (Devin, 09.11.2026)
  }
  function statusZeigen() {
    if (!waage || waageAktiv) return;
    waageAktiv = true; waage.schild.visible = false;
    F.copy(waage.pos); H = zielH = WAAGE_W; posGrund = WAAGE_W; posAn = false; posMix = 0;
    const ws = waageSicht(halle, hochkant()), blick = V(ws.bahn.mitte.x, ws.bahn.mitte.y, ws.bahn.mitte.z);
    const bahn = { ...ws.bahn, mitte: blick, fov: sichtStation(), versatz: ws.senken, heben: 0, hebenZiel: 0 }, start = umlaufKamera(halle, bahn);
    kameraZu({ pos: V(start.x, start.y, start.z), blick, fov: start.fov || sichtStation() }, 1.3, () => {
      orbit = bahn; kNr.textContent = 'Dein Status'; kNr.dataset.station = ''; kName.textContent = 'Waage'; statusKarte();
      karte.classList.add('offen'); modusSetzen('station'); karteUnten(false, true);
    });
  }
  function statusZu() {
    posEnde(); karte.classList.remove('offen'); orbit = null; waageAktiv = false; waageGesperrt = true; waage.schild.visible = true;
    modusSetzen('gehen'); kameraZu(verfolgen, 1.0);
  }
  /* Posen (09.11.2026, Devin: „… wenn er auf der Waage ist, auch posen kann: Doppelbizeps, Rückenpose, Beinepose, Bauchmuskelpose und Most Muscular“): fünf Posen für die Waage und den Spiegel (ohne Ton).
     Eine Pose-Maschine für beide Orte: posWahl blendet weich in die Pose und dreht die Figur, wenn die Pose es braucht (Rücken), posEnde geht zurück ins Stehen. Am Spiegel wechselt es alle 3,4 s von selbst, bis man eine Pose antippt. */
  let posAn = false, posNr = 0, posAlt = 0, posT = 1, posMix = 0, posHalt = 0, posAuto = false, posGrund = 0, posChips = [], posName = null;
  /* 19.11.2026 (Devin: „wie die Profi-Bodybuilder posen … Side-Chest … wie du die Gelenke trackst … Olympia“): die acht klassischen Pflichtposen in der Reihenfolge auf der Bühne,
     Gelenk für Gelenk nach den Posing-Anleitungen (IFBB-Pflichtposen; StrengthLog „The 8 Mandatory Bodybuilding Poses“, Fitness Volt, bodybuilding.com „Posing like a pro“).
     Statt „Beine“ (keine Pflichtpose) jetzt Front Lat Spread und Side Triceps. Neu je Pose: ferse (Ferse hoch, Wade gespannt), fussRein (Fuß zur Mitte), kopfDreh/kopfNeig (Grad),
     hub (Schultern hoch, m), faust, flaeche (wohin die Handflächen zeigen), spann (Muskeln anspannen 0…1). Die Hände liegen jetzt im Rahmen des gedrehten Rumpfs (Side Chest, Side Triceps) */
  const POSEN = [   // hand: [links, rechts] je [zur Seite der Figur, hoch, nach vorn] ab dem Becken (im gedrehten Rumpf); pol: wohin die Ellbogen zeigen; neigung: Rumpf nach vorn in Grad
                    // (minus = Brust hoch, zurück); fuss: halbe Standbreite; fussVor: [links, rechts] Fuß nach vorn in m; tief: Becken tiefer in m; dreh: die Figur dreht sich (Bogenmaß; +π/2 =
                    // rechte Seite zum Spiegel); rumpfDreh: der Rumpf dreht sich (Grad, plus = nach links)
    // Oberarme waagerecht zur Seite, Fäuste auf Kopfhöhe, Handflächen zum Kopf; Brust hoch, Lat breit, Knie weich
    { name: 'Front Double Biceps', kurz: 'Bizeps vorn', hand: [[0.4, 0.78, 0.04], [-0.4, 0.78, 0.04]], pol: [[1, 0.25, -0.2], [-1, 0.25, -0.2]], flaeche: [[-1, -0.2, 0.15], [1, -0.2, 0.15]],
      neigung: -2, fuss: 0.2, fussVor: [0.04, 0], tief: 0.03, dreh: 0, rumpfDreh: 0, faust: true, spann: 1, hub: -0.01 },
    // Fäuste an der Taille knapp über der Hüfte, Ellbogen breit und nach vorn: der Lat geht auf; Schultern unten, leicht zum Spiegel geneigt
    { name: 'Front Lat Spread', kurz: 'Lat vorn', hand: [[0.17, 0.15, 0.03], [-0.17, 0.15, 0.03]], pol: [[1, 0, 0.45], [-1, 0, 0.45]], flaeche: [[-0.4, 0, -1], [0.4, 0, -1]],
      neigung: 4, fuss: 0.19, fussVor: [0, 0], tief: 0.02, dreh: 0, rumpfDreh: 0, faust: true, spann: 0.9, hub: -0.02 },
    // Rechte Seite zum Spiegel: vorderer (rechter) Arm 90° gebeugt quer vor dem Bauch, Faust zu; die linke Hand greift das rechte Handgelenk; Brust hoch, Rumpf zum Spiegel gedreht;
    // vorderes Bein gebeugt, Knie nach vorn zum hinteren Bein, Ferse hoch (Wade); hinteres Bein gerade; der Blick geht zum Spiegel
    { name: 'Side Chest', kurz: 'Side Chest', hand: [[-0.06, 0.28, 0.25], [0.03, 0.3, 0.22]], pol: [[1, -0.3, -0.2], [-1, -0.7, 0.1]], flaeche: [[0, 1, 0.2], [0.2, 1, -0.2]],
      neigung: -2, fuss: 0.14, fussVor: [-0.04, 0.1], fussRein: [0, 0.05], ferse: [0, 1], tief: 0.04, dreh: Math.PI / 2, rumpfDreh: -28, kopfDreh: -40, faust: true, spann: 1 },
    // Rücken zum Spiegel, Arme wie vorn; ein Fuß hinten auf dem Ballen (Wade), Oberkörper leicht zurück, Rückenstrecker angespannt
    { name: 'Back Double Biceps', kurz: 'Biz. hinten', hand: [[0.42, 0.78, 0], [-0.42, 0.78, 0]], pol: [[1, 0.3, -0.1], [-1, 0.3, -0.1]], flaeche: [[-1, -0.2, 0.1], [1, -0.2, 0.1]],
      neigung: -4, fuss: 0.2, fussVor: [0, -0.2], ferse: [0, 1], tief: 0.03, dreh: Math.PI, rumpfDreh: 0, faust: true, spann: 1 },
    // Rücken zum Spiegel, Fäuste an der Taille, Ellbogen breit und etwas nach vorn; ein Fuß hinten auf dem Ballen, oben leicht zurückgelehnt
    { name: 'Back Lat Spread', kurz: 'Lat hinten', hand: [[0.17, 0.15, 0], [-0.17, 0.15, 0]], pol: [[1, 0, 0.3], [-1, 0, 0.3]], flaeche: [[-0.4, 0, -1], [0.4, 0, -1]],
      neigung: -3, fuss: 0.19, fussVor: [0, -0.15], ferse: [0, 1], tief: 0.02, dreh: Math.PI, rumpfDreh: 0, faust: true, spann: 0.9 },
    // Linke Seite zum Spiegel: linker Arm gestreckt an der Seite, etwas nach hinten; die rechte Hand greift hinter dem Rücken das linke Handgelenk; Beine eng, vorderes Knie leicht gebeugt
    { name: 'Side Triceps', kurz: 'Trizeps', hand: [[0.21, -0.1, -0.08], [0.12, -0.05, -0.15]], pol: [[0.3, 0, -1], [-1, 0, -0.5]], flaeche: [[-0.4, 0, -1], [0, 0.3, 1]],
      neigung: -2, fuss: 0.12, fussVor: [0.12, -0.02], ferse: [0.5, 0], tief: 0.03, dreh: -Math.PI / 2, rumpfDreh: 20, kopfDreh: 40, faust: false, spann: 0.9 },
    // Hände hinter dem Kopf verschränkt, Ellbogen leicht nach vorn; Bauch angespannt (leicht eingerollt), ein Bein vor, Oberschenkel gespannt
    { name: 'Bauch und Beine', kurz: 'Bauch', hand: [[0.05, 0.72, -0.07], [-0.05, 0.72, -0.07]], pol: [[1, 0.2, 0.35], [-1, 0.2, 0.35]], flaeche: [[0, -0.3, 1], [0, -0.3, 1]],
      neigung: 10, fuss: 0.18, fussVor: [0.2, 0], ferse: [0.2, 0], tief: 0.03, dreh: 0, rumpfDreh: 0, kopfNeig: 6, faust: false, spann: 1 },
    // Crab: aus der Hüfte etwas vorgebeugt, Fäuste vor dem Bauch zusammen, Schultern rund nach vorn, Trapez hoch
    { name: 'Most Muscular', kurz: 'Most M.', hand: [[0.08, 0.3, 0.3], [-0.08, 0.3, 0.3]], pol: [[1, -0.1, 0.15], [-1, -0.1, 0.15]], flaeche: [[-0.6, 0.2, -1], [0.6, 0.2, -1]],
      neigung: 18, fuss: 0.21, fussVor: [0.1, 0], tief: 0.06, dreh: 0, rumpfDreh: 0, kopfNeig: 6, faust: true, spann: 1, hub: 0.04 }
  ];
  function posChipsFaerben() {
    posChips.forEach((b, i) => b.classList.toggle('jetzt', posAn && posNr === i));
    if (posName) posName.textContent = azT >= 0 || azGeplant ? 'Zieht das Shirt aus …' : posAn ? POSEN[posNr].name : 'Tippe eine Pose an.';
  }
  function posChipsBauen() {   // fünf Knöpfe und darunter der Name der Pose: antippen = diese Pose, dieselbe nochmal = zurück ins Stehen
    posChips = [];
    const reihe = el('div', 'raum-pose-reihe');
    POSEN.forEach((p, i) => {
      const b = el('button', 'raum-pose-chip'); b.type = 'button'; b.append(el('b', null, String(i + 1)), el('small', null, p.kurz));
      b.addEventListener('click', () => { if (posAn && posNr === i && !posAuto) posEnde(); else posWahl(i, false); });
      reihe.append(b); posChips.push(b);
    });
    posName = el('p', 'raum-pose-name');
    return [reihe, posName];
  }
  function posWahl(nr, auto) {
    if (azT >= 0 || azGeplant) { azWarte = [nr, auto]; return; }   // T-Shirt: die Pose kommt, sobald es aus ist
    if (posMix > 0.05) { posAlt = posNr; posNr = nr; posT = 0; } else { posAlt = posNr = nr; posT = 1; }   // aus dem Stehen: hineinblenden; aus einer Pose: hinüberblenden
    posAn = true; posAuto = !!auto; posHalt = 0; zielH = posGrund + POSEN[nr].dreh; posChipsFaerben();
  }
  function posEnde() { posAn = false; posAuto = false; zielH = posGrund; posChipsFaerben(); }
  // Fäuste zu (Posen mit faust): gelenke() setzt haelt nur über haltErkennen, das im Gym nicht läuft (19.11.2026)
  function mitFaust(g, pose) { if (pose.faust) for (const s of ['l', 'r']) if (pose.faust[s] && !g.haelt[s]) g.haelt[s] = 0.006; return g; }
  function posAnwenden(pose, dt) {   // liegt über dem Stehen: weich hinein und hinüber (jedes Bild gerufen, ohne Pose kostet es nichts)
    posMix += ((posAn ? 1 : 0) - posMix) * (STILL ? 1 : 1 - Math.exp(-dt * 3.2));
    if (!posAn && posMix < 0.002) { posMix = 0; return; }
    posT = Math.min(1, posT + dt / (STILL ? 0.01 : 0.75));
    if (posAn && posAuto && !STILL && modus === 'station') { posHalt += dt; if (posHalt > 3.4) posWahl((posNr + 1) % POSEN.length, true); }
    const u = glatt(posT), A = POSEN[posAlt], B = POSEN[posNr], w = posMix, mix = (a, b) => (a || 0) + ((b || 0) - (a || 0)) * u, paar = (n, i) => mix(A[n] && A[n][i], B[n] && B[n][i]);
    pose.becken.y -= mix(A.tief, B.tief) * w;   // zuerst das Becken: Alles Weitere rechnet ab dem Becken
    const vorn = V(Math.sin(H), 0, Math.cos(H)), links = V(Math.cos(H), 0, -Math.sin(H)), oben = V(0, 1, 0);
    // Hände und Ellbogen im Rahmen des gedrehten Rumpfs (19.11.2026): bei Side Chest und Side Triceps liegen sie so vor bzw. hinter dem Körper, wie er sich zum Spiegel dreht
    const dreh = mix(A.rumpfDreh, B.rumpfDreh) * w * Math.PI / 180, neig = mix(A.neigung, B.neigung) * w * Math.PI / 180;
    const vornR = vorn.clone().applyAxisAngle(oben, dreh), linksR = links.clone().applyAxisAngle(oben, dreh);
    const ort = (o) => pose.becken.clone().addScaledVector(linksR, o[0]).addScaledVector(oben, o[1]).addScaledVector(vornR, o[2]);
    const richt = (o) => linksR.clone().multiplyScalar(o[0]).addScaledVector(oben, o[1]).addScaledVector(vornR, o[2]);
    pose.hand.l = pose.hand.l.clone().lerp(ort(A.hand[0]).lerp(ort(B.hand[0]), u), w); pose.hand.r = pose.hand.r.clone().lerp(ort(A.hand[1]).lerp(ort(B.hand[1]), u), w);
    pose.ellbogenPol.l = pose.ellbogenPol.l.clone().lerp(richt(A.pol[0]).lerp(richt(B.pol[0]), u), w); pose.ellbogenPol.r = pose.ellbogenPol.r.clone().lerp(richt(A.pol[1]).lerp(richt(B.pol[1]), u), w);
    if (pose.handflaeche && (A.flaeche || B.flaeche)) for (const [s, i] of [['l', 0], ['r', 1]]) {   // Handflächen: zum Kopf (Bizeps), zur Hüfte (Lat), nach oben (Griff ums Handgelenk)
      const alt = pose.handflaeche[s].clone(), fa = A.flaeche ? richt(A.flaeche[i]).normalize() : alt, fb = B.flaeche ? richt(B.flaeche[i]).normalize() : alt;
      pose.handflaeche = Object.assign({}, pose.handflaeche, { [s]: alt.lerp(fa.clone().lerp(fb, u), w).normalize() });
    }
    const spreiz = (mix(A.fuss, B.fuss) - 0.11) * w;
    pose.fuss.l = pose.fuss.l.clone().addScaledVector(links, spreiz - paar('fussRein', 0) * w).addScaledVector(vorn, paar('fussVor', 0) * w);
    pose.fuss.r = pose.fuss.r.clone().addScaledVector(links, -spreiz + paar('fussRein', 1) * w).addScaledVector(vorn, paar('fussVor', 1) * w);
    for (const [s, i] of [['l', 0], ['r', 1]]) {   // Ferse hoch: der Fuß steht auf dem Ballen, die Wade spannt (Side Chest vorn, Rückenposen hinten)
      const f = paar('ferse', i) * w; if (f < 0.001) continue;
      pose.fuss[s].y += 0.05 * f;
      if (pose.fussRicht) pose.fussRicht = Object.assign({}, pose.fussRicht, { [s]: pose.fussRicht[s].clone().normalize().lerp(vorn.clone().add(V(0, -0.75, 0)).normalize(), f) });
      pose.zehen = Object.assign({}, pose.zehen, { [s]: ((pose.zehen && pose.zehen[s]) || 0) + 38 * f });
    }
    pose.rumpf.basis = pose.rumpf.basis.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), dreh)).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), neig));
    const kd = mix(A.kopfDreh, B.kopfDreh) * w, kn = mix(A.kopfNeig, B.kopfNeig) * w;   // Blick zum Spiegel (Seitposen), Kopf leicht gesenkt (Bauch, Most Muscular)
    if (kd || kn) pose.kopf = Object.assign({}, pose.kopf, { dreh: ((pose.kopf && pose.kopf.dreh) || 0) + kd, neigung: ((pose.kopf && pose.kopf.neigung) || 0) + kn });
    const hub = mix(A.hub, B.hub) * w; if (hub) pose.schulterHub = (pose.schulterHub || 0) + hub;
    if (mix(A.faust ? 1 : 0, B.faust ? 1 : 0) * w > 0.5) pose.faust = { l: true, r: true };
    const sp = mix(A.spann, B.spann) * w; if (sp > (pose.spann || 0)) pose.spann = sp;
  }

  /* T-Shirt ausziehen am Spiegel (Stufe 3 B): Die Bewegung rechnet figur.js (ausziehPose, reine Rechnung der Zeit), den Stoff zeigt figur-modell.js (shirtAus, nur diese Figur).
     Ablauf: Kamera kommt an, dann 3,4 s Ausziehen, dann die Posen wie bisher. Weggehen: Die Arme blenden weich aus, das Shirt ist in 0,5 s wieder an (Rolllinie von den Schultern zum Saum),
     das Bündel ist dann gleich weg. Bei „Bewegung reduzieren“ keine Bewegung: Das Shirt ist gleich aus bzw. gleich wieder an. Frauen behalten ihr Oberteil, „oben ohne“ hat nichts zu tun.
     azT: Zeit seit dem Start (−1 = läuft nicht), azGeplant: startet, sobald die Kamera da ist, azW: Anteil der Bewegung (blendet beim Abbrechen aus), azLetzt: Zeit beim Abbrechen,
     azStoff: Stoff fürs nächste Bild (null = Shirt an), azAn: Zeit beim Wiederanziehen (−1 = nicht), azAnVon: Rolllinie zu Beginn, azWarte: [Pose, auto] danach, azErst: Vorwärmen beenden */
  let azT = -1, azGeplant = false, azW = 0, azLetzt = null, azStoff = null, azAn = -1, azAnVon = 1.645, azWarte = null, azErst = true, azHalt = null;   // azHalt: nur Prüfseite (Zeit festhalten für Bilder)
  const azHatShirt = () => !!(a.figur && a.figur.kleidungBereit && a.figur.shirtAus && M.ausziehPose && !a.figur.frau && (!a.figur.kleidungArt || a.figur.kleidungArt.oben !== 'ohne'));
  function azBild(pose, dt) {   // nach posAnwenden: legt die Ausziehbewegung über die Pose (beim Abbrechen weich hinaus)
    if (azT >= 0) azT = azHalt != null ? azHalt : azT + dt; else azW = Math.max(0, azW - dt / 0.35);
    const t = azT >= 0 ? azT : azLetzt;
    if (t == null || azW <= 0) { azW = 0; azLetzt = null; return; }
    const r = M.ausziehPose(pose, t, { H }), w = glatt(azW), q = r.pose, mv = (x, y) => x.clone().lerp(y, w);
    if (azT >= 0) azStoff = r.stoff;
    pose.hand = { l: mv(pose.hand.l, q.hand.l), r: mv(pose.hand.r, q.hand.r) };
    pose.ellbogenPol = { l: mv(pose.ellbogenPol.l, q.ellbogenPol.l).normalize(), r: mv(pose.ellbogenPol.r, q.ellbogenPol.r).normalize() };
    if (pose.handflaeche && q.handflaeche) pose.handflaeche = { l: mv(pose.handflaeche.l, q.handflaeche.l).normalize(), r: mv(pose.handflaeche.r, q.handflaeche.r).normalize() };
    if (pose.rumpf && pose.rumpf.basis && q.rumpf && q.rumpf.basis) pose.rumpf = Object.assign({}, pose.rumpf, { basis: pose.rumpf.basis.clone().slerp(q.rumpf.basis, w) });
    const kn = ((q.kopf && q.kopf.neigung) || 0) - ((pose.kopf && pose.kopf.neigung) || 0); if (kn) pose.kopf = Object.assign({}, pose.kopf, { neigung: ((pose.kopf && pose.kopf.neigung) || 0) + kn * w });
    pose.schulterHub = (pose.schulterHub || 0) + ((q.schulterHub || 0) - (pose.schulterHub || 0)) * w;
    if (w > 0.5 && q.faust) pose.faust = q.faust;
    if (azT >= 0 && r.stoff.fertig) { azT = -1; azW = 0; azLetzt = null; const nw = azWarte || [0, true]; azWarte = null; posWahl(nw[0], nw[1]); }
  }
  function azStoffBild(g, dt) {   // nach figur.stelle: Stoff und Bündel auf die Figur
    if (azErst) { azErst = false; if (!azStoff) a.figur.shirtAus(null); }
    if (azAn >= 0) {   // wieder an: in 0,5 s von den Schultern zum Saum; das Bündel ist gleich weg (es hängt an der Figur, und die Halle läuft beim Weggehen unter ihr weg)
      azAn += dt; const u = glatt(Math.min(1, azAn / 0.5));
      if (azAn >= 0.5 || azAnVon < 0) { azAn = -1; azStoff = null; a.figur.shirtAus(null); return; }
      a.figur.shirtAus({ roll: azAnVon + (0.955 - azAnVon) * u, wulst: 0, kopf: (azStoff ? azStoff.kopf || 0 : 0) * (1 - u), buendel: null }, g);
      return;
    }
    if (azStoff) a.figur.shirtAus(azStoff, g);
  }
  if (test && typeof window !== 'undefined') window.dkShirt = (t) => { if (t !== undefined) azHalt = t; return { t: azT, an: azAn, geplant: azGeplant, w: azW, stoff: azStoff ? { roll: azStoff.roll, kopf: azStoff.kopf, buendel: !!azStoff.buendel } : null, spiegel: spiegelAktiv, frau: !!(a.figur && a.figur.frau), hatShirt: azHatShirt() }; };   // nur Prüfseite
  function azWeg() {   // vom Spiegel weg: Ausziehen abbrechen (die Arme blenden aus), Shirt wieder an
    if (azT >= 0) { azLetzt = azT; azT = -1; }
    azGeplant = false; azWarte = null;
    if (!azStoff) return;
    if (STILL) { azStoff = null; a.figur.shirtAus(null); return; }
    azAnVon = Math.min(1.645, azStoff.roll > 0 ? azStoff.roll : -1); azAn = 0;
  }

  /* Spiegel (09.11.2026): hinlaufen (antippen) oder daraufgehen, dann dreht sich die Figur zum Spiegel und zeigt der Reihe nach die fünf Posen; Drehen und Karte runterwischen gehen wie an der Waage */
  let spiegelAktiv = false, spiegelGesperrt = false, spiegelZeit = 0;
  function zumSpiegel() {
    if (modus === 'draussen' || waageAktiv || spiegelAktiv) return;
    tipp.classList.add('weg'); karte.classList.remove('offen'); orbit = null;
    stationen.forEach((x) => { x.schild.visible = true; });
    if (aktiv != null) frei(stationen[aktiv].start, stationen[aktiv].startH);
    modusSetzen('lauf');
    lauf(route(F, spiegel.pos), () => { zielH = SPIEGEL_W; warte = STILL ? 0 : LOOKL ? 0.34 : 0.22; nachWarte = spiegelStart; });
    kameraZu(verfolgen, 0.7);
  }
  function spiegelKarte() {
    kInhalt.textContent = '';
    const pz = posChipsBauen(), weiterB = el('button', 'raum-pose-weiter', 'Nächste Pose'); weiterB.type = 'button'; weiterB.addEventListener('click', () => posWahl((posNr + 1) % POSEN.length, false));
    kInhalt.append(el('p', 'raum-klein', 'Dreh die Kamera mit dem Finger, dann siehst du dich von allen Seiten.'), pz[0], pz[1], weiterB); posChipsFaerben();
  }
  function spiegelStart() {
    if (spiegelAktiv) return;
    spiegelAktiv = true; spiegel.schild.visible = false;
    F.copy(spiegel.pos); H = zielH = SPIEGEL_W; posGrund = SPIEGEL_W; posAn = false; posMix = 0;
    if (azAn >= 0) { azAn = -1; azStoff = null; a.figur.shirtAus(null); }   // kam die Figur gleich zurück, während das Shirt wieder anging
    if (azHatShirt() && !azStoff) { if (STILL) { azStoff = M.ausziehEnde({ H: SPIEGEL_W }); posWahl(0, true); } else { azGeplant = true; azWarte = [0, true]; } }
    else posWahl(0, true);
    const ss = spiegelSicht(halle, hochkant()), blick = V(ss.bahn.mitte.x, ss.bahn.mitte.y, ss.bahn.mitte.z);
    const bahn = { ...ss.bahn, mitte: blick, fov: sichtStation(), versatz: ss.senken, heben: 0, hebenZiel: 0 }, start = umlaufKamera(halle, bahn);
    kameraZu({ pos: V(start.x, start.y, start.z), blick, fov: start.fov || sichtStation() }, 1.3, () => {
      orbit = bahn; kNr.textContent = 'Spiegel'; kNr.dataset.station = ''; kName.textContent = 'Posen';
      if (azGeplant) { azGeplant = false; azT = 0; azW = 1; azLetzt = null; }   // T-Shirt: jetzt, wo die Kamera da ist
      spiegelKarte();
      karte.classList.add('offen'); modusSetzen('station'); karteUnten(false, true);
    });
  }
  function spiegelZu() {
    azWeg(); posEnde(); karte.classList.remove('offen'); orbit = null; spiegelAktiv = false; spiegelGesperrt = true; spiegel.schild.visible = true;
    modusSetzen('gehen'); kameraZu(verfolgen, 1.0);
  }
  kZurueck.addEventListener('click', () => (waageAktiv ? statusZu() : spiegelAktiv ? spiegelZu() : zurueckZurKarte(false)));

  /* Karte runter- und hochwischen (07.11.2026): am Griff oder an der Kopfzeile ziehen. Unten bleibt nur die Kopfzeile mit dem Namen der Übung,
     die Kamera holt die Figur in die Mitte, drehen geht weiter. Hochwischen oder die Leiste antippen holt die Karte zurück. */
  function karteUnten(unten, sofort) {
    karte.classList.toggle('unten', !!unten);
    karte.style.setProperty('--raum-blick', Math.round(kKopf.offsetTop + kKopf.offsetHeight + 4) + 'px');
    if (sofort) { karte.classList.add('zieht'); void karte.offsetWidth; karte.classList.remove('zieht'); }
    kGriff.setAttribute('aria-expanded', unten ? 'false' : 'true');
    kGriff.setAttribute('aria-label', unten ? 'Karte hochholen' : 'Karte nach unten schieben');
    if (orbit) { orbit.hebenZiel = unten ? orbit.versatz * 0.85 : 0; if (sofort) orbit.heben = orbit.hebenZiel; }
  }
  const zug = { id: null, y0: 0, start: 0, hub: 0, bewegt: false, griff: false, v: 0, ly: 0, lt: 0 };
  karte.addEventListener('pointerdown', (e) => {
    if (zug.id != null || !karte.classList.contains('offen') || (e.pointerType === 'mouse' && e.button > 0)) return;
    const unten = karte.classList.contains('unten');
    if (e.target.closest('.raum-zurueck') || (!unten && !e.target.closest('.raum-griff, .raum-karte-kopf'))) return;   // offen: nur am Griff und an der Kopfzeile
    const blickH = unten ? parseFloat(karte.style.getPropertyValue('--raum-blick')) || 64 : kKopf.offsetTop + kKopf.offsetHeight + 4;
    zug.id = e.pointerId; zug.y0 = zug.ly = e.clientY; zug.lt = e.timeStamp; zug.hub = Math.max(0, karte.offsetHeight - blickH);   // Zeit des Fingers selbst: stimmt auch, wenn das Gym gerade viel rechnet
    zug.start = unten ? zug.hub : 0; zug.bewegt = false; zug.griff = !!e.target.closest('.raum-griff'); zug.v = 0;
    try { karte.setPointerCapture(e.pointerId); } catch (x) {}
  });
  karte.addEventListener('pointermove', (e) => {
    if (e.pointerId !== zug.id) return;
    const dy = e.clientY - zug.y0, t = e.timeStamp;
    if (!zug.bewegt) { if (Math.abs(dy) < 6) return; zug.bewegt = true; karte.classList.add('zieht'); }
    let y = zug.start + dy;
    if (y < 0) y = -Math.min(22, Math.sqrt(-y) * 3); else if (y > zug.hub) y = zug.hub + Math.min(22, Math.sqrt(y - zug.hub) * 3);   // an den Enden federt sie nur ein bisschen
    karte.style.transform = 'translate3d(0, ' + y.toFixed(1) + 'px, 0)';
    zug.v = (e.clientY - zug.ly) / Math.max(1, t - zug.lt); zug.ly = e.clientY; zug.lt = t;
    if (orbit) orbit.hebenZiel = orbit.versatz * 0.85 * klemme(y / Math.max(1, zug.hub), 0, 1);   // die Kamera geht beim Ziehen mit
  });
  const zugEnde = (e) => {
    if (e.pointerId !== zug.id) return;
    zug.id = null;
    const warUnten = karte.classList.contains('unten'), dy = e.clientY - zug.y0;
    karte.style.transform = ''; karte.classList.remove('zieht');
    if (!zug.bewegt) { if (e.type === 'pointerup' && (warUnten || zug.griff)) karteUnten(!warUnten); else if (orbit) orbit.hebenZiel = warUnten ? orbit.versatz * 0.85 : 0; return; }
    const weit = Math.abs(dy) > zug.hub * 0.25, schnell = Math.abs(zug.v) > 0.4;
    karteUnten(warUnten ? !(dy < 0 && (weit || (schnell && zug.v < 0))) : (dy > 0 && (weit || (schnell && zug.v > 0))));
  };
  karte.addEventListener('pointerup', zugEnde); karte.addEventListener('pointercancel', zugEnde);
  kGriff.addEventListener('click', (e) => { if (e.detail === 0) karteUnten(!karte.classList.contains('unten')); });   // Tastatur (Enter, Leertaste); Finger und Maus laufen über pointerup

  function rausgehen() {
    if (!pr && !umsehen && offeneZahl()) { sag('Noch offen: ' + stationen.filter((s) => !s.fertig).map((s) => s.u.name).join(', ')); return; }
    karte.classList.remove('offen');
    if (pr && LOOKL) { if (aktiv != null) frei(stationen[aktiv].start, stationen[aktiv].startH); zeigeEnde(); return; }   // PR-Raum: direkt zurück ins Gym, ohne Weg zur Tür (16.11.)
    if (aktiv != null) frei(stationen[aktiv].start, stationen[aktiv].startH);
    modusSetzen('draussen');
    lauf([...route(F, V(0, 0, zEnde + 1.6)), V(0, 0, zEnde - 7)], null);
    kameraZu(verfolgen, 0.8);
    const warteBisTuer = () => {
      if (!offen) return;
      if (F.z > zEnde + 1.2 && gang) { setTimeout(warteBisTuer, 120); return; }
      kameraZu({ pos: V(0, 3.4, zEnde + 5.2), blick: V(0, 1.2, zEnde - 14), fov: sichtOben() }, 1.8);
      setTimeout(zeigeEnde, STILL ? 0 : 1800);
    };
    warteBisTuer();
  }
  function zeigeEnde() {
    if (!offen) return;
    ende.classList.add('offen');   // Blende, danach zeigt die App die Zusammenfassung (Zeiten, Gewichte, an Devin schicken)
    setTimeout(() => schliessen(true), STILL ? 0 : 950);
  }
  let sagUhr = null;
  function sag(t) { meldung.textContent = t; meldung.classList.add('offen'); clearTimeout(sagUhr); sagUhr = setTimeout(() => meldung.classList.remove('offen'), 3200); }
  /* 27.11.2026 (Strand-Gym Stufe 1, Devin: „es soll kein System reingehen, dass du da einfach draufklicken kannst und da drauf gehst. Soll schon ein bisschen laufen, aber nicht zu viel laufen“):
     Im Gym läuft man selbst (Knüppel oder WASD). Antippen und der große Knopf bringen die Figur nicht mehr von selbst irgendwohin: Der Knopf zeigt den Weg (die Kamera dreht zur nächsten Übung,
     die Striche am Boden führen hin). Nur ganz nah dran (am Gerät, an der Waage, am Spiegel, an der Tür) geht sie das letzte Stück selbst. Bei „Bewegung reduzieren“ bleibt der direkte Weg wie bisher. */
  function wegZeigen(ziel, name) {
    if (modus !== 'gehen' || aktiv != null) return;
    kamDreh = Math.atan2(F.x - ziel.x, F.z - ziel.z); kamNickZiel = 0;   // die Kamera kommt hinter die Figur, der Blick geht zum Ziel (die Figur dreht im Stand mit)
    tipp.classList.add('weg'); pop('Lauf hin', name);
  }
  weiter.addEventListener('click', () => {
    if (naheTuer) return zurPrTuer(LOOKL);
    if (umsehen) { if (freiZeigen()) zurStation(nahe); else schliessen(false); return; }
    const n = nahe != null && !stationen[nahe].fertig ? nahe : naechste();
    if (n == null) { if (pr || !SELBST || naheZiel) rausgehen(); else wegZeigen(V(0, 0, zEnde + 0.2), 'Zur Tür'); }
    else if (n === nahe || !LIVE) zurStation(n);
    else if (SELBST) wegZeigen(stationen[n].start, stationen[n].u.name);
    else direktZur(n);
  });

  /* ---------- Antippen, Wischen, Knüppel ---------- */
  const strahl = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function einstiegUeberspringen() {   // Antippen im Einstieg: gleich hinein, die Tür steht offen
    if (!einstiegLaeuft) return;
    einstiegLaeuft = false; gang = null; nachWarte = null; warte = 0; kamFlug = null; tuerSicht = false; reachZiel = 0; reach = 0; tuerEinZiel = 1; tuerEin = 1;
    F.set(0, 0, zStart); H = zielH = Math.PI; if (STRAFE) kamW = 0; modusSetzen('gehen'); kameraZu(verfolgen, STILL ? 0.01 : 0.7, null);
  }
  function angetippt(cx, cy) {
    if (modus === 'draussen' && einstiegLaeuft) { einstiegUeberspringen(); return; }
    if (modus === 'draussen' || modus === 'station') return;
    const r = bild.getBoundingClientRect();
    ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    strahl.setFromCamera(ndc, a.kamera);
    const o = raum.worldToLocal(strahl.ray.origin.clone()), d = strahl.ray.direction.clone().applyAxisAngle(Y, hallenWinkel);
    // Boden- oder Gerätetreffer: nächste Station unter dem Finger
    // 18.11. nachts: Es zählt das Ziel, dessen Mitte dem Finger am nächsten ist (gemessen am Strahl zwischen 3,6 m Höhe und Boden, nicht direkt an der Kamera).
    // Vorher zählte das erste, dessen unsichtbarer Kreis der Strahl traf: Stand die Kamera an der PR-Tür, ging jedes Antippen zur Tür, und ein Tipp vor ein Gerät zählte auch unter dem Boden.
    let beste = null, bw = 1e9;
    const A = d.x * d.x + d.z * d.z, tBoden = d.y < -1e-6 ? -o.y / d.y : 60, tDach = d.y < -1e-6 && o.y > 3.6 ? (3.6 - o.y) / d.y : 0;
    if (A > 1e-9) for (const s of [...stationen, ...(waage ? [waage] : []), ...(prT ? [prT] : []), spiegel, ...(treppeZiel ? [treppeZiel] : [])]) {   // Stufe 2c: auch die Treppe
      const fx = o.x - s.pos.x, fz = o.z - s.pos.z, t = Math.min(tBoden, Math.max(0.8, tDach, -(fx * d.x + fz * d.z) / A)), ab = Math.hypot(fx + d.x * t, fz + d.z * t);
      const r = s.r || STATION_R;   // der goldene Kreis am Boden und das Gerät darüber
      if (ab < r && ab / r < bw) { bw = ab / r; beste = s; }
    }
    if (A > 1e-9 && Math.abs(d.y) > 1e-6 && saunaZiele) for (const s of saunaZiele) {   // Stufe 2d: Bank und Liege auf der Galerie (Strahl in ihrer Höhe, auch von unten hinauf)
      const tS = (o.y - s.y) / -d.y, ab = Math.hypot(o.x + d.x * tS - s.pos.x, o.z + d.z * tS - s.pos.z);
      const rS = Math.max(s.r, 0.06 * tS);   // aus der Ferne größer (sonst ist die Bank von unten nur ein paar Bildpunkte groß)
      if (tS > 0.5 && ab < rS && (!beste || !beste.istSauna || ab / rS < bw)) { bw = ab / rS; beste = s; }   // Vorrang vor allen anderen Zielen: nur Bank und Liege werden in ihrer echten Höhe geprüft (die anderen grob entlang des Strahls)
    }
    letzterTipp = beste ? (beste.istSauna ? 'sauna ' + beste.istSauna : beste.istTreppe ? 'treppe' : beste.istSpiegel ? 'spiegel' : beste.istWaage ? 'waage' : beste.istTuer ? 'tuer' : 'station ' + (beste.i + 1)) + ' ' + bw.toFixed(2) : 'nichts';
    // 27.11. (Strand-Gym Stufe 1): Antippen zeigt nur noch den Weg (Kamera dreht hin, der Name erscheint). Steht die Figur schon dort (2,6 m), geht sie das letzte Stück selbst
    const nahBei = (s) => s.istTreppe || s.istSauna || Math.hypot(F.x - s.pos.x, F.z - s.pos.z) < 2.6, nameVon = (s) => (s.istSauna ? (s.istSauna === 'sitzen' ? 'Sauna' : 'Liege') : s.istTreppe ? 'Treppe' : s.istSpiegel ? 'Spiegel' : s.istWaage ? 'Waage' : s.istTuer ? 'PR-Raum' : s.u.name);
    if (beste && SELBST && !nahBei(beste)) return wegZeigen(beste.start || beste.pos, nameVon(beste));
    if (beste) return beste.istSauna ? zurSauna(beste.istSauna, beste.nr || 0) : beste.istTreppe ? zurTreppe() : beste.istSpiegel ? zumSpiegel() : beste.istWaage ? zurWaage() : beste.istTuer ? zurPrTuer() : zurStation(beste.i);
    if (d.x < -1e-6) {   // die Spiegelwand selbst antippen
      const ts = (spiegelXWand - o.x) / d.x, ys = o.y + d.y * ts, zs = o.z + d.z * ts;
      if (ts > 0 && ys > 0.4 && ys < 3.6 && Math.abs(zs - SP.z) < SP.laenge / 2 + 0.2) return SELBST && !nahBei(spiegel) ? wegZeigen(spiegel.pos, 'Spiegel') : zumSpiegel();
    }
    if (d.y >= -0.01) return;
    const t = -o.y / d.y, x = o.x + d.x * t, z = o.z + d.z * t;
    if (Math.abs(x) < TUER_B && z < zEnde + 3.6) return SELBST && !pr && !naheZiel ? (offeneZahl() && !umsehen ? rausgehen() : wegZeigen(V(0, 0, zEnde + 0.2), 'Zur Tür')) : rausgehen();
    // 17.11.2026 nachts (Devin: „manchmal läuft er einfach weg von mir, läuft ohne, dass ich irgendwas mache“): Boden antippen schickt die Figur nicht mehr los.
    // Laufen geht nur noch mit dem Knüppel oder WASD (wie im Spiel); Gerät, Waage, Spiegel und Tür antippen bringen die Figur weiter hin.
  }
  const FEIN_ZEIGER = matchMedia('(pointer: fine)').matches;
  // 17.11.2026 nachts (Devin: „wie Fortnite … mit der Maus dich drehen … auf dem Handy einen Joystick und den anderen kannst du dich mit dem Finger einfach drehen“): Ziehen über das Bild dreht wieder.
  // Beim Gehen: Blickrichtung und Figur drehen sich (sie schaut immer dorthin, wohin du siehst). An der Übung: rundum drehen (360°), zwei Finger oder Mausrad zoomen.
  const OHNE_HAND = false, STRAFE = LOOKL;   // STRAFE: W/Knüppel nach oben = vor, S = zurück, A/D = Seitschritte; die Figur dreht nur mit dem Blick
  const finger = { id: null, x: 0, y: 0, sx: 0, sy: 0, zeit: 0, weit: false };
  const zeiger = new Map(); let pinch = null;   // alle Finger auf dem Bild: zwei Finger zoomen (an der Übung, an der Waage und am Spiegel rückt die Kamera heran, beim Gehen ändert sich die Höhe wie beim Ziehen nach oben und unten)
  // Faktor auf den Radius der Bahn (orbit.r0 = der Radius zu Beginn). An der Übung so nah, wie es orbit.rNah erlaubt (die Bewegung passt noch ins Bild, mindestens 0,6 m), an Waage und
  // Spiegel 1 m. Bis 19.11.2026 nie näher als 1,5 m und immer zur Mitte: dort tat sich beim Zoomen kaum etwas (Devin: „geht einfach gar nicht“)
  const ZOOM_MIN = 0.12, ZOOM_MAX = 1.25, ZOOM_NAH = 1.0;
  const zoomSetzen = (z) => { if (orbit.r0 == null) orbit.r0 = orbit.r; orbit.r = Math.max(orbit.r0 * klemme(z, ZOOM_MIN, ZOOM_MAX), Math.min(orbit.r0, orbit.rNah || ZOOM_NAH)); };
  const pinchStart = () => {
    const p = [...zeiger.entries()]; if (OHNE_HAND) { finger.weit = true; return; } if (p.length !== 2 || !((modus === 'station' && orbit) || modus === 'gehen' || modus === 'lauf')) return;
    const d = Math.hypot(p[0][1].x - p[1][1].x, p[0][1].y - p[1][1].y); if (d < 20) return;
    finger.weit = true; tipp.classList.add('weg');
    pinch = { a: p[0][0], b: p[1][0], d0: d, z0: modus === 'station' && orbit ? (orbit.r0 == null ? 1 : orbit.r / orbit.r0) : kamZ };
  };
  /* Stufe 2k (13.12.2026): freier Knüppel. Wer am Handy links unten irgendwo auf das Bild tippt und zieht, bekommt den Knüppel genau unter den Daumen (Mitte = Aufsetzpunkt), statt ihn treffen zu müssen.
     Ein kurzer Tipp ohne Ziehen bleibt ein Tipp (Station, Wand, Treppe antippen). Der zweite Daumen sieht sich gleichzeitig um: Der Knüppel-Finger zählt nicht zu den Fingern fürs Umsehen und Zoomen. */
  const blickFinger = () => Math.max(0.0065, 3.9 / Math.max(280, bild.clientWidth || 390)), STICK_TOT = 0.14, knFrei = { id: null, sx: 0, sy: 0, zeit: 0, weit: false };
  const stickWert = (x, y) => {   // Ausschlag −1 … 1 mit totem Bereich in der Mitte (kein Zittern, wenn der Daumen ruht); über den Rand gezogen bleibt er am Rand
    const l = Math.hypot(x, y); sprint = l > 1.12; if (l < STICK_TOT) return [0, 0, x, y];   // der Knopf folgt dem Daumen auch im toten Bereich
    const k = Math.min(1, l) / l, s = (Math.min(1, l) - STICK_TOT) / (1 - STICK_TOT) / Math.min(1, l);
    return [x * k * s, y * k * s, x * k, y * k];   // [gehX, gehY, Knopf x, Knopf y]
  };
  const freiZone = (e) => { const r = bild.getBoundingClientRect(); return e.pointerType === 'touch' && (LIVE || PRK) && (modus === 'gehen' || modus === 'lauf') && stickId == null && knFrei.id == null && stick.offsetParent !== null && e.clientX - r.left < r.width * 0.46 && e.clientY - r.top > r.height * 0.42; };
  const freiSetzen = (e) => {
    const gr = 45, [gx, gy, kx, ky] = stickWert((e.clientX - knFrei.sx) / gr, (e.clientY - knFrei.sy) / gr);
    if (!stick.classList.contains('frei')) {   // den Ring unter den Daumen legen (im Bild bleiben)
      stick.style.transform = ''; const h = stick.getBoundingClientRect(), w = bild.getBoundingClientRect(), ox = klemme(knFrei.sx, w.left + 64, w.right - 64), oy = klemme(knFrei.sy, w.top + 64, w.bottom - 64);
      knFrei.sx = ox; knFrei.sy = oy; stick.classList.add('frei', 'an'); stick.style.transform = 'translate(' + Math.round(ox - h.left - h.width / 2) + 'px,' + Math.round(oy - h.top - h.height / 2) + 'px)';
      if (selbstGehen()) gang = null; tipp.classList.add('weg'); if (livePlan && livePlan.zuklappen) livePlan.zuklappen();
    }
    gehX = gx; gehY = gy; stickK.style.transform = 'translate(' + kx * gr + 'px,' + ky * gr + 'px)';
  };
  const freiLos = (e, tippen) => {
    const war = knFrei.weit; knFrei.id = null; knFrei.weit = false;
    if (war) { gehX = gehY = 0; sprint = false; stickK.style.transform = ''; stick.classList.remove('an', 'frei'); stick.style.transform = ''; }
    else if (tippen && performance.now() - knFrei.zeit < 450) angetippt(e.clientX, e.clientY);
  };
  bild.addEventListener('pointerdown', (e) => {
    if (freiZone(e)) { knFrei.id = e.pointerId; knFrei.sx = e.clientX; knFrei.sy = e.clientY; knFrei.zeit = performance.now(); knFrei.weit = false; try { bild.setPointerCapture(e.pointerId); } catch (x) {} return; }
    zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (finger.id != null) { if (!pinch && zeiger.size === 2) { pinchStart(); try { bild.setPointerCapture(e.pointerId); } catch (x) {} } return; }
    finger.id = e.pointerId; finger.x = finger.sx = e.clientX; finger.y = finger.sy = e.clientY; finger.zeit = performance.now(); finger.weit = false; try { bild.setPointerCapture(e.pointerId); } catch (x) {}
  });
  bild.addEventListener('pointermove', (e) => {
    if (e.pointerId === knFrei.id) { if (!knFrei.weit && Math.hypot(e.clientX - knFrei.sx, e.clientY - knFrei.sy) > 8) knFrei.weit = true; if (knFrei.weit) freiSetzen(e); return; }   // Stufe 2k: freier Knüppel
    if (zeiger.has(e.pointerId)) zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch) {   // zwei Finger: auseinander = hineinzoomen, zusammen = herauszoomen
      if (e.pointerId === finger.id) { finger.x = e.clientX; finger.y = e.clientY; }
      const a = zeiger.get(pinch.a), b = zeiger.get(pinch.b); if (!a || !b) return;
      const f = pinch.d0 / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));
      if (modus === 'station' && orbit) zoomSetzen(pinch.z0 * f); else kamZ = klemme(pinch.z0 * f, 0.55, 2.3);
      return;
    }
    if (e.pointerId !== finger.id) return;
    const dx = e.clientX - finger.x, dy = e.clientY - finger.y; finger.x = e.clientX; finger.y = e.clientY;
    if (Math.hypot(e.clientX - finger.sx, e.clientY - finger.sy) > 8) finger.weit = true;
    if (!finger.weit || OHNE_HAND) return;
    if (modus === 'station' && orbit) { orbitZiel = null; orbit.w -= dx * 0.008; orbit.y = klemme(orbit.y - dy * 0.008, ORBIT_Y_MIN, ORBIT_Y_MAX); }
    else if (modus === 'gehen' || modus === 'lauf') {   // Live-Gym: ziehen = umsehen und drehen (wie im Spiel: Finger oder Maus nach rechts = nach rechts drehen, nach oben = nach oben sehen); Zoom mit Mausrad oder zwei Fingern
      const maus = e.pointerType === 'mouse';
      kamHand = performance.now(); kamDreh = null; kamW -= dx * (maus ? 0.005 : blickFinger());   // Stufe 2k: am Handy nach der Breite des Bildes (vorher fest 0,0065 rad je Bildpunkt): ein Wisch über 85 % der Breite dreht 190°, einmal umdrehen
      if (LIVE || PRK) kamNick = klemme(kamNick - dy * (maus ? 0.003 : 0.005), -0.6, 1); else kamZ = klemme(kamZ + dy * 0.004, 0.55, 2.3);   // PR-Raum (29.11.): nach oben und unten sehen wie in der Halle (vorher zoomte es)
      tipp.classList.add('weg');
    }
  });
  bild.addEventListener('contextmenu', (e) => e.preventDefault());   // rechte Maustaste ziehen dreht auch
  const loslassen = (e) => {
    if (e.pointerId === knFrei.id) return freiLos(e, e.type === 'pointerup');   // Stufe 2k: freier Knüppel (kurzer Tipp bleibt ein Tipp)
    zeiger.delete(e.pointerId);
    if (pinch && (e.pointerId === pinch.a || e.pointerId === pinch.b)) { pinch = null; finger.weit = true; }   // nach dem Zoomen kein Antippen
    if (e.pointerId !== finger.id) return; finger.id = null;
    if (!finger.weit && performance.now() - finger.zeit < 450 && e.type === 'pointerup') angetippt(e.clientX, e.clientY);
  };
  bild.addEventListener('pointerup', loslassen); bild.addEventListener('pointercancel', loslassen);
  // Stufe 2e (30.11.2026): Das Bild gilt als antippbar, sonst lenkt der Browser einen Tipp bis rund 9 px neben einem Knopf (z. B. „PR-Raum“) auf den Knopf um. Es gibt kein Aufblitzen.
  bild.addEventListener('click', () => {}); bild.style.setProperty('-webkit-tap-highlight-color', 'transparent');
  bild.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (OHNE_HAND) return;
    if (modus === 'station' && orbit) { if (orbit.r0 == null) orbit.r0 = orbit.r; zoomSetzen(orbit.r / orbit.r0 * Math.exp(e.deltaY * 0.0012)); }   // an der Übung: Mausrad zoomt
    else kamZ = klemme(kamZ + e.deltaY * 0.001, 0.55, 2.3);
  }, { passive: false });
  let stickId = null;
  const stickSetzen = (e) => {
    const r = stick.getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height / 2, gr = r.width / 2 - 14;
    const [gx, gy, kx, ky] = stickWert((e.clientX - mx) / gr, (e.clientY - my) / gr);   // Stufe 2k: toter Bereich in der Mitte, gleiche Kurve wie der freie Knüppel
    gehX = gx; gehY = gy; stickK.style.transform = 'translate(' + kx * gr + 'px,' + ky * gr + 'px)';
  };
  stick.addEventListener('pointerdown', (e) => { stickId = e.pointerId; stick.classList.add('an'); try { stick.setPointerCapture(e.pointerId); } catch (x) {} stickSetzen(e); if (selbstGehen()) gang = null; tipp.classList.add('weg'); if (livePlan && livePlan.zuklappen) livePlan.zuklappen(); });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) stickSetzen(e); });
  const stickLos = (e) => { if (e.pointerId !== stickId) return; stickId = null; stick.classList.remove('an'); gehX = gehY = 0; sprint = false; stickK.style.transform = ''; };
  stick.addEventListener('pointerup', stickLos); stick.addEventListener('pointercancel', stickLos); stick.addEventListener('lostpointercapture', stickLos);   // Finger weg, ohne dass ein „pointerup“ kommt: die Figur bleibt stehen
  // Zweiter Joystick, rechts über dem großen Knopf: die Kamera (nur beim Gehen; an der Übung wischt man oder zoomt mit zwei Fingern)
  const kamStick = el('div', 'raum-kamstick'), kamStickK = el('i'); kamStick.append(kamStickK); kamStick.setAttribute('aria-hidden', 'true'); if (!LOOKL) wurzel.append(kamStick);   // seit 16.11. ohne Kamera-Knüppel (Devin: „nur den Beweg-Joystick“), umsehen durch Wischen über das Bild
  const kamStickSetzen = (e) => {
    const rc = kamStick.getBoundingClientRect(), mx = rc.left + rc.width / 2, my = rc.top + rc.height / 2, gr = rc.width / 2 - 12;
    let x = (e.clientX - mx) / gr, y = (e.clientY - my) / gr; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    kamStickX = x; kamStickY = y; kamStickK.style.transform = 'translate(' + x * gr + 'px,' + y * gr + 'px)';
  };
  kamStick.addEventListener('pointerdown', (e) => { kamStickId = e.pointerId; try { kamStick.setPointerCapture(e.pointerId); } catch (x) {} kamStickSetzen(e); tipp.classList.add('weg'); });
  kamStick.addEventListener('pointermove', (e) => { if (e.pointerId === kamStickId) kamStickSetzen(e); });
  const kamStickLos = (e) => { if (e.pointerId !== kamStickId) return; kamStickId = null; kamStickX = kamStickY = 0; kamStickK.style.transform = ''; };
  kamStick.addEventListener('pointerup', kamStickLos); kamStick.addEventListener('pointercancel', kamStickLos);

  // Am PC: WASD statt Knüppel (W vor, S zurück, A und D zur Seite); Pfeiltasten: hoch und runter = vor und zurück, links und rechts = drehen (für alle ohne Maus)
  const tasten = new Set(), TASTE = STRAFE ? { ArrowLeft: 'dl', a: 'l', A: 'l', ArrowRight: 'dr', d: 'r', D: 'r', ArrowUp: 'v', w: 'v', W: 'v', ArrowDown: 'h', s: 'h', S: 'h' } : { ArrowLeft: 'l', a: 'l', A: 'l', ArrowRight: 'r', d: 'r', D: 'r', ArrowUp: 'v', w: 'v', W: 'v', ArrowDown: 'h', s: 'h', S: 'h' };
  let tastenDreh = 0;
  const tastenLos = () => { if (tasten.size || sprint || tastenDreh) { tasten.clear(); tastenDreh = 0; sprint = false; if (stickId == null) gehX = gehY = 0; } };   // Fenster verliert den Fokus (anderes Fenster, Alt+Tab): kein „keyup“ mehr, darum alle Tasten los, sonst läuft die Figur allein weiter
  const tasteNeu = (e) => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (LIVE && e.type === 'keydown' && !e.repeat) {   // Live-Gym: E = das, was der große Knopf gerade anbietet; Tab = Plan auf- und zuklappen
      if ((e.key === 'e' || e.key === 'E' || e.key === 'Enter') && modus === 'station') { const st = kInhalt.querySelector('.raum-start'); if (st) { st.click(); e.preventDefault(); } return; }
      if (e.key === 'e' || e.key === 'E') { if (weiter.offsetParent && getComputedStyle(weiter).visibility !== 'hidden') weiter.click(); e.preventDefault(); return; }
      if (e.key === 'Tab') { e.preventDefault(); if (livePlan) livePlan.umschalten(); return; }
    }
    if (e.key === 'Shift') { sprint = e.type === 'keydown'; return; }
    const t = TASTE[e.key]; if (!t || stickId != null) return;
    if (e.type === 'keydown') tasten.add(t); else tasten.delete(t);
    tastenDreh = (tasten.has('dr') ? 1 : 0) - (tasten.has('dl') ? 1 : 0);
    const x = (tasten.has('r') ? 1 : 0) - (tasten.has('l') ? 1 : 0), y = (tasten.has('h') ? 1 : 0) - (tasten.has('v') ? 1 : 0), l = Math.hypot(x, y) || 1;
    gehX = x / l; gehY = y / l; e.preventDefault();
    if ((x || y || tastenDreh) && selbstGehen()) { gang = null; tipp.classList.add('weg'); }
  };
  const sichtWeg = () => { if (document.hidden) tastenLos(); };
  if (spieler || LIVE || pr) { window.addEventListener('keydown', tasteNeu); window.addEventListener('keyup', tasteNeu); window.addEventListener('blur', tastenLos); document.addEventListener('visibilitychange', sichtWeg); aufraeumen = () => { window.removeEventListener('keydown', tasteNeu); window.removeEventListener('keyup', tasteNeu); window.removeEventListener('blur', tastenLos); document.removeEventListener('visibilitychange', sichtWeg); }; }
  /* ---------- Führung (04.11.2026, Devin: Striche, die „die ganze Zeit den Charakter verfolgen und ihn immer zu der nächsten Übung führen“): Vom Charakter laufen Striche über den Boden zur nächsten Station, danach zur Tür, und ziehen beim Laufen mit. Sie nehmen den Gang in der Mitte, sonst gingen sie durch fremde Geräte. ---------- */
  const STRICH_N = 240, STRICH_B = 0.2, STRICH_Y = 0.021;
  const strichPos = new Float32Array((STRICH_N + 1) * 6), strichWo = new Float32Array((STRICH_N + 1) * 4), strichIdx = [];
  for (let i = 0; i < STRICH_N; i++) { const k = i * 2; strichIdx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const strichGeo = new THREE.BufferGeometry();
  strichGeo.setAttribute('position', new THREE.BufferAttribute(strichPos, 3).setUsage(THREE.DynamicDrawUsage));
  strichGeo.setAttribute('wo', new THREE.BufferAttribute(strichWo, 2).setUsage(THREE.DynamicDrawUsage));
  strichGeo.setIndex(strichIdx);
  const strichU = { zeit: { value: 0 }, laenge: { value: 1 }, sicht: { value: 0 }, farbe: { value: new THREE.Vector3(...P.strich) } };
  const strichMat = new THREE.ShaderMaterial({ uniforms: strichU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec2 wo; varying vec2 vW; void main(){ vW = wo; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // Der Abstand zählt vom Ziel aus: So bleiben die Striche auf dem Boden liegen, wenn die Linie beim Laufen kürzer wird, und wandern trotzdem zum Ziel
    fragmentShader: `varying vec2 vW; uniform float zeit, laenge, sicht; uniform vec3 farbe;
      void main(){
        float rest = laenge - vW.x, abstand = 0.74;
        float x = (fract((rest + zeit * 1.5) / abstand) - 0.5) * abstand;
        float d = length(vec2(max(abs(x) - 0.17, 0.0), vW.y)) - 0.075;
        float strich = smoothstep(0.018, -0.018, d), schein = smoothstep(0.12, 0.0, d) * 0.24;
        float rand = smoothstep(0.6, 1.05, vW.x) * smoothstep(0.0, 0.55, rest);
        gl_FragColor = vec4(farbe, max(strich, schein) * rand * sicht);
      }` });
  const strich = new THREE.Mesh(strichGeo, strichMat); strich.renderOrder = 4; strich.frustumCulled = false; strich.visible = false; raum.add(strich);
  let strichStand = '';
  function strichLegen(dt) {
    strichU.zeit.value = STILL ? 0 : zeit;
    const n = naechste(), ziel = n == null ? V(0, 0, zEnde + 0.2) : stationen[n].start;
    const an = !pr && !umsehen && ebene === 'unten' && aktiv == null && modus !== 'station' && Math.hypot(ziel.x - F.x, ziel.z - F.z) > 1.15 && F.z > zEnde + 1.2 ? 1 : 0;
    strichU.sicht.value += (an - strichU.sicht.value) * Math.min(1, dt * (an ? 4 : 9));
    strich.visible = strichU.sicht.value > 0.01;
    if (!strich.visible || !an) return;   // beim Ausblenden bleibt die Linie, wie sie war
    const stand2 = n + ':' + F.x.toFixed(2) + ':' + F.z.toFixed(2);
    if (stand2 === strichStand) return;   // steht er, bleibt die Linie, wie sie ist
    strichStand = stand2;
    const r = ziel.z < F.z ? -1 : 1, punkte2 = [V(F.x, STRICH_Y, F.z)];
    if (Math.abs(ziel.z - F.z) > 3.4) punkte2.push(V(klemme(F.x, -0.6, 0.6), STRICH_Y, F.z + r * 1.3), V(klemme(ziel.x, -0.6, 0.6), STRICH_Y, ziel.z - r * 1.3));
    punkte2.push(V(ziel.x, STRICH_Y, ziel.z));
    const kurve = new THREE.CatmullRomCurve3(punkte2), L = kurve.getLength(), stuecke = Math.min(STRICH_N, Math.ceil(L / 0.2));
    kurve.arcLengthDivisions = stuecke * 2; kurve.updateArcLengths();
    const p = kurve.getSpacedPoints(stuecke);
    for (let i = 0; i <= stuecke; i++) {
      const q = p[Math.min(i + 1, stuecke)], o = p[Math.max(i - 1, 0)], tx = q.x - o.x, tz = q.z - o.z, l = Math.hypot(tx, tz) || 1, nx = -tz / l * STRICH_B, nz = tx / l * STRICH_B, m = L * i / stuecke, k = i * 6, w = i * 4;
      strichPos[k] = p[i].x + nx; strichPos[k + 1] = STRICH_Y; strichPos[k + 2] = p[i].z + nz;
      strichPos[k + 3] = p[i].x - nx; strichPos[k + 4] = STRICH_Y; strichPos[k + 5] = p[i].z - nz;
      strichWo[w] = m; strichWo[w + 1] = STRICH_B; strichWo[w + 2] = m; strichWo[w + 3] = -STRICH_B;
    }
    strichGeo.attributes.position.needsUpdate = true; strichGeo.attributes.wo.needsUpdate = true;
    strichGeo.setDrawRange(0, stuecke * 6);
    strichU.laenge.value = L;
  }

  /* ---------- Wendeltreppe und Galerie (Stufe 2c, 30.11.2026, Devin: „Du kannst die Treppe hochgehen … Die Treppe soll so eine Spirale sein“, „Spielvibe … Soll halt alles super funktionieren.“) ----------
     Ebene der Figur: 'unten' (Hallenboden, F.y = 0), 'treppe' (F.y folgt den Stufen), 'oben' (Galerie und Brücke, F.y = GAL_Y). Unten und oben läuft alles wie bisher auf flachem Boden.
     Auf der Treppe gilt ein eigener Gang: u = Stufen vom Anfang (−0,75 … n + 0,75; an den Enden stehen beide Füße auf dem Boden oder der Brücke). Knüppel die Treppe hinauf = hinauf, zur Kamera = hinunter
     (die Kamera steht dabei immer unterhalb der Figur, außen; so bleibt die Richtung eindeutig). Jede Stufe ein Schritt, die Füße stehen flach auf ihrer Stufe, der Körper steigt im Einbeinstand.
     Bei „Bewegung reduzieren“ gibt es keine Fahrt: Wer die Treppe betritt, steht sofort oben auf der Brücke (oder unten im Gang). */
  let ebene = 'unten', trep = null, trFuesse = null, saunaKamWar = false;
  const SAUNA = halle.galerie && halle.galerie.sauna, saunaDrin = () => ebene === 'oben' && imSauna(SAUNA, F);   // Stufe 2d: steht die Figur in der Saunakabine?
  // Stufe 2d: Sauna-Uhr (nur ab 18). uhr.sek zählt die Zeit in der Kabine (nur gerechnete Bilder), Anzeige oben in der Mitte, ruhig (keine Bewegung, keine Farbe, die drängt)
  const saunaLies = (k) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  let saunaUhrAn = (() => { try { return !!SAUNA && saunaErwachsen(saunaLies); } catch (e) { return false; } })(), saunaEnde = null;
  const uhr = { drin: false, sek: 0, start: 0, hinweis15: false, el: null, zeile: null, zeileBis: 0 };   // Stufe 2i: start = Date.now() beim Hineingehen
  const saunaTag = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const uhrEl = () => {
    if (uhr.el) return uhr.el;
    const box = document.createElement('div'); box.className = 'raum-sauna'; box.setAttribute('aria-live', 'polite');
    box.style.cssText = 'position:absolute;left:max(12px,calc(50% - 400px));right:max(116px,calc(50% - 400px));top:74px;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;z-index:6;font:600 15px/1.3 system-ui,sans-serif;color:#fff;text-align:center';
    const zeit = document.createElement('div'); zeit.style.cssText = 'background:rgba(20,14,10,0.55);border:1px solid rgba(255,190,120,0.35);border-radius:14px;padding:6px 14px;letter-spacing:0.02em';
    const zeile = document.createElement('div'); zeile.style.cssText = 'background:rgba(20,14,10,0.55);border-radius:12px;padding:6px 12px;font-weight:500;font-size:13px;display:none';
    box.append(zeit, zeile); wurzel.append(box); uhr.el = box; uhr.zeit = zeit; uhr.zeile = zeile; return box;
  };
  const uhrZeile = (text, sek) => { uhrEl(); uhr.zeile.textContent = text; uhr.zeile.style.display = text ? '' : 'none'; uhr.zeileBis = sek || 0; saunaStapel(); };   // Stufe 2i (Reparatur): Stapel sofort neu
  function saunaSpeichern() {   // nur auf dem Handy: Minuten des Tages addieren
    if (uhr.drin && uhr.start) uhr.sek = (Date.now() - uhr.start) / 1000;   // Stufe 2i: Zeit nach der Uhr der Wand
    if (!saunaUhrAn || uhr.sek < 1) return 0;
    const alle = saunaLies('dk_sauna') || {}, tag = saunaTag();
    alle[tag] = Math.round(((+alle[tag] || 0) + uhr.sek / 60) * 10) / 10;
    try { localStorage.setItem('dk_sauna', JSON.stringify(alle)); } catch (e) { /* voll: dann eben nicht */ }
    uhr.sek = 0; return alle[tag];
  }
  function saunaUhrTakt(dt) {
    if (!saunaUhrAn) { if (uhr.el && uhr.el.style.display !== 'none') uhr.el.style.display = 'none'; uhr.drin = false; return; }   // unter 18 oder Alter unbekannt: nichts anzeigen
    const drin = saunaDrin();
    if (drin && !uhr.drin) {   // hinein: Uhr startet; einmal am Tag der Hinweis
      uhr.drin = true; uhr.sek = 0; uhr.start = Date.now(); uhr.hinweis15 = false; uhrEl().style.display = 'flex';
      const tag = saunaTag(); if (saunaLies('dk_sauna_hinweis') !== tag) { uhrZeile('Bei Herz-, Kreislauf- oder Blutdruckproblemen nur mit ärztlicher Freigabe.', 9); try { localStorage.setItem('dk_sauna_hinweis', JSON.stringify(tag)); } catch (e) {} } else uhrZeile('', 0);
    } else if (!drin && uhr.drin) {   // hinaus: speichern und den Tag zeigen
      uhr.drin = false; const min = saunaSpeichern();
      uhr.zeit.textContent = 'Sauna heute: ' + (min >= 1 ? Math.round(min) + ' Min' : 'unter 1 Min'); uhrZeile('', 0); uhr.zeileBis = -5;
    }
    if (uhr.drin) {
      uhr.sek = (Date.now() - uhr.start) / 1000;   // Stufe 2i: nach der Uhr der Wand
      const s = Math.floor(uhr.sek); uhr.zeit.textContent = 'Sauna ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      if (!uhr.hinweis15 && uhr.sek >= 900) { uhr.hinweis15 = true; uhrZeile('Du bist seit 15 Minuten in der Sauna.', 9); }
      if (uhr.zeileBis > 0) { uhr.zeileBis -= Math.min(dt, 1); if (uhr.zeileBis <= 0) uhrZeile('', 0); }
    } else if (uhr.el && uhr.zeileBis < 0) { uhr.zeileBis += Math.min(dt, 1); if (uhr.zeileBis >= 0) uhr.el.style.display = 'none'; }
  }
  if (SAUNA) { const weg = () => { if (uhr.drin) saunaSpeichern(); saunaStill(); }; window.addEventListener('pagehide', weg); saunaEnde = () => { weg(); window.removeEventListener('pagehide', weg); saunaAufraeumen(); }; }   // Stufe 2i: dazu Musik, Timer und Wachhalten aus
  const TR = halle.treppe, trAuf = TR ? TR.hoehe / TR.n : 0, trDW = TR ? TR.dreh / TR.n : 0, TR_HOCH = 2.6, TR_RUNTER = 3.0, TR_GANG = 0.3, TR_RAND = 1.25;   // Stufen pro Sekunde; halbe Breite des Gangs zur ersten Stufe
  const trPunkt = (w, r) => ({ x: TR.mx + Math.sin(w) * r, z: TR.mz + Math.cos(w) * r }), SN = TR ? TR.sinn || 1 : 1, trW = (u) => TR.w0 + SN * u * trDW;   // Winkel der Gehlinie bei u
  const trHin = (w) => ({ x: SN * Math.cos(w), z: -SN * Math.sin(w) });   // Richtung hinauf an der Stelle w
  const P0 = TR ? trPunkt(TR.w0, TR.rW) : null, T0 = TR ? trHin(TR.w0) : null, P1 = TR ? trPunkt(trW(TR.n), TR.rW) : null, T1 = TR ? trHin(trW(TR.n)) : null;   // Anfang und Ende mit Richtung hinauf
  const trUBei = (x, z, w) => SN * winkelDiff(w, Math.atan2(x - TR.mx, z - TR.mz)) / trDW;   // u gegenüber dem Winkel w (nahe daran)
  const trOben = (k) => (k < 0 ? 0 : k >= TR.n ? TR.hoehe : (k + 1) * trAuf);   // Oberkante der Stufe k (unter 0 der Boden, ab n die Brücke)
  // Höhe des Körpers: der untere Standfuß; schwingt er, steht die Figur auf dem oberen Fuß und steigt weich eine Stufe (hinunter derselbe Weg rückwärts)
  const trHoehe = (u) => { const v = u + 0.3, j = Math.floor(v), f = v - j; return klemme((j + glatt(klemme((f - 0.6) / 0.4, 0, 1))) * trAuf, 0, TR.hoehe); };
  // Ziel eines Fußes auf Stufe k (sg +1 links, dir +1 Blick hinauf): Gehlinie ± 10 cm, Fußmitte 0,045 rad vor der Mitte der Stufe (dort ragt die nächste Stufe nicht darüber, auch nicht über die Schuhspitze),
  // Knöchel 6 cm hinter der Fußmitte. h = Richtung des Fußes
  const trFuss = (k, sg, dir) => { const r = TR.rW - sg * dir * SN * 0.1, w = trW(k + 0.5 - (0.045 + dir * 0.06 / r) / trDW), p = trPunkt(w, r); return { x: p.x, y: trOben(k), z: p.z, w, r, h: w + dir * SN * Math.PI / 2 }; };
  // Fuß der Parität par (0 links: gerade Stufen, 1 rechts: ungerade) bei u: steht auf k für u in [k − 0,3, k + 1,3], schwingt für u in [k + 1,3, k + 1,7] nach k + 2: erst senkrecht auf die Höhe der
  // oberen Stufe, dann im Bogen (6 cm) hinüber und aufsetzen; hinunter derselbe Weg rückwärts (hinüber, dann hinab). So bleibt die Fußspitze immer vor der nächsten Stufe
  const trFussBei = (u, par, sg, dir) => {
    let k = Math.floor(u + 0.3); if ((((k % 2) + 2) % 2) !== par) k -= 1;
    const a = trFuss(k, sg, dir); if (u <= k + 1.3) return Object.assign(a, { stand: true, k });
    const s = klemme((u - k - 1.3) / 0.4, 0, 1), b = trFuss(k + 2, sg, dir), hf = glatt(klemme((s - 0.3) / 0.7, 0, 1)), vf = glatt(klemme(s / 0.35, 0, 1));
    const r = a.r + (b.r - a.r) * hf, w = a.w + (b.w - a.w) * hf - SN * 0.025 / r * Math.sin(Math.PI * klemme(s / 0.45, 0, 1)), p = trPunkt(w, r);   // beim Anheben 2,5 cm zurück: die Spitze kommt frei
    return { x: p.x, y: a.y + (b.y - a.y) * vf + 0.06 * Math.sin(Math.PI * hf), z: p.z, w, r, h: a.h + (b.h - a.h) * hf, stand: false, k, s };
  };
  function ebeneWechsel(neu) {
    sitzt = null;   // Stufe 2d: wer die Ebene wechselt, sitzt nicht mehr   // die Füße vergessen ihre Merker am Boden (wie beim Versetzen); die letzten Plätze der Füße bleiben, so geht es ohne Sprung weiter
    ebene = neu;
    for (const sd of ['l', 'r']) { fussFest[sd].an = false; fussFest[sd].ab = 0; fussZuletzt[sd] = null; standAnker[sd].an = false; }
    fussAusT = 0; standSchritt = null; standLetzt = null; haltSperre = 0;
    if (spielerRing) spielerRing.visible = neu !== 'treppe' && aktiv == null;
  }
  const kameraSofort = () => { const z = verfolgen(); K.pos.copy(z.pos); K.blick.copy(z.blick); K.fov = z.fov; };
  function nachOben() { ebeneWechsel('oben'); trep = null; F.set(P1.x + T1.x * 0.9, GAL_Y, P1.z + T1.z * 0.9); H = zielH = Math.atan2(T1.x, T1.z); gehV = gehVx = gehVz = 0; if (STRAFE) kamW = H + Math.PI; legeHalle(F, 0); kameraSofort(); }
  function nachUnten() { ebeneWechsel('unten'); trep = null; F.set(P0.x - T0.x * 1.7, 0, P0.z - T0.z * 1.7); H = zielH = Math.atan2(-T0.x, -T0.z); gehV = gehVx = gehVz = 0; if (STRAFE) kamW = H + Math.PI - 0.8; legeHalle(F, 0); kameraSofort(); }
  function treppeBetreten(u0, dir) {
    if (STILL) return dir > 0 ? nachOben() : nachUnten();   // „Bewegung reduzieren“: direkt, ohne Fahrt der Kamera
    const vMS = Math.hypot(gehVx, gehVz), wl = fussWeltZuletzt, y0 = F.y;
    ebeneWechsel('treppe');
    trep = { u: u0, v: dir * Math.min(dir > 0 ? TR_HOCH : TR_RUNTER, vMS / 0.33), dir, dirAlt: dir, wende: 1, auto: 0,
      ein: { x: F.x, z: F.z, t: 0, fuss: { l: wl.l ? { x: wl.l.x, y: y0, z: wl.l.z, h: wl.l.h } : null, r: wl.r ? { x: wl.r.x, y: y0, z: wl.r.z, h: wl.r.h } : null } } };
    gehV = gehVx = gehVz = 0;
    treppeStellen(0);
  }
  // Stufe 2d: Bank oder Liege angetippt. Oben: Weg über den freien Gang an der Kante (an der Wand stehen Bänke, Ablagen, Palmen), zur Bank durch die Tür; dann setzen bzw. hinlegen.
  // Unten: erst die Treppe hinauf (saunaNach), dann weiter. „Bewegung reduzieren“: direkt in den Kreis, Kamera ohne Fahrt.
  // Stufe 2h: je Liege ein Ziel (nr = welche Liege)
  const saunaZiele = SAUNA ? [{ istSauna: 'sitzen', pos: V(SAUNA.sitz.x, 0, SAUNA.sitz.z + 0.3), y: GAL_Y + 0.6, r: 1.0 }, ...SAUNA.liegen.map((L, nr) => ({ istSauna: 'liegen', nr, pos: V(L.x + 0.4, 0, L.z), y: GAL_Y + 0.5, r: 1.1 })),
    ...(halle.galerie.rekord ? [{ istSauna: 'rekord', pos: V(halle.galerie.rekord.x + 0.3, 0, halle.galerie.rekord.z), y: GAL_Y + halle.galerie.rekord.y + halle.galerie.rekord.h / 2, r: 1.6 }] : []),   // Stufe 2j: die Rekord-Wand
    { istSauna: 'sanduhr', pos: V((SAUNA.brett.x0 + SAUNA.brett.x1) / 2, 0, (SAUNA.brett.z0 + SAUNA.brett.z1) / 2), y: GAL_Y + SAUNA.brett.y + 0.15, r: 0.35 }] : null;   // Stufe 2i: die Sanduhr
  let saunaNach = null, saunaNachNr = 0;
  function zurSauna(art, nr = 0) {
    if (!SAUNA || aktiv != null || tuerAni) return;   // Stufe 2i: nicht mitten im Tür-Gang
    if (art === 'sanduhr' && !sitzt) return zurSanduhr();
    if (art === 'rekord' && !sitzt) return zurRekord();   // Stufe 2j
    if (art === 'liegen' && !SAUNA.liegen[nr]) nr = 0;
    if (sitzt) { if (sitzt.art === art && (art === 'sitzen' || sitzt.nr === nr)) return; sitzt.auf = false; return; }   // sitzt schon woanders: erst aufstehen
    const k = (art === 'sitzen' ? SAUNA.sitz : SAUNA.liegen[nr]).kreis;
    if (STILL) { if (ebene !== 'oben') { ebeneWechsel('oben'); trep = null; } F.set(k.x, GAL_Y, k.z); H = zielH = art === 'sitzen' ? 0 : Math.PI / 2; legeHalle(F, 0); ruheBeginnen(art, nr); kameraSofort(); return; }
    if (ebene !== 'oben') { saunaNach = art; saunaNachNr = nr; return zurTreppe(); }
    const G = halle.galerie, xg = G.xMax - 1.3, tm = (SAUNA.tuer[0] + SAUNA.tuer[1]) / 2, c1 = SAUNA.zMax, drin = imSauna(SAUNA, F), pkt = [];
    const setzen = () => ruheBeginnen(art, nr);
    if (drin && art === 'sitzen') pkt.push(V(k.x, 0, k.z));
    else if (drin) return zurTuer('raus', () => { gang = { punkte: [V(SAUNA.tuer[0] + 0.25, 0, k.z), V(k.x, 0, k.z)], i: 0, v: 0, dann: setzen }; });   // Stufe 2i: erst durch die Tür hinaus (Tür-Gang)
    else {
      if (F.z > G.zMax - 0.6) pkt.push(V(F.x, 0, G.zMax - 1.0));   // vom Absatz (nach der Treppe) erst geradeaus auf die Galerie
      if (F.z > c1 + 3.5 || F.x < xg - 0.3) pkt.push(V(Math.max(F.x, xg), 0, Math.min(F.z, G.zMax - 1.0)));   // zum freien Gang
      if (art === 'sitzen') { pkt.push(V(xg, 0, c1 + 1.0)); gang = { punkte: pkt, i: 0, v: gehV || 0, dann: () => zurTuer('rein', () => { gang = { punkte: [V(k.x, 0, k.z)], i: 0, v: 0, dann: setzen }; }) }; return; }   // Stufe 2i: hinein durch die Tür
      pkt.push(V(xg, 0, k.z), V(k.x, 0, k.z));
    }
    gang = { punkte: pkt, i: 0, v: gehV || 0, dann: setzen };
  }
  function treppeVerlassen(neu) {   // am Ende: die Figur steht schon mit beiden Füßen auf dem Boden (oder der Brücke) und geht im selben Tempo weiter
    const vMS = Math.abs(trep.v) * Math.hypot(trDW * TR.rW, trAuf);
    ebeneWechsel(neu); trep = null; F.y = neu === 'oben' ? GAL_Y : 0;
    gehVx = Math.sin(H) * vMS; gehVz = Math.cos(H) * vMS; gehV = vMS; if (vMS > 1e-4) { gehDx = gehVx / vMS; gehDz = gehVz / vMS; }
    if (neu === 'oben' && saunaNach) { const art = saunaNach; saunaNach = null; zurSauna(art, saunaNachNr); }   // Stufe 2d: unten Bank oder Liege angetippt: oben gleich weiter
  }
  const trLage = (x, z) => ({ a: (x - P0.x) * T0.x + (z - P0.z) * T0.z, q: (x - P0.x) * T0.z - (z - P0.z) * T0.x });   // gegenüber dem Anfang: a längs (hinauf positiv), q quer
  function treppeUnten() {   // unten: nicht in die Treppe und nicht darunter; nur aus der Halle im Gang vor der ersten Stufe auf die Treppe
    const r = TR.rA + 0.2 + 0.35, ex = F.x - TR.mx, ez = F.z - TR.mz, l = Math.hypot(ex, ez);   // 20 cm vor der Treppe plus Körper: auch Hand und Fußspitze bleiben vor dem Glas
    if (l >= r) return;
    const imGang = (x, z) => { const o = trLage(x, z); return o.a < 0 && Math.abs(o.q) <= TR_GANG + 0.01; }, vorherDraussen = Math.hypot(FV.x - TR.mx, FV.z - TR.mz) >= r - 0.01;
    if (vorherDraussen ? imGang(F.x, F.z) : imGang(FV.x, FV.z)) { const o = trLage(F.x, F.z), a = Math.min(o.a, -0.45), q = klemme(o.q, -TR_GANG, TR_GANG); F.x = P0.x + T0.x * a + T0.z * q; F.z = P0.z + T0.z * a - T0.x * q; return; }   // 45 cm vor der ersten Stufe: auch der vordere Fuß bleibt davor
    if (l > 0.001) { F.x = TR.mx + ex / l * r; F.z = TR.mz + ez / l * r; }
  }
  function obenHalten() {   // oben: auf der Galerie oder der Brücke bleiben (die Glasgeländer halten den Körper schon vorher, das hier ist die Sicherung)
    const G = halle.galerie, B = TR.bruecke, m = 0.32, gx = [G.xMin + m, G.xMax - 0.06 - m], gz = [G.zMin + m, G.zMax - 0.06 - m], bx = [B.xMin + m, B.xMax - 0.06 - m], bz = [gz[1] - 0.3, TR.mz - 0.15];
    const pg = { x: klemme(F.x, gx[0], gx[1]), z: klemme(F.z, gz[0], gz[1]) }, pb = { x: klemme(F.x, bx[0], bx[1]), z: klemme(F.z, bz[0], bz[1]) };
    const p = Math.hypot(pg.x - F.x, pg.z - F.z) <= Math.hypot(pb.x - F.x, pb.z - F.z) ? pg : pb; F.x = p.x; F.z = p.z;
  }
  function treppeEingang() {   // im Gang unten an der ersten Stufe (oder oben auf dem Absatz am Ende der Treppe), der Knüppel zeigt zur Treppe hin: hinauf (hinunter)
    const st = Math.hypot(gehX, gehY); if (st < 0.2) return;
    const sx = (gehX * Math.cos(kamW) + gehY * Math.sin(kamW)) / st, sz = (-gehX * Math.sin(kamW) + gehY * Math.cos(kamW)) / st, o = trLage(F.x, F.z), a1 = (F.x - P1.x) * T1.x + (F.z - P1.z) * T1.z, q1 = (F.x - P1.x) * T1.z - (F.z - P1.z) * T1.x;
    if (ebene === 'unten' && sx * T0.x + sz * T0.z > 0.35 && o.a < 0 && o.a > -0.62 && Math.abs(o.q) <= TR_GANG + 0.02) treppeBetreten(klemme(trUBei(F.x, F.z, TR.w0), -TR_RAND, 0), 1);   // u passend zum Platz der Figur: kein Sprung, beide Füße noch am Boden
    else if (ebene === 'oben' && sx * T1.x + sz * T1.z < -0.35 && a1 > 0 && a1 < 0.45 && Math.abs(q1) <= 0.45) treppeBetreten(TR.n + klemme(trUBei(F.x, F.z, trW(TR.n)), 0, TR_RAND), -1);
  }
  function treppeGehen(dt) {   // u aus dem Knüppel: zur Treppe hinauf (an der Figur) = hinauf, sonst hinunter. Ohne Knüppel geht sie bis in den Stand auf zwei Stufen (kein Fuß bleibt in der Luft); umdrehen nur dort (0,6 s, zur Halle hin)
    const st = Math.hypot(gehX, gehY), w = trW(trep.u), tx = trHin(w).x, tz = trHin(w).z;
    let ziel = 0;
    if (st > 0.15) {
      const dx = gehX * Math.cos(kamW) + gehY * Math.sin(kamW), dz = -gehX * Math.sin(kamW) + gehY * Math.cos(kamW), s = (dx * tx + dz * tz) / st;
      if (Math.abs(s) > 0.25) ziel = (s > 0 ? TR_HOCH : -TR_RUNTER) * klemme((st - 0.15) / 0.55, 0.45, 1);
    }
    if (st > 0.15) trep.auto = 0;   // angetippt und dann selbst gesteuert: der Knüppel gilt
    if (trep.auto) ziel = trep.auto > 0 ? TR_HOCH : -TR_RUNTER;
    const jStand = Math.round(trep.u), zumStand = jStand - trep.u, imStand = Math.abs(zumStand) <= 0.28;   // beide Füße stehen für u in [j − 0,3, j + 0,3]
    let zielV = ziel;
    if (ziel && Math.sign(ziel) !== trep.dir && trep.wende >= 1) {
      if (imStand && Math.abs(trep.v) < 0.6) { trep.dirAlt = trep.dir; trep.dir = Math.sign(ziel); trep.wende = 0; trep.hAlt = H; } else zielV = imStand ? 0 : Math.sign(zumStand) * 1.4;
    }
    if (trep.wende < 1) { trep.wende = Math.min(1, trep.wende + dt / 0.6); zielV = 0; trep.v = 0; }
    else if (!ziel && !imStand) zielV = Math.sign(zumStand) * 1.4;
    trep.v += (zielV - trep.v) * Math.min(1, dt * 8);
    if (!zielV && Math.abs(trep.v) < 0.03) trep.v = 0;
    trep.u += trep.v * dt;
    if (trep.u >= TR.n + TR_RAND && trep.v > 0) { trep.u = TR.n + TR_RAND; treppeStellen(dt); return treppeVerlassen('oben'); }
    if (trep.u <= -TR_RAND && trep.v < 0) { trep.u = -TR_RAND; treppeStellen(dt); return treppeVerlassen('unten'); }
    trep.u = klemme(trep.u, -TR_RAND, TR.n + TR_RAND);
    treppeStellen(dt);
  }
  function treppeStellen(dt) {   // Körper auf der Gehlinie bei u (beim Betreten 0,25 s weich hinein), Höhe aus trHoehe, Blick die Treppe hinauf oder hinunter
    const w = trW(trep.u), p = trPunkt(w, TR.rW);
    let x = p.x, z = p.z;
    if (trep.ein) { trep.ein.t = Math.min(1, trep.ein.t + (dt || 0) / 0.25); const k = glatt(trep.ein.t); x = trep.ein.x + (x - trep.ein.x) * k; z = trep.ein.z + (z - trep.ein.z) * k; }
    F.x = x; F.z = z; F.y = trHoehe(trep.u);
    zielH = trep.wende < 1 ? trep.hAlt + trep.dir * SN * Math.PI * glatt(trep.wende) : w + trep.dir * SN * Math.PI / 2;   // beim Umdrehen zur Halle hin (außen herum), im Takt der Füße
  }
  // Treppe antippen (Stufe 2c): unten zum Gang vor der ersten Stufe (erst ein Punkt in der Halle davor, damit der Weg nicht durch die Treppe geht), dann von selbst hinauf; oben über die Galerie zum Absatz
  // und hinunter; auf der Treppe umkehren. Bei „Bewegung reduzieren“ direkt (keine Fahrt der Kamera)
  const treppeZiel = TR ? { pos: V(TR.mx, 0, TR.mz), r: TR.rA, istTreppe: true } : null;
  function zurTreppe() {
    if (!TR || aktiv != null) return;
    if (trep) { trep.auto = trep.dir > 0 ? -1 : 1; return; }
    if (STILL) return ebene === 'oben' ? nachUnten() : nachOben();
    if (ebene === 'unten') {
      const vor = V(P0.x - T0.x * 2.4, 0, P0.z - T0.z * 2.4), s0 = V(P0.x - T0.x * 0.5, 0, P0.z - T0.z * 0.5);
      lauf([...route(F, vor), s0], () => { treppeBetreten(klemme(trUBei(F.x, F.z, TR.w0), -TR_RAND, 0), 1); if (trep) trep.auto = 1; });
    } else {
      // weiter hinten erst zum freien Gang an der Kante (an der Wand stehen Bänke, Ablagen und Palmen), dann vorn hinüber zum Absatz (vorn auf der Galerie steht nichts)
      const G = halle.galerie, e = V(P1.x + T1.x * 0.4, 0, P1.z + T1.z * 0.4), m = V(P1.x, 0, G.zMax - 0.8), xg = G.xMax - 1.3;
      const drin = imSauna(SAUNA, F), raus = [];   // Stufe 2h: aus der Kabine erst durch die Tür; Stufe 2i: als Tür-Gang
      const fx = drin ? SAUNA.tuer[0] + 0.25 : F.x, fz = drin ? SAUNA.zMax + 1.75 : F.z;
      const punkte = [...raus, ...(fz < G.zMax - 4.5 ? [V(Math.max(fx, xg), 0, fz), V(xg, 0, G.zMax - 1.0), m, e] : fz < G.zMax - 0.5 ? [m, e] : [e])];
      if (drin) { zurTuer('raus', () => { gang = { punkte, i: 0, v: 0, dann: () => { treppeBetreten(TR.n + klemme(trUBei(F.x, F.z, trW(TR.n)), 0, TR_RAND), -1); if (trep) trep.auto = -1; } }; }); return; }
      gang = { punkte, i: 0, v: gehV || 0, dann: () => { treppeBetreten(TR.n + klemme(trUBei(F.x, F.z, trW(TR.n)), 0, TR_RAND), -1); if (trep) trep.auto = -1; } };
    }
  }
  function treppeTakt(dt) {   // statt Takt und Merker des Gehens: Drehung, Tempo (für den Armschwung), Takt aus u; die Kamera dreht weich mit (außer man hat sie eben selbst gedreht)
    H += klemme(winkelDiff(H, zielH) * Math.min(1, dt * 12), -6 * dt, 6 * dt);
    FV.set(F.x, 0, F.z);
    const vMS = Math.abs(trep.v) * Math.hypot(trDW * TR.rW, trAuf);
    vGlatt += (vMS - vGlatt) * Math.min(1, dt * 10); gangX = Math.sin(H); gangZ = Math.cos(H); gangVX = gangX * vGlatt; gangVZ = gangZ * vGlatt;
    schrittL = Math.abs(trep.v) > 0.05 ? 0.2 : 0; ph = Math.PI * (trep.u + 0.3); drehT = 0; warLauf = false;
    if (trep.ein && trep.ein.t >= 1) trep.ein = null;
    if (performance.now() - kamHand > 1500) {   // Kamera unterhalb der Figur und außen: Richtung = −(hinauf)·cos 43° + (nach außen)·sin 43°
      const w = trW(trep.u), hin = trHin(w), cb = Math.cos(0.75), sb = Math.sin(0.75), cx = -hin.x * cb + Math.sin(w) * sb, cz = -hin.z * cb + Math.cos(w) * sb;
      kamW += winkelDiff(kamW, Math.atan2(cx, cz)) * (1 - Math.exp(-dt * 2.5));
    }
  }
  function treppePose(posi) {   // Stehen mit den Füßen auf ihren Stufen (Sohle flach: fussFlaeche nach oben); beim Umkehren drehen die Füße nacheinander, beim Betreten gehen sie weich von ihrem Platz auf die Stufen
    const dir = trep.dir, pose = stehen(posi, H, { neigung: dir > 0 ? 8 : 3, tief: dir > 0 ? 0.03 : 0.012 }), FY = pose.fuss.l.y;
    pose.fussFlaeche = { l: V(0, 1, 0), r: V(0, 1, 0) };
    trFuesse = {};
    for (const [sd, par, sg] of [['l', 0, 1], ['r', 1, -1]]) {
      let f = trFussBei(trep.u, par, sg, dir);
      if (trep.wende < 1) {
        const k = glatt(klemme((trep.wende - (sd === 'l' ? 0 : 0.4)) / 0.6, 0, 1)), alt = trFussBei(trep.u, par, sg, trep.dirAlt), dh = dir * SN * Math.PI + winkelDiff(alt.h + dir * SN * Math.PI, f.h);
        f = { x: alt.x + (f.x - alt.x) * k, y: Math.max(alt.y, f.y) + 0.04 * Math.sin(Math.PI * k), z: alt.z + (f.z - alt.z) * k, h: alt.h + dh * k, stand: k <= 0 || k >= 1 };
      }
      const e = trep.ein && trep.ein.fuss[sd];
      if (e && trep.ein.t < 1) { const k = glatt(klemme(trep.ein.t * 1.4 - (sd === 'l' ? 0 : 0.4), 0, 1)); f = { x: e.x + (f.x - e.x) * k, y: e.y + (f.y - e.y) * k + 0.05 * Math.sin(Math.PI * k), z: e.z + (f.z - e.z) * k, h: e.h + winkelDiff(e.h, f.h) * k, stand: k >= 1 && f.stand, k: f.k, s: f.s }; }
      // Hinauf: am Ende der Stand-Phase (u − k über 0,95) hebt sich die Ferse bis 34°, der Ballen bleibt auf der Stufe (das hintere Bein reicht sonst nicht, der Körper ist schon 30–36 cm voraus);
      // im Schwung legt sich der Fuß in der ersten Hälfte wieder flach. Knöchel dafür höher und etwas zum Ballen hin (Ballen 0,59 Fußlängen vor dem Knöchel)
      let roll = 0;
      if (dir > 0 && trep.wende >= 1 && !(trep.ein && trep.ein.t < 1) && f.k != null) roll = f.stand ? glatt(klemme((trep.u - f.k - 0.95) / 0.35, 0, 1)) : 1 - glatt(klemme(f.s / 0.5, 0, 1));
      const rw = roll * 34 * Math.PI / 180, rb = 0.24 * 0.59, rh = rb * Math.sin(rw), rv = rb * (1 - Math.cos(rw));
      if (roll > 0) { f = Object.assign({}, f, { x: f.x + Math.sin(f.h) * rv, z: f.z + Math.cos(f.h) * rv }); pose.zehen[sd] = roll * 34; }
      pose.fuss[sd] = V(f.x - F.x, FY + f.y + rh - F.y, f.z - F.z);
      const hr = f.h + sg * 0.06; pose.fussRicht[sd] = V(Math.sin(hr), 0, Math.cos(hr));
      trFuesse[sd] = { x: f.x, y: f.y, z: f.z, h: f.h, stand: !!f.stand };
    }
    return pose;
  }

  /* ---------- Sauna: hinsetzen und hinlegen (Stufe 2d, 30.11.2026, Devin: „da ist die Sauna, da hast du dann so eine schöne Kulisse, kannst dich hinlegen oder hinsetzen“) ----------
     sitzt = { art 'sitzen' | 'liegen', t 0 … 1, auf (true: hinsetzen, false: aufstehen), von (Kreis), vor (davor stehen), zu (Platz) }. Bis t = 0,45 dreht sich die Figur und tritt vor den Platz,
     ab 0,35 setzt bzw. legt sie sich (Pose aus stehen() abgewandelt, weich überblendet). Beim Setzen bleiben die Füße stehen: die Figur steht schon dort, wo die Füße im Sitzen stehen. */
  let sitzt = null, ruheZeit = 0, ruheSperre = null;
  function ruheBeginnen(art, nr = 0) {   // Stufe 2h: nr = welche Liege (alle gleich gebaut, nur in z versetzt)
    if (!SAUNA || trep || aktiv != null) return;
    if (art !== 'liegen' || !SAUNA.liegen[nr]) nr = 0;
    const pl = art === 'sitzen' ? SAUNA.sitz : SAUNA.liegen[nr], h = pl.h, vorn = V(Math.sin(h), 0, Math.cos(h));
    const zu = { x: pl.x, z: pl.z, h }, vor = art === 'sitzen' ? { x: pl.x + vorn.x * 0.45, z: pl.z + vorn.z * 0.45 } : { x: pl.x + 0.35, z: pl.z + 0.62 };
    sitzt = { art, nr, t: 0, auf: true, von: { x: F.x, z: F.z, h: H }, vor, zu };
    for (const sd of ['l', 'r']) { fussFest[sd].an = false; fussFest[sd].ab = 0; fussZuletzt[sd] = null; standAnker[sd].an = false; }
    gehV = gehVx = gehVz = 0; standSchritt = null;
    if (art === 'liegen' && performance.now() - kamHand > 1500) kamDreh = h - 0.85;   // liegt: Kamera von vorn seitlich zur offenen Galerie hin (sonst stünde sie hinter dem Kopf an der Wand)
  }
  function ruheGehen(dt) {
    if ((gehX || gehY) && sitzt.auf && sitzt.t > 0.6) sitzt.auf = false;   // Knüppel: aufstehen
    sitzt.t = klemme(sitzt.t + (sitzt.auf ? 1 : -1) * dt / (sitzt.auf ? 1.3 : 0.9), 0, 1);
    const k1 = glatt(klemme(sitzt.t / 0.45, 0, 1)), k2 = glatt(klemme((sitzt.t - 0.35) / 0.65, 0, 1)), a = sitzt.von, b = sitzt.vor, c = sitzt.zu;
    const x1 = a.x + (b.x - a.x) * k1, z1 = a.z + (b.z - a.z) * k1;
    const kF = glatt(klemme(k2 / 0.7, 0, 1));   // erst über den Platz, dann ganz hinab (beim Aufstehen umgekehrt: erst hoch, dann vor): das Becken bleibt über der Bank
    F.x = x1 + (c.x - b.x) * kF; F.z = z1 + (c.z - b.z) * kF;
    zielH = a.h + winkelDiff(a.h, c.h) * k1;
    if (!sitzt.auf && sitzt.t <= 0) { ruheSperre = sitzt.art + sitzt.nr; sitzt = null; }   // Stufe 2h: Sperre je Platz
  }
  function ruheTakt(dt) {   // statt Takt und Merker des Gehens
    H += klemme(winkelDiff(H, zielH) * Math.min(1, dt * 10), -5 * dt, 5 * dt);
    FV.set(F.x, 0, F.z); vGlatt = 0; schrittL = 0; gangVX = gangVZ = 0; drehT = 0; warLauf = false; gehV = gehVx = gehVz = 0;
  }
  function ruheZiel(posi, art) {   // Zielpose um die Figur (Ursprung = Platz, Blick H)
    const q = new THREE.Quaternion().setFromAxisAngle(Y, H), r = (x, y, z) => V(x, y, z).applyQuaternion(q), beide = (f) => ({ l: f('l', 1), r: f('r', -1) });
    if (art === 'sitzen') {
      const p = stehen(posi, H, { neigung: 4 }), FY = p.fuss.l.y, sy = SAUNA.sitz.y;
      p.becken = V(0, sy + 0.18, 0);   // gemessen: mit + 0,11 sank das Gesäß 3,8 cm in die Bank, mit + 0,155 noch 1,9 cm, mit + 0,17 noch 1,1 cm
      p.fuss = beide((s, sg) => r(sg * 0.13, FY, 0.45)); p.fussFlaeche = { l: V(0, 1, 0), r: V(0, 1, 0) };
      p.kniePol = beide((s, sg) => r(sg * 0.15, 1, 0.6)); p.fussRicht = beide((s, sg) => r(sg * 0.12, 0, 1));
      p.hand = beide((s, sg) => r(sg * 0.12, sy + 0.16, 0.25)); p.handflaeche = beide(() => V(0, -1, 0)); p.ellbogenPol = beide((s, sg) => r(sg, -0.5, 0)); p.flach = { l: null, r: null };
      p.kopf = Object.assign({}, p.kopf, { neigung: 6 });
      return p;
    }
    const L = SAUNA.liege, p = stehen(posi, H, { neigung: -(90 - L.lehne) }), ly = L.y;
    p.becken = V(0, ly + 0.13, 0);   // gemessen: mit + 0,11 und Füßen auf + 0,07 lagen Gesäß und Waden 2,9 cm im Kissen
    p.fuss = beide((s, sg) => r(sg * 0.12, ly + 0.1, 0.86)); p.fussRicht = beide((s, sg) => r(sg * 0.1, 1, 0.3)); delete p.fussFlaeche;
    p.kniePol = beide((s, sg) => r(sg * 0.15, 1, 0.25));
    p.hand = beide((s, sg) => r(sg * 0.16, ly + 0.2, 0.2)); p.handflaeche = beide(() => V(0, -1, 0)); p.ellbogenPol = beide((s, sg) => r(sg, -0.3, -0.3)); p.flach = { l: null, r: null };
    p.kopf = Object.assign({}, p.kopf, { neigung: 25 });
    return p;
  }
  function ruhePose(posi) {   // Stehen, weich in die Zielpose überblendet (Lagen linear, Rumpf als Drehung)
    const k = glatt(klemme((sitzt.t - 0.35) / 0.65, 0, 1)), st = stehen(posi, H);
    if (k <= 0) return st;
    const z = ruheZiel(posi, sitzt.art), m = (a, b) => (a && b ? a.clone().lerp(b, k) : b || a), n = (a, b) => (a && b ? a.clone().lerp(b, k).normalize() : b || a), paar = (A, B, f) => ({ l: f(A && A.l, B && B.l), r: f(A && A.r, B && B.r) });
    const p = Object.assign({}, st);
    p.becken = m(st.becken, z.becken);
    p.rumpf = Object.assign({}, st.rumpf, { basis: st.rumpf.basis.clone().slerp(z.rumpf.basis, k) });
    p.fuss = paar(st.fuss, z.fuss, m); p.hand = paar(st.hand, z.hand, m);
    p.kniePol = paar(st.kniePol, z.kniePol, n); p.fussRicht = paar(st.fussRicht, z.fussRicht, n); p.ellbogenPol = paar(st.ellbogenPol, z.ellbogenPol, n); p.handflaeche = paar(st.handflaeche, z.handflaeche, n);
    if (sitzt.art === 'sitzen') p.fussFlaeche = { l: V(0, 1, 0), r: V(0, 1, 0) };
    p.flach = { l: null, r: null };
    p.kopf = Object.assign({}, st.kopf, { neigung: ((st.kopf && st.kopf.neigung) || 0) * (1 - k) + ((z.kopf && z.kopf.neigung) || 0) * k });
    return p;
  }

  /* ---------- Stufe 2i (02.12.2026, Devin 01.12.: „… öffnest die Glastür, gehst an den Griff, du greifst da dran, öffnest die, gehst weiter, geradeaus ist eine Sanduhr und dann drehst du die Uhr um
     … 5, 10 oder 15 Minuten oder maximal 20 Minuten … klingelt dein Handy … chillige Musik … Klaviermusik … schön weiches Licht“) ----------
     Tür: zu als Grundstand. zurTuer('rein' | 'raus', dann): an die Stelle neben dem Griff gehen, zur Tür drehen, Hand an den Griff (nur der Arm, Sohle flach), aufziehen (22°) bzw. aufdrücken (6°),
     loslassen, dann schwingt die Tür auf 105°, hindurchgehen. Sie schließt erst, wenn die Figur aus ihrem Schwenkbereich ist (Radius 1,22 m plus 0,4 m). Während des Tür-Gangs gilt der Knüppel nicht.
     Reichweite gerechnet: Schulter → Griff höchstens 0,65 m (hinein bei 0°: 0,65 m, bei 22°: 0,45 m; hinaus bei 0°: 0,52 m, bei 6°: 0,61 m); das freie Ende der Tür bleibt 0,3 m vor der Körpermitte.
     Bei „Bewegung reduzieren“ steht die Figur direkt drinnen bzw. draußen, die Tür bleibt zu.
     Sanduhr: antippen → (draußen: Tür-Gang hinein) → vor das Brett → umdrehen (1,2 s; bei „Bewegung reduzieren“ sofort) → Sauna-Blatt mit Ring-Timer. Nur ab 18 (saunaUhrAn), sonst ein Hinweis.
     Zeit nach der Uhr der Wand (Date.now). Dauer 5, 10, 15 oder 20 Minuten, Standard 10, nie über 20. Ende: Gong, Vibration (Schalter „Töne und Vibration“), Hinweis; Bildschirm wach, solange sie läuft.
     Musik: ruhige Klaviermusik, die die App selbst spielt (Web Audio, eigene ruhige Akkordfolge in C-Dur, keine Aufnahme, nichts aus dem Netz), nur in der Kabine, leise, An/Aus gemerkt (dk_sauna_musik),
     folgt dem Ton-Schalter (dk_ton), aus beim Hinausgehen. Licht: hell, mittel, dunkel (dk_sauna_licht, Standard mittel), drinnen gedimmt, draußen wieder wie gebaut. */
  const TUER_AUF = 105 * Math.PI / 180, TUER_ZIEH = 22 * Math.PI / 180, TUER_DRUECK = 6 * Math.PI / 180, SAUNA_DAUERN = [5, 10, 15, 20], SAUNA_MAX_MIN = 20;
  const LICHT_STUFEN = { hell: 1, mittel: 0.5, dunkel: 0.1 };   // Reparatur: dunkel deutlich dunkel (vorher 0,36 sah fast wie mittel aus)
  let tuerAni = null, tuerW = 0;
  const sauna = { nah: 0, stapelT: 0, laeuft: false, start: 0, dauer: 600, fertig: false, kipp: null, drin: false, musikSpielt: false, noten: 0, gongs: 0, vibs: 0, wach: null, testDauer: null, blatt: null, knoepfe: null, hinweis: null, hinweisBis: 0, ringZeit: 0 };
  const lsLies = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, lsSetz = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* voll */ } };
  const tonErlaubt = () => lsLies('dk_ton') !== '0', vibErlaubt = () => lsLies('dk_vibration') !== '0', musikGewaehlt = () => lsLies('dk_sauna_musik') !== '0';
  const lichtStufe = () => (LICHT_STUFEN[lsLies('dk_sauna_licht')] ? lsLies('dk_sauna_licht') : 'mittel');
  const dauerMin = () => { const m = +lsLies('dk_sauna_min'); return SAUNA_DAUERN.includes(m) ? m : 10; };
  sauna.dauer = Math.min(SAUNA_MAX_MIN, dauerMin()) * 60;
  const dauerJetzt = () => (test && sauna.testDauer ? sauna.testDauer : Math.min(SAUNA_MAX_MIN * 60, sauna.dauer));   // nur die Prüfseite darf kürzer (Gong prüfen)
  const tuerScharnier = () => ({ x: SAUNA.tuer[1] - 0.01, z: SAUNA.zMax + 0.01 });
  const tuerMitte = () => (SAUNA.tuer[0] + SAUNA.tuer[1]) / 2;
  const standRein = () => ({ x: SAUNA.tuer[0] - 0.18, z: SAUNA.zMax + 0.58 }), standRaus = () => ({ x: SAUNA.tuer[0] + 0.36, z: SAUNA.zMax - 0.45 }), draussenFrei = () => ({ x: SAUNA.tuer[0] + 0.25, z: SAUNA.zMax + 1.75 });   // draußen außerhalb des Schwenkbereichs, links der offenen Tür, rechts der Liegen
  const sanduhrStelle = () => ({ x: Math.min(SAUNA.xMax - SAUNA.d - 0.2 - 0.36, (SAUNA.brett.x0 + SAUNA.brett.x1) / 2 + 0.375), z: SAUNA.zMin + 0.7 });   // Reparatur: rechts neben der Sanduhr (so sieht die Kamera sie neben der Figur), 35 cm Körper-Rand zur Wand
  const zurSanduhrBlick = () => { const S = sanduhrStelle(), m = sanduhrMitte(SAUNA, GAL_Y); return Math.atan2(m.x - S.x, m.z - S.z); };
  // Griff bei Winkel w: Mitte der Stange (Welt), innen = Griff auf der Innenseite; n = Richtung von der Tür weg zu der Seite, auf der der Griff ist
  const griffPunkt = (w, innen) => { const h = tuerScharnier(), l = SAUNA.tuer[1] - SAUNA.tuer[0] - 0.03 - 0.1, zl = -0.0225 + (innen ? -0.075 : 0.075), s = innen ? -1 : 1;
    return { x: h.x - l * Math.cos(w) + zl * Math.sin(w), y: 1.05, z: h.z + l * Math.sin(w) + zl * Math.cos(w), nx: s * Math.sin(w), nz: s * Math.cos(w) }; };
  function tuerStellen(w) {
    tuerW = w; if (!SAUNA) return; SAUNA.tuerAuf = w; if (saunaTuer) saunaTuer.rotation.y = w;
    if (saunaTuerH) { const k = saunaTuerKiste(SAUNA, -0.05); for (let i = 0; i < 4; i++) saunaTuerH.box[i] = k[i]; }
  }
  const schwenkFrei = () => { const h = tuerScharnier(); return Math.hypot(F.x - h.x, F.z - h.z) > 1.22 + 0.4 || (imSauna(SAUNA, F) && F.z < SAUNA.zMax - 0.45); };
  function zurTuer(art, dann) {
    if (!SAUNA) return;
    if (STILL) {   // „Bewegung reduzieren“: direkt, ohne Tür-Gang; die Tür bleibt zu
      tuerStellen(0); if (ebene !== 'oben') { ebeneWechsel('oben'); trep = null; }
      if (art === 'rein') { F.set(sanduhrStelle().x, GAL_Y, SAUNA.zMax - 0.8); H = zielH = Math.PI; } else { const p = draussenFrei(); F.set(p.x, GAL_Y, p.z); H = zielH = 0; }
      gehV = gehVx = gehVz = 0; legeHalle(F, 0); kameraSofort(); if (dann) dann(); return;
    }
    if (tuerW > 0.02 && schwenkFrei()) tuerStellen(0);   // noch offen von eben: zu, bevor es losgeht
    const A = art === 'rein' ? standRein() : standRaus();
    tuerAni = { art, phase: 'hin', t: 0, hand: 0, dann };
    gang = { punkte: [V(A.x, 0, A.z)], i: 0, v: gehV || 0, dann: () => { if (tuerAni) { tuerAni.phase = 'greifen'; tuerAni.t = 0; zielH = art === 'rein' ? Math.PI : 0; } } };
  }
  function tuerStehen(dt) {   // an der Tür: stehen, zur Tür drehen (der Knüppel gilt nicht); die Tür bewegt sich hier, vor der Pose (sonst hängt die Hand ein Bild hinter dem Griff)
    gehX = gehY = 0; gehV = gehVx = gehVz = 0; tuerTakt(dt); sauna.tuerSchon = true;
    H += klemme(winkelDiff(H, zielH) * Math.min(1, dt * 8), -4 * dt, 4 * dt);
  }
  function tuerTakt(dt) {
    const T = tuerAni;
    if (T) {
      gehX = gehY = 0; T.t += dt;
      const auf = T.art === 'rein' ? TUER_ZIEH : TUER_DRUECK;
      if (T.phase === 'hin' && !gang) T.phase = 'greifen', T.t = 0;
      if (T.phase === 'hin' && T.t > 6) { tuerAni = null; gang = null; return; }   // kommt nicht an die Tür (Hindernis): abbrechen
      if (T.phase === 'greifen') { T.hand = glatt(klemme(T.t / 0.45, 0, 1)); if (T.t >= 0.5) { T.phase = 'ziehen'; T.t = 0; } }
      else if (T.phase === 'ziehen') { tuerStellen(auf * glatt(klemme(T.t / 0.6, 0, 1))); T.hand = 1; if (T.t >= 0.6) { T.phase = 'los'; T.t = 0; } }
      else if (T.phase === 'los') { T.hand = 1 - glatt(klemme(T.t / 0.25, 0, 1)); if (T.t >= 0.3) { T.phase = 'schwung'; T.t = 0; T.w0 = tuerW; T.hand = 0; } }   // erst loslassen, dann schwingt die Tür (gemessen: beim Loslassen im Schwung streifte das Blatt die Hand bis 1,4 cm)
      else if (T.phase === 'schwung') {
        const k = klemme(T.t / 0.55, 0, 1); tuerStellen(T.w0 + (TUER_AUF - T.w0) * (1 - Math.pow(1 - k, 3))); T.hand = 0;
        if (k >= 1) {
          T.phase = 'durch'; T.t = 0; T.hand = 0; const m = tuerMitte(), c1 = SAUNA.zMax;
          const pk = T.art === 'rein' ? [V(m, 0, c1 + 0.45), V(sanduhrStelle().x, 0, c1 - 0.8)] : [V(m, 0, c1 - 0.35), V(m, 0, c1 + 0.55), V(SAUNA.tuer[0] + 0.25, 0, c1 + 0.95), V(draussenFrei().x, 0, draussenFrei().z)];   // hinaus links an der offenen Tür vorbei
          gang = { punkte: pk, i: 0, v: 0, dann: () => { const d = tuerAni && tuerAni.dann; tuerAni = null; if (d) d(); } };
        }
      } else if (T.phase === 'durch' && (!gang || T.t > 8)) { const d = T.dann; tuerAni = null; if (gang && T.t > 8) gang = null; if (d && T.t <= 8) d(); }
    } else if (tuerW > 0 && schwenkFrei()) tuerStellen(Math.max(0, tuerW - dt * TUER_AUF / 0.9));   // zu, sobald der Schwenkbereich frei ist
  }
  function tuerHandPose(pose) {   // Hand am Griff: hinein die rechte Hand am Außengriff, hinaus die rechte Hand am Innengriff (Mitte der Hand 9,5 cm vor der Stange, Hand geschlossen; gemessen: mit 6 cm steckte die Faust 1,4 cm in der Stange, mit 7,8 cm noch 0,7 bis 1,1 cm)
    if (!tuerAni || !(tuerAni.hand > 0) || !pose.hand) return;
    const innen = tuerAni.art === 'raus', g = griffPunkt(tuerW, innen), k = glatt(tuerAni.hand);
    const ziel = V(g.x + g.nx * 0.095 - F.x, g.y, g.z + g.nz * 0.095 - F.z), fl = V(-g.nx, 0, -g.nz), rechts = V(-Math.cos(H), 0, Math.sin(H));
    pose.hand = Object.assign({}, pose.hand, { r: pose.hand.r ? pose.hand.r.clone().lerp(ziel, k) : ziel });
    if (pose.handflaeche) pose.handflaeche = Object.assign({}, pose.handflaeche, { r: pose.handflaeche.r ? pose.handflaeche.r.clone().lerp(fl, k).normalize() : fl });
    pose.ellbogenPol = Object.assign({}, pose.ellbogenPol || {}, { r: V(rechts.x, -0.6, rechts.z).normalize() });
    if (pose.flach) pose.flach = Object.assign({}, pose.flach, { r: null });
    pose.faust = Object.assign({}, pose.faust || {}, { r: true });   // geschlossene Hand dicht am Griff (gemessen: offene Finger reichten bis 2,2 cm ins Glas)
  }
  // Sanduhr und Timer
  function zurSanduhr() {
    if (!saunaUhrAn) { saunaHinweis('Die Sanduhr gibt es ab 18. Schau dich gern in Ruhe um.'); return; }
    const S = sanduhrStelle(), drehen = () => { zielH = zurSanduhrBlick(); sanduhrDrehen(); };
    if (STILL) { if (ebene !== 'oben') { ebeneWechsel('oben'); trep = null; } tuerStellen(0); F.set(S.x, GAL_Y, S.z); H = zielH = zurSanduhrBlick(); gehV = gehVx = gehVz = 0; legeHalle(F, 0); kameraSofort(); return sanduhrDrehen(); }
    if (ebene !== 'oben') { saunaNach = 'sanduhr'; return zurTreppe(); }
    if (imSauna(SAUNA, F)) { gang = { punkte: [V(S.x, 0, Math.min(F.z, SAUNA.zMax - 0.7)), V(S.x, 0, S.z)], i: 0, v: gehV || 0, dann: drehen }; return; }
    const G = halle.galerie, xg = G.xMax - 1.3, pk = [];
    if (F.z > G.zMax - 0.6) pk.push(V(F.x, 0, G.zMax - 1.0));
    if (F.z > SAUNA.zMax + 3.5 || F.x < xg - 0.3) pk.push(V(Math.max(F.x, xg), 0, Math.min(F.z, G.zMax - 1.0)));
    pk.push(V(xg, 0, SAUNA.zMax + 1.0));
    gang = { punkte: pk, i: 0, v: gehV || 0, dann: () => zurTuer('rein', () => { gang = { punkte: [V(S.x, 0, S.z)], i: 0, v: 0, dann: drehen }; }) };
  }
  function sanduhrDrehen() {   // umdrehen: 1,2 s, der Sand fällt mit dem Glas; danach läuft er oben aus
    if (!saunaUhrAn || sauna.kipp) return;
    if (STILL) { timerStart(); return; }
    sanduhrStellen(1, 0, false); sauna.kipp = { t: 0 };
  }
  function timerStart() {
    if (!saunaUhrAn) return;
    sauna.laeuft = true; sauna.fertig = false; sauna.start = Date.now(); sanduhrStellen(0, 0, true); wachHalten(true); blattZeigen(true); musikPruefen();
  }
  function timerStopp(fertig) {
    if (!sauna.laeuft && !fertig) return;
    sauna.laeuft = false; sauna.fertig = !!fertig; wachHalten(false);
    if (fertig) { sanduhrStellen(1, 0, false); if (tonErlaubt() && gong()) sauna.gongs++; if (vibErlaubt() && navigator.vibrate) { try { navigator.vibrate([220, 120, 220, 120, 420]); sauna.vibs++; } catch (e) { /* nicht möglich */ } } blattZeigen(true); }
    ringZeichnen(true);
  }
  function wachHalten(an) {
    try {
      if (an && !sauna.wach && navigator.wakeLock) navigator.wakeLock.request('screen').then((l) => { if (!sauna.laeuft) { l.release(); return; } sauna.wach = l; l.addEventListener('release', () => { sauna.wach = null; }); }, () => {});
      if (!an && sauna.wach) { sauna.wach.release(); sauna.wach = null; }
    } catch (e) { /* ohne Wachhalten */ }
  }
  const wachWieder = () => { if (document.visibilityState === 'visible' && sauna.laeuft) wachHalten(true); };
  if (SAUNA) document.addEventListener('visibilitychange', wachWieder);
  // Klang: eigener AudioContext, erst nach einer Berührung frei (iPhone); Musik und Gong nur mit Ton-Schalter an
  let saunaAudio = null, musikBus = null, musikNaechste = 0, musikSchritt = 0, musikUhr = null;
  function audioBereit() {
    try {
      if (!saunaAudio) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; saunaAudio = new AC(); }
      if (saunaAudio.state !== 'running') saunaAudio.resume().catch(() => {});
      return saunaAudio;
    } catch (e) { return null; }
  }
  const audioFreigabe = () => { if ((sauna.drin && musikGewaehlt() && tonErlaubt()) || sauna.laeuft) { audioBereit(); musikPruefen(); } };
  if (SAUNA) ['touchend', 'pointerup', 'click', 'keydown'].forEach((art) => document.addEventListener(art, audioFreigabe, { capture: true, passive: true }));
  function gong() {
    const a = audioBereit(); if (!a) return false;
    const t = a.currentTime + 0.05;
    for (const [f, l, d] of [[196, 0.3, 4.5], [392.6, 0.16, 3.2], [589, 0.08, 2.4], [785, 0.05, 1.8]]) {
      const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(a.destination);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(l, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.start(t); o.stop(t + d + 0.1);
    }
    return true;
  }
  const mton = (n) => 440 * Math.pow(2, (n - 69) / 12);
  // ruhige Akkordfolge (C-Dur, 64 Schläge je Minute): Bass, gebrochener Akkord, darüber wenige Melodietöne. Eigene Folge, keine Aufnahme.
  const MUSIK = [[48, [52, 55, 59, 64], [76, null, 79, null]], [45, [52, 55, 60, 64], [72, null, 76, 74]], [41, [48, 52, 57, 60], [69, null, 72, null]], [43, [50, 55, 59, 62], [71, null, 74, null]],
    [48, [52, 55, 59, 64], [76, 74, 72, null]], [40, [47, 52, 55, 59], [71, null, 67, null]], [41, [48, 53, 57, 60], [69, null, 72, 71]], [43, [50, 53, 55, 59], [74, null, null, null]]];
  function klavier(t, f, laut, lang) {
    const a = saunaAudio, g = a.createGain(), o1 = a.createOscillator(), o2 = a.createOscillator(), g2 = a.createGain();
    o1.type = 'triangle'; o1.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.002; g2.gain.value = 0.3;
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(musikBus);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(laut, t + 0.012); g.gain.exponentialRampToValueAtTime(laut * 0.3, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + lang);
    o1.start(t); o2.start(t); o1.stop(t + lang + 0.05); o2.stop(t + lang + 0.05); sauna.noten++;
  }
  function musikPlanen() {   // 1 s voraus planen; ein Takt = 4 Schläge
    const a = saunaAudio; if (!a || !musikBus) return;
    const SCHLAG = 60 / 64;
    if (musikNaechste < a.currentTime) musikNaechste = a.currentTime + 0.1;
    while (musikNaechste < a.currentTime + 1.0) {
      const takt = MUSIK[Math.floor(musikSchritt / 8) % MUSIK.length], i = musikSchritt % 8, t = musikNaechste;
      if (i === 0) klavier(t, mton(takt[0]), 0.16, 3.4);
      klavier(t, mton(takt[1][[0, 1, 2, 3, 2, 1, 2, 3][i]]), 0.07, 1.6);
      if (i % 2 === 0 && takt[2][i / 2] != null) klavier(t, mton(takt[2][i / 2]), 0.11, 2.2);
      musikSchritt++; musikNaechste += SCHLAG / 2;
    }
  }
  function musikPruefen() {   // spielt genau dann, wenn die Figur in der Kabine ist, Musik gewählt ist und der Ton-Schalter an ist
    const soll = sauna.drin && musikGewaehlt() && tonErlaubt();
    if (soll && !sauna.musikSpielt) {
      const a = audioBereit(); if (!a) return;
      if (!musikBus) { musikBus = a.createGain(); musikBus.gain.value = 0.5; const tief = a.createBiquadFilter(); tief.type = 'lowpass'; tief.frequency.value = 2600; const hall = a.createDelay(1); hall.delayTime.value = 0.29;
        const rueck = a.createGain(); rueck.gain.value = 0.28; const nass = a.createGain(); nass.gain.value = 0.22; musikBus.connect(tief); tief.connect(a.destination); tief.connect(hall); hall.connect(rueck); rueck.connect(hall); hall.connect(nass); nass.connect(a.destination); }
      musikBus.gain.cancelScheduledValues(a.currentTime); musikBus.gain.setValueAtTime(0.5, a.currentTime);
      sauna.musikSpielt = true; musikNaechste = 0; musikPlanen(); musikUhr = setInterval(musikPlanen, 250);
    } else if (!soll && sauna.musikSpielt) {
      sauna.musikSpielt = false; clearInterval(musikUhr); musikUhr = null;
      try { musikBus.gain.setTargetAtTime(0.0001, saunaAudio.currentTime, 0.15); } catch (e) { /* schon still */ }
    }
    knoepfeZeichnen();
  }
  function saunaStill() { sauna.drin = false; musikPruefen(); timerStopp(false); wachHalten(false); }
  function saunaAufraeumen() {
    saunaStill(); document.removeEventListener('visibilitychange', wachWieder);
    ['touchend', 'pointerup', 'click', 'keydown'].forEach((art) => document.removeEventListener(art, audioFreigabe, { capture: true }));
    try { if (saunaAudio) saunaAudio.close(); } catch (e) { /* schon zu */ } saunaAudio = null; musikBus = null;
  }
  // Blatt und Knöpfe (eigene Elemente im Gym, ruhig, ohne Bewegung)
  const knopfStil = 'font:600 14px/1.2 system-ui,sans-serif;color:#fff;background:rgba(255,190,120,0.16);border:1px solid rgba(255,190,120,0.45);border-radius:999px;padding:9px 14px;min-height:40px;cursor:pointer';
  const wahlStil = (an) => knopfStil + (an ? ';background:rgba(255,179,107,0.9);color:#1d140c;border-color:transparent' : '');
  function saunaHinweis(text) {
    if (!sauna.hinweis) { const e = document.createElement('div'); e.className = 'raum-sauna-hinweis'; e.setAttribute('role', 'status');
      e.style.cssText = 'position:absolute;left:max(12px,calc(50% - 220px));right:max(116px,calc(50% - 220px));top:200px;z-index:8;pointer-events:none;background:rgba(20,14,10,0.86);color:#fff;border-radius:14px;padding:10px 14px;font:500 14px/1.35 system-ui,sans-serif;text-align:center';
      wurzel.append(e); sauna.hinweis = e; }
    sauna.hinweis.textContent = text; sauna.hinweis.style.display = ''; sauna.hinweisBis = Date.now() + 5000; saunaStapel();
  }
  function knoepfeZeichnen() {
    const k = sauna.knoepfe; if (!k) return;
    k.style.display = sauna.drin && !(sauna.blatt && sauna.blatt.style.display !== 'none') ? 'flex' : 'none';
    k.querySelector('[data-k="uhr"]').style.display = saunaUhrAn ? '' : 'none';
    const m = k.querySelector('[data-k="musik"]'); m.textContent = 'Musik: ' + (musikGewaehlt() ? 'an' : 'aus'); m.setAttribute('aria-pressed', String(musikGewaehlt()));
    k.querySelector('[data-k="licht"]').textContent = 'Licht: ' + lichtStufe(); saunaStapel();
  }
  function knoepfeBauen() {
    if (sauna.knoepfe) return;
    const k = document.createElement('div'); k.className = 'raum-sauna-knoepfe';
    k.style.cssText = 'position:absolute;left:max(12px,calc(50% - 400px));right:max(116px,calc(50% - 400px));top:122px;z-index:6;display:none;justify-content:center;gap:8px;flex-wrap:wrap;pointer-events:none';   // Reparatur: rechts Platz für die Knöpfe am Rand (wie die Sauna-Uhr)
    const b = (key, text, fn) => { const e = document.createElement('button'); e.type = 'button'; e.dataset.k = key; e.textContent = text; e.style.cssText = knopfStil + ';pointer-events:auto;background:rgba(20,14,10,0.6)'; e.addEventListener('click', (ev) => { ev.stopPropagation(); fn(); }); k.append(e); return e; };
    b('uhr', 'Sanduhr', () => { if (sauna.laeuft || sauna.fertig) blattZeigen(true); else zurSauna('sanduhr'); });
    b('musik', 'Musik', () => { lsSetz('dk_sauna_musik', musikGewaehlt() ? '0' : '1'); audioBereit(); musikPruefen(); });
    b('licht', 'Licht', () => { const n = Object.keys(LICHT_STUFEN), i = n.indexOf(lichtStufe()); lsSetz('dk_sauna_licht', n[(i + 1) % n.length]); lichtAnwenden(); knoepfeZeichnen(); blattWerte(); });
    wurzel.append(k); sauna.knoepfe = k;
  }
  const lichtAnwenden = () => saunaDimmen(sauna.drin ? LICHT_STUFEN[lichtStufe()] : 1);
  const RING_U = 2 * Math.PI * 52;
  function blattBauen() {
    if (sauna.blatt) return;
    const e = document.createElement('div'); e.className = 'raum-sauna-blatt'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Sanduhr');
    e.style.cssText = 'position:absolute;left:max(10px,calc(50% - 230px));right:max(10px,calc(50% - 230px));bottom:calc(10px + env(safe-area-inset-bottom));z-index:9;display:none;flex-direction:column;align-items:center;gap:10px;max-height:calc(100% - 140px);overflow:auto;background:rgba(20,14,10,0.9);color:#fff;border:1px solid rgba(255,190,120,0.3);border-radius:22px;padding:14px 14px 12px;font:500 14px/1.35 system-ui,sans-serif;box-sizing:border-box';
    const kopf = document.createElement('div'); kopf.style.cssText = 'display:flex;width:100%;align-items:center;justify-content:space-between';
    const titel = document.createElement('strong'); titel.textContent = 'Sanduhr'; titel.style.cssText = 'font:700 17px/1.2 system-ui,sans-serif';
    const zu = document.createElement('button'); zu.type = 'button'; zu.textContent = 'Schließen'; zu.style.cssText = knopfStil; zu.addEventListener('click', (ev) => { ev.stopPropagation(); blattZeigen(false); });
    kopf.append(titel, zu);
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 120 120'); svg.setAttribute('width', '128'); svg.setAttribute('height', '128'); svg.setAttribute('aria-hidden', 'true');
    const kreis = (farbe) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', '60'); c.setAttribute('cy', '60'); c.setAttribute('r', '52'); c.setAttribute('fill', 'none'); c.setAttribute('stroke', farbe); c.setAttribute('stroke-width', '8'); svg.append(c); return c; };
    kreis('rgba(255,255,255,0.14)'); const ring = kreis('#FFB36B'); ring.setAttribute('stroke-linecap', 'round'); ring.setAttribute('transform', 'rotate(-90 60 60)'); ring.setAttribute('stroke-dasharray', String(RING_U));
    const rmitte = document.createElement('div'); rmitte.style.cssText = 'position:relative;width:128px;height:128px';
    const zeit = document.createElement('div'); zeit.setAttribute('aria-live', 'polite'); zeit.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font:700 26px/1.1 system-ui,sans-serif';
    const zeitKlein = document.createElement('small'); zeitKlein.style.cssText = 'font:500 12px/1.2 system-ui,sans-serif;opacity:0.8;margin-top:2px';
    rmitte.append(svg, zeit);
    const fertig = document.createElement('p'); fertig.style.cssText = 'margin:0;text-align:center;font:600 15px/1.35 system-ui,sans-serif;color:#FFD3A1;display:none';
    const dauer = document.createElement('div'); dauer.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;justify-content:center'; dauer.setAttribute('role', 'group'); dauer.setAttribute('aria-label', 'Dauer');
    for (const m of SAUNA_DAUERN) { const c = document.createElement('button'); c.type = 'button'; c.dataset.min = String(m); c.textContent = m + ' Min'; c.addEventListener('click', (ev) => { ev.stopPropagation(); dauerSetzen(m); }); dauer.append(c); }
    const reihe = document.createElement('div'); reihe.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;justify-content:center';
    const los = document.createElement('button'); los.type = 'button'; los.addEventListener('click', (ev) => { ev.stopPropagation(); if (sauna.laeuft) timerStopp(false); else { sauna.fertig = false; if (imSauna(SAUNA, F)) sanduhrDrehen(); else zurSauna('sanduhr'); } blattWerte(); });
    const musik = document.createElement('button'); musik.type = 'button'; musik.addEventListener('click', (ev) => { ev.stopPropagation(); lsSetz('dk_sauna_musik', musikGewaehlt() ? '0' : '1'); audioBereit(); musikPruefen(); blattWerte(); });
    const licht = document.createElement('button'); licht.type = 'button'; licht.addEventListener('click', (ev) => { ev.stopPropagation(); const n = Object.keys(LICHT_STUFEN), i = n.indexOf(lichtStufe()); lsSetz('dk_sauna_licht', n[(i + 1) % n.length]); lichtAnwenden(); blattWerte(); knoepfeZeichnen(); });
    reihe.append(los, musik, licht);
    const klein = document.createElement('p'); klein.style.cssText = 'margin:0;font:500 12px/1.35 system-ui,sans-serif;opacity:0.8;text-align:center';
    klein.textContent = 'Bei Herz-, Kreislauf- oder Blutdruckproblemen nur mit ärztlicher Freigabe. Das Handy klingelt nur, solange die App offen ist.';
    e.append(kopf, rmitte, fertig, dauer, reihe, klein); wurzel.append(e);
    sauna.blatt = e; sauna.b = { ring, zeit, zeitKlein, fertig, dauer, los, musik, licht };
  }
  function dauerSetzen(min) {   // 5, 10, 15 oder 20 Minuten, nie mehr als 20
    const m = Math.min(SAUNA_MAX_MIN, SAUNA_DAUERN.includes(+min) ? +min : 10); lsSetz('dk_sauna_min', String(m)); sauna.dauer = m * 60; blattWerte(); ringZeichnen(true); return m;
  }
  function blattWerte() {
    const b = sauna.b; if (!b) return;
    for (const c of b.dauer.children) { const an = +c.dataset.min === Math.round(sauna.dauer / 60); c.style.cssText = wahlStil(an); c.setAttribute('aria-pressed', String(an)); }
    b.los.textContent = sauna.laeuft ? 'Stopp' : 'Sanduhr umdrehen'; b.los.style.cssText = wahlStil(!sauna.laeuft);
    b.musik.textContent = 'Musik: ' + (musikGewaehlt() ? 'an' : 'aus'); b.musik.style.cssText = knopfStil; b.musik.setAttribute('aria-pressed', String(musikGewaehlt()));
    b.licht.textContent = 'Licht: ' + lichtStufe(); b.licht.style.cssText = knopfStil;
    b.fertig.style.display = sauna.fertig ? '' : 'none'; b.fertig.textContent = 'Fertig! Raus aus der Sauna, langsam abkühlen und trinken.';
  }
  function ringZeichnen(sofort) {
    const b = sauna.b; if (!b || !sauna.blatt || sauna.blatt.style.display === 'none') return;
    const jetzt = Date.now(); if (!sofort && jetzt - sauna.ringZeit < 250) return; sauna.ringZeit = jetzt;
    const D = dauerJetzt(), vorbei = sauna.laeuft ? Math.min(D, (jetzt - sauna.start) / 1000) : sauna.fertig ? D : 0, rest = Math.max(0, D - vorbei), s = Math.ceil(rest);
    b.ring.setAttribute('stroke-dashoffset', String(RING_U * (vorbei / D)));
    b.zeit.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); b.zeitKlein.textContent = 'von ' + Math.round(sauna.dauer / 60) + ' Min'; b.zeit.append(b.zeitKlein);
  }
  function blattZeigen(an) {
    if (an && !saunaUhrAn) return;
    blattBauen(); sauna.blatt.style.display = an ? 'flex' : 'none'; if (an) { blattWerte(); ringZeichnen(true); } knoepfeZeichnen(); saunaStapel();
  }
  function saunaTakt(dt) {   // jedes Bild: Tür, Hinein/Hinaus, Sanduhr, Timer, Hinweis
    if (!SAUNA) return;
    if (!sauna.tuerSchon) tuerTakt(dt); sauna.tuerSchon = false;
    // Tür von Hand: vor der zugen Tür stehen und zur Tür drücken → Tür-Gang
    if (!tuerAni && !gang && !sitzt && !trep && modus === 'gehen' && ebene === 'oben' && tuerW < 0.02) {
      const st = Math.hypot(gehX, gehY), m = tuerMitte(), c1 = SAUNA.zMax;
      if (st > 0.3 && Math.abs(F.x - m) < 0.7) {
        const sz = (-gehX * Math.sin(kamW) + gehY * Math.cos(kamW)) / st;
        if (sz < -0.6 && F.z > c1 + 0.3 && F.z < c1 + 1.0) zurTuer('rein', null);
        else if (sz > 0.6 && F.z < c1 - 0.3 && F.z > c1 - 1.0) zurTuer('raus', null);
      }
    }
    const drin = ebene === 'oben' && imSauna(SAUNA, F);
    if (drin !== sauna.drin) {
      sauna.drin = drin; knoepfeBauen(); lichtAnwenden();
      if (!drin) { timerStopp(false); blattZeigen(false); sauna.fertig = false; }
      musikPruefen();
    }
    if (sauna.kipp) {   // umdrehen
      sauna.kipp.t += dt; const k = glatt(klemme(sauna.kipp.t / 1.2, 0, 1)); sanduhrStellen(1, Math.PI * k, false);
      if (k >= 1) { sauna.kipp = null; timerStart(); }
    } else if (sauna.laeuft) {
      const D = dauerJetzt(), p = Math.min(1, (Date.now() - sauna.start) / 1000 / D);
      sanduhrStellen(STILL ? Math.floor(p * 60) / 60 : p, 0, true); ringZeichnen(false);
      if (p >= 1) timerStopp(true);
    }
    if (sauna.hinweis && sauna.hinweisBis && Date.now() > sauna.hinweisBis) { sauna.hinweis.style.display = 'none'; sauna.hinweisBis = 0; }
    // Reparatur: Kamera nah an die Sanduhr, solange sie kippt (nicht bei „Bewegung reduzieren“); Stapel oben alle 0,25 s
    sauna.nah += ((sauna.kipp && !STILL ? 1 : 0) - sauna.nah) * Math.min(1, dt * (sauna.kipp ? 4 : 2.5)); saunaKameraNah(sauna.nah < 0.002 ? 0 : sauna.nah);
    sauna.stapelT -= dt; if (sauna.stapelT <= 0) { sauna.stapelT = 0.25; saunaStapel(); }
  }
  function saunaStapel() {   // oben untereinander: Banner „Nächste Station“, Sauna-Uhr mit Hinweis, Knöpfe, Hinweis; das Blatt endet darunter (nichts überdeckt etwas)
    const sichtbar = (e) => !!e && e.style.display !== 'none' && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const wr = wurzel.getBoundingClientRect(); let y = 74;
    const unter = (e) => { const r = e.getBoundingClientRect(); return r.height ? Math.round(r.bottom - wr.top + 8) : y; };
    const ban = document.querySelector('.raum-naechste'); if (ban) y = Math.max(y, 74 + Math.max(ban.offsetHeight || 0, wr.width < 400 ? 66 : 44) + 8); if (sichtbar(ban)) y = Math.max(y, unter(ban));   // Platz für das Banner immer frei (es blendet nach dem Hinausgehen erst ein)   // auch beim Ein- und Ausblenden (das Banner hängt nicht in wurzel)
    for (const e of [uhr.el, sauna.knoepfe, sauna.hinweis]) if (sichtbar(e)) { e.style.top = y + 'px'; if (e === sauna.hinweis) e.style.bottom = 'auto'; y = unter(e); }
    if (sichtbar(sauna.blatt)) {   // das Blatt endet unter dem Stapel und unter den Knöpfen am oberen Rand (z. B. „?“)
      let grenze = y; for (const b of wurzel.querySelectorAll('button')) { if (sauna.blatt.contains(b) || (sauna.knoepfe && sauna.knoepfe.contains(b)) || !b.getClientRects().length) continue; const r = b.getBoundingClientRect(); if (r.height && r.top - wr.top < wr.height * 0.45) grenze = Math.max(grenze, Math.round(r.bottom - wr.top + 8)); }
      sauna.blatt.style.maxHeight = 'calc(100% - ' + (grenze + 10) + 'px)'; }
  }

  /* ---------- Stufe 2j: Rekord-Wand (Devin 30.11./02.12.). Antippen oder im Kreis davor stehen bleiben → Blatt mit den Weltrekorden (Zahl, Art, Stand, Quelle beschrieben).
     Vergleich mit dem besten 1er nur, wenn rekordVergleichErlaubt (ab 18, Plan erlaubt Maximalversuche, Level ab 3); sonst dein Rekord in Wiederholungen und ein ruhiger Satz.
     Kein Aufruf zu einem Versuch, keine Namen. Das Gym pausiert, solange das Blatt offen ist. Bei „Bewegung reduzieren“ direkt vor der Wand. ---------- */
  const rekord = { blatt: null, offenIn: 0, sperre: false, zeit: 0 };
  const rekordLies = (k) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  function zurRekord() {
    const RW = rekordWand; if (!RW || aktiv != null) return;
    const S = RW.stand;
    if (STILL) { if (ebene !== 'oben') { ebeneWechsel('oben'); trep = null; } F.set(S.x, GAL_Y, S.z); H = zielH = -Math.PI / 2; kamW = Math.PI / 2; gehV = gehVx = gehVz = 0; legeHalle(F, 0); kameraSofort(); return rekordBlatt(true); }
    if (ebene !== 'oben') { saunaNach = 'rekord'; return zurTreppe(); }
    const G = halle.galerie, xg = G.xMax - 1.3, weiter = () => { gang = { punkte: pk, i: 0, v: gehV || 0, dann: () => { zielH = -Math.PI / 2; rekord.offenIn = 0.6; } }; }, pk = [];
    if (F.z > G.zMax - 0.6) pk.push(V(F.x, 0, G.zMax - 1.0));
    if (F.z < S.z - 2.5) pk.push(V(Math.max(F.x, xg), 0, F.z), V(xg, 0, S.z));
    pk.push(V(S.x, 0, S.z));
    if (SAUNA && imSauna(SAUNA, F)) return zurTuer('raus', () => { pk.length = 0; pk.push(V(xg, 0, F.z), V(xg, 0, S.z), V(S.x, 0, S.z)); weiter(); });
    weiter();
  }
  function rekordTakt(dt) {
    const RW = rekordWand; if (!RW) return;
    if (rekord.offenIn > 0) { if (performance.now() - kamHand > 1500) kamW += winkelDiff(kamW, Math.PI / 2) * Math.min(1, dt * 6); rekord.offenIn -= dt; if (rekord.offenIn <= 0) rekordBlatt(true); return; }
    if (modus !== 'gehen' || ebene !== 'oben' || gang || sitzt || tuerAni) { rekord.zeit = 0; return; }
    const im = Math.hypot(F.x - RW.stand.x, F.z - RW.stand.z) < 0.4;
    if (!im) { rekord.sperre = false; rekord.zeit = 0; return; }
    if (rekord.sperre || gehX || gehY || gehV > 0.05) { rekord.zeit = 0; return; }
    rekord.zeit += dt; if (rekord.zeit > 0.45) { rekord.zeit = 0; zielH = -Math.PI / 2; rekord.offenIn = 0.6; }
  }
  function rekordBlattBauen() {
    const hell = !GOLD, fg = hell ? '#1A1C20' : '#FFFFFF', leise = hell ? '#555B66' : '#B9BEC8', bg = hell ? 'rgba(250,250,252,0.97)' : 'rgba(14,15,19,0.94)', akz = hell ? hexMisch(WA, '#000000', 0.25) : WHELL, linie = hell ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.12)';
    const e = document.createElement('div'); e.className = 'raum-rekord-blatt'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Weltrekorde');
    e.style.cssText = 'position:absolute;left:max(10px,calc(50% - 240px));right:max(10px,calc(50% - 240px));bottom:calc(10px + env(safe-area-inset-bottom));z-index:9;display:none;flex-direction:column;gap:10px;overflow:auto;background:' + bg + ';color:' + fg + ';border-radius:22px;padding:14px 16px 12px;font:500 14px/1.4 system-ui,sans-serif;box-sizing:border-box;box-shadow:0 8px 30px rgba(0,0,0,0.35)';
    const el2 = (tag, css, text) => { const x = document.createElement(tag); if (css) x.style.cssText = css; if (text != null) x.textContent = text; return x; };
    const kopf = el2('div', 'display:flex;align-items:center;justify-content:space-between;gap:10px');
    const zu = el2('button', 'font:600 14px/1.2 system-ui,sans-serif;color:' + fg + ';background:transparent;border:1px solid ' + linie + ';border-radius:999px;padding:9px 14px;min-height:40px;cursor:pointer', 'Schließen'); zu.type = 'button';
    zu.addEventListener('click', (ev) => { ev.stopPropagation(); rekordBlatt(false); });
    kopf.append(el2('strong', 'font:700 18px/1.2 system-ui,sans-serif', 'Weltrekorde'), zu); e.append(kopf);
    const vergleich = rekordVergleichErlaubt(rekordLies);
    e.append(el2('p', 'margin:0;color:' + leise, "Offizielle Weltrekorde im Kraftdreikampf ohne Ausrüstung (Classic), offene Altersklasse. Gezeigt ist jeweils der höchste Rekord über alle Gewichtsklassen."));
    for (const r of REKORDE) {
      const box = el2('section', 'border-top:1px solid ' + linie + ';padding-top:10px;display:flex;flex-direction:column;gap:6px'); box.dataset.rekord = r.id;
      box.append(el2('strong', 'font:700 16px/1.2 system-ui,sans-serif', r.name), el2('small', 'color:' + leise, r.art + ' · Stand ' + r.stand));
      for (const [k, wer] of [['m', 'Männer'], ['f', 'Frauen']]) if (r[k]) { const z = el2('div', 'display:flex;justify-content:space-between;gap:8px;align-items:baseline');
        z.append(el2('span', '', wer + ', ' + r[k].klasse), el2('strong', 'font:800 20px/1.1 system-ui,sans-serif;color:' + akz + ';white-space:nowrap', kgText(r[k].kg))); box.append(z); }
      const eig = rekordEigene(rekordLies, r.bl);
      if (r.bl && vergleich && eig.einer) {
        box.dataset.vergleich = 'balken';
        box.append(el2('span', 'margin-top:2px', 'Dein bester 1er: ' + String(eig.einer.kg).replace('.', ',') + ' kg'));
        for (const [k, wer] of [['m', 'Männer'], ['f', 'Frauen']]) if (r[k]) { const p = Math.min(100, Math.round(eig.einer.kg / r[k].kg * 100));
          const zeile = el2('div', 'display:flex;align-items:center;gap:8px'), bahn = el2('div', 'flex:1;height:8px;border-radius:99px;background:' + linie + ';overflow:hidden'), fuell = el2('div', 'height:100%;width:' + p + '%;background:' + akz + ';border-radius:99px');
          bahn.append(fuell); zeile.append(el2('small', 'min-width:4.5em;color:' + leise, wer), bahn, el2('small', 'min-width:3.2em;text-align:right', p + ' %')); zeile.setAttribute('aria-label', p + ' Prozent vom Weltrekord der ' + wer); box.append(zeile); }
      } else if (r.bl) {
        box.dataset.vergleich = 'info';
        box.append(el2('span', 'margin-top:2px', eig.beste ? 'Dein Rekord: ' + String(eig.beste.kg).replace('.', ',') + ' kg × ' + eig.beste.w + (eig.beste.w === 1 ? ' Wiederholung' : ' Wiederholungen') : (vergleich ? 'Noch kein 1er eingetragen.' : 'Noch kein Rekord eingetragen.')));
      }
      box.append(el2('small', 'color:' + leise, 'Quelle: ' + r.quelle + ', Stand ' + r.stand));
      e.append(box);
    }
    if (!vergleich) e.append(el2('p', 'margin:0;border-top:1px solid ' + linie + ';padding-top:10px', 'Weltrekorde stellen Profis unter Wettkampfregeln auf. Dein Ziel ist sauberes Training.'));
    e.append(el2('small', 'color:' + leise, 'Keine Namen, nur Zahlen. Alles bleibt auf diesem Handy.'));
    wurzel.append(e); rekord.blatt = e; rekord.vergleich = vergleich;
  }
  function rekordBlatt(an) {
    if (an) {
      if (rekord.blatt) { rekord.blatt.remove(); rekord.blatt = null; }   // jedes Mal neu: Alter, Plan und Bestleistungen können sich geändert haben
      rekordBlattBauen(); const b = rekord.blatt, wr = wurzel.getBoundingClientRect(); let grenze = 74;
      for (const k of wurzel.querySelectorAll('button')) { if (b.contains(k) || !k.getClientRects().length) continue; const r = k.getBoundingClientRect(); if (r.height && r.top - wr.top < wr.height * 0.45) grenze = Math.max(grenze, Math.round(r.bottom - wr.top + 8)); }
      const ban = document.querySelector('.raum-naechste'); if (ban && ban.getClientRects().length) grenze = Math.max(grenze, Math.round(ban.getBoundingClientRect().bottom - wr.top + 8));
      b.style.maxHeight = 'calc(100% - ' + (grenze + 10) + 'px)'; b.style.display = 'flex'; b.classList.add('offen'); rekord.sperre = true;
    } else if (rekord.blatt) { rekord.blatt.classList.remove('offen'); rekord.blatt.style.display = 'none'; }
  }

  /* ---------- Glas hält dicht (27.11.2026, Strand-Gym Stufe 1, Devin: „Die Glasscheiben sollen auch realistisch wirken, du kannst da nicht durchlaufen. Du kannst aber nah an die Scheibe
     gehen, aber nicht durch die Scheibe, und kein Körperteil kann durch die Scheibe gehen.“) ----------
     Eine Scheibe ist eine Ebene in der Halle: nx·x + nz·z ≤ d gilt für alles vom Körper (die Normale zeigt aus der Halle hinaus), von und bis begrenzen sie längs. Stufe 2 und 3 hängen weitere an.
     Der Körper wird über seine Gelenkpunkte gemessen, um jeden Punkt liegt „Fleisch“ (FLEISCH, gegen das echte Netz der Figur geprüft: werkzeug/pruefe-glas.js). Drei Regeln greifen ineinander:
     1. weich heran: Je näher die Figur der Scheibe kommt, desto langsamer wird sie (kein Aufprall), bis Oberkörper, Arme und Kopf gerade noch davor Platz haben (mindestens 30 cm ab Körpermitte).
     2. kurze Schritte: Vor der Scheibe werden die Schritte so kurz, dass die Fußspitze davor bleibt (siehe schrittL im Bildlauf).
     3. Sicherung: Reicht nach dem Stellen der Figur doch ein Punkt über die Scheibe (schnelle Drehung, Armschwung), rückt die ganze Figur in diesem Bild so weit zurück. */
  const scheiben = [{ name: 'glasfront', nx: 1, nz: 0, d: BREITE / 2 - WAND_D / 2 - 0.02, von: zEnde, bis: zAnfang, ober: 0.3 }];   // Glasfront rechts: Innenseite von Sockel und Sprossen
  const FLEISCH = { kopf: 0.19, brust: 0.26, becken: 0.23, schulter: 0.17, ellbogen: 0.12, handgelenk: 0.09, hand: 0.16, huefte: 0.18, knie: 0.13, ferse: 0.11, zehe: 0.16 };   // gemessen (pruefe-glas.js): reicht überall mindestens 3 cm weiter als das echte Netz (Reserve für Stoff und Muskelspiel, die erst der Grafikchip rechnet)
  // Wie weit der Körper von der Figurmitte aus in Richtung (nx, nz) reicht. g: Gelenkpunkte aus gelenke(), um die Figurmitte, in Hallenrichtung (beim Gehen liegt die Halle ungedreht). unten: auch Beine und Füße
  const koerperWeite = (g, nx, nz, unten) => {
    let w = -1e9; const p = (v, r) => { if (v) { const e = v.x * nx + v.z * nz + r + 0.05 * klemme((vGlatt - JOGG_OBEN) / (JOGG - JOGG_OBEN), 0, 1); if (e > w) w = e;   /* Stufe 2k: im schnellen Lauf bis 5 cm mehr */ } };
    p(g.kopf, FLEISCH.kopf); p(g.brust, FLEISCH.brust); p(g.becken, FLEISCH.becken);
    for (const s of ['l', 'r']) {
      p(g.schulter && g.schulter[s], FLEISCH.schulter); p(g.ellbogen && g.ellbogen[s], FLEISCH.ellbogen); p(g.handgelenk && g.handgelenk[s], FLEISCH.handgelenk); p(g.hand && g.hand[s], FLEISCH.hand);
      if (unten) { p(g.huefte && g.huefte[s], FLEISCH.huefte); p(g.knie && g.knie[s], FLEISCH.knie); p(g.ferse && g.ferse[s], FLEISCH.ferse); p(g.zehe && g.zehe[s], FLEISCH.zehe); }
    }
    return w;
  };
  // Stufe 2c: Eine Scheibe gilt nur auf ihrer Ebene (ohne Angabe unten) und längs mit dem Spielraum rand (ohne Angabe 1 m über die Enden; die Geländer oben enden genau, sonst schlössen sie die Brücke)
  const anScheibe = (s) => { if ((s.ebene || 'unten') !== ebene) return false; const t = -s.nz * F.x + s.nx * F.z, a = Math.min(s.von, s.bis), b = Math.max(s.von, s.bis), r = s.rand == null ? 1 : s.rand; return t > a - r && t < b + r; };
  if (halle.galerie && halle.treppe) {   // Stufe 2c: Glasgeländer oben (Kante zur Halle, vorn neben dem Absatz, Absatz zur Säule hin, Stück zwischen Treppe und Wand), Innenseite 2 cm vor dem Glas
    const G = halle.galerie, B = halle.treppe.bruecke, gkx = G.xMax - 0.06, gkz = G.zMax - 0.06;
    scheiben.push({ name: 'galerieKante', nx: 1, nz: 0, d: gkx - 0.02, von: G.zMin, bis: G.zMax, ober: 0.3, ebene: 'oben', rand: 0.6 },
      { name: 'galerieVorn', nx: 0, nz: 1, d: gkz - 0.02, von: -G.xMax, bis: -B.xMax, ober: 0.3, ebene: 'oben', rand: 0.3 },
      { name: 'absatzSaeule', nx: 1, nz: 0, d: B.xMax - 0.04 - 0.02, von: G.zMax, bis: halle.treppe.mz, ober: 0.3, ebene: 'oben', rand: 0 },
      { name: 'absatzWand', nx: 0, nz: 1, d: halle.treppe.mz - 0.04 - 0.02, von: -(halle.treppe.mx - halle.treppe.rA + 0.05), bis: -G.xMin, ober: 0.3, ebene: 'oben', rand: 0 });
  }   // steht die Figur längs im Bereich dieser Scheibe?
  let glasMass = { nah: 1e9, drin: -1e9 }, letzteG = null, bildInfo = null;   // nur für die Prüfseite: kleinster Abstand Körper zu Scheibe und größtes Eindringen (nach den Gelenkpunkten), Gelenkpunkte und Zeichenaufrufe des letzten Bildes
  function glasHalten(dt) {   // Regel 1, direkt nach dem Bewegen der Figur
    for (const s of scheiben) {
      if (!anScheibe(s)) continue;
      const a0 = s.nx * FV.x + s.nz * FV.z, a1 = s.nx * F.x + s.nz * F.z, grenze = s.d - Math.max(0.3, s.ober + 0.04);
      let neu = a1;
      if (a1 > a0) neu = Math.min(a1, Math.max(a0, a0 + (grenze - a0) * (1 - Math.exp(-dt * 7))));
      neu = Math.min(neu, grenze);
      if (neu < a1) { F.x -= s.nx * (a1 - neu); F.z -= s.nz * (a1 - neu); }
    }
  }
  function glasNetz(g) {   // Regel 3 und der gemerkte Platzbedarf des Oberkörpers (steigt sofort, fällt langsam: kein Zittern an der Scheibe)
    for (const s of scheiben) {
      if (!anScheibe(s)) { s.ober = 0.3; continue; }
      const ober = koerperWeite(g, s.nx, s.nz, false), alles = Math.max(ober, koerperWeite(g, s.nx, s.nz, true)), a = s.nx * F.x + s.nz * F.z;
      s.ober = Math.max(ober, s.ober - 0.01);
      const zuWeit = a + alles + 0.03 - s.d;   // 3 cm Reserve: An einzelnen Stellen (Finger, Schuhspitze im Schritt) reicht das echte Netz so weit wie die Gelenk-Rechnung, und Stoff und Muskelspiel rechnet erst der Grafikchip dazu
      if (zuWeit > 0) {   // alles, was die Figur am Boden festhält, rückt mit: Füße, Anker, gemerkte Plätze
        const rx = -s.nx * zuWeit, rz = -s.nz * zuWeit; F.x += rx; F.z += rz; FV.x += rx; FV.z += rz; if (armFX != null) { armFX += rx; armFZ += rz; }
        for (const sd of ['l', 'r']) {
          for (const o of [fussFest[sd], standAnker[sd], fussWeltZuletzt[sd]]) if (o) { o.x += rx; o.z += rz; }
        }
        if (standSchritt) { standSchritt.x0 += rx; standSchritt.z0 += rz; }
      }
      if (test) { glasMass.nah = Math.min(glasMass.nah, s.d - (s.nx * F.x + s.nz * F.z) - alles); glasMass.drin = Math.max(glasMass.drin, zuWeit); }
    }
    if (test) letzteG = g;
  }

  /* ---------- Atem im Stand (Stufe 2a, Schnittstelle der Sitzung FIGUR: standLeben): Steht die Figur und wartet, atmet sie und verlagert das Gewicht ganz leicht (Schultern 1,1 cm, Becken
     höchstens 8,8 mm). Eine Quelle für Atem und Schulterhub: Was Ansicht.atme schon gesetzt hat, wird im Stand durch standLeben ersetzt (Lidschlag und Blick bleiben aus atme).
     Die Zeit ist die der Ansicht (lebenZeit), so passt der Atem beim Wechsel an die Übung. Weich ein- und ausgeblendet (kein Ruck beim Losgehen), bei „Bewegung reduzieren“ aus. ---------- */
  let lebenK = 0, letzteL = null;
  function lebenStand(pose, dt, lauft) {
    const steht = LOOKL && !spieler && !lauft && aktiv == null && !posAn && modus === 'gehen' && !gang;
    lebenK += ((steht ? 1 : 0) - lebenK) * Math.min(1, dt * 4); if (!steht && lebenK < 0.002) lebenK = 0;
    let p = pose;
    if (standLeben && !STILL && lebenK > 0) {
      const atemA = pose.atem || 0, rest = atemA * (1 - lebenK);
      p = standLeben(Object.assign({}, pose, { schulterHub: (pose.schulterHub || 0) - 0.011 * atemA * lebenK }), a.lebenZeit, { staerke: lebenK });
      p.atem = (p.atem || 0) + rest;
    }
    if (test) letzteL = { atem: p.atem || 0, hub: p.schulterHub || 0, bx: p.becken.x, by: p.becken.y, bz: p.becken.z, kd: (p.kopf && p.kopf.dreh) || 0, kn: (p.kopf && p.kopf.neigung) || 0, k: lebenK };
    return p;
  }

  /* ---------- Jedes Bild (die Ansicht ruft das direkt vor dem Zeichnen) ---------- */
  /* ---------- PR-Raum: Powerlifting-Stimmung (09.11.2026): schwarze Gummiplatten mit weißem Rand unter den Geräten und Scheibenstapel an den Wänden; das warme Licht kommt über die LED und die Lampen ---------- */
  if (pr) {
    const gummiT = tex(zeichne(512, 512, (x, b, h) => {
      x.fillStyle = '#0a0b0d'; x.fillRect(0, 0, b, h);
      for (let i = 0; i < 1400; i++) { x.fillStyle = 'rgba(255,255,255,' + (0.02 + ((i * 37) % 7) * 0.006) + ')'; x.fillRect((i * 97) % b, (i * 53) % h, 2, 2); }
      x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 6; x.strokeRect(14, 14, b - 28, h - 28); x.strokeStyle = 'rgba(255,255,255,0.18)'; x.lineWidth = 3; x.strokeRect(40, 40, b - 80, h - 80);
    }));
    for (const s of stationen) { const g = new THREE.Group(); g.position.set(s.pos.x, 0.004, s.pos.z); g.rotation.y = s.winkel; g.add(flach(new THREE.PlaneGeometry(4.6, 4.6), grund(0xffffff, { map: gummiT }), 0, 0, 0)); raum.add(g); }
    const stapelOrte = [[BREITE / 2 - 1.3, zStation(0) + 2.9], [BREITE / 2 - 1.3, zStation(Math.min(1, N - 1)) + 2.9], [BREITE / 2 - 1.3, zStation(N - 1) + 2.9], [-BREITE / 2 + 1.3, zEnde + 4.5], [-BREITE / 2 + 1.3, zAnfang - 2.5]], SCHEIBEN = 6;
    const stapel = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.3, 0.045, 24), grund(0xffffff), stapelOrte.length * SCHEIBEN), farbenS = [0xd62b2b, 0x2b63d6, 0xe6c52e, 0x2eb34d, 0xe9e9e9, 0x2b63d6], fc = new THREE.Color();
    stapelOrte.forEach(([x, z], i) => { for (let k = 0; k < SCHEIBEN; k++) { m4.compose(V(x + ((i * 7 + k * 3) % 5 - 2) * 0.006, 0.0225 + k * 0.047, z), qNull, V(1, 1, 1)); stapel.setMatrixAt(i * SCHEIBEN + k, m4); stapel.setColorAt(i * SCHEIBEN + k, fc.setHex(farbenS[(k + i) % farbenS.length])); } });
    stapel.instanceMatrix.needsUpdate = true; stapel.instanceColor.needsUpdate = true; stapel.frustumCulled = false; raum.add(stapel);
  }

  /* ---------- Lampen (09.11.2026, Devin: „geile Lampen, die schon leuchten, wenn es dunkler ist“): Hängeleuchten über dem Gang und über jeder Station; bei Nacht Lichtschein, Lichtkegel und Lichtfleck auf dem Boden ---------- */
  const lampenOrte = []; let liveKegel = false;   // liveKegel: Live-Gym mit Lichtkegeln von der Decke (19.11.2026)
  for (let z = zAnfang - FACH; z > zEnde + 3; z -= FACH) lampenOrte.push([0, z]);   // über dem Gang, zwischen den Querschienen
  for (const s of stationen) lampenOrte.push([s.pos.x, s.pos.z]);   // über jeder Station
  for (const g of deko) lampenOrte.push([g.position.x * 0.96, g.position.z]);   // über jedem Deko-Gerät
  const LAMPE_H = 1.5, LAMPE_Y = Math.min(WAND - LAMPE_H, 6.1), lampeFarbe = new THREE.Color(pr ? 0xff9a4a : P.led).lerp(new THREE.Color(0xfff1d6), 0.55), qFlach = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);
  const lichtT = tex(zeichne(128, 128, (x, b, h) => { const g = x.createRadialGradient(b / 2, h / 2, 0, b / 2, h / 2, b / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, b, h); }));
  const lampeInnenM = grund(0xffffff, { side: THREE.DoubleSide, fog: false });
  const lampeSchnur = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), grund(0x0c0d10), lampenOrte.length);
  const lampeSchirm = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 0.3, 20, 1, true), grund(P.rahmen, { side: THREE.DoubleSide }), lampenOrte.length);
  const lampeBirne = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 12, 8), lampeInnenM, lampenOrte.length);
  const lampeFleckM = grund(lampeFarbe, { map: lichtT, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, fog: false });
  const lampeFleck = new THREE.InstancedMesh(new THREE.CircleGeometry(2.3, 32), lampeFleckM, lampenOrte.length);
  const lampeKegelU = { nacht: { value: 0 }, farbe: { value: new THREE.Color(lampeFarbe) }, hoehe: { value: LAMPE_Y } };
  const lampeKegel = new THREE.InstancedMesh(new THREE.ConeGeometry(1.45, LAMPE_Y, 24, 1, true), new THREE.ShaderMaterial({ uniforms: lampeKegelU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying float vy; uniform float hoehe; void main(){ vy = position.y / hoehe + 0.5; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float vy; uniform float nacht; uniform vec3 farbe; void main(){ gl_FragColor = vec4(farbe, pow(vy, 1.6) * 0.2 * nacht); }' }), lampenOrte.length);
  // Lichtschein um die Birne: ein Quadrat, das zur Kamera schaut (kein Punkt: Handys begrenzen die Punktgröße)
  const lampeGlowU = { karte: { value: lichtT }, farbe: { value: new THREE.Color(lampeFarbe) }, groesse: { value: 2.4 }, deckkraft: { value: 0 } };
  const lampeGlow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: lampeGlowU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: 'varying vec2 vU; uniform float groesse; void main(){ vU = uv; vec4 mv = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * groesse; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec2 vU; uniform sampler2D karte; uniform vec3 farbe; uniform float deckkraft; void main(){ gl_FragColor = vec4(farbe, texture2D(karte, vU).a * deckkraft); }' }), lampenOrte.length);
  lampeGlow.renderOrder = 3;
  lampenOrte.forEach(([x, z], i) => {
    m4.compose(V(x, (WAND + LAMPE_Y) / 2, z), qNull, V(1, WAND - LAMPE_Y, 1)); lampeSchnur.setMatrixAt(i, m4);   // Stufe 2a: Schnur von der Decke bis zur Lampe
    m4.compose(V(x, LAMPE_Y, z), qNull, V(1, 1, 1)); lampeSchirm.setMatrixAt(i, m4);
    m4.compose(V(x, LAMPE_Y - 0.04, z), qNull, V(1, 1, 1)); lampeBirne.setMatrixAt(i, m4);
    m4.compose(V(x, 0.014, z), qFlach, V(1, 1, 1)); lampeFleck.setMatrixAt(i, m4);
    m4.compose(V(x, LAMPE_Y / 2, z), qNull, V(1, 1, 1)); lampeKegel.setMatrixAt(i, m4);
    m4.compose(V(x, LAMPE_Y - 0.12, z), qNull, V(1, 1, 1)); lampeGlow.setMatrixAt(i, m4);
  });
  lampeFleck.renderOrder = 1; lampeKegel.renderOrder = 2;
  for (const o of [lampeSchnur, lampeSchirm, lampeBirne, lampeFleck, lampeKegel, lampeGlow]) { o.instanceMatrix.needsUpdate = true; o.frustumCulled = false; raum.add(o); }

  /* ---------- Live-Gym: Ausbau nach Devins Vorlage (10.11.2026): LED-Linien an Decke und Wänden statt Hängelampen, leuchtendes DK an der Rückwand, Leuchtschrift mit Lounge,
     Theke, Kübelpflanzen, Kurzhantel-Ablage, großes DK im Boden. Alles eigene Formen, keine fremden Marken; Sprüche sind allgemeine Sätze ---------- */
  let wolken = null, voegel = null;   // Gym-Grafik d: Wolken und Möwen draußen (nur Live-Gym), Tag und Nacht färben sie
  if (LIVE) {
    lampeGlow.visible = false;   // Stufe 2a: Bei 9 m Decke hängen die Lampen wieder sichtbar (Schnur, Schirm, Birne); der Lichtschein um die Birne bleibt aus
    // Lichtkegel von der Decke (19.11.2026, Devin: „beim Handy sehe ich keine Lichter, die von oben runter leuchten, wenn du in den Nachtmodus bist“): Ohne Hängelampen kam das Licht
    // nachts nur aus dem Schein der LED-Linien, und den schaltet die Qualitätsstufe am Handy als Erstes ab. Jetzt fällt über dem Gang und über jeder Station ein warmer Kegel von der
    // Decke bis zum Boden, mit Lichtfleck unten. Einfache Flächen mit Additivmischung, unabhängig vom Schein; über den Deko-Geräten nicht (weniger Überzeichnen am Handy)
    {
      const hK = LAMPE_Y - 0.05, warm = new THREE.Color(hexMisch(WELT.licht, WB, 0.25));
      lampeKegel.geometry.dispose(); lampeKegel.geometry = new THREE.ConeGeometry(1.5, hK, 24, 1, true); lampeKegelU.hoehe.value = hK; lampeKegelU.farbe.value.copy(warm); lampeFleckM.color.copy(warm);
      lampenOrte.forEach(([x, z], i) => { m4.compose(V(x, hK / 2, z), qNull, V(1, 1, 1)); lampeKegel.setMatrixAt(i, m4); });
      lampeKegel.instanceMatrix.needsUpdate = true; lampeKegel.count = lampeFleck.count = lampenOrte.length - deko.length; liveKegel = true;
      lampeSchnur.count = lampeSchirm.count = lampeBirne.count = lampeKegel.count;   // Stufe 2a: Lampen nur dort, wo ein Lichtkegel ist
    }
    const neonM = new THREE.MeshBasicMaterial({ color: new THREE.Color(WHELL), toneMapped: false, fog: false }), linien = [], YD = WAND - 0.04;
    const strich = (x0, y0, z0, x1, y1, z1, d) => linien.push([V(x0, y0, z0), V(x1, y1, z1), d || 0.05]);
    for (let z = zAnfang - FACH / 2; z - FACH > zEnde; z -= FACH) {   // Decke: je Feld ein Rahmen über dem Gang, von den Ecken Linien zu den Schienen (wie Kassetten)
      const z0 = z - 0.8, z1 = z - FACH + 0.8, xr = 2.3;
      strich(-xr, YD, z0, xr, YD, z0); strich(-xr, YD, z1, xr, YD, z1); strich(-xr, YD, z0, -xr, YD, z1); strich(xr, YD, z0, xr, YD, z1);
      for (const sx of [-1, 1]) { strich(sx * xr, YD, z0, sx * SCHIENEN_X[1], YD, z); strich(sx * xr, YD, z1, sx * SCHIENEN_X[1], YD, z - FACH); }
    }
    for (const sx of [-1, 1]) strich(sx * (BREITE / 2 - 0.4), YD - 0.03, zAnfang - 0.6, sx * (BREITE / 2 - 0.4), YD - 0.03, zEnde + 0.6, 0.06);   // Lichtbänder an den Längsseiten
    const belegt = [...GROSS_Z.map((z) => [z, 1.4]), ...(rekordWand ? [[rekordWand.z, rekordWand.b / 2 + 0.3]] : []), [halle.spiegel.z, halle.spiegel.laenge / 2 + 0.6], [WAAGE_Z, 1.6], [LOUNGE_Z, 3.2]];   // linke Wand: hier hängen schon Spiegel, Tafeln, Poster, Leuchtschrift
    for (let z = halle.spiegel.z - halle.spiegel.laenge / 2 - 3.2; z > zEnde + 3; z -= FACH) belegt.push([z, 1.6]);
    const xl = -BREITE / 2 + WAND_D / 2 + 0.04;
    for (let z = zAnfang - 1.2; z > zEnde + 1; z -= 1.55) if (!belegt.some(([m, r]) => Math.abs(z - m) < r)) {
      if (halle.galerie && z < halle.galerie.zMax + 0.1) { strich(xl, 0.25, z, xl, halle.galerie.unten - 0.15, z, 0.05); strich(xl, GAL_Y + 0.25, z, xl, WAND - 0.3, z, 0.05); }   // Stufe 2a: unter und über der Galerie
      else if (halle.treppe && z < halle.treppe.zUnten + 0.6) strich(xl, treppeHoehe(z) + 1.4, z, xl, WAND - 0.3, z, 0.05);   // über der Treppe
      else strich(xl, 0.25, z, xl, WAND - 0.3, z, 0.05);
    }   // senkrechte Lichtstreifen links
    for (const sx of [-1, 1]) for (const x of [TUER_B / 2 + 0.45]) strich(sx * x, 0.2, zEnde + WAND_D / 2 + 0.04, sx * x, WAND - 0.25, zEnde + WAND_D / 2 + 0.04, 0.06);   // Rückwand
    const neon = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), neonM, linien.length), q = new THREE.Quaternion(), vz = V(0, 0, 1);
    linien.forEach(([p0, p1, d], i) => { const r = p1.clone().sub(p0), l = r.length(); q.setFromUnitVectors(vz, r.normalize()); m4.compose(p0.clone().add(p1).multiplyScalar(0.5), q, V(d, d * 0.7, l)); neon.setMatrixAt(i, m4); });
    neon.instanceMatrix.needsUpdate = true; neon.frustumCulled = false; raum.add(neon);
    // Leuchtendes DK (Rückwand links), Spruch-Tafel mit Krone (Rückwand rechts), Leuchtschrift über der Lounge (linke Wand)
    const leucht = (b, h, malen) => tex(zeichne(b, h, (x) => { x.shadowColor = hexRgba(hexMisch(WB, WA, 0.4), 0.95); malen(x, b, h); }));
    const dkLeuchtT = leucht(1024, 512, (x, b, h) => {
      x.fillStyle = '#060607'; x.fillRect(0, 0, b, h);
      for (const blur of [60, 26, 8]) { x.shadowBlur = blur; dkZeichen(x, b / 2, h / 2, 330, WHELL, hexMisch(WA, '#FFFFFF', 0.25)); }
      x.shadowBlur = 0; dkZeichen(x, b / 2, h / 2, 330, hexMisch(WHELL, '#FFFFFF', 0.6), WHELL);
    });
    const spruchT = leucht(512, 512, (x, b, h) => {
      x.fillStyle = '#0B0B0D'; x.fillRect(0, 0, b, h); x.strokeStyle = hexRgba(WA, 0.8); x.lineWidth = 6; x.strokeRect(14, 14, b - 28, h - 28);
      x.fillStyle = hexMisch(WA, '#FFFFFF', 0.2); x.beginPath(); x.moveTo(196, 118); x.lineTo(214, 72); x.lineTo(236, 104); x.lineTo(256, 58); x.lineTo(276, 104); x.lineTo(298, 72); x.lineTo(316, 118); x.closePath(); x.fill();   // Krone
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#F5F1E7'; x.shadowBlur = 14;
      ['TRAIN', 'EAT', 'SLEEP', 'REPEAT'].forEach((w, i) => { x.font = '800 ' + (i === 3 ? 66 : 70) + 'px ' + SCHRIFT; x.fillText(w, b / 2, 180 + i * 78); });
    });
    const schriftT = leucht(1024, 512, (x, b, h) => {
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.save(); x.translate(b / 2, h / 2); x.rotate(-0.07);
      ['DISCIPLINE', 'BUILDS', 'FREEDOM'].forEach((w, i) => {
        x.font = '700 118px ' + SCHRIFT; const y = (i - 1) * 140;
        for (const blur of [40, 16]) { x.shadowBlur = blur; x.fillStyle = hexMisch(WB, '#FFFFFF', 0.3); x.fillText(w, 0, y); }
        x.shadowBlur = 4; x.fillStyle = hexMisch(WHELL, '#FFFFFF', 0.6); x.fillText(w, 0, y);
      });
      x.restore();
    });
    tafel(dkLeuchtT, 4.6, 2.3, -5.7, 2.4, zEnde + WAND_D / 2 + 0.05, 0, wandHinten);
    tafel(tex(zeichne(64, 32, (x, b, h) => { x.fillStyle = '#060607'; x.fillRect(0, 0, b, h); })), 4.6, 2.3, 5.7, 2.4, zEnde + WAND_D / 2 + 0.04, 0, wandHinten);   // dunkle Fläche über der alten Tafel
    tafel(spruchT, 2.2, 2.2, 5.7, 2.4, zEnde + WAND_D / 2 + 0.06, 0, wandHinten);
    tafel(schriftT, 5.6, 2.8, xl + 0.02, 2.75, LOUNGE_Z, Math.PI / 2, wandL);
    // Möbel und Pflanzen: echte Lichtrechnung, damit sie im LED-Licht Form haben
    const leder = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.55, metalness: 0.05 }), schwarz = new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.35, metalness: 0.4 });
    const goldM = new THREE.MeshStandardMaterial({ color: 0xd9b25c, roughness: 0.3, metalness: 1 }), chrom = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, roughness: 0.2, metalness: 1 });
    const block = (g, b, h, t, x, y, z, m) => { const k = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), m); k.position.set(x, y, z); g.add(k); return k; };
    { // Lounge: Sofa, Tisch, warmes Licht am Boden
      const g = new THREE.Group(); g.position.set(-BREITE / 2 + 1.0, 0, LOUNGE_Z); g.rotation.y = Math.PI / 2; raum.add(g);
      block(g, 3.4, 0.42, 0.95, 0, 0.21, 0, leder); block(g, 3.4, 0.55, 0.24, 0, 0.62, -0.36, leder); block(g, 0.24, 0.62, 0.95, -1.58, 0.31, 0, leder); block(g, 0.24, 0.62, 0.95, 1.58, 0.31, 0, leder);
      for (const sx of [-0.8, 0.8]) block(g, 1.5, 0.14, 0.7, sx, 0.49, 0.06, leder);
      block(g, 1.3, 0.34, 0.65, 0, 0.17, 1.25, schwarz); block(g, 1.32, 0.02, 0.67, 0, 0.345, 1.25, goldM);
      block(g, 3.6, 0.03, 0.06, 0, 0.02, 0.5, neonM);
      hindernisse.push({ box: [-BREITE / 2, -BREITE / 2 + 2.4, LOUNGE_Z - 1.85, LOUNGE_Z + 1.85] });
    }
    { // Theke unter dem leuchtenden DK
      const g = new THREE.Group(); g.position.set(-5.7, 0, zEnde + 1.3); raum.add(g);
      hindernisse.push({ box: [-7.65, -3.75, zEnde + 0.85, zEnde + 1.75] });
      block(g, 3.8, 1.05, 0.8, 0, 0.525, 0, schwarz); block(g, 3.9, 0.05, 0.9, 0, 1.075, 0, goldM); block(g, 3.8, 0.04, 0.04, 0, 0.98, 0.42, neonM); block(g, 3.8, 0.04, 0.04, 0, 0.06, 0.42, neonM);
    }
    // Kübelpflanzen: ein Topf, viele Blätter in einer Form (wenige Zeichenaufrufe), überall dieselbe Pflanze, etwas gedreht
    const blattT = tex(zeichne(128, 256, (x, b, h) => {
      const g = x.createLinearGradient(0, 0, b, 0); g.addColorStop(0, '#1d5a2e'); g.addColorStop(0.5, '#3f8f45'); g.addColorStop(1, '#1d5a2e'); x.fillStyle = g;
      x.beginPath(); x.moveTo(b / 2, h); x.bezierCurveTo(0, h * 0.7, 0, h * 0.25, b / 2, 0); x.bezierCurveTo(b, h * 0.25, b, h * 0.7, b / 2, h); x.fill();
      x.strokeStyle = 'rgba(200,230,170,.5)'; x.lineWidth = 3; x.beginPath(); x.moveTo(b / 2, h); x.lineTo(b / 2, 8); x.stroke();
    }));
    const blattGeo = (() => {
      const teile = [];
      for (let i = 0; i < 22; i++) {
        const w = i / 22 * Math.PI * 2 + ruheL(i, 21) * 0.4, kipp = 0.35 + ruheL(i, 22) * 0.7, l = 0.75 + ruheL(i, 23) * 0.55, pg = new THREE.PlaneGeometry(0.28, l, 1, 4);
        const pp = pg.attributes.position; for (let k = 0; k < pp.count; k++) { const y = pp.getY(k) + l / 2; pp.setY(k, y); pp.setZ(k, -0.18 * (y / l) * (y / l)); }   // gebogen
        pg.rotateX(-kipp); pg.rotateY(w); pg.translate(0, 0.72, 0); teile.push(pg);
      }
      const n = teile.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = []; let o = 0;
      for (const g of teile) { pos.set(g.attributes.position.array, o * 3); uv.set(g.attributes.uv.array, o * 2); for (let k = 0; k < g.index.count; k++) idx.push(g.index.getX(k) + o); o += g.attributes.position.count; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
    })();
    const blattM = new THREE.MeshStandardMaterial({ map: blattT, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.7 }); windAn(blattM, 'blatt');   // Gym-Grafik a: Blätter wiegen sich leicht
    const topfGeo = new THREE.CylinderGeometry(0.34, 0.27, 0.72, 24), randGeo = new THREE.TorusGeometry(0.34, 0.018, 6, 32);
    const pflanze = (x, z, w) => { hindernisse.push({ x, z, r: 0.45 }); const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = w; const t = new THREE.Mesh(topfGeo, schwarz); t.position.y = 0.36; const r = new THREE.Mesh(randGeo, goldM); r.rotation.x = Math.PI / 2; r.position.y = 0.72; g.add(t, r, new THREE.Mesh(blattGeo, blattM)); raum.add(g); };
    for (let z = zAnfang - 1.4; z > zEnde + 1; z -= FACH) pflanze(BREITE / 2 - 0.75, z, z);   // an der Glasfront
    for (const dz of [-2.4, 2.4]) pflanze(-BREITE / 2 + 0.75, LOUNGE_Z + dz, dz);   // neben der Lounge
    for (const sx of [-1, 1]) pflanze(sx * (BREITE / 2 - 0.8), zEnde + 0.9, sx);
    // Stufe 2b (30.11.2026): mehr Grün im Haus, alle neuen Pflanzen instanziert (4 Zeichenaufrufe für alle zusammen, Ebene 2): Agaven und kleine Zimmerpalmen in Töpfen.
    // Unten an der Wand unter der Galerie und an der Glasfront zwischen den vorhandenen Pflanzen; oben auf der Galerie an der Wand (die Kronen sieht man von unten über dem Geländer).
    // Unten halten sie Abstand wie die Stützen, nur weiter (Blätter reichen bis rund 1,1 m): Agave 1,2 m, Palme 1,3 m um die Mitte; nichts im Laufweg und in keinem Kreis eines Geräts.
    if (halle.galerie) {
      const G = halle.galerie, T = halle.treppe, agaven = [], palmenI = [];   // je [x, y, z, Größe, Drehung]
      void T;   // Änderung 30.11.: keine Pflanze an der jetzigen Treppe (sie wird in 2c ersetzt)
      for (const z of [G.zMax - 11.1, G.zMax - 21.1]) if (z > G.zMin + 2 && Math.abs(z - LOUNGE_Z) > 3) agaven.push([-13.15, 0, z, 1.05, z]);
      for (let z = zAnfang - 4.4 - 2 * FACH; z > zEnde + 3; z -= 2 * FACH) palmenI.push([13.0, 0, z, 1.0, z * 1.3]);
      for (let z = G.zMax - 5.6; z > (G.sauna ? G.sauna.spaEnde + 1.3 : G.zMin + 6.8); z -= 9) palmenI.push([-13.1, GAL_Y, z, 0.9, z]);   // Stufe 2h: erst vor dem Spa   // Stufe 2c: hinten 6 m frei (Sauna)   // oben an der Wand zwischen den großen Postern, der Gang an der Kante bleibt frei
      const n = agaven.length + palmenI.length, topfI = new THREE.InstancedMesh(topfGeo, schwarz, n), randI = new THREE.InstancedMesh(randGeo, goldM, n);
      const blattI = new THREE.InstancedMesh(blattGeo, blattM, agaven.length), palmI = new THREE.InstancedMesh(palmenGeo(), palmen.material, palmenI.length);
      const qp = new THREE.Quaternion(), qRand = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2); let k = 0;
      const topf = (x, y, z, s, w) => { qp.setFromAxisAngle(Y, w); m4.compose(V(x, y + 0.36 * s, z), qp, V(s, s, s)); topfI.setMatrixAt(k, m4); m4.compose(V(x, y + 0.72 * s, z), qRand, V(s, s, s)); randI.setMatrixAt(k, m4); k++; };
      agaven.forEach(([x, y, z, s, w], i) => { topf(x, y, z, s, w); qp.setFromAxisAngle(Y, w); m4.compose(V(x, y, z), qp, V(s, s, s)); blattI.setMatrixAt(i, m4); if (y === 0) hindernisse.push({ x, z, r: 1.2 }); });
      palmenI.forEach(([x, y, z, s, w], i) => { const sp = 1.25 * s; topf(x, y, z, sp, w); qp.setFromAxisAngle(Y, w); m4.compose(V(x, y + 0.72 * sp, z), qp, V(0.3 * s, 0.3 * s, 0.3 * s)); palmI.setMatrixAt(i, m4); if (y === 0) hindernisse.push({ x, z, r: 1.3 }); else hindernisseOben.push({ x, z, r: 1.3 * s }); });
      for (const me of [topfI, randI, blattI, palmI]) { me.instanceMatrix.needsUpdate = true; me.frustumCulled = false; me.layers.set(2); raum.add(me); }
      pflanzenTest = { agaven, palmen: palmenI, blattI, palmI };
    }   // Ecken der Rückwand
    { // Kurzhantel-Ablage rechts vorn (an der Glasfront), zwei Reihen
      const g = new THREE.Group(); g.position.set(BREITE / 2 - 1.5, 0, zAnfang - 8.5); raum.add(g); hindernisse.push({ box: [BREITE / 2 - 1.85, BREITE / 2 - 1.1, zAnfang - 10.8, zAnfang - 6.2] });
      const L = 4.4; for (const sz of [-1, 1]) { block(g, 0.06, 0.78, 0.06, 0.32, 0.39, sz * L / 2, schwarz); block(g, 0.06, 0.78, 0.06, -0.32, 0.39, sz * L / 2, schwarz); }
      block(g, 0.5, 0.05, L, 0.22, 0.52, 0, schwarz); block(g, 0.5, 0.05, L, -0.18, 0.78, 0, schwarz);
      const paare = 9, kopf = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.6 }), paare * 2 * 2), griff = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 8), chrom, paare * 2);
      const qz = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.PI / 2); let ki = 0, gi = 0;
      for (const [ry, rx] of [[0.55, 0.22], [0.81, -0.18]]) for (let i = 0; i < paare; i++) {
        const r = 0.055 + i * 0.006, zz = -L / 2 + 0.3 + i * (L - 0.6) / (paare - 1), b = 0.3;
        m4.compose(V(rx, ry + r, zz), qz, V(1, b, 1)); griff.setMatrixAt(gi++, m4);
        for (const sx of [-1, 1]) { m4.compose(V(rx + sx * (b / 2 - 0.03), ry + r, zz), qz, V(r, 0.07, r)); kopf.setMatrixAt(ki++, m4); }
      }
      kopf.count = ki; griff.count = gi; kopf.instanceMatrix.needsUpdate = true; griff.instanceMatrix.needsUpdate = true; g.add(kopf, griff);
    }
    // Draußen: zwei Sportwagen auf der Terrasse vor der Glasfront (eigene Form, ohne Marke), Jachten und Segelboote auf dem Meer
    const lack = (farbe) => new THREE.MeshStandardMaterial({ color: farbe, metalness: 0.55, roughness: 0.22, envMap: (a.geraete.mMetall && a.geraete.mMetall.envMap) || null, envMapIntensity: 1.1 });
    const scheibeM = new THREE.MeshStandardMaterial({ color: 0x0a0d12, metalness: 0.6, roughness: 0.08 }), reifenM = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.8 }), felgeM = chrom;
    const profil = (pts, tiefe, m, fase) => { const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); const g = new THREE.ExtrudeGeometry(sh, { depth: tiefe, bevelEnabled: true, bevelThickness: fase, bevelSize: fase, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -tiefe / 2); return new THREE.Mesh(g, m); };
    const auto = (farbe, x, z, w) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = w; raum.add(g);
      g.add(profil([[-2.2, 0.32], [2.25, 0.32], [2.3, 0.52], [2.05, 0.66], [1.05, 0.82], [-1.0, 0.9], [-2.0, 0.86], [-2.25, 0.62]], 1.76, lack(farbe), 0.08));
      g.add(profil([[-1.05, 0.86], [1.0, 0.8], [0.4, 1.16], [-0.35, 1.18]], 1.5, scheibeM, 0.06));
      for (const [px, pz] of [[1.42, 0.86], [1.42, -0.86], [-1.4, 0.86], [-1.4, -0.86]]) {
        const r = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 24), reifenM); r.rotation.x = Math.PI / 2; r.position.set(px, 0.34, pz); g.add(r);
        const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.27, 12), felgeM); fl.rotation.x = Math.PI / 2; fl.position.set(px, 0.34, pz); g.add(fl);
      }
      for (const sz of [-0.62, 0.62]) { block(g, 0.05, 0.07, 0.36, 2.34, 0.6, sz, grund(0xfff4dc)); block(g, 0.05, 0.06, 0.42, -2.31, 0.66, sz, grund(0xff2a1a)); }
    };
    auto(0xb0141c, BREITE / 2 + 3.1, zAnfang - 4.5, Math.PI / 2 + 0.35); auto(0xf2b51a, BREITE / 2 + 3.2, zAnfang - 10.5, Math.PI / 2 + 0.35);
    const weissM = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.45 }), fensterM = grund(0x15181d), segelM = new THREE.MeshStandardMaterial({ color: 0xf6f3ea, roughness: 0.8, side: THREE.DoubleSide });
    const fensterLicht = grund(0xffd28a); boote.length = 0;
    const jacht = (x, z, w, gr) => {
      const g = new THREE.Group(); g.position.set(x, -0.45, z); g.rotation.y = w; g.scale.setScalar(gr); raum.add(g); boote.push(g);
      g.add(profil([[-6, 0.0], [5.5, 0.0], [7.4, 1.4], [-6.2, 1.4]], 3.4, weissM, 0.15));
      block(g, 7.5, 1.1, 2.8, -0.8, 1.95, 0, weissM); block(g, 7.6, 0.38, 2.86, -0.8, 1.95, 0, fensterM); block(g, 4.2, 0.9, 2.3, -1.4, 2.95, 0, weissM); block(g, 4.3, 0.3, 2.36, -1.4, 2.95, 0, fensterM);
      block(g, 7.6, 0.08, 2.88, -0.8, 1.95, 0, fensterLicht);
    };
    /* Gym-Grafik e (09.12.2026): Segel als gewölbte Fläche. Dreieck A (Hals am Mast), B (Kopf), C (Schothorn), in 8 × 8 Dreiecke geteilt; der Bauch ist an allen Kanten 0 und in der Mitte „tiefe“ Meter tief
       (27·u·v·w), beide Segel bauschen sich zur selben Seite. Der Wind-Shader lässt den Bauch langsam atmen (bei „Bewegung reduzieren“ steht er). */
    const segelGeo = (A, B, C, tiefe, n = 8) => {
      const pos = [], idx = [], start = []; let k = 0;
      for (let i = 0; i <= n; i++) { start.push(k); for (let j = 0; j <= n - i; j++, k++) { const u = i / n, v = j / n, w = Math.max(0, 1 - u - v); pos.push(A[0] + u * (B[0] - A[0]) + v * (C[0] - A[0]), A[1] + u * (B[1] - A[1]) + v * (C[1] - A[1]), 27 * u * v * w * tiefe); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { const p = start[i] + j, q = start[i + 1] + j; idx.push(p, p + 1, q); if (j < n - i - 1) idx.push(p + 1, q + 1, q); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); return geo;
    };
    windAn(segelM, 'segel');
    const segler = (x, z, w, gr) => {
      const g = new THREE.Group(); g.position.set(x, -0.45, z); g.rotation.y = w; g.scale.setScalar(gr); raum.add(g); boote.push(g);
      g.add(profil([[-3.5, 0.1], [3.2, 0.1], [4.2, 0.9], [-3.6, 0.9]], 1.9, weissM, 0.1));
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 10, 8), weissM); mast.position.set(0.4, 5.9, 0); g.add(mast);
      g.add(new THREE.Mesh(segelGeo([0.45, 1.3], [0.45, 10.4], [-3.0, 1.3], 0.55), segelM), new THREE.Mesh(segelGeo([0.35, 1.2], [0.35, 9.8], [3.9, 1.1], 0.45), segelM));   // Gym-Grafik e: gewölbte Segel (vorher flache Dreiecke), gleiche Umrisse
    };
    jacht(BREITE / 2 + 48, zMitte + 6, 0.25, 1); jacht(BREITE / 2 + 95, zMitte - 30, -0.4, 1.3); segler(BREITE / 2 + 34, zMitte - 12, 0.9, 1); segler(BREITE / 2 + 70, zMitte + 26, -0.2, 1.2); segler(-6, zEnde - 70, 0.4, 1.1);
    /* Gym-Grafik d (09.12.2026, Auftrag: „kleine Animationen für bewegliche Dinge, nur wo sie fehlen“): Der Himmel hatte keine Wolken, über dem Meer flog nichts.
       Wolken: 14 weiche Haufenwolken weit draußen (260 – 420 m, 60 – 150 m hoch), ein Zeichenaufruf (instanziert), auf eine Leinwand gemalt, ziehen ganz langsam um die Halle (eine Runde in rund 26 Minuten).
       Möwen: 7 Möwen kreisen über dem Meer vor der Glasfront, gleiten und schlagen ab und zu mit den Flügeln (ein Zeichenaufruf, Flügelschlag im Shader), nur bei Tag.
       Beide nicht im Marmorboden (Ebene 2) und aus, sobald die Selbstregelung die Schärfe senkt (qAnwenden: Handy unter QS 3, PC unter QS 2). Farben aus Himmel und Sonne der Welt. Bei „Bewegung reduzieren“ stehen sie still. */
    {
      const zuf = (i, k) => ruheL(i + 0.37, k + 5.1);
      const wolkeT = tex(zeichne(256, 128, (x, b, h) => {
        for (let i = 0; i < 16; i++) {   // Haufen aus weichen Ballen: unten flach, oben aufgetürmt
          const u = zuf(i, 1), cx = b * (0.14 + 0.72 * u), hoch = 1 - Math.abs(u - 0.5) * 1.6, r = h * (0.16 + 0.2 * zuf(i, 2)) * (0.6 + 0.6 * hoch), cy = h * 0.72 - r * 0.55 - hoch * h * 0.18 * zuf(i, 3);
          const g = x.createRadialGradient(cx, cy, r * 0.1, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.6, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, b, h);
        }
        x.globalCompositeOperation = 'source-atop'; const s = x.createLinearGradient(0, h * 0.2, 0, h * 0.8); s.addColorStop(0, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(40,52,74,0.5)'); x.fillStyle = s; x.fillRect(0, 0, b, h);   // unten im Schatten
      }));
      const wolkeM = grund(0xffffff, { map: wolkeT, transparent: true, depthWrite: false, fog: false });
      wolken = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), wolkeM, 14);
      for (let i = 0; i < 14; i++) {
        const w = i / 14 * Math.PI * 2 + zuf(i, 4) * 0.35, r = 260 + 160 * zuf(i, 5), x = Math.sin(w) * r, z = zMitte + Math.cos(w) * r, br = 80 + 70 * zuf(i, 6);
        m4.compose(V(x, 60 + 90 * zuf(i, 7), z), new THREE.Quaternion().setFromAxisAngle(Y, Math.atan2(-x, zMitte - z)), V(br * (zuf(i, 8) < 0.5 ? -1 : 1), br * (0.4 + 0.12 * zuf(i, 9)), 1)); wolken.setMatrixAt(i, m4);
      }
      wolken.instanceMatrix.needsUpdate = true; wolken.frustumCulled = false; wolken.renderOrder = -2; wolken.layers.set(2);
      const wolkenDreh = new THREE.Group(); wolkenDreh.position.set(0, 0, zMitte); wolken.position.set(0, 0, -zMitte); wolkenDreh.add(wolken); raum.add(wolkenDreh); wolken.userData.dreh = wolkenDreh;
      wolken.userData.tag = new THREE.Color(hexMisch(hexMisch('#FFFFFF', TAGP.sonne, 0.45), TAGP.himmelOben, 0.12)); wolken.userData.nacht = new THREE.Color(hexMisch(NACHTP.himmelHorizont, '#FFFFFF', 0.2));
      // Möwen: Körper und zwei Flügel mit Knick (12 Dreiecke), Spannweite gut 1,8 m (etwas größer als echt, sonst sieht man sie kaum)
      const vg = new THREE.BufferGeometry(), vp = [];
      for (const s of [-1, 1]) vp.push(0, 0, 0.35, 0, 0, -0.3, s * 0.75, 0.06, -0.02, s * 0.75, 0.06, -0.02, 0, 0, -0.3, s * 0.7, 0.04, -0.2, s * 0.75, 0.06, -0.02, s * 0.7, 0.04, -0.2, s * 1.5, -0.12, -0.32);
      vp.push(0, 0.04, 0.45, -0.07, 0, -0.1, 0.07, 0, -0.1, 0, 0.04, -0.4, -0.12, 0, -0.55, 0.12, 0, -0.55);
      vg.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
      const vogelM = grund(hexZahl(hexMisch(TAGP.himmelOben, '#101418', 0.72)), { side: THREE.DoubleSide, fog: false });
      vogelM.onBeforeCompile = (sh) => {
        sh.uniforms.windZeit = windU.zeit; sh.uniforms.windStark = windU.stark;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float windZeit, windStark;').replace('#include <begin_vertex>', `#include <begin_vertex>
          { float ph = float(gl_InstanceID) * 2.1, schlag = smoothstep(0.2, 0.75, sin(windZeit * 0.45 + ph));   // gleiten, ab und zu schlagen
            transformed.y += sin(windZeit * 7.5 + ph) * 0.45 * abs(position.x) * schlag * windStark; }`);
      };
      vogelM.customProgramCacheKey = () => 'dk-moewe';
      const vd = []; for (let i = 0; i < 7; i++) vd.push({ cx: BREITE / 2 + 30 + 22 * zuf(i, 11), cz: zMitte - 18 + 36 * zuf(i, 12), r: 9 + 9 * zuf(i, 13), h: 7 + 6 * zuf(i, 14), w: (0.32 + 0.18 * zuf(i, 15)) * (i % 3 ? 1 : -1), ph: zuf(i, 16) * 6.3 });
      voegel = { netz: new THREE.InstancedMesh(vg, vogelM, 7), daten: vd, tag: true, an: true, q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, 'YXZ'), p: V(), s: V(0.6, 0.6, 0.6) };
      voegel.netz.frustumCulled = false; voegel.netz.layers.set(2); raum.add(voegel.netz);
      voegel.setzen = (t) => {
        for (let i = 0; i < 7; i++) {
          const d = voegel.daten[i], an = d.ph + d.w * t; voegel.p.set(d.cx + Math.cos(an) * d.r, d.h + 0.8 * Math.sin(t * 0.5 + d.ph), d.cz + Math.sin(an) * d.r);
          voegel.e.set(0, Math.atan2(-Math.sin(an) * Math.sign(d.w), Math.cos(an) * Math.sign(d.w)), -0.28 * Math.sign(d.w)); voegel.q.setFromEuler(voegel.e); m4.compose(voegel.p, voegel.q, voegel.s); voegel.netz.setMatrixAt(i, m4);
        }
        voegel.netz.instanceMatrix.needsUpdate = true;
      };
      voegel.setzen(0);
    }
    { // großes DK im Boden (eingelegt, golden), im Gang zwischen den ersten Geräten
      const t = tex(zeichne(512, 512, (x, b, h) => { x.globalAlpha = 0.55; dkZeichen(x, b / 2, h / 2, 330, hexMisch(WB, '#FFFFFF', 0.35), WA); }));
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), grund(0xffffff, { map: t, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.012, zStation(0) - FACH / 2); m.renderOrder = 1; raum.add(m);
    }
  }

  /* ---------- Tag und Nacht: Zustand, Anwendung auf Himmel, Meer, Palmen, Terrassen, Glas, Lampen und Figurenlicht, dazu der Schalter oben rechts ---------- */
  const ZV = {}; for (const k of ['himmelOben', 'himmelHorizont', 'sonne', 'meerNah', 'meerFern', 'schaum', 'glitzer']) ZV[k] = [rgb(TAGP[k]), rgb(NACHTP[k])];
  const lerpV = (v, k, z) => v.lerpVectors(ZV[k][0], ZV[k][1], z);
  const farbeTag = (k) => [new THREE.Color(TAGP[k]), new THREE.Color(NACHTP[k])], glasTonZ = farbeTag('glasTon'), nebelZ = farbeTag('himmelHorizont');
  const ledBasis = new THREE.Color(pr ? 0xff7a3d : P.led), tonWeiss = new THREE.Color(0xffffff), tonPalme = new THREE.Color(GOLD ? '#2D2650' : '#34456E'), tonHolz = new THREE.Color(GOLD ? '#3A3050' : '#3E4864');
  const lichtBasis = lichter.map((l) => l.intensity), sonneH = himmelU.sonneRicht.value, mondH = himmelU.mondRicht.value, lichtH = V();
  let zn = zeitNacht ? 1 : 0, znZiel = zn;
  function zeitSetzen(z) {
    lerpV(himmelU.oben.value, 'himmelOben', z); lerpV(himmelU.horizont.value, 'himmelHorizont', z); lerpV(himmelU.sonne.value, 'sonne', z); himmelU.nacht.value = z;
    lerpV(meerU.nah.value, 'meerNah', z); lerpV(meerU.fern.value, 'meerFern', z); lerpV(meerU.schaum.value, 'schaum', z); lerpV(meerU.glitzer.value, 'glitzer', z); meerU.nebel.value.copy(himmelU.horizont.value);
    meerU.lichtC.value.copy(himmelU.sonne.value).multiplyScalar((TAGP.lichtStark || 1) * (1 - z) + (NACHTP.lichtStark || 0.8) * z);
    szene.fog.color.copy(nebelZ[0]).lerp(nebelZ[1], z); glasM.color.copy(glasTonZ[0]).lerp(glasTonZ[1], z);
    palmen.material.color.copy(tonWeiss).lerp(tonPalme, z);
    if (laubM) { laubM.color.copy(tonWeiss).lerp(tonPalme, z); laubM.userData.ranke.color.copy(laubM.color); laubM.userData.farn.color.copy(laubM.color); } if (fleckenM) { fleckenM.opacity = 0.2 * (1 - z); fleckenM.visible = z < 0.97; } if (strahlenM) { strahlenM.opacity = 0.11 * (1 - z); strahlenM.visible = z < 0.97; }   /* Stufe 2m: Sonnenstrahlen nur am Tag */   // Stufe 2l: Blätterdach und Sonnenflecken for (const m of holzMats) m.color.copy(tonWeiss).lerp(tonHolz, z);
    if (LOOKL) deckeM.opacity = 0.18 + 0.8 * z;
    ledM.color.copy(ledBasis).multiplyScalar((LOOKL ? 0.6 : 1) * (0.55 + 0.45 * z)); scheinM.opacity = P.haloStark * (0.45 + 0.55 * z); scheinML.opacity = scheinM.opacity;
    if (wolken) { wolken.material.color.copy(wolken.userData.tag).lerp(wolken.userData.nacht, z); wolken.material.opacity = 0.92 - 0.55 * z; } if (voegel) { voegel.tag = z < 0.5; voegel.netz.visible = voegel.tag && voegel.an; }   // Gym-Grafik d
    lampeKegelU.nacht.value = z; if (liveKegel) lampeKegel.visible = lampeFleck.visible = z > 0.02; lampeGlowU.deckkraft.value = 0.95 * z; lampeFleckM.opacity = 0.38 * z; lampeInnenM.color.copy(lampeFarbe).multiplyScalar(0.4 + 0.6 * z);
    lichter.forEach((l, i) => { l.intensity = lichtBasis[i] * (1 - 0.3 * (z - (nativNacht ? 1 : 0))); });   // bei Nacht etwas weniger Licht auf der Figur (in Schwarz-Gold ist es schon abgestimmt)
  }
  function zeitTick(dt) {   // Übergang Tag und Nacht in 1,4 s; jedes Bild: Richtung von Sonne oder Mond im Blickraum für die Spiegelung im Meer
    if (zn !== znZiel) { const sch = STILL ? 1 : dt / 1.4; zn += Math.max(-sch, Math.min(sch, znZiel - zn)); zeitSetzen(zn); }
    lichtH.lerpVectors(sonneH, mondH, zn).normalize();
    meerU.lichtV.value.copy(lichtH).transformDirection(raum.matrixWorld).transformDirection(a.kamera.matrixWorldInverse);
  }
  const zeitKnopf = el('button', 'raum-zeit'); zeitKnopf.type = 'button';
  const zeitZeichen = () => { zeitKnopf.textContent = znZiel > 0.5 ? '☾︎' : '☀︎'; zeitKnopf.setAttribute('aria-label', znZiel > 0.5 ? 'Es ist Nacht. Auf Tag umschalten' : 'Es ist Tag. Auf Nacht umschalten'); };
  zeitKnopf.addEventListener('click', () => {
    znZiel = znZiel > 0.5 ? 0 : 1; if (STILL) { zn = znZiel; zeitSetzen(zn); }
    try { localStorage.setItem('dk_gym_zeit', znZiel > 0.5 ? 'nacht' : 'tag'); } catch (e) {}
    zeitZeichen(); pop(znZiel > 0.5 ? 'Nacht' : 'Tag', znZiel > 0.5 ? 'Mond und Lampen an' : 'Sonne und Meer');
  });
  if (pr) { scheinM.color.set(0xff8a4a); scheinML.color.set(0xff8a4a); }   // PR-Raum: warmes Licht
  zeitSetzen(zn); zeitZeichen(); wurzel.append(zeitKnopf);

  /* ---------- Live-Gym: Anzeige wie im Spiel (10.11.2026, nach Devins Vorlage): Plan oben links (nur der echte Plan des Tages), DK-Schild oben rechts, runde Karte unten links,
     am PC die Tasten unten rechts; am Handy stehen unten die zwei Knüppel und die Karte sitzt kleiner oben rechts ---------- */
  if (LIVE) {
    wurzel.classList.add('live');
    const plan = el('section', 'live-plan'), pk = el('button', 'live-plan-kopf'); pk.type = 'button'; pk.setAttribute('aria-expanded', 'true');
    { const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), pfad = document.createElementNS(NS, 'path');   // Hantel-Zeichen, Punkt für Punkt gebaut (kein HTML aus Text, so will es die Sicherheitsprüfung)
      svg.setAttribute('viewBox', '0 0 32 32'); svg.setAttribute('aria-hidden', 'true');
      for (const [k, v] of [['d', 'M4 12v8M8.5 9v14M23.5 9v14M28 12v8M8.5 16h15'], ['stroke', 'currentColor'], ['stroke-width', '2.8'], ['stroke-linecap', 'round'], ['fill', 'none']]) pfad.setAttribute(k, v);
      svg.append(pfad); pk.append(svg); }
    /* 27.11.2026 (Strand-Gym Stufe 1, Devin: „… kriegst du immer so eine Liste, was du jetzt machen sollst. Aber die nimmt den Bildschirm viel zu viel ein auf dem Handy“):
       Am Handy (Finger oder schmales Fenster) ist der Plan eine Zeile: Fortschritt und nächste Übung. Antippen klappt die ganze Liste auf, wieder antippen oder loslaufen klappt sie zu.
       Am PC bleibt die Liste offen wie bisher, in der Kopfzeile steht zusätzlich der Fortschritt. */
    weltStil();
    const planKlein = matchMedia('(pointer: coarse), (max-width: 700px)').matches;
    const pkZahl = el('i', 'live-plan-zahl'), pkB = el('b', null, 'Dein Trainingsplan'), pkS = el('small', null, titel || 'Training');
    const pkT = el('span', 'live-plan-titel'); pkT.append(pkB, pkS);
    pk.append(pkZahl, pkT, el('i', 'live-plan-pfeil', '›'));
    const liste = el('ol', 'live-plan-liste');
    const zeilen = stationen.map((s) => { const li = el('li'); li.append(el('i', 'live-haken'), el('span', null, s.u.name), el('em', null, s.u.dosis || '')); liste.append(li); return li; });
    plan.append(pk, liste); wurzel.append(plan); if (umsehen) plan.style.display = 'none';
    if (planKlein) { plan.classList.add('klein', 'zu'); pk.setAttribute('aria-expanded', 'false'); }
    livePlan = {
      klein: planKlein,
      umschalten() { plan.classList.toggle('zu'); pk.setAttribute('aria-expanded', String(!plan.classList.contains('zu'))); },
      zuklappen() { if (planKlein && !plan.classList.contains('zu')) this.umschalten(); },
      auffrischen() {
        const n = naechste(), fertig = N - offeneZahl();
        zeilen.forEach((li, i) => { li.className = stationen[i].fertig ? 'fertig' : i === n ? 'jetzt' : ''; const sp = li.children[1], em = li.children[2]; if (sp && sp.textContent !== stationen[i].u.name) sp.textContent = stationen[i].u.name; if (em && em.textContent !== (stationen[i].u.dosis || '')) em.textContent = stationen[i].u.dosis || ''; });   // Stufe 2f: nach einem Tausch der neue Name
        pkZahl.textContent = fertig + '/' + N;
        if (planKlein) pkB.textContent = n == null ? 'Alles geschafft' : stationen[n].u.name;   // eine Zeile: Fortschritt und nächste Übung
        else pkS.textContent = (titel || 'Training') + ' · ' + fertig + ' von ' + N;
        pk.setAttribute('aria-label', 'Dein Trainingsplan: ' + fertig + ' von ' + N + ' geschafft. ' + (n == null ? 'Alles geschafft.' : 'Nächste Übung: ' + stationen[n].u.name + '.') + (planKlein ? ' Antippen zeigt die ganze Liste.' : ''));
      }
    };
    pk.addEventListener('click', () => livePlan.umschalten());
    livePlan.auffrischen();
    const schildL = el('div', 'live-schild'); schildL.setAttribute('aria-hidden', 'true');
    schildL.append(zeichne(240, 120, (x, b) => { dkZeichen(x, b / 2, 44, 64, ST.logoA, ST.logoB); x.fillStyle = '#F5F1E7'; x.font = '600 21px ' + SCHRIFT; x.textAlign = 'center'; x.fillText('C O A C H', b / 2, 104); }));
    wurzel.append(schildL);
    const tastenL = el('div', 'live-tasten'); tastenL.setAttribute('aria-hidden', 'true');
    for (const [k, t] of STRAFE ? [['WASD', 'Laufen'], ['Maus ziehen', 'Umsehen'], ['E', 'Starten'], ['TAB', 'Plan']] : [['Klick', 'Hingehen'], ['WASD', 'Laufen'], ['Shift', 'Rennen'], ['E', 'Starten'], ['TAB', 'Plan']]) { const z = el('span'); z.append(el('kbd', null, k), t); tastenL.append(z); }
    wurzel.append(tastenL);
    // Runde Karte: Halle, Geräte, Waage, Weg zum nächsten Gerät; dreht mit der Kamera (vorn ist oben), N zeigt zur Rückwand der Halle
    const kc = el('canvas', 'live-karte'); kc.setAttribute('aria-hidden', 'true'); wurzel.append(kc);
    const kx = kc.getContext('2d'); let kUhr = 0;
    liveKarte = (dt) => {
      kUhr = Math.min(kUhr, 1 / 15) - Math.max(0, dt); if (kUhr > 0) return; kUhr = 1 / 15;   // ein negativer Bildabstand (erstes Bild nach dem Start) darf die Karte nicht anhalten
      const d = Math.min(2, window.devicePixelRatio || 1), cw = Math.round(kc.clientWidth * d); if (!cw) return;
      if (kc.width !== cw) { kc.width = cw; kc.height = cw; }
      const R = cw / 2, m = R / 15, co = Math.cos(kamW), si = Math.sin(kamW);
      const S = (x, z) => [R + (co * (x - F.x) - si * (z - F.z)) * m, R + (si * (x - F.x) + co * (z - F.z)) * m];
      kx.setTransform(1, 0, 0, 1, 0, 0); kx.clearRect(0, 0, cw, cw);
      kx.save(); kx.beginPath(); kx.arc(R, R, R - 1, 0, Math.PI * 2); kx.clip();
      kx.fillStyle = 'rgba(12,12,15,0.82)'; kx.fillRect(0, 0, cw, cw);
      const ecke = (pts, fuell, linie, lb) => { kx.beginPath(); pts.forEach(([x, z], i) => { const [u, v] = S(x, z); if (i) kx.lineTo(u, v); else kx.moveTo(u, v); }); kx.closePath(); if (fuell) { kx.fillStyle = fuell; kx.fill(); } if (linie) { kx.strokeStyle = linie; kx.lineWidth = lb * d; kx.stroke(); } };
      const hb = BREITE / 2; ecke([[-hb, zAnfang], [hb, zAnfang], [hb, zEnde], [-hb, zEnde]], 'rgba(40,40,46,0.9)', 'rgba(232,196,104,0.55)', 1.4);
      { const [u0, v0] = S(hb, zAnfang), [u1, v1] = S(hb, zEnde); kx.strokeStyle = 'rgba(120,170,230,0.8)'; kx.lineWidth = 2.4 * d; kx.beginPath(); kx.moveTo(u0, v0); kx.lineTo(u1, v1); kx.stroke(); }   // Glasfront
      const n = naechste(), ziel = n == null ? V(0, 0, zEnde + 0.2) : stationen[n].start;
      if (!umsehen) { const [u0, v0] = S(F.x, F.z), [u1, v1] = S(ziel.x, ziel.z); kx.setLineDash([3 * d, 3 * d]); kx.strokeStyle = 'rgba(247,222,147,0.9)'; kx.lineWidth = 1.6 * d; kx.beginPath(); kx.moveTo(u0, v0); kx.lineTo(u1, v1); kx.stroke(); kx.setLineDash([]); }
      for (const s of stationen) { const [u, v] = S(s.pos.x, s.pos.z); kx.fillStyle = s.fertig ? 'rgba(150,140,120,0.7)' : s.i === n ? '#F7DE93' : 'rgba(230,226,215,0.85)'; kx.fillRect(u - 3.2 * d, v - 3.2 * d, 6.4 * d, 6.4 * d); }
      if (waage) { const [u, v] = S(waage.pos.x, waage.pos.z); kx.strokeStyle = 'rgba(247,222,147,0.8)'; kx.lineWidth = 1.4 * d; kx.beginPath(); kx.arc(u, v, 3.4 * d, 0, Math.PI * 2); kx.stroke(); }
      kx.restore();
      kx.strokeStyle = 'rgba(232,196,104,0.6)'; kx.lineWidth = 1.5 * d; kx.beginPath(); kx.arc(R, R, R - 1.5 * d, 0, Math.PI * 2); kx.stroke();
      kx.fillStyle = '#F5F1E7'; kx.font = '700 ' + Math.round(10 * d) + 'px ' + SCHRIFT; kx.textAlign = 'center'; kx.textBaseline = 'middle'; kx.fillText('N', R + si * (R - 11 * d), R - co * (R - 11 * d));
      kx.save(); kx.translate(R, R); kx.rotate(kamW - H + Math.PI); kx.fillStyle = '#FFFFFF'; kx.beginPath(); kx.moveTo(0, -7 * d); kx.lineTo(5 * d, 6 * d); kx.lineTo(0, 3 * d); kx.lineTo(-5 * d, 6 * d); kx.closePath(); kx.fill(); kx.restore();
    };
    tipp.textContent = STRAFE ? (matchMedia('(pointer: coarse)').matches ? 'Knüppel: laufen · Wischen: umsehen · ' + (umsehen ? 'Kreis am Gerät: ansehen' : SELBST ? 'Kreis am Gerät: Training' : 'Gerät antippen: hingehen') : 'WASD: laufen · Maus ziehen: umsehen · ' + (umsehen ? 'Kreis am Gerät: ansehen' : SELBST ? 'Kreis am Gerät: Training' : 'Gerät anklicken: hingehen'))
      : matchMedia('(pointer: coarse)').matches ? 'Boden antippen: hingehen · Gerät antippen: trainieren' : 'Boden anklicken: hingehen · Gerät anklicken: trainieren · WASD geht auch';
  }

  /* ---------- Live-Gym: Qualität (Ziel 60 Bilder pro Sekunde, so scharf wie das Gerät schafft). Start am PC Stufe 4, am Handy Stufe 3; fällt der Schnitt über 1,5 s unter etwa 53 Bilder,
     geht es eine Stufe runter (erst Schärfe, dann Bodenspiegel, zuletzt der Schein). Hoch geht es nicht von selbst: Bei 60 Hz sieht man Reserven nicht an den Bildabständen. ---------- */
  const leuchten = LOOKL ? leuchtenBauen(THREE) : null, DPR = window.devicePixelRatio || 1, FEIN = matchMedia('(pointer: fine)').matches;
  // 27.11. (Strand-Gym Stufe 1): Am Handy geht zuerst der Bodenspiegel (die Halle wird dafür ein zweites Mal gezeichnet, das ist dort das Teuerste), erst danach die Schärfe. Am PC bleibt die Leiter wie bisher.
  const QS = FEIN ? [{ pr: 1, boden: 0, schein: false }, { pr: 1.25, boden: 0, schein: true }, { pr: 1.5, boden: 0.3, schein: true }, { pr: 2, boden: 0.4, schein: true }, { pr: 2.5, boden: 0.5, schein: true }, { pr: 3, boden: 0.5, schein: true }]
    : [{ pr: 1, boden: 0, schein: false }, { pr: 1.5, boden: 0, schein: false }, { pr: 2, boden: 0, schein: true }, { pr: 2, boden: 0.3, schein: true }, { pr: 2.5, boden: 0.4, schein: true }, { pr: 3, boden: 0.5, schein: true }];
  /* Zwei Grafik-Stufen (27.11.2026, Strand-Gym Stufe 1, Devin: „Und es soll ab iPhone XR laufen … Es soll noch immer flüssig laufen“): „handy“ (ein iPhone XR soll flüssig laufen) und
     „pc“ (schöner). Die Stufe legt das Budget und den Start fest, darin stellt die Start-Messung die Schärfe ein (QS). Budget je Bild, gemessen mit werkzeug/messe-grafik.js (Zahlen im Bericht):
     handy höchstens 800 Zeichenaufrufe und 700 000 Dreiecke (gemessen 28.11.: bis 770 und 650 000, wenn Bodenspiegel und Wandspiegel zugleich im Bild sind), Texturen bis 1024 px, Schärfe bis 3 (Start 2);
     pc höchstens 1 200 Zeichenaufrufe und 1 200 000 Dreiecke (gemessen bis 1 113 und 1 004 000), Texturen bis 2048 px (Start 2,5). Neue Teile der Welt müssen in diesem Rahmen bleiben.
     Ein Gerät, das selbst auf der kleinsten Einstellung (QS 0: Schärfe 1, ohne Bodenspiegel, ohne Schein) länger als SCHWACH_MS je Bild braucht, ist deutlich schwächer als ein iPhone XR:
     Es bekommt das Gym nicht, sondern „Nur mein Plan“ (beiSchwach, die App merkt es sich unter dk_gym_geraet). */
  const GRAFIK = FEIN ? 'pc' : 'handy', BUDGET = GRAFIK === 'pc' ? { aufrufe: 1200, dreiecke: 1200000, textur: 2048 } : { aufrufe: 800, dreiecke: 700000, textur: 1024 }, SCHWACH_MS = 40;
  const geraetMerken = (was) => { if (!test && !pr) geraetSchreib(Object.assign({ t: Date.now() }, was)); };
  // Rechner ganz ohne Grafikchip (Software-Zeichner: der unsichtbare Test-Browser, selten ein PC mit gesperrtem Treiber) werden nicht beurteilt: Handys zeichnen nie so, und die Tests der App
  // laufen genau dort. Nur für die Prüfung des Wegs „zu schwach“ zählt es doch: wenn im Eintrag dk_gym_geraet vorher pruef steht.
  const pruefSchwach = !!geraetLies().pruef;
  const ohneChip = () => { try { const gl = a.renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return !!e && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL))); } catch (x) { return false; } };
  let qStufe = FEIN ? 4 : 3, qSumme = 0, qN = 0, qFest = false, qSchlecht = 0, qAb = 0, qUrteil = null;   // qUrteil: 'ok' oder 'schwach', sobald die Start-Messung fertig ist
  const bildMess = { an: false, t0: 0, werte: [] };   // nur für die Prüfseite (27.11.): Rechenzeit je Bild messen
  const qStart = { an: LOOKL, bild: 0, t0: 0, werte: [], runden: 0, richt: 0, px: new Uint8Array(4) };   // Grafik (20.11.): Start-Messung, siehe qStartBild
  const qAnwenden = () => {
    const q = QS[qStufe]; a.renderer.setPixelRatio(Math.max(0.75, Math.min(q.pr, FEIN ? Math.max(DPR, 1.25) : DPR))); a.groesse();
    if (bodenSp) { bodenOpt.skala = q.boden; bodenOpt.halb = !FEIN || qStufe < 4;   // am PC erst, wenn er die volle Stufe nicht schafft
      bodenSp.mesh.material.uniforms.an.value = q.boden > 0 ? 1 : 0; }
    if (leuchten) leuchten.an = q.schein;
    const reich = qStufe >= (FEIN ? 2 : 3); windU.fein.value = reich ? 1 : 0; if (wolken) wolken.visible = reich; if (voegel) { voegel.an = reich; voegel.netz.visible = voegel.tag && reich; }   // Gym-Grafik d: Wolken und Möwen gehen als Erstes, wenn das Gerät zu langsam wird (Handy ab QS 2, PC ab QS 1)
  };
  const qMessen = (dt) => {
    if (!(dt > 0.002 && dt < 0.25) || document.hidden || qFest || qStart.an || qProbe.an || performance.now() < qAb) return;   // Grafik (20.11.): nicht während der Start-Messung und 2 s danach
    qSumme += Math.min(dt, 0.04); qN++; if (qSumme < 1.5) return;   // ein einzelner Ruckler (z. B. ein neues Teil kommt ins Bild) zählt höchstens 40 ms
    const mittel = qSumme / qN * 1000; qSumme = 0; qN = 0;
    qSchlecht = mittel > 18.8 ? qSchlecht + 1 : 0;
    if (qStufe > 0 && (qSchlecht >= 2 || mittel > 27)) { qProbe.an = true; qProbe.hoch = false; qProbe.werte = []; qProbe.mittel = mittel; qSchlecht = 0; }   // nach zwei langsamen Abschnitten (rund 3 s), bei starkem Ruckeln schon nach einem
    // War es nur eine kurze Störung (Handy hatte nebenbei zu tun), darf es nach 12 ruhigen Sekunden wieder eine Stufe hoch, nie über die Stufe der Start-Messung. Ruckelt es danach gleich wieder, nie mehr.
    qGut = mittel < 17.5 ? qGut + 1 : 0;
    if (qGut >= 8 && qStufe < qOben && !qHochAus) { qGut = 0; qProbe.an = true; qProbe.hoch = true; qProbe.werte = []; }
  };
  let qGut = 0, qOben = 0, qHochAus = false, qHochT = -1e9;
  // 31.12.2026: Vor jedem Schritt nach unten kurz nachmessen, was ein Bild wirklich braucht (6 Bilder, wie bei der Start-Messung), siehe stufenSchritt
  const qProbe = { an: false, werte: [], mittel: 0, t0: 0, begrenzt: 0 };
  const qProbeBild = () => {
    const gl = a.renderer.getContext(); try { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, qStart.px); } catch (e) { qProbe.an = false; return; }
    qProbe.werte.push(performance.now() - qProbe.t0); if (qProbe.werte.length < 6) return;
    qProbe.an = false; const w = qProbe.werte.sort((x, y) => x - y), arbeit = (w[2] + w[3]) / 2, n = qProbe.hoch ? 0 : stufenSchritt(qProbe.mittel, arbeit);
    if (qProbe.hoch) { if (arbeit < 10) { qStufe++; qHochT = performance.now(); qAnwenden(); qAb = qHochT + 500; } return; }
    if (n && performance.now() - qHochT < 15000) qHochAus = true;
    if (n) { qStufe = Math.max(0, qStufe - n); qAnwenden(); } else qProbe.begrenzt++;
    qAb = performance.now() + (n ? 500 : 15000);   // begrenzt der Browser, erst in 15 s wieder nachsehen
  };
  // Grafik (20.11.2026, Devin: „ab iPhone X … bevor die überhaupt starten, kriegen die direkt die passende Grafikeinstellung“): In den ersten Sekunden misst das Gym, wie lange ein
  // ganzes Bild wirklich braucht, Rechnen UND Grafikchip (am Ende des Bildes wird ein Bildpunkt gelesen, dann ist alles fertig gezeichnet). Nach 40 Bildern zum Aufwärmen je 6 Bilder:
  // unter 8 ms eine Stufe höher (schärfer), über 24 ms eine tiefer (so gemessen arbeiten Rechnen und Grafikchip nacheinander statt gleichzeitig, 24 ms heißt im Spiel rund 40 Bilder pro Sekunde),
  // dann noch einmal messen (höchstens 5 Runden, nach einem Schritt nach unten nie wieder hoch). Danach passt die laufende Messung weiter auf.
  const qStartBild = () => {
    if (qFest || document.hidden) { qStart.an = false; return; }
    qStart.bild++; if (qStart.bild < 40) return;
    const gl = a.renderer.getContext(); try { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, qStart.px); } catch (e) { qStart.an = false; return; }
    qStart.werte.push(performance.now() - qStart.t0); if (qStart.werte.length < 6) return;
    const w = qStart.werte.slice().sort((x, y) => x - y); let m = (w[2] + w[3]) / 2; qStart.werte = []; qStart.runden++; qStart.letzt = m;
    // 28.11. (Strand-Gym Stufe 1): Hat die letzte Stufe nach unten fast nichts gebracht (weniger als 12 % schneller) und dabei nur Schärfe oder Schein gekostet, bremst nicht der Grafikchip,
    // sondern das Rechnen. Dann zurück auf die schärfere Stufe und dort bleiben: unscharf und trotzdem langsam wäre das Schlechteste (gemessen mit 4-fach gedrosseltem Rechner).
    let neu = qStufe; const vor = qStart.vor;
    if (vor && qStart.richt < 0 && m > vor.ms * 0.88 && QS[qStufe].boden === QS[vor.stufe].boden) { qStufe = neu = vor.stufe; qAnwenden(); m = qStart.letzt = vor.ms; qStart.keinGewinn = true; }
    else if (m < 8 && qStart.richt >= 0 && qStufe < QS.length - 1) { neu++; qStart.richt = 1; } else if (m > (FEIN ? 24 : 18) && qStufe > 0) { qStart.vor = { stufe: qStufe, ms: m }; neu--; qStart.richt = -1; }   // 27.11.: am Handy schon ab 18 ms eine Stufe tiefer (flüssig geht vor: gemessen mit 4-fach gedrosseltem Rechner 22 ms = nur rund 40 Bilder pro Sekunde)
    if (neu !== qStufe && qStart.runden < 5) { qStufe = neu; qAnwenden(); qStart.bild = 30; return; }   // nach dem Wechsel 10 Bilder Pause, dann neu messen
    if (neu !== qStufe) { qStufe = neu; qAnwenden(); }
    qStart.an = false; qOben = qStufe; qAb = performance.now() + 2000;
    // 27.11. (Strand-Gym Stufe 1): das Urteil über das Gerät. Zu langsam selbst auf der kleinsten Einstellung = kein Gym, sondern „Nur mein Plan“
    qUrteil = LIVE && (qStufe === 0 || qStart.keinGewinn) && m > SCHWACH_MS && (!ohneChip() || pruefSchwach) ? 'schwach' : 'ok';
    if (qUrteil === 'schwach') { geraetMerken({ schwach: 1, ms: Math.round(m) }); if (beiSchwach && !test) setTimeout(() => { if (offen) { schliessen(false, true); beiSchwach(Math.round(m)); } }, 0); }
    else geraetMerken({ ok: 1, stufe: qStufe, ms: Math.round(m) });
  };
  // 17.11. (Devin: „flüssig auf schwächeren Smartphones“): Steht die Figur am Handy still und nichts fährt, wird nur jedes zweite Bild gerechnet (30 statt 60 pro Sekunde).
  // Atmen, Meer und Ringe laufen weiter, nur in halber Bildrate. Sobald etwas passiert (Knüppel, Laufen, Kamera, Station), sofort wieder volle Rate. Am PC nie.
  let spar = 0, ruhigT = 0, sparBild = false; const zaehler = { bilder: 0, gerechnet: 0 };   // zaehler: nur für die Prüfseite
  const sparen = (dt) => {
    const schaut = performance.now() - kamHand < 700 || kamDreh != null || zeiger.size > 0 || !!kamStickX || !!kamStickY;   // 31.12.2026: Umsehen und Zoomen im Stand laufen mit voller Rate (vorher nur halb: das ruckelte)
    const ruhig = !FEIN && !schaut && aktiv == null && modus === 'gehen' && !gang && !kamFlug && !auftritt && !gehX && !gehY && gehV === 0 && !standSchritt && fussAusT === 0 && hupf === 0 && !posAn && schrittL < 0.005;
    ruhigT = ruhig ? ruhigT + dt : 0; sparBild = ruhigT > 1.5 && !sparBild;
    if (sparBild) spar += dt;
    return sparBild;
  };
  { const malen = a.renderer.render.bind(a.renderer); a.renderer.render = (s, k) => { if (!sparBild) malen(s, k); }; }
  if (LOOKL) { qAnwenden(); a.beiBild = () => { if (!sparBild) leuchten.zeichne(a.renderer); if (modus === 'station' && erkAn) erkHoehe(); if (erkBild) erkBild(); if (!sparBild && qStart.an) qStartBild(); else if (!sparBild && qProbe.an) qProbeBild(); if (bildMess.an && !sparBild) { try { const gl = a.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, qStart.px); bildMess.werte.push(performance.now() - bildMess.t0); } catch (e) { bildMess.an = false; } } }; }

  // Stufe 2d (Bitte von LOOK, 30.11.2026): Ist ein Blatt der App offen, laufen keine zwei 3D-Bilder gleichzeitig: das Gym rechnet und zeichnet nichts (sparBild), die Zeit steht.
  // Nach dem Schließen geht es mit dem nächsten Bild weiter, ohne die Pause nachzuholen; die Grafik-Messung lässt die ersten 5 Bilder aus.
  let blattWar = false, blattNach = 0;
  const blattOffen = () => !!document.querySelector('.blatt.offen:not(.cf-zeigt), .raum-rekord-blatt.offen');   // Stufe 2j: auch das Blatt der Rekord-Wand pausiert das Gym. Coach DK fragen (07.12.): das kleine durchsichtige Antwort-Blatt (.cf-zeigt) hat kein eigenes 3D, das Gym zeigt darüber die Antwort an der Figur
  a.kameraFolgt = (dtRoh) => {
    if (blattOffen()) { sparBild = true; spar = 0; blattWar = true; zaehler.blatt = (zaehler.blatt || 0) + 1; return; }
    if (blattWar) { blattWar = false; sparBild = false; spar = 0; ruhigT = 0; blattNach = 5; }
    zaehler.bilder++; if (sparen(dtRoh)) return; zaehler.gerechnet++;
    if (test) { const i = a.renderer.info; i.autoReset = false; bildInfo = { aufrufe: i.render.calls, dreiecke: i.render.triangles }; i.reset(); }   // Prüfseite: Zeichenaufrufe und Dreiecke des ganzen letzten Bildes (mit Spiegeln und Schein)
    if (qProbe.an) qProbe.t0 = performance.now();
    if (qStart.an) qStart.t0 = performance.now();   // Grafik (20.11.): Start-Messung
    if (bildMess.an) bildMess.t0 = performance.now();   // Prüfseite: Rechenzeit je Bild (bis der Grafikchip fertig ist)
    const dt = dtRoh + spar; spar = 0;
    zeit += dt;
    if (liveKarte) liveKarte(dt);
    if (!STILL) boote.forEach((g, i) => { g.position.y = -0.45 + Math.sin(zeit * 0.7 + i * 1.7) * 0.07; g.rotation.z = Math.sin(zeit * 0.55 + i) * 0.025; g.rotation.x = Math.sin(zeit * 0.43 + i * 2.1) * 0.02; });
    if (LOOKL) { if (blattNach > 0) blattNach--; else qMessen(dtRoh); leuchten.stark = 0.45 + 0.27 * zn; leuchten.schwelle = 0.93 - 0.21 * zn; }   // nachts mehr Schein, am Abend weniger (der helle Himmel soll nicht verschwimmen)
    // Figur: läuft oder steht (an der Station übernimmt die Ansicht)
    if (aktiv == null) {
      let bewegt = 0;
      if (warte > 0) { warte -= dt; if (warte <= 0 && nachWarte) { const f = nachWarte; nachWarte = null; f(); } }
      else if (nachWarte) { const f = nachWarte; nachWarte = null; f(); }
      if (aktiv == null) {
        if (gang) {
          const vMax = gang.tempo || (LOOKL ? (ebene === 'oben' ? JOGG_OBEN : JOGG) : TEMPO);   /* Stufe 2k: oben wie bisher */ /* Gang 3 (20.11.): zum Gerät so schnell wie der Sprint (vorher 3,2 m/s) */ let vG = vMax; zugJetzt = 1;
          if (LOOKL && !STILL) {   // 17.11. (Fuß rutschte beim Losgehen und beim Ankommen bis 10 cm): auf dem Weg zum Gerät oder zum angetippten Punkt weich anlaufen (rund 0,4 s) und vor dem Ziel abbremsen
            let bis = 0, p = F; for (let j = gang.i; j < gang.punkte.length; j++) { bis += Math.hypot(gang.punkte[j].x - p.x, gang.punkte[j].z - p.z); p = gang.punkte[j]; }
            gang.v = Math.min(vMax, (gang.v || 0) + 7 * dt, Math.max(0.6, Math.sqrt(2 * 4 * bis))); vG = gang.v;
          }
          let rest = (STILL ? 1000 : vG) * dt;
          while (rest > 0 && gang) {
            const z = gang.punkte[gang.i], dx = z.x - F.x, dz = z.z - F.z, l = Math.hypot(dx, dz);
            if (l <= rest) {
              F.x = z.x; F.z = z.z; rest -= l; gang.i++;
              if (gang.i >= gang.punkte.length) { const dann = gang.dann; gang = null; if (dann) dann(); }
            } else { F.x += dx / l * rest; F.z += dz / l * rest; zielH = Math.atan2(dx, dz); rest = 0; }
          }
          // Weg zum Gerät (antippen) geht die Figur selbst: dann dreht die Kamera weich hinter sie (hat man eben selbst gedreht, 1,5 s nicht)
          if (STRAFE && (LIVE || PRK) && modus === 'lauf' && performance.now() - kamHand > 1500) kamW += winkelDiff(kamW, H + Math.PI) * (1 - Math.exp(-dt * 1.8));
          bewegt = gang ? (gang.tempo || TEMPO) / TEMPO : 1;
        } else if (sitzt && modus === 'gehen') {   // Stufe 2d: auf der Bank oder der Liege
          ruheGehen(dt);
        } else if (tuerAni && modus === 'gehen') {   // Stufe 2i: an der Saunatür (Hand am Griff, Tür schwingt): stehen bleiben, der Knüppel gilt nicht
          tuerStehen(dt);
        } else if (trep && modus === 'gehen') {   // Stufe 2c: auf der Wendeltreppe
          treppeGehen(dt);
        } else if (modus === 'gehen' && (gehX || gehY || (LOOKL && gehV > 0.02))) {
          const sin = Math.sin(kamW), cos = Math.cos(kamW), st = Math.hypot(gehX, gehY);
          let dx = gehX * cos + gehY * sin, dz = -gehX * sin + gehY * cos;
          if (LOOKL) {   // G19: Tempo steigt in rund 0,3 s, fällt in rund 0,25 s; ohne Knüppel läuft die Figur in der letzten Richtung aus
            // 17.11. (Wende rutschte 16 cm): Tempo als Richtung mit Betrag. Kehrt man um, bremst die Figur erst ab und läuft dann in die neue Richtung an (vorher sprang die Laufrichtung sofort um, sie glitt rückwärts)
            // 17.11. nachts (wie im Spiel): Die Figur schaut, wohin du siehst. Vor geht voll, zurück langsamer (60 %), zur Seite mit Seitschritten (50 %); rennen nur nach vorn
            const rv = st > 0.01 ? (dx * Math.sin(H) + dz * Math.cos(H)) / st : 1, rs2 = Math.max(0, 1 - rv * rv);
            const fV = !STRAFE ? 1 : rv >= 0 ? rv * rv + rs2 * 0.5 : rv * rv * 0.6 + rs2 * 0.5;
            // Gang 3 (20.11.): immer Sprint, schon ab gut einem Drittel Knüppel-Ausschlag volles Tempo (Devin: „lieber den Sprinten die ganze Zeit anhaben“, die Kunden sollen nicht lange am Handy sitzen)
            // 27.11. (Strand-Gym Stufe 1): ruhiges Tempo. Knüppel wenig gedrückt = schlendern (halbes Tempo), ganz gedrückt = zügig gehen (JOGG); Tasten gehen immer zügig
            const vZiel = st > 0.01 ? (0.5 + 0.5 * klemme((st - 0.3) / 0.55, 0, 1)) * (ebene === 'oben' ? JOGG_OBEN : JOGG) * (STRAFE ? 1 : fV) : 0, zx = st > 0.01 ? dx / st * vZiel : 0, zz = st > 0.01 ? dz / st * vZiel : 0;
            gegenEingabe = st > 0.01 && gehV > 0.05 && (dx / st * gehDx + dz / st * gehDz) < -0.3;
            const kv = Math.min(1, dt * (vZiel > gehV ? 9 : 12)); gehVx += (zx - gehVx) * kv; gehVz += (zz - gehVz) * kv; gehV = Math.hypot(gehVx, gehVz);
            if (gehV < 0.02 && !vZiel) gehV = gehVx = gehVz = 0;
            if (fussAusT > 0) gehV = gehVx = gehVz = 0;   // 17.11.: während des Anhalte-Schritts steht der Körper; danach läuft er neu an
            if (gehV > 1e-4) { gehDx = gehVx / gehV; gehDz = gehVz / gehV; }
            // 17.11. abends: erst drehen, dann gehen. Zeigt der Körper (noch) nicht dorthin, wohin es geht (Wende, Seitwärts, Rückwärts), kommt er kaum voran, bis er sich gedreht hat:
            // bis 30° voll, bei 60° halb, ab 90° fast nichts. Vorher lief er mit voller Geschwindigkeit quer zur Blickrichtung, und die Füße glitten seitlich über den Boden.
            // 17.11. nachts: Mit der Steuerung wie im Spiel dreht sich der Körper nicht mehr in die Laufrichtung, er geht seitwärts und rückwärts mit eigenen Schritten. Darum gilt das hier nur noch ohne sie.
            const zug = zugJetzt = gehV > 1e-4 ? klemme((Math.cos(winkelDiff(H, Math.atan2(gehDx, gehDz))) - 0.2) / 0.6, 0.08, 1) : 1;
            F.x += gehVx * dt * zug; F.z += gehVz * dt * zug; zielH = st > 0.01 ? Math.atan2(dx, dz) : Math.atan2(gehDx, gehDz); selbstBewegt = true; bewegt = gehV / GEH; dx = gehDx; dz = gehDz;
          } else {
            const tempo = TEMPO * (LIVE && sprint ? 1.75 : 1);
            F.x += dx * tempo * dt; F.z += dz * tempo * dt; zielH = Math.atan2(dx, dz); bewegt = st * tempo / TEMPO;
          }
          if (LIVE && !STRAFE && performance.now() - kamHand > 900) {   // seit 17.11. nachts nur ohne die Steuerung wie im Spiel: dort dreht die Kamera nie von selbst, nur mit dem Finger, der Maus oder den Pfeiltasten. 16.11. (Devin: „wenn ich mich umdrehen will, sieht das komplett komisch aus“): beim Laufen dreht die Kamera weich hinter die Figur, außer man läuft auf die Kamera zu
            // 17.11. abends (Devin: „du kannst dich nicht einfach irgendwo hinbewegen“): Hielt man den Knüppel zur Seite, drehte die Kamera mit und die Figur lief im engen Kreis.
            // Jetzt dreht die Kamera nur nach, wenn man ungefähr nach vorn läuft (bis 60° zur Seite, je seitlicher desto schwächer). Seitwärts oder rückwärts läuft die Figur geradeaus dorthin.
            const d = winkelDiff(kamW, zielH + Math.PI), sk = Math.max(0, 1 - Math.abs(d) / 1.05); if (sk > 0) kamW += d * (1 - Math.exp(-dt * 2.2 * Math.min(1, st) * sk));
          }
          for (const h of (ebene === 'oben' ? hindernisseOben : hindernisse)) {   // Live-Gym: nicht durch Möbel, Statuen, Pflanzen und Deko-Geräte laufen, sondern daran entlang
            if (h.treppe) treppeUnten(h); else if (h.box) { const r = 0.35, x0 = h.box[0] - r, x1 = h.box[1] + r, z0 = h.box[2] - r, z1 = h.box[3] + r; if (F.x > x0 && F.x < x1 && F.z > z0 && F.z < z1) { const w = [F.x - x0, x1 - F.x, F.z - z0, z1 - F.z], m = Math.min(...w); if (m === w[0]) F.x = x0; else if (m === w[1]) F.x = x1; else if (m === w[2]) F.z = z0; else F.z = z1; } }
            else { const ex = F.x - h.x, ez = F.z - h.z, l = Math.hypot(ex, ez), r = h.r + 0.35; if (l < r && l > 0.001) { F.x = h.x + ex / l * r; F.z = h.z + ez / l * r; } }
          }
          if (ebene === 'unten') for (const s of stationen) { const ex = F.x - s.pos.x, ez = F.z - s.pos.z, l = Math.hypot(ex, ez); if (l < 1.3 && l > 0.001) { F.x = s.pos.x + ex / l * 1.3; F.z = s.pos.z + ez / l * 1.3; } }
          if (ebene === 'oben') obenHalten(); else { F.x = Math.max(F.x, -BREITE / 2 + FIGUR_RAND); F.z = klemme(F.z, zEnde + FIGUR_RAND, zAnfang - FIGUR_RAND); }
          glasHalten(dt);
          if (TR) treppeEingang();   // Stufe 2c: unten im Gang zur ersten Stufe oder oben auf der Brücke, Knüppel zur Treppe: hinauf oder hinunter   // rechts ist die Glasfront: nah heran, aber nichts vom Körper geht hindurch (27.11.)
        }
      }
      const ausStation = warAktiv; warAktiv = aktiv != null; const selbstBewegtJetzt = selbstBewegt; selbstBewegt = false;   // zurück von Station, Waage oder Spiegel: wie versetzt (die Merker vom Hinlaufen gelten nicht mehr)
      if (STRAFE && modus === 'gehen' && !gang && aktiv == null) {   // wie im Spiel: auch im Stand dreht die Figur mit dem Blick (Pfeiltasten links und rechts drehen ebenfalls); die Füße tippeln dabei mit
        if (tastenDreh) { kamW -= tastenDreh * 2.2 * dt; kamHand = performance.now(); kamDreh = null; }
        if (kamWVor == null) kamWVor = kamW;
        if (!selbstBewegtJetzt) zielH += winkelDiff(kamWVor, kamW);   // Gang 3 (20.11.): im Stand dreht die Figur so weit mit, wie die Kamera dreht (das Mitschrauben der Beine bleibt)
        kamWVor = kamW;
      }
      if (aktiv == null) {
        if (LOOKL && trep) treppeTakt(dt);   // Stufe 2c: auf der Treppe zählt der Takt der Stufen
        else if (LOOKL && sitzt) ruheTakt(dt);   // Stufe 2d: sitzt oder liegt
        else if (LOOKL) {
          const w = winkelDiff(H, zielH), hVor = H, wMax = selbstBewegtJetzt ? 5.8 : 4.0; H += klemme(w * Math.min(1, dt * (selbstBewegtJetzt ? 13 : 10)), -wMax * dt, wMax * dt);   // G19: höchstens 230 °/s, weich; Gang 3: beim Laufen bis 330 °/s
          drehT += ((dt > 0.001 ? Math.abs(winkelDiff(hVor, H)) / dt : 0) - drehT) * Math.min(1, dt * 10);   // 17.11. abends: wie schnell sich der Körper gerade dreht (rad/s, geglättet)
          const ddx = F.x - FV.x, ddz = F.z - FV.z, weg = Math.hypot(ddx, ddz); FV.set(F.x, 0, F.z);
          // Kombitest 3D-Ablauf (16.11.): Versetzt (Zurück von der Station, Waage, Spiegel, PR-Tür, Start, Prüfseite) = weiter als Rennen in einem Bild schafft: kein Schritt, kein Anhalten,
          // alle Fuß-Merker weg und die Figur steht sofort am neuen Platz (sonst zog das Anhalten sie zum alten Standfuß zurück).
          const versetzt = (ausStation || weg > Math.max(0.25, JOGG * dt * 3));
          if (versetzt) { for (const sd of ['l', 'r']) { fussFest[sd].an = false; fussFest[sd].ab = 0; fussZuletzt[sd] = null; standAnker[sd].an = false; fussWeltZuletzt[sd] = null; } fussAusT = 0; warLauf = false; standSchritt = null; standLetzt = null; haltSperre = 0; vGlatt = 0; schrittL = 0; gehV = gehVx = gehVz = 0; gangX = Math.sin(H); gangZ = Math.cos(H); gangVX = gangVZ = 0; }
          else if (dt > 0.001 && weg < 1) {   // 17.11. nachts: wohin die Figur gerade geht (Welt): Tempo als Pfeil geglättet, die Richtung erst ab 5 cm/s (sonst bleibt die letzte); kehrt sie um, dreht der Pfeil durch null und die Richtung springt sauber um
            const k = Math.min(1, dt * 14); gangVX += (ddx / dt - gangVX) * k; gangVZ += (ddz / dt - gangVZ) * k; const l = Math.hypot(gangVX, gangVZ);
            if (l > 0.05) { const nx = gangVX / l, nz = gangVZ / l; if (nx * gangX + nz * gangZ < -0.2) ph = -ph; gangX = nx; gangZ = nz; }   // kehrt die Richtung auf einen Schlag um (W, dann S): Takt spiegeln, dann bleiben beide Füße, wo sie sind (vorher sprang der Fuß in der Luft bis 45 cm)
          }
          const gangV = gangX * Math.sin(H) + gangZ * Math.cos(H), gangS2 = Math.max(0, 1 - gangV * gangV);   // Anteil vor/zurück (1 vor, -1 zurück) und seitwärts (Quadrat) zur Körperrichtung
          const v = dt > 0.001 && weg < 1 && fussAusT === 0 && !versetzt ? weg / dt : 0; vGlatt += (v - vGlatt) * Math.min(1, dt * 12);   // Fehlersuche 16.11.: beim Anhalten setzt sich der Körper über den Standfuß; das ist kein Gehen (sonst fing der Schritt neu an und die Füße sprangen bis 24 cm)
          // 17.11. (Kombitest: Fuß rutscht nach dem Anhalten bis 32 cm): Wird die Figur langsam und will nicht weiter (oder kehrt um), endet der Gang sofort und der Anhalte-Schritt übernimmt.
          // Vorher lief der Schritt noch rund 0,4 s am Platz weiter, der Takt stand, die Schrittweite schrumpfte, und der Fuß am Boden glitt zur Mitte.
          if (haltSperre > 0) haltSperre = vGlatt < 0.08 ? 0 : Math.max(0, haltSperre - dt);   // nach dem Anhalten kein neuer Schritt für höchstens 0,25 s (vorher flackerte er ein paar Bilder, der Fuß sprang bis 17 cm)
          if (schrittL > 0.012 && !gang && vGlatt < 0.3 && (!(gehX || gehY) || gegenEingabe || zugJetzt < 0.5)) {   // 17.11. abends: auch beim Drehen im Stand (kein Schritt am Platz, die Füße tippeln mit)
            schrittL = 0; gehV = gehVx = gehVz = 0; haltSperre = 0.25; }
          // Schrittweite je Richtung (17.11. nachts, Steuerung wie im Spiel): vor wie bisher, zurück 80 %, Seitschritte kurz (rund 13 cm, die Füße gehen auseinander und wieder zusammen)
          else schrittL += ((vGlatt > 0.08 && !(haltSperre > 0) && !(!STRAFE && !warLauf && Math.abs(winkelDiff(H, zielH)) > 0.6) && !(zugJetzt < 0.5 && vGlatt < 0.3) ? (STRAFE ? gangV * gangV * SCHRITT * klemme(vGlatt / GEH, 0.55, 2.0) * (gangV < 0 ? 0.8 : 1) + gangS2 * 0.13 * klemme(vGlatt / 0.75, 0.6, 1.25) : SCHRITT * klemme(vGlatt / GEH, 0.55, 2.0)) * Math.min(klemme(1 - drehT / 5, 0.45, 1), klemme(1 - Math.abs(winkelDiff(H, zielH)) / 1.6, 0.4, 1)) : 0) - schrittL) * Math.min(1, dt * 9);   // Schritt wächst mit dem Tempo (Takt aus dem Weg, die Füße rutschen nicht): seit 19.11.2026 (Devin: „schneller, sauber, flüssig“) Gehen 2,2 m/s mit rund 125, Rennen 4 m/s mit rund 165 Schritten pro Minute
          // Glas (27.11.): geht es auf eine Scheibe zu, werden die Schritte so kurz, dass die Fußspitze davor bleibt (mit Fleisch und Reserve wie in der Sicherung rund 42 cm vor dem Fußpunkt, ein Fuß steht bis 20 cm neben der Mitte; so greift die Sicherung kaum ein und nichts ruckt)
          for (const s of scheiben) { const gn = gangX * s.nx + gangZ * s.nz; if (gn > 0.05 && anScheibe(s)) schrittL = Math.min(schrittL, Math.max(0, (s.d - (s.nx * F.x + s.nz * F.z) - 0.2 * Math.sqrt(Math.max(0, 1 - gn * gn))) / gn - 0.42)); }
          if (ebene === 'oben') for (const hb of hindernisseOben) {   // Stufe 2d: vor Wand, Glas, Bank, Ofen und Liege der Sauna ebenso kürzere Schritte (Abstand zur Kiste in Gangrichtung)
            if (!hb.kurz) continue;
            const qx = klemme(F.x, hb.box[0], hb.box[1]) - F.x, qz = klemme(F.z, hb.box[2], hb.box[3]) - F.z, dq = Math.hypot(qx, qz);
            if (dq < 1e-6 || dq > 1.2) continue;
            const gn = (gangX * qx + gangZ * qz) / dq; if (gn > 0.05) schrittL = Math.min(schrittL, Math.max(0, (dq - 0.2 * Math.sqrt(Math.max(0, 1 - gn * gn))) / gn - 0.45));
          }
          if (schrittL > 0.012 && weg < 1 && !versetzt) ph += Math.PI * weg / Math.max(0.25, 2 * schrittL);   // Takt aus dem Weg: die Füße schaffen genau den Weg
        } else {
          H += winkelDiff(H, zielH) * Math.min(1, dt * 11);
          schrittL += ((bewegt ? SCHRITT * Math.max(0.55, bewegt) : 0) - schrittL) * Math.min(1, dt * 9);
        }
        const posi = V(0, 0, 0);
        const lauft = trep ? Math.abs(trep.v) > 0.05 : sitzt ? false : schrittL > 0.012;
        if (lauft && !LOOKL) ph += (TEMPO * Math.max(0.6, bewegt || 0.6) / Math.max(0.2, schrittL)) * dt;
        const gangVor = STRAFE ? gangX * Math.sin(H) + gangZ * Math.cos(H) : 1;   // seitwärts und rückwärts lehnt sich der Oberkörper nicht nach vorn
        const pose = trep ? treppePose(posi) : sitzt ? ruhePose(posi) : lauft ? stehen(posi, H, { phase: ph, schritt: schrittL, neigung: (2 + 8 * (schrittL / SCHRITT)) * Math.max(0.15, gangVor) }) : stehen(posi, H);
        if (tuerAni) tuerHandPose(pose);   // Stufe 2i: Hand am Griff der Saunatür
        // 17.11. abends (Devin: „die Füße bleiben fest am Boden, wenn du dich drehen willst … dann bleiben die Füße hintereinander. Können wir machen, dass die Füße wirklich immer mit dem Körper mitbleiben?“):
        // Neue Regel, einfach statt festgeklebt: Die Füße hängen am Körper. Sie zeigen in Körperrichtung, stehen hüftbreit nebeneinander und drehen mit, wenn sich der Körper dreht.
        // Beim Gehen kommen sie direkt aus dem Schritt (der Takt folgt dem Weg, darum steht der Fuß am Boden beim Geradeausgehen trotzdem still). Beim Drehen gleiten sie lieber eine Spur, als sich zu verdrehen.
        const vorX = Math.sin(H), vorZ = Math.cos(H), liX = Math.cos(H), liZ = -Math.sin(H);
        const zuKoerper = (v) => ({ s: v.x * liX + v.z * liZ, v: v.x * vorX + v.z * vorZ }), ausKoerper = (k, fp) => { fp.x = liX * k.s + vorX * k.v; fp.z = liZ * k.s + vorZ * k.v; };
        const ebenAngehalten = LOOKL && warLauf && !lauft, inLuft = ebenAngehalten ? (!fussFest.l.an ? 'l' : !fussFest.r.an ? 'r' : null) : null;
        if (LOOKL && !trep && !sitzt) {
          if (lauft) {   // Losgehen: stand ein Fuß noch ein paar Zentimeter neben seinem Platz, geht er in 0,15 s weich in den Schritt (kein Sprung)
            // 17.11. nachts (Steuerung wie im Spiel): Die Schritte gehen in die Richtung, in die die Figur gerade geht (MX, MZ), auch wenn der Körper woanders hinschaut: rückwärts, seitwärts, schräg.
            // Der Platz unter der Hüfte bleibt quer zum Körper; seitwärts stehen die Füße dafür weiter auseinander (so viel wie ein Seitschritt), dann kreuzen sie nie. Geradeaus vor ist alles wie bisher.
            const MX = STRAFE ? gangX : vorX, MZ = STRAFE ? gangZ : vorZ, QX = MZ, QZ = -MX, breit = STRAFE ? schrittL * Math.abs(MX * liX + MZ * liZ) : 0, schrittAn = {};
            const zuGang = (v) => ({ s: v.x * QX + v.z * QZ, v: v.x * MX + v.z * MZ });
            for (const [sd, sg] of [['l', 0], ['r', Math.PI]]) {   // Fuß am Boden gleichmäßig nach hinten, genau so schnell wie der Körper nach vorn (im Schritt aus stehen() lief er wie eine Welle, darum glitt er bis 18 cm)
              const phi = ((ph + sg) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), fp = pose.fuss[sd], k = zuKoerper(fp), seite = Math.sign(k.s) || (sd === 'l' ? 1 : -1);
              const sv = phi >= Math.PI / 2 && phi <= 1.5 * Math.PI ? schrittL * (1 - 2 * (phi - Math.PI / 2) / Math.PI) : k.v, ss = k.s + seite * breit;
              fp.x = liX * ss + MX * sv; fp.z = liZ * ss + MZ * sv; schrittAn[sd] = sv;
            }
            // Der Fuß am Boden bleibt stehen, aber an einer kurzen Leine: nie mehr als 7 cm von seinem Platz am Körper. Geradeaus ist er genau dort (er steht still);
            // dreht sich der Körper oder wechselt er die Richtung, gleitet der Fuß an der Leine mit, statt zurückzubleiben, sich zu verdrehen oder hinter dem anderen zu stehen.
            for (const [sd, sg] of [['l', 0], ['r', Math.PI]]) {
              const fz = fussFest[sd], fp = pose.fuss[sd], w = !warLauf && fussWeltZuletzt[sd], phi = ((ph + sg) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), amBoden = phi >= Math.PI / 2 && phi <= 1.5 * Math.PI;
              const tx = F.x + fp.x, tz = F.z + fp.z;
              if (amBoden) {
                if (!fz.an) { const wz = fussWeltZuletzt[sd]; fz.an = true; fz.ab = 0; fz.x = wz ? wz.x : tx; fz.z = wz ? wz.z : tz; fz.lim = Math.max(LEINE, Math.abs(zuGang({ x: fz.x - tx, z: fz.z - tz }).s)); if (STRAFE) { fz.mx = MX; fz.mz = MZ; } }   // er setzt genau dort auf, wo er gerade ist, auch mitten aus einem Tippelschritt; steht er dabei weiter daneben, wird die Leine in Ruhe kürzer (sonst sprang er bis 18 cm)
                fz.lim = Math.max(LEINE, (fz.lim || LEINE) - dt * 0.4);
                // Leine quer zur Gangrichtung 7 cm (nie hintereinander, nie über Kreuz); längs darf er so weit stehen, wie ein Schritt reicht (beim Beschleunigen und Bremsen gleitet er so nicht)
                // 18.11. nachts (Steuerung wie im Spiel, Richtungswechsel mitten im Schritt, z. B. seitwärts auf rückwärts): Die Leine gilt in der Richtung, in der der Fuß aufgesetzt hat.
                // Ändert sich die Gangrichtung, wird sie quer dazu länger (90°: plus 30 cm), so bleibt der Fuß stehen, bis er dran ist, statt mit dem Körper zu gleiten (vorher bis 34 cm). Geradeaus ist alles wie bisher.
                const PX = fz.mx != null ? fz.mx : MX, PZ = fz.mz != null ? fz.mz : MZ, PQX = PZ, PQZ = -PX, lim = fz.lim + Math.min(0.35, 0.3 * (1 - (PX * MX + PZ * MZ)));
                const eS = (fz.x - tx) * PQX + (fz.z - tz) * PQZ, eV = (fz.x - tx) * PX + (fz.z - tz) * PZ, tv = fp.x * PX + fp.z * PZ, es = klemme(eS, -lim, lim), ev = klemme(tv + eV, -0.5, 0.5) - tv;
                if (es !== eS || ev !== eV) { fz.x = tx + PQX * es + PX * ev; fz.z = tz + PQZ * es + PZ * ev; }
                fp.x = fz.x - F.x; fp.z = fz.z - F.z;
              } else {
                if (fz.an) { fz.an = false; fz.mx = fz.mz = null; fz.dx = fz.x - tx; fz.dz = fz.z - tz; fz.ab = 1; } else if (w) { fz.dx = w.x - tx; fz.dz = w.z - tz; fz.ab = 1; }
                if (fz.ab > 0) { fz.ab = Math.max(0, fz.ab - dt / 0.14); const k = glatt(klemme(fz.ab * 1.35, 0, 1)); fp.x += fz.dx * k; fp.z += fz.dz * k; }   // in der Luft weich an den Platz im Schritt
              }
              fussZuletzt[sd] = zuKoerper(fp);
            }
            fussAusT = 0;
          }
          // Anhalten: kein eigener Ablauf mehr. Die Füße stehen, wo sie gerade sind, und tippeln mit denselben kleinen Schritten wie beim Drehen im Stand an ihren Platz (der weitere zuerst).
          warLauf = lauft;
        }
        if (LOOKL) {   // Kombitest G19 (Devins Regel: nichts geht durch den Körper): die Füße kreuzen nie, sie bleiben mindestens 17 cm seitlich auseinander
          const fl = pose.fuss.l, fr = pose.fuss.r, lat = (fl.x - fr.x) * liX + (fl.z - fr.z) * liZ;
          if (lat < 0.17) { const d = 0.17 - lat; fl.x += liX * d / 2; fl.z += liZ * d / 2; fr.x -= liX * d / 2; fr.z -= liZ * d / 2; }
        }
        // Im Stand (auch nach dem Anhalten und bei „weniger Bewegung“): Dreht sich der Körper oder rückt er ein Stück, tippeln die Füße mit kleinen Schritten mit (0,2 s, abwechselnd).
        // Ein Fuß am Boden bleibt nie mehr als 6 cm oder 15° hinter seinem Platz zurück: wird es mehr (schnelle Drehung), gleitet er einfach mit. So kleben sie nicht und stehen nie hintereinander.
        if (LOOKL && !trep && !sitzt && !lauft && fussAusT === 0 && aktiv == null && !posAn) {
          for (const sd of ['l', 'r']) {
            const fp = pose.fuss[sd], a = standAnker[sd], nx = F.x + fp.x, nz = F.z + fp.z;
            if (inLuft === sd && !a.an) { const z = fussWeltZuletzt[sd]; if (z) { standSchritt = { sd, t: 0.35, x0: z.x, z0: z.z }; } }   // war beim Anhalten in der Luft: setzt mit seinem Schritt auf, statt auf den Boden zu fallen
            if (!a.an) { const z = fussWeltZuletzt[sd]; a.an = true; a.x = z ? z.x : nx; a.z = z ? z.z : nz; a.h = z ? z.h : H; a.lim = Math.max(0.06, Math.hypot(a.x - nx, a.z - nz)); }   // nach dem Anhalten darf er erst weiter weg sein, bis er dran ist
            if (standSchritt && standSchritt.sd === sd) {
              standSchritt.t = Math.min(1, standSchritt.t + dt / 0.17); const k = glatt(klemme((standSchritt.t - 0.1) / 0.8, 0, 1));
              a.x = standSchritt.x0 + (nx - standSchritt.x0) * k; a.z = standSchritt.z0 + (nz - standSchritt.z0) * k; fp.y += 0.035 * Math.sin(Math.PI * standSchritt.t);
              if (standSchritt.t >= 1) { a.h = H; a.lim = 0.06; standSchritt = null; standLetzt = sd; }
            } else {
              const ab = Math.hypot(a.x - nx, a.z - nz), dw = Math.abs(winkelDiff(a.h, H));
              if (!standSchritt && (ab > 0.035 || dw > 0.17)) {
                const o = sd === 'l' ? 'r' : 'l', b = standAnker[o], abO = b.an ? Math.hypot(b.x - F.x - pose.fuss[o].x, b.z - F.z - pose.fuss[o].z) : 0, dwO = b.an ? Math.abs(winkelDiff(b.h, H)) : 0;
                const auchDort = abO > 0.035 || dwO > 0.17;   // müssen beide, dann abwechselnd (nie zweimal derselbe Fuß hintereinander)
                if (!auchDort || standLetzt !== sd) standSchritt = { sd, t: 0, x0: a.x, z0: a.z };
              }
              if (!(standSchritt && standSchritt.sd === sd)) {   // am Boden: höchstens 6 cm und 15° zurück, sonst gleitet er mit
                a.lim = Math.min(a.lim || 0.06, Math.max(0.06, ab)); if (ab > a.lim) { const f = a.lim / ab; a.x = nx + (a.x - nx) * f; a.z = nz + (a.z - nz) * f; }
                const w = winkelDiff(H, a.h); if (Math.abs(w) > 0.26) a.h = H + Math.sign(w) * 0.26;
              }
            }
            fp.x = a.x - F.x; fp.z = a.z - F.z;
          }
        } else if (LOOKL) { standAnker.l.an = standAnker.r.an = false; standSchritt = null; }
        if (LOOKL) for (const sd of ['l', 'r']) fussWeltZuletzt[sd] = aktiv == null && !posAn ? { x: F.x + pose.fuss[sd].x, z: F.z + pose.fuss[sd].z, h: H } : null;
        if (LOOKL && !lauft) { fussFest.l.an = fussFest.r.an = false; fussFest.l.ab = fussFest.r.ab = 0; }
        // Stufe 2a: Der Atem im Stand (vorher hier ein eigener Sinus fürs Becken, G19) kommt jetzt aus standLeben (lebenStand, direkt vor gelenke)
        if (!lauft && !LOOKL) pose.becken.y += Math.sin(zeit * 1.9) * 0.004;
        // Fehlersuche 16.11. (offen aus dem Kombitest: „im Stand fehlen Gewichtsverlagerung und Kopf“): im Stand verlagert sich das Gewicht langsam von Fuß zu Fuß (Becken bis 1,6 cm seitlich,
        // die Hüfte der belasteten Seite etwas höher), der Kopf schaut ab und zu wenige Grad zur Seite. Die Füße bleiben stehen (sie hängen nicht am Becken). Blendet nach dem Anhalten in rund 1 s ein, nie bei „weniger Bewegung“.
        standT = !lauft && !sitzt && LOOKL && !STILL && aktiv == null && !posAn ? Math.min(1, standT + dt) : 0;
        if (standT > 0) {
          const k = glatt(standT), wv = Math.sin(zeit * 0.9) * 0.7 + Math.sin(zeit * 0.37 + 2.1) * 0.3, rx = -Math.cos(H), rz = Math.sin(H);
          void wv; void rx; void rz;   // Stufe 2a: die Gewichtsverlagerung (Becken) kommt jetzt aus standLeben; hier bleibt nur der Blick zur Seite
          pose.kopf = Object.assign({}, pose.kopf, { dreh: ((pose.kopf && pose.kopf.dreh) || 0) + 9 * k * (Math.sin(zeit * 0.31 + 0.7) * 0.75 + Math.sin(zeit * 0.83) * 0.25), neigung: ((pose.kopf && pose.kopf.neigung) || 0) + 2 * k * Math.sin(zeit * 0.53 + 1.1) });
        }
        reach += (reachZiel - reach) * Math.min(1, dt * (STILL ? 100 : 7));
        if (reach > 0.02) {   // an der Tür: die rechte Hand geht zum Türgriff
          const vorn = V(Math.sin(H), 0, Math.cos(H)), rechts = V(-Math.cos(H), 0, Math.sin(H)), hz = pose.becken.clone().add(V(0, 0.1, 0)).addScaledVector(vorn, 0.58).addScaledVector(rechts, 0.14);
          pose.hand.r = pose.hand.r.clone().lerp(hz, reach);
        }
        // 18.11.2026 (Devin: „er ist sehr steif … ganz simpel mit Brustatmung und normal läuft und mit Handbewegungen, … wenn er läuft, gehen seine Hände nach vorne, dass es sehr natürlich aussieht“):
        // Lockerer Gang. Die Arme schwingen gegengleich zu den Beinen (linker Arm vor, wenn das rechte Bein vorgeht), nach vorn weiter als nach hinten, die Hand hebt sich vorn ein wenig (der Ellbogen beugt sich),
        // Becken und Schultern drehen leicht gegeneinander, das Becken wiegt zum Standbein. Im Stand hängen die Arme locker etwas vor dem Körper, die Brust atmet (wie beim eigenen Charakter).
        // Alles weich ein- und ausgeblendet; bei „weniger Bewegung“ halb so viel und ohne Wiegen. Die Füße bleiben, wie sie sind; die Hände bleiben außen neben den Oberschenkeln.
        if (LOOKL && aktiv == null && !posAn) {
          if (armFX != null && dt > 0.001) { const kv = Math.min(1, dt * 10); armVX += ((F.x - armFX) / dt - armVX) * kv; armVZ += ((F.z - armFZ) / dt - armVZ) * kv; }
          armFX = F.x; armFZ = F.z;
          const av = Math.hypot(armVX, armVZ); if (av > 0.15 && av < 6) armVor += ((armVX * Math.sin(H) + armVZ * Math.cos(H)) / av - armVor) * Math.min(1, dt * 8);   // geht er vor (1), seitwärts (0) oder zurück (-1)?
          armK += ((lauft ? klemme(vGlatt / GEH, 0, 1.6) : 0) - armK) * Math.min(1, dt * (lauft ? 5 : 4));
          const ruhig = STILL ? 0.5 : 1, kA = armK * (0.35 + 0.65 * Math.abs(armVor)) * ruhig, rueck = armVor < 0 ? -1 : 1, s1 = Math.sin(ph), geht = lauft ? Math.min(1, schrittL / 0.2) : 0;
          const vx = Math.sin(H), vz = Math.cos(H), lx = Math.cos(H), lz = -Math.sin(H), fA = Math.min(kA, 1.15), joggen = Math.max(0, kA - 1);
          const fl = pose.fuss.l, fr = pose.fuss.r, aussen = klemme((Math.abs((fl.x - fr.x) * lx + (fl.z - fr.z) * lz) - 0.24) * 0.1, 0, 0.05);   // stehen die Füße weit (Seitschritt), gehen die Hände ein Stück nach außen: die Oberschenkel kommen sonst an die Hand
          for (const [sd, sg] of [['l', 1], ['r', -1]]) {
            const sw = -sg * s1 * rueck;   // + = diese Hand ist vorn
            const vZiel = 0.022 + (sw > 0 ? 0.2 : 0.13) * sw * fA + 0.05 * joggen + sg * 0.14 * s1 * geht;   // der Schwung aus stehen() (14 cm, gleich nach vorn und hinten) wird ersetzt
            const yZiel = 0.02 + 0.055 * Math.max(0, sw) * Math.max(0, sw) * fA + 0.13 * joggen;   // vorn hebt sich die Hand, beim Joggen beugen sich die Ellbogen mehr
            const sZiel = -sg * 0.01 * Math.max(0, sw) * fA + sg * aussen;   // vorn ein klein wenig zur Mitte (wie natürlich), nie bis an den Oberschenkel
            const o = armVers[sd], f = Math.min(1, dt / 0.07); o.v += (vZiel - o.v) * f; o.y += (yZiel - o.y) * f; o.s += (sZiel - o.s) * f;
            const h = pose.hand[sd].clone(); h.x += vx * o.v + lx * o.s; h.z += vz * o.v + lz * o.s; h.y += o.y; pose.hand = Object.assign({}, pose.hand, { [sd]: h });
          }
          if (armK > 0.01) {   // Becken dreht mit dem vorderen Bein (bis 3°), die Schultern gegen (bis 2,5°), das Becken wiegt bis 1,2 cm zum Standbein
            const tw = kA * s1 * rueck;
            pose.rumpf = Object.assign({}, pose.rumpf, { drehung: ((pose.rumpf && pose.rumpf.drehung) || 0) - 3 * tw });
            pose.wirbel = Object.assign({}, pose.wirbel || {}, { dreh: ((pose.wirbel && pose.wirbel.dreh) || 0) + 5.5 * tw });
            if (!STILL) pose.becken = pose.becken.clone().add(V(lx, 0, lz).multiplyScalar(0.012 * Math.min(1, kA) * -Math.cos(ph)));
          }
          if (!spieler && a.lebendig) a.atme(pose, null);   // Brustatmung (Stufe 2a: nicht bei „Bewegung reduzieren“), Lidschlag, kleine Kopfbewegungen wie beim eigenen Charakter (der atmet weiter unten schon)
        }
        posAnwenden(pose, dt);
        if (pr && !spieler) {   // ohne eigenen Charakter: Knopf „PR eintragen“, sobald die Figur am Gerät steht
          let b = null, bd = 2.5;
          if (modus === 'gehen' && ebene === 'unten') for (const s of stationen) { const d = Math.hypot(F.x - s.pos.x, F.z - s.pos.z); if (d < bd) { bd = d; b = s.i; } }
          if (b !== nahe) { nahe = b; stand(); }
        }
        if (spieler) {
          if (spieler.haltung) spieler.haltung(pose, H);
          if (a.lebendig) a.atme(pose, null);   // er lebt: atmet, blinzelt, und steht er, schaut er dich an, solange du nicht hinter ihm stehst
          a.schaue(pose, lauft ? null : a.kamera.position, (lauft ? 0 : 1) * (1 - glatt(azW)), !lauft);   // T-Shirt am Spiegel: beim Ausziehen schaut er nicht zur Kamera
          if (modus === 'gehen') {
            let b = null, bd = 2.5;
            if (ebene === 'unten') for (const s of stationen) { const d = Math.hypot(F.x - s.pos.x, F.z - s.pos.z); if (d < bd) { bd = d; b = s.i; } }
            if (b !== nahe) { nahe = b; stand(); }
          } else if (nahe != null) { nahe = null; stand(); }
        } else if (LIVE) {   // Live-Gym: steht die Figur an einem Gerät, bietet der große Knopf (und E) „Hier trainieren“ an
          let b = null, bd = 2.5;
          if (modus === 'gehen' && ebene === 'unten') for (const s of stationen) { const d = Math.hypot(F.x - s.pos.x, F.z - s.pos.z); if (d < bd) { bd = d; b = s.i; } }
          if (b !== nahe) { nahe = b; stand(); }
        }
        if (azT >= 0 || azW > 0) azBild(pose, dt);   // T-Shirt am Spiegel (Stufe 3 B): nach Posen, Haltung und Blick
        if (LIVE) {   // 27.11. (Strand-Gym Stufe 1): alles geschafft und vor der Zieltür: Der große Knopf heißt „Rausgehen“, und wer durch die Tür läuft, geht hinaus
          const nz = modus === 'gehen' && ebene === 'unten' && naechste() == null && Math.abs(F.x) < TUER_B / 2 + 1.5 && F.z < zEnde + 4.2;
          if (nz !== naheZiel) { naheZiel = nz; stand(); }
          if (naheZiel && SELBST && !gang && Math.abs(F.x) < TUER_B / 2 - 0.3 && F.z < zEnde + FIGUR_RAND + 0.25) rausgehen();
        }
        if (SAUNA && modus === 'gehen' && ebene === 'oben' && !gang && !sitzt) {   // Stufe 2d: im Kreis vor der Bank oder neben der Liege kurz stehen bleiben (0,45 s): hinsetzen bzw. hinlegen
          let im = null, imNr = 0; for (const [art, nr, k] of [['sitzen', 0, SAUNA.sitz.kreis], ...SAUNA.liegen.map((L, j) => ['liegen', j, L.kreis])]) if (Math.hypot(F.x - k.x, F.z - k.z) < 0.4) { im = art; imNr = nr; }   // Stufe 2h: jede Liege
          if (im && im + imNr !== ruheSperre && !(gehX || gehY) && gehV < 0.05) { ruheZeit += dt; if (ruheZeit > 0.45) { ruheZeit = 0; ruheBeginnen(im, imNr); } } else ruheZeit = 0;
          if (!im) ruheSperre = null;   // erst nach dem Verlassen des Kreises wieder
        }
        if ((LIVE || pr) && modus === 'gehen' && !gang && !tuerUnterwegs && ebene === 'unten') {   // 16.11. (Devin: „wenn wir in den Kreis von den Maschinen laufen, dass wir automatisch zu Maschinen gehen“): kurz im Kreis, dann geht die Figur ans Gerät
          let im = null; for (const s of stationen) if ((pr || !s.fertig) && Math.hypot(F.x - s.pos.x, F.z - s.pos.z) < STATION_R) { im = s.i; break; }
          if (im == null) { kreisZeit = 0; if (kreisSperre != null && Math.hypot(F.x - stationen[kreisSperre].pos.x, F.z - stationen[kreisSperre].pos.z) > STATION_R + 0.6) kreisSperre = null; }   // gelöst erst 0,6 m außerhalb (kleines Wackeln am Rand startet nicht neu)
          else if (im !== kreisSperre) { kreisZeit += dt; if (kreisZeit > 0.25) { kreisZeit = 0; kreisSperre = im; zurStation(im); } }
        }
        if (waage && modus === 'gehen' && !waageAktiv && ebene === 'unten') {   /* Stufe 2c: nur unten */   // draufgehen: kurz auf der Waage stehen bleiben, dann kommt der Status; erst nach dem Weggehen wieder
          const d = Math.hypot(F.x - waage.pos.x, F.z - waage.pos.z);
          if (d < 0.7 && !waageGesperrt) { waageZeit += dt; if (waageZeit > 0.45) { waageZeit = 0; zurWaage(); } } else { waageZeit = 0; if (d > 1.7) waageGesperrt = false; }
        }
        if (modus === 'gehen' && !spiegelAktiv && !waageAktiv && ebene === 'unten') {   /* Stufe 2c: nur unten (die Galerie liegt über dem Posing-Platz) */   // auf den Posing-Platz gehen: kurz stehen bleiben, dann zeigt die Figur Posen; erst nach dem Weggehen wieder
          const d = Math.hypot(F.x - spiegel.pos.x, F.z - spiegel.pos.z);
          if (d < 0.7 && !spiegelGesperrt) { spiegelZeit += dt; if (spiegelZeit > 0.45) { spiegelZeit = 0; zumSpiegel(); } } else { spiegelZeit = 0; if (d > 1.7) spiegelGesperrt = false; }
        }
        if (prT && modus === 'gehen' && !tuerUnterwegs && ebene === 'unten') {   /* Stufe 2c: nur unten */   // durch die Tür gehen; in der Nähe zeigt der große Knopf sie an
          const d = Math.hypot(F.x - prT.pos.x, F.z - prT.pos.z), na = d < 2.9;
          if (d < 1.15) zurPrTuer();
          if (na !== naheTuer) { naheTuer = na; stand(); }
        }
        const poseL = lebenStand(pose, dt, lauft || !!sitzt), gK = mitFaust(gelenke(poseL), poseL); glasNetz(gK);   // Glas (27.11.): letzte Sicherung, bevor gezeichnet wird
        a.figur.stelle(gK); if (a.figur.glut) a.figur.glut(0);
        if (azStoff || azAn >= 0 || azErst) azStoffBild(gK, dt);
        if (hupf > 0) { hupf = Math.max(0, hupf - dt / 0.62); const u = 1 - hupf; a.figur.gruppe.position.y = Math.sin(u * Math.PI) * 0.62; } else a.figur.gruppe.position.y = 0;
        if (namensTafel) namensTafel.position.y = 2.2 + a.figur.gruppe.position.y;
        legeHalle(F, 0);
      }
    }
    // Kamera
    if (auftritt) {
      // Einstieg: Er kommt durch die Tür auf dich zu, dann fährt die Kamera seitlich um ihn herum nach hinten, ab da spielst du
      auftritt.t += dt;
      const u = glatt(klemme((auftritt.t - 1.1) / (auftritt.dauer - 1.1), 0, 1)), w = Math.PI * (1 - u) + kamW, z = verfolgen(), R = 2.75 + (Math.hypot(z.pos.x - F.x, z.pos.z - F.z) - 2.75) * u;
      K.pos.set(F.x + Math.sin(w) * R, 1.34 + (z.pos.y - 1.34) * u, F.z + Math.cos(w) * R);
      K.blick.set(F.x, 1.2, F.z).lerp(z.blick, u); K.fov = sichtStation() + (z.fov - sichtStation()) * u;
      if (auftritt.t >= auftritt.dauer) auftritt = null;
    } else if (kamFlug) {
      kamFlug.u = Math.min(1, kamFlug.u + dt / kamFlug.dauer);
      const u = glatt(kamFlug.u), z = kamFlug.ziel();
      K.pos.lerpVectors(kamFlug.vonPos, z.pos, u); K.blick.lerpVectors(kamFlug.vonBlick, z.blick, u); K.fov = kamFlug.vonFov + (z.fov - kamFlug.vonFov) * u;
      if (kamFlug.u >= 1) { const dann = kamFlug.dann; kamFlug = null; if (dann) dann(); }
    } else if (modus === 'station' && orbit) {
      if (orbitZiel != null) { const d = winkelDiff(orbit.w, orbitZiel); orbit.w += d * (STILL ? 1 : Math.min(1, dt * 3)); if (Math.abs(d) < 0.01) orbitZiel = null; }   // Coach DK erklärt: die Kamera dreht zur besten Seite
      orbit.heben += (orbit.hebenZiel - orbit.heben) * (STILL ? 1 : 1 - Math.exp(-dt * 7));
      if (orbit.heimZiel && orbit.heim) { const kh = STILL ? 1 : 1 - Math.exp(-dt * 5); orbit.r += (orbit.heim.r - orbit.r) * kh; orbit.y += (orbit.heim.y - orbit.y) * kh; if (Math.abs(orbit.r - orbit.heim.r) < 0.01 && Math.abs(orbit.y - orbit.heim.y) < 0.01 && orbitZiel == null) orbit.heimZiel = false; }   // Stufe 2e: „Zurück zum Satz“   // Karte unten: der Blick hebt sich zur Figur, die Kamera geht ein Stück mit
      // Zoom zur Bewegung (19.11.2026): je näher, desto mehr geht das Ziel von der Mitte (für die Karte etwas tiefer) zur Bewegung; die Höhe der Kamera über dem Ziel schrumpft mit, der Blickwinkel bleibt
      let mitteJetzt = orbit.mitte, yJetzt = orbit.y;
      if (orbit.beweg) {
        const r0 = orbit.r0 || orbit.r, nah = Math.min(r0, orbit.rNah), u = glatt(klemme((r0 * 0.92 - orbit.r) / Math.max(0.05, r0 * 0.92 - nah), 0, 1));
        mitteJetzt = orbit.mitte0.clone().lerp(orbit.beweg, u); yJetzt = mitteJetzt.y + (orbit.y - orbit.mitte0.y) * Math.max(0.2, orbit.r / r0);
      } else if (orbit.r0 && orbit.r < orbit.r0) yJetzt = orbit.mitte.y + (orbit.y - orbit.mitte.y) * Math.max(0.35, orbit.r / orbit.r0);   // Waage, Spiegel: nah heran, ohne steil von oben
      const p = umlaufKamera(halle, { mitte: mitteJetzt, r: orbit.r, w: orbit.w, y: yJetzt + orbit.heben * 0.35, fov: orbit.fov }); K.pos.set(p.x, p.y, p.z); K.blick.copy(mitteJetzt); K.blick.y += orbit.heben; if (p.fov) K.fov = p.fov;   // an der Wand rückt die Kamera näher heran, die Sicht weitet sich, die Figur bleibt gleich groß
    } else if (tuerSicht) {
      const z = vorTuer(), k = 1 - Math.exp(-dt * 4);   // draußen vor der Tür: die Kamera bleibt, bis die Figur hineingeht
      K.pos.lerp(z.pos, k); K.blick.lerp(z.blick, k); K.fov += (z.fov - K.fov) * k;
      if (TR && (trep || ebene !== 'unten')) kameraFrei(halle, { x: F.x, y: (F.y || 0) + 1.3, z: F.z }, K.pos, true, false); saunaHalten(halle, F, K.pos);   // Stufe 2c: auch die geglättete Kamera geht nie durch Stufen, Säule, Platte oder Absatz
    } else if (modus !== 'draussen' || gang) {
      if (modus === 'gehen' || modus === 'lauf') {   // Kamera-Joystick: rechts und links dreht die Kamera, oben und unten hebt und senkt den Blick (ohne Finger geht der Blick weich zurück)
        if (kamStickX || kamStickY) { kamW -= kamStickX * 1.9 * dt; kamNick = klemme(kamNick - kamStickY * 1.6 * dt, LIVE || PRK ? -0.6 : -0.3, 1); } else if (kamNick && !(LIVE || PRK)) kamNick -= kamNick * (1 - Math.exp(-dt * 1.6));   // Live-Gym: der Blick bleibt, wie man ihn gestellt hat
        if (kamDreh != null) {   // Weg zeigen (27.11.): die Kamera dreht weich zum Ziel, der Blick geht wieder geradeaus
          const d = winkelDiff(kamW, kamDreh), k = STILL ? 1 : 1 - Math.exp(-dt * 5); kamW += d * k; if (kamNickZiel != null) kamNick += (kamNickZiel - kamNick) * k;
          if (Math.abs(d) < 0.01) { kamDreh = null; kamNickZiel = null; }
        }
      }
      const inS = saunaDrin(), z = verfolgen(), k = inS !== saunaKamWar && STILL ? 1 : 1 - Math.exp(-dt * 5.5); saunaKamWar = inS;   // Stufe 2d: in die Kabine und hinaus bei „Bewegung reduzieren“ ohne Fahrt
      K.pos.lerp(z.pos, k); K.blick.lerp(z.blick, k); K.fov += (z.fov - K.fov) * k;
      if (TR && (trep || ebene !== 'unten')) kameraFrei(halle, { x: F.x, y: (F.y || 0) + 1.3, z: F.z }, K.pos, true, false); saunaHalten(halle, F, K.pos);   // Stufe 2c: auch die geglättete Kamera geht nie durch Stufen, Säule, Platte oder Absatz
    }
    legeKamera();
    if (spieler) {
      kameraLicht.position.copy(a.kamera.position);
      // Eine Wand zwischen Kamera und Halle geht weg, wie beim Blick in ein Puppenhaus
      wandL.visible = K.pos.x > -BREITE / 2; wandR.visible = K.pos.x < BREITE / 2;
      for (const m of wandVorn) m.visible = K.pos.z < zAnfang; for (const m of wandHinten) m.visible = K.pos.z > zEnde;
    }
    // Licht und Bewegung im Raum
    wegU.zeit.value = zeit;
    if (saunaSchein) saunaSchein.material.opacity = (STILL ? 0.5 : 0.5 + 0.06 * Math.sin(zeit * 0.9)) * (1.6 - 0.6 * saunaHell);   // Stufe 2h: dimmbar (saunaDimmen); Stufe 2i: im Dunkeln leuchtet der Ofen kräftiger
    saunaUhrTakt(dt); saunaTakt(dt); rekordTakt(dt);   // Stufe 2j: Rekord-Wand   // Stufe 2d: Sauna-Uhr (nur ab 18); Stufe 2i: Tür, Sanduhr, Timer, Musik, Licht   // Stufe 2d: Schein des Ofens atmet langsam (rund 7 s), bei „Bewegung reduzieren“ fest
    strichLegen(dt); naechstTakt(); zsTakt();   // Stufe 2e: Zeile zur nächsten Station
    wegU.bis.value += (bisZiel - wegU.bis.value) * Math.min(1, dt * 1.5);   // der Weg zur nächsten Station leuchtet nach und nach auf
    meerU.zeit.value = STILL ? 0 : zeit;   // das Meer steht still bei „Bewegung reduzieren“
    windU.zeit.value = STILL ? 0 : zeit; windU.raum.value.copy(raum.matrixWorld).invert(); if (fleckenM && !STILL) fleckenM.map.offset.set(0.011 * Math.sin(zeit * 0.47), 0.011 * Math.sin(zeit * 0.36 + 1.3));   // Stufe 2o: die Sonnenflecken wandern mit dem Blätterdach (rund 14 cm)   // Gym-Grafik a: Wind (Pflanzen kennen so ihren Platz in der Halle)
    if (!STILL && wolken) wolken.userData.dreh.rotation.y = zeit * 0.004; if (!STILL && voegel && voegel.netz.visible) voegel.setzen(zeit);   // Gym-Grafik d: Wolken ziehen, Möwen kreisen
    zeitTick(dt);
    const n = naechste(), puls = 0.5 + 0.5 * Math.sin(zeit * 3), schweben = (sp, ph) => (STILL ? 0.5 : 0.5 + 0.04 / sp.scale.y * Math.sin(zeit * 1.0 + ph));
    stationen.forEach((s) => {
      const jetzt = s.i === n;
      s.ring.material.color.set(s.fertig ? P.ringFertig : jetzt ? P.ring : P.ringAus);
      s.ring.material.opacity = jetzt ? 0.6 + 0.4 * puls : 0.9;
      s.teller.material.opacity = s.fertig ? P.tellerFertig : P.tellerSicht;
      if (spieler) s.schild.material.opacity = klemme((Math.hypot(K.pos.x - s.pos.x, K.pos.z - s.pos.z) - 4.2) / 2.6, 0, 1);
      s.schild.center.y = schweben(s.schild, s.i * 1.7);   // Gym-Grafik b: schwebt ruhig (rund 4 cm, gut 6 s), bei „Bewegung reduzieren“ fest
    });
    if (spiegel.schild) spiegel.schild.center.y = schweben(spiegel.schild, 4.1); if (waage && waage.schild) waage.schild.center.y = schweben(waage.schild, 5.3);
    if (!spiegelAktiv) spiegel.schild.material.opacity = klemme((Math.hypot(K.pos.x - spiegel.pos.x, K.pos.z - spiegel.pos.z) - 4.2) / 2.6, 0, 1);
    if (prT) {   // Steht die Figur hinter der Tür oder die Kamera, ist die Wand weg: Sie verdeckt nie die Figur
      const nx = Math.sin(PR_TUER_W), nz = Math.cos(PR_TUER_W), seite = (p) => (p.x - prT.pos.x) * nx + (p.z - prT.pos.z) * nz;
      prT.gruppe.visible = seite(K.pos) > 0 && seite(F) > -0.2;
    }
    statuenNah(K.pos);
    if (saeulenNah) saeulenNah(K.pos);   // Stufe 2a
  for (const g of deko) { const dx = K.pos.x - g.position.x, dz = K.pos.z - g.position.z; g.visible = dx * dx + dz * dz > 6.8; }   // Deko-Geräte nah an der Kamera ausblenden (2,6 m)
    if (prT) prT.schild.material.opacity = klemme((Math.hypot(K.pos.x - prT.pos.x, K.pos.z - prT.pos.z) - 3.6) / 2.6, 0, 1);
    if (prT && prT.fluegel) {   // die Flügel schwingen auf, wenn die Figur nah ist oder zur Tür läuft
      const nah = tuerUnterwegs || Math.hypot(F.x - prT.pos.x, F.z - prT.pos.z) < 3.4;
      prT.auf += ((nah ? 1 : 0) - prT.auf) * (STILL ? 1 : 1 - Math.exp(-dt * 4.5));
      const w = glatt(prT.auf) * 1.45; for (const f of prT.fluegel) f.dreh.rotation.y = f.sg * w;   // die Flügel schwingen zum Gang hin auf und stehen dann rechts und links neben dem Durchgang
      prT.glutMat.color.setScalar(0.3 + 0.7 * glatt(prT.auf));
    }
    if (waage && !waageAktiv) waage.schild.material.opacity = klemme((Math.hypot(K.pos.x - waage.pos.x, K.pos.z - waage.pos.z) - 4.2) / 2.6, 0, 1);   // das Schild verblasst, wenn die Kamera nah ist (sonst verdeckt es die Figur)
    zeichen.visible = lichtSaeule.visible;   // Stufe 2e: der Pfeil steht über demselben Gerät wie der Lichtkegel
    if (zeichen.visible) { zeichen.position.set(lichtSaeule.position.x, ZEICHEN_Y, lichtSaeule.position.z); zeichen.material.opacity = klemme((Math.hypot(K.pos.x - zeichen.position.x, K.pos.y - ZEICHEN_Y, K.pos.z - zeichen.position.z) - 0.7) / 1.0, 0, 1); }
    lichtSaeule.material.opacity = (LOOKL ? 0.3 : 1) * 0.52 * klemme((Math.hypot(K.pos.x - lichtSaeule.position.x, K.pos.z - lichtSaeule.position.z) - (STATION_R - 0.4)) / 1.2, 0, 1);   // steht die Kamera in der Lichtsäule, blendet sie aus (sonst liegt ein Schleier über dem Bild)
    spielerRing.material.opacity = 0.5 + 0.4 * puls;
    if (n == null) { tuerOffen = Math.min(1, tuerOffen + dt / 1.6); rahmenM.opacity = 0.6 + 0.4 * puls; }
    const k = glatt(tuerOffen); fluegelL.position.x = -TUER_B / 4 - k * (TUER_B / 2 + 0.05); fluegelR.position.x = TUER_B / 4 + k * (TUER_B / 2 + 0.05);
    tuerEin += (tuerEinZiel - tuerEin) * (STILL ? 1 : 1 - Math.exp(-dt * 3.4));   // Eingang: die Flügel schwingen nach innen auf
    const te = glatt(klemme(tuerEin, 0, 1)); for (const e of eingangFl) e.g.rotation.y = -e.s * te * 1.75;
    if (bodenSp) { if (bodenOpt.skala) bodenOpt.skala = spiegelAktiv ? Math.min(0.25, QS[qStufe].boden) : QS[qStufe].boden; bodenSp.zeichne(a.renderer, szene, a.kamera); }   // Live-Gym: das Spiegelbild im Marmorboden (beim Posen kleiner, Grafik 20.11.)
    spiegelOpt.skala = spiegelAktiv ? 1 : 0.6; spiegelOpt.voll = spiegelAktiv; spiegelF.zeichne(a.renderer, szene, a.kamera);   // das Spiegelbild für dieses Bild (nur wenn der Spiegel im Bild ist)
  };

  /* ---------- Los: erst die ganze Halle von hoch oben, dann läuft die Figur durch die Tür hinein ---------- */
  // Grafik (20.11.): Teile draußen vor der Halle (Palmen, Meer, Boote, Autos, Stadt) zeichnet der Marmorboden nicht mit (Ebene 2): man sieht sie dort kaum, spart rund ein Fünftel seiner Zeichenaufrufe.
  // Die Kamera und der Wandspiegel sehen sie weiter. Danach alle Programme gleich am Anfang übersetzen (sonst ruckt es beim ersten Blick auf jedes neue Teil und die Messung denkt, das Handy sei zu langsam)
  if (LOOKL && bodenSp) { szene.updateMatrixWorld(true); const c = V(); szene.traverse((o) => { if (!o.isMesh || o.isSkinnedMesh) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); c.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld); if (Math.abs(c.x) > BREITE / 2 + 0.2 || c.z > zAnfang + 0.2 || c.z < zEnde - 0.2) o.layers.set(2); }); a.kamera.layers.enable(2); }
  // Reparatur 09.12.2026: Das Übersetzen aller Programme (bisher hier am Stück mit compile) kommt jetzt nach Postern und Statuen, siehe unten
  stand();
  wegU.bis.value = 0;
  const ausPr = !!(abTuer && prT);   // zurück aus dem PR-Raum: Die Figur steht vor der Tür, ohne Einzug
  if (ausPr) { frei(prT.vorn, prT.raus); if (STRAFE) kamW = H + Math.PI; modusSetzen('gehen'); const z = verfolgen(); K.pos.copy(z.pos); K.blick.copy(z.blick); K.fov = z.fov; tipp.classList.add('weg'); einstiegLaeuft = false; tuerEin = tuerEinZiel = 1; }
  else if (LIVE || PRK) { frei(V(0, 0, zStart - 5.2), Math.PI); if (STRAFE) kamW = 0; modusSetzen('gehen'); einstiegLaeuft = false; tuerEin = tuerEinZiel = 1; const z = verfolgen(); K.pos.copy(z.pos); K.blick.copy(z.blick); K.fov = z.fov; }   // Live-Gym: man steht gleich in der Halle, hinter der Figur
  else { if (spieler) F.z = zAnfang + 0.3; frei(F, Math.PI); }
  a.figur.gruppe.visible = true;
  legeKamera();
  a.groesse();
  ladenT.textContent = 'Dein Gym wird vorbereitet …';
  await posterMachen(); if (!offen) return;   // erst jetzt hat die Zeichenfläche ihre echte Größe
  statuenMachen();
  // 31.12.2026 (Gym flüssiger): Durchsichtige, beidseitige Flächen zeichnet three.js sonst zweimal und bereitet ihr Programm dabei in jedem Bild neu vor (gemessen rund ein Fünftel der Zeichenzeit).
  // Hier sind es Lichtscheine und Scheiben, die keine Tiefe schreiben: Einmal zeichnen sieht gleich aus.
  szene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) if (m.transparent && m.side === THREE.DoubleSide && !m.depthWrite) m.forceSinglePass = true; });
  // Reparatur 09.12.2026 (Hänger beim Gym-Start, bis 7,8 s): alle Programme in kleinen Portionen im Hintergrund übersetzen, solange der Lade-Hinweis steht (vorher am Stück mit compile)
  if (LOOKL) { if (leuchten && leuchten.vorbereiten) leuchten.vorbereiten(a.renderer); await sanftUebersetzen(a.renderer, szene, a.kamera, szene, { fortschritt: (f) => { ladenT.textContent = 'Dein Gym wird vorbereitet … ' + Math.round(f * 100) + ' %'; }, abbruch: () => !offen }); if (!offen) return;
    // einmal vorzeichnen, solange der Grafikchip nichts mehr vor sich hat: So entstehen die Schatten-Programme (die three.js selbst anlegt) ohne Warten auf schon Gezeichnetes (PR-Raum: gemessen 1,5 s)
    try { a.renderer.render(szene, a.kamera); } catch (e) {} await grafikFertig(a.renderer, () => !offen); if (!offen) return; }
  if (typeof ResizeObserver !== 'undefined') { beobachter = new ResizeObserver(() => a.groesse()); beobachter.observe(bild); }
  a.start();
  // 17.11.: Ist das Gym nicht zu sehen (aus dem Bild gerollt, verdeckt), hält die 3D-Schleife an. Ist die App im Hintergrund, hält der Browser sie ohnehin an.
  if (typeof IntersectionObserver !== 'undefined') { let laeuft = true; sichtBeob = new IntersectionObserver((l) => { const da = l[l.length - 1].isIntersecting; if (da !== laeuft && offen) { laeuft = da; if (da) a.start(); else a.stopp(); } }); sichtBeob.observe(bild); }
  // Reparatur 09.12.2026: Das erste Bild zeichnet der Grafikchip noch hinter dem Lade-Hinweis fertig (die Seite wartet darauf, ohne anzuhalten); erst dann kommt „So geht dein Gym“.
  // Sonst fiel die Arbeit des ersten Bildes genau auf den Moment, in dem man „Los geht’s“ tippt. Nur wenn die Figur schon steht (kein Einzug, der hinter dem Hinweis verpasst würde)
  if (ausPr || LIVE || PRK) { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await grafikFertig(a.renderer, () => !offen); if (!offen) return; }
  laden.classList.add('weg');
  setTimeout(() => laden.remove(), 500);
  if (LIVE) {
    const hilfe = el('button', 'raum-hilfe', '?'); hilfe.type = 'button'; hilfe.setAttribute('aria-label', 'So geht’s'); wurzel.append(hilfe);
    const INTRO_KEY = umsehen ? 'dk_gym_intro_frei' : 'dk_gym_intro', INTRO_NR = !STRAFE ? '1' : SELBST ? '3' : '2';   // 27.11.: Die neue Einführung (selbst laufen, Knopf zeigt den Weg) sehen alle einmal
    const einfuehrung = () => {
      if (wurzel.querySelector('.raum-intro')) return;
      const touch = matchMedia('(pointer: coarse)').matches, box = el('div', 'raum-intro'), k = el('div', 'raum-intro-karte'), los = el('button', 'raum-intro-los', 'Los geht’s');
      box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'So geht dein Gym'); los.type = 'button';
      const zeile = (z, b, t) => { const d = el('div', 'raum-intro-zeile'); d.append(el('i', null, z), el('p', null, b), el('small', null, t)); return d; };
      if (STRAFE) k.append(el('h2', null, umsehen ? 'Einfach rumlaufen' : 'So geht dein Gym'),   // 17.11. nachts: Steuerung wie im Spiel
        touch ? zeile('🕹️', 'Knüppel links: laufen', 'Nach vorn, zur Seite und zurück.') : zeile('⌨️', 'W A S D: laufen', 'W vor, S zurück, A links, D rechts.'),
        touch ? zeile('👉', 'Rechts wischen: umsehen', 'Deine Figur dreht sich mit. Zwei Finger: zoomen.') : zeile('🖱️', 'Maus gedrückt ziehen: umsehen', 'Deine Figur dreht sich mit. Mausrad: zoomen.'),
        umsehen ? zeile('🏋️', 'Lauf in den Kreis am Gerät', 'Dann zeigt dir die Figur die Übung. Es zählt nicht als Training.') : SELBST ? zeile('🏋️', 'Lauf in den Kreis am Gerät', 'Dann geht deine Übung los. Am Gerät kannst du rundum drehen und „Coach DK erklärt“ antippen.')
          : zeile('🏋️', touch ? 'Gerät antippen' : 'Gerät anklicken', 'Die Figur geht hin. Am Gerät kannst du rundum drehen und „Coach DK erklärt“ antippen.'),
        umsehen ? zeile('🚪', 'Wieder raus', 'Mit ✕ oben oder dem großen Knopf unten.') : SELBST ? zeile('🧭', 'Großer Knopf unten', 'Zeigt dir den Weg zur nächsten Übung. Die Striche am Boden führen dich hin.')
          : zeile('⏩', 'Direkt zur nächsten Übung', 'Der große Knopf unten bringt dich sofort hin, ohne Laufen.'), los);
      else k.append(el('h2', null, umsehen ? 'Einfach rumlaufen' : 'So geht dein Gym'),
        zeile('👆', touch ? 'Boden antippen' : 'Boden anklicken', 'Deine Figur geht dorthin.'),
        zeile('🏋️', touch ? 'Gerät antippen' : 'Gerät anklicken', 'Die Figur geht hin, dann tippst du auf „Übung starten“.'),
        zeile('⏩', 'Direkt zur nächsten Übung', 'Der große Knopf unten bringt dich sofort hin, ohne Laufen.'),
        touch ? zeile('🕹️', 'Knüppel unten links', 'Geht auch: selbst laufen.') : zeile('⌨️', 'WASD', 'Geht auch: selbst laufen.'), los);
      box.append(k); wurzel.append(box);
      const zu = () => { box.remove(); try { localStorage.setItem(INTRO_KEY, INTRO_NR); } catch (e) {} try { hilfe.focus({ preventScroll: true }); } catch (e) {} };
      los.addEventListener('click', zu); box.addEventListener('keydown', (e) => { if (e.key === 'Escape') zu(); e.stopPropagation(); });
      setTimeout(() => { try { los.focus({ preventScroll: true }); } catch (e) {} }, 60);
    };
    hilfe.addEventListener('click', einfuehrung);
    let gesehen = false; try { gesehen = localStorage.getItem('dk_gym_intro') === INTRO_NR || localStorage.getItem(INTRO_KEY) === INTRO_NR; } catch (e) {}   // die Steuerung ist dieselbe: Wer schon im Gym trainiert hat, kennt sie
    if (!gesehen && !ausPr) einfuehrung();
  }
  if (ausPr) pop('Zurück im', 'Gym');
  else pop(pr ? 'Willkommen im' : spieler ? 'Dein Charakter' : 'Dein Gym heute', pr ? 'PR-Raum' : (spieler && spieler.name) || titel || 'Training');
  if (ausPr || LIVE || PRK) { /* er steht schon da (PR-Raum seit 29.11. auch: gleich drinnen hinter der Figur, mit Blick auf die Geräte und den Rang) */ }
  else if (spieler) {
    popEl.style.top = '70%'; setTimeout(() => { popEl.style.top = ''; }, 1600);   // das Gesicht bleibt frei
    // Der Einstieg zeigt ihn von vorn. Bei „Bewegung reduzieren“ geht es ohne Fahrt gleich los
    lauf([V(0, 0, 1.6)], () => { if (modus === 'draussen') { modusSetzen('gehen'); zielH = Math.PI; } });
    gang.tempo = 1.5;
    if (!STILL) auftritt = { t: 0, dauer: 3.7 }; else kameraZu(verfolgen, 0.01, null);
  } else setTimeout(() => {
    if (!offen || !einstiegLaeuft) return;
    // Einstieg (09.11.2026): erst das Gebäude von oben (Flachdach mit DK), dann der Blick auf die Eingangstür; die Figur geht hin, hebt die Hand, die Tür geht auf, sie geht hinein
    const hinein = () => {
      tuerEinZiel = 1; reachZiel = 0; tuerSicht = false;
      lauf(route(F, V(0, 0, zStart)), () => { einstiegLaeuft = false; if (modus === 'draussen') { modusSetzen('gehen'); zielH = Math.PI; } });
      kameraZu(verfolgen, STILL ? 0.01 : 2.3, null);
    };
    if (STILL) { hinein(); return; }
    kameraZu(vorTuer, 1.8, () => { tuerSicht = true; });
    setTimeout(() => {
      if (!offen || !einstiegLaeuft) return;
      lauf([V(0, 0, zAnfang + 1.75)], () => { reachZiel = 1; warte = 0.6; nachWarte = () => { tuerEinZiel = 1; warte = 0.85; nachWarte = hinein; }; });
    }, 800);
  }, STILL ? 0 : 1000);
  setTimeout(() => { tipp.classList.add('weg'); }, 12000);
  // Für den PR-Raum: andere Scheiben auf die Stange (während die Karte offen ist, bleibt die Figur dabei stehen), Karte runter, kurzer Jubel
  function scheibenSetzen(i, liste, wert) {
    const s = stationen[i]; if (!s || !s.anim || !offen) return;
    s.u.scheiben = liste; s.veraltet = true;
    if (wert !== undefined) { s.u.wert = wert; s.schildMalen(); if (aktiv === i) kName.textContent = wert; }
    if (aktiv === i) { const vor = a.einleitung; a.einleitung = false; a.geraete.scheiben = liste; a.zeige(s.anim, s.d.m || []); a.einleitung = vor; if (s.statisch) s.statisch.visible = false; }
  }
  const jubel = (klein, gross) => { if (!offen) return; funken(); pop(klein, gross); if (navigator.vibrate) { try { navigator.vibrate(30); } catch (e) {} } };
  const zugang = test ? { test: {   // nur für Prüfseiten (test: true): Figur und Kamera setzen, Stufe und Bildzeiten lesen
    saunaUhr: () => ({ an: saunaUhrAn, drin: uhr.drin, sek: uhr.sek, zeit: uhr.zeit ? uhr.zeit.textContent : null, zeile: uhr.zeile && uhr.zeile.style.display !== 'none' ? uhr.zeile.textContent : null, sichtbar: !!uhr.el && uhr.el.style.display !== 'none' }),
    saunaUhrNeu: () => { saunaUhrAn = !!SAUNA && saunaErwachsen(saunaLies); return saunaUhrAn; }, saunaUhrSek: (s) => { uhr.sek = s; uhr.start = Date.now() - s * 1000; },
    // Stufe 2d (Prüfseite): echtes Netz gegen die Sauna. tief[Teil] = wie weit ein Hautpunkt höchstens im Teil steckt (m); spalt.bank / spalt.liege / spalt.lehne = kleinster Abstand der Haut
    // über der Sitzfläche der unteren Bank, dem Kissen der Liege und der Lehne (nur Punkte über der Fläche); boden = wie weit ein Punkt unter dem Boden der Galerie liegt
    saunaNetz() {
      if (!SAUNA) return null;
      // Stufe 2h: L = die Liege, auf der die Figur liegt (sonst die nächste); die anderen Liegen zählen als Kisten liegeN
      const S = SAUNA, Y0 = GAL_Y, { xMin: a0, xMax: a1, zMin: c0, zMax: c1, h: H2, d } = S, [t0, t1] = S.tuer, B = S.bank, BL = S.bankL, O = S.ofen, R = S.brett, tk = saunaTuerKiste(S);
      const L = sitzt && sitzt.art === 'liegen' ? S.liegen[sitzt.nr] : S.liegen.reduce((m, q) => (Math.abs(q.z - F.z) < Math.abs(m.z - F.z) ? q : m), S.liegen[0]), la = L.lehne * Math.PI / 180, lb = L.b / 2;
      const kisten = { bankOben: [B.x0, B.x1, 0, B.oben[2], B.oben[0], B.oben[1]], bankUnten: [B.ux0, B.x1, 0, B.unten[2], B.unten[0], B.unten[1]], bankLinksOben: [BL.oben[0], BL.oben[1], 0, BL.oben[2], BL.z0, BL.z1], bankLinksUnten: [BL.unten[0], BL.unten[1], 0, BL.unten[2], BL.uz0, BL.z1],
        ofen: [O.x0, O.x1 + 0.12, 0, 0.85, O.z0 - 0.15, O.z1], brett: [R.x0, R.x1, R.y - 0.2, R.y, R.z0, R.z1],
        wandLinks: [a0, a0 + d, 0, H2, c0, c1], wandRechts: [a1 - d, a1, 0, H2, c0, c1], rueckwand: [a0, a1, 0, H2, c0, c0 + d], glasFront: [a0, t0, 0, H2, c1 - 0.06, c1 - 0.02], holzFront: [t1, a1, 0, H2, c1 - d, c1],
        tuerpfosten: [t0 - 0.03, t0 + 0.03, 0, H2, c1 - d, c1], tuerpfostenRechts: [t1 - 0.03, t1 + 0.03, 0, H2, c1 - d, c1], sturz: [t0, t1, 2.05, H2, c1 - d, c1], tuer: [tk[0], tk[1], 0.04, 2.04, tk[2], tk[3]], liegeSitz: [L.gelenk, L.x1, 0, L.y, L.z - lb, L.z + lb] };
      S.liegen.forEach((q, j) => { if (q !== L) kisten['liege' + j] = [q.x0, q.x1, 0, q.y, q.z - q.b / 2, q.z + q.b / 2]; });
      const aus = { tief: {}, spalt: { bank: 1e9, liege: 1e9, lehne: 1e9 }, boden: 0, F: { x: F.x, y: F.y, z: F.z }, sitzt: sitzt ? sitzt.art : null, liegeNr: S.liegen.indexOf(L) };
      for (const k of Object.keys(kisten)) aus.tief[k] = 0; aus.tief.liegeLehne = 0;
      const v = new THREE.Vector3(); a.figur.gruppe.updateMatrixWorld(true);
      a.figur.gruppe.traverse((o) => {
        if (!o.isMesh || !o.visible || !o.geometry) return;
        const pp = o.geometry.attributes.position;
        for (let i = 0; i < pp.count; i++) {
          v.fromBufferAttribute(pp, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld);
          const x = v.x + F.x, y = v.y + F.y - Y0, z = v.z + F.z;
          if (y < -0.005) aus.boden = Math.max(aus.boden, -y);
          for (const k in kisten) { const [x0, x1, y0, y1, z0, z1] = kisten[k]; if (x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1) aus.tief[k] = Math.max(aus.tief[k], Math.min(x - x0, x1 - x, y - y0, y1 - y, z - z0, z1 - z)); }
          const ub = kisten.bankUnten; if (x > ub[0] && x < ub[1] && z > ub[4] && z < ub[5] && y >= ub[3]) aus.spalt.bank = Math.min(aus.spalt.bank, y - ub[3]);
          if (x > L.gelenk && x < L.x1 && Math.abs(z - L.z) < lb && y >= L.y) aus.spalt.liege = Math.min(aus.spalt.liege, y - L.y);
          const rx = x - L.gelenk, ry = y - L.y, entlang = -rx * Math.cos(la) + ry * Math.sin(la), ueber = rx * Math.sin(la) + ry * Math.cos(la);
          if (entlang > 0 && entlang < 0.85 && Math.abs(z - L.z) < lb) { if (ueber < 0 && ueber > -0.1) aus.tief.liegeLehne = Math.max(aus.tief.liegeLehne, -ueber); if (ueber >= 0) aus.spalt.lehne = Math.min(aus.spalt.lehne, ueber); }
        }
      });
      return aus;
    },
    kamW: () => kamW, treppeTippen: () => zurTreppe(), saunaTippen: (art, nr) => zurSauna(art, nr || 0), gangPunkte: () => (gang ? gang.punkte.map((p) => [+p.x.toFixed(2), +p.z.toFixed(2)]) : null), ruhe: (art, nr) => { if (SAUNA) ruheBeginnen(art, nr || 0); }, ruheZustand: () => (sitzt ? { art: sitzt.art, nr: sitzt.nr, t: sitzt.t, auf: sitzt.auf } : null),
    saunaLicht: (f) => { if (f != null) saunaDimmen(f); return { hell: saunaHell, holz: saunaHolzM ? +((saunaHolzM.color.r + saunaHolzM.color.g + saunaHolzM.color.b) / 3).toFixed(3) : null, leisten: saunaLichtM ? +((saunaLichtM.color.r + saunaLichtM.color.g + saunaLichtM.color.b) / 3).toFixed(3) : null, schein: saunaSchein ? +saunaSchein.material.opacity.toFixed(3) : null }; },
    saunaTuer: () => (saunaTuer ? { winkel: +saunaTuer.rotation.y.toFixed(3), x: saunaTuer.position.x, z: saunaTuer.position.z } : null),
    // Stufe 2i (Prüfseite): Zustand von Tür, Sanduhr, Timer, Musik und Licht; Dauer setzen (wie der Knopf, nie über 20 Minuten), nur hier kürzer zum Prüfen des Gongs
    sauna2i: () => ({ tuerW: +tuerW.toFixed(3), tuer: tuerAni ? { art: tuerAni.art, phase: tuerAni.phase, hand: +tuerAni.hand.toFixed(2) } : null, drin: sauna.drin, laeuft: sauna.laeuft, fertig: sauna.fertig, kippt: !!sauna.kipp,
      dauer: sauna.dauer, dauerJetzt: dauerJetzt(), rest: sauna.laeuft ? Math.max(0, dauerJetzt() - (Date.now() - sauna.start) / 1000) : null, musikGewaehlt: musikGewaehlt(), musikSpielt: sauna.musikSpielt, noten: sauna.noten,
      gongs: sauna.gongs, vibs: sauna.vibs, wachAngefragt: sauna.laeuft && !!navigator.wakeLock, licht: lichtStufe(), hell: saunaHell, blatt: !!sauna.blatt && sauna.blatt.style.display !== 'none', knoepfe: !!sauna.knoepfe && sauna.knoepfe.style.display !== 'none',
      hinweis: sauna.hinweis && sauna.hinweis.style.display !== 'none' ? sauna.hinweis.textContent : null, sand: sanduhrTeile ? { oben: sanduhrTeile.sOben.visible ? +sanduhrTeile.sOben.scale.x.toFixed(3) : 0, unten: sanduhrTeile.sUnten.visible ? +sanduhrTeile.sUnten.scale.x.toFixed(3) : 0, strahl: sanduhrTeile.strahl.visible, kipp: +sanduhrTeile.kipp.rotation.x.toFixed(3) } : null }),
    rekord2j: () => ({ wand: rekordWand, offen: !!rekord.blatt && rekord.blatt.classList.contains('offen'), vergleich: rekord.blatt ? rekord.vergleich : null, offenIn: rekord.offenIn, sperre: rekord.sperre,
      boxen: rekord.blatt ? [...rekord.blatt.querySelectorAll('[data-rekord]')].map((x) => ({ id: x.dataset.rekord, art: x.dataset.vergleich || null, text: x.innerText })) : [], text: rekord.blatt && rekord.blatt.classList.contains('offen') ? rekord.blatt.innerText : null }),
    natur2l: () => (laubTest ? { karten: laubTest.karten, ranken: laubTest.ranken, farn: laubTest.farn, yMin: laubTest.yMin, kameraMax: halle.kasten.yMax, laub: '#' + laubM.color.getHexString(), flecken: +fleckenM.opacity.toFixed(3), sichtbar: laubTest.dach.visible } : null),
    natur2m: () => (test2m ? Object.assign({ strahlenAn: !!strahlenM && strahlenM.visible, hindernisse: hindernisse.length }, test2m) : null),
    steuerung2k: () => ({ jogg: JOGG, joggOben: JOGG_OBEN, blickFinger: blickFinger(), tot: STICK_TOT, gehX, gehY, frei: { id: knFrei.id, weit: knFrei.weit }, stickFrei: stick.classList.contains('frei'), stickAn: stick.classList.contains('an'), kamW, kamZ, v: gehV }),
    rekordTippen: () => zurSauna('rekord'), rekordBlatt: (an) => rekordBlatt(an),
    saunaDauer: (m) => dauerSetzen(m), saunaTestDauer: (s) => { sauna.testDauer = s; }, sanduhrTippen: () => zurSauna('sanduhr'), saunaBlatt: (an) => blattZeigen(an),
    // Stufe 2i (Prüfseite): echtes Netz gegen die Tür im Rahmen der Tür: tief = wie weit ein Hautpunkt in Blatt bzw. Griffstange steckt (m), griffNah = kleinster Abstand eines Hautpunkts zur Stange des Griffs, an dem die Hand ist
    tuerNetz() {
      if (!saunaTuer) return null;
      saunaTuer.updateMatrix(); const inv = new THREE.Matrix4().copy(saunaTuer.matrix).invert(), v = new THREE.Vector3(), tb = SAUNA.tuer[1] - SAUNA.tuer[0] - 0.03, innen = tuerAni ? tuerAni.art === 'raus' : false;
      const kisten = { blatt: [-tb, 0, 0.04, 2.04, -0.045, 0], griffAussen: [-tb + 0.085, -tb + 0.115, 0.84, 1.26, 0.0375, 0.0675], griffInnen: [-tb + 0.085, -tb + 0.115, 0.84, 1.26, -0.1125, -0.0825] }, aus = { tief: { blatt: 0, griffAussen: 0, griffInnen: 0 }, griffNah: 9, tuerW: +tuerW.toFixed(3), hand: tuerAni ? +tuerAni.hand.toFixed(2) : 0 };
      const g = kisten[innen ? 'griffInnen' : 'griffAussen']; a.figur.gruppe.updateMatrixWorld(true);
      a.figur.gruppe.traverse((o) => {
        if (!o.isMesh || !o.visible || !o.geometry) return;
        const pp = o.geometry.attributes.position;
        for (let i = 0; i < pp.count; i++) {
          v.fromBufferAttribute(pp, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); v.x += F.x; v.y += F.y; v.z += F.z; v.applyMatrix4(inv);
          for (const k in kisten) { const [x0, x1, y0, y1, z0, z1] = kisten[k]; if (v.x > x0 && v.x < x1 && v.y > y0 && v.y < y1 && v.z > z0 && v.z < z1) aus.tief[k] = Math.max(aus.tief[k], Math.min(v.x - x0, x1 - v.x, v.y - y0, y1 - v.y, v.z - z0, z1 - v.z)); }
          const dx = Math.max(g[0] - v.x, 0, v.x - g[1]), dy = Math.max(g[2] - v.y, 0, v.y - g[3]), dz = Math.max(g[4] - v.z, 0, v.z - g[5]); aus.griffNah = Math.min(aus.griffNah, Math.hypot(dx, dy, dz));
        }
      });
      return aus;
    }, hindernisseOben: () => hindernisseOben,
    // Stufe 2c (Prüfseite): das echte Netz der Figur (Halle) gegen die Wendeltreppe. fuss[s].spalt = tiefster Punkt des Schuhs über der Fläche darunter (Stufe, Boden, Brücke, Galerie), in m;
    // tief = wie weit ein Punkt der Figur höchstens in einer Stufen-Platte steckt; saeule / band = kleinster Abstand der Haut zur Säule und zum Glasband außen (nur auf seiner Höhe); kopf = Abstand nach oben
    treppeNetz() {
      if (!TR || !letzteG) return null;
      const v = new THREE.Vector3(), G = halle.galerie, B = TR.bruecke, rG = TR.rA - 0.05, inR = (q, x, z) => x > q.xMin && x < q.xMax && z > q.zMin && z < q.zMax;
      const platten = (x, z) => { const dx = x - TR.mx, dz = z - TR.mz, r = Math.hypot(dx, dz), l = []; if (r <= TR.rI || r >= TR.rA) return l;
        const u0 = ((((SN * (Math.atan2(dx, dz) - TR.w0)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / trDW, rund = 2 * Math.PI / trDW;
        for (let u = u0; u < TR.n + 0.2; u += rund) for (const k of new Set([Math.floor(u), Math.floor(u + 0.035 / trDW)])) if (k >= 0 && k < TR.n) l.push((k + 1) * trAuf); return l; };
      const aus = { fuss: { l: { spalt: 1e9 }, r: { spalt: 1e9 } }, tief: 0, saeule: 1e9, band: 1e9, bandAussen: 1e9, kopf: 1e9, F: { x: F.x, y: F.y, z: F.z }, u: trep ? trep.u : null, ebene };
      a.figur.gruppe.updateMatrixWorld(true);
      a.figur.gruppe.traverse((o) => {
        if (!o.isMesh || !o.visible || !o.geometry) return;
        const pp = o.geometry.attributes.position;
        for (let i = 0; i < pp.count; i++) {
          v.fromBufferAttribute(pp, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld);
          const x = v.x + F.x, y = v.y + F.y, z = v.z + F.z, dx = x - TR.mx, dz = z - TR.mz, r = Math.hypot(dx, dz);
          if (y < TR.saeule) aus.saeule = Math.min(aus.saeule, r - TR.rI);
          const pl = platten(x, z);
          for (const top of pl) { if (y > top - 0.06 && y < top) { const d = Math.min(top - y, y - top + 0.06); if (d > aus.tief) { aus.tief = d; const kl = letzteG.knoechel || {}; aus.tiefWo = { ky: +(v.y).toFixed(3), top: +top.toFixed(3), dl: kl.l ? +Math.hypot(v.x - kl.l.x, v.y - kl.l.y, v.z - kl.l.z).toFixed(3) : null, dr: kl.r ? +Math.hypot(v.x - kl.r.x, v.y - kl.r.y, v.z - kl.r.z).toFixed(3) : null }; } } if (top - 0.06 > y) aus.kopf = Math.min(aus.kopf, top - 0.06 - y); }
          if (ebene === 'treppe' || r < TR.rA + 0.3) { const u0 = ((((SN * (Math.atan2(dx, dz) - TR.w0)) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / trDW; for (let u = u0; u <= TR.n; u += 2 * Math.PI / trDW) { const b = u * trAuf; if (y > b + 0.06 && y < b + 1.05) { if (r >= rG) aus.bandAussen = Math.min(aus.bandAussen, r - rG); else aus.band = Math.min(aus.band, rG - r); } } }
          for (const sd of ['l', 'r']) {
            const kn = letzteG.knoechel && letzteG.knoechel[sd]; if (!kn) continue;
            if (Math.hypot(v.x - kn.x, v.z - kn.z) > 0.24 || v.y > kn.y + 0.03) continue;
            let unter = 0; for (const top of pl) if (top <= y + 0.03 && top > unter) unter = top;
            if ((inR(G, x, z) || inR(B, x, z)) && y > G.oben - 0.1) unter = Math.max(unter, G.oben);
            aus.fuss[sd].spalt = Math.min(aus.fuss[sd].spalt, y - unter);
          }
        }
      });
      if (trFuesse && trep) for (const sd of ['l', 'r']) aus.fuss[sd].stand = trFuesse[sd].stand;
      return aus;
    },
    ebene: () => ({ ebene, y: F.y, trep: trep ? { u: trep.u, v: trep.v, dir: trep.dir, wende: trep.wende } : null, fuesse: trFuesse }),   // Stufe 2c
    setzeOben(x, z, h, w, nick, zoom) { if (aktiv == null && modus === 'gehen' && TR) { ebeneWechsel('oben'); trep = null; F.set(x, GAL_Y, z); H = zielH = h; kamW = w; kamWVor = w; gehV = gehVx = gehVz = 0; kamNick = nick || 0; if (zoom) kamZ = zoom; legeHalle(F, 0); const k = verfolgen(); K.pos.copy(k.pos); K.blick.copy(k.blick); K.fov = k.fov; } },
    setzeTreppe(u, dir, w, nick, zoom) { if (aktiv == null && modus === 'gehen' && TR) { ebeneWechsel('treppe'); trep = { u, v: 0, dir: dir || 1, dirAlt: dir || 1, wende: 1, auto: 0, ein: null }; treppeStellen(0); H = zielH; if (w != null) { kamW = w; kamHand = performance.now(); } kamNick = nick || 0; if (zoom) kamZ = zoom; legeHalle(F, 0); const k = verfolgen(); K.pos.copy(k.pos); K.blick.copy(k.blick); K.fov = k.fov; } },
    setze(x, z, h, w, nick, zoom) { if (aktiv == null && modus === 'gehen') { F.set(x, 0, z); ebene = 'unten'; trep = null; sitzt = null; if (spielerRing) spielerRing.visible = true; H = zielH = h; kamW = w; kamWVor = w; gehV = gehVx = gehVz = 0; kamNick = nick || 0; if (zoom) kamZ = zoom; const k = verfolgen(); K.pos.copy(k.pos); K.blick.copy(k.blick); K.fov = k.fov; } },
    zeit(n) { znZiel = n; zn = n; zeitSetzen(n); zeitZeichen(); }, stufe: (n) => { if (n != null) { qStufe = n; qFest = true; qAnwenden(); } return { stufe: qStufe, pr: a.renderer.getPixelRatio(), start: { an: qStart.an, runden: qStart.runden, ms: qStart.letzt } }; },
    modus: () => modus, nahe: () => nahe, stationen: () => stationen.map((x) => ({ x: x.pos.x, z: x.pos.z, sx: x.start.x, sz: x.start.z, fertig: !!x.fertig })), szene, renderer: a.renderer, F: () => ({ x: F.x, z: F.z, h: H, y: F.y, ebene }),
    // 27.11. (Strand-Gym Stufe 1): Grafik-Stufe mit Budget und Messwerten je Bild, Glas (kleinster Abstand, größtes Eindringen), Körper nach Gelenkpunkten und nach dem echten Netz, Maße der Halle
    grafik: () => ({ stufe: GRAFIK, budget: BUDGET, qs: qStufe, pr: a.renderer.getPixelRatio(), urteil: qUrteil, ms: qStart.letzt, bild: bildInfo, speicher: { geometrien: a.renderer.info.memory.geometries, texturen: a.renderer.info.memory.textures } }),
    glas(neu) { const m = glasMass; if (neu) glasMass = { nah: 1e9, drin: -1e9 }; return { nah: m.nah, drin: m.drin, scheiben: scheiben.map((s) => ({ name: s.name, nx: s.nx, nz: s.nz, d: s.d })) }; },
    koerper(nx, nz) {
      let netz = -1e9; const v = new THREE.Vector3(), kiste = new THREE.Box3(); a.figur.gruppe.updateMatrixWorld(true);
      a.figur.gruppe.traverse((o) => {
        if (!o.isMesh || !o.visible || !o.geometry) return;
        const pp = o.geometry.attributes.position;
        if (o.isSkinnedMesh) { for (let i = 0; i < pp.count; i++) { v.fromBufferAttribute(pp, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); const e = v.x * nx + v.z * nz; if (e > netz) netz = e; } }
        else { for (let i = 0; i < pp.count; i++) { v.fromBufferAttribute(pp, i).applyMatrix4(o.matrixWorld); const e = v.x * nx + v.z * nz; if (e > netz) netz = e; } }
      });
      return { netz, gelenke: letzteG ? koerperWeite(letzteG, nx, nz, true) : null, ober: letzteG ? koerperWeite(letzteG, nx, nz, false) : null };
    },
    dreh(w) { kamW = w; kamDreh = null; }, weiter: () => weiter.click(), knopfText: () => weiter.textContent,
    bildzeit(an) { if (an) { bildMess.werte = []; bildMess.an = true; return null; } bildMess.an = false; const w = bildMess.werte.slice().sort((x, y) => x - y); return w.length ? { n: w.length, mittel: w.reduce((s, x) => s + x, 0) / w.length, median: w[w.length >> 1], p90: w[Math.floor(w.length * 0.9)], max: w[w.length - 1] } : null; },
    haus: () => ({ galerie: halle.galerie, treppe: halle.treppe, wand: WAND, saeulen: saeulenOrte.length, lebenK }), leben: () => letzteL, pflanzen: () => pflanzenTest,
    halle: () => ({ breite: BREITE, fach: FACH, zAnfang, zEnde, laenge: LAENGE, tempo: JOGG, figurRand: FIGUR_RAND }), plan: () => (livePlan ? { klein: livePlan.klein } : null), naheZiel: () => naheZiel, kamera: () => ({ x: K.pos.x, y: K.pos.y, z: K.pos.z }),
    zaehler: () => ({ ...zaehler }),
    bewegung: () => ({ wind: windU.zeit.value, windStark: windU.stark.value, windFein: windU.fein.value, windArten: windU.arten.slice(), wolken: wolken ? +wolken.userData.dreh.rotation.y.toFixed(6) : null, moewe: voegel ? Array.from(voegel.netz.instanceMatrix.array.slice(12, 15)).map((v) => +v.toFixed(4)) : null, schilder: stationen.map((s) => +s.schild.center.y.toFixed(5)).concat(spiegel.schild ? [+spiegel.schild.center.y.toFixed(5)] : []) }),   // Gym-Grafik (09.12.): Stand der Bewegungen (bei „Bewegung reduzieren“ alles fest)
    zustand: () => ({ sL: +schrittL.toFixed(3), vG: +vGlatt.toFixed(2), gv: +gehV.toFixed(2), fa: +fussAusT.toFixed(2), ss: standSchritt ? standSchritt.sd + standSchritt.t.toFixed(2) : '', wl: warLauf, st: +standT.toFixed(2), kw: +kamW.toFixed(4), ow: orbit ? +orbit.w.toFixed(4) : null, or: orbit ? +orbit.r.toFixed(3) : null, erk: !erkKnopf.hidden, erkLauf: !!erkLauf, tipp: letzterTipp }),
    tippe(x, z) { if (selbstGehen()) lauf([V(x, 0, z)], null); }, zur: (i) => zurStation(i), direkt: (i) => direktZur(i), zurueck: () => zurueckZurKarte(false), knueppel(x, y) { if (x || y) { if (selbstGehen()) gang = null; } gehX = x; gehY = y; } } } : {};
  return { zeigeAntwort: (z) => zeigeAntwortStation(z), schliessen, stationFertig, stationTauschen, zumSpiegel, scheibenSetzen, jubel, karteRunter: () => karteUnten(true), zurKarte: () => (waageAktiv ? statusZu() : spiegelAktiv ? spiegelZu() : zurueckZurKarte(false)), ...zugang };
}
