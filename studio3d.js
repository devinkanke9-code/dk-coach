// DK Coach — Flug durch das DK Studio (26.12.2026, Devin: „wirklich 1:1 eine Kopie bauen, wo man reinfliegt“). Vorlage: seine acht Konzeptbilder (start/konzept-1 bis -8).
// Die Form steht in studio-form.js, das Licht liegt fertig gerechnet in start/studio-licht-*.jpg (Flächen) und start/studio-ecken-*.png (Gegenstände), je einmal Nacht und Abend.
// Hier: Farben und Muster, Himmel, Meer, Strand, Spiegelboden, Goldspiegelung, Türen und die Kamerafahrt. Wird erst geladen, wenn jemand auf „Reinfliegen“ tippt.
// Kein Licht wird live gerechnet: Das hält den Flug auch am Handy flüssig. Wird es trotzdem langsam, sinken erst die Auflösung und dann die Spiegelung.
// Rechnet nur, solange die Bühne offen und zu sehen ist. ende() räumt alles weg.
import { studioForm, lichtPlaetze, STOFFE, HAUS } from './studio-form.js';

export const LICHT_STAND = '835-194465-482';   // Plätze, für die das Licht gerechnet wurde (studio-form.js, lichtPlaetze)
const DATEI = (n) => './start/' + n;
const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
const weich = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/* ---------- Gemeinsame Bausteine für die Grafikkarte ---------- */
const HIMMEL_RICHTUNG = `
uniform float himDreh;
vec2 himmelOrt(vec3 d){ return vec2(atan(d.x, -d.z) * 0.15915494 + 0.5 + himDreh, clamp((asin(clamp(d.y, -1., 1.)) + 0.12) / 1.32, 0.002, 0.998)); }`;
const TON = `
uniform float roh; uniform float hell; uniform float him;
vec3 ton(vec3 c){ c *= hell; c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0., 1.), vec3(0.4545)); }
vec4 raus(vec3 c, float a){ return roh > .5 ? vec4(min(c, vec3(24.)), a) : vec4(ton(c), a); }`;
const RAUSCH = `
float hs(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float rs(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1, 0)), f.x), mix(hs(i + vec2(0, 1)), hs(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * rs(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }`;
const UFER = `float ufer(vec2 p){ return dot(p, vec2(-.8, -.6)) - 50. + 4. * sin(p.x * .021 - p.y * .028 + .6) + 1.6 * sin(p.x * .11 - p.y * .13); }`;
const GRUND = `vec3 grund(vec2 p, float t, float t2){ float u = ufer(p), g = fb(p * .09); vec3 sand = vec3(.36, .285, .20) * (.75 + .25 * t) * (.8 + .3 * t2), erde = vec3(.135, .115, .092) * t, gr = vec3(.075, .095, .040) * t * t2; float ob = smoothstep(-24., -31., u + 9. * (g - .5)); vec3 a = mix(sand, mix(erde, gr, smoothstep(.46, .6, g)), ob); return a * mix(1., .45, smoothstep(-6., 1., u)); }`;
const DITHER = `float korn(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }`;

/* ---------- Muster: Helligkeit in Rot (0,5 = neutral), Glanz in Grün, Relief quer in Blau ---------- */
function muster(THREE, stufe) {
  let same = 7; const z = (a = 0, b = 1) => { same = (same * 16807) % 2147483647; return a + (b - a) * same / 2147483647; };
  const G = 512, neu = (mal) => {
    const c = document.createElement('canvas'); c.width = c.height = G; const x = c.getContext('2d', { willReadFrequently: true }), bild = x.createImageData(G, G), d = bild.data;
    mal((i, j, h, g, r) => { const k = (((j % G) + G) % G * G + ((i % G) + G) % G) * 4; d[k] = klemme(h, 0, 255); d[k + 1] = klemme(g, 0, 255); d[k + 2] = klemme(r, 0, 255); d[k + 3] = 255; }, d);
    x.putImageData(bild, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = stufe; t.colorSpace = THREE.NoColorSpace; return t;
  };
  // kachelbares Rauschen
  const gitter = (n) => { const w = Array.from({ length: n * n }, () => z()); return (u, v) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), g = (p, q) => w[((q % n) + n) % n * n + ((p % n) + n) % n]; return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t; }; };
  const wolke = (n0, lagen) => { const l = Array.from({ length: lagen }, (_, k) => gitter(n0 << k)); return (u, v) => { let s = 0, a = 0.5; for (const f of l) { s += a * f(u, v); a *= 0.5; } return s; }; };
  const alle = (f) => (p) => { for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const r = f(i / G, j / G, i, j); p(i, j, r[0], r[1], r[2] === undefined ? 128 : r[2]); } };
  const w1 = wolke(4, 6), w2 = wolke(8, 5), adr = wolke(3, 6), fein = gitter(256);
  return {
    glatt: neu(alle(() => [128, 128])),
    platten: neu(alle((u, v, i, j) => { const kx = u * 2, ky = v * 2, a = Math.floor(kx), b = Math.floor(ky), fx = kx - a, fy = ky - b, rand = Math.min(fx, 1 - fx, fy, 1 - fy) * 256, t = [0.96, 1.05, 1.02, 0.94][a + b * 2]; const n = w1(u + a * 0.37, v + b * 0.21), f = fein(u, v); return [(92 + 66 * n + 12 * (f - 0.5)) * t * (rand < 1.6 ? 0.45 : 1), (150 + 90 * (w2(u, v) - 0.5)) * (rand < 1.6 ? 0.2 : 1)]; })),
    beton: neu(alle((u, v) => [108 + 40 * w1(u, v) + 10 * (fein(u, v) - 0.5), 110 + 60 * w2(u, v)])),
    erde: neu(alle((u, v, i, j) => [40 + 90 * w1(u, v) + 120 * (fein(u, v) - 0.35) * w2(v, u), 60])),
    gebuerstet: neu(alle((u, v, i, j) => [118 + 20 * (gitterZeile[j & 511] - 0.5) + 14 * (w1(u, v) - 0.5), 118 + 70 * (gitterZeile[(j * 7) & 511] - 0.5)])),
    // acht Lamellen je Bild: Fuge dunkel, Kanten mit Relief
    lamellen: neu(alle((u, v, i) => { const s = (u * 16) % 1, fuge = s < 0.24, m = gitterZeile[(Math.floor(u * 16) * 31) & 511], faser = 0.5 * (gitterZeile[(i * 3) & 511] - 0.5) + (w1(u * 1, v * 0.25 * 1) - 0.5) * 0.6; return [fuge ? 22 + 14 * s : (120 + 26 * (m - 0.5) + 44 * faser) * (s > 0.92 ? 0.72 : s < 0.32 ? 1.18 : 1), fuge ? 10 : 120, fuge ? 128 : s < 0.34 ? 60 : s > 0.9 ? 200 : 128]; })),
    bretter: neu(alle((u, v, i, j) => { const s = (v * 4) % 1, fuge = s < 0.07, m = gitterZeile[(Math.floor(v * 4) * 31 + 5) & 511]; return [fuge ? 24 : (118 + 24 * (m - 0.5) + 34 * (gitterZeile[(j * 5) & 511] - 0.5) + 40 * (w1(u * 1, v) - 0.5)) * (s > 0.95 ? 0.7 : s < 0.12 ? 1.15 : 1), fuge ? 10 : 120]; })),
    marmor: neu(alle((u, v) => { const a = Math.abs(adr(u, v) - 0.49), b = Math.abs(adr(v + 0.31, u + 0.17) - 0.5), k = Math.max(0, 1 - a * 46), l = Math.max(0, 1 - b * 80) * 0.6, s = w2(u, v); return [78 + 50 * s + 150 * k * k * (0.35 + s) + 120 * l * l, 160]; }))
  };
}
const gitterZeile = (() => { let s = 99; return Float32Array.from({ length: 512 }, () => { s = (s * 16807) % 2147483647; return s / 2147483647; }); })();

