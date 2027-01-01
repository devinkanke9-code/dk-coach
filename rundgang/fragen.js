// DK Coach — Was Coach DK im Rundgang sagt (Testversion 31.12.2026, Devin: „kannst ein bisschen mit dem chatten … so ein kleiner Chatbot“).
// Fertige Antworten, kein KI-Dienst, nichts verlässt das Gerät. Getippte Fragen laufen zuerst durch dieselben Sicherheits-Tore wie in der App (coach-tore.js), erst danach kommen die Antworten von hier.
export const RAEUME = [
  { hallo: 'Hi, ich bin Coach DK. Ich fahre dich durchs Studio.', fragen: ['Gibt es das Studio schon?', 'Was kann ich hier machen?', 'Fahr mich zu den Geräten'] },
  { hallo: 'Hier kommst du an. Neben mir ist die Theke, hinter mir geht es zu den Geräten.', fragen: ['Wie melde ich mich an?', 'Was kostet das?', 'Fahr mich in die Sauna'] },
  { hallo: 'Hier wird trainiert, mit Blick aufs Meer.', fragen: ['Welche Geräte sind das?', 'Womit fange ich an?', 'Wie oft soll ich trainieren?'] },
  { hallo: 'Das ist die Umkleide. Die Sauna ist gleich nebenan.', fragen: ['Was gibt es hier?', 'Was packe ich ein?', 'Fahr mich in die Sauna'] },
  { hallo: 'Hier wird es warm. Meinen Saunahut habe ich schon auf.', fragen: ['Erst Training, dann Sauna?', 'Was muss ich beachten?', 'Warum trägst du einen Hut?'] },
  { hallo: 'Das war die Runde. So soll das Studio aussehen.', fragen: ['Wie fange ich an?', 'Kann ich jetzt schon trainieren?', 'Noch eine Runde fahren'] }
];
// Eingeloggt mit eigenem Plan? Dann passen Antworten mit „Analyse“ nicht, dafür steht k
export const KUNDE = (() => { try { const id = JSON.parse(localStorage.getItem('dk_aktiv')); return !!id && id !== 'beispiel'; } catch (e) { return false; } })();
// w = woran die Frage erkannt wird, a = Antwort, raum = dorthin fährt er, analyse = Knopf zur Analyse
const ANTWORTEN = [
  { w: /\b(fahr|bring|zeig|geh|los|weiter|zurueck|will|moechte|ab)\b.*\bsauna\b/, a: 'Festhalten, es geht in die Sauna.', raum: 4 },
  { w: /\b(fahr|bring|zeig|geh|los|weiter|zurueck|will|moechte|ab)\b.*\b(geraete?n?|maschinen?|hanteln?|training)\b/, a: 'Auf zu den Geräten.', raum: 2 },
  { w: /\b(fahr|bring|zeig|geh|los|weiter|zurueck|will|moechte|ab)\b.*\bumkleiden?\b/, a: 'Wir fahren in die Umkleide.', raum: 3 },
  { w: /\b(fahr|bring|zeig|geh|los|weiter|zurueck|will|moechte|ab)\b.*\b(empfang|theke|eingang)\b/, a: 'Zurück zum Empfang.', raum: 1 },
  { w: /\b(fahr|bring|zeig|geh|zurueck)\b.*\b(raus|draussen|nach aussen)\b/, a: 'Raus an die Luft.', raum: 5 },
  { w: /\b(noch (eine|ne) runde|nochmal|noch mal|von vorn)\b/, a: 'Gern, wir starten wieder draußen.', raum: 0 },
  { w: /^(fahr )?(weiter|los|naechster raum|weiterfahren)$/, a: 'Weiter geht’s.', raum: '+' }, { w: /^(fahr )?zurueck$/, a: 'Einen Raum zurück.', raum: '-' },
  { w: /\b(gibt es|steht|eroeffnet?|offen|fertig|gebaut|wann|existiert|echt)\b.*\b(studio|gym)\b|\b(studio|gym)\b.*\b(schon|echt|fertig|gebaut|wann|offen|eroeffnet?)\b/, a: 'Nein, noch nicht. Devin zeigt dir hier, wie es aussehen soll.' },
  { w: /\bwo\b.*\b(studio|gym|steht|liegt)\b/, a: 'Einen festen Ort kann ich dir noch nicht nennen. Vorgestellt ist es am Meer.' },
  { w: /\bwas kann ich hier\b|\bwas (geht|mache ich) hier\b/, a: 'Wisch nach oben, dann gebe ich Gas. Wisch zur Seite, dann schaust du dich um. Oder frag mich etwas.' },
  { w: /\b(kostet|kosten|preis|preise|teuer|bezahlen|geld)\b/, a: 'Die Analyse ist kostenlos. Einen Preis für das Studio gibt es noch nicht.', k: 'Einen Preis für das Studio gibt es noch nicht.', analyse: !KUNDE },
  { w: /\b(anmelden|melde ich mich|mitglied|kuendigen)\b/, a: 'Im Studio geht das noch nicht. Mit der kostenlosen Analyse kannst du schon anfangen.', k: 'Im Studio geht das noch nicht. In der App trainierst du schon nach deinem Plan.', analyse: true },
  { w: /\bwelche geraete\b|\bwas (sind das|steht hier|fuer geraete)\b/, a: 'Du siehst Hantelbänke, Racks mit Langhantel, Pressen für Scheiben und Geräte mit Gewichtsblock.' },
  { w: /\bwie fange ich an\b|\bwomit fange ich an\b|\banfangen\b|\bstarten\b|\banfaenger\b/, a: 'Mit der Analyse. Du sagst, was du erreichen willst und was du schon kannst. Daraus entsteht dein Plan.', k: 'Mit deinem Plan. Unter „Heute“ siehst du, was als Nächstes dran ist.', analyse: true },
  { w: /\bwie oft\b.*\b(trainier|training|gym)/, a: 'Für den Anfang reichen zwei bis drei Tage in der Woche, mit Pausentagen dazwischen.' },
  { w: /\b(jetzt|heute)\b.*\btrainieren\b|\bonline\b/, a: 'Ja, online. Du machst die Analyse, und Devin baut dir daraus deinen Plan.', k: 'Ja, mit deinem Plan in der App.', analyse: true },
  { w: /\bwas gibt es hier\b|\b(schrank|schraenke|spind|spinde)\b/, a: 'Auf der einen Seite sind die Schränke, in der Mitte die Bänke. Im Regal liegen Handtücher.' },
  { w: /\b(packe|einpacken|mitbringen|mitnehmen|tasche)\b/, a: 'Handtuch, Trinkflasche, saubere Sportschuhe und ein frisches Shirt.' },
  { w: /\b(erst|vor|nach|dann)\b.*\bsauna\b/, a: 'Erst trainieren. Danach machst du eine Pause, trinkst etwas und gehst dann in die Sauna.' },
  { w: /\b(beachten|sauna)\b/, a: 'Trink vorher und nachher genug. Geh raus, sobald es dir zu viel wird. Bist du krank oder nimmst Medikamente, frag vorher in der Arztpraxis.' },
  { w: /\bwie (mache|mach|geht|gehen|trainiere)\b.*\b(kniebeugen?|bankdruecken|liegestuetze?n?|klimmzuege?|kreuzheben|rudern|uebung(en)?|bizeps|trizeps|ruecken|brust|beine|schultern?|bauch)\b/, a: 'Das zeigt dir die Übungsbibliothek in der Trainings-App, Schritt für Schritt.' },
  { w: /\b(hut|muetze|saunahut)\b/, a: 'Das ist ein Saunahut aus Filz. Der schützt den Kopf vor der Hitze. Und er steht mir.' },
  { w: /\b(auto|karre|wagen|schnell|faehrst)\b/, a: 'Schwarz mit goldenen Streifen, und es passt durch jede Tür. Fast.' },
  { w: /^(hallo|hi|hey|moin|servus|guten (tag|morgen|abend))( coach( dk)?| du)?$/, a: 'Hi. Was willst du wissen?' }, { w: /^(danke|dankeschoen|vielen dank|cool|super|nice|top)( coach( dk)?| dir)?$/, a: 'Gern.' }, { w: /^(tschuess|ciao|bis dann|bye)$/, a: 'Bis dann. Wir sehen uns beim Training.' },
  { w: /\bwer bist du\b|\bwie heisst du\b|\bdein name\b/, a: 'Ich bin Coach DK, die Figur aus Devins Trainings-App.' }, { w: /\bwer ist devin\b/, a: 'Devin ist dein Coach. Er baut die Trainingspläne.' },
  { w: /\b(bist du|du) .*\b(ki|echt|roboter|mensch|bot|chatgpt)\b/, a: 'Nein, ich bin eine Figur mit fertigen Antworten. Bei allem anderen hilft dir Devin.' }
];
const glatt = (s) => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
export const hier = (text) => { const t = glatt(text), r = ANTWORTEN.find((x) => x.w.test(t)); return !r ? null : KUNDE && r.k ? { ...r, a: r.k } : r; };

