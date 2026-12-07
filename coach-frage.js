// DK Coach — „Coach DK fragen“ (Pilot 07.12.2026, Devins Plan arbeit-coach-ki/PLAN.md): Frage-Knopf im Training und an der Gym-Station.
// Schnellfragen zum Antippen → Antwort direkt aus der Bank als Text, mit eigener Sprachdatei und an der 3D-Figur gezeigt. Freies Tippen ist aus (TIPPEN unten).
// Gesundheit, Schmerz und Unter-18 beantwortet Coach DK nie selbst: feste Antwort und „An Devin senden“ (über das Blatt „Frage an Devin“ in app.js).
// Kein Mikro: Im Browser lässt sich nicht sicherstellen, dass die Erkennung nur im Handy läuft (Datenschutz ist nicht freigegeben). Kein Netz,
// keine Browser-Stimme, kein HTML aus Text, nichts speichern. Die Antworten liegen in coach-bank.js (build.js baut sie aus coach-bank.json).
import { setzeBank, findeAntwort } from './coach-ohr.js';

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
// Freies Tippen (Textfeld + Enter → coach-ohr.js rät, was gemeint ist): AUS. Hauptsitzung 07.12. ~05:55: Auf frischen Sätzen bekamen Krisen- und
// Selbstverletzungs-Sätze einen Übungsvorschlag. Ohne Tippen geht jede Antwort direkt auf einen Bank-Eintrag oder einen festen Text, nichts läuft durch den Matcher.
// Kein anderer Weg schaltet es ein (keine Adresse, nichts Gespeichertes). Umschalten nur hier und nur nach Devins Ja; sicherheit-pruefen.js meldet TIPPEN = true.
export const TIPPEN = false;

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

// Das Blatt. c = { h, oeffneBlatt, schliesseBlatt, uebung: { id, name } | null, zeige(z) → true/false, anDevin(text), toast }
export function blatt(c) {
  const h = c.h, u = c.uebung && c.uebung.id ? c.uebung : null;
  let ton = null, tonAn = true, offen = true;
  try { tonAn = localStorage.getItem('dk_stimme') !== 'aus'; } catch (e) { tonAn = true; }   // Ton aus bei „Coach DK erklärt“ gilt auch hier
  try { ton = new Audio(); ton.preload = 'auto'; } catch (e) { ton = null; }   // im Tipp angelegt: iPhone spielt Ton nur nach einem Tipp
  const stimmeUrl = (f) => new URL('stimme/' + f + '.mp3', location.href).href;
  function tonStopp() { if (ton) { try { ton.pause(); } catch (e) { /* egal */ } } }
  function sprich(f) {   // fehlt die Datei oder lädt sie nicht: nur Text, nie die Browser-Stimme
    tonStopp();
    if (!ton || !tonAn || !f || !offen) return;
    ton.src = stimmeUrl(f);
    try { const p = ton.play(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* still */ }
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
  const tippen = TIPPEN ? h('form', { class: 'cf-tippen', onsubmit: (e) => { e.preventDefault(); getippt(); } }, feld, fragen) : null;
  if (fragen) fragen.addEventListener('click', (e) => { e.preventDefault(); getippt(); });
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
    inhalt.textContent = '';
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
  function getippt() {   // der einzige Weg durch den Matcher, nur mit TIPPEN
    if (!TIPPEN || !feld) return;
    const text = feld.value.trim().slice(0, 200);
    if (!BANK) return;
    if (text.length < 2) { feld.focus(); return; }
    let r;
    try { r = findeAntwort(text, u ? u.id : null); } catch (e) { r = { status: 'unbekannt' }; }
    feld.value = ''; feld.blur();
    antwort(r, text);
  }
  function senden(frage) {
    return h('button', { class: 'knopf haupt cf-senden', type: 'button', text: 'An Devin senden',
      onclick: () => { tonStopp(); zeige(null); anDevin(frage); } });
  }
  function antwort(r, frage) {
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
      rein(kopf, unsicher ? h('p', { class: 'cf-unsicher', text: 'Meinst du das hier? Sonst frag Devin.' }) : null,
        andere ? h('p', { class: 'cf-zu klein leise', text: 'Antwort zur Übung: ' + andere.charAt(0).toUpperCase() + andere.slice(1) }) : null, h('p', { class: 'cf-antwort', text: r.antwort }),
        gezeigt ? h('p', { class: 'cf-farben klein' }, h('span', { class: 'cf-gruen', text: 'Grün = arbeitet' }), ' · ', h('span', { class: 'cf-rot', text: 'Rot = locker lassen' })) : null,
        h('div', { class: 'cf-knoepfe' }, nochmal, zurueck, unsicher ? senden(frage) : null),
        h('p', { class: 'cf-passt klein leise' }, 'Passt nicht ganz? ', h('button', { class: 'cf-link', type: 'button', text: 'Frag Devin', onclick: () => { tonStopp(); zeige(null); anDevin(frage); } })));
      return;
    }
    zeige(null); zeigtModus(false);
    const devin = r && r.status === 'devin';
    const text = devin ? (r.antwort || BANK.fest[r.fest] || BANK.fest.std) : UNBEKANNT;
    sprich(devin ? BANK.festTon && BANK.festTon[r.fest] : BANK.tonUnbekannt);
    rein(kopf, h('p', { class: 'cf-antwort' + (devin ? ' cf-devin' : ''), text }),
      devin ? NUMMERN.filter(([n]) => text.includes(n)).map(([, name, nr]) => h('a', { class: 'knopf cf-notruf' + (nr === '112' ? ' stopp' : ''), href: 'tel:' + nr, text: name })) : null,
      h('div', { class: 'cf-knoepfe' }, senden(frage), zurueck));
  }

  c.oeffneBlatt('Coach DK fragen', u ? u.name : 'Frag zur Übung oder zum Training', [
    h('p', { class: 'cf-hinweis klein' }, h('span', { class: 'cf-ki', text: 'KI' }), hinweis()),
    inhalt, tippen
  ].filter(Boolean), () => { offen = false; tonStopp(); zeige(null); });   // ohne Tippen ist tippen null: nicht als Text „null“ anhängen
  (inhalt.closest('.blatt') || inhalt.parentNode).append(fuss);
  liste();
  bankLaden().then(() => { if (offen && !inhalt.querySelector('.cf-antwort')) liste(); }).catch(() => {
    if (!offen) return;
    inhalt.textContent = '';
    inhalt.append(h('p', { text: 'Coach DK lädt gerade nicht, zum Beispiel ohne Internet. Deine Frage kann trotzdem an Devin gehen.' }),
      h('div', { class: 'cf-knoepfe' }, h('button', { class: 'knopf haupt', type: 'button', text: 'An Devin senden', onclick: () => c.anDevin('Frage an Coach DK' + (u ? ' (' + u.name + ')' : '') + ': ', false) })));
    if (tippen) tippen.hidden = true;
  });
}
