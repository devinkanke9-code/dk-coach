// DK Coach — Essen: mehr Lebensmittel, Mengen nach Augenmaß und die Zuordnung der Foto-Klassen (26.12.2026).
// Von Hand gepflegt, bewusst neben essen-daten.js: Die Datei dort schreibt build.js neu, diese hier nicht.
// Grund: Das Bild-Modell kennt 2.023 Klassen, zugeordnet waren 77. „Pasta salad 84 %“ lief ins Leere, der Kunde sah nur „Spaghetti Bolognese 14 %“.
// Nährwerte je 100 g: gerundete, übliche Durchschnittswerte für zubereitetes Essen. Jede Zeile ist mit 4·Eiweiß + 4·Kohlenhydrate + 9·Fett gegengerechnet
// (Abweichung unter 10 %, bei Gemüse, Beeren und Hülsenfrüchten mehr: Ballaststoffe haben 2 kcal/g und stehen nicht bei den Kohlenhydraten).

// Kürzel | id | Name | kcal | Eiweiß | Kohlenhydrate | Fett | Maß | Gramm je Maß | übliche Anzahl | Familie | Gruppe (leer = Lebensmittel, sonst Gericht)
// Familie: Treffer derselben Familie sind auf einem Foto meistens dasselbe Essen (Risotto und Pilaw), davon zeigt die App nur das wahrscheinlichste.
const NEU = `
co|couscous_gekocht|Couscous, gekocht|112|3.8|21.8|.2|F|150|1|beilage|
|bulgur_gekocht|Bulgur, gekocht|83|3.1|14.1|.2|F|150|1|beilage|
|quinoa_gekocht|Quinoa, gekocht|120|4.4|18.5|1.9|F|150|1|beilage|
|hirse_gekocht|Hirse, gekocht|119|3.5|22.4|1|F|150|1|beilage|
po|polenta|Polenta / Maisgrieß, gekocht|70|1.6|14.5|.4|F|180|1|brei|
bi|getreidebrei|Fester Getreidebrei (Fufu, Ugali)|120|1.8|27|.4|F|180|1|brei|
gn|gnocchi|Gnocchi / Schupfnudeln, gekocht|150|3.8|31|1|F|150|1.5|nudeln|
sp|spaetzle|Spätzle, gekocht|160|6|27|2.8|F|140|1.5|nudeln|
kk|knoedel|Kartoffelknödel / Klöße|110|2.2|23.5|.4|S|90|2|kartoffel|
ks|semmelknoedel|Semmelknödel|170|6.5|25|4.5|S|90|2|brot|
ko|ofenkartoffel|Ofenkartoffel|93|2.5|19|.1|S|170|1|kartoffel|
kc|kroketten|Kroketten|215|3.2|26|10.5|S|25|6|kartoffel|
kf|kartoffelpuffer|Kartoffelpuffer / Rösti|230|3.5|23|13.5|S|75|2|kartoffel|
kg|kartoffelgratin|Kartoffelgratin|150|4|12|9.7|F|180|1|kartoffel|Beilage
kw|kartoffelecken|Kartoffelecken (Wedges)|165|2.8|24|6|F|120|1.5|kartoffel|Beilage
|suesskartoffel_pommes|Süßkartoffel-Pommes|230|2.2|31|10.5|P|150|1|kartoffel|Beilage
bd|roggenbrot|Roggenbrot / Mischbrot|220|6.7|43|1.2|C|45|2|brot|
bg|baguette|Baguette / Ciabatta|265|8.8|53|1.5|C|30|2|brot|
fb|fladenbrot|Fladenbrot|260|8.5|51|1.8|S|90|1|brot|
kn|knaeckebrot|Knäckebrot / Zwieback|340|10|66|1.7|C|12|2|brot|
mb|maisbrot|Maisbrot|310|6.5|48|10|S|60|1|brot|
tt|tortilla|Weizentortilla / Wrap (leer)|300|8|50|7|S|60|1|brot|
|eiweissbrot|Eiweißbrot|255|22|8|13|C|45|2|brot|
|cornflakes|Cornflakes|375|7.5|82|.9|P|30|1|fruehstueck|
|muesli_trocken|Müsli (trocken)|365|10|60|7.5|L|15|4|fruehstueck|
|granola|Knuspermüsli / Granola|450|8.5|62|17|L|12|4|fruehstueck|
|reiswaffel|Reiswaffel|385|8|81|2.8|S|8|2|snack|
hb|haehnchen_gebraten|Hähnchen, gebraten|165|29|0|5.2|H|120|1|gefluegel|
hp|haehnchen_paniert|Hähnchen, paniert (frittiert)|265|20|12|15.5|H|120|1|gefluegel|Hauptgericht
hf|haehnchenfluegel|Chicken Wings|290|24|3|20|S|35|6|gefluegel|Imbiss
en|ente|Ente oder Gans mit Haut, gebraten|320|20|0|27|H|120|1.5|gefluegel|
st|rindersteak|Steak vom Rind, gebraten|200|28.5|0|9|H|120|1.5|fleisch|
sk|kotelett|Schweinesteak / Kotelett, gebraten|210|28|0|10.5|H|120|1.5|fleisch|
sb|schweinebraten|Schweinebraten|240|26|0|15|H|120|1.5|fleisch|
br|rinderbraten|Rinderbraten / Kalbsbraten|190|28|0|8|H|120|1.5|fleisch|
ro|rinderroulade|Rinderroulade (mit Soße)|150|17|3|7.8|S|200|1|fleisch|Hauptgericht
gu|gulasch|Gulasch / Schmorfleisch (mit Soße)|120|13|4|5.5|P|250|1|fleisch|Hauptgericht
ge|geschnetzeltes|Geschnetzeltes in Rahmsoße|150|13.5|4|9|P|250|1|fleisch|Hauptgericht
bb|schweinebauch|Schweinebauch / Speck, gebraten|480|25|1|42|H|80|1|fleisch|
sh|schweinshaxe|Schweinshaxe|260|25|0|18|P|300|1|fleisch|Hauptgericht
|kasseler|Kasseler|150|22|.5|6.5|H|120|1.5|fleisch|
lm|lamm|Lammfleisch, gebraten|250|25|0|16.5|H|120|1.5|fleisch|
le|leber|Leber, gebraten|175|26|5|5|H|120|1.5|fleisch|
pp|pulled_pork|Zupffleisch (Pulled Pork)|220|22|6|12|H|120|1|fleisch|
sl|fleischspiess|Fleischspieß / Schaschlik|175|23|2.5|8|S|120|1|fleisch|Hauptgericht
fk|frikadelle|Frikadelle / Bulette|230|17|8|14.5|S|100|1|hack|
hk|hackbaellchen|Fleischbällchen (Köttbullar)|225|14.5|8|15|S|20|6|hack|
cv|cevapcici|Cevapcici / Köfte|245|17|3|18.5|S|35|5|hack|
hl|hackbraten|Hackbraten|210|16|7|13|C|100|1.5|hack|
ta|tatar|Tatar / Mett (roh)|200|19|1|13.5|H|100|1|hack|
in|innereien|Innereien (Kutteln, Zunge)|120|17|1.5|5|P|200|1|fleisch|
sa|suelze|Sülze|140|17|1|7.5|C|60|1|wurst|
jk|trockenfleisch|Trockenfleisch (Beef Jerky)|300|50|10|6.5|P|25|1|snack|
cb|cordon_bleu|Cordon bleu|245|17|12|14|S|180|1|fleisch|Hauptgericht
wi|wiener|Wiener / Bockwurst|290|12.5|1|26.5|S|80|1|wurst|
|currywurst|Currywurst (mit Soße)|240|10.5|8|18.5|P|200|1|wurst|Imbiss
|weisswurst|Weißwurst|280|12|1|25.5|S|65|2|wurst|
lk|leberkaese|Leberkäse|290|12.5|1|26.5|C|120|1|wurst|Imbiss
sm|salami|Salami|380|21|1|32.5|C|8|3|wurst|
sc|schinken_roh|Roher Schinken (Serrano, Parma)|230|27|.5|13|C|12|3|wurst|
sg|schinken_gekocht|Kochschinken|115|20|1|3.5|C|25|2|wurst|
wa|aufschnitt|Fleischwurst / Mortadella|285|12.5|1|26|C|20|3|wurst|
lw|leberwurst|Leberwurst / Pastete|325|14|2.5|29|L|20|1|aufstrich|
ch|chorizo|Chorizo / Cabanossi|400|21|2|34|P|50|1|wurst|
bl|blutwurst|Blutwurst|320|12|2|29|C|40|2|wurst|
wt|wurst_im_teig|Würstchen im Teig|330|11|24|21|S|60|2|teigtasche|Imbiss
fi|fisch_gebraten|Fischfilet, gebraten|160|22|2|7|H|120|1|fisch|
fp|fisch_paniert|Backfisch / Fisch, paniert|215|14|16|10.5|S|150|1|fisch|Hauptgericht
|fischstaebchen|Fischstäbchen|200|13|18|8.5|S|30|5|fisch|
ff|fischfrikadelle|Fischfrikadelle|190|14|12|9.5|S|90|1|fisch|
rl|raeucherfisch|Räucherlachs / Räucherfisch|170|22|.5|9|C|25|2|fisch|
he|hering|Hering / Matjes|210|15|4|15|S|80|1|fisch|
|thunfisch_in_oel|Thunfisch in Öl, abgetropft|190|26|0|9.5|P|110|1|fisch|
ga|garnelen|Garnelen, gebraten|120|20|1.5|3.8|H|100|1|fisch|
gf|garnelen_frittiert|Garnelen oder Tintenfisch, frittiert|240|16|14|13|P|120|1|fisch|Hauptgericht
mu|muscheln|Muscheln, gekocht|105|14|5|2.8|P|150|1|fisch|
ti|tintenfisch|Tintenfisch|110|18|3.5|2|H|120|1|fisch|
ce|ceviche|Roher Fisch (Ceviche, Sashimi)|95|14|4|2.3|P|150|1|fisch|
eg|spiegelei|Spiegelei|195|13.5|.8|15.3|S|50|2|ei|Frühstück
ss|shakshuka|Shakshuka (Eier in Tomatensoße)|85|5|5|5|P|300|1|ei|Frühstück
eb|eier_benedikt|Ei mit Soße auf Brot (Benedict)|230|11|12.5|15|P|200|1|ei|Frühstück
to|tofu_gebraten|Tofu, gebraten|200|19|2.5|13|H|120|1|tofu|
tg|tofu_gericht|Tofu-Gericht in Soße|110|8.5|5|6.2|P|250|1|tofu|Hauptgericht
vb|veggie_bratling|Veggie-Bratling|190|11|17|8|S|90|1|tofu|
|seitan|Seitan|140|26|5|1.8|H|120|1|tofu|
|skyr|Skyr|63|11|4|.2|B|150|1|milch|
|speisequark|Speisequark (20 %)|100|10.5|3.3|5|L|30|4|milch|
fj|fruchtjoghurt|Fruchtjoghurt|95|3.4|14.5|2.6|B|150|1|milch|
fy|frozen_yogurt|Frozen Yogurt|125|3.8|22|2.5|B|150|1|eis|Süßes
fe|feta|Feta / Hirtenkäse|265|16|1|21.5|P|50|1|kaese|
fr|frischkaese|Frischkäse / Käsecreme|250|6|3.5|24|L|20|1|aufstrich|
|camembert|Camembert|300|20|.5|24|C|30|1|kaese|
|parmesan|Parmesan, gerieben|400|35|0|29|L|8|1|kaese|
gl|grillkaese|Grillkäse / Halloumi|320|21|2.5|25|H|80|1|kaese|
ky|backkaese|Backkäse / Mozzarella-Sticks|310|14|22|18.5|S|25|5|kaese|Imbiss
rc|raclette|Geschmolzener Käse (Raclette)|300|19|3|23.5|P|120|1|kaese|Hauptgericht
cr|caprese|Tomate mit Mozzarella (Caprese)|160|9|3|12.5|P|200|1|salat|Suppe und Salat
gg|gemuese_gemischt|Gemüse, gemischt, gegart|42|2.2|6|.6|F|100|1|gemuese|
go|gemuese_ofen|Ofengemüse mit Öl|90|2|8|5|F|110|1|gemuese|
gq|gemuese_frittiert|Gemüse, frittiert (Tempura, Pakora)|210|5|19|12.5|P|120|1|gemuese|
|blumenkohl|Blumenkohl, gekocht|25|1.9|3|.4|F|100|1|gemuese|
|gruene_bohnen|Grüne Bohnen, gekocht|33|1.9|4.5|.3|F|100|1|gemuese|
|erbsen|Erbsen, gekocht|80|5.4|10|.5|F|120|1|gemuese|
ma|mais|Mais|96|3.4|18.6|1.5|F|120|1|gemuese|
|zucchini|Zucchini, gegart|18|1.2|2.1|.4|F|120|1|gemuese|
ab|aubergine_gebraten|Aubergine, gebraten|110|1.2|7|8.3|F|100|1|gemuese|
|spargel|Spargel, gekocht|20|2.2|2|.2|P|200|1|gemuese|
pi|champignons|Champignons, gebraten|60|3|2|4.2|F|80|1|gemuese|
|rosenkohl|Rosenkohl, gekocht|36|2.6|4.5|.5|F|120|1|gemuese|
|rotkohl|Rotkohl / Blaukraut|60|1.3|9.5|1.5|F|130|1|gemuese|
uk|sauerkraut|Sauerkraut|20|1.2|2.5|.3|F|130|1|gemuese|
sn|spinat_gekocht|Blattgemüse / Rahmspinat, gekocht|55|3|3|3.3|F|130|1|gemuese|
ku|kuerbis|Kürbis, gegart|45|1.2|7|1.2|F|130|1|gemuese|
|rote_bete|Rote Bete|44|1.7|8|.2|F|100|1|gemuese|
|kohlrabi|Kohlrabi|25|1.9|3.7|.1|F|120|1|gemuese|
|zwiebel|Zwiebel|40|1.1|7.6|.1|S|80|.5|gemuese|
zw|zwiebelringe|Zwiebelringe, frittiert|330|4.5|37|18|S|15|6|gemuese|Imbiss
km|kimchi|Eingelegtes Gemüse (Kimchi)|22|1.3|2.6|.4|L|30|2|gemuese|
es|essiggurke|Essiggurke|15|.6|2.5|.2|S|40|1|gemuese|
kr|krautsalat|Krautsalat (Coleslaw)|125|1.2|10|8.5|F|110|1|salat|Suppe und Salat
|oliven|Oliven|150|1|1.5|15.5|S|4|6|gemuese|
rt|ratatouille|Ratatouille / Schmorgemüse|55|1.2|5|3|F|150|1.5|gemuese|Hauptgericht
gp|gefuellte_paprika|Gefüllte Paprika / gefülltes Gemüse|105|6|8|5.2|S|250|1|gemuese|Hauptgericht
kl|kohlroulade|Kohlroulade / gefüllte Weinblätter|120|6.5|8.5|6.5|P|200|1|gemuese|Hauptgericht
bf|bohnen_tomate|Bohnen in Soße (Baked Beans)|95|5|13.5|1.2|F|150|1|bohnen|Beilage
|edamame|Edamame|122|11|6|5.5|P|100|1|bohnen|
pl|kochbanane|Kochbanane, gebraten|200|1.2|33|7|P|120|1|beilage|Beilage
|erdbeeren|Erdbeeren|32|.7|5.7|.3|F|130|1|obst|
|himbeeren|Himbeeren|43|1.2|5.5|.6|F|110|1|obst|
|trauben|Trauben|69|.7|17|.2|F|130|1|obst|
|birne|Birne|57|.4|12|.1|S|170|1|obst|
|mandarine|Mandarine|53|.8|11.5|.3|S|75|1|obst|
|kiwi|Kiwi|61|1.1|11.7|.5|S|75|1|obst|
|mango|Mango|60|.8|13.4|.4|F|130|1|obst|
|ananas|Ananas|50|.5|11.7|.1|F|130|1|obst|
|wassermelone|Wassermelone|30|.6|7.2|.2|F|150|2|obst|
|pfirsich|Pfirsich / Nektarine|39|.9|8|.3|S|150|1|obst|
|kirschen|Kirschen|63|1.1|13.9|.2|F|130|1|obst|
|pflaumen|Pflaumen|46|.7|10|.3|S|40|3|obst|
os|obstsalat|Obstsalat / Kompott|55|.7|11.5|.3|F|140|1|obst|Süßes
|apfelmus|Apfelmus|70|.3|16|.2|L|25|4|obst|
tr|trockenobst|Trockenobst (Datteln, Rosinen)|290|2.8|65|.5|L|15|2|obst|
nz|nuesse|Nüsse, gemischt|610|17|14|54|V|25|1|nuesse|
|cashews|Cashewkerne|553|18|27|44|V|25|1|nuesse|
|erdnuesse|Erdnüsse, geröstet|590|25|12|50|V|25|1|nuesse|
gb|gebrannte_mandeln|Gebrannte Mandeln|480|10|50|26|V|40|1|suesses|Süßes
mm|marmelade|Marmelade / Fruchtaufstrich|250|.4|61|.1|L|20|1|aufstrich|
|nussnougatcreme|Nuss-Nougat-Creme|540|6|57|31|L|20|1|aufstrich|
|mayonnaise|Mayonnaise|690|1.2|2.5|75|L|15|1|sosse|
|ketchup|Ketchup|105|1.2|24|.2|L|15|1|sosse|
tz|tzatziki|Tzatziki / Joghurt-Dip|90|3.6|4|6.5|L|25|2|sosse|
|guacamole|Guacamole|155|1.9|3|14.3|L|25|2|sosse|
th|tahini|Sesampaste (Tahini)|600|18|13|54|L|15|1|sosse|
bp|auberginencreme|Auberginencreme (Baba Ganoush)|130|2.5|6|10|L|25|2|sosse|
pe|pesto|Pesto|460|5|6|46|L|18|1|sosse|
|bratensosse|Bratensoße|45|1.5|4.5|2.3|L|15|4|sosse|
sw|sahnesosse|Helle Soße / Sahnesoße|210|2.5|4.5|20|L|15|4|sosse|
tq|tomatensosse|Tomatensoße|50|1.4|6|2|L|15|6|sosse|
xs|salsa|Salsa / Tomaten-Dip|35|1.2|6|.3|L|20|3|sosse|
|kaffee|Kaffee, schwarz|2|.2|0|0|G|200|1|getraenk|
|cappuccino|Cappuccino|40|2.3|3.6|1.7|G|180|1|getraenk|
|latte_macchiato|Latte Macchiato|50|2.9|4.4|2.2|G|300|1|getraenk|
|kakao|Kakao (mit Milch)|75|3.4|10|2.6|G|200|1|getraenk|
|cola|Cola / Limo|42|0|10.5|0|G|250|1|getraenk|
|cola_zero|Cola oder Limo ohne Zucker|1|0|0|0|G|250|1|getraenk|
|orangensaft|Orangensaft|45|.7|9.5|.2|G|200|1|getraenk|
|apfelschorle|Apfelschorle|24|.1|5.7|0|G|250|1|getraenk|
|smoothie|Smoothie (Obst)|57|.7|12.5|.3|G|250|1|getraenk|
|energydrink|Energy Drink|46|0|11.2|0|G|250|1|getraenk|
|milchshake|Milchshake|115|3.5|17|3.7|G|300|1|getraenk|
|haferdrink|Haferdrink|45|.8|7.2|1.4|G|200|1|getraenk|
rp|pilaw|Reisgericht / Pilaw|155|3.5|26|3.8|F|150|2|reis|Hauptgericht
ri|risotto|Risotto|145|3.6|21|5|T|300|1|reis|Hauptgericht
rf|paella|Reispfanne mit Fleisch oder Fisch (Paella)|150|8|19|4.5|T|350|1|reis|Hauptgericht
hr|haehnchen_reis|Hähnchen mit Reis|150|11|18|3.6|T|350|1|reis|Hauptgericht
rb|bohnen_reis|Reis mit Bohnen oder Linsen|130|5|22|2.2|T|300|1|reis|Hauptgericht
rk|onigiri|Reisbällchen / Klebreis|160|3.5|33|1.2|S|100|1|reis|Hauptgericht
ar|arancini|Reisbällchen, frittiert (Arancini)|215|6.5|26|9.3|S|100|1|reis|Imbiss
bo|bowl|Bowl (Reis, Gemüse, Ei oder Fleisch)|130|7|15.5|4.3|B|450|1|bowl|Hauptgericht
cw|congee|Reissuppe (Congee)|55|3|8.5|.9|B|400|1|suppe|Suppe und Salat
cf|curry_fleisch|Curry mit Fleisch (ohne Reis)|130|11|5|7.3|P|250|1|curry|Hauptgericht
cj|curry_reis|Curry mit Fleisch und Reis|140|7.5|18|4|T|400|1|curry|Hauptgericht
cl|curry_linsen|Curry mit Linsen oder Kichererbsen|110|5.5|12.5|3.6|P|250|1|curry|Hauptgericht
cp|curry_paneer|Käse-Curry (Paneer)|190|8|6|15|P|250|1|curry|Hauptgericht
wf|wok_fleisch|Asia-Pfanne mit Fleisch und Gemüse|135|11|7.5|6.5|P|250|1|wok|Hauptgericht
ws|wok_knusprig|Knuspriges Fleisch süß-sauer|210|13|20|8.5|P|250|1|wok|Hauptgericht
na|asia_nudeln|Gebratene Nudeln (asiatisch)|160|6.5|21|5.5|T|350|1|nudeln|Hauptgericht
nu|nudelsuppe_asia|Nudelsuppe (Ramen, Pho)|70|4.5|8|2.2|B|500|1|suppe|Suppe und Salat
nl|nudelsalat|Nudelsalat|190|4.8|20|9.8|F|150|1.5|nudeln|Suppe und Salat
ns|nudeln_sahne|Nudeln mit Sahnesoße (Carbonara)|195|7.5|21|8.8|T|350|1|nudeln|Hauptgericht
no|nudeln_oel|Nudeln mit Öl oder Pesto|205|5.5|27|8|T|300|1|nudeln|Hauptgericht
nm|nudeln_meeresfruechte|Nudeln mit Meeresfrüchten|135|7|17.5|3.8|T|350|1|nudeln|Hauptgericht
ra|ravioli|Ravioli / Tortellini / Maultaschen|190|8|26|5.6|T|250|1|nudeln|Hauptgericht
au|nudelauflauf|Nudelauflauf|170|8|17|7.5|T|300|1|auflauf|Hauptgericht
mo|moussaka|Gemüseauflauf mit Hack oder Käse (Moussaka)|135|7|7.5|8.4|T|300|1|auflauf|Hauptgericht
af|auflauf_fleisch|Auflauf mit Fleisch und Kartoffeln|130|7.5|11|6|T|300|1|auflauf|Hauptgericht
pv|pizza_gemuese|Pizza mit Gemüse|235|9.5|29|8.5|S|430|1|pizza|Imbiss
fl|flammkuchen|Flammkuchen|265|8.5|28|13|S|250|1|pizza|Imbiss
cz|calzone|Gefüllte Pizza (Calzone)|260|11|28|11.5|S|300|1|pizza|Imbiss
pq|pide|Pide / Käsefladen|275|11|29|12.5|S|250|1|pizza|Imbiss
lo|langos|Langos|330|8|35|17.5|S|200|1|pizza|Imbiss
qi|quiche|Quiche / herzhafter Kuchen|260|8.5|17|17.5|S|150|1|auflauf|Hauptgericht
bu|burger|Burger (groß)|240|13|20|12|S|250|1|burger|Imbiss
bv|veggieburger|Veggie-Burger|220|8.5|26|8.8|S|220|1|burger|Imbiss
bh|chickenburger|Chicken-Burger|245|13|24|10.5|S|200|1|burger|Imbiss
hd|hotdog|Hot Dog|270|9.5|22|15.5|S|130|1|burger|Imbiss
pk|pommes_kaese|Pommes mit Käse und Soße|270|6.5|28|14.5|P|250|1|kartoffel|Imbiss
dw|sandwich_fleisch|Sandwich mit Fleisch|235|13.5|23|9.5|S|200|1|sandwich|Brot und Snack
dt|sandwich_thunfisch|Sandwich mit Thunfisch|225|12|22|9.5|S|180|1|sandwich|Brot und Snack
dc|toast_ueberbacken|Toast mit Käse, überbacken|290|12.5|26|14.8|S|130|1|sandwich|Brot und Snack
dz|brot_suess|Brot mit süßem Aufstrich|330|8.5|45|12.5|C|60|1|sandwich|Brot und Snack
dy|brot_belegt|Belegtes Brot (Aufschnitt)|230|11|26|8.5|C|80|1|sandwich|Brot und Snack
bm|bruschetta|Bruschetta / Tomatenbrot|190|5|26|7|C|60|2|sandwich|Brot und Snack
tc|taco|Taco|215|10.5|18|11|S|100|2|wrap|Imbiss
bq|burrito|Burrito|195|9|23|7|S|300|1|wrap|Imbiss
qu|quesadilla|Quesadilla|290|13|24|15.5|S|150|1|wrap|Imbiss
ec|enchilada|Enchiladas (überbacken)|165|8|15|8|P|250|1|wrap|Hauptgericht
nc|nachos_kaese|Nachos mit Käse|330|8.5|32|18.5|P|150|1|snack|Imbiss
tl|tamale|Tamales (gefüllter Maisteig)|190|6|22|8.5|S|120|1|teigtasche|Hauptgericht
tk|teigtaschen|Teigtaschen, gekocht (Gyoza, Pierogi)|190|7.5|26|6|S|25|6|teigtasche|Hauptgericht
tf|teigtaschen_frittiert|Teigtaschen, frittiert (Frühlingsrolle, Samosa)|280|7.5|29|15|S|60|3|teigtasche|Imbiss
sr|sommerrolle|Sommerrolle|120|5.5|19|2.2|S|80|2|teigtasche|Imbiss
bk|boerek|Börek / herzhafter Blätterteig|300|9|28|16.8|S|150|1|teigtasche|Imbiss
pa|fleischpastete|Teigpastete mit Fleisch|255|9.5|21|14.8|S|200|1|teigtasche|Hauptgericht
bj|baozi|Gefülltes Dampfbrötchen (Baozi)|225|8|34|6|S|80|2|teigtasche|Imbiss
ph|pfannkuchen_herzhaft|Herzhafter Pfannkuchen|180|7|20|8|S|150|1|pfannkuchen|Hauptgericht
ft|french_toast|French Toast / Armer Ritter|230|8|27|10|C|70|2|pfannkuchen|Frühstück
|kaiserschmarrn|Kaiserschmarrn|225|7|30|8.5|T|250|1|pfannkuchen|Süßes
wl|waffel|Waffel|300|6.8|36|14|S|90|1|pfannkuchen|Süßes
ef|eintopf_fleisch|Eintopf mit Fleisch und Gemüse|85|6.5|6.5|3.5|T|400|1|suppe|Suppe und Salat
eo|eintopf_bohnen|Bohneneintopf|105|6.5|11|3.3|T|400|1|suppe|Suppe und Salat
eq|erbsensuppe|Erbsensuppe|75|4.8|9|1.8|T|350|1|suppe|Suppe und Salat
sx|suppe_klar|Klare Suppe / Brühe|20|1.8|1.5|.7|T|300|1|suppe|Suppe und Salat
sy|suppe_creme|Cremesuppe|70|1.8|6.5|4|T|300|1|suppe|Suppe und Salat
hu|suppe_huhn|Suppe mit Fleisch und Einlage|50|4|4.5|1.6|T|350|1|suppe|Suppe und Salat
sf|suppe_fisch|Fischsuppe|60|6.5|3.5|2|T|350|1|suppe|Suppe und Salat
ts|suppe_tomate|Tomatensuppe / Gazpacho|40|1|5.3|1.4|T|300|1|suppe|Suppe und Salat
kx|suppe_kokos|Thai-Suppe mit Kokosmilch|85|4.5|3.5|6|T|350|1|suppe|Suppe und Salat
zp|suppe_zwiebel|Zwiebelsuppe (überbacken)|65|3|5|3.6|T|300|1|suppe|Suppe und Salat
gs|salat_dressing|Gemischter Salat mit Dressing|75|1.3|4.5|5.6|T|200|1|salat|Suppe und Salat
gh|salat_haehnchen|Salat mit Hähnchen und Dressing|110|8.5|4|6.6|T|350|1|salat|Suppe und Salat
gk|salat_kaese|Salat mit Käse und Dressing (griechisch)|110|3.8|4|8.8|T|300|1|salat|Suppe und Salat
gt|salat_fisch|Salat mit Thunfisch, Garnelen oder Ei|105|7.5|4.5|6.3|T|350|1|salat|Suppe und Salat
gm|salat_mayo|Salat mit Mayo (Waldorf, Eiersalat)|200|4|9|16.5|F|110|1|salat|Suppe und Salat
gx|salat_asia|Asia-Salat mit Fleisch|90|8.5|6|3.5|T|250|1|salat|Suppe und Salat
ct|couscoussalat|Couscous-Salat / Taboulé|130|3|18|4.8|F|140|1.5|salat|Suppe und Salat
k2|kartoffelsalat_mayo|Kartoffelsalat mit Mayo|155|2.2|14|10|F|160|1|kartoffel|Beilage
mr|milchreis|Milchreis|120|3.3|20|2.8|B|250|1|dessert|Süßes
cu|kuchen_ruehr|Rührkuchen / Marmorkuchen|390|5.5|48|19.5|S|90|1|kuchen|Süßes
cq|kaesekuchen|Käsekuchen|290|7.5|28|16.5|S|140|1|kuchen|Süßes
ck|sahnetorte|Sahnetorte / Cremetorte|320|4.5|32|19.5|S|130|1|kuchen|Süßes
cx|schokokuchen|Schokokuchen / Brownie|420|5.5|51|22|S|80|1|kuchen|Süßes
ob|obstkuchen|Obstkuchen|225|3.2|35|7.8|S|130|1|kuchen|Süßes
cm|cremekuchen|Kuchen mit Cremefüllung (Pie)|280|4|34|14.5|S|130|1|kuchen|Süßes
nq|nusskuchen|Nusskuchen|420|5.5|48|23|S|90|1|kuchen|Süßes
tm|tiramisu|Tiramisu / Schichtdessert|285|5|28|17|P|130|1|dessert|Süßes
wb|windbeutel|Windbeutel / Eclair|310|5.5|26|20.5|S|60|1|gebaeck|Süßes
ny|puddingtoertchen|Puddingtörtchen (Pastel de Nata)|300|5.5|36|15|S|60|1|gebaeck|Süßes
dn|donut|Donut|420|5.5|48|23|S|60|1|gebaeck|Süßes
bn|berliner|Berliner / Krapfen|330|6|43|15|S|75|1|gebaeck|Süßes
zs|hefegebaeck|Süßes Hefegebäck (Zimtschnecke)|345|6.5|51|12.5|S|90|1|gebaeck|Süßes
bs|blaetterteig_suess|Süßes Blätterteiggebäck|420|5.5|46|24|S|80|1|gebaeck|Süßes
sj|schmalzgebaeck|Schmalzgebäck (Churros)|380|5.5|43|20.5|S|30|3|gebaeck|Süßes
ba|baklava|Gebäck in Sirup (Baklava)|430|5.5|48|24.5|S|40|2|gebaeck|Süßes
mf|muffin|Muffin / Cupcake|380|5.3|48|18.5|S|90|1|gebaeck|Süßes
kj|kekse|Kekse / Plätzchen|480|6|65|21.5|S|12|4|gebaeck|Süßes
kh|cookie|Cookie|480|5.3|62|23|S|40|1|gebaeck|Süßes
mq|macaron|Macaron|430|8|55|20|S|15|3|gebaeck|Süßes
gz|germknoedel|Dampfnudel / Germknödel (mit Soße)|250|6|42|6.5|S|200|1|dessert|Süßes
cd|creme_dessert|Creme-Dessert (Panna cotta, Flan)|200|4|22|10.5|B|120|1|dessert|Süßes
pu|pudding|Pudding / Süßspeise|115|3|18|3.2|B|150|1|dessert|Süßes
gj|goetterspeise|Grütze / Götterspeise|75|1|17|.2|B|150|1|dessert|Süßes
ey|eisbecher|Eisbecher mit Sahne|215|3.3|25|11.3|B|200|1|eis|Süßes
ez|wassereis|Wassereis / Sorbet|110|.3|27|.1|K|50|2|eis|Süßes
bx|baiser|Baiser|380|3.5|91|.1|S|15|2|suesses|Süßes
mc|mochi|Süßer Reiskuchen (Mochi)|230|3.5|50|1.5|S|45|2|suesses|Süßes
ha|halva|Nuss-Konfekt (Halva, Nougat)|480|8.5|56|25|S|20|2|suesses|Süßes
kq|karamell|Karamell / Toffee|400|2|80|8.5|S|8|3|suesses|Süßes
so|schokolade_milch|Milchschokolade|535|7.5|57|30.5|S|17|2|suesses|
gy|gummibaerchen|Gummibärchen|335|6.5|77|.2|V|25|1|suesses|
cn|chips|Kartoffelchips|535|6|49|34|V|20|2|snack|
kz|cracker|Cracker / Salzgebäck|450|9.5|66|16|V|20|1.5|snack|
|popcorn|Popcorn|440|7|60|18|B|40|1|snack|
kv|kaesegebaeck|Käsegebäck|400|13|30|25|S|15|4|snack|
pb|proteinriegel|Proteinriegel|360|33|33|11|S|50|1|snack|
wr|wrap|Wrap mit Hähnchen und Gemüse|188|11|19|7.5|S|250|1|wrap|Imbiss
rr|spareribs|Spareribs / Rippchen|290|22|4|20.5|H|120|1.5|fleisch|Hauptgericht
b2|bratwurst_broetchen|Bratwurst im Brötchen|270|10.5|21|16|S|170|1|burger|Imbiss
c1|curry_gemuese|Gemüse-Curry (ohne Reis)|92|2.5|9|5|P|250|1|curry|Hauptgericht
|kaesespaetzle|Käsespätzle|230|9.5|23|11|T|300|1|nudeln|Hauptgericht
|gruenkohl|Grünkohl, gekocht|58|3.5|3.5|3.2|F|150|1.5|gemuese|
|linsen_spaetzle|Linsen mit Spätzle|137|6.5|18|4|T|400|1|nudeln|Hauptgericht
|klopse|Königsberger Klopse (mit Soße)|149|9.5|6|9.5|P|300|1|hack|Hauptgericht
|fischbroetchen|Fischbrötchen|230|10|24|10.5|S|180|1|sandwich|Imbiss
|doenerteller|Döner-Teller / Dönerbox|190|11|15|9.5|P|400|1|wrap|Imbiss
|lahmacun|Lahmacun|228|9.5|29|8|S|200|1|pizza|Imbiss
|kumpir|Kumpir (gefüllte Ofenkartoffel)|138|4.5|15|6.5|S|450|1|kartoffel|Imbiss
|overnight_oats|Overnight Oats|128|5.5|17|4|B|250|1|fruehstueck|Frühstück
|bananenbrot|Bananenbrot|318|5|46|12.5|C|70|1|kuchen|Süßes
|vollkornbroetchen|Vollkornbrötchen|238|8.5|42|3|S|65|1|brot|
|proteinpudding|Proteinpudding|77|10|6|1.5|B|200|1|dessert|
|raeuchertofu|Räuchertofu|180|18|1|11.5|H|100|1|tofu|
|veggie_schnitzel|Veggie-Schnitzel / Veggie-Nuggets|226|14|18|10.5|P|150|1|tofu|
`;

