// DK Coach — die Seite des Trainingspartners (/partner/, 15.12.2026). QR-Code scannen, Hinweis lesen, mitmachen. Kein Konto, keine App.
// Der Hinweis steht Wort für Wort so da, wie Devin ihn freigegeben hat (partner/DATENSCHUTZ-VORSCHLAG.md, Abschnitt 3). Nicht ändern.
// Alles, was vom anderen Handy kommt, ist fremder Text: Übungs-Kennungen werden nur nachgeschlagen, der Name steht nur als Text da, nirgends als HTML.
// Auf diesem Handy liegt nur der Schlüssel dieses Trainings samt Vorname (sessionStorage). Das eigene Gewicht bleibt im Arbeitsspeicher und geht nirgends hin.
import { partnerVerbindung, einladungLesen } from './partner-verbindung.js';
import { bild, signal, zeit, ENDE_TEXT, kurzwort, naechster, satzstand } from './partner-anzeige.js';
import { SERVER, UEBUNGEN } from './uebungen.js';

if (window.top !== window.self) throw new Error('Nicht in einem fremden Rahmen');
const NS = 'http://www.w3.org/2000/svg', pt = document.getElementById('pt');
function h(tag, attrs, ...kinder) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kinder.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}
const PFADE = { start: 'M8.5 5.2v13.6L19.2 12z', pause: 'M7.4 5.5h3.4v13H7.4zM13.2 5.5h3.4v13h-3.4z', haken: 'M5 12.6l4.4 4.4L19 7.4', kreuz: 'M7 7l10 10M17 7L7 17', warten: 'M7.5 4.5h9M7.5 19.5h9M8.5 4.5c0 4 7 5 7 7.5s-7 3.5-7 7.5M15.5 4.5c0 4-7 5-7 7.5s7 3.5 7 7.5', frage: 'M9 9.2a3 3 0 1 1 4.2 2.9c-.9.4-1.2 1-1.2 2M12 17.6v.1', suche: 'M19 12a7 7 0 1 1-2-4.9M19 4.5v3.4h-3.4' };
function zeichen(n) {
  const s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'pt-zeichen' + (n === 'start' || n === 'pause' ? ' voll' : '')); p.setAttribute('d', PFADE[n] || PFADE.suche); s.append(p); return s;
}
const kreis = (k, o) => h('span', { class: 'pt-kreis ' + k + (o.an ? ' an' : '') + (o.fehlt ? ' fehlt' : '') }, h('i', null, zeichen(o.zeichen)), o.name ? h('small', { text: o.name }) : null);
const kreise = (du, er) => h('span', { class: 'pt-kreise', 'aria-hidden': 'true' }, kreis('du', du), kreis('er', er));
const bekannt = (id) => (Object.prototype.hasOwnProperty.call(UEBUNGEN, id) ? UEBUNGEN[id] : null);   // nie UEBUNGEN[id] direkt: id kommt vom anderen Handy
const nenne = (id) => (bekannt(id) ? bekannt(id).n : 'Eigene Übung');
const recht = (wo, text) => h('a', { href: '../' + wo + '/', target: '_blank', rel: 'noopener', text });
const fuss = () => h('p', { class: 'pt-fuss' }, recht('datenschutz', 'Datenschutz'), '·', recht('impressum', 'Impressum'));
const marke = () => h('span', { text: 'Devin Kanke Coach' });
const ton = (name) => { try { if (window.DKGefuehl) window.DKGefuehl.spiel(name); } catch (e) { /* ohne Ton geht es auch */ } };

let ablage;   // gesperrter Speicher (manches private Fenster): geht trotzdem, nur Neuladen dann nicht
try { ablage = window.sessionStorage; ablage.getItem('x'); } catch (e) { const m = new Map(); ablage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, w) => { m.set(k, String(w)); }, removeItem: (k) => { m.delete(k); } }; }
const einladung = einladungLesen(location.hash), kg = new Map();
let letzter = null, art = '', fassung = '', wort = '', gebaut = 0, teile = null, figur = null, gezeigt = null, sperre = null;
const v = partnerVerbindung({ server: SERVER, ablage, schluesselName: 'dk-partner-gast', melde: (z) => {
  const s = signal(letzter && letzter.sicht, z.sicht); letzter = z;
  if (z.sicht && location.hash) history.replaceState(null, '', location.pathname);   // die Einladung gilt einmal: nicht in der Adresse stehen lassen
  if (s === 'dran' || s === 'los') ton('weiter'); else if (s === 'fertig' && z.sicht.grund === 'geschafft') ton('geschafft');
  malen();
} });

