// Gruppen-Rundlauf (27.12.2026): alles, was man sieht. Dieselbe Datei für den Gastgeber (in der App) und die Gäste (/partner/gruppe/), damit alle drei Handys gleich aussehen.
// Ablauf: Fragen → QR-Code → Workout ansehen → Rundlauf → Abschluss. Lädt erst beim Antippen.
//
// Wer macht was: gruppe-takt.js rechnet die Uhr, gruppe-plan.js baut das Workout, partner-verbindung.js hält die Leitung, diese Datei zeichnet.
// Alles, was von anderen Handys kommt, ist fremder Text: Stationen werden nur nachgeschlagen, Namen stehen nur als Text da, nie als HTML.
// „Was magst du heute schonen?“ bleibt auf diesem Handy und wird mit dem Training gelöscht. Raus gehen nur Vorname (freiwillig), Lust, Fitness und wie sich eine Station angefühlt hat.
import { partnerVerbindung, namePutzen } from './partner-verbindung.js';
import { ROLLEN, TEMPO, ablauf, stelle, vergangen, stationVon } from './gruppe-takt.js';
import { FRAGEN, KATALOG, LAST, LUST_WORT, planBauen, stationsName, uebungFuer, heisstAnders } from './gruppe-plan.js';
import { qrSvg } from './qr-zeichnen.js';

const NS = 'http://www.w3.org/2000/svg';
const PFADE = { start: 'M8.5 5.2v13.6L19.2 12z', pause: 'M7.4 5.5h3.4v13H7.4zM13.2 5.5h3.4v13h-3.4z', haken: 'M5 12.6l4.4 4.4L19 7.4', kreuz: 'M7 7l10 10M17 7L7 17', suche: 'M19 12a7 7 0 1 1-2-4.9M19 4.5v3.4h-3.4', wechsel: 'M4 8.5h13M13.5 5L17 8.5 13.5 12M20 15.5H7M10.5 12L7 15.5l3.5 3.5',
  warten: 'M7.5 4.5h9M7.5 19.5h9M8.5 4.5c0 4 7 5 7 7.5s-7 3.5-7 7.5M15.5 4.5c0 4-7 5-7 7.5s7 3.5 7 7.5', teilen: 'M12 14.5V4M8.2 7.4L12 3.6l3.8 3.8M6 11.5v7a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5v-7', zurueck: 'M14.5 5.5L8 12l6.5 6.5', mischen: 'M4 7h3.5l9 10H20M4 17h3.5l2.6-2.9M13.9 9.9L16.5 7H20M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5', plus: 'M12 5.5v13M5.5 12h13' };
function zeichen(n) {
  const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'pt-zeichen' + (n === 'start' || n === 'pause' ? ' voll' : '')); p.setAttribute('d', PFADE[n] || PFADE.suche); s.append(p); return s;
}
// Stil laden, bevor das erste Teil erscheint (auf der Gast-Seite steht er schon im Kopf)
const stil = (id, datei) => new Promise((ok) => {
  if (document.getElementById(id)) { ok(); return; }
  const l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; l.href = new URL(datei, import.meta.url).href; l.onload = l.onerror = () => ok(); document.head.append(l); setTimeout(ok, 1500);
});
export const bereitMachen = () => Promise.all([stil('pt-stil', './partner.css'), stil('gp-stil', './gruppe.css')]);
export const kreisBild = (h, farbe, text) => h('i', { class: 'gp-kreis ' + farbe, text });
export const zeit = (sek) => Math.floor(sek / 60) + ':' + String(sek % 60).padStart(2, '0');
const FARBE = { a: 'eins', b: 'zwei', c: 'drei' };
const ENDE = {
  einladung_abgelaufen: ['Der QR-Code ist abgelaufen', 'Lass dir einen neuen zeigen.'], einladung_falsch: ['Der QR-Code ist ungültig', 'Lass dir einen neuen zeigen.'], voll: ['Hier sind schon drei dabei', 'Mehr als drei gehen in einem Rundlauf nicht.'],
  laeuft_schon: ['Der Rundlauf läuft schon', 'Beim nächsten bist du dabei.'], gegangen: ['Du bist raus', 'Schön, dass du dabei warst.'], entfernt: ['Du bist nicht mehr dabei', 'Frag kurz nach und scanne den Code nochmal.'], ersetzt: ['Woanders geöffnet', 'Dieser Rundlauf läuft jetzt in einem anderen Fenster.'],
  zu_ende: ['Der Rundlauf ist zu Ende', ''], unbekannt: ['Der Rundlauf ist zu Ende', '']
};
const WARM_UEBUNGEN = ['seitschritte_armheben', 'armkreisen', 'hueftkreisen_stehend'], GEHEN = 'abkuehlen_gehen_auf_der_stelle', WARM_LAST = { seitschritte_armheben: 's', armkreisen: 's', hueftkreisen_stehend: 'r' };

