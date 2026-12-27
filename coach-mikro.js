// DK Coach — Sprech-Kreis für „Coach DK fragen“ (Devins Karte 11.12.2026: „Handy-Erkennung“, „Erst zeigen, dann Ja“; Bericht arbeit-coach-ki/mini-ki §13).
// Die eingebaute Spracherkennung des Handys macht aus der gesprochenen Frage Text. Dafür schickt das Handy den Ton kurz an Apple bzw. Google
// (Hinweis im Kreis; den Satz in der Datenschutzerklärung entscheidet Devin). Diese Datei liefert NUR Text an coach-frage.js. Dort nimmt er denselben
// einzigen Weg wie getippter Text (Tippfeld, Tipp-Weg mit allen Sperren und der Notruf-Zeile).
// Kein eigener Zugriff auf das Mikro (keine Tonaufnahme, keine Lautstärke-Messung), kein Netz, kein Speicher, keine Browser-Stimme, kein HTML aus Text.
// Die Welle ist gemalt: Sie zeigt nur den Zustand (hört zu, Coach spricht) und läuft nur dann. Im Ruhezustand und bei „weniger Bewegung“ steht sie still.

export const MIKRO_HINWEIS = 'Dein Handy macht aus deiner Stimme Text. Dafür geht der Ton kurz an Apple bzw. Google. Coach DK speichert nichts.';
const Erkennung = () => (typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)) || null;
export const kannHoeren = () => !!Erkennung();

// Hören: eine Erkennung, nur nach einem Tipp gestartet (iPhone verlangt das). Deutsch, ein Satz (continuous = false), höchstens 10 Sekunden.
// cb = { laut(), zwischen(text), fertig(text), fehler(art) }, art: 'fehlt' | 'nichts' | 'verboten' | 'netz' | 'fehler' | 'taub' (nach dem Stopp keine Antwort).
// Zurück: { stopp() = fertig machen, abbrechen() = verwerfen }. Geht die Seite in den Hintergrund, wird verworfen.
export function hoeren(cb) {
  const E = Erkennung(), leer = { stopp() {}, abbrechen() {} };
  if (!E) { cb.fehler('fehlt'); return leer; }
  let r = null, vorbei = false, text = '', uhr = 0, notUhr = 0;
  try { r = new E(); } catch (e) { cb.fehler('fehlt'); return leer; }
  r.lang = 'de-DE';
  r.continuous = false;
  r.interimResults = true;
  r.maxAlternatives = 1;
  // App weg (Wechsel, Sperre): Zuhören aus, und der Kreis sagt es beim Zurückkommen (sonst hinge er auf „Ich hör zu …“)
  const weg = () => { if (document.hidden && !vorbei) { ende(() => cb.fehler('weg')); try { r.abort(); } catch (e) { /* schon aus */ } } };
  function ende(fn) {
    if (vorbei) return;
    vorbei = true; clearTimeout(uhr); clearTimeout(notUhr);
    document.removeEventListener('visibilitychange', weg);
    r.onresult = r.onerror = r.onend = r.onspeechstart = null;
    if (fn) fn();
  }
  function abbrechen() { if (vorbei) return; ende(null); try { r.abort(); } catch (e) { /* schon aus */ } }
  // Nach dem Stopp kommt am iPhone manchmal weder Ergebnis noch Ende (WebKit-Fehler 321436). Dann nach 3 Sekunden selbst Schluss machen,
  // sonst bleibt der Kreis für immer auf „Ich hör zu …“. Was schon verstanden wurde, geht trotzdem weiter.
  function fertigMachen() {
    if (vorbei || notUhr) return;
    notUhr = setTimeout(() => { ende(() => (text.length >= 2 ? cb.fertig(text) : cb.fehler('taub'))); try { r.abort(); } catch (e) { /* schon aus */ } }, 3000);
    try { r.stop(); } catch (e) { /* die Not-Uhr macht Schluss */ }
  }
  r.onspeechstart = () => { if (!vorbei && cb.laut) cb.laut(); };
  r.onresult = (e) => {
    let t = '';
    for (let i = 0; i < e.results.length; i++) t += (e.results[i][0] && e.results[i][0].transcript) || '';
    text = t.replace(/\s+/g, ' ').trim();
    if (!vorbei && text) cb.zwischen(text);
  };
  r.onerror = (e) => {
    const f = e && e.error;
    const art = f === 'no-speech' ? 'nichts' : (f === 'not-allowed' || f === 'service-not-allowed' || f === 'audio-capture') ? 'verboten' : f === 'network' ? 'netz' : 'fehler';
    ende(() => cb.fehler(art));
  };
  r.onend = () => ende(() => (text.length >= 2 ? cb.fertig(text) : cb.fehler('nichts')));
  document.addEventListener('visibilitychange', weg);
  uhr = setTimeout(fertigMachen, 10000);
  try { r.start(); } catch (e) { ende(() => cb.fehler('fehler')); }
  return { stopp: fertigMachen, abbrechen };
}

