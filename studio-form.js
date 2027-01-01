// DK Coach — Form des DK Studios (26.12.2026, Devin: „wirklich 1:1 eine Kopie bauen, wo man reinfliegt“). Vorlage sind seine acht Konzeptbilder (start/konzept-1 bis -8).
// Hier steht nur die Form: Flächen mit Platz im Licht-Bild und Gegenstände (Geräte, Pflanzen, Möbel) mit einem Lichtpunkt je Ecke. Kein Bildschirm, kein Zustand.
// Das Licht (start/studio-licht-*.webp) ist vorher ausgerechnet, einmal für die Nacht, einmal für den Abend. Wer hier eine Fläche oder einen Gegenstand ändert,
// verschiebt die Plätze im Licht-Bild: danach muss das Licht neu gerechnet werden (LICHT.stand unten vergleicht studio3d.js mit dem Bild).
// Maße in Metern: x nach rechts, y nach oben, z zum Betrachter vor der Tür. Die Fassade steht bei z = 0, die Halle geht nach hinten (−z) zum Meer.

const V = {
  plus: (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  minus: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  kreuz: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  punkt: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  lang: (a) => Math.hypot(a[0], a[1], a[2]),
  eins: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
};
// Stoffe: f = Farbe (linear), glanz 0…0,5 = Spiegelung wie Stein oder Lack, 1 = Metall. bild = Muster aus studio3d.js, je = Meter je Musterbild. leucht = eigenes Licht (Nacht, Abend)
export const STOFFE = {
  boden: { f: [0.034, 0.039, 0.049], glanz: 0.5, bild: 'platten', je: [2.4, 2.4] },
  erde: { f: [0.105, 0.090, 0.072], glanz: 0, bild: 'erde', je: [3, 3] },
  weg: { f: [0.064, 0.069, 0.079], glanz: 0.22, bild: 'platten', je: [2.4, 2.4] },
  decke: { f: [0.092, 0.088, 0.088], glanz: 0, bild: 'platten', je: [5, 5] },
  dach: { f: [0.070, 0.070, 0.075], glanz: 0.05, bild: 'platten', je: [3, 3] },
  fassade: { f: [0.060, 0.060, 0.066], glanz: 0.16, bild: 'beton', je: [3, 3] },
  wand: { f: [0.075, 0.072, 0.072], glanz: 0.04, bild: 'beton', je: [4, 4] },
  rahmen: { f: [0.022, 0.022, 0.024], glanz: 0.2 },
  bronze: { f: [0.50, 0.325, 0.165], glanz: 1, bild: 'gebuerstet', je: [2, 2], rau: 3.4 },
  gold: { f: [0.72, 0.47, 0.19], glanz: 1, rau: 1.4 },
  logo: { f: [0.72, 0.47, 0.19], glanz: 1 }, creme: { f: [0.52, 0.45, 0.36], glanz: 0.02 }, taupe: { f: [0.23, 0.185, 0.155], glanz: 0.06 }, scheibe: { f: [0.046, 0.045, 0.047], glanz: 0.22 },   // DK-Zeichen und Zahlen; eigener Stoff, damit eine Seite sie anders färben kann (rundgang/farben.js)
  lamelle: { f: [0.085, 0.076, 0.072], glanz: 0.05, bild: 'lamellen', je: [0.96, 2.4] },
  braun: { f: [0.115, 0.074, 0.050], glanz: 0.05, bild: 'lamellen', je: [0.96, 2.4] },
  holz: { f: [0.38, 0.255, 0.145], glanz: 0.03, bild: 'lamellen', je: [0.8, 2.4] },
  bank: { f: [0.30, 0.195, 0.110], glanz: 0.05, bild: 'bretter', je: [2.4, 0.42] },
  marmor: { f: [0.050, 0.050, 0.056], glanz: 0.34, bild: 'marmor', je: [2.6, 2.6] },
  spind: { f: [0.092, 0.086, 0.083], glanz: 0.14, bild: 'beton', je: [1.6, 3] },
  led: { f: [0, 0, 0], glanz: 0, leucht: [[13, 7.9, 3.4], [13, 7.8, 3.3]] },
  strahler: { f: [0, 0, 0], glanz: 0, leucht: [[78, 48, 21], [40, 25, 11]] },
  ledDecke: { f: [0, 0, 0], glanz: 0, leucht: [[14.5, 11.2, 7.8], [11, 8.4, 5.7]] },
  lampe: { f: [0, 0, 0], glanz: 0, leucht: [[16, 11, 6], [12, 7.6, 3.8]] }
};
// Maße des Hauses
export const HAUS = { x0: -7.4, x1: 13, z1: -35.5, decke: 6.4, galerie: 3.7, galX: 5, treppe: { x0: 7, x1: 9.2, z0: -4.5, n: 20, tritt: 0.3 }, gang: { x0: 6.6, x1: 10.4, z0: -13.5, z1: -26, h: 3.05 }, sauna: { x0: 10.5, x1: 12.95, z0: -17.4, z1: -21.7, h: 2.9 } };

const klemm = (x) => Math.min(1, Math.max(0, x));
export function studioForm(THREE) {
  let same = 20261226;
  const zuf = (a = 0, b = 1) => { same = (same * 16807) % 2147483647; return a + (b - a) * same / 2147483647; };
  const flaechen = [], glas = [], gegen = { ort: [], normal: [], farbe: [], glanz: [], index: [] };

  /* ---------- Flächen ---------- */
  // Gitter aus (nx+1)·(ny+1) Punkten; dichte = Lichtpunkte je Meter
  const gitter = (punkte, nx, ny, stoff, o = {}) => {
    const lu = [], lv = []; let U = 0, T = 0; lu.push(0); lv.push(0);
    for (let i = 1; i <= nx; i++) { U += V.lang(V.minus(punkte[i], punkte[i - 1])); lu.push(U); }
    for (let j = 1; j <= ny; j++) { T += V.lang(V.minus(punkte[j * (nx + 1)], punkte[(j - 1) * (nx + 1)])); lv.push(T); }
    const d = (o.dichte || 9) * 1.5, stufe = (m) => Math.max(2, Math.min(o.max || 520, Math.ceil(m * d) + 1));
    flaechen.push({ punkte, nx, ny, stoff, lu, lv, lb: stufe(U), lh: stufe(T), teil: o.teil || 'haus', uv0: o.uv0 || null, dreh: !!o.dreh });
  };
  const q = (o, u, v, stoff, opt) => gitter([o, V.plus(o, u), V.plus(o, v), V.plus(V.plus(o, u), v)], 1, 1, stoff, opt);
  // Kiste mit den genannten Seiten: x/X links/rechts, y/Y unten/oben, z/Z hinten/vorn
  const kiste = (x0, y0, z0, x1, y1, z1, stoff, seiten = 'xXyYzZ', opt) => {
    const b = x1 - x0, h = y1 - y0, t = z1 - z0;
    if (seiten.includes('Z')) q([x0, y0, z1], [b, 0, 0], [0, h, 0], stoff, opt);
    if (seiten.includes('z')) q([x1, y0, z0], [-b, 0, 0], [0, h, 0], stoff, opt);
    if (seiten.includes('X')) q([x1, y0, z1], [0, 0, -t], [0, h, 0], stoff, opt);
    if (seiten.includes('x')) q([x0, y0, z0], [0, 0, t], [0, h, 0], stoff, opt);
    if (seiten.includes('Y')) q([x0, y1, z1], [b, 0, 0], [0, 0, -t], stoff, opt);
    if (seiten.includes('y')) q([x0, y0, z0], [b, 0, 0], [0, 0, t], stoff, opt);
  };
  const scheibe = (o, u, v) => glas.push([o, u, v]);

  /* ---------- Gegenstände ---------- */
  let lage = { x: 0, y: 0, z: 0, c: 1, s: 0, m: 1 };
  const stell = (x, y, z, w = 0, m = 1) => { lage = { x, y, z, c: Math.cos(w), s: Math.sin(w), m }; };
  const ort = (p) => [lage.x + (p[0] * lage.c + p[2] * lage.s) * lage.m, lage.y + p[1] * lage.m, lage.z + (p[2] * lage.c - p[0] * lage.s) * lage.m];
  const richt = (n) => V.eins([n[0] * lage.c + n[2] * lage.s, n[1], n[2] * lage.c - n[0] * lage.s]);
  const ecke = (p, n, f, g) => { const i = gegen.ort.length / 3; gegen.ort.push(...ort(p)); gegen.normal.push(...richt(n)); gegen.farbe.push(...f); gegen.glanz.push(g); return i; };
  const viereck = (a, b, c, d, f, g) => { const n = V.eins(V.kreuz(V.minus(b, a), V.minus(d, a))), i = [a, b, c, d].map((p) => ecke(p, n, f, g)); gegen.index.push(i[0], i[1], i[2], i[0], i[2], i[3]); };
  const SCHWARZ = [0.046, 0.045, 0.047], POLSTER = [0.050, 0.047, 0.046], GRAU = [0.10, 0.10, 0.105], GOLD = STOFFE.gold.f, LOGO = STOFFE.logo.f, LOGO_G = STOFFE.logo.glanz, CREME = STOFFE.creme.f, TAUPE = STOFFE.taupe.f;
  // Balken von p nach q mit Querschnitt b × h (auch schräg)
  const balken = (p, r, b, h, f = SCHWARZ, g = 0.3) => {
    const z = V.eins(V.minus(r, p)), hilf = Math.abs(z[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], x = V.eins(V.kreuz(hilf, z)), y = V.kreuz(z, x);
    const e = (o, i, j) => V.plus(V.plus(o, x, i * b / 2), y, j * h / 2);
    const A = [e(p, -1, -1), e(p, 1, -1), e(p, 1, 1), e(p, -1, 1)], B = [e(r, -1, -1), e(r, 1, -1), e(r, 1, 1), e(r, -1, 1)];
    for (let i = 0; i < 4; i++) { const k = (i + 1) % 4; viereck(A[i], A[k], B[k], B[i], f, g); }
    viereck(A[3], A[2], A[1], A[0], f, g); viereck(B[0], B[1], B[2], B[3], f, g);
  };
  const block = (x, y, z, b, h, t, f, g) => balken([x, y, z - t / 2], [x, y, z + t / 2], b, h, f, g);
  // Zylinder von p nach r, oben und unten zu; ra/rb = Radien
  const rolle = (p, r, ra, rb, f, g, n = 12, deckel = true) => {
    const z = V.eins(V.minus(r, p)), hilf = Math.abs(z[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], x = V.eins(V.kreuz(hilf, z)), y = V.kreuz(z, x), I = [];
    const am = (o, w, rad) => V.plus(V.plus(o, x, Math.cos(w) * rad), y, Math.sin(w) * rad);
    for (let i = 0; i <= n; i++) { const w = i / n * 2 * Math.PI, no = V.plus(V.plus([0, 0, 0], x, Math.cos(w)), y, Math.sin(w)); I.push([ecke(am(p, w, ra), no, f, g), ecke(am(r, w, rb), no, f, g)]); }
    for (let i = 0; i < n; i++) gegen.index.push(I[i][0], I[i + 1][0], I[i + 1][1], I[i][0], I[i + 1][1], I[i][1]);
    if (deckel) for (const [o, no, rad, vor] of [[p, V.eins(V.minus(p, r)), ra, false], [r, z, rb, true]]) {
      if (rad < 0.004) continue;
      const m = ecke(o, no, f, g), k = []; for (let i = 0; i <= n; i++) k.push(ecke(am(o, i / n * 2 * Math.PI, rad), no, f, g));
      for (let i = 0; i < n; i++) gegen.index.push(m, vor ? k[i] : k[i + 1], vor ? k[i + 1] : k[i]);
    }
  };
  // Drehkörper um die y-Achse: Profil [[Radius, Höhe], …] von unten nach oben
  const vase = (x, y, z, profil, f, g, n = 18) => {
    const R = profil.map(([r, h], i) => { const a = profil[Math.max(0, i - 1)], b = profil[Math.min(profil.length - 1, i + 1)], dr = b[0] - a[0], dh = b[1] - a[1], l = Math.hypot(dr, dh) || 1; const reihe = [];
      for (let k = 0; k <= n; k++) { const w = k / n * 2 * Math.PI, c = Math.cos(w), s = Math.sin(w); reihe.push(ecke([x + c * r, y + h, z + s * r], [c * dh / l, -dr / l, s * dh / l], f, g)); } return reihe; });
    for (let i = 0; i + 1 < R.length; i++) for (let k = 0; k < n; k++) gegen.index.push(R[i][k], R[i + 1][k], R[i + 1][k + 1], R[i][k], R[i + 1][k + 1], R[i][k + 1]);
  };
  // Polster mit runden Kanten (R = Rundung), nach hinten gekippt um neig
  const polster = (x, y, z, b, h, t, f, g = 0.12, neig = 0, R = Math.min(0.05, h * 0.46)) => {
    const c = Math.cos(neig), s = Math.sin(neig), dreh = (j, k) => [j * c - k * s, j * s + k * c], reihen = [];
    for (let i = 0; i < 6; i++) { const w = (i < 3 ? i - 2 : i - 3) * Math.PI / 4, hoch = (i < 3 ? -h / 2 + R : h / 2 - R) + Math.sin(w) * R, r = Math.cos(w) * R, reihe = [];
      for (let e = 0; e < 4; e++) for (let k = 0; k < 4; k++) { const a = (e + k / 3) * Math.PI / 2, mx = (e === 0 || e === 3 ? 1 : -1) * (b / 2 - R), mz = (e < 2 ? 1 : -1) * (t / 2 - R), [oy, oz] = dreh(hoch, mz + Math.sin(a) * r), [ny, nz] = dreh(Math.sin(w), Math.sin(a) * Math.cos(w)); reihe.push(ecke([x + mx + Math.cos(a) * r, y + oy, z + oz], [Math.cos(a) * Math.cos(w), ny, nz], f, g)); }
      reihen.push(reihe); }
    for (let i = 0; i < 5; i++) for (let k = 0; k < 16; k++) { const l = (k + 1) % 16; gegen.index.push(reihen[i][k], reihen[i + 1][k], reihen[i + 1][l], reihen[i][k], reihen[i + 1][l], reihen[i][l]); }
    for (const [i, v] of [[5, 1], [0, -1]]) { const [oy, oz] = dreh(v * h / 2, 0), [ny, nz] = dreh(v, 0), m = ecke([x, y + oy, z + oz], [0, ny, nz], f, g); for (let k = 0; k < 16; k++) { const l = (k + 1) % 16; gegen.index.push(m, reihen[i][v > 0 ? l : k], reihen[i][v > 0 ? k : l]); } }
  };

  /* ---------- DK aus Gold: schmale Antiqua wie auf den Bildern, das K sitzt tiefer und greift in den Bogen des D ---------- */
  const dkFormen = (() => {
    const s = 0.14, p = (x, y) => [x + y * s * 0.55, y];   // leicht nach rechts geneigt
    const linie = (l) => { const f = new THREE.Shape(); l.forEach(([x, y], i) => { const a = p(x, y); if (i) f.lineTo(a[0], a[1]); else f.moveTo(a[0], a[1]); }); return f; };
    const bogen = (x0, y0, c1x, c1y, c2x, c2y, x1, y1) => { const l = []; for (let i = 1; i <= 12; i++) { const t = i / 12, u = 1 - t; l.push([u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x1, u * u * u * y0 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y1]); } return l; };
    const D = linie([[0, 0], [0.42, 0], ...bogen(0.42, 0, 0.8, 0, 0.98, 0.2, 0.98, 0.5), ...bogen(0.98, 0.5, 0.98, 0.8, 0.8, 1, 0.42, 1), [0, 1], [0, 0.965], [0.13, 0.94], [0.13, 0.06], [0, 0.035]]);
    const loch = linie([[0.28, 0.05], [0.28, 0.95], [0.4, 0.95], ...bogen(0.4, 0.95, 0.66, 0.95, 0.78, 0.76, 0.78, 0.5), ...bogen(0.78, 0.5, 0.78, 0.24, 0.66, 0.05, 0.4, 0.05)]); D.holes.push(new THREE.Path(loch.getPoints()));
    const k = (l) => linie(l.map(([x, y]) => [x + 0.74, y - 0.3]));
    return [D, k([[0, 0], [0.36, 0], [0.36, 0.035], [0.25, 0.06], [0.25, 0.94], [0.36, 0.965], [0.36, 1], [0, 1], [0, 0.965], [0.1, 0.94], [0.1, 0.06], [0, 0.035]]),
      k([[0.25, 0.38], [0.36, 0.5], [0.74, 0.94], [0.62, 0.965], [0.62, 1], [0.95, 1], [0.95, 0.965], [0.82, 0.94], [0.25, 0.3]]),
      k([[0.36, 0.5], [0.5, 0.62], [0.86, 0.08], [1.0, 0.035], [1.0, 0], [0.62, 0], [0.62, 0.035], [0.69, 0.07]])];
  })();
  // o = Mitte, rechts/hoch = Richtungen, groesse = Höhe des D, tiefe = Dicke (0 = flach aufgedruckt)
  const dk = (o, rechts, hoch, groesse, tiefe = 0) => {
    const r = V.eins(rechts), u = V.eins(hoch), n = V.kreuz(r, u), P = (x, y, t) => V.plus(V.plus(V.plus(o, r, (x - 0.92) * groesse), u, (y - 0.36) * groesse), n, t);
    for (const f of dkFormen) {
      const { shape, holes } = f.extractPoints(1), netz = THREE.ShapeUtils.triangulateShape(shape, holes), alle = [shape, ...holes].flat();
      const i0 = alle.map((a) => ecke(P(a.x, a.y, tiefe + 0.004), n, LOGO, LOGO_G)); const recht = THREE.ShapeUtils.isClockWise(shape);
      netz.forEach(([a, b, c]) => gegen.index.push(i0[a], i0[b], i0[c]));
      if (tiefe) [shape, ...holes].forEach((ring) => ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if (Math.hypot(a.x - b.x, a.y - b.y) < 1e-6) return; const l = [P(a.x, a.y, 0), P(b.x, b.y, 0), P(b.x, b.y, tiefe), P(a.x, a.y, tiefe)]; if (recht) l.reverse(); viereck(l[0], l[1], l[2], l[3], LOGO, LOGO_G); }));
    }
  };

  // Zahlen und Buchstaben als dünne Striche (20 KG auf den Scheiben)
  const ZEICHEN = { 0: [[0.1, 0, 0.5, 0, 0.6, 0.15, 0.6, 0.85, 0.5, 1, 0.1, 1, 0, 0.85, 0, 0.15, 0.1, 0]], 1: [[0.1, 0.8, 0.35, 1, 0.35, 0]], 2: [[0, 0.85, 0.1, 1, 0.5, 1, 0.6, 0.85, 0.6, 0.62, 0, 0, 0.6, 0]], K: [[0, 0, 0, 1], [0.6, 1, 0, 0.42], [0.18, 0.58, 0.6, 0]], G: [[0.6, 0.85, 0.5, 1, 0.1, 1, 0, 0.85, 0, 0.15, 0.1, 0, 0.5, 0, 0.6, 0.15, 0.6, 0.48, 0.34, 0.48]] };
  const schrift = (o, rechts, hoch, groesse, text) => { const n = V.kreuz(rechts, hoch); [...text].forEach((c, i) => (ZEICHEN[c] || []).forEach((l) => { for (let k = 0; k + 3 < l.length; k += 2) { const P = (x, y) => V.plus(V.plus(V.plus(o, rechts, (x + (i - text.length / 2) * 0.86) * groesse), hoch, y * groesse), n, 0.003), a = P(l[k], l[k + 1]), b = P(l[k + 2], l[k + 3]), d = V.eins(V.minus(b, a)), q = V.kreuz(n, d), w = groesse * 0.075; viereck(V.plus(a, q, -w), V.plus(b, q, -w), V.plus(b, q, w), V.plus(a, q, w), LOGO, LOGO_G); } })); };

  /* ---------- Pflanzen ---------- */
  const blatt = (p, d, l, b, f, knick = 0.25) => {   // schmales Blatt aus zwei Dreiecken, nach oben gewölbt
    const r = V.eins(V.kreuz(d, [0.01, 1, 0.02])), m = V.plus(p, d, l * 0.5), e = V.plus(V.plus(p, d, l), [0, -1, 0], l * knick * 0.4), no = V.eins(V.plus(V.kreuz(r, d), [0, 1, 0], 0.6));
    const a = ecke(p, no, f, 0.08), x = ecke(V.plus(m, r, b), no, f, 0.08), y = ecke(V.plus(m, r, -b), no, f, 0.08), s = ecke(e, no, f, 0.08); gegen.index.push(a, x, y, x, s, y);
  };
  const ton = (f, v = 0.25) => { const k = zuf(1 - v, 1 + v); return [f[0] * k, f[1] * k, f[2] * k]; };
  const agave = (x, z, m) => { stell(x, 0, z, zuf(0, 6), m);
    for (let i = 0; i < 30; i++) { const w = i * 2.4, h = 0.25 + 1.15 * (i / 30), d = V.eins([Math.cos(w) * Math.cos(h), Math.sin(h), Math.sin(w) * Math.cos(h)]), l = 0.75 + zuf(0, 0.25), r = V.eins(V.kreuz(d, [0, 1, 0])), f = ton([0.12, 0.20, 0.165], 0.2);
      const n = V.kreuz(r, d), pu = V.plus([0, 0.05, 0], d, 0.05), mi = V.plus(V.plus([0, 0.05, 0], d, l * 0.45), n, -0.015), sp = V.plus(V.plus([0, 0.05, 0], d, l), [0, 1, 0], 0.06), b = 0.075;
      const A = ecke(V.plus(pu, r, 0.05), n, f, 0.12), B = ecke(V.plus(pu, r, -0.05), n, f, 0.12), C = ecke(V.plus(mi, r, b), V.eins(V.plus(n, r, -0.5)), f, 0.12), D = ecke(V.plus(mi, r, -b), V.eins(V.plus(n, r, 0.5)), f, 0.12), S = ecke(sp, n, f.map((q) => q * 1.5), 0.12);
      gegen.index.push(A, C, D, A, D, B, C, S, D); } };
  const gras = (x, z, m) => { stell(x, 0, z, 0, m); for (let i = 0; i < 46; i++) { const w = zuf(0, 6.3), h = zuf(0.75, 1.45); blatt([Math.cos(w) * 0.06, 0, Math.sin(w) * 0.06], V.eins([Math.cos(w) * Math.cos(h), Math.sin(h), Math.sin(w) * Math.cos(h)]), zuf(0.55, 0.95), 0.011, ton([0.42, 0.35, 0.17]), 0.7); } };
  const laub = (x, y, z, rx, ry, n, f, l = 0.13, b = 0.03) => { for (let i = 0; i < n; i++) { const w = zuf(0, 6.3), h = Math.asin(zuf(-0.7, 1)), r = Math.cbrt(zuf(0.35, 1)), p = [x + Math.cos(w) * Math.cos(h) * rx * r, y + Math.sin(h) * ry * r, z + Math.sin(w) * Math.cos(h) * rx * r]; blatt(p, V.eins([Math.cos(w) + zuf(-0.8, 0.8), zuf(-0.2, 1), Math.sin(w) + zuf(-0.8, 0.8)]), l * zuf(0.7, 1.3), b, ton(f, 0.4), 0.3); } };
  const busch = (x, z, m, f = [0.16, 0.20, 0.06]) => { stell(x, 0, z, 0, m); laub(0, 0.32, 0, 0.55, 0.42, 150, f, 0.16, 0.036); };
  const olive = (x, y, z, m, n = 420) => { stell(x, y, z, zuf(0, 6), m); const HOLZ = [0.10, 0.075, 0.055], G = [0.175, 0.19, 0.075]; rolle([0, 0, 0], [0.06, 0.8, 0], 0.075, 0.05, HOLZ, 0.02, 7, false);
    for (let i = 0; i < 6; i++) { const w = i * 1.05 + zuf(0, 0.5), e = [Math.cos(w) * zuf(0.35, 0.65), zuf(1.35, 1.95), Math.sin(w) * zuf(0.35, 0.65)]; rolle([0.06, zuf(0.55, 0.8), 0], e, 0.032, 0.012, HOLZ, 0.02, 5, false); laub(e[0], e[1], e[2], 0.46, 0.36, n / 6 | 0, G, 0.17, 0.028); } };
  const fels = (x, z, m, platt = 0.62, f = [0.19, 0.185, 0.18]) => { stell(x, 0, z, zuf(0, 6), m); const n = 12, k = 7, R = []; for (let j = 0; j <= k; j++) { const h = -0.3 + 1.87 * j / k, reihe = []; for (let i = 0; i <= n; i++) { const w = (i % n) / n * 6.283, r = 1 + 0.16 * Math.sin(w * 3 + j * 1.3 + x) + 0.1 * Math.sin(w * 5 - j * 2 + z), p = [Math.cos(w) * Math.cos(h) * r, Math.sin(h) * r * platt, Math.sin(w) * Math.cos(h) * r]; reihe.push(ecke(p, V.eins([p[0], p[1] / platt / platt, p[2]]), f, 0.03)); } R.push(reihe); }
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) gegen.index.push(R[j][i], R[j + 1][i], R[j + 1][i + 1], R[j][i], R[j + 1][i + 1], R[j][i + 1]); };
  const zweige = (x, y, z, m) => { stell(x, y, z, zuf(0, 6), m); for (let i = 0; i < 9; i++) { const w = i * 0.7 + zuf(0, 0.3), a = zuf(0.12, 0.42), l = zuf(0.65, 1), e = [Math.cos(w) * Math.sin(a) * l * 1.5, Math.cos(a) * l, Math.sin(w) * Math.sin(a) * l * 1.5]; rolle([0, 0, 0], e, 0.008, 0.004, [0.1, 0.07, 0.04], 0.02, 4, false);
    for (let k = 3; k < 13; k++) for (const s of [-1, 1]) { const t = k / 12, p = [e[0] * t, e[1] * t, e[2] * t]; blatt(p, V.eins([Math.cos(w + s) * 0.8, 0.7, Math.sin(w + s) * 0.8]), zuf(0.09, 0.15), 0.016, ton([0.26, 0.28, 0.10], 0.3)); } } };

  /* ---------- Geräte: schwarzer Stahl, goldene Bolzen, DK auf Polstern und Scheiben ---------- */
  const scheibeG = (x, y, z, r, dicke, logo, kg) => { rolle([x - dicke / 2, y, z], [x + dicke / 2, y, z], r, r, STOFFE.scheibe.f, STOFFE.scheibe.glanz, 22); const s = x > 0 ? 1 : -1; rolle([x + s * dicke / 2, y, z], [x + s * (dicke / 2 + 0.012), y, z], r * 0.93, r * 0.9, [0.045, 0.045, 0.048], 0.3, 22);
    rolle([x + s * dicke / 2, y, z], [x + s * (dicke / 2 + 0.05), y, z], 0.035, 0.03, GOLD, 1, 10); if (logo) dk([x + s * (dicke / 2 + 0.013), y + r * 0.56, z], [0, 0, -s], [0, 1, 0], r * 0.24); if (kg) schrift([x + s * (dicke / 2 + 0.013), y - r * 0.66, z], [0, 0, -s], [0, 1, 0], r * 0.15, kg); };
  const bolzen = (x, y, z) => rolle([x, y, z], [x, y, z + 0.018], 0.014, 0.012, GOLD, 1, 6);
  const hantelbank = (x, z, w) => { stell(x, 0, z, w); balken([0, 0.1, 0.75], [0, 0.32, -0.45], 0.08, 0.1); block(0, 0.045, 0.78, 0.6, 0.07, 0.09, SCHWARZ, 0.3); block(0, 0.045, -0.62, 0.66, 0.07, 0.09, SCHWARZ, 0.3); balken([0, 0.06, -0.6], [0, 0.42, -0.1], 0.07, 0.09); balken([0, 0.08, 0.75], [0, 0.42, 0.42], 0.07, 0.08);
    polster(0, 0.46, 0.42, 0.34, 0.085, 0.52, POLSTER); polster(0, 0.83, -0.24, 0.31, 0.085, 0.86, POLSTER, 0.12, 0.98); const a = 0.98; dk([0, 1.03, -0.29], [1, 0, 0], [0, Math.sin(a), -Math.cos(a)], 0.1); for (const s of [-1, 1]) { rolle([s * 0.33, 0.045, 0.78], [s * 0.36, 0.045, 0.78], 0.034, 0.034, GOLD, 1, 8); bolzen(s * 0.2, 0.05, 0.826); } };
  const rack = (x, z, w) => { stell(x, 0, z, w); for (const a of [-1, 1]) { for (const b of [-0.62, 0.62]) balken([a * 0.62, 0, b], [a * 0.62, 2.45, b], 0.085, 0.085); balken([a * 0.62, 2.4, -0.62], [a * 0.62, 2.4, 0.62], 0.075, 0.075); balken([a * 0.62, 0.05, -0.75], [a * 0.62, 0.05, 0.95], 0.08, 0.08); balken([a * 0.62, 0.9, -0.62], [a * 0.62, 0.9, 0.62], 0.05, 0.05);
      for (const y of [0.55, 1.05, 1.5]) { rolle([a * 0.66, y, -0.62], [a * 0.92, y, -0.62], 0.024, 0.024, GRAU, 0.4, 8); scheibeG(a * 0.78, y, -0.62, y < 1.4 ? 0.22 : 0.17, 0.1, true); } scheibeG(a * 0.98, 1.32, 0.7, 0.225, 0.06, true); scheibeG(a * 1.06, 1.32, 0.7, 0.2, 0.045, true); for (const y of [0.4, 1.0, 1.6, 2.2]) bolzen(a * 0.62, y, 0.663); balken([a * 0.62, 1.24, 0.66], [a * 0.62, 1.24, 0.8], 0.05, 0.04, GOLD, 1); }
    balken([-0.62, 2.4, -0.62], [0.62, 2.4, -0.62], 0.075, 0.075); rolle([-0.62, 2.4, 0.62], [0.62, 2.4, 0.62], 0.03, 0.03, GRAU, 0.45, 8); balken([-0.62, 0.05, -0.62], [0.62, 0.05, -0.62], 0.08, 0.08); rolle([-1.12, 1.32, 0.7], [1.12, 1.32, 0.7], 0.016, 0.016, GRAU, 0.5, 8); block(0, 2.2, -0.62, 0.5, 0.2, 0.05, SCHWARZ, 0.3); dk([0, 2.2, -0.594], [1, 0, 0], [0, 1, 0], 0.11); };
  const presse = (x, z, w) => { stell(x, 0, z, w); for (const a of [-1, 1]) { balken([a * 0.4, 0.05, -0.95], [a * 0.4, 0.05, 0.85], 0.1, 0.1); balken([a * 0.4, 0.05, -0.85], [a * 0.4, 1.72, -0.5], 0.1, 0.12); balken([a * 0.4, 1.66, -0.55], [a * 0.44, 0.1, 0.72], 0.09, 0.13); balken([a * 0.52, 1.5, -0.62], [a * 0.52, 0.98, 0.42], 0.07, 0.09); rolle([a * 0.5, 0.98, 0.4], [a * 0.24, 1.0, 0.5], 0.024, 0.024, GRAU, 0.4, 8);
      rolle([a * 0.44, 1.18, -0.25], [a * 0.98, 1.18, -0.25], 0.026, 0.026, GRAU, 0.5, 8); for (const [o, r] of [[0.66, 0.3], [0.74, 0.3], [0.82, 0.3], [0.9, 0.29]]) scheibeG(a * o, 1.18, -0.25, r, 0.06, o > 0.85, o > 0.85 && '20 KG'); for (const [o, r] of [[0.62, 0.23], [0.7, 0.23]]) scheibeG(a * o, 0.55, -0.62, r, 0.055, o > 0.65, o > 0.65 && '10 KG'); for (const y of [0.3, 0.9, 1.4]) bolzen(a * 0.4, y, -0.62); rolle([a * 0.4, 0.05, 0.85], [a * 0.4, 0.05, 0.88], 0.03, 0.03, GOLD, 1, 8); }
    balken([-0.4, 1.68, -0.52], [0.4, 1.68, -0.52], 0.09, 0.1); balken([-0.4, 0.05, 0.6], [0.4, 0.05, 0.6], 0.08, 0.08); balken([0, 0.05, 0.6], [0, 0.42, 0.42], 0.08, 0.09); polster(0, 0.48, 0.38, 0.36, 0.09, 0.46, POLSTER); polster(0, 0.92, -0.05, 0.34, 0.09, 0.88, POLSTER, 0.12, 1.12); dk([0, 1.14, -0.075], [1, 0, 0], [0, Math.sin(1.12), -Math.cos(1.12)], 0.12); };
  const turm = (x, z, w) => { stell(x, 0, z, w); block(0, 1.05, -0.62, 0.62, 2.05, 0.1, SCHWARZ, 0.25); for (const a of [-1, 1]) { balken([a * 0.31, 0, -0.44], [a * 0.31, 2.1, -0.44], 0.07, 0.36, SCHWARZ, 0.3); rolle([a * 0.1, 0.1, -0.44], [a * 0.1, 1.72, -0.44], 0.01, 0.01, GOLD, 1, 6); balken([a * 0.36, 0.05, -0.6], [a * 0.36, 0.05, 0.75], 0.08, 0.08); rolle([a * 0.36, 0.05, 0.75], [a * 0.36, 0.05, 0.78], 0.03, 0.03, GOLD, 1, 8); }
    block(0, 2.08, -0.44, 0.69, 0.1, 0.38, SCHWARZ, 0.3); block(0, 1.86, -0.31, 0.56, 0.3, 0.05, SCHWARZ, 0.3); dk([0, 1.86, -0.283], [1, 0, 0], [0, 1, 0], 0.15); for (let i = 0; i < 13; i++) block(0, 0.2 + i * 0.062, -0.44, 0.42, 0.054, 0.2, [0.04, 0.04, 0.042], 0.35); rolle([0, 0.5, -0.33], [0, 0.5, -0.29], 0.02, 0.02, GOLD, 1, 8);
    balken([0, 2.06, -0.35], [0, 2.06, 0.62], 0.08, 0.08); rolle([-0.03, 2.0, 0.6], [0.03, 2.0, 0.6], 0.06, 0.06, GRAU, 0.4, 12); rolle([0, 1.95, 0.6], [0, 1.72, 0.6], 0.006, 0.006, GRAU, 0.3, 5); rolle([-0.42, 1.7, 0.6], [0.42, 1.7, 0.6], 0.016, 0.016, GRAU, 0.5, 8); balken([0, 0.05, 0.4], [0, 0.42, 0.4], 0.08, 0.09); polster(0, 0.48, 0.42, 0.36, 0.085, 0.42, POLSTER); polster(0, 0.84, 0.16, 0.34, 0.085, 0.6, POLSTER, 0.12, 1.36); };
  const poller = (x, z) => { stell(x, 0, z); block(0, 0.42, 0, 0.16, 0.84, 0.16, SCHWARZ, 0.2); block(0, 0.985, 0, 0.17, 0.03, 0.17, SCHWARZ, 0.2); const b = 0.07; kiste(x - b, 0.84, z - b, x + b, 0.97, z + b, 'lampe', 'xXzZ', { dichte: 4 }); };

  /* ================================================================ Haus ================================================================ */
  const H = HAUS, D = H.decke, T = H.treppe, GG = H.gang, SA = H.sauna, gy = H.galerie;
  // Boden der Halle und Weg davor
  q([H.x0, 0, 0.12], [H.x1 - H.x0, 0, 0], [0, 0, H.z1 - 0.12], 'boden', { dichte: 9, teil: 'boden' });
  q([-2.7, 0.012, 9], [5.6, 0, 0], [0, 0, -8.88], 'weg', { dichte: 7, teil: 'weg' });
  { const P = [], n = 14; for (let j = 0; j <= n; j++) { const t = j / n, a = t * 0.85, m = [0.1 + 21 * (1 - Math.cos(a)), 0.012, 9 + 21 * Math.sin(a)]; for (const s of [-1, 1]) P.push([m[0] + s * (2.8 + t) * Math.cos(a), 0.012, m[2] - s * (2.8 + t) * Math.sin(a)]); }
    const Q = []; for (let j = n; j >= 0; j--) Q.push(P[j * 2], P[j * 2 + 1]); gitter(Q, 1, n, 'weg', { dichte: 5, teil: 'weg' }); }
  q([13.15, 0.012, 3], [2, 0, 0], [0, 0, -40], 'weg', { dichte: 3, teil: 'weg' }); q([2.9, 0.012, 3], [12.25, 0, 0], [0, 0, -2.88], 'weg', { dichte: 5, teil: 'weg' });
  // Decke, Dach und Lichtlinien
  q([H.x0, D, H.z1], [H.x1 - H.x0, 0, 0], [0, 0, -H.z1], 'decke', { dichte: 5, teil: 'dach' });
  for (const [x, z0] of [[-3.6, -1.4], [-3.0, -2.6], [2.5, -1.4], [3.1, -2.6], [8.8, -12], [11, -13]]) for (let z = z0; z > H.z1 + 1.5; z -= 2.5) q([x, D - 0.012, z - 1.7], [0.06, 0, 0], [0, 0, 1.7], 'ledDecke', { dichte: 1, teil: 'dach' });
  { // Dachplatte mit runden Ecken und dunkler Blende
    const r = 3, x0 = H.x0 - 0.45, x1 = H.x1 + 0.45, z0 = H.z1 - 0.5, z1 = 0.25, rand = []; const eck = (cx, cz, a0) => { for (let i = 0; i <= 8; i++) { const a = a0 + i / 8 * Math.PI / 2; rand.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
    eck(x1 - r, z1 - 0.01 - r, 0); eck(x0 + r, z1 - r, Math.PI / 2); eck(x0 + r, z0 + r, Math.PI); eck(x1 - r, z0 + r, 1.5 * Math.PI); rand.push(rand[0]);
    gitter([...rand.map(([x, z]) => [x, D + 0.02, z]).reverse(), ...rand.map(([x, z]) => [x, D + 0.75, z]).reverse()], rand.length - 1, 1, 'fassade', { dichte: 4, max: 240 });
    const first = ([, z], y) => [(x0 + x1) / 2, y, Math.min(z1 - 8, Math.max(z0 + 8, z))], innen = (y, u) => gitter([...rand.map((p) => (u ? [p[0], y, p[1]] : first(p, y))), ...rand.map((p) => (u ? first(p, y) : [p[0], y, p[1]]))], rand.length - 1, 1, 'dach', { dichte: 2, max: 200, teil: 'dach' }); innen(D + 0.75, false); innen(D + 0.02, true); }

  // Fensterwand: Pfosten, Riegel, Glas. achse 'z' = Wand bei festem x, 'x' = Wand bei festem z
  const fenster = (achse, fest, a0, a1, y0, y1, teil, riegel, schwer = 3) => {
    const n = Math.max(1, Math.round((a1 - a0) / teil)), t = (a1 - a0) / n, k = (a, b, u, o, d) => (achse === 'z' ? kiste(fest - d / 2, u, a, fest + d / 2, o, b, 'rahmen', u <= y0 && o >= y1 ? 'xXzZ' : 'xXyY', { dichte: 5 }) : kiste(a, u, fest - d / 2, b, o, fest + d / 2, 'rahmen', u <= y0 && o >= y1 ? 'xXzZ' : 'zZyY', { dichte: 5 }));
    for (let i = 0; i <= n; i++) { const s = schwer && i % schwer === 0, b = s ? 0.13 : 0.035; k(a0 + i * t - b, a0 + i * t + b, y0, y1, s ? 0.42 : 0.14); }
    for (const y of riegel) k(a0, a1, y - 0.04, y + 0.04, 0.12); k(a0, a1, y0, y0 + 0.09, 0.16); k(a0, a1, y1 - 0.09, y1, 0.16);
    if (achse === 'z') scheibe([fest, y0, a0], [0, 0, a1 - a0], [0, y1 - y0, 0]); else scheibe([a0, y0, fest], [a1 - a0, 0, 0], [0, y1 - y0, 0]);
  };
  fenster('z', H.x0, H.z1, -11, 0, D, 1.63, [3.1]);
  fenster('x', H.z1, H.x0, H.x1, 0, D, 1.7, [2.5], 3);
  fenster('z', H.x1, H.z1, GG.z1 - 0.1, 0, D, 1.6, [3.5]); fenster('z', H.x1, GG.z1 - 0.1, GG.z0, gy, D, 1.6, []); fenster('z', H.x1, GG.z0, -0.2, 0, D, 1.66, [3.5]);
  // Ecke links vorn: außen dunkel und rund, innen Lamellen mit DK
  { const r = 1.5, x = H.x0 - 0.35, P = []; for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 + i / 8 * Math.PI / 2; P.push([x + r + Math.cos(a) * r, -r - 0.05 + Math.sin(a) * r]); } const Q = [[-3.55, -0.05], ...P, [x, -11]].reverse();
    gitter([...Q.map(([a, b]) => [a, 0, b]), ...Q.map(([a, b]) => [a, D, b])], Q.length - 1, 1, 'fassade', { dichte: 10 }); }
  q([H.x0 + 0.1, 0, -0.2], [0, 0, -10.8], [0, D, 0], 'lamelle', { dichte: 9 }); q([-3.55, 0, -0.2], [-3.75, 0, 0], [0, D, 0], 'wand'); kiste(-3.62, 0, -0.21, -3.48, D, 0.02, 'rahmen', 'xXzZ'); kiste(H.x0 - 0.35, 0, -11.25, H.x0 + 0.3, D, -10.95, 'rahmen', 'xXzZ');
  q([H.x0 + 0.13, 0.05, -0.4], [0, 0, -10.4], [0.03, 0, 0], 'led', { dichte: 2 });
  stell(0, 0, 0); dk([H.x0 + 0.12, 3.1, -9.3], [0, 0, -1], [0, 1, 0], 0.85, 0.06);
  { const A = [], I = [], n = 30, z0 = -7.6, z1 = -7.1; for (let i = 0; i <= n; i++) { const t = i / n, k = klemm((t - 0.42) / 0.58), hoch = klemm(t / 0.16), R = 2.6; A.push(t < 0.16 ? [-7.24, 2.35 * hoch] : [-7.24 + R * (1 - Math.cos(klemm((t - 0.16) / 0.26) * Math.PI / 2)) + 12.5 * k, 2.35 + R * Math.sin(klemm((t - 0.16) / 0.26) * Math.PI / 2) + 1.4 * k]); }
    for (let i = 0; i <= n; i++) { const a = A[Math.max(0, i - 1)], b = A[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = 0.46 * (1 - 0.6 * i / n); I.push([A[i][0] + (b[1] - a[1]) / l * d, A[i][1] - (b[0] - a[0]) / l * d]); }
    const m = (p, z) => [p[0], p[1], z]; gitter([...I.map((p) => m(p, z1)), ...A.map((p) => m(p, z1))], n, 1, 'bronze', { dichte: 8, dreh: true }); gitter([...I.map((p) => m(p, z0)), ...I.map((p) => m(p, z1))], n, 1, 'bronze', { dichte: 8, dreh: true }); gitter([...A.map((p) => m(p, z0)), ...I.map((p) => m(p, z0))], n, 1, 'bronze', { dichte: 8, dreh: true }); }

  // Bronzebogen: schmaler Fuß links, runde Ecke, dann lang nach rechts oben und immer dünner
  { const aussen = [], innen = [], n = 34;
    const bahn = (y0, ecke1, ecke2, ende, r) => { const l = []; for (let i = 0; i <= 8; i++) l.push([ecke1[0] + (y0[0] - ecke1[0]) * (1 - i / 8), (ecke1[1] - r) * i / 8]); const a = l[8], b = [ecke2[0], ecke2[1]]; for (let i = 1; i <= 14; i++) { const t = i / 14, u = 1 - t, m = [ecke1[0] + 0.02, ecke1[1]]; l.push([u * u * a[0] + 2 * u * t * m[0] + t * t * b[0], u * u * a[1] + 2 * u * t * m[1] + t * t * b[1]]); } for (let i = 1; i <= n - 22; i++) { const t = i / (n - 22); l.push([b[0] + (ende[0] - b[0]) * t, b[1] + (ende[1] - b[1]) * t]); } return l; };
    aussen.push(...bahn([-8.15, 0], [-7.95, 6.55], [-4.9, 6.72], [13.7, 7.75], 2.3)); innen.push(...bahn([-7.5, 0], [-6.95, 5.5], [-3.9, 5.78], [13.7, 7.38], 2.7));
    const vorn = 1.15, hinten = -0.35, z = (p, t) => [p[0], p[1], t];
    gitter([...innen.map((p) => z(p, vorn)), ...aussen.map((p) => z(p, vorn))].map((p) => p), n, 1, 'bronze', { dichte: 12, dreh: true });
    gitter([...innen.map((p) => z(p, -0.06)), ...innen.map((p) => z(p, vorn))], n, 1, 'bronze', { dichte: 12, dreh: true });
    gitter([...aussen.map((p) => z(p, vorn)), ...aussen.map((p) => z(p, hinten))], n, 1, 'bronze', { dichte: 6, dreh: true });
    q([-6.9, 0.03, 0.25], [3.2, 0, 0], [0, 0, -0.05], 'led', { dichte: 2 }); q([-7.42, 0.05, 0.3], [0, 0, 0.7], [0, 0.03, 0], 'led', { dichte: 2 });
    // innen läuft der Bogen als Band über der Tür weiter (Bild 4)
    gitter([...innen.map((p) => z(p, -0.62)), ...innen.map((p) => z(p, -0.06))], n, 1, 'bronze', { dichte: 8, dreh: true }); gitter([...aussen.map((p) => [Math.max(p[0], -7.25), Math.min(p[1], D - 0.02), -0.62]).reverse(), ...innen.map((p) => [Math.max(p[0], -7.1), Math.min(p[1], D - 0.05), -0.62]).reverse()], n, 1, 'bronze', { dichte: 8, dreh: true }); }
  for (const [x, z] of [[-8.9, 3.1], [-6.6, 3.9], [-3.6, 3.0]]) q([x - 0.14, 0.06, z + 0.14], [0.28, 0, 0], [0, 0, -0.28], 'strahler', { dichte: 2 });
  stell(0, 0, 0); dk([-5.15, 2.75, -0.03], [1, 0, 0], [0, 1, 0], 1.12, 0.09);

  // Eingang: Doppeltür, schmale Seitenfenster, Pfeiler, rechts die große Scheibe vor der Treppe
  { const oben = 6.1, tuer = 4.05; const pf = (x, b, t = 0.2, h = oben) => kiste(x - b / 2, 0, -t / 2, x + b / 2, h, t / 2, 'rahmen', 'xXzZ', { dichte: 7 });
    pf(-2.12, 0.12); pf(2.25, 0.12); pf(3.85, 0.5, 0.5, 6.4); pf(8.4, 0.12); pf(12.94, 0.2, 0.3, 6.4); kiste(-3.5, tuer, -0.08, 3.6, tuer + 0.1, 0.08, 'rahmen', 'yYzZ'); kiste(4.1, 3.5, -0.06, 12.9, 3.62, 0.06, 'rahmen', 'yYzZ'); kiste(-3.5, 0, -0.06, -2.18, 0.1, 0.06, 'rahmen', 'YzZ'); kiste(2.3, 0, -0.06, 3.6, 0.1, 0.06, 'rahmen', 'YzZ'); kiste(4.1, 0, -0.06, 12.9, 0.1, 0.06, 'rahmen', 'YzZ');
    scheibe([-3.48, 0, 0], [1.3, 0, 0], [0, tuer, 0]); scheibe([2.31, 0, 0], [1.3, 0, 0], [0, tuer, 0]); scheibe([-3.48, tuer + 0.1, 0], [7.1, 0, 0], [0, 2, 0]); scheibe([4.1, 0, 0], [8.7, 0, 0], [0, 6.4, 0]);
    q([-2.06, 0.016, 0.1], [4.25, 0, 0], [0, 0, -0.16], 'gold', { dichte: 5 }); }
  // Innere Seite der Halle vorn rechts frei: Treppe, dahinter die Lounge
  for (let i = 0; i < T.n; i++) { const y = (i + 1) * gy / T.n, z = T.z0 - i * T.tritt; kiste(T.x0, y - 0.055, z - T.tritt, T.x1, y, z + 0.03, 'wand', 'YyZ', { dichte: 8 }); q([T.x0, y - gy / T.n, z - 0.03], [T.x1 - T.x0, 0, 0], [0, gy / T.n - 0.055, 0], 'wand', { dichte: 8 }); q([T.x0 + 0.04, y - 0.058, z + 0.012], [T.x1 - T.x0 - 0.08, 0, 0], [0, -0.012, 0.012], 'led', { dichte: 1 }); }
  { const lz = -T.n * T.tritt, von = (x) => [x, 0, T.z0 + 0.35], u = [0, gy + 0.2, lz - 0.35];
    for (const [x, s] of [[T.x0, -1], [T.x1, 1]]) { const a = x + s * 0.06, o = [a, -0.35, T.z0 + 0.3]; if (s < 0) q(V.plus(o, u), [0, -u[1], -u[2]], [0, 0.62, 0], 'wand', { dichte: 8 }); else q(o, u, [0, 0.62, 0], 'wand', { dichte: 8 });
      const g = [a, 0.28, T.z0 + 0.3]; scheibe(g, u, [0, 0.95, 0]); stell(0, 0, 0); balken(V.plus(g, [0, 0.97, 0]), V.plus(V.plus(g, u), [0, 0.97, 0]), 0.045, 0.045, GOLD, 1); }
    q([T.x0, -0.35, T.z0 + 0.3], [T.x1 - T.x0, 0, 0], u, 'wand', { dichte: 6 }); }
  // Galerie mit dunkler Kante, Glasgeländer und Handlauf aus Gold
  const zT = T.z0 - T.n * T.tritt; // Ende der Treppe
  const platte = (x0, z0, x1, z1, kanten) => { q([x0, gy, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], 'boden', { dichte: 5 }); q([x0, gy - 0.4, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], 'decke', { dichte: 6 }); kiste(x0, gy - 0.4, z0, x1, gy + 0.02, z1, 'wand', kanten, { dichte: 8 }); };
  platte(H.galX, H.z1 + 0.1, H.x1 - 0.1, zT, 'xZ'); platte(T.x1 + 0.12, zT, H.x1 - 0.1, T.z0, 'xZ');
  const gelaender = (a, b) => { scheibe([a[0], gy + 0.03, a[1]], [b[0] - a[0], 0, b[1] - a[1]], [0, 0.98, 0]); stell(0, 0, 0); balken([a[0], gy + 1.03, a[1]], [b[0], gy + 1.03, b[1]], 0.045, 0.045, GOLD, 1); };
  gelaender([H.galX + 0.06, H.z1 + 0.2], [H.galX + 0.06, zT - 0.06]); gelaender([H.galX + 0.06, zT - 0.06], [T.x0 - 0.06, zT - 0.06]); gelaender([T.x1 + 0.18, zT], [T.x1 + 0.18, T.z0 - 0.06]); gelaender([T.x1 + 0.18, T.z0 - 0.06], [H.x1 - 0.2, T.z0 - 0.06]);
  q([H.galX + 0.02, gy - 0.405, H.z1 + 1], [0.03, 0, 0], [0, 0, zT - H.z1 - 1.3], 'led', { dichte: 2 });
  for (let z = -16; z > -34; z -= 6.2) kiste(H.galX + 0.1, 0, z - 0.17, H.galX + 0.44, gy - 0.4, z + 0.17, 'rahmen', 'xXzZ');

  // Block unter der Galerie: zur Halle hin beleuchtete Nischen mit Holz, dahinter der Gang mit den Spinden und die Sauna
  { const x = 6.0, h = gy - 0.4, t = 0.42, wand = (von, bis) => q([x, 0, bis], [0, 0, von - bis], [0, h, 0], 'wand'); let z = GG.z0;
    for (const m of [-15.4, -18.6, -21.8, -25]) { wand(z, m + 0.75); z = m - 0.75;
      q([x + t, 0, m - 0.75], [0, 0, 1.5], [0, 2.75, 0], 'braun', { dichte: 10 }); kiste(x, 0, m - 0.8, x + t, 2.75, m - 0.75, 'gold', 'Z', { dichte: 6 }); kiste(x, 0, m + 0.75, x + t, 2.75, m + 0.8, 'gold', 'z', { dichte: 6 }); q([x, 2.75, m - 0.75], [t, 0, 0], [0, 0, 1.5], 'wand'); q([x, 2.75, m - 0.75], [0, 0, 1.5], [0, h - 2.75, 0], 'wand'); q([x + t - 0.05, 2.735, m - 0.7], [0.03, 0, 0], [0, 0, 1.4], 'led', { dichte: 2 }); }
    wand(z, GG.z1 - 0.1); }
  // Stirn des Blocks (zur Treppe): links ein Pfeiler, in der Mitte der offene Gang, rechts Wand
  q([6.0, 0, GG.z0], [GG.x0 - 6.0 + 0.6, 0, 0], [0, gy - 0.4, 0], 'braun'); q([GG.x1, 0, GG.z0], [H.x1 - 0.1 - GG.x1, 0, 0], [0, gy - 0.4, 0], 'braun'); q([GG.x0 + 0.6, GG.h, GG.z0], [GG.x1 - GG.x0 - 0.6, 0, 0], [0, gy - 0.4 - GG.h, 0], 'wand');
  q([H.x1 - 0.1, 0, GG.z1], [-(H.x1 - 0.1 - GG.x1), 0, 0], [0, gy - 0.4, 0], 'braun'); q([GG.x0 + 0.6, 0, GG.z1], [-1.2, 0, 0], [0, gy - 0.4, 0], 'braun'); q([GG.x1, GG.h, GG.z1], [-(GG.x1 - GG.x0 - 0.6), 0, 0], [0, gy - 0.4 - GG.h, 0], 'wand');
  q([13.1, 0, GG.z0], [0, 0, GG.z1 - GG.z0 - 0.1], [0, gy + 0.05, 0], 'fassade', { dichte: 4 });
  // Gang: Decke mit Lichtlinien, links Spinde, rechts Regal, Saunaglas, Lamellen
  { const x0 = GG.x0 + 0.6, x1 = GG.x1, n = 21, t = (GG.z0 - GG.z1 - 1.6) / n;
    q([x0, GG.h, GG.z1], [x1 - x0, 0, 0], [0, 0, GG.z0 - GG.z1], 'decke', { dichte: 10 });
    for (const x of [x0 + 0.95, x1 - 1.0]) for (let z = GG.z0 - 0.3; z > GG.z1 + 1.4; z -= 1.9) q([x, GG.h - 0.012, z - 1.45], [0.045, 0, 0], [0, 0, 1.45], 'ledDecke', { dichte: 1 });
    for (let i = 0; i < n; i++) { const z = GG.z0 - i * t; kiste(x0 - 0.05, 0.1, z - t + 0.008, x0, 2.78, z - 0.008, 'spind', 'XYyzZ', { dichte: 11 }); stell(0, 0, 0); balken([x0 + 0.02, 1.36, z - t + 0.1], [x0 + 0.02, 1.7, z - t + 0.1], 0.011, 0.011, GOLD, 1); block(x0 + 0.014, 1.37, z - t + 0.1, 0.028, 0.22, 0.05, [0.012, 0.012, 0.013], 0.4); block(x0 + 0.02, 1.7, z - t + 0.1, 0.018, 0.02, 0.03, GOLD, 1); for (let k = 0; k < 3; k++) block(x0 + 0.03, 1.42 - k * 0.035, z - t + 0.1, 0.003, 0.008, 0.022, GOLD, 1); }
    q([x0 - 0.06, 0, GG.z0], [0, 0, GG.z1 - GG.z0], [0, GG.h, 0], 'wand');
    q([x0 - 0.045, 0.045, GG.z0 - 0.05], [0, 0, GG.z1 - GG.z0 + 1.6], [0, 0.03, 0], 'led', { dichte: 2 }); q([x0 - 0.045, 2.83, GG.z0 - 0.05], [0, 0, GG.z1 - GG.z0 + 1.6], [0, 0.03, 0], 'led', { dichte: 2 });
    // Tor aus Lamellen am Ende des Gangs
    kiste(x0 - 0.05, 0, GG.z1, x0 + 0.62, GG.h, GG.z1 + 1.5, 'braun', 'XZz'); kiste(x1 - 0.55, 0, GG.z1, x1, GG.h, GG.z1 + 1.5, 'braun', 'xZz');
    // Regal rechts vorn: Unterschrank aus Stein, zwei Böden mit Licht
    const r0 = GG.z0 - 0.15, r1 = -16.9, tief = 0.52; kiste(x1 - 0.06, 0.08, r1, x1 + tief, 0.98, r0, 'marmor', 'xYzZ', { dichte: 11 }); q([x1 + tief - 0.12, 0.98, r1], [0, 0, r0 - r1], [0, 1.95, 0], 'braun', { dichte: 11 }); q([x1, 0.98, r1], [tief, 0, 0], [0, 1.97, 0], 'braun', { dichte: 11 });
    q([x1, 2.93, r1], [tief, 0, 0], [0, 0, r0 - r1], 'wand'); kiste(x1 + 0.02, 1.88, r1, x1 + tief - 0.12, 1.94, r0, 'braun', 'xyY', { dichte: 11 }); for (const y of [1.872, 2.92]) q([x1 + 0.3, y, r1 + 0.05], [0.025, 0, 0], [0, 0, r0 - r1 - 0.1], 'led', { dichte: 2 }); q([x1 - 0.03, 0.03, r1], [0, 0, r0 - r1], [0, 0.03, 0], 'led', { dichte: 2 });
    q([x1, 2.93, GG.z1], [0, 0, GG.z0 - GG.z1], [0, GG.h - 2.93, 0], 'wand'); q([x1, 0, SA.z0 + 0.1], [0, 0, r1 - SA.z0 - 0.1], [0, 2.93, 0], 'braun', { dichte: 11 }); q([x1, 0, GG.z1 + 1.5], [0, 0, SA.z1 - GG.z1 - 1.5], [0, 2.93, 0], 'braun', { dichte: 11 }); q([x1 - 0.02, 0.03, GG.z1 + 1.55], [0, 0, SA.z1 - GG.z1 - 1.6], [0, 0.03, 0], 'led', { dichte: 2 });
    stell(0, 0, 0); for (const [y, z, k] of [[0.98, -14.2, 4], [1.94, -14.4, 3], [0.98, -14.95, 3], [1.94, -15.2, 2]]) for (let i = 0; i < k; i++) polster(x1 + 0.2, y + 0.06 + i * 0.105, z, 0.3, 0.1, 0.42, [0.62, 0.55, 0.47], 0.02);
    for (const z of [-15.75, -15.95]) { rolle([x1 + 0.2, 0.98, z], [x1 + 0.2, 1.22, z], 0.045, 0.045, GOLD, 1, 14); rolle([x1 + 0.2, 1.22, z], [x1 + 0.2, 1.29, z], 0.018, 0.018, GOLD, 1, 8); } vase(x1 + 0.2, 1.94, -16.3, [[0.0, 0], [0.1, 0], [0.13, 0.12], [0.11, 0.2]], SCHWARZ, 0.2); stell(x1 + 0.12, 2.1, -16.3); laub(0, 0.02, 0, 0.26, 0.24, 150, [0.08, 0.20, 0.045], 0.12, 0.04); laub(-0.05, -0.28, 0.02, 0.13, 0.3, 90, [0.08, 0.20, 0.045], 0.11, 0.036);
    // Bänke mit Goldgestell, Vase mit Olivenbaum auf Marmor
    stell(0, 0, 0); for (const z of [-16.4, -20.4]) { const X = (x0 + x1) / 2; polster(X, 0.44, z, 0.95, 0.24, 2.3, TAUPE, 0.06); for (const s of [-1, 1]) { balken([X + s * 0.42, 0.03, z - 1], [X + s * 0.42, 0.03, z + 1], 0.045, 0.045, GOLD, 1); for (const k of [-1, 1]) balken([X + s * 0.42, 0.03, z + k], [X + s * 0.42, 0.32, z + k], 0.045, 0.045, GOLD, 1); } for (const k of [-1, 1]) balken([X - 0.42, 0.03, z + k], [X + 0.42, 0.03, z + k], 0.045, 0.045, GOLD, 1); }
    kiste(x0 + 0.02, 0, -14.05, x0 + 0.62, 0.62, -13.5, 'marmor', 'XYzZ', { dichte: 12 }); stell(0, 0, 0); vase(x0 + 0.32, 0.62, -13.78, [[0.0, 0], [0.13, 0], [0.24, 0.2], [0.25, 0.34], [0.17, 0.48], [0.15, 0.53], [0.17, 0.56]], GOLD, 1, 24); olive(x0 + 0.32, 1.1, -13.78, 0.75, 260); }

  // Sauna: Holz ringsum, Licht hinter den Bänken, Ofen, Eimer, Handtücher
  { const { x0, x1, z0, z1, h } = SA, W = { dichte: 13 }; q([x0, 0.01, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], 'weg', W); q([x0, h, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], 'holz', W);
    q([x1, 0, z0], [-(x1 - x0), 0, 0], [0, h, 0], 'holz', W); q([x1, 0, z1], [0, 0, z0 - z1], [0, h, 0], 'holz', W); q([x0, 0, z1], [x1 - x0, 0, 0], [0, h, 0], 'holz', W);
    q([x1 - 0.02, h - 0.06, z0 - 0.03], [-(x1 - x0) + 0.04, 0, 0], [0, 0.03, 0], 'led', { dichte: 2 }); q([x1 - 0.03, h - 0.06, z1 + 0.1], [0, 0, z0 - z1 - 0.15], [0, 0.03, 0], 'led', { dichte: 2 });
    const b = (t0, t1, y) => { kiste(x0 + 0.05, y - 0.16, z0 - t1, x1 - 0.01, y, z0 - t0, 'bank', 'Yzx', W); q([x1 - 0.02, y - 0.18, z0 - t1 + 0.12], [-(x1 - x0) + 0.1, 0, 0], [0, 0.028, 0], 'led', { dichte: 2 }); q([x1 - 0.01, 0, z0 - t1 + 0.16], [-(x1 - x0) + 0.06, 0, 0], [0, y - 0.16, 0], 'bank', W); };
    b(0.75, 1.75, 0.52); b(0.0, 0.85, 1.02); kiste(x0 + 0.25, 1.42, z0 - 0.07, x1 - 0.2, 1.74, z0 - 0.03, 'bank', 'zyY', W); for (const y of [1.405, 1.755]) q([x1 - 0.22, y, z0 - 0.035], [-(x1 - x0) + 0.5, 0, 0], [0, 0.022, 0], 'led', { dichte: 2 });
    stell(x1 - 0.36, 0, -20.15); block(0, 0.42, 0, 0.62, 0.84, 0.6, [0.035, 0.034, 0.035], 0.3); for (const s of [-1, 1]) { balken([s * 0.32, 0.86, -0.3], [s * 0.32, 0.86, 0.3], 0.02, 0.02, GOLD, 1); balken([-0.32, 0.86, s * 0.3], [0.32, 0.86, s * 0.3], 0.02, 0.02, GOLD, 1); balken([s * 0.32, 0.72, -0.3], [s * 0.32, 0.72, 0.3], 0.02, 0.02, GOLD, 1); balken([-0.32, 0.72, s * 0.3], [0.32, 0.72, s * 0.3], 0.02, 0.02, GOLD, 1); for (let k = -4; k <= 4; k++) balken([s * 0.32, 0.72, k * 0.07], [s * 0.32, 0.86, k * 0.07], 0.01, 0.01, GOLD, 1); }
    for (let i = 0; i < 26; i++) fels(x1 - 0.36 + zuf(-0.22, 0.22), -20.15 + zuf(-0.21, 0.21), zuf(0.075, 0.105), 0.75, ton([0.05, 0.048, 0.047], 0.3)); for (let i = 0; i < 26; i++) { const n = 8 * 13; const a = gegen.ort.length / 3 - (i + 1) * n; for (let k = 0; k < n; k++) gegen.ort[(a + k) * 3 + 1] += 0.86 + (i % 3) * 0.035; }
    stell(x0 + 0.62, 0.52, z0 - 1.28); rolle([0, 0, 0], [0, 0.27, 0], 0.135, 0.155, GOLD, 1, 20); rolle([0.05, 0.2, 0], [0.16, 0.48, 0.05], 0.014, 0.018, [0.33, 0.17, 0.07], 0.05, 8); for (const [x, y] of [[0.36, 0.06], [0.5, 0.06], [0.43, 0.17]]) rolle([x, y, -0.18], [x, y, 0.2], 0.062, 0.062, [0.62, 0.55, 0.47], 0.02, 16);
    stell(x1 - 0.02, 2.05, z0 - 2.1, -Math.PI / 2); block(0, 0, 0.015, 0.24, 0.32, 0.03, SCHWARZ, 0.2); rolle([0, 0.03, 0.03], [0, 0.03, 0.036], 0.085, 0.085, GOLD, 1, 20);
    // Glas zum Gang mit Tür, Griffen und Scharnieren aus Gold
    const gx = GG.x1 + 0.03; for (const z of [z0 + 0.05, z0 - 1.55, z0 - 1.6, z1 + 1.25, z1 + 1.2, z1]) kiste(gx - 0.025, 0, z - 0.02, gx + 0.025, h, z + 0.02, 'rahmen', 'xXzZ', { dichte: 5 }); kiste(gx - 0.03, h - 0.05, z1, gx + 0.03, h + 0.03, z0 + 0.05, 'rahmen', 'xXy'); scheibe([gx, 0, z1], [0, 0, z0 - z1], [0, h, 0]);
    stell(0, 0, 0); for (const s of [-1, 1]) { const zg = z0 - 1.75; balken([gx + s * 0.07, 0.95, zg], [gx + s * 0.07, 1.65, zg], 0.03, 0.03, GOLD, 1); for (const y of [1.0, 1.6]) balken([gx, y, zg], [gx + s * 0.07, y, zg], 0.025, 0.025, GOLD, 1); } for (const y of [0.35, 2.45]) block(gx, y, z1 + 1.27, 0.07, 0.13, 0.1, GOLD, 1); }

  // Empfang: schwarzer Marmor, vorn abgeschrägt, Goldlinie unten, Lampe, Vase, Bildschirm
  { const P = [[-6.6, -4.5], [-3.0, -4.5], [-2.25, -5.2], [-2.25, -7]], h = 1.12; const W = { dichte: 13 };
    for (let i = 0; i < 3; i++) { const [a, b] = [P[i], P[i + 1]], u = [b[0] - a[0], 0, b[1] - a[1]]; q([a[0], 0.07, a[1]], u, [0, h - 0.07, 0], 'marmor', W); const n = V.eins(V.kreuz(u, [0, 1, 0])); q([a[0] + n[0] * -0.03, 0, a[1] + n[2] * -0.03], u, [0, 0.07, 0], 'wand', W); q([a[0] + n[0] * 0.012, 0.03, a[1] + n[2] * 0.012], u, [0, 0.03, 0], 'led', { dichte: 2 }); }
    gitter([[-6.6, h, -4.5], [-3.0, h, -4.5], [-2.25, h, -5.2], [-6.6, h, -7], [-3.4, h, -7], [-2.25, h, -7]], 2, 1, 'marmor', W); q([-2.25, 0, -7], [-4.35, 0, 0], [0, h, 0], 'wand'); q([-6.6, 0, -7], [0, 0, 2.5], [0, h, 0], 'marmor', W);
    stell(0, 0, 0); dk([-3.95, 0.62, -4.49], [1, 0, 0], [0, 1, 0], 0.4, 0.025);
    vase(-5.1, h, -4.95, [[0, 0], [0.09, 0], [0.16, 0.12], [0.165, 0.24], [0.1, 0.36], [0.085, 0.42], [0.1, 0.44]], SCHWARZ, 0.35, 22); zweige(-5.1, h + 0.4, -4.95, 1.05); stell(0, 0, 0);
    const lx = -3.2, lz = -5.35; rolle([lx, h, lz], [lx, h + 0.03, lz], 0.12, 0.12, GOLD, 1, 20); for (const s of [-0.035, 0, 0.035]) rolle([lx + s, h, lz], [lx + s, h + 0.42, lz], 0.013, 0.013, GOLD, 1, 8); vase(lx, h + 0.4, lz, [[0.29, 0], [0.285, 0.05], [0.25, 0.13], [0.18, 0.2], [0.09, 0.24], [0, 0.25]], GOLD, 1, 28); q([lx - 0.2, h + 0.405, lz - 0.2], [0.4, 0, 0], [0, 0, 0.4], 'lampe', { dichte: 3 });
    block(-4.15, h + 0.2, -5.6, 0.8, 0.36, 0.03, [0.01, 0.01, 0.012], 0.4); block(-4.15, h + 0.03, -5.6, 0.1, 0.06, 0.1, SCHWARZ, 0.3); }

  // Lounge auf der Galerie: Sofas in Creme, Tische, Olivenbäume in dunklen Töpfen
  { const sofa = (x, z, w, b) => { stell(x, gy, z, w); polster(0, 0.24, 0, b, 0.3, 0.95, CREME, 0.02); polster(0, 0.56, -0.38, b, 0.46, 0.24, CREME, 0.02); for (const s of [-1, 1]) polster(s * (b / 2 - 0.1), 0.42, 0, 0.22, 0.4, 0.95, CREME, 0.02); for (let i = 0; i < b - 0.6; i++) polster(-b / 2 + 0.72 + i * 0.95, 0.44, 0.06, 0.9, 0.16, 0.76, CREME, 0.02); };
    const topf = (x, z, m = 1) => { stell(0, 0, 0); vase(x, gy, z, [[0, 0], [0.2, 0], [0.3, 0.5], [0.31, 0.56]], [0.045, 0.043, 0.043], 0.2); olive(x, gy + 0.5, z, m, 480); };
    sofa(11.6, -5.4, Math.PI, 2.4); sofa(12.35, -8, -Math.PI / 2, 2.6); topf(9.95, -5.2, 0.9); topf(12.4, -10.3, 1); sofa(10.4, -29.5, 0, 3); sofa(12.3, -26.5, -Math.PI / 2, 2.6); sofa(8, -26.8, Math.PI / 2, 2.2); topf(7.2, -30.5, 1.15); topf(12.4, -30.8, 1.1); topf(6.2, -22.5, 1); topf(12.2, -22, 1.05); sofa(9.6, -20, Math.PI, 2.6);
    stell(0, gy, 0); for (const [x, z, r] of [[10.2, -26.8, 0.55], [10.9, -8, 0.45], [9.6, -22, 0.45]]) { rolle([x, 0.3, z], [x, 0.38, z], r, r, [0.3, 0.27, 0.23], 0.12, 24); rolle([x, 0, z], [x, 0.3, z], 0.12, 0.12, GOLD, 1, 12); } polster(10, 0.22, -24.6, 0.7, 0.4, 0.7, CREME, 0.02); polster(11.2, 0.22, -24.4, 0.7, 0.4, 0.7, CREME, 0.02); }

  // Geräte: links am Fenster und rechts unter der Galerie, die Mitte bleibt frei (Bild 4), vorn links die drei aus Bild 8
  const L = Math.PI / 2; for (const z of [-12.6, -15.6]) rack(-5.4, z, L); hantelbank(-3.2, -11.6, L * 0.92); hantelbank(-3.0, -14.2, L); hantelbank(-4.85, -17.75, 1.5); presse(-4.75, -20.1, 1.4); turm(-4.7, -23.3, 1.15); rack(-5.4, -28, L); turm(-5.5, -31.8, L); hantelbank(-3, -26.6, L); hantelbank(-3, -30.4, L);
  for (const [i, z] of [-11.8, -15.4, -19, -22.6, -26.2, -29.8].entries()) (i % 3 === 0 ? presse : i % 3 === 1 ? turm : rack)(3.7, z, -L); hantelbank(2.9, -33, -L); rack(6.4, -30.2, 0); presse(11, -29.8, 0); turm(11.6, -33, 0); hantelbank(6.4, -33.6, 0.4); presse(11.3, -3.2, -0.9); turm(11.6, -7, -L); rack(11.4, -10.8, -L); hantelbank(10.2, -5.4, -0.6);

  /* ================================================================ Garten ================================================================ */
  for (const [x, z] of [[-3.15, 2.2], [3.35, 4.0], [-3.2, 7.6], [3.6, 9.6], [-1.6, 13.6], [6.6, 14.2], [2.6, 18.6], [10.6, 18.8], [-9.4, 1], [15.6, -4], [15.6, -12], [15.6, -22]]) poller(x, z);
  q([-14, -0.03, 32], [48, 0, 0], [0, 0, -70.5], 'erde', { dichte: 2, teil: 'garten' });
  const wegFrei = (x, z) => { const a = Math.atan2(z - 9, 21.1 - x), r = Math.hypot(21.1 - x, z - 9); return !((z > 0 && z < 10 && x > -3.3 && x < 3.5) || (z >= 9 && a < 1.0 && Math.abs(r - 21) < 4.6) || (x > -9.2 && x < 15.6 && z > -37 && z < 0.6) || (z > 0 && z < 3.6 && x > 2 && x < 15.7)); };
  agave(-4.4, 2.6, 1.15); agave(-5.9, 1.9, 0.9); gras(-4.0, 1.4, 0.95); gras(-5.1, 3.5, 1); gras(-3.9, 4.7, 0.9); agave(-4.3, 6.1, 1); agave(4.7, 4.6, 1.2); gras(4.2, 5.8, 0.9); busch(5.6, 6.3, 1); agave(5.2, 7.6, 1); gras(4.3, 7.4, 0.8); olive(6.9, 0, 5.2, 1.5, 560); olive(-7.4, 0, 8.4, 1.55, 560);
  { const orte = []; let v = 0; while (orte.length < 215 && v++ < 9000) { const x = zuf(-17, 27), z = zuf(-30, 27); if (!wegFrei(x, z) || orte.some(([a, b]) => Math.hypot(a - x, b - z) < 1.05) || (z < 0 && x < 15.7 && x > -9)) continue; orte.push([x, z]); }
    orte.forEach(([x, z], i) => { const k = i % 12; if (k < 3) agave(x, z, zuf(0.7, 1.25)); else if (k < 6) gras(x, z, zuf(0.8, 1.25)); else if (k < 10) busch(x, z, zuf(0.9, 1.7), k < 8 ? [0.115, 0.145, 0.055] : [0.15, 0.16, 0.075]); else if (k === 10) fels(x, z, zuf(0.4, 1.0)); else if (z < 1 && x < 0) gras(x, z, 1); else olive(x, 0, z, zuf(1.2, 1.7), 420); }); }
  fels(1.4, 17.8, 1.15, 0.5); fels(-3.9, 10.5, 0.8); fels(-9.5, 5.5, 0.9);
  for (let i = 0; i < 46; i++) { const r = i % 4, c = (i / 4) | 0; stell(17.5 + c * 0.62 + (r % 2) * 0.3, 0.2 + r * 0.4, 9.5 - c * 0.5 - (r % 2) * 0.24, 0.68 + zuf(-0.05, 0.05)); polster(0, 0, 0, zuf(0.7, 0.8), 0.38, zuf(0.5, 0.62), ton([0.24, 0.215, 0.185], 0.2), 0.02); }

  // Bewegliche Türflügel (nicht im Licht-Bild, sie bekommen ihr Licht aus der Umgebung)
  const tueren = { hoehe: 4.02, breite: 2.08, angel: [-2.04, 2.17] };
  return { flaechen, glas, gegen, tueren };
}

// Plätze im Licht-Bild: jede Fläche als Rechteck an die tiefste freie Stelle; je Ecke der Gegenstände ein Punkt im zweiten Bild
export function lichtPlaetze(form, B = 2048) {
  const l = form.flaechen.map((f, i) => i).sort((a, b) => form.flaechen[b].lh - form.flaechen[a].lh || form.flaechen[b].lb - form.flaechen[a].lb || a - b), voll = new Uint16Array(B);
  for (const i of l) { const f = form.flaechen[i]; let gut = 65535, wo = 0;
    for (let x = 0; x + f.lb <= B; x++) { let h = 0, k = x; for (; k < x + f.lb; k++) { if (voll[k] > h) h = voll[k]; if (h >= gut) break; } if (h < gut) { gut = h; wo = x; if (!h) break; } else if (k < x + f.lb) x = k; }
    f.lx = wo; f.ly = gut; voll.fill(gut + f.lh, wo, wo + f.lb); }
  const ab = Math.max(...voll), n = form.gegen.ort.length / 3, H = Math.ceil(n / B);
  return { B, H, ab, n, stand: form.flaechen.length + '-' + n + '-' + ab };
}
