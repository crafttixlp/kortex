# Post: Kortex schreibt von sich aus

Kortex denkt still mit (Gedankenstrom "still", ändert keine Entscheidung im Spiel). Wird ihm ein Gedanke wichtig genug, schreibt er ihn als Satz auf. Zu lesen und zu beantworten im Live-Panel. Wie oft, entscheidet er selbst: Wichtigkeit, Neuheit, was er aus Antworten lernte, und ob er oder ein anderer gerade erst geschrieben hat. Notbremse: höchstens 30 je Stunde und Kortex.

- Code: `gemeinsam/post/` (drang.py wann, gedanken.py wovon, fach.py Dateien), eingeschaltet mit `--post ORDNER/NAME.jsonl`, sonst aus. Sätze kommen aus `code/uebersetzer/`.
- Dateien: `daten/post/NAME.jsonl` schreibt Kortex, `NAME.antworten.jsonl` das Panel. Beide werden nur angehängt.
- Antworten: "gern mehr davon"/"nicht so wichtig" verändern nur, wovon er schreibt. Bei Text zählt bisher nur, dass geantwortet wurde, nicht was darin steht.
- Fällt etwas aus (Platte voll, Datei kaputt, Ordner fehlt), geht nur die Post aus. Kortex lebt weiter.

## Einbauen (eigene Fassung nach A bis C)
1. Kern aus `gemeinsam/` nehmen; ins ZIP zusätzlich `gehirn/post/` (aus `gemeinsam/post/`), `gehirn/uebersetzer/` und `gehirn/woerter/` (aus `code/uebersetzer/`).
2. Das Panel aus `code/panel` nehmen (die Post ist dort schon drin, `panel.patch` nicht mehr anwenden), `start.patch` auf start.py und einstellungen.txt.
3. `POST=ja` in einstellungen.txt. Leer = aus, dann ist alles wie vorher.

Prüfen: `python pruefen/test_post.py` im Kern, `python3.12 -m unittest pruefen.test_panel` im Panel. Was hätte er geschrieben: `python pruefen/post_nachspielen.py TAGEBUCH.db`.

Nicht geprüft: am echten Server, mit echten Antworten, Personen-Gedanken. Offen: Mitteilungen aufs Handy, Spielchat, Inhalt der Antworten verstehen.