// Maß und übliche Menge für die Einträge aus essen-daten.js (die Portionen dort sind teils US-Tassen und US-Dosen): Kürzel | id | Maß | Gramm je Maß | Anzahl | Familie
const MASSE = `
|haferflocken|L|10|5|fruehstueck
rw|reis_gekocht|F|150|1|reis
|vollkornreis_gekocht|F|150|1|reis
nn|nudeln_gekocht|F|140|1.5|nudeln
|vollkornnudeln_gekocht|F|140|1.5|nudeln
ka|kartoffeln_gekocht|S|80|3|kartoffel
|suesskartoffel_gegart|S|150|1|kartoffel
|vollkornbrot|C|50|2|brot
|weissbrot_toast|C|25|2|brot
bt|broetchen|S|57|1|brot
|haehnchenbrust_gegrillt|H|120|1|gefluegel
|putenbrust_gegart|H|120|1|gefluegel
|rinderhack_gebraten|H|100|1|hack
|lachs_gegart|H|120|1|fisch
|thunfisch_in_wasser|P|110|1|fisch
ei|ei_gekocht|S|50|1|ei
|eiklar|S|33|3|ei
|magerquark|L|30|4|milch
jo|naturjoghurt|B|150|1|milch
|griechischer_joghurt|B|150|1|milch
|milch_1_5|G|200|1|getraenk
|milch_3_5|G|200|1|getraenk
|huettenkaese|L|30|4|milch
gd|gouda|C|25|2|kaese
|mozzarella|K|125|.5|kaese
tn|tofu_natur|H|120|1|tofu
|linsen_gekocht|F|150|1|bohnen
|kichererbsen_gekocht|F|130|1|bohnen
|kidneybohnen_gekocht|F|130|1|bohnen
|banane|S|118|1|obst
|apfel|S|160|1|obst
|heidelbeeren|F|120|1|obst
|orange|S|131|1|obst
|brokkoli_gekocht|F|90|1|gemuese
|karotte_roh|S|70|1|gemuese
|tomate|S|100|1|gemuese
|gurke|S|300|.5|gemuese
|paprika_rot|S|150|.5|gemuese
|kopfsalat|F|40|1|gemuese
|spinat_roh|F|30|1|gemuese
|avocado|S|136|.5|obst
|mandeln|V|25|1|nuesse
|walnuesse|V|25|1|nuesse
|erdnussbutter|L|16|1|aufstrich
|olivenoel|L|12|1|sosse
|butter|P|10|1|aufstrich
|honig|L|20|1|aufstrich
|zartbitterschokolade_70|S|17|2|suesses
|whey_protein|P|30|1|snack
do|doener|S|350|1|wrap
dq|gyros_pita|S|300|1|wrap
du|duerum|S|350|1|wrap
pz|pizza_margherita|S|400|1|pizza
ps|pizza_salami|S|430|1|pizza
|hamburger|S|100|1|burger
bc|cheeseburger|S|115|1|burger
pf|pommes|P|150|1|kartoffel
hn|chicken_nuggets|S|16|6|gefluegel
bw|bratwurst|S|110|1|wurst
fa|falafel|S|17|5|bohnen
sz|schnitzel|S|160|1|fleisch
hs|haehnchenschenkel|S|140|1|gefluegel
nb|spaghetti_bolognese|T|350|1|nudeln
nt|nudeln_tomatensosse|T|350|1|nudeln
la|lasagne|S|300|1|auflauf
nk|kaesenudeln|T|300|1|nudeln
|chicken_teriyaki_reis|T|350|1|wok
rg|gebratener_reis|T|300|1|reis
su|sushi_maki|S|30|8|sushi
cc|chili_con_carne|T|350|1|suppe
cg|gemuese_curry_reis|T|400|1|curry
kt|kartoffelsalat|F|160|1|kartoffel
kb|bratkartoffeln|F|140|1.5|kartoffel
kp|kartoffelpueree|F|180|1|kartoffel
er|ruehrei|S|55|2|ei
om|omelett_kaese|S|65|2|ei
pc|pfannkuchen|S|120|1|pfannkuchen
mz|muesli_milch|B|250|1|fruehstueck
pr|porridge|B|240|1|fruehstueck
jm|joghurt_obst_muesli|B|200|1|fruehstueck
db|kaesebroetchen|S|102|1|sandwich
dx|wurstbroetchen|S|115|1|sandwich
ds|putensandwich|S|150|1|sandwich
oi|croissant|S|57|1|gebaeck
bz|brezel|S|80|1|brot
hm|hummus|L|25|2|sosse
|proteinshake|G|300|1|getraenk
ap|apfelkuchen|S|140|1|kuchen
ev|vanilleeis|K|50|2|eis
sd|schokoriegel|S|50|1|suesses
sv|gemuesesuppe|T|300|1|suppe
ls|linsensuppe|T|350|1|suppe
|gemischter_salat|T|120|1|salat
|salatdressing|L|15|2|sosse
|caesar_salad_haehnchen|T|300|1|salat
|caesar_dressing|L|15|2|sosse
`;

