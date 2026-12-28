# Von Holz bis Eisen (27.12.2026)

Fertig zum Übernehmen, noch nirgends eingebaut.

- `koerper/`: ganzer Stand des Körpers mit den Änderungen, `aenderung.diff` gegen den zuletzt übernommenen Stand von code/minecraft. Neu: Stein melden, `graben` (Treppe nach unten), Schmelzen in `herstellen`, Feld `braucht` (`src/braucht.js`).
- `kern/`: `python einbau.py <ordner mit kortex/>` baut `oeffner`, `braucht` und `werkzeugsinn` in den jeweils aktuellen Kern ein und bricht ab, wenn eine Stelle nicht mehr passt. Dazu `pruefen/` nach gemeinsam/pruefen kopieren.
- Ohne "geht" vom Körper bleibt `werkzeugsinn` still: Nur dort ist er gemessen.
- `HUERDEN.md`: Hürden und Ergebnis, gehört ans Ende von gemeinsam/HUERDEN.md. Rohdaten in `ergebnisse/`.

Feld `braucht` in der Wahrnehmung nach `hallo` und nach jedem Ergebnis (freiwillig): `{"herstellen": {name: {"hat": {zutat: volle Menge}, "nahe": [block]}}}`, nur Rezepte, von denen er schon eine Zutat hatte.
