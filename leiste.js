// DK Coach: Navigationsleiste im Kundenbereich (02.01.2027), Aussehen in kunde.css (Teil 3).
// leiste({ h, ziele }) baut die Leiste einmal am Ende von <body> und ändert danach nur, was sich geändert hat: kein Neubau, kein Flackern, der Fokus bleibt.
// ziele = [{ id, wort, name, aktuell: false | 'page' | 'true', tun }] in der Reihenfolge Heute, Plan, Übungen, Statistik, Mehr. leisteWeg() nimmt sie weg (abgemeldet, Startseite, Analyse).
const NS = 'http://www.w3.org/2000/svg';
const FORMEN = {
  heute: [['rect', { x: 4, y: 5, width: 16, height: 15, rx: 2 }], ['path', { d: 'M8 3v4M16 3v4M4 10h16' }], ['circle', { cx: 12, cy: 15, r: 1.6 }]],
  plan: [['rect', { x: 5, y: 3.5, width: 14, height: 17, rx: 2 }], ['path', { d: 'M9 8.5h6M9 12h6M9 15.5h4' }]],
  uebungen: [['circle', { cx: 12, cy: 5, r: 2 }], ['path', { d: 'M12 7v6M8 21l4-8 4 8M7 10l5 1 5-1' }]],
  statistik: [['path', { d: 'M4 20h16M5 16l4.2-4.6 3.3 3 6.5-7.4' }], ['circle', { cx: 19, cy: 7, r: 1.6 }]],
  mehr: [['circle', { cx: 5.5, cy: 12, r: 1.4 }], ['circle', { cx: 12, cy: 12, r: 1.4 }], ['circle', { cx: 18.5, cy: 12, r: 1.4 }]]
};
function symbol(id) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  (FORMEN[id] || FORMEN.mehr).forEach(([art, werte]) => {
    const teil = document.createElementNS(NS, art);
    Object.entries(werte).forEach(([k, v]) => teil.setAttribute(k, v));
    svg.append(teil);
  });
  return svg;
}
let nav = null, reihe = '';
const teile = new Map();   // id → { knopf, wort, tun }: der Tipp nimmt immer das zuletzt übergebene tun

export function leiste({ h, ziele }) {
  const neu = ziele.map((z) => z.id).join(' ');
  if (!nav) nav = h('nav', { class: 'kn-leiste', 'aria-label': 'Hauptnavigation' });
  if (neu !== reihe) {
    reihe = neu; teile.clear();
    nav.replaceChildren(...ziele.map((z) => {
      const wort = h('span', { text: z.wort }), teil = { wort, tun: z.tun };
      teil.knopf = h('button', { type: 'button', 'data-ziel': z.id, onclick: (e) => teil.tun && teil.tun(e) }, symbol(z.id), wort);
      teile.set(z.id, teil);
      return teil.knopf;
    }));
  }
  ziele.forEach((z) => {
    const t = teile.get(z.id), jetzt = z.aktuell === true ? 'page' : z.aktuell || '';
    t.tun = z.tun;
    if (t.wort.textContent !== z.wort) t.wort.textContent = z.wort;
    // Vorgelesen wird der Name nur, wenn er das sichtbare Wort enthält (sonst findet die Sprachsteuerung den Knopf nicht)
    const name = z.name && z.name !== z.wort ? (z.name.includes(z.wort) ? z.name : z.wort + ', ' + z.name) : '';
    if ((t.knopf.getAttribute('aria-label') || '') !== name) { if (name) t.knopf.setAttribute('aria-label', name); else t.knopf.removeAttribute('aria-label'); }
    if ((t.knopf.getAttribute('aria-current') || '') !== jetzt) { if (jetzt) t.knopf.setAttribute('aria-current', jetzt); else t.knopf.removeAttribute('aria-current'); }
  });
  if (!nav.isConnected) document.body.append(nav);
  return nav;
}
export function leisteWeg() { if (nav) nav.remove(); nav = null; reihe = ''; teile.clear(); }
