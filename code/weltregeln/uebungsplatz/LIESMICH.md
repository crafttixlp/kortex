# Übungsplatz: Was passiert nach meinem Griff? (30.12.2026)

Von Le freigegeben ([Plan](https://claude.ai/artifact/P3oX1mQJoeY63BPyfDrHNn)): Testserver 2, fünf neue Kortexe, höchstens drei Stunden.
In drei Stunden normalem Leben kamen Wasser, Lava und fallender Sand fast nie vor (`../echt`). Hier stecken sie in kleinen Räumen.

- `folgen.py`, `messen.py`, `auswerten.py`: Fälle, Messung, Hürden (`HUERDEN.md`).
- `python bauen.py <ordner>` schreibt das Datenpaket für Minecraft 1.21.1. `python test_bauen.py` baut alle Räume im Kopf nach: Nichts läuft aus oder fällt, bevor er etwas tut.
- 60 Räume zum Lernen, 30 zum Prüfen mit anderer Höhle (Gang statt Quadrat, manchmal höher). Umschalten: `function uebung:pruefen` in der Serverkonsole.
- Jeder Kortex hat eine eigene Bahn mit zwei Bauplätzen, 256 Blöcke von der nächsten entfernt. Nach 40 Sekunden oder nach einem Tod kommt der nächste Raum. Alle Räume stehen in Grundgestein, heraus kommt er nicht.
- Wer `crafttixLP` heißt, wird nicht versetzt und darf zuschauen.

**Vorgegeben:** Raum, Werkzeug, Blöcke, Zeit. **Selbst gelernt:** was er tut und was daraus folgt.

## Aufzeichnung
Mit `MITSCHREIBEN=ja` schreibt der Körper zusätzlich `daten/folgen-<Name>.jsonl`, eine Zeile je eigenem Abbauen oder Setzen (höchstens 4 je Handlung):
`t`, `art`, `lage`, `von`, `nach` und `zellen`: die Zelle selbst und die sichtbaren ihrer sechs Nachbarn (`o`), je mit Umgebung gleich nach dem Griff (`vor`, 25 Zellen) und allem, was in den nächsten 80 Ticks daraus wurde (`dann`: [[Ticks danach, Block], ...], leer = nichts). `selbst`: Er griff noch einmal hin, ab da ist es keine Folge mehr. Stirbt er in dieser Zeit, steht in `bis`, wie lange er zusah. Wird er versetzt, gibt es keine Zeile.

## Aufbau auf dem Server
1. Neue Welt: `level-name=uebungsplatz`, `level-type=flat`, `difficulty=peaceful`. Die alte Welt bleibt liegen.
2. Datenpaket nach `uebungsplatz/datapacks/uebung/`, Server starten. In der Konsole darf kein Fehler zu `uebung:` stehen.
3. Fünf Kortexe mit leerem `daten/` und `MITSCHREIBEN=ja` starten.
4. Nach der Lernzeit `function uebung:pruefen`, die Uhrzeit notieren: Danach zählt es zum Prüfen.

## Probe (30.12.2026, 23:25 bis 23:57 UTC)
Das Datenpaket lief ohne Fehler, es kam aber fast nichts heraus: in 1.633 Zeilen nur 13 Einträge mit Wasser oder Lava. Geändert danach: Sand, Wasser und Lava liegen gleich hinter der Wand statt vereinzelt, Räume dauern 40 statt 60 Sekunden, Stein und Holz sind heraus (ein Viertel der Zeit ging ins Herstellen), wer stirbt, hinterlässt seine Zeile, und eine Zelle gilt schon als gesehen, wenn er einen Teil von ihr sieht.
Damit liegt hinter jeder dritten bis zweiten Wand etwas. Das ist viel häufiger als in einer echten Höhle: Wie oft Verdecktes gefährlich ist, lernt er hier falsch.
