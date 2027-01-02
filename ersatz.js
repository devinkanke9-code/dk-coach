// DK Coach: Ersatz, wenn die 3D-Figur nicht zu sehen ist (02.01.2027). Genutzt von buehne.js, bringt sein Aussehen selbst mit.
// Zeigt das Bild DERSELBEN Übung, ihre Schritte aus den Übungsdaten und „Nochmal versuchen“. Ohne passendes Bild bleibt der Text, es kommt nie ein Bild einer anderen Übung.
// Vier Gründe: geraet (Browser ohne WebGL) · laden (Datei fehlt, kein Internet) · zeit (lädt zu lange) · verloren (die Grafik des Geräts hat die Figur beendet)
export const FRIST = 15000;   // so lange darf „3D-Figur lädt …“ höchstens stehen (wie DEMO_GRENZE in app.js)
const BILDER = 'uebungsbilder/';   // <Übung>.webp, 320 × 320, aus der echten Übungsfigur gerechnet

const GRUENDE = {
  geraet: ['3D geht in diesem Browser gerade nicht', 'Das liegt am Browser oder Gerät, nicht an deinem Plan. Oft hilft Neuladen oder ein anderer Browser.'],
  laden: ['Die 3D-Figur konnte nicht laden', 'Prüf kurz dein Internet und versuch es dann nochmal.'],
  zeit: ['Die 3D-Figur lädt gerade sehr langsam', 'Sie erscheint von selbst, sobald sie da ist.'],
  verloren: ['Die 3D-Figur wurde unterbrochen', 'Dein Gerät hat die Grafik beendet. Meist klappt es beim nächsten Versuch.']
};

// Kann dieser Browser WebGL? Ein Ja gilt, bis die Seite neu lädt. Ein Nein wird bei jedem Versuch neu geprüft.
let kann = false;
export function kann3d() {
  if (kann) return true;
  try {
    const g = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
    if (g) { kann = true; const x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }   // Platz gleich wieder frei: Browser erlauben nur etwa 16 Grafik-Flächen
  } catch (e) { /* bleibt nein */ }
  return kann;
}

// Wartet höchstens ms. Danach Fehler mit grund 'zeit', das Laden selbst läuft weiter.
export function mitFrist(versprechen, ms = FRIST) {
  let uhr;
  const ende = new Promise((_, nein) => { uhr = setTimeout(() => nein(Object.assign(new Error('zu langsam'), { grund: 'zeit' })), ms); });
  return Promise.race([versprechen, ende]).finally(() => clearTimeout(uhr));
}

// Welche Übung ist das? Die Bühne kennt nur die Daten. Erst dieselbe Bewegung, dann dieselbe Beschreibung, nie nach dem Namen raten.
let daten = null;
export async function uebungsId(d) {
  if (!d || !d.a) return '';
  if (!daten) daten = import('./daten.js').then((m) => m.UEBUNGEN || {}).catch(() => { daten = null; return {}; });
  const alle = await daten, text = JSON.stringify(d.a), ids = Object.keys(alle);
  return ids.find((i) => alle[i].a === d.a) || ids.find((i) => JSON.stringify(alle[i].a) === text) || '';
}
export const bildUrl = (id) => (/^[\w-]+$/.test(id || '') ? new URL(BILDER + id + '.webp', import.meta.url).href : '');

// Kleine Vorschau in Listen: fertiges Bild statt leerer Kachel. Gibt es keins, bleibt die Kachel schlicht, ohne das Zeichen „3D“.
export function ersatzKachel(el, id) {
  const leer = () => { stil(); el.classList.add('ohne', 'ersatz-leer'); };
  if (String(id).includes('|')) { stil(); el.classList.add('ersatz-weg'); const p = el.parentElement; if (p && [...p.children].every((k) => k.classList.contains('ersatz-weg'))) p.classList.add('ersatz-weg'); return; }   // Muskel-Figur auf der Plan-Karte: die Muskeln stehen daneben als Text
  const url = bildUrl(id); if (!url) return leer();
  const b = document.createElement('img'); b.alt = ''; b.decoding = 'async';
  b.onload = () => { if (!el.isConnected || el.querySelector('img')) return; stil(); el.classList.add('ersatz-bild'); el.textContent = ''; el.append(b); };
  b.onerror = leer; b.src = url;
}
// Kommt 3D doch noch: Spuren wieder weg
export function kachelFrei(el) {
  el.classList.remove('ersatz-leer', 'ersatz-bild', 'ersatz-weg'); if (el.parentElement) el.parentElement.classList.remove('ersatz-weg');
  if (el.dataset.vorschau) el.classList.remove('ohne');
}

