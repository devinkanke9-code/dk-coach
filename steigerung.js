// DK Coach — Steigerungs-Vorschlag (11.12.2026, Devins Fragekarte; Paket D:\DK-Coach\arbeit-steigerung).
// Beim nächsten Training derselben Übung steht das kg-Feld schon auf dem neuen Gewicht, darunter ein kurzer Grund (app.js zeigt es, auch im 3D-Gym).
// Dieses Modul rechnet nur: keine Seite, kein Speicher, kein Netz, kein Zufall. Alle Zahlen und Texte kommen als D von außen
// (steigerung-daten.js, gebaut aus wissen/daten/regeln_training.json → progression.app_vorschlag). Gerechnet wird in Hundertstel kg (ganze Zahlen).
// Nach oben nur, wenn nichts dagegen spricht (Schmerz, Notiz, Wochen-Check, verletzte Stelle, Einstieg, Entlastung); nach unten geht immer.

const ch = (kg) => Math.round(kg * 100);   // kg → Hundertstel (20 * 1.1 wäre sonst 22.000000000000004)
const zahl = (x) => {
  if (typeof x === 'number') return isFinite(x) ? x : null;
  if (typeof x === 'string' && x.trim() !== '') { const n = +x.replace(',', '.'); return isFinite(n) ? n : null; }
  return null;
};
// 2250 → „22,5“, 2125 → „21,25“, 2200 → „22“
export const kgText = (hu) => String(hu / 100).replace('.', ',');
const fuelle = (t, w) => String(t).replace(/\{([a-z]+)\}/g, (m, k) => (w[k] != null ? String(w[k]) : ''));
const bereich = (w) => {
  const a = (Array.isArray(w) ? w : [w]).map(zahl).filter((x) => x != null && x > 0);
  if (!a.length) return null;
  const lo = Math.min(...a), hi = Math.max(...a);
  return hi <= 1000 ? [lo, hi] : null;
};

// Wer steigert wie: aus dem Plan (pg vom Generator; alte Pläne ohne pg: Ziel z, Level l, Alter aus dem Essen-Teil e.ju/e.vj)
// alter: 'v' volljährig, 'j' unter 18, '' unbekannt (zählt wie unter 18). Sagt irgendetwas „unter 18“, gilt unter 18.
export function profil(p, D) {
  const pg = p && p.pg && typeof p.pg === 'object' ? p.pg : {}, e = p && p.e && typeof p.e === 'object' ? p.e : {};
  const ziel = typeof pg.z === 'string' && pg.z ? pg.z : typeof (p && p.z) === 'string' ? p.z : '';
  const level = Number.isInteger(pg.l) ? pg.l : Math.trunc(+(p && p.l)) || 0;
  const alter = pg.a === 'j' || e.ju === 1 ? 'j' : pg.a === 'v' || e.vj === 1 ? 'v' : '';
  const bekannt = typeof pg.m === 'string' && D.modelle.some((m) => m.id === pg.m);
  const modell = bekannt ? pg.m : ((D.modelle.find((m) => m.l.indexOf(level) >= 0) || {}).id || '');   // alte Pläne: Modell aus dem Level wie im Generator
  const normal = alter === 'v' && level >= D.normal.ab_level && D.normal.ziele.indexOf(ziel) >= 0;
  return { ziel, level, alter, modell, abgeleitet: !bekannt, normal };
}

