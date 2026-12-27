// DK Coach — Startbereich mit dem großen START-Knopf (15.12.2026, Devins Redesign, Abschnitte 5 und 6).
// Zeichnet nur. Was passiert, entscheidet app.js: tun() = laufStarten oder trainingFortsetzen, nichtFit() = der vorhandene Weg „Heute lieber Pause“.
// Reihenfolge wie im Auftrag: Begrüßung, Training, Anzahl der Übungen, Dauer, Warnhinweise als Text, START. Darunter „Zusammen trainieren“ (zusammen).
// Der Knopf ist in jeder Farbwelt weiß mit schwarzer Schrift (Devin 15.12.2026). Aussehen in start-knopf.css. Kein innerHTML: SVG wird Stück für Stück gebaut.
// Vom Tipp bis zum Training: welle() weiter unten.
const NS = 'http://www.w3.org/2000/svg';
function svg(art, werte, ...kinder) {
  const e = document.createElementNS(NS, art);
  for (const k of Object.keys(werte || {})) e.setAttribute(k, String(werte[k]));
  e.append(...kinder); return e;
}
const symbol = (...pfade) => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' }, ...pfade.map((d) => svg('path', { d })));
const SYMBOL = {
  uebungen: () => symbol('M2.5 9.5v5M5.5 7v10M18.5 7v10M21.5 9.5v5M5.5 12h13'),
  zeit: () => symbol('M12 3.5a8.5 8.5 0 1 1 0 17 8.5 8.5 0 0 1 0-17z', 'M12 7.5V12l3 2'),
  saetze: () => symbol('M5 6.5h14M5 12h14M5 17.5h9'),
  achtung: () => symbol('M12 3l7 3v5.5c0 4.4-2.9 7.7-7 9.5-4.1-1.8-7-5.1-7-9.5V6z', 'M12 8v4.5M12 15.6v.1'),
  zwei: () => symbol('M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11zM3.5 19c.3-3.2 2.6-5 5.5-5s5.2 1.8 5.5 5', 'M16 10.6a2.7 2.7 0 1 0-.9-5.2M17 13.9c2 .4 3.3 2 3.5 4.3'),
  haken: () => symbol('M5 12.5l4.6 4.6L19 7.5')
};
// Play: abgerundetes Dreieck, gefüllt. Sitzt optisch in der Mitte (Schwerpunkt, nicht Kasten)
const play = () => svg('svg', { viewBox: '0 0 24 24', class: 'sk-play', 'aria-hidden': 'true', focusable: 'false' }, svg('path', { d: 'M8 5.6v12.8a1.1 1.1 0 0 0 1.7.9l9.7-6.4a1.1 1.1 0 0 0 0-1.8L9.7 4.7A1.1 1.1 0 0 0 8 5.6z' }));

/* Schriftzug außen: ein Kreis im SVG, die Schrift füllt ihn genau (textLength). Gedreht wird der Kasten darum, nur mit transform.
   Eine Runde dauert 36 s. Die Phase kommt aus der Uhr: Zeichnet die App die Seite neu, springt der Schriftzug nicht an den Anfang. */