/* ---------- Kamerafahrt: t = Sekunden, p = Ort, z = Blickpunkt, w = Blickwinkel (Höhe, Querformat), abend = 0…1, hell = Belichtung ---------- */
export const FAHRT = [
  { t: 0, p: [22.5, 10.6, 24.6], z: [1.6, 3.4, -7], w: 38, abend: 0, hell: 11 },
  { t: 1.4, p: [21, 9.6, 23.4], z: [1.6, 3.5, -7], w: 38, abend: 0, hell: 11, name: 'Das Studio am Meer' },
  { t: 5.4, p: [0.45, 1.75, 12.6], z: [-0.3, 2.8, 0], w: 43, abend: 0, hell: 8, name: 'Der Eingang' },
  { t: 7.2, p: [0.6, 1.72, 7.4], z: [0.2, 2.2, -4], w: 45, abend: 0, hell: 8, tuer: 1 },
  { t: 9.4, p: [0.15, 1.72, 1.0], z: [-0.7, 1.6, -12], w: 50, abend: 0, hell: 8, tuer: 1, name: 'Empfang und Halle' },
  { t: 12.4, p: [-0.2, 1.75, -8.5], z: [0, 1.9, -30], w: 48, abend: 0.1, hell: 8, tuer: 1 },
  { t: 14.8, p: [1.5, 8.6, -7], z: [0.4, 1.5, -22], w: 50, abend: 0.75, hell: 6, tuer: 1, dach: 1 },
  { t: 17.6, p: [16.5, 20.5, 16.5], z: [0.9, -0.6, -13.5], w: 40, abend: 1, hell: 5, tuer: 1, dach: 1, name: 'Alles auf einen Blick' },
  { t: 19.8, p: [15, 18.8, 14.6], z: [1.1, -0.4, -13.8], w: 40, abend: 1, hell: 5, tuer: 1, dach: 1, schnitt: 1 },
  { t: 20.0, p: [8.85, 1.55, -12.6], z: [8.75, 1.32, -22], w: 46, abend: 1, hell: 4.4, sonne: -34, name: 'Umkleide' },
  { t: 23.0, p: [8.0, 1.6, -17.5], z: [9.0, 1.3, -23], w: 48, abend: 1, hell: 4.4, sonne: -34 },
  { t: 24.8, p: [8.6, 1.56, -19.75], z: [12.4, 1.05, -19.35], w: 52, abend: 1, hell: 3.6, sonne: -34 },
  { t: 26.8, p: [10.95, 1.5, -21.25], z: [11.65, 0.98, -17.4], w: 58, abend: 1, hell: 3, sonne: -34, name: 'Sauna' },
  { t: 29.2, p: [11.05, 1.45, -20.9], z: [11.7, 0.98, -17.4], w: 56, abend: 1, hell: 3, sonne: -34, schnitt: 1 },
  { t: 29.4, p: [-1.75, 1.45, -15.5], z: [-4.75, 1.02, -20.2], w: 38, abend: 1, hell: 5.6, sonne: 16, name: 'Geräte mit Blick aufs Meer' },
  { t: 33.6, p: [-2.05, 1.35, -16.0], z: [-4.8, 1.0, -20.2], w: 38, abend: 1, hell: 5.6, sonne: 16 }
];

