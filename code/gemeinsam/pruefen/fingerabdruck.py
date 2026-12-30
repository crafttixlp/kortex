"""Fingerabdruck fürs Verhalten: Kortex lebt mit festen Saaten, alle Entscheidungen samt `warum` werden zur Prüfsumme.

python pruefen/fingerabdruck.py             ganzer Lauf, vergleicht mit pruefen/fingerabdruck.json
python pruefen/fingerabdruck.py --kurz      kurzer Lauf (für GitHub)
... --schreiben                             hält den Stand neu fest (nur, wenn sich Verhalten ändern soll)

Ein Umbau ohne Verhaltensänderung lässt jede Summe gleich. Nur Einstell-Saaten ab 1000.
"""
import hashlib
import json
import os
import sys
import tempfile
from multiprocessing import Pool
from pathlib import Path

if os.environ.get("PYTHONHASHSEED") != "0":            # Reihenfolge von Mengen festhalten
    os.environ.update(PYTHONHASHSEED="0", OMP_NUM_THREADS="1", OPENBLAS_NUM_THREADS="1")
    os.execv(sys.executable, [sys.executable, "-B", *sys.argv])

HIER = Path(__file__).resolve().parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from kargwelt import Kargwelt                   # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.schalter import profil              # noqa: E402
from uebungswelt import Welt                    # noqa: E402
from werkwelt import Werkwelt                   # noqa: E402

WELTEN = {"uebungswelt": Welt, "kargwelt": Kargwelt, "werkwelt": Werkwelt}
# "server1": das Profil von Server 1 (kortex/schalter.py). "server": dazu Regeln und Mitgefühl, die dort aus sind; bleibt als alter Vergleich
FASSUNGEN = {"standard": {},
             "server": dict(personen=True, mitgefuehl=True, rufe=True, folgen=True, benennen=True,
                            uebertragen="an", regeln="bewährt", gedankenstrom="still", schmerz=0.0,
                            langeweile=False, muster=False, begriffe=""),
             "server1": {k: getattr(profil("server"), k) for k in Schalter.__dataclass_fields__}}
FERNZIEL = [("besiegt:ender_dragon", 1)]
NACH_NEUSTART = 200


def lebe(welt, g, n, summe):
    for _ in range(n):
        handlung, faehigkeit, argumente = g.entscheide()
        summe.update(f"{handlung}|{g.warum}\n".encode())
        ergebnis, ereignisse = welt.handle(faehigkeit, next(iter(argumente.values()), None))
        g.erlebe(handlung, ergebnis, welt.wahrnehmung(), ereignisse)


def gehirn(welt, fassung, saat, tagebuch):
    g = Gehirn(welt.hallo(), FERNZIEL, saat, Schalter(**FASSUNGEN[fassung]), tagebuch=tagebuch)
    g.wahrnehmen(welt.wahrnehmung())
    return g


def lauf(auftrag):
    """-> (name, {"leben": Summe, "neustart": Summe nach dem Neustart aus dem Tagebuch, "gleich": wie ohne Neustart})"""
    weltname, fassung, saat, n = auftrag
    summen = []
    for neu in (False, True):
        with tempfile.TemporaryDirectory() as ordner:
            welt, tagebuch = WELTEN[weltname](saat), os.path.join(ordner, "leben.db")
            a, b = hashlib.sha256(), hashlib.sha256()
            g = gehirn(welt, fassung, saat, tagebuch)
            lebe(welt, g, n, a)
            if neu:
                g = gehirn(welt, fassung, saat, tagebuch)
            lebe(welt, g, NACH_NEUSTART, b)
        summen.append((a.hexdigest()[:16], b.hexdigest()[:16]))
    return f"{weltname}/{fassung}/{saat}", {"leben": summen[1][0], "neustart": summen[1][1], "gleich": summen[0] == summen[1]}


def main():
    kurz = "--kurz" in sys.argv
    saaten, n = ([1000], 300) if kurz else ([1000, 1001, 1002], 2000)
    art, datei = "kurz" if kurz else "voll", HIER / "fingerabdruck.json"
    auftraege = [(w, f, s, n) for w in WELTEN for f in FASSUNGEN for s in saaten]
    with Pool() as pool:
        ist = dict(pool.map(lauf, auftraege, chunksize=1))
    alt = json.loads(datei.read_text("utf-8")) if datei.exists() else {}
    if "--schreiben" in sys.argv:
        datei.write_text(json.dumps({**alt, art: ist}, indent=1, sort_keys=True) + "\n", "utf-8")
        print(f"{len(ist)} Leben festgehalten ({art})")
        return
    soll = alt.get(art, {})
    anders = [f"{k}: {t}" for k, v in ist.items() for t in v if soll.get(k, {}).get(t) != v[t]]
    anders += [f"{k}: nach dem Neustart andere Entscheidungen" for k, v in ist.items() if not v["gleich"]]
    for zeile in anders:
        print("ANDERS", zeile)
    print(f"{len(ist)} Leben ({art}), {len(anders)} Abweichungen")
    sys.exit(1 if anders else 0)


if __name__ == "__main__":
    main()
