# Kortex ausprobieren (Artefakt-Seite)

Der echte Kortex läuft als Python (Pyodide 0.29.4) im Browser. `kortex/` und `chat/` sind unveränderte Kopien aus `../gemeinsam` (27.12.2026), dazu `pruefen/uebungswelt.py`.

- `seite/seite.py`: Zugang für die Seite; ersetzt nur den Speicher des Tagebuchs (Browser statt SQLite).
- `seite/web/`: Anzeige. Platzhaltersätze stehen in `seite.js`.
- `seite/bauen.py`: baut den Ordner zum Veröffentlichen, braucht das npm-Paket `pyodide@0.29.4`.
- `pruefen/vergleich_browser.py` und `pruefen/vergleich.mjs`: Rechner (Original, SQLite) gegen Browser-Python. 3300 von 3300 Entscheidungen gleich.

Neuer Stand: `kortex/` und `chat/` aus `../gemeinsam` neu kopieren, bauen, vergleichen, veröffentlichen.
ZIP und Laden aus dem Netz sind auf Artefakt-Seiten gesperrt, daher `bibliothek.json` als Text und alles als eigene Dateien.

Grenzen: kein numpy, also ohne wachsende Netze und Vorsicht. Gespräche liegen nur im localStorage des Browsers; das Leben in der Übungswelt wird nicht gespeichert.
Drache ohne Netze in höchstens 4000 Schritten: 6 von 16 (Saaten 90001-90016). Die Seite nimmt Saaten ab 100000.
