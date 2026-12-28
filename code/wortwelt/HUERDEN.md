# Hürden: Wörter durch Erleben (festgelegt am 27.12.2026, vor der Messung)

Eingestellt mit den Saaten 1000 bis 1011. Gemessen einmal mit `pruefen/messen_worte.py`, Saaten 150000 bis 150029, je Leben 4500 Handlungen. Danach 40 Bitten je Prüfung, ohne Lob, Tadel oder Lernen aus den Antworten.
Richtig ist nur: genau die verlangte Handlung mit dem richtigen Ding (und Ziel) beim ersten Versuch. "Belegt": 95-%-Spanne (Bootstrap über die Leben, gepaart je Saat) ohne 0.
Fassungen: Kortex; Kortex mit lauter erfundenen Wörtern (ganzes Leben); "sack" (Kortex ohne Satzbau); "stur" (zählt nur gemeinsames Vorkommen); Zufall; Kortex mit vertauschten Wörtern in der Prüfung. Zur Auskunft, ohne Hürde: Kortex ohne Vormachen nach Fehlern.

1. Nie Gehörtes: Farbe und Ding in einer Zusammenstellung, die er weder gehört noch gesehen hat; gleiches Ding in anderer Farbe und gleiche Farbe an anderem Ding liegen daneben. Mindestens 70 % richtig und belegt besser als stur und Zufall.
2. Es liegt an den Worten: Mit vertauschten Wörtern höchstens 10 % richtig.
3. Kein Vorwissen: Mit erfundenen Wörtern ebenfalls mindestens 70 %.
4. Satzbau: "Leg A neben B" und umgekehrt, mindestens 70 % und belegt besser als "sack".
5. Neues Wort: Ein nie gesehenes Ding wird dreimal benannt, dann in einer vierten Farbe verlangt. Mindestens 50 % und belegt besser als Zufall.
6. "heiß": Von zwei fremden Dingen heißt es über eins "das ist heiß", über das andere "das ist klein", im selben Ton. In freier Zeit fasst er das heiße belegt seltener an.
7. Der Schalter ist aus wie bisher, und wo niemand spricht, verläuft das Leben mit und ohne gleich (Tests).

Bestanden heißt: In den gemeinsamen Kern kommt es nur, wenn 1 bis 4 und 7 bestanden sind, zunächst als Schalter, der aus ist.

## Ergebnis (30 Leben, `ergebnisse/2026-12-27-worte.*`): alle Hürden bestanden
1. Nie Gehörtes: 0,805 [0,778, 0,833], stur 0,117, Zufall 0,003. Bestanden.
2. Vertauschte Wörter: 0,006. Bestanden.
3. Erfundene Wörter: 0,805, in jedem Leben genau gleich. Das muss so sein, weil nichts von der Schreibung abhängt; es zeigt nur, dass kein Vorwissen drinsteckt.
4. Satzbau: 0,962 [0,930, 0,988], ohne Satzbau 0,296. Bestanden.
5. Neues Wort nach dreimal Hören: 0,577 [0,513, 0,642], Zufall 0,005. Bestanden, aber der schwächste Teil.
6. "heiß": in 0 von 30 Leben angefasst, das andere in 27 von 30. Bestanden. Gegenprobe (`pruefen/gegenprobe_heiss.py`, Saaten 1000 bis 1011, 2000 Handlungen): Vertauscht man die Sätze, meidet er das andere Ding; sagt man zweimal "klein", meidet er keins. Nach 2000 Handlungen kennt erst die Hälfte der Leben das Wort.
7. Tests bestanden (`test_worte.py`, `test_kern.py`, `test_strom.py`, `test_personen.py`).
Auskunft: Ohne Vormachen nach Fehlern nicht belegt anders (0,812), er lernt am Anfang nur langsamer. Je Leben rund 2900 gehörte Sätze, davon 720 Bitten.

Grenzen: Die Eltern sind simuliert und benutzen nur rund zehn Satzformen. Aussehen kommt als saubere Zahlen, nicht als Bild. Nur Farbe, Größe, Ding, Lage und Handlung, kein "gestern", kein "nicht", keine Mehrzahl. Gemessen ohne Netze, Gedankenstrom, Muster und Begriffe, im selben Prozess statt über TCP. Er versteht nur, er spricht noch nicht. Saaten 150000-150029 sind verbraucht.

### Berichtigung (27.12.2026, nachträglich)
Die Prüfung war an einer Stelle zu nachsichtig: Bei "nimm X" zählte auch, wenn er X nahm und es danach gleich weitergab oder weglegte. Dieselben 30 Leben streng nachgerechnet (`ergebnisse/2026-12-27-worte-streng.jsonl`): nie Gehörtes 0,767 [0,734, 0,803] statt 0,805, neues Wort 0,542 [0,478, 0,608] statt 0,577, Satzbau unverändert 0,962, vertauscht 0,004, Zufall 0,001. Alle Hürden bleiben bestanden. Die Vergleichsfassungen sind nicht neu gerechnet; streng können sie nur gleich gut oder schlechter sein.
