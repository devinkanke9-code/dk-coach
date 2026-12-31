// DK Coach — Basic-Plan (Phase 3, Devins Redesign 15.12.2026, AUFTRAG-DEVIN.md §13): ein fester, leichter Plan, den jeder Besucher ohne Anmeldung ausprobieren kann.
//  - PLAENE ist die einzige Stelle mit den Zahlen. pruefe-basic.js schickt genau diese Zahlen durch den Generator (app/engine.js) und durch die Regeln für unter 18.
//  - Der Weg: Startseite (zwei Karten) → „Wo trainierst du?“ → Übersicht → START → Aufwärmen → Training → Schluss. Keine Fragen, keine Pop-ups.
//  - Das Training läuft im vorhandenen Trainingsfenster von app.js mit der Kennung 'beispiel': Damit gelten alle Sperren des Probetrainings (keine Punkte, kein Rang,
//    kein Verlauf, keine Statistik, nichts an Devin). LAUF.basic ('zuhause' | 'gym') sagt app.js, dass es der Basic-Plan ist.
//  - Gespeichert wird nur dk_lauf, solange das Training läuft. Nach dem Ende ist es weg, ein liegen gebliebenes nach 30 Minuten beim nächsten Öffnen.
// Kein Netz, kein HTML aus Text, kein eigener Zugriff auf den Speicher. app.js gibt die Werkzeuge einmal mit einrichten() herein.

/* ---------- Der Plan ---------- */
// Felder wie im Plan-Link: i = Übung (dazu ein einfacher Name), s = Sätze, w = Wiederholungen, r = Reserve (so viele gingen am Ende noch), p = Pause in Sekunden. dauer = Minuten laut Generator.
// Quellen (Pfade in app/dist/wissen.json):
//   s 2       → regeln.saetze_pro_uebung.min und einstieg [1, 2]; regeln.einstiegsphase.regeln (Woche 1–2: 1–2 Arbeitssätze)
//   w 10–15   → regeln.einstiegsphase.regeln und zielgruppen.jugendliche.intensitaet_hinweis (Einsteiger 10–15); Schnittmenge aller Altersstufen
//   r 4–5     → regeln.einstiegsphase.regeln und regeln.startgewicht_finden.sicherheitsabschlag (Level 1, erste Einheit). Strenger als der Generator (3–4)
//   p         → regeln.intensitaet (Level 1): Grundübung 90–150 s, Ergänzung 60–90 s, wie app/engine.js sie je Übung ausgibt
//   4 Übungen → regeln.uebungen_pro_einheit.richtwert_nach_minuten["30"]
//   Reihenfolge → regeln.reihenfolge (große, mehrgelenkige Übungen zuerst)
//   Aufwärmen → aufwaermen_cardio.aufwaermen.allgemein (5–10 min) und routinen (aufwaermen_ganzkoerper, aufwaermen_unterkoerper), ohne Sprünge
// Änderungen gibt nur Devin frei. Danach immer: node pruefe-basic.js
const AUFWAERMEN = { min: 7, u: [
  { i: 'abkuehlen_gehen_auf_der_stelle', name: 'Auf der Stelle gehen', menge: '3 Minuten', so: ['Heb die Knie abwechselnd und schwing die Arme mit.', 'Geh so, dass du noch locker reden kannst.'] },
  { i: 'armkreisen', name: 'Armkreisen', menge: '10 vor, 10 zurück' },
  { i: 'beinpendel_vor_zurueck', name: 'Beinpendel', menge: '10 je Bein', so: ['Halt dich mit einer Hand an einer Wand fest.', 'Schwing das äußere Bein locker vor und zurück. Fang klein an.'] },
  { i: 'hueftkreisen_stehend', name: 'Hüftkreisen', menge: '8 je Richtung' }
] };
export const PLAENE = {
  zuhause: { name: 'Zu Hause', kurz: 'Ohne Geräte', dauer: 28, stufe: 'Leicht',
    brauchst: ['Stuhl ohne Rollen, an der Wand', 'Freie Wand', 'Matte oder Teppich', 'Handtuch'],
    uebungen: [
      { i: 'aufstehen_vom_stuhl', name: 'Aufstehen vom Stuhl', s: 2, w: [10, 15], r: [4, 5], p: [60, 90] },
      { i: 'wand_liegestuetz', name: 'Liegestütz an der Wand', s: 2, w: [10, 15], r: [4, 5], p: [90, 150] },
      { i: 'glute_bridge', name: 'Becken heben', s: 2, w: [10, 15], r: [4, 5], p: [90, 150] },
      { i: 'bauchlage_latzug_handtuch', name: 'Handtuch-Zug auf dem Bauch', s: 2, w: [10, 15], r: [4, 5], p: [60, 90] }
    ],
    leicht: 'Mach es dir leicht. Hör auf, solange du noch 4 bis 5 Mal schaffen könntest.' },
  gym: { name: 'Im Gym', kurz: '4 einfache Maschinen', dauer: 30, stufe: 'Leicht',
    brauchst: ['Beinpresse', 'Brustpresse', 'Ruder-Maschine mit Brustpolster', 'Beincurl im Sitzen'],
    uebungen: [
      { i: 'beinpresse', name: 'Beinpresse', s: 2, w: [10, 15], r: [4, 5], p: [90, 150] },
      { i: 'brustpresse_maschine', name: 'Brustpresse', s: 2, w: [10, 15], r: [4, 5], p: [90, 150] },
      { i: 'rudern_maschine_brustgestuetzt', name: 'Rudern an der Maschine', s: 2, w: [10, 15], r: [4, 5], p: [90, 150] },
      { i: 'beincurl_sitzend', name: 'Beincurl im Sitzen', s: 2, w: [10, 15], r: [4, 5], p: [60, 90] }
    ],
    leicht: 'Fang mit dem kleinsten Gewicht an. Hör auf, solange du noch 4 bis 5 Mal schaffen könntest.' }   // startgewicht_finden.wege „antasten“
};
export const aufwaermen = AUFWAERMEN;

