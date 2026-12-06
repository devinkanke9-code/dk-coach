// DK Coach — „Frag DK“ auf der 3D-Figur (06.12.2026).
// Devin: „du drückst auf die Erklärung … dann kannst du ihm Fragen stellen … er zeigt auch wirklich auf der 3D-Figur … dass es ein 9-jähriges Kind nutzen könnte“.
// 1. Fragen zum Antippen: Antworten aus den geprüften Texten der Übung (coach.js → fragePunkte). Die Figur zeigt, der Pfeil zeigt hin, die Stimme spricht.
// 2. Eigene Frage: eine kleine KI läuft auf dem Handy (WebLLM mit WebGPU, Llama 3.2 1B; Devin wählte „Kleine KI im Handy“).
//    Einmal laden (knapp 1 GB, nur nach Ja), danach offline. Die Frage verlässt das Handy nicht.
//    Sie bekommt nur die Texte dieser Übung und strenge Regeln. Schmerz, Krankheit, Essen und Mittel fragt sie gar nicht erst, das geht an Devin.
//    Die Antwort zeigt die Figur Satz für Satz (coach.js → kiPunkte). Ohne WebGPU gibt es die eigene Frage nicht, die Antipp-Fragen gehen immer.
import { FRAGEN, fragePunkte, kiPunkte } from './coach.js';

const MODELL = { f16: 'Llama-3.2-1B-Instruct-q4f16_1-MLC', f32: 'Llama-3.2-1B-Instruct-q4f32_1-MLC' };
const LIB = { f16: 'Llama-3.2-1B-Instruct-q4f16_1_cs1k-webgpu.wasm', f32: 'Llama-3.2-1B-Instruct-q4f32_1_cs1k-webgpu.wasm' };
const K_GELADEN = 'dk_ki_sprache';   // merkt sich nur, dass das Modell schon einmal ganz geladen wurde (dann ohne Rückfrage)

// Was die kleine KI nie beantwortet: Das gehört zu Devin (Schmerz, Krankheit) oder ist in der App verboten (Essen mit Zahlen, Mittel).
const ZU_DEVIN = /schmerz|\bweh\b|tut weh|verletz|stech|knack|taub|kribbel|schwindel|übel|herz|brust ?druck|atemnot|luft ?not|arzt|ärzt|medikament|tablette|schwanger|operation|\bop\b|bandscheib|entzünd|krank|fieber|blut|zucker|diabet|asthma|reha|physio|bruch|gebrochen|zerr|riss/i;
const VERBOTEN = /kalorie|kcal|diät|abnehm|ernähr|essen|eiweiß|protein|kreatin|supplement|whey|pulver|steroid|anabol|spritze|testo|doping|fatburner|booster/i;
// Steht so etwas in der Antwort, wird sie nicht gezeigt
const NICHT_IN_ANTWORT = /kalorie|kcal|diät|steroid|anabol|testo|medikament|tablette|diagnose|bandscheibenvorfall|operation/i;

export function kiMoeglich() { return typeof navigator !== 'undefined' && !!navigator.gpu; }
let ENGINE = null, LAEDT = null;
async function variante() {
  try { const a = await navigator.gpu.requestAdapter(); return a && a.features && a.features.has('shader-f16') ? 'f16' : 'f32'; } catch (e) { return 'f32'; }
}
// Lädt Bibliothek und Modell. fort(0…1, text) meldet den Stand. Prüfungen können window.__dkKiTest setzen (Engine-Attrappe ohne Netz und GPU).
export function kiLaden(fort) {
  if (ENGINE) return Promise.resolve(ENGINE);
  if (LAEDT) return LAEDT;
  LAEDT = (async () => {
    if (window.__dkKiTest) { ENGINE = window.__dkKiTest; return ENGINE; }
    const v = await variante(), id = MODELL[v];
    const w = await import('./ki/sprache/web-llm.js');
    const roh = w.prebuiltAppConfig.model_list.find((m) => m.model_id === id);
    if (!roh) throw new Error('Modell fehlt');
    const eintrag = Object.assign({}, roh, { model_lib: new URL('ki/sprache/' + LIB[v], location.href).href, overrides: Object.assign({}, roh.overrides, { context_window_size: 2048 }) });
    ENGINE = await w.CreateMLCEngine(id, { appConfig: { model_list: [eintrag] }, initProgressCallback: (r) => { if (fort) fort(+r.progress || 0, String(r.text || '')); } });
    try { localStorage.setItem(K_GELADEN, '1'); } catch (e) { /* egal */ }
    return ENGINE;
  })().catch((e) => { LAEDT = null; ENGINE = null; throw e; });
  return LAEDT;
}
const schonGeladen = () => { try { return localStorage.getItem(K_GELADEN) === '1'; } catch (e) { return false; } };

