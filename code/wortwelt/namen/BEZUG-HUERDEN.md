# Bezug: welche Worte im Satz zusammengehören (30.12.2026)
Von Le freigegeben: Kortex soll merken, dass "den" in "Siehst du den Ball? Gib mir den" der Ball ist, und Sätze in ungewohnter Folge verstehen.
Code: kortex/bezug.py, Schalter `Worte.BEZUG` (Standard aus), Übungswelt welt/bezug.py, Messung pruefen/bezug_dazu.py.
Angelegt und gelernt: siehe Kopf von kortex/bezug.py.

## Beim Einstellen gefunden (Übungsleben 1003, 1004, ab kortex9)
- Er zählte Worte, ohne auf ihre Stelle zu achten: "da ist der Eimer, leg das Brot daneben" wurde zu "leg den Eimer neben das Brot".
- Beiläufige Worte ließen ihn eine Bitte für ein "dies, aber nicht das" halten.
- Fehler in der Welt: "streichle Mama" geht dort seit den Gefühlen nur bei Traurigen, wurde aber verlangt und als Fehler gezählt. Frühere Zahlen zu Streicheln
  (52 % im langen Lauf) und damit die 64 % für nie geübte Formen sind deshalb etwas zu niedrig. In bezug.py verlangt es niemand mehr, in beiden Vergleichsgruppen.
- Einstellen ab kortex9, 6000 Handlungen, mit / ohne Lernweg: Fürwort 67 / 26 %, nie geübter Satzbau 71 / 64 %.

## Hürden, vor der Messung festgelegt
8 frische Leben von null an (Saaten 150670-150677, pruefen/vom_anfang.py), danach je 10000 Handlungen Unterricht, einmal mit und einmal ohne den Lernweg, sonst gleich.
Geprüft ohne Rückmeldung mit Satzmustern eines anderen Verfassers, die niemand vor der Messung gelesen hat (a: ungewohnter Satzbau, b: nur Fürwort, je 132 Muster).
1. Fürwort (b): im Mittel mindestens 65 %, und mindestens 20 Punkte besser als ohne Lernweg.
2. Fürwort, wenn zwei Dinge genannt sind (Geschlecht entscheidet): mindestens 60 %.
3. Ungewohnter Satzbau (a): mindestens 75 % (so viel verlangt Stufe 1 im Kindergarten), und mindestens 5 Punkte besser als ohne Lernweg.
4. Verlernen: Bitten, Folge, Orte (Mittel aus ort, neben usw., nur ding), Fragen, Garten, Zahlen: jede Gruppe höchstens 3 Punkte schlechter als vorher im selben Leben, im Mittel über die Leben.

## Ergebnis (8 frische Leben, 30.12.2026): drei von vier Hürden gehalten, eine verfehlt
| Prüfung | vorher | nach Unterricht ohne Lernweg | mit Lernweg | Hürde |
|---|---|---|---|---|
| 1. Fürwort | 24,1 | 28,4 | 75,5 | 65 und +20: gehalten |
| 2. Fürwort bei zwei Dingen | 28,8 | 31,6 | 69,2 | 60: gehalten |
| 3. ungewohnter Satzbau | 71,6 | 74,8 | 84,5 | 75 und +5: gehalten (9,8 Punkte, Standardfehler 1,4) |
| 4. Bitten / Folge | 84,4 / 95,6 | 87,0 / 96,7 | 87,5 / 98,0 | gehalten |
| 4. Fragen / Garten | 85,0 / 95,5 | 84,6 / 97,8 | 82,4 / 96,8 | gehalten |
| 4. Orte | 69,9 | 74,0 | 65,7 | höchstens 3 schwächer: **verfehlt** (4,2) |
| 4. Zahlen | nie gelernt | 95,8 | 95,3 | vorher nicht vergleichbar, gegen "ohne" gleich |

Orte: Es liegt vor allem an "neben usw." (siehe ergebnis/bezug/auswertung.txt).
Der ungewohnte Satzbau war in diesen Mustern leichter als in saetze_frei.json (gewöhnliche Tätigkeitsworte); mit der Kindergarten-Prüfung ist die Zahl nicht direkt vergleichbar.
Schwach: "öffne" mit Fürwort (54 %), zwei Dinge in einem einzigen Satz (60 %).

## Zweite Messung, festgelegt am 30.12.2026 vor dem Lauf
Geändert seit der ersten: Steht ein zweites Ding im Satz, wägt er ab, ob es nur sagt, wo das erste liegt ("die Banane neben dem Ball"), auch danach, ob es davor oder dahinter
genannt ist. Im Unterricht kommen Ortssätze öfter vor (WO .8 statt .5) und die Hälfte statt vier Fünftel der übrigen Bitten sind Fürwort-Bitten (BITTEN .5).
An vier Übungsleben (150670, 150671, 150673, 150677, je 240 Fragen): Orte 72,2 statt vorher 71,7 %, Fürwort 77 %.
Hürden 1 bis 4 unverändert. Neue frische Leben 150678-150685, neue geheime Muster (wieder je 132, anderer Verfasser, vorher von niemandem gelesen), sonst gleicher Ablauf.
