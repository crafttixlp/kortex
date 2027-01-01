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

`ueben`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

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

`scheu`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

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

`scheu`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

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

`auftauchen`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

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

`hingehen`, `faehrte`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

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

`hingehen`, `faehrte`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

Danach beim Einstellen versucht (1000–1047, Weide): erst unter 35 oder 20 % planen. Alle Unterschiede nicht belegt; mit 35 % und `faehrte` Tode −0,17 [−0,35, +0,01], Hunger −1,9 [−5,3, +1,4], Meilensteine −0,04 [−0,67, +0,60]. Keine dritte Messung: So lange Schwellen zu ändern, bis eine besteht, wäre keine Prüfung mehr.
Stand: `hingehen` und `faehrte` eingebaut, aber **aus**. `--hingehen` schaltet beide ein (Schwelle 0,35) für einen Versuch auf dem Server. Dort ist das Problem viel größer als in den Übungswelten: mit Plan 6.615 statt 724 von 15.789 hungrigen Momenten, im Nachspiel ohne Schwelle gezählt.

`hingehen`, `faehrte`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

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

# Hürden für zwei neue Bedürfnisse: `enge` und `muede` (festgelegt am 28.12.2026, vor der Messung)
Wunsch von Le: Das Bedürfnis darf angeboren sein, wie er es stillt, lernt er selbst. Leitfaden ist die Bedürfnispyramide, ohne starre Stufen: Es zählt, was gerade am dringendsten ist.
`enge` (kortex/enge.py): Kam er 30 Handlungen lang nirgends hin, wo er nicht eben schon war (16 Blöcke Abstand zu allen Flecken der letzten 300 Handlungen), und bekam nichts Neues, wächst der Drang, bis er nach 90 voll ist. Vorgegeben ist nur das Gefühl und dass Fortkommen es löst. Gelernt wird je Fähigkeit, wie weit sie zuletzt in eine Richtung führte; Hin und Her hebt sich auf. Der Drang verdrängt die Neugier stufenlos und steht hinter Hunger oder Schwäche zurück, solange die dringender sind und er dagegen einen Plan hat.
`muede`: Der Körper meldet "wach" (0 bis 1, nach anderthalb Tagen ohne Schlaf 0). Dass Schlafen hilft und nur nachts geht, lernt er wie bei Hunger und Essen. Ohne die Meldung ändert der Schalter nichts.
Eingestellt an 1000 bis 1015. Gemessen mit `pruefen/beduerfnis_messen.py`, frische Saaten 51800 bis 51847, 4 Tage, gepaart je Saat, 95-%-Bootstrapspanne. fest = Anteil der Handlungen, nach denen er seit 100 Handlungen im Umkreis von 12 Blöcken blieb.
Jedes Bedürfnis einzeln gegen den jetzigen Stand, übernommen nur, wenn alles gilt:
`enge`, Welt "tief" (Falle) und "werk": 1. fest in beiden belegt weniger. 2. Meilensteine, Stufen und Tode in keiner belegt schlechter.
`muede`, Welt "karg" und "werk": 1. In beiden belegt mehr verschlafene Nächte. 2. Tode im Mittel in beiden nicht höher, in mindestens einer belegt weniger. 3. Meilensteine und Stufen in keiner belegt schlechter.
Beides zusammen wird mitgemessen: Ist dabei Meilensteine, Stufen oder Tode belegt schlechter als jetzt, kommt höchstens eins in den Standard.
Auch bestanden gilt es nur für die Übungswelt. Auf die Server kommt es erst nach dem Hunger-Versuch und mit eigenem Plan.
Ein erster Lauf auf 51700 bis 51747 wurde nach etwa zwei Minuten abgebrochen und nicht angesehen: Ein Test zeigte, dass Pendeln über mehr als 16 Blöcke als Fortkommen zählte. Das ist behoben, die Hürde blieb gleich. Diese Saaten gelten als verbraucht.
Ergebnis `enge` (`ergebnisse/2026-12-28-beduerfnisse-*`): **bestanden**. fest in "tief" 0,3 statt 2,6 % [-3,29, -1,44], in "werk" 2,4 statt 8,4 % [-8,35, -3,99]. Meilensteine, Stufen und Tode in keiner Welt belegt anders. Er sitzt also seltener fest, dass er dadurch weiter kommt oder länger lebt, ist nicht belegt.
Ergebnis `muede`: **verfehlt**, bleibt aus. Verschlafene Nächte 72 statt 49 % (karg) und 75 statt 47 % (werk), Tode je Tag 0,65 statt 0,81 [-0,28, -0,05] und 0,60 statt 0,77 [-0,31, -0,04], alles belegt. Aber in "werk" kommt er belegt weniger weit: Meilensteine 3,42 statt 4,04 [-1,08, -0,21]. Naheliegend, nicht geprüft: Verschlafene Zeit fehlt zum Handeln (992 statt 1130 Handlungen in vier Tagen).
Beides zusammen: Tode in "karg" und "werk" belegt weniger, aber in "karg" belegt weniger Meilensteine (-0,60 [-1,17, -0,02]).
Grenze: Was "fest" misst, ist dem Gefühl ähnlich. In echten Tagebüchern schlug das Gefühl an, wo er wirklich festsaß (Kortex4 bei Höhe -41 und 2200-mal gehe_zu ohne sich zu bewegen). Ob es ihn in Minecraft herausbringt, ist ungeprüft. In zwei kurzen Tagebüchern (350 und 396 Handlungen) schlug es nie an.

`enge`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

# Hürden für zwei Punkte aus dem Gutachten: `langeweile` und `schmerz` (festgelegt am 28.12.2026, vor der Messung)
`langeweile` (Punkt 6): War alles Harmlose wegen Vergeblichkeit gesperrt, wählte er etwas, das er selbst für tödlich hielt. Nachgestellt in einer Mini-Welt (`pruefen/test_beduerfnisse.py`): rund 40 Tode in 300 Schritten. Jetzt kommt Tödliches nach allem Langweiligen, und vorher wird das Gesperrte wieder zugelassen.
`schmerz` (Punkt 7): Schaden, der nicht tötet, zählt beim Planen und bei der Neugier als verlorene Zeit: mittlerer Schaden geteilt durch das jetzige Leben, mal 200 Sekunden. Vorher zählte er gar nicht. Wie weh etwas tut, lernt er; dass Schmerz etwas kostet, ist vorgegeben. Eingestellt an 1000 bis 1011 mit 60, 200 und 500.
`pruefen/beduerfnis_messen.py`, frische Saaten 51900 bis 51947, Welten "karg" und "werk", 4 Tage, jedes einzeln gegen den Stand ohne `enge`, 95-%-Bootstrapspanne. Übernommen, wenn alles gilt:
`langeweile`: 1. In der Mini-Welt kein Tod in den ersten 300 Schritten, 6 Saaten. 2. Meilensteine, Stufen und Tode in keiner Welt belegt schlechter.
`schmerz`: 1. Tode im Mittel in beiden nicht höher, in mindestens einer belegt weniger. 2. Meilensteine und Stufen in keiner belegt schlechter (zu viel Angst bremste ihn früher).
Alles Bestandene zusammen mit `enge` wird mitgemessen: Ist dabei Meilensteine, Stufen oder Tode belegt schlechter als jetzt, wird nur einzeln übernommen, was die größte Wirkung hat.
Ergebnis `langeweile` (`ergebnisse/2026-12-28-gutachten-*`): **bestanden**. Mini-Welt 0 Tode statt rund 40 in 300 Schritten, in "karg" und "werk" alle Leben genau gleich, der Fall kommt dort nie vor.
Ergebnis `schmerz`: **bestanden**. Tode je Tag in "karg" 0,66 statt 0,80 [-0,26, -0,04], in "werk" 0,62 statt 0,75 [-0,25, +0,00]. Meilensteine -0,25 [-0,83, +0,33] und -0,17 [-0,79, +0,46], Stufen ebenso nicht belegt anders, im Mittel aber etwas niedriger.
Zusammen mit `enge`: in "karg" belegt weniger Meilensteine (-0,98 [-1,54, -0,44]) und Stufen, in "werk" nichts belegt schlechter. Nach der Regel oben kommt nicht alles zusammen in den Standard. Auffällig: Auch `enge+muede` war in "karg" schlechter, und `enge` allein wurde dort nie gemessen.

# Nachprüfung `enge` in "karg" (festgelegt am 28.12.2026, vor der Messung)
Frische Saaten 52000 bis 52047, 4 Tage, `enge` allein gegen jetzt. Sind Meilensteine, Stufen oder Tode belegt schlechter, bleibt `enge` trotz bestandener Hürde aus. Sind sie es nicht, bleibt es wegen des Ergebnisses zusammen mit `schmerz` trotzdem aus, wenn die Meilensteine im Mittel um mehr als 0,3 fallen.
Ergebnis (`ergebnisse/2026-12-28-enge-karg*`): Meilensteine 5,44 statt 5,81 (-0,38 [-1,02, +0,25]), Stufen -0,31 [-0,71, +0,08], Tode gleich, fest 0,4 statt 1,8 % [-2,24, -0,68]. Nichts belegt schlechter, aber über der Grenze von 0,3: `enge` bleibt **aus**. Naheliegend, nicht geprüft: In "karg" ist langes Bleiben an einem Ort oft nützliche Arbeit, die das Gefühl abbricht.
Standard im Kern sind damit `langeweile` und `schmerz`. In `steuerung.py` sind beide aus, bis die laufenden Server-Versuche fertig sind (`--langeweile`, `--schmerz`). Saaten 51700 bis 51747 (nicht angesehen), 51800 bis 51847, 51900 bis 51947 und 52000 bis 52047 verbraucht, frisch ab 52100.

`enge`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

