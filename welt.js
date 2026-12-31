// DK Coach — die Welt mit Devins Standorten (31.12.2026, Devin: „ich will unsere Welt sehen, und kann ich sozusagen drehen … da sehe ich die Standorte für mein Fitnessstudio“).
// Eine Kugel aus Lichtpunkten, eigene Zeichnung: Die Umrisse unten sind von Hand gesetzt (Länge, Breite in Grad), keine fremde Karte, kein Bild zum Laden.
// Alle Landpunkte sind ein einziges Netz und werden in einem Zug gemalt, darum läuft es auch am Handy flüssig. Wird es langsam, sinkt zuerst die Auflösung.
// Rechnet nur, solange die Bühne zu sehen ist. ende() räumt alles weg. Neuer Standort: in ORTE (app.js, WELT_ORTE) eintragen, sonst nichts.
const LAND = [
  // Afrika, Madagaskar
  '-17,21 -17,15 -16.7,12.4 -15,10.8 -13.3,8.8 -11.5,6.9 -7.6,4.4 -4,5.2 1,5.9 4.3,6.3 6,4.3 8.5,4.6 9.6,3.9 9.5,1 8.8,-.8 11,-3.8 12.2,-6 13.3,-9 13.8,-11 12.5,-13.5 11.8,-17 13.5,-21 14.5,-23 15,-27 16.5,-28.6 18.3,-32.5 18.4,-34.2 20,-34.8 23,-34 26,-34 28,-32.8 31,-29.5 32.7,-27 32.9,-25.8 35.4,-24 35.4,-21.5 34.8,-20 37,-17.7 40.5,-15.5 40.6,-11 39.3,-8 39,-5 41,-2 44,1 47.5,4 49.5,7 51,10.5 51.2,11.8 48,11.2 44.5,10.4 43.2,11.5 42.5,13.2 39.8,15.2 38.5,18 37.2,19.5 37,21 35.7,23.9 34.6,25.6 33.8,27.2 32.7,29 32.5,29.9 32.3,31.2 30.5,31.5 29,30.9 25,31.6 23,32.6 20,32.5 19.8,30.8 18,30.5 15.3,32.3 11.3,33.2 10.2,34.3 11,36.8 9.8,37.3 5,36.8 0,35.8 -2.2,35.1 -5.5,35.9 -6.8,34 -9.7,31.5 -9.9,29.7 -13,27.8 -15,25 -16.9,22',
  '49.3,-12 50.4,-15.5 49.5,-18 47.2,-24.9 45.2,-25.5 43.4,-23 44.3,-20 44.2,-16.5 46.5,-15.6 48,-13.5',
  // Europa und Asien
  '-5.4,36.1 -2,36.8 -.5,38.3 0,39.8 3.1,41.9 3.2,43.2 5,43.4 7.5,43.8 8.9,44.4 10.3,43.5 11.5,42.3 14,40.8 15.7,40 16,38.2 16.5,38.5 17.1,39 16.6,39.8 17,40.5 18.4,39.9 18.5,40.3 16,41.5 14,42.6 12.4,44.3 12.5,45.4 13.7,45.6 13.9,44.9 15.2,44.2 17.5,43 19.4,41.9 19.4,40.5 20.5,38.9 21.3,37.6 21.7,36.8 23.1,36.5 23,37.5 24,37.7 23.2,38.6 22.9,39.6 22.7,40.4 24,40.2 24,40.8 26,40.8 27.3,40.5 26.2,40.1 26.1,39.4 26.9,38.4 27.3,37 28.3,36.7 30.5,36.4 30.7,36.9 32.8,36.1 34,36.3 36,36.7 35.8,35 35.1,33 34.2,31.3 32.3,31.2 32.6,29.9 33.3,28.5 34.2,27.8 34.9,29.5 35.2,28 37,25.5 38.9,22 39.3,20.5 41,17.8 42.7,15.5 43.4,12.7 45,12.9 48,14 52,15.6 55,17.2 57.8,19 59.8,22.4 58.5,23.7 56.5,24.7 56.3,26.2 54.5,24.3 51.7,24.2 51.6,25.8 50.9,26 50.1,26.5 48.8,28 48,29.9 50,30.2 51.5,27.9 54.5,26.6 57,27.1 57.5,25.7 61.6,25.1 66.5,25.3 67.5,23.8 70,22.6 69,22.2 71,20.8 72.7,21.3 72.8,19 73.5,16 74.8,13 76.3,9.9 77.5,8.1 78.2,8.9 79.8,10.3 80.3,13 80.1,15.7 82.3,16.7 85,19.3 87,21.3 89,21.8 91.8,22.5 92.3,20.9 94.3,18 94.3,16 95.5,15.7 97.2,16.9 97.7,14.5 98.7,11.5 98.3,8.2 100.3,6.3 100.7,3.9 101.4,2.8 103.5,1.3 104.2,1.4 103.4,4 102.2,6.2 100.6,7.2 99.3,9.3 99.2,10.5 100,13.3 101,13.4 102.5,12 103.6,10.5 104.8,8.7 106.7,10.4 109.2,11.6 109.2,13.5 108,16.1 105.8,19 106.7,20.7 108.2,21.6 109.8,21.4 110.3,20.3 110.6,21.3 114.2,22.3 117,23.6 119.5,25.5 121.7,28.3 121.9,31 120.3,34 119.2,35 122.5,37 121,37.7 118.9,37.4 117.8,38.9 121.2,40.8 121.3,39 124.3,39.9 125.2,38 126.6,37.3 126.4,34.6 129,35.2 129.4,37 127.5,39.3 129.7,41 130.7,42.3 132.3,43.2 135.5,44.4 138.5,46.9 140.4,50 141.3,53 137.5,54 135.3,54.7 138.7,57 142.7,59.3 148.5,59.4 152,59 155,59.4 160,61.7 163,62.5 162.5,61 160,60.5 157,58 155.7,56 156.5,51.2 158.5,53 160,54.8 162,56 163.2,58 164,59.9 170,60 174,61.8 179,62.4 180,65 180,68.8 176,69.8 170,70 161,69.5 152,71 140,72.5 130,71 128,73 113,73.7 106,77 104,77.7 98,76 87,75 80.5,73.5 80.5,72 74.5,72.8 72.5,71 73,68 70,68.5 67,68.8 68.5,71 69.5,73 66.8,71 66,69 60,69.5 54,68.5 46,67.8 44,66.2 44,68.5 41,67.5 40.5,66.4 38,64 34.5,64.5 34,66.8 41,66.5 40,67.8 33,69.5 28,71 22,70.3 17,68.6 13,65.5 10,63.8 5.2,62 5.1,60 5.6,58.8 8,58.1 10.6,59.3 11.3,58.8 12.8,56 14.2,55.5 16,56.3 16.7,57.9 18.8,59.9 17.2,61.2 17.5,62.5 21.3,64.6 22.5,65.8 25.2,65 21.5,62.9 21.5,61 23,59.9 29,60.2 29.5,59.8 24,59.4 23.5,58.6 24.3,57.5 21.6,57.4 21,55.5 19.7,54.4 17,54.7 14,54 11,54 10.9,55.5 10.5,57.6 8.2,57 8.2,55.5 8.8,54 7,53.5 4.7,53 3.5,51.5 1.7,50.8 .2,49.6 -1.5,49.6 -1.6,48.7 -4.7,48.4 -2.6,47.4 -1.2,45.8 -1.5,43.5 -4,43.5 -8.2,43.6 -9,42.5 -8.8,40 -9.4,38.7 -8.8,37.1 -6.4,36.8',
  '-180,65 -180,68.8 -175,67.5 -170,66.1 -173,64.4 -177,65.3',
  // Inseln Europas und des Nordens
  '-5.6,50.1 1.3,51.2 1.7,52.7 .2,53.2 -1.5,55 -3,56 -2,57.6 -4,57.8 -3.2,58.6 -5,58.5 -6,56.6 -4.9,54.8 -3,54.5 -4.5,53.2 -4.2,52.3 -5.2,51.8 -3,51.4 -4.3,51.1',
  '-6.2,53.5 -6.3,52.2 -9.8,51.6 -9.5,53.2 -8.4,54.4 -7.3,55.3 -5.6,54.6', '-22.7,64 -18.5,63.4 -14.5,64.5 -14.7,66 -18,66.1 -22.4,66.4 -24,65.5',
  '8.4,39 9.6,39.2 9.7,41 9.4,42.9 8.6,42.3 8.2,40.8', '12.5,37.7 15.1,36.7 15.6,38.2 13,38.1', '23.6,35.2 26.3,35 26.2,35.4 24,35.7', '32.3,34.7 34,34.9 34.5,35.6 33,35.4',
  '11,79 16,76.7 21,78.5 25,80 18,80', '51.5,71.5 55,70.6 57.5,71 56,73.5 62,75.5 68,76.8 60,76.2 55,74.5',
  // Inseln Asiens
  '130,31.3 131.4,31.5 132,33.5 135.2,33.6 137,34.6 139.8,35 140.8,35.7 141.9,39.5 141.4,41.4 140,41.2 139.8,39 137,37 135.9,35.6 132.5,35.4 130.8,34.2 129.7,33', '140,42 141.2,42.5 143.2,42 145.5,43.3 144.5,44 142,45.4 141.5,43.3',
  '142,46.2 143.5,49 143.2,52 142.6,54.2 142,51', '120.2,23 121,22 121.9,25 121,25', '108.7,19.2 109.6,18.2 111,19.7 110,20.1', '120.3,16 120.7,18.5 122.2,18.4 121.6,16 124,13 121,13.7', '122,7 125.4,5.7 126.5,7.5 125.5,9.7 123.5,8.6', '122,10.5 123,9.2 125.7,11 124.5,12.5 122,11.8',
  '79.8,8 80.1,6.1 81.8,7 81.2,8.6 80,9.7', '95.3,5.6 98,4.2 101,2.2 104,-1 106,-3.2 105.8,-5.8 104,-5.5 101,-2.7 98.7,1.5', '105.2,-6.8 106.2,-6 110.8,-6.4 114.4,-7.8 114.4,-8.7 108,-7.8',
  '109,1.5 111.3,2.7 113,3.2 116.8,7 119.2,5.2 117.6,3 118.8,1 117.4,-.5 116.2,-4 114.5,-4.1 110.2,-2.9 109,0', '119.5,-5.5 120.4,-5.6 120.5,-3 122.5,-5 122.3,-3.5 121.5,-1.9 123.3,-.9 120.5,-1 120.2,.4 125,1.6 121,1.2 119.7,.2 119,-3',
  '115,-8.2 119,-8.2 123,-8.3 127,-8.4 124.5,-10.1 123.5,-10.3 125,-9.1 119,-9', '131,-.8 134,-.8 135,-3.3 138,-1.7 144.5,-3.8 147.8,-6 147,-6.8 150.8,-10.3 147,-9.5 144,-7.7 142.5,-9.2 139,-8.1 138,-5.5 133,-4 132,-2.8', '148.5,-5.7 152,-4.3 152,-5.4 150,-6.3',
  // Australien, Neuseeland
  '113.7,-22.5 114.2,-26.5 115.7,-31.7 115.1,-34.2 118,-35 123.5,-33.9 129,-31.7 131.5,-31.5 135,-34.8 137.5,-33 138.2,-35.6 140.5,-38 143.7,-38.8 146.4,-39.1 150,-37.4 151.3,-33.5 153.2,-30 153.3,-26 151,-23.5 149,-20.3 146.2,-18.8 145.4,-15.5 143.6,-14.3 142.5,-10.8 141.6,-13.5 140.8,-17.4 139,-17.4 135.5,-15 136.8,-12.2 132.5,-11.4 130.5,-12.7 129,-15 126,-14 122.2,-17.5 121.2,-19.6 117,-20.7',
  '144.7,-40.8 148.2,-40.9 147.9,-43 146,-43.5', '172.7,-34.5 175.5,-36.5 178.3,-37.7 177,-39.4 175.3,-41.6 173.9,-39.3 174.8,-37.8', '172.7,-40.6 174.2,-41.6 172.8,-43.8 170.7,-45.9 168.4,-46.6 166.5,-45.9 170.5,-43',
  // Nordamerika, Grönland, Karibik
  '-168,65.6 -166.5,68.3 -163,69.5 -156.5,71.3 -150,70.5 -141,69.6 -135,69 -128,70 -124,69.5 -115,68 -108,68 -101,67.8 -95,68 -94,71.5 -92,69.5 -90,68.6 -86,68 -82,69.5 -82,67 -87,64.5 -94,61 -94.5,58.8 -92.5,57 -88,56.5 -82.3,55.2 -82,53 -80,51.2 -78.8,52.5 -79.5,54.7 -77,57 -78.5,58.8 -77.5,62.4 -73.5,62.2 -70,61 -69.5,59 -67,58.3 -64.5,60.3 -62,57.8 -60,55 -56,52.5 -58.5,51.2 -66,50.2 -69,48.5 -65,49.2 -64.5,47.5 -61,45.6 -65.5,43.5 -66.5,45 -70,43.8 -70.7,42 -70,41.7 -74,40.6 -75.5,38.5 -76,36.8 -75.7,35.3 -78,33.9 -81.2,31.7 -81.4,30.2 -80.1,26.8 -80.6,25.2 -81.8,26.2 -82.8,28 -84,30 -88,30.3 -89.5,29.2 -94,29.6 -97.3,27.5 -97.6,24.5 -97.3,21 -95.8,18.8 -94.3,18.2 -91.5,18.6 -90.4,21 -87,21.5 -88,18.3 -88.3,15.8 -84,15.8 -83.3,14.8 -83.7,11 -82,9 -79.5,9.5 -77.4,8.6 -78,7.4 -80.4,7.4 -83,8.3 -85.7,10 -87.5,13 -91.5,14 -94.5,16.2 -97,15.8 -101.5,17.6 -105.5,20.3 -105.5,22.5 -109.3,25.7 -112.5,29.6 -114.7,31.7 -113,28.5 -111,25.5 -109.5,23.1 -112,24.8 -115,28 -117.1,32.5 -120.6,34.5 -122.5,37.5 -124.3,40.4 -124,46 -124.6,48.3 -122.8,49 -128,51.5 -130.5,54.5 -135,58.5 -139.5,59.7 -146,60.7 -151.5,59.3 -151,61 -154,59 -158.5,56.2 -163,54.8 -160,56 -157.5,58.7 -162,58.7 -165,61 -164.5,63 -161,64.4 -166,64.5',
  '-61.5,66.6 -65,62.8 -72,64 -78,64.5 -73,66.5 -73,68.3 -79,70 -89,71 -89,73.5 -80,73.7 -72,71.5 -67,69', '-117,70 -105,69 -101.5,70 -105,73 -115,73.3', '-125.5,72 -121,71.2 -116,73 -123,74.3', '-90,77 -80,76.3 -75,78.5 -62,82.5 -75,83 -90,81.5 -95,80.5', '-96,75 -80,74.6 -81,75.6 -95,76.5', '-102,72 -96,72 -96,73.8 -101,73.5', '-87,65.5 -81,64 -84,63 -87,63.6', '-59.3,47.7 -53,46.7 -53.2,48.7 -55.7,51.5 -57.3,50.7', '-128,50.7 -125.3,50.1 -123.5,48.4 -125,48.8',
  '-73,78.2 -68,76 -58,75.5 -54.5,71 -51,69 -53.5,66.5 -51.5,63.5 -48,61 -43.5,60 -42,62.5 -39.5,65.5 -32,68 -24,70 -21.5,72 -19,76 -17,80 -12,81.5 -30,83.5 -45,82.5 -60,82 -66,80',
  '-84.8,21.9 -82.5,23 -79.5,22.8 -74.3,20.2 -77.7,19.9 -78.5,21.5', '-74.4,18.4 -72.8,19.9 -69.9,19.7 -68.4,18.5 -71.5,17.7', '-78.3,18.1 -76.2,17.8 -76.8,18.5', '-67.2,17.9 -65.7,18 -65.8,18.5 -67.2,18.5', '-156.1,20.2 -154.9,19.6 -155.7,18.9',
  // Südamerika, Falkland, Antarktis
  '-77.4,8.6 -75.5,10.7 -72,12.1 -71.5,11 -70,12 -68,10.6 -62,10.7 -60.5,8.5 -57,6 -51.7,4.2 -50,.8 -48,-.8 -44.3,-2.6 -40,-2.9 -35.3,-5.2 -34.9,-8 -37,-11 -39,-13.5 -39.2,-17.8 -41,-21.9 -44.5,-23.1 -48.5,-25.8 -48.7,-28.5 -52,-33 -54.9,-34.9 -58.2,-34 -57,-36.3 -57.6,-38.1 -62,-38.9 -62.5,-41 -65,-41 -64,-42.6 -65.5,-45 -67.5,-46.3 -65.8,-47.8 -69,-50.8 -68.4,-52.4 -65.2,-54.7 -70,-55.3 -74,-52.5 -75.5,-48.5 -74.3,-44 -73.6,-39.5 -71.6,-33 -71.3,-29 -70.2,-20 -70.4,-18.3 -76.2,-14 -79,-8.2 -81.2,-5.5 -80,-3 -80.8,-1.5 -80,.8 -78,2.5 -77.3,4.5 -77.5,7',
  '-61,-51.9 -58,-51.4 -59,-52.3', '-180,-90 -180,-78.5 -158,-77.5 -145,-75.5 -130,-74 -102,-73 -85,-73.2 -75,-72.5 -68,-69 -64,-65.5 -57,-63.3 -60,-66 -62,-70 -61,-74.5 -75,-78 -60,-80.5 -40,-78 -27,-76 -12,-71.3 10,-70 30,-69 45,-67.5 55,-66 70,-68.5 80,-67.5 95,-66.5 115,-66.5 135,-66 150,-68.5 165,-71 165,-78 180,-78.5 180,-90'
];
// Wasser im Land: Schwarzes und Kaspisches Meer, Große Seen, Victoriasee
const WASSER = ['28,43.5 28.5,41.5 31,41.2 35,42 38,41 41.5,41.6 41.3,42.8 38.5,44.4 37,45 39,47 35,46.3 35.5,45.2 33.7,44.5 32.7,46 30.7,46.4 29.7,45.2', '47,45 47.6,43 49.5,40.5 49,38.2 51.5,36.8 54,37 53.5,39.5 53,41 52.5,42 51,44 53,45.3 53,46.8 50,46.6',
  '-92,46.7 -89,48.5 -85,47.5 -84.6,46.5 -88,46.8', '-87.8,42 -88,44 -86,46 -85,45.5 -86.3,43.5 -86.7,41.8', '-84,46 -81,45.8 -80,44.6 -81.7,43.3 -83.5,44.5', '32,.3 34,.3 33.7,-2.3 32,-2.5'];
