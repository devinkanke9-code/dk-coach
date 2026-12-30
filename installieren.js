/* DK Coach — Als App aufs Handy (26.12.2026, Devin: „dass es richtig einfach zu installieren ist … dass es wirklich sich anfühlt wie eine App“)
   Erkennt Gerät und Browser und zeigt genau den einen Weg, der dort geht:
   - Android, Chrome, Edge: ein Knopf, der den Dialog des Systems öffnet (beforeinstallprompt). Gibt es den Dialog gerade nicht, drei Schritte mit Bild.
   - iPhone und iPad: drei Schritte mit Bild und einem Pfeil zur richtigen Stelle. Wo „Teilen“ sitzt, hängt von der iOS-Fassung ab (nachgelesen in Apples Benutzerhandbuch, 26.12.2026):
     bis iOS 18 unten in der Mitte, iOS 26 unter ••• unten rechts, ab iOS 27 unter dem Seitenmenü (drei Striche) links in der Adresszeile.
   - Browser in Instagram, WhatsApp und Co.: dort geht es nicht, also zuerst in Safari oder Chrome öffnen (Link kopieren).
   Nie zu sehen, wenn die App schon installiert läuft. Lädt nichts nach und schickt nichts. app.js gibt über einrichten() die Werkzeuge herein. */
let W = null, h = null, EREIGNIS = null;
const KARTEN = new Set();   // Karten auf der Seite: Kommt der System-Dialog erst später dazu, tauscht sich nur die Karte aus (vorher zeichnete die ganze Seite neu und sprang)
const WEG = 'dk_install_weg', PAUSE = 'dk_install_pause';   // endgültig ausgeblendet; „Später“ mit Zähler
const TAG = 864e5;

/* ---------- Welches Gerät, welcher Browser? Reine Funktion, damit sie sich mit Beispiel-Kennungen prüfen lässt ---------- */
const INNEN = [[/Instagram/i, 'Instagram'], [/WhatsApp/i, 'WhatsApp'], [/FBAN|FBAV|FB_IAB|Messenger/i, 'Facebook'], [/TikTok|musical_ly|BytedanceWebview/i, 'TikTok'], [/Snapchat/i, 'Snapchat'],
  [/Twitter/i, 'X'], [/LinkedInApp/i, 'LinkedIn'], [/Pinterest/i, 'Pinterest'], [/Telegram/i, 'Telegram'], [/\bLine\//i, 'Line'], [/\bGSA\//, 'der Google-App']];
export function geraet(ua, plattform, tippPunkte) {
  ua = String(ua || '');
  const ipad = /iPad/.test(ua) || ((plattform === 'MacIntel' || /Macintosh/.test(ua)) && tippPunkte > 1), ios = ipad || /iPhone|iPod/.test(ua), android = /Android/.test(ua);
  const innen = (INNEN.find(([m]) => m.test(ua)) || [])[1] || null, fassung = +((/Version\/(\d+)/.exec(ua) || [])[1] || 0);   // ab iOS 26 steht die echte Fassung nur noch hinter „Version/“
  if (ios) {
    const art = ipad ? 'ipad' : 'iphone';
    if (innen || (!/Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua))) return { art, weg: 'innen', innen: innen || 'dieser App', fassung };
    if (/CriOS/.test(ua)) return { art, weg: 'chrome', fassung };
    if (/FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|YaBrowser|Brave|Ddg\//.test(ua)) return { art, weg: 'andere', fassung };
    return { art, weg: 'safari', fassung };
  }
  if (android) {
    if (innen || /; wv\)/.test(ua)) return { art: 'android', weg: 'innen', innen: innen || 'dieser App', fassung: 0 };
    return { art: 'android', weg: /SamsungBrowser/.test(ua) ? 'samsung' : /Firefox/.test(ua) ? 'firefox' : 'chrome', fassung: 0 };
  }
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrom|Edg|OPR|Firefox/.test(ua)) return { art: 'mac', weg: fassung >= 17 ? 'safari' : 'alt', fassung };
  return { art: 'pc', weg: /Chrom|Edg/.test(ua) ? 'chrome' : 'andere', fassung: 0 };
}
const hier = () => geraet(navigator.userAgent, navigator.platform, navigator.maxTouchPoints || 0);