# Plan und Hürde für den Server-Versuch „Ich stecke fest“ (festgelegt am 28.12.2026, vor dem Start; Termin legt der Server-Thread fest, nach Hunger- und Grundwissen-Versuch)
Testserver, fünf Kortexe, ein Paket mit ENGE=Nummern (gibt `--enge` weiter), über den ganzen Versuch unverändert. Alles andere wie im Alltag und bei allen gleich, SCHMERZ und LANGEWEILE aus. Kein anderer Versuch gleichzeitig.
Ausgangspunkt: Neue Leben stecken in der ersten Stunde kaum fest. Darum beginnt jeder Abschnitt mit denselben gesicherten alten Leben des Testservers (Tagebücher und Spielerdaten, vorher sichern, nie löschen). Vorher mit `kortex/enge.py` nachrechnen: In mindestens drei der fünf Tagebücher muss der Drang in den letzten 2000 Handlungen bei mindestens 20 % über 0,37 liegen. Sonst andere Leben nehmen und das hier vermerken, bevor es losgeht.
Acht Abschnitte zu 60 Minuten: ENGE=1,3,5 in 1, 4, 6, 7 und ENGE=2,4 in 2, 3, 5, 8. Verglichen wird jeder Kortex je Abschnittspaar (1/2, 3/4, 5/6, 7/8) an gegen aus: 20 Unterschiede.
Hauptmaß fest: Anteil der Handlungen, nach denen er seit 100 Handlungen im Umkreis von 12 Blöcken blieb.
Es wird eingeschaltet, wenn alles zutrifft:
1. fest belegt weniger: 95-%-Bootstrapspanne über die 20 Unterschiede ohne 0 und Vorzeichentausch-Test unter 0,05. Zusätzlich im Mittel weniger bei mindestens vier der fünf Kortexe, weil 20 Unterschiede von nur fünf Leben stammen.
2. Alle Tode im Mittel nicht höher.
3. Weder Abgebautes noch Hergestelltes belegt weniger und zugleich im Mittel um mehr als 20 % weniger.
Dazu berichtet, ohne Hürde: verschiedene Orte (Felder von 16 Blöcken), wie oft `warum` mit "enge" beginnt und womit er dann wegkam. Weil "fest" dem Gefühl ähnelt, zählen die Orte beim Deuten mit.
Vorher ansehen (kein Beleg): Kortex4 bei Höhe -41 und Kortex2 auf dem ersten Server, fest bei -217/62/-129 seit etwa 12:15 UTC, sobald sein Tagebuch vorliegt.
Grenze: Die Welt wird zwischen den Abschnitten nicht zurückgesetzt.

# Festlegung vor dem Start des Server-Versuchs Hingehen (28.12.2026, vor 20:00 UTC)
Fassung R14, Folge A, B, B, A zu je 60 Minuten, Hürde wie oben im Plan. A = 1, 3, 4, 9, 10. B = 2, 5, 6, 7, 8.
Nicht gezählt: Kortex10 (steckt fest) und Kortex2 (bekam vor dem Start vom Nutzer 64 Ofenkartoffeln). Es zählen also acht.
Bekommt einer der acht während des Versuchs von einem Spieler Essen, zählt er ebenfalls nicht; das Ergebnis mit ihm steht dann daneben.
heimkehr ist bei allen an und kommt aus demselben Paket, ist also nicht Teil des Vergleichs.

# Hürde für das Bedürfnis Sicherheit: `sicher` (festgelegt am 28.12.2026, vor der Messung)
Angeboren ist nur das Gefühl (kortex/sicherheit.py). Woran er Gefahr merkt, lernt er: Zu jedem Zeichen (Nacht, ein Wesen oder Block in der Nähe, Höhe, Dimension) zählt er, wie viel Leben er dabei je Zeit verlor, verglichen mit sonst. Was dagegen hilft, lernt er wie bei Hunger und Essen. Bringt ein Versuch nichts, gewöhnt er sich daran und hört vorerst weniger auf die Angst.
Eingestellt an 1000 bis 1015: Die erste Fassung (6000 Ticks voraus, ohne Gewöhnung) war zu ängstlich, 11 bis 23 % der Handlungen aus Angst und weniger Meilensteine. Jetzt 2400 Ticks mit Gewöhnung, 1 bis 3 %.
`pruefen/beduerfnis_messen.py`, frische Saaten 52100 bis 52163, 4 Tage, gepaart, 95-%-Bootstrapspanne, `schmerz200` (heutiger Standard) gegen `schmerz200+sicher2400`. Welten "karg", "tiefg" (gefährliche Tiefe), "jagd" (Verfolger), "werk".
Übernommen, wenn alles gilt:
1. Tode je Tag über alle vier Welten gemittelt (je Saat) belegt weniger, und in keiner Welt belegt mehr.
2. Meilensteine und Stufen in keiner Welt belegt schlechter.
3. Meilensteine in keiner Welt im Mittel um mehr als 0,3 niedriger (Lehre aus `enge`).
Ergebnis `sicher` (`ergebnisse/2026-12-28-sicher-*`): **verfehlt**, bleibt aus.
Tode je Tag über alle vier Welten -0,05 [-0,13, +0,03], in keiner Welt belegt anders. Meilensteine und Stufen nirgends belegt schlechter, in "jagd" aber im Mittel -0,42 (Grenze 0,3). Der Vorteil beim Einstellen (12 Welten) war also Zufall oder Auswahl. Einziger belegter Unterschied: in "karg" ist er seltener schwach (6,7 statt 9,3 % [-4,68, -0,75]).
Was gelingt: Er lernt plausibel, wovor er Angst haben sollte (Nacht, Verfolger, gefährliche Höhen), hält aber auch Harmloses für gefährlich, das oft daneben stand (Weizen, Dorfbewohner). Vermutung, nicht geprüft: In den Übungswelten kann er gegen Gefahr kaum etwas tun, es gibt keinen Unterschlupf. Nicht weiter an Schwellen drehen, erst eine Welt mit Unterschlupf bauen. Saaten 52100 bis 52163 verbraucht, frisch ab 52200.

# Hürde für Sicherheit mit Unterschlupf: `sicher`, 2. Fassung (festgelegt am 28.12.2026, vor der Messung)
Neu gegenüber der ersten Fassung: 1. Alle Zeichen zusammen erklären den Schaden, jedes bekommt nur, was die anderen nicht schon erklären. So bleibt Harmloses harmlos, das bloß daneben stand, und etwas kann auch schützen. 2. Ging es ihm nach etwas besser, bleibt er dort, bis die Angst abklingt; welche Fähigkeit hinausführt, lernt er. 3. Was ihn am zuverlässigsten sicherer machte, erwägt er auch, wenn ein Angreifer da ist.
Neue Welten (`pruefen/hortwelt.py`): Aus vier Blöcken Baustoff kann er sich verschanzen, drinnen trifft ihn nichts. Gesagt wird ihm nur, wann es geht, nicht, dass es schützt. Dass Schutz sich lohnen kann, zeigt eine feste Regel (bei Nacht oder Verfolger hinein): Tode in "hortjagd" 0,78 statt 2,08.
Eingestellt an 1000 bis 1023 (in "hortjagd" zuletzt Tode 1,59 statt 2,03 in vier Tagen; in "hortkarg" vor der letzten Änderung 0,81 statt 0,66, also schlechter). Beim ersten Mal verschwand der Vorteil in frischen Welten, darum jetzt viel mehr Leben.
Läuft auf Les PC: Saaten 52200 bis 52391 (192), `schmerz200` gegen `schmerz200+sicher2400`, gepaart, 95-%-Bootstrapspanne. "hortjagd", "hortkarg", "hortwerk" je 8 Tage, "jagd" und "tiefg" (ohne Unterschlupf, Gegenprobe) je 4 Tage.
Übernommen, wenn alles gilt:
1. Tode je Tag über die drei Welten mit Unterschlupf gemittelt (je Saat) belegt weniger, in "hortjagd" allein ebenfalls.
2. In keiner der fünf Welten belegt mehr Tode.
3. Meilensteine und Stufen in keiner Welt im Mittel um mehr als 0,3 niedriger.
Ergebnis `sicher`, 2. Fassung (`ergebnisse/2026-12-28-sicher2-*`, 192 Leben je Fassung und Welt, Les PC): **verfehlt an Punkt 2**, bleibt aus.
1. Erfüllt: Tode je Tag über die drei Welten mit Unterschlupf -0,13 [-0,18, -0,09], "hortjagd" allein 1,29 statt 1,60 [-0,41, -0,21].
2. Verfehlt: In "jagd" (Verfolger, kein Unterschlupf möglich) belegt mehr Tode, 2,11 statt 1,95 [+0,03, +0,28]. In den anderen vier Welten nicht mehr.
3. Erfüllt: Meilensteine und Stufen in keiner Welt im Mittel niedriger, über die drei Welten mit Unterschlupf Meilensteine +0,29 [+0,13, +0,44], belegt mehr.
Nebenbei in "hortjagd" öfter festgesessen (1,43 statt 0,76 % [+0,37, +1,01]), in "hortwerk" seltener (5,28 statt 7,64 %).
Selbst gelernt: dass Verschanzen schützt und wann. Vorgegeben: das Gefühl und dass es die Fähigkeit gibt. Warum es ohne Unterschlupf schadet, ist nicht untersucht. Eine neue Fassung braucht eine neue Hürde und frische Saaten. 52200 bis 52391 verbraucht, frisch ab 52400.

# Nachspiel „Ich stecke fest“ an Kortex2 (28.12.2026, kein Beleg, nur angesehen)
Tagebuch `server-stand/hingehen/h1/Kortex2.db`, Handlungen 15800 bis 34100: nie weiter als 1,4 Blöcke von -217/62/-129 weg. 12740-mal `gehe_zu`, nur 439-mal `hinaus`.
Das Gefühl schlug dort durchgehend an (18542 Handlungen am Stück). Mit `enge` wählte er in 148 von 150 geprüften Lagen `hinaus`, ohne in 12 von 150.
Befreit hätte ihn das wohl nicht: `hinaus` misslang alle 439 Male, 349-mal mit "server_lehnt_ab". Der Körper kam dort nicht hinaus. Erst wenn das behoben ist, kann `enge` an solchen Stellen helfen.

`enge`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

# Hürde für Sicherheit, 3. Fassung (festgelegt am 28.12.2026, vor der Messung)
Warum die 2. Fassung in "jagd" schadete (nachgemessen an 52200 bis 52295): Als Zuflucht vor einem Verfolger erwog er, was ihn sonst am sichersten machte. Ohne Unterschlupf war das `erkunden`: 786-mal lief er vor Verfolgern bloß umher statt zu fliehen, 568 statt 469 Tode durch Verfolger. Nur diese Zuflucht abgeschaltet, war der Schaden weg (Tode +0,01 statt +0,21).
Neu: Als Zuflucht gilt nur, wonach Angreifer nach seiner Erfahrung meistens weg waren (`haelt_fern`, mindestens 60 %, Unversuchtes bekommt einen Versuch, der eigene Tod zählt nicht). Sonst unverändert.
An den schon verbrauchten Saaten (kein Beleg): "jagd" Tode +0,03 [-0,15, +0,22] statt +0,21, "hortjagd" -0,29 statt -0,25, "hortkarg" +0,07 wie zuvor.
Frische Saaten 52400 bis 52591 (192), sonst alles wie bei der 2. Fassung: `schmerz200` gegen `schmerz200+sicher2400`, dieselben fünf Welten und Tage, dieselbe Hürde:
1. Tode je Tag über die drei Welten mit Unterschlupf gemittelt (je Saat) belegt weniger, in "hortjagd" allein ebenfalls.
2. In keiner der fünf Welten belegt mehr Tode.
3. Meilensteine und Stufen in keiner Welt im Mittel um mehr als 0,3 niedriger.
Wird sie verfehlt, ruht Sicherheit, bis es neue Erkenntnisse vom Server gibt (Koordinator).