// Berichtigte Werte (26.12.2026): Döner stand mit 121 kcal je 100 g (363 kcal für einen ganzen, üblich sind etwa 600 bis 700), Pizza mit Werten von US-Ketten (1.330 kcal).
const RICHTIG = {
  reis_gekocht: { n: 'Reis, gekocht' }, vollkornreis_gekocht: { n: 'Vollkornreis, gekocht' }, ei_gekocht: { n: 'Ei, gekocht' }, suesskartoffel_gegart: { n: 'Süßkartoffel, gegart' },   // kürzer, passt in eine Zeile
  doener: { n: 'Döner im Brot', k: 178, p: 10.5, c: 17, f: 7.5 },
  duerum: { k: 214, p: 12, c: 20, f: 9.5 },
  pizza_margherita: { k: 238, p: 10, c: 31, f: 8.2 },
  pizza_salami: { k: 259, p: 11, c: 29.5, f: 10.8 },
};

// Foto-Klasse → Eintrag: je Zeile die Nummer der ersten Klasse, dann zehn Kürzel. Reihenfolge = Klassenliste im Modell (probability-labels-en.txt).
// „-“ heißt: kein sinnvoller Eintrag (0 = Hintergrund, 45 Klassen ohne Namen, 13 Sonderfälle wie Algen oder ganze Landesküchen).
const KLASSEN = `
0 - in dn kj mr ph ce ky sn sn
10 cf cm - rf bi cm ef dw bi st
20 mo wf mr ck eg hd hp bk nq hu
30 cj hd - bu cw eo dw dw rg bi
40 hu bq - ge pc bi pq mc cf in
50 gu tf nq bi - hk bz ef - sc
60 nt - pc au - ga ge sx - au
70 sf in cq sj mf qi lw cd sx ef
80 af - - zs sa sb fk kj bf ef
90 sy - bb gx ts zs xs pc - sf
100 wa - - sp - fb cq mc - fb
110 ra ab rf in - eo sj - tg cu
120 ti - bs hu - bk pc sb - fb
130 eo - bt zs ri - eo sf gs mc
140 pu gs ga mm cf pu br bt ti cu
150 wf ti gt bl cv mc gs nu cm sn
160 fi rp kg rg mc hs cd - po gb
170 la fi sy sv hu - sf eq dc sx
180 sv bx dz kj rk pu tf ha rc mb
190 gq bf hu hr nu du gu tf bu nu
200 bi bi bi - kj bo bo ph sx mc
210 rk tn gf mc hu sy pl mc pu ez
220 bi mf nc hb sn bp cf pq bi tk
230 - bc gy ap nu fa to sx zs om
240 cd sy ft in ps sm km ks gf ha
250 wt bk cm rf dw sj hb dc hd hr
260 hk gm kt sl jk pu nm wl pc qi
270 ef bw lw bq gu cu gu rt mb sl
280 na br en hp wb th ef bq sz wf
290 hl cc dc bw po dw kj bw bn pc
300 cf bw ch dq nc gx co hm dw fy
310 fb mz hl sm bf ey bn cu in rp
320 cd na sl gy kx sj kj rk sp gg
330 qu po cn zs ob es fk ef tk kz
340 bo gg - sn bf cl bi kp ef -
350 dn rk pu ap pu na bw sm gg zs
360 rt - fb sx ef mc rf st na sf
370 bi bi hr dc ra fb rt bb dw ha
380 - hr rw kp ph fe dz fb fb fb
390 cu eo ey fi gu bd ns cx ss hb
400 dw af in in mb au mm cf ha cl
410 ck gu nu gj bt na ga rk cm ha
420 ef qu cd tk db gy pu kv gg gs
430 kj hu bw ck hr cu wl gp tk nk
440 eg sl wt du rk tk pc zs qi rf
450 hn wf eb na kp zs qu sj cw rb
460 zs ck cu mc wa rk gu cx tg na
470 tf rg ps dw ap na dw cq tf cx
480 sl pk sl cm kw hu to tk gj bf
490 hr cf rf bh gz rl bi sl sn pp
500 kj sp wl cu sp dw ft dw dy mc
510 kj sy pl gp rt cf eo kw ha gf
520 hp mc bt sy st om fi rp bi dw
530 sn ma mc hu ba ma fb os kz sl
540 fa rt tg hp hk bf rk nu xs -
550 sv ab hu pu bu tf ec tk tl sr
560 eo wi ga rp ls ei mu fb nu hu
570 cu ha rw ra nb fi ti hk bb ga
580 hb - cf pc ba af st gt cf cf
590 ss fb ti kq cu fk cm mc mf cl
600 pp wt nu eo nu ft le zs pu na
610 na nu na nu nu sy wa ob lk pa
620 bl bp bk ck wb mo kq bt ri sj
630 sj sx sf kg cf hs ts sc bw ko
640 sf pu kz nq po ez cx na sh gu
650 pc ls kk fi tc rp fb bi cx dn
660 ha ba cu rk tk pp br sg eo cu
670 gq bt sb mc tk cd cd ey dt en
680 kj eo zs kj ff tg ef km km cu
690 ha km ns gu ef kj ey pu ha sz
700 cl na kj dw cd gj bv ta wa lw
710 bo cp bi kb dw ba gh cu rg zs
720 st eo pk k2 mr kf na gu ba gs
730 es pk mm pc hu sy sv ev kl hs
740 hu ef gq ck kq kj kj cx mc mz
750 bt sz dw fb na nu pz cf bi ha
760 eb na pc mf kh bd kr sj ge gg
770 en ba cd mo kz ef ey bh he bx
780 cd c1 sa fr ba au eo ba ef ef
790 sf bp zs gu dt bu sz fi dn hu
800 bs hu pu gu ob lw wa fk bw zs
810 pa hd sv gk tz wf sj pv nu ct
820 kc gp kp bj ha zs sj cl kj rl
830 kj zs eo ck zs ff ra gu tm kn
840 bs nu bi lm kj cl tz dw zs ey
850 zw br gq tl cu sx na kj fk pc
860 eb gu fi cf ef - nu bt - kz
870 gu rp br sl su hu kk gg bs hl
880 cx dc sr ef pa nu rl bb rl dy
890 ob bs na sk tg ef hr hu kl pa
900 ey mc kj dy mr ei gz ap tk cm
910 tf - hu nu lm mu cf na mc cx
920 ef ef rp ef cf cu ku cu kz mc
930 sj wf tk cl kf wf ev sf sj rk
940 wa ev kb sf ba rp sj sj sf br
950 nk lm gy cm ey na gh nu cm fb
960 ap ws sc cu cu ef wf sn ef ft
970 gx gj qu kj na wi ts hp wi mr
980 - to dw hb hn nq bi jm sn dc
990 gu cm nb kv pu sv kf nu gm -
1000 ef pu af bb cd bn fp ap bw ce
1010 zs nk kj bt hu bq bu hd cq tc
1020 - gn cu bi ls gg ba os zp ck
1030 cx ck qi - nq gu no cx ez pe
1040 gx bw cd au ef bb cu pa rf pu
1050 mc dz st kj bb kj rl pa gu st
1060 ef cv dz ba bt st eo ap pr rp
1070 mb gu hu dy ch gy hu gu in sr
1080 mu fp cu pu cl hu lm sj hu cw
1090 cm hu ef ba la tc pu kj ef bo
1100 sf ha ls hs dw bs sf gu hd mr
1110 cv bw sn na bt mu gs mr tc tz
1120 - - pp hu cu dw dz dw cf dn
1130 bt gx gx bj cv rb pu - cf gu
1140 ha tc ck hl kj bt ey nl pp mb
1150 bu gu bj bl cj ge wb kp zs dc
1160 cf rf cu ce tc mq wt ba sj ss
1170 cr cf tg kf pp bi rf rg lo ey
1180 ti kg dc dw cv kq ei pq to hu
1190 na dw sp ef ff bl sm sy nq fj
1200 st eg gu ge po bq ws gj ef cm
1210 gm pz gu hu ha br sf - mc pz
1220 pv wr fb sc hu gu kg cv bf kp
1230 zs wf nu kg su ar ma ky nb bi
1240 zp rb ef ph hr af tm pq cm na
1250 na tk hu rk pa ha so cf ck nt
1260 gj ka rf cf bk fl wf gu fb nu
1270 cu hf hd pu tc sl bi bf cu sy
1280 hu hd sj mb rt fk - hu hd fr
1290 he ck fj ga sf sn - rt mb tc
1300 dw zs cd lo rf ny bk sl bd ef
1310 bi ha fi ef sb ef tz ha ef na
1320 tm ff ch br tf bs cd sv ap bu
1330 ck hu hp ba ob hr sw nq ey gu
1340 - ob ga ef tk mo pc sr rt nu
1350 au ti cp kj pq bf mc mu bf jk
1360 cf in tc sx fb ei bi rl eg na
1370 wb bt ba tk st cz ba bu bi cv
1380 cl bb hu rp fr bw sm sf sn ck
1390 sa nn dy ky hr - cx ei cd cj
1400 cf fi rb mc ob cf sr ga rk na
1410 rk bs rp wf xs cf cq gj bx bw
1420 st bs na dw pp ei om gs gt rb
1430 sw rg km rp hu wf sy eo ey tg
1440 in sf zs fp bn nu kb kj gf kl
1450 na rp cf uk sa bi po hu kl so
1460 tk ro zs - cu cd zs bi ob kj
1470 na ef pz mc kp bt bb gu mc sf
1480 pp sc he rt sd pu sc cf lw cf
1490 bj sf pu gu na kq sf sv ef vb
1500 dy kj ei ts mr ph hb hr eo cu
1510 bd gf pa cd dc bf er eo hr fb
1520 hp mc fb nn ef cx ap bi nu nu
1530 rr hp tg nn hk bu rg pq c1 gd
1540 ha le mu kj tc cu rp vb zs hu
1550 zs cp tf gj hr sf rk ob eo tk
1560 c1 tc hb hr rt cm ny gz nc ck
1570 kj ge lm kc fk hp bo ck hu pu
1580 vb cd nu eo zs zs zs zs zs ef
1590 cu gs sb zs sz ny ez tm eb om
1600 rw wa nq gq - zs bk fk cb in
1610 le sy sy os gu af gs kn nq bu
1620 cm bu kp gn om wf bf sj hd nm
1630 cd gq tf sy ef eq ta ta rk nu
1640 wf rf os ob cf zs af bg hu zs
1650 ob ob kh dw gu mf kn nu pc -
1660 rf sl fb in fb hu ph ws nu sn
1670 mr cl fb mb zs wf kr nu mb kj
1680 mc hr kj ef fk bt sn wa dt pz
1690 ec b2 pu ha mr ck ky gu na ef
1700 c1 gg ap zs pv na na wf mc sj
1710 nq - cv gg hd in nu af ob na
1720 rt cx na hu pu hu mr fb dz ob
1730 es sn kp mu cq sl fa cd ti wl
1740 sm sj rf gu gu af ef pa sz rg
1750 pq sh hu bn gu tf tm sy pc bt
1760 dc sf bi cd mc bw bm cm gt -
1770 cm sy nu sl ei wf rp pu pp kr
1780 pu - bb ob ob ba hd fb bf ha
1790 st sf kj cu br pc sv kp bj ef
1800 af tq ha fb cf cf cw cf dw ba
1810 fi ga rc kh bb bn sj cd gp nn
1820 sv sj sj pb cb pa sx sl cq sj
1830 rk fb bk kz pq - dw kr bd tm
1840 na pc sf ck kj ps kj kj gu ha
1850 jk gq kh pa fi ph gx sj hu pk
1860 rp rf nl eo bk bk cf nu ba fi
1870 rb tf bu cu cu pp to ef sv kj
1880 fr sj kq ob pl rp bm cf sx -
1890 rp gu tl hd kj bf cx nu ba gq
1900 fk bs kj eo ce ss sb hb - bi
1910 gp cf cu es gu gg kj ps gl hu
1920 - cm mr ce sv hr bm go ob mc
1930 sf pc ck pz dn hm gg kh nu kv
1940 bw nl eo bw hk ws lm cw dw dw
1950 hu xs ef tc ec eo cj ts gu zp
1960 co cf ft sy rp bw nu cf cf tk
1970 rp bt hf kq in cx ha ef hu po
1980 ha mf sy cm ef bo dc fi fi gg
1990 kq zs go mu dn rf hk sy c1 fi
2000 ff ge hs ce rb tc in tf pq ef
2010 bf sn sk os kc pc gu rg wf ha
2020 ef bi pu bi
`;

