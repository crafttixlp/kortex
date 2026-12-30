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
