"""Wer sich retten will, setzt dafür nicht das Leben aufs Spiel."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.planung import Plan                 # noqa: E402

HALLO = {"faehigkeiten": [{"name": n, "argumente": [{"name": "x", "art": "wesen"}] if n == "angreifen" else []} for n in ("angreifen", "warten")]}


class Heil(unittest.TestCase):
    def setUp(self):
        self.g = Gehirn(HALLO, schalter=Schalter(gedankenstrom="", muster=False, begriffe="", heil="leben"))
        self.g.wahrnehmen({"t": 0, "ich": {"pos": [0, 64, 0], "leben": 0.2, "hunger": 1, "dimension": "overworld"}, "inventar": {}, "bloecke": [], "wesen": []})
        self.gefahr = {"angreifen:zombie": 0.4, "warten": 0.0}
        self.g._gefahr = lambda h: self.gefahr[h]

    def plan(self, *was):
        return Plan(self.g.lage, {h: ({}, {"leben": (0.9, 0.3)}, 0.9, k) for h, k in was})

    def test_nimmt_den_sicheren_weg(self):
        p = self.plan(("angreifen:zombie", 1), ("warten", 50))
        self.assertEqual(p.schritte("leben"), ["angreifen:zombie"])
        self.assertEqual(self.g._heil(p, p.schritte("leben"), "leben"), ["warten"])

    def test_kein_sicherer_weg(self):
        p = self.plan(("angreifen:zombie", 1))
        self.assertIsNone(self.g._heil(p, p.schritte("leben"), "leben"))

    def test_ungefaehrliches_bleibt(self):
        self.gefahr["angreifen:zombie"] = 0.05
        p = self.plan(("angreifen:zombie", 1), ("warten", 50))
        self.assertEqual(self.g._heil(p, p.schritte("leben"), "leben"), ["angreifen:zombie"])

    def test_droht_ohnehin_so_viel(self):
        self.g.selbst.todesgefahr = lambda leben, verb=None: 0.5
        p = self.plan(("angreifen:zombie", 1), ("warten", 50))
        self.assertEqual(self.g._heil(p, p.schritte("leben"), "leben"), ["angreifen:zombie"])


if __name__ == "__main__":
    unittest.main()