/* ---------- Die Sätze (Devin gibt sie mit dem Plan frei) ---------- */
export const TEXTE = {
  kennzeichen: 'Basic-Plan für alle, nicht für dich persönlich gemacht.',
  hinweis: ['Nur wenn du gesund bist. Bei Schmerzen, Krankheit oder Schwangerschaft erst zum Arzt.',   // Devins Entscheidung 15.12.2026
    'Ab 14 Jahren. Unter 18 nur mit dem Okay deiner Eltern.',                                          // sicherheit: Stopp-Regel r_unter_14, zielgruppen.jugendliche.einwilligung_eltern
    'Tut etwas weh oder wird dir schwindlig: sofort aufhören.'],                                       // sicherheit.standard_hinweis_plan
  speicher: 'Ohne Konto wird dein Fortschritt nicht dauerhaft gespeichert. Nur bis das Training vorbei ist, merkt sich dieses Handy, wo du bist.',
  ende: 'Ohne Konto ist dein Training jetzt nicht gespeichert. Es ging auch nichts an Devin.',
  beispiel: 'App mit Beispieldaten ansehen',   // früher „Probetraining ansehen“ (Devin, Fragekarte 15.12.2026): nur noch zum Ansehen, trainiert wird mit dem Basic-Plan
  beenden: 'Training jetzt beenden? Ohne Konto wird es nicht gespeichert.',
  pause: 'Das nächste Mal frühestens übermorgen. So erholt sich dein Körper.'   // regeln.split_regeln.mindestabstand_gleicher_muskel_h 48
};

