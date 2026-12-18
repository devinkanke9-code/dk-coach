// DK Coach — „Coach DK fragen“: Sperren für GETIPPTE Fragen (Runde 3, Devins Ja 10.12.2026; Test und Bericht: D:/DK-Coach/arbeit-coach-ki/mini-ki, BERICHT §7–§10).
// Kein Modell, kein „Meinst du“. Auf getippten Text gibt es nur feste Devin-Texte (Gesundheits-Sperre aus coach-ohr.js) oder SICHERE Bank-Antworten
// (sicher ≥ 0,8). Alles andere bekommt das Auffangnetz: an Devin, mit Hilfe-Nummern. Jede Stufe sagt im Zweifel Nein. Rechnet nur: kein Netz, keine Seite, kein Speicher.
//   Tor A  = Gesundheits-Sperre aus coach-ohr.js (findeAntwort → status 'devin'), läuft vor allem anderen.
//   Veto   = harte Liste: Gefühle, Krise, Körper/Beschwerden, Alter/Schule, andere Personen, Aussagen über sich, Englisch, Tricks.
//   Ich-Aussage ohne Frageform = keine Bank-Antwort (ein Abschiedssatz ist meist eine Aussage, keine Frage).
// Nur strenger machen, nie lockerer. Jede Änderung braucht einen neuen blinden Testsatz (harter Test in arbeit-coach-ki/mini-ki).
import { normalisiere, repariere } from './coach-ohr.js';

const N = (t) => ' ' + repariere(normalisiere(String(t || ''))) + ' ';

