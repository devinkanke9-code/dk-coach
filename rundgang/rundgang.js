// DK Coach — Rundgang durchs Studio im Sportwagen (Testversion, 1.1.2027). Devin: „eine Linie … du kannst dann aus seiner Perspektive rumgucken … fährst dann wild und dann geht’s weiter zu dem nächsten Bild“.
// Wisch nach oben: Gas geben, geradeaus, und du bist im nächsten Raum. Wisch zur Seite: umsehen. Der Weg dazwischen kommt nicht vor.
// Das Studio kommt aus studio3d.js, die Farben aus farben.js, Coach DK und das Auto aus auto.js, seine Antworten aus fragen.js. Hier stehen die Räume, die Steuerung und das Gespräch.
import { RAEUME, KUNDE, hier, antwort, vorladen } from './fragen.js';
const $ = (id) => document.getElementById(id), seite = $('seite'), bild = $('bild'), strecke = $('strecke'), orte = [...$('texte').children], LETZTE = orte.length - 1;
const klemme = (x, a, b) => Math.min(b, Math.max(a, x)), ruhig = matchMedia('(prefers-reduced-motion: reduce)');
const SPERRE = 700, DAUER = 1500;   // Millisekunden: so früh darf der nächste Wisch kommen, so lange dauert ein Sprung
const start = klemme(parseInt(location.hash.slice(1), 10) - 1 || 0, 0, LETZTE);
let p = start, k = start, v = 0, ziel = start, da = -1, fahrt = null, welt = null, breite = 0, offen = false;

const punkte = orte.map((o, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = o.dataset.ort; b.addEventListener('click', () => fahre(i, true)); strecke.append(b); return b; });
const zeige = (i) => { if (i === da) return; da = i; orte.forEach((o, j) => { o.hidden = j !== i; }); punkte.forEach((b, j) => j === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));  history.replaceState(null, '', '#' + (i + 1)); if (auto) auto.winke(); raumFragen(); if (breite) masse(); };
const linie = () => strecke.style.setProperty('--x', ((sprung ? sprung.ab + (p - sprung.ab) * Math.abs(sprung.an - sprung.ab) : p) * breite / (LETZTE + 1)).toFixed(1) + 'px');

// Weiter weg als ein Raum: Er fährt los und kommt gleich im richtigen Raum an, ohne die Räume dazwischen
let sprung = null; const klaere = () => { if (!sprung) return; const ab = Math.round(p) === sprung.ab; if (!ab) { const d = sprung.an - Math.round(p); p += d; k += d; } sprung = null; };
function fahre(i, sofort) {
  i = klemme(i, 0, LETZTE); const jetzt = performance.now(); if (!sofort && fahrt && jetzt - fahrt.t0 < SPERRE) return; if (i === ziel && fahrt) return; ziel = i; if (i === da) raumFragen();
  if (ruhig.matches || !welt) { p = k = i; v = 0; fahrt = null; zeige(i); linie(); male1(); return; }
  klaere(); let bis = i; const weit = Math.abs(i - p); if (weit < 0.0005) { fahrt = null; return; } const ab = Math.round(p); if (Math.abs(i - ab) > 1) { sprung = { ab, an: i }; bis = ab + Math.sign(i - ab); }
  const weg = Math.abs(bis - p), T = weg < 0.7 ? 450 + (DAUER - 450) * weg : DAUER; fahrt = { von: p, bis, v0: klemme(v * T / 1000, -3.2 * weg, 3.2 * weg), t0: jetzt, T };
}
const kurve = (f, t) => { const a = t * t * t, b = t * t; return f.von * (2 * a - 3 * b + 1) + f.v0 * (a - 2 * b + t) + f.bis * (3 * b - 2 * a); };

