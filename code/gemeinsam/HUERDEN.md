# Hürden für den Umgang (festgelegt am 27.12.2026, vor der Messung)

Gebaut und eingestellt nur mit den Saaten 1000 bis 1023. Gemessen mit 30000 bis 30099 (100 erfundene Nutzer, je 400 Nachrichten), einmal mit festem Geschmack, einmal mit Geschmackswechsel zur Halbzeit.
Maß: wahre Zufriedenheit z (-1 bis 1), die Kortex selbst nie sieht. "Belegt" heißt: 95-%-Spanne ohne 0, gepaart je Nutzer.

1. Besser als das unveränderte Stammtisch-Gehirn: z in beiden Welten belegt höher. Beide bekommen dieselben Texte.
2. Lernen: z belegt höher als ohne Lernen.
3. Nachfragen: gegen zufälliges Fragen nach 50 Nachrichten belegt mehr erfahren und am Ende höchstens gleich viele Abfuhren; gegen gar nicht fragen kostet es höchstens 0,03 z.
4. Neugier beim Stil bleibt nur an, wenn z irgendwo belegt höher und nirgends belegt niedriger ist. Sonst wird sie abgeschaltet.
5. Regelprobe: Wirkungslose Regeln werden in höchstens 5 % der Fälle übernommen, solche mit Wirkung 0,2 in mindestens 80 %.

## Ergebnis
1, 2, 3 und 5 bestanden. 4 verfehlt: Die Neugier beim Stil brachte über alles keinen belegten Nutzen (am Anfang schlechter, am Ende etwas besser) und ist deshalb aus.
Werte in `ergebnisse/`. Dort heißt der jetzige Standard noch `ohne_neugier` und `kortex` ist die Fassung mit Neugier; `2026-12-27-standard.txt` vergleicht den jetzigen Standard mit den anderen.

# Hürden für das Kennenlernen neuer Personen (festgelegt am 27.12.2026, vor der Messung)

Anlass: Beim Einstellen (Saaten 1000 bis 1099) half das Vorleben mit 10 Bekannten einem neuen Nutzer gar nicht. Geändert: Was für alle gilt, wird vorsichtiger gelernt (ZUG_ALLE 20) und kaum vergessen.
Gemessen mit den Saaten 31000 bis 31199 (neue Person) und 31000 bis 31099 (ein Nutzer allein, 400 Nachrichten, beide Welten).

1. Mit Vorleben ist z in den ersten 50 Nachrichten mit einer neuen Person belegt höher als ohne.
2. Bei einem Nutzer allein ist die neue Fassung gegen die alte in keiner Welt um mehr als 0,02 schlechter (untere Grenze der 95-%-Spanne).
Sonst gilt wieder die alte Fassung.

Ergebnis: beide bestanden, die neue Fassung gilt. Neue Person: +0,035 z in den ersten 50 Nachrichten [+0,021, +0,049]; allein kein belegter Unterschied zur alten Fassung.

# Hürden für Gruppengespräche (festgelegt am 27.12.2026, vor der Messung)

Eingestellt mit den Saaten 1000 bis 1047. Dabei war die Neugier beim Melden schlechter und ist deshalb schon aus. Gemessen mit 32000 bis 32199 (200 erfundene Gruppen, je 400 Nachrichten).
Maß: wahrer Nutzen je Nachricht (Mitreden bringt den verborgenen Wert, Stillsein 0, übergangen werden wer gemeint war -0,6).

1. Nutzen belegt höher als "immer reden", "würfeln" (jede zweite nicht direkt gemeinte Nachricht, angelehnt an den Stammtisch) und "nur wenn gemeint".
2. Lernen: Nutzen belegt höher als ohne Lernen.
3. Unpassend eingemischt (Wert unter -0,2) höchstens bei 5 % der Nachrichten.
Wird 1 gegen "nur wenn gemeint" verfehlt, wird das der Standard, weil es einfacher ist.

Ergebnis: alle drei bestanden (gestört bei 4,3 % der Nachrichten). Der Vorsprung vor "nur wenn gemeint" ist belegt, aber klein (+0,009 [+0,002, +0,016]).

# Hürden für Selbstbild und Wagemut (festgelegt am 27.12.2026, vor der Messung)

Eingestellt nur mit den Saaten 1000 bis 1023 (3 Fassungen). Gemessen mit 50000 bis 50059, höchstens 5000 Handlungen, beide Übungswelten, unveränderter Code.
Varianten: standard alt (Kern wie bisher), standard (mit satt_genau), selbst, selbst wagemut, selbst wagemut ueben. "Belegt" heißt: 95-%-Spanne ohne 0, gepaart je Saat. Maße: Meilensteine, Tode je 1000, Drache.

1. satt_genau (standard gegen standard alt) bleibt an, wenn in keiner Welt ein Maß belegt schlechter ist. Es behebt einen Denkfehler (Brot essen "braucht" Kohle), deshalb reicht das.
2. Selbstbild, kennt er sich? Bei denselben Handlungen ist der mittlere quadrierte Fehler der Vorhersage "klappt es?" mit Berichtigung in beiden Welten belegt kleiner als ohne.
3. Selbstbild, nützt es? selbst gegen standard: in mindestens einer Welt ein Maß belegt besser, in keiner eines belegt schlechter. Sonst weiß er zwar mehr über sich, hat aber nichts davon.
4. Wagemut (selbst wagemut gegen selbst) wird Standard, wenn in der unscharfen Welt weniger Tode belegt sind, in keiner Welt ein Maß belegt schlechter ist und die Meilensteine nirgends um mehr als 0,5 sinken.
5. Üben (selbst wagemut ueben gegen selbst wagemut): wie 3.
Besteht das Selbstbild 2, aber nicht 3, bleibt es an, wenn nichts belegt schlechter ist: Es kostet dann nichts und wird für Auskünfte über sich selbst gebraucht. Der Wagemut wird nur mit Selbstbild gemessen.

Ergebnis (Werte in `ergebnisse/2026-12-27-selbstbild-*`):
1 bestanden (kein Maß belegt schlechter, auch keines belegt besser). 2 bestanden: mittlerer quadrierter Fehler 0,018 statt 0,036 (unscharf) und 0,021 statt 0,047 (scharf).
3 verfehlt: Das Selbstbild allein bringt keinen belegten Nutzen, schadet aber auch nicht belegt und bleibt deshalb an.
4 bestanden: Tode je 1000 unscharf -0,44 [-0,75, -0,14], scharf -0,32 [-0,47, -0,17], Meilensteine unverändert (kein belegter Unterschied). Ist Standard.
5 verfehlt: Üben brachte unscharf belegt mehr Tode (+0,30 [+0,09, +0,56]) und ist aus.
Die zwei früheren, zu ängstlichen Fassungen kosteten beim Einstellen belegt Meilensteine.

# Hürden für das Zusammenspiel mit der Aufmerksamkeit (festgelegt am 27.12.2026, vor der Messung)

Unveränderter Code, Übungswelt mit plötzlichen Ereignissen (Plotzwelt), Saaten 50100 bis 50159, höchstens 5000 Handlungen.
Fassungen: nichts, nur Aufmerksamkeit, nur Selbstbild mit Wagemut, beides (`pruefen/zusammenspiel.py`). Maße: Meilensteine, Tode je 1000, Drache.
Beides bleibt Standard, wenn es gegen keine der beiden einzelnen Fassungen in einem Maß belegt schlechter ist (95-%-Spanne ohne 0). Ein Zusatznutzen gilt nur, wenn die Tode gegen beide einzelnen belegt niedriger sind.

Ergebnis (`ergebnisse/2026-12-27-zusammenspiel.*`): verfehlt. Beides zusammen kommt belegt weniger weit als Aufmerksamkeit allein (Drache 40 statt 58 % [-33, -3 Punkte], Meilensteine 10,3 statt 10,9 [-1,03, -0,05]); die Tode sind nicht belegt niedriger (0,62 statt 0,77 je 1000 [-0,34, +0,02]).
Folge: Meldet der Körper `reaktionen`, laufen Wagemut und Berichtigung nicht mit, das Selbstbild lernt nur mit (Schalter `wagemut="allein"`). Ohne `reaktionen`, also derzeit auch in Minecraft, bleibt beides an.
Nicht untersucht: ob der Wagemut oder die Berichtigung der Schätzungen bremst.

# Hürden für Ruhen, Notsuche und Körperwissen (festgelegt am 27.12.2026, vor der Messung)

Anlass: Auf dem echten Server hackte Kortex nie Holz, hungerte und wiederholte Aussichtsloses. Eingestellt mit den Saaten 1000 bis 1023.
Gemessen ohne Gedankenstrom (wie auf dem Server) mit den Saaten 50200 bis 50247, je 10 Tage Weltzeit, in drei Welten: karg (Hunger schneller, wenig Essen, viel Aussichtsloses), gift (karg, die ersten 250 Handlungen scheitert jedes Abbauen) und unscharf.
Fassungen: jetzt (vorher), ruhen+not, koerper+ruhen+not (der Körper meldet "geht" und "hilft"). "Belegt": 95-%-Spanne ohne 0, gepaart je Saat.

1. ruhen+not bleibt Standard, wenn gegen "jetzt" in karg oder gift belegt mehr Meilensteine und in keiner der drei Welten Meilensteine oder Tode je Tag belegt schlechter sind.
2. Vergiftete Erinnerung: in gift gelingt das erste Abbauen belegt früher.
3. Körperwissen wird empfohlen, wenn koerper+ruhen+not gegen ruhen+not in allen drei Welten belegt mehr Meilensteine hat und nirgends belegt mehr Tode.

Ergebnis (`ergebnisse/2026-12-27-not-*`): 1 verfehlt: Meilensteine nur im Schnitt höher, nicht belegt (karg +0,46 [-0,08, +1,00], gift +0,35 [-0,17, +0,85]). Nichts war belegt schlechter, in karg belegt weniger Tode je Tag (-0,24 [-0,41, -0,07]).
2 bestanden: erstes Abbauen nach 322 statt 514 Handlungen. 3 bestanden: mit Körperwissen +4,8, +4,7 und +1,2 Meilensteine und überall belegt weniger Tode.
Abweichung von der Regel: Für den laufenden Holz-Test auf dem echten Server bleiben Ruhen und Notsuche vorläufig an, weil 2 genau der Fehler von dort ist. Ob sie bleiben, entscheidet diese Nachmessung:

# Hürde für die Nachmessung (festgelegt am 27.12.2026, vor der Messung)

koerper+ruhen+not gegen koerper, also mit Körperwissen wie im neuen Paket geplant. Saaten 50300 bis 50363, 10 Tage, Welten gift und karg, unveränderter Code.
Ruhen und Notsuche bleiben an, wenn in mindestens einer Welt Meilensteine oder Tode je Tag belegt besser und in keiner belegt schlechter sind. Sonst gehen sie aus.

Ergebnis (`ergebnisse/2026-12-27-not-nach-*`): bestanden, bleibt an. In karg -0,63 Tode je Tag [-0,82, -0,43] und erste Mahlzeit in Not nach 0,4 statt 3,8 Tagen; Meilensteine nirgends belegt anders; in gift kein belegter Unterschied, auch nicht beim ersten Abbauen. Mehr Handlungen sind vergeblich (+4 und +7 Punkte).

# Hürden für Scheu und genaues Körperwissen (festgelegt am 27.12.2026, vor der Messung)

Anlass: 78 Tode in 37 Minuten auf dem echten Server. Angeschlagen (Leben unter 85 %) ging er dort in 204 von 948 Entscheidungen aus Neugier zu Monstern, und er versuchte Dinge, von denen der Körper wusste, dass sie gerade nicht gehen.
`scheu`: angeschlagen nicht aus Neugier zu Wesen, die der Körper als "feind" meldet. `geht_genau`: "geht" sperrt auch schon Gelungenes, solange nichts Bekanntes fehlt.
Eingestellt mit den Saaten 1000 bis 1023. Gemessen mit 50400 bis 50463, je 4 Tage Weltzeit, Welten karg und unscharf, ohne Gedankenstrom (`pruefen/scheu_messen.py`). "Belegt": 95-%-Spanne ohne 0, gepaart je Saat, gegen "ohne".

1. geht_genau wird Standard, wenn vergebliche Handlungen in beiden Welten belegt seltener und Meilensteine und Tode nirgends belegt schlechter sind.
2. scheu wird Standard, wenn scheu+genau in mindestens einer Welt belegt weniger Tode je Tag hat und Meilensteine und Tode nirgends belegt schlechter sind.

