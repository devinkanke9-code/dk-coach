/* DK Coach — Alles schwebt (15.12.2026), gehört zu schweben.css.
   Beim Scrollen schweben die nächsten Karten weich herein, jede einmal. Ersetzt das Einblenden ganzer Abschnitte in sport.js (dort fragt los() nach window.DKSchweben).
   Regeln: Was beim Zeichnen schon im Bild ist, bleibt ruhig stehen. Dieselbe Seite neu gezeichnet (#ansicht.still) heißt: kein zweites Einschweben. Wer schnell wischt, wartet nie:
   dann sind die Karten sofort da. Mit Tastatur oder Sprungziel erreichte Karten auch. Es läuft keine Schleife, bewegt werden nur opacity und translate. */
(function () {
  'use strict';
  /* ---------- Erstes Bild zuerst ----------
     Das erste Bild ist Kopf und Platzhalter. Auf START-Knopf, Basic-Plan, schwebende Karten, 3D-Bühne, Essen, Gesundheit und Sicherheits-Blätter soll es nicht warten: Ihre Stile stehen in index.html als rel="dk-spaeter", das überliest der Browser.
     Gleich nach dem ersten Bild lädt dieses Skript sie, an ihrem Platz in der Reihenfolge, aber noch ohne Wirkung (media="not all"). app.js ruft vor der ersten Seite window.DKStile():
     Das wartet, bis alle da sind, und schaltet sie zusammen ein. So rechnet der Browser den Stil einmal statt dreimal, und nie steht eine Seite ohne Stil da. */
  var spaeter = [], alleDa = new Promise(function (fertig) {
    var los = false;
    function holen() {
      if (los) return; los = true;
      spaeter = Array.from(document.querySelectorAll('link[rel="dk-spaeter"]')).filter(function (x) { return x.getAttribute('href').indexOf('hintergrund') < 0; });   // hintergrund.css holt hintergrund.js, noch später
      var n = spaeter.length, eins = function () { if (--n === 0) fertig(); };
      if (!n) { fertig(); return; }
      spaeter.forEach(function (x) { x.addEventListener('load', eins, { once: true }); x.addEventListener('error', eins, { once: true }); x.media = 'not all'; x.rel = 'stylesheet'; });
      setTimeout(fertig, 6000);   // Netz hängt: lieber ohne diese Stile als gar keine Seite
    }
    requestAnimationFrame(function () { setTimeout(holen, 0); });
    setTimeout(holen, 400);   // Seite im Hintergrund geöffnet: dort malt der Browser nichts
  });
  // Eingeschaltet wird im geladenen Stil selbst, nicht am <link>: Dort holt Safari jede Datei noch einmal, und beim ersten Besuch stand die Seite bis 0,2 s ohne Aussehen da und sprang danach (30.12.2026, 6 von 10 Mal gemessen)
  function an(x) { try { x.sheet.media.mediaText = 'all'; if (x.sheet.media.mediaText === 'all') return; } catch (e) { /* noch nicht da: am Link */ } x.media = 'all'; }
  window.DKStile = function () { return alleDa.then(function () { spaeter.forEach(an); }); };

  var ansicht = document.getElementById('ansicht');
  if (!ansicht || !('IntersectionObserver' in window) || !('MutationObserver' in window)) return;

  /* ---------- Der runde Menü-Knopf liegt beim Stillstehen auf keinem Knopf und möglichst auf keiner Schrift ----------
     Steht die Seite still und läge er auf einem Knopf, einem Link, einem Feld oder auf Schrift, gleitet er so weit nach oben wie nötig (höchstens 140 px). Gibt es dort keine Stelle ganz ohne Schrift
     (dichter Text über die ganze Breite), zählen wie bisher nur Knöpfe: Er springt nicht umher, nur um ein paar Buchstaben weniger zu verdecken. Damit er ruhig bleibt: Ist sein Platz unten frei, geht er dorthin,
     ist seine jetzige Stelle frei, bleibt er stehen. Am Ende jeder Seite ist ohnehin Platz für ihn. Gerechnet wird nur nach dem Scrollen und nach einem Seitenwechsel, nie dabei */
  var mnUhr = 0, WEG = 140, RAND = 4, PFEIL = /^\s*[›‹]?\s*$/;   // der kleine Pfeil am Zeilenende zählt nicht als Schrift
  // Einstieg zum Scrollen (26.12.2026): Solange das Foto steht, haben die Szenen unten selbst Platz für ihn, und ihre Texte gleiten noch. Erst wenn das Foto wegrollt, zählt die sichtbare
  function szeneRuht(z) { return !!z && z.classList.contains('rg-szene') && (!z.classList.contains('ist') || z.closest('.rg-reise').getBoundingClientRect().bottom >= window.innerHeight - 1); }
  // Zugeklappt („Mehr für dich“): Der Inhalt ist unsichtbar, hat für den Browser aber trotzdem einen Platz. Nur die Zeile zum Aufklappen zählt
  function zu(el) { return el.tagName === 'DETAILS' && !el.open; }
  function versteckt(el) { if (szeneRuht(el.closest('.rg-szene'))) return true; for (var d = el.parentElement; d && d !== ansicht; d = d.parentElement) if (zu(d) && !(el.tagName === 'SUMMARY' && el.parentElement === d)) return true; return false; }
  // Rechtecke der Schrift unter el, soweit sie im Streifen s über dem Knopf liegen. Was ganz außerhalb liegt, wird übersprungen, darum kostet es auch auf langen Seiten kaum etwas
  function schrift(el, s, aus, g) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) {
        if (PFEIL.test(n.data)) continue;
        g.selectNodeContents(n);
        for (var q = g.getClientRects(), i = 0; i < q.length; i++) if (q[i].right > s.l && q[i].left < s.r && q[i].bottom > s.o && q[i].top < s.u) aus.push(q[i]);
      } else if (n.nodeType === 1) {
        if (szeneRuht(n)) continue;
        var r = n.getBoundingClientRect();
        if (r.bottom > s.o && r.top < s.u && r.right > s.l && r.left < s.r && r.width > 1 && r.height > 1) schrift(zu(n) ? n.querySelector('summary') || n : n, s, aus, g);
      }
    }
    return aus;
  }
  function ohneFlaeche(el) { var c = getComputedStyle(el); return el.tagName !== 'INPUT' && c.backgroundImage === 'none' && /^(transparent|rgba\(.*, 0\))$/.test(c.backgroundColor) && c.boxShadow === 'none' && !parseFloat(c.borderTopWidth) && !parseFloat(c.borderBottomWidth); }
  function frei() {
    var mn = document.querySelector('.mn'), k = mn && mn.querySelector('.mn-knopf');
    if (!k || mn.classList.contains('mn-sperre') || !k.getClientRects().length) return;
    var m = mn.getBoundingClientRect(), jetzt = parseFloat(mn.style.getPropertyValue('--mn-weg')) || 0, rad = m.width / 2 + RAND, x = m.left + m.width / 2, h = window.innerHeight;
    var heim = (getComputedStyle(mn).getPropertyValue('--mn-heim').match(/[\d.]+(?=px)/g) || [20]).reduce(function (a, b) { return a + +b; }, 0);   // sein Platz laut schweben.css, unabhängig davon, ob er gerade gleitet
    var unten = h - heim - m.height / 2, im = [], s = { l: x - rad, r: x + rad, o: unten - WEG - rad, u: unten + rad };
    var alle = ansicht.querySelectorAll('button, a[href], input, select, textarea, summary');
    for (var i = 0; i < alle.length; i++) {
      var r = alle[i].getBoundingClientRect();
      if (r.right < s.l || r.left > s.r || r.bottom < s.o || r.top > s.u || !r.width || !r.height) continue;
      if (r.height > 72 && r.width > window.innerWidth * .5) continue;   // ganze Karten: darüber darf er schweben
      if (r.width > window.innerWidth * .5 && ohneFlaeche(alle[i])) continue;   // breite Zeile ohne eigene Fläche (Übungsname im Plan): Nur ihre Schrift zählt, auf dem leeren Ende stört er nicht
      if (versteckt(alle[i])) continue;
      im.push(r);
    }
    var text = schrift(ansicht, s, [], document.createRange());
    var trifft = function (y, rad, liste) { return liste.some(function (r) { var dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom); return dx * dx + dy * dy < rad * rad; }); };
    // Erste freie Stelle von unten: mit rk px Abstand zu Knöpfen und (rt > 0) rt px Abstand zur Schrift. Reihenfolge: unten, wo er gerade ist, dann aufwärts
    var suche = function (rk, rt) {
      var gut = function (w) { return !trifft(unten - w, rk, im) && !(rt && trifft(unten - w, rt, text)); };
      if (gut(0)) return 0;
      if (jetzt && jetzt <= WEG && gut(jetzt)) return jetzt;
      for (var w = 2; w <= WEG; w += 2) if (gut(w)) return w;
      return -1;
    };
    var ziel = suche(rad, rad - RAND);                        // 1. ganz frei: 4 px Luft zu Knöpfen, keine Schrift darunter
    if (ziel < 0) ziel = suche(rad, 0);                       // 2. dichter Text: wenigstens kein Knopf darunter
    if (ziel < 0) ziel = suche(rad - RAND - 7, rad - RAND);   // 3. er streift den Rand eines Knopfs ein paar Pixel, die Schrift bleibt frei
    if (ziel < 0) ziel = suche(rad - RAND - 7, 0);
    if (ziel < 0) ziel = Math.max(0, suche(0, rad - RAND));   // 4. lange Liste breiter Knöpfe: wenigstens die Schrift bleibt frei
    if (ziel !== jetzt) mn.style.setProperty('--mn-weg', ziel + 'px');
  }
  // Schweben gerade noch Karten herein (0,55 s), stehen sie ein Stück tiefer, als sie am Ende liegen. Und das Menü gibt ihn erst frei, wenn es ganz zu ist. Beides abwarten und dann einmal messen: So gleitet er auch nur einmal
  function freiBald(ms) { clearTimeout(mnUhr); mnUhr = setTimeout(function () { if (document.querySelector('.mn-sperre, #ansicht .sw-da')) freiBald(120); else frei(); }, ms); }
  window.addEventListener('scroll', function () { freiBald(170); }, { passive: true });
  window.addEventListener('resize', function () { if (festBreite && window.innerWidth !== festBreite) hoeheFest(); freiBald(250); });
  ansicht.addEventListener('toggle', function () { freiBald(250); }, true);   // auf- und zugeklappt
  new MutationObserver(function () { freiBald(420); }).observe(ansicht, { childList: true, subtree: true });
  freiBald(900);

  /* ---------- START bleibt gleich hoch, wenn die Browser-Leiste kommt oder geht ----------
     Manche Apps (der Browser in Instagram) ändern beim Scrollen die ganze Bildschirmhöhe, auch svh. Der START-Bereich und der Basic-Plan füllen den Bildschirm, würden mitwachsen und alles darunter verschieben
     (gemessen bis 144 px). Darum wird die Höhe am Handy einmal gemessen und festgehalten, neu nur, wenn sich die Breite ändert (Drehen). In Safari und Chrome ist svh ohnehin fest, dort ändert sich nichts */
  var festBreite = 0;
  function hoeheFest() {
    if (!window.matchMedia || !window.matchMedia('(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 500px)').matches) {   // nur Handys, wie LEISTE-FEST
      if (festBreite) { festBreite = window.innerWidth; document.documentElement.style.removeProperty('--svh-fest'); }   // kleines Tablet quer gedreht: die Höhe vom Hochformat gilt nicht mehr (16.12.2026)
      return;
    }
    festBreite = window.innerWidth;
    var m = document.createElement('div'); m.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100svh;visibility:hidden'; document.body.appendChild(m);
    var h = m.offsetHeight; m.remove();
    if (h) document.documentElement.style.setProperty('--svh-fest', h + 'px');
  }
  setTimeout(hoeheFest, 900);   // nach dem ersten Bild, damit es nichts aufhält

  window.DKSchweben = true;
  var wenig = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  // Offene Gruppen (dieselbe Liste wie in schweben.css, Teil 2) und die Behälter darin: Nicht sie schweben herein, sondern ihre Teile
  var OFFEN = '.block.heute, .block.es-mahlzeiten, .block.rm-pfad-block, .block.gs-ampel, .block.status-gymwahl, .block.heute-mehr, .block.fs-zeitraum, .block.plan-tag, .block:has(> .fs-liste), .block:has(> .med-regal), .block:has(> .stapel > .pr-karte)';
  var LANG = '.block.status-essen, .block.sz-notfall, .block.gs-info, .block.wenn-hakt, .block:has(> .wochen), .block:has(> .laeufe), .block:has(> div > ul.klein), .block:has(> p.klein:nth-of-type(5))';   // lange Text-Karten: jeder Absatz einzeln
  var BEHAELTER = '.laeufe, .gs-info > ul, .wenn-hakt > ul, .sz-schritte, .block > div:has(> ul.klein), .block > div > ul.klein, .ueb-liste, .pt-liste, .stapel, .fs-liste, .fs-zahlen, .med-regal, .gs-liste, .st-figuren, .sk-buehne, .heute-mehr-inhalt';
  var LUFT = 40;   // px: So weit ist eine Karte im Bild, wenn sie losschwebt. Weniger sieht man nicht, mehr wirkt wie Warten
  var SCHNELL = 1.6;   // px je ms: ab hier ist es ein schneller Wisch
  function passt(el, s) { try { return el.matches(s); } catch (e) { return false; } }   // ältere Browser ohne :has(): die Gruppe schwebt dann als Ganzes
  function teile(el, aus) {
    if (passt(el, OFFEN) || passt(el, LANG) || passt(el, BEHAELTER)) for (var i = 0; i < el.children.length; i++) teile(el.children[i], aus);
    else aus.push(el);
    return aus;
  }
  var tempo = 0, letztY = 0, letztT = 0, ruhe = 0, wartend = new Set();
  function zeigen(el, gleich) {
    if (!wartend.delete(el)) return;
    nah.unobserve(el); kante.unobserve(el);
    if (gleich) { el.classList.remove('sw-vor'); return; }
    el.classList.add('sw-da'); el.classList.remove('sw-vor');
    setTimeout(function () { el.classList.remove('sw-da'); }, 620);
  }
  // Die erste Meldung des Beobachters sagt, was beim Zeichnen schon im Bild ist: Das bleibt stehen. Nur was darunter liegt, wartet aufs Hereinschweben.
  // So muss das Skript beim Seitenaufbau nichts selbst ausmessen (das hielt den Aufbau auf: Die Seite wurde zweimal berechnet)
  var neuDa = new Set();
  var nah = new IntersectionObserver(function (l) { l.forEach(function (e) {
    var el = e.target;
    if (neuDa.delete(el)) {
      if (e.boundingClientRect.top > window.innerHeight - 8) { el.classList.add('sw-vor'); wartend.add(el); kante.observe(el); } else nah.unobserve(el);
      return;
    }
    if (e.isIntersecting) zeigen(el, false);
  }); }, { rootMargin: '0px 0px -' + LUFT + 'px 0px' });
  var kante = new IntersectionObserver(function (l) { if (tempo > SCHNELL) l.forEach(function (e) { if (e.isIntersecting) zeigen(e.target, true); }); }, { rootMargin: '400px 0px 400px 0px' });
  function neu() {
    wartend.forEach(function (el) { if (!el.isConnected) { wartend.delete(el); nah.unobserve(el); kante.unobserve(el); } });
    var still = ansicht.classList.contains('still') || document.body.classList.contains('start') || (wenig && wenig.matches), liste = [];
    for (var i = 0; i < ansicht.children.length; i++) {
      var el = ansicht.children[i];
      if (el.dataset.swGesehen) continue;
      el.dataset.swGesehen = '1';
      if (!still) teile(el, liste);
    }
    neuDa.forEach(function (el) { if (!el.isConnected) { neuDa.delete(el); nah.unobserve(el); } });
    liste.forEach(function (x) { neuDa.add(x); nah.observe(x); });
  }
  // Sicherheitsnetz: Steht die Seite still, ist alles im Bild auch zu sehen (nie unsichtbarer Inhalt, auch die letzte Zeile unten)
  function aufraeumen() { var h = window.innerHeight; Array.from(wartend).filter(function (el) { var r = el.getBoundingClientRect(); return r.top < h && r.bottom > 0; }).forEach(function (el) { zeigen(el, false); }); }
  window.addEventListener('scroll', function (e) {
    if (!wartend.size) return;
    var t = e.timeStamp || performance.now(), y = window.scrollY, dt = t - letztT;
    tempo = dt > 200 ? (Math.abs(y - letztY) > 500 ? 9 : 0) : Math.abs(y - letztY) / Math.max(dt, 1);   // ein Sprung (Tastatur, Link) zählt als schnell
    letztY = y; letztT = t;
    clearTimeout(ruhe); ruhe = setTimeout(function () { tempo = 0; aufraeumen(); }, 140);
  }, { passive: true });
  document.addEventListener('focusin', function (e) { wartend.forEach(function (el) { if (el.contains(e.target)) zeigen(el, true); }); });
  window.addEventListener('beforeprint', function () { Array.from(wartend).forEach(function (el) { zeigen(el, true); }); });
  if (wenig && wenig.addEventListener) wenig.addEventListener('change', function () { if (wenig.matches) Array.from(wartend).forEach(function (el) { zeigen(el, true); }); });
  new MutationObserver(neu).observe(ansicht, { childList: true });
  neu();
})();
