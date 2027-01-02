// DK Coach — Offline-Speicher. VERSION und DATEIEN setzt build.js.
const VERSION = 'aec1fe3ee4-neu12-raum9-fahrt1-direkt1-welten7-support1-kunde9';
// Offline-Kern (24.11.2026, Kundenperspektive „schlechter Empfang im Gym“): Plan, Training, Eintragen und alle statisch geladenen Module.
// Kommt ohne den Kern keine neue Fassung zustande, bleibt die alte. 3D-Figur, Gym und Bilder sind optional: Sie kommen mit, wenn es klappt,
// fehlt eins (Funkloch, Speicher knapp), gilt die neue Fassung trotzdem und das Training läuft ohne Figur (statische Vorschau).
const KERN = ['./', 'index.html', 'app.js', 'daten.js', 'kompakt.js', 'coach.js', 'buehne.js', 'buehne.css', 'antippen.js', 'status.js', 'figurwahl.js', 'essen.js', 'essen-daten.js', 'essen.css', 'gesund.js', 'gesund-daten.js', 'gesund.css', 'schutz.js', 'schutz-daten.js', 'schutz.css', 'strichcode.js', 'qrcode.js', 'ki-foto.js', 'lauf-text.js', 'lauf-daten.js', 'lauf-lesen.js', 'lauf-ansicht.js', 'coach-ohr.js', 'coach-tore.js', 'coach-mikro.js', 'coach-frage.js', 'coach-bank.js', 'gefuehl.js', 'knoepfe.js', 'knoepfe.css', 'menue.js', 'menue.css',
  'spiel.js', 'bestleistung.js', 'statistik.js', 'statistik-grafik.js', 'rang.js', 'medaille.js', 'pr-raum.js', 'stil.css', 'sport.css', 'sport.js',
  'schriften/schriften.css', 'schriften/figtree.woff2', 'schriften/archivo.woff2', 'schriften/plex-sans.woff2', 'schriften/plex-mono-500.woff2', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
KERN.push('obsidian.css', 'start-knopf.js', 'start-knopf.css', 'schweben.css', 'schweben.js', 'hintergrund.css', 'hintergrund.js', 'hg-logo-obsidian.webp');   // Redesign (15.12.2026)
KERN.push('basic-plan.js', 'basic-plan.css', 'startseite.css', 'welten.css', 'welten.js');   // B15 Basic-Plan (15.12.2026): app.js lädt das Modul fest
KERN.push('kunde.css', 'leiste.js', 'seiten-daten.js', 'ton-mix.js', 'ersatz.js', 'hilfe.js', 'hilfe.css', 'mini-gesicht.webp');   // Umbau Kundenbereich (02.01.2027): app.js, buehne.js und coach-frage.js laden sie fest
const OPTIONAL = ['skin-standard.jpg', 'skin-athlet.jpg', 'skin-kraftpaket.jpg', 'skin-laeufer.jpg', 'skin-gold.jpg', 'hintergrund-hoch.jpg', 'hintergrund-breit.jpg', 'hintergrund-hoch-hell.jpg', 'hintergrund-breit-hell.jpg',
  'start3d.js', 'start3d.css', 'raum.js', 'relief-athlet.png', 'figur.js', 'figur-modell.js', 'einleitung.js', 'bewegungen.js', 'vendor/three.module.min.js', 'vendor/OrbitControls.js',
  'koerper.bin', 'koerper-haut.jpg', 'koerper-haut-n.jpg', 'koerper-haar.jpg', 'koerper-augen.jpg'];
KERN.push('steigerung.js', 'steigerung-daten.js');   // Steigerungs-Vorschlag (11.12.2026): app.js lädt beide fest, darum im Offline-Kern (eigene Zeile wie in build.js)
OPTIONAL.push('partner.js', 'partner.css', 'partner-verbindung.js', 'partner-anzeige.js', 'qr-zeichnen.js', 'gast-regeln.js', 'gruppe.js', 'gruppe.css', 'gruppe-takt.js', 'gruppe-plan.js');   // Zusammen trainieren (15.12.2026): nicht im Kern, das Training allein geht auch ohne
KERN.push('installieren.js', 'installieren.css', 'essen-foto-daten.js', 'konfetti.js');   // 26.12.2026: Installieren, Essen per Foto, Konfetti: app.js und essen.js laden sie fest
KERN.push('support.js', 'support.css');   // Support (02.01.2027): app.js lädt das Modul fest
KERN.push('coach-raum.js', 'coach-raum.css', 'coach-flamme.js', 'lotse-figur.js');   // Coach DK im Raum (31.12.2026): app.js lädt sie fest
OPTIONAL.push('lotse.js', 'lotse.css', 'lotse-chat.js', 'start/lotse-raum.webp', ...['runter', 'hoch', 'joggen', 'jogghoch', 'ruhe', 'halten', 'winken', 'stark', 'knie'].map((n) => 'start/lotse-b-' + n + '.webp'));
OPTIONAL.push('coach-3d.js', 'lotse-posen.js', 'start/lotse-essen.webp', ...['ruhe', 'dreh-rechts', 'dreh-links', 'rechts', 'links', 'umsehen', 'strecken', 'winken', 'stark', 'jubel', 'muede', 'knie'].map((n) => 'start/lotse-g-' + n + '.webp'));   // Coach DK schärfer und als 3D-Figur im Status (31.12.2026). Die Trink-Bilder laden nur bei Bedarf
OPTIONAL.push('welt.js', 'start/welt.webp');   // Weltkugel mit den Standorten (31.12.2026). Die Fotos in orte/ laden erst beim Ansehen und bleiben dann gespeichert
OPTIONAL.push(...['app-plan', 'app-uebungen', 'app-statistik', 'welt-gym-hoch', 'welt-gym-breit', 'welt-eingang-hoch', 'welt-empfang-hoch'].map((n) => 'start/' + n + '.webp'));   // Bilder der Welten auf der Startseite (02.01.2027)
const DATEIEN = KERN.concat(OPTIONAL);   // alle zusammen: so viele Dateien wie vorher
const NAME = 'dk-coach-' + VERSION;
// Foto vom Essen (26.11.2026): Bild-Modell und Laufzeit (ki/, ca. 35 MB) in einem eigenen Speicher. Der überlebt App-Updates, sonst müsste jeder Kunde nach jedem Update
// alles neu laden. Der Name ändert sich nur mit einem neuen Modell; dann wird der alte Speicher gelöscht. Die Dateien sind nach Prüfsumme festgelegt (build.js).
const KI = 'dk-ki-aiy-food-v1';

self.addEventListener('install', (e) => {
  // Alles oder nichts: erst wenn jede Datei da ist, gilt die neue Fassung.
  // cache: 'reload' = am Browser-Zwischenspeicher vorbei (GitHub Pages hält Dateien 10 Minuten), sonst landet eine alte app.js in der neuen Fassung
  // 16.11.2026: Eine neue Fassung wartet, bis die App „Jetzt aktualisieren“ sagt (oder gerade geöffnet wurde). So bricht nie ein laufendes Training ab.
  // Erste Installation oder eine ältere App-Fassung ohne diesen Knopf (kein Merker dk-flags): sofort übernehmen wie bisher, sonst bliebe sie hängen.
  // 24.11.2026: Kern alles oder nichts, optionale Dateien einzeln (ein Fehler dort hält die neue Fassung nicht auf)
  // 31.12.2026: 'no-cache' statt 'reload'. Der Server wird weiter bei jeder Datei gefragt (nie eine alte Fassung), was die Seite gerade erst geladen hat, kommt aber nicht noch einmal über die Leitung
  const holen = (u) => new Request(u, { cache: 'no-cache' });
  e.waitUntil(caches.open(NAME).then((c) => c.addAll(KERN.map(holen)).then(() => Promise.all(OPTIONAL.map((u) => c.add(holen(u)).catch(() => {})))))
    .then(() => (self.registration.active ? caches.has('dk-flags') : false)).then((kannWarten) => { if (!kannWarten) return self.skipWaiting(); }));
});
self.addEventListener('message', (e) => { if (e.data === 'jetzt') self.skipWaiting(); });
// Erinnerung an die Flamme (31.12.2026): Tippen holt die App nach vorn oder öffnet sie
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((f) => { const da = f.find((c) => { const w = new URL(self.registration.scope).pathname; return [w, w + 'index.html'].includes(new URL(c.url).pathname); }); return da ? da.focus() : self.clients.openWindow('./'); }));
});
self.addEventListener('activate', (e) => {
  // Alles außer der aktuellen Fassung löschen, auch fremd benannte Speicher: So überlebt nichts Untergeschobenes ein Update.
  // Ausnahme (13.11.2026): Die DK Akademie (akademie/, gleiche Adresse) hat ihren eigenen Speicher dk-akademie-…, den räumt nur sie selbst auf.
  e.waitUntil(caches.keys().then((namen) => Promise.all(namen.filter((n) => n !== NAME && n !== 'dk-flags' && n !== KI && !n.startsWith('dk-akademie-')).map((n) => caches.delete(n)))).then(() => self.clients.claim())
    // Steht noch ein Code-Link (#z=…) in der Adresse, hat ihn eine ältere App-Fassung (vor dem 29.10.2026) nicht gekannt: einmal neu laden.
    // ?neu=… macht die Adresse anders, sonst springt der Browser nur zum #-Teil statt neu zu laden.
    .then(() => self.clients.matchAll({ type: 'window' })).then((fenster) => fenster.forEach((c) => {
      if (!c.navigate) return;
      const u = new URL(c.url);
      // Eigene Seiten: Analyse (eine Fassung vor dem 01.11.2026 hat dort die App gezeigt), Impressum und Datenschutz (seit 06.11.2026). Einmal echt laden.
      if (/\/(analyse|partner|impressum|datenschutz|widerruf|kuendigen)\//.test(u.pathname)) { c.navigate(u.href).catch(() => {}); return; }
      if (!/[#&]z=/.test(c.url)) return;
      u.searchParams.set('neu', VERSION); c.navigate(u.href).catch(() => {});
    })));
});
const offlineSeite = () => new Response('<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kein Internet · Devin Kanke Coach</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0d1012;color:#f2f5f4;font:17px/1.5 system-ui,sans-serif}main{max-width:22rem;padding:24px;text-align:center}h1{font-size:1.5rem;margin:0 0 8px}p{margin:0 0 24px;color:#b9c4c1}a{display:block;padding:14px 20px;border-radius:999px;background:#dfe7e4;color:#0d1012;font-weight:600;text-decoration:none}a+a{margin-top:12px;background:none;color:#f2f5f4}</style></head><body><main><h1>Kein Internet</h1><p>Diese Seite braucht eine Verbindung. Dein Plan und dein Training gehen auch ohne.</p><a href="' + self.registration.scope + '">Zurück zur App</a><a href="">Nochmal versuchen</a></main></body></html>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (VERSION === 'dev') return;   // am PC (ungebaut) immer frisch vom Server
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (/\.mp4$/.test(url.pathname)) return;   // Wellen-Video: immer direkt vom Server, Safari holt es stückweise
  if (url.pathname.indexOf('/stimme/') >= 0) return;   // Stimme von Coach DK (01.12.2026): immer direkt vom Server (Safari holt Ton stückweise), ohne Netz bleibt die Erklärung still
  // Eigene Seiten ohne Netz (25.12.2026): kleine Seite mit Weg zurück statt der Fehlerseite des Browsers (in der App vom Home-Bildschirm gibt es dort keinen Zurück-Knopf)
  if (req.mode === 'navigate' && /\/(analyse|partner|impressum|datenschutz|widerruf|kuendigen|charakter|rundgang)\//.test(url.pathname)) { e.respondWith(fetch(req).catch(() => offlineSeite())); return; }
  if (/\/(analyse|partner|impressum|datenschutz|widerruf|kuendigen|akademie)\//.test(url.pathname)) return;   // eigene Seiten (Seite des Trainingspartners seit 15.12.2026, Analyse seit 31.10.2026, Impressum und Datenschutz seit 06.11.2026, Widerruf und Kündigen seit 20.11.2026): nie die App ausliefern
  if (url.searchParams.has('umzug')) return;
  if (url.pathname.indexOf('/ki/') >= 0) {   // Foto vom Essen und Lauf einschicken (ki/lauf/, 04.12.2026): eigener Speicher (siehe KI oben)
    e.respondWith(caches.open(KI).then((c) => c.match(req).then((r) => r || fetch(req).then((antwort) => { if (antwort.ok) c.put(req, antwort.clone()); return antwort; }))));
    return;
  }   // Umzug-Probe (06.11.2026, app.js): immer beim Server fragen, nie aus dem Speicher, eine Umleitung bleibt sichtbar
  // Seitenaufruf der App: immer die gespeicherte App (der Plan steckt im #-Teil, der geht nie ans Netz)
  // 25.12.2026: nur die Startadresse. Vorher bekam auch eine falsche Adresse mit „/“ am Ende die App und lud endlos
  const basis = new URL(self.registration.scope).pathname;
  if (req.mode === 'navigate' && (url.pathname === basis || url.pathname === basis + 'index.html')) {
    e.respondWith(caches.open(NAME).then((c) => c.match('index.html')).then((r) => r || fetch(req)));
    return;
  }
  e.respondWith(caches.open(NAME).then((c) => c.match(req, { ignoreSearch: true })).then((r) => r || fetch(req).then((antwort) => {
    if (antwort.ok) { const kopie = antwort.clone(); caches.open(NAME).then((c) => c.put(req, kopie)); }
    return antwort;
  })));
});
