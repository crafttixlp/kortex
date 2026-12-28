"""Holt den aktuellen Stand aus dem Projektordner in dieses Repo.

Aufruf im Repo:  python3 werkzeuge/abgleich.py [Projektordner]
Danach:          python3 werkzeuge/geheimnisse.py

Der Projektordner wird nur gelesen. Was dort fehlt, wird auch hier gelöscht.
Was nicht mitkommt, steht in werkzeuge/ausgenommen.txt.
"""
import os
import shutil
import sys
from concurrent.futures import ThreadPoolExecutor
from fnmatch import fnmatch
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
ORDNER = ["code", "kindergarten", "kopf3d", "minecraft-server", "pterodactyl",
          "standseite", "ergebnisse-2026-12-26"]
MUSTER = [z.strip() for z in (REPO / "werkzeuge/ausgenommen.txt").read_text("utf-8").splitlines()
          if z.strip() and not z.startswith("#")]


def ausgenommen(pfad):
    """pfad: relativ zum Projektordner, mit / getrennt."""
    name = pfad.rsplit("/", 1)[-1]
    return any(fnmatch("/" + pfad, m) if m.startswith("/") else fnmatch(name, m) for m in MUSTER)


def dateien(wurzel, ordner):
    for pfad, unter, namen in os.walk(wurzel / ordner):
        rel = Path(pfad).relative_to(wurzel).as_posix()
        unter[:] = [u for u in unter if not ausgenommen(f"{rel}/{u}")]
        yield from (f"{rel}/{n}" for n in namen if not ausgenommen(f"{rel}/{n}"))


def holen(quelle, rel):
    von, nach = quelle / rel, REPO / rel
    s = von.stat()
    if nach.exists():
        z = nach.stat()
        if z.st_size == s.st_size and int(z.st_mtime) == int(s.st_mtime):
            return 0
    nach.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(von, nach)
    return 1


def main():
    quelle = Path(sys.argv[1] if len(sys.argv) > 1 else "/mnt/project-files/kortex")
    fehlt = [o for o in ORDNER if not (quelle / o).is_dir()]
    if fehlt:
        sys.exit(f"Im Projektordner fehlt: {', '.join(fehlt)}. Nichts geändert.")
    soll = {d for o in ORDNER for d in dateien(quelle, o)}
    with ThreadPoolExecutor(16) as pool:
        geholt = sum(pool.map(lambda d: holen(quelle, d), sorted(soll)))
    weg = 0
    for o in ORDNER:
        for pfad, _, namen in os.walk(REPO / o, topdown=False):
            for n in namen:
                if (Path(pfad) / n).relative_to(REPO).as_posix() not in soll:
                    (Path(pfad) / n).unlink()
                    weg += 1
            if not os.listdir(pfad):
                os.rmdir(pfad)
    print(f"{len(soll)} Dateien im Stand, {geholt} geholt, {weg} gelöscht")


if __name__ == "__main__":
    main()