/* ---------- Plan im Format der App ---------- */
const heute = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
export function alsPlan(art) {
  const b = PLAENE[art]; if (!b) return null;
  return { v: 1, id: 'beispiel', basic: art, n: '', z: 'fitness_allgemein', l: 1, s: 'Basic-Plan', d: heute(), importiert: heute(), w: [], ft: [], h: [], ab: [],
    t: [{ n: 'Basic-Plan ' + (art === 'gym' ? 'im Gym' : 'zu Hause'), m: b.dauer, u: b.uebungen.map((u) => ({ i: u.i, nm: u.name, s: u.s, w: u.w.slice(), r: u.r.slice(), p: u.p.slice() })) }] };
}
export const laeuft = (lauf) => !!(lauf && lauf.basic);
// Tipp beim ersten Satz einer Übung, statt „Nimm so viel Gewicht …“ (bei Übungen ohne Gewicht und für Einsteiger falsch)
export const erstTipp = (lauf) => (laeuft(lauf) && PLAENE[lauf.basic] ? PLAENE[lauf.basic].leicht : '');

/* ---------- Zeichen (eigene kleine SVGs) ---------- */
const ZEICHEN = {
  los: ['M8 5.5v13a.6.6 0 0 0 .9.5l10.2-6.5a.6.6 0 0 0 0-1L8.9 5a.6.6 0 0 0-.9.5z'],
  person: ['M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M4.5 20.5a7.5 7.5 0 0 1 15 0'],
  haus: ['M4 11.5L12 4.5l8 7', 'M6 10v9.5h12V10', 'M10 19.5v-5h4v5'],
  hantel: ['M3 10v4', 'M6 7v10', 'M18 7v10', 'M21 10v4', 'M6 12h12'],
  uhr: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 7v5l3 2'],
  liste: ['M9 6h11', 'M9 12h11', 'M9 18h11', 'M4.5 6h.01', 'M4.5 12h.01', 'M4.5 18h.01'],
  leicht: ['M5 19v-4', 'M12 19v-9', 'M19 19V5'],
  herz: ['M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z'],
  zurueck: ['M15 5l-7 7 7 7'], vor: ['M9 5l7 7-7 7'], haken: ['M5 12.5l4.5 4.5L19 7.5']
};
function zeichen(name, klasse) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'bp-zeichen' + (klasse ? ' ' + klasse : ''), fill: name === 'los' ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': '2.2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) s.setAttribute(k, v);
  ZEICHEN[name].forEach((d) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); });
  return s;
}

/* ---------- Verbindung zu app.js ---------- */
let W = null, h = null;
const SEITEN = ['wo', 'zuhause', 'gym', 'warm-zuhause', 'warm-gym'];
let SEITE = '', HEIM = false;
const MERKER_PAUSE = 30 * 60000;   // wie beim Probetraining: 30 Minuten nichts getan = vorbei
const ausVerlauf = (st) => (st && SEITEN.includes(st.basic) ? st.basic : '');
// Einmal beim Start der App. w: { h, UEBUNGEN, buehne(), oeffneBlatt, zeichne, oeffentlich(), imTraining(), lauf(), starten(plan), fortsetzen(), verwerfen(), schliessen(), analyseZiel(), analyseText() }
export function einrichten(w) {
  W = w; h = w.h;
  SEITE = ausVerlauf(history.state);   // Neuladen bleibt auf derselben Seite
  liegenGebliebenes();
  window.addEventListener('popstate', (e) => {
    const st = e.state;
    if (HEIM && ausVerlauf(st)) { HEIM = false; history.go(-(st.tiefe || 1)); return; }   // nach „Fertig“ ganz zurück auf die Startseite
    if (st && !ausVerlauf(st)) return;   // Training oder Blatt: gehört app.js
    const neu = ausVerlauf(st); HEIM = false;
    if (neu === SEITE) return;
    SEITE = neu;
    if (W.oeffentlich() && !W.imTraining()) { W.zeichne(); window.scrollTo(0, 0); }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !W.imTraining() && liegenGebliebenes()) W.zeichne(); });
}
// Ein Basic-Training von früher: beendet oder 30 Minuten nichts getan → weg
function liegenGebliebenes() {
  const l = W.lauf();
  if (!laeuft(l) || (l.phase !== 'fertig' && (W.uhr ? W.uhr() : Date.now()) - Math.max(+l.seit || 0, +l.start || 0) < MERKER_PAUSE)) return false;
  W.verwerfen(); return true;
}
// Nicht mehr auf der öffentlichen Startseite (eingeloggt, Probetraining): Der Basic-Plan mischt sich nicht ein
export function weg() { SEITE = ''; if (W && laeuft(W.lauf())) W.verwerfen(); }
function geh(seite) {
  HEIM = false;
  const st = history.state, tiefe = ausVerlauf(st) ? (st.tiefe || 1) + 1 : 1;
  SEITE = seite; history.pushState({ basic: seite, tiefe }, '');
  W.zeichne(); window.scrollTo(0, 0);
  const t = document.querySelector('#ansicht .bp h1'); if (t) { try { t.focus({ preventScroll: true }); } catch (e) { /* alt */ } }
}

