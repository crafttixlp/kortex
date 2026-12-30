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
