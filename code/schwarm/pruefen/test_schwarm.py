"""python pruefen/test_schwarm.py"""
import pickle
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex.grundwissen import Grundwissen      # noqa: E402
from kortex.weltmodell import Weltmodell        # noqa: E402
from schwarm import Leben                       # noqa: E402


class Schwarm(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.leben = [Leben(110001 + i, 110000, i) for i in range(2)]
        for l in cls.leben:
            l.lebe(300)
        cls.listen = [l.hol_mitschrift() for l in cls.leben]
        cls.w = Grundwissen()
        cls.w.lerne(cls.listen, [l.g for l in cls.leben])

    def test_jede_erfahrung_genau_einmal(self):
        self.assertEqual(self.w.erfahrungen, 600)
        self.assertEqual(sum(x.versuche for x in self.w.modell.wissen.values()), 600)

    def test_keine_orte(self):
        for h, menge in self.w.neugier.gesehen.items():
            self.assertTrue(all(ort is None for _, ort in menge), h)
        neu = Leben(110009, 110000, 9, wissen=self.w)
        neu_ohne = Leben(110009, 110000, 9)
        self.assertEqual(neu.g.orte.orte, neu_ohne.g.orte.orte)
        self.assertEqual(neu.g.besiegt, {})

    def test_neuer_aendert_grundwissen_nicht(self):
        vorher = {h: (x.versuche, dict(x.voraus)) for h, x in self.w.modell.wissen.items()}
        Leben(110009, 110000, 9, wissen=self.w).lebe(100)
        self.assertEqual(vorher, {h: (x.versuche, dict(x.voraus)) for h, x in self.w.modell.wissen.items()})

    def test_speichern(self):
        w = pickle.loads(pickle.dumps(self.w))
        self.assertEqual(w.modell.wissen.keys(), self.w.modell.wissen.keys())

    def test_satt_essen_macht_brot_nicht_wertlos(self):
        m = Weltmodell()
        for _ in range(3):
            m.lerne("essen:bread", {"hat:bread": 2, "hunger": 0.5}, {"hat:bread": -1, "hunger": 0.3}, True, 32, 0)
        for _ in range(20):
            m.lerne("essen:bread", {"hat:bread": 2, "hunger": 1.0}, {}, False, 10, 0)
        self.assertIn("hunger", m.wissen["essen:bread"].folgen)
        self.assertGreater(m.wissen["essen:bread"].p_ok, 0.5)


if __name__ == "__main__":
    unittest.main()
