// DK Coach — „Coach DK erklärt“: macht aus den Technik-Texten einer Übung Erklärpunkte für die 3D-Figur
// (welches Körperteil leuchtet, an welcher Stelle der Bewegung die Figur anhält). Text aus daten.js.
// Stimme (01.12.2026): Devin wollte eine natürliche Stimme, die vorliest und erklärt, und wählte „Stimme 3“ (tiefer, ruhiger Coach).
// Die Sätze dazu (sprechTexte) sind vorab auf Devins PC gesprochen (stimme/, build.js hängt sie als d.s an). Die Browser-Stimme bleibt verboten (zu roboterhaft).

// Körperteile; es zählt das Teil, das im Satz zuerst vorkommt (Namen wie in figur.js → HINWEIS)
const KOERPER = [
  ['knie', /knie/],
  ['fuss', /füße|füßen|fuß|fersen?|zehen|sohle/],
  ['huefte', /hüfte|hüft|becken|gesäß|\bpo\b|gurt/],
  ['ruecken', /rücken|wirbelsäule|hohlkreuz|oberkörper/],
  ['bauch', /bauch|rumpf|rippen|körperspannung/],
  ['schulter', /schulter(?!breit|höhe)|achsel|trapez/],
  ['kopf', /kopf|kinn|blick|nacken|\bhals\b/],
  ['brust', /brust(?!höhe)/],
  ['ellbogen', /ellbogen|ellenbogen|oberarm/],
  ['hand', /\bhände?n?\b|handgelenk|handfläche|daumen|unterarm|faust|finger/],
  ['arme', /\barme?n?\b|in den hang/],
  ['bein', /\bbeine?n?\b|oberschenkel/]
];
// Kein Körperteil im Satz: Gerät in der Hand → Hände; sonst der Hauptmuskel der Übung
const GERAET = /stange|hantel|kettlebell|griffe?\b|\bseil|kabel|\bband\b/;
const MUSKEL_TEIL = { brust: 'brust', lat: 'ruecken', oberer_ruecken: 'ruecken', trapez: 'schulter', schulter_vorne: 'schulter', schulter_seite: 'schulter',
  schulter_hinten: 'schulter', bizeps: 'ellbogen', trizeps: 'ellbogen', unterarme: 'hand', quadrizeps: 'knie', beinbeuger: 'bein', gesaess: 'huefte',
  adduktoren: 'bein', abduktoren: 'huefte', waden: 'fuss', bauch: 'bauch', seitlicher_rumpf: 'bauch', unterer_ruecken: 'ruecken' };

export function teilAus(satz, muskeln) {
  const s = satz.toLowerCase();
  let best = null, pos = Infinity;
  for (const [teil, muster] of KOERPER) { const m = s.match(muster); if (m && m.index < pos) { best = teil; pos = m.index; } }
  if (best) return best;
  if (GERAET.test(s)) return 'hand';
  return MUSKEL_TEIL[(muskeln || [])[0]] || null;
}
// Stelle der Bewegung: 0 = Start/unten (z. B. tiefste Kniebeuge), 1 = Endposition/oben. Es zählt, was im Satz zuerst kommt.
const STELLEN = [
  [0.04, /unten|tiefst|tiefen punkt|in den hang|vor der brust|zur brust|ganz tief/],
  [0.35, /(bleibt|bleiben|halten|hält) oben|oben (bleib|halt)/],
  [0.96, /\boben\b|ganz hoch|endposition|zusammendrücken|zusammenziehen|über die stange|durchstrecken|hochdrücken|ganz strecken/],
  [0.2, /absenken|senken|ablassen|dehnung|runter/]
];
export function stelleAus(satz) {
  const s = satz.toLowerCase();
  let t = 0.35, pos = Infinity;
  for (const [wert, muster] of STELLEN) { const m = s.match(muster); if (m && m.index < pos) { t = wert; pos = m.index; } }
  return t;
}
export const ART_NAME = { technik: 'So geht’s', fehler: 'Typischer Fehler', vorsicht: 'Vorsicht' };

// d = Übung aus daten.js: n Name, m Muskeln, t Technik, f Fehler, v Vorsicht, k eigene Erklärpunkte (erklaerungen.json)
export function erklaerPunkte(d) {
  const roh = d.k && d.k.length ? d.k : [
    ...(d.t || []).slice(0, 4).map((text) => ({ art: 'technik', text })),
    ...(d.f || []).slice(0, 2).map((text) => ({ art: 'fehler', text })),
    ...(d.v || []).slice(0, 1).map((text) => ({ art: 'vorsicht', text, teil: null }))
  ];
  return roh.map((p) => {
    const art = p.art || 'technik';
    const teil = p.teil !== undefined ? p.teil : teilAus(p.text, d.m);
    return { art, text: p.text, teil, t: p.t != null ? p.t : stelleAus(p.text) };
  });
}

// Wie lange ein Punkt stehen bleibt (ms): genug Zeit zum Lesen, mit ▶ geht es schneller
export const lesezeit = (text) => Math.min(9000, Math.max(3800, 1600 + text.length * 60));

// ---------- Stimme: was Coach DK zu einer Übung sagt (01.12.2026) ----------
// [0] = Name der Übung, [1 … n] = die Punkte wie erklaerPunkte(d), beim ersten Punkt jeder Art mit gesprochener Überschrift.
// Ändert sich ein Text, ändert sich der Satz und damit sein Dateiname (build.js): Dann bleibt der Punkt still, bis er neu gesprochen ist, statt etwas Falsches zu sagen.
export const STIMME_SCHLUSS = 'Jetzt bist du dran. Achte auf diese Punkte!';
export function sprechbar(t) {
  let s = ' ' + t + ' ';
  s = s.replace(/\bz\.\s?B\./g, 'zum Beispiel').replace(/\bbzw\./g, 'beziehungsweise').replace(/\bca\./g, 'circa')
    .replace(/\bWdh\b\.?/g, 'Wiederholung').replace(/\bevtl\./g, 'eventuell').replace(/\bggf\./g, 'gegebenenfalls')
    .replace(/(\d)\s*[-–]\s*(\d)/g, '$1 bis $2')
    .replace(/(\d)\s?s\b/g, '$1 Sekunden').replace(/(\d)\s?cm\b/g, '$1 Zentimeter').replace(/(\d)\s?kg\b/g, '$1 Kilo').replace(/(\d)\s?°/g, '$1 Grad').replace(/(\d)\s?%/g, '$1 Prozent')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s*\(\s*/g, ', ').replace(/\s*\)\s*/g, ', ')
    .replace(/\s*\/\s*/g, ' oder ')
    .replace(/\s+/g, ' ').replace(/\s*,\s*([.!?:;])/g, '$1').replace(/,\s*,/g, ',').replace(/\s+,/g, ',').trim().replace(/,$/, '');
  if (!/[.!?]$/.test(s)) s += '.';
  return s;
}
const KOPF = { technik: ['So geht’s:', ''], fehler: ['Typischer Fehler:', 'Noch ein Fehler:'], vorsicht: ['Vorsicht:', 'Und Vorsicht:'] };
export function sprechTexte(d, punkte) {
  const schon = {};
  const aus = [sprechbar(d.n)];
  for (const p of punkte || erklaerPunkte(d)) {
    const k = KOPF[p.art] || KOPF.technik, n = schon[p.art] = (schon[p.art] || 0) + 1;
    const kopf = n === 1 ? k[0] : k[1];
    aus.push((kopf ? kopf + ' ' : '') + sprechbar(p.text));
  }
  return aus;
}