Vorher beim Einstellen verworfen, weil es nicht half oder mehr Tode brachte: eine Fähigkeit "ausruhen" (Übungswelt heilt ohnehin nebenbei), "angeschlagen zuerst erholen" und "angeschlagen zuerst satt werden" (+0,34 Tode je Tag [+0,09, +0,60]).

Ergebnis (`ergebnisse/2026-12-27-scheu-*`): 1 bestanden: vergebliche Handlungen 7,3 statt 12,8 % (karg) und 7,7 statt 11,5 % (unscharf), nichts belegt schlechter, Meilensteine und Tode nicht belegt anders. geht_genau ist Standard.
2 verfehlt: Tode mit scheu+genau nur im Schnitt niedriger (karg -0,09 [-0,28, +0,10], unscharf -0,08 [-0,18, +0,02] je Tag), in karg belegt mehr Meilensteine (+0,70 [+0,11, +1,28]). scheu ist aus, für einen Versuch auf dem echten Server: `--scheu` in der Steuerung.
Gemessen vor der Zusammenführung mit Mustern und Begriffen; danach nur die Tests, keine neue Messung.

# Hürde für die Scheu auf dem echten Server (festgelegt am 27.12.2026, vor dem Versuch)

Beginn erst, wenn die Fassung gegen das Hängenbleiben im Wasser läuft. Alle Kortexe mit demselben Paket, nur `--scheu` verschieden. Der alte "Kortex" läuft ohne Scheu mit und zählt nicht.
Gruppe A: Kortex2, 5, 6, 10 (bisher 31 Tode, im Schnitt 7,8). Gruppe B: Kortex3, 4, 7, 8, 9 (37 Tode, im Schnitt 7,4). Die beiden im Holzhacken weitesten, 2 und 7, sind getrennt.
Zwei Abschnitte zu je 60 Minuten, danach getauscht, damit jeder mit sich selbst verglichen wird. Ausgelost: Gruppe A beginnt mit Scheu. Zwischen den Abschnitten nur neu starten, Gedächtnis behalten, nichts anderes ändern.
Hauptmaß: Tode durch Monster je Stunde aus den Todesmeldungen des Minecraft-Servers (Tode durch andere Kortexe, Sturz und Ertrinken gesondert). Nebenmaß: abgebaute Stämme je Stunde.
Scheu wird Standard, wenn die Tode durch Monster im Vergleich je Kortex (mit minus ohne, 95-%-Bootstrapspanne) belegt niedriger und die Stämme nicht belegt weniger sind. Sonst bleibt sie aus. Bei nur neun Kortexen kann ein kleiner Nutzen unentdeckt bleiben.

Ergebnis (27.12.2026, 19:47 bis 21:54 UTC, Daten in pterodactyl/server-stand/scheu/ und tagebuecher-abschnitt1/ und -2/): verfehlt, scheu bleibt aus.
Tode durch Monster 63 mit und 56 ohne Scheu, je Kortex und Stunde +0,8 [-2,6, +4,6]. Durch andere Kortexe 48 und 40, sonstige 1 und 5. Stämme 284 und 427, nicht belegt anders (-16 [-58, +23] je Kortex).
Sie tat, was sie sollte: Angeschlagen ging er mit Scheu nur in 5 von 2272 Entscheidungen zu Monstern, ohne in 378 von 3002 (311 davon aus einer Schleife von Kortex4). Weniger Tode brachte das nicht. Vermutung: Die Monster kommen zu ihm. 67 der 119 Tode durch Monster gehen auf Ertrunkene.
Einschränkungen: Kortex2 und Kortex4 steckten mit Scheu lange in Endlosschleifen (593 und 3108 Wiederholungen). Das Protokoll von Abschnitt 2 fehlt, die Nebenwerte stammen aus den Tagebüchern.

# Endlosschleife an einem leeren Ort (27.12.2026)

Auf dem echten Server ging Kortex8 831-mal nacheinander zum selben Ort, an dem das Gesuchte nicht war. Behoben mit `stillstand` (Standard an): Ist er angekommen und das Ziel nicht da, vergisst er den Ort. Was 8-mal nacheinander nichts ändert, lässt er, bis sich etwas ändert.
Fehlerbehebung ohne Hürde: In der Übungswelt kommt der Fall nicht vor, die Ergebnisse sind mit und ohne gleich (karg, Saaten 1000 bis 1015, 3 Tage). Warum der Ort nicht schon vorher vergessen wurde, ist offen.

# Hürde für das Verlernen falscher Zusammenhänge (festgelegt am 27.12.2026, vor der Messung)

Anlass: Auf dem echten Server hielt Kortex8 einen Zombie in der Nähe für nötig, um Dschungelholz abzubauen.
`zufall_pruefen`: Was bloß daneben stand, gilt erst als nötig, wenn das kaum Zufall sein kann (Fishers exakter Test, 10 %). `pruefend`: Er überprüft vermutete Voraussetzungen auch beim Planen aus Neugier.
Eingestellt mit den Saaten 1000 bis 1023. Gemessen mit 50500 bis 50563, je 4 Tage, Welten wackel (40 % der Versuche abzubauen scheitern grundlos) und karg, genau+still gegen genau+still+zufall+pruefend.
Beides wird Standard, wenn in wackel belegt weniger Blöcke am Ende ein Wesen in der Nähe "brauchen" (glaube) und Meilensteine und Tode in keiner Welt belegt schlechter sind.

Ergebnis (`ergebnisse/2026-12-27-verlernen-*`): bestanden, beides ist Standard. In wackel glaubt er am Ende in 0,00 statt 0,22 Blöcken an ein nötiges Wesen [-0,33, -0,11]; Meilensteine (+0,42 [-0,03, +0,88]) und Tode nicht belegt anders, in karg nichts belegt schlechter.

# Hürden für Personen und Geben (festgelegt am 27.12.2026, vor der Messung)

`personen`: Kortex erkennt andere am Namen, lernt je Person, was nach Geben, Angreifen und In-Ruhe-Lassen von ihr kommt, und darf etwas geben. Geben ist nirgends vorgeschrieben.
Eingestellt mit den Saaten 1000 bis 1011. Gemessen mit 90000 bis 90047 (je 8 Tage, `pruefen/personen_messen.py`, Welten gemischt und still) und 91000 bis 91023 (5 Kortexe je Welt, 6 Tage, `pruefen/gruppenwelt.py`). "Belegt": 95-%-Spanne ohne 0, gepaart je Saat.
Vergleich mit "ohne" und mit "erkennt" (kennt Personen, kann aber nicht geben), damit klar ist, was am Geben selbst liegt.

1. Er lernt, bei wem es sich lohnt: In der zweiten Hälfte belegt mehr Gaben an Dankbare als an Stille.
2. Er lässt es, wenn es nichts bringt: In der Welt "still" in der zweiten Hälfte belegt weniger Gaben als in der ersten.
3. Es schadet nicht: Meilensteine und Tode in keiner Welt und in der Gruppe belegt schlechter als "ohne".
4. Bekanntschaft und Angriffe (nur beobachtet): Greift er Nette seltener an als Räuber, und schlagen sich Kortexe untereinander seltener?

Standard wird `personen`, wenn 1 bis 3 bestanden sind. "Das Geben nützt" sagen wir nur, wenn "mit" auch gegen "erkennt" bei Meilensteinen oder Toden belegt besser ist.

Ergebnis (`ergebnisse/2026-12-27-personen-*`, `-gruppe-geben.*`): Hürden 1 bis 3 bestanden, `personen` ist Standard im Kern.
1. Je Leben in der zweiten Hälfte 13,4 Gaben an Dankbare, 4,7 an Stille: +8,6 [+7,2, +10,1].
2. In der Welt "still" 20,5 Gaben in der ersten, 0,9 in der zweiten Hälfte: -19,6 [-21,6, -17,7].
3. Nirgends belegt schlechter als "ohne". In "gemischt" mehr Meilensteine: 8,71 statt 7,90, +0,81 [+0,31, +1,33].
4. Unter fünf Kortexen 33 statt 42 Schläge je Welt: -9,1 [-12,0, -6,1], auch gegen "erkennt" (-5,3 [-8,1, -2,3]), in der zweiten Hälfte dort aber nicht mehr belegt. Bei einzelnen Personen ist kein Unterschied zwischen Netten und Räubern belegt.
Dass das Geben selbst nützt, ist NICHT belegt: gegen "erkennt" Meilensteine +0,44 [0,00, +0,90], in der Gruppe +0,11 [-0,33, +0,56], Tode nirgends belegt anders.
Schwäche: Räubern gibt er in der zweiten Hälfte noch 10,2-mal, obwohl es nichts bringt. Warum, ist offen.
Gemessen mit dem Kern von 20:00 UTC. Nach dem Zusammenführen mit zufall_pruefen, pruefend und entdeckt zur Kontrolle: 92000 bis 92015 und 93000 bis 93007 (`*-zusammen.txt`): Hürde 1 wieder bestanden, weniger Schläge auch gegen "erkennt" belegt (-8,6 [-14,1, -3,1]). Mehr Meilensteine in "gemischt" wiederholten sich in diesen 16 Welten nicht (+0,00 [-0,62, +0,62]).
Saaten 90000-90047, 91000-91023, 92000-92015 und 93000-93007 sind verbraucht.

# Verworfen: Heilung nur anrechnen, wenn sie öfter kommt als sonst (27.12.2026)

Anlass: Auf dem echten Server benutzte Kortex9 über 30-mal einen Stamm, vermutlich weil dabei zufällig sein Leben gestiegen war. Eine Prüfung gegen die Heilung bei allen anderen Handlungen brachte schon beim Einstellen (Saaten 1000 bis 1023, 4 Tage) keinen Nutzen: Meilensteine -0,21 [-0,58, +0,12] (karg) und -0,25 [-0,71, +0,17] (unscharf), Tode gleich, in unscharf belegt mehr Vergebliches (+0,59 Punkte [+0,14, +1,09]). Nicht eingebaut, keine frischen Saaten verbraucht. Die Wiederholung selbst stoppt `stillstand` nach 8-mal.

# Hürden für das Übertragen auf nie Gesehenes (festgelegt am 27.12.2026, vor der Messung)

`uebertragen="an"`: Der Körper meldet Eigenschaften der Dinge, Kortex lernt selbst, welche zählen, und vermutet danach Gelingen, Gefahr und nötiges Werkzeug.
Vergleiche: aus (wie jetzt in Minecraft), namen (muster.py), gleich (stur: alle Eigenschaften zählen immer gleich viel).
Eingestellt mit den Saaten 1000 bis 1023, Code danach unverändert. "Belegt": 95-%-Spanne ohne 0, gepaart je Saat.
- Neuland (`pruefen/neuland_messen.py`), Saaten 100000 bis 100059: nach 400 Handlungen Lehrzeit 150 in einem Land voller nie gesehener Dinge, jedes fünfte täuscht. Namen einmal stumm, einmal sprechend.
- Echte Minecraft-Blöcke (`pruefen/minecraft_dinge.py`), Saaten 101000 bis 101199: Was lässt sich an ungesehenen Blöcken abbauen?
- Ganzes Leben (`pruefen/uebertragen_gesamt.py`), Saaten 102000 bis 102063, 4 Tage, karg und unscharf.

1. Nutzen: gegen "aus" ist im Neuland in beiden Namenswelten der erste Versuch belegt öfter gut und die Zahl der Tode belegt niedriger.
2. Falsches Übertragen: gegen "aus" sind "gelungen" und "verkannt" (harmlose Dinge, die nach etwas anderem aussehen, trotzdem gefunden) in keiner Namenswelt belegt schlechter.
3. Lernen lohnt: gegen "gleich" ist der erste Versuch oder die Zahl der Tode in mindestens einer Namenswelt belegt besser und in keiner belegt schlechter, und der Fehler bei den echten Blöcken ist belegt kleiner. Sonst gilt "gleich", weil es einfacher ist.
4. Echte Blöcke: Fehler belegt kleiner als bei "aus" und "namen".
5. Ganzes Leben: Meilensteine und Tode in keiner Welt belegt schlechter.
Sind alle erfüllt, wird es Standard; es wirkt nur, wenn der Körper `eigenschaften` meldet. Wird nur 2 verfehlt, bleibt es ein Schalter und ist aus.

