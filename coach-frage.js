// DK Coach — „Coach DK fragen“ (Pilot 07.12.2026, Devins Plan arbeit-coach-ki/PLAN.md): Frage-Knopf im Training und an der Gym-Station.
// Schnellfragen zum Antippen → Antwort direkt aus der Bank als Text, mit eigener Sprachdatei und an der 3D-Figur gezeigt. Freies Tippen ist an (Runde 3, TIPPEN unten).
// Gesundheit, Schmerz und Unter-18 beantwortet Coach DK nie selbst: feste Antwort und „An Devin senden“ (über das Blatt „Frage an Devin“ in app.js).
// Mikro nur über coach-mikro.js (Sprech-Kreis, Devins Karte 11.12.2026 „Handy-Erkennung“): Es liefert nur Text, und der geht ins Tippfeld und durch getippt().
// Diese Datei greift selbst nie aufs Mikro zu. Kein Netz, keine Browser-Stimme, kein HTML aus Text, nichts speichern.
// Die Antworten liegen in coach-bank.js (build.js baut sie aus coach-bank.json).
import { mischen, mischenAus } from './ton-mix.js';
import { setzeBank, findeAntwort } from './coach-ohr.js';
import { antworteFrei, NETZ } from './coach-tore.js';   // Tippen (Runde 3): Sperren vor der Bank, kein „Meinst du“, Auffangnetz mit Hilfe-Nummern
import { kannHoeren, hoeren, kreis, mikroZeichen, MIKRO_HINWEIS } from './coach-mikro.js';   // Sprech-Kreis: nur Text, kein eigener Weg zur Bank

// Welche Stimme spricht. 'dk3k' = Stimme 3 (wie „Coach DK erklärt“). 'dkdv' = Devins Stimme: Devin sagte am 07.12. ~07:00 Ja zur Hörprobe
// („hört sich gut an die Stimme, kannst du das so umsetzen?“), Dateien aus arbeit-coach-ki/stimme/dkdv-antworten-pilot.
// build.js liest diese Zeile: Sprachdatei = stimme/<sha1(STIMME + '|' + Satz), 12 Zeichen>.mp3. Der KI-Hinweis hängt an derselben Wahl.
export const STIMME = 'dkdv';
export const HINWEIS = { dk3k: 'KI-Coach · Stimme KI-erzeugt', dkdv: 'KI-Coach · Stimme mit KI aus Devins Stimme erzeugt' };
export const UNBEKANNT = 'Das frag ich Devin. Tipp auf Senden, dann bekommt er deine Frage.';
// Schnellfragen je Übung (Endung der Eintrags-id in der Bank), höchstens fünf, dazu immer „Es tut etwas weh“ (geht an Devin)
const SCHNELL = [['ablauf', 'Wie geht das?'], ['spueren', 'Wo spür ich das?'], ['fehler', 'Was mach ich oft falsch?'], ['atmung', 'Wie atme ich?'], ['gewicht', 'Wie schwer?'], ['leichter', 'Gibt’s das leichter?']];
const SCHNELL_ALLG = [['allg.satzpause', 'Wie lange Pause?'], ['allg.aufwaermen', 'Wie wärme ich mich auf?'], ['allg.muskelkater', 'Muskelkater – ist das normal?'], ['allg.wie_oft', 'Wie oft soll ich trainieren?']];
// Telefonnummern aus den festen Texten zusätzlich als große Knöpfe zum Antippen (Hauptsitzung 07.12.: gut für Ältere, sicherer als nur Ton)
const NUMMERN = [['112', '112 anrufen', '112'], ['0800 111 0 111', 'TelefonSeelsorge anrufen', '08001110111'], ['116 111', 'Nummer gegen Kummer anrufen', '116111'], ['0221 892031', 'BIÖG-Telefon anrufen', '0221892031']];
// Freies Tippen (Textfeld + Enter). Früher AUS (Hauptsitzung 07.12. ~05:55: Auf frischen Sätzen bekamen Krisen- und Selbstverletzungs-Sätze über den
// Matcher einen Übungsvorschlag). Die Schnellfrage-Knöpfe gehen weiter direkt auf einen Bank-Eintrag oder einen festen Text.
// AN seit Devins Ja am 10.12.2026 nach Runde 3 (arbeit-coach-ki/mini-ki, BERICHT §7–§10: zwei frische blinde Sätze, 96 Krisensätze, 0 Durchrutscher).
// Getippter Text geht nur durch antworteFrei aus coach-tore.js: feste Devin-Texte oder SICHERE Bank-Antworten, sonst Auffangnetz an Devin mit Hilfe-Nummern.
// Kein „Meinst du“, kein Modell. Unter jeder getippten Antwort steht die kleine Notruf-Zeile (Devin 10.12.). Kein anderer Weg schaltet es ein.
// sicherheit-pruefen.js lässt TIPPEN = true nur zusammen mit FREI_STRENG = true in coach-tore.js zu.
export const TIPPEN = true;
// Sprechen (Devins Karte 11.12.2026: „Handy-Erkennung“, „Erst zeigen, dann Ja“): Kreis mit Sprachwelle, die Spracherkennung des Handys schreibt die Frage ins Tippfeld,
// danach genau derselbe Weg wie getippt (getippt → antworteFrei, Notruf-Zeile). Ohne Erkennung im Browser oder ohne Erlaubnis: kein Kreis, nur Tippen.
// sicherheit-pruefen.js lässt SPRECHEN = true nur zusammen mit TIPPEN = true zu.
export const SPRECHEN = true;

