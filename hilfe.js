// DK Coach: Mini-Devin, die kleine Hilfe am Rand (02.01.2027). Aussehen: hilfe.css.
// hilfe({ h, ansicht, geh, frageBlatt, beispiel }) bei jedem Zeichnen der Kunden-Seiten aufrufen, hilfeWeg() beim Abmelden. hilfeAuf() öffnet die Hilfe von einer anderen Stelle (zum Beispiel aus „Mehr“).
// Alle Antworten stehen fest in dieser Datei: kein Netz, kein Chat, keine Diagnose, keine Änderung am Plan. Nichts Getipptes wird gespeichert. An Devin geht nur etwas, wenn man selbst darauf tippt und im Formular sendet.
// Der Knopf sucht sich nach jedem Wischen eine freie Stelle am rechten Rand. Gibt es keine, ist er weg: Er liegt nie auf START, Leiste, Knöpfen oder Feldern. Er scrollt nichts.
const KEY = 'dk_hilfe';
const SEITEN = { heute: 'Heute', plan: 'Plan', uebungen: 'Übungen' };
const TIPPS = [
  { titel: 'Deine Trainingstage', text: 'Unter „Plan“ stehen deine Trainingstage. Wähle die Tage, die in deine Woche passen.', seite: 'plan', ziel: '#trainingstage' },
  { titel: 'Dein Tag', text: 'Unter „Heute“ steht, was heute dran ist: dein Training oder ein Ruhetag.', seite: 'heute', ziel: '.sk-heute' },
  { titel: 'Übung ansehen', text: 'Tipp auf eine Übung. Coach DK zeigt dir die Bewegung in 3D und erklärt sie.', seite: 'uebungen', ziel: '.eintrag.mit3d' },
  { titel: 'Satz eintragen', text: 'Tipp auf START und dann auf „Übung starten“. Nach jedem Satz trägst du Gewicht und Wiederholungen ein und speicherst den Satz.', seite: 'heute', ziel: '.sk-knopf' },
  { titel: 'Training abschließen', text: 'Nach dem letzten Satz schiebst du „Zum Abschließen schieben“ nach rechts. Danach steht dein Training in der Statistik.', seite: 'heute', ziel: '' }
];
// wort: Wortteile ohne Umlaute, sie zählen nur für die Suche im Feld
const FRAGEN = [
  { id: 'start', frage: 'Wie starte ich mein Training?', wort: ['start', 'beginn', 'loslegen', 'anfangen', 'training machen'], seite: 'heute',
    text: ['Tipp unter „Heute“ auf START und dann auf „Übung starten“.', 'Ein anderes Training findest du unter „Plan“: Klapp es auf und tipp auf „Diese Einheit starten“.', 'Starte nur, wenn du fit bist.'] },
  { id: 'tage', frage: 'Wie ändere ich meine Trainingstage?', wort: ['trainingstag', 'tage', 'wochentag', 'anderer tag', 'anderen tag', 'montag', 'dienstag', 'mittwoch', 'donnerstag', 'freitag', 'samstag', 'sonntag', 'verschieb'], seite: 'plan',
    text: ['Öffne „Plan“. Dort steht „Deine Trainingstage“.', 'Wähl zuerst einen Tag ab und dann den neuen an. Das gilt ab dann für jede Woche.'] },
  { id: 'reserve', frage: 'Was bedeutet Reserve?', wort: ['reserve', 'rir', 'wie schwer', 'bis zum versagen', 'muskelversagen'],
    text: ['Reserve heißt: So viele saubere Wiederholungen hättest du am Ende des Satzes noch geschafft.', 'Bei 2 Reserve hörst du auf, wenn noch zwei gehen würden.', 'Du musst sie nicht eintragen. Sie ist dein Ziel für den Satz.'] },
  { id: '3d', frage: 'Die 3D-Figur lädt nicht. Was tun?', wort: ['3d', 'figur', 'ladt nicht', 'laedt nicht', 'schwarz', 'animation', 'webgl', 'bild fehlt'],
    text: ['Tipp bei der Übung auf „Nochmal versuchen“.', 'Hilft das nicht: Prüf dein Internet, lade die Seite neu oder nimm einen anderen Browser.', 'Dein Training geht auch ohne Figur. Die Schritte der Übung stehen immer dabei.'] },
  { id: 'plan', frage: 'Wie lasse ich meinen Plan ändern?', wort: ['plan', 'andere ubung', 'andere uebung', 'neues ziel', 'ziel andern', 'ziel aendern', 'tausch', 'anpass', 'gerat', 'geraet'], devin: 'Ich möchte meinen Plan ändern: ',
    text: ['Deinen Plan ändert Devin für dich. Schreib kurz, was anders sein soll.', 'Deine Trainingstage änderst du selbst unter „Plan“. Fehlt dir ein Gerät, kannst du viele Übungen direkt bei der Übung tauschen.'] },
  { id: 'schmerz', frage: 'Was mache ich bei Schmerzen?', wort: ['schmerz', 'weh', 'verletz', 'stechen', 'sticht', 'zieht im', 'gezerrt', 'zerrung', 'geschwollen', 'schwindel', 'atemnot', 'keine luft', 'brustdruck', 'druck auf der brust', 'ohnmacht', 'ohnmachtig', 'taub', 'kribbel', 'herzs', 'herzr', 'herzp', 'mein herz', 'am herz', 'im herz', 'ubel', 'uebel', 'verrenkt', 'gebrochen', 'krank', 'fieber'], notruf: true, devin: 'Ich habe Beschwerden beim Training: ',
    text: ['Hör sofort mit der Übung auf und leg das Gewicht sicher ab.', 'Bei Brustschmerz, Atemnot, Ohnmacht, Taubheit oder einer Fehlstellung ruf sofort 112.', 'Im Training gibt es dafür den Knopf „Schmerzen“. Halten die Schmerzen an, geh zum Arzt.', 'Was dahintersteckt, kann ich nicht beurteilen.'] },
  { id: 'offline', frage: 'Was geht ohne Internet?', wort: ['internet', 'offline', 'wlan', 'empfang', 'funkloch', 'kein netz', 'ohne netz', 'flugmodus'],
    text: ['Dein Plan liegt auf deinem Gerät. Training, Pausen-Timer und Eintragen gehen auch ohne Internet.', 'Internet brauchst du für neue Pläne und Nachrichten an Devin.', 'Die 3D-Figur geht offline, wenn sie vorher schon einmal geladen hat.'] },
  { id: 'satz', versteckt: true, frage: TIPPS[3].titel, wort: ['satz', 'satze', 'eintrag', 'speicher', 'gewicht eingeben', 'wiederholungen'], seite: 'heute', text: [TIPPS[3].text] },
  { id: 'ende', versteckt: true, frage: TIPPS[4].titel, wort: ['abschliess', 'beende', 'fertig', 'training aus'], text: [TIPPS[4].text] },
  { id: 'ansehen', versteckt: true, frage: TIPPS[2].titel, wort: ['ansehen', 'anschauen', 'ausfuhr', 'ausfuehr', 'technik', 'erklar', 'erklaer', 'zeig mir'], seite: 'uebungen', text: [TIPPS[2].text] }
];
const KRISE = { id: 'krise', frage: 'Du bist nicht allein', notruf: true, text: ['Wenn du in Gefahr bist, ruf sofort 112.', 'Reden hilft: TelefonSeelsorge 0800 111 0 111, unter 18 die Nummer gegen Kummer 116 111.'] };
const KRISE_WORT = ['umbringen', 'suizid', 'selbstmord', 'nicht mehr leben', 'will sterben', 'selbst verletz', 'selbstverletz', 'mir was antun', 'mir etwas antun'];
const glatt = (t) => ' ' + String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
// Sucht die passende feste Antwort. Gefahr und Schmerzen gehen immer vor. Nichts Passendes: null.
export function antwortZu(text) {
  const t = glatt(text); if (!t.trim()) return null;
  if (KRISE_WORT.some((w) => t.includes(w))) return KRISE;
  const trifft = (w) => t.includes(w.length < 5 ? ' ' + w : w);
  const weh = FRAGEN.find((f) => f.id === 'schmerz'); if (weh.wort.some(trifft)) return weh;
  let best = null, punkte = 0;
  for (const f of FRAGEN) { const p = f.wort.filter(trifft).reduce((s, w) => s + w.length, 0) * (f.id === 'plan' || f.id === 'start' ? 0.8 : 1); if (p > punkte) { best = f; punkte = p; } }
  return best;
}