// Nur Fakten dieser Übung, kurze einfache Sätze, je Satz ein Körperteil (damit die Figur hinzeigen kann)
function systemText(d) {
  const liste = (a) => (a || []).slice(0, 6).map((x) => '- ' + x).join('\n') || '- (nichts)';
  return 'Du bist Coach DK, ein freundlicher Fitness-Trainer in der App von Devin Kanke. Du erklärst nur die Übung „' + (d.n || 'Übung') + '“.\n' +
    'Antworte auf Deutsch in ganz einfachen Worten, so dass ein Kind mit 9 Jahren und ein Opa mit 70 es verstehen. Sprich den Nutzer mit du an.\n' +
    'Höchstens 4 kurze Sätze. Jeder Satz nennt ein Körperteil (zum Beispiel Füße, Knie, Hüfte, Rücken, Bauch, Schultern, Arme, Hände, Kopf) und sagt, was es tun soll.\n' +
    'Nutze nur diese Fakten. Erfinde nichts dazu. Keine Zahlen zu Kalorien oder Gewicht, keine Diagnosen, keine Medikamente, keine Nahrungsergänzung.\n' +
    'Wenn die Frage nicht zu dieser Übung passt oder du es nicht weißt, antworte genau: Das weiß ich nicht sicher. Frag am besten Devin.\n' +
    'So geht es:\n' + liste(d.t) + '\nTypische Fehler:\n' + liste(d.f) + '\nVorsicht:\n' + liste(d.v);
}
export function kiVorpruefung(frage) {
  if (ZU_DEVIN.test(frage)) return 'devin';
  if (VERBOTEN.test(frage)) return 'verboten';
  return '';
}
export function kiSauber(antwort) {
  const t = String(antwort || '').replace(/\s+/g, ' ').trim();
  if (!t || NICHT_IN_ANTWORT.test(t)) return 'Das weiß ich nicht sicher. Frag am besten Devin.';
  const saetze = t.match(/[^.!?]+[.!?]?/g) || [t];
  return saetze.slice(0, 4).join(' ').trim();
}
async function kiFragen(d, frage, neu) {
  const e = await kiLaden();
  const antwort = await e.chat.completions.create({ messages: [{ role: 'system', content: systemText(d) }, { role: 'user', content: frage.slice(0, 300) }],
    temperature: 0.2, max_tokens: 170, stream: true });
  let text = '';
  for await (const teil of antwort) { const x = teil && teil.choices && teil.choices[0] && teil.choices[0].delta ? teil.choices[0].delta.content || '' : ''; if (x) { text += x; if (neu) neu(text); } }
  return kiSauber(text);
}

/* ---------- Die Karte auf der Figur ----------
   api von buehne.js: d (Übung), zeigen(k, s) (Figur erklärt diese Punkte), langsam() (Bewegung langsam), zu() (Karte schließen).
   o von app.js: h, frage(text) (Nachricht an Devin), textPruefen(text) (Wächter Essstörung). */
