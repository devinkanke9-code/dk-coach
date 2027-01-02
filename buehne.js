// DK Coach — 3D-Bühne mit Drehknöpfen, Foto „So macht's Devin“ und „Coach DK erklärt“.
// Gemeinsam für Kunden-App (app.js) und Trainer-Seite (app/src/index.html lädt es aus 3d/). Aussehen: buehne.css.
// d = Übung wie in daten.js: { n: Name, m: Muskeln, a: 3D-Eintrag, t/f/v: Technik/Fehler/Vorsicht, k: eigene Erklärpunkte, b: Foto }
// lade3d() liefert die 3D-Module zusammen ({ Ansicht, animation, … }).
import { mischen, mischenAus, kannMischen, STUMM_HINWEIS } from './ton-mix.js';
import { erklaerPunkte, lesezeit, ART_NAME } from './coach.js';
import { ersatz, ersatzKachel, kachelFrei, kann3d, mitFrist, FRIST } from './ersatz.js';

function h(tag, attrs, ...kinder) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kinder.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}

// Look 5 (28.11.2026): Hintergrund der kleinen Vorschaubilder in der Farbe der Welt (--vorschau-grund aus sport.css, immer #RRGGBB). Fehlt die Variable (Trainer-Seite), gilt der alte feste Wert.
function vorschauGrund(sonst) { const v = getComputedStyle(document.documentElement).getPropertyValue('--vorschau-grund').trim(); return /^#[0-9a-f]{6}$/i.test(v) ? parseInt(v.slice(1), 16) : sonst; }

// Farbwelt „Klar“: Boden der Bühne neutral statt bläulich (die Hell-Farbe in figur.js gehört zur Lagune)
function klarerBoden(a) {
  // Look 5 (28.11.2026): In der Kunden-App ist auch „Lagune“ neutral hell (Türkis-Grün statt Blau). Erkennbar an --vorschau-grund aus sport.css; die Trainer-Seite hat die Variable noch nicht und bleibt wie bisher.
  const l = document.documentElement.dataset.look, look5 = !!getComputedStyle(document.documentElement).getPropertyValue('--vorschau-grund').trim();
  if (!(l === 'lagune' && look5)) return;   // 09.12.2026: „klar“ ist jetzt die dunkle Welt Wasser, hell ist nur DK Hell
  for (const o of a.szene.children) if (o.isMesh && o.geometry.type === 'CircleGeometry') { o.material.color.set(0xffffff); o.material.emissive.set(0xe8e8ed); }
}

// Zeichen für den Glasknopf (08.12.2026): als SVG-Element gebaut, kein HTML-Text
function zeichen(klasse, d) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', klasse); p.setAttribute('d', d); s.append(p);
  return s;
}

// 3D-Ansicht bauen und freigeben (02.01.2027). Browser erlauben nur etwa 16 Grafik-Flächen je Seite: dispose() allein gibt keine zurück, nach 16 geöffneten Übungen ging sonst die älteste aus.
function freigeben(a) { if (!a) return; try { a.entsorgen(); } catch (e) { /* schon weg */ } try { a.renderer.forceContextLoss(); } catch (e) { /* schon verloren */ } }
const fehler = (grund, e) => Object.assign(e instanceof Error ? e : new Error(grund), { grund });
// Fehlt der Körper (koerper.bin oder eins seiner Bilder), baut figur.js eine Puppe ohne Kleidung. Die zeigen wir nie: einmal nachladen, sonst gilt es als Ladefehler.
let koerperLaedt = null;
const koerperHolen = () => koerperLaedt || (koerperLaedt = import('./figur-modell.js').then(async (K) => { if (!K.koerper()) { K.koerperFrei(); await K.ladeKoerper(); } }).finally(() => { koerperLaedt = null; }));
const istPuppe = (M, a) => !!(M.Figur && a.figur instanceof M.Figur);
// leinwand(): liefert je Versuch eine frische Zeichenfläche
async function ansichtBauen(M, leinwand, opt, ms) {
  const bau = () => { try { return new M.Ansicht(leinwand(), opt); } catch (e) { throw fehler(kann3d() ? 'verloren' : 'geraet', e); } };
  let a = bau(); if (!istPuppe(M, a)) return a;
  freigeben(a);
  try { await mitFrist(koerperHolen(), ms); } catch (e) { throw fehler(e.grund || 'laden', e); }
  a = bau(); if (istPuppe(M, a)) { freigeben(a); throw fehler('laden'); }
  return a;
}

// Einarmiges Kurzhantelrudern (02.01.2027): Der Ausschnitt passt zur gebeugten Haltung. Vorher kommt die Figur aber aufrecht herein und holt die Hantel, dabei waren Kopf und Hut oben abgeschnitten.
// Solange sie steht, schaut die Kamera weiter weg und höher, danach gleitet sie an ihren Platz. Nur diese Übung, alle anderen bleiben, wie sie sind.
const IM_STEHEN = (a) => !!a && a.vorlage === 'rudern' && !!a.optionen && a.optionen.art === 'einarmig' && a.optionen.last === 'kurzhanteln';
function kopfImBild(a) {
  const k = a.kamera, st = a.steuerung; if (!st || !a.ziel) return;
  const richtung = k.position.clone().sub(a.ziel).normalize(), stelle = (ziel, ab) => { st.target.copy(ziel); k.position.copy(ziel).addScaledVector(richtung, ab); k.lookAt(ziel); k.updateMatrixWorld(); };
  if (a.canvas.clientHeight < 420) { a.ziel.y += 0.06; a.basisAbstand *= 1.1; }   // kleine Bühne (iPhone SE): der Hut lag unter den Knöpfen oben
  if (!a.intro) { stelle(a.ziel, a.basisAbstand); return; }
  const ziel = a.ziel.clone(); ziel.y = Math.max(ziel.y, 0.95);
  let ab = a.basisAbstand;
  for (; ab < a.basisAbstand * 1.75; ab *= 1.04) { stelle(ziel, ab); if (ziel.clone().setY(2).project(k).y < 0.6) break; }   // 2 m = Hut-Oberkante im Stehen, mit Luft für die Knöpfe
  const weit = a.fokus = { ziel, abstand: ab }, uhr = setInterval(() => {
    if (a.fokus !== weit) { clearInterval(uhr); return; }
    if (!a.intro) { clearInterval(uhr); a.fokus = { ziel: a.ziel.clone(), abstand: a.basisAbstand, zurueck: true }; }
  }, 100);
}