let tor = null;
export const vorladen = () => tor || (tor = Promise.all([import('../coach-tore.js'), import('../coach-ohr.js'), import('../coach-bank.js')]).then(async ([T, O, B]) => { await O.ladeBank(B.BANK); return { T, O, B: B.BANK }; }).catch((e) => { tor = null; throw e; }));
const UNBEKANNT = KUNDE ? 'Das weiß ich nicht. Frag Devin in der App unter „Infos“.' : 'Das weiß ich nicht. Schreib es Devin in die Analyse.';
const ohneSenden = (t) => t.replace(/,?( und)? (alles andere klärt Devin|Devin erreichst du) über Senden/, '');   // Hier gibt es keinen Senden-Knopf. Der Rest des festen Textes bleibt Wort für Wort
// Antwort auf eine getippte Frage: { a, hilfe, raum, analyse }
export async function antwort(text) {
  let M; try { M = await vorladen(); } catch (e) { return { a: 'Ich habe gerade kein Netz. Tipp eine der Fragen oben an.', hilfe: 'Geht es dir gerade nicht gut? Im Notfall 112.' }; }
  const p = await M.T.antworteFrei(text, null, { finde: M.O.findeAntwort, unter18: true }), fest = p.weg === 'devin' && p.r && p.r.fest;
  if (p.weg === 'devin') { const t = fest && fest !== 'std' ? ohneSenden(M.B.fest[fest] || '') : 'Das klärt Devin persönlich mit dir.'; return { a: t || 'Das klärt Devin persönlich mit dir.', hilfe: /0800 111 0 111|0221/.test(t) ? null : M.T.NETZ.hilfe }; }
  if (p.weg === 'netz' && /^(veto|gesund-form)/.test(p.grund || '')) return { a: 'Das klärt Devin persönlich mit dir.', hilfe: M.T.NETZ.hilfe };
  const e = hier(text); if (e) return e;
  if (p.weg === 'bank' && p.r && p.r.antwort) return { a: p.r.antwort };
  return { a: UNBEKANNT, analyse: true, hilfe: p.art === 'persoenlich' ? M.T.NETZ.hilfe : null };
}