const neu = (tag, klasse, text) => { const e = document.createElement(tag); if (klasse) e.className = klasse; if (text) e.textContent = text; return e; };
// Die Fläche für die Bühne. bild: schon gemaltes Vorschaubild derselben Übung (sonst wird die Datei gesucht). nochmal(): neuer Versuch.
export function ersatz({ d, grund, bild, nochmal }) {
  stil();
  const [titel, text] = GRUENDE[grund] || GRUENDE.laden, offline = grund === 'laden' && navigator.onLine === false;
  const el = neu('div', 'ersatz'), innen = neu('div', 'ersatz-innen'), rahmen = neu('div', 'ersatz-rahmen'), meldung = neu('div', 'ersatz-meldung'), knopf = neu('button', 'knopf klein ersatz-nochmal', 'Nochmal versuchen');
  el.dataset.grund = grund; rahmen.hidden = true;
  const img = neu('img'); img.alt = d.n ? 'Bild zur Übung: ' + d.n : 'Bild zur Übung';
  img.onload = () => { rahmen.hidden = false; }; img.onerror = () => { rahmen.hidden = true; };
  rahmen.append(img);
  if (bild) img.src = bild; else uebungsId(d).then((id) => { const u = bildUrl(id); if (u) img.src = u; });
  const schritte = (Array.isArray(d.t) ? d.t : []).filter(Boolean).slice(0, 3);
  const so = neu('div', 'ersatz-so');
  if (d.c) so.append(neu('b', '', d.c));
  if (schritte.length) { const ol = neu('ol'); schritte.forEach((s) => ol.append(neu('li', '', s))); so.append(ol); }
  meldung.setAttribute('role', 'status');
  meldung.append(neu('b', '', offline ? 'Du bist gerade offline' : titel), neu('p', '', (offline ? 'Die 3D-Figur kommt, sobald du wieder Internet hast.' : text) + ' Training und Eintragen gehen trotzdem.'));
  knopf.type = 'button';
  knopf.addEventListener('click', () => { if (knopf.getAttribute('aria-disabled')) return; knopf.setAttribute('aria-disabled', 'true'); knopf.textContent = 'Lädt …'; nochmal(); });
  innen.append(rahmen, so, meldung, knopf); el.append(innen);
  // Wieder online: einmal von selbst versuchen
  const online = () => { if (el.isConnected) knopf.click(); };
  if (grund === 'laden') window.addEventListener('online', online, { once: true });
  // Im Training liegen Name, Knöpfe und das Blatt mit Timer über der Bühne: nur die freie Fläche dazwischen nutzen
  const passe = () => {
    const tm = el.isConnected && el.closest('.tm'); if (!tm) return;
    const b = el.parentElement.getBoundingClientRect(); if (!b.height) return;
    let oben = b.top, unten = b.bottom;
    const blatt = tm.querySelector('.tm-unten'), br = blatt && blatt.getBoundingClientRect(); if (br && br.height && br.top > b.top + b.height * 0.45 && br.top < unten) unten = br.top;
    for (const e of tm.querySelectorAll('.tm-figur-kopf, .tm-figur button')) {
      if (e.closest('.buehne')) continue;
      const k = e.getBoundingClientRect(); if (!k.height || k.bottom <= b.top || k.top >= unten) continue;
      if ((k.top + k.bottom) / 2 < (b.top + unten) / 2) oben = Math.max(oben, k.bottom); else unten = Math.min(unten, k.top);
    }
    el.style.top = Math.round(oben - b.top) + 'px'; el.style.bottom = Math.round(b.bottom - unten) + 'px';
    el.classList.toggle('ersatz-knapp', unten - oben < 270);
  };
  const waechter = window.ResizeObserver ? new ResizeObserver(passe) : null;
  requestAnimationFrame(() => { passe(); if (waechter && el.parentElement) { waechter.observe(el.parentElement); const k = el.closest('.tm') && el.closest('.tm').querySelector('.tm-figur-kopf'); if (k) waechter.observe(k); } });
  const uhr = setTimeout(passe, 500);   // das Blatt fährt beim Öffnen erst an seinen Platz
  return { el, weg() { window.removeEventListener('online', online); clearTimeout(uhr); if (waechter) waechter.disconnect(); el.remove(); } };
}