// Maße, die jeder ohne Waage kennt
export const MASS = { F: ['Faust', 'Fäuste'], H: ['Handfläche', 'Handflächen'], V: ['Handvoll', 'Handvoll'], S: ['Stück', 'Stück'], C: ['Scheibe', 'Scheiben'], L: ['Esslöffel', 'Esslöffel'],
  G: ['Glas', 'Gläser'], T: ['Teller', 'Teller'], B: ['Schale', 'Schalen'], P: ['Portion', 'Portionen'], K: ['Kugel', 'Kugeln'] };
// 0.5 → „½ Faust“, 1.5 → „1½ Fäuste“
export function massText(anzahl, mass) {
  const m = MASS[mass] || MASS.P, ganz = Math.floor(anzahl), halb = anzahl - ganz >= 0.25;
  return (ganz ? String(ganz) : '') + (halb ? '½' : '') + ' ' + (anzahl > 1 ? m[1] : m[0]);
}
const zeilen = (t) => t.trim().split('\n').map((z) => z.split('|'));
const mitMass = (x, mass, gramm, anzahl, familie) => Object.assign(x, { ma: mass, mg: Number(gramm), mz: Number(anzahl), fa: familie, pg: Math.round(gramm * anzahl), pn: massText(Number(anzahl), mass) });