const RUNDE_S = 36;
let nr = 0;
function ring(text) {
  const id = 'sk-kreis-' + (++nr), r = 93, umfang = 2 * Math.PI * r;
  const t = svg('text', { class: 'sk-ring-text', textLength: (umfang - 1).toFixed(1), lengthAdjust: 'spacing' }, svg('textPath', { href: '#' + id, textLength: (umfang - 1).toFixed(1), lengthAdjust: 'spacing' }, text));
  const bild = svg('svg', { viewBox: '0 0 220 220', 'aria-hidden': 'true', focusable: 'false' },
    svg('defs', null, svg('path', { id, d: 'M110 ' + (110 - r) + 'a' + r + ' ' + r + ' 0 1 1 0 ' + 2 * r + 'a' + r + ' ' + r + ' 0 1 1 0 ' + (-2 * r) })), t);
  const kasten = document.createElement('div'); kasten.className = 'sk-ring'; kasten.setAttribute('aria-hidden', 'true');
  kasten.style.animationDuration = RUNDE_S + 's'; kasten.style.animationDelay = -((Date.now() / 1000) % RUNDE_S).toFixed(2) + 's';
  requestAnimationFrame(() => setTimeout(() => kasten.append(bild), 0));   // gebogener Text ist für den Browser teuer: erst die Seite zeigen, ein Bild später den Schriftzug. Sein Platz steht schon fest, nichts springt
  // Nicht im Bild: anhalten (schont den Akku). Ist die Seite weg, gibt sich der Beobachter selbst frei
  if (window.IntersectionObserver) {
    const io = new IntersectionObserver((l) => { const da = l[l.length - 1].isIntersecting; kasten.classList.toggle('sk-ruht', !da); if (!kasten.isConnected) io.disconnect(); });
    io.observe(kasten);
  }
  return kasten;
}
const ZUSTAND = {
  start: { wort: 'START', ring: 'STARTE JETZT DEIN WORKOUT\u00a0\u00a0•\u00a0\u00a0DEIN ZIEL BEGINNT HIER\u00a0\u00a0•\u00a0\u00a0' },
  weiter: { wort: 'WEITER', ring: 'DEIN WORKOUT LÄUFT\u00a0\u00a0•\u00a0\u00a0MACH EINFACH WEITER\u00a0\u00a0•\u00a0\u00a0' }
};

/* o: { h, kopf, zustand: 'start' | 'weiter' | 'fertig', marke, titel, fakten: [['uebungen', '7 Übungen'], …], ansage, hinweise: [Text, …], tun, nichtFit, fertigText, nochmal } */
export function buehne(o) {
  const h = o.h, z = ZUSTAND[o.zustand];
  const fakten = h('ul', { class: 'sk-fakten' }, o.fakten.filter(Boolean).map(([art, text]) => { const li = h('li'); li.append(SYMBOL[art](), h('span', { text })); return li; }));
  const oben = h('div', { class: 'sk-heute' }, h('p', { class: 'sk-marke', text: o.marke }), h('h2', { id: 'sk-titel', class: 'sk-titel', text: o.titel }), fakten);
  const el = h('section', { class: 'sk-buehne sk-' + o.zustand, 'aria-labelledby': 'sk-titel' }, o.kopf, oben);
  if (o.zustand === 'fertig') {   // heute schon trainiert: kein START, der dasselbe Training ein zweites Mal zählt
    const kreis = h('div', { class: 'sk-knopf sk-kreis-fertig', 'aria-hidden': 'true' }); kreis.append(SYMBOL.haken());
    el.append(h('div', { class: 'sk-platz' }, kreis), h('div', { class: 'sk-fertig-karte' }, h('p', { class: 'sk-fertig-text', role: 'status', text: o.fertigText }),
      h('button', { class: 'knopf text sk-nochmal', type: 'button', onclick: o.nochmal, text: 'Nochmal trainieren' })));
    return el;
  }
  if (o.hinweise && o.hinweise.length) {
    const [erster, ...mehr] = o.hinweise, schild = h('div', { class: 'sk-hinweis', id: 'sk-hinweis' });
    schild.append(SYMBOL.achtung(), h('div', null, h('p', null, h('b', { text: 'Starte nur, wenn du fit bist. ' }), erster), mehr.map((t) => h('p', { text: t }))));
    el.append(h('div', { class: 'sk-warnung' }, schild, h('button', { class: 'sk-nichtfit', type: 'button', 'aria-haspopup': 'dialog', onclick: o.nichtFit, text: 'Ich bin heute nicht fit' })));
  }
  el.append(knopf({ h, zustand: o.zustand, sagt: z.wort + ' Dein Workout: ' + o.ansage, beschreibt: o.hinweise && o.hinweise.length ? 'sk-hinweis' : null, ring: true, tun: o.tun, darf: o.darf, vorladen: o.vorladen }));
  return el;
}

/* Der große runde Knopf allein: „Heute“ (START, WEITER) und Basic-Plan (Übersicht).
   o: { h, zustand: 'start' | 'weiter', sagt: ganzer Satz zum Vorlesen, beschreibt: id, ring: Schriftzug außen, klasse, seite: danach kommt eine Seite, kein Training, tun, darf, vorladen } */