// Farben nur aus den Variablen der Seite. Eigene Datei gibt es nicht, weil buehne.js auch auf Seiten ohne hilfe.css läuft.
let gesetzt = false;
function stil() {
  if (gesetzt) return; gesetzt = true;
  const s = document.createElement('style');
  s.textContent = `
.buehne.buehne.mit-ersatz::after, .buehne.buehne.ohne.fehlt.mit-ersatz::after { content: none; }
.buehne.mit-ersatz :is(.tipp, .erklaer-knopf, .seiten-wahl) { display: none !important; }
.ersatz { position: absolute; inset: 0; z-index: 2; overflow: auto; overscroll-behavior: contain; display: grid; padding: 16px; box-sizing: border-box; color: var(--text); background: var(--karte, transparent); }
.ersatz-innen { margin: auto; display: grid; justify-items: center; gap: 12px; width: 100%; max-width: 420px; }
.ersatz-rahmen { width: min(44vw, 200px); aspect-ratio: 1; border-radius: 16px; overflow: hidden; background: var(--mini-grund, transparent); }
.ersatz-rahmen[hidden] { display: none; }
.ersatz-rahmen img { width: 100%; height: 100%; object-fit: cover; display: block; }
.ersatz-so { width: 100%; font-size: 15px; line-height: 1.4; }
.ersatz-so > b { display: block; text-align: center; font-size: 16px; }
.ersatz-so ol { margin: 8px 0 0; padding-left: 22px; display: grid; gap: 4px; }
.ersatz-meldung { text-align: center; font-size: 14px; line-height: 1.4; color: var(--text2); }
.ersatz-meldung b { color: var(--text); } .ersatz-meldung p { margin: 2px 0 0; }
.ersatz .ersatz-nochmal { min-height: 44px; margin: 0; }
.blatt .ersatz-so ol { display: none; }
.blatt .ersatz-rahmen { width: min(40vw, 168px); }
.tm .ersatz { padding: 12px 16px; background: none; }
.tm .ersatz-innen { grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 8px 12px; margin: auto; max-width: 520px; }
.tm .ersatz-rahmen { width: 112px; grid-row: 1 / span 2; } .tm .ersatz-meldung { grid-column: 2; grid-row: 1; align-self: end; text-align: left; } .tm .ersatz-meldung p { display: none; }
.tm .ersatz-nochmal { grid-column: 2; grid-row: 2; justify-self: start; align-self: start; } .tm .ersatz-so { grid-column: 1 / -1; } .tm .ersatz-so > b { text-align: left; }
.tm .ersatz-rahmen[hidden] ~ :is(.ersatz-meldung, .ersatz-nochmal) { grid-column: 1 / -1; }
.ersatz-knapp .ersatz-so ol { display: none; } .tm .ersatz-knapp .ersatz-rahmen { width: 96px; }
@media (min-width: 700px) { .tm .ersatz-rahmen { width: 176px; } .tm .ersatz-meldung p { display: block; } }
.mini3d.ersatz-bild::after { content: none; }
.ersatz-weg.ersatz-weg { display: none !important; }
@media (min-width: 700px) { .ersatz-rahmen { width: 220px; } }`;
  document.head.append(s);
}
