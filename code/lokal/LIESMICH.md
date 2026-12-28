# Kortex zu Hause (Paket zum lokalen Üben)
`python lokal/bauen.py <ziel.zip>` packt den gemeinsamen Kern unverändert zusammen mit `programm/` (Server nur auf 127.0.0.1, Chatfenster, eigene Sätze, Üben). Fertiges Paket: `/kortex/pakete/Kortex-zu-Hause.zip`.
Geprüft unter Linux mit Python 3.11 (ohne numpy) und 3.13 (mit numpy) über `pruefen/fenster.cjs`, nicht unter Windows und Mac.

## Vorgemerkt: lokal Gelerntes mit dem Kortex auf dem Server zusammenführen (noch nicht bauen)
- Alles Gelernte liegt in `kortex-gedaechtnis.db`: `erlebnis` (Gespräch), `eigene_saetze`, `ablage` (geübte Netze, Leben, Verlauf).
- Übertragen: eigene Sätze und beigebrachte Wörter, als Datei, die der Nutzer selbst auswählt. Nicht das Gespräch, darin stehen private Dinge.
- Netze nicht mitteln, sondern auf dem Server mit den Sätzen aller neu üben und nur übernehmen, wenn die Kontrollsätze nicht schlechter werden.
- Widersprüche (ein Wort, zwei Bedeutungen): je Quelle speichern, nachfragen statt überschreiben.