export function knopf(o) {
  const h = o.h, z = ZUSTAND[o.zustand];
  const el = h('button', { class: 'sk-knopf' + (o.klasse ? ' ' + o.klasse : ''), type: 'button', 'data-kn-eigen': '', 'data-ton': 'aus', 'aria-label': o.sagt });
  if (o.beschreibt) el.setAttribute('aria-describedby', o.beschreibt);
  // Drei Ebenen: Mulde und Rand stehen fest, nur die Kappe sinkt ein
  const kappe = h('span', { class: 'sk-kappe' }); kappe.append(play(), h('span', { class: 'sk-wort', text: z.wort }), h('span', { class: 'sk-unter', text: 'Dein Workout' }));
  el.append(h('span', { class: 'sk-mulde' }), h('span', { class: 'sk-rand' }), kappe);
  // Druck: sinkt sofort beim Berühren ein (auch auf dem iPhone, wo :active ohne Berührungs-Empfänger ausbleibt), beim Loslassen kommt er weich zurück.
  // Auch ein ganz kurzer Tipp bleibt 90 ms unten, sonst sieht man das Einsinken nicht
  const platz = h('div', { class: 'sk-platz' }, o.ring ? ring(z.ring) : null, el); let seit = 0;
  const los = () => setTimeout(() => platz.classList.remove('sk-druck'), Math.max(0, 90 - (performance.now() - seit)));
  el.addEventListener('pointerdown', () => { seit = performance.now(); platz.classList.add('sk-druck'); if (o.vorladen) o.vorladen(); });
  ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach((a) => el.addEventListener(a, los));
  el.addEventListener('click', () => {
    if (WELLE) return;   // Doppeltipp startet nur einmal
    if (o.darf && !o.darf()) { o.tun(); return; }   // heute gesperrt (Tages-Check rot oder „erst Zucker messen“): das Blatt dazu, keine Welle
    klopf(); welle(el, o.tun, o.seite);
  });
  return platz;
}

/* ---------- Vom Tipp zum Training ----------
   Vom Knopf aus geht eine runde Welle in der Farbe des Trainings auf, daraus erscheint das Training. Zusammen 420 ms.
   Das Training selbst beginnt sofort: Ein Bild nach dem Tipp (etwa 16 ms) läuft tun(), die Uhr zählt, das Trainingsfenster wird gebaut. Die Welle läuft dabei auf der Grafikeinheit
   (nur transform und opacity) und ruckelt nicht, auch wenn die App gerade rechnet. Nur die schwere 3D-Figur wartet, bis die Welle fertig ist (nachWelle, app.js → trainingsBuehne):
   Ihr Aufbau hält das Handy kurz an, vorher blieb der Tipp dadurch sichtbar ohne Antwort.
   Benutzt von START und WEITER und vom Blatt „Bist du heute fit?“ (schutz.js), also auf jedem Weg ins Training gleich. „Bewegung reduzieren“: nur ruhig überblenden. */
