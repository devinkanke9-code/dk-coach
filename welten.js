/* DK Coach: die Startseite als Reihe von Welten (02.01.2027, Devin: „direkt auf die andere Seite mit einem schönen Übergang, du kannst nicht so halb stoppen“,
   „du bleibst dann eine Sekunde“, „als ob du eine andere Welt im Videospiel erreichst“, „mindestens auf ein iPhone 12“).
   Ein Wisch, ein Mausrad-Dreh oder eine Taste = genau ein Übergang. Danach steht die Welt HALT ms, dann geht es weiter.

   Aufbau (app.js, startseite()): .wt > .wt-buehne > .wt-szene > .wt-innen. Jede Szene füllt den Bildschirm, zu sehen ist immer nur eine.
   data-tor an der Szene sagt, wie man sie betritt: klinge (schräger Schnitt, kommt von unten hoch), kreis oder tuer (Öffnung an der Stelle data-ort="x y" in Prozent).
   Die Seite selbst bleibt so hoch wie alle Welten zusammen und steht immer auf einem Vielfachen der Bildschirmhöhe: Coach DK am Rand, Neuladen und Zurück arbeiten damit weiter.
   Ohne Platz (Handy quer) und bei „Bewegung reduzieren“ stehen die Welten normal untereinander (Klasse an fehlt). Stil: welten.css.
   Bewegt werden nur transform, opacity und clip-path, alles über die Web-Animations-Schnittstelle. */
