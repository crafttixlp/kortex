"""Die Serverwelt: gleiche Saat gleiches Leben, Tod leert die Taschen, satt heilt, hungrig nicht."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from server_profil import ursache               # noqa: E402
from serverwelt import Serverwelt               # noqa: E402
from serverwelt_messen import lebe              # noqa: E402


class Test(unittest.TestCase):
    def test_gleiche_saat_gleiches_leben(self):
        a, b = (lebe((1000, {}, None, 0.3)) for _ in range(2))
        self.assertEqual(a, b)

    def test_tod_leert_die_taschen(self):
        w = Serverwelt(1000)
        w.inv, w.leben = {"log": 3}, 0.01
        w.feinde = [{"id": 1, "art": "zombie", "ab": 1.5, "leben": 1.0, "boese": True, "hoch": False, "winkel": 0}]
        w.w = {**w.w, "trifft": {**w.w["trifft"], "zombie": 9}, "pech": {}}
        e, er = w.handle("dorf_suchen")
        self.assertFalse(e["ok"])
        self.assertEqual((w.inv, w.leben, w.pos, w.ursachen[0]), ({}, 1.0, w.start, "zombie"))

    def test_heilt_nur_satt(self):
        w = Serverwelt(1000)
        for hunger, heilt in ((1.0, True), (0.6, False)):
            w.leben, w.hunger, w.saettigung = 0.5, hunger, 0
            w._zeit(200)
            self.assertEqual(w.leben > 0.5, heilt)

    def test_ursachen(self):
        self.assertEqual([ursache(m) for m in ("was slain by Zombie", "was impaled by Drowned", "was slain by Kortex3", "drowned", "fell from a high place")],
                         ["zombie", "ertrunkener", "spieler", "ertrinken", "sturz"])


if __name__ == "__main__":
    unittest.main()
