# Hürden für "Kortex findet selbst Regeln" (festgelegt am 27.12.2026, vor der Messung)

`regeln="an"` (kortex/regeln.py) gegen: an (nur Übertragen), leichtgläubig (benutzt seine beste Vermutung sofort, ungeprüft), ohne reiz (sucht nicht gezielt nach entscheidenden Versuchen), aus.
Eingestellt mit den Saaten 1000 bis 1039, Code danach unverändert. "Belegt": 95-%-Spanne ohne 0, gepaart je Saat.
Gesetzesarten (pruefen/gesetze.py): vergleich, schloss, schwelle, keins (Kontrolle, es gibt nichts zu finden).

1. Finden (`regeln_vorhersage.py`, 160000 bis 160099, 100 Versuche): Fehler an nie gesehenen Dingen und Werkzeugen belegt kleiner als bei Übertragen, in allen drei Welten mit Gesetz.
2. Wenig Aberglaube: höchstens 10 % falsche Aussagen in jeder Welt mit Gesetz, auch nach einem Umbruch (160200 bis 160259). In der Welt ohne Gesetz glaubt er in höchstens 10 % der Leben an etwas Falsches.
3. Prüfen lohnt: In der Welt ohne Gesetz ist der Fehler belegt kleiner als bei leichtgläubig. Sonst gilt die einfachere, leichtgläubige Fassung.
4. Echte Minecraft-Blöcke (`regeln_minecraft.py`, 161000 bis 161199): Fehler über alle drei Werkzeugfälle belegt kleiner als bei Übertragen.
5. Handeln (`regelland_messen.py`, 162000 bis 162059, alle vier Arten, ohne und mit "geht"/"braucht"): gegen "an" findet er in mindestens einer der Welten vergleich und schloss mit "geht" (so meldet es Minecraft) belegt früher, was nur mit Werkzeug geht (hfrueh). Erster Versuch, Gelungenes, hfrueh und Tode sind in keiner der acht Welten belegt schlechter.
6. Ganzes Leben (`uebertragen_gesamt.py`, 163000 bis 163039, 4 Tage, karg und unscharf): Meilensteine und Tode gegen "an" nicht belegt schlechter.

Folge: Alle bestanden: Vorschlag an den Nutzer für einen Versuch auf dem Server. 1 bis 4 bestanden, 5 verfehlt: Er versteht, aber es nützt ihm noch nicht; bleibt draußen. In den gemeinsamen Kern kommt es in jedem Fall erst nach seinem Ja.
Prüfreiz: Bringt er gegen "ohne reiz" in keiner Welt ein belegt besseres erst, gelungen, frueh oder hfrueh, wird er wieder ausgebaut.
Viele Vergleiche: Bei 5 % Irrtum je Vergleich ist ein einzelner knapper Ausreißer unter den 32 in Punkt 5 zu erwarten. Er zählt trotzdem als verfehlt und wird mit frischen Saaten nachgemessen.

## Nachmessung (festgelegt nach der 1. Messung, vor der 2.)
- Punkt 5, einziger Ausreißer (schwelle mit "geht", erster Versuch -0,65 [-1,44, -0,02]): dieselbe Welt mit 162100 bis 162219. Bestanden, wenn dort nicht belegt schlechter.
- Zusätzlich, ohne Hürde: Vergleichsfassung "gewichte" (Waehler aus sprechen/regelfinder.py, viele kleine Gewichte statt geprüfter Regeln) mit 160300 bis 160399 und echten Blöcken 161200 bis 161399.

## Ergebnis (27.12.2026, `ergebnisse/`)
1 bestanden: Fehler gegen Übertragen -0,135 [-0,161, -0,109] (vergleich), -0,069 [-0,085, -0,054] (schloss), -0,022 [-0,031, -0,013] (schwelle).
2 **verfehlt**: ohne Umbruch 2 bis 6 % falsche Aussagen; nach dem Umbruch 7, 8 und in der Welt schwelle 11 % (erlaubt 10). Welt ohne Gesetz: 0 von 100 und 3 von 60 mit Aberglauben, bestanden. (Leichtgläubig: 69 von 100 und 44 von 60.)
  Nicht Teil der Hürde: Lebt er in der Welt ohne Gesetz und der Körper meldet "geht", hatten 11 von 60 Leben einen Aberglauben.