# Server-Versuch „Ich stecke fest“: angepasst auf drei Server (28.12.2026, vor dem Start; ersetzt Aufbau und Hürde des ersten Plans oben)
Server 2, 3 und 4 gleichzeitig, je fünf Kortexe, ein Paket (mit dem Fix, dass der Körper hinauskommt) und ENGE=Nummern, für alle gleich und unverändert. SCHMERZ und LANGEWEILE aus, kein anderer Versuch auf diesen Servern.
Vier Abschnitte zu 40 Minuten. Auf jedem Server zwei Gruppen: 1, 3, 5 und 2, 4 (Platz auf dem Server). `enge` an:
| Abschnitt | Server 2 | Server 3 | Server 4 |
| 1 und 4 | 1, 3, 5 | 2, 4 | 1, 3, 5 |
| 2 und 3 | 2, 4 | 1, 3, 5 | 2, 4 |
So hat jeder Kortex zwei Abschnitte mit und zwei ohne, und das auf seinem Server.
Start: Jeder Abschnitt beginnt mit denselben gesicherten alten Leben (Tagebuch, Spielerdaten und, wenn möglich, Welt). Vorher sichern, nie löschen. Möglichst 15 verschiedene Leben, mindestens 10. In mindestens drei Fünfteln der Leben muss der Drang (`kortex/enge.py`) in den letzten 2000 Handlungen bei mindestens 20 % über 0,37 liegen, sonst vorher andere nehmen und hier vermerken.
Ausgewertet wird je Leben ein Unterschied: Mittel der Abschnitte mit minus Mittel der Abschnitte ohne. Kopien desselben Lebens werden zu einem Wert gemittelt. Ein Abschnitt, in dem einem Kortex ein Spieler half oder er unter 30 Minuten lief, zählt für ihn nicht; fehlt ihm dann eine Bedingung ganz, fällt er heraus.
Hauptmaß fest: Anteil der Handlungen, nach denen er seit 100 Handlungen im Umkreis von 12 Blöcken blieb.
Es wird eingeschaltet, wenn alles zutrifft:
1. fest belegt weniger: 95-%-Bootstrapspanne über die Leben ohne 0 und Vorzeichentausch-Test unter 0,05. Zusätzlich im Mittel weniger auf mindestens zwei der drei Server.
2. Alle Tode je Stunde im Mittel nicht höher.
3. Weder Abgebautes noch Hergestelltes belegt weniger und zugleich im Mittel um mehr als 20 % weniger.
Berichtet ohne Hürde: verschiedene Orte (Felder von 16 Blöcken), wie oft `warum` mit "enge" beginnt, womit er wegkam, und wie oft `hinaus` gelang. Erst nach dem vierten Abschnitt auswerten.
Ergänzt am 28.12.2026, 22:50 UTC, vor dem Start: Server 2 beginnt mit seinen fünf alten Leben. Server 3 und 4 beginnen mit Kopien der zehn Leben aus Gruppe 1 samt Welt, je fünf verschiedene (Server 3: Kortex 1 bis 5, Server 4: 6 bis 10). Das sind 15 verschiedene Leben. Zwischen den Abschnitten wird auf diesen Stand zurückgesetzt, die Umbauzeit zählt nicht.
Sind Server 3 und 4 um 09:00 UTC nicht bereit, läuft auf Server 2 allein der erste Plan (acht Abschnitte zu 60 Minuten, Hürde von dort). Eine Mischung aus beiden gibt es nicht.
Geändert am 28.12.2026, 22:50 UTC, vor dem Start, nach dem Vorrechnen am vorläufigen Stand: Nur 6 von 13 Leben liegen bei mindestens 20 % (Server 2: Kortex2 47 %, Kortex3 14, Kortex4 2, Kortex5 9; Gruppe 1: Kortex 34, Kortex2 51, Kortex3 32, Kortex4 16, Kortex5 7, Kortex6 50, Kortex8 8, Kortex9 11, Kortex10 100). Drei Fünftel waren also zu viel verlangt. Neue Bedingung: mindestens 6 der 15 Leben bei mindestens 20 %. Es laufen und zählen alle 15, niemand wird danach ausgesucht. Folge: Bei vielen kann `enge` wenig ändern, ein kleiner Nutzen bliebe leicht unbelegt. Ein verfehlter Punkt 1 hieße darum "nicht belegt", nicht "hilft nicht". Die Hürde selbst bleibt gleich.
Geändert am 28.12.2026, 23:05 UTC, vor dem Start: Server 3 und 4 laufen in der Nacht (etwa 01:30 bis 04:30 UTC), Server 2 seine vier Abschnitte später am 29.12. (etwa ab 07:00 UTC). Zulässig, weil jedes Leben nur mit sich selbst verglichen wird und jeder Server in sich ausgeglichen ist. Paket und Regeln bleiben auf allen dreien gleich. Ausgewertet wird erst, wenn alle drei fertig sind, vorher sieht niemand die Zahlen an. Server 3 und 4 werden nicht für sich entschieden. Der Ausweichplan (Server 2 allein) entfällt, sobald 3 und 4 gestartet sind.
Freigabe: Nachrechnen mit `pruefen/drang.py` an den endgültigen Tagebüchern, für Server 2 zählen Kortex99.db (Platz 1) und besitz2/tagebuecher/Kortex2 bis 5.db.

# Ergebnis Sicherheit, 3. Fassung (`ergebnisse/2026-12-28-sicher3-*`, Saaten 52400 bis 52591, 192 Leben je Fassung und Welt, Les PC): **bestanden**
1. Erfüllt: Tode je Tag über die drei Welten mit Unterschlupf -0,16 [-0,21, -0,12], "hortjagd" allein 1,22 statt 1,62 [-0,49, -0,29].
2. Erfüllt: In keiner Welt belegt mehr Tode, "jagd" +0,00 [-0,12, +0,13], "tiefg" -0,00 [-0,13, +0,13].
3. Erfüllt: Größter Rückgang im Mittel sind die Stufen in "hortwerk", -0,08. Meilensteine über die drei Welten mit Unterschlupf +0,32 [+0,15, +0,47], belegt mehr.
Nebenwirkung: öfter fest in "hortjagd" (1,34 statt 0,76 %) und "hortkarg" (1,12 statt 0,88 %), seltener in "hortwerk" (5,49 statt 9,11 %), alles belegt.
Der Nutzen kommt vom Unterschlupf, ohne ihn ist kein Unterschied belegt. Der Minecraft-Körper kennt `verschanzen` noch nicht.
Stand: Code übernommen, Schalter noch aus. Als Standard eingeschaltet fallen drei Tests mit festen Leben durch (test_selbst, test_kern, test_worte), weil diese Leben dann anders verlaufen. Wörterlernen über 24 Leben nachgemessen: +0,00 [-0,07, +0,07], also kein Schaden. Frische Saaten ab 52600.
Nachgerechnet am 29.12.2026, 01:12 UTC, vor dem Start (`pruefen/drang.py`, Anteil über 0,37 in den letzten 2000 Handlungen, endgültige Tagebücher): Server 2: Kortex 27,6; Kortex2 46,7; Kortex3 14,2; Kortex4 2,4; Kortex5 9,2. Gruppe 1: Kortex 0,9; Kortex2 7,3; Kortex3 16,8; Kortex4 0,0; Kortex5 28,3; Kortex6 0,8; Kortex7 3,5; Kortex8 47,2; Kortex9 100,0; Kortex10 85,3. Ab 20 %: 6 von 15, Bedingung knapp erfüllt, Server 3 und 4 dürfen starten.

# Ergebnis des Server-Versuchs Hingehen (28.12.2026, 20:00 bis 29.12., 01:09 UTC, R14, viermal 60 Minuten, acht Kortexe)
**Verfehlt**, `hingehen` und `faehrte` bleiben aus.
1. Handlungen mit Hunger unter 35 %: an 40,2, aus 45,1 % (−4,9 [−18,3, +9,5], p = 0,53). Nicht belegt.
2. Tode je Stunde 7,6 statt 8,4 (nicht belegt). 3. Abgebautes und Hergestelltes nicht belegt weniger.
Hungrig hatte er mit Schalter in 57, ohne in 45 % der Momente einen Plan gegen Hunger (nicht belegt). Der Vorteil aus dem Nachspiel (5 gegen 42 %, R7-Tagebücher) zeigt sich so nicht.
Abweichung vom Plan: Für die ersten Statistiken fehlte der Anfangsstand, darum stammen Tode, Abgebautes und Hergestelltes aus dem Protokoll (gelungene Handlungen statt Stückzahl). Der dritte Abschnitt wurde nach einem Neustart des Rechners wiederholt.
Auffällig: Viele Pläne gegen Hunger haben unsinnige Zwischenschritte, etwa Holzstufen herstellen, um einen Zombie anzugreifen.

`hingehen`, `faehrte`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

heimkehr, nur Vorher-nachher und ohne Hürde (sieben Kortexe, R7-Ende bis R10-Ende gegen danach): Wege unter Höhe 50 je 1000 Handlungen oben 6,5 statt 11,4. Andere Änderungen der Fassungen R12 bis R14 stecken mit darin. Lebend kam er weiter fast nie zurück (3 von 120, vorher 1 von 56).

# Ergebnis des Server-Versuchs Grundwissen (28.12.2026, 14:49 bis 29.12., 06:08 UTC, R11, zwölf Abschnitte, 30 Leben mit und 30 ohne)
**Verfehlt**, Grundwissen kommt nicht auf den Server. Weder Nutzen noch Schaden ist belegt. Zahlen: `ergebnisse/2026-12-29-wissen-server.txt`.
1. Stufen in 50 Minuten: mit 1,33, ohne 0,87 von 9 (p = 0,36). Nicht belegt.
2. Tode in 50 Minuten: mit 8,77, ohne 6,80 (+29 %, p = 0,059). Nicht belegt mehr, aber über den erlaubten 20 %.
Berichtet: Handlungen aus Zielen 6,7 statt 0,7 % (p < 0,001), gelungene Handlungen 46 statt 51 % (p = 0,085), Handlungen 303 statt 335 (p = 0,053).
Störungen: a07 nach Neustart des Rechners mit frischen Leben wiederholt; ab a07 12 statt 8 Kerne (ausgewogen); die Welt wurde zwischen Abschnitten nicht zurückgesetzt.
Nachträglich angesehen, also nur Hinweise (ganze Abschnitte, `../wissen_versuch/ursachen.py`, `tode.py`): Steinspitzhacke in 6 statt 1 von 30 Leben, mindestens eine Stufe in 16 statt 8. Das beste Leben (Eisenbarren, 8 Stufen) hatte kein Grundwissen.
Tode mit Wissen 329, ohne 260. Mit Wissen fielen 103 der 329 bei Angriffen aus dem Drang "leben", ohne 5. Verletzt plant er dann etwa "verfaultes Fleisch vom Zombie essen, um gesund zu werden", und stirbt dabei (Zombie 57 Tode bei 93 Angriffen, Ertrunkene 41 bei 89).

