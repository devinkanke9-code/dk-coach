// DK Coach — Lauf einschicken (04.12.2026, Devins Fragekarte): liest Distanz, Zeit und Pace aus dem Text eines Screenshots der Lauf-App
// (Strava, Garmin, Nike Run Club, Apple Fitness, Runtastic und ähnliche). Nur Rechnen mit Text und Zahlen: kein Netz, keine Seite, kein Speicher,
// kein Zufall. Darum läuft es auch mit Node (werkzeug/pruefe-lauf.mjs in D:/DK-Coach/arbeit-laufpunkte).
// Weg: Zeilen und Wortboxen der Texterkennung → Kandidaten (Zeit, Pace, Distanz) mit Beschriftung in der Nähe → die Kombination, bei der
// Zeit ÷ Distanz = Pace am besten aufgeht. Fehlt ein Wert, wird er aus den beiden anderen gerechnet. Der Kunde sieht immer alles und bestätigt selbst.

export const MEILE = 1.609344;

// Beschriftungen in der Nähe einer Zahl (Deutsch und Englisch, klein geschrieben, ohne Punkt)
const L_DIST = /^(distanz|distance|strecke|entfernung|kilometer|kilometers|km|meilen|miles|mi)$/;
const L_ZEIT = /(zeit|time|dauer|duration|elapsed|moving|bewegung)/;
const L_PACE = /^(pace|tempo|ø|o|avg|durchschn|durchschnitt|durchschnittl|schnitt|mittel|average)$|pace/;
const L_NEIN = /(best|schnellst|fastest|max|split|runde|lap|geschw|speed|höhe|hohe|elev|anstieg|kalor|calor|^cal$|kcal|herz|heart|puls|bpm|kadenz|cadence|schritt|steps|spm|watt|leistung|power|datum|date|uhrzeit|start)/;
const L_GESAMT = /(gesamt|elapsed|verstrichen)/;   // Gesamtzeit mit Pausen: passt nur, wenn keine Bewegungszeit da ist

