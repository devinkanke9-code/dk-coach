// DK Coach — Coach DK im Status als drehbare 3D-Figur (31.12.2026, Devin: „der ist ganz links, als 3D-Figur kannst du drehen, wie du willst. Und der guckt, wo deine Maus ist … Proteine, Chicken-mäßig. Dann kannst du das halten, der verfolgt das mit seinen Augen“,
// Seit 02.01.2027 tropft nichts mehr (Devin): Hat er eine Weile nichts zu tun, posiert er, läuft ein Stück oder macht Curls (kuer). coach-raum.js lädt die Datei erst, wenn das Menü aufgeht.
// F = figur.js, K = figur-modell.js: dieselben Dateien wie bei den Übungen. Seine Maße (größerer Kopf, kürzere Beine) gelten nur, während sein Bild gerechnet wird, die Übungsfigur bleibt unberührt.
import { COACH, HELL, haltungen, masse, mitMassen, licht, speisen, hantel, inHand } from './lotse-posen.js';

const RAD = Math.PI / 180, klemm = (x, a, b) => Math.min(b, Math.max(a, x)), sanft = (u) => u * u * (3 - 2 * u);
const FERN = { y: 0.88, h: 2.06, b: 1.04 }, NAH = { y: 1.12, h: 1.2, b: 0.8 };   // Bildausschnitt in Metern: Mitte, Höhe, Breite, die mindestens ins Bild muss
const MUND_AB = 0.42;   // ab hier (Anteil der Bewegung) ist das Essen am Mund

// Zwei Haltungen mischen: Zahlen, Punkte und links/rechts. Alles andere kommt aus b
function mische(a, b, u) {
  if (typeof b === 'number') return typeof a === 'number' ? a + (b - a) * u : b;
  if (b && b.isVector3) return a && a.isVector3 ? a.clone().lerp(b, u) : b;
  if (b && typeof b === 'object') { const o = {}; for (const k of Object.keys(b)) o[k] = mische(a ? a[k] : undefined, b[k], u); return o; }
  return b;
}

