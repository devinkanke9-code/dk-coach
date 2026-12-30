/* DK Coach – kurze Analyse (Coaching-Anfrage) unter /analyse/ (seit 27.11.2026, neu mit Devins fünf Fragen seit 13.12.2026, Auftrag 16)
 * Devin (Sprachnachricht 13.12.2026): „Ein einfaches Analysesystem. Daraus entsteht ein Trainingsplan, der zum Kunden passt.“ Die Fragen in seiner Reihenfolge:
 *   1 Wie kann ich dich kontaktieren? · 2 Was willst du mit dem Plan erreichen? · 3 Was steht dir gerade im Weg? · 4 Ist es dir wert, Sachen aufzugeben?
 *   5 Hast du Beschwerden? (Körperstellen zum Antippen) → Zusammenfassung → „Coaching anfragen“.
 * Beschwerden sind Gesundheitsangaben: Die Körperstellen kommen erst nach dem Einwilligungs-Häkchen (EW_BESCHWERDEN, Vorbild EW_TEXT in app.js). Ohne Häkchen bleibt die
 * Frage leer, die Anfrage geht trotzdem. Haken weg = angetippte Stellen und Text weg, auch vom Handy. „Schmerzen“ steht darum nicht bei Frage 3.
 * Kein Preis, kein „gratis“, kein Kurs auf dieser Seite. Kein Plan ohne Devin: Die Trainer-Seite legt daraus nur einen Kunden an, nie über den Autopiloten.
 * Nachricht: Abschnitte in GROSSBUCHSTABEN wie bisher (Trainer-Seite anfrageLesen), KONTAKT immer zuletzt (gilt ein Abschnitt doppelt, zählt der letzte). Listen mit „; “.
 *   Freitexte stehen auf einer Zeile (Zeilenumbrüche werden Leerzeichen): So kann niemand einen Abschnitt oder eine Einwilligung vortäuschen.
 * Versand: ohne eigenes Skript (kontakt.json → anfrage_skript) öffnet „Coaching anfragen“ die Mail-App. Das sagt die Seite vorher, und die Bestätigung erscheint erst,
 * wenn die Person selbst sagt, dass sie die Mail abgeschickt hat. Mit Skript zählt nur die Antwort { ok: true }. Das Google-Skript bleibt unverändert (art anfrage, v 1).
 * Betreff und Text enthalten bewusst weder „Analyse für“ noch „DK-Analyse“: Die Trainer-Seite (Gmail-Eingang, Autopilot) macht daraus nie einen Plan.
 * Zweite Fassung (Devin, Sprachnachricht 13.12.2026, nach den Bildern): Ziel „Athletisch aufbauen“ oder „Bodybuilding“ klar wählbar (Werte wie bisher, nur neue Texte),
 *   und vor der Zusammenfassung „Kurz nachgefragt“: nur mit Häkchen und angetippten Stellen. Je Stelle „Stimmt das so?“ (Ja / Doch nicht), dann seit wann, wann, wie stark
 *   (freiwillig) und ob ein Warnzeichen dabei ist (wissen/daten/regeln_training.json → anfrage_nachfrage, A-Lizenz Modul 09 und sicherheit.json). Bei einem Warnzeichen
 *   steht ein ruhiger Satz: ärztlich abklären lassen, Devin meldet sich persönlich. Keine Diagnose, nur Antippen, kein Pflicht-Freitext. */
/* Schutz vor Doppeltipps (30.12.2026), für beide Analysen. „Weiter“ und „Coaching anfragen“ liegen an derselben Stelle: Wer schnell zweimal tippte, übersprang die Frage nach
 * Beschwerden und schickte ab, ohne die Zusammenfassung zu sehen. Darum gilt kurz nach einem Seitenwechsel kein Tipp, und die Knöpfe unten nehmen nur einen Tipp auf einmal an.
 * Tippt jemand schnell weiter (Abstand unter 0,35 s), zählt die ganze Serie an dieser Stelle nicht, bis eine kurze Pause kommt. */
