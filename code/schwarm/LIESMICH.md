# Kortex-Schwarm: gemeinsames Grundwissen

Kopie des Gehirnkerns vom 26.12.2026 (Netze aus). Nur Python, keine Grafikkarte.
Neu: `kortex/grundwissen.py` (Regeln und Gefahren ohne Orte), `kortex/charakter.py` (Einstellungen).

    python pruefen/test_schwarm.py
    python pruefen/schwarm.py 30000 20 lauf.jsonl "" 6 2500          # etwa 100 Minuten auf 4 Kernen, setzt nach Abbruch fort
    python pruefen/auswerten.py lauf.jsonl "acht geteilt=null"

Einem Kortex Wissen mitgeben: `Gehirn(hallo, ziele, grundwissen=Grundwissen.laden("wissen.pkl"))`.
Nur eigene Dateien laden. Noch nicht in `steuerung.py` eingebaut.

**Seit 29.12.2026 liegt der Code gepackt in `kortex/archiv/versuche-code.tar.xz`** (Anleitung: `kortex/archiv/LIESMICH.md`). Hier stehen nur noch Texte und Ergebnisse.
