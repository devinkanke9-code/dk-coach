// Gruppen-Rundlauf (27.12.2026, Devin: „eine kleine KI, die direkt diesen Workout erstellt, das mit der Zeit plant“): der Planer.
// Feste Regeln statt eines bezahlten Dienstes: Er läuft auf dem Handy des Gastgebers, sofort und ohne Internet, und dieselben Antworten geben immer ein sinnvolles Workout.
// Reine Rechnung, kein DOM. Welche Übung jemand an einer Station macht, rechnet JEDES Handy für sich (uebungFuer): „Was magst du heute schonen?“ verlässt das Handy nie.
import { TEMPO, ROLLEN, ablauf, tempoAnfang } from './gruppe-takt.js';

/* ---------- Die Fragen ---------- */
export const FRAGEN = {
  ort: { titel: 'Wo trainiert ihr?', wahl: [['frei', 'Ohne Geräte', 'Zuhause, draußen, überall'], ['studio', 'Im Studio', 'Mit Kurzhanteln und Bank']] },
  min: { titel: 'Wie lange?', wahl: [[10, '10 Minuten', 'Kurz und knackig'], [20, '20 Minuten', 'Genau richtig'], [30, '30 Minuten', 'Volles Programm']] },
  f: { titel: 'Wie fit bist du?', wahl: [[0, 'Neu dabei', 'Ich fange gerade an'], [1, 'Geht so', 'Ich trainiere ab und zu'], [2, 'Fit', 'Ich trainiere regelmäßig']] },
  l: { titel: 'Worauf hast du Lust?', wahl: [['kraft', 'Kraft', 'Beine, Brust, Rücken'], ['schwitzen', 'Schwitzen', 'Puls hoch'], ['bauch', 'Bauch', 'Mitte brennt'], ['alles', 'Von allem etwas', 'Überrasch mich']] },
  schon: { titel: 'Was magst du heute schonen?', unter: 'Das bleibt auf deinem Handy. Du bekommst dort eine leichtere Übung.', mehrere: true, wahl: [['', 'Nichts', 'Alles gut'], ['k', 'Knie'], ['r', 'Rücken'], ['s', 'Schultern']] }
};
export const LUST = ['kraft', 'schwitzen', 'bauch', 'alles'];
export const LUST_WORT = { kraft: 'Kraft', schwitzen: 'Schwitzen', bauch: 'Bauch', alles: 'Von allem etwas' };

/* ---------- Die Stationen ----------
   n = Name für alle, art = wofür, o = Ort (f ohne Geräte, s Studio), v = Übung für Neu dabei / Geht so / Fit. Keine Sprünge aus der Liste „erst ab 18“: Wir kennen das Alter der Gäste nicht. */
