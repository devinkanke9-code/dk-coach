/* DK Coach — Töne und Vibration für die Kunden-App (Devin 10.11.2026: „bei jedem Knopfdruck etwas fühlen, nach dem Workout ein Klatschen,
 * alles nutzen, was das Handy kann“).
 * - Alle Töne werden hier mit Web Audio erzeugt: keine Tondateien, keine fremden Aufnahmen, keine Sprachausgabe.
 * - Kein Zufall: Das Klatschen kommt aus einer festen Zahlenfolge, gleiche Leistung klingt immer gleich.
 * - Vibration: Android über navigator.vibrate. Das iPhone kennt navigator.vibrate nicht; ab iOS 18 gibt Safari beim Umlegen eines
 *   Schalters (input type=checkbox switch) ein kurzes Klopfen. Das nutzt diese Datei, darum spürt man dort kurze Klopfer, keine langen Muster.
 *   Fehlt navigator.vibrate, setzt diese Datei einen Ersatz ein; so klopft es auch an den Stellen, die schon vibrieren (Gym, Medaille, Antippen).
 * - Töne: „weiter“ (Signal, wenn die Pause vorbei ist, Devin 13.12.2026: „Signal bleibt“) und Applaus. Seit 26.12.2026 (Kundenwunsch über Devin: „ein Klatschen, das einem Applaudieren wirklich ähnelt“)
 *   klatschen viele einzelne Menschen (applausRechnen): klein und kurz, wenn eine Übung geschafft ist, groß nach dem Training, bei neuer Bestleistung und neuem Rang (APPLAUS).
 *   Klicken, Haken, Start und der einzelne Satz bleiben stumm (Auftrag 19, 13.12.2026); das Gefühl beim Tippen zeigt die Bewegung (antippen.js, sport.css). Die Vibration bleibt je Ereignis wie sie war.
 * - Steht das iPhone auf lautlos, bleibt es still (mit Absicht, das ist Sache des Handys).
 * - Einstellungen nur auf diesem Gerät: dk_ton und dk_vibration („0“ = aus). Kein Netz.
 * Kein Modul: index.html lädt die Datei vor antippen.js. Andere Teile rufen window.DKGefuehl.spiel('name').
 */
