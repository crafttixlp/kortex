# Hilft mehr Übungszeit? (28.12.2026, festgelegt 19:02 UTC vor der Messung)

Frage von Le: Lohnt es sich, Kortex viel länger üben zu lassen? Feste Kopie von wortwelt/heim (18:52 UTC), nichts am Lernen geändert.
8 frische Leben von null an (Saaten 176016-176023): 24000 Handlungen Zuhause, danach nur noch Gespräche (bisher 5000 Handlungen, hier bis 40000, also achtmal so viel).
Geprüft nach 2500, 5000, 10000, 20000 und 40000 Handlungen, ohne Rückmeldung, je 30 Fragen in 12 Arten und bis zu 60 Nachfragen, dazu alte Bitten.

- **Mehr Zeit hilft:** Mittel aller Fragearten nach 40000 mindestens 5 Punkte besser als nach 5000, und in mindestens 6 von 8 Leben besser.
- **Er bleibt stehen:** von 10000 auf 40000 weniger als 2 Punkte dazu.
- **Altes bleibt:** Bitten nach 40000 höchstens 3 Punkte schlechter als nach 5000.
- **Er spricht reicher:** richtige Antworten im Mittel mindestens 0,5 Worte länger. Dazu als Auskunft: Anteil ab 4 Worten und Anteil verschiedener Sätze.

Grenzen: Die Eltern sind simuliert und reden immer aus demselben Vorrat an Sätzen. Mehr Zeit heißt hier nicht mehr Abwechslung. Bekannter Fehler dieser Fassung: seltene neue Worte in Bitten hält er für Vertipper und lernt sie nie (laut Wörter-Thread).
Gerechnet mit PyPy 7.3.19. Probe: 1500 Handlungen Zuhause und 1500 Gespräche verlaufen genau gleich wie mit CPython.

## Ergebnis (28.12.2026, 8 frische Leben 176016-176023, die letzten vier auf Les PC)
| Gespräche | 2500 | 5000 | 10000 | 20000 | 40000 |
|---|---|---|---|---|---|
| Fragen richtig % | 76,3 | 84,8 | 86,0 | 87,6 | 86,9 |
| Bitten richtig % | 87,3 | 87,5 | 88,1 | 87,7 | 85,8 |
| Worte je richtige Antwort | 2,29 | 2,38 | 2,39 | 2,39 | 2,39 |
| Falsche Antworten % | 6,7 | 5,6 | 7,8 | 6,5 | 8,3 |

- Mehr Zeit hilft: **verfehlt.** +2,1 Punkte statt 5 (in 6 von 8 Leben besser).
- Bleibt stehen: **ja.** Von 10000 auf 40000 nur +0,9 Punkte.
- Altes bleibt: gehalten (-1,7 Punkte, erlaubt 3).
- Spricht reicher: **verfehlt.** +0,01 Worte statt 0,5.
- Einzelne Leben schwanken stark (176016: 96,1 nach 20000, 79,3 nach 40000). "Zeit" fiel von 86 auf 70 %, "Tat" stieg von 88 auf 98 %, "Name" von 73 auf 94 %.

Schluss: Lange Nächte mit derselben Übungswelt lohnen sich nicht, etwa 5000 bis 10000 Gesprächshandlungen reichen. Dass es an der kleinen Welt und am Rahmenfüllen liegt, ist eine Vermutung und hier nicht geprüft.
