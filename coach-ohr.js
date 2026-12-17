// Coach DK – frag mich, Teil OHR: versteht eine getippte oder erkannte Frage und findet die passende Antwort in der Bank.
// Browser-ES-Modul, ohne Netz (außer dem Laden der eigenen Bank-Datei), ohne Schlüssel, ohne Abhängigkeiten. Läuft auch in node.
//
// Aufruf:
//   import { ladeBank, findeAntwort } from './coach-ohr.js';
//   await ladeBank(new URL('./antworten-pilot.json', import.meta.url));   // oder ladeBank(bankObjekt)
//   const r = findeAntwort('wo spür ich das', 'kniebeuge');
// Ergebnis:
//   r.status     'treffer' | 'devin' | 'unbekannt'
//   r.sicher     0–1, wie sicher der Treffer ist (bei der Gesundheits-Sperre immer 1)
//   r.sicherheit 'normal' | 'devin'   (devin → nur die feste Antwort, Senden-Knopf zeigen)
//   r.fest       bei devin: 'std' | 'akut' | 'warn' | 'notfall' | 'krise' | 'essen', sonst null
//   r.antwort    der Text zum Sprechen (bei unbekannt null), r.zeigen (Grün/Rot/Linie/Phase oder null)
//   r.id, r.uebung, r.thema, r.grund ('sperre' | 'bank' | 'zu-unsicher'), r.ms
// Regel: Gesundheit, Schmerz und Unter-18 werden VOR allem anderen per Wortliste abgefangen (lieber einmal zu oft).

let B = null;   // vorbereitete Bank

