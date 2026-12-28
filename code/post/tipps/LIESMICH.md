# Tipps aufs Paket (28.12.2026)
Hürde bestanden, siehe Ende von `../../gemeinsam/HUERDEN.md`. Kern und Post liegen fertig in `../../gemeinsam`, ohne TIPPS=ja ändert sich nichts.
- `start.patch`: gegen `pterodactyl/start.py`. TIPPS=ja (nur mit POST=ja) gibt `--tipps` an den Kern.
- `panel.patch`: gegen `code/panel`, `patch -p1`. Nur Texte. Erst zusammen mit TIPPS=ja einspielen, sonst stimmt der Satz auf der Seite nicht.
- `gehirn/woerter/gegenstaende.json` muss im Paket sein (ist es seit R8).
- Nach dem Start auswerten: Nachrichten mit `"art": "tipp"` in daten/post/NAME.jsonl (`stand`: gehoert, unklar, geben, kann_nicht, geholfen, widerlegt, verfallen). Antworten der letzten 24 Stunden liest er beim ersten Start nach.