// Trainings mit dieser Übung, neueste zuerst. Neue Trainings tragen die id (i), alte nur den Namen.
function treffer(verlauf, id, name) {
  const aus = [];
  for (const r of Array.isArray(verlauf) ? verlauf : []) {
    if (!r || typeof r !== 'object' || typeof r.s !== 'number' || !Array.isArray(r.u)) continue;
    const ue = r.u.find((x) => x && typeof x === 'object' && Array.isArray(x.z) && (x.i ? x.i === id : x.n === name));
    if (ue) aus.push({ r, ue });
  }
  return aus.sort((a, b) => b.r.s - a.r.s);
}
// Ein Training auswerten. mitKg: nur Sätze mit kg und Wdh zählen (sonst Sätze mit Wdh/Sekunden)
function auswerten(t, x, D, mitKg) {
  const ss = t.ue.z.filter(Array.isArray).map((s) => [zahl(s[0]), zahl(s[1])]).filter((s) => s[1] != null && s[1] >= 0 && (!mitKg || (s[0] != null && s[0] > 0)));
  const soll = Number.isInteger(t.ue.ps) && t.ue.ps > 0 ? t.ue.ps : x.saetze;
  const [lo, hi] = x.w;
  const basis = mitKg && ss.length ? ch(ss[0][0]) : null;
  const ganz = ss.length > 0 && ss.length >= soll;
  const wMin = ss.length ? Math.min(...ss.map((s) => s[1])) : 0;
  const nz = t.ue.nz && typeof t.ue.nz === 'object' ? t.ue.nz : null, k = nz && Array.isArray(nz.k) ? nz.k : [];
  const kgOk = !mitKg || ss.every((s) => ch(s[0]) >= basis);
  const mitte = Math.ceil((lo + hi) / 2);
  const viel = ganz && kgOk && wMin >= hi + D.viel.ueber;
  const oben = ganz && kgOk && (wMin >= hi || (k.indexOf('leicht') >= 0 && wMin >= mitte));
  const schwer = ganz && ss.filter((s) => s[1] < lo).length >= D.schwer.saetze;
  return { r: t.r, ss, n: ss.length, ganz, basis, wMin, oben, viel, schwer, nz };
}
// Warum heute nicht schwerer (oder ''): verletzte Stelle, Schmerz in der Notiz oder als Zahl, Wochen-Check, Entlastung, Einstieg, andere Notizen
function sperrGrund(x, D, gs) {
  const S = x.sperre || {}, T = D.texte;
  if (S.pause) return T.grund_pause;
  for (const g of gs) if (g.nz && x.notizSchmerz(g.nz)) return fuelle(T.grund_notiz, { name: x.notizName('zieht') });
  let sz = -1;
  for (const g of gs) if (Number.isInteger(g.r.sz)) sz = Math.max(sz, g.r.sz);
  for (const r of Array.isArray(x.verlauf) ? x.verlauf : []) if (r && Number.isInteger(r.sz) && typeof r.s === 'number' && x.jetzt - r.s < D.schmerz_tage * 864e5) sz = Math.max(sz, r.sz);
  if (sz > D.schmerz_bis) return fuelle(T.grund_schmerz, { sz, max: D.schmerz_max });
  if (S.bremse) return T.grund_bremse;
  if (S.phase === 'd') return fuelle(T.grund_entlastung, { phase: S.phaseText || '' });
  if (S.phase === 'e') return fuelle(T.grund_einstieg, { phase: S.phaseText || '' });
  for (const g of gs) {
    const k = g.nz && Array.isArray(g.nz.k) ? g.nz.k : [];
    const id = D.sperr_notizen.find((n) => k.indexOf(n) >= 0);
    if (id) return fuelle(T.grund_notiz, { name: x.notizName(id) });
  }
  return '';
}
// Wann zuletzt schwerer als im Training davor (ms) oder 0
function letzteSteigerung(liste, D, x) {
  const b = liste.map((t) => { const s = auswerten(t, x, D, true); return s.ss.length ? s.basis : null; });
  for (let i = 0; i < b.length - 1; i++) if (b[i] != null && b[i + 1] != null && b[i] > b[i + 1]) return liste[i].r.s;
  return 0;
}

/* Vorschlag für eine Übung zu Beginn des Trainings.
   x = { id, name, w (Bereich heute), sek, saetze (heute geplant), verlauf (Trainings), jetzt, profil (aus profil()),
         sperre: { pause, bremse, phase: 'e'|'a'|'d', phaseText }, notizSchmerz(nz), notizName(id) }
   Antwort: null (alles wie bisher) oder { art, text, kg?, alt? }. kg (Zahl) nur bei hoch, viel, zurueck, runter; alt = Gewicht vom letzten Mal. */
