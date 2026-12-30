# Sprechen lernen, Stufe 1 und 2: zuhören und erste Wörter. Hürden (30.12.2026, vor der Messung)

Auftrag von Le: Kortex soll selbst sprechen lernen wie ein Mensch, egal auf welchem Weg, und es weitergeben können.
**Er bekommt:** was er gerade erlebt (Zeichen ohne Namen, immer mit Unwichtigem daneben) und einen Satz dazu. Spricht er selbst: ob man ihn verstand. **Er bekommt nicht:** Wortlisten, Grammatik, Etiketten, ein vortrainiertes Netz.
**Lehrer:** 960 Sätze, einzeln geschrieben von einem Sprachmodell (Claude Haiku). Vergleich `muster`: vier feste Sätze je Lage, gleich oft gehört.
**Prüfung:** 304 geheime Sätze von zwei anderen Schreibern (Claude Sonnet: junge Leute im Chat, mit Tippfehlern. Claude Opus: zwei Erwachsene). Niemand hat sie vor der Messung gelesen, auch ich nicht. Sechs Verbindungen, etwa "Eisen brauchen", kamen beim Lernen nie vor.
Eingestellt an zurückgelegten Lehrersätzen, Saaten 1000 bis 1005. Gemessen einmal, 8 Leben, Saaten 242000 bis 242007, je 3000 Sätze.

1. Lage (5 möglich) verstehen: Lehrer mindestens 10 Punkte besser als feste Muster, belegt.
2. Lage mindestens 65 % richtig, genanntes Ding (von 30) mindestens 85 %.
3. Nie gehörte Verbindungen: beides zusammen mindestens 50 % richtig.
4. Er sagt selbst verständliche Wörter: mindestens 90 % der Dinge und der Lagen.
5. Weitergeben: Ein zweiter Kortex, der nur den ersten hört, spricht mindestens 80 % verständlich und versteht mindestens 70 % von dem, was der erste versteht.
6. Das Werben der Wörter um Bedeutungen ist beim Ding belegt besser als bloßes Mitzählen.

Der endgültige Beweis fehlt danach noch: Sätze von echten Menschen. Prüfsätze eines Sprachmodells sind dem Lehrer ähnlicher.
Prüfsätze SHA-256: fb95827ecb1239e9c7de01e87c19db3aede467ef1eb7ba7eccad899a7500bd7e
Prüfsätze SHA-256: 7b420be0f30e3d716d656450fe5219c3fd9c7585cd7a02f45300d6d0838270f2

## Ergebnis (30.12.2026, `ergebnisse/2026-12-30-erste-woerter.*`, einmal gemessen, Saaten 242000 bis 242007 verbraucht): 5 von 6 gehalten
1. Gehalten: Lage 78 statt 67 %, +11 Punkte [5, 17].
2. Gehalten: Lage 78 % [74, 82], Ding 98 % [96, 99].
3. **Verfehlt:** nie gehörte Verbindungen 35 % [21, 50] statt 50 %. Die festen Muster schaffen hier 61 % [45, 78].
4. Gehalten: 100 % der Dinge und Lagen. Das schaffen auch die Muster und das Mitzählen, die Rückmeldung trägt hier viel.
5. Gehalten: Der zweite Kortex spricht zu 100 % verständlich und versteht 78 % von dem, was der erste versteht. Der dritte hält das Niveau. Neue Verbindungen verstehen beide kaum (11 und 9 %).
6. Gehalten: Ding, Werben gegen Mitzählen +28 Punkte [23, 32].

**Zu 3:** Hört er ein Ding nur in einer Lage, hält er die Lage für einen Teil der Bedeutung: "Spinne" kennt er nur vom Sterben, also denkt er auch beim Angriff an Tod (Lage bei Angriff + neu: 2 %). Kinder machen denselben Fehler, bis sie das Wort in mehreren Lagen hören.
Die Prüfsätze liegen jetzt als `saetze/verbraucht-2026-12-30.jsonl` hier und taugen nicht mehr zum Prüfen.

# Zweite Messung: nie gehörte Verbindungen (30.12.2026, vor der Messung)
**Änderung:** Beim Verstehen redet ein Wort, das vor allem etwas anderes meint, kaum noch mit (`NUR`, `NOTFALLS` in `ohr.py`). "Spinne" meint die Spinne, nicht das Sterben. Eingestellt an den verbrauchten Prüfsätzen, Saaten 1000 bis 1005. Ein Versuch, das schon beim Hören zu erzwingen, machte alles schlechter und flog heraus.
**Prüfung:** 296 neue geheime Sätze von zwei Schreibern mit anderen Rollen, davon 168 zu 14 nie gehörten Verbindungen, acht davon ganz neu ("Diamant brauchen", "Bett finden"). Ungelesen. 8 Leben, Saaten 242100 bis 242107, einmal.
1. Nie gehörte Verbindungen: beides zusammen mindestens 50 %.
2. Dort belegt besser als vorher.
3. Bekannte Verbindungen höchstens 10 Punkte schlechter als vorher (beim Einstellen waren es 9).
4. Nie gehörte Verbindungen: höchstens 5 Punkte schlechter als mit festen Mustern.
5. Insgesamt Lage mindestens 65 %, genanntes Ding mindestens 85 %.
6. Weitergeben wie Hürde 5 oben: spricht mindestens 80 %, versteht mindestens 70 % vom ersten.
Prüfsätze SHA-256: 56ea8be0bd58c174a0c42c7f8159a80e2246fdf2e67e3b390be1b3e0fc0669f6
Prüfsätze SHA-256: e56b92b4620bf9cd253211fb0b53c775ed4fb044165628482763883757e7fe6e

## Ergebnis (30.12.2026, `ergebnisse/2026-12-30-verbindungen.*`, einmal gemessen, Saaten 242100 bis 242107 verbraucht): 4 von 6 gehalten
1. Gehalten: 73 % [68, 79].
2. Gehalten: +20 Punkte [15, 25] gegen vorher (54 %).
3. **Knapp verfehlt:** bekannte Verbindungen gut 10 Punkte schlechter [-14, -7], 76 statt 86 %.
4. Gehalten: 17 Punkte besser als feste Muster [9, 26].
5. Gehalten: Lage 77 %, Ding 97 %.
6. **Verfehlt:** Der zweite Kortex spricht zu 100 % verständlich, versteht aber nur 61 % von dem, was der erste versteht (neue Verbindungen 20 %).

**Entscheidung:** Die Änderung bleibt. Neue Verbindungen verstehen heißt Sprache verstehen; der Verlust bei bekannten kommt daher, dass er sich dort vorher auf Gewohnheit stützte ("Diamant" heißt schon "gefunden"). Im Spiel sieht er die Lage zusätzlich selbst.
**Zu 6:** Der Schüler hört je Lage fast immer dasselbe Wort und kennt andere Ausdrücke dafür nicht. Er braucht einen Meister, der abwechslungsreicher spricht, oder zusätzlich Menschen.
Prüfsätze jetzt in `saetze/verbraucht-2026-12-30b.jsonl`.