// Mikro-Zeichen als SVG-Element (kein HTML-Text)
export function mikroZeichen(klasse) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', klasse || 'cf-mikro-zeichen');
  for (const d of ['M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z', 'M6 11a6 6 0 0 0 12 0', 'M12 17v4', 'M9 21h6']) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', '1.9'); p.setAttribute('stroke-linecap', 'round');
    s.append(p);
  }
  return s;
}

// Der Kreis mit der Welle. h = die h-Funktion der App. Zurück: { el, setze(zustand), anstoss(staerke), weg() }.
// Zustand 'hoert' (ruhige Welle, jedes neue Wort stößt sie an), 'spricht' (Coach DK spricht), 'still' (steht).
export function kreis(h, klein) {
  const groesse = klein ? 96 : 200;
  const c = h('canvas', { class: 'sk-welle', 'aria-hidden': 'true' });
  const el = h('div', { class: 'sk-kreis' + (klein ? ' klein' : ''), 'data-zustand': 'still' }, c, h('span', { class: 'sk-mitte' }, mikroZeichen('sk-zeichen')));
  const ruhig = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let zustand = 'still', stoss = 0, raf = 0, phase = 0, farbe = '';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = groesse * dpr; c.height = groesse * dpr;
  c.style.width = groesse + 'px'; c.style.height = groesse + 'px';
  const g = c.getContext('2d');
  function male() {
    if (!g) return;
    if (!farbe) farbe = (getComputedStyle(el).getPropertyValue('--sk-farbe') || getComputedStyle(el).color || '#35c6d4').trim();
    const w = c.width, m = w / 2, rad = m * 0.92;
    g.clearRect(0, 0, w, w);
    g.save();
    g.beginPath(); g.arc(m, m, rad, 0, Math.PI * 2); g.clip();
    const basis = zustand === 'spricht' ? 0.42 : zustand === 'hoert' ? 0.18 : 0.06;
    const hoehe = Math.min(1, basis + stoss) * rad * 0.55;
    // drei Linien mit leicht anderer Länge und Phase, zur Mitte hin höher (wie eine Sprachwelle)
    [[1, 1.0, 0.9], [0.62, 1.6, 0.55], [0.38, 2.3, 0.35]].forEach(([a, k, alpha], j) => {
      g.beginPath();
      for (let x = 0; x <= w; x += 2 * dpr) {
        const u = (x - m) / rad, huelle = Math.max(0, 1 - u * u);
        const y = m + Math.sin(u * Math.PI * 2.2 * k + phase * (1 + j * 0.35)) * hoehe * a * huelle;
        if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.globalAlpha = alpha; g.strokeStyle = farbe; g.lineWidth = (j === 0 ? 3 : 2) * dpr; g.stroke();
    });
    g.restore();
  }
  function schleife() {
    raf = 0;
    if (!el.isConnected || zustand === 'still') { stoss = 0; male(); return; }
    phase += zustand === 'spricht' ? 0.16 : 0.09;
    stoss *= 0.93;
    male();
    raf = requestAnimationFrame(schleife);
  }
  function setze(z) {
    zustand = z; el.setAttribute('data-zustand', z);
    if (ruhig || z === 'still') { if (raf) cancelAnimationFrame(raf); raf = 0; stoss = 0; male(); return; }
    if (!raf) raf = requestAnimationFrame(schleife);
  }
  male();
  return { el, setze, anstoss(x) { stoss = Math.min(0.6, stoss + (x || 0.3)); if (zustand !== 'still' && !ruhig && !raf) raf = requestAnimationFrame(schleife); }, weg() { setze('still'); } };
}
