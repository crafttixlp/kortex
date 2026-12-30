"""python3 lauf.py [--kerne 16-27] [--gleichzeitig 12] [--probe]
72 frische Leben für den Sprachteil. Bricht der Lauf ab, einfach denselben Befehl noch einmal starten: Fertiges bleibt.
Braucht nur Python 3 mit numpy; PyPy liegt in bin/ und wird beim ersten Start ausgepackt. Schreibt nur in diesen Ordner. Kein Netz nötig."""
import argparse, os, subprocess, sys, tarfile, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy  # noqa: F401  (früh merken, wenn es fehlt)

H = Path(__file__).resolve().parent
p = argparse.ArgumentParser()
p.add_argument("--kerne", default="16-27"); p.add_argument("--gleichzeitig", type=int, default=12); p.add_argument("--probe", action="store_true")
o = p.parse_args()
SAATEN = [1001, 1002] if o.probe else list(range(176100, 176172))
KURZ, LANG = (1000, 2000) if o.probe else (14000, 28000)
L = H / ("probe" if o.probe else "arbeit"); E = H / ("probe-ergebnis" if o.probe else "ergebnis")
L.mkdir(exist_ok=True); E.mkdir(exist_ok=True)
PY = H / "bin/pypy3.11-v7.3.19-linux64/bin/pypy3"
if not PY.exists():
    with tarfile.open(H / "bin/pypy3.11-v7.3.19-linux64.tar.bz2") as t:
        t.extractall(H / "bin", filter="data")
kerne = set()
for t in o.kerne.split(","):
    a, _, b = t.partition("-"); kerne |= set(range(int(a), int(b or a) + 1))
os.sched_setaffinity(0, kerne & os.sched_getaffinity(0) or os.sched_getaffinity(0))
os.nice(10)
UM = {**os.environ, "PYTHONHASHSEED": "0", "WEIL": "0", **{k: "1" for k in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS")}}
t0 = time.time()


def tu(log, *b, **um):
    with open(log, "w") as f:
        subprocess.run([str(x) for x in b], cwd=H / "pruefen", env={**UM, **um}, stdout=f, stderr=subprocess.STDOUT, check=True)


def leben(s):
    basis = L / f"{s}-basis.pkl"
    a, b, c = (L / f"{s}-{x}.pkl" for x in "ABC")
    try:
        if not all((E / f"{s}-{x}.log").exists() for x in "ABC"):
            if not basis.exists():
                tu(L / f"{s}-basis.log", PY, "basis.py", s, f"{basis}.neu"); os.replace(f"{basis}.neu", basis)
            if not Path(f"{b}.leben").exists():
                tu(L / f"{s}-farbig.log", PY, "sammle.py", basis, s, KURZ, a, LANG, b, FARBIG=".7")
            if not Path(f"{c}.leben").exists():
                tu(L / f"{s}-bisher.log", PY, "sammle.py", basis, s, KURZ, c, FARBIG="0")
            for x, d in zip("ABC", (a, b, c)):
                if not (E / f"{s}-{x}.log").exists():
                    tu(L / f"{s}-{x}.mess", sys.executable, "sprachteil_messen.py", d, s, 300, "fragen"); os.replace(L / f"{s}-{x}.mess", E / f"{s}-{x}.log")
            for f in L.glob(f"{s}-*.pkl*"):
                f.unlink()              # nur eigene Zwischenstände dieses Lebens, zusammen etwa 45 MB
        return s, "fertig"
    except subprocess.CalledProcessError as e:
        return s, f"FEHLER bei {e.cmd[1]}, siehe {L.name}/{s}-*"


with ThreadPoolExecutor(o.gleichzeitig) as T:
    for i, (s, w) in enumerate(T.map(leben, SAATEN), 1):
        print(f"{time.strftime('%H:%M')} {i}/{len(SAATEN)} {s} {w}, {(time.time() - t0) / 60:.0f} Minuten", flush=True)
tu(E / "ERGEBNIS.txt", sys.executable, H / "auswerten.py", E)
print((E / "ERGEBNIS.txt").read_text())