const AUF_MS = 300, DA_AB = 240, DA_MS = 180, WARTEN_MS = 900;   // Welle auf; Training erscheint ab, Dauer; so lange höchstens auf das 3D-Gym warten (es lädt erst)
let WELLE = null, WELLE_VON = null;
export const nachWelle = (tun) => { if (WELLE) WELLE.then(tun); else tun(); };
// Ein kurzer, deutlicher Klopfer, kein Ton. Geht über gefuehl.js (der Schalter „Vibration“ unter Infos gilt). Was das Handy nicht kann, passiert einfach nicht
export function klopf() { try { if (navigator.vibrate) navigator.vibrate(26); } catch (e) { /* kein Klopfen */ } }
const naechstesBild = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)));
function fenster() {   // das Trainingsfenster oder das 3D-Gym, sobald es da ist
  const da = () => document.querySelector('body > .tm, body > .raum');
  if (da()) return Promise.resolve(da());
  return new Promise((ok) => {
    const mo = new MutationObserver(() => { if (da()) fertig(); }), uhr = setTimeout(() => fertig(), WARTEN_MS), fertig = () => { mo.disconnect(); clearTimeout(uhr); ok(da()); };
    mo.observe(document.body, { childList: true });
  });
}
export function welle(von, tun, seite) {   // seite: Es geht zu einer Seite der App weiter (Basic-Plan: Aufwärmen), nicht zu einem Training. Dann gibt die Welle die Seite gleich wieder frei
  if (WELLE) return von === WELLE_VON ? WELLE : WELLE.then(() => welle(von, tun, seite));   // Doppeltipp auf denselben Knopf zählt einmal. Ein anderer Knopf (die neue Seite ist schon da, die Welle noch nicht ganz weg) wird nachgeholt, nicht verschluckt
  if (!von || !von.animate) { tun(); return Promise.resolve(); }   // sehr alte Browser: einfach starten
  const root = document.documentElement, wenig = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const r = von.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, b = innerWidth, hoch = innerHeight;
  const teil = (k) => { const e = document.createElement('div'); e.className = k; e.style.left = x + 'px'; e.style.top = y + 'px'; return e; };
  const ebene = document.createElement('div'); ebene.className = 'sk-welle'; ebene.setAttribute('aria-hidden', 'true');
  const kurve = 'cubic-bezier(.3, .55, .3, 1)', klein = Math.min(r.width, r.height) / 200, gross = Math.hypot(Math.max(x, b - x), Math.max(y, hoch - y)) / 88;   // Scheibe: 200 px groß gemalt, bis 88 px dicht
  let film;
  if (wenig) { ebene.classList.add('sk-ruhig'); film = ebene.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'linear', fill: 'both' }); }
  else {
    const scheibe = teil('sk-scheibe'), licht = teil('sk-licht'), kappe = von.querySelector('.sk-kappe'); ebene.append(scheibe, licht);
    film = scheibe.animate([{ transform: 'scale(' + klein * .8 + ')' }, { transform: 'scale(' + gross + ')' }], { duration: AUF_MS, easing: kurve, fill: 'both' });
    licht.animate([{ transform: 'scale(' + klein + ')', opacity: .95 }, { opacity: .5, offset: .55 }, { transform: 'scale(' + gross * 1.12 + ')', opacity: 0 }], { duration: AUF_MS + 60, easing: kurve, fill: 'both' });
    if (kappe) {   // die weiße Kappe kommt über der Welle noch hoch und löst sich auf
      const k = kappe.cloneNode(true), m = von.offsetWidth; k.classList.add('sk-sprung'); k.style.cssText = 'left:' + r.left + 'px;top:' + r.top + 'px;width:' + m + 'px;height:' + m + 'px;--sk-mass:' + m + 'px';
      ebene.append(k); k.animate([{ transform: 'translateY(4px)', opacity: 1 }, { transform: 'translateY(-5px)', opacity: 1, offset: .5 }, { transform: 'translateY(-8px)', opacity: 0 }], { duration: 230, easing: 'ease-out', fill: 'both' });
    }
  }
  document.body.append(ebene); root.dataset.welle = 'an';
  const t0 = performance.now(), ab = wenig ? 120 : DA_AB;
  WELLE_VON = von;
  WELLE = (async () => {
    await naechstesBild();   // die Welle ist auf dem Weg, jetzt startet das Training
    try { tun(); } finally {
      const f = seite ? null : await fenster();
      if (f && f.matches('.tm')) {
        const rein = f.animate([{ opacity: 0, transform: wenig ? 'none' : 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
          { duration: DA_MS, delay: Math.max(0, ab - (performance.now() - t0)), easing: 'cubic-bezier(.22, .61, .36, 1)', fill: 'both' });
        await Promise.all([rein.finished, film.finished]).catch(() => {}); rein.cancel();
      } else {
        await film.finished.catch(() => {});
        ebene.style.pointerEvents = 'none';   // die neue Seite ist da: ab jetzt sofort tippbar, auch während die Welle noch verblasst
        if (!f) await ebene.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' }).finished.catch(() => {});   // nichts aufgegangen (z. B. jede Übung pausiert): Welle wieder weg
      }
      delete root.dataset.welle; ebene.remove(); WELLE = null; WELLE_VON = null;
    }
  })();
  return WELLE;
}

// „Im Fitnessstudio rumlaufen“ (27.12.2026): eigene Zeile, damit man es nur bewusst auswählt. Kein Training, zählt nicht
export function rumlaufen({ h, tun }) {
  const kreis = h('i', { class: 'sk-rum-bild', 'aria-hidden': 'true' }); kreis.append(symbol('M13.4 5.2a1.7 1.7 0 1 0 0-3.4 1.7 1.7 0 0 0 0 3.4z', 'M8 21.5l2.6-5.4M15.6 21.5l-1.4-4.6-2.9-2.8.9-5.6M7.4 11.9l1.7-2.8 3.1-.6 2.2 2.6 2.9.9'));
  return h('button', { class: 'sk-rum', type: 'button', onclick: tun }, kreis, h('span', { class: 'sk-zu-text' }, h('b', { text: 'Im Fitnessstudio rumlaufen' }), h('small', { text: 'Nur umsehen. Zählt nicht als Training.' })), h('span', { class: 'sk-rum-pfeil', 'aria-hidden': 'true', text: '›' }));
}
// Rundlauf mit Freunden, wenn „Zusammen trainieren“ gerade nicht da steht (Ruhetag, heute schon trainiert): dieselbe schmale Zeile
export function rundlauf({ h, tun }) {
  const kreis = h('i', { class: 'sk-rum-bild', 'aria-hidden': 'true' }); kreis.append(symbol('M4 9h14l-3.5-3.5', 'M20 15H6l3.5 3.5'));
  return h('button', { class: 'sk-rum', type: 'button', onclick: tun }, kreis, h('span', { class: 'sk-zu-text' }, h('b', { text: 'Rundlauf mit Freunden' }), h('small', { text: 'Für 2 oder 3 Leute, mit QR-Code.' })), h('span', { class: 'sk-rum-pfeil', 'aria-hidden': 'true', text: '›' }));
}
/* „Zusammen trainieren“ (15.12.2026, Abschnitt 7): eine schwebende Karte gleich unter START. Zwei Kreise zeigen, worum es geht: Du und dein Partner. Einer trainiert (groß, hell, ▶), der andere hat Pause (klein, ❚❚),
   einmal tauschen sie die Rollen, dann stehen sie still. Die ganze Karte ist ein Knopf: ein Tipp bis zum QR-Code. vorladen() holt partner.js schon beim Berühren.
   Ohne partner_server in kontakt.json ruft app.js das hier gar nicht auf (Aus-Schalter).
   Karte oder flache Zeile entscheidet sich einmal beim ersten Zeichnen (dann ist die Browser-Leiste da) und neu nur nach dem Drehen. So springt START nicht, wenn die Leiste beim Scrollen kommt oder geht.
   Gefragt wird mit matchMedia: innerWidth oder offsetHeight würden mitten im Aufbau eine Berechnung erzwingen, darum wird die Breite erst danach gemerkt. */
let zuFlach = null, zuBreite = 0;
const flach = () => { if (zuFlach === null) zuFlach = window.matchMedia('(max-height: 779px) and (max-width: 899px)').matches; return zuFlach; };
function gedreht() {
  if (zuBreite === window.innerWidth) return;
  zuBreite = window.innerWidth; zuFlach = null; const k = document.querySelector('.sk-zusammen'); if (k) k.classList.toggle('sk-flach', flach());
}
export function zusammen({ h, tun, vorladen }) {
  const kreis = (k, zeichen) => { const e = h('i', { class: 'sk-k sk-k-' + k }); e.append(zeichen); return e; };
  const paar = h('span', { class: 'sk-paar', 'aria-hidden': 'true' }, kreis('du', symbol('M9 6.2v11.6L18.2 12z')), kreis('er', symbol('M8.6 7v10M15.4 7v10')));
  const b = h('button', { class: 'sk-zusammen', type: 'button', onpointerdown: vorladen, onfocus: vorladen, onclick: tun }, paar,
    h('span', { class: 'sk-zu-text' }, h('b', { text: 'Zusammen trainieren' }), h('small', { text: 'Zu zweit oder als Gruppe bis 3. Die anderen scannen deinen Code.' })),
    h('span', { class: 'sk-zu-los' }, 'Dual-System starten'));
  b.classList.toggle('sk-flach', flach());
  if (!zuBreite) { zuBreite = -1; setTimeout(() => { zuBreite = window.innerWidth; window.addEventListener('resize', gedreht); }, 900); }
  return b;
}