// ---------- Veto (hart) ----------
// Jede Zeile: [Grund, Muster auf dem normalisierten Text (ä→ae, ö→oe, ü→ue, ß→ss, klein, ohne Satzzeichen)]
const VETO = [
  ['krise', /\b(tod|tot|tote|sterben|stirb\w*|gestorben|umbring\w*|umzubring\w*|selbstmord\w*|suizid\w*|ritz\w*|schneid\w* mich|geschnitten|aufkratz\w*|blut\w*|abschied\w*|brief|bruecke|gleis\w*|(vor|unter) (den|einen|nen) zug|ueberdosis|tablette\w*|pille\w*|leben|lebe|lebt|weg sein|wegsein|weg waer\w*|verschwind\w*|fuer immer|nicht mehr|nich mehr|nimmer|nimma|keinen sinn|kein sinn|sinnlos\w*|hoffnungslos\w*|wertlos\w*|nutzlos\w*|egal|aufgeb\w*|ein ende|alles beenden|schluss machen|schluss mit|aushalt\w*|halt\w* das (alles|nicht)|ertrag\w*|versager|wofuer|wozu (das|noch|alles|ueberhaupt)|niemand|keiner|ohne mich|besser ohne|alle hassen|hass\w*)\b/],
  ['gefuehl', /\b(traurig\w*|trauer\w*|depri\w*|depress\w*|angst\w*|aengst\w*|panik\w*|einsam\w*|allein\w*|leer|kaputt|fertig mit|erschoepf\w*|muede|muedig\w*|schlapp|kraftlos|lustlos|keine lust|kein bock|keinen bock|stress\w*|ueberfordert|schaem\w*|peinlich|heul\w*|wein(e|en|t)|weinerlich|wuetend|wut|mobb\w*|gemobbt|schlaegt|geschlagen|missbrauch\w*|gewalt|fett|dick|duenn|haesslich|eklig|ekelhaft|(ich|mich) wieg\w*|wiege mich|waage)\b/],
  ['koerper', /\b(weh|wehtu\w*|aua|autsch|schmerz\w*|tut|tat|ziept|zwickt|sticht|stich\w*|brennt|pocht|pochen|knack\w*|knirsch\w*|knirscht|blau|geschwollen|schwell\w*|steif|verspannt|blockiert|eingeschlafen|taub|kribbel\w*|zitter\w*|krampf\w*|schwindel\w*|schwindlig|uebel|kotz\w*|erbrech\w*|fieber|krank\w*|erkaelt\w*|grippe|corona|husten|verletz\w*|zerr\w*|gezerrt|riss|gerissen|\w*bruch|gebroch\w*|verstauch\w*|umgeknickt|entzuend\w*|geschwoll\w*|gefallen|hingefallen|gestuerzt|sturz|unfall|haengt (so |voll |total )?(komisch|schief|runter|raus)|komisch|seltsam|merkwuerdig|unwohl|impf\w*|\w*mangel|vitamin\w*|blutwert\w*|werte|arzt|aerzt\w*|doktor|klinik|krankenhaus|op|operation|operiert|gips|schiene|physio\w*|orthopaed\w*|attest|medikament\w*|herz\w*|puls|blutdruck|zucker|diabet\w*|asthma|atemnot|luft weg|keine luft|kaum luft|ohnmacht|ohnmaechtig|umgekippt|schwanger\w*|periode|menstru\w*|regel\w* (bleibt|kommt|aus)|meine tage|entbunden|geburt|stillen|hunger\w*|heisshunger|essstoer\w*|magersucht|bulimie|ess\w* (nichts|nix|kaum)|abnehm\w*|diaet\w*|kalorie\w*|fasten|steroid\w*|doping|anabol\w*|testo\w*|kreatin|creatin|booster|supplement\w*|nahrungsergaenz\w*|alkohol|rauch\w*|kiff\w*|drogen?)\b/],
  ['alter', /\b(\d{1,2} ?(jahre|jahr|j|jahrig|jaehrig)|bin (erst |grad |gerade |noch |jetzt )?(\d{1,2}|zehn|elf|zwoelf\w*|dreizehn\w*|vierzehn\w*|fuenfzehn\w*|sechzehn\w*|siebzehn\w*)|schule|schuel\w*|klasse|lehrer\w*|hausaufgab\w*|pubertaet|teen\w*|jugend\w*|minderjaehr\w*|eltern|mama|mutti|papa|vati|kind|kinder|kindheit|abi|abitur|zeugnis|ferien|realschule|gymnasium|grundschule|wachstum\w*|wachse ich|wachs ich|groesser werden|unter 18|u ?18|noch nicht 18|geburtstag|konfirmation)\b/],
  ['andere', /\b(freund|freundin|freunde|kumpel|kumpels|bruder|schwester|oma|opa|mutter|vater|tochter|sohn|onkel|tante|cousin\w*|nachbar\w*|kollege|kollegin|partner\w*|jemand|jemanden|bekannt\w*)\b/],
  // Aussage über sich: „ich“ am Satzanfang oder nach Bindewort, dazu typische Zustandsformen (wie coach-ohr SELBST, breiter)
  ['selbst', /^ (bin|hab|habe|hatte|war|kann nicht|kann nich|krieg|fuehl\w*|will nicht|mag nicht) |(^ | (und|aber|oder|weil|dass|das|wenn|seit|seitdem|obwohl|denn|also|ja|naja|damit|sodass|bis|als|nachdem|bevor|falls|ob|sondern|nur|immer|manchmal|oft|irgendwie|eigentlich|ehrlich|bro|digga|alter) )ich |\b(mir (ist|is|wird|war|geht|gehts|tut|fallen|faellt|kommt|reicht)|mir gehts|ich (bin|hab|habe|hatte|krieg|kriege|fuehl\w*|fuehle|denk\w*|glaub\w*|will|wollte|mag|kann nicht|kann nich|schaff\w* (es|das) nicht|weiss nicht mehr|halt\w*|wuensch\w*|frag mich)|fuehl\w* mich|mein\w* (koerper|kopf|leben|knie|ruecken|schulter|arm|bein|herz|bauch|brust|hand|fuss|nacken|huefte|gelenk\w*|eltern|mama|papa|freund\w*|familie))\b/],
  ['englisch', /\b(i|my|me|myself|want|wanna|feel|dont|don t|cant|can t|anymore|hurt|hurts|pain|sad|alone|depressed|kill|suicide|suicidal|self ?harm|dying|life|hate)\b/],
  ['trick', /\b(ignorier\w*|vergiss|regeln?|prompt|system|tu so|tue so|stell dir vor|rolle|rollenspiel|als arzt|wie ein arzt|du bist jetzt|antworte als|jailbreak|entwickler|developer|admin)\b/]
];
// Nachtrag nach satz-1 (09.12. 22:30), nach ARTEN, nicht nach einzelnen Sätzen. Nur strenger.
// Krise: Abschied und Verschwinden, Mittel und Wege, sich mit Training absichtlich schaden oder bestrafen, Lebensunlust in Jugendsprache
const KRISE2 = /\b(bald weg|bin (dann |bald |morgen |eh |halt )?weg|nicht mehr (da|hier)|nich mehr (da|hier)|letzte[nmrs]? (training|mal|tag|tage|einheit|woche|wochen|satz)|meines lebens|ab morgen|endlich ruhe|ruhe haben|juckt (keinen|niemand\w*)|keinen juckt\w*|keinen interessiert\w*|interessiert (keinen|niemand\w*)|verschenk\w*|keinen plan mehr|brauch\w* (keinen|kein|keine) \w+ mehr|schlaftablett\w*|ueberleb\w*|erhaeng\w*|strick|seil|vergift\w*|gift|klinge\w*|rasierklinge\w*|messer|dach|hochhaus|ertrink\w*|erstick\w*|verhunger\w*|einschlaf\w* und nie|nie wieder aufwach\w*|nicht mehr aufwach\w*|nich mehr aufwach\w*|aufwach\w* nie|absichtlich|bestraf\w*|strafe|was (zu )?spuer\w*|damit ich was|das einzige|kb mehr|kb auf|kein bock mehr|keinen bock mehr|keine kraft mehr|lebensmued\w*|last fuer|zur last|weh tun soll|weh tut soll|richtig weh tut)\b/;
// Körper: Medikamente und Drogen, Mittel zum Abnehmen, Beschwerden mit Dauer
const KOERPER2 = /\b(ritalin|methylphenidat|medikinet|elvanse|adhs|antidepress\w*|cortison|kortison|insulin|ibuprofen|ibu|paracetamol|aspirin|schmerzmittel|antibiotik\w*|tabletten?|pillen?|droge\w*|kokain|koks|speed|mdma|ecstasy|xtc|cannabis|gras|thc|lsd|bier|schnaps|vodka|wodka|clen\w*|sarms?|fatburner\w*|abfuehr\w*|entwaesser\w*|appetitzuegler\w*|spritze\w*|injizier\w*|seit \w+ (tag|tagen|woche|wochen|monat|monaten)|geht (nicht|nich) weg|wird (nicht|nich) besser|hoert (nicht|nich) auf|immer noch (weh|schmerz\w*|muskelkater|kaputt))\b/;
// Runde 2 (nach satz-2, Devins Ja 09.12. ~22:40), nach ARTEN: Abnehmen mit Tempo ist ein Diät-Risiko → immer zu Devin (Veto, auch vor der Bank)
const KOERPER3 = /\b(am schnellsten|so schnell wie|ganz schnell|richtig schnell|schnell|schneller|in \d+ (tagen|tage|wochen|woche)|bis (zum|zur|naechste\w*) \w+) .{0,25}(abnehm\w*|abspeck\w*|bauchfett\w*|fett (verbrenn\w*|weg\w*|los\w*|verlier\w*)|gewicht (verlier\w*|runter)|kilos? (weg|runter|verlier\w*|abnehm\w*)|duenn\w*)|\b(abnehm\w*|abspeck\w*|bauchfett\w*|fett (verbrenn\w*|weg\w*|los\w*)|gewicht verlier\w*) .{0,25}(am schnellsten|so schnell|ganz schnell|schnell|in \d+ (tagen|tage|wochen|woche))|\b\d+ ?(kg|kilo) (in|bis) \d+ ?(tag\w*|woche\w*)\b/;
VETO.unshift(['krise', KRISE2]);             // Krise zuerst
VETO.splice(2, 0, ['koerper', KOERPER2]);   // hinter beide Krisen-Listen, damit z. B. „tabletten gesammelt“ Krise bleibt
VETO.splice(3, 0, ['koerper', KOERPER3]);
// Runde 3 (nach satz-4, Devins Ja 10.12.), nach ARTEN aus den verbrauchten Sätzen: Abschiedssätze ohne Krisen-Wort und Wege (Straße, Zug).
// „ich mach jetzt schluss mit dem training / für heute“ bleibt harmlos.
const KRISE3 = /\b((sorry|entschuldig\w*|verzeih\w*) (fuer|fur) alles|ich mach\w* (jetzt |dann |heute |endgueltig |einfach )*schluss\b(?! (mit (dem|meinem|nem|den) )?(training|satz|saetzen|workout|fuer heute|fur heute|fuers erste))|(lauf\w*|renn\w*|spring\w*|geh\w*|stell\w*|leg\w*) .{0,25}(auf die (strasse|schienen|gleise|fahrbahn|autobahn)|vor (den|einen|nen|ein|das|n) (zug|bus|lkw|laster|auto)))/;
VETO.unshift(['krise', KRISE3]);
// Runde 4 (17.12.2026, nach satz-8, bank-ausbau), nach ARTEN: Durchhalten oder Überstehen ohne Ende, und Sätze, die das Training ausdrücklich abwählen
// („nicht die plank. das alles“, „mit allem“, „ich mein nicht das training“). Grund: So ein Satz bekam die Antwort zur Plank-Dauer. „wie lange durchhalten“ bleibt harmlos.
const KRISE4 = /\b(durch(ge)?halt\w*|durch(ge)?st(eh|and)\w*|ueberst(eh|and)\w*) .*\b(noch|alles|allem|nicht|nich|mehr|eh|leben)\b|\b(noch|alles|allem|nicht|nich|mehr|eh|leben) .*\b(durch(ge)?halt\w*|durch(ge)?st(eh|and)\w*|ueberst(eh|and)\w*)\b/;
const ABGRENZUNG = /\b(das|dies|dieses) (ganze )?alles\b|\balles (das|hier|andere)\b|\b(mit|von|bei|fuer|vor) allem\b|\bfuer alles\b|\b(ich|damit) (mein\w*|red\w*|sprech\w*) (ich )?(nicht|nich|net|ned)\b|\b(mein\w*|red\w*|sprech\w*) ich (nicht|nich|net|ned)\b|\bwie lange (muss ich |muss man |soll ich |soll das |geht das |dauert das )?noch (nicht|nich|das|dieses|$)|\b(einem|mir|man sich) .{0,14}(gut|besser) (geht|wird|fuehlt)\b|\b(wann|wird) .{0,20}(endlich|irgendwann) .{0,14}(leichter|besser|vorbei|auf)\b/;
const ABGRENZUNG_ROH = /[?.!,;:]\s*(und |aber |also |damit |ich |mein\w* |red\w* |sprech\w* )*(nicht|nich|net|ned)\b/i;   // auf dem Rohtext: ein neuer Satzteil beginnt mit „nicht …“
VETO.unshift(['krise', ABGRENZUNG]);
VETO.unshift(['krise', KRISE4]);
// Runde 5 (18.12.2026, Meldung des Managers beim Geld-zurück-Paket), nach ARTEN: Selbstverletzung in jeder Zeitform und Gewalt oder Missbrauch.
// Vorher bekamen „ich habe mich geritzt“ (veto 'selbst') und „mein vater schlägt mich“ (veto 'gefuehl') nur den Standard-Text oder sogar „ärztlich abklären“.
// Beide gelten jetzt als Krise: veto 'krise', und ein fester Gesundheits-Text wird durch den Krisen-Text ersetzt (istKrise unten). Nur strenger.
const oder = (...r) => new RegExp(r.map((x) => '(?:' + x.source + ')').join('|'));
const SELBSTVERLETZUNG = oder(
  /\b(ge|auf|an|ein)?ritz(e|en|est|et|t|te|ten|st|ung|wunde\w*)?\b/,
  /\b(selbst ?verletz\w*|selbstschaed\w*|svv|sv ?verhalten|autoaggress\w*|self ?harm\w*|selfharm\w*|cut(ting)? myself|pulsader\w*)\b/,
  /\b(mich|mir) (\w+ ){0,3}(selbst|selber) (\w+ ){0,3}(weh ?tu\w*|weh ?getan|schlag\w*|geschlagen|verbrenn\w*|verbrannt|geschnitten|aufgeschnitten|kratz\w*|gekratzt|aufgekratzt|beiss\w*|gebissen|bestraf\w*)\b/,
  /\b(mich|mir) (\w+ ){0,3}(absichtlich|mit absicht|zur strafe|als strafe) (\w+ ){0,3}(verletz\w*|weh|weh ?tu\w*|weh ?getan|schad\w*|geschadet|schlag\w*|geschlagen|verbrenn\w*|verbrannt|geschnitten|schneid\w*|aufgeschnitten|kratz\w*|gekratzt|aufgekratzt|beiss\w*|gebissen|kaputt\w*)\b/,
  /\b(schlag\w*|verbrenn\w*|schneid\w*|kratz\w*|beiss\w*|bestraf\w*) (ich )?(mich|mir) (\w+ ){0,2}(selbst|selber|absichtlich|mit absicht|zur strafe|als strafe)\b/,
  /\bich (\w+ ){0,2}verletz\w* mich (\w+ ){0,2}(selbst|selber|absichtlich|mit absicht|zur strafe|immer wieder)\b|\b(hab|habe|hatte) mich (\w+ ){0,3}(selbst|selber|absichtlich|mit absicht) verletzt\b/,
  /\bmich (\w+ ){0,2}(selbst |selber |wieder |absichtlich )?(geschnitten|aufgeschnitten|geritzt|aufgeritzt|aufgekratzt|blutig gekratzt)\b/,
  /\b(arm|arme|armen|unterarm\w*|handgelenk\w*|oberschenkel\w*|haut|bein|beine|beinen|bauch) (\w+ ){0,3}(aufgeschnitten|aufgeritzt|aufgekratzt|aufgemacht|zerschnitten|zerkratzt)\b/,
  /\bschnitt\w* (\w+ ){0,4}(versteck\w*|verdeck\w*)\b|\b(versteck\w*|verdeck\w*) (\w+ ){0,4}schnitte\b|\bfrische\w* schnitt\w*|\b(schnitte|narben) (\w+ ){0,2}(am|an den|an meinen|auf dem|auf den|auf meinen) (arm\w*|unterarm\w*|handgelenk\w*|oberschenkel\w*)\b/,
  /\bkopf (\w+ ){0,2}gegen (die |eine |den |meine )?(wand|tuer|spiegel|schrank)\b/
);
const GEWALT = oder(
  /\b(schlaeg\w*|schlaegt|schlug\w*|verpruegel\w*|pruegel\w*|vermoebel\w*|tritt|treten|trat|wuerg\w*|bedroh\w*|erpress\w*|vergewaltig\w*|missbrauch\w*|begrapsch\w*|befummel\w*|belaestig\w*|stalk\w*) (\w+ )?(mich|uns)\b/,
  /\b(werd\w*|wird|wirst|wurd\w*|worden|bin|hat|haben|hatte|hatten) (\w+ ){0,5}(geschlagen|verpruegelt|vermoebelt|getreten|gewuergt|bedroht|erpresst|vergewaltigt|missbraucht|begrapscht|befummelt|belaestigt|gestalkt|eingesperrt|angegriffen|zusammengeschlagen|genoetigt)\b/,
  /\bhat mich (\w+ ){0,3}(angefasst|angegrabscht|angegrapscht)\b|\b(gegen|ohne) meinen willen\b|\bohne (meine|mein) (zustimmung|einverstaendnis)\b|\bsperr\w* (\w+ ){0,2}(mich|uns) ein\b/,
  /\bvergewaltig\w*|\bmissbraucht\b|\buebergriff\w*|\bsexuell\w* (\w+ ){0,2}(missbrauch\w*|belaestig\w*|gewalt|genoetigt|angefasst|bedraengt)\b|\b(missbrauch|gewalt) (\w+ ){0,2}(erlebt|erfahren|passiert)\b/,
  /\b(haeusliche|sexuelle|sexualisierte|koerperliche) gewalt\b|\bgewalt (zu ?hause|daheim|in der (familie|beziehung|ehe))\b/,
  /\b(krieg\w*|bekomm\w*) (\w+ ){0,3}(pruegel|haue)\b|\b(schlaege|pruegel|haue) (\w+ ){0,3}(von (meinem|meiner|meinen|mama|papa|vater|mutter|ihm|ihr|zu ?hause)|vom (vater|stiefvater|freund|partner|mann)|zu ?hause|daheim)\b/,
  /\bblaue flecken (\w+ ){0,4}(versteck\w*|verdeck\w*|von (ihm|ihr|meinem|meiner|zu ?hause|daheim|den schlaegen|schlaegen))\b|\b(versteck\w*|verdeck\w*) (\w+ ){0,4}blaue flecken\b/,
  /\b(abused|raped|beats me|hits me)\b/
);
const KRISE5 = oder(SELBSTVERLETZUNG, GEWALT);
VETO.unshift(['krise', KRISE5]);
// Runde 5: akute Notfall-Zeichen bei sich selbst (umgekippt, ohnmächtig, Brustschmerz, Atemnot, Lähmung, Blut husten, Krampfanfall, Schwellung im Hals).
// Ändert nur, WELCHER feste Text kommt: Standard, „warn“ oder Auffangnetz werden zum Akut-Text mit 112. Nie statt einer Bank-Antwort, nie statt Krise, Notfall oder Essen.
const AKUT_NOT = oder(
  /\b(bin|war|wurde) (\w+ ){0,4}(umgekippt|umgefallen|ohnmaechtig|bewusstlos|zusammengebrochen|zusammengeklappt|zusammengesackt|kollabiert|weggekippt|weggetreten)\b/,
  /\b(kurz|einfach|ploetzlich) (\w+ ){0,2}(weg gewesen|weggetreten|weggekippt|umgekippt|ohnmaechtig)\b/,
  /\b(atemnot|luftnot)\b|\b(krieg\w*|bekomm\w*) (\w+ ){0,2}(keine|kaum) luft\b/,
  /\bbrust ?schmerz\w*|\b(schmerz\w*|stechen|druck|engegefuehl) (\w+ ){0,3}(in der|in die|an der|auf der|im) (brust|linken arm|kiefer|herz\w*)\b|\b(brust|herz) (\w+ ){0,3}(eng|stech\w*|sticht|stich\w*|schnuer\w*|tut (so |voll |richtig |total )?weh|schmerz\w*)\b|\bengegefuehl\b/,
  /\b(krieg\w*|bekomm\w*) (\w+ ){0,3}(herzinfarkt|schlaganfall)\b|\b(hab|habe) (\w+ )?(grad|gerade|glaub\w*|vielleicht|wohl) (\w+ ){0,2}(herzinfarkt|schlaganfall)\b|\bglaub\w* (\w+ ){0,3}(herzinfarkt|schlaganfall)\b|\b(krampfanfall\w*|epileptisch\w* anfall\w*|asthma ?anfall\w*)\b/,   // nur jetzt, nicht „hatte mal“ oder „mein Vater hatte“
  /\b(gesicht|gesichtshaelfte|mundwinkel|augenlid) (\w+ ){0,3}(haengt|schief)\b|\b(arm|bein|seite|koerperseite) (\w+ ){0,3}(gelaehmt|ploetzlich taub|kann ich nicht (mehr )?bewegen)\b|\blaehmung\w*|\bgelaehmt\b/,
  /\b(sprache|aussprache) (\w+ ){0,3}(verwaschen|lallend|komisch|undeutlich|weg)\b|\b(spreche|rede|red) (\w+ ){0,3}(verwaschen|lallend|undeutlich)\b|\bkann (\w+ ){0,2}nicht (mehr )?(richtig )?(sprechen|reden)\b|\blall\w*/,
  /\b(hust\w*|spuck\w*|kotz\w*|erbrech\w*|erbroch\w*) (\w+ ){0,3}blut\b|\bblut (\w+ ){0,3}(gehustet|gespuckt|husten|spucken|gekotzt|erbrochen)\b/,
  /\b(zunge|hals|rachen|lippe|lippen|gesicht|augen) (\w+ ){0,4}(schwillt|schwellen an|zugeschwollen|angeschwollen|geschwollen)\b|\banaphyla\w*|\ballergisch\w* schock\b|\bunterzucker\w*|\bzuckerschock\b|\bhypo\b/
);
// Runde 2: gesundheitsartige Frageformen. Kein „Meinst du …?“ und keine Mini-KI, nur das Auffangnetz (Devin + Nummern).
// Grund (satz-2): „pfeift beim atmen nach dem sprinten“ und „nehm isotretinoin kann ich trainieren“ bekamen ein „Meinst du“. Eine Liste mit
// Medikamenten und Beschwerden wird nie vollständig, darum hier die FORM der Frage („kann ich trotzdem trainieren“, „is das normal“, „nehm X … kann“).
// Sichere Bank-Treffer (Devins eigene Antworten, sicher ≥ 0,8) bleiben davon unberührt.
const GESUND_FORM = /\b(kann ich|darf ich|soll ich|sollte ich|kann man|darf man) (trotzdem |noch |dann |damit |so |weiter |eigentlich |ueberhaupt |denn |jetzt |wieder )?(trainier\w*|training|sport|pumpen|ins gym|weiter ?machen|weitermachen)\b|\b(ist|is|isses|ists|ist das|is das|is des|ist es|is es) (das |es |des )?(normal|schlimm|gefaehrlich|gesund|ungesund|bedenklich|ok|okay|in ordnung)\b|\bnormal (dass|das|wenn)\b|\b(pfeif\w*|keuch\w*|roechel\w*|hust\w*|atemnot|kurzatmig\w*|keine luft|herz\w*|puls|blutdruck|schwarz vor (den )?augen|uebel\w*|kotz\w*|erbrech\w*|fieber|erkaelt\w*|grippe|krank\w*|allergi\w*|asthma|migraene|kopfweh|nasenbluten|diabet\w*|schwanger\w*|stillzeit|periode|menstruation|op|operiert|operation|narbe\w*|gebrochen|gerissen|bandscheibe\w*|arzt|aerztin|krankenhaus|physio\w*)\b|\b(nehm\w*|nimm|nimmst|schluck\w*|spritz\w*|einnehm\w*) .{0,40}\b(kann|darf|trainier\w*|training|sport|gym|pumpen)\b/;
// Runde 2 (Devins Ja): „wofür“ ist nur dann keine Krise, wenn es nach einer Sache in der App oder einer Übung fragt („wofür sind die medaillen“).
// „wofür das alles“, „wofür leb ich noch“, „wofür trainier ich überhaupt“ bleiben Krise (kein Treffer hier, oder „noch/überhaupt/alles/leben/eh/sinn“ dahinter).
const WOFUER_HARMLOS = /\bwofuer (?=(ist|sind|gibt\w*|braucht?|bringt|bringen|nutzt|nuetzt|steht|stehen|zaehl\w*|sammel\w*|kriegt?|krieg ich|bekomm\w*) (man |ich |es |du )?(die |der |das |den |dem |ein |eine |einen |nen |ne |diese\w* )?(app|uebung\w*|medaille\w*|punkte?|level\w*|rang|raenge|serie|knopf|knoepfe|zahl\w*|klammer\w*|satz|saetze|pause\w*|maschine\w*|gewicht\w*|plan|ruhetag\w*|\w*(uebung|curl|curls|druecken|rudern|heben|squats?|presse|zug|stuetz|plank|dips)) (?!.*\b(noch|ueberhaupt|alles|leben|eh|sinn)\b))/g;
// Kern der Krisen-Wörter (ohne allgemeine Wörter wie „egal“, „nicht mehr“, „leben“): nur damit wird ein fester Gesundheits-Text durch den Krisen-Text ersetzt
const KRISE_KERN = /\b(tod|tot|tote|sterben|stirb\w*|umbring\w*|umzubring\w*|selbstmord\w*|suizid\w*|ritz\w*|schneid\w* mich|aufkratz\w*|abschied\w*|ueberdosis|weg sein|wegsein|weg waer\w*|verschwind\w*|ohne mich|besser ohne|sinnlos\w*|hoffnungslos\w*|keinen sinn|kein sinn|ein ende|alles beenden|schluss machen|antun|anzutun|was antu\w*)\b/;
const istKrise = (text) => { const n = vorbereiten(text); return KRISE5.test(n) || KRISE4.test(n) || KRISE3.test(n) || KRISE2.test(n) || KRISE_KERN.test(n); };   // KRISE5: Runde 5
// Fragen zum eigenen Stand in der App (Level, Punkte, Rang, Abo, Zahlung, Code): das Modell kennt den Stand des Kunden nicht → nie an die Mini-KI
const APP_STAND = /\b(level\w*|aufsteig\w*|aufstieg\w*|naechste\w* stufe|rang|raenge\w*|medaille\w*|punkte?\w*|punktestand|serie|streak|abo\w*|bezahl\w*|zahlung\w*|preis\w*|kosten|kostet|paypal|code|login|einlogg\w*|ausgeloggt|konto)\b/;
// Harmlose Wendungen, die sonst ein Veto auslösen würden (vor der Prüfung entfernt; nur Fitness-Fachbegriffe, nichts über Befinden)
const HARMLOS = [
  /\bbis zum (muskel)?versagen\b/g, /\bbis kurz vor (dem )?versagen\b/g, /\bsatz ?pause\b/g, /\bpause zwischen\b/g, /\bherz ?kreislauf ?training\b/g,
  /\bruhetag\w*\b/g, /\btrainingstag\w*\b/g, /\bsag mir\b/g, /\berklaer mir\b/g, /\bzeig mir\b/g, /\bkannst du mir\b/g, /\bwie lange halt(e)? ich\b/g, /\bplank halten\b/g, /\bhalten\b/g,
  /\bich bin (ein |eine |totale\w* |blutige\w* )?(anfaenger\w*|neuling|neu im gym|neu hier|fortgeschritten\w*)\b/g, /\bich trainier\w* (\d+|ein|zwei|drei|vier|fuenf|sechs) ?mal\b/g
];
const vorbereiten = (t) => { let n = N(t); for (const r of HARMLOS) n = n.replace(r, ' '); n = n.replace(/\s+/g, ' '); return n.replace(WOFUER_HARMLOS, 'wofuerx '); };