/* ---------- Eingaben ---------- */
// Nach oben oder unten = fahren, zur Seite = umsehen. Die erste Bewegung entscheidet, danach bleibt es dabei
let zug = null, gezogen = -1e4, gier = 0, gierV = 0, gierZ = 0;   // gier = wohin du schaust, gierZ = dorthin zieht der Finger
seite.addEventListener('pointerdown', (e) => { if ((e.target.closest('a, button') && !e.target.closest('#coach')) || !e.isPrimary || !welt) return; zug = { x: e.clientX, y: e.clientY, p, letzte: [], art: null, id: e.pointerId }; if (Math.abs(gierV) > 0.02) gierV = 0; });
const grad = (px) => px / innerWidth * Math.max(1.5, weite);   // ein Wisch über die ganze Breite dreht ungefähr um das, was du gerade siehst
addEventListener('pointermove', (e) => {
  if (!zug || e.pointerId !== zug.id) return; const dx = e.clientX - zug.x, dy = zug.y - e.clientY;
  if (!zug.art) { if (Math.hypot(dx, dy) < 7) return; zug.art = Math.abs(dx) > Math.abs(dy) ? 'sehen' : 'fahren'; gezogen = e.timeStamp; zug.ab = zug.art === 'sehen' ? dx : dy; if (zug.art === 'fahren') { fahrt = null; klaere(); zug.p = p; zug.soll = p; } else zug.gier = gierZ; seite.classList.add('zieht'); }
  const d = zug.art === 'sehen' ? dx : dy; zug.letzte.push([e.timeStamp, d]); if (zug.letzte.length > 6) zug.letzte.shift();
  if (zug.art === 'sehen') { gierZ = zug.gier + grad(d - zug.ab); return; }
  let n = zug.p + (d - zug.ab) / (innerHeight * 0.55); if (n < 0) n *= 0.12; if (n > LETZTE) n = LETZTE + (n - LETZTE) * 0.12; zug.soll = klemme(n, Math.floor(zug.p + 1e-6) - 1, Math.ceil(zug.p - 1e-6) + 1);
});
const los = (e) => {
  if (!zug || e.pointerId !== zug.id) return; const z = zug; zug = null; seite.classList.remove('zieht'); if (!z.art) return;
  const l = z.letzte, a = l[0], b = l[l.length - 1], tempo = l.length > 1 && e.timeStamp - b[0] < 80 ? (b[1] - a[1]) / Math.max(1, b[0] - a[0]) : 0;
  if (z.art === 'sehen') { gierV = ruhig.matches ? 0 : klemme(grad(tempo * 1000), -5, 5); if (Math.abs(grad(b[1] - z.ab)) > 0.25) geschaut(); return; }
  const weg = b[1] - z.ab, basis = Math.round(z.p); let n = Math.round(p); if (Math.abs(tempo) > 0.18 || Math.abs(weg) > 50) { const r = Math.sign(Math.abs(tempo) > 0.18 ? tempo : weg); n = r > 0 ? Math.max(basis, Math.floor(z.p + 1e-6)) + 1 : Math.min(basis, Math.ceil(z.p - 1e-6)) - 1; } ziel = -1; fahre(n, true);
};
addEventListener('pointerup', los); addEventListener('pointercancel', los);
const geschaut = () => seite.classList.add('kennt');   // den Hinweis zum Umsehen braucht er nur einmal
// Mausrad und Trackpad: hoch und runter fährt, zur Seite schaut. Der Nachlauf nach einem Wisch zählt nicht als neuer Wisch
let radT = 0, radS = 0, radGesperrt = false;
addEventListener('wheel', (e) => {
  if (e.target.closest && e.target.closest('#chat')) return; e.preventDefault(); if (offen || e.ctrlKey) return; const mal = e.deltaMode === 1 ? 16 : 1; if (welt && (Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey)) { gierZ -= klemme((e.deltaX || e.deltaY) * mal, -200, 200) * 0.0022; gierV = 0; geschaut(); return; } const d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * mal, jetzt = e.timeStamp, neu = jetzt - radT > 160; radT = jetzt;
  const schneller = Math.abs(d) > radS * 1.6 && Math.abs(d) > 24; radS = Math.max(Math.abs(d), neu ? 0 : radS * 0.9); if (neu || (schneller && fahrt && jetzt - fahrt.t0 > SPERRE) || !fahrt && schneller) radGesperrt = false; if (radGesperrt || Math.abs(d) < 4) return;
  if (fahrt && performance.now() - fahrt.t0 < SPERRE) return; radGesperrt = true; fahre(ziel + Math.sign(d));
}, { passive: false });
addEventListener('keydown', (e) => { if (offen || (e.target.closest && e.target.closest('#chat')) || e.metaKey || e.ctrlKey || e.altKey) return; const auf = e.target.closest && e.target.closest('a, button'), r = { ArrowDown: 1, ArrowUp: -1, PageDown: 1, PageUp: -1 }[e.key] || (e.key === ' ' && !auf ? (e.shiftKey ? -1 : 1) : 0); if (welt && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); gierZ += e.key === 'ArrowLeft' ? 0.3 : -0.3; gierV = 0; geschaut(); } else if (r) { e.preventDefault(); if (!e.repeat || !fahrt) fahre(ziel + r); } else if (e.key === 'Home') fahre(0, true); else if (e.key === 'End') fahre(LETZTE, true); });
for (const n of ['gesturestart', 'gesturechange']) addEventListener(n, (e) => e.preventDefault());