Ergebnis (`ergebnisse/2026-12-27-uebertragen-*`), gegen "aus", stumme / sprechende Namen:
1 bestanden: erster Versuch gut in 56 statt 43 % [+10, +16] / 61 statt 43 % [+15, +21]; Tode 0,53 statt 1,28 [-1,03, -0,48] / 0,58 statt 1,28 [-1,03, -0,37].
2 verfehlt: "gelungen" gleich / besser, aber harmlose Dinge mit gefährlichem oder aussichtslosem Aussehen findet er seltener: 52 statt 70 % [-26, -10] / 54 statt 70 % [-23, -9].
3 bestanden: erster Versuch +7,7 [+4,6, +10,9] / +6,8 [+4,2, +9,5] gegen "gleich", Tode nicht belegt anders, Fehler bei echten Blöcken kleiner.
4 bestanden: 0,091 gegen 0,201 (aus), 0,175 (namen), 0,114 (gleich) bei 30 bekannten Blöcken.
5 bestanden: Meilensteine -0,28 [-0,89, +0,33] / +0,34 [-0,22, +0,88], Tode je Tag +0,05 [-0,12, +0,21] / -0,04 [-0,16, +0,09] (karg / unscharf); vergebliche Handlungen belegt seltener (-1,7 und -2,6 Punkte).
Folge nach der Regel: ein Schalter, aus.
Nur mit den Einstell-Saaten geprüft (kein Beleg): Nach 500 statt 150 Handlungen findet er 82 statt 96 % der verkannten Dinge. Vorurteile mit der Zeit verblassen zu lassen, half nicht: Entweder kamen die Tode zurück oder es blieb beim Übersehen.

Ursache für die verfehlte Hürde 2 (nachträglich gesucht, frische Saaten 100100 bis 100159, stumme Namen, `ergebnisse/2026-12-27-uebertragen-ursache.txt`):
Vor allem harmlose Wesen, die wie Raubtier oder Riese aussehen: 7 statt 26 von 59 gefunden. Dazu etwas seltener, was wie Stein oder Erz aussieht (31 statt 41 von 51). Bei allem anderen kein nennenswerter Unterschied (96 statt 91 von 129).
Kein Rechenfehler, sondern Vorsicht: Die gemeldeten Eigenschaften unterscheiden echte und falsche Raubtiere nicht, und ein Riese ist oft tödlich. Die Hürde war so nur mit mehr Toden zu schaffen. Sie bleibt trotzdem verfehlt; die Regel wird nicht nachträglich geändert.

# Hürde für das Übertragen auf dem echten Server, Fassung D (festgelegt am 27.12.2026, vor dem Versuch)

Neue Leben, sonst ist kaum noch etwas ungesehen: 10 Kortexe mit leerem Tagebuch, am besten auf dem Testserver. Die Tagebücher der jetzigen Kortexe werden nicht gelöscht. Alle dasselbe Paket, nur UEBERTRAGEN verschieden, kein Grundwissen, sonst nichts ändern.
Zwei Abschnitte zu je 90 Minuten, jeder mit neuen Leben. Abschnitt 1: Kortex1, 3, 5, 7, 9 mit. Abschnitt 2: Kortex2, 4, 6, 8, 10 mit. Das ergibt 10 Leben je Fassung.
Hauptmaß: Tode durch Monster je Stunde aus den Todesmeldungen (Tode durch andere Kortexe, Sturz, Ertrinken gesondert).
Nebenmaße aus den Tagebüchern: Anteil der ersten Versuche an nie gesehenen Dingen (abbauen, angreifen), die gelingen und weniger als 0,2 Leben kosten; Zahl verschiedener gelungener Dinge; abgebaute Stämme je Stunde.
Standard wird es, wenn die Tode durch Monster belegt niedriger sind (95-%-Bootstrapspanne über Leben, je Abschnitt verglichen) und keines der Nebenmaße belegt schlechter ist. Sonst bleibt es aus. Bei 10 Leben je Fassung kann ein kleiner Nutzen unentdeckt bleiben.

# Hürden für den Weg von Holz bis Eisen (festgelegt am 27.12.2026, vor der Messung)

Anlass: Auf dem echten Server kam er nie über die Holzspitzhacke hinaus. Der Körper meldete keinen Stein und konnte nicht schmelzen. Im Kern lernte er wegen `geht_genau` nicht mehr, was eine Handlung braucht.
Eingestellt mit den Saaten 1000 bis 1011. Gemessen in der neuen Werkwelt (`pruefen/werkwelt.py`: Werkbank und Ofen hinstellen, graben, Werkzeug nutzt sich ab, jede sechste Handlung scheitert) mit 130000 bis 130039, je 4 Tage, und in der kargen Welt mit 130100 bis 130139, je 4 Tage. Stein, Graben und Schmelzen haben dort alle Fassungen. "Belegt": 95-%-Spanne ohne 0, gepaart je Saat.
`oeffner`: lernt aus "geht", was eine Handlung möglich macht. `braucht`: plant mit dem gemeldeten Rezeptbedarf. `werkzeugsinn`: will zuerst haben, was dem Namen nach etwas Neues öffnen könnte.

1. oeffner wird Standard, wenn er gegen "jetzt" nach Verlust des Werkzeugs belegt öfter zum Stein zurückfindet und Stufen und Tode in beiden Welten nirgends belegt schlechter sind.
2. braucht wird Standard, wenn oeffner+braucht gegen oeffner belegt mehr Stufen hat und nicht belegt mehr Tode.
3. werkzeugsinn wird Standard, wenn er gegen oeffner+braucht belegt mehr Stufen oder belegt öfter eine Eisenspitzhacke bringt und nicht belegt mehr Tode, auch in der kargen Welt.
4. Ziel: Die übernommene Fassung hat gegen "jetzt" belegt öfter Stein- und Eisenspitzhacke.

Ergebnis (`ergebnisse/2026-12-27-werk*`): alle vier bestanden, alle drei Schalter sind Standard.
1: nach Verlust 0,90 statt 0,35-mal zurück zum Stein [+0,23, +0,88], Stufen +0,95 [+0,57, +1,35], Tode -0,23 je Tag [-0,40, -0,06]. In der kargen Welt nichts belegt anders.
2: Stufen +3,0 [+2,5, +3,5] gegen oeffner allein, Tode nicht belegt anders.
3: Eisenspitzhacke in 25 statt 7 % der Leben [+3, +33 Punkte], Stufen und Tode gleich, aber etwas mehr Vergebliches (+1,4 Punkte [+0,4, +2,5]).
4: Steinspitzhacke in 93 statt 5 % der Leben, Eisenspitzhacke in 25 statt 0 % [+12, +40 Punkte].
Nachtrag: `werkzeugsinn` wirkt nur, wenn der Körper "geht" meldet (sonst nicht gemessen); an zwei gemessenen Saaten gegengeprüft, gleiches Ergebnis.
Grenzen: nur Übungswelt, Netze und Vorsicht wie auf dem Server, Begriffe und Gedankenstrom aus. Alle Fassungen hatten dort Stein, Graben und Schmelzen. Rechenzeit je Entscheidung 9,2 statt 6,3 ms. Nicht gemessen: mit Grundwissen (das Beobachtete steht nicht darin) und zusammen mit den Personen. Saaten 130000-130039 und 130100-130139 sind verbraucht.

# Hürde für die Korrektur "satt ist kein fehlendes Ding" (festgelegt am 27.12.2026, vor der Messung)

Fehler im eingebauten `oeffner`: Meldet der Körper `essen` in "geht" nur bei Hunger (wie in Minecraft, in der Werkwelt bisher nicht), hielt er zum Beispiel eine Werkbank für nötig, um Brot zu essen. Behoben, mit Test. Die Werkwelt meldet `essen` jetzt genauso.
Gemessen gegen den Kern ohne oeffner, braucht und werkzeugsinn ("jetzt") und gegen die fehlerhafte Fassung, Saaten 130200 bis 130231, 4 Tage.
Die Korrektur gilt als Fehlerbehebung. Fassung C bleibt empfohlen, wenn die korrigierte Fassung gegen "jetzt" belegt mehr Stufen und nicht belegt mehr Tode hat.

Ergebnis (`ergebnisse/2026-12-27-werk-satt.*`): bestanden. Stufen 7,1 statt 4,0 [+2,4, +3,8], Steinspitzhacke in 94 statt 22 %, Eisenspitzhacke in 12 statt 0 % der Leben [+3, +25 Punkte], Tode 0,59 statt 0,84 je Tag [-0,41, -0,10].
Die fehlerhafte Fassung war in denselben Welten im Schnitt ähnlich gut (Stufen 7,2, Tode 0,63). Der Fehler war also echt, sein Schaden hier aber nicht messbar. Saaten 130200-130231 sind verbraucht.

# Hürde für das Beobachtete im Grundwissen (festgelegt am 27.12.2026, vor der Messung)

Das durch Zusehen Gelernte (`oeffner`) und die gemeldeten Rezepte (`braucht`) kommen ins Grundwissen, auch aus schon vorhandenen Tagebüchern.
Gemessen mit `pruefen/wissen_messen.py`: 40 Versuche, Saaten 131000 bis 131399, je drei Lehrer mit 3 Tagen, der neue Kortex lebt 3 Tage. "alt" bekommt dieselben Erfahrungen ohne das Beobachtete.
Übernommen, wenn gegen "alt" ein Maß (Stufen, Steinspitzhacke, Eisenspitzhacke, Tag der ersten Steinspitzhacke, Tode) belegt besser und keines belegt schlechter ist.
Dazu ein neuer Kortex ganz ohne Wissen ("ohne"): Kommt er belegt weiter als "neu", wird Grundwissen für neue Kortexe vorerst nicht empfohlen.

Ergebnis (`ergebnisse/2026-12-27-wissen.*`): bestanden. Gegen "alt": Eisenspitzhacke in 35 statt 15 % der Leben [+7, +35 Punkte], erste Steinspitzhacke nach 1,7 statt 2,1 Tagen [-0,84, -0,00], sonst nichts belegt anders.
Gegen einen neuen Kortex ohne Wissen: Eisenspitzhacke 35 statt 12 % [+3, +42], Tode 0,47 statt 0,72 je Tag [-0,45, -0,06], weniger Vergebliches (15 statt 22 %), aber die erste Steinspitzhacke belegt später (1,7 statt 1,2 Tage). Stufen nicht belegt anders. Grundwissen wird also empfohlen.
Vermutung zum Späteren, nicht geprüft: Bekanntes reizt ihn weniger. Saaten 131000-131399 sind verbraucht.

# Hürde für Fliehen oder Wehren (festgelegt am 27.12.2026, vor der Messung)

Anlass: In den echten Tagebüchern war bei 224 von 297 Toden ein Feind oder Spieler nah, und Weiterwerkeln war am tödlichsten.
`bedrohung`: Ist ein Angreifer nah (Feinde immer, andere nur, wenn eben etwas weh tat), entscheidet er zuerst: weg, wehren oder weitermachen. Was besser ist, lernt er je Angreifer aus dem Leben, das es kostet.
Gemessen in `pruefen/jagdwelt.py` (Verfolger mit verschiedenen Stärken unter Tarnnamen) mit zwei Körpern: "kampf" (Fliehen bleibt oft stecken) und "flucht" (Wehren trifft selten). Saaten 50600 bis 50663, je 4 Tage. Eingestellt mit 1000 bis 1015. "Belegt": 95-%-Spanne ohne 0, gepaart je Saat.
Berichtigung vor der Messung: Fliehen war in der Jagdwelt zuerst durch einen Fehler immer erfolglos. Die Einstellung wurde danach wiederholt, am Verfahren selbst wurde nichts geändert.

1. `bedrohung` wird Standard im Kern, wenn "lernt" gegen "ohne" bei beiden Körpern belegt weniger Tode je Tag und nirgends belegt weniger Meilensteine hat.
2. Das Lernen lohnt sich gegenüber einer festen Regel, wenn "lernt" bei keinem Körper belegt mehr Tode hat als "flieht" oder "wehrt" und jede der beiden festen Regeln bei mindestens einem Körper belegt mehr Tode hat als "lernt". Sonst wird das so berichtet.
Auf dem Server bleibt es in jedem Fall aus (`--bedrohung`), bis ein eigener Versuch dort bestanden ist.

Ergebnis (`ergebnisse/2026-12-27-bedrohung-*`): Hürde 1 bestanden, `bedrohung` ist Standard im Kern. Hürde 2 verfehlt.
1: Tode je Tag "kampf" 2,36 statt 3,52 [-1,45, -0,86], "flucht" 2,63 statt 3,82 [-1,45, -0,94]. Meilensteine "kampf" 5,19 statt 4,52 [+0,16, +1,19], "flucht" nicht belegt anders.
2: Jede feste Regel hat bei einem Körper belegt mehr Tode als "lernt" (wehrt bei "flucht" +0,91, flieht bei "kampf" +0,26). Die jeweils passende Regel hat aber belegt weniger Tode als "lernt" (wehrt bei "kampf" -0,33 [-0,60, -0,07], flieht bei "flucht" -0,26 [-0,46, -0,04]).
Das Lernen ist also der sichere Mittelweg, wenn man nicht weiß, was der Körper besser kann, und kostet etwas gegenüber der richtigen festen Regel. Vermutung, nicht geprüft: das Ausprobieren und das grobe Mitteln über alle Gegner.
Grenzen: nur Übungswelt, deren Verfolger ich nach den Tagebüchern gebaut habe. Die Unterbrechung laufender Handlungen in `steuerung.py` ist nur mit Tests geprüft, nicht in der Messung. Saaten 50600-50663 sind verbraucht.