// Alles zusammen: { lebensmittel, gerichte, finde(id), klasse(nummer) → id oder null }
export function zusammen(daten) {
  const kurz = {}, alle = {}, masse = {}, lebensmittel = [], gerichte = [];
  for (const [ku, id, mass, g, z, fa] of zeilen(MASSE)) { masse[id] = [mass, g, z, fa]; if (ku) kurz[ku] = id; }
  const dazu = (x, liste) => { if (alle[x.id]) return; alle[x.id] = x; liste.push(x); };   // steht ein Eintrag später auch in essen-daten.js, gilt der von dort
  for (const [quelle, liste] of [[daten.lebensmittel, lebensmittel], [daten.gerichte, gerichte]]) for (const x of quelle || []) {
    const y = Object.assign({}, x, RICHTIG[x.id] || {});
    dazu(masse[x.id] ? mitMass(y, ...masse[x.id]) : y, liste);
  }
  for (const [ku, id, n, k, p, c, f, mass, g, z, fa, gr] of zeilen(NEU)) {
    if (ku) kurz[ku] = id;
    dazu(mitMass(Object.assign({ id, n, k: Number(k), p: Number(p), c: Number(c), f: Number(f) }, gr ? { gr } : {}), mass, g, z, fa), gr ? gerichte : lebensmittel);
  }
  for (const id of SELTEN) if (alle[id]) alle[id].se = 1;
  const klassen = KLASSEN.trim().split('\n').flatMap((z) => z.split(' ').slice(1)).map((ku) => (alle[kurz[ku]] ? kurz[ku] : null));
  return { lebensmittel, gerichte, finde: (id) => alle[id] || null, klasse: (i) => klassen[i] || null };
}