export function fragKarte(api, o) {
  const h = o.h, d = api.d;
  const inhalt = h('div', { class: 'fd-inhalt' });
  const karte = h('div', { class: 'fd-karte', role: 'dialog', 'aria-label': 'Frag DK' },
    h('div', { class: 'fd-kopf' }, h('b', { text: 'Frag DK' }), h('button', { class: 'eb-knopf', type: 'button', 'aria-label': 'Schließen', text: '✕', onclick: () => api.zu() })),
    inhalt);
  const devinKnopf = (text) => o.frage ? h('button', { class: 'knopf fd-devin', type: 'button', onclick: () => { api.zu(); o.frage('Frage zu „' + (d.n || 'Übung') + '“: ' + (text || '')); }, text: 'Devin fragen' }) : null;
  function start() {
    const fragen = FRAGEN.map((f) => ({ f, p: fragePunkte(d, f.id) })).filter((x) => x.p.k.length);
    inhalt.replaceChildren(
      h('p', { class: 'fd-frage', text: 'Was willst du wissen? Tipp drauf.' }),
      h('div', { class: 'fd-wahl' },
        fragen.map(({ f, p }) => h('button', { class: 'fd-knopf', type: 'button', onclick: () => api.zeigen(p.k, p.s) }, f.text)),
        api.langsam ? h('button', { class: 'fd-knopf', type: 'button', onclick: () => { api.langsam(); api.zu(); } }, 'Zeig es langsam') : null),
      h('button', { class: 'knopf haupt fd-eigen', type: 'button', onclick: eigen }, '✎ Eigene Frage stellen'));
  }
  function zurueck() { return h('button', { class: 'knopf text fd-zurueck', type: 'button', onclick: start, text: '‹ Zurück zu den Fragen' }); }
  function eigen() {
    if (!kiMoeglich()) {
      inhalt.replaceChildren(h('p', { text: 'Eigene Fragen gehen auf diesem Handy noch nicht. Tipp eine der Fragen an oder schreib Devin.' }), devinKnopf(''), zurueck());
      return;
    }
    if (ENGINE || schonGeladen()) return fragFeld();
    inhalt.replaceChildren(
      h('p', { text: 'Für eigene Fragen lädt DK einmal eine kleine KI auf dein Handy. Das sind knapp 1 GB, am besten im WLAN. Danach geht es auch ohne Internet, und deine Fragen bleiben auf dem Handy.' }),
      h('div', { class: 'fd-zeile' }, h('button', { class: 'knopf haupt', type: 'button', onclick: laden, text: 'Ja, laden' }), zurueck()));
  }
  function laden() {
    const balken = h('i'), stand = h('p', { class: 'leise klein', role: 'status', text: 'Startet …' });
    inhalt.replaceChildren(h('p', { text: 'Die KI lädt. Lass die App dabei offen.' }), h('div', { class: 'fd-balken' }, balken), stand, zurueck());
    kiLaden((x) => { balken.style.width = Math.round(x * 100) + '%'; stand.textContent = Math.round(x * 100) + ' %'; })
      .then(() => { if (karte.isConnected) fragFeld(); })
      .catch(() => { if (!karte.isConnected) return; inhalt.replaceChildren(h('p', { text: 'Das Laden hat nicht geklappt. Prüf das Internet und versuch es nochmal, oder frag Devin.' }), h('div', { class: 'fd-zeile' }, h('button', { class: 'knopf', type: 'button', onclick: laden, text: 'Nochmal' }), devinKnopf('')), zurueck()); });
  }
  function fragFeld(vorher) {
    const feld = h('textarea', { class: 'eingabe fd-feld', rows: '2', maxlength: '300', 'aria-label': 'Deine Frage an DK', placeholder: 'Zum Beispiel: Wie weit muss ich runtergehen?' });
    if (vorher) feld.value = vorher;
    const los = h('button', { class: 'knopf haupt', type: 'button', text: 'Fragen' });
    los.addEventListener('click', () => { const f = feld.value.trim(); if (f.length < 3) { feld.focus(); return; } fragen(f); });
    feld.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); los.click(); } });
    inhalt.replaceChildren(h('p', { class: 'fd-frage', text: 'Was willst du zu „' + (d.n || 'der Übung') + '“ wissen?' }), feld, h('div', { class: 'fd-zeile' }, los, zurueck()),
      h('p', { class: 'leise klein fd-hinweis', text: 'Kleine KI auf deinem Handy (Llama 3.2 von Meta). Sie kann sich irren. Im Zweifel frag Devin.' }));
    setTimeout(() => { try { feld.focus({ preventScroll: true }); } catch (e) { /* alt */ } }, 50);
  }
  function fragen(f) {
    if (o.textPruefen) o.textPruefen(f);   // Wächter Essstörung (B43) wie bei jeder Nachricht an Devin
    const vor = kiVorpruefung(f);
    if (vor) {
      inhalt.replaceChildren(h('p', { text: vor === 'devin' ? 'Das klärst du bitte mit Devin. Hast du Schmerzen, hör mit der Übung auf.' : 'Dazu sprechen wir persönlich. Schreib Devin.' }),
        devinKnopf(f), zurueck());
      return;
    }
    const text = h('p', { class: 'fd-antwort', role: 'status', text: 'DK denkt nach …' });
    inhalt.replaceChildren(h('p', { class: 'fd-du', text: f }), text, zurueck());
    kiFragen(d, f, (t) => { text.textContent = t; })
      .then((a) => {
        if (!karte.isConnected) return;
        text.textContent = a;
        const k = kiPunkte(a, d), weiss = !/weiß ich nicht sicher/.test(a);
        inhalt.replaceChildren(h('p', { class: 'fd-du', text: f }), text,
          h('div', { class: 'fd-zeile' }, weiss && k.length ? h('button', { class: 'knopf haupt', type: 'button', onclick: () => api.zeigen(k, 0), text: 'An der Figur zeigen' }) : devinKnopf(f),
            h('button', { class: 'knopf', type: 'button', onclick: () => fragFeld(), text: 'Noch eine Frage' })),
          zurueck(), h('p', { class: 'leise klein fd-hinweis', text: 'Kleine KI auf deinem Handy. Sie kann sich irren. Im Zweifel frag Devin.' }));
      })
      .catch(() => { if (karte.isConnected) inhalt.replaceChildren(h('p', { text: 'Gerade ging das nicht. Versuch es nochmal oder frag Devin.' }), h('div', { class: 'fd-zeile' }, h('button', { class: 'knopf', type: 'button', onclick: () => fragFeld(f), text: 'Nochmal' }), devinKnopf(f)), zurueck()); });
  }
  start();
  return karte;
}