# Ergebnis Server-Versuch „Ich stecke fest“ (29.12.2026, Server 2, 3, 4, je 4 x 40 min, 15 Leben): **verfehlt**, `enge` bleibt aus
Auswertung `pruefen/enge_server.py`, Werte `ergebnisse/2026-12-29-enge-server.jsonl`. Alle 60 Abschnitte zählen.
1. Verfehlt: fest 3,5 statt 7,7 % der Handlungen, -4,1 [-12,2, +2,4], Tausch-Test p = 0,34. Auf allen drei Servern im Mittel weniger, aber nicht belegt.
2. Verfehlt: Tode je Stunde 7,3 statt 6,7, +0,6 [-1,4, +2,5]. Nicht belegt höher, verlangt war aber im Mittel nicht höher.
3. Erfüllt: Abgebautes 47,1 statt 47,4, Hergestelltes 74,9 statt 66,9 je Stunde (gelungene Handlungen).
Ohne Hürde: verschiedene Orte 51,5 statt 47,0 [-3,5, +12,7]. 707 von 8670 Handlungen kamen aus `enge`, vor allem gehe_zu, hinaus und graben.
Deutung (Vermutung): Es gab kaum etwas zu verbessern. Ohne `enge` saßen 8 von 15 Leben gar nicht fest, obwohl das Gefühl bei 6 Startleben vorher oft anschlug. `hinaus` gelang mit R15 auch ohne `enge` 269 von 367 Mal; bei Kortex2 waren es zuvor 0 von 439. Der Körper-Fix hat wohl den größeren Teil gelöst, geprüft ist das nicht, weil es andere Orte sind. "Nicht belegt" heißt hier nicht "hilft nicht".
Festgelegt beim Auswerten, vor dem Ansehen der Zahlen: Die 100 Handlungen zählen ab Beginn des Abschnitts und nach einem Tod von vorn, wie in der Übungswelt.

`enge`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

# Für die Rettung nicht das Leben riskieren (Schalter `heil`, 29.12.2026, vor der Messung)
Befund aus dem Nachspiel der Hälfte der Leben mit Grundwissen (`../wissen_versuch/nachspiel_angriffe.py`): Vor den 56 tödlichen Angriffen aus dem Drang "leben" schätzte er die Todesgefahr selbst im Mittel auf 35 %, bei Zombies und Ertrunkenen meist 35 bis 50 %. Er wusste es also. `_wage` erlaubt aber umso mehr Gefahr (bis 50 %), je stärker der Wunsch ist, und der Wunsch zu heilen ist gerade dann am stärksten, wenn er am schwächsten ist.
Neu: Für die eigene Rettung nimmt er höchstens so viel Gefahr an, wie ihm in diesem Zustand erfahrungsgemäß ohnehin droht (gelernt im Selbstbild), mindestens die übliche Vorsicht. Sonst sucht er den besten Weg ohne die gefährlichen Schritte. "leben": beim Erholen. "not": auch gegen Hunger.
Vorprobe 52600 bis 52607 angesehen, zählt nicht. Messung `pruefen/heil_messen.py`, 8 Tage: Welt "beute" (Verfolger lassen Essbares fallen, keine Bedrohungsmeldung) Saaten 52700 bis 52763 mit jetzt, leben, not; "jagd", "karg", "werk" je 52800 bis 52831 mit jetzt, leben.
"leben" wird Standard im Kern, wenn (95-%-Bootstrap über die Saaten): 1. in "beute" belegt weniger Tode; 2. dort weder Meilensteine noch Stufen belegt weniger; 3. in keiner der drei anderen Welten belegt mehr Tode oder belegt weniger Meilensteine.
"not" nur, wenn es in "beute" zusätzlich belegt weniger Tode hat als "leben" und 2. erfüllt; dann noch in den anderen Welten zu messen. Auf dem Server bleibt beides aus bis zu einem eigenen Versuch.

# Hürde für den Server-Versuch `schmerz` (festgelegt am 29.12.2026, vor dem Start, vom Server-Thread)
Frage: Stirbt er in echtem Minecraft seltener, wenn Schaden beim Planen als verlorene Zeit zählt (`--schmerz`)? In den Übungswelten bestanden, dort rund 17 % weniger Tode.
Aufbau: Server 3 und 4, je fünf Kortexe (Kopien aus Les Welt, Stand `stand-enge`), Paket R15 plus neuer `koerper.js` (wartet nach dem Tod auf die Umgebung) für beide Bedingungen gleich. Alle anderen Versuchsschalter aus. 16 Abschnitte zu 60 Minuten, die Leben laufen weiter (kein Zurücksetzen). A: Platz 1, 3, 5 mit `schmerz`, B: Platz 2 und 4. Server 3 ABBABAABABBABAAB, Server 4 umgekehrt. Jedes Leben ist acht Stunden mit und acht ohne. `versuch.py` schaltet selbst um, die Grenzen stehen als Tagebuch-Nummern in `versuch.jsonl`. Abgebrochene Abschnitte zählen nicht.
Vorabzählung am ENGE-Versuch: 6,1 Tode je Stunde, Streuung je Abschnitt 3,7. Damit ist erst ein Unterschied von etwa 1,3 bis 1,4 Toden je Stunde (gut 20 %) sicher zu erkennen. Ein kleinerer Nutzen wie in der Übungswelt kann unerkannt bleiben.
Übernommen, wenn beides gilt (gepaart je Leben, zehn Leben): 1. Tode je Stunde mit `schmerz` niedriger, 95-%-Bootstrapspanne unter 0 und Vorzeichentausch p < 0,05. 2. `hergestellt`, `abgebaut` und `orte` je Stunde nicht belegt niedriger.
Im Mittel weniger Tode, aber nicht belegt: bleibt aus, als offen vermerkt. Vor Abschnitt 16 wird nichts ausgewertet, nur auf Abstürze geschaut.
Ergebnis (30.12.2026, `pruefen/schmerz_server.py`, Werte in `ergebnisse/2026-12-30-schmerz-server.jsonl`): **verfehlt, bleibt aus, offen.** Alle 16 Abschnitte auf beiden Servern vollständig, je Leben acht mit und acht ohne.
1. Verfehlt: Tode je Stunde 6,5 statt 6,9 (-0,4 [-2,0, +1,0], p = 0,64). Server 3 -1,5, Server 4 +0,7.
2. Erfüllt: abgebaut -1,3 [-11,2, +6,9], hergestellt -0,6 [-11,3, +9,7], Orte -2,4 [-8,1, +2,2], nichts belegt niedriger.
Nebenbei, ohne Hürde: Er griff etwas seltener an (14,4 statt 16,7 je Stunde, p = 0,049; eines von sieben Maßen, also nur ein Hinweis). Ab 23:01 UTC stand Gruppe 1, der Rechner war danach weniger belastet, für beide Bedingungen gleich.

Ergebnis `heil`, 1. Messung (`ergebnisse/2026-12-29-heil-beute.jsonl`, 64 Saaten): **"leben" verfehlt** Punkt 1. Tode je Tag 2,60 statt 2,72 (-0,12 [-0,27, +0,01]). Tode beim Retten selbst 1,24 statt 1,89, belegt, er stirbt aber oft kurz darauf bei etwas anderem.
"not" gegen jetzt: Tode -0,15 [-0,29, -0,02], Meilensteine +0,58 [+0,16, +0,98]. Nach der Regel oben zählt das nicht, weil es "leben" nicht belegt schlägt. Die anderen Welten für "leben" wurden abgebrochen (52800 bis 52831 verbraucht, nur Teile von "jagd" gelaufen).
Ausgezählt (52700 bis 52715): Fast alle Tode fallen, während ihn etwas verfolgt. Der Angriff auf Beute war oft zugleich Gegenwehr.

`heil`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

**2. Messung, neue Hürde, vor dem Lauf festgelegt (29.12.2026):** nur "not" gegen jetzt, frische Saaten, 8 Tage: "beute" 53000 bis 53127 (128), "jagd", "karg", "werk" je 53200 bis 53231 (32).
Standard im Kern, wenn: 1. in "beute" belegt weniger Tode; 2. dort weder Meilensteine noch Stufen belegt weniger; 3. in keiner anderen Welt belegt mehr Tode oder belegt weniger Meilensteine. Verfehlt es das, bleibt es aus und wird nicht weiter verändert. Auf dem Server in jedem Fall aus bis zu einem eigenen Versuch.

Ergebnis `heil`, 2. Messung (`ergebnisse/2026-12-29-heil-beute2.jsonl`, 128 Saaten): **verfehlt**, bleibt aus und wird nicht weiter verändert.
1. Verfehlt: Tode je Tag 2,79 statt 2,79 (-0,01 [-0,14, +0,12]). Der Vorteil aus der ersten Messung hat sich nicht bestätigt.
2. Erfüllt: Meilensteine +0,37 [+0,02, +0,72], Stufen +0,35 [+0,09, +0,62], beides belegt mehr.
Tode beim Retten 1,22 statt 1,90 (belegt), dafür öfter schwach (13,6 statt 7,7 %) und hungrig (6,0 statt 3,9 %). Die anderen Welten entfielen, weil 1. schon verfehlt war (von 53200 bis 53231 nur ein Teil gelaufen, verbraucht).
Nachspiel echter Tagebücher (`../wissen_versuch/nachspiel_angriffe.py`): `heil` hätte 48 von 56 tödlichen Angriffen beim Erholen gesperrt. Ob er dann überlebt hätte, sagt das nicht: In der Übungswelt starb er statt beim Angriff beim Weitermachen, weil ihn der Verfolger weiter schlug.
Vermutung: Es fehlt die passende Antwort auf Verfolger (`bedrohung`, auf dem Server aus). `heil` zusammen mit `bedrohung` ist nicht gemessen. Frische Saaten ab 53300.

`heil`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

