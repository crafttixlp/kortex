"""Mehrere Rezepte für dasselbe: python pruefen/test_rezeptwahl.py"""
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402

HALLO = {"welt": "t", "faehigkeiten": [
    {"name": "abbauen", "argumente": [{"name": "block", "art": "block"}]},
    {"name": "herstellen", "argumente": [{"name": "gegenstand", "art": "gegenstand", "werte": ["oak_planks", "birch_planks", "stick"]}]}]}


def w(t, inventar, block, braucht=None):
    return {"t": t, "ich": {"pos": [0, 0, 0], "leben": 1, "hunger": 1, "dimension": "overworld"}, "inventar": inventar, "wesen": [],
            "bloecke": [{"name": block, "pos": [1, 0, 0]}], **({"braucht": {"herstellen": braucht}} if braucht else {})}


def kortex(an):
    """Kennt Stöcke nur zuletzt aus Birke; dann steht er vor Eichen."""
    g = Gehirn(HALLO, saat=1, schalter=Schalter(gedankenstrom="", muster=False, begriffe="", netze="", rezeptwahl=an), zwischenziele=[("hat:stick", 1)])
    t = 0
    for holz in ("oak", "birch"):
        b = {f"{holz}_planks": {"hat": {f"{holz}_log": 1}}, "stick": {"hat": {f"{holz}_planks": 2}}}
        log, bretter = f"{holz}_log", f"{holz}_planks"
        g.wahrnehmen(w(t, {}, log))
        for _ in range(4):
            g.erlebe("abbauen:" + log, {"ok": True}, w(t + 20, {log: 1}, log, b))
            g.erlebe("herstellen:" + bretter, {"ok": True}, w(t + 40, {bretter: 4}, log, b))
            t += 60
            g.wahrnehmen(w(t, {}, log))
    for holz, da in ("birch", "oak"), ("oak", "birch"):     # was nicht da ist, kann er nicht abbauen
        for _ in range(2):
            t += 20
            g.wahrnehmen(w(t, {}, f"{da}_log"))
            g.erlebe(f"abbauen:{holz}_log", {"ok": False}, w(t + 10, {}, f"{da}_log"))
    g.modell.bedarf["herstellen:stick"] = {"hat:birch_planks": 2}
    g.orte.leeren()
    g.wahrnehmen(w(t + 20, {}, "oak_log"))
    g.entscheide()                              # hier entsteht der erste Plan, danach kennt er die Preise
    g.entscheide()
    return g


class Rezeptwahl(unittest.TestCase):
    def test_plant_mit_dem_holz_das_da_ist(self):
        self.assertEqual(kortex(True).letzter_plan.schritte("hat:stick"), ["herstellen:stick", "herstellen:oak_planks", "abbauen:oak_log"])

    def test_ohne_schalter_kein_plan(self):
        self.assertIsNone(kortex(False).letzter_plan.schritte("hat:stick"))


if __name__ == "__main__":
    unittest.main()