/* ---------- Die Räume: Platz (x, z), Fahrtrichtung r in Grad (180 = ins Studio hinein), Anlauf und Auslauf in Metern. blick = wohin du zuerst schaust (plus = links). aussen = Blick auf das Auto: Winkel, Abstand; reden = derselbe Blick im Gespräch, immer von vorn ---------- */
const ORTE = [
  { x: 1.1, z: 11.5, r: 180, an: 2, ab: 11, draussen: true, aussen: [-155, 3.5], reden: [28, 3.2] },
  { x: 0.35, z: -3, r: 180, an: 3.2, ab: 6, blick: 8, aussen: [24, 2.3] },
  { x: 0.35, z: -15.5, r: 180, an: 5, ab: 5, blick: 34, aussen: [-30, 2.3] },
  { x: 9.74, z: -18.3, r: 180, an: 6, ab: 1.6, blick: 0, aussen: [8, 2.2] },
  { x: 11, z: -19.72, r: 90, an: 1, ab: 0.35, blick: -48, aussen: [62, 1.95] },
  { x: 0.35, z: 9.6, r: 0, an: 6.5, ab: 1, draussen: true, aussen: [30, 4] }
], RAD = Math.PI / 180;
const ABEND = { abend: 1, tuer: 1, sonne: 16 }, LICHT = [{ abend: 0, hell: 10, tuer: 1 }, { abend: 0, hell: 8, tuer: 1 }, { ...ABEND, hell: 5.2 }, { ...ABEND, hell: 4.2 }, { ...ABEND, hell: 3.2 }, { ...ABEND, hell: 5.6 }];
const WEG = ORTE.map((o, i) => ({ t: i * 10, p: [o.x, 1, o.z], z: [o.x, 1, o.z - 1], w: 45, name: String(i), ...LICHT[i] }));   // für studio3d.js: nur Licht und Himmel, die Kamera stellt diese Datei
// x = 2,3 heißt: Raum 2 verlassen, zu 60 % weg. x = 2,8: kurz vor Raum 3. s läuft von −1 (kommt an) über 0 (steht) bis 1 (ist weg)
const wo = (x) => { x = klemme(x, -0.2, LETZTE + 0.2); let r = Math.round(x), s = (x - r) * 2; if (sprung && r !== sprung.ab) r = sprung.an; return { r: klemme(r, 0, LETZTE), s }; };

