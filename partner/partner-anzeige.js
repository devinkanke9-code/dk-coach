// Training zu zweit: aus dem Stand wird, was groß auf dem Handy steht (15.12.2026). Reine Rechnung, kein DOM, keine Farben.
// Immer Wort UND Zeichen, nie nur Farbe. Das Aussehen macht die Seite, die das hier zeichnet.
//
// bild(zustand, serverJetzt) →
//   { wort, zeichen, unter, uhr: { art: 'rest' | 'lauf' | 'start', sek } | null, knoepfe: [{ tat, text, haupt?, felder?, endgueltig? }],
//     partner: Text, verbindung: { wort, zeichen, gut }, uebung: { id, naechste, satz, soll, wdh, sek, nr, von } | null }
// signal(alt, neu) → 'dran' | 'los' | 'fertig' | null   für Ton und Vibration beim Wechsel

export const zeit = (sek) => Math.floor(sek / 60) + ':' + String(sek % 60).padStart(2, '0');
const VERBINDUNG = {
  verbindet: { wort: 'Verbinde …', zeichen: 'suche', gut: false }, da: { wort: 'Verbunden', zeichen: 'haken', gut: true },
  weg: { wort: 'Verbindung weg, ich versuche es weiter', zeichen: 'suche', gut: false }, offline: { wort: 'Dein Handy hat gerade kein Netz', zeichen: 'kreuz', gut: false }, zu: { wort: 'Getrennt', zeichen: 'kreuz', gut: false }
};
// Warum Schluss ist, in einfachen Worten
export const ENDE_TEXT = {
  einladung_abgelaufen: ['QR-CODE ABGELAUFEN', 'Bitte deinen Partner um einen neuen QR-Code.'], einladung_benutzt: ['QR-CODE SCHON BENUTZT', 'Jeder QR-Code gilt nur für ein Handy. Bitte deinen Partner um einen neuen.'],
  einladung_falsch: ['QR-CODE UNGÜLTIG', 'Bitte deinen Partner um einen neuen QR-Code.'], voll: ['SCHON ZU ZWEIT', 'Hier trainieren schon zwei Leute. Mehr gehen nicht.'],
  zu_ende: ['TRAINING BEENDET', 'Dieses gemeinsame Training ist vorbei.'], unbekannt: ['TRAINING BEENDET', 'Dieses gemeinsame Training gibt es nicht mehr.'], entfernt: ['TRAINING BEENDET', 'Dein Partner trainiert jetzt allein weiter.'],
  abgewiesen: ['TRAINING BEENDET', 'Dein Partner trainiert allein weiter oder hat neu eingeladen.'], gegangen: ['DU BIST RAUS', 'Schön, dass du dabei warst.'], ersetzt: ['AUF ANDEREM HANDY OFFEN', 'Dieses Training läuft jetzt in einem anderen Fenster oder auf einem anderen Handy.'], selbst: ['BEENDET', '']
};
// Diese Knöpfe lassen sich nicht zurücknehmen. Wechselt das Bild genau beim Tippen, liegt plötzlich ein anderer Knopf unter dem Finger:
// Die Seite nimmt sie darum erst 500 ms nach einem Bildwechsel an (im Test passiert: „Einladung abbrechen“ traf „Partner entfernen“).
export const ENDGUELTIG = ['beenden', 'allein', 'verlassen', 'auslassen'];
const dauer = (ms) => Math.max(0, Math.round(ms / 60000));