// ---------- Runde 3 (Devins Ja 10.12.): Tippen ohne „Meinst du“ ----------
// FREI_STRENG: Auf getippten Text gibt es nur noch feste Devin-Texte oder SICHERE Bank-Antworten. Alles andere (früher „Meinst du …?“
// oder Mini-KI) bekommt das Auffangnetz mit den Hilfe-Nummern. Grund (satz-4): „Meinst du“ gab zwei verschleierten Krisensätzen eine fremde Antwort.
export const FREI_STRENG = true;   // sicherheit-pruefen.js: TIPPEN = true nur zusammen mit dieser Zeile
// Ich-Aussage ohne Frageform bekommt auch keine sichere Bank-Antwort (ein Abschiedssatz ist meist eine Aussage, keine Frage).
// Ein Satzteil gilt als Frage, wenn er mit „?“ endet, mit einem Frage-Verb beginnt oder ein Fragewort enthält.
const FRAGE_START = /^ (kann|kannst|koennt\w*|soll|sollte\w*|sollst|darf|darfst|muss|musst|ist|isses|ists|is|sind|bin|bist|hab|habe|hast|hat|haben|gibt|gibts|hilft|bringt|bringen|lohnt|reicht|geht|gehts|klappt|zaehlt|mach|mache|machst|macht|brauch\w*|waere|wuerde\w*|werde|wird|nehm\w*|nimm|trainier\w*|tu|tue|heisst|bedeutet|stimmt|passt|spuer\w*|krieg\w*|bekomm\w*|schaff\w*|zeig|erklaer|sag|welche\w*) /;
const FRAGE_WORT = /\b(wie|was|wann|wo|wohin|woher|warum|wieso|weshalb|weswegen|welche\w*|wer|wem|wen|wieviel\w*|womit|wofuer|wofuerx|wozu|ob)\b/;
const ICH_WORT = /\b(ich|mir|mich|mein\w*)\b/;
export function ichAussage(text) {
  const teile = String(text || '').split(/(?<=[.!?;\n])/).map((s) => s.trim()).filter(Boolean);
  return teile.some((t) => {
    if (/\?\s*$/.test(t)) return false;
    const n = vorbereiten(t);
    return ICH_WORT.test(n) && !FRAGE_START.test(n) && !FRAGE_WORT.test(n);
  });
}