/* ---------- Takt ---------- */
let malT = 0, letzter = 0, lauft = false, mess = [], guete = 1, zeichneT = 0, seitWechsel = 0;
const dprEcht = window.devicePixelRatio || 1; Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => dprEcht * guete });   // studio3d.js liest die Auflösung hier ab
let auto = null, nahe = 0, redetBis = 0, redetAus = 0; const coach = $('coach'), chat = $('chat');
// Übergang: Das letzte Bild zieht in Fahrtrichtung auseinander und gibt den nächsten Raum frei
const schnitt = document.createElement('canvas'), sx = schnitt.getContext('2d'); schnitt.className = 'r-schnitt'; let schnittArt = null, schnittT = 0, raumAlt = -1, drinAlt = null;
function halteFest(art) { const L = welt.leinwand, b = schnitt.width = Math.round(L.clientWidth / 2), h = schnitt.height = Math.round(L.clientHeight / 2); if (!b || !h) return; sx.globalAlpha = 1; sx.drawImage(L, 0, 0, b, h); if (art === 'fahrt') for (let i = 1; i < 9; i++) { const z = 1 + i * 0.035; sx.globalAlpha = 1 / (i + 1); sx.drawImage(L, b / 2 * (1 - z), h * 0.52 * (1 - z), b * z, h * z); } schnittArt = art; schnittT = 1; }
let weite = 1.2;   // Blickwinkel zur Seite, für das Ziehen mit dem Finger
function einBild(o, dt) {
  const O = ORTE[o.r], kam = welt.kamera, b = seite.clientWidth, h = seite.clientHeight, im = b / h, s = o.s, weg = Math.abs(s), drin = !!auto && !O.draussen && chat.hidden; let q = null;
  if (kam.view) kam.clearViewOffset(); welt.stelle(o.r * 10); const m = s > 0 ? s * O.ab : s * O.an, r = O.r * RAD, ort = { x: O.x + Math.sin(r) * m, z: O.z + Math.cos(r) * m, r, raum: o.r }, frei = 1 - klemme(weg * 1.7, 0, 1), gz = gier * frei * frei * (3 - 2 * frei); if (auto) auto.fahre(ort, dt);
  if (drin || !auto) {   // aus dem Auto
    kam.fov = Math.min(100, (im >= 1 ? 66 : 78) + 18 * weg * weg); const g = (O.blick || 0) * RAD * frei + gz; if (auto) auto.auge(kam, g, im >= 1 ? -0.19 : -0.17); else { kam.position.set(ort.x, 1.2, ort.z); kam.rotation.set(0, r + Math.PI + g, 0, 'YXZ'); }
  } else {   // von außen: Wer zur Seite wischt, geht ums Auto herum
    const [w, d] = !chat.hidden && O.reden || O.aussen, a = r + w * RAD - gz, D = d * (im >= 1 ? 1 : O.draussen ? 1.45 : 1.05), mit = O.draussen ? 0.72 : 1, ax = O.x + (ort.x - O.x) * mit, az = O.z + (ort.z - O.z) * mit; kam.fov = (im >= 1 ? 46 : 58) + 12 * weg * weg;
    kam.position.set(ax + Math.sin(a) * D, O.draussen ? 1.35 : 1.15, az + Math.cos(a) * D); kam.up.set(0, 1, 0); kam.lookAt(ax * 0.5 + ort.x * 0.5, O.draussen ? 1.0 : 0.55, az * 0.5 + ort.z * 0.5);
  }
  kam.updateProjectionMatrix(); kam.updateMatrixWorld(); weite = 2 * Math.atan(Math.tan(kam.fov * RAD / 2) * im);
  if (auto) { auto.rede(performance.now() < redetBis && performance.now() > redetAus); auto.zeige(kam, dt, drin); if (!drin) q = auto.platz(kam, b, h);
    const an = chat.hidden ? 0 : 1; nahe = an;
    // Das Bild rutscht hoch, wenn das Auto sonst hinter Text oder Leiste läge
    randJ += (rand - randJ) * (randJ ? Math.min(1, dt * 5) : 1); const tief = !q ? 0 : q.da ? klemme(q.unten - (h - randJ), 0, h * 0.3) * (1 - nahe) : 0; if (tief > 0.5) { kam.setViewOffset(b, h, 0, tief, b, h); q = { ...q, oben: q.oben - tief, unten: q.unten - tief }; }
    if (drin) kam.setViewOffset(b, h, 0, h * (im < 1 ? 0.09 : 0.1), b, h);
    if (nahe > 0 && q && q.da) { const hoch = q.unten - q.oben, c = chat.getBoundingClientRect(), seitlich = c.width < b * 0.8, frei = seitlich ? [c.left, h] : [b, c.top || h * 0.46], ziel = Math.min(frei[1] * (seitlich ? 0.5 : 0.6), 420), z = klemme(ziel / Math.max(40, hoch), 0.6, 3.2), mx = q.x, my = (q.oben + q.unten) / 2, zx = frei[0] / 2, zy = frei[1] * (seitlich ? 0.56 : 0.58);
      kam.setViewOffset(b * z, h * z, mx * z - zx, my * z - zy, b, h); q = { ...q, x: zx, oben: zy - hoch * z / 2, unten: zy + hoch * z / 2 }; } }
  welt.male(); if (auto) auto.male(kam); return q;
}
function maleAlles(dt) {
  const o = wo(k), drin = chat.hidden; if (!schnitt.isConnected) bild.append(schnitt);
  if (raumAlt >= 0 && raumAlt !== o.r) { if (!ruhig.matches) { einBild({ r: raumAlt, s: o.s < 0 ? 1 : -1 }, 0); halteFest('fahrt'); } gier = gierZ = gierV = 0; } else if (drinAlt !== null && drinAlt !== drin && !ruhig.matches) { einBild(o, 0, drinAlt); halteFest('weich'); }
  raumAlt = o.r; drinAlt = drin; const q = einBild(o, dt);
  if (schnittArt) { schnittT -= dt / 0.28; const f = schnittArt === 'fahrt' ? Math.min(1, Math.max((1 - Math.abs(o.s)) / 0.45, 1 - Math.max(0, schnittT) - (fahrt ? 0 : 1))) : 1 - schnittT; if (f >= 1) { schnittArt = null; schnitt.style.opacity = 0; } else { schnitt.style.opacity = (1 - f).toFixed(3); schnitt.style.transform = schnittArt === 'fahrt' ? 'scale(' + (1 + 0.5 * f).toFixed(3) + ')' : 'none'; } }
  knopfAn(q, seite.clientWidth, seite.clientHeight);
}
function knopfAn(q, b, h) {
  const da_ = q && q.da && q.unten > 0 && q.oben < h; coach.hidden = !da_ || !chat.hidden; if (coach.hidden) return; const hoch = Math.max(72, q.unten - q.oben), breit = Math.max(72, hoch * 0.72);
  coach.style.width = breit.toFixed(0) + 'px'; coach.style.height = hoch.toFixed(0) + 'px'; coach.style.transform = 'translate(' + (q.x - breit / 2).toFixed(1) + 'px,' + ((q.oben + q.unten) / 2 - hoch / 2).toFixed(1) + 'px)'; coach.classList.toggle('steht', !fahrt && !(zug && zug.art));
}
const male1 = () => { if (welt) maleAlles(0.05); };
function takt(n) {
  if (!lauft) return; requestAnimationFrame(takt); const roh = n - letzter, dt = Math.min(0.05, Math.max(0, roh / 1000)); letzter = n; const alt = p;
  if (zug && zug.art === 'fahren') p += (zug.soll - p) * (1 - Math.exp(-dt * 18));
  else if (fahrt) { const t = (performance.now() - fahrt.t0) / fahrt.T; if (t >= 1) { p = fahrt.bis; fahrt = null; klaere(); } else p = kurve(fahrt, Math.max(0, t)); }
  if (dt > 0) v += ((p - alt) / dt - v) * (1 - Math.exp(-dt * 18)); if (!fahrt && !zug && Math.abs(v) < 0.002) v = 0;
  k += (p - k) * (1 - Math.exp(-dt * 14)); if (Math.abs(p - k) < 0.00005) k = p; zeige(wo(p).r); linie(); if (!ruhig.matches) welt.W.zeit.value += dt;
  if (zug || fahrt) gierV *= zug && zug.art === 'sehen' ? 1 : 0.8; gierZ += gierV * dt; gierV *= Math.exp(-dt * 3.4); if (Math.abs(gierV) < 0.01) gierV = 0; gier += (gierZ - gier) * (ruhig.matches ? 1 : 1 - Math.exp(-dt * 20)); if (Math.abs(gierZ - gier) < 0.0004) gier = gierZ;
  const steht = !fahrt && !zug && k === p && gier === gierZ && !gierV && !schnittArt; if (steht && n - zeichneT < 28) return; zeichneT = n;   // im Stand reichen 30 Bilder, das schont den Akku
  maleAlles(Math.min(0.1, (n - malT) / 1000 || 0)); malT = n;
  if (steht) { if (mess.length > 40 && n - seitWechsel > 800) { const m = mess.slice().sort((a, b) => a - b)[Math.floor(mess.length * 0.7)]; mess = []; seitWechsel = n; if (m > 21 && guete > 0.5) { guete *= 0.82; dispatchEvent(new Event('resize')); male1(); } } } else if (roh < 200) mess.push(roh);
}
const an = () => { if (lauft || !welt || document.hidden || offen) return; lauft = true; letzter = performance.now(); requestAnimationFrame(takt); }, aus = () => { lauft = false; };
let rand = 90, randJ = 0; const masse = () => { breite = strecke.clientWidth; linie(); rand = innerHeight <= 500 ? 62 : innerWidth >= 800 ? 92 : innerHeight - orte[Math.max(0, da)].getBoundingClientRect().top + 10; };
addEventListener('resize', () => { masse(); male1(); });

