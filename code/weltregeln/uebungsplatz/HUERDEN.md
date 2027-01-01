# Übungsplatz: Hürden (festgelegt am 31.12.2026 während des Hauptlaufs, bevor Daten daraus angesehen wurden)

Frage: Lernt er aus eigenen Griffen, was danach von allein mit der Zelle und ihren Nachbarn geschieht?
Ein Fall = eine Zelle in den 4 Sekunden nach einem eigenen Griff (`folgen.py`). Gelernt wird an vier Kortexen in den Lernräumen, geprüft am fünften in den Prüfräumen mit anderem Aufbau, reihum. 95-%-Bootstrapspanne über ganze Räume.
Verfahren unverändert aus `../fremdwelt`: Regeln (`abstimmung`), dazu ohne Hürde Netz und bisheriger Regelfinder. Zählen heißt: Tabelle nach Griff, Stelle, Block und Block darüber, und die Tabelle aus dem Startprompt (Griff, Block, darunter, darüber). Ausprobiert wurde der Code nur an der Probe vom 30.12., die nicht mitzählt.

1. Für Sand (mit Kies), Wasser und Lava einzeln: Regeln belegt weniger überrascht als beide Tabellen. Gezählt werden Fälle, in denen der Stoff in der Zelle oder direkt daneben zu sehen war oder herauskam.
2. Von den Warnungen (er sagt Sand, Kies, Wasser oder Lava an) stimmt mindestens jede zweite. Anders als in `../echt` ist nichts hochzurechnen, jeder Griff ist aufgezeichnet.
3. In harmlosen Räumen (nichts davon je zu sehen) warnt er bei höchstens 1 % der Fälle.

Folgen: Halten alle drei, folgt ein Vorschlag, wie er vor eigenen Griffen gewarnt wird, Schalter zunächst aus. Sonst kommt das Weltmodell nicht in den Kern.

**Schon vorher klar:** Was hinter der Wand verdeckt liegt, kann niemand wissen. Es wird getrennt ausgewiesen. Hinter jeder dritten bis zweiten Wand liegt etwas, viel häufiger als in echten Höhlen. In der Probe reichten 13 Einträge mit Wasser oder Lava nicht zum Lernen, dort lernte er nur Sand.