# `heil` zusammen mit `bedrohung` (29.12.2026, vor der Messung festgelegt, vom Koordinator angestoßen, nur Übungswelt)
`pruefen/heil_messen.py`, 8 Tage, Welten "beutek" und "beutef" (Verfolger lassen Essbares fallen, Körper kämpft oder flieht gut), Saaten je 53300 bis 53363. Fassungen: jetzt (beides aus, wie auf dem Server), wehr (nur `bedrohung`), wehr+not (beides).
Bestanden, wenn über beide Welten zusammen (128 Paare, 95-%-Bootstrap): 1. wehr+not belegt weniger Tode als wehr; 2. weder Meilensteine noch Stufen belegt weniger als wehr, auch in keiner Welt einzeln; 3. wehr+not belegt weniger Tode als jetzt.
Bei Bestehen folgen "karg" und "werk" (je 32 Saaten ab 53400) mit der Bedingung nicht belegt schlechter. Verfehlt es 1., bleibt `heil` endgültig aus. Berichtet wird auch wehr gegen jetzt.

# Plan und Hürde für den Server-Versuch „Sicherheit“ (`sicher`, 3. Fassung; festgelegt am 29.12.2026, vor dem Start)
Server 2, 3 und 4, je fünf Kortexe, dieselben 15 gesicherten Startleben samt Welt wie beim Versuch „Ich stecke fest“. Ein Paket, über den ganzen Versuch unverändert. EXTRA=verschanzen bei allen, SICHER=Nummern nur bei den Kortexen mit `sicher`. Alles andere wie im Alltag und bei allen gleich, ENGE aus, kein anderer Versuch auf diesen Servern.
Zwei Hälften zu je 4 Stunden, vor jeder Hälfte zurück auf den Startstand. Innerhalb einer Hälfte wird nicht zurückgesetzt, denn dass Einmauern schützt, muss er erst herausfinden; 40 Minuten wären dafür zu kurz.
| Hälfte | Server 2 | Server 3 | Server 4 |
| 1 | SICHER=1,3,5 | SICHER=2,4 | SICHER=1,3,5 |
| 2 | SICHER=2,4 | SICHER=1,3,5 | SICHER=2,4 |
Vorprobe, zählt nicht: 10 Minuten auf dem echten Server. `verschanzen` muss mindestens einmal gelingen, drinnen muss "wand" gemeldet werden, und `warten` muss gehen. Danach zurücksetzen. Gelingt es nicht, nicht starten.
Stürzt ein Körper ab, läuft er weiter. Lief ein Kortex in einer Hälfte unter 3 Stunden oder half ihm ein Spieler, fällt er heraus.
Gezählt werden die Stunden 2 bis 4 jeder Hälfte, die erste ist Lernzeit und wird nur berichtet. Je Leben ein Unterschied: mit minus ohne.
Es wird eingeschaltet, wenn alles zutrifft:
1. Alle Tode je Stunde belegt weniger: 95-%-Bootstrapspanne über die Leben ohne 0 und Vorzeichentausch-Test unter 0,05. Zusätzlich im Mittel weniger auf mindestens zwei der drei Server.
2. Weder Abgebautes noch Hergestelltes (gelungene Handlungen je Stunde) belegt weniger und zugleich im Mittel um mehr als 20 % weniger.
Berichtet ohne Hürde: wie oft er sich einmauerte und warum (`sicher`, Neugier, Bedrohung), mit und ohne `sicher`, Zeit drinnen, Tode drinnen, verschiedene Orte, fest (steigt drinnen von selbst), erste Stunde.
Grenze, vorab geschätzt aus dem Versuch „Ich stecke fest“ (rund 7 Tode je Stunde): Ein Viertel weniger Tode wie in "hortjagd" fände der Versuch in etwa drei von vier Fällen, kleinere Wirkungen eher nicht. In der Übungswelt lief `schmerz` mit, auf dem Server bleibt es wie im Alltag. Ausgewertet wird erst nach der zweiten Hälfte.

Ergebnis (`ergebnisse/2026-12-29-heil-wehr.jsonl`, 128 Paare): **verfehlt**, `heil` bleibt endgültig aus.
1. Verfehlt: Tode je Tag wehr+not 1,47, wehr 1,40 (+0,07 [-0,03, +0,16]). 2. Erfüllt: Meilensteine +0,07 [-0,23, +0,37], Stufen +0,04 [-0,17, +0,24]. 3. Erfüllt: gegen jetzt 1,47 statt 3,09.
Der Nutzen kommt ganz von `bedrohung` allein: Tode 1,40 statt 3,09 (-1,68 [-1,86, -1,52]), Meilensteine +0,80 [+0,41, +1,17], Tode beim Retten 0,51 statt 1,97. In beiden Körpern belegt weniger Tode.
Auf dem Server verfehlte `bedrohung` allein zweimal die Hürde (Richtung beide Male weniger Tode). Die Übungswelt ist dafür gebaut, dass Fliehen oder Wehren hilft, der Nutzen dort ist also eher zu groß. "karg" und "werk" entfielen. Frische Saaten ab 53400.

`heil`: Code entfernt am 30.12.2026, letzter Stand: Tag vor-aufraeumen

# Zurufe und Bitten: selbst lernen statt fester Regel (festgelegt am 29.12.2026, vor der Messung; Wunsch von Le, nur Übungswelt)
Proben mit den Saaten 210900 bis 210923. Gemessen wird mit 210800 bis 210847, je 48 Leben. Alle Personen sind erfunden.
**Rufe** (`kortex/rufe.py`, `pruefen/rufe_messen.py`, volles Gehirn in der Kistenwelt): 40 Zurufe, etwa jeder zweite mit dem Wort, das "hör auf" heißen soll. Welches Wort, wird ausgelost. Bestanden, wenn im Mittel
1. er bei dem Wort in mindestens 80 % aufhört, 2. bei anderen gehörten Worten in höchstens 15 %, bei nie gehörten in höchstens 10 %,
3. bei neuen Tätigkeiten und neuen Personen in mindestens 70 %, 4. in höchstens 10 %, wenn niemanden kümmert, was er tut,
5. er es wieder verlernt: Bringt Aufhören danach 40 Zurufe lang Ärger, hört er noch in höchstens 40 % auf. Berichtet: wie oft er das Wort hören muss, wie oft er dabei stehen bleibt.
**Folgen** (`kortex/folgen.py`, `pruefen/folgen_messen.py`, nur dieser Teil und `bekannte.py`, ohne volles Gehirn): fünf Arten von Personen, je 12 Bitten. Bestanden, wenn er
1. dem Freund in mindestens 80 % folgt, 2. dem Schläger in höchstens 30 %, 3. dem, der nur bei Nein zuschlägt, in mindestens 60 %,
4. bei großer Not nie kommt, 5. all das auch bei einer Bitte, um die ihn noch niemand bat ("lass:nehmen").
Bestehen beide, ersetzt das im Spielchat die feste Regel BITTEN (Schalter RUFE, FOLGEN).

Ergebnis Zurufe und Bitten (29.12.2026, `ergebnisse/2026-12-29-rufe.jsonl`, `-folgen.jsonl`, je 48 Leben): **beide bestanden**.
Rufe: das Wort 81,9 %, andere gehörte 7,6 %, nie gehörte 7,2 %, neue Tätigkeit 77,0 %, neue Person 75,3 %, ohne Folgen 1,6 %, umgelernt 24,9 %. Im Median nach etwa 5 Mal verlässlich (dreimal nacheinander), 4 von 48 Leben schafften es in den rund 20 Malen nicht. In 59 % blieb er stehen, sonst tat er etwas anderes.
Folgen: Freund 100 %, Schläger 21 / 16 / 16 % (komm, nicht angreifen, nichts nehmen), nur bei Nein streng 92 bis 94 %, in Not 0 %.
Grenzen: 1. liegt knapp über der Hürde. Alle Personen sind erfunden, `folgen` ohne volles Gehirn gemessen. Im echten Spiel ungeprüft.
Schalter RUFE=ja und FOLGEN=ja (Umgebung, Standard aus), brauchen BITTEN, ANSAGEN, PERSONEN, SPIELCHAT. Mit FOLGEN gilt eine Bitte nur, wenn er selbst folgen will; mit RUFE ist "stopp" keine Bitte mehr, sondern ein Wort, das er lernt.

# Benennen: Worte für jede Handlung, auch für neue (festgelegt am 29.12.2026, vor der Messung; Wunsch von Le, nur Übungswelt)
`kortex/benennen.py`, `pruefen/benennen_messen.py`, volles Gehirn in der Kistenwelt. Jemand kommentiert mit erfundenen Worten, was er gerade tut, 30 % kommen erst bei der nächsten Handlung an, 5 % sind falsch, ein anderer redet Belangloses. Nach der Hälfte kommt eine ganz neue Fähigkeit dazu. Proben mit 210930 bis 210945, Messung mit 210850 bis 210897 (48 Leben).
Bestanden, wenn im Mittel: 1. bekannte Handlungen (mindestens dreimal gehört) in mindestens 85 % richtig, 2. die neue in mindestens 75 %, 3. Paare aus Tun und Ding, die nie zusammen fielen, in mindestens 75 %, 4. Fremdes und Belangloses löst in höchstens 5 % etwas aus.

Ergebnis Benennen (29.12.2026, `ergebnisse/2026-12-29-benennen.jsonl`, 48 Leben): **bestanden**. Bekannte Handlungen 95 %, die neue 95 % (41 Leben, in denen er sie mindestens dreimal kommentiert bekam; bei genau drei Malen 78 %, ab vier 100 %), nie zusammen Gehörtes 93 %, Fremdes 0 %.
Grenzen: erfundene Worte, wenige Satzformen, eine Person, je Handlung nur ein Wort. Geprüft ist das Verstehen, nicht das Ausführen. Schalter BENENNEN=ja (Standard aus, braucht FOLGEN). Im echten Spiel ungeprüft.

## Elternteil (29.12.2026, vor der Messung festgelegt)
pruefen/eltern_messen.py, Saaten 210950-210973 (24 Leben, Kistenwelt). Gleiches Leben, zwei Benennen: ohne und mit Elternteil; beide hören die erfundenen Worte einer Person.
Gezählt nur Handlungen, zu denen das Elternteil mindestens 3 Sätze sagte.
1. Bitte in Befehlsform mit den Wörtern des Elternteils ("bau den Stein ab"): mit Elternteil mindestens 70 % richtige Handlung.
2. Belangloses Gerede löst in höchstens 5 % der Fälle eine Handlung aus.
3. Die Worte der Person versteht er mit Elternteil höchstens 5 Punkte schlechter als ohne.
Nur berichtet: Grundform ("den Stein abbauen"), die im Elternsatz so nicht vorkommt.

