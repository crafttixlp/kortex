"""Spielt echte Tagebücher und ein echtes Protokoll langsam nach, damit man das Panel ohne Server ansehen kann.
python abspielen.py TAGEBUCH-ORDNER KONSOLE.log ZIEL-ORDNER [Erlebnisse je Kortex, die live dazukommen] [Anzahl]
ZIEL-ORDNER heißt am besten …/daten; für Gruppe 2 …/gruppe2/daten daneben."""
import os
import sqlite3
import subprocess
import sys
import time

quelle, log, ziel = sys.argv[1:4]
live = int(sys.argv[4]) if len(sys.argv) > 4 else 60
os.makedirs(ziel, exist_ok=True)
koerper = os.path.join(os.path.dirname(os.path.abspath(ziel)), "minecraft")
os.makedirs(koerper, exist_ok=True)
offen = {}
for nr in range(1, (int(sys.argv[5]) if len(sys.argv) > 5 else 10) + 1):
    q = sqlite3.connect(os.path.join(quelle, "Kortex.db" if nr == 1 else f"Kortex{nr}.db"))
    zeilen = q.execute("SELECT nr, daten FROM erlebnis ORDER BY nr").fetchall()
    d = sqlite3.connect(os.path.join(ziel, "leben.db" if nr == 1 else f"leben{nr}.db"))
    d.execute("PRAGMA journal_mode=WAL")
    d.execute("CREATE TABLE erlebnis(nr INTEGER PRIMARY KEY, daten TEXT NOT NULL)")
    d.executemany("INSERT INTO erlebnis VALUES(?,?)", zeilen[:-live])
    d.commit()
    offen[nr] = (d, zeilen[-live:])
schlaf = [sys.executable, "-c", f"import time; time.sleep({live + 60})"]
for nr in offen:             # Platzhalter, damit das Panel laufende Programme findet
    subprocess.Popen([*schlaf, "kortex.steuerung", "--tagebuch", os.path.abspath(os.path.join(ziel, "leben.db" if nr == 1 else f"leben{nr}.db"))])
    subprocess.Popen([*schlaf, "start.js"], cwd=koerper, env={**os.environ, "MC_NAME": "Kortex" if nr == 1 else f"Kortex{nr}"})
with open(log, "rb") as f:
    text = f.read().splitlines(keepends=True)
with open(os.path.join(ziel, "konsole.log"), "wb") as aus:
    aus.writelines(text[:-400])
    aus.flush()
    print("bereit", flush=True)
    for i in range(live):
        time.sleep(1)
        aus.writelines(text[len(text) - 400 + i * 400 // live: len(text) - 400 + (i + 1) * 400 // live])
        aus.flush()
        for d, zeilen in offen.values():
            d.execute("INSERT INTO erlebnis VALUES(?,?)", zeilen[i])
            d.commit()