const GRAD = Math.PI / 180, klemme = (x, a, b) => Math.min(b, Math.max(a, x)), weich = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// Landpunkte: gleichmäßig über die Kugel (je Breite so viele, wie dort hinpassen)
function landPunkte(abstand) {
  const B = 1440, H = 720, c = document.createElement('canvas'); c.width = B; c.height = H; const x = c.getContext('2d', { willReadFrequently: true });
  const male = (liste, farbe) => { x.fillStyle = farbe; for (const zug of liste) { x.beginPath(); zug.split(' ').forEach((p, i) => { const [l, b] = p.split(','); x[i ? 'lineTo' : 'moveTo']((+l + 180) * 4, (90 - b) * 4); }); x.closePath(); x.fill(); } };
  male(LAND, '#fff'); male(WASSER, '#000');
  const d = x.getImageData(0, 0, B, H).data, aus = [];
  for (let b = -84; b <= 84; b += abstand) {
    const n = Math.max(1, Math.round(360 * Math.cos(b * GRAD) / abstand)), reihe = Math.round((b + 84) / abstand) % 2;
    for (let i = 0; i < n; i++) { const l = -180 + 360 * (i + reihe / 2) / n; if (d[(klemme(Math.floor((90 - b) * 4), 0, H - 1) * B + klemme(Math.floor((l + 180) * 4), 0, B - 1)) * 4] > 127) aus.push(l, b); }
  }
  return aus;
}