export function vorschlag(x, D) {
  if (!x || !D || !D.g) return null;
  const g = D.g[x.id];
  if (g == null || g === 'x') return null;
  const w = bereich(x.w);
  if (!w || !(x.saetze >= 1)) return null;
  const xx = Object.assign({}, x, { w });
  const mitKg = Array.isArray(g) && !x.sek;
  // Sekunden-Übungen ohne Gerät (Stütz, Halten): Varianten-Satz; mit Gerät (Tragen, Halten mit Hantel): kein Vorschlag, der Hebel-Satz passt dort nicht
  const varianteArt = x.sek ? (Array.isArray(g) ? '' : 'sek') : g === 'kw' ? 'kw' : g === 'b' ? 'band' : '';
  if (!mitKg && !varianteArt) return null;
  const liste = treffer(x.verlauf, x.id, x.name);
  if (!liste.length) return null;
  const g0 = auswerten(liste[0], xx, D, mitKg), g1 = liste[1] ? auswerten(liste[1], xx, D, mitKg) : null;
  if (!g0.ganz) return null;   // nicht alle geplanten Sätze eingetragen: kein Vorschlag
  const T = D.texte, sw = { s: g0.n, w: g0.wMin + (x.sek ? ' s' : ''), lo: w[0] };
  const sprung = mitKg ? D.sprung[D.geraete[g[0]]] : null;
  const minS = sprung ? ch(sprung[0]) : 0, maxS = sprung ? ch(sprung[1]) : 0;

  // Zu schwer: nach einem Sprung zurück, zweimal hintereinander 5–10 % runter
  if (g0.schwer) {
    if (!mitKg) return null;
    if (g1 && g1.basis != null && g0.basis > g1.basis) return { art: 'zurueck', kg: g1.basis / 100, alt: g0.basis / 100, text: fuelle(T.zurueck, Object.assign({ kg: kgText(g1.basis) }, sw)) };
    if (g1 && g1.schwer && g1.basis != null && g0.basis <= g1.basis) {
      const fuenf = g0.basis * D.schwer.runter[0] / 100;
      let minus = Math.max(minS, Math.ceil(fuenf / minS) * minS);
      if (minus > g0.basis * D.schwer.runter[1] / 100) minus = minS;   // leichte Gewichte: ein Gerätesprung (nach unten ist das sicher)
      const neu = g0.basis - minus;
      if (neu <= 0) return null;
      return { art: 'runter', kg: neu / 100, alt: g0.basis / 100, text: fuelle(T.runter, Object.assign({ minus: kgText(minus) }, sw)) };
    }
    return null;
  }
  if (!g0.oben && !g0.viel) return null;

  const pr = x.profil || {};
  const jung = pr.alter !== 'v';   // unter 18 oder Alter unbekannt: wie unter 18
  const vielFrei = g0.viel && !jung;   // Erwachsene, falsches Startgewicht: +10 % je Training, ohne Zwei-Trainings-Regel
  const vorsichtig = !vielFrei && !(pr.normal && !jung);
  const zweimal = !!(g1 && g1.ganz && (g1.oben || g1.viel) && (!mitKg || g1.basis === g0.basis));
  const grund = sperrGrund(xx, D, vorsichtig && zweimal ? [g0, g1] : [g0]);
  if (grund) return { art: 'gesperrt', text: fuelle(T.gesperrt, { grund }) };
  if (vorsichtig && !zweimal) return { art: 'noch', text: fuelle(T.noch_einmal, sw) };

  if (!mitKg) return { art: 'variante', text: fuelle(T.variante, Object.assign({ variante: D.variante[varianteArt] }, sw)) };

  const basis = g0.basis, grenze = Math.floor(basis * D.max_prozent / 100);
  if (vielFrei) {
    const plus = Math.max(minS, Math.floor(basis * D.viel.prozent / 100 / minS) * minS);
    if (plus > grenze) return { art: 'sammeln', text: fuelle(T.sammeln_viel, sw) };
    return { art: 'viel', kg: (basis + plus) / 100, alt: basis / 100, text: fuelle(T.viel, Object.assign({ plus: kgText(plus) }, sw)) };
  }
  if (minS > grenze) return { art: 'sammeln', text: fuelle(T.sammeln, sw) };
  if (vorsichtig) {
    const seit = letzteSteigerung(liste, D, xx);
    if (seit && x.jetzt - seit < D.tage * 864e5) return { art: 'woche', text: fuelle(T.woche, sw) };
    return { art: 'hoch', kg: (basis + minS) / 100, alt: basis / 100, text: fuelle(T.hoch2, Object.assign({ plus: kgText(minS) }, sw)) };
  }
  // normaler Sprung: Prozent-Obergrenze, abgerundet auf den Gerätesprung, mindestens der kleinste, höchstens der größte und nie über 10 %
  const pz = g[1] ? D.prozent.unten : D.prozent.oben;
  let plus = Math.floor(basis * pz / 100 / minS) * minS;
  plus = Math.min(maxS, Math.max(minS, plus));
  while (plus > grenze) plus -= minS;
  return { art: 'hoch', kg: (basis + plus) / 100, alt: basis / 100, text: fuelle(T.hoch, Object.assign({ plus: kgText(plus) }, sw)) };
}

// Zeile an Devin (Text und Trainer-Seite): Vorschlag und ob er genommen wurde (Gewicht im ersten Satz)
export function devinZeile(u, D) {
  const vs = u && typeof u.vs === 'number' && isFinite(u.vs) ? u.vs : null;   // nur Zahlen, wie die Trainer-Seite
  if (vs == null || !(vs > 0 && vs <= 1000) || !D) return '';
  const z0r = Array.isArray(u.z) && Array.isArray(u.z[0]) && typeof u.z[0][0] === 'number' && isFinite(u.z[0][0]) ? u.z[0][0] : null, z0 = z0r != null && z0r > 0 && z0r <= 1000 ? z0r : null, kg = kgText(ch(vs));
  if (z0 == null) return fuelle(D.texte.devin_leer, { kg });
  return ch(z0) === ch(vs) ? fuelle(D.texte.devin, { kg }) : fuelle(D.texte.devin_anders, { kg, ist: kgText(ch(z0)) });
}
