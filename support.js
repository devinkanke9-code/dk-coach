/* Support (02.01.2027, Devins Wunsch): ein Knopf, der überall in der App da ist. Antippen, kurz schreiben, absenden.
   Der Weg ist derselbe wie bei „Frage an Devin“: eingangSenden() → Google-Skript in Devins Konto → Mail in seinem Gmail. Kein neuer Dienst.
   Auf der Trainer-Seite stehen diese Mails im Bereich „Support“. Dort erkennt sie die erste Zeile „DK Support · S-…“, darum Aufbau von betreff() und brief() nur zusammen ändern.
   Jede Nachricht hat eine Nummer. Sie bleibt beim erneuten Senden gleich: Kam die Mail an und ging nur die Antwort des Skripts verloren, zeigt die Trainer-Seite sie nicht doppelt.
   Der angefangene Text bleibt beim Schließen und Neuladen stehen (sessionStorage, nur dieses Handy) und geht erst nach dem Senden, beim Abmelden und bei „Alles löschen“ weg. */
const ENTWURF = 'dk_support_entwurf', SPERRE = 30000, MAX = 1500, MIN = 5;
const ZEICHEN = '23456789ABCEFGHJLMNPQRSTUVWXYZ';   // ohne 0/O, 1/I und ohne D und K (ohneDkCode in app.js ändert „DK-“)
let O = null, LAEUFT = false, ZULETZT = 0;

const NS = 'http://www.w3.org/2000/svg';
export function zeichen() {   // Rettungsring, gleiche Strichart wie ikon() in app.js
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'dk-ikon sp-ikon');
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  for (const d of ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z', 'M5.7 5.7l3.8 3.8', 'M14.5 14.5l3.8 3.8', 'M18.3 5.7l-3.8 3.8', 'M9.5 14.5l-3.8 3.8']) {
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p);
  }
  return s;
}

/* ---------- Entwurf und Nummer ---------- */
export function neueNummer() {
  const z = new Uint32Array(6); crypto.getRandomValues(z);
  return 'S-' + Array.from(z, (x) => ZEICHEN[x % ZEICHEN.length]).join('');
}
const NUMMER = /^S-[2-9A-Z]{6}$/;
function entwurf() {
  try { const e = JSON.parse(sessionStorage.getItem(ENTWURF) || 'null'); if (e && NUMMER.test(e.nr) && typeof e.text === 'string') return { nr: e.nr, text: e.text.slice(0, MAX) }; } catch (x) { /* ohne Speicher: leer anfangen */ }
  return { nr: neueNummer(), text: '' };
}
function merken(e) { try { if (e.text.trim()) sessionStorage.setItem(ENTWURF, JSON.stringify(e)); else sessionStorage.removeItem(ENTWURF); } catch (x) { /* dann nur solange das Blatt offen ist */ } }
export function vergessen() { try { sessionStorage.removeItem(ENTWURF); } catch (x) { /* nichts */ } }

/* ---------- Was mitgeht: nur grob, damit Devin den Fehler nachstellen kann ---------- */
export function geraet(ua, app, punkte) {
  ua = String(ua || '');
  const ios = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && punkte > 1) ? 'iPad' : '';
  const was = ios || (/Android/.test(ua) ? (/Mobile/.test(ua) ? 'Android-Handy' : 'Android-Tablet') : /Windows/.test(ua) ? 'Windows-PC' : /Macintosh/.test(ua) ? 'Mac' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux-PC' : 'anderes Gerät');
  const os = (/iPhone OS (\d+)/.exec(ua) || /CPU OS (\d+)/.exec(ua) || /Android (\d+)/.exec(ua) || [])[1];
  const wo = /Instagram|FBAN|FBAV/.test(ua) ? 'Instagram/Facebook' : /EdgA?\/|EdgiOS/.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return [was + (os ? ' (' + (ios ? 'iOS ' : 'Android ') + os + ')' : ''), app ? 'als App' : wo].filter(Boolean).join(', ');
}
async function fassung() {   // Name des Offline-Speichers = Fassung der App (sw.js)
  try { const n = (await caches.keys()).find((x) => x.startsWith('dk-coach-')); if (n) return n.slice(9, 60); } catch (e) { /* ohne Offline-Speicher */ }
  return 'Stand ' + String(O.stand || '').slice(0, 10);
}
const einzeilig = (t, n) => String(t || '').replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export const sauber = (t) => String(t || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX);