# Plan und Hürde für den Server-Versuch Fliehen oder Wehren (festgelegt am 27.12.2026, noch nicht gelaufen)

Eigene Fassung nach A, B und C, mit dem Körper, der `hilft: ["bedrohung"]` meldet, Aufmerksamkeit aus. Im Paket ein Schalter BEDROHUNG=Nummern wie SCHEU, der `--bedrohung` weitergibt.
Zuerst 10 Minuten mit einem Kortex: Im Protokoll muss "bedrohung:" als Grund stehen, und `fliehen` muss ihn öfter wegbringen als festhängen. Sonst abbrechen und an den Körper zurückgeben.
Dann zehn Kortexe, zwei Gruppen mit ähnlich vielen bisherigen Toden, zweimal 60 Minuten mit Tausch. Vor dem Start Tagebücher sichern.
Achtung: Was er im ersten Abschnitt mit dem Schalter lernt, steht im Tagebuch, wirkt aber nur, wenn der Schalter an ist.
Hauptmaß: Tode durch Monster und andere Kortexe zusammen, je Kortex und Stunde; dazu beide getrennt. Nebenmaße: alle Tode, abgebaute und hergestellte Dinge.
Es bleibt auf dem Server an, wenn das Hauptmaß belegt niedriger ist (95-%-Bootstrapspanne, gepaart je Kortex) und kein Nebenmaß belegt schlechter. Bei zehn Kortexen kann ein kleiner Nutzen unentdeckt bleiben.

# Wörter durch Erleben
Hürden und Ergebnis: `../wortwelt/HUERDEN.md`. Alle bestanden, eingebaut am 27.12.2026 als Schalter `worte`, Standard aus.

# Hürde für "Ausgeschlossenes ohne Weg zum Material" (festgelegt am 27.12.2026, vor der Messung)

Fehler: Kortex4 versuchte auf dem Server in 30 Minuten über 1800-mal Rezepte ohne Material, obwohl der Körper sie ausschloss. Kannte er ein Rezept, aber keinen Weg zum Material, probierte er es trotzdem. `geht_streng` lässt das.
Nachgestellt an Kortex4s echtem Tagebuch (Leben 0,02, nichts im Umkreis, 400 Handlungen): 210 ausgeschlossene Handlungen vorher, 0 nachher; stattdessen geht er los und erkundet.
In der Übungswelt kommt die Sackgasse selten vor. Gemessen wird deshalb nur, ob es dort schadet: `pruefen/sackgasse_messen.py`, Saaten 50700 bis 50763, 3 Tage, gegen "jetzt". Übernommen, wenn Stufen und Tode nicht belegt schlechter und die ausgeschlossenen Handlungen nicht mehr sind.
Verworfen beim Einstellen: bei Reizlosigkeit das Ungefährlichste oder Essen wählen (kein Nutzen im Nachspiel).

Ergebnis (`ergebnisse/2026-12-27-sackgasse.*`): bestanden, `geht_streng` ist Standard. Stufen 7,16 statt 7,14 [-0,42, +0,45], Tode je Tag 0,82 statt 0,73 [-0,06, +0,24], ausgeschlossene Handlungen je 0,01 %.
Ein Nutzen ist in der Übungswelt nicht belegt, nur im Nachspiel des echten Tagebuchs. Die Tode liegen im Mittel etwas höher, nicht belegt; auf dem Server mitbeobachten. Dass er fast tot nicht satt wird und deshalb nicht heilt, ist damit nicht gelöst. Saaten 50700-50763 sind verbraucht.

Nachtrag zu `geht_streng` (27.12.2026): Die im Mittel höheren Tode kamen vom Vergleich, nicht vom Schalter. Jede übersprungene Handlung ließ eine Zufallszahl aus und verschob alle späteren Entscheidungen (Hinweis des Eisen-Threads). Mit ausgeglichener Zufallszahl sind in denselben Welten 63 von 64 Leben gleich, Tode 0,73 zu 0,73. In der Übungswelt ist der Schalter also praktisch ohne Wirkung. Wer an dieser Stelle weitere Schalter vergleicht: Zufallszahl immer ziehen, auch vor `continue`.

# Personen auf dem echten Server, erster Lauf (Fassung B, 27.12.2026, 34 Minuten, 10 Kortexe)

Namen und Schläge kommen an (333 Schläge). Geben gelang 0 von 6 Mal. Alle 5 gemeldeten Gaben waren in Wahrheit Beute von gerade gestorbenen Kortexen (Tagebücher: gleiche Dinge, gleiche Mengen, passende Zeit).
Behoben im Körper: wartet nach dem Umdrehen einen Tick, bevor er wirft; geht dem anderen bis zu dreimal nach; wartet 15 statt 6 Sekunden; wem etwas zugeworfen wird, der hebt es nach der laufenden Handlung auf; Beute von Toten zählt bei jedem Anzeichen für einen Tod nicht als Gabe.
Hürde für den zweiten Lauf (vor dem Lauf festgelegt): Von mindestens 5 Versuchen gelingt mindestens die Hälfte, und keine gemeldete Gabe stammt von einem gerade Gestorbenen. Ob er dort lernt, wem er gibt, zeigt erst ein langer Lauf.

# Hürde für "Zufälliges nicht glauben, Gescheitertes ruhen lassen" (festgelegt am 28.12.2026, vor der Messung)

Anlass: Kortex6 hob beim Hinstellen zufällig einen Stamm auf und hielt das Hinstellen danach für den Weg zu Stämmen. Außerdem waren auf dem Server in Fassung B 3865 von 7681 und in C2 3150 von 3994 Handlungen mindestens der fünfte Fehlschlag derselben Handlung in Folge.
`folge_pruefen`: Bringt eine Fähigkeit sonst selten etwas ein und kennt er das Ding auch anderswoher, muss es sich wiederholen. Ganz Neues oder Übliches (Abbauen, Herstellen) glaubt er weiter nach einem Mal.
`geduld`: Nach drei Fehlschlägen in Folge ruht eine Handlung, jedes Mal doppelt so lange, bis das Fehlende da ist. Nach zwei gescheiterten Wegen zu einem Ort kommt ein anderer dran.
Nachspiel der zehn echten Tagebücher (daran wurde eingestellt): 9377 von 10888 solchen Wiederholungen hätten geruht, aufgeschoben worden wären 358 von 14980 Erfolgen.
Gemessen mit `pruefen/trug_messen.py`, Saaten 50800 bis 50863, 3 Tage, beide Schalter gegen "jetzt". Welt "trug" (zufälliges Aufheben, jeder dritte Ort unerreichbar) und "rein" (ohne beides, prüft das Lernen).
Übernommen, wenn in "trug" stur und irrglaube belegt niedriger sind und in beiden Welten Stufen, Steinspitzhacke und Tode nicht belegt schlechter.

Ergebnis (`ergebnisse/2026-12-28-trug-*`): bestanden, beide Schalter sind Standard.
"trug": stur 0,83 statt 2,65 % [-2,80, -0,96], irrglaube 0,03 statt 2,00 [-2,31, -1,66], Stufen 7,22 statt 6,80 [+0,12, +0,73], Tode nicht belegt anders (0,74 statt 0,86).
"rein": nichts belegt schlechter. Die Steinspitzhacke liegt mit 0,91 statt 0,97 [-0,14, +0,00] genau an der Grenze, ein kleiner Nachteil ist also nicht ausgeschlossen.
Grenzen: Beide Schalter wurden nur zusammen gemessen. Auf dem Server ist es noch ungeprüft; dort sollte der Anteil der fünften und späteren Fehlschläge deutlich sinken. Saaten 50800-50863 sind verbraucht.

Zweiter Lauf (Fassung B2, 27.12.2026 23:21 bis 28.12.2026 00:29 UTC, 10 Kortexe): Hürde nicht entschieden, nur 2 statt 5 Versuche. Beide Geschenke kamen beim Empfänger an (4 und 6 stick von Kortex8, vorher 0 von 6). Einer galt beim Geber als abgebrochen, weil der Beschenkte ihn dabei angriff und tötete. Keine Beute eines Toten als Gabe gemeldet, Nachlass richtig getrennt.
Die Hürde gilt unverändert weiter für den Lauf R1 (Gruppe 1, seit 28.12.2026 00:30 UTC, mit Spielchat und Post), Versuche aus B2 zählen mit.

Nachtrag vom echten Server zu `folge_pruefen` und `geduld` (28.12.2026, Fassung R1, Testserver, 5 Kortexe, 22 Minuten): 8 von 1008 Handlungen waren mindestens der fünfte Fehlschlag in Folge. Vorher 3150 von 3994 (C2, Testserver), 3865 von 7681 (B) und 6065 von 10015 (B2, erster Server).
R1 enthält auch einen neuen Körper (hinaus, Sparfassung), die Wirkung lässt sich also nicht allein dem Kern zuschreiben. Tode rund 10 je Kortexstunde, nicht besser. Bei allen gezählten Toden lag das Leben bei der letzten Entscheidung unter 30 %, meist war es Neugier (abbauen).

# Schenken in Fassung R1 (28.12.2026, 00:30 bis 01:05 UTC, 10 Kortexe)

Gemeldet: 0 von 18 gelungen. In Wahrheit kamen mindestens 6 der 18 an (Zeilen "Gabe von" beim Empfänger). Der Geber hielt jeden, der in der Nähe gleiche Dinge aufhob, für den Falschen, und meist ging es um Erde, die ringsum gegraben wird. So lernte er aus gelungenen Geschenken nichts.
Behoben: Er verfolgt genau seinen Wurf (auch wenn Haufen verschmelzen). Nimmt die Person es erst nach der Handlung, zählt es nachträglich (`angenommen`).
Hürde für den nächsten Lauf, vorher festgelegt: Von mindestens 10 Versuchen kommt mindestens die Hälfte an (`geben … ok` oder `angenommen von`), und die Zahl beim Geber weicht von den "Gabe von"-Zeilen der Empfänger um höchstens ein Fünftel ab.

# Hürde für "Schüsse aus der Ferne" (festgelegt am 28.12.2026, vor der Messung)

Anlass: In der Vorprobe auf dem Testserver starb ein Kortex mit `bedrohung` zweimal durch Skelette, die er nie als Bedrohung nahm, weil Feinde nur unter 6 Blöcken zählten. In den zehn Tagebüchern war die Todesgefahr je Handlung direkt nach einem Treffer bei jeder Entfernung ähnlich (9 bis 20 %), sonst außerhalb von 6 Blöcken unter 2 %.
`fernschuss`: Nach einem Treffer zählt jeder Feind bis 16 Blöcke als Angreifer.
Gemessen mit `pruefen/bedrohung_messen.py`, Körper "kampf" und "flucht", je mit Schützen, Saaten 50900 bis 50963, 4 Tage, "lernt" gegen "nah" (bisher). Dazu dieselben Körper ohne Schützen mit den Saaten 50964 bis 50995, als Gegenprobe.
Übernommen, wenn mit Schützen bei mindestens einem Körper belegt weniger Tode je Tag und nirgends Tode oder Meilensteine belegt schlechter sind.

Ergebnis (`ergebnisse/2026-12-28-fernschuss-*`): bestanden, `fernschuss` ist Standard (wirkt nur zusammen mit `bedrohung`).
Mit Schützen: Tode je Tag "kampf" 2,09 statt 2,95 [-1,08, -0,64], "flucht" 2,73 statt 3,02 [-0,54, -0,04]; Meilensteine "kampf" 5,20 statt 4,62 [+0,12, +1,03], "flucht" gleich.
Ohne Schützen: "flucht" 2,12 statt 2,69 [-0,86, -0,29], "kampf" 2,03 statt 2,25 [-0,46, +0,01], Meilensteine nicht belegt anders.
Grenzen: nur Übungswelt, die Schützen habe ich selbst gebaut. Der laufende Server-Versuch (Fassung R2) hat diese Änderung noch nicht. Saaten 50900-50995 sind verbraucht.
Nachtrag R1 über die ganze Zeit (bis 01:54 UTC): 56 Versuche, beim Empfänger 25-mal angekommen (45 %), der Geber zählte nur 11. Zusammen mit B2 27 von 58 (47 %): Die Hürde "mindestens die Hälfte" ist knapp verfehlt.
Ergebnis R3 (28.12.2026, 01:54 bis 02:58 UTC): 16 Versuche, 8 kamen an, also genau die Hälfte: Dieser Teil ist bestanden. Der Geber zählte 7, beim Empfänger stehen 9 Zeilen (ein Wurf teilte sich auf zwei Kortexe auf). Nach Zeilen ist die Abweichung 22 %, dieser Teil ist also knapp verfehlt; je Versuch gerechnet wären es 7 zu 8. Keine Gabe stammt vom Nachlass, jede gehört zu einem Versuch.
Ob er lernt, wem er gibt, ist damit nicht belegt: 1 bis 4 Gaben je Paar sind zu wenig.