export const KATALOG = {
  kniebeugen: { n: 'Kniebeugen', art: 'beine', o: 'f', v: ['kniebeuge_kg', 'kniebeuge_kg', 'kniebeuge_kg'] },
  ausfallschritte: { n: 'Ausfallschritte', art: 'beine', o: 'f', v: ['split_squat', 'ausfallschritt_rueckwaerts', 'ausfallschritt_gehend_kg'] },
  wandsitzen: { n: 'Wandsitzen', art: 'beine', o: 'f', v: ['wandsitzen', 'wandsitzen', 'wandsitzen'] },
  beckenheben: { n: 'Beckenheben', art: 'beine', o: 'f', v: ['glute_bridge', 'glute_bridge_marsch', 'glute_bridge_einbeinig'] },
  wadenheben: { n: 'Wadenheben', art: 'beine', o: 'f', v: ['wadenheben_kg', 'wadenheben_kg', 'wadenheben_kg'] },
  liegestuetz: { n: 'Liegestütz', art: 'druecken', o: 'fs', v: ['knie_liegestuetz', 'liegestuetz', 'enger_liegestuetz'] },
  schultertippen: { n: 'Schultertippen', art: 'druecken', o: 'f', v: ['unterarmstuetz_knie', 'plank_schulter_tippen', 'plank_schulter_tippen'] },
  superman: { n: 'Superman', art: 'ziehen', o: 'f', v: ['bird_dog', 'superman', 'superman'] },
  vierfuessler: { n: 'Vierfüßler', art: 'ziehen', o: 'f', v: ['bird_dog', 'bird_dog', 'bird_dog'] },
  plank: { n: 'Plank', art: 'rumpf', o: 'fs', v: ['unterarmstuetz_knie', 'unterarmstuetz', 'plank_schulter_tippen'] },
  seitstuetz: { n: 'Seitstütz', art: 'rumpf', o: 'fs', v: ['seitstuetz_knie', 'seitstuetz', 'seitstuetz_huefte_heben'] },
  crunches: { n: 'Crunches', art: 'bauch', o: 'fs', v: ['crunch', 'fahrrad_crunch', 'v_up'] },
  kaefer: { n: 'Käfer', art: 'bauch', o: 'fs', v: ['dead_bug', 'dead_bug', 'hollow_hold'] },
  twist: { n: 'Russian Twist', art: 'bauch', o: 'fs', v: ['dead_bug', 'russian_twist', 'russian_twist'] },
  beinheben: { n: 'Beinheben', art: 'bauch', o: 'fs', v: ['reverse_crunch', 'reverse_crunch', 'beinheben_liegend'] },
  bergsteiger: { n: 'Bergsteiger', art: 'cardio', o: 'fs', v: ['hohe_knie_auf_der_stelle', 'mountain_climber', 'mountain_climber'] },
  hampelmann: { n: 'Hampelmann', art: 'cardio', o: 'fs', v: ['seitschritte_armheben', 'hampelmann', 'hampelmann'] },
  hohe_knie: { n: 'Hohe Knie', art: 'cardio', o: 'fs', v: ['abkuehlen_gehen_auf_der_stelle', 'hohe_knie_auf_der_stelle', 'hohe_knie_auf_der_stelle'] },
  goblet: { n: 'Goblet Squat', art: 'beine', o: 's', v: ['goblet_squat', 'goblet_squat', 'goblet_squat'] },
  kreuzheben: { n: 'Kreuzheben', art: 'beine', o: 's', v: ['kh_rumaenisches_kreuzheben', 'kh_rumaenisches_kreuzheben', 'kh_rumaenisches_kreuzheben'] },
  stepups: { n: 'Step-ups', art: 'beine', o: 's', v: ['step_up', 'step_up', 'step_up'] },
  rudern: { n: 'Rudern', art: 'ziehen', o: 's', v: ['kurzhantel_rudern_einarmig', 'kurzhantel_rudern_einarmig', 'kurzhantel_rudern_einarmig'] },
  curls: { n: 'Curls', art: 'ziehen', o: 's', v: ['kurzhantel_curl', 'kurzhantel_curl', 'hammer_curl'] },
  schulterdruecken: { n: 'Schulterdrücken', art: 'druecken', o: 's', v: ['kurzhantel_schulterdruecken_sitzend', 'kurzhantel_schulterdruecken_sitzend', 'kurzhantel_schulterdruecken_stehend'] },
  bankdruecken: { n: 'Bankdrücken', art: 'druecken', o: 's', v: ['kurzhantel_bankdruecken', 'kurzhantel_bankdruecken', 'kurzhantel_bankdruecken'] },
  farmer: { n: 'Farmer’s Walk', art: 'cardio', o: 's', v: ['farmer_walk', 'farmer_walk', 'farmer_walk'] },
  dips: { n: 'Dips', art: 'druecken', o: 's', v: ['knie_liegestuetz', 'bankdips', 'bankdips'] }
};
export const stationsName = (id) => (Object.prototype.hasOwnProperty.call(KATALOG, id) ? KATALOG[id].n : 'Station');

/* Was eine Übung belastet: k Knie, r Rücken, s Schultern. Lieber einmal zu viel als zu wenig */
export const LAST = {
  kniebeuge_kg: 'kr', split_squat: 'k', ausfallschritt_rueckwaerts: 'k', ausfallschritt_gehend_kg: 'k', wandsitzen: 'k', glute_bridge: '', glute_bridge_marsch: '', glute_bridge_einbeinig: 'kr', wadenheben_kg: '',
  knie_liegestuetz: 'ks', liegestuetz: 'sr', enger_liegestuetz: 'sr', unterarmstuetz_knie: 'ks', unterarmstuetz: 'sr', plank_schulter_tippen: 'sr', seitstuetz_knie: 'ks', seitstuetz: 'sr', seitstuetz_huefte_heben: 'sr',
  superman: 'sr', bird_dog: 'ks', crunch: 'r', fahrrad_crunch: 'r', v_up: 'r', dead_bug: '', hollow_hold: 'r', russian_twist: 'r', reverse_crunch: 'r', beinheben_liegend: 'r',
  mountain_climber: 'krs', hampelmann: 'krs', seitschritte_armheben: 's', hohe_knie_auf_der_stelle: 'kr', abkuehlen_gehen_auf_der_stelle: '',
  goblet_squat: 'krs', kh_rumaenisches_kreuzheben: 'kr', step_up: 'k', kurzhantel_rudern_einarmig: 'rs', kurzhantel_curl: 'r', hammer_curl: 'r', kurzhantel_schulterdruecken_sitzend: 'sr', kurzhantel_schulterdruecken_stehend: 'sr', kurzhantel_bankdruecken: 's', farmer_walk: 'krs', bankdips: 's'
};
// Womit es weitergeht, wenn die Station nicht passt. Am Ende steht immer etwas, das nichts davon belastet
const ERSATZ = { beine: ['glute_bridge_marsch', 'glute_bridge', 'wadenheben_kg'], druecken: ['dead_bug', 'glute_bridge'], ziehen: ['glute_bridge', 'dead_bug'], rumpf: ['dead_bug', 'glute_bridge'], bauch: ['dead_bug', 'glute_bridge_marsch'], cardio: ['seitschritte_armheben', 'abkuehlen_gehen_auf_der_stelle'] };
const LETZTE = ['abkuehlen_gehen_auf_der_stelle', 'dead_bug', 'glute_bridge', 'wadenheben_kg'];