Ergebnis (29.12.2026): alle drei gehalten. Befehlsform 92,4 % (ohne 0), Ding dazu 93,2 %; Gerede 2,1 %; Worte der Person 94,8 gegen 94,9 %. Grundform nur 49,6 %.
Vor der Messung geändert (Probesaaten 210930-210937): Füllwörter (schau, gerade) und "gehe_zu" entfernt, weil "wie geht es dir" sonst eine Handlung auslöste.

## Elternteil nachgebessert (30.12.2026, vor der Messung festgelegt)
Neu: Grundform-Sätze, Satz beim Laufen, trennbare Verben in benennen.py. Probiert nur auf Saaten 210930-210945.
A. Übungswelt, frische Saaten 210974-210997: Befehlsform >= 85 %, Grundform >= 75 %, Gerede <= 5 %, Personenworte höchstens 5 Punkte schlechter.
B. Die fünf Server-Tagebücher, gleiche Handlungen, Elternsätze neu erzeugt: Befehlsform im Mittel >= 80 % (vorher 72), Gerede im Mittel <= 7 %; essen, platzieren, herstellen je im Mittel >= 60 %.

Ergebnis: A gehalten (210974-210997: 91,8 / 86,4 / 0,9 %). B beim ersten Mal verfehlt (Befehlsform 76, Gerede 10, essen und platzieren 0). Danach behoben (Vorsilbe entscheidet, kein "isst", kein Füllwort) und neu gemessen: A frisch 211000-211023: 93,0 / 87,6 / 2,1 %, Personenworte 95,2 = 95,2. B: Befehlsform 92,5, Grundform 88,8, Gerede 4,3, essen 62,5, platzieren 87,5, herstellen 96. B ist kein unabhängiger Beleg mehr (an diesen Tagebüchern nachgebessert).

## Dinge, die er nur sieht (30.12.2026, vor der Messung festgelegt)
pruefen/sehen_messen.py, frische Saaten 211100-211123 (24 Leben, Kistenwelt). Das Elternteil nennt ab und zu eines der sichtbaren Dinge; gelernt wird Wort -> Ding.
Gezählt: Dinge, die es mindestens 3 Mal nannte. Gefragt mit neuer Satzform ("siehst du ein Schaf").
1. Richtiges Ding sicher erkannt: mindestens 70 %.
2. Sicher, aber falsch: höchstens 10 %.
3. Gerede ohne Dingwort führt in höchstens 5 % zu einem Ding.
Vergleich (nur berichtet): raten unter den genannten Dingen.

Ergebnis (211100-211123): gehalten. Richtig 75,2 %, sicher falsch 2,0 %, Gerede 0 %, raten 6 %. Vorher an Probesaaten 211080-211087 eingestellt: Satz nach jeder Handlung, VERSEHEN 0,01, SICHER 0,4, kein Deckel für häufige Dinge.

# Hürde für die Übungswelt selbst: `serverwelt` (festgelegt am 30.12.2026, vor dem Bauen und Einstellen; Paket 5 des Umsetzungsplans)
Grundlage (`pruefen/server_profil.py`): 40 neue Leben ohne Grundwissen und ohne Versuchsschalter (30 aus dem Grundwissen-Versuch, R11, 10 aus dem Regeln-Versuch, R9), je die erste Spielstunde (72.000 Ticks, je Handlung höchstens 2.400). Mit festem Zufall (Saat 20261230) nach Leben geteilt: 20 zum Einstellen, 20 zum Prüfen. Andere Versuche fehlen, weil dort alte Leben liefen und „nach einer Stunde“ bei ihnen nichts heißt.
Ehrlich dazu: Vor dem Teilen habe ich Tode je Leben, Erfolgsquoten und Todesmeldungen über alle 40 Leben zusammen gesehen. Die Prüfhälfte ist also nicht ganz unberührt. Eingestellt wird nur an der Einstellhälfte, ihre Werte einzeln sehe ich erst bei der Prüfung an.
Die Welt läuft mit den Schaltern, die R11 hatte. Geprüft wird einmal mit 64 frischen Leben (Saaten 53400 bis 53463), zum Einstellen Saaten ab 1000.

**Streng (Plan 5.3)**, gegen die Prüfhälfte: 1. Tode je 1.000 Handlungen höchstens 25 % daneben. 2. Die drei häufigsten Todesursachen in derselben Reihenfolge. 3. Erfolgsquote der fünf häufigsten Fähigkeiten je höchstens 10 Prozentpunkte daneben. 4. Mittlere Stufen nach einer Stunde höchstens 0,5 daneben.
**Mit Zufall**: Jeder Punkt gilt auch als erfüllt, wenn der Wert der Welt in der 95-%-Bootstrapspanne der Prüfhälfte liegt (20 Leben mit Zurücklegen, 4.000 Mal). Für Punkt 2 heißt das: Die Raten der vier häufigsten Ursachen der Prüfhälfte liegen in der Welt alle in ihrer Spanne.
Le hat am 30.12.2026, 15:57 UTC, bevor ein Ergebnis der Prüfung vorlag, „Mit Zufall“ gewählt; das strenge Ergebnis steht daneben.
Warum zwei Fassungen: Gegen zufällig neu gezogene 20 Leben bestünde selbst eine perfekte Welt (die Einstellhälfte selbst) streng nur in 6 % der Fälle, vor allem wegen Punkt 2 (10 %): Zombie 4,2, Ertrunkener 4,1 und Skelett 3,9 Tode je 1.000 liegen fast gleichauf.

**Rückblick (Plan 5.4):** Je Schalter Leben mit und ohne in der neuen Welt, Unterschied der Tode je 1.000 Handlungen (und je Stunde) in Prozent mit 95-%-Spanne, daneben die Spanne vom Server. Die Welt fällt durch, wenn sie für einen Schalter belegt mindestens 25 % weniger Tode vorhersagt und dieser Wert außerhalb der Spanne des Servers liegt. Saaten 53500 bis 53627.

Ergebnis der Prüfung (30.12.2026, `ergebnisse/2026-12-30-serverwelt-pruefung.json`, 64 Leben, Saaten 53400 bis 53463): **mit Zufall bestanden, streng verfehlt** (Punkte 2 und 4).
| Maß | Welt | Server, Prüfhälfte | 95-%-Spanne |
|---|---|---|---|
| Tode je 1.000 Handlungen | 19,4 | 20,3 | 15,6 bis 25,6 |
| Stufen nach einer Stunde | 1,58 | 0,70 | 0,10 bis 1,60 |
| erkunden / gehe_zu / graben gelingt, % | 81 / 21 / 79 | 80 / 19 / 85 | 75–84 / 14–25 / 80–88 |
| benutzen / platzieren gelingt, % | 7 / 64 | 4 / 65 | 3–6 / 52–76 |
| Tod durch Zombie / Spieler / Ertrunkenen / Skelett je 1.000 | 5,5 / 3,2 / 4,0 / 3,8 | 5,7 / 3,7 / 3,2 / 2,6 | 3,6–8,2 / 2,1–5,5 / 1,8–5,0 / 1,4–3,9 |
Ehrlich: Bei den Stufen ist es ganz knapp (1,58 bei einer Grenze von 1,60). Er kommt in der Welt weiter als auf dem Server; die Einstellhälfte lag bei 1,60, die Prüfhälfte bei 0,70. Graben ist in der Welt ein Viertel aller Handlungen statt rund ein Zehntel. Sturz, Ertrinken und Feuer fehlen ganz.

Ergebnis Rückblick (`pruefen/rueckblick.py`, `ergebnisse/2026-12-30-serverwelt-rueckblick.jsonl`, 64 Welten je Schalter, Saaten 53500 bis 53563, 3 Spielstunden, Grundwissen 1): **bestanden**. Tode je Stunde mit gegen ohne Schalter:
| Schalter | Welt | Server |
|---|---|---|
| hingehen | −8 % [−13, −3] | −10 % [−32, +21] |
| grundwissen | −4 % [−13, +6] | +29 % [−3, +74] |
| enge | 0 % [−4, +3] | +9 % [−19, +44] |
| schmerz | +1 % [−5, +7] | −6 % [−26, +17] |
| bedrohung | −26 % [−31, −22] | −39 % [−81, +4] und −23 % [−58, +13] |
Nur `bedrohung` sagt die Welt einen großen Nutzen voraus, und der liegt in beiden Spannen des Servers. Beim Grundwissen liegt die Welt knapp unter der Spanne des Servers, sie sieht den möglichen Schaden also nicht; Stufen +1,2 statt +0,5 auf dem Server.
Je 1.000 Handlungen: hingehen 0 % [−5, +6], enge +3 % [−1, +6], schmerz +1 % [−5, +7], bedrohung −26 % [−31, −21], grundwissen −9 % [−17, −1]. Die Spannen des Servers gibt es nur je Stunde. Auf dem Server liefen meist alte Leben, hier neue.
Zombie-Falle, nur angesehen (32 Einstell-Saaten, 1 Stunde): Bei Angriffen aus Hunger oder zum Heilen fielen mit Grundwissen 21 % der Tode (Server 31 %), ohne 3 % (Server 2 %, dort nur aus „leben“ gezählt). Die Falle gibt es also, sie ist etwas milder.
Bis Punkt 4 mit mehr Serverleben geprüft ist, gilt: Tode vergleichen ja, Stufen nur mit Vorsicht. Frische Saaten ab 53564.

# Hürde für die Zombie-Falle: Schalter `falle` (festgelegt am 30.12.2026, vor der Messung; Paket 5.5)
Will er sich heilen oder satt werden, plant er mit Grundwissen oft den Angriff auf einen Zombie oder Ertrunkenen und stirbt dabei.
Neu: Zählt für den Weg zur Rettung die eigene Erfahrung (`selbst.todesgefahr` je Fähigkeit und Zustand). Starb er so schwach an dieser Fähigkeit deutlich öfter als sonst in diesem Zustand (mehr als 12 Punkte darüber, bei wenig Erfahrung vorsichtig gerechnet), plant er ohne sie. Kein Minecraft-Wissen dabei.
Unterschied zu `heil` (endgültig verworfen): `heil` verglich die allgemeine Schätzung des Weltmodells mit einer Grenze und sperrte fast alles, was etwas gefährlich schien. `falle` sperrt nur, woran er selbst nachweislich oft starb, und nur, wenn es schlimmer ist als sein übriges Tun in derselben Lage. Er muss dafür erst einige Male daran gestorben sein; ein kleiner Effekt ist also zu erwarten.
Messung `pruefen/falle_messen.py` in der Serverwelt, 64 frische Welten (Saaten 53600 bis 53663), 3 Spielstunden, je mit und ohne `falle`, einmal mit Grundwissen (zwölf Leben, Saaten 1100 bis 1111) und einmal ohne.
Bestanden, wenn alles zutrifft (95-%-Bootstrap über die Welten): 1. Mit Grundwissen belegt weniger Tode je 1.000 Handlungen. 2. Stufen in keiner der beiden Gruppen belegt weniger. 3. Ohne Grundwissen nicht belegt mehr Tode.
Berichtet ohne Hürde: Tode bei Angriffen zur Rettung. Verfehlt heißt: bleibt aus und wird nicht nachgebessert. Auf dem Server bleibt es in jedem Fall aus bis zu einem eigenen Versuch.