export class Coach3D {
  constructor(canvas, F, K, { ruhig = false } = {}) {
    const T = this.T = F.THREE; this.F = F; this.K = K; this.c = canvas; this.ruhig = ruhig;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = HELL; r.setClearColor(0x000000, 0);
    this.szene = new T.Scene(); licht(T, this.szene).shadow.mapSize.set(1024, 1024);
    this.kamera = new T.PerspectiveCamera(16, 1, 0.1, 40);
    const f = this.figur = new K.FigurModell();
    f.u.uHose.value.set(0x2b3034); f.u.uOberteil.value.set(0x8c949a); f.markiere([]); this.szene.add(f.gruppe);
    // Runde Platte, auf der er steht: Sie dreht sich mit, der türkise Punkt vorn zeigt, wo vorn ist
    const platte = new T.Mesh(new T.CylinderGeometry(0.47, 0.485, 0.035, 72), new T.MeshStandardMaterial({ color: 0x2c3538, roughness: 0.62, metalness: 0.15 })); platte.position.y = -0.0185; platte.receiveShadow = true;
    const ring = new T.Mesh(new T.TorusGeometry(0.475, 0.0042, 10, 96), new T.MeshBasicMaterial({ color: 0x5cc9c2 })); ring.rotation.x = Math.PI / 2;
    const punkt = new T.Mesh(new T.CircleGeometry(0.018, 24), new T.MeshBasicMaterial({ color: 0x5cc9c2 })); punkt.rotation.x = -Math.PI / 2; punkt.position.set(0, 0.0012, 0.415);
    // Bühne dreht sich mit dem Finger, er selbst kann darauf laufen und sich drehen (ort, eigen)
    const bu = this.buehne = new T.Group(); bu.add(platte, ring, punkt); this.szene.add(bu);
    this.hanteln = [hantel(T), hantel(T)]; this.hanteln.forEach((e, i) => { e.userData.platz = [-0.195, 0.04, -0.035 - 0.21 * i]; e.scale.setScalar(0.9); bu.add(e); }); this.traegt = false; this.ablegen();
    this.H = haltungen(T, masse(F.MASS)); if (f.u.uMini) f.u.uMini.value = COACH.mini;
    this.speisen = speisen(T); for (const s of Object.values(this.speisen)) { s.visible = false; s.scale.setScalar(1.25); f.gruppe.add(s); }
    this.lippenMitte = new T.Vector3(0, 1.6235, 0.106); this.ort = { x: 0, z: 0 }; this.eigen = 0; this.eigenZiel = 0; this.nummer = 0;
    this.zeit = 0; this.gier = 0; this.gierZiel = 0; this.nick = 0.06; this.nickZiel = 0.06; this.schwung = 0;
    this.grund = 'ruhe'; this.aktion = null; this.alt = null; this.blende = 1; this.p = null;
    this.ziel = null; this.kopf = 0; this.nicken = 0; this.dreh = 0; this.auge = [0, 0]; this.gewicht = 0; this.neugier = [0, 0]; this.neugierAb = 0; this.blinzelAb = 1.4; this.mund = 0; this.offen = 0;
    this.nah = 0; this.nahZiel = 0;
    this.lauf = (t) => { this.raf = 0; if (!this.c.isConnected) { this.halt(); return; } const dt = Math.min(0.06, (t - (this.letzt || t)) / 1000); this.letzt = t; this.bild(dt); this.weiter(); };
    this.beiSicht = () => { this.letzt = 0; this.weiter(); };
    document.addEventListener('visibilitychange', this.beiSicht);
    if (typeof ResizeObserver === 'function') { this.mass = new ResizeObserver(() => this.groesse()); this.mass.observe(canvas); }
    this.verloren = (e) => { e.preventDefault(); this.kaputt = true; if (this.beiFehler) this.beiFehler(); }; canvas.addEventListener('webglcontextlost', this.verloren);
    this.groesse(); this.bild(0);
  }
  los() { this.an = true; this.weiter(); return this; }
  weiter() { if (this.an && !this.raf && !document.hidden && !this.kaputt && (!this.ruhig || this.aktion || this.unruhe > 0)) this.raf = requestAnimationFrame(this.lauf); else if (document.hidden) this.letzt = 0; }
  wach() { if (this.ruhig) { this.unruhe = 1.2; this.letzt = this.raf ? this.letzt : 0; } this.weiter(); }   // „Weniger Bewegung“: Es bewegt sich nur etwas, wenn man selbst etwas tut
  halt() {
    if (this.zu) return; this.zu = true; this.an = false; cancelAnimationFrame(this.raf); this.raf = 0; document.removeEventListener('visibilitychange', this.beiSicht); if (this.mass) this.mass.disconnect(); this.c.removeEventListener('webglcontextlost', this.verloren);
    this.szene.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const m of o.material ? [].concat(o.material) : []) m.dispose(); });   // die Texturen gehören dem Körper, die braucht die Übungsfigur weiter
    this.r.dispose(); this.r.forceContextLoss();
  }
  groesse() { const b = this.c.clientWidth, h = this.c.clientHeight; if (!b || !h) return; this.breit = b; this.hoch = h; this.r.setSize(b, h, false); this.kamera.aspect = b / h; this.kamera.updateProjectionMatrix(); if (this.p && !this.raf) this.bild(0); }

  /* ---------- Was man mit ihm tun kann ---------- */
  drehe(dx, dy) { this.gierZiel += dx * 0.0125; this.nickZiel = klemm(this.nickZiel + dy * 0.006, -0.12, 0.75); this.wach(); }
  // Er schaut zu einer Stelle auf dem Bildschirm. tiefe: so viele Meter vor ihm liegt sie
  schau(x, y, tiefe = 0.6) {
    const b = this.c.getBoundingClientRect(), T = this.T, v = new T.Vector3((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2, 0.5).unproject(this.kamera).sub(this.kamera.position).normalize(), k = this.kamera.position, n = new T.Vector3(0, 0, 1);
    const s = (tiefe - k.dot(n)) / v.dot(n); this.ziel = k.clone().addScaledVector(v, s); this.wach();
  }
  schauFrei() { this.ziel = null; this.wach(); }
  // Mund auf dem Bildschirm (Pixel im Fenster)
  mundOrt() { const b = this.c.getBoundingClientRect(), v = this.mundPunkt().applyMatrix4(this.figur.gruppe.matrixWorld).project(this.kamera); return { x: b.left + (v.x + 1) / 2 * b.width, y: b.top + (1 - v.y) / 2 * b.height }; }
  naehe(an) { this.nahZiel = an ? 1 : 0; this.wach(); }
  mundAuf(w) { this.offen = w; }
// Eine kleine Kür, wenn gerade nichts los ist. Alles, was man selbst tut, bricht sie sofort ab (kuerEnde)
  ablegen() { this.traegt = false; for (const e of this.hanteln) { this.buehne.add(e); e.position.set(...e.userData.platz); e.rotation.set(0, Math.PI / 2, 0); } }
  aufnehmen() { this.traegt = true; for (const e of this.hanteln) this.figur.gruppe.add(e); }
  kuerEnde() { if (!this.kuerLaeuft) return; this.nummer++; this.kuerLaeuft = false; this.eigenZiel = 0; if (this.traegt) this.ablegen(); if (this.aktion) { const e = this.aktion.fertig; this.aktion = null; this.uebergang(); if (e) e(); } this.wach(); }
  geh(...punkte) { return this.tue('gehen', 1, 1, { weg: punkte.map(([x, z]) => ({ x, z })), lang: 0 }); }
  async kuer(name) {
    if (this.kuerLaeuft || this.aktion) return; this.kuerLaeuft = true; const nr = ++this.nummer, weiter = () => nr === this.nummer && !this.zu, kurz = (ms) => new Promise((r) => setTimeout(r, ms)); this.nachVorn(); this.schauFrei();
    const schritte = {
      seite: [() => { this.eigenZiel = -1.05; return kurz(260); }, () => this.tue('seite', 2.8)], stark: [() => this.tue('stark', 2.6)], hinten: [() => { this.eigenZiel = Math.PI; return kurz(520); }, () => this.tue('hinten', 2.8)], beine: [() => this.tue('beine', 2.6)],
      laufen: [() => this.geh([0.2, 0.14], [0.22, -0.12], [-0.1, -0.24], [-0.24, 0.02], [-0.1, 0.16], [0, 0]), () => this.tue('winken', 0.85, 2)],
      curl: [() => this.geh([0.18, 0.1], [0.2, -0.16], [0.04, -0.14]), () => { this.eigenZiel = -Math.PI / 2; return kurz(240); }, () => { setTimeout(() => { if (weiter()) this.aufnehmen(); }, 620); return this.tue('buecken', 1.25); }, () => { this.eigenZiel = 0; return kurz(300); }, () => this.tue('curl', 2.1, 3), () => { this.eigenZiel = -Math.PI / 2; return kurz(260); }, () => { setTimeout(() => { if (weiter()) this.ablegen(); }, 620); return this.tue('buecken', 1.25); }, () => this.geh([0, 0])]
    }[name] || [];
    for (const s of schritte) { await s(); if (!weiter()) return; }
    this.kuerLaeuft = false; this.eigenZiel = 0;
  }
  grundhaltung(name) { if (this.grund === name) return; this.grund = name; if (!this.aktion) this.uebergang(); this.wach(); }
  // Einmal etwas tun: stark, jubel, winken, knie, strecken. Gibt ein Versprechen zurück
  tue(name, sek = 1.6, mal = 1, o = {}) { if (this.aktion && this.aktion.fertig) this.aktion.fertig(); return new Promise((fertig) => { this.uebergang(); this.aktion = { name, sek, mal, t: 0, fertig, ...o }; this.wach(); }); }
  // Essen oder trinken: Hand zum Mund, dann ist es weg und er kaut
  iss(art) { this.nachVorn(); return this.tue('mund', art === 'glas' || art === 'shake' ? 2.4 : 2.1, 1, { art }).then(() => { if (art !== 'glas' && art !== 'shake') this.kaut = 1.3; }); }
  nachVorn() { const voll = Math.PI * 2, r = ((this.gierZiel + Math.PI) % voll + voll) % voll - Math.PI; if (Math.abs(r) > 0.9) this.gierZiel -= r; }   // steht er mit dem Rücken zu dir, dreht er sich zum Essen um
  uebergang() { this.alt = this.p; this.blende = this.p ? 0 : 1; }

  kopfPunkt(p) { return p.clone().applyMatrix4(this.figur.A[this.figur.k.index.Head]); }
  mundPunkt() { return this.kopfPunkt(this.lippenMitte); }

  /* ---------- Ein Bild ---------- */
  mitMassen(tun) { return mitMassen(this.K.BAU, this.F.MASS, tun); }
  // Ein Stück gehen: an den Punkten entlang, der Körper dreht sich in die Richtung. 0,65 m je Doppelschritt, darum rutschen die Füße nicht
  laufen(a, dt) {
    let s = 0.6 * dt; while (s > 0 && a.weg.length) { const z = a.weg[0], dx = z.x - this.ort.x, dz = z.z - this.ort.z, l = Math.hypot(dx, dz); if (l <= s) { this.ort.x = z.x; this.ort.z = z.z; s -= l; a.lang += l; a.weg.shift(); } else { this.ort.x += dx / l * s; this.ort.z += dz / l * s; a.lang += s; let w = Math.atan2(dx, dz); while (w - this.eigen > Math.PI) w -= 2 * Math.PI; while (w - this.eigen < -Math.PI) w += 2 * Math.PI; this.eigenZiel = w; s = 0; } }
    const p = this.H.POSEN.gehen((a.lang / 0.65) % 1); if (!a.weg.length) { this.eigen -= 2 * Math.PI * Math.round(this.eigen / (2 * Math.PI)); this.eigenZiel = 0; this.aktion = null; this.uebergang(); if (a.fertig) a.fertig(); } return p;
  }
  bild(dt) {
    const f = this.figur, z = (this.zeit += dt), zu = (a, b, tempo) => a + (b - a) * Math.min(1, dt * tempo); if (this.unruhe > 0) this.unruhe -= dt;
    // Haltung
    let p, u = 0; const a = this.aktion;
    if (a && a.weg) p = this.laufen(a, dt); else if (a) { a.t += dt; const g = a.t / a.sek; u = Math.min(a.mal, g); const offen = a.name === 'mund' || a.name === 'strecken' || a.name === 'jubel'; p = this.H.POSEN[a.name](g >= a.mal ? (offen ? 1 : 0) : u % 1); if (g >= a.mal) { this.aktion = null; const e = a.fertig; this.uebergang(); if (e) e(); } }
    else p = this.H.POSEN[this.grund](this.ruhig ? 0 : (z / ({ muede: 5.2, bitte: 1.15 }[this.grund] || 4.6)) % 1);
    if (this.blende < 1 && this.alt) { this.blende = Math.min(1, this.blende + dt / 0.28); p = mische(this.alt, p, sanft(this.blende)); }
    this.p = p;
    // Blick: Die Augen springen hin, der Kopf kommt nach, der Oberkörper dreht ein Stück mit. Ohne Ziel schaut er dich an und ab und zu woandershin
    const b = f.gruppe, auge = this.auge3 || (this.auge3 = new this.T.Vector3()); auge.set(0, this.H.ober(p) + 0.36, 0.16);
    const ziel = (this.ziel ? this.ziel.clone() : this.kamera.position.clone()).applyAxisAngle(this.T.Object3D.DEFAULT_UP, -this.gier - this.eigen).sub(auge);
    let gier = Math.atan2(ziel.x, ziel.z) / RAD, nick = Math.atan2(-ziel.y, Math.hypot(ziel.x, ziel.z)) / RAD; const weit = Math.abs(gier) > 105;
    if (!this.ziel && !this.ruhig && z > this.neugierAb) { this.neugierAb = z + 1 + 2.8 * Math.random(); this.neugier = Math.random() < 0.45 ? [0, 0] : [(Math.random() - 0.5) * 26, (Math.random() - 0.4) * 12]; }
    if (!this.ziel) { gier += this.neugier[0]; nick += this.neugier[1]; }
    const isst = a && (a.name === 'mund' || a.name === 'seite' || a.name === 'gehen' || a.name === 'buecken') ? 0 : a ? 0.5 : 1; this.gewicht = zu(this.gewicht, weit ? 0 : isst, 6); const w = this.gewicht;
    this.dreh = zu(this.dreh, klemm(gier * 0.26, -15, 15) * w, 4.5); this.kopf = zu(this.kopf, klemm(gier - this.dreh, -52, 52) * w, this.ziel ? 8 : 3.5); this.nicken = zu(this.nicken, klemm(nick * 0.62, -34, 20) * w, this.ziel ? 8 : 3.5);
    const q = { ...p, kopfD: p.kopfD * (1 - 0.7 * w) + this.kopf, kopfN: p.kopfN * (1 - 0.8 * w) - 0.6 * w * p.neigung + this.nicken, wdreh: p.wdreh + this.dreh };
    this.auge[0] = zu(this.auge[0], klemm((gier - this.dreh - this.kopf) * RAD, -0.42, 0.42) * (weit ? 0 : 1), 26); this.auge[1] = zu(this.auge[1], klemm((this.nicken - nick) * RAD, -0.34, 0.3) * (weit ? 0 : 1), 26); q.bx = this.auge[0]; q.by = this.auge[1];
    // Gesicht: blinzeln, kauen, Mund auf, wenn das Essen nah ist, Hunger
    if (z > this.blinzelAb + 0.17) this.blinzelAb = z + 2 + 3.2 * Math.random();
    if (!this.ruhig && z > this.blinzelAb) q.bl = Math.max(p.bl || 0, Math.sin(Math.PI * Math.min(1, (z - this.blinzelAb) / 0.17))); else q.bl = this.grund === 'muede' || (a && a.name === 'bauch') ? p.bl || 0 : 0;
    let mund = this.offen; if (this.kaut > 0) { this.kaut -= dt; mund = 0.5 + 0.5 * Math.sin(z * 17); } if (a && a.name === 'mund') mund = Math.max(0, Math.sin(Math.PI * klemm(u, 0, 1))) * 1.1;
    this.mund = zu(this.mund, mund, 14); q.mund = this.mund * 1.7; q.mund = Math.max(q.mund, p.mund || 0); q.la = this.grund === 'muede' && !a ? 0 : (p.la == null ? 1.4 : p.la);
    this.mitMassen(() => { this.g = this.F.gelenke(this.H.nachPose(q)); if (a && (a.name === 'stark' || a.name === 'jubel' || a.name === 'hinten')) { this.g.haelt = this.g.haelt || {}; this.g.haelt.l = this.g.haelt.r = 0.006; } if (this.traegt || p.greift) this.g.haelt = { ...this.g.haelt, l: 0.011, r: 0.011 }; f.stelle(this.g); });
    for (const [n, s] of Object.entries(this.speisen)) { s.visible = !!(a && a.art === n && this.aktion && u < (n === 'glas' || n === 'shake' ? 0.97 : 0.62)); if (s.visible) { inHand(s, n, this.g.hand.r, p.ding || 0); if (n !== 'glas' && n !== 'shake') s.scale.setScalar(1.25 * (u < MUND_AB ? 1 : Math.max(0.35, 1 - (u - MUND_AB) * 3.2))); } }   // am Mund wird es Bissen für Bissen kleiner
    // Drehen und Kamera
    this.gier = zu(this.gier, this.gierZiel, 13); this.nick = zu(this.nick, this.nickZiel, 9); this.eigen = zu(this.eigen, this.eigenZiel, 7.5); if (!this.kuerLaeuft) { this.ort.x = zu(this.ort.x, 0, 8); this.ort.z = zu(this.ort.z, 0, 8); }
    const sg = Math.sin(this.gier), cg = Math.cos(this.gier); this.buehne.rotation.y = this.gier; b.rotation.y = this.gier + this.eigen; b.position.set(this.ort.x * cg + this.ort.z * sg, 0, -this.ort.x * sg + this.ort.z * cg); b.updateMatrixWorld();
    if (this.traegt) ['l', 'r'].forEach((s, i) => { const e = this.hanteln[i], h = this.g.hand[s], k = this.g.handgelenk[s]; e.position.copy(h); e.rotation.set(Math.atan2(h.z - k.z, k.y - h.y), 0, 0); });
    this.nah = this.ruhig ? this.nahZiel : zu(this.nah, this.nahZiel, 4.2); const n = sanft(klemm(this.nah, 0, 1)), as = this.kamera.aspect, hF = Math.max(FERN.h, FERN.b / as), hN = Math.max(NAH.h, NAH.b / as), h = hF + (hN - hF) * n, y = FERN.y + (NAH.y - FERN.y) * n, d = h / (2 * Math.tan(8 * RAD));
    this.kamera.position.set(0, y + Math.sin(this.nick) * d, Math.cos(this.nick) * d); this.kamera.lookAt(0, y, 0); this.kamera.updateMatrixWorld();
    this.r.render(this.szene, this.kamera);
  }
}