// Hier selten auf dem Teller. Das Modell kennt Essen aus aller Welt und rät bei unklaren Fotos gern so etwas; diese Einträge zeigt die App nur, wenn es sich klar ist.
const SELTEN = 'mochi onigiri congee getreidebrei tamale innereien suelze blutwurst trockenfleisch ceviche tintenfisch muscheln kochbanane arancini halva baklava langos enchilada eier_benedikt baiser karamell suppe_kokos auberginencreme polenta kimchi macaron gebrannte_mandeln fleischpastete marmelade tahini wassereis goetterspeise nusskuchen essiggurke leberwurst'.split(' ');
// Grüner Salat fehlt dem Modell fast ganz (es sagt „Waldorfsalat“, „Krautsalat“, „Kartoffelsalat“ …): Sieht es Salate und ist viel Grün im Bild, schlägt die App gemischten Salat vor
export const SALATE = ['salat_dressing', 'salat_haehnchen', 'salat_kaese', 'salat_fisch', 'salat_mayo', 'salat_asia', 'krautsalat', 'nudelsalat', 'kartoffelsalat', 'kartoffelsalat_mayo', 'couscoussalat'];

// „Fehlt etwas?“: Was auf fast jedem Teller liegt. Einfache Zutaten wie Hähnchenbrust oder Brokkoli kennt das Bild-Modell nicht, darum mit einem Tipp dazu.
// gruen: kommt nach vorn, wenn im Foto viel Grün ist
export const DAZU = [['Reis', 'reis_gekocht'], ['Nudeln', 'nudeln_gekocht'], ['Kartoffeln', 'kartoffeln_gekocht'], ['Hähnchen', 'haehnchen_gebraten'], ['Fleisch', 'rindersteak'], ['Fisch', 'fisch_gebraten'], ['Ei', 'ei_gekocht'],
  ['Brokkoli', 'brokkoli_gekocht', 'gruen'], ['Salat', 'salat_dressing', 'gruen'], ['Gemüse', 'gemuese_gemischt', 'gruen'], ['Brot', 'vollkornbrot'], ['Käse', 'gouda'], ['Soße', 'sahnesosse'], ['Öl', 'olivenoel']];
