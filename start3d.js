// DK Coach — 3D-Einstieg der Startseite (08.12.2026, Devin per Sprachanruf). Fünf Kapitel über einer klebenden 3D-Bühne:
// 1 Drohnenflug: Die Seite beginnt hoch über dem 3D-Gym. Beim ersten Wischen nach unten fliegt die Kamera in 1,6 s durchs Oberlicht hinunter ins Studio.
// 2 Schwebende Tafeln: Über mich, Infos, Impressum (Impressum ganz hinten) als Auswahl nacheinander. Jede Tafel pendelt ±15°, sie dreht sich nie ganz. Antippen öffnet die echte Seite.
// 3 Guide: Coach DK steht in Heldenpose (Fäuste in die Hüften) und führt durch Figur wählen, kurze Analyse, Plan und Einloggen. Texte wörtlich aus der Startseite (nichts Neues versprochen).
// 4 Körperfett: eine Figur, zweimal gezeichnet (links jetzt, rechts Ziel, Trennlinie zum Ziehen). Gleiche Muskeln, weniger Fett. Beispiel, keine Vorhersage. Untergrenze 10 % (es gibt nur den Männerkörper).
// 5 Gym-Konzept: Überblick und Rundflug durch die Bereiche des 3D-Gyms (gleiche Maße wie raum.js hallenMass(6, 9, true)).
// Jede Tafel und jeder Bereich hat daneben einen echten Link oder Knopf (ohne 3D, bei „Bewegung reduzieren“, für Vorleser). Kein innerHTML.
// Laden in Schichten: Karten sofort, three.js nach dem ersten Bild, die Figur erst kurz vor dem Guide. Ohne WebGL oder bei „Daten sparen“ bleibt das Gym-Bild stehen.
// Rechnet nur, wenn sich etwas bewegt und die Bühne zu sehen ist. raum.js bleibt unberührt (eigene, leichte Halle).

const SCHRIFT = '-apple-system, "SF Pro Display", "Segoe UI", system-ui, sans-serif';
const glatt = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
const RAD = Math.PI / 180;

// Farben des Gyms je Farbwelt (wie GYM_WELT in raum.js, dort fest eingetragen; technische Namen der Welten bleiben)
const WELT = {
  champagner: { himmelOben: '#14233D', himmelUnten: '#0E4654', licht: '#9CEBF7', staerke: 0.8, akzent: '#5294FF', akzent2: '#22D3EE', nacht: true },
  gold: { himmelOben: '#3A1F18', himmelUnten: '#52212C', licht: '#F4B5C5', staerke: 0.8, akzent: '#F08A5D', akzent2: '#E65A7E', nacht: true },
  sport: { himmelOben: '#24203D', himmelUnten: '#4E2B55', licht: '#F7C4F9', staerke: 0.8, akzent: '#9B8CFF', akzent2: '#EE7BF2', nacht: true },
  lagune: { himmelOben: '#98E6EC', himmelUnten: '#BBF3DB', licht: '#E8FBF3', staerke: 1.15, akzent: '#19C7D4', akzent2: '#3DDC97', nacht: false },
  klar: { himmelOben: '#FFDDC3', himmelUnten: '#FFD0DE', licht: '#FFEFF4', staerke: 1.15, akzent: '#FFB37A', akzent2: '#FF7AA2', nacht: false },
  // Startseite hell (weißer Grund): heller, fast weißer Himmel; die Akzente kommen dort aus den App-Farben
  hell: { himmelOben: '#EEF3FA', himmelUnten: '#D3E1F1', licht: '#F4F8FF', staerke: 1.15, akzent: '#2F6BFF', akzent2: '#22B8E6', nacht: false }
};
// Aussehen der Halle als Einstellungen (Vorlage: Devins Konzeptbilder vom 08.12.2026: Strandhaus mit goldenem Bogen, Glastür, Empfang, Treppe zur Galerie). Maße wie raum.js: 28 m breit, 9 m hoch, 6 Stationen, Galerie links
// Stimmung (Devin 08.12.2026): dunkel = blaue Stunde wie sein Nachtbild, warmes Licht; hell = warme Abendsonne tief über dem Meer
const STIMMUNG = {
  nacht: {
    himmel: ['#050B1E', '#0E1D45', '#213B6B', '#3A5683'], horizont: '#33507E', hemi: ['#8EA6E0', '#2B2722', 1.0], richt: ['#9FB6FF', 0.5, [-40, 70, 120]],
    warm: '#FFC071', fuell: 0.5, innen: 0.02, goldGlut: 0.16, anstrahl: 0.34, schein: 0.55, meer: ['#1A456E', '#0B2042'], gischt: 0.22, glanz: '#5E78C0', sonne: null,
    duene: '#5E5547', sand: '#706452', platte: '#55565A', fassade: ['#33363C', '#2A2C31'], dach: '#46484E', glas: '#9FC4FF', glasDeckung: 0.12, oberlicht: '#FFD9A0',
    boden: ['#2C2E33', '#23252A'], gras: '#9C8E68', agave: '#4F6B60', olive: '#6E7B58', stamm: '#5C5246', stein: '#6A665F', kap: '#141B2A'
  },
  abend: {
    himmel: ['#4E6BAE', '#A98DB9', '#F0A07A', '#FFD08E'], horizont: '#FFC28C', hemi: ['#FFD3B4', '#5E4A3A', 0.95], richt: ['#FFB27A', 1.35, [20, 22, 200]],
    warm: '#FFC98A', fuell: 0.3, innen: 0.015, goldGlut: 0.06, anstrahl: 0.22, schein: 0.25, meer: ['#3C8FA8', '#1D4E77'], gischt: 0.35, glanz: '#FFB867',
    sonne: { richtung: [0, 0.035, 1], farbe: '#FFE7B5', groesse: 30 },
    duene: '#B39773', sand: '#C9AE84', platte: '#6A6560', fassade: ['#3A3B40', '#2F3035'], dach: '#5A5B60', glas: '#FFE3C7', glasDeckung: 0.1, oberlicht: '#FFE2BD',
    boden: ['#3B3B3D', '#2F3032'], gras: '#C4AC78', agave: '#62806F', olive: '#7F8C5F', stamm: '#6B5E4E', stein: '#8A8277', kap: '#6E5560'
  }
};
const HALLE = {
  xMin: -13.85, xMax: 13.85, zMin: -40.85, zMax: 6.85, hoehe: 9, galX: -7.7, galY: 4.6, galD: 0.3, galVorn: -1.3,
  stationen: 6, fach: 6, seiteX: 5, terrasse: 6, oberlicht: { x0: -3.8, x1: 3.8, z0: -26, z1: -10 },
  treppe: { x0: -7.2, x1: -5.6, z0: -38, n: 27, lauf: 0.28 },   // gerade Treppe am Eingang, steigt nach vorn zur Galerie
  tuer: { b: 3.2, h: 3.4, glas: 6 }, glasRechts: -20, empfang: { x: 4.6, z: -37.8 }, spinde: { z0: -40.6, z1: -31 },   // Eingang hinten in der Mitte, Glaswand x −6…6; rechte Wand ab z −20 aus Glas
  waage: { x: -3.6, z: -37.2 }, spiegel: { x: -13.8, z0: -9.5, z1: -1.5 }, prTuer: { x: 13.72, z: -27, w: -Math.PI / 2 },
  sauna: { x0: -13.85, x1: -9.45, z0: -40.85, z1: -36.65 }, rekord: { z: -4.3 },
  boden: { a: '#2A2C33', b: '#1C1D22', ader: 'rgba(232,196,104,.26)' }, wand: { innen: '#2A2C31', kante: '#26282D', decke: '#15171C' },
  holz: '#8E7556', sand: '#D9C49A', wueste: '#B39C72'
};
// Kapitel: Kamera (pos) und Blickpunkt (ziel). Der Blickpunkt liegt in der Mitte der freien Fläche über der Karte (viewOffset)
const KAMERA = {
  drohne: { pos: [4, 19, -80], ziel: [6.5, 3, -30] },   // hinter dem Haus über den Dünen, Blick auf goldenen Bogen und DK (auch am Handy hochkant)
  studio: { pos: [0, 1.75, -17.6], ziel: [0, 2.1, -6] },
  guide: { pos: [0.3, 1.2, -16.9], ziel: [0, 1.02, -21] },   // Coach DK steht am Boden im Leuchtring (Devin 09.12.2026: keine schwebende Person), ganze Figur im Bild
  fett: { pos: [0, 1.05, -16.6], ziel: [0, 0.98, -21] },   // ganze Figur mit Kopf über der Karte
  gym: { pos: [5, 62, 30], ziel: [-1, 0, -18] },   // hochkant: die lange Seite der Halle von vorn
  gymBreit: { pos: [34, 30, 6], ziel: [-1, 0, -17] },   // quer: von der Seite
  // Handy hochkant (Devin 09.12.2026: „am Handy sieht man wenig“): weiter hinten und höher, so stehen die Geräte links und rechts mit im Bild; die Tafeln sind dafür größer (TAFEL_HOCH)
  studioHoch: { pos: [0, 2.3, -24.5], ziel: [0, 2.5, -8] },
  guideHoch: { pos: [0.25, 1.25, -18.0], ziel: [0, 1.0, -21] },
  fettHoch: { pos: [0, 1.1, -17.9], ziel: [0, 0.98, -21] },
  gymHoch: { pos: [0, 52, -60], ziel: [0, 0, -16] }   // von der Eingangsseite schräg von oben: die ganze Halle passt über die Karte
};
const HOCH = { studio: 'studioHoch', guide: 'guideHoch', fett: 'fettHoch', gym: 'gymHoch' };
const TAFEL_HOCH = { mass: 1.55, radius: 1.35, y: 2.6 };   // Tafeln hochkant: größer, Kreis weiter, etwas höher
const FLUG = [[4, 19, -80], [1.5, 9, -64], [0, 3.2, -51], [0, 2, -44], [0, 1.85, -36], [0, 1.75, -17.6]], FLUG_ZURUECK = FLUG.slice().reverse();
const FLUG_HOCH = [[4, 19, -80], [1.5, 9, -64], [0, 3.2, -51], [0, 2, -44], [0, 2.15, -35], [0, 2.3, -24.5]], FLUG_HOCH_ZURUECK = FLUG_HOCH.slice().reverse();
const UM_FIGUR = [[0, 2.3, -24.5], [2.2, 2.0, -23.2], [2.5, 1.5, -20.2], [0.25, 1.25, -18.0]], UM_FIGUR_ZURUECK = UM_FIGUR.slice().reverse();   // hochkant vom Studio-Blick zum Coach: seitlich an seinem Platz vorbei, nie hindurch
const FLUG_WEG = [FLUG, FLUG_ZURUECK, FLUG_HOCH, FLUG_HOCH_ZURUECK];   // über Dünen und Weg, durch die Glastür (x −1,6…1,6, 3,4 m hoch) zum Studio; an der Tür langsamer
const FIGUR_PLATZ = { x: 0, z: -21 };
// Grafik (Devin 09.12.2026: „wie auf den Bildern, mit Glanz, nicht billig“). umgebung/gold/glas: Stärke der Spiegelung aus der gerechneten Umgebung; boden/platz: [Helligkeit des Spiegelbilds, Anteil bei Blick von oben]
const GRAFIK = {
  nacht: { umgebung: 1.0, gold: 1.5, glas: 0.4, boden: [1.0, 0.16], platz: [0.9, 0.1], schein: 0.5, wolken: 0.9, platzLicht: 260, empfangLicht: 48, decke: 1.5 },
  abend: { umgebung: 0.8, gold: 1.1, glas: 0.3, boden: [0.8, 0.14], platz: [0.7, 0.08], schein: 0.22, wolken: 0.8, platzLicht: 60, empfangLicht: 40, decke: 2.4 }
};
// Stück für den Schattierer des Bodens: Spiegelbild lesen (leicht verwischt, senkrecht etwas verzogen wie auf poliertem Stein), in den Fugen weniger (Deckkraft des Fliesenbilds)
const SPIEGEL_GLSL = `
if ( spiegelAn > 0.0 ) {
  vec2 suv = vSpiegel.xy / vSpiegel.w;
  float sc = 1.0 - saturate( dot( normalize( vViewPosition ), normal ) );
  float sf = mix( spiegelF0, 1.0, sc * sc * sc );
  vec3 sp = texture2D( tSpiegel, suv, 1.0 ).rgb * 0.4;
  sp += ( texture2D( tSpiegel, suv + vec2( 0.0, 0.01 ), 2.0 ).rgb + texture2D( tSpiegel, suv - vec2( 0.0, 0.01 ), 2.0 ).rgb ) * 0.2;
  sp += ( texture2D( tSpiegel, suv + vec2( 0.0, 0.026 ), 3.0 ).rgb + texture2D( tSpiegel, suv - vec2( 0.0, 0.026 ), 3.0 ).rgb ) * 0.1;
  outgoingLight += sp * sf * spiegelStaerke * spiegelAn * diffuseColor.a;
}`;
// Reparatur 09.12.2026 (Nr. 9): Devin hat entschieden: deutscher Knopf „Zeig’s mir“ (false zeigt wieder „Guide me“)
const GUIDE_DEUTSCH = true, GUIDE_KNOPF = GUIDE_DEUTSCH ? 'Zeig’s mir' : 'Guide me';

// Bereiche für das Gym-Konzept: Anker (Marke) und Kamera. Texte nur, was es im 3D-Gym wirklich gibt
const BEREICHE = [
  { id: 'eingang', name: 'Eingang mit Empfang und Waage', text: 'Hinter der Glastür: links der Empfang, rechts die Waage. Sie zeigt deinen Spielstand, nie dein Körpergewicht.', anker: [-3.6, 0.4, -37.2], pos: [0.5, 4.6, -27], ziel: [0, 1.1, -39] },
  { id: 'weg', name: 'Der Trainingsweg', text: 'Dein Training von heute steht als Weg mit Stationen in der Halle. Geh von Gerät zu Gerät und hak Station für Station ab.', anker: [0, 0.3, -14], pos: [9, 8, 4.5], ziel: [0, 0, -17] },
  { id: 'spiegel', name: 'Spiegelwand', text: 'Unter der Galerie ist die Spiegelwand mit Platz zum Posen.', anker: [-12.6, 1.8, -5.5], pos: [-4, 2.5, -9], ziel: [-13.8, 1.7, -5] },
  { id: 'galerie', name: 'Galerie mit Treppe', text: 'Die beleuchtete Treppe am Eingang führt hinauf auf die Galerie.', anker: [-6.4, 4.9, -31], pos: [3.2, 5.4, -21], ziel: [-7.4, 2.6, -35] },
  { id: 'sauna', name: 'Sauna und Liegen', text: 'Oben hinten: die Sauna und Liegen zum Entspannen. Die Sauna-Uhr gibt es erst ab 18.', anker: [-11.6, 6.2, -38.7], pos: [-2, 8, -26], ziel: [-11.6, 5.2, -38.5] },
  { id: 'rekord', name: 'Rekord-Wand', text: 'Auf der Galerie hängen Weltrekorde, nur als Zahl mit Quelle.', anker: [-13.6, 6.6, -4.3], pos: [-8.2, 6.4, -7], ziel: [-13.8, 6.5, -4.3] },
  { id: 'pr', name: 'PR-Raum', text: 'Die Tür neben den Spinden führt in den PR-Raum für deine Bestleistungen.', anker: [13.5, 2.2, -27], pos: [1.6, 3, -22.5], ziel: [13.7, 1.8, -27.6] },
  { id: 'meer', name: 'Glasfront zum Meer', text: 'Vorn ist die Halle aus Glas, dahinter Terrasse, Strand und Meer.', anker: [0, 4.5, 6.85], pos: [0, 3.2, -10], ziel: [0, 2.6, 20] }
];
// Devins Konzeptbilder (08.12.2026): vier bei Nacht, vier bei Abendsonne. Liegen in start/, Leiste im Gym-Konzept, Antippen zeigt das Bild groß
const KONZEPT = [
  { n: 1, nacht: true, alt: 'Das DK Studio am Strand bei Nacht, von oben' }, { n: 2, nacht: true, alt: 'Eingang mit goldenem Bogen und DK' },
  { n: 3, nacht: true, alt: 'Offene Glastür, dahinter Empfang und Treppe' }, { n: 4, nacht: true, alt: 'Empfang aus dunklem Marmor mit DK' },
  { n: 5, nacht: false, alt: 'Das Studio bei Abendsonne, offen von oben' }, { n: 6, nacht: false, alt: 'Umkleide mit Spinden und Bank' },
  { n: 7, nacht: false, alt: 'Sauna aus Holz mit warmem Licht' }, { n: 8, nacht: false, alt: 'Geräte mit Blick aufs Meer bei Sonnenuntergang' }
];
// Tafeln (Devins Beispiele, Impressum ganz hinten). ziel: vorhandene Seite oder Abschnitt der Startseite
const TAFELN = [
  { id: 'ueber', titel: 'Über mich', unter: 'Wer dich betreut', ziel: '#angebot' },
  { id: 'infos', titel: 'Infos', unter: 'App ansehen, Schwerpunkte, Gym', ziel: '#mehr' },
  { id: 'impressum', titel: 'Impressum', unter: 'Anbieter und Kontakt', ziel: 'impressum/' }
];
const FIGUREN = [
  { id: 'standard', name: 'Coach DK', bild: 'skin-standard.jpg' }, { id: 'athlet', name: 'Athlet', bild: 'skin-athlet.jpg' }, { id: 'kraftpaket', name: 'Kraftpaket', bild: 'skin-kraftpaket.jpg' },
  { id: 'laeufer', name: 'Läufer', bild: 'skin-laeufer.jpg' }, { id: 'gold', name: 'Gold', bild: 'skin-gold.jpg' }
];
// Guide-Schritte: Wortlaut aus angebotTeil, codeAnsicht und dem Hauptknopf (app.js)
const SCHRITTE = [
  { titel: 'Wähl deine Figur', text: 'Sie trainiert auf diesem Handy mit dir, zum Beispiel im Basic-Plan und im 3D-Gym. Du kannst sie später ändern.', figuren: true },
  { titel: 'Du schickst mir die kurze Analyse.', text: 'Dein Ziel, was dich gerade bremst, und wenn du willst deine Beschwerden. Kostenlos und unverbindlich.' },
  { titel: 'Ich melde mich bei dir.', text: 'Wir besprechen, welche Unterstützung zu deinem Ziel und deinem Alltag passt.' },
  { titel: 'Dann geht es richtig los.', text: 'Du füllst die ausführliche Analyse mit Gesundheits-Check aus, ich baue deinen Plan. Mit Link und Code öffnest du ihn auf deinem Handy.' },
  { titel: 'So loggst du dich ein.', text: 'Öffne den Link aus meiner Nachricht oder tipp oben auf „Schon Kunde? Einloggen“ und gib den Code ein. Danach bleibst du eingeloggt.', ende: true }
];
const FETT = { min: 10, max: 40, jetzt: 25, ziel: 16, ffm: 66, groesse: 180 };   // Untergrenze 10 % (Männerkörper); fettfreie Masse bleibt gleich, nur das Fett ändert sich

function el(tag, a, ...kinder) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(a || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kinder.flat(Infinity)) if (c != null && c !== false) e.append(c.nodeType ? c : String(c));
  return e;
}
function cssLaden(url) {
  if (document.querySelector('link[data-s3]')) return;
  document.head.append(el('link', { rel: 'stylesheet', href: url, 'data-s3': '' }));
}