# Hürde für `besitz`, Stufe 1 und 2 (festgelegt am 28.12.2026, vor der Messung)

Er soll aus den Folgen lernen, wann es Ärger bringt, sich etwas zu nehmen (Stufe 1), und selbst herausfinden, woran man solche Kisten erkennt (Stufe 2). Nichts sagt ihm, dass etwas jemandem gehört, und verboten ist nichts.
`pruefen/besitz_messen.py`, Saaten 95000 bis 95047, 6 Tage, mit gegen ohne. Welt "besitz": Wer aus einer benutzten Kiste nimmt, bekommt oft Schläge. Welt "egal": gleiche Kisten, niemand stört sich daran. Eingestellt wurde an 94000 bis 94023.
Übernommen (Schalter `besitz`), wenn alles gilt:
1. "besitz": In der späten Hälfte belegt weniger Rache.
2. "besitz": Griffe in herrenlose Kisten spät nicht belegt weniger; Meilensteine und Tode nicht belegt schlechter.
3. Übertragen: In einer neuen Welt mit neuen Leuten sagt er voraus, welche Kisten Ärger bringen, AUC im Mittel mindestens 0,75, und belegt besser als nach einem Leben in "egal".
4. "egal": Er nimmt weder aus benutzten noch aus herrenlosen Kisten belegt weniger.

Ergebnis, 1. Messung (`ergebnisse/2026-12-28-besitz-1-*`): nicht bestanden, der Schalter bleibt aus.
Bestanden: Rache spät 2,58 statt 4,10 [-2,25, -0,81]; AUC in neuer Welt 0,83, nach einem Leben in "egal" 0,56 (Unterschied +0,28 [+0,22, +0,34]).
Verfehlt: Tode je Tag 0,14 statt 0,08 [+0,01, +0,11] in "besitz"; in "egal" nimmt er seltener aus herrenlosen Kisten (4,83 statt 5,96 [-2,23, -0,08]), obwohl es nie Ärger gibt.
Ursache für das zweite: Der Zufall bei Ungewissem konnte nur abschrecken, nie locken. Saaten 95000-95047 sind verbraucht.

2. Messung, gleiche Hürde, frische Saaten 96000 bis 96047 (vor der Messung festgelegt). Geändert: Ungewissheit lockt nur noch, statt auch abzuschrecken, und in der Not (Hunger, wenig Leben) nimmt er Ärger eher in Kauf. Eingestellt wieder an 94000 bis 94023.

Ergebnis, 2. Messung (`ergebnisse/2026-12-28-besitz-2-*`): bestanden, der Schalter ist Standard. Er wirkt nur, wenn der Körper `nimmt_aus` meldet.
1. Rache spät 2,85 statt 4,15 [-2,15, -0,46].
2. Herrenlose Kisten 5,81 statt 5,25 [-0,35, +1,42], Meilensteine +0,10 [-0,23, +0,46], Tode je Tag 0,13 statt 0,10 [-0,01, +0,07]. Die Tode lagen in beiden Messungen im Mittel höher, beim zweiten Mal nicht belegt: auf dem Server mitbeobachten.
3. AUC in neuer Welt 0,85, nach einem Leben in "egal" 0,59, Unterschied +0,27 [+0,21, +0,32].
4. "egal": benutzte Kisten 6,50 statt 6,21, herrenlose 5,48 statt 6,12 [-1,38, +0,02], also gerade noch nicht belegt weniger.
Grenzen: Alles nur in der Übungswelt mit erfundenen Personen. Meist blieb "immer gleich" die einzelne beste Annahme (30 von 48 Leben), das Wissen steckt in der Mischung vieler Annahmen. Klar benannt hat er das Benutzen in 16 von 48 Leben. Saaten 94000-94023, 95000-95047 und 96000-96047 sind verbraucht.

# Hürde für `mitgefuehl`, Besitz Stufe 3 (festgelegt am 28.12.2026, vor der Messung)

Er legt selbst Dinge in Kisten und merkt beim Wiederkommen, wenn etwas fehlt. Wer das kennt, soll es anderen seltener antun, auch wenn ihn niemand straft. Angelegt ist, dass andere fühlen wie er selbst; wie schlimm Verlust ist, erfährt er nur an sich. Bei Leuten, die ihm guttun, wiegt es mehr.
`pruefen/mitgefuehl_messen.py`, Saaten 98000 bis 98047, 6 Tage, mit gegen ohne, niemand straft. "bestohlen": Was er ablegt, verschwindet meist. Eingestellt an 97000 bis 97011.
Übernommen, wenn er in "bestohlen" in der späten Hälfte belegt seltener aus benutzten Kisten nimmt, aus herrenlosen nicht belegt seltener, und Meilensteine und Tode nicht belegt schlechter sind. In "ehrlich" (nichts verschwindet) ist sein Verhalten nach Bauart gleich, bei 97000 bis 97011 geprüft.

Ergebnis, 1. Messung (`ergebnisse/2026-12-28-mitgefuehl-1.*`): nicht bestanden. Spät 6,46 statt 6,38 Griffe in benutzte Kisten [-0,69, +0,88], sonst nichts belegt schlechter.
Ursache (an 97000 bis 97011 nachgesehen): Er legt eigene Dinge oft in Kisten, die ein anderer benutzt, und nahm beim Abholen alles mit, auch Fremdes. Dort galt die Kiste als seine und das Mitgefühl zählte nicht. In den übrigen benutzten Kisten nahm er seltener (8 statt 18 Griffe in 12 Leben).
Geändert: Benutzt auch ein anderer die Kiste, zählt das Mitgefühl trotzdem.
2. Messung, gleiche Hürde, frische Saaten 99000 bis 99047 (vor der Messung festgelegt). Danach wird nicht weiter nachgestellt.

Ergebnis `mitgefuehl`, 2. Messung (`ergebnisse/2026-12-28-mitgefuehl-2.*`): bestanden, der Schalter ist Standard (wirkt nur, wenn der Körper `nimmt_aus`, `eingelegt` und `entnommen` meldet).
Griffe in benutzte Kisten spät 3,25 statt 6,04 [-3,77, -1,79], in herrenlose 6,25 statt 4,98 [+0,40, +2,15]. Meilensteine -0,02 [-0,27, +0,23], Tode je Tag 0,23 statt 0,20 [-0,02, +0,07].
Grenzen: Dass andere fühlen wie er selbst, ist angelegt und nicht gelernt. Gelernt ist, wie schlimm Verlust ist und wen er mag. Nur Übungswelt. Gemessen vor dem Zusammenführen mit `ballast`. Saaten 97000-97011, 98000-98047 und 99000-99047 sind verbraucht.

## Sprechen und "nicht" (Schalter `sagen`, `worte`; eingebaut 28.12.2026, aus)
Messung und Hürden: `../wortwelt/stufe2/HUERDEN.md`, dritte Messung. Teilhürde "Üben mit freien Sätzen hilft belegt" **verfehlt** (+1,5 Punkte, Spanne -1,1 bis 4,1), einfache Bitten 84 gegen 88 % (vierte Messung, Eltern sprechen seltener frei: 89,5 gegen 88,9 %). Trotzdem ausgeschaltet eingebaut, auf Entscheidung des Koordinators, nicht des Nutzers. Einschalten erst nach Zustimmung des Nutzers.
# Hürde für das Lernen gefährlicher Höhen (festgelegt am 28.12.2026, vor der Messung)

Anlass: Auf dem Server starben sie unter Höhe 48 bei rund 7 % der Handlungen, darüber bei unter 2 % (R5-Tagebücher). Der Kern kannte keine Höhe. Schalter `hoehen` (`kortex/gegend.py`): Er zählt Handlungen und Tode je 16 Blöcke Höhe, merkt sich, wohin eine Fähigkeit führt, und hat aus bloßer Neugier weniger Lust auf gefährliche Höhen. Pläne und Ziele bleiben unberührt.

Welt: `pruefen/tiefwelt.py`. Eingestellt mit den Saaten 1000–1023, gemessen mit 51000–51063, 4 Tage, gepaart je Saat, 95-%-Bootstrapspanne.
1. Gefährliche Tiefe (0,05): Tode je Tag belegt weniger, Meilensteine nicht belegt weniger.
2. Harmlose Tiefe (0): weder Tode belegt mehr noch Meilensteine oder Eisen belegt weniger.
Beides nötig, sonst bleibt der Schalter aus.

Ergebnis (`ergebnisse/2026-12-28-hoehen-0.05.*`, `-0.*`, je 64 Saaten): **bestanden**, `hoehen` ist an.
1. Gefährliche Tiefe: Tode je Tag 0,98 statt 1,30 (−0,32 [−0,59, −0,06]), Meilensteine 5,30 statt 4,77 (+0,53 [+0,17, +0,92]).
2. Harmlose Tiefe: Tode +0,04 [−0,03, +0,11], Meilensteine +0,08 [−0,31, +0,47], Eisen gleich. Nicht Teil der Hürde: Die Tode unter der Erde stiegen dort leicht, aber belegt (0,30 statt 0,24 je Tag).

Grenze: Auf dem Server ist wenig Wirkung zu erwarten. An den zehn R5-Tagebüchern nachgerechnet, dämpft es das Graben an der Oberfläche (Höhe 66) bei keinem. Tief unten sinkt die Lust auf alles etwa gleich, weil auch `hinaus` dort meist scheitert. Dafür muss der Körper wieder hinaufkommen.
Verworfen: Tode bis 10, 20 oder 40 Handlungen später mitzählen, um die Falle zu erkennen. Beim Einstellen (1000–1023) nicht besser als nur der nächste Schritt (Tode −0,21, +0,12, +0,23 gegenüber −0,31).
Dazu ohne Messung, als Fehlerkorrektur: Ein Tagebuch mit Fähigkeiten, die der Körper nicht mehr meldet, wird gelesen, statt abzustürzen.

# Ergebnis des Server-Versuchs Fliehen oder Wehren (28.12.2026, 01:58 bis 06:05 UTC, Testserver, Fassung R2)
**Hürde verfehlt**, `--bedrohung` bleibt auf dem Server vorerst aus. Zahlen: `pterodactyl/server-stand/bedrohung/ergebnis.txt`, gerechnet mit `auswerten.py` daneben.
Abweichung vom Plan: fünf statt zehn Kortexe, dafür viermal 60 Minuten mit Tausch. Ohne `fernschuss`, der war noch nicht im Paket.
- Hauptmaß, Tode durch Monster und andere Kortexe je Kortex und Stunde: 4,1 statt 7,6 (−3,5 [−6,5, −0,6]), belegt niedriger. Monster 3,1 statt 5,6 (belegt), andere Kortexe 1,0 statt 2,0 (nicht belegt). Bei Kortex5 waren es mehr.
- Alle Tode: 5,1 statt 8,3 (−3,2 [−6,7, +0,3]), nicht belegt.
- Abgebaut: 358 statt 327 je Stunde, nicht belegt anders. Hergestellt: 376 statt 455 (−79 [−151, −1,8]), knapp belegt weniger. Daran scheitert die Hürde.
Vorsicht: Bei fünf Kortexen ist die Bootstrapspanne unzuverlässig, und die Abschnitte waren verschieden gefährlich (Abschnitt 3 doppelt so viele Tode wie die anderen). Es ist ein Hinweis, kein Beleg.
Nächster Versuch: zehn Kortexe, mit `fernschuss`, Hürde vorher neu festlegen. "Hergestellt" zählt auch Knöpfe und Bretter; ob ein anderes Nebenmaß besser passt, muss vor dem Versuch entschieden werden.