/* ---------- Betreff und Text der Mail (die Trainer-Seite liest beides) ---------- */
export function betreff(marke, nr, wer) { const w = einzeilig(wer, 120); return 'Frage für ' + marke + ': Support ' + nr + (w ? ' · ' + w : ''); }
export function brief(b) {
  const z = ['DK Support · ' + b.nr + ' · ' + (einzeilig(b.wer, 120) || 'ohne Namen'), b.wann];
  if (b.mail) z.push('Antwort bitte an: ' + b.mail);
  z.push('Gerät: ' + einzeilig(b.geraet, 80), 'Seite: ' + einzeilig(b.seite, 80), 'App: ' + einzeilig(b.app, 60), '', b.text);
  return z.join('\n');
}
async function paket(e, mail) {
  const wer = O.wer();
  return { betreff: O.ohneCode(betreff(O.KONTAKT.marke, e.nr, wer)), text: O.ohneCode(brief({ nr: e.nr, wer, wann: new Date().toLocaleString('de-DE'), mail, geraet: geraet(navigator.userAgent, O.installiert(), navigator.maxTouchPoints), seite: O.seite(), app: await fassung(), text: sauber(e.text) })) };
}
const mailLink = (p) => 'mailto:' + O.KONTAKT.mail + '?subject=' + encodeURIComponent(p.betreff) + '&body=' + encodeURIComponent(p.text.replace(/\n/g, '\r\n'));