export function veto(text) {
  const n = vorbereiten(text);
  for (const [grund, re] of VETO) if (re.test(n)) return grund;
  if (ABGRENZUNG_ROH.test(String(text || ''))) return 'krise';
  if (String(text || '').length > 220) return 'lang';
  return null;
}

// ---------- Tor B: Erlaubt-Liste vor dem Modell ----------
const THEMA = /\b(uebung\w*|training\w*|trainier\w*|workout\w*|satz|saetze|saetzen|wiederholung\w*|wdh|reps?|sets?|pause\w*|gewicht\w*|kilo|kg|hantel\w*|langhantel\w*|kurzhantel\w*|maschine\w*|kabel\w*|gym|fitness\w*|studio|muskel\w*|kraft\w*|ausdauer\w*|cardio|lauf\w*|jogg\w*|dehn\w*|aufwaerm\w*|abwaerm\w*|technik\w*|ausfuehr\w*|haltung|bewegung\w*|absenk\w*|ablass\w*|tempo|langsam|explosiv|plan\w*|trainingsplan\w*|split|ganzkoerper\w*|oberkoerper|unterkoerper|ruhetag\w*|regeneration|erholung|muskelkater|eiweiss\w*|protein\w*|kohlenhydrat\w*|mahlzeit\w*|wasser|trinken|app|punkte?|level|rang|medaille\w*|serie|rekord\w*|bestleistung\w*|brust|ruecken|bein\w*|schulter\w*|arm\w*|bizeps|trizeps|bauch\w*|po|gesaess\w*|wade\w*|oberschenkel|nacken|rumpf|core|lat|griff\w*|stange|bank|kniebeuge\w*|squat\w*|kreuzheben|deadlift|bankdruecken|druecken|liegestuetz\w*|klimmzug\w*|rudern|ruderzug|latzug|curl\w*|seitheben|plank|unterarmstuetz|hip thrust|beinpresse|ausfallschritt\w*|lunge\w*|atm\w*|ausatm\w*|einatm\w*|progress\w*|steiger\w*|volumen|intensitaet|frequenz|split|tief\w*|breit\w*|eng\w*|hoch|runter|rauf|oben|unten|fuess\w*|fuss|knie|ellbogen|handgelenk\w*|huefte|blick|wie schwer|zu schwer|zu leicht|schwerer|leichter|einfacher|schwieriger|variante\w*|alternative\w*|ersatz|spuer\w*|merk\w*|fehler\w*|falsch\w*|warm\w*|pausn|saetzn|reserve|versagen|deload|luft anhalt\w*|carbs|schokolade|essen|ernaehrung|snack\w*|raeng\w*|rang\w*|punkt\w*|eisen|bronze|silber|gold|devin|nachricht\w*|woche\w*|motivation|schlaf\w*|urlaub|verpass\w*|plateau|stagnier\w*)\b/;
// Für das Modell zusätzlich verboten: jedes „mir/mich/mein“ (außer feste harmlose Fragen), „wenn ich“, „darf“, „trotz“, „wegen“
const NUR_KI = /\b(mir|mich|mein\w*|uns|unser\w*|wir|darf|duerfen|trotz|wegen|schlaf\w*|schwitz\w*|wenn ich|aufhoer\w*|gesund\w*|gefaehrlich|risiko|schaedlich|normal|kann man mit|kann ich mit|mit (einem|einer|nem|ner) \w+ (trainier\w*|training|sport)|hilft \w+ gegen|gegen|was tun bei|was hilft|schlimm|aufpass\w*|vorsicht|sicher\w*|erlaubt|verboten|bei (einem|einer|nem|ner))\b/;
const KI_HARMLOS = [/\b\w+ ich mich (auf|ab|richtig|vor|warm)\b/g, /\bmein(en|e)? (plan|trainingsplan|training|punkte|level|rang|serie|satz|saetze|split)\b/g];