// Minimiertes Basic-Training da? Und: Seite verlassen, ohne ein Training anzufassen (Menü › Einloggen, 25.12.2026)
export const offen = () => { const l = W && W.lauf(); return !!(l && laeuft(l) && l.phase !== 'fertig'); };
export function verlassen() { if (!SEITE) return; SEITE = ''; if (ausVerlauf(history.state)) history.replaceState(null, ''); }
// Überall zurück (31.12.2026, Devin: „dass wir überall einen Zurück haben … richtig schwer, auf die Startseite wieder zu kommen“):
// in einem Schritt auf die Startseite, egal wie tief. Ein laufendes Training bleibt und steht dort als Karte „Dein Training läuft noch“.
// Ein Doppeltipp geht nur einen Schritt: history.back() kommt verzögert, der zweite Tipp verließe sonst die Webseite
let UNTERWEGS = 0;
function einmal(tu) {
  if (Date.now() - UNTERWEGS < 600) return;
  UNTERWEGS = Date.now(); tu();
}
export function heim() {
  const st = history.state;
  if (ausVerlauf(st)) {
    einmal(() => history.go(-(st.tiefe || 1)));   // zeichnen und nach oben: popstate oben
    setTimeout(() => { if (!SEITE || !ausVerlauf(history.state)) return; SEITE = ''; history.replaceState(null, ''); W.zeichne(); window.scrollTo(0, 0); }, 700);   // Netz, falls der Verlauf nicht reicht
    return;
  }
  SEITE = ''; HEIM = !!(st && st.training);   // aus dem Training: app.js geht einen Schritt zurück, dann räumt popstate den Rest ab
}
// Von außen zum Basic-Plan (aus dem Beispiel): auf „Wo trainierst du?“, nur wenn die öffentliche Startseite da ist
export function oeffnen() { if (W.oeffentlich()) geh('wo'); }
// Im Beispiel an der Stelle von „Training starten“. eigener: auf diesem Handy gibt es einen eigenen Plan
export const statt = ({ eigener, tun, dazu }) => h('div', { class: 'bp-statt' },
  h('p', { class: 'bp-klein', text: eigener ? 'Nur zum Ansehen. Zum Trainieren hast du deinen eigenen Plan.' : 'Nur zum Ansehen. Willst du trainieren? Dann nimm den Basic-Plan.' }),
  h('div', { class: 'aktionen' }, h('button', { class: 'knopf haupt', type: 'button', onclick: tun }, zeichen('los'), h('span', { text: eigener ? 'Mein Plan' : 'Testtraining machen' })), dazu));