(function () {
  'use strict';
  var ctx = null, haupt = null, grenze = null;

  /* ---------- Einstellungen ---------- */
  function lies(k) { try { return localStorage.getItem(k) !== '0'; } catch (e) { return true; } }
  function setze(k, an) { try { localStorage.setItem(k, an ? '1' : '0'); } catch (e) { /* nichts */ } }
  var tonAn = function () { return lies('dk_ton'); };
  var vibAn = function () { return lies('dk_vibration'); };

  /* ---------- Vibration ---------- */
  var nativ = typeof navigator.vibrate === 'function' ? navigator.vibrate.bind(navigator) : null;
  var schalter = null, offen = null;   // offen: Klopfer, die auf das nächste Antippen warten (das iPhone klopft nur bei einer Berührung)
  function schalterBauen() {
    if (schalter || !document.body) return schalter;
    var l = document.createElement('label'), i = document.createElement('input');
    i.type = 'checkbox'; i.setAttribute('switch', ''); i.tabIndex = -1;
    l.setAttribute('aria-hidden', 'true');
    l.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
    l.appendChild(i); document.body.appendChild(l);
    schalter = l; return l;
  }
  function klopfen() { try { var l = schalterBauen(); if (l) l.click(); } catch (e) { /* nichts */ } }
  function klopfer(n, abstand) { for (var k = 0; k < n; k++) setTimeout(klopfen, k * (abstand || 110)); }
  // Muster in Millisekunden wie bei navigator.vibrate: [an, aus, an, …] → so viele Klopfer wie „an“-Stücke (höchstens 4)
  function zaehle(muster) {
    if (typeof muster === 'number') return muster > 0 ? 1 : 0;
    if (!muster || !muster.length) return 0;
    var n = 0; for (var k = 0; k < muster.length; k += 2) if (muster[k] > 0) n++;
    return Math.min(4, n);
  }
  function aktiv() { var u = navigator.userActivation; return !u || u.isActive; }
  function vibrieren(muster) {
    if (!vibAn()) return true;
    if (nativ) { try { return nativ(muster); } catch (e) { return false; } }
    var n = zaehle(muster);
    if (!n) return true;
    if (aktiv()) klopfer(n); else offen = { n: n, zeit: Date.now() };
    return true;
  }
  try { navigator.vibrate = vibrieren; } catch (e) { /* nichts */ }

  /* ---------- Töne ---------- */
  function zahlen(start) {   // feste Zahlenfolge (mulberry32): gleiche Folge bei jedem Start
    var a = start >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function bereit() {
    if (!tonAn()) return null;
    try {
      if (!ctx) {
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ctx = new C();
        var komp = ctx.createDynamicsCompressor();
        komp.threshold.value = -10; komp.ratio.value = 3; komp.attack.value = 0.003; komp.release.value = 0.2;
        haupt = ctx.createGain(); haupt.gain.value = 1.5;
        grenze = ctx.createDynamicsCompressor();   // Begrenzer ganz am Ende: Signal und Applaus zusammen verzerren nie
        grenze.threshold.value = -2; grenze.knee.value = 0; grenze.ratio.value = 20; grenze.attack.value = 0.001; grenze.release.value = 0.08;
        haupt.connect(komp); komp.connect(grenze); grenze.connect(ctx.destination);
      }
      if (ctx.state !== 'running') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }
  function huelle(g, t, spitze, an, ab) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(spitze, t + an);
    g.gain.exponentialRampToValueAtTime(0.0001, t + an + ab);
  }
  function ton(t, frei, art, laut, an, ab, ziel) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = art || 'sine'; o.frequency.setValueAtTime(frei, t);
    huelle(g, t, laut, an, ab);
    o.connect(g); g.connect(ziel || haupt);
    o.start(t); o.stop(t + an + ab + 0.05);
    return o;
  }

  /* ---------- Applaus (26.12.2026) ----------
     Wird einmal auf dem Gerät gerechnet (OfflineAudioContext, neben der Anzeige her) und danach nur noch abgespielt. Jeder Mensch klatscht für sich: eigenes Tempo (3 bis 5 Mal je Sekunde,
     leicht schwankend), eigene hohle Hand (Klang 700 bis 2500 Hz), eigener Platz links/rechts, nah oder weiter weg. Erst wenige, dann alle, am Ende hören sie nacheinander auf.
     Dazu ein Raum (Hall) und ein ganz leises Raunen. Kein Jubeln: künstlich klang es nie echt. */
  var RATE = 44100;
  var ARTEN = {
    klein: { dauer: 1.5, leute: 12, nah: 5, voll: 0.16, ende: 0.75, raum: 0.26, raunen: 0, pegel: 0.1, saat: 4711 },
    gross: { dauer: 4.1, leute: 34, nah: 8, voll: 0.7, ende: 2.35, raum: 0.3, raunen: 0.012, pegel: 0.17, saat: 2612 }
  };
  // Ein Klatscher: 1–2 ms Anschlag, dann klingt die Luft zwischen den Händen 15–40 ms aus (Rauschen durch zwei Resonanzen, dazu ein heller Knacks der Finger)
  function klatscher(z, hz, guete, ab, hell) {
    var n = Math.round(RATE * (ab * 2.6 + 0.012)), aus = new Float32Array(n), an = RATE * (0.0008 + z() * 0.0012), spitze = 0;
    var tau = ab * RATE / 3.2, kurz = RATE * (0.0016 + z() * 0.0012), i, x, y, e;
    function filter(f, q) {   // Bandpass zweiter Ordnung (RBJ)
      var w = 2 * Math.PI * f / RATE, al = Math.sin(w) / (2 * q), a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      return function (v) { var r = b0 * (v - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = r; return r; };
    }
    var f1 = filter(hz, guete), f2 = filter(Math.min(9000, hz * (2.1 + z() * 0.5)), 1.1), f3 = filter(5200 + z() * 2200, 0.7);
    for (i = 0; i < n; i++) {
      e = i < an ? i / an : Math.exp(-(i - an) / tau);
      x = z() * 2 - 1; y = z() * 2 - 1;
      aus[i] = 2.1 * f1(x * e) + 0.7 * f2(x * e * e) + hell * f3(y * (i < an ? i / an : Math.exp(-(i - an) / kurz)));
      spitze = Math.max(spitze, Math.abs(aus[i]));
    }
    for (i = 0; i < n; i++) aus[i] *= Math.min(1, (n - i) / 120) / (spitze || 1);
    return aus;
  }
  function raumBauen(c, z, laenge) {   // Hall eines mittleren Raums: ein paar frühe Rückwürfe, dann dichter, nach hinten dunkler
    var n = Math.round(RATE * laenge), b = c.createBuffer(2, n, RATE);
    for (var s = 0; s < 2; s++) {
      var d = b.getChannelData(s), lp = 0, i, k;
      for (i = 0; i < n; i++) { k = 0.75 - 0.6 * Math.min(1, i / (n * 0.7)); lp += k * ((z() * 2 - 1) - lp); d[i] = i < RATE * 0.012 ? 0 : lp * Math.exp(-6.2 * i / n) * 0.22; }
      for (i = 0; i < 7; i++) d[Math.round(RATE * (0.007 + z() * 0.04))] += (z() < 0.5 ? -1 : 1) * (0.5 - i * 0.05);
    }
    return b;
  }
  function rechne(c, gut) {   // ältere Safari-Versionen melden das Ergebnis nur über oncomplete
    var fertig = false, einmal = function (b) { if (!fertig && b) { fertig = true; gut(b); } };
    c.oncomplete = function (e) { einmal(e.renderedBuffer); };
    var p = c.startRendering(); if (p && p.then) p.then(einmal, function () { /* nichts */ });
  }
  function applausRechnen(art, gut) {
    var O = window.OfflineAudioContext || window.webkitOfflineAudioContext, A = ARTEN[art]; if (!O) return;
    var z = zahlen(A.saat), c = new O(2, Math.round(RATE * A.dauer), RATE), trocken = c.createGain(), fern = c.createGain(), hall = c.createConvolver(), nass = c.createGain(), dumpf = c.createBiquadFilter();
    hall.normalize = false; hall.buffer = raumBauen(c, z, A.dauer > 2 ? 1.1 : 0.7); nass.gain.value = A.raum;
    dumpf.type = 'lowpass'; dumpf.frequency.value = 6500; dumpf.Q.value = 0.3;   // weiter weg = weniger Höhen
    trocken.connect(c.destination); fern.connect(dumpf); dumpf.connect(c.destination); trocken.connect(hall); dumpf.connect(hall); hall.connect(nass); nass.connect(c.destination);
    for (var m = 0; m < A.leute; m++) {
      var nah = m < A.nah, hz = 700 * Math.pow(2500 / 700, Math.pow(z(), 0.7)), guete = 1.2 + z() * 2.4, ab = 0.015 + z() * 0.025, hell = 0.2 + z() * 0.4, takt = 1 / (3 + z() * 2), laut = nah ? (m < 3 ? 1 : 0.45 + z() * 0.35) : 0.07 + z() * 0.23;   // ein paar sitzen gleich nebenan: das macht es körnig statt rauschig
      var platz = c.createStereoPanner ? c.createStereoPanner() : null, ziel = nah ? trocken : fern, proben = [], v;
      if (platz) { platz.pan.value = (z() * 2 - 1) * (nah ? 0.75 : 0.95); platz.connect(ziel); ziel = platz; }
      for (v = 0; v < 3; v++) { var roh = klatscher(z, hz * (0.94 + z() * 0.12), guete, ab, hell), pb = c.createBuffer(1, roh.length, RATE); pb.getChannelData(0).set(roh); proben.push(pb); }
      // Wer nah ist, fängt früh an; aufhören tun alle nacheinander, die letzten vereinzelt
      var t = 0.01 + (m === 0 ? 0 : Math.pow(z(), 0.8) * A.voll), schluss = A.ende + Math.pow(z(), 1.7) * (A.dauer - A.ende - 0.35), n = 0;
      while (t < schluss) {
        var q = c.createBufferSource(), g = c.createGain(), rest = Math.min(1, (schluss - t) / 0.7);
        q.buffer = proben[Math.floor(z() * 3)]; q.playbackRate.value = 0.95 + z() * 0.1;
        g.gain.value = laut * (0.65 + z() * 0.35) * (0.45 + 0.55 * rest) * (n === 0 ? 0.7 : 1);
        q.connect(g); g.connect(ziel); q.start(t);
        t += takt * (1 + (z() + z() - 1) * 0.16) * (1 + (1 - rest) * 0.25); n++;
      }
    }
    if (A.raunen) {   // leises Raunen vieler Stimmen: weiches Rauschen im Bereich der Sprache, das leicht wogt
      var rb = c.createBuffer(2, Math.round(RATE * A.dauer), RATE), rf = c.createBiquadFilter(), rg = c.createGain();
      for (var s = 0; s < 2; s++) { var rd = rb.getChannelData(s), wo = 0, wz = 0; for (var i = 0; i < rd.length; i++) { if (i % 4000 === 0) wz = 0.5 + z() * 0.5; wo += (wz - wo) * 0.0004; rd[i] = (z() * 2 - 1) * wo; } }
      rf.type = 'bandpass'; rf.frequency.value = 520; rf.Q.value = 0.8;
      rg.gain.setValueAtTime(0, 0); rg.gain.linearRampToValueAtTime(A.raunen * 10, 0.9); rg.gain.setValueAtTime(A.raunen * 10, A.ende); rg.gain.linearRampToValueAtTime(0, A.dauer - 0.2);
      var rq = c.createBufferSource(); rq.buffer = rb; rq.connect(rf); rf.connect(rg); rg.connect(c.destination); rq.start(0);
    }
    rechne(c, function (b) {   // gleiche Lautheit für beide Arten, Spitzen weich abgerundet (höchstens 0,9), Anfang und Ende ohne Knacks
      var summe = 0, voll = 0, k, s, d, x, n = b.length, bis = Math.round(RATE * A.ende), ruhe = Math.round(RATE * 0.25);
      for (s = 0; s < 2; s++) { d = b.getChannelData(s); for (k = Math.round(RATE * A.voll); k < bis; k++) { summe += d[k] * d[k]; voll++; } }
      var f = A.pegel / (Math.sqrt(summe / voll) || 1);
      for (s = 0; s < 2; s++) { d = b.getChannelData(s); for (k = 0; k < n; k++) { x = d[k] * f; if (Math.abs(x) > 0.5) x = (x < 0 ? -1 : 1) * (0.5 + 0.4 * Math.tanh((Math.abs(x) - 0.5) / 0.4)); d[k] = n - k < ruhe ? x * (n - k) / ruhe : x; } }
      gut(b);
    });
  }
  var APPLAUS = { station: 'klein', geschafft: 'gross', bestleistung: 'gross', aufstieg: 'gross' };   // welcher Moment welchen Applaus bekommt. Der einzelne Satz nicht: 20 Mal je Training wäre zu viel
  var fertige = {}, wartend = {}, klingt = null, bisWann = 0;   // klingt: { q, g, art }
  function applausHolen(art, dann) {
    if (fertige[art]) { if (dann) dann(fertige[art]); return; }
    if (wartend[art]) { if (dann) wartend[art].push(dann); return; }
    wartend[art] = dann ? [dann] : [];
    try { applausRechnen(art, function (b) { var w = wartend[art] || []; fertige[art] = b; delete wartend[art]; w.forEach(function (f) { f(b); }); }); } catch (e) { delete wartend[art]; }
  }
  // Im Training vorbereiten, sobald der erste Satz läuft: Dann ist der Applaus sofort da, wenn man ihn verdient hat
  function vorbereiten() { if (!tonAn() || fertige.gross || wartend.gross) return; applausHolen('klein'); setTimeout(function () { applausHolen('gross'); }, 1500); }
  function applaus(art) {
    var jetzt = Date.now(), gross = art === 'gross';
    if (jetzt < bisWann - 900) return;   // ein großer Applaus läuft schon (Training geschafft und gleich ein neuer Rang): Er gilt für beides
    if (gross) bisWann = jetzt + ARTEN.gross.dauer * 1000;
    applausHolen(art, function (b) {
      if (!bereit()) return;
      if (ctx.state === 'running') klatschen(art, b, jetzt);
      else { var p = ctx.resume(); if (p && p.then) p.then(function () { klatschen(art, b, jetzt); }, function () { /* noch gesperrt */ }); }   // sonst käme der Applaus erst beim nächsten Antippen
    });
  }
  function klatschen(art, b, jetzt) {
    if (Date.now() - jetzt > 1500) return;   // zu spät: lieber still als an der falschen Stelle
    var gross = art === 'gross', t = ctx.currentTime, q = ctx.createBufferSource(), g = ctx.createGain();
    if (klingt) { try { klingt.g.gain.setTargetAtTime(0, t, 0.12); klingt.q.stop(t + 0.7); } catch (e) { /* schon aus */ } }   // der kleine blendet aus, wenn der große kommt
    q.buffer = b; if (!gross) q.playbackRate.value = [1, 0.96, 1.04][runde++ % 3];   // damit der kleine nicht jedes Mal genau gleich klingt
    g.gain.value = 1; q.connect(g); g.connect(grenze); q.start(t + 0.01); klingt = { q: q, g: g };
  }
  var runde = 0;

  var TOENE = {
    // Pause vorbei: zwei helle Töne, weiter geht’s
    weiter: function (t) { ton(t, 783.99, 'triangle', 0.22, 0.01, 0.22); ton(t + 0.18, 1174.66, 'triangle', 0.24, 0.01, 0.4); }
  };
  // Vibration je Ereignis (Millisekunden, wie navigator.vibrate)
  var MUSTER = {
    klick: 8, haken: 12, start: [30, 60, 50], satz: [25, 50, 25], weiter: [40, 70, 40],
    station: [20, 40, 20, 40, 60], geschafft: [30, 210, 30, 210, 40, 160, 220], aufstieg: [20, 100, 20, 100, 30, 140, 260], bestleistung: [60, 80, 120]
  };

  var frei = 0;   // Zeit (Date.now), ab der die nächste lange Vibration beginnen darf: große Momente klopfen nacheinander, nie übereinander
  function spiel(name, nurTon) {
    var jetzt = Date.now(), warte = 0;
    if (APPLAUS[name] === 'gross') { warte = Math.max(0, frei - jetzt); frei = jetzt + warte + 1200; }
    try {
      if (TOENE[name] && bereit()) TOENE[name](ctx.currentTime + 0.01);
      if (APPLAUS[name] && bereit()) applaus(APPLAUS[name]);
      else if (name === 'start' || name === 'satz') vorbereiten();
    } catch (e) { /* nichts */ }
    if (!nurTon && MUSTER[name] !== undefined) {
      if (warte) setTimeout(function () { vibrieren(MUSTER[name]); }, warte); else vibrieren(MUSTER[name]);
    }
  }

  /* ---------- Antippen: kein Klicken und kein Plopp mehr (Auftrag 19). Es bleibt: wartende Klopfer am iPhone nachholen und den Ton für später vorbereiten ---------- */
  document.addEventListener('click', function () {
    var jetzt = Date.now();
    if (offen && jetzt - offen.zeit < 900) klopfer(offen.n);
    offen = null;
    // Das iPhone gibt Töne erst nach einem Antippen frei. Nur beim Antippen, nie beim Loslassen nach einem Wisch: Das Vorbereiten hält die Seite bis 0,3 s an (30.12.2026). Auf der Startseite erst im Testtraining
    if (!document.body.classList.contains('start') || document.querySelector('.tm, .raum, .bp')) bereit();
  }, true);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && ctx && ctx.state !== 'running') { try { ctx.resume(); } catch (e) { /* nichts */ } } });

  window.DKGefuehl = {
    spiel: spiel,
    ton: function () { return tonAn(); },
    vibration: function () { return vibAn(); },
    setzeTon: function (an) { setze('dk_ton', an); if (!an && klingt) { try { klingt.q.stop(); } catch (e) { /* schon aus */ } klingt = null; } },
    setzeVibration: function (an) { setze('dk_vibration', an); if (an) vibrieren(MUSTER.satz); },
    iphoneKlopfen: !nativ
  };
})();