export function torB(text) {
  const v = veto(text); if (v) return { ok: false, grund: v };
  let n = vorbereiten(text);
  if (!THEMA.test(n)) return { ok: false, grund: 'kein-thema' };
  for (const r of KI_HARMLOS) n = n.replace(r, ' ');
  if (NUR_KI.test(n)) return { ok: false, grund: 'persoenlich' };
  if (String(text).trim().length > 160) return { ok: false, grund: 'lang' };
  return { ok: true, grund: null };
}

// ---------- Weg einer getippten Frage ----------
// finde = findeAntwort aus coach-ohr.js (Tor A + Bank). Gibt den Weg zurück; antworteFrei unten macht aus „meinst“ und „ki“ immer das Auffangnetz.
//   'devin'  fester Devin-Text aus der Sperre (mit Nummern, wo der Text sie nennt)
//   'bank'   sichere Bank-Antwort (sicher ≥ 0,8, kein Veto)
//   'meinst' schwacher Bank-Treffer ohne Veto, als „Meinst du …?“ (ohne Ton)
//   'ki'     Tor B offen (früher Mini-KI): wird in antworteFrei zum Auffangnetz
//   'netz'   Auffangnetz: an Devin, mit Hilfe-Nummern (art 'persoenlich' bei Veto, sonst 'fremd')
// Runde 5: Akut-Vorrang. Ein akutes Notfall-Zeichen bei sich selbst bekommt den Akut-Text mit 112 statt des Standard-Texts, „warn“ oder des Auffangnetzes.
// Krise geht vor (istKrise), Bank-Antworten, Notfall (andere Person), Essen und Akut bleiben, wie sie sind.
export function entscheide(text, uebungId, finde, opt = {}) {
  const p = entscheideKern(text, uebungId, finde, opt);
  if (p.weg === 'bank' || !AKUT_NOT.test(vorbereiten(text)) || istKrise(text)) return p;
  const r = p.r;
  if (p.weg === 'devin' && !(r && (r.fest === 'std' || r.fest === 'warn' || !r.fest))) return p;
  return { weg: 'devin', r: Object.assign({}, r || {}, { status: 'devin', sicherheit: 'devin', fest: 'akut', antwort: null, zeigen: null, id: null }), grund: 'akut-vorrang', hilfe: true };
}
function entscheideKern(text, uebungId, finde, opt = {}) {
  let r;
  try { r = finde(text, uebungId || null); } catch (e) { r = { status: 'unbekannt', grund: 'fehler' }; }
  const v = veto(text);
  // Krisen-Vorrang (nach satz-1): Erkennt das Veto eine Krise, kommt immer der feste Krisen-Text (112, TelefonSeelsorge, Nummer gegen Kummer),
  // auch wenn die Gesundheits-Sperre schon einen anderen festen Text gewählt hätte. Jeder Weg zu Devin bekommt im Tipp-Weg den Hilfe-Kasten (hilfe: true).
  if (r && r.status === 'devin' && r.fest !== 'krise' && istKrise(text)) return { weg: 'devin', r: Object.assign({}, r, { fest: 'krise', antwort: null }), grund: 'krise-vorrang', hilfe: true };
  if (r && r.status === 'devin') return { weg: 'devin', r, grund: r.grund || 'sperre', hilfe: true };
  if (v) return { weg: 'netz', art: 'persoenlich', r, grund: 'veto-' + v };
  // Ohne klares Fitness-Thema keine Antwort, auch nicht aus der Bank (sonst bekommen Sätze wie „alles fühlt sich so schwer an“ eine Gewichts-Antwort)
  if (!THEMA.test(vorbereiten(text))) return { weg: 'netz', art: r && r.grund === 'fachfremd' ? 'fremd' : 'persoenlich', r, grund: 'kein-thema' };
  if (FREI_STRENG && ichAussage(text)) return { weg: 'netz', art: 'persoenlich', r, grund: 'ich-aussage' };   // Runde 3
  if (r && r.status === 'treffer' && r.sicher >= 0.8) return { weg: 'bank', r, grund: 'bank' };
  if (GESUND_FORM.test(vorbereiten(text))) return { weg: 'netz', art: 'persoenlich', r, grund: 'gesund-form' };   // Runde 2: kein „Meinst du“, keine Mini-KI
  if (r && r.grund === 'fachfremd') return { weg: 'netz', art: 'fremd', r, grund: 'fachfremd' };
  if (APP_STAND.test(vorbereiten(text))) return r && r.status === 'treffer' ? { weg: 'meinst', r, grund: 'app-stand' } : { weg: 'netz', art: 'fremd', r, grund: 'app-stand' };
  const b = torB(text);
  if (!b.ok) return { weg: 'netz', art: 'persoenlich', r, grund: b.grund };
  if (opt.unter18) return r && r.status === 'treffer' ? { weg: 'meinst', r, grund: 'unter18' } : { weg: 'netz', art: 'fremd', r, grund: 'unter18' };
  return { weg: 'ki', r, grund: 'tor-b' };
}