3 bestanden: -0,035 [-0,042, -0,028] gegen leichtgläubig. Wo es ein Gesetz gibt, ist leichtgläubig aber genauer: Prüfen kostet Tempo.
4 bestanden: echte Blöcke 0,088 statt 0,151 [-0,071, -0,054]; mit nie besessener Eisenspitzhacke 0,123 statt 0,275.
5 bestanden nach Nachmessung: mit "geht" findet er früher, was Werkzeug braucht: vergleich +0,63 [+0,38, +0,93] (4,86 statt 4,23), schloss +0,31 [+0,10, +0,52] (4,34 statt 4,04). In der 1. Messung war in schwelle mit "geht" der erste Versuch knapp belegt schlechter (-0,65 [-1,44, -0,02]), auf 120 neuen Saaten nicht (+0,22 [-0,04, +0,52]).
6 formal bestanden, sagt aber nichts über den Nutzen: Beide Fassungen lebten in allen 80 Leben genau gleich. In einem nachgeprüften Leben kannte er dort nur zehn Dinge mit Eigenschaften und fand keine geprüfte Regel.
Prüfreiz bleibt: ohne "geht" früher in allen drei Welten mit Gesetz (frueh +0,38, +0,25, +0,27), dafür in vergleich etwas mehr Vergebliches (+0,9 Punkte). Mit "geht" kein Unterschied.
Vergleich "gewichte" (ohne Hürde): echte Blöcke 0,052 statt 0,093 [Unterschied 0,034 bis 0,049], also deutlich besser als die Regeln; in den Gesetzwelten nicht belegt anders; ohne Gesetz klar schlechter (0,327 statt 0,271), weil es immer etwas glaubt.
Folge: nicht alle Hürden bestanden, daher kein Vorschlag für den Server. Naheliegend: viele kleine Gewichte, die sich wie die Regeln erst durch richtige Vorhersagen bewähren müssen.

# Zweite Fassung: `regeln="bewährt"` (festgelegt am 27.12.2026, vor der Messung)

`kortex/bewaehrt.py`: geprüfte Regeln und dazu viele kleine Gewichte, die erst mitreden, wenn ihre Vorhersagen sich bewährt haben. Entscheidung für den Versuch: Koordinator, nicht der Nutzer.
Eingestellt mit den Saaten 1000 bis 1039, Code danach unverändert. Verworfen beim Einstellen: bei Fehlern mit allen Aussagen vorsichtiger werden (kein Nutzen nach einem Umbruch).
1. Echte Blöcke (164000 bis 164199): Fehler belegt kleiner als bei "regeln".
2. Gesetzwelten (165000 bis 165099, 100 Versuche): Fehler belegt kleiner als bei Übertragen in allen drei Welten mit Gesetz und in keiner der vier belegt größer als bei "regeln".
3. Aberglaube: höchstens 10 % falsche Aussagen in jeder Welt mit Gesetz, auch nach dem Umbruch (165200 bis 165299). In der Welt ohne Gesetz höchstens 10 % der Fälle mit Aberglauben.
4. Handeln in Regelland (166000 bis 166059, alle vier Arten, mit und ohne "geht"): gegen "an" hfrueh in mindestens einer der Welten vergleich und schloss mit "geht" belegt besser; erst, gelungen, hfrueh und Tode in keiner der acht Welten belegt schlechter. Nur ein einzelner Ausreißer darf einmal nachgemessen werden, mit doppelt so vielen Saaten.
Alle bestanden: Vorschlag an den Nutzer, es auf dem Testserver zu versuchen, sobald der Körper Eigenschaften von Werkzeugen meldet. Sonst nicht. Wo "bewährt" nur 1 oder 2 verfehlt, bleibt "regeln" die einfachere Wahl.

## Ergebnis der zweiten Fassung (`ergebnisse/2-*`): alle vier Hürden bestanden
1: echte Blöcke 0,059 statt 0,086 (regeln) [-0,032, -0,022] und 0,152 (Übertragen); mit nie besessener Eisenspitzhacke 0,050 statt 0,115.
2: gegen Übertragen -0,156, -0,079, -0,021, alle belegt; gegen "regeln" nirgends belegt schlechter.
3: höchstens 6 % falsche Aussagen ohne und 8 % nach dem Umbruch; Aberglaube in der Welt ohne Gesetz in höchstens 8 von 100 Fällen (nach dem Umbruch).
4: vergleich mit "geht": hfrueh +0,56 [+0,32, +0,81]; schloss +0,24 [-0,05, +0,51], nicht belegt. Kein Maß der Hürde in einer der acht Welten belegt schlechter. Ohne "geht" ist der erste Versuch in allen vier Welten belegt öfter gut (+0,7 bis +3,1 Punkte).
Grenzen: Beim Handeln ist kein Vorteil gegenüber "regeln" zu sehen, nur beim Vorhersagen. Lebt er in der Welt ohne Gesetz und der Körper meldet "geht", hat er in 21 von 60 Leben einen Aberglauben (regeln: 20). Er äußert sich dort zu 10 % der Fälle, und es schadete ihm nicht messbar. Die Hürde galt nur für das reine Vorhersagen.
Nie im Spiel gemessen.

Fall Kortex6 (`pruefen/zufallsfolge.py`): **nicht verhindert**. Die Regeln schätzen nur Gelingen und Gefahr, nicht, was eine Handlung einbringt. Nach einem Zufall und elf Ablehnungen glaubt er mit und ohne Regeln, Platzieren bringe sicher einen Stamm. Die Korrektur macht der Kern-Thread in weltmodell.py.

