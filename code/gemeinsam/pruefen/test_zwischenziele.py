"""python pruefen/test_zwischenziele.py"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from werkwelt import Werkwelt                   # noqa: E402

ZIELE = [("hat:planks", 1), ("hat:crafting_table", 1), ("hat:furnace", 1)]


def lebe(g, w, n):
    arten = []
    for _ in range(n):
        h, verb, a = g.entscheide()
        arten.append((g.bisher, h))
        e, er = w.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, w.wahrnehmung(), er)
    return arten


class Zwischenziele(unittest.TestCase):
    def neu(self, ziele, pfad=None):
        w = Werkwelt(1001, braucht=True, unscharf=True)
        g = Gehirn(w.hallo(), [("besiegt:ender_dragon", 1)], 1001, Schalter(gedankenstrom=""), tagebuch=pfad, zwischenziele=ziele)
        g.wahrnehmen(w.wahrnehmung())
        return g, w

    def test_ohne_bleibt_alles_gleich(self):
        w = Werkwelt(1001, braucht=True, unscharf=True)
        g = Gehirn(w.hallo(), [("besiegt:ender_dragon", 1)], 1001, Schalter(gedankenstrom=""))
        g.wahrnehmen(w.wahrnehmung())
        self.assertEqual(lebe(g, w, 200), lebe(*self.neu([]), 200))

    def test_einmal_erreicht_ist_erledigt_auch_nach_neustart(self):
        with tempfile.TemporaryDirectory() as d:
            g, w = self.neu(ZIELE, d + "/t.db")
            lebe(g, w, 400)
            self.assertIn("hat:planks", g.erreicht)
            g.lage = {k: n for k, n in g.lage.items() if k != "hat:planks"}
            self.assertIn("hat:planks", g.erreicht)
            g.tagebuch.zu()
            h = Gehirn(w.hallo(), [("besiegt:ender_dragon", 1)], 1001, Schalter(gedankenstrom=""), tagebuch=d + "/t.db", zwischenziele=ZIELE)
            self.assertEqual(g.erreicht, h.erreicht)
            h.tagebuch.zu()

    def test_verfolgt_sie(self):
        self.assertIn("fernziel", {a for a, _ in lebe(*self.neu(ZIELE), 400)})


if __name__ == "__main__":
    unittest.main()
