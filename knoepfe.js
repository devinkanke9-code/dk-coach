/* DK Coach — Knöpfe mit Rückmeldung (08.12.2026, Devins Auftrag „elf Button-Interaktionen“).
 * Kein Modul: index.html lädt die Datei mit defer vor app.js, analyse/ lädt sie im Kopf. Alles hängt an window.DKKnopf.
 * Regeln: Jeder Effekt zeigt das echte Ergebnis der echten Aktion (Rückgabewert oder Promise), nichts wird nur gespielt.
 * Kein HTML-Text in die Seite: Symbole entstehen Stück für Stück als SVG-Elemente (Sicherheitsprüfung).
 * „Bewegung reduzieren“: Bewegung fällt weg, Wörter, Symbole und Zustände bleiben. Die Zeiten stehen in knoepfe.css. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', nr = 0;
  function ruhig() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function el(tag, klasse, text) { var e = document.createElement(tag); if (klasse) e.className = klasse; if (text != null) e.textContent = text; return e; }
  function bild(teile, klasse) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    if (klasse) s.setAttribute('class', klasse);
    teile.forEach(function (t) { var e = document.createElementNS(NS, t[0]); Object.keys(t[1]).forEach(function (k) { e.setAttribute(k, String(t[1][k])); }); s.appendChild(e); });
    return s;
  }
  function warte(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // Unsichtbare Ansage-Fläche für Vorleseprogramme (dieselbe wie in app.js)
  function ansage(t) {
    var a = document.getElementById('ansage');
    if (!a) {
      a = el('div'); a.id = 'ansage'; a.setAttribute('aria-live', 'polite');
      a.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';
      document.body.appendChild(a);
    }
    a.textContent = ''; setTimeout(function () { a.textContent = t; }, 60);
    setTimeout(function () { if (a.textContent === t) a.textContent = ''; }, 8000);
  }
  // Ganz kurze Rückmeldung zum Fühlen. gefuehl.js achtet selbst auf die Schalter „Töne“ und „Vibration“; ohne gefuehl.js (Analyse-Seite) bleibt es still.
  function tick(name) { try { var G = window.DKGefuehl; if (G && G.spiel) G.spiel(name || 'klick'); } catch (e) { /* nichts */ } }
  function neuStart(e, klasse, ms) { e.classList.remove(klasse); void e.offsetWidth; e.classList.add(klasse); setTimeout(function () { e.classList.remove(klasse); }, ms); }
  var HAKEN = [['path', { d: 'M5 12.6l4.6 4.6L19 7.6', pathLength: '1' }]];

  /* 1 · Speichern → Ladekreis → Häkchen.
   * arbeit() liefert wahr/falsch oder ein Promise darauf. Solange es läuft, nimmt der Knopf keinen zweiten Tipp an.
   * Erfolg: Haken, danach opt.danach(). Fehler: der Knopf steht wieder wie vorher, opt.fehler() erklärt. */
  function speichern(knopf, arbeit, opt) {
    opt = opt || {};
    if (knopf.dataset.kn) return Promise.resolve(null);
    // Größe aus dem Layout (offsetWidth), nicht aus dem Bild: Beim Antippen ist der Knopf kurz kleiner gezeichnet, das darf nicht als feste Größe hängen bleiben
    var alt = knopf.textContent, r = { width: knopf.offsetWidth, height: knopf.offsetHeight }, t0 = Date.now(), lauf;
    knopf.classList.remove('kn-auf'); knopf.classList.add('kn-knopf');
    knopf.style.minWidth = Math.ceil(r.width) + 'px'; knopf.style.minHeight = Math.ceil(r.height) + 'px';
    knopf.style.setProperty('--kn-x', Math.max(0, (r.width - r.height) / 2).toFixed(1) + 'px');
    knopf.dataset.kn = 'laedt'; knopf.setAttribute('aria-busy', 'true');
    var wort = el('span', 'kn-wort', opt.laedt || 'Wird gespeichert …'), rad = el('span', 'kn-rad');
    rad.setAttribute('aria-hidden', 'true');
    knopf.textContent = ''; knopf.appendChild(wort); knopf.appendChild(rad);
    ansage(opt.laedt || 'Wird gespeichert');
    function zurueck(text) {
      delete knopf.dataset.kn; knopf.removeAttribute('aria-busy'); knopf.textContent = text;
      if (!ruhig()) neuStart(knopf, 'kn-auf', 240);
      setTimeout(function () { if (!knopf.dataset.kn) { knopf.style.minWidth = ''; knopf.style.minHeight = ''; } }, 260);
    }
    try { lauf = Promise.resolve(arbeit()); } catch (e) { lauf = Promise.resolve(false); }
    return lauf.then(function (x) { return !!x; }, function () { return false; }).then(function (ok) {
      return warte(Math.max(0, (opt.mindest == null ? 450 : opt.mindest) - (Date.now() - t0))).then(function () {
        if (!ok) { zurueck(opt.nochmal || alt); if (opt.fehler) opt.fehler(); return false; }
        knopf.dataset.kn = 'gut'; rad.remove(); knopf.appendChild(bild(HAKEN, 'kn-haken'));
        wort.textContent = opt.gut || 'Gespeichert'; ansage(opt.gut || 'Gespeichert');
        return warte(opt.zeigen == null ? 850 : opt.zeigen).then(function () {
          if (knopf.isConnected) zurueck(opt.endtext || alt);
          if (opt.danach) opt.danach();
          return true;
        });
      });
    });
  }

  /* 2 · Gedrückt halten → Fläche füllt sich von links → erst die volle Füllung löst aus.
   * Früh loslassen oder wegziehen: Füllung läuft zurück, nichts passiert. Leertaste oder Enter gedrückt halten zählt genauso.
   * Wer ohne Finger und ohne Taste auslöst (Vorleseprogramm, Sprachsteuerung), bestätigt in zwei Schritten. */
  function halten(knopf, opt) {
    var dauer = opt.dauer || 900, uhr = null, laeuft = false, fertig = false, zeiger = 0, start = 0, scharf = 0;
    knopf.classList.add('kn-halten'); knopf.setAttribute('data-kn-eigen', '');
    knopf.style.setProperty('--kn-dauer', dauer + 'ms');
    var fuell = el('span', 'kn-fuell'), wort = el('span', 'kn-wort', opt.text);
    fuell.setAttribute('aria-hidden', 'true');
    knopf.textContent = ''; knopf.appendChild(fuell); knopf.appendChild(wort);
    function los() { if (fertig || laeuft) return; laeuft = true; start = Date.now(); scharf = 0; wort.textContent = opt.text; knopf.classList.add('kn-fuellt'); uhr = setTimeout(voll, dauer); }
    function ab(kurzZeigen) {
      if (!laeuft) return;
      laeuft = false; clearTimeout(uhr); knopf.classList.remove('kn-fuellt');
      if (kurzZeigen && Date.now() - start < 350) {   // nur angetippt: sagen, wie es geht
        wort.textContent = opt.kurz || 'Länger gedrückt halten'; ansage(opt.text);
        setTimeout(function () { if (!fertig && !laeuft && !scharf) wort.textContent = opt.text; }, 1800);
      }
    }
    function voll() {
      if (fertig) return;
      laeuft = false; fertig = true; clearTimeout(uhr);
      knopf.classList.remove('kn-fuellt'); knopf.classList.add('kn-voll'); knopf.dataset.kn = 'voll';
      if (opt.fertigText) { wort.textContent = opt.fertigText; ansage(opt.fertigText); }
      tick('klick');
      opt.fertig();
    }
    knopf.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || e.isPrimary === false) return;
      zeiger = Date.now();
      try { knopf.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
      los();
    });
    knopf.addEventListener('pointermove', function (e) {
      if (!laeuft) return;
      var r = knopf.getBoundingClientRect(), s = 16;
      if (e.clientX < r.left - s || e.clientX > r.right + s || e.clientY < r.top - s || e.clientY > r.bottom + s) ab(false);
    });
    knopf.addEventListener('pointerup', function () { ab(true); });
    knopf.addEventListener('pointercancel', function () { ab(false); });
    knopf.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    knopf.addEventListener('keydown', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'Spacebar') return;
      e.preventDefault(); zeiger = Date.now();
      if (!e.repeat) los();
    });
    knopf.addEventListener('keyup', function (e) {
      if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'Spacebar') return;
      e.preventDefault(); zeiger = Date.now(); ab(true);
    });
    knopf.addEventListener('blur', function () { ab(false); });
    knopf.addEventListener('click', function () {
      if (fertig || Date.now() - zeiger < 1500) return;   // Finger, Maus und Taste: dort zählt nur das Halten
      if (scharf && Date.now() - scharf < 6000) { voll(); return; }
      scharf = Date.now(); wort.textContent = opt.frage || 'Wirklich? Nochmal bestätigen'; ansage(opt.frage || 'Wirklich? Nochmal bestätigen');
      setTimeout(function () { if (!fertig && scharf && Date.now() - scharf >= 6000) { scharf = 0; wort.textContent = opt.text; } }, 6100);
    });
    return knopf;
  }

  /* 3 · Schieben zum Bestätigen. Der Griff folgt dem Finger, die Spur füllt sich. Vor dem Ende losgelassen: gleitet zurück.
   * Am rechten Ende rastet er ein und opt.fertig() läuft genau einmal. Liefert fertig() false, steht der Schieber wieder am Anfang.
   * Tippen, Enter oder Leertaste: erst „Nochmal tippen“, der zweite Tipp löst aus. */
  function schieber(opt) {
    var w = el('div', 'kn-schieber' + (opt.klasse ? ' ' + opt.klasse : ''));
    w.setAttribute('data-kn-eigen', ''); w.setAttribute('role', 'group'); w.setAttribute('aria-label', opt.name);
    var fuell = el('span', 'kn-s-fuell'), wort = el('span', 'kn-s-wort', opt.text), griff = el('button', 'kn-griff');
    fuell.setAttribute('aria-hidden', 'true'); wort.setAttribute('aria-hidden', 'true');
    griff.type = 'button'; griff.setAttribute('aria-label', opt.name + '. Nach rechts schieben oder zweimal antippen.');
    var pfeil = bild([['path', { d: 'M9.5 6l6 6-6 6' }]], 'kn-pfeil'), ok = bild(HAKEN, 'kn-haken');
    griff.appendChild(pfeil); griff.appendChild(ok);
    w.appendChild(fuell); w.appendChild(wort); w.appendChild(griff);
    var x = 0, max = 0, zug = null, letzter = { zeit: 0, weg: 0 }, fertig = false, scharf = 0;
    function masse() { var st = getComputedStyle(w); max = Math.max(0, w.clientWidth - griff.offsetWidth - (parseFloat(st.paddingLeft) || 0) - (parseFloat(st.paddingRight) || 0)); }
    function setze(px, weich) {
      x = Math.max(0, Math.min(max, px));
      w.classList.toggle('kn-gleitet', !!weich && !ruhig());
      w.style.setProperty('--kn-sx', x.toFixed(1) + 'px');
      w.style.setProperty('--kn-sp', max ? (x / max).toFixed(3) : '0');
    }
    function anfang() { fertig = false; scharf = 0; w.classList.remove('kn-fertig', 'kn-scharf'); delete w.dataset.kn; wort.textContent = opt.text; setze(0, true); }
    function ausloesen() {
      if (fertig) return;
      fertig = true; masse(); setze(max, true); w.classList.remove('kn-scharf'); w.classList.add('kn-fertig'); w.dataset.kn = 'fertig';
      wort.textContent = opt.fertigText || ''; ansage(opt.fertigText || opt.name);
      setTimeout(function () { if (opt.fertig() === false) anfang(); }, ruhig() ? 0 : 200);
    }
    w.addEventListener('pointerdown', function (e) { e.stopPropagation(); });   // das Blatt darunter zieht nicht mit
    griff.addEventListener('pointerdown', function (e) {
      if (fertig || e.button > 0 || e.isPrimary === false) return;
      masse(); zug = { id: e.pointerId, x0: e.clientX, start: x, weg: 0 };
      w.classList.remove('kn-gleitet'); w.classList.add('kn-zieht');
      try { griff.setPointerCapture(e.pointerId); } catch (z) { /* egal */ }
    });
    griff.addEventListener('pointermove', function (e) {
      if (!zug || e.pointerId !== zug.id) return;
      var dx = e.clientX - zug.x0; zug.weg = Math.max(zug.weg, Math.abs(dx));
      setze(zug.start + dx, false);
    });
    function ende(abbruch) {
      if (!zug) return;
      letzter = { zeit: Date.now(), weg: zug.weg }; zug = null; w.classList.remove('kn-zieht');
      if (!abbruch && max > 0 && x >= max * 0.92) { ausloesen(); return; }
      setze(0, true);
    }
    griff.addEventListener('pointerup', function () { ende(false); });
    griff.addEventListener('pointercancel', function () { ende(true); });
    w.addEventListener('click', function () {
      if (fertig) return;
      if (Date.now() - letzter.zeit < 400 && letzter.weg >= 6) return;   // das war ein Ziehen, kein Tipp
      if (scharf && Date.now() - scharf < 5000) { ausloesen(); return; }
      scharf = Date.now(); w.classList.add('kn-scharf'); wort.textContent = opt.nochmal || 'Nochmal tippen'; ansage(opt.nochmal || 'Nochmal tippen');
      setTimeout(function () { if (!fertig && scharf && Date.now() - scharf >= 5000) { scharf = 0; w.classList.remove('kn-scharf'); wort.textContent = opt.text; } }, 5100);
    });
    return w;
  }

  /* 4 · Kurzes Schütteln bei ungültiger Eingabe: nur das betroffene Feld, der Grund steht direkt darunter, der Wert bleibt.
   * feld: Eingabefeld oder Gruppe; opt.nach: Element, unter dem der Grund stehen soll (sonst das Feld selbst). */
  function schuettel(feld, text, opt) {
    opt = opt || {};
    var anker = opt.nach || feld, g = anker.nextElementSibling;
    if (!g || !g.classList.contains('kn-grund')) {
      g = el('p', 'kn-grund'); g.id = 'kn-grund-' + (++nr); g.setAttribute('role', 'alert');
      anker.parentNode.insertBefore(g, anker.nextSibling);
    }
    g.textContent = text;
    if (feld.matches('input, textarea, select')) {
      feld.setAttribute('aria-invalid', 'true');
      var d = (feld.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      if (d.indexOf(g.id) < 0) { d.push(g.id); feld.setAttribute('aria-describedby', d.join(' ')); }
    }
    if (!feld.knHoert) { feld.knHoert = true; feld.addEventListener(feld.matches('input, textarea, select') ? 'input' : 'change', function () { grundWeg(feld, anker); }); }   // Gruppe: die erste Auswahl nimmt den Grund weg
    if (!ruhig()) neuStart(feld, 'kn-wackelt', 340);
    if (opt.fokus !== false) {
      try { feld.focus({ preventScroll: true }); } catch (e) { /* nichts */ }
      try { var r = anker.getBoundingClientRect(); if (r.top < 70 || r.bottom > window.innerHeight - 90) anker.scrollIntoView({ block: 'center' }); } catch (e) { /* nichts */ }
    }
    return g;
  }
  function grundWeg(feld, anker) {
    var g = (anker || feld).nextElementSibling;
    if (!g || !g.classList.contains('kn-grund')) return;
    feld.removeAttribute('aria-invalid');
    var d = (feld.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (i) { return i && i !== g.id; });
    if (d.length) feld.setAttribute('aria-describedby', d.join(' ')); else feld.removeAttribute('aria-describedby');
    g.remove();
  }

  /* 5 · Herz mit Pop. opt.wechsel(neu) speichert und liefert false, wenn das nicht ging (dann bleibt das Herz, wie es war).
   * Herzen mit demselben opt.schluessel (Liste und Detail) zeigen immer dasselbe. opt.text = [aus, an] zeigt ein Wort neben dem Herz. */
  var HERZ = 'M12 20.2l-1.3-1.2C6.2 15 3.5 12.5 3.5 9.4 3.5 6.9 5.4 5 7.9 5c1.4 0 2.7.6 3.6 1.7l.5.6.5-.6C13.4 5.6 14.7 5 16.1 5c2.5 0 4.4 1.9 4.4 4.4 0 3.1-2.7 5.6-7.2 9.6z';
  function herz(opt) {
    var b = el('button', 'kn-herz' + (opt.text ? ' kn-herz-wort' : '')), an = !!opt.an, wort = opt.text ? el('span', 'kn-wort') : null;
    b.type = 'button'; b.setAttribute('data-kn-eigen', ''); b.setAttribute('aria-label', 'Liebling: ' + opt.name);
    if (opt.schluessel) b.setAttribute('data-herz', opt.schluessel);
    b.appendChild(bild([['path', { d: HERZ }]]));
    if (wort) b.appendChild(wort);
    function zeig() { b.setAttribute('aria-pressed', String(an)); if (wort) wort.textContent = opt.text[an ? 1 : 0]; }
    b.knSetze = function (neu) { an = !!neu; zeig(); };
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var neu = !an;
      if (opt.wechsel(neu) === false) return;
      an = neu; zeig();
      if (opt.schluessel) herzAlle(opt.schluessel, an, b);
      if (!ruhig()) neuStart(b, 'kn-pop', 280);
      if (an) tick('haken');
    });
    zeig();
    return b;
  }
  function herzAlle(schluessel, an, ausser) {
    [].forEach.call(document.querySelectorAll('.kn-herz[data-herz]'), function (b) { if (b !== ausser && b.getAttribute('data-herz') === schluessel && b.knSetze) b.knSetze(an); });
  }

  /* 6 · Das angetippte Vorschaubild wächst in die Bildfläche der nächsten Ansicht, danach erscheint deren Inhalt.
   * von: das kleine Bild in der Liste; ziel: die Bildfläche; blatt: die neue Ansicht. Dasselbe Bild liegt als Poster über der Bildfläche,
   * bis fertig() gerufen wird (3D-Figur da oder Ladefehler). So unterbricht ein ladendes Modell den Übergang nicht. */
  function wachse(von, ziel, blatt) {
    if (!von || !ziel || !blatt || !von.getBoundingClientRect) return null;
    var a = von.getBoundingClientRect(), quelle = von.currentSrc || von.src;
    if (!quelle || a.width < 8 || a.bottom < 0 || a.top > window.innerHeight) return null;
    var poster = el('div', 'kn-poster'), pb = el('img'); pb.src = quelle; pb.alt = '';
    poster.setAttribute('aria-hidden', 'true'); poster.appendChild(pb); ziel.appendChild(poster);
    var t0 = Date.now();
    var raus = function () {   // frühestens, wenn das fliegende Bild gelandet und das Blatt da ist
      setTimeout(function () { if (!poster.isConnected) return; poster.classList.add('kn-weg'); setTimeout(function () { poster.remove(); }, 280); }, ruhig() ? 0 : Math.max(0, 120 - (Date.now() - t0)));
    };
    var gleich = function (f) { f(); };
    if (ruhig()) return { fertig: raus, dann: gleich };
    // Endlage der Bildfläche messen: das Blatt kurz ohne Verschiebung, dann unsichtbar an seinem Platz
    blatt.classList.add('kn-wachs');
    var z = ziel.getBoundingClientRect(), seite = Math.min(z.width, z.height), zx = z.left + (z.width - seite) / 2, zy = z.top + (z.height - seite) / 2;
    if (seite < 40) { blatt.classList.remove('kn-wachs'); return { fertig: raus, dann: gleich }; }
    var flug = el('img', 'kn-flug'), s = a.width / seite, rund = parseFloat(getComputedStyle(von).borderRadius) || parseFloat(getComputedStyle(von.parentNode).borderRadius) || 0;
    flug.src = quelle; flug.alt = ''; flug.setAttribute('aria-hidden', 'true');
    flug.style.left = zx + 'px'; flug.style.top = zy + 'px'; flug.style.width = seite + 'px'; flug.style.height = seite + 'px';
    flug.style.transform = 'translate(' + (a.left - zx).toFixed(1) + 'px,' + (a.top - zy).toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
    flug.style.borderRadius = (rund / s).toFixed(1) + 'px';
    document.body.appendChild(flug);
    void flug.offsetWidth;
    // Start erst im übernächsten Bild: Das erste Bild baut das Blatt auf und dauert länger. So liegt das Bild in der Zeit ruhig auf der Karte, der Flug selbst läuft danach gleichmäßig.
    var los = false, nachFlug = [], start = function () {
      if (los) return;
      los = true; t0 = Date.now();
      flug.classList.add('kn-fliegt'); flug.style.transform = 'none'; flug.style.borderRadius = '0px';
      setTimeout(function () { blatt.classList.add('kn-da'); }, 210);
      // Gelandet ist das Bild, wenn der Übergang wirklich zu Ende ist. Beim ersten Öffnen startet er manchmal später, eine feste Zeit würde ihn dann abschneiden.
      flug.addEventListener('transitionend', function (e) { if (e.propertyName === 'transform') lande(); });
      setTimeout(lande, 800);   // spätestens
    };
    var gelandet = false, lande = function () {
      if (gelandet) return;
      gelandet = true; blatt.classList.add('kn-da');
      var liste = nachFlug; nachFlug = null;
      setTimeout(function () { liste.forEach(function (f) { f(); }); }, 40);   // jetzt darf die 3D-Figur laden
      setTimeout(function () { flug.classList.add('kn-aus'); }, 80);   // darunter liegt dasselbe Bild als Poster
      setTimeout(function () { flug.remove(); blatt.classList.remove('kn-wachs', 'kn-da'); }, 220);
    };
    requestAnimationFrame(function () { requestAnimationFrame(start); });
    setTimeout(start, 160);   // falls gerade keine Bilder gezeichnet werden
    return { fertig: raus, dann: function (f) { if (nachFlug) nachFlug.push(f); else f(); } };
  }

  /* 7 · Kopieren → „Kopiert ✓“ (nur nach wirklich geschriebener Zwischenablage, etwa eine Sekunde) → alter Text. Breite bleibt gleich.
   * Ist die Zwischenablage gesperrt, steht der Inhalt zum Markieren da (opt.feld: vorhandenes Textfeld, sonst entsteht eins unter dem Knopf). */
  function kopieren(knopf, text, opt) {
    opt = opt || {};
    if (knopf.dataset.kn === 'kopiert') return Promise.resolve(true);
    var alt = knopf.textContent, p;
    try { p = navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject(new Error('keine Zwischenablage')); } catch (e) { p = Promise.reject(e); }
    return p.then(function () {
      // Breite bleibt genau gleich: Der Knopf wird festgehalten, „Kopiert ✓“ rückt im schmaleren Innenrand zusammen
      var b = knopf.offsetWidth, st = knopf.style, vorher = [st.width, st.minWidth, st.maxWidth, st.paddingLeft, st.paddingRight, st.flex];
      st.width = st.minWidth = st.maxWidth = b + 'px'; st.flex = '0 0 ' + b + 'px'; st.paddingLeft = st.paddingRight = '4px';
      knopf.dataset.kn = 'kopiert'; knopf.textContent = 'Kopiert ✓'; ansage('Kopiert'); tick('klick');
      setTimeout(function () {
        delete knopf.dataset.kn; knopf.textContent = alt;
        st.width = vorher[0]; st.minWidth = vorher[1]; st.maxWidth = vorher[2]; st.paddingLeft = vorher[3]; st.paddingRight = vorher[4]; st.flex = vorher[5];
      }, 1100);
      return true;
    }, function () {
      var feld = opt.feld, hinweis = opt.hinweis || 'Kopieren ging nicht von selbst. Markier den Text und kopier ihn:';
      var kasten = knopf.knKasten && knopf.knKasten.isConnected ? knopf.knKasten : null;
      if (!kasten) {
        kasten = el('div', 'kn-kopie'); kasten.appendChild(el('p', 'klein', feld ? 'Kopieren ging nicht von selbst. Der Text darunter ist markiert, kopier ihn von Hand.' : hinweis));
        if (!feld) { var neu = el('textarea', 'eingabe'); neu.readOnly = true; neu.rows = 4; neu.setAttribute('aria-label', opt.name || 'Text zum Kopieren'); kasten.appendChild(neu); }
        // Steht der Knopf mit anderen in einer Reihe, kommt der Kasten unter die ganze Reihe (sonst quetscht er sich daneben)
        var anker = knopf, eltern = knopf.parentNode, es = window.getComputedStyle(eltern);
        if (/flex|grid/.test(es.display) && eltern.children.length > 1 && !(es.display.indexOf('flex') >= 0 && es.flexDirection.indexOf('column') === 0)) anker = eltern;
        if (feld && feld.parentNode) feld.parentNode.insertBefore(kasten, feld);   // gibt es das Textfeld schon: der Hinweis steht direkt darüber
        else anker.parentNode.insertBefore(kasten, anker.nextSibling);
        knopf.knKasten = kasten;
      }
      if (!feld) { feld = kasten.querySelector('textarea'); feld.value = text; }
      try { feld.focus(); feld.select(); } catch (e) { /* nichts */ }
      ansage(hinweis);
      return false;
    });
  }

  /* 8 · Grauer Knopf sagt, was fehlt. pruefe() liefert null (alles da) oder { text, ziel() }.
   * Der Hinweis (f.el) steht sichtbar beim Knopf, nicht erst beim Darüberfahren. frei() prüft neu; fehlt etwas, führt es zur ersten Lücke. */
  function fehlt(knopf, pruefe) {
    var hinweis = el('p', 'kn-fehlt'), luecke = null;
    hinweis.id = 'kn-fehlt-' + (++nr);
    var d = (knopf.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean); d.push(hinweis.id); knopf.setAttribute('aria-describedby', d.join(' '));
    function neu() {
      luecke = pruefe() || null;
      if (luecke) { knopf.setAttribute('aria-disabled', 'true'); hinweis.textContent = luecke.text; hinweis.hidden = false; }
      else { knopf.removeAttribute('aria-disabled'); hinweis.textContent = ''; hinweis.hidden = true; }
      return !luecke;
    }
    function frei() {
      if (neu()) return true;
      ansage(luecke.text);
      if (!ruhig()) neuStart(hinweis, 'kn-puls', 420);
      if (luecke.ziel) luecke.ziel();
      return false;
    }
    neu();
    return { el: hinweis, neu: neu, frei: frei };
  }

  /* 9 · Plus-Knopf öffnet Schnellaktionen. Plus dreht zum Schließen-Kreuz, die Aktionen erscheinen nacheinander darüber.
   * Nochmal tippen, daneben tippen oder Escape schließt. Es liegt keine Sperrfläche über der Seite: die Leiste unten bleibt bedienbar. */
  function plus(opt) {
    var w = el('div', 'kn-plus'), knopf = el('button', 'kn-plus-knopf'), liste = el('div', 'kn-plus-liste'), offen = false, uhr = null;
    w.setAttribute('data-kn-eigen', '');
    liste.id = 'kn-plus-liste'; liste.hidden = true; liste.setAttribute('role', 'group'); liste.setAttribute('aria-label', opt.name || 'Schnell eintragen');
    knopf.type = 'button'; knopf.setAttribute('aria-expanded', 'false'); knopf.setAttribute('aria-controls', 'kn-plus-liste'); knopf.setAttribute('aria-label', opt.name || 'Schnell eintragen');
    knopf.appendChild(bild([['path', { d: 'M12 5v14M5 12h14' }]]));
    opt.aktionen.forEach(function (a, i) {
      var b = el('button', 'kn-plus-akt'); b.type = 'button'; b.style.setProperty('--kn-i', String(i));
      b.appendChild(el('span', 'kn-wort', a.text));
      if (a.symbol) { var s = el('span', 'kn-plus-bild'); s.setAttribute('aria-hidden', 'true'); s.appendChild(a.symbol); b.appendChild(s); }
      b.addEventListener('click', function () { zu(false); a.tun(); });
      liste.appendChild(b);
    });
    w.appendChild(knopf); w.appendChild(liste);
    function schluck(e) { e.preventDefault(); e.stopPropagation(); }
    function aussen(e) {
      if (w.contains(e.target)) return;
      zu(false);
      // Der Tipp daneben schließt nur: Er löst nicht auch noch den Knopf darunter aus. Die Leiste unten bleibt direkt bedienbar.
      if (e.target.closest && e.target.closest('nav')) return;
      document.addEventListener('click', schluck, true);
      setTimeout(function () { document.removeEventListener('click', schluck, true); }, 450);
    }
    function taste(e) { if (e.key === 'Escape') { e.stopPropagation(); zu(true); } }
    function auf() {
      offen = true; clearTimeout(uhr); liste.hidden = false; void liste.offsetWidth;
      w.classList.add('kn-offen'); knopf.setAttribute('aria-expanded', 'true');
      document.addEventListener('pointerdown', aussen, true); document.addEventListener('keydown', taste, true);
    }
    function zu(fokus) {
      if (!offen) return;
      offen = false; w.classList.remove('kn-offen'); knopf.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', aussen, true); document.removeEventListener('keydown', taste, true);
      uhr = setTimeout(function () { if (!offen) liste.hidden = true; }, ruhig() ? 0 : 200);
      if (fokus) { try { knopf.focus(); } catch (e) { /* nichts */ } }
    }
    knopf.addEventListener('click', function () { if (offen) zu(false); else auf(); });
    w.knZu = function () { zu(false); };
    return w;
  }

  /* 10 · Schalter. opt.setzen(wunsch) speichert und liefert, was danach wirklich gespeichert ist.
   * Weicht das vom Wunsch ab, bleibt der alte Zustand stehen und opt.fehlerText erklärt es. */
  function schalter(opt) {
    var b = el('button', 'kn-schalter'), an = !!opt.an;
    b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('data-kn-eigen', '');
    var titel = el('span', 'kn-s-titel', opt.titel), stand = el('span', 'kn-s-stand'), bahn = el('span', 'kn-s-bahn');
    stand.setAttribute('aria-hidden', 'true'); bahn.setAttribute('aria-hidden', 'true'); bahn.appendChild(el('span', 'kn-s-knauf'));
    b.appendChild(titel); b.appendChild(stand); b.appendChild(bahn);
    function zeig() { b.setAttribute('aria-checked', String(an)); stand.textContent = an ? 'an' : 'aus'; }
    b.addEventListener('click', function () {
      var wunsch = !an, ist;
      try { ist = !!opt.setzen(wunsch); } catch (e) { ist = an; }
      an = ist; zeig();
      if (ist !== wunsch) schuettel(b, opt.fehlerText || 'Das ließ sich nicht speichern. Es bleibt, wie es war.', { fokus: false });
      else grundWeg(b);
    });
    zeig();
    return b;
  }

  window.DKKnopf = { speichern: speichern, halten: halten, schieber: schieber, schuettel: schuettel, grundWeg: grundWeg, herz: herz, herzAlle: herzAlle,
    wachse: wachse, kopieren: kopieren, fehlt: fehlt, plus: plus, schalter: schalter, bild: bild };
})();