// Bildschirm an lassen, solange das Training läuft
function wach(an) {
  try {
    if (an && !sperre && navigator.wakeLock && document.visibilityState === 'visible') { sperre = 'kommt'; navigator.wakeLock.request('screen').then((l) => { sperre = l; l.addEventListener('release', () => { sperre = null; }); }, () => { sperre = null; }); }
    else if (!an && sperre && sperre.release) { sperre.release(); sperre = null; }
  } catch (e) { sperre = null; }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (art === 'training' || art === 'warten') wach(true); malen(); } });

/* ---------- Vor dem Start ---------- */
function hinweis() {
  art = 'hinweis'; pt.className = '';
  const los = () => { if (knopf.disabled) return; knopf.disabled = true; ton('start'); figurLaden().catch(() => {}); v.mitmachen({ ...einladung, name: name.value }); };
  const name = h('input', { class: 'eingabe', id: 'name', type: 'text', maxlength: '20', autocomplete: 'given-name', enterkeyhint: 'go', onkeydown: (e) => { if (e.key === 'Enter') los(); } });
  const knopf = h('button', { class: 'knopf haupt pt-los', type: 'button', id: 'los', onclick: los, text: 'Verstanden, mitmachen' });
  const punkt = (t) => h('li', null, h('span', { text: t }));
  pt.replaceChildren(h('div', { class: 'pt-kopf' }, marke()), h('h1', { text: 'Zusammen trainieren' }), h('p', { class: 'pt-satz', text: 'Dein Partner hat dich eingeladen. Kein Konto, keine App nötig.' }),
    h('section', { class: 'pt-karte' }, h('b', { text: 'Kurz bevor es losgeht:' }), h('ul', null,
      punkt('Nimm ein Gewicht, das du sicher schaffst. Das Gewicht deines Partners ist nicht deins.'),
      punkt('Sprünge und ganz schwere Versuche machst du in einer leichteren Variante.'),
      punkt('Du bist krank, verletzt oder hast Schmerzen? Dann trainier heute nicht mit und frag einen Arzt.'),
      punkt('Tut etwas weh oder wird dir schwindelig: sofort aufhören.'))),
    h('label', { class: 'pt-feld' }, 'Dein Vorname (freiwillig, sieht nur dein Partner)', name), knopf, fuss());
}
// Ein Satz in der Mitte: keine Einladung, verbinden, warten, zu Ende
function mitte(oben, titel, unter, ...dazu) {
  pt.className = '';
  pt.replaceChildren(h('div', { class: 'pt-kopf' }, marke()), h('div', { class: 'pt-mitte' }, oben, h('h1', { role: 'status', text: titel }), unter ? h('p', { text: unter }) : null, dazu), fuss());
}
const analyse = (haupt) => h('a', { class: 'knopf haupt' + (haupt ? ' pt-los' : ''), href: '../analyse/', text: 'Kostenlose Analyse starten' });
const TITEL = { einladung_abgelaufen: 'Der QR-Code ist abgelaufen', einladung_benutzt: 'Der QR-Code wurde schon benutzt', einladung_falsch: 'Der QR-Code ist ungültig', voll: 'Hier sind schon zwei dabei', gegangen: 'Du bist raus', ersetzt: 'Hier ist das Training nicht mehr offen' };
function ende(b, s) {
  art = 'ende'; wach(false); figurWeg();
  const fertig = s && s.phase === 'fertig', saetze = s ? s.ich.gemacht : 0, min = fertig ? Math.round((s.ende - s.start - s.haltSumme) / 60000) : 0;
  const bilanz = !saetze ? '' : saetze + (saetze === 1 ? ' Satz' : ' Sätze') + (min > 0 ? ' in ' + min + (min === 1 ? ' Minute' : ' Minuten') : '');
  if (fertig && s.grund === 'geschafft' && saetze) {
    mitte(kreise({ an: true, zeichen: 'haken', name: 'Du' }, { an: true, zeichen: 'haken', name: letzter.name || 'Partner' }), 'Starkes Workout!', 'Bereit für deinen eigenen Trainingsplan?', analyse(true), h('p', { text: bilanz })); pt.className = 'pt-fertig'; return;
  }
  const gut = fertig || letzter.ende === 'gegangen' || letzter.ende === 'zu_ende' || letzter.ende === 'entfernt', text = fertig ? bilanz : (ENDE_TEXT[letzter.ende] || ['', 'Bitte versuch es noch einmal.'])[1];
  mitte(kreise({ zeichen: gut ? 'haken' : 'kreuz', name: 'Du' }, { zeichen: letzter.ende === 'entfernt' || letzter.ende === 'gegangen' ? 'start' : gut ? 'haken' : 'pause', name: 'Partner' }), TITEL[letzter.ende] || 'Training beendet', text, saetze ? analyse(false) : null);
}