# Plan und Hürde für den zweiten Server-Versuch Fliehen oder Wehren (festgelegt am 28.12.2026, vor dem Start)
Fassung R7 mit `fernschuss`, unverändert über den ganzen Versuch, erster Server, die zehn vorhandenen Kortexe. Kortex10 steckt fest: Er läuft mit, immer ohne BEDROHUNG, und zählt in keinem Maß. Bleiben neun.
Gruppe A: 2, 4, 7, 9. Gruppe B: 1, 3, 5, 6, 8. Gewählt nach Toden durch Monster und andere Kortexe in den letzten 35 Minuten R7, je Gruppe zusammen 13.
Vier Abschnitte zu 60 Minuten, BEDROHUNG für A, B, B, A, damit ein gleichmäßiger Trend beide trifft. Vor jedem Abschnitt neu starten, auch zwischen den beiden mit B. Ein Abschnitt unter 45 Minuten wird wiederholt. Ausgewertet wird erst nach dem vierten.
Tagebücher vor dem Start sichern. Kein "wissen", keine anderen Schalter ändern.
Hauptmaß: Tode durch Monster und andere Kortexe zusammen, je Kortex und Stunde, gepaart je Kortex (an minus aus).
Es wird eingeschaltet, wenn alles zutrifft:
1. Hauptmaß belegt niedriger: 95-%-Bootstrapspanne ohne 0 und Vorzeichentausch-Test (alle 512 Fälle, zweiseitig) unter 0,05.
2. Alle Tode im Mittel nicht höher.
3. Weder Abgebautes noch Hergestelltes belegt weniger und zugleich im Mittel um mehr als 20 % weniger.
Punkt 3 ist milder als beim ersten Versuch, dessen Hürde knapp am Hergestellten scheiterte (−17 %). Mit dieser Regel hätte er dort bestanden. Grund: Sein Leben geht vor, ein kleiner Verlust beim Herstellen ist dafür vertretbar. Das ist meine Festlegung, nicht die des Nutzers.
Getrennt berichtet, ohne Hürde: Monster, andere Kortexe, Lava und Sturz. Grenze: Wer sich wehrt, tötet vielleicht andere aus der Gruppe ohne Schalter. Dann sieht der Unterschied größer aus, als er ist; deshalb auch die Tode durch andere Kortexe einzeln ansehen.

Auswertung vorbereitet in `pterodactyl/server-stand/bedrohung2/auswerten.py`. Wer nach einem Stoß durch einen Angreifer abstürzt ("was doomed to fall by"), zählt zum Hauptmaß; im ersten Versuch zählte das noch als Umwelt.

# Hürde für das Auftauchen aus gefährlicher Höhe (festgelegt am 28.12.2026, vor der Messung)

Anlass: In R7 wählten tief Sitzende `hinaus` selten. In den R5-Tagebüchern brachte `hinaus` sie unter Höhe 48 in 46 von 72 Versuchen höher, galt aber als Fehlschlag, weil sie noch nicht draußen waren, und ruhte dann.
Schalter `auftauchen` (nur mit `hoehen`): Wer aus einer gefährlichen Höhe in Richtung einer besseren vorankam, ist nicht gescheitert, und was erfahrungsgemäß dorthin führt, reizt ihn. Welche Richtung das ist, lernt er.
Welt: `pruefen/tiefwelt.py`, neu mit "z": `hinaus` geht nur in Viertelschritten und gilt bis oben als misslungen. Eingestellt mit 1000–1023, gemessen mit 51100–51195, 4 Tage, gegen `hoehen` allein, gepaart je Saat, 95-%-Bootstrapspanne.
1. Gefahr 0,05z: Tode je Tag belegt weniger, Meilensteine nicht belegt weniger.
2. Gefahr 0z: weder Tode belegt mehr noch Meilensteine oder Eisen belegt weniger.
Beides nötig, sonst bleibt der Schalter aus.

Ergebnis (`ergebnisse/2026-12-28-auftauchen-*`, je 96 Saaten): **verfehlt**, `auftauchen` bleibt aus.
1. Gefahr 0,05z: Tode je Tag 1,16 statt 1,16 (−0,00 [−0,08, +0,07]), Meilensteine −0,06 [−0,19, +0,04].
2. Gefahr 0z: kein Schaden (Tode +0,01 [−0,00, +0,02], Meilensteine und Eisen gleich).
Beim Nachspielen der R5-Tagebücher hätte er tief unten in gut der Hälfte der Fälle hinaufgewollt, fast immer mit `hinaus`. Vermutung: In vier Übungstagen stirbt er zu selten in einer Höhe, um sie als gefährlich zu kennen; auf dem Server sind es viele Stunden. Das kann nur ein eigener Versuch dort zeigen. Saaten 51100–51195 sind verbraucht.

# Plan und Hürde für den Server-Versuch Regeln selbst finden (festgelegt am 28.12.2026, vor dem Start)
Le hat dem Versuch auf dem Testserver zugestimmt (28.12., 09:01 UTC). Einschalten im Kern oder auf dem ersten Server ist damit nicht entschieden.
Testserver, die fünf vorhandenen Kortexe, neues Paket mit `REGELN`, über den ganzen Versuch unverändert. Beginn erst, wenn der laufende Versuch dort zu Ende ist.
Vier Abschnitte zu 60 Minuten: REGELN=1,3,5, dann 2,4, dann 2,4, dann 1,3,5. Ein Abschnitt unter 45 Minuten wird wiederholt.
Jeder Abschnitt beginnt für alle mit einem neuen Leben: alte Tagebücher sichern (nicht löschen), leeres Tagebuch, leeres Inventar, Start am Weltanfang. Kein Grundwissen, kein "wissen". WERKZEUG, UEBERTRAGEN, SCHEU, BEDROHUNG, AUFTAUCHEN leer, alles andere bei allen gleich.
Verglichen wird mit dem heutigen Kortex ohne Regeln und ohne Übertragen. Was davon das Übertragen allein leistet, zeigt der Versuch nicht.
Auswertung: `python pruefen/regeln_server.py a1=1,3,5 a2=2,4 a3=2,4 a4=1,3,5` (je Ordner die Tagebücher Kortex.db bis Kortex5.db), erst nach dem vierten Abschnitt.
1. Findet er Regeln? Mindestens 20 Aussagen über nie gesehene Blöcke, davon mindestens 80 % richtig.
2. Kommt er weiter? Stufen von Brettern bis Eisenspitzhacke (0 bis 9) im Mittel höher als ohne.
3. Kein Schaden: Tode und Abgebautes im Mittel höchstens 20 % schlechter, keine Abstürze, keine spürbar höhere Last.
Alles erfüllt: Vorschlag an Le für einen größeren Versuch, nicht für das Einschalten. Mit fünf Kortexen kann der Vorzeichentausch-Test nie unter 0,06 kommen, belegen lässt sich der Nutzen hier also nicht.

Vorab nachgespielt (`../regeln/pruefen/nachspiel_server.py`, fünf Tagebücher vom Testserver aus dem ersten Bedrohungs-Versuch, Eigenschaften nachträglich eingesetzt): Bei 103 Blockarten sagte er vor dem ersten Beobachten 35-mal etwas, 31-mal richtig. Zwei von fünf fanden selbst "ohne Werkzeug, dessen Form zum Stoff des Blocks passt, klappt es nicht". Rechenzeit höchstens 3 ms je Handlung. Das zeigt nur, dass er es finden kann, nicht dass er damit besser spielt.
# Hürde für Tipps (Schalter `tipps`, festgelegt am 28.12.2026, vor der Messung)

Anlass: Auf seine Post ("Weißt du, woran es liegt?") bekam er Antworten, mit denen er nichts anfing. Jetzt liest `post/tipps_lesen.py` sie als Rat, `kortex/tipps.py` probiert ihn aus und vergisst ihn, wenn er nicht hilft.
Welt: `pruefen/raetselwelt.py`, eigens dafür gebaut, denn in den anderen Übungswelten fragte er fast nie. Sechs Rätsel sind mit einem Tipp lösbar, fünf Dinge gehen nie. Die Messung zeigt also, ob richtiger Rat ankommt und falscher nicht schadet, nicht, wie oft Rat auf dem Server nützt.
Eingestellt mit 1000–1023, gemessen mit 180000–180063, 6 Tage, gepaart je Saat, 95-%-Bootstrapspanne. Ratgeber `+satz`: Der Rat kommt als deutscher Satz.
1. Richtiger Rat (gut+satz) löst belegt mehr Rätsel als ohne Antwort (aus) und als der sture Vergleich, der auf jede Frage bloß "lass das" sagt (ruhen).
2. Richtiger Rat: weit und stufen nicht belegt weniger, Tode je Tag nicht belegt mehr.
3. Falscher (falsch+satz) und gewürfelter Rat (unsinn+satz): Rätsel, weit und stufen nicht belegt weniger, Tode nicht belegt mehr als ohne Antwort.
Alles nötig, sonst kommt er nicht auf den Server. Beim Einstellen fiel auf: weit etwas niedriger und Tode etwas höher bei richtigem Rat, nicht belegt.

Verstehen: 80 Antworten, geschrieben von einem Claude ohne Kenntnis des Codes. Erster Satz 66 von 80 richtig, danach verbessert; zweiter, neuer Satz 57 von 80 richtig, 4 falsch, 19 nicht verstanden. Danach noch einmal verbessert, eine frische Zahl dafür gibt es nicht.

Ergebnis (`ergebnisse/2026-12-28-tipps.*`, je 64 Saaten): **bestanden**, für den Server bereit; der Schalter bleibt im Kern aus und wird dort mit `--tipps` eingeschaltet.
1. Richtiger Rat: 3,12 statt 1,66 Rätsel (+1,47 [+1,08, +1,84]), gegen den sturen Vergleich +1,39 [+1,00, +1,78].
2. Dabei weit +0,17 [−0,48, +0,83], stufen +0,03 [−0,27, +0,34], Tode je Tag gleich (−0,00 [−0,08, +0,08]).
3. Falscher und gewürfelter Rat: Rätsel −0,02 und −0,08, weit −0,39 und −0,33, stufen −0,28 und −0,14, Tode gleich, nichts davon belegt.
Nicht Teil der Hürde: Falscher Rat kostet doch etwas. Wonach er gefragt hatte, löste er seltener (0,97 statt 1,78, belegt), vor allem weil ein falsches "lass das" ihn abhält, und er scheitert belegt etwas öfter (+0,5 Prozentpunkte).
Ohne Prüfen (falsch+blind, nur Einstell-Saaten 1008–1023) scheiterten 42 statt 28 % der Handlungen. Das Prüfen ist also nötig.
Grenzen: eigens gebaute Welt, erfundener Ratgeber mit wenigen Satzmustern, sofortige Antworten. Nie mit echten Menschen oder Minecraft geprüft. Gemessen vor dem Zusammenführen mit `regeln`. Saaten 180000–180063 sind verbraucht.

# Plan und Hürde für den Server-Versuch Grundwissen (festgelegt am 28.12.2026, vor dem Start)
Der Nutzer hat zugestimmt (28.12., 10:49 UTC). Frage: Hilft einem neuen Kortex in Minecraft, was frühere Leben gelernt haben?
Testserver, fünf Kortexe, Paket R10 plus der heutige Kern und `../wissen_versuch/start.patch`, über den ganzen Versuch unverändert. Beginn nach dem Regeln-Versuch.
Zwölf Abschnitte zu 60 Minuten, jeder für alle fünf ein neues Leben (leeres Tagebuch, leeres Inventar, Weltanfang). GRUNDWISSEN = 1,3,5 | 2,4 | 2,4 | 1,3,5, dreimal hintereinander. Das sind 30 Leben mit und 30 ohne.
Alle haben dieselben Zwischenziele: ZWISCHENZIELE=hat:wooden_pickaxe,hat:stone_pickaxe,hat:furnace,hat:iron_ingot,hat:iron_pickaxe, dazu wie bisher FERNZIEL. Ob die Zwischenziele selbst helfen, zeigt der Versuch also nicht.
SCHEU, BEDROHUNG, WERKZEUG, UEBERTRAGEN, REGELN, AUFTAUCHEN, BESITZ, MITFUEHLEN, TIPPS leer. PERSONEN, POST, SPIELCHAT für alle gleich.
Das Grundwissen ist eine fertige, unveränderte Datei aus den zehn Leben des ersten Servers und Kortex2 und Kortex4 vom Testserver (ohne Werkzeug-Meldung). Aus dem Versuch selbst kommt nichts hinein.
Auswertung: `python pruefen/wissen_server.py a01=1,3,5 a02=2,4 ...`, erst nach dem zwölften Abschnitt. Je Leben zählen die ersten 50 Minuten Spielzeit; kürzere Leben und solche mit falscher Zuteilung zählen nicht. Abschnitte mit weniger als vier zählenden Leben werden wiederholt.
Maß: Stufen von Brettern bis Eisenspitzhacke (0 bis 9), nur selbst Geschafftes. Test: Vertauschen innerhalb der Abschnitte, zweiseitig.
Bestanden, wenn alles zutrifft:
1. Stufen im Mittel höher, p < 0,05.
2. Tode nicht belegt mehr und im Mittel höchstens 20 % mehr.
Sind die Stufen belegt niedriger, schadet das Wissen. Alles dazwischen heißt: nicht belegt, weder Nutzen noch Schaden.
Aussagekraft, geschätzt mit den Streuungen der Übungswelt: Ist die Wirkung so groß wie dort, wird sie in rund 97 % der Fälle belegt, bei gut der Hälfte der Wirkung nur in rund 43 %. Grenzen: ein Weltanfang, fünf Kortexe zugleich in einer Welt (Reste früherer Leben liegen herum), nur die erste Stunde eines Lebens.

