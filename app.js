// DK Coach — Kunden-App. Läuft ohne Konto und offline.
// Der Plan kommt im Link vom Trainer, wird auf dem Handy gespeichert und nie an einen Server geschickt.
// Seit 29.10.2026: Link + Code (#z=…, verschlüsselt, mit Laufzeit), ohne Plan zuerst die Analyse. Alte Links (#p=…) gehen weiter.
// Aussehen und Abläufe wie die Kunden-Ansicht der Trainer-Seite (stil.css, gleiche Bausteine), dazu die 3D-Figur (buehne.js).
import { UEBUNGEN, STAND, ANALYSE, KONTAKT, SCHMERZ } from './daten.js';
import { buehne, standbilder } from './buehne.js';
import { erklaerPunkte, ART_NAME } from './coach.js';
import * as Bestleistung from './bestleistung.js';
import * as Rang from './rang.js';
import * as Status from './status.js';   // Status (18.11.2026): eigener Charakter mit Zahlen, Skins, wer im Gym trainiert
import * as Figurwahl from './figurwahl.js';   // Figur überall (23.11.2026): eine Wahl je Kunde für Gym, Station, Training und Übungen
import * as Essen from './essen.js';   // Essen (26.11.2026): Tagesplan mit Zählen, Teller und Ampel ohne Zählen, nur auf diesem Handy
import * as Gesund from './gesund.js';   // Gesundheits-Scan (26.11.2026): Ampel der letzten 7 Tage und Wochen-Check, nur auf diesem Handy
import { konfetti, sperre as konfettiSperre } from './konfetti.js';   // Konfetti (26.12.2026): klein nach einer Übung, groß am Ende, bei Bestleistung und neuem Rang
import * as Schutz from './schutz.js';   // A-Lizenz (Devin 01.12.2026): Tages-Check vor dem Training, Schmerz melden mit Pause der Stelle, Wächter Essstörung
import * as StartKnopf from './start-knopf.js';   // START-Knopf (15.12.2026, Devins Redesign): Startbereich auf „Heute“ für Kunden mit Plan
import * as BasicPlan from './basic-plan.js';   // B1 Basic-Plan (15.12.2026, Devins Redesign §13): fester leichter Plan für Besucher ohne Anmeldung
import * as Support from './support.js';   // Support (02.01.2027): Knopf in der Kopfleiste, im Training und im Gym
import * as Installieren from './installieren.js';   // Als App aufs Handy (26.12.2026): je Gerät der eine Weg, der dort geht
import * as PrRaum from './pr-raum.js';
import * as CoachRaum from './coach-raum.js';   // Coach DK im Raum (31.12.2026): füttern, Tages-Flamme, Erinnerung
import * as Spiel from './spiel.js';   // Punkte, Level und Serie fürs Gym (09.11.2026): nur Zahlen, nur auf diesem Handy
import * as CoachFrage from './coach-frage.js';   // Coach DK fragen (Pilot 07.12.2026): Schnellfragen und Tippen, Antwort mit Stimme und an der Figur, Gesundheit immer an Devin
import { EINSEITIG, IM_WECHSEL } from './seiten-daten.js';   // andere Seite zeigen (02.01.2027)
import { hilfe, hilfeWeg, hilfeAuf, hilfeZu } from './hilfe.js';   // Mini-Devin: Erste Schritte und feste Antworten (02.01.2027)
import { leiste as kundenLeiste, leisteWeg } from './leiste.js';   // Navigation Heute, Plan, Übungen, Statistik, Mehr (02.01.2027)
import * as LaufAnsicht from './lauf-ansicht.js';   // Lauf einschicken (04.12.2026): Screenshot der Lauf-App, 20 Punkte je km im Tagesdeckel, nur auf diesem Handy
import * as Statistik from './statistik.js';   // Dein Fortschritt (17.11.2026): Statistik aus den eigenen Trainings, nur auf diesem Handy
import * as Grafik from './statistik-grafik.js';   // Statistik (21.11.2026): Leucht-Graph, auch in der Trainer-Seite
import * as Steigerung from './steigerung.js';   // Steigerungs-Vorschlag (11.12.2026, Devins Fragekarte): Gewicht fürs nächste Training, rechnet nur
import { STEIGERUNG } from './steigerung-daten.js';   // Zahlen und Texte dazu aus regeln_training.json → progression.app_vorschlag (build.js)
for (const id of EINSEITIG) if (UEBUNGEN[id]) UEBUNGEN[id].zs = 1;   // buehne.js zeigt dann auch die andere Seite
for (const id of IM_WECHSEL) if (UEBUNGEN[id]) UEBUNGEN[id].zs = 2;   // wechselt von selbst, nur „Coach DK erklärt“ braucht den zweiten Schritt
const K = window.DKKompakt;   // kompakt.js: Code, Verschlüsselung, Analyse-Format (gleich wie in der Trainer-Seite)
// Nie in einer fremden Seite (13.11.2026): Steckt die App in einem Rahmen (iframe), zeigt sie nichts und startet nicht.
// Sonst könnte eine fremde Seite sie unsichtbar überdecken und den Kunden Knöpfe tippen lassen. Per <meta> lässt sich frame-ancestors nicht setzen.
if (window.top !== window.self) { document.documentElement.style.display = 'none'; throw new Error('DK Coach läuft nicht in einem fremden Rahmen'); }

/* ---------- Hilfen ---------- */
const $ = (s) => document.querySelector(s);
function h(tag, attrs, ...kinder) {
  const el = document.createElement(tag);
  let liste = Object.entries(attrs || {});
  // 31.12.2026: Bei Bildern kommt die Adresse zuletzt. Safari lädt sofort los, sobald src da ist: ohne loading="lazy" und in der falschen Größe, danach noch einmal in der richtigen
  if (tag === 'img') liste = liste.filter((x) => x[0] !== 'src' && x[0] !== 'srcset').concat(liste.filter((x) => x[0] === 'srcset'), liste.filter((x) => x[0] === 'src'));
  for (const [k, v] of liste) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v;
    else if (k === 'checked' || k === 'value') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kinder.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
  return el;
}
const speicher = {
  lies(k, std) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : std; } catch (e) { return std; } },
  schreib(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
};
// Knöpfe mit Rückmeldung (08.12.2026): knoepfe.js steht in index.html vor app.js (Ladekreis mit Haken, Halten, Schieben, Schütteln, Herz, Kopieren, grauer Knopf, Plus, Schalter)
const KN = window.DKKnopf;
function ansagen(t) {   // QA 25.11.2026 (Rolle 15): feste, unsichtbare Ansage-Fläche (gibt es schon vor der Meldung, darum wird sie gesprochen)
  let ansage = document.getElementById('ansage');
  if (!ansage) { ansage = h('div', { id: 'ansage', 'aria-live': 'polite', style: 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap' }); document.body.append(ansage); }
  ansage.textContent = ''; setTimeout(() => { ansage.textContent = t; }, 60);
  setTimeout(() => { if (ansage.textContent === t) ansage.textContent = ''; }, 8000);   // 26.12.2026: alte Ansagen bleiben nicht auf der Seite stehen
}
function toast(t) {
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  ansagen(t);   // QA 25.11.2026 (Rolle 15)
  const el = h('div', { class: 'toast', 'aria-hidden': 'true', text: t }); document.body.append(el);
  setTimeout(() => el.remove(), 2600);
}
const bereich = (r, e) => !r ? '' : (r[0] === r[r.length - 1] ? String(r[0]) : r[0] + '–' + r[r.length - 1]) + (e === 'sek' ? ' s' : '');
const auf15 = (x) => Math.max(15, Math.round(x / 15) * 15);
function datumHeute(wann) { const t = wann ? new Date(wann) : new Date(); return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate(); }
const isoHeute = () => { const t = new Date(); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
const vorname = (n) => String(n || '').trim().split(/\s+/)[0] || '';
const MUSKEL = { brust: 'Brust', lat: 'Latissimus', oberer_ruecken: 'Oberer Rücken', trapez: 'Trapez', schulter_vorne: 'Vordere Schulter',
  schulter_seite: 'Seitliche Schulter', schulter_hinten: 'Hintere Schulter', bizeps: 'Bizeps', trizeps: 'Trizeps', unterarme: 'Unterarme',
  quadrizeps: 'Oberschenkel vorn', beinbeuger: 'Oberschenkel hinten', gesaess: 'Gesäß', adduktoren: 'Innenseite Bein', abduktoren: 'Außenseite Hüfte',
  waden: 'Waden', bauch: 'Bauch', seitlicher_rumpf: 'Seitlicher Rumpf', unterer_ruecken: 'Unterer Rücken' };
const ZIEL = { muskelaufbau: 'Muskelaufbau', kraft: 'Kraft', fettabbau: 'Fettabbau', gesundheit: 'Gesundheit', fitness_allgemein: 'Fitness',
  ruecken_gesund: 'Gesunder Rücken', beweglichkeit: 'Beweglichkeit', ausdauer: 'Ausdauer' };
const WOCHENTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const PHASE = { e: ['einstieg', 'Einstieg', 'Technik vor Gewicht'], a: ['aufbau', 'Aufbau', 'Steigern nach Regel'], d: ['deload', 'Entlastung', 'Weniger Sätze, leichter'] };

/* ---------- Plan aus dem Link ---------- */
function vonBase64url(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
  const bin = atob(s); const b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b;
}
async function entpacke(code) {
  const art = code[0], bytes = vonBase64url(code.slice(1));
  if (art === 'j') return JSON.parse(new TextDecoder().decode(bytes));
  if (art === 'z') return JSON.parse(new TextDecoder().decode(await K.ausDeflate(bytes)));
  throw new Error('unbekanntes Format');
}
function pruefePlan(p) { return !!K.planSauber(p); }

/* iPhone: Apps vom Home-Bildschirm haben einen eigenen Speicher, sie sehen nicht, was Safari gespeichert hat.
 * Deshalb bleibt der Link in Safari in der Adresszeile, und das iPhone bekommt kein Manifest: „Zum Home-Bildschirm“
 * nimmt dann genau diesen Link mit, und die App fragt beim ersten Start einmal den Code ab. */
const istIos = /iPhone|iPad|iPod/.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installiert = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
if (!istIos) document.head.append(h('link', { rel: 'manifest', href: 'manifest.webmanifest' }));
function linkAusAdresse() { if (!istIos || installiert()) history.replaceState(null, '', location.pathname + location.search); }
// Schon verarbeitete Links (z. B. der Start-Link der Home-Bildschirm-App) nicht bei jedem Start neu entschlüsseln
const abdruck = (s) => s.slice(-24);
const schonGesehen = (s) => speicher.lies('dk_gesehen', []).includes(abdruck(s));
function gesehen(s) { speicher.schreib('dk_gesehen', speicher.lies('dk_gesehen', []).filter((x) => x !== abdruck(s)).concat(abdruck(s)).slice(-20)); }
function dauerhaft() { try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); } catch (e) {} }   // Browser soll den Plan nicht wegräumen

async function linkEinlesen() {
  const z = /[#&]z=([A-Za-z0-9_-]+)/.exec(location.hash), m = /[#&]p=([A-Za-z0-9_-]+)/.exec(location.hash);
  const u = /[#&]umzug=([A-Za-z0-9_-]+)/.exec(location.hash);   // Umzug von der alten Adresse (06.11.2026)
  if (u) return ohneCode(u[1], umzugEinlesen);
  const c = /[#&]c=([0-9-]{8,14})(?![0-9])/.exec(location.hash);   // kurzer Link mit Code (21.11.2026)
  if (c && K.appCodeGueltig(c[1])) return codeLinkEinlesen(K.appCodeNormal(c[1]));
  if (!z && !m) return false;
  if (!z) return ohneCode(m[1], planEinlesen);
  linkAusAdresse();
  if (schonGesehen(z[1])) return false;
  return zugangEinlesen(z[1]);
}
// Links ohne Code (#p=, #umzug=; 13.11.2026): Plan, Codes und Trainings stehen darin offen. Darum sofort aus der Adresszeile,
// damit nichts im Verlauf, in Lesezeichen oder auf einem geteilten Bildschirm bleibt. Nur Safari auf dem iPhone behält einen
// übernommenen Link: Sonst nimmt „Zum Home-Bildschirm“ nichts mit (die App dort hat einen eigenen Speicher, siehe oben).
function adresseLeeren() { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
async function ohneCode(teil, lesen) {
  const behalten = istIos && !installiert();
  if (!behalten) adresseLeeren();
  const ok = schonGesehen(teil) ? null : await lesen(teil);
  if (behalten && ok === false) adresseLeeren();
  return !!ok;
}
// Alte Links (#p=…, bis 28.10.2026): Plan offen im Link, ohne Code und ohne Laufzeit. Jeder kann so einen Link bauen,
// darum seit 13.11.2026: immer fragen (auch auf einem leeren Handy) und nie den Plan eines Zugangs mit Code ersetzen.
async function planEinlesen(code) {
  try {
    const roh = await entpacke(code);
    const siegel = await K.siegelPruefen(roh, 'p', '', SIEGEL);   // Echtheitssiegel (01.12.2026): Devins Vorschau „App ansehen“ ist gesiegelt, alte #p=-Links nicht
    if (!siegelGilt(siegel)) { gesehen(code); toast(SIEGEL_TEXTE[siegel] || SIEGEL_TEXTE.falsch); return false; }
    const p = K.planSauber(roh);
    if (!p) throw new Error('kein Plan');
    p.id = p.id || ('p' + Date.now().toString(36));
    const plaene = speicher.lies('dk_plaene', {});
    const alt = plaene[p.id];
    gesehen(code);   // auch bei Nein: Der Start-Link einer Home-Bildschirm-App fragt dann nicht bei jedem Start neu
    if (konten()[p.id]) { toast('Nicht übernommen: Für deinen Zugang kommen Pläne nur mit Code von Devin.'); return false; }
    if (alt && alt.d && p.d && alt.d > p.d) return false;   // ein älterer Link überschreibt nie einen neueren Plan
    if (!confirm((siegel === 'ok' ? 'Diesen Plan übernehmen? Er kommt ohne Code, ist aber mit Devins Echtheitssiegel (Vorschau).'
      : 'Diesen Plan übernehmen? Er kommt ohne Code. Echte Pläne von Devin kommen heute immer mit Code. Tipp nur auf OK, wenn du sicher bist, dass der Link von Devin ist.')
      + (alt ? ' Dein gespeicherter Plan wird dabei ersetzt.' : ''))) { toast('Plan nicht übernommen.'); return false; }
    p.importiert = alt && alt.importiert || isoHeute();
    plaene[p.id] = p;
    speicher.schreib('dk_plaene', plaene);
    speicher.schreib('dk_aktiv', p.id);
    toast(alt ? 'Plan aktualisiert' : 'Plan gespeichert – ab jetzt auch ohne Internet');
    dauerhaft(); S.tagWahl = null;
    return true;
  } catch (e) {
    toast('Der Link ist unvollständig. Lass ihn dir nochmal schicken.');
    return false;
  }
}

/* ---------- Zugang: Link + Code (#z=…) ----------
 * Der Link trägt Name, Laufzeit und Plan verschlüsselt, der Code aus Devins Nachricht ist der Schlüssel.
 * Einmal eingegeben, merkt sich das Handy den Code: Neue Links von Devin gehen danach ohne Eingabe auf.
 * Ab dem Tag nach „bis“ sperrt die App, bis ein neuer Link kommt. */
const konten = () => speicher.lies('dk_konten', {});
const aktivesKonto = () => konten()[speicher.lies('dk_konto', '')] || null;
const abgelaufen = (ko) => !!(ko && ko.bis && isoHeute() > ko.bis);
const datumDe = (iso) => new Date(iso + 'T12:00:00').toLocaleDateString('de-DE');
const tageBis = (ko) => Math.round((new Date(ko.bis + 'T12:00:00') - new Date(isoHeute() + 'T12:00:00')) / 864e5);
function kontoSetzen(id, aenderung) { const alle = konten(); if (alle[id]) { Object.assign(alle[id], aenderung); speicher.schreib('dk_konten', alle); } }
function linkDatenOk(d) {
  // t darf nicht in der Zukunft liegen: Sonst könnte ein gefälschter Link alle echten als „älter“ aussperren
  return !!d && d.v === 2 && /^k[A-Za-z0-9]{1,16}$/.test(d.k || '') && typeof d.t === 'number' && d.t <= Date.now() + 1728e5 && (!d.n || typeof d.n === 'string') && (!d.bis || /^\d{4}-\d{2}-\d{2}$/.test(d.bis)) && (!d.p || pruefePlan(d.p));
}
/* ---------- Echtheitssiegel (01.12.2026, Devin: „Login sicherer“) ----------
 * Jeder Stand von Devin (Link #z=, Briefkasten, Vorschau #p=) trägt ein Siegel seiner Trainer-Seite. Die App prüft es mit dem öffentlichen Schlüssel aus kontakt.json.
 * Verändert oder nicht von Devin ('falsch'): nie übernommen. Ohne Siegel ('ohne', alte Links): bis zum Stichtag wie bisher, ab KONTAKT.siegel.ab nicht mehr (Devin: 14 Tage).
 * Was schon auf dem Handy liegt, bleibt. Ein alter oder falscher Link führt zum Code: Mit dem Code holt die App den gesiegelten Stand beim Briefkasten.
 * standOeffnen ist die einzige Stelle, die einen Stand von Devin aufschließt (kunden-app/sicherheit-pruefen.js prüft das). */
const SIEGEL = (KONTAKT.siegel && KONTAKT.siegel.schluessel) || [];
const siegelPflicht = () => !!(SIEGEL.length && KONTAKT.siegel.ab && isoHeute() >= KONTAKT.siegel.ab);
const siegelGilt = (s) => s === 'ok' || (s === 'ohne' && !siegelPflicht());
const SIEGEL_TEXTE = {
  falsch: 'Dieser Link ist nicht von Devin oder wurde verändert. Er wurde nicht übernommen. Gib oben deinen Code aus Devins Nachricht ein.',
  ohne: 'Dieser Link ist zu alt. Gib oben deinen Code aus Devins Nachricht ein, dann bist du drin.',
  offline: 'Dieser Link ist zu alt. Öffne ihn nochmal mit Internet oder gib oben deinen Code ein.'
};
async function standOeffnen(code, teil) {   // → { d, siegel } oder null (falscher Code, kaputter Link, keine echte Form)
  let d = null;
  try { d = await K.entpacken(code, teil); } catch (e) { return null; }
  const siegel = await K.siegelPruefen(d, 'z', code, SIEGEL);   // zuerst das Siegel, dann erst die Form
  return linkDatenOk(d) ? { d, siegel } : null;
}
// Link mit bekanntem Code, aber alt oder falsch gesiegelt: nicht übernehmen, stattdessen mit dem Code den echten Stand beim Briefkasten holen
async function siegelAblehnen(siegel, code, teil) {
  gesehen(teil);
  if (code && KONTAKT.briefkasten && navigator.onLine !== false) {
    const aus = await codeHolen(code);
    if (aus === 'ok') { toast('Fertig, du bist eingeloggt.'); return true; }
    if (aus === 'aus' || aus === 'abgelaufen' || aus === 'erneuert') { toast(CODE_TEXTE[aus]); return true; }
  }
  toast(siegel === 'ohne' && navigator.onLine === false ? SIEGEL_TEXTE.offline : SIEGEL_TEXTE[siegel] || SIEGEL_TEXTE.falsch);
  return true;
}
async function zugangEinlesen(teil) {
  for (const c of new Set(Object.values(konten()).map((k) => k.code).filter(Boolean))) {   // Code schon bekannt? Dann ohne Eingabe
    const st = await standOeffnen(c, teil);
    if (!st) continue;
    if (!siegelGilt(st.siegel)) return siegelAblehnen(st.siegel, c, teil);
    const d = st.d;
    if (typeof freiFuer === 'function' && !(await freiFuer(c))) {   // Schalter „aus“ bei Devin: der Link geht nicht auf (typeof: app/test.js prüft zugangEinlesen allein)
      gesehen(teil);
      if (konten()[d.k]) { sperren(d.k); speicher.schreib('dk_konto', d.k); speicher.schreib('dk_aktiv', d.k); }
      toast('Dein Zugang ist gerade ausgeschaltet. Schreib Devin.');
      return true;
    }
    anmelden(d, c, teil); return true;
  }
  S.wartet = teil; speicher.schreib('dk_wartet', teil);
  return true;
}
function anmelden(d, code, teil) {
  const alle = konten(), alt = alle[d.k];
  gesehen(teil); S.wartet = null; speicher.schreib('dk_wartet', null);
  // Link für ein anderes Konto oder mit anderem Code fürs selbe Konto: Wer schon eingeloggt ist, entscheidet selbst
  if (!alt && aktivesKonto() && !confirm('Dieser Link gehört zu einem anderen Konto' + (d.n ? ' („' + d.n.slice(0, 40) + '“)' : '') + '. Nur wechseln, wenn er wirklich von Devin kommt.')) { toast('Link nicht übernommen.'); return false; }
  // Neuer Code von Devin (seit 13.11.2026 bekommen alte 8-stellige Codes auf Wunsch 12 Ziffern): einmal bestätigen, danach gilt nur der neue.
  // Ein älterer Link mit dem alten Code fragt nicht und ändert nichts (siehe t unten).
  if (alt && alt.code && K.appCodeNormal(alt.code) !== K.appCodeNormal(code) && !(alt.t > d.t) && !confirm('Neuer Code für dein Konto. Hat Devin dir einen neuen Code geschickt? Dann tipp auf OK, ab jetzt gilt der neue Code.')) { toast('Link nicht übernommen.'); return false; }
  speicher.schreib('dk_konto', d.k); speicher.schreib('dk_aktiv', d.k);   // wer sich einloggt, sieht seinen eigenen Stand
  if (alt && alt.t > d.t) return;   // älterer Link (z. B. der Start-Link vom Home-Bildschirm) überschreibt nie einen neueren Stand
  // a: 3 = nur Gesundheits-Check (die 10 Fragen kamen schon über die Seite „Analyse für dich“), 2 = Analyse in 10 Fragen, 1 = alle Fragen
  const form = d.a === 3 ? 'gesundheit' : d.a === 2 ? 'kurz' : d.a ? 'lang' : (alt && alt.form) || null;
  alle[d.k] = { id: d.k, n: (typeof d.n === 'string' && d.n ? d.n : (alt && alt.n) || '').slice(0, 120), bis: d.bis || '', code: K.appCodeAnzeige(code), t: d.t, plan: !!d.p, warten: !!d.w,   // ohne Namen (Code-Briefkasten): der vom Link bleibt
    analyse: d.p || (alt && alt.form && alt.form !== form) ? null : (alt && alt.analyse) || null, form,   // andere Abfrage als vorher: nicht mehr „schon geschickt“
    c: d.c === 0 ? null : d.c && d.c.v === 1 ? d.c : (alt && alt.c) || null,   // Charakter von Devin: nur Zahlen und Farben, kein Foto. Ein Link ohne Charakter lässt den alten stehen, 0 nimmt ihn weg
    g: /^(weiblich|maennlich|divers)$/.test(d.g || '') ? d.g : (!d.g && alt && alt.g) || null };   // Geschlecht, das Devin eingetragen hat (die 10 Fragen fragen es nicht): für die Fragen nur für Frauen im Gesundheits-Check. Ohne Angabe (Code-Briefkasten) bleibt das vom Link
  speicher.schreib('dk_konten', alle);
  if (!alt && typeof farbeNachLogin === 'function') farbeNachLogin();   // Devin, 21.11.2026: „wenn du dann eingeloggt bist, dass du direkt schwarz-gold siehst“
  if (d.p) {
    // Neuer Plan (anderes Erstelldatum) = Woche 1 ab heute; nur geändert = die Wochen zählen weiter
    const plaene = speicher.lies('dk_plaene', {}), vorher = plaene[d.k];
    const sauber = K.planSauber(d.p);
    plaene[d.k] = Object.assign(sauber, { id: d.k, importiert: (vorher && vorher.d === sauber.d && vorher.importiert) || isoHeute() });
    speicher.schreib('dk_plaene', plaene);
    const ana = speicher.lies('dk_analyse10', null);   // Analyse von der Seite „Analyse für dich“: Devin hat sie (der Plan ist da), also weg vom Handy (19.11.2026)
    if (ana && ana.gesendet) speicher.schreib('dk_analyse10', null);
  }
  dauerhaft();
  const vn = vorname(d.n);
  if (!alt) toast('Hi' + (vn ? ' ' + vn : '') + '! Du bist eingeloggt.');
  else if (alt.t !== d.t) toast(d.p && !alt.plan ? 'Dein Plan ist da!' : d.p ? 'Neuer Stand von Devin ist da' : 'Aktualisiert');
  S.tagWahl = null; S.ansicht = 'heute';
}
// Nachricht von Devin einfügen: für die App vom Home-Bildschirm, die Links aus WhatsApp nicht selbst öffnet
// Code in Devins Nachricht: neu 12 Ziffern (1234-5678-9012), ältere 8 (1234-5678). Erst hinter „Code:“ suchen, sonst die erste passende Ziffernfolge
function codeInText(text) {
  const m = /Code:?\s*(\d{4}\s*-\s*\d{4}(?:\s*-\s*\d{4})?)(?!\d)/i.exec(text) || /(?:^|\D)(\d{4}\s*-\s*\d{4}(?:\s*-\s*\d{4})?)(?!\d)/.exec(text);
  return m ? K.appCodeNormal(m[1]) : '';
}
// Code-Feld: nur Ziffern, Striche nach je 4 (0000-0000-0000). Liefert die Zahl der Ziffern; bei 12 ist der Code komplett, alte 8-stellige mit „Einloggen“
function codeTippen(feld) {
  // 25.12.2026: Eingefügter Text („Code: 4821-…“ oder die ganze Nachricht) wird gelesen, und beim Korrigieren in der Mitte bleibt der Cursor stehen
  const roh = feld.value, stelle = typeof feld.selectionStart === 'number' ? feld.selectionStart : roh.length, mitText = /[^\d\s-]/.test(roh), drin = mitText ? codeInText(roh) : '';
  const n = (drin || K.appCodeNormal(roh)).slice(0, 12), davor = mitText || stelle >= roh.length ? n.length : Math.min(n.length, roh.slice(0, stelle).replace(/\D/g, '').length);
  feld.value = (n.match(/\d{1,4}/g) || []).join('-');
  const neu = davor >= n.length ? feld.value.length : davor + Math.floor(davor / 4);
  try { if (document.activeElement === feld) feld.setSelectionRange(neu, neu); } catch (e) { /* Feldart kann keinen Cursor */ }
  return n.length;
}
const CODE_FALSCH = 'Der Code hat 12 Ziffern, zum Beispiel 4821-7730-1956. Ältere Codes haben 8.';
// Kunden-Test 23.11.2026: „Da steht 12 Ziffern, und ich hab 12 getippt.“ Jetzt sagt die Meldung, wie viele Ziffern im Feld stehen.
const codeFalsch = (wert) => { const n = K.appCodeNormal(wert).length; return n ? 'Da ' + (n === 1 ? 'steht ' : 'stehen ') + n + (n === 1 ? ' Ziffer. ' : ' Ziffern. ') + CODE_FALSCH : 'Gib den Code aus Devins Nachricht ein, zum Beispiel 4821-7730-1956.'; };
const codeAusNachricht = (text) => { const m = /[#&]c=([\d-]+)/.exec(String(text || '')); return m && K.appCodeGueltig(m[1]) ? K.appCodeNormal(m[1]) : codeInText(String(text || '')); };
const istNachricht = (text) => /[#&][zp]=/.test(text) || !!codeAusNachricht(text);
async function textEinlesen(text) {
  text = String(text || '');
  const z = /[#&]z=([A-Za-z0-9_-]+)/.exec(text), p = /[#&]p=([A-Za-z0-9_-]+)/.exec(text);
  if (!z && !p) {   // Devins Nachricht hat heute einen kurzen Link (#c=) und den Code (25.12.2026)
    const code = codeAusNachricht(text);
    if (!code) { toast('Darin ist kein Link von Devin. Kopier die ganze Nachricht.'); return; }
    const aus = await codeHolen(code).catch(() => 'netz');
    if (aus === 'ok') { S.codeLink = null; S.codeFehler = null; zeichne(); window.scrollTo(0, 0); fotosVorladen(); return; }
    return CODE_TEXTE[aus] || CODE_TEXTE.netz;   // der Aufrufer zeigt den Grund unter dem Feld
  }
  if (!z) { await planEinlesen(p[1]); zeichne(); return; }
  const c = codeInText(text.replace(z[0], ''));   // steht der Code mit in der Nachricht: gleich einloggen
  if (c) {
    const st = await standOeffnen(c, z[1]);
    if (st && siegelGilt(st.siegel)) {
      if (!(await freiFuer(c))) { toast(CODE_TEXTE.aus); return; }
      anmelden(st.d, c, z[1]); zeichne(); fotosVorladen(); return;
    }
    if (KONTAKT.briefkasten) {   // Link kaputt, abgeschnitten, alt oder falsch gesiegelt: Der Code allein reicht
      const aus = await codeHolen(c);
      if (aus === 'ok') { gesehen(z[1]); zeichne(); fotosVorladen(); toast('Fertig, du bist eingeloggt.'); return; }
      if (aus === 'aus' || aus === 'erneuert' || aus === 'abgelaufen') { toast(CODE_TEXTE[aus]); return; }
    }
    if (st) { gesehen(z[1]); toast(st.siegel === 'ohne' && navigator.onLine === false ? SIEGEL_TEXTE.offline : SIEGEL_TEXTE[st.siegel] || SIEGEL_TEXTE.falsch); zeichne(); return; }
  }
  await zugangEinlesen(z[1]); zeichne(); fotosVorladen();
}
function einfuegenBlock(titel) {
  const feld = h('textarea', { class: 'eingabe', rows: '3', placeholder: 'Nachricht von Devin hier einfügen', 'aria-label': 'Nachricht von Devin' });
  // Kunden-Test 23.11.2026: Bei Unsinn kam nur ein kurzer Hinweis unten, „es passiert gar nichts“. Jetzt bleibt die Meldung unter dem Feld stehen.
  const meldung = h('p', { class: 'klein', role: 'status', hidden: true });
  const los = async (t) => { meldung.textContent = 'Einen Moment, das dauert ein paar Sekunden.'; meldung.hidden = false; const grund = await textEinlesen(t); if (grund) { offen.hidden = false; meldung.textContent = grund; } else meldung.hidden = true; };
  const offen = h('div', { class: 'stapel', hidden: true }, feld, h('button', { class: 'knopf haupt', type: 'button', onclick: async (e) => {
    if (!istNachricht(feld.value)) { meldung.textContent = feld.value.trim() ? 'Darin ist kein Link von Devin. Kopier seine ganze Nachricht mit dem Link und füg sie hier ein.' : 'Füg zuerst Devins Nachricht hier ein.'; meldung.hidden = false; feld.focus(); return; }
    const b = e.currentTarget; b.disabled = true; try { await los(feld.value); } finally { b.disabled = false; }
  }, text: 'Übernehmen' }));
  return h('div', { class: 'stapel einfuegen' }, h('button', { class: 'knopf', type: 'button', onclick: async () => {
    let t = '';
    try { t = navigator.clipboard && navigator.clipboard.readText ? await navigator.clipboard.readText() : ''; } catch (e) {}   // das Handy fragt vorher
    if (istNachricht(t)) await los(t); else { offen.hidden = false; feld.focus(); }
  }, text: titel || 'Link von Devin einfügen' }), offen, meldung);
}

/* ---------- Zustand ---------- */
const S = { ansicht: 'heute', plan: null, tagWahl: null };
function aktiverPlan() {
  const plaene = speicher.lies('dk_plaene', {});
  const id = speicher.lies('dk_aktiv', null);
  if (plaene[id]) return mitWechsel(plaene[id]);
  if (id && konten()[id]) return null;   // eingeloggt, aber noch ohne Plan (Analyse oder Warten)
  return mitWechsel(Object.values(plaene)[0] || null);
}
function uebung(u) {
  const d = UEBUNGEN[u.i] || { n: u.nm || u.i, m: [], t: [], f: [], v: [] };
  return { id: u.i, name: u.nm || d.n || u.i, saetze: u.s, wdh: u.w, rir: u.r, pause: u.p || [], einheit: u.e || d.e, einseitig: !!u.j, notiz: u.x, d, tausch: u.z || null, b: Array.isArray(u.b) ? u.b : [], y: Array.isArray(u.y) ? u.y.filter((x) => typeof x === 'string' && x) : [], at: u.at === 1 || u.at === 2 ? u.at : 0 };
}
// „Angepasst wegen …“ (13.11.2026, Pläne bei Schmerzen): wofür Devins Generator die Übung wegen einer Beschwerde angepasst hat (bs und b aus dem Link). Nur Text.
function angepasst(p, u) { const bs = (p && p.bs) || []; return (u.b || []).map(([i, g]) => ({ name: bs[i] || 'deiner Beschwerde', grund: g })).filter((x) => x.grund); }
function angepasstBlock(liste, kurz) {
  if (!liste.length) return null;
  if (kurz) return h('div', { class: 'notiz angepasst', text: 'Angepasst wegen ' + [...new Set(liste.map((x) => x.name))].join(', ') });
  return h('div', { class: 'blatt-abschnitt angepasst' }, liste.map((x) => h('p', null, h('b', { text: 'Angepasst wegen ' + x.name + ': ' }), x.grund)));
}
// „Angepasst an dich“ (14.11.2026): Lieblingsübung oder Ersatz für eine Übung, die er nicht mag (y aus dem Link). Nur Text.
function fuerDichBlock(u, kurz) {
  if (!u.y || !u.y.length) return null;
  const t = 'Angepasst an dich: ' + u.y.join(' ');
  return kurz ? h('div', { class: 'notiz angepasst fuer-dich', text: t }) : h('div', { class: 'blatt-abschnitt angepasst fuer-dich' }, h('p', null, h('b', { text: 'Angepasst an dich: ' }), u.y.join(' ')));
}
const istSek = (u) => u.einheit === 'sek';
const dosis = (u) => bereich(u.wdh, istSek(u) ? 'sek' : '') + (istSek(u) ? '' : ' Wdh');
const pauseText = (u) => bereich(u.pause.map(auf15)) + ' s';
const anzeigeName = (u) => u.name + (u.einseitig ? ' (je Seite)' : '');
// Woche des Plans (ab dem Tag, an dem der Link geöffnet wurde)
function aktuelleWoche(p) {
  const start = new Date(p.importiert || isoHeute());
  return Math.max(0, Math.floor((Date.now() - start.getTime()) / 6048e5));
}
/* Wechsel und Tausch (09.11.2026, Devin: „jede Woche … eine neue Übung“, „gibt es diese Maschine nicht, sollen wir die ändern?“, nur für eingeloggte Kunden).
 * Die Liste a kommt aus der Trainer-Seite und ist dort gegen Level, Geräte, Beschwerden und Gesundheits-Check geprüft: Die App wählt nur daraus, sie prüft selbst nichts.
 * Das Gespeicherte bleibt der Plan von Devin, hier entsteht bei jedem Lesen die Fassung dieser Woche. z merkt sich das Original. Ein Tausch gilt bis zum nächsten Plan (p.d). */
const tauschKey = (p) => 'dk_tausch_' + p.id;
function tauschLaden(p) { const t = speicher.lies(tauschKey(p), null); return t && t.d === p.d && t.m ? t.m : {}; }
function mitWechsel(p) {
  if (!p || (p.id !== 'beispiel' && !konten()[p.id]) || !p.t.some((t) => t.u.some((u) => u.a))) return p;   // Stufe 2g: Beispiel durchlassen (Tausch zeigen, Devin 01.12.)
  const w = aktuelleWoche(p), pins = tauschLaden(p), wf = p.wf || [];
  return Object.assign({}, p, { fokus: wf.length ? wf[w % wf.length] : '', t: p.t.map((t, ti) => {
    const wahl = t.u.map((roh) => {
      const m = pins[ti + '|' + roh.i];
      if (!m) return null;
      return m === roh.i ? { behalten: true } : (roh.a || []).find((a) => a.i === m && UEBUNGEN[a.i]) || null;
    });
    const fest = new Set(wahl.filter((x) => x && x.i).map((x) => x.i));
    return Object.assign({}, t, { u: t.u.map((roh, ui) => {
      let neu = wahl[ui] && wahl[ui].i ? wahl[ui] : null, art = neu ? 'tausch' : '';
      if (!wahl[ui] && roh.rt) {
        const pool = [null].concat(roh.a.slice(0, roh.rt)), kand = pool[w % pool.length];
        if (kand && UEBUNGEN[kand.i] && !fest.has(kand.i)) { neu = kand; art = 'neu'; }
      }
      const z = { ti, orig: roh, art };
      return neu ? Object.assign({}, roh, { e: undefined, j: undefined, b: undefined, y: undefined }, neu, { x: art === 'neu' ? 'Neu diese Woche' : 'Von dir getauscht', z }) : Object.assign({}, roh, { z });
    }) });
  }) });
}
// Was der Kunde statt dieser Übung nehmen darf: die Liste aus dem Plan, ohne was an dem Tag schon dran ist. Ist gerade nicht das Original dran, steht es oben
function tauschOptionen(u) {
  const z = u.tausch, p = aktiverPlan();
  if (!z || !p || !p.t[z.ti]) return [];
  const hier = new Set(p.t[z.ti].u.map((x) => x.i)), liste = (z.orig.a || []).filter((a) => UEBUNGEN[a.i] && !hier.has(a.i));
  return z.art && UEBUNGEN[z.orig.i] ? [{ i: z.orig.i, orig: true }].concat(liste) : liste;
}
// Gilt für jeden Tag mit derselben Übung, an dem der Ersatz erlaubt und noch nicht dran ist
function tauschen(z, neuId) {
  const p = aktiverPlan(), m = Object.assign({}, tauschLaden(p));
  p.t.forEach((t, ti) => t.u.forEach((x) => {
    if (!x.z || x.z.orig.i !== z.orig.i) return;
    const erlaubt = neuId === z.orig.i || (x.z.orig.a || []).some((a) => a.i === neuId);
    if (erlaubt && !t.u.some((y) => y !== x && y.i === neuId)) m[ti + '|' + x.z.orig.i] = neuId;
  }));
  speicher.schreib(tauschKey(p), { d: p.d, m });
}
const istEntlastung = (p) => (p.w || [])[aktuelleWoche(p)] === 'd';
// In der Entlastungswoche halb so viele Sätze (mindestens 1)
const satzZahl = (p, u) => istEntlastung(p) ? Math.max(1, Math.ceil(u.saetze / 2)) : u.saetze;

// Trainingstage: selbst gewählt (nur auf dem Handy) oder die festen Tage aus dem Plan; 0 = Montag
function kundenTage(p) {
  const eigen = speicher.lies('dk_tage_' + p.id, null);
  const t = Array.isArray(eigen) ? eigen : (p.ft || []);
  return t.filter((i) => i >= 0 && i < 7).sort();
}
function tagFuer(p, wt) { const i = kundenTage(p).indexOf(wt); return i >= 0 && i < p.t.length ? i : -1; }
const heuteIndex = () => (new Date().getDay() + 6) % 7;

// Abhaken: gilt nur heute, nur auf diesem Handy
const erledigtKey = (p, ti, wann) => 'dk_erledigt_' + p.id + '_' + datumHeute(wann) + '_' + ti;
const erledigtLaden = (p, ti, wann) => { const l = speicher.lies(erledigtKey(p, ti, wann), []); return Array.isArray(l) ? l : []; };
function erledigtSetzen(p, ti, ui, an) {
  const l = erledigtLaden(p, ti).filter((x) => x !== ui);
  if (an) l.push(ui);
  speicher.schreib(erledigtKey(p, ti), l);
  zeichne();
}
// Feinschliff (10.11.2026): Die Haken dieser Woche bleiben liegen, damit die Wochenkarte auf „Heute“ zeigt, welche Tage geschafft sind. Abhaken selbst geht weiter nur heute.
// Datum je Wochentag von Montag bis heute, in der Form von datumHeute()
function wochenDaten(heute) {
  const t = new Date(), aus = [];
  for (let i = 0; i <= heute; i++) { const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - (heute - i)); aus.push(d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate()); }
  return aus;
}
function altesAbhakenWeg() {
  try {
    const weg = [], bleibt = wochenDaten(heuteIndex()).map((d) => '_' + d + '_');
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^dk_erledigt_/.test(k) && !bleibt.some((x) => k.indexOf(x) >= 0)) weg.push(k); }
    weg.forEach((k) => localStorage.removeItem(k));
  } catch (e) {}
}

/* ---------- Leiste ---------- */
const BEREICHE = [
  ['heute', 'Heute', '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/><circle cx="12" cy="15" r="1.6"/>'],
  ['plan', 'Plan', '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M9 8.5h6M9 12h6M9 15.5h4"/>'],
  ['uebungen', 'Übungen', '<circle cx="12" cy="5" r="2"/><path d="M12 7v6M8 21l4-8 4 8M7 10l5 1 5-1"/>'],
  ['statistik', 'Statistik', '<path d="M4 20h16"/><path d="M5 16l4.2-4.6 3.3 3 6.5-7.4"/><circle cx="19" cy="7" r="1.6"/>'],   // Statistik (21.11.2026, Devin: „unten bei der Leiste steht Statistik“)
  ['rang', 'Rang', '<path d="M12 3l7 3v5.5c0 4.4-2.9 7.7-7 9.5-4.1-1.8-7-5.1-7-9.5V6z"/><path d="M12 8l1.3 2.6 2.9.4-2.1 2 .5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2 2.9-.4z"/>'],
  ['status', 'Status', '<circle cx="12" cy="7.6" r="3.6"/><path d="M4.6 21c.8-4.6 3.8-7.3 7.4-7.3s6.6 2.7 7.4 7.3"/>'],
  ['info', 'Infos', '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>']
];
// Seite „Mehr“ (Redesign 24.11.2026): Statistik, Rang, Status, Essen, Gesundheits-Scan und Infos nach Aufgaben gruppiert. Seit dem Menü im Viertelkreis (08.12.2026) ohne eigenen Knopf.
// Seit dem Umbau (02.01.2027) fünfter Punkt der Leiste: alles, was nicht in Heute, Plan, Übungen und Statistik steht. „lauf“, „gewicht“ und „welt“ sind Aktionen, keine Seiten.
const MEHR_GRUPPEN = [
  ['Eintragen', [['gewicht', 'Dein Gewicht von heute', 'Gewicht'], ['lauf', 'Bild aus deiner Lauf-App einschicken', 'Lauf'], ['essen', 'Essen, Trinken und der Teller ohne Zählen']]],
  ['Dein Fortschritt', [['rang', 'Punkte, Level und Bestleistungen'], ['status', 'Deine Figur, dein Gewicht und deine Ernährung'], ['gesund', 'Training, Schlaf und Befinden als Ampel']]],
  ['Hilfe und App', [['hilfe', 'Erste Schritte und schnelle Antworten', 'Frag Mini-Devin'], ['info', 'Code, Frage an Devin, App aufs Handy, Rechtliches'], ['welt', 'Devins geplante Standorte auf der Welt', 'Standorte']]]
];
/* Menü im Viertelkreis (08.12.2026, Devin: „rechts … draufklicken und dann siehst du dein Menü, das sich in einen Viertelkreis formt“, menue.js).
   Ersetzt die Leiste unten und den Plus-Knopf auf „Heute“: ein runder Knopf unten rechts. Devin am Übersichtsbild: „Weniger Knöpfe … nur die wichtigsten im Kreis, der Rest unter ‚Mehr‘“.
   Darum höchstens 7 Kreise (innen Training, Heute, Plan; außen Übungen, Essen, Statistik, Mehr). „Mehr“ öffnet einen zweiten Fächer mit Gewicht, Lauf, Rang, Status, Gesundheit, Infos.
   Vor dem Login die Ziele der Startseite, höchstens 5 Kreise, der Rest unter „Mehr“. Bei Code-Eingabe, Analyse, Warten und Sperre kein Menü (wie vorher keine Leiste). Im Gym und im Training versteckt (menue.css). */
const MENUE_REIHE = ['heute', 'plan', 'uebungen', 'essen', 'statistik', 'rang', 'status', 'gesund', 'info', 'mehr'];   // Reihenfolge im Fächer (dann „Mehr“) = Richtung beim Seitenwechsel
const WELT_ZIEL = () => ({ id: 'welt', wort: 'Standorte', name: 'Meine Standorte auf der Welt', symbol: 'welt', tun: () => weltZeigen() });   // 31.12.2026
/* Umbau Kundenbereich (02.01.2027): feste Leiste mit fünf Zielen. Der Fächer bleibt als zweite Ansicht wählbar (Mehr › Navigation, dk_menue = 'faecher') und behält alle Ziele. */
const KUNDE_FARBEN = [['koralle', 'Koralle', 'Graphit mit Koralle'], ['petrol', 'Petrol', 'Graphit mit Petrol'], ['alt', 'Wie bisher', 'Deine bisherige Farbwelt']];
const kundeFarbe = () => { const f = speicher.lies('dk_kunde_farbe', null); return KUNDE_FARBEN.some((x) => x[0] === f) ? f : 'koralle'; };
const mitFaecher = () => speicher.lies('dk_menue', null) === 'faecher';
// Handy-Leiste oben in der Farbe des Kundenbereichs (Graphit), draußen wieder wie in index.html
let LEISTE_KUNDE = false;
function leisteFarbe(graphit) {
  if (graphit === LEISTE_KUNDE) return;
  LEISTE_KUNDE = graphit; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = graphit ? '#212122' : LOOK_LEISTE[document.documentElement.dataset.look] || LOOK_LEISTE.obsidian;
}
function kundeSetzen(z) {
  const an = z === 'plan', de = document.documentElement;
  if (an) { de.dataset.kunde = kundeFarbe(); de.dataset.menue = mitFaecher() ? 'faecher' : 'leiste'; } else { delete de.dataset.kunde; delete de.dataset.menue; }
  leisteFarbe(an && kundeFarbe() !== 'alt' && de.dataset.look === 'obsidian');
  if (an) hilfe({ h, ansicht: S.ansicht === 'fortschritt' ? 'statistik' : S.ansicht, geh, frageBlatt, ebene, beispiel: !!S.plan && S.plan.id === 'beispiel' }); else hilfeWeg();
  if (!an || mitFaecher()) { leisteWeg(); return; }
  const aktiv = S.ansicht === 'fortschritt' ? 'statistik' : S.ansicht, haupt = ['heute', 'plan', 'uebungen', 'statistik'];
  kundenLeiste({ h, ziele: haupt.map((id) => { const n = BEREICHE.find((b) => b[0] === id)[1]; return { id, wort: n, name: n, aktuell: aktiv === id ? 'page' : false, tun: () => geh(id) }; })
    .concat({ id: 'mehr', wort: 'Mehr', name: 'Mehr', aktuell: aktiv === 'mehr' ? 'page' : haupt.includes(aktiv) ? false : 'true', tun: () => geh('mehr') }) });
}
function menue(z) {
  kundeSetzen(z);
  const M = window.DKMenue; if (!M) return;
  if (z === 'plan' && S.plan) {
    const aktiv = S.ansicht === 'fortschritt' ? 'statistik' : S.ansicht;   // die alte Seite Fortschritt ist jetzt Statistik
    const name = (id) => (BEREICHE.concat(NUR_MEHR).find((b) => b[0] === id) || [])[1] || id;
    const bereich = (id, wort) => ({ id, name: name(id), wort: wort || name(id), symbol: id, aktuell: aktiv === id, tun: () => geh(id) });
    const schnell = schnellAktionen(S.plan), aktion = (id) => schnell.find((a) => a.id === id);
    // Unter „Mehr“: Gewicht eintragen und Lauf einschicken (früher Plus), dazu die seltener gebrauchten Bereiche. Kein Ziel geht verloren.
    const eintragen = [aktion('gewicht'), aktion('lauf')].filter(Boolean), weitere = [bereich('rang'), bereich('status'), bereich('gesund', 'Gesundheit'), bereich('info'), WELT_ZIEL()];
    const mehr = { id: 'mehr', wort: 'Mehr', name: 'Mehr: ' + eintragen.concat(weitere).map((x) => x.wort).join(', '), symbol: 'mehr',
      aktuell: weitere.some((x) => x.aktuell) ? 'true' : false,   // liegt die aktuelle Seite unter „Mehr“, ist „Mehr“ markiert
      unter: { gruppen: [{ name: 'Eintragen', art: 'schnell', eintraege: eintragen }, { name: 'Weitere Bereiche', eintraege: weitere }] } };
    M.setze({ gruppen: [
      { name: 'Schnell', art: 'schnell', eintraege: [aktion('training')].filter(Boolean) },
      { name: 'Bereiche', eintraege: ['heute', 'plan', 'uebungen', 'essen', 'statistik'].map((id) => bereich(id)).concat(mehr) }
    ] });
    return;
  }
  M.setze(z === 'willkommen' ? startMenue() : null);   // auch in der App vom Home-Bildschirm ohne Plan (dort kürzer: ohne 3D-Übung und Angebot)
}
// Startseite: die Ziele, die es dort schon gibt, höchstens 5 Kreise. Innen „Loslegen“ (Analyse, Einloggen), dann 3D-Übung und Beispiel;
// gibt es mehr als 5 Ziele, liegen Vorlage, Angebot und Gym unter „Mehr“. Mit 5 oder weniger (App vom Home-Bildschirm) stehen alle direkt im Kreis.
function startMenue() {
  const aufklappen = (el) => { const m = el && el.closest('details'); if (m) m.open = true; };
  const nachOben = (el) => { if (!el) return; aufklappen(el); el.scrollIntoView({ block: 'center' }); el.setAttribute('tabindex', '-1'); try { el.focus({ preventScroll: true }); } catch (e) { /* nichts */ } };
  const los = [{ id: 'analyse', wort: 'Analyse', name: analyseText(), symbol: 'analyse', href: analyseZiel() },
    { id: 'login', wort: 'Einloggen', name: 'Schon im Team? Einloggen', symbol: 'login', tun: () => {
      BasicPlan.verlassen(); zeichne(); zumLogin();   // auch von „Wo trainierst du?“ aus (25.12.2026)
    } }];
  if (document.querySelector('#ansicht .rg-demo')) los.push({ id: 'demo', wort: '3D-Übung', name: '3D-Übung ausprobieren', symbol: 'demo', tun: () => {
    const d = document.querySelector('#ansicht .rg-demo'), p = d && d.querySelector('.demo-poster');
    aufklappen(d); if (d) d.scrollIntoView({ block: 'center' });
    if (p) p.click(); else nachOben(d);
  } });
  const haupt = los.splice(2), mehr = [{ id: 'vorlage', wort: 'Vorlage', name: 'Plan aus Vorlage wählen', symbol: 'vorlage', href: 'analyse/?vorlage' }];   // haupt: 3D-Übung (falls da)
  haupt.push({ id: 'beispiel', wort: 'App ansehen', name: 'App mit Beispieldaten ansehen' /* B18 */, symbol: 'beispiel', tun: beispiel });   // Startseite klarer (13.12.2026, Devin: „Mir gefällt mehr Probetraining.“)
  if (document.getElementById('angebot')) mehr.push({ id: 'angebot', wort: 'Angebot', name: 'Angebot ansehen', symbol: 'preis', tun: () => nachOben(document.getElementById('rg-angebot') || document.getElementById('angebot')) });
  mehr.push({ id: 'gym', wort: 'Gym', name: 'Ins Gym', symbol: 'gym', tun: gymZeigen }, WELT_ZIEL());
  if (!installiert()) mehr.push({ id: 'app', wort: 'Als App', name: 'Als App aufs Handy', symbol: 'app', tun: () => Installieren.anleitung() });   // 26.12.2026: dauerhaft leicht zu finden
  const entdecken = los.length + haupt.length + mehr.length <= 5 ? haupt.concat(mehr)
    : haupt.concat({ id: 'mehr', wort: 'Mehr', name: 'Mehr: ' + mehr.map((x) => x.wort).join(', '), symbol: 'mehr', unter: { gruppen: [{ name: 'Mehr entdecken', eintraege: mehr }] } });
  return { gruppen: [{ name: 'Loslegen', eintraege: los }, { name: 'Entdecken', eintraege: entdecken }] };
}
// Ziele nur unter „Mehr“, ohne eigenen Knopf in der Leiste (Essen 26.11.2026, Devins Wahl: die Leiste aus dem Redesign bleibt, wie sie ist)
const NUR_MEHR = [['essen', 'Essen', '<circle cx="12" cy="12.5" r="5.5"/><path d="M3 3.5v4a1.5 1.5 0 0 0 3 0v-4M4.5 3.5V21M19.5 21V3.5c-1.6.9-2.5 2.8-2.5 5.5v3.5h2.5"/>'],
  ['gesund', 'Gesundheits-Scan', '<path d="M12 20.5s-7.5-4.4-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.2-7.5 10.2z"/><path d="M3.5 12.5h4l1.6-2.6 2.4 5 1.8-3.4h7.2"/>']];   // Gesundheits-Scan (26.11.2026)
function ansichtMehr() {
  const von = (id) => BEREICHE.concat(NUR_MEHR).find((b) => b[0] === id) || [], schnell = schnellAktionen(S.plan);
  const tun = { gewicht: (schnell.find((a) => a.id === 'gewicht') || {}).tun, lauf: (schnell.find((a) => a.id === 'lauf') || {}).tun, welt: () => weltZeigen(), hilfe: () => hilfeAuf() };
  const zeile = ([id, text, wort]) => {
    if (wort && !tun[id]) return null;   // im Beispiel gibt es keinen Lauf, ohne Zahlen kein Gewicht
    const symbol = von(id)[2], b = h('button', { class: 'kd-zeile', type: 'button', onclick: wort ? tun[id] : () => geh(id) });
    if (symbol) b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + symbol + '</svg>'; else b.append(wegSymbol(id === 'gewicht' ? 'waage' : id));
    b.append(h('span', { class: 'kd-zeile-text' }, h('b', { text: wort || von(id)[1] }), h('small', { text })), h('span', { class: 'kd-pfeil', 'aria-hidden': 'true', text: '›' }));
    return b;
  };
  const wahl = (titel, klasse, liste, jetzt, setzen) => h('div', { class: klasse, role: 'group', 'aria-label': titel }, liste.map(([id, wort, unter]) => h('button', { class: 'kd-wahl', type: 'button', 'data-wahl': id, 'aria-pressed': String(id === jetzt), onclick: () => { const y = window.scrollY; setzen(id); zeichne(); window.scrollTo(0, y); const n = document.querySelector('.' + klasse + ' [data-wahl="' + id + '"]'); if (n) n.focus({ preventScroll: true }); } },
    h('i', { 'aria-hidden': 'true' }), h('span', null, h('b', { text: wort }), h('small', { text: unter })))));
  return [h('div', { class: 'plan-kopf' }, h('h1', { text: 'Mehr' })),
    h('div', { class: 'kd-mehr' }, MEHR_GRUPPEN.map(([titel, ziele]) => h('section', { class: 'block', 'aria-label': titel }, h('h2', { text: titel }), h('div', { class: 'kd-liste' }, ziele.map(zeile)))),
      // Nur in der Farbwelt „Obsidian“ gibt es die neue Palette; wer eine andere Farbwelt gewählt hat, behält sie (Infos › Farbwelt)
      h('section', { class: 'block', 'aria-label': 'Aussehen' }, h('h2', { text: 'Aussehen' }),
        document.documentElement.dataset.look === 'obsidian' ? wahl('Farbe', 'kd-farbe', KUNDE_FARBEN, kundeFarbe(), (id) => speicher.schreib('dk_kunde_farbe', id)) : h('p', { class: 'leise klein', text: 'Du nutzt deine eigene Farbwelt. Ändern kannst du sie unter Infos.' }),
        h('h3', { text: 'Navigation' }),
        wahl('Navigation', 'kd-menue-wahl', [['leiste', 'Leiste', 'Fünf Bereiche, immer sichtbar'], ['faecher', 'Fächer', 'Runder Knopf unten rechts']], mitFaecher() ? 'faecher' : 'leiste', (id) => speicher.schreib('dk_menue', id === 'faecher' ? id : null))))];
}
/* ---------- Kurze Tour beim ersten Öffnen (Kundenfeedback 02.12.2026, Devin: „eine digitale und direkte Einführung innerhalb der App“, kein Video) ----------
   Ein Licht liegt auf dem echten Knopf, eine Blase erklärt ihn in ein, zwei Sätzen. Vier Schritte: Training starten, Übungen, Woche, Menü (seit 08.12.2026 statt Plan, Übungen-Seite und Mehr in der Leiste).
   Die Tour hält nie fest: Ein Tipp neben die Blase geht ganz normal an die App und beendet die Tour (auch Prüf-Werkzeuge klicken so einfach weiter).
   Einmal je Handy (dk_tour), unter Infos „Tour nochmal ansehen“. Nicht während eines Trainings, im Gym oder bei offenem Blatt. */
const TOUR_KEY = 'dk_tour';
let TOUR_GEPLANT = false, TOUR_AUS = null;
const menueKnopf = () => (window.DKMenue && window.DKMenue.knopf()) || null;   // runder Knopf unten rechts (menue.js)
const TOUR = [
  { ziel: () => document.querySelector('#ansicht .sk-platz') || document.querySelector('#ansicht .start-wahl, #ansicht .rg-offen .aktionen, #ansicht .ruhetag'), titel: 'Hier startest du', text: 'Dein Training von heute. „START“: Übung für Übung mit Timer. „Im 3D-Gym trainieren“: Du läufst selbst zu deinen Geräten.' },   // Klarer (02.12.2026): Knöpfe heißen nach dem, was passiert
  { ziel: () => document.querySelector('#ansicht .kd-coach'), titel: 'Das ist Coach DK', text: 'Tipp ihn an. Was du heute für dich tust, hält eure Flamme am Brennen.' },   // Begleiter (31.12.2026)
  { ziel: () => document.querySelector('#ansicht .ueb-liste .ueb-karte'), titel: 'Deine Übungen', text: 'Tipp auf den Namen oder das Bild: Coach DK zeigt und erklärt die Übung in 3D. Mit dem Kreis hakst du sie ab.' },
  { ziel: () => document.querySelector('#ansicht .woche-karte'), titel: 'Deine Woche', text: 'Punkt heißt Trainingstag, Haken heißt geschafft. Tipp auf einen Tag, dann siehst du sein Training.' },
  { ziel: () => document.querySelector('.kn-leiste'), titel: 'Deine Bereiche', text: 'Hier wechselst du zwischen Heute, Plan, Übungen und Statistik. Alles Weitere liegt unter „Mehr“. Unter Mehr › Infos startest du diese Tour nochmal.' },
  { ziel: menueKnopf, titel: 'Menü', text: 'Tipp auf den runden Knopf unten rechts: Die wichtigsten Bereiche fächern sich auf, alles Weitere liegt unter „Mehr“. Unter Mehr › Infos startest du diese Tour nochmal.' }
];
function tourGesehen() { try { return !!localStorage.getItem(TOUR_KEY); } catch (e) { return true; } }
function tourPlanen() {
  if (TOUR_GEPLANT || TOUR_AUS || tourGesehen()) return;
  TOUR_GEPLANT = true;
  setTimeout(() => { if (S.ansicht === 'heute' && S.plan) tourStarten(); else TOUR_GEPLANT = false; }, 900);
}
function tourStarten() {
  if (TOUR_AUS || GYM || document.querySelector('.tm, .raum, .gp-fenster, .blatt.offen') || (window.DKMenue && window.DKMenue.offen())) { TOUR_GEPLANT = false; return; }
  const sichtbar = (el) => !!el && el.getClientRects().length > 0;
  const schritte = TOUR.filter((s) => sichtbar(s.ziel()));
  if (!schritte.length) { TOUR_GEPLANT = false; return; }
  let i = 0, ziel = null, raf = 0;
  const licht = h('div', { class: 'tour-licht', 'aria-hidden': 'true' });
  const titel = h('b', { class: 'tour-titel', id: 'tour-titel' }), text = h('p', { class: 'tour-text' }), punkte = h('div', { class: 'tour-punkte', 'aria-hidden': 'true' });
  const zurueck = h('button', { class: 'knopf text klein', type: 'button', text: 'Zurück', onclick: () => zeige(i - 1) });
  const weiter = h('button', { class: 'knopf haupt klein', type: 'button', onclick: () => (i < schritte.length - 1 ? zeige(i + 1) : ende()) });
  const blase = h('div', { class: 'tour-blase', role: 'dialog', 'aria-modal': 'false', 'aria-labelledby': 'tour-titel' },
    h('div', { class: 'tour-kopf' }, titel, h('button', { class: 'knopf text klein tour-zu', type: 'button', text: 'Überspringen', onclick: () => ende() })),
    text, h('div', { class: 'tour-fuss' }, punkte, h('div', { class: 'tour-knoepfe' }, zurueck, weiter)));
  // Licht und Blase an den Knopf legen; die Blase steht darunter, wenn Platz ist, sonst darüber
  function legen() {
    raf = 0;
    if (!ziel || !ziel.isConnected) return ende();
    const r = ziel.getBoundingClientRect(), rand = 6, vw = innerWidth, vh = innerHeight;
    Object.assign(licht.style, { left: (r.left - rand) + 'px', top: (r.top - rand) + 'px', width: (r.width + 2 * rand) + 'px', height: (r.height + 2 * rand) + 'px', borderRadius: 'max(20px, ' + (getComputedStyle(ziel).borderTopLeftRadius || '0px') + ')' });   // T1: rund wie das Ziel
    const nav = ziel.closest('nav') ? null : [...document.querySelectorAll('.kn-leiste, nav.mn:not([hidden])')].find((x) => x.getClientRects().length && x.getBoundingClientRect().top > vh / 2), unten = nav ? Math.min(vh, nav.getBoundingClientRect().top) : vh;   // nicht über den Menü-Knopf unten
    const bw = Math.min(340, vw - 32), bh = blase.offsetHeight || 170;
    let top = r.bottom + 14; if (top + bh > unten - 10) top = Math.max(12, r.top - bh - 14);
    const left = Math.max(16, Math.min(vw - bw - 16, r.left + r.width / 2 - bw / 2));
    Object.assign(blase.style, { width: bw + 'px', left: left + 'px', top: top + 'px' });
  }
  const neuLegen = () => { if (!raf) raf = requestAnimationFrame(legen); };
  function zeige(n) {
    i = Math.max(0, Math.min(schritte.length - 1, n));
    ziel = schritte[i].ziel();
    if (!sichtbar(ziel)) return i < schritte.length - 1 ? zeige(i + 1) : ende();
    titel.textContent = schritte[i].titel; text.textContent = schritte[i].text;
    weiter.textContent = i < schritte.length - 1 ? 'Weiter' : 'Fertig';
    zurueck.hidden = i === 0;
    punkte.textContent = ''; schritte.forEach((s, j) => punkte.append(h('i', { class: j === i ? 'an' : null })));
    if (!ziel.closest('nav')) { const r = ziel.getBoundingClientRect(); if (r.top < 70 || r.bottom > innerHeight - 220) ziel.scrollIntoView({ block: 'center' }); }
    legen(); requestAnimationFrame(legen);
    [250, 600, 1200].forEach((ms) => setTimeout(() => { if (TOUR_AUS === ende) neuLegen(); }, ms));   // Einblenden verschiebt die Karten noch: Licht danach nochmal genau auflegen (25.12.2026)
    try { weiter.focus({ preventScroll: true }); } catch (e) { /* egal */ }
  }
  // Ein Tipp außerhalb der Blase geht an die App und beendet die Tour (nichts wird festgehalten)
  const draussen = (e) => { if (!blase.contains(e.target)) ende(); };
  const taste = (e) => { if (e.key === 'Escape') ende(); };
  function ende() {
    if (!TOUR_AUS) return;
    try { localStorage.setItem(TOUR_KEY, 'gesehen'); } catch (e) { /* egal */ }
    document.removeEventListener('pointerdown', draussen, true); document.removeEventListener('keydown', taste, true);
    removeEventListener('scroll', neuLegen, true); removeEventListener('resize', neuLegen);
    if (raf) cancelAnimationFrame(raf);
    licht.remove(); blase.remove(); TOUR_AUS = null;
  }
  TOUR_AUS = ende;
  document.body.append(licht, blase);
  document.addEventListener('pointerdown', draussen, true); document.addEventListener('keydown', taste, true);
  addEventListener('scroll', neuLegen, true); addEventListener('resize', neuLegen);
  zeige(0);
}
// Seitenwechsel: oben anfangen und den Fokus auf die Überschrift der neuen Seite setzen (Tastatur und Vorlesen wissen, wo sie sind)
function geh(id) {
  if (TOUR_AUS) TOUR_AUS();   // Tour zu, wenn die Seite wechselt (auch per Tastatur)
  const von = MENUE_REIHE.indexOf(S.ansicht === 'fortschritt' ? 'statistik' : S.ansicht), nach = MENUE_REIHE.indexOf(id);
  S.weg = von < 0 || nach < 0 || von === nach ? null : nach > von ? 'vor' : 'zurueck';   // Seitenwechsel gleitet aus der Richtung, in der die Seite im Menü liegt (menue.css)
  if (id !== S.ansicht) Essen.aufHeute();
  seiteMerken(id);
  S.ansicht = id; zeichne(); window.scrollTo(0, 0);
  const t = document.querySelector('#ansicht h1');
  if (t) { t.setAttribute('tabindex', '-1'); try { t.focus({ preventScroll: true }); } catch (e) { /* nichts */ } }
}
// Rücktaste wie in einer App (26.12.2026): Von jeder Seite führt sie erst auf „Heute“ zurück (an dieselbe Stelle), erst von dort aus der App hinaus. Vorher ging sie von „Essen“ direkt hinaus.
// Es gibt immer nur einen Eintrag { seite }, egal wie oft man im Menü wechselt.
let HEUTE_Y = 0;
function seiteMerken(id) {
  if (!S.plan) return;
  const st = history.state, da = !!(st && (st.seite || st.ebene));   // ebene: gerade ging „nicht fit“ oder die Hilfe zu, ihr Schritt wird weiterbenutzt
  if (S.ansicht === 'heute') HEUTE_Y = window.scrollY;
  if (ZURUECK_LEISE) { nachObenSpaeter(); window.addEventListener('popstate', () => setTimeout(() => seiteMerken(S.ansicht), 0), { once: true }); return; }   // ein Blatt oder Training geht gerade erst zu (history.back() kommt verzögert): danach eintragen
  if (id !== 'heute') { const neu = { ...(st && st.demo ? { demo: 1 } : {}), seite: id }; if (da) history.replaceState(neu, ''); else { try { history.scrollRestoration = 'manual'; } catch (e) { /* alte Browser */ } history.pushState(neu, ''); } }
  else if (da) { ZURUECK_LEISE = true; nachObenSpaeter(); history.back(); }
}
// Zurück oder vor im Verlauf: true = hat die Seite gewechselt
function seiteAusVerlauf(st) {
  if (!S.plan || TM.el) return false;
  const seite = st && st.seite;
  if (seite ? !MENUE_REIHE.includes(seite) : st ? !st.demo : S.plan.id === 'beispiel') return false;   // fremder Eintrag; im Beispiel ohne Eintrag geht es zur Startseite (beispielEnde)
  const ziel = seite || 'heute'; if (ziel === S.ansicht) return false;
  if (TOUR_AUS) TOUR_AUS();
  S.weg = 'zurueck'; Essen.aufHeute(); S.ansicht = ziel; zeichne();
  const y = ziel === 'heute' ? HEUTE_Y : 0; window.scrollTo(0, y); requestAnimationFrame(() => window.scrollTo(0, y));
  return true;
}
// Farbwelt mit einem Tipp (18.11.2026, antippen.js „dk-look“): die Ansicht sofort in den neuen Farben neu zeichnen, ohne Neuladen; man bleibt auf derselben Seite an derselben Stelle
window.addEventListener('dk-look', () => { const y = window.scrollY; zeichne(); window.scrollTo(0, y); });
// Was die App zeigt: Code-Eingabe, Sperre nach Ablauf, Analyse, Warten auf den Plan, der Plan selbst oder Willkommen
function zustand() {
  if (S.laedt) return 'laedt';   // kurzer Link: Plan wird gerade geholt
  if (S.wartet) return 'code';
  const ko = aktivesKonto(), p = aktiverPlan();
  if (ko && ko.aus) return 'pausiert';   // Schalter „aus“ bei Devin (Code-Briefkasten, 19.11.2026)
  if (ko && (!p || p.id === ko.id)) {
    if (abgelaufen(ko)) return 'abgelaufen';
    if (!ko.plan) return ko.warten || ko.analyse === 'geschickt' ? 'warten' : 'analyse';
  }
  return p ? 'plan' : 'willkommen';
}
function zeichne() {
  Rang.aufraeumen();   // die 3D-Figur der Rang-Seite nicht weiterlaufen lassen
  const z = zustand();
  const skVorher = skelettVorher(z);   // Ladebild (14.12.2026): Skelett bleibt stehen, solange geladen wird; danach blendet es über der neuen Ansicht aus. Vor „start“ messen, sonst rutscht es beim Ausblenden
  S.konto = aktivesKonto();
  document.body.classList.toggle('start', z === 'willkommen' && !installiert());
  if (z !== 'willkommen') { startWeg(); if (z !== 'laedt') BasicPlan.weg(); }   // B3
  if (window.DKWelten) DKWelten.los(null);   // die Startseite schaltet sie wieder ein, sobald sie steht
  S.plan = z === 'plan' ? aktiverPlan() : null;
  $('#wer').textContent = S.plan ? (navigator.onLine === false ? 'Offline · alles da' : S.plan.id === 'beispiel' ? 'Beispieldaten' /* B18 */ : vorname(S.plan.n || (S.konto && S.konto.id === S.plan.id ? S.konto.n : ''))) : '';   // Plan aus dem Briefkasten: ohne Namen
  CoachRaum.leiste(S.plan ? raumOpt(S.plan) : null);   // Flamme oben in der Leiste, auf jeder Seite der App
  if (skVorher === 'bleibt') { menue(z); return; }
  const ziel = $('#ansicht'); ziel.textContent = '';
  // Ruhig und schön (19.11.2026): nur der echte Seitenwechsel blendet ein; Neuzeichnen derselben Seite (Haken, Farbwelt) bleibt ruhig
  const ansichtSchluessel = z + '|' + (z === 'plan' ? S.ansicht : '');
  ziel.classList.toggle('still', ansichtSchluessel === S.letzteAnsicht); S.letzteAnsicht = ansichtSchluessel;
  if (S.weg) ziel.dataset.weg = S.weg; else delete ziel.dataset.weg;   // nur beim Wechsel über geh(); die Seite ist eben neu gebaut, so startet keine Animation doppelt
  S.weg = null;
  const ansicht = { laedt: laedtAnsicht, code: codeAnsicht, pausiert: pausiertAnsicht, abgelaufen: abgelaufenAnsicht, analyse: analyseAnsicht, warten: wartenAnsicht, willkommen: startseite }[z]
    || { heute: ansichtHeute, plan: ansichtPlan, uebungen: ansichtUebungen, rang: ansichtRang, status: ansichtStatus, essen: ansichtEssen, gesund: ansichtGesund, info: ansichtInfo, statistik: ansichtStatistik, fortschritt: ansichtStatistik, mehr: ansichtMehr }[S.ansicht] || ansichtHeute;
  try { ziel.append(...[codeFehlerKarte(z), umzugKarte(), umzugFertigKarte(), z === 'plan' ? laufOffenKarte() : null, ansicht()].flat().filter(Boolean)); }
  catch (e) {   // Kaputte Daten dürfen nie einen weißen Bildschirm ergeben: Ein neuer Link von Devin hilft immer weiter
    console.error(e); ziel.textContent = '';
    ziel.append(h('section', { class: 'block willkommen' }, logo(), h('h1', { text: 'Hier stimmt etwas nicht' }),
      h('p', { class: 'leise', text: 'Die gespeicherten Daten passen nicht zusammen. Füg Devins letzte Nachricht nochmal ein, dann geht es weiter.' }), einfuegenBlock('Link von Devin einfügen')));
  }
  if (skVorher) skelettAusblenden(ziel, skVorher);
  standbilder(lade3d, [...document.querySelectorAll('[data-vorschau]')].filter((el) => el.dataset.vorschau && !el.querySelector('img')), (id) => (id.startsWith('tag|') ? muskelBildDaten(id) : UEBUNGEN[id])).catch(() => {});
  // laufendes Training nach Neuladen wieder zeigen. Seit 24.11.2026 nur, wenn der letzte Schritt keine 30 Minuten her ist und es nicht ausgeblendet wurde:
  // Wer Stunden später öffnet, sieht auf „Heute“ zuerst das offene Training mit Stand und „Training fortsetzen“.
  if (LAUF && LAUF.phase !== 'fertig' && !TM.el && !LAUF.gym && !TM.klein && !LAUF.klein && uhrJetzt() - (LAUF.seit || 0) < 30 * 60000) setTimeout(timerZeigen, 0);
  menue(z);   // Menü im Viertelkreis (08.12.2026): Inhalt passend zum Zustand, schnelle Wege von „Heute“ auf jeder Seite
  if (z === 'plan' && S.ansicht === 'heute') tourPlanen();   // Einfacher (02.12.2026): kurze Tour beim ersten Öffnen
}

/* ---------- Willkommen ---------- */
/* ---------- Code-Leiste (07.11.2026, Devin: „eine Leiste, wo du auf der Webseite deinen Code direkt eingeben kannst … als Erstes gezeigt“) ----------
   Der Kunde tippt nur den Code aus Devins Nachricht. Die Seite fragt den Code-Briefkasten (Google-Skript in Devins Konto) mit einer Prüfsumme
   des Codes, nie mit dem Code selbst, und bekommt den verschlüsselten Plan zurück. Danach läuft alles wie beim Link: Code schließt auf, anmelden(). */

/* ---------- Code-Briefkasten, Fassung 4 (19.11.2026, Devin: „dass wirklich der Login … perfekt abgelaufen wird“, „so eine Leiste … an und aus … steuern“) ----------
   Der Briefkasten kennt jeden Code, sobald Devin ihn in der Trainer-Seite erstellt: kein Freischalten, keine Mail nötig, auch 12 Ziffern und Codes per WhatsApp.
   Ein Code geht beliebig oft (Safari, App vom Home-Bildschirm, neues Handy): Das iPhone trennt Safari und Home-Bildschirm-App, ein Einmalcode sperrte dort aus.
   Sperren geht über Devins Schalter an/aus: Dann sagt der Briefkasten „aus“, die App sperrt und löscht den Plan vom Handy (Code und eigene Trainings bleiben,
   schaltet Devin wieder an, kommt der Plan von selbst zurück). Ohne Internet bleibt alles, wie es ist (offline zuerst): Die Sperre greift beim nächsten Öffnen mit Internet.
   Gefragt wird nur mit der Prüfsumme des Codes. Im Briefkasten liegt nur der verschlüsselte Plan, ohne Name und andere persönliche Daten (die kommen nur mit dem Link).
   Briefkasten vor Fassung 4 (ohne doPost): Die App fällt auf den alten Weg (?k=) zurück, alles geht wie vorher. */
async function pruefsummeVon(salz, text) {
  const roh = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salz + text));
  return Array.from(new Uint8Array(roh), (b) => b.toString(16).padStart(2, '0')).join('');
}
// Google liefert ab und zu eine Fehlerseite statt der Antwort (25.12.2026 gemessen): bis zu zweimal nachfassen, erst dann „Prüf dein Internet“.
// Gefahrlos, denn der Briefkasten wird hier nur gelesen. Gesendetes (eingangSenden) wiederholt die App nie von selbst, sonst käme es doppelt an.
async function briefFragen(daten, ms) {
  const start = Date.now(), grenze = (ms || 20000) / 2;
  let r = await briefEinmal(daten, ms);
  for (let i = 0; i < 2 && !r.ok && r.grund === 'netz' && !r.voll && navigator.onLine !== false && Date.now() - start < grenze; i++) {
    await new Promise((ok) => setTimeout(ok, 700 * (i + 1)));
    r = await briefEinmal(daten, ms);
  }
  return r;
}
async function briefEinmal(daten, ms) {   // POST mit JSON als Text: kein Vorab-Check des Browsers, keine Cookies, nichts in der Adresse
  if (!KONTAKT.briefkasten) return { ok: false, grund: 'ohne' };
  if (navigator.onLine === false) return { ok: false, grund: 'netz' };
  const stopp = new AbortController(), uhr = setTimeout(() => stopp.abort(), ms || 20000);
  try {
    const r = await fetch(KONTAKT.briefkasten, { method: 'POST', body: JSON.stringify(daten), cache: 'no-store', credentials: 'omit', redirect: 'follow', signal: stopp.signal });
    if (!r.ok) return { ok: false, grund: 'netz' };
    const text = await r.text();
    try { const j = JSON.parse(text); return j && typeof j === 'object' && !Array.isArray(j) ? j : { ok: false, grund: 'alt' }; } catch (e) { return { ok: false, grund: /doPost/.test(text) ? 'alt' : 'netz', voll: /Limit|überschritten|quota|exceeded|too many/i.test(text) }; }   // vor Fassung 4: HTML „doPost nicht gefunden“; jede andere Seite ist eine Störung bei Google (28.12.2026: sonst hieß es „Code unbekannt“): nachfassen, nur nicht bei vollem Google-Limit
  } catch (e) { return { ok: false, grund: 'netz' }; } finally { clearTimeout(uhr); }
}
async function codeFrage(code) { const z = K.appCodeNormal(code); return { k: await pruefsummeVon('dk-zugang|', z), l: z.length }; }
// Darf dieser Code gerade rein? Nein nur, wenn der Briefkasten ausdrücklich „aus“ sagt. Kein Netz, alter Briefkasten, noch nicht eingetragen: ja (offline zuerst).
async function freiFuer(code) {
  if (!KONTAKT.briefkasten || navigator.onLine === false) return true;
  const r = await briefFragen(Object.assign({ a: 'stand', t: Date.now() + 864e5 }, await codeFrage(code)), 8000);   // t in der Zukunft: nur an/aus, kein Plan
  return !(r.ok && r.an === false);
}
// Devin hat den Zugang ausgeschaltet: Plan vom Handy, das Konto bleibt mit Code (schaltet er wieder an, kommt der Plan von selbst zurück)
function sperren(id) {
  kontoSetzen(id, { aus: Date.now() });
  const plaene = speicher.lies('dk_plaene', {}); delete plaene[id]; speicher.schreib('dk_plaene', plaene);
  if (LAUF && LAUF.plan === id) laufSchliessen();
  S.tagWahl = null;
}
// Neuer Stand oder Sperre von Devin: beim Öffnen, bei Rückkehr in die App und wenn das Internet wiederkommt. Nie mitten im Training oder Gym.
let STAND_ZULETZT = 0;
// Fassung 5 (22.11.2026, Devin: „nach der Zahlung automatisch wieder drin“): Das Ende, das der Briefkasten nennt, gilt, auch ohne neuen Plan
// (Verlängerung nach Zahlung). Früher als bisher = „abgelaufen“, später = wieder drin, leer = ohne Ende. Nur ein Datum oder leer wird übernommen.
function bisUebernehmen(id, r) {
  if (!id || !r || typeof r.bis !== 'string' || (r.bis && !/^\d{4}-\d{2}-\d{2}$/.test(r.bis))) return false;
  const ko = konten()[id];
  if (!ko || (ko.bis || '') === r.bis) return false;
  kontoSetzen(id, { bis: r.bis });
  return true;
}
// Zeit des Eintrags im Briefkasten merken (nach einer Zeile „Plan behalten“ ist sie neuer als die Zeit im Plan): sonst holt die App bei jedem Öffnen denselben Plan.
// Erst nach anmelden aufrufen, sonst hielte anmelden den Plan für älter und nähme ihn nicht.
function standMerken(id, r) {
  const ko = konten()[id];
  if (ko && r && typeof r.t === 'number' && r.t > (ko.t || 0) && r.t <= Date.now() + 1728e5) kontoSetzen(id, { t: r.t });
}
async function zugangPruefen(vonHand) {
  const ko = aktivesKonto();
  if (!ko || !ko.code || !KONTAKT.briefkasten) return 'kein';
  if (navigator.onLine === false) return 'offline';
  if (!vonHand && (Date.now() - STAND_ZULETZT < 60000 || document.querySelector('.raum, .tm, .gp-fenster, .blatt.offen'))) return 'warte';
  STAND_ZULETZT = Date.now();
  const hatPlan = !!speicher.lies('dk_plaene', {})[ko.id];
  const r = await briefFragen(Object.assign({ a: 'stand', t: hatPlan || !ko.plan ? ko.t || 0 : 0 }, await codeFrage(ko.code)));   // Plan fehlt (war aus): ganz neu holen
  if (!r.ok) return r.grund || 'netz';   // alt, unbekannt (noch nicht eingetragen), netz, pause: nichts ändern
  if (r.an === false) { sperren(ko.id); zeichne(); return 'aus'; }
  const warAus = !!ko.aus;
  if (warAus) kontoSetzen(ko.id, { aus: null });
  const bisNeu = bisUebernehmen(ko.id, r);   // Verlängerung nach Zahlung oder Ablauf: gilt sofort, ohne neuen Plan
  if (r.erneuert || !r.neu || typeof r.z !== 'string') { if (warAus || bisNeu) zeichne(); return r.erneuert ? 'erneuert' : bisNeu ? 'bis' : 'aktuell'; }
  const st = await standOeffnen(ko.code, r.z);
  if (!st || st.d.k !== ko.id) { if (warAus) zeichne(); return 'passt-nicht'; }
  if (!siegelGilt(st.siegel)) { if (warAus) zeichne(); return 'siegel'; }   // nicht übernehmen, der Plan auf dem Handy bleibt
  const d = st.d;
  if (!vonHand && (document.querySelector('.raum, .tm, .gp-fenster, .blatt.offen') || beschaeftigt())) { STAND_ZULETZT = 0; return 'warte'; }   // inzwischen ein Training oder Fenster geöffnet oder etwas getippt: später
  const ansichtVorher = S.ansicht;
  anmelden(d, ko.code, r.z);
  bisUebernehmen(ko.id, r);   // der Plan trägt das Ende vom Erstellen, der Briefkasten kennt die Verlängerung
  standMerken(ko.id, r);
  if (!vonHand) S.ansicht = ansichtVorher;   // von selbst: die Seite bleibt, wo man war
  zeichne(); fotosVorladen();
  return 'neu';
}
/* Direkt beim Kunden (28.12.2026, Devin: „wenn ich einen Charakter ändere, dass er direkt bei den Kunden erscheint“): Bisher fragte die App nur beim Öffnen. Bleibt sie offen,
   sieht sie jetzt von selbst nach, in wachsenden Abständen und höchstens dreimal je Öffnen: Jede Frage kostet Google-Kontingent, das sich alle Kunden teilen (im Dezember 2026 war es leer und der Briefkasten stand). Nie im Training,
   nie bei offenem Fenster, nie beim Tippen. Antwortet der Briefkasten nicht, ist Ruhe bis zum nächsten Öffnen. Neues meldet anmelden („Neuer Stand von Devin ist da“). */
const tipptGerade = () => { const a = document.activeElement; return !!a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable); };
const fensterOffen = () => [...document.querySelectorAll('dialog[open], [role="dialog"]')].some((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden');   // auch die Einführung: Neuzeichnen würde sie schließen
const beschaeftigt = () => tipptGerade() || fensterOffen();
const trainingLaeuft = () => !!LAUF && LAUF.phase !== 'fertig' && uhrJetzt() - (LAUF.seit || 0) < 30 * 60000;   // auch minimiert: nicht mitten im Training den Plan tauschen
const NACHSEHEN_MIN = [2, 4, 8];   // Minuten bis zur nächsten Frage
let NACHSEHEN_UHR = null, NACHSEHEN_MAL = 0;
function nachsehenPlanen(vonVorn) {
  clearTimeout(NACHSEHEN_UHR); if (vonVorn) NACHSEHEN_MAL = 0;
  if (document.visibilityState !== 'visible' || NACHSEHEN_MAL >= NACHSEHEN_MIN.length) return;
  NACHSEHEN_UHR = setTimeout(async () => {
    if (document.visibilityState !== 'visible') return;
    let r = 'warte';
    if (!beschaeftigt() && !trainingLaeuft()) { try { r = await zugangPruefen(); } catch (e) { r = 'netz'; } }
    if (!/^(warte|kein|offline|aktuell|neu|bis|aus)$/.test(r)) return;
    if (!/^(warte|kein|offline)$/.test(r)) NACHSEHEN_MAL++;   // nur echte Fragen zählen; „kein“ = noch nicht eingeloggt
    nachsehenPlanen();
  }, NACHSEHEN_MIN[NACHSEHEN_MAL] * 60000);
}
// Offline klar anzeigen
function netzAnzeigen() {
  let el = document.getElementById('netz-hinweis');
  if (navigator.onLine !== false) { if (el) el.remove(); return; }
  if (el) return;
  document.body.append(h('div', { id: 'netz-hinweis', class: 'netz-hinweis', role: 'status' }, h('b', { text: 'Offline' }), h('span', { text: Object.keys(speicher.lies('dk_plaene', {}) || {}).length ? ' · Dein Plan geht trotzdem. Neues kommt, sobald du wieder online bist.' : ' · Gerade kein Internet. Sobald du wieder online bist, geht es weiter.' })));
}
const CODE_TEXTE = {
  netz: 'Das hat gerade nicht geklappt. Prüf dein Internet und versuch es gleich nochmal.',
  abgelehnt: 'Nichts geändert. Du bleibst in deinem bisherigen Konto.',
  unbekannt: 'Diesen Code kennt die Seite nicht. Prüf die Ziffern in Devins Nachricht. Hat er ihn gerade erst erstellt? Dann tipp gleich nochmal auf Einloggen.',
  'passt-nicht': 'Der Code passt nicht. Schau nochmal in Devins Nachricht.',
  aus: 'Dein Zugang ist gerade ausgeschaltet. Schreib Devin, dann schaltet er ihn wieder an.',
  erneuert: 'Für dich gibt es einen neuen Code. Nimm den Code aus Devins neuester Nachricht.',
  abgelaufen: 'Dein Zugang ist abgelaufen. Ist er verlängert, geht derselbe Code wieder, ohne neuen Link.',
  pause: 'Zu viele falsche Versuche mit alten Codes. Bitte in 10 Minuten nochmal.',
  'siegel-alt': 'Dein Plan bei Devin hat noch kein Echtheitssiegel. Schreib Devin, dann öffnet er kurz seine Trainer-Seite und dein Code geht wieder.',   // Echtheitssiegel (01.12.2026)
  'siegel-falsch': 'Dein Plan bei Devin passt nicht zum Echtheitssiegel. Schreib Devin, er schickt dir einen neuen Link.',
  abgemeldet: 'Du hast dich auf diesem Handy abgemeldet. Tipp auf „Einloggen“, wenn du wieder rein willst.'   // Klarer (02.12.2026)
};
async function codeHolen(code) {
  const ziffern = K.appCodeNormal(code), frage = await codeFrage(ziffern);
  let r = await briefFragen(Object.assign({ a: 'holen' }, frage));
  if (!r.ok && r.grund === 'unbekannt') { await new Promise((ok) => setTimeout(ok, 3500)); r = await briefFragen(Object.assign({ a: 'holen' }, frage)); }   // gerade erst erstellt: einmal nachfassen
  let teil = '';
  if (r.ok && typeof r.z === 'string') teil = r.z.trim();
  else if (r.grund === 'alt') {   // Briefkasten vor Fassung 4: GET wie bisher
    const stopp = new AbortController(), uhr = setTimeout(() => stopp.abort(), 20000);
    try {
      const g = await fetch(KONTAKT.briefkasten + '?k=' + frage.k, { cache: 'no-store', credentials: 'omit', redirect: 'follow', signal: stopp.signal });
      if (!g.ok) return 'netz';
      teil = (await g.text()).trim();
    } catch (e) { return 'netz'; } finally { clearTimeout(uhr); }
  } else return { aus: 'aus', abgelaufen: 'abgelaufen', erneuert: 'erneuert', pause: 'pause', unbekannt: 'unbekannt' }[r.grund] || 'netz';
  if (!teil || teil === 'leer' || !/^[A-Za-z0-9_-]{20,}$/.test(teil)) return 'unbekannt';
  const st = await standOeffnen(ziffern, teil);
  if (!st) return 'passt-nicht';
  if (!siegelGilt(st.siegel)) return st.siegel === 'falsch' ? 'siegel-falsch' : 'siegel-alt';
  const d = st.d;
  if (konten()[d.k] && konten()[d.k].aus) kontoSetzen(d.k, { aus: null });   // der Code geht wieder: Devin hat angeschaltet
  if (anmelden(d, ziffern, teil) === false) return 'abgelehnt';
  bisUebernehmen(d.k, r);   // erstes Holen: das Ende aus dem Briefkasten (nach einer Zahlung später als im Plan)
  standMerken(d.k, r);
  return 'ok';
}
/* Kurzer Link mit Code (21.11.2026, Devin: „ein kleiner Link … der Kunde gibt einmal den Code ein und dann direkt wird das funktionieren … er kriegt direkt seinen Trainingsplan“):
   devin-kanke.com/#c=<Code>. Antippen reicht: Die App holt den Plan mit dem Code beim Briefkasten, wie die Code-Leiste. Ist der Code gerade erst erstellt, fasst sie
   noch zweimal nach (der Briefkasten holt Devins Entwurf in Sekunden ab). Kein Netz oder ein anderer Grund: Code-Leiste mit dem Code vorbelegt und einem klaren Satz.
   Steht das Konto schon auf diesem Handy, geht der Link ohne Netz auf (Neues holt zugangPruefen). Den Code nimmt die App aus der Adresszeile, außer in Safari am iPhone:
   Dort nimmt „Zum Home-Bildschirm“ den Link mit, und die App vom Home-Bildschirm loggt damit beim ersten Start von selbst ein. */
async function codeLinkEinlesen(ziffern) {
  linkAusAdresse();
  const da = Object.values(konten()).find((k) => k && k.code && K.appCodeNormal(k.code) === ziffern);
  if (da && !da.aus) { speicher.schreib('dk_konto', da.id); speicher.schreib('dk_aktiv', da.id); S.codeLink = null; S.codeFehler = null; return true; }
  // Klarer (02.12.2026): Mit diesem Code hat sich jemand auf diesem Handy abgemeldet. Steht der Link noch in der Adresse oder im Verlauf (Neuladen, Zurück-Taste),
  // loggt er nicht von selbst wieder ein: Die Code-Leiste zeigt den Code, erst „Einloggen“ holt den Plan.
  if ((speicher.lies('dk_abgemeldet', []) || []).includes(await pruefsummeVon('dk-abgemeldet|', ziffern))) { S.codeLink = ziffern; S.codeFehler = 'abgemeldet'; S.laedt = false; return true; }
  S.codeLink = ziffern; S.codeFehler = null; S.laedt = true;
  if (typeof farbeVorab === 'function') farbeVorab(ziffern);   // Ladebild (14.12.2026): schon beim Laden die Farbwelt nach dem Login (das frühe Skript in index.html tut das beim Öffnen)
  zeichne();
  let aus = await codeHolen(ziffern);
  for (let i = 0; i < 2 && aus === 'unbekannt'; i++) { await new Promise((ok) => setTimeout(ok, 4000)); aus = await codeHolen(ziffern); }
  if (typeof ladebildEnde === 'function') await ladebildEnde();   // Ladebild: Mindestzeit, Farbwelt zurück, wenn kein neues Konto dazukam
  S.laedt = false;
  if (aus === 'ok') { S.codeLink = null; fotosVorladen(); return true; }
  S.codeFehler = aus;   // die Code-Leiste zeigt den Code und den Grund; kommt das Internet wieder, versucht die App es von selbst nochmal
  return true;
}
function laedtAnsicht() { SK_SEIT = performance.now(); return [planSkelett()]; }   // Ladebild (14.12.2026): die Form von „Heute“ statt der allgemeinen Formen
/* Ladebild (14.12.2026, Devin: „… wenn du dann sozusagen lädst, dass da der Skelett-Ladebildschirm entsteht und du sozusagen die Grundstruktur siehst von einem Plan“):
   Kurzer Link (#c=) und „Einloggen“ auf der Startseite zeigen sofort die Form von „Heute“. Fassung 4 (17.12.2026): die Form des neuen Designs mit Gruß, Karte „Dein Training heute“, Warnhinweis,
   rundem START und „Deine Übungen“ als schwebenden Karten. „Zusammen trainieren“ ist nur dabei, wenn es das danach auch gibt (partner_server in kontakt.json; build.js schreibt dann data-partner an <html>).
   Das erste Bild zeigt nur drei leere Flächen an ihrer endgültigen Stelle (.sk-vorab: Gruß, Karte, START), ohne Text und Verlauf: Text setzen und viele Elemente kosteten dort messbar Zeit.
   Erst wenn der Browser meldet, dass es da ist (first-contentful-paint; kennt er das nicht, einfach ein Bild später; zur Sicherheit nach 1,5 s), kommt der Rest dazu (frühes Skript in index.html).
   Das frühe Skript greift nicht, wenn das Konto schon auf dem Handy ist (der Plan geht ohne Laden auf) oder sich jemand abgemeldet hat (Code-Leiste). Beim ersten Konto zeigt es schon Obsidian, merkt es aber nicht.
   FORM ÄNDERN: alles in index.html. CSS „Ladebild“ = Lage und Größe der drei Flächen. Die Rechenwege sind dieselben wie in start-knopf.css (Höhe des Bereichs, --sk-mass, --sk-zeile, Regeln nach Breite und Höhe):
   Ändert sich dort etwas, muss es hier mitgehen, pruefe-ladebild.js wird sonst rot. Was sonst dazugehört: einmal in der Vorlage „sk-form“, mit eigenem kleinen <style>, das der Browser erst nach dem ersten Bild liest.
   Der Schimmer ist EINE Licht-Ebene (.skp-licht): 4 Durchgänge, nur transform, aus bei „Bewegung reduzieren“. In index.html stehen nur kurze Kommentare, damit die Seite klein bleibt.
   Beim „Einloggen“ kommt zuerst wie bisher „Prüfe …“, ein Bild später das Skelett. Der echte Plan erscheint an derselben Stelle: Das Skelett liegt noch kurz darüber, beide blenden in 240 ms über
   (nur Deckkraft, nichts rutscht), bei „Bewegung reduzieren“ sofort. Mindestens 400 ms Skelett, damit eine schnelle Antwort nicht nur aufblitzt. Der Satz „Dein Plan wird geladen …“ steht genau dort, wo danach
   „Dein Training heute“ steht (role="status"). Ob heute ein Trainingstag ist, weiß die Seite beim Laden noch nicht: Am Ruhetag blendet statt START der Ruhetag ein. */
const SK_MINDEST = 400, SK_AUSBLENDEN = 240;
let SK_SEIT = 0;   // seit wann das Skelett zu sehen ist (performance.now); das aus index.html steht seit dem Seitenstart (0)
function planSkelett() {   // die Form steht einmal in index.html (Vorlage „sk-form“); fehlt sie, bleibt das allgemeine Skelett
  const v = document.getElementById('sk-form');
  return v && v.content && v.content.firstElementChild ? v.content.firstElementChild.cloneNode(true) : skelett('Dein Plan wird geladen. Das dauert nur ein paar Sekunden.');
}
// Steht das Skelett schon (aus index.html oder vom Einloggen)? Dann bleibt es beim Neuzeichnen stehen ('bleibt': kein zweites Einblenden, der Schimmer läuft weiter).
// Kommt etwas anderes (Plan, Startseite mit Grund, Analyse …), gibt es das Skelett zurück, damit zeichne() es über der neuen Ansicht ausblenden kann.
function skelettVorher(z) {
  const ziel = $('#ansicht'), sk = ziel ? [...ziel.children].find((el) => el.classList.contains('sk-plan')) : null;
  if (!sk || (sk.classList.contains('sk-vorab') && document.documentElement.dataset.laden !== 'plan')) return null;
  if (z === 'laedt') { S.letzteAnsicht = 'laedt|'; return 'bleibt'; }
  const r = sk.getBoundingClientRect();   // Lage jetzt merken: Die neue Ansicht (z. B. die Startseite) kann #ansicht anders breit machen
  return { sk, x: r.left + window.scrollX, y: r.top + window.scrollY, b: r.width };
}
function skelettAusblenden(ziel, vorher) {
  delete document.documentElement.dataset.laden;
  ziel.classList.add('still');   // der Plan steht sofort an seiner Stelle, ohne das übliche Hochgleiten der Seite
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;   // „Bewegung reduzieren“: direkt wechseln
  const sk = vorher.sk, st = sk.querySelector('[role=status]');
  if (st) st.removeAttribute('role');
  sk.classList.remove('sk-vorab'); sk.removeAttribute('aria-busy');
  const geist = h('div', { class: 'inhalt still sk-geist', 'aria-hidden': 'true', style: 'left:' + vorher.x + 'px;top:' + vorher.y + 'px;width:' + vorher.b + 'px' }, sk);
  ziel.classList.add('sk-ein');   // echtes Überblenden: der Plan geht von 0 auf 1, während das Skelett von 1 auf 0 geht (kein doppelter Text in voller Stärke)
  document.body.append(geist);
  requestAnimationFrame(() => requestAnimationFrame(() => { ziel.classList.add('sk-ein-lauf'); ziel.classList.remove('sk-ein'); geist.classList.add('sk-aus'); }));
  setTimeout(() => { geist.remove(); ziel.classList.remove('sk-ein', 'sk-ein-lauf'); }, SK_AUSBLENDEN + 160);   // auch ohne Bilder (Hintergrund-Tab): nie unsichtbar stehen bleiben
}
// Erstes Einloggen auf diesem Handy: schon beim Laden die Farbwelt nach dem Login (farbeNachLogin: Obsidian), so springt die Farbe nicht, wenn der Plan kommt.
// Steht schon ein Konto auf dem Handy (z. B. neuer Code fürs selbe Konto), bleibt die eigene Farbwelt: anmelden() stellt dann auch nicht um.
// Nur zeigen, nicht merken; geht es nicht weiter, kommt die vorige Farbwelt zurück (farbeZurueck).
function farbeVorab(ziffern) {   // ziffern: für später (Code bekannt), heute zählt nur, ob schon ein Konto da ist
  const r = document.documentElement;
  if (r.dataset.look === 'obsidian' || Object.values(konten()).some((k) => k && k.id)) return;
  r.dataset.lookVorher = r.dataset.look || ''; r.dataset.look = 'obsidian';
  const m = $('meta[name=theme-color]'); if (m) m.content = LOOK_LEISTE.obsidian;
  try { window.dispatchEvent(new CustomEvent('dk-look', { detail: 'obsidian' })); } catch (e) {}   // Vorschaubilder neu in dieser Farbwelt
}
function farbeZurueck() {
  const r = document.documentElement, vorher = r.dataset.lookVorher;
  if (vorher == null) return;
  delete r.dataset.lookVorher;
  let gemerkt = null; try { gemerkt = localStorage.getItem('dk_look'); } catch (e) {}
  if (!vorher || gemerkt === r.dataset.look) return;   // farbeNachLogin hat sie gemerkt: neues Konto, die Farbwelt bleibt
  r.dataset.look = vorher;
  const m = $('meta[name=theme-color]'); if (m && LOOK_LEISTE[vorher]) m.content = LOOK_LEISTE[vorher];
  try { window.dispatchEvent(new CustomEvent('dk-look', { detail: vorher })); } catch (e) {}
}
// Ende des Ladens: Mindestzeit abwarten, Farbwelt klären. Läuft, solange S.laedt noch steht (das Neuzeichnen durch „dk-look“ lässt das Skelett dann stehen).
async function ladebildEnde() {
  const rest = SK_MINDEST - (performance.now() - SK_SEIT);
  if (rest > 0) await new Promise((ok) => setTimeout(ok, rest));
  farbeZurueck();
}
// „Einloggen“ auf der Startseite: „Prüfe …“ kommt wie bisher im ersten Bild nach dem Tipp, das Skelett ein Bild später (unter Infos, „Einlösen“, ist der Plan schon da: dort bleibt es beim Knopf).
// Das Holen läuft schon, während gezeichnet wird. Im Hintergrund-Tab kommen keine Bilder: dort sofort weiter, zur Sicherheit sonst nach 1 s.
const bildZuerst = () => new Promise((ok) => { setTimeout(ok, document.hidden ? 0 : 1000); requestAnimationFrame(() => setTimeout(ok, 0)); });
function ladebildAn(code) {
  S.laedt = true; farbeVorab(K.appCodeNormal(code)); zeichne(); window.scrollTo(0, 0);
  return true;
}
// Skelett beim Laden (13.12.2026, Devin: „Skelett-Ladescreen“): dieselben ruhigen Formen wie in index.html (große Karte, zwei Zeilen, drei Karten), Farben aus der Farbwelt.
// Der Satz steht nur für Screenreader da. Der Schimmer läuft kurz und nur, solange das Skelett zu sehen ist (CSS in index.html)
function skelett(satz) {
  return h('div', { class: 'skelett', 'aria-busy': 'true' },
    h('p', { class: 'sk-sr', role: 'status', text: satz || 'Lädt …' }),
    h('div', { class: 'sk-form sk-gross', 'aria-hidden': 'true' }), h('div', { class: 'sk-form sk-zeile', 'aria-hidden': 'true' }), h('div', { class: 'sk-form sk-zeile sk-kurz', 'aria-hidden': 'true' }),
    h('div', { class: 'sk-liste', 'aria-hidden': 'true' }, h('div', { class: 'sk-form sk-karte' }), h('div', { class: 'sk-form sk-karte' }), h('div', { class: 'sk-form sk-karte' })));
}
// Nach dem ersten Einloggen auf diesem Handy: Schwarz-Gold (Devin, 21.11.2026), seit 24.11.2026 Champagner (warmes Anthrazit, Champagnergold). Wer danach selbst umschaltet, behält seine Wahl.
function farbeNachLogin() {
  try { localStorage.setItem('dk_look', 'obsidian'); } catch (e) {}   // O4 (15.12.2026): Obsidian ist der Start
  const root = document.documentElement;
  if (root.dataset.look === 'obsidian') return;
  root.dataset.look = 'obsidian';
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = '#0C0E10';
  try { window.dispatchEvent(new CustomEvent('dk-look', { detail: 'obsidian' })); } catch (e) {}
}
// QA 25.11.2026 (Rolle 10): Wer Code oder Nachricht verloren hat, fand Devin nur im Impressum. Jetzt direkt am Code-Feld.
function codeVerlorenZeile() {
  if (!KONTAKT.mail) return null;
  return h('p', { class: 'leise klein code-verloren' }, 'Code oder Nachricht verloren? ',
    h('span', { class: 'zus' }, KONTAKT.eingang ? h('button', { class: 'knopf text klein', type: 'button', onclick: () => nachrichtBlatt({ wort: 'Code verloren', titel: 'Code oder Nachricht verloren?', text: 'Devin schickt dir einen neuen per E-Mail.' }), text: 'Schreib Devin' })
      : h('a', { href: 'mailto:' + KONTAKT.mail + '?subject=' + encodeURIComponent('Code verloren'), text: 'Schreib Devin' }), ','), ' dann schickt er dir einen neuen.');   // Reparatur 09.12.2026 (Nr. 17): Komma hängt am Knopf
}
function codeLeiste(art) {   // art 'zugang': schon eingeloggt (Infos), dann heißt die Leiste „Neuer Code von Devin?“
  if (!KONTAKT.briefkasten) return null;
  const status = h('p', { class: 'klein', role: 'status', text: !art && S.codeFehler ? CODE_TEXTE[S.codeFehler] || CODE_TEXTE.netz : null });   // kurzer Link ging nicht: warum
  let laeuft = false;
  const feld = h('input', { class: 'eingabe code-feld', id: 'code-start', type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', placeholder: '0000-0000-0000',
    value: S.codeLink && (!art || S.codeFehler) ? K.appCodeAnzeige(S.codeLink) : null,
    'aria-describedby': 'code-start-hilfe',
    oninput: (e) => { const buchstaben = /[^\d\s-]/.test(e.target.value), n = codeTippen(e.target); if (n === 12) los(); else if (buchstaben && n !== 8) status.textContent = 'Der Code hat nur Ziffern, Buchstaben gehören nicht dazu.'; },   // Kunden-Test 23.11.2026
    onkeydown: (e) => { if (e.key === 'Enter') los(); } });
  const knopfText = art === 'zugang' ? 'Einlösen' : 'Einloggen';   // unter Infos ist man schon eingeloggt (Gesamttest 13.11.2026)
  const knopf = h('button', { class: 'knopf haupt', type: 'button', onclick: () => los(), text: knopfText });
  async function los() {
    if (laeuft) return;
    if (!K.appCodeGueltig(feld.value)) { status.textContent = codeFalsch(feld.value); return; }
    laeuft = true; knopf.disabled = true; knopf.textContent = 'Prüfe …'; status.textContent = 'Einen Moment, das dauert ein paar Sekunden.';
    try { const s = await pruefsummeVon('dk-abgemeldet|', K.appCodeNormal(feld.value)); speicher.schreib('dk_abgemeldet', (speicher.lies('dk_abgemeldet', []) || []).filter((x) => x !== s)); } catch (e) { /* egal */ }   // selbst eingeloggt: der Code gilt wieder
    if (!art) S.laedt = true;   // ab jetzt zeichnet jede Neuzeichnung das Ladebild
    const holt = codeHolen(feld.value).catch(() => 'netz');   // nie im Skelett hängen bleiben
    if (!art) await bildZuerst();
    const skelett = !art && ladebildAn(feld.value);   // Ladebild (14.12.2026): Einloggen zeigt die Form des Plans
    const aus = await holt;
    if (skelett) { await ladebildEnde(); S.laedt = false; }
    // Ging es nicht: dieselbe Startseite wie vorher, Code-Leiste offen mit dem Code und dem Grund (wie beim kurzen Link), Feld markiert. Code und Grund gelten nur für dieses Zeichnen.
    if (skelett && aus !== 'ok') { S.codeLink = K.appCodeNormal(feld.value); S.codeFehler = aus; zeichne(); S.codeLink = null; S.codeFehler = null; zumLogin(true); return; }
    if (aus === 'ok') { S.codeLink = null; S.codeFehler = null; zeichne(); window.scrollTo(0, 0); fotosVorladen(); toast(art === 'zugang' ? 'Fertig, dein Plan ist auf dem neuesten Stand.' : 'Fertig, du bist eingeloggt.'); return; }
    laeuft = false; knopf.disabled = false; knopf.textContent = knopfText;
    status.textContent = CODE_TEXTE[aus] || CODE_TEXTE.netz;
    feld.select();
  }
  // QA 25.11.2026 (Rolle 08): Ging ein kurzer Link nicht (z. B. kein Netz), stand der Grund unter dem ersten Bildschirm, man sah nur die Startseite.
  if (!art && S.codeFehler && S.codeFehlerGezeigt !== S.codeFehler) { S.codeFehlerGezeigt = S.codeFehler; requestAnimationFrame(() => { const l = document.querySelector('.code-leiste'); if (l) l.scrollIntoView({ block: 'center' }); }); }
  return h('section', { class: 'block code-leiste' },
    h('label', { class: 'lbl', for: 'code-start', text: art === 'zugang' ? 'Neuer Code von Devin?' : 'Schon im Team? Code von Devin' }),
    h('p', { class: 'leise klein', id: 'code-start-hilfe', text: art === 'zugang' ? 'Neue Pläne kommen von selbst, sobald du online bist. Hat Devin dir einen neuen Code geschickt? Dann hier eingeben.' : 'Hier eingeben, dann ist dein Plan da und bleibt auf dem Handy, auch ohne Internet.' }),
    h('div', { class: 'code-reihe' }, feld, knopf), status, art ? null : codeVerlorenZeile());
}
// Kurzer Link ging nicht, aber es ist schon etwas offen (Beispiel, Plan, abgelaufen): Vorher blieb das stumm, die Code-Leiste gibt es nur auf der Startseite (25.12.2026)
function codeFehlerKarte(z) {
  if (!S.codeFehler || z === 'willkommen' || z === 'laedt') return null;
  const schonFeld = z === 'abgelaufen' || (z === 'plan' && S.ansicht === 'info');   // dort steht die Code-Leiste schon
  return h('section', { class: 'block code-fehler', role: 'alert' }, h('h2', { text: 'Der Link hat nicht geklappt' }),
    h('p', { text: S.codeFehler === 'unbekannt' ? 'Diesen Code kennt die Seite nicht. Prüf die Ziffern in Devins Nachricht.' : S.codeFehler === 'abgemeldet' ? 'Mit diesem Code hast du dich hier abgemeldet. Tipp auf „Einlösen“, wenn du wieder rein willst.' : CODE_TEXTE[S.codeFehler] || CODE_TEXTE.netz }),
    schonFeld ? null : codeLeiste('zugang'),
    h('button', { class: 'knopf text', type: 'button', onclick: () => { S.codeLink = null; S.codeFehler = null; zeichne(); }, text: 'Schließen' }));
}
function pausiertAnsicht() {   // Schalter „aus“ bei Devin: kein Plan, nur ein klarer Satz und „Nochmal prüfen“
  const ko = aktivesKonto(), vn = vorname(ko.n);
  const knopf = h('button', { class: 'knopf haupt', type: 'button', text: 'Nochmal prüfen', onclick: async () => {
    knopf.disabled = true; knopf.textContent = 'Prüfe …';
    const r = await zugangPruefen(true);
    if (r === 'neu' || r === 'aktuell' || r === 'erneuert') return;
    knopf.disabled = false; knopf.textContent = 'Nochmal prüfen';
    toast(r === 'aus' ? 'Noch ausgeschaltet. Schreib Devin.' : r === 'offline' || r === 'netz' ? 'Keine Verbindung. Bitte mit Internet nochmal.' : 'Gerade nicht möglich. Bitte später nochmal.');
  } });
  return [h('section', { class: 'block willkommen' }, logo(),
    h('h1', { text: (vn ? vn + ', dein' : 'Dein') + ' Zugang ist pausiert' }),
    h('p', { class: 'leise', text: 'Devin hat deinen Zugang gerade ausgeschaltet. Schreib ihm, wenn du weitermachen willst. Sobald er ihn wieder anschaltet, ist dein Plan von selbst wieder da.' }),
    knopf, devinSchreibenKnopf('Mein Zugang ist pausiert'),
    telefonKnoepfe('mitte'),   // Anrufen und WhatsApp (13.12.2026): auch hier, das ist Devins Kunde
    h('button', { class: 'knopf text', type: 'button', onclick: abmelden, text: 'Abmelden' }))];
}
function willkommen() {
  return [codeLeiste(), h('section', { class: 'block willkommen' },
    h('img', { class: 'logo', src: 'icon.svg', alt: '' }),
    h('h1', { text: 'Dein Trainingsplan' }),
    h('p', { class: 'leise', text: installiert()
      ? (KONTAKT.briefkasten ? 'Gib oben deinen Code von Devin ein. Oder kopier seine Nachricht und füg sie hier ein. Danach bleibst du eingeloggt, auch ohne Internet.' : 'Kopier die Nachricht von Devin (Link und Code) und füg sie hier ein. Danach bleibst du eingeloggt, auch ohne Internet.')
      : 'Öffne den Link, den dir Devin geschickt hat, und gib deinen Code ein. Danach ist dein Plan hier gespeichert und funktioniert auch ohne Internet.' }),
    einfuegenBlock(),
    h('button', { class: 'knopf text', type: 'button', onclick: beispiel, text: BasicPlan.TEXTE.beispiel /* B18 */ })),
    installKarte()];
}

/* ---------- Startseite (04.11.2026, Devin: „die Webseite so wie Apple“): für alle ohne Plan. Aufbau wie dort: jeder Block eine kurze Überschrift, eine Zeile, Knöpfe, ein großes Bild. Oben trainiert die echte Figur live. In der App vom Home-Bildschirm bleibt es beim knappen Willkommen, dort will man nur noch den Link einfügen. ---------- */
const START_FIGUR = 'kniebeuge', START_UEBUNG = 'beinpresse';
let START3D = null, STARTSEHEN = null, STARTBUEHNE = null;
function startWeg(demoBehalten) {   // demoBehalten: dieselbe Startseite wird nur neu gezeichnet (Code-Leiste, Farbwelt), die laufende 3D-Übung bleibt
  if (START3D && (!demoBehalten || START3D.look !== document.documentElement.dataset.look)) { START3D.weg(); START3D = null; }   // 3D-Einstieg: beim Neuzeichnen derselben Startseite bleibt er (neue Farbwelt: neu bauen)
  if (STARTSEHEN) { STARTSEHEN.disconnect(); STARTSEHEN = null; }
  if (STARTBUEHNE) { STARTBUEHNE.disconnect(); STARTBUEHNE = null; }
  if (!demoBehalten) demoWeg();
}
// Blöcke erscheinen beim Hinscrollen, die Figur rechnet nur, solange sie zu sehen ist
function startBeobachten() {
  const bloecke = [...document.querySelectorAll('.st-block:not(.da)')];
  if (STARTSEHEN) STARTSEHEN.disconnect();
  if (!window.IntersectionObserver) { bloecke.forEach((b) => b.classList.add('da')); return; }
  STARTSEHEN = new IntersectionObserver((liste) => liste.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('da'); STARTSEHEN.unobserve(e.target); } }), { threshold: 0, rootMargin: '0px 0px 12% 0px' });
  bloecke.forEach((b) => STARTSEHEN.observe(b));
  if (START3D && !STARTBUEHNE) { STARTBUEHNE = new IntersectionObserver((liste) => { if (START3D) START3D.ruhe(!liste[liste.length - 1].isIntersecting); }); STARTBUEHNE.observe(START3D.el); }
}
function gymZeigen() { if (beispiel() === false) return; raumStarten(aktiverPlan(), 0); window.scrollTo(0, 0); }
// Probetraining zu, auch das Fenster darüber (Handy-Test 13.12.2026): „Beispiel beenden“ löschte nur den Stand, das Trainingsfenster (.tm, ganzer Bildschirm) blieb über der Startseite
// stehen, bis „Ausblenden“ es wegnahm. Gilt nur für das Beispiel: ein echtes Training und „Ausblenden/Fortsetzen“ bleiben unberührt. laufSchliessen() ist dasselbe Aufräumen wie in
// meinPlan(); im Gym räumt das Gym selbst auf, dann genau ein Schritt zurück (history.back() ist langsam: zwei davon könnten die Seite verlassen).
function probeFensterZu() {
  if (!LAUF || LAUF.plan !== 'beispiel') return false;
  const zurueck = !!(history.state && history.state.training);   // der Schritt zurück stellt die alte Scroll-Stelle erst nach unserem scrollTo wieder her: der Aufrufer rollt danach noch einmal nach oben
  if (BLATT) schliesseBlatt(true);
  if (GYM) {
    const raum = GYM.raum; GYM = null;
    try { if (raum) raum.schliessen(false, true); else document.querySelectorAll('.raum').forEach((e) => { e.style.display = 'none'; }); } catch (e) { /* nichts */ }   // lädt das Gym noch: die Ladeansicht sofort weg, geschlossen wird es, sobald es da ist (raumStarten)
    gymStationWeg(); document.body.style.overflow = '';
    LAUF = null; laufSichern(); wach(false);
    if (history.state && history.state.training) { ZURUECK_LEISE = true; history.back(); }
    return zurueck;
  }
  if (TM.el || TM.buehne) laufSchliessen();
  return zurueck;
}
function nachObenSpaeter() {   // der späte Sprung entfällt, wenn schon jemand selbst scrollt oder tippt (30.12.2026)
  let selbst = false; const arten = ['touchstart', 'pointerdown', 'wheel', 'keydown'], merk = () => { selbst = true; }, oben = () => window.scrollTo(0, 0);
  arten.forEach((a) => window.addEventListener(a, merk, { capture: true, passive: true }));
  window.addEventListener('popstate', () => requestAnimationFrame(oben), { once: true });
  setTimeout(() => { arten.forEach((a) => window.removeEventListener(a, merk, true)); if (!selbst) oben(); }, 250);
}
// Verlauf (25.12.2026): Das Beispiel hat einen eigenen Eintrag, die Zurück-Taste führt zur Startseite statt von der Webseite weg. bleib: kein Schritt zurück (danach kommt gleich eine neue Seite, oder die Zurück-Taste war es selbst)
function beispielEnde(bleib) {
  const plaene = speicher.lies('dk_plaene', {}); delete plaene.beispiel; speicher.schreib('dk_plaene', plaene);
  if (speicher.lies('dk_aktiv', null) === 'beispiel') speicher.schreib('dk_aktiv', null);
  try { localStorage.removeItem('dk_tausch_beispiel'); } catch (e) { /* ohne Speicher nichts zu tun */ }   // Stufe 2g (01.12.2026): ein Tausch im Beispiel (auch über das Feedback-Blatt) bleibt nach „Beispiel beenden“ nicht liegen
  const zurueck = probeFensterZu();
  if (LAUF && LAUF.plan === 'beispiel') { LAUF = null; laufSichern(); }
  S.tagWahl = null; S.ansicht = 'heute'; zeichne(); window.scrollTo(0, 0);
  if (zurueck) nachObenSpaeter();
  else if (history.state && history.state.demo) { if (bleib === true) history.replaceState(null, ''); else { const weit = history.state.seite ? -2 : -1; ZURUECK_LEISE = true; nachObenSpaeter(); history.go(weit); } }   // von einer Seite im Beispiel sind es zwei Schritte
}
/* ---------- Startseite als Rundgang mit Devin (24.11.2026, Redesign) ----------
   Erster Bildschirm: Angebot, wie es funktioniert, Preis mit Ende der Gratiszeit und die nächste Aktion, sofort lesbar und ohne 3D (die Figur lud vorher ~3,8 MB).
   Danach hat jeder Abschnitt eine Aufgabe: echter Ausschnitt aus dem Beispielplan, Devins Prüfung, Leistung und Preis, das Gym (optional), schon Kunde.
   Bewegung: nur Planvorschau und Devins Abschnitt erscheinen sanft (8 px, 220 ms, einmal). Ohne JavaScript oder bei weniger Bewegung steht alles sofort da. */
// Neuer Einstieg (27.11.2026, Devin: „Neuen Besuchern soll sofort klar sein, dass ich persönliches Fitness-Coaching anbiete“):
// /analyse/ ist jetzt die kurze Coaching-Anfrage (Ziel, Unterstützung, passende Rückfragen, Kontakt). Ohne Gesundheitsdaten, ohne Plan, keine Buchung.
// Die ausführliche Analyse mit Gesundheits-Check bleibt unter analyse/?onboarding: Den Link schickt Devin nach der ersten Kontaktaufnahme.
// Keine Plätze mehr (30.12.2026, Devin): statt „10 Plätze“ gilt ein Zeitraum für die Anmeldung (anmeldeSatz)
const ANFRAGE_KEY = 'dk_anfrage1';
const anfrageAngefangen = () => { const a = speicher.lies(ANFRAGE_KEY, null); return !!(a && !a.gesendet && a.schritt > 0); };
const analyseAngefangen = () => { if (anfrageAngefangen()) return true; const a = speicher.lies('dk_analyse10', null); return !!(a && !a.gesendet && a.schritt > 0); };   // Kunden-Test 23.11.2026: angefangen heißt „fortsetzen“
// Geführter Einstieg (30.11.2026, Devin: Hauptaktion „Meinen Trainingsplan erstellen“; „Eigene Analyse fortsetzen“ nur, wenn ein begonnener Stand existiert, und dann genau dieser Stand):
// kurze Anfrage begonnen → analyse/, ausführliche Analyse begonnen → analyse/?onboarding, sonst die erste Frage der kurzen Anfrage.
const langeAnalyseAngefangen = () => { const a = speicher.lies('dk_analyse10', null); return !!(a && !a.gesendet && a.schritt > 0); };
// Klarer (02.12.2026): Ein begonnener Entwurf aus „Plan aus Vorlage“ geht dort weiter, wo er angefangen wurde (analyse/?vorlage)
const langeAnalyseZiel = () => { const a = speicher.lies('dk_analyse10', null); return a && a.a && a.a.vorlage ? 'analyse/?vorlage' : 'analyse/?onboarding'; };
const analyseZiel = () => (!anfrageAngefangen() && langeAnalyseAngefangen() ? langeAnalyseZiel() : 'analyse/');
// Klarer (02.12.2026, Kunde fand die Seite kompliziert): Hauptknopf „Kostenlose Analyse starten“, „Analyse fortsetzen“ nur bei einem wirklich begonnenen Entwurf (Schritt > 0, nicht gesendet)
const analyseText = () => (analyseAngefangen() ? 'Analyse fortsetzen' : 'Kostenlose Analyse starten');
const analyseKnopf = (klasse, ziel) => h('a', { class: 'knopf haupt ' + (klasse || ''), href: ziel && !analyseAngefangen() ? 'analyse/?schwerpunkt=' + ziel : analyseZiel(), text: analyseText() });
// Gibt es schon einen eigenen Plan auf diesem Handy, führt „Mein Plan“ dorthin (das Beispiel wird dabei beendet)
const echterPlanId = () => Object.keys(speicher.lies('dk_plaene', {})).find((id) => id !== 'beispiel') || null;
function meinPlan() {
  const id = echterPlanId(); if (!id) return;
  const plaene = speicher.lies('dk_plaene', {}); delete plaene.beispiel; speicher.schreib('dk_plaene', plaene); speicher.schreib('dk_aktiv', id);
  if (document.querySelector('.tm')) laufSchliessen();   // aus dem Abschluss des Probetrainings: erst das Trainingsfenster zu
  if (LAUF && LAUF.plan === 'beispiel') { LAUF = null; laufSichern(); }
  S.tagWahl = null; S.ansicht = 'plan'; zeichne(); window.scrollTo(0, 0);
}
const eigenerPlanKnopf = (klasse) => (echterPlanId() ? h('button', { class: klasse, type: 'button', onclick: meinPlan, text: 'Mein Plan' }) : h('a', { class: klasse, href: analyseZiel(), text: analyseText() }));
const interesseLink = (wort) => KONTAKT.mail ? 'mailto:' + KONTAKT.mail + '?subject=' + encodeURIComponent(wort) + '&body=' + encodeURIComponent(wort) : null;
const interesseKnopf = (klasse) => { if (KONTAKT.eingang) return h('button', { class: 'knopf ' + (klasse || 'zweit'), type: 'button', text: 'Schreib mir „Interesse“',
  onclick: () => nachrichtBlatt({ wort: 'Interesse', titel: 'Interesse am Coaching', text: 'Devin meldet sich bei dir per E-Mail.' }) }); const l = interesseLink('Interesse'); return l ? h('a', { class: 'knopf ' + (klasse || 'zweit'), href: l, text: 'Schreib mir „Interesse“' }) : null; };
// Kursschwerpunkte (gleicher Preis). Die Wahl kommt als änderbare Vorauswahl in die kurze Analyse (?schwerpunkt=…).
const SCHWERPUNKTE = [
  { id: 'training', name: 'Regelmäßig trainieren', ziel: 'Beispielziel: zwei Einheiten pro Woche, die du wirklich schaffst.',
    punkte: ['Ein Plan, der in deine Woche passt', 'Ich passe ihn an, wenn sich deine Woche ändert', 'Alle Übungen in 3D, mit Timer und Eintragen'] },
  { id: 'ernaehrung', name: 'Ernährung im Alltag', ziel: 'Beispielziel: Mahlzeiten für deine Arbeitstage vorausplanen.',
    punkte: ['Einfache Mahlzeiten, die zu deinem Alltag passen', 'Mehr Struktur statt strenger Diät', 'In der App: die Seite „Essen“ mit Teller-Regel'] }
];
// Laufzeit: 6 Monate, Monat 1 gratis, danach je Monat der Preis. Gesamt = (Laufzeit − Gratis) × Preis.
const preisZahl = (a) => +String(a.preis).replace(',', '.');
const euroText = (n) => (Math.round(n * 100) % 100 ? n.toFixed(2).replace('.', ',') : String(Math.round(n))) + ' €';
const kursGesamt = (a) => a && a.monate ? euroText((a.monate - a.gratis) * preisZahl(a)) : null;
function kursSatz(a) {
  if (!a) return '';
  if (!a.monate) return gratisZeit(a) + ' kostenlos, danach ' + a.preis + ' € im Monat.';
  return a.monate + ' Monate persönliches Coaching. Monat ' + (a.gratis === 1 ? '1 ist' : '1 bis ' + a.gratis + ' sind') + ' gratis, Monat ' + (a.gratis + 1) + ' bis ' + a.monate + ' kosten je ' + a.preis + ' €, insgesamt ' + kursGesamt(a) + '.';
}
const beispielKnopf = (klasse, text) => h('button', { class: 'knopf ' + (klasse || 'zweit'), type: 'button', onclick: beispiel, text: text || BasicPlan.TEXTE.beispiel /* B18 */ });
// Testphase (29.12.2026): sechs Monate kostenlos, endet automatisch, ohne Zahlungsdaten und ohne Verlängerung
const TESTPHASE_SATZ = 'Sechs Monate kostenlos. Danach endet dein Zugang automatisch. Du gibst keine Zahlungsdaten an, es verlängert sich nichts und es kostet dich nichts.';
const heldBild = () => { const hell = /^(klar|lagune)$/.test(document.documentElement.dataset.look || ''); return 'hintergrund-breit' + (hell ? '-hell' : '') + '.jpg'; };
// Anmeldung zur Testphase (30.12.2026, Devin: „vom 31. bis zum 1. verfügbar, kostenlos“). Der Text wechselt von selbst, gerechnet nach deutscher Zeit.
// Seit 01.01.2027 ohne Ende (Devin: „Weiter kostenlos“). Soll die Anmeldung wieder enden: bei bis den letzten Tag eintragen, z. B. '2027-03-31'.
const ANMELDUNG = { ab: '2026-12-31', bis: null };
function anmeldeStand(jetzt = new Date()) {
  const tag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(jetzt);   // JJJJ-MM-TT
  return tag < ANMELDUNG.ab ? 'vor' : ANMELDUNG.bis && tag > ANMELDUNG.bis ? 'zu' : 'offen';
}
function anmeldeZeile() {
  const stand = anmeldeStand();
  return h('div', { class: 'rg-anmeldung', 'data-stand': stand },
    stand === 'zu' ? h('b', { text: 'Die Anmeldung zur Testphase ist beendet.' }) : h('b', { text: 'Die Anmeldung ist offen.' }));
}
// 3D-Standbilder (27.11.2026): je Farbwelt eine Fassung (wie startBild), je zwei Breiten, feste Maße gegen Springen beim Laden
const START_WEG = 'split_squat';   // Übung der Bilder im ersten Bildschirm und bei „So sieht dein Training aus“ (Antippen öffnet sie)
// Look 5 (27.11.2026): je Farbwelt eigene Bilder, Endung = technischer Name der Welt (champagner, gold, sport, lagune, klar); unbekannt = Start-Welt
function lookEndung() { const l = document.documentElement.dataset.look; if (l === 'obsidian') return '-gold';   // O4: noch keine eigenen Bilder, die von Sand sind am neutralsten
  return '-' + (LOOKS.includes(l) ? l : 'champagner'); }
// Startseite als Reihe von Welten (02.01.2027, Devin: „direkt auf die andere Seite mit einem schönen Übergang“, „eine Sekunde“, „als ob du eine andere Welt im Videospiel erreichst“).
// Jede szene() ist ein ganzer Bildschirm mit einer Aussage. Übergänge, Halt und Eingaben: welten.js. Aussehen: startseite.css und welten.css.
// o.farbe: dunkel, hell oder rot
function szene(klasse, o, ...inhalt) {
  return h('section', { class: 'wt-szene ' + klasse, id: o.id, 'aria-labelledby': o.titel, 'aria-label': o.name, 'data-farbe': o.farbe || 'dunkel' }, h('div', { class: 'wt-innen' }, inhalt));
}
// Bild über den ganzen Bildschirm: hochkant fürs Handy, breit für PC und quer gehaltene Handys (gleiche Grenze wie beim Titelfoto)
function vollBild(hoch, breit, alt, masse) {
  return h('picture', null, h('source', { media: '(min-width: 900px), (min-width: 600px) and (orientation: landscape)', srcset: breit }),
    h('img', { class: 'wt-bild', src: hoch, alt, loading: 'lazy', decoding: 'async', width: masse[0], height: masse[1], onerror: (e) => e.target.parentNode.remove() }));
}
const handyBild = (name, alt, klasse) => h('div', { class: 'wt-handy wt-kommt ' + (klasse || '') }, h('img', { src: 'start/' + name + '.webp', alt, loading: 'lazy', decoding: 'async', width: 640, height: 1385, onerror: (e) => e.target.parentNode.remove() }));
function ankunftTeil() {
  return szene('sn-held', { name: 'Vorstellung' },
    // Zwei Fotos (25.12.2026, Devin): am PC und beim quer gehaltenen Handy das breite, sonst das hochkante (gleiche Grenze in startseite.css)
    h('picture', null,
      h('source', { media: '(min-width: 900px), (min-width: 600px) and (orientation: landscape)', srcset: 'start/titel-breit.webp', width: 1672, height: 941 }),
      h('img', { class: 'sn-held-foto wt-bild', src: 'start/titel-hoch.webp', alt: 'Devin Kanke', width: 941, height: 1672, fetchpriority: 'high', onerror: (ev) => ev.target.parentNode.remove() })),
    h('div', { class: 'sn-held-text' },
      h('p', { class: 'sn-hallo', text: 'Hi, ich bin Devin. Tagsüber lerne ich Dachdecker, abends bin ich dein Coach.' }),
      h('h1', { text: 'Dein persönlicher Trainingsplan' }),
      h('p', { class: 'sn-satz', text: 'Ich baue ihn selbst, passend zu deinem Ziel und deiner Woche.' }),
      h('div', { class: 'sn-wege' },
        h('a', { class: 'knopf haupt', href: analyseZiel(), text: analyseText() }),
        h('button', { class: 'knopf zweit', type: 'button', onclick: beispiel, 'aria-label': 'App mit Beispieldaten ansehen', text: 'App ansehen' }),
        h('button', { class: 'sn-code', type: 'button', onclick: () => zumLogin(), text: 'Ich habe einen Code' })),
      // Was es kostet, steht gleich oben (Feedback 31.12.: „so versteckt wirkt das misstrauisch“)
      anmeldeStand() === 'zu' ? null : h('p', { class: 'sn-frei' }, h('b', { text: 'Sechs Monate kostenlos.' }), ' Keine Zahlungsdaten, endet von selbst.')));
}
/* ---------- Die Kniebeuge ----------
   16 Bilder der 3D-Figur, eine ganze Wiederholung. Sie läuft von allein, solange ihre Welt zu sehen ist (welt-da, welt-weg aus welten.js).
   Stehen die Welten untereinander (Handy quer), läuft sie, wenn sie im Bild ist. Bei „Bewegung reduzieren“ steht das unterste Bild. */
const FOLGE = { datei: 'start/kniebeuge-folge.webp', bilder: 16, b: 600, h: 750, dauer: 3400 };
const ruhigGewuenscht = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
let FOLGE_BILD = null, FOLGE_LAEDT = null;
function folgeNummer(u) {   // stehen, runter, kurz halten, hoch, stehen
  const weich = (x) => x * x * (3 - 2 * x), x = u < .08 ? 0 : u < .46 ? weich((u - .08) / .38) : u < .56 ? 1 : u < .9 ? 1 - weich((u - .56) / .34) : 0;
  return Math.round(x * (FOLGE.bilder - 1));
}
function folgeMalen(flaeche, n) {
  if (!FOLGE_BILD || flaeche.dataset.n === String(n)) return;
  flaeche.dataset.n = n;
  const g = flaeche.getContext('2d'); g.clearRect(0, 0, FOLGE.b, FOLGE.h);
  g.drawImage(FOLGE_BILD, 0, n * FOLGE.h, FOLGE.b, FOLGE.h, 0, 0, FOLGE.b, FOLGE.h);
}
function folgeHolen() {
  if (FOLGE_LAEDT) return FOLGE_LAEDT;
  // createImageBitmap packt das Bild neben der Seite aus: Der Übergang stockt dabei nicht. Ältere Browser nehmen das normale Bild.
  const alsBild = () => new Promise((da, nein) => { const b = new Image(); b.onload = () => da(b); b.onerror = nein; b.src = FOLGE.datei; });
  FOLGE_LAEDT = (window.createImageBitmap ? fetch(FOLGE.datei).then((a) => { if (!a.ok) throw new Error('fehlt'); return a.blob(); }).then((x) => createImageBitmap(x)).catch(alsBild) : alsBild()).then((b) => { FOLGE_BILD = b; });
  FOLGE_LAEDT.catch(() => { FOLGE_LAEDT = null; });   // kein Netz: beim nächsten Betreten noch ein Versuch
  return FOLGE_LAEDT;
}
function uebungTeil() {
  const flaeche = h('canvas', { class: 'wt-kommt', width: FOLGE.b, height: FOLGE.h, role: 'img', 'aria-label': 'Die 3D-Figur macht eine Kniebeuge mit Langhantel' });
  const teil = szene('sn-uebung sn-hell', { titel: 'sn-uebung', farbe: 'hell' },
    h('div', { class: 'sn-text' }, h('h2', { id: 'sn-uebung', text: 'Jede Übung in 3D.' }),
      h('p', { text: 'Du siehst vorher, wie sie geht. Pausen-Timer und Eintragen laufen gleich mit, auch ohne Internet.' })), h('div', { class: 'wt-figur' }, flaeche));
  let laeuft = false, ab = 0;
  const takt = (t) => { if (!laeuft || !flaeche.isConnected) { laeuft = false; return; } if (!ab) ab = t; folgeMalen(flaeche, folgeNummer(((t - ab) % FOLGE.dauer) / FOLGE.dauer)); requestAnimationFrame(takt); };
  const an = () => folgeHolen().then(() => { teil.classList.remove('sn-ohne'); if (ruhigGewuenscht()) { folgeMalen(flaeche, FOLGE.bilder - 1); return; } folgeMalen(flaeche, 0); if (!laeuft) { laeuft = true; ab = 0; requestAnimationFrame(takt); } }).catch(() => teil.classList.add('sn-ohne'));
  const aus = () => { laeuft = false; };
  teil.addEventListener('welt-da', an); teil.addEventListener('welt-weg', aus);
  teil.addEventListener('welt-nah', () => folgeHolen().then(() => folgeMalen(flaeche, 0)).catch(() => {}));   // eine Welt vorher: Bild schon da, wenn sie aufgeht
  if (window.IntersectionObserver) new IntersectionObserver((l) => { if (window.DKWelten && DKWelten.an()) return; if (l[l.length - 1].isIntersecting) an(); else aus(); }).observe(teil); else an();
  return teil;
}
// Der Flug ins DK Studio (26.12.2026): das Haus aus Devins acht Konzeptbildern in 3D (studio3d.js), von außen durch die Tür in die Halle, übers offene Dach, in Umkleide und Sauna
// bis zu den Geräten am Meer. Danach die Stationen oder selbst umsehen. Geht kein 3D (altes Gerät, Daten sparen, kein Netz), fliegt man durch die Bilder selbst.
const FLUG_ORTE = [['Von außen', 1.4], ['Eingang', 5.4], ['Halle', 9.4], ['Von oben', 17.6], ['Umkleide', 20.05], ['Sauna', 27], ['Geräte', 33.6]];
function flugZeigen() {
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches, netz = navigator.connection || {};
  let offen = true, danach = null, studio = null, zeit = 0, name = '';
  const buehne = h('div', { class: 'fl-buehne' }), raum = h('img', { class: 'fl-raum', src: 'start/konzept-1.jpg', alt: '' });
  const laden = h('p', { class: 'fl-laden', role: 'status' }, h('span', { text: 'Dein Studio wird aufgebaut …' }), h('i'));
  const ort = h('span'), schild = h('p', { class: 'fl-name', 'aria-live': 'polite' }, h('small', { text: 'Vision' }), ort);
  const weg = () => { window.removeEventListener('popstate', weg); offen = false; clearTimeout(zeit); if (studio) studio.ende(); d.close(); d.remove(); if (danach) setTimeout(danach, 30); };
  // Zurück-Taste schließt den Flug, statt die Seite zu verlassen
  // Nur einmal (30.12.2026): history.back() kommt verzögert, ein Doppeltipp auf ✕ ging sonst zwei Schritte zurück und verließ die Seite
  let geht = false;
  const zu = (dann) => { if (geht) return; geht = true; danach = typeof dann === 'function' ? dann : null; if (history.state && history.state.flug) history.back(); else weg(); };
  const hin = (id) => () => zu(() => { const z = document.getElementById(id); if (z) z.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth' }); });
  const station = (titel, text, tun) => h('button', { class: 'fl-station', type: 'button', onclick: tun }, h('b', { text: titel }), h('span', { text }));
  const umsehen = h('button', { class: 'fl-umsehen', type: 'button', onclick: () => modus('umsehen'), text: 'Im Studio umsehen' });
  const stationen = h('div', { class: 'fl-stationen' },
    h('h2', { tabindex: '-1', text: 'Willkommen im DK Studio' }),
    station('Testtraining machen', 'Ohne Anmeldung, ohne Kosten', () => zu(() => BasicPlan.oeffnen())),
    station('Mein persönlicher Plan', 'Sieben kurze Fragen an dich', () => { location.href = 'analyse/'; }),
    station('Über mich', 'Wer dich betreut', hin('rg-ueber')),
    station('Die Vision', 'Alle Bilder vom Studio', hin('rg-vision-titel')), umsehen);
  const orte = h('div', { class: 'fl-orte', role: 'group', 'aria-label': 'Orte im Studio' }, FLUG_ORTE.map(([text, t]) => h('button', { type: 'button', text, onclick: (e) => geh(t, e.currentTarget) })), h('button', { type: 'button', class: 'fl-fertig', text: 'Weiter', onclick: () => modus('da') }));
  const vor = h('button', { class: 'fl-weiter', type: 'button', text: 'Überspringen', onclick: () => { if (studio) studio.springe(studio.DAUER, true); modus('da'); } });
  const d = h('dialog', { class: 'fl laedt', 'aria-label': 'Vision: Flug ins DK Studio', oncancel: (e) => { e.preventDefault(); zu(); } },
    raum, buehne, h('p', { class: 'rg-vision-schild fl-vision', text: 'Vision' }), laden, schild, vor, stationen, orte, h('button', { class: 'fl-zu', type: 'button', onclick: () => zu(), 'aria-label': 'Schließen', text: '✕' }));
  const modus = (m) => { if (!offen) return; clearTimeout(zeit); d.classList.remove('laedt', 'fliegt', 'da', 'umsehen'); d.classList.add(m); if (m === 'umsehen') geh(9.4, orte.children[2]); if (m === 'da') { ort.textContent = name = ''; stationen.scrollTop = 0; stationen.firstChild.focus({ preventScroll: true }); } };
  // Ein Ort antippen: kurz abdunkeln, dort wieder auf
  const geh = (t, knopf) => { orte.querySelectorAll('button').forEach((k) => k.setAttribute('aria-pressed', String(k === knopf))); if (!studio) return; buehne.classList.add('dunkel'); clearTimeout(zeit); zeit = setTimeout(() => { if (!offen) return; studio.springe(t, true); buehne.classList.remove('dunkel'); }, ruhig ? 0 : 260); };
  document.body.append(d); d.showModal();
  history.pushState({ flug: 1 }, ''); window.addEventListener('popstate', weg);
  // Flug durch die Bilder: sanfter Zoom von Bild zu Bild
  const fotoFlug = () => { if (!offen) return; if (studio) { studio.ende(); studio = null; } umsehen.hidden = true; d.classList.add('fotos'); if (d.classList.contains('da') || d.classList.contains('umsehen') || ruhig) { raum.src = 'start/konzept-4.jpg'; modus('da'); return; }
    modus('fliegt'); let i = 1; const naechstes = () => { if (!offen) return; if (i > 4) { modus('da'); return; } raum.classList.remove('zoom'); raum.src = 'start/konzept-' + i + '.jpg'; void raum.offsetWidth; raum.classList.add('zoom'); i++; zeit = setTimeout(naechstes, 1900); }; naechstes(); };
  if (ruhig || netz.saveData || !window.WebGL2RenderingContext) { fotoFlug(); return; }
  const lahm = new Promise((_, nein) => { zeit = setTimeout(() => nein(new Error('zu langsam')), 25000); });
  Promise.race([Promise.all([import('three'), import('./studio3d.js')]).then(([THREE, m]) => { if (!offen) return null; return m.studio3d(THREE, buehne, { gilt: () => offen && !d.classList.contains('fotos'), beiEnde: () => modus('da'), beiFehler: fotoFlug, beiOrt: (n) => { if (n !== name && d.classList.contains('fliegt')) ort.textContent = name = n; }, beiSchnitt: (an) => buehne.classList.toggle('dunkel', an) }); }), lahm])
    .then((s) => { if (!s) return; if (!offen) { s.ende(); return; } studio = s; modus('fliegt'); requestAnimationFrame(() => s.los());
      let zug = null; buehne.addEventListener('pointerdown', (e) => { zug = [e.clientX, e.clientY, ...s.blick()]; buehne.setPointerCapture(e.pointerId); }); buehne.addEventListener('pointermove', (e) => { if (zug) s.dreh(zug[2] + (e.clientX - zug[0]) / 320, zug[3] + (e.clientY - zug[1]) / 420); }); for (const n of ['pointerup', 'pointercancel']) buehne.addEventListener(n, () => { zug = null; if (d.classList.contains('fliegt')) s.dreh(0, 0); }); })
    .catch(() => { if (offen && !studio) fotoFlug(); });
}
// Ein laufendes Training bleibt ganz oben als Karte; die zwei Wege stehen mittig im Startbild
function laufendKarte() {
  const offen = BasicPlan.karten().querySelector('.bp-offen');
  return offen ? h('section', { class: 'bp bp-wahl', 'aria-label': 'Laufendes Training' }, offen) : null;
}
/* Die Welt mit den Standorten (31.12.2026, Devin: „da sehe ich die Standorte für mein Fitnessstudio … Ägypten, El Gouna wird der erste Spot“): eine Kugel zum Drehen (welt.js).
   Lädt erst beim Antippen. Ohne 3D zeigt das Fenster das Bild start/welt.webp mit derselben Karte. Neuer Standort: hier eine Zeile dazu. */
const WELT_ORTE = [{ name: 'El Gouna', land: 'Ägypten', laenge: 33.68, breite: 27.39, stand: 'Geplant', text: 'Hier am Roten Meer will ich mein erstes Fitnessstudio aufbauen.',
  // Umgebung (31.12.2026, Devin: „dann klickt man drauf, dann sieht man so die Umgebung“): freie Fotos von Wikimedia Commons, verkleinert. Name und Lizenz müssen dabeistehen, nicht entfernen
  umgebung: [
    { bild: 'orte/gouna-1.webp', titel: 'Abu Tig Marina', text: 'Hier liegen die Yachten. Direkt am Wasser gibt es Restaurants und Läden.', foto: 'Krille von Stralau', lizenz: 'CC BY 4.0', seite: 'https://commons.wikimedia.org/wiki/File:Abu_Tig_Marina_2024-02-07_164284597d86.jpg' },
    { bild: 'orte/gouna-2.webp', titel: 'Das Nordbecken', text: 'Der neuere Teil vom Hafen, mit Platz für große Schiffe.', foto: 'Krille von Stralau', lizenz: 'CC BY 4.0', seite: 'https://commons.wikimedia.org/wiki/File:Abu_Tig_Marina_North_Basin_%E2%80%93_New_Marina_%E2%80%93_El_Gouna_2024-02-09_a7e48c2b9c29.jpg' },
    { bild: 'orte/gouna-3.webp', titel: 'Tuban', text: 'Das neue Zentrum von El Gouna. Hier wird gerade gebaut. Auf dem Bild: eine Brücke bei Tuban.', foto: 'Krille von Stralau', lizenz: 'CC BY 4.0', seite: 'https://commons.wikimedia.org/wiki/File:Bridge_New_Sabina_-_Tuban.jpg' },
    { bild: 'orte/gouna-4.webp', titel: 'Insel Zeytouna', text: 'Eine kleine Insel mit Strand und langem Steg.', foto: 'Marc Ryckaert', lizenz: 'CC BY-SA 4.0', seite: 'https://commons.wikimedia.org/wiki/File:El_Gouna_Zeytouna_R07.jpg' },
    { bild: 'orte/gouna-5.webp', titel: 'Lagunen und Palmen', text: 'Das Wasser fließt mitten durch den Ort.', foto: 'Krille von Stralau', lizenz: 'CC BY 4.0', seite: 'https://commons.wikimedia.org/wiki/File:Viewpoint_%E2%80%93_El_Gouna_2024-03-25_aa552c33a631.jpg' },
    { bild: 'orte/gouna-6.webp', titel: 'Abends', text: 'Die Sonne geht hinter den Bergen unter.', foto: 'Krille von Stralau', lizenz: 'CC BY 4.0', seite: 'https://commons.wikimedia.org/wiki/File:Viewpoint_%E2%80%93_El_Gouna_2023-04-13_df71b7c4b3e9.jpg' }] }];
const WELT_LIZENZ = { 'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/deed.de', 'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/deed.de' };
function weltZeigen() {
  if (document.querySelector('dialog.wl')) return;
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let offen = true, kugel = null, danach = null, geht = false, nr = 0, da = false;
  const weg = () => { if (galerie) { galerieWeg(); return; } window.removeEventListener('popstate', weg); offen = false; if (kugel) kugel.ende(); kugel = null; d.close(); d.remove(); if (danach) setTimeout(danach, 30); };
  const zu = (dann) => { if (geht) return; geht = true; danach = typeof dann === 'function' ? dann : null; if (history.state && history.state.welt) history.back(); else weg(); };   // nur einmal: ein Doppeltipp auf ✕ ginge sonst zwei Schritte zurück
  const buehne = h('div', { class: 'wl-buehne', role: 'group', tabindex: '0', 'aria-label': 'Weltkugel. Mit dem Finger oder den Pfeiltasten drehen, mit zwei Fingern oder Plus und Minus näher heran' });
  const kopf = h('div', { class: 'wl-kopf' }, h('p', { class: 'wl-vision', text: 'Vision' }), h('h2', { tabindex: '-1', text: 'Meine Standorte' }), h('p', { class: 'wl-hilfe', text: matchMedia('(hover: hover) and (pointer: fine)').matches ? 'Dreh die Welt. Klick auf den goldenen Punkt.' : 'Dreh die Welt. Tipp auf den goldenen Punkt.' }));
  // Umgebung: eine eigene Ebene über der Kugel. Zurück (✕, Taste, Wisch) führt erst zur Kugel, dann aus der Welt
  let galerie = null, oeffnet = false;
  const galerieWeg = () => { const g = galerie; galerie = null; g.classList.remove('da'); setTimeout(() => g.remove(), ruhig ? 0 : 320); d.classList.remove('umgebung'); [kopf, karte, buehne, weltZu].forEach((e) => { e.inert = false; }); if (kugel) { kugel.pause(false); waehle(nr, .9); } hin.focus({ preventScroll: true }); };
  const galerieZeigen = () => {
    if (galerie || !offen || geht) return;
    const o = WELT_ORTE[nr], n = o.umgebung.length, punkte = o.umgebung.map(() => h('i')), zahl = h('span', { class: 'wl-g-zahl', 'aria-live': 'polite' });
    const bahn = h('div', { class: 'wl-g-bahn', tabindex: '0', role: 'group', 'aria-label': 'Bilder von ' + o.name + ', zum Wischen' }, o.umgebung.map((b, i) => h('figure', { class: 'wl-g-bild' },
      h('div', { class: 'wl-g-foto' }, h('img', { src: b.bild, alt: b.titel, decoding: 'async', loading: i < 2 ? 'eager' : 'lazy', width: 1280, height: 960, onerror: (e) => { e.target.replaceWith(h('p', { class: 'wl-g-fehlt', text: 'Das Bild lädt gerade nicht. Prüf kurz dein Internet.' })); } })),
      h('figcaption', {}, h('h3', { text: b.titel }), h('p', { text: b.text }),
        h('small', {}, 'Foto: ' + b.foto + ', ', h('a', { href: b.seite, target: '_blank', rel: 'noopener noreferrer', text: 'Wikimedia Commons' }), ', ', h('a', { href: WELT_LIZENZ[b.lizenz], target: '_blank', rel: 'noopener noreferrer', text: b.lizenz }), ', verkleinert')))));
    const wo = () => Math.max(0, Math.min(n - 1, Math.round(bahn.scrollLeft / Math.max(1, bahn.clientWidth))));
    const gehe = (i) => bahn.scrollTo({ left: Math.max(0, Math.min(n - 1, i)) * bahn.clientWidth, behavior: ruhig ? 'auto' : 'smooth' });
    const vor = h('button', { class: 'wl-g-pfeil', type: 'button', 'aria-label': 'Nächstes Bild', text: '›', onclick: () => gehe(wo() + 1) }), rueck = h('button', { class: 'wl-g-pfeil', type: 'button', 'aria-label': 'Vorheriges Bild', text: '‹', onclick: () => gehe(wo() - 1) });
    let alt = -1; const stand = () => { const i = wo(); if (i === alt) return; alt = i; punkte.forEach((p, k) => p.classList.toggle('an', k === i)); zahl.textContent = (i + 1) + ' von ' + n; rueck.disabled = i === 0; vor.disabled = i === n - 1; };
    bahn.addEventListener('scroll', stand, { passive: true }); bahn.addEventListener('keydown', (e) => { const t = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (t) { e.preventDefault(); gehe(wo() + t); } });
    const titelG = h('h2', { tabindex: '-1', text: o.name });
    galerie = h('section', { class: 'wl-g', 'aria-label': 'Umgebung von ' + o.name }, h('div', { class: 'wl-g-kopf' }, h('button', { class: 'knopf wl-g-zurueck', type: 'button', text: '‹ Zur Welt', onclick: () => { if (galerie && history.state && history.state.umgebung && !geht) { geht = true; history.back(); setTimeout(() => { geht = false; }, 400); } } }), titelG),
      bahn, h('div', { class: 'wl-g-fuss' }, rueck, h('div', { class: 'wl-g-punkte' }, punkte, zahl), vor));
    d.append(galerie); d.classList.add('umgebung'); [kopf, karte, buehne, weltZu].forEach((e) => { e.inert = true; }); stand(); history.pushState({ ...(history.state || {}), umgebung: 1 }, ''); titelG.focus({ preventScroll: true });
    void galerie.offsetWidth; galerie.classList.add('da'); setTimeout(() => { if (galerie && kugel) kugel.pause(true); }, 500);
  };
  // Erst nah heran, dann die Bilder
  const umgebung = () => { if (galerie || oeffnet || geht) return; if (!kugel) { galerieZeigen(); return; } oeffnet = true; beiOrt('fliegt'); kugel.zu(nr, 3, ruhig ? 0 : .9, () => { oeffnet = false; beiOrt(true); galerieZeigen(); }); };
  const hin = h('button', { class: 'knopf haupt wl-hin', type: 'button', text: 'Umgebung', 'aria-label': 'Umgebung ansehen', onclick: umgebung });
  const titel = h('h3'), text = h('p'), klein = h('small');
  const karte = h('section', { class: 'wl-karte', 'aria-label': 'Standort' }, h('div', { class: 'wl-text' }, klein, titel, text),
    h('div', { class: 'wl-knoepfe' }, hin, h('button', { class: 'knopf wl-studio', type: 'button', text: 'Studio in 3D', onclick: () => zu(flugZeigen) })));
  const marken = WELT_ORTE.map((o, i) => h('button', { class: 'wl-marke', type: 'button', tabindex: '-1', 'aria-hidden': 'true', onclick: () => { zeige(i); umgebung(); } }, h('span', { text: o.name })));
  const weltZu = h('button', { class: 'fl-zu wl-zu', type: 'button', 'aria-label': 'Schließen', text: '✕', onclick: () => zu() });
  const d = h('dialog', { class: 'wl laedt', 'aria-label': 'Meine Standorte auf der Welt', oncancel: (e) => { e.preventDefault(); if (galerie) history.back(); else zu(); } },
    h('img', { class: 'wl-bild', src: 'start/welt.webp', alt: '', onerror: (e) => e.target.remove() }), buehne, ...marken, kopf, karte, weltZu);
  const zeige = (i) => { nr = i; const o = WELT_ORTE[i]; klein.textContent = (i + 1) + '. Standort · ' + o.stand; titel.textContent = o.name + ', ' + o.land; text.textContent = o.text; };
  const beiOrt = (wie) => { if (da === wie) return; da = wie; d.classList.toggle('fliegt', wie === 'fliegt'); };   // die Knöpfe bleiben immer antippbar
  const waehle = (i, dauer) => { zeige(i); if (kugel) { beiOrt('fliegt'); kugel.zu(i, 1.6, dauer, () => beiOrt(true)); } };
  const rand = () => { if (kugel) { const breit = matchMedia('(orientation: landscape) and (max-height: 560px)').matches; kugel.rand(breit ? 12 : kopf.offsetHeight - 22, breit ? 12 : karte.offsetHeight + 24); } };
  // Die Namen kleben an ihrem Punkt und verschwinden, wenn er auf der Rückseite liegt
  const setzeMarken = (l) => l.forEach(([x, y, vorn], i) => { const m = marken[i]; m.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'; m.classList.toggle('vorn', vorn > .16); });
  buehne.addEventListener('keydown', (e) => { if (!kugel) return; const t = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key];
    if (t) { kugel.dreh(...t); beiOrt(false); } else if (e.key === '+' || e.key === '=') kugel.zoom(1.2); else if (e.key === '-') kugel.zoom(1 / 1.2); else return; e.preventDefault(); });
  const ohne3D = () => { if (!offen) return; if (kugel) { kugel.ende(); kugel = null; } d.classList.remove('laedt', 'dreht'); d.classList.add('fest'); oeffnet = false; kopf.querySelector('.wl-hilfe').textContent = 'Der goldene Punkt zeigt den Ort.'; };
  for (const n of ['gesturestart', 'gesturechange']) d.addEventListener(n, (e) => e.preventDefault(), { passive: false });   // Safari: sonst vergrößern zwei Finger die ganze Seite
  zeige(0); document.body.append(d); d.showModal(); kopf.querySelector('h2').focus({ preventScroll: true });
  history.pushState({ ...(history.state || {}), welt: 1 }, ''); window.addEventListener('popstate', weg); d.addEventListener('close', () => window.removeEventListener('resize', rand)); window.addEventListener('resize', rand);
  if (!window.WebGL2RenderingContext) { ohne3D(); return; }
  Promise.all([import('three'), import('./welt.js')]).then(([THREE, m]) => {
    if (!offen) return;
    kugel = m.welt(THREE, buehne, WELT_ORTE, { ruhig, beiTipp: (i) => { zeige(i); umgebung(); }, beiGriff: () => { oeffnet = false; beiOrt(false); d.classList.add('gedreht'); }, beiFehler: ohne3D, beiBild: setzeMarken });
    rand(); d.classList.remove('laedt'); d.classList.add('dreht'); waehle(0, 3);   // einmal um den Atlantik bis zum ersten Standort
  }).catch(ohne3D);
}
// Die Vision: Devins Studio. Erst steht man vor dem Eingang, dann geht die Tür auf und man ist drin (02.01.2027)
function visionTeil() {
  return [szene('wt-voll sn-lauf', { titel: 'rg-vision-titel' },
    vollBild('start/welt-eingang-hoch.webp', 'start/vision-2-1800.webp', 'Entwurf: Der Eingang vom DK Studio', [720, 1152]),
    h('div', { class: 'sn-text' }, h('h2', { id: 'rg-vision-titel', text: 'Mein eigenes Studio. Irgendwann.' }),
      h('p', { text: 'So stelle ich mir das DK Studio am Meer vor. Noch gibt es das nicht, die Bilder sind Entwürfe.' }))),
  szene('wt-voll sn-drin', { titel: 'sn-drin' },
    vollBild('start/welt-empfang-hoch.webp', 'start/vision-4-1800.webp', 'Entwurf: Empfang mit Blick aufs Meer', [720, 1152]),
    h('div', { class: 'sn-text' }, h('h2', { id: 'sn-drin', text: 'Komm rein.' }),
      h('p', { text: 'Fahr mit Coach DK im Sportwagen durch Halle, Umkleide und Sauna.' }),
      h('a', { class: 'knopf zweit', href: 'rundgang/', 'aria-label': 'Losfahren: mit Coach DK im Sportwagen durchs Studio', text: 'Losfahren' })))];   // 1.1.2027, Devin: „Gefällt mir“. Der Flug bleibt in der Weltkugel unter „Studio in 3D“
}
// Wo das Studio stehen soll: die Kugel öffnet weltZeigen()
function weltTeil() {
  return szene('sn-welt', { titel: 'sn-welt' },
    h('div', { class: 'sn-text' }, h('h2', { id: 'sn-welt', text: 'Das erste soll in El\u00a0Gouna stehen.' }),
      h('p', { text: 'Ägypten, direkt am Roten Meer. Dreh die Welt und schau dir die Umgebung an.' }),
      h('button', { class: 'knopf zweit', type: 'button', onclick: weltZeigen, text: 'Welt öffnen' })),
    h('div', { class: 'wt-figur' }, h('img', { class: 'sn-kugel wt-kommt', src: 'start/welt.webp', alt: 'Weltkugel, El Gouna in Ägypten ist markiert', loading: 'lazy', decoding: 'async', width: 900, height: 900, onclick: weltZeigen, onerror: (e) => e.target.remove() })));
}
function startseite() {
  const basic = BasicPlan.seite(); if (basic) { startWeg(); return basic; }   // B2 Auswahl, Übersicht, Aufwärmen
  startWeg(true);   // Neuzeichnen derselben Seite: die laufende 3D-Übung bleibt, wo sie ist
  if (installiert()) { const w = willkommen(); return [w[0], BasicPlan.karten(), ...w.slice(1)]; }   // B2 Code-Feld bleibt oben: In der installierten App sind vor allem Kunden
  queueMicrotask(() => { if (window.DKWelten) DKWelten.los(document.querySelector('#ansicht .wt')); });   // nach dem Einhängen, noch vor dem ersten Bild
  const a = KONTAKT.abo, ue = KONTAKT.ueber_mich;
  // Devins Text aus kontakt.json: die Sätze zur Prüfung beim Vorstellen, der Satz zur Abrechnung bei Preis und Bedingungen
  const saetze = ue ? ue.text.split(/(?<=\.)\s+/) : [], abrechnung = saetze.filter((x) => /Abrechnung/.test(x)), vorstellung = saetze.filter((x) => !/Abrechnung/.test(x));
  const probe = szene('sn-probe', { titel: 'sn-probe' },
    h('div', { class: 'sn-text' }, h('h2', { id: 'sn-probe', text: 'Dreh ihn selbst.' }),
      h('p', { text: 'Tipp auf die Figur und schau dir die Bewegung von allen Seiten an. Ohne Anmeldung.' })),
    demoBlock());
  // Die 3D-Figur rechnet nur, solange ihre Welt offen ist: So bleiben alle anderen Übergänge flüssig
  probe.addEventListener('welt-weg', () => { if (DEMO && DEMO.b) DEMO.b.ruhe(true); }); probe.addEventListener('welt-da', () => { if (DEMO && DEMO.b) DEMO.b.ruhe(false); }); probe.addEventListener('welt-frei', () => { if (DEMO && DEMO.b) DEMO.b.ruhe(false); });
  return [
    laufendKarte(),
    h('div', { class: 'sn wt' }, h('div', { class: 'wt-buehne' },
      ankunftTeil(),
      szene('sn-plan', { id: 'mehr', titel: 'sn-plan' },
        h('div', { class: 'sn-text' }, h('h2', { id: 'sn-plan', text: 'Dein Plan. Nur für dich.' }),
          h('p', { text: 'Du beantwortest sieben kurze Fragen. Ich baue daraus deinen Plan. Keiner geht raus, ohne dass ich ihn angesehen habe.' }),
          beispielKnopf('text', 'App mit Beispieldaten ansehen')),
        h('div', { class: 'wt-handys' }, handyBild('app-plan', 'Der Trainingsplan in der App, mit Beispieldaten'), handyBild('app-uebungen', 'Die Übungen eines Trainings in der App, mit Beispieldaten', 'zwei'))),
      uebungTeil(),
      probe,
      szene('sn-stand sn-hell', { titel: 'sn-stand', farbe: 'hell' },
        h('div', { class: 'sn-text' }, h('h2', { id: 'sn-stand', text: 'Du siehst, was du schaffst.' }),
          h('p', { text: 'Statistik, Bestleistungen und Ränge zeigen deinen Fortschritt. Im Bild: erfundene Beispieldaten.' })),
        h('div', { class: 'wt-handys' }, handyBild('app-statistik', 'Die Statistik in der App, mit Beispieldaten'))),
      szene('wt-voll sn-gym', { titel: 'rg-gym' },
        vollBild('start/welt-gym-hoch.webp', 'start/welt-gym-breit.webp', 'Das DK-Gym in 3D: deine Figur, die Stationen und das Ziel am Ende', [780, 1688]),
        h('div', { class: 'sn-text' }, h('h2', { id: 'rg-gym', text: 'Trainier im 3D-Gym.' }),
          h('p', { text: 'Lauf von Gerät zu Gerät. Jede geschaffte Station bringt Punkte.' }),
          h('button', { class: 'knopf zweit', type: 'button', onclick: gymZeigen, text: 'Ins Gym' }))),
      szene('sn-ich sn-hell', { id: 'rg-ueber', titel: 'sn-ich', farbe: 'hell' },
        h('figure', null, h('img', { class: 'wt-bild', src: 'start/devin.jpg', alt: 'Devin im Gym, Selfie im Spiegel', loading: 'lazy', decoding: 'async', width: 740, height: 950 })),
        h('div', { class: 'sn-text' }, h('h2', { id: 'sn-ich', text: 'Tagsüber Dach. Abends Training.' }),
          h('p', { text: 'Ich mache eine Ausbildung zum Dachdecker und baue die App nach Feierabend. ' + vorstellung.filter((x) => !/^Kein Plan/.test(x)).join(' ') }),
          h('p', { text: 'Bei Fragen schreibst du mir direkt.' }), interesseKnopf('text'))),
      angebotTeil(a, abrechnung),
      visionTeil(),
      weltTeil(),
      szene('sn-schluss sn-hell', { titel: 'sn-schluss', farbe: 'hell' },
        h('div', { class: 'sn-text' }, h('h2', { id: 'sn-schluss', text: anmeldeStand() === 'zu' ? 'Bereit? Schreib mir dein Ziel.' : 'Bereit? Fang kostenlos an.' }), analyseKnopf(),
          h('button', { class: 'knopf zweit', type: 'button', onclick: () => BasicPlan.oeffnen(), text: 'Testtraining machen' }),
          h('p', { text: 'Unverbindlich: keine Buchung, keine Zahlungsdaten.' }), h('a', { class: 'knopf text', href: 'analyse/?vorlage', text: 'Plan aus Vorlage wählen' })),
        a ? h('div', { class: 'sn-kurse', id: 'kurse', role: 'group', 'aria-labelledby': 'rg-kurse' }, h('h3', { id: 'rg-kurse', text: 'Womit fängst du an?' }),
          h('div', { class: 'sn-wahl' }, SCHWERPUNKTE.map((k) => h('a', { href: 'analyse/?schwerpunkt=' + k.id, 'aria-label': 'Schwerpunkt ' + k.name + ' wählen und kurze Analyse starten' },
            h('b', { text: k.name }), h('span', { text: k.punkte[0] + '.' }))))) : null),
      szene('sn-login', { name: 'Einloggen und Rechtliches' }, loginLeiste(),
        h('footer', { class: 'st-fuss' }, h('span', { text: KONTAKT.marke }), rechtlichesLinks())),
      // Wie bei einem Produkt: Der Weg zum Start ist immer da, nur nicht auf den Welten, die ihn selbst groß zeigen
      h('a', { class: 'knopf haupt wt-los', href: analyseZiel(), 'aria-label': analyseText() }, 'Analyse', h('span', { text: '\u00a0starten' }))))
  ];
}
// „Schon Kunde? Einloggen“ (Klarer, 02.12.2026): ganz oben, klappt die Code-Eingabe an Ort und Stelle auf. Kam jemand über einen kurzen Link (oder ging der nicht), ist sie schon offen.
// Darin auch „Nachricht von Devin einfügen“ (vorher unten bei „Du hast schon einen Plan?“) und „Als App aufs Handy“.
/* Hinweis beim allerersten Besuch (Startseite klarer, 13.12.2026, Devin: Ein Tester fand das Probetraining in zwei Minuten nicht). Oben auf der Startseite, in den Worten
   des Menüs. Nur ohne Konto und ohne eigenen Plan, nicht in der App vom Home-Bildschirm (dort gibt es die Startseite nicht). Einmal weggetippt (oder das Menü
   geöffnet), kommt er nie wieder: Das Handy merkt es sich (dk_hinweis_menue). Er liegt über dem 3D-Bild und schiebt nichts: Weg ist er ohne Sprung. */
const HINWEIS_MENUE = 'dk_hinweis_menue';
let HINWEIS_KNOPF = null;
function erstHinweis() {
  if (speicher.lies(HINWEIS_MENUE, null) || Object.keys(konten()).length || echterPlanId()) return null;
  const weg = () => { speicher.schreib(HINWEIS_MENUE, 'gesehen'); const el = document.querySelector('#ansicht .erst-hinweis'); if (el) el.remove(); };
  setTimeout(() => {   // das Menü öffnen zählt wie Wegtippen (der Knopf entsteht erst nach der Ansicht)
    const k = window.DKMenue && window.DKMenue.knopf && window.DKMenue.knopf();
    if (k && k !== HINWEIS_KNOPF) { HINWEIS_KNOPF = k; k.addEventListener('click', () => { if (document.querySelector('#ansicht .erst-hinweis')) weg(); }); }
  }, 0);
  return h('div', { class: 'erst-hinweis' },
    h('div', { class: 'erst-hinweis-karte', role: 'note', 'aria-label': 'Tipp' },
      h('p', null, h('b', { text: 'Tipp unten rechts auf den runden Knopf:' }), ' App ansehen, 3D-Übung, Analyse.'),
      h('button', { class: 'erst-hinweis-zu', type: 'button', 'aria-label': 'Tipp schließen', onclick: weg }, h('span', { 'aria-hidden': 'true', text: '×' }))));
}
function loginLeiste() {
  return h('section', { class: 'rg-login', id: 'rg-login', 'aria-labelledby': 'rg-login-titel' },
    h('div', { class: 'rg-login-karte' },
      h('div', { class: 'rg-login-wort' }, h('h2', { id: 'rg-login-titel', text: 'Schon im Team?' }),
        h('p', { class: 'leise', text: 'Gib den Code aus meiner Nachricht ein. Dann ist dein Plan da und bleibt auf dem Handy, auch ohne Internet.' })),
      h('div', { class: 'rg-login-teil' },
        KONTAKT.briefkasten ? codeLeiste() : h('p', { class: 'leise klein', text: 'Öffne den Link aus Devins Nachricht oder füg die ganze Nachricht hier ein.' }),
        einfuegenBlock('Nachricht von Devin einfügen'),
        h('details', { class: 'rg-install' }, h('summary', { text: 'Als App aufs Handy' }), installKarte(true)))));
}
// Zum Code-Feld fahren: aus dem Menü und wenn ein Code nicht ging (die Leiste steht seit 26.12.2026 unter der Vorstellung)
function zumLogin(markieren) {
  const l = document.getElementById('rg-login'), f = document.getElementById('code-start');
  if (l) l.scrollIntoView({ block: 'center' }); else window.scrollTo(0, 0);
  if (f) { try { f.focus({ preventScroll: true }); } catch (e) { /* nichts */ } if (markieren) f.select(); }
}
/* ---------- 3D-Übung zum Ausprobieren (Klarer, 02.12.2026, Devin: „Wie sieht eine Übung aus?“) ----------
   Vorschaubild = das Split-Squat-Bild des ersten Bildschirms (START_WEG), solange es die Übung mit 3D gibt; sonst eine Übung mit 3D und eigenem Bild.
   „3D-Übung ausprobieren“ lädt die 3D-Dateien erst jetzt und spielt die Übung genau hier ab: ohne Login, ohne Analyse, ohne Beispielplan (nichts wird gespeichert).
   Es ist die normale Übungsansicht (buehne.js): Wischen dreht die Figur, auch während sie sich bewegt. Darunter Name, Pause/Weiter und der Hinweis zum Drehen.
   Lädt das 3D nicht (kein Netz), bleibt das Bild mit einem ehrlichen Satz stehen; der Hauptknopf darunter geht immer. */
const DEMO_BILDER = [[START_WEG, 'held'], ['beinpresse', 'uebung']];   // Übung → Bild in start/ (held: je Farbwelt, uebung: start/uebung.jpg)
let DEMO = null;   // { id, el, b: Bühne oder null }
const DEMO_GRENZE = 15000;   // ms: so lange darf die 3D-Figur auf der Startseite laden, dann kommt der Ersatz statt „lädt …“ ohne Ende
function demoUebung() {
  for (const [id, bild] of DEMO_BILDER) if (UEBUNGEN[id] && UEBUNGEN[id].a) return { id, d: UEBUNGEN[id], bild };
  const id = Object.keys(UEBUNGEN).find((x) => UEBUNGEN[x].a);   // ohne passendes Bild: trotzdem abspielbar, nur ohne Vorschaubild
  return id ? { id, d: UEBUNGEN[id], bild: null } : null;
}
function demoWeg() { if (DEMO && DEMO.b) DEMO.b.weg(); DEMO = null; }
function demoBild(w) {
  if (w.bild === 'held') {   // wie standBild, aber ein fehlendes Bild nimmt nur sich selbst weg (standBild nimmt die ganze figure mit, hier wäre das die 3D-Übung)
    const e = lookEndung(), url = (x) => 'start/held' + e + '-' + x + '.jpg';
    return h('img', { src: url(960), srcset: url(480) + ' 480w, ' + url(960) + ' 960w', sizes: '(min-width: 900px) 40vw, 92vw', alt: '', width: 960, height: 1200, fetchpriority: 'high', decoding: 'async', onerror: (ev) => ev.target.remove() });
  }
  if (w.bild === 'uebung') { const l = document.documentElement.dataset.look; return h('img', { src: 'start/uebung' + (l === 'lagune' ? '-klar' : '-gold') + '.jpg', alt: '', onerror: (e) => e.target.remove() }); }
  return null;
}
function demoBlock() {
  const w = demoUebung();
  if (!w) return null;
  if (DEMO && DEMO.id === w.id && DEMO.el) return DEMO.el;   // schon da (auch laufend): dieselbe Bühne wieder einhängen
  const SPIELTEXT = '3D-Übung ausprobieren', knopfText = (t) => { const e = poster.querySelector('.demo-play-text'); if (e) e.textContent = t || SPIELTEXT; };   // 31.12.2026: Beim Laden bleibt das Bild stehen, der Knopf darauf zeigt den Stand (vorher eine leere Fläche)
  const rund = h('span', { class: 'demo-play-rund', 'aria-hidden': 'true' }, h('i'));   // Dreieck aus CSS (kein innerHTML)
  const poster = h('button', { class: 'demo-poster', type: 'button', 'aria-label': '3D-Übung ausprobieren: ' + w.d.n, onclick: () => starten() },
    demoBild(w), h('span', { class: 'demo-play' }, rund, h('span', { class: 'demo-play-text', text: SPIELTEXT })));
  const pauseKnopf = h('button', { class: 'knopf klein demo-pause', type: 'button', hidden: true, 'aria-pressed': 'false', onclick: () => pauseUm(), text: 'Pause' });
  const hinweis = h('p', { class: 'demo-hinweis', hidden: true, text: 'Wische, um die Figur zu drehen' });
  const status = h('p', { class: 'demo-status klein', role: 'status' });
  const flaeche = h('div', { class: 'demo-flaeche' }, poster);
  const el = h('figure', { class: 'rg-demo', 'aria-label': 'Übung in 3D: ' + w.d.n },
    flaeche, h('figcaption', { class: 'demo-leiste' }, h('span', { class: 'demo-name' }, h('small', { text: 'Übung in 3D' }), h('b', { text: w.d.n })), pauseKnopf), hinweis, status);
  const eigen = { id: w.id, el, b: null };
  DEMO = eigen;
  seiteSteht().then(() => { if (DEMO === eigen && vorladen3dGeht()) hole3d(true); });
  // Fester Ersatz (Handy-Test 13.12.2026): Lädt die Figur nicht (Datei hängt, kein WebGL im Browser, Netz zu langsam), steht nach DEMO_GRENZE oder sofort beim Fehler das Bild wieder da,
  // mit den Schritten der Übung als Text und „Nochmal versuchen“. Der Download wird nicht abgebrochen (modul3d bleibt im Speicher): Ein späterer Versuch ist dann sofort da.
  const nochmal = h('button', { class: 'knopf klein demo-nochmal', type: 'button', text: 'Nochmal versuchen', onclick: () => starten() });
  function ausfall(grund, b) {
    eigen.b = null;
    if (b) { try { b.weg(); } catch (e) { /* nichts */ } b.el.remove(); }
    flaeche.classList.remove('laeuft', 'sk-laedt'); poster.hidden = false; poster.removeAttribute('aria-disabled'); knopfText();
    const schritte = (Array.isArray(w.d.t) ? w.d.t.slice(0, 3) : []).map((x, i) => (i + 1) + '. ' + String(x).replace(/[.\s]+$/, '') + '.').join(' ') || w.d.c || '';
    status.textContent = (grund === 'zeit' ? 'Die 3D-Figur lädt gerade langsam.' : 'Die 3D-Figur lädt gerade nicht, zum Beispiel ohne Internet oder in einem Browser ohne 3D.')
      + (schritte ? ' So geht ' + w.d.n + ': ' + schritte : '') + ' Die kostenlose Analyse geht trotzdem.';
    el.append(nochmal);
    try { nochmal.focus({ preventScroll: true }); } catch (e) { /* nichts */ }
  }
  async function starten() {
    if (eigen.b) return;
    nochmal.remove();
    let b = null, grund = null, uhr = 0;
    try {
      b = buehne({ lade3d, fotoGross });
      eigen.b = b; status.textContent = 'Die 3D-Figur lädt …';
      stand3d.sagen = (f) => { if (eigen.b === b && flaeche.classList.contains('sk-laedt')) knopfText(f < 1 ? 'Lädt … ' + Math.round(f * 100) + ' %' : 'Gleich da …'); };
      if (geholt3d) stand3d.sagen(Math.min(1, stand3d.da)); else knopfText('Lädt …');
      poster.setAttribute('aria-disabled', 'true'); flaeche.append(b.el); flaeche.classList.add('laeuft', 'sk-laedt');   // sk-laedt: Skelett-Schimmer, bis die Figur da ist (13.12.2026)
      const grenze = new Promise((ok) => { uhr = setTimeout(() => { grund = grund || 'zeit'; ok(); }, DEMO_GRENZE); });
      // direkt: ohne Hinlaufen, die Wiederholung beginnt sofort. Wirft zeige() (z. B. „Error creating WebGL context“) oder hängt es, endet das Warten trotzdem
      await Promise.race([b.zeige(w.d, { direkt: true }).catch(() => { grund = grund || 'fehler'; }), grenze]);
    } catch (e) { grund = 'fehler'; }
    clearTimeout(uhr); stand3d.sagen = null; flaeche.classList.remove('sk-laedt');
    if (b && eigen.b !== b) return;   // inzwischen weg (andere Seite)
    if (!grund && b && b.el.classList.contains('fehlt')) grund = 'fehler';   // Ladefehler: Bild wieder da, Satz dazu, nochmal tippen geht
    if (grund || !b) { ausfall(grund || 'fehler', b); return; }
    poster.hidden = true; poster.removeAttribute('aria-disabled'); knopfText(); status.textContent = ''; pauseKnopf.hidden = false; hinweis.hidden = false;
    ansagen(w.d.n + ' läuft in 3D. Wische, um die Figur zu drehen.');
  }
  function pauseUm() {   // nutzt den Pause-Knopf der Bühne (gleiche Ansicht wie überall), damit Bühne und Knopf hier nie auseinanderlaufen
    const inner = eigen.b && eigen.b.el.querySelector('.steuer button[aria-label="Pause"]');
    if (!inner) return;
    inner.click();
    const steht = inner.getAttribute('aria-pressed') === 'true';
    pauseKnopf.textContent = steht ? 'Weiter' : 'Pause'; pauseKnopf.setAttribute('aria-pressed', String(steht));
  }
  return el;
}
// Angebot (Klarer, 02.12.2026): persönliche Betreuung, Ablauf, Preis und Laufzeit an einer Stelle. Zahlen aus kontakt.json („abo“), Rechtliches wörtlich wie bisher.
function angebotTeil(a, abrechnung) {
  if (!a) return null;
  return [szene('sn-angebot', { id: 'angebot', titel: 'rg-angebot' },
    h('div', { class: 'sn-text' }, h('h2', { id: 'rg-angebot', text: 'So läuft’s.' })),
    h('ol', { class: 'sn-schritte' },
      h('li', null, h('b', { text: 'Du schickst mir die kurze Analyse.' }), h('span', { text: 'Dein Ziel, was dich gerade bremst, und wenn du willst deine Beschwerden.' })),
      h('li', null, h('b', { text: 'Ich melde mich bei dir.' }), h('span', { text: 'Wir besprechen, was zu deinem Ziel und deinem Alltag passt.' })),
      h('li', null, h('b', { text: 'Dann geht es richtig los.' }), h('span', { text: 'Du füllst die ausführliche Analyse mit Gesundheits-Check aus, ich baue deinen Plan. Mit Link und Code öffnest du ihn auf deinem Handy.' })))),
  szene('sn-preis', { id: 'preis', titel: 'sn-preis', farbe: 'rot' },
    h('div', { class: 'sn-text' }, h('h2', { id: 'sn-preis', text: anmeldeStand() === 'zu' ? 'Testphase' : 'Was kostet das?' }),
      anmeldeStand() === 'zu' ? null : [h('p', { class: 'sn-betrag', text: '0 €' }), h('p', { text: TESTPHASE_SATZ })]),
    h('div', { class: 'sn-drin-ist' }, anmeldeZeile(),
      h('ul', null, h('li', { text: 'Unterstützung in der Gruppe' }), a.punkte.map((x) => h('li', { text: x }))),
      analyseKnopf(),
      h('p', { class: 'sn-klein', text: 'Die kurze Analyse und deine Anfrage sind unverbindlich. Sie lösen keine Buchung und keine Zahlung aus. Unter 18 nur zusammen mit deinen Eltern.' + (abrechnung.length ? ' ' + abrechnung.join(' ') : '') })))];
}

/* ---------- Code, Sperre, Warten ---------- */
const logo = () => h('img', { class: 'logo', src: 'icon.svg', alt: '' });
function codeAnsicht() {
  const fehler = h('p', { class: 'klein', role: 'status' });
  let laeuft = false;
  const feld = h('input', { class: 'eingabe code-feld', id: 'code', type: 'text', inputmode: 'numeric', autocomplete: 'off', placeholder: '0000-0000-0000',
    oninput: (e) => { if (codeTippen(e.target) === 12) los(); },
    onkeydown: (e) => { if (e.key === 'Enter') los(); } });
  const knopf = h('button', { class: 'knopf haupt', type: 'button', onclick: () => los(), text: 'Einloggen' });
  async function los() {
    if (laeuft) return;
    if (!K.appCodeGueltig(feld.value)) { fehler.textContent = codeFalsch(feld.value); return; }
    laeuft = true; knopf.disabled = true; knopf.textContent = 'Prüfe …'; fehler.textContent = '';
    const st = await standOeffnen(feld.value, S.wartet);
    let grund = '';
    if (st && siegelGilt(st.siegel)) {
      if (await freiFuer(feld.value)) { anmelden(st.d, feld.value, S.wartet); zeichne(); window.scrollTo(0, 0); fotosVorladen(); return; }
      grund = 'aus';
    } else if (KONTAKT.briefkasten) {   // Link kaputt, abgeschnitten (Instagram schneidet nach 1000 Zeichen ab), alt oder falsch gesiegelt: Der Code allein reicht
      const teil = S.wartet, aus = await codeHolen(feld.value);
      if (aus === 'ok') { gesehen(teil); zeichne(); window.scrollTo(0, 0); fotosVorladen(); toast('Fertig, du bist eingeloggt.'); return; }
      if (aus === 'aus' || aus === 'erneuert' || aus === 'abgelaufen' || aus === 'netz' || aus === 'siegel-alt' || aus === 'siegel-falsch') grund = aus;
    }
    laeuft = false; knopf.disabled = false; knopf.textContent = 'Einloggen';
    // Echtheitssiegel (01.12.2026): Der Code passt zum Link, aber der Link ist alt oder verändert, und der Briefkasten half nicht weiter
    if (st && !siegelGilt(st.siegel) && (!grund || grund === 'netz')) { fehler.textContent = grund === 'netz' ? SIEGEL_TEXTE.offline : SIEGEL_TEXTE[st.siegel] || SIEGEL_TEXTE.falsch; feld.select(); return; }
    // QA 25.11.2026 (Rolle 08): Der Link ließ sich mit dem Code nicht öffnen. Ohne Netz kann die App Devins Briefkasten nicht fragen, der Code passt aber sicher nicht zu diesem Link
    if (grund === 'netz') { fehler.textContent = 'Der Code passt nicht zu diesem Link. Prüf die Ziffern in Devins Nachricht. Ohne Internet kann die App nicht nachsehen, ob Devin dir einen neueren Code geschickt hat.'; feld.select(); return; }
    fehler.textContent = grund ? CODE_TEXTE[grund] : 'Der Code passt nicht zu diesem Link. Prüf die Ziffern in Devins Nachricht. Ist der Link abgeschnitten? Dann tipp unten auf Abbrechen oder „Zur Startseite“ und gib den Code dort unter „Einloggen“ ein.';
    feld.select();
  }
  return [h('section', { class: 'block willkommen' }, logo(),
    h('h1', { text: 'Willkommen bei DK Coach' }),
    h('p', { class: 'leise', text: 'Gib den Code aus Devins Nachricht ein. Danach bleibst du eingeloggt und brauchst ihn nicht mehr.' }),
    h('label', { class: 'lbl', for: 'code', text: 'Dein Code' }), feld, knopf, fehler, codeVerlorenZeile()),
    h('button', { class: 'knopf text', type: 'button', onclick: () => { S.wartet = null; speicher.schreib('dk_wartet', null); zeichne(); window.scrollTo(0, 0); }, text: aktiverPlan() || aktivesKonto() ? 'Abbrechen' : 'Zur Startseite' })];   // 25.12.2026: immer, sonst sperrte ein kaputter Link neue Besucher aus
}
// Nach der Zahlung (26.11.2026): sofort beim Briefkasten nachsehen. Ist das Ende verlängert, zeichnet zugangPruefen schon neu (der Plan ist wieder da).
async function nachZahlungPruefen(e) {
  const b = e.currentTarget; b.disabled = true; b.textContent = 'Prüfe …';
  const r = await zugangPruefen(true);
  if (r === 'aus') return;
  if (!abgelaufen(aktivesKonto())) { toast('Fertig, du bist wieder drin.'); return; }
  b.disabled = false; b.textContent = 'Schon bezahlt? Nochmal prüfen';
  toast(r === 'offline' || r === 'netz' ? 'Keine Verbindung. Bitte mit Internet nochmal.' : 'Noch nicht da. Nach der Zahlung dauert es meist ein paar Minuten. Schau gleich nochmal.');
}
function abgelaufenAnsicht() {
  const ko = aktivesKonto(), vn = vorname(ko.n), a = KONTAKT.abo, link = bezahlLink(a, ko);
  return [h('section', { class: 'block willkommen' }, logo(),
    h('h1', { text: (vn ? vn + ', dein' : 'Dein') + ' Zugang ist abgelaufen' }),
    h('p', { class: 'leise', text: 'Er lief bis ' + datumDe(ko.bis) + '. Willst du weitermachen? ' + (link ? 'Schließ das Abo ab. Sobald die Zahlung da ist, bist du von selbst wieder drin, mit deinem Plan. Meist dauert das ein paar Minuten. Öffne dafür einfach wieder diese Seite.' : 'Schreib Devin. Seinen neuen Link öffnest du einfach, der Code ist schon gespeichert.') }),
    a ? weiterAbo(a, ko) : null,
    link && ko.code && KONTAKT.briefkasten ? h('button', { class: 'knopf text', type: 'button', text: 'Schon bezahlt? Nochmal prüfen', onclick: nachZahlungPruefen }) : null,
    // QA 25.11.2026 (Rolle 09): Der Text sagte „Schreib Devin“, aber ohne Weg zu ihm (Infos und Impressum sind hier nicht erreichbar)
    !link && KONTAKT.mail && KONTAKT.eingang ? h('button', { class: 'knopf haupt', type: 'button', text: 'Devin schreiben', onclick: () => nachrichtBlatt({ wort: 'Weitermachen', titel: 'Weitermachen mit DK Coach', text: 'Devin meldet sich bei dir per E-Mail.' }) })
    : !link && KONTAKT.mail ? h('a', { class: 'knopf haupt', href: 'mailto:' + KONTAKT.mail + '?subject=' + encodeURIComponent('Weitermachen mit DK Coach') + '&body=' + encodeURIComponent('Hi Devin, mein Zugang ist abgelaufen (' + (ko.n || '') + '). Ich will weitermachen.'), text: 'Devin schreiben' }) : null,
    !link && KONTAKT.mail ? h('p', { class: 'leise klein', text: 'Oder direkt an ' + KONTAKT.mail + '.' }) : null,
    telefonKnoepfe('mitte'),   // Anrufen und WhatsApp (13.12.2026): auch mit Bezahl-Link, das ist Devins Kunde
    einfuegenBlock('Nachricht von Devin einfügen'),
    ko.code ? h('button', { class: 'knopf text', type: 'button', onclick: abmelden, text: 'Abmelden' }) : null), codeLeiste('zugang')];   // 25.12.2026: neuer Code oder anderes Konto geht auch von hier
}
/* Devin schreiben (25.11.2026, App-Store-Prüfung Punkt 1): Wo die App „Schreib Devin“ sagt, steht jetzt auch ein Knopf dafür.
   Vorher waren „Zugang pausiert“ und „Zugang abgelaufen“ (ohne Bezahl-Link) Sackgassen: nur ein Satz, kein Weg zu Devin.
   Seit 28.11.2026 wie überall: Mit Kunden-Eingang geht die Nachricht mit einem Tipp direkt an Devin (nachrichtBlatt), nur ohne Eingang öffnet sich die Mail-App. */
function devinSchreibenKnopf(betreff, klasse) {
  if (!KONTAKT.mail) return null;
  if (KONTAKT.eingang) return h('button', { class: 'knopf' + (klasse ? ' ' + klasse : ''), type: 'button', text: 'Devin schreiben',
    onclick: () => nachrichtBlatt({ wort: betreff, titel: 'Devin schreiben', text: 'Devin meldet sich bei dir per E-Mail.' }) });
  const ko = aktivesKonto();
  const text = 'Hi Devin,\r\n\r\n\r\n' + (ko && ko.n ? 'Viele Grüße\r\n' + ko.n : 'Viele Grüße');
  return h('a', { class: 'knopf' + (klasse ? ' ' + klasse : ''), href: 'mailto:' + KONTAKT.mail + '?subject=' + encodeURIComponent(betreff) + '&body=' + encodeURIComponent(text), text: 'Devin schreiben' });
}
/* Anrufen und WhatsApp (13.12.2026, Devin auf der Fragekarte: „Kunden mit Plan“): nur für Kunden, also wer ein Konto mit Code hat (anmelden() oder Umzug mit
   gültigem Code, angelegt von Devin in der Trainer-Seite). Besucher, Beispielplan, alte #p=-Links ohne Code, Startseite und Analyse zeigen nichts davon.
   Steht nur im Kontakt-Block unter Infos und auf „Zugang pausiert“ und „Zugang abgelaufen“. Die Nummer kommt aus kontakt.json → impressum.telefon (build.js),
   ohne gültige Nummer keine Knöpfe. Beides sind nur Links: Das Handy öffnet Telefon bzw. WhatsApp, die App schickt dabei nichts. Im Text steht nur der Vorname. */
const TELEFON_OK = /^\+[1-9]\d{6,14}$/;
function telefonKnoepfe(wo) {   // wo: 'infos' = kleine Knöpfe nebeneinander im Kontakt-Block, 'mitte' = untereinander und mittig wie „Devin schreiben“
  const ko = aktivesKonto(), nr = String(KONTAKT.telefon || '');
  if (!TELEFON_OK.test(nr) || !ko || typeof ko.code !== 'string' || !K.appCodeGueltig(ko.code)) return null;
  const vn = /^Neu · /.test(ko.n || '') ? '' : vorname(ko.n).slice(0, 40);   // „Neu · 1.11.“ (Kunde ohne Namen in der Trainer-Seite) ist kein Vorname
  const satz = 'Hi Devin' + (vn ? ', hier ist ' + vn : '') + ' (DK Coach).';   // Devins Satz: „Hi Devin, hier ist <Vorname> (DK Coach).“, ohne Vorname „Hi Devin (DK Coach).“
  const k = 'knopf telefon-knopf' + (wo === 'infos' ? ' klein' : '');
  const knoepfe = [h('a', { class: k, href: 'tel:' + nr, text: 'Anrufen' }),
    h('a', { class: k, href: 'https://wa.me/' + nr.slice(1) + '?text=' + encodeURIComponent(satz), target: '_blank', rel: 'noopener noreferrer', text: 'WhatsApp schreiben' })];
  return wo === 'infos' ? h('div', { class: 'reihe telefon-knoepfe' }, knoepfe) : knoepfe;   // „mitte“: ohne Reihe, sonst stehen sie auf schmalen Handys links untereinander
}
// Angebot (21.11.2026): Gratis-Zeit, danach ein Preis im Monat. Nur mit echtem Impressum (KONTAKT.abo), Bezahl-Knopf nur mit PayPal-Link
function gratisZeit(a) { return a.gratis === 1 ? '1 Monat' : a.gratis + ' Monate'; }
function aboKarte(a, name, knopf) {
  return h('div', { class: 'st-stufe haupt' }, h('span', { class: 'st-stufe-name', text: name }),
    h('p', { class: 'st-stufe-preis' }, h('b', { text: a.preis + ' €' }), h('span', { text: ' im Monat' })),
    h('ul', null, a.punkte.map((p) => h('li', { text: p }))), knopf || null);
}
function angebotBlock(knopf) {
  const a = KONTAKT.abo;
  return h('section', { class: 'st-block st-breit st-angebot' },
    h('div', { class: 'st-text' }, h('h2', { text: gratisZeit(a) + ' kostenlos.' }), h('p', { class: 'st-zeile', text: 'Keine Zahlungsdaten. Jederzeit kündbar.' }), h('div', { class: 'st-knoepfe' }, knopf())),
    h('div', { class: 'st-stufen eins' }, aboKarte(a, 'Danach'),
      h('p', { class: 'leise klein', text: 'Die Gratis-Zeit endet von selbst. Danach kannst du für ' + a.preis + ' € im Monat weitermachen, jederzeit zum Monatsende kündbar. Unter 18? Dann nur zusammen mit deinen Eltern.' })));
}
// Bezahl-Knopf (26.11.2026, Devin: „Rest einbauen“): PayPal-Abo, Link aus kontakt.json (abo.link, fertig bis auf custom).
// Nur ein vollständiger Link zählt: PayPal-Abo mit notify_url zu „DK Zahlungen“ (Google-Skript). Ohne diese Meldung bliebe der Kunde nach dem Zahlen draußen.
// custom = Kunden-ID (wie daten.k im Plan): Daran erkennt „DK Zahlungen“ den Kunden, der Briefkasten verlängert um einen Monat, die App übernimmt das neue Ende.
function bezahlLink(a, ko) {
  const l = a && typeof a.link === 'string' ? a.link : '';
  if (!/^https:\/\/www\.paypal\.com\/cgi-bin\/webscr\?cmd=_xclick-subscriptions&/.test(l) || /[?&]custom=/.test(l)
    || !/&notify_url=https%3A%2F%2Fscript\.google\.com%2Fmacros%2Fs%2F[A-Za-z0-9_-]{20,}%2Fexec(&|$)/.test(l)) return null;
  if (!ko || !/^k[A-Za-z0-9]{1,16}$/.test(ko.id || '')) return null;
  return l + '&custom=' + encodeURIComponent(ko.id);
}
function weiterAbo(a, ko) {
  const link = bezahlLink(a, ko);
  const knopf = link ? h('a', { class: 'knopf haupt', href: link, target: '_blank', rel: 'noopener noreferrer', text: 'Zahlungspflichtig abonnieren' }) : null;
  return h('div', { class: 'st-stufen eins weiter' }, aboKarte(a, 'Weitermachen', knopf),
    h('p', { class: 'leise klein', text: (link ? 'Zahlung über PayPal. ' : 'Schreib Devin, dass du weitermachen willst. ') + 'Das Abo kostet ' + a.preis + ' € im Monat' + (a.monate ? ', endet nach ' + (a.monate - a.gratis) + ' Zahlungen von selbst' : ', verlängert sich jeden Monat') + ' und ist jederzeit zum Monatsende kündbar. Unter 18? Dann nur zusammen mit deinen Eltern.' }));   // 27.11.2026: mit Laufzeit (6 Monate) kein Abo ohne Ende mehr
}
function wartenAnsicht() {
  const ko = aktivesKonto(), vn = vorname(ko.n), geschickt = ko.analyse === 'geschickt';
  if (geschickt) sendeTextVorbereiten(ko);
  const roh = geschickt ? speicher.lies(entwurfKey(ko), null) : null;   // Entwurf von vor dem 25.11.2026: ohne Haken, dann steht er hier
  const ewFehlt = !!roh && typeof roh === 'object' && !einwilligungDa(roh);
  return [h('section', { class: 'block willkommen' }, logo(),
    h('h1', { text: 'Danke' + (vn ? ', ' + vn : '') + '!' }),
    h('p', { class: 'leise', text: (ko.form === 'gesundheit' ? 'Dein Gesundheits-Check' : 'Deine Analyse') + ' ist bei Devin. Er baut jetzt deinen Plan und schickt dir einen neuen Link. Den öffnest du einfach, der Code ist schon gespeichert.' }),
    ewFehlt ? h('section', { class: 'block' }, einwilligungBlock(roh, () => speicher.schreib(entwurfKey(ko), roh))) : null,
    geschickt ? h('div', { class: 'aktionen' }, sendenKnopf(ko, 'Nochmal schicken', 'knopf', () => einwilligungDa(speicher.lies(entwurfKey(ko), null))),
      h('button', { class: 'knopf', type: 'button', onclick: () => { kontoSetzen(ko.id, { analyse: null }); zeichne(); window.scrollTo(0, 0); }, text: 'Antworten ändern' })) : null,
    ko.c ? charakterLink() : null,
    einfuegenBlock('Neuen Link einfügen'))];
}

/* ---------- Analyse: der Kunde füllt sie aus, Devin baut daraus den Plan ----------
 * Fragen und Auswahl kommen aus der Wissensbasis (daten.js → ANALYSE): dasselbe Formular wie in der Trainer-Seite, ohne Trainer-Felder.
 * Die Antworten bleiben als Entwurf auf dem Handy, bis der Kunde sie verschlüsselt an Devin schickt (DK-Analyse:…:Ende).
 * Was eine Antwort bedeutet (Stopp, Anpassung), entscheidet allein die Trainer-Seite beim Einfügen. */
let EN = null;   // Entwurf: { id, a: Antworten, s: Gesundheits-Check, zg: Zielgruppen, schritt }
const entwurfKey = (ko) => 'dk_analyse_' + ko.id;
function entwurfLaden(ko) { const e = speicher.lies(entwurfKey(ko), null) || {}; return Object.assign({ id: ko.id, a: Object.assign({ name: ko.n || '' }, ko.g ? { geschlecht: ko.g } : null, e.a), s: e.s || {}, zg: e.zg || [], schritt: e.schritt || 0 }, e.ew === true ? { ew: true } : null, e.el === true ? { el: true } : null); }
const entwurfSichern = () => speicher.schreib('dk_analyse_' + EN.id, EN);
const istJa = (v) => v === true || v === 'weiss_nicht';
const STEUER = new Set(), STEUER_S = new Set();   // Antworten, von denen Folgefragen abhängen: bei Änderung neu zeichnen
ANALYSE.abschnitte.forEach((a) => a.felder.forEach((f) => { if (f.zeige_wenn) STEUER.add(f.zeige_wenn.feld); }));
ANALYSE.screening.forEach((f) => { if (f.nur_wenn && f.nur_wenn.frage_ja) STEUER_S.add(f.nur_wenn.frage_ja); });
function anSichtbar(f, e = EN) {
  const z = f.zeige_wenn; if (!z) return true;
  if (z.ab != null) { const n = Number(e.a[z.feld]); return e.a[z.feld] != null && e.a[z.feld] !== '' && Number.isFinite(n) && n >= z.ab; }   // A-Lizenz B47a: z. B. nur ab 18
  const v = [].concat(e.a[z.feld] == null ? [] : e.a[z.feld]).map(String);
  if (z.enthaelt) return [].concat(z.enthaelt).some((x) => v.includes(String(x)));
  if (z.nicht_nur) return v.some((x) => ![].concat(z.nicht_nur).map(String).includes(x));
  return true;
}
function frageAktiv(f, e = EN) {   // wie E.frageAktiv in engine.js
  const n = f.nur_wenn; if (!n) return true;
  if (n.frage_ja && !istJa(e.s[n.frage_ja])) return false;
  if (n.geschlecht && !(n.geschlecht === 'w' ? e.a.geschlecht === 'weiblich' : e.a.geschlecht === 'maennlich')) return false;
  return true;
}
function anFehler(a) {
  return a.felder.filter((f) => anSichtbar(f)).map((f) => {
    const v = EN.a[f.id], leer = v == null || v === '' || (Array.isArray(v) && !v.length);
    if (leer) return f.pflicht && f.typ !== 'lang' ? f.label : null;   // Freitext ist wie in der Trainer-Seite nie Pflicht
    if (f.typ === 'zahl' && ((f.min != null && v < f.min) || (f.max != null && v > f.max))) return f.label + ' (' + f.min + '–' + f.max + ')';
    return null;
  }).filter(Boolean);
}
// Erstes Feld mit Fehler samt Grund in Worten (dieselben Regeln wie anFehler): für das kurze Schütteln beim Tipp auf „Weiter“ (08.12.2026, knoepfe.js)
function anErstesFeld(a) {
  for (const f of a.felder.filter((x) => anSichtbar(x))) {
    const v = EN.a[f.id], leer = v == null || v === '' || (Array.isArray(v) && !v.length), wahl = f.typ === 'auswahl' || f.typ === 'mehrfach' || f.typ === 'ja_nein';
    const spanne = f.min != null && f.max != null ? ' von ' + f.min + ' bis ' + f.max : '';
    let grund = '';
    if (leer) { if (f.pflicht && f.typ !== 'lang') grund = wahl ? 'Tipp hier eine Antwort an.' : f.typ === 'zahl' ? 'Trag hier eine Zahl' + spanne + ' ein.' : 'Das brauchen wir von dir. Trag hier etwas ein.'; }
    else if (f.typ === 'zahl' && ((f.min != null && v < f.min) || (f.max != null && v > f.max))) grund = 'Die Zahl muss' + (spanne ? spanne.replace(' von ', ' zwischen ').replace(' bis ', ' und ') + ' liegen.' : ' passen.');
    if (!grund) continue;
    const el = document.getElementById('an_' + f.id);
    if (!el) return null;
    if (el.matches('input, textarea')) return { el, grund, nach: el.closest('.mit-einheit') || el };
    const gruppe = el.parentElement && el.parentElement.querySelector('.optionen');   // Auswahl: die Antworten wackeln, der Grund steht darunter
    return gruppe ? { el: gruppe, grund, nach: gruppe } : null;
  }
  return null;
}
function anFeld(f, ohneLabel) {   // ohneLabel: die Überschrift stellt die Frage schon (Analyse in 10 Fragen), Label nur für Vorleseprogramme
  const id = 'an_' + f.id, wert = EN.a[f.id];
  const setze = (v) => { if (v == null || v === '' || (Array.isArray(v) && !v.length)) delete EN.a[f.id]; else EN.a[f.id] = v; entwurfSichern(); if (STEUER.has(f.id)) zeichne(); };
  const hilfe = f.hilfe && !ohneLabel ? h('p', { class: 'hilfe', text: f.hilfe }) : null;   // Analyse in 10 Fragen: die Frage selbst erklärt schon
  const titel = f.label + (f.pflicht && f.typ !== 'lang' ? ' *' : '');
  if (f.typ === 'auswahl' || f.typ === 'mehrfach' || f.typ === 'ja_nein') {
    const mehr = f.typ === 'mehrfach';
    const opts = f.typ === 'ja_nein' ? [{ wert: true, label: 'Ja' }, { wert: false, label: 'Nein' }] : (f.optionen || []);
    return h('div', { class: 'feld', role: 'group', 'aria-labelledby': id }, h('span', { class: ohneLabel ? 'lbl versteckt' : 'lbl', id, text: titel }), hilfe,
      h('div', { class: 'optionen' }, opts.map((o, i) => {
        const an = mehr ? [].concat(wert || []).some((x) => String(x) === String(o.wert)) : wert != null && String(wert) === String(o.wert);
        return h('label', null, h('input', { type: mehr ? 'checkbox' : 'radio', name: id, id: id + '_' + i, checked: an, onchange: (e) => {
          if (!mehr) { setze(o.wert); return; }
          let neu = [].concat(EN.a[f.id] || []).filter((x) => String(x) !== String(o.wert));
          if (e.target.checked) { neu = o.exklusiv ? [] : neu.filter((x) => !opts.some((oo) => oo.exklusiv && String(oo.wert) === String(x))); neu.push(o.wert); }
          setze(neu);
          if (opts.some((oo) => oo.exklusiv) && !STEUER.has(f.id)) zeichne();
        } }), h('span', { text: o.label }));
      })));
  }
  const inp = f.typ === 'lang'
    ? h('textarea', { class: 'eingabe', id, value: wert || '', placeholder: f.platzhalter || null, oninput: (e) => setze(e.target.value) })
    : h('input', { class: 'eingabe', id, type: f.typ === 'zahl' ? 'number' : 'text', inputmode: f.typ === 'zahl' ? 'decimal' : null, min: f.min, max: f.max,
      value: wert != null ? wert : '', autocomplete: 'off', placeholder: f.platzhalter || null,
      oninput: (e) => setze(f.typ === 'zahl' ? (e.target.value === '' ? null : +e.target.value) : e.target.value) });
  return h('div', { class: 'feld' }, h('label', { for: id, class: ohneLabel ? 'versteckt' : null, text: titel }), hilfe, f.einheit ? h('div', { class: 'mit-einheit' }, inp, h('span', { text: f.einheit })) : inp);
}
// Fragen nur für Frauen brauchen das Geschlecht. Kommt der Zugang über die Code-Leiste, kennt die App es nicht (es liegt bewusst nicht im Code-Briefkasten):
// dann fragt der Check einmal selbst. Die Antwort bleibt auf dem Handy und geht mit dem Check an Devin, der Plan ändert sich dadurch nicht (19.11.2026).
const GESCHLECHT_FRAGEN = ANALYSE.screening.some((f) => f.nur_wenn && f.nur_wenn.geschlecht);
const geschlechtFragen = () => GESCHLECHT_FRAGEN && !(aktivesKonto() || {}).g;   // Devin hat es nicht mitgeschickt (Code-Leiste): die App fragt
const geschlechtFehlt = () => geschlechtFragen() && !/^(weiblich|maennlich|divers)$/.test(EN.a.geschlecht || '');
function geschlechtFrage() {
  return h('div', { class: 'frage geschlecht-frage', role: 'group', 'aria-labelledby': 'scr-geschlecht' }, h('span', { id: 'scr-geschlecht', text: 'Ein paar Fragen sind nur für Frauen. Du bist …' }),
    h('div', { class: 'janein' }, [['weiblich', 'Frau'], ['maennlich', 'Mann'], ['divers', 'Divers']].map(([w, t], i) => h('label', null,
      h('input', { type: 'radio', name: 'scr_geschlecht', id: 'scr_geschlecht_' + i, checked: EN.a.geschlecht === w, onchange: () => { EN.a.geschlecht = w; entwurfSichern(); zeichne(); } }),
      h('span', { class: 'nein', text: t })))));
}
function anGesundheit() {
  const OPT = [[true, 'Ja', 'ja'], [false, 'Nein', 'nein'], ['weiss_nicht', 'Weiß nicht', 'ja']];
  return [h('section', { class: 'block' }, h('h2', { text: 'Gesundheits-Check' }),
    h('p', { class: 'leise klein', text: 'Ehrlich antworten, das schützt dich. „Weiß nicht“ ist okay, dann klärt Devin das mit dir. Bei manchen Antworten brauchst du vor dem Training eine ärztliche Freigabe.' }),
    geschlechtFragen() ? geschlechtFrage() : null,
    ANALYSE.screening.filter((f) => frageAktiv(f)).map((f) => h('div', { class: 'frage' }, h('span', { text: f.frage }),
      h('div', { class: 'janein' }, OPT.map(([w, t, c], i) => h('label', null,
        h('input', { type: 'radio', name: 'scr_' + f.id, id: 'scr_' + f.id + '_' + i, checked: EN.s[f.id] === w, onchange: () => { EN.s[f.id] = w; entwurfSichern(); if (STEUER_S.has(f.id)) zeichne(); } }),
        h('span', { class: c, text: t }))))))),
    ANALYSE.zielgruppen.length ? h('section', { class: 'block' }, h('h2', { text: 'Trifft etwas davon auf dich zu?' }),
      h('p', { class: 'leise klein', text: 'Freiwillig. Hilft Devin, deinen Plan anzupassen.' }),
      h('div', { class: 'optionen' }, ANALYSE.zielgruppen.map((z) => h('label', null, h('input', { type: 'checkbox', checked: EN.zg.includes(z.id), onchange: (e) => {
        EN.zg = EN.zg.filter((x) => x !== z.id); if (e.target.checked) EN.zg.push(z.id); entwurfSichern();
      } }), h('span', { text: z.name }))))) : null];
}
/* Einwilligung vor dem Senden (25.11.2026, App-Store-Prüfung Punkt 5): Die Analyse in der App (Analyse, 10 Fragen, Gesundheits-Check) hatte, anders als
   die Seite „Analyse für dich“, keinen Haken. Gesundheitsangaben gehen nur mit ausdrücklicher Einwilligung raus (Art. 9 Abs. 2 lit. a DSGVO, Apple 5.1.2(i)):
   Der Text nennt den Weg, die Trainer-Seite bei claude.ai und die KI (Claude von Anthropic), bevor etwas das Handy verlässt. Unter 18 zusätzlich die Eltern.
   Die Haken stehen im Entwurf (ew, el), gehen aber nicht mit in den Text an Devin: An der Analyse selbst ändert sich nichts. */
const EW_TEXT = 'Ich bin einverstanden, dass Devin meine Angaben, auch die zu meiner Gesundheit, nur für meinen Trainingsplan nutzt. Ich schicke sie selbst an Devin, zum Beispiel per WhatsApp oder Mail. Devin speichert sie in seiner Trainer-Seite bei claude.ai (Anthropic), und beim Auswerten hilft ihm eine KI (Claude von Anthropic). Die Anbieter sitzen auch in den USA, meine Daten können also dort verarbeitet werden. Widerrufen kann ich jederzeit per Mail an Devin.';
const unter18 = (e) => !!e && !!e.a && e.a.alter != null && e.a.alter !== '' && +e.a.alter < 18;
const einwilligungDa = (e) => !!e && e.ew === true && (!unter18(e) || e.el === true);
function einwilligungBlock(e, sichern) {
  const haken = (id, text, schluessel) => {
    const feld = h('input', { type: 'checkbox', checked: e[schluessel] === true, 'aria-labelledby': id, onchange: (x) => { if (x.target.checked) e[schluessel] = true; else delete e[schluessel]; sichern(); } });
    return h('div', { class: 'ueb-karte einwilligung' }, h('label', { class: 'haken' }, feld, h('span')), h('p', { class: 'klein', id, text, onclick: () => feld.click() }));
  };
  return h('div', { class: 'stapel' }, h('b', { text: 'Einwilligung' }), haken('ew-text', EW_TEXT, 'ew'), unter18(e) ? haken('ew-eltern', 'Meine Eltern sind einverstanden.', 'el') : null,
    KONTAKT.rechtliches ? h('p', { class: 'leise klein' }, 'Mehr dazu: ', h('a', { href: 'datenschutz/', text: 'Datenschutz' })) : null);
}
// Verschlüsseln dauert kurz (PBKDF2). Deshalb vorher, damit „Teilen“ direkt im Tipp startet (sonst blockt das iPhone).
let SENDE = { key: '', p: null, text: '' };
function sendeTextVorbereiten(ko) {
  const e = speicher.lies(entwurfKey(ko), null);
  if (!e) return;
  const key = JSON.stringify(e);
  if (SENDE.key === key) return;
  // Nur, was gerade sichtbar ist: eine Folgefrage, deren Ausgangsfrage jetzt Nein ist, geht nicht mit
  const a = {}, s = {};
  if (ko.form !== 'gesundheit') ANALYSE.abschnitte.forEach((ab) => ab.felder.forEach((f) => { if (e.a[f.id] != null && anSichtbar(f, e)) a[f.id] = e.a[f.id]; }));   // nur Check: die Analyse hat Devin schon
  ANALYSE.screening.forEach((f) => { if (e.s[f.id] !== undefined && frageAktiv(f, e)) s[f.id] = e.s[f.id]; });
  const vn = vorname(a.name || ko.n);
  SENDE = { key, text: '', p: K.verpacken(ko.code, { v: 1, k: ko.id, t: Date.now(), a, s, zg: e.zg || [] }).then((z) => {
    SENDE.text = 'Hi Devin, hier ist ' + (ko.form === 'gesundheit' ? 'mein Gesundheits-Check' : 'meine Analyse') + ' für ' + KONTAKT.marke + (vn ? ' (' + vn + ')' : '') + '.\n\nCode für ' + KONTAKT.marke + ' (nicht ändern):\nDK-Analyse:' + z + ':Ende';
    document.querySelectorAll('[data-senden]').forEach((b) => { b.disabled = false; b.textContent = b.dataset.senden; });
  }) };
}
// Grauer Knopf sagt, was fehlt (08.12.2026, knoepfe.js): Ohne Haken ist der Knopf grau, der Satz darüber nennt den Grund, ein Tipp führt zum Haken.
// Mit darf: liefert [Hinweis, Knopf]; .neu() prüft neu (nach dem Haken).
function sendenKnopf(ko, text, klasse, darf) {   // darf (25.11.2026): ohne Einwilligung geht nichts raus, stattdessen ein Hinweis auf den Haken
  const zumHaken = () => {
    const offen = document.querySelector('.einwilligung input:not(:checked)');
    if (!offen) return;
    offen.scrollIntoView({ block: 'center' }); try { offen.focus({ preventScroll: true }); } catch (x) { /* nichts */ }
    const karte = offen.closest('.einwilligung'); if (karte) KN.schuettel(karte, 'Setz hier den Haken, dann kannst du abschicken.', { fokus: false });
  };
  let frei = null;
  const knopf = h('button', { class: klasse, type: 'button', 'data-senden': text, disabled: !SENDE.text || null, text: SENDE.text ? text : 'Wird vorbereitet …', onclick: async (ev) => {
    const t = SENDE.text, knopf = ev.currentTarget;
    if (!t) return;
    if (frei && !frei.frei()) return;
    let ok = false;
    if (navigator.share) {
      try { await navigator.share({ text: t }); ok = true; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    if (!ok) { try { await navigator.clipboard.writeText(t); ok = true; toast('Kopiert. Jetzt in WhatsApp an Devin einfügen.'); } catch (e) {} }
    if (!ok) {   // weder Teilen noch Kopieren: Text zum Markieren zeigen
      const feld = h('textarea', { class: 'eingabe', rows: '4', readonly: true, value: t, 'aria-label': 'Analyse zum Kopieren' });
      knopf.after(h('p', { class: 'klein', text: 'Markier den Text, kopier ihn und schick ihn Devin:' }), feld); feld.select();
      ok = true;
    }
    kontoSetzen(ko.id, { analyse: 'geschickt' });
    setTimeout(() => { zeichne(); window.scrollTo(0, 0); }, 400);
  } });
  if (!darf) return knopf;
  frei = KN.fehlt(knopf, () => (darf() ? null : { text: 'Es fehlt noch: der Haken bei der Einwilligung.', ziel: zumHaken }));
  const teile = [frei.el, knopf];
  teile.neu = frei.neu;
  return teile;
}
// Analyse in 10 Fragen (ANALYSE.kurz, Link mit a: 2): ein Bildschirm pro Frage, die Felder kommen aus den Abschnitten.
// Danach immer der ganze Gesundheits-Check. Bleibt eine Frage leer, fragt die App einmal nach; beim zweiten Tipp geht es weiter.
const FELD = new Map(ANALYSE.abschnitte.flatMap((a) => a.felder.map((f) => [f.id, f])));
const GEMAHNT = new Set();
const leer = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
function analyseAnsicht() {
  const ko = aktivesKonto();
  if (!EN || EN.id !== ko.id) EN = entwurfLaden(ko);
  const kurz = ko.form === 'kurz' && (ANALYSE.kurz || []).length > 0, nurCheck = ko.form === 'gesundheit';   // nurCheck: Link a: 3
  const fragen = nurCheck ? [] : kurz ? ANALYSE.kurz.map((q, i) => ({ art: 'abschnitt', titel: 'Frage ' + (i + 1), q, a: { felder: q.felder.map((id) => FELD.get(id)).filter(Boolean) } }))
    : ANALYSE.abschnitte.map((a) => ({ art: 'abschnitt', titel: a.titel, a }));
  const alle = fragen.concat([{ art: 'gesundheit', titel: 'Gesundheits-Check' }, { art: 'senden', titel: 'Abschicken' }]);
  EN.schritt = Math.min(EN.schritt || 0, alle.length - 1);
  const akt = alle[EN.schritt], vn = vorname(ko.n);
  const gehZu = (i) => { EN.schritt = i; entwurfSichern(); zeichne(); window.scrollTo(0, 0); };
  const teile = [h('div', { class: 'plan-kopf' },
    h('h1', { text: EN.schritt === 0 ? 'Hi' + (vn ? ' ' + vn : '') + '!' : akt.q ? akt.titel + ' von ' + fragen.length : akt.titel }),
    EN.schritt === 0 || !akt.q ? h('p', { class: 'leise', text: EN.schritt > 0 ? 'Schritt ' + (EN.schritt + 1) + ' von ' + alle.length
      : nurCheck ? 'Danke für deine Antworten! Bevor Devin deinen Plan baut, noch ein kurzer Gesundheits-Check (etwa 2 Minuten, nur Ja oder Nein). Deine Antworten bleiben auf dem Handy, bis du sie abschickst.'
      : kurz ? 'Bevor Devin deinen Plan baut, hat er ' + fragen.length + ' Fragen an dich. Danach kommt ein kurzer Gesundheits-Check. Deine Antworten bleiben auf dem Handy, bis du sie abschickst.'
      : 'Bevor Devin deinen Plan baut, braucht er ein paar Infos von dir. Dauert etwa 10 Minuten. Deine Antworten bleiben auf dem Handy, bis du sie abschickst.' }) : null),
    h('div', { class: 'schritte', style: 'grid-template-columns:repeat(' + alle.length + ',1fr)' }, alle.map((s, i) =>
      h('button', { type: 'button', class: i <= EN.schritt ? 'an' : '', 'aria-label': 'Schritt ' + (i + 1) + ': ' + s.titel, title: s.titel, onclick: () => { if (i < EN.schritt) gehZu(i); } })))];
  if (akt.art === 'abschnitt') teile.push(h('section', { class: 'block' },
    akt.q ? [h('h2', { class: 'frage-gross', text: akt.q.frage }), akt.q.unter ? h('p', { class: 'leise', text: akt.q.unter }) : null] : EN.schritt === 0 ? h('h2', { text: akt.titel }) : null,
    h('div', { class: 'stapel' }, akt.a.felder.filter((f) => anSichtbar(f)).map((f) => anFeld(f, !!akt.q && akt.q.frage_ist === f.id)))));
  if (akt.art === 'gesundheit') teile.push(...anGesundheit());
  if (akt.art === 'senden') {
    sendeTextVorbereiten(ko);
    const ja = ANALYSE.screening.filter((f) => frageAktiv(f) && istJa(EN.s[f.id])).length;
    teile.push(h('section', { class: 'block' }, h('h2', { text: 'Fertig!' }),
      h('p', { text: 'Tipp auf „An Devin schicken“ und wähl WhatsApp. Devin baut daraus deinen Plan und schickt dir einen neuen Link.' }),
      ja ? h('p', { class: 'meldung klein', text: 'Du hast ' + ja + '× „Ja“ oder „Weiß nicht“ im Gesundheits-Check. Devin schaut sich das an. Vielleicht brauchst du vorher eine ärztliche Freigabe.' }) : null,
      EN.a.alter != null && +EN.a.alter < 18 ? h('p', { class: 'meldung klein', text: 'Du bist unter 18: Devin braucht die schriftliche Einwilligung deiner Eltern, bevor es losgeht.' }) : null,
      h('p', { class: 'leise klein', text: 'Deine Antworten gehen mit deinem Code verschlüsselt an Devin.' }),
      (() => { const sk = sendenKnopf(ko, 'An Devin schicken', 'knopf haupt', () => einwilligungDa(EN)); return [einwilligungBlock(EN, () => { entwurfSichern(); sk.neu(); KN.grundWeg(document.querySelector('.einwilligung') || document.body); }), sk]; })()));
  }
  const ges = alle.findIndex((x) => x.art === 'gesundheit');
  if (!kurz && akt.art === 'abschnitt' && EN.schritt < ges - 1 && alle.every((x) => x.art !== 'abschnitt' || !anFehler(x.a).length)) {
    teile.push(h('button', { class: 'knopf text', type: 'button', onclick: () => gehZu(ges), text: 'Rest überspringen → Gesundheits-Check' }));
  }
  const weiter = () => {
    if (akt.art === 'abschnitt') {   // Ungültig (08.12.2026): nur das erste betroffene Feld wackelt kurz, der Grund steht direkt darunter, die Eingabe bleibt
      const f = anFehler(akt.a);
      if (f.length) { const x = anErstesFeld(akt.a); if (x) KN.schuettel(x.el, x.grund, { nach: x.nach }); else toast('Bitte ausfüllen: ' + f.slice(0, 3).join(', ')); return; }
    }
    if (akt.q && !GEMAHNT.has(akt.q.id) && akt.a.felder.every((x) => leer(EN.a[x.id]))) {   // ganz leer: einmal nachhaken (Ankreuzen oder ein Satz), beim zweiten Tipp weiter
      GEMAHNT.add(akt.q.id);
      toast(akt.a.felder.some((x) => x.typ === 'auswahl' || x.typ === 'mehrfach') ? 'Tipp an, was passt. Oder tipp nochmal auf Weiter.' : 'Ein Satz reicht schon. Oder tipp nochmal auf Weiter.');
      return;
    }
    if (akt.art === 'gesundheit' && geschlechtFehlt()) { toast('Bitte oben antippen: Frau, Mann oder divers.'); return; }   // sonst fehlten Fragen nur für Frauen
    if (akt.art === 'gesundheit') { const offen = ANALYSE.screening.filter((f) => frageAktiv(f) && EN.s[f.id] === undefined).length; if (offen) { toast('Bitte jede Frage beantworten (' + offen + ' offen)'); return; } }
    gehZu(EN.schritt + 1);
  };
  teile.push(h('div', { class: 'fuss' },
    EN.schritt > 0 ? h('button', { class: 'knopf', type: 'button', onclick: () => gehZu(EN.schritt - 1), text: 'Zurück' }) : h('span'),
    akt.art !== 'senden' ? h('button', { class: 'knopf haupt', type: 'button', onclick: weiter, text: 'Weiter' + (alle[EN.schritt + 1].q ? '' : ' · ' + alle[EN.schritt + 1].titel) }) : null));
  return [h('div', { class: 'analyse stapel' }, teile)];
}
// Beispielplan (Redesign 24.11.2026): dieselben Daten für die Planvorschau auf der Startseite und die Demo. Heute ist immer ein Trainingstag,
// das zweite Training drei Tage später (vorher fest Mo und Do: dienstags sah man einen Ruhetag und einen verpassten Montag).
function beispielPlan() {
  const t = (n, m, u) => ({ n, m, u: u.map(([i, s, w, r, p, a]) => (a && a.length ? { i, s, w, r, p, a } : { i, s, w, r, p })) });
  const ersatz = (...k) => k.filter((x) => UEBUNGEN[x] && UEBUNGEN[x].a).map((i) => ({ i, w: [10, 12], r: [2, 3], p: [90, 120] }));   // Stufe 2g: Tausch im Beispiel zeigen, nur Übungen mit 3D
  const ids = Object.keys(UEBUNGEN);
  const nimm = (...k) => k.find((x) => UEBUNGEN[x]) || ids[0];
  const p = { v: 1, id: 'beispiel', n: 'Beispiel', z: 'muskelaufbau', l: 2, s: 'Ganzkörper 2×', d: isoHeute(), importiert: isoHeute(), w: ['e', 'a', 'a', 'a', 'a', 'd'], ft: [heuteIndex(), (heuteIndex() + 3) % 7].sort((x, y) => x - y),
    t: [t('Ganzkörper A', 50, [[nimm('beinpresse'), 3, [10, 12], [2, 3], [90, 120], ersatz('hackenschmidt_kniebeuge', 'beinstrecker')], [nimm('latzug_breit'), 3, [10, 12], [2, 3], [90, 120], ersatz('latzug_eng_neutral')], [nimm('brustpresse_maschine'), 3, [10, 12], [2, 3], [90, 120]], [nimm('kabelrudern_sitzend'), 3, [10, 12], [2, 3], [90, 120]], [nimm('butterfly_maschine'), 2, [12, 15], [2, 3], [60, 90]], [nimm('trizepsdruecken_kabel'), 2, [12, 15], [2, 3], [60, 90]], [nimm('bauchmaschine_crunch'), 2, [12, 15], [2, 3], [60, 90]]]),
      t('Ganzkörper B', 45, [[nimm('kh_rumaenisches_kreuzheben'), 3, [8, 12], [2, 3], [90, 120]], [nimm('kurzhantel_schulterdruecken_sitzend'), 3, [8, 12], [2, 3], [90, 120]], [nimm('split_squat'), 2, [8, 12], [2, 3], [90, 120]], [nimm('kurzhantel_seitheben'), 2, [12, 15], [2, 3], [60, 90]]])],
    // Status „Deine Ernährung“ (23.11.2026): erfundene Nährwerte im Format von Feld e (kompakt.js), Mann mit 80 kg, Muskelaufbau
    e: { v: 1, kc: 2900, er: 2640, ar: 'p', jk: 33, ew: [128, 176], ek: [1.6, 2.2], eb: 80, ft: 95, fm: 64, kh: 360, tr: 1410, kg: 80,
      sc: [['wasser', 'Trink zu jeder Mahlzeit ein großes Glas Wasser.'], ['eiweiss', 'Plane zu jeder Mahlzeit eine Eiweißquelle ein, zum Beispiel Quark, Eier, Fleisch oder Linsen.']], hd: { e: 1, g: 1, k: 1, f: 1, m: 4 } },
    pr: 'Schaffst du in allen Sätzen die obere Wiederholungszahl mit 2 Wiederholungen Reserve, nimm beim nächsten Mal etwas mehr Gewicht.', h: ['Beispiel mit erfundenen Daten.'], ab: [] };
  return p;
}
// Demo (27.11.2026, Devin: „Eine neue Demo startet mit einer frischen Einheit“): Reste einer früheren Demo weg (offenes Probetraining, Haken, Tausch)
function demoFrisch() {
  probeFensterZu();   // Handy-Test 13.12.2026: auch das offene Fenster dazu, sonst bliebe es ohne Training über der Seite
  if (LAUF && LAUF.plan === 'beispiel') { LAUF = null; laufSichern(); }
  try { Object.keys(localStorage).filter((k) => k.indexOf('dk_erledigt_beispiel_') === 0 || k === 'dk_tausch_beispiel').forEach((k) => localStorage.removeItem(k)); } catch (e) { /* ohne Speicher nichts zu tun */ }
}
function beispiel() {
  const neu = speicher.lies('dk_aktiv', null) !== 'beispiel';
  if (neu && BasicPlan.offen()) { toast('Dein Training läuft noch. Mach weiter oder beende es zuerst.'); const o = document.querySelector('.bp-offen'); if (o) o.scrollIntoView({ block: 'center' }); return false; }   // sonst wäre das minimierte Training weg (25.12.2026)
  const vorher = speicher.lies('dk_plaene', {}).beispiel;
  if (speicher.lies('dk_aktiv', null) !== 'beispiel' || !vorher || vorher.d !== isoHeute()) demoFrisch();   // schon in der Demo von heute (z. B. Übung aus der Demo heraus): nichts verwerfen
  const p = beispielPlan();
  const plaene = speicher.lies('dk_plaene', {}); plaene[p.id] = p; speicher.schreib('dk_plaene', plaene); speicher.schreib('dk_aktiv', p.id);
  if (neu && !(history.state && history.state.demo)) history.pushState({ demo: 1 }, '');
  probeMerken();   // Startseite klarer (13.12.2026): das Probetraining gilt für diesen Besuch
  S.tagWahl = null; zeichne(); window.scrollTo(0, 0);   // B19 oben anfangen: Dort steht „Nur zum Ansehen“ (der Link sitzt mitten auf der Startseite)
}
/* Probetraining nur für diesen Besuch (Startseite klarer, 13.12.2026, Devin: „Probetraining nicht festhalten“). Vorher blieb dk_aktiv = 'beispiel' stehen: Wer die Seite
   schloss und später wieder öffnete, landete wieder im Probetraining wie in einem echten Plan. Jetzt merkt sich sessionStorage den Besuch (bleibt beim Neuladen, beim Weg
   über die Analyse im selben Tab und beim Update-Neuladen; ein neuer Tab, eine geschlossene App vom Home-Bildschirm oder 30 Minuten weg = neuer Besuch). Beim neuen
   Besuch verschwindet das Probetraining still (wie „Probetraining beenden“), Besucher landen auf der Startseite, Kunden in ihrem eigenen Plan. Echte Pläne bleiben unberührt. */
const PROBE_BESUCH = 'dk_probe_besuch', PROBE_PAUSE = 30 * 60000;
function probeMerken() { try { sessionStorage.setItem(PROBE_BESUCH, String(Date.now())); } catch (e) { /* ohne Speicher: der nächste Besuch beginnt auf der Startseite */ } }
function probeBesuchPruefen() {
  const plaene = speicher.lies('dk_plaene', {});
  if (!plaene.beispiel && speicher.lies('dk_aktiv', null) !== 'beispiel') return;
  let t = 0; try { t = +sessionStorage.getItem(PROBE_BESUCH) || 0; } catch (e) { /* nichts */ }
  if (t && Date.now() - t < PROBE_PAUSE) return;   // derselbe Besuch: Neuladen, Übung öffnen und zurück
  delete plaene.beispiel; speicher.schreib('dk_plaene', plaene);
  if (speicher.lies('dk_aktiv', null) === 'beispiel') speicher.schreib('dk_aktiv', null);
  demoFrisch();   // offenes Probetraining, Haken und Tausch weg
  try { sessionStorage.removeItem(PROBE_BESUCH); } catch (e) { /* nichts */ }
}
const probeVerlassen = () => { if (S.plan && S.plan.id === 'beispiel') probeMerken(); };   // Zeit des Verlassens: zählt für die 30 Minuten
window.addEventListener('pagehide', probeVerlassen);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') probeVerlassen(); });
// Zurück nach langer Pause OHNE Neuladen (iPhone: App vom Home-Bildschirm oder Safari-Tab kommt aus dem Speicher zurück): auch dann gilt die halbe Stunde.
// Nicht mitten im Training, im Gym oder im PR-Raum: Das räumt der nächste Start auf.
function probeZurueck() {
  if (!S.plan || S.plan.id !== 'beispiel' || TM.el || GYM || PR) return;
  let t = 0; try { t = +sessionStorage.getItem(PROBE_BESUCH) || 0; } catch (e) { /* nichts */ }
  if (!t || Date.now() - t < PROBE_PAUSE) return;   // ohne Merker (Speicher gesperrt) nichts beenden, das macht der nächste Start
  if (BLATT) schliesseBlatt(true);
  probeBesuchPruefen();
  S.tagWahl = null; S.ansicht = 'heute'; zeichne(); window.scrollTo(0, 0);
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') probeZurueck(); });
// App über Nacht offen (25.12.2026): Beim Zurückkommen am neuen Tag stimmen Datum, Training und Essen wieder. Nicht mitten in Training, Gym oder einem offenen Blatt.
let TAG_GEZEIGT = isoHeute();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || TAG_GEZEIGT === isoHeute() || !S.plan || TM.el || GYM || PR || BLATT) return;
  const a = document.activeElement; if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return;
  TAG_GEZEIGT = isoHeute(); S.tagWahl = null; zeichne();
});
window.addEventListener('pageshow', (e) => { if (e.persisted) probeZurueck(); });

/* ---------- Geführter Einstieg (30.11.2026, Devin: „… vor dem Training wissen, was heute dran ist, während des Trainings verstehen, wie die Übungen gehen,
   und danach sehen, ob sie ihrem Ziel näherkommen“) ----------
   Verbindet, was es schon gab (Start-Wahl, Übungsblatt mit 3D, Verlauf, Statistik, Frage an Devin), und ergänzt drei Dinge:
   1. Letzter Satz direkt an der Übung („Letztes Mal: 40 kg × 10“), ohne Verlauf „Erster Eintrag“. Quelle ist der Verlauf auf diesem Handy, im Beispiel die erfundenen Trainings der Statistik.
   2. „Übung ansehen“ im laufenden Training: 3D-Figur, ein kurzer Hinweis, ein typischer Fehler, „Zurück zum Satz“. Das Training darunter bleibt, wie es ist (Satz, Übung, getippte Werte).
   3. „Dein Ziel“: die Frage „Woran erkennst du, dass du dein Ziel erreicht hast?“, bei einem messbaren Ziel Startwert, letzter Wert und erstes Etappenziel.
      Gespeichert nur auf diesem Handy (dk_ziel_<Plan>). Der Trainingsplan rechnet damit nicht: Den macht weiter Devin mit seinen Regeln.
      Nur Leistung (Wiederholungen, Sekunden, Minuten, kg, Trainings pro Woche). Körpergewicht und Körperziele gehören ins Gespräch mit Devin, Maximalversuche gibt es nicht.
      Beispielmodus: feste, erfundene Werte (10 Liegestütze am Stück, erstes Etappenziel 15), nichts wird gespeichert. */
let BSP_VERLAUF = null;
function verlaufFuer(planId) {
  if (planId !== 'beispiel') return verlaufListe();
  const tag = isoHeute();
  if (!BSP_VERLAUF || BSP_VERLAUF.tag !== tag) BSP_VERLAUF = { tag, liste: beispielTrainings().sort((a, b) => b.s - a.s).map((t) => ({ s: t.s, u: t.u.map((x) => ({ n: x[0], z: x[2] })) })) };
  return BSP_VERLAUF.liste;
}
function letzterSatzVon(name, planId) {
  for (const r of verlaufFuer(planId)) { const alt = (r.u || []).find((x) => x.n === name); if (alt && alt.z && alt.z.length) return alt.z[alt.z.length - 1]; }
  return null;
}
function letztZeile(u, p) {
  if (!u.saetze) return null;
  const s = letzterSatzVon(anzeigeName(u), p.id);
  if (!s) return h('div', { class: 'ueb-letzt neu', text: 'Erster Eintrag' });
  return h('div', { class: 'ueb-letzt' }, 'Letztes Mal: ', h('b', { text: (s[0] != null ? String(s[0]).replace('.', ',') + ' kg' : '–') + ' × ' + (s[1] != null ? s[1] + (istSek(u) ? ' s' : '') : '–') }));
}
function uebungAnsehen() {
  if (!LAUF || LAUF.phase === 'fertig') return;
  const lu = aktUe(), d = UEBUNGEN[lu.id];
  if (!d) return;
  const b = buehne({ lade3d, fotoGross });
  const kurz = (titel, text) => (text ? h('p', { class: 'ua-kurz' }, h('b', { text: titel + ' ' }), text) : null);
  const abschnitt = (titel, liste) => (liste && liste.length > 1 ? h('div', { class: 'blatt-abschnitt' }, h('b', { text: titel }), h('ul', null, liste.map((x) => h('li', { text: x })))) : null);
  oeffneBlatt(lu.name, 'Übung ' + (LAUF.ue + 1) + ' von ' + LAUF.uebungen.length + ' · Satz ' + Math.min(LAUF.satz + 1, lu.saetze) + ' von ' + lu.saetze, [
    b.el,
    h('div', { class: 'ua-hinweise' }, kurz('So geht’s:', (d.t || [])[0]), kurz('Typischer Fehler:', (d.f || [])[0])),
    abschnitt('So geht’s', d.t), abschnitt('Typische Fehler', d.f),
    d.v && d.v.length ? h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Vorsicht' }), h('p', { text: d.v.join(' ') })) : null,
    // steht als Letztes und klebt unten im Blatt: immer sichtbar, auch auf kleinen Handys (320 × 568), ohne im Blatt zu scrollen
    h('button', { class: 'knopf haupt ua-zurueck', type: 'button', onclick: () => schliesseBlatt(), text: 'Zurück zum Satz' })
  ], () => b.weg());
  b.zeige(d);
}

const ZIEL_FRAGE = 'Woran erkennst du, dass du dein Ziel erreicht hast?';
const ZIEL_EINHEITEN = [['wdh', 'Wiederholungen', 'Wdh'], ['sek', 'Sekunden', 's'], ['min', 'Minuten', 'min'], ['kg', 'Kilogramm', 'kg'], ['mal', 'Trainings pro Woche', '× pro Woche']];
const zielKey = (p) => 'dk_ziel_' + p.id;
const zielTag = (vorTagen) => { const t = new Date(); t.setDate(t.getDate() - vorTagen); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
const zielZahlOk = (v) => typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100000;
function zielSauber(z) {
  if (!z || typeof z !== 'object' || Array.isArray(z) || typeof z.t !== 'string' || !z.t.trim()) return null;
  const e = ZIEL_EINHEITEN.some((x) => x[0] === z.e) ? z.e : '';
  return { t: ohneSteuerzeichen(z.t).trim().slice(0, 120), e, s: e && zielZahlOk(z.s) ? z.s : null, z: e && zielZahlOk(z.z) ? z.z : null,
    w: e && Array.isArray(z.w) ? z.w.filter((x) => Array.isArray(x) && /^\d{4}-\d{2}-\d{2}$/.test(x[0]) && zielZahlOk(x[1])).slice(-60) : [] };
}
function zielLies(p) {
  if (!p) return null;
  if (p.id === 'beispiel') return { t: 'Liegestütze am Stück', e: 'wdh', s: 10, z: 15, w: [[zielTag(28), 10], [zielTag(7), 12]] };
  return zielSauber(speicher.lies(zielKey(p), null));
}
const zielWert = (z, v) => String(Math.round(v * 10) / 10).replace('.', ',') + ' ' + (ZIEL_EINHEITEN.find((x) => x[0] === z.e) || ['', '', ''])[2];
const zielLetzter = (z) => (z.w.length ? z.w[z.w.length - 1][1] : z.s);
const zielGeschafft = (z) => z.s != null && z.z != null && z.z !== z.s && (z.z > z.s ? zielLetzter(z) >= z.z : zielLetzter(z) <= z.z);
function zielKarte(p) {
  if (!p) return null;
  const z = zielLies(p), bsp = p.id === 'beispiel';
  const auf = (modus) => () => zielBlatt(p, modus);
  const kopfZeile = (knopf) => h('div', { class: 'woche-kopf' }, h('h2', { text: 'Dein Ziel' }), knopf || null);
  const zeilen = Array.isArray(p.zl) && p.zl.length ? h('ul', { class: 'ziel-zeilen' }, p.zl.slice(0, 2).map((t) => h('li', { text: t }))) : null;   // A-Lizenz B45/B47b: Verhaltens- und Übungsziel aus dem Plan
  if (!z) return h('section', { class: 'block ziel-karte' }, kopfZeile(), zeilen,
    h('p', { class: 'ziel-frage', text: ZIEL_FRAGE }),
    h('p', { class: 'leise klein', text: 'Schreib es in einem Satz auf. Kannst du es messen, siehst du hier deinen Startwert und dein erstes Etappenziel.' }),
    h('div', { class: 'aktionen' }, h('button', { class: 'knopf', type: 'button', 'aria-haspopup': 'dialog', onclick: auf('ziel'), text: 'Ziel eintragen' })));
  const teile = [kopfZeile(bsp ? null : h('button', { class: 'knopf text klein', type: 'button', 'aria-haspopup': 'dialog', onclick: auf('ziel'), text: 'Ändern' })), zeilen, h('p', { class: 'ziel-text', text: z.t })];
  if (!z.e) teile.push(h('p', { class: 'leise klein', text: 'Dieses Ziel hat keine Zahl. Sprich mit Devin darüber, woran ihr den Fortschritt festmacht.' }));
  else if (z.s == null) teile.push(h('p', { class: 'leise klein', text: 'Noch kein Startwert. Trag ein, wo du heute stehst.' }),
    h('div', { class: 'aktionen' }, h('button', { class: 'knopf', type: 'button', 'aria-haspopup': 'dialog', onclick: auf('start'), text: 'Startwert eintragen' })));
  else {
    const letzter = zielLetzter(z), fertig = zielGeschafft(z);
    const anteil = z.z != null && z.z !== z.s ? Math.max(0, Math.min(1, (letzter - z.s) / (z.z - z.s))) : 0;
    teile.push(h('div', { class: 'fs-mini ziel-werte' },
      h('div', { class: 'fs-kachel' }, h('small', { text: 'Startwert' }), h('b', { text: zielWert(z, z.s) })),
      h('div', { class: 'fs-kachel' }, h('small', { text: 'Zuletzt' }), h('b', { text: zielWert(z, letzter) })),
      h('div', { class: 'fs-kachel' }, h('small', { text: 'Etappenziel' }), h('b', { text: z.z != null ? zielWert(z, z.z) : 'offen' }))));
    if (z.z != null) teile.push(h('div', { class: 'fortschritt' + (fertig ? ' voll' : ''), role: 'img', 'aria-label': 'Vom Startwert zum Etappenziel: ' + Math.round(anteil * 100) + ' Prozent' },
      h('div', { class: 'fortschritt-balken' }, h('i', { style: 'width:' + Math.round(anteil * 100) + '%' }))));
    if (fertig) teile.push(h('p', { class: 'ziel-geschafft', text: 'Etappenziel geschafft. Leg das nächste fest.' }));
    if (bsp) teile.push(h('p', { class: 'leise klein', text: 'Beispielwerte. Mit deinem eigenen Plan trägst du hier dein Ziel ein.' }));
    else teile.push(h('div', { class: 'aktionen' },
      h('button', { class: 'knopf', type: 'button', 'aria-haspopup': 'dialog', onclick: auf('wert'), text: 'Neuen Wert eintragen' }),
      z.z == null || fertig ? h('button', { class: 'knopf', type: 'button', 'aria-haspopup': 'dialog', onclick: auf('etappe'), text: fertig ? 'Nächstes Etappenziel' : 'Etappenziel eintragen' }) : null),
      h('p', { class: 'leise klein', text: 'Zähl nur saubere Wiederholungen, kein Maximalversuch. Gewicht und Körperziele besprichst du mit Devin.' }));
  }
  return h('section', { class: 'block ziel-karte' }, teile);
}
// Blatt zum Eintragen. modus: 'ziel' (Satz, Einheit, Startwert, Etappenziel), 'start', 'etappe', 'wert' (je eine Zahl)
function zielBlatt(p, modus) {
  if (!p || p.id === 'beispiel') return;
  const alt = zielLies(p) || { t: '', e: 'wdh', s: null, z: null, w: [] };
  const zahlFeld = (id, label, wert, hilfe) => {
    const f = h('input', { class: 'eingabe', id, inputmode: 'decimal', autocomplete: 'off', maxlength: '7', placeholder: '–', value: wert != null ? String(wert).replace('.', ',') : '' });
    return { f, el: h('div', { class: 'feld' }, h('label', { for: id, text: label }), f, hilfe ? h('span', { class: 'hilfe', text: hilfe }) : null) };
  };
  const lies = (f) => { const t = f.value.trim().replace(',', '.'); if (!t) return null; const v = +t; return zielZahlOk(v) ? v : NaN; };
  const meldung = h('p', { class: 'meldung klein stopp', role: 'alert', style: 'display:none' });
  const fehler = (text) => { meldung.textContent = text; meldung.style.display = ''; return false; };
  // Speichern → Ladekreis → Häkchen (08.12.2026): Der Haken kommt nur, wenn das Handy wirklich gespeichert hat. Geht es nicht, bleibt das Blatt mit allen Eingaben offen.
  const sichern = (neu, k) => KN.speichern(k, () => speicher.schreib(zielKey(p), zielSauber(neu)), { gut: 'Gespeichert',
    danach: () => { if (k.isConnected) schliesseBlatt(); zeichne(); toast('Gespeichert, nur auf diesem Handy.'); },
    fehler: () => fehler('Das Speichern hat nicht geklappt: Der Speicher auf diesem Handy ist voll oder gesperrt. Deine Eingabe steht noch da. Tipp nochmal auf „Speichern“.') });
  const knopf = (tun) => h('button', { class: 'knopf haupt', type: 'button', onclick: (e) => { meldung.style.display = 'none'; tun(e.currentTarget); }, text: 'Speichern' });
  // Ungültig (08.12.2026): nur das betroffene Feld wackelt kurz, der Grund steht direkt darunter, die Eingabe bleibt stehen (Regel: Zahl von 0 bis 100000)
  const keineZahl = (f, bsp, leerOk) => KN.schuettel(f, (f.value.trim() ? 'Das ist keine Zahl von 0 bis 100000. ' : '') + 'Trag eine Zahl ein, zum Beispiel ' + bsp + '.' + (leerOk ? ' Oder lass das Feld leer.' : ''));
  if (modus !== 'ziel') {
    const titel = { start: 'Startwert', etappe: 'Etappenziel', wert: 'Neuer Wert' }[modus], einheit = (ZIEL_EINHEITEN.find((x) => x[0] === alt.e) || ['', 'Zahl'])[1];
    const feld = zahlFeld('ziel-zahl', { start: 'Wo stehst du heute?', etappe: 'Was willst du als Nächstes schaffen?', wert: 'Was hast du geschafft?' }[modus] + ' (' + einheit + ')',
      modus === 'etappe' ? alt.z : null, modus === 'etappe' ? 'Ein kleiner Schritt. Devin hilft dir, ihn passend zu wählen.' : null);
    oeffneBlatt(titel, alt.t, [feld.el, meldung, knopf((k) => {
      const v = lies(feld.f);
      if (v == null || isNaN(v)) return keineZahl(feld.f, '12');
      if (modus === 'start') sichern(Object.assign({}, alt, { s: v }), k);
      else if (modus === 'etappe') sichern(Object.assign({}, alt, { z: v }), k);
      else sichern(Object.assign({}, alt, { w: alt.w.filter((x) => x[0] !== isoHeute()).concat([[isoHeute(), v]]) }), k);
    })]);
    setTimeout(() => { try { feld.f.focus(); } catch (x) { /* nichts */ } }, 350);
    return;
  }
  const text = h('input', { class: 'eingabe', id: 'ziel-text', type: 'text', maxlength: '120', autocomplete: 'off', placeholder: 'Zum Beispiel: 15 saubere Liegestütze am Stück', value: alt.t });
  const wahl = h('div', { class: 'optionen', role: 'radiogroup', 'aria-label': 'Wie misst du es?' },
    ZIEL_EINHEITEN.map(([k, n]) => h('label', null, h('input', { type: 'radio', name: 'ziel-e', value: k, checked: k === alt.e }), h('span', { text: n }))),
    h('label', null, h('input', { type: 'radio', name: 'ziel-e', value: '', checked: !alt.e }), h('span', { text: 'Keine Zahl' })));
  const start = zahlFeld('ziel-start', 'Startwert: Wo stehst du heute?', alt.s, 'Darf leer bleiben. Du kannst ihn später eintragen.');
  const etappe = zahlFeld('ziel-etappe', 'Erstes Etappenziel', alt.z, 'Ein kleiner Schritt auf dem Weg. Darf leer bleiben.');
  oeffneBlatt('Dein Ziel', 'Nur auf diesem Handy gespeichert', [
    h('div', { class: 'feld' }, h('label', { for: 'ziel-text', text: ZIEL_FRAGE }), text),
    h('div', { class: 'feld' }, h('span', { class: 'lbl', text: 'Wie misst du es?' }), wahl),
    start.el, etappe.el,
    h('p', { class: 'leise klein', text: 'Zähl nur saubere Wiederholungen, kein Maximalversuch. Gewicht und Körperziele besprichst du mit Devin.' }),
    meldung,
    knopf((k) => {
      const t = text.value.trim(), gew = wahl.querySelector('input:checked'), e = gew ? gew.value : '', s = lies(start.f), z = lies(etappe.f);
      if (!t) return KN.schuettel(text, 'Schreib dein Ziel in einem Satz auf.');
      if (e && isNaN(s)) return keineZahl(start.f, '10', true);
      if (e && isNaN(z)) return keineZahl(etappe.f, '15', true);
      sichern({ t, e, s: e ? s : null, z: e ? z : null, w: e === alt.e ? alt.w : [] }, k);
    })
  ]);
}
// Kurzer Check-in über den vorhandenen Weg „Frage an Devin“ (kein neuer Versand, nichts wird in der App mitgezählt)
function checkinKarte(p) {
  if (!p || !(KONTAKT.mail || KONTAKT.eingang)) return null;
  return h('section', { class: 'block checkin-karte' }, h('h2', { text: 'Kurzer Check-in' }),
    h('p', { class: 'klein', text: 'War im Training etwas unklar? Schreib es Devin in einem Satz. Er schreibt dir zurück, ob und warum ihr den Plan anpasst.' }),
    p.id === 'beispiel' ? h('p', { class: 'leise klein', text: 'Bei Beispieldaten wird nichts gesendet.' })
      : h('div', { class: 'aktionen' }, h('button', { class: 'knopf', type: 'button', 'aria-haspopup': 'dialog', onclick: () => frageBlatt('Check-in nach dem Training. Unklar war: '), text: 'Check-in schreiben' })));
}

/* ---------- Kopf jeder Ansicht ---------- */
// Feinschliff (10.11.2026): Gruß nach Tageszeit; die kleine Zeile (Datum oder Plan) steht über der Überschrift; Plan und Rang haben einen eigenen Titel
function gruss(n) {
  const std = new Date().getHours();
  const g = std >= 5 && std < 11 ? 'Guten Morgen' : std >= 18 ? 'Guten Abend' : 'Hi';
  if (!n) return g === 'Hi' ? 'Dein Training' : g;
  return g === 'Hi' ? 'Hi ' + n : g + ', ' + n;
}
function kopf(unter, titel) {
  const n = S.plan.id === 'beispiel' ? '' : vorname(S.plan.n);   // Probetraining: kein „Hi Beispiel“
  // Ein Plan ohne Konto kam über einen alten Link ohne Code: Den kann jeder bauen, also sagt die App das auch
  const ohneCode = S.plan.id !== 'beispiel' && !konten()[S.plan.id];
  return h('div', { class: 'plan-kopf gruss' }, unter ? h('p', { class: 'leise klein', text: unter }) : null, h('h1', { text: titel || gruss(n) }),
    ohneCode ? h('p', { class: 'meldung klein', text: 'Dieser Plan kam über einen Link ohne Code. Frag Devin, ob er wirklich von ihm ist.' }) : null);
}

const charakterLink = () => h('a', { class: 'knopf charakter-knopf', href: 'charakter/kunde.html', text: 'Mein Charakter' });
/* ---------- Heute: Wochenleiste, Training des Tages, Übungen abhaken ---------- */
let OHNE_3D = false;   // Der PR-Raum hat nicht geladen: Die Rang-Seite zeigt dann das Formular
function ansichtStatus() {
  // Figur überall (23.11.2026): eigen = die eigene Figur des Kunden (was er auf „Mein Charakter“ eingestellt hat, sonst Devins Charakter), jetzt und waehlen aus figurwahl.js
  const ei = Figurwahl.eigene(figurZiel());
  return [figurHinweis(), Schutz.waechterKarte({ h, plan: S.plan, jung: !!(S.plan && S.plan.e && S.plan.e.ju) }), ...Status.ansicht({ h, ohneZahlen: Schutz.zahlenAus(S.plan), plan: Schutz.planFuerZahlen(S.plan), eigen: ei.c, eigenNotiz: ei.notiz, jetzt: figurJetzt(), waehlen: figurWaehlen, lies: speicher.lies, schreib: speicher.schreib, toast, neu: zeichne, frage: S.plan && S.plan.id !== 'beispiel' ? frageBlatt : null,
    geh, vorladen: () => import('./charakter/gym.js').then((m) => m.vorladen()).catch(() => {}) })];
}
// Essen (26.11.2026): neu zeichnen ohne nach oben zu springen (Haken, Glas, Eintrag), nur der Tageswechsel bleibt oben
function ansichtEssen() {
  const neu = () => { const y = window.scrollY; zeichne(); window.scrollTo(0, y); };
  // A-Lizenz (B43): Warnwort Essstörung in einer Nachricht → ohne Kalorien- und Gewichtszahlen, mit Hilfetelefon
  const teile = [].concat(Essen.ansicht({ h, geschuetzt: Schutz.zahlenAus(S.plan), plan: Schutz.planFuerZahlen(S.plan), lies: speicher.lies, schreib: speicher.schreib, toast, neu, blatt: oeffneBlatt, blattZu: () => schliesseBlatt(), frage: S.plan && S.plan.id !== 'beispiel' ? frageBlatt : null }));
  teile.splice(1, 0, Schutz.waechterKarte({ h, plan: S.plan, jung: !!(S.plan && S.plan.e && S.plan.e.ju) }));   // unter der Überschrift
  return teile;
}
// Gesundheits-Scan (26.11.2026, Devins Fragekarte): Training, Essen und Trinken aus vorhandenen Daten, Schlaf und Befinden aus dem Wochen-Check. Beschwerden gehen über „Frage an Devin“.
function gesundOpt() {
  const neu = () => { const y = window.scrollY; zeichne(); window.scrollTo(0, y); };
  return { h, plan: S.plan, lies: speicher.lies, schreib: speicher.schreib, toast, neu, geh, blatt: oeffneBlatt, blattZu: () => schliesseBlatt(), frage: (start) => frageBlatt(start), training: gesundTraining(S.plan) };
}
function ansichtGesund() { return Gesund.ansicht(gesundOpt()); }
// Trainingstage der letzten 7 Tage: gespeicherte Trainings (Statistik) und ganz abgehakte Tage dieser Woche, dazu der höchste Schmerz nach einem Training (nur Pläne mit Beschwerden fragen danach)
function gesundTraining(p) {
  if (!p || !Array.isArray(p.t)) return null;
  const d = new Date(), ab = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 6).getTime(), tage = new Set(), hi = heuteIndex();
  let liste = [];
  try { liste = Statistik.trainings(); } catch (e) { liste = []; }
  for (const r of liste) if (r && r.s >= ab) tage.add(new Date(r.s).toDateString());
  wocheErledigt(p, hi).forEach((ok, i) => { if (ok) tage.add(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (hi - i)).toDateString()); });
  let schmerz = null;
  for (const r of verlaufListe()) if (r && r.s >= ab && schmerzOk(r.sz) && (schmerz === null || r.sz > schmerz)) schmerz = r.sz;
  return { geschafft: tage.size, geplant: planTage(p), jemals: liste.length > 0 || tage.size > 0, schmerz };
}
function ansichtRang() { return Rang.ansicht({ h, kopf: () => kopf('', 'Dein Rang'), lade3d, UEBUNGEN, plan: S.plan, wochenZiel: S.plan && Array.isArray(S.plan.t) ? planTage(S.plan) : null,   // Reparatur 09.12.2026 (Nr. 12): Wochenziel wie auf „Heute“
  toast, datum: datumHeute, neu: zeichne, prRaum: () => prRaumOeffnen(null), ohne3d: () => OHNE_3D,
  lauf: () => LaufAnsicht.rangBlock({ h, oeffnen: S.plan && S.plan.id !== 'beispiel' ? laufEinschicken : null }) }); }
// Lauf einschicken (04.12.2026, Devins Fragekarte): nie im Beispiel. Unter 18 oder Alter unbekannt: Hinweis bei mehr als 10 % mehr Lauf-km als letzte Woche
function laufEinschicken() {
  if (!S.plan || S.plan.id === 'beispiel') return;
  LaufAnsicht.blatt({ h, oeffneBlatt, schliesseBlatt, toast, jung: Essen.istJung(S.plan.e), frage: (t) => frageBlatt(t), aufstieg: (a) => Rang.aufstiegZeigen(h, a, lade3d), neu: zeichne });
}
// Coach DK im Raum (31.12.2026): Karte auf „Heute“, Menü und Flamme oben in der Leiste
function raumOpt(p) {
  return { h, plan: p, name: vorname(p.n || (S.konto && S.konto.id === p.id ? S.konto.n : '')), lies: speicher.lies, schreib: speicher.schreib, blatt: oeffneBlatt, blattZu: () => schliesseBlatt(),
    trainingstag: (wt) => tagFuer(p, wt) >= 0, erledigt: (d) => tagAbgehakt(p, d),
    coach3d,
    neu: () => { if (S.ansicht === 'essen') zeichne(); },   // im Menü getrunken: die Seite „Essen“ zeigt es sofort und schreibt nichts Altes zurück
    zumTraining: () => { const andererTag = S.tagWahl != null; S.tagWahl = null; if (S.ansicht !== 'heute') geh('heute'); else if (andererTag) zeichne(); const z = document.querySelector('.sk-buehne, #ansicht .block.heute'); if (z) z.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } };
}
function ansichtHeute() {
  let p = S.plan;
  const heute = heuteIndex();
  if (p.id === 'beispiel' && p.d !== isoHeute()) { beispiel(); return []; }   // Beispiel von einem anderen Tag: frisch, damit heute ein Trainingstag ist (beispiel() zeichnet neu)
  const istBeispiel = p.id === 'beispiel';
  const datum = new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
  const oben = startBereich(p, heute, datum);   // S3: START, WEITER oder „geschafft“. Beispiel, Ruhetag, anderer Tag und fehlende Trainingstage: null, dann bleibt alles wie bisher
  const teile = [oben || kopf(datum, istBeispiel ? 'App mit Beispieldaten' : null), oben ? (oben.classList.contains('sk-fertig') ? rundlaufZeile(p) : partnerLeiste(p)) : null, oben ? rumlaufen(p, tagFuer(p, heute)) : null, oben ? Schutz.heuteKarte(schutzOpt(p)) : null, oben ? Schutz.bremsKarte(schutzOpt(p)) : null, figurHinweis()];
  // Umbau (02.01.2027): zuerst Training und START, Coach DK danach als kompakte Tagesaufgabe; „Zusammen“ und „Rumlaufen“ liegen in einer Gruppe weiter unten
  const gemeinsam = oben ? teile.splice(1, 2) : [], coach = istBeispiel ? null : CoachRaum.kompakt(raumOpt(p));
  // figurHinweis: neue Figur von Devin (23.11.2026), meist null
  // Beispiel offen zeigen (Redesign 24.11.2026): was es ist, was nicht gespeichert wird, und der Weg zum eigenen Plan
  if (istBeispiel) teile.push(h('section', { class: 'rg-beispiel', 'aria-label': 'App mit Beispieldaten' },
    h('p', null, h('b', { text: 'Nur zum Ansehen, mit erfundenen Daten. ' }), 'Schau dir Plan, Übungen und Statistik in Ruhe an. Nichts davon geht an Devin.'),
    h('div', { class: 'rg-aktionen' }, eigenerPlanKnopf('knopf haupt klein'),
      echterPlanId() ? null : h('a', { class: 'knopf klein', href: 'analyse/?vorlage', text: 'Plan aus Vorlage' }),   // Plan aus Vorlage (02.12.2026)
      h('button', { class: 'knopf text klein', type: 'button', onclick: beispielEnde, text: 'Beispiel beenden' }))), CoachRaum.kompakt(raumOpt(p)));
  // Kunden-Test 23.11.2026: Die Code-Karte mitten im Beispiel verwirrte Neue („ich hab doch gar keinen Code“). Wer später Devins Code bekommt, findet sie unter Infos und auf der Startseite.
  const ko = aktivesKonto();
  if (ko && ko.id === p.id && ko.bis && tageBis(ko) <= 7) {
    const link = bezahlLink(KONTAKT.abo, ko);   // mit Bezahl-Knopf (26.11.2026): gleich hier verlängern, die bezahlte Zeit hängt sich hinten an
    teile.push(h('p', { class: 'meldung klein' }, (tageBis(ko) === 0 ? 'Dein Zugang endet heute.' : 'Dein Zugang läuft noch ' + tageBis(ko) + (tageBis(ko) === 1 ? ' Tag.' : ' Tage.'))
      + (link ? ' Willst du weitermachen? ' : ' Schreib Devin, wenn du weitermachen willst.'),
      link ? h('a', { href: link, target: '_blank', rel: 'noopener noreferrer', text: 'Abo für ' + KONTAKT.abo.preis + ' € im Monat abschließen' }) : null));
  }
  // Erst wenn jeder Trainingstag einen Wochentag hat, kommt die Woche (vorher blieb nach dem ersten Haken nur ein Tag übrig)
  if (kundenTage(p).length < planTage(p)) {
    const offen = offenesTraining(p);
    if (offen) teile.push(offen);
    teile.push(trainingstageBlock(p), coach, Installieren.angebot() || installKompakt());   // Stufe 4 (07.12.2026): ein Schritt, ein Hauptknopf; der doppelte Hinweis darüber ist weg
    return teile;
  }
  if (S.tagWahl == null) S.tagWahl = heute;
  // Zuerst, was jetzt dran ist (Redesign 24.11.2026): ein offenes Training mit Stand, sonst die Einheit des gewählten Tages oder der Ruhetag mit dem nächsten Training
  const offen = offenesTraining(p), ti = tagFuer(p, S.tagWahl);
  if (offen) teile.push(oben ? offenesTraining(p, true) : offen);
  if (oben) teile.push(coach);
  teile.push(ti >= 0 ? trainingsKarte(p, ti, S.tagWahl === heute, !!oben) : ruhetagKarte(p, S.tagWahl, heute));
  if (!oben) { const dran = ti >= 0 ? ti : (naechstesTraining(p, S.tagWahl) || { ti: -1 }).ti; teile.push(coach); gemeinsam.push(rundlaufZeile(p), ti < 0 || istBeispiel ? gymWeg(p, dran, istBeispiel) : null, rumlaufen(p, dran)); }
  teile.push(wochenKarte(p, heute), gemeinsamBlock(gemeinsam));   // Essen, Rang und Laufen stehen jetzt unter „Mehr“, das 3D-Gym in der Trainingskarte
  const appAngebot = Installieren.angebot(); teile.push(appAngebot);   // Als App aufs Handy (26.12.2026): erst wenn der Plan da und die Tour vorbei ist, mit „Später“
  // Einfacher (Kundenfeedback 02.12.2026, Devin: „übersichtlicher aufteilen … idiotensicher“): Sichtbar bleibt, was jetzt zählt. Sicherheits-Hinweise
  // und ein fälliger Wochen-Check stehen immer offen, alles Weitere liegt aufgeräumt unter „Mehr für dich“ (zugeklappt, das Handy merkt sich offen/zu).
  if (!oben) teile.push(Schutz.heuteKarte(schutzOpt(p)));   // A-Lizenz (B37): nur solange eine verletzte Stelle pausiert ist
  if (!oben) teile.push(Schutz.bremsKarte(schutzOpt(p)));   // A-Lizenz Paket 6 (B38): Wochen-Check bremst diese Woche
  teile.push(Schutz.einsteigerKarte(schutzOpt(p)));   // A-Lizenz Paket 8 (B06): Level 1, erste 4 Wochen
  const w = aktuelleWoche(p), ph = PHASE[(p.w || [])[w]];   // die Zeile „Woche x von y“ steht jetzt in der Wochenkarte
  if (!ph && p.w && w >= p.w.length) teile.push(h('p', { class: 'meldung klein', text: 'Dein Plan ist durch. Sprich mit Devin über den nächsten.' }));
  const gesund = Gesund.kurzKarte(gesundOpt()), checkFaellig = !!gesund && /Wochen-Check/.test(gesund.textContent || '');   // Gesundheits-Scan (26.11.2026): Ampel der letzten 7 Tage, Wochen-Check wenn fällig
  // Beschwerden oder schlechte Stimmung im Wochen-Check (25.12.2026): offen ganz oben, nicht zugeklappt unter „Mehr für dich“
  const warnt = !!gesund && !!gesund.querySelector('.gs-wichtig');
  if (warnt) teile.unshift(gesund); else if (checkFaellig) teile.push(gesund);
  teile.push(heuteMehr([zielKarte(p),   // Geführter Einstieg (30.11.2026): Ziel mit Startwert, letztem Wert und Etappenziel
    ko && ko.id === p.id && ko.c ? charakterLink() : null,
    istBeispiel ? null : Rang.kurzKarte({ h, oeffnen: () => geh('rang') }),
    istBeispiel ? null : LaufAnsicht.kurzKarte({ h, oeffnen: laufEinschicken }),
    fortschrittKarte(p),
    checkFaellig || warnt ? null : gesund,
    tippKarte(p, ti >= 0 ? ti : (naechstesTraining(p, S.tagWahl) || { ti: -1 }).ti),
    istBeispiel ? null : verlaufBlock(),
    appAngebot ? null : installKompakt()]));
  return teile;
}
/* S3 Startbereich (15.12.2026, Devins Redesign, Abschnitte 5 und 6): Begrüßung, Training, Übungen, Dauer, START. Zeichnet start-knopf.js, hier steht nur, was gilt:
   START = laufStarten (der Tipp zählt wie „Ich bin heute fit“, die Hinweise stehen darüber), WEITER = trainingFortsetzen. Läuft irgendein Training, gibt es nie START.
   Zahlen kommen aus dem Plan: Übungen ohne pausierte Stelle (wie laufStarten sie nimmt), Dauer t.m vom Plan-Bauer. Fehlt sie, steht nichts da. */
function startBereich(p, heute, datum) {
  if (p.id === 'beispiel' || (S.tagWahl != null && S.tagWahl !== heute)) return null;
  const laeuft = !!LAUF && LAUF.phase !== 'fertig', ti = kundenTage(p).length >= planTage(p) ? tagFuer(p, heute) : -1, opt = schutzOpt(p);
  if (laeuft) {
    const saetze = LAUF.uebungen.reduce((s, u) => s + u.saetze, 0), fertig = LAUF.uebungen.reduce((s, u) => s + u.log.length, 0), min = Math.max(1, Math.round(laufMs() / 60000));
    const stand = 'Übung ' + Math.min(LAUF.ue + 1, LAUF.uebungen.length) + ' von ' + LAUF.uebungen.length, satz = fertig + ' von ' + saetze + ' Sätzen';
    return StartKnopf.buehne({ h, kopf: kopf(datum), zustand: 'weiter', marke: new Date(LAUF.start).toDateString() !== new Date().toDateString() ? 'Angefangen am ' + new Date(LAUF.start).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) : 'Dein Training läuft seit ' + min + (min === 1 ? ' Minute' : ' Minuten'), titel: LAUF.tagName,
      fakten: [['uebungen', stand], ['saetze', satz]], ansage: LAUF.tagName + ', ' + stand, tun: () => trainingFortsetzen(p, ti >= 0 ? ti : LAUF.tagNr - 1) });
  }
  if (ti < 0) return null;
  const t = p.t[ti], n = Schutz.ohnePause(t.u.map((roh) => ({ id: uebung(roh).id })), p).length, los = () => { speicher.schreib(ART_KEY, 'plan'); laufStarten(p, ti); };
  const fakten = [['uebungen', n + (n === 1 ? ' Übung' : ' Übungen')], t.m ? ['zeit', 'etwa ' + t.m + ' Minuten'] : null], ansage = [t.n].concat(fakten.filter(Boolean).map((f) => f[1])).join(', ');
  if (wocheErledigt(p, heute)[heute]) {
    const nx = naechstesTraining(p, heute);
    return StartKnopf.buehne({ h, kopf: kopf(datum), zustand: 'fertig', marke: 'Heute geschafft', titel: t.n, fakten, nochmal: los,
      fertigText: nx ? 'Nächstes Training: ' + WOCHENTAGE[nx.wt] + ' · ' + p.t[nx.ti].n : 'Stark, bis zum nächsten Training!' });
  }
  return StartKnopf.buehne({ h, kopf: kopf(datum), zustand: 'start', marke: 'Dein Training heute', titel: t.n, fakten, ansage, hinweise: Schutz.warnHinweise(p),
    nichtFit: () => Schutz.nichtFitZeigen(opt), darf: () => Schutz.fitMerken(p), tun: los, vorladen: () => { lade3d().catch(() => {}); } });
}
/* Wege (Stufe 4, 07.12.2026, Devin: „Wer die App öffnet, weiß noch immer nicht, was er tun soll … ich habe keinen Bock auf Lesen“):
   Was sonst unter „Mehr“ liegt, steht auf „Heute“ als große Kachel mit Symbol und einem Wort. Dahinter ist nichts Neues: Jede Kachel ruft, was es schon gibt
   (Gym = derselbe Start wie „Im 3D-Gym trainieren“, Essen und Rang = die Seiten, Laufen = „Lauf einschicken“). Im Beispiel gibt es Rang und Laufen nicht, wie bisher. */
// Die Symbole sind hier Daten (Form und Maße), kein HTML-Text: Sie werden Stück für Stück als SVG-Elemente gebaut. So kommt keine neue Stelle dazu,
// an der Text als HTML in die Seite gesetzt wird (die Sicherheitsprüfung zählt diese Stellen). Essen und Rang sind dieselben Formen wie unter „Mehr“.
const WEG_ICON = {
  gym: [['path', { d: 'M2.5 9.5v5M5.5 7v10M18.5 7v10M21.5 9.5v5M5.5 12h13' }]],
  essen: [['circle', { cx: 12, cy: 12.5, r: 5.5 }], ['path', { d: 'M3 3.5v4a1.5 1.5 0 0 0 3 0v-4M4.5 3.5V21M19.5 21V3.5c-1.6.9-2.5 2.8-2.5 5.5v3.5h2.5' }]],
  rang: [['path', { d: 'M12 3l7 3v5.5c0 4.4-2.9 7.7-7 9.5-4.1-1.8-7-5.1-7-9.5V6z' }], ['path', { d: 'M12 8l1.3 2.6 2.9.4-2.1 2 .5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2 2.9-.4z' }]],
  waage: [['rect', { x: 4, y: 4, width: 16, height: 16, rx: 4 }], ['path', { d: 'M8.5 9.5a5 5 0 0 1 7 0M12 9l1.2 2.4' }]],   // Gewicht eintragen (Plus-Knopf, 08.12.2026)
  welt: [['circle', { cx: 12, cy: 12, r: 8.5 }], ['path', { d: 'M3.5 12h17M12 3.5c2.6 2.4 3.9 5.2 3.9 8.5s-1.3 6.1-3.9 8.5c-2.6-2.4-3.9-5.2-3.9-8.5s1.3-6.1 3.9-8.5z' }]],
  hilfe: [['path', { d: 'M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-6l-4.5 3.5V17H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z' }], ['path', { d: 'M9.8 9.6a2.2 2.2 0 1 1 3.2 2c-.7.4-1 .8-1 1.4M12 14.9h.01' }]],   // Frag Mini-Devin
  lauf: [['circle', { cx: 14.5, cy: 4.6, r: 1.9 }], ['path', { d: 'M6 21l3.2-4.6-1.2-3.6 3.4-4 3.4 2.6 3.2.6M11.4 8.8 8 9.6l-1.8 2.8M13.4 14.2l1.6 2.6V21' }]],
};
function wegSymbol(id) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  for (const [art, werte] of WEG_ICON[id] || []) { const e = document.createElementNS(NS, art); for (const k of Object.keys(werte)) e.setAttribute(k, String(werte[k])); s.append(e); }
  return s;
}
// Ruhetag: das nächste Training trotzdem im 3D-Gym (an Trainingstagen steht der Knopf in der Trainingskarte)
function gymWeg(p, ti, istBeispiel) {
  if (ti < 0 || gymGeraet() || (LAUF && LAUF.phase !== 'fertig')) return null;
  return h('button', { class: 'knopf gym-knopf mit-ikon', type: 'button', 'data-art': 'gym', onclick: () => { speicher.schreib(ART_KEY, 'gym'); raumStarten(p, ti); } }, ikon('gym'), istBeispiel ? 'Das 3D-Gym ansehen' : 'Im 3D-Gym trainieren');
}
// Zusammen trainieren, Rundlauf und Rumlaufen im 3D-Gym in einer Gruppe (02.01.2027), zugeklappt: START bleibt der eine Hauptweg
function gemeinsamBlock(liste) {
  const teile = liste.filter(Boolean); if (!teile.length) return null;
  const d = h('details', { class: 'block kd-gemeinsam' }, h('summary', null, h('span', null, h('b', { text: 'Zusammen oder im 3D-Gym' }), h('small', { text: 'Mit Freunden trainieren oder nur umsehen' }))), h('div', { class: 'kd-gemeinsam-inhalt' }, teile));
  d.open = speicher.lies('dk_gemeinsam', null) === 'auf';
  d.addEventListener('toggle', () => speicher.schreib('dk_gemeinsam', d.open ? 'auf' : null));
  return d;
}
// „Mehr für dich“ auf Heute: Ziel, Fortschritt, Rang, Lauf einschicken, Tipp des Tages, Verlauf und „Als App aufs Handy“ in einem zugeklappten Block
function heuteMehr(liste) {
  const teile = liste.flat().filter(Boolean); if (!teile.length) return null;
  const d = h('details', { class: 'block heute-mehr' }, h('summary', null, h('span', null, h('b', { text: 'Mehr für dich' }), h('small', { text: 'Ziel, Fortschritt, Laufen, Tipp des Tages' }))),
    h('div', { class: 'heute-mehr-inhalt' }, teile));
  try { d.open = localStorage.getItem('dk_heute_mehr') === 'auf'; } catch (e) { /* privates Fenster: zu */ }
  d.addEventListener('toggle', () => { try { localStorage.setItem('dk_heute_mehr', d.open ? 'auf' : 'zu'); } catch (e) { /* egal */ } });
  return d;
}
// Offenes Training zuerst (Rückkehrer, 24.11.2026): Tagesname, wie lange es läuft und wie viele Sätze schon gespeichert sind. Fortsetzen hat Vorrang vor Beenden.
function offenesTraining(p, unterWeiter) {   // S4 unterWeiter: Stand und „Fortsetzen“ stehen schon im Startbereich
  if (!LAUF || LAUF.phase === 'fertig' || LAUF.plan !== p.id) return null;
  const erfasst = LAUF.uebungen.reduce((s, u) => s + u.log.length, 0), gesamt = LAUF.uebungen.reduce((s, u) => s + u.saetze, 0);
  const min = Math.max(1, Math.round(laufMs() / 60000)), planMin = (p.t[LAUF.tagNr - 1] || {}).m;
  // Gedrückt halten (08.12.2026, knoepfe.js): Die Fläche füllt sich von links, erst die volle Füllung beendet die Einheit. Früh loslassen oder wegziehen: nichts passiert.
  // Tastatur: Leertaste oder Enter gedrückt halten. Vorleseprogramme bestätigen in zwei Schritten. Die fertigen Sätze bleiben wie bisher gespeichert. Rot seit 02.12.2026.
  const beenden = KN.halten(h('button', { class: 'knopf stopp', type: 'button' }), { text: 'Zum Beenden gedrückt halten', kurz: 'Länger gedrückt halten',
    frage: 'Wirklich beenden? Nochmal bestätigen', fertigText: 'Einheit wird beendet', dauer: 900, fertig: () => laufBeenden('abgebrochen') });
  if (unterWeiter) return h('section', { class: 'block heute rg-offen', 'aria-label': 'Laufendes Training' }, h('div', { class: 'aktionen' }, gymWechsel(p), beenden));
  return h('section', { class: 'block heute rg-offen', 'aria-labelledby': 'rg-offen-titel' },
    h('div', { class: 'tag-kopf' }, h('span', { class: 'nr', text: 'Offenes Training · Training ' + LAUF.tagNr }), h('h2', { id: 'rg-offen-titel', text: LAUF.tagName })),
    h('p', { class: 'rg-stand' }, h('span', { class: 'zahl', text: 'Seit ' + min + ' min' }), planMin ? h('span', { class: 'leise zahl', text: ' · geplant ~' + planMin + ' min' }) : null),
    h('p', { class: 'rg-stand' }, h('b', { class: 'zahl', text: erfasst + ' von ' + gesamt }), erfasst === 1 ? ' Satz gespeichert' : ' Sätzen gespeichert', ' · Übung ' + Math.min(LAUF.ue + 1, LAUF.uebungen.length) + ' von ' + LAUF.uebungen.length),
    h('div', { class: 'aktionen' }, startKnopf(p, LAUF.tagNr - 1, 'Training fortsetzen'),
      // 27.11. (Wahl vor dem Training): mitten im Training wechseln, aus dem Gym in „Nur mein Plan“ oder zurück
      gymWechsel(p), beenden));
}
const gymWechsel = (p) => (LAUF.zuZweit ? null : LAUF.gym ? h('button', { class: 'knopf gym-knopf', type: 'button', onclick: laufAlsPlan, text: 'Ohne Gym weitermachen' })
  : !gymGeraet() ? h('button', { class: 'knopf gym-knopf', type: 'button', onclick: () => { speicher.schreib(ART_KEY, 'gym'); TM.klein = false; raumStarten(p, LAUF.tagNr - 1); }, text: 'Im Gym weitermachen' }) : null);
// Als App aufs Handy (24.11.2026): hinter einer kompakten Aktion statt als große Karte; unter Infos steht sie immer
function installKompakt() {
  if (installiert() || speicher.lies('dk_install_weg', false)) return null;
  return h('details', { class: 'rg-install block' }, h('summary', { text: 'Als App aufs Handy' }), installKarte(true),
    h('button', { class: 'knopf text klein', type: 'button', onclick: () => { speicher.schreib('dk_install_weg', true); zeichne(); }, text: 'Ausblenden (bleibt unter Infos)' }));
}
/* Feinschliff (10.11.2026, Devin: „wie eine App, die man täglich benutzen kann und es nächsten Tag benutzen will“):
 * Die Woche ist eine Karte: Tage mit Datum, geschaffte Tage mit Haken, darunter der Stand der Woche und die Serie. */
// Welche Tage dieser Woche sind geschafft? Ein Training bis zum Ende (Spielstand) oder alle Übungen des Tages abgehakt. Gelesen wird nur, nichts geschrieben.
function wocheErledigt(p, heute) {
  const stand = speicher.lies(Spiel.SCHLUESSEL, null), liste = stand && Array.isArray(stand.einheitenListe) ? stand.einheitenListe : [];
  return wochenDaten(heute).map((d) => {
    const vorn = p.id + '|' + d + '|';
    return liste.some((x) => typeof x === 'string' && x.indexOf(vorn) === 0) || tagAbgehakt(p, d);
  });
}
// Alle Übungen eines Trainings an diesem Tag abgehakt? d wie in wochenDaten (2026-12-31, ohne führende Nullen). Auch für die Flamme (31.12.2026)
function tagAbgehakt(p, d) {
  return p.t.some((t, ti) => { const l = speicher.lies('dk_erledigt_' + p.id + '_' + d + '_' + ti, null); if (!Array.isArray(l) || !t.u.length) return false; const dran = t.u.map((roh, i) => i).filter((i) => !Schutz.pausiert(uebung(t.u[i]).id, p)); return dran.length ? dran.every((i) => l.indexOf(i) >= 0) : l.length >= t.u.length; });
}
function naechstesTraining(p, wt) {
  for (let i = 1; i <= 7; i++) { const ti = tagFuer(p, (wt + i) % 7); if (ti >= 0) return { wt: (wt + i) % 7, ti, vor: i }; }   // vor: so viele Tage nach wt (kann in die nächste Woche gehen)
  return null;
}
// Klarer (02.12.2026): Datum zu einem Wochentag. vor = Tage ab heute (Vorschau „Nächstes Training“, auch nächste Woche); sonst der Tag dieser Woche
function tagDatum(wt, vor) { const t = new Date(); t.setDate(t.getDate() + (vor != null ? vor : wt - heuteIndex())); return t; }
const datumLang = (t) => t.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const vorschauDatum = (wt) => tagDatum(wt, S.vorschau && S.vorschau.wt === wt ? S.vorschau.vor : null);
function wochenleiste(p, heute, fertig) {
  const jetzt = new Date(), nr = (i) => new Date(jetzt.getFullYear(), jetzt.getMonth(), jetzt.getDate() - (heute - i)).getDate();
  return h('div', { class: 'wochenleiste', role: 'group', 'aria-label': 'Wochentage' }, WOCHENTAGE.map((w, i) => {
    const ti = tagFuer(p, i), ok = !!(fertig && fertig[i]);
    return h('button', { type: 'button', class: 'wt' + (i === S.tagWahl ? ' an' : '') + (i === heute ? ' heute' : '') + (i < heute ? ' vorbei' : '') + (ti >= 0 ? ' training' : '') + (ok ? ' fertig' : ''),
      'aria-pressed': i === S.tagWahl ? 'true' : 'false', 'aria-label': w + (i === heute ? ' (heute)' : '') + (ti >= 0 ? ': Training ' + (ti + 1) + ', ' + p.t[ti].n : ': Ruhetag') + (ok ? ', erledigt' : ''),
      onclick: () => { S.tagWahl = i; S.vorschau = null; zeichne(); } },
      h('span', { text: w.slice(0, 2) }), h('span', { class: 'wt-nr', text: String(nr(i)) }), h('b', { text: ok ? '✓' : ti >= 0 ? '•' : '\u00a0' }));
  }));
}
function wochenKarte(p, heute) {
  const fertig = wocheErledigt(p, heute), ziel = planTage(p), n = Math.min(ziel, fertig.filter(Boolean).length), offen = ziel - n;
  const w = aktuelleWoche(p), ph = PHASE[(p.w || [])[w]];
  const st = p.id === 'beispiel' ? null : Spiel.status(), serie = st && st.serieWochen > 0 ? st.serieWochen : 0;
  return h('section', { class: 'block woche-karte' },
    h('div', { class: 'woche-kopf' }, h('h2', { text: 'Diese Woche' }),
      h('button', { class: 'knopf text klein', type: 'button', onclick: () => { geh('plan'); setTimeout(() => { const el = $('#trainingstage'); if (el) el.scrollIntoView({ block: 'start' }); }, 0); }, text: 'Tage ändern' }),
      ph ? h('p', { class: 'leise klein', text: 'Woche ' + (w + 1) + ' von ' + p.w.length + ' · ' + ph[1] + ': ' + ph[2] + (ph[0] === 'deload' ? ' (halb so viele Sätze)' : '') }) : null),
    wochenleiste(p, heute, fertig),
    // Der Ring füllt sich mit jedem Training der Woche und wird grün, wenn alle geschafft sind
    h('div', { class: 'woche-stand' + (offen > 0 ? '' : ' voll'), role: 'status' },
      h('span', { class: 'woche-ring', style: '--p:' + (ziel ? Math.round(n / ziel * 100) : 0), 'aria-hidden': 'true' }, h('b', { text: offen > 0 ? n + '/' + ziel : '✓' })),
      h('span', { class: 'woche-text' },
        h('b', { text: offen > 0 ? 'Noch ' + offen + (offen === 1 ? ' Training' : ' Trainings') + ' diese Woche' : (ziel === 1 ? 'Training geschafft' : 'Alle ' + ziel + ' Trainings geschafft') }),
        serie ? h('small', { text: 'Serie: ' + serie + (serie === 1 ? ' Woche' : ' Wochen') }) : null)));
}
// Balken über der Übungsliste; ist alles abgehakt, steht dabei, wann es weitergeht
function fortschritt(p, t, n, alle) {
  const nx = alle ? naechstesTraining(p, heuteIndex()) : null;
  return h('div', { class: 'fortschritt' + (alle ? ' voll' : ''), role: 'status' },
    h('div', { class: 'fortschritt-balken', 'aria-hidden': 'true' }, h('i', { style: 'width:' + (t.u.length ? Math.round(Math.min(1, n / t.u.length) * 100) : 0) + '%' })),
    h('p', { class: 'klein' + (alle ? '' : ' leise'), text: alle ? 'Alles erledigt. Stark, bis zum nächsten Training!' : n + ' von ' + t.u.length + ' Übungen erledigt' }),
    nx ? h('p', { class: 'klein leise', text: 'Nächstes Training: ' + WOCHENTAGE[nx.wt] + ' · ' + p.t[nx.ti].n }) : null);
}
// Jeden Tag ein anderer Technik-Punkt zu einer Übung aus dem gezeigten Training. Der Text kommt wörtlich aus den geprüften Übungsdaten („So geht’s“), hier wird nichts erfunden.
function tippKarte(p, ti) {
  const t = p.t[ti];
  if (!t) return null;
  const punkte = (u) => (Array.isArray(u.d.t) ? u.d.t.filter((x) => typeof x === 'string' && x.trim()) : []);
  const mit = t.u.map((roh) => uebung(roh)).filter((u) => punkte(u).length);
  if (!mit.length) return null;
  const d = new Date(), tag = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const u = mit[tag % mit.length], alle = punkte(u), kurz = alle.filter((x) => x.length <= 150), wahl = kurz.length ? kurz : alle;
  const satz = wahl[Math.floor(tag / mit.length) % wahl.length].trim();
  return h('section', { class: 'block tagestipp' },
    h('div', { class: 'tipp-text' }, h('small', { text: 'Technik-Tipp des Tages' }),
      h('button', { class: 'ueb-name', type: 'button', 'aria-haspopup': 'dialog', onclick: () => oeffneUebung(u, ti), text: anzeigeName(u) }),
      h('p', { text: /[.!?…]$/.test(satz) ? satz : satz + '.' })),
    mini3d(u));
}
function mini3d(u) {
  return h('button', { class: 'mini3d' + (u.d.a ? '' : ' ohne'), type: 'button', 'aria-label': anzeigeName(u) + ' in 3D ansehen', 'data-vorschau': u.d.a ? u.id : '',
    onclick: (e) => { e.stopPropagation(); oeffneUebung(u); } }, u.d.a ? '' : '–');
}
function trainingsKarte(p, ti, istHeute, unterStart) {   // S5 unterStart: Titel, Dauer und Start stehen schon im Startbereich
  const t = p.t[ti], pausen = t.u.map((roh) => Schutz.pausiert(uebung(roh).id, p)), dran = t.u.filter((x, i) => !pausen[i]);   // verletzte Stelle: zeigen, aber nicht mitzählen (25.12.2026)
  const erledigt = istHeute ? erledigtLaden(p, ti).filter((i) => !pausen[i]) : [];
  const alle = istHeute && dran.length && erledigt.length >= dran.length;
  // Klarer (02.12.2026): Ein anderer Tag ist eine reine Vorschau mit geplantem Wochentag und Datum. Ansehen startet nichts, hakt nichts ab, zählt nichts.
  // Heute schon trainieren geht nur über die eigene Aktion „Training jetzt starten“ (gleicher Startablauf mit Tages-Check wie an einem Trainingstag).
  return h('section', { class: 'block heute' + (istHeute ? '' : ' vorschau') },
    h('div', { class: 'tag-kopf' }, h('span', { class: 'nr', text: 'Training ' + (ti + 1) + (unterStart ? ' · ' + t.n : '') }), h('h3', { text: unterStart ? 'Deine Übungen' : t.n })),
    !istHeute ? h('p', { class: 'vorschau-datum' }, h('span', { class: 'vorschau-marke', text: 'Vorschau' }), ' Geplant für ' + datumLang(vorschauDatum(S.tagWahl))) : null,
    unterStart ? null : h('p', { class: 'heute-dauer klein', text: (istHeute ? 'Heute dran: ' : 'An diesem Tag: ') + dran.length + (dran.length === 1 ? ' Übung' : ' Übungen') + (t.m ? ', etwa ' + t.m + ' Minuten' : '') }),
    ausdauerBlock(p, t),   // Ausdauer-Vorlage: zuerst Ausdauer am Gerät, dann die Übungen
    offenesTraining(p) || unterStart ? null : istHeute ? startWahl(p, ti, erledigt) : vorschauWahl(p, ti),   // läuft schon ein Training, steht „Fortsetzen“ in der Karte darüber
    aufwaermen(t),
    istHeute ? fortschritt(p, Object.assign({}, t, { u: dran }), erledigt.length, alle) : null,
    p.fokus && t.u.some((roh) => roh.z && !roh.z.art && !istSek(uebung(roh))) ? h('p', { class: 'notiz', text: 'Fokus diese Woche: ' + p.fokus }) : null,
    h('div', { class: 'ueb-liste' }, t.u.map((roh, ui) => {
      const u = uebung(roh), fertig = erledigt.indexOf(ui) >= 0;
      return h('div', { class: 'ueb-karte mit3d' + (fertig ? ' fertig' : '') + (istHeute && !pausen[ui] ? '' : ' ohne-haken') },
        istHeute && !pausen[ui] ? h('label', { class: 'haken' }, h('input', { type: 'checkbox', checked: fertig, 'aria-label': anzeigeName(u) + ' erledigt',
          onchange: (e) => erledigtSetzen(p, ti, ui, e.target.checked) }), h('span', { 'aria-hidden': 'true' })) : null,
        h('button', { class: 'ueb-name', type: 'button', 'aria-haspopup': 'dialog', onclick: () => oeffneUebung(u, ti), text: anzeigeName(u) }),
        pausen[ui] ? h('div', { class: 'notiz', text: 'Pausiert wegen deiner verletzten Stelle' }) : h('div', { class: 'ueb-dosis' }, h('b', { text: satzZahl(p, u) + ' × ' + dosis(u) })),   // Einfacher (02.12.2026): Pause und „Letztes Mal“ stehen im Training
        u.notiz ? h('div', { class: 'notiz', text: u.notiz }) : null,
        angepasstBlock(angepasst(p, u), true), fuerDichBlock(u, true),
        mini3d(u));
    })),
    unterStart && !(LAUF && LAUF.phase !== 'fertig') ? startWahl(p, ti, erledigt, true) : null);
}
/* Ausdauer am Gerät (Plan-Vorlage Ausdauer, 02.12.2026, Devin „Ja, mit Ausdauer-Block“): kommt zuerst, darum oben und offen. Ohne 3D-Figur: Minuten, Gerät, Tempo.
   Am harten Tag gibt es die Intervalle erst ab der Woche, die im Plan steht (au.hw); davor steht dort „locker wie an den anderen Tagen“. */
function ausdauerBlock(p, t) {
  const c = t.c, au = p && p.au;
  if (!c || !c.m || !au) return null;
  const hart = !!(c.h && au.hn && aktuelleWoche(p) + 1 >= (au.hw || 1));
  return h('details', { class: 'ausdauer-block', open: true },
    h('summary', { class: 'klein', text: 'Zuerst Ausdauer · ' + bereich(hart ? c.h : c.m) + ' min' }),
    h('p', { class: 'klein', text: (hart ? au.hn : au.n) + (au.x ? ': ' + au.x : '') }),
    (hart ? au.hi : au.i) ? h('p', { class: 'klein leise', text: hart ? au.hi : au.i }) : null,
    hart && au.hp ? h('p', { class: 'klein', text: au.hp }) : null,
    !hart && c.h && au.hv ? h('p', { class: 'klein leise', text: au.hv }) : null,
    !hart && au.s ? h('p', { class: 'klein leise', text: au.s }) : null);
}
/* Aufwärmen in 3D (14.12.2026, Devin: „die Aufwärmübungen, dass man sieht, was man machen muss, also noch mal 3D-Übung“): Gibt es die Bewegung einer Aufwärmübung schon als 3D-Übung,
   lässt sie sich antippen und öffnet ein Blatt mit der Figur, wie „Übung in 3D ansehen“: kein Training, kein Haken, keine Statistik. Zuordnung über den Namen aus dem Plan
   (wissen/daten/aufwaermen_cardio.json, Routinen und Tagestypen). Ohne passende 3D-Übung bleibt der Eintrag Text: Die Figur zeigt nie eine andere Bewegung als die genannte
   (darum nicht: Ausfallschritt mit Rumpfdrehung oder mit Armen über dem Kopf, tiefe Hocke, 90/90-Sitz, Buch öffnen, Knie zur Wand, Hängen, „gleiche Bewegung wie im Training“). */
const AUFWAERMEN_3D = [
  [/hampelmann/i, 'hampelmann'],                                   // „Marschieren auf der Stelle oder Hampelmann“, „Hampelmann oder Marschieren“
  [/armkreisen/i, 'armkreisen'],                                   // „Armkreisen vor und zurück“, „Marschieren mit großem Armkreisen“
  [/^marschieren auf der stelle$/i, 'abkuehlen_gehen_auf_der_stelle'],
  [/beinpendel seitlich/i, 'beinpendel_seitlich'],
  [/beinpendel/i, 'beinpendel_vor_zurueck'],
  [/glute bridge|hüftheben/i, 'glute_bridge'],
  [/^ausfallschritt rückwärts$/i, 'ausfallschritt_rueckwaerts'],
  [/kniebeuge mit körpergewicht/i, 'kniebeuge_kg'],
  [/^wadenheben/i, 'wadenheben_kg'],
  [/katze-kuh/i, 'katze_kuh'],
  [/(brustwirbelsäulen|brustwirbel|bws)[- ]?drehung/i, 'bws_drehung_vierfuessler'],
  [/wandengel/i, 'wandengel'],
  [/schulterblatt-liegestütz/i, 'schulterblatt_liegestuetz'],
  [/y-heben/i, 'bauchlage_ytw'],
  [/liegestütz leicht/i, 'schraeg_liegestuetz'],
  [/raupe|inchworm/i, 'inchworm_raupe'],
  [/hüftbeuger-dehnung/i, 'hueftbeuger_dehnung_halbkniend'],
  [/beinbeuger-dehnung/i, 'beinbeuger_dehnung_liegend'],
  [/brustdehnung/i, 'brustdehnung_tuerrahmen'],
  [/kindhaltung|kindshaltung/i, 'kindshaltung'],
  [/wadendehnung/i, 'wadendehnung_wand'],
  [/hüftkreisen/i, 'hueftkreisen_stehend'],
  [/miniband/i, 'seitlicher_bandgang'],
  [/pull-aparts|band-zieher/i, 'band_pull_apart'],
  [/außendrehen mit band/i, 'aussenrotation_band'],
  [/schulterblatt-ziehen/i, 'schulterblatt_klimmzug'],
  [/^rudern mit band/i, 'band_rudern'],
  [/hüftbeuge ohne gewicht|stock am rücken/i, 'hip_hinge_wand']
];
function aufwaermen3d(name) {
  for (const [muster, id] of AUFWAERMEN_3D) if (muster.test(String(name || '').trim())) return UEBUNGEN[id] && UEBUNGEN[id].a ? id : null;
  return null;
}
function oeffneAufwaermen(name, menge, id) {
  const d = UEBUNGEN[id];
  let zu = false;
  const b = buehne({ lade3d, fotoGross });
  oeffneBlatt(name, ['Aufwärmen', menge].filter(Boolean).join(' · '), [
    b.el,
    d.n && d.n.toLowerCase() !== String(name).toLowerCase() ? h('p', { class: 'klein leise', text: 'Die Figur zeigt: ' + d.n }) : null,
    d.t && d.t.length ? h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'So geht’s' }), h('ul', null, d.t.map((x) => h('li', { text: x })))) : null,
    d.v && d.v.length ? h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Vorsicht' }), h('p', { text: d.v.join(' ') })) : null
  ], () => { zu = true; b.weg(); });
  if (!zu) Promise.resolve(b.zeige(d)).catch(() => {});
}
function aufwaermen(t) {
  if (!(t.a && t.a.u && t.a.u.length)) return null;
  const eintraege = t.a.u.map(([n, x]) => ({ n, x, id: aufwaermen3d(n) }));
  return h('details', null, h('summary', { class: 'klein', text: 'Aufwärmen' + (t.a.d ? ' · ' + t.a.d + ' min' : '') }),
    eintraege.some((e) => e.id) ? h('p', { class: 'klein leise', text: 'Tipp auf eine Übung mit ▶, dann zeigt die Figur sie dir in 3D.' }) : null,
    h('ul', { class: 'klein' }, eintraege.map((e) => (e.id
      ? h('li', { role: 'button', tabindex: '0', 'aria-haspopup': 'dialog', 'aria-label': e.n + ' in 3D ansehen', onclick: () => oeffneAufwaermen(e.n, e.x, e.id),
          onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); oeffneAufwaermen(e.n, e.x, e.id); } }, text: '▶ ' + e.n + (e.x ? ' — ' + e.x : '') })
      : h('li', { text: e.n + (e.x ? ' — ' + e.x : '') })))));
}
function ruhetagKarte(p, wt, heute) {
  const naechster = naechstesTraining(p, wt);
  // Klarer (02.12.2026): „Nächstes Training ansehen“ ist eine reine Vorschau (Wochentag und Datum an der Einheit). Vorher führte „Ansehen“ in eine Karte mit
  // „Nur mein Plan“, und „Ins 3D-Gym“ startete hier direkt ein Training. Heute schon trainieren geht jetzt in der Vorschau über „Training jetzt starten“.
  const vor = naechster ? (wt - heute) + naechster.vor : null, datum = naechster ? tagDatum(naechster.wt, vor) : null;
  return h('section', { class: 'block heute ruhetag' },
    h('div', { class: 'tag-kopf' }, h('span', { class: 'nr', text: wt === heute ? 'Heute' : WOCHENTAGE[wt] }), h('h3', { text: 'Ruhetag' })),
    h('p', { class: 'leise klein', text: 'Erholung gehört zum Training. Schlaf gut, iss genug, beweg dich locker.' }),
    naechster ? h('div', { class: 'naechstes' },
      h('span', null, h('small', { text: 'Nächstes Training · ' + datumLang(datum) }), h('b', { text: p.t[naechster.ti].n }))) : null,
    naechster ? h('div', { class: 'aktionen' }, h('button', { class: 'knopf haupt', type: 'button', onclick: () => { S.tagWahl = naechster.wt; S.vorschau = { wt: naechster.wt, vor }; zeichne(); }, text: 'Nächstes Training ansehen' })) : null);
}
/* ---------- Wahl vor dem Training (27.11.2026, Strand-Gym Stufe 1, Devin: „… Knopfen, ob du wirklich in den Fitnessstudio reingehen willst oder ob du einfach deinen Plan wie einen normalen
   Plan sehen willst, also mit Timer, und dann siehst du einfach nur die Übung“) ----------
   Zwei Knöpfe: „Ins Gym gehen“ (3D, selbst zu den Geräten laufen) und „Nur mein Plan“ (Übung, Sätze, Timer, ohne Laufen; das bisherige „Training starten“). Die letzte Wahl steht auf diesem Gerät
   (dk_training_art) und ist beim nächsten Mal der große Knopf oben; ändern = einfach den anderen Knopf nehmen. Mitten im Training wechselt die Karte „Offenes Training“.
   Gerät zu schwach fürs Gym (raum.js misst das beim Start und merkt es sich unter dk_gym_geraet; zweimal im Gym abgestürzt zählt genauso): Dann gibt es nur „Nur mein Plan“. */
const ART_KEY = 'dk_training_art', GERAET_KEY = 'dk_gym_geraet';
const trainingsArt = () => { const a = speicher.lies(ART_KEY, ''); return a === 'gym' || a === 'plan' ? a : ''; };
function gymGeraet() { const g = speicher.lies(GERAET_KEY, null); return g && typeof g === 'object' ? (g.schwach ? 'schwach' : g.offen >= 2 ? 'absturz' : '') : ''; }
/* Klarer (02.12.2026, Devin: „Nur mein Plan“ war missverständlich, es startete schon das Training mit Tages-Check): Jeder Knopf heißt nach dem, was passiert.
   „Training starten“ (Hauptaktion) = der bisherige Startablauf mit Tages-Check (laufStarten). „Im 3D-Gym trainieren“ = dieselbe Einheit im Gym, immer die zweite Möglichkeit.
   „Übung in 3D ansehen“ öffnet nur das Übungsblatt mit der Bewegung (nächste offene Übung): kein Training, kein Haken, keine Statistik. */
function ersteOffene(p, ti, erledigt) {
  const t = p.t[ti]; if (!t || !t.u.length) return null;
  const i = t.u.findIndex((roh, ui) => !(erledigt || []).includes(ui));
  return uebung(t.u[i < 0 ? 0 : i]);
}
function ansehenKnopf(p, ti, erledigt, klasse) {
  const u = ersteOffene(p, ti, erledigt);
  return u ? h('button', { class: 'knopf ' + (klasse || 'text'), type: 'button', 'aria-haspopup': 'dialog', 'aria-label': 'Übung in 3D ansehen: ' + anzeigeName(u), onclick: () => oeffneUebung(u, ti), text: 'Übung in 3D ansehen' }) : null;
}
function startWahl(p, ti, erledigt, ohneStart) {
  if (nurAnsehen(p)) return BasicPlan.statt({ eigener: !!echterPlanId(), tun: direktTrainieren, dazu: ansehenKnopf(p, ti, erledigt) });   // B16
  const schwach = gymGeraet();
  // Aufgeräumt (09.12.2026): Zeichen auf den Knöpfen statt des Erklärsatzes darunter (den erklärt die Tour beim ersten Mal); der Hinweis für schwache Geräte bleibt
  const start = ohneStart ? null : h('button', { class: 'knopf haupt mit-ikon', type: 'button', 'data-art': 'plan', onclick: () => { speicher.schreib(ART_KEY, 'plan'); laufStarten(p, ti); } }, ikon('start'), 'Training starten');
  const gym = schwach ? null : h('button', { class: 'knopf gym-knopf mit-ikon', type: 'button', 'data-art': 'gym', onclick: () => { speicher.schreib(ART_KEY, 'gym'); raumStarten(p, ti); } }, ikon('gym'), 'Im 3D-Gym trainieren');
  return h('div', { class: 'start-wahl' },
    h('div', { class: 'aktionen' }, start, gym),
    schwach ? h('p', { class: 'leise klein', text: 'Das Gym in 3D braucht ein stärkeres Gerät. Dein Training läuft hier mit Übung, Sätzen und Timer.' }) : null,
    h('div', { class: 'aktionen klein-aktionen' }, ansehenKnopf(p, ti, erledigt),
      schwach ? h('button', { class: 'knopf text klein', type: 'button', onclick: () => { speicher.schreib(GERAET_KEY, null); speicher.schreib(ART_KEY, 'gym'); raumStarten(p, ti); }, text: 'Gym trotzdem testen' }) : null));
}
// Vorschau eines anderen Tages: zuerst ansehen, Starten ist eine eigene, klar benannte Aktion darunter
function vorschauWahl(p, ti) {
  const schwach = gymGeraet();
  return h('div', { class: 'start-wahl vorschau-wahl' },
    h('div', { class: 'aktionen' }, ansehenKnopf(p, ti, null, 'zweit'),
      h('button', { class: 'knopf text', type: 'button', onclick: () => { S.tagWahl = heuteIndex(); S.vorschau = null; zeichne(); }, text: 'Zurück zu heute' })),
    nurAnsehen(p) ? null : h('div', { class: 'vorzeitig' },   // B16
      h('p', { class: 'leise klein', text: 'Heute schon trainieren? Dann startest du diese Einheit jetzt.' }),
      h('div', { class: 'aktionen' },
        h('button', { class: 'knopf', type: 'button', 'data-art': 'plan', onclick: () => { speicher.schreib(ART_KEY, 'plan'); laufStarten(p, ti); }, text: 'Training jetzt starten' }),
        schwach ? null : h('button', { class: 'knopf gym-knopf', type: 'button', 'data-art': 'gym', onclick: () => { speicher.schreib(ART_KEY, 'gym'); raumStarten(p, ti); }, text: 'Im 3D-Gym trainieren' }))));
}
// Mitten im Training wechseln: aus dem Gym in „Nur mein Plan“ (weiter bei der ersten Übung, die noch Sätze offen hat) oder zurück ins Gym
function laufAlsPlan() {
  if (LAUF && nurAnsehen({ id: LAUF.plan, basic: LAUF.basic })) return direktTrainieren();   // B17
  if (!LAUF || LAUF.phase === 'fertig') return;
  const i = LAUF.uebungen.findIndex((u) => u.log.length < u.saetze), ue = i < 0 ? LAUF.uebungen.length - 1 : i, u = LAUF.uebungen[ue];
  pauseBeenden(); LAUF.gym = false; LAUF.merk = null; LAUF.zurueck = []; LAUF.vor = []; LAUF.ue = ue; LAUF.satz = Math.min(u.log.length, u.saetze - 1); LAUF.phase = 'satz'; LAUF.seit = uhrJetzt(); LAUF.uebungFertig = false;
  LAUF.wartet = !u.log.length; LAUF.angehalten = null;   // Feinschliff (11.12.2026): eine neue Übung startet erst mit „Übung starten“
  TM.gym = null; TM.frage = false; TM.klein = false; speicher.schreib(ART_KEY, 'plan'); laufSichern(); wach(true); timerZeigen();
}
// raum.js hat beim Start gemessen: Das Gerät schafft das Gym auch auf der kleinsten Einstellung nicht flüssig. Das Gym ist schon zu, das Training läuft als „Nur mein Plan“ weiter
function gymZuSchwach() {
  if (LAUF && nurAnsehen({ id: LAUF.plan, basic: LAUF.basic })) { gymZu(false); toast('Dein Gerät ist für das Gym zu langsam.'); return; }   // B17
  GYM = null; gymStationWeg(); document.body.style.overflow = '';
  if (LAUF && LAUF.phase !== 'fertig') laufAlsPlan(); else speicher.schreib(ART_KEY, 'plan');
  toast('Dein Gerät ist für das Gym zu langsam. Du trainierst ohne Gym weiter, mit Übung, Sätzen und Timer.'); zeichne();
}
// Große Muskeln an zwei Tagen direkt hintereinander? Dann ein Tipp (wie in der Trainer-Seite)
const GROSSE_MUSKELN = ['brust', 'lat', 'oberer_ruecken', 'quadrizeps', 'beinbeuger', 'gesaess'];
function tageZuNah(p, tage = kundenTage(p)) {
  tage = tage.slice(0, p.t.length);
  const nah = [];
  const muskeln = (t) => { const m = {}; t.u.forEach((roh) => ((UEBUNGEN[roh.i] || {}).m || []).forEach((x) => { if (GROSSE_MUSKELN.includes(x)) m[x] = 1; })); return m; };
  tage.forEach((wt, i) => {
    const morgen = tage.indexOf((wt + 1) % 7);
    if (morgen < 0) return;
    const a = muskeln(p.t[i]), b = muskeln(p.t[morgen]);
    if (Object.keys(a).some((m) => b[m])) nah.push(WOCHENTAGE[wt].slice(0, 2) + '/' + WOCHENTAGE[(wt + 1) % 7].slice(0, 2));
  });
  return nah;
}
const planTage = (p) => Math.min(7, p.t.length);
// Vorschlag: behält schon gewählte Tage, so wenig gleiche große Muskeln an Folgetagen wie möglich, Abstände gleichmäßig, lieber unter der Woche
function vorschlagTage(p) {
  const n = planTage(p), gewaehlt = kundenTage(p);
  let best = null;
  for (let m = 1; m < 128; m++) {
    const tage = [0, 1, 2, 3, 4, 5, 6].filter((i) => (m >> i) & 1);
    if (tage.length !== n) continue;
    const luecken = tage.map((t, i) => ((tage[(i + 1) % n] - t + 7) % 7) || 7);
    const wert = gewaehlt.filter((x) => !tage.includes(x)).length * 50 + tageZuNah(p, tage).length * 100 + (Math.max(...luecken) - Math.min(...luecken)) * 10 + (tage.includes(6) ? 3 : 0) + (tage.includes(5) ? 1 : 0) + (tage[0] !== 0 ? 1 : 0);
    if (!best || wert < best.wert) best = { wert, tage };
  }
  return best ? best.tage : [];
}
function trainingstageBlock(p) {
  const tage = kundenTage(p), n = planTage(p), nah = tageZuNah(p), voll = tage.length >= n;
  function setze(i, an) {
    const neu = kundenTage(p).filter((x) => x !== i);
    if (an) neu.push(i);
    speicher.schreib('dk_tage_' + p.id, neu.sort());
    if (an && neu.length === n) toast('Deine Woche steht');
    zeichne();
  }
  const vorschlag = tage.length < n ? vorschlagTage(p) : null;
  return h('section', { class: 'block', id: 'trainingstage' }, h('h2', { text: 'Deine Trainingstage' }),
    h('p', { class: 'leise klein', text: 'Wähle ' + n + (n === 1 ? ' Tag' : ' Tage') + ' für dein Training.' }),   // Stufe 4 (07.12.2026): eine Zeile statt drei Sätze
    // Sind alle Tage vergeben, erst einen abwählen, dann einen anderen wählen
    h('div', { class: 'optionen' }, WOCHENTAGE.map((w, i) => h('label', null,
      h('input', { type: 'checkbox', checked: tage.includes(i), disabled: voll && !tage.includes(i), 'aria-label': w, onchange: (e) => setze(i, e.target.checked) }), h('span', { text: w.slice(0, 2) })))),
    tage.length && tage.length < n ? h('p', { class: 'klein', text: 'Noch ' + (n - tage.length) + (n - tage.length === 1 ? ' Tag' : ' Tage') + ' wählen, dann hat jeder Trainingstag seinen Platz.' }) : null,
    vorschlag && vorschlag.length ? h('button', { class: tage.length ? 'knopf' : 'knopf haupt', type: 'button', onclick: () => { speicher.schreib('dk_tage_' + p.id, vorschlag); toast('Deine Woche steht'); zeichne(); },   // Stufe 4: solange noch kein Tag gewählt ist, ist das der eine Hauptknopf
      text: 'Vorschlag nehmen: ' + vorschlag.map((i) => WOCHENTAGE[i].slice(0, 2)).join(', ') }) : null,
    tage.length > n ? h('p', { class: 'klein', text: 'Du hast mehr Tage gewählt, als dein Plan hat. Die letzten bleiben frei.' }) : null,
    nah.length ? h('p', { class: 'klein', text: 'Tipp: ' + nah.join(', ') + ' trainieren dieselben großen Muskeln. Besser einen Tag Pause dazwischen.' }) : null,
    tage.length ? h('ul', { class: 'klein' }, tage.slice(0, n).map((i, k) => h('li', null, h('b', { text: WOCHENTAGE[i] + ': ' }), 'Training ' + (k + 1) + ' · ' + p.t[k].n))) : null);
}

/* ---------- Plan ---------- */
function ansichtPlan() {
  const p = S.plan, jetzt = aktuelleWoche(p);
  const teile = [kopf([ZIEL[p.z] || p.z, p.l ? 'Level ' + p.l : '', p.s].filter(Boolean).join(' · '), 'Dein Plan')];
  teile.push(planBlick(p, jetzt));
  if (p.ki) teile.push(h('section', { class: 'block' }, h('h2', { text: 'Vom Coach' }), h('p', { class: 'ki-text', text: p.ki })));
  // Reihenfolge (02.01.2027): Trainingstage, was wichtig ist, dann die Trainings (heutiges offen), zuletzt Wochen und Steigerung
  teile.push(trainingstageBlock(p));
  if (p.h && p.h.length) teile.push(h('section', { class: 'block' }, h('h2', { text: 'Wichtig für dich' }), h('ul', null, p.h.map((x) => h('li', { text: x })))));
  if (p.sh || (p.ab && p.ab.length) || (p.ar && p.ar.length)) teile.push(h('section', { class: 'block' }, h('h2', { text: 'Sicherheit' }),
    p.sh ? h('p', { text: p.sh }) : null,
    p.ab && p.ab.length ? h('div', null, h('b', { class: 'klein', text: 'Sofort aufhören bei:' }), h('ul', { class: 'klein' }, p.ab.map((x) => h('li', { text: x })))) : null,
    (p.ar || []).map((r) => h('p', { class: 'klein' }, h('b', { text: r.t + ': ' }), r.x))));
  const heuteTi = tagFuer(p, heuteIndex()), offenTi = heuteTi >= 0 ? heuteTi : (naechstesTraining(p, heuteIndex()) || { ti: 0 }).ti;
  p.t.forEach((t, ti) => teile.push(tagBlock(p, t, ti, ti === offenTi, ti === heuteTi)));
  if ((p.w && p.w.length) || p.pr || p.dl) teile.push(h('section', { class: 'block' }, h('h2', { text: 'Wochen' }),
    p.w && p.w.length ? h('div', { class: 'wochen' }, p.w.map((ph, i) => h('div', { class: 'woche ' + (PHASE[ph] || PHASE.a)[0] + (i === jetzt ? ' jetzt' : ''), 'aria-current': i === jetzt ? 'step' : null },
      h('b', { text: 'W' + (i + 1) }), h('small', { text: (PHASE[ph] || PHASE.a)[1] })))) : null,
    p.pr ? h('div', { class: 'stapel' }, h('h3', { text: 'So steigerst du' }), h('p', { text: steigerText(p) })) : null,
    p.dl ? h('p', { class: 'klein' }, h('b', { text: 'Entlastungswoche: ' }), p.dl) : null));
  if (Array.isArray(p.wh) && p.wh.length) teile.push(h('section', { class: 'block wenn-hakt' }, h('h2', { text: 'Wenn es hakt' }), h('ul', null, p.wh.slice(0, 3).map((t) => h('li', { text: t })))));   // A-Lizenz B46: Wenn-dann-Sätze aus dem Plan
  teile.push(h('p', { class: 'leise klein', text: 'Plan vom ' + new Date(p.d || p.importiert).toLocaleDateString('de-DE') + '. Gespeichert auf diesem Handy, läuft auch ohne Internet. Neuer Link von Devin = neuer Stand.' }));
  return teile;
}
// Tagesplan (24.11.2026): „Diese Einheit starten“ sitzt neben Titel und Dauer; die kompakte Tabelle bleibt (auf schmalen Handys geordnete Übungszeilen, Werte mit Einheit).
// Reserve (RIR) erklärt ein Tipp auf die Spaltenüberschrift in einem Satz.
const RIR_SATZ = 'Reserve (RIR) heißt: So viele Wiederholungen würdest du am Ende des Satzes noch schaffen. RIR 2 heißt also aufhören, wenn noch zwei gehen würden.';
function rirKnopf(ziel) {
  return h('button', { class: 'rir-knopf', type: 'button', 'aria-expanded': 'false', 'aria-controls': ziel, onclick: (e) => {
    const b = e.currentTarget, el = document.getElementById(ziel), an = b.getAttribute('aria-expanded') !== 'true';
    document.querySelectorAll('.rir-knopf[aria-controls="' + ziel + '"]').forEach((x) => x.setAttribute('aria-expanded', String(an)));
    if (el) el.hidden = !an;
  } }, 'Reserve', h('span', { class: 'rir-i', 'aria-hidden': 'true', text: '?' }));
}
// Plan-Seite (26.12.2026, Devin: „dass die Trainingspläne gut aussehen“): oben der Plan auf einen Blick, je Training ein 3D-Muskelbild von vorn und hinten
// und je Übung eine Karte mit Bild. Die Muskelbilder malt dieselbe unsichtbare Bühne wie die kleinen Übungsbilder (buehne.js, standbilder).
const MUSKEL_GRUPPE = [['Brust', ['brust']], ['Rücken', ['lat', 'oberer_ruecken', 'trapez', 'unterer_ruecken']], ['Schultern', ['schulter_vorne', 'schulter_seite', 'schulter_hinten']], ['Arme', ['bizeps', 'trizeps', 'unterarme']],
  ['Bauch', ['bauch', 'seitlicher_rumpf']], ['Beine', ['quadrizeps', 'beinbeuger', 'adduktoren', 'abduktoren']], ['Po', ['gesaess']], ['Waden', ['waden']], ['Nacken', ['nacken']]];
const tagMuskeln = (t) => [...new Set(t.u.flatMap((roh) => uebung(roh).d.m || []))];
const muskelGruppen = (m) => MUSKEL_GRUPPE.filter((g) => g[1].some((x) => m.includes(x))).map((g) => g[0]);
function muskelBildDaten(id) { const [, seite, m] = id.split('|'); return { a: { vorlage: 'besondere', optionen: { art: 'muskelbild', hinten: seite === 'h' } }, m: m.split(',').filter(Boolean) }; }
function planBlick(p, jetzt) {
  const w = p.w || [], m = p.t.map((t) => t.m).filter(Boolean), min = Math.min(...m), max = Math.max(...m), n = p.t.length;
  const wert = (zahl, wort) => h('div', null, h('b', { text: zahl }), h('span', { text: wort }));
  return h('section', { class: 'block plan-blick', 'aria-label': 'Dein Plan auf einen Blick' },
    h('div', { class: 'pb-werte' }, wert(n + '×', 'pro Woche'), m.length ? wert(min === max ? '' + min : min + '–' + max, 'Minuten') : null, w.length ? wert('' + w.length, w.length === 1 ? 'Woche' : 'Wochen') : null),
    w.length > 1 ? h('div', { class: 'pb-wochen' }, h('div', { class: 'pb-balken', 'aria-hidden': 'true' }, w.map((ph, i) => h('i', { class: (PHASE[ph] || PHASE.a)[0] + (i < jetzt ? ' war' : i === jetzt ? ' jetzt' : '') }))),
      h('p', null, h('b', { text: 'Woche ' + (jetzt + 1) + ' von ' + w.length }), ' · ' + (PHASE[w[jetzt]] || PHASE.a)[1] + ': ' + (PHASE[w[jetzt]] || PHASE.a)[2])) : null);
}
const PLAN_OFFEN = {};   // auf- oder zugeklappt, solange die App offen ist
function tagBlock(p, t, ti, offen, istHeute) {
  const mitRir = t.u.some((roh) => uebung(roh).rir), rirId = 'rir-' + (ti + 1), m = tagMuskeln(t), gruppen = muskelGruppen(m), bild = (seite) => h('span', { 'data-vorschau': 'tag|' + seite + '|' + m.join(',') });
  const schl = p.id + '|' + ti, auf = schl in PLAN_OFFEN ? PLAN_OFFEN[schl] : offen;
  return h('details', { class: 'block plan-tag kd-training', id: 'tag-' + (ti + 1), open: !!auf, 'aria-labelledby': 'tag-name-' + (ti + 1), ontoggle: (e) => { PLAN_OFFEN[schl] = e.currentTarget.open; } },
    h('summary', null, h('span', { class: 'nr', text: 'Training ' + (ti + 1) + (istHeute ? ' · heute' : '') }), h('b', { id: 'tag-name-' + (ti + 1), role: 'heading', 'aria-level': '2', text: t.n }),
      h('small', { class: 'zahl', text: (t.m ? 'ca. ' + t.m + ' min · ' : '') + t.u.length + (t.u.length === 1 ? ' Übung' : ' Übungen') })),
    h('div', { class: 'pt-kopf' + (m.length ? '' : ' ohne-bild') },
      m.length ? h('div', { class: 'pt-bild', role: 'img', 'aria-label': 'Diese Muskeln trainierst du: ' + gruppen.join(', ') }, bild('v'), bild('h')) : null,
      h('div', { class: 'pt-text' },
        gruppen.length ? h('p', { class: 'pt-muskeln', 'aria-hidden': 'true' }, gruppen.map((g) => h('span', { text: g }))) : null),
      h('div', { class: 'tag-start' }, startKnopf(p, ti, 'Diese Einheit starten'))),
    ausdauerBlock(p, t),
    aufwaermen(t),
    h('ol', { class: 'pt-liste' }, t.u.map((roh) => {
      const u = uebung(roh), sek = istSek(u), pausiert = Schutz.pausiert(u.id, p);
      return h('li', { class: 'pt-uebung' + (pausiert ? ' pausiert' : '') },
        mini3d(u),
        h('div', { class: 'pt-ueb-text' }, h('button', { class: 'ueb-name', type: 'button', 'aria-haspopup': 'dialog', onclick: () => oeffneUebung(u, ti), text: anzeigeName(u) }),
          h('dl', { class: 'kd-werte zahl' }, [['Sätze × ' + (sek ? 'Zeit' : 'Wdh'), satzZahl(p, u) + ' × ' + bereich(u.wdh, sek ? 'sek' : '')], ['Pause', u.pause.length ? pauseText(u) : '–'], ['Reserve', u.rir ? bereich(u.rir) + ' Wdh' : '–']].map(([k, w]) => h('div', null, h('dt', { text: k }), h('dd', { text: w })))),
          pausiert ? h('div', { class: 'notiz', text: 'Pausiert wegen deiner verletzten Stelle' }) : null,
          u.notiz ? h('div', { class: 'notiz', text: u.notiz }) : null, angepasstBlock(angepasst(p, u), true), fuerDichBlock(u, true)));
    })),
    mitRir ? h('div', { class: 'rir-mobil immer' }, rirKnopf(rirId)) : null,
    mitRir ? h('p', { class: 'rir-satz klein', id: rirId, hidden: true, text: RIR_SATZ }) : null);   // Kunden-Test 23.11.2026: „Was heißt Reserve?“
}

/* ---------- Übungen ---------- */
/* ---------- Lieblinge (08.12.2026, knoepfe.js): Herz an einer Übung, je Plan auf diesem Handy gespeichert (dk_lieblinge_<Plan>). „Alles löschen“ nimmt sie mit. ---------- */
const liebKey = (p) => 'dk_lieblinge_' + (p && p.id ? p.id : 'beispiel');
const liebId = (u) => String(u.id) + (UEBUNGEN[u.id] ? '' : '|' + u.name);
const liebListe = (p) => { const l = speicher.lies(liebKey(p), []); return Array.isArray(l) ? l.filter((x) => typeof x === 'string') : []; };
const istLiebling = (p, u) => liebListe(p).indexOf(liebId(u)) >= 0;
let LIEB_NEU = null;   // die Übungsliste zählt neu, wenn ein Herz wechselt (auch aus dem Blatt)
// text: [aus, an] zeigt ein Wort neben dem Herz (Blatt); ohne text nur das Herz (Liste). Herzen derselben Übung zeigen überall dasselbe.
function herzKnopf(p, u, text) {
  return KN.herz({ an: istLiebling(p, u), name: anzeigeName(u), schluessel: liebKey(p) + '/' + liebId(u), text, wechsel: (an) => {
    const id = liebId(u), neu = liebListe(p).filter((x) => x !== id).concat(an ? [id] : []).slice(-300);
    if (!speicher.schreib(liebKey(p), neu)) { toast('Das ließ sich auf diesem Handy nicht speichern (Speicher voll oder gesperrt).'); return false; }
    if (LIEB_NEU) LIEB_NEU(an);
    return true;
  } });
}
function ansichtUebungen() {
  const p = S.plan, gesehen = new Set(), liste = [];
  p.t.forEach((t) => t.u.forEach((roh) => { const k = roh.i + (roh.nm || ''); if (!gesehen.has(k)) { gesehen.add(k); liste.push(uebung(roh)); } }));
  const lieb = () => liste.filter((u) => istLiebling(p, u)), nur = !!S.nurLieb && lieb().length > 0, bleib = () => { const y = window.scrollY; zeichne(); window.scrollTo(0, y); };
  const filter = h('button', { class: 'knopf klein kn-filter kd-filter', type: 'button', 'aria-pressed': String(nur), onclick: () => { if (!lieb().length) { toast('Noch kein Liebling. Tippe bei einer Übung auf das Herz.'); return; } S.nurLieb = !nur; bleib(); } });
  // Der Knopf ist immer da (grau ohne Lieblinge): So rutscht die Liste nicht unter dem Finger weg, wenn das erste Herz gesetzt wird.
  const filterNeu = () => { const n = lieb().length; filter.setAttribute('aria-disabled', String(!n)); filter.textContent = 'Nur Lieblinge (' + n + ')'; };
  filterNeu();
  LIEB_NEU = (an) => { filterNeu(); if (nur && !an && S.ansicht === 'uebungen') setTimeout(() => { if (S.ansicht === 'uebungen') bleib(); }, 320); };   // in „Nur Lieblinge“: die Übung geht nach dem Pop aus der Liste
  return [h('div', { class: 'plan-kopf' }, h('h1', { text: 'Übungen' }), h('p', { class: 'leise', text: 'Wähl eine Übung: Coach DK zeigt und erklärt sie dir in 3D.' })),
    filter,
    // Karte → Detail (08.12.2026): Antippen lässt das Vorschaubild in die Bildfläche des Blatts wachsen (oeffneUebung, dritter Wert). Das Blatt liegt über der Liste, zurück landet man an derselben Stelle.
    h('div', { class: 'stapel' }, (nur ? lieb() : liste).map((u) => h('div', { class: 'kn-zeile' },
      h('button', { class: 'eintrag mit3d', type: 'button', 'aria-haspopup': 'dialog', onclick: (e) => oeffneUebung(u, undefined, e.currentTarget.querySelector('.mini3d img')) },
        h('span', { class: 'mini3d' + (u.d.a ? '' : ' ohne'), 'aria-hidden': 'true', 'data-vorschau': u.d.a ? u.id : '' }, u.d.a ? '' : '–'),
        h('b', { text: anzeigeName(u) }),
        h('span', { class: 'leise klein', text: (u.d.m || []).map((m) => MUSKEL[m] || m).join(', ') || 'Eigene Übung' })),
      herzKnopf(p, u))))];
}

/* ---------- Infos ---------- */
// Als App aufs Handy (26.12.2026): Geräte-Erkennung, System-Dialog und bebilderte Schritte stehen in installieren.js. Hier nur, wo die Karte erscheint.
// „beforeinstallprompt“ zeichnet nicht mehr die ganze Seite neu: Es tauscht nur die Karte aus, die Startseite springt nicht.
const installKarte = (ohneTitel) => Installieren.karte(ohneTitel);
// Töne und Vibration (10.11.2026): an- und ausschalten, nur auf diesem Handy
function gefuehlBlock() {
  const G = window.DKGefuehl;
  if (!G) return null;
  // Schalter (08.12.2026, knoepfe.js): zeigt, was wirklich gespeichert ist (nach dem Setzen neu gelesen). Ließ es sich nicht speichern, bleibt der alte Stand mit Erklärung.
  const schalter = (titel, lies, setzen) => KN.schalter({ titel, an: lies(), setzen: (an) => { setzen(an); return lies(); },
    fehlerText: 'Das ließ sich auf diesem Handy nicht speichern (Speicher voll oder gesperrt). Es bleibt, wie es war.' });
  return h('section', { class: 'block' }, h('h2', { text: 'Töne und Vibration' }),
    h('p', { class: 'leise klein', text: 'Applaus: kurz nach jeder Übung, lang, wenn dein Training geschafft ist oder du einen Rekord aufstellst. Dazu ein Signal, wenn die Pause vorbei ist. Sonst bleibt es leise: Beim Antippen siehst du es (der Knopf wird größer und heller). Steht dein Handy auf lautlos, bleibt es still.' }),
    G.iphoneKlopfen ? h('p', { class: 'leise klein', text: 'Auf dem iPhone spürst du ab iOS 18 ein kurzes Klopfen, wenn du etwas antippst.' }) : null,
    h('div', { class: 'kn-schalter-liste' }, schalter('Töne', G.ton, G.setzeTon), schalter('Vibration', G.vibration, G.setzeVibration)),
    h('div', { class: 'reihe' }, h('button', { class: 'knopf klein', type: 'button', onclick: () => { G.spiel('geschafft'); konfetti('gross'); }, text: 'Probe: Training geschafft' })));
}
// Farbwelt mit einem Tipp (18.11.2026): dieselben Farbwelten wie der runde Knopf oben rechts, hier zum direkten Antippen (antippen.js → window.dkFarbe)
function farbBlock() {
  const F = window.dkFarbe; if (!F) return null;
  return h('section', { class: 'block farb-block' }, h('h2', { text: 'Farbwelt' }),
    h('p', { class: 'leise klein', text: 'Antippen und sofort sehen. Oder oben rechts auf den runden Knopf tippen: Jeder Tipp zeigt die nächste.' }),
    h('div', { class: 'farb-wahl' }, F.welten.map(([w, n]) => h('button', { class: 'farb-eintrag', type: 'button', 'aria-pressed': F.jetzt() === w ? 'true' : 'false', onclick: () => { if (F.jetzt() !== w) F.setzen(w); } },
      h('i', { class: 'look-probe ' + w, 'aria-hidden': 'true' }), h('span', { text: n })))));
}
function ansichtInfo() {
  const p = S.plan, ko = aktivesKonto(), mitZugang = ko && ko.id === p.id;
  const plaene = Object.values(speicher.lies('dk_plaene', {}));
  return [h('div', { class: 'plan-kopf' }, h('h1', { text: 'Infos' })),
    codeLeiste(mitZugang ? 'zugang' : ''),   // Code-Leiste auch unter Infos (07.11.2026): neuer Code oder neuester Plan
    mitZugang ? h('section', { class: 'block' }, h('h2', { text: 'Dein Zugang' }),
      h('p', { class: 'klein', text: 'Eingeloggt als ' + (ko.n || 'Kunde') + (ko.bis ? ' · bis ' + datumDe(ko.bis) + (tageBis(ko) >= 0 ? ' (noch ' + tageBis(ko) + (tageBis(ko) === 1 ? ' Tag)' : ' Tage)') : '') : ' · ohne Ablauf') }),
      h('p', { class: 'leise klein', text: 'Neuer Link von Devin? Einfach öffnen, der Code ist gespeichert. In der App vom Home-Bildschirm: Nachricht kopieren und hier einfügen.' }),
      einfuegenBlock('Neuen Link einfügen'),
      ko.code && KONTAKT.briefkasten ? h('button', { class: 'knopf klein', type: 'button', text: 'Nach neuem Plan suchen', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; b.textContent = 'Suche …'; const r = await zugangPruefen(true); if (r === 'neu') { toast('Neuer Stand von Devin ist da'); return; } if (r === 'aus') return; b.disabled = false; b.textContent = 'Nach neuem Plan suchen'; toast(r === 'bis' ? 'Dein Zugang ist aktualisiert.' : r === 'aktuell' || r === 'unbekannt' ? 'Dein Plan ist aktuell.' : r === 'erneuert' ? CODE_TEXTE.erneuert : r === 'offline' || r === 'netz' ? 'Keine Verbindung. Bitte mit Internet nochmal.' : 'Gerade nicht möglich. Bitte später nochmal.'); } }) : null,
      h('button', { class: 'knopf klein', type: 'button', onclick: abmelden, text: 'Abmelden' })) : null,
    feedbackBlock(),   // Feedback an Devin (20.11.2026)
    h('section', { class: 'block' }, h('h2', { text: 'Kurze Tour' }), h('p', { class: 'leise klein', text: 'Zeigt dir in ' + (['null', 'einem', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht'][TOUR.length] || TOUR.length) + ' Schritten, wo was ist.' }),   // Reparatur 09.12.2026 (Nr. 11): die Zahl kommt aus der Tour (vier Schritte), stand fest auf „sechs“
      h('button', { class: 'knopf klein', type: 'button', text: 'Tour nochmal ansehen', onclick: () => { try { localStorage.removeItem(TOUR_KEY); } catch (e) { /* egal */ } TOUR_GEPLANT = false; geh('heute'); } })),
    installKarte(),
    gefuehlBlock(),
    farbBlock(),
    h('section', { class: 'block' }, h('h2', { text: 'Begriffe' }),
      // QA 25.11.2026 (Rolle 02, Anfängerin): „Sätze“, „Wdh“ und die Aufteilung standen im Plan, waren aber nirgends erklärt
      h('p', { class: 'klein', text: 'Satz: eine Runde einer Übung am Stück. 3 Sätze heißt: Übung machen, Pause, das Ganze noch zweimal.' }),
      h('p', { class: 'klein', text: 'Wdh (Wiederholungen): wie oft du die Bewegung in einem Satz machst. 10–15 Wdh heißt: mindestens 10, höchstens 15.' }),
      h('p', { class: 'klein', text: 'Aufteilung: Ganzkörper trainiert jedes Mal den ganzen Körper. Oberkörper/Unterkörper wechselt zwischen oben und Beinen. Push/Pull/Beine heißt Drücken (Brust, Schultern, Trizeps), Ziehen (Rücken, Bizeps) und Beine an eigenen Tagen.' }),
      h('p', { class: 'klein', text: 'Reserve (RIR): Wiederholungen, die du am Ende des Satzes noch schaffen würdest. RIR 2 heißt: aufhören, wenn noch zwei gehen würden.' }),
      h('p', { class: 'klein', text: 'Pause: Zeit zwischen zwei Sätzen. Im Training läuft sie als Ring und geht danach von selbst weiter.' }),
      h('p', { class: 'klein', text: 'Coach DK erklärt: Knopf auf jeder 3D-Figur. Die Figur hält an der wichtigen Stelle an und zeigt dir, worauf du achten musst.' })),
    h('section', { class: 'block' }, h('h2', { text: 'Gespeichert' }),
      h('p', { class: 'klein leise', text: 'Plan vom ' + new Date(p.d || p.importiert).toLocaleDateString('de-DE') + ' · nur auf diesem Handy · Übungsdaten Stand ' + new Date(STAND).toLocaleDateString('de-DE') }),
      plaene.length > 1 ? h('div', { class: 'reihe' }, plaene.map((x) => h('button', { class: 'knopf klein', type: 'button', onclick: () => {
        speicher.schreib('dk_aktiv', x.id); if (konten()[x.id]) speicher.schreib('dk_konto', x.id); S.tagWahl = null; zeichne();
      }, text: (x.id === p.id ? '✓ ' : '') + (x.n || 'Plan') + (x.s ? ' · ' + x.s : '') }))) : null,
      !mitZugang ? einfuegenBlock('Neuen Link einfügen') : null,
      !mitZugang ? h('button', { class: 'knopf klein', type: 'button', onclick: planLoeschen, text: 'Diesen Plan vom Handy löschen' }) : null),
    datenBlock(),
    infoUeber()];
}
// Abmelden: Zugang, Plan und Analyse-Entwurf gehen vom Handy (Devin kann jederzeit einen neuen Link schicken)
const TAGEBUCH = ['dk_gewichte_', 'dk_gesund_', 'dk_essen_', 'dk_lieblinge_', 'dk_flamme_'];   // Gewichtsverlauf, Wochen-Check, Essen, Lieblinge, Flamme: je Plan-ID (25.12.2026)
function abmelden(e) {
  const b = e.currentTarget;
  if (!b.dataset.sicher) { b.dataset.sicher = '1'; b.textContent = 'Wirklich abmelden? Nochmal tippen'; return; }
  const ko = aktivesKonto(), alle = konten(), plaene = speicher.lies('dk_plaene', {});
  delete alle[ko.id]; delete plaene[ko.id];
  speicher.schreib('dk_konten', alle); speicher.schreib('dk_plaene', plaene); speicher.schreib(entwurfKey(ko), null);
  // Zweites Konto auf dem Handy (25.12.2026): Verlauf, Statistik, Bestwerte und Punkte gelten fürs ganze Handy. Solange noch ein Konto da ist, bleiben sie stehen
  // (vorher verlor das andere Konto alles); aus dem Verlauf gehen nur die Trainings dieses Kontos.
  const nochEins = Object.keys(alle).length > 0;
  if (!nochEins) speicher.schreib(LAUF_OFFEN_KEY, null); speicher.schreib(VERLAUF_KEY, nochEins ? verlaufListe().filter((x) => x && x.p !== ko.id && x.plan !== ko.id) : null); speicher.schreib('dk_tage_' + ko.id, null); speicher.schreib('dk_ziel_' + ko.id, null); if (LAUF) laufSchliessen(); partnerLoesen('beenden');   // der nächste auf diesem Handy soll nichts davon sehen
  if (!nochEins) speicher.schreib(Statistik.SCHLUESSEL, null);   // Dein Fortschritt geht mit (wie der Verlauf)
  speicher.schreib(FRAGE_MAIL_KEY, null); speicher.schreib(LAUF_GESENDET_KEY, null); Support.vergessen();   // Adresse für Antworten und „schon gesendet“ gehen mit (23.11.2026)
  // 25.11.2026 (App-Store-Prüfung Punkt 8): Bestwerte und Gym-Punkte gehen mit wie Verlauf und Statistik, ebenso alles, was an diesem Konto hängt
  // (Gewicht unter Status, eigene Figur, Figur-Wahl, getauschte Übungen, Haken von heute). Vorher blieben sie und der Nächste auf dem Handy sah sie.
  if (!nochEins) { speicher.schreib(Bestleistung.SCHLUESSEL, null); speicher.schreib(Spiel.SCHLUESSEL, null); speicher.schreib('dk_defi_ort', null); }
  CoachRaum.weg();
  // dk_verletzung, dk_tagescheck und dk_es_schutz bleiben: Sie gelten nur für diesen Plan und sollen durch Ab- und Anmelden nicht verschwinden (Schutz)
  ['dk_gewicht_', 'dk_figur_', 'dk_meine_figur_', 'dk_tausch_', ...TAGEBUCH].forEach((v) => speicher.schreib(v + ko.id, null));
  schluesselWeg(localStorage, (k) => k.indexOf('dk_erledigt_' + ko.id + '_') === 0);
  // Klarer (02.12.2026, Abmeldefehler live): Danach kam „Dein Beispielplan“, weil der gespeicherte Beispielplan der erste übrige Plan war (dk_aktiv und
  // aktiverPlan nehmen dann ihn), und die alte Login-Meldung stand noch da. Jetzt geht das Beispiel mit (über „Beispieltraining ansehen“ jederzeit neu),
  // alte Code-Meldungen und Hinweise verschwinden, und die Startseite kommt sofort.
  delete plaene.beispiel; speicher.schreib('dk_plaene', plaene);
  schluesselWeg(localStorage, (k) => k.indexOf('dk_erledigt_beispiel_') === 0 || k === 'dk_tausch_beispiel');
  speicher.schreib('dk_konto', Object.keys(alle)[0] || null); speicher.schreib('dk_aktiv', Object.keys(alle).find((id) => plaene[id]) || Object.keys(plaene)[0] || null);
  // Safari am iPhone behält den Link (#c=…, #z=…) in der Adresse: Neuladen oder die Zurück-Taste sollen nicht von selbst wieder einloggen (siehe codeLinkEinlesen)
  if (ko.code) pruefsummeVon('dk-abgemeldet|', K.appCodeNormal(ko.code)).then((s) => speicher.schreib('dk_abgemeldet', [s].concat((speicher.lies('dk_abgemeldet', []) || []).filter((x) => x !== s)).slice(0, 10))).catch(() => {});
  adresseLeeren();
  S.codeLink = null; S.codeFehler = null; S.codeFehlerGezeigt = null; S.laedt = false; S.wartet = null; speicher.schreib('dk_wartet', null);
  document.querySelectorAll('.toast').forEach((x) => x.remove());
  EN = null; S.tagWahl = null; S.vorschau = null; S.ansicht = 'heute'; zeichne(); window.scrollTo(0, 0);
  toast(nochEins ? 'Abgemeldet. Jetzt ist das andere Konto offen.' : 'Du bist abgemeldet.');
}
/* ---------- Deine Daten (25.11.2026, App-Store-Prüfung Punkt 8) ----------
   Alles, was die Kunden-App speichert, liegt unter Schlüsseln mit „dk_“ im Speicher dieses Browsers (die DK Akademie nutzt „dkakademie_“ und bleibt).
   „Alle Daten auf diesem Handy löschen“ nimmt alle davon weg, auch Einstellungen, und startet die App neu. Die App-Dateien für offline (Cache) bleiben,
   darin steht nichts Persönliches. Was Devin hat (Mails, Trainer-Seite, verschlüsselter Plan im Code-Briefkasten), löscht nur er: dafür die fertige Mail. */
function schluesselWeg(sp, passt) {
  try { const weg = []; for (let i = 0; i < sp.length; i++) { const k = sp.key(i); if (k && passt(k)) weg.push(k); } weg.forEach((k) => sp.removeItem(k)); } catch (e) { /* gesperrter Speicher: dann gibt es auch nichts zu löschen */ }
}
function loeschMail(ko) {
  const z = ['Hi Devin,', '', 'bitte lösche alle Daten, die du von mir gespeichert hast (Analyse, Gesundheits-Check, Trainings, Nachrichten, Plan und Zugang), und bestätige mir kurz die Löschung.', ''];
  if (ko && ko.n) z.push('Name im Plan: ' + ko.n);
  if (ko && ko.id) z.push('Kundennummer: ' + ko.id);
  z.push('', 'Danke!');
  return 'mailto:' + KONTAKT.mail + '?subject=' + encodeURIComponent('Bitte meine Daten löschen') + '&body=' + encodeURIComponent(z.join('\r\n'));
}
function datenBlock() {
  const ko = aktivesKonto();
  return h('section', { class: 'block' }, h('h2', { text: 'Deine Daten' }),
    h('p', { class: 'leise klein', text: 'Auf diesem Handy: Plan, Code, Trainings, Statistik, Bestwerte, Punkte, Flamme mit Tagesaufgaben, Figur, Gewicht, Analyse-Entwurf und Einstellungen. Abmelden nimmt deinen Zugang mit allem, was dazu gehört. „Alle Daten löschen“ nimmt wirklich alles weg.' }),
    h('p', { class: 'leise klein', text: 'Bei Devin liegt nur, was du ihm selbst geschickt hast, und dein Plan. Das löscht er, wenn du ihn darum bittest.' }),
    h('div', { class: 'reihe' },
      h('button', { class: 'knopf klein', type: 'button', onclick: allesLoeschen, text: 'Alle Daten auf diesem Handy löschen' }),
      // 28.11.2026: mit Kunden-Eingang direkt an Devin (wie „Interesse“ oder „Code verloren“), sonst fertige Mail
      KONTAKT.mail && KONTAKT.eingang ? h('button', { class: 'knopf klein', type: 'button', text: 'Löschung bei Devin anfragen',
        onclick: () => nachrichtBlatt({ wort: 'Bitte meine Daten löschen', titel: 'Löschung bei Devin anfragen', text: 'Devin löscht alles, was er von dir hat (Analyse, Gesundheits-Check, Trainings, Nachrichten, Plan und Zugang), und bestätigt es dir per E-Mail.' }) })
      : KONTAKT.mail ? h('a', { class: 'knopf klein', href: loeschMail(ko), text: 'Löschung bei Devin anfragen' }) : null),
    KONTAKT.rechtliches ? h('p', { class: 'klein' }, h('a', { href: 'datenschutz/', text: 'Mehr dazu in der Datenschutzerklärung' })) : null);
}
function allesLoeschen(e) {
  const b = e.currentTarget;
  if (!b.dataset.sicher) { b.dataset.sicher = '1'; b.textContent = 'Wirklich alles löschen? Nochmal tippen'; return; }
  partnerLoesen('beenden'); if (LAUF) { LAUF = null; wach(false); }
  CoachRaum.leiste(null);   // sonst legt die Erinnerung beim Neuladen gleich wieder etwas an
  schluesselWeg(localStorage, (k) => k.indexOf('dk_') === 0);
  schluesselWeg(sessionStorage, (k) => k.indexOf('dk_') === 0);
  try { sessionStorage.setItem('dk_geloescht', '1'); } catch (x) { /* dann ohne Hinweis */ }
  location.replace(location.pathname);   // frisch starten: kein Rest im Arbeitsspeicher, die Startseite erscheint
}
function planLoeschen(e) {
  const b = e.currentTarget;
  if (!b.dataset.sicher) { b.dataset.sicher = '1'; b.textContent = 'Wirklich löschen? Nochmal tippen'; return; }
  const plaene = speicher.lies('dk_plaene', {}); delete plaene[S.plan.id]; speicher.schreib('dk_plaene', plaene); speicher.schreib('dk_ziel_' + S.plan.id, null);
  ['dk_gewicht_', ...TAGEBUCH].forEach((v) => speicher.schreib(v + S.plan.id, null));
  speicher.schreib('dk_aktiv', Object.keys(plaene)[0] || null); S.tagWahl = null; zeichne();
}

/* ---------- 3D ---------- */
let modul3d = null;
// Den echten Körper gleich mitladen (Texturen inklusive); klappt das nicht, zeigt die Bühne die gebaute Figur
/* Schneller da (31.12.2026, Rückmeldung „die 3D-Übung auf der Startseite lädt 10 bis 15 Sekunden“): Alle Dateien der Figur gleichzeitig holen. Vorher kam eine nach der anderen
   (figur.js, dann three.js, dann der Körper, dann die Haut). Hier wird nur geholt, nichts ausgeführt. Liefert ein Versprechen, wenn alle da sind (auch bei Fehlern: Dann lädt der normale Weg wie bisher).
   fortschritt(0 … 1) nach Größe. sacht: mit niedrigem Vorrang (Vorladen auf der Startseite), damit Bilder und Seite zuerst kommen */
const DATEIEN_3D = [['figur.js', 67], ['bewegungen.js', 230], ['figur-modell.js', 67], ['einleitung.js', 51], ['vendor/three.module.min.js', 163], ['vendor/OrbitControls.js', 6],
  ['koerper.bin', 172], ['koerper-haut.jpg', 136], ['koerper-haut-n.jpg', 182], ['koerper-haar.jpg', 25], ['koerper-augen.jpg', 4]];
let geholt3d = null; const stand3d = { da: 0, sagen: null };
function hole3d(sacht) {
  if (geholt3d) return geholt3d;
  const ges = DATEIEN_3D.reduce((n, d) => n + d[1], 0);
  return (geholt3d = Promise.all(DATEIEN_3D.map(([datei, kb]) => new Promise((ok) => {
    const l = document.createElement('link'), js = datei.endsWith('.js'), fertig = () => { stand3d.da += kb / ges; if (stand3d.sagen) stand3d.sagen(Math.min(1, stand3d.da)); ok(); };
    if (datei === 'koerper.bin') { stand3d.koerper = fetch(datei, sacht ? { priority: 'low' } : {}).then((a) => { if (!a.ok) throw new Error(datei); return a.arrayBuffer(); }); stand3d.koerper.then(fertig, fertig); return; }   // geht direkt an ladeKoerper: Safari lud sie sonst zweimal
    if (js && l.relList && l.relList.supports && !l.relList.supports('modulepreload')) { fetch(datei).then((a) => a.arrayBuffer()).then(fertig, fertig); return; }   // Safari vor 17
    l.rel = js ? 'modulepreload' : 'preload'; if (!js) { l.as = 'image'; l.crossOrigin = 'anonymous'; }
    if (sacht) l.fetchPriority = 'low';
    l.onload = l.onerror = fertig; l.href = datei; document.head.append(l);
  }))));
}
// Startseite, erster Besuch: sobald die Seite selbst steht, die Figur leise vorladen. Der Offline-Speicher (sw.js) holt dieselben Dateien sowieso, er wartet nur so lange (siehe ganz unten).
// Nicht mit Datensparen oder sehr langsamem Netz (dann wie bisher erst beim Antippen) und nicht, wenn der Offline-Speicher schon alles hat
const netz = () => navigator.connection || {};
const vorladen3dGeht = () => !(navigator.serviceWorker && navigator.serviceWorker.controller) && !netz().saveData && !/2g/.test(netz().effectiveType || '') && !figurJetzt().c;
// „Die Seite steht“: alles geladen, oder 2 s nach dem Aufbau. Auf langsamen Leitungen käme die Figur sonst erst nach allen Bildern weiter unten
const seiteSteht = () => new Promise((ok) => { if (document.readyState === 'complete') ok(); else { window.addEventListener('load', () => ok(), { once: true }); setTimeout(ok, 2000); } });
function lade3dNormal() {
  KOPIEN.add('normal'); if (!modul3d) hole3d(false);
  if (!modul3d) modul3d = Promise.all([import('./figur.js'), import('./bewegungen.js'), import('./figur-modell.js').then((m) => m.ladeKoerper(undefined, stand3d.koerper)).catch(() => null)])
    .then(([f, b]) => ({ ...f, ...b }), (e) => { modul3d = null; throw e; });
  return modul3d;
}
/* Figur überall (23.11.2026, Devin: „Der Status, wenn du den einstellst, dein Skin einstellst, siehst du den nicht, wenn du in den Gym gehst … dass es alles so eine Connection hat“):
   Die Figur, die der Kunde unter Status wählt (eigener Charakter oder Skin), zeigt jede 3D-Ansicht der App: Gym, Station, Training ohne Gym, Übungs-Blätter, Vorschaubilder.
   Die 3D-Dateien kommen dann aus charakter/ (eigene Kopie mit der Figur), die normale Kopie lädt gar nicht erst. Lädt die Figur nicht, zeigt die normale Figur die Übung (einmal ein Hinweis).
   KOPIEN merkt sich, welche Kopie schon geladen ist: Braucht eine neue Wahl die andere, lädt die Seite einmal neu (figurGewechselt), so sind am Handy nie zwei Kopien im Speicher. */
const KOPIEN = new Set();
let figur3d = null, figur3dSchl = '';
const figurZiel = () => ({ plan: S.plan, konto: aktivesKonto(), lies: speicher.lies, schreib: speicher.schreib });   // Anschluss für später (Status „Dein Gewicht heute“): gewicht: (speicher.lies('dk_gewicht_' + (S.plan && S.plan.id), null) || {}).kg, figurwahl.eigene nimmt es als Gewicht der eigenen Figur
const figurJetzt = () => Figurwahl.jetzt(figurZiel());
function lade3d() {
  const f = figurJetzt();
  if (!f.c) return lade3dNormal();
  const schl = f.id + ':' + Status.kennung(f.c);
  if (!figur3d || figur3dSchl !== schl) { KOPIEN.add('figur'); figur3dSchl = schl; figur3d = import('./charakter/gym.js').then((m) => m.lade3d(f.c)); }
  return figur3d.catch(() => {
    figur3d = null;
    if (!S.figurFehler) { S.figurFehler = true; toast((f.eigen ? 'Dein Charakter' : f.name) + ' lädt gerade nicht. Die normale Figur zeigt die Übung.'); }
    return lade3dNormal();
  });
}
// Coach DK im Status (coach-3d.js, 31.12.2026): immer Coach DK selbst, auch wenn die Übungen eine eigene Figur zeigen. Dann lädt sein Körper nur, solange der Status offen ist (frei gibt ihn danach wieder her)
async function coach3d() {
  const eigen = !!figurJetzt().c && !KOPIEN.has('normal'); if (!eigen) await lade3dNormal();
  const [F, K, C3] = await Promise.all([import('./figur.js'), import('./figur-modell.js'), import('./coach-3d.js')]);
  if (eigen) await K.ladeKoerper(); if (!K.koerper()) throw new Error('Körper fehlt');
  return { F, K, Coach3D: C3.Coach3D, frei: () => { if (eigen && !KOPIEN.has('normal')) K.koerperFrei(); } };
}
// Nach einer neuen Wahl (Status, Hinweis „Neue Figur von Devin“): Braucht die Figur die andere 3D-Kopie und ist schon eine geladen, lädt die Seite einmal neu und zeigt danach dieselbe Seite
function figurGewechselt(text) {
  const kopie = figurJetzt().c ? 'figur' : 'normal';
  if (KOPIEN.size && !KOPIEN.has(kopie)) {
    try { sessionStorage.setItem('dk_figur_neu', JSON.stringify({ text, ansicht: S.ansicht })); location.reload(); return; } catch (e) { /* ohne sessionStorage geht es ohne Neuladen weiter */ }
  }
  if (kopie === 'figur') import('./charakter/gym.js').then((m) => m.vorladen()).catch(() => {});   // Figur und Gym einmal laden, dann geht es auch ohne Internet
  toast(text);
  try { window.dispatchEvent(new CustomEvent('dk-look', { detail: document.documentElement.dataset.look })); } catch (e) { zeichne(); }   // wie nach der Farbwahl: buehne.js malt die Vorschaubilder neu, die Seite zeichnet sich neu
}
function figurWaehlen(id, name) { Figurwahl.waehlen(figurZiel(), id); figurGewechselt((id === 'eigen' ? 'Dein Charakter' : name) + ' trainiert jetzt überall'); }
function figurHinweis() {
  return Figurwahl.hinweisKarte({ h, f: figurJetzt(),
    ja: () => { Figurwahl.uebernehmen(figurZiel()); figurGewechselt('Deine neue Figur von Devin trainiert jetzt überall'); },
    nein: () => { Figurwahl.behalten(figurZiel()); toast('Deine Figur bleibt'); zeichne(); } });
}
function fotoGross(src) {
  const zu = () => { el.remove(); document.removeEventListener('keydown', taste); };
  const taste = (e) => { if (e.key === 'Escape') zu(); };
  const el = h('div', { class: 'foto-gross', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'So macht’s Devin' },
    h('div', { class: 'zu-reihe' }, h('button', { class: 'zu-rund', type: 'button', 'aria-label': 'Schließen', onclick: zu, text: '✕' })),
    h('img', { src, alt: 'Devin zeigt die Übung', onclick: zu }), h('p', { text: 'So macht’s Devin' }));
  document.body.append(el); document.addEventListener('keydown', taste);
}
// Fotos der Plan-Übungen einmal laden: Der Offline-Speicher behält sie, so sind sie auch ohne Netz im Gym da
function fotosVorladen() {
  if (!S.plan || navigator.onLine === false) return;
  const ko = aktivesKonto();
  if ((ko && ko.c) || figurJetzt().c) setTimeout(() => import('./charakter/gym.js').then((m) => m.vorladen()).catch(() => {}), 3000);   // der eigene Charakter ist auch ohne Internet im Gym dabei
  const pfade = new Set();
  for (const t of S.plan.t || []) for (const x of t.u || []) { const d = UEBUNGEN[x.i]; if (d && d.b) pfade.add(d.b); }
  if (pfade.size) setTimeout(() => pfade.forEach((p) => fetch(p).catch(() => {})), 2500);
}

/* ---------- Blatt von unten (wie in der Trainer-Seite): Übung mit 3D-Figur ---------- */
let BLATT = null;
function oeffneBlatt(titel, unter, inhalt, beimSchliessen) {
  const eintrag = BLATT && BLATT.eintrag;   // Zurück-Taste: ein Eintrag im Verlauf pro offenem Blatt
  schliesseBlatt(true, true);
  const vorher = document.activeElement;
  const hg = h('div', { class: 'blatt-hg', onclick: () => schliesseBlatt() });
  const zu = h('button', { class: 'blatt-zu', type: 'button', 'aria-label': 'Schließen', text: '✕', onclick: () => schliesseBlatt() });
  const griff = h('div', { class: 'blatt-griff', 'aria-hidden': 'true' }, h('i'));
  const kopfEl = h('div', { class: 'blatt-kopf' }, h('h2', { id: 'blatt-titel', text: titel }), zu, unter ? h('div', { class: 'unter', text: unter }) : null);
  const el = h('div', { class: 'blatt', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'blatt-titel' }, griff, kopfEl, h('div', { class: 'blatt-inhalt' }, inhalt));
  document.body.append(hg, el);
  document.body.style.overflow = 'hidden';
  // Geht gerade noch ein Blatt zu (history.back() kommt verzögert), entsteht der Eintrag erst danach: sonst blieb in Safari ein leerer Zurück-Schritt übrig (30.12.2026)
  const b = BLATT = { el, hg, vorher, beimSchliessen, eintrag: !!eintrag }, merken = () => { if (BLATT !== b || b.eintrag) return; b.eintrag = true; history.pushState({ blatt: 1 }, ''); };
  if (ZURUECK_LEISE) { window.addEventListener('popstate', () => setTimeout(merken, 0), { once: true }); setTimeout(merken, 600); } else merken();
  void el.offsetHeight;
  hg.classList.add('offen'); el.classList.add('offen');
  setTimeout(() => { try { zu.focus({ preventScroll: true }); } catch (e) { zu.focus(); } }, 60);
  // Nach unten ziehen schließt
  let start = null, dy = 0;
  const runter = (e) => { start = e.clientY; dy = 0; el.style.transition = 'none'; try { e.target.setPointerCapture(e.pointerId); } catch (x) {} };
  const zieh = (e) => { if (start === null) return; dy = Math.max(0, e.clientY - start); el.style.transform = 'translateY(' + dy + 'px)'; };
  const los = () => { if (start === null) return; start = null; el.style.transition = ''; el.style.transform = ''; if (dy > 90) schliesseBlatt(); };
  [griff, kopfEl].forEach((x) => {
    x.addEventListener('pointerdown', (e) => { if (e.target.closest('.blatt-zu')) return; runter(e); });
    x.addEventListener('pointermove', zieh); x.addEventListener('pointerup', los); x.addEventListener('pointercancel', los);
  });
}
// sofort: ohne Ausblenden; ohneZurueck: der Verlaufseintrag bleibt (neues Blatt übernimmt ihn oder er ist schon weg)
function schliesseBlatt(sofort, ohneZurueck) {
  if (!BLATT) return;
  const b = BLATT; BLATT = null;
  if (b.beimSchliessen) b.beimSchliessen();
  document.body.style.overflow = TM.el ? 'hidden' : '';
  b.el.classList.remove('offen'); b.hg.classList.remove('offen');
  const weg = () => { b.el.remove(); b.hg.remove(); };
  if (sofort) weg(); else setTimeout(weg, 420);
  if (!ohneZurueck && b.eintrag) { ZURUECK_LEISE = true; history.back(); }
  if (b.vorher && b.vorher.isConnected) { try { b.vorher.focus({ preventScroll: true }); } catch (e) {} }
}
// Tastatur bleibt im offenen Fenster (25.12.2026): Tab läuft im Kreis, statt hinter Blatt, Hinweis oder Training zu springen
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const fenster = document.querySelector('.sz-schicht') || (BLATT && BLATT.el) || (GRUPPE && (GRUPPE.el.querySelector('.gp-menue') || GRUPPE.el)) || (TM.el && !TM.klein ? TM.el.querySelector('.tm-frage-schicht') || TM.el : null);
  if (!fenster || !fenster.isConnected) return;
  const ziele = [...fenster.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex="0"]')].filter((x) => !x.disabled && x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
  if (!ziele.length) return;
  const a = document.activeElement, erst = ziele[0], letzt = ziele[ziele.length - 1];
  if (!fenster.contains(a) || (e.shiftKey ? a === erst : a === letzt)) { e.preventDefault(); (e.shiftKey ? letzt : erst).focus(); }
});
let ZURUECK_LEISE = false;
/* Ebenen ohne eigenen Schritt im Verlauf (02.01.2027): „nicht fit“ und die anderen Blätter aus schutz.js, „Frag Mini-Devin“. Die Zurück-Taste verließ dort die App, jetzt schließt sie nur das Blatt.
   Gibt es schon einen Schritt (Training, Blatt), bleibt es bei dem. Geht das Blatt von selbst zu, wartet der Schritt zurück kurz: Öffnet sich dabei etwas Neues, bleibt er stehen. */
function ebene(auf) {
  const st = history.state || {};
  if (auf) { if (!st.ebene && !st.training && !st.blatt && !st.gruppe && !ZURUECK_LEISE) history.pushState({ ...st, ebene: 1 }, ''); return; }
  setTimeout(() => { if (ZURUECK_LEISE || BLATT || LAUF || !(history.state && history.state.ebene) || document.querySelector('.sz-schicht, .mh-tafel')) return; ZURUECK_LEISE = true; history.back(); }, 150);
}
new MutationObserver((l) => { const hat = (liste) => [...liste].some((n) => n.classList && n.classList.contains('sz-schicht')); for (const m of l) { if (hat(m.addedNodes)) ebene(true); else if (hat(m.removedNodes)) ebene(false); } }).observe(document.body, { childList: true });
window.addEventListener('popstate', (ev) => {
  if (ZURUECK_LEISE) { ZURUECK_LEISE = false; return; }
  if (document.querySelector('dialog.wl, dialog.fl')) return;   // Welt und Studio-Flug schließen sich selbst, die Seite darunter bleibt, wie sie ist
  if (document.querySelector('.sz-schicht')) { Schutz.schichtZu(); if (TM.el && LAUF && LAUF.phase !== 'fertig') history.pushState({ training: 1 }, ''); return; }
  if (hilfeZu()) return;
  if (BLATT) { BLATT.eintrag = false; schliesseBlatt(false, true); return; }
  if (GRUPPE) { GRUPPE.zurueck(); if (GRUPPE) history.pushState({ gruppe: 1 }, ''); return; }   // Rundlauf: eine Frage zurück oder einmal nachfragen, nie einfach weg
  // Zurück, während der Raum noch lädt (25.12.2026): wie „Abbrechen“ auf der Ladeanzeige (schließt und räumt auf). Gibt es den Raum noch gar nicht, räumt er sich nach dem Laden selbst weg
  const raumAbbrechen = () => { const b = document.querySelector('.raum .raum-abbrechen'); if (!b) return false; b.click(); return true; };
  if (GYM) { if (GYM.raum) GYM.raum.schliessen(false); else if (!raumAbbrechen()) gymZu(false); return; }
  if (PR) { if (PR.raum) PR.raum.schliessen(false); else if (!raumAbbrechen()) PR.zu(); return; }
  if (TM.el && LAUF && LAUF.phase !== 'fertig') { history.pushState({ training: 1 }, ''); TM.frage = true; timerZeigen(); return; }
  if (seiteAusVerlauf(ev.state)) return;
  if (S.plan && S.plan.id === 'beispiel' && !TM.el && !(ev.state && (ev.state.demo || ev.state.training || ev.state.blatt))) beispielEnde(true);
});
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (!BLATT && GRUPPE && !document.querySelector('.sz-schicht')) GRUPPE.zurueck(); else schliesseBlatt(); });
document.addEventListener('touchstart', () => {}, { passive: true });   // iOS: sonst greift :active (Antipp-Effekt) nicht

// Kleine 3D-Bilder in Blättern und Auswahllisten nachmalen (die Seite selbst malt sie in zeichne)
function vorschauMalen(wurzel) {
  const l = wurzel ? [...wurzel.querySelectorAll('[data-vorschau]')].filter((x) => x.dataset.vorschau && !x.querySelector('img')) : [];
  if (l.length) standbilder(lade3d, l, (id) => UEBUNGEN[id]).catch(() => {});
}
// Ersatzübung erst ansehen, dann nehmen (02.01.2027, Kundenwunsch: „da steht nur eine Übung, aber kein Bild“): Zeile mit 3D-Bild, Tippen öffnet die Übung in 3D
function tauschZeile(a, ansehen) {
  const d = UEBUNGEN[a.i];
  return h('button', { class: 'eintrag mit3d kd-tausch', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': d.n + (a.orig ? ', wie im Plan' : '') + '. In 3D ansehen und wählen', onclick: () => ansehen(a) },
    h('span', { class: 'mini3d' + (d.a ? '' : ' ohne'), 'aria-hidden': 'true', 'data-vorschau': d.a ? a.i : '' }, d.a ? '' : '–'),
    h('b', { text: d.n + (a.orig ? ' (wie im Plan)' : '') }), h('span', { class: 'leise klein', text: (d.m || []).map((m) => MUSKEL[m] || m).join(', ') || 'Ansehen' }));
}
function tauschAnsehen(a, unter, nehmen, zurueck) {
  const d = UEBUNGEN[a.i], b = buehne({ lade3d, fotoGross });
  const abschnitt = (titel, liste) => (liste && liste.length ? h('div', { class: 'blatt-abschnitt' }, h('b', { text: titel }), h('ul', null, liste.map((x) => h('li', { text: x })))) : null);
  oeffneBlatt(d.n, unter, [b.el, abschnitt('So geht’s', d.t), abschnitt('Typische Fehler', d.f),
    d.v && d.v.length ? h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Vorsicht' }), h('p', { text: d.v.join(' ') })) : null,
    h('div', { class: 'kd-tausch-fuss' }, h('button', { class: 'knopf haupt', type: 'button', onclick: nehmen, text: 'Diese Übung nehmen' }), h('button', { class: 'knopf', type: 'button', onclick: zurueck, text: 'Andere ansehen' }))], () => { b.weg(); TM.notiz = false; });
  if (LAUF && TM.el) TM.notiz = true;   // solange es offen ist, geht die Pause nicht von selbst weiter
  b.zeige(d);
}
function tauschBlatt(u) {
  oeffneBlatt('Gerät nicht da?', 'Tipp auf eine Übung und sieh sie dir in 3D an. Alle passen sicher zu deinem Plan.', [
    h('div', { class: 'stapel' }, tauschOptionen(u).map((a) => tauschZeile(a, () => tauschAnsehen(a, 'Statt ' + u.name,
      () => { tauschen(u.tausch, a.i); schliesseBlatt(); toast('Getauscht: ' + UEBUNGEN[a.i].n); zeichne(); }, () => tauschBlatt(u))))),
    h('button', { class: 'knopf', type: 'button', onclick: () => feedbackBlatt({ u }), text: 'Nichts passt? Devin Bescheid sagen' })]);   // Feedback an Devin (20.11.2026)
  vorschauMalen(BLATT && BLATT.el);
}
/* ---------- Feedback an Devin (20.11.2026, Devin: „Feedback-Button … das gibt es hier nicht im Fitnessstudio … wird mir über Gmail geschickt“) ----------
   Ohne Kunden-Eingang öffnet sich die Mail-App fertig ausgefüllt an KONTAKT.mail (wie beim Training ohne Skript), der Kunde tippt nur noch auf Senden.
   Mit Kunden-Eingang (kontakt.json → eingang_skript, seit 23.11.2026 dasselbe Skript wie Analyse, Fragen und Trainings) geht es direkt in Devins Gmail, ohne Mail-App. Die Zeile DK-Feedback:…:Ende kann die Trainer-Seite später lesen. */
const FB_ARTEN = [['geraet', 'Gerät gibt es hier nicht'], ['unklar', 'Übung ist unklar'], ['anderes', 'Etwas anderes']];
const FB_PLATZ = { geraet: 'Zum Beispiel: Bei uns gibt es dafür eine Pendel-Kniebeuge.', unklar: 'Was ist dir unklar?', anderes: 'Deine Idee oder dein Problem …' };
let FB_ZULETZT = 0;
function feedbackWer() { const ko = aktivesKonto(); return ko && ko.n ? ko.n : ''; }   // nur eingeloggt: Name aus dem Zugang
function feedbackText(f) {
  const ko = aktivesKonto(), p = S.plan, art = (FB_ARTEN.find((a) => a[0] === f.art) || FB_ARTEN[2])[1];
  const z = ['DK Feedback · ' + (feedbackWer() || (p && p.n ? 'Plan ' + p.n + ', nicht eingeloggt' : 'ohne Plan')), new Date().toLocaleString('de-DE'), '', 'Worum es geht: ' + art];
  if (f.u) z.push('Übung: ' + anzeigeName(f.u));
  if (f.ti != null && p && p.t && p.t[f.ti]) z.push('Training ' + (f.ti + 1) + ' · ' + p.t[f.ti].n);
  z.push('', f.text || '(ohne Text)', '', 'Code für ' + KONTAKT.marke + ' (nicht ändern):',
    'DK-Feedback:' + zuB64(new TextEncoder().encode(JSON.stringify({ v: 1, a: f.art, u: f.u ? f.u.id : null, t: f.text || '', k: ko ? ko.id : null, s: STAND }))) + ':Ende');
  return z.join('\n');
}
function feedbackBetreff(f) { const art = (FB_ARTEN.find((a) => a[0] === f.art) || FB_ARTEN[2])[1]; return 'Feedback für ' + KONTAKT.marke + ': ' + art + (f.u ? ' · ' + anzeigeName(f.u) : ''); }
// Kein fremder DK-Code in Kunden-Texten (11.12.2026, wie notizOhneCode und das Google-Skript): „DK-“ wird „DK–“, auch mit Leerzeichen, „\“, „>“ oder unsichtbaren
// Zeichen dazwischen. Nur großes „DK“ wie in den Codes (Mail-Adressen mit kleinem „dk“ bleiben). Der eigene Code als letzte Zeile bleibt (DK-Lauf beim Training,
// DK-Feedback beim Feedback). eingangSenden ruft es für jeden Text: Frage, Check-in, Feedback, Nachricht und Training.
const DK_EIGEN = { training: 'DK-Lauf', feedback: 'DK-Feedback' };
function ohneDkCode(t, art) {
  const weg = (s) => s.replace(/(D[\s\\>­​-‍⁠]*K[\s\\>­​-‍⁠]*)-/g, '$1–'), eigen = DK_EIGEN[art], i = eigen ? t.lastIndexOf('\n' + eigen + ':') : -1;
  return i >= 0 && /^\nDK-(Lauf|Feedback):[A-Za-z0-9+/=]+:Ende$/.test(t.slice(i)) ? weg(t.slice(0, i)) + t.slice(i) : weg(t);
}
const feedbackMailLink = (f) => 'mailto:' + KONTAKT.mail + '?subject=' + encodeURIComponent(feedbackBetreff(f)) + '&body=' + encodeURIComponent(feedbackText(f).replace(/\n/g, '\r\n'));
// Siegel am Training (11.12.2026, Restfunde): Devins Trainer-Seite nimmt ein Training nur dann von selbst in die Statistik, wenn es mit dem Zugangs-Code
// dieses Kunden gesiegelt ist (K.laufSiegeln). Gesiegelt wird erst beim Senden über den Kunden-Eingang, der Code steht nie im Text. Kein Konto mit Code
// (Beispiel, Vorschau) oder ein Fehler: Das Training geht wie bisher ohne Siegel raus und Devin ordnet es selbst zu. Senden wird nie blockiert.
async function laufMitSiegel(daten) {
  try {
    const m = /\nDK-Lauf:([A-Za-z0-9+/=]+):Ende$/.exec(daten.text);
    if (!m) return daten;
    const b = atob(m[1]), r = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0))));
    const alle = konten(), ko = r && typeof r.p === 'string' && Object.prototype.hasOwnProperty.call(alle, r.p) ? alle[r.p] : null;
    if (!ko || !K.laufSiegeln || !K.appCodeGueltig(ko.code)) return daten;
    delete r.siegel;
    r.siegel = await K.laufSiegeln(r, ko.code);
    return Object.assign({}, daten, { text: daten.text.slice(0, m.index) + '\nDK-Lauf:' + zuB64(new TextEncoder().encode(JSON.stringify(r))) + ':Ende' });
  } catch (e) { return daten; }
}
/* Kunden-Eingang (23.11.2026, Devin: „sie drücken nur drauf und das wird direkt automatisiert gesendet … Drücken die drauf und direkt ist das bei mir“):
   EIN Google-Skript in Devins Konto (analyse-eingang/analyse-eingang.gs, kontakt.json → eingang_skript) nimmt Analyse, Fragen, Trainings und Feedback an und legt sie als Mail in sein Gmail.
   Wie briefPost: JSON als Text, keine Cookies, nichts in der Adresse, 20 s Zeit; ok nur, wenn das Skript ok sagt. Ohne Skript oder offline gleich { ok: false }: Dann nimmt jeder Knopf die Mail-App wie bisher. */
async function eingangSenden(daten) {
  if (daten && typeof daten.text === 'string' && Schutz.textPruefen(daten.text, S.plan) && S.plan) setTimeout(() => { if (S.plan) Schutz.hilfeZeigen({ h, plan: S.plan, jung: !!(S.plan.e && S.plan.e.ju) }); }, 900);   // 25.12.2026: Hilfetelefon gleich zeigen
    // A-Lizenz (B43): Warnwort Essstörung → Zahlen aus, Hilfetelefon
  if (daten && typeof daten.text === 'string') daten = Object.assign({}, daten, { text: ohneDkCode(daten.text, daten.art) }, typeof daten.betreff === 'string' ? { betreff: ohneDkCode(daten.betreff) } : {});
  if (!KONTAKT.eingang || navigator.onLine === false) return { ok: false };
  if (daten && daten.art === 'training' && typeof daten.text === 'string') daten = await laufMitSiegel(daten);   // Siegel am Training (11.12.2026, Restfunde)
  const stopp = new AbortController(), uhr = setTimeout(() => stopp.abort(), 20000);
  try {
    const r = await fetch(KONTAKT.eingang, { method: 'POST', body: JSON.stringify(Object.assign({ v: 1 }, daten)), cache: 'no-store', credentials: 'omit', redirect: 'follow', signal: stopp.signal });
    if (!r.ok) return { ok: false };
    try { const j = JSON.parse(await r.text()); return j && j.ok === true ? j : { ok: false }; } catch (e) { return { ok: false }; }
  } catch (e) { return { ok: false }; } finally { clearTimeout(uhr); }
}
function feedbackBlatt(f = {}) {
  const st = { art: f.u ? 'geraet' : 'anderes', text: '' }, direkt = !!KONTAKT.eingang, jetzt = () => Object.assign({}, f, st);
  const feld = h('textarea', { class: 'eingabe', rows: '4', maxlength: '600', 'aria-label': 'Was soll Devin wissen?' });
  const wahl = h('div', { class: 'fs-wahl fb-wahl', role: 'group', 'aria-label': 'Worum geht es?' });
  const senden = direkt ? h('button', { class: 'knopf haupt', type: 'button', text: 'An Devin senden' }) : h('a', { class: 'knopf haupt', href: feedbackMailLink(jetzt()), text: 'An Devin senden' });
  const neu = () => {
    wahl.replaceChildren(...FB_ARTEN.map(([w, n]) => h('button', { class: 'fs-wahl-knopf', type: 'button', 'aria-pressed': String(st.art === w), onclick: () => { st.art = w; neu(); }, text: n })));
    feld.placeholder = FB_PLATZ[st.art];
    if (!direkt) senden.href = feedbackMailLink(jetzt());
  };
  feld.addEventListener('input', () => { st.text = feld.value.trim().slice(0, 600); if (!direkt) senden.href = feedbackMailLink(jetzt()); });
  senden.addEventListener('click', async (e) => {
    if (!direkt) { setTimeout(() => { schliesseBlatt(); toast('Deine Mail-App ist offen. Tippe dort auf Senden.'); }, 400); return; }
    e.preventDefault();
    if (Date.now() - FB_ZULETZT < 30000) { toast('Gerade gesendet. Bitte kurz warten.'); return; }
    // Senden → Ladekreis → Häkchen (08.12.2026): bei einem Fehler bleibt das Blatt mit dem Text offen
    KN.speichern(senden, async () => { const r = await eingangSenden({ art: 'feedback', betreff: feedbackBetreff(jetzt()), text: feedbackText(jetzt()) }); if (r.ok) FB_ZULETZT = Date.now(); return r.ok; },
      { laedt: 'Wird gesendet …', gut: 'Gesendet', mindest: 500, zeigen: 700, danach: () => { if (senden.isConnected) schliesseBlatt(); toast('Danke! Devin hat dein Feedback.'); }, fehler: () => { toast(nichtGesendet()); } });
  });
  const tauschen = f.u && f.u.tausch && !(LAUF && LAUF.phase !== 'fertig') && tauschOptionen(f.u).length;
  oeffneBlatt('Feedback an Devin', f.u ? 'Zu: ' + anzeigeName(f.u) : 'Fehlt ein Gerät, ist etwas unklar oder hast du eine Idee?', [
    h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Worum geht es?' }), wahl),
    h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Was soll Devin wissen? (freiwillig)' }), feld),
    senden,
    h('p', { class: 'leise klein', text: (direkt ? 'Geht direkt an Devin (' + KONTAKT.mail + ').' : 'Deine Mail-App öffnet sich fertig ausgefüllt. Tippe dort nur noch auf Senden.') + (feedbackWer() ? ' Dein Name aus dem Plan steht dabei.' : '') }),
    tauschen ? h('button', { class: 'knopf', type: 'button', onclick: () => tauschBlatt(f.u), text: 'Lieber gleich eine andere Übung wählen' }) : null
  ]);
  neu();
}
function feedbackBlock() {   // Frage oder Feedback an Devin (20.11.2026 Feedback, 23.11.2026 auch Fragen)
  return h('section', { class: 'block' }, h('h2', { text: 'Frage oder Feedback' }),
    h('p', { class: 'leise klein', text: 'Hast du eine Frage, fehlt in deinem Studio ein Gerät oder ist eine Übung unklar? Schreib es Devin. Bei einer Übung geht Feedback auch direkt über „Gibt es hier nicht? Feedback“.' }),
    h('div', { class: 'reihe' },
      h('button', { class: 'knopf', type: 'button', onclick: () => frageBlatt(), text: 'Frage stellen' }),
      h('button', { class: 'knopf', type: 'button', onclick: () => feedbackBlatt({}), text: 'Feedback schreiben' })));
}
/* ---------- Frage an Devin (23.11.2026, Devin: „wenn die irgendwelche Fragen haben …, dass sie das per E-Mail schicken können … Das ist einfach wie ein Knopf. Drücken die drauf und direkt ist das bei mir“) ----------
   Mit Kunden-Eingang: Frage und Adresse für die Antwort, ein Tipp, direkt in Devins Gmail. „Antworten“ geht dort an den Kunden (Reply-To).
   Die Adresse merkt sich nur dieses Handy, und erst nach dem Senden (für die nächste Frage). Abmelden löscht sie.
   Ohne Skript, offline oder wenn es nicht klappt: die Mail-App fertig ausgefüllt, „Antworten“ geht dann an die eigene Adresse des Kunden. */
const FRAGE_MAIL_KEY = 'dk_frage_mail', FRAGE_MAIL_RE = /^[^\s@<>()",;:\\]{1,64}@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;   // wie analyse.html und das Skript
let FRAGE_ZULETZT = 0;
const ohneSteuerzeichen = (t) => String(t || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
function frageBetreff() { const wer = ohneSteuerzeichen(feedbackWer()).slice(0, 120); return 'Frage für ' + KONTAKT.marke + (wer ? ': ' + wer : ''); }
function frageText(frage, mail) {
  const p = S.plan, z = ['DK Frage · ' + (ohneSteuerzeichen(feedbackWer()).slice(0, 120) || (p && p.n ? 'Plan ' + p.n + ', nicht eingeloggt' : 'ohne Plan')), new Date().toLocaleString('de-DE')];
  if (mail) z.push('Antwort bitte an: ' + mail);
  z.push('', frage);
  return z.join('\n');
}
const frageMailLink = (frage) => 'mailto:' + KONTAKT.mail + '?subject=' + encodeURIComponent(frageBetreff()) + '&body=' + encodeURIComponent(frageText(frage, '').replace(/\n/g, '\r\n'));
function frageBlatt(start, fertig) {   // start: Anfang der Nachricht (Gesundheits-Scan, 26.11.2026: „Ich habe gerade Beschwerden …“), sonst leer; fertig: start ist schon die ganze Frage (Coach DK fragen, 07.12.2026)
  const direkt = !!KONTAKT.eingang, gemerkt = direkt ? String(speicher.lies(FRAGE_MAIL_KEY, '') || '') : '';
  const feld = h('textarea', { class: 'eingabe', rows: '5', maxlength: '1000', 'aria-label': 'Deine Frage an Devin', placeholder: 'Zum Beispiel: Wie schwer soll ich bei der Kniebeuge anfangen?' });
  if (typeof start === 'string') feld.value = start.slice(0, 200);
  const adresse = direkt ? h('input', { class: 'eingabe', type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', spellcheck: 'false', maxlength: '120',
    'aria-label': 'Deine E-Mail-Adresse für die Antwort', placeholder: 'deine E-Mail-Adresse', value: gemerkt }) : null;
  const meldung = h('p', { class: 'meldung klein fr-meldung', role: 'alert', style: 'display:none' });
  const senden = direkt ? h('button', { class: 'knopf haupt', type: 'button', text: 'An Devin senden' }) : h('a', { class: 'knopf haupt', href: frageMailLink(feld.value.trim()), text: 'An Devin senden' });
  const frage = () => feld.value.trim().slice(0, 1000);
  const zeige = (t, el) => { meldung.textContent = t; meldung.style.display = t ? '' : 'none'; if (t && el) el.focus(); };
  feld.addEventListener('input', () => { zeige(''); if (!direkt) senden.href = frageMailLink(frage()); });
  if (adresse) adresse.addEventListener('input', () => zeige(''));
  senden.addEventListener('click', async (e) => {
    // Ungültig (08.12.2026): nur das betroffene Feld wackelt kurz, der Grund steht direkt darunter
    if (frage().length < 5) { e.preventDefault(); KN.schuettel(feld, 'Schreib zuerst deine Frage, mindestens 5 Zeichen.'); return; }
    if (typeof start === 'string' && !fertig && frage() === start.trim()) { e.preventDefault(); KN.schuettel(feld, 'Schreib kurz dazu, was los ist.'); return; }
    if (!direkt) { setTimeout(() => { schliesseBlatt(); toast('Deine Mail-App ist offen. Tippe dort auf Senden.'); }, 400); return; }
    const mail = adresse.value.trim().toLowerCase();
    if (mail.length > 120 || !FRAGE_MAIL_RE.test(mail)) { KN.schuettel(adresse, mail ? 'Diese E-Mail-Adresse stimmt so nicht. Prüf sie, damit Devin dir antworten kann.' : 'Trag deine E-Mail-Adresse ein, damit Devin dir antworten kann.'); return; }
    if (senden.disabled) return;
    if (senden.dataset.kn) return;   // Ladekreis oder Haken stehen noch
    if (Date.now() - FRAGE_ZULETZT < 30000) { toast('Gerade gesendet. Bitte kurz warten.'); return; }
    KN.speichern(senden, async () => {
      const r = await eingangSenden({ art: 'frage', betreff: frageBetreff(), text: frageText(frage(), mail), mail });
      if (r.ok) { FRAGE_ZULETZT = Date.now(); speicher.schreib(FRAGE_MAIL_KEY, mail); }
      return r.ok;
    },
      { laedt: 'Wird gesendet …', gut: 'Gesendet', mindest: 500, zeigen: 700, danach: () => { if (senden.isConnected) schliesseBlatt(); toast('Gesendet. Devin antwortet dir per E-Mail.'); }, fehler: () => { zeige(nichtGesendet()); } });
  });
  oeffneBlatt('Frage an Devin', 'Er antwortet dir per E-Mail.', [
    h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Deine Frage' }), feld),
    // Das freie Feld geht nur an Devin (nicht durch Coach DKs Erkennen). Darunter immer der feste Satz aus dem Krisen-Text mit Anruf-Knopf (Hauptsitzung 07.12.)
    h('p', { class: 'fr-gefahr klein' }, 'Wenn du in Gefahr bist, ruf sofort 112. ', h('a', { class: 'fr-112', href: 'tel:112', text: '112 anrufen' })),
    adresse ? h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Deine E-Mail für die Antwort' }), adresse) : null,
    meldung,
    senden,
    h('p', { class: 'leise klein', text: direkt ? 'Geht direkt an Devin (' + KONTAKT.mail + ').' + (feedbackWer() ? ' Dein Name aus dem Plan steht dabei.' : '') + ' Deine Adresse merkt sich nur dieses Handy.'
      : 'Deine Mail-App öffnet sich fertig ausgefüllt. Tippe dort nur noch auf Senden.' })
  ]);
}
/* Coach DK fragen (Pilot 07.12.2026, arbeit-coach-ki/PLAN.md): im Training (Knopf auf der Figur, ohne Figur oben im Blatt) und an der Gym-Station.
   Fragt zur Übung, die gerade gezeigt wird. Die Figur zeigt die Antwort (Bühne bzw. Gym-Station: zeigeAntwort), Senden geht über das Blatt „Frage an Devin“. */
const coachKnopf = () => (BasicPlan.laeuft(LAUF) ? null : CoachFrage.knopf({ h, oeffnen: coachFragen }));   // B12
function coachFragen(mitStimme) {   // mitStimme === true: aus der Erklär-Blase, gleich zuhören (als Klick-Ziel kommt hier ein Ereignis an, darum genau true)
  if (!LAUF || LAUF.phase === 'fertig') return;
  const f = figurImTraining(), u = f ? f.u : aktUe();
  CoachFrage.blatt({ h, oeffneBlatt, schliesseBlatt, toast, uebung: u ? { id: u.id, name: anzeigeName(u) } : null, sprechen: mitStimme === true,
    zeige: (z) => {   // Figur zeigt die Antwort; im Training geht das Timer-Blatt dafür ganz nach unten, die Figur wird größer
      if (TM.gym) {   // Gym-Station: Karte nach unten wie bei „Coach DK erklärt“, damit die Figur groß zu sehen ist
        const ok = !!(GYM && GYM.raum && GYM.raum.zeigeAntwort && GYM.raum.zeigeAntwort(z));
        if (ok && z && GYM.raum.karteRunter) GYM.raum.karteRunter();
        return ok;
      }
      const ok = !!(TM.buehne && TM.buehne.zeigeAntwort(z));
      if (ok && z && TM.blatt !== 'mini') blattSetzen('mini');
      return ok;
    },
    anDevin: (text, fertig) => frageBlatt(text, fertig) });
}
/* Nachricht an Devin (28.11.2026, Devin: „überall, wo die an mich schreiben können … nur meine E-Mail … wenn die draufklicken … direkt die Nachricht geschickt“, „keine Fake-Knöpfe“):
   „Interesse“, „Warteliste“, „Code verloren“ und „Weitermachen“ gehen mit einem Tipp über den Kunden-Eingang (Art „nachricht“) in Devins Gmail, ohne Mail-App.
   Die eigene Adresse braucht es, damit Devin antworten kann; sie merkt sich nur dieses Handy (wie bei der Frage). Ohne Kunden-Eingang gibt es dieses Blatt nicht.
   Geht es nicht, sagt die App das ehrlich: nochmal versuchen oder Devins Adresse. */
const nichtGesendet = () => 'Das hat gerade nicht geklappt. Prüf dein Internet und tipp nochmal auf „An Devin senden“. Klappt es gar nicht, schreib an ' + KONTAKT.mail + '.';
let NACHRICHT_ZULETZT = 0;
// Coach DK auf der Startseite (lotse-chat.js, 31.12.2026): weiß er etwas nicht, öffnet sich dieses Blatt mit der Frage darin. Gesendet wird erst mit dem Knopf.
if (KONTAKT.eingang) window.addEventListener('dk-frage-an-devin', (e) => { e.preventDefault(); nachrichtBlatt({ wort: 'Frage von der Startseite', titel: 'Frage an Devin', text: 'Devin antwortet dir per E-Mail.', dazu: String(e.detail || '') }); });
function nachrichtBlatt(o) {   // o: { wort, titel, text, dazu }
  const adresse = h('input', { class: 'eingabe', type: 'email', inputmode: 'email', autocomplete: 'email', autocapitalize: 'off', spellcheck: 'false', maxlength: '120',
    'aria-label': 'Deine E-Mail-Adresse für die Antwort', placeholder: 'deine E-Mail-Adresse', value: String(speicher.lies(FRAGE_MAIL_KEY, '') || '') });
  const name = h('input', { class: 'eingabe', type: 'text', autocomplete: 'given-name', maxlength: '60', 'aria-label': 'Dein Vorname (freiwillig)', placeholder: 'Vorname', value: ohneSteuerzeichen(feedbackWer()).slice(0, 60) });
  const feld = h('textarea', { class: 'eingabe', rows: '3', maxlength: '600', 'aria-label': 'Noch etwas dazu? (freiwillig)' }); if (o.dazu) feld.value = ohneSteuerzeichen(o.dazu).slice(0, 600);
  const meldung = h('p', { class: 'meldung klein fr-meldung', role: 'alert', style: 'display:none' });
  const zeige = (t, el) => { meldung.textContent = t; meldung.style.display = t ? '' : 'none'; if (t && el) el.focus(); };
  const senden = h('button', { class: 'knopf haupt', type: 'button', text: 'An Devin senden' });
  adresse.addEventListener('input', () => zeige(''));
  senden.addEventListener('click', async () => {
    const mail = adresse.value.trim().toLowerCase(), wer = ohneSteuerzeichen(name.value).slice(0, 60), dazu = feld.value.trim().slice(0, 600);
    if (mail.length > 120 || !FRAGE_MAIL_RE.test(mail)) { zeige('Bitte trag deine E-Mail-Adresse ein, damit Devin dir antworten kann.', adresse); return; }
    if (senden.disabled) return;
    if (Date.now() - NACHRICHT_ZULETZT < 30000) { toast('Gerade gesendet. Bitte kurz warten.'); return; }
    senden.disabled = true; senden.textContent = 'Sende …'; zeige('');
    const text = [o.wort, '', 'Von: ' + (wer || 'ohne Namen'), 'Antwort bitte an: ' + mail, new Date().toLocaleString('de-DE')].concat(dazu ? ['', dazu] : []).join('\n');
    const r = await eingangSenden({ art: 'nachricht', betreff: 'Nachricht für ' + KONTAKT.marke + ': ' + o.wort + (wer ? ' (' + wer + ')' : ''), text, mail });
    senden.disabled = false; senden.textContent = 'An Devin senden';
    if (r.ok) { NACHRICHT_ZULETZT = Date.now(); speicher.schreib(FRAGE_MAIL_KEY, mail); schliesseBlatt(); toast('Gesendet. Devin antwortet dir per E-Mail.'); return; }
    zeige(nichtGesendet());
  });
  oeffneBlatt(o.titel, o.text, [
    h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Deine E-Mail für die Antwort' }), adresse),
    h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Dein Vorname (freiwillig)' }), name),
    h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Noch etwas dazu? (freiwillig)' }), feld),
    meldung,
    senden,
    h('p', { class: 'leise klein', text: 'Geht direkt an Devin (' + KONTAKT.mail + '). Deine Adresse merkt sich nur dieses Handy.' })
  ]);
}
function oeffneUebung(u, ti, von) {   // von (08.12.2026): das angetippte Vorschaubild, es wächst in die Bildfläche
  const d = u.d, p = S.plan;
  let zu = false;   // Blatt schon wieder geschlossen: dann lädt die 3D-Figur nicht mehr nach
  const b = buehne({ lade3d, fotoGross });
  const muskeln = (d.m || []).map((m) => MUSKEL[m] || m).join(', ');
  const abschnitt = (titel, liste) => liste && liste.length ? h('div', { class: 'blatt-abschnitt' }, h('b', { text: titel }), h('ul', null, liste.map((x) => h('li', { text: x })))) : null;
  oeffneBlatt(anzeigeName(u), [ti != null ? 'Training ' + (ti + 1) + ' · ' + p.t[ti].n : '', muskeln].filter(Boolean).join(' · '), [
    b.el,
    p ? herzKnopf(p, u, ['Als Liebling merken', 'Liebling']) : null,   // Lieblinge (08.12.2026): dasselbe Herz wie in der Übungsliste
    u.saetze ? h('div', { class: 'blatt-werte' },
      h('span', { class: 'chip', text: satzZahl(p, u) + ' Sätze' }), h('span', { class: 'chip', text: dosis(u) }),
      u.rir ? h('span', { class: 'chip', text: 'Reserve ' + bereich(u.rir) + ' Wdh' }) : null, u.pause.length ? h('span', { class: 'chip', text: pauseText(u) + ' Pause' }) : null) : null,
    u.notiz ? h('p', { class: 'notiz', text: u.notiz }) : null,
    angepasstBlock(angepasst(p, u)), fuerDichBlock(u),
    abschnitt('So geht’s', d.t), abschnitt('Typische Fehler', d.f),
    d.v && d.v.length ? h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Vorsicht' }), h('p', { text: d.v.join(' ') })) : null,
    !(LAUF && LAUF.phase !== 'fertig') && tauschOptionen(u).length ? h('button', { class: 'knopf', type: 'button', onclick: () => tauschBlatt(u), text: 'Gerät nicht da? Tauschen' }) : null,
    h('button', { class: 'knopf', type: 'button', onclick: () => feedbackBlatt({ u, ti }), text: 'Gibt es hier nicht? Feedback' })   // Feedback an Devin (20.11.2026)
  ], () => { zu = true; b.weg(); });
  // Karte → Detail (08.12.2026, knoepfe.js): Das Vorschaubild wächst in die Bildfläche und bleibt dort liegen, bis die 3D-Figur da ist (oder das Laden scheitert)
  const flug = von && BLATT ? KN.wachse(von, b.el, BLATT.el) : null, gelandet = () => { if (flug) flug.fertig(); };
  // Die 3D-Figur lädt erst, wenn das Bild gelandet ist: Das Laden hält sonst den Flug an. Ohne Flug (auch bei „Bewegung reduzieren“) sofort.
  const lade = () => { if (!zu) Promise.resolve(b.zeige(d)).then(gelandet, gelandet); };
  if (flug) flug.dann(lade); else lade();
}

/* ---------- Training: Satz für Satz mit 3D-Figur, Pause als Ring (wie der Timer der Trainer-Seite) ---------- */
// Ergebnis-Text und Code „DK-Lauf:…:Ende“ sind gleich wie in der Trainer-Seite: Devin fügt sie dort beim Kunden ein.
const LAUF_KEY = 'dk_lauf', VERLAUF_KEY = 'dk_verlauf';
let LAUF = speicher.lies(LAUF_KEY, null);
if (LAUF && !(Array.isArray(LAUF.uebungen) && LAUF.uebungen.length && LAUF.uebungen.every((u) => u && Array.isArray(u.log)))) LAUF = null;   // kaputter Stand (25.12.2026)
const TM = { el: null, frage: false, wach: null, buehne: null, gezeigt: null, speichert: false, fehler: null, sperreBis: 0 };
const laufSichern = () => speicher.schreib(LAUF_KEY, BasicPlan.laeuft(LAUF) && LAUF.phase === 'fertig' ? null : LAUF);   // B5 Basic-Plan: nur bis zum Ende gemerkt
// Zwei Tabs: im anderen beendet → dieser lädt neu, statt das Training zurückzuschreiben
// Im anderen Tab weitertrainiert (25.12.2026): dieser übernimmt den neuen Stand. Vorher schrieb er beim Pausenende oder „Beenden“ seinen alten zurück, und Sätze waren weg.
let LAUF_FREMD = 0;
window.addEventListener('storage', (e) => {
  if (e.key !== LAUF_KEY) return;
  if (e.newValue === null || e.newValue === 'null') { if (LAUF) { LAUF = null; location.reload(); } return; }
  if (PARTNER || GYM || (LAUF && LAUF.zuZweit)) return;   // zu zweit und im Gym führt dieser Tab
  let neu = null; try { neu = JSON.parse(e.newValue); } catch (x) { return; }
  if (!neu || !Array.isArray(neu.uebungen)) return;
  delete neu.klein; LAUF = neu;
  clearTimeout(LAUF_FREMD); LAUF_FREMD = setTimeout(() => { if (!LAUF || LAUF.zuZweit) return; if (TM.el) timerZeigen(); else if (S.ansicht === 'heute' && !document.querySelector('.blatt')) zeichne(); }, 250);
});
function mmss(sek) {
  sek = Math.max(0, Math.round(sek || 0));
  const st = Math.floor(sek / 3600), m = Math.floor(sek % 3600 / 60), s = sek % 60;
  return (st ? st + ':' + (m < 10 ? '0' : '') + m : m) + ':' + (s < 10 ? '0' : '') + s;
}
const datumZeit = (ms) => new Date(ms).toLocaleString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
let AUDIO = null;
// Töne und Vibration (10.11.2026): Töne und Klopfen aus gefuehl.js; fehlt die Datei, bleibt das alte Piepen
// Nach einer Schmerzmeldung (Stelle pausiert oder Notiz „Zieht / Schmerz“) in diesem Training kein Konfetti mehr (26.12.2026)
konfettiSperre(() => !!LAUF && (!!LAUF.weh || LAUF.uebungen.some((u, i) => notizSchmerz(notizAnUebung(i)))));
const gefuehl = (name) => { try { if (window.DKGefuehl) window.DKGefuehl.spiel(name); } catch (e) { /* nichts */ } };
function piep(n) {
  if (window.DKGefuehl) { gefuehl(n === 1 ? 'start' : 'weiter'); return; }
  try {
    AUDIO = AUDIO || new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < (n || 2); i++) {
      const o = AUDIO.createOscillator(), g = AUDIO.createGain(), t0 = AUDIO.currentTime + i * 0.22;
      o.frequency.value = 880; o.connect(g); g.connect(AUDIO.destination);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      o.start(t0); o.stop(t0 + 0.18);
    }
  } catch (e) {}
  try { if (navigator.vibrate) navigator.vibrate([150, 80, 150]); } catch (e) {}
}
function wach(an) {
  try {
    if (an && navigator.wakeLock && !TM.wach) navigator.wakeLock.request('screen').then((l) => { TM.wach = l; l.addEventListener('release', () => { TM.wach = null; }); }, () => {});
    if (!an && TM.wach) { TM.wach.release(); TM.wach = null; }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && LAUF && LAUF.phase !== 'fertig') { wach(true); timerTick(); } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { TM.vsTick = 0; if (LAUF && LAUF.wartet && LAUF.verstUe) laufSichern(); } });   // Auftrag 17c: Hintergrund/gesperrt zählt nicht als „Verstehen“, Gezähltes vorher sichern

/* ---------- Gym (raum.js): der Trainingstag als kleines 3D-Spiel. LAUF bleibt die eine Wahrheit: An der Station läuft der normale Satz-Ablauf, nur ohne eigene Bühne (die Figur trainiert in der Halle). ---------- */
let GYM = null;
function raumLaden(wie, p) {
  const normal = () => import('./raum.js').then((m) => m.raumOeffnen({ ...wie, lade3d: lade3dNormal }));   // das normale Gym immer mit der normalen Kopie (raum.js holt einleitung.js aus demselben Ordner)
  // Eigener Charakter: läuft aus dem Ordner charakter/ mit eigener Kopie der Figur. Klappt das nicht, trainiert die normale Figur, das Training selbst bleibt gleich
  // Status (18.11.2026): Wer im Gym trainiert, wählt der Kunde unter Status (eigener Charakter, normale Figur oder ein Skin).
  // Figur überall (23.11.2026): dieselbe Wahl wie bei jeder 3D-Figur der App (figurwahl.js), auf allen Wegen hinein. „Im Gym spielen“ auf „Mein Charakter“ wählt vorher den eigenen Charakter (figurAusLink)
  const f = Figurwahl.jetzt({ plan: p, konto: aktivesKonto(), lies: speicher.lies }), c = f.c;
  if (c) KOPIEN.add('figur');
  if (c) toast(f.eigen ? 'Dein Charakter kommt …' : f.name + ' kommt …');
  return c ? import('./charakter/gym.js').then((m) => m.oeffnen(c, { ...wie, name: vorname(p.n) })).catch(() => { toast((f.eigen ? 'Dein Charakter lädt' : f.name + ' lädt') + ' gerade nicht. Heute trainiert die normale Figur.'); return normal(); }) : normal();
}
/* PR-Raum: aus dem Gym durch die Tür (zurueck bringt die Figur dann wieder vor die Tür) oder von der Rang-Seite */
let PR = null;
function prRaumOeffnen(zurueck) {
  if (PR || GYM) return;
  const dieser = PR = {};   // 25.12.2026: Wer während des Ladens zurückgeht, bekommt den alten Raum nie in einen neuen Besuch
  const fertig = () => { PR = null; if (zurueck) zurueck(); else { document.body.style.overflow = ''; if (history.state && history.state.training) { ZURUECK_LEISE = true; history.back(); } zeichne(); } };
  PR.zu = fertig;
  if (!zurueck && !(history.state && history.state.training)) history.pushState({ training: 1 }, '');
  PrRaum.oeffnen({ h, UEBUNGEN, plan: S.plan, toast, datum: datumHeute, ausgang: zurueck ? 'Zurück ins Gym' : 'Zurück', beiZu: fertig,
    starte: (wie) => raumLaden({ ...wie, lade3d }, S.plan) })
    .then((r) => { if (PR === dieser) PR.raum = r; else if (r && r.schliessen) r.schliessen(false, true); }, () => { if (PR !== dieser) return; PR = null; OHNE_3D = true; toast('Der PR-Raum lädt gerade nicht. Du kannst hier eintragen.'); if (zurueck) zurueck(); else { if (history.state && history.state.training) { ZURUECK_LEISE = true; history.back(); } zeichne(); } });
}
// Offenes Training (11.11.2026): Auf diesem Handy ist noch ein Training offen (anderes Konto oder anderer Trainingstag). Statt nur einer Meldung sagt ein Blatt,
// welches es ist, und bietet an: fortsetzen (nur gleicher Plan), beenden und dann ins Gym, oder abbrechen. Gemachte Sätze bleiben im Verlauf.
function laufVerwerfen() {
  if (!LAUF) return;
  if (LAUF.zuZweit) partnerLoesen('beenden');
  if (LAUF.phase !== 'fertig' && LAUF.uebungen.some((u) => u.log.length)) {
    const r = ergebnis('abgebrochen');
    if (LAUF.plan !== 'beispiel') speicher.schreib(VERLAUF_KEY, [r].concat(verlaufListe().filter((x) => x.s !== r.s)).slice(0, 40));   // 25.11.2026: Beispiel nie in den echten Verlauf (wie laufBeenden)
    if (LAUF.plan !== 'beispiel') statistikMerken([r]);
  }
  LAUF = null; laufSichern(); wach(false);
  if (TM.buehne) { TM.buehne.weg(); TM.buehne = null; TM.gezeigt = null; }
  if (TM.el) { TM.el.remove(); TM.el = null; }
}
// Erst wenn das Blatt seinen Verlaufseintrag zurückgegeben hat, das Nächste öffnen (sonst nimmt der Zurück-Schritt das Gym gleich wieder mit)
function nachDemBlatt(tun) {
  let fertig = false;
  const los = () => { if (fertig) return; fertig = true; window.removeEventListener('popstate', los); setTimeout(tun, 0); };
  window.addEventListener('popstate', los); setTimeout(los, 600);
}
function altesTraining(p, ti) {
  if (!LAUF || !p) return;
  const eigen = LAUF.plan === p.id, saetze = LAUF.uebungen.reduce((n, u) => n + u.log.length, 0);
  const text = '„' + (LAUF.tagName || 'Training') + '“' + (!eigen && LAUF.kunde ? ' von ' + LAUF.kunde : '') + ', angefangen ' + datumZeit(LAUF.start) + ', '
    + (saetze ? saetze + (saetze === 1 ? ' Satz' : ' Sätze') + ' gemacht.' : 'noch kein Satz gemacht.');
  const knopf = (klasse, titel, tun) => h('button', { class: 'knopf ' + klasse, type: 'button', text: titel, onclick: () => { schliesseBlatt(true); if (tun) nachDemBlatt(tun); } });
  oeffneBlatt('Noch ein Training offen', 'Auf diesem Handy', [
    h('p', { text }),
    h('p', { class: 'leise klein', text: eigen ? 'Du kannst es fortsetzen oder beenden. Beendest du es, bleiben deine gemachten Sätze im Verlauf.'
      : 'Es gehört zu einem anderen Konto auf diesem Handy. Beendest du es, bleiben die gemachten Sätze im Verlauf.' }),
    h('div', { class: 'stapel' },
      eigen ? knopf('haupt', 'Altes Training fortsetzen', () => { if (!LAUF) return; if (LAUF.gym) raumStarten(p, LAUF.tagNr - 1); else timerZeigen(); }) : null,
      knopf(eigen ? '' : 'haupt', 'Altes Training beenden, dann ins Gym', () => { laufVerwerfen(); zeichne(); raumStarten(p, ti); }),
      knopf('', 'Abbrechen', null))
  ]);
}
function raumStarten(p, ti, abTuer) {
  if (TOUR_AUS) TOUR_AUS();   // Tour zu, bevor das Gym aufgeht
  if (GYM || !p) return;
  if (LAUF && LAUF.zuZweit) { toast('Das 3D-Gym geht nur allein. Beende erst das gemeinsame Training.'); return; }
  if (gymGeraet()) {   // 27.11.: zu schwaches Gerät. Läuft genau dieses Training im Gym-Modus, geht es als „Nur mein Plan“ weiter, sonst nur der Hinweis
    if (LAUF && LAUF.phase !== 'fertig' && LAUF.gym && LAUF.plan === p.id && LAUF.tagNr === ti + 1) laufAlsPlan();
    toast('Das Gym in 3D braucht ein stärkeres Gerät.' + (nurAnsehen(p) ? '' /* B17 */ : ' Tipp auf „Training starten“.')); return;
  }
  if (LAUF && LAUF.phase !== 'fertig' && (LAUF.plan !== p.id || LAUF.tagNr !== ti + 1)) { altesTraining(p, ti); return; }
  if ((!LAUF || LAUF.phase === 'fertig') && !Schutz.vorTraining(p, () => raumStarten(p, ti, abTuer), schutzOpt(p))) return;   // A-Lizenz (B18): Tages-Check vor jedem Training
  if (!LAUF || LAUF.phase === 'fertig') { laufStarten(p, ti, true); if (!LAUF || LAUF.phase === 'fertig') return; }
  LAUF.gym = true; LAUF.phase = 'frei'; LAUF.merk = null; laufSichern(); wach(true);
  if (TM.buehne) { TM.buehne.weg(); TM.buehne = null; TM.gezeigt = null; }
  if (TM.el) { TM.el.remove(); TM.el = null; }
  const dieser = GYM = {};   // wie beim PR-Raum
  if (!(history.state && history.state.training)) history.pushState({ training: 1 }, '');
  const heute = tagFuer(p, heuteIndex()) === ti, haken = heute ? erledigtLaden(p, ti) : [];
  const wie = { lade3d, titel: LAUF.tagName, beiStation: gymStation, beiStationWeg: gymStationWeg, beiZu: gymZu, beiSchwach: gymZuSchwach, status: () => Spiel.status(), abTuer: !!abTuer, prTuer: () => { const zurueckZu = LAUF ? LAUF.tagNr - 1 : ti; GYM = null; gymStationWeg(); prRaumOeffnen(() => raumStarten(p, zurueckZu, true)); },   // status: Spielstand für die Karte im Raum (wirft nie)
    uebungen: LAUF.uebungen.map((u, i) => ({ id: u.id, name: u.name, dosis: u.saetze + ' × ' + u.dosis, pause: '', d: UEBUNGEN[u.id] || { n: u.name, m: [] }, fertig: u.log.length >= u.saetze || haken.indexOf(u.pl != null ? u.pl : i) >= 0 })) };
  raumLaden(wie, p)
    .then((r) => { if (GYM === dieser) { GYM.raum = r; Support.imRaum(document.querySelector('.raum')); } else if (r && r.schliessen) r.schliessen(false, true); }, () => { if (GYM !== dieser) return; toast('Das Gym lädt gerade nicht.'); gymZu(false); });
}
/* Im Fitnessstudio rumlaufen (27.12.2026, Devin: „… im Fitnessstudio rumlaufen ein bisschen … man muss halt aber extra spezifisch auswählen“): dieselbe Halle, aber ohne Training.
   Kein LAUF, kein Tages-Check, keine Haken, keine Punkte, keine Statistik. An den Geräten zeigt die Figur nur die Übung. Raus mit ✕, dem großen Knopf oder „Zurück“. */
function gymFrei(p, ti, abTuer) {
  if (TOUR_AUS) TOUR_AUS();
  if (GYM || PR || !p) return;
  if (LAUF && LAUF.phase !== 'fertig') { toast('Dein Training läuft noch. Danach kannst du rumlaufen.'); return; }
  if (gymGeraet()) { toast('Das Gym in 3D braucht ein stärkeres Gerät.'); return; }
  const t = p.t[ti] || p.t[0]; if (!t || !t.u.length) return;
  const dieser = GYM = { frei: true };
  if (!(history.state && history.state.training)) history.pushState({ training: 1 }, '');
  const zu = () => { GYM = null; document.body.style.overflow = ''; if (history.state && history.state.training) { ZURUECK_LEISE = true; history.back(); } zeichne(); };
  const alle = t.u.map((roh) => uebung(roh)), ohne = Schutz.ohnePause(alle, p), zeigen = ohne.length ? ohne : alle;   // Übungen für eine verletzte Stelle stehen auch hier nicht da
  raumLaden({ lade3d, frei: true, titel: 'Einfach rumlaufen', beiZu: zu, status: () => Spiel.status(), abTuer: !!abTuer,
    beiSchwach: () => { zu(); toast('Dein Gerät ist für das Gym zu langsam.'); },
    prTuer: () => { GYM = null; prRaumOeffnen(() => gymFrei(p, ti, true)); },
    uebungen: zeigen.map((u) => ({ id: u.id, name: anzeigeName(u), dosis: '', pause: '', d: UEBUNGEN[u.id] || { n: u.name, m: [] }, fertig: false })) }, p)
    .then((r) => { if (GYM === dieser) { GYM.raum = r; Support.imRaum(document.querySelector('.raum')); } else if (r && r.schliessen) r.schliessen(false, true); }, () => { if (GYM !== dieser) return; toast('Das Gym lädt gerade nicht.'); zu(); });
}
// Der Knopf dazu, ganz bewusst ein eigener: unter START und am Ruhetag. Auf zu schwachen Geräten und während eines Trainings gibt es ihn nicht
const rumlaufen = (p, ti) => (ti >= 0 && !gymGeraet() && !(LAUF && LAUF.phase !== 'fertig') ? StartKnopf.rumlaufen({ h, tun: () => gymFrei(p, ti) }) : null);
// „Im Gym spielen“ auf „Mein Charakter“ (#gym, 23.11.2026): Der eigene Charakter wird gewählt und trainiert dann überall (vorher nur bei diesem einen Besuch, Status blieb beim Skin).
// Läuft vor dem ersten Zeichnen, damit die Vorschaubilder gleich mit derselben Figur entstehen (eine 3D-Kopie)
function figurAusLink() {
  if (/[#&]gym\b/.test(location.hash) && Figurwahl.eigene(figurZiel()).c && figurJetzt().id !== 'eigen') Figurwahl.waehlen(figurZiel(), 'eigen');
}
// Von der Seite „Mein Charakter“ (#gym): gleich ins Gym, mit dem laufenden Training, sonst dem von heute oder dem nächsten
function gymAusLink() {
  if (!/[#&]gym\b/.test(location.hash)) return;
  history.replaceState(null, '', location.pathname + location.search);   // den eigenen Charakter hat figurAusLink schon gewählt
  const p = S.plan;
  if (!p) return;
  if (LAUF && LAUF.phase !== 'fertig') { if (LAUF.gym && LAUF.plan === p.id) raumStarten(p, LAUF.tagNr - 1); return; }
  let ti = -1;
  for (let i = 0; i < 7 && ti < 0; i++) ti = tagFuer(p, (heuteIndex() + i) % 7);
  raumStarten(p, Math.max(0, ti));
}
function gymStation(i, ort) {
  pauseBeenden();   // Auftrag 17: eine laufende Pause wird abgerechnet, bevor die Station wechselt
  const u = LAUF.uebungen[i];
  if (LAUF.ue !== i) LAUF.entwurf = null;   // Stufe 2f (Fund aus 2e): Getipptes gilt nur für die Station, an der es getippt wurde; „Zurück zum Satz“ an dieselbe Station behält es
  LAUF.ue = i; LAUF.satz = Math.min(u.log.length, u.saetze - 1); LAUF.phase = 'satz'; LAUF.seit = uhrJetzt(); LAUF.uebungFertig = false;
  LAUF.wartet = false; LAUF.angehalten = null;   // Feinschliff (11.12.2026): „▶ Übung starten“ hat der Raum schon vor der Station (raum.js startSchirm), die Uhr läuft ab hier
  TM.gym = ort; TM.frage = false; laufSichern(); timerZeigen();
}
function gymStationWeg() {
  if (TM.el) { TM.el.remove(); TM.el = null; }
  TM.gym = null;
  if (LAUF && LAUF.phase !== 'fertig') { pauseBeenden(); LAUF.phase = 'frei'; LAUF.uebungFertig = false; LAUF.angehalten = null; laufSichern(); }
}
function gymStationFertig() {
  const i = LAUF.ue, p = S.plan;
  if (p && p.id === LAUF.plan && tagFuer(p, heuteIndex()) === LAUF.tagNr - 1) erledigtSetzen(p, LAUF.tagNr - 1, i, true);
  const bonus = spielStation(p, i);   // { plus, levelAuf } oder nichts; der Raum zeigt es an
  if (GYM && GYM.raum) GYM.raum.stationFertig(i, bonus);
  gefuehl('station');
}
/* Spielstand (spiel.js): Jede Zeile fängt Fehler ab, das Training läuft immer weiter. Zählen tut es, wenn der Plan zum laufenden Training gehört;
   nachholen an einem anderen Wochentag gibt also auch Punkte (nur die Haken oben gelten allein am Plantag). Datum und Trainingstag wie in erledigtKey. */
const spielPasst = (p) => !!p && p.id !== 'beispiel' && !!LAUF && p.id === LAUF.plan;   // Beispiel (24.11.2026): keine Punkte, keine Serie, nichts im echten Spielstand
const spielTag = () => ({ datum: datumHeute(), tag: LAUF.tagNr - 1 });
// Wie lange die Übung wirklich gelaufen ist: alle Sätze zusammen, von „los“ bis „Satz fertig“
const uebungSekunden = (u) => (u && u.log ? u.log.reduce((s, x) => s + Math.max(0, (x.e - x.s) / 1000), 0) : 0);
const uebungZaehlt = (u) => BasicPlan.laeuft(LAUF) /* B8: hier gibt es keine Punkte, also auch keinen Hinweis dazu */ || uebungSekunden(u) >= Spiel.PUNKTE.mindestSekunden;
function spielStation(p, i) {
  try {
    if (!spielPasst(p)) return undefined;
    const r = Spiel.stationGeschafft({ plan: p.id, ...spielTag(), station: i, wochenZiel: planTage(p), sekunden: uebungSekunden(LAUF.uebungen[i]) });
    return { plus: r.plus, levelAuf: r.levelAuf, zuKurz: !!r.zuKurz };
  } catch (e) { return undefined; }
}
function spielEinheit(p) {
  try {
    if (!spielPasst(p) || !LAUF.uebungen.some((u) => u.log.length && uebungZaehlt(u))) return '';   // ohne eine Übung, die wirklich gelaufen ist, war es keine Einheit
    const r = Spiel.einheitGeschafft({ plan: p.id, ...spielTag(), alleSaetze: LAUF.uebungen.every((u) => u.log.length >= u.saetze), wochenZiel: planTage(p) });
    if (r.levelAuf) setTimeout(() => Rang.aufstiegZeigen(h, r.levelAuf, lade3d), 900);
    return Spiel.einheitText(r);
  } catch (e) { return ''; }
}
function spielToast(text) {
  if (!text) return;
  toast(text);
  const el = document.querySelector('.toast');
  if (el) el.style.zIndex = '60';   // die Zusammenfassung (.tm, Ebene 30) deckt sonst den Hinweis zu (.toast liegt auf 9)
}
function gymZu(geschafft) {
  GYM = null; gymStationWeg(); document.body.style.overflow = '';
  if (!LAUF) { zeichne(); return; }
  if (geschafft) { const text = spielEinheit(S.plan); laufBeenden('fertig'); spielToast(text); return; }
  wach(false);
  if (nurAnsehen({ id: LAUF.plan, basic: LAUF.basic }) /* B17 */ || !LAUF.uebungen.some((u) => u.log.length)) LAUF = null;   // noch kein Satz gemacht: dann ist auch kein Training offen
  laufSichern();
  if (history.state && history.state.training) { ZURUECK_LEISE = true; history.back(); }
  zeichne();
}
function trainingFortsetzen(p, ti) { const ap = aktiverPlan(); TM.klein = false; if (!LAUF.gym) timerZeigen(); else if (ap && LAUF.plan === ap.id) raumStarten(ap, LAUF.tagNr - 1); else altesTraining(p, ti); }
/* Schnelle Wege im Menü (08.12.2026, vorher der Plus-Knopf auf „Heute“): innen im Viertelkreis, auf jeder Seite der App. Dahinter ist nichts Neues, jede ruft, was es schon gibt:
   Training starten oder fortsetzen (wie der Hauptknopf), Gewicht eintragen (Feld unter „Deine Ernährung“ auf der Status-Seite), Lauf einschicken (nicht im Beispiel).
   Kurzes Wort unter dem Kreis, der ganze Satz für Vorlesen und Tooltip (name). Keine Lückenfüller mehr: Essen und Übungen stehen ohnehin im Menü. */
function schnellAktionen(p) {
  const aktionen = [], heute = heuteIndex(), fertigGewaehlt = kundenTage(p).length >= planTage(p);
  let ti = tagFuer(p, heute), spaeter = false;
  if (ti < 0) { ti = (naechstesTraining(p, heute) || { ti: -1 }).ti; spaeter = true; }
  if (LAUF && LAUF.phase !== 'fertig') aktionen.push({ id: 'training', wort: 'Fortsetzen', name: 'Training fortsetzen', symbol: 'training', tun: () => trainingFortsetzen(p, ti) });
  else if (nurAnsehen(p)) aktionen.push({ id: 'training', wort: echterPlanId() ? 'Mein Plan' : 'Trainieren', name: echterPlanId() ? 'Mein Plan' : 'Testtraining machen mit dem Basic-Plan', symbol: 'training', tun: direktTrainieren });   // B16
  else if (fertigGewaehlt && ti >= 0) aktionen.push({ id: 'training', wort: 'Training', name: spaeter ? 'Nächstes Training starten' : 'Training starten', symbol: 'training', tun: () => laufStarten(p, ti) });
  const zahlen = Schutz.planFuerZahlen(p);
  if (zahlen && zahlen.e) aktionen.push({ id: 'gewicht', wort: 'Gewicht', name: 'Gewicht eintragen', symbol: 'waage', tun: () => {
    geh('status');
    setTimeout(() => { const f = document.getElementById('st-gewicht'); if (!f) return; f.scrollIntoView({ block: 'center' }); try { f.focus({ preventScroll: true }); f.select(); } catch (e) { /* nichts */ } }, 80);
  } });
  if (p.id !== 'beispiel') aktionen.push({ id: 'lauf', wort: 'Lauf', name: 'Lauf einschicken', symbol: 'lauf', tun: laufEinschicken });
  return aktionen;
}
function startKnopf(p, ti, text) {
  if (LAUF && LAUF.phase !== 'fertig') return h('button', { class: 'knopf haupt', type: 'button', onclick: () => trainingFortsetzen(p, ti), text: text === 'Training fortsetzen' ? text : 'Training läuft · fortsetzen' });
  if (nurAnsehen(p)) return null;   // B16
  return h('button', { class: 'knopf haupt', type: 'button', onclick: () => laufStarten(p, ti), text: text || 'Training starten' });
}
// Eine Übung für den Trainingslauf. tg: was im Plan stand, wenn der Kunde getauscht hat (steht im Text an Devin)
function laufEintrag(p, roh) {
  const u = uebung(roh), pz = u.pause, z = u.tausch, fokus = p.fokus && z && !z.art && !istSek(u) ? p.fokus : '';
  const e = { id: u.id, name: anzeigeName(u), saetze: Math.max(1, +satzZahl(p, u) || 1), dosis: dosis(u), sek: istSek(u),
    rir: u.rir ? bereich(Schutz.rirBremse(u.rir, p)) : '', pauseMin: pz.length ? auf15(pz[0]) : 60, pauseMax: pz.length ? auf15(pz[pz.length - 1]) : 90,
    tipp: fokus || (u.d.t || [])[0] || '', vorsicht: (u.d.v || [])[0] || '', angepasst: angepasst(p, u), log: [],
    merk: typeof u.d.c === 'string' ? u.d.c : '', atem: Schutz.atemText(u.at === 1 && z && z.art === 'tausch' ? 0 : u.at) };   // A-Lizenz Paket 8 (B08a): Merksatz und Atem-Hinweis je Übung
  if (z && z.art === 'tausch') e.tg = (UEBUNGEN[z.orig.i] || {}).n || z.orig.i;
  const sv = steigerungFuer(p, u, e); if (sv) e.sv = sv;   // Steigerungs-Vorschlag (11.12.2026): steht im Training, bleibt beim Neuladen gleich
  return e;
}
/* Steigerungs-Vorschlag (11.12.2026, Devins Fragekarte, Paket D:\DK-Coach\arbeit-steigerung): Satz 1 einer Übung steht schon auf dem neuen Gewicht,
   darunter eine ruhige Zeile mit dem Grund und „Wie letztes Mal“. Gerechnet wird in steigerung.js mit den Zahlen aus regeln_training.json (progression.app_vorschlag).
   Grundlage ist dieselbe Übung im letzten Training (dk_verlauf). Nach oben nie bei Schmerz, Notiz, Wochen-Check, pausierter Stelle, Einstieg oder Entlastung.
   Beispielplan: nie (erfundene Trainings). Punkte, Bestleistung, 30-Sekunden-Regel und Statistik rechnen wie bisher nur mit dem, was eingetragen ist. */
function steigerungFuer(p, u, e) {
  try {
    if (!p || p.id === 'beispiel' || !UEBUNGEN[u.id] || !STEIGERUNG || !STEIGERUNG.g) return null;
    const woche = (p.w || [])[aktuelleWoche(p)] || 'a';
    return Steigerung.vorschlag({ id: u.id, name: e.name, w: u.wdh, sek: e.sek, saetze: e.saetze, verlauf: verlaufListe(), jetzt: Date.now(), profil: Steigerung.profil(p, STEIGERUNG),
      sperre: { pause: !!Schutz.pause(p), bremse: !!Schutz.bremse(p), phase: woche, phaseText: (PHASE[woche] || PHASE.a)[2] },
      notizSchmerz, notizName: (id) => (NOTIZ_ARTEN.find((n) => n[0] === id) || [id, id])[1] }, STEIGERUNG);
  } catch (err) { return null; }   // lieber kein Vorschlag als ein Training, das nicht startet
}
// Unter den Feldern (nur Satz 1 der Übung): Grund, daneben „Wie letztes Mal“ (altes Gewicht) bzw. „Vorschlag … kg“ (zurück zum Vorschlag)
function vorschlagZeile(u) {
  const sv = u.sv;
  if (!sv || !sv.text || u.log.length) return null;
  let knopf = null;
  if (typeof sv.kg === 'number' && typeof sv.alt === 'number' && !koerperGew(u)) {
    const ist = String((LAUF.entwurf || {}).kg == null ? '' : LAUF.entwurf.kg).replace(',', '.'), aufAlt = ist !== '' && Math.round(+ist * 100) === Math.round(sv.alt * 100);
    knopf = h('button', { class: 'knopf text klein tm-vs-knopf', type: 'button', onclick: () => { entwurfSetzen('kg', String(aufAlt ? sv.kg : sv.alt)); stillNeu('.tm-vs-knopf'); },
      text: aufAlt ? STEIGERUNG.texte.knopf_neu.replace('{kg}', Steigerung.kgText(Math.round(sv.kg * 100))) : STEIGERUNG.texte.knopf_alt });
  }
  // Zahl und Einheit bleiben zusammen („+1 kg“, „2–3 s“), sonst bricht die Zeile auf schmalen Handys mitten darin um
  return h('p', { class: 'tm-vorschlag' + (knopf ? ' mit-knopf' : '') }, h('span', { class: 'tm-vs-text', text: sv.text.replace(/(\d) (?=(?:kg|s)\b)/g, '$1 ') }), knopf);
}
// „So steigerst du“ im Plan: der Satz aus app_vorschlag, wenn der Plan Übungen mit Gewicht hat (neue Pläne haben ihn schon im Text)
function steigerText(p) {
  const satz = STEIGERUNG && STEIGERUNG.satz, mitKg = satz && (p.t || []).some((t) => (t.u || []).some((x) => x && Array.isArray(STEIGERUNG.g[x.i])));
  return mitKg && p.pr.indexOf(satz) < 0 ? p.pr + ' ' + satz : p.pr;
}
// Tausch mitten im Training: nur solange die Übung noch keinen Satz hat. Seit Stufe 2f auch im 3D-Gym (Devin: „Ja, im Gym auch“): Die Station stellt sich in der Halle um (raum.js stationTauschen).
// i: welche Übung des Trainings (Standard: die aktuelle; in der Pause auch die nächste)
function laufSlot(i) {
  if (i == null) i = LAUF.ue;
  const e = LAUF.uebungen[i];
  if (!e || e.log.length || LAUF.zuZweit) return null;   // zu zweit: kein Tausch, der Partner macht dieselbe Übung
  const p = aktiverPlan(), roh = p && p.id === LAUF.plan && (p.t[LAUF.tagNr - 1] || { u: [] }).u[e.pl != null ? e.pl : i];   // pl: Platz im Plan (A-Lizenz: pausierte Übung fehlt im Lauf)
  return roh && roh.z ? uebung(roh) : null;
}
// Was er an dieser Stelle nehmen darf: die sicheren Ersatzübungen aus dem Plan ohne das, was im Training schon dran ist. Ist gerade getauscht, steht oben die Übung aus dem Plan
function laufWahl(i) {
  const slot = laufSlot(i);
  if (!slot) return { slot: null, wahl: [] };
  const jetzt = LAUF.uebungen[i].id, imLauf = new Set(LAUF.uebungen.map((x) => x.id));
  let wahl = tauschOptionen(slot).filter((a) => !imLauf.has(a.i) && !Schutz.pausiert(a.i, aktiverPlan()));   // A-Lizenz (B37): nichts, was die verletzte Stelle belastet
  if (jetzt !== slot.id && UEBUNGEN[slot.id]) wahl = [{ i: slot.id, orig: true }].concat(wahl.filter((a) => a.i !== slot.id));
  return { slot, wahl };
}
/* Kundenfeedback 30.11.2026 (Anruf bei Devin): Gerät besetzt, er hat getauscht, und die Übung „war einfach weg“. Der Tausch galt für immer (an jedem Tag mit der Übung),
   und nichts hat gezeigt, was passiert ist (der Hinweis lag unter dem Training). Seitdem gilt der Tausch im Training nur für dieses Training: Der Plan bleibt,
   beim nächsten Training ist die Übung wieder da. Für immer tauschen geht weiter auf der Plan-Seite („Lieber gleich eine andere Übung wählen“). */
function laufTauschen(i, slot, neuId) {
  const p = aktiverPlan(), z = slot && slot.tausch, alt = LAUF.uebungen[i];
  if (!p || !z || !alt || alt.log.length || !UEBUNGEN[neuId]) return;
  let roh;
  if (neuId === slot.id) roh = p.t[LAUF.tagNr - 1].u[alt.pl != null ? alt.pl : i];   // zurück zur Übung aus dem Plan (pl: Platz im Plan, 26.12.2026)
  else if (neuId === z.orig.i) roh = Object.assign({}, z.orig, { z: { ti: z.ti, orig: z.orig, art: '' } });
  else {
    const a = (z.orig.a || []).find((x) => x.i === neuId);
    if (!a) return;
    roh = Object.assign({}, z.orig, { e: undefined, j: undefined, b: undefined, y: undefined, nm: undefined, rt: undefined }, a, { x: 'Nur heute getauscht', z: { ti: z.ti, orig: z.orig, art: 'tausch' } });
  }
  const neu = laufEintrag(p, roh);
  if (alt.pl != null) neu.pl = alt.pl;   // sonst passt der nächste Tausch nicht mehr, wenn eine pausierte Übung fehlt (26.12.2026)
  LAUF.uebungen[i] = neu; if (LAUF.merk) delete LAUF.merk[i];
  if (TM.blatt === 'voll') TM.blatt = 'teil';   // die neue Übung gleich mit Figur zeigen (26.12.2026)
  LAUF.getauscht = neu.id === slot.id ? null : { i, von: alt.name, zu: neu.name, vonId: alt.id };
  if (i === LAUF.ue && LAUF.phase === 'satz') { pauseBeenden(); LAUF.seit = uhrJetzt(); LAUF.entwurf = null; LAUF.angehalten = null; }   // Feinschliff: „Übung starten“ bleibt, wenn noch nicht gestartet (wartet)
  LAUF.vor = [];   // Stufe 2g: Ein Tausch ist ein neuer Schritt, „Vor ›“ holt danach keine alte Pause mit der alten Übung
  TM.tausch = false; TM.tauschNaechste = false; laufSichern();
  toast(neu.id === slot.id ? 'Wieder wie im Plan: ' + neu.name : 'Nur heute: ' + neu.name);
  timerZeigen();
  if (TM.el) { TM.el.scrollTop = 0; const un = TM.el.querySelector('.tm-unten'); if (un) un.scrollTop = 0; }   // die Bestätigung steht oben (auch im Timer-Blatt)
  const kartenRolle = TM.gym && TM.el && TM.el.closest('.raum-inhalt'); if (kartenRolle) kartenRolle.scrollTop = 0;   // Stufe 2g: im Gym rollt die Karte, nicht TM.el
}
// „Rückgängig“: zurück zu der Übung, die vor dem Tausch dran war
function laufTauschZurueck() {
  const g = LAUF && LAUF.getauscht, w = g && laufWahl(g.i);
  if (!w || !w.slot) { if (LAUF) LAUF.getauscht = null; timerZeigen(); return; }
  laufTauschen(g.i, w.slot, g.vonId);
}
// Karte nach dem Tausch: was jetzt dran ist, dass der Plan bleibt, und „Rückgängig“
function tauschHinweis(i) {
  const g = LAUF.getauscht;
  if (!g || g.i !== i || !LAUF.uebungen[i] || LAUF.uebungen[i].log.length) return null;
  if (TM.gym) return h('div', { class: 'tm-karte tm-getauscht', role: 'status', style: 'display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px' },   // Stufe 2g: im Gym eine kurze Zeile, damit Satz, Ziel und Uhr ohne Rollen zu sehen sind
    h('small', { class: 'tm-label', style: 'margin:0', text: 'Nur heute getauscht' }), h('button', { class: 'knopf text klein', type: 'button', onclick: laufTauschZurueck, text: 'Rückgängig' }));
  return h('div', { class: 'tm-karte tm-getauscht', role: 'status' },
    h('small', { class: 'tm-label', text: 'Nur heute getauscht' }),
    h('p', null, 'Statt ', h('b', { text: g.von }), ' jetzt ', h('b', { text: g.zu }), '. Gleicher Muskel, gleiche Sätze. Dein Plan bleibt, wie er ist.'),
    h('button', { class: 'knopf text klein', type: 'button', onclick: laufTauschZurueck, text: 'Rückgängig' }));
}
// Auswahl beim Tauschen (aktuelle oder nächste Übung)
function tauschAuswahl(i, w, zu) {
  const u = LAUF.uebungen[i];
  return h('div', { class: 'tm-tausch' }, h('p', { text: 'Statt ' + u.name + ' heute. Tipp auf eine Übung und sieh sie dir in 3D an. Dein Plan bleibt, wie er ist.' }),
    h('div', { class: 'stapel' }, w.wahl.map((a) => tauschZeile(a, () => tauschAnsehen(a, 'Nur heute statt ' + u.name, () => { schliesseBlatt(); laufTauschen(i, w.slot, a.i); }, () => schliesseBlatt())))),
    h('button', { class: 'knopf text', type: 'button', onclick: zu, text: 'Doch nicht' }));
}
// Pause vor einer neuen Übung (Kundenfeedback 30.11.2026): ganz oben groß, was als Nächstes kommt, damit er gleich zum richtigen Gerät geht
function alsNaechstes(i) {
  const n = LAUF.uebungen[i];
  if (!n) return null;
  const d = UEBUNGEN[n.id] || {}, w = laufWahl(i);
  return h('section', { class: 'tm-als', 'aria-label': 'Als Nächstes: ' + n.name },
    h('span', { class: 'mini3d tm-als-bild' + (d.a ? '' : ' ohne'), 'aria-hidden': 'true', 'data-vorschau': d.a ? n.id : '' }, d.a ? '' : String(i + 1)),
    h('div', { class: 'tm-als-text' },
      h('small', { class: 'tm-label', text: 'Als Nächstes · Übung ' + (i + 1) + ' von ' + LAUF.uebungen.length }),
      h('b', { class: 'tm-als-name', text: n.name }),
      h('span', { class: 'tm-als-dosis', text: n.saetze + ' Sätze · ' + n.dosis })),
    w.wahl.length && !TM.tauschNaechste ? h('button', { class: 'knopf klein tm-als-knopf', type: 'button', onclick: () => { TM.tauschNaechste = true; TM.el && TM.el.classList.add('still'); timerZeigen(); }, text: 'Gerät besetzt? Übung tauschen' }) : null,
    w.wahl.length && TM.tauschNaechste ? tauschAuswahl(i, w, () => { TM.tauschNaechste = false; timerZeigen(); }) : null);
}
// A-Lizenz (Devin 01.12.2026): vorher der Tages-Check (B18), verletzte Stelle pausiert (B37). pl = Platz im Plan (für Tausch und Haken, wenn eine Übung wegfällt)
const schutzOpt = (p) => ({ h, plan: p || S.plan, toast, start: StartKnopf, neu: () => { zeichne(); if (LAUF && TM.el && !TM.gym && LAUF.phase !== 'fertig') timerZeigen(); }, frage: BasicPlan.laeuft(LAUF) ? null : (start) => frageBlatt(start), nurHilfe: BasicPlan.laeuft(LAUF) /* B11 */, gemeldet: () => { if (LAUF && LAUF.phase !== 'fertig') { LAUF.weh = true; laufSichern(); } }, beenden: LAUF && LAUF.phase !== 'fertig' ? () => laufBeenden('abgebrochen') : null });
// B16 Das Beispiel ist nur zum Ansehen. Wer trainieren will, kommt zum Basic-Plan, mit eigenem Plan auf diesem Handy zu diesem
const nurAnsehen = (p) => !!p && p.id === 'beispiel' && !p.basic;
function direktTrainieren() { if (echterPlanId()) return meinPlan(); beispielEnde(true); BasicPlan.oeffnen(); }
function laufStarten(p, ti, gym, mitPartner) {   // mitPartner(ues): erst einladen, das Training entsteht, wenn der Partner da ist (partnerBeginnen)
  if (!gym && nurAnsehen(p)) return direktTrainieren();   // B16
  if (!gym && !Schutz.vorTraining(p, () => laufStarten(p, ti, gym, mitPartner), schutzOpt(p))) return;
  const t = p.t[ti], ues = Schutz.ohnePause(t.u.map((roh, i) => Object.assign(laufEintrag(p, roh), { pl: i })), p);
  if (!ues.length) { toast('Heute fällt jede Übung wegen deiner verletzten Stelle weg. Gute Besserung!'); return; }
  if (mitPartner) { mitPartner(ues); return; }
  laufAnlegen(p, ti, gym, ues);
}
function laufAnlegen(p, ti, gym, ues, zweit) {
  const jetzt = Date.now(), t = p.t[ti];
  LAUF = { v: 1, ...(p.basic ? { basic: p.basic } : {}), plan: p.id, kunde: p.n || '', tagNr: ti + 1, tagName: t.n, start: jetzt, ue: 0, satz: 0, phase: 'satz', seit: jetzt, pauseZiel: 0,
    uebungen: ues, bs: (p.bs || []).filter(Boolean).slice(0, 8) };   // bs: Plan mit Beschwerden → nach dem Training nach den Schmerzen fragen
  TM.frage = false; TM.klein = false; TM.tausch = false; TM.tauschNaechste = false;
  if (gym) { LAUF.gym = true; LAUF.phase = 'frei'; }
  else LAUF.wartet = true;   // Feinschliff (11.12.2026, Kundenfeedback): die Satz-Uhr läuft erst ab „Übung starten“ (im Gym startet der Raum die Station)
  if (zweit) LAUF.zuZweit = 1;   // Zusammen trainieren: den Takt gibt der Partner-Server vor
  laufSichern(); if (!document.documentElement.dataset.welle) piep(1); wach(true); if (!gym) timerZeigen();   // S7: die Welle hat schon geklopft
  Schutz.bremsTipp(p, { h, ansagen });   // A-Lizenz Paket 6 (B38): mehr Reserve / nicht steigern, solange der Wochen-Check es sagt
}
/* ---------- Zusammen trainieren („Dual-System“, 15.12.2026, Paket D:/DK-Coach/arbeit-redesign-1512/partner-runde-2) ----------
   Der Kunde lädt jemanden per QR-Code ein, der ohne Konto im Browser mitmacht (/partner/). Einer trainiert, der andere hat Pause, dann wechseln sie.
   partner.js und alles Weitere lädt erst beim Antippen der Leiste (oder wenn ein gemeinsames Training noch offen ist). Ohne partner_server in kontakt.json gibt es nichts davon.
   LAUF bleibt die eine Wahrheit: LAUF.zuZweit = 1 heißt nur, dass der Partner-Server den Takt vorgibt (wer ist dran, wie lange Pause). Gewicht, Wiederholungen, Punkte,
   Verlauf und Statistik schreibt wie immer nur diese Datei. Von außen kommt allein partnerStand an, mit geprüften Zahlen. */
let PARTNER = null;   // die Steuerung aus partner.js, null = allein (oder sie lädt noch)
const PARTNER_KEY = 'dk_partner', PARTNER_TAG = 'dk_partner_tag';   // Schlüssel der Sitzung (partner-verbindung.js) und das Training, das dazu gehört
const zuZweit = () => !!(LAUF && LAUF.zuZweit);
const partnerOffen = () => { try { return !!KONTAKT.partner && !!localStorage.getItem(PARTNER_KEY); } catch (e) { return false; } };
let partnerModul = null;
const partnerLaden = () => { if (!partnerModul) { partnerModul = import('./partner.js').then(async (m) => { await m.bereitMachen(); return m; }); partnerModul.catch(() => { partnerModul = null; }); } return partnerModul; };
const partnerVergessen = () => { speicher.schreib(PARTNER_KEY, null); speicher.schreib(PARTNER_TAG, null); };
// Ein Tipp auf die Leiste zählt wie START („Ich bin heute fit“, die Hinweise stehen darüber) und führt gleich zum QR-Code
function partnerEinladen(p, ti) {
  if (!KONTAKT.partner || PARTNER || nurAnsehen(p) || (LAUF && LAUF.phase !== 'fertig')) return;
  if (navigator.onLine === false) { toast('Zum Einladen brauchst du kurz Internet.'); return; }
  Schutz.fitMerken(p);
  laufStarten(p, ti, false, (ues) => partnerLaden().then((m) => {
    if (PARTNER || (LAUF && LAUF.phase !== 'fertig')) return;
    speicher.schreib(PARTNER_TAG, { plan: p.id, ti, ues, wann: Date.now() });
    PARTNER = partnerSteuerung(m);
    return PARTNER.einladen(ues.map((e) => ({ i: e.id, s: e.saetze, w: uebung(p.t[ti].u[e.pl]).wdh, k: e.sek ? 1 : 0, p: e.pauseMax })));
  }).catch(() => toast('Das lädt gerade nicht. Prüf kurz dein Internet.')));
}
const partnerSteuerung = (m) => m.steuerung({ h, server: KONTAKT.partner, ablage: localStorage, schluessel: PARTNER_KEY, seite: new URL('partner/', location.href.split('#')[0].split('?')[0]).href, toast, ansagen,
  blatt: oeffneBlatt, blattZu: schliesseBlatt, nachDemBlatt, offen: zuZweit, vergessen: () => { PARTNER = null; partnerVergessen(); },
  beginnen: partnerBeginnen, stand: partnerStand, neuZeichnen: () => { if (!TM.klein) timerZeigen(); }, ton: (x) => piep(x === 'dran' || x === 'los' ? 2 : 1), fertig: partnerFertig, allein: partnerAllein });
// Beide sind da und der Kunde hat „Training starten“ getippt: Erst jetzt entsteht das Training, mit genau den Übungen aus der Einladung
function partnerBeginnen() {
  const g = speicher.lies(PARTNER_TAG, null), p = S.plan;
  if (!g || !p || p.id !== g.plan || !p.t[g.ti] || !Array.isArray(g.ues) || !g.ues.length || (LAUF && LAUF.phase !== 'fertig')) { PARTNER = null; partnerVergessen(); toast('Das gemeinsame Training passt nicht mehr zu deinem Plan.'); return false; }
  laufAnlegen(p, g.ti, false, g.ues, true); return true;
}
// Der Takt vom Partner-Server: x = { ue, satz, lage, lauf: ms seit Satzbeginn, rest: ms Pause oder null, halt: ms angehalten oder null }. Doppelt aufgerufen ändert es nichts
function partnerStand(x) {
  if (!zuZweit() || LAUF.phase === 'fertig' || TM.speichert) return;
  const ziel = LAUF.uebungen[x.ue], bild = () => [LAUF.phase, LAUF.ue, LAUF.satz, !!LAUF.wartet, !!LAUF.angehalten].join('|'), vorher = bild(), pauseVorher = LAUF.pauseZiel || 0; if (!ziel) return;
  if (x.halt != null) { if (!LAUF.angehalten) LAUF.angehalten = uhrJetzt() - x.halt; } else pauseBeenden();
  const jetzt = uhrJetzt(), da = aktUe(), gleich = x.ue === LAUF.ue;
  if (x.lage === 'satz') {
    if (LAUF.phase !== 'satz' || LAUF.wartet || !gleich || LAUF.satz !== Math.min(x.satz, ziel.saetze - 1)) {
      if (!gleich || LAUF.phase !== 'satz') LAUF.entwurf = null;
      Object.assign(LAUF, { phase: 'satz', ue: x.ue, satz: Math.min(x.satz, ziel.saetze - 1), wartet: false, uebungFertig: false, gespeichert: null, getauscht: null, seit: jetzt - x.lauf }); sperre(450);
    } else if (Math.abs(LAUF.seit - (jetzt - x.lauf)) > 400) LAUF.seit = jetzt - x.lauf;
  } else if (gleich ? da.log.length : x.ue === LAUF.ue + 1 && da.log.length && LAUF.satz >= da.saetze - 1) {   // Pause nach einem eigenen Satz, auch schon vor der nächsten Übung („Als Nächstes“)
    if (LAUF.phase === 'satz') { LAUF.phase = 'pause'; LAUF.wartet = false; LAUF.seit = da.log[da.log.length - 1].e; }
    if (gleich && x.lage === 'raus' && LAUF.satz < da.saetze - 1) { LAUF.satz = da.saetze - 1; LAUF.uebungFertig = false; }   // Rest der Übung ausgelassen
    if (LAUF.phase === 'pause' && LAUF.satz >= da.saetze - 1 && !LAUF.uebungen[LAUF.ue + 1]) LAUF.phase = 'letzter';
    if (x.rest != null) LAUF.pauseZiel = (jetzt - LAUF.seit + x.rest) / 1000;
  } else if (!gleich || LAUF.phase !== 'satz' || !LAUF.wartet) Object.assign(LAUF, { phase: 'satz', ue: x.ue, satz: Math.min(x.satz, ziel.saetze - 1), wartet: true, uebungFertig: false, gespeichert: null, getauscht: null, entwurf: null, seit: jetzt });
  if (bild() === vorher) { if (Math.abs((LAUF.pauseZiel || 0) - pauseVorher) > 1) laufSichern(); return; }
  laufSichern(); if (TM.el) timerZeigen();
}
// Beide sind durch: derselbe Abschluss wie mit dem Schieber
function partnerFertig() { partnerLoesen('still'); if (!LAUF || LAUF.phase === 'fertig') return; TM.klein = false; const text = spielEinheit(S.plan); laufBeenden('fertig'); spielToast(text); }
// Takt wieder vom eigenen Handy. Kurz Luft lassen (mindestens 10 s), damit die nächste Runde nicht im selben Moment von selbst losgeht
function partnerLoesen(wie) {
  const P = PARTNER, war = zuZweit(); PARTNER = null;
  if (war) { delete LAUF.zuZweit; pauseBeenden(); if (LAUF.phase === 'pause') LAUF.pauseZiel = Math.max(LAUF.pauseZiel, (uhrJetzt() - LAUF.seit) / 1000 + 10); laufSichern(); }
  if (P) P.loesen(wie);
  if (P || war || partnerOffen()) speicher.schreib(PARTNER_TAG, null);
  if (!P) speicher.schreib(PARTNER_KEY, null);
}
function partnerAllein(warum, wer) {
  partnerLoesen(warum === 'selbst' ? 'allein' : 'still');
  toast({ selbst: 'Du trainierst allein weiter.', gegangen: (wer || 'Dein Partner') + ' ist gegangen. Du trainierst allein weiter.', ersetzt: 'Das gemeinsame Training läuft in einem anderen Fenster. Hier geht es allein weiter.' }[warum] || 'Dein Partner ist nicht mehr verbunden. Du trainierst allein weiter.');
  if (LAUF && LAUF.phase !== 'fertig' && TM.el) { TM.frage = false; timerZeigen(); }
}
// App neu geöffnet: gemeinsames Training oder offene Einladung wieder aufnehmen. Klappt es nicht, geht das Training allein weiter
function partnerWieder() {
  if (PARTNER || (!partnerOffen() && !zuZweit())) return;
  if (!partnerOffen()) { partnerAllein('weg'); return; }
  if (!S.plan || (LAUF && LAUF.phase !== 'fertig' && !zuZweit())) { partnerVergessen(); return; }
  partnerLaden().then((m) => { if (PARTNER) return; PARTNER = partnerSteuerung(m); if (PARTNER.fortsetzen()) { if (TM.el) timerZeigen(); return; } PARTNER = null; if (zuZweit()) partnerAllein('weg'); else partnerVergessen(); }).catch(() => { if (zuZweit()) partnerAllein('weg'); });
}
// Die Leiste auf „Heute“: nur wenn auch START da ist
const partnerLeiste = (p) => (KONTAKT.partner && !(LAUF && LAUF.phase !== 'fertig') ? StartKnopf.zusammen({ h, tun: () => mitWem(p), vorladen: () => { partnerLaden().catch(() => {}); gruppeLaden().catch(() => {}); } }) : null);
/* ---------- Als Gruppe: Rundlauf für 2 oder 3 (27.12.2026, Devin: „ich will mit meinem Partner trainieren, ich will mit Kollegen trainieren, das ist maximal, dann sind 3 Leute da“) ----------
   „Mit einem Partner“ bleibt genau wie bisher (der eigene Plan, abwechselnd). „Als Gruppe“ baut ein eigenes Workout für alle (gruppe.js, gruppe-plan.js), jeder steht an einer anderen Station, alle paar Sekunden wird gewechselt.
   Der Rundlauf läuft in einem eigenen Fenster über der App. Er ist KEIN Training aus dem Plan: LAUF, Verlauf, Punkte und Haken bleiben unberührt, gemerkt wird nur eine kurze Liste (dk_gruppe, ohne Namen). */
let GRUPPE = null, gruppeModul = null;
const GRUPPE_KEY = 'dk_gruppe_sitzung', GRUPPE_LISTE = 'dk_gruppe';
const gruppeLaden = () => { if (!gruppeModul) { gruppeModul = import('./gruppe.js').then(async (m) => { await m.bereitMachen(); return m; }); gruppeModul.catch(() => { gruppeModul = null; }); } return gruppeModul; };
const gruppeGeht = (p) => !!KONTAKT.partner && !!p && !PARTNER && !GRUPPE && !nurAnsehen(p) && !(LAUF && LAUF.phase !== 'fertig');
const rundlaufZeile = (p) => (gruppeGeht(p) ? StartKnopf.rundlauf({ h, tun: () => gruppeStarten(p) }) : null);   // Ruhetag oder heute schon trainiert: Freunde sind trotzdem da
function mitWem(p) {
  if (!gruppeGeht(p)) return;
  gruppeLaden().then((m) => {
    if (!gruppeGeht(p) || BLATT) return;
    const weg = (tun) => () => { schliesseBlatt(true); nachDemBlatt(tun); }, k = (f, t) => m.kreisBild(h, f, t);
    oeffneBlatt('Mit wem trainierst du?', null, h('div', { class: 'gp-mitwem' },
      h('button', { type: 'button', onclick: weg(() => partnerEinladen(p, tagFuer(p, heuteIndex()))) }, h('span', { class: 'gp-mitwem-bild', 'aria-hidden': 'true' }, k('eins', 'DU'), k('zwei', '+1')), h('span', null, h('b', { text: 'Mit einem Partner' }), h('small', { text: 'Dein Plan von heute. Ihr wechselt euch Satz für Satz ab.' }))),
      h('button', { type: 'button', onclick: weg(() => gruppeStarten(p, true)) }, h('span', { class: 'gp-mitwem-bild', 'aria-hidden': 'true' }, k('eins', 'DU'), k('zwei', '+1'), k('drei', '+2')), h('span', null, h('b', { text: 'Als Gruppe' }), h('small', { text: 'Rundlauf für 2 oder 3, extra für euch gebaut.' })))));
  }).catch(() => toast('Das lädt gerade nicht. Prüf kurz dein Internet.'));
}
// Tages-Check: „Als Gruppe“ steht am Trainingstag unter START und dessen Hinweisen (hinweisStand) und zählt darum wie START. Die Zeile am Ruhetag hat keine Hinweise über sich: Dort fragt immer das Blatt „Bist du heute fit?“
function gruppeStarten(p, hinweisStand) {
  if (!gruppeGeht(p)) return;
  if (navigator.onLine === false) { toast('Zum Einladen brauchst du kurz Internet.'); return; }
  if (hinweisStand) Schutz.fitMerken(p); if (!Schutz.vorTraining(p, () => gruppeStarten(p), schutzOpt(p))) return;
  gruppeLaden().then((m) => { if (gruppeGeht(p)) gruppeFenster(m, p).neu(); }).catch(() => toast('Das lädt gerade nicht. Prüf kurz dein Internet.'));
}
function gruppeFenster(m, p) {
  const wurzel = h('div', { class: 'gp' }), el = h('div', { class: 'gp-fenster', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Rundlauf als Gruppe' }, wurzel), vorher = document.activeElement;
  const roh = speicher.lies(GRUPPE_LISTE, []), liste = Array.isArray(roh) ? roh.filter((x) => x && typeof x === 'object') : [], l = liste[0];
  document.body.append(el); document.body.style.overflow = 'hidden';
  if (!(history.state && history.state.gruppe)) history.pushState({ gruppe: 1 }, '');
  GRUPPE = m.gruppe({ h, wurzel, server: KONTAKT.partner, ablage: localStorage, schluessel: GRUPPE_KEY, seite: new URL('partner/gruppe/', location.href.split('#')[0].split('?')[0]).href, toast, ansagen, wach, ton: gefuehl, lade3d,
    buehne: () => Promise.resolve({ buehne }), daten: (id) => UEBUNGEN[id] || null, sperre: (id) => Schutz.pausiert(id, p), zuletzt: l && Array.isArray(l.s) ? l.s : [],
    letzter: l && l.n > 0 && l.m > 0 ? 'Dein letzter Rundlauf: ' + l.n + (l.n === 1 ? ' Station' : ' Stationen') + ' in ' + l.m + (l.m === 1 ? ' Minute.' : ' Minuten.') : '',
    bericht: (b) => { if (b.stationen > 0) speicher.schreib(GRUPPE_LISTE, [{ d: datumHeute(), m: b.min, n: b.stationen, l: b.leute, s: b.plan }].concat(liste).slice(0, 30)); },
    zu: () => { GRUPPE = null; el.remove(); document.body.style.overflow = ''; if (history.state && history.state.gruppe) { ZURUECK_LEISE = true; history.back(); } if (vorher && vorher.isConnected) { try { vorher.focus({ preventScroll: true }); } catch (e) { /* egal */ } } } });
  GRUPPE.el = el; return GRUPPE;
}
// App neu geöffnet: offener Rundlauf geht an derselben Stelle weiter
function gruppeWieder() {
  let da = false; try { da = !!KONTAKT.partner && !!localStorage.getItem(GRUPPE_KEY); } catch (e) { /* ohne Speicher gibt es nichts */ }
  const weg = () => { speicher.schreib(GRUPPE_KEY, null); speicher.schreib(GRUPPE_KEY + '_ich', null); };
  if (!da) return; if (!gruppeGeht(S.plan)) { weg(); return; }
  gruppeLaden().then((m) => { if (!gruppeGeht(S.plan)) return; const g = gruppeFenster(m, S.plan); if (!g.fortsetzen()) g.weg(); }).catch(() => {});
}
const aktUe = () => LAUF.uebungen[LAUF.ue];
/* ---------- Zwischen den Übungen hin und zurück (26.12.2026, Kundenwunsch über Devin: „mit den Übungen hin und zurück gehen … aber nicht zu viele Knöpfe“) ----------
   Unten steht immer an derselben Stelle „‹ Vorige · Übung 2 von 6 · Nächste ›“ (ueNav). Gewechselt wird nur, was man sieht: Kein eingetragener Satz geht dabei verloren.
   Jede offene Übung merkt sich ihren Stand (LAUF.merk[Platz]: Satz, getippte Zahlen, Uhr; merk.p = die Pause zwischen zwei Übungen). Eine Pause zählt weiter, auch wenn man woanders schaut
   (der Körper ruht ja), eine Satz-Uhr steht, bis man zurück ist. Fertige Übungen zeigen ihre Sätze zum Ändern (phase 'rueck').
   Nach jeder Übung kommt die nächste, die noch Sätze offen hat. Ist danach nichts mehr offen, kommt der Abschluss, mit Hinweis auf Ausgelassenes.
   Im 3D-Gym geht man zu den Stationen, zu zweit gibt der Partner-Server die Reihenfolge vor: Dort wechselt man nicht von Hand. */
const ueFertig = (u) => !!u && u.log.length >= u.saetze;
// Während des Trainings eine verletzte Stelle gemeldet: Übungen, die sie belasten, sind auch heute schon gesperrt (strenger als vorher: da liefen sie im laufenden Training weiter)
const ruhtUe = (u) => !!u && !LAUF.gym && !LAUF.zuZweit && !ueFertig(u) && !!S.plan && S.plan.id === LAUF.plan && Schutz.pausiert(u.id, S.plan);
const naechsteOffen = (i) => LAUF.uebungen.findIndex((u, k) => k > i && !ueFertig(u) && !ruhtUe(u));
const folgeUe = () => (LAUF.gym || LAUF.zuZweit ? (LAUF.uebungen[LAUF.ue + 1] ? LAUF.ue + 1 : -1) : naechsteOffen(LAUF.ue));   // Platz der Übung nach dieser, -1 = keine
const zwischenUe = () => { const u = aktUe(); return u && !LAUF.gym && LAUF.phase === 'pause' && (LAUF.satz >= u.saetze - 1 || ruhtUe(u)) ? folgeUe() : -1; };   // Pause vor einer neuen Übung: deren Platz
const zeigtUe = () => { const z = zwischenUe(); return z >= 0 ? z : LAUF.ue; };   // die Übung, die man gerade sieht
const wechselGeht = () => !!LAUF && !LAUF.gym && !TM.gym && !LAUF.zuZweit && ['satz', 'pause', 'rueck', 'letzter'].indexOf(LAUF.phase) >= 0;
const UE_FELDER = ['ue', 'satz', 'phase', 'seit', 'pauseZiel', 'uebungFertig', 'spruch', 'bonus', 'gespeichert', 'wartet', 'entwurf'];
const ueVergiss = (i) => { if (LAUF.merk) { delete LAUF.merk.p; delete LAUF.merk[i]; } };
function ueMerken() {
  const M = LAUF.merk = Object.assign({}, LAUF.merk), z = zwischenUe();
  if (LAUF.phase !== 'satz' && LAUF.phase !== 'pause') return;
  const o = { n: aktUe().log.length, stand: Math.max(0, uhrJetzt() - LAUF.seit) }; UE_FELDER.forEach((k) => { o[k] = LAUF[k]; });
  if (z >= 0) { o.ziel = z; M.p = o; } else M[LAUF.ue] = o;
}
// Übung i zeigen, so wie man sie verlassen hat. frisch: nach einer Pause, die neue Übung wartet auf „Übung starten“ (getippte Zahlen bleiben)
function ueLaden(i, frisch) {
  const jetzt = uhrJetzt(), M = LAUF.merk || {}, u = LAUF.uebungen[i], fertig = ueFertig(u), ruht = (o) => (jetzt - o.seit) / 1000 < o.pauseZiel;
  const p = !frisch && M.p && M.p.ziel === i && ruht(M.p) && LAUF.uebungen[M.p.ue] && LAUF.uebungen[M.p.ue].log.length === M.p.n ? M.p : null, m = M[i];
  const o = p || (!frisch && m && !fertig && u.log.length === m.n && (m.phase !== 'pause' || ruht(m)) ? m : null);
  Object.assign(LAUF, { ue: i, satz: Math.min(u.log.length, u.saetze - 1), phase: !fertig ? 'satz' : i === LAUF.uebungen.length - 1 ? 'letzter' : 'rueck', seit: jetzt, pauseZiel: 0,
    uebungFertig: false, bonus: null, gespeichert: null, wartet: !fertig, angehalten: null, entwurf: (m && !fertig && m.entwurf) || null });
  if (o) {
    UE_FELDER.forEach((k) => { LAUF[k] = o[k]; });
    if (LAUF.phase === 'pause') LAUF.pauseZiel = Math.max(LAUF.pauseZiel, (jetzt - LAUF.seit) / 1000 + 10);   // kurz Luft, damit sie nicht im selben Moment von selbst weitergeht
    else LAUF.seit = LAUF.wartet ? jetzt : jetzt - o.stand;
  }
  if (LAUF.phase === 'satz' && LAUF.wartet && !u.log.length) (LAUF.wartAb = LAUF.wartAb || {})[i] = jetzt;   // Auftrag 17c: ab hier wartet die Übung; bis hier war Pause
  if (!p && LAUF.merk) delete LAUF.merk[i];
}
function geheZu(i, richtung) {
  if (!wechselGeht() || !LAUF.uebungen[i] || i === zeigtUe() || TM.speichert || gesperrt()) return;
  pauseBeenden(); ueMerken(); ueLaden(i); if (TM.blatt === 'voll') TM.blatt = 'teil';   // Name und Figur der Übung zeigen
  TM.tausch = false; TM.tauschNaechste = false; TM.fehler = null; TM.rir = false;
  laufSichern(); sperre(200); piepLeise();
  ansagen('Übung ' + (zeigtUe() + 1) + ' von ' + LAUF.uebungen.length + ': ' + LAUF.uebungen[zeigtUe()].name);
  timerZeigen();
  const b = richtung && TM.el && TM.el.querySelector('.tm-nav-' + richtung + ':not(:disabled)'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* egal */ }
}
const piepLeise = () => gefuehl('klick');   // nur ein kurzes Klopfen, kein Ton
// Die feste Leiste ganz unten: an jeder Stelle im Training gleich, auch bei hochgezogenem Blatt. Die Mitte zeigt alle Übungen
function ueNav() {
  if (!LAUF || TM.gym || LAUF.phase === 'fertig') return null;
  const i = zeigtUe(), n = LAUF.uebungen.length, geht = wechselGeht();
  const pfeil = (j, r, wort, zeichen) => { const z = LAUF.uebungen[j];
    return h('button', { class: 'tm-nav-pfeil tm-nav-' + r, type: 'button', disabled: !z, 'aria-label': wort + ' Übung' + (z ? ': ' + z.name : ': gibt es nicht'), onclick: () => geheZu(j, r) }, ikon(zeichen), h('span', { text: wort })); };
  return h('nav', { class: 'tm-nav' + (geht ? '' : ' fest'), 'aria-label': 'Zwischen den Übungen wechseln' },
    geht ? pfeil(i - 1, 'zurueck', 'Vorige', 'zurueck') : null,
    h('button', { class: 'tm-nav-mitte', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': 'Übung ' + (i + 1) + ' von ' + n + '. Alle Übungen zeigen', onclick: uebersichtBlatt },
      h('b', { text: 'Übung ' + (i + 1) + ' von ' + n }),
      h('span', { class: 'tm-nav-punkte', 'aria-hidden': 'true' }, LAUF.uebungen.map((u, k) => h('i', { class: (ueFertig(u) ? 'an' : u.log.length ? 'halb' : '') + (k === i ? ' jetzt' : '') })))),
    geht ? pfeil(i + 1, 'vor', 'Nächste', 'vor') : null);
}
const blattOffen = (titel, unter, inhalt) => { oeffneBlatt(titel, unter, inhalt, () => { TM.notiz = false; }); TM.notiz = true; };   // solange es offen ist, geht die Pause nicht von selbst weiter (timerTick)
function uebersichtBlatt() {
  if (!LAUF || LAUF.phase === 'fertig') return;
  const da = zeigtUe(), geht = wechselGeht();
  blattOffen('Deine Übungen', geht ? 'Tipp auf eine Übung, um hinzugehen' : 'Zu zweit gebt ihr den Takt gemeinsam vor', h('div', { class: 'tm-ueber' }, LAUF.uebungen.map((u, k) => {
    const stand = (u.log.length ? u.log.length + ' von ' + u.saetze : u.saetze) + (u.saetze === 1 ? ' Satz' : ' Sätzen').replace(/n$/, u.log.length ? 'n' : '') + (ueFertig(u) ? ' · geschafft' : ruhtUe(u) ? ' · pausiert wegen deiner Verletzung' : k === da ? ' · hier bist du' : '');
    return h('button', { class: 'tm-ueber-zeile' + (k === da ? ' da' : '') + (ueFertig(u) ? ' an' : ''), type: 'button', 'aria-current': k === da ? 'step' : null, disabled: !geht && !u.log.length, onclick: () => {
      schliesseBlatt(); if (geht) geheZu(k); else nachDemBlatt(() => blattOffen('Sätze ändern', u.name, satzChips(k))); } },
      h('i', { 'aria-hidden': 'true', html: ueFertig(u) ? HAKEN : null, text: ueFertig(u) ? null : String(k + 1) }), h('span', null, h('b', { text: u.name }), h('small', { text: stand })));
  })));
}
/* Einen Satz ändern oder löschen, solange das Training läuft (26.12.2026): vorher ging nur der letzte Satz in der Pause, und „Zurück“ nahm ganze Sätze weg */
const satzKurz = (s, u) => { const kg = zahlOderNull(s.kg), w = zahlOderNull(s.wdh), zk = kg != null ? String(kg).replace('.', ',') : ''; return kg != null && w != null ? zk + ' kg × ' + w + (u.sek ? ' s' : '') : kg != null ? zk + ' kg' : w != null ? w + (u.sek ? ' s' : ' Wdh') : 'eintragen'; };
function satzChips(i) {
  const u = LAUF.uebungen[i]; if (!u || !u.log.length) return null;
  return h('div', { class: 'tm-saetze', role: 'group', 'aria-label': 'Deine Sätze. Antippen zum Ändern' }, u.log.map((s, k) => h('button', { class: 'tm-satz-chip', type: 'button', 'aria-haspopup': 'dialog',
    'aria-label': 'Satz ' + (k + 1) + ': ' + satzKurz(s, u) + '. Ändern', onclick: () => satzAendern(i, k) }, h('small', { text: 'Satz ' + (k + 1) }), h('b', { text: satzKurz(s, u) }))));
}
function satzAendern(i, k) {
  const u = LAUF && LAUF.phase !== 'fertig' && LAUF.uebungen[i], s = u && u.log[k]; if (!s) return;
  const f = zahlFelder('sa', zahlOderNull(s.kg), zahlOderNull(s.wdh), !!u.sek), meldung = h('p', { class: 'meldung klein stopp', role: 'alert', hidden: true });
  const fehler = (text) => { meldung.textContent = text; meldung.hidden = false; }, voll = 'Nicht gespeichert. Der Speicher auf diesem Handy ist voll oder gesperrt.';
  [f.kg, f.wdh].forEach((x) => x.addEventListener('input', () => { meldung.hidden = true; }));
  const knopf = h('button', { class: 'knopf haupt', type: 'button', text: 'Speichern' });
  knopf.addEventListener('click', () => {
    meldung.hidden = true;
    const kg = feldZahl(f.kg.value, KG_MAX), w = feldZahl(f.wdh.value, WDH_MAX, true);
    if (kg === undefined || w === undefined) { fehler(ZAHL_TEXT[kg === undefined ? 'kg' : 'wdh']); return; }
    KN.speichern(knopf, () => { const alt = [s.kg, s.wdh]; s.kg = feldText(kg); s.wdh = feldText(w); if (laufSichern()) return true; s.kg = alt[0]; s.wdh = alt[1]; return false; },
      { gut: 'Gespeichert', zeigen: 450, danach: () => { if (knopf.isConnected) schliesseBlatt(); if (TM.el && LAUF) stillNeu(); toast('Satz ' + (k + 1) + ' geändert.'); }, fehler: () => fehler(voll) });
  });
  // Aus Versehen gespeichert: Satz löschen und nochmal machen. Zu zweit nicht, dort zählt der Server die Sätze mit
  const weg = LAUF.zuZweit ? null : h('button', { class: 'knopf text klein tm-satz-weg', type: 'button', text: 'Satz löschen' });
  if (weg) weg.addEventListener('click', () => {
    if (!weg.dataset.sicher) { weg.dataset.sicher = '1'; weg.textContent = 'Wirklich löschen? Nochmal tippen'; return; }
    if (!LAUF || LAUF.uebungen[i] !== u || u.log[k] !== s) return;
    u.log.splice(k, 1);
    if (i === LAUF.ue && LAUF.phase === 'satz') LAUF.satz = u.log.length;   // der laufende Satz läuft weiter, er rückt nur eins vor
    else { ueVergiss(i); ueLaden(i, true); if (k === u.log.length) LAUF.entwurf = { kg: String(s.kg == null ? '' : s.kg), wdh: String(s.wdh == null ? '' : s.wdh) }; }
    laufSichern(); schliesseBlatt(); if (TM.el) timerZeigen(); toast('Satz ' + (k + 1) + ' gelöscht.');
  });
  let felder = null;
  const zg = koerperGew(u) && !zgDa(s.kg) ? { art: 'knopf', oeffnen: () => { const neu = eingabeFelder(u, f.kg, f.wdh, 'sa'); felder.replaceWith(neu); felder = neu; try { f.kg.focus(); } catch (e) { /* egal */ } } } : null;
  felder = eingabeFelder(u, f.kg, f.wdh, 'sa', undefined, zg);
  blattOffen('Satz ' + (k + 1) + ' ändern', u.name, [felder, meldung, knopf, weg]);
}
/* Schritt zurück an der Gym-Station (Kundenfeedback 30.11.2026, seit 26.12.2026 nur noch dort, sonst ueNav): Vor jedem Schritt nach vorne merkt sich das Training den Stand.
   „‹ Zurück“ holt ihn wieder: Sätze danach sind aus dem Bericht weg. „Vor ›“ holt den Schritt genau so zurück. Höchstens 20 Schritte, nur auf diesem Handy. */
// Feinschliff (11.12.2026): wartet (noch nicht „Übung starten“) und angehalten (Satz-Uhr angehalten seit) gehören zum Schritt. So holt „Vor ›“ eine angehaltene Uhr angehalten zurück, keine Pausenzeit wird Satz-Zeit.
const SCHRITT_FELDER = ['ue', 'satz', 'phase', 'seit', 'pauseZiel', 'uebungFertig', 'spruch', 'bonus', 'gespeichert', 'getauscht', 'uebungen', 'wartet', 'angehalten'];
function schnappschuss() { const o = {}; SCHRITT_FELDER.forEach((k) => { o[k] = LAUF[k]; }); o.stand = Math.max(0, (LAUF.angehalten || uhrJetzt()) - LAUF.seit); return JSON.stringify(o); }
function schrittRein(s) { if (!LAUF.gym) return; LAUF.zurueck = (LAUF.zurueck || []).concat(s).slice(-20); LAUF.vor = []; }
function schrittLaden(s) {   // die Zeit geht dort weiter, wo sie beim Verlassen stand (Kundenfeedback 24.12.2026), sie beginnt nicht neu
  const o = JSON.parse(s); SCHRITT_FELDER.forEach((k) => { LAUF[k] = o[k]; });
  if (o.stand >= 0) LAUF.seit = uhrJetzt() - o.stand;
  if (LAUF.phase === 'pause') LAUF.pauseZiel = Math.max(LAUF.pauseZiel, (uhrJetzt() - LAUF.seit) / 1000 + 15);   // eine abgelaufene Pause springt nicht sofort wieder weiter
}
function schrittGeht(liste) {
  if (!LAUF || !Array.isArray(liste) || !liste.length || LAUF.phase === 'fertig' || LAUF.zuZweit || !TM.gym) return false;
  try { return JSON.parse(liste[liste.length - 1]).ue === LAUF.ue; } catch (e) { return false; }   // im Gym nur innerhalb der Station
}
const kannZurueck = () => schrittGeht(LAUF && LAUF.zurueck), kannVor = () => schrittGeht(LAUF && LAUF.vor);
function schrittWechsel(zurueck) {
  if (!(zurueck ? kannZurueck() : kannVor()) || gesperrt() || TM.speichert) return;
  pauseBeenden();   // Auftrag 17
  const jetzt = schnappschuss(), von = zurueck ? LAUF.zurueck : LAUF.vor, nach = zurueck ? 'vor' : 'zurueck';
  try { schrittLaden(von.pop()); LAUF.angehalten = null; } catch (e) { return; }
  LAUF[nach] = (LAUF[nach] || []).concat(jetzt).slice(-20);
  LAUF.entwurf = null; TM.tausch = false; TM.tauschNaechste = false; TM.fehler = null; TM.rir = false;
  laufSichern(); sperre(350);
  const u = aktUe();
  toast(zurueck ? 'Zurück: ' + u.name + ', Satz ' + (LAUF.satz + 1) : 'Wieder vor: ' + u.name);
  timerZeigen();
}
function schrittLeiste() {
  const zk = kannZurueck(), vk = kannVor();
  if (!zk && !vk && !(LAUF.zurueck || []).length && LAUF.phase === 'satz' && LAUF.ue === 0 && LAUF.satz === 0) return null;   // ganz am Anfang gibt es nichts zurück
  return h('div', { class: 'tm-schritte' },
    h('button', { class: 'knopf klein tm-pfeil', type: 'button', disabled: !zk, 'aria-label': 'Einen Schritt zurück', onclick: () => schrittWechsel(true) }, h('span', { 'aria-hidden': 'true', text: '‹' }), ' Zurück'),
    vk ? h('button', { class: 'knopf klein tm-pfeil', type: 'button', 'aria-label': 'Wieder einen Schritt vor', onclick: () => schrittWechsel(false) }, 'Vor ', h('span', { 'aria-hidden': 'true', text: '›' })) : null);
}
const letzterSatz = () => (LAUF.satz === aktUe().saetze - 1 || ruhtUe(aktUe())) && folgeUe() < 0;   // danach ist keine Übung mehr offen
/* Satz speichern (Redesign 24.11.2026): Gewicht und Wiederholungen stehen schon während des Satzes im Feld (vorbelegt mit dem letzten Gewicht).
   Ein Tipp speichert genau einen Eintrag auf diesem Handy: Doppeltipp und ein zweiter Tipp auf den neuen Knopf an derselben Stelle zählen nicht.
   Geht das Speichern schief (Speicher voll oder gesperrt), bleibt alles stehen, die Werte bleiben im Feld, „Nochmal speichern“ versucht es erneut.
   „Synchronisiert“ steht nirgends: Die App schickt Sätze nicht von selbst weg, gespeichert heißt hier „auf diesem Handy“. */
const sperre = (ms) => { TM.sperreBis = Date.now() + ms; };
const gesperrt = () => { const rest = (TM.sperreBis || 0) - Date.now(); return rest > 0 && rest < 10000; };   // Uhr zurückgestellt: nicht stundenlang gesperrt (25.12.2026)
function satzFertig() {
  if (!LAUF || LAUF.phase !== 'satz' || LAUF.wartet || TM.speichert || gesperrt()) return;   // Feinschliff: vor „Übung starten“ gibt es nichts zu speichern
  if (LAUF && LAUF.zuZweit && !(PARTNER && PARTNER.darfSatz())) { toast('Einen kleinen Moment …'); return; }
  // Tippfehler wie 4250 kg nicht speichern (25.12.2026): gleiche Grenzen wie beim Nachtragen
  { const en = LAUF.entwurf || {}, feld = !zahlGeht('kg', en.kg) ? 'kg' : !zahlGeht('wdh', en.wdh) ? 'wdh' : '';
    if (feld) { toast(ZAHL_TEXT[feld]); const f = document.getElementById('tm-' + feld); if (f) f.focus(); return; } }
  TM.speichert = true; TM.tausch = false; TM.tauschNaechste = false;
  const schritt = schnappschuss(), vorListen = { zurueck: LAUF.zurueck, vor: LAUF.vor };
  const u = aktUe(), jetzt = uhrJetzt(), vor = u.log[u.log.length - 1], ew = LAUF.entwurf || {};
  // Feinschliff (11.12.2026): angehaltene Uhr = der Satz endete beim Anhalten (die Zeit danach ist Pause, keine Satz-Zeit, also auch keine Punkte-Zeit).
  // Körpergewicht: ein geleertes Feld bleibt leer (= nur Körpergewicht), statt das Gewicht vom Satz davor zu nehmen.
  const ende = LAUF.angehalten && LAUF.angehalten >= LAUF.seit && LAUF.angehalten <= jetzt ? LAUF.angehalten : jetzt;
  const eintrag = { s: LAUF.seit, e: ende, kg: ew.kg != null ? String(ew.kg).replace(/\.$/, '') : (vor ? vor.kg : ''), wdh: ew.wdh != null ? ew.wdh : '' };
  const vorher = { phase: LAUF.phase, seit: LAUF.seit, bonus: LAUF.bonus, uebungFertig: LAUF.uebungFertig, spruch: LAUF.spruch, pauseZiel: LAUF.pauseZiel, angehalten: LAUF.angehalten, still: LAUF.still, stillUe: LAUF.stillUe ? Object.assign({}, LAUF.stillUe) : undefined };
  u.log.push(eintrag);
  if (LAUF.getauscht && LAUF.getauscht.i === LAUF.ue) LAUF.getauscht = null;
  if (letzterSatz() && !LAUF.gym) LAUF.phase = 'letzter';
  else {
    LAUF.phase = 'pause'; LAUF.pauseZiel = u.pauseMax;
    LAUF.uebungFertig = LAUF.satz === u.saetze - 1;
    if (LAUF.uebungFertig) LAUF.spruch = spruch(SPRUECHE_UEBUNG);
  }
  pauseBeenden(); LAUF.seit = jetzt; LAUF.entwurf = null; LAUF.angehalten = null;   // Auftrag 17: eine angehaltene Zeit vor dem Speichern wird abgerechnet
  LAUF.gespeichert = { ue: LAUF.ue, nr: u.log.length, name: u.name }; ueVergiss(LAUF.ue);
  schrittRein(schritt);
  if (!laufSichern()) {
    Object.assign(LAUF, vorListen);   // nichts verloren: zurück auf den Stand vor dem Tipp, Werte bleiben im Entwurf
    u.log.pop(); Object.assign(LAUF, vorher); LAUF.entwurf = ew; LAUF.gespeichert = null;
    TM.speichert = false; TM.fehler = 'Nicht gespeichert. Der Speicher auf diesem Handy ist voll oder gesperrt. Deine Werte sind noch da, tipp nochmal auf „Satz speichern“.';
    timerZeigen(); return;
  }
  TM.fehler = null; sperre(450);   // derselbe Finger tippt sonst gleich auf „Bereit · weiter“ an derselben Stelle
  try {   // Hinweis, Punkte und Ansage sind Beiwerk (Auftrag 17): Wirft eins davon, bleibt der Satz gespeichert, und die Sperre „speichert“ hängt nie fest
  ansagen('Satz ' + u.log.length + ' gespeichert');   // QA 25.11.2026 (Rolle 15): für Screenreader
  Schutz.wdhHinweis(u, eintrag, { h, ansagen, ohneCoach: zustand() === 'willkommen', wahl: () => laufWahl(LAUF.ue).wahl.map((a) => a.i), name: (id) => (UEBUNGEN[id] || {}).n || '' });   // A-Lizenz Paket 5: über 20 Wdh → schwerere Variante
  if (!LAUF.gym && u.log.length >= u.saetze) {   // im Gym meldet es die Station, sonst hier: Übung fertig, alle Sätze gemacht
    LAUF.bonus = spielStation(S.plan, LAUF.ue) || null;
    const auf = LAUF.bonus && LAUF.bonus.levelAuf;
    if (auf) setTimeout(() => Rang.aufstiegZeigen(h, auf, lade3d), 500);
  } else LAUF.bonus = null;
  } catch (e) { LAUF.bonus = null; }
  laufSichern(); TM.speichert = false; timerZeigen();
  if (LAUF && LAUF.zuZweit && PARTNER) PARTNER.satzFertig();   // erst ganz zum Schluss: Der Satz ist hier gespeichert, jetzt erfährt es der Partner
  try { const ganz = !LAUF.gym && u.log.length >= u.saetze; gefuehl(ganz ? 'station' : 'satz'); if (ganz) konfetti('klein'); } catch (e) { /* Ton und Vibration sind Beiwerk */ }
}
function naechsterSatz() {
  if (!LAUF || gesperrt() || LAUF.zuZweit) return;
  pauseBeenden();   // Auftrag 17: „Bereit · weiter“ in der Pause beendet die Pause (ihre Zeit ist gebucht)
  const u = aktUe();
  const neueUe = LAUF.satz >= u.saetze - 1 || ruhtUe(u), ziel = neueUe ? folgeUe() : -1;
  if (neueUe && ziel < 0) {   // Auftrag 17: Nach der letzten Übung gibt es nichts mehr zu starten. Sonst zeigte LAUF.ue ins Leere, und jeder Tipp tat nichts.
    if (!LAUF.gym && LAUF.phase === 'pause') { LAUF.phase = 'letzter'; laufSichern(); timerZeigen(); }
    return;
  }
  schrittRein(schnappschuss());
  TM.tauschNaechste = false; ueVergiss(LAUF.ue);
  if (neueUe) { ueLaden(ziel, true); if (LAUF.gym) LAUF.wartet = false; }   // neue Übung = erst „Übung starten“ (Feinschliff 11.12.2026), nächster Satz derselben Übung läuft von selbst
  else Object.assign(LAUF, { satz: LAUF.satz + 1, phase: 'satz', seit: uhrJetzt(), uebungFertig: false, gespeichert: null, wartet: false, angehalten: null });
  if (LAUF.getauscht && LAUF.getauscht.i !== LAUF.ue) LAUF.getauscht = null;
  laufSichern(); piep(2); timerZeigen();
}
// Feinschliff (11.12.2026, Kundenfeedback „Pause-Knopf, und Übung starten“):
// „▶ Übung starten“ stellt die Satz-Uhr auf 0 und lässt sie laufen. Vorher läuft keine Satz-Zeit (wartet), gespeichert werden kann erst danach.
// Geöffnet, aber erst Stunden später der erste Satz (25.12.2026): Das Training zählt für den Tag, an dem trainiert wird
function startAuffrischen() { if (uhrJetzt() - LAUF.start > LUECKE_MAX && !LAUF.uebungen.some((u) => u.log.length)) LAUF.start = uhrJetzt(); }
function uebungStarten() {
  if (!LAUF || LAUF.phase !== 'satz' || !LAUF.wartet || TM.speichert || gesperrt() || LAUF.zuZweit || ruhtUe(aktUe())) return;
  pauseBeenden(); LAUF.wartet = false; LAUF.angehalten = null; LAUF.seit = uhrJetzt(); startAuffrischen(); ueVergiss(LAUF.ue);
  laufSichern(); sperre(450);   // derselbe Finger tippt sonst gleich auf „Satz 1 speichern“ an derselben Stelle
  piep(1); ansagen('Übung gestartet. Die Satz-Uhr läuft.');
  stillNeu('.tm-speichern');
}
/* Echte Pause (13.12.2026, Auftrag 17, Devin: „der Timer bleibt stehen und du kannst dir die Übung noch mal angucken und erklären lassen“).
   „Pause“ steht im Satz und in der Pause bei der Uhr. Dann stehen die Satz-Uhr, die Pausen-Uhr und die Gesamtzeit; nichts geht von selbst weiter. Figur und Coach DK bleiben bedienbar.
   „Fortsetzen“ lässt alles dort weiterlaufen, wo es stand. Der Stand steckt im Training (angehalten, still, stillUe), bleibt also nach Schließen und Neuladen genau so.
   Eine einzige Uhr trägt das: uhrJetzt() ist die Zeit des Trainings ohne die angehaltene Zeit. Alles, was das Training misst (Satz, Pause, Gesamt, Ende), nimmt sie statt Date.now().
   Angehalten bleibt als eigene Zahl: still = ms insgesamt, stillUe = ms je Übung; beides geht im Ergebnis an Devin (ang), die Zeiten selbst sind ohne die Pause. */
function uhrJetzt() {
  return LAUF && LAUF.angehalten ? LAUF.angehalten : Date.now() - (LAUF && LAUF.still || 0);
}
function pauseLaeuft() {   // ms der gerade laufenden Pause
  return LAUF && LAUF.angehalten ? Math.max(0, Date.now() - (LAUF.angehalten + (LAUF.still || 0))) : 0;
}
/* Auftrag 17b (14.12.2026, Devin: „damit ich genau sehe, wie lange die Kunden brauchen, um eine Übung zu verstehen“): Die angehaltene Zeit gehört zu der Übung, die der Kunde gerade sieht.
   In der Pause nach dem letzten Satz einer Übung zeigt das Training schon die nächste Übung (timerLaeuft „Als Nächstes“, figurImTraining). Eine Pause dort gehört also zur nächsten Übung,
   nicht zur fertigen (vorher: „Übung 0:06 · angehalten 6:58“ bei der alten Übung). Im Gym bleibt sie an der Station. Die Regel steht gleich in pauseBeenden und stillSumme. */
function pauseBeenden() {   // rechnet die laufende Pause ab (insgesamt und für die Übung, die man sieht) und nimmt sie weg; ohne Pause tut es nichts
  if (!LAUF || !LAUF.angehalten) return;
  const p = pauseLaeuft(), je = LAUF.stillUe = LAUF.stillUe || {};
  const ziel = zeigtUe();
  LAUF.still = (LAUF.still || 0) + p; je[ziel] = (je[ziel] || 0) + p; LAUF.angehalten = null;
}
function stillSumme() {   // ms angehalten: schon abgerechnet plus die laufende Pause (für das Ergebnis, ohne etwas zu ändern); die laufende Pause zählt wie in pauseBeenden
  const lauf = pauseLaeuft(), je = Object.assign({}, LAUF && LAUF.stillUe);
  if (lauf) {
    const ziel = zeigtUe();
    je[ziel] = (je[ziel] || 0) + lauf;
  }
  return { ges: (LAUF && LAUF.still || 0) + lauf, je };
}
function satzUhrHalten(an) {
  if (!LAUF || (LAUF.phase !== 'satz' && LAUF.phase !== 'pause') || LAUF.wartet || TM.speichert || gesperrt()) return;
  if (LAUF && LAUF.zuZweit) { if (PARTNER) PARTNER.halten(an); sperre(300); return; }   // zu zweit stehen die Uhren auf beiden Handys
  if (an) { if (!LAUF.angehalten) LAUF.angehalten = uhrJetzt(); }
  else pauseBeenden();
  laufSichern(); sperre(300);
  ansagen(an ? 'Pause: Alle Uhren stehen' : 'Fortsetzen: Die Uhren laufen wieder');
  stillNeu('.tm-uhr-halt');
}
function satzUhrKnopf() {
  if (!LAUF || (LAUF.phase !== 'satz' && LAUF.phase !== 'pause') || LAUF.wartet) return null;
  const an = !!LAUF.angehalten;
  return h('button', { class: 'knopf klein tm-uhr-halt' + (an ? ' an' : ''), type: 'button', onclick: () => satzUhrHalten(!an), 'aria-pressed': String(an),
    'aria-label': an ? 'Fortsetzen: Alle Uhren laufen wieder' : 'Pause: Alle Uhren anhalten. Nichts geht von selbst weiter, die Zeit zählt nicht.' },
    ikon(an ? 'start' : 'anhalten'), h('span', { text: an ? 'Fortsetzen' : 'Pause' }));
}
const satzUhrText = () => 'Satz ' + (LAUF.satz + 1) + (LAUF.wartet ? ' · bereit' : LAUF.angehalten ? ' angehalten' : ' läuft');
// Körpergewicht-Übung (daten.js → kw, Regel in kunden-app/build.js): Feld „Zusatzgewicht (kg)“, leer = nur Körpergewicht. Eigene Übungen ohne Daten bleiben „Gewicht (kg)“.
const koerperGew = (u) => !!u && (UEBUNGEN[u.id] || {}).kw === 1;
/* Körpergewicht ohne Feld (Devins Sprachnachricht 13.12.2026, Paket D:\DK-Coach\arbeit-koerpergewicht): Vor „Übung starten“ steht bei Körpergewicht-Übungen kein kg-Feld,
   an seiner Stelle ruhig „Körpergewicht“. Ist die Übung gestartet (Satz läuft, Pause, Station im Gym, Ändern nach dem Training), gibt es dafür den kleinen Knopf „+ Zusatzgewicht“,
   erst sein Tipp zeigt das Feld „Zusatzgewicht (kg)“. Offen bleibt es, sobald ein Zusatzgewicht da ist (auch eine getippte 0). Vorbelegt wird nie aus früheren Trainings (Feinschliff, vorKg). */
const zgDa = (x) => x != null && String(x).trim() !== '';
function zgKnopf(oeffnen) {   // kein Hauptknopf (tm-gross/haupt/tm-start/tm-speichern finden andere Stellen als Hauptknopf)
  return h('button', { class: 'knopf text klein tm-zg-knopf', type: 'button', 'aria-label': 'Zusatzgewicht eintragen', onclick: oeffnen },
    h('span', { class: 'tm-zg-plus', 'aria-hidden': 'true', text: '+' }), h('span', { text: 'Zusatzgewicht' }));
}
// Felder mit Namen darüber (Kundenfeedback 09.12.2026: „wusste nicht, was in welches Feld kommt“). id: Vorsilbe für die Hilfe-Zeile, ohne Hilfe: hilfe false
// zg (nur bei Körpergewicht): { art: 'ruhig' } = nur „Körpergewicht“ (vor dem Start), { art: 'knopf', oeffnen } = „Körpergewicht“ und „+ Zusatzgewicht“; ohne zg das Feld wie im Feinschliff
function eingabeFelder(u, kg, wdh, id, hilfe, zg) {
  const kw = koerperGew(u), hid = (id || 'tm') + '-kg-hilfe';
  kg.setAttribute('aria-label', kw ? 'Zusatzgewicht in kg' : 'Gewicht in kg');
  wdh.setAttribute('aria-label', u.sek ? 'Gehalten in Sekunden' : 'Wiederholungen');
  if (kw && zg && (zg.art === 'ruhig' || zg.art === 'knopf')) return h('div', { class: 'tm-eingabe tm-benannt kw kw-zu' },
    h('div', { class: 'tm-kw-feld' }, h('small', { class: 'tm-feld-name', text: 'Gewicht' }), h('span', { class: 'tm-kw-ruhig', text: 'Körpergewicht' })),
    h('label', null, h('small', { class: 'tm-feld-name', text: u.sek ? 'Sekunden' : 'Wiederholungen' }), wdh),
    zg.art === 'knopf' ? zgKnopf(zg.oeffnen) : null);
  if (kw && hilfe !== false) kg.setAttribute('aria-describedby', hid);
  return h('div', { class: 'tm-eingabe tm-benannt' + (kw ? ' kw' : '') },
    h('label', null, h('small', { class: 'tm-feld-name', text: kw ? 'Zusatzgewicht (kg)' : 'Gewicht (kg)' }), kg),
    h('label', null, h('small', { class: 'tm-feld-name', text: u.sek ? 'Sekunden' : 'Wiederholungen' }), wdh),
    kw && hilfe !== false ? h('small', { class: 'tm-feld-hilfe', id: hid, text: 'Leer lassen = nur Körpergewicht' }) : null);
}
// Nachträglich korrigieren (Pause): speichert bei jeder Eingabe, sagt ehrlich, ob es geklappt hat
function eintragen(feld, wert) {
  const u = aktUe(), s = u.log[u.log.length - 1];
  if (!s) return;
  const neu = zahlRein(wert), el = document.getElementById('tm-korrektur');
  if (!zahlGeht(feld, neu)) { if (el) { el.textContent = 'Nicht gespeichert. ' + ZAHL_TEXT[feld]; el.classList.add('fehler'); } return; }
  s[feld] = neu.replace(/\.$/, '');
  const ok = laufSichern();
  if (el) { el.textContent = ok ? 'Korrektur gespeichert.' : 'Nicht gespeichert. Der Speicher auf diesem Handy ist voll oder gesperrt.'; el.classList.toggle('fehler', !ok); }
}
// Zahlen im Training (25.12.2026): Tippfehler wie „12,5,5“, „-20“ oder 4250 kg werden gemeldet statt still verändert. Gleiche Grenzen wie beim Nachtragen
const zahlRein = (w) => String(w == null ? '' : w).replace(/,/g, '.').replace(/[^0-9.-]/g, '').replace(/^\./, '0.');
const zahlGeht = (feld, w) => feldZahl(String(w == null ? '' : w).replace(/(\d)\.$/, '$1'), feld === 'kg' ? KG_MAX : WDH_MAX, feld !== 'kg') !== undefined;
const ZAHL_TEXT = { kg: 'Bitte prüf das Gewicht: eine Zahl bis 1000, zum Beispiel 42,5.', wdh: 'Bitte prüf die Zahl: nur ganze Zahlen, zum Beispiel 10.' };
// Werte für den laufenden Satz (vor dem Speichern): bleiben beim Neuladen erhalten
function entwurfSetzen(feld, wert) {
  LAUF.entwurf = Object.assign({}, LAUF.entwurf, { [feld]: zahlRein(wert) });
  laufSichern();
}
const zahlOderNull = (x) => x === '' || x == null || isNaN(+x) ? null : +x;
// Liegengelassenes Training (25.12.2026): Lücken über 3 Stunden zählen nicht als Trainingszeit. Wer Tage später beendet oder weitermacht, bekommt sonst „277:18:08“.
const LUECKE_MAX = 3 * 3600e3;
const aktivMs = (zeiten) => zeiten.filter((x) => isFinite(x)).sort((a, b) => a - b).reduce((s, x, i, l) => s + (i && x - l[i - 1] <= LUECKE_MAX ? x - l[i - 1] : 0), 0);
const laufMs = (jetzt = uhrJetzt()) => aktivMs([LAUF.start, LAUF.seit, jetzt, ...(LAUF.uebungen || []).flatMap((u) => (u.log || []).flatMap((s) => [s.s, s.e]))].map(Number));   // Trainingszeit bis jetzt ohne lange Lücken, auch für die Uhr im Training und „läuft seit“ (25.12.2026)
// Kompaktes Ergebnis: das, was Devin bekommt (gleiches Format wie die Trainer-Seite)
function ergebnis(status) {
  const ende = uhrJetzt(), alle = [], still = stillSumme(), sek = (ms) => (ms >= 1000 && ms <= LUECKE_MAX ? Math.round(ms / 1000) : undefined);   // über 3 Stunden „angehalten“ = vergessen, das sagt Devin nichts (25.12.2026)
  LAUF.uebungen.forEach((u) => u.log.forEach((s) => alle.push(s)));
  alle.sort((a, b) => a.s - b.s);   // 26.12.2026: Wer zwischen Übungen wechselt, macht Sätze nicht in Plan-Reihenfolge; die Pause zählt bis zum nächsten Satz nach der Uhr
  // Steigerungs-Vorschlag (11.12.2026): i = Übung, ps = geplante Sätze (Grundlage fürs nächste Mal), vs = Vorschlag in kg (genommen = Gewicht im ersten Satz)
  const ue = LAUF.uebungen.filter((u) => u.log.length).map((u) => ({ n: u.name, i: UEBUNGEN[u.id] ? u.id : undefined, ps: u.saetze, sek: u.sek ? 1 : 0, tg: u.tg || undefined, vs: u.sv && typeof u.sv.kg === 'number' ? u.sv.kg : undefined, z: u.log.map((s) => {
    const i = alle.indexOf(s), nach = alle[i + 1];
    const nj = nach && LAUF.wartAb ? LAUF.uebungen.findIndex((x) => x.log[0] === nach) : -1, ab = nj >= 0 ? LAUF.wartAb[nj] : null;   // Auftrag 17c: Warten vor „Übung starten“ ist nicht Pause
    const pz = nach ? (typeof ab === 'number' && ab >= s.e && ab <= nach.s ? ab : nach.s) - s.e : (s === alle[alle.length - 1] && LAUF.phase === 'satz' ? LAUF.seit - s.e : null);
    return [zahlOderNull(s.kg), zahlOderNull(s.wdh), s.e - s.s <= LUECKE_MAX ? Math.round((s.e - s.s) / 1000) : 0, pz != null && pz <= LUECKE_MAX ? Math.max(0, Math.round(pz / 1000)) : null];
  }), nz: notizAnUebung(LAUF.uebungen.indexOf(u)) }));   // nz: Notiz für Devin (11.12.2026), ohne Notiz fehlt das Feld ganz
  // Zeiten für den Coach (13.12.2026): dg = Dauer der Übung (erster bis letzter Satz, die Pausen dazwischen eingerechnet), ang = Zeit, in der der Kunde die Pause gedrückt hielt (nicht mitgezählt).
  // Alle Zeiten sind ohne angehaltene Zeit (uhrJetzt); darum ist e − s die Dauer des Trainings ohne Pause. Ohne Pause fehlt ang, alte Trainings haben dg und ang nicht.
  LAUF.uebungen.filter((u) => u.log.length).forEach((u, k) => { ue[k].dg = Math.round(aktivMs(u.log.flatMap((s) => [s.s, s.e])) / 1000); const a = sek(still.je[LAUF.uebungen.indexOf(u)] || 0); if (a) ue[k].ang = a;
    const v = sek(Math.min(15 * 60000, (LAUF.verstUe || {})[LAUF.uebungen.indexOf(u)] || 0)); if (v) ue[k].vt = v; });   // Auftrag 17c: vt = Verstehen in s (vor „Übung starten“), ohne die Zeit fehlt das Feld
  return { v: 1, k: LAUF.kunde, p: LAUF.plan, t: LAUF.tagNr, tn: LAUF.tagName, s: LAUF.start, e: LAUF.start + aktivMs([LAUF.start, ende, ...alle.flatMap((s) => [s.s, s.e])]), st: status, u: ue, ang: sek(still.ges) };
}
// Notfall-Ergebnis (Auftrag 17): nur Sätze und Zahlen, jede Übung und jeder Satz für sich. Damit „Beenden“ auch bei einem kaputten Eintrag ein Training abschließt statt hängen zu bleiben.
function ergebnisNotfall(status) {
  const u = [];
  (LAUF.uebungen || []).forEach((x) => { try {
    const z = []; (x.log || []).forEach((s) => { try { z.push([zahlOderNull(s.kg), zahlOderNull(s.wdh), s.e - s.s <= LUECKE_MAX ? Math.max(0, Math.round((s.e - s.s) / 1000)) || 0 : 0, null]); } catch (e) { /* ein Satz weniger */ } });
    if (z.length) u.push({ n: String(x.name || ''), sek: x.sek ? 1 : 0, z });
  } catch (e) { /* eine Übung weniger */ } });
  return { v: 1, k: LAUF.kunde, p: LAUF.plan, t: LAUF.tagNr, tn: LAUF.tagName, s: LAUF.start, e: (+LAUF.start || 0) + (() => { try { return laufMs(); } catch (e) { return 0; } })(), st: status, u };
}
// Sätze aus dem Training als Bestleistung eintragen (nur Kniebeuge, Bankdrücken, Kreuzheben; Mindest-Wiederholungen aus dem Plan)
function spielBestleistung() {
  try {
    const p = S.plan;
    if (!spielPasst(p) || p.id === 'beispiel') return [];
    const zahl = (x) => zahlOderNull(typeof x === 'string' ? x.replace(',', '.').trim() : x);
    const saetze = LAUF.uebungen.flatMap((u) => u.log.map((s) => ({ id: u.id, kg: zahl(s.kg), wdh: zahl(s.wdh) })));
    return Bestleistung.ausTraining(saetze, p.m, datumHeute());
  } catch (e) { return []; }
}
const verlaufMerken = (r) => speicher.schreib(VERLAUF_KEY, [r].concat(verlaufListe().filter((x) => x.s !== r.s)).slice(0, 40));
function laufBeenden(status) {
  if (!LAUF) return;
  if (LAUF.zuZweit) partnerLoesen('beenden');   // Schluss für beide
  // Auftrag 17: „Beenden“ ist nicht teilbar. Vorher stand das Training erst im Verlauf und wurde danach „fertig“; warf dazwischen etwas, blieb der Bildschirm im Training stehen
  // und jeder neue Versuch warf wieder. Jetzt ist „fertig“ gesetzt, bevor irgendein Beiwerk läuft, und jedes Beiwerk steht für sich in einem Versuch.
  const versuch = (f) => { try { return f(); } catch (e) { return undefined; } };
  versuch(pauseBeenden);
  if (GYM) { const raum = GYM.raum; GYM = null; versuch(gymStationWeg); if (raum) versuch(() => raum.schliessen(false, true)); }
  let r = versuch(() => ergebnis(status));
  if (!r) r = ergebnisNotfall(status);
  LAUF.phase = 'fertig'; LAUF.ergebnis = r; LAUF.zurueck = []; LAUF.vor = []; LAUF.merk = null; TM.frage = false; TM.speichert = false;   // Rückweg-Schritte weg: macht Platz, bevor der Verlauf geschrieben wird
  laufSichern();
  // Beispiel und echter Verlauf bleiben getrennt (24.11.2026): Ein Probetraining im Beispielplan landet nie in „Deine letzten Trainings“ oder der Statistik
  if (LAUF.plan !== 'beispiel' && !versuch(() => verlaufMerken(r))) toast('Der Speicher auf diesem Handy ist voll. Schick dein Training jetzt an Devin, sonst geht es verloren.');
  if (LAUF.plan !== 'beispiel') versuch(() => statistikMerken([r]));   // Dein Fortschritt: bleibt auch nach den 40 im Verlauf für Monat und Jahr
  // Heute gemachte Übungen abhaken (wenn heute dieser Trainingstag ist)
  versuch(() => {
    const p = S.plan;
    if (p && p.id === LAUF.plan && tagFuer(p, (new Date(LAUF.start).getDay() + 6) % 7) === LAUF.tagNr - 1) {   // Tag des Starts: Training über Mitternacht (25.12.2026)
      const ti = LAUF.tagNr - 1, fertig = erledigtLaden(p, ti, LAUF.start);
      LAUF.uebungen.forEach((u, i) => { if (u.log.length && fertig.indexOf(i) < 0) fertig.push(i); });
      speicher.schreib(erledigtKey(p, ti, LAUF.start), fertig);
    }
  });
  LAUF.neuePR = versuch(spielBestleistung) || [];
  laufSichern(); versuch(() => wach(false));
  versuch(timerZeigen);   // misslingt das Zeichnen, holt es der Bildabgleich in timerTick binnen 1,5 Sekunden nach
  if (status === 'fertig') versuch(() => { gefuehl('geschafft'); konfetti('gross'); if (LAUF.neuePR && LAUF.neuePR.length) gefuehl('bestleistung'); });
}
// Training ausblenden (24.11.2026): Die Einheit läuft weiter und ist gespeichert, „Heute“ zeigt sie zuerst mit „Training fortsetzen“
// Basic-Plan (31.12.2026): „Minimieren“ endete auf der Aufwärm-Seite. Jetzt geht es wirklich auf die Startseite, das Training läuft weiter
const HEIM_SAGT = 'Zur Startseite. Das Training läuft weiter, du kannst dort weitermachen.';
function trainingHeim() { BasicPlan.heim(); trainingAusblenden(); }
function trainingAusblenden() {
  TM.klein = true;
  if (LAUF) { LAUF.klein = true; laufSichern(); }
  if (TM.buehne) { TM.buehne.weg(); TM.buehne = null; TM.gezeigt = null; }
  if (TM.el) { TM.el.remove(); TM.el = null; }
  document.body.style.overflow = '';
  if (history.state && history.state.training) { ZURUECK_LEISE = true; nachObenSpaeter(); history.back(); }   // 26.12.2026: Der Schritt zurück stellt sonst die alte Scroll-Stelle wieder her und die Karte „Training fortsetzen“ ist nicht zu sehen
  S.ansicht = 'heute'; zeichne(); window.scrollTo(0, 0);
  const t = document.querySelector('.rg-offen h2'); if (t) { t.setAttribute('tabindex', '-1'); try { t.focus({ preventScroll: true }); } catch (e) { /* nichts */ } }
}
// „Fertig“, aber das Training passte nicht in den Speicher (25.12.2026): nochmal versuchen, sonst erst nach einem zweiten Tipp schließen
function fertigTippen(e) {
  const r = LAUF && LAUF.ergebnis, b = e.currentTarget;
  if (r && LAUF.plan !== 'beispiel' && !laufGesendet(r) && !verlaufListe().some((x) => x.s === r.s) && !verlaufMerken(r) && !b.dataset.sicher) {
    b.dataset.sicher = '1'; b.textContent = 'Ohne Speichern schließen'; toast('Der Speicher ist voll. Schick das Training erst an Devin.'); return;
  }
  laufSchliessen();
}
function laufSchliessen() {
  if (LAUF && LAUF.zuZweit) partnerLoesen('beenden');
  LAUF = null; laufSichern(); wach(false);
  if (TM.buehne) { TM.buehne.weg(); TM.buehne = null; TM.gezeigt = null; }
  if (TM.el) { TM.el.remove(); TM.el = null; }
  document.body.style.overflow = '';
  if (history.state && history.state.training) { ZURUECK_LEISE = true; history.back(); }
  zeichne();
  if (document.querySelector('.lauf-offen')) setTimeout(() => window.scrollTo(0, 0), 60);
}
const saetzeGesamt = (r) => r.u.reduce((s, u) => s + u.z.length, 0);
const laufDauer = (r) => Math.round((r.e - r.s) / 1000);
// Zeiten für den Coach (13.12.2026): ang = Zeit mit gedrückter Pause (nicht in der Dauer), dg = Dauer der Übung (erster bis letzter Satz). Wörter und Format stehen gleich in der Trainer-Seite (app/pruefe-pause.js vergleicht beides).
const angText = (a) => (Number.isFinite(a) && a >= 1 ? ' (angehalten ' + mmss(a) + ', nicht mitgezählt)' : '');
const uebungZeit = (u) => (Number.isFinite(u.dg) ? (Number.isFinite(u.vt) && u.vt >= 1 ? 'Verstehen ' + mmss(u.vt) + ' · ' : '') + 'Übung ' + mmss(u.dg) + (Number.isFinite(u.ang) && u.ang >= 1 ? ' · angehalten ' + mmss(u.ang) : '') : '');   // Auftrag 17c: „Verstehen“ vorne (Zeit vor „Übung starten“)
function zuB64(b) { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); }
/* ---------- Notiz für Devin je Übung (11.12.2026, Kundenwunsch über Devin: nach einer Übung kurz schreiben, z. B. „Rücken zieht, ist das richtig?“) ----------
   In der Pause nach dem letzten Satz einer Übung ein kleiner Knopf, nach der letzten Übung auf dem Schluss-Bildschirm. Schnell-Knöpfe (Mehrfachwahl) und ein freies Feld (300 Zeichen).
   Die Notiz hängt an der Übung im Training (LAUF.notizen, bewusst nicht in den Zurück/Vor-Schritten) und geht mit „An Devin senden“ mit: lesbar im Text und im DK-Lauf-Code (r.u[i].nz).
   Kein Chat: Die App antwortet nie selbst und stellt keine Diagnose, Devin antwortet persönlich. Bei „Zieht / Schmerz“ oder einem Schmerz-Wort: fester Sicherheitssatz und der Weg, die Stelle zu pausieren.
   Knöpfe, Säuberung und Schmerz-Wörter stehen gleich in der Trainer-Seite (app/src/index.html); app/pruefe-uebung-notiz.js prüft, dass sie gleich bleiben. */
const NOTIZ_ARTEN = [['zieht', 'Zieht / Schmerz'], ['muskel', 'Spüre den Muskel nicht'], ['unsicher', 'Unsicher bei der Ausführung'], ['schwer', 'Zu schwer'], ['leicht', 'Zu leicht']];
const NOTIZ_MAX = 300, NOTIZ_SCHMERZ_RE = /schmerz|weh|zieh|stech|stich|brenn|taub|kribbel|krampf|verletz|eingeklemmt|blockier|ausstrahl|zerr|knack|aua|autsch|pain|hurt/i;
const NOTIZ_SICHER = 'Bei stechendem oder starkem Schmerz die Übung abbrechen.';
// Text säubern: Steuer-, Richtungs- und unsichtbare Zeichen raus, eine Zeile, höchstens 300 Zeichen (nach Zeichen, nicht mitten durch ein Emoji)
const notizText = (t) => Array.from(String(t || '').replace(/[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2028\u2029\u2060-\u206f\ufeff\ufff9-\ufffb]+/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, NOTIZ_MAX).join('').trim();
function notizSauber(nz) {   // nur bekannte Knöpfe (in fester Reihenfolge, ohne doppelte) und gesäuberter Text; leer = keine Notiz
  if (!nz || typeof nz !== 'object') return null;
  const k = Array.isArray(nz.k) ? NOTIZ_ARTEN.map((n) => n[0]).filter((x) => nz.k.indexOf(x) >= 0) : [], t = typeof nz.t === 'string' ? notizText(nz.t) : '';
  return k.length || t ? (t ? { k, t } : { k }) : null;
}
const notizSchmerz = (nz) => !!nz && ((nz.k || []).indexOf('zieht') >= 0 || NOTIZ_SCHMERZ_RE.test(nz.t || ''));
const notizKnoepfe = (nz) => (nz.k || []).map((x) => (NOTIZ_ARTEN.find((n) => n[0] === x) || [x, x])[1]).join(', ');
const notizOhneCode = (t) => String(t).replace(/(d\s*k\s*)-/gi, '$1–');   // Eine Notiz darf keinen DK-Code (Lauf, Analyse, Zahlung) in den lesbaren Text schmuggeln: „DK-“ wird „DK–“
const notizZeile = (nz) => '  Notiz' + (notizSchmerz(nz) ? ' (Schmerz)' : '') + ': ' + [notizKnoepfe(nz), nz.t ? '„' + notizOhneCode(nz.t) + '“' : ''].filter(Boolean).join(' – ');
const laufZuGross = (r) => JSON.stringify(laufAlsText(r)).length > 56000;   // Kunden-Eingang nimmt höchstens 60000 Zeichen Text und 62000 im Ganzen: Rest für Betreff und Zeichen-Schutz
function laufAlsText(r) {
  const zeitAng = typeof angText === 'function' ? angText : () => '', zeitUe = typeof uebungZeit === 'function' ? uebungZeit : () => '';   // Zeiten für den Coach (Auftrag 17); Prüf-Sandboxes laden die Hilfen nicht immer mit
  // Feinschliff (11.12.2026, Kundenfeedback): kein „Kunde“ im Text, den die Leute vor dem Senden sehen; ohne Namen steht einfach nichts da
  const z = ['DK Training · ' + (r.k ? r.k + ' · ' : '') + 'T' + r.t + ' ' + r.tn, datumZeit(r.s),
    'Dauer ' + mmss(laufDauer(r)) + zeitAng(r.ang) + ' · ' + saetzeGesamt(r) + ' Sätze' + (r.st === 'abgebrochen' ? ' · vorzeitig beendet' : ''), ''];
  if (schmerzOk(r.sz)) z.splice(3, 0, 'Schmerz heute: ' + r.sz + ' von ' + SCHMERZ.max);
  const nzAlle = r.u.map((u) => u.nz && notizSauber(u.nz)).filter(Boolean);   // Trainings ohne Notiz: Text wie bisher, Zeichen für Zeichen
  if (nzAlle.length) z.splice(z.length - 1, 0, 'Notizen für Devin: ' + nzAlle.length + (nzAlle.some(notizSchmerz) ? ' (' + nzAlle.filter(notizSchmerz).length + ' mit Schmerz)' : ''));
  if (r.nt === 1) z.splice(z.length - 1, 0, 'Nachgetragen: nach dem Training geändert oder ergänzt');   // Feinschliff (11.12.2026): Schluss-Bildschirm, nt = 1 im Training und an der Übung
  r.u.forEach((u) => {
    z.push(u.n + (u.tg ? ' (selbst getauscht, im Plan stand ' + u.tg + ')' : '') + (u.nt === 1 ? ' (nachgetragen)' : '') + (zeitUe(u) ? ' · ' + zeitUe(u) : ''));
    const vz = u.vs != null ? Steigerung.devinZeile(u, STEIGERUNG) : '';   // Steigerungs-Vorschlag (11.12.2026): „Vorschlag 22,5 kg genommen“
    if (vz) z.push('  ' + vz);
    u.z.forEach((s, i) => z.push('  ' + (i + 1) + '. ' + (s[0] != null ? s[0] + ' kg' : '–') + ' × ' + (s[1] != null ? s[1] + (u.sek ? ' s' : '') : '–') +
      (s[2] == null ? ' · nachgetragen' : ' · Satz ' + mmss(s[2]) + (s[3] != null ? ' · Pause ' + mmss(s[3]) : ''))));   // nachgetragener Satz: keine Satz-Zeit (null)
    const nz = u.nz && notizSauber(u.nz);
    if (nz) z.push(notizZeile(nz));
  });
  z.push('', 'Code für ' + KONTAKT.marke + ' (nicht ändern):', 'DK-Lauf:' + zuB64(new TextEncoder().encode(JSON.stringify(r))) + ':Ende');
  return z.join('\n');
}
function laufTabelle(r, aendern) {
  const zeitUe = typeof uebungZeit === 'function' ? uebungZeit : () => '';   // Zeiten für den Coach (Auftrag 17); Prüf-Sandboxes laden die Hilfe nicht immer mit   // aendern(j): Notiz zur Übung r.u[j] ändern (nur auf dem Schluss-Bildschirm, solange das Training nicht gesendet ist)
  // Feinschliff (11.12.2026, Devin: „Ja, änderbar“): Mit aendern (Schluss-Bildschirm, noch nicht gesendet) sind auch kg und Wdh/Sekunden Knöpfe: antippen = Satz ändern (satzBlatt)
  const zeilen = [], zahl = (j, i, t, was) => (aendern ? h('td', { class: 'lt-zelle' }, h('button', { class: 'lt-zahl', type: 'button', 'aria-haspopup': 'dialog',
    'aria-label': r.u[j].n + ', Satz ' + (i + 1) + ': ' + was + ' ' + t + ', ändern', onclick: () => satzBlatt(r, j, i), text: t })) : h('td', { text: t }));
  r.u.forEach((u, j) => {
    zeilen.push(h('tr', { class: 'ue' }, h('td', { colspan: '4', text: u.n + (u.nt === 1 ? ' · nachgetragen' : '') }), h('td', { text: mmss(u.z.reduce((s, x) => s + (x[2] || 0), 0)) })));
    if (zeitUe(u)) zeilen.push(h('tr', { class: 'zt-zeile' }, h('td', { colspan: '5', text: zeitUe(u) })));   // Zeiten für den Coach (13.12.2026)
    const nz = u.nz && notizSauber(u.nz);
    if (nz) zeilen.push(h('tr', { class: 'nz-zeile' + (notizSchmerz(nz) ? ' schmerz' : '') }, h('td', { colspan: '5' },
      h('span', { class: 'nz-zeile-text' }, h('b', { text: 'Notiz für Devin: ' }), [notizKnoepfe(nz), nz.t ? '„' + nz.t + '“' : ''].filter(Boolean).join(' – ')),
      aendern ? h('button', { class: 'knopf text klein nz-aendern', type: 'button', 'aria-label': 'Notiz zu ' + u.n + ' ändern', onclick: () => aendern(j), text: 'Ändern' }) : null)));
    u.z.forEach((s, i) => zeilen.push(h('tr', null, h('td', { text: String(i + 1) }), zahl(j, i, s[0] != null ? String(s[0]).replace('.', ',') : '–', 'kg'),
      zahl(j, i, s[1] != null ? s[1] + (u.sek ? ' s' : '') : '–', u.sek ? 'Sekunden' : 'Wiederholungen'), h('td', { text: s[2] != null ? mmss(s[2]) : '–' }), h('td', { text: s[3] != null ? mmss(s[3]) : '–' }))));
  });
  return h('div', { class: 'lauf-tab-wrap' }, aendern ? h('p', { class: 'leise klein lt-hinweis', text: 'Tipp auf eine Zahl, um sie zu ändern. Nach dem Senden geht das nicht mehr.' }) : null, h('table', { class: 'lauf-tab' + (aendern ? ' aenderbar' : '') },
    h('thead', null, h('tr', null, ['Satz', 'kg', 'Wdh', 'Satz-Zeit', 'Pause'].map((x) => h('th', { text: x })))), h('tbody', null, zeilen)));
}
const verlaufListe = () => { const v = speicher.lies(VERLAUF_KEY, []); return Array.isArray(v) ? v.filter((r) => r && Array.isArray(r.u) && Number.isFinite(r.s) && r.u.every((u) => u && Array.isArray(u.z))) : []; };   // ein kaputter Eintrag blockiert „Heute“ nicht mehr (25.12.2026)
function kopieren(text, knopf, feld) {   // Kopieren → „Kopiert ✓“ → alter Text (08.12.2026, knoepfe.js): erst nach wirklich geschriebener Zwischenablage; ist sie gesperrt, steht der Text zum Markieren da
  KN.kopieren(knopf, text, { feld, name: 'Text für Devin', hinweis: 'Kopieren ging nicht von selbst. Markier den Text, kopier ihn und schick ihn Devin:' });
}
function verlaufBlock() {
  const v = verlaufListe();
  if (!v.length) return null;
  return h('section', { class: 'block' }, h('h2', { text: 'Deine letzten Trainings' }),
    h('p', { class: 'leise klein', text: 'Gespeichert auf diesem Handy. Antippen zum Ansehen und nochmal an Devin schicken.' }),
    h('div', { class: 'laeufe' }, v.slice(0, 8).map((r) => h('button', { class: 'lauf-zeile', type: 'button', onclick: () => laufBlatt(r) },
      h('b', { text: 'Training ' + r.t + ' · ' + r.tn }), h('span', { class: 'zahl', text: mmss(laufDauer(r)) }),
      h('span', { class: 'leise klein', text: datumZeit(r.s) + ' · ' + saetzeGesamt(r) + ' Sätze' + (r.st === 'abgebrochen' ? ' · vorzeitig beendet' : '') })))));
}
/* ---------- Dein Fortschritt (17.11.2026): Statistik aus den eigenen Trainings ----------
   Rechnung und Speicher stehen in statistik.js (reine Funktion, geprüft in app/test.js, Abschnitt 27). Hier nur Anzeige, Texte nur als textContent.
   Auf „Heute“ eine kleine Karte mit dieser Woche; „Alles ansehen“ öffnet die Seite mit Tag, Woche, Monat und Jahr.
   Seit 21.11.2026 eigene Seite „Statistik“ in der Leiste: wie lange schon dabei, Leucht-Graph (statistik-grafik.js), „Gesamt“ seit dem ersten Training,
   je Übung antippen = Verlauf des besten Satzes. Dieselbe Rechnung und derselbe Graph stehen in der Trainer-Seite beim Kunden.
   Weniger als davor bleibt neutral (kein Rot): Entlastung und Pausen gehören zum Training. Kein Vergleich mit anderen, keine Punkte. */
function statistikMerken(liste) {
  try { Statistik.aufnehmen((Array.isArray(liste) ? liste : []).filter((r) => r && r.k !== 'Beispiel')); } catch (e) { /* die App läuft immer weiter */ }
}
const FS_NAMEN = { tag: 'Tag', woche: 'Woche', monat: 'Monat', jahr: 'Jahr', gesamt: 'Gesamt' };
function fsAend(a) {
  if (!a) return null;
  const p = Statistik.prozentText(a);
  return h('span', { class: 'fs-aend ' + a.richtung, 'aria-label': a.neu ? 'neu dazu' : a.richtung === 'hoch' ? 'mehr als davor, ' + p : a.richtung === 'runter' ? 'weniger als davor, ' + p : 'gleich wie davor',
    text: Statistik.PFEIL[a.richtung] + ' ' + p });
}
// Kachel: Name, Zahl (Einheit klein dahinter, darf umbrechen), Veränderung und der Wert davor
function fsKachel(name, wert, einheit, aend, text) {
  const t = text || Statistik.zahlText;
  return h('div', { class: 'fs-kachel' }, h('small', { text: name }),
    h('b', null, t(wert), einheit ? h('span', { class: 'fs-einheit', text: ' ' + einheit }) : null),
    fsAend(aend), aend ? h('small', { class: 'fs-vorher', text: 'davor ' + t(aend.vorher) + (einheit ? ' ' + einheit : '') }) : null);
}
function fortschrittKarte(p) {
  if (!p || p.id === 'beispiel') return null;
  let r;
  try { r = Statistik.berechne(Statistik.trainings(), { ansicht: 'woche', jetzt: Date.now() }); } catch (e) { return null; }
  const oeffnen = () => { S.fsAnsicht = 'woche'; S.fsVersatz = 0; S.fsAlle = false; geh('statistik'); };
  const kopfZeile = h('div', { class: 'woche-kopf' }, h('h2', { text: 'Dein Fortschritt' }), h('button', { class: 'knopf text klein', type: 'button', onclick: oeffnen, text: 'Alles ansehen' }));
  if (r.leer) return h('section', { class: 'block fs-karte' }, kopfZeile,
    h('p', { class: 'leise klein', text: 'Nach deinem ersten Training siehst du hier, wie du dich steigerst: Volumen, Bestwerte und der Vergleich mit der Woche davor.' }));
  const s = r.summe, a = r.aenderung || {}, mitKg = s.volumen > 0 || (r.vorher && r.vorher.volumen > 0);
  return h('section', { class: 'block fs-karte' }, kopfZeile,
    h('div', { class: 'fs-mini' },
      h('div', { class: 'fs-kachel' }, h('small', { text: 'Trainings' }), h('b', { text: String(s.trainings) }), fsAend(a.trainings)),
      mitKg ? h('div', { class: 'fs-kachel' }, h('small', { text: 'Volumen' }), h('b', null, Statistik.zahlText(s.volumen), h('span', { class: 'fs-einheit', text: ' kg' })), fsAend(a.volumen))
        : h('div', { class: 'fs-kachel' }, h('small', { text: 'Wiederholungen' }), h('b', { text: Statistik.zahlText(s.wdh) }), fsAend(a.wdh)),
      h('div', { class: 'fs-kachel' }, h('small', { text: 'Bestwerte' }), h('b', { text: String(r.neueBestwerte) }), h('span', { class: 'fs-aend gleich', text: r.neueBestwerte === 1 ? 'neuer' : 'neue' }))),
    h('p', { class: 'leise klein', text: 'Diese Woche, ' + r.vergleich + '.' }));
}
function fsGraph(r, animieren) {
  if (!r.balken.length) return null;
  const was = r.balkenWas, istVol = was === 'volumen', name = istVol ? 'Volumen' : 'Sätze';
  const menge = (v) => Statistik.zahlText(v) + (istVol ? ' kg' : v === 1 ? ' Satz' : ' Sätze');
  const daten = r.balken.map((b) => ({ label: b.label, name: b.name, wert: b[was], zeigen: b.zeigen, markiert: b.heute, spaeter: b.spaeter,
    text: b[was] > 0 ? menge(b[was]) + (b.trainings > 1 ? ' · ' + b.trainings + ' Trainings' : '') : b.trainings ? '1 Training ohne Werte' : 'kein Training' }));
  const spitze = Math.max(0, ...r.balken.map((b) => b[was]));
  return h('div', { class: 'fs-diagramm' },
    h('div', { class: 'lg-kopf' }, h('small', { text: name + ' je ' + r.balkenJe }), spitze ? h('b', { text: 'Spitze ' + menge(spitze) }) : null),
    Grafik.leuchtGraph(daten, { titel: name + ' je ' + r.balkenJe + ' · ' + r.titel, wertText: menge, achsenText: fsKurz, animieren,
      leerText: r.ansicht === 'tag' ? 'Noch kein Training mit Werten' : 'In diesem Zeitraum kein Training' }));
}
// Zahlen am Rand des Graphen kurz: 2.500, 12,5k
const fsKurz = (v) => (v >= 10000 ? String(Math.round(v / 100) / 10).replace('.', ',') + 'k' : Statistik.zahlText(v));
const stWert = (name, wert, unter) => h('div', { class: 'st-wert' }, h('small', { text: name }), h('b', { text: wert }), unter ? h('small', { text: unter }) : null);
function fsUebung(u, r) {
  const marke = u.rekord ? h('span', { class: 'fs-chip rekord', text: 'Neuer Bestwert' }) : u.erstesMal ? h('span', { class: 'fs-chip', text: 'Zum ersten Mal' }) : null;
  const menge = [u.saetze + (u.saetze === 1 ? ' Satz' : ' Sätze'), u.sek ? (u.halten ? Statistik.zahlText(u.halten) + ' s' : '') : (u.wdh ? Statistik.zahlText(u.wdh) + ' Wdh' : ''),
    u.volumen ? Statistik.zahlText(u.volumen) + ' kg' : '', r.ansicht !== 'tag' && u.mal > 1 ? u.mal + '× trainiert' : ''].filter(Boolean).join(' · ');
  return h('button', { class: 'fs-ueb st-ueb-knopf', type: 'button', onclick: () => fsVerlaufBlatt(u.name), 'aria-label': u.name + ', Verlauf ansehen' },
    h('div', { class: 'fs-ueb-kopf' }, h('b', { text: u.name }), marke),
    h('div', { class: 'fs-ueb-wert' }, h('span', null, h('small', { text: 'Bester Satz ' }), h('b', { text: Statistik.satzText(u.bester, u.sek) })),
      u.richtung ? (u.messfehler ? h('span', { class: 'fs-aend gleich', 'aria-label': u.diff + ', noch im Messfehler', text: '≈ noch im Messfehler' })   // A-Lizenz B15
        : h('span', { class: 'fs-aend ' + u.richtung, text: Statistik.PFEIL[u.richtung] + ' ' + u.diff })) : null),
    h('small', { class: 'leise', text: menge }),
    h('span', { class: 'st-mehr', text: 'Verlauf ansehen ›' }));
}
// Eine Übung über die Zeit: je Training der beste Satz als Leucht-Graph, dazu erstes Mal, Bestwert und Steigerung
function fsVerlaufBlatt(name) {
  let v;
  try { v = Statistik.uebungVerlauf(fsListe(), name, { jetzt: Date.now() }); } catch (e) { return; }
  const einheit = (x) => (v.einheit === 'kg' ? Statistik.kgText(x) : Statistik.zahlText(x) + (v.einheit === 's' ? ' s' : ' Wdh'));
  const daten = v.punkte.map((p, i) => ({ label: p.label, name: p.name, wert: p.wert, text: p.text, zeigen: true, markiert: i === v.punkte.length - 1 }));
  const steigerung = v.richtung === 'hoch' ? (v.messfehler ? '≈ ' : Statistik.PFEIL.hoch + ' ') + v.steigerung : v.mal > 1 ? 'gleich' : '–';
  oeffneBlatt(name, v.einheit === 'kg' ? 'Bestes Gewicht je Training' : v.einheit === 's' ? 'Längste Zeit je Training' : 'Meiste Wiederholungen je Training', [
    h('div', { class: 'st-verlauf' },
      Grafik.leuchtGraph(daten, { titel: 'Verlauf ' + name, wertText: einheit, abNull: false, achsenText: (x) => (v.einheit === 'kg' ? Statistik.kgText(x).replace(' kg', '') : fsKurz(x)), animieren: true,
        leerText: 'Noch kein Satz mit Werten' }),
      h('div', { class: 'st-verlauf-werte' },
        stWert('Erstes Mal', v.erster ? v.erster.text : '–', v.erster ? v.erster.label : ''),
        stWert('Bestwert', v.bester ? v.bester.text : '–', v.bester ? v.bester.label : ''),
        stWert('Steigerung', steigerung, v.messfehler ? 'noch im Messfehler' : v.prozent > 0 ? '+' + v.prozent + ' %' : '')),
      h('p', { class: 'leise klein', text: v.mal === 1 ? 'Einmal mit Werten trainiert. Ab dem zweiten Mal siehst du hier deine Steigerung.'
        : v.mal + '× mit Werten trainiert. Je Training zählt der beste Satz: das meiste Gewicht, bei gleichem Gewicht die meisten Wiederholungen.' }))]);
}
/* Beispiel-Statistik (25.11.2026, App-Store-Prüfung Punkt 2): Probetrainings im Beispielplan landen nie in der echten Statistik. Damit man (und Apple im Review)
   die Statistik trotzdem ohne eigenen Plan ausprobieren kann, rechnet sie im Beispiel mit erfundenen Trainings der letzten zehn Wochen
   (Ganzkörper A und B aus dem Beispielplan, langsam schwerer). Nichts davon wird gespeichert, die echte Statistik bleibt unberührt.
   30.11.2026: B liegt auf heute (A drei Tage davor). Vorher lagen beide 1 und 4 Tage zurück, montags war die laufende Woche darum leer
   („In diesem Zeitraum hast du nicht trainiert.“). Das heutige Training liegt vor der aktuellen Uhrzeit, frühestens um Mitternacht. */
function beispielTrainings() {
  const p = beispielPlan(), start = [[60, 35, 30, 35, 20, 15, 25], [14, 10, 8, 5]], liste = [], jetzt = Date.now();
  const heuteFrueh = new Date(jetzt); heuteFrueh.setHours(0, 0, 0, 0);
  for (let w = 9; w >= 0; w--) {
    [[0, 3], [1, 0]].forEach(([ti, vor]) => {
      const t = p.t[ti], tag = new Date(); tag.setHours(17, 30, 0, 0); tag.setDate(tag.getDate() - vor - 7 * w);
      if (w === 0 && vor === 0) tag.setTime(Math.max(heuteFrueh.getTime(), Math.min(tag.getTime(), jetzt - 90 * 60000)));
      const stufe = 9 - w, s = tag.getTime();
      liste.push({ s, e: s + (t.m || 45) * 60000, n: t.n, u: t.u.map((u, j) => {
        const grund = start[ti][j] || 10, schritt = grund >= 20 ? 2.5 : 1, kg = grund + schritt * Math.floor(stufe / 2);
        return [uebung(u).name, 0, Array.from({ length: u.s }, (_, k) => [kg, Math.max(u.w[0], u.w[1] - k - (stufe % 2 ? 0 : 1))])];
      }) });
    });
  }
  return liste;
}
const fsBeispiel = () => !!S.plan && S.plan.id === 'beispiel';
const fsListe = () => (fsBeispiel() ? beispielTrainings() : Statistik.trainings());
const fsBeginn = () => (fsBeispiel() ? null : Statistik.beginn());
// Wie lange schon dabei: vom ersten Training bis heute, dazu alles zusammengezählt
function fsSeit(liste) {
  let z;
  try { z = Statistik.seit(liste, { jetzt: Date.now(), beginn: fsBeginn() }); } catch (e) { return null; }
  if (!z.beginn) return null;
  const zahl = Number.isInteger(z.dauer.zahl) ? String(z.dauer.zahl) : String(z.dauer.zahl).replace('.', ',');
  return h('section', { class: 'block' }, h('div', { class: 'st-seit' },
    h('div', { class: 'st-seit-zahl', text: zahl }),
    h('div', { class: 'st-seit-text' }, h('b', { text: z.dauer.einheit + ' dabei' }), h('small', { text: 'Erstes Training am ' + z.datum })),
    h('div', { class: 'st-seit-werte' },
      stWert('Trainings', Statistik.zahlText(z.trainings)),
      z.volumen ? stWert('kg bewegt', z.volumen >= 100000 ? fsKurz(z.volumen) : Statistik.zahlText(z.volumen)) : stWert('Sätze', Statistik.zahlText(z.saetze)),
      stWert('trainiert', Statistik.dauerText(z.sekunden)))));
}
function ansichtStatistik() {
  const ansicht = Statistik.ANSICHTEN.indexOf(S.fsAnsicht) >= 0 ? S.fsAnsicht : 'woche';
  let liste = [], r;
  try { liste = fsListe(); r = Statistik.berechne(liste, { ansicht, versatz: S.fsVersatz || 0, jetzt: Date.now() }); } catch (e) { r = Statistik.berechne([], { ansicht }); }
  S.fsVersatz = r.versatz;
  // Der Graph zeichnet sich nur, wenn sich der Zeitraum wirklich ändert (nicht bei jedem Neuzeichnen, z. B. Farbwelt oder Haken)
  const schluessel = ansicht + '|' + r.versatz, animieren = S.fsGezeichnet !== schluessel;
  S.fsGezeichnet = schluessel;
  const neu = (wahl) => { Object.assign(S, wahl); zeichne(); };
  const teile = [kopf(fsBeispiel() ? 'Beispiel mit erfundenen Trainings · nichts davon ist gespeichert' : 'Aus deinen Trainings · nur auf diesem Handy', 'Statistik'),
    fsBeispiel() ? h('section', { class: 'rg-beispiel', 'aria-label': 'Beispielstatus' }, h('p', null, h('b', { text: 'Beispiel mit erfundenen Trainings. ' }),
      'So sieht deine Statistik nach ein paar Wochen aus. Das hier ist nur zum Ansehen. Mit deinem eigenen Plan zählt jedes Training.')) : null,
    fsSeit(liste),
    h('div', { class: 'fs-wahl st-wahl', role: 'group', 'aria-label': 'Zeitraum wählen' }, Statistik.ANSICHTEN.map((id) => h('button', { type: 'button', class: 'fs-wahl-knopf',
      'aria-pressed': id === ansicht ? 'true' : 'false', onclick: () => neu({ fsAnsicht: id, fsVersatz: 0, fsAlle: false }), text: FS_NAMEN[id] })))];
  if (r.leer) {
    // Erstes Training (25.11.2026, App-Store-Prüfung Punkt 1): sagen, was genau zählt, und ein Knopf zum Training statt einer leeren Seite
    teile.push(h('section', { class: 'block' }, h('h2', { text: 'Noch kein Training gespeichert' }),
      h('p', { class: 'leise klein', text: 'Dein erstes Training erscheint hier, sobald du es mit mindestens einem Satz beendet hast: Starte es unter Heute oder Plan, trag bei jedem Satz Gewicht und Wiederholungen ein und schieb am Ende den Knopf „Zum Abschließen schieben“ nach rechts. Danach siehst du hier jeden Tag, wie du dich steigerst.' }),
      h('div', { class: 'reihe' }, h('button', { class: 'knopf', type: 'button', onclick: () => geh('heute'), text: 'Zu deinem Training' }))), zielKarte(S.plan), checkinKarte(S.plan));
    return teile;
  }
  const s = r.summe, a = r.aenderung || {}, mitKg = s.volumen > 0 || (r.vorher && r.vorher.volumen > 0), gesamt = ansicht === 'gesamt';
  teile.push(h('section', { class: 'block fs-zeitraum' },
    h('div', { class: 'fs-zeit' + (gesamt ? ' ohne-pfeile' : '') },
      gesamt ? null : h('button', { class: 'fs-pfeil', type: 'button', 'aria-label': 'Früherer Zeitraum', disabled: !r.frueher, onclick: () => neu({ fsVersatz: r.versatz - 1, fsAlle: false }), text: '‹' }),
      h('div', { class: 'fs-zeit-text', role: 'status' }, h('b', { text: r.titel }),
        r.unter || (r.laeuft && !gesamt) ? h('small', { text: [r.unter, r.laeuft && !gesamt ? 'läuft noch' : ''].filter(Boolean).join(' · ') }) : null),
      gesamt ? null : h('button', { class: 'fs-pfeil', type: 'button', 'aria-label': 'Späterer Zeitraum', disabled: !r.spaeter, onclick: () => neu({ fsVersatz: r.versatz + 1, fsAlle: false }), text: '›' })),
    fsGraph(r, animieren),
    s.trainings ? h('div', { class: 'fs-zahlen' },
      mitKg ? fsKachel('Volumen', s.volumen, 'kg', a.volumen) : fsKachel('Wiederholungen', s.wdh, '', a.wdh),
      fsKachel('Trainings', s.trainings, '', a.trainings),
      fsKachel('Sätze', s.saetze, '', a.saetze),
      mitKg ? fsKachel('Wiederholungen', s.wdh, '', a.wdh) : fsKachel('Trainingszeit', s.sekunden, '', a.sekunden, Statistik.dauerText))
      : h('p', { class: 'leise', text: 'In diesem Zeitraum hast du nicht trainiert.' }),
    r.vergleich ? h('p', { class: 'leise klein', text: r.vergleich.charAt(0).toUpperCase() + r.vergleich.slice(1) + (r.vorher && !r.vorher.trainings ? ' (da war kein Training).' : '.') }) : null,
    gesamt && r.verbessert ? h('p', { class: 'leise klein', text: 'Seit deinem ersten Training hast du dich in ' + (r.verbessert === 1 ? 'einer Übung' : r.verbessert + ' Übungen') + ' gesteigert.' }) : null,
    s.trainings && a.volumen && a.volumen.richtung === 'runter' && mitKg ? h('p', { class: 'klein fs-hinweis', text: 'Weniger als davor ist in Ordnung: Entlastungswochen, Pausen und Technik-Tage gehören zum Training.' }) : null,
    s.ohneWerte ? h('p', { class: 'klein fs-hinweis', text: s.ohneWerte + (s.ohneWerte === 1 ? ' Satz hat' : ' Sätze haben') + ' keine Wiederholungen. Trag sie im Training ein, dann rechnet die Statistik genauer.' }) : null));
  if (r.uebungen.length) {
    const alle = S.fsAlle || r.uebungen.length <= 8;
    teile.push(h('section', { class: 'block' }, h('h2', { text: 'Deine Übungen' }),
      h('p', { class: 'leise klein', text: 'Bester Satz ' + r.uebungenVergleich + '. Antippen zeigt den Verlauf.' }),
      h('div', { class: 'fs-liste' }, (alle ? r.uebungen : r.uebungen.slice(0, 6)).map((u) => fsUebung(u, r))),
      alle ? null : h('button', { class: 'knopf klein', type: 'button', onclick: () => neu({ fsAlle: true }), text: 'Alle ' + r.uebungen.length + ' Übungen zeigen' })));
  }
  teile.push(zielKarte(S.plan), checkinKarte(S.plan));   // erst die eigenen Zahlen, dann Ziel und Check-in (02.01.2027)
  teile.push(h('section', { class: 'block fs-info' }, h('h2', { text: 'So rechnet die App' }),
    h('ul', { class: 'klein' },
      h('li', { text: 'Volumen = Gewicht × Wiederholungen, zusammengezählt über alle Sätze mit Gewicht.' }),
      h('li', { text: 'Bester Satz = das meiste Gewicht, bei gleichem Gewicht die meisten Wiederholungen. Ohne Gewicht zählen die Wiederholungen, bei Übungen auf Zeit die Sekunden.' }),
      h('li', { text: 'Läuft der Zeitraum noch, vergleicht die App mit genauso vielen Tagen davor. So ist der Vergleich fair.' }),
      h('li', { text: '„Gesamt“ zählt alles seit deinem ersten Training und vergleicht jede Übung mit dem ersten Mal.' }),
      h('li', { text: 'Gezählt wird, was du im Training einträgst. Die Statistik bleibt auf diesem Handy. Schickst du Devin dein Training, sieht er sie auch.' }))));
  return teile;
}
// Training per E-Mail an Devin (06.11.2026): Die Mail-App öffnet sich fertig ausgefüllt, der Kunde tippt nur noch auf Senden. WhatsApp bleibt als zweiter Weg.
// 23.11.2026 (Devin: „wenn die mit dem Workout fertig sind … sie drücken nur drauf und das wird direkt automatisiert gesendet“): Mit Kunden-Eingang (kontakt.json → eingang_skript)
// geht es mit einem Tipp direkt in Devins Gmail. Ohne Skript, offline oder wenn es nicht klappt: die Mail-App wie bisher.
// Devins Trainer-Seite findet die Zeile DK-Lauf in seinem Postfach und trägt das Training beim passenden Kunden ein (seit 23.11.2026 zuerst über die Kunden-Nummer p im Training).
const LAUF_OFFEN_KEY = 'dk_lauf_offen';   // Startzeiten der Trainings, bei denen „An Devin senden“ nicht geklappt hat (25.12.2026)
const LAUF_GESENDET_KEY = 'dk_lauf_gesendet';   // Startzeiten der Trainings, die direkt bei Devin angekommen sind (nur dieses Handy)
const laufGesendet = (r) => (speicher.lies(LAUF_GESENDET_KEY, []) || []).indexOf(r.s) >= 0;
function laufBetreff(r) { const n = String(r.k || '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, 120); return 'Training für ' + KONTAKT.marke + (n ? ': ' + n : '') + ', ' + new Date(r.s).toLocaleDateString('de-DE'); }   // Feinschliff (11.12.2026): ohne Namen kein „Kunde“, die Leute sehen den Text vor dem Senden
function laufMailLink(r) {
  return 'mailto:' + KONTAKT.mail + '?subject=' + encodeURIComponent(laufBetreff(r)) + '&body=' + encodeURIComponent(laufAlsText(r).replace(/\n/g, '\r\n'));
}
// Senden hat nicht geklappt (z. B. kein Netz im Gym, 25.12.2026): „Heute“ erinnert daran, bis es bei Devin ist oder der Kunde es weglegt. Von selbst wird nichts gesendet
function laufOffenMerken(s, offen) {
  const l = speicher.lies(LAUF_OFFEN_KEY, []), rest = (Array.isArray(l) ? l : []).filter((x) => x !== s);
  if (offen) rest.push(s);
  speicher.schreib(LAUF_OFFEN_KEY, rest.length ? rest.slice(-10) : null);
}
function laufOffenKarte() {
  if (!S.plan || S.plan.id === 'beispiel' || S.ansicht !== 'heute' || (LAUF && LAUF.phase !== 'fertig')) return null;
  const l = speicher.lies(LAUF_OFFEN_KEY, []); if (!Array.isArray(l) || !l.length) return null;
  const offen = verlaufListe().filter((r) => r.p === S.plan.id && l.indexOf(r.s) >= 0 && !laufGesendet(r)); if (!offen.length) return null;
  const r = offen[0];
  return h('section', { class: 'block lauf-offen' }, h('h2', { text: offen.length === 1 ? 'Ein Training ist noch nicht bei Devin' : offen.length + ' Trainings sind noch nicht bei Devin' }),
    h('p', { class: 'klein', text: r.tn + ', ' + datumZeit(r.s) + '. Das Senden hat nicht geklappt, gespeichert ist es auf diesem Handy.' }),
    h('div', { class: 'reihe' }, laufSendeKnopf(r, 'knopf haupt'), h('button', { class: 'knopf text', type: 'button', onclick: () => { laufOffenMerken(r.s, false); zeichne(); }, text: 'Nicht senden' })));
}
function laufSendeKnopf(r, klasse) {
  if (!KONTAKT.eingang) return h('a', { class: klasse, href: laufMailLink(r), text: 'Per E-Mail an Devin' });
  const knopf = h('button', { class: klasse, type: 'button', text: 'An Devin senden' });
  const gesendet = () => { knopf.dataset.gesendet = '1'; knopf.textContent = 'An Devin gesendet ✓'; };
  // Senden → Ladekreis → Häkchen (08.12.2026, knoepfe.js): kein zweites Absenden, solange es läuft; der Haken kommt erst, wenn Devins Eingang „ok“ gemeldet hat
  knopf.addEventListener('click', () => {
    if (knopf.dataset.gesendet) { toast('Schon gesendet. Devin hat dein Training.'); return; }
    if (knopf.dataset.sendet) return;   // zweiter Tipp, während es noch sendet
    if (knopf.dataset.kn) return;   // Ladekreis oder Haken stehen noch
    knopf.dataset.sendet = '1';
    KN.speichern(knopf, async () => {
      let ok = false;
      try { ok = (await eingangSenden({ art: 'training', betreff: laufBetreff(r), text: laufAlsText(r) })).ok; } finally { delete knopf.dataset.sendet; }
      if (ok) { speicher.schreib(LAUF_GESENDET_KEY, (speicher.lies(LAUF_GESENDET_KEY, []) || []).filter((s) => s !== r.s).concat([r.s]).slice(-60)); knopf.dataset.gesendet = '1'; }
      if (r.p !== 'beispiel') laufOffenMerken(r.s, !ok);
      return ok;
    }, { laedt: 'Wird gesendet …', gut: 'Gesendet', endtext: 'An Devin gesendet ✓', mindest: 500, danach: () => { toast('Gesendet. Devin hat dein Training.'); if (TM.el && LAUF && r === LAUF.ergebnis) stillNeu(); else if (knopf.closest('.lauf-offen')) zeichne(); }, fehler: () => { toast(nichtGesendet()); } });   // Notiz (11.12.2026) und Feinschliff: Schluss-Bildschirm neu, damit „Ändern“, Zahlen-Knöpfe und „Nachtragen“ verschwinden
  });
  if (laufGesendet(r)) gesendet();
  return knopf;
}
function laufBlatt(r) {
  const knopf = h('button', { class: 'knopf', type: 'button', onclick: () => kopieren(laufAlsText(r), knopf), text: 'Text für WhatsApp kopieren' });
  oeffneBlatt('Training ' + r.t + ' · ' + r.tn, datumZeit(r.s), [h('div', { class: 'blatt-werte' }, h('span', { class: 'chip', text: 'Dauer ' + mmss(laufDauer(r)) }),
    h('span', { class: 'chip', text: saetzeGesamt(r) + ' Sätze' }), r.st === 'abgebrochen' ? h('span', { class: 'chip', text: 'vorzeitig beendet' }) : null,
    schmerzOk(r.sz) ? h('span', { class: 'chip', text: 'Schmerz ' + r.sz + '/' + SCHMERZ.max }) : null), laufTabelle(r), laufSendeKnopf(r, 'knopf haupt'), KONTAKT.eingang ? null : knopf]);
}
/* Notiz für Devin (11.12.2026): speichern, Knopf, Blatt. i = Platz der Übung in LAUF.uebungen */
function notizAnUebung(i) {   // gespeicherte Notiz zu LAUF.uebungen[i], nur solange dort noch dieselbe Übung steht (nach Tauschen oder Zurück)
  const n = LAUF && LAUF.notizen && LAUF.notizen[i], u = LAUF && LAUF.uebungen && LAUF.uebungen[i];
  return (n && u && n.id === u.id && notizSauber(n)) || undefined;
}
// nz gesäubert oder null (löschen) → true, 'gross' (das Training wäre zu groß zum Senden) oder 'speicher' (Speicher auf dem Handy voll oder gesperrt). Dann bleibt alles wie vorher.
function notizSpeichern(i, nz) {
  const u = LAUF && LAUF.uebungen[i]; if (!u) return 'speicher';
  const r = LAUF.ergebnis, j = LAUF.uebungen.filter((x) => x.log.length).indexOf(u), altN = LAUF.notizen, altU = r && j >= 0 ? r.u[j] : null;
  LAUF.notizen = Object.assign({}, LAUF.notizen);
  const altGs = altN && altN[i] && altN[i].id === u.id ? altN[i].gs : null;   // gs: dieser Wortlaut ist schon direkt bei Devin
  if (nz) LAUF.notizen[i] = Object.assign({ id: u.id }, nz, altGs ? { gs: altGs } : null); else delete LAUF.notizen[i];
  if (altU) { const neuU = Object.assign({}, altU); if (nz) neuU.nz = nz; else delete neuU.nz; r.u[j] = neuU; }   // Schluss-Bildschirm: auch im fertigen Training
  const zurueck = () => { LAUF.notizen = altN; if (altU) r.u[j] = altU; };
  if (laufZuGross(r || ergebnis('fertig'))) { zurueck(); return 'gross'; }
  if (!laufSichern()) { zurueck(); laufSichern(); return 'speicher'; }
  if (altU && LAUF.plan !== 'beispiel') speicher.schreib(VERLAUF_KEY, verlaufListe().map((x) => (x.s === r.s ? Object.assign({}, x, { u: r.u }) : x)));   // wie beim Schmerz-Wert
  return true;
}
/* Notiz sofort an Devin (02.01.2027, Kundenwunsch: „dass die Notizen direkt zu dir gesendet und abgespeichert werden“): derselbe Weg wie Feedback, nur auf Tipp des Kunden.
   Erst speichern, dann senden. Klappt das Senden nicht, bleibt die Notiz am Training und geht mit ihm an Devin. Derselbe Wortlaut geht nie zweimal raus. */
const notizSchluessel = (nz) => JSON.stringify([nz.k || [], nz.t || '']);
const notizGesendet = (i) => { const nz = notizAnUebung(i); return !!nz && LAUF.notizen[i].gs === notizSchluessel(nz); };
async function notizSenden(i, nz) {
  const u = LAUF && LAUF.uebungen[i]; if (!u || !nz) return false;
  const start = LAUF.start, schl = notizSchluessel(nz), name = feedbackWer() || (S.plan && S.plan.n ? 'Plan ' + S.plan.n + ', nicht eingeloggt' : 'ohne Plan');
  const text = ['DK Notiz · ' + name, new Date().toLocaleString('de-DE'), '', 'Training ' + LAUF.tagNr + ' · ' + LAUF.tagName, 'Übung: ' + u.name, u.log.length + ' von ' + u.saetze + ' Sätzen gemacht', '', notizZeile(nz).trim()].join('\n');
  const ok = (await eingangSenden({ art: 'feedback', betreff: 'Notiz für ' + KONTAKT.marke + ': ' + u.name + (notizSchmerz(nz) ? ' (Schmerz)' : ''), text })).ok === true;
  const da = ok && LAUF && LAUF.start === start && LAUF.notizen && LAUF.notizen[i];
  if (da && da.id === u.id) { da.gs = schl; laufSichern(); }
  return ok;
}
function notizKnopf(i, wort) {
  if (BasicPlan.laeuft(LAUF)) return null;   // B13
    // klein, mit Stift: „Notiz für Devin“, gespeichert „Notiz gespeichert · ändern“
  const u = LAUF.uebungen[i], da = !!notizAnUebung(i), text = da ? (notizGesendet(i) ? 'Notiz ist bei Devin · ändern' : 'Notiz gespeichert · ändern') : wort || 'Notiz für Devin';
  return h('button', { class: 'nz-knopf' + (da ? ' da' : ''), type: 'button', 'aria-haspopup': 'dialog', 'aria-label': text + ': ' + u.name, onclick: () => notizBlatt(i) }, ikon('notiz'), h('span', { text }));
}
function notizBlatt(i) {
  const u = LAUF && LAUF.uebungen[i]; if (!u) return;
  if (LAUF.ergebnis && laufGesendet(LAUF.ergebnis)) { toast('Schon an Devin gesendet. Die Notiz lässt sich nicht mehr ändern.'); return; }
  const alt = notizAnUebung(i), st = { k: alt ? alt.k.slice() : [] }, beispiel = LAUF.plan === 'beispiel';
  const jetzt = () => notizSauber({ k: st.k, t: feld.value });
  const wahl = h('div', { class: 'nz-wahl', role: 'group', 'aria-label': 'Wie war die Übung? Mehrere gehen.' });
  const feld = h('textarea', { class: 'eingabe nz-feld', rows: '3', maxlength: String(NOTIZ_MAX), autocomplete: 'off', 'aria-label': 'Was soll Devin wissen? Freiwillig', 'aria-describedby': 'nz-zaehler', placeholder: 'Zum Beispiel: Rücken zieht, ist das richtig?' });
  feld.value = alt && alt.t ? alt.t : '';
  const zaehler = h('small', { class: 'nz-zaehler', id: 'nz-zaehler' });
  const meldung = h('p', { class: 'meldung klein stopp nz-meldung', role: 'alert', hidden: true });
  // Sicherheit (Devin 11.12.2026): fester Satz mit 112 und der Weg, die Stelle im Plan zu pausieren (26.12.2026, vorher „Erste Hilfe“), sobald „Zieht / Schmerz“ gewählt ist oder ein Schmerz-Wort im Text steht. Keine Antwort, keine Diagnose.
  const sicher = h('div', { class: 'meldung nz-sicher', role: 'status', hidden: true }, h('b', { text: NOTIZ_SICHER }), h('span', { text: 'Im Notfall: 112 anrufen.' }),
    h('button', { class: 'knopf klein nz-hilfe', type: 'button', onclick: () => { const nz = jetzt(); if (nz) notizSpeichern(i, nz); Schutz.schmerzMelden(schutzOpt()); }, text: 'Verletzte Stelle pausieren' }));
  const pruefen = () => { zaehler.textContent = feld.value.length + ' / ' + NOTIZ_MAX; sicher.hidden = !notizSchmerz({ k: st.k, t: feld.value }); };
  const knoepfe = () => {
    wahl.replaceChildren(...NOTIZ_ARTEN.map(([k, wort]) => h('button', { class: 'nz-wahl-knopf', type: 'button', 'data-k': k, 'aria-pressed': String(st.k.indexOf(k) >= 0), text: wort, onclick: () => {
      // Mehrfachwahl; „Zu schwer“ und „Zu leicht“ schließen sich aus
      st.k = st.k.indexOf(k) >= 0 ? st.k.filter((x) => x !== k) : st.k.filter((x) => !(k === 'schwer' && x === 'leicht') && !(k === 'leicht' && x === 'schwer')).concat(k);
      knoepfe(); const b = wahl.querySelector('[data-k="' + k + '"]'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* egal */ }
    } })));
    pruefen();
  };
  feld.addEventListener('input', pruefen);
  const direkt = !beispiel && !!KONTAKT.eingang, knopf = h('button', { class: 'knopf haupt', type: 'button', text: direkt ? 'Speichern und an Devin senden' : 'Speichern' });
  const nurDa = direkt ? h('button', { class: 'knopf text klein', type: 'button', text: 'Nur speichern' }) : null;
  const sichern = (b, senden) => {
    meldung.hidden = true;
    const nz = jetzt();
    if (!nz && !alt) { schliesseBlatt(); return; }   // nichts gewählt und nichts geschrieben: einfach zu
    let grund = true, an = null;   // an: null = nicht gesendet werden sollte, sonst ob es geklappt hat
    KN.speichern(b, async () => {
      grund = notizSpeichern(i, nz); if (grund !== true) return false;
      if (senden && nz) an = notizGesendet(i) || await notizSenden(i, nz);
      return true;
    }, { laedt: senden && nz ? 'Wird gesendet …' : undefined, get gut() { return !nz ? 'Gelöscht' : an === true ? 'Gesendet' : 'Gespeichert'; }, zeigen: 600,
      danach: () => { if (b.isConnected) schliesseBlatt(); if (TM.el && LAUF) stillNeu('.nz-knopf, .nz-aendern, .tm-wz-notiz');
        toast(!nz ? 'Notiz gelöscht.' : beispiel ? 'Notiz gespeichert. Im Beispiel geht nichts an Devin.' : an === true ? 'Deine Notiz ist bei Devin.' : an === false ? 'Gespeichert. Senden ging gerade nicht, die Notiz geht mit deinem Training an Devin.' : 'Notiz gespeichert. Sie geht mit deinem Training an Devin.'); },
      fehler: () => { meldung.textContent = grund === 'gross' ? 'Zu viel Text für ein Training. Bitte kürz die Notiz.' : 'Nicht gespeichert. Der Speicher auf diesem Handy ist voll oder gesperrt. Deine Notiz steht noch da.'; meldung.hidden = false; } });
  };
  knopf.addEventListener('click', () => sichern(knopf, direkt));
  if (nurDa) nurDa.addEventListener('click', () => sichern(nurDa, false));
  oeffneBlatt('Notiz für Devin', 'Zu: ' + u.name, [
    h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Wie war die Übung? (mehrere gehen)' }), wahl),
    h('div', { class: 'blatt-abschnitt' }, h('b', { text: 'Was soll Devin wissen? (freiwillig)' }), feld, zaehler),
    sicher, meldung, knopf, nurDa,
    alt ? h('button', { class: 'knopf text klein nz-loeschen', type: 'button', onclick: () => { st.k = []; feld.value = ''; knoepfe(); sichern(knopf, false); }, text: 'Notiz löschen' }) : null,
    h('p', { class: 'leise klein nz-hinweis', text: beispiel ? 'Im Beispiel geht nichts an Devin. Mit deinem eigenen Plan geht die Notiz mit deinem Training an ihn.' : direkt ? 'Mit „Senden“ bekommt Devin die Notiz sofort mit deinem Namen und der Übung. Sie bleibt auch bei deinem Training.' : 'Geht mit deinem Training an Devin, wenn du es am Ende sendest.' })
  ], () => { TM.notiz = false; });
  TM.notiz = true;   // solange das Blatt offen ist, geht die Pause nicht von selbst weiter (timerTick)
  knoepfe();
}
// Schluss-Bildschirm: Nach der letzten Übung gibt es keine Pause, darum hier „Notiz zur letzten Übung“. Nach dem Senden bleiben die Notizen fest (die Trainer-Seite nimmt ein Training nur einmal).
function notizSchluss(r) {
  const plaetze = LAUF.uebungen.map((x, i) => (x.log.length ? i : -1)).filter((i) => i >= 0), letzte = plaetze[plaetze.length - 1];
  if (letzte == null) return null;
  if (laufGesendet(r)) return r.u.some((x) => x.nz) ? h('p', { class: 'leise klein nz-fest', text: 'Gesendet. Die Notizen lassen sich jetzt nicht mehr ändern.' }) : null;
  return notizAnUebung(letzte) ? null : notizKnopf(letzte, 'Notiz zur letzten Übung');
}
const notizAendern = (r) => (laufGesendet(r) ? null : (j) => notizBlatt(LAUF.uebungen.map((x, i) => (x.log.length ? i : -1)).filter((i) => i >= 0)[j]));
/* ---------- Ja, änderbar (Feinschliff 11.12.2026, Kundenfeedback 09.12.: „konnte nichts mehr ändern, letzte Übung aus Versehen übersprungen“; Devin: „Ja, änderbar“) ----------
   Auf dem Schluss-Bildschirm lässt sich vor dem Senden jede Zahl (kg, Wdh/Sekunden) antippen und ändern, und eine übersprungene Übung lässt sich nachtragen.
   Dann trägt das Training nt = 1 (die Übung auch): im Code an Devin, im Text („Nachgetragen …“) und in der Trainer-Seite. Nach dem Senden ist nichts mehr änderbar (wie die Notizen).
   Die Statistik (dk_statistik) übernimmt die neuen Werte. Punkte, Bestleistung und Haken bleiben, wie sie beim Abschließen waren: Nachtragen bringt nichts dazu.
   Nachgetragene Sätze haben keine Satz-Zeit (null, im Text „nachgetragen“), im Speicher Start = Ende = Trainingsende, also 0 Sekunden für die 30-Sekunden-Regel. */
const laufPlatz = (j) => LAUF.uebungen.map((x, i) => (x.log.length ? i : -1)).filter((i) => i >= 0)[j];   // r.u[j] ↔ LAUF.uebungen[i] wie bei den Notizen
const sendetGerade = () => !!(TM.el && TM.el.querySelector('[data-sendet]'));
const nachtragGeht = (r) => !!LAUF && LAUF.phase === 'fertig' && LAUF.ergebnis === r && !laufGesendet(r) && !sendetGerade();
// Zahl aus einem Feld: leer = null, sonst 0 bis max mit höchstens zwei Stellen nach dem Komma (ganz: ohne). Ungültig = undefined
function feldZahl(t, max, ganz) {
  const x = String(t == null ? '' : t).trim().replace(',', '.');
  if (x === '') return null;
  if (!(ganz ? /^\d{1,4}$/ : /^\d{1,4}(\.\d{1,2})?$/).test(x)) return undefined;
  const n = +x;
  return Number.isFinite(n) && n >= 0 && n <= max ? n : undefined;
}
const KG_MAX = 1000, WDH_MAX = 3600;   // wie die Grenzen der Statistik (statistik.js GRENZEN)
const feldText = (n) => (n == null ? '' : String(n));
// Ändern mit Rückweg: tun() ändert r und LAUF.uebungen. true, 'gross' (zu groß zum Senden), 'speicher' (Speicher voll) oder 'gesendet' (schon gesendet oder sendet gerade)
function laufNachtragen(r, tun) {
  if (!nachtragGeht(r)) return 'gesendet';
  const altR = JSON.stringify(r), altU = JSON.stringify(LAUF.uebungen);
  const zurueck = () => { const a = JSON.parse(altR); Object.keys(r).forEach((k) => { delete r[k]; }); Object.assign(r, a); LAUF.uebungen = JSON.parse(altU); };   // r bleibt dasselbe Objekt (der Senden-Knopf hält es)
  tun();
  r.nt = 1;
  if (laufZuGross(r)) { zurueck(); return 'gross'; }
  if (!laufSichern()) { zurueck(); laufSichern(); return 'speicher'; }
  if (LAUF.plan !== 'beispiel') {   // Beispiel: nie in Verlauf und Statistik (wie laufBeenden)
    speicher.schreib(VERLAUF_KEY, verlaufListe().map((x) => (x.s === r.s ? Object.assign({}, x, { u: r.u, nt: 1 }) : x)));
    statistikMerken([r]);   // gleiche Startzeit: das neue ersetzt das alte
  }
  return true;
}
function zahlFelder(id, kgWert, wdhWert, sek) {
  const kg = h('input', { class: 'eingabe zahl', id: id + '-kg', inputmode: 'decimal', autocomplete: 'off', maxlength: '7', placeholder: '–', value: feldText(kgWert).replace('.', ',') });
  const wdh = h('input', { class: 'eingabe zahl', id: id + '-wdh', inputmode: 'numeric', autocomplete: 'off', maxlength: '4', placeholder: sek ? 's' : '–', value: feldText(wdhWert) });
  return { kg, wdh };
}
const nachtragFehler = (grund) => (grund === 'gross' ? 'Zu viel für ein Training. Bitte weniger eintragen.' : grund === 'gesendet' ? 'Schon an Devin gesendet. Jetzt lässt sich nichts mehr ändern.'
  : 'Nicht gespeichert. Der Speicher auf diesem Handy ist voll oder gesperrt. Deine Werte stehen noch da.');
// Einen Satz ändern (Zahl in der Tabelle angetippt)
function satzBlatt(r, j, i) {
  if (!nachtragGeht(r)) { toast('Schon an Devin gesendet. Jetzt lässt sich nichts mehr ändern.'); return; }
  const lu = LAUF.uebungen[laufPlatz(j)], ru = r.u[j], s = ru && ru.z[i];
  if (!lu || !s || !lu.log[i] || lu.name !== ru.n) return;
  const f = zahlFelder('sb', s[0], s[1], !!ru.sek), meldung = h('p', { class: 'meldung klein stopp', role: 'alert', hidden: true });
  [f.kg, f.wdh].forEach((x) => x.addEventListener('input', () => { meldung.hidden = true; }));   // alte Fehlermeldung weg, sobald er tippt
  const knopf = h('button', { class: 'knopf haupt', type: 'button', text: 'Speichern' });
  knopf.addEventListener('click', () => {
    meldung.hidden = true;
    const kg = feldZahl(f.kg.value, KG_MAX), w = feldZahl(f.wdh.value, WDH_MAX, true);
    if (kg === undefined || w === undefined) { meldung.textContent = kg === undefined ? 'Bitte beim Gewicht eine Zahl bis ' + KG_MAX + ' eintragen (z. B. 22,5) oder leer lassen.' : 'Bitte bei ' + (ru.sek ? 'Sekunden' : 'Wiederholungen') + ' eine ganze Zahl eintragen oder leer lassen.'; meldung.hidden = false; return; }
    if (kg === s[0] && w === s[1]) { schliesseBlatt(); return; }   // nichts geändert: kein „nachgetragen“
    let grund = true;
    KN.speichern(knopf, () => (grund = laufNachtragen(r, () => {
      const z = r.u[j].z.slice(); z[i] = [kg, w].concat(z[i].slice(2)); r.u[j] = Object.assign({}, r.u[j], { z, nt: 1 });
      lu.log[i] = Object.assign({}, lu.log[i], { kg: feldText(kg), wdh: feldText(w), nt: 1 });
    })) === true, { gut: 'Gespeichert', zeigen: 500,
      danach: () => { if (knopf.isConnected) schliesseBlatt(); if (TM.el && LAUF) stillNeu(); toast('Geändert. Devin sieht, dass du nachgetragen hast.'); },
      fehler: () => { meldung.textContent = nachtragFehler(grund); meldung.hidden = false; } });
  });
  // Körpergewicht ohne Feld (13.12.2026): Satz ohne Zusatzgewicht zeigt „Körpergewicht“ und „+ Zusatzgewicht“, der Tipp setzt an derselben Stelle das Feld ein
  let felder = null;
  const zgSb = koerperGew(lu) && s[0] == null ? { art: 'knopf', oeffnen: () => { const neu = eingabeFelder(lu, f.kg, f.wdh, 'sb'); felder.replaceWith(neu); felder = neu; try { f.kg.focus(); } catch (e) { /* egal */ } } } : null;
  felder = eingabeFelder(lu, f.kg, f.wdh, 'sb', undefined, zgSb);
  oeffneBlatt('Satz ' + (i + 1) + ' ändern', ru.n, [felder, meldung, knopf,
    h('p', { class: 'leise klein', text: 'Leer lassen, wenn du es nicht weißt. Devin sieht, dass du nach dem Training etwas geändert hast.' })]);
}
// Übersprungene Übungen: unter der Tabelle „Übung vergessen?“ mit einem Knopf je Übung ohne Satz
function nachtragBlock(r) {
  if (!LAUF || LAUF.phase !== 'fertig' || LAUF.ergebnis !== r || laufGesendet(r)) return null;
  const offen = LAUF.uebungen.map((x, i) => (x.log.length ? -1 : i)).filter((i) => i >= 0);
  if (!offen.length) return null;
  return h('section', { class: 'block lt-nachtrag' }, h('h2', { text: 'Übung vergessen einzutragen?' }),
    h('p', { class: 'leise klein', text: 'Hast du eine Übung gemacht, aber nicht eingetragen? Trag die Sätze hier nach. Devin sieht, dass sie nachgetragen sind. Punkte gibt es dafür keine.' }),
    h('div', { class: 'stapel' }, offen.map((i) => h('button', { class: 'knopf lt-nachtragen', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': LAUF.uebungen[i].name + ' nachtragen', onclick: () => nachtragBlatt(r, i) },
      ikon('plus'), h('span', { text: LAUF.uebungen[i].name + ' nachtragen' })))));
}
function nachtragBlatt(r, i) {
  if (!nachtragGeht(r)) { toast('Schon an Devin gesendet. Jetzt lässt sich nichts mehr ändern.'); return; }
  const u = LAUF.uebungen[i];
  if (!u || u.log.length) return;
  const n = Math.max(1, Math.min(10, +u.saetze || 3)), reihen = [];
  for (let k = 0; k < n; k++) reihen.push(zahlFelder('nt' + k, '', '', u.sek));
  const meldung = h('p', { class: 'meldung klein stopp', role: 'alert', hidden: true });
  reihen.forEach((f) => [f.kg, f.wdh].forEach((x) => x.addEventListener('input', () => { meldung.hidden = true; })));
  const knopf = h('button', { class: 'knopf haupt', type: 'button', text: 'Nachtragen' });
  knopf.addEventListener('click', () => {
    meldung.hidden = true;
    const saetze = [];
    for (let k = 0; k < reihen.length; k++) {
      const kg = feldZahl(reihen[k].kg.value, KG_MAX), w = feldZahl(reihen[k].wdh.value, WDH_MAX, true);
      if (kg === undefined || w === undefined) { meldung.textContent = 'Satz ' + (k + 1) + ': ' + (kg === undefined ? 'beim Gewicht eine Zahl bis ' + KG_MAX + ' eintragen (z. B. 22,5)' : 'bei ' + (u.sek ? 'Sekunden' : 'Wiederholungen') + ' eine ganze Zahl eintragen') + ' oder leer lassen.'; meldung.hidden = false; return; }
      if (kg != null || w != null) saetze.push([kg, w]);
    }
    if (!saetze.length) { meldung.textContent = 'Trag mindestens einen Satz ein: Wiederholungen' + (u.sek ? ' (Sekunden)' : '') + ' oder Gewicht.'; meldung.hidden = false; return; }
    let grund = true;
    KN.speichern(knopf, () => (grund = laufNachtragen(r, () => {
      const t = r.e;   // Start = Ende: 0 Sekunden, zählt für keine Punkte
      LAUF.uebungen[i] = Object.assign({}, u, { log: saetze.map(([kg, w]) => ({ s: t, e: t, kg: feldText(kg), wdh: feldText(w), nt: 1 })) });
      const neu = { n: u.name, i: UEBUNGEN[u.id] ? u.id : undefined, ps: u.saetze, sek: u.sek ? 1 : 0, z: saetze.map(([kg, w]) => [kg, w, null, null]), nt: 1 }, nz = notizAnUebung(i);   // i, ps: Grundlage für den Steigerungs-Vorschlag (11.12.2026)
      if (u.tg) neu.tg = u.tg;
      if (nz) neu.nz = nz;
      r.u.splice(LAUF.uebungen.filter((x) => x.log.length).indexOf(LAUF.uebungen[i]), 0, neu);   // an ihren Platz im Training
    })) === true, { gut: 'Nachgetragen', zeigen: 500,
      danach: () => { if (knopf.isConnected) schliesseBlatt(); if (TM.el && LAUF) stillNeu(); toast(u.name + ' nachgetragen. Devin sieht, dass es nachgetragen ist.'); },
      fehler: () => { meldung.textContent = nachtragFehler(grund); meldung.hidden = false; } });
  });
  const kw = koerperGew(u);
  // Körpergewicht ohne Feld (13.12.2026): alle Sätze zeigen erst „Körpergewicht“, ein Knopf „+ Zusatzgewicht“ darüber setzt in allen Sätzen das Feld ein
  let zgAuf = !kw, zgZeile = null;
  const zeilen = () => reihen.map((f, k) => h('div', { class: 'nt-satz' }, h('b', { class: 'nt-nr', text: 'Satz ' + (k + 1) }), eingabeFelder(u, f.kg, f.wdh, 'nt' + k, false, zgAuf ? null : { art: 'ruhig' })));
  const liste = h('div', { class: 'nt-saetze' }, zeilen());
  if (kw) zgZeile = h('div', { class: 'nt-zg' }, zgKnopf(() => {
    zgAuf = true; liste.replaceChildren(...zeilen());
    const neu = h('p', { class: 'leise klein', text: 'Gewicht = Zusatzgewicht. Leer lassen = nur Körpergewicht.' }); zgZeile.replaceWith(neu); zgZeile = neu;
    try { reihen[0].kg.focus(); } catch (e) { /* egal */ }
  }));
  oeffneBlatt(u.name + ' nachtragen', 'Nur was du wirklich gemacht hast · Ziel ' + u.saetze + ' × ' + u.dosis, [
    zgZeile,
    liste,
    h('p', { class: 'leise klein', text: 'Leere Sätze zählen nicht. Devin sieht, dass die Sätze nachgetragen sind. Punkte gibt es dafür keine.' }),
    meldung, knopf]);
}
// Letztes Mal: aus den gespeicherten Trainings, sonst aus der alten Satz-Liste (App bis 28.10.)
function letztesMal(u, satz) {
  if (BasicPlan.laeuft(LAUF)) return null;   // B6
  const bsp = !!LAUF && LAUF.plan === 'beispiel';   // Beispiel: erfundene Trainings der Statistik statt des echten Verlaufs
  for (const r of verlaufFuer(bsp ? 'beispiel' : '')) {
    const alt = r.u.find((x) => x.n === u.name);
    if (alt && alt.z.length) return alt.z[Math.min(satz, alt.z.length - 1)];
  }
  if (bsp) return null;
  const log = speicher.lies('dk_log', {});
  for (const d of Object.keys(log).sort().reverse()) { const v = log[d].kg && log[d].kg[u.id]; if (v) return [+v, null]; }
  return null;
}

const SPRUECHE_UEBUNG = [
  'Abgehakt. Die nächste wartet schon.', 'Sauber. Genau so wächst was.', 'Das war ehrliche Arbeit.', 'Stein auf Stein. Genau so.', 'Nicht geredet, gemacht.',
  'Technik vor Ego. Hast du gut gemacht.', 'Jeder Satz zählt. Der hier auch.', 'Durchgezogen. Respekt.', 'So sieht Dranbleiben aus.',
  'Die Übung ist erledigt. Du noch lange nicht.', 'Kurz durchatmen. Dann weiter.', 'Saubere Wiederholungen schlagen schwere Ausreden.',
  'Stark. Genau dafür bist du heute gekommen.', 'Ein Baustein mehr. Weiter bauen.', 'Fokus gehalten. Weiter so.'
];
const SPRUECHE_ENDE = [
  'Training erledigt. Der schwerste Teil war, anzufangen.', 'Heute hast du dir selbst was bewiesen.', 'Fertig. Jetzt essen, schlafen, wiederkommen.',
  'Das war deins. Das nimmt dir keiner mehr.', 'Wieder ein Tag, an dem du nicht gekniffen hast.', 'Ehrlich trainiert, Schritt für Schritt. So geht Natural.',
  'Ab unter die Dusche. Hast du dir verdient.'
];
const SPRUCH_KURZ = 'Heute war es kürzer. Zählt trotzdem: Du warst da.';
function spruch(liste) {
  LAUF.gesagt = LAUF.gesagt || [];
  let frei = liste.filter((s) => LAUF.gesagt.indexOf(s) < 0);
  if (!frei.length) { LAUF.gesagt = []; frei = liste; }
  const s = frei[Math.floor(Math.random() * frei.length)];
  LAUF.gesagt.push(s);
  return s;
}
const HAKEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
/* Aufgeräumtes Training (Kundenfeedback 09.12.2026 über Devin: „wenn du ein Workout startest, steht da viel zu viel … hinter Knöpfen versteckt …
   Knöpfe, die eindeutig zeigen“): Jede Aktion ist ein Knopf mit Zeichen und einem Wort. Die Zeichen sind SVG-Elemente (kein HTML-Text), Strich 24×24. */
const IKON = {
  tipp: ['M9 18h6', 'M10 21h4', 'M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2v.2h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z'],
  tausch: ['M4 8h14', 'M15 4l4 4-4 4', 'M20 16H6', 'M9 12l-4 4 4 4'],
  zurueck: ['M15 5l-7 7 7 7'],
  vor: ['M9 5l7 7-7 7'],
  weh: ['M13 3L6 13.5h5L10 21l8-11h-5.5z'],
  runter: ['M6 9l6 6 6-6'],
  stopp: ['M7.5 6.5h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z'],
  start: ['M8 5.5v13a.6.6 0 0 0 .9.5l10.2-6.5a.6.6 0 0 0 0-1L8.9 5a.6.6 0 0 0-.9.5z'],
  gym: ['M12 3l8 4.5v9L12 21l-8-4.5v-9z', 'M4 7.5l8 4.5 8-4.5', 'M12 12v9'],
  mehr: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
  zu: ['M6 6l12 12', 'M18 6L6 18'],
  minus: ['M12 4a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M8 13h8'],
  plus: ['M12 4a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M8 13h8', 'M12 9v8'],
  erst: ['M12 3.5l2.5 5.2 5.7.8-4.1 4 1 5.7-5.1-2.7-5.1 2.7 1-5.7-4.1-4 5.7-.8z'],
  merk: ['M7 3.5h10a1 1 0 0 1 1 1V21l-6-4-6 4V4.5a1 1 0 0 1 1-1z'],
  technik: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M12 12h.01'],
  atem: ['M3 9h10a3 3 0 1 0-3-3', 'M3 13h15a3 3 0 1 1-3 3', 'M3 17h6'],
  uhr: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M12 7v5l3 2'],
  notiz: ['M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z', 'M13.5 8.5l3 3'],   // Notiz für Devin (11.12.2026): Stift
  anhalten: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M10 9v6', 'M14 9v6']   // Feinschliff (11.12.2026): Satz-Uhr anhalten (Kreis wie die Uhr, zwei Striche; die 3D-Figur hat ihr eigenes Glas-Zeichen)
};
const IKON_VOLL = new Set(['start', 'stopp']);
function ikon(name, klasse) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'dk-ikon' + (klasse ? ' ' + klasse : ''));
  s.setAttribute('fill', IKON_VOLL.has(name) ? 'currentColor' : 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', name === 'mehr' ? '3.2' : '2');
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
  (IKON[name] || []).forEach((d) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); });
  return s;
}
// Neu zeichnen, ohne dass die Ansicht springt: gleiche Stelle im hochgezogenen Blatt, Fokus wieder auf dem gedrückten Knopf
function stillNeu(fokus) {
  const alt = TM.el && (TM.el.querySelector('.tm-mehr') || TM.el), y = alt ? alt.scrollTop : 0;
  if (TM.el) TM.el.classList.add('still');
  timerZeigen();
  const neu = TM.el && (TM.el.querySelector('.tm-mehr') || TM.el); if (neu && y) neu.scrollTop = y;
  const b = fokus && TM.el && TM.el.querySelector(fokus); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* egal */ }
}
// Blatt ganz hoch und zu einer Stelle darin rollen (Tipps, Tauschen)
function blattZu(sel) {
  TM.blatt = 'voll'; if (TM.el) TM.el.classList.add('still');
  timerZeigen();
  const x = TM.el && TM.el.querySelector(sel), sc = x && x.closest('.tm-mehr');
  if (sc) sc.scrollTop += x.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12;
  const f = x && x.querySelector('button'); if (f) try { f.focus({ preventScroll: true }); } catch (e) { /* egal */ }
}
// Tipps zur Übung als Auswahl: ein Knopf je Tipp, immer nur einer offen (statt sechs Absätzen untereinander). „Vorsicht“ und „Angepasst wegen“ stehen weiter offen da.
// Merksatz, Technik und Atmung gibt es jetzt bei jedem Satz (vorher Atmung nur beim ersten), „Erstes Mal“ wie bisher nur ohne frühere Werte.
function tippListe(u) {
  if (!u || !LAUF) return [];
  const l = [];
  if (!letztesMal(u, LAUF.satz) && !u.sek && LAUF.satz === 0) l.push({ k: 'erst', wort: 'Erstes Mal', text: (BasicPlan.erstTipp(LAUF) || 'Nimm so viel Gewicht, dass alle Wiederholungen sauber gehen. War es leicht, nimm nächstes Mal etwas mehr.') });
  if (u.tipp) l.push({ k: 'technik', wort: 'Technik', text: u.tipp });
  if (u.merk) l.push({ k: 'merk', wort: 'Merksatz', text: u.merk });   // A-Lizenz Paket 8 (B08a)
  if (u.atem) l.push({ k: 'atem', wort: 'Atmung', text: u.atem });   // A-Lizenz Paket 8 (B08a)
  return l;   // Reserve erklärt das „?“ an der Kachel „Reserve“ (RIR_SATZ), darum hier kein eigener Knopf
}
function tippAuswahl(u) {
  const l = tippListe(u); if (!l.length) return null;
  const wahl = l.find((x) => x.k === TM.tipp) || l[0];
  return h('div', { class: 'tm-tipps' },
    h('div', { class: 'tm-chips', role: 'group', 'aria-label': 'Tipps zur Übung' }, l.map((x) => h('button', { class: 'tm-chip', type: 'button', 'data-k': x.k, 'aria-pressed': String(x === wahl), 'aria-controls': 'tm-chip-text',
      onclick: () => { if (TM.tipp === x.k) return; TM.tipp = x.k; stillNeu('.tm-chip[data-k="' + x.k + '"]'); } }, ikon(x.k), h('span', { text: x.wort })))),
    h('p', { class: 'tm-tipp tm-chip-text', id: 'tm-chip-text', 'aria-live': 'polite', text: wahl.text }));
}
// Knopfleiste (26.12.2026: jetzt hinter „Mehr“, vorher immer zu sehen): Pause kürzer/länger, Tauschen, Notiz, Schmerzen. Was hier steht, steht darunter nicht noch einmal.
function wzKnopf(name, wort, label, tun, klasse) {
  return h('button', { class: 'tm-wz-knopf' + (klasse ? ' ' + klasse : ''), type: 'button', 'aria-label': label, onclick: tun }, ikon(name), h('span', { text: wort }));
}
function werkzeugLeiste() {
  if (!LAUF || TM.gym || LAUF.phase === 'fertig') return null;
  const u = aktUe(); if (!u) return null;
  const neu = zwischenUe(), k = [];
  if (LAUF.phase === 'pause' && LAUF.zuZweit) k.push(wzKnopf('plus', '+ 30 s', 'Pause 30 Sekunden länger', () => { if (PARTNER) PARTNER.laenger(); }));
  else if (LAUF.phase === 'pause') k.push(wzKnopf('minus', '− 30 s', 'Pause 30 Sekunden kürzer', () => { LAUF.pauseZiel = Math.max(0, LAUF.pauseZiel - 30); laufSichern(); timerTick(); }),
    wzKnopf('plus', '+ 30 s', 'Pause 30 Sekunden länger', () => { LAUF.pauseZiel += 30; laufSichern(); timerTick(); }));
  if (LAUF.phase === 'satz' && !u.log.length && laufWahl(LAUF.ue).wahl.length) k.push(wzKnopf('tausch', 'Tauschen', 'Gerät besetzt? Übung tauschen', () => { TM.tausch = true; blattZu('.tm-tausch'); }));
  if (neu >= 0 && laufWahl(neu).wahl.length) k.push(wzKnopf('tausch', 'Tauschen', 'Gerät besetzt? Nächste Übung tauschen', () => { TM.tauschNaechste = true; blattZu('.tm-tausch'); }));
  if (u.log.length && !BasicPlan.laeuft(LAUF)) k.push(wzKnopf('notiz', notizAnUebung(LAUF.ue) ? 'Notiz ändern' : 'Notiz', 'Notiz für Devin zu ' + u.name, () => notizBlatt(LAUF.ue), 'tm-wz-notiz'));   // B13; erst ab dem ersten Satz, ohne Satz geht die Übung nicht an Devin
  k.push(wzKnopf('weh', 'Schmerzen', 'Etwas tut weh', () => Schutz.schmerzMelden(schutzOpt())));   // A-Lizenz (B37): verletzte Stelle pausieren, auch mitten im Training
  return h('div', { class: 'tm-wz', role: 'group', 'aria-label': 'Aktionen im Training', style: '--wz-n:' + (k.length > 4 ? 3 : k.length) }, k);
}
const RING_U = 2 * Math.PI * 54;
function ring(id, inhalt, klasse) {
  const w = h('div', { class: 'tm-ring ' + (klasse || '') });
  w.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="tm-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--verlauf-a)"/><stop offset="1" style="stop-color:var(--verlauf-b)"/></linearGradient></defs>' +
    '<circle cx="60" cy="60" r="54" class="tm-ring-bahn"/><circle cx="60" cy="60" r="54" class="tm-ring-fort" id="' + id + '" stroke-dasharray="' + RING_U + '" stroke-dashoffset="' + RING_U + '"/></svg>';
  w.append(h('div', { class: 'tm-ring-mitte' }, inhalt));
  return w;
}
function satzPunkte(u, aktiv) {
  const p = [];
  for (let i = 0; i < u.saetze; i++) p.push(h('i', { class: i < u.log.length ? 'an' : (i === aktiv ? 'jetzt' : null) }));
  return h('div', { class: 'tm-punkte', 'aria-hidden': 'true' }, p);
}
function besterSatz(u) {
  let b = null;
  u.log.forEach((s) => {
    const kg = zahlOderNull(s.kg), w = zahlOderNull(s.wdh);
    if (kg == null && w == null) return;
    if (!b || (kg || 0) > (b.kg || 0) || ((kg || 0) === (b.kg || 0) && (w || 0) > (b.w || 0))) b = { kg, w };
  });
  return b;
}
function timerZeigen() {
  if (!LAUF) return;
  if (LAUF.klein) { delete LAUF.klein; laufSichern(); }
  // Nach Stunden weitergemacht (25.12.2026): Satz- und Pausenuhr beginnen neu, die Trainingszeit läuft ab jetzt weiter (laufMs zählt LAUF.seit mit)
  if (!TM.el && LAUF.phase !== 'fertig' && uhrJetzt() - (LAUF.seit || 0) > LUECKE_MAX) { LAUF.seit = uhrJetzt(); startAuffrischen(); laufSichern(); }
  if (TOUR_AUS) TOUR_AUS();   // Tour zu, bevor das Training aufgeht
  if (!TM.el) {
    TM.el = h('div', { class: 'tm', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Training', tabindex: '-1' }); (TM.gym || document.body).append(TM.el);   // tabindex: Fokus in den Dialog (QA 25.11.2026)
    if (!(history.state && history.state.training)) history.pushState({ training: 1 }, '');
  }
  document.body.style.overflow = 'hidden';
  const el = TM.el, fokusRein = !document.activeElement || document.activeElement === document.body || !document.activeElement.closest('.tm') || el.contains(document.activeElement); el.textContent = '';
  const teile = LAUF.phase === 'fertig' ? timerFertig() : timerLaeuft();
  const stelle = LAUF.phase + ':' + LAUF.ue + ':' + LAUF.satz, neueStelle = TM.stelle !== stelle;
  // Training mit Figur oben (Kundenwunsch 01.12.2026): oben die Figur, unten der Timer als Blatt mit Griff-Leiste (figurImTraining)
  const fig = figurImTraining(), nav = ueNav();
  if (!TM.blatt || (fig && neueStelle && fig.naechste && TM.blatt === 'voll')) TM.blatt = 'teil';   // vor einer neuen Übung die Figur zeigen; ganz unten bleibt ganz unten (Devin 02.12.2026)
  el.classList.toggle('mit-nav', !!nav); el.classList.toggle('tm-geteilt', !!fig); el.classList.toggle('voll', !!fig && TM.blatt === 'voll'); el.classList.toggle('mini', !!fig && TM.blatt === 'mini');
  let scroller = el;
  if (fig) {
    const { kern, mehr, frage } = geteiltOrdnen(teile), mehrEl = h('div', { class: 'tm-mehr' }, h('div', { class: 'tm-in' }, mehr));
    const unten = h('div', { class: 'tm-unten' }, blattGriff(), kern, mehrEl, h('i', { class: 'tm-sicher', 'aria-hidden': 'true' }));
    unten.addEventListener('focusin', (e) => { if (e.target.matches && e.target.matches('input, textarea') && TM.blatt !== 'voll') blattSetzen('voll'); });   // Tastatur: Blatt ganz hoch, die Felder bleiben sichtbar
    blattZiehen(unten);
    // Aufgeräumt (09.12.2026): oben links Nummer und Name, darunter der eine Knopf „Coach DK fragen“ (hier bleibt er fest, auch für die spätere Mini-KI);
    // rechts zwei runde Knöpfe mit Zeichen und Wort statt Text-Knöpfen
    const nr = zeigtUe() + 1;
    el.append(h('div', { class: 'tm-figur' }, h('div', { class: 'tm-figur-kopf' }, h('small', { text: (fig.naechste ? 'Als Nächstes' + (nav ? ' · ' + (fig.u.saetze - fig.u.log.length) + ' × ' + fig.u.dosis : '') : LAUF.phase === 'rueck' || LAUF.phase === 'letzter' ? 'Geschafft' : 'Jetzt') + (nav ? '' : ' · ' + nr + '/' + LAUF.uebungen.length) }), h('b', { text: fig.u.name }), coachKnopf()),
      h('div', { class: 'tm-figur-rechts' }, Support.rund(),
        BasicPlan.laeuft(LAUF) ? h('button', { class: 'tm-figur-zu tm-rund', type: 'button', 'aria-label': HEIM_SAGT, onclick: trainingHeim }, h('i', { class: 'tm-rund-kreis' }, ikon('zurueck')), h('span', { text: 'Startseite' }))
        : h('button', { class: 'tm-figur-zu tm-rund', type: 'button', 'aria-label': 'Training minimieren. Es läuft weiter, Fortsetzen steht auf der Startseite.', onclick: trainingAusblenden }, h('i', { class: 'tm-rund-kreis' }, ikon('runter')), h('span', { text: 'Minimieren' })),
        h('button', { class: 'tm-figur-stopp tm-rund', type: 'button', 'aria-label': 'Training beenden', onclick: tmBeendenFragen }, h('i', { class: 'tm-rund-kreis' }, ikon('stopp')), h('span', { text: 'Beenden' })),
        h('button', { class: 'tm-figur-weh tm-rund', type: 'button', 'aria-label': 'Etwas tut weh', onclick: () => Schutz.schmerzMelden(schutzOpt()) }, h('i', { class: 'tm-rund-kreis' }, ikon('weh')), h('span', { text: 'Schmerzen' }))), trainingsBuehne(fig.u)), unten);
    if (frage) { el.append(h('div', { class: 'tm-frage-schicht' }, frage)); const w = frage.querySelector('button'); if (w) setTimeout(() => { try { w.focus({ preventScroll: true }); } catch (e) { /* egal */ } }, 0); }
    scroller = mehrEl;
    blattLegen(neueStelle && TM.blattY == null ? 'sofort' : 'weich');
    if (TM.buehne) TM.buehne.ruhe(TM.blatt === 'voll');
  } else {
    const rein = h('div', { class: 'tm-in' }, teile), wz = rein.querySelector(':scope > .tm-wz'); if (wz) rein.append(wz);   // ohne Figur (eigene Übung): seltene Knöpfe ganz unten, der Hauptknopf bleibt über der Leiste stehen (26.12.2026)
    el.append(rein); TM.blattY = null;
  }
  if (nav) el.append(nav);   // 26.12.2026: Vorige / Nächste, immer ganz unten
  if (neueStelle) { TM.stelle = stelle; TM.frage = false; TM.tipp = null; scroller.scrollTop = 0; el.classList.remove('still'); }   // Kunden-Test 22.11.2026: „Training jetzt beenden?“ blieb beim nächsten Satz offen
  const bilder = [...el.querySelectorAll('.tm-als [data-vorschau], .tm-tausch [data-vorschau]')].filter((x) => x.dataset.vorschau && !x.querySelector('img'));
  if (bilder.length) standbilder(lade3d, bilder, (id) => UEBUNGEN[id]).catch(() => {});
  timerTick();
  if (fokusRein && !el.contains(document.activeElement) && !TM.klein) el.focus({ preventScroll: true });   // QA 25.11.2026 (Rolle 14)
}
// Die Bühne bleibt über alle Sätze dieselbe (eine 3D-Ansicht), nur die Übung wechselt
/* Andere Seite im Training (02.01.2027, Kundenwunsch: „wenn du drauf klickst, kommt dann die andere Seite“): Bei einseitigen Übungen schließt der erste Tipp Seite 1 ab, die Figur zeigt Seite 2,
   der zweite Tipp speichert den Satz. Der Stand hängt an Übung und Satz, beim nächsten Satz beginnt es wieder bei Seite 1. Nicht zu zweit und nicht im 3D-Gym (dort führt die Station). */
function seiteNr(u) {
  if (!LAUF || LAUF.phase !== 'satz' || LAUF.zuZweit || TM.gym || !u || u !== aktUe() || !EINSEITIG.has(u.id) || !(UEBUNGEN[u.id] || {}).a) return 0;
  const x = LAUF.seite; return x && x.ue === LAUF.ue && x.satz === LAUF.satz ? 2 : 1;
}
function seiteFertig() {
  if (!LAUF || LAUF.wartet || TM.speichert || gesperrt() || seiteNr(aktUe()) !== 1) return;
  LAUF.seite = { ue: LAUF.ue, satz: LAUF.satz }; laufSichern(); sperre(450);   // derselbe Finger speichert sonst gleich den Satz
  piep(1); ansagen('Seite 1 geschafft. Jetzt die andere Seite.');
  stillNeu('.tm-speichern');
}
function trainingsBuehne(u) {
  if (!TM.buehne) TM.buehne = buehne({ lade3d, fotoGross, frage: BasicPlan.laeuft(LAUF) ? null : () => coachFragen(true) });   // „Ich hab eine Frage“ in der Erklär-Blase → Sprech-Kreis (Devin 11.12.2026)
  const d = UEBUNGEN[u.id] || { n: u.name, m: [] };
  if (TM.gezeigt !== u.id) { const b = TM.buehne; TM.gezeigt = u.id; if (document.documentElement.dataset.welle) b.el.classList.add('laedt'); StartKnopf.nachWelle(() => { if (TM.buehne === b && TM.gezeigt === u.id) b.zeige(d, { seite: seiteNr(u) }); else b.el.classList.remove('laedt'); }); }   // S8
  else if (seiteNr(u)) TM.buehne.seite(seiteNr(u));
  // Aufgeräumt (09.12.2026): im Training nur Start/Pause und „⋯“ unter der Figur; die vier Dreh-Knöpfe kommen erst auf Tipp (sport.css). Drehen mit dem Finger geht immer.
  const st = TM.buehne.el.querySelector('.steuer');
  if (st && !st.querySelector('.st-mehr')) {
    const m = h('button', { class: 'rund st-mehr', type: 'button', 'aria-label': 'Mehr 3D-Knöpfe: drehen und langsam', 'aria-expanded': 'false', onclick: () => {
      const an = !st.classList.contains('offen'); st.classList.toggle('offen', an); m.setAttribute('aria-expanded', String(an)); m.setAttribute('aria-label', an ? '3D-Knöpfe schließen' : 'Mehr 3D-Knöpfe: drehen und langsam');
      m.replaceChildren(ikon(an ? 'zu' : 'mehr'));
    } }, ikon('mehr'));
    st.append(m);
  }
  // Feinschliff (11.12.2026): Der Glasknopf hält nur die 3D-Figur an, nicht die Satz-Uhr („Uhr anhalten“ steht bei der Uhr). Name und Beschriftung sagen das (buehne.js bleibt unverändert).
  const fk = st && st.querySelector('.spiel-glas');
  if (fk && !fk.dataset.nurFigur) {
    fk.dataset.nurFigur = '1'; fk.setAttribute('aria-label', '3D-Figur anhalten oder abspielen. Die Satz-Uhr läuft dabei weiter.');
    fk.after(h('span', { class: 'st-figur-name', 'aria-hidden': 'true', text: 'Figur' }));
  }
  return TM.buehne.el;
}
/* Training mit Figur oben (Kundenwunsch 01.12.2026, über Devin): Außerhalb des 3D-Gyms zeigt die obere Fläche die 3D-Figur, unten liegt der Timer als Blatt.
   Umbau 02.12.2026 (Devin: „da soll nicht so viel sein … komplett nach unten … nur noch ein Feld für den Timer und bereit weiter … richtig smooth“):
   Im Blatt stehen nur die Uhr, der Hauptknopf und eine Zeile mit den Sätzen (bzw. kg/Wdh im Satz). Ganz runtergezogen bleibt nur ein kleines Feld mit Uhr und Knopf.
   Hochgezogen kommt alles andere darunter (Korrigieren, ±30 s, Tipps, Tauschen, Beenden). Ziehen geht überall auf dem Blatt, nicht nur an der Leiste;
   das Blatt folgt dem Finger (nur transform, die Figur rechnet dabei nicht neu) und rastet mit Schwung bei groß, mittel oder klein ein.
   Während der Sätze die aktuelle Übung, in der Pause vor einer neuen Übung schon die nächste („Als Nächstes“), damit man sich vorbereiten kann (Devin: „Immer im Training“).
   „Coach DK erklärt“ auf der Figur spricht mit Stimme 3, nur auf Tipp (Devin). Ohne 3D-Figur bleibt es wie bisher. Im Gym nie (dort ist die Figur im Raum). */
function figurImTraining() {
  if (!LAUF || TM.gym || LAUF.phase === 'fertig') return null;
  const u = aktUe(); if (!u) return null;
  const naechste = LAUF.uebungen[zwischenUe()] || null;
  const zeig = naechste || u;
  return (UEBUNGEN[zeig.id] || {}).a ? { u: zeig, naechste: !!naechste } : null;
}
// Im Blatt (Kern) steht nur, was man jetzt braucht: oben die Uhr neben dem Hauptknopf, darunter eine Zeile mit den Sätzen und im Satz die Felder kg/Wdh.
// Alles andere kommt in den Teil darunter, der erst beim Hochziehen zu sehen ist.
function geteiltOrdnen(teile) {
  const liste = [].concat(teile).flat(Infinity).filter(Boolean), figurEl = TM.buehne && TM.buehne.el;
  const raus = (test) => { const i = liste.findIndex((x) => x.nodeType === 1 && test(x)); return i >= 0 ? liste.splice(i, 1)[0] : null; };
  if (figurEl) raus((x) => x === figurEl);
  const frage = raus((x) => x.classList.contains('tm-frage'));   // „Training jetzt beenden?“ liegt als Schicht obendrauf, nicht unten im Blatt (02.12.2026)
  const band = raus((x) => x.classList.contains('pt-band'));   // zu zweit: wer ist dran, ganz oben im Blatt
  const uhr = raus((x) => x.classList.contains('tm-ring') || x.classList.contains('tm-satzuhr'));
  const aktion = raus((x) => x.classList.contains('tm-aktion'));
  const knopf = aktion ? aktion.querySelector('.tm-speichern, .tm-start, .pt-haupt') : raus((x) => x.classList.contains('tm-gross') || x.classList.contains('pt-haupt'));   // tm-start: „Übung starten“ (Feinschliff 11.12.2026)
  if (aktion && knopf) knopf.remove();
  let halt = uhr && uhr.querySelector('.tm-uhr-halt'); if (halt) halt.remove();   // 26.12.2026: „Pause“ steht in der Zeile darunter, das Blatt wird niedriger
  const wz = liste.find((x) => x.classList.contains('tm-wz'));
  if (halt && wz && LAUF.phase === 'pause' && !LAUF.angehalten) {   // in der Satzpause braucht man das Anhalten selten: unter „Mehr“. Steht die Uhr, bleibt „Fortsetzen“ vorne
    halt = null; wz.prepend(wzKnopf('anhalten', 'Anhalten', 'Alle Uhren anhalten. Nichts geht von selbst weiter, die Zeit zählt nicht.', () => { blattSetzen('teil'); satzUhrHalten(true); }));
    wz.style.setProperty('--wz-n', wz.children.length > 4 ? 3 : wz.children.length);
  }
  const reihe = h('div', { class: 'tm-reihe' + (uhr ? '' : ' ohne-uhr') }, uhr, knopf), saetze = LAUF.phase === 'rueck' ? raus((x) => x.classList.contains('tm-saetze-karte')) : null, offen = raus((x) => x.classList.contains('tm-offen'));
  return { kern: h('div', { class: 'tm-kern' }, band, reihe, kernZeile(halt), saetze, offen, aktion), mehr: liste, frage };
}
// Die eine Zeile unter Uhr und Knopf: was gerade ist, daneben „Pause“ und „Mehr“ (26.12.2026). Nach einem Satz führt der Text direkt zum Ändern dieses Satzes
function kernZeile(halt) {
  const u = aktUe(); if (!u || !LAUF) return null;
  const pause = LAUF.phase === 'pause', letzter = LAUF.phase === 'letzter', rueck = LAUF.phase === 'rueck', n = LAUF.uebungen[zwischenUe()], s = u.log[u.log.length - 1];
  const wert = s ? satzKurz(s, u) : '';
  let haken = true, text, unter;
  if (letzter) { text = !ueFertig(u) ? 'Übung beendet' : naechsteOffen(-1) >= 0 ? 'Übung geschafft' : 'Letzter Satz geschafft'; unter = wert === 'eintragen' ? 'Ohne Werte' : wert; }
  else if (rueck) { text = 'Übung geschafft'; unter = u.log.length + ' von ' + u.saetze + (u.saetze === 1 ? ' Satz' : ' Sätzen'); }
  else if (n) { text = 'Übung geschafft'; unter = LAUF.spruch || 'Gleich ' + n.name; }   // der Motivationssatz steht vorne, die Dosis der nächsten Übung oben bei ihrem Namen
  else if (pause) { text = wert === 'eintragen' ? 'Satz ' + u.log.length + ' geschafft' : wert; unter = 'Satz ' + u.log.length + ' von ' + u.saetze; }
  else if (ruhtUe(u)) { haken = false; text = 'Heute auslassen'; unter = u.log.length + ' von ' + u.saetze + ' Sätzen'; }
  else { haken = false; text = 'Satz ' + (LAUF.satz + 1) + ' von ' + u.saetze; unter = (seiteNr(u) ? 'Seite ' + seiteNr(u) + ' von 2 · ' : '') + (u.sek ? 'Halten ' : 'Ziel ') + u.dosis; }
  const inhalt = [haken ? h('span', { class: 'tm-kern-haken', html: HAKEN }) : null, h('span', { class: 'tm-kern-text' }, h('b', { text }), h('small', { id: rueck ? 'tm-ruht' : null, 'data-sonst': rueck ? unter : null, text: unter }))];
  const aendern = s && ((pause && !n) || letzter), voll = TM.blatt === 'voll';
  if (aendern) inhalt[1].append(h('small', { class: 'tm-kern-aendern', text: 'Ändern' }));
  return h('div', { class: 'tm-kern-zeile' }, aendern ? h('button', { class: 'tm-kern-stand', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': text + '. ' + unter + '. Satz ändern', onclick: () => satzAendern(LAUF.ue, u.log.length - 1) }, inhalt) : h('div', { class: 'tm-kern-stand' }, inhalt),
    halt, h('button', { class: 'knopf klein tm-mehr-knopf', type: 'button', 'aria-expanded': String(voll), onclick: () => blattSetzen(TM.blatt === 'voll' ? 'teil' : 'voll') }, ikon('mehr'), h('span', { class: 'tm-mehr-wort', text: voll ? 'Weniger' : 'Mehr' })));
}
const BLATT_TEXT = { mini: 'Timer größer', teil: 'Alles anzeigen', voll: 'Timer kleiner, Übung zeigen' };
// Blatt auf groß, mittel oder klein (voll, teil, mini). true/false wie früher = voll/teil
// Roter Knopf „Beenden“ (02.12.2026): erst die kurze Frage, dann laufBeenden('abgebrochen'); die fertigen Sätze bleiben gespeichert
function tmBeendenFragen() {
  if (!LAUF || LAUF.phase === 'fertig') return;
  TM.frage = true; timerZeigen();
  const x = TM.el && TM.el.querySelector('.tm-frage');
  if (x && !x.closest('.tm-frage-schicht')) { const sc = TM.gym && x.closest('.raum-inhalt'); if (sc) sc.scrollTop += x.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8; else x.scrollIntoView({ block: 'center' }); }
}
function blattSetzen(z) {
  if (z === true) z = 'voll'; else if (z === false || !BLATT_TEXT[z]) z = 'teil';
  TM.blatt = z;
  if (!TM.el) return;
  TM.el.classList.toggle('voll', z === 'voll'); TM.el.classList.toggle('mini', z === 'mini');
  const g = TM.el.querySelector('.tm-griff');
  if (g) { g.setAttribute('aria-expanded', String(z === 'voll')); g.setAttribute('aria-label', BLATT_TEXT[z]); }
  const mk = TM.el.querySelector('.tm-mehr-knopf'); if (mk) { mk.setAttribute('aria-expanded', String(z === 'voll')); mk.querySelector('.tm-mehr-wort').textContent = z === 'voll' ? 'Weniger' : 'Mehr'; }
  blattLegen('weich');
  if (TM.buehne) TM.buehne.ruhe(z === 'voll');
}
// Wo das Blatt in jedem Zustand steht (Verschiebung nach unten in px). Das Blatt ist so hoch wie der Bildschirm unter der iPhone-Leiste.
function blattMasse() {
  const un = TM.el && TM.el.querySelector('.tm-unten'); if (!un) return null;
  const H = un.offsetHeight, sicher = (un.querySelector('.tm-sicher') || {}).offsetHeight || 0;
  const kante = (x) => (x ? x.offsetTop + x.offsetHeight : 0);
  const teil = Math.max(120, Math.min(H * (LAUF && LAUF.phase === 'rueck' ? 0.74 : 0.62), kante(un.querySelector('.tm-kern')) + sicher + 6));
  const mini = Math.max(90, Math.min(teil, kante(un.querySelector('.tm-reihe')) + sicher + 16));
  return { H, y: { voll: 0, teil: Math.round(H - teil), mini: Math.round(H - mini) } };
}
// Blatt an seinen Platz: weich gleitend vom letzten Platz aus oder sofort. Die Figur bekommt die freie Höhe (wird sie größer sofort, kleiner erst am Ende)
function blattLegen(art) {
  const un = TM.el && TM.el.querySelector('.tm-unten'), m = blattMasse(); if (!un || !m) return;
  const ziel = m.y[TM.blatt] != null ? m.y[TM.blatt] : m.y.teil, alt = TM.blattY, fig = TM.el.querySelector('.tm-figur');
  const figur = (y) => { if (fig && y > 0) fig.style.height = Math.round(un.offsetTop + y + 22) + 'px'; };
  clearTimeout(TM.figurWarte);
  un.classList.remove('gleitet');
  const weich = art === 'weich' && alt != null && Math.abs(alt - ziel) > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (weich) {
    un.style.transform = 'translate3d(0,' + alt + 'px,0)'; void un.offsetHeight;
    un.classList.add('gleitet'); un.style.transform = 'translate3d(0,' + ziel + 'px,0)';
    if (ziel >= alt) figur(ziel); else { figur(alt); TM.figurWarte = setTimeout(() => figur(ziel), 380); }
  } else { un.style.transform = 'translate3d(0,' + ziel + 'px,0)'; figur(ziel); }
  TM.blattY = ziel;
}
// Bildschirm ändert die Höhe (Adressleiste in Safari, Drehen): Blatt sofort neu legen, sonst stünde es außerhalb
window.addEventListener('resize', () => { if (TM.el && TM.el.classList.contains('tm-geteilt') && !TM.el.querySelector('.tm-unten.zieht')) blattLegen('sofort'); });
// Ziehen überall auf dem Blatt (Devin: „musst ganz oben runterziehen, das ist ein bisschen scheiße“): ab 8 px folgt das Blatt dem Finger,
// beim Loslassen zählt der Schwung. Im großen Blatt scrollt der untere Teil wie gewohnt, gezogen wird dort oben (Leiste, Uhr, Knopf).
function blattZiehen(un) {
  let s = null;
  un.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || (TM.blatt === 'voll' && e.target.closest('.tm-mehr'))) return;
    s = { id: e.pointerId, y0: e.clientY, b: TM.blattY || 0, ny: TM.blattY || 0, zieht: false, spur: [[e.timeStamp, e.clientY]] };
    // Bewegung am ganzen Fenster abhören: ein schneller Zug verlässt das Blatt, bevor es den Finger festhält (Maus); am Handy hält der Finger von selbst fest
    window.addEventListener('pointermove', bewege); window.addEventListener('pointerup', los); window.addEventListener('pointercancel', los);
  });
  function bewege(e) {
    if (!s || e.pointerId !== s.id) return;
    const dy = e.clientY - s.y0;
    if (!s.zieht) {
      if (Math.abs(dy) < 8) return;
      const m = blattMasse(); if (!m) { s = null; return; }
      s.zieht = true; s.max = m.y.mini;
      clearTimeout(TM.figurWarte); un.classList.remove('gleitet'); un.classList.add('zieht'); TM.el.classList.remove('voll');
      try { un.setPointerCapture(e.pointerId); } catch (x) { /* egal */ }
      if (TM.buehne) TM.buehne.ruhe(false);
    }
    let ny = s.b + dy;
    if (ny < 0) ny /= 3; else if (ny > s.max) ny = s.max + (ny - s.max) / 3;   // über den Rand hinaus: zäh
    s.ny = ny; s.spur.push([e.timeStamp, e.clientY]); if (s.spur.length > 5) s.spur.shift();
    if (!s.raf) { const z = s; z.raf = requestAnimationFrame(() => { z.raf = 0; un.style.transform = 'translate3d(0,' + z.ny + 'px,0)'; }); }
  }
  function los(e) {
    if (!s || e.pointerId !== s.id) return;
    window.removeEventListener('pointermove', bewege); window.removeEventListener('pointerup', los); window.removeEventListener('pointercancel', los);
    const z = s; s = null;
    if (z.raf) cancelAnimationFrame(z.raf);
    if (!z.zieht) return;
    un.classList.remove('zieht'); TM.ziehEnde = Date.now();
    const a = z.spur[0], b = z.spur[z.spur.length - 1], v = (b[1] - a[1]) / Math.max(16, b[0] - a[0]);   // px pro ms
    const m = blattMasse(); if (!m) return;
    const ziel = z.ny + Math.max(-1.6, Math.min(1.6, v)) * 160;
    TM.blattY = z.ny;
    blattSetzen(['voll', 'teil', 'mini'].reduce((best, k) => (Math.abs(m.y[k] - ziel) < Math.abs(m.y[best] - ziel) ? k : best), 'teil'));
  }
  un.addEventListener('click', (e) => { if (TM.ziehEnde && Date.now() - TM.ziehEnde < 350) { e.stopPropagation(); e.preventDefault(); } }, true);   // nach dem Ziehen kein Tipp
}
// Leiste oben: antippen = klein → mittel → groß → mittel; mit der Tastatur Enter/Leertaste
function blattGriff() {
  const z = TM.blatt || 'teil';
  return h('button', { class: 'tm-griff', type: 'button', 'aria-expanded': String(z === 'voll'), 'aria-label': BLATT_TEXT[z] || BLATT_TEXT.teil,
    onclick: () => blattSetzen(TM.blatt === 'teil' ? 'voll' : 'teil') }, h('span', { 'aria-hidden': 'true' }));
}
function timerLaeuft() {
  const zz = LAUF.zuZweit, partnerHaupt = () => (PARTNER ? PARTNER.haupt() : h('div', { class: 'pt-haupt' }));   // zu zweit: der Hauptknopf kommt vom Partner-Teil (Satz starten, Ich bin bereit)
  const u = aktUe(), pause = LAUF.phase === 'pause', letzter = LAUF.phase === 'letzter';
  const gesamt = LAUF.uebungen.reduce((s, x) => s + x.saetze, 0);
  const erledigt = LAUF.uebungen.reduce((s, x) => s + x.log.length, 0);
  const fort = []; for (let i = 0; i < gesamt; i++) fort.push(h('i', { class: i < erledigt ? 'an' : (i === erledigt && !pause && !letzter ? 'jetzt' : null) }));
  const teile = [
    h('div', { class: 'tm-kopf' }, h('div', { class: 'marke', text: 'Training ' + LAUF.tagNr + ' · ' + LAUF.tagName }), h('div', { class: 'tm-gesamt' }, h('span', { id: 'tm-gesamt', text: mmss(laufMs() / 1000) })),
      TM.gym ? null : BasicPlan.laeuft(LAUF) ? h('button', { class: 'knopf text klein tm-klein', type: 'button', 'aria-label': HEIM_SAGT, onclick: trainingHeim, text: 'Startseite' })
      : h('button', { class: 'knopf text klein tm-klein', type: 'button', 'aria-label': 'Training minimieren. Es läuft weiter, Fortsetzen steht auf der Startseite.', onclick: trainingAusblenden, text: 'Minimieren' }),
      TM.gym || figurImTraining() ? null : Support.text(),
      TM.gym ? null : h('button', { class: 'knopf stopp klein tm-stopp', type: 'button', 'aria-label': 'Training beenden', onclick: tmBeendenFragen, text: 'Beenden' }),
      !TM.gym && !figurImTraining() ? coachKnopf() : null),   // Coach DK fragen: ohne 3D-Figur hier oben (mit Figur unter dem Namen auf der Figur, im Gym neben „Übung ansehen“)
    h('div', { class: 'tm-fort', 'aria-label': erledigt + ' von ' + gesamt + ' Sätzen' }, fort)
  ];
  if (TM.gym) teile.push(schrittLeiste());
  else teile.push(werkzeugLeiste());
  if (zz) teile.push(PARTNER ? PARTNER.band() : h('section', { class: 'pt-band' }, h('p', { text: 'Verbinde mit deinem Partner …' })));
  const feier = pause && LAUF.uebungFertig, gymFeier = !!TM.gym && feier;
  const rueck = LAUF.phase === 'rueck', folge = zwischenUe(), neueUebung = folge >= 0;
  if (neueUebung) teile.push(alsNaechstes(folge), tauschHinweis(folge));
  else if (!pause && !letzter && !rueck) teile.push(tauschHinweis(LAUF.ue));
  if (feier) {
    const b = besterSatz(u), haken = h('div', { class: 'tm-haken', html: HAKEN });
    teile.push(h('div', { class: 'tm-feier' }, haken,
      h('small', { text: 'Übung geschafft' }),
      h('p', { class: 'tm-spruch', text: LAUF.spruch || '' }),
      h('span', { class: 'tm-von', text: 'Devin' }),
      LAUF.bonus && LAUF.bonus.plus > 0 ? h('p', { class: 'tm-plus', text: '+' + LAUF.bonus.plus + ' Punkte' }) : null,
      uebungZaehlt(u) ? null : h('p', { class: 'klein tm-mini', text: 'Unter ' + Spiel.PUNKTE.mindestSekunden + ' Sekunden: Diese Übung zählt nicht für deine Punkte.' }),
      h('p', { class: 'tm-mini', text: u.name + ' · ' + u.log.length + ' Sätze' + (b ? ' · bester Satz ' + (b.kg != null ? String(b.kg).replace('.', ',') + ' kg' : '') + (b.w != null ? (b.kg != null ? ' × ' : '') + b.w + (u.sek ? ' s' : ' Wdh') : '') : '') })));
    if (TM.gym) teile.push(notizKnopf(LAUF.ue));   // Notiz für Devin (11.12.2026): nach dem letzten Satz der Übung; außerhalb des Gyms seit 26.12.2026 unter „Mehr“ (werkzeugLeiste)
  } else {
    teile.push(h('div', { class: 'tm-titel' }, h('p', { class: 'leise klein', text: 'Übung ' + (LAUF.ue + 1) + ' von ' + LAUF.uebungen.length }),
      h('h1', { class: 'tm-name', text: u.name }), satzPunkte(u, pause || letzter || rueck ? -1 : LAUF.satz)));
    // Geführter Einstieg (30.11.2026): die 3D-Erklärung der aktuellen Übung, „Zurück zum Satz“ führt an dieselbe Stelle. Seit Stufe 2e auch an der Station im Gym: Das Blatt liegt über dem Gym, das so lange nicht rechnet (raum.js)
    const ansehen = (UEBUNGEN[u.id] || {}).a ? h('button', { class: 'knopf klein tm-ansehen', type: 'button', 'aria-haspopup': 'dialog', onclick: uebungAnsehen, text: 'Übung ansehen' }) : null;
    if (TM.gym) teile.push(h('div', { class: 'cf-reihe' }, ansehen, coachKnopf()));   // Coach DK fragen an der Gym-Station: neben „Übung ansehen“, denn den Kopf blendet der Raum aus (buehne.css)
    else if (ansehen) teile.push(ansehen);
    teile.push(h('div', { class: 'tm-werte' },
      h('div', null, h('small', { text: 'Satz' }), h('b', { text: Math.min(LAUF.satz + 1, u.saetze) + ' / ' + u.saetze })),
      h('div', null, h('small', { text: u.sek ? 'Halten' : 'Ziel' }), h('b', { text: u.dosis })),
      u.rir ? h('button', { type: 'button', class: 'tm-wert-knopf', 'aria-expanded': String(!!TM.rir), 'aria-controls': 'tm-rir', onclick: () => { TM.rir = !TM.rir; TM.el && TM.el.classList.add('still'); timerZeigen(); } },
        h('small', null, 'Reserve ', h('span', { class: 'rir-i', 'aria-hidden': 'true', text: '?' })), h('b', { text: u.rir + ' Wdh' }))
        : h('div', null, h('small', { text: 'Pause' }), h('b', { text: mmss(u.pauseMax) }))));
    if (u.rir && TM.rir) teile.push(h('p', { class: 'rir-satz klein', id: 'tm-rir', text: RIR_SATZ }));   // RIR beim Antippen in einem Satz (24.11.2026)
  }
  // Alle fertigen Sätze dieser Übung, antippen zum Ändern (26.12.2026; vorher nur der letzte Satz in der Pause). Im Gym bleibt „korrigieren“ auf der Karte
  const saetzeKarte = TM.gym || !u.log.length ? null : h('div', { class: 'tm-karte tm-saetze-karte' }, h('small', { class: 'tm-label', text: (neueUebung ? u.name : 'Deine Sätze') + ' · antippen zum Ändern' }), satzChips(LAUF.ue));
  if (rueck) {   // fertige Übung nochmal angesehen: Sätze ändern, dann weiter mit der nächsten offenen
    const offen = folgeUe() >= 0 ? folgeUe() : naechsteOffen(-1), z = LAUF.uebungen[offen];
    teile.push(saetzeKarte,
      h('button', { class: 'knopf haupt tm-gross', type: 'button', onclick: () => geheZu(z ? offen : LAUF.uebungen.length - 1) }, z ? 'Weiter: ' + z.name : 'Zum Abschluss'));
  } else if (pause || letzter) {
    const s = u.log[u.log.length - 1];
    const kg = h('input', { class: 'eingabe', id: 'tm-kg', inputmode: 'decimal', autocomplete: 'off', placeholder: '–', value: s.kg == null ? '' : String(s.kg).replace('.', ','), oninput: (e) => eintragen('kg', e.target.value) });
    const wdh = h('input', { class: 'eingabe', id: 'tm-wdh', inputmode: 'numeric', autocomplete: 'off', placeholder: '–', value: s.wdh, oninput: (e) => eintragen('wdh', e.target.value) });   // Namen und Hilfe: eingabeFelder
    // Kunden-Test 22.11.2026: Das Eintragen lag unter dem großen Pause-Ring, auf dem Handy erst nach Scrollen sichtbar, und niemand wusste,
    // dass es sich von selbst speichert. Jetzt steht es direkt unter den Werten, mit dem Satz dazu.
    // Redesign 24.11.2026: zuerst die Bestätigung mit Häkchen („Satz 2 gespeichert“), darunter die Werte zum Korrigieren
    const g = LAUF.gespeichert && LAUF.gespeichert.ue === LAUF.ue ? LAUF.gespeichert : { nr: u.log.length, name: u.name };
    const werteText = [s.kg !== '' && s.kg != null ? String(s.kg).replace('.', ',') + ' kg' : '', s.wdh !== '' && s.wdh != null ? s.wdh + (u.sek ? ' s' : ' Wdh') : ''].filter(Boolean).join(' × ');
    const bestaetigung = h('div', { class: 'tm-gespeichert', role: 'status' }, h('span', { class: 'tm-gespeichert-haken', html: HAKEN }),
      h('span', null, h('b', { text: 'Satz ' + g.nr + ' gespeichert' }), h('small', { text: (werteText ? werteText + ' · ' : '') + 'auf diesem Handy' })));
    // Körpergewicht ohne Feld (13.12.2026): auch beim Korrigieren erst „+ Zusatzgewicht“, außer der Satz hat schon eins (TM.zgKorr: Knopf getippt für diesen Satz)
    const zgKorr = koerperGew(u) && !zgDa(s.kg) && TM.zgKorr !== LAUF.ue + ':' + u.log.length
      ? { art: 'knopf', oeffnen: () => { if (!LAUF) return; TM.zgKorr = LAUF.ue + ':' + u.log.length; stillNeu('#tm-kg'); } } : null;
    const eintrag = !TM.gym ? saetzeKarte : h('div', { class: 'tm-karte' }, bestaetigung, h('small', { class: 'tm-label', text: 'Satz ' + u.log.length + (feier || letzter ? ' · ' + u.name : '') + ' korrigieren' }),
      eingabeFelder(u, kg, wdh, 'tm', undefined, zgKorr),
      h('p', { class: 'leise klein tm-speichert', id: 'tm-korrektur', role: 'status', text: 'Änderungen speichern sich von selbst.' }));
    if (pause && !gymFeier) teile.push(eintrag, h('div', { class: 'tm-satzuhr tm-pausenuhr' + (LAUF.angehalten ? ' angehalten' : '') },   // Pause-Knopf auch in der Pause, bei der Uhr (Auftrag 17)
      ring('tm-ring', [h('small', { text: LAUF.angehalten ? 'Angehalten' : 'Pause' }), h('div', { class: 'tm-zeit', id: 'tm-uhr', text: mmss(LAUF.pauseZiel) })], 'pause'), satzUhrKnopf()));
    else if (!pause) teile.push(h('div', { class: 'tm-feier' }, h('div', { class: 'tm-haken', html: HAKEN }), h('small', { text: ueFertig(u) ? 'Letzter Satz geschafft' : 'Übung beendet' }), h('p', { class: 'tm-mini', text: 'Stimmen die Werte? Dann bist du durch.' })), eintrag, zz ? null : offenHinweis());
    else teile.push(eintrag);
    if (gymFeier) teile.push(h('button', { class: 'knopf haupt tm-gross', type: 'button', onclick: gymStationFertig, text: 'Station geschafft' }));
    else if (pause) {
      const nu = LAUF.satz < u.saetze - 1 ? { u, s: LAUF.satz + 2 } : { u: LAUF.uebungen[LAUF.ue + 1] || u, s: 1 };
      teile.push(zz || !TM.gym ? null : h('div', { class: 'tm-zwei tm-pm' },
          h('button', { class: 'knopf', type: 'button', onclick: () => { LAUF.pauseZiel = Math.max(0, LAUF.pauseZiel - 30); laufSichern(); timerTick(); }, text: '− 30 s' }),
          h('button', { class: 'knopf', type: 'button', onclick: () => { LAUF.pauseZiel += 30; laufSichern(); timerTick(); }, text: '+ 30 s' })),
        neueUebung || !TM.gym && LAUF.satz >= u.saetze - 1 && !zz ? null : h('div', { class: 'tm-karte tm-naechste' + (nu.s === 1 ? ' neu' : '') },   // neue Übung: steht seit 30.11.2026 groß ganz oben (alsNaechstes)
          h('small', { class: 'tm-label', text: nu.s === 1 ? 'Als Nächstes' : 'Gleich' }),
          h('b', { text: nu.u.name }),
          h('span', { class: 'leise klein', text: nu.s === 1 ? nu.u.saetze + ' Sätze · ' + nu.u.dosis : 'Satz ' + nu.s + ' von ' + nu.u.saetze + ' · ' + nu.u.dosis })),
        h('p', { class: 'tm-tipp tm-mitte', text: 'Pause laut Plan ' + mmss(u.pauseMin) + (u.pauseMin !== u.pauseMax ? ' bis ' + mmss(u.pauseMax) : '') + (zz ? '. Es geht erst weiter, wenn du tippst.' : '. Danach geht es von selbst weiter.') }),
        zz ? partnerHaupt() : h('button', { class: 'knopf haupt tm-gross', type: 'button', onclick: naechsterSatz, text: 'Bereit · weiter' }));
    } else if (zz) teile.push(partnerHaupt());   // der Partner macht noch seinen letzten Satz, danach schließt das Training von selbst ab
    else teile.push(KN.schieber({ klasse: 'tm-gross', name: 'Training abschließen', text: 'Zum Abschließen schieben', nochmal: 'Nochmal tippen zum Abschließen', fertigText: 'Training abgeschlossen',   // Schieben (08.12.2026, knoepfe.js): rastet rechts ein und schließt genau einmal ab; Tippen oder Enter: zwei Schritte
      fertig: () => { if (gesperrt() || !LAUF || LAUF.phase === 'fertig') return false; const text = spielEinheit(S.plan); laufBeenden('fertig'); spielToast(text); } }));
  } else if (ruhtUe(u)) {   // verletzte Stelle: diese Übung heute auslassen
    const w = folgeUe() >= 0 ? folgeUe() : naechsteOffen(-1), z = LAUF.uebungen[w];
    if (!TM.gym && (UEBUNGEN[u.id] || {}).a) teile.push(trainingsBuehne(u));
    teile.push(h('div', { class: 'tm-offen tm-ruht', role: 'note' }, h('span', null, h('b', { text: 'Diese Übung ist pausiert' }), h('small', { text: 'Sie belastet deine verletzte Stelle. Lass sie heute aus.' }))), saetzeKarte,
      h('button', { class: 'knopf haupt tm-gross', type: 'button', onclick: () => (z ? geheZu(w) : tmBeendenFragen()) }, z ? 'Weiter: ' + z.name : 'Training beenden'));
  } else {
    // Satz läuft: die Figur zeigt die Übung, darunter die Satz-Uhr; ohne Figur (eigene Übung) der Ring wie in der Trainer-Seite
    // Feinschliff (11.12.2026): „Uhr anhalten“ sitzt bei der Satz-Uhr (auch im Gym); ohne Figur unter dem Ring. Vor „Übung starten“ steht die Uhr auf 0:00 und hat keinen Knopf.
    const satzUhr = () => h('div', { class: 'tm-satzuhr' + (LAUF.angehalten ? ' angehalten' : '') + (LAUF.wartet ? ' wartet' : '') }, h('small', { text: satzUhrText() }), h('b', { class: 'zahl', id: 'tm-uhr', text: '0:00' }), satzUhrKnopf());
    if (TM.gym) teile.push(satzUhr());
    else if ((UEBUNGEN[u.id] || {}).a) teile.push(trainingsBuehne(u), satzUhr());
    else teile.push(ring('tm-ring', [h('small', { text: LAUF.wartet || LAUF.angehalten ? satzUhrText() : 'Satz ' + (LAUF.satz + 1) }), h('div', { class: 'tm-zeit', id: 'tm-uhr', text: '0:00' })], 'satz'), satzUhrKnopf());
    const vor = letztesMal(u, LAUF.satz), info = [];
    if (vor) info.push(h('p', { class: 'tm-tipp tm-letzt' }, ikon('uhr'), h('b', { text: 'Letztes Mal ' }), (vor[0] != null ? String(vor[0]).replace('.', ',') + ' kg' : '–') + ' × ' + (vor[1] != null ? vor[1] + (u.sek ? ' s' : '') : '–')));
    // Kunden-Test 23.11.2026: „Was heißt Reserve?“ und „Welches Gewicht soll ich nehmen?“ Seit 09.12.2026 als Auswahl (tippAuswahl): Erstes Mal, Technik, Merksatz, Atmung, Reserve
    info.push(tippAuswahl(u));
    // Gesundheit bleibt offen zu sehen, nie hinter einem Knopf
    (u.angepasst || []).forEach((x) => info.push(h('p', { class: 'tm-tipp tm-warn' }, h('b', { text: 'Angepasst wegen ' + x.name + ' ' }), x.grund)));
    if (u.vorsicht) info.push(h('p', { class: 'tm-tipp tm-warn' }, h('b', { text: 'Vorsicht ' }), u.vorsicht));
    // Satz speichern (24.11.2026): Gewicht und Wiederholungen direkt über dem Knopf, beides mit dem Daumen erreichbar, auch bei offener Tastatur (klebt unten)
    // Feinschliff (11.12.2026, Nachtrag): Körpergewicht nie aus früheren Trainings vorbelegen („Letztes Mal 80 kg“ war oft das eigene Gewicht). Nur der Satz davor in diesem Training zählt.
    // Steigerungs-Vorschlag (11.12.2026): Satz 1 steht auf dem Vorschlag (u.sv.kg), sonst wie bisher auf dem letzten Gewicht
    const ew = LAUF.entwurf || {}, vorKg = u.log.length ? u.log[u.log.length - 1].kg : u.sv && typeof u.sv.kg === 'number' && !koerperGew(u) ? String(u.sv.kg) : (!koerperGew(u) && vor && vor[0] != null ? String(vor[0]) : '');
    const kgFeld = h('input', { class: 'eingabe zahl', id: 'tm-kg', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'next', placeholder: '–', value: String(ew.kg != null ? ew.kg : (vorKg || '')).replace('.', ','),
      oninput: (e) => entwurfSetzen('kg', e.target.value), onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); const w = document.getElementById('tm-wdh'); if (w) w.focus(); } } });
    if (ew.kg == null && vorKg) entwurfSetzen('kg', vorKg);   // Körpergewicht: nur vorbelegt, wenn es in diesem Training schon ein Zusatzgewicht gab (vorKg leer = Feld leer)
    // Körpergewicht ohne Feld (13.12.2026): vor „Übung starten“ nur „Körpergewicht“, danach „+ Zusatzgewicht“. Das Feld ist offen, sobald ein Zusatzgewicht da ist
    // (getippt, oder aus einem Satz davor in diesem Training wie Satz 1 → Satz 2) oder der Knopf getippt ist (entwurf.zg, gilt bis „Satz speichern“, bleibt beim Neuladen)
    const zgSatz = !koerperGew(u) ? null : LAUF.wartet ? { art: 'ruhig' } : zgDa(ew.kg != null ? ew.kg : vorKg) || ew.zg === 1 || u.log.some((x) => zgDa(x.kg)) ? null
      : { art: 'knopf', oeffnen: () => { if (!LAUF || LAUF.phase !== 'satz') return; LAUF.entwurf = Object.assign({}, LAUF.entwurf, { zg: 1 }); laufSichern(); stillNeu('#tm-kg'); } };
    const wdhFeld = h('input', { class: 'eingabe zahl', id: 'tm-wdh', inputmode: 'numeric', autocomplete: 'off', enterkeyhint: 'done', placeholder: u.dosis.replace(/ Wdh$/, ''), value: ew.wdh || '',
      oninput: (e) => entwurfSetzen('wdh', e.target.value), onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); satzFertig(); } } });   // vor „Übung starten“ tut Enter nichts (satzFertig)
    // Feinschliff (11.12.2026): Vor dem Start ist der Hauptknopf „▶ Übung starten“ (eigene Klasse tm-start, kein Speichern-Knopf)
    const speichernKnopf = zz && (LAUF.wartet || LAUF.angehalten) ? partnerHaupt() : LAUF.wartet ? h('button', { class: 'knopf haupt tm-gross tm-start', type: 'button', onclick: uebungStarten }, ikon('start'), h('span', { text: LAUF.satz ? 'Satz ' + (LAUF.satz + 1) + ' starten' : 'Übung starten' }))
      : seiteNr(u) === 1 ? h('button', { class: 'knopf haupt tm-gross tm-speichern', type: 'button', onclick: seiteFertig, text: 'Andere Seite' })
      : h('button', { class: 'knopf haupt tm-gross tm-speichern', type: 'button', onclick: satzFertig, text: TM.fehler ? 'Nochmal speichern' : 'Satz ' + (LAUF.satz + 1) + ' speichern' });
    teile.push(h('div', { class: 'tm-aktion' },
      eingabeFelder(u, kgFeld, wdhFeld, 'tm', undefined, zgSatz),
      vorschlagZeile(u),   // Steigerungs-Vorschlag (11.12.2026): Grund und „Wie letztes Mal“
      TM.fehler ? h('p', { class: 'tm-fehler', role: 'alert', text: TM.fehler }) : h('p', { class: 'leise klein tm-speichert', text: LAUF.wartet ? (zz ? 'Dein Gewicht sieht nur du. Eintragen kannst du schon.' : 'Die Satz-Uhr läuft erst ab „Übung starten“. Eintragen kannst du schon.') : 'Was du nicht weißt, lässt du leer.' }),
      speichernKnopf));
    const w = laufWahl(LAUF.ue);
    if (saetzeKarte) teile.push(saetzeKarte);
    if (TM.gym && w.wahl.length && !TM.tausch) teile.push(h('button', { class: 'knopf tm-tausch-knopf', type: 'button', onclick: () => { TM.tausch = true; timerZeigen(); const x = TM.el && TM.el.querySelector('.tm-tausch'), sc = x && TM.gym && x.closest('.raum-inhalt'); if (sc) sc.scrollTop += x.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8; else if (x) x.scrollIntoView({ block: 'center' }); }, text: 'Gerät besetzt? Übung tauschen' }));
    if (w.wahl.length && TM.tausch) teile.push(h('div', { class: 'tm-karte' }, tauschAuswahl(LAUF.ue, w, () => { TM.tausch = false; timerZeigen(); })));
    // Stufe 2f: An der Station im Gym folgt die Station dem Tausch (Schild, Dosis, Gerät, Figur), auch nach „Rückgängig“. Ist es dieselbe Übung, tut das Gym nichts.
    if (TM.gym && GYM && GYM.raum && GYM.raum.stationTauschen) GYM.raum.stationTauschen(LAUF.ue, { id: u.id, name: u.name, dosis: u.saetze + ' × ' + u.dosis, d: UEBUNGEN[u.id] || { n: u.name, m: [] } });
    if (info.filter(Boolean).length) teile.push(h('div', { class: 'tm-karte tm-info' }, info));
  }
  if (zz && LAUF.phase !== 'letzter') teile.push(h('button', { class: 'knopf', type: 'button', onclick: (e) => { const b = e.currentTarget; if (!b.dataset.sicher) { b.dataset.sicher = '1'; b.textContent = 'Wirklich auslassen? Nochmal tippen'; return; } if (PARTNER) PARTNER.auslassen(); }, text: 'Übung auslassen' }));   // lässt sich nicht zurücknehmen, darum zweimal tippen
  if (TM.frage && zz) teile.push(h('div', { class: 'tm-frage pt-frage' }, h('p', { text: 'Was möchtest du? Deine fertigen Sätze bleiben gespeichert.' }),
    h('div', { class: 'stapel' }, h('button', { class: 'knopf haupt', type: 'button', onclick: () => { TM.frage = false; timerZeigen(); }, text: 'Zusammen weitermachen' }),
      h('button', { class: 'knopf', type: 'button', onclick: () => partnerAllein('selbst'), text: 'Allein weiter' }),
      h('button', { class: 'knopf stopp', type: 'button', onclick: () => laufBeenden('abgebrochen'), text: 'Für beide beenden' }))));
  else if (TM.frage) teile.push(h('div', { class: 'tm-frage' }, h('p', { text: BasicPlan.laeuft(LAUF) ? BasicPlan.TEXTE.beenden : 'Training jetzt beenden? Die fertigen Sätze bleiben gespeichert.' }),
    h('div', { class: 'tm-zwei' }, h('button', { class: 'knopf', type: 'button', onclick: () => { TM.frage = false; timerZeigen(); }, text: 'Weitermachen' }),
      h('button', { class: 'knopf stopp', type: 'button', onclick: () => laufBeenden('abgebrochen'), text: 'Beenden' }))));
  else if (TM.gym) teile.push(h('button', { class: 'knopf stopp tm-ende', type: 'button', onclick: () => { TM.frage = true; timerZeigen(); const x = TM.el && TM.el.querySelector('.tm-frage'), sc = x && TM.gym && x.closest('.raum-inhalt'); if (sc) sc.scrollTop += x.getBoundingClientRect().top - sc.getBoundingClientRect().top - 8; else if (x) x.scrollIntoView({ block: 'center' }); }, text: 'Training vorzeitig beenden' }));
  if (TM.gym) teile.push(h('button', { class: 'knopf text klein tm-weh', type: 'button', onclick: () => Schutz.schmerzMelden(schutzOpt()), text: 'Etwas tut weh' }), Support.text());   // A-Lizenz (B37): Stelle pausieren auch an der Gym-Station, sonst unter „Mehr“
  return teile;
}
// Ausgelassene Übungen vor dem Abschluss (26.12.2026): hingehen oder trotzdem abschließen
function offenHinweis() {
  const i = naechsteOffen(-1), u = LAUF.uebungen[i]; if (!u) return null;
  const n = LAUF.uebungen.filter((x) => !ueFertig(x)).length;
  return h('div', { class: 'tm-offen' }, h('span', null, h('small', { text: n === 1 ? 'Noch offen' : 'Noch ' + n + ' Übungen offen' }), h('b', { text: u.name })),
    h('button', { class: 'knopf klein', type: 'button', onclick: () => geheZu(i), text: 'Jetzt machen' }));
}
function timerFertig() {
  if (BasicPlan.laeuft(LAUF)) return BasicPlan.schluss(LAUF.ergebnis);   // B10
  const r = LAUF.ergebnis, text = laufAlsText(r);
  if (!LAUF.endSpruch) { LAUF.endSpruch = r.st === 'abgebrochen' ? SPRUCH_KURZ : spruch(SPRUECHE_ENDE); laufSichern(); }
  const feld = h('textarea', { class: 'eingabe', readonly: true, 'aria-label': 'Text für Devin', style: 'min-height:110px;font-family:var(--f-zahl);font-size:12px', text });
  const knopf = h('button', { class: 'knopf tm-gross', type: 'button', onclick: () => kopieren(text, knopf, feld), text: 'Text für WhatsApp kopieren' });
  return [
    h('div', { class: 'tm-kopf' }, h('div', { class: 'marke', text: KONTAKT.marke }), h('div', { class: 'tm-gesamt', text: datumZeit(r.s) })),
    h('div', { class: 'tm-feier tm-schluss' }, h('div', { class: 'tm-haken gross', html: HAKEN }),
      h('h1', { class: 'tm-name', text: r.st === 'abgebrochen' ? 'Für heute Schluss' : 'Geschafft' }),
      h('p', { class: 'tm-spruch', text: LAUF.endSpruch }),
      h('span', { class: 'tm-von', text: 'Devin' })),
    ...(LAUF.neuePR || []).map((x) => h('div', { class: 'tm-pr' }, h('small', { text: 'Neue Bestleistung' }), h('b', { text: x.name + ' · ' + String(x.kg).replace('.', ',') + ' kg × ' + x.w }))),
    h('div', { class: 'tm-sum' }, h('div', null, h('small', { text: 'Dauer' }), h('b', { text: mmss(laufDauer(r)) }), Number.isFinite(r.ang) && r.ang >= 1 ? h('small', { class: 'leise', text: 'angehalten ' + mmss(r.ang) }) : null),
      h('div', null, h('small', { text: 'Sätze' }), h('b', { text: String(saetzeGesamt(r)) })),
      h('div', null, h('small', { text: 'Übungen' }), h('b', { text: String(r.u.length) }))),
    schmerzFrage(),
    r.u.length ? h('section', { class: 'block' }, h('h2', { text: 'Training ' + r.t + ' · ' + r.tn }), laufTabelle(r, notizAendern(r)), notizSchluss(r)) : null,   // 26.12.2026: ohne einen Satz keine leere Tabelle
    nachtragBlock(r),   // Feinschliff (11.12.2026): vergessene Übung nachtragen, bis gesendet
    r.p === 'beispiel' ? h('section', { class: 'block' }, h('h2', { text: 'Das waren Beispieldaten' }),   // Beispiel (24.11.2026): nichts im Verlauf, nichts an Devin
      h('p', { class: 'leise klein', text: 'Im Beispiel landet nichts in deinem Verlauf und nichts geht an Devin. Mit deinem eigenen Plan schickst du dein Training mit einem Tipp.' }),
      eigenerPlanKnopf('knopf haupt tm-gross')) :
    h('section', { class: 'block' }, h('h2', { text: 'An Devin schicken' }),
      h('p', { class: 'leise klein', text: (KONTAKT.eingang ? 'Ein Tipp auf „An Devin senden“, und Devin hat dein Training.' : 'Per E-Mail geht es mit einem Tipp, deine Mail-App ist schon ausgefüllt.') + (KONTAKT.eingang ? '' : ' Oder kopier den Text für WhatsApp.') + ' Devin sieht dann deine Zeiten, Gewichte und Wiederholungen.' }),
      laufSendeKnopf(r, 'knopf haupt tm-gross'), KONTAKT.eingang ? null : knopf, KONTAKT.eingang ? null : feld),
    r.p === 'beispiel' ? null : checkinKarte(S.plan),
    h('button', { class: 'knopf tm-gross', type: 'button', onclick: fertigTippen, text: 'Fertig' })
  ];
}
/* Schmerz nach dem Training (13.11.2026, Pläne bei Schmerzen Schritt 6): nur wenn der Plan Beschwerden hat (LAUF.bs). 11 große Knöpfe 0–10,
 * Frage, Beschriftung und Stufen aus der Wissensbasis (daten.js → SCHMERZ). Der Wert steht als sz im Training an Devin, die Trainer-Seite wertet ihn aus. */
const schmerzOk = (v) => !!SCHMERZ && Number.isInteger(v) && v >= SCHMERZ.min && v <= SCHMERZ.max;
function schmerzFrage() {
  const r = LAUF.ergebnis, sk = SCHMERZ;
  if (!sk || !(LAUF.bs || []).length) return null;
  const werte = []; for (let i = sk.min; i <= sk.max; i++) werte.push(i);
  const stufe = schmerzOk(r.sz) ? sk.stufen.find((x) => r.sz <= x.bis) : null;
  return h('section', { class: 'block schmerz' },
    h('h2', { id: 'schmerz-frage', text: sk.frage }),
    h('p', { class: 'leise klein', id: 'schmerz-hilfe', text: 'Tipp eine Zahl an: ' + sk.links + ', ' + sk.rechts + '. Devin sieht sie mit deinem Training.' }),
    h('div', { class: 'schmerz-skala', role: 'group', 'aria-labelledby': 'schmerz-frage', 'aria-describedby': 'schmerz-hilfe' }, werte.map((n) =>
      h('button', { type: 'button', class: 'schmerz-wert' + (r.sz === n ? ' an' : ''), 'aria-pressed': r.sz === n ? 'true' : 'false', 'aria-label': 'Schmerz ' + n + ' von ' + sk.max, onclick: () => schmerzSetzen(n), text: String(n) }))),
    h('div', { class: 'schmerz-ende', 'aria-hidden': 'true' }, h('span', { text: sk.links }), h('span', { text: sk.rechts })),
    stufe ? h('p', { class: 'schmerz-stufe', role: 'status', text: stufe.text + (stufe === sk.stufen[sk.stufen.length - 1] ? ' Im Notfall: 112 anrufen.' : '') }) : null);
}
function schmerzSetzen(n) {
  if (!LAUF || !LAUF.ergebnis || !schmerzOk(n)) return;
  const r = LAUF.ergebnis; r.sz = n;
  if (TM.el) TM.el.classList.add('still');   // gleiche Ansicht, nur ein Knopf neu: nicht alles neu einblenden (Gesamttest 13.11.2026)
  speicher.schreib(VERLAUF_KEY, verlaufListe().map((x) => (x.s === r.s ? Object.assign({}, x, { sz: n }) : x)));
  laufSichern(); timerZeigen();
  const b = TM.el && TM.el.querySelector('.schmerz-wert.an');
  if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* nichts */ }
}
function timerTick() {
  if (!LAUF || !TM.el) return;
  // Bildabgleich (Auftrag 17): Zeigt der Bildschirm länger als 1,5 s eine andere Stelle als das Training (ein Fehler beim Zeichnen), zeichnet er neu. So bleibt nie ein toter Bildschirm stehen.
  if (TM.stelle && TM.stelle !== LAUF.phase + ':' + LAUF.ue + ':' + LAUF.satz) {
    TM.abweicht = TM.abweicht || Date.now();
    if (Date.now() - TM.abweicht > 1500) { TM.abweicht = 0; try { timerZeigen(); } catch (e) { /* nächster Versuch in 1,5 s */ } return; }
  } else TM.abweicht = 0;
  if (LAUF.phase === 'fertig') return;
  const zz = LAUF.zuZweit, fremd = zz && PARTNER ? PARTNER.uhrText() : null;   // zu zweit: Band und Hauptknopf nachziehen, Countdown beim gemeinsamen Start
  if (zz && PARTNER) { PARTNER.malen(); const k = TM.el && TM.el.querySelector('.tm-speichern'); if (k) k.disabled = LAUF.phase === 'satz' && !LAUF.wartet && !!fremd; }   // „3, 2, 1“: Der Satz läuft noch nicht
  const jetzt = uhrJetzt(), g = document.getElementById('tm-gesamt'), u = document.getElementById('tm-uhr'), rg = document.getElementById('tm-ring');
  if (g) g.textContent = mmss(laufMs(jetzt) / 1000);
  if (LAUF.phase === 'satz') {
    const lauf = LAUF.wartet ? 0 : ((LAUF.angehalten || jetzt) - LAUF.seit) / 1000;   // Feinschliff (11.12.2026): vor „Übung starten“ 0:00, angehalten bleibt die Zeit stehen
    if (u) u.textContent = fremd || mmss(lauf);
    if (rg) rg.setAttribute('stroke-dashoffset', String(RING_U * (1 - (lauf % 60) / 60)));
  }
  // Auftrag 17c (14.12.2026, Devin: „Ja, mitzählen“): Solange eine Übung auf „Übung starten“ wartet, zählt die Zeit als „Verstehen“ dieser Übung (LAUF.verstUe, ms je Übung).
  // Nur mit offenem Trainings-Bildschirm (sonst kommt timerTick nicht hierher) und sichtbarer App: Geht die App in den Hintergrund oder das Handy aus, setzt visibilitychange den Zähler zurück.
  // Ein Schlag zählt höchstens 5 s (Laden der 3D-Figur blockiert bis ~2,5 s; eine längere Lücke = eingefroren, zählt nicht). Höchstens 15 min je Übung.
  // Angehaltene Zeit steht in uhrJetzt() still, zählt also nicht doppelt (vor „Übung starten“ gibt es ohnehin keine Pause). Im Gym wartet nichts.
  if (LAUF.phase === 'satz' && LAUF.wartet && !LAUF.gym && !aktUe().log.length && document.visibilityState === 'visible') {
    const d = TM.vsTick ? jetzt - TM.vsTick : 0, je = LAUF.verstUe = LAUF.verstUe || {};
    if (d > 0 && d <= 5000) je[LAUF.ue] = Math.min(15 * 60000, (je[LAUF.ue] || 0) + d);
    TM.vsTick = jetzt;
  } else TM.vsTick = 0;
  if (LAUF.phase === 'rueck') {   // die Pause läuft weiter, während man eine fertige Übung ansieht
    const x = document.getElementById('tm-ruht'), M = LAUF.merk || {}, o = Object.keys(M).map((k) => M[k]).filter((m) => m && m.phase === 'pause').sort((a, b) => b.seit - a.seit)[0], rest = o ? o.pauseZiel - (jetzt - o.seit) / 1000 : 0;
    if (x) x.textContent = rest > 0 ? 'Deine Pause läuft weiter: ' + mmss(Math.ceil(rest)) : x.dataset.sonst;
  }
  if (LAUF.phase === 'pause') {
    const rest = LAUF.pauseZiel - (jetzt - LAUF.seit) / 1000;   // angehalten: jetzt steht (uhrJetzt), also bleibt auch die Pause stehen
    if (u) u.textContent = fremd || mmss(Math.ceil(rest));
    if (rg) rg.setAttribute('stroke-dashoffset', String(RING_U * Math.min(1, Math.max(0, rest / Math.max(1, LAUF.pauseZiel)))));
    if (LAUF.angehalten) return;   // Auftrag 17: Bei gedrückter Pause geht nichts von selbst weiter (auch nicht nach „− 30 s“)
    if (!zz) if (rest <= 0 && !(TM.gym && LAUF.uebungFertig) && !TM.notiz) naechsterSatz();   // offene Notiz (11.12.2026): erst nach dem Schließen weiter
  }
}
setInterval(timerTick, 250);

/* ---------- Über mich und Rechtliches (06.11.2026): Text und Angaben aus kontakt.json, die Links nur, wenn es die Seiten gibt ---------- */
const aboLinks = () => KONTAKT.abo ? [' · ', h('a', { href: 'widerruf/', text: 'Widerruf' }), ' · ', h('a', { href: 'kuendigen/', text: 'Verträge hier kündigen' })] : [];
const rechtlichesLinks = () => KONTAKT.rechtliches ? [' · ', h('a', { href: 'impressum/', text: 'Impressum' }), ' · ', h('a', { href: 'datenschutz/', text: 'Datenschutz' })].concat(aboLinks()) : null;
function infoUeber() {
  const u = KONTAKT.ueber_mich;   // null, solange Devins eigener Text fehlt: dann nur der Kontakt
  return h('section', { class: 'block' }, h('h2', { text: u ? 'Über mich' : 'Kontakt' }),
    u ? h('p', { class: 'klein', text: u.zeile + ' ' + u.text }) : null,
    h('p', { class: 'klein leise' }, 'Fragen? Schreib mir: ', h('span', { text: KONTAKT.mail })),
    telefonKnoepfe('infos'),   // Anrufen und WhatsApp (13.12.2026): nur für Kunden mit Code
    KONTAKT.rechtliches ? h('p', { class: 'klein' }, h('a', { href: 'impressum/', text: 'Impressum' }), ' · ', h('a', { href: 'datenschutz/', text: 'Datenschutz' }), aboLinks()) : null);
}

/* ---------- Umzug auf die eigene Adresse (06.11.2026) ----------
 * Der Speicher eines Handys gehört immer zu einer Adresse. Zieht die App um (kontakt.json → adresse), nimmt ein Knopf in der alten App alles im #-Teil mit:
 * Konto mit Code, Plan, Trainings, Trainingstage, Analyse-Entwurf, Farbwelt. Der #-Teil geht nie an einen Server.
 * Die neue App führt zusammen, statt zu überschreiben: Der neuere Stand gewinnt, Trainings werden vereint, danach prüft sie alles wie beim Start.
 * iPhone: Der #-Teil bleibt in Safari in der Adresszeile, „Zum Home-Bildschirm“ nimmt ihn mit, die neue App übernimmt beim ersten Start alles, ohne Code.
 * Fällig ist der Umzug, sobald die alte Adresse umleitet: Die Probe (manifest.webmanifest?umzug=…) geht am Offline-Speicher vorbei (sw.js), und fetch folgt der Umleitung nicht. */
const NEUE_ADRESSE = KONTAKT.adresse;
const ALTE_ADRESSE = /\.github\.io$/.test(location.hostname) && location.origin !== new URL(NEUE_ADRESSE).origin;
// Look 5 (27.11.2026): fünf Farbwelten, technische Namen wie bisher (champagner = Ozean, gold = Abendrot, sport = Dämmerung, lagune = Lagune, klar = Morgenrot). Farben in sport.css.
const LOOKS = ['obsidian', 'champagner', 'klar', 'gold', 'wild'];   // Devins Verläufe (15.12.2026): Wald (champagner), Meer (klar), Sand (gold), Beere (wild)
const LOOK_LEISTE = { obsidian: '#0C0E10', champagner: '#091711', klar: '#0C1420', gold: '#141311', wild: '#180F1C' };   // Farbe der Handy-Leiste je Welt, wie im frühen Skript in index.html
const UMZUG_JE = /^dk_(?:(?:tage|analyse|flamme)_[A-Za-z][A-Za-z0-9_-]{0,40}|laeufe|spiel_stand|bestleistung)$/;   // seit 09.11.2026 auch der Spielstand (genau dieser eine Schlüssel, spiel.js), seit 04.12.2026 die Läufe (lauf-daten.js), sonst nichts
async function umzugPruefen() {
  if (!ALTE_ADRESSE || S.umzug || navigator.onLine === false) return;
  try {
    const r = await fetch('manifest.webmanifest?umzug=' + Date.now(), { redirect: 'manual', cache: 'no-store' });
    if (r.type === 'opaqueredirect') { S.umzug = true; zeichne(); }
  } catch (e) {}
}
function umzugDaten() {
  const d = {};
  for (const k of ['dk_konten', 'dk_konto', 'dk_plaene', 'dk_aktiv', 'dk_wartet', VERLAUF_KEY]) { const v = speicher.lies(k, null); if (v != null) d[k] = v; }
  try {
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (UMZUG_JE.test(k)) { const v = speicher.lies(k, null); if (v != null) d[k] = v; } }
    const l = localStorage.getItem('dk_look'); if (LOOKS.includes(l)) { d.look = l; d.lookV = localStorage.getItem('dk_look_v'); }
  } catch (e) {}
  return d;
}
function umzugKarte() {
  if (!S.umzug) return null;
  const d = umzugDaten(), ort = new URL(NEUE_ADRESSE).host;
  const etwas = Object.keys(d.dk_konten || {}).length > 0 || Object.keys(d.dk_plaene || {}).some((id) => id !== 'beispiel') || (d[VERLAUF_KEY] || []).length > 0;
  const knopf = h('a', { class: 'knopf haupt', href: NEUE_ADRESSE, target: '_blank', rel: 'noopener', text: etwas ? 'Wird vorbereitet …' : 'Zur neuen Adresse' });
  if (etwas) {
    knopf.addEventListener('click', (e) => { if (!knopf.dataset.bereit) e.preventDefault(); });
    K.planCode({ v: 1, t: Date.now(), d }).then((code) => { knopf.href = NEUE_ADRESSE + '#umzug=' + code; knopf.textContent = 'Alles mitnehmen'; knopf.dataset.bereit = '1'; },
      () => { knopf.textContent = 'Zur neuen Adresse'; knopf.dataset.bereit = '1'; });
  }
  return h('section', { class: 'block umzug' }, h('h2', { text: 'Neue Adresse: ' + ort }),
    h('p', { class: 'klein', text: etwas ? 'Die App ist umgezogen. ' + (siegelPflicht() ? 'Tipp auf den Knopf: Deine Trainings kommen mit. Halte deinen Code von Devin bereit, damit holst du dort deinen Plan. Lösch diese alte App erst danach.' : 'Tipp auf den Knopf: Plan, Code und Trainings kommen mit, du musst nichts neu eingeben.') : 'Die App ist umgezogen. Ab jetzt findest du sie unter ' + ort + '.' }),
    knopf,
    h('p', { class: 'leise klein', text: istIos ? 'Leg die neue Seite danach wie beim ersten Mal auf den Home-Bildschirm (in Safari: Teilen → „Zum Home-Bildschirm“). Die neue App übernimmt alles beim ersten Öffnen. Diese alte App kannst du dann löschen.'
      : 'Installier die neue Seite danach wieder als App. Diese alte App kannst du dann löschen.' }));
}
function umzugFertigKarte() {
  if (!S.umzugNeu || installiert()) return null;
  return h('section', { class: 'block umzug' }, h('h2', { text: 'Fast fertig' }),
    h('p', { class: 'klein', text: (siegelPflicht() && !Object.keys(konten()).length ? 'Deine Trainings sind da. Deinen Plan holst du mit deinem Code von Devin: hier unter „Einloggen“ eingeben. Lösch die alte App erst, wenn dein Plan hier zu sehen ist. ' : 'Dein Plan, dein Code und deine Trainings sind da. ') + 'Leg die App jetzt neu auf den Home-Bildschirm' + (istIos ? ' (unten Teilen → „Zum Home-Bildschirm“). Die neue App übernimmt alles beim ersten Öffnen, ohne Code.' : ', deine Daten kommen mit.') + (siegelPflicht() && !Object.keys(konten()).length ? '' : ' Die alte App kannst du danach löschen.') }),
    !istIos ? Installieren.knopf() : null);
}
async function umzugEinlesen(teil) {
  let u = null;
  try { u = await entpacke(teil); } catch (e) {}
  const ist = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  if (!ist(u) || u.v !== 1 || typeof u.t !== 'number' || u.t > Date.now() + 1728e5 || !ist(u.d)) { gesehen(teil); toast('Der Umzug-Link ist unvollständig. Tipp in der alten App nochmal auf den Knopf.'); return false; }
  const d = u.d, kHier = konten(), pHier = speicher.lies('dk_plaene', {});
  const leer = !Object.keys(kHier).length && !Object.keys(pHier).some((id) => id !== 'beispiel');
  // Immer fragen (13.11.2026), auch auf einem leeren Handy: Der Umzug-Link hat keinen Code, jeder könnte so einen bauen und schicken
  gesehen(teil);   // auch bei Nein: Der Start-Link einer Home-Bildschirm-App fragt dann nicht bei jedem Start neu
  if (!confirm('Daten von der alten Adresse übernehmen? Der Link kommt ohne Code. Tipp nur auf OK, wenn du ihn selbst in der alten App über „Alles mitnehmen“ geöffnet hast.'
    + (leer ? '' : ' Dein Stand hier bleibt, das Neuere gewinnt.'))) { toast('Nicht übernommen.'); return false; }
  let neu = 0;
  // Echtheitssiegel (01.12.2026): Ein Umzug-Link kann kein Siegel von Devin tragen. Ab dem Stichtag bringt er nur noch Trainings und Trainingstage mit,
  // Zugänge und Pläne kommen dann nur noch gesiegelt (Code eingeben oder kurzer Link).
  const nurTrainings = siegelPflicht();
  // Ein Zugang, der hier schon mit Code liegt, wechselt durch den Umzug nie seinen Code, und sein Plan kommt nur mit demselben Code mit (13.11.2026)
  const kVorher = Object.assign({}, kHier);
  const fremd = (id) => !!(kVorher[id] && kVorher[id].code) && !(ist(d.dk_konten) && ist(d.dk_konten[id]) && typeof d.dk_konten[id].code === 'string' && K.appCodeNormal(d.dk_konten[id].code) === K.appCodeNormal(kVorher[id].code));
  // Konten: nur mit gültigem Code, der neuere Stand (t) gewinnt
  if (!nurTrainings && ist(d.dk_konten)) for (const [id, ko] of Object.entries(d.dk_konten)) {
    if (!K.idOk(id) || !ist(ko) || typeof ko.t !== 'number' || ko.t > Date.now() + 1728e5 || typeof ko.code !== 'string' || !K.appCodeGueltig(ko.code) || fremd(id)) continue;
    if (!kHier[id] || !(kHier[id].t >= ko.t)) { kHier[id] = Object.assign({}, ko, { id, code: K.appCodeAnzeige(ko.code) }); neu++; }
  }
  // Pläne: geprüft wie beim Start, ein neuerer Plan (Erstelldatum d) gewinnt, der Beispielplan bleibt zurück
  if (!nurTrainings && ist(d.dk_plaene)) for (const [id, p] of Object.entries(d.dk_plaene)) {
    const sauber = id !== 'beispiel' && K.idOk(id) && !fremd(id) && K.planSauber(p);
    if (sauber && (!pHier[id] || (sauber.d || '') > (pHier[id].d || ''))) { pHier[id] = Object.assign(sauber, { id }); neu++; }
  }
  // Kommt ein echter Plan mit, hat der Beispielplan ausgedient: Wer ihn hier vorher angesehen hat, sieht danach seinen eigenen Plan
  if (pHier.beispiel && Object.keys(pHier).some((id) => id !== 'beispiel')) { delete pHier.beispiel; if (LAUF && LAUF.plan === 'beispiel') { LAUF = null; laufSichern(); } }
  speicher.schreib('dk_konten', kHier); speicher.schreib('dk_plaene', pHier);
  for (const k of ['dk_konto', 'dk_aktiv']) {
    const jetzt = speicher.lies(k, null) || '';
    if ((!K.idOk(jetzt) || !(kHier[jetzt] || pHier[jetzt])) && K.idOk(d[k] || '') && (kHier[d[k]] || pHier[d[k]])) speicher.schreib(k, d[k]);
  }
  if (!nurTrainings && !speicher.lies('dk_wartet', null) && typeof d.dk_wartet === 'string' && /^[A-Za-z0-9_-]{8,20000}$/.test(d.dk_wartet)) speicher.schreib('dk_wartet', d.dk_wartet);
  // Trainings: vereint (gleicher Start = dasselbe Training), neueste zuerst, höchstens 40 wie in der App
  const lauf = (r) => ist(r) && typeof r.s === 'number' && typeof r.e === 'number' && Array.isArray(r.u) && r.u.length <= 60 && JSON.stringify(r).length < 20000 &&
    r.u.every((x) => ist(x) && typeof x.n === 'string' && Array.isArray(x.z) && x.z.length <= 40 && x.z.every((s) => Array.isArray(s) && s.length <= 4 && s.every((w) => w === null || typeof w === 'number')));
  if (Array.isArray(d[VERLAUF_KEY])) {
    const vorher = verlaufListe(), schon = new Set();
    const v = vorher.concat(d[VERLAUF_KEY].filter(lauf)).filter((r) => !schon.has(r.s) && schon.add(r.s)).sort((a, b) => b.s - a.s).slice(0, 40);
    if (v.length !== vorher.length) neu++;
    speicher.schreib(VERLAUF_KEY, v);
    statistikMerken(v);
  }
  // Trainingstage und Analyse-Entwurf: nur, wo hier noch nichts steht
  for (const [k, w] of Object.entries(d)) {
    if (!UMZUG_JE.test(k) || speicher.lies(k, null) != null) continue;
    if (k.startsWith('dk_tage_') ? Array.isArray(w) && w.length <= 7 && w.every((i) => Number.isInteger(i) && i >= 0 && i < 7) : ist(w) && JSON.stringify(w).length < 50000) speicher.schreib(k, w);
  }
  if (d.look && d.lookV !== '8') d.look = 'obsidian';   // Farbwahl aus der Zeit vor Devins Verläufen: neuer Start
  if (leer && LOOKS.includes(d.look)) {   // Farbwelt nur auf einem leeren Handy übernehmen
    try { localStorage.setItem('dk_look', d.look); localStorage.setItem('dk_look_v', '8'); } catch (e) {}   // mit Merker: beim nächsten Laden nicht noch einmal umstellen
    document.documentElement.dataset.look = d.look;
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = LOOK_LEISTE[d.look];
  }
  gespeichertesPruefen();
  S.umzugNeu = true; S.tagWahl = null; S.ansicht = 'heute'; dauerhaft();
  toast(nurTrainings ? 'Trainings übernommen. Deinen Plan holst du mit deinem Code von Devin (oben eingeben).' : neu ? 'Umzug geschafft: Plan, Code und Trainings sind da.' : 'Alles war schon da.');
  return true;
}

/* ---------- Start ---------- */
// Schon Gespeichertes einmal beim Start prüfen: So wird auch ein Handy wieder gesund, das vor der Sicherheitsprüfung (4.11.2026) einen gefälschten Link geöffnet hat
function gespeichertesPruefen() {
  const istObjekt = (o) => o && typeof o === 'object' && !Array.isArray(o);
  const plaene = speicher.lies('dk_plaene', {}), neuP = {};
  for (const id of istObjekt(plaene) ? Object.keys(plaene) : []) { const p = K.idOk(id) && K.planSauber(plaene[id]); if (p) neuP[id] = Object.assign(p, { id }); }
  if (JSON.stringify(neuP) !== JSON.stringify(plaene)) speicher.schreib('dk_plaene', neuP);
  const alle = konten(), neuK = {};
  for (const id of istObjekt(alle) ? Object.keys(alle) : []) if (K.idOk(id) && istObjekt(alle[id])) neuK[id] = Object.assign(alle[id], { id, n: typeof alle[id].n === 'string' ? alle[id].n.slice(0, 120) : '', bis: /^\d{4}-\d{2}-\d{2}$/.test(alle[id].bis || '') ? alle[id].bis : '' });
  if (JSON.stringify(neuK) !== JSON.stringify(alle)) speicher.schreib('dk_konten', neuK);
  for (const k of ['dk_aktiv', 'dk_konto']) { const v = speicher.lies(k, null); if (v != null && !K.idOk(v)) speicher.schreib(k, null); }
  if (speicher.lies('dk_sitzungen', null) != null) speicher.schreib('dk_sitzungen', null);   // Sitzungen der Fassung 3 (16.11.2026) gibt es nicht mehr
}
// Sofort neue Fassung (16.11.2026, Devin: „es ist tatsächlich noch nicht online“): Die App kommt aus dem Offline-Speicher, eine neue Fassung lädt im Hintergrund.
// Übernimmt sie, lädt die App einmal neu, sobald nichts offen ist (kein Gym, Training oder Blatt; der Plan steckt im #-Teil und bleibt).
// Kommt die App wieder in den Vordergrund (Home-Bildschirm am iPhone), fragt sie nach einer neuen Fassung.
// 16.11.2026 (Devin: „Zeige bei neuer Version einen verständlichen Hinweis mit Jetzt aktualisieren … Unterbrich keine laufende Übung“): Die neue Fassung wartet.
// Gerade geöffnet oder zurückgekommen (12 s) und nichts offen: gleich übernehmen. Sonst Hinweis mit „Jetzt aktualisieren“, im Training/Gym erst danach.
// Nachgesehen wird beim Öffnen, bei Rückkehr in die App, wenn das Internet wiederkommt und alle 30 Minuten. Trainings und Plan liegen im Speicher des Handys und bleiben.
if ('serviceWorker' in navigator) {
  const hatteFassung = !!navigator.serviceWorker.controller, START = Date.now();
  let neuLaden = false, reg = null, hinweis = null, zurueck = 0, gewollt = false, beruehrt = window.scrollY > 4;
  const offenesEtwas = () => !!document.querySelector('.raum, .tm, .rg-offen, .blatt.offen, .rang-auf, .gp-fenster');   // .rg-offen: ausgeblendetes Training auf Heute
  const tippt = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
  // Nie neu laden, während jemand scrollt oder schon gescrollt oder getippt hat: dann Hinweis, oder still im Hintergrund, oder beim nächsten Öffnen
  for (const n of ['pointerdown', 'touchstart', 'touchmove', 'wheel', 'keydown']) window.addEventListener(n, () => { beruehrt = true; }, { passive: true, capture: true });
  window.addEventListener('scroll', () => { if (window.scrollY > 4) beruehrt = true; }, { passive: true });
  const eingabeDa = () => [...document.querySelectorAll('#ansicht input, #ansicht textarea')].some((f) => !/^(radio|checkbox|hidden)$/.test(f.type) && f.value && f.value !== f.defaultValue);
  const jetztNeu = () => { if (!neuLaden || offenesEtwas()) return; if (!gewollt && (document.visibilityState === 'visible' ? beruehrt || zustand() === 'willkommen' : tippt() || eingabeDa())) return; neuLaden = false; location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hatteFassung && !neuLaden) return; neuLaden = true; jetztNeu(); wartet(); });
  const anwenden = () => { if (reg && reg.waiting) { neuLaden = true; reg.waiting.postMessage('jetzt'); } else location.reload(); };
  const pruefen = () => { if (reg && navigator.onLine !== false) reg.update().catch(() => {}); };
  const hinweisWeg = () => { if (hinweis) { hinweis.remove(); hinweis = null; } };
  const wartet = () => {
    if (!reg || !(reg.waiting || neuLaden) || !navigator.serviceWorker.controller) { hinweisWeg(); return; }
    if (offenesEtwas()) { hinweisWeg(); return; }
    if (reg.waiting && !beruehrt && zustand() !== 'willkommen' && !tippt() && Date.now() - Math.max(START, zurueck) < 12000) { anwenden(); return; }
    if (Date.now() - Math.max(START, zurueck) < 12000) return;   // gerade am Scrollen: erst in Ruhe hinweisen
    if (hinweis) return;
    const knopf = h('button', { class: 'knopf haupt', type: 'button', text: 'Jetzt aktualisieren', onclick: () => { knopf.disabled = true; knopf.textContent = 'Lädt …'; gewollt = true; anwenden(); } });
    hinweis = h('div', { class: 'update-hinweis', role: 'status' }, h('div', { class: 'update-text' }, h('b', { text: 'Neue Version da' }), h('small', { text: 'Dauert nur einen Moment. Dein Plan und deine Trainings bleiben.' })), knopf);
    document.body.append(hinweis);
  };
  try { if (window.caches) caches.open('dk-flags').then((c) => c.put('update-knopf', new Response('1'))).catch(() => {}); } catch (e) {}   // sagt der neuen sw.js: diese App kann „Jetzt aktualisieren“
  // Erster Besuch auf der Startseite (31.12.2026): Der Offline-Speicher lädt rund 3 MB und nahm der Seite und der 3D-Figur bei langsamem Netz die Leitung weg. Er wartet jetzt, bis beide da sind,
  // höchstens 25 s. Mit Plan, in der App und bei jedem weiteren Besuch gilt: sofort wie bisher
  const vorher = !hatteFassung && zustand() === 'willkommen' ? Promise.race([seiteSteht().then(() => (vorladen3dGeht() ? hole3d(true) : null)), new Promise((ok) => setTimeout(ok, 25000))]) : Promise.resolve();
  vorher.then(() => navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })).then((r) => {
    reg = r;
    r.addEventListener('updatefound', () => { const n = r.installing; if (n) n.addEventListener('statechange', wartet); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { zurueck = Date.now(); beruehrt = window.scrollY > 4; pruefen(); wartet(); return; } jetztNeu();
      setTimeout(() => { if (document.visibilityState === 'hidden' && zustand() === 'willkommen' && reg.waiting && !offenesEtwas() && !tippt() && !eingabeDa()) anwenden(); }, 1500); });   // Startseite im Hintergrund: still übernehmen
    window.addEventListener('online', pruefen);
    pruefen(); wartet();
  }).catch(() => {});
  setInterval(() => { jetztNeu(); wartet(); }, 2000);
  setInterval(pruefen, 30 * 60 * 1000);
}
// Als App aufs Handy (26.12.2026): bekommt seine Werkzeuge
Installieren.einrichten({ h, speicher, toast, oeffneBlatt, installiert, kopieren: (knopf, text) => KN.kopieren(knopf, text, { name: 'Link zur Seite', hinweis: 'Kopieren ging nicht von selbst. Markier den Link und kopier ihn:' }),
  eingeloggt: () => !!S.plan && S.plan.id !== 'beispiel', trainings: () => verlaufListe().length > 0,
  tourVorbei: () => { try { if (localStorage.getItem(TOUR_KEY)) return true; } catch (e) { return true; } return !!S.plan && S.plan.importiert !== isoHeute(); } });   // Tour nie gesehen: ab dem zweiten Tag
// B14 Basic-Plan: bekommt seine Werkzeuge und räumt ein liegen gebliebenes Basic-Training weg
BasicPlan.einrichten({ h, start: StartKnopf /* P1 */, UEBUNGEN, buehne: () => buehne({ lade3d, fotoGross }), oeffneBlatt, zeichne, analyseZiel, analyseText,
  oeffentlich: () => zustand() === 'willkommen', imTraining: () => !!TM.el, lauf: () => LAUF, starten: (p) => laufStarten(p, 0),
  fortsetzen: () => { TM.klein = false; timerZeigen(); }, verwerfen: () => { laufVerwerfen(); document.body.style.overflow = ''; }, schliessen: laufSchliessen, uhr: () => uhrJetzt() });
// Kurzbefehle (26.12.2026, manifest.webmanifest „shortcuts“): Finger lang auf das App-Zeichen, dann „Training“, „Essen“ oder „Fortschritt“. Ohne Plan bleibt es bei der Startseite
function kurzbefehl() {
  const q = new URLSearchParams(location.search), zu = q.get('zu'); if (!zu) return;
  q.delete('zu'); const rest = q.toString();
  history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash);
  const ziel = { training: 'heute', essen: 'essen', fortschritt: 'statistik' }[zu];
  if (ziel && zustand() === 'plan' && ziel !== S.ansicht) geh(ziel);
}
// Neu geladen oder zurück: wieder an dieselbe Stelle. Der Browser versucht es schon beim kurzen Platzhalter und bleibt dann oben hängen
const STELLE = 'dk_stelle', stellenArt = () => zustand() + '|' + S.ansicht;
window.addEventListener('pagehide', () => { try { sessionStorage.setItem(STELLE, JSON.stringify({ y: Math.round(window.scrollY), a: stellenArt() })); history.scrollRestoration = 'manual'; } catch (e) { /* nichts */ } });
window.addEventListener('pageshow', (e) => { if (e.persisted) history.scrollRestoration = 'auto'; });
function stelleZurueck() {
  try {
    const w = JSON.parse(sessionStorage.getItem(STELLE) || 'null'), n = performance.getEntriesByType('navigation')[0]; sessionStorage.removeItem(STELLE); 
    if (w && n && /^(reload|back_forward)$/.test(n.type) && w.a === stellenArt() && w.y > 4 && window.scrollY <= 4) window.scrollTo(0, w.y);
  } catch (e) { /* nichts */ }
  history.scrollRestoration = 'auto';
}
/* Support (02.01.2027, support.js): Der Knopf steht in der Kopfleiste und damit auf jeder Seite, dazu im Training und im Gym. Gesendet wird über den Kunden-Eingang wie bei „Frage an Devin“. */
Support.start({ h, KN, KONTAKT, stand: STAND, oeffneBlatt, schliesseBlatt, toast, installiert, senden: eingangSenden, ohneCode: ohneDkCode, MAIL_RE: FRAGE_MAIL_RE,
  mailLesen: () => String(speicher.lies(FRAGE_MAIL_KEY, '') || ''), mailMerken: (m) => speicher.schreib(FRAGE_MAIL_KEY, m),
  wer: () => feedbackWer() || (S.plan && S.plan.n ? 'Plan ' + S.plan.n + ', nicht eingeloggt' : ''),
  seite: () => { const u = LAUF && LAUF.phase !== 'fertig' && (TM.el || TM.gym) ? aktUe() : null, z = zustand();
    return GYM && !TM.gym ? 'Gym' : u ? (TM.gym ? 'Gym, ' : 'Training, ') + u.name : z === 'plan' ? ((BEREICHE.concat(NUR_MEHR).find((b) => b[0] === S.ansicht) || [])[1] || S.ansicht)
      : { willkommen: 'Startseite', code: 'Code eingeben', laedt: 'Plan wird geladen', pausiert: 'Zugang pausiert', abgelaufen: 'Zugang abgelaufen', warten: 'Wartet auf den Plan', analyse: 'Analyse' }[z] || z; } });
(async () => {
  altesAbhakenWeg();
  statistikMerken(verlaufListe());   // Dein Fortschritt: Trainings aus dem Verlauf übernehmen (auch die von vor dem 17.11.2026)
  gespeichertesPruefen();
  if (LAUF && nurAnsehen({ id: LAUF.plan, basic: LAUF.basic })) laufVerwerfen();   // B17 ein offenes Training im Beispiel (Gym neu geladen, alte Fassung): weg
  probeBesuchPruefen();   // Startseite klarer (13.12.2026): Probetraining eines früheren Besuchs still beenden
  S.wartet = speicher.lies('dk_wartet', null);
  // Besucher: Das Titelfoto lädt schon, während die Stile kommen (gleiche Grenze wie in ankunftTeil)
  if (zustand() === 'willkommen' && !/[#&][a-z]+=/.test(location.hash)) new Image().src = matchMedia('(min-width: 900px), (min-width: 600px) and (orientation: landscape)').matches ? 'start/titel-breit.webp' : 'start/titel-hoch.webp';
  if (window.DKStile) await window.DKStile();   // P4 Tempo (15.12.2026): Die Stile für START und die schwebenden Karten lädt schweben.js nach dem ersten Bild, hier schaltet es sie ein, bevor die erste Seite gezeichnet wird
  await linkEinlesen();
  figurAusLink();
  const figurNeu = (() => { try { const x = JSON.parse(sessionStorage.getItem('dk_figur_neu') || 'null'); sessionStorage.removeItem('dk_figur_neu'); return x; } catch (e) { return null; } })();   // nach dem Neuladen wegen neuer Figur (figurGewechselt)
  if (figurNeu && typeof figurNeu.ansicht === 'string') S.ansicht = figurNeu.ansicht;
  else if (history.state && MENUE_REIHE.includes(history.state.seite)) S.ansicht = history.state.seite;   // neu geladen: dieselbe Seite (26.12.2026)
  zeichne(); stelleZurueck();
  if (/^#(preis|angebot|kurse|mehr)$/.test(location.hash) && window.scrollY < 2) { const z = document.getElementById(location.hash.slice(1)); if (z) z.scrollIntoView(); }   // Link auf eine Stelle: Beim Sprung des Browsers gab es sie noch nicht
  kurzbefehl();
  if (figurNeu && figurNeu.text) toast(String(figurNeu.text).slice(0, 80));
  try { if (sessionStorage.getItem('dk_geloescht')) { sessionStorage.removeItem('dk_geloescht'); toast('Alle Daten auf diesem Handy sind gelöscht.'); } } catch (e) { /* nichts */ }
  fotosVorladen();
  gymAusLink();
  partnerWieder();   // Zusammen trainieren: offenes gemeinsames Training oder offene Einladung wieder aufnehmen
  gruppeWieder();
  umzugPruefen();
  netzAnzeigen();
  zugangPruefen().catch(() => {});
  nachsehenPlanen(true);
})();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') zugangPruefen().catch(() => {}); nachsehenPlanen(true); });   // zurück in der App: Neues oder Schalter „aus“
window.addEventListener('hashchange', async () => { if (await linkEinlesen()) { zeichne(); window.scrollTo(0, 0); fotosVorladen(); } });
// QA 25.11.2026 (Rolle 19): Zurück-Wisch zeigte eine alte Fassung der Seite aus dem Browser-Speicher (Code-Eingabe, obwohl eingeloggt).
// Ist der Login-Stand seit dem Verlassen anders, frisch laden.
let LOGIN_BEIM_VERLASSEN = null;
const loginStand = () => { try { return ['dk_konten', 'dk_konto', 'dk_aktiv', 'dk_wartet'].map((k) => localStorage.getItem(k)).join('|'); } catch (e) { return ''; } };
window.addEventListener('pagehide', () => { LOGIN_BEIM_VERLASSEN = loginStand(); });
window.addEventListener('pageshow', (e) => { if (e.persisted && LOGIN_BEIM_VERLASSEN !== null && LOGIN_BEIM_VERLASSEN !== loginStand()) location.reload(); });
// Beim Netzwechsel nichts wegwischen, was gerade getippt wird (25.12.2026)
const zeichneRuhig = () => { if (zustand() === 'willkommen' && !S.codeLink) return; const a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) zeichne(); };
window.addEventListener('online', () => { zeichneRuhig(); umzugPruefen(); netzAnzeigen(); zugangPruefen().catch(() => {}); if (S.codeLink && !S.laedt) codeLinkEinlesen(S.codeLink).then(() => { zeichne(); window.scrollTo(0, 0); }); });
window.addEventListener('offline', () => { zeichneRuhig(); netzAnzeigen(); });
