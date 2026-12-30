# Sprachteil Stufe 4: drei erzählende Netze, Farben (festgelegt 30.12.2026 01:25 Uhr, bevor ein frisches Leben fertig gesammelt war)
Fassung: CHOR=3, DARF=3, GEH WIE_GANZ 5, WIE_TREFF .5, WIE_NAH .35, SICHER .35 (ende.sh). Frische Leben 176500-176643 (144). Einmal messen, kein Nachstellen. Vergleich S1 am selben Leben. Auswertung: auswerten_s5.py frisch4 -end.
1. Neue Verbindungen: untere Grenze der 95%-Spanne >= 70 %.
2. Besser als S1: untere Grenze des Unterschieds über 0 und mindestens 3 Punkte.
3. Gesagtes >= 93 % richtig und höchstens 1 Punkt unter S1.
4. Falsch erzählt <= 1,5 %.
5. Farben: bekannte Dinge >= 80 %, neue Dinge >= 60 %.
6. Lagen: neue Paare >= 80 %, mindestens 17 von 19 Satzarten >= 70 %, meint anderes <= 3 %.
7. Lagen verdrängen das Erzählen nicht (höchstens 2 Punkte).
Abgebrochene Leben werden genannt und nicht eingerechnet.
Vorher: 72 gebrauchte Leben S1 70,9 -> 78,2 % (5 Netze 79,7 %, +1,5 Punkte [0,5; 2,4], aber 1,7-mal so viel Rechnung, deshalb 3). 12 Übungsleben Gesamtfassung: alle 7 gehalten (82 %, Farben 94 %).
0db13f7de368c1462014f0d869239747ec761bde8819eb375251ceca4d02b763  kortex/sprachteil.py
e7c700cfde48d8e01365ee7988f1b1365a1a9b1e6e18805ba1d329e6992e1967  kortex/gespraech.py
428c79ab3c41f94524db7e57265ddf659b9905f72a24bec03ce548a0cabd2ce1  pruefen/zwei.py
0196d9c37d0e2436a3f3e02bdfd2e65d505716b249b994428a34d82108d6eec8  pruefen/sprachteil_messen.py
b1b8a24aeb49ec0337e23aa91ca1dc5eb238ca66ca90c5c806e50a966aad8d91  welt/lagen_saetze.json
99dff80b6e4c669a28e828d66090cd933f792e59883a71aa60fa510f6b511e10  auswerten_s5.py
1b69e993069d222e392924624ac72af3d784299553ea21afe4e2a5bc62952dad  ende.sh
adbd2c0988390d6633a820e4cacdeecf88ea3b37f458df866a616e0d5983780d  s3.sh
9956710e8fe11017980a459c954f71926b53e3b5d374df60d108ac1ac5490608  var.sh

## Ergebnis (30.12.2026 06:30, 144 von 144 Leben, einmal gemessen, Saaten verbraucht): 6 von 7 gehalten, Hürde 4 VERFEHLT
```
144 Leben
neu          0.8066   95%-Spanne 0.7775 bis 0.8356
s1           0.7212   95%-Spanne 0.691 bis 0.7484
plus         0.08542   95%-Spanne 0.06732 bis 0.103
gut          0.947   95%-Spanne 0.9404 bis 0.9534
gut1         0.9469   95%-Spanne 0.9411 bis 0.9526
falsch       0.01506   95%-Spanne 0.01084 bis 0.01955
falsch1      0.006399   95%-Spanne 0.004148 bis 0.008832
sagt         0.865   95%-Spanne 0.8531 bis 0.876
sagt1        0.8238   95%-Spanne 0.812 bis 0.8355
verdraengt   -0.0034   95%-Spanne -0.008741 bis 0
fremd        0.9327   95%-Spanne 0.9262 bis 0.9395
bekannt      0.9353   95%-Spanne 0.9296 bis 0.9408
lage_gut     0.9867   95%-Spanne 0.9844 bis 0.989
anderes      0   95%-Spanne 0 bis 0
farbe        0.9134   95%-Spanne 0.8901 bis 0.9344
farbe_fremd  0.809   95%-Spanne 0.7674 bis 0.8507
arten        19   95%-Spanne 19 bis 19
1 neue Verbindungen sicher >= 70 % gehalten
2 sicher besser als S1, mindestens 3 Punkte gehalten
3 Gesagtes >= 93 % richtig, höchstens 1 Punkt unter S1 gehalten
4 falsch erzählt <= 1,5 % VERFEHLT
5 Farben bekannt >= 80 %, fremd >= 60 % gehalten
6 Lagen fremd >= 80 %, 17 von 19 Satzarten, meint anderes <= 3 % gehalten
7 Lagen verdrängen nichts (<= 2 Punkte) gehalten

```
- Neue Verbindungen 72,1 % -> 80,7 % (+8,5 Punkte, Spanne +6,7 bis +10,3). Farben 91 % bei bekannten, 81 % bei neuen Dingen (vorher 26 und 32 %). Alle 19 Satzarten über 70 %.
- Verfehlt: falsch erzählt 1,51 % (Grenze 1,5 %). S1 hatte 0,64 %. Er traut sich mehr und irrt sich dabei öfter, der Anstieg ist echt (Spannen überlappen nicht).
- 05:11-05:15 lief kurz ein Helfer auf großen Kernen (helfer.sh) für 176610-176643. Wegen 94 °C abgebrochen, seine Dateien gelöscht, die Hauptmessung hat alle Leben selbst gerechnet. Rechnung hängt nicht vom Kern ab.
