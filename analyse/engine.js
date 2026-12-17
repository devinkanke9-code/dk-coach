/* DK Coach — Plan-Generator.
 * Rechnet regelbasiert aus Kundendaten + Wissensbasis einen Trainingsplan.
 * Jede Zahl kommt aus der Wissensbasis (wissen/daten). Fehlt etwas, meldet der
 * Generator das, statt einen Wert zu erfinden. Läuft im Browser (window.DKEngine)
 * und in Node (module.exports) — gleiche Datei.
 */
(function (root) {
  'use strict';

  var GELENKE = ['knie', 'huefte', 'lws', 'schulter', 'ellbogen', 'handgelenk'];
  var GYM_AUSRUESTUNG = ['koerpergewicht', 'band', 'kurzhantel', 'kettlebell', 'langhantel', 'sz_stange',
    'maschine', 'kabel', 'smith', 'bank', 'klimmzugstange', 'dipstation', 'box'];
  // Beschwerden aus dem Formular → Gelenk-Schlüssel der Übungsdatenbank
  var BESCHWERDE_GELENK = { knie: 'knie', schulter: 'schulter', ruecken: 'lws', huefte: 'huefte', ellbogen: 'ellbogen', handgelenk: 'handgelenk' };
  var LEVEL_NAME = { 1: 'Einstieg', 2: 'Grundlagen', 3: 'Fortgeschritten', 4: 'Erfahren', 5: 'Profi' };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function mitte(r) { return Array.isArray(r) ? (r[0] + r[r.length - 1]) / 2 : r; }
  function arr(x) { return Array.isArray(x) ? x : (x == null ? [] : [x]); }
  function parseMax(v) {
    if (typeof v === 'number') return v;
    var m = /max\s*(\d)/.exec(String(v || ''));
    return m ? +m[1] : 2;
  }
  // Level-Angaben: [a, b] = Bereich a bis b, längere Listen = einzelne Level
  function imLevel(liste, l) {
    var a = arr(liste);
    if (!a.length) return true;
    if (a.length === 2) return l >= a[0] && l <= a[1];
    return a.indexOf(l) >= 0;
  }
  function bmi(k) { return k.gewicht_kg && k.groesse_cm ? k.gewicht_kg / Math.pow(k.groesse_cm / 100, 2) : null; }

  /* ---------- 1. Screening ---------- */
  // Antworten: true = Ja, false = Nein, 'weiss_nicht' zählt wie Ja (PAR-Q+)
  function ja(k, id) { var v = k.screening && k.screening[id]; return v === true || v === 'weiss_nicht'; }
  function frageAktiv(k, f) {
    var n = f.nur_wenn;
    if (!n) return true;
    if (n.frage_ja && !ja(k, n.frage_ja)) return false;
    if (n.geschlecht && !(n.geschlecht === 'w' ? k.geschlecht === 'weiblich' : k.geschlecht === 'maennlich')) return false;
    return true;
  }
  function bedingungErfuellt(k, b) {
    var b2 = bmi(k);
    if (b.alter_min != null && !(k.alter != null && k.alter >= b.alter_min)) return false;
    if (b.alter_max != null && !(k.alter != null && k.alter <= b.alter_max)) return false;
    if (b.bmi_min != null && !(b2 != null && b2 >= b.bmi_min)) return false;
    if (b.ja_alle && !arr(b.ja_alle).every(function (id) { return ja(k, id); })) return false;
    if (b.ja_eine_von && !arr(b.ja_eine_von).some(function (id) { return ja(k, id); })) return false;
    if (b.ja_mindestens != null && arr(b.aus).filter(function (id) { return ja(k, id); }).length < b.ja_mindestens) return false;
    return true;
  }
  function pruefeScreening(W, k) {
    var res = { stopp: [], anpassen: [], hinweis: [], zielgruppen: [], beschwerden: [], zusatz: [], rirMin: 0, planHinweise: [], nurDevin: [] };
    var S = W.sicherheit || {};
    function einordnen(art, eintrag, freigabeMoeglich) {
      if (art === 'stopp' && k.arzt_freigabe && freigabeMoeglich !== false) { art = 'anpassen'; eintrag.folge = 'Ärztliche Freigabe liegt vor. ' + (eintrag.folge || ''); }
      if (art === 'stopp' && freigabeMoeglich === false) eintrag.ohne_freigabe = true;
      (res[art] || res.hinweis).push(eintrag);
    }
    arr(S.screening).forEach(function (f) {
      if (!frageAktiv(k, f) || !ja(k, f.id)) return;
      einordnen(f.bei_ja || 'hinweis', { id: f.id, frage: f.frage, folge: f.folge }, f.freigabe_moeglich);
      if (f.zielgruppe) res.zielgruppen.push(f.zielgruppe);
      if (f.beschwerde) res.beschwerden.push(f.beschwerde);
      if (f.zusatz) res.zusatz.push(f.zusatz);
      // A-Lizenz 01.12.2026 (B21b): Text für den Plan auch bei Hinweis-Fragen (z. B. Blutverdünner); B34c: nur Devin plant (z. B. Behinderung)
      if (f.plan_hinweis) res.planHinweise.push(f.plan_hinweis);
      if (f.nur_devin) res.nurDevin.push(f.id);
    });
    arr(S.screening_regeln).forEach(function (r) {
      var bd = r.bedingung || {};
      if (bd.ja_eine_von_bei_ja || bd.arzt_freigabe != null) return;   // schon über die Einzelfragen abgedeckt
      if (!Object.keys(bd).length || !bedingungErfuellt(k, bd)) return;
      einordnen(r.ergebnis || 'hinweis', { id: r.id, frage: r.text, folge: '' }, r.freigabe_moeglich);
      if (r.regeln && r.regeln.rir_min != null) res.rirMin = Math.max(res.rirMin, r.regeln.rir_min);
    });
    // Unter 18: ohne schriftliche Einwilligung der Eltern kein Plan
    if (k.alter != null && k.alter < 18 && !k.eltern_einwilligung) {
      res.stopp.push({ id: 'eltern', frage: 'Unter 18: Die schriftliche Einwilligung der Eltern fehlt noch.', folge: 'Im Gesundheits-Check anhaken, sobald sie vorliegt.' });
    }
    // Analyse von der Seite „Analyse für dich“ (ohne Gesundheits-Check, seit 31.10.2026): kein Plan, bevor jede Frage des Checks
    // beantwortet ist (auch eine ärztliche Freigabe ersetzt das nicht)
    if (k.gesundheit_offen) {
      var offen = arr(S.screening).filter(function (f) { return frageAktiv(k, f) && (k.screening || {})[f.id] === undefined; }).length;
      if (offen) res.stopp.push({ id: 'gesundheit_offen', frage: 'Der Gesundheits-Check fehlt noch (' + offen + ' Fragen offen).', folge: 'Mit dem Kunden durchgehen (Schritt Gesundheits-Check) oder ihn per App ausfüllen lassen.' });
    }
    return res;
  }

  /* ---------- 2. Zielgruppen + Einschränkungen ---------- */
  var BESCHWERDE_GRUPPE = { knie: 'knieprobleme', schulter: 'schulterprobleme', ruecken: 'rueckenschmerzen_unspezifisch' };
  function ermittleZielgruppen(W, k, extra) {
    var b = bmi(k);
    var ids = {};
    arr(W.zielgruppen && W.zielgruppen.zielgruppen).forEach(function (z) {
      var e = z.erkennung || {};
      if (e.manuell) return;
      var ok = false;
      if (e.alter_max != null || e.alter_min != null) {
        ok = k.alter != null && (e.alter_max == null || k.alter <= e.alter_max) && (e.alter_min == null || k.alter >= e.alter_min);
      }
      if (e.bmi_min != null) ok = b != null && b >= e.bmi_min && (e.alter_min == null || k.alter >= e.alter_min);
      if (ok) ids[z.id] = true;
    });
    arr(k.zielgruppen).concat(arr(extra)).forEach(function (id) { ids[id] = true; });
    arr(k.beschwerden).forEach(function (bid) { if (BESCHWERDE_GRUPPE[bid]) ids[BESCHWERDE_GRUPPE[bid]] = true; });
    // A-Lizenz-Check 09.12.2026: Gruppen mit nur_ab_alter (Wettkampfdiät erst ab 18) gelten bei Jüngeren nicht; die Jugend-Regeln sind dort in jeder Zahl strenger
    return arr(W.zielgruppen && W.zielgruppen.zielgruppen).filter(function (z) { return ids[z.id] && !zuJungFuer(z, k); });
  }
  function zuJungFuer(z, k) { return z.nur_ab_alter != null && k.alter != null && k.alter !== '' && +k.alter < z.nur_ab_alter; }
  function zuJungeGruppen(W, k) {
    return arr(W.zielgruppen && W.zielgruppen.zielgruppen).filter(function (z) { return arr(k.zielgruppen).indexOf(z.id) >= 0 && zuJungFuer(z, k); });
  }

  /* ---------- Wiedereinstieg nach OP oder Verletzung (seit 09.11.2026, Wissensbasis wiedereinstieg.json) ----------
     Kein Reha-Programm: Ohne schriftliche Freigabe gibt es keinen Plan. Was die Stelle darf, sagen Arzt oder Physio; die Stufe stellt Devin danach ein. */
  function wiedereinstiegDaten(W, k) {
    var d = W.wiedereinstieg;
    if (!d || !k || !k.we_aktiv) return null;
    return { d: d, stufe: arr(d.stufen).filter(function (s) { return s.id === k.we_stufe; })[0] || null,
      regionen: arr(k.we_regionen).map(function (id) { return arr(d.regionen).filter(function (r) { return r.id === id; })[0]; }).filter(Boolean) };
  }
  function wiedereinstiegStopp(W, k) {
    var we = wiedereinstiegDaten(W, k);
    if (!we) return null;
    if (!k.arzt_freigabe) return { id: 'wiedereinstieg_freigabe', frage: 'Wiedereinstieg nach OP oder Verletzung: Die schriftliche Freigabe von Arzt oder Physio fehlt.', folge: 'Liegt sie vor, im Plan-Schritt anhaken und die Vorgaben eintragen.' };
    if (!we.regionen.length || !we.stufe) return { id: 'wiedereinstieg_angaben', frage: 'Wiedereinstieg: Betroffene Stelle oder Stufe fehlt.', folge: 'Beides im Plan-Schritt auswählen, so wie es in der Freigabe steht.' };
    return null;
  }
  // Tage aus allem, was noch erlaubt ist. Nicht mehr als technik.max_tage.
  function wiedereinstiegSplit(W, k, ctx, warnungen) {
    var t = W.wiedereinstieg.technik || {}, tage = Math.min(k.tage, t.max_tage || 3);
    if (tage < k.tage) warnungen.push('Wiedereinstieg: höchstens ' + tage + ' Krafttage pro Woche.');
    if (k.split_wunsch) warnungen.push('Wiedereinstieg: Die Aufteilung rechnet DK Coach aus dem, was erlaubt ist.');
    var frei = bausteinGruppen(W).filter(function (g) {
      if (arr(t.auto_ohne).indexOf(g.id) >= 0) return false;
      return arr(g.slots).some(function (s) {
        return W.uebungen.some(function (ex) { return ex.muster === s.muster && (!s.muskel || arr(ex.muskel_primaer).indexOf(s.muskel) >= 0) && uebungErlaubt(ex, ctx).length === 0; });
      });
    });
    if (frei.length < (t.min_gruppen || 3)) return null;
    var aufbau = [], namen = [], grosse = frei.filter(function (g) { return g.gross; }), kleine = frei.filter(function (g) { return !g.gross; });
    for (var i = 0; i < tage; i++) {
      var dreh = function (l) { var n = l.length ? i % l.length : 0; return l.slice(n).concat(l.slice(0, n)); };
      aufbau.push([bausteinTyp(dreh(grosse).concat(dreh(kleine)).map(function (g) { return g.id; }))]);
      namen.push('Training ' + 'ABC'.charAt(i));
    }
    return { id: 'wiedereinstieg', eigen: true, we: true, name: 'Wiedereinstieg: ' + ctx.grenzen.we.stufe.name, beschreibung: 'Plan nach schriftlicher Freigabe, ohne Belastung der betroffenen Stelle, soweit vorgegeben.', tage_aufbau: aufbau, namen: namen };
  }
  /* ---------- Schlaf-Stufe (22.11.2026, regeln_training.json → schlaf_plan) ----------
   * Devin: Plan-Bauer um Angaben erweitern, die bisher nichts geändert haben. Stufe aus schlaf_stunden (Jugendliche: eigene Grenzen); schlaf_qualitaet bis 3 =
   * eine Stufe schlechter; angekreuzte Warnzeichen = Hinweis „ärztlich abklären“. Regeln und Quellen: aufwaermen_cardio.json → schlaf_erholung_plan.
   * Ohne Angabe oder ohne den Block schlaf_plan: null, dann ändert sich nichts am Plan. */
  function schlafStufe(W, k) {
    var S = W.regeln && W.regeln.schlaf_plan, st = arr(S && S.stufen);
    if (!S || !st.length || !k) return null;
    var T = S.texte || {}, h = +k.schlaf_stunden, hat = k.schlaf_stunden != null && k.schlaf_stunden !== '' && isFinite(h) && h > 0;
    var zeichen = arr(k.schlaf_warnzeichen).filter(function (x) { return x && x !== 'nichts' && x !== 'keins' && x !== 'keine'; });
    if (!hat && !zeichen.length) return null;
    var jugend = k.alter != null && k.alter !== '' && +k.alter <= (S.jugend_bis_alter != null ? S.jugend_bis_alter : 17);
    var s = null, schlechter = false, hinweise = [], warnungen = [];
    if (hat) {
      var i = st.length - 1;
      for (var n = 0; n < st.length; n++) { var gz = st[n][jugend ? 'jugend' : 'erwachsene']; if (gz && (gz.streng ? h > gz.ab : h >= gz.ab)) { i = n; break; } }
      var q = +k.schlaf_qualitaet;
      schlechter = k.schlaf_qualitaet != null && k.schlaf_qualitaet !== '' && isFinite(q) && q >= 1 && q <= (S.qualitaet_schlechter_bis || 3);
      if (schlechter) i = Math.min(i + 1, st.length - 1);
      s = st[i];
      var fuell = function (t) { return String(t || '').replace('{stunden}', String(Math.round(h * 10) / 10).replace('.', ',')).replace('{qualitaet}', String(q)); };
      if (s.text) hinweise.push((fuell(schlechter ? T.wert_qualitaet : T.wert) + ' ' + s.text).trim());
      if (s.text_fettabbau && k.ziel === 'fettabbau') hinweise.push(s.text_fettabbau);
      if (s.regel && s.regel.tipps && T.tipps) {
        var sv = ((W.aufwaermen_cardio || {}).schlaf_erholung_plan || {}).schlaf_verbessern, alleTipps = arr(sv && sv.tipps);
        var wahl = arr((S.tipps || {})[jugend ? 'jugend' : 'erwachsene']).map(function (anfang) {
          return alleTipps.filter(function (t) { return String(t.text).indexOf(anfang) === 0; })[0];
        }).filter(Boolean).map(function (t) { return t.text; });
        if (wahl.length) hinweise.push(T.tipps.replace('{tipps}', wahl.join(' ')));
      }
      if (s.warnung) warnungen.push(fuell(s.warnung));
      if (s.warnung_fettabbau && k.ziel === 'fettabbau') warnungen.push(s.warnung_fettabbau);
    }
    if (zeichen.length) { if (T.warnzeichen) hinweise.push(T.warnzeichen); if (T.warnzeichen_trainer) warnungen.push(T.warnzeichen_trainer); }
    return { id: s ? s.id : null, name: s ? s.name : '', stunden: hat ? h : null, jugend: jugend, qualitaet_schlechter: schlechter, warnzeichen: zeichen,
      regel: (s && s.regel) || {}, hinweise: hinweise, warnungen: warnungen };
  }
  // Sätze kürzen nach Schlaf-Stufe, am FERTIGEN Plan (nach Auswahl, Zeit-Kürzung und „Plan verbessern“): Die Übungen bleiben, wie sie ohne Schlaf-Angabe wären,
  // es fallen nur Sätze weg (sonst füllt der Generator die gesparte Zeit mit neuen Übungen auf, und „Plan verbessern“ entscheidet anders).
  // tage = plan.tage, volS = Wochen-Volumen mit Schlaf-Stufe. Gibt die Zahl der gestrichenen Sätze zurück.
  //  A. Start am unteren Rand: große Übungen kürzen, solange jeder ihrer Hauptmuskeln über dem Ziel bleibt (meiste Sätze zuerst). Schwerpunkt und Extra bleiben.
  //  B. Stufe „Zu wenig“ und schlechter: dazu 1 Satz pro Übung weniger. Nie unter der Mindestzahl Sätze pro Übung, nie unter der Mindestdosis pro Muskel und Woche
  //     und nie so weit, dass die Plan-Prüfung „wenig Reiz“ meldet (dann würde „Plan verbessern“ wieder auffüllen). Leichter Tag, Reha, Dehnen, Cardio bleiben.
  function schlafAnpassen(W, k, tage, grenzen, volS) {
    var sr = grenzen.schlaf && grenzen.schlaf.regel;
    if (!sr || sr.volumen !== 'unten') return 0;
    var R = W.regeln, minSatz = (R.saetze_pro_uebung && R.saetze_pro_uebung.min) || 2, minMuskel = +sr.min_saetze_muskel_woche || 4;
    var CL = W.plan_checkliste || {}, def = arr(CL.punkte).filter(function (d) { return d.id === 'volumen'; })[0];
    var unterA = (def && def.werte && def.werte.gelb_unter_anteil_ziel) || 0.5;
    var gross = arr(CL.muskeln_gross || ['brust', 'lat', 'oberer_ruecken', 'quadrizeps', 'beinbeuger', 'gesaess']);
    var boden = Math.max(minMuskel, volS.ziel * unterA);
    var ist = volumenIst(W, tage), weg = 0, liste = [];
    arr(tage).forEach(function (tag) {
      if (tag.leicht || tag.typ === LEICHTER_TAG) return;
      arr(tag.uebungen).forEach(function (u) {
        var ex = u.eigen ? null : W.index[u.id];
        if (ex && !bewegungsform(W, ex)) liste.push({ u: u, ex: ex, fest: (/^(Schwerpunkt|Extra)/.test(u.notiz || '') || vorlageFest(u)), klein: ex.rolle === 'isolation' || /^rumpf|^isolation|^wade|^tragen/.test(ex.muster) });
      });
    });
    // Gleichgewicht Ziehen/Drücken (Plan-Prüfung druecken_ziehen) darf durch das Kürzen nicht kippen
    var zd = zugDruck(W, { tage: tage }), zArt = arr(grenzen.ziehenMind).length > 0, zdDef = arr(CL.punkte).filter(function (d) { return d.id === 'druecken_ziehen'; })[0];
    var anteil = (zdDef && zdDef.werte && zdDef.werte.gelb_ziehen_unter_anteil_druecken) || 0.8;
    function zieht(x) { return /_ziehen$/.test(x.ex.muster || ''); }
    function kuerzen(x, untergrenze, primBoden, sekBoden) {
      if (x.u.saetze - 1 < untergrenze) return false;
      if (zieht(x) && zd.ziehen - 1 < (zArt ? zd.druecken : zd.druecken * anteil)) return false;
      var prim = arr(x.ex.muskel_primaer), sek = arr(x.ex.muskel_sekundaer);
      if (prim.some(function (m) { return (ist[m] || 0) - 1 < primBoden; })) return false;
      // Nebenmuskeln: große Muskeln bleiben über dem Boden; kein anderer Muskel, der die Mindestdosis hat, fällt darunter
      if (sek.some(function (m) { var v = ist[m] || 0; return gross.indexOf(m) >= 0 ? v - 0.5 < sekBoden : (v >= minMuskel && v - 0.5 < minMuskel); })) return false;
      x.u.saetze -= 1; weg++;
      if (zieht(x)) zd.ziehen -= 1; else if (/_druecken$/.test(x.ex.muster || '')) zd.druecken -= 1;
      prim.forEach(function (m) { ist[m] = (ist[m] || 0) - 1; });
      sek.forEach(function (m) { ist[m] = (ist[m] || 0) - 0.5; });
      return true;
    }
    // Eine Runde: A (große Übungen Richtung Ziel kürzen, meiste Sätze zuerst), dann B (1 Satz pro Übung weniger; erst alles außer Ziehen, dann Ziehen,
    // damit beim Ziehen klar ist, wie viel Drücken noch übrig ist)
    function runde(zielR, mitKlein, grossMinR, bodenR, mitB) {
      var weiter = true;
      while (weiter) {
        weiter = liste.filter(function (x) { return !x.fest && (!x.klein || mitKlein) && arr(x.ex.muskel_primaer).length; })
          .sort(function (p, q) { return q.u.saetze - p.u.saetze; })
          .some(function (x) { return kuerzen(x, x.klein ? minSatz : grossMinR, Math.max(zielR, bodenR), bodenR); });
      }
      if (mitB) [false, true].forEach(function (zug) { liste.forEach(function (x) { if (zieht(x) === zug) for (var i = 0; i < +sr.satz_weniger; i++) kuerzen(x, minSatz, bodenR, bodenR); }); });
    }
    var normalMin = k.level >= 3 ? Math.max(3, minSatz) : minSatz;
    if (sr.volumen_max != null) {   // „Viel zu wenig“: erst genau wie „Zu wenig“, dann weiter Richtung Haltedosis (so hat die schlechtere Stufe nie mehr Sätze)
      var zielU = Math.round(volS.bereich[0] * volS.faktorZiel * volS.faktorGruppe), bodenU = Math.max(minMuskel, zielU * unterA);
      runde(zielU, false, normalMin, bodenU, !!+sr.satz_weniger);
      runde(volS.ziel, !!sr.saetze_min_2, sr.saetze_min_2 ? minSatz : normalMin, boden, false);
    } else runde(volS.ziel, false, normalMin, boden, !!+sr.satz_weniger);
    return weg;
  }
  /* ---------- Vorsichtiger Start (13.12.2026, Auftrag 16 „neue kurze Analyse“, regeln_training.json → dranbleiben_plan) ----------
   * Devin: „Hindernis und Bereitschaft machen den Umfang eher vorsichtig.“ Bereitschaft bis 7 (anamnese.json → bereitschaft.warum) oder ein angetipptes Hindernis
   * aus dranbleiben_plan.hindernisse: Der Plan startet am unteren Rand der Satz-Spanne des Levels, genau wie bei der Schlaf-Stufe „Etwas knapp“ und mit derselben Kürzung
   * am fertigen Plan (schlafAnpassen): dieselben Übungen, es fallen nur Sätze weg, nie unter die Mindestzahl Sätze pro Übung, nie unter die Mindestdosis pro Muskel
   * und Woche, nie so weit, dass die Plan-Prüfung „wenig Reiz“ meldet. Nur weniger, nie mehr. Die Trainingstage ändert der Generator nicht: Will der Kunde mehr Tage als
   * tage_hinweis_ab, bekommt Devin einen Hinweis. Hat Devin mehr Krafttage freigegeben (krafttage_freigabe), entscheidet er selbst: keine Kürzung, nur der Hinweis.
   * Ohne Angabe oder ohne den Block: null, dann ändert sich nichts am Plan. */
  function dranbleibenStufe(W, k) {
    var D = W.regeln && W.regeln.dranbleiben_plan;
    if (!D || !k || !D.regel || D.regel.volumen !== 'unten') return null;
    var b = k.bereitschaft == null || k.bereitschaft === '' ? NaN : +k.bereitschaft, bis = +D.bereitschaft_bis || 7;
    var niedrig = isFinite(b) && b >= 1 && b <= bis;
    var hz = arr(k.hindernisse_auswahl).filter(function (x, i, l) { return arr(D.hindernisse).indexOf(x) >= 0 && l.indexOf(x) === i; });
    if (!niedrig && !hz.length) return null;
    return { bereitschaft: niedrig ? b : null, hindernisse: hz, regel: { volumen: 'unten', min_saetze_muskel_woche: +D.regel.min_saetze_muskel_woche || 4 }, tage_hinweis_ab: +D.tage_hinweis_ab || 0 };
  }
  function dranbleibenEintragen(W, plan, d, weg, frei, k, schlaf) {   // schlaf: die Schlaf-Kürzung hat den Plan schon an den unteren Rand gesetzt
    var D = W.regeln.dranbleiben_plan || {}, T = D.texte || {}, namen = {};
    arr(D.hindernis_namen).forEach(function (x) { namen[x[0]] = x[1]; });
    var grund = [d.bereitschaft != null ? String(T.grund_bereitschaft || '').replace('{n}', d.bereitschaft) : '',
      d.hindernisse.length ? String(T.grund_hindernis || '').replace('{liste}', d.hindernisse.map(function (x) { return namen[x] || x; }).join(', ')) : ''].filter(Boolean).join(' · ');
    plan.dranbleiben = { bereitschaft: d.bereitschaft, hindernisse: d.hindernisse.slice(), saetze_weniger: weg, freigabe: !!frei };
    if (!Array.isArray(plan.hinweise)) plan.hinweise = [];
    if (!Array.isArray(plan.warnungen)) plan.warnungen = [];
    if (!frei && weg > 0 && T.kunde) plan.hinweise.push(T.kunde + ' ' + (weg === 1 ? T.gekuerzt_1 : String(T.gekuerzt_n || '').replace('{n}', weg)));   // dem Kunden nur sagen, was wirklich kleiner ist
    if (frei && T.trainer_freigabe) plan.warnungen.push(String(T.trainer_freigabe).replace('{grund}', grund));
    else if (weg > 0 || schlaf) { if (T.trainer) plan.warnungen.push(String(T.trainer).replace('{grund}', grund).replace('{weg}', weg ? String((weg === 1 && T.trainer_weg_1) || T.trainer_weg || '').replace('{n}', weg) : '')); }
    else if (T.trainer_schon) plan.warnungen.push(String(T.trainer_schon).replace('{grund}', grund));
    var tage = +k.tage || +k.tage_pro_woche || 0;
    if (d.tage_hinweis_ab && tage > d.tage_hinweis_ab && T.trainer_tage) plan.warnungen.push(String(T.trainer_tage).replace('{tage}', tage));
    if (plan.status === 'ok') plan.status = 'angepasst';
  }
  function dranbleibenPlan(W, kundeIn, optionen, d) {
    var plan = erstellePlanRoh(W, kundeIn, optionen);
    if (!plan || plan.status === 'stopp' || plan.status === 'fehler' || !arr(plan.tage).length) return plan;
    var ctx = kontext(W, kundeIn), frei = freigabeKrafttage(W, ctx.kunde) > 0, weg = 0;
    if (!frei) {
      var g = Object.assign({}, ctx.grenzen, { schlaf: { regel: d.regel } }), volS = wochenVolumen(W, ctx.kunde, g);
      weg = schlafAnpassen(W, ctx.kunde, plan.tage, g, volS);
      if (plan.volumen) plan.volumen.ziel_pro_muskel = volS.ziel;
    }
    dranbleibenEintragen(W, plan, d, weg, frei, ctx.kunde);
    planNachrechnen(W, plan);
    return plan;
  }
  /* Kurz nachgefragt (13.12.2026, Auftrag 16 zweite Fassung, regeln_training.json → anfrage_nachfrage, status vorschlag): Antworten aus der Coaching-Anfrage
   * (Kunde.anfrage.nachfrage, nur mit Einwilligung übernommen). Daraus Warnzeichen (wie A-Lizenz Modul 09 und sicherheit.json) und Hinweise an Devin, frisch oder lange.
   * Nur Text an Devin: Übungen, Sätze und Status bleiben, wie der Generator sie aus den Beschwerden rechnet. Ohne Antworten ändert sich nichts. */
  function nachfrageStufe(W, nf) {
    var R = W && W.regeln && W.regeln.anfrage_nachfrage;
    if (!R || !nf || typeof nf !== 'object' || Array.isArray(nf)) return null;
    var T = R.texte || {}, WZ = R.warnzeichen || {}, warn = [];
    var lab = function (liste, id) { var o = arr(liste).filter(function (x) { return x[0] === id; })[0]; return o ? o[1] : ''; };
    var dazu = arr(nf.dazu).filter(function (d) { return typeof d === 'string' && d; }), st = +nf.staerke;
    var roh = function (v) { return typeof v === 'string' && /^x:/.test(v) ? v.slice(2, 82) : ''; };   // x:… = Text, den die Trainer-Seite nicht kennt
    if (!lab(R.seit, nf.seit) && !roh(nf.seit) && !lab(R.wann, nf.wann) && !roh(nf.wann) && !dazu.length && !(st >= 1 && st <= 10)) return null;
    var wn = R.warn_namen || {}, wname = function (id, liste) { return typeof wn[id] === 'string' && wn[id] ? wn[id] : lab(liste, id); };
    if (arr(WZ.wann).indexOf(nf.wann) >= 0) warn.push(wname(nf.wann, R.wann));
    else if (roh(nf.wann)) warn.push(String(T.unklar || '').replace('{text}', roh(nf.wann)));   // unbekannt bei „Wann“: lieber als Warnzeichen (strenger)
    if (Number.isInteger(st) && st >= (+WZ.staerke_ab || 6) && st <= 10) warn.push(String(T.stark || '').replace('{n}', st));
    dazu.forEach(function (d) {   // unbekannte Angabe zählt als Warnzeichen (strenger), „Nichts davon“ nie
      if (d === 'nichts') return;
      var l = arr(WZ.dazu).indexOf(d) >= 0 ? wname(d, R.dazu) : String(T.unklar || '').replace('{text}', d.replace(/^x:/, '').slice(0, 80));   // x:… = Text, den die Trainer-Seite nicht kennt
      if (l && warn.indexOf(l) < 0) warn.push(l);
    });
    var stellen = arr(nf.stellen).filter(function (s) { return typeof s === 'string' && s; }).slice(0, 16).join(', ') || 'Körperstellen aus der Anfrage';
    var frisch = nf.seit === R.seit_frisch, lang = nf.seit === R.seit_lang, hinweise = [];
    if (warn.length && T.trainer_warn) hinweise.push(String(T.trainer_warn).replace('{liste}', warn.join(', ')).replace('{kunde}', T.kunde_arzt || ''));
    if (frisch && T.trainer_frisch) hinweise.push(String(T.trainer_frisch).replace('{stellen}', stellen));
    if (lang && T.trainer_lang) hinweise.push(String(T.trainer_lang).replace('{stellen}', stellen));
    return { warn: warn, frisch: frisch, lang: lang, seit: lab(R.seit, nf.seit) || roh(nf.seit), wann: lab(R.wann, nf.wann) || roh(nf.wann), staerke: Number.isInteger(st) && st >= 1 && st <= 10 ? st : null,
      dazu: dazu.map(function (d) { return lab(R.dazu, d) || String(T.unklar || '').replace('{text}', d.replace(/^x:/, '').slice(0, 80)); }), hinweise: hinweise };
  }
  function nachfrageEintragen(W, plan, k) {
    var n = k && k.anfrage && typeof k.anfrage === 'object' ? nachfrageStufe(W, k.anfrage.nachfrage) : null;
    if (!n || !n.hinweise.length || !plan || typeof plan !== 'object' || plan.status === 'fehler') return plan;
    if (!Array.isArray(plan.warnungen)) plan.warnungen = [];
    n.hinweise.forEach(function (t) { if (plan.warnungen.indexOf(t) < 0) plan.warnungen.push(t); });
    return plan;
  }
  function einschraenkungen(W, k, gruppen, scr) {
    scr = scr || { beschwerden: [], zusatz: [], rirMin: 0 };
    var lim = {}; GELENKE.forEach(function (g) { lim[g] = 2; });
    var meiden = {}, anpassen = {}, hinweise = [], arzt = [], idsMeiden = {};   // idsMeiden: einzelne Übungen, die eine Zielgruppe nicht bekommt (seit G15)
    var faktor = 1, rirMin = 0, levelMax = 5, wdh = null, pflichtFreigabe = [];

    function gelenke(obj) {
      Object.keys(obj || {}).forEach(function (g) { if (g in lim) lim[g] = Math.min(lim[g], parseMax(obj[g])); });
    }
    function zusatzAnwenden(d) {
      gelenke(d.gelenke);
      arr(d.muster_meiden).forEach(function (m) { meiden[m] = d.name; });
      arr(d.muster_anpassen).forEach(function (m) { anpassen[m] = d.name; });
      hinweise = hinweise.concat(arr(d.hinweise));
      if (d.rir_min != null) rirMin = Math.max(rirMin, d.rir_min);
      if (d.arzt) arzt.push(d.name + ': ' + d.arzt);
    }
    arr(scr.zusatz).forEach(function (zid) {
      var d = arr(W.sicherheit && W.sicherheit.beschwerden_zusatz).filter(function (x) { return x.id === zid; })[0];
      if (d) zusatzAnwenden(d);
    });
    rirMin = Math.max(rirMin, scr.rirMin || 0);
    arr(k.beschwerden).concat(arr(scr.beschwerden)).filter(function (x, i, l) { return l.indexOf(x) === i; }).forEach(function (bid) {
      if (bid === 'keine') return;
      var d = arr(W.sicherheit && W.sicherheit.beschwerden).filter(function (x) { return x.id === bid; })[0];
      if (d) {
        gelenke(d.gelenke);
        arr(d.muster_meiden).forEach(function (m) { meiden[m] = d.name; });
        arr(d.muster_anpassen).forEach(function (m) { anpassen[m] = d.name; });
        arr(d.uebungen_meiden_ids).forEach(function (id) { idsMeiden[id] = d.name; });   // A-Lizenz-Check 09.12.2026: einzelne Übungen je Beschwerde (z. B. Kettlebell-Swing bei Handgelenk)
        hinweise = hinweise.concat(arr(d.hinweise));
        if (d.arzt) arzt.push(d.name + ': ' + d.arzt);
      } else if (BESCHWERDE_GELENK[bid]) {
        lim[BESCHWERDE_GELENK[bid]] = Math.min(lim[BESCHWERDE_GELENK[bid]], 1);
      }
    });
    // Beschwerde-Arten (beschwerden_arten.json, seit 12.11.2026): Wo und wann tut es weh? Feld art_<beschwerde>, sonst die vorsichtige Standard-Art.
    // Grenzen je Belastungsmerkmal (belastung_merkmale.json) kommen zur Gelenkgrenze dazu, heben nichts auf.
    var mLim = {}, mHinweis = {}, mHinweisArt = {}, staerken = { muskeln: {}, ids: {}, muster: {} }, arten = [], trainerHinweise = [];
    var artPflicht = [], artMuskelTage = [], ziehenMind = [];   // plan_regeln (seit 13.11.2026): was ein Hinweis der Art zusagt, baut der Generator ein
    if (W.beschwerden_arten) arr(k.beschwerden).concat(arr(scr.beschwerden)).filter(function (x, i, l) { return l.indexOf(x) === i; }).forEach(function (bid) {
      var alle = arr(W.beschwerden_arten.arten).filter(function (a) { return a.beschwerde === bid; });
      var a = alle.filter(function (x) { return x.id === k['art_' + bid]; })[0] || alle.filter(function (x) { return x.standard; })[0];
      if (!a) return;
      arten.push({ id: a.id, name: a.name, beschwerde: bid, standard: !!a.standard });
      Object.keys(a.merkmal_max || {}).forEach(function (m) { mLim[m] = Math.min(mLim[m] == null ? 2 : mLim[m], a.merkmal_max[m]); });
      Object.keys(a.hinweis_merkmale || {}).forEach(function (m) {
        mHinweis[m] = mHinweis[m] || []; if (mHinweis[m].indexOf(a.hinweis_merkmale[m]) < 0) mHinweis[m].push(a.hinweis_merkmale[m]);
        (mHinweisArt[m] = mHinweisArt[m] || []).push({ art: a.id, name: a.name, grund: a.hinweis_merkmale[m] });
      });
      var pr = a.plan_regeln || {};
      if (pr.uebung_je_tag) artPflicht.push({ art: a.id, name: a.name, regel: pr.uebung_je_tag });
      if (pr.muskel_min_tage) artMuskelTage.push({ art: a.id, name: a.name, regel: pr.muskel_min_tage });
      if (pr.ziehen_mind_druecken) ziehenMind.push({ art: a.id, name: a.name, grund: pr.ziehen_warum || '' });
      var st = a.staerken || {};
      arr(st.muskeln).forEach(function (m) { staerken.muskeln[m] = true; });
      arr(st.ids).forEach(function (id) { staerken.ids[id] = true; });
      arr(st.muster).forEach(function (m) { staerken.muster[m] = true; });
      hinweise = hinweise.concat(arr(a.hinweise));
      if (a.trainer_hinweis) trainerHinweise.push(a.trainer_hinweis);
      if (a.arzt) arzt.push(a.name + ': ' + a.arzt);
      if (a.freigabe_pflicht && !k.arzt_freigabe) pflichtFreigabe.push(a.name);
      if (a.unter18_freigabe && k.alter != null && +k.alter < 18 && !k.arzt_freigabe) pflichtFreigabe.push(a.name + ' (unter 18)');
    });
    gruppen.forEach(function (z) {
      if (z.volumen_faktor) faktor = Math.min(faktor, z.volumen_faktor);
      if (z.rir_min != null) rirMin = Math.max(rirMin, z.rir_min);
      if (z.level_max != null) levelMax = Math.min(levelMax, z.level_max);
      if (z.wdh) wdh = wdh ? [Math.max(wdh[0], z.wdh[0]), Math.min(wdh[1], z.wdh[1])] : z.wdh.slice();
      if (wdh && wdh[0] > wdh[1]) wdh = [wdh[1], wdh[1]];
      gelenke(z.gelenke);
      arr(z.muster_meiden).forEach(function (m) { meiden[m] = z.name; });
      arr(z.uebungen_meiden_ids).forEach(function (id) { idsMeiden[id] = z.name; });
      hinweise = hinweise.concat(arr(z.plan_hinweise));
      if (z.arzt_freigabe === 'pflicht' && !k.arzt_freigabe) pflichtFreigabe.push(z.name);
    });
    var we = wiedereinstiegDaten(W, k), weGrenze = null;
    if (we && we.stufe && we.regionen.length) {
      var s = we.stufe, weTechnik = (W.wiedereinstieg && W.wiedereinstieg.technik) || {};
      arr(weTechnik.muster_immer_gesperrt).forEach(function (m) { meiden[m] = 'Wiedereinstieg'; });
      weGrenze = { stufe: s, regionen: we.regionen, muskeln: {}, dehnenGesperrt: {}, posVerboten: arr(s.pos_verboten), nurStabil: !!s.nur_stabil, beineMax: 2, armeMax: 2, griffMax: 2,
        rumpfNurMaschine: !!s.muskeln_sperren && we.regionen.some(function (r) { return r.rumpf_nur_maschine; }) };
      we.regionen.forEach(function (r) {
        arr(r.gelenke).forEach(function (g) { if (g in lim && s.gelenk_max != null) lim[g] = Math.min(lim[g], s.gelenk_max); });
        if (weTechnik.dehnen_an_der_stelle_gesperrt) arr(r.muskeln_gesperrt).forEach(function (m) { weGrenze.dehnenGesperrt[m] = r.name; });
        if (s.muskeln_sperren) {
          arr(r.muskeln_gesperrt).forEach(function (m) { weGrenze.muskeln[m] = r.name; });
          arr(r.muster_gesperrt).forEach(function (m) { meiden[m] = r.name; });
        }
        if (r.teil === 'bein' && s.beine_tragen_max != null) weGrenze.beineMax = Math.min(weGrenze.beineMax, s.beine_tragen_max);
        if (r.teil === 'arm') {
          if (s.arme_stuetzen_max != null) weGrenze.armeMax = Math.min(weGrenze.armeMax, s.arme_stuetzen_max);
          var gm = r.griff_max != null && s.muskeln_sperren ? r.griff_max : s.griff_max;
          if (gm != null) weGrenze.griffMax = Math.min(weGrenze.griffMax, gm);
        }
        if (s.id === 'leicht') arr(r.muster_gesperrt_leicht).forEach(function (m) { meiden[m] = r.name; });
        // „Stufe ruht: …“ nur bei dieser Stufe, ohne das Etikett
        hinweise = hinweise.concat(arr(r.hinweise).filter(function (t) { return !/^Stufe /.test(t) || t.toLowerCase().indexOf('stufe ' + s.id) === 0; })
          .map(function (t) { return t.replace(/^Stufe [^:]+:\s*/, ''); }));
      });
      hinweise = arr(s.hinweise).concat(hinweise);
      if (s.volumen_faktor) faktor = Math.min(faktor, s.volumen_faktor);
      if (s.rir_min != null) rirMin = Math.max(rirMin, s.rir_min);
      if (s.level_max != null) levelMax = Math.min(levelMax, s.level_max);
      if (s.wdh) { wdh = wdh ? [Math.max(wdh[0], s.wdh[0]), Math.min(wdh[1], s.wdh[1])] : s.wdh.slice(); if (wdh[0] > wdh[1]) wdh = [wdh[1], wdh[1]]; }
    }
    var schlaf = schlafStufe(W, k);   // 22.11.2026: Schlaf wirkt im Plan (regeln_training.json → schlaf_plan)
    if (schlaf) {
      if (k.schlaf_kuerzung_aus) schlaf.ohneVolumen = true;   // erster Durchgang in erstellePlan: Volumen-Ziel wie ohne Schlaf-Angabe, gekürzt wird am fertigen Plan
      if (schlaf.regel.rir_min != null) rirMin = Math.max(rirMin, schlaf.regel.rir_min);
      hinweise = hinweise.concat(schlaf.hinweise);
    }
    var mNamen = {}; Object.keys(W.merkmale || {}).forEach(function (m) { mNamen[m] = W.merkmale[m].name; });
    return { merkmalLimit: mLim, merkmalHinweis: mHinweis, merkmalHinweisArt: mHinweisArt, merkmalNamen: mNamen, staerken: staerken, arten: arten, trainerHinweise: trainerHinweise,
      artPflicht: artPflicht, artMuskelTage: artMuskelTage, ziehenMind: ziehenMind,
      pflichtFreigabe: pflichtFreigabe, gelenkLimit: lim, musterMeiden: meiden, idsMeiden: idsMeiden, musterAnpassen: anpassen, hinweise: hinweise, arzt: arzt,
      volumenFaktor: faktor, rirMin: rirMin, levelMax: levelMax, wdh: wdh, we: weGrenze, schlaf: schlaf };
  }

  /* ---------- 3. Übungsauswahl ---------- */
  function verfuegbareAusruestung(k) {
    var set = { koerpergewicht: true };
    if (k.ort === 'gym' || k.ort === 'beides') GYM_AUSRUESTUNG.forEach(function (a) { set[a] = true; });
    arr(k.ausruestung).forEach(function (a) { set[a] = true; });
    return set;
  }

  // „Nur Maschinen“ (Kunde.geraete = 'maschinen', gilt im Gym): Maschine, Kabelzug, Multipresse, Bank als Zubehör.
  // Rumpfübungen ohne Gerät bleiben erlaubt, dafür gibt es kaum Maschinen.
  var MASCHINE = ['maschine', 'kabel', 'smith'];
  function nurMaschinen(k) { return k.geraete === 'maschinen' && (k.ort === 'gym' || k.ort === 'beides'); }
  // Vorlage „Bodybuilding · freie Gewichte“ (02.12.2026): keine Maschine, kein Kabelzug, keine Multipresse; Hanteln, Bank, Stange und Körpergewicht bleiben
  function nurFrei(k) { return k.geraete === 'frei' && (k.ort === 'gym' || k.ort === 'beides'); }
  function geraetUebung(ex) { return arr(ex.ausruestung).some(function (x) { return MASCHINE.indexOf(x) >= 0; }); }
  function maschinenUebung(ex) {
    var a = arr(ex.ausruestung);
    function an(x) { return MASCHINE.indexOf(x) >= 0; }
    if (a.some(an) && a.every(function (x) { return an(x) || x === 'bank'; })) return true;
    return /^rumpf/.test(ex.muster) && a.every(function (x) { return an(x) || x === 'koerpergewicht' || x === 'bank'; });
  }

  var SPRUENGE = { sprung_kniebeuge: 1, box_sprung: 1, sprung_ausfallschritt: 1, plyo_liegestuetz: 1 };   // Sprung- und Schnellkraft-Übungen (Feld sprung: true in wissen/daten wirkt genauso)
  function uebungErlaubt(ex, ctx) {
    var gruende = [];
    if (ex.level_min > ctx.level) gruende.push('Level');
    if (!arr(ex.ausruestung).every(function (a) { return ctx.ausruestung[a]; })) gruende.push('Ausrüstung');
    if (nurMaschinen(ctx.kunde) && !maschinenUebung(ex)) gruende.push('Nur Maschinen');
    if (nurFrei(ctx.kunde) && geraetUebung(ex)) gruende.push('Nur freie Gewichte');
    var ort = ctx.kunde.ort === 'beides' ? ['zuhause', 'gym'] : [ctx.kunde.ort];
    if (ex.ort && !ort.some(function (o) { return arr(ex.ort).indexOf(o) >= 0; })) gruende.push('Ort');
    GELENKE.forEach(function (g) {
      var bel = (ex.gelenkbelastung || {})[g] || 0;
      if (bel > ctx.grenzen.gelenkLimit[g]) gruende.push('Gelenk ' + g);
    });
    var mLim = ctx.grenzen.merkmalLimit || {}, mKeys = Object.keys(mLim);
    if (mKeys.length && !ex.merkmale) gruende.push('Belastung unbekannt');
    else mKeys.forEach(function (m) {
      if (((ex.merkmale || {})[m] || 0) > mLim[m]) gruende.push('Belastung: ' + ((ctx.grenzen.merkmalNamen || {})[m] || m));
    });
    if (ctx.grenzen.musterMeiden[ex.muster]) gruende.push('Muster gesperrt');
    if (ex.muster === 'reha_basis' && !ctx.grenzen.we) gruende.push('Reha nur im Plan Wiedereinstieg');
    if (ex.muster === 'reha_basis' && ctx.grenzen.we && arr(ex.reha_fuer).length && !ctx.grenzen.we.regionen.some(function (r) { return arr(ex.reha_fuer).indexOf(r.id) >= 0; })) gruende.push('Reha für eine andere Stelle');
    if (ctx.grenzen.idsMeiden && ctx.grenzen.idsMeiden[ex.id]) gruende.push('Nicht bei ' + ctx.grenzen.idsMeiden[ex.id]);
    if (ctx.ausschluss[ex.id]) gruende.push('Kunde mag sie nicht');
    if (ctx.level <= 1 && ex.technik_anspruch >= 3) gruende.push('Technik zu schwer');
    // Devin 02.12.2026 (Karte „Sprünge U18“): Sprung- und Schnellkraft-Übungen erst ab 18 (Wachstumsfugen), auch mit Eltern-Ja und Level 3; Alter unbekannt zählt wie unter 18
    if ((ex.sprung || SPRUENGE[ex.id]) && !(+ctx.kunde.alter >= 18)) gruende.push('Sprünge erst ab 18');
    var we = ctx.grenzen.we;
    if (we) {
      var pos = ex.position;
      if (!pos) gruende.push('Wiedereinstieg: Körperposition unbekannt');
      else {
        if (we.posVerboten.indexOf(pos.pos) >= 0) gruende.push('Wiedereinstieg: Position');
        if (pos.beine_tragen > we.beineMax) gruende.push('Wiedereinstieg: Beine');
        if (pos.arme_stuetzen > we.armeMax) gruende.push('Wiedereinstieg: Arme');
        if (pos.griff > we.griffMax) gruende.push('Wiedereinstieg: Griff');
        if (we.nurStabil && pos.pos !== 'sitzend' && pos.pos !== 'liegend') gruende.push('Wiedereinstieg: nicht stabil');
      }
      if (arr(ex.muskel_primaer).concat(arr(ex.muskel_sekundaer)).some(function (m) { return we.muskeln[m]; })) gruende.push('Wiedereinstieg: Stelle ruht');
      if (ex.muster === 'dehnen' && arr(ex.muskel_primaer).concat(arr(ex.muskel_sekundaer)).some(function (m) { return we.dehnenGesperrt[m]; })) gruende.push('Wiedereinstieg: Stelle nicht dehnen');
      if (ex.technik_anspruch >= 3) gruende.push('Wiedereinstieg: Technik zu schwer');
      if (we.rumpfNurMaschine && /^rumpf/.test(ex.muster) && arr(ex.ausruestung).indexOf('maschine') < 0) gruende.push('Wiedereinstieg: Rumpf nur an der Maschine');
    }
    return gruende;
  }

  var LAST = ['langhantel', 'kurzhantel', 'maschine', 'kabel', 'smith', 'sz_stange', 'kettlebell'];
  // Bewertung: passt die Übung zu Level, Ort, Ziel und Beschwerden? Höher = besser.
  function punkte(ex, ctx, slot) {
    var p = 0, aus = arr(ex.ausruestung), lvl = ctx.level;
    var gym = ctx.kunde.ort === 'gym' || ctx.kunde.ort === 'beides';
    // Rolle im Ablauf: vorne Grundübungen, hinten Ergänzungen
    if (slot.rolle && ex.rolle === slot.rolle) p += 3;
    if (slot.index < 2 && ex.rolle === 'grund') p += 3;
    if (slot.index >= 3 && ex.rolle === 'isolation') p += 1;
    // Level: nicht zu leicht (Regression nur, wenn nötig), Technik nicht über dem Können
    var zuLeicht = (lvl - 2) - (ex.level_min || 1);
    if (zuLeicht > 0) p -= zuLeicht * 2.5;
    if (lvl <= 2 && (ex.technik_anspruch || 1) >= 3) p -= 3;
    // Belastbarkeit: Zusatzgewicht lässt sich fein steigern
    var mitLast = aus.some(function (x) { return LAST.indexOf(x) >= 0; });
    if (gym) {
      if (mitLast) p += 2;
      if (aus.indexOf('band') >= 0) p -= 3;
      if (!mitLast && aus.every(function (x) { return x === 'koerpergewicht' || x === 'bank' || x === 'box'; }) && !/^rumpf/.test(ex.muster)) p -= 2;
      if (lvl <= 2 && aus.indexOf('maschine') >= 0) p += 1;
    } else if (mitLast) p += 1.5;
    // Wiederholungsbereich muss zum Ziel passen (Kraft braucht schwere Übungen)
    if (ctx.zielWdh && ex.wdh_bereich && ex.einheit !== 'sek') {
      var lo = Math.max(ctx.zielWdh[0], ex.wdh_bereich[0]), hi = Math.min(ctx.zielWdh[1], ex.wdh_bereich[1]);
      if (lo > hi) p -= 4;
      else p += Math.min(2, (hi - lo + 1) / 3);
    }
    // Ergänzungen dorthin, wo noch wenig Volumen ist
    if (ctx.abdeckung && ex.rolle !== 'grund') {
      var min = Math.min.apply(null, arr(ex.muskel_primaer).map(function (m) { return ctx.abdeckung[m] || 0; }).concat([99]));
      p += 3 / (1 + min);
    }
    // Abwechslung zwischen A/B-Tagen, Wünsche
    p -= (ctx.benutzt[ex.id] || 0) * 4;
    if (ctx.liebling[ex.id]) p += +((ctx.vorlieben || {}).liebling_punkte) || 0;   // regeln_training.json → vorlieben (nur unter erlaubten Übungen)
    // Bewährte Standardübungen (planarten.json → regeln.klassiker): Rang in der Liste. Nicht bei Beschwerden, dort geht schonend vor.
    if (ctx.grenzen.we) {
      if (aus.indexOf('maschine') >= 0) p += 4;
      if (ex.position && (ex.position.pos === 'sitzend' || ex.position.pos === 'liegend')) p += 3;
      if (ex.rolle === 'isolation') p += 2;
      if (aus.indexOf('langhantel') >= 0) p -= 4;
      p -= (ex.technik_anspruch || 1) * 1.5;
    } else if (ctx.klassiker && !Object.keys(ctx.grenzen.musterAnpassen).length) {
      var kl = ctx.klassiker[slot.muster + '|' + (slot.muskel || '') + '|' + (slot.rolle || '')] || ctx.klassiker[slot.muster + '|' + (slot.muskel || '')] || ctx.klassiker[slot.muster];
      var rang = kl ? kl.indexOf(ex.id) : -1;
      if (rang >= 0) p += Math.max(1, 6 - rang * 0.6);
    }
    // Gelenke schonen, stärker bei Beschwerden
    var bel = 0; GELENKE.forEach(function (g) { bel += (ex.gelenkbelastung || {})[g] || 0; });
    p -= bel * (Object.keys(ctx.grenzen.musterAnpassen).length ? 0.6 : 0.25);
    if (ctx.grenzen.musterAnpassen[ex.muster]) p -= bel;
    // Beschwerde-Art: was die Stelle stützt, bekommt Vorrang (z. B. Gesäß und seitliche Hüfte bei Knie vorne)
    var st = ctx.grenzen.staerken;
    if (st) {
      if (st.ids[ex.id]) p += 4;
      else if (arr(ex.muskel_primaer).some(function (m) { return st.muskeln[m]; }) || st.muster[ex.muster]) p += 2;
    }
    return p;
  }

  // Wenn für ein Bewegungsmuster nichts Sicheres verfügbar ist: nächstverwandtes Muster
  var MUSTER_ERSATZ = {
    vertikal_ziehen: ['horizontal_ziehen'], horizontal_ziehen: ['vertikal_ziehen'],
    vertikal_druecken: ['isolation_schulter', 'horizontal_druecken'], horizontal_druecken: ['vertikal_druecken'],
    kniedominant: ['ausfallschritt'], ausfallschritt: ['kniedominant'],
    hueftdominant: ['isolation_beine'], isolation_beine: ['hueftdominant'],
    rumpf_anti_extension: ['rumpf_anti_rotation'], rumpf_anti_rotation: ['rumpf_anti_extension'], rumpf_flexion: ['rumpf_anti_extension']
  };

  function waehleUebung(W, ctx, slot, imTag) {
    var kand = W.uebungen.filter(function (ex) {
      if (imTag && imTag[ex.id]) return false;
      if (slot.muster && ex.muster !== slot.muster) return false;
      if (slot.muskel && arr(ex.muskel_primaer).indexOf(slot.muskel) < 0) return false;
      return uebungErlaubt(ex, ctx).length === 0;
    });
    if (!kand.length) return null;
    kand.sort(function (a, b) { return punkte(b, ctx, slot) - punkte(a, ctx, slot); });
    return kand[0];
  }

  // Schwerpunkt aus Beruf oder Sport (seit 01.11.2026, Wissensbasis regeln.schwerpunkte, Feld k.schwerpunkt setzt Devin):
  // jeder passende Krafttag bekommt eine Zusatzübung aus der Liste. Gewählt wird nur, was uebungErlaubt durchlässt (Level, Beschwerden,
  // Gesundheits-Check, Ausrüstung); Muster mit Anpassung zuletzt, sonst die am wenigsten genutzte (Abwechslung zwischen den Tagen).
  // nicht_bei (z. B. keine Sprünge bei Knie, Beckenboden, Schwangerschaft): dann gilt die Ersatzliste sonst.
  function schwerpunkteFuer(W, k, gruppen, scr) {
    var L = arr(W.regeln.schwerpunkte && W.regeln.schwerpunkte.liste);
    var zg = gruppen.map(function (z) { return z.id; }), zus = arr(scr.zusatz), bes = arr(k.beschwerden).concat(arr(scr.beschwerden));
    var trifft = function (liste, hat) { return arr(liste).some(function (x) { return hat.indexOf(x) >= 0; }); };
    return uniq(arr(k.schwerpunkt)).map(function (id) { return L.filter(function (s) { return s.id === id; })[0]; }).filter(Boolean).map(function (s) {
      var nb = s.nicht_bei || {};
      return { def: s, uebungen: [], fehlt: 0, haupt: 0, ersatz: false,
        gesperrt: trifft(nb.beschwerden, bes) ? 'Beschwerden' : trifft(nb.zusatz, zus) ? 'Gesundheits-Check' : trifft(nb.zielgruppen, zg) ? 'Zielgruppe' : '' };
    });
  }
  function schwerpunktWahl(W, ctx, teil, tag, imTag) {
    var muster = tag.uebungen.map(function (u) { return W.index[u.id].muster; });
    var kand = arr(teil.uebungen).map(function (id, i) { return { ex: W.index[id], i: i }; }).filter(function (x) {
      return x.ex && !imTag[x.ex.id] && !(teil.muster_neu && muster.indexOf(x.ex.muster) >= 0) && uebungErlaubt(x.ex, ctx).length === 0;
    });
    var rang = function (x) { return (ctx.grenzen.musterAnpassen[x.ex.muster] ? 1000 : 0) + (ctx.benutzt[x.ex.id] || 0) * 10 + x.i * 0.01; };
    kand.sort(function (a, b) { return rang(a) - rang(b); });
    return kand.length ? kand[0].ex : null;
  }
  function schwerpunktEinbauen(W, ctx, tag, sp, imTag) {
    sp.forEach(function (x) {
      var s = x.def, teil = s;
      if (!arr(s.tage).some(function (p) { return tag.typ.indexOf(p) === 0 || arr(tag.def.familien).indexOf(p) >= 0; })) return;
      var ex = x.gesperrt ? null : schwerpunktWahl(W, ctx, s, tag, imTag);
      if (!ex && s.sonst) { teil = s.sonst; ex = schwerpunktWahl(W, ctx, teil, tag, imTag); }
      if (!ex) { x.fehlt++; return; }
      if (teil !== s) x.ersatz = true; else x.haupt++;
      var vorne = (teil.wo || s.wo) === 'anfang';
      var u = { id: ex.id, slot: { muster: ex.muster, index: vorne ? -1 : 99, schwerpunkt: s.id,
        saetze: teil.saetze || s.saetze, wdh: teil.wdh || null, pause: teil.pause || null, rir: teil.rir || null } };
      if (vorne) tag.uebungen.unshift(u); else tag.uebungen.push(u);
      ctx.benutzt[ex.id] = (ctx.benutzt[ex.id] || 0) + 1;
      arr(ex.muskel_primaer).forEach(function (m) { ctx.abdeckung[m] = (ctx.abdeckung[m] || 0) + 1; });
      imTag[ex.id] = true;
      x.uebungen.push(ex.name);
    });
  }
  // Extra-Muskeln (Feld extra_muskeln): je Gruppe bis zu extra.tage_max Tage, zuerst Tage ohne diese Gruppe, möglichst weit auseinander
  function extraVerteilen(W, k, tage) {
    var ex = W.regeln.extra_muskeln || {}, alle = bausteinGruppen(W), proTyp = {};
    var max = (ex.tage_max && ex.tage_max[String(k.level)]) || 1;
    arr(k.extra_muskeln).forEach(function (id) {
      var g = alle.filter(function (x) { return x.id === id; })[0];
      if (!g) return;
      var kraft = tage.filter(function (t) { return t.typ !== LEICHTER_TAG; });
      var hatGruppe = function (t) { return arr(t.def.muskeln_fokus).some(function (m) { return arr(g.muskeln).indexOf(m) >= 0; }); };
      var kand = kraft.filter(function (t) { return !hatGruppe(t); });
      if (!kand.length) kand = kraft;
      var typen = [], gewaehlt = [];
      kand.forEach(function (t) { if (typen.indexOf(t.typ) < 0) typen.push(t.typ); });
      typen.forEach(function (typ) {
        if (gewaehlt.length >= max) return;
        var nr = tage.filter(function (t) { return t.typ === typ; })[0].nr;
        if (gewaehlt.some(function (x) { return Math.abs(x.nr - nr) < 2; }) && typen.length > max) return;
        gewaehlt.push({ typ: typ, nr: nr });
      });
      gewaehlt.forEach(function (x) { (proTyp[x.typ] = proTyp[x.typ] || []).push(g); });
    });
    return proTyp;
  }
  // Wunsch-Muskeln (24.11.2026, Devin: „Ehrlich sagen“): Fällt die Extra-Übung für einen gewünschten Muskel ganz weg, weil er schon die Höchstzahl an Sätzen
  // pro Woche für das Level hat (Warnung aus extraBegrenzen), sagt der Plan das dem Kunden. Texte: anamnese.json → Feld extra_muskeln (text_grenze_1, text_grenze_n).
  function extraGrenzeHinweis(W, k, plan) {
    var F = null; arr(W.anamnese && W.anamnese.abschnitte).forEach(function (a) { arr(a.felder).forEach(function (f) { if (f.id === 'extra_muskeln') F = f; }); });
    if (!F || !F.text_grenze_1 || !arr(k.extra_muskeln).length) return '';
    var gName = {}, label = {}, alleU = [];
    bausteinGruppen(W).forEach(function (g) { gName[g.id] = g.name; });
    arr(F.optionen).forEach(function (o) { label[o.wert] = o.label; });
    arr(plan.tage).forEach(function (t) { arr(t.uebungen).forEach(function (u) { alleU.push(u); }); });
    var weg = arr(k.extra_muskeln).filter(function (id, i, l) {
      var n = gName[id] || id;
      if (l.indexOf(id) !== i || alleU.some(function (u) { return (u.notiz || '') === 'Extra: ' + n; })) return false;
      return arr(plan.warnungen).some(function (w) { return String(w).indexOf('Extra ' + n + ':') === 0 && /zu viele Sätze/.test(w); });
    });
    if (!weg.length) return '';
    var namen = weg.map(function (id) { return label[id] || gName[id] || id; });
    var liste = namen.length < 2 ? namen.join('') : namen.slice(0, -1).join(', ') + ' und ' + namen[namen.length - 1];
    return String(weg.length === 1 ? F.text_grenze_1 : (F.text_grenze_n || F.text_grenze_1)).replace('{namen}', liste);
  }
  function extraEinbauen(W, ctx, tag, gruppen, imTag, warnungen) {
    var ex = W.regeln.extra_muskeln || {};
    gruppen.forEach(function (g) {
      var wahl = null;
      arr(g.slots).some(function (s) { wahl = waehleUebung(W, ctx, Object.assign({}, s, { index: 60 }), imTag); return !!wahl; });
      if (!wahl) { warnungen.push('Extra ' + g.name + ': keine passende Übung (Level, Beschwerden oder Ausrüstung).'); return; }
      tag.uebungen.push({ id: wahl.id, slot: { muster: wahl.muster, index: 98, schwerpunkt: 'extra_' + g.id, extra: g.name, saetze: arr(ex.saetze).length ? ex.saetze : [2, 3] } });
      ctx.benutzt[wahl.id] = (ctx.benutzt[wahl.id] || 0) + 1;
      arr(wahl.muskel_primaer).forEach(function (m) { ctx.abdeckung[m] = (ctx.abdeckung[m] || 0) + 1; });
      imTag[wahl.id] = true;
    });
  }
  // Wiedereinstieg: kein Muskel über der Wochengrenze des Levels (primäre Sätze); erst Ergänzungen aus dem vollsten Tag, jeder Tag behält mindestens 3 Übungen
  function wochenGrenzeWiedereinstieg(W, tage, vol) {
    var hoch = vol.bereich[1], schutz = 0;
    var primaer = function () { var s = {}; tage.forEach(function (t) { t.uebungen.forEach(function (u) { arr(W.index[u.id].muskel_primaer).forEach(function (m) { s[m] = (s[m] || 0) + u.saetze; }); }); }); return s; };
    while (schutz++ < 40) {
      var ist = primaer(), m = Object.keys(ist).filter(function (x) { return ist[x] > hoch; })[0];
      if (!m) return;
      var kand = [];
      tage.forEach(function (t) { if (t.uebungen.length > 3) t.uebungen.forEach(function (u) { if (arr(W.index[u.id].muskel_primaer).indexOf(m) >= 0) kand.push({ t: t, u: u }); }); });
      if (!kand.length) return;
      kand.sort(function (a, b) { return (b.t.uebungen.length - a.t.uebungen.length) || ((W.index[a.u.id].rolle === 'grund' ? 1 : 0) - (W.index[b.u.id].rolle === 'grund' ? 1 : 0)); });
      kand[0].t.uebungen.splice(kand[0].t.uebungen.indexOf(kand[0].u), 1);
    }
  }
  // Extra-Muskeln dürfen die Wochengrenze des Levels nicht sprengen: sonst fällt die letzte Extra-Übung weg
  function extraBegrenzen(W, tage, vol, warnungen) {
    var hoch = vol.bereich[1], schutz = 0;
    while (schutz++ < 20) {
      var ist = volumenIst(W, tage), treffer = null;
      for (var i = tage.length - 1; i >= 0 && !treffer; i--) {
        tage[i].uebungen.forEach(function (u) {
          if (u.slot.extra && arr(W.index[u.id].muskel_primaer).some(function (m) { return ist[m] > hoch; })) treffer = { tag: tage[i], u: u };
        });
      }
      if (!treffer) return;
      treffer.tag.uebungen.splice(treffer.tag.uebungen.indexOf(treffer.u), 1);
      warnungen.push('Extra ' + treffer.u.slot.extra + ': an einem Tag weggelassen, sonst zu viele Sätze pro Woche (höchstens ' + hoch + ').');
    }
  }
  // Bausteintage: höchstens so viele Sätze je Muskel und Einheit wie volumen_regeln erlaubt (die Sätze der größten Übung zuerst kürzen, nie unter 2)
  function saetzeProEinheitBegrenzen(W, k, tag) {
    var c = W.regeln.volumen_regeln && W.regeln.volumen_regeln.max_saetze_pro_muskel_pro_einheit;
    var cap = c && c[String(k.level)];
    if (!(cap > 0)) return;
    var schutz = 0, muskelVon = function (u) { var ex = W.index[u.id]; return tag.vorlage && bewegungsform(W, ex) ? [] : arr(ex.muskel_primaer); };   // Plan-Vorlage: Dehnen/Mobilität zählen nicht
    while (schutz++ < 60) {
      var summe = {};
      tag.uebungen.forEach(function (u) { muskelVon(u).forEach(function (m) { summe[m] = (summe[m] || 0) + u.saetze; }); });
      var zuViel = Object.keys(summe).filter(function (m) { return summe[m] > cap; })[0];
      if (!zuViel) return;
      var kand = tag.uebungen.filter(function (u) { return muskelVon(u).indexOf(zuViel) >= 0 && u.saetze > 2; }).sort(function (a, b) { return b.saetze - a.saetze; })[0];
      if (!kand) return;
      kand.saetze--;
    }
  }
  function letzteOhneSchwerpunkt(liste) {   // beim Kürzen bleibt der Schwerpunkt bis zuletzt (auch, was eine Beschwerde-Art verlangt)
    for (var i = liste.length - 1; i >= 0; i--) if (!geschuetzt(liste[i])) return liste.splice(i, 1)[0];
    return liste.pop();
  }
  // Plan-Vorlage Athletik (02.12.2026): Schnellkraft und Athletik-Grundlage sind wie eine Schwerpunkt-Übung fest (eigene Dosis, nicht tauschen, bleibt vorn)
  function vorlageFest(u) { return !!u && (u.vorlage_teil === 'schnell' || u.vorlage_teil === 'grundlage'); }
  function geschuetzt(u) { return !!(u.slot && (u.slot.schwerpunkt || u.slot.art || u.slot.vorlage)); }

  /* ---------- Plan-Vorlagen aus der App (Devin 02.12.2026, regeln_training.json → vorlagen_plan) ----------
   * Hat der Kunde in der App „Athletik und Explosivität“, „Beweglichkeit“ oder „Ausdauer“ gewählt (Feld vorlage_kunde), baut der Generator den Inhalt
   * der Vorlage selbst ein: Schnellkraft (sonst Athletik-Grundlage), Mobilität und Dehnblock, Ausdauer am Gerät. Nur in diesen drei Vorlagen kommen
   * Dehnen und Cardio automatisch in den Plan. Gewählt wird nur, was uebungErlaubt durchlässt (Alter, Level, Beschwerden, Gesundheits-Check,
   * Wiedereinstieg, Sprünge erst ab 18); Schnellkraft zusätzlich nur ohne die Sperren des Schwerpunkts beine_schnellkraft. Alle anderen Pläne bleiben gleich. */
  var VORLAGE_IDS = ['athletik', 'beweglichkeit', 'ausdauer'];
  var VORLAGE_RANG = { mobil: 0, schnell: 1, grundlage: 1, cardio: 3, dehnen: 4 };   // Reihenfolge am Tag: Mobilität, Schnellkraft, Kraft, Puls zum Schluss, Dehnblock
  function vorlagePlanVon(W, k) {
    var V = W.regeln && W.regeln.vorlagen_plan, id = k && k.vorlage_kunde;
    if (!V || typeof id !== 'string' || VORLAGE_IDS.indexOf(id) < 0 || !V[id] || typeof V[id] !== 'object') return null;
    return { id: id, def: V[id] };
  }
  // Grund, warum ein Schwerpunkt für diesen Kunden gesperrt ist (nicht_bei), sonst ''. Fehlt der Schwerpunkt in der Wissensbasis: gesperrt (strenger).
  function nichtBeiGrund(W, k, gruppen, scr, spId) {
    var s = arr(W.regeln.schwerpunkte && W.regeln.schwerpunkte.liste).filter(function (x) { return x.id === spId; })[0];
    if (!s) return 'Regel fehlt';
    var nb = s.nicht_bei || {}, zg = arr(gruppen).map(function (z) { return z.id || z; }), zus = arr(scr && scr.zusatz), bes = arr(k.beschwerden).concat(arr(scr && scr.beschwerden));
    var trifft = function (liste, hat) { return arr(liste).some(function (x) { return hat.indexOf(x) >= 0; }); };
    return trifft(nb.beschwerden, bes) ? 'Beschwerden' : trifft(nb.zusatz, zus) ? 'Gesundheits-Check' : trifft(nb.zielgruppen, zg) ? 'Zielgruppe' : '';
  }
  // Minuten, die der Ausdauer-Block einer Einheit höchstens dauert (harter Tag: das Längere von locker und Intervallen)
  function ausdauerMin(a) {
    if (!a || !Array.isArray(a.minuten)) return 0;
    return Math.max(+a.minuten[1] || 0, a.hart && Array.isArray(a.hart.minuten) ? +a.hart.minuten[1] || 0 : 0);
  }
  // Zeit für einen Satz in Sekunden. In Vorlagen-Tagen zählen Dehnen und Mobilität mit ihrer Haltezeit (einseitig: beide Seiten), sonst wie bisher.
  function satzSek(W, zs, u, ex, vorlageTag) {
    if (vorlageTag && ex && bewegungsform(W, ex)) {
      var halt = u.einheit === 'sek' && Array.isArray(u.wdh) ? mitte(u.wdh) * (ex.einseitig ? 2 : 1) : zs.isolation;
      return halt + mitte(u.pause || [15, 30]);
    }
    return ((ex || {}).rolle === 'grund' ? zs.grund : zs.isolation) + mitte(u.pause || [60, 120]);
  }
  // Dehnblock der Vorlage Beweglichkeit: n Dehnungen für einen Tag. Zuerst die Kern-Dehnungen (bis je kern_pro_woche pro Woche), lieber Muskeln, die heute
  // gearbeitet haben, nicht dieselbe wie am Tag davor, sonst Abwechslung (nutz = wie oft schon gewählt). Nur, was uebungErlaubt durchlässt.
  function dehnAuswahl(W, ctx, B, t0, vorher, n, kernZahl, nutz) {
    var kern = arr(B.dehnen_kern), alleD = kern.concat(arr(B.dehnen_weitere)), kpw = +B.kern_pro_woche || 2;
    var trainiert = {}, gestern = {}, gewaehlt = [], da = {};
    arr(t0.uebungen).forEach(function (u) { var ex = W.index[u.id]; da[u.id] = true; if (ex && !bewegungsform(W, ex)) arr(ex.muskel_primaer).forEach(function (m) { trainiert[m] = true; }); });
    if (vorher) arr(vorher.uebungen).forEach(function (u) { if (u.slot && u.slot.vorlage === 'dehnen') gestern[u.id] = true; });
    for (var j = 0; j < n; j++) {
      var best = null, bestW = -1e9;
      alleD.forEach(function (id, li) {
        var ex = W.index[id];
        if (!ex || da[id] || gewaehlt.indexOf(id) >= 0 || uebungErlaubt(ex, ctx).length) return;
        var w = (kern.indexOf(id) >= 0 && (kernZahl[id] || 0) < kpw ? 10 : 0) + (arr(ex.muskel_primaer).some(function (m) { return trainiert[m]; }) ? 3 : 0) - (gestern[id] ? 5 : 0) - (nutz[id] || 0) * 2 - li * 0.01;
        if (w > bestW) { bestW = w; best = ex; }
      });
      if (!best) break;
      gewaehlt.push(best.id);
    }
    return gewaehlt;
  }
  function vorlageEinbauen(W, ctx, k, VP, tage, scr, gruppen, warnungen) {
    var D = VP.def, info = { id: VP.id, name: D.name || VP.id };
    tage.forEach(function (t) { t.vorlage = VP.id; });
    var typen = []; tage.forEach(function (t) { if (typen.indexOf(t.typ) < 0) typen.push(t.typ); });   // in der Reihenfolge, in der sie zuerst vorkommen
    var tageVon = function (typ) { return tage.filter(function (t) { return t.typ === typ; }); };
    var idx = function (t) { return tage.indexOf(t); };
    var erlaubt = function (id, t) {
      var ex = W.index[id];
      return ex && !t.uebungen.some(function (u) { return u.id === id; }) && uebungErlaubt(ex, ctx).length === 0 ? ex : null;
    };
    var rang = function (ids) { return function (a, b) { return (ctx.benutzt[a] || 0) - (ctx.benutzt[b] || 0) || ids.indexOf(a) - ids.indexOf(b); }; };
    var dazu = function (typ, ex, slot) {   // gleicher Tagestyp = gleiche Übungen
      tageVon(typ).forEach(function (t) {
        var u = { id: ex.id, slot: Object.assign({ muster: ex.muster }, slot) };
        if (slot.index < 0) t.uebungen.unshift(u); else t.uebungen.push(u);
        ctx.benutzt[ex.id] = (ctx.benutzt[ex.id] || 0) + 1;
        if (!bewegungsform(W, ex)) arr(ex.muskel_primaer).forEach(function (m) { ctx.abdeckung[m] = (ctx.abdeckung[m] || 0) + 1; });
      });
    };

    if (VP.id === 'athletik') {
      var S = D.schnellkraft || {}, G = D.grundlage || {};
      var sperre = nichtBeiGrund(W, k, gruppen, scr, S.nicht_bei_wie || 'beine_schnellkraft');
      var jung = !(+k.alter >= 18), dosis = jung && S.unter_18 ? S.unter_18 : S, gw = ctx.grenzen.wdh;
      var wdhFuer = function (id) { return (!jung && S.wdh_je_uebung && S.wdh_je_uebung[id]) || dosis.wdh || S.wdh || [3, 5]; };
      // Dosis der Schnellkraft muss in die Wiederholungs-Grenze der Zielgruppe passen (z. B. unter 18: 8–15), sonst keine Schnellkraft
      var schnellOk = function (id, t) {
        if (sperre) return null;
        var ex = erlaubt(id, t), w = wdhFuer(id);
        return ex && (!gw || (w[0] >= gw[0] && w[1] <= gw[1])) ? ex : null;
      };
      var schnellSlot = function (ex) {
        var s = +dosis.saetze || 3;
        return { index: -1, vorlage: 'schnell', saetze: [s, s], wdh: wdhFuer(ex.id).slice(), pause: (S.pause || [120, 180]).slice(), rir: (S.rir || [3, 4]).slice(), vnotiz: S.notiz || '' };
      };
      var maxT = +S.sprung_tage_max || 2, sprungTage = [], plyoTage = [];
      var nebenan = function (liste, typ) { return tageVon(typ).some(function (t) { return liste.some(function (i) { return Math.abs(i - idx(t)) <= 1; }); }); };
      var leer = { uebungen: [] };
      info.schnell_moeglich = arr(S.unten).concat(arr(S.oben), arr(S.huefte)).some(function (id) { return !!schnellOk(id, leer); });
      info.sperre = sperre;
      info.sprung_tage_max = maxT;
      typen.forEach(function (typ) {
        if (typ === LEICHTER_TAG) return;
        var tt = tageVon(typ), t0 = tt[0], mu = t0.uebungen.map(function (u) { return W.index[u.id].muster; }), n = tt.length;
        var beine = mu.some(function (m) { return /^(kniedominant|hueftdominant|ausfallschritt)$/.test(m); }), drueck = mu.some(function (m) { return /_druecken$/.test(m); });
        var wahl = function (ids) { return arr(ids).slice().sort(rang(arr(ids))).filter(function (id) { return schnellOk(id, t0); })[0]; };
        var id = null;
        // je Tag eine Schnellkraft-Übung: Sprung (höchstens an maxT Tagen, nie an zwei Tagen hintereinander) → Kettlebell Swing → explosiver Liegestütz → sonst Athletik-Grundlage
        if (beine && sprungTage.length + n <= maxT && !nebenan(sprungTage, typ) && (id = wahl(S.unten))) tt.forEach(function (t) { sprungTage.push(idx(t)); });
        else if (beine && (id = wahl(S.huefte))) { /* Swing */ }
        else if (drueck && plyoTage.length + n <= maxT && !nebenan(plyoTage, typ) && (id = wahl(S.oben))) tt.forEach(function (t) { plyoTage.push(idx(t)); });
        else id = null;
        if (id) { dazu(typ, W.index[id], schnellSlot(W.index[id])); return; }
        if (!beine) return;
        var muDa = {}; mu.forEach(function (m) { muDa[m] = true; });
        var g = arr(G.uebungen).slice().sort(function (a, b) {
          var ea = W.index[a] || {}, eb = W.index[b] || {};
          return (muDa[ea.muster] ? 1 : 0) - (muDa[eb.muster] ? 1 : 0) || rang(arr(G.uebungen))(a, b);
        }).map(function (x) { return erlaubt(x, t0); }).filter(Boolean)[0];
        if (g) dazu(typ, g, { index: -1, vorlage: 'grundlage', saetze: [2, 3], vnotiz: G.notiz || '' });
        else warnungen.push('Vorlage Athletik: ' + t0.name + ' ohne Schnellkraft und ohne Athletik-Grundlage (Level, Beschwerden oder Ausrüstung).');
      });
      if (sperre && !jung) warnungen.push('Vorlage Athletik: keine Sprünge und keine Schnellkraft (' + sperre + '), stattdessen Athletik-Grundlage.');
    }

    if (VP.id === 'beweglichkeit') {
      var B = D, kern = arr(B.dehnen_kern), kpw = +B.kern_pro_woche || 2, kernZahl = {};
      var halten = +k.alter >= 65 && B.halten_sek_ab_65 ? B.halten_sek_ab_65 : (B.halten_sek || [30, 30]);
      var nProTag = 5, grenzen = Object.keys(B.dehnungen_pro_tag || {}).map(Number).filter(function (x) { return x > 0; }).sort(function (a, b) { return a - b; });
      for (var gi = 0; gi < grenzen.length; gi++) if (k.minuten <= grenzen[gi]) { nProTag = +B.dehnungen_pro_tag[String(grenzen[gi])] || 5; break; }
      var sB = +B.saetze || 2;
      typen.forEach(function (typ) {
        var tt = tageVon(typ), t0 = tt[0], i0 = idx(t0), vorher = i0 > 0 ? tage[i0 - 1] : null;
        // 1 Mobilitätsübung zum Start (Abwechslung zwischen den Tagen)
        var mob = arr(B.mobil).slice().sort(rang(arr(B.mobil))).map(function (id) { return erlaubt(id, t0); }).filter(Boolean)[0];
        if (mob) dazu(typ, mob, { index: -2, vorlage: 'mobil', saetze: [2, 2], vnotiz: B.mobil_notiz || '' });
        // Dehnblock am Ende (Auswahl in dehnAuswahl; nach dem Einpassen in die Zeit wählt dehnblockNeu mit der dann festen Zahl noch einmal)
        var gewaehlt = dehnAuswahl(W, ctx, B, t0, vorher, nProTag, kernZahl, ctx.benutzt);
        gewaehlt.forEach(function (id, j2) {
          dazu(typ, W.index[id], { index: 100 + j2, vorlage: 'dehnen', saetze: [sB, sB], wdh: halten.slice(), vnotiz: B.dehnen_notiz || '' });
          kernZahl[id] = (kernZahl[id] || 0) + tt.length;
        });
        if (gewaehlt.length < Math.min(2, nProTag)) warnungen.push('Vorlage Beweglichkeit: ' + t0.name + ' mit nur ' + gewaehlt.length + ' Dehnung(en) (Beschwerden oder Gesundheits-Check).');
      });
      info.kern = kern.filter(function (id) { return W.index[id] && uebungErlaubt(W.index[id], ctx).length === 0; });
      info.kern_pro_woche = kpw;
      info.kern_zahl = kernZahl;   // Stand vor dem Einpassen in die Zeit (fürs Kürzen)
    }

    if (VP.id === 'ausdauer' && ctx.grenzen.we && !(ctx.grenzen.we.stufe && ctx.grenzen.we.stufe.id === 'aufbau')) {
      // Wiedereinstieg (strenger, wie im normalen Generator): Ausdauer und Puls-Übungen belasten die Stelle oft mit, darum nur nach Vorgabe. Devin trägt sie selbst ein.
      warnungen.push('Wiedereinstieg: Ausdauer am Gerät nur nach Vorgabe von Arzt oder Physio. Der Ausdauer-Block fehlt darum, bitte selbst eintragen.');
      info.hart_tage_max = 0;
    } else if (VP.id === 'ausdauer') {
      var A = D, L = A.locker || {}, Z = A.zuegig || {}, cI = {};
      arr(W.aufwaermen_cardio && W.aufwaermen_cardio.cardio).forEach(function (c) { cI[c.id] = c; });
      var CW = W.aufwaermen_cardio && W.aufwaermen_cardio.cardio_wahl, gs = CW && CW.gelenkschonend;
      var bes = arr(k.beschwerden).filter(function (b) { return b && b !== 'keine'; }), bm = bmi(k);
      var lockerId = +k.level >= 3 && L.cardio_id_ab_level_3 ? L.cardio_id_ab_level_3 : L.cardio_id, lc = cI[lockerId] || {};
      var art = k.ort === 'zuhause' ? (lc.art || A.art) : A.art;
      // Gelenkschonend (strenger als cardio_wahl): Rücken → nur Rad; Knie, Hüfte oder BMI ab 30 → Rad oder Rudern
      if (gs && bes.indexOf('ruecken') >= 0) art = gs.art_ruecken || gs.art;
      else if (gs && (bes.some(function (b) { return b === 'huefte' || arr(gs.beschwerden).indexOf(b) >= 0; }) || (bm != null && bm >= gs.bmi_ab))) art = gs.art;
      var mm = (L.minuten_nach_level || {})[String(k.level)] || lc.dauer_min || [20, 30];
      var aufwR = A.aufwaermen_rest_min != null ? +A.aufwaermen_rest_min : 4, kraftMin = +A.kraft_min || 15, minMin = +L.minuten_min || 10;
      var platz = Math.max(minMin, Math.floor((k.minuten - aufwR - kraftMin) / 5) * 5);
      var lo = clamp(+mm[0], minMin, platz);
      info.minuten_min = minMin;
      // Einmal pro Woche zügig: ab Level 2, ohne Beschwerden und Auffälligkeiten im Gesundheits-Check, nur erlaubte Zielgruppen, nicht im Wiedereinstieg
      var zg = arr(gruppen).map(function (z) { return z.id; }), hart = null;
      var hartOk = +k.level >= (+Z.level_min || 2) && !arr(scr.anpassen).length && !bes.length && !ctx.grenzen.we &&
        zg.every(function (id) { return arr(Z.zielgruppen_erlaubt).indexOf(id) >= 0; });
      if (hartOk) {
        var hId = +k.alter >= 18 && +k.level >= 4 && Z.cardio_id_ab_level_4 && cI[Z.cardio_id_ab_level_4] ? Z.cardio_id_ab_level_4 : Z.cardio_id;
        var hm = hId === Z.cardio_id ? (Z.minuten || (cI[hId] || {}).dauer_min) : cI[hId].dauer_min;
        if (hId !== Z.cardio_id && !(hm && hm[1] <= k.minuten - aufwR - kraftMin)) { hId = Z.cardio_id; hm = Z.minuten || (cI[hId] || {}).dauer_min; }
        if (cI[hId] && hm && hm[1] <= k.minuten - aufwR - kraftMin) hart = { id: hId, minuten: hm.slice() };
      }
      var hartIdx = hart ? Math.floor((tage.length - 1) / 2) : -1;
      tage.forEach(function (t, i) {
        t.aufw_min = aufwR;
        var a = { name: L.name || 'Ausdauer locker', art: art, cardio_id: lockerId, minuten: [lo, lo], minuten_max: Math.max(lo, +mm[1] || lo),
          intensitaet: lc.intensitaet || '', steigern: L.steigern || '' };
        if (i === hartIdx) {
          var hc = cI[hart.id];
          a.hart = { name: Z.name || 'Ausdauer zügig', cardio_id: hart.id, minuten: hart.minuten.slice(), protokoll: hc.protokoll || '', intensitaet: hc.intensitaet || '',
            ab_woche: +Z.ab_woche || 4, vorher: Z.vorher || '' };
        }
        t.ausdauer = a;
      });
      info.hart_tage_max = +Z.pro_woche || 1;
      // Zum Schluss Puls noch einmal hoch: Hampelmann oder Hohe Knie nur für Erwachsene ohne Sperren für Sprünge und BMI unter 30, sonst Seitschritte mit Armheben
      var F = A.finisher || {};
      var ohneSprung = !(+k.alter >= 18) || (bm != null && bm >= 30) || !!nichtBeiGrund(W, k, gruppen, scr, 'beine_schnellkraft');
      var fIds = (ohneSprung ? [] : arr(F.uebungen)).concat(F.ohne_sprung ? [F.ohne_sprung] : []);
      typen.forEach(function (typ) {
        var t0 = tageVon(typ)[0], sF = +F.saetze || 2;
        var ex = fIds.slice().sort(function (a, b) { return (a === F.ohne_sprung ? 1 : 0) - (b === F.ohne_sprung ? 1 : 0) || rang(fIds)(a, b); }).map(function (id) { return erlaubt(id, t0); }).filter(Boolean)[0];
        if (ex) dazu(typ, ex, { index: 90, vorlage: 'cardio', saetze: [sF, sF], vnotiz: F.notiz || '' });
      });
    }
    return info;
  }

  /* ---------- Beschwerde-Art: plan_regeln (seit 13.11.2026, beschwerden_arten.json) ----------
   * Was ein Hinweis der Art dem Kunden zusagt („Außenrotation gehört in jeden Oberkörpertag“, „mindestens 3 Mal pro Woche Oberschenkel“,
   * „mehr ziehen als drücken“), baut der Generator auch ein. Gewählt wird nur, was uebungErlaubt durchlässt; sonst Warnung an Devin. */
  function artUebungWahl(W, ctx, ids, imTag) {
    var kand = arr(ids).map(function (id, i) { return { ex: W.index[id], i: i }; }).filter(function (x) {
      return x.ex && !imTag[x.ex.id] && uebungErlaubt(x.ex, ctx).length === 0;
    });
    var wert = function (x) { return punkte(x.ex, ctx, { muster: x.ex.muster, index: 99 }) - x.i * 0.01; };
    kand.sort(function (a, b) { return wert(b) - wert(a); });
    return kand.length ? kand[0].ex : null;
  }
  function artNamen(W, ids) { return arr(ids).map(function (id) { return (W.index[id] || {}).name || id; }).join(', '); }
  // uebung_je_tag: an jedem Krafttag mit einem der Muster eine der Übungen (steht sie schon drin, bleibt sie geschützt)
  function artPflichtEinbauen(W, ctx, tag, imTag, warnungen) {
    arr(ctx.grenzen.artPflicht).forEach(function (x) {
      var r = x.regel;
      if (!tag.uebungen.some(function (u) { return arr(r.tage_mit_muster).indexOf(W.index[u.id].muster) >= 0; })) return;
      var schon = tag.uebungen.filter(function (u) { return arr(r.uebungen).indexOf(u.id) >= 0; })[0];
      if (schon) { schon.slot.art = schon.slot.art || x.art; return; }
      var ex = artUebungWahl(W, ctx, r.uebungen, imTag);
      if (!ex) { warnungen.push(x.name + ': ' + tag.name + ' ohne ' + artNamen(W, r.uebungen) + ' (Ausrüstung, Level oder Beschwerden). ' + (r.warum || '')); return; }
      tag.uebungen.push({ id: ex.id, slot: { muster: ex.muster, index: 99, art: x.art } });
      ctx.benutzt[ex.id] = (ctx.benutzt[ex.id] || 0) + 1;
      arr(ex.muskel_primaer).forEach(function (m) { ctx.abdeckung[m] = (ctx.abdeckung[m] || 0) + 1; });
      imTag[ex.id] = true;
    });
  }
  // muskel_min_tage: der Muskel an mindestens so vielen Krafttagen. Fehlende Tage (möglichst weit weg von den Tagen mit dem Muskel)
  // bekommen eine der Übungen, gleicher Tagestyp = gleiche Übungen.
  function artMuskelTageEinbauen(W, ctx, tage, warnungen) {
    arr(ctx.grenzen.artMuskelTage).forEach(function (x) {
      var r = x.regel, m = r.muskel, soll = +r.tage || 0;
      var kraft = tage.filter(function (t) { return t.typ !== LEICHTER_TAG; });
      var hat = function (t) { return t.uebungen.some(function (u) { return arr(W.index[u.id].muskel_primaer).indexOf(m) >= 0; }); };
      var schutz = 0;
      while (kraft.filter(hat).length < soll && schutz++ < 14) {
        var mit = tage.map(function (t, i) { return hat(t) && t.typ !== LEICHTER_TAG ? i : -1; }).filter(function (i) { return i >= 0; });
        var abstand = function (t) {
          var i = tage.indexOf(t), n = tage.length;
          return Math.min.apply(null, mit.map(function (j) { var d = Math.abs(i - j); return Math.min(d, n - d); }).concat([99]));
        };
        var kand = kraft.filter(function (t) { return !hat(t); }).sort(function (a, b) { return abstand(b) - abstand(a); });
        if (!kand.length) break;
        var tag = kand[0], imTag = {};
        tag.uebungen.forEach(function (u) { imTag[u.id] = true; });
        var ex = artUebungWahl(W, ctx, r.uebungen, imTag);
        if (!ex) break;
        tage.forEach(function (t) {
          if (t.typ !== tag.typ) return;
          t.uebungen.push({ id: ex.id, slot: { muster: ex.muster, index: 99, art: x.art } });
          ctx.benutzt[ex.id] = (ctx.benutzt[ex.id] || 0) + 1;
          arr(ex.muskel_primaer).forEach(function (mm) { ctx.abdeckung[mm] = (ctx.abdeckung[mm] || 0) + 1; });
        });
      }
      var n = kraft.filter(hat).length;
      if (n < soll) warnungen.push(x.name + ': ' + muskelLesbar(m) + ' nur an ' + n + ' von mindestens ' + soll + ' Krafttagen (zu wenig Krafttage oder keine erlaubte Übung aus ' + artNamen(W, r.uebungen) + '). ' + (r.warum || ''));
    });
  }
  // ziehen_mind_druecken: Sätze Ziehen pro Woche ≥ Sätze Drücken. Erst einen Zug-Satz dazu, wenn Zeit, Satzgrenze und Wochenvolumen
  // es erlauben (nicht im Wiedereinstieg, nicht an Bausteintagen), sonst einen Drück-Satz weniger (nie unter die Mindestzahl, Überkopf zuerst).
  function ziehenAusgleichen(W, ctx, tage, warnungen, o) {
    var Z = /_ziehen$/, D = /_druecken$/;
    var summe = function (re) { return tage.reduce(function (a, t) { return a + t.uebungen.reduce(function (b, u) { return b + (re.test(W.index[u.id].muster) ? u.saetze : 0); }, 0); }, 0); };
    var gruppe = function (t, u) {   // dieselbe Übung an allen Tagen desselben Typs
      var g = [];
      tage.forEach(function (tt) { if (tt.typ === t.typ) tt.uebungen.forEach(function (uu) { if (uu.id === u.id) g.push({ t: tt, u: uu }); }); });
      return g;
    };
    var satzZeit = function (u) { var ex = W.index[u.id]; return ((ex.rolle === 'grund' ? o.zeitSatz.grund : o.zeitSatz.isolation) + mitte(u.pause)) / 60; };
    var geaendert = {}, schutz = 0;
    while (summe(Z) < summe(D) && schutz++ < 80) {
      var istV = volumenIst(W, tage), plus = [], minus = [];
      tage.forEach(function (t) {
        if (t.typ === LEICHTER_TAG) return;
        t.uebungen.forEach(function (u) {
          var ex = W.index[u.id];
          if (Z.test(ex.muster) && u.saetze < o.obergrenze && !ctx.grenzen.we && !istBausteinTyp(t.typ)) {
            var g = gruppe(t, u);
            var zeitOk = g.every(function (x) { return o.dauer(x.t) + satzZeit(x.u) <= ctx.kunde.minuten; });
            var volOk = arr(ex.muskel_primaer).every(function (m) { return (istV[m] || 0) + g.length <= o.volHoch; });
            if (zeitOk && volOk) plus.push({ g: g, s: u.saetze, rang: 0 });
          }
          if (D.test(ex.muster) && u.saetze > o.untergrenze) minus.push({ g: gruppe(t, u), s: u.saetze, rang: ex.muster === 'vertikal_druecken' ? 1 : 0 });
        });
      });
      var wahl = null, d = 0;
      if (plus.length) { plus.sort(function (a, b) { return a.s - b.s; }); wahl = plus[0]; d = 1; }
      else if (minus.length) { minus.sort(function (a, b) { return (b.s - a.s) || (b.rang - a.rang); }); wahl = minus[0]; d = -1; }
      if (!wahl) break;
      wahl.g.forEach(function (x) { x.u.saetze += d; geaendert[x.u.id] = true; });
    }
    if (summe(Z) < summe(D)) warnungen.push(ctx.grenzen.ziehenMind.map(function (x) { return x.name; }).join(', ') + ': Ziehen ' + summe(Z) + ' Sätze, Drücken ' + summe(D) + ' Sätze pro Woche. Der Hinweis sagt mehr ziehen als drücken, bitte von Hand ausgleichen.');
    return geaendert;
  }

  // Ersatz: zuerst gleiches Bewegungsmuster und gleicher Hauptmuskel, dann verwandtes Muster
  function alternativen(W, ctx, ex) {
    var prim = arr(ex.muskel_primaer)[0];
    var verwandt = MUSTER_ERSATZ[ex.muster] || [];
    function rang(e) {
      var r = 0;
      if (e.muster === ex.muster) r += 10;
      else if (verwandt.indexOf(e.muster) >= 0) r += 4;
      if (arr(e.muskel_primaer).indexOf(prim) >= 0) r += 5;
      if (arr(ex.ersatz).indexOf(e.id) >= 0 || ex.regression === e.id || ex.progression === e.id) r += 3;
      return r;
    }
    var slot = { index: ex.rolle === 'grund' ? 0 : 4 };
    return W.uebungen.filter(function (e) {
      return e.id !== ex.id && (e.muster === ex.muster || verwandt.indexOf(e.muster) >= 0) && uebungErlaubt(e, ctx).length === 0;
    }).sort(function (x, y) { return (rang(y) + punkte(y, ctx, slot)) - (rang(x) + punkte(x, ctx, slot)); });
  }

  /* Wechsel und Tausch in der Kunden-App (09.11.2026, Devin: „jede Woche … eine neue Übung“, „gibt es diese Maschine nicht, sollen wir die ändern?“).
   * Die App kennt die Gesundheitsdaten nicht. Darum steht hier beim Bau des Links fest, was sie überhaupt anbieten darf: je Übung sichere Ersatzübungen mit eigener Dosis (a),
   * die ersten rt davon wechseln wochenweise. Alles läuft durch uebungErlaubt, wie beim Erstellen. Keine KI: Die Übungen wählt immer der Generator. */
  function wechselDaten(W, kundeIn, plan) {
    var R = W.regeln.wochen_wechsel, c = kontext(W, kundeIn), g = c.grenzen;
    var beschwerden = Object.keys(g.musterAnpassen).length > 0, fest = !!g.we || beschwerden;   // nach OP und bei Beschwerden wechselt nichts von selbst
    var imPlan = {};
    arr(plan.tage).forEach(function (t) { arr(t.uebungen).forEach(function (u) { imPlan[u.id] = true; }); });
    function eintrag(e) {
      var it = intensitaet(W, c.kunde, g, e), o = { i: e.id, w: it.wdh, r: it.rir, p: it.pause };
      if (it.einheit === 'sek') o.e = 'sek';
      if (e.einseitig) o.j = 1;
      return o;
    }
    function geraete(e) { return arr(e.ausruestung).slice().sort().join('+'); }
    var tage = arr(plan.tage).map(function (t) {
      var imTag = {}, rotiert = {};
      arr(t.uebungen).forEach(function (u) { imTag[u.id] = true; });
      return arr(t.uebungen).map(function (u) {
        var ex = W.index[u.id];
        if (!ex) return null;   // eigene Übung von Devin: dafür gibt es keine sicheren Ersatzübungen aus der Datenbank
        var prim = arr(ex.muskel_primaer)[0];
        var gleich = function (e) { return arr(e.muskel_primaer).indexOf(prim) >= 0; };
        var alle = alternativen(W, c, ex).filter(function (e) { return !imTag[e.id]; });
        var bleibt = c.liebling[ex.id] && (W.regeln.vorlieben || {}).liebling_nicht_wechseln;   // Lieblingsübung wechselt nicht von selbst (vorlieben)
        var pool = fest || bleibt || ex.rolle === 'grund' ? [] : alle.filter(function (e) {
          return e.muster === ex.muster && gleich(e) && e.rolle !== 'grund' && !imPlan[e.id] && !rotiert[e.id] && (eintrag(e).e === 'sek') === (u.einheit === 'sek');
        }).slice(0, R.zusatz_pool_max);
        pool.forEach(function (e) { rotiert[e.id] = true; });
        // Fehlt ein Gerät, helfen vor allem Übungen mit anderen Geräten: erst je Gerätekombination eine, dann auffüllen
        var liste = pool.slice(), gesehen = {}, reihe = alle.filter(gleich).concat(alle.filter(function (e) { return !gleich(e); }));
        gesehen[geraete(ex)] = true;
        liste.forEach(function (e) { gesehen[geraete(e)] = true; });
        reihe.forEach(function (e) { if (liste.length < R.tausch_max && !gesehen[geraete(e)]) { gesehen[geraete(e)] = true; liste.push(e); } });
        reihe.forEach(function (e) { if (liste.length < R.tausch_max && liste.indexOf(e) < 0) liste.push(e); });
        if (!liste.length) return null;
        var o = { a: liste.map(eintrag) };
        if (pool.length) o.rt = pool.length;
        return o;
      });
    });
    var fokus = g.we ? [] : arr(R.fokus).filter(function (f) { return !beschwerden || f.auch_bei_beschwerden; }).map(function (f) { return f.text; });
    return { fokus: fokus, tage: tage };
  }

  /* ---------- 4. Belastung ---------- */
  function zielWdh(W, k, grenzen) {
    var R = W.regeln && W.regeln.intensitaet && (W.regeln.intensitaet[k.ziel] || W.regeln.intensitaet.fitness_allgemein);
    return grenzen.wdh || (R && ((R.wdh_nach_level && R.wdh_nach_level[String(k.level)]) || R.wdh)) || null;
  }
  // Reha, Dehnen, Cardio: keine Kraftübungen, Regeln stehen in regeln_training.json unter bewegungsformen
  function bewegungsform(W, ex) {
    var b = W.regeln && W.regeln.bewegungsformen;
    return (ex && b && b.formen && b.formen[ex.muster]) || null;
  }
  function intensitaet(W, k, grenzen, ex) {
    var R = W.regeln.intensitaet[k.ziel] || W.regeln.intensitaet.fitness_allgemein;
    if (!R) throw new Error('Wissensbasis: keine Intensitätsregeln für Ziel ' + k.ziel);
    var lvl = String(k.level);
    var basis = ex.rolle === 'grund' || !R.wdh_isolation ? ((R.wdh_nach_level && R.wdh_nach_level[lvl]) || R.wdh) : R.wdh_isolation;
    var wdh = (grenzen.wdh || basis).slice();
    var exb = ex.wdh_bereich || wdh;
    var lo = Math.max(wdh[0], exb[0]), hi = Math.min(wdh[1], exb[1]);
    if (lo > hi) { lo = exb[0]; hi = exb[1]; }
    var rir = (R.rir && (R.rir[lvl] || R.rir[k.level])) || [2, 3];
    rir = [Math.max(rir[0], grenzen.rirMin), Math.max(rir[1], grenzen.rirMin)];
    var srI = grenzen.schlaf && grenzen.schlaf.regel;   // wenig Schlaf: freie Grundübungen mit mehr Reserve
    if (srI && srI.rir_min_frei_grund != null && ex.rolle === 'grund' && !maschinenUebung(ex)) rir = [Math.max(rir[0], srI.rir_min_frei_grund), Math.max(rir[1], srI.rir_min_frei_grund)];
    // A-Lizenz 01.12.2026 (B01): 0 Reserve (Versagen) nur ab Level 5 und nur an Maschine oder Isolation; freie Grundübungen behalten mindestens 1
    if (rir[0] < 1 && (+k.level < 5 || (ex.rolle === 'grund' && !maschinenUebung(ex)))) rir = [1, Math.max(rir[1], 1)];
    // A-Lizenz-Check 09.12.2026 (regeln_training.json → rir_regeln.leichte_lasten, strenger seit 06.11.2026): freie Grundübung, die bis ab_wdh Wiederholungen geht → mindestens rir_min Reserve, auch ab Level 4
    var llZ = W.regeln.rir_regeln && W.regeln.rir_regeln.leichte_lasten_zahlen;
    if (llZ && ex.rolle === 'grund' && !maschinenUebung(ex) && (ex.einheit || 'wdh') === 'wdh' && hi >= llZ.ab_wdh) rir = [Math.max(rir[0], llZ.rir_min), Math.max(rir[1], llZ.rir_min)];
    var pause = (R.pause_sek && (R.pause_sek[ex.rolle === 'grund' ? 'grund' : 'isolation'])) || [60, 120];
    var vpI = vorlagePlanVon(W, k), pk = vpI && vpI.def.pause_kraft;   // Plan-Vorlage Athletik: Kraft-Grundübungen mit 2–3 Minuten Pause (vorlagen_plan.athletik.pause_kraft)
    if (pk && ex.rolle === 'grund' && Array.isArray(pk.grund)) pause = pk.grund.slice();
    var form = bewegungsform(W, ex);
    if (form && ex.wdh_bereich) return { wdh: ex.wdh_bereich.slice(), einheit: ex.einheit || 'wdh', rir: form.ohne_rir ? null : rir, pause: (form.pause_sek || pause).slice() };   // Reha, Dehnen, Cardio: Dosis aus der Übung
    return { wdh: [lo, hi], einheit: ex.einheit || 'wdh', rir: rir, pause: pause };
  }

  // Ab wie vielen Wiederholungen ein Satz als Bestleistung zählt. 1 heißt: Ein einzelner Maximalversuch ist erlaubt (Devin, 09.11.2026), das geht nur, wenn regeln_training.json (intensitaet.kraft.einzelversuch) ihn zulässt und nichts am Kunden dagegen spricht.
  // Sonst bleibt es beim besten sauberen Satz: nie unter dem, was die Krafttabelle für das Level und die Zielgruppe erlaubt.
  function bestleistungMinWdh(W, k, grenzen, gruppen, scr) {
    var K = W.regeln.intensitaet.kraft, t = K && K.wdh_nach_level, lv = t && t[String(k.level)], e = K && K.einzelversuch;
    var ok = e && +k.alter >= e.ab_alter && +k.level >= e.ab_level && !arr(k.beschwerden).filter(function (b) { return b !== 'keine'; }).length && !arr(scr.anpassen).length && !grenzen.we &&
      arr(gruppen).every(function (g) { return arr(e.zielgruppen_erlaubt).indexOf(typeof g === 'string' ? g : g.id) >= 0; });
    return ok ? 1 : Math.max(lv ? lv[0] : 8, grenzen.wdh ? grenzen.wdh[0] : 1);
  }
  function wochenVolumen(W, k, grenzen) {
    var v = W.regeln.volumen_saetze_pro_muskel_woche[String(k.level)];
    if (!v) throw new Error('Wissensbasis: kein Wochenvolumen für Level ' + k.level);
    var f = (W.regeln.volumen_faktor_ziel || {})[k.ziel] || 1;
    // wenig Schlaf: Ziel am unteren Rand der Spanne, Stufe „Viel zu wenig“: Haltedosis. Nicht im ersten Durchgang von erstellePlan (ohneVolumen), dort wird wie ohne Schlaf-Angabe gebaut.
    var srV = grenzen.schlaf && !grenzen.schlaf.ohneVolumen && grenzen.schlaf.regel;
    // Trainer-Freigabe mit mehr Krafttagen (Devin 30.11.2026: „Mehr Sätze, bis zur Grenze“): Ziel am oberen Rand der Spanne. Wenig Schlaf geht vor.
    var frei = freigabeKrafttage(W, k) > 0;
    var ziel = (srV && srV.volumen === 'unten' ? v.min : frei ? v.max : mitte([v.min, v.max])) * f * grenzen.volumenFaktor;
    if (srV && srV.volumen_max != null) ziel = Math.min(ziel, srV.volumen_max);
    return { ziel: Math.round(ziel), bereich: [v.min, v.max], faktorZiel: f, faktorGruppe: grenzen.volumenFaktor };
  }

  /* ---------- 5. Split ---------- */
  function waehleSplit(W, k, warnungen) {
    var s = arr(W.regeln.splits).filter(function (x) { return x.tage === k.tage && imLevel(x.level, k.level); });
    if (!s.length) s = arr(W.regeln.splits).filter(function (x) { return x.tage === k.tage; });
    if (!s.length) throw new Error('Wissensbasis: kein Split für ' + k.tage + ' Tage');
    // Trainer-Freigabe (30.11.2026): zuerst die Splits mit genau so vielen Krafttagen, bevorzugt das nächste Level darüber
    var zielK = freigabeKrafttage(W, k);
    if (zielK) {
      var abst = function (x) { return Math.min.apply(null, arr(x.level).map(function (l) { return l >= k.level ? l - k.level : 10 + k.level - l; }).concat([99])); };
      var mehr = arr(W.regeln.splits).filter(function (x) { return x.tage === k.tage && krafttage(x.tage_aufbau).length === zielK; }).sort(function (a, b) { return abst(a) - abst(b); });
      if (mehr.length) s = mehr.concat(s.filter(function (x) { return mehr.indexOf(x) < 0; }));
    }
    if (k.split_wunsch === EIGEN) { var e = eigenerSplit(W, k, warnungen || []); if (e) return e; return s[0]; }
    if (k.split_wunsch) {
      var w = s.filter(function (x) { return x.id === k.split_wunsch; })[0];
      if (w) return w;
      var nichtLevel = arr(W.regeln.splits).filter(function (x) { return x.id === k.split_wunsch; })[0];
      if (nichtLevel && warnungen) warnungen.push('„' + nichtLevel.name + '“ passt nicht zu diesem Level oder dieser Tageszahl. Stattdessen: ' + s[0].name + '.');
    } else if (k.split_art && k.split_art !== 'egal') {   // Wunsch des Kunden aus der Analyse; Devins Auswahl (split_wunsch) geht vor
      var arten = W.regeln.split_wunsch_arten || {}, ids = arr(arten.splits && arten.splits[k.split_art]);
      var passt = s.filter(function (x) { return ids.indexOf(x.id) >= 0; })[0];
      if (passt) return passt;
      if (ids.length && warnungen) warnungen.push('Kunde wünscht „' + ((arten.namen || {})[k.split_art] || k.split_art) + '“, das passt nicht zu Level ' + k.level + ' und ' + k.tage + ' Tagen. Stattdessen: ' + s[0].name + '.');
    }
    return s[0];
  }

  /* ---------- Tage aus Muskelgruppen (seit 09.11.2026, Wissensbasis planarten.json → regeln.split_bausteine) ---------- */
  var EIGEN = 'eigen';
  function bausteinGruppen(W) { return arr(W.regeln.split_bausteine && W.regeln.split_bausteine.gruppen); }
  function bausteinTyp(gruppen) { return 'b:' + gruppen.join('+'); }
  function istBausteinTyp(typ) { return /^b:/.test(typ); }
  function gruppenAusTyp(W, typ) {
    var alle = bausteinGruppen(W);
    return typ.slice(2).split('+').map(function (id) { return alle.filter(function (g) { return g.id === id; })[0]; }).filter(Boolean);
  }
  // Tagestyp aus Bausteinen, Form wie regeln.tagestypen. Reihenfolge: große Gruppen vorn, je Gruppe ihre Plätze am Stück.
  function tagAusBausteinen(W, typ, minuten) {
    var R = W.regeln, gruppen = gruppenAusTyp(W, typ);
    var gross = gruppen.filter(function (g) { return g.gross; }), klein = gruppen.filter(function (g) { return !g.gross; });
    var sortiert = gross.concat(klein);
    var richt = (R.uebungen_pro_einheit && R.uebungen_pro_einheit.richtwert_nach_minuten) || {};
    var stufen = Object.keys(richt).map(Number).sort(function (a, b) { return a - b; });
    var ziel = (R.uebungen_pro_einheit && R.uebungen_pro_einheit.max) || 8;
    for (var i = 0; i < stufen.length; i++) if (minuten <= stufen[i]) { ziel = richt[stufen[i]]; break; }
    var anzahl = sortiert.map(function () { return 0; }), summe = 0, weiter = true;
    while (summe < ziel && weiter) {
      weiter = false;
      for (var j = 0; j < sortiert.length && summe < ziel; j++) {
        if (anzahl[j] < arr(sortiert[j].slots).length) { anzahl[j]++; summe++; weiter = true; }
      }
    }
    var reihe = [];
    sortiert.forEach(function (g, gi) { arr(g.slots).slice(0, anzahl[gi]).forEach(function (s) { reihe.push(Object.assign({}, s, { baustein: g.id })); }); });
    var zuerst = [];
    klein.slice().reverse().forEach(function (g) { arr(g.slots).forEach(function (s) { if (zuerst.indexOf(s.muster) < 0) zuerst.push(s.muster); }); });
    var fokus = [], familien = {};
    gruppen.forEach(function (g) {
      fokus = fokus.concat(arr(g.muskeln));
      if (g.art === 'ober') { familien.oberkoerper = true; }
      if (g.art === 'unter') { familien.unterkoerper = true; familien.beine = true; }
      if (g.art === 'rumpf') { familien.rumpf = true; }
    });
    return { name: gruppen.map(function (g) { return g.name; }).join(' + '), muster_reihenfolge: reihe, slot_muskel: [],
      streichen_zuerst: zuerst, muskeln_fokus: fokus, familien: Object.keys(familien) };
  }
  // Eigener Split: je Trainingstag eine Liste von Muskelgruppen (Feld split_eigen, Trainer-Seite)
  function eigenerSplit(W, k, warnungen) {
    var bekannt = {}; bausteinGruppen(W).forEach(function (g) { bekannt[g.id] = g; });
    var tage = arr(k.split_eigen).slice(0, k.tage).map(function (t) { return arr(t).filter(function (id, i, l) { return bekannt[id] && l.indexOf(id) === i; }); })
      .filter(function (t) { return t.length; });
    if (!tage.length) { warnungen.push('Eigener Split ist leer: Es gilt die normale Aufteilung.'); return null; }
    if (tage.length < k.tage) warnungen.push('Eigener Split: nur ' + tage.length + ' von ' + k.tage + ' Tagen sind belegt.');
    return { id: EIGEN, eigen: true, name: 'Eigener Split', beschreibung: tage.map(function (t, i) {
      return 'Tag ' + (i + 1) + ': ' + t.map(function (id) { return bekannt[id].name; }).join(' + '); }).join(' · '),
      tage_aufbau: tage.map(function (t) { return [bausteinTyp(t)]; }) };
  }
  function tagesDefinition(W, typ, minuten) {
    if (istBausteinTyp(typ)) return tagAusBausteinen(W, typ, minuten);
    return W.regeln.tagestypen[typ];
  }
  // Eigener Split: Hinweise für Devin (48 h Abstand, Einsteiger, Muskeln ohne Training)
  function splitPruefen(W, k, split, warnungen) {
    if (!split.eigen || split.we) return;
    var R = W.regeln, grossIds = {};
    bausteinGruppen(W).forEach(function (g) { if (g.gross) grossIds[g.id] = g.name; });
    var tage = split.tage_aufbau.map(function (t) { return istBausteinTyp(t[0]) ? t[0].slice(2).split('+') : []; });
    tage.forEach(function (t, i) {
      if (i === 0) return;
      var doppelt = t.filter(function (id) { return grossIds[id] && tage[i - 1].indexOf(id) >= 0; });
      if (doppelt.length) warnungen.push('Eigener Split: ' + doppelt.map(function (id) { return grossIds[id]; }).join(', ') + ' an Tag ' + i + ' und Tag ' + (i + 1) +
        '. Liegen die Tage direkt hintereinander, fehlt der Abstand von ' + ((R.split_regeln && R.split_regeln.mindestabstand_gleicher_muskel_h) || 48) + ' Stunden.');
    });
    if (k.level <= 1) warnungen.push('Eigener Split bei Level 1: Für Einsteiger sind 2 bis 3 Ganzkörper-Einheiten pro Woche empfohlen.');
    var einmal = Object.keys(grossIds).filter(function (id) { return tage.filter(function (t) { return t.indexOf(id) >= 0; }).length === 1; });
    if (einmal.length) warnungen.push('Eigener Split: ' + einmal.map(function (id) { return grossIds[id]; }).join(', ') + ' nur 1× pro Woche. Empfohlen sind 2×, damit sich die Sätze besser verteilen.');
  }

  // Mehr Tage als Krafttage fürs Level erlaubt (split_regeln.max_krafttage_pro_level):
  // die übrigen Tage werden leichte Rumpf-/Ausdauertage
  var LEICHTER_TAG = 'rumpf_ausdauer';
  function krafttage(aufbau) { return arr(aufbau).filter(function (t) { return t[0] !== LEICHTER_TAG; }); }
  function krafttageBegrenzen(W, k, split, warnungen, ag) {
    var R = W.regeln;
    // 30.11.2026: dieselbe Grenze wie überall (krafttageGrenze), damit die Trainer-Freigabe hier, im Baukasten und im Plan-Check gleich wirkt
    var lvlMax = R.split_regeln && R.split_regeln.max_krafttage_pro_level && R.split_regeln.max_krafttage_pro_level[String(k.level)];
    var max = krafttageGrenze(W, { kunde: k, level: k.level, ag: ag });
    var grund = 'Level ' + k.level;
    // Altersgrenze (z. B. unter 18) gilt, wenn sie strenger ist
    if (ag && ag.max_krafttage != null && max === ag.max_krafttage && (lvlMax == null || ag.max_krafttage < lvlMax)) grund = ag.name;
    var kraft = krafttage(split.tage_aufbau);
    if (lvlMax != null && max > lvlMax && kraft.length > lvlMax) warnungen.push('Trainer-Freigabe: ' + Math.min(kraft.length, max) + ' Krafttage statt höchstens ' + lvlMax + ' (Level ' + k.level + '). Mehr Belastung: Sätze pro Woche bis zur Obergrenze des Levels, auf Erholung und Schlaf achten.');
    if (!(max >= 1) || kraft.length <= max) return split;
    if (!R.tagestypen[LEICHTER_TAG]) throw new Error('Wissensbasis: Tagestyp ' + LEICHTER_TAG + ' fehlt');
    // Gerüst: reiner Kraft-Split mit genau max Tagen für dieses Level, sonst die ersten max Krafttage
    var basis = split.eigen ? null : arr(R.splits).filter(function (s) {
      return s.tage === max && imLevel(s.level, k.level) && krafttage(s.tage_aufbau).length === max;
    })[0];
    var kern = basis ? basis.tage_aufbau : kraft.slice(0, max);
    var leicht = split.tage_aufbau.length - max;
    // Leichte Tage gleichmäßig zwischen die Krafttage legen
    var nach = kern.map(function () { return 0; });
    for (var j = 0; j < leicht; j++) nach[Math.floor(j * max / leicht)]++;
    var aufbau = [];
    kern.forEach(function (t, i) {
      aufbau.push(t.slice());
      for (var n = 0; n < nach[i]; n++) aufbau.push([LEICHTER_TAG]);
    });
    warnungen.push(grund + ': höchstens ' + max + ' Krafttage pro Woche. ' +
      (leicht === 1 ? '1 Tag ist ein leichter Rumpf- und Ausdauertag.' : leicht + ' Tage sind leichte Rumpf- und Ausdauertage.'));
    var name = basis ? basis.name : kern.map(function (t) { return istBausteinTyp(t[0]) ? tagAusBausteinen(W, t[0], 60).name : (R.tagestypen[t[0]] || {}).name || typNameLesbar(t[0]); }).join(' / ');
    return { id: (basis || split).id + '_plus_' + leicht + '_leicht', eigen: split.eigen,
      name: name + ' + ' + (leicht === 1 ? 'Rumpf/Cardio-Tag' : leicht + ' Rumpf/Cardio-Tage'),
      beschreibung: max + ' Krafttage plus ' + leicht + ' leichte' + (leicht === 1 ? 'r Tag' : ' Tage') + ' (Grenze: ' + grund + ').',
      tage_aufbau: aufbau };
  }

  /* ---------- Sicherheit + Alter: Texte für den Plan ---------- */
  var ABBRUCH_TITEL = { schmerz_regel: 'Schmerz-Regel', nach_abbruch: 'Nach einem Abbruch' };
  function abbruchRegeln(W) {
    var a = (W.sicherheit && W.sicherheit.abbruch_regeln) || {};
    return Object.keys(a).filter(function (key) { return typeof a[key] === 'string' && a[key]; }).map(function (key) {
      var t = ABBRUCH_TITEL[key] || key.replace(/_/g, ' ').replace(/^./, function (c) { return c.toUpperCase(); });
      return { id: key, titel: t, text: a[key] };
    });
  }
  // alter_anpassung: Schlüssel unter_<Alter> (jünger als) und ab_<Alter> (so alt oder älter)
  function altersgruppe(key, alter) {
    var m = /^(unter|ab)_(\d+)$/.exec(key);
    if (!m || alter == null || alter === '' || isNaN(+alter)) return null;
    var grenze = +m[2];
    if (m[1] === 'unter' ? !(+alter < grenze) : !(+alter >= grenze)) return null;
    return m[1] + ' ' + grenze;
  }
  function alterHinweise(W, alter) {
    var A = (W.regeln && W.regeln.alter_anpassung) || {};
    return Object.keys(A).map(function (key) {
      var g = altersgruppe(key, alter);
      return g && arr(A[key]).length ? { id: key, titel: 'Training ' + g, hinweise: arr(A[key]) } : null;
    }).filter(Boolean);
  }
  // alter_anpassung.grenzen: feste Obergrenzen je Altersgruppe; mehrere passende → jeweils die strengste
  function alterGrenzen(W, alter) {
    var G = (W.regeln && W.regeln.alter_anpassung && W.regeln.alter_anpassung.grenzen) || {};
    var res = { name: '' };
    Object.keys(G).forEach(function (key) {
      var g = altersgruppe(key, alter);
      if (!g) return;
      ['max_krafttage', 'saetze_max'].forEach(function (f) {
        var v = G[key][f];
        if (typeof v === 'number' && (res[f] == null || v < res[f])) res[f] = v;
      });
      res.name = res.name || g.charAt(0).toUpperCase() + g.slice(1);
    });
    return res;
  }

  /* ---------- Ernährung: nur Grundregeln für Gesunde, alles aus rechner.json ---------- */
  // Formeln kommen als echte Funktionen (W.formeln = DK_FORMELN aus build.js), kein eval
  var ALLTAG_PAL = { sitzend: 'sitzend', gemischt: 'sitzend_etwas_bewegung', stehend_gehend: 'stehend_gehend', koerperlich_schwer: 'koerperlich_schwer' };
  // rechner.grenzen: Krankheiten/Zustände mit Ernährungsbezug, Essstörung, Schwangerschaft → keine Kalorien- oder Makrozahlen
  // A-Lizenz 01.12.2026: Gefäßkrankheiten und Krebs (auch früher) sperren die Zahlen wie Herz und schwere Erkrankung (strenger)
  var ERN_FRAGEN_SPERRE = /^(essstoerung|periode_aus|schwanger|diabetes|herz|bluthochdruck|schwere_erkrankung|gefaesse|krebs)/;
  var ERN_GRUPPEN_SPERRE = ['schwangerschaft', 'nach_geburt', 'diabetes_typ2', 'bluthochdruck', 'osteoporose', 'nach_krebs'];
  // Wächter Essstörung (A-Lizenz 01.12.2026, B43): Warnwort in den eigenen Worten des Kunden (Freitext der Analyse) → keine Kalorien- und Gewichtszahlen
  function essWarnwort(W, k) {
    var woerter = arr(W.sicherheit && W.sicherheit.essstoerung_waechter && W.sicherheit.essstoerung_waechter.woerter);
    if (!woerter.length || !k) return '';
    var texte = [];
    arr(W.anamnese && W.anamnese.abschnitte).forEach(function (a) { arr(a.felder).forEach(function (f) { if ((f.typ === 'lang' || f.typ === 'text') && f.id !== 'name' && f.id !== 'notizen_coach' && typeof k[f.id] === 'string') texte.push(k[f.id]); }); });   // notizen_coach = Devins eigene Notiz
    if (k.diktat && typeof k.diktat.zusammenfassung === 'string') texte.push(k.diktat.zusammenfassung);
    arr(k.nachrichten_texte).forEach(function (t) { if (typeof t === 'string') texte.push(t); });
    return essWarnwortIn(W, texte.join(' \n '));
  }
  function essWarnwortIn(W, text) {
    var woerter = arr(W.sicherheit && W.sicherheit.essstoerung_waechter && W.sicherheit.essstoerung_waechter.woerter);
    var t = String(text || '').toLowerCase();
    for (var i = 0; i < woerter.length; i++) if (t.indexOf(String(woerter[i]).toLowerCase()) >= 0) return woerter[i];
    var mu = arr(W.sicherheit.essstoerung_waechter.muster);
    for (var j = 0; j < mu.length; j++) { try { var mm = new RegExp(mu[j]).exec(t); if (mm) return mm[0].slice(0, 40); } catch (e) {} }
    var m = /nur\s*(noch)?\s*(\d{3,4})\s*(kcal|kalorien)/.exec(t);
    if (m && +m[2] < 1500) return m[0];
    return '';
  }
  function runde(x, auf) { return Math.round(x / auf) * auf; }
  function altersWert(tabelle, alter) {   // Schlüssel wie "15-18" oder "65+"
    var key = Object.keys(tabelle || {}).filter(function (s) {
      var m = /^(\d+)(?:-(\d+)|\+)$/.exec(s);
      return m && alter >= +m[1] && (m[2] == null || alter <= +m[2]);
    })[0];
    return key ? tabelle[key] : null;
  }
  function sportZuschlag(liste, tage) {
    var mit = arr(liste).map(function (z) { var m = /(\d+)\s*-\s*(\d+)/.exec(z.bedingung || ''); return m ? { von: +m[1], bis: +m[2], z: z.zuschlag } : null; }).filter(Boolean);
    var passt = mit.filter(function (x) { return tage >= x.von && tage <= x.bis; })[0];
    if (passt) return passt.z;
    var darunter = mit.filter(function (x) { return x.bis < tage; }).sort(function (a, b) { return b.bis - a.bis; })[0];
    return darunter ? darunter.z : 0;
  }
  function ernaehrung(W, k, scr, gruppen) {
    var RC = W.rechner || {}, F = W.formeln || {}, M = RC.makros || {}, ZA = RC.ziel_anpassung || {};
    if (k.ernaehrung_tipps === false || k.ernaehrung_tipps === 'nein') return { status: 'aus', gruende: ['Kunde möchte keine Ernährungstipps.'], hinweise: [] };
    var res = { status: 'zahlen', kalorien: null, eiweiss: null, fett_min_g: null, trinken_ml: null, ballaststoffe_g: null, gruende: [], hinweise: [] };
    var g = k.geschlecht === 'maennlich' || k.geschlecht === 'weiblich' ? k.geschlecht : null;
    var erwachsen = k.alter != null && k.alter >= 18;
    var b = bmi(k);
    var kat = erwachsen && b ? arr(RC.bmi_kategorien).filter(function (c) { return b < c.bis; })[0] : null;
    var aktion = (kat && kat.aktion) || '';

    // Trinken (allgemeine Info, gilt immer)
    var tr = k.alter != null ? altersWert(M.getraenke_ml_tag_dge, k.alter) : null;
    if (tr) res.trinken_ml = tr;
    if (M.wasser_hinweis) res.hinweise.push(M.wasser_hinweis);

    // Sperren: dann keine Kalorien- und Makrozahlen
    Object.keys(k.screening || {}).forEach(function (id) { if (ERN_FRAGEN_SPERRE.test(id) && ja(k, id)) res.gruende.push('Gesundheits-Check: ' + id); });
    arr(gruppen).forEach(function (z) { if (ERN_GRUPPEN_SPERRE.indexOf(z.id) >= 0) res.gruende.push(z.name); });
    var ew = essWarnwort(W, k);
    if (ew) { res.gruende.push('Warnzeichen Essstörung im Text („' + ew + '“)'); res.essstoerung_warnzeichen = true; var EW = W.sicherheit.essstoerung_waechter; res.hinweise.push(EW.text + (k.alter != null && k.alter < 18 && EW.unter_18 ? ' ' + EW.unter_18 : '')); }
    // strengere Regel gilt: rechner.grenzen sperrt schon unter BMI 17 („ärztlich abklären“)
    if (/keine Kalorien|Fachkraft|ärztlich abklären/.test(aktion)) res.gruende.push('BMI ' + fmt(b) + ' (' + kat.label + ')');
    if (k.alter != null && k.alter < 10) res.gruende.push('unter 10 Jahre');
    if (res.gruende.length) { res.status = 'allgemein'; return res; }

    // Kalorien
    var palStufe = arr(RC.pal_stufen).filter(function (s) { return s.id === ALLTAG_PAL[k.alltag_aktivitaet]; })[0];
    var fid = erwachsen ? 'mifflin_st_jeor' : 'schofield_10_17';
    var fehlt = [];
    if (!k.gewicht_kg) fehlt.push('Gewicht');
    if (erwachsen && !k.groesse_cm) fehlt.push('Größe');
    if (k.alter == null) fehlt.push('Alter');
    if (!g) fehlt.push('Geschlecht männlich/weiblich (Formel)');
    if (!palStufe) fehlt.push('Alltag (Job, Schule)');
    if (!F[fid] || !F.gesamtumsatz) fehlt.push('Formeln');
    if (!fehlt.length) {
      var pal = Math.min(palStufe.wert + sportZuschlag(RC.pal_sport_zuschlag, k.tage), RC.pal_max || 2.4);
      var nurErhalt = !erwachsen || /kein Defizit/.test(aktion);
      // „Bedarf statt Plus“ (Devin 23.11.2026): Wer Muskeln aufbauen UND abnehmen will und übergewichtig ist (BMI ab 25, rechner.json → ziel_anpassung.muskelaufbau.mit_fettabbau),
      // bekommt genau den Bedarf, kein Plus (Rekomposition). Gilt im Plan und auf der Analyse-Seite gleich, denn beide rechnen hier.
      var rek = (ZA.muskelaufbau || {}).mit_fettabbau, rekomp = !!(rek && arr(k.ziele_weitere).indexOf('fettabbau') >= 0 && b != null && b >= rek.ab_bmi);
      // Dieselbe Rechnung für jedes Gewicht (23.11.2026): so sagt je_kg, wie sich das Ziel mit dem Gewicht ändert (Feld e im Plan, Status in der App), ohne Alter, Größe oder Geschlecht weiterzugeben
      var rechne = function (kg) {
        var gu = erwachsen ? F.mifflin_st_jeor(kg, k.groesse_cm, k.alter, g) : F.schofield_10_17(kg, g), erh = F.gesamtumsatz(gu, pal), ziel = erh;
        if (k.ziel === 'fettabbau' && !nurErhalt && F.kalorien_fettabbau && k.alter >= ((ZA.fettabbau || {}).ab_alter || 18)) ziel = F.kalorien_fettabbau(gu, pal, k.alter, g);
        if (k.ziel === 'muskelaufbau' && erwachsen && F.kalorien_muskelaufbau && k.alter >= ((ZA.muskelaufbau || {}).ab_alter || 18)) ziel = rekomp ? erh : F.kalorien_muskelaufbau(gu, pal, k.alter);
        return { gu: gu, erh: erh, ziel: ziel };
      };
      var r0 = rechne(k.gewicht_kg), gu = r0.gu, erh = r0.erh, ziel = r0.ziel;
      res.kalorien = { grundumsatz: runde(gu, 10), erhaltung: runde(erh, 10), ziel: runde(ziel, 10), pal: Math.round(pal * 100) / 100, je_kg: Math.round((rechne(k.gewicht_kg + 1).ziel - ziel) * 10) / 10,
        art: ziel < erh - 1 ? 'defizit' : ziel > erh + 1 ? 'plus' : 'erhaltung', formel: (arr(RC.formeln).filter(function (f) { return f.id === fid; })[0] || {}).name || fid };
      if (!erwachsen && ZA.unter_18 && ZA.unter_18.hinweis) res.hinweise.unshift(ZA.unter_18.hinweis);
      if (k.ziel === 'fettabbau' && res.kalorien.art === 'erhaltung' && erwachsen) res.hinweise.unshift('Ein sicheres Kaloriendefizit ist hier nicht möglich: lieber mehr Bewegung im Alltag, bei Bedarf eine Ernährungsfachkraft fragen.');
      if (k.ziel === 'muskelaufbau' && rekomp && erwachsen) { res.kalorien.rekomposition = true; if (rek.hinweis) res.hinweise.unshift(rek.hinweis); }
      var ge = (arr(RC.formeln).filter(function (f) { return f.id === 'gesamtumsatz'; })[0] || {}).hinweis;
      if (ge) res.hinweise.unshift(ge);
      if (M.fett_g_pro_kg_min != null && M.fett_prozent_energie_min != null && M.kcal_pro_g) {
        res.fett_min_g = Math.round(Math.max(M.fett_g_pro_kg_min * k.gewicht_kg, ziel * M.fett_prozent_energie_min / 100 / M.kcal_pro_g.fett));
      }
    } else res.gruende.push('Für Kalorien fehlt: ' + fehlt.join(', '));

    // Eiweiß
    var ek = M.eiweiss_g_pro_kg || {}, gkg = null, art = '';
    if (!erwachsen) { var j = ek.jugendliche_15_18; if (k.alter >= 15 && j && g && j[g]) { gkg = [j[g], j[g]]; art = 'Jugendliche'; } }
    else if (k.alter >= 65 && ek.ab_65) {   // A-Lizenz B44b (Devin 01.12.2026): 1,0–1,2 g/kg, mit Krafttraining (jeder Plan von DK Coach, also wer Trainingstage hat) mindestens 1,2
      var kt65 = (+k.tage || 0) >= 1 && Array.isArray(ek.ab_65_krafttraining);
      gkg = kt65 ? ek.ab_65_krafttraining.slice() : Array.isArray(ek.ab_65) ? ek.ab_65.slice() : [ek.ab_65, ek.ab_65]; art = kt65 ? 'ab 65 mit Krafttraining (mindestens 1,2 g/kg)' : 'ab 65';
    }
    else if (k.ziel === 'muskelaufbau' || k.ziel === 'kraft') { gkg = ek.standard; art = 'Krafttraining'; }
    else if (k.ziel === 'fettabbau' && res.kalorien && res.kalorien.art === 'defizit') { gkg = ek.diaet; art = 'Krafttraining im Defizit'; }
    else { gkg = ek.sport; art = 'regelmäßiges Training'; }
    if (gkg && k.gewicht_kg) {
      var normal = arr(RC.bmi_kategorien).filter(function (c) { return c.label === 'Normalgewicht'; })[0];
      var bezug = erwachsen && b && normal && b > normal.bis ? normal.bis * Math.pow(k.groesse_cm / 100, 2) : k.gewicht_kg;
      res.eiweiss = { g_pro_kg: gkg, g_tag: [Math.round(gkg[0] * bezug), Math.round(gkg[1] * bezug)], bezug_kg: Math.round(bezug), art: art,
        pro_mahlzeit_g: M.eiweiss_pro_mahlzeit_g || null, mahlzeiten: M.eiweiss_mahlzeiten_pro_tag || null };
      if (bezug !== k.gewicht_kg && M.eiweiss_bezugsgewicht) res.hinweise.push(M.eiweiss_bezugsgewicht);
      if (gkg[1] > 2 && M.eiweiss_obergrenze_hinweis) res.hinweise.push(M.eiweiss_obergrenze_hinweis);
    }
    // Fett als Richtwert (rechner.makros.fett_prozent_energie_richtwert, nie unter der Untergrenze) und Kohlenhydrate als Rest der Kalorien nach Eiweiß
    // (Mitte des Bereichs) und Fett (rechner.makros.kohlenhydrate). Seit 07.11.2026, für „Deine Nährwerte“ auf der Analyse-Seite und den Plan.
    if (res.kalorien && res.eiweiss && res.fett_min_g != null && M.kcal_pro_g && M.fett_prozent_energie_richtwert != null) {
      res.fett_g = Math.max(res.fett_min_g, runde(res.kalorien.ziel * M.fett_prozent_energie_richtwert / 100 / M.kcal_pro_g.fett, 5));
      var khRest = (res.kalorien.ziel - (res.eiweiss.g_tag[0] + res.eiweiss.g_tag[1]) / 2 * M.kcal_pro_g.eiweiss - res.fett_g * M.kcal_pro_g.fett) / M.kcal_pro_g.kohlenhydrate;
      if (khRest > 0) res.kohlenhydrate_g = runde(khRest, 5);
    }
    if (k.alter != null && k.alter >= 19 && M.ballaststoffe_g_min) res.ballaststoffe_g = M.ballaststoffe_g_min;
    if (ja(k, 'medikamente')) res.hinweise.unshift('Du nimmst Medikamente: Stimm die Werte mit deinem Arzt ab.');
    if (/empfehlen/.test(aktion)) res.hinweise.unshift('BMI ' + fmt(b) + ' (' + kat.label + '): ' + aktion + '.');
    // Ernährungs-Check (Devin 23.11.2026): die 2 ersten Schritte aus „Was passt gerade zu deinem Essen?“ (sonst Eiweiß, Gemüse, Trinken) und Hand-Portionen für alle,
    // die nicht zählen. Nur mit Zahlen: Bei einer Sperre (Essstörung, Arzt, unter 10, starkes Unter- oder Übergewicht) gibt es auch keine Schritte und keine Portionen.
    var ES = RC.erste_schritte, HP = RC.hand_portionen;
    if (res.status === 'zahlen' && ES && ES.texte) {
      var muster = arr(k.essen_muster), sIds = arr(ES.reihenfolge).filter(function (id) { return muster.indexOf(id) >= 0; });
      arr(ES.auffuellen).forEach(function (id) { if (sIds.indexOf(id) < 0) sIds.push(id); });
      var veg = k.ernaehrungsform === 'vegan' || k.ernaehrungsform === 'vegetarisch' || k.ernaehrungsform === 'pescetarisch' ? '_' + k.ernaehrungsform : '';
      res.schritte = sIds.slice(0, 2).map(function (id) {
        var t = id === 'alkohol' && !erwachsen ? ES.texte.alkohol_unter_18 : id === 'eiweiss' ? ES.texte['eiweiss' + veg] || ES.texte.eiweiss : ES.texte[id];
        if (id === 'eiweiss' && veg !== '_vegan' && arr(k.unvertraeglichkeiten).indexOf('laktose') >= 0 && ES.texte.laktose_zusatz) t += ES.texte.laktose_zusatz;
        return { id: id, text: t };
      }).filter(function (s) { return !!s.text; });
    }
    if (res.status === 'zahlen' && HP && HP.pro_mahlzeit && g && HP.pro_mahlzeit[g] && (k.essen_zaehlen === 'grob' || k.essen_zaehlen === 'nein')) {
      // Anpassen nur für Erwachsene mit echtem Defizit oder Plus (unter 18 und bei „Bedarf statt Plus“ kein Weglassen und kein Dazunehmen)
      var anp = erwachsen && res.kalorien && ((k.ziel === 'fettabbau' && res.kalorien.art === 'defizit') || (k.ziel === 'muskelaufbau' && res.kalorien.art === 'plus'));
      res.hand = { pro_mahlzeit: HP.pro_mahlzeit[g], mahlzeiten: HP.mahlzeiten || 3, anpassen: anp ? (HP.anpassen || {})[k.ziel] || null : null };
    }
    if (res.status === 'zahlen' && k.gewicht_trend === 'gleich') res.gewicht_gleich = true;   // dann isst er gerade ungefähr seinen Bedarf
    return res;
  }

  // Nur die Ernährung, ohne ganzen Plan (Seite „Analyse für dich“ → „Deine Nährwerte“, 07.11.2026). Gleich streng wie erstellePlan:
  // Stoppt der Plan (Gesundheits-Check, unter 18 ohne Einwilligung der Eltern, ärztliche Freigabe für eine Zielgruppe), gibt es auch keine Zahlen.
  // Sonst genau dieselbe Rechnung wie im Plan (ernaehrung), also dieselben Zahlen, die Devin in seinem Plan sieht.
  function ernaehrungFuer(W, kundeIn) {
    var k = JSON.parse(JSON.stringify(kundeIn || {}));
    k.tage = +k.tage || +k.tage_pro_woche || 3; k.alter = k.alter != null && k.alter !== '' ? +k.alter : null;
    k.gewicht_kg = +k.gewicht_kg || null; k.groesse_cm = +k.groesse_cm || null;
    var scr = pruefeScreening(W, k), gruppen = ermittleZielgruppen(W, k, scr.zielgruppen);
    var stopp = scr.stopp.map(function (s) { return s.id; });
    gruppen.forEach(function (z) { if (z.arzt_freigabe === 'pflicht' && !k.arzt_freigabe) stopp.push('freigabe_' + z.id); });
    if (stopp.length) return { status: 'stopp', gruende: stopp, hinweise: [] };
    return ernaehrung(W, k, scr, gruppen);
  }

  /* ---------- 6. Plan bauen ---------- */
  // Schlaf (22.11.2026): Bei wenig Schlaf entsteht der Plan erst genau so wie ohne Schlaf-Angabe (gleiche Übungen, gleiche Zeit-Kürzung, gleiches „Plan verbessern“),
  // nur Reserve, Hinweise und Warnungen sind schon dabei. Ganz zum Schluss fallen Sätze weg (schlafAnpassen). So bleiben die Übungen gleich, und die Zahl der
  // gestrichenen Sätze im Hinweis stimmt. Ohne Schlaf-Angabe oder ausgeschlafen: unverändert der alte Weg.
  function erstellePlan(W, kundeIn, optionen) { return nachfrageEintragen(W, erstellePlanStufen(W, kundeIn, optionen), kundeIn); }   // Kurz nachgefragt (13.12.2026): nur Hinweise an Devin
  function erstellePlanStufen(W, kundeIn, optionen) {
    var s = kundeIn && !kundeIn.schlaf_kuerzung_aus ? schlafStufe(W, kundeIn) : null;
    var d = kundeIn && !kundeIn.schlaf_kuerzung_aus ? dranbleibenStufe(W, kundeIn) : null;   // vorsichtiger Start (13.12.2026)
    if ((!s || s.regel.volumen !== 'unten') && d) return dranbleibenPlan(W, kundeIn, optionen, d);
    if (!s || s.regel.volumen !== 'unten') return erstellePlanRoh(W, kundeIn, optionen);
    var kRoh = JSON.parse(JSON.stringify(kundeIn)); kRoh.schlaf_kuerzung_aus = true;
    var plan = erstellePlanRoh(W, kRoh, optionen);
    if (!plan || plan.status === 'stopp' || plan.status === 'fehler' || !arr(plan.tage).length) return plan;
    var ctx = kontext(W, kundeIn), volS = wochenVolumen(W, ctx.kunde, ctx.grenzen);
    var weg = schlafAnpassen(W, ctx.kunde, plan.tage, ctx.grenzen, volS);
    if (plan.volumen) plan.volumen.ziel_pro_muskel = volS.ziel;
    if (plan.schlaf) plan.schlaf.saetze_weniger = weg;
    if (weg) {
      var T = (W.regeln.schlaf_plan && W.regeln.schlaf_plan.texte) || {}, text = weg === 1 ? T.gekuerzt_1 : String(T.gekuerzt_n || '').replace('{n}', weg);
      var i = arr(plan.hinweise).indexOf(s.hinweise[0]);
      if (text && Array.isArray(plan.hinweise)) plan.hinweise.splice(i >= 0 ? i + 1 : plan.hinweise.length, 0, text);
    }
    // Vorsichtiger Start (13.12.2026) und wenig Schlaf zugleich: Die Schlaf-Kürzung setzt den Plan schon an den unteren Rand oder tiefer, darum nur Hinweis und Grund dazu
    if (d) dranbleibenEintragen(W, plan, d, 0, freigabeKrafttage(W, ctx.kunde) > 0, ctx.kunde, true);
    planNachrechnen(W, plan);
    return plan;
  }
  // Steigerung im Plan (11.12.2026, Steigerungs-Vorschlag): Modell-id, Ziel (Athletik-Vorlage eigens), Level und unter 18 für die Kunden-App (kompakt.js → pg),
  // dazu der Satz aus progression.app_vorschlag für „So steigerst du“. Die Zahlen rechnet die App selbst aus derselben Quelle.
  function progressionImPlan(R, prog, k, VP) {
    var AV = R.progression && R.progression.app_vorschlag, satz = AV && AV.satz_so_steigerst_du;
    return { id: prog.id, name: prog.name, regel: prog.regel + (satz ? ' ' + satz : ''), wann: R.progression.wann_steigern,
      ziel: VP && VP.id === 'athletik' ? 'athletik' : k.ziel, level: k.level, jung: k.alter != null ? k.alter < ((AV && AV.normal && AV.normal.ab_alter) || 18) : null };
  }
  function erstellePlanRoh(W, kundeIn, optionen) {
    optionen = optionen || {};
    var k = JSON.parse(JSON.stringify(kundeIn));
    k.level = +k.level || 1; k.tage = +k.tage || 3; k.alter = k.alter != null && k.alter !== '' ? +k.alter : null;
    k.minuten = +k.minuten_pro_einheit || +k.minuten || 60;
    k.gewicht_kg = +k.gewicht_kg || null; k.groesse_cm = +k.groesse_cm || null;
    var warnungen = [];
    var VP = vorlagePlanVon(W, k);   // Plan-Vorlage aus der App (02.12.2026): Ziel aus der Vorlage, wenn keins eingetragen ist
    if (VP && !k.ziel && VP.def.ziel) k.ziel = VP.def.ziel;
    var fehlt = ['ziel', 'ort'].filter(function (f) { return !k[f]; });
    if (fehlt.length) throw new Error('Angaben fehlen: ' + fehlt.join(', '));

    var scr = pruefeScreening(W, k);
    if (scr.stopp.length) {
      return { status: 'stopp', kunde: k, screening: scr,
        text: 'Kein Plan: mindestens eine Antwort im Gesundheits-Check verlangt zuerst eine ärztliche Abklärung.' };
    }
    var weStopp = wiedereinstiegStopp(W, k);
    if (weStopp) {
      scr.stopp.push(weStopp);
      return { status: 'stopp', kunde: k, screening: scr, text: 'Kein Plan: ' + weStopp.frage };
    }
    var gruppen = ermittleZielgruppen(W, k, scr.zielgruppen);
    zuJungeGruppen(W, k).forEach(function (z) { warnungen.push(z.name + ': gilt erst ab ' + z.nur_ab_alter + ' Jahren und wurde nicht angewendet. Unter 18 gelten die Regeln für Jugendliche.'); });
    var grenzen = einschraenkungen(W, k, gruppen, scr);
    if (!grenzen.we && arr(scr.anpassen).some(function (x) { return x.id === 'operation_verletzung'; }) && W.wiedereinstieg) {
      warnungen.push('OP oder Verletzung in den letzten 6 Monaten: Stelle im Plan-Schritt unter „Nach OP oder Verletzung“ einstellen.');
    }
    arr(grenzen.trainerHinweise).forEach(function (t) { warnungen.push(t); });
    grenzen.pflichtFreigabe.forEach(function (n) {
      scr.stopp.push({ id: 'freigabe_' + n, frage: n + ': Hier ist eine ärztliche Freigabe Pflicht.', folge: 'Liegt sie schriftlich vor, im Gesundheits-Check anhaken.' });
    });
    if (scr.stopp.length) {
      return { status: 'stopp', kunde: k, screening: scr,
        text: 'Kein Plan: mindestens eine Antwort im Gesundheits-Check verlangt zuerst eine Abklärung.' };
    }
    if (k.level > grenzen.levelMax) {
      warnungen.push('Level von ' + k.level + ' auf ' + grenzen.levelMax + ' gesenkt (' + (grenzen.we ? 'Wiedereinstieg' : 'Zielgruppe') + ').');
      k.level = grenzen.levelMax;
    }

    var ctx = { kunde: k, level: k.level, ausruestung: verfuegbareAusruestung(k), grenzen: grenzen,
      benutzt: {}, ausschluss: {}, liebling: {}, abdeckung: {}, zielWdh: zielWdh(W, k, grenzen), klassiker: W.regeln.klassiker && W.regeln.klassiker.listen,
      vorlieben: W.regeln.vorlieben || {} };
    arr(k.ausschluss_ids).forEach(function (id) { ctx.ausschluss[id] = true; });
    arr(k.liebling_ids).forEach(function (id) { ctx.liebling[id] = true; });
    var ohneErsatz = [];
    // Dieselbe Wahl, nur ohne „Nicht einplanen“: zeigt, welche Übung sonst dran wäre (für „statt …“ und die Warnung ohne Ersatz). Alle anderen Regeln gelten.
    var ctxOhneAbneigung = Object.keys(ctx.ausschluss).length ? Object.assign({}, ctx, { ausschluss: {} }) : null;
    var sp = schwerpunkteFuer(W, k, gruppen, scr);
    if (VP && VP.id === 'athletik' && sp.some(function (x) { return x.def.id === 'beine_schnellkraft'; })) {   // steckt schon in der Vorlage, sonst doppelt
      sp = sp.filter(function (x) { return x.def.id !== 'beine_schnellkraft'; });
      warnungen.push('Schwerpunkt Schnellkraft Beine steckt schon in der Vorlage Athletik, darum nicht doppelt.');
    }

    var ag = alterGrenzen(W, k.alter);
    var weSplit = grenzen.we ? wiedereinstiegSplit(W, k, ctx, warnungen) : null;
    if (grenzen.we && !weSplit) {
      scr.stopp.push({ id: 'wiedereinstieg_zu_wenig', frage: 'Wiedereinstieg: Mit diesen Vorgaben und dieser Ausrüstung bleiben zu wenige sichere Übungen übrig.', folge: 'Im Studio an Maschinen gibt es meist mehr Möglichkeiten. Sonst läuft das Training vorerst bei Arzt oder Physio, nach der nächsten Freigabe neu erstellen.' });
      return { status: 'stopp', kunde: k, screening: scr, text: 'Kein Plan: Mit diesen Vorgaben und dieser Ausrüstung bleiben zu wenige sichere Übungen übrig.' };
    }
    var split = krafttageBegrenzen(W, k, weSplit || waehleSplit(W, k, warnungen), warnungen, ag);
    splitPruefen(W, k, split, warnungen);
    var vol = wochenVolumen(W, k, grenzen);
    if (grenzen.schlaf) arr(grenzen.schlaf.warnungen).forEach(function (t) { warnungen.push(t); });
    var R = W.regeln;
    var zeitSatz = R.zeit_pro_satz_sek || { grund: 45, isolation: 35 };
    var maxUeb = (R.uebungen_pro_einheit && R.uebungen_pro_einheit.max) || 8;
    var minUeb = (R.uebungen_pro_einheit && R.uebungen_pro_einheit.min) || 4;
    var aufw = W.aufwaermen_cardio && W.aufwaermen_cardio.aufwaermen;
    var aufwMin = aufw && aufw.allgemein ? mitte(aufw.allgemein.dauer_min) : 8;

    // Wie oft trifft jeder Tagestyp einen Muskel? → Sätze pro Slot
    var tage = split.tage_aufbau.map(function (typen, i) {
      var typ = typen[0];
      var def = tagesDefinition(W, typ, k.minuten);
      if (!def) throw new Error('Wissensbasis: Tagestyp ' + typ + ' fehlt');
      return { nr: i + 1, typ: typ, name: (split.namen && split.namen[i]) || def.name || typNameLesbar(typ), def: def, uebungen: [] };
    });

    var extraProTyp = extraVerteilen(W, k, tage);

    // Gleicher Tagestyp = gleiche Übungen (sonst lässt sich nichts steigern)
    var proTyp = {}, zusatzProTyp = {};
    tage.forEach(function (tag) {
      if (proTyp[tag.typ]) {
        tag.uebungen = proTyp[tag.typ].map(function (u) { return { id: u.id, slot: u.slot }; });
        tag.uebungen.forEach(function (u) { arr(W.index[u.id].muskel_primaer).forEach(function (m) { ctx.abdeckung[m] = (ctx.abdeckung[m] || 0) + 1; }); });
        return;
      }
      var sm = arr(tag.def.slot_muskel);
      var slots = arr(tag.def.muster_reihenfolge).map(function (m, i) {
        var slot = typeof m === 'string' ? { muster: m, index: i } : Object.assign({ index: i }, m);
        if (sm[i] && !slot.muskel) slot.muskel = sm[i];
        return slot;
      });
      var imTag = {};
      slots.forEach(function (slot) {
        var versuche = [slot.muster].concat(MUSTER_ERSATZ[slot.muster] || []);
        var ex = null, genutzt = null, sGenutzt = null;
        for (var v = 0; v < versuche.length && !ex; v++) {
          if (grenzen.musterMeiden[versuche[v]]) continue;
          var s = Object.assign({}, slot, { muster: versuche[v] });
          ex = waehleUebung(W, ctx, s, imTag);
          if (!ex && s.muskel) { delete s.muskel; ex = waehleUebung(W, ctx, s, imTag); }
          genutzt = versuche[v]; sGenutzt = s;
        }
        if (!ex) {
          // Vorlieben (14.11.2026): Fällt der Platz nur weg, weil die einzige sichere Übung auf „Nicht einplanen“ steht, sagt die Warnung das. Sie bleibt trotzdem draußen.
          var nurAbneigung = null;
          if (ctxOhneAbneigung) for (var v2 = 0; v2 < versuche.length && !nurAbneigung; v2++) {
            if (grenzen.musterMeiden[versuche[v2]]) continue;
            nurAbneigung = waehleUebung(W, ctxOhneAbneigung, Object.assign({}, slot, { muster: versuche[v2], muskel: undefined }), imTag);
          }
          if (nurAbneigung && ctx.ausschluss[nurAbneigung.id]) {
            ohneErsatz.push({ id: nurAbneigung.id, name: nurAbneigung.name, tag: tag.name, muster: slot.muster });
            warnungen.push(tag.name + ': ' + musterLesbar(slot.muster) + ' entfällt. Die einzige sichere Übung dafür (' + nurAbneigung.name + ') steht bei „Nicht einplanen“. Frag ihn, ob sie wirklich raus soll.');
          } else if (!grenzen.we) warnungen.push(tag.name + ': ' + musterLesbar(slot.muster) + ' entfällt' +
            (grenzen.musterMeiden[slot.muster] ? ' (' + grenzen.musterMeiden[slot.muster] + ').' : ' — keine sichere Übung mit dieser Ausrüstung.'));
          return;
        }
        if (genutzt !== slot.muster && !grenzen.we) warnungen.push(tag.name + ': statt ' + musterLesbar(slot.muster) + ' → ' + ex.name + ' (Ausrüstung/Beschwerden).');
        // Welche Übung wäre ohne „Nicht einplanen“ dran gewesen? Steht sie dort, ist ex der Ersatz (gleiches Muster, gleicher Platz) → „Angepasst an dich: statt …“
        var sonst = ctxOhneAbneigung ? waehleUebung(W, ctxOhneAbneigung, sGenutzt, imTag) : null;
        var platz = sonst && sonst.id !== ex.id && ctx.ausschluss[sonst.id] ? Object.assign({}, slot, { statt: sonst.id }) : slot;
        ctx.benutzt[ex.id] = (ctx.benutzt[ex.id] || 0) + 1;
        arr(ex.muskel_primaer).forEach(function (m) { ctx.abdeckung[m] = (ctx.abdeckung[m] || 0) + 1; });
        imTag[ex.id] = true;
        tag.uebungen.push({ id: ex.id, slot: platz });
      });
      if (tag.typ !== LEICHTER_TAG) schwerpunktEinbauen(W, ctx, tag, sp, imTag);
      if (tag.typ !== LEICHTER_TAG) artPflichtEinbauen(W, ctx, tag, imTag, warnungen);
      extraEinbauen(W, ctx, tag, arr(extraProTyp[tag.typ]), imTag, warnungen);
      proTyp[tag.typ] = tag.uebungen;
    });

    artMuskelTageEinbauen(W, ctx, tage, warnungen);
    var vpInfo = VP ? vorlageEinbauen(W, ctx, k, VP, tage, scr, gruppen, warnungen) : null;
    var istVForm = function (u) { return !!VP && !!bewegungsform(W, W.index[u.id]); };   // Vorlage: Dehnen, Mobilität, Cardio zählen nicht als Kraftübung

    // Frequenz je Muskel zählen (primär)
    var freq = {};
    tage.forEach(function (tag) {
      var gesehen = {};
      tag.uebungen.forEach(function (u) {
        if (istVForm(u)) return;
        arr(W.index[u.id].muskel_primaer).forEach(function (m) { gesehen[m] = true; });
      });
      Object.keys(gesehen).forEach(function (m) { freq[m] = (freq[m] || 0) + 1; });
    });

    function dauerVon(tag) {
      if (tag.vorlage) return (tag.aufw_min != null ? +tag.aufw_min : aufwMin) + ausdauerMin(tag.ausdauer) + tag.uebungen.reduce(function (t, u) {
        return t + u.saetze * satzSek(W, zeitSatz, u, W.index[u.id], true) / 60;
      }, 0);
      return aufwMin + tag.uebungen.reduce(function (t, u) {
        var ex = W.index[u.id];
        return t + u.saetze * ((ex.rolle === 'grund' ? zeitSatz.grund : zeitSatz.isolation) + mitte(u.pause)) / 60;
      }, 0);
    }
    var kraftZahl = function (tag) { return tag.uebungen.filter(function (u) { return !istVForm(u); }).length; };
    // Plan-Vorlage passt nicht in die Minuten: die Vorlage einen Schritt kleiner machen, nie ganz weg (mindestens 2 Dehnungen, 1 Satz Mobilität, Ausdauer ab minuten_min)
    function vorlageKuerzen(tag) {
      var dehn = tag.uebungen.filter(function (u) { return u.slot.vorlage === 'dehnen'; });
      if (dehn.length > 2) {   // zuerst eine weitere Dehnung, dann eine Kern-Dehnung, die öfter als nötig dran ist
        var kz = (vpInfo && vpInfo.kern_zahl) || {}, kern = (vpInfo && vpInfo.kern) || [], kpw = (vpInfo && vpInfo.kern_pro_woche) || 2;
        var wegD = dehn.filter(function (u) { return kern.indexOf(u.id) < 0; }).pop() || dehn.filter(function (u) { return (kz[u.id] || 0) > kpw; }).pop();
        if (wegD) { tag.uebungen.splice(tag.uebungen.indexOf(wegD), 1); return true; }
      }
      var fin = tag.uebungen.filter(function (u) { return u.slot.vorlage === 'cardio'; })[0];
      if (fin) { tag.uebungen.splice(tag.uebungen.indexOf(fin), 1); return true; }
      var schnell = tag.uebungen.filter(function (u) { return u.slot.vorlage === 'schnell' && u.saetze > 2; })[0];
      if (schnell) { schnell.saetze--; return true; }
      var mob = tag.uebungen.filter(function (u) { return u.slot.vorlage === 'mobil' && u.saetze > 1; })[0];
      if (mob) { mob.saetze--; return true; }
      var a = tag.ausdauer, minA = (vpInfo && vpInfo.minuten_min) || 10;
      if (a && a.minuten[0] > minA) { a.minuten[0] = Math.max(minA, a.minuten[0] - 5); a.minuten[1] = a.minuten[0]; return true; }
      return false;
    }
    // Sätze verteilen
    tage.forEach(function (tag) {
      var proMuskel = {};
      tag.uebungen.forEach(function (u) {
        if (istVForm(u)) return;
        arr(W.index[u.id].muskel_primaer).forEach(function (m) { proMuskel[m] = (proMuskel[m] || 0) + 1; });
      });
      var spMax = (R.saetze_pro_uebung && R.saetze_pro_uebung.max) || 4;
      if (ag.saetze_max != null) spMax = Math.min(spMax, ag.saetze_max);   // Altersgrenze, z. B. unter 18
      var spMin = (R.saetze_pro_uebung && R.saetze_pro_uebung.min) || 2;
      tag.uebungen.forEach(function (u) {
        var ex = W.index[u.id];
        var klein = ex.rolle === 'isolation' || /^rumpf|^isolation|^wade|^tragen/.test(ex.muster);
        var saetze;
        if (u.slot.vorlage && u.slot.saetze) saetze = u.slot.saetze[k.level <= 2 ? 0 : 1];   // Plan-Vorlage: Sätze aus vorlagen_plan
        else if (u.slot.schwerpunkt && u.slot.saetze) saetze = u.slot.saetze[k.level <= 2 ? 0 : 1];   // Schwerpunkt: Sätze aus der Wissensbasis
        else if (tag.typ === LEICHTER_TAG) saetze = spMin;   // leichter Tag: Mindestzahl Sätze
        else if (klein) saetze = k.level <= 2 ? 2 : 3;   // Ergänzung: kleine Muskeln bekommen indirektes Volumen mit
        else {
          var s = arr(ex.muskel_primaer).map(function (m) { return vol.ziel / (freq[m] || 1) / (proMuskel[m] || 1); });
          saetze = Math.round(Math.min.apply(null, s.length ? s : [3]));
        }
        var obergrenze = k.level <= 1 ? Math.min(3, spMax) : spMax;
        if (u.slot.vorlage) saetze = Math.min(saetze, obergrenze);   // Vorlage: feste Dosis, nur nach oben begrenzt (z. B. unter 18: 2 Sätze Swing bleiben 2)
        else saetze = clamp(saetze, Math.min(!klein && k.level >= 3 ? 3 : 2, obergrenze), obergrenze);
        if (+k.saetze_max >= 2) saetze = Math.min(saetze, +k.saetze_max);   // Kundenwunsch (setzt Devin), nie unter 2 (ACSM)
        var it = intensitaet(W, k, grenzen, ex);
        if (u.slot.wdh && u.slot.vorlage) it.wdh = u.slot.wdh.slice();   // Vorlage: Dosis aus vorlagen_plan (Schnellkraft, Haltezeit beim Dehnen)
        else if (u.slot.wdh) {   // z. B. Sprünge: wenige Wiederholungen, volle Pausen, viel Reserve
          var exw = ex.wdh_bereich || u.slot.wdh, wlo = Math.max(u.slot.wdh[0], exw[0]), whi = Math.min(u.slot.wdh[1], exw[1]);
          it.wdh = wlo <= whi ? [wlo, whi] : u.slot.wdh.slice();
        }
        if (u.slot.pause) it.pause = u.slot.pause.slice();
        if (u.slot.rir) it.rir = [Math.max(u.slot.rir[0], grenzen.rirMin), Math.max(u.slot.rir[1], grenzen.rirMin)];
        u.saetze = saetze;
        u.wdh = it.wdh; u.einheit = it.einheit; u.rir = it.rir; u.pause = it.pause;
      });
      if (istBausteinTyp(tag.typ)) saetzeProEinheitBegrenzen(W, k, tag);
      if (grenzen.we && grenzen.we.stufe.saetze_stelle_max) tag.uebungen.forEach(function (u) {
        var ex = W.index[u.id], trifft = grenzen.we.regionen.some(function (r) {
          return arr(r.gelenke).some(function (g) { return ((ex.gelenkbelastung || {})[g] || 0) > 0; }) || arr(ex.muskel_primaer).some(function (m) { return arr(r.muskeln_gesperrt).indexOf(m) >= 0; });
        });
        if (trifft) u.saetze = Math.min(u.saetze, grenzen.we.stufe.saetze_stelle_max);
      });
      // Zeit einpassen: immer bei der Übung mit den meisten Sätzen kürzen (Ergänzungen zuerst)
      function dauer() { return dauerVon(tag); }
      var schutz = 0;
      while (dauer() > k.minuten && schutz++ < 80) {
        // Reihenfolge: erst über 3 Sätze kürzen, dann Ergänzungsübungen streichen, dann auf 2 Sätze
        var ueber3 = tag.uebungen.filter(function (u) { return u.saetze > 3; });
        var zuerst = arr(tag.def.streichen_zuerst);
        // Schwerpunkt-Übungen kommen zur Mindestzahl dazu und werden nie gestrichen (eher Sätze kürzen, sonst Zeit-Warnung)
        var spAnz = tag.uebungen.filter(geschuetzt).length;
        var ergaenzung = tag.uebungen.filter(function (u) { return !geschuetzt(u) && (W.index[u.id].rolle !== 'grund' || zuerst.indexOf(u.slot.muster) >= 0); });
        ergaenzung.sort(function (a, b) {
          var ia = zuerst.indexOf(a.slot.muster), ib = zuerst.indexOf(b.slot.muster);
          return (ctx.liebling[b.id] ? 1 : 0) - (ctx.liebling[a.id] ? 1 : 0) ||   // Lieblingsübungen fliegen als letzte Ergänzung (vorlieben)
            (ib < 0 ? 99 : ib) - (ia < 0 ? 99 : ia) || a.slot.index - b.slot.index;
        });
        if (!ueber3.length && ergaenzung.length && tag.uebungen.length - spAnz > minUeb) {
          var raus = ergaenzung[ergaenzung.length - 1];
          tag.uebungen.splice(tag.uebungen.indexOf(raus), 1);
          (tag.gestrichen = tag.gestrichen || []).push(W.index[raus.id].name);
          continue;
        }
        var kandidat = tag.uebungen.filter(function (u) { return u.saetze > 2 && !(tag.vorlage && u.slot.vorlage); }).sort(function (a, b) {
          var ga = W.index[a.id].rolle === 'grund' ? 1 : 0, gb = W.index[b.id].rolle === 'grund' ? 1 : 0;
          return (b.saetze - a.saetze) || (ga - gb) || (b.slot.index - a.slot.index);
        })[0];
        if (kandidat) { kandidat.saetze--; tag.gekuerzt = true; continue; }
        if (tag.uebungen.length - spAnz > minUeb) {
          var weg = letzteOhneSchwerpunkt(tag.uebungen);
          (tag.gestrichen = tag.gestrichen || []).push(W.index[weg.id].name);
          continue;
        }
        if (tag.vorlage) {   // Plan-Vorlage: erst bis auf 3 Kraftübungen kürzen, dann die Vorlage selbst etwas kleiner (nie ganz weg)
          if (tag.uebungen.length - spAnz > 3) {
            var weg3 = letzteOhneSchwerpunkt(tag.uebungen);
            (tag.gestrichen = tag.gestrichen || []).push(W.index[weg3.id].name);
            continue;
          }
          if (vorlageKuerzen(tag)) { tag.gekuerzt = true; continue; }
          if (tag.uebungen.length - spAnz > 2) {   // kurze Einheit (z. B. 30 Minuten): lieber 2 Kraftübungen als über die Zeit
            var weg2 = letzteOhneSchwerpunkt(tag.uebungen);
            (tag.gestrichen = tag.gestrichen || []).push(W.index[weg2.id].name);
            continue;
          }
        }
        // Zeitfehler (02.12.2026): Mit der Mindestzahl Übungen (4) und je 2 Sätzen passt Kraft (3–5 min Pause) nicht in 30–45 Minuten und Muskelaufbau mit 4 Grundübungen
        // nicht in 30 (Tage mit ca. 43–48 statt 30 Minuten, jedes Alter). Wie bei den Plan-Vorlagen: lieber 2–3 Übungen als über die Zeit. Pausen bleiben, wie sie sind
        // (unter 18 nie kürzer als bei Erwachsenen, satzpausen). Zuerst Ergänzungen in derselben Reihenfolge wie oben, Schwerpunkt bleibt. Nur Tage, die sonst über die Zeit gingen.
        // Bleiben genau eine Drück- und eine Zugübung, behält der 1., 3. … Tagestyp das Ziehen und der 2., 4. … das Drücken (Woche zieht nie weniger, als sie drückt).
        if (!tag.vorlage && tag.uebungen.length - spAnz > 2) {
          var wegK = ergaenzung.length ? ergaenzung[ergaenzung.length - 1] : null;
          if (!wegK) {
            var freiK = tag.uebungen.filter(function (u) { return !geschuetzt(u); });
            var musterK = function (u) { return W.index[u.id].muster || ''; };
            var druckK = freiK.filter(function (u) { return /_druecken$/.test(musterK(u)); }), zugK = freiK.filter(function (u) { return /_ziehen$/.test(musterK(u)); });
            wegK = freiK[freiK.length - 1];
            if (wegK && /_(druecken|ziehen)$/.test(musterK(wegK)) && druckK.length === 1 && zugK.length === 1) {
              var typNr = uniq(tage.map(function (t) { return t.typ; })).indexOf(tag.typ);
              wegK = typNr % 2 === 0 ? druckK[0] : zugK[0];
            }
          }
          if (!wegK) wegK = letzteOhneSchwerpunkt(tag.uebungen); else tag.uebungen.splice(tag.uebungen.indexOf(wegK), 1);
          (tag.gestrichen = tag.gestrichen || []).push(W.index[wegK.id].name);
          continue;
        }
        warnungen.push(tag.name + ': passt nicht ganz in ' + k.minuten + ' Minuten (ca. ' + Math.round(dauer()) + ').');
        break;
      }
      if (tag.vorlage) while (kraftZahl(tag) > maxUeb) letzteOhneSchwerpunkt(tag.uebungen);
      else while (tag.uebungen.length > maxUeb) letzteOhneSchwerpunkt(tag.uebungen);
      // Höchstens 2–3 Sätze, aber viel Volumen (seit 01.11.2026, Kunde: „viel Volumen, maximal 2 Sätze“): die freie Zeit mit einer
      // zweiten Übung für die Hauptbewegungen des Tages füllen. Gleicher Tagestyp = gleiche Zusatzübungen. Nur erlaubte Übungen.
      if (+k.saetze_max >= 2 && tag.typ !== LEICHTER_TAG) {
        var imTagZ = {}; tag.uebungen.forEach(function (u) { imTagZ[u.id] = true; });
        var mitSaetzen = function (ex, slot) {
          var it = intensitaet(W, k, grenzen, ex);
          return { id: ex.id, slot: slot, saetze: Math.min(2, +k.saetze_max), wdh: it.wdh, einheit: it.einheit, rir: it.rir, pause: it.pause };
        };
        var dauerMit = function (ex, s) { return s * ((ex.rolle === 'grund' ? zeitSatz.grund : zeitSatz.isolation) + mitte(intensitaet(W, k, grenzen, ex).pause)) / 60; };
        if (zusatzProTyp[tag.typ]) zusatzProTyp[tag.typ].forEach(function (z) { tag.uebungen.push(mitSaetzen(W.index[z.id], z.slot)); });
        else {
          var neuZ = [], haupt = arr(tag.def.muster_reihenfolge).map(function (m) { return typeof m === 'string' ? m : m.muster; })
            .filter(function (m) { return !/^isolation|^rumpf|^wade|^tragen/.test(m); });
          haupt.forEach(function (m) {
            if ((tag.vorlage ? kraftZahl(tag) : tag.uebungen.length) >= maxUeb) return;
            var ex = waehleUebung(W, ctx, { muster: m, index: 50 }, imTagZ);
            if (!ex || dauer() + dauerMit(ex, Math.min(2, +k.saetze_max)) > k.minuten) return;
            var z = mitSaetzen(ex, { muster: m, index: 50, zusatz: true });
            tag.uebungen.push(z); neuZ.push({ id: ex.id, slot: z.slot });
            imTagZ[ex.id] = true; ctx.benutzt[ex.id] = (ctx.benutzt[ex.id] || 0) + 1;
          });
          zusatzProTyp[tag.typ] = neuZ;
        }
      }
      if (tag.vorlage) {
        // Ausdauer: freie Minuten gehen an die lockere Ausdauer (in 5-Minuten-Schritten, höchstens bis zum oberen Wert der Vorlage). So passt die Einheit auch in der letzten Woche.
        var aT = tag.ausdauer;
        if (aT) {
          var frei = k.minuten - dauer(), jetzt = ausdauerMin(aT);
          var hiNeu = Math.min(aT.minuten_max || aT.minuten[1], Math.floor((jetzt + Math.max(0, frei)) / 5) * 5);
          if (hiNeu > aT.minuten[1]) aT.minuten[1] = hiNeu;
          delete aT.minuten_max;
        }
        var rangV = function (u) { var r = VORLAGE_RANG[u.slot && u.slot.vorlage]; return r == null ? 2 : r; };
        tag.uebungen = tag.uebungen.map(function (u, i) { return { u: u, i: i }; }).sort(function (a, b) { return rangV(a.u) - rangV(b.u) || a.i - b.i; }).map(function (x) { return x.u; });
      }
      tag.dauer_min = Math.round(dauer());
    });
    // Vorlage Beweglichkeit: Hat das Einpassen in die Zeit Dehnungen gestrichen, den Dehnblock mit der jetzt festen Zahl je Tag neu wählen,
    // damit die Kern-Dehnungen trotzdem je zweimal pro Woche drankommen. Passt ein Tag danach nicht mehr in die Minuten, bleibt die alte Wahl.
    if (VP && VP.id === 'beweglichkeit') (function () {
      var B = VP.def, kz = {}, nutz = {}, typenB = [];
      tage.forEach(function (t) { if (typenB.indexOf(t.typ) < 0) typenB.push(t.typ); });
      typenB.forEach(function (typ) {
        var tt = tage.filter(function (t) { return t.typ === typ; }), t0 = tt[0], i0 = tage.indexOf(t0), vorher = i0 > 0 ? tage[i0 - 1] : null;
        var alt = t0.uebungen.filter(function (u) { return u.slot.vorlage === 'dehnen'; });
        if (!alt.length) return;
        var ids = dehnAuswahl(W, ctx, B, { uebungen: t0.uebungen.filter(function (u) { return u.slot.vorlage !== 'dehnen'; }) }, vorher, alt.length, kz, nutz);
        var sicher = tt.map(function (t) { return t.uebungen.slice(); }), muster = alt[0];
        if (ids.length === alt.length) tt.forEach(function (t) {
          var rest = t.uebungen.filter(function (u) { return u.slot.vorlage !== 'dehnen'; });
          ids.forEach(function (id, j) {
            var ex = W.index[id];
            rest.push({ id: id, slot: Object.assign({}, muster.slot, { muster: ex.muster, index: 100 + j }), saetze: muster.saetze, wdh: muster.wdh.slice(),
              einheit: ex.einheit || muster.einheit, rir: null, pause: muster.pause.slice() });
          });
          t.uebungen = rest;
        });
        // Zu lang (einseitige Dehnungen dauern länger)? Der Dehnblock ist der Kern der Vorlage: lieber eine dritte Kraftübung weglassen (nie unter 2)
        var gestrichenB = [];
        while (ids.length === alt.length && tt.some(function (t) { return dauerVon(t) > k.minuten; }) && tt.every(function (t) { return t.uebungen.filter(function (u) { return !geschuetzt(u); }).length > 2; })) {
          tt.forEach(function (t) { var w = letzteOhneSchwerpunkt(t.uebungen); if (w && gestrichenB.indexOf(t) < 0) gestrichenB.push({ t: t, name: W.index[w.id].name }); });
        }
        if (ids.length !== alt.length || tt.some(function (t) { return dauerVon(t) > k.minuten; })) { tt.forEach(function (t, i) { t.uebungen = sicher[i]; }); ids = alt.map(function (u) { return u.id; }); }
        else gestrichenB.forEach(function (x) { (x.t.gestrichen = x.t.gestrichen || []).push(x.name); });
        ids.forEach(function (id) { kz[id] = (kz[id] || 0) + tt.length; nutz[id] = (nutz[id] || 0) + tt.length; });
        tt.forEach(function (t) { t.dauer_min = Math.round(dauerVon(t)); });
      });
    })();
    // Beschwerde-Art „mehr ziehen als drücken“ (plan_regeln.ziehen_mind_druecken): Satzgrenzen wie oben beim Verteilen
    var zdGeaendert = {};
    if (grenzen.ziehenMind.length) {
      var zdMax = (R.saetze_pro_uebung && R.saetze_pro_uebung.max) || 4;
      if (ag.saetze_max != null) zdMax = Math.min(zdMax, ag.saetze_max);
      if (k.level <= 1) zdMax = Math.min(3, zdMax);
      if (+k.saetze_max >= 2) zdMax = Math.min(zdMax, +k.saetze_max);
      zdGeaendert = ziehenAusgleichen(W, ctx, tage, warnungen, { obergrenze: zdMax, untergrenze: (R.saetze_pro_uebung && R.saetze_pro_uebung.min) || 2,
        volHoch: vol.bereich[1], zeitSatz: zeitSatz, dauer: dauerVon });
      tage.forEach(function (t) { t.dauer_min = Math.round(dauerVon(t)); });
    }
    extraBegrenzen(W, tage, vol, warnungen);
    if (grenzen.we) wochenGrenzeWiedereinstieg(W, tage, vol);
    tage.forEach(function (t) { if (t.gestrichen) warnungen.push(t.name + ': ' + uniq(t.gestrichen).join(', ') + ' weggelassen (Zeit).'); });
    // Schwerpunkt: Hinweis für den Kunden, Warnung für Devin, wenn er nicht (ganz) umsetzbar war
    var spHinweise = [], spName = {};
    sp.forEach(function (x) {
      var s = x.def, drin = tage.some(function (t) { return t.uebungen.some(function (u) { return u.slot.schwerpunkt === s.id; }); });
      spName[s.id] = s.name;
      if (x.haupt) spHinweise.push(s.plan_hinweis);
      if (x.ersatz && s.sonst) spHinweise.push(s.sonst.warum);
      if (x.gesperrt) warnungen.push('Schwerpunkt ' + s.name + ': nicht in voller Form (' + x.gesperrt + ')' + (drin ? ', stattdessen ' + uniq(x.uebungen).join(', ') + '.' : '.'));
      if (!drin) warnungen.push('Schwerpunkt ' + s.name + ': keine passende Übung (Level, Beschwerden oder Ausrüstung).');
      else if (x.fehlt) warnungen.push('Schwerpunkt ' + s.name + ': an ' + x.fehlt + ' Tag(en) keine passende Übung.');
    });
    if (tage.some(function (t) { return t.gekuerzt; })) warnungen.push('Sätze gekürzt, damit jede Einheit in ' + k.minuten + ' Minuten passt. Mehr Zeit = mehr Volumen.');
    // Vorlieben (14.11.2026): Lieblingsübungen, Ersatz für „Nicht einplanen“, feste Tage, schwerste Kurzhantel
    var vorlieben = vorliebenBericht(W, ctx, tage, ohneErsatz);
    if (vorlieben) vorlieben.liebling.forEach(function (x) {
      if (!x.drin && x.gesperrt) warnungen.push('Lieblingsübung ' + x.name + ' nicht im Plan: ' + x.grund + '. Die Regeln gehen vor.');
    });
    var festeTage = arr(k.feste_tage).filter(function (t) { return TAG_NAME[t]; });
    if (festeTage.length && arr(k.feste_tage).indexOf('wechselnd') < 0 && festeTage.length < tage.length) {
      warnungen.push('Feste Tage: Er kann nur ' + festeTage.map(function (t) { return TAG_NAME[t]; }).join(', ') + ', der Plan hat ' + tage.length + ' Trainingstage. Tage pro Woche oder feste Tage anpassen.');
    }
    var khHinweis = kurzhantelHinweis(W, k, tage);

    var ist = volumenIst(W, tage);

    // Progression / Wochen
    var prog = arr(R.progression && R.progression.modelle).filter(function (m) { return imLevel(m.fuer_level, k.level); })[0];
    var mzw = R.mesozyklus_wochen && R.mesozyklus_wochen[String(k.level)];
    var wePruef = grenzen.we ? ((W.wiedereinstieg.technik || {}).pruef_wochen || 4) : 0;
    var wochenAnzahl = wePruef ? Math.min(+k.wochen || wePruef, wePruef) : (+k.wochen || (mzw ? mzw[1] : 8));
    var einstieg = R.einstiegsphase || {};
    var einstiegWochen = wePruef ? wePruef : k.level <= 2 ? (einstieg.wochen ? einstieg.wochen[0] : 2) : 0;
    var wochen = [];
    for (var w = 1; w <= wochenAnzahl; w++) {
      var phase = w <= einstiegWochen ? 'einstieg' : (w === wochenAnzahl && wochenAnzahl >= 5 ? 'deload' : 'aufbau');
      wochen.push({ nr: w, phase: phase,
        text: phase === 'einstieg' ? 'Technik lernen, Gewicht leicht, eher mehr Wiederholungen übrig lassen'
          : phase === 'deload' ? (R.deload && R.deload.wie) || 'Entlastung'
          : 'Steigern nach Progressionsregel' });
    }

    // Aufwärmen + Cardio
    var weVorsichtig = grenzen.we && grenzen.we.stufe.id !== 'aufbau';   // Aufwärmen und Ausdauer belasten die Stelle oft mit: nur nach Vorgabe
    tage.forEach(function (tag) { tag.aufwaermen = weVorsichtig ? null : aufwaermenFuer(W, k, tag.typ, scr); });
    var cardio = weVorsichtig ? [] : arr(W.aufwaermen_cardio && W.aufwaermen_cardio.cardio).filter(function (c) {
      return arr(c.ziel).indexOf(k.ziel) >= 0 && imLevel(c.level, k.level);
    });
    // A-Lizenz Paket 7 (Devin 01.12.2026, B28/B31): Cardio nach Gelenk und Ziel. Knie oder BMI ab 30 → nur Rad/Rudern (Rücken: nur Rad); Kraftziel → keine harte Ausdauer, nie am Beintag
    var CW = W.aufwaermen_cardio && W.aufwaermen_cardio.cardio_wahl, cwHinweise = [];
    if (CW && cardio.length) {
      if (CW.kraftziel && arr(CW.kraftziel.ziele).indexOf(k.ziel) >= 0) {
        cardio = cardio.filter(function (c) { return arr(CW.kraftziel.hart_ids).indexOf(c.id) < 0; });
        if (CW.kraftziel.hinweis) cwHinweise.push(CW.kraftziel.hinweis);
      }
      var gs = CW.gelenkschonend, bsK = arr(k.beschwerden), bmiK = bmi(k);
      if (gs && (bsK.some(function (x) { return arr(gs.beschwerden).indexOf(x) >= 0; }) || (bmiK != null && bmiK >= gs.bmi_ab))) {
        var artK = bsK.indexOf('ruecken') >= 0 ? gs.art_ruecken : gs.art;
        cardio = cardio.map(function (c) { var x = Object.assign({}, c); x.art = artK; x.gelenkwahl = true; return x; });
      }
    }
    var weTexte = [];
    if (grenzen.we) {
      var we0 = W.wiedereinstieg;
      if (weVorsichtig) weTexte.push('Aufwärmen und Ausdauer nur so, wie es Arzt oder Physio erlaubt haben. Die betroffene Stelle bleibt dabei außen vor.');
      if (k.we_vorgaben) weTexte.push('Vorgabe von Arzt oder Physio: ' + String(k.we_vorgaben).slice(0, 400));
      weTexte.push('Dieser Plan läuft ' + wochenAnzahl + ' Wochen. Spätestens dann, oder früher, wenn es in deiner Freigabe steht, schauen Arzt oder Physio wieder drauf. Bei Widerspruch gilt immer ihre Vorgabe, nicht dieser Plan.');
      if (we0.gesunde_seite && we0.gesunde_seite.kurz && grenzen.we.stufe.id === 'ruht' && grenzen.we.regionen.some(function (r) { return r.teil !== 'rumpf'; })) weTexte.push(we0.gesunde_seite.kurz);
      warnungen.push('Wiedereinstieg: Prüfe jede Übung gegen die schriftliche Vorgabe. DK Coach kennt weder Seite noch Winkel oder Lastgrenzen daraus.');
    }

    var plan = {
      status: scr.anpassen.length || warnungen.length || gruppen.length ? 'angepasst' : 'ok',
      erstellt: new Date().toISOString(),
      wissen_stand: W.stand,
      bestleistung_min_wdh: bestleistungMinWdh(W, k, grenzen, gruppen, scr),
      kunde: { name: k.name, alter: k.alter, geschlecht: k.geschlecht, ziel: k.ziel, level: k.level,
        level_name: LEVEL_NAME[k.level], tage: k.tage, minuten: k.minuten, ort: k.ort, beschwerden: k.beschwerden,
        geraete: nurMaschinen(k) ? 'maschinen' : nurFrei(k) ? 'frei' : 'alle' },
      screening: scr,
      zielgruppen: gruppen.map(function (z) { return { id: z.id, name: z.name }; }),
      beschwerde_arten: grenzen.arten,
      split: { id: split.id, name: split.name, beschreibung: split.beschreibung, eigen: !!split.eigen },
      volumen: { ziel_pro_muskel: vol.ziel, bereich: vol.bereich, ist: ist },
      tage: tage.map(function (t) {
        var o = { nr: t.nr, typ: t.typ, name: t.name, dauer_min: t.dauer_min,
          leicht: t.typ === LEICHTER_TAG, hinweis: t.typ === LEICHTER_TAG ? t.def.hinweis || '' : '',
          aufwaermen: t.aufwaermen,
          uebungen: t.uebungen.map(function (u) {
            var ex = W.index[u.id];
            var x = { id: u.id, name: ex.name, saetze: u.saetze, wdh: u.wdh, einheit: u.einheit, rir: u.rir,
              pause: u.pause, technik: ex.technik, vorsicht: vorsichtFuer(ex, grenzen), einseitig: ex.einseitig,
              muskeln: ex.muskel_primaer, notiz: u.slot.vnotiz ? u.slot.vnotiz : u.slot.extra ? 'Extra: ' + u.slot.extra : u.slot.schwerpunkt ? 'Schwerpunkt ' + spName[u.slot.schwerpunkt] : '',
              angepasst: angepasstFuer(W, ex, u, grenzen, zdGeaendert), fuer_dich: fuerDich(W, ctx, u) };
            if (u.slot.vorlage) x.vorlage_teil = u.slot.vorlage;   // Plan-Vorlage: schnell, grundlage, mobil, dehnen, cardio
            if (u.slot.vorlage === 'dehnen' && t.uebungen.some(function (v) { return v !== u && v.slot && v.slot.vorlage === 'dehnen' && t.uebungen.indexOf(v) < t.uebungen.indexOf(u); })) x.notiz = '';   // Hinweis zum Dehnblock nur bei der ersten Dehnung
            return x;
          }) };
        if (t.vorlage) {
          o.vorlage = t.vorlage; if (t.aufw_min != null) o.aufw_min = t.aufw_min; if (t.ausdauer) o.ausdauer = t.ausdauer;
          if (t.ausdauer && t.aufwaermen && t.aufw_min != null) {   // Nach der Ausdauer ist der Körper warm: nur noch Gelenke und Bewegung vorbereiten
            var awU = arr(t.aufwaermen.uebungen).filter(function (x) { return !/Marschieren|Hampelmann|Seilspring|Ergometer|Crosstrainer|Laufband|Rudergerät/i.test(x && x.name || ''); });
            o.aufwaermen = Object.assign({}, t.aufwaermen, { dauer_min: t.aufw_min, uebungen: awU.length ? awU : arr(t.aufwaermen.uebungen), nach_ausdauer: true });
          }
        }
        return o;
      }),
      wochen: wochen,
      progression: prog ? progressionImPlan(R, prog, k, VP) : null,
      deload: R.deload || null,
      aufwaermsaetze: aufw && aufw.aufwaermsaetze,
      cardio: cardio.slice(0, 2),
      erholung: W.aufwaermen_cardio && W.aufwaermen_cardio.erholung,
      schwerpunkte: sp.map(function (x) { return { id: x.def.id, name: x.def.name, uebungen: uniq(x.uebungen), ersatz: x.ersatz, gesperrt: x.gesperrt }; }),
      hinweise: uniq(weTexte.concat(spHinweise, grenzen.hinweise, scr.planHinweise || [], khHinweis ? [khHinweis] : [], cwHinweise)),
      vorlieben: vorlieben,
      arzt_wenn: uniq(grenzen.arzt),
      warnungen: uniq(warnungen),
      sicherheit: (W.sicherheit && W.sicherheit.standard_hinweis_plan) || '',
      abbruch: arr(W.sicherheit && W.sicherheit.abbruch_warnzeichen).concat(grenzen.we ? arr(W.wiedereinstieg.pflicht && W.wiedereinstieg.pflicht.warnzeichen).map(function (x) { return x.text; }) : []),
      wiedereinstieg: grenzen.we ? { stufe: grenzen.we.stufe.id, stufe_name: grenzen.we.stufe.name, regionen: grenzen.we.regionen.map(function (r) { return r.name; }),
        art: k.we_art || '', von: k.we_von || '', datum: k.we_datum || '', vorgaben: k.we_vorgaben || '', pruefen_nach_wochen: wochenAnzahl } : null,
      abbruch_regeln: abbruchRegeln(W),
      alter_hinweise: alterHinweise(W, k.alter),
      ernaehrung: ernaehrung(W, k, scr, gruppen),
      ki_text: null
    };
    // Plan-Vorlage aus der App (02.12.2026): Name, Hinweise und was der Passungs-Check braucht (Kern-Dehnungen, Sprungtage, ob Schnellkraft möglich ist)
    if (vpInfo) {
      var vpP = { id: vpInfo.id, name: vpInfo.name };
      ['schnell_moeglich', 'sperre', 'sprung_tage_max', 'kern', 'kern_pro_woche', 'hart_tage_max'].forEach(function (f) { if (vpInfo[f] != null) vpP[f] = vpInfo[f]; });
      if (vpInfo.kern) {   // so viele Kern-Dehnungen pro Woche, wie Tage und Plätze im Dehnblock erlauben
        var plaetze = 0; plan.tage.forEach(function (t) { plaetze += arr(t.uebungen).filter(function (u) { return u.vorlage_teil === 'dehnen'; }).length; });
        vpP.kern_soll = Math.min(vpInfo.kern.length * Math.min(vpInfo.kern_pro_woche, plan.tage.length), plaetze);
      }
      plan.vorlage_plan = vpP;
      plan.hinweise = uniq(arr(plan.hinweise).concat(arr(VP.def.hinweise)));
    }
    // A-Lizenz 01.12.2026: B34c nur Devin plant (nie Autopilot); B18/B21a Tages-Check vor dem Training fragt Blutdruck/Zucker nur, wer es braucht
    if (scr.nurDevin && scr.nurDevin.length) plan.nur_devin = scr.nurDevin.slice();
    // A-Lizenz Paket 8 (Devin 01.12.2026): B45/B47b „Dein Ziel“ mit Verhaltens- und Übungsziel; B06 Level 1: Kraft kommt zuerst vom Lernen
    var zAbschnitt = arr(W.plan_aufbau && W.plan_aufbau.abschnitte).filter(function (a) { return a.id === 'ziel'; })[0] || {};
    var zUeb = null; plan.tage.some(function (t) { return arr(t.uebungen).some(function (u) { var ex = W.index[u.id]; if (ex && ex.rolle === 'grund' && !/^rumpf|dehnen|aufwaermen|cardio|nacken/.test(ex.muster)) { zUeb = ex.name; return true; } return false; }); });
    if (zAbschnitt.verhaltensziel && zAbschnitt.uebungsziel) plan.ziel_zeilen = [String(zAbschnitt.verhaltensziel).replace('{tage}', plan.tage.length)].concat(zUeb ? [String(zAbschnitt.uebungsziel).replace('{uebung}', zUeb)] : []);
    // A-Lizenz Paket 9 (Devin 01.12.2026, B46): „Wenn es hakt“ – 2–3 Wenn-dann-Sätze, zuerst die Hindernisse aus der Analyse, dann Standard
    var WH = W.regeln.trainingsgewohnheit && W.regeln.trainingsgewohnheit.wenn_es_hakt;
    if (WH && WH.saetze) {
      var whL = [], whMax = +WH.max || 3;
      arr(k.hindernisse_auswahl).forEach(function (x) { var t = WH.saetze[x]; if (t && whL.indexOf(t) < 0 && whL.length < whMax) whL.push(t); });
      arr(WH.standard).forEach(function (t) { if (whL.length < 2 && whL.indexOf(t) < 0) whL.push(t); });
      plan.wenn_es_hakt = whL;
    }
    var l1 = W.regeln.einsteiger_muskelkater_abbruch && W.regeln.einsteiger_muskelkater_abbruch.level1_erste_4_wochen;
    if (+k.level === 1 && l1 && l1.text && Array.isArray(plan.hinweise) && plan.hinweise.indexOf(l1.text) < 0) plan.hinweise.unshift(l1.text);
    var dehnTausch = dehnungErgaenzen(W, ctx, plan);   // A-Lizenz B07: je Muskel und Woche mindestens eine Übung in der Dehnung
    if (dehnTausch.length) plan.dehnung_getauscht = dehnTausch;
    arr(plan.tage).forEach(function (t) { t.dauer_min = tagDauer(W, t); });   // Zeitfehler (02.12.2026): Der Tausch ändert Übungen und Pausen, also die Dauer neu rechnen (sonst steht die alte da)
    tempoAb65(W, plan);   // A-Lizenz Paket 6 (B05/B25b)
    atemStufen(W, plan);   // A-Lizenz Paket 8 (B08a)
    plan.tages_check = { blutdruck: ja(k, 'bluthochdruck_diagnose'), zucker: ja(k, 'diabetes_unterzucker_mittel') || ja(k, 'diabetes_typ1') };
    if (grenzen.schlaf && grenzen.schlaf.id) plan.schlaf = { stufe: grenzen.schlaf.id, name: grenzen.schlaf.name, stunden: grenzen.schlaf.stunden, jugend: grenzen.schlaf.jugend, qualitaet_schlechter: grenzen.schlaf.qualitaet_schlechter, saetze_weniger: 0 };
    plan.qualitaet = pruefeQualitaet(W, plan);
    // Plan verbessern (18.11.2026): jeden neuen Plan gleich gegen die A-Lizenz-Checkliste prüfen und nachbessern, was gelb oder rot ist (Liste in plan.verbessert)
    if (!optionen.ohneVerbessern) {
      var vb = planVerbessern(W, k, plan, { vorlage: plan });
      if (vb.aenderungen.length) {
        plan = vb.plan; plan.verbessert = vb.aenderungen;
        var dehnTausch2 = dehnungErgaenzen(W, ctx, plan);   // A-Lizenz B07/B05/B08a: nach dem Verbessern noch einmal (es kann Übungen getauscht haben)
        if (dehnTausch2.length) plan.dehnung_getauscht = arr(plan.dehnung_getauscht).concat(dehnTausch2);
        arr(plan.tage).forEach(function (t) { t.dauer_min = tagDauer(W, t); });   // Zeitfehler (02.12.2026): wie oben nach dem Tausch
        tempoAb65(W, plan); atemStufen(W, plan);
        plan.qualitaet = pruefeQualitaet(W, plan);
      }
    }
    var grenzText = extraGrenzeHinweis(W, k, plan);   // Wunsch-Muskeln (24.11.2026): ehrlich sagen, wenn die Extra-Übung wegen der Wochengrenze wegfällt
    if (grenzText && arr(plan.hinweise).indexOf(grenzText) < 0) plan.hinweise = arr(plan.hinweise).concat([grenzText]);
    return plan;
  }

  /* ---------- Passungs-Check (23.11.2026, Trainings-Agent) ----------
   * Devin: Plan „perfekt angepasst an den Kunden und seine Analyse“. Vergleicht Punkt für Punkt, was der Kunde gesagt hat, mit dem fertigen Plan:
   * Tage, Zeit, Ort und Geräte, Ziel (Wiederholungen), Level, Beschwerden, nicht gewünschte Übungen, Lieblingsübungen, Schwerpunkt, Extra-Muskeln, Schlaf.
   * Ändert nichts am Plan. ok false = steht nicht so im Plan (der Autopilot sendet dann nicht), ok null = Hinweis. Arbeitsfassung mit Test:
   * D:\DK-Coach\arbeit-trainingsagent\passung-pruefen.js (der Teil hier ist wörtlich von dort). */
  function passungPruefenMit(W, E, kunde, plan) {
    var ZIEL = { muskelaufbau: 'Muskelaufbau', kraft: 'Kraft', fettabbau: 'Fettabbau', gesundheit: 'Gesundheit', fitness_allgemein: 'allgemeine Fitness', ruecken_gesund: 'gesunder Rücken', beweglichkeit: 'Beweglichkeit', ausdauer: 'Ausdauer' };
    var ORT = { gym: 'im Studio', zuhause: 'zu Hause', beides: 'im Studio oder zu Hause' };
    var BESCHWERDE = { knie: 'Knie', schulter: 'Schulter', ruecken: 'Rücken', nacken: 'Nacken', huefte: 'Hüfte', ellbogen: 'Ellbogen', handgelenk: 'Handgelenk', sonstiges: 'Sonstiges' };
    var liste_ = function (x) { return Array.isArray(x) ? x : x == null || x === '' ? [] : [x]; };
    var liste = function (namen) { return namen.length <= 1 ? namen.join('') : namen.slice(0, -1).join(', ') + ' und ' + namen[namen.length - 1]; };
    var k = kunde || {}, punkte = [], nicht = [];
    function punkt(was, ok, text) { punkte.push({ was: was, ok: ok, text: text }); }
    if (!plan || plan.status === 'stopp' || plan.status === 'fehler' || !liste_(plan.tage).length) {
      punkt('Plan', false, 'Es gibt keinen fertigen Plan (Stopp oder leer). Der Fall bleibt bei Devin.');
      return { punkte: punkte, offen: 1, text: '', nicht_genutzt: nicht };
    }
    var tage = liste_(plan.tage), alle = [], ctx = null, erlaubt = null;
    tage.forEach(function (t) { liste_(t.uebungen).forEach(function (u) { alle.push({ u: u, tag: t, ex: u.eigen ? null : (W.index[u.id] || null) }); }); });
    try { ctx = E.kontext(W, k); erlaubt = {}; liste_(E.erlaubteUebungen(W, k)).forEach(function (x) { erlaubt[x.id || x] = true; }); } catch (e) { erlaubt = null; }
    var name = function (id) { var x = W.index[id]; return x ? x.name : id; };
    var slotUebung = function (x) { return (/^(Schwerpunkt|Extra)/.test(x.u.notiz || '') || vorlageFest(x.u)); };   // Sätze und Wiederholungen kommen aus der Regel des Schwerpunkts oder Extras

    // 1. Tage
    var soll = +k.tage || +k.tage_pro_woche || null;
    if (soll) punkt('Trainingstage', tage.length === soll, tage.length === soll ? 'Du kannst ' + soll + ' Tage pro Woche, der Plan hat ' + tage.length + ' Einheiten.' : 'Gewünscht sind ' + soll + ' Tage, der Plan hat ' + tage.length + ' Einheiten.');
    else punkt('Trainingstage', null, 'Keine Angabe zu den Tagen, der Plan hat ' + tage.length + ' Einheiten.');

    // 2. Zeit pro Einheit (2 Minuten Spielraum; passt es nicht, warnt auch der Generator selbst)
    var minuten = +k.minuten_pro_einheit || +k.minuten || null, laengste = Math.max.apply(null, tage.map(function (t) { return +t.dauer_min || 0; }));
    if (minuten && laengste) punkt('Zeit pro Training', laengste <= minuten + 2, laengste <= minuten + 2 ? 'Du hast ' + minuten + ' Minuten, die längste Einheit dauert etwa ' + Math.round(laengste) + ' Minuten.' : 'Du hast ' + minuten + ' Minuten, die längste Einheit dauert aber etwa ' + Math.round(laengste) + ' Minuten.');
    else punkt('Zeit pro Training', null, 'Keine Angabe zur Zeit.');

    // 3. Ort und Geräte: jede Übung muss für diesen Kunden erlaubt sein (Ort, Geräte, Level, Beschwerden, Alter: dieselbe Prüfung wie im Generator)
    if (erlaubt) {
      var fremd = alle.filter(function (x) { return x.ex && !erlaubt[x.ex.id]; });
      punkt('Ort und Geräte', fremd.length === 0, fremd.length === 0 ? 'Alle ' + alle.length + ' Übungen gehen ' + (ORT[k.ort] || 'an deinem Trainingsort') + ' mit dem, was du hast.' : fremd.length + ' Übung(en) passen nicht zu Ort, Geräten, Level oder Beschwerden: ' + liste(fremd.slice(0, 4).map(function (x) { return x.u.name || x.u.id; })) + '.');
    } else punkt('Ort und Geräte', null, 'Nicht prüfbar (Generator gibt keine Liste der erlaubten Übungen).');

    // 4. Ziel → Wiederholungen: jede Übung genau mit den Wiederholungen, die der Generator für dieses Ziel, dieses Level und diese Übung vergibt
    // (Schwerpunkt- und Extra-Übungen ausgenommen: Dort gibt die Regel des Schwerpunkts die Wiederholungen vor, z. B. wenige Sprünge).
    var mitWdh = alle.filter(function (x) { return x.ex && !slotUebung(x) && x.u.einheit === 'wdh' && Array.isArray(x.u.wdh); }), anders = [], zaehl = {};
    mitWdh.forEach(function (x) {
      var soll4 = null; try { soll4 = E.planUebung(W, k, { id: x.u.id, saetze: x.u.saetze }); } catch (e) { soll4 = null; }
      if (soll4 && Array.isArray(soll4.wdh) && (soll4.wdh[0] !== x.u.wdh[0] || soll4.wdh[1] !== x.u.wdh[1])) anders.push(x);
      if (x.ex.rolle === 'grund') { var key = x.u.wdh[0] + ' bis ' + x.u.wdh[1]; zaehl[key] = (zaehl[key] || 0) + 1; }
    });
    var meist = Object.keys(zaehl).sort(function (p, q) { return zaehl[q] - zaehl[p]; })[0];
    if (!mitWdh.length) punkt('Ziel', null, 'Keine Übung mit Wiederholungen im Plan.');
    else punkt('Ziel', anders.length === 0, anders.length === 0 ? 'Dein Ziel ist ' + (ZIEL[k.ziel] || k.ziel) + ': Die meisten Grundübungen laufen mit ' + (meist || 'passenden') + ' Wiederholungen.' : anders.length + ' Übung(en) haben andere Wiederholungen, als die Regeln für das Ziel ' + (ZIEL[k.ziel] || k.ziel) + ' vorgeben: ' + liste(anders.slice(0, 3).map(function (x) { return x.u.name; })) + '.');

    // 5. Level
    var lv = +k.level || (ctx && +ctx.level) || null;
    if (lv) { var zuSchwer = alle.filter(function (x) { return x.ex && +x.ex.level_min > lv; });
      punkt('Level', zuSchwer.length === 0, zuSchwer.length === 0 ? 'Alle Übungen passen zu Level ' + lv + '.' : zuSchwer.length + ' Übung(en) sind für ein höheres Level gedacht: ' + liste(zuSchwer.slice(0, 3).map(function (x) { return x.u.name; })) + '.'); }

    // 6. Beschwerden: gewählt → der Plan nennt sie (Hinweis oder Warnung); gesperrte Übungen fallen schon in Punkt 3 auf
    var bes = liste_(k.beschwerden).filter(function (x) { return x && x !== 'keine'; });
    if (bes.length) { var texte = JSON.stringify([plan.hinweise, plan.warnungen, plan.sicherheit, tage.map(function (t) { return t.hinweis; })]);
      var ohne = bes.filter(function (x) { return texte.indexOf(BESCHWERDE[x] || x) < 0; });
      punkt('Beschwerden', ohne.length === 0, ohne.length === 0 ? 'Der Plan nimmt Rücksicht auf: ' + liste(bes.map(function (x) { return BESCHWERDE[x] || x; })) + '.' : 'Zu ' + liste(ohne.map(function (x) { return BESCHWERDE[x] || x; })) + ' steht kein Hinweis im Plan.'); }

    // 7. Übungen, die er nicht will
    var aus = liste_(k.ausschluss_ids), dochDrin = aus.filter(function (id) { return alle.some(function (x) { return x.u.id === id; }); });
    if (aus.length) punkt('Nicht gewünscht', dochDrin.length === 0, dochDrin.length === 0 ? 'Was du nicht machen willst, ist nicht im Plan (' + liste(aus.slice(0, 4).map(name)) + ').' : 'Trotz Wunsch im Plan: ' + liste(dochDrin.map(name)) + '.');

    // 8. Lieblingsübungen: Sie bekommen beim Bauen Vorrang, sind aber kein Muss (regeln_training.json → vorlieben). Fehlt eine, nennt der Plan den Grund.
    //    Darum nur ein Hinweis (ok null), kein „passt nicht“.
    var lieb = liste_(k.liebling_ids), drin = lieb.filter(function (id) { return alle.some(function (x) { return x.u.id === id; }); }), fehlt = lieb.filter(function (id) { return drin.indexOf(id) < 0; });
    if (lieb.length) {
      var grundVon = {}; liste_(plan.vorlieben && plan.vorlieben.liebling).forEach(function (x) { if (x && x.id) grundVon[x.id] = x.grund || ''; });
      var t8 = (drin.length ? 'Drin: ' + liste(drin.map(name)) + '. ' : '') + fehlt.map(function (id) { return name(id) + ' fehlt' + (grundVon[id] ? ': ' + grundVon[id] : '') + '.'; }).join(' ');
      punkt('Lieblingsübungen', fehlt.length ? null : true, t8.trim());
    }

    // 9. Schwerpunkt (setzt Devin): jeder gewählte Schwerpunkt mit eigener Übung im Plan, sonst der Grund aus dem Generator
    var sp = liste_(k.schwerpunkt);
    if (sp.length) {
      var spPlan = {}; liste_(plan.schwerpunkte).forEach(function (x) { if (x && x.id) spPlan[x.id] = x; });
      var spDrin = sp.filter(function (id) { return spPlan[id] && liste_(spPlan[id].uebungen).length; }), spGesperrt = sp.filter(function (id) { return spPlan[id] && spPlan[id].gesperrt; });
      var spFehlt = sp.filter(function (id) { return spDrin.indexOf(id) < 0 && spGesperrt.indexOf(id) < 0; }), spName = function (id) { return (spPlan[id] && spPlan[id].name) || id; };
      punkt('Schwerpunkt', spFehlt.length ? false : spGesperrt.length ? null : true,
        (spDrin.length ? 'Schwerpunkt ' + liste(spDrin.map(spName)) + ' mit eigener Übung im Plan. ' : '') + (spGesperrt.length ? liste(spGesperrt.map(spName)) + ' ist gesperrt (' + liste(spGesperrt.map(function (id) { return spPlan[id].gesperrt; })) + '). ' : '') + (spFehlt.length ? 'Fehlt im Plan: ' + liste(spFehlt.map(spName)) + '.' : ''));
    }

    // 10. Extra-Muskeln (aus seinen Worten, Devin bestätigt): je Gruppe eine Extra-Übung, sonst die Warnung des Generators
    var extra = liste_(k.extra_muskeln);
    if (extra.length) {
      var gName = {}; liste_(W.regeln && W.regeln.split_bausteine && W.regeln.split_bausteine.gruppen).forEach(function (g) { gName[g.id] = g.name; });
      var exDrin = extra.filter(function (id) { return alle.some(function (x) { return (x.u.notiz || '') === 'Extra: ' + (gName[id] || id); }); });
      var exGeht = extra.filter(function (id) { return exDrin.indexOf(id) < 0 && liste_(plan.warnungen).some(function (w) { return String(w).indexOf('Extra ' + (gName[id] || id) + ':') === 0; }); });
      var exFehlt = extra.filter(function (id) { return exDrin.indexOf(id) < 0 && exGeht.indexOf(id) < 0; });
      var exGrund = function (id) {   // Grund aus der Warnung des Generators: Wochengrenze schon erreicht oder keine passende Übung
        var n = gName[id] || id, w = liste_(plan.warnungen).filter(function (x) { return String(x).indexOf('Extra ' + n + ':') === 0; })[0] || '', m = /höchstens (\d+)/.exec(w);
        return /zu viele Sätze/.test(w) ? n + ' bekommt schon die Höchstzahl an Sätzen pro Woche' + (m ? ' (' + m[1] + ')' : '') + ', darum keine Extra-Übung.' : 'Für ' + n + ' gibt es keine passende Übung (Level, Beschwerden oder Geräte).';
      };
      punkt('Extra-Muskeln', exFehlt.length ? false : exGeht.length ? null : true,
        (exDrin.length ? 'Extra für ' + liste(exDrin.map(function (id) { return gName[id] || id; })) + ' ist im Plan. ' : '') + (exGeht.length ? exGeht.map(exGrund).join(' ') + ' ' : '') + (exFehlt.length ? 'Fehlt im Plan: ' + liste(exFehlt.map(function (id) { return gName[id] || id; })) + '.' : ''));
    }

    // 11. Wunsch-Aufteilung
    if (k.split_art && k.split_art !== 'egal') punkt('Aufteilung der Woche', null, 'Gewünscht: ' + k.split_art + '. Der Plan heißt: ' + tage.map(function (t) { return t.name; }).join(', ') + '.');

    // 12. Schlaf (seit 23.11.2026 im Generator): eigener Punkt, sobald der Plan die Schlaf-Stufe kennt (plan.schlaf)
    if (plan.schlaf && plan.schlaf.stufe && plan.schlaf.stufe !== 'gruen') {
      var sagtEs = JSON.stringify(plan.hinweise || '').indexOf('Du schläfst etwa') >= 0, sw = +plan.schlaf.saetze_weniger || 0;
      punkt('Schlaf', sagtEs, sagtEs ? 'Du schläfst etwa ' + String(plan.schlaf.stunden).replace('.', ',') + ' Stunden (Stufe „' + plan.schlaf.name + '“): ' + (sw ? sw + (sw === 1 ? ' Satz' : ' Sätze') + ' pro Woche weniger und ' : '') + 'mehr Reserve bei freien Grundübungen.' : 'Die Schlaf-Stufe steht im Plan, aber der Hinweis für den Kunden fehlt.');
    } else if (!plan.schlaf && +k.schlaf_stunden && +k.schlaf_stunden < 6) nicht.push('Wenig Schlaf: ' + k.schlaf_stunden + ' Stunden');

    // 13. Plan-Vorlage aus der App (02.12.2026): Steckt der Inhalt der Vorlage im Plan? Fehlt er, passt der Plan nicht (der Autopilot sendet nicht).
    var vpIds = ['athletik', 'beweglichkeit', 'ausdauer'], vpId = (plan.vorlage_plan && plan.vorlage_plan.id) || (vpIds.indexOf(k.vorlage_kunde) >= 0 ? k.vorlage_kunde : null);
    if (vpId) {
      var VPD = W.regeln && W.regeln.vorlagen_plan && W.regeln.vorlagen_plan[vpId], vi = plan.vorlage_plan || {}, vName = (VPD && VPD.name) || vpId, vf = [], vg = [];
      var teil = function (t, was) { return liste_(t.uebungen).filter(function (u) { return u.vorlage_teil === was; }); };
      if (!VPD) vf.push('Die Vorlage fehlt in der Wissensbasis');
      else if (!plan.vorlage_plan || plan.vorlage_plan.id !== vpId) vf.push('Der Plan ist nicht nach dieser Vorlage gebaut, bitte neu erstellen');
      else if (vpId === 'athletik') {
        var SPR = { sprung_kniebeuge: 1, box_sprung: 1, sprung_ausfallschritt: 1, plyo_liegestuetz: 1 };
        var istSprung = function (u) { var ex = W.index[u.id]; return !!(ex && (ex.sprung || SPR[ex.id])); };
        var beinSprung = function (u) { var ex = W.index[u.id]; return istSprung(u) && !/_druecken$/.test((ex || {}).muster || ''); };
        var sTage = [], schnellZahl = 0, ohne = [];
        tage.forEach(function (t, i) {
          if (liste_(t.uebungen).some(beinSprung)) sTage.push(i);
          schnellZahl += teil(t, 'schnell').length;
          var beine = liste_(t.uebungen).some(function (u) { var ex = W.index[u.id]; return ex && !bewegungsform(W, ex) && /^(kniedominant|hueftdominant|ausfallschritt)$/.test(ex.muster); });
          if (!t.leicht && beine && !teil(t, 'schnell').length && !teil(t, 'grundlage').length) ohne.push(t.name);
        });
        var springt = tage.some(function (t) { return liste_(t.uebungen).some(istSprung); });
        if (springt && !(+k.alter >= 18)) vf.push('Sprünge im Plan, aber Sprünge erst ab 18');
        if (springt && vi.sperre) vf.push('Sprünge im Plan, obwohl sie gesperrt sind (' + vi.sperre + ')');
        if (sTage.length > (+vi.sprung_tage_max || 2)) vf.push('Sprünge an ' + sTage.length + ' Tagen, höchstens ' + (+vi.sprung_tage_max || 2));
        if (sTage.some(function (i, j) { return j > 0 && i - sTage[j - 1] === 1; })) vf.push('Sprünge an zwei Tagen hintereinander');
        if (vi.schnell_moeglich && !schnellZahl) vf.push('Kein Schnellkraft-Platz, obwohl er erlaubt wäre');
        if (ohne.length) vf.push(liste(ohne) + ' ohne Schnellkraft und ohne Athletik-Grundlage');
        vg.push(schnellZahl ? 'Schnellkraft zuerst an ' + tage.filter(function (t) { return teil(t, 'schnell').length; }).length + ' Tag(en)' + (sTage.length ? ', Sprünge an ' + sTage.length : '') : 'Athletik-Grundlage ohne Sprünge');
      } else if (vpId === 'beweglichkeit') {
        var wenigD = tage.filter(function (t) { return teil(t, 'dehnen').length < 2; }).map(function (t) { return t.name; });
        var kz = {}, kpw = +vi.kern_pro_woche || 2;
        tage.forEach(function (t) { teil(t, 'dehnen').forEach(function (u) { kz[u.id] = (kz[u.id] || 0) + 1; }); });
        var kernIst = liste_(vi.kern).reduce(function (s, id) { return s + Math.min(kz[id] || 0, kpw); }, 0);
        if (wenigD.length) vf.push(liste(wenigD) + ' ohne Dehnblock (mindestens 2 Dehnungen)');
        if (vi.kern_soll != null && kernIst < vi.kern_soll) vf.push('Hüftbeuger, Beinbeuger, Gesäß, Brust und Waden zu selten gedehnt (' + kernIst + ' von ' + vi.kern_soll + ')');
        if (tage.some(function (t) { return !teil(t, 'mobil').length; })) vg.push('nicht jeder Tag mit Mobilität');
        vg.unshift('Dehnblock an allen ' + tage.length + ' Tagen');
      } else if (vpId === 'ausdauer') {
        var ohneA = tage.filter(function (t) { return !(t.ausdauer && liste_(t.ausdauer.minuten).length === 2); }).map(function (t) { return t.name; });
        var hartI = []; tage.forEach(function (t, i) { if (t.ausdauer && t.ausdauer.hart) hartI.push(i); });
        if (ohneA.length) vf.push(liste(ohneA) + ' ohne Ausdauer-Block');
        if (hartI.length > (+vi.hart_tage_max || 1)) vf.push(hartI.length + ' harte Ausdauer-Tage, höchstens ' + (+vi.hart_tage_max || 1));
        if (hartI.some(function (i, j) { return j > 0 && i - hartI[j - 1] === 1; })) vf.push('zwei harte Ausdauer-Tage hintereinander');
        if (!(+k.alter >= 18) && tage.some(function (t) { return t.ausdauer && t.ausdauer.hart && t.ausdauer.hart.cardio_id !== 'hiit_einsteiger'; })) vf.push('Unter 18 nur Intervalle für Einsteiger');
        vg.push('Ausdauer zuerst an allen ' + tage.length + ' Tagen' + (hartI.length ? ', davon 1 Tag zügig ab Woche ' + ((tage[hartI[0]].ausdauer.hart || {}).ab_woche || 4) : ', alles locker'));
      }
      punkt('Vorlage', vf.length ? false : true, vf.length ? 'Vorlage „' + vName + '“: ' + vf.join('; ') + '.' : 'Vorlage „' + vName + '“: ' + vg.join(', ') + '.');
    }

    // Was der Kunde gesagt hat, der Generator aber (noch) nicht benutzt: ehrlich aufzählen, damit Devin es sieht
    var sagt = function (feld, text) { var v = k[feld]; if (v != null && v !== '' && !(Array.isArray(v) && !v.length) && v !== 'keins' && v !== 'egal' && v !== false) nicht.push(text + ': ' + (Array.isArray(v) ? v.join(', ') : String(v)).slice(0, 90)); };
    sagt('nebenziel', 'Nebenziel'); sagt('ziele_weitere', 'Weitere Ziele'); sagt('andere_sportarten', 'Anderer Sport'); sagt('trainingspause', 'Trainingspause');
    sagt('feste_tage', 'Feste Tage'); sagt('kurzeinheit_minuten', 'Zeit an einem schlechten Tag'); sagt('schichtarbeit', 'Schichtarbeit');
    if (+k.stress >= 8) nicht.push('Hoher Stress: ' + k.stress + ' von 10');
    sagt('wunsch_training', 'Wunsch in eigenen Worten'); sagt('nicht_aufgeben_details', 'Will er nicht aufgeben'); sagt('cardio_vorliebe', 'Cardio-Vorliebe');

    var offen = punkte.filter(function (p) { return p.ok === false; }).length;
    var gut = punkte.filter(function (p) { return p.ok === true; }).map(function (p) { return p.text; });
    return { punkte: punkte, offen: offen, text: offen ? '' : gut.join(' '), nicht_genutzt: nicht };
  }
  function passungPruefen(W, kundeIn, plan) { return passungPruefenMit(W, API, kundeIn, plan); }
  function pruefeQualitaet(W, plan) {
    var p = [];
    var ziel = plan.volumen.ziel_pro_muskel;
    var gross = ['brust', 'lat', 'oberer_ruecken', 'quadrizeps', 'beinbeuger', 'gesaess'];
    gross.forEach(function (m) {
      var ist = plan.volumen.ist[m] || 0;
      if (ist < ziel * 0.5 && !plan.wiedereinstieg) p.push({ ok: false, text: muskelLesbar(m) + ': nur ' + fmt(ist) + ' Sätze/Woche (Ziel ca. ' + ziel + ')' });
      else if (ist > plan.volumen.bereich[1] * 1.5) p.push({ ok: false, text: muskelLesbar(m) + ': ' + fmt(ist) + ' Sätze/Woche, deutlich über dem Bereich für das Level (' + plan.volumen.bereich.join('–') + ')' });
    });
    var leer = plan.tage.filter(function (t) { return t.uebungen.length < 3; });
    if (leer.length) p.push({ ok: false, text: leer.length + ' Trainingstag(e) mit weniger als 3 Übungen' });
    if (!plan.progression) p.push({ ok: false, text: 'Keine Progressionsregel für dieses Level in der Wissensbasis' });
    var ohneDehnung = plan.wiedereinstieg ? [] : dehnungFehlt(W, plan);   // A-Lizenz B07
    if (ohneDehnung.length) p.push({ ok: false, text: 'Keine Übung in der Dehnung für: ' + ohneDehnung.map(muskelLesbar).join(', ') + ' (keine erlaubte Alternative oder von Hand geändert)' });
    if (!p.length) p.push({ ok: true, text: plan.wiedereinstieg ? 'Wiedereinstieg: Muskeln an der betroffenen Stelle fehlen mit Absicht' : 'Volumen, Übungszahl und Progression im Rahmen' });
    return p;
  }

  /* ---------- 7b. Plan prüfen: A-Lizenz-Checkliste (seit 13.11.2026, Schritt 3 vom Plan „Pläne bei Schmerzen“) ----------
   * Prüft einen fertigen Plan, auch nach Änderungen von Hand, gegen wissen/daten/plan_checkliste.json und die Regeln der Wissensbasis.
   * Rechnet nur nach und ändert nie etwas am Plan. Ergebnis: Ampel je Punkt (gruen/gelb/rot) mit einem Satz Begründung.
   * Die kleinen Zähl-Helfer (muskelTage, zugDruck, tageOhneUebung) nutzt auch app/pruefe-faelle.js, damit beide gleich zählen. */
  var PRUEF_PUNKTE = ['sicherheit_text', 'beschwerde_aktuell', 'beschwerde_grenzen', 'uebungen_erlaubt', 'intensitaet', 'unter18', 'einsteiger', 'krafttage',
    'saetze_pro_uebung', 'volumen', 'frequenz', 'saetze_pro_einheit', 'druecken_ziehen', 'beschwerde_regeln', 'aufwaermen', 'uebungen_pro_tag', 'reihenfolge', 'progression', 'hinweise'];
  var AMPEL_RANG = { gruen: 0, gelb: 1, rot: 2 };
  function kraftTageVon(plan) { return arr(plan && plan.tage).filter(function (t) { return !t.leicht && t.typ !== LEICHTER_TAG; }); }
  function muskelnVonU(W, u) { var ex = W.index[u.id]; return ex ? arr(ex.muskel_primaer) : arr(u.muskeln); }
  // An wie vielen Krafttagen trifft der Plan einen der Muskeln (Hauptmuskel)?
  function muskelTage(W, plan, muskeln) {
    var ms = arr(muskeln), vp = !!(plan && plan.vorlage_plan);   // Plan-Vorlage: Dehnen, Mobilität und Cardio zählen nicht als Training des Muskels
    return kraftTageVon(plan).filter(function (t) { return arr(t.uebungen).some(function (u) { return !(vp && vorlageForm(W, u)) && muskelnVonU(W, u).some(function (m) { return ms.indexOf(m) >= 0; }); }); }).length;
  }
  function vorlageForm(W, u) { var ex = u && !u.eigen ? W.index[u.id] : null; return !!(ex && bewegungsform(W, ex)); }
  // Sätze pro Woche mit Zug- bzw. Druckmuster (alle Tage)
  function zugDruck(W, plan) {
    var z = 0, d = 0;
    arr(plan && plan.tage).forEach(function (t) { arr(t.uebungen).forEach(function (u) {
      var m = (W.index[u.id] || {}).muster || '';
      if (/_ziehen$/.test(m)) z += +u.saetze || 0; else if (/_druecken$/.test(m)) d += +u.saetze || 0;
    }); });
    return { ziehen: z, druecken: d };
  }
  // Krafttage mit einem der Muster, aber ohne eine der Übungen (plan_regeln.uebung_je_tag)
  function tageOhneUebung(W, plan, muster, ids) {
    var mu = arr(muster), is = arr(ids);
    return kraftTageVon(plan).filter(function (t) {
      return arr(t.uebungen).some(function (u) { return mu.indexOf((W.index[u.id] || {}).muster) >= 0; }) && !arr(t.uebungen).some(function (u) { return is.indexOf(u.id) >= 0; });
    });
  }
  function kurzListe(l, n) {
    l = uniq(l); n = n || 3;
    return l.slice(0, n).join(', ') + (l.length > n ? ' und ' + (l.length - n) + ' weitere' : '');
  }
  function beschwerdeName(W, b) {
    var d = arr(W.sicherheit && W.sicherheit.beschwerden).filter(function (x) { return x.id === b; })[0];
    return d && d.name ? String(d.name).split(' / ')[0] : b;
  }
  var SICHER_GRUND = /^(Gelenk|Belastung)/, HART_GRUND = /^(Muster gesperrt|Nicht bei|Wiedereinstieg|Reha|Technik zu schwer)/;
  function planPruefen(W, kundeIn, plan) {
    var CL = W.plan_checkliste || {}, defs = {}, out = [];
    arr(CL.punkte).forEach(function (d) { defs[d.id] = d; });
    var leer = { ampel: null, punkte: [], zahl: { gruen: 0, gelb: 0, rot: 0 } };
    if (!plan || plan.status === 'stopp' || plan.status === 'fehler' || !arr(plan.tage).length) return leer;
    var pk = plan.kunde || {};
    var k = JSON.parse(JSON.stringify(kundeIn || pk));
    k.tage = +k.tage || +k.tage_pro_woche || +pk.tage || arr(plan.tage).length;
    if (k.level == null || k.level === '') k.level = pk.level;
    if (k.alter == null || k.alter === '') k.alter = pk.alter;
    k.alter = k.alter != null && k.alter !== '' ? +k.alter : null;
    ['ziel', 'ort'].forEach(function (f) { if (!k[f]) k[f] = pk[f]; });
    if (!k.beschwerden) k.beschwerden = arr(pk.beschwerden);
    var ctx = kontext(W, k), g = ctx.grenzen, lvl = ctx.level, R = W.regeln || {}, kunde = ctx.kunde;
    var alle = [];
    arr(plan.tage).forEach(function (t) { arr(t.uebungen).forEach(function (u) { alle.push({ t: t, u: u, ex: u.eigen ? null : W.index[u.id] || null }); }); });
    var kraft = kraftTageVon(plan);
    var nichtKeine = function (b) { return b && b !== 'keine'; };
    var mitBeschwerden = arr(k.beschwerden).some(nichtKeine);
    var name = function (x) { return x.ex ? x.ex.name : (x.u.name || x.u.id || 'Übung'); };
    var form = function (x) { return !!(x.ex && bewegungsform(W, x.ex)); };   // Reha, Dehnen, Cardio: eigene Dosis, zählen nicht als Kraftsätze
    function punkt(id, ampel, text) {
      if (!ampel) return;
      var d = defs[id] || {};
      out.push({ id: id, titel: d.titel || id, ampel: ampel, text: text, quelle: d.quelle_kurz || '', evidenz: d.evidenz || '' });
    }

    // 1. Sicherheitshinweis und Warnzeichen
    var sSoll = W.sicherheit && W.sicherheit.standard_hinweis_plan;
    if (!plan.sicherheit || !arr(plan.abbruch).length) punkt('sicherheit_text', 'rot', (!plan.sicherheit ? 'Der Sicherheitshinweis fehlt' : 'Die Warnzeichen zum Aufhören fehlen') + '. Plan neu erstellen.');
    else if (sSoll && plan.sicherheit !== sSoll) punkt('sicherheit_text', 'gelb', 'Der Sicherheitshinweis ist ein älterer Text. Beim nächsten Neu-Erstellen kommt der aktuelle.');
    else punkt('sicherheit_text', 'gruen', 'Sicherheitshinweis und Warnzeichen zum sofortigen Aufhören stehen drin.');

    // 2. Plan zu den aktuellen Angaben (Beschwerden, Art, Level)
    var planB = arr(pk.beschwerden).filter(nichtKeine), neuB = arr(k.beschwerden).filter(nichtKeine).filter(function (b) { return planB.indexOf(b) < 0; });
    var istArten = arr(plan.beschwerde_arten).map(function (a) { return a.id; });
    var artAnders = arr(g.arten).filter(function (a) { return istArten.indexOf(a.id) < 0; });
    var lvAnders = pk.level != null && +pk.level !== lvl;
    if (neuB.length) punkt('beschwerde_aktuell', 'rot', 'Neu seit dem Plan: ' + neuB.map(function (b) { return beschwerdeName(W, b); }).join(', ') + '. Der Plan kennt die Beschwerde nicht: neu erstellen.');
    else if (artAnders.length || lvAnders) punkt('beschwerde_aktuell', 'gelb', 'Seit dem Plan geändert: ' + artAnders.map(function (a) { return a.name; }).concat(lvAnders ? ['Level ' + pk.level + ' → ' + lvl] : []).join(', ') + '. Neu erstellen, damit es wirkt.');
    else punkt('beschwerde_aktuell', 'gruen', 'Der Plan passt zu den aktuellen Angaben' + (planB.length ? ' (Beschwerden, Art, Level).' : ' (keine Beschwerden, Level ' + lvl + ').'));

    // 3+4. Übungen gegen die Regeln des Generators (dieselbe Prüfung wie beim Erstellen und Tauschen)
    var bRot = [], hRot = [], weich = [], eigen = [];
    alle.forEach(function (x) {
      if (!x.ex) { eigen.push(name(x)); return; }
      var gr = uebungErlaubt(x.ex, ctx);
      if (!gr.length) return;
      var s = gr.filter(function (r) { return SICHER_GRUND.test(r); }), hh = gr.filter(function (r) { return HART_GRUND.test(r); });
      var rest = gr.filter(function (r) { return !SICHER_GRUND.test(r) && !HART_GRUND.test(r); });
      if (s.length) bRot.push(name(x) + ' (' + uniq(s).join(', ') + ')');
      if (hh.length) hRot.push(name(x) + ' (' + uniq(hh).join(', ') + ')');
      if (rest.length) weich.push(name(x) + ' (' + uniq(rest).join(', ') + ')');
    });
    if (mitBeschwerden || plan.wiedereinstieg) {
      if (bRot.length) punkt('beschwerde_grenzen', 'rot', 'Zu viel Belastung für die Stelle: ' + kurzListe(bRot) + '. Tauschen oder neu erstellen.');
      else punkt('beschwerde_grenzen', 'gruen', 'Alle Übungen halten die Gelenkgrenze und die Belastungsmerkmale der Beschwerde-Art ein.');
    } else if (bRot.length) punkt('beschwerde_grenzen', 'rot', 'Gelenkgrenze überschritten: ' + kurzListe(bRot) + '.');
    if (hRot.length) punkt('uebungen_erlaubt', 'rot', 'Nicht erlaubt: ' + kurzListe(hRot) + '. Tauschen oder neu erstellen.');
    else if (weich.length || (eigen.length && mitBeschwerden)) punkt('uebungen_erlaubt', 'gelb', [weich.length ? 'Prüfen: ' + kurzListe(weich) + '.' : '', eigen.length && mitBeschwerden ? 'Eigene Übung, nicht auf Gelenke geprüft: ' + kurzListe(eigen) + '.' : ''].filter(Boolean).join(' '));
    else punkt('uebungen_erlaubt', 'gruen', 'Alle Übungen passen zu Level, Geräten, Zielgruppe und Technik.' + (eigen.length ? ' Eigene Übungen: ' + kurzListe(eigen) + '.' : ''));

    // 5. Reserve und Wiederholungen
    var rirL = [], wdhL = [];
    alle.forEach(function (x) {
      if (form(x) || !x.u.rir) return;
      var soll = null;
      if (x.ex) { try { soll = intensitaet(W, kunde, g, x.ex).rir; } catch (e) { soll = null; } }
      var min = Math.max(soll ? soll[0] : 0, g.rirMin || 0, lvl === 1 ? 3 : lvl <= 4 ? 1 : 0);   // A-Lizenz 01.12.2026: Einsteiger ≥ 3 (B13), Versagen erst ab Level 5 (B01)
      if (x.u.rir[0] < min) rirL.push(name(x) + ' RIR ' + x.u.rir[0] + ' statt mind. ' + min);
      if (g.wdh && x.u.einheit !== 'sek' && x.u.wdh && (x.u.wdh[0] < g.wdh[0] || x.u.wdh[1] > g.wdh[1])) wdhL.push(name(x) + ' ' + x.u.wdh.join('–'));
    });
    if (rirL.length || wdhL.length) punkt('intensitaet', 'rot', [rirL.length ? 'Zu nah am Versagen: ' + kurzListe(rirL) + '.' : '', wdhL.length ? 'Wiederholungen außerhalb ' + g.wdh.join('–') + ': ' + kurzListe(wdhL) + '.' : ''].filter(Boolean).join(' '));
    else punkt('intensitaet', 'gruen', 'Reserve nach Regel' + (lvl <= 4 ? ', nie bis zum Versagen' : '') + (g.wdh ? ', Wiederholungen in ' + g.wdh.join('–') : '') + '.');

    // 6. Unter 18
    var ag = alterGrenzen(W, k.alter);
    if (k.alter != null && k.alter < 18) {
      var f18 = [];
      if (ag.max_krafttage != null && kraft.length > ag.max_krafttage) f18.push(kraft.length + ' Krafttage (höchstens ' + ag.max_krafttage + ')');
      var s18 = alle.filter(function (x) { return ag.saetze_max != null && x.u.saetze > ag.saetze_max; }).map(name);
      if (s18.length) f18.push('mehr als ' + ag.saetze_max + ' Sätze: ' + kurzListe(s18));
      if (!(plan.bestleistung_min_wdh > 1)) f18.push('Maximalversuch erlaubt');
      if (plan.ernaehrung && plan.ernaehrung.kalorien && plan.ernaehrung.kalorien.art === 'defizit') f18.push('Kaloriendefizit');
      punkt('unter18', f18.length ? 'rot' : 'gruen', f18.length ? 'Unter 18: ' + f18.join('; ') + '.'
        : 'Höchstens ' + ag.max_krafttage + ' Krafttage und ' + ag.saetze_max + ' Sätze, kein Maximalversuch, kein Kaloriendefizit.');
    }

    // 7. Einsteiger: Gewöhnung zuerst
    if (lvl <= 2 && !plan.wiedereinstieg) {
      var ew = (R.einstiegsphase && R.einstiegsphase.wochen) ? R.einstiegsphase.wochen[0] : 2, wo = arr(plan.wochen), n = 0;
      while (n < wo.length && wo[n].phase === 'einstieg') n++;
      if (n < Math.min(ew, wo.length)) punkt('einsteiger', 'gelb', 'Level ' + lvl + ': ' + (n ? 'nur ' + n + ' Woche(n)' : 'keine') + ' Gewöhnung, die Regel sagt die ersten ' + ew + ' Wochen (Technik, leichtes Gewicht).');
      else punkt('einsteiger', 'gruen', 'Die ersten ' + n + ' Wochen sind Gewöhnung: Technik lernen, leichtes Gewicht, viel Reserve.');
    }

    // 8. Krafttage (30.11.2026: über der Level-Grenze, aber von Devin freigegeben = gelb)
    var maxK = krafttageGrenze(W, ctx), maxL = krafttageGrenze(W, ctx, true);
    if (maxK != null && kraft.length > maxK) punkt('krafttage', 'rot', kraft.length + ' Krafttage, erlaubt sind ' + maxK + ' (Level ' + lvl + (ag.max_krafttage != null ? ', ' + ag.name : '') + '). Übrige Tage leicht machen.');
    else if (maxL != null && kraft.length > maxL) punkt('krafttage', 'gelb', kraft.length + ' Krafttage, das Level sieht höchstens ' + maxL + ' vor. Von dir freigegeben: auf Erholung und Schlaf achten.');
    else punkt('krafttage', 'gruen', kraft.length + ' Krafttage' + (maxK != null ? ', erlaubt bis ' + maxK : '') + (arr(plan.tage).length > kraft.length ? ', dazu ' + (arr(plan.tage).length - kraft.length) + ' leichte(r) Tag(e)' : '') + '.');

    // 9. Sätze pro Übung
    var maxS = satzGrenze(W, ctx);
    if (+k.saetze_max >= 2) maxS = Math.min(maxS, +k.saetze_max);
    var minS = (R.saetze_pro_uebung && R.saetze_pro_uebung.min) || 2;
    var sViel = alle.filter(function (x) { return x.u.saetze > maxS; }).map(function (x) { return name(x) + ' ' + x.u.saetze; });
    var sWenig = alle.filter(function (x) { return !form(x) && x.u.saetze < minS; }).map(function (x) { return name(x) + ' ' + x.u.saetze; });
    if (sViel.length) punkt('saetze_pro_uebung', 'rot', 'Mehr als ' + maxS + ' Sätze: ' + kurzListe(sViel) + '.');
    else if (sWenig.length) punkt('saetze_pro_uebung', 'gelb', 'Weniger als ' + minS + ' Sätze: ' + kurzListe(sWenig) + '.');
    else punkt('saetze_pro_uebung', 'gruen', 'Jede Übung ' + minS + ' bis ' + maxS + ' Sätze.');

    // 10. Volumen pro großem Muskel (gleiche Schwellen wie pruefeQualitaet: deutlich darüber oder unter der Hälfte des Ziels = prüfen; Volumen ist keine Sicherheitsgrenze, darum nie rot)
    var vw = (defs.volumen && defs.volumen.werte) || {}, hochF = vw.gelb_ueber_faktor || 1.5, unterA = vw.gelb_unter_anteil_ziel || 0.5;
    var vol = null; try { vol = wochenVolumen(W, kunde, g); } catch (e) { vol = null; }
    if (vol) {
      var ist = volumenIst(W, plan.tage), vHoch = [], vEtwas = [], vWenig = [];
      arr(CL.muskeln_gross || ['brust', 'lat', 'oberer_ruecken', 'quadrizeps', 'beinbeuger', 'gesaess']).forEach(function (m) {
        var v = ist[m] || 0, t = muskelLesbar(m) + ' ' + fmt(v);
        if (v > vol.bereich[1] * hochF) vHoch.push(t);
        else if (v > vol.bereich[1]) vEtwas.push(t);
        else if (!plan.wiedereinstieg && v < vol.ziel * unterA) vWenig.push(t);
      });
      var bt = ' (Level ' + lvl + ': ' + vol.bereich.join('–') + ' Sätze pro Woche, Ziel ~' + vol.ziel + ')';
      if (vHoch.length || vWenig.length) punkt('volumen', 'gelb', [vHoch.length ? 'Deutlich über dem Bereich: ' + vHoch.join(', ') : '', vWenig.length ? 'Wenig Reiz: ' + vWenig.join(', ') : ''].filter(Boolean).join('. ') + bt + '.');
      else punkt('volumen', 'gruen', 'Große Muskeln im Bereich' + bt + (vEtwas.length ? '; etwas darüber: ' + vEtwas.join(', ') + ' (Hilfsarbeit aus Grundübungen zählt mit)' : '') + (plan.wiedereinstieg ? '; Stelle des Wiedereinstiegs mit Absicht weniger' : '') + '.');
    }

    // 11. Häufigkeit pro Muskel
    var emp = (R.frequenz_pro_muskel && R.frequenz_pro_muskel.empfehlung) || 2;
    if (!plan.wiedereinstieg) {
      if (kraft.length < emp) punkt('frequenz', 'gelb', 'Nur ' + kraft.length + ' Krafttag: jeder Muskel 1× pro Woche. Empfehlung ' + emp + '×, damit sich die Sätze verteilen.');
      else {
        var selten = arr(CL.frequenz_gruppen).filter(function (gr) { return muskelTage(W, plan, gr.muskeln) < emp; })
          .map(function (gr) { return gr.name + ' ' + muskelTage(W, plan, gr.muskeln) + '×'; });
        if (selten.length) punkt('frequenz', 'gelb', 'Seltener als ' + emp + '× pro Woche: ' + selten.join(', ') + '. Bei gleichem Volumen okay, aber pro Einheit wird es schnell zu viel.');
        else punkt('frequenz', 'gruen', 'Jede große Muskelgruppe mindestens ' + emp + '× pro Woche.');
      }
    }

    // 12. Sätze pro Muskel und Einheit (nur Hauptmuskel, wie der Generator an Bausteintagen)
    var capT = R.volumen_regeln && R.volumen_regeln.max_saetze_pro_muskel_pro_einheit, cap = capT && capT[String(lvl)];
    if (cap > 0) {
      var eViel = [];
      kraft.forEach(function (t) {
        var su = {};
        arr(t.uebungen).forEach(function (u) { var ex = W.index[u.id]; if (ex && bewegungsform(W, ex)) return; muskelnVonU(W, u).forEach(function (m) { su[m] = (su[m] || 0) + (+u.saetze || 0); }); });
        Object.keys(su).forEach(function (m) { if (su[m] > cap) eViel.push(t.name + ': ' + muskelLesbar(m) + ' ' + su[m]); });
      });
      if (eViel.length) punkt('saetze_pro_einheit', 'gelb', 'Mehr als ' + cap + ' Sätze je Muskel in einer Einheit: ' + kurzListe(eViel) + '. Lieber auf mehr Tage verteilen.');
      else punkt('saetze_pro_einheit', 'gruen', 'Pro Einheit höchstens ' + cap + ' Sätze je Muskel.');
    }

    // 13. Drücken und Ziehen
    var zd = zugDruck(W, plan), zw = (defs.druecken_ziehen && defs.druecken_ziehen.werte) || {}, anteil = zw.gelb_ziehen_unter_anteil_druecken || 0.8;
    var zArt = arr(g.ziehenMind).map(function (x) { return x.name; });
    if (zd.ziehen + zd.druecken > 0) {
      var zt = ' (' + zd.ziehen + ' Sätze Ziehen, ' + zd.druecken + ' Drücken pro Woche)';
      if (zArt.length && zd.ziehen < zd.druecken) punkt('druecken_ziehen', 'rot', zArt.join(', ') + ': mehr Ziehen als Drücken ist zugesagt, der Plan hat weniger' + zt + '.');
      else if (!zArt.length && zd.ziehen < zd.druecken * anteil) punkt('druecken_ziehen', 'gelb', 'Deutlich mehr Drücken als Ziehen' + zt + '. Für die Schultern eher ausgleichen.');
      else punkt('druecken_ziehen', 'gruen', (zArt.length ? 'Mindestens so viel Ziehen wie Drücken, wie für ' + zArt.join(', ') + ' zugesagt' : 'Ziehen und Drücken im Gleichgewicht') + zt + '.');
    }

    // 14. Beschwerde-Art im Plan: Hinweise, Arzt, Vorsicht-Sätze, Zusagen (plan_regeln)
    var artDaten = function (id) { return arr(W.beschwerden_arten && W.beschwerden_arten.arten).filter(function (a) { return a.id === id; })[0]; };
    if (arr(g.arten).length) {
      var fehlt = [], geht = [];
      g.arten.forEach(function (ga) {
        var a = artDaten(ga.id); if (!a) return;
        var hf = arr(a.hinweise).filter(function (t) { return arr(plan.hinweise).indexOf(t) < 0; }).length;
        if (hf) fehlt.push(a.name + ': ' + hf + ' Hinweis(e)');
        if (a.arzt && arr(plan.arzt_wenn).indexOf(a.name + ': ' + a.arzt) < 0) fehlt.push(a.name + ': Arzt-Hinweis');
        Object.keys(a.hinweis_merkmale || {}).forEach(function (m) {
          var satz = a.hinweis_merkmale[m];
          var ohne = alle.filter(function (x) { return x.ex && ((x.ex.merkmale || {})[m] || 0) >= 1 && arr(x.u.vorsicht).indexOf(satz) < 0; }).map(name);
          if (ohne.length) fehlt.push('Vorsicht-Satz bei ' + kurzListe(ohne, 2));
        });
        var pr = a.plan_regeln || {};
        if (pr.uebung_je_tag) {
          var oT = tageOhneUebung(W, plan, pr.uebung_je_tag.tage_mit_muster, pr.uebung_je_tag.uebungen).map(function (t) { return t.name; });
          if (oT.length) fehlt.push((pr.uebung_je_tag.warum || 'Pflichtübung') + ' Fehlt: ' + kurzListe(oT));
        }
        if (pr.muskel_min_tage) {
          var mt = pr.muskel_min_tage, da = muskelTage(W, plan, [mt.muskel]);
          if (da < mt.tage) (kraft.length < mt.tage ? geht : fehlt).push(muskelLesbar(mt.muskel) + ' an ' + da + ' statt ' + mt.tage + ' Tagen' + (kraft.length < mt.tage ? ' (nur ' + kraft.length + ' Krafttage)' : ''));
        }
      });
      var namen = g.arten.map(function (a) { return a.name; }).join(', ');
      if (fehlt.length || geht.length) punkt('beschwerde_regeln', 'gelb', 'Fehlt: ' + fehlt.concat(geht).join('; ') + '.');
      else punkt('beschwerde_regeln', 'gruen', namen + ': Hinweise, Arzt-Hinweis und Zusagen stehen im Plan.');
    }

    // 15. Aufwärmen
    var weV = plan.wiedereinstieg && plan.wiedereinstieg.stufe !== 'aufbau';
    var ohneA = kraft.filter(function (t) { return !t.aufwaermen; }).map(function (t) { return t.name; });
    if (weV) punkt('aufwaermen', 'gruen', 'Wiedereinstieg: Aufwärmen nur nach Vorgabe von Arzt oder Physio, darum mit Absicht nicht im Plan.');
    else if (ohneA.length) punkt('aufwaermen', 'gelb', 'Ohne Aufwärmen: ' + kurzListe(ohneA) + '.');
    else if (!(plan.aufwaermsaetze && plan.aufwaermsaetze.regel)) punkt('aufwaermen', 'gelb', 'Die Regel für Aufwärmsätze fehlt.');
    else punkt('aufwaermen', 'gruen', 'Jeder Krafttag mit Aufwärmen, dazu Aufwärmsätze vor der ersten Grundübung.');

    // 16. Übungen pro Einheit
    var ue = R.uebungen_pro_einheit || {}, uMin = ue.min || 4, uMax = ue.max || 8;
    var uZahl = function (t) { return arr(t.uebungen).filter(function (u) { return !(plan.vorlage_plan && vorlageForm(W, u)); }).length; };   // Plan-Vorlage: Dehnblock, Mobilität und Cardio zählen nicht mit
    var uWenig = kraft.filter(function (t) { return !plan.wiedereinstieg && uZahl(t) < uMin; }).map(function (t) { return t.name + ' ' + uZahl(t); });
    var uViel = kraft.filter(function (t) { return uZahl(t) > uMax; }).map(function (t) { return t.name + ' ' + uZahl(t); });
    if (uWenig.length || uViel.length) punkt('uebungen_pro_tag', 'gelb', [uWenig.length ? 'Weniger als ' + uMin + ' Übungen: ' + kurzListe(uWenig) + '.' : '', uViel.length ? 'Mehr als ' + uMax + ' Übungen: ' + kurzListe(uViel) + '.' : ''].filter(Boolean).join(' '));
    else punkt('uebungen_pro_tag', 'gruen', 'Jeder Krafttag ' + (plan.wiedereinstieg ? 'höchstens ' + uMax : uMin + ' bis ' + uMax) + ' Übungen.');

    // 17. Reihenfolge: Mehrgelenk vor Eingelenk, Rumpf nicht vor Kniebeuge oder Kreuzheben
    var rf = [];
    kraft.forEach(function (t) {
      var l = arr(t.uebungen).map(function (u) { return { u: u, ex: W.index[u.id] }; });
      var beine = [], rumpf = [], grund = [];
      l.forEach(function (x, i) {
        var m = (x.ex || {}).muster || '';
        if (x.ex && x.ex.rolle === 'grund' && /^(kniedominant|hueftdominant)$/.test(m)) beine.push(i);
        if (x.ex && x.ex.rolle === 'grund') grund.push(i);
        if (/^rumpf/.test(m)) rumpf.push(i);
      });
      if (rumpf.length && beine.length && rumpf[0] < beine[beine.length - 1]) rf.push(t.name + ': Rumpf vor ' + l[beine[beine.length - 1]].ex.name);
      var e0 = l[0];
      if (e0 && e0.ex && /^isolation/.test(e0.ex.muster) && grund.length && !/^Schwerpunkt/.test(e0.u.notiz || '') && !vorlageFest(e0.u)) rf.push(t.name + ': beginnt mit ' + e0.ex.name);
    });
    if (rf.length) punkt('reihenfolge', 'gelb', kurzListe(rf) + '. Mehrgelenkige Übungen zuerst, Rumpf ans Ende.');
    else punkt('reihenfolge', 'gruen', 'Mehrgelenkige Übungen zuerst, Rumpf am Ende.');

    // 18. Progression und Entlastung
    var modelle = arr(R.progression && R.progression.modelle), mod = plan.progression && modelle.filter(function (m) { return m.name === plan.progression.name; })[0];
    var wo2 = arr(plan.wochen), deload = wo2.some(function (w) { return w.phase === 'deload'; });
    var jung = k.alter != null && k.alter < 18;
    if (!plan.progression) punkt('progression', 'gelb', 'Keine Steigerungsregel im Plan.');
    else if (jung && mod && !imLevel(mod.fuer_level, 1) && !imLevel(mod.fuer_level, 2)) punkt('progression', 'rot', 'Unter 18 nur kleine Schritte wie Level 1–2, nicht „' + plan.progression.name + '“.');
    else if (mod && !imLevel(mod.fuer_level, lvl)) punkt('progression', 'gelb', '„' + plan.progression.name + '“ ist nicht für Level ' + lvl + ' gedacht.');
    else if (wo2.length >= 5 && !deload && !plan.wiedereinstieg) punkt('progression', 'gelb', wo2.length + ' Wochen ohne Entlastungswoche am Ende.');
    else punkt('progression', 'gruen', plan.progression.name + ': immer nur eine Stellschraube, kleinste Sprünge' + (deload ? ', am Ende eine Entlastungswoche' : '') + '.'
      + (R.progression && R.progression.app_vorschlag && R.progression.app_vorschlag.agent_text ? ' ' + R.progression.app_vorschlag.agent_text : ''));   // Steigerungs-Vorschlag (11.12.2026)

    // 19. Hinweise für den Kunden (Beschwerden, Zielgruppen, Alter; die Hinweise der Beschwerde-Art prüft Punkt 14)
    var artTexte = {};
    arr(g.arten).forEach(function (ga) { arr((artDaten(ga.id) || {}).hinweise).forEach(function (t) { artTexte[t] = true; }); });
    var hSoll = uniq(arr(g.hinweise)).filter(function (t) { return !artTexte[t] && !/^Stufe /.test(t); });
    var hFehlt = hSoll.filter(function (t) { return arr(plan.hinweise).indexOf(t) < 0; });
    var aSoll = alterHinweise(W, k.alter).length, aFehlt = aSoll && !arr(plan.alter_hinweise).length;
    if (hFehlt.length || aFehlt) punkt('hinweise', 'gelb', [hFehlt.length ? hFehlt.length + ' Hinweis(e) aus Beschwerden oder Zielgruppe fehlen, z. B. „' + String(hFehlt[0]).slice(0, 70) + (String(hFehlt[0]).length > 70 ? '…' : '') + '“.' : '', aFehlt ? 'Die Alters-Hinweise fehlen.' : ''].filter(Boolean).join(' '));
    else if (hSoll.length || aSoll) punkt('hinweise', 'gruen', 'Alle Hinweise für den Kunden stehen drin (' + [hSoll.length ? hSoll.length + ' aus Beschwerden/Zielgruppe' : '', aSoll ? 'Alter' : ''].filter(Boolean).join(', ') + ').');

    var zahl = { gruen: 0, gelb: 0, rot: 0 }, schlimmst = 'gruen';
    out.forEach(function (p) { zahl[p.ampel]++; if (AMPEL_RANG[p.ampel] > AMPEL_RANG[schlimmst]) schlimmst = p.ampel; });
    return { ampel: schlimmst, punkte: out, zahl: zahl };
  }

  /* ---------- 7c. Plan verbessern (seit 18.11.2026) ----------
   * Devin: „Ich will, dass er die prüft, den jetzigen und dann verändert, was passend gemacht werden soll, damit er sein optimales Ziel erreicht, was er eingegeben hat.“
   * Erst prüfen (planPruefen, A-Lizenz-Checkliste), dann nur das ändern, was gelb oder rot ist und sich sicher reparieren lässt. Grenzen gelten immer:
   * Sätze pro Übung, Sätze je Muskel und Einheit, Übungen pro Einheit, Minuten pro Einheit (Angabe des Kunden), Altersgrenzen, nur erlaubte Übungen
   * (uebungErlaubt, wie beim Erstellen und Tauschen), gleicher Tagestyp = gleiche Übungen und Sätze. Leichte Tage, Reha/Dehnen/Cardio und die Stelle
   * beim Wiedereinstieg bekommen nie mehr Volumen. Jede Änderung wird nachgeprüft: Wird dadurch ein Punkt schlechter, wird sie zurückgenommen.
   * Was nur ein neuer Plan lösen kann (neue Beschwerde, anderes Level, zu viele Krafttage), steht in neu_erstellen; was offen bleibt, in bleibt.
   * Ergebnis: { plan, aenderungen: [Text], vorher, nachher, neu_erstellen: [Text], bleibt: [Text] }. Der übergebene Plan bleibt unverändert. */
  var NUR_SATZ = '\u0000';
  function planVerbessern(W, kundeIn, planIn, optionen) {
    optionen = optionen || {};
    var vorher = planPruefen(W, kundeIn, planIn);
    if (!planIn || planIn.status === 'stopp' || planIn.status === 'fehler' || !arr(planIn.tage).length) return { plan: planIn, aenderungen: [], vorher: vorher, nachher: vorher, neu_erstellen: [], bleibt: [] };
    var plan = JSON.parse(JSON.stringify(planIn)), pk = plan.kunde || {};
    var k = JSON.parse(JSON.stringify(kundeIn || pk));
    k.tage = +k.tage || +k.tage_pro_woche || +pk.tage || arr(plan.tage).length;
    if (k.level == null || k.level === '') k.level = pk.level;
    if (k.alter == null || k.alter === '') k.alter = pk.alter;
    k.alter = k.alter != null && k.alter !== '' ? +k.alter : null;
    ['ziel', 'ort'].forEach(function (f) { if (!k[f]) k[f] = pk[f]; });
    if (!k.beschwerden) k.beschwerden = arr(pk.beschwerden);
    var ctx = kontext(W, k), g = ctx.grenzen, lvl = ctx.level, R = W.regeln || {}, CL = W.plan_checkliste || {}, defs = {};
    arr(CL.punkte).forEach(function (d) { defs[d.id] = d; });
    var minuten = +k.minuten_pro_einheit || +k.minuten || +pk.minuten || 60;
    var maxS = satzGrenze(W, ctx); if (+k.saetze_max >= 2) maxS = Math.min(maxS, +k.saetze_max);
    var minS = (R.saetze_pro_uebung && R.saetze_pro_uebung.min) || 2;
    var capT = R.volumen_regeln && R.volumen_regeln.max_saetze_pro_muskel_pro_einheit, cap = (capT && capT[String(lvl)]) || 99;
    var uMax = (R.uebungen_pro_einheit && R.uebungen_pro_einheit.max) || 8;
    var log = [], neuErstellen = [], getauscht = {}, vorlageWert;
    function vorlage() {   // derselbe Kunde frisch gebaut, ohne Verbessern: Quelle für Texte, Wochen und Steigerung
      if (vorlageWert !== undefined) return vorlageWert;
      if (optionen.vorlage) return (vorlageWert = optionen.vorlage);
      try { var v = erstellePlan(W, k, { ohneVerbessern: true }); vorlageWert = v && v.status !== 'stopp' && arr(v.tage).length ? v : null; } catch (e) { vorlageWert = null; }
      return vorlageWert;
    }
    var exVon = function (u) { return u && !u.eigen ? W.index[u.id] || null : null; };
    var istForm = function (u) { var ex = exVon(u); return !!(ex && bewegungsform(W, ex)); };
    var prim = function (u) { var ex = exVon(u); return ex ? arr(ex.muskel_primaer) : arr(u && u.muskeln); };
    var muster = function (u) { return (exVon(u) || {}).muster || ''; };
    var nameU = function (u) { var ex = exVon(u); return ex ? ex.name : (u.name || u.id || 'Übung'); };
    var istKraft = function (t) { return !t.leicht && t.typ !== LEICHTER_TAG; };
    var kraft = function () { return kraftTageVon(plan); };
    var gleiche = function (t) { return istKraft(t) ? kraft().filter(function (x) { return x.typ === t.typ; }) : [t]; };   // gleicher Tagestyp = gleiche Übungen und Sätze
    var gruppe = function (t, id) { var o = []; gleiche(t).forEach(function (x) { arr(x.uebungen).forEach(function (u) { if (u.id === id) o.push({ t: x, u: u }); }); }); return o; };
    var finde = function (t, id) { return arr(t.uebungen).filter(function (u) { return u.id === id; })[0]; };
    var tagNamen = function (t) { return uniq(gleiche(t).map(function (x) { return x.name; })).join(' und '); };
    var proMuskel = function (t, m) { return arr(t.uebungen).reduce(function (s, u) { return s + (!istForm(u) && prim(u).indexOf(m) >= 0 ? +u.saetze || 0 : 0); }, 0); };
    // Neue Übungen nur an passende Tage: Beine an Tage mit Beinarbeit, Oberkörper an Tage mit Oberkörper (bei Ganzkörper passt jeder Tag)
    var UNTEN = ['quadrizeps', 'beinbeuger', 'gesaess', 'adduktoren', 'abduktoren', 'waden'], RUMPF = ['bauch', 'seitlicher_rumpf', 'unterer_ruecken', 'nacken'];
    var region = function (m) { return UNTEN.indexOf(m) >= 0 ? 'unten' : RUMPF.indexOf(m) >= 0 ? 'rumpf' : 'oben'; };
    var tagPasst = function (t, reg) { return arr(t.uebungen).some(function (u) { return !istForm(u) && prim(u).some(function (m) { return region(m) === reg; }); }); };
    var passendeTage = function (reg) { var p = kraft().filter(function (t) { return tagPasst(t, reg); }); return p.length ? p : kraft(); };
    var schonen = function (u) {   // Wiedereinstieg: die betroffene Stelle bekommt nie mehr
      if (!g.we) return false;
      var ex = exVon(u); if (!ex) return true;
      return arr(g.we.regionen).some(function (r) { return arr(r.gelenke).some(function (gg) { return ((ex.gelenkbelastung || {})[gg] || 0) > 0; }) || arr(ex.muskel_primaer).some(function (m) { return arr(r.muskeln_gesperrt).indexOf(m) >= 0; }); });
    };
    // Wiedereinstieg: nie mehr Volumen (eigene Wochengrenzen der Stufe), nur Texte, Sicherheit und Kürzen
    var mehrErlaubt = !g.we && !plan.wiedereinstieg;
    // Passt ein Satz mehr bei dieser Übung an allen Tagen desselben Typs? (Satzgrenze, Sätze je Muskel und Einheit, Minuten)
    function plusGeht(t, u) {
      if (!mehrErlaubt || !u || u.eigen || istForm(u) || schonen(u) || !istKraft(t)) return false;
      return gruppe(t, u.id).every(function (x) {
        if ((+x.u.saetze || 0) + 1 > maxS) return false;
        if (prim(x.u).some(function (m) { return proMuskel(x.t, m) + 1 > cap; })) return false;
        x.u.saetze = (+x.u.saetze || 0) + 1; var d = tagDauer(W, x.t); x.u.saetze--;
        return d <= minuten;
      });
    }
    function saetzeAendern(t, id, um) { gruppe(t, id).forEach(function (x) { x.u.saetze = (+x.u.saetze || 0) + um; }); return NUR_SATZ; }
    // Neue Übung an allen Tagen desselben Typs, vor dem Rumpf, nur wenn Platz, Zeit und Sätze je Muskel reichen
    var vpPlan = !!plan.vorlage_plan;   // Plan-Vorlage: Dehnblock, Mobilität und Cardio zählen nicht als Übung und bleiben am Ende
    var uZahl = function (t) { return arr(t.uebungen).filter(function (u) { return !(vpPlan && istForm(u)); }).length; };
    function uebungDazu(t, ex, saetze) {
      if (!mehrErlaubt) return false;
      var ziel = gleiche(t);
      if (!ziel.every(function (x) { return uZahl(x) < uMax && !finde(x, ex.id); })) return false;
      ziel.forEach(function (x) {
        var nu = planUebung(W, ctx, { id: ex.id, saetze: saetze }); delete nu.hinweis;
        var r = -1; arr(x.uebungen).forEach(function (u, i) { if (r < 0 && (/^rumpf/.test(muster(u)) || (vpPlan && (u.vorlage_teil === 'dehnen' || u.vorlage_teil === 'cardio')))) r = i; });
        if (r < 0) x.uebungen.push(nu); else x.uebungen.splice(r, 0, nu);
      });
      return ziel.every(function (x) { return tagDauer(W, x) <= minuten && arr(ex.muskel_primaer).every(function (m) { return proMuskel(x, m) <= cap; }); }) ? NUR_SATZ : false;
    }
    var ampelVon = function (erg) { var o = {}; arr(erg.punkte).forEach(function (p) { o[p.id] = AMPEL_RANG[p.ampel]; }); return o; };
    var rang = function (erg) { return (erg.zahl.rot || 0) * 100 + (erg.zahl.gelb || 0); };
    var stand = vorher;
    // Eine Änderung ausprobieren: Wird kein Punkt schlechter, bleibt sie, sonst zurück auf den Stand davor
    function versuche(tun) {
      var sicherung = JSON.stringify(plan), getSicherung = JSON.stringify(getauscht), va = ampelVon(stand), text;
      try { text = tun(); } catch (e) { text = false; }
      if (!text) { plan = JSON.parse(sicherung); getauscht = JSON.parse(getSicherung); return false; }
      planNachrechnen(W, plan);
      var nach = planPruefen(W, k, plan), na = ampelVon(nach);
      if (Object.keys(na).some(function (id) { return va[id] != null && na[id] > va[id]; }) || Object.keys(va).some(function (id) { return na[id] == null && va[id] === 0; }) || rang(nach) > rang(stand)) {
        plan = JSON.parse(sicherung); getauscht = JSON.parse(getSicherung); return false;
      }
      stand = nach;
      if (text !== NUR_SATZ) log.push(text);
      return true;
    }
    var offen = function (id) { var p = arr(stand.punkte).filter(function (x) { return x.id === id; })[0]; return p && p.ampel !== 'gruen' ? p : null; };
    var tagIndex = function (t) { return plan.tage.indexOf(t); };

    // 1. Was nur ein neuer Plan lösen kann: nur sagen
    ['beschwerde_aktuell', 'krafttage'].forEach(function (id) { var p = offen(id); if (p) neuErstellen.push(p.text); });

    // 2. Nicht erlaubte Übungen tauschen (derselbe Weg wie „Tauschen“), sonst streichen
    var nichtReparierbar = {};
    for (var s2 = 0; s2 < 40 && (offen('uebungen_erlaubt') || offen('beschwerde_grenzen')); s2++) {
      var fall = null;
      arr(plan.tage).some(function (t, ti) { return arr(t.uebungen).some(function (u) {
        var ex = exVon(u); if (!ex || nichtReparierbar[ti + '|' + u.id]) return false;
        var gr = uebungErlaubt(ex, ctx).filter(function (r) { return SICHER_GRUND.test(r) || HART_GRUND.test(r); });
        if (gr.length) fall = { ti: ti, id: u.id, ex: ex, grund: uniq(gr).join(', ') };
        return !!fall;
      }); });
      if (!fall) break;
      var getan = versuche(function () {
        var t = plan.tage[fall.ti], imTag = {}; arr(t.uebungen).forEach(function (u) { imTag[u.id] = true; });
        var alt = alternativen(W, ctx, fall.ex).filter(function (e) { return !imTag[e.id]; })[0];
        var betroffen = gleiche(t);
        if (!alt) {
          betroffen.forEach(function (x) { x.uebungen = arr(x.uebungen).filter(function (u) { return u.id !== fall.id; }); });
          return tagNamen(t) + ': ' + fall.ex.name + ' gestrichen (' + fall.grund + '), keine erlaubte Ersatzübung.';
        }
        betroffen.forEach(function (x) { arr(x.uebungen).forEach(function (u, i) {
          if (u.id !== fall.id) return;
          var nu = planUebung(W, ctx, { id: alt.id, saetze: u.saetze, notiz: u.notiz }); delete nu.hinweis; x.uebungen[i] = nu;
        }); });
        getauscht[fall.id] = true; getauscht[alt.id] = true;
        return tagNamen(t) + ': ' + fall.ex.name + ' → ' + alt.name + ' getauscht (' + fall.grund + ').';
      });
      if (!getan) nichtReparierbar[fall.ti + '|' + fall.id] = true;
    }

    // 3. Reserve und Wiederholungen nach Regel
    if (offen('intensitaet')) versuche(function () {
      var n = [];
      arr(plan.tage).forEach(function (t) { arr(t.uebungen).forEach(function (u) {
        var ex = exVon(u); if (istForm(u) || !u.rir) return;
        var soll = null; if (ex) { try { soll = intensitaet(W, ctx.kunde, g, ex).rir; } catch (e) { soll = null; } }
        var min = Math.max(soll ? soll[0] : 0, g.rirMin || 0, lvl === 1 ? 3 : lvl <= 4 ? 1 : 0), geaendert = false;   // A-Lizenz 01.12.2026 (B13, B01)
        if (u.rir[0] < min) { u.rir = [min, Math.max(min, u.rir[1])]; geaendert = true; }
        if (g.wdh && u.einheit !== 'sek' && u.wdh && (u.wdh[0] < g.wdh[0] || u.wdh[1] > g.wdh[1])) {
          var lo = Math.max(u.wdh[0], g.wdh[0]), hi = Math.min(u.wdh[1], g.wdh[1]); u.wdh = lo <= hi ? [lo, hi] : g.wdh.slice(); geaendert = true;
        }
        if (geaendert) n.push(nameU(u));
      }); });
      return n.length ? 'Reserve und Wiederholungen nach Regel (nie zu nah am Versagen): ' + kurzListe(n) + '.' : '';
    });

    // 4. Sätze pro Übung in die Grenzen
    if (offen('saetze_pro_uebung')) versuche(function () {
      var n = [];
      arr(plan.tage).forEach(function (t) { arr(t.uebungen).forEach(function (u) {
        if (istForm(u)) return;
        var s = +u.saetze || 0, z = clamp(s, minS, maxS);
        if (z !== s) { u.saetze = z; n.push(nameU(u)); }
      }); });
      return n.length ? NUR_SATZ : '';   // steht in der Liste der Sätze („7 → 4 Sätze“), nur einmal
    });

    // 5. Unter 18: kein Maximalversuch, kein Kaloriendefizit
    if (offen('unter18') && vorlage()) versuche(function () {
      var t = [];
      if (!(plan.bestleistung_min_wdh > 1) && vorlage().bestleistung_min_wdh > 1) { plan.bestleistung_min_wdh = vorlage().bestleistung_min_wdh; t.push('kein Maximalversuch'); }
      if (plan.ernaehrung && plan.ernaehrung.kalorien && plan.ernaehrung.kalorien.art === 'defizit' && vorlage().ernaehrung) { plan.ernaehrung = JSON.parse(JSON.stringify(vorlage().ernaehrung)); t.push('kein Kaloriendefizit'); }
      return t.length ? 'Unter 18: ' + t.join(', ') + '.' : '';
    });

    // 6. Texte nach dem aktuellen Stand: Sicherheit, Wochen, Steigerung, Aufwärmen, Hinweise
    if (offen('sicherheit_text') && vorlage()) versuche(function () {
      plan.sicherheit = vorlage().sicherheit; plan.abbruch = arr(vorlage().abbruch).slice();
      return 'Sicherheitshinweis und Warnzeichen zum Aufhören auf den aktuellen Stand gebracht.';
    });
    if ((offen('einsteiger') || offen('progression')) && vorlage()) versuche(function () {
      var t = [];
      if (offen('einsteiger')) t.push('Gewöhnungswochen am Anfang');
      if (offen('progression')) t.push(plan.progression ? 'Steigerung und Entlastungswoche nach Level ' + lvl : 'Steigerungsregel');
      plan.wochen = JSON.parse(JSON.stringify(arr(vorlage().wochen)));
      if (vorlage().progression) plan.progression = JSON.parse(JSON.stringify(vorlage().progression));
      if (vorlage().deload) plan.deload = JSON.parse(JSON.stringify(vorlage().deload));
      return t.join(' und ') + ' nach Regel ergänzt.';
    });
    if (offen('aufwaermen')) versuche(function () {
      var n = [];
      kraft().forEach(function (t) { if (!t.aufwaermen) { var a = aufwaermenFuer(W, k, t.typ); if (a) { t.aufwaermen = a; n.push(t.name); } } });
      if (!(plan.aufwaermsaetze && plan.aufwaermsaetze.regel)) {
        var aw = (vorlage() && vorlage().aufwaermsaetze) || (W.aufwaermen_cardio && W.aufwaermen_cardio.aufwaermen && W.aufwaermen_cardio.aufwaermen.aufwaermsaetze);
        if (aw) { plan.aufwaermsaetze = JSON.parse(JSON.stringify(aw)); n.push('Aufwärmsätze vor der ersten Grundübung'); }
      }
      return n.length ? 'Aufwärmen ergänzt: ' + kurzListe(n) + '.' : '';
    });
    if ((offen('hinweise') || offen('beschwerde_regeln')) && vorlage()) versuche(function () {
      var vor = arr(plan.hinweise).length + arr(plan.arzt_wenn).length, vs = 0;
      plan.hinweise = uniq(arr(plan.hinweise).concat(arr(vorlage().hinweise)));
      plan.arzt_wenn = uniq(arr(plan.arzt_wenn).concat(arr(vorlage().arzt_wenn)));
      if (!arr(plan.alter_hinweise).length && arr(vorlage().alter_hinweise).length) plan.alter_hinweise = vorlage().alter_hinweise.slice();
      arr(plan.tage).forEach(function (t) { arr(t.uebungen).forEach(function (u) {
        var ex = exVon(u); if (!ex) return;
        var neu = uniq(arr(u.vorsicht).concat(vorsichtFuer(ex, g)));
        if (neu.length > arr(u.vorsicht).length) { u.vorsicht = neu; vs++; }
      }); });
      var n = arr(plan.hinweise).length + arr(plan.arzt_wenn).length - vor;
      return n || vs ? 'Hinweise ergänzt' + (n ? ': ' + n + ' für den Kunden' : '') + (vs ? (n ? ', ' : ': ') + 'Vorsicht-Sätze bei ' + vs + ' Übung(en)' : '') + '.' : '';
    });
    // Pflichtübung je Tag einer Beschwerde-Art (plan_regeln.uebung_je_tag)
    if (offen('beschwerde_regeln')) arr(g.arten).forEach(function (ga) {
      var a = arr(W.beschwerden_arten && W.beschwerden_arten.arten).filter(function (x) { return x.id === ga.id; })[0], pr = a && a.plan_regeln;
      if (!pr || !pr.uebung_je_tag) return;
      tageOhneUebung(W, plan, pr.uebung_je_tag.tage_mit_muster, pr.uebung_je_tag.uebungen).map(tagIndex).forEach(function (ti) {
        versuche(function () {
          var t = plan.tage[ti]; if (!t || tageOhneUebung(W, plan, pr.uebung_je_tag.tage_mit_muster, pr.uebung_je_tag.uebungen).indexOf(t) < 0) return false;
          var ex = arr(pr.uebung_je_tag.uebungen).map(function (id) { return W.index[id]; }).filter(function (e) { return e && !uebungErlaubt(e, ctx).length && !finde(t, e.id); })[0];
          if (!ex || !uebungDazu(t, ex, minS)) return false;
          return tagNamen(t) + ': ' + ex.name + ' dazu (' + (pr.uebung_je_tag.warum || a.name) + ').';
        });
      });
    });

    // 7. Höchstens so viele Sätze je Muskel und Einheit, wie die Regel erlaubt
    for (var s7 = 0; s7 < 60 && offen('saetze_pro_einheit'); s7++) {
      var f7 = null;
      kraft().some(function (t) {
        var su = {}; arr(t.uebungen).forEach(function (u) { if (!istForm(u)) prim(u).forEach(function (m) { su[m] = (su[m] || 0) + (+u.saetze || 0); }); });
        var m = Object.keys(su).filter(function (x) { return su[x] > cap; })[0];
        if (!m) return false;
        var kand = arr(t.uebungen).filter(function (u) { return !istForm(u) && prim(u).indexOf(m) >= 0 && u.saetze > minS; })
          .sort(function (a, b) { return b.saetze - a.saetze || ((exVon(a) || {}).rolle === 'grund') - ((exVon(b) || {}).rolle === 'grund'); })[0];
        if (kand) f7 = { ti: tagIndex(t), id: kand.id };
        return true;
      });
      if (!f7 || !versuche(function () { return saetzeAendern(plan.tage[f7.ti], f7.id, -1); })) break;
    }

    // 8. Höchstens so viele Übungen pro Einheit, wie die Regel erlaubt (zuerst Ergänzungen ohne Schwerpunkt)
    for (var s8 = 0; s8 < 20 && offen('uebungen_pro_tag'); s8++) {
      var t8 = kraft().filter(function (t) { return uZahl(t) > uMax; })[0];
      if (!t8) break;
      var raus8 = arr(t8.uebungen).filter(function (u) { return (exVon(u) || {}).rolle !== 'grund' && !/^Schwerpunkt/.test(u.notiz || '') && !u.vorlage_teil && !(vpPlan && istForm(u)); }).pop();
      if (!raus8 || !versuche(function () { var t = plan.tage[tagIndex(t8)] || t8; gleiche(t).forEach(function (x) { x.uebungen = arr(x.uebungen).filter(function (u) { return u.id !== raus8.id; }); }); return NUR_SATZ; })) break;
    }

    // 9. Ziehen und Drücken ausgleichen: erst ein Satz mehr Ziehen, dann eine Zugübung dazu, zuletzt ein Satz weniger Drücken
    var zArt = arr(g.ziehenMind).length > 0, anteil = ((defs.druecken_ziehen && defs.druecken_ziehen.werte) || {}).gelb_ziehen_unter_anteil_druecken || 0.8;
    var zdOk = function () { var zd = zugDruck(W, plan); return zd.ziehen + zd.druecken === 0 || (zArt ? zd.ziehen >= zd.druecken : zd.ziehen >= zd.druecken * anteil); };
    for (var s9 = 0; s9 < 40 && offen('druecken_ziehen') && !zdOk(); s9++) {
      var getan9 = false, zk = [];
      kraft().forEach(function (t) { arr(t.uebungen).forEach(function (u) { if (/_ziehen$/.test(muster(u)) && plusGeht(t, u)) zk.push({ ti: tagIndex(t), id: u.id, s: +u.saetze, grund: (exVon(u) || {}).rolle === 'grund' ? 1 : 0 }); }); });
      zk.sort(function (a, b) { return a.s - b.s || b.grund - a.grund; });
      for (var z9 = 0; z9 < zk.length && !getan9; z9++) getan9 = versuche(function () { return saetzeAendern(plan.tage[zk[z9].ti], zk[z9].id, 1); });
      if (getan9) continue;
      var tage9 = passendeTage('oben').slice().sort(function (a, b) { return arr(a.uebungen).length - arr(b.uebungen).length; });
      for (var t9 = 0; t9 < tage9.length && !getan9; t9++) ['horizontal_ziehen', 'vertikal_ziehen'].forEach(function (m) {
        if (getan9 || (g.musterMeiden || {})[m]) return;
        var ti = tagIndex(tage9[t9]), imTag = {}; arr(tage9[t9].uebungen).forEach(function (u) { imTag[u.id] = true; });
        var ex = waehleUebung(W, ctx, { muster: m, index: 50 }, imTag);
        if (ex) getan9 = versuche(function () { return uebungDazu(plan.tage[ti], ex, minS); });
      });
      if (getan9) continue;
      var dk = [];
      kraft().forEach(function (t) { arr(t.uebungen).forEach(function (u) { if (/_druecken$/.test(muster(u)) && u.saetze > minS && !istForm(u)) dk.push({ ti: tagIndex(t), id: u.id, s: +u.saetze, grund: (exVon(u) || {}).rolle === 'grund' ? 1 : 0 }); }); });
      dk.sort(function (a, b) { return b.s - a.s || a.grund - b.grund; });
      for (var d9 = 0; d9 < dk.length && !getan9; d9++) getan9 = versuche(function () { return saetzeAendern(plan.tage[dk[d9].ti], dk[d9].id, -1); });
      if (!getan9) break;
    }

    // 10. Volumen der großen Muskeln: deutlich zu viel kürzen, zu wenig bis zum unteren Ende des Bereichs auffüllen (erst Sätze, dann eine passende Übung)
    var vol = null; try { vol = wochenVolumen(W, ctx.kunde, g); } catch (e) { vol = null; }
    if (vol && offen('volumen')) {
      var vw = (defs.volumen && defs.volumen.werte) || {}, hochF = vw.gelb_ueber_faktor || 1.5, unterA = vw.gelb_unter_anteil_ziel || 0.5;
      var gross = arr(CL.muskeln_gross || ['brust', 'lat', 'oberer_ruecken', 'quadrizeps', 'beinbeuger', 'gesaess']);
      var genug = Math.max(vol.ziel, vol.bereich[0]);
      // Bleibt jeder große Hauptmuskel dieser Übung auch mit weniger Sätzen im Zielbereich? (minus = Sätze, die wegfallen)
      var gebenKann = function (t, u, minus, m) {
        if (!u || istForm(u) || u.eigen || schonen(u) || prim(u).indexOf(m) >= 0 || /^Schwerpunkt/.test(u.notiz || '') || vorlageFest(u)) return false;
        var ist = volumenIst(W, plan.tage), n = gruppe(t, u.id).length * minus;
        return prim(u).every(function (mm) { return gross.indexOf(mm) < 0 || (ist[mm] || 0) - n >= genug; });
      };
      function platzMachen(ti, ex, m) {
        for (var r = 0; r < 8; r++) {
          var probe = JSON.stringify(plan.tage);
          if (uebungDazu(plan.tage[ti], ex, minS)) return NUR_SATZ;
          plan.tage = JSON.parse(probe);
          var t = plan.tage[ti];
          var sp = arr(t.uebungen).filter(function (u) { return +u.saetze > minS && gebenKann(t, u, 1, m); })
            .sort(function (a, b) { return b.saetze - a.saetze || ((exVon(a) || {}).rolle === 'grund') - ((exVon(b) || {}).rolle === 'grund'); })[0];
          if (!sp) return false;
          saetzeAendern(t, sp.id, -1);
        }
        return false;
      }
      // Übung an allen Tagen desselben Typs ersetzen (gleiche Sätze), nur wenn die Minuten nicht über die Angabe des Kunden steigen
      function ersetzen(ti, altId, ex, grund) {
        var t = plan.tage[ti], alt = finde(t, altId); if (!alt) return false;
        var vorDauer = gleiche(t).map(function (x) { return tagDauer(W, x); }), altName = nameU(alt);
        gleiche(t).forEach(function (x) { arr(x.uebungen).forEach(function (u, i) {
          if (u.id !== altId) return;
          var nu = planUebung(W, ctx, { id: ex.id, saetze: u.saetze }); delete nu.hinweis; x.uebungen[i] = nu;
        }); });
        if (!gleiche(t).every(function (x, i) { return tagDauer(W, x) <= Math.max(minuten, vorDauer[i]); })) return false;
        getauscht[altId] = true; getauscht[ex.id] = true;
        return tagNamen(t) + ': ' + altName + ' → ' + ex.name + ' getauscht ' + grund + '.';
      }
      function tauschenFuer(ti, ex, m) {
        var t = plan.tage[ti], ist = volumenIst(W, plan.tage);
        var weg = arr(t.uebungen).filter(function (u) { return prim(u).some(function (mm) { return gross.indexOf(mm) >= 0; }) && gebenKann(t, u, +u.saetze || 0, m); })
          .sort(function (a, b) { var ua = Math.min.apply(null, prim(a).map(function (mm) { return ist[mm] || 0; })), ub = Math.min.apply(null, prim(b).map(function (mm) { return ist[mm] || 0; })); return ub - ua; })[0];
        if (!weg) return false;
        return ersetzen(ti, weg.id, ex, '(mehr Reiz für ' + muskelLesbar(m) + '; ' + uniq(prim(weg).map(muskelLesbar)).join(', ') + ' bleibt im Zielbereich)');
      }
      // Deutlich zu viel, obwohl alle Übungen schon die Mindestzahl Sätze haben: eine Übung für diesen Muskel ersetzen
      // (durch eine für einen großen Muskel derselben Region unter dem Ziel) oder herausnehmen, solange genug Übungen bleiben
      function strukturWeniger(m) {
        var ist = volumenIst(W, plan.tage), kand = [], seen = {}, uMin = (R.uebungen_pro_einheit && R.uebungen_pro_einheit.min) || 4;
        kraft().forEach(function (t) {
          if (seen[t.typ]) return; seen[t.typ] = true;
          arr(t.uebungen).forEach(function (u) {
            if (istForm(u) || u.eigen || prim(u).indexOf(m) < 0 || /^Schwerpunkt/.test(u.notiz || '') || vorlageFest(u)) return;
            var n = gruppe(t, u.id).length * (+u.saetze || 0), andere = prim(u).filter(function (mm) { return mm !== m; });
            if (andere.some(function (mm) { return gross.indexOf(mm) >= 0 && (ist[mm] || 0) - n < genug; })) return;
            kand.push({ ti: tagIndex(t), id: u.id, andere: andere.length, grund: (exVon(u) || {}).rolle === 'grund' ? 1 : 0 });
          });
        });
        kand.sort(function (a, b) { return a.andere - b.andere || a.grund - b.grund; });
        for (var i = 0; i < kand.length; i++) {
          var c = kand[i], ist2 = volumenIst(W, plan.tage), t0 = plan.tage[c.ti], imTag = {};
          arr(t0.uebungen).forEach(function (u) { imTag[u.id] = true; });
          var fehlt = gross.filter(function (mm) { return mm !== m && region(mm) === region(m) && (ist2[mm] || 0) < genug; }).sort(function (a, b) { return (ist2[a] || 0) - (ist2[b] || 0); })[0];
          var ex = fehlt ? waehleUebung(W, ctx, { muskel: fehlt, index: 60 }, imTag) : null;
          if (ex && !bewegungsform(W, ex) && versuche(function () { return ersetzen(c.ti, c.id, ex, '(' + muskelLesbar(m) + ' hatte deutlich zu viel, ' + muskelLesbar(fehlt) + ' zu wenig)'); })) return true;
          if (arr(t0.uebungen).length > uMin && versuche(function () {
            var t = plan.tage[c.ti], u = finde(t, c.id); if (!u) return false;
            var nm = nameU(u);
            gleiche(t).forEach(function (x) { x.uebungen = arr(x.uebungen).filter(function (uu) { return uu.id !== c.id; }); });
            getauscht[c.id] = true;
            return tagNamen(t) + ': ' + nm + ' herausgenommen (' + muskelLesbar(m) + ' hatte deutlich mehr Sätze als für Level ' + lvl + ' sinnvoll).';
          })) return true;
        }
        return false;
      }
      gross.forEach(function (m) {
        for (var s = 0; s < 40; s++) {
          if ((volumenIst(W, plan.tage)[m] || 0) <= vol.bereich[1] * hochF) return;
          var kand = [];
          kraft().forEach(function (t) { arr(t.uebungen).forEach(function (u) { if (!istForm(u) && prim(u).indexOf(m) >= 0 && u.saetze > minS) kand.push({ ti: tagIndex(t), id: u.id, s: +u.saetze }); }); });
          kand.sort(function (a, b) { return b.s - a.s; });
          if (kand.length && versuche(function () { return saetzeAendern(plan.tage[kand[0].ti], kand[0].id, -1); })) continue;
          if (!strukturWeniger(m)) return;   // alle schon auf der Mindestzahl: eine Übung ersetzen oder herausnehmen
        }
      });
      if (!plan.wiedereinstieg) gross.forEach(function (m) {
        var ziel = Math.max(vol.ziel * unterA, Math.min(vol.bereich[0], vol.ziel));
        if ((volumenIst(W, plan.tage)[m] || 0) >= vol.ziel * unterA) return;   // nur wo die Prüfung „wenig Reiz“ sagt
        for (var s = 0; s < 40; s++) {
          if ((volumenIst(W, plan.tage)[m] || 0) >= ziel) return;
          var getan = false, kand = [];
          kraft().forEach(function (t) { arr(t.uebungen).forEach(function (u) { if (prim(u).indexOf(m) >= 0 && plusGeht(t, u)) kand.push({ ti: tagIndex(t), id: u.id, s: +u.saetze }); }); });
          kand.sort(function (a, b) { return a.s - b.s; });
          for (var i = 0; i < kand.length && !getan; i++) getan = versuche(function () { return saetzeAendern(plan.tage[kand[i].ti], kand[i].id, 1); });
          if (getan) continue;
          var seen = {}, tageM = passendeTage(region(m)).filter(function (t) { if (seen[t.typ]) return false; seen[t.typ] = true; return true; })
            .sort(function (a, b) { return proMuskel(a, m) - proMuskel(b, m) || tagDauer(W, a) - tagDauer(W, b); });
          var wahl = tageM.map(function (t) {
            var imTag = {}; arr(t.uebungen).forEach(function (u) { imTag[u.id] = true; });
            var ex = waehleUebung(W, ctx, { muskel: m, index: 60 }, imTag);
            return { ti: tagIndex(t), ex: ex && !bewegungsform(W, ex) ? ex : null };
          }).filter(function (x) { return x.ex; });
          // b) eine passende Übung dazu
          for (var j = 0; j < wahl.length && !getan; j++) getan = versuche(function () { return uebungDazu(plan.tage[wahl[j].ti], wahl[j].ex, minS); });
          // c) Platz machen: bei Übungen, deren Muskeln über dem Ziel liegen, je einen Satz weniger, bis die neue Übung in die Minuten passt
          for (var j2 = 0; j2 < wahl.length && !getan; j2++) getan = versuche(function () { return platzMachen(wahl[j2].ti, wahl[j2].ex, m); });
          // d) Tauschen: eine Übung für einen Muskel, der auch ohne sie im Zielbereich bleibt, gegen eine für diesen Muskel
          for (var j3 = 0; j3 < wahl.length && !getan; j3++) getan = versuche(function () { return tauschenFuer(wahl[j3].ti, wahl[j3].ex, m); });
          if (!getan) return;
        }
      });
    }

    // 11. Reihenfolge: mehrgelenkige Übungen zuerst, Rumpf ans Ende (Schwerpunkt an erster Stelle bleibt)
    if (offen('reihenfolge')) versuche(function () {
      var n = [];
      kraft().forEach(function (t) {
        var wert = function (u, i) {
          var vw = { mobil: -2, schnell: -1, grundlage: -1, cardio: 3, dehnen: 4 }[u.vorlage_teil];
          if (vw != null) return vw;   // Plan-Vorlage bleibt an ihrem Platz: Mobilität und Schnellkraft vorn, Puls und Dehnblock nach dem Rumpf

          var ex = exVon(u) || {}; if (i === 0 && (/^Schwerpunkt/.test(u.notiz || '') || vorlageFest(u))) return -1; if (/^rumpf/.test(ex.muster || '')) return 2; return ex.rolle === 'grund' ? 0 : 1;
        };
        var l = arr(t.uebungen).map(function (u, i) { return { u: u, i: i, w: wert(u, i) }; });
        var s = l.slice().sort(function (a, b) { return a.w - b.w || a.i - b.i; });
        if (s.some(function (x, i) { return x.u !== l[i].u; })) { t.uebungen = s.map(function (x) { return x.u; }); n.push(t.name); }
      });
      return n.length ? 'Reihenfolge: mehrgelenkige Übungen zuerst, Rumpf ans Ende (' + kurzListe(n) + ').' : '';
    });

    // Was sich an Übungen und Sätzen geändert hat, je Tagestyp einmal
    planNachrechnen(W, plan);
    var nachher = planPruefen(W, k, plan), diff = [], gesehen = {};
    arr(plan.tage).forEach(function (t, i) {
      var alt = arr(planIn.tage)[i]; if (!alt || gesehen[t.typ + '|' + t.name]) return;
      gleiche(t).forEach(function (x) { gesehen[x.typ + '|' + x.name] = true; });
      var vorU = {}, jetztU = {}, T = tagNamen(t);
      arr(alt.uebungen).forEach(function (u) { vorU[u.id] = u; }); arr(t.uebungen).forEach(function (u) { jetztU[u.id] = u; });
      arr(t.uebungen).forEach(function (u) {
        var a = vorU[u.id];
        if (!a) { if (!getauscht[u.id]) diff.push(T + ': ' + nameU(u) + ' dazu (' + u.saetze + ' Sätze, ' + uniq(prim(u).map(muskelLesbar)).join(', ') + ').'); }
        else if (+a.saetze !== +u.saetze) diff.push(T + ': ' + nameU(u) + ' ' + a.saetze + ' → ' + u.saetze + ' Sätze.');
      });
      arr(alt.uebungen).forEach(function (a) { if (!jetztU[a.id] && !getauscht[a.id]) diff.push(T + ': ' + nameU(a) + ' raus.'); });
    });
    var aenderungen = log.concat(diff);
    var bleibt = arr(nachher.punkte).filter(function (p) { return p.ampel !== 'gruen' && ['beschwerde_aktuell', 'krafttage'].indexOf(p.id) < 0; }).map(function (p) { return p.titel + ': ' + p.text; });
    if (!aenderungen.length) return { plan: planIn, aenderungen: [], vorher: vorher, nachher: vorher, neu_erstellen: neuErstellen, bleibt: bleibt };
    return { plan: plan, aenderungen: aenderungen, vorher: vorher, nachher: nachher, neu_erstellen: neuErstellen, bleibt: bleibt };
  }

  /* ---------- 8. Eigene Pläne und Vorlagen ---------- */
  function aufwaermenFuer(W, k, typ, scr) {
    var aufw = W.aufwaermen_cardio && W.aufwaermen_cardio.aufwaermen, routinen = arr(aufw && aufw.routinen);
    var art = /unter|bein/.test(typ) ? 'unterkoerper' : /ober|push|pull/.test(typ) ? 'oberkoerper' : 'ganzkoerper';
    if (istBausteinTyp(typ)) {
      var arten = {}; gruppenAusTyp(W, typ).forEach(function (g) { if (g.art !== 'rumpf') arten[g.art] = true; });
      art = arten.ober && arten.unter ? 'ganzkoerper' : arten.unter ? 'unterkoerper' : arten.ober ? 'oberkoerper' : 'ganzkoerper';
    }
    var orte = k.ort === 'beides' ? ['zuhause', 'gym'] : [k.ort];
    // A-Lizenz-Check 09.12.2026 (Devin: „Aufwärmen je Tag“): Push-, Pull- und Beintage bekommen ihre eigene Routine aus aufwaermen_einheitstyp.je_einheitstyp
    // (plattform_regeln: „Beine → beine, Push → push, Pull → pull; Ganzkörper und Ober-/Unterkörper bleiben bei aufwaermen.routinen“)
    var et = istBausteinTyp(typ) ? null : /^push/.test(typ) ? 'push' : /^pull/.test(typ) ? 'pull' : /^beine/.test(typ) ? 'beine' : null;
    var eigen = et && aufwaermenEinheitstyp(W, k, et, scr);
    if (eigen) return eigen;
    var passend = routinen.filter(function (r) {
      return arr(r.fuer).indexOf(art) >= 0 && (!r.ort || orte.some(function (o) { return arr(r.ort).indexOf(o) >= 0; }));
    });
    // A-Lizenz-Check 09.12.2026: die Routine mit dem Namen der Art zuerst (Ganzkörper-Tage bekamen bisher die Unterkörper-Routine, weil sie zuerst in der Liste steht)
    return passend.filter(function (r) { return r.id === 'aufwaermen_' + art; })[0] || passend[0] || routinen[0] || null;
  }
  function aufwaermenEinheitstyp(W, k, et, scr) {
    var blk = W.aufwaermen_cardio && W.aufwaermen_cardio.aufwaermen_einheitstyp;
    var x = arr(blk && blk.je_einheitstyp).filter(function (e) { return e.typ === et; })[0];
    if (!x) return null;
    var bes = {}; arr(k.beschwerden).concat(arr(scr && scr.beschwerden)).forEach(function (b) { bes[b && b.art || b] = true; });   // auch Beschwerden aus dem Gesundheits-Check
    var aus = verfuegbareAusruestung(k);
    var weg = function (u) {   // nur strenger: bedingte Teile weg; bei Schulter keine Überkopf-Teile, bei Knie keine Sprünge (plattform_regeln); nur, was an Geräten da ist
      var n = u.name || '', t = n + ' ' + (u.hinweis || '');
      if (/^(Nur an Tagen|Freiwillig)/.test(u.hinweis || '')) return true;
      if (bes.schulter && /über Kopf|Überkopf|Wandengel|an der Stange|Latzug/i.test(t)) return true;
      if (bes.knie && /Sprung(?!gelenk)|Sprünge|Hampelmann|Seilspring/i.test(t)) return true;
      if ((bes.knie || bes.huefte) && /Tiefe Hocke/i.test(n)) return true;   // vorsicht im Block: bei Knie- oder Hüftbeschwerden nur schmerzfreie Tiefe
      if (/Band/.test(n) && !aus.band && !(/Kabel/.test(n) && aus.kabel)) return true;
      if (/Stange|Latzug/.test(n) && !aus.klimmzugstange && !(/Latzug/.test(n) && aus.maschine)) return true;
      return false;
    };
    var teile = String(x.allgemein || '').split(/\s*Zuhause:\s*/), gym = teile[0] || '', heim = (teile[1] || '').replace(/\.\s*$/, '');
    var m = /^(\d+–\d+ min)\s+(.+?)(?:, Anstrengung[^.]*)?\.?$/.exec(gym), dosis = m ? m[1] + ', locker' : '3–5 min, locker', gName = m ? m[2] : gym;
    var name = k.ort === 'zuhause' ? (heim || gName) : k.ort === 'beides' && heim ? gName + ' (zuhause: ' + heim + ')' : gName;
    var uebungen = [{ name: name || 'Locker warm werden', dosis: dosis, hinweis: 'Anstrengung 3–4 von 10, Reden geht noch.' }]
      .concat(arr(x.dynamisch), arr(x.aktivieren))
      .filter(function (u) { return u && u.name && !weg(u); })
      .map(function (u) { var o = { name: u.name, dosis: u.dosis || '', hinweis: u.hinweis || '' }; if (u.id) o.id = u.id; return o; });
    return { id: 'aufwaermen_' + et, name: x.name, fuer: arr(x.fuer), ort: ['zuhause', 'gym'], dauer_min: arr(x.dauer_min)[0] || 8, uebungen: uebungen,
      danach: [x.aufwaermsaetze, x.danach].filter(Boolean).join(' '), vorsicht: x.vorsicht || '', evidenz: x.evidenz, q: x.q, quelle: 'aufwaermen_einheitstyp' };
  }
  // Tatsächliches Volumen (primär 1, sekundär 0,5); eigene Übungen zählen mit ihren eingetragenen Muskeln
  function volumenIst(W, tage) {
    var ist = {};
    arr(tage).forEach(function (tag) {
      arr(tag.uebungen).forEach(function (u) {
        var ex = W.index[u.id];
        if (bewegungsform(W, ex)) return;   // Reha, Dehnen, Cardio zählen nicht als Trainingsvolumen
        arr(ex ? ex.muskel_primaer : u.muskeln).forEach(function (m) { ist[m] = (ist[m] || 0) + u.saetze; });
        arr(ex && ex.muskel_sekundaer).forEach(function (m) { ist[m] = (ist[m] || 0) + u.saetze * 0.5; });
      });
    });
    return ist;
  }
  function tagDauer(W, tag) {
    var R = W.regeln || {}, zs = R.zeit_pro_satz_sek || { grund: 45, isolation: 35 };
    var aufw = W.aufwaermen_cardio && W.aufwaermen_cardio.aufwaermen;
    if (tag && tag.vorlage) {   // Plan-Vorlage (02.12.2026): eigenes Aufwärmen, Ausdauer-Block und Haltezeit beim Dehnen zählen mit (wie im Generator)
      return Math.round((tag.aufw_min != null ? +tag.aufw_min : (aufw && aufw.allgemein ? mitte(aufw.allgemein.dauer_min) : 8)) + ausdauerMin(tag.ausdauer) + arr(tag.uebungen).reduce(function (t, u) {
        return t + (+u.saetze || 0) * satzSek(W, zs, u, u.eigen ? null : W.index[u.id], true) / 60;
      }, 0));
    }
    return Math.round((aufw && aufw.allgemein ? mitte(aufw.allgemein.dauer_min) : 8) + arr(tag.uebungen).reduce(function (t, u) {
      var ex = W.index[u.id] || {};
      return t + u.saetze * ((ex.rolle === 'grund' ? zs.grund : zs.isolation) + mitte(u.pause || [60, 120])) / 60;
    }, 0));
  }
  // Nach jeder Änderung von Hand: Nummern, Dauer, Volumen und Prüfung neu
  // A-Lizenz B07 (Devin 01.12.2026): Jeder trainierte Hauptmuskel aus muskellaenge.json → muskeln_regel bekommt pro Woche mindestens eine Übung, die ihn in der
  // Dehnung belastet. Fehlt sie, tauscht der Generator eine Übung mit diesem Hauptmuskel gegen eine erlaubte Alternative (alternativen = nur, was uebungErlaubt
  // durchlässt: Level, Beschwerden, Gesundheits-Check, Ausrüstung), die ihn in der Dehnung belastet. Nie getauscht: Schwerpunkt/Extra, Lieblingsübungen, eigene
  // Übungen und Übungen, die schon einen Muskel in der Dehnung belasten. Gibt es keine erlaubte Alternative, bleibt der Plan und die Qualität meldet es.
  function dehnungFehlt(W, plan) {
    var D = W.muskellaenge; if (!D || !D.uebungen) return [];
    var alle = [], vp = !!plan.vorlage_plan;   // Plan-Vorlage: Dehnen, Mobilität und Cardio sind keine Kraftübungen (B07 gilt für die Kraftübungen)
    arr(plan.tage).forEach(function (t) { if (t.leicht) return; arr(t.uebungen).forEach(function (u) { var ex = !u.eigen && W.index[u.id]; if (ex && !(vp && bewegungsform(W, ex))) alle.push(ex); }); });
    return arr(D.muskeln_regel).filter(function (m) {
      return alle.some(function (ex) { return arr(ex.muskel_primaer).indexOf(m) >= 0; }) && !alle.some(function (ex) { return arr(D.uebungen[ex.id]).indexOf(m) >= 0; });
    });
  }
  function dehnungErgaenzen(W, ctx, plan) {
    var D = W.muskellaenge, getauscht = [];
    if (!D || !D.uebungen || !ctx) return getauscht;
    // Bei Beschwerden oder Wiedereinstieg tauscht der Generator nichts (der Plan ist um die Stelle herum gebaut; Beschwerden gehen zu Devin) – nur die Qualität meldet es
    if (arr(ctx.kunde && ctx.kunde.beschwerden).some(function (b) { return b && b !== 'keine'; }) || (ctx.grenzen && ctx.grenzen.we)) return getauscht;
    var gedehnt = function (id, m) { return arr(D.uebungen[id]).indexOf(m) >= 0; };
    var minuten = +(ctx.kunde && (ctx.kunde.minuten || ctx.kunde.minuten_pro_einheit)) || 0;
    dehnungFehlt(W, plan).forEach(function (m) {
      var kandidaten = [];
      arr(plan.tage).forEach(function (t) { if (t.leicht) return; arr(t.uebungen).forEach(function (u) {
        var ex = !u.eigen && W.index[u.id];
        if (!ex || arr(ex.muskel_primaer).indexOf(m) < 0 || arr(D.uebungen[ex.id]).length || (/^(Schwerpunkt|Extra)/.test(u.notiz || '') || vorlageFest(u)) || arr(u.angepasst).length || (ctx.liebling && ctx.liebling[ex.id])) return;
        if (u.vorlage_teil || (plan.vorlage_plan && bewegungsform(W, ex))) return;   // Plan-Vorlage: ihre Teile bleiben
        if (arr(u.fuer_dich).some(function (f) { return f && (f.art === 'liebling' || f.art === 'statt'); })) return;
        if (kandidaten.indexOf(ex) < 0) kandidaten.push(ex);
      }); });
      for (var j = 0; j < kandidaten.length; j++) {
        var ex = kandidaten[j], tageMit = arr(plan.tage).filter(function (t) { return arr(t.uebungen).some(function (u) { return u.id === ex.id; }); });
        // Zeitfehler (02.12.2026): Der Tausch darf keinen Tag über die Zeit bringen, z. B. Rudern mit kurzer Pause → Langhantel-Rudern mit 3–5 min (60 → 68 Minuten).
        // Spielraum 2 Minuten wie im Passungs-Check; war der Tag schon länger, darf er nicht noch länger werden.
        var passtZeit = function (e) {
          return !minuten || tageMit.every(function (t) {
            var probe = Object.assign({}, t, { uebungen: t.uebungen.map(function (u) { return u.id === ex.id ? planUebung(W, ctx, { id: e.id, saetze: u.saetze, notiz: u.notiz }) : u; }) });
            return tagDauer(W, probe) <= Math.max(minuten + 2, tagDauer(W, t));
          });
        };
        var alt = alternativen(W, ctx, ex).filter(function (e) {
          return gedehnt(e.id, m) && arr(ex.muskel_primaer).every(function (x) { return arr(e.muskel_primaer).indexOf(x) >= 0; }) && !tageMit.some(function (t) { return arr(t.uebungen).some(function (u) { return u.id === e.id; }); }) && passtZeit(e);
        })[0];
        if (!alt) continue;
        tageMit.forEach(function (t) { t.uebungen.forEach(function (u, i) {
          if (u.id !== ex.id) return;
          var nu = planUebung(W, ctx, { id: alt.id, saetze: u.saetze, notiz: u.notiz }); delete nu.hinweis; t.uebungen[i] = nu;
        }); });
        getauscht.push({ muskel: m, statt: ex.id, durch: alt.id });
        break;
      }
    });
    return getauscht;
  }
  // A-Lizenz Paket 6 (Devin 01.12.2026, B05/B25b): ab 65 genau eine Übung im Plan „zügig hoch, langsam runter“ (nur schmerzfrei), ohne Ziel Schnellkraft.
  // Läuft bei jedem Nachrechnen (auch nach Änderungen in der Trainer-Seite): alte Markierung weg, dann neu wählen. Die Übung steht unter „Angepasst an dich“ (fuer_dich).
  function tempoAb65(W, plan) {
    var tu = null;
    arr(W.zielgruppen && W.zielgruppen.zielgruppen).forEach(function (z) { if (z.id === 'aeltere' && z.tempo_uebung) tu = { def: z.tempo_uebung, ab: (z.erkennung && z.erkennung.alter_min) || 65 }; });
    arr(plan.tage).forEach(function (t) { arr(t.uebungen).forEach(function (u) {
      if (!Array.isArray(u.fuer_dich)) return;
      u.fuer_dich = u.fuer_dich.filter(function (x) { return !x || x.art !== 'tempo'; });
      if (!u.fuer_dich.length) delete u.fuer_dich;
    }); });
    var k = plan.kunde || {};
    if (!tu || plan.status === 'stopp' || !(+k.alter >= tu.ab)) return;
    var gelenke = [], mAnpassen = [];
    arr(k.beschwerden).forEach(function (b) { arr(W.sicherheit && W.sicherheit.beschwerden).forEach(function (d) { if (d.id === b) { gelenke = gelenke.concat(Object.keys(d.gelenke || {})); mAnpassen = mAnpassen.concat(arr(d.muster_anpassen)); } }); });
    var muster = arr(tu.def.muster), best = null, bestWert = 99;
    arr(plan.tage).forEach(function (t) { if (t.leicht) return; arr(t.uebungen).forEach(function (u) {
      var ex = !u.eigen && W.index[u.id];
      if (!ex || ex.rolle !== 'grund' || u.einheit === 'sek' || ex.einseitig || (u.angepasst && u.angepasst.length) || +ex.technik_anspruch > 1) return;
      var mi = muster.indexOf(ex.muster);
      if (mi < 0 || mAnpassen.indexOf(ex.muster) >= 0 || gelenke.some(function (g) { return (ex.gelenkbelastung || {})[g] > 0; })) return;
      var a = arr(ex.ausruestung), koerper = a.length && a.every(function (x) { return x === 'koerpergewicht' || x === 'bank'; });
      if (!maschinenUebung(ex) && !koerper) return;
      var wert = (mi < 2 ? 0 : 10) + (maschinenUebung(ex) ? 0 : 1);
      if (wert < bestWert) { best = u.id; bestWert = wert; }
    }); });
    if (!best) return;
    arr(plan.tage).forEach(function (t) { arr(t.uebungen).forEach(function (u) {
      if (u.id !== best) return;
      u.fuer_dich = [{ art: 'tempo', grund: tu.def.text }].concat(arr(u.fuer_dich));
    }); });
  }
  // A-Lizenz Paket 8 (Devin 01.12.2026, B08a): Atem-Hinweis je Übung in drei Stufen (Texte in sicherheit.json → atem_hinweis).
  // c = Pressatmung verboten (Check pressatmung_meiden oder Zielgruppe mit „Pressatmung“ unter nie) für jede Übung; b = Level ab 3, ab 18, schwere freie Grundübung; a = Rest (Feld fehlt).
  function atemStufen(W, plan) {
    var k = plan.kunde || {}, scr = plan.screening || {}, c = arr(scr.zusatz).indexOf('pressatmung_meiden') >= 0;
    arr(plan.zielgruppen).forEach(function (z) { var d = arr(W.zielgruppen && W.zielgruppen.zielgruppen).filter(function (x) { return x.id === (z && z.id); })[0]; if (d && arr(d.nie).some(function (t) { return /Pressatmung/i.test(t); })) c = true; });
    var FREI = ['langhantel', 'kurzhantel', 'kettlebell', 'trap_bar', 'sz_stange'];
    arr(plan.tage).forEach(function (t) { arr(t.uebungen).forEach(function (u) {
      delete u.atem;
      if (c) { u.atem = 'c'; return; }
      var ex = !u.eigen && W.index[u.id];
      if (ex && +k.level >= 3 && +k.alter >= 18 && ex.rolle === 'grund' && !maschinenUebung(ex) && arr(ex.ausruestung).some(function (x) { return FREI.indexOf(x) >= 0; })) u.atem = 'b';
    }); });
  }
  function planNachrechnen(W, plan) {
    tempoAb65(W, plan);
    atemStufen(W, plan);
    arr(plan.tage).forEach(function (t, i) { t.nr = i + 1; t.dauer_min = tagDauer(W, t); });
    if (plan.volumen) plan.volumen.ist = volumenIst(W, plan.tage);
    if (plan.volumen) plan.qualitaet = pruefeQualitaet(W, plan);
    return plan;
  }
  // Höchstzahl Sätze pro Übung (Daten-Maximum, Einstieg 3, Altersgrenze) und Krafttage pro Woche (Level, Alter)
  // Trainer-Freigabe gesperrt (30.11.2026): Kommt die Grenze aus der Gesundheit (Beschwerden, Schwangerschaft, Bluthochdruck, Diabetes, Osteoporose, Übergewicht, Ältere)
  // oder ist der Kunde im Wiedereinstieg, bleibt sie fest. Zurück: Grund als Text, leer = Freigabe möglich. Einsteiger, Wiedereinsteiger-Gruppe ohne OP und Sportler sperren nicht.
  var FREIGABE_SPERRE = ['schwangerschaft', 'nach_geburt', 'bluthochdruck', 'diabetes_typ2', 'osteoporose', 'rueckenschmerzen_unspezifisch', 'knieprobleme', 'schulterprobleme', 'uebergewicht_adipositas', 'aeltere', 'nach_krebs', 'rheuma_entzuendlich'];   // A-Lizenz 01.12.2026: neue Gesundheitsgruppen sperren genauso
  function freigabeSperre(W, kIn) {
    try {
      var k = JSON.parse(JSON.stringify(kIn)); k.level = +k.level || 1; k.alter = k.alter != null && k.alter !== '' ? +k.alter : null;
      var scr = pruefeScreening(W, k), gruppen = ermittleZielgruppen(W, k, scr.zielgruppen);
      var treffer = arr(gruppen).filter(function (z) { return z && FREIGABE_SPERRE.indexOf(z.id) >= 0; });
      if (treffer.length) return treffer.map(function (z) { return z.name || z.id; }).join(', ');
      if (einschraenkungen(W, k, gruppen, scr).we) return 'Wiedereinstieg';
      return '';
    } catch (e) { return 'Gesundheits-Check'; }
  }
  // Trainer-Freigabe aktiv? Dann die Zahl der Krafttage, die der Plan haben soll, sonst 0 (30.11.2026)
  function freigabeKrafttage(W, k) {
    if (!k || !k.krafttage_freigabe) return 0;
    var c = { kunde: k, level: +k.level || 1, ag: alterGrenzen(W, k.alter) };
    var mit = krafttageGrenze(W, c), ohne = krafttageGrenze(W, c, true), t = +k.tage || +k.tage_pro_woche || 0;
    return mit != null && ohne != null && mit > ohne ? Math.min(mit, t) : 0;
  }
  function satzGrenze(W, ctx) {
    var R = W.regeln || {}, max = (R.saetze_pro_uebung && R.saetze_pro_uebung.max) || 4;
    if (ctx.level <= 1) max = Math.min(max, 3);
    if (ctx.ag && ctx.ag.saetze_max != null) max = Math.min(max, ctx.ag.saetze_max);
    return max;
  }
  // Trainer-Freigabe (30.11.2026, Devin: „dann kriege ich auch 'ne Warnung …, aber dass ich das auf jeden Fall machen kann“): Feld krafttage_freigabe am Kunden, nur die Trainer-Seite
  // setzt es (nie Autopilot oder Analyse). Dann gilt statt der Level-Grenze die Tageszahl des Kunden (höchstens 6). Die Altersgrenze (unter 18) gilt danach trotzdem. ohneFreigabe = Grenze wie vorher.
  function krafttageGrenze(W, ctx, ohneFreigabe) {
    var sr = (W.regeln && W.regeln.split_regeln) || {};
    var max = sr.max_krafttage_pro_level ? sr.max_krafttage_pro_level[String(ctx.level)] : null;
    if (!ohneFreigabe && max != null && ctx.kunde && ctx.kunde.krafttage_freigabe && !freigabeSperre(W, ctx.kunde)) { var tF = Math.min(6, +ctx.kunde.tage || +ctx.kunde.tage_pro_woche || 0); if (tF > max) max = tF; }
    if (ctx.ag && ctx.ag.max_krafttage != null && (max == null || ctx.ag.max_krafttage < max)) max = ctx.ag.max_krafttage;
    return max;
  }
  // Eine Übung so in den Plan setzen, wie der Generator es täte: RIR und Pause aus den Regeln, Sätze in den
  // Grenzen des Kunden, Wiederholungen nie außerhalb der Zielgruppen-Grenze (grenzen.wdh).
  // u: { id } aus der Datenbank oder { eigen: true, name }, dazu wahlweise saetze, wdh (+ wdh_manuell), einheit, notiz.
  // Ob eine Datenbank-Übung für den Kunden erlaubt ist, prüft der Aufrufer (uebungErlaubt).
  // Vorsicht der Übung + Sätze der Beschwerde-Art, wenn die Übung dieses Merkmal hat (z. B. „Polster unters Knie“), die zuerst
  // Wofür die Beschwerde-Art diese Übung angepasst hat (Kunden-App: „Angepasst wegen …“): eingebaut nach plan_regeln, Satz aus
  // hinweis_merkmale, Sätze für „mehr ziehen als drücken“ geändert. Ohne Anpassung undefined (bleibt aus dem Plan).
  function angepasstFuer(W, ex, u, grenzen, zdGeaendert) {
    var aus = [], dazu = function (x, grund) {
      if (grund && !aus.some(function (a) { return a.art === x.art && a.grund === grund; })) aus.push({ art: x.art, name: x.name, grund: grund });
    };
    if (u && u.slot && u.slot.art) arr(grenzen.artPflicht).concat(arr(grenzen.artMuskelTage)).forEach(function (x) { if (x.art === u.slot.art) dazu(x, x.regel.warum); });
    var h = grenzen.merkmalHinweisArt || {};
    Object.keys(h).forEach(function (m) { if (((ex.merkmale || {})[m] || 0) >= 1) h[m].forEach(function (x) { dazu(x, x.grund); }); });
    if (zdGeaendert && zdGeaendert[ex.id] && /_ziehen$|_druecken$/.test(ex.muster)) arr(grenzen.ziehenMind).forEach(function (x) { dazu(x, x.grund); });
    return aus.length ? aus : undefined;
  }
  /* ---------- Vorlieben (seit 14.11.2026, regeln_training.json → vorlieben): „Angepasst an dich“ ----------
   * Lieblingsübungen bekommen in der Auswahl Punkte, aber nur unter erlaubten Übungen; „Nicht einplanen“ ersetzt der Generator durch die beste erlaubte
   * Übung am selben Platz. fuerDich: Gründe je Übung für Plan und Kunden-App; vorliebenBericht: was drin ist, was nicht und warum (für Devin). */
  var TAG_NAME = { mo: 'Mo', di: 'Di', mi: 'Mi', do: 'Do', fr: 'Fr', sa: 'Sa', so: 'So' };
  function fuerDich(W, ctx, u) {
    var T = (ctx.vorlieben && ctx.vorlieben.texte) || {}, aus = [];
    if (ctx.liebling[u.id] && T.liebling) aus.push({ art: 'liebling', grund: T.liebling });
    var statt = u.slot && u.slot.statt && W.index[u.slot.statt];
    if (statt && T.statt && !ctx.liebling[u.id]) aus.push({ art: 'statt', statt: statt.id, grund: T.statt.replace('{name}', statt.name) });
    return aus.length ? aus : undefined;
  }
  function vorliebenBericht(W, ctx, tage, ohneErsatz) {
    var imPlan = {}, ersetzt = [], gesehen = {};
    tage.forEach(function (t) { t.uebungen.forEach(function (u) {
      imPlan[u.id] = true;
      var s = u.slot && u.slot.statt;
      if (s && W.index[s] && !gesehen[s + '>' + u.id]) { gesehen[s + '>' + u.id] = true; ersetzt.push({ statt_id: s, statt: W.index[s].name, durch_id: u.id, durch: W.index[u.id].name, tag: t.name }); }
    }); });
    var muster = {};
    tage.forEach(function (t) { arr(t.def && t.def.muster_reihenfolge).forEach(function (m) { muster[typeof m === 'string' ? m : m.muster] = true; }); });
    var liebling = Object.keys(ctx.liebling).filter(function (id) { return W.index[id]; }).map(function (id) {
      var ex = W.index[id], drin = !!imPlan[id], gr = drin ? [] : uebungErlaubt(ex, ctx);
      return { id: id, name: ex.name, drin: drin, gesperrt: gr.length > 0,
        grund: drin ? '' : gr.length ? uniq(gr).join(', ') : muster[ex.muster] ? 'eine andere Übung passte an diesem Platz besser (Ziel, Abwechslung, Zeit)' : 'diese Bewegung kommt in der Aufteilung nicht vor' };
    });
    return liebling.length || ersetzt.length || ohneErsatz.length ? { liebling: liebling, ersetzt: ersetzt, ohne_ersatz: ohneErsatz } : null;
  }
  // Schwerste Kurzhantel zuhause (Feld kurzhantel_max_kg): Hinweis, wie es weitergeht, wenn sie zu leicht wird (ohne_studio_baender_kurzhanteln.kurzhanteln.wenn_zu_leicht)
  function kurzhantelHinweis(W, k, tage) {
    var V = W.regeln.vorlieben || {}, kg = +k.kurzhantel_max_kg, quelle = W.regeln.ohne_studio_baender_kurzhanteln;
    var st = quelle && quelle.kurzhanteln && quelle.kurzhanteln.wenn_zu_leicht && quelle.kurzhanteln.wenn_zu_leicht.stufen;
    if (!(kg > 0) || !V.texte || !V.texte.kurzhantel || !arr(st).length || (k.ort !== 'zuhause' && k.ort !== 'beides') || arr(k.ausruestung).indexOf('kurzhantel') < 0) return '';
    var mitKh = tage.some(function (t) { return t.uebungen.some(function (u) { return arr((W.index[u.id] || {}).ausruestung).indexOf('kurzhantel') >= 0; }); });
    if (!mitKh) return '';
    var stufen = arr(V.kurzhantel_stufen).map(function (n) { return st[n - 1]; }).filter(Boolean).map(function (s) { return String(s).replace(/^\d+\.\s*/, ''); });
    return stufen.length ? V.texte.kurzhantel.replace('{kg}', String(Math.round(kg * 10) / 10).replace('.', ',')).replace('{stufen}', stufen.join(' Danach: ')) : '';
  }
  // Level aus der Erfahrung (Monate): nur ein Vorschlag an Devin, nie automatisch (vorlieben.level_aus_erfahrung). null = nicht bekannt
  function levelAusErfahrung(W, monate) {
    var st = arr(W.regeln.vorlieben && W.regeln.vorlieben.level_aus_erfahrung && W.regeln.vorlieben.level_aus_erfahrung.stufen);
    if (monate === '' || monate == null || !isFinite(+monate) || +monate < 0 || !st.length) return null;
    var lv = null;
    st.forEach(function (s) { if (+monate >= s.ab_monate) lv = s.level; });
    return lv;
  }
  function vorsichtFuer(ex, grenzen) {
    var neu = [], h = (grenzen && grenzen.merkmalHinweis) || {};
    Object.keys(h).forEach(function (m) { if (((ex.merkmale || {})[m] || 0) >= 1) h[m].forEach(function (t) { if (neu.indexOf(t) < 0) neu.push(t); }); });
    return neu.concat(arr(ex.vorsicht));
  }
  function planUebung(W, ctx, u) {
    var eigen = !!u.eigen, ex = eigen ? null : W.index[u.id];
    if (!eigen && !ex) return null;
    var einheit = eigen ? (u.einheit === 'sek' ? 'sek' : 'wdh') : (ex.einheit || 'wdh');
    var manuell = (eigen || u.wdh_manuell) && Array.isArray(u.wdh) && u.wdh.length === 2 && +u.wdh[0] > 0 && +u.wdh[1] > 0;
    var it = intensitaet(W, ctx.kunde, ctx.grenzen, ex || { rolle: 'isolation', einheit: einheit, wdh_bereich: manuell ? u.wdh : null });
    var wdh = it.wdh, hinweis = '';
    if (manuell) {
      wdh = [Math.min(+u.wdh[0], +u.wdh[1]), Math.max(+u.wdh[0], +u.wdh[1])];
      var g = ctx.grenzen.wdh;
      if (g && einheit !== 'sek') {
        var lo = Math.max(wdh[0], g[0]), hi = Math.min(wdh[1], g[1]);
        if (lo > hi) { lo = g[0]; hi = g[1]; }
        if (lo !== wdh[0] || hi !== wdh[1]) hinweis = 'Wiederholungen auf ' + g[0] + '–' + g[1] + ' gesetzt (Grenze der Zielgruppe).';
        wdh = [lo, hi];
      }
    }
    var form = bewegungsform(W, ex), max = satzGrenze(W, ctx), soll = Math.round(+u.saetze) || (form && form.saetze) || 3;
    if (soll > max) hinweis = (hinweis ? hinweis + ' ' : '') + 'Höchstens ' + max + ' Sätze.';
    var r = { id: eigen ? (/^eigen_/.test(u.id || '') ? u.id : 'eigen_' + Math.random().toString(36).slice(2, 9)) : ex.id,
      name: eigen ? (String(u.name || '').trim().slice(0, 80) || 'Eigene Übung') : ex.name,
      saetze: clamp(soll, 1, max), wdh: wdh, einheit: einheit, rir: it.rir, pause: it.pause,
      technik: ex ? ex.technik : [], vorsicht: ex ? vorsichtFuer(ex, ctx.grenzen) : [], einseitig: ex ? !!ex.einseitig : false,
      muskeln: ex ? ex.muskel_primaer : arr(u.muskeln), notiz: String(u.notiz || '').slice(0, 140) };
    if (eigen) r.eigen = true;
    if (manuell) r.wdh_manuell = true;
    if (hinweis) r.hinweis = hinweis;   // nur für den Aufrufer, kommt nicht in den Plan
    return r;
  }
  // Vorlage = Tage mit Übungen und Sätzen, ohne Kundendaten. Wiederholungen nur, wenn von Hand gesetzt.
  function vorlageAusPlan(plan, name) {
    return { typ: 'vorlage', name: String(name || '').trim().slice(0, 60) || 'Meine Vorlage', erstellt: new Date().toISOString(),
      tage: arr(plan.tage).map(function (t) {
        return { name: t.name, leicht: !!t.leicht, hinweis: t.hinweis || '', uebungen: arr(t.uebungen).map(function (u) {
          var v = { saetze: u.saetze, notiz: u.notiz || '' };
          if (u.eigen) { v.eigen = true; v.name = u.name; v.wdh = u.wdh; v.einheit = u.einheit; v.muskeln = u.muskeln; }
          else { v.id = u.id; if (u.wdh_manuell) { v.wdh = u.wdh; v.wdh_manuell = true; } }
          return v;
        }) };
      }) };
  }
  // Plan für einen Kunden aus einer Vorlage: Gesundheits-Check, Hinweise, Ernährung usw. wie beim Generator,
  // die Tage aus der Vorlage. Was für den Kunden nicht erlaubt ist, wird ersetzt oder fällt weg (mit Warnung).
  function planAusVorlage(W, kundeIn, vorlage) {
    var tageV = arr(vorlage && vorlage.tage);
    if (!tageV.length) throw new Error('Die Vorlage hat keine Trainingstage.');
    var plan = erstellePlan(W, Object.assign({}, kundeIn, { tage: Math.min(tageV.length, 6), split_wunsch: null, vorlage_kunde: null }));   // Devins eigene Vorlage ersetzt die Tage: Plan-Vorlage aus der App gilt dann nicht (02.12.2026), der Passungs-Check meldet das
    if (plan.status === 'stopp') return plan;
    var ctx = kontext(W, kundeIn), warn = [];
    if ((+kundeIn.level || 1) > ctx.level) warn.push('Level von ' + kundeIn.level + ' auf ' + ctx.level + ' gesenkt (Zielgruppe).');
    var maxK = krafttageGrenze(W, ctx), kraft = 0, tage = [];
    tageV.forEach(function (tv) {
      var name = String(tv.name || 'Tag ' + (tage.length + 1)).slice(0, 60);
      if (!tv.leicht && maxK != null && kraft >= maxK) { warn.push(name + ' weggelassen: höchstens ' + maxK + ' Krafttage pro Woche.'); return; }
      if (!tv.leicht) kraft++;
      var imTag = {};
      var uebungen = arr(tv.uebungen).map(function (u) {
        if (!u.eigen) {
          var ex = W.index[u.id];
          if (!ex) { warn.push(name + ': Übung „' + u.id + '“ gibt es nicht mehr.'); return null; }
          var gruende = uebungErlaubt(ex, ctx);
          if (imTag[ex.id]) gruende.push('doppelt');
          if (gruende.length) {
            var alt = alternativen(W, ctx, ex).filter(function (e) { return !imTag[e.id]; })[0];
            if (!alt) { warn.push(name + ': ' + ex.name + ' entfällt (' + gruende.join(', ') + ').'); return null; }
            warn.push(name + ': statt ' + ex.name + ' → ' + alt.name + ' (' + gruende.join(', ') + ').');
            u = Object.assign({}, u, { id: alt.id, wdh_manuell: false });
          }
          imTag[u.id] = true;
        }
        var pu = planUebung(W, ctx, u);
        if (pu && pu.hinweis) { warn.push(name + ': ' + pu.name + ': ' + pu.hinweis); delete pu.hinweis; }
        return pu;
      }).filter(Boolean);
      tage.push({ nr: tage.length + 1, typ: tv.leicht ? LEICHTER_TAG : 'eigen', name: name, leicht: !!tv.leicht, hinweis: tv.hinweis || '',
        aufwaermen: ctx.grenzen.we && ctx.grenzen.we.stufe.id !== 'aufbau' ? null : aufwaermenFuer(W, ctx.kunde, name.toLowerCase()), uebungen: uebungen });
    });
    if (+kundeIn.tage && +kundeIn.tage !== tage.length) warn.push('Die Vorlage hat ' + tage.length + ' Trainingstage, im Formular stehen ' + kundeIn.tage + '.');
    plan.tage = tage;
    plan.kunde.tage = tage.length;
    plan.split = { id: 'vorlage', name: vorlage.name || 'Eigene Vorlage', beschreibung: 'Aus einer Vorlage von Devin.' };
    plan.vorlage = { id: vorlage.id || null, name: vorlage.name || '' };
    plan.warnungen = uniq(warn);
    plan.status = plan.warnungen.length || plan.screening.anpassen.length || plan.zielgruppen.length ? 'angepasst' : 'ok';
    return planNachrechnen(W, plan);
  }
  // Startvorlagen für Anfänger, nur Maschinen. Nichts fest eingetragen: der Generator baut sie aus der
  // Wissensdatenbank für einen gesunden Erwachsenen (Gewicht, Größe, Alter wirken hier nur auf die Ernährung,
  // die nicht in die Vorlage kommt).
  function startVorlagen(W) {
    var ref = { name: 'Vorlage', alter: 30, geschlecht: 'maennlich', groesse_cm: 178, gewicht_kg: 75, ziel: 'muskelaufbau', level: 1,
      minuten_pro_einheit: 60, ort: 'gym', geraete: 'maschinen', beschwerden: ['keine'], screening: {} };
    return [2, 3].map(function (tage) {
      var v = vorlageAusPlan(erstellePlan(W, Object.assign({}, ref, { tage: tage })), 'Anfänger Ganzkörper ' + tage + 'x · nur Maschinen');
      v.id = 'dk_anfaenger_' + tage; v.dk = true;
      v.beschreibung = 'Level Einstieg, ' + tage + ' Tage pro Woche, Maschinen und Kabelzug. Aus der Wissensdatenbank.';
      return v;
    });
  }

  /* ---------- Hilfen ---------- */
  function uniq(a) { var s = {}; return a.filter(function (x) { if (!x || s[x]) return false; s[x] = 1; return true; }); }
  function fmt(n) { return (Math.round(n * 2) / 2).toString().replace('.', ','); }
  var MUSKEL_NAME = { brust: 'Brust', lat: 'Latissimus', oberer_ruecken: 'Oberer Rücken', trapez: 'Trapez',
    schulter_vorne: 'Vordere Schulter', schulter_seite: 'Seitliche Schulter', schulter_hinten: 'Hintere Schulter',
    bizeps: 'Bizeps', trizeps: 'Trizeps', unterarme: 'Unterarme', quadrizeps: 'Quadrizeps', beinbeuger: 'Beinbeuger',
    gesaess: 'Gesäß', adduktoren: 'Adduktoren', abduktoren: 'Abduktoren', waden: 'Waden', bauch: 'Bauch',
    seitlicher_rumpf: 'Seitlicher Rumpf', unterer_ruecken: 'Unterer Rücken', nacken: 'Nacken' };
  var MUSTER_NAME = { kniedominant: 'Kniebeuge-Muster', hueftdominant: 'Hüftstreckung', ausfallschritt: 'Ausfallschritt',
    horizontal_druecken: 'Drücken horizontal', vertikal_druecken: 'Drücken über Kopf', horizontal_ziehen: 'Rudern',
    vertikal_ziehen: 'Ziehen von oben', isolation_arme: 'Arme', isolation_schulter: 'Schulter isoliert',
    isolation_beine: 'Beine isoliert', rumpf_anti_extension: 'Rumpf (Anti-Extension)', rumpf_anti_rotation: 'Rumpf (Anti-Rotation)',
    rumpf_flexion: 'Bauch', tragen: 'Tragen', wade: 'Waden', reha_basis: 'Reha-Grundlagen', dehnen: 'Dehnen', cardio: 'Cardio', aufwaermen: 'Aufwärmen', nacken: 'Nacken-Gesundheit' };
  function muskelLesbar(m) { return MUSKEL_NAME[m] || m; }
  function musterLesbar(m) { return MUSTER_NAME[m] || m; }
  function typNameLesbar(t) {
    var m = { ganzkoerper: 'Ganzkörper', oberkoerper: 'Oberkörper', unterkoerper: 'Unterkörper', push: 'Push', pull: 'Pull', beine: 'Beine' };
    var p = t.split('_');
    return (m[p[0]] || p[0]) + (p[1] ? ' ' + p[1].toUpperCase() : '');
  }

  function indexiere(W) {
    W.index = {};
    W.uebungen.forEach(function (e) { W.index[e.id] = e; });
    return W;
  }

  /* Kontext für Tausch/Agent: dieselben Regeln wie beim Erstellen */
  function kontext(W, kundeIn) {
    var k = JSON.parse(JSON.stringify(kundeIn));
    k.level = +k.level || 1;
    var vpK = vorlagePlanVon(W, k);   // Plan-Vorlage: Ziel aus der Vorlage, wenn keins eingetragen ist (wie im Generator)
    if (vpK && !k.ziel && vpK.def.ziel) k.ziel = vpK.def.ziel;
    var scr = pruefeScreening(W, k);
    var gruppen = ermittleZielgruppen(W, k, scr.zielgruppen);
    var grenzen = einschraenkungen(W, k, gruppen, scr);
    k.level = Math.min(k.level, grenzen.levelMax);
    var ctx = { kunde: k, level: k.level, ausruestung: verfuegbareAusruestung(k), grenzen: grenzen, benutzt: {}, ausschluss: {}, liebling: {}, abdeckung: null,
      zielWdh: zielWdh(W, k, grenzen), ag: alterGrenzen(W, k.alter), vorlieben: W.regeln.vorlieben || {} };
    arr(k.ausschluss_ids).forEach(function (id) { ctx.ausschluss[id] = true; });
    arr(k.liebling_ids).forEach(function (id) { ctx.liebling[id] = true; });
    return ctx;
  }

  var API = {
    indexiere: indexiere,
    erstellePlan: erstellePlan,
    kontext: kontext,
    alternativen: function (W, kunde, id) { return alternativen(W, kontext(W, kunde), W.index[id]); },
    wechselDaten: wechselDaten,
    pruefeUebung: function (W, kunde, id) { return uebungErlaubt(W.index[id], kontext(W, kunde)); },
    intensitaet: function (W, kunde, id) { var c = kontext(W, kunde); return intensitaet(W, c.kunde, c.grenzen, W.index[id]); },
    pruefeQualitaet: pruefeQualitaet,
    // A-Lizenz-Checkliste (13.11.2026): prüft den aktuellen Plan, ändert nichts; Zähl-Helfer auch für app/pruefe-faelle.js
    planPruefen: planPruefen,
    passungPruefen: passungPruefen,   // Trainings-Agent (23.11.2026): passt der Plan zur Analyse?
    planVerbessern: planVerbessern,
    PRUEF_PUNKTE: PRUEF_PUNKTE,
    muskelTage: muskelTage,
    zugDruck: zugDruck,
    tageOhneUebung: tageOhneUebung,
    abbruchRegeln: abbruchRegeln,
    levelAusErfahrung: levelAusErfahrung,   // Vorlieben (14.11.2026): nur Vorschlag an Devin
    alterHinweise: alterHinweise,
    alterGrenzen: alterGrenzen,
    ernaehrung: ernaehrung,
    ernaehrungFuer: ernaehrungFuer,
    essWarnwortIn: essWarnwortIn,   // A-Lizenz 01.12.2026 (B43): Wächter Essstörung, auch für die Trainer-Seite
    nurDevinFragen: function (W, kunde) { var k = kunde || {}; return arr(W.sicherheit && W.sicherheit.screening).filter(function (f) { return f.nur_devin && frageAktiv(k, f) && ja(k, f.id); }).map(function (f) { return f.id; }); },
    // eigene Pläne und Vorlagen
    satzGrenze: function (W, kunde) { return satzGrenze(W, kontext(W, kunde)); },
    krafttageGrenze: function (W, kunde, ohneFreigabe) { return krafttageGrenze(W, kontext(W, kunde), ohneFreigabe); },
    krafttageFreigabeSperre: function (W, kunde) { return freigabeSperre(W, kunde); },
    planUebung: function (W, kunde, u) { return planUebung(W, kontext(W, kunde), u); },
    erlaubteUebungen: function (W, kunde) { var c = kontext(W, kunde); return W.uebungen.filter(function (e) { return uebungErlaubt(e, c).length === 0; }); },
    planNachrechnen: planNachrechnen,
    vorlageAusPlan: vorlageAusPlan,
    planAusVorlage: planAusVorlage,
    startVorlagen: startVorlagen,
    maschinenUebung: maschinenUebung,
    schlafStufe: schlafStufe,   // Schlaf wirkt im Plan (22.11.2026)
    dranbleibenStufe: dranbleibenStufe,   // vorsichtiger Start aus Bereitschaft und Hindernis (13.12.2026)
    nachfrageStufe: nachfrageStufe,   // Kurz nachgefragt in der Coaching-Anfrage: Warnzeichen und Hinweise an Devin (13.12.2026)
    LEICHTER_TAG: LEICHTER_TAG,
    frageAktiv: frageAktiv,
    bmi: bmi,
    muskelLesbar: muskelLesbar,
    musterLesbar: musterLesbar,
    LEVEL_NAME: LEVEL_NAME
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.DKEngine = API;
})(this);
