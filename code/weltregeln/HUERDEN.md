# Weltmodell: eigene Regeln, Netz oder beides? Hürden (festgelegt am 30.12.2026, vor der Messung)

Frage von Le: Wie soll Kortex sich vorstellen, was als Nächstes geschieht? Verglichen wird, wer mit **wenig** Erfahrung richtig vorhersagt.
Drei Aufgaben: `bloecke` (Blockwelt aus `kortex-versuch/`), `trueb` (dieselbe mit Zufall: jede fünfte Änderung bleibt aus, jede 200. Zelle ändert sich grundlos), `wesen` (Schritt eines Jägers oder Schützen, in einem von fünf Fällen Unfug).
Ein Erlebnis in der Blockwelt = ein Schritt einer Welt mit 800 Zellen. Bei Wesen = ein Schritt eines Wesens.
Eingestellt an den Saaten 1000 bis 1002: beim Netz Lerndauer und Gewichtsabbau, beim Regelfinder nichts nachgestellt. Gemessen einmal mit 240000 bis 240007, gepaart je Saat, 95-%-Bootstrapspanne.

1. `bloecke`, 10 Erlebnisse: Regeln belegt besser als das Netz, bei F1 und beim Fehler nach 20 Schritten im Kopf.
2. `trueb`, 10 Erlebnisse: dasselbe.
3. `wesen`, 1000 Fälle: Netz belegt besser als Regeln.
4. Mischung: in keiner Aufgabe und bei keiner Menge im Mittel mehr als 0,02 schlechter als das jeweils Bessere von beiden.
5. Mischung ab 10 Erlebnissen (Wesen ab 300) belegt besser als die einfache Tabelle.

Die Mischung wird empfohlen, wenn 4 und 5 halten. Halten 1 und 2, aber 4 nicht: Regeln für Blöcke, Netz für Wesen, fest zugeteilt.
Beim Einstellen fiel auf: Die Mischung nahm bei Wesen mit 30 und 100 Fällen die Regeln, obwohl das Netz schon besser war. Hürde 4 kann daran scheitern. Sie wird deshalb nicht gelockert.

**Vorteil für die Regeln, vorab gesagt:** Die Blockwelt besteht selbst aus kurzen Wenn-dann-Regeln mit direkten Nachbarn. Das kommt dem Regelfinder entgegen. Bei Wesen kommen Abstände und Vergleiche dazu, die beide Seiten fertig bekommen.

## Ergebnis (30.12.2026, `ergebnisse/2026-12-30-vergleich.*`, 8 Saaten, einmal gemessen, 240000 bis 240007 verbraucht)
1. Gehalten: F1 1,000 statt 0,978, +0,022 [+0,016, +0,028]. Fehler nach 20 Schritten im Kopf 0,1 statt 10 % der veränderten Zellen.
2. Gehalten: F1 0,998 statt 0,878, +0,120 [+0,113, +0,129]. Fehler im Kopf 1,0 statt 42 %.
3. Gehalten: Netz trifft 45,7 statt 39,3 % der Schritte, +0,064 [+0,043, +0,089]. Mehr als 56 % sind wegen des Zufalls nicht möglich.
4. **Verfehlt:** Mit sehr wenig Erfahrung wählt die Mischung zu oft falsch: `trueb` mit 1 und 3 Erlebnissen (-0,044 und -0,027), `wesen` mit 30 Fällen (-0,026).
5. Gehalten.

**Folge, wie vorher festgelegt: Regeln für Blöcke, Netz für Wesen, fest zugeteilt.** Die selbst wählende Mischung wird nicht empfohlen.
Nicht vergessen: Die Blockwelt besteht aus kurzen Regeln und kommt dem Regelfinder entgegen. Das Ergebnis sagt nichts darüber, ob es in Minecraft genauso ist.