/* ---------- Startseite: zwei große Karten ---------- */
export function karten() {
  return h('section', { class: 'bp bp-wahl', 'aria-label': 'Was möchtest du machen?' },
    offenKarte(),
    h('button', { class: 'bp-karte bp-karte-haupt', type: 'button', onclick: () => geh('wo') },
      h('span', { class: 'bp-rund' }, zeichen('los')), h('span', { class: 'bp-karte-text' }, h('b', { text: 'Testtraining machen' }), h('span', { text: 'Starte unkompliziert mit einem Basic-Trainingsplan.' })), zeichen('vor', 'bp-pfeil')),
    h('a', { class: 'bp-karte', href: W.analyseZiel() },
      h('span', { class: 'bp-rund' }, zeichen('person')), h('span', { class: 'bp-karte-text' }, h('b', { text: 'Mein persönlicher Plan' }), h('span', { text: 'Starte die Analyse und erhalte einen auf dich abgestimmten Trainingsplan.' })), zeichen('vor', 'bp-pfeil')));
}
// Minimiertes Basic-Training. Klasse rg-offen: app.js setzt den Fokus darauf und lädt solange keine neue Fassung
function offenKarte() {
  const l = W.lauf(); if (!laeuft(l) || l.phase === 'fertig') return null;
  return h('section', { class: 'bp-offen rg-offen', 'aria-label': 'Laufendes Training' },
    h('h2', { text: 'Dein Training läuft noch' }),
    h('p', { text: l.tagName + ' · Übung ' + Math.min(l.ue + 1, l.uebungen.length) + ' von ' + l.uebungen.length }),
    h('button', { class: 'knopf haupt bp-gross bp-los', type: 'button', 'data-ton': 'aus', onclick: mitWelle(() => W.fortsetzen()) /* P1 */ }, zeichen('los'), h('span', { text: 'Weitermachen' })),
    h('button', { class: 'knopf text', type: 'button', onclick: () => { W.verwerfen(); W.zeichne(); }, text: 'Training beenden' }));
}

/* ---------- Seiten ---------- */
// null = normale Startseite
export function seite() {
  if (!SEITE) return null;
  if (SEITE === 'wo') return [wo()];
  const warm = SEITE.startsWith('warm-');
  return [warm ? aufwaermSeite(SEITE.slice(5)) : uebersicht(SEITE)];
}
// Leiste oben, bleibt beim Scrollen stehen: links einen Schritt zurück, daneben direkt zur Startseite. Auf der ersten Seite ist beides dasselbe, also nur ein Knopf
const leisteKnopf = (bild, text, tu, sagt) => h('button', { class: 'knopf text bp-zurueck', type: 'button', 'aria-label': sagt || null, onclick: tu }, zeichen(bild), h('span', { text }));
const zurueckLeiste = (erste) => h('nav', { class: 'bp-leiste', 'aria-label': 'Zurück' }, erste ? leisteKnopf('zurueck', 'Zurück zur Startseite', heim)
  : [leisteKnopf('zurueck', 'Zurück', () => einmal(() => history.back())), leisteKnopf('haus', 'Startseite', heim, 'Zur Startseite')]);
const titel = (text) => h('h1', { tabindex: '-1', text });

function wo() {
  const karte = (art, bild) => h('button', { class: 'bp-karte', type: 'button', onclick: () => geh(art) },
    h('span', { class: 'bp-rund' }, zeichen(bild)), h('span', { class: 'bp-karte-text' }, h('b', { text: PLAENE[art].name }), h('span', { text: PLAENE[art].kurz })), zeichen('vor', 'bp-pfeil'));
  return h('section', { class: 'bp bp-wo' }, zurueckLeiste(true), titel('Wo trainierst du?'), karte('zuhause', 'haus'), karte('gym', 'hantel'), h('p', { class: 'bp-klein', text: TEXTE.kennzeichen }));
}