/* Die Übung für MICH an dieser Station. ich = { f: Stufe 0–2, schon: 'kr' …, sperre?(id) } — sperre: beim Gastgeber die verletzte Stelle aus seinem Plan */
export function uebungFuer(station, ich) {
  const k = Object.prototype.hasOwnProperty.call(KATALOG, station) ? KATALOG[station] : null; if (!k) return null;
  const f = Math.max(0, Math.min(2, ich.f | 0)), geht = (id) => !(LAST[id] == null ? 'krs' : LAST[id]).split('').some((x) => (ich.schon || '').indexOf(x) >= 0) && !(ich.sperre && ich.sperre(id));
  const reihe = []; for (let i = f; i >= 0; i--) reihe.push(k.v[i]);
  return reihe.concat(ERSATZ[k.art], LETZTE).find(geht) || null;   // null: kurz durchatmen
}
// Die Übung passt nicht wörtlich zum Namen der Station: dazusagen
export const istErsatz = (station, id) => !!id && KATALOG[station].v.indexOf(id) < 0;
// Leichte Fassungen, die anders heißen als die Station. Auch da steht „statt …“ dabei, sonst sucht man die falsche Übung
const ANDERS = { schultertippen: 'unterarmstuetz_knie', superman: 'bird_dog', twist: 'dead_bug', bergsteiger: 'hohe_knie_auf_der_stelle', hohe_knie: 'abkuehlen_gehen_auf_der_stelle', dips: 'knie_liegestuetz' };
export const heisstAnders = (station, id) => istErsatz(station, id) || (!!id && ANDERS[station] === id);

/* ---------- Bauen ---------- */
const REZEPT = { kraft: ['beine', 'druecken', 'ziehen'], schwitzen: ['cardio', 'beine', 'cardio'], bauch: ['bauch', 'rumpf', 'bauch'], alles: ['beine', 'druecken', 'bauch'], puls: ['cardio', 'ziehen', 'rumpf'] };
const zufall = (saat) => { let a = saat >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/* leute = [{ r: 'a', l: Lust, f: Fitness }, …], ort 'frei' | 'studio', min 10 | 20 | 30, saat = Zahl („Neu mischen“ nimmt eine andere), zuletzt = Stationen vom letzten Mal (kommen seltener)
   → { plan, sekunden, tempo: [Übung, Wechsel] } */
export function planBauen({ leute, ort, min, saat = 1, zuletzt = [] }) {
  const wer = leute.filter((x) => ROLLEN.indexOf(x.r) >= 0), z = zufall(saat);
  // Tempo: der Schnitt aller, im Zweifel leichter. So hält jeder mit, die Fitten bekommen die schwerere Übung statt weniger Pause
  const t = 1 + Math.floor(wer.reduce((s, x) => s + (x.f | 0), 0) / Math.max(1, wer.length));
  // So viele Runden, wie in die Zeit passen. Am liebsten für jeden Wunsch eine und jede Runde zweimal
  const wuensche = new Set(wer.map((x) => x.l)).size, ziel = min * 60 + (min <= 10 ? 75 : 30); let best = null;   // kurz: lieber eine Minute länger, als dass ein Wunsch wegfällt
  for (let n = 1; n <= 5; n++) for (let r = 1; r <= 3; r++) {
    const probe = { b: Array(n).fill(['kniebeugen', 'plank', 'crunches']), w: [], r, t }, sek = ablauf(probe, tempoAnfang(probe)).gesamt;
    if (sek > ziel && !(n === 1 && r === 1)) continue;
    const punkte = sek / ziel * 100 + (n >= wuensche ? 20 : 0) + (r === 2 ? 8 : r === 1 ? 4 : 0);
    if (!best || punkte > best.punkte) best = { n, r, punkte };
  }
  // Reihum bekommt jeder seinen Wunsch. Zweimal dasselbe hintereinander wird aufgelockert
  const b = [], w = [], benutzt = [], o = ort === 'studio' ? 's' : 'f'; let vorher = '';
  for (let i = 0; i < best.n; i++) {
    const p = wer[i % wer.length], gleich = p.l === vorher, art = gleich ? (p.l === 'alles' ? 'puls' : 'alles') : p.l; vorher = art;
    const runde = [];
    for (const a of REZEPT[art] || REZEPT.alles) {
      const alle = Object.keys(KATALOG).filter((id) => KATALOG[id].art === a && KATALOG[id].o.indexOf(o) >= 0 && runde.indexOf(id) < 0);
      const wert = (id) => benutzt.filter((x) => x === id).length * 10 + (zuletzt.indexOf(id) >= 0 ? 3 : 0) + z();
      const id = alle.map((x) => [wert(x), x]).sort((x, y) => x[0] - y[0])[0][1];
      runde.push(id); benutzt.push(id);
    }
    b.push(runde); w.push(gleich ? '' : p.r);
  }
  const plan = { b, w, r: best.r, t };
  return { plan, sekunden: ablauf(plan, tempoAnfang(plan)).gesamt, tempo: TEMPO[t] };
}