// Training am Handy (02.01.2027): Oben liegen „Minimieren“, „Beenden“ und „Schmerzen“, unten der Name der Übung. In Safari ist die Bühne so niedrig, dass der Kopf hinter den Knöpfen lag.
// Darum passt die Kamera die ganze Figur in die freie Fläche dazwischen ein: erst die stehende Figur, solange sie hereinkommt, dann die Übung. Sonst ändert sich nichts.
// nochmal: Die Bühne hat eine andere Höhe (das Blatt unten ist gewachsen). Dann gleitet die Kamera nach, außer jemand hat selbst gezoomt oder Coach DK zeigt gerade etwas.
function insFreie(M, a, el, nochmal) {
  const tm = el.closest('.tm-geteilt'), st = a.steuerung, k = a.kamera; if (!tm || !st || !a.ziel || innerWidth > 479) return false;
  const c = a.canvas.getBoundingClientRect(), r = tm.querySelector('.tm-figur-rechts'), n = tm.querySelector('.tm-figur-kopf'); if (!r || !n || !c.height) return false;
  const oben = r.getBoundingClientRect().bottom - c.top + 6, name = n.getBoundingClientRect().top - c.top + 4;
  const unten = Math.max(name, Math.min(oben + 150, c.height - 16)); if (unten - oben < 60) return false;   // ganz wenig Platz (iPhone SE): der Kopf ist frei, die Beine dürfen hinter den Namen
  const P = a.ziel.constructor, richtung = k.position.clone().sub(st.target).normalize();
  if (!nochmal) {
    const box = new M.THREE.Box3(); for (const t of [0, 0.5, 1]) { a.bild(t); a.figur.gruppe.updateMatrixWorld(true); box.expandByObject(a.figur.gruppe); }
    a.frei = { box, ziel: a.ziel.clone(), ab: a.basisAbstand, weit: st.maxDistance, Box3: M.THREE.Box3 };
  } else if (!a.frei || a.hinweisAktiv || a.zeigenAn || (!a.fokus && Math.abs(k.position.distanceTo(st.target) / a.basisAbstand - 1) > 0.08)) return false;
  const F = a.frei, ecken = (b) => [b.min.x, b.max.x].flatMap((x) => [b.min.y, b.max.y].flatMap((y) => [b.min.z, b.max.z].map((z) => new P(x, y, z))));
  const probe = k.clone(), passt = (punkte) => {   // Abstand nur größer, nie kleiner; dann hoch oder runter, bis die Figur in der Mitte der freien Fläche steht
    const ziel = F.ziel.clone(); let ab = F.ab;
    for (let i = 0; i < 6; i++) {
      probe.position.copy(ziel).addScaledVector(richtung, ab); probe.lookAt(ziel); probe.updateMatrixWorld();
      const y = punkte.map((p) => (1 - p.clone().project(probe).y) / 2 * c.height), o = Math.min(...y), u = Math.max(...y);
      const zuHoch = (u - o) / (unten - oben); if (zuHoch > 1.01) ab = Math.min(ab * zuHoch, F.ab * 2.6);
      ziel.y += (oben + Math.max(0, (name - oben - u + o) / 2) - o) * 2 * ab * Math.tan(k.fov * Math.PI / 360) / c.height;
    }
    return { ziel, abstand: ab };
  };
  const ende = passt(ecken(F.box)), m = F.ziel, steht = a.intro ? passt(ecken(new F.Box3(new P(m.x - 0.3, 0, m.z - 0.3), new P(m.x + 0.3, 1.98, m.z + 0.3)))) : null;
  a.ziel.copy(ende.ziel); a.basisAbstand = ende.abstand; st.maxDistance = Math.max(F.weit, ende.abstand * 1.5);
  const jetzt = steht || ende;
  if (!nochmal) { st.target.copy(jetzt.ziel); k.position.copy(jetzt.ziel).addScaledVector(richtung, jetzt.abstand); k.lookAt(jetzt.ziel); k.updateMatrixWorld(); }
  if (!steht) { a.fokus = nochmal ? { ziel: ende.ziel.clone(), abstand: ende.abstand, zurueck: true } : null; return true; }
  a.fokus = steht;
  const uhr = setInterval(() => {
    if (a.fokus !== steht) { clearInterval(uhr); return; }
    if (!a.intro) { clearInterval(uhr); a.fokus = { ziel: a.ziel.clone(), abstand: a.basisAbstand, zurueck: true }; }
  }, 100);
  return true;
}