export function bild(z, jetzt) {
  const s = z.sicht, verbindung = VERBINDUNG[z.verbindung] || VERBINDUNG.zu, wer = z.name || 'Dein Partner', b = { wort: '', zeichen: '', unter: '', uhr: null, knoepfe: [], partner: '', verbindung, uebung: null };
  const steht = (wort, zeichen, unter) => { b.wort = wort; b.zeichen = zeichen; b.unter = unter || ''; return b; };
  const knopf = (tat, text, haupt, felder) => b.knoepfe.push({ tat, text, ...(haupt ? { haupt: true } : {}), ...(felder ? { felder } : {}), ...(ENDGUELTIG.indexOf(tat) >= 0 ? { endgueltig: true } : {}) });
  if (s && s.phase === 'fertig') {
    b.verbindung = VERBINDUNG.zu; b.partner = s.partner ? wer + ': ' + s.partner.gemacht + ' Sätze' : '';
    return steht(s.grund === 'geschafft' ? 'GESCHAFFT' : 'TRAINING BEENDET', 'haken', s.ich.gemacht + ' Sätze in ' + dauer(s.ende - s.start - s.haltSumme) + ' Minuten');
  }
  if (z.ende) { const t = ENDE_TEXT[z.ende] || ['DAS HAT NICHT GEKLAPPT', 'Bitte versuch es noch einmal.']; return steht(t[0], z.ende === 'gegangen' || z.ende === 'zu_ende' ? 'haken' : 'kreuz', t[1]); }
  if (!s) return steht('VERBINDE …', 'suche', z.versuche > 3 ? 'Der Partner-Server antwortet gerade nicht. Du kannst jederzeit allein trainieren.' : '');
  const gast = s.rolle === 'b', i = s.ich, p = s.partner, da = z.verbindung === 'da';

  if (s.phase === 'lobby') {
    if (gast) { b.partner = p && p.da ? wer + ' ist da' : 'Dein Partner hat gerade keine Verbindung'; knopf('verlassen', 'Verlassen'); return steht('DU BIST DABEI', 'haken', 'Gleich geht es los. ' + wer + ' startet das Training.'); }
    if (!p) { knopf('beenden', 'Einladung abbrechen'); return steht('WARTE AUF DEINEN PARTNER', 'warten', jetzt < (s.einladungBis || 0) ? 'QR-Code scannen lassen. Er gilt noch ' + zeit(Math.ceil((s.einladungBis - jetzt) / 1000)) + '.' : 'Der QR-Code ist abgelaufen. Mach einen neuen.'); }
    b.partner = wer + (p.da ? ' ist da' : ' hat gerade keine Verbindung');
    knopf('modus', 'Gemeinsam', s.modus === 'gemeinsam', { modus: 'gemeinsam' }); knopf('modus', 'Abwechselnd', s.modus === 'abwechselnd', { modus: 'abwechselnd' });
    if (s.modus) knopf('start', 'Training starten', true);
    knopf('allein', 'Partner entfernen'); knopf('beenden', 'Abbrechen'); return steht('DEIN PARTNER IST DA', 'haken', 'Wie wollt ihr trainieren?');
  }

  // Training läuft
  const u = s.ue, satz = Math.min(i.satz + (i.lage === 'wartet' || i.lage === 'raus' ? 0 : 1), i.soll); b.uebung = { id: u.id, naechste: u.naechste, satz, soll: i.soll, wdh: u.w, sek: !!u.k, nr: u.nr + 1, von: u.von };
  b.partner = !p ? (s.partnerWeg === 'gegangen' ? 'Dein Partner ist gegangen. Du trainierst allein weiter.' : s.partnerWeg ? 'Du trainierst allein weiter.' : '') : !p.da ? wer + ' hat gerade keine Verbindung'
    : { satz: wer + ' macht Satz ' + (p.satz + 1) + ' von ' + p.soll, dran: wer + ' ist dran', pause: p.bereit ? wer + ' ist bereit' : wer + ' hat Pause', wartet: wer + ' ist mit dem Satz fertig', raus: wer + ' ist mit der Übung fertig' }[p.lage] || '';
  if (!da) b.partner = p ? 'Was ' + (z.name || 'dein Partner') + ' gerade macht, siehst du erst wieder mit Verbindung.' : '';   // der alte Stand wäre geraten
  const rest = Math.ceil((i.bis - jetzt) / 1000), jeder = p ? (gast ? [] : [['allein', 'Allein weitermachen']]) : [];
  // Kein Netz: ehrlich sagen, was noch geht
  if (z.unterwegs && z.unterwegs.tat === 'satz_fertig' && !da) {
    const eigene = s.modus === 'abwechselnd', r = Math.ceil((z.unterwegs.wann + u.p * 1000 - z.hier) / 1000); if (eigene && r > 0) b.uhr = { art: 'rest', sek: r };   // „gemeinsam“ beginnt die Pause erst, wenn beide fertig sind
    return steht('SATZ GEMERKT', 'haken', 'Dein Partner sieht ihn, sobald du wieder Netz hast.' + (eigene ? ' Deine Pause läuft schon.' : ''));
  }
  if (s.halt) { knopf('fortsetzen', 'Weiter geht’s', true); const h = steht('ANGEHALTEN', 'pause', s.halt.ich ? 'Du hast angehalten. Alle Uhren stehen.' : wer + ' hat angehalten. Alle Uhren stehen.'); b.uhr = i.lage === 'pause' && i.bis > s.halt.seit ? { art: 'rest', sek: Math.ceil((i.bis - s.halt.seit) / 1000) } : null; return h; }

  if (i.lage === 'satz') {
    if (jetzt < i.seit) { b.uhr = { art: 'start', sek: Math.ceil((i.seit - jetzt) / 1000) }; return steht('GLEICH GEHT’S LOS', 'start', 'Beide starten zusammen'); }
    b.uhr = { art: 'lauf', sek: Math.floor((jetzt - i.seit) / 1000) }; knopf('satz_fertig', 'Satz fertig', true); steht('DU BIST DRAN', 'start', 'Satz ' + satz + ' von ' + i.soll + ' läuft');
  } else if (i.lage === 'dran') {
    if (rest > 0) b.uhr = { art: 'rest', sek: rest };
    knopf('starten', 'Satz starten', true); if (i.bis) knopf('laenger', '+30 Sekunden Pause'); steht('DU BIST DRAN', 'start', rest > 0 ? 'Deine Pause läuft noch. Starte, wann du willst.' : 'Starte, wann du bereit bist.');
  } else if (i.lage === 'wartet') steht('DEIN PARTNER TRAINIERT', 'warten', 'Dein Satz ist fertig. Danach habt ihr beide Pause.');
  else if (i.lage === 'raus') steht('DEIN PARTNER TRAINIERT', 'warten', 'Du bist mit dieser Übung fertig.');
  else if (s.modus === 'gemeinsam') {
    if (rest > 0) b.uhr = { art: 'rest', sek: rest };
    if (i.bereit) steht('DU BIST BEREIT', 'haken', 'Es geht los, sobald ' + (z.name || 'dein Partner') + ' auch bereit ist.');
    else if (rest > 0) { steht('DU HAST PAUSE', 'pause', 'Früher bereit? Dann tippe.'); knopf('bereit', 'Ich bin bereit', true); }
    else { steht(i.satz ? 'BEREIT FÜR DEN NÄCHSTEN SATZ?' : u.nr ? 'BEREIT FÜR DIE NÄCHSTE ÜBUNG?' : 'BEREIT FÜR DEN ERSTEN SATZ?', 'frage', 'Kein Stress. Tippe, wenn du so weit bist.'); knopf('bereit', 'Ich bin bereit', true); }
    if (u.nr || i.satz) knopf('laenger', '+30 Sekunden für beide');
  } else if (rest > 0) { b.uhr = { art: 'rest', sek: rest }; steht('DU HAST PAUSE', 'pause', p && p.lage === 'satz' ? wer + ' trainiert gerade.' : wer + ' ist jetzt dran.'); knopf('laenger', '+30 Sekunden Pause'); }
  else steht('DEIN PARTNER TRAINIERT', 'warten', p && p.lage === 'dran' ? wer + ' startet gleich. Danach bist du dran.' : 'Danach bist du dran.');

  if (i.lage !== 'raus') knopf('auslassen', 'Übung auslassen');
  knopf('anhalten', 'Anhalten'); for (const [t, x] of jeder) knopf(t, x); knopf(gast ? 'verlassen' : 'beenden', gast ? 'Verlassen' : 'Training beenden');
  return b;
}