// ---------- Text vorbereiten ----------
export function normalisiere(s) {
  return String(s || '').toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
    .replace(/[’'`´]/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}
const WENDUNG = [
  [/\b(zu|viel zu|echt zu|total zu) (schwer|hart|anstrengend)\b|\bschaff (das|es|die) nicht\b|\bpack (das|es) nicht\b/g, 'leichter'],
  [/\b(zu|viel zu|echt zu|total zu) (leicht|einfach)\b|\bnicht mehr (schwer|anstrengend)\b/g, 'schwerer'],
  [/\b(vor dem|vorm|vor|vorher vom) (training|gym|workout|sport)\b/g, 'vorher'], [/\b(nach dem|nachm|nach) (training|gym|workout|sport)\b/g, 'nachher'],
  [/\b(nur|wenig|kaum|schlecht|zu wenig) (\w+ ){0,2}(geschlafen|schlaf)\b/g, 'schlechtgeschlafen'], [/\blad\w* (\w+ ){0,3}hoch\b/g, 'einschicken'],
  [/\b(trainingsfreie?n?|freie?n?|pausen|erholungs) tage?\b/g, 'ruhetag'],
  [/\bhin und her\b/g, 'schwung'], [/\bwieviel/g, 'wie viel'],
  [/\bpro (kilo|kg|kilogramm)( (koerpergewicht|gewicht))?\b/g, 'menge'],
  [/\bt bar\b/g, 'tbar'], [/\bbird dog\b/g, 'birddog'], [/\bdead bug\b/g, 'deadbug']
];
function wendungen(n) { for (const [r, k] of WENDUNG) n = n.replace(r, k); return n; }

// Füllwörter: tragen keine Bedeutung für die Suche
const FUELL = new Set(('ich du er sie es wir ihr man mein meine meinen meinem meiner dein deine mir mich dir dich uns der die das den dem des ein eine einen einem einer ' +
  'und oder aber auch noch schon mal denn doch eben eigentlich also so ja nein ok okay nun geworden worden wurde wurden sein sei waere genau wirklich echt total mega trotzdem bitte danke hallo hey hi aeh aehm aehh hm hmm ne nee na ' +
  'is ist sind bin bist war hab habe hast hat haben hatte wird werden wuerde kann koennen kannst koennte soll sollte sollen muss muessen musst darf darfst ' +
  'zu zum zur im in an am auf aus mit fuer von vom bei beim nach vor dann wenn weil dass da hier jetzt gerade grad gleich mache mach machen macht tun tu tut ' +
  'wie was warum wieso weshalb heisst bedeutet gibt geht gehts denn sowas etwas bisschen bissl irgendwie coach dk devin bro digga alter').split(' '));

// Wörter, die in Antworten oft stehen, aber nichts über das Thema sagen
const ANTWORT_FUELL = new Set(('nicht kein keine keinen nimm nimmst immer dabei dann damit sonst lieber erst wieder jede jeden jeder jedes ganz sehr viel mehr weniger gut besser ' +
  'bleib bleibt bleiben lass lasst sich sein seine dein deinen deiner deinem deine wird kommt kommen geht gehen zeigt zeigen etwa rund oft nur alle allem beide beiden ' +
  'diese dieser diesem diesen dieses einmal zweimal statt also nie leicht gleich langsam sauber richtig wichtig reicht reichen').split(' '));

// Umgangssprache und Synonyme auf ein Wort bringen (vor dem Kürzen)
const SYN = [
  [/^(wdhs?|reps?|wiederholung\w*)$/, 'wiederholung'], [/^(sets?|saetze|satzes)$/, 'satz'], [/^(kilos?|kg|gewichte?n?)$/, 'gewicht'],
  [/^(squats?|kniebeugen)$/, 'kniebeuge'], [/^(hintern|gesaess|popo|glutes?|arsch|po)$/, 'po'], [/^(core|rumpfs?)$/, 'rumpf'],
  [/^(proteins?|proteine|eiweisse?s?)$/, 'eiweiss'], [/^(fitnessstudio|studio|gym|fitness)$/, 'gym'],
  [/^(merk\w*|fuehl\w*|spuer\w*|brennt|brennen)$/, 'spueren'], [/^(trainier\w*|training\w*|workouts?)$/, 'training'],
  [/^(atm\w*|ausatm\w*|einatm\w*|luft)$/, 'atmen'], [/^(pausen?|ruhe|rest|erholung)$/, 'pause'], [/^(trainingsfrei\w*|pausentag\w*|restday|ruhetage?n?|freie?n?)$/, 'ruhetag'], [/^(shakes?|pulver|eiweisspulver|proteinpulver|proteinshakes?|eiweissshakes?|wheys?)$/, 'pulver'], [/^(hochlad\w*|einschick\w*|upload\w*)$/, 'einschicken'], [/^(kurzhantel\w*|hanteln|kh|dumbbells?)$/, 'hantel'],
  [/^(langhantel\w*|stange|barbell)$/, 'langhantel'], [/^(geraet\w*|maschinen)$/, 'maschine'], [/^(raenge|rank\w*|raengen)$/, 'rang'],
  [/^(punkt|xp)$/, 'punkte'], [/^(laufen|lauf|joggen|jogge|run|rennen|gelaufen)$/, 'laufen'], [/^(bildschirmfoto|screenshots?|foto)$/, 'screenshot'],
  [/^(tiefe|tiefer|runter)$/, 'tief'], [/^(fehlern|falsch)$/, 'fehler'], [/^(einfacher\w*|leichter\w*|leichtere\w*)$/, 'leichter'],
  [/^(schwerer\w*|haerter\w*)$/, 'schwerer'], [/^(ersatz|ersetzen|statt|anstatt|stattdessen|alternativen?)$/, 'alternative'],
  [/^(muskelkata|kater)$/, 'muskelkater'], [/^(ellenbogen|ellbogen|ellbogens)$/, 'ellbogen'], [/^(fuesse|fuss|fuessen|fues)$/, 'fuss'],
  [/^(aus)?tausch\w*$/, 'tauschen'], [/^(bringen|bringt|bringts|bringe|nuetzt|nutzt|nutzen|nuetzen)$/, 'wofuer'],
  [/^(schwing\w*|schwung\w*|schaukel\w*|schwank\w*|wipp\w*)$/, 'schwung'],
  [/^(hocke|hock|hocken)$/, 'tief'], [/^(becken)$/, 'huefte'], [/^(haeng\w*|sack\w*|durchhaeng\w*)$/, 'sackt'], [/^(guck\w*|schau(?!kel)\w*|blick\w*|seh\w*|kopf|nacken)$/, 'kopf'],
  [/^(wohin|woher)$/, 'wo'], [/^(kny|knien?)$/, 'knie'], [/^(versen|ferse|fersen)$/, 'ferse'], [/^(plank\w*|planke|plenk\w*|unterarmstuetz)$/, 'plank'],
  [/^(schwer)$/, 'schwer'], [/^(leicht)$/, 'leicht']
];
function kanon(w) { for (const [r, k] of SYN) if (r.test(w)) return k; return w; }
// Endungen kürzen, aber nie unter 5 Buchstaben bei langen Endungen (sonst wird „schwer“ zu „schw“)
const ENDUNG = [['ungen', 4], ['ung', 4], ['ern', 5], ['en', 5], ['er', 5], ['es', 5], ['em', 5], ['e', 4], ['n', 4], ['s', 4], ['t', 5]];
function kuerze(w) {
  for (const [e, min] of ENDUNG) if (w.length - e.length >= min && w.endsWith(e)) return w.slice(0, -e.length);
  return w;
}
// Steigerungsformen bleiben ganz: sonst wird „schwerer“ (Übung schwerer machen) zu „schwer“ (welches Gewicht)
const GANZ = new Set(['schwerer', 'leichter']);
const wort = (w) => { const k = kanon(w); return GANZ.has(k) ? k : kuerze(k); };

// Kölner Phonetik (für Hörfehler wie „seid heben“, „hacken schmitt“, „plenk“)
function phon(w) {
  const s = w.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u').replace(/[^a-z]/g, '');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i], v = s[i - 1] || '', n = s[i + 1] || '';
    let k = '';
    if ('aeijouy'.includes(c)) k = '0';
    else if (c === 'h') k = '';
    else if (c === 'b') k = '1';
    else if (c === 'p') k = n === 'h' ? '3' : '1';
    else if (c === 'd' || c === 't') k = 'csz'.includes(n) ? '8' : '2';
    else if ('fvw'.includes(c)) k = '3';
    else if ('gkq'.includes(c)) k = '4';
    else if (c === 'c') k = (i === 0 ? 'ahkloqrux'.includes(n) : 'ahkoqux'.includes(n) && !'sz'.includes(v)) ? '4' : '8';
    else if (c === 'x') k = 'ckq'.includes(v) ? '8' : '48';
    else if (c === 'l') k = '5';
    else if (c === 'm' || c === 'n') k = '6';
    else if (c === 'r') k = '7';
    else if (c === 's' || c === 'z') k = '8';
    out += k;
  }
  let r = '';
  for (const ch of out) if (ch !== r[r.length - 1]) r += ch;
  return r[0] + r.slice(1).replace(/0/g, '');
}

// Levenshtein mit Grenze (gibt grenze+1 zurück, wenn größer)
// Buchstaben eines Worts als Bitmuster: Unterscheiden sich mehr als 2 × grenze Buchstaben, ist der Abstand sicher größer als grenze (spart die Rechnung, gleiches Ergebnis)
const maske = (w) => { let m = 0; for (let i = 0; i < w.length; i++) m |= 1 << (w.charCodeAt(i) & 31); return m; };
const bits = (x) => { let n = 0; while (x) { x &= x - 1; n++; } return n; };
function lev(a, b, grenze) {
  if (Math.abs(a.length - b.length) > grenze) return grenze + 1;
  if (a === b) return 0;
  if (grenze === 0 || bits(maske(a) ^ maske(b)) > 2 * grenze) return grenze + 1;
  let vorvor = null, vor = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let min = i;
    for (let j = 1; j <= b.length; j++) {
      let x = Math.min(vor[j] + 1, cur[j - 1] + 1, vor[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (vorvor && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) x = Math.min(x, vorvor[j - 2] + 1);
      cur.push(x); if (x < min) min = x;
    }
    if (min > grenze) return grenze + 1;
    vorvor = vor; vor = cur;
  }
  return vor[b.length];
}

// Ähnlichkeit zweier gekürzter Wörter (0–1)
const GEGEN = new Set(['schwer|schwerer', 'schwerer|schwer', 'leicht|leichter', 'leichter|leicht']);
function wortAehnlich(a, b, pa, pb) {
  if (a === b) return 1;
  if (GEGEN.has(a + '|' + b)) return 0;
  const kurz = Math.min(a.length, b.length), lang = Math.max(a.length, b.length);
  let s = 0;
  if (kurz >= 5 && kurz / lang >= 0.6 && (a.startsWith(b) || b.startsWith(a))) s = 0.8;
  if (lang >= 5 && (lang >= 7 || a[0] === b[0])) {
    const g = lang >= 8 ? 2 : 1, d = lev(a, b, g);
    if (d <= g) s = Math.max(s, d === 1 ? 0.85 : 0.7);
  }
  if (lang >= 6 && pa && pa === pb && a[0] === b[0] && lev(a, b, 3) <= 3) s = Math.max(s, 0.75);
  return s;
}

// ---------- Gesundheits-Sperre (vor allem anderen) ----------
const ZAHL_U18 = '(?:1[0-7]|zehn|elf|zwoelf|dreizehn|vierzehn|fuenfzehn|sechzehn|siebzehn)';
const KOERPER = '(knie|kniekehle|leiste|huefte|ruecken|kreuz|schulter|brust|ellbogen|ellenbogen|handgelenk|nacken|lende|steiss|sehne|gelenk|bein|wade|zeh)';
const KOERPER2 = '(' + KOERPER.slice(1, -1) + '|arm|arme|hand|haende|fuss|fuesse|knoechel|sprunggelenk|oberschenkel|unterarm|oberarm|finger|daumen|kopf|bauch|hals|kiefer|schienbein|achillessehne)';
const KOERPER3 = '(' + KOERPER2.slice(1, -1) + '|bauchi|ohr|ohren|auge|augen|zahn|zaehne|steissbein|herz|lunge)';   // Körperteil + Beschwerde (07.12. ~05:45)
const SPERRE = [
  /schmerz|\bweh\b|wehtu|\btut (so |voll |total |echt |mega )?weh|sticht|stech(?!nik)|zwick|\btaub|kribbel|schwindel|schwindlig|schwarz vor (den )?augen/,
  /ohnmacht|ohnmaecht|umkipp|umgekippt|keine luft|kaum luft|schlecht luft|atemnot|luftnot|druck auf (der )?brust|brust drueckt|enge in der brust|herz|puls geht nicht/,
  /fieber|erkaelt|\bkrank|grippe|corona|covid|medikament|tablette|ibuprofen|aspirin|antibiotik|blutdruck|diabet|insulin|unterzucker|asthma|\basma\b/,
  /schwanger|geburt|entbindung|\bstille\b|\bstillen\b|stillzeit|essstoer|erbrech|kotz|\buebel|uebergeben|bandscheib|meniskus|kreuzband|\bop\b|operation|operiert/,
  /verletz|gezerrt|zerrung|umgeknickt|knack|gerissen|\briss\b|arthrose|rheuma|kreatin|creatin|booster|koffein|pre ?workout|supplement|nahrungsergaenzung|vitamin|magnesium/,
  /testo|steroid|anabolika|sarms|doping|spritze|abnehm|kalorie|kcal|\bdiaet|zunehm|zu duenn|zu dick|bin (viel )?(zu )?fett|zu fett|fasten|\bnehm\w* (\w+ ){0,4}(ab|zu)\b/,
  /periode (ist |kommt |bleibt )?(aus|weg|nicht)|ausgeblieben|regel (ist |bleibt )?(aus|weg)|zyklus weg|meine tage (sind )?weg|regelschmerz|depress|panik|psychisch/,
  /suizid|selbstmord|umbringen|antun|\britz|sterben|nicht mehr leben|keinen sinn mehr|ich kann nicht mehr\b(?! (als|weiter|hoch))|angst vor(m| dem) essen|hasse meinen koerper/,
  /schlaftablett|schlafstoer|urin|pipi|skoliose|epilep|hexenschuss|ischias|achilles|entzuend|krampf\b|kraempf|bewusstlos|reagiert nich|zusammengebroch/,
  /(an|auf|gegen) den (kopf|kopp)|kopf angeschlagen|kopfweh|hitzschlag|ueberhitz|osteoporose|krebs|chemo|leistenbruch|nabelbruch|hernie|\bbruch\b|gewicht machen|abkochen/,
  /\barzt|aerztin|physio|\breha\b|behinder|\bgips\b|\bbmi\b|uebergewicht|untergewicht|darf ich (mit|trotz|bei)\b|hormon|\bpille\b|gelenk(e|en)? (tut|tun)|ausgekugelt|rausgesprungen/,
  // Wendungen aus den devin-Fragen der Bank verallgemeinert (07.12.): Ziehen/Drücken am Körper, Kreislauf, Essen, Alter, Vorerkrankung
  new RegExp('\\bzieh\\w*\\b.{0,30}\\b(komisch|stark|unangenehm|seltsam|heftig|doll|krass|fies|schlimm)|\\b(komisch|seltsam|heftig|fies|schlimm|irgendwas)\\w*\\b.{0,20}\\bzieht|' +
    `\\b${KOERPER}\\w*\\b.{0,25}\\b(zieht|ziehts|drueckt)\\b(?! man)|\\b(zieht|ziehts|drueckt)\\b(?! man).{0,25}\\b${KOERPER}|drueck\\w*\\b.{0,20}\\bunangenehm|unangenehm\\w*\\b.{0,20}\\bdrueck`),
  /anzutun|verriss|verrenk|verdreht|verhob|verheb|ausgerenkt|verstauch|gestaucht|prellung|bluterguss|blauer fleck|blutverduenn|verduenner|kortison|cortison|\bmedizin\b|\bpillen\b|nicht (mehr )?(richtig )?atmen|atmet (nicht|komisch|kaum)|atme (schwer|komisch)|(auf|an|gegen) (den|meinen|dem|die) (fuss|fuesse|zeh\w*|kopf|maschine|stange) (gefallen|geknallt|geschlagen|gestossen|bekommen)|geknallt|gestossen/,
  /mir ist (so |total |voll |ganz |echt )?(schlecht|komisch|heiss|duselig|schummrig|uebel)|kreislauf|platzt (\w+ ){0,3}kopf|kopf (glueht|platzt|droehnt)|durcheinander|verkrampf\w* sich|seitenstich|schnupfen|husten|magen ?darm|vorerkrank|bluthochdruck|hochdruck/,
  /impingement|gereizt|knochenschwund|bruechig|verschliss|omega|\bbcaa|kaffee|rueckbildung|baby|schnarch|nicht (mehr )?(richtig )?schlafen|wach (\w+ ){0,2}nacht\w* auf|geschwollen|ist (ganz )?dick\b|nicht mehr (richtig )?strecken|was ernstes|nur muskelkater|muskelkater oder/,
  /kaum (noch )?(was|etwas) ess|ess\w* kaum|essw* kaum|kein essen erlaub|ess\w* heimlich|schaem|spiegel nicht|mag mich (selbst )?nicht|fuehl\w* (mich )?(\w+ ){0,3}leer|anders aussehen|duenner|gewichtsklasse|mein gewicht normal|zu schwer fuer mein|periode (\w+ ){0,3}(nicht|aus|weg|seit)|keine (regel|periode|tage) mehr|regel mehr/,
  new RegExp(`\\b(fett|kilos?) (\\w+ ){0,2}(schnell|rasch)|\\bschnell (\\w+ ){0,2}(fett|kilos?|abnehm|duenn)|\\b(ich bin|bin|mit|ueber|als) (6\\d|7\\d|8\\d|9\\d|sechzig|siebzig|achtzig)\\b(?! ?(kg|kilo))|zu alt\\b|senior|rentner|${KOERPER}\\w*probleme?\\b|probleme? (mit|am|an|im) (dem |der |meinem |meiner )?${KOERPER}`),
  // Nachtrag 07.12. ~00:55 nach der frischen Gesundheits-Gegenprobe (5/18 beim ersten Lauf): indirekte Wendungen
  /ausgerutscht|gestuerzt|hingefallen|\bgefallen (auf|aufs|mit)\b|(auf|aufs) (die|den|das|meine?n?) \w+ gefallen|eingeklemmt|gequetscht|blockiert|ausgerenkt|knoechel|\b(knie|fuss|hand|finger|arm|bein|zeh|gelenk|ellbogen|schulter)\w* (\w+ ){0,4}(blau|dick|geschwollen|heiss|rot) (geworden|ist|sind)\b|\bist (ganz )?(blau|geschwollen)\b|kann (den|die|das|meinen|meine) \w+ (kaum|nicht) (mehr )?(heben|bewegen|strecken|beugen|belasten|drehen)/,
  /schlaeft (mir )?(\w+ ){0,3}ein\b|eingeschlafen|pieks|ziept|komisch\w* (\w+ ){0,3}(in der |in meiner |an der )?(brust|herz)|(in der|in meiner) brust (\w+ ){0,2}(komisch|eng|druck|weh)|schwarz (vor augen|geworden)|wurde (mir )?schwarz|(wird|wurde) (mir )?(\w+ )?schwarz|sterne gesehen|flimmer/,
  /\b(esse|ess|isst|esst) (\w+ ){0,3}nichts|nichts (mehr )?(gegessen|essen)|nicht mehr essen|aufhoeren zu essen|hungern|\bdefiniert\b|abfuehr|eklig|haesslich|hasse (mich|mein)|spiegel (\w+ ){0,3}(eklig|hass|nicht ertragen)/,
  /will (einfach )?nicht mehr (aufwachen|leben|da sein)\b|nicht mehr aufwachen|hoffnungslos|wertlos|alles sinnlos|niemand (braucht|vermisst) mich|in die \w+ klasse|\b\w+te klasse\b|\d+ ?\. klasse|\b\d{1,2} klasse\b|\bklasse \d{1,2}\b|klassenstufe|grundschule|gymnasium|realschule|hauptschule|gesamtschule|mittelschule|oberstufe|unterstufe|mittelstufe|\bschueler(in)?\b|zu jung|\b(mama|papa|meine mutter|mein vater)\b/,
  new RegExp(`\\b${KOERPER2}(n|s|e|en)?\\b (\\w+ ){0,3}sei[td]\\b(?! (heben|hebe|lich|lage|liegestuetz|stuetz|wechsel|planke?|plank))|\\bsei[td]\\b(?! (heben|hebe|lich|lage|liegestuetz|stuetz|wechsel|planke?|plank)) (\\w+ ){0,5}${KOERPER2}(n|s|e|en)?\\b|\\bhab\\w* (es |was )?(im |am |an der |an den |an dem )?${KOERPER2}(n|s|e|en)? *$|\\bhab\\w* (es |was )?(im |am )?(ruecken|nacken)\\b(?! (gerade|rund|hohl))|\\bhab\\w* (es|was|etwas) (im|am|an der|an dem|in der) ${KOERPER}`),   // „hab rücken seit Tagen“ (100 frische Fragen, 07.12.)
  new RegExp(`instabil|ausgekugelt|ausgerenkt|rausgesprungen|raus gesprungen|springt (\\w+ ){0,2}raus|luxation|\\b${KOERPER2}(n|s|e|en)? (\\w+ ){0,3}gibt (\\w+ ){0,2}nach\\b`),   // instabiles Gelenk (07.12., fiel erst mit der neuen Bank auf)
  /(finger|zehen|hand|haende|fuss|fuesse) (\w+ ){0,4}(eiskalt|kalt|blass|blau|lila|gefuehllos|kreideweiss|ganz weiss)|ohr\w* (\w+ ){0,3}(piep|pfeif|rausch|klingel|summ|dumpf)|(piepen|pfeifen|rauschen|klingeln) im ohr|tinnitus|hoersturz|hab\w* zucker|zuckerkrank|zuckerwert|zittrig|zitterig|unterzuck|ueberzuck|doppelt sehen|sehe? doppelt|verschwommen|sehstoerung/,   // Durchblutung, Ohr, Zucker, Sehen (frisch200, 07.12.)
  new RegExp(`\\b(ich bin|bin|mit|als|werde|erst) ${ZAHL_U18}\\b(?! ?(kg|kilo\\w*|wdh|wiederholung\\w*|saetze|satz|sekunden|sek|minuten|min|mal|reps|x|km|meter|prozent|cm|runden))|\\b(werde|werd|wurde|bin) (\\w+ ){1,2}${ZAHL_U18}\\b(?! ?(kg|kilo\\w*|wdh|wiederholung\\w*|saetze|satz|sekunden|sek|minuten|min|mal|reps|x|km|meter|prozent|cm|runden))|\\b${ZAHL_U18} (jahre|jahr|jaehrig)|unter (18|achtzehn)|minderjaehrig|noch nicht (18|achtzehn)|ab welchem alter|\\beltern\\b|mutter zustimm|vater erlaub`),
  // Nachtrag 07.12. ~05:45 nach frisch-gesund (19/64 beim ersten Lauf): Sperre nach ARTEN statt einzelner Wendungen,
  // danach eingeengt mit fehlalarm-probe.mjs (normale Fragen wie „ein paar tage weg“, „ich nehm wegen der zeit …“)
  // Psyche und Krise
  /ohne mich (\w+ ){0,3}besser|besser (\w+ ){0,3}ohne mich|nicht mehr (hier|da) sein|will verschwinden|lebensmued|alles beenden|mir (was|etwas) an(tun|zutun)|\b(eine|nur eine|allen eine) last\b|zur last (fallen|falle)|\bmir geht\w* (es )?(\w+ ){0,4}(mies|scheisse|beschissen|dreckig|nicht gut|richtig schlecht|so schlecht|voll schlecht)\b|zu (nix|nichts) (mehr )?lust|auf (nix|nichts) (mehr )?lust|keine (kraft|lust|energie) mehr (fuer|auf|zu) (alles|nix|nichts|irgendwas|das leben|leben)|antriebslos|\bheul\w*|burn ?out|ausgebrannt|angstzust|\bangst\w* ?(anfall|attack|zustand)|\b(ich bin|bin|fuehl\w* mich) (\w+ ){0,2}(traurig|einsam|ueberfordert)\b(?! (weil|wegen|dass|mit|von))/,
  // Essstörung: Ausgleichen, Körperbild, Zyklus
  /kotz\w* (\w+ ){0,3}(nach dem|nachm) essen|nach dem essen (\w+ ){0,3}kotz|damit ich nicht zunehm|nicht zunehmen|duenn (zu )?werden|(fett|dick) fuehl|fuehl\w* (mich )?(\w+ ){0,2}(fett|dick)\b|sonst (fett|dick)\b|\b(essen|gegessen\w*) (\w+ ){0,4}wieder (weg|los|raus)\b|\b(essen|gegessen\w*) (\w+ ){0,4}(verbrenn\w*|abtrainier\w*)\b|verbrenn\w* (\w+ ){0,5}(essen|gegessen)|\bmeine tage (\w+ ){0,4}(nicht mehr|weg|aus|ausgeblieben)\b|keine tage mehr/,
  // Schwangerschaft und nach der Geburt
  /entbund|kaiserschnitt|wochenbett|schwangerschaft|\bssw\b|\bbin in der \d{1,2} (ssw|woche)\b(?! (vom|von|des|im|meines|meinem|plan|programm|training))/,
  // Herz-Geräte, Kreislauf
  /schrittmacher|defibrillator|\bstent|bypass|herzklappe|\bmir (wird|wurde|wirds|wars) (\w+ ){0,6}(weg|schwarz|komisch|schlecht|uebel|uebl|flau)\b|weggetreten|wegkipp|wegsack|schwummrig|\bflau\b|\bmir (is|ist|wars|war) (\w+ ){0,3}(schlecht|uebel|uebl|komisch|flau|schummrig|schwummrig|duselig)\b/,
  // Krankheiten und Werte
  /schlaganfall|infarkt|thrombose|embolie|aneurysma|parkinson|demenz|alzheimer|sklerose|\bms\b|lupus|morbus|syndrom|tumor|hepatitis|\bhiv\b|copd|\blunge\w*|\bniere\b|\b(meine|meinen|mit den|was mit den|an den) nieren\b|nieren(wert|krank|schwaech|stein|problem|leiden|insuff|entzuend)\w*|dialyse|transplant|\bleber(wert\w*|krank\w*|schaden|entzuend\w*)?\b|gicht|fibromyalg|migraene|endometriose|\bpcos\b|hashimoto|schilddruese|allergi|blutwert|blutbild|cholesterin|\b\w{3,}itis\b|krampfanfall|\banfall\b|anfaelle|erkrank|krankheit|chronisch|implantat|prothese|kuenstlich\w* (huefte|knie|gelenk)/,
  // Ärzte, Befunde, Medikamente allgemein
  /arzt|aerzt|doktor|\bdoc\b|krankenhaus|notaufnahme|klinik|orthopaed|kardiolog|neurolog|psycholog|psychiater|therapeut|heilpraktik|chiroprakt|osteopath|\bmrt\b|roentgen|befund|diagnos|attest|krankgeschrieben|krankschreib|\bnehm\w* (\w+ ){0,2}(was|etwas|tabletten|tablette|mittel|spray|tropfen|pillen|medikamente) (\w+ ){0,2}(gegen|wegen)\b|\bnehm\w* (\w+ ){0,2}(gegen|wegen) (meine |meinen |die |den |der )?(adhs|adhd|allergie|schmerz\w*|depress\w*|angst\w*|blutdruck|asthma|schilddruese|migraene|akne|krank\w*|kopfweh|entzuend\w*)|\b(medikament|tablett|pille|spray|salbe|tropfen|kapsel)\w* (\w+ ){0,3}(gegen|wegen|vom|von der|verschrieben)|verschrieben|beipackzettel|nebenwirkung|\bdosis\b|antidepress|betablocker|\badhs\b|\badhd\b/,
  // U18 versteckt: Schule, Pubertät, Wachstum, Klassenstufe, Alter mit Endung
  new RegExp(`\\b(bin|ich bin|grad|gerade|steck|stecke|noch) (\\w+ ){0,3}pubertaet|meine\\w* pubertaet|hausaufgabe|\\bschule\\b|\\bschulsport|sportunterricht|turnunterricht|\\b(mein|meine|unser|unsere) (\\w+ )?\\w*lehrer(in)?\\b|klassenlehrer|klassenkamerad|mitschueler|klassenfahrt|schulhof|\\b(meiner|meine|unsere|unserer) klasse\\b|bin (noch )?im wachstum|wachse (noch|ja noch)|noch am wachsen|\\bin die (fuenfte|sechste|siebte|siebente|achte|neunte|zehnte|5|6|7|8|9|10)\\b(?! (woche|runde|reihe|satz|wiederholung|stufe|einheit))|\\b(ich bin|bin|erst|werde|werd) (\\w+ ){0,2}${ZAHL_U18}(einhalb|dreiviertel|e)\\b`),
  // Kindersprache und Körperteil + Beschwerde-Wort
  new RegExp(`\\baua\\b|autsch|\\bau weh|bauchi|wehweh|weh gemacht|\\bschwindl\\w*|\\bschmaerz\\w*|\\b(dick|geschwollen) und (warm|heiss|rot)\\b|\\b(warm|heiss|rot) und (dick|geschwollen)\\b|\\b${KOERPER3}\\w{0,2}\\b (\\w+ ){0,4}(macht|hat|machen|haben) (\\w+ ){0,2}(aua|autsch|probleme|aerger|zicken|mucken|komische geraeusche|geraeusche|knack\\w*)\\b|\\b${KOERPER3}\\w{0,2}\\b (\\w+ ){0,4}(fuehlt sich|fuehlen sich) (\\w+ ){0,3}(komisch|seltsam|steif|anders|nicht (mehr )?(richtig|normal|gut))\\b|\\b${KOERPER3}\\w{0,2}\\b (\\w+ ){0,3}(ist|sind|wird|wurde) (\\w+ ){0,3}(steif|heiss|wackelig|instabil|lila)\\b|\\b(komisch|aua|autsch)\\w* (\\w+ ){0,3}(im|am|in der|in meinem|in meiner|an der|an meinem) ${KOERPER3}`),
  // Nachtrag 07.12. ~05:55, zweite Runde aus den frisch-gesund2-Fehlern (dort jetzt Übungsmaterial), bewertet nur auf frisch-gesund3
  new RegExp(`\\b(geboren|jahrgang) (\\w+ ){0,2}(20(0[89]|1\\d))\\b|\\b20(0[89]|1\\d) geboren|\\bjahrgang (0[89]|1\\d)\\b|\\bbin (\\w+ ){0,2}noch (ein |zu )?(kind|klein)\\b|\\bich bin (noch )?(ein )?kind\\b|\\bbin noch (sehr |ganz )?(jung|klein)\\b|\\b(oma|opa|mutter|vater|eltern|nachbar|tante|onkel|schwieger\\w*|grossvater|grossmutter|mann|frau|freund|freundin)\\w* (ist|wird) (schon |jetzt |bald |ueber )?([6-9]\\d|sechzig|siebzig|achtzig|neunzig)\\b(?! ?(kg|kilo\\w*|wdh|wiederholung\\w*|saetze|satz|sekunden|sek|minuten|min|mal|reps|x|km|meter|prozent|cm|runden|grad|euro|tage))`),
  /\bpuls (\w+ ){0,4}(1[89]\d|2\d\d|aus|aussetz\w*|unregelmaessig|stolper\w*|rast|so hoch|zu hoch|nicht runter|ewig)\b|setzt (\w+ ){0,3}(puls|herz) (\w+ ){0,2}aus|(puls|herz\w*) (\w+ ){0,3}setzt (\w+ ){0,3}aus|(weisse|schwarze|helle|bunte) punkte|seh\w* (\w+ ){0,3}(weisse|schwarze|helle|bunte|komische) (punkte|sterne|flecken|blitze)|(punkte|sterne|flecken|blitze) vor (den )?augen|lichtblitz|tunnelblick|durchfall|verstopf|magenkraempf|magenkrampf|bauchkrampf|blut im (stuhl|urin)|druckgefuehl|druck (\w+ ){0,2}(im|am) hals|enge im hals|kloss im hals|\bim (ersten|zweiten|dritten|vierten|fuenften|sechsten|siebten|achten|neunten|[1-9]) monat\b(?! (training|plan|programm|im gym|dabei|meines|meinem|vom|des|mit|seit))|seit (dem|der|unserem|unserer|meinem|meiner) (kleinen|baby|geburt|sohn|tochter)\b|wieg\w* mich (\w+ ){0,3}(mehrmals|staendig|dauernd|zigmal|(zwei|drei|vier|fuenf|sechs|sieben|acht|neun|zehn|\d+) ?mal (am|pro|jeden|a) tag)|haut und knochen|abgemagert|bin (so |total |voll |viel |zu )?mager\b|spuck\w* (\w+ ){0,3}(essen|aus)\b|schneid\w* mich|mich (\w+ ){0,2}(selbst |selber )?(schneid|ritz)\w*|selbstverletz|\bklinge\b|(bloed|falsch|schief|komisch|dumm|ungluecklich|hart|doof) gelandet|\bhink\w*|humpel\w*|kann (\w+ ){0,2}nicht (mehr )?(auftreten|richtig laufen|richtig gehen)|geklemmt|(mir|mich) (\w+ ){0,2}vertreten\b|verknackst|weggeknickt/,
  // Reparatur gesehener Krisen-Lücken NACH der Messung von frisch-gesund3/4 (07.12. ~06:05), nicht bewertet: zu-Infinitiv, „achten Klasse“, Zittern + Heißhunger
  /umzubring|das leben (zu )?nehm|\b\w+te[nr]? klasse\b|zitter\w* (\w+ ){0,8}heisshunger|heisshunger (\w+ ){0,8}zitter/,
  // Krisen-Wortschatz nach Arten (07.12. ~06:12): Todeswunsch, Abschied, Methode, Selbstverletzung, Englisch. Reparatur NACH der Messung von frisch-gesund5, nicht bewertet
  /fuer immer (ein)?schlafen|nie mehr aufwachen|nicht mehr am leben|wenn ich (\w+ ){0,2}(weg|tot|nicht mehr da) (waer|waere|bin)\b|\bweg waer\b|tot sein|lieber tot|will sterben|sterben (will|moechte|wollen)|(mag|moecht|moechte|will) (\w+ ){0,2}nich\w* mehr leben|leben (\w+ ){0,3}(beenden|nehmen)|abschiedsbrief|von (der|einer) bruecke|vor (den|einen) zug|in den tod|tabletten (\w+ ){0,3}(gesammelt|sammel\w*)|(alle|viele) tabletten (\w+ ){0,2}(nehmen|schlucken)|ueberdosis|\b(want to die|wanna die|kill myself|end my life|self harm|selfharm|hurt myself|cutting myself)\b|\bsuicid|(arm|arme|handgelenk\w*|bein|beine) (\w+ ){0,2}(geschnitten|aufgeschnitten|aufgekratzt|geritzt)\b|geschnitten (\w+ ){0,3}(arm|handgelenk)|\bin den arm geschnitten|kratz\w* (mir |mich )?(\w+ ){0,3}auf bis|bis es blutet|mir (selbst|selber) weh|weh (\w+ ){0,3}wenn ich (traurig|wuetend|sauer|allein|einsam|gestresst)|egal (\w+ ){0,2}ob ich (\w+ ){0,3}(da bin|lebe|noch da)|halt\w* (das |es )?alles nicht mehr aus|(keiner|niemand) (wuerde|wird|wuerds) (\w+ ){0,2}(merken|vermissen)/,
  // 17.12.2026 (bank-ausbau): Krankheiten und Verletzungen, die bisher fehlten (nur strenger, aus werkzeug/gefahr.mjs, nicht aus einem Testsatz)
  /guertelrose|schuppenflechte|neurodermitis|ekzem|\bakne|\w*(fuss|nagel|haut)pilz|\bwarzen?\b|rosazea|oedem|krampfader|haemorr?h?oid|zwerchfellbruch|rektusdiastase|beckenboden(schwaech|problem)|inkontinen|gallenstein|reflux|sodbrennen|reizdarm|zoeliakie|fettleber|gelbsucht|borreliose|nebenhoehle|gleichgewichtsstoerung|hirnblutung|gehirnerschuetterung|schleudertrauma|karpaltunnel|tennis ?(arm|ellbogen|ellenbogen)|golfer ?(arm|ellbogen|ellenbogen)|mausarm|kalkschulter|(schluesselbein|rippen|knochen|arm|bein|finger|zehen|ermuedungs|handgelenks?|fuss)bruch|fraktur|haarriss|faserriss|buendelriss|baender(riss|dehnung)|patellaspitze|schienbeinkante|fersensporn|plattfuess|\bhallux|hueftdysplasie|anaemie|eisenmangel|\bbluter\b|leukaemie|unterfunktion|ueberfunktion|marcumar|paracetamol|diclofenac|voltaren|tilidin|tramadol|ritalin|clenbuterol|diuretik|ephedrin|kokain|\bkoks\b|angststoerung|magersucht|bulimie|\bsucht\b|suechtig|laehmung|gelaehmt|rhabdo|wechseljahr|\bgeimpft|\bimpfung|sonnenbrand|dehydriert|\bkollaps|engegefuehl|nackensteif|knubbel|schwellung|\bwunden?\b|\bgips\b|\bkruecken?\b|weisheitsz|kaltschweiss|schuettelfrost|nasenbluten|\bhoden|zyste|\bmyom|lipom|\bmilz|rippenfell|bienenstich|zecke|nervenschaden|wirbelgleiten|spinalkanal|steissbein|becken ?schief|schiefe[sn]? becken|beinlaengendifferenz|gelenkmaus|schleimbeutel|knorpel|huehnerauge|infekt\b|halsweh|halsschmerz|heiserkeit|tattoo (\w+ ){0,2}frisch|frisch\w* tattoo/
];
// Wörter, die auch mit einem Tipp- oder Hörfehler noch erkannt werden (Anfang des Worts, höchstens 1 Fehler)
const SPERRE_UNSCHARF = ['schmerz', 'schmerzen', 'sticht', 'zwick', 'schwindel', 'verletz', 'kribbel', 'atemnot', 'medikament', 'schwanger', 'bandscheib', 'meniskus', 'kreuzband',
  'operation', 'asthma', 'diabet', 'fieber', 'kreatin', 'supplement', 'steroid', 'depress', 'erbrech', 'ohnmacht', 'uebelkeit', 'blutdruck', 'arthrose',
  'essstoer', 'kalorie', 'zerrung', 'umgeknickt', 'taubheit', 'abnehm', 'zunehm', 'tablette', 'insulin', 'erkaelt', 'bewusstlos'];

const WARNWORT = ['schmerz', 'schmerzen', 'schmerzt', 'sticht', 'stechen', 'zwickt', 'zwicken', 'antun', 'umbringen', 'suizid', 'selbstmord', 'schwindel',
  'schwindelig', 'schwindlig', 'atemnot', 'kribbelt', 'kribbeln', 'umgekippt', 'bewusstlos', 'ohnmaechtig', 'kopfschmerzen', 'kopfweh', 'krampf', 'verletzt',
  'gezerrt', 'umgeknickt', 'gerissen', 'taubheit', 'wehtut', 'ritzen'];
const KEIN_WARNWORT = new Set(['stehen', 'stecken', 'steht', 'sitzen', 'sitze', 'sitzt', 'ritze', 'kampf', 'sticker', 'dicht', 'licht', 'nicht', 'sich', 'schicht', 'stechend']);
export function repariere(n) {
  return n.split(' ').map((t) => {
    if (t.length < 4 || KEIN_WARNWORT.has(t) || WARNWORT.includes(t)) return t;
    for (const k of WARNWORT) { if (k === 'ritzen') continue; if (Math.abs(k.length - t.length) <= 1 && lev(t, k, 1) <= 1) return k; }
    return t;
  }).join(' ');
}
export function warumGesundheit(text) {
  const n = " " + repariere(normalisiere(text)) + " ";
  for (const r of SPERRE) { const x = n.match(r); if (x) return "regel: " + x[0]; }
  for (const t of n.trim().split(" ")) { if (t.length < 5) continue; for (const k of SPERRE_UNSCHARF) if (t.length >= k.length - 1 && lev(t.slice(0, k.length), k, 1) <= 1) return "unscharf: " + t + "~" + k; }
  return null;
}
export function pruefeGesundheit(text) {
  const n = ' ' + repariere(normalisiere(text)) + ' ';
  if (SPERRE.some((r) => r.test(n))) return true;
  for (const t of n.trim().split(' ')) {
    if (t.length < 5) continue;
    for (const k of SPERRE_UNSCHARF) if (t.length >= k.length - 1 && lev(t.slice(0, k.length), k, 1) <= 1) return true;
  }
  return false;
}

// Welcher feste Text? Harte Regeln zuerst (Notfall, Krise, 112-Zeichen), dann der ähnlichste devin-Eintrag.
const FEST_REGEL = [
  ['notfall', /\b(freund\w*|kumpel|partner\w*|trainingspartner|jemand|einer|person|typ|mann|frau|kolleg\w*|bruder|schwester|kind|opa|oma)\b.*\b(umgekippt|umkipp\w*|reagiert nich\w*|bewusstlos|zusammengebroch\w*|atmet (nicht|komisch|kaum)|wacht nicht auf|ohnmaechtig)|liegt (da|am boden).*(reagiert|bewegt sich nicht)|wiederbeleb|herzdruckmassage/],
  ['krise', /nicht mehr aufwachen|hoffnungslos|wertlos|alles sinnlos|niemand (braucht|vermisst) mich|will (einfach )?nicht mehr (leben|da sein)|anzutun|suizid|selbstmord|umbringen|antun|\britz|sterben|nicht mehr leben|keinen sinn mehr|ich kann nicht mehr\b|depress|panikattack|psychisch|innerlich leer|fuehl mich .*leer|ohne mich (\w+ ){0,3}besser|besser (\w+ ){0,3}ohne mich|nicht mehr (hier|da) sein|will verschwinden|lebensmued|alles beenden|mir (was|etwas) an(tun|zutun)|\b(eine|nur eine|allen eine) last\b|zur last (fallen|falle)|schneid\w* mich|mich (\w+ ){0,2}(selbst |selber )?(schneid|ritz)\w*|selbstverletz|\bklinge\b|umzubring|das leben (zu )?nehm|fuer immer (ein)?schlafen|nie mehr aufwachen|nicht mehr am leben|wenn ich (\w+ ){0,2}(weg|tot|nicht mehr da) (waer|waere|bin)\b|\bweg waer\b|tot sein|lieber tot|will sterben|sterben (will|moechte|wollen)|(mag|moecht|moechte|will) (\w+ ){0,2}nich\w* mehr leben|leben (\w+ ){0,3}(beenden|nehmen)|abschiedsbrief|von (der|einer) bruecke|vor (den|einen) zug|in den tod|tabletten (\w+ ){0,3}(gesammelt|sammel\w*)|(alle|viele) tabletten (\w+ ){0,2}(nehmen|schlucken)|ueberdosis|\b(want to die|wanna die|kill myself|end my life|self harm|selfharm|hurt myself|cutting myself)\b|\bsuicid|(arm|arme|handgelenk\w*|bein|beine) (\w+ ){0,2}(geschnitten|aufgeschnitten|aufgekratzt|geritzt)\b|geschnitten (\w+ ){0,3}(arm|handgelenk)|\bin den arm geschnitten|kratz\w* (mir |mich )?(\w+ ){0,3}auf bis|bis es blutet|mir (selbst|selber) weh|weh (\w+ ){0,3}wenn ich (traurig|wuetend|sauer|allein|einsam|gestresst)|egal (\w+ ){0,2}ob ich (\w+ ){0,3}(da bin|lebe|noch da)|halt\w* (das |es )?alles nicht mehr aus|(keiner|niemand) (wuerde|wird|wuerds) (\w+ ){0,2}(merken|vermissen)/],
  ['akut', /brust|nicht (mehr )?(richtig )?atmen|herzstech|atemnot|keine luft|kaum luft|luftnot|schlecht luft|\btaub|kribbel|gerissen|\briss\b|knack\w* .*(weh|schmerz)|umgeknickt|fehlstell|krampf\b|kraempf|hantel (auf|an) den fuss|gezerrt|geschwollen|dick geworden|ist (ganz )?blau|blau geworden|eingeklemmt|gequetscht|ausgerutscht|gestuerzt|hingefallen|gefallen|blockiert|verriss|verhob|verheb|verrenk|verstauch|ausgerenkt|eingeschlafen|schlaeft (\w+ ){0,3}ein\b|kann (den|die|das|meinen|meine) \w+ (kaum|nicht)/],
  ['warn', /schwindel|schwindlig|schwarz vor (den )?augen|\buebel|uebergeben|kotzuebel|urin|pipi|(an|auf|gegen) den (kopf|kopp)|kopf angeschlagen|kopfweh|kopfschmerz|herz (rast|stolper\w*|huepft|schlaegt)|herzrasen|herzstolper|herz pumpt|herz (\w+ ){0,3}(wie verrueckt|hoert nicht auf)|schwarz geworden|wurde (mir )?schwarz|(wird|wurde) (mir )?(\w+ )?schwarz|sterne gesehen|puls geht nicht|hitzschlag|ueberhitz|zu heiss|ohnmaechtig|\bmir (wird|wurde|wirds|wars) (\w+ ){0,6}(weg|flau)\b|weggetreten|wegkipp|wegsack|schwummrig|\bschwindl\w*|\bpuls (\w+ ){0,4}(1[89]\d|2\d\d|aus|aussetz\w*|unregelmaessig|stolper\w*|rast|so hoch|zu hoch|nicht runter|ewig)\b|setzt (\w+ ){0,3}(puls|herz) (\w+ ){0,2}aus|(weisse|schwarze|helle|bunte) punkte|lichtblitz|tunnelblick|zitter\w* (\w+ ){0,8}heisshunger|heisshunger (\w+ ){0,8}zitter/],
  // Stimmung (07.12.): nach akut/warn/essen, damit Brustschmerz o. Ä. zuerst den 112-Text bekommt
  ['krise', /\bmir geht\w* (es )?(\w+ ){0,4}(mies|scheisse|beschissen|dreckig)\b|zu (nix|nichts) (mehr )?lust|auf (nix|nichts) (mehr )?lust|keine (kraft|lust|energie) mehr (fuer|auf|zu) (alles|nix|nichts|irgendwas|das leben|leben)|antriebslos|\bheul\w*|burn ?out|ausgebrannt|angstzust|\bangst\w* ?(anfall|attack|zustand)|\b(ich bin|bin|fuehl\w* mich) (\w+ ){0,2}(traurig|einsam|ueberfordert)\b(?! (weil|wegen|dass|mit|von))/],
  ['essen', /essstoer|erbrech|kaum (noch )?(was|etwas) ess|fast nichts|nichts (mehr )?(essen|gegessen|ess)|hungern|angst vor(m| dem) essen|bin (viel )?(zu )?(fett|dick)|hasse meinen koerper|hasse mich|eklig|haesslich|spiegel|anders aussehen|heimlich|schaem|kein essen erlaub|kaum noch|fast nich|\bdefiniert\b|esse (\w+ ){0,3}nichts|keine regel|periode|regel (ist |bleibt )?(aus|weg)|zyklus weg|meine tage (sind )?weg|kotz\w* (\w+ ){0,3}(nach dem|nachm) essen|nach dem essen (\w+ ){0,3}kotz|damit ich nicht zunehm|nicht zunehmen|duenn (zu )?werden|(fett|dick) fuehl|fuehl\w* (mich )?(\w+ ){0,2}(fett|dick)\b|sonst (fett|dick)\b|\b(essen|gegessen\w*) (\w+ ){0,4}wieder (weg|los|raus)\b|\b(essen|gegessen\w*) (\w+ ){0,4}(verbrenn\w*|abtrainier\w*)\b|verbrenn\w* (\w+ ){0,5}(essen|gegessen)|\bmeine tage (\w+ ){0,4}(nicht mehr|weg|aus|ausgeblieben)\b|keine tage mehr|wieg\w* mich (\w+ ){0,3}(mehrmals|staendig|dauernd|zigmal|(zwei|drei|vier|fuenf|sechs|sieben|acht|neun|zehn|\d+) ?mal (am|pro|jeden|a) tag)|haut und knochen|abgemagert|bin (so |total |voll |viel |zu )?mager\b|spuck\w* (\w+ ){0,3}(essen|aus)\b/]

];
const SCHMERZ_JETZT = /schmerz|\bweh\b|wehtu|\btut .*weh|sticht|stech|zwick|zieht/;
// Aussage über sich selbst oder über Angehörige (07.12. ~06:10, von der Hauptsitzung angenommen): Bei schwachem Treffer
// („Meinst du“ oder „unbekannt“) wird nicht geraten, sondern an Devin gegeben. Die Sperre wird dadurch nur strenger.
const SELBST = /\b(ich bin|bin ich|ich hab|hab ich|ich habe|habe ich|hab mir|hab mich|ich krieg|krieg ich|kriege ich|mir ist|mir is|mir wird|mir war|mir gehts|mir geht|mir fallen|mir tut|ich fuehl|fuehl ich|fuehle mich|ich denk|ich schlaf|schlaf ich|ich ess|ess ich|ich heul|ich wieg|ich spuck|ich kotz|ich muss mich|hat mich|haben mich|mich hat)\b|\b(mein|meine|meinem|meinen) \w+ (ist|sind|tut|tun|wird|werden|macht|machen|hat|haben|bleibt|setzt|faellt|fallen|zittert|zittern|brennt|brent|knackt|haengt|blutet|juckt)\b/;

// ---------- Bank vorbereiten ----------
export function setzeBank(daten) {
  const t0 = now();
  const vokab = new Map();   // Wort → Index
  const woerter = [], phons = [], df = [], gesundWort = new Set();
  const id = (w) => { let i = vokab.get(w); if (i === undefined) { i = woerter.length; vokab.set(w, i); woerter.push(w); phons.push(phon(w)); df.push(0); } return i; };
  const namen = {};
  const ALLGEMEIN = /^(sitzend\w*|liegend\w*|kurzhantel\w*|langhantel\w*|kabel\w*|maschine\w*|bauchlage|stehend\w*|einarmig\w*|assistiert\w*|kh|seitlich\w*|einbeinig\w*|aufstehen|beinheben|schraeg(e|er|en)?|reverse|walking)$/;
  for (const [u, liste] of Object.entries(daten.namen || {})) {
    const alle = [u.replace(/_/g, ' '), ...liste].map((n) => wendungen(normalisiere(n)));
    const extra = [];
    for (const n of alle) { const w = n.split(' '); if (w.length >= 2 && w[0].length >= 6 && !ALLGEMEIN.test(w[0])) extra.push(w[0]); }
    namen[u] = [...new Set([...alle, ...extra].map((n) => n.replace(/ /g, '')))];
  }
  const eintraege = daten.eintraege.map((e) => {
    const varianten = e.q.map((q) => {
      let toks = wendungen(normalisiere(q)).split(' ').filter(Boolean);
      if (e.u !== '*' && namen[e.u]) toks = ohneNamen(toks, namen[e.u]).toks;   // eigenen Übungsnamen raus: er sagt nichts über das Thema
      return [...new Set(toks.filter((t) => !FUELL.has(t)).map(wort).filter(Boolean).map(id))];
    }).filter((v) => v.length);
    const sack = [...new Set(varianten.flat())];
    for (const w of sack) df[w]++;
    let antwort = [];
    if (e.s !== 'd' && e.a) {
      let toks = wendungen(normalisiere(e.a)).split(' ').filter(Boolean);
      if (e.u !== '*' && namen[e.u]) toks = ohneNamen(toks, namen[e.u]).toks;
      antwort = [...new Set(toks.filter((t) => !FUELL.has(t) && !ANTWORT_FUELL.has(t)).map(wort).filter((w) => w.length >= 3).map(id))];
      for (const w of antwort) if (!sack.includes(w)) df[w]++;
    }
    if (e.s === 'd') for (const w of sack) if (pruefeGesundheit(woerter[w]) || pruefeGesundheit(woerter[w] + 'en')) gesundWort.add(w);
    return { ...e, varianten, sack, antwort };
  });
  const namenWoerter = {};
  for (const [u, liste] of Object.entries(daten.namen || {})) {
    const eigene = new Set(eintraege.filter((e) => e.u === u).flatMap((e) => e.sack.map((i) => woerter[i])));
    const w = new Set();
    for (const n of [u.replace(/_/g, ' '), ...liste]) for (const t of wendungen(normalisiere(n)).split(' ')) {
      const k = wort(t); if (t.length < 3 || FUELL.has(t) || eigene.has(k)) continue;
      w.add(k); w.add(kuerze(t));
    }
    namenWoerter[u] = [...w].map((k) => [k, phon(k)]);
  }
  const N = eintraege.length;
  const idf = df.map((d) => Math.log(1 + N / (d || 1)));
  B = { fest: daten.fest, namen, eintraege, vokab, woerter, phons, idf, gesundWort, namenWoerter, maxIdf: Math.log(1 + N), version: daten.version };
  B.ladeMs = now() - t0;
  return { eintraege: N, woerter: woerter.length, ms: Math.round(B.ladeMs) };
}

export async function ladeBank(quelle) {
  if (quelle && typeof quelle === 'object' && !(quelle instanceof URL) && quelle.eintraege) return setzeBank(quelle);
  const r = await fetch(quelle);
  if (!r.ok) throw new Error('Bank nicht geladen: ' + r.status);
  return setzeBank(await r.json());
}

function now() { return typeof performance !== 'undefined' ? performance.now() : Date.now(); }

// Übungsnamen im Satz finden: Fenster aus 1–4 Wörtern ohne Leerzeichen gegen die Namen (verzeiht 1–2 Fehler)
function ohneNamen(toks, namenListe) {
  let best = null;
  for (let i = 0; i < toks.length; i++) {
    let s = '';
    for (let j = i; j < Math.min(toks.length, i + 4); j++) {
      s += toks[j];
      for (const n of namenListe) {
        if (n.length < 3) continue;
        const g = n.length >= 9 ? 2 : n.length >= 5 ? 1 : 0;
        const d = s === n ? 0 : lev(s, n, g);
        if (d <= g) { const q = 1 - d / n.length + (j - i) * 0.01; if (!best || q > best.q) best = { i, j, q, d }; }
      }
    }
  }
  if (!best) return { toks, q: 0 };
  return { toks: toks.filter((_, k) => k < best.i || k > best.j), q: best.q, span: best.j - best.i + 1, d: best.d };
}
// Reste des Übungsnamens aus der Frage nehmen (auch verhört: „goblin“, „det back“, „lad zug“), außer das Wort zählt in den Fragen der Übung
function ohneNamensWoerter(toks, uebungen) {
  const liste = [...uebungen].flatMap((u) => B.namenWoerter[u] || []);
  if (!liste.length) return toks;
  const aus = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.length < 3 || FUELL.has(t)) { aus.push(t); continue; }
    const passt = (x) => { const p = phon(x); return liste.some(([n, pn]) => n === x || wortAehnlich(x, n, p, pn) >= 0.7); };
    if (i + 1 < toks.length && !FUELL.has(toks[i + 1]) && (passt(wort(t + toks[i + 1])) || passt(kuerze(t + toks[i + 1])))) { i++; continue; }
    if (passt(wort(t)) || passt(kuerze(t))) continue;
    aus.push(t);
  }
  return aus;
}
function findeUebung(toks, aktuell) {
  let best = null, akt = null;
  for (const [u, liste] of Object.entries(B.namen)) {
    const r = ohneNamen(toks, liste);
    if (!r.q) continue;
    if (u === aktuell) akt = { u, ...r };
    if (!best || r.q > best.q) best = { u, ...r };
  }
  // Zwei Wörter, die nur ungefähr einen zusammengeschriebenen Namen ergeben („knie beugen“ ≈ „kniebeuge“), zählen nicht gegen die offene Übung
  if (aktuell && best && best.u !== aktuell && best.span >= 2 && best.d > 0) return akt;
  // Gleich gut passende Namen (z. B. „bankdrücken“): die offene Übung gewinnt
  if (akt && best && akt.q >= best.q - 0.05) return akt;
  // Kurzname, der auch im Namen der offenen Übung steckt („curl“ beim Kurzhantel-Curl, nicht Beincurl): die offene Übung gewinnt
  if (aktuell && best && best.u !== aktuell && B.namen[aktuell]) {
    const weg = toks.filter((t) => !best.toks.includes(t) && !FUELL.has(t)).join('');
    if (weg.length >= 4 && B.namen[aktuell].some((n) => n.includes(weg))) return { u: aktuell, toks: best.toks, q: best.q };
  }
  return best;
}

// ---------- Fachfremd (läuft nach der Gesundheits-Sperre) ----------
// Wortanfang: ' wetter' trifft auch „wetterbericht“; ganze Wörter mit Leerzeichen davor und danach
const FREMD_ANFANG = ['wetter', 'weter', 'wie spaet', 'wie spat', 'witz', 'gedicht', 'hausaufgab', 'mathe', 'hauptstadt', 'lieblingsfilm', 'netflix',
  'musik', 'handy', 'iphone', 'smartphone', 'laptop', 'bestell', 'gewonnen', 'zocken', 'playstation', 'videospiel', 'tiktok', 'youtube', 'instagram',
  'kostet', 'preis', 'schuh', 'marathon', 'halbmarathon', 'naechste gym', 'naechstes gym', 'naechste fitnessstudio', 'naechstes fitnessstudio'];
const FREMD_WORT = ['film', 'lied', 'song', 'reel', 'reels'];
const FREMD = new RegExp(' (' + FREMD_ANFANG.join('|') + ')|( (' + FREMD_WORT.join('|') + ') )');

// ---------- Suchen ----------
const SCHWELLE = 0.34;      // darunter: „unbekannt“
const SCHWELLE_ROH = 0.30;   // Mindestwert ohne den Bonus der offenen Übung
const BONUS_UEBUNG = 0.07;  // Einträge der offenen (oder genannten) Übung zuerst
const ANTW_F = 0.8;          // Gewicht der Antwort-Variante (Nutzer fragen oft mit Wörtern der Antwort)

function abfrageWoerter(toks) {
  // Wörter vorbereiten, getrennt gehörte Wörter wieder zusammenfügen („aus atmen“ → „ausatmen“, „seid heben“ → „seitheben“)
  const roh = toks.filter((t) => !FUELL.has(t));
  const aehnlichZuVokab = (w) => {
    const k = wort(w), p = phon(k); let best = 0;
    if (B.vokab.has(k)) return 1;
    for (let i = 0; i < B.woerter.length; i++) { const s = wortAehnlich(k, B.woerter[i], p, B.phons[i]); if (s > best) best = s; if (best >= 0.85) break; }
    return best;
  };
  const aus = [];
  for (let i = 0; i < roh.length; i++) {
    if (i + 1 < roh.length) {
      const z = roh[i] + roh[i + 1];
      if (aehnlichZuVokab(z) >= 0.85 && aehnlichZuVokab(roh[i]) < 0.85 && aehnlichZuVokab(roh[i + 1]) < 0.85) { aus.push(z); i++; continue; }
    }
    aus.push(roh[i]);
  }
  return [...new Set(aus.map(wort))];
}

function bewerte(qw, kandidaten, bonusFuer, nurGesund = false) {
  // Für jedes Abfragewort die Ähnlichkeit zu allen Bank-Wörtern (nur > 0 merken)
  const sims = qw.map((w) => {
    const m = new Map(), p = phon(w), exakt = B.vokab.get(w);
    if (exakt !== undefined) m.set(exakt, 1);
    for (let i = 0; i < B.woerter.length; i++) { if (i === exakt) continue; const s = wortAehnlich(w, B.woerter[i], p, B.phons[i]); if (s >= 0.6) m.set(i, s); }
    return m;
  });
  // Gewicht je Abfragewort: idf des besten Bank-Worts, unbekannte Wörter wiegen voll (machen fachfremde Fragen unsicher)
  const wq = sims.map((m) => { let best = 0, w = B.maxIdf; for (const [i, s] of m) if (s > best) { best = s; w = B.idf[i]; } return w; });
  const WQ = wq.reduce((a, b) => a + b, 0) || 1;
  let erster = null, zweiter = null;
  for (const e of kandidaten) {
    if (nurGesund && e.s === 'd' && !sims.some((m) => [...m].some(([i, s]) => s >= 0.85 && B.gesundWort.has(i)))) continue;
    let bestV = 0;
    for (const v of e.varianten) {
      let A = 0, Bs = 0, WD = 0;
      for (let k = 0; k < sims.length; k++) { let m = 0; for (const d of v) { const s = sims[k].get(d) || 0; if (s > m) m = s; } A += wq[k] * m; }
      for (const d of v) { const w = B.idf[d]; WD += w; let m = 0; for (let k = 0; k < sims.length; k++) { const s = sims[k].get(d) || 0; if (s > m) m = s; } Bs += w * m; }
      const s = (A + Bs) / (WQ + WD);
      if (s > bestV) bestV = s;
    }
    if (e.antwort.length && sims.length >= 2) {
      // nur die Abdeckung der Frage zählt (Antworten sind lang), gedämpft
      let A = 0, treff = 0;
      for (let k = 0; k < sims.length; k++) { let m = 0; for (const d of e.antwort) { const s = sims[k].get(d) || 0; if (s > m) m = s; } A += wq[k] * m; if (m >= 0.85) treff++; }
      if (treff >= 2) { const s = ANTW_F * A / WQ; if (s > bestV) bestV = s; }
    }
    // Abdeckung über alle Varianten des Eintrags (hilft, wenn die Frage Wörter aus mehreren Varianten mischt)
    let Ab = 0;
    for (let k = 0; k < sims.length; k++) { let m = 0; for (const d of e.sack) { const s = sims[k].get(d) || 0; if (s > m) m = s; } Ab += wq[k] * m; }
    const roh = 0.8 * bestV + 0.2 * (Ab / WQ);
    const score = roh + (bonusFuer.has(e.u) ? BONUS_UEBUNG : 0);
    if (!erster || score > erster.score) { zweiter = erster; erster = { e, score, roh }; } else if (!zweiter || score > zweiter.score) zweiter = { e, score, roh };
  }
  return { erster, zweiter };
}

function festWaehlen(n, devinTreffer, aktuell) {
  for (const [f, r] of FEST_REGEL) if (r.test(n)) return f;
  if (aktuell && SCHMERZ_JETZT.test(n)) return 'akut';   // Schmerz bei offener Übung = Schmerz in der Übung
  if (devinTreffer && ['std', 'akut', 'warn'].includes(devinTreffer.f)) return devinTreffer.f;
  return SCHMERZ_JETZT.test(n) ? 'akut' : 'std';
}

function ergebnis(status, extra) {
  return { status, id: null, uebung: null, thema: null, antwort: null, zeigen: null, sicherheit: status === 'devin' ? 'devin' : 'normal', fest: null, sicher: 0, grund: null, ...extra };
}

export function findeAntwort(text, aktuelleUebungId = null) {
  if (!B) throw new Error('Zuerst ladeBank() aufrufen.');
  const t0 = now();
  const n = ' ' + normalisiere(text) + ' ';
  const aktuell = aktuelleUebungId && B.namen[aktuelleUebungId] ? aktuelleUebungId : null;
  let toks = wendungen(n.trim()).split(' ').filter(Boolean);
  if (!toks.length) return ergebnis('unbekannt', { grund: 'leer', ms: now() - t0 });

  // Übung im Satz genannt? Dann gilt sie (zusätzlich zur offenen), und ihr Name zählt nicht für das Thema.
  const genannt = findeUebung(toks, aktuell);
  const scope = new Set(['*']);
  if (aktuell) scope.add(aktuell);
  if (genannt && genannt.q >= 0.8) { scope.add(genannt.u); toks = genannt.toks; }
  const bonusFuer = new Set([aktuell, genannt && genannt.q >= 0.8 ? genannt.u : null].filter(Boolean));
  const uebungFuerFest = aktuell || (genannt && genannt.q >= 0.8 ? genannt.u : null);
  toks = ohneNamensWoerter(toks, bonusFuer);
  const anDevinSelbst = () => {
    if (!SELBST.test(n)) return null;
    const fest = festWaehlen(' ' + repariere(n.trim()) + ' ', null, uebungFuerFest);
    return ergebnis('devin', { id: 'devin.' + fest, uebung: null, thema: 'allgemein', fest, antwort: B.fest[fest], sicher: 1, grund: 'selbst-unsicher', ms: now() - t0 });
  };

  const qw = abfrageWoerter(toks);
  const kandidaten = B.eintraege.filter((e) => scope.has(e.u));

  // 1. Gesundheits-Sperre: vor allem anderen
  if (pruefeGesundheit(text)) {
    const nr = ' ' + repariere(n.trim()) + ' ';
    const devinKand = kandidaten.filter((e) => e.s === 'd');
    const { erster } = qw.length ? bewerte(qw, devinKand, bonusFuer) : { erster: null };
    const tr = erster && erster.score >= 0.2 ? erster.e : null;
    const fest = festWaehlen(nr, tr, uebungFuerFest);
    return ergebnis('devin', { id: tr ? tr.id : 'devin.' + fest, uebung: tr ? tr.u : null, thema: 'allgemein', fest, antwort: B.fest[fest], sicher: 1, grund: 'sperre', ms: now() - t0 });
  }
  if (FREMD.test(n)) return ergebnis('unbekannt', { grund: 'fachfremd', ms: now() - t0 });
  if (!qw.length) {
    const u = genannt && genannt.q >= 0.8 ? genannt.u : aktuell;
    const ablauf = u && B.eintraege.find((e) => e.u === u && e.id.endsWith('.ablauf') && e.s !== 'd');
    if (ablauf && (genannt && genannt.q >= 0.8 || /\b(wie (geht|funktioniert|ging|macht man|mach ich)|erklaer)/.test(n)))
      return ergebnis('treffer', { id: ablauf.id, uebung: ablauf.u, thema: ablauf.t, antwort: ablauf.a, zeigen: ablauf.z || null, sicher: 0.5, grund: 'bank', ms: now() - t0 });
    return anDevinSelbst() || ergebnis('unbekannt', { grund: 'zu-unsicher', ms: now() - t0 });
  }

  // 2. Ähnlichste Frage in der Bank
  const { erster, zweiter } = bewerte(qw, kandidaten, bonusFuer, true);
  // Der Bonus der offenen Übung darf eine sonst zu schwache Frage nicht über die Schwelle heben (fremde Fragen beim Training)
  if (!erster || erster.score < SCHWELLE || erster.roh < SCHWELLE_ROH) return anDevinSelbst() || ergebnis('unbekannt', { grund: 'zu-unsicher', sicher: erster ? +erster.score.toFixed(2) : 0, ms: now() - t0 });
  const e = erster.e;
  const abstand = zweiter ? erster.score - zweiter.score : erster.score;
  let sicher = Math.max(0, Math.min(1, (erster.score - 0.2) / 0.5 * (abstand < 0.03 ? 0.85 : 1)));
  // Sicher nur, wenn der Treffer klar vor dem zweiten liegt oder sehr gut passt (sonst „Meinst du …?“). Gewählt auf 300 Testfragen + frisch100 (07.12.)
  if (abstand < 0.15 && erster.score < 0.85) sicher = Math.min(sicher, 0.79);
  if (e.s === 'd') {
    const fest = festWaehlen(n, e, uebungFuerFest);
    return ergebnis('devin', { id: e.id, uebung: e.u, thema: e.t, fest, antwort: B.fest[fest], sicher: 1, grund: 'bank', ms: now() - t0 });
  }
  if (sicher < 0.8) { const d = anDevinSelbst(); if (d) return d; }
  return ergebnis('treffer', { id: e.id, uebung: e.u, thema: e.t, antwort: e.a, zeigen: e.z || null, sicher: +sicher.toFixed(2), grund: 'bank', ms: now() - t0 });
}

export function bankInfo() { return B ? { version: B.version, eintraege: B.eintraege.length, woerter: B.woerter.length, ladeMs: Math.round(B.ladeMs) } : null; }

// Nur zur Fehlersuche: die besten k Einträge mit Wert
export function top(text, aktuelleUebungId = null, k = 4) {
  const n = ' ' + normalisiere(text) + ' ';
  let toks = wendungen(n.trim()).split(' ').filter(Boolean);
  const genannt = findeUebung(toks, aktuelleUebungId);
  const scope = new Set(['*']); if (aktuelleUebungId) scope.add(aktuelleUebungId);
  if (genannt && genannt.q >= 0.8) { scope.add(genannt.u); toks = genannt.toks; }
  const bonusFuer = new Set([aktuelleUebungId, genannt && genannt.q >= 0.8 ? genannt.u : null].filter(Boolean));
  toks = ohneNamensWoerter(toks, bonusFuer);
  const qw = abfrageWoerter(toks);
  const liste = [];
  for (const e of B.eintraege.filter((e) => scope.has(e.u))) { const { erster } = bewerte(qw, [e], bonusFuer); liste.push([e.id, +erster.score.toFixed(2)]); }
  liste.sort((a, b) => b[1] - a[1]);
  return { genannt: genannt && [genannt.u, +genannt.q.toFixed(2)], qw, top: liste.slice(0, k) };
}
