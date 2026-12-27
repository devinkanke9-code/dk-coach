// DK Coach — die Seite der Gäste im Gruppen-Rundlauf (/partner/gruppe/, 27.12.2026). QR-Code scannen, Hinweis lesen, 3 Fragen, mitmachen. Kein Konto, keine App.
// Auf diesem Handy liegen nur der Schlüssel dieses Trainings und die eigenen Antworten (sessionStorage, weg mit dem Tab). „Was magst du heute schonen?“ geht nirgends hin.
import { einladungLesen } from '../../partner-verbindung.js';
import { gruppe } from '../../gruppe.js';
import { SERVER, UEBUNGEN } from '../uebungen.js';

if (window.top !== window.self) throw new Error('Nicht in einem fremden Rahmen');
const pt = document.getElementById('gruppe');
function h(tag, attrs, ...kinder) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v; else if (k === 'text') el.textContent = v; else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kinder.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}
let ablage;   // gesperrter Speicher (manches private Fenster): geht trotzdem, nur Neuladen dann nicht
try { ablage = window.sessionStorage; ablage.getItem('x'); } catch (e) { const m = new Map(); ablage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, w) => { m.set(k, String(w)); }, removeItem: (k) => { m.delete(k); } }; }
let bauteile = null, sperre = null, meldung = null;
const lade3d = () => { if (!bauteile) { bauteile = Promise.all([import('../../figur.js'), import('../../bewegungen.js'), import('../../figur-modell.js').then((m) => m.ladeKoerper('../../koerper.bin')).catch(() => null)]).then(([f, b]) => ({ ...f, ...b })); bauteile.catch(() => { bauteile = null; }); } return bauteile; };
function wach(an) {   // Bildschirm an lassen
  try {
    if (an && !sperre && navigator.wakeLock && document.visibilityState === 'visible') { sperre = 'kommt'; navigator.wakeLock.request('screen').then((l) => { sperre = l; l.addEventListener('release', () => { sperre = null; }); }, () => { sperre = null; }); }
    else if (!an && sperre && sperre.release) { sperre.release(); sperre = null; }
  } catch (e) { sperre = null; }
}
const recht = (wo, text) => h('a', { href: '../../' + wo + '/', target: '_blank', rel: 'noopener', text });
const fuss = () => h('p', { class: 'pt-fuss' }, recht('datenschutz', 'Datenschutz'), '·', recht('impressum', 'Impressum'));
const einladung = einladungLesen(location.hash);
const G = gruppe({
  h, wurzel: pt, gast: true, server: SERVER, ablage, schluessel: 'dk-gruppe-gast', einladung, lade3d, wach, fuss, buehne: () => import('../../buehne.js'),
  daten: (id) => (Object.prototype.hasOwnProperty.call(UEBUNGEN, id) ? UEBUNGEN[id] : null),
  ton: (n) => { try { if (window.DKGefuehl) window.DKGefuehl.spiel(n); } catch (e) { /* ohne Ton geht es auch */ } },
  toast: (t) => { if (meldung) meldung.remove(); meldung = h('div', { class: 'toast an', role: 'status', text: t }); document.body.append(meldung); setTimeout((m) => m.remove(), 3500, meldung); },
  zu: () => { location.replace(location.pathname); },
  werbung: (geschafft) => h('div', { class: 'gp-werbung' }, h('b', { text: geschafft ? 'Lust auf deinen eigenen Plan?' : 'Trainier mit deinem eigenen Plan' }), h('p', { class: 'gp-satz', text: 'Devin baut ihn dir selbst, passend zu deinem Ziel.' }), h('a', { class: 'knopf haupt pt-los', href: '../../analyse/', text: 'Kostenlose Analyse starten' }), h('a', { class: 'knopf gp-knopf', href: '../../', text: 'App ansehen' }))
});
addEventListener('hashchange', () => { if (einladungLesen(location.hash)) location.reload(); });   // neuer Code, während die Seite schon offen ist
if (!G.fortsetzen(einladung && einladung.sid)) {
  if (einladung) G.neu();
  else pt.replaceChildren(h('div', { class: 'pt-kopf' }, h('span', { text: 'Devin Kanke Coach' })), h('div', { class: 'gp-mitte' }, h('h1', { text: 'Keine Einladung' }), h('p', { class: 'gp-satz', text: 'Scanne den QR-Code auf dem Handy, das den Rundlauf startet.' })), fuss());
}