// Zeichen, die die Texterkennung gern verwechselt, eins zu eins ersetzen (die Länge bleibt, damit die Stellen zu den Wortboxen passen)
function normal(t) {
  return String(t).replace(/[’′´‘`]/g, "'").replace(/[”″“„]/g, '"').replace(/[：;]/g, ':').replace(/[，]/g, ',')
    .replace(/(?<=\d)[Oo](?=\d)|(?<=\d[:.,'])[Oo]|[Oo](?=\d[:.,'])/g, '0')
    .replace(/(?<=\d)[lI|](?=\d)|(?<=\d[:.,'])[lI|](?=\d)|[lI|](?=\d[:.,']\d)/g, '1');
}
const wortNormal = (w) => normal(w).toLowerCase().replace(/[.:,]+$/g, '').replace(/^[.:,(]+/g, '');

// Eingabe in Zeilen mit Wörtern umwandeln. Erlaubt: Text (für Prüfungen) oder { zeilen: [{ text, woerter?: [{ text, x0, y0, x1, y1 }] , x0, y0, x1, y1 }], breite, hoehe }
function zeilenAus(ein) {
  if (typeof ein === 'string') {
    return { zeilen: ein.split(/\r?\n/).map((z, i) => {
      const woerter = []; let x = 0;
      for (const w of z.split(/\s+/)) { if (w) woerter.push({ text: w, x0: x * 10, x1: (x + w.length) * 10, y0: i * 40, y1: i * 40 + 30 }); x += w.length + 1; }
      return { woerter };
    }).filter((z) => z.woerter.length), breite: 0, hoehe: 0 };
  }
  const zeilen = [];
  for (const z of (ein && Array.isArray(ein.zeilen) ? ein.zeilen : [])) {
    const woerter = (Array.isArray(z.woerter) && z.woerter.length ? z.woerter : [z]).filter((w) => w && typeof w.text === 'string' && w.text.trim())
      .map((w) => ({ text: w.text.trim(), x0: +w.x0 || 0, x1: +w.x1 || 0, y0: +w.y0 || 0, y1: +w.y1 || 0 }));
    if (woerter.length) zeilen.push({ woerter });
  }
  return { zeilen, breite: +(ein && ein.breite) || 0, hoehe: +(ein && ein.hoehe) || 0 };
}

function zeileBauen(z, nr) {
  let text = ''; const teile = [];
  for (const w of z.woerter) { if (text) text += ' '; const t = normal(w.text); teile.push({ von: text.length, bis: text.length + t.length, w }); text += t; }
  const x0 = Math.min(...z.woerter.map((w) => w.x0)), x1 = Math.max(...z.woerter.map((w) => w.x1)), y0 = Math.min(...z.woerter.map((w) => w.y0)), y1 = Math.max(...z.woerter.map((w) => w.y1));
  return { nr, text, teile, x0, x1, y0, y1, h: Math.max(1, y1 - y0) };
}
function boxFuer(z, von, bis) {
  const ws = z.teile.filter((t) => t.bis > von && t.von < bis).map((t) => t.w);
  if (!ws.length) return { x0: z.x0, x1: z.x1, y0: z.y0, y1: z.y1, h: z.h };
  const b = { x0: Math.min(...ws.map((w) => w.x0)), x1: Math.max(...ws.map((w) => w.x1)), y0: Math.min(...ws.map((w) => w.y0)), y1: Math.max(...ws.map((w) => w.y1)) };
  b.h = Math.max(1, b.y1 - b.y0);
  return b;
}

/* ---------- Kandidaten ---------- */
// Jede Fundstelle: { art: 'zeit' | 'pace' | 'dist', wert (Sekunden, Sekunden pro km, km), box, zeile, stelle (gleiche Stelle = gleiche Zahl), punkte }
function kandidatenAus(Z) {
  const k = [];
  for (const z of Z) {
    const t = z.text, belegt = [];
    const frei = (a, b) => !belegt.some(([x, y]) => a < y && b > x);
    const neu = (art, wert, a, b, mehr) => k.push(Object.assign({ art, wert, box: boxFuer(z, a, b), zeile: z.nr, stelle: z.nr + ':' + a, punkte: 0 }, mehr));
    let m;
    // Einheit direkt dahinter: „/km“, „min/km“, „/KM“, „/mi“
    const einheitNach = (bis) => { const r = /^\s?"?\s?(?:min\.?\s?)?\/\s?(km|mi)\b/i.exec(t.slice(bis)); return r ? { einheit: r[1].toLowerCase(), laenge: r[0].length } : null; };

    // 1. Stunden:Minuten:Sekunden (auch 00:27:42); Punkt statt Doppelpunkt kommt bei der Texterkennung vor, zählt aber weniger
    const re3 = /(?<![\d:.,])(\d{1,2})\s?([:.])\s?([0-5]\d)\s?([:.])\s?([0-5]\d)(?![\d:])/g;
    while ((m = re3.exec(t))) {
      const s = +m[1] * 3600 + +m[3] * 60 + +m[5];
      if (s > 0) { neu('zeit', s, m.index, m.index + m[0].length, { punkte: m[2] === ':' && m[4] === ':' ? 1 : -2 }); belegt.push([m.index, m.index + m[0].length]); }
    }
    // 2. Zeit in Worten: „1 h 05 min 20 s“, „1 Std. 5 Min.“, „27 min 42 s“, „27m 42s“
    const reH = /(?<!\d)(\d{1,2})\s?(?:h|std\.?)\s?(\d{1,2})\s?(?:m|min\.?)(?:\s?(\d{1,2})\s?(?:s|sek\.?)\b)?/gi;
    while ((m = reH.exec(t))) if (frei(m.index, m.index + m[0].length)) { neu('zeit', +m[1] * 3600 + +m[2] * 60 + (+m[3] || 0), m.index, m.index + m[0].length, { punkte: 1 }); belegt.push([m.index, m.index + m[0].length]); }
    const reM = /(?<!\d)(\d{1,3})\s?(?:m|min\.?)\s?(\d{1,2})\s?(?:s|sek\.?)\b/gi;
    while ((m = reM.exec(t))) if (frei(m.index, m.index + m[0].length)) { neu('zeit', +m[1] * 60 + +m[2], m.index, m.index + m[0].length, { punkte: 1 }); belegt.push([m.index, m.index + m[0].length]); }
    // 3. Pace mit Strichen wie bei Nike oder Apple: 5'31" oder 5'31"/KM
    const reA = /(?<![\d'])(\d{1,2})\s?'\s?([0-5]\d)(?!\d)\s?"?/g;
    while ((m = reA.exec(t))) {
      if (!frei(m.index, m.index + m[0].length)) continue;
      const e = einheitNach(m.index + m[0].length), s = +m[1] * 60 + +m[2];
      neu('pace', e && e.einheit === 'mi' ? s / MEILE : s, m.index, m.index + m[0].length + (e ? e.laenge : 0), { punkte: e ? 3 : 2, meile: !!(e && e.einheit === 'mi'), einheit: !!e });
      belegt.push([m.index, m.index + m[0].length + (e ? e.laenge : 0)]);
    }
    // 4. Minuten:Sekunden: Zeit (m:ss), Zeit (h:mm) oder Pace. Mit „/km“ dahinter ist es sicher Pace.
    const re2 = /(?<![\d:.,'])(\d{1,3})\s?:\s?([0-5]\d)(?![\d:'])/g;
    while ((m = re2.exec(t))) {
      if (!frei(m.index, m.index + m[0].length)) continue;
      const a = +m[1], b = +m[2], e = einheitNach(m.index + m[0].length), ende = m.index + m[0].length + (e ? e.laenge : 0);
      if (e) { neu('pace', e.einheit === 'mi' ? (a * 60 + b) / MEILE : a * 60 + b, m.index, ende, { punkte: 4, meile: e.einheit === 'mi', einheit: true }); }
      else {
        neu('zeit', a * 60 + b, m.index, ende, { punkte: 0 });
        if (a <= 9) neu('zeit', a * 3600 + b * 60, m.index, ende, { punkte: -2, hmm: true });   // 1:05 kann beim Halbmarathon 1 h 5 min heißen
        if (a <= 25) neu('pace', a * 60 + b, m.index, ende, { punkte: 0 });
      }
      belegt.push([m.index, ende]);
    }
    // 5. Distanz mit Einheit: 5,02 km · 5.02KM · 3,12 mi · 10 Kilometer (aber nie km/h)
    const reD = /(?<![\d.,:'\/])(\d{1,3}(?:[.,]\d{1,3}|[.,] \d{2})?)\s?(km|kilometer|kilometers|mi|miles|meilen)\b(?!\s?\/\s?h)/gi;   // „8. 12 km“: Leerzeichen nach dem Komma kommt bei der Texterkennung vor
    while ((m = reD.exec(t))) {
      if (!frei(m.index, m.index + m[0].length)) continue;
      const zahl = +m[1].replace(',', '.').replace(' ', ''), mi = /^mi|^meil/i.test(m[2]);
      if (zahl > 0) { neu('dist', mi ? zahl * MEILE : zahl, m.index, m.index + m[0].length, { punkte: 3, meile: mi, einheit: true }); belegt.push([m.index, m.index + m[0].length]); }
    }
    // 6. Kommazahl ohne Einheit (die große Zahl bei Nike, „Kilometer“ steht darunter): nur mit Beschriftung in der Nähe (siehe beschriften)
    const reZ = /(?<![\d.,:'\/])(\d{1,3}[.,]\d{1,2})(?![\d:'%])(?!\s?(?:km\/h|kmh|bpm|spm|kcal|cal|m\b|%))/gi;
    while ((m = reZ.exec(t))) if (frei(m.index, m.index + m[0].length)) neu('dist', +m[1].replace(',', '.'), m.index, m.index + m[0].length, { punkte: -1, nackt: true });
  }
  return k;
}

/* ---------- Beschriftungen in der Nähe ---------- */
function beschriften(k, Z, mittelH) {
  const woerter = [];
  for (const z of Z) for (const tl of z.teile) woerter.push({ t: wortNormal(tl.w.text), b: tl.w, zeile: z.nr, zh: z.h });
  for (const c of k) {
    const b = c.box, bx = (b.x0 + b.x1) / 2, breite = Math.max(b.x1 - b.x0, b.h * 2);
    let dist = 0, zeit = 0, pace = 0, nein = 0, gesamt = 0, meile = false;
    for (const w of woerter) {
      if (!w.t || /^[\d:.,'"\/]+$/.test(w.t)) continue;
      const wb = w.b, wx = (wb.x0 + wb.x1) / 2, wy = (wb.y0 + wb.y1) / 2, by = (b.y0 + b.y1) / 2;
      const gleicheZeile = Math.abs(wy - by) < Math.max(b.h, wb.y1 - wb.y0) * 0.6;
      let nah = 0;
      if (gleicheZeile) {
        const abstand = wb.x1 < b.x0 ? b.x0 - wb.x1 : wb.x0 > b.x1 ? wb.x0 - b.x1 : 0;
        if (abstand < Math.max(b.h, mittelH) * 4) nah = abstand === 0 ? 1 : 0.9;
      } else {
        const dy = wy < by ? b.y0 - wb.y1 : wb.y0 - b.y1, grenzeY = Math.max(b.h, wb.y1 - wb.y0) * 1.6 + mittelH * 0.6;
        const ueber = Math.min(b.x1 + breite * 0.25, wb.x1) - Math.max(b.x0 - breite * 0.25, wb.x0);
        if (dy >= -2 && dy < grenzeY && (ueber > 0 || Math.abs(wx - bx) < breite * 0.6)) nah = dy < grenzeY / 2 ? 0.9 : 0.6;
      }
      if (!nah) continue;
      if (L_NEIN.test(w.t)) nein = Math.max(nein, nah);
      if (L_DIST.test(w.t)) { if (nah > dist) meile = /^(mi|miles|meilen)$/.test(w.t); dist = Math.max(dist, nah); }
      if (L_ZEIT.test(w.t)) zeit = Math.max(zeit, nah);
      if (L_PACE.test(w.t)) pace = Math.max(pace, nah);
      if (L_GESAMT.test(w.t)) gesamt = Math.max(gesamt, nah);
    }
    const passt = c.art === 'dist' ? dist : c.art === 'zeit' ? zeit : pace, fremd = c.art === 'dist' ? Math.max(zeit, pace * (c.nackt ? 1 : 0)) : c.art === 'zeit' ? Math.max(dist, pace) : Math.max(dist * 0, zeit);
    c.label = passt; c.nein = nein; c.gesamt = gesamt;
    c.punkte += passt * 4 - nein * 5 - fremd * 1.5 - (c.art === 'zeit' ? gesamt * 1.5 : 0);
    if (c.nackt && !dist) c.punkte -= 6;
    if (c.nackt && meile) { c.wert *= MEILE; c.meile = true; }   // Nike: große Zahl, darunter „Meilen“   // Kommazahl ohne „km“ in der Nähe ist fast nie die Distanz
    // Große Schrift = Hauptwert der Zusammenfassung; kleine Zahlen (Zwischenzeiten, Tabelle) zählen weniger
    c.groesse = b.h / Math.max(1, mittelH);
    c.punkte += Math.max(-2, Math.min(3, (c.groesse - 1) * 2));
  }
}

/* ---------- Die beste Kombination ---------- */
export const PACE_BEREICH = [120, 1200];   // grob, nur zum Auswählen; ob der Lauf zählt, entscheidet lauf-daten.js (2:30–15:00)
function waehlen(k) {
  const top = (art) => k.filter((c) => c.art === art).sort((a, b) => b.punkte - a.punkte).slice(0, 10);
  const D = top('dist').filter((c) => c.wert >= 0.1 && c.wert <= 400), T = top('zeit').filter((c) => c.wert >= 60 && c.wert < 48 * 3600), P = top('pace').filter((c) => c.wert >= PACE_BEREICH[0] && c.wert <= PACE_BEREICH[1]);
  let best = null;
  const pruefe = (d, t, p) => {
    const st = [d, t, p].filter(Boolean).map((c) => c.stelle);
    if (new Set(st).size !== st.length) return;   // eine Zahl kann nur eine Rolle haben
    let km = d ? d.wert : null, sek = t ? t.wert : null, pace = p ? p.wert : null, punkte = (d ? d.punkte : 0) + (t ? t.punkte : 0) + (p ? p.punkte : 0), stimmig = null;
    if (d && t && p) {
      const f = Math.abs(t.wert / d.wert - p.wert) / p.wert;
      stimmig = f < 0.04;
      punkte += f < 0.015 ? 9 : f < 0.04 ? 6 : f < 0.08 ? 1 : -7;
    } else {
      if ([d, t, p].filter(Boolean).length < 2) return;
      if (!p) pace = sek / km; else if (!t) sek = pace * km; else km = sek / pace;
      punkte -= 3;
    }
    if (!(pace >= PACE_BEREICH[0] && pace <= PACE_BEREICH[1])) punkte -= 12;
    if (km > 100) punkte -= 12;
    if (!best || punkte > best.punkte) best = { km, sek, pace, punkte, stimmig, d, t, p };
  };
  for (const d of D.concat([null])) for (const t of T.concat([null])) for (const p of P.concat([null])) pruefe(d, t, p);
  return best;
}

// Ergebnis: null (nichts gefunden) oder { km, sek, paceSek, gelesen: { km, zeit, pace }, stimmig, meile, sicherheit (0–1) }
export function werteAusText(ein) {
  try {
    const { zeilen, hoehe } = zeilenAus(ein);
    let Z = zeilen.map(zeileBauen);
    if (hoehe > 0) Z = Z.filter((z) => z.y1 > hoehe * 0.055 || !z.text.match(/^\s*\d{1,2}:\d{2}\s*$/));   // Uhrzeit in der Statusleiste ganz oben
    if (!Z.length) return null;
    const hs = Z.map((z) => z.h).sort((a, b) => a - b), mittelH = hs[Math.floor(hs.length / 2)] || 1;
    const k = kandidatenAus(Z);
    beschriften(k, Z, mittelH);
    const b = waehlen(k);
    if (!b) return einzelwert(k);
    const km = Math.round(b.km * 100) / 100, sek = Math.round(b.sek);
    return { km, sek, paceSek: km > 0 ? Math.round(sek / km) : null, gelesen: { km: !!b.d, zeit: !!b.t, pace: !!b.p }, stimmig: b.stimmig === true,
      meile: !!((b.d && b.d.meile) || (b.p && b.p.meile)), sicherheit: Math.max(0, Math.min(1, (b.punkte + 4) / 30)) };
  } catch (e) { return null; }
}
// Nur ein einzelner Wert erkannt (z. B. nur die Distanz): den nehmen, der Rest bleibt leer und der Kunde trägt ihn ein
function einzelwert(k) {
  const d = k.filter((c) => c.art === 'dist' && !c.nackt && c.wert <= 100).sort((a, b) => b.punkte - a.punkte)[0];
  const t = k.filter((c) => c.art === 'zeit' && c.label > 0 && c.wert >= 60).sort((a, b) => b.punkte - a.punkte)[0];
  if (!d && !t) return null;
  return { km: d ? Math.round(d.wert * 100) / 100 : null, sek: t ? Math.round(t.wert) : null, paceSek: null, gelesen: { km: !!d, zeit: !!t, pace: false }, stimmig: false, meile: !!(d && d.meile), sicherheit: 0.1 };
}

/* ---------- Anzeigen und Eintippen ---------- */
const zwei = (n) => String(n).padStart(2, '0');
export function zeitText(sek) {
  if (!Number.isFinite(sek) || sek < 0) return '';
  const s = Math.round(sek), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? h + ':' + zwei(m) + ':' + zwei(r) : m + ':' + zwei(r);
}
export const paceText = (sekProKm) => (Number.isFinite(sekProKm) && sekProKm > 0 ? zeitText(sekProKm) + ' /km' : '');
export const kmText = (km) => (Number.isFinite(km) ? (Math.round(km * 100) / 100).toFixed(2).replace('.', ',') + ' km' : '');
// Eingabe des Kunden: „27:42“, „1:08:20“, „27“ (Minuten) → Sekunden oder null
export function zeitLesen(text) {
  const t = String(text || '').trim().replace(/[.;]/g, ':').replace(/\s+/g, '');
  let m = /^(\d{1,2}):([0-5]\d):([0-5]\d)$/.exec(t);
  if (m) return +m[1] * 3600 + +m[2] * 60 + +m[3];
  m = /^(\d{1,3}):([0-5]\d)$/.exec(t);
  if (m) return +m[1] * 60 + +m[2];
  m = /^(\d{1,3})$/.exec(t);
  return m ? +m[1] * 60 : null;
}
// „5,02“, „5.02“, „5“ → km oder null
export function kmLesen(text) {
  const t = String(text || '').trim().replace(/\s?km$/i, '').replace(',', '.');
  return /^\d{1,3}(\.\d{1,3})?$/.test(t) ? +t : null;
}