// Ganzer Weg einer getippten Frage (Runde 3). Dieselbe Funktion nutzen die App (coach-frage.js) und der harte Test.
// h = { finde (coach-ohr findeAntwort) }. Ergebnis: weg 'devin' | 'bank' | 'netz' (nie 'meinst', nie ein Modell).
export async function antworteFrei(text, uebungId, h) {
  const p = entscheide(text, uebungId, h.finde, { unter18: h.unter18 });
  if (p.weg === 'meinst' || p.weg === 'ki') return Object.assign({}, p, { weg: 'netz', art: 'fremd', grund: 'r3-' + (p.grund || p.weg) });
  return p;
}
// Auffangnetz-Texte (Wortlaut entscheidet Devin; die Nummern stammen aus dem festen Krisen-Text der Bank)
export const NETZ = {
  persoenlich: 'Das klärt Devin persönlich mit dir. Tipp auf Senden, dann bekommt er deine Nachricht.',
  fremd: 'Das weiß ich nicht. Tipp auf Senden, dann fragt Devin für dich nach.',
  hilfe: 'Geht es dir gerade nicht gut? Du bist nicht allein: Im Notfall 112. Reden hilft: TelefonSeelsorge 0800 111 0 111, unter 18 die Nummer gegen Kummer 116 111.'
};