Ergebnis `falle` (30.12.2026, `ergebnisse/2026-12-30-falle.jsonl`, 64 Welten, 256 Leben): **verfehlt**, kommt nicht in den Kern.
1. Verfehlt: mit Grundwissen Tode je 1.000 Handlungen −0,3 % [−2,0, +1,5]. 2. Erfüllt: Stufen gleich (3,11 und 2,31). 3. Verfehlt, aber winzig: ohne Grundwissen +0,2 %, die Spanne beginnt knapp über 0 (gerundet +0,0 bis +0,5).
Tode bei Angriffen zur Rettung 4,75 statt 4,83 je Leben. Der Schalter griff fast nie: Bis er genug eigene Tode in genau diesem Zustand hat, sind drei Stunden meist vorbei. Lernen allein aus eigenen Toden ist für diese Falle also zu langsam.
Der Code liegt nur als `ergebnisse/2026-12-30-falle.patch` (Schalter, Test, Messskript). Saaten 53600 bis 53663 sind verbraucht, frisch ab 53700.

# Was bremst sein Lernen am meisten? (festgelegt am 30.12.2026, vor der Messung; Diagnose, kein Umbau)
`pruefen/bremse_messen.py`, Serverwelt, je 64 frische Welten (Saaten 54000 bis 54063), 3 Spielstunden, je Welt alle Fassungen. Der Kern bleibt unverändert, jeder Engpass wird nur im Versuch künstlich aufgehoben. Das zeigt Obergrenzen.
Zwei Grundlagen: `r11` (Schalter, mit denen die Serverwelt geprüft ist; danach wird entschieden) und `heute` (Standard des Kerns, zur Bestätigung). Lehrer: Saaten 53700 bis 53947. Probiert nur mit Saaten 1200 bis 1599.
- (a) Vergessen: `merken` (alle Fenster offen, nichts verblasst), `mehr_merken` gegen `mehr`.
- (b) Übertragen: `aehnlich` (jedes Erlebnis gilt sofort auch für alle Dinge, die in dieser Welt wirklich gleich sind).
- (c) Zu wenig erlebt: `mehr` (dasselbe Gehirn hat schon 12 Stunden in einer anderen Welt gelebt), `geteilt` (12 Leben je eine Stunde), `alles` (48 Leben je 3 Stunden, Erinnerungsfenster zehnmal so weit: Obergrenze für a bis c zusammen; ganz offen rechnete es zu lange, vor dem ersten Ergebnis geändert).
- (d) Nicht genutzt: `nutzen` (bei Gefahr tut er, was er selbst für am sichersten hält), `ziel` (kennt er einen Weg zum Ziel, geht er ihn immer), dazu beide mit `alles`.
- (e) Falsches gelernt: `lage` (lernt aus denselben Erlebnissen, wie gefährlich eine Lage ist und wohin jede Fähigkeit führt), `alles_lage`.
- Obergrenze fürs Entscheiden: `vorausschau_ehrlich` spielt bei Gefahr jede Möglichkeit rund 80 Sekunden weit durch, kennt die Regeln der Welt, aber nicht, wer angreifen will. `vorausschau` weiß auch das. Beide enthalten geschenktes Weltwissen, sind also nicht nur (d).

Gemessen: Tode je Stunde (zuerst) und Stufen, gegen `ohne`, 95-%-Bootstrap über die Welten (bei `mehr` über die 16 Vorleben). Als belegt gilt ein Nutzen, wenn auch die strenge Spanne für 14 Vergleiche ganz unter bzw. über 0 liegt.
Am meisten bremst, was die Tode am stärksten senkt. Belegt größer als das Nächste nur, wenn auch der direkte Vergleich die 0 ausschließt. Senkt keine Fassung die Tode belegt, heißt das Ergebnis „keiner dieser Engpässe“. Stufen nur mit Vorsicht (Grenze der Welt, siehe Paket 5).
Berichtet ohne Hürde: Tode je Spielstunde im Verlauf, wie gut seine eigene Schätzung Tod von Überleben trennt, wie oft ihm die Todesursache vorher schon wehgetan hatte.

**Nachprüfung** (festgelegt am 30.12.2026, nachdem die Hauptmessung auf `r11` vorlag, `heute` noch nicht): `alles_lage` halbierte dort die Tode, `lage` allein nichts. Offen ist, warum. 64 frische Welten (Saaten 54100 bis 54163), beide Grundlagen, gegen `ohne`:
- `lage_4`, `lage_12`, `lage_48`: nur das Lagewissen aus 4, 12 oder 48 Leben zu je 3 Stunden, ohne das übrige Vorwissen. Wie viel Erfahrung braucht es?
- `weglaufen`: feste Regel, bei einem Feind näher als 9 Blöcke fliehen. Ist `lage` mehr als das?
Das Lagewissen trägt für sich, wenn `lage_48` auf beiden Grundlagen die Tode belegt senkt (strenge Spanne unter 0). Es ist mehr als Weglaufen, wenn es auch gegen `weglaufen` die 0 ausschließt.

Ergebnis (30.12.2026, `ergebnisse/2026-12-30-bremse.txt`, `-bremse.jsonl`, `-bremse-nachpruefung.jsonl`, 1.920 und 640 Leben). Tode je Stunde gegen `ohne`, in Klammern 95 %, fett = auch streng belegt:
| Aufgehobener Engpass | r11 | heute |
|---|---|---|
| (a) `merken` | +2 % [−2, +7] | −4 % [−8, −1] |
| (b) `aehnlich` | −2 % [−7, +3] | **−8 % [−13, −4]** |
| (c) `mehr` (12 h Vorleben) | **−8 % [−13, −3]** | **−19 % [−24, −14]** |
| (c) `geteilt` (12 x 1 h) | **−7 % [−12, −3]** | **−12 % [−16, −7]** |
| (a bis c) `alles` (48 x 3 h) | −3 % [−8, +2] | **−10 % [−14, −6]** |
| (d) `nutzen` | **−12 % [−17, −8]** | +1 % [−4, +7] |
| (d) `ziel` | 0 % [−6, +5] | +3 % [−2, +8] |
| (e) `lage`, nur eigenes Leben | +2 % [+1, +4] | +1 % [−2, +3] |
| (e) `alles_lage` | **−50 % [−53, −46]** | **−43 % [−46, −40]** |
| `vorausschau_ehrlich` | **−37 % [−41, −33]** | **−29 % [−33, −25]** |
| `vorausschau` | **−44 % [−48, −40]** | **−33 % [−37, −29]** |
Nachprüfung in frischen Welten: `lage_4` +1 / **−9 %**, `lage_12` **−8 / −30 %**, `lage_48` **−41 [−45, −37] / −39 % [−42, −35]**, `weglaufen` **−23 / −14 %**. `lage_48` gegen `weglaufen` −23 [−29, −17] und −29 % [−33, −24]. **Beide Fragen bestanden**: Es trägt für sich und ist mehr als Weglaufen.
Lesart: Am meisten bremst, WAS er aus Erlebnissen lernt. Er merkt sich, wie viel Schaden eine Handlung machte, aber nicht, wie gefährlich eine Lage ist und was aus ihr herausführt. Mehr Erfahrung hilft mit dem heutigen Lernen wenig, mit dem Lagelernen viel. Ein einzelnes Leben von drei Stunden reicht dafür nicht, geteilte Erfahrung ist nötig. Vergessen bremst kaum. Ohne Eingriff sterben sie in der dritten Stunde so oft wie in der ersten (8,3 / 8,3 / 8,2).
Stufen: nur auf `r11` mit `alles` belegt mehr (+1,7), auf `heute` nicht. Beim Vorankommen ist also kein Engpass bestätigt.
Grenzen: Die Merkmale der Lage (Leben, Abstand zum Feind, Hunger, Essen dabei) habe ich gewählt, nicht er. Sturz, Ertrinken und Feuer fehlen. Er ist mit `lage` öfter hungrig, was hier nicht tötet. Die Lehrer sind je Grundlage ein einziger Satz von 48 Leben, ihre Zufälligkeit steckt nicht in den Spannen. Auf dem Server ungeprüft.
Verbraucht: Saaten 53700 bis 53947 und 54000 bis 54163. Frisch ab 57000 (56000 bis 56295 nutzt die Gefahrenwelt).


# Hürde für „In der Hand“: Schalter `hand` in der Serverwelt (festgelegt am 30.12.2026, vor der Messung; Paket 6)
Der Versuch aus `../eisen/hand/` ist auf den aufgeteilten Kern übertragen. Gemessen wird mit `pruefen/hand_server.py` in `Handserver` (`pruefen/handwelt.py`): die Serverwelt, dazu je Saat ausgeloste Wirkungen von Griffen (fünf mit je einem bestimmten Ding, eine aufbauende, eine mit jedem Ding). Der Körper bietet dort wie mit EXTRA=nutzen alles zum In-die-Hand-Nehmen an. Schalter wie R11 auf dem Server, dazu `gedankenstrom="still"` wie mit Spielchat.
96 frische Welten (Saaten 138000 bis 138095), 3 Spielstunden, je mit und ohne `hand`; 95-%-Bootstrap über die Unterschiede je Welt.
Bestanden, wenn alles zutrifft: 1. **Finden**: belegt mehr der fünf Wirkungen gefunden. 2. **Tode** je 1.000 Handlungen nicht belegt mehr. 3. **Stufen** nicht belegt weniger.
Berichtet ohne Hürde: dieselben 96 Welten, in denen kein Griff etwas bewirkt (`+leer`), Anteil der Griffe, Handlungen.
Vorher an Einstell-Saaten 1000 bis 1039 angesehen. Dort fiel ein Fehler auf, den die alte Welt nicht zeigte: Ging ein bekannter Griff an einem Ort nicht (kein Weg), versuchte er ihn bis zu 3.300-mal weiter, weil sich nur der Griff samt Ding als gescheitert merkte. Behoben (`erleben.py`), Test dazu in `test_haende.py`. Sonst nichts eingestellt.