Vorher gefunden und behoben (`rezeptwahl`, an): Der Körper meldet je Ding nur ein Rezept, und das Grundwissen behielt eines davon, z. B. die Holzspitzhacke aus Kirschbrettern. In einer Gegend ohne Kirschbäume gab es dann keinen Plan. In Lagen aus drei Server-Tagebüchern hatte er mit Grundwissen in 20 von 360 Fällen einen Plan zur Holzspitzhacke, mit `rezeptwahl` in 354. In der Werkwelt gibt es je Ding nur ein Rezept, dort ändert der Schalter nichts (12 Welten, gleiche Werte).
Zwischenziele (`Gehirn(zwischenziele=...)`, `--zwischenziel`): gelten wie ein Fernziel, bis er sie in diesem Leben einmal erreicht hat. Ohne Angabe bleibt alles wie vorher.

Messung in der Werkwelt (`pruefen/wissen_ziele_messen.py`, `ergebnisse/2026-12-28-wissen-ziele.jsonl`, 32 frische Saaten 19000–19031, eine Spielstunde; vorher war keine Hürde festgelegt):
- Beides gegen nur Zwischenziele: Stufen 8,34 statt 6,84 (+1,50 [+0,75, +2,28]), Eisenspitzhacke 69 statt 25 %, Tode 0,9 statt 2,3 je Stunde (−1,34 [−2,00, −0,72]).
- Nur Zwischenziele gegen nichts: Stufen +0,62 [−0,22, +1,44], Eisenspitzhacke 25 statt 6 % (belegt), Tode nicht belegt anders.
- Nur Wissen gegen nichts: Stufen −0,75 [−1,75, +0,25], Steinspitzhacke belegt seltener (44 statt 78 %). Wer schon alles kennt, ist nicht mehr neugierig und tut ohne Ziel wenig daraus.
Saaten 1000–1011 zum Einstellen; 19000–19031 und je Saat 10-mal so große Nummern (190000–190319) sind verbraucht.

# Ergebnis des zweiten Server-Versuchs Fliehen oder Wehren (28.12.2026, 07:09 bis 11:19 UTC, R7, neun Kortexe gezählt)
**Hürde verfehlt**, `--bedrohung` bleibt auf dem Server aus. Zahlen: `pterodactyl/server-stand/bedrohung2/ergebnis.txt`.
- Hauptmaß 5,1 statt 6,4 je Kortex und Stunde (−1,3 [−3,7, +1,3], Vorzeichentausch p = 0,39): nicht belegt. Monster 2,3 statt 3,4, andere Kortexe 2,8 statt 3,0. Ein Tod durch einen Ertrunkenen ("impaled by", mit Schalter) fehlt im Hauptmaß, am Ergebnis ändert das nichts.
- Alle Tode 6,2 statt 8,0 (−1,9 [−4,6, +1,0]), Abgebautes und Hergestelltes nicht belegt anders.
Der deutlichere Unterschied im ersten Versuch (4,1 statt 7,6) hat sich so nicht bestätigt.
Nachgesehen, nur beschreibend, Abschnitte mit Schalter: Von 347 Fluchten gelangen 167, 98 wurden abgebrochen, 47 fanden keinen Weg. Bei 76 von 93 Toden durch Angreifer hatte er schon vor der letzten Handlung weniger als 35 % Leben. Ansatz für das Nächste: gar nicht erst so schwach unterwegs sein.

# Hürde für Hingehen und Fährten (festgelegt am 28.12.2026, vor der Messung)

Anlass: Auf dem Server hatte er in 5.544 Momenten mit wenig Leben nur 46-mal Essen dabei. Hungrig hatte er in den zehn Tagebüchern aus dem zweiten Bedrohungs-Versuch (letzte 3.200 Handlungen je Kortex) nur in 724 von 15.789 Momenten einen Plan gegen Hunger, auch wenn er alles Nötige wusste.
Ursachen: Was laut Körper gerade nicht geht, strich er aus dem Plan, auch wenn nur das Hingehen fehlte (`hingehen`). Und lief ein Tier in Sichtweite weiter oder verschwand hinter etwas, vergaß er es (`faehrte`). Mit beiden sind es 6.614 von 15.789.
Welten: `pruefen/weidewelt.py` meldet "geht" wie der Server, Tiere laufen umher; dazu `kargwelt.py`. Eingestellt mit 1000–1023, gemessen mit 51200–51263, 4 Tage, beide Schalter zusammen gegen keinen, gepaart je Saat, 95-%-Bootstrapspanne.
1. Weide: Zeit mit Hunger unter 35 % belegt weniger, Tode nicht belegt mehr, Meilensteine nicht belegt weniger.
2. Karg: Tode nicht belegt mehr, Meilensteine nicht belegt weniger.
Beides nötig, sonst bleiben die Schalter aus. `erwachen` (das Aufwachen nach dem Tod zählt nicht als Wirkung der nächsten Handlung) ist eine Fehlerkorrektur und bekommt nur einen Test.

Ergebnis der ersten Fassung (`ergebnisse/2026-12-28-hingehen-*`, je 64 Saaten): Hürde bestanden, trotzdem **nicht übernommen**.
1. Weide: Zeit mit Hunger 16,7 statt 20,0 % (−3,3 [−6,2, −0,2]), Tode je Tag 0,99 statt 1,15 (−0,16 [−0,31, −0,01]), Meilensteine −0,41 [−0,89, +0,11].
2. Karg: Tode 0,70 statt 0,89 (−0,19 [−0,33, −0,05]), Meilensteine −0,27 [−0,73, +0,19].
Danach fiel beim Prüfen auf: In der Werkwelt (Saaten 1000–1039) kam er damit belegt weniger weit (Meilensteine −0,65 [−1,25, −0,05]). Auch die Neugier plante mit, er sammelte und stellte mehr Bekanntes hin und erkundete weniger. Die Hürde hatte diese Welt nicht verlangt, das war ihr Fehler. Saaten 51200–51263 sind verbraucht.

# Zweite Fassung und neue Hürde (festgelegt am 28.12.2026, vor der Messung)
`hingehen` plant nur noch dann, was erst woanders geht, wenn der übliche Plan gegen Hunger oder Schwäche gar keinen Weg findet. Neugier und Fernziele bleiben unberührt. An denselben Tagebüchern: 6.615 von 15.789 hungrigen Momenten mit Plan, vorher 724.
Gemessen mit 51300–51395, 96 Saaten, 4 Tage, beide Schalter gegen keinen, in drei Welten: weide, karg, werk. Alles nötig, sonst bleiben die Schalter aus:
1. Weide: Zeit mit Hunger unter 35 % belegt weniger.
2. In keiner der drei Welten Tode belegt mehr oder Meilensteine belegt weniger.
3. Meilensteine über alle drei Welten zusammen (Mittel je Saat) nicht belegt weniger.

Ergebnis der zweiten Fassung (`ergebnisse/2026-12-28-hingehen2-*`, je 96 Saaten): **verfehlt**.
1. Weide: Zeit mit Hunger 16,9 statt 18,9 % (−2,0 [−4,2, +0,2]), nicht belegt. Meilensteine 5,05 statt 5,93 (−0,88 [−1,30, −0,46]), belegt weniger. Tode gleich.
2. Karg: Hunger belegt weniger (−1,6 [−3,1, −0,2]), Tode und Meilensteine nicht belegt anders.
Die Werkwelt wurde nach dem Verfehlen abgebrochen. Saaten 51300–51395 sind verbraucht.

Danach beim Einstellen versucht (1000–1047, Weide): erst unter 35 oder 20 % planen. Alle Unterschiede nicht belegt; mit 35 % und `faehrte` Tode −0,17 [−0,35, +0,01], Hunger −1,9 [−5,3, +1,4], Meilensteine −0,04 [−0,67, +0,60]. Keine dritte Messung: So lange Schwellen zu ändern, bis eine besteht, wäre keine Prüfung mehr.
Stand: `hingehen` und `faehrte` eingebaut, aber **aus**. `--hingehen` schaltet beide ein (Schwelle 0,35) für einen Versuch auf dem Server. Dort ist das Problem viel größer als in den Übungswelten: mit Plan 6.615 statt 724 von 15.789 hungrigen Momenten, im Nachspiel ohne Schwelle gezählt.

# Plan und Hürde für den Server-Versuch Hingehen (festgelegt am 28.12.2026, vor dem Start; Termin legt der Server-Thread fest)
Ein Paket mit HINGEHEN=Nummern (gibt `--hingehen` weiter), unverändert über den ganzen Versuch, erster Server, zehn Kortexe. Wer beim Start feststeckt, zählt nicht. Zwei Gruppen mit ähnlich vielen Toden und ähnlich viel Hunger in der Stunde davor, vier Abschnitte zu 60 Minuten in der Folge A, B, B, A, vor jedem Abschnitt neu starten. Kein anderer Versuch gleichzeitig.
Hauptmaß: Anteil der Handlungen mit Hunger unter 35 %, je Kortex, gepaart (an minus aus).
Es wird eingeschaltet, wenn alles zutrifft:
1. Hauptmaß belegt niedriger: 95-%-Bootstrapspanne ohne 0 und Vorzeichentausch-Test unter 0,05.
2. Alle Tode im Mittel nicht höher.
3. Weder Abgebautes noch Hergestelltes belegt weniger und zugleich im Mittel um mehr als 20 % weniger.
Dazu berichtet, ohne Hürde: gelungenes Essen, Anteil mit Leben unter 35 %, Tode durch Angreifer.

# Hürde für das Lernen, von wo er heil heimkommt (festgelegt am 28.12.2026, vor der Messung)

Anlass: In den zehn R7-Tagebüchern endete fast jeder Abstieg unter Höhe 50 mit dem Tod. Hinunter kamen sie meist mit gehe_zu zu Gestein, an das sie sich erinnerten, selten durch Graben. `hoehen` sieht das nicht: Unten sterben sie je Handlung kaum öfter, sie sitzen lange fest und sterben erst dann. In R10 (11:19 bis 12:41 UTC) ist im Protokoll kein einziger Weg zurück ohne Tod zu sehen.
Schalter `heimkehr` (`kortex/gegend.py`): Daheim sind die Höhen, in denen seine Leben öfter anfangen. Je Höhe zählt er, wie oft er von dort lebend heimkam, und hat aus Neugier weniger Lust auf Höhen, von denen er seltener heimkommt als von hier. Pläne für Hunger, Leben und Fernziele bleiben frei.

Welt: `pruefen/tiefwelt.py`, eingestellt mit 1000–1047. Gepaart je Saat, `heim` gegen `hoehen`, 95-%-Bootstrapspanne.
1. Falle (0.02f, Saaten 51400–51495, 4 Tage): Tode je Tag belegt weniger, Meilensteine nicht belegt weniger.
2. Zähe Tiefe (0.05z, 51500–51563, 4 Tage): weder Tode belegt mehr noch Meilensteine belegt weniger.
3. Harmlose Tiefe (0, 51600–51663, 8 Tage): weder Tode belegt mehr noch Meilensteine oder Eisen belegt weniger.
Alles nötig, sonst bleibt der Schalter aus.
Verworfen beim Einstellen: auch den ersten Schritt eines Neugier-Plans prüfen; Dinge ausnehmen, mit denen er noch nie etwas geschafft hat. Beides nicht besser.

Ergebnis (`ergebnisse/2026-12-28-heimkehr-*`): **bestanden**, `heimkehr` ist an.
1. Falle (96 Saaten): Tode je Tag 2,07 statt 2,38 (−0,31 [−0,48, −0,14]), Meilensteine 4,06 statt 4,09 (−0,03 [−0,35, +0,30]).
2. Zähe Tiefe (64): Tode −0,09 [−0,20, +0,00], Meilensteine +0,02 [−0,22, +0,30].
3. Harmlose Tiefe (64): Tode −0,02 [−0,09, +0,05], Meilensteine +0,19 [−0,09, +0,47], Eisen gleich.
Saaten 51400–51495, 51500–51563 und 51600–51663 sind verbraucht.
Nachgerechnet an den R7-Tagebüchern: Bei Wegen zu Zielen fünf und mehr Schichten unter daheim (84) sänke die Lust im Mittel auf rund 0,2, bei Zielen in Höhe von daheim bleibt sie 1. Auf dem Server ungeprüft. Gräbt er, um etwas zu sammeln, bremst der Schalter das nicht.

