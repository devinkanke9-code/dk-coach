/* DK Coach — Plan → kurzer Link für die Kunden-App.
 * Wird in die Trainer-Seite (app/build.js) und in Tests (Node) eingebunden. Kein Modul-Syntax, damit es überall läuft.
 * Format v1: { v, id, n, z, l, s, d, w:[e|a|d], ft:[0–6], t:[{n, m?, a?:{d, u:[[name, dosis]]}, u:[{i,s,w,r,p,e?,j?,x?,nm?}]}], pr, dl, h:[], ab:[], sh, ki }
 * ft = feste Trainingstage (0 = Montag), m = Dauer in min, a = Aufwärmen, j = je Seite. Ältere Links ohne diese Felder gehen weiter.
 * Seit 13.11.2026 (Pläne bei Schmerzen, Schritt 6): bs = Beschwerden des Plans (Namen der Beschwerde-Arten, sonst die Beschwerden), u.b = [[Nummer in bs, Grund]]:
 * wofür der Generator die Übung wegen einer Beschwerde angepasst hat („Angepasst wegen …“). Ist bs da, fragt die App nach dem Training nach den Schmerzen.
 * Seit 14.11.2026 (Vorlieben): u.y = [Grund, …] „Angepasst an dich“ (Lieblingsübung, statt einer Übung, die er nicht mag). Nur Text, ändert an der Übung nichts,
 * fragt nicht nach Schmerzen (dafür ist bs da). Ältere Apps lassen das Feld weg.
 * Seit 02.12.2026 (Plan-Vorlage Ausdauer): t.c = {m:[von,bis], h?:[von,bis]} Ausdauer am Gerät vor den Übungen (h = Minuten am harten Tag), au = {n, x Art, i Tempo, s Steigern,
 *   hn/hp/hi/hw/hv = harter Tag: Name, Ablauf, Tempo, ab Woche, vorher}. Ältere Apps lassen beides weg.
 * Seit 29.10.2026 dazu der App-Zugang (Link + Code, verschlüsselt) und die Analyse, die der Kunde zurückschickt (unten).
 */