/* ---------- Ohne 3D: dieselben Räume als Bilder ---------- */
const hoch = matchMedia('(max-aspect-ratio: 1/1)'), bildVon = (i) => 'bild-' + (i + 1) + (hoch.matches ? '-hoch.webp' : '-breit.webp');
// Bis das Studio in 3D steht, zeigt dieselbe Ansicht ein fertiges Bild: kein schwarzer Bildschirm
const vorab = document.createElement('div'); { vorab.className = 'r-vorab'; const i = new Image(); i.alt = ''; i.src = bildVon(start); vorab.append(i); seite.prepend(vorab); new MutationObserver(() => { if (vorab.isConnected) i.src = bildVon(da); }).observe(strecke, { subtree: true, attributeFilter: ['aria-current'] }); }
const vorabWeg = () => setTimeout(() => vorab.remove(), 700);
function ersatz() {
  if (welt) { welt.ende(); welt = null; aus(); } const i = new Image(); i.className = 'f-ersatz'; i.alt = ''; bild.replaceChildren(i); seite.classList.add('da', 'kennt'); vorabWeg(); const setze = () => { i.src = bildVon(da); }; hoch.addEventListener('change', setze); new MutationObserver(setze).observe(strecke, { subtree: true, attributeFilter: ['aria-current'] }); setze();
  let y = 0; seite.addEventListener('touchstart', (e) => { y = e.touches[0].clientY; }, { passive: true }); seite.addEventListener('touchend', (e) => { const d = y - e.changedTouches[0].clientY; if (Math.abs(d) > 40) fahre(ziel + Math.sign(d), true); });
}