// Bühne: dreht per Finger oder Knopf, die Übung läuft dabei weiter. fotoGross(src) zeigt das Foto groß (optional).
// frage() (optional, nur Kunden-App im Training, Devin 11.12.2026): Knopf „Ich hab eine Frage“ in der Erklär-Blase, öffnet „Coach DK fragen“ mit Sprech-Kreis.
export function buehne({ lade3d, fotoGross, frage }) {
  const neueLeinwand = () => h('canvas', { 'aria-label': '3D-Figur, mit dem Finger drehen' });
  let canvas = neueLeinwand(), benutzt = false;   // benutzt: hier lief schon eine Ansicht, der nächste Aufbau braucht eine frische Fläche
  const knopf = (text, label, fn, extra) => h('button', Object.assign({ class: 'rund', type: 'button', 'aria-label': label, onclick: fn, text }, extra || {}));
  let ansicht = null, ruht = false;
  const auto = knopf('360°', 'Automatisch drehen', () => { if (!ansicht) return; const an = !ansicht.steuerung.autoRotate; ansicht.autoDrehen(an); auto.setAttribute('aria-pressed', String(an)); }, { 'aria-pressed': matchMedia('(prefers-reduced-motion: reduce)').matches ? 'false' : 'true' });   // QA 25.11.2026: bei weniger Bewegung nicht von selbst drehen
  // Abspielen/Pause als Glasknopf über der Figur (08.12.2026): zwei Zeichen, welches zu sehen ist, entscheidet aria-pressed (buehne.css). spielStand liest immer den echten Stand der Figur.
  const spielStand = () => pause.setAttribute('aria-pressed', String(!!ansicht && !ansicht.laeuft));
  const pause = knopf('', 'Pause', () => { if (!ansicht) return; ansicht.laeuft = !ansicht.laeuft; spielStand(); }, { 'aria-pressed': 'false' });
  pause.classList.add('spiel-glas');
  pause.append(zeichen('sg-pause', 'M7.4 5h3.3v14H7.4zM13.3 5h3.3v14h-3.3z'), zeichen('sg-spiel', 'M8.6 4.9v14.2c0 .5.5.8.9.5l10.8-7.1c.4-.2.4-.8 0-1L9.5 4.4c-.4-.3-.9 0-.9.5z'));
  const langsam = knopf('½×', 'Langsam', () => { if (!ansicht) return; ansicht.tempo = ansicht.tempo === 1 ? 0.4 : 1; langsam.setAttribute('aria-pressed', String(ansicht.tempo !== 1)); }, { 'aria-pressed': 'false' });
  const links = knopf('⟲', 'Nach links drehen', () => { if (!ansicht) return; ansicht.drehe(-45); auto.setAttribute('aria-pressed', 'false'); });
  const rechts = knopf('⟳', 'Nach rechts drehen', () => { if (!ansicht) return; ansicht.drehe(45); auto.setAttribute('aria-pressed', 'false'); });
  // Foto neben der Figur: So macht's Devin (nur wenn es zur Übung ein Foto gibt)
  const fotoBild = h('img', { alt: '', onerror: () => { foto.hidden = true; } });
  const foto = h('button', { class: 'devin-foto', type: 'button', hidden: true, 'aria-label': 'Foto vergrößern: So macht’s Devin', onclick: () => fotoGross && fotoGross(fotoBild.src) },
    fotoBild, h('span', { text: 'So macht’s Devin' }));
  // Coach DK erklärt: Figur hält an, Körperteil leuchtet, Pfeil und Text; mit Stimme, wenn es zur Übung Sprachdateien gibt (d.s, nur Kunden-App)
  let gezeigt = null, erk = null, zuletzt = null;
  const erklaerKnopf = h('button', { class: 'erklaer-knopf', type: 'button', hidden: true, onclick: () => {
    if (!ansicht || !gezeigt) return;
    if (erk) erk.ende();
    erk = erklaerung(ansicht, gezeigt, el, () => { erk = null; ansicht.autoDrehen(auto.getAttribute('aria-pressed') === 'true'); spielStand(); }, frage);
  } }, h('span', { class: 'ek-welle', 'aria-hidden': 'true' }), 'Coach DK erklärt');
  const el = h('div', { class: 'buehne' }, h('div', { class: 'glanz' }), canvas, foto, erklaerKnopf,
    h('div', { class: 'steuer' }, links, auto, pause, langsam, rechts),
    h('p', { class: 'tipp', text: 'Wischen zum Drehen · zwei Finger zum Zoomen' }));
  // Seite 1 / Seite 2 (02.01.2027): bei einseitigen Übungen (d.zs === 1) zeigt die Figur nach drei Wiederholungen von selbst die andere Seite. Antippen legt die Seite fest.
  let seite = 1, seiteFest = false, seiteUhr = 0, seiteRunde = 0;
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seiteKnoepfe = [1, 2].map((n) => h('button', { type: 'button', 'aria-pressed': String(n === 1), text: 'Seite ' + n, onclick: () => { seiteFest = true; seiteZeigen(n); } }));
  const seiten = h('div', { class: 'seiten-wahl', role: 'group', 'aria-label': 'Welche Seite zeigt die Figur?', hidden: true }, seiteKnoepfe);
  function seiteZeigen(n, sofort) {
    seite = n; seiteKnoepfe.forEach((k, i) => k.setAttribute('aria-pressed', String(i + 1 === n)));
    if (!ansicht || !ansicht.andereSeite || !!ansicht.gespiegelt === (n === 2)) return;
    if (erk) erk.ende();
    const tun = () => { if (ansicht) { ansicht.andereSeite(seite === 2); canvas.style.opacity = ''; } };
    if (sofort || ruhig) tun(); else { canvas.style.opacity = '0'; setTimeout(tun, 170); }
  }
  function seiteWechseln() {   // nur am Anfang einer Wiederholung, nie mitten in der Bewegung
    if (!ansicht || seiteFest || ruhig || erk || !ansicht.laeuft || ansicht.ruhen || ansicht.intro || ansicht.festT != null || !gezeigt || gezeigt.zs !== 1) return;
    const ges = ((ansicht.uebung && ansicht.uebung.dauer) || [1, 0.4, 2, 0.5]).reduce((a, b) => a + b, 0), r = Math.floor(ansicht.zeit / ges);
    if (r < seiteRunde) seiteRunde = 0;
    if (r - seiteRunde >= 3) { seiteRunde = r; seiteZeigen(seite === 1 ? 2 : 1); }
  }
  el.append(seiten);
  let passUhr = 0;
  const passe = () => { if (!ansicht) return; ansicht.groesse(); clearTimeout(passUhr); if (ansicht.frei) passUhr = setTimeout(() => { if (ansicht && ansicht.frei && canvas.clientHeight) insFreie(null, ansicht, el, true); }, 160); };
  const beobachter = window.ResizeObserver ? new ResizeObserver(passe) : null;
  let sicht = null;   // Figur rechnet nur, solange sie im Bild ist (17.11.2026)
  // Ersatz statt leerer Fläche (02.01.2027, ersatz.js): Bild derselben Übung, kurze Schritte, „Nochmal versuchen“
  let tafel = null, lauf = 0, gerettet = 0, letztesO;
  const tafelWeg = () => { if (tafel) tafel.weg(); tafel = null; el.classList.remove('mit-ersatz', 'fehlt'); };
  function ersatzZeigen(d, grund) {
    if (erk) erk.ende();
    clearInterval(seiteUhr); el.classList.remove('laedt'); el.classList.add('ohne', 'mit-ersatz'); erklaerKnopf.hidden = true; seiten.hidden = true;
    const fokus = !!tafel && tafel.el.contains(document.activeElement);
    if (tafel) tafel.weg();
    tafel = ersatz({ d, grund, bild: standBild(d.a), nochmal: () => { if (gezeigt) zeige(gezeigt, letztesO); } });
    el.append(tafel.el); if (fokus) { const k = tafel.el.querySelector('button'); k.focus({ preventScroll: true }); }
  }
  function abbauen() {
    clearInterval(seiteUhr); if (erk) erk.ende();
    const a = ansicht; ansicht = null; if (a) a.fokus = null; freigeben(a);
    if (beobachter) beobachter.disconnect(); if (sicht) { sicht.disconnect(); sicht = null; } window.removeEventListener('resize', passe);
  }
  function leinwandNeu() {
    if (benutzt) { const c = neueLeinwand(); canvas.replaceWith(c); canvas = c; }
    benutzt = true; const c = canvas; let uhr = 0;
    // Das Gerät nimmt die Grafik weg (zu viel offen, App lange im Hintergrund): kurz warten, ob sie wiederkommt, dann einmal selbst neu aufbauen, sonst Ersatz
    c.addEventListener('webglcontextlost', () => {
      if (!ansicht || c !== canvas) return;
      const pruefe = () => {
        if (!ansicht || c !== canvas || !gezeigt) return;
        if (document.hidden) { uhr = setTimeout(pruefe, 1000); return; }
        const d = gezeigt; abbauen();
        if (!el.isConnected) return;
        if (performance.now() - gerettet > 30000) { gerettet = performance.now(); zeige(d, Object.assign({}, letztesO, { direkt: true })); } else ersatzZeigen(d, 'verloren');
      };
      clearTimeout(uhr); uhr = setTimeout(pruefe, 1200);
    });
    c.addEventListener('webglcontextrestored', () => clearTimeout(uhr));
    return c;
  }
  async function zeige(d, o) {
    const nr = ++lauf; letztesO = o;
    if (erk) erk.ende();
    gezeigt = d;
    foto.hidden = !d.b;
    if (d.b) fotoBild.src = d.b;
    if (!d.a) { tafelWeg(); el.classList.remove('laedt'); el.classList.add('ohne'); erklaerKnopf.hidden = true; seiten.hidden = true; return; }
    const alt = tafel && tafel.d === d;
    if (!kann3d()) { ersatzZeigen(d, 'geraet'); tafel.d = d; return; }
    if (tafel && !alt) tafelWeg();   // andere Übung: nie das alte Bild stehen lassen
    if (!tafel) { el.classList.remove('ohne'); if (!ansicht) el.classList.add('laedt'); }   // beim neuen Versuch bleibt das Bild stehen, bis die Figur da ist
    erklaerKnopf.hidden = !!tafel || !erklaerPunkte(d).length;
    seiten.hidden = !!tafel || d.zs !== 1; seiteFest = !!(o && o.seite); seiteRunde = 0;
    const gilt = () => el.isConnected && gezeigt === d && nr === lauf;
    const panne = (e) => { if (!gilt()) return; ersatzZeigen(d, e.grund || (kann3d() ? 'laden' : 'geraet')); tafel.d = d; };
    let M;
    const holt = lade3d();
    try { M = await mitFrist(holt); } catch (e) {
      panne(e);
      if (e.grund === 'zeit') holt.then(() => { if (gilt()) zeige(d, o); }, () => { if (gilt()) { ersatzZeigen(d, 'laden'); tafel.d = d; } });   // kommt sie doch noch, zeigt sie sich von selbst
      return;
    }
    if (!gilt()) return;
    if (!ansicht) {
      // Licht und Ringe der Bühne in den Farben der Seite (Farbwelt in stil.css)
      const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || undefined;
      let neu;
      try { neu = await ansichtBauen(M, leinwandNeu, { effekte: true, hell: !/^(obsidian|gold|sport|champagner|wild|klar)$/.test(document.documentElement.dataset.look || ''), farbeA: css('--verlauf-a'), farbeB: css('--verlauf-b') }, FRIST); } catch (e) { panne(e); return; }
      if (!gilt() || ansicht) { freigeben(neu); return; }
      ansicht = neu;
      klarerBoden(ansicht);
      ansicht.beiDrehStopp = () => auto.setAttribute('aria-pressed', 'false');
      ansicht.start();
      if (beobachter) beobachter.observe(canvas); else window.addEventListener('resize', passe);
      if (window.IntersectionObserver) { sicht = new IntersectionObserver((l) => { if (ansicht) ansicht.ruhen = !l[l.length - 1].isIntersecting; }); sicht.observe(canvas); }
    }
    tafelWeg(); el.classList.remove('laedt', 'ohne');
    erklaerKnopf.hidden = !erklaerPunkte(d).length; seiten.hidden = d.zs !== 1;
    el.classList.remove('wechsel'); void el.offsetWidth; el.classList.add('wechsel');
    ansicht.groesse();
    // Ablauf davor (hinlaufen, greifen) nur, wenn eine andere Übung kommt, nicht bei jedem Satz derselben Übung im Training
    ansicht.einleitung = !(o && o.direkt) && zuletzt !== d.n; zuletzt = d.n;
    ansicht.geraete.scheiben = o && o.scheiben ? o.scheiben : null;   // Bestleistung: echte Scheiben auf der Stange
    ansicht.frei = null; ansicht.zeige(M.animation(d.a), d.m); if (!insFreie(M, ansicht, el) && IM_STEHEN(d.a)) kopfImBild(ansicht);
    seiteZeigen(d.zs === 1 && o && o.seite ? o.seite : 1, true);
    clearInterval(seiteUhr); if (d.zs === 1) seiteUhr = setInterval(seiteWechseln, 120);
    ansicht.autoDrehen(auto.getAttribute('aria-pressed') === 'true');
    spielStand();
    if (ruht) ansicht.stopp();
  }
  return {
    el,
    zeige,
    // Coach DK fragen (07.12.2026): die Figur zeigt eine Antwort (Grün, Rot, Linie, Anhalten; figur.js zeigeAntwort), null = wieder normal. false, wenn es (noch) nicht geht
    zeigeAntwort(z) { if (erk && z) erk.ende(); return !!(ansicht && typeof ansicht.zeigeAntwort === 'function' && (ansicht.zeigeAntwort(z || null), z)); },
    // Im Training gibt der Ablauf die Seite vor (erst Seite 1, dann Seite 2)
    seite(n) { seiteFest = true; seiteZeigen(n); },
    ruhe(an) { if (an === ruht) return; ruht = an; if (ansicht) { if (an) ansicht.stopp(); else ansicht.start(); } },
    weg() { lauf++; abbauen(); tafelWeg(); }
  };
}

