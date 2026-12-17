// DK Coach: lebendiger Hintergrund mit schwebendem 3D-Logo (Auftrag 18, 13.12.2026). Das Aussehen steht in hintergrund.css, hier steht nur:
// - die Ebene bauen (reine DOM-Befehle, kein innerHTML), in allen Farbwelten (Obsidian, Wald, Meer, Sand, Beere), auch nach einem Wechsel. Sie liegt direkt im body:
//   Ein Seitenwechsel baut nur #ansicht neu, die Bewegung läuft also weiter
// - das Bild der Welt vorladen, dann einblenden
// - Pause: Seite nicht sichtbar, 2 Minuten nichts angetippt (Akku), 3D-Einstieg der Startseite im Bild (der hat sein eigenes Logo)
// - kein Logo, solange der START-Knopf im Bild ist (Devin 15.12.2026: „Überall, nur nicht bei START“)
// - stilles Bild auf schwachen Geräten (dieselbe Merkliste wie das Gym: dk_gym_geraet) und bei „Daten sparen“
// Kein Netz, kein Speicher geschrieben, kein WebGL.
(function () {
  'use strict';
  var wurzel = document.documentElement, ebene = null, aktuell = '', ruheUhr = 0;
  var WELTEN = { obsidian: 'obsidian', champagner: 'wald', klar: 'meer', gold: 'sand', wild: 'beere' };   // Farbwelt → Bild des Logos
  var RUHE_MS = 120000;   // so lange ohne Berühren, dann steht das Bild still (beim nächsten Tippen schwebt es weiter)
  var basis = (function () { try { return document.currentScript && document.currentScript.src ? document.currentScript.src : ''; } catch (e) { return ''; } })();

  var wenig = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;   // „Bewegung reduzieren“ zählt wie ein schwaches Gerät: stilles Bild
  function schwach() {
    if (wenig && wenig.matches) return true;
    try { var g = JSON.parse(localStorage.getItem('dk_gym_geraet') || 'null'); if (g && typeof g === 'object' && (g.schwach || g.offen >= 2)) return true; } catch (e) { /* ohne Speicher: nicht schwach */ }
    var c = navigator.connection;
    return !!(c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ''))) || navigator.deviceMemory <= 2 || navigator.hardwareConcurrency <= 2;
  }
  function stuecke(klasse, kinder) { var e = document.createElement('div'); e.className = klasse; e.setAttribute('aria-hidden', 'true'); (kinder || []).forEach(function (k) { e.appendChild(k); }); return e; }
  function bauen() {
    var logo = stuecke('dg-logo', [stuecke('dg-koerper')]);
    return stuecke('dk-grund', [stuecke('dg-schein'), stuecke('dg-licht dg-l1'), stuecke('dg-licht dg-l2'), stuecke('dg-licht dg-l3'), logo]);
  }
  function laden(welt) {   // das Bild vorladen, erst dann einblenden (kein Aufblitzen)
    var fertig = 0, n = 1, los = function () { if (++fertig === n && ebene && aktuell === welt) ebene.classList.add('bereit'); };
    ['hg-logo-'].forEach(function (name) {
      var b = new Image(); b.onload = b.onerror = los;
      try { b.src = basis ? new URL(name + welt + '.webp', basis).href : name + welt + '.webp'; } catch (e) { b.src = name + welt + '.webp'; }
    });
  }
  function pruefen() {   // nach jedem Wechsel der Farbwelt
    var welt = WELTEN[wurzel.dataset.look || ''];
    if (!welt) { delete wurzel.dataset.grund; delete wurzel.dataset.grundS3; aktuell = ''; if (ebene) ebene.classList.remove('bereit'); return; }
    if (!document.body) return;
    if (!document.getElementById('ansicht')) wurzel.dataset.grundLicht = '1';   // Analyse: Text ohne Karten, dort nur die Lichter
    if (!ebene) { ebene = bauen(); document.body.insertBefore(ebene, document.body.firstChild); }
    wurzel.dataset.grund = schwach() ? 'ruhig' : 'an';
    if (aktuell !== welt) { aktuell = welt; ebene.classList.remove('bereit'); laden(welt); }
  }
  function pausiert() { return !!(document.hidden || wurzel.dataset.grundRuhe); }
  function pause() { if (pausiert()) wurzel.dataset.grundPause = '1'; else delete wurzel.dataset.grundPause; }
  function beruehrt() {   // eine Berührung weckt das Bild wieder und startet die Zwei-Minuten-Uhr neu
    if (wurzel.dataset.grundRuhe) { delete wurzel.dataset.grundRuhe; pause(); }
    clearTimeout(ruheUhr); ruheUhr = setTimeout(function () { wurzel.dataset.grundRuhe = '1'; pause(); }, RUHE_MS);
  }
  // Startseite ohne Konto: der 3D-Einstieg (.s3) hat eine eigene Bühne mit eigenem Logo. Solange er den Bildschirm unten ausfüllt, ist die Ebene aus.
  var s3Gesehen = null, s3Beobachter = null;
  function s3Suchen() {
    var s3 = document.querySelector('.s3');
    if (s3 === s3Gesehen) return;
    if (s3Beobachter) { s3Beobachter.disconnect(); s3Beobachter = null; }
    s3Gesehen = s3;
    if (!s3) { delete wurzel.dataset.grundS3; return; }
    if (!window.IntersectionObserver) { wurzel.dataset.grundS3 = '1'; return; }
    s3Beobachter = new IntersectionObserver(function (l) { if (l[l.length - 1].isIntersecting) wurzel.dataset.grundS3 = '1'; else delete wurzel.dataset.grundS3; }, { rootMargin: '-99% 0px 0px 0px', threshold: 0 });
    s3Beobachter.observe(s3);
  }

  // „Heute“: START oder WEITER im Bild → Logo aus. Gleich beim Zeichnen geprüft, damit es nicht kurz aufblitzt
  var skGesehen = null, skBeobachter = null;
  function startSuchen() {
    var sk = document.querySelector('.sk-start .sk-platz, .sk-weiter .sk-platz');
    if (sk === skGesehen) return;
    if (skBeobachter) { skBeobachter.disconnect(); skBeobachter = null; }
    var vorher = skGesehen; skGesehen = sk;
    if (!sk) { delete wurzel.dataset.grundStart; return; }
    if (!vorher) wurzel.dataset.grundStart = '1';   // frisch auf „Heute“: START steht oben im Bild. Nicht nachmessen (das hielt den Aufbau der Seite auf), der Beobachter meldet sich gleich mit dem echten Stand
    if (!window.IntersectionObserver) return;
    skBeobachter = new IntersectionObserver(function (l) { if (l[l.length - 1].isIntersecting) wurzel.dataset.grundStart = '1'; else delete wurzel.dataset.grundStart; }, { rootMargin: '-60px 0px 0px 0px' });
    skBeobachter.observe(sk);
  }
  function suchen() { s3Suchen(); startSuchen(); }

  // Tempo: Licht, Schein und Logo kommen erst, wenn der erste Inhalt gemalt ist. Vorher wird dafür nichts gerechnet, auch hintergrund.css lädt erst ab hier (rel="dk-spaeter" in index.html)
  function beginnen() {
    pruefen(); pause(); beruehrt();
    try { new MutationObserver(pruefen).observe(wurzel, { attributes: true, attributeFilter: ['data-look'] }); } catch (e) { /* alte Browser: einmal beim Start */ }
  }
  function nachDemBild() {
    requestAnimationFrame(function () { setTimeout(function () {
      var l = document.querySelector('link[rel="dk-spaeter"][href*="hintergrund.css"]');
      if (!l) { beginnen(); return; }
      l.addEventListener('load', beginnen, { once: true });   // kommt die Datei nicht, bleibt der ruhige Verlauf der Seite
      l.rel = 'stylesheet';
    }, 0); });
  }
  (function () {
    var a = document.getElementById('ansicht');
    if (!a || !a.querySelector('.skelett') || !window.MutationObserver) { nachDemBild(); return; }
    var m = new MutationObserver(function () { if (!a.querySelector('.skelett')) { m.disconnect(); nachDemBild(); } });
    m.observe(a, { childList: true });
  })();
  document.addEventListener('visibilitychange', pause);
  if (wenig && wenig.addEventListener) wenig.addEventListener('change', pruefen);
  ['pointerdown', 'touchstart', 'keydown', 'wheel'].forEach(function (a) { window.addEventListener(a, beruehrt, { passive: true, capture: true }); });
  window.addEventListener('scroll', function () { if (wurzel.dataset.grundRuhe) beruehrt(); }, { passive: true });
  var ansicht = document.getElementById('ansicht');
  if (ansicht && window.MutationObserver) { try { new MutationObserver(suchen).observe(ansicht, { childList: true, subtree: true }); } catch (e) { /* ohne: Ebene bleibt an */ } suchen(); }
})();