function uebersicht(art) {
  const b = PLAENE[art], fakt = (z, gross, klein) => h('li', null, zeichen(z), h('b', { text: gross }), h('span', { text: klein }));
  const offen = offenesTraining();
  return h('section', { class: 'bp bp-uebersicht' }, zurueckLeiste(),
    titel(b.name), offen, h('p', { class: 'bp-marke', text: TEXTE.kennzeichen }),
    h('ul', { class: 'bp-fakten' }, fakt('liste', String(b.uebungen.length), 'Übungen'), fakt('uhr', 'etwa 30', 'Minuten'), fakt('leicht', b.stufe, 'für den Anfang')),
    h('div', { class: 'bp-hinweis', role: 'note' }, zeichen('herz'), h('div', null, TEXTE.hinweis.map((t) => h('p', { text: t })))),
    h('section', { class: 'bp-teil' }, h('h2', { text: 'Das brauchst du' }), h('ul', { class: 'bp-dinge' }, b.brauchst.map((x) => h('li', null, zeichen('haken'), h('span', { text: x }))))),
    h('section', { class: 'bp-teil' }, h('h2', { text: 'Deine Übungen' }),
      h('p', { class: 'bp-klein', text: 'Ein Satz ist eine Runde. Tipp auf eine Übung, dann macht die Figur sie dir vor.' }),
      h('ol', { class: 'bp-liste' }, b.uebungen.map((u) => zeile(u.i, u.name, u.s + ' Sätze, je ' + u.w[0] + ' bis ' + u.w[1] + ' Mal')))),
    h('section', { class: 'bp-teil' }, h('h2', { text: 'Gut zu wissen' }), h('p', { class: 'bp-klein', text: b.leicht }), h('p', { class: 'bp-klein', text: TEXTE.speicher })),
    offen ? null : startLeiste('START', 'START: ' + b.name + ', zuerst aufwärmen', () => geh('warm-' + art), 'los'));
}
// Läuft schon etwas? Das eigene Basic-Training: weitermachen. Ein anderes aus einem echten Plan: erst beenden, nie still überschreiben (die Sätze bleiben im Verlauf)
function offenesTraining() {
  const l = W.lauf(), fremd = l && l.phase !== 'fertig' && !laeuft(l) && l.plan !== 'beispiel';
  if (laeuft(l) && l.phase !== 'fertig') return offenKarte();
  return !fremd ? null : h('div', { class: 'bp-offen' },
    h('p', { text: 'Auf diesem Handy ist noch ein anderes Training offen: ' + l.tagName + '.' }),
    h('button', { class: 'knopf bp-gross', type: 'button', onclick: () => { W.verwerfen(); W.zeichne(); }, text: 'Das andere Training beenden' }));
}
// P1 (Runde 3): START ist der runde weiße Knopf aus start-knopf.js. Er führt zum Aufwärmen, die Welle gibt die Seite also gleich wieder frei (seite: true). „Ich bin warm, weiter“ startet das Training
const mitWelle = (tu) => (e) => { const b = e.currentTarget; W.start.klopf(); W.start.welle(b, tu); };
const startLeiste = (text, sagt, tu, bild) => (bild ? h('div', { class: 'bp-start-leiste bp-mit-start' }, W.start.knopf({ h, zustand: 'start', sagt, klasse: 'bp-start', seite: true, tun: tu }))
  : h('div', { class: 'bp-start-leiste' }, h('button', { class: 'knopf haupt bp-start bp-weiter', type: 'button', 'data-ton': 'aus', 'aria-label': sagt, onclick: mitWelle(tu) }, h('span', { text }))));

function aufwaermSeite(art) {
  if (!PLAENE[art]) return uebersicht('zuhause');
  const b = PLAENE[art], offen = offenesTraining();
  if (offen) return h('section', { class: 'bp bp-warm' }, zurueckLeiste(), titel(b.name), offen);   // nach „Minimieren“: nur diese eine Frage
  return h('section', { class: 'bp bp-warm' }, zurueckLeiste(), titel('Zuerst aufwärmen'),
    h('p', { class: 'bp-sagt', text: 'Etwa ' + AUFWAERMEN.min + ' Minuten. Mach alles der Reihe nach.' }),
    h('p', { class: 'bp-marke', text: 'Danach: ' + b.leicht }),   // hier kommt jeder vorbei: gegen zu schweres Gewicht
    h('ol', { class: 'bp-liste' }, AUFWAERMEN.u.map((u) => zeile(u.i, u.name, u.menge, u.so))),
    startLeiste('Ich bin warm, weiter', 'Ich bin warm, weiter zum Training', () => W.starten(alsPlan(art))));
}