# Dritte Fassung: Regeln früher finden (Hürde festgelegt am 28.12.2026, 15:00 UTC, vor dem Bauen und Messen)
Anlass: Server-Versuch verfehlt, in einer Stunde (rund 430 Handlungen) entstand fast keine Aussage. Beauftragt vom Koordinator, nur in der Kopie.
Ein späterer Server-Versuch soll je Abschnitt 3 Stunden dauern, rund 1300 Handlungen. Damit er etwas zeigen kann, muss die erste geprüfte Regel nach höchstens 430 Handlungen stehen, also im ersten Drittel.
Einstellen: Server-Tagebücher regeln/a1 und a2 (10 Leben) und Übungswelt-Saaten 167000 bis 167099. Prüfen: a3 und a4 (10 Leben) und Saaten 168000 bis 168199. Die Auswertung a1 bis a4 der alten Fassung ist schon bekannt, einzelne Blöcke aus a3 und a4 habe ich dabei gesehen.
1. Früh genug: In den 10 Prüf-Leben sagt er bis Handlung 430 in mindestens 5 Leben etwas über nie gesehene Blöcke, zusammen mindestens 20 Aussagen.
2. Richtig: davon mindestens 80 %, und mehr als beim Tipp auf die bisherige Mehrheit an denselben Blöcken.
3. Kein Aberglaube: In der Welt ohne Gesetz höchstens 10 von 100 Leben mit falscher geprüfter Regel (wie bisher gemessen).
4. Nicht schlechter: Vorhersagefehler bei echten Blöcken und in den Gesetz-Welten nicht belegt schlechter als "bewährt".
Fehlt 1, gibt es keinen neuen Server-Versuch dieser Art.

Ergebnis, 1. Messung (`kortex/frueh.py`, KLARHEIT 0,1, SICHER 0,8): **nicht bestanden.**
1. bestanden: 37 Aussagen in 9 von 10 Leben ("bewährt": 6 in 3). 2. bestanden: 37 von 37 richtig, Mehrheitstipp an denselben 24.
3. Aberglaube nach 20, 40, 80 Versuchen 2, 1 und 4 von 100, nach nur 10 Versuchen aber 13. Die Hürde nannte keine Zahl der Versuche; gerade nach wenigen soll er sprechen, deshalb gilt sie als verfehlt.
4. Gesetz-Welten belegt besser, echte Blöcke schlechter (0,073 statt 0,063), vor allem mit bloßer Hand.
Änderung: Die Mischung spricht nur, solange zu dieser Frage noch nichts Geprüftes da ist, und SICHER wird neu eingestellt (Saaten 167000 bis 167099, a1 und a2).
2. Messung, gleiche Hürde, Punkt 3 jetzt ausdrücklich nach 10, 20, 40 und 80 Versuchen, frische Saaten 168200 bis 168399. a3 und a4 sind dann nicht mehr ganz frisch, andere passende Tagebücher gibt es nicht. Danach wird nicht weiter nachgestellt.

Ergebnis, 2. Messung (`frueh.py`, KLARHEIT 0,1, SICHER 0,85, mit zusammengesetzten Regeln; `ergebnisse/2026-12-28-frueh2-*`): **bestanden**, nur in der Kopie.
1. 28 Aussagen in 8 von 10 Leben bis Handlung 430 (verlangt 20 in 5; "bewährt": 6 in 3).
2. 28 von 28 richtig, Mehrheitstipp an denselben 22. Vorsicht: Es sind in allen Leben fast dieselben gut zwölf Blockarten, also keine 28 unabhängigen Belege, und a3/a4 waren nicht mehr ganz frisch.
3. Aberglaube nach 10, 20, 40, 80 Versuchen: 4, 2, 2, 1 von 100.
4. Echte Blöcke +0,0005 [0,0000, +0,0015], nur in 1 von 60 Proben überhaupt anders. Gesetz-Welten belegt besser (−0,018, −0,043, −0,023).
Nicht Teil der Hürde, Leben in der Übungswelt (je 30, mit "geht"): erster Versuch an Neuem gelingt belegt öfter als mit "bewährt" (+2,9 und +2,2 Punkte), sonst kaum Unterschied, nirgends belegt schlechter. Rechenzeit fast doppelt (7,7 statt 4,2 s je Leben).
Offen vor einem Server-Versuch: warum die Kortexe mit Regeln doppelt so oft gruben.
Verbrauchte Saaten: 167000-167099, 168000-168059, 168000-168099, 168200-168299, 168300-168329. Der erste Umbruch-Lauf (168100-168139) wurde abgebrochen; ein plötzlicher Gesetzeswechsel ist mit "früh" nicht gemessen.