/* ---------- Gespräch mit Coach DK ---------- */
const verlauf = $('verlauf'), fragenBox = $('fragen'), feld = $('frage'); let begruesst = -1;
const el = (n, k, t) => { const e = document.createElement(n); if (k) e.className = k; if (t) e.textContent = t; return e; };
const mitNummern = (p, t) => { let i = 0; for (const m of t.matchAll(/\b(112|0800 111 0 111|116 111|0221 892031)\b/g)) { p.append(t.slice(i, m.index)); const a = el('a', '', m[0]); a.href = 'tel:' + m[0].replace(/ /g, ''); p.append(a); i = m.index + m[0].length; } p.append(t.slice(i)); return p; };
function sage(r) {
  const p = mitNummern(el('p'), r.a); verlauf.append(p); if (r.hilfe) verlauf.append(mitNummern(el('p', 'hilfe'), r.hilfe)); if (r.analyse) { const a = el('a', 'r-analyse', $('weiter').textContent); a.href = $('weiter').getAttribute('href'); verlauf.append(a); }
  redetAus = performance.now() + 120; redetBis = redetAus + klemme(r.a.length * 48, 700, 4200); while (verlauf.children.length > 40) verlauf.firstChild.remove(); verlauf.scrollTop += p.getBoundingClientRect().top - verlauf.getBoundingClientRect().top - 2;   // der Anfang der Antwort bleibt immer lesbar
  if (r.raum !== undefined) { const n = r.raum === '+' ? ziel + 1 : r.raum === '-' ? ziel - 1 : r.raum; setTimeout(() => fahre(n, true), 650); }
}
async function frage(text, fertig) { text = text.trim(); if (!text) return; verlauf.append(el('p', 'ich', text)); verlauf.scrollTop = verlauf.scrollHeight; const r = fertig || await antwort(text); sage(r); }
function raumFragen() {
  if (chat.hidden || da !== ziel) return; const r = RAEUME[da];   // unterwegs sagt er nichts, erst am Ziel
  if (begruesst !== da) { begruesst = da; sage({ a: r.hallo }); }
  fragenBox.replaceChildren(...r.fragen.map((f) => { const b = el('button', '', f); b.type = 'button'; b.addEventListener('click', () => frage(f, hier(f))); return b; })); fragenBox.scrollLeft = 0;
}
function reden() { if (!chat.hidden) return; chat.hidden = false; seite.classList.add('spricht'); raumFragen(); if (auto) auto.winke(1.4); $('chat-zu').focus({ preventScroll: true }); male1(); }
function ausgeredet() { if (chat.hidden) return; chat.hidden = true; seite.classList.remove('spricht'); redetBis = 0; feld.blur(); male1(); const f = coach.hidden ? document.querySelector('#texte section:not([hidden]) .r-frag') : coach; if (f) f.focus({ preventScroll: true }); }
coach.setAttribute('aria-label', 'Coach DK fragen'); coach.addEventListener('click', (e) => { if (e.timeStamp - gezogen < 500 && gezogen > 0) return; reden(); });
for (const b of document.querySelectorAll('.r-frag')) b.addEventListener('click', reden);
$('chat-zu').addEventListener('click', ausgeredet); chat.addEventListener('keydown', (e) => { if (e.key === 'Escape') ausgeredet(); }); feld.addEventListener('focus', () => vorladen().catch(() => {}));
$('frage-form').addEventListener('submit', (e) => { e.preventDefault(); const t = feld.value; feld.value = ''; frage(t); });
// Tastatur am Handy: Das Blatt bleibt über ihr
if (window.visualViewport) { const vv = visualViewport, setze = () => { const u = Math.max(0, innerHeight - vv.height - vv.offsetTop); chat.style.bottom = u > 80 ? u + 'px' : ''; chat.classList.toggle('tippt', u > 80); chat.style.maxHeight = u > 80 ? Math.round(vv.height * 0.72) + 'px' : ''; }; vv.addEventListener('resize', setze); vv.addEventListener('scroll', setze); }