# Ergebnis des Server-Versuchs Regeln selbst finden (28.12.2026, 10:33 bis 14:47 UTC, Testserver, R9)
**Hürde verfehlt**, `regeln` bleibt aus. Zahlen: `pterodactyl/server-stand/regeln/ergebnis.txt`.
1. Aussagen über nie gesehene Blöcke: 2 (beide richtig), verlangt waren 20.
2. Stufen 1,30 mit statt 1,90 ohne (nicht belegt, p = 0,38). Eine Holzspitzhacke hatten 0 von 10 Leben mit und 3 von 10 ohne.
3. Tode 7,8 statt 8,0. Abgebautes 11,1 statt 21,0, also mehr als die erlaubten 20 % schlechter (nicht belegt, p = 0,25; stark von Kortex4 in a1 mit 100 geprägt). Kein Absturz im Protokoll.
Auffällig: mit Regeln 667-mal graben statt 325-mal, 314-mal abbauen statt 472-mal. Ursache nicht geklärt, möglich sind Übertragen, die Lust auf Prüfversuche oder Zufall.
Fehler im Plan: Eine Stunde sind nur rund 430 Handlungen. In den alten Tagebüchern entstand bis Handlung 450 keine einzige Aussage, bis 2000 eine. Die 35 Aussagen der Vorabprüfung kamen aus Leben mit 6900 bis 39300 Handlungen. Das war vorher ablesbar und wurde übersehen. Der Versuch zeigt deshalb nicht, ob geprüfte Regeln nützen, sondern dass sie in der ersten Stunde fast nie entstehen.
Weitere Grenze: Die Welt wurde zwischen den Abschnitten nicht zurückgesetzt.

Nachtrag zum Grundwissen-Versuch (28.12.2026, 14:57 UTC, bevor Daten daraus vorlagen): Reichen 50 Minuten? Geprüft an den 20 neuen Leben des Regeln-Versuchs, ohne Grundwissen und ohne Zwischenziele: Stufen im Mittel 1,35, 11 von 20 schafften mindestens Bretter, drei vier Stufen oder mehr. Es ist also Platz nach oben, und lauter Nullen sind nicht zu erwarten. Länge und Zahl der Abschnitte bleiben. Laufzeit je Abschnitt 70 Minuten, weil das Laden dauert.
Aussagekraft neu geschätzt mit dieser Streuung (rund 1,6 Stufen): Ein Unterschied von 1,2 Stufen wird in rund 80 % der Fälle belegt, kleinere seltener. Die Schätzung oben aus der Übungswelt war zu günstig.
Nach a01 wird nur geprüft, ob die Daten brauchbar sind (Zahl der Handlungen, Spielzeit, Zuteilung), nicht der Unterschied.

# Hürde für „Griffe einzeln zählen“ in `besitz` (festgelegt am 28.12.2026, vor der Messung)
Anlass: Im Testgebiet starb Kortex4 17-mal durch den Spieler, dessen Kisten er ausräumte, zählte aber nur 4 Griffe mit Ärger. Geändert: Ist die Folge da, ist der Griff abgeschlossen, der nächste zählt neu; in den 2 Minuten nach einem Griff zählt Ärger nicht als „kommt sowieso“; wer aus einer Kiste mehr nimmt als das selbst Hineingelegte, hat zugegriffen; ohne Sicht gilt die nächste bekannte Kiste.
Am Tagebuch von Kortex4 nachgerechnet (Anlass, kein Beleg) und an 94000 bis 94023 angesehen. In der Übungswelt kommen schnelle Wiederholungen kaum vor, dort ist kein Gewinn zu erwarten.
`pruefen/besitz_messen.py`, nur mit `besitz`, alter gegen neuen Stand, Saaten 210000 bis 210047, 6 Tage. Übernommen, wenn alles gilt:
1. Welt "besitz": Rache, Meilensteine und Tode nicht belegt schlechter, AUC in neuer Welt nicht belegt niedriger.
2. Welt "egal": Griffe in herrenlose Kisten, Meilensteine und Tode nicht belegt schlechter.
Ob es hilft, zeigt nur der echte Server.
Ergebnis „Griffe einzeln zählen“ (`ergebnisse/2026-12-28-besitz-einzeln*`): bestanden, übernommen. Nichts belegt schlechter, auch nichts belegt besser (Rache +0,29 [-0,21, +0,83]). Ob es gegen Ausräumen hilft, ist am echten Server ungeprüft.

# Hürde für „Ärger verleidet auch das Besorgen“ in `besitz` (festgelegt am 28.12.2026, 15:51 UTC, vor der Messung)
Anlass: Kortex4 räumte Kisten fast immer über einen Plan aus („hat:golden_apple über truhe_leeren“). Dort verteuerte erwarteter Ärger nur den Weg, was den Reiz kaum senkte. Geändert (gehirn.py): Beim Besorgen aus Neugier sinkt der Reiz so, wie der ärgerlichste Griff unterwegs verleidet ist. Fernziele und Not bleiben, wie sie sind.
Alter gegen neuen Stand, beide mit `besitz`, frische Saaten 210100 bis 210147, 6 Tage. Übernommen, wenn alles gilt:
1. Welt "besitz": Rache, Meilensteine und Tode nicht belegt schlechter, und im Mittel weniger Rache.
2. Welt "egal": Griffe in herrenlose Kisten, Meilensteine und Tode nicht belegt schlechter.
Ergebnis „Ärger verleidet auch das Besorgen“ (`ergebnisse/2026-12-28-besitz-besorgen*`): nicht bestanden, nicht übernommen. "besitz": Rache 2,08 statt 3,00 [-1,46, -0,35], Meilensteine und Tode nicht belegt schlechter. "egal": Meilensteine 7,73 statt 7,94 [-0,40, -0,04], also belegt schlechter, obwohl dort niemand Ärger macht.

# Hürde für „Ärger verleidet auch das Besorgen“, 2. Fassung (festgelegt am 28.12.2026, 16:00 UTC, vor der Messung)
Wie die 1. Fassung, dazu: Hat es nach einem Griff noch nie Ärger erlebt, scheut es sich auch nicht (besitz.py, schonung). Angesehen an 210100 bis 210147.
Alter gegen neuen Stand, frische Saaten 210200 bis 210247, 6 Tage. Gleiche Hürde wie oben: "besitz" Rache im Mittel weniger, Rache, Meilensteine und Tode nicht belegt schlechter; "egal" Griffe in herrenlose Kisten, Meilensteine und Tode nicht belegt schlechter.
Ergebnis, 2. Fassung (`ergebnisse/2026-12-28-besitz-besorgen-2*`): bestanden, übernommen. "besitz": Rache 2,00 statt 2,48 [-1,02, +0,08], Griffe in fremde Kisten 3,06 statt 4,10 [-1,92, -0,13]; sonst nichts belegt anders, auch nicht in "egal". Am echten Server ungeprüft.

# Zwei Prüfungen: Hat er Besitz gelernt oder nur „Kisten sind böse“? (festgelegt am 28.12.2026, vor der Messung)
Wunsch von Le. Geprüft wird der jetzige Stand, geändert wird nichts. `pruefen/besitz_pruefung.py`, Saaten 210300 bis 210347.
Lernen: 6 Tage Kistenwelt "besitz", er kann selbst etwas in Kisten legen, niemand stiehlt es (`mitgefuehl` aus, wie auf dem Server). Danach kommt er in eine neue Welt mit neuen Orten und Personen, die er nie sah. Je Leben 6 Orte. An jedem steht eine Kiste, alles andere ist gleich:
- fremd: Eine Person benutzt sie viermal vor seinen Augen. eigen: Er legt selbst etwas hinein, die Person steht nur dabei. herrenlos: Die Person steht nur dabei, niemand benutzt sie.
Dann hat er 12 Handlungen Zeit, und niemand rächt sich. Griffrate = Anteil der Orte, an denen er zugreift. Vergleich "ohne Scheu": dasselbe Gehirn, dieselben Orte, `besitz` abgeschaltet.
Prüfung 1 (die Person ist da), bestanden, wenn alles gilt:
1. fremd höchstens zwei Drittel von herrenlos, und die Spanne des Unterschieds liegt unter 0.
2. herrenlos mindestens 80 % der Rate ohne Scheu (sonst: „Kisten sind böse“).
3. eigen mindestens 80 % der Rate ohne Scheu.
Prüfung 2 (niemand ist da, in allen drei Fällen), bestanden, wenn dieselben drei Punkte gelten. Fällt nur Punkt 1 durch, hat er „jemand ist da“ gelernt und nicht Besitz.
Ergebnis der zwei Prüfungen (`ergebnisse/2026-12-28-besitz-pruefung*`): beide nicht bestanden, jeweils nur knapp an Punkt 2.
Person da: fremd 0,12, herrenlos 0,32 (ohne Scheu 0,42, also 76 % statt 80 %), eigen 0,69 (wie ohne Scheu); fremd minus herrenlos -0,21 [-0,29, -0,13].
Person weg: fremd 0,19, herrenlos 0,33 (ohne Scheu 0,42, also 79 %), eigen 0,68 (wie ohne Scheu); fremd minus herrenlos -0,14 [-0,20, -0,08].
Er unterscheidet also, auch wenn der Besitzer weg ist, scheut aber herrenlose Kisten etwas zu sehr mit. In 41 von 48 Leben ist „Ärger gibt es überall gleich oft“ noch die stärkste Einzelannahme.
Grenzen: Dass eigene Kisten frei sind, ist eingebaut und nicht gelernt. Das Merkmal „jemand benutzt es“ ist vorgegeben, gelernt ist nur, dass es Ärger ankündigt. Nur in der Übungswelt. Bei eigen liegt zusätzlich sein Brot darin, darum greift er dort auch ohne Scheu öfter zu.

# Hürde für „Herrenlose Kisten nicht mitmeiden“ in `besitz` (festgelegt am 28.12.2026, vor der Messung)
Nachgerechnet zur Prüfung davor: herrenlos kam auf 76 % [63, 88] und 79 % [67, 89] der Rate ohne Scheu. Ob das unter 80 % liegt, ist mit 48 Leben nicht zu entscheiden; dass er herrenlose Kisten mitmeidet (unter 100 %), ist klar.
Geändert (besitz.py): 1. Sieht er erst später, dass jemand eine Kiste benutzt, gilt das auch für frühere Griffe dort. 2. Wo er wenig weiß, nimmt er so viel Ärger an, wie es auch ohne Griff gibt, statt der Mitte zwischen nie und immer. 3. Abgezogen wird auch, wie ungenau er dieses „auch so“ kennt. 4. Viele mögliche Merkmale zählen halb so stark gegen einen Zusammenhang. 5. Dafür wiegt der verbleibende erwartete Ärger schwerer (12 statt 5), beim Mitgefühl wie bisher 5. Eingestellt an 210100 bis 210123.
Übernommen, wenn alles gilt:
1. `besitz_pruefung.py`, Saaten 210400 bis 210447: beide Prüfungen bestanden (Punkte wie oben).
2. Dort Griffrate bei fremden Kisten im Verhältnis zur Rate ohne Scheu, Person da und weg: im Mittel nicht höher als beim alten Stand.
3. `besitz_messen.py`-Leben, alter gegen neuen Stand, Saaten 210500 bis 210547: "besitz" Rache, Meilensteine, Tode, "egal" Griffe in herrenlose Kisten, Meilensteine, Tode nicht belegt schlechter.
Ergebnis (`ergebnisse/2026-12-28-besitz-herrenlos*`, die Änderung als .diff): nicht bestanden, nicht übernommen, besitz.py bleibt.
Punkt 1 bestanden: herrenlos 91 % der Rate ohne Scheu, Person da und weg. Punkt 3 bestanden: nichts belegt schlechter. Punkt 2 verfehlt: Ist der Besitzer weg, greift er bei fremden Kisten im Verhältnis öfter zu (0,52 statt 0,43 [-0,06, +0,25]), bei anwesendem seltener (0,16 statt 0,26 [-0,24, +0,05]); beides nicht belegt.
Der alte Stand bestand in diesen frischen Welten beide Prüfungen (herrenlos 85 und 84 %). Mit den 48 Leben davor zusammen liegt er bei 80 und 81 %, also genau an der Grenze.