/* ================================================================ Einstieg ================================================================ */
// halter: leeres Element von app.js. o: { analyseKnopf(klasse), gymZeigen(), ansagen(t), lies, schreib, figurWaehlen(id), figurJetzt(), fettSchieber, koerperUrl, basis }
export function einstieg(halter, o = {}) {
  const basis = o.basis || './';   // mit ./ (sonst hält import() figur.js für einen Paketnamen)
  cssLaden(basis + 'start3d.css');
  const still = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const sparen = !!(navigator.connection && (navigator.connection.saveData || /(^|-)2g$/.test(navigator.connection.effectiveType || '')));
  // Startseite: nur Dunkel oder Hell nach der Farbe --seite (die Gym-Welten gibt es erst nach dem Login); Akzente der Halle aus --verlauf-a/-b
  const seiteHell = hellWert(farbeLesen('--seite', '#05070b')) > 0.5;
  const weltGrund = seiteHell ? WELT.hell : WELT.champagner;
  const welt = Object.assign({}, weltGrund, { akzent: farbeLesen('--verlauf-a', weltGrund.akzent), akzent2: farbeLesen('--verlauf-b', weltGrund.akzent2) });
  const Z = { aus: false, ruhe: false, kapitel: -1, tafel: 0, schritt: -1, bereich: -1, figurWahl: (o.figurJetzt && o.figurJetzt()) || 'standard', fett: { jetzt: FETT.jetzt, ziel: FETT.ziel, teil: 0.5 } };
  let W = null;   // die 3D-Welt, sobald geladen
  let L = null;   // das 3D-Logo (erster Bildschirm)
  // Logo-Art aus den Farben der App: Grund = --seite (hell oder dunkel), Glühen = --logo-glut, sonst Devins Wunsch (dunkel goldbraun, hell blau)
  const logoArt = (THREE) => {
    const c = (n, f) => new THREE.Color().setStyle(farbeLesen(n, f));
    const voll = (getComputedStyle(document.documentElement).getPropertyValue('--verlauf-voll').match(/#[0-9a-f]{6}/gi) || []);   // Devins Verläufe (15.12.2026): der ganze Verlauf steht hinter dem Logo
    return { verlauf: voll.length > 2 ? voll : null, hell: seiteHell, grund: c('--seite', seiteHell ? '#ffffff' : '#05070b'), glut: c('--logo-glut', seiteHell ? '#3b82f6' : '#cc8f42') };
  };
  // freie Fläche für das Logo auf der Bühne: unter dem Kopf der App, über der ersten Karte (breit: rechts neben der Karte)
  const logoRand = () => {
    const rb = buehne.getBoundingClientRect(), karte = k1 && k1.querySelector('.s3-karte'), rk = karte ? karte.getBoundingClientRect() : null, b = buehne.clientWidth, h = buehne.clientHeight;
    const breit = b >= 900 && rk, oben = 12 + Math.max(0, 70 - Math.max(0, rb.top));
    const unten = breit || !rk ? 40 : Math.max(40, h - (rk.top - rb.top) + 14), links = breit ? Math.max(0, rk.right - rb.left + 24) : 0;
    return { b, h, oben, unten, links };
  };
  // Reparatur 09.12.2026 (Nr. 10 und 18): so weit deckt der Kopf der App die Bühne oben ab (0, solange die Bühne noch tiefer steht)
  const kopfOben = () => { const k = document.querySelector('header.kopf') || document.querySelector('.kopf-innen'), unten = k ? k.getBoundingClientRect().bottom : 56; return Math.max(0, Math.round(unten - Math.max(0, buehne.getBoundingClientRect().top))); };
  const logoStellen = () => {
    const r = logoRand(), frei = Math.max(80, r.h - r.oben - r.unten), breite = Math.min((r.b - r.links) * 0.62, 520, frei * LOGO_B * 0.82);
    buehne.style.setProperty('--s3-logo-x', Math.round(r.links + (r.b - r.links) / 2) + 'px'); buehne.style.setProperty('--s3-logo-y', Math.round(r.oben + frei / 2) + 'px'); buehne.style.setProperty('--s3-logo-b', Math.round(breite) + 'px');
    if (L) L.groesse(r.b, r.h, r.oben, r.unten, r.links, parseFloat(halter.style.getPropertyValue('--s3-start')) || 0);
  };
  let raf = 0, vorher = 0, scrollRaf = 0;   // Zeichnen und Scrollen (vor allem anderen angelegt: wecken() läuft schon beim Aufbau)

  /* ---------- Bühne ---------- */
  const canvas = el('canvas', { 'aria-hidden': 'true' });
  const ersatz = el('img', { class: 's3-ersatz', src: basis + 'start/konzept-' + (seiteHell ? 5 : 1) + '.jpg', alt: '', decoding: 'async', onerror: (e) => e.target.remove() });
  const lade = el('p', { class: 's3-lade', role: 'status' });
  const logo2d = (() => { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '-6 -6 ' + Math.round(LOGO_B * 100) + ' 112'); s.setAttribute('class', 's3-logo2d'); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', LOGO_PFAD); p.setAttribute('fill-rule', 'evenodd');
    // Rest-Fehler 09.12.2026: in Dunkel Mattgold mit Licht von links oben wie das 3D-Logo (vorher cremeweiß, dann sprang es auf Gold)
    const d = document.createElementNS(ns, 'defs'), g = document.createElementNS(ns, 'linearGradient');
    g.setAttribute('id', 's3-logo-gold'); g.setAttribute('x1', '0'); g.setAttribute('y1', '0'); g.setAttribute('x2', '1'); g.setAttribute('y2', '1');
    [['0', '#F2D898'], ['0.5', '#DDB873'], ['1', '#B98C45']].forEach(([o, c]) => { const st = document.createElementNS(ns, 'stop'); st.setAttribute('offset', o); st.setAttribute('stop-color', c); g.append(st); });
    d.append(g); s.append(d, p); return s; })();
  const pfeilL = el('button', { class: 's3-pfeil links', type: 'button', 'aria-label': 'Vorige Tafel', hidden: true, onclick: () => tafelWahl(Z.tafel - 1) }, el('i'));
  const pfeilR = el('button', { class: 's3-pfeil rechts', type: 'button', 'aria-label': 'Nächste Tafel', hidden: true, onclick: () => tafelWahl(Z.tafel + 1) }, el('i'));
  const griff = el('div', { class: 's3-fett-griff', role: 'slider', tabindex: '0', 'aria-label': 'Trennlinie jetzt und Ziel', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': '50' }, el('span'));
  const markeL = el('div', { class: 's3-fett-marke links' }), markeR = el('div', { class: 's3-fett-marke rechts' });
  const marken = el('div', { class: 's3-marken' });
  const buehne = el('div', { class: 's3-buehne k0' + (seiteHell ? ' hell' : '') }, ersatz, logo2d, canvas, el('div', { class: 's3-schleier' }), marken, griff, markeL, markeR, pfeilL, pfeilR, lade);

  /* ---------- Kapitel-Karten ---------- */
  const eigenerAnalyseKnopf = () => { const k = o.analyseKnopf ? o.analyseKnopf('') : null; if (k && k.dataset) k.dataset.s3Analyse = '1'; return k; };   // markiert: solange so ein Knopf zu sehen ist, braucht es die Schnell-Leiste der App nicht
  // QA 09.12.2026: unteres Ende des Kapitels an den unteren Bildrand (vorher scrollIntoView: scroll-padding-top 76 px schob die Karte unter Leiste und Menü-Knopf)
  // Einrasten (Devin 09./10.12.2026: „kein Zwischenpunkt“, „nicht mitten in der Transformation stehen bleiben“): Der 3D-Teil ist ein eigener Bereich mit festen Seiten
  // (Klasse s3-rast, start3d.css). Ein Wisch fährt genau eine Seite weiter (blaettern weiter unten); die Startseite darunter kommt erst nach der letzten 3D-Seite.
  const rast = o.rast !== false;
  const kapitelOben = (k) => Math.round(k.getBoundingClientRect().top - halter.getBoundingClientRect().top + halter.scrollTop);   // Rollstand, an dem diese Seite einrastet
  // Steht der 3D-Teil nicht genau an seinem Platz (die Seite wurde ein Stück gerollt), holt ihn das zurück – nur solange er noch größtenteils zu sehen ist
  const davor = () => !!document.querySelector('.bp-wahl');   // B20 Basic-Plan: zwei Karten über dem 3D-Teil
  const seiteHolen = () => { const versatz = halter.getBoundingClientRect().top - (parseFloat(halter.style.getPropertyValue('--s3-start')) || 0); if (Math.abs(versatz) > 2 && Math.abs(versatz) < buehne.clientHeight * (versatz > 0 && davor() ? 1 : 0.7)) window.scrollTo({ top: Math.max(0, window.scrollY + versatz), behavior: still ? 'auto' : 'smooth' }); };
  const zuKapitel = (i) => {
    const k = kapitel[i]; if (!k) return;
    if (rast) { geheZu(i); return; }
    window.scrollTo({ top: Math.max(0, window.scrollY + k.getBoundingClientRect().bottom - window.innerHeight), behavior: still ? 'auto' : 'smooth' });
  };
  // 1 Drohne
  const k1 = el('div', { class: 's3-kapitel', 'data-k': 'drohne' }, el('div', { class: 's3-karte' },
    el('h2', { text: 'Persönliches Fitness-Coaching mit Devin.' }),
    el('p', { class: 's3-zeile', text: 'Kostenlos und unverbindlich: keine Buchung, keine Zahlungsdaten.' }),
    el('p', { text: 'Wisch nach unten und flieg rein.' }),
    el('div', { class: 's3-aktionen' }, eigenerAnalyseKnopf(),
      el('button', { class: 's3-weiter', type: 'button', onclick: () => zuKapitel(1) }, 'Reinfliegen', el('i', { 'aria-hidden': 'true' })))));
  // 2 Tafeln
  const chips = TAFELN.map((t, i) => el('a', { href: t.ziel, 'data-i': String(i), onclick: (e) => { e.preventDefault(); oeffne(i); }, text: t.titel }));
  const k2 = el('div', { class: 's3-kapitel', 'data-k': 'studio' }, el('div', { class: 's3-karte' },
    el('h2', { text: 'Wähl eine Tafel.' }),
    el('p', { text: 'Wisch zur Seite oder tipp auf die Pfeile. Die Tafel vorn öffnet beim Antippen die Seite.' }),
    el('ul', { class: 's3-chips' }, chips.map((c) => el('li', null, c)))));
  // 3 Guide
  const guideKarte = el('div', { class: 's3-karte', 'aria-live': 'polite' });
  const k3 = el('div', { class: 's3-kapitel', 'data-k': 'guide' }, guideKarte);
  // 4 Körperfett
  const fettKarte = el('div', { class: 's3-karte' });
  const k4 = el('div', { class: 's3-kapitel', 'data-k': 'fett', hidden: !o.fettSchieber }, fettKarte);
  // 5 Gym-Konzept
  const gymKarte = el('div', { class: 's3-karte', 'aria-live': 'polite' });
  const k5 = el('div', { class: 's3-kapitel', 'data-k': 'gym' }, gymKarte);
  const kapitel = [k1, k2, k3, k4, k5];
  const liste = el('div', { class: 's3-liste' }, kapitel);
  halter.classList.add('s3'); if (rast) halter.classList.add('s3-rast');
  // Browser-Leisten (Safari, Google-App, Chrome) blenden beim Rollen ein und aus und ändern dabei die sichtbare Höhe. In manchen Apps ändert sich dann sogar 100svh:
  // Das 3D-Bild wurde gestaucht oder neu aufgebaut (Ruckeln, „zoomt raus“) und die Seiten verrutschten (gemessen 10.12.2026). Am Handy steht die Höhe deshalb fest:
  // die kleinste Höhe, die es bei dieser Breite gab (die Leiste ist dann eingeblendet, nichts liegt darunter). Neu nur bei anderer Breite (Drehen) oder über 30 % Unterschied.
  const fingerGeraet = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  let festB = 0, festH = 0;
  const hoeheFest = () => {
    if (!fingerGeraet || Z.aus) return;
    if (window.visualViewport && Math.abs(window.visualViewport.scale - 1) > 0.01) return;   // mit zwei Fingern hineingezoomt: Safari meldet dann die Höhe des Ausschnitts
    const b = document.documentElement.clientWidth || window.innerWidth, h = window.innerHeight; if (!b || !h) return;
    if (!festH || b !== festB || Math.abs(h - festH) > festH * 0.3) { festB = b; festH = h; } else if (h < festH) festH = h; else return;
    // Liegt der 3D-Teil schon über dem Bild, rutscht alles darunter um den Unterschied hoch. Chrome gleicht das selbst aus, Safari nicht: dann hier (15.12.2026).
    const drueber = halter.isConnected && halter.getBoundingClientRect().bottom <= 0 && !(window.CSS && CSS.supports && CSS.supports('overflow-anchor', 'auto')) ? halter.offsetHeight : 0;
    halter.style.setProperty('--s3-vh', festH + 'px');
    if (drueber) { const weg = halter.offsetHeight - drueber; if (weg) window.scrollBy(0, weg); }
  };
  hoeheFest(); window.addEventListener('resize', hoeheFest);
  halter.append(buehne, liste);

  /* ---------- Tafeln öffnen ---------- */
  function oeffne(i) {
    const t = TAFELN[i]; if (!t) return;
    if (t.ziel.startsWith('#')) {
      const ziel = document.querySelector(t.ziel);
      if (ziel) { if (ziel.tagName === 'DETAILS') ziel.open = true; ziel.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }); if (o.ansagen) o.ansagen(t.titel + ' geöffnet.'); return; }
      const ersatzZiel = document.querySelector('.rg-held');   // Abschnitt fehlt (z. B. ohne Angebot): zur Startseite darunter
      if (ersatzZiel) ersatzZiel.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
      return;
    }
    if (o.seiteOeffnen) return o.seiteOeffnen(t.ziel);   // nur die Handy-Vorschau (dort gibt es die echten Seiten nicht)
    location.href = t.ziel;
  }
  function tafelWahl(i) {
    const n = TAFELN.length; Z.tafel = ((i % n) + n) % n;
    chips.forEach((c, j) => c.setAttribute('aria-current', String(j === Z.tafel)));
    pfeilL.setAttribute('aria-label', 'Vorige Tafel: ' + TAFELN[(Z.tafel + n - 1) % n].titel); pfeilR.setAttribute('aria-label', 'Nächste Tafel: ' + TAFELN[(Z.tafel + 1) % n].titel);
    if (W) W.tafelnZiel(Z.tafel);
    if (o.ansagen && Z.kapitel === 1) o.ansagen('Tafel ' + TAFELN[Z.tafel].titel);
    wecken();
  }
  tafelWahl(0);

  /* ---------- Guide ---------- */
  function guideZeichnen() {
    guideKarte.replaceChildren();
    if (Z.schritt < 0) {
      guideKarte.append(el('h2', { text: 'Ich zeig dir den Weg.' }),
        el('p', { text: 'In fünf kurzen Schritten: deine Figur, die kurze Analyse, dein Plan und wie du dich einloggst.' }),
        el('div', { class: 's3-aktionen' }, el('button', { class: 'knopf haupt', type: 'button', onclick: () => schritt(0), text: GUIDE_KNOPF })));
      return;
    }
    const s = SCHRITTE[Z.schritt];
    guideKarte.append(el('p', { class: 's3-schritt', text: 'Schritt ' + (Z.schritt + 1) + ' von ' + SCHRITTE.length }),
      el('div', { class: 's3-punkte', 'aria-hidden': 'true' }, SCHRITTE.map((_, i) => el('span', { class: i <= Z.schritt ? 'an' : '' }))),
      el('h2', { text: s.titel }), el('p', { text: s.text }));
    if (s.figuren) guideKarte.append(el('div', { class: 's3-figuren', role: 'group', 'aria-label': 'Figur wählen' }, FIGUREN.map((f) => el('button', { type: 'button', 'aria-pressed': String(Z.figurWahl === f.id), onclick: () => { Z.figurWahl = f.id; if (o.figurWaehlen) o.figurWaehlen(f.id); guideZeichnen(); if (o.ansagen) o.ansagen(f.name + ' gewählt.'); } },
      el('img', { src: basis + f.bild, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() }), f.name))));
    guideKarte.append(el('div', { class: 's3-aktionen' },
      Z.schritt > 0 ? el('button', { class: 'knopf zweit', type: 'button', onclick: () => schritt(Z.schritt - 1), text: 'Zurück' }) : null,
      s.ende ? (eigenerAnalyseKnopf()) : el('button', { class: 'knopf haupt', type: 'button', onclick: () => schritt(Z.schritt + 1), text: 'Weiter' })));
  }
  function schritt(i) { Z.schritt = klemme(i, 0, SCHRITTE.length - 1); guideZeichnen(); if (W) W.guideSchritt(Z.schritt); eigenKnopf(); wecken(); }
  guideZeichnen();

  /* ---------- Körperfett ---------- */
  const wertFeld = (was, lies, setze, minF, maxF) => {
    const out = el('output', { 'aria-live': 'polite' }), minus = el('button', { type: 'button', 'aria-label': was + ' weniger' }, '−'), plus = el('button', { type: 'button', 'aria-label': was + ' mehr' }, '+');
    const neu = () => { out.textContent = lies() + ' %'; minus.disabled = lies() <= minF(); plus.disabled = lies() >= maxF(); };
    minus.onclick = () => { setze(lies() - 1); alle(); }; plus.onclick = () => { setze(lies() + 1); alle(); };
    return { el: el('div', { class: 's3-wert' }, el('b', { text: was }), el('div', null, minus, out, plus)), neu };
  };
  const fJetzt = wertFeld('Jetzt', () => Z.fett.jetzt, (v) => { Z.fett.jetzt = klemme(v, FETT.min + 1, FETT.max); if (Z.fett.ziel >= Z.fett.jetzt) Z.fett.ziel = Z.fett.jetzt - 1; }, () => FETT.min + 1, () => FETT.max);
  const fZiel = wertFeld('Ziel', () => Z.fett.ziel, (v) => { Z.fett.ziel = klemme(v, FETT.min, Z.fett.jetzt - 1); }, () => FETT.min, () => Z.fett.jetzt - 1);
  function alle() { fJetzt.neu(); fZiel.neu(); markeL.textContent = 'Jetzt ' + Z.fett.jetzt + ' %'; markeR.textContent = 'Ziel ' + Z.fett.ziel + ' %'; if (W) W.fettWerte(Z.fett); wecken(); }
  fettKarte.append(el('h2', { text: 'Dein Ziel in 3D.' }),
    el('p', { text: 'Links dein Körperfett jetzt, rechts dein Ziel. Zieh die Linie zur Seite.' }),
    el('div', { class: 's3-werte' }, fJetzt.el, fZiel.el),
    el('p', { class: 's3-klein', text: 'Ein Beispiel mit der 3D-Figur: gleiche Muskeln, weniger Fett. Keine Vorhersage, wie schnell es geht. Das besprechen wir zusammen. Werte unter ' + FETT.min + ' % zeigt die App nicht.' }));
  alle();
  // Trennlinie ziehen (Finger, Maus, Pfeiltasten)
  const griffSetzen = (teil) => { Z.fett.teil = klemme(teil, 0.08, 0.92); griff.style.left = (Z.fett.teil * 100) + '%'; griff.setAttribute('aria-valuenow', String(Math.round(Z.fett.teil * 100))); wecken(); };
  griffSetzen(0.5);
  griff.addEventListener('pointerdown', (e) => { griff.setPointerCapture(e.pointerId); const zieh = (ev) => { const r = buehne.getBoundingClientRect(); griffSetzen((ev.clientX - r.left) / r.width); }; zieh(e);
    const los = () => { griff.removeEventListener('pointermove', zieh); griff.removeEventListener('pointerup', los); griff.removeEventListener('pointercancel', los); };
    griff.addEventListener('pointermove', zieh); griff.addEventListener('pointerup', los); griff.addEventListener('pointercancel', los); });
  griff.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { griffSetzen(Z.fett.teil - 0.05); e.preventDefault(); } if (e.key === 'ArrowRight') { griffSetzen(Z.fett.teil + 0.05); e.preventDefault(); } });

  /* ---------- Gym-Konzept ---------- */
  // Konzeptbilder: passend zur Stimmung zuerst (dunkel: Nacht, hell: Abendsonne). Groß im Dialog, Pfeile blättern, Esc oder Schließen
  const bilder = KONZEPT.slice().sort((a, b) => (a.nacht === seiteHell) - (b.nacht === seiteHell)), bildUrl = (b) => basis + 'start/konzept-' + b.n + '.jpg';
  let grossI = 0;
  const grossBild = el('img', { alt: '', decoding: 'async', width: '830', height: '465' }), grossText = el('p', {});
  const gross = el('dialog', { class: 's3-gross', 'aria-label': 'Konzeptbild' });
  function grossZeigen(i) { grossI = (i + bilder.length) % bilder.length; const b = bilder[grossI]; grossBild.src = bildUrl(b); grossBild.alt = 'Konzept: ' + b.alt; grossText.textContent = b.alt + ' · ' + (grossI + 1) + ' von ' + bilder.length; }
  gross.append(grossBild,
    el('div', { class: 's3-gross-leiste' },
      el('button', { class: 'knopf zweit', type: 'button', 'aria-label': 'Bild davor', onclick: () => grossZeigen(grossI - 1), text: '‹' }), grossText,
      el('button', { class: 'knopf zweit', type: 'button', 'aria-label': 'Nächstes Bild', onclick: () => grossZeigen(grossI + 1), text: '›' })),
    el('button', { class: 'knopf haupt', type: 'button', onclick: () => gross.close(), text: 'Schließen' }));
  gross.addEventListener('click', (e) => { if (e.target === gross) gross.close(); });   // Tipp neben das Bild schließt
  halter.append(gross);
  const bilderLeiste = () => el('div', { class: 's3-bilder', 'aria-label': 'Konzeptbilder' }, bilder.map((b, i) => el('button', { class: 's3-bild', type: 'button', 'aria-label': 'Konzept: ' + b.alt + ', groß zeigen', onclick: () => { grossZeigen(i); if (gross.showModal) gross.showModal(); else gross.setAttribute('open', ''); } },
    el('img', { src: bildUrl(b), alt: '', loading: 'lazy', decoding: 'async', width: '830', height: '465' }))));
  const markenEl = BEREICHE.map((b, i) => el('button', { class: 's3-marke', type: 'button', 'aria-label': (i + 1) + '. ' + b.name, onclick: () => bereich(i) }, String(i + 1), el('span', { text: b.name })));
  marken.append(...markenEl);
  function gymZeichnen() {
    gymKarte.replaceChildren();
    const ins = o.gymZeigen ? el('button', { class: 'knopf zweit', type: 'button', onclick: () => o.gymZeigen(), text: 'Ins Gym' }) : null;
    if (Z.bereich < 0) {
      gymKarte.append(el('h2', { text: 'So ist das Gym aufgebaut.' }),
        el('p', { text: BEREICHE.length + ' Bereiche, eine Halle. Tipp auf eine Nummer oder starte den Rundflug.' }),
        el('div', { class: 's3-aktionen' }, el('button', { class: 'knopf haupt', type: 'button', onclick: () => bereich(0), text: 'Rundflug starten' }), ins),
        el('p', { class: 's3-bilder-titel', text: 'Konzeptbilder: So stelle ich mir das DK Studio am Meer vor.' }), bilderLeiste());
    } else {
      const b = BEREICHE[Z.bereich];
      gymKarte.append(el('p', { class: 's3-schritt', text: (Z.bereich + 1) + ' von ' + BEREICHE.length }), el('h2', { text: b.name }), el('p', { text: b.text }),
        el('div', { class: 's3-aktionen' },
          el('button', { class: 'knopf zweit', type: 'button', onclick: () => bereich(Z.bereich - 1), text: Z.bereich === 0 ? 'Überblick' : 'Zurück' }),
          Z.bereich < BEREICHE.length - 1 ? el('button', { class: 'knopf haupt', type: 'button', onclick: () => bereich(Z.bereich + 1), text: 'Weiter' }) : ins));
    }
    markenEl.forEach((m, i) => m.classList.toggle('an', i === Z.bereich));
  }
  function bereich(i) { Z.bereich = klemme(i, -1, BEREICHE.length - 1); gymZeichnen(); if (W && Z.kapitel === 4) W.kameraZu(Z.bereich < 0 ? KAMERA.gym : BEREICHE[Z.bereich], 1.4); wecken(); }
  gymZeichnen();

  /* ---------- Welches Kapitel ist dran? ---------- */
  // Blättern (Devin 10.12.2026: „dass man nicht mitten in der Transformation stehen bleiben kann … einfach reinfliegt“): Im 3D-Teil rollt nichts mehr mit dem Finger.
  // Ab 24 px Wischen steht die Richtung fest: Die Seite fährt in einem Zug weiter (0,7 s) und der Flug startet sofort, auch wenn der Finger liegen bleibt.
  // Mausrad und Trackpad: eine Geste = eine Seite. Nach der letzten Seite fährt die Startseite darunter in den Blick; von dort holt ein Wisch nach unten den 3D-Teil ganz zurück.
  // Während eine Seite fährt, wartet höchstens ein weiterer Schritt (schnell zweimal wischen = zwei Seiten). Vorher (bis 10.12.): CSS scroll-snap, dabei rollten die Karten mit dem Finger.
  const BLAETTERN_MS = 700;
  const sanft = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  let anim = null, vormerk = 0, rastUhr = 0, randUhr = 0, fingerDa = false, tz = null;
  const rad = { summe: 0, zuletzt: -1e9, genutzt: false, betrag: 0, richtung: 0 };
  const seitenDa = () => kapitel.map((k, i) => (k.hidden ? -1 : i)).filter((i) => i >= 0);
  const startOben = () => parseFloat(halter.style.getPropertyValue('--s3-start')) || 0;
  const versatz = () => halter.getBoundingClientRect().top - startOben();   // 0 = der 3D-Teil steht an seinem Platz; negativ = die Seite ist weiter unten
  function naechsteSeite() {
    const pos = halter.scrollTop; let beste = 0, abst = Infinity;
    seitenDa().forEach((i) => { const d = Math.abs(kapitelOben(kapitel[i]) - pos); if (d < abst) { abst = d; beste = i; } });
    return beste;
  }
  const aktuelleSeite = () => (anim ? anim.i : Z.kapitel >= 0 ? Z.kapitel : naechsteSeite());
  // Zu hohe Seite (sehr kurzer Bildschirm, Handy quer, starker Zoom): Die Karte ragt unten heraus. Dann fährt ein Wisch erst ihr Ende ins Bild, der nächste blättert weiter.
  // Bis 16 px Überstand ist nur der Rand unter der Karte betroffen (Abstand unten mindestens 18 px): kein eigener Schritt. (Ergänzt 10.12.2026: iPhone SE 1, Handy quer, Zoom 200 %)
  const ueberstand = (k) => { const u = k.offsetHeight - halter.clientHeight; return u > 16 ? u : 0; };
  const inSeite = (i) => { const k = kapitel[i], o = kapitelOben(k), p = halter.scrollTop; return p >= o - 2 && p <= o + ueberstand(k) + 2; };
  function innenZiel(i, r) {   // wohin der nächste Schritt innerhalb der Seite i fährt; null = die Seite ist in dieser Richtung ganz durch
    const k = kapitel[i]; if (!k || k.hidden) return null;
    const u = ueberstand(k); if (!u) return null;
    const o = kapitelOben(k), p = halter.scrollTop, schritt = Math.round(halter.clientHeight * 0.8);
    if (r > 0 && p < o + u - 2) return Math.min(o + u, p + schritt);
    if (r < 0 && p > o + 2) return Math.max(o, p - schritt);
    return null;
  }
  function rollen(i, nach = kapitelOben(kapitel[i])) {   // die Karten in einem Zug zur Seite i fahren (eigene Bewegung, kein Browser-Rollen: nichts kann sie anhalten)
    if (anim) cancelAnimationFrame(anim.raf);
    const von = halter.scrollTop;
    if (still || Math.abs(nach - von) < 2) { anim = null; halter.scrollTop = nach; rollEnde(); return; }
    anim = { i, von, nach, t0: performance.now(), raf: 0 };
    const lauf = (jetzt) => {
      if (!anim || Z.aus) return;
      const t = klemme((jetzt - anim.t0) / BLAETTERN_MS, 0, 1);
      halter.scrollTop = anim.von + (anim.nach - anim.von) * sanft(t);
      if (t < 1) anim.raf = requestAnimationFrame(lauf); else { anim = null; rollEnde(); }
    };
    anim.raf = requestAnimationFrame(lauf);
  }
  function rollEnde() { eigenKnopf(); const r = vormerk; vormerk = 0; if (r) blaettern(r); }
  function geheZu(i) {
    const k = kapitel[i]; if (!k || k.hidden || Z.aus) return;
    if (i !== Z.kapitel) kapitelWechsel(i);
    seiteHolen(); rollen(i);
  }
  const anDenPlatz = () => window.scrollTo({ top: Math.max(0, window.scrollY + versatz()), behavior: still ? 'auto' : 'smooth' });
  const verlassen = () => window.scrollTo({ top: Math.max(0, window.scrollY + halter.getBoundingClientRect().bottom - startOben()), behavior: still ? 'auto' : 'smooth' });
  function blaettern(r) {   // r = 1 weiter, −1 zurück
    if (Z.aus || !r) return;
    if (anim) { vormerk = r; return; }
    const v = versatz(), da = seitenDa(), hier = aktuelleSeite(), n = da.indexOf(hier) + r, innen = innenZiel(hier, r);
    if (davor() && (v > 4 ? true : r < 0 && n < 0 && innen === null && v > -4)) { if (r > 0) anDenPlatz(); else window.scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); return; }   // B20 vor seinem Platz: ein Wisch weiter holt ihn hin, ein Wisch zurück führt zu den Karten
    if (Math.abs(v) > 4) {   // der 3D-Teil steht nicht an seinem Platz (die Startseite darunter ist im Blick)
      if (r < 0) { const h = naechsteSeite(); if (Math.abs(halter.scrollTop - kapitelOben(kapitel[h])) > 2) halter.scrollTop = kapitelOben(kapitel[h]); if (h !== Z.kapitel) kapitelWechsel(h); anDenPlatz(); return; }
      if (v < -halter.clientHeight * 0.3 || (n >= da.length && innen === null)) { verlassen(); return; }
      if (innen !== null) anDenPlatz();
    }
    if (innen !== null) { rollen(hier, innen); return; }   // erst der Rest der zu hohen Karte
    if (n < 0) return;
    if (n >= da.length) { verlassen(); return; }
    geheZu(da[n]);
  }
  // Finger: nur die Richtung zählt. Zur Seite gewischt (Tafeln drehen, Bilderleiste) bleibt es beim Browser und bei der 3D-Welt.
  const tippAn = (e) => { fingerDa = true; const t = e.touches[0]; tz = e.touches.length === 1 && t ? { x: t.clientX, y: t.clientY, t: performance.now(), fertig: false, quer: false } : null; };
  const tippZug = (e) => {
    if (!tz || e.touches.length !== 1 || tz.quer) return;
    const t = e.touches[0], dx = t.clientX - tz.x, dy = t.clientY - tz.y;
    if (!tz.fertig) {
      if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.2) { tz.quer = true; return; }
      if (Math.abs(dy) > 24) { tz.fertig = true; blaettern(dy < 0 ? 1 : -1); }
    }
    if (e.cancelable && Math.abs(dy) >= Math.abs(dx)) e.preventDefault();
  };
  const tippAus = (e) => {
    const t = e.changedTouches && e.changedTouches[0];
    if (tz && t && !tz.fertig && !tz.quer) { const dx = t.clientX - tz.x, dy = t.clientY - tz.y; if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 1.2 && performance.now() - tz.t < 320) blaettern(dy < 0 ? 1 : -1); }   // kurzer schneller Schnipser
    tz = null;
  };
  // Am Rand zur Startseite: Bleibt die Seite stehen, während der 3D-Teil noch mehr als halb zu sehen ist, rückt er ganz an seinen Platz
  function randPruefen() {
    if (Z.aus || anim || fingerDa) return;
    const v = versatz(); if (v < -4 && v > -halter.clientHeight * 0.5) anDenPlatz();
  }
  const fingerAn = () => { fingerDa = true; }, fingerAus = (e) => { fingerDa = !!(e.touches && e.touches.length); if (!fingerDa) { clearTimeout(randUhr); randUhr = setTimeout(randPruefen, 220); } };
  // Mausrad und Trackpad: eine Geste = eine Seite. Der Nachlauf des Trackpads gehört zur Geste: Er wird immer schwächer, auch wenn der Browser ihn mit Lücken liefert.
  // Der Nachlauf nimmt ab; seine letzten, gerundeten Werte (5, 5, 4, 4 …) zählen nie als neue Geste, auch wenn sie mit Lücken kommen (gemessen 10.12.2026, während die Figur lädt).
  // Eine Pause, in der die Seite selbst stand (Figur wird geladen, kein Bild gezeichnet), ist keine Pause der Hand: Der Nachlauf kommt danach mit gleichen, gerundeten Werten
  // und zählte sonst als neue Geste (zwei Seiten statt einer, gemessen 10.12.2026). radPuls merkt sich, wann zuletzt ein Bild kam, solange das Rad benutzt wird.
  let radBild = 0, radPulsAn = false;
  const radPuls = (t) => { radBild = t; if (!Z.aus && performance.now() - rad.zuletzt < 1500) requestAnimationFrame(radPuls); else { radPulsAn = false; radBild = 0; } };
  const beiRad = (e) => {
    if (Z.aus || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;   // Strg + Rad und Zwei-Finger-Zoom bleiben beim Browser
    const jetzt = e.timeStamp || performance.now(), d = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? halter.clientHeight : 1), b = Math.abs(d), pause = jetzt - rad.zuletzt;
    const gestockt = radBild > 0 && performance.now() - radBild > 150;   // seit über 0,15 s kein Bild: die Seite stand
    // Neue Geste: nach 1,2 s Ruhe immer; nach 0,6 s, wenn der Ausschlag nicht kleiner wird oder der Nachlauf schon ausgelaufen war; nach 0,22 s bei kräftigem, nicht kleinerem Ausschlag oder
    // Richtungswechsel (ein Nachlauf kehrt nie um). Mitten im Nachlauf kam im Test ein Ereignis erst nach 0,63 s, kleiner als das vorige: das ist keine neue Geste.
    const neu = !gestockt && (pause > 1200 || (pause > 600 && (b >= rad.betrag || rad.betrag < 10)) || (pause > 220 && b >= 10 && (b >= rad.betrag || Math.sign(d) !== rad.richtung)));
    if (neu) { rad.summe = 0; rad.genutzt = false; }
    rad.zuletzt = jetzt; rad.betrag = b; if (d) rad.richtung = Math.sign(d);
    if (!radPulsAn) { radPulsAn = true; radBild = performance.now(); requestAnimationFrame(radPuls); }
    e.preventDefault();
    if (rad.genutzt) return;
    rad.summe += d;
    if (Math.abs(rad.summe) < 40) return;
    rad.genutzt = true; blaettern(rad.summe > 0 ? 1 : -1);
  };
  // Fremdes Rollen im 3D-Teil (Fokus mit der Tab-Taste, Sprungmarke, wiederhergestellter Stand): danach auf die nächste ganze Seite
  const beiHalterRoll = () => {
    if (anim || Z.aus) return;
    clearTimeout(rastUhr);
    rastUhr = setTimeout(() => { if (anim || Z.aus) return; const h = naechsteSeite(); if (h !== Z.kapitel || !inSeite(h)) geheZu(h); }, 120);
  };
  // Tastatur: Bild-ab, Pfeil und Leertaste blättern die 3D-Seiten, solange der 3D-Teil an seinem Platz steht; auf der ersten und letzten Seite rollt die Seite wie gewohnt
  const beiTaste = (e) => {
    if (!rast || Z.aus || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const z = e.target, tag = (z && z.tagName) || '', knopf = tag === 'BUTTON' || tag === 'A';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (z && z.isContentEditable) || (z && z.getAttribute && z.getAttribute('role') === 'slider')) return;
    const vor = e.key === 'PageDown' || e.key === 'ArrowDown' || (e.key === ' ' && !e.shiftKey && !knopf), zurueck = e.key === 'PageUp' || e.key === 'ArrowUp' || (e.key === ' ' && e.shiftKey && !knopf);
    if (!vor && !zurueck) return;
    if (Math.abs(versatz()) > buehne.clientHeight * 0.3) return;   // der 3D-Teil ist nicht im Blick
    const da = seitenDa(), hier = aktuelleSeite(), n = da.indexOf(hier) + (vor ? 1 : -1);
    if ((n < 0 || n >= da.length) && innenZiel(hier, vor ? 1 : -1) === null) return;
    e.preventDefault(); blaettern(vor ? 1 : -1);
  };
  function kapitelPruefen() {
    scrollRaf = 0;
    if (Z.aus) return;
    if (rast) {   // hier nur noch: erstes Kapitel festlegen, Knopf-Leiste, Rand zur Startseite (das Blättern selbst steuert blaettern)
      if (Z.kapitel < 0 && !anim) { const h = naechsteSeite(); if (Math.abs(halter.scrollTop - kapitelOben(kapitel[h])) > 2) halter.scrollTop = kapitelOben(kapitel[h]); kapitelWechsel(h); }
      eigenKnopf(); clearTimeout(randUhr); randUhr = setTimeout(randPruefen, 220);
      return;
    }
    const vh = buehne.clientHeight || window.innerHeight, oben = halter.getBoundingClientRect().top;
    let k = 0;
    kapitel.forEach((kap, i) => { if (!kap.hidden && kap.getBoundingClientRect().top < vh * 0.55) k = i; });
    if (k === 0 && window.scrollY - Math.max(0, oben + window.scrollY - vh * 0.25) > 40) k = 1;   // Drohnenflug schon beim ersten Wischen (nicht erst, wenn die nächste Karte halb oben ist)
    if (k !== Z.kapitel) kapitelWechsel(k);
    eigenKnopf();
  }
  let weich = 0;   // Devins Verläufe (15.12.2026): solange das Logo steht, läuft die Unterkante beim Wegwischen weich aus (--s3-rand in start3d.css); in Ruhe steht der volle Verlauf da
  const randWeich = () => { if (!buehne.classList.contains('k0')) return; const u = Math.max(0, Math.min(96, Math.round(window.innerHeight - buehne.getBoundingClientRect().bottom))); if (u !== weich) { weich = u; buehne.style.setProperty('--s3-rand', u + 'px'); } };
  const beiScroll = () => { if (!scrollRaf) scrollRaf = requestAnimationFrame(() => { randWeich(); kapitelPruefen(); }); };
  window.addEventListener('scroll', beiScroll, { passive: true });
  if (rast) {
    window.addEventListener('keydown', beiTaste); halter.addEventListener('scroll', beiHalterRoll, { passive: true }); halter.addEventListener('wheel', beiRad, { passive: false });
    halter.addEventListener('touchstart', tippAn, { passive: true }); halter.addEventListener('touchmove', tippZug, { passive: false }); halter.addEventListener('touchend', tippAus, { passive: true }); halter.addEventListener('touchcancel', tippAus, { passive: true });
    window.addEventListener('touchstart', fingerAn, { passive: true }); window.addEventListener('touchend', fingerAus, { passive: true }); window.addEventListener('touchcancel', fingerAus, { passive: true });
  }
  function eigenKnopf() {
    const vh = window.innerHeight, da = !Z.ruhe && !Z.aus && [...halter.querySelectorAll('[data-s3-analyse]')].some((b) => { const r = b.getBoundingClientRect(); return r.height > 0 && r.bottom > 60 && r.top < vh - 20; });
    if (document.documentElement.classList.contains('s3-eigenknopf') !== da) document.documentElement.classList.toggle('s3-eigenknopf', da);
  }
  function kapitelWechsel(k) {
    const alt = Z.kapitel; Z.kapitel = k;
    const name = kapitel[k].dataset.k;
    buehne.classList.toggle('fett', name === 'fett'); buehne.classList.toggle('gym', name === 'gym'); buehne.classList.toggle('k0', name === 'drohne');
    pfeilL.hidden = pfeilR.hidden = name !== 'studio' || !W;
    eigenKnopf();
    if (k >= 2) figurVorladen(); else if (k === 1 && !figurLaden) { if (W) figurVorabHolen(); nachLandung(); }   // ohne geladenes 3D (Datensparen) nichts vorab holen
    if (!W) return;
    W.groesse(buehne.clientWidth, buehne.clientHeight, kartenHoehe(), kopfOben());   // Reparatur 09.12.2026 (Nr. 10 und 18): Bildausschnitt für die Karte DIESES Kapitels (vorher galt die Karte vom Laden)
    if (name === 'drohne') W.kameraZu(KAMERA.drohne, alt === 1 ? 2.8 : 1.6, alt === 1 ? FLUG_ZURUECK : null);
    else if (name === 'studio') W.kameraZu(KAMERA.studio, alt <= 0 ? 3.4 : 1.3, alt <= 0 ? FLUG : null);   // Anflug durch die Glastür
    else if (name === 'guide') W.kameraZu(KAMERA.guide, 1.3);
    else if (name === 'fett') W.kameraZu(KAMERA.fett, 1.2);
    else if (name === 'gym') W.kameraZu(Z.bereich < 0 ? KAMERA.gym : BEREICHE[Z.bereich], 1.5);
    W.kapitel(name); W.logoZeigen(name === 'drohne');
    wecken();
  }

  /* ---------- Laden ---------- */
  let figurLaden = null;
  function figurVorladen() {
    if (figurLaden || !W) return;
    figurLaden = W.figurLaden(o.koerperUrl || basis + 'koerper.bin', basis).then(() => { W.guideSchritt(Z.schritt); W.fettWerte(Z.fett); wecken(); figurWaermen(); }).catch(() => { figurLaden = null; });
  }
  // Schon beim ersten Wisch die Dateien der Figur aus dem Netz holen (nur holen, nichts rechnen: der Flug bleibt flüssig). Nach der Landung liegt dann alles bereit.
  let vorabGeholt = false;
  function figurVorabHolen() {
    if (vorabGeholt || figurLaden || Z.aus) return;
    vorabGeholt = true;
    try {
      ['figur.js', 'figur-modell.js', 'einleitung.js', 'charakter/koerperform.js', 'charakter/kleidung.js'].forEach((d) => document.head.appendChild(el('link', { rel: 'modulepreload', href: basis + d })));
      fetch(o.koerperUrl || basis + 'koerper.bin').catch(() => {});
    } catch (e) { /* dann eben nach der Landung */ }
  }
  async function laden() {
    if (Z.aus) return;
    lade.textContent = 'Das Gym lädt …';
    try {
      const THREE = await import('three');
      if (Z.aus) return;
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.setSize(buehne.clientWidth, buehne.clientHeight, false); canvas.style.height = buehne.clientHeight + 'px';
      if (Z.kapitel <= 0) {   // erster Bildschirm: das Logo zuerst
        L = logoBauen(THREE, renderer, Object.assign(logoArt(THREE), { still }));
        logoStellen(); renderer.toneMappingExposure = L.belichtung; L.blende(1); renderer.render(L.szene, L.kamera);
        buehne.classList.add('bereit');
        await new Promise((r) => setTimeout(r, 60));   // ein Bild Luft, dann die Halle bauen
        if (Z.aus) { L.weg(); renderer.dispose(); return; }
      }
      W = baueWelt(THREE, canvas, welt, still, { renderer, logo: L, sparen });
    } catch (e) { lade.textContent = ''; return; }   // ohne WebGL: das Bild bleibt, alle Karten gehen
    lade.textContent = '';
    W.groesse(buehne.clientWidth, buehne.clientHeight, kartenHoehe(), kopfOben()); logoStellen();
    W.tafelnZiel(Z.tafel, true); W.fettWerte(Z.fett);
    Z.kapitel = -1; kapitelPruefen();
    if (Z.kapitel <= 0) W.kameraZu(KAMERA.drohne, 0);
    W.zeichne();
    requestAnimationFrame(() => buehne.classList.add('bereit'));
    W.beiTafel = (i) => { if (i === Z.tafel) oeffne(i); else tafelWahl(i); };
    W.beiWisch = (r) => tafelWahl(Z.tafel + r);
    W.istTafelKapitel = () => Z.kapitel === 1;
    W.fettTeil = () => Z.fett.teil;
    W.istFett = () => kapitel[Z.kapitel] && kapitel[Z.kapitel].dataset.k === 'fett' && !k4.hidden;
    W.markenSetzen = (punkte) => { punkte.forEach((p, i) => { const m = markenEl[i]; m.classList.toggle('sichtbar', !!p); if (p) m.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)'; }); };
    pfeilL.hidden = pfeilR.hidden = Z.kapitel !== 1;
    wecken();
    vorwaermenPlanen();
  }
  /* ---------- Vorwärmen (Rest-Fehler 09.12.2026) ---------- */
  // Solange das Logo steht: die Halle einmal unsichtbar vorzeichnen, sonst hängt der erste Drohnenflug (rund 0,6 s).
  // Die Figur (rund 0,9 MB, ihr erstes Bild kostet einmal rund 1,8 s) lädt auf Devins Wahl vom 09.12.2026 „Erst nach dem Wischen“
  // erst, wenn der erste Flug gelandet ist: Wer auf dem Logo bleibt, lädt sie nie. Wer sehr schnell zum Guide wischt, kann dort kurz warten.
  const leerlauf = (f, ms) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: ms }) : setTimeout(f, 200));
  let figurWarm = false, figurBilder = null;
  function figurWaermen(n = 0) {   // Schritt für Schritt, nur wenn kein Flug läuft (sonst alle 0,3 s neu versuchen). Danach erst wird die Person sichtbar (figurZeigen)
    if (figurWarm || Z.aus || !W) return;
    leerlauf(() => {
      if (figurWarm || Z.aus || !W) return;
      const fertig = () => { figurWarm = true; W.figurZeigen(); wecken(); };
      if (n > 200) { fertig(); return; }   // Notausgang: lieber ohne Vorwärmen zeigen als gar nicht
      if (!W.ruhig()) { setTimeout(() => figurWaermen(n + 1), 300); return; }
      if (!figurBilder) figurBilder = W.figurBilder();
      if (figurBilder.length) W.bildHoch(figurBilder.shift());
      else if (W.vorwaermen('figur')) { fertig(); return; }
      setTimeout(() => figurWaermen(n + 1), 60);
    }, 500);
  }
  function vorwaermenPlanen() {   // nur die Halle (gemessen 09.12.: Bau und Vorzeichnen zusammen 0,45–0,9 s Rechenzeit auf dem Logo, in ein bis zwei Stücken); die Figur erst nach der ersten Landung (nachLandung)
    if (Z.aus || !W) return;
    // Erst wenn die Programme im Hintergrund fertig übersetzt sind (sonst hinge das Logo dabei rund 2 s), spätestens nach 4 s
    let los = false; const vor = () => { if (los) return; los = true; if (!Z.aus && W) W.vorwaermen('halle'); };
    if (W.uebersetzt) { W.uebersetzt.then(vor); setTimeout(vor, 4000); } else vor();
  }
  let wartetLandung = false;
  function nachLandung() {   // Figur laden, sobald kein Flug mehr läuft (alle 0,2 s nachsehen); ohne Welt später über kapitelPruefen in laden()
    if (wartetLandung || figurLaden) return;
    wartetLandung = true;
    const pruefen = () => {
      if (Z.aus || figurLaden || Z.kapitel < 1) { wartetLandung = false; return; }   // zurück auf dem Logo: dort nie laden (kapitelWechsel(1) fragt neu)
      if (W && !W.ruhig()) { setTimeout(pruefen, 200); return; }
      wartetLandung = false; figurVorladen();
    };
    setTimeout(pruefen, still ? 0 : 200);
  }
  const kartenHoehe = () => { const k = kapitel[Math.max(0, Z.kapitel)]; const karte = k && k.querySelector('.s3-karte'); return karte && window.innerWidth < 900 ? karte.offsetHeight + (parseFloat(getComputedStyle(k).paddingBottom) || 18) : 0; };   // mit Rand unten (Platz für das Menü)
  if (sparen) {
    lade.textContent = '';
    k1.querySelector('.s3-aktionen').append(el('button', { class: 'knopf zweit', type: 'button', onclick: (e) => { e.currentTarget.remove(); laden(); }, text: '3D laden (rund 1 MB)' }));
  } else if ('requestIdleCallback' in window) requestIdleCallback(() => laden(), { timeout: 900 }); else setTimeout(laden, 300);

  /* ---------- Zeichnen nur bei Bedarf ---------- */
  function wecken() { if (!raf && W && !Z.aus && !Z.ruhe) { vorher = performance.now(); raf = requestAnimationFrame(schleife); } }
  function schleife(jetzt) {
    raf = 0;
    if (Z.aus || Z.ruhe || document.hidden || !W) return;
    const dt = Math.max(0, Math.min(0.1, (jetzt - vorher) / 1000)); vorher = jetzt;   // rAF-Zeit kann vor performance.now() liegen: nie rückwärts
    const weiter = W.schritt(dt);
    W.zeichne();
    if (weiter) raf = requestAnimationFrame(schleife);
  }
  const sicht = window.IntersectionObserver ? new IntersectionObserver((l) => { Z.ruhe = !l[l.length - 1].isIntersecting; document.documentElement.classList.toggle('s3-sicht', !Z.ruhe); eigenKnopf(); if (!Z.ruhe) wecken(); }) : null;
  if (sicht) sicht.observe(buehne);
  let groesseAlt = { b: 0, h: 0 };
  const neuGroesse = () => {
    const b = buehne.clientWidth, hh = buehne.clientHeight;
    const anPlatz = () => { if (rast && !anim && Z.kapitel >= 0 && kapitel[Z.kapitel]) halter.scrollTop = kapitelOben(kapitel[Z.kapitel]); };   // die Seite bleibt ganz im Bild
    if (b === groesseAlt.b && hh === groesseAlt.h) { anPlatz(); return; }   // wieder genau die alte Größe (nach „nur niedriger“)
    // Nur niedriger geworden, Breite gleich (Browser-Leiste eingeblendet): Das 3D-Bild bleibt genau so, oben fest, und wird unten nur abgeschnitten – nicht gestaucht
    // (vorher: bis 90 px gestaucht, darüber neu gebaut = Ruckeln und Sprung). Die Seite bleibt an ihrem Platz. Am Handy bis 30 %, sonst bis 90 px.
    if (groesseAlt.b && b === groesseAlt.b && hh < groesseAlt.h && groesseAlt.h - hh <= (fingerGeraet ? groesseAlt.h * 0.3 : 90)) { anPlatz(); return; }
    groesseAlt = { b, h: hh };
    const kopf = davor() && document.querySelector('header.kopf');   // B20 Basic-Plan: Die zwei Karten stehen davor, der Platz des 3D-Teils ist direkt unter dem Kopf der App
    halter.style.setProperty('--s3-start', Math.round(Math.max(0, Math.min(hh * 0.4, kopf ? kopf.getBoundingClientRect().bottom : halter.getBoundingClientRect().top + window.scrollY))) + 'px');
    logoStellen();
    if (W) { W.groesse(b, hh, kartenHoehe(), kopfOben()); wecken(); }
    if (rast && !anim && Z.kapitel >= 0 && kapitel[Z.kapitel]) halter.scrollTop = kapitelOben(kapitel[Z.kapitel]);   // Drehen oder neue Größe: die Seite bleibt ganz im Bild
  };
  const ro = window.ResizeObserver ? new ResizeObserver(neuGroesse) : null;
  if (ro) ro.observe(buehne); else window.addEventListener('resize', neuGroesse);
  const sichtbar = () => { if (!document.hidden) wecken(); };
  document.addEventListener('visibilitychange', sichtbar);

  return {
    el: halter,
    ruhe(r) { Z.ruhe = !!r; if (!r) wecken(); },
    weg() {
      Z.aus = true; cancelAnimationFrame(raf); cancelAnimationFrame(scrollRaf); document.documentElement.classList.remove('s3-sicht', 's3-eigenknopf');
      window.removeEventListener('scroll', beiScroll); window.removeEventListener('resize', hoeheFest); document.removeEventListener('visibilitychange', sichtbar); clearTimeout(rastUhr); clearTimeout(randUhr); if (anim) cancelAnimationFrame(anim.raf); anim = null;
      window.removeEventListener('keydown', beiTaste); halter.removeEventListener('scroll', beiHalterRoll); halter.removeEventListener('wheel', beiRad);
      halter.removeEventListener('touchstart', tippAn); halter.removeEventListener('touchmove', tippZug); halter.removeEventListener('touchend', tippAus); halter.removeEventListener('touchcancel', tippAus);
      window.removeEventListener('touchstart', fingerAn); window.removeEventListener('touchend', fingerAus); window.removeEventListener('touchcancel', fingerAus); halter.classList.remove('s3-rast');
      if (sicht) sicht.disconnect(); if (ro) ro.disconnect(); else window.removeEventListener('resize', neuGroesse);
      if (W) { W.entsorgen(); W = null; }
    }
  };
}