// Erklärt eine Übung Punkt für Punkt auf der 3D-Bühne. fertig() kommt, wenn die Erklärung zu Ende ist oder abgebrochen wurde.
export function erklaerung(ansicht, d, buehneEl, fertig, frage) {   // frage: optional, Knopf „Ich hab eine Frage“ (sonst wie bisher, z. B. Trainer-Seite und Gym-Station)
  const punkte = erklaerPunkte(d);
  // Stimme (01.12.2026, Devin wählte Stimme 3): d.s = Sprachdateien [Name, Punkt 1 … n, Schluss] aus build.js, 0 = fehlt (dann still wie bisher).
  // Ein einziges Audio-Element, angelegt im Tipp auf „Coach DK erklärt“ (iPhone spielt Ton nur nach einem Tipp). Ton aus/an merkt sich das Handy (dk_stimme).
  // Lädt eine Datei nicht (offline, langsam) oder fehlt sie, geht es nach der Lesezeit weiter wie ohne Stimme.
  const sDateien = Array.isArray(d.s) && d.s.length === punkte.length + 2 ? d.s : null;
  let ton = null, tonAn = false, tonWarte = null;
  if (sDateien) {
    try { tonAn = localStorage.getItem('dk_stimme') !== 'aus'; } catch (e) { tonAn = true; }
    try { ton = new Audio(); ton.preload = 'auto'; mischen(); } catch (e) { ton = null; }   // mischen: andere Musik läuft weiter (ton-mix.js)
  }
  // Dateien liegen unter stimme/ neben index.html; aus „Mein Charakter“ (charakter/…) eine Ebene höher
  const stimmeUrl = (f) => new URL((/\/charakter\//.test(location.pathname) ? '../' : '') + 'stimme/' + f + '.mp3', location.href).href;
  const SVG = 'http://www.w3.org/2000/svg';
  const svg = (tag, attrs) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs || {})) e.setAttribute(k, v); return e; };
  const pfeil = svg('svg', { class: 'erklaer-pfeil', 'aria-hidden': 'true' });
  const spitze = svg('marker', { id: 'ek-spitze', viewBox: '0 0 10 10', refX: '6', refY: '5', markerWidth: '5', markerHeight: '5', orient: 'auto-start-reverse' });
  spitze.append(svg('path', { d: 'M0,0 L10,5 L0,10 z', fill: 'currentColor' }));
  const defs = svg('defs'); defs.append(spitze);
  const linie = svg('path', { class: 'ek-linie', 'marker-end': 'url(#ek-spitze)' });
  const kern = svg('circle', { class: 'ek-kern', r: '7' });
  pfeil.append(defs, linie, kern);
  const art = h('span', { class: 'eb-art' });
  const text = h('p', { class: 'eb-text' });
  const leiste = h('div', { class: 'eb-punkte' });
  // Zeitleiste: zeigt, wann der nächste Punkt kommt
  const zeit = h('div', { class: 'eb-zeit' }, h('i'));
  const pauseKnopf = h('button', { class: 'eb-knopf', type: 'button', 'aria-label': 'Pause', text: '❚❚', onclick: () => { pausiert = !pausiert; pauseKnopf.textContent = pausiert ? '▶' : '❚❚'; pauseKnopf.setAttribute('aria-label', pausiert ? 'Weiter' : 'Pause'); gehe(Math.max(0, i)); } });
  // Lautsprecher-Knopf nur, wenn es Stimme gibt: aus = still und nur lesen, an = der Punkt beginnt neu mit Stimme
  const tonBild = svg('svg', { viewBox: '0 0 24 24', width: '18', height: '18', 'aria-hidden': 'true' });
  const tonZeigen = () => {
    tonBild.textContent = '';
    tonBild.append(svg('path', { d: 'M4 9h3.5L12 5v14l-4.5-4H4z', fill: 'currentColor' }));
    if (tonAn) { tonBild.append(svg('path', { d: 'M15.5 9a4 4 0 0 1 0 6', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' }), svg('path', { d: 'M18 6.5a7.5 7.5 0 0 1 0 11', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' })); }
    else tonBild.append(svg('path', { d: 'M15.5 9.5l5 5m0-5l-5 5', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round' }));
    if (tonKnopf) { tonKnopf.setAttribute('aria-label', tonAn ? 'Stimme aus' : 'Stimme an'); tonKnopf.setAttribute('aria-pressed', String(!tonAn)); }
  };
  const tonKnopf = sDateien && ton ? h('button', { class: 'eb-knopf eb-ton', type: 'button', onclick: () => {
    tonAn = !tonAn;
    try { localStorage.setItem('dk_stimme', tonAn ? 'an' : 'aus'); } catch (e) { /* privates Fenster: gilt nur jetzt */ }
    tonZeigen();
    if (!vorbei && !pausiert) neuStarten();
  } }, tonBild) : null;
  if (tonKnopf) tonZeigen();
  // Blase einklappen (Kundenwunsch 01.12.2026): Auf dem Handy verdeckt der Text manchmal die Figur. Leiste antippen oder wegwischen = nur noch eine schmale Zeile,
  // die Stimme erklärt weiter und der Pfeil bleibt sichtbar; nochmal antippen oder zurückwischen = wieder ganz.
  let zu = false, griffY = null;
  const ebGriff = h('button', { class: 'eb-griff', type: 'button', 'aria-label': 'Text einklappen', 'aria-expanded': 'true',
    onpointerdown: (e) => { griffY = e.clientY; try { ebGriff.setPointerCapture(e.pointerId); } catch (x) { /* egal */ } },
    onpointerup: (e) => { if (griffY == null) return; const dy = e.clientY - griffY; griffY = null; einklappen(Math.abs(dy) < 8 ? !zu : (oben ? dy < 0 : dy > 0)); },
    onpointercancel: () => { griffY = null; },
    onclick: (e) => { if (e.detail === 0) einklappen(!zu); } }, h('span', { 'aria-hidden': 'true' }));
  function einklappen(an) { zu = an; blase.classList.toggle('zu', zu); ebGriff.setAttribute('aria-expanded', String(!zu)); ebGriff.setAttribute('aria-label', zu ? 'Text zeigen' : 'Text einklappen'); }
  // KI-Hinweis (07.12.2026): Die Stimme ist Devins Stimme, mit KI erzeugt (Devins Ja zur Hörprobe). Nur wenn wirklich gesprochen wird (d.s gibt es nur in der Kunden-App,
  // die Trainer-Seite bleibt ohne). Eigene Zeile, damit er auch eingeklappt (.zu blendet Text und Knöpfe aus) sichtbar bleibt.
  const kiHinweis = sDateien && ton ? h('p', { class: 'eb-ki' }, h('span', { class: 'eb-ki-zeichen', text: 'KI', 'aria-hidden': 'true' }), 'Stimme mit KI aus Devins Stimme erzeugt' + (kannMischen() ? '. ' + STUMM_HINWEIS : '')) : null;
  // Ich hab eine Frage (Devin 11.12.2026): Erklärung beenden und „Coach DK fragen“ öffnen, das im selben Tipp zuhört (iPhone hört nur nach einem Tipp)
  const frageKnopf = typeof frage === 'function' ? h('button', { class: 'eb-frage', type: 'button', onclick: () => { ende(); frage(); } },
    zeichen('eb-frage-zeichen', 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4M9 21h6'), 'Ich hab eine Frage') : null;
  const blase = h('div', { class: 'erklaer-blase', role: 'status', 'aria-live': 'polite' },
    ebGriff,
    h('div', { class: 'eb-kopf' }, art, tonKnopf, h('button', { class: 'eb-knopf', type: 'button', 'aria-label': 'Erklärung beenden', text: '✕', onclick: () => ende() })),
    text,
    h('div', { class: 'eb-nav' },
      h('button', { class: 'eb-knopf', type: 'button', 'aria-label': 'Vorheriger Punkt', text: '◀', onclick: () => gehe(Math.max(0, i - 1)) }),
      leiste, pauseKnopf,
      h('button', { class: 'eb-knopf', type: 'button', 'aria-label': 'Nächster Punkt', text: '▶', onclick: () => gehe(i + 1) })),
    zeit, kiHinweis, frageKnopf);
  buehneEl.append(pfeil, blase);
  buehneEl.classList.add('erklaert');
  ansicht.autoDrehen(false);
  let i = -1, pausiert = false, warte = null, vorbei = false, oben = false;

  // Pfeil von der Blase zum leuchtenden Körperteil, jedes Bild neu; die Blase weicht nach oben aus, wenn das Teil dahinter wäre
  ansicht.beiBild = () => {
    const pos = ansicht.hinweisBildschirm();
    if (!pos || !pos.sichtbar) { pfeil.classList.remove('an'); return; }
    const H = buehneEl.clientHeight, bh = blase.offsetHeight;
    if (!oben && pos.y > H - bh - 40) oben = true; else if (oben && pos.y < H - bh - 120) oben = false;
    blase.classList.toggle('oben', oben);
    ebGriff.classList.toggle('unten', oben);   // Blase oben: Leiste an der Unterkante
    const ax = Math.min(Math.max(pos.x, blase.offsetLeft + 30), blase.offsetLeft + blase.offsetWidth - 30);
    const ay = oben ? blase.offsetTop + bh + 4 : blase.offsetTop - 4;
    const dx = pos.x - ax, dy = pos.y - ay, l = Math.hypot(dx, dy) || 1;
    if (l < 40) { pfeil.classList.remove('an'); return; }
    const ex = pos.x - dx / l * 22, ey = pos.y - dy / l * 22;
    linie.setAttribute('d', `M${ax.toFixed(1)},${ay.toFixed(1)} Q${ax.toFixed(1)},${((ay + ey) / 2).toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`);
    kern.setAttribute('cx', pos.x.toFixed(1)); kern.setAttribute('cy', pos.y.toFixed(1));
    pfeil.classList.add('an');
  };
  function zeigeBlase(kopf, inhalt, klasse) {
    blase.className = 'erklaer-blase ' + klasse + (oben ? ' oben' : '') + (zu ? ' zu' : '');
    pfeil.setAttribute('class', 'erklaer-pfeil ' + klasse);
    art.textContent = kopf; text.textContent = inhalt;
    text.classList.remove('neu'); void text.offsetWidth; text.classList.add('neu');
    leiste.textContent = '';
    punkte.forEach((p, j) => leiste.append(h('span', { class: 'eb-p ' + p.art + (j === i ? ' jetzt' : j < i ? ' war' : '') })));
  }
  function tonStopp() {
    clearTimeout(tonWarte);
    if (ton) { ton.onended = ton.onerror = ton.onloadedmetadata = null; try { ton.pause(); } catch (e) { /* schon still */ } }
  }
  function stoppen() { clearTimeout(warte); tonStopp(); zeit.firstChild.style.transition = 'none'; zeit.firstChild.style.width = '0'; }
  // Zeitleiste über ms voll laufen lassen
  function balken(ms) {
    const b = zeit.firstChild;
    b.style.transition = 'none'; b.style.width = '0'; void b.offsetWidth;
    b.style.transition = 'width ' + ms + 'ms linear'; b.style.width = '100%';
  }
  // Nach ms zum nächsten Schritt; die Zeitleiste läuft dabei voll
  function spaeter(ms, weiter) {
    balken(ms);
    warte = setTimeout(weiter, ms);
  }
  // Satz j sprechen (0 = Name, 1 … n = Punkte, n + 1 = Schluss), weiter kurz nach seinem Ende. Ohne Datei, mit Ton aus oder bei Fehler: nach ms wie ohne Stimme.
  function sprich(j, ms, weiter) {
    tonStopp();
    const f = sDateien && tonAn && ton ? sDateien[j] : 0;
    if (!f) return spaeter(ms, weiter);
    let erledigt = false;
    const still = () => { if (erledigt || vorbei) return; erledigt = true; tonStopp(); spaeter(ms, weiter); };
    ton.onloadedmetadata = () => {
      if (erledigt || vorbei) return;
      const dauer = isFinite(ton.duration) ? ton.duration * 1000 : 0;
      if (!dauer) return still();
      clearTimeout(tonWarte);
      balken(dauer + 600);
      tonWarte = setTimeout(still, dauer + 5000);   // Ton bleibt hängen: nicht ewig warten
    };
    ton.onended = () => { if (erledigt || vorbei) return; erledigt = true; tonStopp(); warte = setTimeout(weiter, 600); };
    ton.onerror = still;
    tonWarte = setTimeout(still, 3000);   // Netz zu langsam oder offline: ohne Ton weiter
    ton.src = stimmeUrl(f);
    try { const p = ton.play(); if (p && p.catch) p.catch(still); } catch (e) { still(); }
  }
  // Ton an/aus mitten in der Erklärung: den Schritt neu beginnen
  function neuStarten() {
    if (vorbei) return;
    if (i < 0) { stoppen(); sprich(0, 1800, () => gehe(0)); }
    else if (i >= punkte.length) { stoppen(); sprich(punkte.length + 1, 2600, ende); }
    else gehe(i);
  }
  function gehe(n) {
    if (vorbei) return;
    stoppen();
    if (n >= punkte.length) return d.zs && ansicht.andereSeite && i !== punkte.length && !zweite ? andere() : schluss();
    if (zweite) { zweite = false; ansicht.andereSeite(seiteVorher); }
    i = n;
    const p = punkte[i];
    ansicht.hinweis(p.teil ? p : null);
    zeigeBlase(ART_NAME[p.art] + ' · ' + (i + 1) + '/' + punkte.length, p.text, p.art);
    if (!pausiert) sprich(i + 1, lesezeit(p.text), () => gehe(i + 1));
  }
  // Andere Seite (02.01.2027): Die Punkte zeigen nur eine Seite. Danach läuft die Übung einmal als Spiegelbild, erst dann ist Schluss
  let zweite = false, seiteVorher = null;
  function andere() {
    i = punkte.length - 1; zweite = true;
    if (seiteVorher == null) seiteVorher = !!ansicht.gespiegelt;
    ansicht.hinweis(null); ansicht.andereSeite(!seiteVorher); ansicht.zeit = 0;
    zeigeBlase('Andere Seite', 'Jetzt dasselbe mit der anderen Seite. Trainiere beide Seiten gleich oft.', 'technik');
    if (!pausiert) spaeter(Math.min(10500, Math.max(5000, ((ansicht.uebung && ansicht.uebung.dauer) || [1, 0.4, 2, 0.5]).reduce((a, b) => a + b, 0) * 1000)), schluss);
  }
  function schluss() {
    i = punkte.length;
    ansicht.hinweis(null);
    zeigeBlase('Coach DK', 'Jetzt bist du dran. Achte auf diese Punkte!', 'technik');
    sprich(punkte.length + 1, 2600, ende);
  }
  function ende() {
    if (vorbei) return;
    vorbei = true; stoppen();
    if (ton) { try { ton.removeAttribute('src'); ton.load(); } catch (e) { /* schon frei */ } ton = null; mischenAus(); }
    ansicht.beiBild = null; ansicht.hinweis(null); if (seiteVorher != null) ansicht.andereSeite(seiteVorher);
    pfeil.remove(); blase.remove(); buehneEl.classList.remove('erklaert');
    fertig();
  }
  // Start: Name der Übung, dann Punkt für Punkt
  zeigeBlase('Coach DK erklärt', d.n, 'technik');
  sprich(0, 1800, () => gehe(0));
  return { ende };
}

// Standbilder der Figur für Listen (eine unsichtbare Bühne malt sie nacheinander, danach aus dem Zwischenspeicher)
const standCache = new Map();
let standAnsicht = null, standHing = false;
const standNachA = new WeakMap();   // Bewegung der Übung → ihr gemaltes Bild, für den Ersatz in der großen Bühne
const standBild = (a) => (a && standNachA.get(a)) || '';
function standWeg() { const a = standAnsicht; standAnsicht = null; if (!a) return; freigeben(a); if (a.canvas) a.canvas.remove(); }
const verloren = (a) => { try { return a.renderer.getContext().isContextLost(); } catch (e) { return true; } };
// Nie mitten im Wischen malen (30.12.2026): erst wenn die Seite 0,6 s ruht
let letztScroll = -1e9;
window.addEventListener('scroll', () => { letztScroll = performance.now(); }, { passive: true });
const scrollRuhe = async (ab = 0) => { while (performance.now() - Math.max(letztScroll, ab) < 600) await new Promise((r) => setTimeout(r, 120)); };
// Farbwelt mit einem Tipp (18.11.2026, antippen.js „dk-look“): Die Vorschaubilder entstehen danach neu in den neuen Farben; vorher half dafür nur Neuladen
window.addEventListener('dk-look', () => { standCache.clear(); standWeg(); });
// Reparatur 09.12.2026 (Beispiel friert 5,1 s ein): Die Bilder entstehen jetzt mit Pausen (Übersetzen in Portionen, Warten auf den Grafikchip ohne Anhalten).
// Damit zwei Aufrufe sich dabei nicht in die Quere kommen (eine unsichtbare Bühne für alle), laufen sie nacheinander.
let standKette = Promise.resolve();
export function standbilder(lade3d, ziele, datenZu) {
  const p = standKette.then(() => standbilderJetzt(lade3d, ziele, datenZu));
  standKette = p.catch(() => {});
  return p;
}
async function standbilderJetzt(lade3d, ziele, datenZu) {
  if (!ziele.length) return;
  // Ohne 3D kein leeres Kästchen (02.01.2027): das fertige Bild derselben Übung. Hängt das Laden, warten die nächsten Listen nur noch kurz
  const ausDatei = () => ziele.forEach((el) => { const id = el.dataset.vorschau; if (!id || el.querySelector('img')) return; if (standCache.has(id)) el.replaceChildren(h('img', { src: standCache.get(id), alt: '' })); else ersatzKachel(el, id); });
  if (!kann3d()) return ausDatei();
  await scrollRuhe(performance.now() + 600);
  let M;
  const bauen = async () => {
    if (standAnsicht && !verloren(standAnsicht)) return;
    standWeg();
    let c = null;
    const flaeche = () => { if (c) c.remove(); c = document.createElement('canvas'); c.width = 192; c.height = 192; c.style.cssText = 'position:fixed;left:-500px;top:0;width:192px;height:192px'; document.body.append(c); return c; };
    try { standAnsicht = await ansichtBauen(M, flaeche, { standbild: true, hell: !/^(obsidian|gold|sport|champagner|wild|klar)$/.test(document.documentElement.dataset.look || ''), hintergrund: vorschauGrund(document.documentElement.dataset.look === 'obsidian' ? 0x1b2123 : document.documentElement.dataset.look === 'sport' ? 0x1a1c20 : document.documentElement.dataset.look === 'champagner' ? 0x202124 : document.documentElement.dataset.look === 'gold' ? 0x17171c : document.documentElement.dataset.look === 'klar' ? 0xf5f5f7 : 0xd6ecf8), farbeA: getComputedStyle(document.documentElement).getPropertyValue('--verlauf-a').trim(), farbeB: getComputedStyle(document.documentElement).getPropertyValue('--verlauf-b').trim() }, standHing ? 1500 : FRIST); } catch (e) { if (c) c.remove(); throw e; }
    klarerBoden(standAnsicht);
  };
  try { M = await mitFrist(lade3d(), standHing ? 1500 : FRIST); await scrollRuhe(); await bauen(); standHing = false; } catch (e) { standHing = e.grund === 'zeit'; return ausDatei(); }
  for (const el of ziele) {
    const id = el.dataset.vorschau, d = datenZu(id);
    if (!d || !d.a) continue;
    if (!standCache.has(id)) {
      const a = M.animation(d.a);
      if (!a) continue;
      while (document.documentElement.dataset.welle) await new Promise((r) => setTimeout(r, 120));   // B1: nicht mitten in die Welle vom START-Knopf
      await scrollRuhe();
      if (!standAnsicht) return;
      if (verloren(standAnsicht)) { try { await bauen(); } catch (e) { return ausDatei(); } }
      const ansicht = standAnsicht, weg = () => ansicht !== standAnsicht;   // Farbwelt gewechselt: die Bühne ist dann neu
      ansicht.zeige(a, d.m);
      if (M.sanftUebersetzen) { await M.sanftUebersetzen(ansicht.renderer, ansicht.szene, ansicht.kamera, ansicht.szene, { abbruch: weg }); if (weg()) return; }   // Reparatur 09.12.2026
      ansicht.standbild(0.55);
      if (M.grafikFertig) { await M.grafikFertig(ansicht.renderer, weg); if (weg()) return; }   // Reparatur 09.12.2026: fertig zeichnen lassen, dann wartet das Lesen nicht mehr
      if (verloren(ansicht)) { ersatzKachel(el, id); continue; }   // mitten im Malen verloren: kein schwarzes Bild merken
      standCache.set(id, ansicht.canvas.toDataURL('image/jpeg', 0.82)); if (!id.includes('|') && typeof d.a === 'object') standNachA.set(d.a, standCache.get(id));
      await new Promise((r) => setTimeout(r, 0));
    }
    if (!el.isConnected) continue;
    kachelFrei(el); el.textContent = ''; el.append(h('img', { src: standCache.get(id), alt: '' }));
  }
}