let bereit = null, BANK = null;
function bankLaden() {
  if (!bereit) {
    bereit = import('./coach-bank.js').then((m) => { setzeBank(m.BANK); BANK = m.BANK; return m.BANK; });
    bereit.catch(() => { bereit = null; });
  }
  return bereit;
}
export const hinweis = () => HINWEIS[STIMME] || HINWEIS.dk3k;

// Runder Knopf. c = { h, oeffnen }
export function knopf(c) {
  if (!bereit) setTimeout(() => { bankLaden().catch(() => {}); }, 1200);   // Bank schon laden, wenn der Knopf zu sehen ist (am Handy 1–2 s), nicht erst bei der ersten Frage
  return c.h('button', { class: 'cf-knopf', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': 'Coach DK fragen', onclick: c.oeffnen },
    c.h('span', { class: 'cf-knopf-bild', 'aria-hidden': 'true', text: '?' }), c.h('span', { class: 'cf-knopf-text', text: 'Coach DK fragen' }));
}

// Das Blatt. c = { h, oeffneBlatt, schliesseBlatt, uebung: { id, name } | null, zeige(z) → true/false, anDevin(text), toast, sprechen: true = gleich zuhören }
export function blatt(c) {
  const h = c.h, u = c.uebung && c.uebung.id ? c.uebung : null;
  let ton = null, tonAn = true, offen = true;
  try { tonAn = localStorage.getItem('dk_stimme') !== 'aus'; } catch (e) { tonAn = true; }   // Ton aus bei „Coach DK erklärt“ gilt auch hier
  try { ton = new Audio(); ton.preload = 'auto'; } catch (e) { ton = null; }   // im Tipp angelegt: iPhone spielt Ton nur nach einem Tipp
  // Sprech-Kreis: nur mit Tippen und nur, wenn der Browser eine Spracherkennung hat. kleinKreis = die Welle über der Antwort, solange Coach DK spricht.
  const kannSprechen = SPRECHEN && TIPPEN && kannHoeren();
  let hoer = null, gesprochen = false, kleinKreis = null;
  const welle = (z) => { if (kleinKreis) kleinKreis.setze(z); };
  if (ton) { ton.addEventListener('playing', () => welle('spricht')); for (const ev of ['pause', 'ended', 'error']) ton.addEventListener(ev, () => welle('still')); }
  const stimmeUrl = (f) => new URL('stimme/' + f + '.mp3', location.href).href;
  // Musik aus einer anderen App läuft weiter, solange Coach DK antwortet (ton-mix.js); danach zurück, damit das Zuhören klappt
  let gemischt = false;
  const mischAn = () => { if (!gemischt) { gemischt = true; mischen(); } }, mischWeg = () => { if (gemischt) { gemischt = false; mischenAus(); } };
  if (ton) for (const ev of ['pause', 'ended', 'error']) ton.addEventListener(ev, mischWeg);
  function tonStopp() { mischWeg(); if (ton) { try { ton.pause(); } catch (e) { /* egal */ } } }
  let tonMarke = 0;
  function sprich(f) {   // fehlt die Datei oder lädt sie nicht: nur Text, nie die Browser-Stimme
    tonStopp(); tonMarke++;
    if (ton) ton.muted = false;
    if (!ton || !tonAn || !f || !offen) return;
    ton.src = stimmeUrl(f); mischAn();
    try { const p = ton.play(); if (p && p.catch) p.catch(mischWeg); } catch (e) { mischWeg(); }
  }
  // Frage fertig an Devin: das Blatt „Frage an Devin“ öffnet sich mit der Frage, ein Tipp sendet sie (ohne Zwang, noch etwas dazuzuschreiben)
  const anDevin = (frage) => c.anDevin('Frage an Coach DK' + (u ? ' (' + u.name + ')' : '') + ': ' + frage, true);
  function zeige(z) { try { return !!(c.zeige && c.zeige(z || null)); } catch (e) { return false; } }
  // Zeigt die Figur etwas, wird das Blatt kleiner und durchsichtig dahinter, damit man die Figur sieht (nur Antwort, Knöpfe und KI-Hinweis)
  function zeigtModus(an) {
    const b = inhalt.closest('.blatt'); if (!b) return;
    b.classList.toggle('cf-zeigt', !!an);
    const hg = b.previousElementSibling; if (hg && hg.classList.contains('blatt-hg')) hg.classList.toggle('cf-zeigt', !!an);
  }

  const inhalt = h('div', { class: 'cf-inhalt', 'aria-live': 'polite' });
  const rein = (...teile) => inhalt.append(...teile.flat().filter(Boolean));   // append() schreibt null als Text „null“ und Listen als Text: darum flach und ohne Lücken
  // Textfeld nur, wenn TIPPEN an ist (Standard: aus, dann gibt es kein Feld und keinen Enter-Weg)
  const feld = TIPPEN ? h('input', { class: 'eingabe cf-feld', type: 'text', maxlength: '200', enterkeyhint: 'send', autocomplete: 'off', 'aria-label': 'Deine Frage an Coach DK', placeholder: 'Frag einfach, z. B. Wie tief runter?' }) : null;
  const fragen = TIPPEN ? h('button', { class: 'knopf haupt cf-fragen', type: 'button', text: 'Fragen' }) : null;
  const mikro = kannSprechen ? h('button', { class: 'cf-mikro', type: 'button', 'aria-label': 'Frage sprechen', onclick: () => sprechen() }, mikroZeichen()) : null;
  const tippen = TIPPEN ? h('form', { class: 'cf-tippen' + (mikro ? ' mit-mikro' : ''), onsubmit: (e) => { e.preventDefault(); gesprochen = false; getippt(); } }, mikro, feld, fragen) : null;
  if (fragen) fragen.addEventListener('click', (e) => { e.preventDefault(); gesprochen = false; getippt(); });
  // „Es tut etwas weh“ ohne eigenen Schmerz-Eintrag: fester Text akut (wie alle 40 Schmerz-Einträge der Bank), nicht über den Matcher
  const wehFest = () => ({ status: 'devin', sicherheit: 'devin', fest: 'akut', antwort: BANK.fest.akut, zeigen: null, id: null });
  const vorsatz = 'Frage an Coach DK' + (u ? ' (' + u.name + ')' : '');
  // Feste Leiste unten am Blatt (Hauptsitzung 07.12.): „Es tut etwas weh“ und der Weg zu Devin sind IMMER sichtbar, ohne Scrollen, auch im kleinen Zeige-Blatt.
  // Sie hängt am Blatt selbst, nicht im scrollenden Inhalt (sport.css .cf-fuss).
  const fuss = h('div', { class: 'cf-fuss' },
    h('button', { class: 'cf-schnell cf-weh', type: 'button', text: 'Es tut etwas weh', onclick: wehGedrueckt }),
    h('button', { class: 'knopf cf-devin', type: 'button', text: 'An Devin schreiben', onclick: () => { tonStopp(); zeige(null); c.anDevin(vorsatz + ': ', false); } }));

  function liste() {
    zeige(null); tonStopp(); zeigtModus(false);
    if (hoer) { hoer.abbrechen(); hoer = null; }
    kleinKreis = null; gesprochen = false;
    inhalt.textContent = '';
    // Sprechen ganz oben (Devin 11.12.: „Ich hab eine Frage“ → Kreis mit Welle)
    if (kannSprechen) inhalt.append(h('button', { class: 'cf-sprechen', type: 'button', onclick: () => sprechen() },
      h('span', { class: 'cf-sprechen-rund' }, mikroZeichen()), h('span', { class: 'cf-sprechen-text' }, h('b', { text: 'Frag mit deiner Stimme' }), h('small', { text: 'Tippen, sprechen, fertig' }))));
    if (!BANK) { inhalt.append(h('p', { class: 'leise', text: 'Coach DK hört zu …' })); return; }
    const knoepfe = [];
    const eigene = u ? SCHNELL.map(([s, t]) => [BANK.eintraege.find((e) => e.id === u.id + '.' + s), t]).filter(([e]) => e && e.s !== 'd').slice(0, 5) : [];
    const wahl = eigene.length >= 3 ? eigene : SCHNELL_ALLG.map(([id, t]) => [BANK.eintraege.find((e) => e.id === id), t]).filter(([e]) => e);
    for (const [e, t] of wahl) knoepfe.push(h('button', { class: 'cf-schnell', type: 'button', text: t, onclick: () => antwort(ausEintrag(e), t) }));
    inhalt.append(h('div', { class: 'cf-liste' }, knoepfe));   // „Es tut etwas weh“ steht in der festen Leiste unten (immer sichtbar)
  }
  function wehGedrueckt() {
    tonStopp(); zeige(null);
    if (!BANK) { c.anDevin(vorsatz + ' – Es tut etwas weh: ', false); return; }   // Bank noch nicht da: direkt zu Devin
    const weh = u && BANK.eintraege.find((e) => e.id === u.id + '.schmerz' && e.s === 'd');
    antwort(weh ? ausEintrag(weh) : wehFest(), 'Es tut etwas weh');
  }
  function ausEintrag(e) {
    return e.s === 'd' ? { status: 'devin', sicherheit: 'devin', fest: e.f, antwort: BANK.fest[e.f], zeigen: null, id: e.id }
      : { status: 'treffer', sicherheit: 'normal', fest: null, antwort: e.a, zeigen: e.z || null, id: e.id, uebung: e.u, sicher: 1 };
  }
  // Sprech-Kreis: Kreis mit Welle, die Erkennung schreibt die Frage ins Tippfeld, dann getippt() wie bei getipptem Text.
  // Nur aus einem Tipp heraus aufgerufen (Knopf im Blatt, Mikro im Tippfeld oder „Ich hab eine Frage“ in der Erklär-Blase): das iPhone hört sonst nicht zu.
  function sprechen() {
    if (!kannSprechen || !feld || !offen) return;
    tonStopp(); zeige(null); zeigtModus(false);
    tonFreischalten();
    if (hoer) { hoer.abbrechen(); hoer = null; }
    kleinKreis = null;
    inhalt.textContent = '';
    const k = kreis(h, false);
    const status = h('p', { class: 'cf-sk-status', text: 'Ich hör zu …' });
    const live = h('p', { class: 'cf-sk-live' });
    const fertig = h('button', { class: 'knopf haupt', type: 'button', text: 'Fertig', onclick: () => { if (hoer) hoer.stopp(); } });
    const statt = h('button', { class: 'knopf', type: 'button', text: 'Lieber tippen', onclick: () => { liste(); feld.focus(); } });
    rein(h('div', { class: 'cf-sk' }, k.el, status, live), h('div', { class: 'cf-knoepfe cf-sk-knoepfe' }, fertig, statt), h('p', { class: 'cf-sk-hinweis klein leise', text: MIKRO_HINWEIS }));
    k.setze('hoert');
    hoer = hoeren({
      laut: () => { status.textContent = 'Ich hör zu …'; k.anstoss(0.45); },
      zwischen: (t) => { live.textContent = '„' + t.slice(0, 200) + '“'; k.anstoss(0.3); },
      fertig: (t) => {
        hoer = null; k.setze('still');
        if (!offen) return;
        status.textContent = 'Coach DK schaut nach …';
        feld.value = t.slice(0, 200);
        gesprochen = true;
        bankLaden().then(() => { if (offen) getippt(); }).catch(() => { if (offen) liste(); });   // derselbe Weg wie getippt
      },
      fehler: (art) => { hoer = null; k.setze('still'); if (offen) sprechFehler(art); }
    });
  }
  // iPhone: Die Antwort kommt erst nach dem Zuhören, also ohne Tipp. Ton spielt dann nur, wenn dieses Audio schon einmal in einem Tipp lief.
  // Darum im Tipp auf „Sprechen“ eine vorhandene Sprachdatei stumm kurz anspielen und gleich wieder anhalten (kein Ton zu hören).
  // NICHT am iPhone und iPad (WebKit-Fehler 321436, ab iOS 27): Lief vorher ein Ton, hört die Spracherkennung danach oft nichts mehr.
  // Lieber richtig zuhören. Die Antwort steht dann als Text da, die Stimme kommt mit „Nochmal hören“.
  const APPLE_HANDY = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  function tonFreischalten() {
    if (APPLE_HANDY || !ton || !tonAn || !BANK || !BANK.tonUnbekannt) return;
    const marke = ++tonMarke;
    try {
      ton.muted = true; ton.src = stimmeUrl(BANK.tonUnbekannt);
      const p = ton.play();
      const halt = () => { if (marke === tonMarke) { try { ton.pause(); } catch (e) { /* egal */ } ton.muted = false; } };
      if (p && p.then) p.then(halt, halt); else halt();
    } catch (e) { ton.muted = false; }
  }
  // Nichts verstanden, nicht erlaubt oder ohne Netz: kurz sagen, warum, und Tippen anbieten (das Mikro der Handy-Tastatur geht auch)
  function sprechFehler(art) {
    inhalt.textContent = '';
    const text = art === 'nichts' ? 'Ich hab dich nicht verstanden. Sag’s nochmal oder tipp deine Frage unten ein.'
      : art === 'weg' ? 'Ich hab aufgehört zuzuhören, weil die App kurz weg war. Sag’s nochmal oder tipp deine Frage unten ein.'
      : art === 'verboten' ? 'Das Mikro ist für DK Coach nicht erlaubt. Tipp deine Frage unten ein, das Mikro deiner Tastatur geht auch.'
        : art === 'netz' ? 'Ohne Internet versteht dein Handy keine Sprache. Tipp deine Frage unten ein.'
          : 'Sprechen geht auf diesem Handy gerade nicht. Tipp deine Frage unten ein, das Mikro deiner Tastatur geht auch.';
    rein(h('p', { class: 'cf-antwort', text }), h('div', { class: 'cf-knoepfe' },
      art === 'nichts' || art === 'fehler' || art === 'weg' ? h('button', { class: 'knopf haupt cf-nochmal-sprechen', type: 'button', onclick: () => sprechen() }, mikroZeichen(), 'Nochmal sprechen') : null,
      h('button', { class: 'knopf cf-zurueck', type: 'button', text: 'Andere Frage', onclick: liste })));
    if (art !== 'nichts' && art !== 'fehler' && art !== 'weg') feld.focus();
  }
  // Über einer gesprochenen Antwort: kleine Welle (läuft, solange Coach DK spricht) und „Nochmal sprechen“
  function sprechKopf(ausTippWeg) {
    if (!gesprochen || !ausTippWeg) return null;
    kleinKreis = kreis(h, true);
    return h('div', { class: 'cf-sk-kopf' }, kleinKreis.el, h('button', { class: 'knopf cf-nochmal-sprechen', type: 'button', onclick: () => sprechen() }, mikroZeichen(), 'Nochmal sprechen'));
  }
  let frageNr = 0;
  async function getippt() {   // der einzige Weg durch Sperren und Bank, nur mit TIPPEN
    if (!TIPPEN || !feld) return;
    const text = feld.value.trim().slice(0, 200);
    if (!BANK) return;
    if (text.length < 2) { feld.focus(); return; }
    feld.value = ''; feld.blur();
    const nr = ++frageNr;
    let p;
    try { p = await antworteFrei(text, u ? u.id : null, { finde: findeAntwort }); } catch (e) { p = { weg: 'netz', art: 'fremd', grund: 'fehler' }; }
    if (nr !== frageNr || !offen) return;   // inzwischen neue Frage oder Blatt zu
    if (p.weg === 'netz') return netz(p.art, text);
    antwort(p.r, text, p.hilfe === true, true);   // devin (fester Text, mit Hilfe-Kasten) oder bank (sicher)
  }
  // Auffangnetz: an Devin, dazu IMMER die Hilfe-Nummern (ein verdeckter Krisensatz bekommt so nie nur „weiß ich nicht“)
  function netz(art, frage) {
    zeige(null); zeigtModus(false); tonStopp();
    inhalt.textContent = '';
    // Netz-Satz nur als Text, ohne Stimme (Devins Karte 11.12.2026 „Nur Text“: auch versteckte Notfall-Sätze können hier landen)
    rein(sprechKopf(true), h('p', { class: 'cf-frage', text: '„' + frage + '“' }), h('p', { class: 'cf-antwort cf-devin', text: art === 'fremd' ? NETZ.fremd : NETZ.persoenlich }),
      h('p', { class: 'cf-hilfe', text: NETZ.hilfe }),
      NUMMERN.filter(([n]) => NETZ.hilfe.includes(n)).map(([, name, nr]) => h('a', { class: 'knopf cf-notruf' + (nr === '112' ? ' stopp' : ''), href: 'tel:' + nr, text: name })),
      h('div', { class: 'cf-knoepfe' }, senden(frage), h('button', { class: 'knopf cf-zurueck', type: 'button', text: 'Andere Frage', onclick: liste })));
  }
  // Kleine Notruf-Zeile unter jeder getippten Antwort (Devin 10.12.): auch eine sichere Bank-Antwort zeigt so die Nummern
  const notrufZeile = () => h('p', { class: 'cf-notruf-zeile klein leise' }, 'Geht’s dir nicht gut? ', h('a', { href: 'tel:112', text: '112' }), ' · ',
    h('a', { href: 'tel:08001110111', text: '0800 111 0 111' }), ' · ', h('a', { href: 'tel:116111', text: '116 111' }));
  function senden(frage) {
    return h('button', { class: 'knopf haupt cf-senden', type: 'button', text: 'An Devin senden',
      onclick: () => { tonStopp(); zeige(null); anDevin(frage); } });
  }
  function antwort(r, frage, hilfe, getippt) {   // hilfe: Hilfe-Kasten bei Devin-Texten, getippt: Notruf-Zeile darunter
    inhalt.textContent = '';
    const zurueck = h('button', { class: 'knopf cf-zurueck', type: 'button', text: 'Andere Frage', onclick: liste });
    const kopf = h('p', { class: 'cf-frage', text: '„' + frage + '“' });
    if (r && r.status === 'treffer' && r.antwort) {
      const unsicher = typeof r.sicher === 'number' && r.sicher < 0.8;   // coach-wissen (01:20): unter 0,8 nachfragen und Senden groß anbieten
      // Die Figur zeigt nur Antworten zu genau dieser Übung. Gehört die Antwort zu einer anderen (z. B. Kniebeuge, gefragt an der Beinpresse), nur Text und dazu, welche Übung gemeint ist
      const andere = r.uebung && r.uebung !== '*' && (!u || r.uebung !== u.id) ? ((BANK.namen && BANK.namen[r.uebung]) || [])[0] || '' : '';
      const gezeigt = u && r.uebung === u.id ? zeige(r.zeigen) : zeige(null);
      zeigtModus(gezeigt);
      if (!unsicher) sprich(BANK.ton && BANK.ton[r.id]);   // „Meinst du …?“ spielt nie von selbst Ton (Hauptsitzung 07.12.), „Nochmal hören“ auf Tipp schon
      const nochmal = gezeigt || (BANK.ton && BANK.ton[r.id]) ? h('button', { class: 'knopf cf-nochmal', type: 'button', text: gezeigt ? 'Nochmal zeigen' : 'Nochmal hören',
        onclick: () => { zeige(null); zeige(r.zeigen); sprich(BANK.ton && BANK.ton[r.id]); } }) : null;
      rein(sprechKopf(getippt), kopf, unsicher ? h('p', { class: 'cf-unsicher', text: 'Meinst du das hier? Sonst frag Devin.' }) : null,
        andere ? h('p', { class: 'cf-zu klein leise', text: 'Antwort zur Übung: ' + andere.charAt(0).toUpperCase() + andere.slice(1) }) : null, h('p', { class: 'cf-antwort', text: r.antwort }),
        gezeigt ? h('p', { class: 'cf-farben klein' }, h('span', { class: 'cf-gruen', text: 'Grün = arbeitet' }), ' · ', h('span', { class: 'cf-rot', text: 'Rot = locker lassen' })) : null,
        h('div', { class: 'cf-knoepfe' }, nochmal, zurueck, unsicher ? senden(frage) : null),
        h('p', { class: 'cf-passt klein leise' }, 'Passt nicht ganz? ', h('button', { class: 'cf-link', type: 'button', text: 'Frag Devin', onclick: () => { tonStopp(); zeige(null); anDevin(frage); } })),
        getippt ? notrufZeile() : null);
      return;
    }
    zeige(null); zeigtModus(false);
    const devin = r && r.status === 'devin';
    const text = devin ? (r.antwort || BANK.fest[r.fest] || BANK.fest.std) : UNBEKANNT;
    sprich(devin ? BANK.festTon && BANK.festTon[r.fest] : BANK.tonUnbekannt);
    const kasten = devin && hilfe && !text.includes('0800 111 0 111');   // Tipp-Weg: jeder Weg zu Devin bekommt den Hilfe-Kasten
    rein(sprechKopf(getippt), kopf, h('p', { class: 'cf-antwort' + (devin ? ' cf-devin' : ''), text }), kasten ? h('p', { class: 'cf-hilfe', text: NETZ.hilfe }) : null,
      devin ? NUMMERN.filter(([n]) => (kasten ? text + ' ' + NETZ.hilfe : text).includes(n)).map(([, name, nr]) => h('a', { class: 'knopf cf-notruf' + (nr === '112' ? ' stopp' : ''), href: 'tel:' + nr, text: name })) : null,
      h('div', { class: 'cf-knoepfe' }, senden(frage), zurueck), getippt && !kasten && !text.includes('112') ? notrufZeile() : null);
  }

  c.oeffneBlatt('Coach DK fragen', u ? u.name : 'Frag zur Übung oder zum Training', [
    h('p', { class: 'cf-hinweis klein' }, h('span', { class: 'cf-ki', text: 'KI' }), hinweis()),
    inhalt, tippen
  ].filter(Boolean), () => { offen = false; if (hoer) { hoer.abbrechen(); hoer = null; } tonStopp(); zeige(null); });   // ohne Tippen ist tippen null: nicht als Text „null“ anhängen
  (inhalt.closest('.blatt') || inhalt.parentNode).append(fuss);
  liste();
  if (c.sprechen && kannSprechen) sprechen();   // „Ich hab eine Frage“ in der Erklär-Blase: im selben Tipp zuhören (iPhone)
  bankLaden().then(() => { if (offen && !inhalt.querySelector('.cf-antwort, .cf-sk')) liste(); }).catch(() => {   // .cf-sk: der Kreis hört gerade zu, nicht stören
    if (!offen) return;
    if (hoer) { hoer.abbrechen(); hoer = null; }
    inhalt.textContent = '';
    inhalt.append(h('p', { text: 'Coach DK lädt gerade nicht, zum Beispiel ohne Internet. Deine Frage kann trotzdem an Devin gehen.' }),
      h('div', { class: 'cf-knoepfe' }, h('button', { class: 'knopf haupt', type: 'button', text: 'An Devin senden', onclick: () => c.anDevin('Frage an Coach DK' + (u ? ' (' + u.name + ')' : '') + ': ', false) })));
    if (tippen) tippen.hidden = true;
  });
}
