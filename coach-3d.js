// DK Coach — Coach DK im Status als drehbare 3D-Figur (31.12.2026, Devin: „der ist ganz links, als 3D-Figur kannst du drehen, wie du willst. Und der guckt, wo deine Maus ist … Proteine, Chicken-mäßig. Dann kannst du das halten, der verfolgt das mit seinen Augen“,
// „nach einer Minute läuft ihm das Wasser aus dem Mund, als ob er so richtig Hunger hat und er guckt die ganze Zeit drauf“). coach-raum.js lädt die Datei erst, wenn das Menü aufgeht.
// F = figur.js, K = figur-modell.js: dieselben Dateien wie bei den Übungen. Seine Maße (größerer Kopf, kürzere Beine) gelten nur, während sein Bild gerechnet wird, die Übungsfigur bleibt unberührt.
import { COACH, HELL, haltungen, licht, speisen, inHand } from './lotse-posen.js';

const RAD = Math.PI / 180, klemm = (x, a, b) => Math.min(b, Math.max(a, x)), sanft = (u) => u * u * (3 - 2 * u);
const FERN = { y: 0.955, h: 2.2, b: 1.12 }, NAH = { y: 1.33, h: 1.1, b: 0.74 };   // Bildausschnitt in Metern: Mitte, Höhe, Breite, die mindestens ins Bild muss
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
    const f = this.figur = new K.FigurModell(undefined, { hut: 'weich' });
    f.u.uHose.value.set(0x2b3034); f.u.uOberteil.value.set(0x8c949a); f.markiere([]); this.szene.add(f.gruppe);
    // Runde Platte, auf der er steht: Sie dreht sich mit, der türkise Punkt vorn zeigt, wo vorn ist
    const platte = new T.Mesh(new T.CylinderGeometry(0.47, 0.485, 0.035, 72), new T.MeshStandardMaterial({ color: 0x2c3538, roughness: 0.62, metalness: 0.15 })); platte.position.y = -0.0185; platte.receiveShadow = true;
    const ring = new T.Mesh(new T.TorusGeometry(0.475, 0.0042, 10, 96), new T.MeshBasicMaterial({ color: 0x5cc9c2 })); ring.rotation.x = Math.PI / 2;
    const punkt = new T.Mesh(new T.CircleGeometry(0.018, 24), new T.MeshBasicMaterial({ color: 0x5cc9c2 })); punkt.rotation.x = -Math.PI / 2; punkt.position.set(0, 0.0012, 0.415);
    f.gruppe.add(platte, ring, punkt);
    const m = F.MASS; this.H = haltungen(T, { ...m, oberschenkel: m.oberschenkel * COACH.bein, unterschenkel: m.unterschenkel * COACH.bein });
    this.speisen = speisen(T); for (const s of Object.values(this.speisen)) { s.visible = false; s.scale.setScalar(1.25); f.gruppe.add(s); }
    this.sabberBauen();
    this.zeit = 0; this.gier = 0; this.gierZiel = 0; this.nick = 0.06; this.nickZiel = 0.06; this.schwung = 0;
    this.grund = 'ruhe'; this.aktion = null; this.alt = null; this.blende = 1; this.p = null;
    this.ziel = null; this.kopf = 0; this.nicken = 0; this.dreh = 0; this.auge = [0, 0]; this.gewicht = 0; this.neugier = [0, 0]; this.neugierAb = 0; this.blinzelAb = 1.4; this.mund = 0; this.offen = 0;
    this.nah = 0; this.nahZiel = 0; this.hungrig = false; this.hungerW = 0;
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
  hunger(an) { if (this.hungrig === an) return; this.hungrig = an; if (an) this.nickZiel = Math.min(this.nickZiel, -0.03); this.wach(); }
  grundhaltung(name) { if (this.grund === name) return; this.grund = name; if (!this.aktion) this.uebergang(); this.wach(); }
  // Einmal etwas tun: stark, jubel, winken, knie, strecken. Gibt ein Versprechen zurück
  tue(name, sek = 1.6, mal = 1, o = {}) { if (this.aktion && this.aktion.fertig) this.aktion.fertig(); return new Promise((fertig) => { this.uebergang(); this.aktion = { name, sek, mal, t: 0, fertig, ...o }; this.wach(); }); }
  // Essen oder trinken: Hand zum Mund, dann ist es weg und er kaut
  iss(art) { this.nachVorn(); return this.tue('mund', art === 'glas' || art === 'shake' ? 2.4 : 2.1, 1, { art }).then(() => { if (art !== 'glas' && art !== 'shake') this.kaut = 1.3; }); }
  nachVorn() { const voll = Math.PI * 2, r = ((this.gierZiel + Math.PI) % voll + voll) % voll - Math.PI; if (Math.abs(r) > 0.9) this.gierZiel -= r; }   // steht er mit dem Rücken zu dir, dreht er sich zum Essen um
  uebergang() { this.alt = this.p; this.blende = this.p ? 0 : 1; }

  /* ---------- Wasser im Mund ---------- */
  sabberBauen() {
    const T = this.T, f = this.figur, netz = f.koerperMesh.userData.netz; let z = 0;
    for (let i = 0; i < netz.length; i += 3) if (Math.abs(netz[i] - 0.016) < 0.006 && Math.abs(netz[i + 1] - 1.6185) < 0.004) z = Math.max(z, netz[i + 2]);   // Unterlippe vorn, etwas links von der Mitte
    this.lippe = new T.Vector3(0.016, 1.6185, z || 0.1); this.lippenMitte = new T.Vector3(0, 1.6235, (z || 0.1) + 0.004);
    const stoff = new T.MeshPhysicalMaterial({ color: 0xa9def7, roughness: 0.04, transparent: true, opacity: 0.74, clearcoat: 1, emissive: 0x4aa6d0, emissiveIntensity: 0.3 });
    const pkt = Array.from({ length: 21 }, (_, i) => { const u = i / 20; return new T.Vector2(i === 0 || i === 20 ? 0 : 0.5 * Math.sin(Math.PI * Math.pow(u, 0.62)) * (1 - 0.55 * u), u); });   // Tropfen: unten rund, oben spitz, 1 hoch
    const tropfen = new T.LatheGeometry(pkt, 20); this.tropfen = [0, 1, 2].map((i) => { const e = new T.Mesh(tropfen, stoff); e.visible = false; e.userData = { t: -i * 0.75, fall: null }; f.gruppe.add(e); return e; });
    this.faden = new T.Mesh(new T.CylinderGeometry(0.5, 0.32, 1, 12), stoff); this.faden.visible = false; f.gruppe.add(this.faden);
    this.pfuetze = new T.Mesh(new T.CircleGeometry(1, 36), new T.MeshPhysicalMaterial({ color: 0xbfe8f7, roughness: 0.04, transparent: true, opacity: 0.55, clearcoat: 1 })); this.pfuetze.rotation.x = -Math.PI / 2; this.pfuetze.visible = false; this.pfuetze.userData.r = 0; f.gruppe.add(this.pfuetze);
  }
  kopfPunkt(p) { return p.clone().applyMatrix4(this.figur.A[this.figur.k.index.Head]); }
  mundPunkt() { return this.kopfPunkt(this.lippenMitte); }
  sabbern(dt) {
    const w = this.hungerW, pf = this.pfuetze; pf.userData.r += ((w > 0.5 ? pf.userData.mehr || 0 : 0) - pf.userData.r) * Math.min(1, dt * (w > 0.5 ? 3 : 1.2)); if (w < 0.05) pf.userData.mehr = 0;
    pf.visible = pf.userData.r > 0.006; pf.scale.setScalar(Math.max(0.001, pf.userData.r));
    if (w < 0.02) { for (const e of this.tropfen) { e.visible = false; e.userData.fall = null; } this.faden.visible = false; return; }
    const o = this.kopfPunkt(this.lippe), lang = 0.07 * w * (1 + 0.25 * Math.sin(this.zeit * 1.7));
    this.faden.visible = true; this.faden.scale.set(0.017 * w, lang, 0.017 * w); this.faden.position.set(o.x, o.y - lang / 2, o.z + 0.004);
    this.tropfen.forEach((e, i) => {
      const u = e.userData; u.t += dt; if (this.ruhig) u.t = i ? -1 : 1;
      if (u.t < 0) { e.visible = false; return; }
      const reif = 1.5;
      if (u.t < reif) { const q = sanft(u.t / reif), g = (0.018 + 0.03 * q) * w; e.visible = true; e.scale.set(g, g * (1.2 + 0.5 * q), g); e.position.set(o.x, o.y - lang * (0.3 + 0.7 * q) - g * 1.1, o.z + 0.005); u.fall = null; return; }   // hängt an der Lippe und wird größer
      if (!u.fall) u.fall = { y: e.position.y, x: o.x, z: o.z + 0.005 };
      const s = u.t - reif, y = u.fall.y - 0.5 * 5.2 * s * s; e.position.set(u.fall.x, y, u.fall.z);   // fällt, etwas langsamer als echt
      if (y < 0.004) { pf.position.set(u.fall.x, 0.0022, u.fall.z); pf.userData.mehr = Math.min(0.085, (pf.userData.mehr || 0) + 0.02); u.t = -0.35 - 0.5 * Math.random(); u.fall = null; e.visible = false; }
    });
  }

  /* ---------- Ein Bild ---------- */
  mitMassen(tun) { const B = this.K.BAU, M = this.F.MASS, a = [B.kopf, M.oberschenkel, M.unterschenkel]; B.kopf *= COACH.kopf; M.oberschenkel *= COACH.bein; M.unterschenkel *= COACH.bein; try { return tun(); } finally { [B.kopf, M.oberschenkel, M.unterschenkel] = a; } }
  bild(dt) {
    const f = this.figur, z = (this.zeit += dt), zu = (a, b, tempo) => a + (b - a) * Math.min(1, dt * tempo); if (this.unruhe > 0) this.unruhe -= dt;
    // Haltung
    let p, u = 0; const a = this.aktion;
    if (a) { a.t += dt; const g = a.t / a.sek; u = Math.min(a.mal, g); const offen = a.name === 'mund' || a.name === 'strecken' || a.name === 'jubel'; p = this.H.POSEN[a.name](g >= a.mal ? (offen ? 1 : 0) : u % 1); if (g >= a.mal) { this.aktion = null; const e = a.fertig; this.uebergang(); if (e) e(); } }
    else p = this.H.POSEN[this.grund](this.ruhig ? 0 : (z / (this.grund === 'muede' ? 5.2 : 4.6)) % 1);
    if (this.blende < 1 && this.alt) { this.blende = Math.min(1, this.blende + dt / 0.28); p = mische(this.alt, p, sanft(this.blende)); }
    this.p = p;
    // Blick: Die Augen springen hin, der Kopf kommt nach, der Oberkörper dreht ein Stück mit. Ohne Ziel schaut er dich an und ab und zu woandershin
    const b = f.gruppe, auge = this.auge3 || (this.auge3 = new this.T.Vector3()); auge.set(0, this.H.ober(p) + 0.27, 0.1);
    const ziel = (this.ziel ? this.ziel.clone() : this.kamera.position.clone()).applyAxisAngle(this.T.Object3D.DEFAULT_UP, -this.gier).sub(auge);
    let gier = Math.atan2(ziel.x, ziel.z) / RAD, nick = Math.atan2(-ziel.y, Math.hypot(ziel.x, ziel.z)) / RAD; const weit = Math.abs(gier) > 105;
    if (!this.ziel && !this.ruhig && z > this.neugierAb) { this.neugierAb = z + 1 + 2.8 * Math.random(); this.neugier = Math.random() < 0.45 ? [0, 0] : [(Math.random() - 0.5) * 26, (Math.random() - 0.4) * 12]; }
    if (!this.ziel) { gier += this.neugier[0]; nick += this.neugier[1]; }
    const isst = a && a.name === 'mund' ? 0 : a ? 0.5 : 1; this.gewicht = zu(this.gewicht, weit ? 0 : isst, 6); const w = this.gewicht;
    this.dreh = zu(this.dreh, klemm(gier * 0.26, -15, 15) * w, 4.5); this.kopf = zu(this.kopf, klemm(gier - this.dreh, -52, 52) * w, this.ziel ? 8 : 3.5); this.nicken = zu(this.nicken, klemm(nick * (this.hungrig ? 0.3 : 0.62), -34, this.hungrig ? 7 : 20) * w, this.ziel ? 8 : 3.5);
    const q = { ...p, kopfD: p.kopfD * (1 - 0.7 * w) + this.kopf, kopfN: p.kopfN * (1 - 0.8 * w) - 0.6 * w * p.neigung + this.nicken, wdreh: p.wdreh + this.dreh };
    this.auge[0] = zu(this.auge[0], klemm((gier - this.dreh - this.kopf) * RAD, -0.42, 0.42) * (weit ? 0 : 1), 26); this.auge[1] = zu(this.auge[1], klemm((this.nicken - nick) * RAD, -0.34, 0.3) * (weit ? 0 : 1), 26); q.bx = this.auge[0]; q.by = this.auge[1];
    // Gesicht: blinzeln, kauen, Mund auf, wenn das Essen nah ist, Hunger
    if (z > this.blinzelAb + 0.17) this.blinzelAb = z + 2 + 3.2 * Math.random();
    if (!this.ruhig && z > this.blinzelAb) q.bl = Math.max(p.bl || 0, Math.sin(Math.PI * Math.min(1, (z - this.blinzelAb) / 0.17))); else q.bl = this.grund === 'muede' ? p.bl || 0 : 0;
    this.hungerW = this.ruhig ? (this.hungrig ? 1 : 0) : zu(this.hungerW, this.hungrig && !a ? 1 : 0, 2.2);
    let mund = Math.max(this.offen, 0.9 * this.hungerW); if (this.kaut > 0) { this.kaut -= dt; mund = 0.5 + 0.5 * Math.sin(z * 17); } if (a && a.name === 'mund') mund = Math.max(0, Math.sin(Math.PI * klemm(u, 0, 1))) * 1.1;
    this.mund = zu(this.mund, mund, 14); q.mund = this.mund * 1.7; q.la = this.grund === 'muede' && !a ? 0 : 0.95 - 0.6 * this.hungerW;
    if (this.hungerW > 0.01) { q.neigung = p.neigung + 5 * this.hungerW; }   // lehnt sich zum Essen vor
    this.mitMassen(() => { this.g = this.F.gelenke(this.H.nachPose(q)); if (a && (a.name === 'stark' || a.name === 'jubel')) { this.g.haelt = this.g.haelt || {}; this.g.haelt.l = this.g.haelt.r = 0.006; } f.stelle(this.g); });
    for (const [n, s] of Object.entries(this.speisen)) { s.visible = !!(a && a.art === n && this.aktion && u < (n === 'glas' || n === 'shake' ? 0.97 : 0.62)); if (s.visible) { inHand(s, n, this.g.hand.r, p.ding || 0); if (n !== 'glas' && n !== 'shake') s.scale.setScalar(1.25 * (u < MUND_AB ? 1 : Math.max(0.35, 1 - (u - MUND_AB) * 3.2))); } }   // am Mund wird es Bissen für Bissen kleiner
    // Drehen und Kamera
    this.gier = zu(this.gier, this.gierZiel, 13); this.nick = zu(this.nick, this.nickZiel, 9); b.rotation.y = this.gier; b.updateMatrixWorld();
    this.nah = this.ruhig ? this.nahZiel : zu(this.nah, this.nahZiel, 4.2); const n = sanft(klemm(this.nah, 0, 1)), as = this.kamera.aspect, hF = Math.max(FERN.h, FERN.b / as), hN = Math.max(NAH.h, NAH.b / as), h = hF + (hN - hF) * n, y = FERN.y + (NAH.y - FERN.y) * n, d = h / (2 * Math.tan(8 * RAD));
    this.kamera.position.set(0, y + Math.sin(this.nick) * d, Math.cos(this.nick) * d); this.kamera.lookAt(0, y, 0); this.kamera.updateMatrixWorld();
    this.sabbern(dt); this.r.render(this.szene, this.kamera);
  }
}
