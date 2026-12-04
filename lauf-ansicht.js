// DK Coach — Lauf einschicken (04.12.2026, Devins Fragekarte): Blatt zum Einschicken, Karte auf „Heute“ und Abschnitt auf der Rang-Seite.
// Ablauf: Screenshot wählen → das Handy liest Distanz, Zeit und Pace (lauf-lesen.js) → der Kunde prüft → zählt der Lauf (lauf-daten.js),
// gibt spiel.js 20 Punkte je km im Tagesdeckel → kurze Bewertung. Bei Beschwerden nur der Weg zu Devin.
// Nur Anzeige: kein Netz, kein Speicher direkt (das machen lauf-daten.js und spiel.js), Texte nur als textContent (sicherheit-pruefen.js 5k).
import * as Spiel from './spiel.js';
import * as LaufDaten from './lauf-daten.js';
import * as LaufLesen from './lauf-lesen.js';
import { kmLesen, zeitLesen, zeitText, paceText, kmText } from './lauf-text.js';

const komma1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
const punkteWort = (n) => n + (n === 1 ? ' Punkt' : ' Punkte');
const kmEingabe = (km) => (Number.isFinite(km) ? (Math.round(km * 100) / 100).toFixed(2).replace('.', ',') : '');

// Kleine Karte auf „Heute“ (unter „Mehr für dich“): tippen öffnet das Blatt
export function kurzKarte(c) {
  const h = c.h, u = LaufDaten.ueberblick();
  const unter = u.anzahl ? 'Diese Woche ' + komma1(u.wocheKm) + ' km · ' + punkteWort(u.punkte) + ' fürs Laufen' : Spiel.PUNKTE.proKm + ' Punkte je km. Screenshot aus deiner Lauf-App genügt.';
  return h('button', { class: 'lp-kurz', type: 'button', onclick: c.oeffnen, 'aria-label': 'Lauf einschicken. ' + unter },
    h('span', { class: 'lp-symbol', 'aria-hidden': 'true', text: '🏃' }),
    h('span', { class: 'lp-kurz-text' }, h('b', { text: 'Lauf einschicken' }), h('small', { text: unter })),
    h('span', { class: 'lp-pfeil', 'aria-hidden': 'true', text: '›' }));
}

// Abschnitt auf der Rang-Seite: Lauf-Punkte, km, Läufe, diese Woche. oeffnen fehlt im Beispiel (dann nur die Zahlen)
export function rangBlock(c) {
  const h = c.h, u = LaufDaten.ueberblick();
  return h('section', { class: 'block lp-rang' }, h('h2', { text: 'Laufen' }),
    h('div', { class: 'rang-zahlen' },
      h('div', null, h('b', { text: String(u.punkte) }), h('small', { text: 'Lauf-Punkte' })),
      h('div', null, h('b', { text: komma1(u.km) }), h('small', { text: 'km gesamt' })),
      h('div', null, h('b', { text: String(u.anzahl) }), h('small', { text: u.anzahl === 1 ? 'Lauf' : 'Läufe' })),
      h('div', null, h('b', { text: komma1(u.wocheKm) }), h('small', { text: 'km diese Woche' }))),
    h('p', { class: 'klein leise', text: 'Schick einen Screenshot aus deiner Lauf-App. Pro km gibt es ' + Spiel.PUNKTE.proKm + ' Punkte, sie zählen im Tagesdeckel von ' + Spiel.PUNKTE.proTag + ' mit.' }),
    c.oeffnen ? h('button', { class: 'knopf haupt', type: 'button', onclick: c.oeffnen, text: 'Lauf einschicken' }) : null);
}