(function () {
  'use strict';
  var box = document.getElementById('inhalt'), RUHE = 450, SERIE = 350, seite = null, neu = -1e9, unten = -1e9, zuletzt = -1e9, serie = false, x = 0, y = 0;
  if (!box || !window.MutationObserver) return;
  new MutationObserver(function () {
    var t = document.getElementById('titel'), name = t ? t.textContent : '';
    if (name === seite) return;
    if (seite !== null) neu = performance.now();
    seite = name;
  }).observe(box, { childList: true });
  document.addEventListener('click', function (e) {
    var ziel = e.target.closest ? e.target.closest('button, a, label, input, summary') : null, jetzt = performance.now(); if (!ziel) return;
    var fuss = box.contains(ziel) && !!ziel.closest('.fuss');
    var schnell = jetzt - zuletzt < SERIE && jetzt - zuletzt > 5 && Math.abs(e.clientX - x) + Math.abs(e.clientY - y) < 60; zuletzt = jetzt; x = e.clientX; y = e.clientY;   // unter 5 ms: derselbe Tipp (Beschriftung und ihr Feld)
    serie = serie && schnell;
    var ruhe = fuss && /Stimmt alles/.test(seite || '') ? 1200 : RUHE;   // Absenden lässt sich nicht zurückholen: erst, wenn die Zusammenfassung wirklich zu sehen war
    if (serie || jetzt - neu < ruhe || (fuss && jetzt - unten < RUHE)) { serie = true; e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (fuss) unten = jetzt;
  }, true);
})();
(function () {
  'use strict';
  var KEY = 'dk_anfrage1', MAIL_RE = /^[^\s@<>()",;:\\]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

  // Antworten, Texte wie in wissen/daten/anamnese.json (die Trainer-Seite liest sie über diese Texte zurück; app/pruefe-analyse-neu.js prüft, dass sie gleich bleiben)
  // Ziel (Devin 13.12.2026: „bist du Athlet, willst du athletisch aufbauen? Oder willst du spezifisch Bodybuilding machen“): Werte wie bisher, darum gelten alte Entwürfe weiter.
  // Die Trainer-Seite liest den Text (ANFRAGE_ZIEL): Athletisch aufbauen → Ziel Kraft mit Vorlage Athletik, Bodybuilding → Ziel Muskelaufbau. Dritter Eintrag: kleine Zeile darunter.
  var ZIELE = [['athletik', 'Athletisch aufbauen', 'Kräftig, schnell und sportlich, wie ein Athlet'], ['muskelaufbau', 'Bodybuilding', 'Gezielt Muskeln aufbauen, für Form und Masse'],
    ['fettabbau', 'Abnehmen'], ['kraft', 'Stärker werden'], ['fitness', 'Fitter und gesünder werden'], ['beweglichkeit', 'Beweglicher werden'], ['ausdauer', 'Mehr Ausdauer'],
    ['unsicher', 'Ich bin mir noch unsicher']];
  var SCHWERPUNKT = [['training', 'Training'], ['ernaehrung', 'Ernährung'], ['beides', 'Training und Ernährung']];
  var HINDERNISSE = [['zeit', 'Zu wenig Zeit'], ['motivation', 'Nach ein paar Wochen war die Luft raus'], ['wissen', 'Wusste nicht, was ich machen soll'], ['allein', 'Allein keine Lust'],
    ['gym_unsicher', 'Unsicher im Gym'], ['stress', 'Stress, Job oder Schule'], ['schichten', 'Schichtarbeit, wechselnde Zeiten'], ['geld', 'Geld'], ['nichts', 'Nichts, ich lege einfach los']];
  var BEHALTEN = [['lieblingsessen', 'Lieblingsessen und Essen gehen'], ['suesses', 'Süßes und Snacks'], ['wochenende', 'Feiern am Wochenende'], ['freunde_familie', 'Zeit mit Freunden und Familie'],
    ['anderer_sport', 'Meinen anderen Sport'], ['ausschlafen', 'Ausschlafen'], ['freie_abende', 'Freie Abende'], ['nichts', 'Nichts, ich ziehe alles durch']];
  var KONTAKTWEG = [['mail', 'E-Mail'], ['whatsapp', 'WhatsApp'], ['instagram', 'Instagram']];
  // Körperstellen zum Antippen: [id, Name, Ansicht (v = vorne, h = hinten), Punkte auf der Figur (x, y im Raster 100 × 200)]. Links und rechts = eine Antwort.
  // Die Trainer-Seite macht aus jedem Namen eine Beschwerde wie im Gesundheits-Check (app/src/index.html → ANFRAGE_STELLEN), unbekannt = Sonstiges.
  var STELLEN = [['schulter', 'Schulter', 'v', [[32, 36], [68, 36]]], ['brust', 'Brust', 'v', [[50, 47]]], ['ellbogen', 'Ellbogen', 'v', [[20, 66], [80, 66]]],
    ['bauch', 'Bauch', 'v', [[50, 72]]], ['handgelenk', 'Handgelenk oder Hand', 'v', [[16, 97], [84, 97]]], ['huefte', 'Hüfte oder Leiste', 'v', [[38, 94], [62, 94]]],
    ['oberschenkel_vorne', 'Oberschenkel vorne', 'v', [[41, 121], [59, 121]]], ['knie', 'Knie', 'v', [[41, 146], [59, 146]]], ['fuss', 'Sprunggelenk oder Fuß', 'v', [[41, 187], [59, 187]]],
    ['nacken', 'Nacken', 'h', [[50, 27]]], ['oberer_ruecken', 'Oberer Rücken', 'h', [[50, 47]]], ['oberarm', 'Oberarm', 'h', [[22, 48], [78, 48]]],
    ['unterer_ruecken', 'Unterer Rücken', 'h', [[50, 78]]], ['gesaess', 'Gesäß', 'h', [[41, 101], [59, 101]]], ['oberschenkel_hinten', 'Oberschenkel hinten', 'h', [[41, 126], [59, 126]]],
    ['wade', 'Wade', 'h', [[41, 162], [59, 162]]]];
  // Einwilligung zu Beschwerden (Vorschlag 13.12.2026, gebaut wie EW_TEXT in app.js; Devin gibt den Wortlaut frei, siehe BERICHT.md)
  var EW_BESCHWERDEN = 'Ich bin einverstanden, dass Devin meine Angaben zu Beschwerden nur nutzt, um mir zu antworten und mein Training sicher zu planen. Sie gehen mit meiner Anfrage über Google (Gmail) an Devin. Devin speichert sie in seiner Trainer-Seite bei claude.ai (Anthropic), und beim Auswerten hilft ihm eine KI (Claude von Anthropic). Die Anbieter sitzen auch in den USA, meine Daten können also dort verarbeitet werden. Bin ich unter 18, sind meine Eltern einverstanden. Widerrufen kann ich jederzeit per Mail an Devin.';
  // Kurz nachgefragt (zweite Fassung 13.12.2026). Texte und Grenzen wie in wissen/daten/regeln_training.json → anfrage_nachfrage (app/pruefe-analyse-neu.js prüft, dass sie gleich sind).
  // Warnzeichen nach A-Lizenz Modul 09 und sicherheit.json (beschwerden → arzt, erste_hilfe_verletzung): Ruhe- oder Nachtschmerz, Taubheit oder Kribbeln, Ausstrahlen,
  // Unfall oder Sturz, deutliche Schwellung, Gelenk blockiert oder knickt weg, Stärke ab 6 von 10 (Schmerz-Ampel rot). Keine Diagnose: nur der Satz, es ärztlich abklären zu lassen.
  var NF_STIMMT = [['ja', 'Ja'], ['nein', 'Doch nicht']];
  var NF_SEIT = [['kurz', 'Unter 2 Wochen'], ['mittel', '2 bis 6 Wochen'], ['lang', 'Länger als 6 Wochen']];
  var NF_WANN = [['bewegung', 'Nur bei bestimmten Bewegungen'], ['alltag', 'Auch im Alltag'], ['ruhe', 'Auch in Ruhe oder nachts']];
  var NF_DAZU = [['taub', 'Taubheit oder Kribbeln'], ['ausstrahlen', 'Es strahlt in Arm oder Bein aus'], ['unfall', 'Es kam nach einem Unfall oder Sturz'],
    ['schwellung', 'Es ist deutlich geschwollen'], ['gelenk', 'Das Gelenk blockiert, knickt weg oder hat weniger Kraft'], ['nichts', 'Nichts davon']];
  var NF_WARN = { wann: ['ruhe'], dazu: ['taub', 'ausstrahlen', 'unfall', 'schwellung', 'gelenk'], staerke_ab: 6 };
  var NF_TEXT = { danke: 'Danke, dass du mir das sagst. Ich schaue mir das persönlich an, bevor ich deinen Plan baue.', arzt: 'Bitte lass das vorher ärztlich abklären. Ich melde mich persönlich bei dir.',
    persoenlich: 'Deine Beschwerden schaue ich mir persönlich an, bevor ich deinen Plan baue.' };
  // Ausführlicher (Devin 24.12.2026: „ein paar mehr Fragen“): „Über dich“ und „Dein Training“. Wortlaut wie in der ausführlichen Analyse.
  var ALLTAG = [['sitzend', 'Meist sitzend'], ['gemischt', 'Gemischt'], ['stehend_gehend', 'Viel stehen und gehen'], ['koerperlich_schwer', 'Körperlich schwere Arbeit']];
  var ERFAHRUNG = [['nie', 'Noch nie'], ['bis6', 'Bis 6 Monate'], ['bis12', '6 bis 12 Monate'], ['bis36', '1 bis 3 Jahre'], ['mehr', 'Über 3 Jahre']];
  var TAGE = [2, 3, 4, 5, 6].map(function (z) { return [z, z + '×']; });
  var MINUTEN = [30, 45, 60, 75, 90].map(function (z) { return [z, z + ' Min']; });
  var ORTE = [['zuhause', 'Zuhause'], ['gym', 'Im Gym'], ['beides', 'Beides']];
  var ZAHLEN = { alter: [14, 90, 'Bitte trag dein Alter ein (14 bis 90).', true], groesse: [120, 220, 'Die Größe bitte in cm, zum Beispiel 175.'], gewicht: [30, 250, 'Das Gewicht bitte in kg, zum Beispiel 70.'] };
  // frage: zählt bei „Frage n von 7“; „Kurz nachgefragt“ kommt nur, wenn es nötig ist (noetig), und zählt nicht als Frage
  var SCHRITTE = [{ art: 'kontakt', titel: 'Kontakt', frage: true }, { art: 'ziel', titel: 'Dein Ziel', frage: true }, { art: 'du', titel: 'Über dich', frage: true }, { art: 'training', titel: 'Dein Training', frage: true }, { art: 'weg', titel: 'Was dich bremst', frage: true },
    { art: 'aufgeben', titel: 'Dein Einsatz', frage: true }, { art: 'beschwerden', titel: 'Beschwerden', frage: true }, { art: 'nachfrage', titel: 'Kurz nachgefragt' },
    { art: 'uebersicht', titel: 'Zusammenfassung' }];
  var ALT_ZIEL = { muskeln: 'muskelaufbau', abnehmen: 'fettabbau', staerker: 'kraft', fitter: 'fitness', regelmaessig: 'fitness', unsicher: 'unsicher' };   // Entwurf der alten Anfrage (v 1)

  function label(liste, w) { for (var i = 0; i < liste.length; i++) if (liste[i][0] === w) return liste[i][1]; return ''; }
  function labels(liste, ws) { return [].concat(ws || []).map(function (w) { return label(liste, w); }).filter(Boolean); }
  function leer(v) { return v == null || v === '' || (Array.isArray(v) && !v.length); }
  function zeile(v, max) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || 600); }   // Freitext für die Nachricht: eine Zeile, begrenzt (Skript nimmt bis 8000 Zeichen)

  var O, inhalt, zu, A = {}, S = { schritt: 0, gesendet: false, weg: null, t: null, mailGeoeffnet: false, sendFehler: false, vonUebersicht: false, raus: false };

  function h(tag, attr) {
    var el = document.createElement(tag);
    Object.keys(attr || {}).forEach(function (k) {
      var v = attr[k]; if (v == null || v === false) return;
      if (k === 'text') el.textContent = v; else if (k === 'class') el.className = v; else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v; else if (k === 'checked' || k === 'disabled' || k === 'hidden') el[k] = !!v; else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) [].concat(arguments[i]).forEach(function (c) { if (c != null && c !== false) el.append(c.nodeType ? c : String(c)); });
    return el;
  }
  function svg(tag, attr) { var el = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.keys(attr || {}).forEach(function (k) { el.setAttribute(k, attr[k]); }); return el; }
  function toast(t) {
    var alt = document.querySelector('.toast'); if (alt) alt.remove();
    var el = h('div', { class: 'toast', role: 'status', text: t }); document.body.append(el); setTimeout(function () { el.remove(); }, 3800);
  }
  function laden() {
    try { ausEntwurf(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (e) { /* kein Speicher: neu anfangen */ }
  }
  function ausEntwurf(d) {   // Entwurf (v 2) oder alte Anfrage (v 1) übernehmen; auch für app/pruefe-analyse-neu.js
    if (d && d.v === 2 && d.a && typeof d.a === 'object') {
      A = d.a; S.schritt = Math.max(0, +d.schritt || 0); S.gesendet = !!d.gesendet; S.weg = d.weg || null; S.t = +d.t || null;
    } else if (d && d.v === 1 && d.a && typeof d.a === 'object') {   // alte Anfrage (bis 13.12.2026): Kontakt und Ziel mitnehmen, sonst neu anfangen
      var alt = d.a; A = {};
      ['vorname', 'weg', 'kontakt'].forEach(function (k) { if (typeof alt[k] === 'string' && alt[k].trim()) A[k] = alt[k]; });
      if (ALT_ZIEL[alt.ziel]) A.ziel = ALT_ZIEL[alt.ziel];
      S.gesendet = !!d.gesendet; S.t = +d.t || null; S.weg = d.weg || null; S.schritt = S.gesendet ? stelle('uebersicht') : 1;
    }
    if (!label(KONTAKTWEG, A.weg)) delete A.weg;
    if (S.gesendet && S.t && Date.now() - S.t > 30 * 864e5) { localStorage.removeItem(KEY); A = {}; S.schritt = 0; S.gesendet = false; S.t = null; S.weg = null; }   // 30 Tage nach dem Senden: weg vom Handy
    if (A.ew_b !== true) ohneBeschwerden(); else nachfrageAufraeumen();
  }
  function speichern() { try { localStorage.setItem(KEY, JSON.stringify({ v: 2, a: A, schritt: S.schritt, gesendet: S.gesendet, weg: S.weg, t: S.t })); } catch (e) { /* ohne Speicher geht es trotzdem */ } }
  function aendern() { S.gesendet = false; S.t = null; S.mailGeoeffnet = false; speichern(); }
  function ohneBeschwerden() { delete A.ew_b; delete A.stellen; delete A.b_keine; delete A.b_text; ohneNachfrage(); }   // ohne Häkchen keine Gesundheitsangaben, auch nicht im Entwurf
  function ohneNachfrage() { delete A.nf_ok; delete A.nf_seit; delete A.nf_wann; delete A.nf_staerke; delete A.nf_dazu; }
  function nachfrageAufraeumen() {   // nur Antworten zu Stellen, die noch angetippt sind; ohne Stellen (oder „Keine Beschwerden“) keine Nachfrage
    if (!noetig('nachfrage')) { ohneNachfrage(); return; }
    var ok = [].concat(A.nf_ok || []).filter(function (x) { return [].concat(A.stellen || []).indexOf(x) >= 0; });
    if (ok.length) A.nf_ok = ok; else delete A.nf_ok;
  }
  function stelle(art) { for (var i = 0; i < SCHRITTE.length; i++) if (SCHRITTE[i].art === art) return i + 1; return 1; }
  function noetig(art) { return art !== 'nachfrage' || (A.ew_b === true && A.b_keine !== true && stellenNamen().length > 0); }
  function naechste(n) { var i = n + 1; while (i < SCHRITTE.length && !noetig(SCHRITTE[i - 1].art)) i++; return i; }
  function vorige(n) { var i = n - 1; while (i > 1 && !noetig(SCHRITTE[i - 1].art)) i--; return i; }

  /* ---------- Bausteine ---------- */
  function kopf(st, n, titel, unter) {
    var g = SCHRITTE.length, fragen = SCHRITTE.filter(function (x) { return x.frage; }), nr = SCHRITTE.slice(0, n).filter(function (x) { return x.frage; }).length;
    var text = st.frage ? 'Frage ' + nr + ' von ' + fragen.length : 'Fast fertig';
    return [h('div', { class: 'an-fortschritt', role: 'progressbar', 'aria-label': 'Fortschritt', 'aria-valuemin': '0', 'aria-valuemax': String(g), 'aria-valuenow': String(n), 'aria-valuetext': text },
      h('i', { style: 'width:' + Math.round(n / g * 100) + '%' })),
      h('div', { class: 'an-kopfzeile' }, h('p', { class: 'titelzeile', text: st.titel }), h('span', { class: 'an-schritt', text: text })),
      h('h1', { class: 'frage-titel', id: 'titel', tabindex: '-1', text: titel }),
      unter ? h('p', { class: 'leise', id: 'titel-unter', text: unter }) : null];
  }
  // Auswahlkarten: Radio (eins) oder Checkbox (mehrere), echte Formularelemente = Tastatur, Vorlesen und sichtbarer Fokus
  function karten(name, liste, wert, mehr, setze, gruppenLabel, klasse) {
    var werte = [].concat(wert == null ? [] : wert).map(String);
    return h('div', { class: 'optionen ' + (klasse || 'af-karten'), role: mehr ? 'group' : 'radiogroup', 'aria-labelledby': gruppenLabel || 'titel' }, liste.map(function (o, i) {
      var an = werte.indexOf(String(o[0])) >= 0;
      return h('label', null, h('input', { type: mehr ? 'checkbox' : 'radio', name: name, id: name + '_' + i, value: o[0], checked: an, onchange: function (e) {
        if (!mehr) { setze(o[0]); return; }
        var neu = [].concat(A[name] || []).filter(function (x) { return x !== o[0]; });
        if (e.target.checked) { if (o[0] === 'nichts') neu = []; else neu = neu.filter(function (x) { return x !== 'nichts'; }); neu.push(o[0]); }   // „Nichts“ nur allein
        setze(neu);
      } }), h('span', null, o[2] ? h('em', { class: 'af-kt' }, h('b', { text: o[1] }), h('small', { text: o[2] })) : o[1]));
    }));
  }
  function frage(id, text, inhaltEl, frei) {
    return h('div', { class: 'feld af-frage', role: 'group', 'aria-labelledby': id + '_l' }, h('p', { class: 'af-label', id: id + '_l' }, text, frei ? h('span', { class: 'frei', text: ' (freiwillig)' }) : null), inhaltEl);
  }
  function setzeUndZeichne(feld) { return function (v) { if (leer(v)) delete A[feld]; else A[feld] = v; aendern(); zeichne(true); }; }
  function enter(e) { if (e.key !== 'Enter') return; e.preventDefault(); var w = inhalt.querySelector('.af-fuss .haupt'); if (w) w.click(); }
  function fehlerZeile(id) { return h('p', { class: 'af-fehler', id: id, role: 'alert', hidden: true }); }
  function zeigeFehler(text, fokus) {
    var f = document.getElementById('af-fehler'); if (!f) { toast(text); return; }
    f.textContent = text; f.hidden = false;
    var el = fokus ? document.querySelector(fokus) : null;
    if (el) { var box = el.closest('.af-frage, .feld, .af-figuren'), lab = box ? null : el.closest('label'); if (lab) box = lab.parentNode; if (box) box.parentNode.insertBefore(f, box); el.focus({ preventScroll: true }); }
    f.scrollIntoView({ block: 'center' });
  }
  function textfeld(id, wert, platzhalter, labelId) {
    return h('textarea', { class: 'eingabe', id: 'f_' + id, 'aria-labelledby': labelId, value: wert || '', maxlength: 600, rows: 3, placeholder: platzhalter,
      oninput: function (e) { var v = e.target.value; if (v.trim()) A[id] = v; else delete A[id]; aendern(); } });
  }
  function zurueck(n) { var v = vorige(n); if (history.state && history.state.von === v) history.back(); else geh(v); }
  function zurUebersicht(n) {   // „Zurück“ nach „Ändern“ (25.12.2026): wieder zur Zusammenfassung, außer es fehlt etwas
    if (luecke()) { if (n > 1) { S.vonUebersicht = false; zurueck(n); } else toast('Da fehlt noch etwas.'); return; }
    S.vonUebersicht = false;
    var u = stelle('uebersicht'); if (history.state && history.state.von === u) history.back(); else geh(u);
  }
  function fuss(n, los, zurueckWeg) {
    var ziel = S.vonUebersicht && !(SCHRITTE[n - 1].art === 'beschwerden' && noetig('nachfrage')) ? SCHRITTE.length : naechste(n);
    return h('div', { class: 'fuss reihe af-fuss' },
      n > 1 || zurueckWeg || S.vonUebersicht ? h('button', { class: 'knopf', type: 'button', onclick: function () { if (S.vonUebersicht) zurUebersicht(n); else if (n > 1) zurueck(n); else location.href = '../'; }, text: n > 1 || S.vonUebersicht ? 'Zurück' : 'Startseite' }) : h('span'),
      h('button', { class: 'knopf haupt', type: 'button', style: 'margin-left:auto', onclick: los, text: ziel === SCHRITTE.length ? 'Zur Zusammenfassung' : 'Weiter' }));
  }
  function weiter(n) {   // aus der Zusammenfassung geändert: zurück dorthin, es sei denn, vorher fehlt noch etwas
    if (S.vonUebersicht && SCHRITTE[n - 1].art === 'beschwerden' && noetig('nachfrage')) { geh(stelle('nachfrage')); return; }   // Beschwerden geändert: die Nachfrage gleich mit ansehen
    if (!S.vonUebersicht) { geh(naechste(n)); return; }
    var offen = luecke();
    if (offen && offen !== n && offen < stelle('uebersicht')) { geh(offen); return; }
    S.vonUebersicht = false; geh(stelle('uebersicht'));
  }

  /* ---------- Frage 1: Kontakt ---------- */
  function kontaktFeldInfo() {
    return A.weg === 'whatsapp' ? { label: 'Deine Handynummer für WhatsApp', typ: 'tel', mode: 'tel', ac: 'tel', ph: 'z. B. 0151 23456789' }
      : A.weg === 'instagram' ? { label: 'Dein Instagram-Name', typ: 'text', mode: 'text', ac: 'off', ph: 'z. B. @deinname' }
        : { label: 'Deine E-Mail-Adresse', typ: 'email', mode: 'email', ac: 'email', ph: 'Deine E-Mail-Adresse' };
  }
  // Kopierte Nummern (25.12.2026): unsichtbare Zeichen weg, besondere Leerzeichen, Striche und Punkte vereinheitlichen
  function telSauber(w) { return w.replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g, '').replace(/[\u00A0\u2000-\u200A\u202F\u3000.]/g, ' ').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/ {2,}/g, ' ').trim(); }
  function kontaktFehler() {
    var w = String(A.kontakt || '').trim();
    if (A.weg === 'whatsapp' && w) { w = telSauber(w); if (w) A.kontakt = w; }
    if (!String(A.vorname || '').trim()) return ['Bitte trag deinen Vornamen ein.', '#f_vorname'];
    if (!w) return [A.weg === 'whatsapp' ? 'Bitte trag deine Handynummer ein.' : A.weg === 'instagram' ? 'Bitte trag deinen Instagram-Namen ein.' : 'Bitte trag deine E-Mail-Adresse ein.', '#f_kontakt'];
    if ((A.weg || 'mail') === 'mail' && (!MAIL_RE.test(w) || /\.\.|@[-.]|-\./.test(w))) return ['Die E-Mail-Adresse sieht nicht vollständig aus. Sie braucht ein @ und eine Endung wie .de.', '#f_kontakt'];
    if (A.weg === 'whatsapp' && (!/^[+(0-9][0-9 ()/-]{5,24}$/.test(w) || w.replace(/\D/g, '').length < 6)) return ['Die Handynummer sieht nicht richtig aus. Nur Ziffern, Leerzeichen und + am Anfang.', '#f_kontakt'];
    if (A.weg === 'instagram' && !/^@?(?=.*[A-Za-z0-9])[A-Za-z0-9._]{1,30}$/.test(w)) return ['Der Instagram-Name darf nur Buchstaben, Zahlen, Punkt und Unterstrich haben.', '#f_kontakt'];
    return null;
  }
  function kontaktSeite(st, n) {
    if (!A.weg) A.weg = 'mail';
    var info = kontaktFeldInfo();
    var vor = h('input', { class: 'eingabe', id: 'f_vorname', onkeydown: enter, type: 'text', autocomplete: 'given-name', maxlength: 40, value: A.vorname || '', 'aria-describedby': 'af-fehler',
      oninput: function (e) { var v = e.target.value; if (v.trim()) A.vorname = v; else delete A.vorname; e.target.removeAttribute('aria-invalid'); aendern(); } });
    var kon = h('input', { class: 'eingabe', id: 'f_kontakt', onkeydown: enter, type: info.typ, inputmode: info.mode, autocomplete: info.ac, maxlength: 120, value: A.kontakt || '', placeholder: info.ph, 'aria-describedby': 'af-fehler',
      oninput: function (e) { var v = e.target.value; if (v.trim()) A.kontakt = v; else delete A.kontakt; e.target.removeAttribute('aria-invalid'); aendern(); } });
    return [h('section', { class: 'block' },
      h('p', { class: 'af-einstieg', text: 'Sieben kurze Fragen, dann weiß ich, welcher Plan zu dir passt.' }),
      kopf(st, n, 'Wie kann ich dich kontaktieren?', 'Damit ich mich bei dir melden kann.'),
      altEntwurf(),
      h('div', { class: 'feld' }, h('label', { for: 'f_vorname', text: 'Dein Vorname' }), vor),
      frage('weg', 'Wie soll ich mich melden?', karten('weg', KONTAKTWEG, A.weg, false, function (v) { A.weg = v; delete A.kontakt; aendern(); zeichne(true); }, 'weg_l')),
      h('div', { class: 'feld' }, h('label', { for: 'f_kontakt', text: info.label }), kon),
      h('p', { class: 'leise klein', text: 'Ich nutze das nur, um dir zu antworten.' }),
      fehlerZeile('af-fehler')),
      fuss(n, function () {
        var f = kontaktFehler();
        if (f) { var el = document.querySelector(f[1]); if (el) el.setAttribute('aria-invalid', 'true'); zeigeFehler(f[0], f[1]); return; }
        A.vorname = String(A.vorname).trim(); A.kontakt = String(A.kontakt).trim(); speichern(); weiter(n);
      }, true),
      ruhigerHinweis()];
  }

  /* ---------- Frage 2: Ziel ---------- */
  function zielSeite(st, n) {
    return [h('section', { class: 'block' }, kopf(st, n, 'Was willst du mit dem Plan erreichen?', 'Tipp an, was am meisten zählt. Das ist dein Hauptziel.'),
      karten('ziel', ZIELE, A.ziel, false, setzeUndZeichne('ziel')),
      frage('schwerpunkt', 'Wobei soll ich dir vor allem helfen?', karten('schwerpunkt', SCHWERPUNKT, A.schwerpunkt, false, setzeUndZeichne('schwerpunkt'), 'schwerpunkt_l'), true),
      fehlerZeile('af-fehler')),
      fuss(n, function () { if (!A.ziel) { zeigeFehler('Bitte tipp ein Ziel an. „Ich bin mir noch unsicher“ geht auch.', 'input[name=ziel]'); return; } weiter(n); })];
  }

  /* ---------- Frage 3: Über dich ---------- */
  function zahlFehlt(id) {
    var g = ZAHLEN[id], v = String(A[id] == null ? '' : A[id]).trim().replace(',', '.');
    if (!v) return g[3] ? g[2] : null;
    return (id === 'alter' ? /^\d{1,3}$/ : /^\d{1,3}(\.\d)?$/).test(v) && +v >= g[0] && +v <= g[1] ? null : g[2];
  }
  function zahlfeld(id, platzhalter) {
    return h('input', { type: 'text', inputmode: id === 'gewicht' ? 'decimal' : 'numeric', class: 'eingabe', id: id, onkeydown: enter, maxlength: 5, autocomplete: 'off', value: A[id] || '', placeholder: platzhalter, 'aria-labelledby': id + '_l',
      oninput: function (e) { var v = e.target.value.trim(); if (v) A[id] = v; else delete A[id]; e.target.removeAttribute('aria-invalid'); aendern(); } });
  }
  function duFehlt() {
    var ids = ['alter', 'groesse', 'gewicht'];
    for (var i = 0; i < ids.length; i++) if (zahlFehlt(ids[i])) return [zahlFehlt(ids[i]), '#' + ids[i]];
    return label(ALLTAG, A.alltag) ? null : ['Bitte tipp an, wie dein Alltag aussieht.', 'input[name=alltag]'];
  }
  function duSeite(st, n) {
    return [h('section', { class: 'block' }, kopf(st, n, 'Erzähl kurz, wer du bist.', 'Damit der Plan zu dir passt.'),
      frage('alter', 'Wie alt bist du?', zahlfeld('alter', 'Jahre')),
      frage('groesse', 'Wie groß bist du?', zahlfeld('groesse', 'cm'), true),
      frage('gewicht', 'Wie viel wiegst du?', zahlfeld('gewicht', 'kg'), true),
      frage('alltag', 'Wie aktiv ist dein Alltag (Job, Schule)?', karten('alltag', ALLTAG, A.alltag, false, setzeUndZeichne('alltag'), 'alltag_l')),
      fehlerZeile('af-fehler')),
      fuss(n, function () { var f = duFehlt(); if (f) { var el = document.querySelector(f[1]); if (el) el.setAttribute('aria-invalid', 'true'); zeigeFehler(f[0], f[1]); return; } weiter(n); })];
  }

  /* ---------- Frage 4: Dein Training ---------- */
  function trainingFehlt() {
    if (!label(ERFAHRUNG, A.erfahrung)) return ['Bitte tipp an, wie lange du schon trainierst.', 'input[name=erfahrung]'];
    if (!label(TAGE, A.tage)) return ['Bitte tipp an, wie viele Tage du sicher schaffst.', 'input[name=tage]'];
    if (!label(MINUTEN, A.minuten)) return ['Bitte tipp an, wie viel Zeit du pro Training hast.', 'input[name=minuten]'];
    return label(ORTE, A.ort) ? null : ['Bitte tipp an, wo du trainierst.', 'input[name=ort]'];
  }
  function trainingSeite(st, n) {
    var zahl = function (feld) { return function (v) { A[feld] = +v; aendern(); zeichne(true); }; };
    return [h('section', { class: 'block' }, kopf(st, n, 'Wie sieht dein Training aus?', 'Kein Problem, wenn du bei null startest.'),
      frage('erfahrung', 'Wie lange trainierst du schon regelmäßig Kraft?', karten('erfahrung', ERFAHRUNG, A.erfahrung, false, setzeUndZeichne('erfahrung'), 'erfahrung_l')),
      frage('tage', 'Wie viele Tage pro Woche kannst du sicher trainieren?', karten('tage', TAGE, A.tage, false, zahl('tage'), 'tage_l', 'af-karten af-skala')),
      frage('minuten', 'Wie viel Zeit hast du pro Training?', karten('minuten', MINUTEN, A.minuten, false, zahl('minuten'), 'minuten_l')),
      frage('ort', 'Wo trainierst du?', karten('ort', ORTE, A.ort, false, setzeUndZeichne('ort'), 'ort_l')),
      frage('geraete', 'Was hast du zu Hause?', textfeld('geraete', A.geraete, 'z. B. Kurzhanteln und Bänder', 'geraete_l'), true),
      frage('gern', 'Welche Übungen machst du gern?', textfeld('gern', A.gern, 'z. B. Liegestütze, Kniebeugen', 'gern_l'), true),
      frage('ungern', 'Welche Übungen magst du gar nicht?', textfeld('ungern', A.ungern, 'Gern mit Grund', 'ungern_l'), true),
      fehlerZeile('af-fehler')),
      fuss(n, function () { var f = trainingFehlt(); if (f) { zeigeFehler(f[0], f[1]); return; } weiter(n); })];
  }

  /* ---------- Frage 5: Was steht dir im Weg ---------- */
  function wegSeite(st, n) {
    return [h('section', { class: 'block' }, kopf(st, n, 'Was steht dir gerade im Weg?', 'Was hat dich bisher vom Anfangen abgehalten? Du kannst mehreres antippen.'),
      karten('hindernisse', HINDERNISSE, A.hindernisse, true, setzeUndZeichne('hindernisse')),
      frage('hindernis_text', 'In deinen Worten', textfeld('hindernis_text', A.hindernis_text, 'z. B. Ich arbeite im Schichtdienst und bin abends oft müde', 'hindernis_text_l'), true),
      h('p', { class: 'leise klein', text: 'Schmerzen oder Verletzungen kommen gleich bei Frage 7.' }),
      fehlerZeile('af-fehler')),
      fuss(n, function () { if (leer(A.hindernisse)) { zeigeFehler('Bitte tipp mindestens eins an. „Nichts, ich lege einfach los“ geht auch.', 'input[name=hindernisse]'); return; } weiter(n); })];
  }

  /* ---------- Frage 6: Ist es dir wert, Sachen aufzugeben ---------- */
  var SKALA = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (z) { return [z, String(z)]; });
  function aufgebenSeite(st, n) {
    return [h('section', { class: 'block' }, kopf(st, n, 'Ist es dir wert, Sachen aufzugeben, um dein Ziel zu erreichen?', 'Tipp eine Zahl an: 1 = gar nicht, 10 = auf jeden Fall. Ehrlich ist am besten, dein Plan richtet sich danach.'),
      h('p', { class: 'af-skala-hinweis', text: '1 = gar nicht · 10 = auf jeden Fall' }),   // über den Feldern: unten stünde „gar nicht“ unter der 6
      karten('bereit', SKALA, A.bereit, false, function (v) { A.bereit = +v; aendern(); zeichne(true); }, 'titel', 'af-karten af-skala'),
      frage('behalten', 'Was willst du auf keinen Fall aufgeben?', karten('behalten', BEHALTEN, A.behalten, true, setzeUndZeichne('behalten'), 'behalten_l'), true),
      fehlerZeile('af-fehler')),
      fuss(n, function () { if (!(A.bereit >= 1 && A.bereit <= 10)) { zeigeFehler('Bitte tipp eine Zahl von 1 bis 10 an.', 'input[name=bereit]'); return; } weiter(n); })];
  }

  /* ---------- Frage 7: Beschwerden (erst mit Häkchen) ---------- */
  function koerper(ansicht) {   // Figur aus einfachen Formen (SVG, nur Deko) und darüber echte Knöpfe für die Stellen
    var f = svg('svg', { viewBox: '0 0 100 200', class: 'af-figur', 'aria-hidden': 'true', focusable: 'false', preserveAspectRatio: 'none' });
    [['rect', { x: 19, y: 31, width: 10, height: 72, rx: 5, transform: 'rotate(7 24 31)' }], ['rect', { x: 71, y: 31, width: 10, height: 72, rx: 5, transform: 'rotate(-7 76 31)' }],
      ['rect', { x: 33, y: 86, width: 15, height: 108, rx: 7 }], ['rect', { x: 52, y: 86, width: 15, height: 108, rx: 7 }],
      ['rect', { x: 45, y: 21, width: 10, height: 10, rx: 3 }], ['rect', { x: 30, y: 29, width: 40, height: 64, rx: 12 }], ['circle', { cx: 50, cy: 13, r: 10 }]].forEach(function (x) { f.append(svg(x[0], x[1])); });
    var knoepfe = [];
    STELLEN.filter(function (s) { return s[2] === ansicht; }).forEach(function (s) {
      var an = [].concat(A.stellen || []).indexOf(s[0]) >= 0;
      s[3].forEach(function (p, i) {
        knoepfe.push(h('button', { type: 'button', class: 'af-punkt', style: 'left:' + p[0] + '%;top:' + (p[1] / 2) + '%', 'aria-pressed': an ? 'true' : 'false',
          'aria-label': s[1] + (s[3].length > 1 ? (i ? ', zweite Seite' : '') : ''), 'data-stelle': s[0], title: s[1],
          onclick: function () { stelleTippen(s[0]); } }));
      });
    });
    return h('div', { class: 'af-ansicht' }, h('div', { class: 'af-koerper' }, f, knoepfe), h('p', { class: 'af-ansicht-name', text: ansicht === 'v' ? 'Vorne' : 'Hinten' }));
  }
  function stelleTippen(id) {
    var l = [].concat(A.stellen || []), i = l.indexOf(id);
    if (i >= 0) l.splice(i, 1); else l.push(id);
    if (l.length) { A.stellen = l; delete A.b_keine; } else delete A.stellen;
    nachfrageAufraeumen(); aendern(); zeichne(true);
  }
  function stellenNamen() { return STELLEN.filter(function (s) { return [].concat(A.stellen || []).indexOf(s[0]) >= 0; }).map(function (s) { return s[1]; }); }
  function beschwerdenSeite(st, n) {
    var ew = A.ew_b === true, namen = stellenNamen();
    var haken = h('label', { class: 'an-haken af-ew', id: 'af-ew' }, h('input', { type: 'checkbox', checked: ew, onchange: function (e) {
      if (e.target.checked) A.ew_b = true; else ohneBeschwerden();
      e.target.parentNode.classList.remove('an-offen'); aendern(); zeichne(true);
    } }), h('span', { text: EW_BESCHWERDEN }));
    return [h('section', { class: 'block' }, kopf(st, n, 'Hast du Beschwerden?', 'Zum Beispiel Schmerzen oder alte Verletzungen. Das sind Angaben zu deiner Gesundheit, darum fragt die Seite erst nach deinem Häkchen.'),
      haken,
      ew ? h('div', { class: 'stapel af-beschwerden' },
        h('p', { class: 'af-label', id: 'stellen_l', text: 'Tipp an, wo es weh tut oder sich meldet.' }),
        h('div', { class: 'af-figuren', role: 'group', 'aria-labelledby': 'stellen_l' }, koerper('v'), koerper('h')),
        h('p', { class: 'af-gewaehlt', role: 'status', text: namen.length ? 'Angetippt: ' + namen.join(', ') : A.b_keine ? 'Keine Beschwerden.' : 'Noch nichts angetippt.' }),
        h('div', { class: 'optionen af-karten' }, h('label', null, h('input', { type: 'checkbox', name: 'b_keine', checked: A.b_keine === true, onchange: function (e) {
          if (e.target.checked) { A.b_keine = true; delete A.stellen; delete A.b_text; ohneNachfrage(); } else delete A.b_keine;
          aendern(); zeichne(true);
        } }), h('span', { text: 'Keine Beschwerden' }))),
        namen.length ? frage('b_text', 'Was genau? Welche Seite, bei welcher Bewegung?', textfeld('b_text', A.b_text, 'z. B. rechtes Knie, beim tiefen Beugen', 'b_text_l'), true) : null)
        : h('p', { class: 'leise klein', text: 'Ohne Häkchen bleibt diese Frage leer. Deine Anfrage kannst du trotzdem schicken, und wir klären es im Gespräch.' }),
      fehlerZeile('af-fehler')),
      fuss(n, function () {
        if (ew && !namen.length && A.b_keine !== true) { zeigeFehler('Tipp eine Stelle an oder „Keine Beschwerden“. Oder nimm das Häkchen weg, dann bleibt die Frage leer.', '.af-punkt'); return; }
        weiter(n);
      })];
  }

  /* ---------- Kurz nachgefragt (nur mit Häkchen und angetippten Stellen; Devin 13.12.2026: „Ah, okay, der kümmert sich um mich“) ---------- */
  function warnzeichen() {   // Texte der Warnzeichen, die getippt sind (gleiche Regel wie die Trainer-Seite: engine.js → nachfrageStufe)
    if (!noetig('nachfrage')) return [];
    var w = [];
    if (NF_WARN.wann.indexOf(A.nf_wann) >= 0) w.push(label(NF_WANN, A.nf_wann));
    if (A.nf_staerke >= NF_WARN.staerke_ab && A.nf_staerke <= 10) w.push('Stärke ' + A.nf_staerke + ' von 10');
    return w.concat(labels(NF_DAZU, [].concat(A.nf_dazu || []).filter(function (x) { return NF_WARN.dazu.indexOf(x) >= 0; })));
  }
  function nachfrageFehlt() {   // was auf der Seite noch fehlt: [Text, Feld] oder null
    var offen = STELLEN.filter(function (s) { return [].concat(A.stellen || []).indexOf(s[0]) >= 0 && [].concat(A.nf_ok || []).indexOf(s[0]) < 0; })[0];
    if (offen) return ['Tipp bei „' + offen[1] + '“ auf „Ja“ oder „Doch nicht“.', 'input[name=nf_ok_' + offen[0] + ']'];
    if (!label(NF_SEIT, A.nf_seit)) return ['Bitte tipp an, seit wann du das hast.', 'input[name=nf_seit]'];
    if (!label(NF_WANN, A.nf_wann)) return ['Bitte tipp an, wann du es merkst.', 'input[name=nf_wann]'];
    if (!labels(NF_DAZU, A.nf_dazu).length) return ['Bitte tipp an, ob etwas davon dabei ist. „Nichts davon“ geht auch.', 'input[name=nf_dazu]'];
    return null;
  }
  function stelleRaus(id) {   // „Doch nicht“: Stelle raus; war es die letzte, zurück zu den Stellen
    var name = label(STELLEN, id);
    A.stellen = [].concat(A.stellen || []).filter(function (x) { return x !== id; });
    if (!A.stellen.length) delete A.stellen;
    nachfrageAufraeumen(); aendern();
    if (!A.stellen) { geh(stelle('beschwerden')); toast('Jetzt ist keine Stelle mehr angetippt. Tipp die richtige an oder „Keine Beschwerden“.'); return; }   // erst die Seite, dann der Hinweis (geh() räumt alte Hinweise weg)
    toast('„' + name + '“ ist raus.'); zeichne(true);
  }
  function nachfrageSeite(st, n) {
    var gewaehlt = STELLEN.filter(function (s) { return [].concat(A.stellen || []).indexOf(s[0]) >= 0; }), mehr = gewaehlt.length > 1;
    var stimmt = gewaehlt.map(function (s) {
      var id = 'nf_ok_' + s[0], ok = [].concat(A.nf_ok || []).indexOf(s[0]) >= 0;
      return frage(id, s[1] + ': Stimmt das so?', karten(id, NF_STIMMT, ok ? 'ja' : null, false, function (v) {
        if (v !== 'ja') { stelleRaus(s[0]); return; }
        A.nf_ok = [].concat(A.nf_ok || []).filter(function (x) { return x !== s[0]; }).concat([s[0]]); aendern(); zeichne(true);
      }, id + '_l', 'af-karten af-paar'));
    });
    return [h('section', { class: 'block' }, kopf(st, n, 'Kurz nachgefragt, damit ich dein Training sicher plane.', NF_TEXT.danke),
      h('div', { class: 'stapel af-nachfrage' }, stimmt,
        frage('nf_seit', 'Seit wann hast du das?', h('div', { class: 'stapel' }, mehr ? h('p', { class: 'leise klein af-mehr', text: 'Bei mehreren Stellen: Denk an die, die dich am meisten stört.' }) : null,
          karten('nf_seit', NF_SEIT, A.nf_seit, false, setzeUndZeichne('nf_seit'), 'nf_seit_l'))),
        frage('nf_wann', 'Wann merkst du es?', karten('nf_wann', NF_WANN, A.nf_wann, false, setzeUndZeichne('nf_wann'), 'nf_wann_l')),
        frage('nf_staerke', 'Wie stark ist es meistens?', h('div', null, h('p', { class: 'af-skala-hinweis', text: '1 = kaum · 10 = sehr stark' }),
          karten('nf_staerke', SKALA, A.nf_staerke, false, function (v) { A.nf_staerke = +v; aendern(); zeichne(true); }, 'nf_staerke_l', 'af-karten af-skala')), true),
        frage('nf_dazu', mehr ? 'Ist bei einer Stelle etwas davon dabei?' : 'Ist etwas davon dabei?', karten('nf_dazu', NF_DAZU, A.nf_dazu, true, setzeUndZeichne('nf_dazu'), 'nf_dazu_l'))),
      warnzeichen().length ? h('div', { class: 'meldung af-arzt', role: 'status' }, h('p', { text: NF_TEXT.arzt })) : null,
      fehlerZeile('af-fehler')),
      fuss(n, function () { var f = nachfrageFehlt(); if (f) { zeigeFehler(f[0], f[1]); return; } weiter(n); })];
  }

  /* ---------- Zusammenfassung und Nachricht ---------- */
  function teile() {   // in der Reihenfolge der Fragen (Zusammenfassung); die Nachricht stellt Kontakt ans Ende
    var z = [];
    z.push({ art: 'kontakt', titel: 'Kontakt', zeilen: [['Vorname', zeile(A.vorname, 40)], [label(KONTAKTWEG, A.weg || 'mail'), zeile(A.kontakt, 120)]] });
    z.push({ art: 'ziel', titel: 'Dein Ziel', zeilen: [['Hauptziel', label(ZIELE, A.ziel)]].concat(A.schwerpunkt ? [['Schwerpunkt', label(SCHWERPUNKT, A.schwerpunkt)]] : []) });
    var wert = function (v, einheit) { return v ? zeile(v, 6) + ' ' + einheit : ''; }, gefuellt = function (x) { return x[1]; };
    z.push({ art: 'du', titel: 'Über dich', zeilen: [['Alter', wert(A.alter, 'Jahre')], ['Größe', wert(A.groesse, 'cm')], ['Gewicht', wert(A.gewicht, 'kg')], ['Alltag', label(ALLTAG, A.alltag)]].filter(gefuellt) });
    z.push({ art: 'training', titel: 'Dein Training', zeilen: [['Training bisher', label(ERFAHRUNG, A.erfahrung)], ['Tage pro Woche', label(TAGE, A.tage)], ['Zeit pro Training', label(MINUTEN, A.minuten)],
      ['Ort', label(ORTE, A.ort)], ['Zu Hause da', zeile(A.geraete)], ['Gern', zeile(A.gern)], ['Lieber nicht', zeile(A.ungern)]].filter(gefuellt) });
    z.push({ art: 'weg', titel: 'Was im Weg steht', zeilen: [['Angetippt', labels(HINDERNISSE, A.hindernisse).join('; ')]].concat(A.hindernis_text ? [['In meinen Worten', zeile(A.hindernis_text)]] : []) });
    var beh = labels(BEHALTEN, A.behalten);
    z.push({ art: 'aufgeben', titel: 'Sachen aufgeben', zeilen: [['Ist es mir wert', A.bereit + ' von 10']].concat(beh.length ? [['Will behalten', beh.join('; ')]] : []) });
    var bz = A.ew_b !== true ? [[null, 'Ohne Häkchen: nicht beantwortet']]
      : [['Einwilligung', 'Ja, Häkchen gesetzt'], ['Körperstellen', A.b_keine ? 'Keine Beschwerden' : stellenNamen().join('; ')]].concat(!A.b_keine && A.b_text ? [['Was genau', zeile(A.b_text)]] : [])
        .concat(!noetig('nachfrage') ? [] : [['Seit wann', label(NF_SEIT, A.nf_seit)], ['Wann es sich meldet', label(NF_WANN, A.nf_wann)],
          ['Stärke', A.nf_staerke >= 1 && A.nf_staerke <= 10 ? A.nf_staerke + ' von 10' : ''], ['Außerdem', labels(NF_DAZU, A.nf_dazu).join('; ')]].filter(function (x) { return x[1]; }));   // Kurz nachgefragt, im selben Abschnitt (zählt nur mit der Einwilligung)
    z.push({ art: 'beschwerden', titel: 'Beschwerden', zeilen: bz });
    return z;
  }
  function betreff() { return 'Coaching-Anfrage: ' + zeile(A.vorname, 40); }
  function nachricht() {
    var z = ['Hi Devin, ich interessiere mich für dein persönliches Coaching.', ''], l = teile();
    l.slice(1).concat(l.slice(0, 1)).forEach(function (t) { z.push(t.titel.toUpperCase()); t.zeilen.forEach(function (x) { z.push((x[0] ? x[0] + ': ' : '') + x[1]); }); z.push(''); });   // KONTAKT zuletzt
    z.push('Unverbindliche Anfrage über die Webseite.');
    return z.join('\n');
  }
  function mailLink() { return 'mailto:' + O.empfaenger + '?subject=' + encodeURIComponent(betreff()) + '&body=' + encodeURIComponent(nachricht()); }
  function luecke() {   // erster Schritt (1-basiert), an dem noch etwas fehlt, sonst 0
    for (var i = 0; i < SCHRITTE.length; i++) {
      var a = SCHRITTE[i].art, fehlt = (a === 'kontakt' && !!kontaktFehler()) || (a === 'ziel' && !label(ZIELE, A.ziel)) || (a === 'du' && !!duFehlt()) || (a === 'training' && !!trainingFehlt()) || (a === 'weg' && !labels(HINDERNISSE, A.hindernisse).length)
        || (a === 'aufgeben' && !(A.bereit >= 1 && A.bereit <= 10)) || (a === 'beschwerden' && A.ew_b === true && !A.b_keine && !stellenNamen().length)
        || (a === 'nachfrage' && noetig('nachfrage') && !!nachfrageFehlt());
      if (fehlt) return i + 1;
    }
    return 0;
  }
  function bereit() {   // vor dem Senden: alles Nötige da? Sonst zur ersten Lücke
    var n = luecke();
    if (n) { toast('Da fehlt noch etwas.'); geh(n); return false; }
    return true;
  }
  var sendet = false;
  function absenden(knopf) {
    if (sendet || !bereit()) return;
    sendet = true; knopf.disabled = true; knopf.textContent = 'Wird gesendet …';
    var stopp = typeof AbortController === 'function' ? new AbortController() : null, uhr = setTimeout(function () { if (stopp) stopp.abort(); }, 20000);
    var paket = { art: 'anfrage', v: 1, betreff: betreff(), text: nachricht(), mail: (A.weg || 'mail') === 'mail' ? String(A.kontakt).trim().toLowerCase() : null };
    inhalt.inert = true; zu.disabled = true;   // Solange gesendet wird, nichts ändern und nicht verlassen (25.12.2026)
    var ende = function () { clearTimeout(uhr); sendet = false; }, frei = function () { inhalt.inert = false; zu.disabled = false; S.raus = false; };
    fetch(O.anfrage.skript, { method: 'POST', body: JSON.stringify(paket), cache: 'no-store', credentials: 'omit', redirect: 'follow', signal: stopp ? stopp.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { if (!j || j.ok !== true) throw new Error(String((j && j.grund) || 'abgelehnt')); S.sendFehler = false; S.gesendet = true; S.weg = 'skript'; S.t = Date.now(); speichern(); })
      .then(function () { frei(); S.vonUebersicht = false; zeichne(); }, function () {
        frei(); S.sendFehler = true; S.schritt = stelle('uebersicht'); zeichne(true); toast('Das hat nicht geklappt. Deine Antworten sind noch da.');
        var kasten = inhalt.querySelector('.an-fehler'); if (kasten) kasten.scrollIntoView({ block: 'center' });
      })
      .then(ende, ende);
  }
  function kopieren() {
    var text = 'An: ' + O.empfaenger + '\nBetreff: ' + betreff() + '\n\n' + nachricht();
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { toast('Kopiert. Füg den Text in eine Mail an ' + O.empfaenger + ' ein.'); }, function () {
      var feld = h('textarea', { class: 'eingabe', rows: 6, readonly: true, value: text, 'aria-label': 'Anfrage zum Kopieren' });
      var ort = document.getElementById('af-kopie'); if (ort) { ort.textContent = ''; ort.append(h('p', { class: 'klein', text: 'Markier den Text und kopier ihn:' }), feld); feld.select(); }
    });
  }
  function uebersichtSeite(st, n) {
    var skript = !!(O.anfrage && O.anfrage.skript);
    var los = skript ? h('button', { class: 'knopf haupt', type: 'button', text: 'Coaching anfragen', onclick: function (e) { absenden(e.currentTarget); } })
      : h('a', { class: 'knopf haupt', href: mailLink(), text: 'Coaching anfragen', onclick: function (e) { if (!bereit()) { e.preventDefault(); return; } S.mailGeoeffnet = true; setTimeout(function () { zeichne(true); }, 600); } });
    var bloecke = teile().map(function (t) {
      return h('section', null, h('div', { class: 'kopfzeile' }, h('h2', { text: t.titel }),
        S.ansehen ? null : h('button', { class: 'knopf text klein', type: 'button', 'aria-label': t.titel + ' ändern', onclick: function () { S.vonUebersicht = true; geh(stelle(t.art)); }, text: 'Ändern' })),
        t.zeilen.map(function (x) { return h('div', { class: 'zeile' + (x[0] ? ' paar' : '') }, x[0] ? h('b', { text: x[0] }) : null, h('span', { text: x[1] || '–' })); }));
    });
    if (S.ansehen) return [h('section', { class: 'block' }, h('h1', { class: 'frage-titel', id: 'titel', tabindex: '-1', text: 'Deine Antworten' }),
      h('p', { class: 'meldung', text: 'Deine Anfrage ist schon bei mir. Du musst nichts mehr tun.' }), h('div', { class: 'zusammen' }, bloecke), rechtliches()),
      h('div', { class: 'fuss reihe af-fuss' }, h('button', { class: 'knopf', type: 'button', onclick: function () { S.ansehen = false; zeichne(); }, text: 'Zurück' }),
        h('button', { class: 'knopf', type: 'button', onclick: function () { S.ansehen = false; aendern(); geh(stelle('uebersicht')); }, text: 'Ändern und neu schicken' }))];   // Erst dieser Knopf macht die Anfrage wieder offen (25.12.2026)
    return [h('section', { class: 'block' }, kopf(st, n, 'Stimmt alles?', 'Tipp auf „Ändern“, wenn du etwas anpassen willst.'),
      h('div', { class: 'zusammen' }, bloecke),
      warnzeichen().length ? h('div', { class: 'meldung af-arzt' }, h('p', { text: NF_TEXT.arzt })) : null,
      h('div', { class: 'af-versand' + (S.mailGeoeffnet ? ' af-wartet' : '') },
        skript ? h('p', { class: 'leise klein', text: 'Mit „Coaching anfragen“ geht deine Anfrage direkt an mich (über ein Skript in meinem Google-Konto). Sie ist unverbindlich, keine Buchung.' })
          : h('p', { class: 'af-wichtig', text: 'Wichtig: „Coaching anfragen“ öffnet deine Mail-App mit allem drin. Die Mail ist erst bei mir, wenn du sie dort selbst abschickst. Sie ist unverbindlich, keine Buchung.' }),
        h('p', { class: 'leise klein', text: 'Empfänger: Devin Kanke, ' + O.empfaenger + '. Ich nutze deine Angaben nur, um dir zu antworten und deinen Plan zu planen. Details stehen in der Datenschutzerklärung.' }),
        skript && S.sendFehler ? h('div', { class: 'meldung an-fehler', role: 'alert' },
          h('p', { text: 'Das Senden hat nicht geklappt. Deine Antworten sind noch da. Prüf dein Internet und tipp nochmal auf „Coaching anfragen“. Klappt es gar nicht, kopier deine Anfrage und schick sie an ' + O.empfaenger + '.' }),
          h('div', { class: 'reihe' }, h('button', { class: 'knopf', type: 'button', onclick: kopieren, text: 'Anfrage kopieren' })), h('div', { id: 'af-kopie' })) : null,
        S.mailGeoeffnet ? h('div', { class: 'meldung af-frage-gesendet', role: 'status' },
          h('p', { text: 'Hast du die Mail in deiner Mail-App abgeschickt?' }),
          h('div', { class: 'reihe' },
            h('button', { class: 'knopf haupt', type: 'button', onclick: function () { S.gesendet = true; S.weg = 'mail'; S.t = Date.now(); speichern(); zeichne(); }, text: 'Ja, abgeschickt' }),
            h('button', { class: 'knopf', type: 'button', onclick: function () { S.mailGeoeffnet = false; S.mailProblem = true; zeichne(true); }, text: 'Nein, das ging nicht' }))) : null,
        S.mailProblem && !S.mailGeoeffnet ? h('div', { class: 'meldung', role: 'status' },
          h('p', { text: 'Kein Problem. Kopier deine Anfrage und schick sie mir als Mail an ' + O.empfaenger + '. Oder schreib mir einfach „Interesse“.' }),
          h('div', { class: 'reihe' }, h('button', { class: 'knopf', type: 'button', onclick: kopieren, text: 'Anfrage kopieren' })), h('div', { id: 'af-kopie' })) : null),
      rechtliches()),
      h('div', { class: 'fuss reihe af-fuss' }, h('button', { class: 'knopf', type: 'button', onclick: function () { zurueck(n); }, text: 'Zurück' }), los)];
  }
  function dankeSeite() {
    var vn = zeile(A.vorname);
    return [h('section', { class: 'block start af-danke' },
      h('img', { class: 'logo', src: '../icon.svg', alt: '' }),
      h('h1', { id: 'titel', tabindex: '-1', text: 'Danke' + (vn ? ', ' + vn : '') + '!' }),
      h('p', { text: 'Ich schaue mir deine Antworten an und melde mich bei dir. Dann besprechen wir, welcher Plan zu deinem Ziel und deinem Alltag passt.' }),
      noetig('nachfrage') ? h('p', { class: warnzeichen().length ? 'meldung af-arzt' : null, text: warnzeichen().length ? NF_TEXT.arzt : NF_TEXT.persoenlich }) : null,
      S.weg === 'mail' ? h('p', { class: 'leise klein', text: 'Falls die Mail doch nicht rausging: Du findest sie in deiner Mail-App unter Entwürfe oder Postausgang.' }) : null,
      h('button', { class: 'knopf haupt', type: 'button', onclick: function () { location.href = '../'; }, text: 'Zur Startseite' }),
      h('button', { class: 'knopf text', type: 'button', onclick: function () { S.ansehen = true; zeichne(); }, text: 'Antworten nochmal ansehen' }),
      h('button', { class: 'knopf text', type: 'button', onclick: function () { try { localStorage.removeItem(KEY); } catch (e) { /* egal */ } A = {}; S.gesendet = false; S.schritt = 0; S.t = null; S.weg = null; S.sendFehler = false; S.vonUebersicht = false; geh(1); toast('Gelöscht.'); }, text: 'Antworten auf diesem Handy löschen' })),
      rechtliches()];
  }
  function raus() {
    return h('section', { class: 'block start' },
      h('h1', { id: 'titel', tabindex: '-1', text: 'Später weitermachen?' }),
      h('p', { class: 'leise', text: 'Deine Antworten bleiben auf diesem Handy. Öffne die Seite einfach wieder, dann geht es da weiter, wo du aufgehört hast.' }),
      h('button', { class: 'knopf haupt', type: 'button', onclick: function () { S.raus = false; zeichne(); }, text: 'Weiter ausfüllen' }),
      h('button', { class: 'knopf text', type: 'button', onclick: function () { location.href = '../'; }, text: 'Zur Startseite' }));
  }
  function rechtliches() {
    var r = O.rechtliches || []; if (!r.length) return null;
    return h('p', { class: 'rechtliches' }, r.map(function (x) { return h('a', { href: x[1], text: x[0] }); }));
  }
  function ruhigerHinweis() {   // für alle, die von Devin den Link zur ausführlichen Analyse haben (alter Link ohne ?onboarding)
    return h('p', { class: 'leise klein af-onboarding' }, 'Hat Devin dir schon geschrieben und den Link zur ausführlichen Analyse geschickt? ', h('a', { href: '?onboarding', text: 'Zur ausführlichen Analyse' }), '.');
  }
  function altEntwurf() {   // Entwurf der ausführlichen Analyse (vor dem 27.11.2026 angefangen): nichts geht verloren
    try {
      var alt = JSON.parse(localStorage.getItem(O.altKey) || 'null');
      if (!alt || alt.gesendet || !(alt.schritt > 0)) return null;
      return h('div', { class: 'meldung klein af-alt' }, h('p', { text: 'Du hast die ausführliche Analyse schon angefangen. Die ist noch auf diesem Handy.' }), h('a', { class: 'knopf', href: '?onboarding', text: 'Dort weitermachen' }));
    } catch (e) { return null; }
  }

  /* ---------- Ablauf ---------- */
  function verlauf(n, ersetzen) { try { var st = { dkAnfrage: n }; if (ersetzen) history.replaceState({ dkAnfrage: n, von: history.state && history.state.von }, ''); else if (!history.state || history.state.dkAnfrage !== n) history.pushState({ dkAnfrage: n, von: history.state && history.state.dkAnfrage }, ''); } catch (e) { /* egal */ } }
  function geh(n) { S.schritt = n; S.raus = false; speichern(); verlauf(n); zeichne(); }
  function zeichne(still) {
    var y = window.scrollY, BEDIEN = 'input,button,select,textarea,a[href]';
    var fokusNr = still && document.activeElement && inhalt.contains(document.activeElement) ? [].indexOf.call(inhalt.querySelectorAll(BEDIEN), document.activeElement) : -1;
    if (!still) { var t = document.querySelector('.toast'); if (t) t.remove(); }
    var g = SCHRITTE.length;
    if (S.schritt < 1) S.schritt = 1;
    if (S.schritt > g) S.schritt = g;
    if (!noetig(SCHRITTE[S.schritt - 1].art)) S.schritt = stelle('uebersicht');   // „Kurz nachgefragt“ nicht nötig (alter Entwurf, Zurück im Browser): zur Zusammenfassung
    var n = S.schritt, st = SCHRITTE[n - 1], teileListe;
    zu.hidden = S.raus || S.gesendet;
    if (S.raus) teileListe = raus();
    else if (S.gesendet) teileListe = S.ansehen ? uebersichtSeite(SCHRITTE[SCHRITTE.length - 1], SCHRITTE.length) : dankeSeite();
    else teileListe = ({ kontakt: kontaktSeite, ziel: zielSeite, du: duSeite, training: trainingSeite, weg: wegSeite, aufgeben: aufgebenSeite, beschwerden: beschwerdenSeite, nachfrage: nachfrageSeite, uebersicht: uebersichtSeite })[st.art](st, n);
    inhalt.textContent = '';
    inhalt.classList.toggle('still', !!still);
    [].concat(teileListe).forEach(function (x) { if (x) inhalt.append(x); });
    if (still) { window.scrollTo(0, y); var wieder = fokusNr >= 0 ? inhalt.querySelectorAll(BEDIEN)[fokusNr] : null; if (wieder) wieder.focus({ preventScroll: true }); return; }
    window.scrollTo(0, 0);
    var titel = document.getElementById('titel'); if (titel) titel.focus({ preventScroll: true });
  }

  window.DKAnfrage = {
    start: function (opt) {
      O = opt; inhalt = opt.inhalt; zu = opt.zu;
      laden();
      // Schwerpunkt von der Startseite (?schwerpunkt=training|ernaehrung): änderbare Vorauswahl bei Frage 2 („Wobei soll ich dir vor allem helfen?“)
      var m = /(^|&)schwerpunkt=(training|ernaehrung)(&|$)/.exec(location.search.slice(1));
      if (m && !S.gesendet) {
        if (!A.schwerpunkt) A.schwerpunkt = m[2];
        else if (A.schwerpunkt !== m[2] && A.schwerpunkt !== 'beides') A.schwerpunkt = 'beides';
        speichern();
        try { history.replaceState(null, '', location.pathname); } catch (e) { /* egal */ }
      }
      if (!S.schritt) S.schritt = 1;
      zu.setAttribute('aria-label', 'Kurze Analyse verlassen');
      zu.addEventListener('click', function () { S.raus = true; zeichne(); });
      window.addEventListener('popstate', function (e) {
        if (S.gesendet) { location.replace('../'); return; }
        S.raus = false; S.vonUebersicht = false; S.schritt = e.state && typeof e.state.dkAnfrage === 'number' ? e.state.dkAnfrage : 1;
        var offen = luecke(); if (offen && S.schritt > offen) S.schritt = offen;   // nach „Antworten löschen“ keine leere Zusammenfassung (25.12.2026)
        speichern(); zeichne();
      });
      verlauf(S.schritt, true);
      zeichne();
    },
    // nur für die Prüfung (app/pruefe-analyse-neu.js): Listen und Nachricht ohne Browser nachrechnen
    _pruefen: { ALLTAG: ALLTAG, ERFAHRUNG: ERFAHRUNG, ORTE: ORTE, ZIELE: ZIELE, HINDERNISSE: HINDERNISSE, BEHALTEN: BEHALTEN, STELLEN: STELLEN, EW_BESCHWERDEN: EW_BESCHWERDEN, SCHRITTE: SCHRITTE,
      NF_SEIT: NF_SEIT, NF_WANN: NF_WANN, NF_DAZU: NF_DAZU, NF_WARN: NF_WARN, NF_TEXT: NF_TEXT,
      nachricht: function (a) { var alt = A; A = a; try { return { betreff: betreff(), text: nachricht(), luecke: luecke(), warn: warnzeichen(), noetig: noetig('nachfrage') }; } finally { A = alt; } },
      entwurf: function (d) { var altA = A, altS = S; A = {}; S = { schritt: 0 }; try { ausEntwurf(JSON.parse(JSON.stringify(d))); return { a: A, schritt: S.schritt, ziel: label(ZIELE, A.ziel) }; } finally { A = altA; S = altS; } } }
  };
})();