let W = null, wurzel = null, knopf = null, pille = null, tafel = null, karte = null, tipp = -1, uhr = 0, pilleUhr = 0, aufraeumen = null, vorherFokus = null, y = null;
const merk = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
const merke = (o) => { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(merk(), o))); } catch (e) { /* privates Fenster */ } };

export function hilfe(w) {
  const seiteNeu = !W || W.ansicht !== w.ansicht; W = w;
  if (!wurzel || !wurzel.isConnected) bauen();
  if (seiteNeu && tafel) tafelZu(false);
  if (karte) tippZeigen(tipp);
  bald(seiteNeu ? 420 : 120);
}
export function hilfeWeg() {
  clearTimeout(uhr); clearTimeout(pilleUhr); if (aufraeumen) aufraeumen(); aufraeumen = null;
  markiere(''); if (wurzel) wurzel.remove();
  W = wurzel = knopf = pille = tafel = karte = null; tipp = -1; y = null;
}
export function hilfeZu() { if (!tafel) return false; tafelZu(true); return true; }   // Zurück-Taste (app.js)
export function hilfeAuf() { if (wurzel) tafelAuf(); }

function bauen() {
  if (aufraeumen) aufraeumen();
  const h = W.h;
  pille = h('span', { class: 'mh-pille', text: 'Erste Schritte?' });
  knopf = h('button', { class: 'mh-knopf', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': 'Hilfe von Mini-Devin', onclick: tafelAuf }, pille, h('span', { class: 'mh-bild', 'aria-hidden': 'true' }));
  if (merk().gesehen) pille.hidden = true;
  wurzel = h('div', { class: 'mh mh-weg' }, knopf);
  document.body.append(wurzel); tafel = karte = null;
  const rollt = () => { if (!wurzel) return; wurzel.classList.add('mh-rollt'); bald(260); }, neu = () => bald(320);
  const taste = (e) => { if (e.key !== 'Escape') return; if (tafel) { e.preventDefault(); tafelZu(true); } else if (karte && karte.contains(document.activeElement)) tippsZu(); };
  const groesse = window.ResizeObserver ? new ResizeObserver(neu) : null, seite = document.getElementById('ansicht');
  if (groesse && seite) groesse.observe(seite);
  // Training, Gym oder ein Blatt geht auf: die Hilfe geht ganz zu, sie taucht danach nicht halb offen wieder auf
  const waechter = new MutationObserver(() => { if (tafel && stoert()) tafelZu(false); neu(); });
  waechter.observe(document.body, { childList: true });
  window.addEventListener('scroll', rollt, { passive: true }); window.addEventListener('resize', neu); document.addEventListener('click', neu, true); document.addEventListener('keydown', taste);
  aufraeumen = () => { window.removeEventListener('scroll', rollt); window.removeEventListener('resize', neu); document.removeEventListener('click', neu, true); document.removeEventListener('keydown', taste); waechter.disconnect(); if (groesse) groesse.disconnect(); };
}
const stoert = () => !!document.querySelector('.tm, .raum, .gp-fenster, .blatt.offen, .tour-blase, .foto-gross');
const bald = (ms) => { clearTimeout(uhr); uhr = setTimeout(platz, ms); };

/* ---------- Freie Stelle suchen ---------- */
const TIPPBAR = 'button, a[href], input, select, textarea, summary, label, [role="button"], [role="slider"], [tabindex="0"], .sk-platz, .toast, .update-hinweis, .netz-hinweis, form';
const WICHTIG = '.sk-warnung, .meldung';   // Sicherheit und Meldungen bleiben immer lesbar
const TABU = '.sk-platz, .kn-leiste, input, select, textarea, .knopf.haupt, form, .mn-knopf';
const kasten = (auswahl) => [...document.querySelectorAll(auswahl)].filter((e) => !wurzel.contains(e)).map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height && r.bottom > 0 && r.top < innerHeight);
const trifftR = (r, x, o, b, u, rand) => r.left < b + rand && r.right > x - rand && r.top < u + rand && r.bottom > o - rand;
function texte(ab) {   // nur die Zeilen, die in den rechten Rand ragen
  const aus = [], seite = document.getElementById('ansicht'); if (!seite) return aus;
  const lauf = document.createTreeWalker(seite, NodeFilter.SHOW_TEXT), r = document.createRange();
  for (let n = lauf.nextNode(); n; n = lauf.nextNode()) {
    if (!n.data.trim()) continue;
    const p = n.parentElement.getBoundingClientRect(); if (p.bottom < 0 || p.top > innerHeight || p.right < ab) continue;
    r.selectNodeContents(n); aus.push(...[...r.getClientRects()].filter((k) => k.right > ab));
  }
  return aus;
}
function grenzen() {
  const k = document.querySelector('.kopf'), l = document.querySelector('.kn-leiste'), kr = k && k.getBoundingClientRect(), lr = l && l.getBoundingClientRect();
  return { oben: Math.max(8, kr && getComputedStyle(k).position !== 'static' ? kr.bottom + 8 : 8, lr && lr.height && lr.top < innerHeight / 2 ? lr.bottom + 8 : 8), unten: lr && lr.height && lr.top > innerHeight / 2 ? lr.top - 12 : innerHeight - 24 };
}
function platz() {
  if (!wurzel || !W) return;
  const weg = (an) => wurzel.classList.toggle('mh-weg', an);
  if (stoert()) { weg(true); return; }
  if (karte && kartePlatz()) { wurzel.classList.remove('mh-rollt'); weg(false); return; }
  const G = grenzen(), hoch = 44, breiteSeite = document.documentElement.clientWidth, sperren = kasten(TIPPBAR + ', ' + WICHTIG);
  // Breit mit „Erste Schritte?“ meidet er auch Bilder (sonst lag er auf dem Kopf der Figur). Klein liegt er nur am Rand
  const suche = (breit) => {
    const x = breiteSeite - (breiteSeite >= 900 ? 24 : 8) - breit, zeilen = texte(x - 4), zu = breit > 60 ? sperren.concat(kasten('#ansicht img, #ansicht [data-vorschau]')) : sperren, frei = (o, mitText) => !zu.some((r) => trifftR(r, x, o, x + breit, o + hoch, 6)) && !(mitText && zeilen.some((r) => trifftR(r, x, o, x + breit, o + hoch, 2)));
    const unten = G.unten - hoch;
    if (y != null && y >= G.oben && y <= unten && frei(y, true)) return y;   // bleibt, wo er ist, solange dort nichts liegt
    for (let o = unten; o >= Math.max(G.oben, innerHeight * 0.3); o -= 8) if (frei(o, true)) return o;   // nie auf Text: findet sich nichts, blendet er sich aus (Hilfe steht auch unter „Mehr“)
    return null;
  };
  let o = null;
  const gross = !pille.hidden;
  knopf.classList.toggle('mh-gross', gross);
  if (gross) { o = suche(knopf.offsetWidth); if (o == null) knopf.classList.remove('mh-gross'); else if (!pilleUhr) pilleUhr = setTimeout(pilleAus, 12000); }
  if (o == null) o = suche(44);
  if (o == null) { weg(true); return; }
  y = o; wurzel.style.setProperty('--mh-y', Math.round(o) + 'px'); wurzel.classList.remove('mh-rollt'); weg(false);
}
function pilleAus() { clearTimeout(pilleUhr); merke({ gesehen: 1 }); if (pille) { pille.hidden = true; bald(50); } }

/* ---------- Hilfe-Blatt ---------- */
function tafelAuf() {
  if (tafel || !wurzel || stoert()) return;
  const h = W.h; pilleAus(); if (karte) { merke({ tipp }); karteWeg(); }
  vorherFokus = document.activeElement;
  const innen = h('div', { class: 'mh-innen' });
  tafel = h('div', { class: 'mh-decke' }, h('div', { class: 'mh-hg', onclick: () => tafelZu(true) }),
    h('div', { class: 'mh-tafel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'mh-titel', onkeydown: falle },
      h('div', { class: 'mh-kopf' }, h('span', { class: 'mh-bild', 'aria-hidden': 'true' }), h('div', null, h('h2', { id: 'mh-titel', tabindex: '-1', text: 'Frag Mini-Devin' }), h('p', { text: 'Automatische Antworten' })),
        h('button', { class: 'mh-zu', type: 'button', 'aria-label': 'Hilfe schließen', text: '✕', onclick: () => tafelZu(true) })), innen));
  wurzel.append(tafel); wurzel.classList.add('mh-offen'); if (W.ebene) W.ebene(true); start(innen, false);
  tafel.querySelector('#mh-titel').focus({ preventScroll: true });
}
function tafelZu(fokus) {
  if (!tafel) return;
  tafel.remove(); tafel = null; wurzel.classList.remove('mh-offen'); if (W && W.ebene) W.ebene(false);
  if (fokus && vorherFokus && vorherFokus.isConnected) { try { vorherFokus.focus({ preventScroll: true }); } catch (e) { /* nichts */ } }
  bald(60);
}
function falle(e) {   // Tab bleibt im Blatt
  if (e.key !== 'Tab') return;
  const l = [...e.currentTarget.querySelectorAll('button, a[href], input')].filter((x) => x.getClientRects().length), a = l[0], z = l[l.length - 1], jetzt = document.activeElement;
  if (e.shiftKey && (jetzt === a || !l.includes(jetzt))) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && jetzt === z) { e.preventDefault(); a.focus(); }
}
function start(innen, zurueck) {
  const h = W.h, stand = merk().tipp, weiter = stand > 0 && stand < TIPPS.length;
  const feld = h('input', { class: 'eingabe', type: 'text', maxlength: '200', autocomplete: 'off', enterkeyhint: 'search', 'aria-label': 'Deine Frage', placeholder: 'Deine Frage' });
  const suchen = () => { const t = feld.value.trim(); if (!t) { feld.focus(); return; } antwort(innen, antwortZu(t), t); };
  feld.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); suchen(); } });
  innen.replaceChildren(
    h('button', { class: 'mh-zeile mh-erste', type: 'button', onclick: () => { tafelZu(false); tippZeigen(weiter ? stand : 0, true); } }, h('span', null, h('b', { text: 'Erste Schritte' }), h('small', { text: weiter ? 'Weiter bei Tipp ' + (stand + 1) + ' von ' + TIPPS.length : TIPPS.length + ' kurze Tipps' }))),
    h('div', { class: 'mh-liste' }, FRAGEN.filter((f) => !f.versteckt).map((f) => h('button', { class: 'mh-zeile', type: 'button', 'data-frage': f.id, onclick: () => antwort(innen, f) }, h('span', { text: f.frage })))),
    h('div', { class: 'mh-suche' }, feld, h('button', { class: 'knopf', type: 'button', text: 'Suchen', onclick: suchen })));
  innen.scrollTop = 0; if (zurueck) { const k = innen.querySelector('[data-frage="' + zurueck + '"]') || feld; k.focus({ preventScroll: true }); }
}
function antwort(innen, f, getippt) {
  const h = W.h, devinText = getippt && !(f && f.devin) ? getippt : (f && f.devin) || '', persoenlich = !f || f.devin || getippt;
  const titel = h('h3', { tabindex: '-1', text: f ? f.frage : 'Dazu habe ich keine feste Antwort' });
  innen.replaceChildren(
    h('button', { class: 'mh-zurueck', type: 'button', text: '‹ Alle Fragen', onclick: () => start(innen, (f && !f.versteckt && f.id) || 'feld') }),
    h('div', { class: 'mh-antwort' + (f && f.notruf ? ' mh-wichtig' : '') },
      h('small', { class: 'mh-marke', text: 'Automatische Antwort' }), titel,
      (f ? f.text : ['Frag am besten Devin persönlich. Oder such mit einem anderen Wort.']).map((t) => h('p', { text: t })),
      f && f.notruf ? h('a', { class: 'knopf mh-112', href: 'tel:112', text: '112 anrufen' }) : null,
      f && f.seite && f.seite !== W.ansicht ? h('button', { class: 'knopf haupt', type: 'button', text: SEITEN[f.seite] + ' öffnen', onclick: () => { const g = W.geh; tafelZu(false); g(f.seite); } }) : null),
    persoenlich && f !== KRISE ? (W.beispiel || !W.frageBlatt ? h('p', { class: 'mh-klein', text: 'In der App mit Beispieldaten kannst du Devin nicht schreiben.' })
      : h('div', { class: 'mh-devin' }, h('button', { class: 'knopf', type: 'button', text: 'Devin persönlich fragen', onclick: () => { const fb = W.frageBlatt; tafelZu(false); fb(devinText, !!getippt && devinText === getippt); } }),
        h('p', { class: 'mh-klein', text: 'Öffnet das Formular. Gesendet wird erst, wenn du dort auf Senden tippst.' }))) : '');
  innen.scrollTop = 0; titel.focus({ preventScroll: true });
}