Ergebnis `hand` in der Serverwelt (30.12.2026, `ergebnisse/2026-12-30-hand-server.jsonl`, 96 Welten): **verfehlt** (Punkt 3). Der Schalter bleibt aus und kommt so nicht auf den Server.
| Maß | ohne | mit `hand` | Unterschied |
|---|---|---|---|
| 1. Wirkungen gefunden, von 5 | 0,20 | 0,72 | +0,52 [+0,36, +0,68], erfüllt |
| 2. Tode je 1.000 Handlungen | 17,4 | 15,2 | −2,2 [−2,9, −1,4], erfüllt |
| 3. Stufen nach 3 Stunden | 2,70 | 1,99 | −0,71 [−1,21, −0,21], **verfehlt** |
Die Tode sind kein Gewinn: Griffe sind kurz, deshalb zählt er mehr Handlungen. Je Stunde stirbt er fast gleich oft (8,2 statt 8,4).
Kontrolle ohne jede Wirkung (`-leer.jsonl`, dieselben Welten): Stufen −0,16 [−0,65, +0,32]. Das Probieren allein kostet also nicht belegt etwas. Der Verlust kommt vermutlich vor allem daher, dass er Gefundenes sammelt, das in dieser Welt zu nichts nütze ist, statt Holz und Stein zu holen. Bewiesen ist das nicht.
Grenzen: Wirkungen sind ausgelost und ohne Nutzen für seine Ziele, im echten Spiel wäre das bei Eimer oder Schere anders. Saaten 138000 bis 138095 sind verbraucht, frisch ab 138096.

# Hürde für die Gefahrenwelt: `serverwelt` mit Sturz, Ertrinken und Feuer (festgelegt am 30.12.2026, vor dem Bauen und Einstellen)
Neue Welt `pruefen/gefahrenwelt.py`, abgeleitet von der Serverwelt. Die Serverwelt selbst bleibt unverändert, frühere und laufende Messungen darin gelten weiter.
**Eingestellt** wird an allen 40 Leben ohne Grundwissen, die schon für die Serverwelt gezählt wurden (beide Hälften, die alte Prüfhälfte ist verbraucht). Saaten zum Einstellen 1000 bis 1099.
Dort je 1.000 Handlungen: Sturz 0,6, Ertrinken 0,3, Feuer 0,2 (11, 5 und 3 Tode). Vier der fünf Ertrunkenen lagen im selben Wasserloch. In allen übrigen Protokollen (837.700 Handlungen, meist alte Leben): 0,43, 0,02 und 0,24.
**Geprüft** wird einmal an den 30 Leben mit Grundwissen aus demselben Versuch (R11, `wissen`), erste Spielstunde, gegen 64 frische Leben der Welt (Saaten 56000 bis 56063), die Wissen aus zwölf Leben der Welt bekommen (Saaten 1100 bis 1111, je 2 Stunden). Die Welt muss also vorhersagen, wie es mit Vorwissen ausgeht, ohne dass daran eingestellt wurde.
Ehrlich dazu: Ganz unberührt sind diese 30 Leben nicht. Aus dem Grundwissen-Versuch ist bekannt, dass sie 29 % mehr Tode je Stunde und 0,5 Stufen mehr hatten als die ohne, und dass 31 % ihrer Tode bei Angriffen zur Rettung fielen. Todesursachen, Erfolgsquoten und Anteile der Fähigkeiten hat für sie noch niemand gezählt.
Die Daten von Server 1 vom 30.12. (`weltmodell-1230`) taugen nicht: fortgesetzte Leben mit altem Wissen, drei Kortexe im Wasserloch, nur zwei Protokolle und keine Tagebücher im Projektordner.

Bestanden, wenn alle sechs Punkte erfüllt sind, streng oder mit Zufall (wie Le es am 30.12. für die Serverwelt wählte); das strenge Ergebnis steht daneben.
| Punkt | streng | mit Zufall: in der Spanne |
|---|---|---|
| 1. Tode je 1.000 Handlungen | höchstens 25 % daneben | ja |
| 2. Todesursachen | die ersten drei in gleicher Folge | Raten der vier häufigsten |
| 3. Erfolgsquote der fünf häufigsten Fähigkeiten | je höchstens 10 Punkte daneben | ja |
| 4. Stufen nach einer Stunde | höchstens 0,5 daneben | ja |
| 5. Sturz, Ertrinken und Feuer zusammen, je 1.000 | höchstens 0,5 daneben | ja |
| 6. Anteil von `graben` an allen Handlungen | höchstens 5 Punkte daneben | ja |
Spanne: 99-%-Bootstrap über die Leben, der Zufall beider Seiten eingerechnet. Vorher durchgerechnet (`gefahrenwelt_pruefen.py kraft`): Eine vollkommene Welt besteht so in 84 % der Fälle (mit 95 % nur 63 %, streng 8 %), die alte Serverwelt nie; sie scheitert an 5 und 6.
Verfehlt heißt: Die Welt wird nicht an den 30 Leben nachgestellt. Was nicht stimmt, steht dann als Grenze dabei.

**Rückblick** wie bei der Serverwelt, für die Schalter, die es noch gibt (`bedrohung`, `schmerz`, `grundwissen`): 64 Welten, Saaten 56100 bis 56163. Durchgefallen, wenn die Welt belegt mindestens 25 % weniger Tode vorhersagt und das außerhalb der Spanne des Servers liegt.

**Fester Vergleichswert**: `profil("server")`, alle echten Schalter zusammen, 96 Welten (Saaten 56200 bis 56295), 3 Spielstunden, neue Leben ohne Grundwissen. Keine Hürde, nur Zahlen: Tode, Stufen, Ursachen, mit Spannen, dazu wie groß ein Unterschied sein muss, um bei 96 Welten aufzufallen. Neue Schalter werden danach auf denselben Saaten als `profil("server", neu=...)` dagegen gemessen; ihre Hürde nennt vorher ein einziges Hauptziel.

Ergebnis der Prüfung (30.12.2026, `ergebnisse/2026-12-30-gefahrenwelt-pruefung.json`, 64 Leben gegen 30 Serverleben): **verfehlt**, fünf von sechs Punkten erfüllt.
| Maß | Welt | Server | Spanne (99 %) | |
|---|---|---|---|---|
| 1. Tode je 1.000 Handlungen | 20,0 | 26,4 | 19,2 bis 33,3 | erfüllt, eher zu wenig |
| 2. Tod durch Zombie / Spieler / Ertrunkenen / Skelett | 5,4 / 3,0 / 4,1 / 3,0 | 7,6 / 4,9 / 4,8 / 4,0 | alle darin | erfüllt, Reihenfolge anders |
| 3. abbauen gelingt, % | 25 | 61 | 35 bis 75 | **verfehlt** |
| 3. gehe_zu / erkunden / graben / angreifen gelingt, % | 15 / 80 / 80 / 18 | 23 / 82 / 72 / 25 | 19–27 / 76–87 / 62–79 / 20–29 | erfüllt, je höchstens 10 Punkte daneben |
| 4. Stufen nach einer Stunde | 1,95 | 1,53 | 0,48 bis 2,68 | erfüllt, auch streng |
| 5. Sturz, Ertrinken, Feuer | 1,71 | 1,08 | −0,23 bis 2,41 | erfüllt, nicht streng |
| 6. Anteil Graben, % | 10,8 | 8,6 | 5,2 bis 12,6 | erfüllt, auch streng |
Woran es liegt: Abbauen misslingt in der Welt zu oft. Das war schon beim Einstellen zu sehen (32 statt 45 %), und ich hatte es nicht behoben: Stein und Hingestelltes sind auf dem Server fast immer erreichbar (98 und 90 %), in der Welt nur zur Hälfte. Mit Vorwissen baut er mehr davon ab, und die Lücke wächst. Wie festgelegt, bleibt die Welt so; eine nachgebesserte Fassung braucht neue Serverleben zur Prüfung.

Ergebnis Rückblick (`ergebnisse/2026-12-30-gefahrenwelt-rueckblick*.jsonl`, 64 Welten): **bestanden**. Tode je Stunde mit gegen ohne Schalter:
| Schalter | Gefahrenwelt | Serverwelt | Server |
|---|---|---|---|
| bedrohung | −19 % [−23, −15] | −26 % | −39 % [−81, +4] und −23 % [−58, +13] |
| schmerz | +1 % [−4, +7] | +1 % | −6 % [−26, +17] |
| grundwissen | −3 % [−11, +6] | −4 % | +29 % [−3, +74] |
Mit Grundwissen kommt er hier 0,28 Stufen weiter (Server 0,5, alte Serverwelt 1,2).

**Vergleichswert `profil("server")`** (`ergebnisse/2026-12-30-gefahrenwelt-server.jsonl`, 96 Welten, Saaten 56200 bis 56295, 3 Stunden, 95-%-Spanne):
| Maß | Wert |
|---|---|
| Tode je Stunde | 8,23 [7,97, 8,49] |
| Tode je 1.000 Handlungen | 21,0 [20,2, 21,8] |
| Stufen nach 3 Stunden | 1,41 [1,01, 1,84] |
| Sturz / Ertrinken / Feuer je 1.000 | 0,74 / 0,36 / 0,27 |
Mit 96 Welten fällt ein Unterschied ab etwa 0,5 Toden je Stunde (7 %) oder 0,8 Stufen mit 80 % Sicherheit auf, ohne den Vorteil gleicher Welten gerechnet. Kleinere Wirkungen auf die Stufen brauchen mehr Welten.
Neue Schalter messen: `python pruefen/gefahrenwelt_messen.py messen 56200 96 3 neu.jsonl server server,schalter=True`, dann `zeigen neu.jsonl server,schalter=True server`.

Grenzen: Was die Welt nicht meldet, wirkt dort nicht (Gespräche, Bitten, Besitz, `hand`). Holz ist in einem Leben entweder erreichbar oder fast nie; das stammt aus der ersten Stunde, ob es auf dem Server nach drei Stunden noch gilt, ist nicht geprüft. Fliehen und `hinaus` wählt er zu selten. Lava und Löcher sind Eigenschaften eines Ortes, keine Blöcke, die Höhe zählt nicht. Für Ertrinken und Feuer gibt es nur acht echte Tode, ihre Raten sind grob.
Für eine neue Prüfung nötig: etwa 30 neue Leben ohne Vorwissen, je eine Stunde, mit Tagebuch und Konsole, vor dem Nachbessern beiseitegelegt.
Saaten 56000 bis 56295 sind verbraucht; 56200 bis 56295 bleiben für den Vergleich mit `profil("server")` reserviert. Wer dort viele Schalter vergleicht, bestätigt den besten auf frischen Saaten ab 56300.