/* ---------- Blatt ---------- */
export function oeffnen() {
  if (!O) return;
  if (LAEUFT) { O.toast('Deine Nachricht wird gerade gesendet.'); return; }
  const { h, KN } = O, direkt = !!O.KONTAKT.eingang, e = entwurf();
  const feld = h('textarea', { class: 'eingabe sp-feld', rows: '5', maxlength: String(MAX), 'aria-label': 'Was ist los?', placeholder: 'Zum Beispiel: Mein Plan lädt nicht.' });
  feld.value = e.text;
  const adresse = h('input', { class: 'eingabe', type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', spellcheck: 'false', maxlength: '120', 'aria-label': 'Deine E-Mail-Adresse für die Antwort', placeholder: 'deine E-Mail-Adresse', value: O.mailLesen() });
  const meldung = h('div', { class: 'meldung klein sp-meldung', role: 'alert' }); meldung.hidden = true;
  const senden = h('button', { class: 'knopf haupt', type: 'button', text: 'Absenden' });
  const huelle = h('div', { class: 'sp-blatt' });
  const still = () => { meldung.hidden = true; meldung.textContent = ''; };
  feld.addEventListener('input', () => { e.text = feld.value; merken(e); still(); });
  adresse.addEventListener('input', still);

  async function fehlgeschlagen(mail) {
    const offline = navigator.onLine === false, p = await paket(e, mail);
    if (!huelle.isConnected) { O.toast(offline ? 'Nicht gesendet: kein Internet. Dein Text ist unter „Support“ noch da.' : 'Nicht gesendet. Dein Text ist unter „Support“ noch da.'); return; }
    meldung.replaceChildren(h('b', { text: offline ? 'Du hast gerade kein Internet.' : 'Das hat nicht geklappt.' }),
      h('span', { text: offline ? ' Dein Text bleibt hier stehen. Tippe auf „Absenden“, sobald du wieder Netz hast.' : ' Dein Text ist noch da. Tippe nochmal auf „Absenden“ oder nimm deine Mail-App.' }),
      offline ? '' : h('a', { class: 'sp-mailapp', href: mailLink(p), text: 'Mit Mail-App senden' }));
    meldung.hidden = false;
  }
  function geschafft(mail) {
    if (!huelle.isConnected) { O.toast('Support-Nachricht gesendet. Devin antwortet dir per E-Mail.'); return; }
    const fertig = h('button', { class: 'knopf haupt', type: 'button', text: 'Fertig', onclick: () => O.schliesseBlatt() });
    const titel = h('b', { class: 'sp-da', tabindex: '-1', text: 'Nachricht gesendet' });
    huelle.replaceChildren(h('div', { class: 'sp-fertig', role: 'status' }, h('span', { class: 'sp-haken', 'aria-hidden': 'true', text: '✓' }), titel,
      h('p', { text: 'Devin antwortet dir per E-Mail an ' + mail + '.' }), h('p', { class: 'leise klein', text: 'Nummer ' + e.nr + '. Schau auch im Spam-Ordner nach.' })), fertig);
    try { titel.focus({ preventScroll: true }); } catch (x) { /* nichts */ }
  }
  senden.addEventListener('click', async () => {
    if (senden.dataset.kn || LAEUFT) return;   // Doppeltipp
    e.text = feld.value; merken(e);
    if (sauber(e.text).length < MIN) { KN.schuettel(feld, 'Schreib kurz, was los ist.'); return; }
    const mail = adresse.value.trim().toLowerCase();
    if (mail.length > 120 || !O.MAIL_RE.test(mail)) { KN.schuettel(adresse, mail ? 'Diese E-Mail-Adresse stimmt so nicht.' : 'Trag deine E-Mail-Adresse ein, damit Devin dir antworten kann.'); return; }
    if (Date.now() - ZULETZT < SPERRE) { O.toast('Gerade gesendet. Bitte kurz warten.'); return; }
    still();
    if (!direkt) { const p = await paket(e, mail); location.href = mailLink(p); O.toast('Deine Mail-App ist offen. Tippe dort auf Senden.'); return; }
    LAEUFT = true; feld.readOnly = true; adresse.readOnly = true;
    KN.speichern(senden, async () => {
      try {
        const p = await paket(e, mail), r = await O.senden({ art: 'frage', betreff: p.betreff, text: p.text, mail });
        if (r && r.ok) { ZULETZT = Date.now(); vergessen(); O.mailMerken(mail); return true; }
        return false;
      } catch (x) { return false; } finally { LAEUFT = false; feld.readOnly = false; adresse.readOnly = false; }
    }, { laedt: 'Wird gesendet …', gut: 'Gesendet', mindest: 500, zeigen: 600, danach: () => geschafft(mail), fehler: () => { fehlgeschlagen(mail); } });
  });

  const wer = einzeilig(O.wer(), 120);
  huelle.append(
    h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Was ist los?' }), feld),
    h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Deine E-Mail für die Antwort' }), adresse),
    meldung, senden,
    h('p', { class: 'leise klein sp-klein', text: 'Geht direkt an Devin. Mit dabei: ' + (wer ? 'dein Name, ' : '') + 'dein Gerät, die App-Fassung und die Seite, auf der du gerade bist.' }),
    h('p', { class: 'fr-gefahr klein' }, 'Wenn du in Gefahr bist, ruf sofort 112. ', h('a', { class: 'fr-112', href: 'tel:112', text: '112 anrufen' })));
  O.oeffneBlatt('Support', 'Etwas klappt nicht? Schreib Devin kurz.', huelle);
}

/* ---------- Die Knöpfe ---------- */
export function rund() {   // im Training oben neben „Minimieren“
  return O.h('button', { class: 'tm-rund sp-rund', type: 'button', 'aria-label': 'Support: Problem an Devin melden', onclick: oeffnen }, O.h('i', { class: 'tm-rund-kreis' }, zeichen()), O.h('span', { text: 'Support' }));
}
export function text() {   // Training ohne Figur und Gym-Station
  return O.h('button', { class: 'knopf text klein sp-text', type: 'button', 'aria-label': 'Support: Problem an Devin melden', onclick: oeffnen, text: 'Support' });
}
export function imRaum(raum) {   // Gym: unter dem „?“
  if (!raum || raum.querySelector('.sp-raum')) return;
  const b = O.h('button', { class: 'sp-raum', type: 'button', 'aria-label': 'Support: Problem an Devin melden', onclick: oeffnen }, zeichen());
  const hilfe = raum.querySelector('.raum-hilfe'); if (hilfe) hilfe.after(b); else raum.append(b);
}
export function start(opt) {
  // Blatt über dem Gym: Die Halle hört am Fenster auf Tab, Enter und E. Solange jemand im Support-Blatt ist, bleiben Tasten hier (Esc und der Fokus des Blatts hören am Dokument und gehen weiter)
  ['keydown', 'keyup'].forEach((art) => document.addEventListener(art, (e) => { if (e.target && e.target.closest && e.target.closest('.blatt') && document.querySelector('.sp-blatt')) e.stopPropagation(); }));
  O = opt;
  const platz = document.querySelector('.kopf-innen'); if (!platz || platz.querySelector('.sp-knopf')) return;
  const b = O.h('button', { class: 'sp-knopf', type: 'button', 'aria-label': 'Support: Problem an Devin melden', onclick: oeffnen }, zeichen(), O.h('span', { text: 'Support' }));
  platz.querySelector('.marke').after(b);
}