/* W = { h, wurzel, gast, server, ablage, schluessel, seite, einladung?, name?, daten(id), lade3d(), buehne(), ton(name), wach(an), toast(text), ansagen?(text), sperre?(id), zuletzt?: Stationen, letzter?: Text, zu(), bericht?(b), werbung?() } */
export function gruppe(W) {
  const h = W.h, gast = !!W.gast, FOLGE = gast ? ['f', 'l', 'schon'] : ['ort', 'min', 'f', 'l', 'schon'];
  let ich = null, letzter = null, aus = false, art = '', fassung = '', uhr = 0, schritt = 0, wahl = null, vorschau = null, menue = false, gebaut = 0;
  let figur = null, gezeigt = null, A = null, zuA = '', vorher = null, ausgelassen = -1, dank = '', dankBei = -1, sekunde = '', ansage = '', T = null, geht = false, wieder = false;
  const warte = [], namen = {};
  const MEIN = W.schluessel + '_ich';
  const merken = () => { try { W.ablage.setItem(MEIN, JSON.stringify(ich)); } catch (e) { /* geht auch ohne */ } };
  const gemerkt = () => { try { const o = JSON.parse(W.ablage.getItem(MEIN)); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } };
  const vergessen = () => { try { W.ablage.removeItem(MEIN); W.ablage.removeItem(W.schluessel); } catch (e) { /* egal */ } };
  const v = partnerVerbindung({ server: W.server, ablage: W.ablage, schluesselName: W.schluessel, melde });
  const sicht = () => letzter && letzter.sicht, jetzt = () => v.serverJetzt(), da = () => !!letzter && letzter.verbindung === 'da';
  const rolle = () => (sicht() ? sicht().rolle : 'a');
  const wer = (r) => (r === rolle() ? 'Du' : namen[r] || { a: 'Gastgeber', b: 'Gast', c: 'Gast 2' }[r]);

  /* ---------- Vom und zum Server ---------- */
  function melde(z) {
    if (aus) return;
    letzter = z; if (z.namen) for (const r of ROLLEN) if (typeof z.namen[r] === 'string' && z.namen[r]) namen[r] = namePutzen(z.namen[r]);
    if (z.sicht && gast && location.hash) history.replaceState(history.state, '', location.pathname);   // die Einladung nicht in der Adresse stehen lassen
    if (warte.length) setTimeout(schicken, 0);
    malen();
  }
  // Pause und Weiter dürfen kurz warten, wenn noch eine andere Meldung unterwegs ist (langsames Netz im Studio). Nach 5 Sekunden verfallen sie, damit keine Pause zu spät kommt
  function schicken() {
    while (warte.length && warte[0][2]) { const [t, o, seit] = warte[0], halt = letzter.sicht && letzter.sicht.halt, spaet = Date.now() - seit > 5000; if (!spaet && (t === 'anhalten' ? !halt : halt && halt.nr === o.halt)) break; warte.shift(); if (spaet) W.toast('Das kam nicht an. Tipp bitte nochmal.'); }
    if (aus || !warte.length || !da() || letzter.unterwegs) return; const [t, o] = warte[0]; if (v.tat(t, o)) warte.shift();
  }
  const tu = (t, o) => { warte.push([t, o]); schicken(); };
  const direkt = (t, o) => { if (da() && letzter.unterwegs && (t === 'anhalten' || t === 'fortsetzen')) { if (!warte.some((x) => x[0] === t)) warte.push([t, o, Date.now()]); } else if (!da() || letzter.unterwegs || !v.tat(t, o)) W.toast('Einen Moment, ich verbinde noch.'); };

  /* ---------- Bausteine ---------- */
  const knopf = (text, tun, o = {}) => h('button', { class: 'knopf' + (o.haupt ? ' haupt pt-los' : o.text ? ' text klein' : ' gp-knopf'), type: 'button', disabled: !!o.aus, 'aria-label': o.label, onclick: () => { if (performance.now() - gebaut < (o.haupt || o.schnell ? 180 : 350)) return; tun(); } }, o.zeichen ? zeichen(o.zeichen) : null, h('span', { text }));
  const punkte = (n, i) => h('span', { class: 'gp-punkte', 'aria-label': 'Frage ' + (i + 1) + ' von ' + n }, Array.from({ length: n }, (_, k) => h('i', { class: k < i ? 'fertig' : k === i ? 'an' : '' })));
  const kopf = (links, mitte) => h('div', { class: 'gp-kopf' }, links || h('span'), mitte || h('span'), h('button', { class: 'gp-rund', type: 'button', 'aria-label': 'Schließen', onclick: () => raus() }, zeichen('kreuz')));
  const zurueckKnopf = (tun) => h('button', { class: 'gp-rund', type: 'button', 'aria-label': 'Zurück', onclick: tun }, zeichen('zurueck'));
  function zeige(name, ...el) {
    const neu = art !== name, m = !neu && menue ? W.wurzel.querySelector('.gp-menue') : null; art = name; if (neu) menue = false; W.wurzel.dataset.art = name; W.wurzel.replaceChildren(...el.flat().filter(Boolean), ...(m ? [m] : []));   // die offene Nachfrage bleibt stehen, wenn sich dahinter etwas ändert
    if (!neu) return; gebaut = performance.now(); (W.wurzel.closest('.gp-fenster') || document.scrollingElement || W.wurzel).scrollTop = 0; const t = W.wurzel.querySelector('h1'); if (t && !gast) { t.tabIndex = -1; try { t.focus({ preventScroll: true }); } catch (e) { /* egal */ } }
  }
  const kreis = (r, o = {}) => h('i', { class: 'gp-kreis ' + FARBE[r] + (o.weg ? ' gp-fort' : '') }, o.zeichen ? zeichen(o.zeichen) : (wer(r) === 'Du' ? 'DU' : (wer(r).charAt(0) || '?').toUpperCase()));

  /* ---------- Vor dem Start ---------- */
  function willkommen() {   // Gastgeber
    const feld = h('input', { class: 'eingabe', type: 'text', maxlength: '20', autocomplete: 'given-name', enterkeyhint: 'go', value: W.name || '', onkeydown: (e) => { if (e.key === 'Enter') los(); } });
    const los = () => { ich = { name: namePutzen(feld.value) }; schritt = 0; frage(); };
    zeige('start', kopf(), h('div', { class: 'gp-held', 'aria-hidden': 'true' }, h('i', { class: 'gp-kreis eins' }, zeichen('start')), h('i', { class: 'gp-kreis zwei' }, zeichen('wechsel')), h('i', { class: 'gp-kreis drei' }, zeichen('start'))),
      h('h1', { text: 'Rundlauf zu dritt' }), h('p', { class: 'gp-satz', text: 'Oder zu zweit. Jeder hat eine andere Übung, dann tauscht ihr. Das Workout wird extra für euch gebaut.' }),
      h('ol', { class: 'gp-liste' }, ['Du beantwortest 5 kurze Fragen.', 'Die anderen scannen deinen QR-Code. Ohne App, ohne Konto.', 'Sie beantworten 3 Fragen. Dann geht es los.'].map((t) => h('li', null, h('span', { text: t })))), W.letzter ? h('p', { class: 'gp-letzter', text: W.letzter }) : null,
      h('div', { class: 'gp-unten' }, h('label', { class: 'pt-feld' }, 'Dein Vorname (sehen nur die anderen)', feld), knopf('Los geht’s', los, { haupt: true, zeichen: 'start' })));
  }
  function hinweis() {   // Gast. Die vier Punkte stehen Wort für Wort wie auf der Partner-Seite, so hat Devin sie freigegeben. Nicht ändern
    const feld = h('input', { class: 'eingabe', type: 'text', maxlength: '20', autocomplete: 'given-name', enterkeyhint: 'go', onkeydown: (e) => { if (e.key === 'Enter') los(); } });
    let weg = false; const los = () => { if (weg) return; weg = true; W.ton('start'); ich = { name: namePutzen(feld.value) }; merken(); schritt = 0; v.mitmachen({ ...W.einladung, name: ich.name }); W.lade3d().catch(() => {}); malen(); };
    const punkt = (t) => h('li', null, h('span', { text: t }));
    zeige('hinweis', h('div', { class: 'pt-kopf' }, h('span', { text: 'Devin Kanke Coach' })), h('h1', { text: 'Du bist eingeladen!' }), h('p', { class: 'pt-satz', text: 'Ein Rundlauf für euch zusammen. Kein Konto, keine App nötig.' }),
      h('section', { class: 'pt-karte' }, h('b', { text: 'Kurz bevor es losgeht:' }), h('ul', null,
        punkt('Nimm ein Gewicht, das du sicher schaffst. Das Gewicht deines Partners ist nicht deins.'),
        punkt('Sprünge und ganz schwere Versuche machst du in einer leichteren Variante.'),
        punkt('Du bist krank, verletzt oder hast Schmerzen? Dann trainier heute nicht mit und frag einen Arzt.'),
        punkt('Tut etwas weh oder wird dir schwindelig: sofort aufhören.'))),
      h('label', { class: 'pt-feld' }, 'Dein Vorname (freiwillig, sehen nur die anderen)', feld), knopf('Verstanden, mitmachen', los, { haupt: true }), W.fuss ? W.fuss() : null);
  }
  // Eine Frage je Bildschirm, ein Tipp und weiter
  function frage() {
    const k = FOLGE[schritt], F = FRAGEN[k]; if (wahl == null || wahl.k !== k) wahl = { k, w: k === 'schon' ? ich.schon || '' : ich[k] };
    const weiter = (w) => { ich[k] = w; wahl = null; merken(); W.ton('klick'); if (++schritt < FOLGE.length) frage(); else fertigGefragt(); };
    const an = (w) => (F.mehrere ? (w ? wahl.w.indexOf(w) >= 0 : false) : wahl.w === w);
    zeige('frage' + schritt, kopf(schritt || !gast ? zurueckKnopf(zurueck) : null, punkte(FOLGE.length, schritt)), h('h1', { text: F.titel }), F.unter ? h('p', { class: 'gp-satz', text: F.unter }) : null,
      h('div', { class: 'gp-wahl', role: 'group', 'aria-label': F.titel }, F.wahl.map(([w, n, u]) => h('button', { type: 'button', 'aria-pressed': String(an(w)), onclick: () => {
        if (performance.now() - gebaut < 180) return;
        if (!F.mehrere || !w) { weiter(w); return; }
        wahl.w = an(w) ? wahl.w.replace(w, '') : wahl.w + w; W.ton('klick'); frage();
      } }, h('b', { text: n }), u ? h('small', { text: u }) : null))),
      F.mehrere && wahl.w ? h('div', { class: 'gp-unten' }, knopf('Weiter', () => weiter(wahl.w), { haupt: true, schnell: true })) : null);
  }
  function fertigGefragt() {
    ich.stufe = ich.f; merken();
    if (!gast && !sicht()) v.anlegen({ gruppe: true, name: ich.name });
    tu('fragen', { l: ich.l, f: ich.f }); fassung = ''; malen();
  }
  const reihe = (s) => h('ul', { class: 'gp-leute-liste' }, ROLLEN.filter((r) => gast ? s.leute.some((x) => x.r === r) : true).map((r) => {
    const p = s.leute.find((x) => x.r === r); if (!p) return h('li', { class: 'frei' }, h('i', { class: 'gp-kreis gp-leer' }, zeichen('plus')), h('span', null, h('b', { text: 'Noch frei' }), h('small', { text: r === 'c' && s.leute.length === 2 ? 'Zu zweit geht auch' : 'Wartet auf den Code' })));
    const lage = !p.da ? 'Gerade keine Verbindung' : p.bereit ? 'Bereit' : r === s.rolle ? 'Du bist dran' : 'Beantwortet gerade die Fragen';
    return h('li', { class: p.bereit && p.da ? 'bereit' : '' }, kreis(r, { weg: !p.da }), h('span', null, h('b', { text: wer(r) }), h('small', { text: lage })), p.bereit && p.da ? zeichen('haken') : zeichen(p.da ? 'warten' : 'suche'),
      !gast && r !== 'a' ? h('button', { class: 'gp-rund klein', type: 'button', 'aria-label': wer(r) + ' entfernen', onclick: () => { if (performance.now() - gebaut > 350) direkt('entfernen', { wer: r }); } }, zeichen('kreuz')) : null);
  }));
  async function teilen() {
    const link = v.link(W.seite); if (!link) return;
    try { if (navigator.share) { await navigator.share({ title: 'Rundlauf zusammen', text: 'Trainier mit uns! Öffne den Link auf deinem Handy, ohne Konto und ohne App.', url: link }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(link); W.toast('Link kopiert. Schick ihn den anderen.'); } catch (e) { W.toast('Das Teilen geht hier nicht. Lass den Code scannen.'); }
  }
  function lobby(s) {   // Gastgeber: QR-Code und wer schon da ist
    const n = s.leute.length, alle = n >= 2 && s.leute.every((p) => p.bereit && p.da), offen = jetzt() < (s.einladungBis || 0), voll = n >= 3, link = v.link(W.seite);
    const neu = JSON.stringify(['lobby', s.leute, namen, offen, link, letzter.verbindung]); if (neu === fassung) return; const war = art; fassung = neu;
    let bild = null;
    if (!voll && offen && link) { bild = h('div', { class: 'pt-qr gp-qr', role: 'img', 'aria-label': 'QR-Code für die anderen' }); bild.append(qrSvg(link)); }
    zeige('lobby', kopf(null, h('b', { class: 'gp-titel', text: voll ? 'Alle da' : 'QR-Code scannen' })), bild,
      !voll && !offen ? h('div', { class: 'gp-block' }, h('b', { text: 'Der QR-Code ist abgelaufen' }), knopf('Neuer QR-Code', () => { v.neuEinladen().then((ok) => { if (!ok) W.toast('Einen Moment, ich verbinde noch.'); }); }, { haupt: true })) : null,
      bild ? h('p', { class: 'gp-satz', text: 'Mit der Handy-Kamera scannen. Der Code gilt für beide.' }) : null, reihe(s),
      h('div', { class: 'gp-unten' }, alle ? knopf('Workout bauen', () => bauen(), { haupt: true, zeichen: 'start' }) : h('p', { class: 'gp-warte', role: 'status' }, zeichen(da() ? 'warten' : 'suche'), h('span', { text: !da() ? 'Verbinde …' : n < 2 ? 'Ich warte auf die anderen' : 'Gleich sind alle bereit' })),
        bild ? knopf('Link teilen', teilen, { zeichen: 'teilen' }) : null));
    if (war === 'lobby' && alle) W.ton('haken');
  }
  /* ---------- Das Workout bauen (nur Gastgeber) ---------- */
  function bauen(anders) {
    const s = sicht(); if (!s || !s.wunsch) return;
    const saat = Math.floor(Math.random() * 1e9), e = planBauen({ leute: s.wunsch, ort: ich.ort, min: ich.min, saat, zuletzt: (W.zuletzt || []).concat(anders && vorschau ? vorschau.plan.b.flat() : []) });
    vorschau = { ...e, zu: JSON.stringify(s.wunsch), wunsch: s.wunsch }; fassung = ''; W.ton(anders ? 'klick' : 'station'); malen();
  }
  function planZeigen(s) {
    const V = vorschau, p = V.plan, frei = da() && !letzter.unterwegs && s.leute.every((x) => x.da), neu = JSON.stringify(['plan', p, namen, frei]); if (neu === fassung) return; fassung = neu;
    const lust = (r) => (V.wunsch.find((x) => x.r === r) || {}).l;
    zeige('plan', kopf(zurueckKnopf(() => { vorschau = null; fassung = ''; malen(); }), h('b', { class: 'gp-titel', text: 'Euer Workout' })), h('h1', { text: 'Etwa ' + Math.round(V.sekunden / 60) + ' Minuten für ' + (s.leute.length === 3 ? 'euch drei' : 'euch zwei') }),
      h('ul', { class: 'gp-fakten' }, [[V.tempo[0] + ' s', 'Übung'], [V.tempo[1] + ' s', 'Wechsel'], [String(p.b.length * p.r * 3), 'Stationen']].map(([a, b]) => h('li', null, h('b', { text: a }), h('small', { text: b })))),
      h('p', { class: 'gp-satz', text: 'Das Tempo passt zu allen. Wird es zu leicht oder zu hart, passt es sich an.' }),
      h('div', { class: 'gp-runden' }, p.b.map((b, i) => h('section', { class: 'gp-runde' }, h('div', null, p.w[i] ? kreis(p.w[i]) : h('i', { class: 'gp-kreis gp-leer' }, zeichen('wechsel')), h('span', null, h('b', { text: 'Runde ' + (i + 1) }), h('small', { text: p.w[i] ? (wer(p.w[i]) === 'Du' ? 'Dein Wunsch: ' : 'Wunsch von ' + wer(p.w[i]) + ': ') + LUST_WORT[lust(p.w[i])] : 'Zur Abwechslung' })), p.r > 1 ? h('em', { text: p.r + ' ×' }) : null), h('p', { text: b.map(stationsName).join(' · ') })))),
      h('div', { class: 'gp-unten' }, knopf('Rundlauf starten', () => direkt('start', { plan: p }), { haupt: true, zeichen: 'start', aus: !frei }), knopf('Neu mischen', () => bauen(true), { zeichen: 'mischen', schnell: true })));
  }
  function warten(s) {   // Gast: fertig mit den Fragen
    const neu = JSON.stringify(['warten', s.leute, namen, letzter.verbindung]); if (neu === fassung) return; fassung = neu;
    zeige('warten', kopf(null, null), h('h1', { text: 'Du bist dabei!' }), h('p', { class: 'gp-satz', role: 'status', text: da() ? (namen.a || 'Der Gastgeber') + ' baut gleich euer Workout.' : 'Verbinde …' }), reihe(s));
  }
  function verbinden() {
    const neu = 'verbinden' + letzter.verbindung + (letzter.versuche > 3); if (neu === fassung) return; fassung = neu;
    zeige('verbinden', kopf(), h('div', { class: 'gp-mitte' }, h('i', { class: 'gp-kreis gross gp-leer' }, zeichen('suche')), h('h1', { role: 'status', text: letzter.verbindung === 'offline' ? 'Kein Internet' : 'Verbinde …' }), h('p', { class: 'gp-satz', text: letzter.versuche > 3 ? 'Der Server antwortet gerade nicht. Ich versuche es weiter.' : 'Einen kleinen Moment.' })));
  }

  /* ---------- 3D-Figur ---------- */
  function figurZeigen(id) {
    if (gezeigt === id || !T) return; gezeigt = id; const d = id ? W.daten(id) : null, platz = T.platz; platz.classList.toggle('ohne', !d || !d.a); if (!d || !d.a) return;
    W.buehne().then((B) => { if (gezeigt !== id || !platz.isConnected) return; if (!figur) { figur = B.buehne({ lade3d: W.lade3d }); platz.replaceChildren(figur.el); } return figur.zeige(d, { direkt: true }); }).catch(() => { if (gezeigt === id) platz.classList.add('ohne'); });   // ohne Figur geht der Rundlauf trotzdem
  }
  function figurWeg() { if (figur) { try { figur.weg(); } catch (e) { /* schon weg */ } } figur = null; gezeigt = null; }

  /* ---------- Der Rundlauf ---------- */
  const mein = () => ({ f: ich ? ich.stufe : 1, schon: (ich && ich.schon) || '', sperre: W.sperre });
  const warmUebung = (i) => { const id = WARM_UEBUNGEN[i], s = mein(); return WARM_LAST[id].split('').some((x) => s.schon.indexOf(x) >= 0) || (s.sperre && s.sperre(id)) ? GEHEN : id; };
  const balken = () => A.teile.map((t) => h('i', { class: t.art, style: 'flex-grow:' + (t.bis - t.ab) }, h('u')));
  function geruest(s) {
    figurWeg(); fassung = ''; W.wach(true); vorher = null;
    sekunde = ''; T = { unten0: '', leute0: '', runde: h('b', { class: 'gp-titel' }), netz: h('span', { class: 'pt-netz', role: 'status' }), balken: h('div', { class: 'gp-balken', 'aria-hidden': 'true' }, balken()), platz: h('div', { class: 'gp-buehne' }), uebung: h('section', { class: 'gp-uebung' }),
      wort: h('b', { class: 'gp-wort', role: 'status' }), sek: h('span', { class: 'gp-sek', role: 'timer' }), ring: h('div', { class: 'gp-uhr' }), leute: h('ul', { class: 'gp-leute' }), unten: h('div', { class: 'gp-unten' }) };
    T.ring.append(T.sek, T.wort);
    zeige('lauf', h('div', { class: 'gp-kopf' }, T.netz, T.runde, h('button', { class: 'gp-rund', type: 'button', 'aria-label': 'Aufhören', onclick: () => raus() }, zeichen('kreuz'))), T.balken, T.platz, T.uebung, T.ring, T.leute, T.unten);
  }
  const TEXT = { warm: 'AUFWÄRMEN', wechsel: 'WECHSEL', arbeit: 'LOS', kalt: 'AUSLAUFEN' };
  function lauf(s) {
    const k = JSON.stringify([s.plan, s.tempo]); if (k !== zuA) { zuA = k; A = ablauf(s.plan, s.tempo); if (T) { T.balken.replaceChildren(...balken()); sekunde = ''; } }
    const ms = vergangen(s, jetzt()), st = stelle(A, ms), t = st.teil; if (st.vorbei) { ende(s, true); return; }
    if (art !== 'lauf') geruest(s);
    const nr = st.nr, ruht = !!s.halt, sek = Math.max(0, Math.ceil(st.rest - 0.05));
    wechselMerken(s, st, ruht);
    // Uhr und Balken: jede Sekunde, sonst nichts
    const u = ruht + '|' + nr + '|' + sek; if (u !== sekunde) {
      sekunde = u; T.sek.textContent = sek > 90 ? zeit(sek) : String(sek); T.ring.classList.toggle('knapp', !ruht && !!t && t.art !== 'kalt' && sek <= 3); if (!ruht && t && t.art !== 'kalt' && sek <= 3 && sek > 0) W.ton('klick');
      [...T.balken.children].forEach((b, i) => { b.firstChild.style.transform = 'scaleX(' + (i < nr ? 1 : i > nr || !t ? 0 : Math.min(1, 1 - (st.rest - 1) / (t.bis - t.ab))) + ')'; });
    }
    const warm = !t ? 0 : t.art === 'warm' ? Math.min(2, Math.floor((ms / 1000 - t.ab) / 20)) : -1;
    const neu = JSON.stringify([nr, ruht && s.halt, warm, s.leute, namen, ich && ich.stufe, dank, ausgelassen, letzter.verbindung, !!letzter.unterwegs && letzter.unterwegs.tat]); if (neu === fassung) return; const erst = JSON.parse(fassung || '[null]')[0] !== nr; fassung = neu; if (erst) gebaut = performance.now();
    W.wurzel.dataset.teil = ruht ? 'halt' : t ? t.art : 'vor';
    T.netz.className = 'pt-netz' + (da() ? ' gut' : ''); T.netz.replaceChildren(zeichen(da() ? 'haken' : 'suche'), da() ? '' : 'Suche Netz');
    T.runde.textContent = !t || t.art === 'warm' ? 'Gleich: Runde 1 von ' + s.plan.b.length : t.art === 'kalt' ? 'Geschafft!' : 'Runde ' + (t.b + 1) + ' von ' + s.plan.b.length + (s.plan.r > 1 ? ' · ' + (t.d + 1) + '. Mal' : '');
    const wort = ruht ? 'PAUSE' : t ? (t.neu ? 'NEUE RUNDE' : TEXT[t.art]) : 'GLEICH GEHT’S LOS'; if (T.wort.textContent !== wort) T.wort.textContent = wort;
    // Meine Übung
    let id = null, oben = '', name = '', satz = '';
    if (!t || t.art === 'warm') { id = warmUebung(Math.max(0, warm)); oben = 'Alle zusammen'; name = id === GEHEN ? 'Locker auf der Stelle gehen' : (W.daten(id) || {}).n || 'Aufwärmen'; }
    else if (t.art === 'kalt') { id = GEHEN; oben = 'Alle zusammen'; name = 'Locker gehen'; satz = 'Ruhig atmen. Das habt ihr stark gemacht.'; }
    else {
      const station = stationVon(s.plan, t, s.rolle); id = uebungFuer(station, mein()); const d = id ? W.daten(id) : null;
      oben = t.art === 'wechsel' ? 'Als Nächstes für dich' : 'Deine Übung'; name = !id ? 'Kurz durchatmen' : d ? d.n : stationsName(station); if (id && heisstAnders(station, id)) oben += ' (statt ' + stationsName(station) + ')'; satz = d && d.t && d.t[0] ? d.t[0] : '';
    }
    T.uebung.replaceChildren(h('small', { text: oben }), h('b', { text: name }), ...(satz ? [h('span', { text: satz })] : [])); figurZeigen(id);
    // Wer hat was
    const wo = JSON.stringify([nr, s.leute, namen]); if (wo !== T.leute0) { T.leute0 = wo; T.leute.replaceChildren(...s.leute.map((p) => h('li', { class: (p.r === s.rolle ? 'ich ' : '') + (p.da ? '' : 'gp-fort') }, kreis(p.r, { weg: !p.da }), h('b', { text: wer(p.r) }), h('span', { text: !t || t.art === 'warm' ? 'Aufwärmen' : t.art === 'kalt' ? 'Auslaufen' : stationsName(stationVon(s.plan, t, p.r)) }), h('small', { text: !p.da ? 'kein Netz' : p.gemacht ? p.gemacht + ' geschafft' : 'dabei' })))); }
    unten(s, st, ruht);
    const sag = ruht ? 'Pause' : !t ? '' : t.art === 'arbeit' ? 'Los: ' + name : t.art === 'wechsel' ? 'Wechsel. Als Nächstes: ' + name : ''; if (sag && sag !== ansage) { ansage = sag; if (W.ansagen) W.ansagen(sag); }
  }
  function unten(s, st, ruht) {
    const t = st.teil, el = [], fest = !da() || !!letzter.unterwegs, unten0 = JSON.stringify([st.nr, ruht && s.halt, ruht && fest, ruht && namen, da(), t && dankBei === t.s, t && ausgelassen === t.s]);
    if (unten0 === T.unten0) return; T.unten0 = unten0; const anhalten = knopf('Pause für alle', () => direkt('anhalten'), { zeichen: 'pause', aus: !da() });
    if (ruht) el.push(h('p', { class: 'gp-warte' }, h('span', { text: (s.halt.von === s.rolle ? 'Du hast' : wer(s.halt.von) + ' hat') + ' angehalten. Die Uhr steht für alle.' })), knopf('Weiter geht’s', () => direkt('fortsetzen', { halt: s.halt.nr }), { haupt: true, zeichen: 'start', aus: fest }));
    else if (t && t.art === 'wechsel' && t.s > 0) {
      if (dankBei === t.s) el.push(h('p', { class: 'gp-warte', role: 'status' }, zeichen('haken'), h('span', { text: dank })));
      else el.push(h('div', { class: 'gp-gefuehl', role: 'group', 'aria-label': 'Wie war die letzte Übung?' }, h('small', { text: 'Wie war’s?' }), [[-1, 'Leicht'], [0, 'Passt'], [1, 'Hart']].map(([w, n]) => h('button', { type: 'button', onclick: () => gefuehlt(w, t.s) }, h('b', { text: n })))));
      el.push(anhalten);
    } else if (t && t.art === 'arbeit') el.push(ausgelassen === t.s ? h('p', { class: 'gp-warte' }, h('span', { text: 'Kein Problem. Beim Wechsel bist du wieder dabei.' })) : knopf('Diese auslassen', () => { ausgelassen = t.s; fassung = ''; malen(); }, {}), anhalten);
    else if (t) el.push(anhalten);
    T.unten.replaceChildren(...el);
  }
  // Ein Tipp beim Wechsel: Die eigene Übung passt sich sofort an, das Tempo für alle rechnet der Server ab dem nächsten Durchgang
  function gefuehlt(w, s) {
    if (performance.now() - gebaut < 180) return; const f = ich.stufe; W.ton('klick'); dankBei = s;
    if (w) ich.stufe = Math.max(0, Math.min(2, f - w)); merken();
    dank = w > 0 ? 'Alles klar, ich mache es dir leichter.' : w < 0 ? 'Stark! Ich lege eine Schippe drauf.' : 'Perfekt, so geht es weiter.'; tu('gefuehl', { w }); fassung = ''; malen();
  }
  /* Zählen: Eine Station gilt als geschafft, wenn dieses Handy an ihrem Ende dabei war und sie nicht ausgelassen wurde. Nichts wird geschätzt */
  function wechselMerken(s, st, ruht) {
    const t = st.teil, v0 = vorher; vorher = { nr: st.nr, rest: st.rest, t, um: performance.now() };
    if (ruht || !v0 || st.nr === v0.nr) return;
    const nah = performance.now() - v0.um < v0.rest * 1000 + 1500 && st.nr === v0.nr + 1;
    if (v0.t && v0.t.art === 'arbeit') { if (nah && ausgelassen !== v0.t.s) { tu('geschafft', { s: v0.t.s }); W.ton('station'); } else W.ton('weiter'); }
    else if (t && t.art === 'arbeit') W.ton('weiter'); else if (t) W.ton('start');
    if (t && t.art === 'kalt') W.ton('geschafft');
  }

  /* ---------- Abschluss ---------- */
  let berichtet = false;
  function ende(s, selbst) {
    if (art === 'ende') { const n = JSON.stringify(s.leute.map((p) => p.gemacht)); if (n === fassung) return; } fassung = JSON.stringify(s.leute.map((p) => p.gemacht));
    figurWeg(); T = null; W.wach(false);
    const ganz = selbst || s.grund === 'geschafft', bis = s.phase === 'fertig' ? s.ende : s.start + s.haltSumme + (A || ablauf(s.plan, s.tempo)).gesamt * 1000, min = Math.max(0, Math.round((bis - s.start - s.haltSumme) / 60000)), summe = s.leute.reduce((x, p) => x + p.gemacht, 0), n = s.leute.length;
    zeige('ende', h('div', { class: 'gp-held fertig', 'aria-hidden': 'true' }, s.leute.map((p) => kreis(p.r, { zeichen: 'haken' }))), h('h1', { role: 'status', text: ganz ? (n === 3 ? 'Stark, ihr drei!' : n === 2 ? 'Stark, ihr zwei!' : 'Stark!') : 'Rundlauf beendet' }),
      summe ? h('p', { class: 'gp-bilanz' }, h('b', { text: String(summe) }), h('span', { text: (summe === 1 ? 'Station' : 'Stationen') + (n > 1 ? ' zusammen' : '') + (min ? ' in ' + min + (min === 1 ? ' Minute' : ' Minuten') : '') })) : null,
      summe ? h('ul', { class: 'gp-leute-liste' }, s.leute.map((p) => h('li', null, kreis(p.r), h('span', null, h('b', { text: wer(p.r) })), h('em', { text: p.gemacht + (p.gemacht === 1 ? ' Station' : ' Stationen') })))) : null,
      h('div', { class: 'gp-unten' }, gast ? (W.werbung ? W.werbung(summe > 0) : null) : knopf('Fertig', () => zu(), { haupt: true, zeichen: 'haken' })));
    if (!berichtet) { berichtet = true; if (gast) try { W.ablage.removeItem(MEIN); } catch (e) { /* egal */ } else vergessen(); if (W.bericht) setTimeout(() => { const q = sicht() || s, m = q.leute.find((p) => p.r === q.rolle); W.bericht({ min, stationen: m ? m.gemacht : 0, leute: n, plan: s.plan.b.flat(), ganz }); }, 1500); }
  }
  function getrennt(grund) {
    if (wieder && !sicht() && !gast) { zu(); return; }   // App neu geöffnet, und der alte Rundlauf ist längst vorbei
    figurWeg(); T = null; W.wach(false); clearInterval(uhr); vergessen(); const x = ENDE[grund] || ['Das hat nicht geklappt', 'Bitte versuch es noch einmal.'];
    zeige('aus', kopf(), h('div', { class: 'gp-mitte' }, h('i', { class: 'gp-kreis gross gp-leer' }, zeichen(grund === 'gegangen' || grund === 'zu_ende' ? 'haken' : 'kreuz')), h('h1', { role: 'status', text: x[0] }), x[1] ? h('p', { class: 'gp-satz', text: x[1] }) : null), h('div', { class: 'gp-unten' }, gast ? (W.werbung ? W.werbung(false) : null) : knopf('Schließen', () => zu(), { haupt: true })));
  }

  /* ---------- Malen, Zurück, Aufhören ---------- */
  const offeneFrage = () => FOLGE.findIndex((k) => ich[k] == null);
  function malen() {
    if (aus || geht || !letzter) return; const s = sicht();
    if (s && s.phase === 'fertig') { if (s.plan) ende(s); else getrennt('zu_ende'); return; }
    if (letzter.ende) { if (art === 'ende') return; if (s && s.phase === 'laeuft' && letzter.ende === 'zu_ende' && stelle(ablauf(s.plan, s.tempo), vergangen(s, jetzt())).vorbei) { ende(s, true); return; } if (art !== 'aus') getrennt(letzter.ende); return; }
    if (!s) { verbinden(); return; }
    if (s.phase === 'laeuft') { lauf(s); return; }
    if (!ich) ich = {};
    if (offeneFrage() >= 0) { if (!/^frage/.test(art)) { schritt = offeneFrage(); frage(); } return; }
    if (!s.ich.bereit && !warte.length && !letzter.unterwegs) tu('fragen', { l: ich.l, f: ich.f });
    if (gast) { warten(s); return; }
    if (vorschau && (vorschau.zu !== JSON.stringify(s.wunsch) || s.leute.some((p) => !p.bereit))) vorschau = null;   // jemand kam dazu oder ging: neu bauen
    if (vorschau) planZeigen(s); else lobby(s);
  }
  function zurueck() {   // Zurück-Taste und Pfeil. true = hier erledigt
    if (menue) { raus(false); return true; }
    if (/^frage/.test(art)) { wahl = null; if (schritt > 0) { schritt--; frage(); } else if (gast) return true; else willkommen(); return true; }
    if (art === 'plan') { vorschau = null; fassung = ''; malen(); return true; }
    if (art === 'lobby' || art === 'lauf' || art === 'warten') { raus(); return true; }
    if (!gast) zu(); return !gast;
  }
  function raus(auf) {   // ✕: einmal nachfragen, solange andere dranhängen
    const alt = W.wurzel.querySelector('.gp-menue'); if (alt) alt.remove(); menue = false; if (auf === false) return;
    const s = sicht(); if (!s || letzter.ende || s.phase === 'fertig') { zu(); return; }
    menue = true; const lauft = s.phase === 'laeuft', text = gast ? (lauft ? 'Die anderen machen ohne dich weiter.' : 'Du kannst den Code später nochmal scannen.') : lauft ? 'Der Rundlauf endet dann für alle.' : 'Der QR-Code gilt dann nicht mehr.';
    const m = h('div', { class: 'gp-menue', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Aufhören?' }, h('div', null, h('b', { text: gast ? 'Rundlauf verlassen?' : lauft ? 'Für alle beenden?' : 'Einladung beenden?' }), h('p', { text }), h('button', { class: 'knopf haupt pt-los', type: 'button', onclick: () => raus(false), text: lauft ? 'Weiter trainieren' : 'Dabei bleiben' }), h('button', { class: 'knopf gp-knopf', type: 'button', onclick: () => { raus(false); weg(); }, text: gast ? 'Verlassen' : lauft ? 'Für alle beenden' : 'Einladung beenden' })));
    W.wurzel.append(m); try { m.querySelector('button').focus({ preventScroll: true }); } catch (e) { /* egal */ }
  }
  // Dem Server Bescheid sagen. Im Rundlauf kommt danach der Abschluss, vorher ist einfach Schluss
  function weg() {
    const s = sicht(), lauft = s && s.phase === 'laeuft';
    if (!da()) { if (lauft && !gast) { ende({ ...s, phase: 'fertig', grund: 'vorzeitig', ende: jetzt() }); v.aufhoeren(); clearInterval(uhr); } else { v.aufhoeren(); if (gast) getrennt('gegangen'); else zu(); } return; }
    warte.length = 0; const t = gast ? 'verlassen' : 'beenden'; if (letzter.unterwegs) warte.push([t]); else v.tat(t);
    if (!gast && !lauft) { geht = true; setTimeout(() => zu(), 400); }
  }
  function zu() { if (aus) return; aus = true; clearInterval(uhr); figurWeg(); W.wach(false); vergessen(); v.aufhoeren(); W.zu(); }

  const tick = () => { if (letzter && !aus) malen(); };
  const beiSicht = () => { if (document.visibilityState === 'visible') { if (T) W.wach(true); tick(); } };
  document.addEventListener('visibilitychange', beiSicht);
  uhr = setInterval(tick, 200);
  return {
    neu() { if (gast) { if (W.einladung) hinweis(); } else willkommen(); },
    // Nach dem Neuladen an derselben Stelle weiter. false = es gibt nichts fortzusetzen
    fortsetzen(sid) { const m = gemerkt(); if (!v.fortsetzen(sid)) return false; ich = m || {}; if (ich.stufe == null) ich.stufe = ich.f == null ? 1 : ich.f; wieder = true; malen(); return true; },
    zurueck, zustand: () => letzter, weg: () => zu(), _: { A: () => A, ich: () => ich, stationen: Object.keys(KATALOG).length, last: LAST, tempo: TEMPO }
  };
}
