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

// ---------- Frag DK (06.12.2026, Devin: „du drückst auf die Erklärung … dann kannst du ihm Fragen stellen … und dann zeigt er das“) ----------
// Fragen zum Antippen statt einer langen Erklärung am Stück. Jede Frage nimmt nur ihren Teil der Erklärpunkte, die Figur zeigt und der Pfeil zeigt hin.
// j = Nummer des Punkts in erklaerPunkte(d): damit passt die vorab gesprochene Stimme (d.s) auch zu einem Teil der Punkte.
export const FRAGEN = [
  { id: 'wie', text: 'Wie geht das?', arten: ['technik'] },
  { id: 'fehler', text: 'Was mache ich oft falsch?', arten: ['fehler'] },
  { id: 'vorsicht', text: 'Worauf muss ich aufpassen?', arten: ['vorsicht'] },
  { id: 'muskel', text: 'Welche Muskeln arbeiten?' }
];
const MUSKEL_NAME = { brust: 'die Brust', lat: 'der breite Rückenmuskel', oberer_ruecken: 'der obere Rücken', trapez: 'der Nacken', schulter_vorne: 'die vordere Schulter',
  schulter_seite: 'die seitliche Schulter', schulter_hinten: 'die hintere Schulter', bizeps: 'der Bizeps', trizeps: 'der Trizeps', unterarme: 'die Unterarme',
  quadrizeps: 'der vordere Oberschenkel', beinbeuger: 'der hintere Oberschenkel', gesaess: 'der Po', adduktoren: 'die Innenseite der Beine', abduktoren: 'die Außenseite der Hüfte',
  waden: 'die Waden', bauch: 'der Bauch', seitlicher_rumpf: 'die seitliche Bauchmuskulatur', unterer_ruecken: 'der untere Rücken' };
// Liefert { k, s } für die Bühne: k = Punkte (mit Körperteil und Stelle), s = passende Sprachdateien oder 0
export function fragePunkte(d, id) {
  const alle = erklaerPunkte(d), f = FRAGEN.find((x) => x.id === id);
  if (!f) return { k: [], s: 0 };
  if (id === 'muskel') {
    const m = (d.m || []).filter((x) => MUSKEL_NAME[x]).slice(0, 3);
    const k = m.map((x, i) => ({ art: 'technik', text: (i === 0 ? 'Am meisten arbeitet ' : 'Mit dabei: ') + MUSKEL_NAME[x] + '.', teil: MUSKEL_TEIL[x] || null, t: 0.5 }));
    return { k, s: 0 };   // dafür gibt es noch keine gesprochenen Sätze
  }
  const nr = [];
  alle.forEach((p, j) => { if (f.arten.indexOf(p.art) >= 0) nr.push(j); });
  const k = nr.map((j) => ({ art: alle[j].art, text: alle[j].text, teil: alle[j].teil, t: alle[j].t }));
  const s = Array.isArray(d.s) && d.s.length === alle.length + 2 ? [d.s[0]].concat(nr.map((j) => d.s[j + 1]), [d.s[d.s.length - 1]]) : 0;
  return { k, s };
}
// Antwort der kleinen KI → Punkte für die Figur: jeder Satz ein Punkt, Körperteil und Stelle wie bei den festen Texten (teilAus, stelleAus)
export function kiPunkte(text, d) {
  const saetze = String(text || '').replace(/\s+/g, ' ').match(/[^.!?]+[.!?]?/g) || [];
  return saetze.map((x) => x.trim()).filter((x) => x.length > 3).slice(0, 5).map((t) => ({ art: 'technik', text: t, teil: teilAus(t, d && d.m), t: stelleAus(t) }));
}
// Winkel im Text („90 Grad“, „90°“) → kleines Schild am Pfeil
export function winkelAus(text) { const m = /(\d{2,3})\s?(?:°|grad\b)/i.exec(String(text || '')); return m && +m[1] <= 180 ? m[1] + '°' : ''; }