export function signal(alt, neu) {
  if (!alt || !neu) return null;
  if (neu.phase === 'fertig') return alt.phase === 'fertig' ? null : 'fertig';
  if (neu.phase !== 'laeuft' || neu.ich.schritt === alt.ich.schritt) return null;
  return neu.ich.lage === 'dran' ? 'dran' : neu.ich.lage === 'satz' && neu.modus === 'gemeinsam' ? 'los' : null;
}

/* ---------- Dazu für die App und die Seite des Partners (Runde 2, 16.12.2026): dieselben kurzen Worte auf beiden Handys ----------
   kurzwort = das große Wort, so kurz, dass es auf einen Blick passt. naechster = was danach passiert (der nächste Wechsel), ein kurzer Satz.
   satzstand = wie weit der andere ist. Nur Worte aus dem geprüften Stand, nichts davon entscheidet etwas. */
export function kurzwort(b, s) {
  if (/^BEREIT FÜR/.test(b.wort)) return 'BEREIT?';
  if (b.wort !== 'DEIN PARTNER TRAINIERT') return b.wort;
  return s && s.partner && s.partner.lage === 'dran' ? 'PARTNER IST DRAN' : 'PARTNER TRAINIERT';
}
export function naechster(s, name, jetzt) {
  const i = s.ich, p = s.partner, wer = name || 'dein Partner';
  if (s.halt || !p) return '';
  const uebungAus = s.ue.naechste ? 'Danach kommt die nächste Übung' : 'Danach habt ihr es geschafft', offen = (x) => Math.max(0, x.soll - x.satz - (x.lage === 'satz' || x.lage === 'dran' ? 1 : 0));   // Sätze nach diesem
  if (i.lage === 'raus') return uebungAus;
  if (s.modus === 'gemeinsam') return i.lage === 'satz' && jetzt < i.seit ? 'Mach dich bereit' : i.lage === 'wartet' || i.lage === 'satz' ? (s.ue.naechste || offen(i) || offen(p) ? 'Danach habt ihr beide Pause' : uebungAus) : i.bereit ? 'Warte auf ' + (name || 'deinen Partner') : 'Tippe, wenn du bereit bist';
  if (i.lage === 'satz') return p.lage === 'raus' ? (i.satz + 1 >= i.soll ? uebungAus : 'Danach hast du Pause') : 'Danach ist ' + wer + ' dran';
  return i.lage === 'dran' ? 'Starte, wann du willst' : 'Danach bist du dran';
}
export function satzstand(p, name) {
  const dran = p.lage === 'satz' || p.lage === 'dran';
  return (name || 'Partner') + ': ' + (dran ? 'Satz ' + Math.min(p.satz + 1, p.soll) + ' von ' + p.soll : Math.min(p.satz, p.soll) + ' von ' + p.soll + ' Sätzen');
}
