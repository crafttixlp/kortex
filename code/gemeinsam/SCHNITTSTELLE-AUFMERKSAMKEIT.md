# Vorschlag: Aufmerksamkeit

Ergänzt `../SCHNITTSTELLE.md`. Alles freiwillig; ein Körper ohne diese Felder läuft wie bisher.

Körper -> Kortex
- `hallo`: zusätzlich `reaktionen:["ausweichen","zuwenden"]`. Nur mit beiden achtet Kortex auf Signale. Nicht unter `faehigkeiten` aufführen.
- `ereignis` mit art `signal`, daten {namen:[text]}: Während der laufenden Handlung ist plötzlich etwas aufgetaucht. Je Handlung zählt nur das erste.
- `ereignis` mit art `schaden` wie bisher, sofort wenn er entsteht (das ist der Schmerz).

Kortex -> Körper, wenn er reagiert
- erst `abbruch` der laufenden Handlung (endet wie bisher mit `ergebnis` und `wahrnehmung`)
- dann `aktion` mit faehigkeit `ausweichen` (ohne Argument) oder `zuwenden` {signal:name}, beantwortet wie jede Aktion
