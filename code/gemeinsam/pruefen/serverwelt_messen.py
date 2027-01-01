"""Lebt in der Serverwelt und vergleicht mit dem Serverprofil.

python pruefen/serverwelt_messen.py <erste saat> <anzahl> <profil.json> [ausgabe.json] [werte.json]
Jedes Leben dauert eine Spielstunde, mit den Schaltern, die R11 auf dem Server hatte. Gezählt wird wie auf dem Server (`server_profil.py`).
"""
import json
import os
import sys
from multiprocessing import Pool
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "1")
sys.path[:0] = [str(Path(__file__).parent), os.environ.get("KERN") or str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from server_profil import STUNDE, zaehle, zusammen  # noqa: E402
from serverwelt import Serverwelt               # noqa: E402

FERN = [("besiegt:ender_dragon", 1)]
ZWISCHEN = [(f"hat:{d}", 1) for d in ("wooden_pickaxe", "stone_pickaxe", "furnace", "iron_ingot", "iron_pickaxe")]
R11 = dict(personen=True, gedankenstrom="", muster=False, begriffe="", bedrohung=False, heimkehr=False, langeweile=False, schmerz=0.0, erwachen=False, folge_pruefen=False, verblassen=1.0)

UNTERBROCHEN = {"buehne": [], "reaktion": ("unterbrochen", None), "schmerz": 0.0, "schaden": 0.0, "fund": False}


def schalter(**mehr):
    """Ältere Kerne (KERN=Ordner) kennen neue Schalter nicht, dort fallen sie weg."""
    return Schalter(**{k: v for k, v in {**R11, **mehr}.items() if k in Schalter.__dataclass_fields__})


def lebe(auftrag, mitschreiben=False, Welt=Serverwelt):
    """auftrag: (saat, Schalter oder Abweichungen von R11, werte, stunden, grundwissen)"""
    saat, mehr, werte, stunden, grundwissen = (*auftrag, None)[:5]
    s = mehr if isinstance(mehr, Schalter) else schalter(**mehr)
    welt = Welt(saat, werte, bedrohung=s.bedrohung)
    g = Gehirn(welt.hallo(), FERN, saat, s, zwischenziele=ZWISCHEN, grundwissen=grundwissen, mitschreiben=mitschreiben)
    vor, eintraege, ende = welt.wahrnehmung(), [], welt.t + STUNDE * stunden
    g.wahrnehmen(vor)
    while welt.t < ende:
        h, verb, a = g.entscheide()
        bisher = g.bisher
        e, er = welt.handle(verb, a if len(a) > 1 else next(iter(a.values()), None))
        nach = welt.wahrnehmung()
        g.erlebe(h, e, nach, er, UNTERBROCHEN if welt.unterbrochen and not e["ok"] else None)
        eintraege.append((len(eintraege), {"vor": vor, "handlung": h, "ergebnis": e, "nach": nach, "ereignisse": er, "bisher": bisher}))
        vor = nach
    return g if mitschreiben else zaehle(eintraege, welt.ursachen, STUNDE * stunden)


def viele(saaten, werte=None, stunden=1, **mehr):
    with Pool() as p:
        return p.map(lebe, [(s, mehr, werte, stunden) for s in saaten], chunksize=1)


def zeige(welt, server):
    print(f"{'':24s}{'Welt':>8s}{'Server':>8s}")
    for k in ("tode_je_1000", "tode_je_stunde", "handlungen_je_stunde", "stufen", "feinde_im_mittel", "schaden_je_handlung"):
        print(f"{k:24s}{welt[k]:8}{server[k]:8}")
    for d in ("ursachen_je_1000", "anteil_prozent"):
        for k in server[d]:
            print(f"  {k:22s}{welt[d].get(k, 0):8}{server[d][k]:8}")
    for d in ("faehigkeiten", "antriebe", "nach_zeit", "nach_leben", "nach_feinde"):
        for k in server[d]:
            w, s = welt[d].get(k, {}), server[d][k]
            print(f"  {k:14s}" + "  ".join(f"{m} {w.get(m, 0)}/{s[m]}" for m in ("anteil", "gelingt", "ticks_mittel", "tode_je_1000") if m in s))


if __name__ == "__main__":
    ab, n = map(int, sys.argv[1:3])
    leben = viele(range(ab, ab + n), json.loads(Path(sys.argv[5]).read_text()) if len(sys.argv) > 5 else None)
    welt = zusammen(leben)
    zeige(welt, json.loads(Path(sys.argv[3]).read_text("utf-8")))
    print("Stufen je Leben", welt["stufen_je_leben"])
    if len(sys.argv) > 4 and sys.argv[4] != "-":
        Path(sys.argv[4]).write_text(json.dumps({"saaten": [ab, ab + n - 1], **welt}, indent=1, ensure_ascii=False) + "\n", "utf-8")
