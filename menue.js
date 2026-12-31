/* DK Coach — Menü im Viertelkreis (08.12.2026, Devin: „rechts … draufklicken und dann siehst du dein Menü, das sich in einen Viertelkreis formt,
 * die Apps sind alle schön rund, gleichmäßig im Abstand, gute Harmoniefarbe. Draufklicken: wird größer, wird wieder kleiner, wenn du loslässt.“).
 * Kein Modul: index.html lädt die Datei mit defer vor app.js. Alles hängt an window.DKMenue. Was im Menü steht, sagt app.js (DKMenue.setze), hier wird nur gezeichnet.
 * Aufbau: ein runder Knopf unten rechts (am body, über der Seite und unter Blatt, Training und Gym). Tipp → die Einträge fächern sich auf bis zu drei Viertelkreis-Ringe auf
 * (innen 3, dann 4, außen 5). Alle Ringe haben die Mitte des Knopfs als Mittelpunkt und denselben Abstand zueinander; auf jedem Ring gleich große Schritte,
 * der erste Kreis genau oben, der letzte genau links. Alle Kreise gleich groß, das Wort direkt darunter; die Abstände rechnet lage() aus den echten Wortbreiten, nichts überlappt.
 * Wie viele Kreise auf welchen Ring, folgt aus der Zahl der Einträge (5 → 2 + 3, 7 → 3 + 4), in der Reihenfolge, in der app.js sie nennt. Feine Linien zeigen die Ringe.
 * Ein Eintrag mit „unter“ (Mehr) öffnet einen zweiten Fächer an derselben Stelle: vorn „Zurück“, dann seine Einträge. Escape führt von dort zurück, ein Tipp daneben schließt alles.
 * Farben: Verlauf über die Ringe von --verlauf-a (innen) nach --verlauf-b (außen). Die Farbe des Symbols wird gemessen:
 * von --auf-voll, --text und --seite die mit dem besten Kontrast. Liegt ein Kreis zu blass auf dem Grund (unter 3 : 1), bekommt er einen Rand in --text.
 * Kein HTML-Text in die Seite (Sicherheitsprüfung): Symbole entstehen Stück für Stück als SVG-Elemente. Bewegung nur über transform und opacity, nichts läuft dauernd.
 * „Bewegung reduzieren“: Die Kreise erscheinen an ihrem Platz (nur Einblenden), Drücken ohne Größer-Werden. Die Zeiten stehen in menue.css. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  // Dieselben Formen wie in app.js (BEREICHE, NUR_MEHR, WEG_ICON), hier als Teile statt als Text
  var SYMBOLE = {
    heute: [['rect', { x: 4, y: 5, width: 16, height: 15, rx: 2 }], ['path', { d: 'M8 3v4M16 3v4M4 10h16' }], ['circle', { cx: 12, cy: 15, r: 1.6 }]],
    plan: [['rect', { x: 5, y: 3.5, width: 14, height: 17, rx: 2 }], ['path', { d: 'M9 8.5h6M9 12h6M9 15.5h4' }]],
    uebungen: [['circle', { cx: 12, cy: 5, r: 2 }], ['path', { d: 'M12 7v6M8 21l4-8 4 8M7 10l5 1 5-1' }]],
    statistik: [['path', { d: 'M4 20h16' }], ['path', { d: 'M5 16l4.2-4.6 3.3 3 6.5-7.4' }], ['circle', { cx: 19, cy: 7, r: 1.6 }]],
    rang: [['path', { d: 'M12 3l7 3v5.5c0 4.4-2.9 7.7-7 9.5-4.1-1.8-7-5.1-7-9.5V6z' }], ['path', { d: 'M12 8l1.3 2.6 2.9.4-2.1 2 .5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2 2.9-.4z' }]],
    status: [['circle', { cx: 12, cy: 7.6, r: 3.6 }], ['path', { d: 'M4.6 21c.8-4.6 3.8-7.3 7.4-7.3s6.6 2.7 7.4 7.3' }]],
    info: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M12 11v5M12 8h.01' }]],
    essen: [['circle', { cx: 12, cy: 12.5, r: 5.5 }], ['path', { d: 'M3 3.5v4a1.5 1.5 0 0 0 3 0v-4M4.5 3.5V21M19.5 21V3.5c-1.6.9-2.5 2.8-2.5 5.5v3.5h2.5' }]],
    gesund: [['path', { d: 'M12 20.5s-7.5-4.4-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.2-7.5 10.2z' }], ['path', { d: 'M3.5 12.5h4l1.6-2.6 2.4 5 1.8-3.4h7.2' }]],
    training: [['path', { d: 'M2.5 9.5v5M5.5 7v10M18.5 7v10M21.5 9.5v5M5.5 12h13' }]],
    waage: [['rect', { x: 4, y: 4, width: 16, height: 16, rx: 4 }], ['path', { d: 'M8.5 9.5a5 5 0 0 1 7 0M12 9l1.2 2.4' }]],
    lauf: [['circle', { cx: 14.5, cy: 4.6, r: 1.9 }], ['path', { d: 'M6 21l3.2-4.6-1.2-3.6 3.4-4 3.4 2.6 3.2.6M11.4 8.8 8 9.6l-1.8 2.8M13.4 14.2l1.6 2.6V21' }]],
    // Startseite
    analyse: [['rect', { x: 5, y: 4.5, width: 14, height: 16, rx: 2.5 }], ['path', { d: 'M9.5 3h5v3h-5z' }], ['path', { d: 'M9 13.2l2.2 2.2 4-4.4' }]],
    login: [['path', { d: 'M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4' }], ['path', { d: 'M4 12h11M11 8l4 4-4 4' }]],
    demo: [['path', { d: 'M12 3l8 4.5v9L12 21l-8-4.5v-9z' }], ['path', { d: 'M4 7.5l8 4.5 8-4.5M12 12v9' }]],
    beispiel: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'M10 8.5l5.5 3.5-5.5 3.5z' }]],
    app: [['rect', { x: 6.5, y: 2.5, width: 11, height: 19, rx: 3 }], ['path', { d: 'M12 7v7M9 11.2l3 3 3-3M10.5 18.4h3' }]],
    vorlage: [['path', { d: 'M12 3.5l8.5 4.6-8.5 4.6-8.5-4.6z' }], ['path', { d: 'M3.5 12.4l8.5 4.6 8.5-4.6M3.5 16.4l8.5 4.6 8.5-4.6' }]],
    preis: [['path', { d: 'M20.6 13.4l-7.2 7.2a1.4 1.4 0 0 1-2 0L3 12.2V3h9.2l8.4 8.4a1.4 1.4 0 0 1 0 2z' }], ['circle', { cx: 7.5, cy: 7.5, r: 1.5 }]],
    welt: [['circle', { cx: 12, cy: 12, r: 8.5 }], ['path', { d: 'M3.5 12h17M12 3.5c2.6 2.4 3.9 5.2 3.9 8.5s-1.3 6.1-3.9 8.5c-2.6-2.4-3.9-5.2-3.9-8.5s1.3-6.1 3.9-8.5z' }]],
    gym: [['path', { d: 'M3 10.5L12 4l9 6.5' }], ['path', { d: 'M5 9.5V20h14V9.5' }], ['path', { d: 'M9.5 20v-5h5v5' }]],
    // „Mehr“ (zweiter Fächer) und „Zurück“
    mehr: [['circle', { cx: 5.5, cy: 12, r: 1.4 }], ['circle', { cx: 12, cy: 12, r: 1.4 }], ['circle', { cx: 18.5, cy: 12, r: 1.4 }]],
    zurueck: [['path', { d: 'M19 12H5.5M11 6l-6 6 6 6' }]]
  };
  var PUNKTE = [['rect', { x: 5, y: 5, width: 5.2, height: 5.2, rx: 1.7 }], ['rect', { x: 13.8, y: 5, width: 5.2, height: 5.2, rx: 1.7 }], ['rect', { x: 5, y: 13.8, width: 5.2, height: 5.2, rx: 1.7 }], ['rect', { x: 13.8, y: 13.8, width: 5.2, height: 5.2, rx: 1.7 }]];
  var KREUZ = [['path', { d: 'M6.5 6.5l11 11M17.5 6.5l-11 11' }]];
  // Ringe: wie viele Kreise darauf passen (innen 3, dann 4, außen 5). Alle Ringe haben dieselbe Mitte (die Mitte des Knopfs) und denselben Abstand zueinander.
  var PLATZ = [3, 4, 5];
  // So wenige Ringe wie möglich; die Kreise im Verhältnis der Plätze verteilt, innen nie mehr als außen (4 → 2 + 2, 5 → 2 + 3, 7 → 3 + 4, 12 → 3 + 4 + 5)
  function verteilung(n) {
    var K = 1, summe = PLATZ[0], anzahl = [], rest = n, k, j;
    while (summe < n && K < PLATZ.length) { summe += PLATZ[K]; K++; }
    for (k = 0; k < K; k++) {
      var platz = 0; for (j = k; j < K; j++) platz += PLATZ[j];
      var a = k === K - 1 ? rest : Math.min(PLATZ[k], Math.round(rest * PLATZ[k] / platz));
      anzahl.push(a); rest -= a;
    }
    return anzahl;
  }
  // Größen, die das Menü der Reihe nach probiert: Kreis in px und Schrift der Wörter. Alle Kreise sind immer gleich groß; wird es eng (schmales Handy, quer), werden alle zusammen kleiner, nie unter 44 px, Schrift nie unter 12 px.
  var GROESSEN = [[54, 13], [52, 13], [50, 12], [48, 12], [46, 12], [44, 12]];
  var LUFT = 4, RAND = 4, UNTER = 3;   // LUFT: freier Platz zwischen allem; RAND: Ring um den Kreis (aktuelle Seite, schnelle Wege); UNTER: Abstand Kreis → Wort
  // Winkel auf einem Ring: gleich große Schritte, der erste Kreis genau oben (270°, über dem Knopf), der letzte genau links (180°). Einer allein steht in der Mitte (225°).
  function winkel(n, i) { return n === 1 ? 225 : 270 - 90 * i / (n - 1); }

  function ruhig() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function el(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function bild(teile, klasse) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    if (klasse) s.setAttribute('class', klasse);
    (teile || []).forEach(function (t) { var e = document.createElementNS(NS, t[0]); Object.keys(t[1]).forEach(function (k) { e.setAttribute(k, String(t[1][k])); }); s.appendChild(e); });
    return s;
  }

  /* ---------- Farben: aus den Token der Farbwelt gemischt (oklab), Kontrast nachgerechnet ---------- */
  function rgbVon(text) {
    var t = String(text || '').trim(), m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(t);
    if (m) { var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; return [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
    m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(t);
    return m ? [+m[1], +m[2], +m[3]] : null;
  }
  function linear(c) { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  function gamma(c) { c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; return Math.max(0, Math.min(255, Math.round(c * 255))); }
  function zuLab(rgb) {
    var r = linear(rgb[0]), g = linear(rgb[1]), b = linear(rgb[2]);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
  }
  function vonLab(p) {
    var l = Math.pow(p[0] + 0.3963377774 * p[1] + 0.2158037573 * p[2], 3), m = Math.pow(p[0] - 0.1055613458 * p[1] - 0.0638541728 * p[2], 3), s = Math.pow(p[0] - 0.0894841775 * p[1] - 1.2914855480 * p[2], 3);
    return [gamma(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), gamma(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), gamma(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)];
  }
  function mische(a, b, t) { var x = zuLab(a), y = zuLab(b); return vonLab([0, 1, 2].map(function (i) { return x[i] + (y[i] - x[i]) * t; })); }
  function hell(rgb) { return 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]); }
  function kontrast(a, b) { var x = hell(a), y = hell(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function css(rgb) { return 'rgb(' + rgb.join(', ') + ')'; }
  function token() {
    var st = getComputedStyle(document.documentElement), lies = function (n) { return rgbVon(st.getPropertyValue(n)); };
    return { a: lies('--verlauf-a'), b: lies('--verlauf-b'), seite: lies('--seite'), text: lies('--text'), auf: lies('--auf-voll') };
  }
  // Farbverlauf über die Ringe: innen --verlauf-a, außen --verlauf-b (wie der Knopf, dessen Verlauf zum Fächer hin mit a beginnt). Entlang eines Rings nur ein leichtes Weiterlaufen.
  function tVon(r, w, K) { return Math.min(1, (r + 0.5 * (270 - w) / 90) / Math.max(1, K - 0.5)); }
  // t = 0 … 1. Ohne lesbare Token bleibt alles bei var(--knopf-voll) / var(--auf-voll) aus menue.css.
  function faerbe(blase, t, T) {
    if (!T.a || !T.b) { blase.style.removeProperty('--mn-farbe'); blase.style.removeProperty('--mn-auf'); blase.style.removeProperty('--mn-rand'); return; }
    var f = mische(T.a, T.b, t), wahl = [T.auf, T.text, T.seite].filter(Boolean), auf = wahl.sort(function (x, y) { return kontrast(f, y) - kontrast(f, x); })[0];
    blase.style.setProperty('--mn-farbe', css(f));
    if (auf) blase.style.setProperty('--mn-auf', css(auf));
    if (T.seite && T.text && kontrast(f, T.seite) < 3) blase.style.setProperty('--mn-rand', css(T.text)); else blase.style.removeProperty('--mn-rand');
  }
  // Die Linie eines Rings (zeigt den Viertelkreis, auch zwischen den Kreisen): Farbe des Rings; ist sie auf dem Grund kaum zu sehen (helle Welten), die Schriftfarbe, dafür blasser
  function spurBlass(t, T) { return !!(T.a && T.b && T.seite && T.text && kontrast(mische(T.a, T.b, t), T.seite) < 1.8); }
  function faerbeSpur(pfad, t, T, blass) {   // blass: gilt für alle Linien einer Welt gleich, damit die Ringe einheitlich aussehen
    if (!T.a || !T.b) { pfad.style.removeProperty('--mn-spur'); pfad.style.removeProperty('--mn-spur-deck'); return; }
    var f = mische(T.a, T.b, t);
    pfad.style.setProperty('--mn-spur', css(blass ? T.text : f));
    pfad.style.setProperty('--mn-spur-deck', blass ? '.2' : '.42');
  }

  /* ---------- Zustand ---------- */
  var nav = null, knopf = null, schleier = null, faecher = null;
  var offen = false, waehlt = false, uhr = null, plan = null, warte = null, schluessel = '', gedrueckt = null;
  var ebene = null;   // id des Eintrags, dessen zweiter Fächer gerade offen ist (z. B. „mehr“), sonst null
  var ZURUECK = { id: 'zurueck', wort: 'Zurück', name: 'Zurück zum Menü', symbol: 'zurueck', zurueck: true };

  function bauen() {
    if (nav) return;
    nav = el('nav', 'mn'); nav.id = 'menue'; nav.setAttribute('aria-label', 'Menü'); nav.setAttribute('data-kn-eigen', ''); nav.hidden = true;
    schleier = el('div', 'mn-schleier'); schleier.setAttribute('aria-hidden', 'true');
    knopf = el('button', 'mn-knopf'); knopf.type = 'button';
    knopf.setAttribute('aria-label', 'Menü'); knopf.setAttribute('aria-expanded', 'false'); knopf.setAttribute('aria-controls', 'mn-faecher');
    var grund = el('span', 'mn-knopf-grund'); grund.setAttribute('aria-hidden', 'true');
    grund.appendChild(bild(PUNKTE, 'mn-punkte')); grund.appendChild(bild(KREUZ, 'mn-kreuz'));
    knopf.appendChild(grund);
    faecher = el('div', 'mn-faecher'); faecher.id = 'mn-faecher'; faecher.hidden = true;
    nav.appendChild(schleier); nav.appendChild(knopf); nav.appendChild(faecher);
    document.body.appendChild(nav);
    knopf.addEventListener('click', function () { if (offen) zu(true); else auf(); });
    schleier.addEventListener('click', function () { zu(true); });
    schleier.addEventListener('touchmove', function (e) { e.preventDefault(); }, { passive: false });   // hinter dem offenen Menü scrollt nichts
    schleier.addEventListener('wheel', function (e) { e.preventDefault(); }, { passive: false });
    // Drücken: Kreis wird größer, beim Loslassen federt er zurück (Klassen statt :active, das ist auf dem iPhone unzuverlässig)
    nav.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      var z = e.target.closest && e.target.closest('.mn-eintrag, .mn-knopf');
      if (z) druck(z);
    });
    document.addEventListener('pointerup', los, true); document.addEventListener('pointercancel', los, true);
    nav.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') los(); });
    nav.addEventListener('keydown', function (e) { if ((e.key === ' ' || e.key === 'Enter') && e.target.closest('.mn-eintrag, .mn-knopf') && !e.repeat) druck(e.target.closest('.mn-eintrag, .mn-knopf')); });
    nav.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') los(); });
    window.addEventListener('resize', function () { if (offen) lage(); });
    window.addEventListener('dk-look', function () { if (plan) faerbenAlle(); });
    window.addEventListener('pageshow', function (e) { if (e.persisted && offen) zu(false); });
  }
  function druck(z) { los(); gedrueckt = z; z.classList.add('mn-druck'); }
  function los() { if (gedrueckt) { gedrueckt.classList.remove('mn-druck'); gedrueckt = null; } }

  // Schlüssel ohne Funktionen: Ändert sich nur „aktuell“, bleibt das Menü stehen und bekommt nur die Markierung neu
  function schluesselVon(p) { return JSON.stringify(p.gruppen.map(function (g) { return [g.name, g.art || '', g.eintraege.map(function (x) { return [x.id, x.wort, x.name, x.symbol, x.href || '']; })]; })); }

  function setze(p) {
    bauen();
    if (p && (!p.gruppen || !p.gruppen.some(function (g) { return g.eintraege && g.eintraege.length; }))) p = null;
    if (offen || uhr) { warte = { p: p }; return; }   // erst, wenn das Menü zu ist (sonst springt es unter dem Finger)
    anwenden(p);
  }
  function anwenden(p) {
    warte = null;
    if (!p) { plan = null; schluessel = ''; nav.hidden = true; faecher.textContent = ''; return; }
    var s = schluesselVon(p);
    plan = p;
    if (s !== schluessel) { schluessel = s; aufbauen(p); }
    else markieren(p);
    nav.hidden = false;
  }
  function aufbauen(p) {
    faecher.textContent = '';
    var nr = 0, T = token(), punkte = [];
    var spuren = document.createElementNS(NS, 'svg');   // die Ringe als feine Linien hinter den Kreisen (Lage und Größe setzt lage())
    spuren.setAttribute('class', 'mn-spuren'); spuren.setAttribute('aria-hidden', 'true'); spuren.setAttribute('focusable', 'false');
    faecher.appendChild(spuren);
    // Alle Einträge der Reihe nach auf die Ringe: innen beginnend, auf jedem Ring von oben (270°) nach links (180°)
    var alle = [];
    p.gruppen.forEach(function (g, gi) { (g.eintraege || []).filter(Boolean).forEach(function (x) { alle.push({ x: x, g: gi }); }); });
    var anzahl = verteilung(alle.length), ring = 0, platz = 0;
    alle.forEach(function (a) {
      if (platz >= anzahl[ring] && ring < anzahl.length - 1) { ring++; platz = 0; }
      a.r = ring; a.w = winkel(anzahl[ring], platz); platz++;
    });
    p.gruppen.forEach(function (g, gi) {
      var teil = alle.filter(function (a) { return a.g === gi; });
      if (!teil.length) return;
      var ul = el('ul', 'mn-gruppe' + (g.art ? ' mn-' + g.art : '')); ul.setAttribute('role', 'list'); ul.setAttribute('aria-label', g.name);
      verteile(teil);
      function verteile(teil) {
        teil.forEach(function (a) {
          var x = a.x, r = a.r, w = a.w;
          var li = el('li', 'mn-punkt'), b = x.href ? el('a', 'mn-eintrag') : el('button', 'mn-eintrag');
          if (x.href) b.href = x.href; else b.type = 'button';
          b.setAttribute('aria-label', x.name || x.wort);
          if (x.aktuell) b.setAttribute('aria-current', x.aktuell === true ? 'page' : String(x.aktuell));   // „true“: die aktuelle Seite liegt in diesem Eintrag (Mehr)
          b.dataset.ziel = x.id;
          var blase = el('span', 'mn-blase'); blase.appendChild(bild(SYMBOLE[x.symbol] || SYMBOLE.info));
          var wort = el('span', 'mn-wort', x.wort);
          b.appendChild(blase); b.appendChild(wort);
          b.addEventListener('click', function (e) { waehle(e, x); });
          li.appendChild(b); ul.appendChild(li);
          li.style.setProperty('--i', String(nr++));
          punkte.push({ li: li, blase: blase, wort: wort, r: r, w: w, i: nr - 1 });
        });
      }
      faecher.appendChild(ul);
    });
    // Ein Ring = eine Linie, sie erscheint mit dem ersten Kreis ihres Rings
    var K = punkte.reduce(function (m, q) { return Math.max(m, q.r + 1); }, 0), linien = [];
    for (var k = 0; k < K; k++) {
      var erster = punkte.filter(function (q) { return q.r === k; })[0];
      if (!erster) continue;
      var pfad = document.createElementNS(NS, 'path');
      pfad.setAttribute('class', 'mn-spur'); pfad.style.setProperty('--i', String(erster.i));
      spuren.appendChild(pfad); linien.push({ pfad: pfad, r: k });
    }
    faecher.mnPunkte = punkte; faecher.mnLinien = linien; faecher.mnRinge = K; faecher.mnSpuren = spuren;
    faerbenAlle(T);
    nav.style.setProperty('--n', String(nr));
  }
  function markieren(p) {
    var aktuell = {};
    p.gruppen.forEach(function (g) { (g.eintraege || []).forEach(function (x) { if (x && x.aktuell) aktuell[x.id] = x.aktuell === true ? 'page' : String(x.aktuell); }); });
    [].forEach.call(faecher.querySelectorAll('.mn-eintrag'), function (b) { if (aktuell[b.dataset.ziel]) b.setAttribute('aria-current', aktuell[b.dataset.ziel]); else b.removeAttribute('aria-current'); });
    // Die Aktionen selbst (tun) können sich ändern, ohne dass sich der Schlüssel ändert: immer die neuesten nehmen
  }
  function faerbenAlle(T) {
    T = T || token(); var K = faecher.mnRinge || 1;
    (faecher.mnPunkte || []).forEach(function (q) { faerbe(q.blase, tVon(q.r, q.w, K), T); });
    var linien = faecher.mnLinien || [], blass = linien.some(function (l) { return spurBlass(tVon(l.r, 247.5, K), T); });
    linien.forEach(function (l) { faerbeSpur(l.pfad, tVon(l.r, 247.5, K), T, blass); });
  }
  function eintragVon(id) {   // neueste Fassung eines Eintrags, auch aus einem zweiten Fächer
    var f = null;
    (function such(gruppen) { (gruppen || []).forEach(function (g) { (g.eintraege || []).forEach(function (x) { if (!x || f) return; if (x.id === id) f = x; else if (x.unter) such(x.unter.gruppen); }); }); })(plan ? plan.gruppen : []);
    return f;
  }
  // Zweiter Fächer („Mehr“): die Kreise des ersten verschwinden, die neuen kommen wie beim Öffnen nacheinander aus dem Knopf. Fokus auf „Zurück“ bzw. zurück auf „Mehr“.
  function wechsle(p, fokusId) {
    faecher.classList.add('mn-neu');
    aufbauen(p); lage();
    void faecher.offsetWidth;
    faecher.classList.remove('mn-neu');
    var ziel = (fokusId && faecher.querySelector('.mn-eintrag[data-ziel="' + fokusId + '"]')) || eintraege()[0];
    if (ziel) { try { ziel.focus({ preventScroll: true }); } catch (e) { /* nichts */ } }
  }
  function unterAuf(x) { if (!x || !x.unter) return; ebene = x.id; wechsle({ gruppen: [{ name: 'Zurück', art: 'zurueck', eintraege: [ZURUECK] }].concat(x.unter.gruppen) }); }
  function unterZu() { var id = ebene; ebene = null; if (plan) wechsle(plan, id); }
  // Nach dem Schließen (oder beim Öffnen) steht wieder das Hauptmenü bereit
  function hauptBereit() { if (ebene) { ebene = null; schluessel = ''; if (!warte) warte = { p: plan }; } }

  /* Lage der Kreise. Ring k hat den Halbmesser r0 + k·d um die Mitte des Knopfs, d ist für alle Ringe gleich.
   * Gerechnet wird mit den echten Breiten der Wörter: der kleinste Fächer, in dem sich kein Kreis, kein Wort und der Knopf näher als LUFT kommen
   * (Kreise mit ihrem Ring, Wörter als Rechteck direkt unter dem Kreis). Passt er nicht ins Bild, kommt die nächste kleinere Größe dran. */
  function frei(P, r0, d, g, H, kh) {
    var i, j, a, b, rad = g / 2 + RAND, n = P.length;
    for (i = 0; i < n; i++) { a = P[i]; var R = r0 + a.r * d; a.x = a.cos * R; a.y = a.sin * R; a.l = a.x - a.b / 2; a.o = a.y + g / 2 + UNTER; a.re = a.x + a.b / 2; a.u = a.o + H; }
    function kreisWort(c, cr, q) { var dx = Math.max(q.l - c.x, 0, c.x - q.re), dy = Math.max(q.o - c.y, 0, c.y - q.u); return dx * dx + dy * dy >= (cr + LUFT) * (cr + LUFT); }
    for (i = 0; i < n; i++) {
      a = P[i];
      if (a.x * a.x + a.y * a.y < (kh + rad + LUFT) * (kh + rad + LUFT)) return false;
      if (!kreisWort({ x: 0, y: 0 }, kh, a)) return false;
      for (j = 0; j < n; j++) {
        if (i === j) continue;
        b = P[j];
        if (j > i) {
          var dx = a.x - b.x, dy = a.y - b.y;
          if (dx * dx + dy * dy < (2 * rad + LUFT) * (2 * rad + LUFT)) return false;
          if (!(a.re + LUFT <= b.l || b.re + LUFT <= a.l || a.u + LUFT <= b.o || b.u + LUFT <= a.o)) return false;
        }
        if (!kreisWort(a, rad, b)) return false;
      }
    }
    return true;
  }
  function kleinster(P, K, g, H, kh) {
    var best = null, d, r0, rVon = Math.ceil(kh + g / 2 + RAND + LUFT), dVon = K > 1 ? Math.ceil(g + 2 * RAND + LUFT) : 0;
    for (d = dVon; d <= (K > 1 ? 220 : 0); d++) {
      if (best && rVon + (K - 1) * d >= best.R) break;
      for (r0 = rVon; r0 <= 300; r0++) {
        if (best && r0 + (K - 1) * d >= best.R) break;
        if (frei(P, r0, d, g, H, kh)) { best = { r0: r0, d: d, R: r0 + (K - 1) * d }; break; }
      }
    }
    return best;
  }
  function lage() {
    var r = knopf.getBoundingClientRect(), ax = r.left + r.width / 2, ay = r.top + r.height / 2, kh = r.width / 2 + 2, punkte = faecher.mnPunkte || [];
    var K = faecher.mnRinge || 1, vw = document.documentElement.clientWidth || window.innerWidth, vh = window.innerHeight, gewaehlt = null, breiten = {};
    for (var n = 0; n < GROESSEN.length; n++) {
      var g = GROESSEN[n][0], schrift = GROESSEN[n][1];
      nav.style.setProperty('--mn-schrift', schrift + 'px');
      if (!breiten[schrift]) breiten[schrift] = punkte.map(function (q) { return { b: Math.ceil(q.wort.offsetWidth), h: Math.ceil(q.wort.offsetHeight) }; });   // offsetWidth: ohne transform gemessen
      var B = breiten[schrift], H = B.reduce(function (m, x) { return Math.max(m, x.h); }, 16);
      var P = punkte.map(function (q, i) { var w = q.w * Math.PI / 180; return { r: q.r, cos: Math.cos(w), sin: Math.sin(w), b: B[i].b }; });
      var L = kleinster(P, K, g, H, kh);
      if (!L) continue;
      frei(P, L.r0, L.d, g, H, kh);   // legt x/y für die gewählten Ringe fest
      var passt = P.every(function (q) {
        var halb = Math.max(g / 2, q.b / 2);
        return ax + q.x - halb >= 6 && ax + q.x + halb <= vw - 2 && ay + q.y - g / 2 >= 8 && ay + q.u <= vh - 2;
      });
      gewaehlt = { g: g, schrift: schrift, L: L, P: P };
      if (passt) break;
    }
    if (!gewaehlt) return;
    nav.style.setProperty('--mn-schrift', gewaehlt.schrift + 'px');
    nav.style.setProperty('--mn-g', gewaehlt.g + 'px');
    nav.style.setProperty('--mn-ax', Math.round(ax) + 'px'); nav.style.setProperty('--mn-ay', Math.round(ay) + 'px');
    punkte.forEach(function (q, i) {
      q.li.style.setProperty('--x', gewaehlt.P[i].x.toFixed(1) + 'px');
      q.li.style.setProperty('--y', gewaehlt.P[i].y.toFixed(1) + 'px');
    });
    // Linien der Ringe: Viertelkreis von links (180°) nach oben (270°) durch die Mitten der Kreise
    var sp = faecher.mnSpuren, S = Math.ceil(gewaehlt.L.R + 4);
    if (sp) {
      sp.setAttribute('viewBox', -S + ' ' + -S + ' ' + (S + 4) + ' ' + (S + 4));
      sp.setAttribute('width', String(S + 4)); sp.setAttribute('height', String(S + 4));
      sp.style.left = -S + 'px'; sp.style.top = -S + 'px';
      (faecher.mnLinien || []).forEach(function (l) {
        var R = (gewaehlt.L.r0 + l.r * gewaehlt.L.d).toFixed(1);
        l.pfad.setAttribute('d', 'M ' + -R + ' 0 A ' + R + ' ' + R + ' 0 0 1 0 ' + -R);
      });
    }
    faecher.mnLage = { g: gewaehlt.g, schrift: gewaehlt.schrift, r0: gewaehlt.L.r0, d: gewaehlt.L.d, ringe: K };
  }

  var wache = null;
  function eintraege() { return [].slice.call(faecher.querySelectorAll('.mn-eintrag')); }
  function auf() {
    if (offen) return;
    clearTimeout(uhr); uhr = null;
    hauptBereit();
    if (warte) anwenden(warte.p);   // ein Inhalt wartete noch aufs Zuklappen (z. B. Seite war beschäftigt): erst den neuen nehmen, nie den alten zeigen
    if (!plan) return;
    offen = true;
    // Zurück-Taste auf Android schließt das Menü statt der Seite (25.12.2026). Ohne CloseWatcher (iPhone) bleibt alles wie bisher.
    try { if (window.CloseWatcher) { wache = new window.CloseWatcher(); wache.onclose = function () { wache = null; zu(true); }; } } catch (e) { wache = null; }
    faecher.hidden = false; faecher.removeAttribute('inert');
    lage();
    void faecher.offsetWidth;   // erst die Startlage zeichnen, dann auffächern
    nav.classList.add('mn-offen', 'mn-sperre');
    knopf.setAttribute('aria-expanded', 'true');
    document.addEventListener('keydown', taste, true);
    var erst = eintraege()[0];
    if (erst) { try { erst.focus({ preventScroll: true }); } catch (e) { /* nichts */ } }
  }
  // fokus: zurück auf den Knopf (Escape, Tipp daneben, Knopf). Nach einer Auswahl setzt die neue Seite den Fokus selbst.
  function zu(fokus) {
    if (!offen) return;
    offen = false; waehlt = false;
    if (wache) { var w = wache; wache = null; w.destroy(); }
    nav.classList.remove('mn-offen');
    knopf.setAttribute('aria-expanded', 'false');
    faecher.setAttribute('inert', '');
    document.removeEventListener('keydown', taste, true);
    if (fokus) { try { knopf.focus({ preventScroll: true }); } catch (e) { /* nichts */ } }
    uhr = setTimeout(function () {
      uhr = null;
      if (offen) return;
      faecher.hidden = true; nav.classList.remove('mn-sperre');
      hauptBereit();
      if (warte) anwenden(warte.p);
    }, ruhig() ? 140 : 260);
  }
  function waehle(e, x) {
    if (!offen || waehlt) { e.preventDefault(); return; }
    if (x.zurueck || x.unter) {   // Mehr bzw. Zurück: das Menü bleibt offen, nur der Fächer wechselt (erst federt der Kreis sichtbar zurück)
      e.preventDefault(); waehlt = true;
      setTimeout(function () { waehlt = false; if (!offen) return; if (x.zurueck) unterZu(); else unterAuf(eintragVon(x.id) || x); }, ruhig() ? 0 : 150);
      return;
    }
    var neu = eintragVon(x.id) || x;   // neueste Fassung der Aktion
    if (neu.href) { zu(false); return; }   // Link: der Browser geht zur Seite; das Menü ist zu, falls man mit „Zurück“ wiederkommt
    e.preventDefault(); waehlt = true;   // das Klicken zum Fühlen spielt gefuehl.js bei jedem Knopf von selbst
    // Erst federt der Kreis sichtbar zurück, dann klappt das Menü zu und der Bereich wechselt
    setTimeout(function () {
      try { knopf.focus({ preventScroll: true }); } catch (z) { /* nichts */ }   // ein Blatt, das sich jetzt öffnet, gibt den Fokus später hierher zurück
      zu(false);
      if (typeof neu.tun === 'function') neu.tun();
    }, ruhig() ? 0 : 150);
  }
  function taste(e) {
    if (!offen) return;
    var liste = eintraege(), alle = [knopf].concat(liste), i = alle.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (ebene) unterZu(); else zu(true); return; }
    if (e.key === 'Tab') {   // der Fokus bleibt im offenen Menü
      e.preventDefault();
      var n = (i < 0 ? 0 : i + (e.shiftKey ? -1 : 1) + alle.length) % alle.length;
      alle[n].focus();
      return;
    }
    if (/^Arrow(Up|Down|Left|Right)$/.test(e.key) || e.key === 'Home' || e.key === 'End') {
      if (!liste.length) return;
      e.preventDefault();
      var j = liste.indexOf(document.activeElement);
      if (e.key === 'Home') j = 0; else if (e.key === 'End') j = liste.length - 1;
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') j = j < 0 ? 0 : (j + 1) % liste.length;
      else j = j < 0 ? liste.length - 1 : (j - 1 + liste.length) % liste.length;
      liste[j].focus();
    }
  }

  window.DKMenue = {
    setze: setze,
    zu: function () { zu(false); },
    offen: function () { return offen; },
    ebene: function () { return ebene; },
    knopf: function () { return nav && !nav.hidden ? knopf : null; }
  };
})();