/* ---------- Zeichen (Stück für Stück gebaut, kein HTML-Text) ---------- */
const FORM = {
  teilen: 'M12 15V3.2M8.2 6.8 12 3l3.8 3.8M8 10H6.2A1.7 1.7 0 0 0 4.5 11.7v7.6A1.7 1.7 0 0 0 6.2 21h11.6a1.7 1.7 0 0 0 1.7-1.7v-7.6a1.7 1.7 0 0 0-1.7-1.7H16',
  seite: 'M4 6.5h16M4 12h16M4 17.5h10', plus: 'M8 3.5h8A4.5 4.5 0 0 1 20.5 8v8a4.5 4.5 0 0 1-4.5 4.5H8A4.5 4.5 0 0 1 3.5 16V8A4.5 4.5 0 0 1 8 3.5zM12 8v8M8 12h8',
  zurueck: 'M14.5 5 8 12l6.5 7', vor: 'M9.5 5 16 12l-6.5 7', buch: 'M12 6.5C10 5 7 4.6 3.5 5v13.2c3.5-.4 6.5 0 8.5 1.5 2-1.5 5-1.9 8.5-1.5V5C17 4.6 14 5 12 6.5zM12 6.5v13.2',
  tabs: 'M8.5 4h9A2.5 2.5 0 0 1 20 6.5v9M4 8.5h10A1.5 1.5 0 0 1 15.5 10v10H5.5A1.5 1.5 0 0 1 4 18.5z', stern: 'M12 4l2.4 5 5.5.7-4 3.8 1 5.5-4.9-2.7L7.1 19l1-5.5-4-3.8 5.5-.7z',
  striche: 'M4 6.5h16M4 12h16M4 17.5h16', holen: 'M3.5 5h17v11h-17zM8 20h8M12 7.5v5.5M9.5 10.8 12 13.3l2.5-2.5', dock: 'M3.5 5h17v14h-17zM7 16h10', pfeil: 'M12 4v15M5.5 12.5 12 19l6.5-6.5'
};
const NS = 'http://www.w3.org/2000/svg';
function zeichen(name, klasse) {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'in-z' + (klasse ? ' ' + klasse : ''));
  if (name === 'mehr' || name === 'punkte') for (const i of [5, 12, 19]) { const c = document.createElementNS(NS, 'circle'); c.setAttribute(name === 'mehr' ? 'cx' : 'cy', i); c.setAttribute(name === 'mehr' ? 'cy' : 'cx', 12); c.setAttribute('r', 1.9); c.setAttribute('class', 'in-voll'); s.append(c); }
  else { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', FORM[name]); s.append(p); }
  return s;
}
/* ---------- Kleine Bilder zu den Schritten: nachgezeichnete Leisten, das Gesuchte ist umrandet ---------- */
const ORT = 'devin-kanke.com';
const bild = (klasse, ...teile) => h('div', { class: 'in-bild ' + klasse, 'aria-hidden': 'true' }, teile);
const taste = (name, ziel) => h('span', { class: 'in-taste' + (ziel ? ' ziel' : '') }, zeichen(name));
const feld = (...teile) => h('span', { class: 'in-feld' }, teile, h('span', { class: 'in-ort', text: ORT }));
const danach = (name, wort) => h('span', { class: 'in-danach' }, zeichen('vor', 'klein'), h('span', { class: 'in-chip' }, zeichen(name), wort));
const zeile = (wort, name, ziel) => h('span', { class: 'in-zeile' + (ziel ? ' ziel' : '') }, h('span', { text: wort }), zeichen(name));
const dialog = (knopf, schalter) => bild('in-dialog', h('img', { src: 'icon-180.png', alt: '', width: 40, height: 40 }), h('span', { class: 'in-name', text: 'Devin Kanke' }), h('span', { class: 'in-fertig ziel', text: knopf }), schalter ? h('span', { class: 'in-web' }, h('span', { text: 'Als Web-App öffnen' }), h('i')) : null);
const B = {
  safari27: () => bild('in-leiste', taste('zurueck'), feld(h('span', { class: 'in-taste ziel' }, zeichen('seite'))), danach('teilen', 'Teilen')),
  safari26: () => bild('in-leiste', feld(), taste('mehr', true), danach('teilen', 'Teilen')),
  safariAlt: () => bild('in-leiste', taste('zurueck'), taste('vor'), taste('teilen', true), taste('buch'), taste('tabs')),
  oben: () => bild('in-leiste', feld(), taste('teilen', true), taste('tabs')),
  chromeIphone: () => bild('in-leiste', h('span', { class: 'in-feld' }, h('span', { class: 'in-ort', text: ORT }), h('span', { class: 'in-taste ziel' }, zeichen('teilen')))),
  android: () => bild('in-leiste eckig', feld(), taste('tabs'), taste('punkte', true)),
  samsung: () => bild('in-leiste eckig', taste('zurueck'), taste('vor'), taste('stern'), taste('tabs'), taste('striche', true)),
  pc: () => bild('in-leiste eckig', h('span', { class: 'in-feld' }, h('span', { class: 'in-ort', text: ORT }), h('span', { class: 'in-taste ziel' }, zeichen('holen'))), taste('punkte')),
  liste: (wort, name) => bild('in-liste', zeile('Lesezeichen hinzufügen', 'buch'), zeile(wort, name || 'plus', true))
};
/* ---------- Die Wege: [Titel, Untertitel, Schritte [Text, Bild], Pfeil, Nachsatz] ---------- */
const t = (...teile) => h('p', null, teile.map((x) => (Array.isArray(x) ? h('b', { text: x[0] }) : x)));
function weg(g) {
  const zu = g.fassung >= 26 && g.art === 'iphone' ? 'Zu Home-Bildschirm hinzufügen' : 'Zum Home-Bildschirm';
  const ende = (schalter) => [schalter ? t('Lass ', ['„Als Web-App öffnen“'], ' an und tippe auf ', ['„Hinzufügen“'], '.') : t('Tippe oben rechts auf ', ['„Hinzufügen“'], '.'), dialog('Hinzufügen', schalter)];
  if (g.art === 'iphone' && g.weg === 'safari') {
    const erst = g.fassung >= 27 ? [t('Tippe links in der Adresszeile auf ', zeichen('seite', 'wort'), ' und dann auf ', ['„Teilen“'], '.'), B.safari27()]
      : g.fassung >= 26 ? [t('Tippe unten rechts auf ', zeichen('mehr', 'wort'), ' und dann auf ', ['„Teilen“'], '.'), B.safari26()]
        : [t('Tippe unten in der Mitte auf ', zeichen('teilen', 'wort'), ' ', ['Teilen'], '.'), B.safariAlt()];
    return { titel: 'Als App aufs iPhone', schritte: [erst, [t('Wische etwas nach unten und tippe auf ', ['„' + zu + '“'], '.'), B.liste(zu)], ende(g.fassung >= 26)],
      pfeil: g.fassung >= 27 ? 'links' : g.fassung >= 26 ? 'rechts' : 'mitte',
      hilfe: g.fassung < 26 ? null : ['Siehst du das Teilen-Zeichen ', zeichen('teilen', 'wort'), ' schon unten in der Leiste? Dann tippe direkt darauf. '] };
  }
  if (g.art === 'ipad' && g.weg === 'safari') return { titel: 'Als App aufs iPad', schritte: [[t('Tippe oben rechts auf ', zeichen('teilen', 'wort'), ' ', ['Teilen'], '.'), B.oben()],
    [g.fassung >= 26 ? t('Tippe auf ', ['„Mehr anzeigen“'], ' und dann auf ', ['„Zum Home-Bildschirm“'], '.') : t('Tippe auf ', ['„Zum Home-Bildschirm“'], '.'), B.liste('Zum Home-Bildschirm')], ende(g.fassung >= 26)], pfeil: 'oben' };
  if (g.weg === 'chrome' && (g.art === 'iphone' || g.art === 'ipad')) return { titel: g.art === 'ipad' ? 'Als App aufs iPad' : 'Als App aufs iPhone', schritte: [[t('Tippe rechts in der Adresszeile auf ', zeichen('teilen', 'wort'), ' ', ['Teilen'], '.'), B.chromeIphone()],
    [t('Wische nach unten und tippe auf ', ['„Zum Startbildschirm hinzufügen“'], ' oder ', ['„Zum Home-Bildschirm“'], '.'), B.liste('Zum Startbildschirm hinzufügen')], ende(false)], pfeil: 'oben', link: 'Klappt es nicht? In Safari geht es immer: Link kopieren und dort einfügen.' };
  if (g.weg === 'innen' || g.weg === 'andere') {
    const apfel = g.art !== 'android', ziel = apfel ? 'Safari' : 'Chrome';
    return { titel: 'Öffne die Seite zuerst in ' + ziel, unter: g.weg === 'innen' ? 'Du bist gerade im Browser von ' + g.innen + '. Von hier aus geht es nicht.' : 'In diesem Browser geht es nicht zuverlässig.',
      schritte: [[t('Kopier den Link zur Seite.'), 'kopieren'], [t('Öffne ', [ziel], '.'), null], [apfel ? t('Halte den Finger auf die Adresszeile und tippe auf ', ['„Einsetzen und öffnen“'], '.') : t('Halte den Finger auf die Adresszeile, tippe auf ', ['„Einfügen“'], ' und öffne die Seite.'), null],
        [t('Tippe dort noch einmal auf ', ['„' + geraeteName() + '“'], '.'), null]] };
  }
  if (g.art === 'android') {
    const s = g.weg === 'samsung', fertig = [t('Bestätige mit ', [s ? '„Hinzufügen“' : '„Installieren“'], '.'), dialog(s ? 'Hinzufügen' : 'Installieren')];
    return { titel: 'Als App aufs Handy', schritte: [[s ? t('Tippe unten rechts auf ', zeichen('striche', 'wort'), '.') : t('Tippe oben rechts auf ', zeichen('punkte', 'wort'), '.'), s ? B.samsung() : B.android()],
      [s ? t('Tippe auf ', ['„Seite hinzufügen zu“'], ' und dann auf ', ['„Startbildschirm“'], '.') : t('Tippe auf ', ['„Zum Startbildschirm hinzufügen“'], ' oder ', ['„App installieren“'], '.'), bild('in-liste', zeile(s ? 'Startbildschirm' : 'Zum Startbildschirm hinzufügen', 'plus', true))], fertig],
      hilfe: ['Fehlt der Eintrag? Dann ist die App schon da: Schau auf deinem Startbildschirm nach „Devin Kanke“.'] };
  }
  if (g.art === 'mac' && g.weg === 'safari') return { titel: 'Als App auf den Mac', schritte: [[t('Klick oben im Menü auf ', ['„Ablage“'], '.'), null], [t('Wähle ', ['„Zum Dock hinzufügen“'], '.'), bild('in-liste', zeile('Zum Dock hinzufügen …', 'dock', true))], [t('Klick auf ', ['„Hinzufügen“'], '.'), dialog('Hinzufügen')]] };
  if (g.weg === 'chrome') return { titel: 'Als App auf den Computer', schritte: [[t('Klick rechts in der Adresszeile auf ', zeichen('holen', 'wort'), '.'), B.pc()], [t('Klick auf ', ['„Installieren“'], '.'), dialog('Installieren')]], hilfe: ['Fehlt das Zeichen? Dann ist die App schon installiert, oder du findest sie im Menü ⋮ unter „Seite als App installieren“.'] };
  return { titel: 'Als App aufs Handy', unter: 'Am besten auf dem Handy: Öffne dort die Seite in Safari (iPhone) oder Chrome (Android).', schritte: [[t('Kopier den Link und schick ihn dir aufs Handy.'), 'kopieren'], [t('Öffne ihn dort und tippe auf ', ['„Als App aufs Handy“'], '.'), null]] };
}
// Nimmt die App den Plan mit? Android teilt den Speicher mit dem Browser. iPhone, iPad und Mac trennen beides: Dort zählt nur, was in der Adresse steht (deshalb bekommt das iPhone kein Manifest, siehe app.js)
function planSatz(g) {
  if (!W.eingeloggt()) return null;
  const mit = /[#&]c=\d/.test(location.hash);
  if (g.weg === 'innen' || g.weg === 'andere') return mit ? 'Dein Plan steckt im Link und kommt mit.' : 'Dort gibst du einmal deinen Code ein. Er steht in Devins Nachricht.';   // anderer Browser, anderer Speicher
  if (g.art === 'android' || g.art === 'pc') return 'Dein Plan und deine Trainings sind in der App sofort da.';
  const code = mit && g.weg === 'safari' && g.art !== 'mac' ? 'Dein Plan kommt mit: Die App loggt dich beim ersten Öffnen von selbst ein.' : 'Beim ersten Öffnen fragt die App einmal nach deinem Code. Er steht in Devins Nachricht.';
  return code + (W.trainings() ? ' Trainings, die du hier schon eingetragen hast, bleiben im Browser.' : '');
}
const linkHier = () => (/[#&](c|z)=/.test(location.hash) ? location.href : location.origin + location.pathname);   // mit Devins Link in der Adresse kommt der Plan auch in Safari an

/* ---------- Anleitung als Blatt ---------- */
export function anleitung() {
  if (W.installiert()) return;
  if (EREIGNIS) { fragen(); return; }
  const g = hier(), w = weg(g), satz = planSatz(g);
  if (g.art === 'iphone' || g.art === 'ipad') startbild();
  const kopierKnopf = (haupt) => { const k = h('button', { class: 'knopf' + (haupt ? ' haupt' : ''), type: 'button', text: 'Link kopieren', onclick: () => W.kopieren(k, linkHier()) }); return k; };
  let oben = null;
  if (w.pfeil === 'oben') { oben = h('div', { class: 'in-oben', 'aria-hidden': 'true' }, zeichen('pfeil'), h('span', { text: 'Hier ist Teilen' })); document.body.append(oben); }
  W.oeffneBlatt(w.titel, w.unter || 'In ' + (w.schritte.length === 2 ? 'zwei' : 'drei') + ' Schritten, ohne App Store.', [h('div', { class: 'in-blatt' + (w.pfeil ? ' mit-' + w.pfeil : '') },
    h('ol', { class: 'in-schritte' }, w.schritte.map(([text, b]) => h('li', null, h('div', { class: 'in-text' }, text), b === 'kopieren' ? kopierKnopf(true) : b))),
    satz ? h('p', { class: 'in-plan', text: satz }) : null,
    w.hilfe ? h('p', { class: 'klein leise' }, w.hilfe) : null,
    w.link ? h('div', { class: 'in-ausweg' }, h('p', { class: 'klein leise', text: w.link }), kopierKnopf(false)) : null,
    w.pfeil && w.pfeil !== 'oben' ? h('div', { class: 'in-pfeil ' + w.pfeil, 'aria-hidden': 'true' }, h('span', { text: 'Hier geht’s los' }), zeichen('pfeil')) : null)], () => { if (oben) oben.remove(); });
}
async function fragen() {
  const e = EREIGNIS; if (!e) return;
  EREIGNIS = null;   // der Browser erlaubt den Dialog je Ereignis nur einmal
  try { await e.prompt(); const wahl = await e.userChoice; if (wahl && wahl.outcome === 'accepted') fertig(); } catch (x) { /* Browser hat abgelehnt: Die Karte zeigt jetzt die Schritte */ }
  neuZeichnen();
}
let FERTIG = false;
function fertig() {
  if (FERTIG) return; FERTIG = true;
  W.speicher.schreib(WEG, true); EREIGNIS = null; neuZeichnen();
  W.toast('Geschafft. „Devin Kanke“ liegt jetzt bei deinen Apps.');
}
function neuZeichnen() { for (const k of [...KARTEN]) { if (!k.el.isConnected) { KARTEN.delete(k); continue; } const neu = k.bau(); if (neu) { k.el.replaceWith(neu); k.el = neu; } else { k.el.remove(); KARTEN.delete(k); } } }
function merken(bau) { const el = bau(); if (el) { const k = { el, bau }; KARTEN.add(k); if (KARTEN.size > 12) for (const x of [...KARTEN]) if (x !== k && !x.el.isConnected) KARTEN.delete(x); } return el; }

/* ---------- Karten ---------- */
const knopfText = () => (EREIGNIS ? 'App installieren' : 'So geht’s');
const nutzen = () => { const g = hier(), was = W.eingeloggt() ? 'dein Plan ist da' : 'die App ist offen'; return g.art === 'mac' || g.art === 'pc' ? 'Ein Klick und ' + was + '. Im eigenen Fenster und auch ohne Internet.' : 'Ein Tipp auf deinem ' + (g.art === 'android' ? 'Startbildschirm' : 'Home-Bildschirm') + ' und ' + was + '. Im Vollbild und auch ohne Internet.'; };
const geraeteName = () => { const a = hier().art; return a === 'iphone' ? 'Als App aufs iPhone' : a === 'ipad' ? 'Als App aufs iPad' : a === 'mac' || a === 'pc' ? 'Als App auf den Computer' : 'Als App aufs Handy'; };
// Dauerhaft zu finden: Infos, Startseite, Willkommen
export function karte(ohneTitel) {
  if (W.installiert()) return null;
  return merken(() => (W.installiert() ? null : h('section', { class: 'block in-karte' },
    h('img', { class: 'in-app', src: 'icon-180.png', alt: '', width: 56, height: 56 }),
    h('div', { class: 'in-wort' }, ohneTitel ? null : h('h2', { text: geraeteName() }), h('p', { class: 'leise klein', text: nutzen() })),
    h('button', { class: 'knopf haupt', type: 'button', onclick: anleitung, text: knopfText() }))));
}
// Nur der Knopf für den System-Dialog (nach dem Umzug auf die neue Adresse), sonst nichts
export const knopf = () => (W.installiert() ? null : merken(() => (EREIGNIS ? h('button', { class: 'knopf haupt', type: 'button', onclick: fragen, text: 'App installieren' }) : h('span', { hidden: true }))));   // der Platzhalter wird zum Knopf, sobald der Browser so weit ist
// Zur passenden Zeit auf „Heute“: Der Plan ist da, die Tour ist vorbei. „Später“ schweigt 3, dann 14 Tage, nach dem dritten Mal für immer (unter Infos bleibt es)
export function darfAnbieten(jetzt) {
  if (W.installiert() || W.speicher.lies(WEG, false) || !W.eingeloggt() || !W.tourVorbei()) return false;
  const p = W.speicher.lies(PAUSE, null); return !(p && (p.n >= 3 || p.bis > jetzt));
}
export function angebot() {
  if (!darfAnbieten(Date.now())) return null;
  const spaeter = () => { const p = W.speicher.lies(PAUSE, null) || { n: 0 }, n = (p.n || 0) + 1; W.speicher.schreib(PAUSE, { n, bis: Date.now() + (n === 1 ? 3 : 14) * TAG }); neuZeichnen(); W.toast('Alles klar. Du findest es jederzeit unter Infos.'); };
  return merken(() => (darfAnbieten(Date.now()) ? h('section', { class: 'block in-karte in-angebot', 'aria-label': geraeteName() },
    h('img', { class: 'in-app', src: 'icon-180.png', alt: '', width: 56, height: 56 }),
    h('div', { class: 'in-wort' }, h('h2', { text: geraeteName() }), h('p', { class: 'leise klein', text: nutzen() })),
    h('div', { class: 'in-knoepfe' }, h('button', { class: 'knopf haupt', type: 'button', onclick: anleitung, text: knopfText() }), h('button', { class: 'knopf text', type: 'button', onclick: spaeter, text: 'Später' }))) : null));
}

/* ---------- Startbild fürs iPhone ----------
   Das iPhone will für jede Bildschirmgröße ein eigenes, punktgenaues Bild (über 20 Dateien). Statt Dateien malt die Seite es für genau dieses Gerät: Farbe der Welt, Zeichen, Name.
   Safari merkt es sich beim Hinzufügen. Klappt es nicht, zeigt das iPhone wie bisher kurz die Grundfarbe. */
let GEMALT = '';
export function startbild() {
  const farbe = getComputedStyle(document.documentElement).backgroundColor, b = Math.min(screen.width, screen.height), hh = Math.max(screen.width, screen.height), d = window.devicePixelRatio || 2;
  if (W.installiert() || GEMALT === farbe || !b) return Promise.resolve(null);
  GEMALT = farbe;
  return new Promise((ok) => {
    const i = new Image(); i.onerror = () => { GEMALT = ''; ok(null); };
    i.onload = () => { try {
      const c = document.createElement('canvas'); c.width = Math.round(b * d); c.height = Math.round(hh * d);
      const x = c.getContext('2d'), s = 112, l = (b - s) / 2, o = hh / 2 - s / 2 - 30; x.scale(d, d);
      x.fillStyle = farbe; x.fillRect(0, 0, b, hh);
      x.save(); x.beginPath(); if (x.roundRect) x.roundRect(l, o, s, s, 26); else x.rect(l, o, s, s); x.clip(); x.drawImage(i, l, o, s, s); x.restore();
      x.fillStyle = '#F2F5F4'; x.font = '700 22px Figtree, system-ui, sans-serif'; x.textAlign = 'center'; x.fillText('Devin Kanke Coach', b / 2, o + s + 44);
      document.querySelectorAll('link[rel="apple-touch-startup-image"]').forEach((e) => e.remove());
      const link = h('link', { rel: 'apple-touch-startup-image', media: '(orientation: portrait)', href: c.toDataURL('image/png') }); document.head.append(link); ok(link);
    } catch (e) { ok(null); } };
    i.src = 'icon-512.png';
  });
}

export function einrichten(w) {
  W = w; h = w.h;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); EREIGNIS = e; neuZeichnen(); });
  window.addEventListener('appinstalled', () => fertig());
  const g = hier();
  if ((g.art === 'iphone' || g.art === 'ipad') && !w.installiert()) {
    let gescrollt = 0; window.addEventListener('scroll', () => { gescrollt = Date.now(); }, { passive: true });
    const malen = () => { if (Date.now() - gescrollt < 800) setTimeout(malen, 800); else startbild().catch(() => {}); };   // nie mitten im Wischen
    setTimeout(malen, 6000);
  }   // auch wer ohne die Anleitung hinzufügt, bekommt das Startbild
}
