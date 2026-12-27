// Training zu zweit: die Verbindung zum Partner-Server (15.12.2026). Läuft auf beiden Handys, kennt weder die Seite noch das Training des Kunden.
// Der Server entscheidet, dieses Modul schickt nur Tipps hin und bringt den ganzen Stand zurück. Es schreibt NIE in LAUF oder in die Statistik.
//
// Benutzung:
//   const v = partnerVerbindung({ server: 'wss://…', ablage: localStorage, melde: (zustand) => zeichnen(zustand) });
//   await v.anlegen({ plan: sitzungsPlan(uebungen), modus, name });   Gastgeber → v.link('https://…/partner/') für den QR-Code
//   await v.mitmachen({ ...einladungLesen(location.hash), name });      Gast, erst nach dem Tipp auf „Verstanden, mitmachen“
//   v.fortsetzen();                                                     nach Neuladen der Seite: true, wenn es etwas fortzusetzen gibt
//   v.tat('satz_fertig');                                               false = gerade nicht möglich (ein anderer Tipp ist noch unterwegs)
//   v.zustand() → { rolle, verbindung, versuche, sicht, name, unterwegs, ende, hier, genau }
//   Gruppen-Rundlauf (27.12.2026, gruppe.js): v.anlegen({ gruppe: true, name }); zustand().namen = { a, b, c }. Die eigene Rolle (a, b, c) steht dann in sicht.rolle
//       verbindung: 'verbindet' (allererste Verbindung) | 'da' | 'weg' (sucht neu) | 'offline' (Handy ohne Netz) | 'zu'
//
// Geheimes: Schlüssel und Einladung erzeugt das Handy selbst. Der Server bekommt beim Anlegen nur Prüfsummen. Nichts Geheimes steht in der Server-Adresse.
// Der Gast-Schlüssel liegt in sessionStorage (weg mit dem Tab), der des Gastgebers in localStorage, damit er nach einem App-Neustart weitermachen kann.

const ZEIT = { ping: 20000, pong: 6000, uhr: 30000, nochmal: 4000, wieder: [300, 1000, 2000, 4000, 8000, 10000], auf: 8000, alt: 180 * 60000 };
const GEHEIM = /^[A-Za-z0-9_-]{22}$/;

const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const geheim = () => b64(crypto.getRandomValues(new Uint8Array(16)));   // 128 Bit Zufall
const pruefsumme = async (text) => b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('dk-partner|' + text))));

/* Der Link zum QR-Code: …/partner/#e=<Sitzung>.<Einladung>. Alles hinter # schickt ein Browser nie an einen Server,
   also steht die Einladung in keinem Protokoll und keine Link-Vorschau kann sie verbrauchen. */