export async function studio3d(THREE, kasten, o = {}) {
  const flink = !matchMedia('(max-width: 800px), (pointer: coarse)').matches;
  const leinwand = document.createElement('canvas'); leinwand.className = 'fl-3d'; leinwand.setAttribute('aria-hidden', 'true');
  const gl = leinwand.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('kein WebGL2');
  const malerei = new THREE.WebGLRenderer({ canvas: leinwand, context: gl, antialias: true });
  malerei.outputColorSpace = THREE.LinearSRGBColorSpace; malerei.toneMapping = THREE.NoToneMapping; malerei.autoClear = false; malerei.info.autoReset = false;
  const weg = []; const merk = (x) => { weg.push(x); return x; };
  const hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const pause = () => new Promise((r) => setTimeout(r));

  /* ---- Licht laden, Form rechnen ---- */
  const lade = (n) => new Promise((ja, nein) => { const t = new THREE.TextureLoader().load(DATEI(n), ja, undefined, nein); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = /ecken/.test(n) ? THREE.NearestFilter : THREE.LinearFilter; merk(t); });
  const [lN, lA, eN, eA] = await Promise.all((o.dateien || ['studio-licht-nacht.jpg', 'studio-licht-abend.jpg', 'studio-ecken-nacht.png', 'studio-ecken-abend.png']).map(lade));
  await pause(); const form = studioForm(THREE), platz = lichtPlaetze(form); await pause();
  if (platz.stand !== LICHT_STAND && !o.egal) throw new Error('Licht passt nicht zur Form: ' + platz.stand);
  const bilder = muster(THREE, Math.min(flink ? 8 : 4, malerei.capabilities.getMaxAnisotropy())); Object.values(bilder).forEach(merk); await pause();

  /* ---- Himmel: einmal je Stimmung in ein Bild gemalt ---- */
  const HB = flink ? 4096 : 2048, sonneN = new THREE.Vector3(-0.62, 0.07, -0.78).normalize();
  const vollBild = new THREE.Mesh(merk(new THREE.PlaneGeometry(2, 2)), null), vollKamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), vollSzene = new THREE.Scene(); vollBild.frustumCulled = false; vollSzene.add(vollBild);
  const himmelMal = merk(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { abend: { value: 0 }, sonne: { value: sonneN } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `precision highp float; varying vec2 u; uniform float abend; uniform vec3 sonne; ${RAUSCH}
    void main(){ float az = (u.x - .5) * 6.2831853, h = u.y * 1.32 - .12; vec3 d = vec3(sin(az) * cos(h), sin(h), -cos(az) * cos(h)); float y = max(d.y, 0.); float t = pow(1. - y, 3.2);
      vec3 c; vec2 q = d.xz / (y + .11); vec2 v = vec2(fb(q * .5 + 3.), fb(q * .5 + 11.)); float w = fb(q * vec2(.85, .85) + v * 1.7), w2 = fb(q * 2.3 + v * 1.2 + 7.);
      if (abend < .5) { c = mix(vec3(.022, .040, .105), vec3(.060, .108, .215), t); float hz = exp(-y * 9.); c += vec3(.018, .030, .042) * hz; float wo = smoothstep(.40, .64, w * .75 + w2 * .25); vec3 dunkel = vec3(.010, .015, .031) + vec3(.014, .022, .040) * w2; c = mix(c, dunkel, wo * smoothstep(-.005, .05, y) * .93); c += vec3(.030, .046, .075) * smoothstep(.34, .44, w) * (1. - wo) * .5; }
      else { float s = max(dot(d, sonne), 0.); c = mix(vec3(.19, .19, .31), vec3(.66, .33, .20), t); c = mix(c, vec3(.92, .36, .10), pow(s, 10.) * .75 * t); c += vec3(1.2, .46, .10) * pow(s, 90.) * .8; float wo = smoothstep(.42, .66, w * .72 + w2 * .28); vec3 wf = mix(vec3(.26, .15, .20), vec3(.80, .30, .14), pow(s, 3.) * .85 + .16 * w2); wf += vec3(.75, .32, .12) * smoothstep(.62, .46, w) * pow(s, 3.); c = mix(c, wf, wo * smoothstep(.0, .07, y) * .86); c = mix(c, vec3(1.05, .47, .17), exp(-y * 18.) * (.16 + .5 * pow(s, 5.))); float sch = smoothstep(.99982, .99990, s); c = mix(c, vec3(9., 5.2, 1.5), sch); c += vec3(2.2, .85, .16) * pow(s, 700.); }
      if (d.y < 0.) c *= mix(1., .35, clamp(-d.y * 14., 0., 1.));
      gl_FragColor = vec4(c, 1.); }` }));
  const himmelBild = [0, 1].map((a) => { const r = merk(new THREE.WebGLRenderTarget(HB, HB / 4, { type: hdr, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, wrapS: THREE.RepeatWrapping })); himmelMal.uniforms.abend.value = a; vollBild.material = himmelMal; malerei.setRenderTarget(r); malerei.render(vollSzene, vollKamera); malerei.setRenderTarget(null); return r.texture; });
  await pause();

  /* ---- gemeinsame Werte ---- */
  const leer = merk(new THREE.WebGLCubeRenderTarget(4, { type: hdr })).texture;
  const W = { abend: { value: 0 }, hell: { value: 8 }, him: { value: 0.2 }, himDreh: { value: 0 }, roh: { value: 0 }, zeit: { value: 0 }, dach: { value: 0 }, himN: { value: himmelBild[0] }, himA: { value: himmelBild[1] }, umDrin: { value: leer }, umDraus: { value: leer }, spiegel: { value: null }, spiegelDa: { value: 0 }, bildG: { value: new THREE.Vector2(1, 1) }, unten: { value: -100 }, sonne: { value: sonneN.clone() },
    lN: { value: lN }, lA: { value: lA }, eN: { value: eN }, eA: { value: eA }, lG: { value: new THREE.Vector2(platz.B, platz.ab) }, dunkel: { value: 0 }, neutral: { value: o.neutral || 0 }, bogen: { value: new THREE.Vector3(...(o.bogen || [0.33, 0.245, 0.165])) } };   // neutral 0…1: warmes Licht zu weißem Licht, bogen: Farbe des großen Bogens
  const szene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(45, 1, 0.06, 2600);


  /* ---- Haus und Gegenstände ---- */
  const UMGEBUNG = `uniform samplerCube umDrin; uniform samplerCube umDraus; uniform float abend;
    vec3 umgebung(vec3 r, float rau, float draus){ return mix(textureLod(umDrin, vec3(-r.x, r.y, r.z), rau).rgb, textureLod(umDraus, vec3(-r.x, r.y, r.z), rau).rgb, draus); }`;
  const HAUS_FRAG = `precision highp float; varying vec3 o; varying vec3 n; varying vec2 u; varying vec3 f; varying vec4 g; varying vec3 e; uniform float unten; uniform float dach; uniform float zeit; uniform float neutral; uniform vec3 bogen; ${TON}${UMGEBUNG}${DITHER}
    #ifdef FLAECHE
    varying vec2 l; varying vec3 tu; uniform sampler2D lN; uniform sampler2D lA; uniform sampler2D bild;
    #else
    varying vec3 li;
    #endif
    #ifdef BODEN
    uniform sampler2D spiegel; uniform float spiegelDa; uniform vec2 bildG;
    #endif
    #ifdef GARTEN
    ${RAUSCH}${UFER}${GRUND}
    #endif
    void main(){ if (o.y < unten) discard;
      #ifdef DACH
      if (dach > .001 && korn(gl_FragCoord.xy) < dach * 1.02) discard;
      #endif
      vec3 N = normalize(n), S = normalize(o - cameraPosition); if (dot(N, S) > 0.) N = -N; vec3 a = f; float gl = g.x;
      #ifdef FLAECHE
      vec3 m = texture2D(bild, u).rgb;
      #ifdef GARTEN
      a = grund(o.xz, m.r * 2., texture2D(bild, o.xz / 17.).r * 2.);
      #else
      a *= m.r * 2.;
      #endif
      gl *= m.g * 2.; vec3 L = mix(texture2D(lN, l).rgb, texture2D(lA, l).rgb, abend); L = L * L * L * 8.; N = normalize(N + tu * (m.b - .5) * .8);
      #else
      vec3 L = li;
      #endif
      L = mix(L, vec3(dot(L, vec3(.3, .55, .15))), neutral);
      L += dach * (.55 + .45 * N.y) * vec3(.085, .062, .050) * step(-36., o.z) * step(o.z, 0.); float hL = dot(L, vec3(.3, .55, .15)); float c0 = clamp(dot(-S, N), 0., 1.), fr = pow(1. - c0, 5.); vec3 r = reflect(S, N); float draus = smoothstep(-.15, .5, o.z); vec3 c;
      if (g.y > .5) { vec3 U = umgebung(r, g.z, draus); float gz = .5 + .5 * sin(atan(r.z, r.x) * 3. + r.y * 2.); if (g.z > 3.) { float st = pow(.5 + .5 * sin(r.x * 5.2 + r.y * 3.1 + r.z * 2.3 + (o.x + o.z * .6) * .55), 4.); vec3 Lb = L / (1. + hL * 9.); c = bogen * (a.g / max(f.g, .001)) * (U * mix(.5, 1.6, clamp(hL * 2.5, 0., 1.)) + Lb * (.55 + 3.4 * st)); }
        else c = a * (U * mix(.2, 1.1, clamp(hL * 2.5, 0., 1.)) + L * (.3 + 1.5 * gz * gz * gz)); }
      else { c = a * L;
        #ifdef BODEN
        if (spiegelDa > .5) { vec2 q = gl_FragCoord.xy / bildG; float fern = length(o - cameraPosition), st = .010 + .055 / (1. + fern * .22), lod = clamp(log2(max(1., st * bildG.y * .22)), 1., 4.); vec3 R = vec3(0.); float su = 0.; for (int i = -5; i <= 5; i++) { float k = float(i) * .6, gw = exp(-k * k * .22); R += textureLod(spiegel, clamp(q + vec2(0., k * st), .002, .998), lod).rgb * gw; su += gw; } c += R / su * (.10 + .75 * fr) * gl * 2.; }
        else c += min(umgebung(r, 5., draus), vec3(.25)) * (.02 + .15 * fr) * gl;
        #else
        if (gl > .01) c += umgebung(r, 3.2, draus) * (.045 + .7 * fr) * gl * 2. * clamp(hL * 6., .12, 1.);
        #endif
      }
      gl_FragColor = raus(c + e, 1.); }`;
  const HAUS_VERT = `attribute vec3 farbe; attribute vec4 art; varying vec3 o; varying vec3 n; varying vec2 u; varying vec3 f; varying vec4 g; varying vec3 e; uniform float abend;
    #ifdef FLAECHE
    attribute vec2 lichtOrt; attribute vec3 quer; attribute vec3 leuchtN; attribute vec3 leuchtA; varying vec2 l; varying vec3 tu; uniform vec2 lG;
    #else
    attribute float glanz; uniform highp sampler2D eN; uniform highp sampler2D eA; varying vec3 li;
    #endif
    void main(){ o = (modelMatrix * vec4(position, 1.)).xyz; n = mat3(modelMatrix) * normal; f = farbe;
      #ifdef FLAECHE
      u = uv; g = art; e = mix(leuchtN, leuchtA, abend); l = lichtOrt / lG; tu = quer;
      #else
      u = vec2(0.); g = vec4(glanz, step(.9, glanz), 1.4, 0.); e = vec3(0.);
      #ifdef FEST
      li = vec3(FEST) * mix(vec3(.9, .8, .75), vec3(1.7, 1.2, .9), abend);
      #else
      ivec2 k = ivec2(gl_VertexID % BREIT, gl_VertexID / BREIT); li = mix(texelFetch(eN, k, 0).rgb, texelFetch(eA, k, 0).rgb, abend); li = li * li * li * 8.;
      #endif
      #endif
      gl_Position = projectionMatrix * viewMatrix * vec4(o, 1.); }`;
  const stoffArt = (def, mehr = {}) => merk(new THREE.ShaderMaterial({ defines: def, uniforms: { ...W, ...mehr }, vertexShader: HAUS_VERT, fragmentShader: HAUS_FRAG, side: THREE.DoubleSide }));
  const gruppen = {};
  for (const p of form.flaechen) { const s = STOFFE[p.stoff], k = [(s.bild || 'glatt'), p.teil === 'dach' ? 'DACH' : (p.stoff === 'boden' || p.stoff === 'weg') && p.teil !== 'haus' ? 'BODEN' : p.teil === 'garten' ? 'GARTEN' : ''].join('|'); (gruppen[k] = gruppen[k] || []).push(p); }
  const boeden = [], drinnen = new THREE.Group(); szene.add(drinnen); let dachNetze = [];
  for (const [k, liste] of Object.entries(gruppen)) {
    const [bild, art] = k.split('|'); let n = 0, m = 0; for (const p of liste) { n += (p.nx + 1) * (p.ny + 1); m += p.nx * p.ny * 6; }
    const A = { position: 3, normal: 3, uv: 2, lichtOrt: 2, quer: 3, farbe: 3, art: 4, leuchtN: 3, leuchtA: 3 }, F = {}; for (const a in A) F[a] = new Float32Array(n * A[a]); const I = new Uint32Array(m); let v = 0, w = 0;
    for (const p of liste) { const s = STOFFE[p.stoff], je = s.je || [1, 1], X = p.nx + 1, Y = p.ny + 1, U = p.lu[p.nx], T = p.lv[p.ny], P = (i, j) => p.punkte[j * X + i], v0 = v;
      for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) {
        const q = P(i, j), a = P(Math.min(p.nx, i + 1), j), b = P(Math.max(0, i - 1), j), c = P(i, Math.min(p.ny, j + 1)), d = P(i, Math.max(0, j - 1)); const du = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dv = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]; let N = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]]; const l = Math.hypot(...N) || 1, lq = Math.hypot(...du) || 1; N = N.map((x) => x / l);
        const boden = Math.abs(N[1]) > 0.9 && /platten|erde|beton/.test(bild); F.position.set(q, v * 3); F.normal.set(N, v * 3); F.uv.set(boden ? [q[0] / je[0], q[2] / je[1]] : p.dreh ? [p.lu[i] / je[0], p.lv[j] / je[1]] : [p.lu[i] / je[0], p.lv[j] / je[1]], v * 2);
        F.lichtOrt.set([p.lx + 0.5 + p.lu[i] / U * (p.lb - 1), p.ly + 0.5 + p.lv[j] / T * (p.lh - 1)], v * 2); F.quer.set(du.map((x) => x / lq), v * 3); F.farbe.set(s.f, v * 3); F.art.set([s.glanz === 1 ? 0.5 : s.glanz, s.glanz === 1 ? 1 : 0, s.rau || 1.4, 0], v * 4); if (s.leucht) { F.leuchtN.set(s.leucht[0].map((x) => Math.min(x, 16) * 0.16), v * 3); F.leuchtA.set(s.leucht[1].map((x) => Math.min(x, 16) * 0.16), v * 3); } v++; }
      for (let j = 0; j < p.ny; j++) for (let i = 0; i < p.nx; i++) { const e = v0 + j * X + i; I.set([e, e + 1, e + X + 1, e, e + X + 1, e + X], w); w += 6; } }
    const G = merk(new THREE.BufferGeometry()); for (const a in A) G.setAttribute(a, new THREE.BufferAttribute(F[a], A[a])); G.setIndex(new THREE.BufferAttribute(I, 1));
    const def = { FLAECHE: 1 }; if (art) def[art] = 1; const netz = new THREE.Mesh(G, stoffArt(def, { bild: { value: bilder[bild] } })); netz.frustumCulled = false; drinnen.add(netz); if (art === 'BODEN' || art === 'GARTEN') boeden.push(netz); if (art === 'DACH') dachNetze.push(netz);
    await pause();
  }
  const gegenNetz = (g, def) => { const G = merk(new THREE.BufferGeometry()); G.setAttribute('position', new THREE.Float32BufferAttribute(g.ort, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(g.normal, 3)); G.setAttribute('farbe', new THREE.Float32BufferAttribute(g.farbe, 3)); G.setAttribute('glanz', new THREE.Float32BufferAttribute(g.glanz, 1)); G.setIndex(new THREE.Uint32BufferAttribute(g.index, 1)); const n = new THREE.Mesh(G, stoffArt(def)); n.frustumCulled = false; return n; };
  const gegen = gegenNetz(form.gegen, { BREIT: platz.B }); drinnen.add(gegen); await pause();

  /* ---- Glas und Türen ---- */
  const glasArt = merk(new THREE.ShaderMaterial({ uniforms: W, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec3 o; varying vec3 n; void main(){ o = (modelMatrix * vec4(position, 1.)).xyz; n = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * vec4(o, 1.); }',
    fragmentShader: `precision highp float; varying vec3 o; varying vec3 n; ${TON}${UMGEBUNG} void main(){ vec3 N = normalize(n), S = normalize(o - cameraPosition); if (dot(N, S) > 0.) N = -N; float c = clamp(dot(-S, N), 0., 1.), f = .022 + .55 * pow(1. - c, 4.5); vec3 R = umgebung(reflect(S, N), 1.5, step(0., N.z) * step(-.3, o.z)); R *= mix(1., .4, abend * step(o.z, -.3)); gl_FragColor = raus(R * f, clamp(.04 + f * .5, 0., .7)); }` }));
  const glasNetz = (l) => { const p = [], n = [], ix = []; for (const [a, u, v] of l) { const i = p.length / 3, k = new THREE.Vector3(...u).cross(new THREE.Vector3(...v)).normalize(); for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(a[0] + u[0] * s + v[0] * t, a[1] + u[1] * s + v[1] * t, a[2] + u[2] * s + v[2] * t); n.push(k.x, k.y, k.z); } ix.push(i, i + 1, i + 2, i, i + 2, i + 3); } const G = merk(new THREE.BufferGeometry()); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setIndex(ix); const m = new THREE.Mesh(G, glasArt); m.renderOrder = 5; m.frustumCulled = false; return m; };
  const glas = glasNetz(form.glas); szene.add(glas);
  const fluegel = [];
  { const { hoehe: H, breite: B, angel } = form.tueren, SCHWARZ = [0.022, 0.022, 0.024], GOLD = STOFFE.gold.f;
    for (const s of [0, 1]) { const g = { ort: [], normal: [], farbe: [], glanz: [], index: [] }, r = s ? -1 : 1;
      const kiste = (x0, y0, z0, x1, y1, z1, f, gl) => { const b = new THREE.BoxGeometry(Math.abs(x1 - x0), y1 - y0, z1 - z0); b.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const i0 = g.ort.length / 3; g.ort.push(...b.attributes.position.array); g.normal.push(...b.attributes.normal.array); for (let i = 0; i < 24; i++) { g.farbe.push(...f); g.glanz.push(gl); } g.index.push(...Array.from(b.index.array, (x) => x + i0)); b.dispose(); };
      kiste(0, 0.02, -0.03, r * 0.07, H, 0.03, SCHWARZ, 0.25); kiste(r * (B - 0.07), 0.02, -0.03, r * B, H, 0.03, SCHWARZ, 0.25); kiste(0, 0.02, -0.03, r * B, 0.12, 0.03, SCHWARZ, 0.25); kiste(0, H - 0.09, -0.03, r * B, H, 0.03, SCHWARZ, 0.25);
      if (s) for (const v of [-1, 1]) { const x = r * (B - 0.13); kiste(x - 0.03, 1.0, v * 0.1 - 0.025, x + 0.03, 1.95, v * 0.1 + 0.025, GOLD, 1); for (const y of [1.0, 1.89]) kiste(x - 0.03, y, Math.min(v * 0.02, v * 0.12), x + 0.03, y + 0.06, Math.max(v * 0.02, v * 0.12), GOLD, 1); }
      for (const y of [0.4, H - 0.5]) kiste(-r * 0.01, y, -0.045, r * 0.09, y + 0.12, 0.045, GOLD, 1);
      const f = new THREE.Group(); f.position.set(angel[s], 0, 0); f.add(gegenNetz(g, { FEST: '0.09' }), glasNetz([[[r * 0.06, 0.1, 0], [r * (B - 0.12), 0, 0], [0, H - 0.18, 0]]])); f.userData.seite = r; fluegel.push(f); szene.add(f); } }

  /* ---- Himmel, Meer, Strand, Dünenbüsche, Klippen ---- */
  const himmel = new THREE.Mesh(merk(new THREE.SphereGeometry(1, 48, 24)), merk(new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: W, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }', fragmentShader: `precision highp float; varying vec3 d; uniform sampler2D himN; uniform sampler2D himA; uniform float abend; ${TON}${HIMMEL_RICHTUNG} void main(){ vec2 q = himmelOrt(normalize(d)); gl_FragColor = raus(mix(textureLod(himN, q, 0.).rgb, textureLod(himA, q, 0.).rgb, abend) * him, 1.); }` })));
  himmel.renderOrder = -10; himmel.frustumCulled = false; szene.add(himmel);
  const ufer = (x, z) => -0.8 * x - 0.6 * z - 50 + 4 * Math.sin(x * 0.021 - z * 0.028 + 0.6) + 1.6 * Math.sin(x * 0.11 - z * 0.13);
  const meer = new THREE.Mesh(merk(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2)), merk(new THREE.ShaderMaterial({ uniforms: W, vertexShader: 'varying vec3 o; void main(){ o = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(o, 1.); }', fragmentShader: `precision highp float; varying vec3 o; uniform float zeit; uniform float abend; uniform vec3 sonne; uniform sampler2D himN; uniform sampler2D himA; ${TON}${HIMMEL_RICHTUNG}${RAUSCH}${UFER}
    void main(){ vec2 p = o.xz; float u = ufer(p), fern = length(o - cameraPosition); vec3 S = normalize(o - cameraPosition); vec2 ri = vec2(-.8, -.6), la = vec2(.6, -.8); float a = dot(p, ri), b = dot(p, la);
      float dt = zeit * .55; float nah = exp(-fern * .012); vec2 w = vec2(rs(vec2(a * .55 - dt, b * .16)) - .5, rs(vec2(a * .55 - dt + 31., b * .16 + 9.)) - .5) * .5 + vec2(rs(vec2(a * 1.7 - dt * 1.7, b * .7)) - .5, rs(vec2(a * 1.7 - dt * 1.7 + 17., b * .7 + 3.)) - .5) * .38 * nah + vec2(rs(vec2(a * .12 - dt * .3, b * .035)) - .5, 0.) * .5;
      vec3 N = normalize(vec3(ri.x * w.x + la.x * w.y, 1.6 + fern * .004, ri.y * w.x + la.y * w.y)); float c = clamp(dot(-S, N), 0., 1.), fr = .03 + .9 * pow(1. - c, 4.); vec3 R = reflect(S, N); R.y = abs(R.y) + .02; vec2 q = himmelOrt(normalize(R)); vec3 H = mix(textureLod(himN, q, 3.).rgb, textureLod(himA, q, 3.).rgb, abend);
      vec3 tief = mix(vec3(.007, .026, .060), vec3(.045, .085, .115), abend); tief = mix(tief, tief * vec3(1.6, 2.3, 2.2), smoothstep(34., 0., u)); vec3 F = tief + H * fr * .85; F *= .8 + .5 * rs(vec2(a * .3 - dt * .8, b * .05));
      if (abend > .01) { vec3 hs_ = normalize(sonne - S); float gz = pow(max(dot(normalize(N + vec3(0., .25, 0.)), hs_), 0.), 90.); vec2 sa = normalize(sonne.xz), sb = normalize(S.xz + 1e-5); float bahn = pow(max(dot(sa, sb), 0.), 240.); F += abend * vec3(2.6, 1.15, .38) * (gz * .4 + bahn * smoothstep(.56, .78, rs(vec2(a * .5 - dt, b * .1)) * .6 + rs(vec2(a * 1.5 - dt * 2., b * .35)) * .4) * .9); }
      float sch = 0.; for (int i = 0; i < 4; i++) { float k = float(i), mitte = 5. + k * 11. + 3. * sin(zeit * .16 + k * 2.) + 3.5 * (rs(vec2(b * .035 + k * 7., k)) - .5), br = 1.1 + 1.2 * rs(vec2(b * .06, k * 3.)); float an = smoothstep(.38, .62, rs(vec2(b * .022 + k * 5. + zeit * .015, k * 2.3))) + (i == 0 ? 1. : 0.); float band = smoothstep(br * 2.2, 0., abs(u - mitte) ) * an; sch = max(sch, band * smoothstep(.25, .75, rs(p * 1.3 + zeit * .2) * .6 + rs(p * 4.) * .4 + band * .35)); }
      vec3 wei = mix(vec3(.12, .17, .27), vec3(.85, .62, .52), abend); F = mix(F, wei, sch * .85); vec2 qh = himmelOrt(normalize(vec3(S.x, .012, S.z))); vec3 dunst = mix(textureLod(himN, qh, 4.).rgb, textureLod(himA, qh, 4.).rgb, abend); F = mix(F, dunst, 1. - exp(-fern * .00055)); gl_FragColor = raus(F * him, 1.); }` }))); meer.position.y = -3.05; meer.frustumCulled = false; szene.add(meer);
  const welle = (x, z) => Math.sin(x * 0.13 + z * 0.07) * 0.5 + Math.sin(x * 0.07 - z * 0.17 + 2) * 0.6 + Math.sin(x * 0.31 + z * 0.27) * 0.18;
  const boden = (x, z) => { const u = ufer(x, z), aussen = Math.max(0, Math.max(-13.4 - x, x - 33.4, -37.9 - z, z - 31.4)), hang = klemme((u + 13) / 14.5, 0, 1.4), land = klemme((-u - 40) / 120, 0, 1); return -0.045 - 3.0 * weich(Math.min(1, hang)) - Math.max(0, hang - 1) * 5 + klemme(aussen / 9, 0, 1) * (welle(x, z) * 0.55 * (1 - klemme(hang * 1.6, 0, 1)) + 0.25) + land * land * 26 * klemme((x - 30) / 90, 0, 1); };
  { // Gelände: Sand am Wasser, Erde und Grün oben, rechts hinten die Klippen
    const G = new THREE.PlaneGeometry(1, 1, 190, 190).rotateX(-Math.PI / 2), p = G.attributes.position, f = new Float32Array(p.count * 3); const dehn = (t) => { const s = Math.sign(t), a = Math.abs(t) * 2; return s * (a * 70 + a * a * a * a * 620); };
    for (let i = 0; i < p.count; i++) { const x = dehn(p.getX(i)) + 5, z = dehn(p.getZ(i)) - 10; p.setXYZ(i, x, boden(x, z), z); }
    merk(G).computeVertexNormals(); G.setAttribute('farbe', new THREE.BufferAttribute(f, 3));
    const netz = new THREE.Mesh(G, merk(new THREE.ShaderMaterial({ uniforms: { ...W, bild: { value: bilder.erde } }, vertexShader: 'varying vec3 o; varying vec3 n; void main(){ o = position; n = normal; gl_Position = projectionMatrix * viewMatrix * vec4(o, 1.); }', fragmentShader: `precision highp float; varying vec3 o; varying vec3 n; uniform float abend; uniform vec3 sonne; uniform sampler2D bild; ${TON}${RAUSCH}${UFER}${GRUND}
      void main(){ if (o.x > -13.95 && o.x < 33.95 && o.z > -38.45 && o.z < 31.95) discard; vec3 N = normalize(n); vec3 a = grund(o.xz, texture2D(bild, o.xz / 3.).r * 2., texture2D(bild, o.xz / 17.).r * 2.);
      vec3 L = mix(vec3(.0151, .0248, .0571) * (.55 + .45 * N.y), vec3(.150, .125, .150) * (.4 + .6 * N.y) + vec3(1.146, .557, .229) * max(dot(N, sonne), 0.), abend); gl_FragColor = raus(a * L, 1.); }` }))); netz.frustumCulled = false; szene.add(netz);
    // Klippen
    const K = new THREE.PlaneGeometry(1, 1, 220, 26), kp = K.attributes.position; let sa = 5; const nz = (x) => { const i = Math.floor(x), a = x - i, r = (k) => { const s = Math.sin(k * 127.1 + 3.3) * 43758.5453; return s - Math.floor(s); }, t = a * a * (3 - 2 * a); return r(i) * (1 - t) + r(i + 1) * t; };
    for (let i = 0; i < kp.count; i++) { const s = kp.getX(i) + 0.5, h = kp.getY(i) + 0.5, x0 = 120 + s * 620, z0 = -520 - 60 * Math.sin(s * 5) - s * 160, kopf = (16 + 52 * weich(klemme(s * 2.2, 0, 1))) * (0.75 + 0.5 * nz(s * 14)) * klemme(s * 14, 0, 1), rinne = (nz(s * 60 + h * 3) - 0.5) * 16 + (nz(s * 170 + h * 9) - 0.5) * 7, steil = h < 0.75 ? h / 0.75 : 1; kp.setXYZ(i, x0 + rinne * 0.5, -4 + kopf * steil + (h > 0.75 ? (h - 0.75) * 30 : 0), z0 + 46 * (1 - steil) + rinne - (h > 0.75 ? (h - 0.75) * 900 : 0)); }
    merk(K).computeVertexNormals(); const kl = new THREE.Mesh(K, merk(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: W, vertexShader: 'varying vec3 o; varying vec3 n; void main(){ o = position; n = normal; gl_Position = projectionMatrix * viewMatrix * vec4(o, 1.); }', fragmentShader: `precision highp float; varying vec3 o; varying vec3 n; uniform float abend; uniform vec3 sonne; ${TON}${RAUSCH} void main(){ vec3 N = normalize(n); if (N.z < 0.) N = -N; float g = fb(vec2(o.x * .06, o.y * .22)); vec3 a = mix(vec3(.17, .13, .10), vec3(.05, .055, .035), smoothstep(.5, .9, N.y)) * (.5 + g); vec3 L = mix(vec3(.04, .062, .112) * (.55 + .6 * max(dot(N, normalize(vec3(-.5, .6, .6))), 0.)), vec3(.42, .30, .30) + vec3(1.2, .55, .25) * max(dot(N, normalize(vec3(-.8, .2, .3))), 0.), abend); vec3 c = mix(a * L * 1.7, mix(vec3(.030, .052, .105), vec3(.48, .30, .25), abend), .30); gl_FragColor = raus(c, 1.); }` }))); kl.frustumCulled = false; szene.add(kl);
    // Büsche und Gräser in den Dünen
    let s2 = 4711; const zu = (a = 0, b = 1) => { s2 = (s2 * 16807) % 2147483647; return a + (b - a) * s2 / 2147483647; }; const ort = [], nor = [], ix = []; for (let i = 0; i < 210; i++) { const w = zu(0, 6.283), h = Math.asin(zu(-0.05, 1)), r = zu(0.55, 1), c = [Math.cos(w) * Math.cos(h) * r * 0.62, Math.sin(h) * r * 0.55, Math.sin(w) * Math.cos(h) * r * 0.62], d = [Math.cos(w) + zu(-0.7, 0.7), zu(0.1, 1.2), Math.sin(w) + zu(-0.7, 0.7)], l = zu(0.14, 0.27), k = ort.length / 3; ort.push(...c, c[0] + d[0] * l * 0.5 - d[2] * 0.02, c[1] + d[1] * l * 0.5, c[2] + d[2] * l * 0.5 + d[0] * 0.02, c[0] + d[0] * l * 0.5 + d[2] * 0.02, c[1] + d[1] * l * 0.5, c[2] + d[2] * l * 0.5 - d[0] * 0.02, c[0] + d[0] * l, c[1] + d[1] * l * 0.9, c[2] + d[2] * l); const n = [c[0], 0.5 + c[1], c[2]]; for (let q = 0; q < 4; q++) nor.push(...n); ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    const B = merk(new THREE.InstancedBufferGeometry()); B.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); B.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); B.setIndex(ix); const wo = [], fa = []; let v = 0; while (wo.length < (flink ? 420 : 260) * 4 && v++ < 9000) { const nahe = v % 3, x = nahe ? zu(-34, -9) : zu(-50, 80), z = nahe ? zu(-60, 24) : zu(-80, 70), u = ufer(x, z); if (u > -17 + zu(-7, 2) || (x > -9.6 && x < 34 && z > -38 && z < 32) || (x > -14 && z > 0 && z < 32)) continue; if (nahe && zu() < klemme((u + 32) / 16, 0, 0.7)) continue; wo.push(x, boden(x, z) - 0.05, z, zu(0.7, 1.9)); const gr = zu(); fa.push(...(gr < 0.55 ? [0.085, 0.11, 0.035] : gr < 0.8 ? [0.19, 0.165, 0.075] : [0.07, 0.10, 0.06])); }
    B.setAttribute('wo', new THREE.InstancedBufferAttribute(new Float32Array(wo), 4)); B.setAttribute('fa', new THREE.InstancedBufferAttribute(new Float32Array(fa), 3)); B.instanceCount = wo.length / 4;
    const bu = new THREE.Mesh(B, merk(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: W, vertexShader: 'attribute vec4 wo; attribute vec3 fa; varying vec3 f; varying vec3 n; varying float h; void main(){ float a = wo.x * 7.; mat2 m = mat2(cos(a), sin(a), -sin(a), cos(a)); vec3 p = position; p.xz = m * p.xz; n = normal; n.xz = m * n.xz; h = position.y; f = fa; gl_Position = projectionMatrix * viewMatrix * vec4(p * wo.w + wo.xyz, 1.); }', fragmentShader: `precision highp float; varying vec3 f; varying vec3 n; varying float h; uniform float abend; uniform vec3 sonne; ${TON} void main(){ vec3 N = normalize(n); vec3 L = mix(vec3(.0151, .0248, .0571), vec3(.150, .125, .150) + vec3(1.146, .557, .229) * max(dot(N, sonne), 0.), abend); gl_FragColor = raus(f * L * (.35 + 1.1 * clamp(h, 0., 1.)) * 1.5, 1.); }` }))); bu.frustumCulled = false; szene.add(bu); }
  await pause();

  /* ---- Umgebungsbilder für Gold und Lack: je eins drinnen und draußen, für Nacht und Abend ---- */
  const umBilder = [];
  { W.roh.value = 1; for (const a of [0, 1]) { W.abend.value = a; W.hell.value = a ? 5.5 : 8; W.him.value = (1.15 - 0.35 * a) / W.hell.value; const paar = []; for (const wo of [[-0.8, 1.9, -7], [0.5, 2.2, 5.5]]) { const z = merk(new THREE.WebGLCubeRenderTarget(flink ? 256 : 128, { type: hdr, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })), k = new THREE.CubeCamera(0.1, 2600, z); k.position.set(...wo); k.update(malerei, szene); paar.push(z.texture); } umBilder.push(paar); await pause(); } W.roh.value = 0; W.abend.value = 0; }

  /* ---- Spiegelboden ---- */
  let spiegelZiel = null; const spiegelKamera = new THREE.PerspectiveCamera();
  const spiegeln = () => { spiegelKamera.copy(kamera, false); const m = new THREE.Matrix4().makeScale(1, -1, 1); kamera.updateMatrixWorld(); spiegelKamera.matrixAutoUpdate = false; spiegelKamera.matrixWorldAutoUpdate = false; spiegelKamera.matrixWorld.copy(kamera.matrixWorld).premultiply(m); spiegelKamera.matrixWorld.multiply(new THREE.Matrix4().makeScale(-1, 1, 1)); spiegelKamera.matrixWorldInverse.copy(spiegelKamera.matrixWorld).invert(); spiegelKamera.projectionMatrix.copy(kamera.projectionMatrix); spiegelKamera.projectionMatrixInverse.copy(kamera.projectionMatrixInverse);
    boeden.forEach((b) => (b.visible = false)); meer.visible = false; W.unten.value = 0.02; W.roh.value = 1; W.spiegelDa.value = 0; malerei.setRenderTarget(spiegelZiel); malerei.clear(); malerei.render(szene, spiegelKamera); malerei.setRenderTarget(null); W.unten.value = -100; W.roh.value = 0; W.spiegelDa.value = 1; meer.visible = true; boeden.forEach((b) => (b.visible = true)); };

  /* ---- Größe und Güte ---- */
  let guete = flink ? 1 : 0.85, spiegelAn = true, breite = 0, hoehe = 0;
  const passen = () => { breite = kasten.clientWidth || innerWidth; hoehe = kasten.clientHeight || innerHeight; const p = Math.min(devicePixelRatio || 1, flink ? 2 : 2) * guete; malerei.setPixelRatio(p); malerei.setSize(breite, hoehe, false); const b = Math.round(breite * p), h = Math.round(hoehe * p); W.bildG.value.set(b, h); const sb = Math.max(64, Math.round(b * 0.5)), sh = Math.max(64, Math.round(h * 0.5)); if (spiegelZiel) spiegelZiel.setSize(sb, sh); else { spiegelZiel = merk(new THREE.WebGLRenderTarget(sb, sh, { type: hdr, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); W.spiegel.value = spiegelZiel.texture; } };

  /* ---- Fahrt ---- */
  const kurve = (feld) => { // weiche Kurve durch alle Punkte, an Schnitten unterbrochen
    const K = FAHRT; return (t, ziel) => { let i = 0; while (i < K.length - 2 && t >= K[i + 1].t) i++; const a = K[i], b = K[i + 1], u = klemme((t - a.t) / (b.t - a.t), 0, 1); if (a.schnitt) return ziel.set(...(u < 0.5 ? a : b)[feld]); const v = i > 0 && !K[i - 1].schnitt ? K[i - 1] : a, n = b.schnitt || !K[i + 2] ? b : K[i + 2]; const tan = (p, q, k) => (q.t - p.t ? (q[feld][k] - p[feld][k]) / (q.t - p.t) : 0) * (b.t - a.t); const h = (k) => { const m0 = tan(v, b, k) * (a.name ? 0.45 : 1), m1 = tan(a, n, k) * (b.name ? 0.45 : 1), p0 = a[feld][k], p1 = b[feld][k], u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * m1; }; return ziel.set(h(0), h(1), h(2)); }; };
  const kOrt = kurve('p'), kZiel = kurve('z'), blick = new THREE.Vector3(), zahl = (t, f) => { let i = 0; while (i < FAHRT.length - 2 && t >= FAHRT[i + 1].t) i++; const a = FAHRT[i], b = FAHRT[i + 1], u = klemme((t - a.t) / (b.t - a.t), 0, 1); return (a[f] || 0) + ((b[f] || 0) - (a[f] || 0)) * (u * u * (3 - 2 * u)); };
  const OBEN = new THREE.Vector3(0, 1, 0), hart = (t, f) => { let i = 0; while (i < FAHRT.length - 1 && t >= FAHRT[i + 1].t) i++; return FAHRT[i][f] || 0; };
  const DAUER = FAHRT[FAHRT.length - 1].t; let dreh = [0, 0], drehZiel = [0, 0], jetzt = 0;
  const stelle = (t) => { jetzt = t; kOrt(t, kamera.position); kZiel(t, blick); kamera.lookAt(blick); dreh[0] += (drehZiel[0] - dreh[0]) * 0.12; dreh[1] += (drehZiel[1] - dreh[1]) * 0.12; kamera.rotateOnWorldAxis(OBEN, dreh[0]); kamera.rotateX(dreh[1]);
    const s = breite / hoehe, w = zahl(t, 'w'); kamera.aspect = s; kamera.fov = s >= 1.6 ? w : klemme(2 * Math.atan(Math.tan(w * Math.PI / 360) * Math.pow(1.6 / s, 0.62)) * 180 / Math.PI, w, 84); kamera.updateProjectionMatrix(); kamera.updateMatrixWorld();
    const ab = zahl(t, 'abend'); W.abend.value = ab; W.hell.value = zahl(t, 'hell'); W.him.value = (1.15 - 0.35 * ab) / W.hell.value; const hd = hart(t, 'sonne') * Math.PI / 180; W.himDreh.value = hd / (2 * Math.PI); W.sonne.value.copy(sonneN).applyAxisAngle(OBEN, hd); W.dach.value = klemme(zahl(t, 'dach') * 1.6, 0, 1); dachNetze.forEach((d) => (d.visible = W.dach.value < 0.999)); const u = umBilder[ab > 0.5 ? 1 : 0]; W.umDrin.value = u[0]; W.umDraus.value = u[1]; const tu = zahl(t, 'tuer'); fluegel.forEach((f) => (f.rotation.y = -tu * 1.45)); };
  const male = () => { malerei.info.reset(); if (spiegelAn && kamera.position.y < 9) spiegeln(); else W.spiegelDa.value = 0; malerei.clear(); malerei.render(szene, kamera); };

  /* ---- Lauf ---- */
  let laeuft = false, bild = 0, letzte = 0, t = 0, fertig = false, langsam = 0, zeiten = 0, zu = false;
  // Name des Orts und kurzes Abdunkeln an den zwei Schnitten
  let schnittAn = false; const melde = () => { if (fertig) return; const n = FAHRT.filter((k) => k.name && k.t <= t + 0.6).pop(); if (o.beiOrt) o.beiOrt(n ? n.name : ''); const an = FAHRT.some((k) => k.schnitt && t > k.t - 0.32 && t < k.t + 0.14); if (an !== schnittAn) { schnittAn = an; if (o.beiSchnitt) o.beiSchnitt(an); } };
  const takt = (n) => { if (!laeuft) return; bild = requestAnimationFrame(takt); if (fertig && n - letzte < 30 && Math.abs(drehZiel[0] - dreh[0]) + Math.abs(drehZiel[1] - dreh[1]) < 0.002) return; const d = Math.min(0.1, (n - letzte) / 1000 || 0); letzte = n; W.zeit.value += d; if (!fertig) { t += Math.min(d, 0.05); if (t >= DAUER) { t = DAUER; fertig = true; if (o.beiEnde) o.beiEnde(); } } stelle(t); melde(); male();
    if (fertig) return; zeiten++; if (d > 0.024) langsam++; if (zeiten >= 45) { if (langsam > 18) { if (guete > 0.55) { guete *= 0.8; passen(); } else if (spiegelAn) spiegelAn = false; } zeiten = langsam = 0; } };
  const los = () => { if (laeuft || zu) return; laeuft = true; letzte = performance.now(); bild = requestAnimationFrame(takt); }, halt = () => { laeuft = false; cancelAnimationFrame(bild); };
  const sicht = () => (document.hidden ? halt() : los()), gr = () => { passen(); stelle(t); male(); }; document.addEventListener('visibilitychange', sicht); addEventListener('resize', gr); const verloren = (e) => { e.preventDefault(); if (!zu) { halt(); if (o.beiFehler) o.beiFehler(); } }; leinwand.addEventListener('webglcontextlost', verloren);
  if (o.gilt && !o.gilt()) { weg.forEach((x) => x.dispose && x.dispose()); malerei.dispose(); document.removeEventListener('visibilitychange', sicht); removeEventListener('resize', gr); return null; }
  passen(); stelle(0); male(); kasten.prepend(leinwand);
  return { leinwand, malerei, los, halt, male, stelle, DAUER, info: malerei.info, W, kamera, get guete() { return [guete, spiegelAn]; }, springe: (x, bleib) => { t = klemme(x, 0, DAUER); fertig = !!bleib || t >= DAUER; drehZiel = [0, 0]; dreh = [0, 0]; }, blick: () => drehZiel.slice(), dreh: (x, y) => { drehZiel = [klemme(x, -1.2, 1.2), klemme(y, -0.5, 0.5)]; },
    ende: () => { zu = true; halt(); document.removeEventListener('visibilitychange', sicht); removeEventListener('resize', gr); weg.forEach((x) => x.dispose && x.dispose()); malerei.dispose(); const v = gl.getExtension('WEBGL_lose_context'); if (v) v.loseContext(); leinwand.remove(); } };
}
