// QR-Code erzeugen (15.12.2026). qrcode.js kann nur lesen, hier ist das Gegenstück. Eigener Code, kein Netz, keine fremde Bibliothek.
// Benutzt die Tabellen und Reihenfolgen aus qrcode.js (Version 1–10). Text als Bytes, Fehlerstufe M (verträgt etwa 15 % Schaden).
import { maske, formatBits, versionBits, festeFelder, datenReihenfolge, blockPlan } from './qrcode.js';

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
{ let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; }
const mal = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
function pruefbytes(daten, n) {
  let g = [1]; for (let i = 0; i < n; i++) { const h = new Array(g.length + 1).fill(0); for (let k = 0; k < g.length; k++) { h[k] ^= g[k]; h[k + 1] ^= mal(g[k], EXP[i]); } g = h; }
  const rest = new Array(n).fill(0);
  for (const d of daten) { const f = d ^ rest.shift(); rest.push(0); for (let i = 0; i < n; i++) rest[i] ^= mal(g[i + 1], f); }
  return rest;
}
const platz = (v, stufe) => blockPlan(v, stufe).reduce((s, b) => s + b.daten, 0), zaehlerBits = (v) => (v >= 10 ? 16 : 8);

function datenBytes(bytes, v, stufe) {
  const bits = [], kap = platz(v, stufe), schreib = (w, n) => { for (let i = n - 1; i >= 0; i--) bits.push((w >>> i) & 1); };
  schreib(4, 4); schreib(bytes.length, zaehlerBits(v)); for (const b of bytes) schreib(b, 8);
  for (let i = 0; i < 4 && bits.length < kap * 8; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const aus = []; for (let i = 0; i < bits.length; i += 8) aus.push(bits.slice(i, i + 8).reduce((s, b) => s * 2 + b, 0));
  for (let i = 0; aus.length < kap; i++) aus.push(i % 2 ? 17 : 236);
  return aus;
}
function verschraenkt(daten, v, stufe) {
  const plan = blockPlan(v, stufe), bl = []; let k = 0;
  for (const b of plan) { const d = daten.slice(k, k + b.daten); k += b.daten; bl.push({ d, e: pruefbytes(d, b.ec) }); }
  const aus = []; for (let i = 0; i < Math.max(...plan.map((b) => b.daten)); i++) for (const b of bl) if (i < b.d.length) aus.push(b.d[i]);
  for (let i = 0; i < plan[0].ec; i++) for (const b of bl) aus.push(b.e[i]);
  return aus;
}
// Feste Muster: drei Ecken, Taktlinien, Ausrichtung. Wo Ausrichtungsquadrate sitzen, steht schon in festeFelder()
function grund(v) {
  const g = 4 * v + 17, mx = Array.from({ length: g }, () => new Uint8Array(g)), fest = festeFelder(v);
  const ring = (r0, c0, n, dunkel) => { for (let dr = -n; dr <= n; dr++) for (let dc = -n; dc <= n; dc++) if (mx[r0 + dr] && c0 + dc >= 0 && c0 + dc < g) mx[r0 + dr][c0 + dc] = dunkel(Math.max(Math.abs(dr), Math.abs(dc))) ? 1 : 0; };
  for (let i = 8; i < g - 8; i++) { mx[6][i] = mx[i][6] = i % 2 ? 0 : 1; }
  for (const [r, c] of [[3, 3], [3, g - 4], [g - 4, 3]]) ring(r, c, 4, (d) => d !== 2 && d !== 4);
  for (let r = 4; r < g - 4; r++) for (let c = 4; c < g - 4; c++) {   // Mitte eines 5×5-Ausrichtungsquadrats, das nicht in einer Ecke liegt
    if ((r < 11 && c < 11) || (r < 11 && c > g - 12) || (r > g - 12 && c < 11)) continue;
    let voll = true; for (let dr = -2; dr <= 2 && voll; dr++) for (let dc = -2; dc <= 2; dc++) if (!fest[r + dr] || !fest[r + dr][c + dc]) { voll = false; break; }
    if (voll) ring(r, c, 2, (d) => d !== 1);
  }
  return { g, mx };
}
function beschriften(mx, v, stufe, m) {
  const g = mx.length, f = formatBits(stufe, m), bit = (i) => (f >>> i) & 1;
  for (let i = 0; i <= 5; i++) mx[i][8] = bit(i);
  mx[7][8] = bit(6); mx[8][8] = bit(7); mx[8][7] = bit(8);
  for (let i = 9; i < 15; i++) mx[8][14 - i] = bit(i);
  for (let i = 0; i < 8; i++) mx[8][g - 1 - i] = bit(i);
  for (let i = 8; i < 15; i++) mx[g - 15 + i][8] = bit(i);
  mx[g - 8][8] = 1;
  if (v >= 7) { const w = versionBits(v); for (let i = 0; i < 18; i++) { const b = (w >>> i) & 1, a = g - 11 + (i % 3), c = Math.floor(i / 3); mx[c][a] = b; mx[a][c] = b; } }
}
// Straf-Punkte nach der Norm: Je ruhiger das Muster, desto leichter liest es die Kamera
export function strafe(mx) {
  const g = mx.length; let p = 0, dunkel = 0;
  const reihe = (lies) => { for (let a = 0; a < g; a++) { let n = 1; for (let b = 1; b <= g; b++) { if (b < g && lies(a, b) === lies(a, b - 1)) n++; else { if (n >= 5) p += n - 2; n = 1; } }
    for (let b = 0; b + 10 < g; b++) { let x = 0; for (let k = 0; k < 11; k++) x = x * 2 + lies(a, b + k); if (x === 0b10111010000 || x === 0b00001011101) p += 40; } } };
  reihe((r, c) => mx[r][c]); reihe((c, r) => mx[r][c]);
  for (let r = 0; r < g; r++) for (let c = 0; c < g; c++) { dunkel += mx[r][c]; if (r && c && mx[r][c] === mx[r - 1][c] && mx[r][c] === mx[r][c - 1] && mx[r][c] === mx[r - 1][c - 1]) p += 3; }
  return p + Math.floor(Math.abs(dunkel * 20 - g * g * 10) / (g * g)) * 10;
}
// Text → Matrix: mx[Zeile][Spalte] = 1 für dunkel. Zu langer Text (über Version 10) gibt null.
export function qrMatrix(text, stufe = 'M', feste = null) {
  const bytes = Array.from(new TextEncoder().encode(text)); let v = 1;
  while (v <= 10 && 4 + zaehlerBits(v) + bytes.length * 8 > platz(v, stufe) * 8) v++;
  if (v > 10) return null;
  const folge = verschraenkt(datenBytes(bytes, v, stufe), v, stufe), ordnung = datenReihenfolge(v); let best = null;
  for (let m = 0; m < 8; m++) {
    if (feste != null && m !== feste) continue;
    const { mx } = grund(v);
    ordnung.forEach(([r, c], i) => { const b = i < folge.length * 8 ? (folge[i >> 3] >> (7 - (i & 7))) & 1 : 0; mx[r][c] = b ^ (maske(m, r, c) ? 1 : 0); });
    beschriften(mx, v, stufe, m);
    const p = strafe(mx); if (!best || p < best.p) best = { mx, v, m, p };
  }
  return best;
}
/* Matrix → SVG-Element, schwarz auf weiß mit dem vorgeschriebenen Rand von 4 Feldern. Immer hell lassen, auch in dunklen Farbwelten:
   Umgedrehte Farben lesen viele Kameras nicht. */
export function qrSvg(text, dok = document) {
  const q = qrMatrix(text); if (!q) return null;
  const NS = 'http://www.w3.org/2000/svg', g = q.mx.length, el = (n, a) => { const e = dok.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const svg = el('svg', { viewBox: '0 0 ' + (g + 8) + ' ' + (g + 8), role: 'img', 'aria-label': 'QR-Code für deinen Trainingspartner', 'shape-rendering': 'crispEdges' });
  let d = ''; for (let r = 0; r < g; r++) for (let c = 0; c < g; c++) if (q.mx[r][c]) { let n = 1; while (c + n < g && q.mx[r][c + n]) n++; d += 'M' + (c + 4) + ' ' + (r + 4) + 'h' + n + 'v1h-' + n + 'z'; c += n - 1; }
  svg.append(el('rect', { width: g + 8, height: g + 8, fill: '#fff' }), el('path', { d, fill: '#000' }));
  return svg;
}