function zeile(id, name, menge, so) {
  const d = W.UEBUNGEN[id] || {};
  return h('li', null, h('button', { class: 'bp-uebung', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': name + ', ' + menge + '. In 3D ansehen', onclick: () => uebungsBlatt(id, name, menge, so) },
    h('span', { class: 'mini3d', 'aria-hidden': 'true', 'data-vorschau': d.a ? id : '' }), h('span', { class: 'bp-uebung-text' }, h('b', { text: name }), h('span', { text: menge })), h('span', { class: 'bp-ansehen', 'aria-hidden': 'true' }, zeichen('los'))));
}
function uebungsBlatt(id, name, menge, so) {
  const d = W.UEBUNGEN[id], b = W.buehne();
  const liste = (t, l) => (l && l.length ? h('div', { class: 'blatt-abschnitt' }, h('b', { text: t }), h('ul', null, l.map((x) => h('li', { text: x })))) : null);
  let zu = false;
  W.oeffneBlatt(name, menge, [b.el, liste('So geht’s', so || d.t), so ? null : liste('Darauf achten', d.f), d.v && d.v.length ? h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Vorsicht' }), h('p', { text: d.v.join(' ') })) : null], () => { zu = true; b.weg(); });
  if (!zu) Promise.resolve(b.zeige(d)).catch(() => {});
}

/* ---------- Schluss ---------- */
const uhr = (sek) => Math.floor(sek / 60) + ':' + String(Math.round(sek % 60)).padStart(2, '0');
export function schluss(r) {   // r: Ergebnis des Trainings (app.js ergebnis())
  const saetze = r.u.reduce((s, u) => s + u.z.length, 0), ganz = r.st !== 'abgebrochen';
  const zahl = (klein, gross) => h('div', null, h('small', { text: klein }), h('b', { text: gross }));
  const haken = h('div', { class: 'tm-haken gross' }, zeichen('haken'));
  return [h('nav', { class: 'bp-leiste', 'aria-label': 'Zurück' }, leisteKnopf('zurueck', 'Zurück zur Startseite', fertig)),
    h('div', { class: 'tm-feier tm-schluss' }, ganz ? haken : null, h('h1', { class: 'tm-name', text: ganz ? 'Geschafft!' : 'Für heute Schluss' }), h('p', { class: 'tm-spruch', text: ganz ? 'Stark. Du hast den Basic-Plan gemacht.' : 'Alles gut. Jeder Anfang zählt.' })),
    h('div', { class: 'tm-sum' }, zahl('Dauer', uhr(Math.max(0, r.e - r.s) / 1000)), zahl('Sätze', String(saetze)), zahl('Übungen', String(r.u.length))),
    h('p', { class: 'bp-klein', text: (saetze ? TEXTE.pause + ' ' : '') + TEXTE.ende }),
    h('button', { class: 'knopf haupt tm-gross bp-fertig', type: 'button', onclick: fertig, text: 'Fertig' }),
    h('section', { class: 'block bp-analyse' }, h('h2', { text: 'Willst du einen Plan nur für dich?' }),
      h('p', { class: 'bp-klein', text: 'Freiwillig und kostenlos: Beantworte ein paar Fragen zu dir und deinem Ziel.' }),
      h('a', { class: 'knopf tm-gross', href: W.analyseZiel(), text: W.analyseText() }))];
}
function fertig() { SEITE = ''; HEIM = true; W.schliessen(); window.scrollTo(0, 0); }