/* ================================================================ 3D-Welt ================================================================ */
function baueWelt(THREE, canvas, welt, still, vorher = {}) {
  const bauStart = performance.now();
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), VA = (a) => V(a[0], a[1], a[2]);
  const renderer = vorher.renderer || new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const L = vorher.logo || null;   // 3D-Logo: liegt über der Halle und blendet aus (logoAnteil 1 = nur Logo, 0 = nur Halle)
  let logoAnteil = L ? 1 : 0, logoZiel = logoAnteil;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; const hallenBelichtung = welt.nacht ? 1.25 : 0.95; renderer.toneMappingExposure = hallenBelichtung;
  const szene = new THREE.Scene();
  const kamera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
  const blick = V();
  const farbe = (c) => new THREE.Color(c);
  const akzent = farbe(welt.akzent), akzent2 = farbe(welt.akzent2);
  const mitte = { x: 0, z: (HALLE.zMin + HALLE.zMax) / 2 };

  // Stimmung (Devin 08.12.2026, seine Konzeptbilder): dunkel = blaue Stunde mit warmem Licht, hell = Abendsonne tief über dem Meer. Himmel als Kuppel, Horizont = Nebelfarbe
  const S = welt.nacht ? STIMMUNG.nacht : STIMMUNG.abend;
  szene.background = farbe(S.horizont);
  szene.fog = new THREE.Fog(farbe(S.horizont), 80, 380);
  const kuppel = himmelKuppel(THREE, S); szene.add(kuppel);
  const wolken = wolkenKuppel(THREE, welt.nacht, GRAFIK[welt.nacht ? 'nacht' : 'abend'].wolken); szene.add(wolken);
  // Draußen lebt es (Devin 09.12.2026: „der Hintergrund, wenn du aus dem Fenster rausguckst … soll auch ein bisschen animiert sein“). Eigener Zufall, damit die Pflanzen draußen an ihrem Platz bleiben
  let aussenSaat = 53, aussenZeit = 0; const azuf = () => { aussenSaat = (aussenSaat * 16807) % 2147483647; return aussenSaat / 2147483647; };
  const punkte = (orte, groesse, farbton, deckkraft) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(orte), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ color: farbton, size: groesse, sizeAttenuation: false, transparent: true, opacity: deckkraft, fog: false, depthWrite: false })); p.frustumCulled = false; szene.add(p); return p; };
  let sterne = null;
  if (welt.nacht) {   // feine Sterne hoch am Himmel, sie funkeln leicht; die Wolken ziehen davor
    const orte = []; for (let i = 0; i < 150; i++) { const az = azuf() * Math.PI * 2, el = (0.13 + 0.87 * Math.pow(azuf(), 0.8)) * Math.PI / 2 * 0.95; orte.push(Math.sin(az) * Math.cos(el) * 455, Math.sin(el) * 455, Math.cos(az) * Math.cos(el) * 455); }
    sterne = punkte(orte, 1.6, 0xdfe8ff, 0.8); sterne.renderOrder = -9.5;
  }   // Wolkenbänder wie auf Devins Nachtbild
  // Licht: Himmel und Boden, Abendsonne oder Mondlicht, warmes Licht vom Gebäude her; kein Schatten (das Handy soll flüssig bleiben)
  szene.add(new THREE.HemisphereLight(farbe(S.hemi[0]), farbe(S.hemi[1]), S.hemi[2]));
  const sonne = new THREE.DirectionalLight(farbe(S.richt[0]), S.richt[1]); sonne.position.set(...S.richt[2]); szene.add(sonne);
  const fuell = new THREE.DirectionalLight(farbe(S.warm), S.fuell); fuell.position.set(12, 10, -90); szene.add(fuell);
  // Zwei Lichter für die Haut der Figur (Kantenlicht in der Farbe der Welt, eins von vorn) – von Anfang an da, sie zielen auf den Platz der Figur.
  // Kamen sie erst mit der Figur dazu, musste der Grafikchip nach der Landung alle Programme der Halle neu übersetzen (gemessen 09.12.2026: rund 1,8 s Hänger),
  // und die Halle wurde in dem Moment heller
  const figurLicht = [[farbe(welt.akzent2).lerp(farbe('#ffffff'), 0.6), 0.9, [-3, 4, FIGUR_PLATZ.z - 4]], [farbe('#fff0e0'), 1.7, [2, 3, FIGUR_PLATZ.z + 6]]].map(([c, staerke, ort]) => {
    const l = new THREE.DirectionalLight(c, staerke); l.position.set(...ort); l.target.position.set(FIGUR_PLATZ.x, 0, FIGUR_PLATZ.z); szene.add(l, l.target); return l;
  });

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler();
  const lam = (c, o = {}) => new THREE.MeshLambertMaterial(Object.assign({ color: farbe(c) }, o));
  const glimm = farbe(S.warm).multiplyScalar(S.innen);   // innen leuchtet es warm (Lichtbänder an der Decke), ohne eigene Lampen
  const innen = (c, o = {}) => lam(c, Object.assign({ emissive: glimm }, o));
  const leucht = (c, o = {}) => new THREE.MeshBasicMaterial(Object.assign({ color: c instanceof THREE.Color ? c : farbe(c) }, o));
  const flach = (b, t, m, x, y, z, rotX = -Math.PI / 2) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(b, t), m); me.rotation.x = rotX; me.position.set(x, y, z); szene.add(me); return me; };
  const kiste = (b, h, t, m, x, y, z, ziel = szene) => { const me = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), m); me.position.set(x, y, z); ziel.add(me); return me; };
  const warmM = leucht(farbe(S.warm).multiplyScalar(1.6));   // LED-Streifen (heller als Weiß gerechnet: bleibt nach der Tonwert-Kurve leuchtend)
  const gesammelt = new Map();   // feste Kisten mit gleichem Stoff: ein Netz für alle (weniger Zeichenaufrufe auf dem Handy)
  const kistenNetz = (liste, m, ziel = szene) => { const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), m, liste.length); liste.forEach(([b, h, t, x, y, z], i) => { m4.compose(V(x, y, z), q.identity(), V(b, h, t)); im.setMatrixAt(i, m4); }); ziel.add(im); return im; };
  const kisteS = (b, h, t, m, x, y, z) => { if (!gesammelt.has(m)) gesammelt.set(m, []); gesammelt.get(m).push([b, h, t, x, y, z]); };
  // Grafik wie auf Devins Bildern (09.12.2026, „nicht billig, mit Glanz“): Glanz aus einer gerechneten Umgebung (Lichtbänder, Himmel hinter dem Glas, warmer Schein vom Eingang),
  // der Boden spiegelt die Halle, Glas spiegelt, Lichter haben einen Schein. Kein Bild und keine Datei zum Laden.
  const G = GRAFIK[welt.nacht ? 'nacht' : 'abend'];
  const umgebung = hallenUmgebung(THREE, renderer, S, welt.nacht);
  const std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c instanceof THREE.Color ? c : farbe(c), roughness: 0.6, metalness: 0, envMap: umgebung, envMapIntensity: G.umgebung }, o));
  const innenS = (c, o = {}) => std(c, Object.assign({ emissive: glimm }, o));
  const gold = std('#C9A35E', { metalness: 1, roughness: 0.3, emissive: farbe(S.warm).multiplyScalar(S.goldGlut), envMapIntensity: G.gold });   // gebürstetes Gold wie auf Devins Bildern
  const glasM = std(0x000000, { roughness: 0.03, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, envMapIntensity: G.glas });   // Glas: nur die Spiegelung kommt dazu (stärker, je flacher man schaut)
  glasM.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3( 0.0 );'); };   // ohne Glanzpunkt der Lampen (wäre ein weißer Fleck mitten im Glas)
  glasM.customProgramCacheKey = () => 'glas';
  // Spiegelnder Boden: die Szene einmal von unten gesehen (gespiegelte Kamera) in ein kleines Bild; der Boden mischt es dazu, je flacher der Blick, desto mehr.
  // Die Figur bleibt draußen (ihre Schattierer müssten sonst doppelt übersetzt werden: Hänger). Im Sparmodus und ohne WebGL 2 gibt es nur den Glanz aus der Umgebung.
  const spiegel = (vorher.sparen || !renderer.capabilities.isWebGL2) ? null : (() => {
    const rt = new THREE.WebGLRenderTarget(8, 8, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    return { rt, kam: new THREE.PerspectiveCamera(), U: { tSpiegel: { value: rt.texture }, spiegelMatrix: { value: new THREE.Matrix4() }, spiegelAn: { value: 1 } },
      ebene: new THREE.Plane(), cp: new THREE.Vector4(), qq: new THREE.Vector4(), hoch: V(0, 1, 0), richtung: V(), aus: [], mats: [], faktor: 0.5, stufe: 2, bereit: true };
  })();
  const spiegelnd = (m, staerke, f0) => {   // m: Stoff eines Bodens auf Höhe 0; staerke: wie hell das Spiegelbild, f0: Anteil beim Blick senkrecht von oben
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3( 0.0 );');   // kein breiter Glanzfleck der Lampen (der Boden glänzt über das Spiegelbild)
      if (!spiegel) return;
      Object.assign(sh.uniforms, spiegel.U, { spiegelStaerke: { value: staerke }, spiegelF0: { value: f0 } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 spiegelMatrix;\nvarying vec4 vSpiegel;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvSpiegel = spiegelMatrix * modelMatrix * vec4( transformed, 1.0 );');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tSpiegel;\nuniform float spiegelAn, spiegelStaerke, spiegelF0;\nvarying vec4 vSpiegel;')
        .replace('#include <opaque_fragment>', SPIEGEL_GLSL + '\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => (spiegel ? 'spiegel' : 'boden');
    if (!spiegel) m.envMapIntensity = 0.6; else spiegel.mats.push(m);   // ohne Spiegelbild: etwas Glanz aus der Umgebung
    return m;
  };
  const boden = (me) => { if (spiegel) spiegel.aus.push(me); return me; };   // spiegelnde Böden zeichnen sich nicht selbst ins Spiegelbild
  const fleck = zeichneTextur(THREE, 64, 64, (x, b, h) => { const g = x.createRadialGradient(b / 2, h / 2, 1, b / 2, h / 2, b / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, b, h); });
  const gestirn = S.sonne || (welt.nacht ? { richtung: [-0.1, 0.16, 1], farbe: '#DCE6FF', groesse: 9 } : null);   // nachts steht der Mond über dem Glitzerweg auf dem Wasser (Devin 09.12.2026: draußen soll es echt aussehen)
  let sonneG = null; const sonnenRichtung = gestirn ? V(...gestirn.richtung).normalize() : null;
  if (gestirn) {
    sonneG = new THREE.Group();
    for (const [s, o] of [[gestirn.groesse * 4, 0.32], [gestirn.groesse, 1]]) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: fleck, color: farbe(gestirn.farbe), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); sp.scale.setScalar(s); sonneG.add(sp); }
    szene.add(sonneG);
  }
  let saat = 11; const zuf = () => { saat = (saat * 16807) % 2147483647; return saat / 2147483647; };

  /* ----- draußen: Dünen und Strand, Meer, Platz und Weg zum Eingang, Pollerleuchten, Agaven, Gräser, Olivenbäume, Steine ----- */
  const H = HALLE, bx = (H.xMax - H.xMin), bz = (H.zMax - H.zMin), T0 = H.tuer, ol = H.oberlicht;
  const sandT = zeichneTextur(THREE, 256, 256, (x, b, h) => {   // Sand mit Körnung und flachen Wellen statt einer glatten Farbe
    x.fillStyle = S.duene; x.fillRect(0, 0, b, h);
    let s = 41; const z = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 700; i++) { x.fillStyle = z() < 0.5 ? 'rgba(255,255,255,' + (0.02 + z() * 0.04).toFixed(3) + ')' : 'rgba(0,0,0,' + (0.03 + z() * 0.07).toFixed(3) + ')'; const r = 1 + z() * 6; x.beginPath(); x.ellipse(z() * b, z() * h, r * 2.6, r, 0, 0, 6.3); x.fill(); }
  });
  sandT.wrapS = sandT.wrapT = THREE.RepeatWrapping; sandT.repeat.set(64, 64);
  flach(700, 700, lam(0xffffff, { map: sandT }), 0, -0.35, -60);
  // Zwei echte Lampen (ohne Schatten): warmes Licht auf Platz, Pflanzen und Dünen vor dem Eingang, und eine am Empfang
  const platzLicht = new THREE.PointLight(farbe(S.warm).lerp(farbe('#ffffff'), 0.4), G.platzLicht, 70, 2); platzLicht.position.set(0, 9, H.zMin - 11); szene.add(platzLicht);
  const empfangLicht = new THREE.PointLight(farbe(S.warm).lerp(farbe('#ffffff'), 0.55), G.empfangLicht, 40, 2); empfangLicht.position.set(2.5, 6, H.zMin + 6.5); szene.add(empfangLicht);
  flach(700, 30, lam(S.sand), 0, -0.3, H.zMax + H.terrasse + 15);
  const meerZ0 = H.zMax + H.terrasse + 28;
  const meer = zeichneTextur(THREE, 256, 512, (x, b, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, S.meer[0]); g.addColorStop(1, S.meer[1]); x.fillStyle = g; x.fillRect(0, 0, b, h);
    for (let i = 0; i < 70; i++) { const y = h * Math.pow(i / 70, 0.7), l = 20 + zuf() * 90; x.fillStyle = 'rgba(255,255,255,' + (0.05 + zuf() * 0.1) + ')'; x.fillRect(zuf() * b, y, l, 1 + (y < 60 ? 1 : 0)); }
  });
  meer.wrapS = THREE.RepeatWrapping; meer.repeat.set(5, 1);
  flach(900, 420, new THREE.MeshBasicMaterial({ map: meer, fog: true }), 0, -0.25, meerZ0 + 210);
  // Zwei Lagen feiner Wellenkämme ziehen langsam gegeneinander, so flimmert das Wasser bis zum Horizont
  const wellen = [[5, 0.0055], [8, -0.004]].map(([wdh, tempo]) => {
    const w = zeichneTextur(THREE, 256, 512, (x, b, h) => { x.clearRect(0, 0, b, h); for (let i = 0; i < 120; i++) { x.fillStyle = 'rgba(255,255,255,' + (0.1 + azuf() * 0.24).toFixed(3) + ')'; x.fillRect(azuf() * b, azuf() * h, 14 + azuf() * 70, 1); } });
    w.wrapS = THREE.RepeatWrapping; w.repeat.set(wdh, 1);
    flach(900, 420, new THREE.MeshBasicMaterial({ map: w, transparent: true, opacity: welt.nacht ? 0.5 : 0.7, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), 0, -0.245, meerZ0 + 210);
    return { w, tempo };
  });
  // Brandung: zwei Schaumlinien am Ufer kommen und gehen
  const brandung = [[1.4, 0.4, 1], [0.8, 3.4, 0.55]].map(([breit, z, stark]) => { const m = flach(900, breit, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: S.gischt * stark, depthWrite: false }), 0, -0.23, meerZ0 + z); m.userData = { z: meerZ0 + z, stark }; return m; });
  const glanz = [];
  if (S.glanz) {   // Glitzerweg der Abendsonne auf dem Wasser
    const glanzT = zeichneTextur(THREE, 64, 256, (x, b, h) => { for (let i = 0; i < 90; i++) { const y = zuf() * h, a = 0.15 + 0.85 * (1 - y / h); x.fillStyle = 'rgba(255,255,255,' + (a * (0.3 + zuf() * 0.7)).toFixed(3) + ')'; x.fillRect(b / 2 - (8 + zuf() * 22) * (0.3 + y / h), y, (16 + zuf() * 30) * (0.3 + y / h), 1.5); } });
    // zwei Lagen, die gegeneinander wandern und flimmern: der Glitzerweg von Sonne oder Mond
    for (const [breit, stark, y] of [[34, 1, -0.22], [22, 0.6, -0.215]]) { const g = glanzT.clone(); g.wrapT = THREE.RepeatWrapping; g.needsUpdate = true; if (stark < 1) g.offset.y = 0.37; const m = new THREE.MeshBasicMaterial({ map: g, color: farbe(S.glanz), transparent: true, opacity: stark, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); m.userData.stark = stark; const schraeg = gestirn ? gestirn.richtung[0] / gestirn.richtung[2] : 0; flach(breit, 360, m, schraeg * (meerZ0 + 202), y, meerZ0 + 182).rotation.z = Math.atan(schraeg); glanz.push(m); }   // der Glitzerweg zeigt auf Sonne oder Mond
  }
  const kap = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), lam(S.kap)); kap.scale.set(110, 24, 46); kap.position.set(-140, -6, 255); szene.add(kap);
  let kapLicht = null;
  if (welt.nacht) { const orte = []; for (let i = 0; i < 9; i++) { const th = (azuf() - 0.5) * 1.5, ph = 0.3 + azuf() * 0.42; orte.push(-140 + 113 * Math.cos(ph) * Math.sin(th), -6 + 24.6 * Math.sin(ph), 255 - 47.5 * Math.cos(ph) * Math.cos(th)); } kapLicht = punkte(orte, 2.2, 0xffd6a0, 0.9); }   // ein paar warme Lichter am Hang gegenüber   // Landzunge am Horizont
  // Holzterrasse vorn zum Meer
  const holzT = zeichneTextur(THREE, 256, 256, (x, b, h) => { x.fillStyle = H.holz; x.fillRect(0, 0, b, h); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,255,.05)'; x.fillRect(0, i * 16, b, 15); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, i * 16 + 15, b, 1); } });
  holzT.wrapS = holzT.wrapT = THREE.RepeatWrapping; holzT.repeat.set(10, 3);
  flach(bx + 2 * H.terrasse, H.terrasse, lam(0xffffff, { map: holzT }), 0, -0.02, H.zMax + H.terrasse / 2);
  // Platz vor dem Eingang und Weg aus großen Platten
  const platten = (a, b, fuge, seed) => zeichneTextur(THREE, 256, 256, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h);
    let s = seed; const z = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = 'rgba(255,255,255,' + (z() * 0.06).toFixed(3) + ')'; x.fillRect(i * 64, j * 64, 64, 64); }
    // Fugen: dunkel und mit wenig Deckkraft. Die Deckkraft sagt dem spiegelnden Boden, wo er matt ist (zu sehen ist sie nicht)
    for (let i = 0; i <= 4; i++) for (const [rx, ry, rw, rh] of [[i * 64 - 1.5, 0, 3, h], [0, i * 64 - 1.5, w, 3]]) { x.clearRect(rx, ry, rw, rh); x.fillStyle = fuge; x.fillRect(rx, ry, rw, rh); }
  });
  const plattenM = (rx, rz) => { const t = platten(S.platte, S.platte, 'rgba(8,9,11,.3)', 5); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, rz); return spiegelnd(std(0xffffff, { map: t, roughness: 0.7, envMapIntensity: 0.15 }), G.platz[0], G.platz[1]); };
  boden(flach(34, 6, plattenM(8.5, 1.5), 0, -0.01, H.zMin - 3));
  boden(flach(5.6, 28, plattenM(1.4, 7), 0, -0.01, H.zMin - 20));
  // Pollerleuchten links und rechts vom Weg, warmer Lichtfleck am Boden
  const poller = [[-13.6, H.zMin - 5], [-7.5, H.zMin - 5], [7.5, H.zMin - 5], [13.6, H.zMin - 5]];
  for (let k = 0; k < 6; k++) for (const sx of [-3.3, 3.3]) poller.push([sx, H.zMin - 8 - k * 4.4]);
  const pfosten = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.8, 0.2), lam(0x1b1c20), poller.length);
  const kopf = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.2, 0.15), warmM, poller.length);
  const schein = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: fleck, color: farbe(S.warm), transparent: true, opacity: S.schein, blending: THREE.AdditiveBlending, depthWrite: false }), poller.length);
  poller.forEach(([x, z], i) => { m4.makeTranslation(x, 0.4, z); pfosten.setMatrixAt(i, m4); m4.makeTranslation(x, 0.86, z); kopf.setMatrixAt(i, m4); m4.makeRotationX(-Math.PI / 2); m4.setPosition(x, 0.02, z); schein.setMatrixAt(i, m4); });
  szene.add(pfosten, kopf, schein);
  flach(150, 150, new THREE.MeshBasicMaterial({ map: fleck, color: farbe(S.warm), transparent: true, opacity: S.schein * 0.45, blending: THREE.AdditiveBlending, depthWrite: false }), 0, -0.33, mitte.z - 8);   // das Haus strahlt warm in die Dünen
  const lichtBoden = new THREE.MeshBasicMaterial({ map: fleck, color: farbe(S.warm), transparent: true, opacity: G.schein * 0.9, blending: THREE.AdditiveBlending, depthWrite: false });   // warmer Schein, den ein LED-Streifen auf den Boden wirft
  const lichtOrte = poller.map(([x, z]) => [x, 0.9, z]);   // weicher Schein um kleine Lampen: alle zusammen ein Netz aus Punkten
  // Beete: nicht im Haus, nicht auf Platz, Weg und Terrasse
  const frei = (x, z) => !((x > H.xMin - 1.4 && x < H.xMax + 1.4 && z > H.zMin - 1.4 && z < H.zMax + H.terrasse + 0.6) || (z < H.zMin && z > H.zMin - 6.4 && Math.abs(x) < 17.4) || (z < H.zMin && z > H.zMin - 35 && Math.abs(x) < 4.2));
  const orte = (n, x0, x1, z0, z1) => { const l = []; let v = 0; while (l.length < n && v++ < n * 40) { const x = x0 + zuf() * (x1 - x0), z = z0 + zuf() * (z1 - z0); if (frei(x, z)) l.push([x, z, zuf()]); } return l; };
  const beet = (n) => [...orte(n, -19, -4.4, H.zMin - 33, H.zMin - 6.6), ...orte(n, 4.4, 19, H.zMin - 33, H.zMin - 6.6), ...orte(n >> 1, -20, -15.2, H.zMin - 6, H.zMax + 9), ...orte(n >> 1, 15.2, 20, H.zMin - 6, H.zMax + 9), ...orte(n >> 1, -45, 45, H.zMin - 70, H.zMax + 12)];
  // Agaven: je 9 Blätter, schräg nach außen
  const agaven = beet(9), agave = new THREE.InstancedMesh(new THREE.ConeGeometry(0.11, 1, 4).translate(0, 0.5, 0), lam(S.agave), agaven.length * 9);
  agaven.forEach(([x, z, r], i) => { const s = 0.75 + r * 0.7; for (let k = 0; k < 9; k++) { q.setFromEuler(eu.set(0.35 + (k % 3) * 0.28, k * 0.698 + r * 3, 0, 'YXZ')); m4.compose(V(x, 0, z), q, V(s, s * (0.85 + (k % 3) * 0.12), s)); agave.setMatrixAt(i * 9 + k, m4); } });
  // Gräser: je 8 Halme
  const graeser = beet(16), halm = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 1, 3).translate(0, 0.5, 0), lam(S.gras), graeser.length * 8);
  graeser.forEach(([x, z, r], i) => { for (let k = 0; k < 8; k++) { q.setFromEuler(eu.set(0.12 + zuf() * 0.42, zuf() * 6.28, 0, 'YXZ')); const s = 0.6 + r * 0.6; m4.compose(V(x + (zuf() - 0.5) * 0.3, 0, z + (zuf() - 0.5) * 0.3), q, V(1, s, 1)); halm.setMatrixAt(i * 8 + k, m4); } });
  // Olivenbäume: Stamm und drei Kronen-Ballen
  const baeume = [...orte(4, -19, -5, H.zMin - 32, H.zMin - 8), ...orte(4, 5, 19, H.zMin - 32, H.zMin - 8), [-18.5, H.zMax + 4, 0.4], [18.5, H.zMax + 5, 0.7], [-17.5, H.zMin + 6, 0.2], [17.8, H.zMin + 14, 0.9]];
  const stamm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.2, 2, 6).translate(0, 1, 0), lam(S.stamm), baeume.length);
  const krone = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), lam(S.olive), baeume.length * 3);
  baeume.forEach(([x, z, r], i) => {
    const s = 0.85 + r * 0.5; q.setFromEuler(eu.set((r - 0.5) * 0.25, 0, (0.5 - r) * 0.2)); m4.compose(V(x, 0, z), q, V(s, s, s)); stamm.setMatrixAt(i, m4);
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + r * 4; q.identity(); m4.compose(V(x + Math.cos(a) * 0.7 * s, (2.1 + k * 0.25) * s, z + Math.sin(a) * 0.7 * s), q, V(1.25 * s, 0.75 * s, 1.15 * s)); krone.setMatrixAt(i * 3 + k, m4); }
  });
  // Steine
  const steineL = beet(3), stein = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.6, 0), lam(S.stein), steineL.length);
  steineL.forEach(([x, z, r], i) => { q.setFromEuler(eu.set(r * 3, r * 7, r * 5)); m4.compose(V(x, 0.05, z), q, V(0.7 + r, 0.45 + r * 0.4, 0.6 + zuf() * 0.8)); stein.setMatrixAt(i, m4); });
  szene.add(agave, halm, stamm, krone, stein);
  // Trockenmauer aus Natursteinen rechts am Weg
  const mauerT = zeichneTextur(THREE, 256, 64, (x, b, h) => { x.fillStyle = '#3c3a36'; x.fillRect(0, 0, b, h); for (let r = 0; r < 3; r++) { let px = -zuf() * 20; while (px < b) { const w = 18 + zuf() * 26, g = 120 + zuf() * 50; x.fillStyle = 'rgb(' + g + ',' + (g - 6) + ',' + (g - 14) + ')'; x.fillRect(px + 1.5, r * 21 + 1.5, w - 3, 18); px += w; } } });
  mauerT.wrapS = THREE.RepeatWrapping; mauerT.repeat.set(4, 1);
  kiste(0.7, 0.9, 12, lam(0xffffff, { map: mauerT }), 10.5, 0.45, H.zMin - 18);

  /* ----- Halle: dunkle Fliesen, Weg, Stationen ----- */
  const marmor = zeichneTextur(THREE, 512, 512, (x, b, h) => {
    const g = x.createLinearGradient(0, 0, b, h); g.addColorStop(0, H.boden.a); g.addColorStop(1, H.boden.b); x.fillStyle = g; x.fillRect(0, 0, b, h);
    let s = 7; const zf = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    x.lineCap = 'round';
    for (let i = 0; i < 15; i++) { x.strokeStyle = i % 3 ? 'rgba(232,236,244,' + (0.08 + zf() * 0.16).toFixed(2) + ')' : H.boden.ader; x.lineWidth = 0.5 + zf() * 1.7; x.beginPath(); let px = zf() * b, py = 0; x.moveTo(px, py); while (py < h) { px += (zf() - 0.5) * 70; py += 20 + zf() * 40; x.lineTo(px, py); } x.stroke(); }
  });
  marmor.wrapS = marmor.wrapT = THREE.RepeatWrapping;
  const fliesen = platten(S.boden[0], S.boden[1], 'rgba(6,7,9,.25)', 9); fliesen.wrapS = fliesen.wrapT = THREE.RepeatWrapping; fliesen.repeat.set(7, 12);
  boden(flach(bx, bz, spiegelnd(innenS(0xffffff, { map: fliesen, roughness: 0.7, envMapIntensity: 0.15 }), G.boden[0], G.boden[1]), 0, 0.01, mitte.z));   // polierte dunkle Fliesen: spiegeln Lichtbänder, Geräte und den Himmel hinter dem Glas
  // Weg in der Mitte mit leuchtender Kante, Kreise an den Stationen
  const wegM = leucht(akzent, { transparent: true, opacity: 0.09, depthWrite: false });
  flach(2.2, H.zMax - 2 - (-2 - (H.stationen - 1) * H.fach - 3), wegM, 0, 0.02, (H.zMax - 2 + (-2 - (H.stationen - 1) * H.fach - 3)) / 2);
  const kanteM = leucht(akzent2, { transparent: true, opacity: 0.75 });
  for (const sx of [-1.1, 1.1]) flach(0.05, H.zMax - 2 - (-2 - (H.stationen - 1) * H.fach - 3), kanteM, sx, 0.025, (H.zMax - 2 + (-2 - (H.stationen - 1) * H.fach - 3)) / 2);
  const bau = bausatz(THREE);
  const M = { rahmen: std(0x1a1b1f, { roughness: 0.38, metalness: 0.7 }), polster: std(0x101114, { roughness: 0.7, envMapIntensity: 0.45 }), metall: std(0xc3c9d2, { roughness: 0.22, metalness: 1 }), scheibe: std(0x0e0e11, { roughness: 0.35, metalness: 0.6 }), akzent: gold };   // schwarze Geräte mit Gold, mit Glanzlichtern
  const ringe = new THREE.InstancedMesh(new THREE.RingGeometry(1.9, 2.1, 48), leucht(akzent, { transparent: true, opacity: 0.85, depthWrite: false }), H.stationen);
  const teller = new THREE.InstancedMesh(new THREE.CircleGeometry(1.9, 40), leucht(0x000000, { transparent: true, opacity: 0.28, depthWrite: false }), H.stationen);
  for (let i = 0; i < H.stationen; i++) {
    const x = i % 2 === 0 ? -H.seiteX : H.seiteX, z = -2 - i * H.fach, w = i % 2 === 0 ? Math.PI / 2 - 0.38 : -Math.PI / 2 + 0.38;
    m4.makeRotationX(-Math.PI / 2); m4.setPosition(x, 0.022, z); ringe.setMatrixAt(i, m4); m4.setPosition(x, 0.018, z); teller.setMatrixAt(i, m4);
    geraet(bau, i, x, z, w);
  }
  szene.add(teller, ringe);
  // Mehr Geräte in Reihen wie auf Devins Bildern (nur Kulisse, ohne Leuchtring): [x, z, Art, Seite] – Seite 1 schaut nach rechts (+x), −1 nach links, 0 zum Eingang
  for (const [x, z, art, seite] of [[5, -2, 4, -1], [-5, -8, 0, 1], [5, -14, 2, -1], [-5, -20, 5, 1], [5, -26, 1, -1], [10.3, -16.5, 3, -1], [10.3, -10.5, 0, -1], [10.3, -4.5, 5, -1], [10.3, 1.5, 4, -1],
    [-10.6, -16, 2, 1], [-10.6, -22, 1, 1], [-10.6, -28, 3, 1], [-3.3, 3.5, 1, 0], [3.3, 3.5, 1, 0], [-8.4, 3.2, 4, 0], [8.4, 3.2, 0, 0]]) geraet(bau, art, x, z, seite ? seite * (Math.PI / 2 - 0.38) : Math.PI);
  bau.fertig(szene, M);

  /* ----- Wände innen (nur von innen sichtbar), Brüstung, Glas: vorn zum Meer, rechts vorn zum Strand, hinten die Glaswand mit Schiebetür ----- */
  // Wände: dunkle senkrechte Lamellen wie auf Devins Bildern, oben dunkler
  const lamellenT = zeichneTextur(THREE, 256, 128, (x, b, h) => {
    for (let i = 0; i < 16; i++) { const g = x.createLinearGradient(i * 16, 0, i * 16 + 13, 0); g.addColorStop(0, '#3a3c43'); g.addColorStop(0.2, '#292b31'); g.addColorStop(1, '#18191d'); x.fillStyle = g; x.fillRect(i * 16, 0, 13, h); x.fillStyle = '#060607'; x.fillRect(i * 16 + 13, 0, 3, h); }
    const v = x.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(0,0,0,.6)'); v.addColorStop(0.7, 'rgba(0,0,0,.12)'); v.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = v; x.fillRect(0, 0, b, h);
  });
  lamellenT.wrapS = THREE.RepeatWrapping;
  const wand = (b, t, x, y, z, ry) => { const tex = lamellenT.clone(); tex.repeat.set(Math.max(1, Math.round(b / 2.2)), 1); tex.needsUpdate = true; const me = new THREE.Mesh(new THREE.PlaneGeometry(b, t), innenS(0x9a9ea8, { map: tex, roughness: 0.78, envMapIntensity: 0.15 })); me.position.set(x, y, z); me.rotation.y = ry; szene.add(me); return me; };
  wand(bz, H.hoehe, H.xMin, H.hoehe / 2, mitte.z, Math.PI / 2);   // links, schaut nach +x
  wand(H.glasRechts - H.zMin, H.hoehe, H.xMax, H.hoehe / 2, (H.zMin + H.glasRechts) / 2, -Math.PI / 2);   // rechts hinten (Spinde, PR-Tür)
  wand(H.xMax - T0.glas, H.hoehe, (H.xMax + T0.glas) / 2, H.hoehe / 2, H.zMin, 0); wand(-T0.glas - H.xMin, H.hoehe, (H.xMin - T0.glas) / 2, H.hoehe / 2, H.zMin, 0);   // hinten neben der Glaswand
  const kantenM = lam(H.wand.kante), kY = H.hoehe + 0.22;
  kisteS(0.62, 0.5, bz + 0.9, kantenM, H.xMin - 0.14, kY, mitte.z); kisteS(0.62, 0.5, bz + 0.9, kantenM, H.xMax + 0.14, kY, mitte.z);
  kisteS(bx + 0.9, 0.5, 0.62, kantenM, 0, kY, H.zMin - 0.14); kisteS(bx + 0.9, 0.5, 0.62, kantenM, 0, kY, H.zMax + 0.14);
  const glas = new THREE.Mesh(new THREE.PlaneGeometry(bx, H.hoehe), glasM); glas.position.set(0, H.hoehe / 2, H.zMax); szene.add(glas);
  for (let i = 0; i <= 8; i++) kisteS(0.08, H.hoehe, 0.12, M.rahmen, H.xMin + i * bx / 8, H.hoehe / 2, H.zMax);
  kisteS(bx, 0.08, 0.12, M.rahmen, 0, 3.6, H.zMax);
  const gR = H.zMax - H.glasRechts, glasR = new THREE.Mesh(new THREE.PlaneGeometry(gR, H.hoehe), glasM); glasR.rotation.y = -Math.PI / 2; glasR.position.set(H.xMax, H.hoehe / 2, H.glasRechts + gR / 2); szene.add(glasR);
  for (let i = 0; i <= 8; i++) kisteS(0.12, H.hoehe, 0.08, M.rahmen, H.xMax, H.hoehe / 2, H.glasRechts + i * gR / 8);
  kisteS(0.12, 0.08, gR, M.rahmen, H.xMax, 3.6, H.glasRechts + gR / 2);
  const tb = T0.b / 2, scheibe = (b, h, x, y) => { const me = new THREE.Mesh(new THREE.PlaneGeometry(b, h), glasM); me.position.set(x, y, H.zMin); szene.add(me); };
  scheibe(T0.glas - tb, H.hoehe, (T0.glas + tb) / 2, H.hoehe / 2); scheibe(T0.glas - tb, H.hoehe, -(T0.glas + tb) / 2, H.hoehe / 2); scheibe(T0.b, H.hoehe - T0.h, 0, (H.hoehe + T0.h) / 2);
  for (const sx of [-T0.glas, -(T0.glas + tb) / 2, -tb, tb, (T0.glas + tb) / 2, T0.glas]) kisteS(0.1, H.hoehe, 0.14, M.rahmen, sx, H.hoehe / 2, H.zMin);
  kisteS(2 * T0.glas, 0.1, 0.14, M.rahmen, 0, T0.h, H.zMin); kisteS(2 * T0.glas, 0.1, 0.14, M.rahmen, 0, 6.3, H.zMin);
  // Schiebetür: zwei Glasflügel mit goldener Griffstange, gehen auf, wenn die Kamera kommt
  const fluegel = [-1, 1].map((seite) => {
    const g = new THREE.Group(); g.position.set(seite * tb / 2, 0, H.zMin + 0.16); szene.add(g);
    const sch = new THREE.Mesh(new THREE.PlaneGeometry(tb - 0.08, T0.h - 0.08), glasM); sch.position.y = T0.h / 2; g.add(sch);
    kistenNetz([[tb, 0.07, 0.07, 0, 0.035, 0], [tb, 0.07, 0.07, 0, T0.h - 0.035, 0], [0.07, T0.h, 0.07, -tb / 2 + 0.035, T0.h / 2, 0], [0.07, T0.h, 0.07, tb / 2 - 0.035, T0.h / 2, 0]], M.rahmen, g);
    kistenNetz([-0.09, 0.09].map((gz) => [0.05, 1.3, 0.05, -seite * (tb / 2 - 0.22), 1.25, gz]), gold, g);
    return { g, x0: seite * tb / 2, seite };
  });
  const tuerMitte = V(0, 1.9, H.zMin);
  let tuerAuf = -1;
  function tuerStellen() {
    const auf = glatt(klemme((12 - kamera.position.distanceTo(tuerMitte)) / 6, 0, 1));
    if (Math.abs(auf - tuerAuf) < 0.001) return;
    tuerAuf = auf; for (const f of fluegel) f.g.position.x = f.x0 + f.seite * auf * (tb - 0.12);
  }
  // Decke: vier Platten um das Oberlicht, nur von unten sichtbar
  // Decke: dunkle Platten mit feinen Fugen, leicht selbst leuchtend (sonst wäre sie von unten gesehen ein schwarzes Loch)
  const deckeT = zeichneTextur(THREE, 128, 128, (x, b, h) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, b, h); x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, 0, b, 2); x.fillRect(0, 0, 2, h); x.fillStyle = 'rgba(0,0,0,.14)'; x.fillRect(2, 2, b - 2, 2); x.fillRect(2, 2, 2, h - 2); });
  deckeT.wrapS = deckeT.wrapT = THREE.RepeatWrapping;
  const decke = (x0, x1, z0, z1) => { const tex = deckeT.clone(); tex.repeat.set(Math.max(1, Math.round((x1 - x0) / 1.55)), Math.max(1, Math.round((z1 - z0) / 1.55))); tex.needsUpdate = true;
    return flach(x1 - x0, z1 - z0, std(H.wand.decke, { map: tex, emissiveMap: tex, emissive: farbe(H.wand.decke).multiplyScalar(G.decke), roughness: 0.9, envMapIntensity: 0.2 }), (x0 + x1) / 2, H.hoehe - 0.01, (z0 + z1) / 2, Math.PI / 2); };
  decke(H.xMin, H.xMax, ol.z1, H.zMax); decke(H.xMin, H.xMax, H.zMin, ol.z0); decke(H.xMin, ol.x0, ol.z0, ol.z1); decke(ol.x1, H.xMax, ol.z0, ol.z1);
  const vorDecke = szene.children.length;   // Oberlicht-Rahmen und Lichtstriche: von oben (Drohne, Überblick) aus, sonst sehen sie aus wie Linien am Boden
  const olM = leucht(farbe(S.warm), { transparent: true, opacity: 0.9 });
  kiste(ol.x1 - ol.x0 + 0.2, 0.12, 0.1, olM, 0, H.hoehe + 0.05, ol.z0); kiste(ol.x1 - ol.x0 + 0.2, 0.12, 0.1, olM, 0, H.hoehe + 0.05, ol.z1);
  kiste(0.1, 0.12, ol.z1 - ol.z0, olM, ol.x0, H.hoehe + 0.05, (ol.z0 + ol.z1) / 2); kiste(0.1, 0.12, ol.z1 - ol.z0, olM, ol.x1, H.hoehe + 0.05, (ol.z0 + ol.z1) / 2);
  // Lichtstriche unter der Decke (wie auf Devins Bildern), ein Netz für alle
  const striche = [];
  for (const sx of [-10.8, -7.7, -4.6, 4.6, 7.7, 10.8]) for (let z = H.zMin + 2.2; z < H.zMax - 1; z += 3.1) { if (Math.abs(sx) < ol.x1 + 1.2 && z > ol.z0 - 0.8 && z < ol.z1 + 0.8) continue; striche.push([sx, z]); }
  const strich = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.04, 2.1), leucht(farbe(S.warm).lerp(farbe('#ffffff'), 0.55).multiplyScalar(2.2)), striche.length);
  const strichSchein = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.3, 3.8), new THREE.MeshBasicMaterial({ map: fleck, color: farbe(S.warm).lerp(farbe('#ffffff'), 0.3), transparent: true, opacity: G.schein, blending: THREE.AdditiveBlending, depthWrite: false }), striche.length);   // weicher Schein um jedes Lichtband
  striche.forEach(([x, z], i) => { m4.makeTranslation(x, H.hoehe - 0.06, z); strich.setMatrixAt(i, m4); m4.makeRotationX(Math.PI / 2); m4.setPosition(x, H.hoehe - 0.09, z); strichSchein.setMatrixAt(i, m4); }); szene.add(strich, strichSchein);
  const oben = new THREE.Group(); szene.children.slice(vorDecke).forEach((o) => oben.add(o)); szene.add(oben);

  /* ----- Gebäude von außen (Devins Nachtbild): dunkle Fassade, flaches Dach, goldener Bogen, DK in Gold. Nur in der Drohnen- und Studio-Ansicht, im Überblick schaut man von oben hinein ----- */
  const huelle = new THREE.Group(); szene.add(huelle);
  const fassT = zeichneTextur(THREE, 128, 128, (x, b, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, S.fassade[0]); g.addColorStop(1, S.fassade[1]); x.fillStyle = g; x.fillRect(0, 0, b, h); x.fillStyle = 'rgba(0,0,0,.4)'; x.fillRect(0, 0, 3, h); x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(3, 0, 2, h); });
  fassT.wrapS = THREE.RepeatWrapping;
  const fassBox = (b, h, t, x, y, z, laenge) => { const tex = fassT.clone(); tex.repeat.set(Math.max(1, Math.round(laenge / 1.3)), 1); tex.needsUpdate = true; return kiste(b, h, t, std(0xffffff, { map: tex, roughness: 0.7, metalness: 0.15, envMapIntensity: 0.22 }), x, y, z, huelle); };
  const fd = 0.4, fh = H.hoehe, hb = H.xMax + fd + 0.05 - T0.glas;
  fassBox(fd, fh, bz + fd + 0.1, H.xMin - fd / 2 - 0.05, fh / 2, mitte.z - fd / 2, bz);   // links
  fassBox(fd, fh, H.glasRechts - H.zMin + fd, H.xMax + fd / 2 + 0.05, fh / 2, (H.zMin - fd + H.glasRechts) / 2, H.glasRechts - H.zMin);   // rechts hinten
  fassBox(hb, fh, fd, T0.glas + hb / 2, fh / 2, H.zMin - fd / 2 - 0.05, hb); fassBox(hb, fh, fd, -T0.glas - hb / 2, fh / 2, H.zMin - fd / 2 - 0.05, hb);   // hinten neben der Glaswand
  const dachM = lam(S.dach), dachY = H.hoehe + 0.3, dach = (x0, x1, z0, z1) => huelle.add(flach(x1 - x0, z1 - z0, dachM, (x0 + x1) / 2, dachY, (z0 + z1) / 2));
  dach(H.xMin - 0.45, H.xMax + 0.45, ol.z1, H.zMax + 0.45); dach(H.xMin - 0.45, H.xMax + 0.45, H.zMin - 0.45, ol.z0); dach(H.xMin - 0.45, ol.x0, ol.z0, ol.z1); dach(ol.x1, H.xMax + 0.45, ol.z0, ol.z1);
  huelle.add(flach(ol.x1 - ol.x0, ol.z1 - ol.z0, new THREE.MeshBasicMaterial({ color: farbe(S.oberlicht), transparent: true, opacity: 0.4, depthWrite: false }), 0, dachY - 0.02, (ol.z0 + ol.z1) / 2));
  // DK aus Gold (dieselbe Ligatur wie das Logo), auf der Fassade links vom Eingang und vorn am Empfang
  const dkGeo = new THREE.ExtrudeGeometry(logoForm(THREE), { depth: 0.09, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.012, bevelSegments: 2, curveSegments: 18 });
  dkGeo.translate(-LOGO_U.breite / 2, -0.5, 0);
  const dk = (h, x, y, z, w, ziel) => { const me = new THREE.Mesh(dkGeo, gold); me.scale.setScalar(h); me.position.set(x, y, z); me.rotation.y = w; ziel.add(me); return me; };
  const dkX = (T0.glas + H.xMax - 0.62) / 2;
  dk(2.2, dkX, 4.4, H.zMin - fd - 0.07, Math.PI, huelle);
  const anstrahlT = zeichneTextur(THREE, 8, 128, (x, b, h) => { const g = x.createLinearGradient(0, h, 0, 0); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, b, h); });
  const anstrahl = new THREE.Mesh(new THREE.PlaneGeometry(hb - 1.2, 8), new THREE.MeshBasicMaterial({ map: anstrahlT, color: farbe(S.warm), transparent: true, opacity: S.anstrahl, blending: THREE.AdditiveBlending, depthWrite: false }));
  anstrahl.rotation.y = Math.PI; anstrahl.position.set(dkX, 4, H.zMin - fd - 0.07); huelle.add(anstrahl);   // von unten angestrahlt
  kiste(hb, 0.06, 0.12, warmM, T0.glas + hb / 2, 0.04, H.zMin - fd - 0.1, huelle); kiste(hb, 0.06, 0.12, warmM, -T0.glas - hb / 2, 0.04, H.zMin - fd - 0.1, huelle);
  for (const s of [1, -1]) flach(hb * 1.15, 2.6, lichtBoden, s * (T0.glas + hb / 2), 0.035, H.zMin - fd - 0.9);
  // Goldener Bogen: steigt an der Ecke aus dem Boden, biegt über dem Dach nach links und läuft über dem Eingang spitz aus
  const bogen = new THREE.Shape(), bR = 6, bt = 0.62, xa = H.xMax + 0.5, xe = H.xMin - 0.5, yo = H.hoehe + 0.85;
  bogen.moveTo(xa - bt, 0); bogen.lineTo(xa, 0); bogen.absarc(xa - bR, yo - bR, bR, 0, Math.PI / 2, false); bogen.lineTo(xe, yo); bogen.lineTo(xe, yo - 0.08);
  bogen.absarc(xa - bR, yo - bR, bR - bt, Math.PI / 2, 0, true);   // absarc zieht die Linie zum Bogenanfang selbst (hier die spitz zulaufende Unterkante)
  const bogenM = new THREE.Mesh(new THREE.ExtrudeGeometry(bogen, { depth: 1.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: 28 }), gold);
  bogenM.position.z = H.zMin - fd - 0.06 - 1.36; szene.add(bogenM);

  /* ----- Spiegelwand links unter der Galerie ----- */
  const spiegelT = zeichneTextur(THREE, 64, 256, (x, b, h) => { const g = x.createLinearGradient(0, 0, b, h); g.addColorStop(0, '#9fb3c4'); g.addColorStop(0.5, '#dfe9f1'); g.addColorStop(1, '#8aa0b2'); x.fillStyle = g; x.fillRect(0, 0, b, h); });
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(H.spiegel.z1 - H.spiegel.z0, 3.4), new THREE.MeshBasicMaterial({ map: spiegelT })); sp.position.set(H.spiegel.x, 1.95, (H.spiegel.z0 + H.spiegel.z1) / 2); sp.rotation.y = Math.PI / 2; szene.add(sp);

  /* ----- Galerie links mit Glasgeländer, gerade Treppe mit Licht in jeder Stufe, Sauna, Liegen, Rekord-Wand ----- */
  const T = H.treppe, zT = T.z0 + T.n * T.lauf, gB = H.galX - H.xMin, gT = H.galVorn - H.zMin;
  kiste(gB, H.galD, gT, std(0x24262b, { roughness: 0.7, envMapIntensity: 0.2 }), (H.xMin + H.galX) / 2, H.galY - H.galD / 2, (H.zMin + H.galVorn) / 2);
  flach(gB, gT, std(0xffffff, { map: marmor, roughness: 0.25 }), (H.xMin + H.galX) / 2, H.galY + 0.005, (H.zMin + H.galVorn) / 2);
  for (let z = H.galVorn - 1; z > H.zMin + 1; z -= 9) kisteS(0.3, H.galY - H.galD, 0.3, M.rahmen, H.galX + 0.3, (H.galY - H.galD) / 2, z);
  const gelM = new THREE.MeshBasicMaterial({ color: 0xcfefff, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
  const gelSeite = (z0, z1) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, 1.05), gelM); g.rotation.y = Math.PI / 2; g.position.set(H.galX - 0.05, H.galY + 0.52, (z0 + z1) / 2); szene.add(g); kisteS(0.05, 0.05, z1 - z0, M.metall, H.galX - 0.05, H.galY + 1.05, (z0 + z1) / 2); };
  gelSeite(H.zMin, zT); gelSeite(zT + 1.3, H.galVorn);   // Lücke, wo die Treppe ankommt
  const gl2 = new THREE.Mesh(new THREE.PlaneGeometry(gB, 1.05), gelM); gl2.position.set(H.galX - gB / 2, H.galY + 0.52, H.galVorn - 0.05); szene.add(gl2);
  // Treppe: steigt vom Eingang nach vorn, Stufen als ein Netz, je Stufe ein Lichtstreifen
  const sH = H.galY / T.n, tB = T.x1 - T.x0, tX = (T.x0 + T.x1) / 2;
  const stufen = new THREE.InstancedMesh(new THREE.BoxGeometry(tB, sH, T.lauf), innenS('#2E3035', { roughness: 0.7, envMapIntensity: 0.25 }), T.n), stufenLicht = new THREE.InstancedMesh(new THREE.BoxGeometry(tB - 0.1, 0.025, 0.03), warmM, T.n);
  for (let i = 0; i < T.n; i++) { const z = T.z0 + (i + 0.5) * T.lauf; m4.makeTranslation(tX, (i + 0.5) * sH, z); stufen.setMatrixAt(i, m4); m4.makeTranslation(tX, i * sH + 0.03, z - T.lauf / 2 - 0.016); stufenLicht.setMatrixAt(i, m4); }
  szene.add(stufen, stufenLicht);
  const tL = Math.hypot(zT - T.z0, H.galY), tW = Math.atan2(H.galY, zT - T.z0);
  for (const sx of [T.x0 - 0.05, T.x1 + 0.05]) { const w = kiste(0.1, 0.5, tL, M.rahmen, sx, H.galY / 2 - 0.2, (T.z0 + zT) / 2); w.rotation.x = -tW; }   // Wangen
  const gel = new THREE.BufferGeometry(); gel.setAttribute('position', new THREE.Float32BufferAttribute([T.x1 + 0.08, 0.2, T.z0, T.x1 + 0.08, H.galY + 0.2, zT, T.x1 + 0.08, H.galY + 1.1, zT, T.x1 + 0.08, 1.1, T.z0], 3)); gel.setIndex([0, 1, 2, 0, 2, 3]);
  szene.add(new THREE.Mesh(gel, gelM));
  const lauf = kiste(0.05, 0.05, tL, M.metall, T.x1 + 0.08, H.galY / 2 + 1.1, (T.z0 + zT) / 2); lauf.rotation.x = -tW;
  kisteS(T.x1 - H.galX + 0.1, 0.3, 1.3, M.rahmen, (H.galX + T.x1) / 2, H.galY - 0.15, zT + 0.65);   // Absatz zur Galerie
  // Sauna hinten auf der Galerie (Holzlatten, Glasfront mit warmem Schein), davor Liegen
  const S2 = H.sauna, sB = S2.x1 - S2.x0, sT = S2.z1 - S2.z0;
  const saunaT = zeichneTextur(THREE, 256, 64, (x, b, h) => { x.fillStyle = '#9C6B3C'; x.fillRect(0, 0, b, h); for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? 'rgba(0,0,0,.2)' : 'rgba(255,220,170,.08)'; x.fillRect(i * 8, 0, 7, h); } });
  kiste(sB, 2.3, sT, lam(0xffffff, { map: saunaT, emissive: farbe(S.warm).multiplyScalar(0.1) }), (S2.x0 + S2.x1) / 2, H.galY + 1.15, (S2.z0 + S2.z1) / 2);
  const glut = new THREE.Mesh(new THREE.PlaneGeometry(sB - 0.6, 1.7), leucht('#ffb36b', { transparent: true, opacity: 0.85 })); glut.position.set((S2.x0 + S2.x1) / 2, H.galY + 1.15, S2.z1 + 0.01); szene.add(glut);
  kisteS(sB, 0.04, 0.05, warmM, (S2.x0 + S2.x1) / 2, H.galY + 2.28, S2.z1 + 0.03);
  const liegeM = lam('#d9d4cc'); for (let i = 0; i < 3; i++) { const lz = S2.z1 + 1.9 + i * 1.8; kisteS(1.9, 0.35, 0.7, liegeM, H.xMin + 1.3, H.galY + 0.18, lz); }
  // Rekord-Wand (nur Überschrift, die Zahlen stehen mit Quelle im Gym)
  const rek = zeichneTextur(THREE, 512, 352, (x, b, h) => { x.fillStyle = '#101216'; x.fillRect(0, 0, b, h); x.strokeStyle = welt.akzent; x.lineWidth = 6; x.strokeRect(6, 6, b - 12, h - 12); x.fillStyle = '#ffffff'; x.font = '700 54px ' + SCHRIFT; x.textAlign = 'center'; x.fillText('WELTREKORDE', b / 2, 86); x.fillStyle = 'rgba(255,255,255,.28)'; for (let i = 0; i < 3; i++) x.fillRect(70, 140 + i * 62, b - 140, 26); });
  const rekM = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), new THREE.MeshBasicMaterial({ map: rek })); rekM.rotation.y = Math.PI / 2; rekM.position.set(H.xMin + 0.06, H.galY + 2.0, H.rekord.z); szene.add(rekM);
  // Eingang innen: links der Empfang aus dunklem Marmor mit DK und goldener Lampe, rechts die Waage
  const E = H.empfang;
  kiste(1.15, 1.08, 3.4, std(0xffffff, { map: marmor, roughness: 0.18, envMapIntensity: G.umgebung * 1.2 }), E.x, 0.58, E.z);   // polierter dunkler Marmor
  kisteS(1.35, 0.06, 3.6, M.polster, E.x, 1.15, E.z);
  kisteS(0.03, 0.04, 3.3, warmM, E.x - 0.6, 0.05, E.z);
  flach(2.4, 4.6, lichtBoden, E.x - 1.3, 0.035, E.z);
  dk(0.42, E.x - 0.6, 0.62, E.z, -Math.PI / 2, szene);
  const schirm = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold); schirm.position.set(E.x + 0.15, 1.62, E.z + 1.2); szene.add(schirm);
  kisteS(0.03, 0.45, 0.03, gold, E.x + 0.15, 1.4, E.z + 1.2);
  const lampe = new THREE.Mesh(new THREE.CircleGeometry(0.24, 18), warmM); lampe.rotation.x = Math.PI / 2; lampe.position.set(E.x + 0.15, 1.615, E.z + 1.2); szene.add(lampe);
  lichtOrte.push([E.x + 0.15, 1.5, E.z + 1.2]);
  const waage = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.95, 0.12, 40), std(0x1a1c22, { roughness: 0.3, metalness: 0.6 })); waage.position.set(H.waage.x, 0.07, H.waage.z); szene.add(waage);
  const wr = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.12, 48), leucht(akzent2)); wr.rotation.x = -Math.PI / 2; wr.position.set(H.waage.x, 0.03, H.waage.z); szene.add(wr);
  // Spinde an der rechten Wand hinten: dunkle Türen, Holzlatten darüber, goldenes Licht unten, Bank davor
  const SP = H.spinde, spL = SP.z1 - SP.z0, spZ = (SP.z0 + SP.z1) / 2;
  const spindT = zeichneTextur(THREE, 512, 128, (x, b, h) => { x.fillStyle = '#34312D'; x.fillRect(0, 0, b, h); for (let i = 0; i < 16; i++) { x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(i * 32, 0, 2, h); x.fillStyle = '#C9A35E'; x.fillRect(i * 32 + 24, 56, 3, 14); } });
  spindT.wrapS = THREE.RepeatWrapping; spindT.repeat.set(spL / 8, 1);
  kisteS(0.55, 2.3, spL, M.rahmen, H.xMax - 0.3, 1.15, spZ);
  const spV = new THREE.Mesh(new THREE.PlaneGeometry(spL, 2.2), lam(0xffffff, { map: spindT })); spV.rotation.y = -Math.PI / 2; spV.position.set(H.xMax - 0.58, 1.2, spZ); szene.add(spV);
  const latten = new THREE.Mesh(new THREE.PlaneGeometry(spL, 2.4), lam(0xffffff, { map: saunaT, emissive: farbe(S.warm).multiplyScalar(0.06) })); latten.rotation.y = -Math.PI / 2; latten.position.set(H.xMax - 0.02, 3.6, spZ); szene.add(latten);
  kisteS(0.04, 0.04, spL, warmM, H.xMax - 0.6, 0.04, spZ); kisteS(0.04, 0.04, spL, warmM, H.xMax - 0.6, 2.32, spZ);
  flach(2.4, spL * 1.2, lichtBoden, H.xMax - 1.4, 0.035, spZ);
  kisteS(0.5, 0.36, 2.6, lam('#8C7B68'), H.xMax - 1.75, 0.42, spZ); kisteS(0.54, 0.04, 2.64, gold, H.xMax - 1.75, 0.22, spZ);
  for (const [m, l] of gesammelt) kistenNetz(l, m);
  const lichtGeo = new THREE.BufferGeometry(); lichtGeo.setAttribute('position', new THREE.Float32BufferAttribute(lichtOrte.flat(), 3));
  szene.add(new THREE.Points(lichtGeo, new THREE.PointsMaterial({ map: fleck, color: farbe(S.warm), size: 1.7, sizeAttenuation: true, transparent: true, opacity: G.schein, blending: THREE.AdditiveBlending, depthWrite: false })));
  // Tür zum PR-Raum neben den Spinden
  const tuer = new THREE.Group(); tuer.position.set(H.prTuer.x, 0, H.prTuer.z); tuer.rotation.y = H.prTuer.w; szene.add(tuer);
  kistenNetz([[0.14, 3.6, 0.2, -1.07, 1.8, 0], [0.14, 3.6, 0.2, 1.07, 1.8, 0], [2.28, 0.14, 0.2, 0, 3.6, 0]], leucht(akzent), tuer);
  kiste(2.0, 3.5, 0.06, lam(0x0c0d10), 0, 1.75, 0, tuer);
  const prT = zeichneTextur(THREE, 256, 128, (x, b, h) => { x.clearRect(0, 0, b, h); x.fillStyle = '#ffffff'; x.font = '800 86px ' + SCHRIFT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('PR', b / 2, h / 2 + 4); });
  const prS = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshBasicMaterial({ map: prT, transparent: true, depthWrite: false })); prS.position.set(0, 2.6, 0.06); tuer.add(prS);
  // Pflanzen an der Glasfront
  const topf = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.28, 0.6, 14), lam(0x2a2a2d), 6), blatt = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.75, 1), lam(S.olive), 6);
  [-12.5, -9, -5.5, 5.5, 9, 12.5].forEach((x, i) => { m4.makeTranslation(x, 0.3, H.zMax - 0.9); topf.setMatrixAt(i, m4); m4.makeTranslation(x, 1.2, H.zMax - 0.9); blatt.setMatrixAt(i, m4); });
  szene.add(topf, blatt);

  /* ----- Schwebende Tafeln (Kreis vor der Glasfront, die gewählte vorn) ----- */
  const tafelGruppe = new THREE.Group(); szene.add(tafelGruppe);
  const TAFEL_B = 1.32, TAFEL_H = 0.84, SCHRITT_W = 32 * RAD;
  const tafeln = TAFELN.map((t, i) => {
    const tex = zeichneTextur(THREE, 640, 408, (x, b, h) => tafelMalen(x, b, h, t, welt));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(TAFEL_B, TAFEL_H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.renderOrder = 5; m.userData.i = i; tafelGruppe.add(m);
    return { m, winkel: i * SCHRITT_W, ziel: i * SCHRITT_W, phase: i * 1.7 };
  });
  const KREIS = { x: 0, y: 2.1, z: -9.2, r: 3.4 };
  let tafelSel = 0, pendelZeit = 0;
  function tafelnStellen() {
    for (const t of tafeln) {
      const gross = breite < hoehe * 0.7 ? TAFEL_HOCH : null, r = KREIS.r * (gross ? gross.radius : 1), zM = KREIS.z - KREIS.r + r;   // die vordere Tafel bleibt an ihrem Platz, der Kreis wird nach hinten größer
      const a = t.winkel, p = V(KREIS.x + Math.sin(a) * r, (gross ? gross.y : KREIS.y) + 0.04 * Math.sin(pendelZeit * 1.3 + t.phase) * (still ? 0 : 1), zM - Math.cos(a) * r);
      t.m.position.copy(p);
      const pendel = still ? 0 : 15 * RAD * Math.sin(pendelZeit * (2 * Math.PI / 4.2) + t.phase);   // ±15°, nie ganz herum (Devin)
      t.m.rotation.set(0, Math.PI - a + pendel, 0);   // Vorderseite zeigt nach außen (zur Kamera)
      const vorn = Math.cos(a); t.m.material.opacity = klemme(0.25 + 0.75 * vorn, 0.2, 1); t.m.scale.setScalar((0.82 + 0.18 * klemme(vorn, 0, 1)) * (gross ? gross.mass : 1));
    }
  }

  /* ----- Figur (Coach DK), lädt später ----- */
  const F = { mod: null, figur: null, form: null, kleid: null, hoehe: 0, zielHoehe: 0, dreh: 0, zielDreh: 0, x: FIGUR_PLATZ.x, zielX: FIGUR_PLATZ.x, zeit: 0, steht: false, fettJ: null, fettZ: null, formBereit: false, schatten: null, fertig: false, ein: 1 };
  let entsorgt = false;   // Reparatur 09.12.2026 (Nr. 6): nach dem Abbau nichts mehr übersetzen
  async function figurLaden(url, basis) {
    const [fig, modell, einl] = await Promise.all([import(basis + 'figur.js'), import(basis + 'figur-modell.js'), import(basis + 'einleitung.js')]);
    await modell.ladeKoerper(url);
    const figurStart = performance.now();
    const figur = new modell.FigurModell();
    // Gemessen 09.12.2026 (Edge/Windows): Das erste Bild mit der Figur stand 1,8 s. Ursache: Die Knochen-Nummern (skinIndex) liegen als ganze Zahlen (Uint8) vor;
    // der Grafiktreiber übersetzt dafür jeden Schattierer der Figur beim ersten Zeichnen noch einmal. Als Kommazahlen (wie three sie sonst anlegt) entfällt das: 42 ms statt 1841 ms.
    figur.gruppe.traverse((o) => { const a = o.geometry && o.geometry.attributes.skinIndex; if (a && !(a.array instanceof Float32Array)) o.geometry.setAttribute('skinIndex', new THREE.Float32BufferAttribute(Float32Array.from(a.array), a.itemSize)); });
    figur.gruppe.position.set(FIGUR_PLATZ.x, F.hoehe, FIGUR_PLATZ.z);
    szene.add(figur.gruppe);
    F.mod = { fig, modell, einl }; F.figur = figur;
    if (spiegel) spiegel.aus.push(figur.gruppe);   // die Figur spiegelt sich nicht im Boden (siehe oben beim Spiegel)
    const sch = zeichneTextur(THREE, 128, 128, (x, b, h) => { const g = x.createRadialGradient(b / 2, h / 2, 2, b / 2, h / 2, b / 2); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, b, h); });
    F.schatten = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: sch, transparent: true, depthWrite: false })); F.schatten.rotation.x = -Math.PI / 2; F.schatten.position.set(FIGUR_PLATZ.x, 0.03, FIGUR_PLATZ.z); szene.add(F.schatten);
    F.ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.62, 48), leucht(akzent2, { transparent: true, opacity: 0.9, depthWrite: false })); F.ring.rotation.x = -Math.PI / 2; F.ring.position.set(FIGUR_PLATZ.x, 0.035, FIGUR_PLATZ.z); F.schatten.add(F.ring); F.ring.rotation.x = 0; F.ring.position.set(0, 0, 0.001);
    // Licht für die Haut: ein Kantenlicht in der Farbe der Welt (die Halle hat sonst nur weiches Licht)
    figurLicht.forEach((l) => { l.target = figur.gruppe; });   // die beiden Lichter stehen schon seit dem Bau (siehe dort), jetzt folgen sie der Figur
    figurStellen(0);
    // Körperfett: Form- und Kleidungs-Schattierer aus charakter/ (importieren nur three, also keine zweite 3D-Kopie)
    try {
      const [form, kleid] = await Promise.all([import(basis + 'charakter/koerperform.js'), import(basis + 'charakter/kleidung.js')]);
      F.form = form; F.kleid = kleid;
      kleid.vorbereiten(figur, { hoseImSchattierer: true }); form.vorbereiten(figur);
      F.formBereit = true; fettWerte(F.fettWerte || { jetzt: FETT.jetzt, ziel: FETT.ziel });
    } catch (e) { F.formBereit = false; }
    // Schattierer der Figur vorab übersetzen (im Hintergrund, wo das Gerät es kann). Sonst hält das erste Bild mit der Figur den Kameraflug für ein, zwei Sekunden an
    const war = figur.gruppe.visible; figur.gruppe.visible = true;
    // Reparatur 09.12.2026 (Logo-Hänger 1,9 s, TypeError beim Abbau): in Portionen übersetzen und die Programme einmal benutzen, solange der Grafikchip frei ist (figur.js);
    // so wartet das Vorwärmen danach auf nichts mehr. Wird die Startseite währenddessen abgebaut, hört es auf (compileAsync fragte danach noch den weggeräumten Renderer: „reading 'isReady'“)
    try { if (fig.sanftUebersetzen) await fig.sanftUebersetzen(renderer, szene, kamera, szene, { abbruch: () => entsorgt }); else if (renderer.compileAsync) await renderer.compileAsync(szene, kamera); else renderer.compile(szene, kamera); } catch (e) { /* dann eben beim ersten Bild */ }
    if (entsorgt) throw new Error('Startseite abgebaut');   // dann kein Guide mehr (die Kette fängt das ab)
    figur.gruppe.visible = war;
    welt3d.pruef.zeiten.figur = [Math.round(figurStart - bauStart), Math.round(performance.now() - figurStart)];   // [wann nach Baubeginn, wie lange bis übersetzt] in ms
  }
  // Heldenpose: aufrecht, Füße zusammen, Fäuste in die Hüften, Ellbogen weit nach außen. steht: auf dem Boden (Körperfett), sonst schwebend
  function heldPose(t) {
    const { fig, einl } = F.mod, MASS = fig.MASS, V3 = THREE.Vector3;
    const p = einl.stehen(new V3(0, 0, 0), 0, { tief: 0.01, neigung: -2 });
    const g0 = fig.gelenke(p), R = g0.R;
    const atmen = still ? 0 : Math.sin(t * 1.6) * 0.006;
    p.hand = { l: g0.huefte.l.clone().add(R.links.clone().multiplyScalar(0.1)).add(R.oben.clone().multiplyScalar(0.13 + atmen)).add(R.vor.clone().multiplyScalar(-0.03)),
      r: g0.huefte.r.clone().add(R.links.clone().multiplyScalar(-0.1)).add(R.oben.clone().multiplyScalar(0.13 + atmen)).add(R.vor.clone().multiplyScalar(-0.03)) };
    p.ellbogenPol = { l: R.links.clone().multiplyScalar(1).addScaledVector(R.vor, -0.25), r: R.links.clone().multiplyScalar(-1).addScaledVector(R.vor, -0.25) };
    p.handflaeche = { l: R.links.clone().negate(), r: R.links.clone() };
    p.faust = { l: true, r: true };
    if (F.steht) {   // Körperfett: Arme locker leicht vom Körper weg (Hände in den Hüften verdecken sonst Taille und Seiten, genau dort ändert sich das Fett)
      p.hand = { l: g0.huefte.l.clone().add(R.links.clone().multiplyScalar(0.2)).add(R.oben.clone().multiplyScalar(-0.16 + atmen)).add(R.vor.clone().multiplyScalar(0.03)),
        r: g0.huefte.r.clone().add(R.links.clone().multiplyScalar(-0.2)).add(R.oben.clone().multiplyScalar(-0.16 + atmen)).add(R.vor.clone().multiplyScalar(0.03)) };
      p.ellbogenPol = { l: R.vor.clone().negate().addScaledVector(R.links, 0.3), r: R.vor.clone().negate().addScaledVector(R.links, -0.3) };
      p.handflaeche = { l: R.links.clone().negate(), r: R.links.clone() };
      p.faust = { l: false, r: false };
    }
    p.kopf = { neigung: -3, dreh: 0 };
    p.spannZiel = 0.35; p.anstrengungZiel = 0;
    return p;
  }
  function figurStellen(dt) {
    if (!F.figur) return false;
    F.zeit += dt;
    const k = Math.min(1, dt * 2.2);
    F.hoehe += (F.zielHoehe - F.hoehe) * (still ? 1 : k); F.x += (F.zielX - F.x) * (still ? 1 : k); F.dreh += (F.zielDreh - F.dreh) * (still ? 1 : k);
    F.figur.gruppe.position.set(F.x, F.hoehe, FIGUR_PLATZ.z); F.figur.gruppe.rotation.y = F.dreh;   // steht am Boden, kein Schweben mehr
    if (F.ein < 1) F.ein = still ? 1 : Math.min(1, F.ein + dt / 0.45);   // wird sie erst fertig, während man schon hinsieht: kurz aufwachsen statt aufspringen
    F.figur.gruppe.scale.setScalar(0.72 + 0.28 * (1 - Math.pow(1 - F.ein, 3)));
    F.schatten.position.x = F.x; F.schatten.material.opacity = klemme(1 - F.hoehe * 0.7, 0.25, 1);
    const g = F.mod.fig.gelenke(heldPose(F.zeit));
    F.figur.stelle(g);
    return F.ein < 1 || Math.abs(F.zielHoehe - F.hoehe) > 0.002 || Math.abs(F.zielX - F.x) > 0.002 || Math.abs(F.zielDreh - F.dreh) > 0.002;
  }
  function guideSchritt(s) {
    F.zielX = FIGUR_PLATZ.x;   // bleibt auf seinem Platz stehen (vorher rutschte die schwebende Figur je Schritt zur Seite)
    if (s == null || s < 0) { F.zielDreh = 0; return; }
    F.zielDreh = s % 2 === 0 ? -0.16 : 0.16;   // dreht sich je Schritt ein wenig, damit es lebt
  }
  // Körperfett: gleiche fettfreie Masse, Gewicht aus dem Körperfett. Ein Wert je Hälfte, umgeschaltet zwischen zwei Zeichnungen
  function formFuer(fett) {
    const gew = FETT.ffm / (1 - fett / 100), sch = F.form.fettSchichten(F.figur, gew, fett);
    return { bf: fett, rel: klemme(1.05 - fett / 40, 0.25, 0.95), a1: sch.a1, a2: sch.a2 };
  }
  function fettWerte(f) {
    F.fettWerte = { jetzt: f.jetzt, ziel: f.ziel };
    if (!F.formBereit) return;
    F.fettJ = formFuer(f.jetzt); F.fettZ = formFuer(f.ziel);
  }

  /* ----- Kamera ----- */
  let flug = null, zielBlick = V(), offsetY = 0, breite = 1, hoehe = 1, kapitelName = 'drohne', markenAn = false;
  function kameraZu(z, dauer, kurve) {
    // Wer während des Flugs durch die Tür schon weiterwischt (Devin 09.12.2026: kein „verglitschtes“ Bild): erst zügig zu Ende fliegen, dann von dort weiter – nie quer durch Wand oder Dach
    if (!kurve && dauer && !still && flug && flug.tuer && flug.t < 0.9) { if (!flug.dann) flug.d *= 0.55; flug.dann = [z, dauer, null]; return; }
    const hoch = breite < hoehe * 0.7, name = Object.keys(HOCH).find((k) => KAMERA[k] === z);
    if (z === KAMERA.gym && breite > hoehe * 1.1) z = KAMERA.gymBreit;
    else if (hoch && name) {
      z = KAMERA[HOCH[name]];
      if (kurve === FLUG) kurve = FLUG_HOCH;
      if (!kurve && name === 'guide') kurve = UM_FIGUR; else if (!kurve && name === 'studio') kurve = UM_FIGUR_ZURUECK;   // gilt nur, wenn die Kamera gerade an diesem Weg steht (siehe unten)
    } else if (hoch && kurve === FLUG_ZURUECK) kurve = FLUG_HOCH_ZURUECK;
    const tuer = FLUG_WEG.includes(kurve);
    const pos = VA(z.pos), ziel = VA(z.ziel);
    if (!dauer || still) { kamera.position.copy(pos); blick.copy(ziel); zielBlick.copy(ziel); flug = null; kamera.lookAt(blick); if (still && dauer) wechselBlende(); return; }
    // Wer mitten im Flug weiter- oder zurückwischt (Devin 09.12.2026: kein „verglitschtes“ Bild), bleibt auf dem Weg durch die Tür: nie quer durch Wand oder Dach.
    let bahn = null;
    if (kurve) {   // Flug auf dem Weg: am nächsten Punkt des Wegs einsteigen und den Rest fliegen (auch beim Umkehren)
      const k = new THREE.CatmullRomCurve3(kurve.map(VA), false, 'centripetal');
      let uN = 0, best = Infinity; for (let i = 0; i <= 60; i++) { const d = k.getPointAt(i / 60).distanceTo(kamera.position); if (d < best) { best = d; uN = i / 60; } }
      if (best <= 3 && uN < 0.02) bahn = k;
      else if (best <= 3 && uN < 0.97) { const p = [kamera.position.clone()]; for (let j = 1; j <= 5; j++) p.push(k.getPointAt(uN + (1 - uN) * j / 5)); bahn = new THREE.CatmullRomCurve3(p, false, 'centripetal'); dauer = Math.max(0.7, dauer * (1 - uN)); }
    }
    // Dreht sich der Blick stark (vom Studio zum Coach ist es eine halbe Drehung), dreht die Kamera gleichmäßig. Vorher wanderte der Blickpunkt in gerader Linie
    // an der Kamera vorbei: das gab einen Reißschwenk in wenigen Bildern.
    const r0 = blick.clone().sub(kamera.position), r1 = ziel.clone().sub(pos), winkel = (r) => [Math.atan2(r.x, r.z), Math.atan2(r.y, Math.hypot(r.x, r.z)), r.length()];
    let dreh = null;
    if (r0.lengthSq() > 1e-6 && r0.angleTo(r1) > 1) {
      const [y0, p0, a0] = winkel(r0), [y1, p1, a1] = winkel(r1), nah = (a, b) => Math.abs(((a - b + Math.PI * 5) % (Math.PI * 2)) - Math.PI);
      let dy = ((y1 - y0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;   // kürzester Weg
      if (Math.abs(dy) > 2.6) {   // fast eine halbe Drehung: so herum, dass der Blick unterwegs über das Ziel streicht
        const mitte = bahn ? bahn.getPointAt(0.5) : kamera.position.clone().lerp(pos, 0.5), ym = Math.atan2(ziel.x - mitte.x, ziel.z - mitte.z), anders = dy - Math.sign(dy || 1) * Math.PI * 2;
        if (nah(y0 + anders / 2, ym) < nah(y0 + dy / 2, ym)) dy = anders;
      }
      dreh = { y0, dy, p0, p1, a0, a1 };
    }
    flug = { von: kamera.position.clone(), vonBlick: blick.clone(), pos, ziel, t: 0, d: dauer, kurve: bahn, tab: bahn ? zeitTabelle(bahn, tuerMitte) : null, tuer: tuer && !!bahn, dreh, dann: null };
  }
  function wechselBlende() { const b = canvas.parentElement; if (!b) return; b.classList.add('wechsel'); setTimeout(() => b.classList.remove('wechsel'), 200); }
  function flugSchritt(dt) {
    if (!flug) return false;
    flug.t = Math.min(1, Math.max(0, flug.t + dt / flug.d));
    const u = glatt(flug.t);
    if (flug.kurve) kamera.position.copy(flug.kurve.getPointAt(wegAnteil(flug.tab, u))); else kamera.position.lerpVectors(flug.von, flug.pos, u);
    if (flug.dreh) { const d = flug.dreh, y = d.y0 + d.dy * u, p = d.p0 + (d.p1 - d.p0) * u, a = d.a0 + (d.a1 - d.a0) * u, c = Math.cos(p); blick.set(kamera.position.x + Math.sin(y) * c * a, kamera.position.y + Math.sin(p) * a, kamera.position.z + Math.cos(y) * c * a); }
    else blick.lerpVectors(flug.vonBlick, flug.ziel, flug.kurve ? glatt(Math.min(1, flug.t * 1.15)) : u);
    kamera.lookAt(blick);
    if (flug.t >= 1) { const dann = flug.dann; blick.copy(flug.ziel); flug = null; if (dann) kameraZu(...dann); }
    return true;
  }

  /* ----- Eingaben: Tafel antippen, zur Seite wischen ----- */
  const ray = new THREE.Raycaster(), maus = new THREE.Vector2();
  let druck = null;
  canvas.addEventListener('pointerdown', (e) => { druck = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!druck || !welt3d.istTafelKapitel || !welt3d.istTafelKapitel()) { druck = null; return; }
    const dx = e.clientX - druck.x, dy = e.clientY - druck.y; druck = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) { if (welt3d.beiWisch) welt3d.beiWisch(dx < 0 ? 1 : -1); return; }
    if (Math.hypot(dx, dy) > 12) return;
    const r = canvas.getBoundingClientRect(); maus.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(maus, kamera);
    const treffer = ray.intersectObjects(tafeln.map((t) => t.m), false)[0];
    if (treffer && welt3d.beiTafel) welt3d.beiTafel(treffer.object.userData.i);
  });
  canvas.addEventListener('pointercancel', () => { druck = null; });

  /* ----- Marken für das Gym-Konzept: Bereich auf den Bildschirm ----- */
  const anker = BEREICHE.map((b) => VA(b.anker)), tmp = V();
  function markenRechnen() {
    if (!welt3d.markenSetzen) return;
    if (kapitelName !== 'gym') { if (markenAn) { welt3d.markenSetzen(anker.map(() => null)); markenAn = false; } return; }
    markenAn = true;
    welt3d.markenSetzen(anker.map((a) => { tmp.copy(a).project(kamera); if (tmp.z > 1 || tmp.x < -0.95 || tmp.x > 0.95 || tmp.y < -0.95 || tmp.y > 0.95) return null; return { x: (tmp.x + 1) / 2 * breite, y: (1 - tmp.y) / 2 * hoehe }; }));
  }

  /* ----- Ablauf je Bild ----- */
  function schritt(dt) {
    let weiter = flugSchritt(dt);
    if (L) {
      if (logoAnteil !== logoZiel) { logoAnteil = still ? logoZiel : logoZiel > logoAnteil ? Math.min(logoZiel, logoAnteil + dt / 0.5) : Math.max(logoZiel, logoAnteil - dt / 0.7); weiter = true; }
      if (logoAnteil > 0 && L.schritt(dt)) weiter = true;
    }
    // Tafeln drehen sich zur gewählten, pendeln nur, solange das Tafel-Kapitel zu sehen ist
    let dreht = false;
    for (const t of tafeln) { const d = t.ziel - t.winkel; if (Math.abs(d) > 0.0005) { t.winkel += d * (still ? 1 : Math.min(1, dt * 7)); dreht = true; } else t.winkel = t.ziel; }
    if (kapitelName === 'studio' || kapitelName === 'drohne') { pendelZeit += dt; if (!still) weiter = true; }
    if (dreht) weiter = true;
    tafelGruppe.visible = kapitelName === 'drohne' || kapitelName === 'studio';
    huelle.visible = tafelGruppe.visible;   // Dach und Fassade nur beim Anflug; im Überblick schaut man von oben hinein
    tuerStellen();
    oben.visible = kamera.position.y < H.hoehe - 0.3;
    if (F.figur) { F.schatten.visible = !tafelGruppe.visible; F.figur.gruppe.visible = F.schatten.visible && F.fertig; }   // die Person erst zeigen, wenn sie ganz fertig ist (Devin 09.12.2026: nichts Halbfertiges); bis dahin nur der Leuchtring
    tafelnStellen();
    if (F.figur && (kapitelName === 'guide' || kapitelName === 'fett' || kapitelName === 'studio')) { if (figurStellen(dt) || !still) weiter = true; }
    if (!still) {   // draußen: Wellen ziehen, die Brandung kommt und geht, der Glitzerweg flimmert, Wolken wandern, Sterne und Lichter funkeln
      aussenZeit += dt; const az = aussenZeit;
      wellen.forEach((l) => { l.w.offset.x += dt * l.tempo; });
      brandung.forEach((m, i) => { const w = Math.sin(az * 0.55 + i * 2.1); m.position.z = m.userData.z + 0.6 * w; m.material.opacity = S.gischt * m.userData.stark * (0.55 + 0.45 * w); });
      glanz.forEach((m, i) => { m.map.offset.y += dt * (i ? -0.02 : 0.013); m.opacity = m.userData.stark * (0.8 + 0.2 * Math.sin(az * (i ? 2.3 : 3.4))); });
      wolken.rotation.y += dt * 0.004;
      if (sterne) sterne.material.opacity = 0.7 + 0.18 * Math.sin(az * 1.3);
      if (kapLicht) kapLicht.material.opacity = 0.8 + 0.15 * Math.sin(az * 2.1 + 1);
      if (kapitelName !== 'gym') weiter = true;   // im Überblick von oben sieht man das Meer kaum: dort nicht eigens weiterzeichnen
    }
    return weiter;
  }
  function zeichne() {
    if (L && logoAnteil >= 0.999) { renderer.toneMappingExposure = L.belichtung; L.blende(1); renderer.render(L.szene, L.kamera); return; }
    renderer.toneMappingExposure = hallenBelichtung;
    zeichneHalle();
    if (L && logoAnteil > 0.001) {   // Überblendung: Halle zuerst, das Logo mit seinem Grund halb durchsichtig darüber
      renderer.autoClear = false; renderer.clearDepth(); renderer.toneMappingExposure = L.belichtung; L.blende(logoAnteil * logoAnteil * (3 - 2 * logoAnteil));
      renderer.render(L.szene, L.kamera); renderer.autoClear = true; renderer.toneMappingExposure = hallenBelichtung;
    }
  }
  // Spiegelbild für den Boden: Kamera an der Bodenebene gespiegelt, vordere Schnittfläche schräg auf den Boden gelegt (nichts unter dem Boden kommt ins Bild)
  function spiegelZeichnen() {
    const s = spiegel; if (!s) return;
    const an = s.stufe > 0 && s.bereit && kapitelName !== 'gym';   // im Überblick von oben spiegelt fast nichts: sparen
    s.U.spiegelAn.value = an ? 1 : 0; if (!an) return;
    kamera.getWorldDirection(s.richtung);
    s.kam.position.set(kamera.position.x, -kamera.position.y, kamera.position.z);
    s.kam.up.set(0, -1, 0); s.kam.lookAt(kamera.position.x + s.richtung.x, -(kamera.position.y + s.richtung.y), kamera.position.z + s.richtung.z);
    s.kam.updateMatrixWorld();
    const pm = s.kam.projectionMatrix.copy(kamera.projectionMatrix), pe = pm.elements;
    s.U.spiegelMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(pm).multiply(s.kam.matrixWorldInverse);
    s.ebene.set(s.hoch, 0).applyMatrix4(s.kam.matrixWorldInverse);
    const cp = s.cp.set(s.ebene.normal.x, s.ebene.normal.y, s.ebene.normal.z, s.ebene.constant), qq = s.qq;
    qq.x = (Math.sign(cp.x) + pe[8]) / pe[0]; qq.y = (Math.sign(cp.y) + pe[9]) / pe[5]; qq.z = -1; qq.w = (1 + pe[10]) / pe[14];
    cp.multiplyScalar(2 / cp.dot(qq));
    pe[2] = cp.x; pe[6] = cp.y; pe[10] = cp.z + 1 - 0.003; pe[14] = cp.w;
    s.kam.projectionMatrixInverse.copy(pm).invert();
    const war = s.aus.map((o) => o.visible); s.aus.forEach((o) => { o.visible = false; });
    renderer.setRenderTarget(s.rt); renderer.render(szene, s.kam); renderer.setRenderTarget(null);
    s.aus.forEach((o, i) => { o.visible = war[i]; });
  }
  function spiegelGroesse() {
    if (!spiegel) return;
    const f = renderer.getPixelRatio() * spiegel.faktor; spiegel.rt.setSize(Math.max(8, Math.round(breite * f)), Math.max(8, Math.round(hoehe * f)));
  }
  function zeichneHalle() {
    oben.visible = kamera.position.y < H.hoehe - 0.3;
    kuppel.position.copy(kamera.position); wolken.position.copy(kamera.position); if (sterne) sterne.position.copy(kamera.position); if (sonneG) sonneG.position.copy(kamera.position).addScaledVector(sonnenRichtung, 420);
    markenRechnen();
    spiegelZeichnen();
    const fett = welt3d.istFett && welt3d.istFett() && F.formBereit && F.fettJ;
    if (!fett) { if (F.formBereit) F.form.setzeForm(F.figur, formFuer(FETT.jetzt - 7)); renderer.render(szene, kamera); return; }
    // Zwei Zeichnungen derselben Figur: links jetzt, rechts Ziel (Schere an der Trennlinie)
    const b = renderer.domElement.width / renderer.getPixelRatio(), h = renderer.domElement.height / renderer.getPixelRatio(), x = Math.round(b * welt3d.fettTeil());
    renderer.setScissorTest(true);
    F.form.setzeForm(F.figur, F.fettJ); renderer.setScissor(0, 0, x, h); renderer.render(szene, kamera);
    F.form.setzeForm(F.figur, F.fettZ); renderer.setScissor(x, 0, b - x, h); renderer.render(szene, kamera);
    renderer.setScissorTest(false);
  }
  function groesse(b, h, karte, oben = 0) {   // oben: so viel deckt der Kopf der App oben ab (Reparatur 09.12.2026, Nr. 10 und 18)
    const gleich = b === breite && h === hoehe; breite = b; hoehe = h;
    if (!gleich) { renderer.setSize(b, h, false); renderer.domElement.style.height = h + 'px'; }   // feste Höhe statt 100 %: wird die Bühne niedriger, schneidet sie das Bild unten ab, statt es zu stauchen   // Reparatur 09.12.2026: nur bei neuer Größe (groesse läuft jetzt auch bei jedem Kapitelwechsel; setSize setzt die Zeichenfläche sonst jedes Mal zurück)
    // Hochkant ist das Bild schmal: etwas weiter Blickwinkel, und der Blickpunkt rückt in die freie Fläche über der Karte
    let fov = b / h < 0.7 ? (h < 600 ? 74 : 70) : 48;   // hochkant weit, damit man links und rechts mehr vom Gym sieht (vorher 58/64)   // Reparatur 09.12.2026 (Nr. 18): auf sehr kurzen Handys (iPhone SE, 568 px) etwas weiter, sonst liegt die Tafel oben unter dem Kopf
    // Reparatur 09.12.2026 (Nr. 10 und 18): Blickpunkt in die freie Fläche zwischen Kopf der App und Karte, auf sehr kurzen Handys etwas tiefer (65 %), sonst liegen Mütze und Tafelrand unter dem Kopf. Vorher: Mitte zwischen Bildrand und Karte.
    const frei = h - (karte || 0) - (karte ? oben : 0), anteil = h < 600 ? 0.65 : 0.5;
    offsetY = karte ? Math.min(h * 0.32, Math.max(0, h / 2 - ((karte ? oben : 0) + anteil * frei))) : 0;
    // Fehler bis 09.12.2026: Mit Karte (Handy) rechnete die Kamera mit dem Seitenverhältnis des sichtbaren Bilds statt des ganzen, verschobenen Rahmens. Das Bild war dadurch
    // bis 1,4-fach in die Höhe gezogen und entsprechend hineingezoomt („am Handy sieht man wenig“). Jetzt: richtiges Verhältnis, und der sichtbare Teil zeigt genau den Blickwinkel fov.
    const voll = offsetY > 4 ? h + 2 * offsetY : h;
    if (offsetY > 4) { kamera.setViewOffset(b, voll, 0, 2 * offsetY, b, h); fov = 2 * Math.atan(Math.tan(fov * RAD / 2) * voll / h) / RAD; } else kamera.clearViewOffset();
    kamera.fov = fov; kamera.aspect = b / voll; kamera.updateProjectionMatrix();
    spiegelGroesse();
  }
  function kapitel(name) {
    kapitelName = name;
    if (F.figur) {
      F.steht = name === 'fett';
      F.zielHoehe = 0; if (F.steht) F.zielDreh = 0;
      if (F.kleid && F.formBereit) F.kleid.setze(F.figur, name === 'fett' ? 'ohne' : 'tank', 'kurz');   // für das Körperfett ohne Oberteil
      if (F.figur.hut) F.figur.hut.visible = true;
    }
  }
  function tafelnZiel(i, sofort) { tafelSel = i; tafeln.forEach((t, j) => { t.ziel = (j - i) * SCHRITT_W; if (sofort) t.winkel = t.ziel; }); }
  // Leistung: schafft das Gerät das Bild nicht, wird gespart – erst an der Boden-Spiegelung (kleiner rechnen, dann aus), danach an der Schärfe.
  // Gemessen wird die Rechenzeit je Bild (im Schnitt über 20 ms) und für die Spiegelung zusätzlich der Abstand zwischen zwei Bildern (im Schnitt über 27 ms = unter etwa 37 Bildern je Sekunde)
  let mess = 0, messN = 0, letzt = 0, takt = 0, taktN = 0;
  const zeichneGemessen = () => {
    const t0 = performance.now(); zeichne(); const d = performance.now() - t0, abstand = t0 - letzt; letzt = t0;
    if (abstand < 100) { takt += abstand; taktN++; }
    if (d > 60) return;
    mess += d; messN++; if (messN < 60) return;
    const langsam = mess / messN > 20, ruckelt = taktN >= 40 && takt / taktN > 27;
    if ((langsam || ruckelt) && spiegel && spiegel.stufe === 2) { spiegel.stufe = 1; spiegel.faktor = 0.35; spiegelGroesse(); }
    else if ((langsam || ruckelt) && spiegel && spiegel.stufe === 1) { spiegel.stufe = 0; spiegel.mats.forEach((m) => { m.envMapIntensity = 0.6; }); }
    else if (langsam && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() * 0.8)); groesse(breite, hoehe, offsetY * 2); }
    mess = 0; messN = 0; takt = 0; taktN = 0;
  };

  const welt3d = {
    zeichne: zeichneGemessen, schritt, groesse, kameraZu, kapitel, tafelnZiel, figurLaden, guideSchritt, fettWerte,
    logoZeigen(an) { if (L) logoZiel = an ? 1 : 0; },
    // Rest-Fehler 09.12.2026: einmal unsichtbar vorzeichnen (Bilder auf die Grafikkarte, Schattierer, Daten der Figur), solange nichts fliegt.
    // Danach zeichnet zeichne() im selben Schritt wieder das echte Bild darüber, man sieht davon nichts. Sonst kostet das erste Bild den Drohnenflug (rund 0,6 s) und das Kapitel „Guide“ (rund 1,4 s).
    ruhig: () => !flug,
    figurZeigen() { if (!F.figur || F.fertig) return; F.fertig = true; F.ein = !tafelGruppe.visible && !still ? 0 : 1; },   // ab jetzt sichtbar; steht die Kamera schon davor, wächst sie kurz auf
    // die großen Bilder der Figur (Haut 2048 px) einzeln auf die Grafikkarte, je eins pro Leerlauf: sonst ein Hänger von fast 2 s auf einmal
    figurBilder() {
      const s = new Set(); if (!F.figur) return [];
      F.figur.gruppe.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap']) if (m[k] && m[k].isTexture) s.add(m[k]); });
      return [...s];
    },
    bildHoch(t) { try { renderer.initTexture(t); } catch (e) { /* dann beim ersten Bild */ } },
    vorwaermen(was) {
      if (flug || (was === 'figur' && !F.figur)) return false;
      const vorStart = performance.now();
      const pos = kamera.position.clone(), bl = blick.clone(), name = kapitelName, sicht = [tafelGruppe.visible, huelle.visible, F.figur ? F.figur.gruppe.visible : false];
      const ziele = was === 'figur' ? [['guide', KAMERA.guide]] : [['drohne', KAMERA.drohne], ['studio', KAMERA.studio]];   // nicht „gym“: dort setzt zeichneHalle die Marken auf der Seite
      renderer.toneMappingExposure = hallenBelichtung;
      for (const [k, z] of ziele) {
        if (was === 'figur') kapitel(k); else kapitelName = k;
        kamera.position.copy(VA(z.pos)); blick.copy(VA(z.ziel)); kamera.lookAt(blick);
        tafelGruppe.visible = huelle.visible = k === 'drohne' || k === 'studio';
        if (F.figur) F.figur.gruppe.visible = F.schatten.visible = !tafelGruppe.visible;
        oben.visible = kamera.position.y < H.hoehe - 0.3;
        zeichneHalle();
      }
      if (was === 'figur') kapitel(name); else kapitelName = name;
      kamera.position.copy(pos); blick.copy(bl); kamera.lookAt(blick);
      tafelGruppe.visible = sicht[0]; huelle.visible = sicht[1]; if (F.figur) F.figur.gruppe.visible = F.schatten.visible = sicht[2];
      oben.visible = kamera.position.y < H.hoehe - 0.3;
      zeichne();
      welt3d.pruef.zeiten['vor-' + was] = [Math.round(vorStart - bauStart), Math.round(performance.now() - vorStart)];   // [wann nach Baubeginn, wie lange] in ms
      return true;
    },
    entsorgen() { if (entsorgt) return; entsorgt = true; if (L) L.weg(); const raeumen = () => { if (spiegel) spiegel.rt.dispose(); umgebung.dispose(); renderer.dispose(); szene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { if (m.map) m.map.dispose(); if (m.envMap) m.envMap.dispose(); m.dispose(); }); } }); };
      if (welt3d.uebersetzt && welt3d.pruef.zeiten.uebersetzt == null) Promise.race([welt3d.uebersetzt, new Promise((ok) => setTimeout(ok, 4000))]).then(raeumen); else raeumen(); /* P2 */ },
    // für Prüfungen
    info: () => ({ kamera: kamera.position.toArray().map((v) => +v.toFixed(2)), blick: blick.toArray().map((v) => +v.toFixed(2)), kapitel: kapitelName, flug: !!flug, figur: !!F.figur, form: F.formBereit, aufrufe: renderer.info.render.calls, dreiecke: renderer.info.render.triangles, pr: renderer.getPixelRatio() })
  };
  welt3d.szene = szene; welt3d.pruef = { renderer, kamera, spiegel, zeiten: { bau: Math.round(performance.now() - bauStart) } };   // nur für Prüfungen
  window.dkStart3d = welt3d;
  kamera.position.copy(VA(KAMERA.drohne.pos)); blick.copy(VA(KAMERA.drohne.ziel)); kamera.lookAt(blick);
  tafelnStellen();
  // Programme im Hintergrund übersetzen, solange das Logo steht (blockiert das Bild nicht): erst die für das Bild, dann die für die Boden-Spiegelung
  // (eigene Fassungen, weil das Spiegelbild ohne Tonwert-Kurve gerechnet wird). Bis die fertig sind, bleibt die Spiegelung aus
  if (L) { try {
    if (renderer.compileAsync) {
      // Wie compileAsync, nur ohne Absturz: Das fragte nach dem Abbau noch die weggeräumten Programme ab („reading 'isReady'“). Weggeräumte gelten hier als fertig (17.12.2026)
      const uebersetzen = () => { const offen = renderer.compile(szene, kamera); return new Promise((ok) => {
        const sehen = () => { offen.forEach((m) => { const p = renderer.properties.get(m).currentProgram; if (!p || p.isReady()) offen.delete(m); }); if (offen.size) setTimeout(sehen, 10); else ok(); };
        if (renderer.extensions.get('KHR_parallel_shader_compile')) sehen(); else setTimeout(sehen, 10); }); };
      const warten = [uebersetzen()];
      if (spiegel) { spiegel.bereit = false; renderer.setRenderTarget(spiegel.rt); warten.push(uebersetzen().then(() => { spiegel.bereit = true; })); renderer.setRenderTarget(null); }
      welt3d.uebersetzt = Promise.all(warten).catch(() => { if (spiegel) spiegel.bereit = true; }).then(() => { welt3d.pruef.zeiten.uebersetzt = Math.round(performance.now() - bauStart); });
    } else renderer.compile(szene, kamera);
  } catch (e) { renderer.setRenderTarget(null); if (spiegel) spiegel.bereit = true; /* zeichnet dann beim ersten Bild */ } }
  return welt3d;
}

