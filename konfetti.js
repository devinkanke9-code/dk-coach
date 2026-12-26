/* Konfetti (26.12.2026, Kundenwunsch über Devin: „so ein kleines bisschen Konfetti, motiviert mäßig“): kurzer Regen aus Papierschnipseln in den Farben der gewählten Farbwelt.
 * - Eigene Zeichenfläche über allem, fängt keinen Tipp ab, nach 2 bis 3 Sekunden ist sie wieder weg. Keine Bibliothek, kein Netz.
 * - klein: eine Übung ist geschafft. gross: Training zu Ende, neue Bestleistung, neuer Rang. Nie beim einzelnen Satz, nie bei Abbruch.
 * - Hat jemand im Training Schmerzen gemeldet, bleibt es aus (sperre, gesetzt in app.js).
 * - „Bewegung reduzieren“ an: kein Konfetti, nur ein ruhiges Leuchten am Rand. */
let flaeche = null, stopp = null, gesperrt = () => false, endeGross = 0;
export function sperre(frage) { gesperrt = frage; }

// Farben der Farbwelt; die Welten sind zart, darum dazu zwei kräftigere Töne derselben Farbe
function kraeftig(hex, licht) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex); if (!m) return hex;
  const z = parseInt(m[1], 16), r = (z >> 16) / 255, g = (z >> 8 & 255) / 255, b = (z & 255) / 255, max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  const ton = !d ? 160 : max === r ? 60 * (((g - b) / d + 6) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return 'hsl(' + Math.round(ton) + ' 62% ' + licht + '%)';
}
function farben() {
  const s = getComputedStyle(document.documentElement), v = (n) => s.getPropertyValue(n).trim(), a = v('--akzent') || '#DCE5E1';
  return [a, v('--verlauf-b') || a, v('--akzent-hell') || a, kraeftig(a, 62), kraeftig(v('--verlauf-b') || a, 48), '#FFFFFF'].filter(Boolean);
}
function weg() { if (stopp) stopp(); stopp = null; if (flaeche) flaeche.remove(); flaeche = null; }

function leuchten(gross) {
  weg();
  const el = flaeche = document.createElement('div'), farbe = farben()[0]; el.setAttribute('aria-hidden', 'true'); el.className = 'konfetti ruhig';
  el.style.cssText = 'position:fixed;inset:0;z-index:95;pointer-events:none;opacity:0;box-shadow:inset 0 0 ' + (gross ? 120 : 70) + 'px ' + farbe;
  document.body.append(el);
  const lauf = el.animate ? el.animate([{ opacity: 0 }, { opacity: gross ? 0.55 : 0.35, offset: 0.35 }, { opacity: 0 }], { duration: gross ? 2200 : 1500, easing: 'ease-in-out' }) : null;
  const uhr = setTimeout(() => { if (flaeche === el) weg(); }, gross ? 2250 : 1550);
  stopp = () => { clearTimeout(uhr); if (lauf) lauf.cancel(); };
}

export function konfetti(art) {
  try {
    const gross = art === 'gross', jetzt = Date.now();
    if (gesperrt() || document.hidden || jetzt < endeGross) return;   // ein großer Regen läuft schon (Training geschafft und gleich ein neuer Rang): einer genügt
    if (gross) endeGross = jetzt + 2000;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { leuchten(gross); return; }
    weg();
    const cv = flaeche = document.createElement('canvas'), B = innerWidth, H = innerHeight, fein = Math.min(2, devicePixelRatio || 1), c = cv.getContext('2d'); if (!c) { flaeche = null; return; }
    cv.className = 'konfetti'; cv.setAttribute('aria-hidden', 'true'); cv.width = Math.round(B * fein); cv.height = Math.round(H * fein);
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:95;pointer-events:none';
    document.body.append(cv); c.scale(fein, fein);
    const F = farben(), z = Math.random, mal = Math.min(1.35, Math.max(0.85, H / 844)), dauer = gross ? 2.9 : 1.9, teile = [];
    // Von wo es fliegt: klein aus der Mitte über dem Timer-Blatt, groß aus beiden unteren Ecken, dazu etwas von oben
    const wurf = (n, x, y, winkel, streu, kraft, spaet) => { for (let i = 0; i < n; i++) {
      const w = winkel + (z() - 0.5) * streu, v = kraft * (0.45 + z() * 0.65) * mal;
      teile.push({ x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v, ab: spaet ? z() * spaet : z() * 0.08, f: F[Math.floor(z() * F.length)], b: 5 + z() * 5, h: 7 + z() * 7, art: z() < 0.2 ? 'kreis' : z() < 0.3 ? 'band' : 'blatt',
        dreh: z() * 6.3, dv: (z() - 0.5) * 9, kipp: z() * 6.3, kv: 5 + z() * 9, weh: z() * 6.3, luft: 1.5 + z() * 1.1 }); } };
    if (gross) {
      wurf(62, -8, H * 0.74, -1.08, 0.8, 1180); wurf(62, B + 8, H * 0.74, -Math.PI + 1.08, 0.8, 1180);
      for (let i = 0; i < 34; i++) wurf(1, z() * B, -14, Math.PI / 2, 0.8, 150, 0.9);
    } else wurf(44, B / 2, H * 0.6, -Math.PI / 2, 1.9, 760);
    let vor = 0, start = 0, nr = 0;
    const bild = (t) => {
      if (flaeche !== cv) return;
      if (!start) start = vor = t;
      const zeit = (t - start) / 1000, dt = Math.min(0.04, (t - vor) / 1000); vor = t;
      if (zeit >= dauer || document.hidden) { weg(); return; }
      c.clearRect(0, 0, B, H);
      c.globalAlpha = Math.min(1, (dauer - zeit) / 0.6);
      for (const p of teile) {
        if (zeit < p.ab || p.y > H + 30) continue;
        const br = Math.exp(-p.luft * dt); p.vx *= br; p.vy = p.vy * br + 620 * dt;   // Luft bremst, Schwerkraft zieht: Papier fällt langsam
        p.weh += dt * 5; p.x += (p.vx + Math.sin(p.weh) * 26) * dt; p.y += p.vy * dt; p.dreh += p.dv * dt; p.kipp += p.kv * dt;
        c.save(); c.translate(p.x, p.y); c.rotate(p.dreh); c.scale(1, p.art === 'kreis' ? 1 : Math.cos(p.kipp) || 0.01); c.fillStyle = p.f;
        if (p.art === 'kreis') { c.beginPath(); c.arc(0, 0, p.b * 0.45, 0, 6.3); c.fill(); }
        else if (p.art === 'band') c.fillRect(-p.b * 0.22, -p.h, p.b * 0.44, p.h * 2);
        else c.fillRect(-p.b / 2, -p.h / 2, p.b, p.h);
        c.restore();
      }
      nr = requestAnimationFrame(bild);
    };
    nr = requestAnimationFrame(bild);
    const uhr = setTimeout(() => { if (flaeche === cv) weg(); }, dauer * 1000 + 800);   // falls das Handy die Bilder anhält: trotzdem aufräumen
    stopp = () => { cancelAnimationFrame(nr); clearTimeout(uhr); };
  } catch (e) { weg(); /* Konfetti ist Beiwerk */ }
}