/* ---------- 3D-Figur: lädt erst nach „Verstanden, mitmachen“ ---------- */
let bauteile = null;
function figurLaden() {
  if (!bauteile) {
    bauteile = Promise.all([import('../buehne.js'), Promise.all([import('../figur.js'), import('../bewegungen.js'), import('../figur-modell.js').then((m) => m.ladeKoerper('../koerper.bin')).catch(() => null)]).then(([f, b]) => ({ ...f, ...b }))]);
    bauteile.catch(() => { bauteile = null; });
  }
  return bauteile;
}
function figurZeigen(id, platz) {
  if (gezeigt === id) return; gezeigt = id;
  const d = bekannt(id); platz.hidden = !d || !d.a; if (platz.hidden) return;
  figurLaden().then(([B, M]) => {
    if (gezeigt !== id || !platz.isConnected) return;
    if (!figur) { figur = B.buehne({ lade3d: () => Promise.resolve(M) }); platz.replaceChildren(figur.el); }
    figur.zeige(d, { direkt: true });
  }).catch(() => { if (gezeigt === id) platz.hidden = true; });   // ohne Figur geht das Training trotzdem
}
function figurWeg() { if (figur) { try { figur.weg(); } catch (e) { /* schon weg */ } } figur = null; gezeigt = null; }

