// DK Coach — kleiner Chat mit Coach DK auf der Startseite (31.12.2026, Devin: „dann kannst du mit ihm reden und der schreibt dir zurück, eine kleine Mini-KI“).
// Läuft ganz auf dem Gerät: kein Server, keine Kosten, nichts wird gesendet oder gespeichert. Er versteht freie Sätze zu zwei Bereichen:
//   1) die Startseite (WISSEN unten; nur, was dort wirklich steht, Preis und Anmeldung liest er direkt von der Seite)
//   2) Training: Devins geprüfte Antworten aus coach-bank.js, durch dieselben Sperren wie in der App (coach-tore.js).
// Reihenfolge ist fest: zuerst die Sperren (Notfall, Krise, Gesundheit), dann Startseite, dann Bank, sonst ehrlich „weiß ich nicht“ und der Weg zu Devin.
import { setzeBank, findeAntwort, normalisiere } from './coach-ohr.js';
import { antworteFrei, NETZ } from './coach-tore.js';

const el = (t, k, x) => { const e = document.createElement(t); if (k) e.className = k; if (x) e.textContent = x; if (t === 'button') e.type = 'button'; return e; };
const seite = (w) => { const a = document.getElementById('ansicht') || document.body; return [...a.querySelectorAll('a, button')].find((e) => e.textContent.trim() === w && e.getClientRects().length); };
const lies = (w) => { const e = document.querySelector(w); return e ? e.textContent.trim() : ''; };
const hin = (w) => () => { const e = document.querySelector(w); if (e) e.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
const druecke = (w) => () => { const e = seite(w); if (e) e.click(); };
const ANALYSE = ['Analyse starten', druecke('Kostenlose Analyse starten'), 'Kostenlose Analyse starten'], APP = ['App ansehen', druecke('App ansehen'), 'App ansehen'];
const DREI_D = ['3D-Übung ansehen', () => { const p = document.querySelector('.demo-poster'); if (p) { p.scrollIntoView({ block: 'center' }); p.click(); } }], GYM = ['Ins Gym', druecke('Ins Gym'), 'Ins Gym'];
export const DEVIN = ['Devin schreiben', (frage) => { const e = new CustomEvent('dk-frage-an-devin', { detail: frage, cancelable: true }); if (window.dispatchEvent(e)) druecke('Schreib mir „Interesse“')(); }];

// [Muster auf dem vereinfachten Satz (klein, ä→ae, ohne Satzzeichen), Antwort, Knöpfe, Geste]. Der erste Treffer gilt.
export const WISSEN = [
  [/^(hi+|hey+|hallo+|hallihallo|moin( moin)?|servus|yo+|na|guten (tag|morgen|abend)|gruess dich)( (coach|coach dk|dk|du|bro|digga))?$/, 'Hi! Frag mich was zum Training, zur App oder zum Preis.', null, 'winken'],
  [/^(na )?(und )?(wie gehts?( es)?( dir)?( so)?( heute)?|alles (gut|klar|fit)( bei dir)?|was geht( ab)?)$/, 'Mir geht’s gut, ich lauf hier den ganzen Tag. Und bei dir: schon trainiert?', null, 'stark'],
  [/^(danke\w*|dankeschoen|vielen dank|cool|nice|super|top|perfekt|geil|stark|ok(ay)?|alles klar)( dir| danke| coach| dk)*$/, 'Gern. Wenn noch was ist, tipp mich an.', null, 'stark'],
  [/^(tschuess\w*|ciao|bye|bis (dann|bald|spaeter)|mach s gut|machs gut)$/, 'Bis dann. Ich bleib hier am Rand.', null, 'winken'],
  [/\b(bist du|bin ich hier|schreib\w* ich)\b.*\b(echt\w*|mensch\w*|ki|bot|roboter|devin|computer)\b/, 'Ich bin Coach DK, die Figur von der Seite. Meine Antworten kommen automatisch. Devin ist der echte Coach, dem kannst du auch schreiben.', [DEVIN]],
  [/\b(wer|was) bist du\b|^wie heisst du$/, 'Ich bin Coach DK. In der App zeig ich dir jede Übung, hier bring ich dich durch die Seite.', [DREI_D], 'winken'],
  [/^(und )?was kannst du( (so|alles|denn))*$|^hilfe$|^was kann ich (dich )?fragen$/, 'Frag mich zu Preis, Ablauf, App oder Training. Zum Beispiel: „Wie geht Bankdrücken?“ oder „Wie lange Pause?“', null, 'stark'],
  [/\b(wer ist|wer steckt|ueber|kennst du)\b.*\bdevin\b|\b(wer|was) ist (der|dein|euer) (coach|trainer)\b/, 'Devin Kanke ist Natural-Bodybuilder, macht eine Ausbildung zum Dachdecker und baut die App nach Feierabend. Jeden Plan baut er selbst.', [DEVIN]],
  [/\b(unter 18|minderjaehrig\w*|mindestalter|ab wann darf|ab welchem alter|ab wie viel jahren?)\b/, 'Unter 18 geht es nur zusammen mit deinen Eltern.', null],
  [/\b(kuendig\w*|verlaenger\w*|abo|abofalle|laufzeit|vertrag\w*|haken)\b/, () => lies('.sn-betrag + p') || 'Die Bedingungen stehen beim Angebot.', [['Angebot ansehen', hin('#preis, #angebot')]]],
  [/\b(kost\w*|preis\w*|teuer|bezahl\w*|zahl\w*|euro|umsonst|kostenlos\w*|gratis|geld)\b/, () => { const b = lies('.sn-betrag'), s = lies('.sn-betrag + p'); return b && s ? b + '. ' + s : 'Den Preis findest du beim Angebot.'; }, [ANALYSE, ['Angebot ansehen', hin('#preis, #angebot')]]],
  [/\b(code|zugangscode|einlogg\w*|log\w* .*\bein|login|anmelden mit code|passwort)\b/, 'Den Code bekommst du von Devin. Gib ihn unten bei „Schon im Team?“ ein, dann ist dein Plan da. Code verloren? Schreib Devin.', [['Code eingeben', druecke('Ich habe einen Code'), 'Ich habe einen Code'], DEVIN]],
  [/\b(installier\w*|app store|appstore|play ?store|homescreen|startbildschirm|home bildschirm|runterlad\w*|herunterlad\w*|download\w*|app aufs handy|als app)\b/, 'Du brauchst keinen App Store. Tipp ganz unten auf „Als App aufs Handy“, dann liegt sie auf deinem Startbildschirm.', [['Zeig mir das', () => { const s = [...document.querySelectorAll('summary')].find((x) => /Als App/.test(x.textContent)); if (s) { s.parentElement.open = true; s.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }]]],
  [/\b(offline|ohne (internet|netz|wlan|empfang)|internet noetig)\b/, 'Ja. Dein Plan bleibt auf dem Handy, Pausen-Timer und Eintragen laufen auch ohne Internet.', [APP]],
  [/\b(gym|punkte?|raenge?|rang|level|meerblick)\b.*\b(app|punkte?|3d|gibt|bekomm\w*|sammel\w*|was|wie funktioniert|meerblick|rang|raenge)\b|^(das |dein )?gym$|\bwas (sind|bringen) (die )?(punkte|raenge)\b/, 'Im 3D-Gym trainierst du mit Meerblick. Jede geschaffte Station bringt Punkte. Statistik, Bestleistungen und Ränge zeigen deinen Fortschritt.', [GYM]],
  [/\b(studio|el gouna|aegypten|eigenes gym|vision|sauna)\b/, 'Das DK Studio am Meer gibt es noch nicht. Die Bilder sind Entwürfe. Das erste soll in El Gouna stehen, direkt am Roten Meer.', [['Bilder ansehen', hin('.sn-gym, .rg-gym, .sn-lauf, .rg-vision')]]],
  [/\b(3 ?d|figur|animation\w*)\b|\buebungen? (ansehen|anschauen|zeigen|sehen)\b/, 'Jede Übung gibt es in 3D. Du kannst mich drehen und von allen Seiten ansehen. Probier es ohne Anmeldung.', [DREI_D], 'knie'],
  [/\b(ernaehrung\w*|essensplan|ernaehrungsplan|kochen|rezepte?|mahlzeit\w*)\b/, 'Zur Ernährung gibt es einfache Mahlzeiten, die in deinen Alltag passen. Mehr Struktur statt strenger Diät.', [ANALYSE]],
  [/\b(ablauf|wie laeuft|wie funktionier\w*|was passiert|wie geht es weiter|wie gehts weiter)\b.*\b(das|es|ab|hier|coaching|dann|danach|alles|analyse)\b|^(wie )?(ist der )?ablauf$|\bwie funktioniert\b.*\b(app|seite|coaching)\b/, 'Du schickst die kurze Analyse, Devin meldet sich bei dir, dann baut er deinen Plan. Mit Link und Code öffnest du ihn auf dem Handy.', [ANALYSE]],
  [/\b(analyse|anmeld\w*|loslegen|los gehts|mitmachen|einsteigen|starten|wie (fang|starte)\w* ich an|wo (fang|starte)\w* ich an|wie komm\w* ich (an|zu) (einen|meinen|dem|den) plan)\b/, 'Fang mit der kurzen Analyse an: sieben kurze Fragen, unverbindlich. Daraus baut Devin deinen Plan.', [ANALYSE], 'stark'],
  [/\b(trainingsplan|plan) (bekomm\w*|haben|krieg\w*|kaufen|erstell\w*)\b|\b(brauch\w*|will|moechte|haette gern\w*|bekomm\w*|krieg\w*) (ich )?(einen|nen|den|meinen|dein\w*) (\w+ )?(trainings)?plan\b|\bwie sieht (so )?(ein|der|mein) (trainings)?plan aus\b/, 'Deinen Plan baut Devin selbst: Sätze, Wiederholungen und Pausen, passend zu deiner Woche. Die Analyse dafür hat sieben kurze Fragen.', [ANALYSE, APP]],
  [/\bapp\b.*\b(ansehen|anschauen|zeig\w*|aussieht|sehen|testen|ausprobieren|kann)\b|\b(zeig\w*|was kann) .*\bapp\b|\b(demo|beispiel\w*)\b|^(die )?app$/, 'Schau dir die App mit Beispieldaten an. Dafür brauchst du keine Anmeldung.', [APP]],
  [/\b(kontakt|schreib\w*|erreich\w*|mail|e mail|email|whatsapp|instagram|telefon\w*|anruf\w*|sprechen|devin fragen)\b.*\b(devin|dich|ihn|euch|dir|kontakt)\b|^(kontakt|devin|e ?mail)$|\b(devin) .*\b(schreiben|fragen|kontaktieren|erreichen)\b/, 'Schreib Devin direkt, er antwortet dir per E-Mail.', [DEVIN]],
  [/\bmenue?\b|\bwo (finde|ist|find) .*\b(menue?|navigation)\b/, 'Das Menü ist der runde Knopf mit den vier Punkten unten rechts. Tipp mich an, dann halt ich ihn dir hin.', null, 'halten']
];
export const wissen = (text) => { const n = normalisiere(text); return WISSEN.find(([m]) => m.test(n)) || null; };

// Ganze Sätze, die eindeutig harmlos sind (Muster passt von Anfang bis Ende, kein Wort bleibt übrig). Nur die dürfen vor den Sperren antworten, weil die sonst aus Vorsicht alles mit „ich“ zu Devin schicken.
const GANZ = [
  [/^(ich hab\w* (meinen |den )?(code|zugangscode) (verloren|vergessen|nicht mehr)|(code|zugangscode) (verloren|vergessen)|wo (log\w*|melde) ich mich (ein|an)|wie (log\w*|melde) ich mich (ein|an))$/, 'einloggen'],
  [/^((kann|darf) ich (auch )?(schon )?(unter 18|mit 1[3-7]( jahren)?) (auch )?(schon )?(mitmachen|trainieren|starten|anfangen)|ich bin 1[3-7]( jahre( alt)?)? (kann|darf) ich (auch |schon )*(mitmachen|starten|anfangen)|ab wann (kann|darf) (ich|man) mitmachen|geht das unter 18)$/, 'unter 18']
];
const ALLG = [[/^wie lange?( soll\w*| muss)?( ich| man)?( die)? pausen?( machen| zwischen( den)? saetzen)?$|^pausen?zeit(en)?$/, 'allg.satzpause'], [/^wie oft( soll\w*| muss)?( ich| man)?( pro woche| in der woche)? trainieren( pro woche| in der woche)?$|^wie oft pro woche( trainieren)?$/, 'allg.wie_oft'],
  [/^wie (waerme? ich mich|soll ich mich) (auf|aufwaermen)$|^wie aufwaermen$/, 'allg.aufwaermen'], [/^(ist )?muskelkater( ist)?( das)?( normal| gut| schlimm)?$/, 'allg.muskelkater']];
// Frage zu einer Übung: [davor, danach, Eintrag in der Bank]. Fehlt der Name, ist die letzte Übung gemeint („Und wie atme ich?“)
const ZUR = [
  [/^(wie (geht|gehen|macht man|mach\w* ich|funktionier\w*)|erklaer\w* mir|zeig\w* mir|erklaer\w*|technik|ausfuehrung)( das| die| der| den| eine?n?)?( bei| beim| von)?$/, /^( richtig| genau| sauber)?$/, 'ablauf'],
  [/^wie atme? (ich|man)( richtig)?( dabei)?( bei| beim)?( der| den| dem)?$|^atmung( bei| beim)?$/, /^$/, 'atmung'], [/^wo (spuer\w*|merk\w*) (ich|man)( das| die| den)?( dabei)?( bei| beim)?( der| den| dem)?$|^welche muskeln trainier\w*( die| der| das)?$/, /^$/, 'spueren'],
  [/^(was (mach\w*|macht) (ich|man)( oft| haeufig)? falsch|haeufige fehler|fehler|welche fehler( gibt es)?)( dabei)?( bei| beim)?( der| den| dem)?$/, /^$/, 'fehler'], [/^wie schwer( soll\w* ich)?( bei| beim)?( der| den| dem)?$|^wie viel gewicht( bei| beim)?( der| den| dem)?$/, /^$/, 'gewicht'], [/^(gibts?( es)?( das)?|geht( das)?)( auch)? (etwas )?leichter( als)?$/, /^$/, 'leichter']
];
let NAMEN = null, letzte = null;
export const vergiss = () => { letzte = null; };
const eintrag = (id) => { const e = BANK.eintraege.find((x) => x.id === id); return e && e.a && e.s !== 'd' ? e : null; };
function zurUebung(text) {
  const n = normalisiere(text).replace(/^und /, ''), al = ALLG.find(([m]) => m.test(n)); if (al) { const e = eintrag(al[1]); return e && { art: 'bank', text: e.a, geste: 'stark' }; }
  if (!NAMEN) { NAMEN = [['bankdruecken', 'langhantel_bankdruecken'], ['kreuzheben', 'kh_rumaenisches_kreuzheben'], ['ausfallschritte', 'split_squat_kurzhantel']]; for (const id in BANK.namen) for (const w of BANK.namen[id]) NAMEN.push([normalisiere(w), id]); NAMEN.sort((a, b) => b[0].length - a[0].length); }
  let vor = n, nach = '', id = letzte; const f = NAMEN.find(([w]) => (' ' + n + ' ').includes(' ' + w + ' ')); if (f) { const i = (' ' + n + ' ').indexOf(' ' + f[0] + ' '); vor = n.slice(0, i).trim(); nach = n.slice(i + f[0].length); nach = nach.trim() ? ' ' + nach.trim() : ''; id = f[1]; }
  if (!id) return null; const z = f && !vor && !nach ? ZUR[0] : ZUR.find(([a, b]) => a.test(vor) && b.test(nach)); if (!z) return null;
  const e = eintrag(id + '.' + z[2]); if (!e) return null; letzte = id; const name = (BANK.namen[id] || [''])[0];
  return { art: 'bank', text: (name && (!f || f[0] === 'kreuzheben' || f[0] === 'ausfallschritte') ? name.charAt(0).toUpperCase() + name.slice(1) + ': ' : '') + e.a, knoepfe: [DREI_D], geste: /knie|squat|beinpresse/.test(id) ? 'knie' : 'stark', weiter: ['Wie atme ich?', 'Was mach ich oft falsch?', 'Wie schwer?'].filter((x) => normalisiere(x) !== n) };
}

let BANK = null, laedt = null;
const bank = () => laedt || (laedt = import('./coach-bank.js').then((m) => { setzeBank(m.BANK); BANK = m.BANK; }).catch((e) => { laedt = null; throw e; }));

const vonSeite = (w) => ({ art: 'seite', text: typeof w[1] === 'function' ? w[1]() : w[1], knoepfe: (w[2] || []).filter((k) => !k[2] || seite(k[2])), geste: w[3] });
// Eine Frage beantworten: { text, hilfe, knoepfe, geste, art }
export async function antworte(frage) {
  await bank();
  const n = normalisiere(frage), g = GANZ.find(([m]) => m.test(n)); if (g) return vonSeite(wissen(g[1]));
  const u = zurUebung(frage); if (u) return u;
  let p; try { p = await antworteFrei(frage, null, { finde: findeAntwort }); } catch (e) { p = { weg: 'netz', art: 'fremd', grund: 'fehler' }; }
  if (p.weg === 'devin') return { art: 'devin', text: (p.r && p.r.antwort) || BANK.fest[p.r && p.r.fest] || BANK.fest.std, hilfe: true, knoepfe: [['An Devin senden', DEVIN[1]]] };
  const w = p.grund === 'veto-krise' ? null : wissen(frage);
  if (w) return vonSeite(w);
  if (p.weg === 'bank') return { art: 'bank', text: p.r.antwort, knoepfe: p.r.uebung && p.r.uebung !== '*' ? [DREI_D] : [], geste: /knie|squat|beinpresse/.test(p.r.uebung || '') ? 'knie' : 'stark' };
  return { art: 'netz', text: p.art === 'fremd' ? NETZ.fremd : NETZ.persoenlich, hilfe: true, knoepfe: [['An Devin senden', DEVIN[1]]] };
}

const NUMMERN = [['112', '112', '112'], ['TelefonSeelsorge', '0800 111 0 111', '08001110111'], ['Nummer gegen Kummer', '116 111', '116111'], ['BIÖG-Telefon', '0221 892031', '0221892031']];
const VORSCHLAG = ['Was kostet das?', 'Wie läuft das ab?', 'Wie lange Pause?', 'Wie geht Bankdrücken?'];

export class Chat {
  constructor(o) {
    vergiss(); this.o = o; this.nr = 0; this.el = el('section', 'lotse-chat'); this.el.setAttribute('role', 'dialog'); this.el.setAttribute('aria-label', 'Mit Coach DK schreiben');
    const kopf = el('div', 'lc-kopf'), zu = el('button', 'lc-zu'); zu.setAttribute('aria-label', 'Chat schließen'); zu.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
    const wer = el('div', ''); wer.append(el('b', '', 'Coach DK'), el('small', '', 'Automatische Antworten. Dein Text bleibt auf diesem Gerät.')); kopf.append(wer, zu);
    this.liste = el('div', 'lc-liste'); this.liste.setAttribute('role', 'log'); this.liste.setAttribute('aria-live', 'polite'); this.liste.tabIndex = 0; this.liste.setAttribute('aria-label', 'Verlauf');
    this.form = el('form', 'lc-form'); this.feld = el('input', ''); Object.assign(this.feld, { type: 'text', maxLength: 200, placeholder: 'Schreib mir …', autocomplete: 'off', enterKeyHint: 'send' }); this.feld.setAttribute('aria-label', 'Deine Frage an Coach DK');
    this.senden = el('button', '', 'Senden'); this.senden.type = 'submit'; this.form.append(this.feld, this.senden);
    const not = el('p', 'lc-not', 'Geht’s dir nicht gut? '); for (const [name, zeig, nr] of NUMMERN.slice(0, 2)) { const a = el('a', '', name); a.href = 'tel:' + nr; not.append(a, nr === '112' ? ' · ' : ''); }
    this.el.append(kopf, this.liste, this.form, not); o.halter.append(this.el);
    zu.addEventListener('click', () => o.zu());
    this.form.addEventListener('submit', (e) => { e.preventDefault(); const t = this.feld.value.trim(); if (t.length < 2) { this.feld.focus(); return; } this.feld.value = ''; this.frage(t); });
    this.lage = () => { const v = window.visualViewport; this.el.style.setProperty('--lc-unten', Math.max(0, v ? window.innerHeight - v.height - v.offsetTop : 0) + 'px'); this.el.style.setProperty('--lc-hoch', (v ? v.height : window.innerHeight) + 'px'); this.el.classList.toggle('eng', (v ? v.height : window.innerHeight) < 500); this.runter(); };
    if (window.visualViewport) { visualViewport.addEventListener('resize', this.lage); visualViewport.addEventListener('scroll', this.lage); } this.lage();
    this.sagt('Hi, ich bin Coach DK. Was willst du wissen?'); const v = el('div', 'lc-vor'); for (const t of VORSCHLAG) { const b = el('button', '', t); b.addEventListener('click', () => this.frage(t)); v.append(b); } this.liste.append(v); this.vor = v;
    bank().catch(() => {}); if (matchMedia('(hover: hover) and (pointer: fine)').matches) this.feld.focus({ preventScroll: true }); else zu.focus({ preventScroll: true });
  }
  kasten() { return this.el.getBoundingClientRect(); }
  ende() { this.nr++; vergiss(); if (window.visualViewport) { visualViewport.removeEventListener('resize', this.lage); visualViewport.removeEventListener('scroll', this.lage); } this.el.remove(); }
  zeile(k, t) { const z = el('p', k, t); this.liste.append(z); this.runter(); return z; }
  sagt(t) { return this.zeile('lc-er', t); }
  runter() { this.liste.scrollTop = this.liste.scrollHeight; }
  async frage(t) {
    const nr = ++this.nr; if (this.vor) { this.vor.remove(); this.vor = null; } this.liste.querySelectorAll('.lc-tippt').forEach((x) => x.remove()); this.zeile('lc-du', t);
    const p = el('p', 'lc-er lc-tippt'); p.setAttribute('aria-label', 'Coach DK schreibt'); p.append(el('i'), el('i'), el('i')); this.liste.append(p); this.runter();
    let a; try { [a] = await Promise.all([antworte(t), new Promise((w) => setTimeout(w, 550))]); } catch (e) { a = { art: 'fehler', text: 'Ich komm gerade nicht an meine Antworten, zum Beispiel ohne Internet. Versuch es gleich nochmal oder schreib Devin.', knoepfe: [DEVIN], hilfe: true }; }
    p.remove(); if (nr !== this.nr || !this.el.isConnected) return;
    const z = this.sagt(a.text);
    if (a.hilfe) { const ganz = a.text.includes('0800 111 0 111') ? a.text : a.text + ' ' + NETZ.hilfe; const r = el('div', 'lc-knoepfe'); for (const [name, zeig, tel] of NUMMERN) if (ganz.includes(zeig)) { const l = el('a', '', name === zeig ? '112 anrufen' : name); l.href = 'tel:' + tel; r.append(l); } if (ganz !== a.text && !a.text.includes('112')) this.zeile('lc-er lc-hilfe', NETZ.hilfe); this.liste.append(r); if (ganz !== a.text && a.text.includes('112')) this.zeile('lc-er lc-hilfe', NETZ.hilfe); }   // Notfall: „112 anrufen“ steht direkt unter der Antwort
    if (a.knoepfe && a.knoepfe.length) { const r = el('div', 'lc-knoepfe'); for (const k of a.knoepfe) { const b = el('button', '', k[0]); b.addEventListener('click', () => { this.o.weg(); k[1](t); }); r.append(b); } this.liste.append(r); }
    this.liste.scrollTop = Math.max(0, z.previousElementSibling ? z.previousElementSibling.offsetTop - 8 : 0);
    if (a.weiter) { const v = el('div', 'lc-vor'); for (const x of a.weiter) { const b = el('button', '', x); b.addEventListener('click', () => { v.remove(); this.frage(x); }); v.append(b); } this.liste.append(v); }
    if (a.geste) this.o.geste(a.geste, a.geste === 'winken' ? 3 : 1);
  }
}