// Das Blatt. c: { h, oeffneBlatt, schliesseBlatt, toast, jung, frage(start), aufstieg(levelAuf), neu() }
export function blatt(c) {
  const h = c.h;
  let vorschauUrl = null, gelesen = null, offen = true, laeuft = false, eingetragen = false;
  const inhalt = h('div', { class: 'lp-blatt' });
  const aufraeumen = () => { offen = false; if (vorschauUrl) { URL.revokeObjectURL(vorschauUrl); vorschauUrl = null; } LaufLesen.beenden(); };
  const zeige = (...teile) => { inhalt.replaceChildren(...teile.flat().filter(Boolean)); };

  // 1. Screenshot wählen (ohne capture: aus den Fotos, nicht die Kamera)
  const waehlen = (hinweis) => {
    const datei = h('input', { type: 'file', accept: 'image/*', class: 'lp-datei', id: 'lp-datei' });
    datei.addEventListener('change', () => { const f = datei.files && datei.files[0]; datei.value = ''; if (f) lesen(f); });
    zeige(hinweis ? h('p', { class: 'meldung klein', role: 'alert', text: hinweis }) : null,
      h('ol', { class: 'lp-schritte' },
        h('li', { text: 'Öffne deine Lauf-App und die Zusammenfassung deines Laufs.' }),
        h('li', { text: 'Mach einen Screenshot, auf dem Distanz und Zeit zu sehen sind.' }),
        h('li', { text: 'Wähl ihn hier aus. Du prüfst die Werte, bevor sie zählen.' })),
      h('label', { class: 'knopf haupt lp-waehlen', for: 'lp-datei' }, 'Screenshot wählen'), datei,
      h('p', { class: 'leise klein', text: (LaufLesen.geladen() ? '' : 'Beim ersten Mal lädt die App die Texterkennung (ca. 7 MB, lieber im WLAN). ')
        + 'Das Bild bleibt auf deinem Handy: Es wird gelesen, nicht gespeichert und nicht verschickt.' }));
  };

  // 2. Lesen
  const lesen = async (f) => {
    if (laeuft) return; laeuft = true;
    const status = h('p', { class: 'lp-status', role: 'status', text: 'Ich schaue mir deinen Screenshot an …' });
    const balken = h('div', { class: 'lp-balken', 'aria-hidden': 'true' }, h('i'));
    zeige(status, balken);
    const fortschritt = (art, anteil) => {
      if (!offen) return;
      status.textContent = art === 'laden' ? 'Texterkennung wird geladen … (nur beim ersten Mal)' : 'Ich lese Distanz und Zeit …';
      balken.firstChild.style.width = Math.round(Math.max(0, Math.min(1, anteil)) * 100) + '%';
    };
    let r;
    try { r = await LaufLesen.lesen(f, fortschritt); } catch (e) { r = { fehler: 'bild' }; }
    laeuft = false;
    if (!offen) return;
    if (r.fehler === 'gross') { waehlen('Das Bild ist zu groß. Nimm bitte einen normalen Screenshot.'); return; }
    if (r.fehler === 'bild' || !r.h || !r.b) { waehlen('Das Bild konnte ich nicht öffnen. Versuch es mit einem anderen Screenshot.'); return; }
    if (vorschauUrl) URL.revokeObjectURL(vorschauUrl);
    vorschauUrl = URL.createObjectURL(f);
    gelesen = { h: r.h, b: r.b, werte: r.werte || null, laden: r.fehler === 'laden' };
    pruefen();
  };

  // 3. Prüfen: Distanz und Zeit änderbar, Pace rechnet sich daraus
  const pruefen = () => {
    const w = gelesen.werte;
    const km = h('input', { class: 'eingabe', id: 'lp-km', type: 'text', inputmode: 'decimal', autocomplete: 'off', maxlength: '7', placeholder: 'z. B. 5,02', value: w ? kmEingabe(w.km) : '' });
    const zeit = h('input', { class: 'eingabe', id: 'lp-zeit', type: 'text', inputmode: 'text', autocomplete: 'off', maxlength: '8', placeholder: 'z. B. 27:42 oder 1:08:20', value: w ? zeitText(w.sek) : '' });
    const pace = h('output', { class: 'lp-pace', for: 'lp-km lp-zeit' });
    const weh = h('input', { type: 'checkbox', id: 'lp-weh', class: 'lp-haken' });
    const meldung = h('p', { class: 'meldung klein', role: 'alert', style: 'display:none' });
    const melde = (t) => { meldung.textContent = t; meldung.style.display = t ? '' : 'none'; };
    const neuRechnen = () => {
      melde(''); const k = kmLesen(km.value), s = zeitLesen(zeit.value);
      km.setAttribute('aria-invalid', km.value.trim() && k === null ? 'true' : 'false');
      zeit.setAttribute('aria-invalid', zeit.value.trim() && s === null ? 'true' : 'false');
      pace.textContent = k && s ? 'Pace: ' + paceText(s / k) : 'Pace: –';
    };
    km.addEventListener('input', neuRechnen); zeit.addEventListener('input', neuRechnen); neuRechnen();
    const kopfText = !w ? (gelesen.laden ? 'Die Texterkennung konnte nicht laden (beim ersten Mal braucht sie Internet). Trag Distanz und Zeit bitte selbst ein.' : 'Ich konnte die Werte nicht sicher lesen. Trag Distanz und Zeit bitte selbst ein.')
      : w.stimmig ? 'Das habe ich gelesen. Stimmt alles?' : 'Das habe ich gelesen. Bitte prüf die Werte genau: Zeit und Distanz passen nicht ganz zur Pace auf dem Bild' + (w.gelesen && w.gelesen.pace ? ' (' + w.gelesen.pace + ')' : '') + '.';
    const eintragen = h('button', { class: 'knopf haupt', type: 'button', text: 'Lauf eintragen' });
    eintragen.addEventListener('click', () => {
      const k = kmLesen(km.value), s = zeitLesen(zeit.value);
      if (k === null) { melde('Trag die Distanz in km ein, zum Beispiel 5,02.'); km.focus(); return; }
      if (s === null) { melde('Trag die Zeit ein, zum Beispiel 27:42 oder 1:08:20.'); zeit.focus(); return; }
      const lk = w && Number.isFinite(w.km) ? w.km : -1, ls = w && Number.isFinite(w.sek) ? w.sek : -1;
      const l = { km: k, sek: s, h: gelesen.h, b: gelesen.b, lk, ls, korrigiert: !(Math.abs(lk - k) < 0.006 && Math.abs(ls - s) <= 1) };
      const ok = LaufDaten.plausibel(l);
      if (!ok.ok) { melde(ok.text); return; }
      fertig(l, weh.checked);
    });
    zeige(h('div', { class: 'lp-pruefen' },
      vorschauUrl ? h('img', { class: 'lp-vorschau', src: vorschauUrl, alt: 'Dein Screenshot' }) : null,
      h('div', { class: 'lp-felder' },
        h('p', { class: 'lp-status', text: kopfText }),
        h('label', { class: 'lp-feld', for: 'lp-km' }, h('span', { text: 'Distanz (km)' }), km),
        h('label', { class: 'lp-feld', for: 'lp-zeit' }, h('span', { text: 'Zeit' }), zeit),
        pace)),
      h('label', { class: 'lp-weh', for: 'lp-weh' }, weh, h('span', { text: 'Beim Laufen hat etwas wehgetan' })),
      meldung,
      h('div', { class: 'lp-knoepfe' }, eintragen, h('button', { class: 'knopf', type: 'button', onclick: () => waehlen(), text: 'Anderer Screenshot' })));
  };

  // 4. Eintragen, Punkte, Bewertung
  const fertig = (l, beschwerden) => {
    if (!LaufDaten.merken(l)) { const p = LaufDaten.plausibel(l); waehlen(p.ok ? 'Speichern ging gerade nicht. Versuch es noch einmal.' : p.text); return; }
    eingetragen = true;
    const r = Spiel.laufGeschafft({ km: l.km });
    if (r.plus > 0) LaufDaten.punkteMerken(r.plus);
    const b = LaufDaten.bewertung(l, { jung: !!c.jung, beschwerden });
    LaufLesen.beenden();
    try { if (window.DKGefuehl && r.plus > 0) window.DKGefuehl.spiel('station'); } catch (e) { /* Töne egal */ }
    const deckel = r.gekappt ? (r.plus > 0 ? 'Mehr gibt es heute nicht: Pro Tag zählen höchstens ' + Spiel.PUNKTE.proTag + ' Punkte. Der ganze Lauf ist trotzdem eingetragen.'
      : 'Dein Tagesdeckel von ' + Spiel.PUNKTE.proTag + ' Punkten ist heute schon voll. Der Lauf ist trotzdem eingetragen und zählt für deine km.') : null;
    zeige(h('div', { class: 'lp-ergebnis' },
      h('div', { class: 'lp-plus' }, h('b', { text: '+' + r.plus }), h('small', { text: r.plus === 1 ? 'Punkt' : 'Punkte' })),
      h('p', { class: 'lp-kopf', text: b.kopf }),
      deckel ? h('p', { class: 'leise klein', text: deckel }) : null,
      h('ul', { class: 'lp-zeilen' }, b.zeilen.map((t) => h('li', { text: t }))),
      b.gesundheit ? h('button', { class: 'knopf haupt', type: 'button', text: 'Devin schreiben', onclick: () => { const t = b.gesundheit; c.schliesseBlatt(); setTimeout(() => c.frage(t), 450); } }) : null,
      h('button', { class: b.gesundheit ? 'knopf' : 'knopf haupt', type: 'button', text: 'Fertig', onclick: () => c.schliesseBlatt() })));
    if (r.levelAuf) setTimeout(() => c.aufstieg(r.levelAuf), 700);
  };

  waehlen();
  c.oeffneBlatt('Lauf einschicken', Spiel.PUNKTE.proKm + ' Punkte je km', inhalt, () => { aufraeumen(); if (eingetragen && c.neu) c.neu(); });
  if (navigator.onLine !== false) LaufLesen.vorbereiten().catch(() => {});   // schon mal laden, während der Kunde den Screenshot sucht
}