/* ---------- Training ---------- */
function geruest() {
  art = 'training'; fassung = ''; pt.className = 'pt-lauf'; wach(true); figurWeg();
  const feld = h('input', { class: 'eingabe', type: 'text', inputmode: 'decimal', maxlength: '6', 'aria-label': 'Dein Gewicht in Kilo, bleibt auf deinem Handy', placeholder: 'kg', oninput: (e) => { if (letzter && letzter.sicht) kg.set(letzter.sicht.ue.id, e.target.value); } });
  teile = { netz: h('span', { class: 'pt-netz', role: 'status' }), platz: h('div', { class: 'pt-buehne' }), uebung: h('section', { class: 'pt-uebung' }), band: h('section', { class: 'pt-band', 'aria-label': 'Wer ist dran' }), uhr: h('b', { text: '–' }), uhrArt: h('small'), haupt: h('div', { class: 'pt-haupt' }), neben: h('div', { class: 'pt-neben' }), kg: feld, kgZeile: h('label', { class: 'pt-kg' }, 'Dein Gewicht', feld, 'nur für dich') };
  pt.replaceChildren(h('div', { class: 'pt-kopf' }, marke(), teile.netz), teile.platz, teile.uebung, teile.band, h('div', { class: 'pt-zeile' }, h('div', { class: 'pt-uhr', role: 'timer' }, teile.uhr, teile.uhrArt), teile.haupt), teile.kgZeile, teile.neben);
}
const KURZ = { laenger: '+30 s', auslassen: 'Auslassen' };   // kurze Knöpfe, damit alle in eine Reihe passen. Vorgelesen wird der ganze Text
// Endgültiges (verlassen, auslassen) fragt einmal nach und nimmt keinen Tipp an, der eigentlich einem Knopf von eben galt
const tun = (k) => (e) => {
  const b = e.currentTarget; if (performance.now() - gebaut < (k.endgueltig ? 500 : 200)) return;
  if (k.endgueltig && !b.dataset.sicher) {
    const vorher = b.textContent; b.dataset.sicher = '1'; b.textContent = 'Sicher?'; b.setAttribute('aria-label', k.text + '? Zum Bestätigen nochmal tippen');
    setTimeout(() => { if (b.isConnected) { delete b.dataset.sicher; b.textContent = vorher; b.setAttribute('aria-label', k.text); } }, 4000); return;
  }
  v.tat(k.tat, k.felder); malen();
};
function training(b, s) {
  if (art !== 'training') geruest();
  const u = b.uebung, i = s.ich, p = s.partner, da = letzter.verbindung === 'da', unterwegs = letzter.unterwegs && letzter.unterwegs.tat, wer = letzter.name || 'Partner';
  if (b.wort !== wort) { wort = b.wort; gebaut = performance.now(); }
  const uhr = b.uhr ? (b.uhr.art === 'start' ? String(b.uhr.sek) : zeit(b.uhr.sek)) : '–', uhrArt = !b.uhr ? '' : b.uhr.art === 'rest' ? 'Pause' : b.uhr.art === 'lauf' ? 'dein Satz' : 'los in';
  teile.uhr.parentNode.hidden = !b.uhr;   // keine Uhr, solange nur der andere trainiert
  if (teile.uhr.textContent !== uhr) teile.uhr.textContent = uhr;
  if (teile.uhrArt.textContent !== uhrArt) teile.uhrArt.textContent = uhrArt;
  const haupt = b.knoepfe.find((k) => k.haupt), danach = naechster(s, letzter.name, v.serverJetzt());
  const gross = da && !unterwegs ? kurzwort(b, s) : b.wort, klein = !da || s.halt || unterwegs ? b.unter : p && !p.da ? b.partner + '.' : haupt || i.lage === 'satz' ? danach : '';   // ohne Knopf steht unten groß, was danach kommt
  const neu = JSON.stringify([gross, klein, danach, b.zeichen, b.unter, b.knoepfe, b.partner, b.verbindung, u, i.lage, p && [p.lage, p.da, p.bereit], !!s.halt, unterwegs, letzter.name]); if (neu === fassung) return; fassung = neu;
  teile.netz.className = 'pt-netz' + (b.verbindung.gut ? ' gut' : ''); teile.netz.replaceChildren(zeichen(b.verbindung.zeichen), letzter.verbindung === 'weg' ? 'Suche Verbindung …' : letzter.verbindung === 'offline' ? 'Kein Netz' : b.verbindung.wort);
  const ich = !s.halt && !unterwegs && (i.lage === 'satz' || i.lage === 'dran'), sie = !!p && da && p.da && !s.halt && (p.lage === 'satz' || p.lage === 'dran'), weg = !da || !p || !p.da;
  teile.band.classList.toggle('ich', ich);
  teile.band.replaceChildren(kreise({ an: ich, zeichen: s.halt ? 'pause' : ich ? 'start' : i.lage === 'raus' || i.lage === 'wartet' || i.bereit || unterwegs ? 'haken' : 'pause', name: 'Du' }, { an: sie, fehlt: weg, zeichen: weg ? 'suche' : s.halt ? 'pause' : sie ? 'start' : p.lage === 'raus' || p.lage === 'wartet' || p.bereit ? 'haken' : 'pause', name: wer }),
    h('div', { class: 'pt-worte' }, h('b', { class: 'pt-wort', role: 'status', text: gross }), klein ? h('small', { text: klein }) : null, p && p.da && da && !s.halt ? h('small', { class: 'pt-er', text: satzstand(p, letzter.name) }) : null));
  if (u) {
    const dosis = Array.isArray(u.wdh) ? ' · ' + u.wdh[0] + '–' + u.wdh[1] + (u.sek ? ' Sekunden' : ' Wiederholungen') : '';
    teile.uebung.replaceChildren(h('b', { text: bekannt(u.id) ? nenne(u.id) : 'Eigene Übung, lass sie dir zeigen' }), h('span', { text: 'Satz ' + u.satz + ' von ' + u.soll + dosis }), h('small', { text: 'Übung ' + u.nr + ' von ' + u.von + (u.naechste ? ' · Danach: ' + nenne(u.naechste) : '') }));
    figurZeigen(u.id, teile.platz); teile.kgZeile.hidden = !!u.sek;
    const w = kg.get(u.id) || ''; if (teile.kg.value !== w) teile.kg.value = w;
  }
  const fest = (k) => !!letzter.unterwegs || (!da && k.tat !== 'satz_fertig'), hatte = teile.haupt.contains(document.activeElement);
  teile.haupt.replaceChildren(haupt ? h('button', { class: 'knopf haupt pt-los', type: 'button', disabled: fest(haupt), 'data-tat': haupt.tat, onclick: tun(haupt) }, zeichen(haupt.tat === 'satz_fertig' ? 'haken' : 'start'), h('span', { text: haupt.text }))
    : h('p', { class: 'pt-warten' }, zeichen('warten'), h('span', { text: !da ? 'Verbinde …' : danach || 'Gleich geht es weiter' })));
  if (hatte && haupt && !fest(haupt)) teile.haupt.firstChild.focus({ preventScroll: true });
  teile.neben.replaceChildren(...b.knoepfe.filter((k) => !k.haupt).map((k) => h('button', { class: 'knopf klein', type: 'button', disabled: fest(k), 'data-tat': k.tat, 'aria-label': k.text, onclick: tun(k), text: KURZ[k.tat] || k.text })));
}