(function (root) {
  'use strict';
  var TAGE = ['mo', 'di', 'mi', 'do', 'fr', 'sa', 'so'];
  function kundenId(kunde) { return 'k' + String(kunde.id || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 16); }
  function planKompakt(kunde, plan) {
    var p = plan;
    var phase = { einstieg: 'e', aufbau: 'a', deload: 'd' };
    var h = [].concat(p.hinweise || []);
    (p.alter_hinweise || []).forEach(function (a) { (a.texte || a.hinweise || []).forEach(function (t) { h.push(t); }); });
    var arten = p.beschwerde_arten || [];
    var bs = arten.map(function (a) { return a.name || a.id; });
    if (!bs.length) bs = ((p.kunde && p.kunde.beschwerden) || []).filter(function (b) { return b && b !== 'keine'; });
    var aus = {
      v: 1,
      id: kundenId(kunde),
      n: kunde.name || '',
      z: p.kunde && p.kunde.ziel,
      l: p.kunde && p.kunde.level,
      m: p.bestleistung_min_wdh,
      s: p.vorlage_plan && p.vorlage_plan.name && p.vorlage_plan.id !== (p.kunde && p.kunde.ziel) ? p.vorlage_plan.name + (p.split ? ' · ' + (p.split.name || p.split.id) : '') : p.split && (p.split.name || p.split.id),   // Plan-Vorlage (02.12.2026): Name der Vorlage vorn
      d: (p.erstellt || new Date().toISOString()).slice(0, 10),
      w: (p.wochen || []).map(function (w) { return phase[w.phase] || 'a'; }),
      ft: [].concat(kunde.feste_tage || []).map(function (x) { return TAGE.indexOf(x); }).filter(function (i) { return i >= 0; }),
      t: (p.tage || []).map(function (t) {
        var aw = t.aufwaermen;
        return { n: t.name, m: t.dauer_min || undefined,
          a: aw && (aw.uebungen || []).length ? { d: aw.dauer_min, u: aw.uebungen.map(function (x) { return [x.name, x.dosis || '']; }) } : undefined,
          c: t.ausdauer && t.ausdauer.minuten ? { m: t.ausdauer.minuten, h: t.ausdauer.hart && t.ausdauer.hart.minuten || undefined } : undefined,   // Plan-Vorlage Ausdauer (02.12.2026): Minuten, harter Tag
          u: (t.uebungen || []).map(function (u) {
          var o = { i: u.id, s: u.saetze, w: u.wdh, r: u.rir, p: u.pause };
          if (u.einheit === 'sek') o.e = 'sek';
          if (u.einseitig) o.j = 1;
          if (u.notiz) o.x = u.notiz;
          if (u.atem === 'b') o.at = 1; else if (u.atem === 'c') o.at = 2;   // Atem-Hinweis (A-Lizenz B08a): 1 = schwere freie Grundübung, 2 = Pressatmung verboten
          if (u.eigene || u.id === 'eigene' || /^eigen/.test(u.id || '')) o.nm = u.name;
          if (u.fuer_dich && u.fuer_dich.length) o.y = u.fuer_dich.slice(0, 2).map(function (x) { return String(x && x.grund || ''); }).filter(Boolean);
          if (o.y && !o.y.length) delete o.y;
          if (u.angepasst && u.angepasst.length) o.b = u.angepasst.slice(0, 4).map(function (x) { var i = -1; arten.forEach(function (a, j) { if (i < 0 && a.id === x.art) i = j; }); return [Math.max(0, i), x.grund]; });
          return o;
        }) };
      }),
      pr: p.progression && p.progression.regel,
      dl: p.deload && p.deload.wie,
      h: h,
      ab: (p.abbruch || []).slice(0, 12),
      ar: (p.abbruch_regeln || []).map(function (r) { return { t: r.titel, x: r.text }; }),
      sh: p.sicherheit || '',
      ki: p.ki_text && p.ki_text.einleitung || ''
    };
    if (bs.length) aus.bs = bs;
    // Plan-Vorlage Ausdauer (02.12.2026): Art, Tempo und Steigern sind an allen Tagen gleich, darum nur einmal; der harte Tag (Intervalle) mit Ablauf und ab welcher Woche
    var auT = (p.tage || []).filter(function (t) { return t && t.ausdauer; }), auL = auT[0] && auT[0].ausdauer, auH = auT.map(function (t) { return t.ausdauer.hart; }).filter(Boolean)[0];
    if (auL) {
      aus.au = { n: auL.name || '', x: auL.art || '', i: auL.intensitaet || '', s: auL.steigern || '' };
      if (auH) { aus.au.hn = auH.name || ''; aus.au.hp = auH.protokoll || ''; aus.au.hi = auH.intensitaet || ''; aus.au.hw = auH.ab_woche || 1; aus.au.hv = auH.vorher || ''; }
    }
    var nw = ernaehrungKompakt(p.ernaehrung, kunde); if (nw) aus.e = nw;   // Nährwerte für App und Status (23.11.2026)
    if (Array.isArray(p.wenn_es_hakt) && p.wenn_es_hakt.length) aus.wh = p.wenn_es_hakt.slice(0, 3).map(function (x) { return String(x || ''); }).filter(Boolean);   // „Wenn es hakt“ (A-Lizenz B46)
    if (Array.isArray(p.ziel_zeilen) && p.ziel_zeilen.length) aus.zl = p.ziel_zeilen.slice(0, 2).map(function (x) { return String(x || ''); }).filter(Boolean);   // „Dein Ziel“ mit Verhaltens- und Übungsziel (A-Lizenz B45/B47b)
    if (p.tages_check && typeof p.tages_check === 'object') aus.tc = { b: p.tages_check.blutdruck ? 1 : 0, z: p.tages_check.zucker ? 1 : 0 };   // Tages-Check (A-Lizenz 01.12.2026): Blutdruck/Zucker fragen?
    var pg = steigerungKompakt(kunde, p); if (pg) aus.pg = pg;   // Steigerungs-Vorschlag (11.12.2026): Modell, Ziel, Level, Alter für die App
    return aus;
  }
  // Steigerungs-Vorschlag (11.12.2026): m = Modell-id, z = Ziel (Athletik eigens), l = Level, a = 'j' unter 18 / 'v' volljährig (fehlt: unbekannt, die App rechnet dann wie unter 18).
  // Alter aus dem Kunden (aktuell) und dem Plan; sagt eins „unter 18“, gilt unter 18. Volljährig nur, wenn ein Alter ab 18 bekannt ist.
  function steigerungKompakt(kunde, p) {
    var pr = p.progression || {}, pg = {};
    var alter = [kunde && kunde.alter, p.kunde && p.kunde.alter].filter(function (a) { return a != null && a !== '' && isFinite(+a); }).map(Number);
    var al = alter.length ? Math.min.apply(null, alter) : pr.jung === false ? 18 : null;
    if (typeof pr.id === 'string' && /^[a-z_]{2,40}$/.test(pr.id)) pg.m = pr.id;
    var z = typeof pr.ziel === 'string' && pr.ziel ? pr.ziel : p.kunde && p.kunde.ziel;
    if (typeof z === 'string' && /^[a-z_]{2,40}$/.test(z)) pg.z = z;
    var l = Number.isInteger(pr.level) ? pr.level : p.kunde ? +p.kunde.level : NaN;
    if (Number.isInteger(l) && l >= 1 && l <= 5) pg.l = l;
    if ((al != null && al < 18) || pr.jung === true) pg.a = 'j';
    else if (al != null && al >= 18) pg.a = 'v';
    return pg.m || pg.z || pg.l || pg.a ? pg : null;
  }
  function steigerungSauber(pg) {   // beim Einlesen in der App: nur bekannte Felder mit passenden Werten
    if (!pg || typeof pg !== 'object') return null;
    var aus = {};
    if (typeof pg.m === 'string' && /^[a-z_]{2,40}$/.test(pg.m)) aus.m = pg.m;
    if (typeof pg.z === 'string' && /^[a-z_]{2,40}$/.test(pg.z)) aus.z = pg.z;
    if (Number.isInteger(pg.l) && pg.l >= 1 && pg.l <= 5) aus.l = pg.l;
    if (pg.a === 'j' || pg.a === 'v') aus.a = pg.a;
    return aus.m || aus.z || aus.l || aus.a ? aus : null;
  }
  function base64url(bytes) {
    var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  // Browser: komprimiert mit deflate-raw, sonst unkomprimiert ('j')
  function planCode(kompakt) {
    var json = JSON.stringify(kompakt);
    var bytes = new TextEncoder().encode(json);
    if (typeof CompressionStream === 'undefined') return Promise.resolve('j' + base64url(bytes));
    var strom = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
    return new Response(strom).arrayBuffer().then(function (buf) { return 'z' + base64url(new Uint8Array(buf)); });
  }
  function vonBase64url(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var bin = atob(s), b = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b;
  }

  /* ---------- App-Zugang (29.10.2026): Link + Code, seit 13.11.2026 mit 12 Ziffern ----------
   * Der Link trägt Name, Laufzeit und Plan verschlüsselt (#z=…), der Code ist der Schlüssel: PBKDF2 (SHA-256) → AES-GCM.
   * Ohne Code lässt sich der Link nicht einfach lesen. 8 Ziffern ließen sich mit genug Rechenzeit durchprobieren, darum bekommen neue Codes 12 Ziffern
   * (1234-5678-9012). Alte 8-stellige Codes gelten weiter: Schlüssel und Prüfsumme entstehen wie bisher nur aus den Ziffern.
   * Dasselbe Verfahren für die Analyse, die der Kunde zurückschickt (DK-Analyse:…:Ende).
   * Aufbau: 1 Byte Art (1 = deflate-raw, 0 = roh; als AAD mitgeprüft) | 16 Byte Salz | 12 Byte IV | Geheimtext */
  var APP_RUNDEN = 250000;
  var APP_STELLEN = 12;          // neue Codes
  var APP_STELLEN_ALT = 8;       // Codes von vor dem 13.11.2026, gehen weiter
  function zufall(n) { var a = new Uint8Array(n); crypto.getRandomValues(a); return a; }
  function appCodeNormal(c) { return String(c || '').replace(/\D/g, ''); }
  function appCodeAnzeige(c) { var n = appCodeNormal(c); return n.length > 8 ? n.slice(0, 4) + '-' + n.slice(4, 8) + '-' + n.slice(8, 12) : n.slice(0, 4) + '-' + n.slice(4, 8); }
  function appCodeNeu(vergeben) {   // 12 Ziffern, gleich verteilt (nur Bytes unter 250); vergeben: Codes, die schon ein Kunde hat (kommt keiner doppelt vor)
    var schon = {};
    (vergeben || []).forEach(function (c) { var n = appCodeNormal(c); if (n) schon[n] = true; });
    for (var runde = 0; runde < 100; runde++) {
      var s = '';
      while (s.length < APP_STELLEN) { var a = zufall(32); for (var i = 0; i < a.length && s.length < APP_STELLEN; i++) if (a[i] < 250) s += a[i] % 10; }
      if (!schon[s]) return appCodeAnzeige(s);
    }
    throw new Error('kein freier Code');
  }
  function appCodeGueltig(c) { var l = appCodeNormal(c).length; return l === APP_STELLEN || l === APP_STELLEN_ALT; }
  var GRENZE = 4000000;   // größer ist kein echter Plan: Ein gefälschter Link soll das Handy nicht volllaufen lassen
  function strom(bytes, Art) {   // Art = CompressionStream oder DecompressionStream
    var leser = new Blob([bytes]).stream().pipeThrough(new Art('deflate-raw')).getReader(), teile = [], n = 0;
    function weiter() {
      return leser.read().then(function (r) {
        if (r.done) { var aus = new Uint8Array(n), p = 0; teile.forEach(function (t) { aus.set(t, p); p += t.length; }); return aus; }
        n += r.value.length;
        if (n > GRENZE) { leser.cancel(); throw new Error('zu groß'); }
        teile.push(r.value);
        return weiter();
      });
    }
    return weiter();
  }
  function appSchluessel(code, salz) {
    return crypto.subtle.importKey('raw', new TextEncoder().encode(appCodeNormal(code)), 'PBKDF2', false, ['deriveKey']).then(function (basis) {
      return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: salz, iterations: APP_RUNDEN, hash: 'SHA-256' }, basis, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function verpacken(code, daten) {
    var roh = new TextEncoder().encode(JSON.stringify(daten));
    var art = typeof CompressionStream === 'undefined' ? 0 : 1;
    var salz = zufall(16), iv = zufall(12);
    return Promise.all([art ? strom(roh, CompressionStream) : roh, appSchluessel(code, salz)]).then(function (r) {
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: new Uint8Array([art]) }, r[1], r[0]);
    }).then(function (c) {
      var g = new Uint8Array(c), alles = new Uint8Array(29 + g.length);
      alles[0] = art; alles.set(salz, 1); alles.set(iv, 17); alles.set(g, 29);
      return base64url(alles);
    });
  }
  function entpacken(code, text) {   // scheitert bei falschem Code oder kaputtem Link
    return Promise.resolve().then(function () {
      var b = vonBase64url(text);
      if (b.length < 46 || b[0] > 1) throw new Error('kaputt');
      return appSchluessel(code, b.slice(1, 17)).then(function (key) {
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(17, 29), additionalData: b.slice(0, 1) }, key, b.slice(29));
      }).then(function (roh) { roh = new Uint8Array(roh); return b[0] ? strom(roh, DecompressionStream) : roh; });
    }).then(function (roh) { return JSON.parse(new TextDecoder().decode(roh)); });
  }

  /* ---------- Echtheitssiegel (01.12.2026, Devin: „Login sicherer“) ----------
   * Die Trainer-Seite unterschreibt jeden Stand (Link #z=, Briefkasten, Vorschau #p=) mit ihrem geheimen Schlüssel (ECDSA P-256, WebCrypto).
   * Den geheimen Schlüssel gibt es nur in Devins Trainer-Seite. Die App kennt nur den öffentlichen Teil (kontakt.json „siegel“) und prüft damit.
   * Unterschrieben wird nicht der Link, sondern der Inhalt: kanon() schreibt die Daten immer gleich (Schlüssel sortiert), egal in welcher Reihenfolge sie ankamen.
   * Dazu kommen Art ('z' = Zugang mit Code, 'p' = Vorschau ohne Code), die Nummer des Schlüssels und eine Prüfsumme des Codes: Ein echter Stand
   * lässt sich so nicht mit einem anderen Code neu verschlüsseln und weiterreichen (umetikettieren).
   * Felder im Stand: siegel_nr = Nummer des Schlüssels, siegel = Unterschrift (64 Byte r‖s, base64url). Eigene Namen, weil der Plan schon ein Feld s hat (#p=).
   * Alte Apps und planSauber kennen die Felder nicht und lassen sie liegen.
   * Ergebnis der Prüfung: 'ok' (echt), 'ohne' (kein Siegel, oder die App kennt noch keinen Schlüssel), 'falsch' (verändert, fremder Schlüssel, anderer Code). */
  var SIEGEL_ALG = { name: 'ECDSA', namedCurve: 'P-256' }, SIEGEL_SIGN = { name: 'ECDSA', hash: 'SHA-256' };
  function kanon(v) {   // JSON mit sortierten Schlüsseln; was JSON.stringify weglässt (undefined, Funktionen), fehlt auch hier
    if (v === null || typeof v !== 'object') { var s = JSON.stringify(v); return s === undefined ? 'null' : s; }
    if (typeof v.toJSON === 'function') return kanon(v.toJSON());
    if (Array.isArray(v)) return '[' + v.map(function (x) { return x === undefined || typeof x === 'function' ? 'null' : kanon(x); }).join(',') + ']';
    return '{' + Object.keys(v).filter(function (k) { return v[k] !== undefined && typeof v[k] !== 'function'; }).sort()
      .map(function (k) { return JSON.stringify(k) + ':' + kanon(v[k]); }).join(',') + '}';
  }
  function siegelBindung(art, code) {   // 'z': Prüfsumme der Code-Ziffern (eigene Vorsilbe, nicht die des Briefkastens), 'p': ohne Code
    if (art !== 'z') return Promise.resolve('-');
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode('dk-siegel|' + appCodeNormal(code))).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  // ohne Prototyp: Ein Feld „__proto__“ (aus JSON.parse ein ganz normales Feld) bleibt so ein Feld und ist mit unterschrieben
  function ohneSiegel(d) { var r = Object.create(null); Object.keys(d).forEach(function (k) { if (k !== 'siegel' && k !== 'siegel_nr') r[k] = d[k]; }); return r; }
  function siegelText(art, i, bindung, d) { return new TextEncoder().encode('dk-siegel|1|' + art + '|' + i + '|' + bindung + '|' + kanon(ohneSiegel(d))); }
  // Trainer-Seite: Stand unterschreiben. schluessel = { i, privat (CryptoKey, nur 'sign') }. Gibt eine Kopie mit siegel_nr und siegel zurück.
  function siegeln(d, art, code, schluessel) {
    var rein = JSON.parse(JSON.stringify(d));   // genau das, was nach dem Verpacken in der App ankommt
    delete rein.siegel; delete rein.siegel_nr;
    return siegelBindung(art, code).then(function (bindung) {
      return crypto.subtle.sign(SIEGEL_SIGN, schluessel.privat, siegelText(art, schluessel.i, bindung, rein));
    }).then(function (sig) { rein.siegel_nr = schluessel.i; rein.siegel = base64url(new Uint8Array(sig)); return rein; });
  }
  var SIEGEL_CACHE = {};
  function siegelSchluessel(k) {   // öffentlicher Schlüssel aus { i, x, y } (JWK-Koordinaten), je Nummer nur einmal einlesen
    var id = k.i + '|' + k.x + '|' + k.y;
    if (!SIEGEL_CACHE[id]) SIEGEL_CACHE[id] = crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: k.x, y: k.y, ext: true }, SIEGEL_ALG, false, ['verify']);
    return SIEGEL_CACHE[id];
  }
  function siegelListeOk(liste) {   // was in kontakt.json stehen darf: Nummer 1–99, x und y je 43 Zeichen base64url
    return Array.isArray(liste) && liste.every(function (k) { return k && Number.isInteger(k.i) && k.i >= 1 && k.i <= 99 && /^[A-Za-z0-9_-]{43}$/.test(k.x || '') && /^[A-Za-z0-9_-]{43}$/.test(k.y || ''); });
  }
  // App: Siegel prüfen, BEVOR irgendetwas aus dem Stand benutzt wird (vor planSauber). liste = öffentliche Schlüssel aus kontakt.json
  function siegelPruefen(d, art, code, liste) {
    return Promise.resolve().then(function () {
      if (!d || typeof d !== 'object' || Array.isArray(d)) return 'falsch';
      if (!siegelListeOk(liste) || !liste.length) return 'ohne';   // App ohne Schlüssel: kann nicht prüfen
      if (d.siegel === undefined && d.siegel_nr === undefined) return 'ohne';
      if (typeof d.siegel !== 'string' || !/^[A-Za-z0-9_-]{86}$/.test(d.siegel) || !Number.isInteger(d.siegel_nr)) return 'falsch';
      var k = liste.filter(function (x) { return x.i === d.siegel_nr; })[0];
      if (!k) return 'falsch';
      return Promise.all([siegelSchluessel(k), siegelBindung(art, code)]).then(function (r) {
        return crypto.subtle.verify(SIEGEL_SIGN, r[0], vonBase64url(d.siegel), siegelText(art, d.siegel_nr, r[1], d));
      }).then(function (echt) { return echt ? 'ok' : 'falsch'; });
    }).catch(function () { return 'falsch'; });
  }

  /* ---------- Siegel am Training (11.12.2026, Restfunde) ----------
   * Die App schickt ein Training (DK-Lauf) über den Kunden-Eingang. Die Kunden-Nummer darin (p) kann jeder abtippen, der sie kennt. Darum trägt das Training
   * ein Siegel: HMAC-SHA-256 über kanon(Training ohne siegel), Schlüssel aus dem Zugangs-Code (PBKDF2 wie beim Link, Salz mit der Kunden-Nummer).
   * Den Code kennen nur die App des Kunden und Devins Trainer-Seite. Ein Siegel macht den Code nicht leichter zu erraten als der Link selbst.
   * Das Login-Siegel oben geht nur Trainer → App (die App hat nur den öffentlichen Schlüssel), für App → Trainer taugt es nicht.
   * Feld im Training: siegel (43 Zeichen base64url). Ohne Siegel (alte App, WhatsApp, Mail-App) ordnet Devin das Training selbst zu. */
  var LAUF_SCHLUESSEL = Object.create(null);
  function laufSchluessel(code, p) {   // je Code und Kunden-Nummer nur einmal rechnen (PBKDF2 dauert)
    var id = appCodeNormal(code) + '|' + p;
    if (!LAUF_SCHLUESSEL[id]) {
      LAUF_SCHLUESSEL[id] = crypto.subtle.importKey('raw', new TextEncoder().encode(appCodeNormal(code)), 'PBKDF2', false, ['deriveKey']).then(function (basis) {
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: new TextEncoder().encode('dk-lauf-siegel|1|' + p), iterations: APP_RUNDEN, hash: 'SHA-256' }, basis,
          { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign', 'verify']);
      });
      LAUF_SCHLUESSEL[id].catch(function () { delete LAUF_SCHLUESSEL[id]; });
    }
    return LAUF_SCHLUESSEL[id];
  }
  function laufSiegelForm(r, code) { return !!r && typeof r === 'object' && !Array.isArray(r) && typeof r.p === 'string' && /^k[A-Za-z0-9]{1,16}$/.test(r.p) && appCodeGueltig(code); }
  function laufSiegelText(r) {   // ohne Prototyp wie bei ohneSiegel: ein Feld „__proto__“ bleibt ein Feld und ist mit gesiegelt
    var o = Object.create(null); Object.keys(r).forEach(function (k) { if (k !== 'siegel') o[k] = r[k]; });
    return new TextEncoder().encode('dk-lauf|1|' + kanon(o));
  }
  // App: Siegel für ein Training, genau so, wie es als JSON verschickt wird (vorher einmal JSON.parse(JSON.stringify(r))). Promise → 43 Zeichen
  function laufSiegeln(r, code) {
    return Promise.resolve().then(function () {
      if (!laufSiegelForm(r, code)) throw new Error('kein Training mit Kunden-Nummer oder kein Code');
      return laufSchluessel(code, r.p);
    }).then(function (key) { return crypto.subtle.sign('HMAC', key, laufSiegelText(r)); }).then(function (sig) { return base64url(new Uint8Array(sig)); });
  }
  // Trainer-Seite: true nur, wenn das Siegel mit diesem Code genau zu diesem Training passt (Kunden-Nummer und jeder Wert mit gesiegelt). Nie ein Fehler, sonst false
  function laufSiegelPruefen(r, code) {
    return Promise.resolve().then(function () {
      if (!laufSiegelForm(r, code) || typeof r.siegel !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(r.siegel)) return false;
      return laufSchluessel(code, r.p).then(function (key) { return crypto.subtle.verify('HMAC', key, vonBase64url(r.siegel), laufSiegelText(r)); });
    }).then(function (ok) { return ok === true; }, function () { return false; });
  }

  /* ---------- Plan aus einem Link prüfen (Sicherheitsprüfung 4.11.2026) ----------
   * Ein Link kann gefälscht sein: Durch kommt nur, was die Form eines echten Plans hat. Angezeigt wird ohnehin nur als Text,
   * hier geht es darum, dass falsche Typen die App nicht abstürzen lassen und riesige Zahlen sie nicht lahmlegen.
   * Neues Feld in planKompakt? Dann auch hier eintragen, sonst stoppt kunden-app/sicherheit-pruefen.js das Veröffentlichen. */
  function idOk(v) { return typeof v === 'string' && /^[A-Za-z][A-Za-z0-9_-]{0,40}$/.test(v) && !(v in {}); }
  function text(v, n) { return typeof v === 'string' ? v.slice(0, n) : typeof v === 'number' && isFinite(v) ? String(v) : ''; }
  function liste(v, n) { return Array.isArray(v) ? v.slice(0, n) : []; }
  function texte(v, n, l) { return liste(v, n).filter(function (x) { return typeof x === 'string'; }).map(function (x) { return x.slice(0, l); }); }
  function zahl(v, von, bis) { return typeof v === 'number' && isFinite(v) ? Math.min(bis, Math.max(von, v)) : undefined; }
  function zahlen(v, von, bis) {   // Wiederholungen, RIR, Pause: [von, bis]
    var a = liste(Array.isArray(v) ? v : [v], 4).map(function (x) { return zahl(x, von, bis); }).filter(function (x) { return x !== undefined; });
    return a.length ? a : undefined;
  }
  function datum(v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : ''; }
  /* ---------- Nährwerte im Plan (23.11.2026, Feld e) ----------
   * Für „Deine Nährwerte“ in der App und für Status (neues Gewicht → neue Werte). Nur, wenn die Rechnung Zahlen gibt (keine Sperre wie Essstörung).
   * Kein Alter, keine Größe, kein Geschlecht: jk sagt, wie sich das Kalorienziel je kg ändert. Kurze Schlüssel wie im übrigen Plan:
   *   v 1 · kc Kalorienziel kcal/Tag · er Bedarf (Erhaltung) · ar d|p|e (Defizit, Plus, Erhaltung) · rk 1 = „Bedarf statt Plus“ · jk kcal je kg Gewicht
   *   ew [g, g] Eiweiß pro Tag · ek [g/kg, g/kg] Eiweiß je kg Bezugsgewicht · eb Bezugsgewicht Eiweiß (bei Übergewicht kleiner als kg) · ft Fett g · fm Fett mindestens g
   *   kh Kohlenhydrate g · tr Trinken ml (Mindestmenge) · kg Gewicht der Analyse · sc [[id, Text], …] die 2 ersten Schritte
   *   hd { e, g, k, f, m, a } Hand-Portionen pro Mahlzeit (Eiweiß, Gemüse, Kohlenhydrate, Fett, Mahlzeiten am Tag, Satz zum Anpassen), nur für alle, die nicht zählen */
  function ernaehrungKompakt(er, kunde) {
    if (!er || er.status !== 'zahlen' || !er.kalorien || !er.kalorien.ziel) return undefined;
    var k = er.kalorien, e = { v: 1, kc: k.ziel, er: k.erhaltung, ar: k.art === 'defizit' ? 'd' : k.art === 'plus' ? 'p' : 'e' };
    if (k.rekomposition) e.rk = 1;
    if (typeof k.je_kg === 'number') e.jk = k.je_kg;
    if (er.eiweiss) { e.ew = er.eiweiss.g_tag; e.ek = er.eiweiss.g_pro_kg; e.eb = er.eiweiss.bezug_kg; }
    if (er.fett_g) e.ft = er.fett_g;
    if (er.fett_min_g) e.fm = er.fett_min_g;
    if (er.kohlenhydrate_g) e.kh = er.kohlenhydrate_g;
    if (er.trinken_ml) e.tr = er.trinken_ml;
    if (+kunde.gewicht_kg) e.kg = +kunde.gewicht_kg;
    if ((er.schritte || []).length) e.sc = er.schritte.slice(0, 2).map(function (s) { return [s.id, s.text]; });
    if (er.hand && er.hand.pro_mahlzeit) { var p = er.hand.pro_mahlzeit; e.hd = { e: p.eiweiss, g: p.gemuese, k: p.kohlenhydrate, f: p.fett, m: er.hand.mahlzeiten }; if (er.hand.anpassen) e.hd.a = er.hand.anpassen; }
    // Essen in der App (26.11.2026): ju = unter 18 (dann nur Teller, kein Zählen), zf = Devin hat Zählen trotzdem freigegeben (nur zum Bedarf, nie mit Minus)
    if (kunde.alter != null && kunde.alter !== '' && +kunde.alter < 18) e.ju = 1;
    if (kunde.alter != null && kunde.alter !== '' && isFinite(+kunde.alter) && +kunde.alter >= 18) e.vj = 1;   // volljährig (Stufe 2g, Devin 30.11.: „Ja, Zeichen im Plan“): Sauna-Uhr im Gym nur ab 18. Nicht er: er ist schon der Energiebedarf (kcal)
    if (kunde.essen_zaehlen_frei === true) e.zf = 1;
    return e;
  }
  function ernaehrungSauber(e) {   // Feld e beim Einlesen in der App: nur Zahlen in sinnvollen Grenzen, Texte begrenzt, sonst weg
    if (!e || typeof e !== 'object' || e.v !== 1 || typeof e.kc !== 'number' || !(e.kc >= 800 && e.kc <= 8000)) return undefined;
    var aus = { v: 1, kc: Math.round(e.kc) };
    var paar = function (x, von, bis) { return Array.isArray(x) && x.length === 2 && x.every(function (y) { return typeof y === 'number' && isFinite(y) && y >= von && y <= bis; }) && x[0] <= x[1] ? [x[0], x[1]] : undefined; };
    if (typeof e.er === 'number' && e.er >= 800 && e.er <= 8000) aus.er = Math.round(e.er);
    if (e.ar === 'd' || e.ar === 'p' || e.ar === 'e') aus.ar = e.ar;
    if (e.rk === 1) aus.rk = 1;
    if (typeof e.jk === 'number' && e.jk >= 0 && e.jk <= 100) aus.jk = Math.round(e.jk * 10) / 10;
    var ew = paar(e.ew, 0, 600), ek = paar(e.ek, 0, 4);
    if (ew) aus.ew = ew;
    if (ek) aus.ek = ek;
    var kgOk = function (v) { return typeof v === 'number' && v >= 20 && v <= 400; };   // Reihenfolge wie in ernaehrungKompakt
    if (kgOk(e.eb)) aus.eb = Math.round(e.eb * 10) / 10;
    ['ft', 'fm', 'kh'].forEach(function (s) { if (typeof e[s] === 'number' && e[s] > 0 && e[s] <= 1500) aus[s] = Math.round(e[s]); });
    if (typeof e.tr === 'number' && e.tr > 0 && e.tr <= 8000) aus.tr = Math.round(e.tr);
    if (kgOk(e.kg)) aus.kg = Math.round(e.kg * 10) / 10;
    if (Array.isArray(e.sc)) {
      var sc = e.sc.slice(0, 2).filter(function (x) { return Array.isArray(x) && typeof x[0] === 'string' && /^[a-z_]{2,30}$/.test(x[0]) && typeof x[1] === 'string' && x[1]; }).map(function (x) { return [x[0], x[1].slice(0, 300)]; });
      if (sc.length) aus.sc = sc;
    }
    if (e.hd && typeof e.hd === 'object') {
      var hd = {};
      ['e', 'g', 'k', 'f'].forEach(function (s) { if (typeof e.hd[s] === 'number' && e.hd[s] >= 0 && e.hd[s] <= 6) hd[s] = e.hd[s]; });
      if (Number.isInteger(e.hd.m) && e.hd.m >= 1 && e.hd.m <= 8) hd.m = e.hd.m;
      if (typeof e.hd.a === 'string' && e.hd.a) hd.a = e.hd.a.slice(0, 300);
      if (['e', 'g', 'k', 'f'].every(function (s) { return s in hd; })) aus.hd = hd;
    }
    if (e.ju === 1) aus.ju = 1;   // unter 18 (26.11.2026, Essen)
    if (e.vj === 1 && e.ju !== 1) aus.vj = 1;   // volljährig (Stufe 2g, Sauna-Uhr); nie zusammen mit ju
    if (e.zf === 1) aus.zf = 1;   // Zählen von Devin freigegeben
    return aus;
  }
  function planSauber(p) {
    if (!p || typeof p !== 'object' || p.v !== 1 || !Array.isArray(p.t) || !p.t.length) return null;
    if (!p.t.every(function (t) { return t && typeof t === 'object' && Array.isArray(t.u); })) return null;
    var aus = {
      v: 1, n: text(p.n, 120), z: text(p.z, 60), l: typeof p.l === 'number' ? zahl(p.l, 0, 9) : text(p.l, 20), m: Number.isInteger(p.m) ? zahl(p.m, 1, 15) : undefined, s: text(p.s, 120), d: datum(p.d),
      w: liste(p.w, 104).filter(function (x) { return x === 'e' || x === 'a' || x === 'd'; }),
      ft: liste(p.ft, 7).filter(function (x) { return x === Math.floor(x) && x >= 0 && x < 7; }),
      t: p.t.slice(0, 14).map(function (t) {
        var tag = { n: text(t.n, 200), m: zahl(t.m, 0, 600), u: t.u.slice(0, 40).filter(function (u) { return u && typeof u === 'object'; }).map(function (u) {
          var o = { i: typeof u.i === 'string' && idOk(u.i) ? u.i : 'eigene', s: Math.round(zahl(u.s, 1, 20) || 1), w: zahlen(u.w, 0, 1000), r: zahlen(u.r, -1, 20), p: zahlen(u.p, 0, 3600) };
          if (u.e === 'sek') o.e = 'sek';
          if (u.j) o.j = 1;
          if (u.x) o.x = text(u.x, 400);
          if (u.at === 1 || u.at === 2) o.at = u.at;
          if (u.nm) o.nm = text(u.nm, 160);
          if (Array.isArray(u.b)) {   // „Angepasst wegen …“: Nummer der Beschwerde in bs und Grund, nur als Text
            var nb = Array.isArray(p.bs) ? Math.min(p.bs.length, 8) : 0;
            var ang = u.b.slice(0, 4).filter(function (x) { return Array.isArray(x) && x[0] === Math.floor(x[0]) && x[0] >= 0 && x[0] < nb && typeof x[1] === 'string' && x[1]; }).map(function (x) { return [x[0], text(x[1], 300)]; });
            if (ang.length) o.b = ang;
          }
          if (Array.isArray(u.y)) {   // „Angepasst an dich“ (14.11.2026): nur Texte
            var y = u.y.slice(0, 2).filter(function (x) { return typeof x === 'string' && x; }).map(function (x) { return text(x, 200); }).filter(Boolean);
            if (y.length) o.y = y;
          }
          if (Array.isArray(u.a)) {   // sichere Ersatzübungen aus der Trainer-Seite (engine.js → wechselDaten)
            var ers = u.a.slice(0, 8).filter(function (x) { return x && typeof x === 'object' && typeof x.i === 'string' && idOk(x.i); }).map(function (x) {
              var e = { i: x.i, w: zahlen(x.w, 0, 1000), r: zahlen(x.r, -1, 20), p: zahlen(x.p, 0, 3600) };
              if (x.e === 'sek') e.e = 'sek';
              if (x.j) e.j = 1;
              return e;
            });
            if (ers.length) { o.a = ers; var rt = Math.min(ers.length, Math.round(zahl(u.rt, 0, 8) || 0)); if (rt) o.rt = rt; }
          }
          return o;
        }) };
        if (t.a && typeof t.a === 'object') tag.a = { d: zahl(t.a.d, 0, 120), u: liste(t.a.u, 30).filter(Array.isArray).map(function (x) { return [text(x[0], 200), text(x[1], 120)]; }) };
        if (t.c && typeof t.c === 'object') { var cm = zahlen(t.c.m, 0, 180), ch = zahlen(t.c.h, 0, 180); if (cm) { tag.c = { m: cm }; if (ch) tag.c.h = ch; } }   // Ausdauer-Block (02.12.2026): nur Minuten
        return tag;
      }),
      pr: text(p.pr, 6000), dl: text(p.dl, 6000), h: texte(p.h, 60, 1500), ab: texte(p.ab, 40, 600),
      ar: liste(p.ar, 40).filter(function (r) { return r && typeof r === 'object'; }).map(function (r) { return { t: text(r.t, 200), x: text(r.x, 3000) }; }),
      sh: text(p.sh, 6000), ki: text(p.ki, 6000)
    };
    if (idOk(p.id)) aus.id = p.id;
    if (datum(p.importiert)) aus.importiert = datum(p.importiert);
    if (Array.isArray(p.wf)) { var wf = texte(p.wf, 8, 200); if (wf.length) aus.wf = wf; }
    if (Array.isArray(p.bs)) { var bs = liste(p.bs, 8).map(function (x) { return typeof x === 'string' ? x.slice(0, 120) : ''; }); if (bs.some(Boolean)) aus.bs = bs; }
    var nw = ernaehrungSauber(p.e); if (nw) aus.e = nw;   // Nährwerte (23.11.2026)
    if (p.au && typeof p.au === 'object') {   // Ausdauer-Block (02.12.2026): nur Texte und die Woche, ab der es Intervalle gibt
      aus.au = { n: text(p.au.n, 80), x: text(p.au.x, 300), i: text(p.au.i, 600), s: text(p.au.s, 300) };
      if (p.au.hn) { aus.au.hn = text(p.au.hn, 80); aus.au.hp = text(p.au.hp, 900); aus.au.hi = text(p.au.hi, 600); aus.au.hw = Math.round(zahl(p.au.hw, 1, 52) || 1); aus.au.hv = text(p.au.hv, 400); }
    }
    if (p.tc && typeof p.tc === 'object') aus.tc = { b: p.tc.b === 1 ? 1 : 0, z: p.tc.z === 1 ? 1 : 0 };   // Tages-Check (A-Lizenz 01.12.2026): nur 0 oder 1
    var pgS = steigerungSauber(p.pg); if (pgS) aus.pg = pgS;   // Steigerungs-Vorschlag (11.12.2026)
    if (Array.isArray(p.wh)) { var wh = p.wh.slice(0, 3).filter(function (x) { return typeof x === 'string' && x; }).map(function (x) { return text(x, 300); }).filter(Boolean); if (wh.length) aus.wh = wh; }   // „Wenn es hakt“: nur Texte
    if (Array.isArray(p.zl)) { var zl = p.zl.slice(0, 2).filter(function (x) { return typeof x === 'string' && x; }).map(function (x) { return text(x, 200); }).filter(Boolean); if (zl.length) aus.zl = zl; }   // „Dein Ziel“: Verhaltens- und Übungsziel, nur Texte
    return aus;
  }

  /* ---------- Analyse vom Kunden (29.10.2026) ----------
   * Der Kunde füllt in der App die Anamnese (ohne Trainer-Felder) und den Gesundheits-Check aus und schickt beides verschlüsselt an Devin.
   * Übernehmen: nur bekannte Felder mit passenden Werten. Gesundheit nur strenger: ein Ja oder „Weiß nicht“ bleibt,
   * Beschwerden und Zielgruppen kommen nur dazu. Level, ärztliche Freigabe und Eltern-Einwilligung setzt nur Devin.
   * Seit 06.11.2026 auch die Seite „Analyse für dich“ in Fassung 11 (Grunddaten, bis zu 5 Ziele, Gesundheits-Check, Einwilligung):
   * Name, Alter und Geschlecht nur, solange Devin noch nichts eingetragen hat (grunddaten_offen), und gesundheit_offen sperrt den Plan,
   * bis jede Frage beantwortet ist, die für diesen Kunden gilt. */
  var NUR_TRAINER = ['level', 'notizen_coach', 'schwerpunkt', 'saetze_max'];   // schwerpunkt seit 01.11.2026: setzt Devin, nie der Kunde
  var ZG_NUR_TRAINER = ['einsteiger_erwachsene', 'frauen'];   // ergeben sich aus Erfahrung und Geschlecht, hakt Devin an
  var GRUND = ['name', 'alter', 'geschlecht'];   // davon hängen Eltern-Einwilligung und die Fragen nur für Frauen ab
  function nurTrainer(f) { return NUR_TRAINER.indexOf(f.id) >= 0 || /nur für Devin|trägt Devin/.test(f.label || ''); }
  function analyseAbschnitte(abschnitte) {
    return (abschnitte || []).map(function (a) { return { id: a.id, titel: a.titel, felder: (a.felder || []).filter(function (f) { return !nurTrainer(f); }) }; })
      .filter(function (a) { return a.felder.length; });
  }
  function istJa(v) { return v === true || v === 'weiss_nicht'; }
  // Wie frageAktiv in engine.js: Folgefragen nur nach Ja oder „Weiß nicht“, Fragen nur für Frauen nur bei weiblich
  function frageAktiv(k, f) {
    var n = f.nur_wenn;
    if (!n) return true;
    if (n.frage_ja && !istJa((k.screening || {})[n.frage_ja])) return false;
    if (n.geschlecht && !(n.geschlecht === 'w' ? k.geschlecht === 'weiblich' : k.geschlecht === 'maennlich')) return false;
    return true;
  }
  function checkOffen(k, screening) { return (screening || []).filter(function (f) { return frageAktiv(k, f) && (k.screening || {})[f.id] === undefined; }).length; }
  function zeitOk(t) { t = +t; return t > 1e12 && t < 1e14 ? t : Date.now(); }   // 2001 bis 5138: alles andere ist kein echter Zeitpunkt (und toISOString stürzte ab)
  function feldWert(f, v) {   // undefined = nicht übernehmen
    if (v == null || v === '') return undefined;
    if (f.typ === 'text' || f.typ === 'lang') { var s = String(v).trim().slice(0, f.typ === 'lang' ? 2000 : 300); return s || undefined; }
    if (f.typ === 'zahl') { var n = Number(v); return !isFinite(n) || (f.min != null && n < f.min) || (f.max != null && n > f.max) ? undefined : n; }
    if (f.typ === 'ja_nein') return v === true || v === false ? v : undefined;
    var opts = f.optionen || [];
    var finde = function (x) { for (var i = 0; i < opts.length; i++) if (String(opts[i].wert) === String(x)) return opts[i]; return null; };
    if (f.typ === 'auswahl') { var o = finde(v); return o ? o.wert : undefined; }
    if (f.typ === 'mehrfach') {   // „Keine“ (exklusiv) nur, wenn sonst nichts gewählt ist
      var liste = [], ex = null;
      [].concat(v).forEach(function (x) { var o = finde(x); if (!o) return; if (o.exklusiv) ex = o.wert; else if (liste.indexOf(o.wert) < 0) liste.push(o.wert); });
      if (f.max_wahl > 0 && liste.length > f.max_wahl) liste = liste.slice(0, f.max_wahl);   // Höchstzahl (z. B. Wunsch-Muskeln, 24.11.2026)
      return liste.length ? liste : ex != null ? [ex] : undefined;
    }
    return undefined;
  }
  // wissen = { abschnitte (Anamnese), screening (Fragen), zielgruppen (ids) }
  var VORLAGEN_KUNDE = { bb_maschinen: 'maschinen', bb_frei: 'frei', bb_gemischt: 'alle', athletik: 'alle', beweglichkeit: 'alle', ausdauer: 'alle' };   // seit 02.12.2026 auch die drei Vorlagen mit eigenem Aufbau (Generator: vorlage_kunde)   // Plan aus Vorlage (02.12.2026): Vorlage → Geräte im Gym
  function analyseUebernehmen(k, antwort, wissen) {
    var r = { felder: 0, gesundheit: 0, strenger: 0 };
    var a = (antwort && antwort.a) || {}, s = (antwort && antwort.s) || {}, hat = Object.prototype.hasOwnProperty;
    var v11 = !!antwort && antwort.v === 11, grundFrei = v11 && !!k.grunddaten_offen, zeit = zeitOk(antwort && antwort.t);
    analyseAbschnitte(wissen.abschnitte).forEach(function (ab) {
      ab.felder.forEach(function (f) {
        // Name, Alter und Geschlecht, die Devin schon eingetragen hat, ändert keine Kundennachricht: Davon hängen Eltern-Einwilligung und Gesundheitsfragen ab.
        // Ausnahme Fassung 11: Der Kunde kommt frisch aus dem Eingang (grunddaten_offen), Devin hat noch nichts eingetragen, die Analyse bringt die Grunddaten selbst mit.
        if (!hat.call(a, f.id) || (GRUND.indexOf(f.id) >= 0 && !grundFrei && k[f.id] != null && k[f.id] !== '')) return;
        var v = feldWert(f, a[f.id]);
        if (v === undefined) return;
        if (f.id === 'beschwerden') {
          var alt = [].concat(k.beschwerden || []).filter(function (x) { return x !== 'keine'; });
          var neu = v.filter(function (x) { return x !== 'keine'; });
          alt.forEach(function (x) { if (neu.indexOf(x) < 0) { neu.push(x); r.strenger++; } });
          if (neu.length) v = neu;
        }
        k[f.id] = v; r.felder++;
      });
    });
    k.screening = k.screening || {};
    (wissen.screening || []).forEach(function (f) {
      if (!hat.call(s, f.id)) return;
      var v = s[f.id];
      if (v !== true && v !== false && v !== 'weiss_nicht') return;
      if (v === false && istJa(k.screening[f.id])) { r.strenger++; return; }
      k.screening[f.id] = v; r.gesundheit++;
    });
    var bekannt = (wissen.zielgruppen || []).filter(function (id) { return ZG_NUR_TRAINER.indexOf(id) < 0; });
    [].concat((antwort && antwort.zg) || []).forEach(function (id) {
      if (bekannt.indexOf(id) >= 0 && [].concat(k.zielgruppen || []).indexOf(id) < 0) k.zielgruppen = [].concat(k.zielgruppen || [], [id]);
    });
    r.offen = checkOffen(k, wissen.screening);
    // Plan aus Vorlage (02.12.2026): Die App schickt die gewählte Vorlage mit. Gemerkt wird sie beim Kunden (vorlage_kunde), die Geräte nur, wenn Devin noch keine eingetragen hat.
    if (v11 && hat.call(VORLAGEN_KUNDE, a.vorlage)) {
      k.vorlage_kunde = a.vorlage; r.felder++;
      if (!k.geraete && k.ort !== 'zuhause') k.geraete = VORLAGEN_KUNDE[a.vorlage];
    }
    if (v11) {
      // Grunddaten vollständig: ab jetzt ändert sie keine Nachricht mehr (wie bei allem, was Devin selbst einträgt)
      if (grundFrei && GRUND.every(function (id) { return k[id] != null && k[id] !== ''; })) delete k.grunddaten_offen;
      // Offener Check sperrt den Plan. Gelöscht wird die Marke nie: Bei vollständigem Check sperrt sie nichts, eine spätere Folgefrage bleibt so aber Pflicht.
      if (r.offen) k.gesundheit_offen = true;
      // Einwilligung nur festhalten. eltern_einwilligung (schriftlich, für die Engine) setzt weiter nur Devin.
      var e = (antwort && antwort.e) || {};
      if (e.einwilligung === true) k.einwilligung = e.eltern === true ? { am: new Date(zeit).toISOString(), eltern: true } : { am: new Date(zeit).toISOString() };
    }
    var vorher = k.analyse || {};   // kommt danach nur der Gesundheits-Check (App-Link a: 3), bleibt die Zahl der Angaben stehen
    k.analyse = { am: new Date(zeit).toISOString(), felder: r.felder || vorher.felder || 0, gesundheit: r.gesundheit || vorher.gesundheit || 0 };
    return r;
  }

  /* ---------- Analyse von der Seite „Analyse für dich“ (31.10.2026, Fassung 11 seit 06.11.2026) ----------
   * Fassung 10: die 10 Antworten per WhatsApp als lesbarer Text plus Zeile DK-Analyse10:…:Ende (JSON, base64url, nicht verschlüsselt: kein Code, kein Name).
   * Fassung 11: erst „Über dich“ (g), dann bis zu 5 Ziele (a.ziele) und die Fragen (a), der Gesundheits-Check (s: ja, nein, unsicher) und die Einwilligung (e),
   *   per E-Mail an Devin (WhatsApp als zweiter Weg), Zeile DK-Analyse11:…:Ende. Kommt so heraus, wie analyseUebernehmen es nimmt: { v: 11, t, a, s, e },
   *   aus den Zielen wird ziel (das erste, für den Generator) und ziele_weitere. Ohne Einwilligung: null (dann keine Gesundheitsdaten übernehmen).
   * Hier nur lesen; übernommen wird wie jede Analyse mit analyseUebernehmen (nur bekannte Felder, gültige Werte).
   * Umbrüche und Leerzeichen im Code stören nicht: Mail-Programme und WhatsApp brechen lange Zeilen um. */
  var S_WERT = { ja: true, nein: false, unsicher: 'weiss_nicht' };
  var G_FELDER = ['name', 'alter', 'geschlecht', 'groesse_cm', 'gewicht_kg', 'beruf'];
  var NICHT_AUS_A = G_FELDER.concat(['ziel', 'ziele', 'ziele_weitere', 'mail', '__proto__', 'constructor', 'prototype']);   // Grunddaten nur aus g, Ziele nur aus der Liste
  function objekt(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function analyseSeiteLesen(text) {
    var m = /DK-Analyse(10|11):([A-Za-z0-9_-]+):Ende/.exec(String(text || '').replace(/\s+/g, ''));
    if (!m || m[2].length > 200000) return null;   // eine echte Analyse hat ein paar KB
    var d;
    try { d = JSON.parse(new TextDecoder().decode(vonBase64url(m[2]))); } catch (e) { return null; }
    if (!objekt(d) || !objekt(d.a) || d.v !== +m[1]) return null;
    if (d.v === 10) return { v: 10, t: zeitOk(d.t), a: d.a };
    if (!objekt(d.g) || !objekt(d.e) || d.e.einwilligung !== true) return null;
    var a = {}, s = {}, ziele = [], hat = Object.prototype.hasOwnProperty;
    Object.keys(d.a).forEach(function (id) { if (NICHT_AUS_A.indexOf(id) < 0) a[id] = d.a[id]; });
    G_FELDER.forEach(function (id) { if (hat.call(d.g, id)) a[id] = d.g[id]; });
    (Array.isArray(d.a.ziele) ? d.a.ziele : []).forEach(function (z) { if (typeof z === 'string' && z && ziele.indexOf(z) < 0 && ziele.length < 5) ziele.push(z); });
    if (ziele.length) a.ziel = ziele[0];
    if (ziele.length > 1) a.ziele_weitere = ziele.slice(1);
    if (objekt(d.s)) Object.keys(d.s).forEach(function (id) { if (/^[a-z0-9_]{1,60}$/.test(id) && id !== '__proto__' && typeof d.s[id] === 'string' && hat.call(S_WERT, d.s[id])) s[id] = S_WERT[d.s[id]]; });
    var r = { v: 11, t: zeitOk(d.t), a: a, s: s, e: d.e.eltern === true ? { einwilligung: true, eltern: true } : { einwilligung: true } };
    // E-Mail für den Zugang (22.11.2026, Senden-Knopf): Die Analyse kommt dann aus Devins eigenem Konto, die Adresse des Kunden steht hier (und im Reply-To). Nur gültig und klein geschrieben
    var mail = typeof d.g.mail === 'string' ? d.g.mail.trim().toLowerCase() : '';
    if (mail.length <= 120 && /^[^\s@<>()",;:\\]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(mail)) r.mail = mail;
    return r;
  }

  var API = { planKompakt: planKompakt, planCode: planCode, base64url: base64url, kundenId: kundenId,
    appCodeNeu: appCodeNeu, appCodeNormal: appCodeNormal, appCodeGueltig: appCodeGueltig, appCodeAnzeige: appCodeAnzeige,
    verpacken: verpacken, entpacken: entpacken, kanon: kanon, siegeln: siegeln, siegelPruefen: siegelPruefen, siegelListeOk: siegelListeOk, analyseAbschnitte: analyseAbschnitte, analyseUebernehmen: analyseUebernehmen,
    analyseSeiteLesen: analyseSeiteLesen, ZG_NUR_TRAINER: ZG_NUR_TRAINER, planSauber: planSauber, idOk: idOk,
    ausDeflate: function (b) { return strom(b, DecompressionStream); } };
  API.laufSiegeln = laufSiegeln; API.laufSiegelPruefen = laufSiegelPruefen;   // Siegel am Training (11.12.2026, Restfunde)
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.DKKompakt = API;
})(this);
