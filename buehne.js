// DK Coach — 3D-Bühne mit Drehknöpfen, Foto „So macht's Devin“ und „Coach DK erklärt“.
// Gemeinsam für Kunden-App (app.js) und Trainer-Seite (app/src/index.html lädt es aus 3d/). Aussehen: buehne.css.
// d = Übung wie in daten.js: { n: Name, m: Muskeln, a: 3D-Eintrag, t/f/v: Technik/Fehler/Vorsicht, k: eigene Erklärpunkte, b: Foto }
// lade3d() liefert die 3D-Module zusammen ({ Ansicht, animation, … }).
import { erklaerPunkte, lesezeit, ART_NAME } from './coach.js';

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

// Bühne: dreht per Finger oder Knopf, die Übung läuft dabei weiter. fotoGross(src) zeigt das Foto groß (optional).
// frage() (optional, nur Kunden-App im Training, Devin 11.12.2026): Knopf „Ich hab eine Frage“ in der Erklär-Blase, öffnet „Coach DK fragen“ mit Sprech-Kreis.
export function buehne({ lade3d, fotoGross, frage }) {
  const canvas = h('canvas', { 'aria-label': '3D-Figur, mit dem Finger drehen' });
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
  const passe = () => ansicht && ansicht.groesse();
  const beobachter = window.ResizeObserver ? new ResizeObserver(passe) : null;
  let sicht = null;   // Figur rechnet nur, solange sie im Bild ist (17.11.2026)
  return {
    el,
    async zeige(d, o) {
      if (erk) erk.ende();
      gezeigt = d;
      foto.hidden = !d.b;
      if (d.b) fotoBild.src = d.b;
      el.classList.toggle('ohne', !d.a);
      erklaerKnopf.hidden = !d.a || !erklaerPunkte(d).length;
      if (!d.a) return;
      if (!ansicht) el.classList.add('laedt');
      let M;
      try { M = await lade3d(); } catch (e) {   // 24.11.2026: Figur lädt nicht (offline, Speicher knapp): ehrlicher Hinweis statt „keine 3D-Figur“
        el.classList.remove('laedt'); el.classList.add('ohne', 'fehlt');
        el.dataset.hinweis = (d.n ? d.n + ': ' : '') + 'Die 3D-Figur lädt gerade nicht, zum Beispiel ohne Internet. Training und Eintragen gehen trotzdem.'; return;
      }
      el.classList.remove('fehlt');
      el.classList.remove('laedt');
      if (!el.isConnected || gezeigt !== d) return;
      if (!ansicht) {
        // Licht und Ringe der Bühne in den Farben der Seite (Farbwelt in stil.css)
        const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim() || undefined;
        try { ansicht = new M.Ansicht(canvas, { effekte: true, hell: !/^(obsidian|gold|sport|champagner|wild|klar)$/.test(document.documentElement.dataset.look || ''), farbeA: css('--verlauf-a'), farbeB: css('--verlauf-b') }); } catch (e) {   // Handy ohne 3D (WebGL), 25.12.2026: gleicher Hinweis wie beim Ladefehler
          ansicht = null; erklaerKnopf.hidden = true; el.classList.add('ohne', 'fehlt'); el.dataset.hinweis = (d.n ? d.n + ': ' : '') + 'Die 3D-Figur geht auf diesem Gerät gerade nicht. Training und Eintragen gehen trotzdem.'; return;
        }
        klarerBoden(ansicht);
        ansicht.beiDrehStopp = () => auto.setAttribute('aria-pressed', 'false');
        ansicht.start();
        if (beobachter) beobachter.observe(canvas); else window.addEventListener('resize', passe);
        if (window.IntersectionObserver) { sicht = new IntersectionObserver((l) => { if (ansicht) ansicht.ruhen = !l[l.length - 1].isIntersecting; }); sicht.observe(canvas); }
      }
      el.classList.remove('wechsel'); void el.offsetWidth; el.classList.add('wechsel');
      ansicht.groesse();
      // Ablauf davor (hinlaufen, greifen) nur, wenn eine andere Übung kommt, nicht bei jedem Satz derselben Übung im Training
      ansicht.einleitung = !(o && o.direkt) && zuletzt !== d.n; zuletzt = d.n;
      ansicht.geraete.scheiben = o && o.scheiben ? o.scheiben : null;   // Bestleistung: echte Scheiben auf der Stange
      ansicht.zeige(M.animation(d.a), d.m);
      ansicht.autoDrehen(auto.getAttribute('aria-pressed') === 'true');
      spielStand();
    },
    // Coach DK fragen (07.12.2026): die Figur zeigt eine Antwort (Grün, Rot, Linie, Anhalten; figur.js zeigeAntwort), null = wieder normal. false, wenn es (noch) nicht geht
    zeigeAntwort(z) { if (erk && z) erk.ende(); return !!(ansicht && typeof ansicht.zeigeAntwort === 'function' && (ansicht.zeigeAntwort(z || null), z)); },
    ruhe(an) { if (ansicht && an !== ruht) { ruht = an; if (an) ansicht.stopp(); else ansicht.start(); } },
    weg() { if (erk) erk.ende(); if (ansicht) ansicht.entsorgen(); ansicht = null; if (beobachter) beobachter.disconnect(); if (sicht) sicht.disconnect(); window.removeEventListener('resize', passe); }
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
    try { ton = new Audio(); ton.preload = 'auto'; } catch (e) { ton = null; }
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
  const kiHinweis = sDateien && ton ? h('p', { class: 'eb-ki' }, h('span', { class: 'eb-ki-zeichen', text: 'KI', 'aria-hidden': 'true' }), 'Stimme mit KI aus Devins Stimme erzeugt') : null;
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
    if (n >= punkte.length) return schluss();
    i = n;
    const p = punkte[i];
    ansicht.hinweis(p.teil ? p : null);
    zeigeBlase(ART_NAME[p.art] + ' · ' + (i + 1) + '/' + punkte.length, p.text, p.art);
    if (!pausiert) sprich(i + 1, lesezeit(p.text), () => gehe(i + 1));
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
    if (ton) { try { ton.removeAttribute('src'); ton.load(); } catch (e) { /* schon frei */ } ton = null; }
    ansicht.beiBild = null; ansicht.hinweis(null);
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
let standAnsicht = null;
// Nie mitten im Wischen malen (30.12.2026): erst wenn die Seite 0,6 s ruht
let letztScroll = -1e9;
window.addEventListener('scroll', () => { letztScroll = performance.now(); }, { passive: true });
const scrollRuhe = async (ab = 0) => { while (performance.now() - Math.max(letztScroll, ab) < 600) await new Promise((r) => setTimeout(r, 120)); };
// Farbwelt mit einem Tipp (18.11.2026, antippen.js „dk-look“): Die Vorschaubilder entstehen danach neu in den neuen Farben; vorher half dafür nur Neuladen
window.addEventListener('dk-look', () => { standCache.clear(); if (standAnsicht) { try { standAnsicht.entsorgen(); } catch (e) { /* schon weg */ } if (standAnsicht.canvas) standAnsicht.canvas.remove(); standAnsicht = null; } });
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
  await scrollRuhe(performance.now() + 600); const M = await lade3d(); await scrollRuhe();
  if (!standAnsicht) {
    const c = document.createElement('canvas'); c.width = 192; c.height = 192; c.style.cssText = 'position:fixed;left:-500px;top:0;width:192px;height:192px';
    document.body.append(c);
    standAnsicht = new M.Ansicht(c, { standbild: true, hell: !/^(obsidian|gold|sport|champagner|wild|klar)$/.test(document.documentElement.dataset.look || ''), hintergrund: vorschauGrund(document.documentElement.dataset.look === 'obsidian' ? 0x1b2123 : document.documentElement.dataset.look === 'sport' ? 0x1a1c20 : document.documentElement.dataset.look === 'champagner' ? 0x202124 : document.documentElement.dataset.look === 'gold' ? 0x17171c : document.documentElement.dataset.look === 'klar' ? 0xf5f5f7 : 0xd6ecf8), farbeA: getComputedStyle(document.documentElement).getPropertyValue('--verlauf-a').trim(), farbeB: getComputedStyle(document.documentElement).getPropertyValue('--verlauf-b').trim() });
    klarerBoden(standAnsicht);
  }
  for (const el of ziele) {
    const id = el.dataset.vorschau, d = datenZu(id);
    if (!d || !d.a) continue;
    if (!standCache.has(id)) {
      const a = M.animation(d.a);
      if (!a) continue;
      while (document.documentElement.dataset.welle) await new Promise((r) => setTimeout(r, 120));   // B1: nicht mitten in die Welle vom START-Knopf
      await scrollRuhe();
      if (!standAnsicht) return;
      const ansicht = standAnsicht, weg = () => ansicht !== standAnsicht;   // Farbwelt gewechselt: die Bühne ist dann neu
      ansicht.zeige(a, d.m);
      if (M.sanftUebersetzen) { await M.sanftUebersetzen(ansicht.renderer, ansicht.szene, ansicht.kamera, ansicht.szene, { abbruch: weg }); if (weg()) return; }   // Reparatur 09.12.2026
      ansicht.standbild(0.55);
      if (M.grafikFertig) { await M.grafikFertig(ansicht.renderer, weg); if (weg()) return; }   // Reparatur 09.12.2026: fertig zeichnen lassen, dann wartet das Lesen nicht mehr
      standCache.set(id, ansicht.canvas.toDataURL('image/jpeg', 0.82));
      await new Promise((r) => setTimeout(r, 0));
    }
    if (!el.isConnected) continue;
    el.textContent = ''; el.append(h('img', { src: standCache.get(id), alt: '' }));
  }
}