/* ---------- Hilfen ---------- */
// Farbe eines Tokens als '#rrggbb' oder 'rgba(…)': der Canvas rechnet jede CSS-Schreibweise um; ungültig → Ersatz
function farbeLesen(name, ersatz) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim(), x = document.createElement('canvas').getContext('2d');
  if (!x) return ersatz;
  x.fillStyle = ersatz; if (v) x.fillStyle = v;
  return x.fillStyle;
}
function hellWert(c) {   // 0 = schwarz, 1 = weiß
  const m = c[0] === '#' ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : (c.match(/[d.]+/g) || [0, 0, 0]).slice(0, 3).map(Number);
  return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255;
}
// Himmel als Kuppel mit Farbverlauf nach der Höhe; unter dem Horizont die Nebelfarbe, so gibt es keine Kante zwischen Meer und Himmel
function himmelKuppel(THREE, S) {
  const geo = new THREE.SphereGeometry(500, 32, 48), pos = geo.attributes.position, farben = [], c = new THREE.Color(), hor = new THREE.Color(S.horizont), st = S.himmel.map((h) => new THREE.Color(h));
  const stufen = [[0, hor], [0.06, st[3]], [0.2, st[2]], [0.45, st[1]], [1, st[0]]];
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 500;
    if (y <= 0) c.copy(hor); else { let k = 1; while (k < stufen.length - 1 && y > stufen[k][0]) k++; const [y0, c0] = stufen[k - 1], [y1, c1] = stufen[k]; c.copy(c0).lerp(c1, Math.min(1, (y - y0) / (y1 - y0))); }
    farben.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(farben, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -10; m.frustumCulled = false; return m;
}
// Umgebung der Halle für den Glanz (gerechnet, kein Bild): dunkler Raum, Lichtbänder an der Decke, Himmel hinter der Glasfront (+z), warmer Schein vom Eingang (−z)
function hallenUmgebung(THREE, renderer, S, nacht) {
  const env = new THREE.Scene(); env.background = new THREE.Color(nacht ? 0x06080d : 0x2b2723);
  const fl = (c, st, b, h, pos, rx = 0, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(st), side: THREE.DoubleSide })); m.position.set(...pos); m.rotation.set(rx, ry, 0); env.add(m); };
  for (const x of [-3.4, -1.2, 1.2, 3.4]) for (const z of [-4.2, -1.4, 1.4, 4.2]) fl(0xfff1dc, nacht ? 10 : 5, 0.14, 1.6, [x, 3.6, z], Math.PI / 2);   // Lichtbänder
  fl(S.himmel[2], nacht ? 1.5 : 2.2, 10, 3, [0, 1.2, 6.5]); fl(S.himmel[1], nacht ? 0.9 : 1.5, 10, 2.6, [0, 4, 6.5]);   // Glasfront zum Meer
  fl(S.warm, nacht ? 0.9 : 0.6, 8, 2.4, [0, 0.4, -6.5]);   // Eingang
  fl(S.warm, nacht ? 0.3 : 0.25, 6, 1.6, [-6.5, 0.2, 0], 0, Math.PI / 2); fl(S.warm, nacht ? 0.3 : 0.25, 6, 1.6, [6.5, 0.2, 0], 0, Math.PI / 2);
  fl(nacht ? 0x0b0d12 : 0x3a3936, 1, 40, 40, [0, -3, 0], Math.PI / 2);   // Boden
  const pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(env, 0.02).texture; pm.dispose();
  env.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return tex;
}
// Wolken: ein Band aus weichen, flachen Flecken auf einer halben Kugel (gerechnet, kein Bild). Nachts dunkle Wolken mit hellerer Unterkante, abends rosa-orange angestrahlt
function wolkenKuppel(THREE, nacht, deckkraft) {
  const t = zeichneTextur(THREE, 1024, 256, (x, b, h) => {
    x.clearRect(0, 0, b, h);
    let s = 29; const z = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const fleck = (cx, cy, rx, ry, farbe) => { for (const dx of [-b, 0, b]) { x.save(); x.translate(cx + dx, cy); x.scale(rx, ry); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, farbe); g.addColorStop(1, farbe.replace(/[\d.]+\)$/, '0)')); x.fillStyle = g; x.beginPath(); x.arc(0, 0, 1, 0, 6.3); x.fill(); x.restore(); } };
    for (let i = 0; i < 34; i++) {
      const hoehe = Math.pow(z(), 1.5), cy = h * (0.955 - 0.4 * hoehe), cx = z() * b, gr = (40 + z() * 110) * (0.5 + 0.9 * hoehe), flach = 0.07 + 0.2 * hoehe;   // die meisten Wolken tief über dem Horizont, dort flach und klein
      for (let k = 0; k < 5; k++) {
        const ox = (z() - 0.5) * gr * 1.6, oy = (z() - 0.5) * gr * flach * 0.8, r = gr * (0.5 + z() * 0.6), a = 0.2 + z() * 0.25;
        fleck(cx + ox, cy + oy + r * flach * 0.35, r, r * flach, nacht ? 'rgba(96,118,170,' + (a * 0.45).toFixed(3) + ')' : 'rgba(255,176,122,' + (a * 0.8).toFixed(3) + ')');   // helle Unterkante
        fleck(cx + ox, cy + oy, r, r * flach, nacht ? 'rgba(7,12,28,' + a.toFixed(3) + ')' : 'rgba(126,98,128,' + (a * 0.8).toFixed(3) + ')');
      }
    }
  });
  t.wrapS = THREE.RepeatWrapping;
  const m = new THREE.Mesh(new THREE.SphereGeometry(470, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: deckkraft, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -9; m.frustumCulled = false; return m;
}
// Flug auf einer Kurve: Zeit → Wegstück. Nahe am Punkt (der Glastür) fliegt die Kamera langsamer, Anfang und Ende bleiben weich
function zeitTabelle(kurve, punkt) {
  const n = 160, zeit = [0]; let uP = -1, best = Infinity;
  for (let i = 0; i <= n; i++) { const d = kurve.getPointAt(i / n).distanceTo(punkt); if (d < best) { best = d; uP = i / n; } }
  if (best > 4) uP = -1;
  for (let i = 1; i <= n; i++) { const u = (i - 0.5) / n, s = uP < 0 ? 1 : 0.3 + 0.7 * Math.min(1, Math.abs(u - uP) / 0.16); zeit.push(zeit[i - 1] + 1 / s); }
  return zeit.map((z) => z / zeit[n]);
}
function wegAnteil(tab, z) {
  if (!tab) return z;
  const n = tab.length - 1; let i = 0; while (i < n - 1 && tab[i + 1] < z) i++;
  return Math.min(1, (i + klemme((z - tab[i]) / ((tab[i + 1] - tab[i]) || 1), 0, 1)) / n);
}
function zeichneTextur(THREE, b, h, malen) {
  const c = document.createElement('canvas'); c.width = b; c.height = h; malen(c.getContext('2d'), b, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function tafelMalen(x, b, h, t, welt) {
  const r = 46;
  const pfad = () => { x.beginPath(); x.moveTo(r, 4); x.arcTo(b - 4, 4, b - 4, h - 4, r); x.arcTo(b - 4, h - 4, 4, h - 4, r); x.arcTo(4, h - 4, 4, 4, r); x.arcTo(4, 4, b - 4, 4, r); x.closePath(); };
  x.clearRect(0, 0, b, h);
  const g = x.createLinearGradient(0, 0, b, h); g.addColorStop(0, 'rgba(18,24,34,.86)'); g.addColorStop(1, 'rgba(10,14,22,.92)');
  pfad(); x.fillStyle = g; x.fill();
  const k = x.createLinearGradient(0, 0, b, 0); k.addColorStop(0, welt.akzent); k.addColorStop(1, welt.akzent2);
  x.lineWidth = 5; x.strokeStyle = k; pfad(); x.stroke();
  x.fillStyle = '#ffffff'; x.textBaseline = 'alphabetic'; x.font = '700 92px ' + SCHRIFT; x.fillText(t.titel, 52, 178);
  x.fillStyle = 'rgba(255,255,255,.72)'; x.font = '500 38px ' + SCHRIFT; x.fillText(t.unter, 54, 240);
  x.fillStyle = welt.akzent2; x.font = '700 36px ' + SCHRIFT; x.fillText('Antippen  →', 54, h - 58);
}
// Geräte als einfache Formen, je Stoff ein Netz für alle Stationen (wenige Zeichenaufrufe)
function bausatz(THREE) {
  const teile = { rahmen: [], polster: [], metall: [], scheibe: [], akzent: [] }, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let gruppe = new THREE.Matrix4();
  return {
    setze(x, z, w) { gruppe = new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), q.clone().setFromAxisAngle(new THREE.Vector3(0, 1, 0), w), new THREE.Vector3(1, 1, 1)); },
    box(stoff, b, h, t, x, y, z, rx = 0, ry = 0, rz = 0) { m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(b, h, t)); teile[stoff].push({ art: 'box', m: gruppe.clone().multiply(m4) }); },
    zyl(stoff, r, l, x, y, z, rx = 0, ry = 0, rz = 0) { m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(r, l, r)); teile[stoff].push({ art: 'zyl', m: gruppe.clone().multiply(m4) }); },
    fertig(szene, M) {
      const geo = { box: new THREE.BoxGeometry(1, 1, 1), zyl: new THREE.CylinderGeometry(1, 1, 1, 18) };
      for (const [stoff, liste] of Object.entries(teile)) for (const art of ['box', 'zyl']) {
        const l = liste.filter((t) => t.art === art); if (!l.length) continue;
        const im = new THREE.InstancedMesh(geo[art], M[stoff], l.length); l.forEach((t, i) => im.setMatrixAt(i, t.m)); szene.add(im);
      }
    }
  };
}
// Sechs Stationen: Kniebeuge-Rack, Bank mit Langhantel, Beinpresse, Kabelturm, Kurzhantel-Ablage, Latzug. Lokale Achsen: Gerät schaut nach +z
function geraet(b, i, x, z, w) {
  b.setze(x, z, w);
  const art = i % 6;
  if (art === 0) {   // Rack mit Langhantel
    for (const sx of [-0.65, 0.65]) for (const sz of [-0.55, 0.55]) b.box('rahmen', 0.08, 2.3, 0.08, sx, 1.15, sz);
    b.box('rahmen', 1.38, 0.08, 0.08, 0, 2.3, -0.55); b.box('rahmen', 1.38, 0.08, 0.08, 0, 2.3, 0.55);
    b.zyl('metall', 0.016, 2.1, 0, 1.45, 0.45, 0, 0, Math.PI / 2); for (const sx of [-0.85, 0.85]) b.zyl('scheibe', 0.22, 0.06, sx, 1.45, 0.45, 0, 0, Math.PI / 2);
    b.box('akzent', 1.5, 0.02, 1.4, 0, 0.01, 0);
  } else if (art === 1) {   // Flachbank mit Ablage
    b.box('polster', 0.32, 0.1, 1.2, 0, 0.45, 0); b.box('rahmen', 0.08, 0.4, 0.08, 0, 0.2, -0.45); b.box('rahmen', 0.08, 0.4, 0.08, 0, 0.2, 0.45);
    for (const sx of [-0.55, 0.55]) b.box('rahmen', 0.07, 1.15, 0.07, sx, 0.58, -0.62);
    b.zyl('metall', 0.016, 1.9, 0, 1.12, -0.6, 0, 0, Math.PI / 2); for (const sx of [-0.75, 0.75]) b.zyl('scheibe', 0.2, 0.05, sx, 1.12, -0.6, 0, 0, Math.PI / 2);
  } else if (art === 2) {   // Beinpresse (schräger Schlitten)
    b.box('rahmen', 0.9, 0.12, 2.0, 0, 0.12, 0); b.box('rahmen', 0.1, 1.1, 0.1, -0.4, 0.62, -0.75, 0.6); b.box('rahmen', 0.1, 1.1, 0.1, 0.4, 0.62, -0.75, 0.6);
    b.box('polster', 0.6, 0.08, 0.7, 0, 0.5, 0.35, -0.45); b.box('polster', 0.6, 0.6, 0.08, 0, 0.75, 0.8, -0.3); b.box('metall', 0.7, 0.5, 0.05, 0, 1.0, -0.95, 0.6);
  } else if (art === 3) {   // Kabelturm
    b.box('rahmen', 0.18, 2.3, 0.18, 0, 1.15, 0); b.box('rahmen', 0.5, 0.12, 0.5, 0, 0.06, 0); b.box('metall', 0.24, 0.9, 0.12, 0, 0.6, 0.12);
    b.zyl('metall', 0.004, 1.6, 0.0, 1.4, 0.35, 0.4, 0, 0); b.box('akzent', 0.26, 0.04, 0.04, 0, 2.2, 0.16);
  } else if (art === 4) {   // Kurzhantel-Ablage
    b.box('rahmen', 1.8, 0.06, 0.45, 0, 0.55, 0, -0.12); b.box('rahmen', 1.8, 0.06, 0.45, 0, 0.9, -0.15, -0.12);
    for (const sx of [-0.85, 0.85]) b.box('rahmen', 0.06, 0.95, 0.5, sx, 0.47, -0.07);
    for (let k = 0; k < 6; k++) { const sx = -0.7 + k * 0.28; b.zyl('scheibe', 0.07, 0.24, sx, 0.64, 0.02, 0, 0, Math.PI / 2); b.zyl('scheibe', 0.06, 0.2, sx, 0.99, -0.13, 0, 0, Math.PI / 2); }
  } else {   // Latzug
    b.box('rahmen', 0.12, 2.4, 0.12, 0, 1.2, -0.4); b.box('rahmen', 0.12, 0.12, 0.9, 0, 2.35, 0.02); b.box('polster', 0.45, 0.1, 0.4, 0, 0.5, 0.25); b.box('polster', 0.4, 0.12, 0.14, 0, 0.82, 0.12);
    b.box('metall', 1.1, 0.03, 0.03, 0, 1.9, 0.42); b.zyl('metall', 0.004, 0.45, 0, 2.12, 0.42, 0, 0, 0); b.box('metall', 0.24, 0.8, 0.12, 0, 0.5, -0.4);
  }
}

