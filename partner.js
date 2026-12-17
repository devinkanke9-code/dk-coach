// DK Coach — Zusammen trainieren („Dual-System“, 15.12.2026): die Seite des Kunden. Einladung mit QR-Code, das Band im Training und die Knöpfe zum Partner.
// Lädt erst, wenn der Kunde die Leiste auf „Heute“ antippt (oder ein gemeinsames Training noch offen ist). Das Training allein kennt diese Datei nicht.
//
// Wer macht was: Der Partner-Server sagt nur, wer dran ist. partner-verbindung.js hält die Leitung, partner-anzeige.js macht daraus die großen Worte, diese Datei zeichnet sie.
// Das Training selbst (Sätze, Werte, Punkte, Verlauf) gehört app.js. Hierher kommt davon nichts, und von hier geht nur ein kleiner, geprüfter Stand dorthin (W.stand).
// Alles, was vom anderen Handy kommt, ist fremder Text: Zahlen werden geprüft, der Name steht nur als Text da, nie als HTML.
import { partnerVerbindung } from './partner-verbindung.js';
import { bild, signal, zeit, kurzwort, naechster, satzstand } from './partner-anzeige.js';
import { sitzungsPlan } from './gast-regeln.js';
import { qrSvg } from './qr-zeichnen.js';

const NS = 'http://www.w3.org/2000/svg';
// Immer Wort und Zeichen, nie nur Farbe
const ZEICHEN = { start: 'M8.5 5.2v13.6L19.2 12z', pause: 'M7.4 5.5h3.4v13H7.4zM13.2 5.5h3.4v13h-3.4z', haken: 'M5 12.6l4.4 4.4L19 7.4', kreuz: 'M7 7l10 10M17 7L7 17', warten: 'M7.5 4.5h9M7.5 19.5h9M8.5 4.5c0 4 7 5 7 7.5s-7 3.5-7 7.5M15.5 4.5c0 4-7 5-7 7.5s7 3.5 7 7.5',
  frage: 'M9 9.2a3 3 0 1 1 4.2 2.9c-.9.4-1.2 1-1.2 2M12 17.6v.1', suche: 'M19 12a7 7 0 1 1-2-4.9M19 4.5v3.4h-3.4', teilen: 'M12 14.5V4M8.2 7.4L12 3.6l3.8 3.8M6 11.5v7a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5v-7' };
const VOLL = ['start', 'pause'];
export function zeichen(name) {
  const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'pt-zeichen' + (VOLL.indexOf(name) >= 0 ? ' voll' : '')); p.setAttribute('d', ZEICHEN[name] || ZEICHEN.suche); s.append(p); return s;
}
/* Das Zeichen der Funktion: zwei Kreise, „Du“ und der Partner. Wer trainiert, dessen Kreis ist groß und hell mit ▶, der andere ist klein mit ❚❚. */
export function kreise(h, du, er) {
  const einer = (k, o) => h('span', { class: 'pt-kreis ' + k + (o.an ? ' an' : '') + (o.fehlt ? ' fehlt' : '') }, h('i', null, zeichen(o.zeichen)), o.name ? h('small', { text: o.name }) : null);
  return h('span', { class: 'pt-kreise', 'aria-hidden': 'true' }, einer('du', du), einer('er', er));
}

// Stil nachladen, bevor das erste Teil erscheint (sonst blitzt es ungestaltet auf). Lädt er nicht, geht es trotzdem weiter
const stil = () => new Promise((ok) => {
  if (document.getElementById('pt-stil')) { ok(); return; }
  const l = document.createElement('link'); l.id = 'pt-stil'; l.rel = 'stylesheet'; l.href = new URL('./partner.css', import.meta.url).href; l.onload = l.onerror = () => ok(); document.head.append(l); setTimeout(ok, 1500);
});
export const bereitMachen = stil;