// orte: [{ name, land, laenge, breite }]. an: { ruhig, beiTipp(nr), beiGriff(), beiFehler() }
export function welt(THREE, buehne, orte, an) {
  const ruhig = !!an.ruhig, V3 = THREE.Vector3;
  const wo = (l, b, r) => new V3(Math.cos(b * GRAD) * Math.sin(l * GRAD) * r, Math.sin(b * GRAD) * r, Math.cos(b * GRAD) * Math.cos(l * GRAD) * r);
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.setClearColor(0, 0); const flaeche = R.domElement; flaeche.className = 'wl-3d'; buehne.append(flaeche);
  const szene = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(30, 1, .1, 60), kugel = new THREE.Group(); szene.add(kugel);
  const uhr = { value: 0 }, dreist = [];
  const stoff = (o) => { const m = new THREE.ShaderMaterial(o); dreist.push(m); return m; }, form = (g) => { dreist.push(g); return g; };
  // Meer: dunkel, zum Rand heller
  kugel.add(new THREE.Mesh(form(new THREE.SphereGeometry(1, 96, 64)), stoff({
    vertexShader: 'varying vec3 n, b; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); b = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 n, b; void main(){ vec3 N = normalize(n); float r = 1. - max(dot(N, normalize(b)), 0.), l = max(dot(N, normalize(vec3(-.45, .6, .65))), 0.); vec3 c = mix(vec3(.022, .036, .042), vec3(.055, .095, .108), l) + vec3(.30, .47, .47) * pow(r, 3.2) * (.35 + .65 * l); gl_FragColor = vec4(c, 1.); }' })));
  // Schein um die Kugel
  const schein = new THREE.Mesh(form(new THREE.SphereGeometry(1.17, 64, 48)), stoff({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 n, b; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); b = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 n, b; void main(){ vec3 N = normalize(n); float r = max(-dot(N, normalize(b)), 0.), l = .45 + .55 * max(dot(N, normalize(vec3(-.45, .6, .3))), 0.); float a = clamp(pow(r, 3.4) * l * 1.9, 0., 1.); gl_FragColor = vec4(vec3(.58, .92, .91), a); }'   /* nur so deckend wie hell: sonst liegt ein schwarzer Ring auf dem Grund */ }));
  szene.add(schein);
  // Land
  const abstand = .92, land = landPunkte(abstand), N = land.length / 2, ort = new Float32Array(N * 12), ecke = new Float32Array(N * 8), gold = new Float32Array(N * 8), index = new Uint32Array(N * 6);
  const mitten = orte.map((o) => wo(o.laenge, o.breite, 1)), oben = new V3(0, 1, 0), t1 = new V3(), t2 = new V3(), q = new V3(), g = abstand * GRAD * .40, E = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let i = 0; i < N; i++) {
    const m = wo(land[2 * i], land[2 * i + 1], 1.002); t1.crossVectors(oben, m).normalize(); t2.crossVectors(m, t1).normalize();
    let nah = 9; for (const o of mitten) nah = Math.min(nah, m.angleTo(o));
    E.forEach(([a, b], k) => { q.copy(m).addScaledVector(t1, a * g).addScaledVector(t2, b * g); const j = i * 4 + k; ort.set([q.x, q.y, q.z], j * 3); ecke.set([a, b], j * 2); gold.set([nah, (Math.sin(i * 12.9898) * 43758.5453) % 1], j * 2); });
    index.set([0, 1, 2, 0, 2, 3].map((k) => i * 4 + k), i * 6);
  }
  const lg = form(new THREE.BufferGeometry()); lg.setAttribute('position', new THREE.BufferAttribute(ort, 3)); lg.setAttribute('ecke', new THREE.BufferAttribute(ecke, 2)); lg.setAttribute('gold', new THREE.BufferAttribute(gold, 2)); lg.setIndex(new THREE.BufferAttribute(index, 1));
  kugel.add(new THREE.Mesh(lg, stoff({ transparent: true, depthWrite: false, uniforms: { uhr, welle: { value: ruhig ? 0 : 1 } },
    vertexShader: `attribute vec2 ecke, gold; uniform float uhr, welle; varying vec2 e; varying vec4 f;
      void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); vec3 n = normalize(normalMatrix * position); float v = dot(n, normalize(-p.xyz)), l = max(dot(n, normalize(vec3(-.45, .6, .65))), 0.);
      float nah = 1. - smoothstep(.05, .30, gold.x), weg = fract(uhr * .11) * 2.6, ring = welle * exp(-pow((gold.x - weg) * 11., 2.)) * (1. - weg / 2.6);
      vec3 c = mix(vec3(.50, .64, .63), vec3(.93, .98, .96), l * .85 + .1 * gold.y); c = mix(c, vec3(1., .80, .42), clamp(nah * .85 + ring * .9, 0., 1.));
      e = ecke; f = vec4(c, smoothstep(.02, .42, v) * (.62 + .38 * l + ring * .5 + nah * .3)); gl_Position = v < 0. ? vec4(2., 2., 2., 1.) : projectionMatrix * p; }`,
    fragmentShader: 'varying vec2 e; varying vec4 f; void main(){ float r = length(e), w = fwidth(r); gl_FragColor = vec4(f.rgb, f.a * (1. - smoothstep(.86 - w, .86 + w, r))); }' })));
  // Standorte: goldener Kern, zwei Ringe, die sich ausbreiten
  const ringForm = form(new THREE.PlaneGeometry(2, 2)), nadeln = orte.map((o) => {
    const m = new THREE.Mesh(ringForm, stoff({ transparent: true, depthWrite: false, uniforms: { uhr, ruhig: { value: ruhig ? 1 : 0 } }, vertexShader: 'varying vec2 u; void main(){ u = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 u; uniform float uhr, ruhig; float reif(float r, float t){ return exp(-pow((r - .2 - .75 * t) * 26., 2.)) * (1. - t); }
        void main(){ float r = length(u), w = fwidth(r), t = uhr * .5, kern = 1. - smoothstep(.17 - w, .17 + w, r), rand = 1. - smoothstep(.235 - w, .235 + w, r), wellen = mix(reif(r, fract(t)) + reif(r, fract(t + .5)), exp(-pow((r - .55) * 26., 2.)) * .7, ruhig), s = exp(-r * r * 9.) * .5;
        vec3 c = mix(vec3(1., .77, .36), vec3(1., .96, .86), kern); float a = clamp(max(rand, max(kern, wellen)) + s, 0., 1.) * (1. - smoothstep(.93, 1., r)); if (rand > .5 && kern < .5) c = vec3(.72, .48, .12); gl_FragColor = vec4(c, a); }` }));
    m.position.copy(wo(o.laenge, o.breite, 1.006)); m.lookAt(m.position.clone().multiplyScalar(2)); m.renderOrder = 3; kugel.add(m); return m;
  });
  // Sterne
  const st = new Float32Array(1500); for (let i = 0; i < 500; i++) { const z = 2 * ((i * .618034) % 1) - 1, a = i * 2.399963 + Math.sin(i * 7.1), r = Math.sqrt(1 - z * z); st.set([r * Math.cos(a) * 24, z * 24, -Math.abs(r * Math.sin(a)) * 24 - 4], i * 3); }
  const sg = form(new THREE.BufferGeometry()); sg.setAttribute('position', new THREE.BufferAttribute(st, 3)); const sternStoff = new THREE.PointsMaterial({ color: 0xcfe0de, size: 1.6, sizeAttenuation: false, transparent: true, opacity: .55, depthWrite: false }); dreist.push(sternStoff);
  const sterne = new THREE.Points(sg, sternStoff); sterne.visible = !an.ohneSterne; szene.add(sterne);

  // Blick: Länge und Breite in der Mitte, Nähe 1 = ganze Kugel
  const NAH = [.8, 3.4]; let lam = -48, phi = 16, nah = .86, vl = 0, vb = 0, flug = null, griff = 0, kopfRand = 0, fussRand = 0, b = 1, hh = 1, radius = 1, dichte = 1, raf = 0, zuletzt = 0, offen = true, sichtbar = true, unruhig = true, start = performance.now(), langsam = 0, bilder = 0, ziel = 0;   // ziel: wohin das Mausrad will, die Kugel gleitet dorthin
  const zeiger = new Map(); let spreiz = 0, weg = 0, tippAn = null, letzteTat = -1e9;
  function masse() {
    const r = buehne.getBoundingClientRect(); b = Math.max(1, r.width); hh = Math.max(1, r.height);
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * dichte); R.setSize(b, hh, false); kamera.aspect = b / hh;
    const frei = Math.max(120, hh - kopfRand - fussRand), mass = Math.min(b * .92, frei * .94);   // so groß darf die Kugel sein
    radius = mass / 2; kamera.setViewOffset(b, hh, 0, (fussRand - kopfRand) / 2, b, hh); weck();
  }
  const abstandVon = () => { const f = Math.tan(15 * GRAD), y = radius * nah / (hh / 2); return Math.sqrt(1 + 1 / (f * f * y * y)); };   // Entfernung, bei der die Kugel genau so groß erscheint
  function weck() { unruhig = true; if (!raf && offen && sichtbar && !document.hidden) { zuletzt = performance.now(); raf = requestAnimationFrame(bild); } }
  const p = new V3();
  function bild(jetzt) {
    raf = 0; if (!offen) return; const dt = Math.min(.05, Math.max(0, (jetzt - zuletzt) / 1000)), roh = jetzt - zuletzt; zuletzt = jetzt; uhr.value = (jetzt - start) / 1000;
    if (ziel) { nah += (ziel - nah) * (1 - Math.exp(-dt * 12)); if (Math.abs(ziel - nah) < .002) { nah = ziel; ziel = 0; } }
    if (flug) {
      flug.t = Math.min(1, flug.t + Math.min(.25, Math.max(0, roh / 1000)) / flug.dauer); const w = weich(flug.t), bogen = Math.sin(Math.PI * w) * flug.hub;
      lam = flug.l0 + flug.dl * w; phi = flug.b0 + (flug.b1 - flug.b0) * w; nah = flug.n0 + (flug.n1 - flug.n0) * w - bogen; if (flug.t >= 1) { const f = flug; flug = null; if (f.fertig) f.fertig(); }
    } else if (!griff) {
      lam += vl * dt; phi = klemme(phi + vb * dt, -80, 80); const br = Math.exp(-dt * 2.6); vl *= br; vb *= br;
      if (!ruhig && jetzt - letzteTat > 9000) { vl += (3.2 - vl) * Math.min(1, dt * 1.2); vb += ((14 - phi) * .12 - vb) * Math.min(1, dt); }   // lange nichts getan: dreht sich ruhig weiter
    }
    kugel.rotation.set(phi * GRAD, -lam * GRAD, 0); sterne.rotation.y = -lam * GRAD * .06; sterne.rotation.x = phi * GRAD * .06;
    kamera.position.set(0, 0, abstandVon()); kamera.updateMatrixWorld(); kugel.updateMatrixWorld();
    const gr = klemme(.066 / Math.pow(nah, .7), .026, .085); nadeln.forEach((m) => m.scale.setScalar(gr));
    R.render(szene, kamera);
    if (an.beiBild) an.beiBild(orte.map((o, i) => { p.copy(mitten[i]).applyMatrix4(kugel.matrixWorld); const vorn = p.dot(q.copy(kamera.position).sub(p).normalize()); p.project(kamera); return [(p.x + 1) / 2 * b, (1 - p.y) / 2 * hh, vorn]; }), nah);
    // zu langsam? Auflösung in zwei Schritten senken
    if (roh < 200 && ++bilder > 20) { langsam = langsam * .95 + (roh > 24 ? .05 : 0); if (langsam > .5 && dichte > .55) { dichte = dichte > .8 ? .75 : .5; bilder = 0; langsam = 0; masse(); } }
    const ruht = ruhig && !ziel && !flug && !griff && Math.abs(vl) < .05 && Math.abs(vb) < .05; unruhig = false;
    if (!ruht && !raf && sichtbar && !document.hidden) raf = requestAnimationFrame(bild);
  }
  const tat = () => { letzteTat = performance.now(); weck(); };
  // Finger, Stift, Maus: Der Punkt unter dem Finger geht mit. Zwei Finger: näher und weiter weg
  const pxGrad = () => 1 / (radius * nah * GRAD);
  const lage = () => { const a = [...zeiger.values()]; return a.length < 2 ? 0 : Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); };
  const ab = (e) => { if (e.button > 0) return; zeiger.set(e.pointerId, { x: e.clientX, y: e.clientY, t: e.timeStamp }); try { flaeche.setPointerCapture(e.pointerId); } catch (x) { /* nichts */ } griff = zeiger.size; spreiz = lage(); if (griff === 1) { weg = 0; tippAn = e.timeStamp; } else weg = 99; if (flug) flug = null; ziel = 0; vl = vb = 0; tat(); if (an.beiGriff) an.beiGriff(); };
  const zieh = (e) => { const z = zeiger.get(e.pointerId); if (!z) return; const dx = e.clientX - z.x, dy = e.clientY - z.y, dt = Math.max(1, e.timeStamp - z.t) / 1000; z.x = e.clientX; z.y = e.clientY; z.t = e.timeStamp; weg += Math.abs(dx) + Math.abs(dy);
    const teil = 1 / zeiger.size, k = pxGrad() * teil; lam -= dx * k / Math.max(.45, Math.cos(phi * GRAD)); phi = klemme(phi + dy * k, -80, 80);
    if (zeiger.size === 1) { const a = Math.min(1, dt * 18); vl += (klemme(-dx * k / dt, -260, 260) - vl) * a; vb += (klemme(dy * k / dt, -160, 160) - vb) * a; } else { const s = lage(); if (spreiz > 0 && s > 0) nah = klemme(nah * s / spreiz, NAH[0], NAH[1]); spreiz = s; vl = vb = 0; } tat(); };
  const los = (e) => { const z = zeiger.get(e.pointerId); if (!z) return; zeiger.delete(e.pointerId); griff = zeiger.size; spreiz = lage(); if (e.timeStamp - z.t > 90) vl = vb = 0; if (ruhig) vl = vb = 0; tat();
    if (e.type === 'pointerup' && !griff && weg < 8 && e.timeStamp - tippAn < 500) { const r = flaeche.getBoundingClientRect(); let best = -1, bd = 34; orte.forEach((o, i) => { p.copy(mitten[i]).applyMatrix4(kugel.matrixWorld); if (p.dot(kamera.position) < 1) return; p.project(kamera); const d = Math.hypot((p.x + 1) / 2 * b - (e.clientX - r.left), (1 - p.y) / 2 * hh - (e.clientY - r.top)); if (d < bd) { bd = d; best = i; } }); if (best >= 0 && an.beiTipp) an.beiTipp(best); } };
  const rad = (e) => { e.preventDefault(); if (flug) flug = null; ziel = klemme((ziel || nah) * Math.exp(-klemme(e.deltaY * (e.deltaMode ? 30 : 1), -120, 120) * (e.ctrlKey ? .012 : .0022)), NAH[0], NAH[1]); tat(); if (an.beiGriff) an.beiGriff(); };
  flaeche.addEventListener('pointerdown', ab); flaeche.addEventListener('pointermove', zieh); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) flaeche.addEventListener(n, los); buehne.addEventListener('wheel', rad, { passive: false });
  const sicht = () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else weck(); }; document.addEventListener('visibilitychange', sicht);
  const weg3d = (e) => { e.preventDefault(); if (offen && an.beiFehler) an.beiFehler(); }; flaeche.addEventListener('webglcontextlost', weg3d);
  const waechter = new ResizeObserver(masse); waechter.observe(buehne); masse();
  const api = {
    // zu einem Standort drehen, auf dem kürzesten Weg
    zu(nr, naehe, dauer, fertig) { const o = orte[nr]; let dl = ((o.laenge - lam) % 360 + 540) % 360 - 180; vl = vb = 0; ziel = 0; const weit = Math.hypot(dl, o.breite - phi); if (ruhig) { lam += dl; phi = o.breite; nah = naehe; tat(); if (fertig) fertig(); return; }
      flug = { l0: lam, dl, b0: phi, b1: o.breite, n0: nah, n1: naehe, t: 0, dauer: dauer || klemme(weit / 70, 1.1, 2.4), hub: Math.min(.5, weit / 260) * Math.min(nah, naehe) * .5, fertig }; tat(); },
    dreh(dl, db) { if (flug) flug = null; if (ruhig) { lam += dl * .5; phi = klemme(phi + db * .5, -80, 80); } else { vl += dl * 2.2; vb += db * 2.2; } tat(); },
    zoom(f) { if (flug) flug = null; ziel = klemme((ziel || nah) * f, NAH[0], NAH[1]); if (ruhig) { nah = ziel; ziel = 0; } tat(); },
    pause(ja) { sichtbar = !ja; if (ja) { cancelAnimationFrame(raf); raf = 0; } else { letzteTat = performance.now(); weck(); } },
    rand(o, u) { if (o === kopfRand && u === fussRand) return; kopfRand = o; fussRand = u; masse(); },
    stand: () => ({ lam: ((lam + 180) % 360 + 360) % 360 - 180, phi, nah, punkte: N, dichte }), bild: () => { bild(performance.now()); return flaeche.toDataURL('image/png'); },
    ende() { offen = false; cancelAnimationFrame(raf); waechter.disconnect(); document.removeEventListener('visibilitychange', sicht); buehne.removeEventListener('wheel', rad); dreist.forEach((d) => d.dispose()); R.dispose(); R.forceContextLoss(); flaeche.remove(); }
  };
  return api;
}