/* ---------- DK-Logo in 3D (Devin 08.12.2026: „Matt-Gold-Logo DK, schön verbunden … schöne Beleuchtung von hinten, Glow-Effekt“; Startseite dunkel = Mattgold mit goldbraunem Glühen,
   hell = weißes Relief mit blauem Glühen). Devins Feedback 08.12. abends: „Gold heller“, „Mehr Leuchten“, „K aus dem D“: Der Bogen des D ist zugleich der Stamm des K,
   die zwei K-Arme wachsen aus der rechten Rundung des D, kein eigener K-Stamm. Ein Körper mit Fase. Selbst gezeichnet, keine Schrift, kein Download. ---------- */
// Umriss „K aus dem D“ (Höhe 1, Ursprung unten links): D aus Stamm und Bauch, dazu zwei K-Arme als Streifen durch einen Punkt J in der Rundung.
// Nur die Teile außerhalb des Bauchs zählen; treffen sich die inneren Armkanten außerhalb des Bogens, entsteht dort ein V, sonst ein Stück Bogen.
function logoUmriss(o = {}) {
  const t = o.t ?? 0.217, cx = o.cx ?? 0.349, ro = 0.5, ri = ro - t, cy = 0.5;
  const J = [o.jx ?? 0.73, o.jy ?? 0.5], arm = { w: o.wa ?? 0.19, a: (o.aa ?? 52) * Math.PI / 180 }, bein = { w: o.wl ?? 0.205, a: -(o.al ?? 54) * Math.PI / 180 };
  const kante = (s, seite) => { const u = [Math.cos(s.a), Math.sin(s.a)], n = [-u[1], u[0]]; return { p: [J[0] + n[0] * s.w / 2 * seite, J[1] + n[1] * s.w / 2 * seite], u }; };
  const aufY = (k, y) => [k.p[0] + k.u[0] * (y - k.p[1]) / k.u[1], y];
  const raus = (k) => { const d = [k.p[0] - cx, k.p[1] - cy], b = d[0] * k.u[0] + d[1] * k.u[1], c = d[0] * d[0] + d[1] * d[1] - ro * ro, s = -b + Math.sqrt(b * b - c); return [k.p[0] + k.u[0] * s, k.p[1] + k.u[1] * s]; };
  const winkel = (q) => Math.atan2(q[1] - cy, q[0] - cx);
  const schnitt = (k1, k2) => { const det = k1.u[0] * -k2.u[1] + k2.u[0] * k1.u[1], dx = k2.p[0] - k1.p[0], dy = k2.p[1] - k1.p[1], s = (dx * -k2.u[1] + k2.u[0] * dy) / det; return [k1.p[0] + k1.u[0] * s, k1.p[1] + k1.u[1] * s]; };
  const armOben = kante(arm, 1), armUnten = kante(arm, -1), beinOben = kante(bein, 1), beinUnten = kante(bein, -1);
  const X = schnitt(armUnten, beinOben), V = Math.hypot(X[0] - cx, X[1] - cy) > ro;
  const w = [];
  w.push(['M', 0, 1], ['L', 0, 0]);
  w.push(['A', cx, cy, ro, -Math.PI / 2, winkel(raus(beinUnten))]);
  w.push(['L', ...aufY(beinUnten, 0)], ['L', ...aufY(beinOben, 0)]);
  if (V) w.push(['L', ...X]); else { w.push(['L', ...raus(beinOben)]); w.push(['A', cx, cy, ro, winkel(raus(beinOben)), winkel(raus(armUnten))]); }
  w.push(['L', ...aufY(armUnten, 1)], ['L', ...aufY(armOben, 1)], ['L', ...raus(armOben)]);
  w.push(['A', cx, cy, ro, winkel(raus(armOben)), Math.PI / 2]);
  const loch = [['M', t, 1 - t], ['L', t, t], ['A', cx, cy, ri, -Math.PI / 2, Math.PI / 2]];
  const breite = Math.max(aufY(beinUnten, 0)[0], aufY(armUnten, 1)[0]);
  return { aussen: w, loch, breite, V };
}
// als SVG-Pfad (x·100, y gespiegelt), gleiche Form wie das 3D-Logo
function logoPfad(u) {
  const z = (v) => +(v * 100).toFixed(2), teil = (liste) => liste.map((s) => {
    if (s[0] !== 'A') return s[0] + z(s[1]) + ' ' + z(1 - s[2]);
    const [, cx, cy, r, a0, a1] = s, x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    return 'L' + z(x0) + ' ' + z(1 - y0) + 'A' + z(r) + ' ' + z(r) + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 0 ' + z(x1) + ' ' + z(1 - y1);
  }).join('') + 'Z';
  return teil(u.aussen) + teil(u.loch);
}
const LOGO = { strich: 0.217, tiefe: 0.16, fase: 0.045, gold: [0.89, 0.73, 0.42], form: { jx: 0.74, wa: 0.2, wl: 0.22, aa: 55, al: 55 } };   // Gold etwa #DDB873 (Devin: Mattgold #D4AF62 bis #E2BE78)
const LOGO_U = logoUmriss(LOGO.form), LOGO_PFAD = logoPfad(LOGO_U), LOGO_B = LOGO_U.breite + 0.12;   // LOGO_B: Breite mit Fase und etwas Luft
function logoForm(THREE) {
  const f = new THREE.Shape(), loch = new THREE.Path();
  const zeichne = (ziel, liste) => liste.forEach((s) => { if (s[0] === 'M') ziel.moveTo(s[1], s[2]); else if (s[0] === 'L') ziel.lineTo(s[1], s[2]); else ziel.absarc(s[1], s[2], s[3], s[4], s[5], false); });   // absarc zieht die Linie zum Bogenanfang selbst
  zeichne(f, LOGO_U.aussen); zeichne(loch, LOGO_U.loch); f.holes.push(loch);
  return f;
}
// Glühen hinter dem Logo: Umriss des Logos weich verwischt (shadowBlur geht auch im alten Safari) plus ein runder Schein
const GLUT = { flaeche: 4.6, dunkel: [1, 1, 0.7, 0.42, 0.2, 0.07, 0], hell: [0.8, 0.78, 0.55, 0.33, 0.16, 0.05, 0] };   // Fläche in Logo-Höhen; Helligkeit nach außen (Mitte … Rand), fällt weich ab
function logoGlut(THREE, form, farbe, hell) {
  const n = 512, c = document.createElement('canvas'); c.width = c.height = n;
  const x = c.getContext('2d'), p = form.extractPoints(24), b = LOGO_U.breite, s = n / GLUT.flaeche, ox = n / 2 - b * s / 2, oy = n / 2 + s / 2;
  const hx = farbe.getHex(), rgb = (al) => 'rgba(' + (hx >> 16 & 255) + ',' + (hx >> 8 & 255) + ',' + (hx & 255) + ',' + al + ')';   // getHex gibt sRGB (r/g/b wären linear: zu dunkel und zu satt)
  const kreis = x.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  (hell ? GLUT.hell : GLUT.dunkel).forEach((al, i) => kreis.addColorStop([0, 0.08, 0.18, 0.3, 0.46, 0.68, 1][i], rgb(al)));
  x.fillStyle = kreis; x.fillRect(0, 0, n, n);
  const pfad = () => { x.beginPath(); [p.shape, ...p.holes].forEach((ring) => ring.forEach((q, i) => (i ? x.lineTo : x.moveTo).call(x, ox + q.x * s, oy - q.y * s))); };
  x.save(); x.translate(-n * 4, 0); x.shadowOffsetX = n * 4;   // Umriss außerhalb zeichnen, nur sein Schatten (= Schein) landet im Bild
  [90, 48, 22].forEach((bl) => { x.shadowColor = rgb(hell ? 0.8 : 1); x.shadowBlur = bl; pfad(); x.fillStyle = '#000'; x.fill('evenodd'); });
  x.restore();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
// Umgebung für das matte Gold: ein dunkler Raum mit Lichtflächen (vorn links Hauptlicht, hinten Gegenlicht in der Glut-Farbe)
function logoUmgebung(THREE, renderer, glut, hell) {
  const env = new THREE.Scene(); env.background = new THREE.Color(hell ? 0x9a9ea6 : 0x050506);
  const flaeche = (farbe, st, w, h, pos) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(farbe).multiplyScalar(st), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m); };
  flaeche(0xfff4e6, hell ? 2.2 : 3.2, 5, 3, [-4, 4, 5]);
  flaeche(0xffffff, 0.7, 4, 4, [5, 0.5, 2]);
  flaeche(glut.getHex(), hell ? 1.2 : 3.0, 8, 3, [0, 1, -5]);
  flaeche(glut.getHex(), hell ? 0.8 : 2.0, 3, 6, [-5, 0, -2]); flaeche(glut.getHex(), hell ? 0.8 : 2.0, 3, 6, [5, 0, -2]);
  const pm = new THREE.PMREMGenerator(renderer), tex = pm.fromScene(env, 0.04).texture; pm.dispose();
  env.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return tex;
}
// Eigene kleine Szene: hell (weißer Grund, weißes Relief) oder dunkel (schwarzer Grund, Mattgold). grund und glut sind THREE.Color (aus den Farben der App).
export function logoBauen(THREE, renderer, { hell = false, grund, glut, still = false, verlauf = null } = {}) {
  const szene = new THREE.Scene(); szene.background = grund.clone();
  // Grund als Verlauf (135 Grad wie im CSS: von Ecke zu Ecke, gezeichnet im Seitenverhältnis der Bühne, damit das flache Logo davor ohne Sprung ins 3D-Logo übergeht)
  const vBild = verlauf ? document.createElement('canvas') : null, vTex = vBild ? new THREE.CanvasTexture(vBild) : null;
  if (vTex) { vTex.colorSpace = THREE.SRGBColorSpace; vTex.generateMipmaps = false; vTex.minFilter = THREE.LinearFilter; }
  const vMalen = (b, h, o = 0) => {   // o = so viel Bildschirm liegt über der Bühne (Kopf und Login-Zeile): der Verlauf gilt für den ganzen Bildschirm, hier steht der Ausschnitt darunter
    const n = 512 / Math.max(b, h), w = Math.max(2, Math.round(b * n)), hh = Math.max(2, Math.round(h * n)), oo = o * n, k = w + 'x' + hh + 'x' + Math.round(oo); if (vBild.k === k) return;
    vBild.k = k; vTex.dispose(); vBild.width = w; vBild.height = hh;
    const x = vBild.getContext('2d'), gh = hh + oo, my = gh / 2 - oo, l = (w + gh) / 4, g = x.createLinearGradient(w / 2 - l, my - l, w / 2 + l, my + l); verlauf.forEach((f, i) => g.addColorStop(i / (verlauf.length - 1), f));
    x.fillStyle = g; x.fillRect(0, 0, w, hh); vTex.needsUpdate = true;
  };
  if (vTex) { vMalen(390, 844); szene.background = vTex; }
  const kamera = new THREE.PerspectiveCamera(32, 1, 0.1, 60); szene.add(kamera);
  const deckel = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ ...(vTex ? { map: vTex } : { color: grund }), transparent: true, depthWrite: false, toneMapped: false }));   // Grund als Fläche, damit das Logo über der Halle ausblenden kann
  deckel.renderOrder = -2; kamera.add(deckel);
  const form = logoForm(THREE);
  const geo = new THREE.ExtrudeGeometry(form, { depth: LOGO.tiefe, bevelEnabled: true, bevelThickness: LOGO.fase, bevelSize: LOGO.fase * 0.75, bevelSegments: 6, curveSegments: 32 });
  geo.center();
  const mat = hell ? new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0 })
    : new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...LOGO.gold, THREE.SRGBColorSpace), roughness: 0.72, metalness: 0.35 });   // rau, kaum Spiegel
  mat.transparent = true;
  mat.envMap = logoUmgebung(THREE, renderer, glut, hell); mat.envMapIntensity = hell ? 0.55 : 1.15;
  const logo = new THREE.Mesh(geo, mat);
  const gruppe = new THREE.Group(); gruppe.add(logo); szene.add(gruppe);
  const glutTex = logoGlut(THREE, form, glut, hell);
  const schein = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glutTex, transparent: true, depthWrite: false, toneMapped: false, blending: hell ? THREE.NormalBlending : THREE.AdditiveBlending }));   // toneMapped aus: die Glut bleibt goldbraun bzw. blau statt orange
  schein.scale.setScalar(GLUT.flaeche); schein.position.z = -0.55; gruppe.add(schein);
  // Licht: vorn links oben für Relief und Schatten, hinten seitlich die Kanten in der Glut-Farbe (Gegenlicht)
  szene.add(new THREE.HemisphereLight(0xffffff, hell ? 0x9aa0aa : 0x2a2418, hell ? 1.5 : 0.6));
  const haupt = new THREE.DirectionalLight(0xfff6ea, hell ? 2.3 : 2.4); haupt.position.set(-2.5, 3, 4); szene.add(haupt);
  [-1, 1].forEach((s) => { const r = new THREE.DirectionalLight(glut, hell ? 1.2 : 2.6); r.position.set(3.2 * s, 0.6, -2.4); szene.add(r); });
  let zeit = 0, ziel = { b: 1, h: 1 };
  const lage = () => { gruppe.rotation.y = -0.2 + (still ? 0 : Math.sin(zeit * 0.5) * 0.07); gruppe.rotation.x = 0.06 + (still ? 0 : Math.sin(zeit * 0.37) * 0.025); gruppe.position.y = still ? 0 : Math.sin(zeit * 0.8) * 0.03; };
  lage();
  return {
    szene, kamera, logo, schein, belichtung: hell ? 1.05 : 1.2,
    groesse(b, h, oben = 0, unten = 0, links = 0, ueberBuehne = 0) {   // Logo in die freie Fläche zwischen Kopf und Karte (breit: rechts neben der Karte), rund 62 % der Breite, höchstens 520 px
      ziel = { b, h }; kamera.aspect = b / h;
      const frei = Math.max(80, h - oben - unten), breitePx = Math.min((b - links) * 0.62, 520, frei * LOGO_B * 0.82), d = LOGO_B * h / (breitePx * 2 * Math.tan(16 * RAD));
      kamera.position.set(0, 0, d); kamera.setViewOffset(b, h, -links / 2, (unten - oben) / 2, b, h); kamera.near = d * 0.2; kamera.far = d * 4; kamera.updateProjectionMatrix();
      deckel.position.set(0, 0, -d * 1.8); deckel.scale.set(d * 12, d * 12, 1);
      if (vTex) { vMalen(b, h, ueberBuehne); const vh = 2 * d * 1.8 * Math.tan(16 * RAD); deckel.scale.set(vh * b / h, vh, 1); deckel.position.set(links / 2 / h * vh * -1, (unten - oben) / 2 / h * vh * -1, -d * 1.8); }   // Verlauf: genau so groß wie der Bildschirm
    },
    blende(a) {   // 1 = Logo mit vollem Grund, kleiner = durchsichtig über der Halle
      const voll = a >= 0.999; szene.background = voll ? vTex || grund : null; deckel.visible = !voll; deckel.material.opacity = a; mat.opacity = a; schein.material.opacity = a;
    },
    schritt(dt) { if (still) return false; zeit += dt; lage(); return true; },
    weg() { if (vTex) vTex.dispose(); deckel.geometry.dispose(); deckel.material.dispose(); geo.dispose(); mat.dispose(); if (mat.envMap) mat.envMap.dispose(); glutTex.dispose(); schein.geometry.dispose(); schein.material.dispose(); },
  };
}