function malen() {
  if (!letzter) return;
  const b = bild(letzter, v.serverJetzt()), s = letzter.sicht;
  if (letzter.ende || (s && (s.phase === 'fertig' || s.phase === 'beendet'))) { if (art !== 'ende') ende(b, s); return; }
  if (s && s.phase === 'laeuft') { training(b, s); return; }
  const neu = JSON.stringify([b.wort, b.unter, b.partner, b.verbindung, letzter.name, s && s.partner && s.partner.da]); if (art === 'warten' && neu === fassung) return;
  art = 'warten'; fassung = neu; figurLaden().catch(() => {}); wach(true);
  if (!s) { mitte(kreise({ zeichen: 'suche', name: 'Du' }, { fehlt: true, zeichen: 'suche', name: 'Partner' }), 'Verbinde …', b.unter ? 'Der Server antwortet gerade nicht. Ich versuche es weiter.' : '', h('a', { class: 'knopf klein', href: '../', text: 'Abbrechen' })); return; }
  if (wort !== b.wort) { wort = b.wort; gebaut = performance.now(); }
  const er = !!(s.partner && s.partner.da), da = letzter.verbindung === 'da';
  mitte(kreise({ an: true, zeichen: 'haken', name: 'Du' }, { an: er, fehlt: !er, zeichen: er ? 'haken' : 'suche', name: letzter.name || 'Partner' }), 'Du bist dabei!', da ? b.unter : b.verbindung.wort,
    h('button', { class: 'knopf klein', type: 'button', disabled: !da, onclick: tun({ tat: 'verlassen', text: 'Verlassen', endgueltig: true }), text: 'Verlassen' }));
}

addEventListener('hashchange', () => { if (einladungLesen(location.hash)) location.reload(); });   // neuer Code, während die Seite schon offen ist
if (v.fortsetzen(einladung && einladung.sid)) malen();
else if (einladung) hinweis();
else { art = 'keine'; mitte(kreise({ an: true, zeichen: 'frage', name: 'Du' }, { fehlt: true, zeichen: 'suche', name: 'Partner' }), 'Keine Einladung', 'Scanne den QR-Code auf dem Handy deines Partners.'); }
setInterval(malen, 100);