const ganz = (x, von, bis) => (Number.isInteger(x) && x >= von && x <= bis ? x : null);
const LAGEN = ['dran', 'satz', 'wartet', 'pause', 'raus'];

/* W = was app.js dazu gibt: { h, server, ablage, seite, toast, ansagen, blatt(titel, unter, inhalt, zu), blattZu(sofort), nachDemBlatt(tun), beginnen(), stand(s), neuZeichnen(), ton(name), fertig(), allein(warum), offen(): läuft schon ein gemeinsames Training auf diesem Handy } */
export function steuerung(W) {
  const h = W.h;
  let letzter = null, aus = false, nach = null, lobby = null, uhr = 0, gestartet = W.offen(), gebaut = 0, wort = '', wegSeit = 0;
  const v = partnerVerbindung({ server: W.server, ablage: W.ablage, schluesselName: W.schluessel, melde });
  const sicht = () => letzter && letzter.sicht, jetzt = () => v.serverJetzt(), er = () => (letzter && letzter.name) || 'Partner';
  const jetztBild = () => bild(letzter || v.zustand(), jetzt());

  /* ---------- Was vom Server kommt ---------- */
  function melde(z) {
    if (aus) { if (nach) nach(); return; }
    const alt = letzter; letzter = z;
    const s = z.sicht, ton = signal(alt && alt.sicht, s);
    wegSeit = z.verbindung === 'da' ? 0 : wegSeit || Date.now();
    if (z.ende && !(s && s.phase === 'fertig')) { geendet(z.ende); return; }
    if (s && s.phase === 'beendet') { geendet('zu_ende'); return; }
    if (s && s.phase === 'fertig') { schluss(); if (s.grund === 'geschafft') W.fertig(); else W.allein('vorbei'); return; }
    if (s && s.phase === 'laeuft') {
      if (!s.partner && s.partnerWeg) { const wer = alt && alt.name; loesen('beenden'); W.allein('gegangen', wer || ''); return; }
      if (!gestartet) { gestartet = true; if (lobby) { lobbyZu(true); W.nachDemBlatt(losgehts); } else losgehts(); return; }
      weitergeben(z);
      if (ton === 'dran' || ton === 'los') W.ton(ton);
    }
    malen();
  }
  function losgehts() { if (aus) return; if (!W.beginnen()) { loesen('beenden'); return; } if (letzter) { weitergeben(letzter); W.neuZeichnen(); } W.ton('start'); }
  // Nur Zahlen in erlaubten Grenzen gehen ins Training: welche Übung, welcher Satz, wer dran ist, wie lange noch. Sonst nichts
  function weitergeben(z) {
    const s = z.sicht, i = s.ich, ue = ganz(s.ue.nr, 0, 59), satz = ganz(i.satz, 0, 20);
    if (ue == null || satz == null || LAGEN.indexOf(i.lage) < 0) return;
    if (z.unterwegs && z.unterwegs.tat === 'satz_fertig') return;   // der eigene Satz ist schon gespeichert, der Server weiß es nur noch nicht
    const steht = s.halt ? s.halt.seit : jetzt(), zahl = (x) => (Number.isFinite(x) ? x : 0);
    W.stand({ ue, satz, lage: i.lage, lauf: i.lage === 'satz' ? zahl(steht - i.seit) : 0, rest: pausenUhr(s) ? Math.max(0, zahl(i.bis - steht)) : null, halt: s.halt ? Math.max(0, zahl(jetzt() - s.halt.seit)) : null });
  }
  const pausenUhr = (s) => s.ich.bis > 0 && (s.ich.lage === 'pause' || s.ich.lage === 'dran' || (s.ich.lage === 'raus' && s.modus === 'abwechselnd'));
  function geendet(grund) {
    const war = gestartet; if (lobby) lobbyZu(); schluss();
    if (war) W.allein(grund === 'ersetzt' ? 'ersetzt' : 'vorbei'); else { W.vergessen(); if (grund !== 'selbst') W.toast(grund === 'ersetzt' ? 'Die Einladung ist in einem anderen Fenster offen.' : 'Die Einladung ist beendet.'); }
  }
  function schluss() { aus = true; clearInterval(uhr); nach = null; v.aufhoeren(); }
  /* Lösen: Hier geht es sofort allein weiter (oder zu Ende). Dem Server wird im Hintergrund noch Bescheid gesagt, damit der Partner nicht wartet.
     'allein' = der Partner hört auf, 'beenden' = Schluss für beide, 'still' = nur hier vergessen. Ohne Netz räumt der Server nach 30 Minuten selbst auf. */
  function loesen(wie) {
    if (aus) return; aus = true; clearInterval(uhr); if (lobby) lobbyZu();
    if (wie === 'still' || !sicht() || v.zustand().verbindung !== 'da') { v.aufhoeren(); return; }
    const zu = () => { nach = null; clearTimeout(frist); v.aufhoeren(); }, frist = setTimeout(zu, 6000);
    let drin = false;
    nach = () => {
      if (drin) return; drin = true;
      const z = v.zustand(), s = z.sicht;
      if (z.ende || !s || s.phase === 'fertig' || s.phase === 'beendet') setTimeout(zu, 0); else if (!z.unterwegs) v.tat(wie === 'allein' && s.partner ? 'allein' : 'beenden');
      drin = false;
    };
    nach();
  }

  /* ---------- Einladung: QR-Code groß, dann „Training starten“ ---------- */
  function lobbyAuf() {
    const el = h('div', { class: 'pt-lobby' }); lobby = { el, fassung: '' };
    W.blatt('Zusammen trainieren', null, [el], () => { const war = lobby; lobby = null; if (war && !war.still && !aus) { loesen('beenden'); W.vergessen(); } });
    const b = el.closest('.blatt'); if (b) b.classList.add('pt-blatt');
    clearInterval(uhr); uhr = setInterval(malen, 250); malen();
  }
  function lobbyZu(sofort) { if (!lobby) return; lobby.still = true; lobby = null; clearInterval(uhr); W.blattZu(sofort); }
  async function teilen(link, knopf) {
    const text = 'Trainier mit mir! Öffne den Link auf deinem Handy, ohne Konto und ohne App.';
    try { if (navigator.share) { await navigator.share({ title: 'Zusammen trainieren', text, url: link }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(link); W.toast('Link kopiert. Schick ihn deinem Partner.'); } catch (e) { const f = h('input', { class: 'eingabe', readonly: true, value: link, 'aria-label': 'Link zum Einladen' }); knopf.replaceWith(f); f.select(); }
  }
  function lobbyMalen() {
    const z = letzter || v.zustand(), s = z.sicht, b = jetztBild(), da = z.verbindung === 'da', partner = s && s.partner, offen = s && s.phase === 'lobby' && !partner && jetzt() < (s.einladungBis || 0);
    const art = !s ? 'verbinde' : partner ? 'da' : offen ? 'qr' : 'alt', link = art === 'qr' ? v.link(W.seite) : null;
    const neu = JSON.stringify([art, link, da, z.verbindung, z.versuche > 3, partner && [partner.da, z.name], s && s.modus, z.unterwegs && z.unterwegs.tat]);
    const rest = lobby.el.querySelector('.pt-rest'); if (rest && s && s.einladungBis) { const t = 'noch ' + zeit(Math.max(0, Math.ceil((s.einladungBis - jetzt()) / 1000))); if (rest.textContent !== t) rest.textContent = t; }
    if (neu === lobby.fassung) return;
    const vorher = lobby.art; lobby.fassung = neu; lobby.art = art;
    const tu = (tat, felder) => () => { if (!v.tat(tat, felder)) W.toast('Einen Moment, ich verbinde noch.'); };
    const modus = (m, name, satz) => h('button', { type: 'button', class: 'pt-modus', 'aria-pressed': String(!!s && s.modus === m), disabled: !da, onclick: tu('modus', { modus: m }) }, h('b', { text: name }), h('small', { text: satz }));
    const modi = h('div', { class: 'pt-modi', role: 'group', 'aria-label': 'Wie ihr trainiert' }, modus('abwechselnd', 'Abwechselnd', 'Einer nach dem anderen'), modus('gemeinsam', 'Gemeinsam', 'Beide gleichzeitig'));
    const lage = (zeichenName, text, klein) => h('p', { class: 'pt-lage' + (zeichenName === 'haken' ? ' gut' : ''), role: 'status' }, zeichen(zeichenName), h('span', null, h('b', { text }), klein ? h('small', klein) : null));
    let teile;
    if (art === 'verbinde') teile = [h('div', { class: 'pt-qr leer' }, zeichen('suche')), lage('suche', z.verbindung === 'offline' ? 'Dein Handy hat gerade kein Netz' : 'Verbinde …', { text: z.versuche > 3 ? 'Der Partner-Server antwortet gerade nicht. Allein trainieren geht immer.' : 'Einen kleinen Moment.' })];
    else if (art === 'qr') {
      const qr = h('div', { class: 'pt-qr', role: 'img', 'aria-label': 'QR-Code für deinen Partner' }); qr.append(qrSvg(link));
      teile = [h('p', { class: 'pt-satz', text: 'Dein Partner scannt den Code mit seiner Kamera. Kein Konto, keine App.' }), qr,
        lage(da ? 'warten' : 'suche', da ? 'Warte auf deinen Partner' : b.verbindung.wort, { class: 'pt-rest', text: '' }),
        h('button', { class: 'knopf pt-teilen', type: 'button', onclick: (e) => teilen(link, e.currentTarget) }, zeichen('teilen'), h('span', { text: 'Link teilen' })), modi];
    } else if (art === 'alt') teile = [h('div', { class: 'pt-qr leer' }, zeichen('kreuz')), lage('kreuz', 'Der QR-Code ist abgelaufen', { text: 'Aus Sicherheit gilt er nur 10 Minuten.' }),
      h('button', { class: 'knopf haupt pt-los', type: 'button', disabled: !da, onclick: () => { v.neuEinladen().then((ok) => { if (!ok) W.toast('Einen Moment, ich verbinde noch.'); }); } , text: 'Neuer QR-Code' })];
    else teile = [kreise(h, { an: true, zeichen: 'haken', name: 'Du' }, { an: partner.da, fehlt: !partner.da, zeichen: partner.da ? 'haken' : 'suche', name: er() }),
      h('p', { class: 'pt-gross', role: 'status', text: (z.name || 'Dein Partner') + (partner.da ? ' ist da' : ' ist gerade weg') }), modi,
      h('button', { class: 'knopf haupt pt-los', type: 'button', disabled: !da || !partner.da || !s.modus || !!z.unterwegs, onclick: tu('start') }, zeichen('start'), h('span', { text: 'Training starten' })),
      h('button', { class: 'knopf text klein', type: 'button', onclick: () => { if (performance.now() - gebaut < 500) return; lobbyZu(); loesen('beenden'); W.vergessen(); }, text: 'Abbrechen' })];
    const fokus = lobby.el.contains(document.activeElement);
    lobby.el.dataset.art = art; lobby.el.replaceChildren(...teile);
    if (vorher !== art) { gebaut = performance.now(); if (art === 'da') { W.ton('da'); W.ansagen((z.name || 'Dein Partner') + ' ist da. Ihr könnt starten.'); } }
    if (fokus || (vorher && vorher !== art && art === 'da')) { const k = lobby.el.querySelector('.pt-los:not([disabled])'); if (k) try { k.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
    if (rest || art === 'qr') lobbyRest();
  }
  function lobbyRest() { const r = lobby && lobby.el.querySelector('.pt-rest'), s = sicht(); if (r && s && s.einladungBis) r.textContent = 'noch ' + zeit(Math.max(0, Math.ceil((s.einladungBis - jetzt()) / 1000))); }

  /* ---------- Im Training: das Band (wer ist dran) und der eine Knopf zum Partner ---------- */
  let bandEl = null, hauptEl = null, bandFassung = '', hauptFassung = '';
  const band = () => { bandEl = h('section', { class: 'pt-band', 'aria-label': 'Training zu zweit' }); bandFassung = ''; malenBand(); return bandEl; };
  const haupt = () => { hauptEl = h('div', { class: 'pt-haupt' }); hauptFassung = ''; malenHaupt(); return hauptEl; };
  // Steht unten schon groß, was danach kommt (kein Knopf, also Warten), dann steht es im Band nicht noch einmal
  const wartetMit = (s, b) => !s.halt && s.ich.lage !== 'satz' && s.ich.lage !== 'dran' && !(b.knoepfe || []).some((x) => x.haupt);
  function malenBand() {
    if (!bandEl) return;
    const z = letzter || v.zustand(), s = z.sicht, b = jetztBild(), da = z.verbindung === 'da', p = s && s.partner, i = s && s.ich;
    const unterwegs = z.unterwegs && z.unterwegs.tat === 'satz_fertig';
    const ich = !!i && !s.halt && !unterwegs && (i.lage === 'satz' || i.lage === 'dran'), sie = !!p && !s.halt && da && p.da && (p.lage === 'satz' || p.lage === 'dran');
    const wortJetzt = unterwegs && da ? 'SATZ GESPEICHERT' : s && da ? kurzwort(b, s) : b.wort, start = b.uhr && b.uhr.art === 'start' ? b.uhr.sek : null;
    const satz = !s ? b.unter : !da ? (unterwegs ? b.unter : b.verbindung.wort + '.') : s.halt ? b.unter : p && !p.da ? (z.name || 'Dein Partner') + ' hat gerade keine Verbindung.' : unterwegs || wartetMit(s, b) ? '' : naechster(s, z.name, jetzt());
    const allein = !s || !da || (p && !p.da);   // dann steht „Allein weiter“ gleich da, ohne Umweg
    const neu = JSON.stringify([wortJetzt, start, satz, ich, sie, p && [p.da, p.satz, p.soll, p.lage, p.bereit], z.name, allein, !!(s && s.halt)]);
    if (neu === bandFassung) return; bandFassung = neu;
    if (wortJetzt !== wort) { wort = wortJetzt; gebaut = performance.now(); }
    const erZeichen = !da || !p || !p.da ? 'suche' : s.halt ? 'pause' : sie ? 'start' : p.lage === 'raus' || p.lage === 'wartet' || p.bereit ? 'haken' : 'pause', duZeichen = s && s.halt ? 'pause' : ich ? 'start' : i && (i.lage === 'raus' || i.lage === 'wartet' || i.bereit || unterwegs) ? 'haken' : 'pause';
    bandEl.dataset.zeichen = b.zeichen; bandEl.classList.toggle('ich', ich);
    bandEl.replaceChildren(kreise(h, { an: ich, zeichen: duZeichen, name: 'Du' }, { an: sie, fehlt: !da || !p || !p.da, zeichen: erZeichen, name: er() }),
      h('div', { class: 'pt-worte' }, h('b', { class: 'pt-wort', role: 'status', text: start != null ? 'LOS IN ' + start : wortJetzt }), satz ? h('small', { text: satz }) : null,
        p && da && p.da && !s.halt ? h('small', { class: 'pt-er', text: satzstand(p, z.name) }) : null),
      ...(allein ? [h('button', { class: 'knopf klein pt-allein', type: 'button', onclick: () => W.allein('selbst'), text: 'Allein weiter' })] : []));
  }
  function malenHaupt() {
    if (!hauptEl) return;
    const z = letzter || v.zustand(), s = z.sicht, b = jetztBild(), da = z.verbindung === 'da';
    const k = (b.knoepfe || []).find((x) => x.haupt && ['starten', 'bereit', 'fortsetzen'].indexOf(x.tat) >= 0), fest = !da || !!z.unterwegs;
    const warten = k ? '' : !s || !da ? b.verbindung.wort : naechster(s, z.name, jetzt()) || 'Gleich geht es weiter';   // der nächste Wechsel, groß
    const neu = JSON.stringify([k && [k.tat, k.text], fest, warten]); if (neu === hauptFassung) return; hauptFassung = neu;
    const fokus = hauptEl.contains(document.activeElement);
    hauptEl.replaceChildren(k ? h('button', { class: 'knopf haupt tm-gross pt-los', type: 'button', disabled: fest, onclick: () => tippe(k.tat) }, zeichen('start'), h('span', { text: k.text })) : h('p', { class: 'pt-warten' }, zeichen('warten'), h('span', { text: warten })));
    if (fokus && k) { const n = hauptEl.querySelector('button'); if (n) try { n.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
  }
  function tippe(tat) { if (performance.now() - gebaut < 250) return; if (v.tat(tat)) malen(); else W.toast(letzter && letzter.verbindung === 'da' ? 'Einen Moment …' : 'Dafür brauchst du kurz Netz. Oder tipp auf „Allein weiter“.'); }
  function malen() { if (aus) return; if (lobby) lobbyMalen(); if (bandEl && bandEl.isConnected) malenBand(); if (hauptEl && hauptEl.isConnected) malenHaupt(); }

  return {
    // Einladen: genau ein Tipp bis zum QR-Code. Raus gehen nur Übungs-Kennung, Sätze, Wiederholungen und Pause (gast-regeln.js), kein Gewicht, kein Name
    einladen(uebungen) { lobbyAuf(); return v.anlegen({ plan: sitzungsPlan(uebungen), modus: 'abwechselnd', name: '' }); },
    fortsetzen() { const ok = v.fortsetzen(); if (ok && !gestartet) lobbyAuf(); return ok; },
    band, haupt, malen, loesen,
    // Darf der Kunde seinen Satz jetzt speichern? Ohne Netz ja: Der Satz wird hier gespeichert und dem Partner nachgereicht
    darfSatz() { const z = v.zustand(), s = z.sicht; return !!s && s.phase === 'laeuft' && !z.unterwegs && !s.halt && s.ich.lage === 'satz' && jetzt() >= s.ich.seit; },
    satzFertig() { if (!v.tat('satz_fertig')) setTimeout(() => { const s = sicht(); if (!aus && s && s.ich.lage === 'satz') v.tat('satz_fertig'); }, 800); malen(); },
    halten(an) { if (!v.tat(an ? 'anhalten' : 'fortsetzen')) W.toast('Das geht gerade nicht, einen Moment …'); },
    laenger() { const s = sicht(); if (!s || s.halt || (s.ich.lage !== 'pause' && s.ich.lage !== 'dran') || !v.tat('laenger')) W.toast('Das geht, sobald deine Pause läuft.'); },
    auslassen() { if (performance.now() - gebaut < 500) return; const s = sicht(); if (!s || s.halt || s.ich.lage === 'raus' || !v.tat('auslassen')) W.toast('Das geht gerade nicht.'); },
    // Statt der normalen Uhr: „3“ beim gemeinsamen Start, „–“ solange nur der Partner trainiert und keine Pause läuft. Sonst null = die Uhr des Trainings
    uhrText() { const s = sicht(); if (!s || s.phase !== 'laeuft') return null; const i = s.ich; if (i.lage === 'satz') return jetzt() < i.seit ? String(Math.ceil((i.seit - jetzt()) / 1000)) : null; return pausenUhr(s) && i.bis > jetzt() ? null : '–'; },
    partnerDa() { const s = sicht(); return !!(s && s.partner); },
    zustand: () => letzter || v.zustand()
  };
}