// Wer schon Kunde ist, geht zurück zu seinem Training statt zur Analyse. „Zurück“ führt dahin, wo man herkam
if (KUNDE) { $('weiter').textContent = 'Zu deinem Training'; $('weiter').href = '../'; }
const app = navigator.standalone === true, vonHier = (() => { try { const u = new URL(document.referrer), start = new URL('../', location.href); return u.origin === start.origin && u.pathname.replace(/index\.html$/, '') === start.pathname; } catch (e) { return false; } })();
if (app) $('heim').textContent = 'Zurück';
if (app || vonHier) { const zurueck = (e) => { if (history.length < 2) return; e.preventDefault(); history.back(); }; $('heim').addEventListener('click', zurueck); if (KUNDE) $('weiter').addEventListener('click', zurueck); }   // dieselbe Stelle auf der Startseite statt wieder ganz oben

zeige(start); masse();
(async () => {
  try {
    if (!window.WebGL2RenderingContext) throw 0; const [THREE, m] = await Promise.all([import('three'), import('../studio3d.js')]), [F, form] = await Promise.all([import('./farben.js'), import('../studio-form.js')]); F.faerben(form.STOFFE); const figur = import('./auto.js'); THREE.DefaultLoadingManager.setURLModifier((u) => u.replace(/^\.\/start\//, '../start/'));
    m.FAHRT.splice(0, m.FAHRT.length, ...WEG); const baue = () => m.studio3d(THREE, bild, { beiFehler: ersatz, ...F.LICHT }), w = await baue().catch(() => new Promise((r) => setTimeout(r, 700)).then(baue));   // schlechtes Netz: ein zweiter Versuch
    if (!w) throw 0; try { auto = await (await figur).coachAuto(w, { schwach: matchMedia('(max-width: 800px), (pointer: coarse)').matches }); } catch (e) { console.warn('Rundgang ohne Auto', e); }
    welt = w; male1(); if (auto) auto.winke(3); window.__fahrt = { get auto() { return auto; }, reden, frage, schau: (x) => { gier = gierZ = x; gierV = 0; male1(); }, setze: (x) => { fahrt = zug = sprung = null; p = k = x; v = 0; ziel = Math.round(x); male1(); }, welt: w, stand: () => ({ p, k, v, ziel, da, guete, gier, wo: wo(k) }), fahre }; masse(); seite.classList.add('da'); vorabWeg(); an();
    // Beim Zurückkommen startet studio3d.js seinen eigenen Lauf: gleich wieder anhalten, hier fährt nur der Finger
    document.addEventListener('visibilitychange', () => { w.halt(); if (document.hidden) aus(); else an(); });
  } catch (e) { console.warn('Rundgang ohne 3D', e); ersatz(); }
})();