export function einladungLesen(hash) { const m = /^#e=([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{22})$/.exec(hash || ''); return m ? { sid: m[1], token: m[2] } : null; }
export const einladungsLink = (seite, sid, token) => seite + '#e=' + sid + '.' + token;
export const namePutzen = (n) => String(n || '').replace(/[^\p{L}\p{M}' .-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 20);

export function partnerVerbindung({ server, ablage = null, schluesselName = 'dk-partner', melde = () => {}, WS = globalThis.WebSocket, dok = globalThis.document, fenster = globalThis.window }) {
  let S = null;            // { sid, rolle, schluessel, token, angelegt, plan, modus, name, da }  – alles, was dieses Handy über die Sitzung weiß
  let ws = null, lauf = 0, seit = 0, versuche = 0, jeDa = false, verbunden = false, ende = null, sicht = null, partnerName = '', namen = null;
  let offen = null;        // der eine Tipp, den der Server noch nicht bestätigt hat: { nr, tat, schritt, …, wann, gesendet }
  let uhrPing = 0, uhrPong = 0, uhrWieder = 0, uhrUhr = 0, uhrNochmal = 0, uhrAuf = 0;

  /* ---------- Uhr-Abgleich ----------
     versatz = Server-Zeit minus Handy-Uhr. Gemessen wird mit kurzen Nachrichten hin und zurück, es gilt die schnellste (kleinster möglicher Fehler = halbe Laufzeit).
     Springt die Handy-Uhr (Zeitumstellung, Aufwachen), merkt das der Vergleich mit performance.now(), dann wird neu gemessen. */
  let versatz = null, proben = [], abstand = 0, guete = null;
  const tick = () => (globalThis.performance ? performance.now() : Date.now()), lage = () => Date.now() - tick();
  const serverJetzt = () => Date.now() + (versatz == null ? 0 : versatz);
  function probe(c, s) {
    const jetzt = Date.now(), rtt = jetzt - c; if (rtt < 0 || rtt > 10000) return;
    if (Math.abs(lage() - abstand) > 250) { proben = []; abstand = lage(); }
    proben.push({ v: s - (c + rtt / 2), rtt, t: jetzt }); proben = proben.filter((p) => jetzt - p.t < 300000).slice(-12);
    const best = proben.reduce((a, b) => (b.rtt < a.rtt ? b : a)); versatz = best.v; guete = best.rtt / 2;
  }
  const messen = (n) => { proben = []; abstand = lage(); const meins = lauf; for (let i = 0; i < n; i++) setTimeout(() => { if (meins === lauf && verbunden) sende({ t: 'uhr', c: Date.now() }); }, i * 120); };   // nie vor der Anmeldung einer neuen Leitung

  /* ---------- Merken und vergessen ---------- */
  const merken = () => { try { if (ablage && S) ablage.setItem(schluesselName, JSON.stringify({ ...S, wann: Date.now(), offen })); } catch (e) { /* voll oder gesperrt: dann eben ohne Wiederverbinden nach dem Neuladen */ } };
  const vergessen = () => { try { if (ablage) ablage.removeItem(schluesselName); } catch (e) { /* egal */ } };
  const gemerkt = () => { try { const o = JSON.parse(ablage.getItem(schluesselName)); return o && GEHEIM.test(o.sid) && GEHEIM.test(o.schluessel) && Date.now() - o.wann < ZEIT.alt ? o : null; } catch (e) { return null; } };

  const zustand = () => ({ rolle: S && S.rolle, verbindung: !S || ende ? 'zu' : verbunden ? 'da' : fenster && fenster.navigator && fenster.navigator.onLine === false ? 'offline' : jeDa ? 'weg' : 'verbindet',
    versuche, sicht, name: partnerName, namen, unterwegs: offen ? { tat: offen.tat, wann: offen.wann } : null, ende, hier: Date.now(), genau: guete });
  const sag = () => { try { melde(zustand()); } catch (e) { console.error(e); } };
  const vorbei = () => !!sicht && (sicht.phase === 'fertig' || sicht.phase === 'beendet');
  const sende = (o) => { if (ws && ws.readyState === 1) { try { ws.send(typeof o === 'string' ? o : JSON.stringify(o)); return true; } catch (e) { /* gleich weg */ } } return false; };

  /* ---------- Verbinden ---------- */
  function verbinde() {
    if (!S || ende) return;
    const meins = ++lauf; clearTimeout(uhrWieder); schliesse();
    let w; try { w = new WS(server + '/ws/' + S.sid + (S.rolle === 'a' && !S.angelegt ? '?neu=1' : '')); } catch (e) { spaeter(); return; }
    ws = w; seit = Date.now(); uhrAuf = setTimeout(() => { if (meins === lauf && !verbunden) { schliesse(); spaeter(); } }, ZEIT.auf);
    w.onopen = async () => { const h = await hallo(); if (meins === lauf) sende(h); };
    w.onmessage = (e) => { if (meins === lauf) post(e.data); };
    w.onclose = (e) => { if (meins !== lauf) return; ws = null; if (e.code >= 4000 && e.code < 4020 && e.reason) abschied(e.reason); else spaeter(); };   // der Grund steht auch im Abschied, falls die Nachricht davor verloren ging
    w.onerror = () => {};   // danach kommt immer onclose
    sag();
  }
  async function hallo() {
    const name = S.name ? { name: S.name } : {};
    if (S.rolle === 'a' && !S.angelegt && S.gruppe) return { t: 'neu', g: 1, ich: await pruefsumme(S.schluessel), einladung: await pruefsumme(S.token), ...name };
    if (S.rolle === 'a' && !S.angelegt) return { t: 'neu', ich: await pruefsumme(S.schluessel), einladung: await pruefsumme(S.token), plan: S.plan, ...(S.modus ? { modus: S.modus } : {}), ...name };
    if (S.rolle === 'b' && !S.da) return { t: 'hallo', einladung: S.token, ich: await pruefsumme(S.schluessel), hinweis: true, ...name };
    return { t: 'hallo', schluessel: S.schluessel, ...name };
  }
  function schliesse() { clearTimeout(uhrAuf); clearInterval(uhrPing); clearTimeout(uhrPong); clearInterval(uhrUhr); clearTimeout(uhrNochmal); verbunden = false; const w = ws; ws = null; if (w) { w.onopen = w.onmessage = w.onclose = null; try { w.close(); } catch (e) { /* schon zu */ } } }
  function spaeter() {
    if (!S || ende) return;
    if (vorbei()) { fertig('zu_ende'); return; }   // Training ist vorbei, der Abschluss steht schon da
    schliesse(); lauf++; clearTimeout(uhrWieder);
    const p = ZEIT.wieder[Math.min(versuche, ZEIT.wieder.length - 1)]; versuche++;
    uhrWieder = setTimeout(verbinde, p * (0.7 + Math.random() * 0.6)); sag();
  }
  // Sofort neu versuchen: Netz wieder da, App wieder vorne. Steht die Leitung noch, kurz nachfragen statt blind vertrauen.
  function aufwecken() { if (!S || ende) return; if (verbunden) { lebst(2500); messen(5); } else if (!ws || Date.now() - seit > 2000) { versuche = 0; verbinde(); } }
  function lebst(ms) { clearTimeout(uhrPong); const meins = lauf; if (!sende('ping')) { spaeter(); return; } uhrPong = setTimeout(() => { if (meins === lauf) spaeter(); }, ms); }
  const fertig = (grund) => { ende = grund; schliesse(); clearTimeout(uhrWieder); if (grund !== 'ersetzt') vergessen(); offen = null; sag(); };   // „ersetzt“: Das andere Fenster braucht den Schlüssel noch

  // Der Server beendet die Leitung absichtlich und sagt, warum. Nur bei diesen drei Gründen lohnt ein neuer Versuch.
  function abschied(grund) {
    if (grund === 'gibt_es' && S.rolle === 'a' && !S.angelegt) { S.angelegt = true; merken(); spaeter(); }   // Anlegen hatte doch geklappt, nur die Antwort fehlte
    else if (grund === 'zu_viel' || grund === 'zu_langsam') spaeter(); else fertig(grund);
  }

  /* ---------- Was vom Server kommt ---------- */
  function post(roh) {
    clearTimeout(uhrPong);
    if (roh === 'pong') return;
    let m; try { m = JSON.parse(roh); } catch (e) { return; }
    if (m.t === 'uhr') { const vorher = versatz; probe(m.c, m.s); if (vorher == null || Math.abs(vorher - versatz) > 50) sag(); return; }
    if (m.t === 'weg') { abschied(m.grund); return; }
    if (m.t === 'nein') { if (offen && offen.nr === m.nr) { offen = null; merken(); } return; }   // der aktuelle Stand kommt gleich hinterher
    if (m.t !== 'sicht') return;
    const neu = !verbunden; sicht = m.sicht; partnerName = m.name || ''; namen = m.namen || null;
    if (versatz == null) versatz = m.sicht.jetzt - Date.now();   // grob, bis die erste Messung da ist
    if (offen && sicht.ich.nr >= offen.nr) offen = null;
    if (neu) {
      verbunden = true; jeDa = true; versuche = 0; clearTimeout(uhrAuf);
      S.angelegt = S.da = true; delete S.plan; if (S.rolle === 'b') delete S.token;
      clearInterval(uhrPing); uhrPing = setInterval(() => lebst(ZEIT.pong), ZEIT.ping);
      clearInterval(uhrUhr); uhrUhr = setInterval(() => sende({ t: 'uhr', c: Date.now() }), ZEIT.uhr); messen(5);
      if (offen) schick();   // Tipp aus dem Funkloch nachreichen
    }
    if (vorbei()) vergessen(); else merken();
    sag();
  }

  /* ---------- Tipps ----------
     Immer nur einer unterwegs. Kommt keine Bestätigung, geht genau derselbe nochmal raus, mit derselben Nummer: Der Server zählt ihn nur einmal. */
  function schick() {
    clearTimeout(uhrNochmal); if (!offen) return;
    const { wann, ...m } = offen; if (m.tat === 'satz_fertig') m.alter = Math.max(0, Date.now() - wann);
    sende({ t: 'tat', ...m }); uhrNochmal = setTimeout(schick, ZEIT.nochmal);
  }
  function tat(name, felder) {
    if (!S || ende || !sicht || offen) return false;
    if (!verbunden && name !== 'satz_fertig') return false;   // ohne Netz geht nur „Satz fertig“: Das ist eine Tatsache, alles andere braucht den Partner
    offen = { nr: sicht.ich.nr + 1, tat: name, schritt: sicht.ich.schritt, ...(name === 'fortsetzen' && sicht.halt ? { halt: sicht.halt.nr } : {}), ...(felder || {}), wann: Date.now() };
    merken(); if (verbunden) schick(); sag(); return true;
  }

  async function starten(s) { ende = null; sicht = null; namen = null; offen = null; versuche = 0; jeDa = false; versatz = null; S = s; merken(); verbinde(); }
  const beiSichtbar = () => { if (dok && dok.visibilityState === 'visible') aufwecken(); }, beiNetz = () => aufwecken(), ohneNetz = () => spaeter();   // sofort ehrlich anzeigen und trotzdem weiter versuchen: Die Netz-Meldung der Handys stimmt nicht immer
  if (dok) dok.addEventListener('visibilitychange', beiSichtbar);
  if (fenster) { fenster.addEventListener('online', beiNetz); fenster.addEventListener('offline', ohneNetz); fenster.addEventListener('pageshow', beiSichtbar); }

  return {
    anlegen: ({ plan, modus, name, gruppe }) => starten({ sid: geheim(), rolle: 'a', schluessel: geheim(), token: geheim(), angelegt: false, plan, modus: modus || null, name: namePutzen(name), ...(gruppe ? { gruppe: 1 } : {}) }),
    mitmachen: ({ sid, token, name }) => starten({ sid, rolle: 'b', schluessel: geheim(), token, da: false, name: namePutzen(name) }),
    // sid: nur fortsetzen, wenn es diese Sitzung ist. So gewinnt ein frisch gescannter QR-Code gegen eine alte, gemerkte Sitzung.
    fortsetzen(sid) { const o = ablage && gemerkt(); if (!o || (sid && o.sid !== sid)) return false; const { wann, offen: alt, ...s } = o; starten(s); if (alt) { offen = alt; merken(); } return true; },
    // Neuer QR-Code: neue Einladung, die alte gilt dann nicht mehr
    async neuEinladen() { if (!S || S.rolle !== 'a' || offen) return false; const token = geheim(), h = await pruefsumme(token); if (!tat('neu_einladen', { h })) return false; S.token = token; merken(); return true; },
    link: (seite) => (S && S.rolle === 'a' && S.token ? einladungsLink(seite, S.sid, S.token) : null),
    tat, zustand, serverJetzt, aufwecken,
    aufhoeren() { fertig('selbst'); S = null; if (dok) dok.removeEventListener('visibilitychange', beiSichtbar); if (fenster) { fenster.removeEventListener('online', beiNetz); fenster.removeEventListener('offline', ohneNetz); fenster.removeEventListener('pageshow', beiSichtbar); } }
  };
}