/* ---------- Erste Schritte: ein Tipp nach dem anderen ---------- */
function markiere(auswahl) {
  document.querySelectorAll('.mh-ziel').forEach((e) => e.classList.remove('mh-ziel'));
  const e = auswahl && document.querySelector(auswahl); if (e) e.classList.add('mh-ziel');
}
function karteWeg() { if (karte) karte.remove(); karte = null; markiere(''); if (wurzel) wurzel.classList.remove('mh-mit-karte'); bald(60); }
function tippsZu() { merke({ tipp }); karteWeg(); setTimeout(() => { if (knopf && !wurzel.classList.contains('mh-weg')) knopf.focus({ preventScroll: true }); }, 120); }   // ✕: beim nächsten Mal geht es hier weiter
function tippsEnde() { merke({ tipp: 0, gesehen: 1 }); karteWeg(); }
function tippZeigen(n, fokus) {
  const h = W.h, t = TIPPS[n]; if (!t) { tippsEnde(); return; }
  const hatte = karte && karte.contains(document.activeElement), da = W.ansicht === t.seite, letzter = n === TIPPS.length - 1;
  tipp = n; merke({ tipp: n }); if (karte) karte.remove();
  const titel = h('b', { class: 'mh-tipp-titel', id: 'mh-tipp-titel', tabindex: '-1', text: t.titel });
  karte = h('div', { class: 'mh-tipp', role: 'region', 'aria-labelledby': 'mh-tipp-titel' },
    h('div', { class: 'mh-tipp-kopf' }, h('span', { class: 'mh-bild', 'aria-hidden': 'true' }), h('div', null, h('small', { text: 'Tipp ' + (n + 1) + ' von ' + TIPPS.length }), titel), h('button', { class: 'mh-zu', type: 'button', 'aria-label': 'Tipps schließen', text: '✕', onclick: tippsZu })),
    h('p', { text: t.text }),
    h('div', { class: 'mh-tipp-fuss' }, letzter ? null : h('button', { class: 'mh-text', type: 'button', text: 'Überspringen', onclick: tippsEnde }),
      da || !t.ziel ? null : h('button', { class: 'knopf klein', type: 'button', text: SEITEN[t.seite] + ' öffnen', onclick: () => W.geh(t.seite) }),
      h('button', { class: 'knopf klein haupt', type: 'button', text: letzter ? 'Fertig' : 'Weiter', onclick: () => (letzter ? tippsEnde() : tippZeigen(n + 1, true)) })));
  wurzel.append(karte); markiere(da ? t.ziel : '');
  if (kartePlatz()) wurzel.classList.remove('mh-weg'); else bald(60);
  if (fokus || hatte) titel.focus({ preventScroll: true });
}
// Die Karte liegt nie auf START, Leiste, Feldern oder Hauptknöpfen. Unter den übrigen Stellen gewinnt die, die am wenigsten verdeckt.
function kartePlatz() {
  const G = grenzen(), r = karte.getBoundingClientRect(), hoch = karte.offsetHeight, x = r.left, b = r.left + karte.offsetWidth, tabu = kasten(TABU), rest = kasten(TIPPBAR), z = document.querySelector('.mh-ziel'), zr = z && z.getBoundingClientRect();
  const suche = (sperren) => {
    let best = null, wert = 1e9;
    for (let o = G.oben; o <= G.unten - hoch; o += 8) {
      if (sperren.some((k) => trifftR(k, x, o, b, o + hoch, 4))) continue;
      const w = rest.filter((k) => trifftR(k, x, o, b, o + hoch, 2)).length * 10 + (zr && trifftR(zr, x, o, b, o + hoch, 4) ? 25 : 0) - o / 1000;   // gleich gut: eher unten, nah am Daumen
      if (w < wert) { wert = w; best = o; }
    }
    return best;
  };
  let best = suche(tabu.concat(kasten(WICHTIG))); if (best == null) best = suche(tabu);
  karte.classList.toggle('mh-kein-platz', best == null); wurzel.classList.toggle('mh-mit-karte', best != null);   // nirgends Platz: solange steht der kleine Knopf da, im Blatt geht es weiter
  if (z && best != null && trifftR(zr, x, best, b, best + hoch, 0)) z.classList.remove('mh-ziel');   // halb verdeckt markieren hilft niemandem
  if (best != null) karte.style.top = Math.round(best) + 'px';
  return best != null;
}