(function () {
  'use strict';
  const HALT = 1000, WEG = 26, SCHRAEG = 10, SCHRAEG_BREIT = 6;   // ms Halt nach der Ankunft, px bis ein Wisch zählt, Grad der Klinge auf Handy und PC
  const DAUER = { klinge: 820, kreis: 900, tuer: 1150 }, KURVE = 'cubic-bezier(.72,0,.16,1)';
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)'), flach = matchMedia('(max-height: 479px)');
  let W = null;   // { el, buehne, szenen, nr, zu: gesperrt bis, laeuft, hoehe }

  const jetzt = () => performance.now();
  const klemme = (v, a, b) => Math.max(a, Math.min(b, v));
  const lebt = () => !!(W && W.el.isConnected && W.an);
  const frei = () => lebt() && !W.laeuft && jetzt() >= W.zu;
  const tippt = () => { const a = document.activeElement; return !!(a && a.matches('input, textarea, select') && W.el.contains(a)); };
  const verdeckt = () => !!document.querySelector('dialog[open], .raum, .tm, .blatt.offen, .gp-fenster, .mn-offen');

  // ---------- Übergang ----------
  const spiel = (el, bilder, o) => { if (!el || !el.animate) return null; const a = el.animate(bilder, { fill: 'both', easing: KURVE, ...o }); W.spiele.push(a); return a; };
  function klinge(neu, alt, vor, dauer) {
    // Runter: Die neue Welt kommt von unten hoch. Zurück: von oben runter (Devin, 02.01.2027: „von unten nach oben, nicht von rechts nach links“).
    // Der Rahmen fährt schräg herein, sein Inhalt gleichzeitig genau dagegen: Das Bild steht still, nur die Kante wandert
    const b = W.buehne.offsetWidth, h = W.hoehe, s = (b < 900 ? SCHRAEG : SCHRAEG_BREIT) * (vor ? -1 : 1), k = b * Math.tan(Math.abs(s) * Math.PI / 180) / 2, weg = (h + 2 * k) * (vor ? 1 : -1);
    neu.style.setProperty('--k', k + 'px'); neu.classList.add('klinge');
    spiel(neu, [{ transform: 'translate3d(0,' + weg + 'px,0) skewY(' + s + 'deg)' }, { transform: 'translate3d(0,0,0) skewY(' + s + 'deg)' }], { duration: dauer });
    spiel(neu.firstElementChild, [{ transform: 'skewY(' + -s + 'deg) translate3d(0,' + -weg + 'px,0)' }, { transform: 'skewY(' + -s + 'deg) translate3d(0,0,0)' }], { duration: dauer });
    spiel(alt.firstElementChild, [{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(0,' + -weg * 0.16 + 'px,0)' }], { duration: dauer });
    W.streifen.forEach((x, i) => {   // der rote Streifen deckt die Kante zu, der helle läuft voraus
      const dick = x.offsetHeight, von = vor ? h + k : -k - dick, bis = vor ? -k - dick : h + k;
      x.style.visibility = 'visible';
      spiel(x, [{ transform: 'translate3d(0,' + von + 'px,0) skewY(' + s + 'deg)' }, { transform: 'translate3d(0,' + bis + 'px,0) skewY(' + s + 'deg)' }], { duration: dauer - 15 - i * 60 });
    });
  }
  function oeffnung(neu, alt, vor, dauer, tor) {
    // Vorwärts geht die Öffnung in der alten Welt auf und man fliegt hindurch. Rückwärts schließt sie sich wieder an derselben Stelle
    const quelle = (vor ? neu : alt).dataset.ort || '50 50', [x, y] = quelle.split(' ').map(Number), b = W.buehne.offsetWidth, h = W.hoehe;
    const weit = Math.hypot(Math.max(x, 100 - x) / 100 * b, Math.max(y, 100 - y) / 100 * h) + 2;
    const klein = tor === 'kreis' ? 'circle(0px at ' + x + '% ' + y + '%)' : 'inset(' + (y - 2) + '% ' + (100 - x) + '% ' + (100 - y - 2) + '% ' + x + '% round 6px)';
    const gross = tor === 'kreis' ? 'circle(' + weit + 'px at ' + x + '% ' + y + '%)' : 'inset(0% 0% 0% 0% round 0px)';
    const oben = vor ? neu : alt, unten = vor ? alt : neu, art = vor ? [klein, gross] : [gross, klein];
    oben.style.zIndex = 3; unten.style.zIndex = 1;
    spiel(oben, [{ clipPath: art[0] }, { clipPath: art[1] }], { duration: dauer });
    if (tor === 'kreis') {   // roter Rand wie bei einem Portal
      const rand = 'circle(' + (weit + 70) + 'px at ' + x + '% ' + y + '%)'; W.ring.style.visibility = 'visible';
      spiel(W.ring, [{ clipPath: vor ? klein : rand }, { clipPath: vor ? rand : klein }], { duration: dauer });
    }
    const nah = tor === 'tuer' ? 2.6 : 1.25, i = unten.firstElementChild; i.style.transformOrigin = x + '% ' + y + '%';
    spiel(i, vor ? [{ transform: 'scale(1)' }, { transform: 'scale(' + nah + ')' }] : [{ transform: 'scale(' + nah + ')' }, { transform: 'scale(1)' }], { duration: dauer });
  }
  function gehe(nr, sofort, ohneStelle) {
    if (!lebt()) return false;
    nr = klemme(nr, 0, W.szenen.length - 1);
    if (nr === W.nr) { stelle(); return true; }
    if (W.laeuft) fertig();
    const alt = W.szenen[W.nr], neu = W.szenen[nr], vor = nr > W.nr, tor = (vor ? neu : alt).dataset.tor || 'klinge', weitWeg = Math.abs(nr - W.nr) > 1, art = weitWeg ? 'klinge' : tor;
    W.alt = alt; W.nr = nr; W.laeuft = true; W.spiele = [];
    const aktiv = document.activeElement; if (aktiv && alt.contains(aktiv)) aktiv.blur();
    neu.classList.add('da'); neu.scrollTop = 0; neu.firstElementChild.scrollTop = 0; alt.style.zIndex = 1; neu.style.zIndex = 3;
    W.wann = art !== 'klinge' ? '.3s' : vor ? '.5s' : '.15s';   // der Name oben wechselt die Farbe, wenn die Kante dort ankommt
    if (!ohneStelle) stelle(); farbe(neu); alt.dispatchEvent(new CustomEvent('welt-weg')); neu.dispatchEvent(new CustomEvent('welt-da'));
    if (sofort || !neu.animate) { fertig(); return true; }
    const dauer = DAUER[art];
    if (art === 'klinge') klinge(neu, alt, vor, dauer); else oeffnung(neu, alt, vor, dauer, art);
    // Ankommen: Das Bild setzt sich, Figuren und Handys kommen in Fahrtrichtung nach
    for (const b of neu.querySelectorAll('.wt-bild')) spiel(b, [{ transform: 'scale(' + (art === 'klinge' ? 1.14 : 1.3) + ')' }, { transform: 'scale(1)' }], { duration: dauer + 700, easing: 'cubic-bezier(.16,.8,.24,1)' });
    neu.querySelectorAll('.wt-kommt').forEach((f, i) => spiel(f, [{ translate: '0 ' + (vor ? 30 : -30) + 'vh' }, { translate: '0 0' }], { duration: dauer + 260 + i * 90, easing: 'cubic-bezier(.2,.75,.2,1)' }));
    W.uhr = setTimeout(() => { fertig(); nachziehen(); }, dauer + 20);
    return true;
  }
  function fertig() {
    if (!W || !W.laeuft) return;
    clearTimeout(W.uhr); W.laeuft = false; W.zu = jetzt() + HALT; W.wunsch = 0;
    // Was noch ausläuft (Bild setzt sich), darf ausklingen. Alles, was die Flächen hält, kommt sofort weg
    for (const a of W.spiele) { const z = a.effect && a.effect.target; if (z && z.matches('.wt-bild, .wt-kommt') && a.playState === 'running') { a.onfinish = () => a.cancel(); continue; } a.cancel(); }
    W.spiele = []; [...W.streifen, W.ring].forEach((x) => { x.style.visibility = ''; });
    W.szenen.forEach((s, i) => { s.style.zIndex = ''; s.classList.remove('klinge'); s.firstElementChild.style.transformOrigin = ''; s.classList.toggle('da', i === W.nr); s.classList.toggle('nah', Math.abs(i - W.nr) === 1); });
    W.alt = null; ansagen(); vorladen(); hochPruefen(); clearTimeout(W.mass); W.mass = setTimeout(() => { if (lebt() && !W.laeuft) hochPruefen(); }, 450);   // noch einmal, wenn die Figuren stehen
    clearTimeout(W.nach); W.nach = setTimeout(() => { if (lebt() && W.wunsch && !W.laeuft) { const w = W.wunsch; W.wunsch = 0; gehe(W.nr + w); } }, HALT + 10);
  }
  // Ein Wunsch während des Halts geht nicht verloren: Er kommt dran, sobald die Sekunde um ist
  const schritt = (r) => { if (frei()) gehe(W.nr + r); else if (lebt() && !W.laeuft) W.wunsch = r; };
  function stelle() { if (!lebt()) return; const y = W.nr * W.hoehe; if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: 'instant' }); }
  // Coach DK wurde während eines Übergangs weitergezogen oder gerade losgelassen: Welt und Scrollstelle wieder zusammenbringen
  function nachziehen() {
    if (!lebt() || W.laeuft || tippt()) return;
    const n = klemme(Math.round(window.scrollY / W.hoehe), 0, W.szenen.length - 1), zieht = !!document.querySelector('.lotse.zieht');
    if (n !== W.nr) gehe(n, false, zieht); else if (!zieht) stelle();
  }
  function farbe(s) { document.body.style.setProperty('--wt-wann', W.wann || '.3s'); document.body.dataset.welt = s.dataset.farbe || 'dunkel'; W.el.dataset.nr = W.nr; W.el.classList.toggle('mit-los', !s.matches('.sn-held, .sn-preis, .sn-schluss, .sn-login')); }
  function ansagen() { W.knoepfe.forEach((k, i) => { if (i === W.nr) k.setAttribute('aria-current', 'true'); else k.removeAttribute('aria-current'); }); }
  // Die Bilder der nächsten Welten liegen schon ausgepackt bereit, bevor man sie betritt
  function vorladen() {
    for (const i of [W.nr + 1, W.nr + 2, W.nr - 1]) { const s = W.szenen[i]; if (!s) continue; s.dispatchEvent(new CustomEvent('welt-nah')); s.querySelectorAll('img').forEach((b) => { b.loading = 'eager'; if (b.decode) b.decode().catch(() => {}); }); }
  }
  // Passt eine Welt nicht ganz auf den Bildschirm (große Schrift, sehr kleines Handy), rollt sie innen. Erst am Ende geht es weiter
  // Passt die Welt in den Bildschirm? Solange Figuren noch von unten nachkommen, zählt das nicht
  function hochPruefen() { const i = W.szenen[W.nr].firstElementChild; if ([...i.querySelectorAll('.wt-kommt')].some((f) => f.getAnimations().length)) return; i.classList.toggle('hoch', i.scrollHeight > i.clientHeight + 3); }
  const rollt = (r) => { const i = W.szenen[W.nr].firstElementChild; return i.classList.contains('hoch') && (r > 0 ? i.scrollTop + i.clientHeight < i.scrollHeight - 2 : i.scrollTop > 1); };

  // ---------- Eingaben ----------
  let g = null;
  addEventListener('touchstart', (e) => {
    g = null; if (!lebt() || verdeckt() || e.touches.length > 1 || !W.el.contains(e.target) || e.target.closest('input, textarea, select')) return;
    g = { x: e.touches[0].clientX, y: e.touches[0].clientY, art: '', t: e.target };
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    if (!g || !lebt()) return;
    if (e.touches.length > 1) { g = null; return; }
    const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y, r = dy < 0 ? 1 : -1;
    if (g.art === 'innen') return;
    if (!g.art && Math.abs(dy) > 4 && Math.abs(dy) > Math.abs(dx) && !W.laeuft && rollt(r)) { g.art = 'innen'; return; }
    if (e.cancelable) e.preventDefault();
    if (!g.art && Math.abs(dy) >= WEG && Math.abs(dy) > Math.abs(dx) * 1.2) { g.art = 'weg'; schritt(r); }
  }, { passive: false });
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, () => { g = null; }, { passive: true });

  // Mausrad und Trackpad: Der Nachlauf eines Trackpads ist kein neuer Dreh. Neu ist erst, was nach einer Pause kommt oder deutlich stärker wird
  let rad = { t: 0, mittel: 0, summe: 0, r: 0, aus: false };
  addEventListener('wheel', (e) => {
    if (!lebt() || e.ctrlKey || verdeckt() || !(W.el.contains(e.target) || e.target === document.body || e.target === document.documentElement)) return;
    const d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY, r = d > 0 ? 1 : -1, t = jetzt(), stark = Math.abs(d);
    if (!stark) return;
    if (!W.laeuft && rollt(r) && !rad.aus) return;
    e.preventDefault();
    const neu = t - rad.t > 140 || r !== rad.r || (stark > 24 && stark > rad.mittel * 1.8);
    rad.t = t; rad.mittel = rad.mittel * 0.7 + stark * 0.3;
    if (neu) { rad.summe = 0; rad.r = r; rad.aus = false; rad.mittel = stark; }
    if (rad.aus) return;
    rad.summe += stark; if (rad.summe < 12) return;
    if (W.laeuft) { rad.aus = true; return; }
    rad.aus = true; schritt(r);
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if (!lebt() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || verdeckt()) return;
    const z = e.target, aufKnopf = z && z.matches && z.matches('button, a, summary, input, textarea, select, [tabindex="0"]');
    if (z && z.matches && z.matches('input, textarea, select')) return;
    const r = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': aufKnopf ? 0 : e.shiftKey ? -1 : 1 }[e.key];
    if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); if (frei()) gehe(e.key === 'Home' ? 0 : W.szenen.length - 1); return; }
    if (!r) return;
    if (/^Arrow/.test(e.key) && rollt(r)) { W.szenen[W.nr].firstElementChild.scrollBy(0, r * 60); e.preventDefault(); return; }
    e.preventDefault(); if (!e.repeat) schritt(r);
  });

  // Die Seite wurde anders bewegt: Coach DK gezogen, Statusleiste angetippt, Scrollbalken. Dann zur nächstliegenden Welt
  let ruhe = 0;
  for (const a of ['pointerup', 'pointercancel']) addEventListener(a, () => setTimeout(nachziehen, 60));
  addEventListener('scroll', () => {
    if (!lebt() || tippt()) return;
    clearTimeout(ruhe); const n = Math.round(window.scrollY / W.hoehe);
    // Coach DK wird gezogen: Die Stelle gehört dem Finger. Gleich nach dem Laden stellt der Browser die alte Stelle her: ohne Übergang
    if (n !== W.nr && !W.laeuft) gehe(n, jetzt() - W.seit < 1500, !!document.querySelector('.lotse.zieht'));
    ruhe = setTimeout(() => { if (lebt() && !tippt() && !W.laeuft) { const m = klemme(Math.round(window.scrollY / W.hoehe), 0, W.szenen.length - 1); if (m !== W.nr) gehe(m); else if (!document.querySelector('.lotse.zieht')) stelle(); } }, 220);
  }, { passive: true });
  // ---------- An und aus ----------
  function masse() {
    if (!W || !W.el.isConnected) return;
    const an = !ruhig.matches && !flach.matches && !!W.buehne.animate;
    if (an && tippt() && W.an) return;   // Tastatur offen: nichts verschieben
    W.hoehe = window.innerHeight; W.el.style.setProperty('--h', W.hoehe + 'px'); W.el.style.setProperty('--n', W.szenen.length);
    if (an !== W.an) {
      if (W.laeuft) fertig();
      W.an = an; W.el.classList.toggle('an', an); document.documentElement.classList.toggle('welten', an);
      if (!an) { delete document.body.dataset.welt; W.szenen.forEach((s) => s.dispatchEvent(new CustomEvent('welt-frei'))); return; }
    }
    if (!an) return;
    W.szenen.forEach((s, i) => { s.classList.toggle('da', i === W.nr || s === W.alt); s.classList.toggle('nah', Math.abs(i - W.nr) === 1); });
    stelle(); farbe(W.szenen[W.nr]); hochPruefen();
  }
  addEventListener('resize', masse); ruhig.addEventListener('change', masse); flach.addEventListener('change', masse);
  addEventListener('focusin', () => { if (lebt() && !tippt()) stelle(); });
  addEventListener('focusout', () => setTimeout(() => { if (lebt() && !tippt()) { masse(); stelle(); } }, 120));

  // app.js ruft das auf, sobald die Startseite im Dokument steht
  function los(el) {
    if (W) { clearTimeout(W.uhr); clearTimeout(W.nach); clearTimeout(W.mass); }
    if (!el) { W = null; document.documentElement.classList.remove('welten'); delete document.body.dataset.welt; return; }
    const buehne = el.querySelector('.wt-buehne'), szenen = [...buehne.querySelectorAll(':scope > .wt-szene')];
    W = { el, buehne, szenen, nr: 0, zu: 0, laeuft: false, hoehe: innerHeight, an: false, spiele: [], streifen: [...buehne.querySelectorAll('.wt-streif')], ring: buehne.querySelector('.wt-ring'), knoepfe: [...el.querySelectorAll('.wt-wege button')], wunsch: 0, alt: null, seit: jetzt() };
    W.nr = ruhig.matches || flach.matches ? 0 : klemme(Math.round(window.scrollY / innerHeight), 0, szenen.length - 1);
    masse(); if (!W.an) return;
    ansagen(); W.szenen[W.nr].dispatchEvent(new CustomEvent('welt-da'));
    // Erst das Titelbild, dann im Leerlauf die nächsten Welten
    const spaeter = window.requestIdleCallback || ((f) => setTimeout(f, 600)), dies = W;
    if (document.readyState === 'complete') spaeter(() => { if (W === dies) vorladen(); }); else addEventListener('load', () => spaeter(() => { if (W === dies) vorladen(); }), { once: true });
  }
  window.DKWelten = {
    los, an: lebt, nr: () => (lebt() ? W.nr : -1), szene: () => (lebt() ? W.szenen[W.nr] : null), HALT,
    // Zu einer Stelle der Startseite: wahr, wenn die Welten das übernommen haben
    zu(ziel, sofort) {
      if (!lebt()) return false;
      const n = typeof ziel === 'number' ? ziel : W.szenen.findIndex((s) => s === ziel || s.contains(ziel)); if (n < 0) return false;
      gehe(n, sofort);
      const i = W.szenen[n].firstElementChild;   // rollt die Welt innen, steht das Ziel danach im Bild
      if (ziel.getBoundingClientRect && ziel !== W.szenen[n] && i.scrollHeight > i.clientHeight + 3) { const r = ziel.getBoundingClientRect(), k = i.getBoundingClientRect(); i.scrollTop += r.top - k.top - (i.clientHeight - Math.min(r.height, i.clientHeight)) / 2; }
      return true;
    }
  };
  // Menü, Chat und Links springen mit scrollIntoView zu einer Stelle. Liegt sie in einer Welt, geht es stattdessen mit einem Übergang dorthin.
  // Hier an einer Stelle, damit app.js, lotse-chat.js und basic-plan.js so bleiben, wie sie sind. Alle anderen Elemente verhalten sich wie immer
  const echt = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (...o) { if (lebt() && W.el.contains(this) && window.DKWelten.zu(this)) return undefined; return echt.apply(this, o); };
})();
