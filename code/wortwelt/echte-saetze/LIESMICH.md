# Echte Sätze von Le, so geschrieben wie im Spiel (nichts verbessern)
`ueben.jsonl`: damit darf geübt werden. `geheim.jsonl`: nur zum Prüfen. Nie im Training verwenden und keine Lösung darauf abstimmen.
Privat: nicht ins GitHub-Repo, nicht auf eine öffentliche Seite.

## Herkunft
- Zeilen ohne `id`: aus dem Chat. Je Situation kam der erste Satz zum Üben, der zweite zum Prüfen.
- Zeilen mit `id`: von der Seite https://claude.ai/artifact/SvrQoA31c2c2BwAEnMtD5x (Code `seite/index.html`). `thema` ist familie, minecraft, zuhause oder frei. Die Seite legt jeden dritten Satz je Thema beim Speichern in `geheim`, gleiche Sätze bleiben im selben Fach.

- `art`: getippt oder gesprochen. Bei gesprochenen schreibt die Spracherkennung, sie zeigen Les Wortwahl, aber nicht Les Schreibweise.

## Neue Sätze holen (jeder Thread darf das)
Slug der Seite: d1f95623-05a7-40df-9a52-196c23db1ce7
1. `db_list` (claude-artifacts) mit collection `ueben`, `as_file: true`, `limit: 1000`. Mit `nextCursor` weiterblättern, bis er leer ist.
2. `python3 -I uebernehmen.py ueben DATEI [DATEI ...]`
3. Dasselbe mit `geheim`. Immer `as_file: true` und die Datei nicht öffnen, sonst ist die Prüfung verdorben. Das Skript zeigt nur Zahlen.
Auf der Seite gilt: Le ändert und löscht dort. Die Zeilen mit `id` hier nie von Hand ändern.
Verbrauchte Prüfsätze hier mit Datum und Thread notieren:
- 28.12.2026, Thread "Kortex Sätze über andere beibringen": alle bis 20:07 UTC gespeicherten geheimen Sätze mit thema familie (10) und frei (11). Eine beschriftete Kopie liegt in code/wer/geheim/le.jsonl.

## ueben-claude.jsonl
60 Sätze über andere (wohnen, haben, mögen, können, auch verneint), am 28.12.2026 von Claude geschrieben, weil davon in `ueben.jsonl` wenige sind. Nur zum Üben, nie als Prüfung mit echten Sätzen zählen. Alles erfunden.
