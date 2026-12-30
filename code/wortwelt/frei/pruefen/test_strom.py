"""python pruefen/test_strom.py"""
import tempfile
import unittest

from test_kern import FERN, lebe, zustand       # setzt auch die Suchpfade
from kortex import Gehirn, Schalter             # noqa: E402
from uebungswelt import Welt                    # noqa: E402


def gedanken(g):
    s = g.strom
    return (s.n, list(s.spur), s.faden, s.wartend, s.vermutung, s.verworfen, s.aussichtslos, s.nutzen, s.probe, s.irrtum, s.vorrat,
            s.bestaetigt, s.widerlegt)


class Strom(unittest.TestCase):
    def test_neustart_denkt_gleich_weiter(self):
        with tempfile.TemporaryDirectory() as d:
            w = Welt(70000, unscharf=True)
            g = Gehirn(w.hallo(), FERN, 7, tagebuch=d + "/a.db")
            g.wahrnehmen(w.wahrnehmung())
            for _ in range(10):
                lebe(g, w, 30)
                for _ in range(4):              # nichts los: er denkt trotzdem weiter
                    g.denke()
            lebe(g, w, 1)
            neu = Gehirn(w.hallo(), FERN, 7, tagebuch=d + "/a.db")
            neu.wahrnehmen(w.wahrnehmung())
            self.assertGreater(g.strom.bestaetigt, 0)
            self.assertEqual(gedanken(g), gedanken(neu))
            self.assertEqual(zustand(g), zustand(neu))
            self.assertEqual(g.entscheide(), neu.entscheide())
            g.tagebuch.zu()
            neu.tagebuch.zu()

    def test_still_denkt_aber_aendert_nichts(self):
        spuren = []
        for art in ("", "still"):
            w = Welt(70001)
            g = Gehirn(w.hallo(), FERN, 1, Schalter(gedankenstrom=art))
            g.wahrnehmen(w.wahrnehmung())
            spuren.append(lebe(g, w, 250))
        self.assertGreater(g.strom.n, 250)
        self.assertEqual(*spuren)


if __name__ == "__main__":
    unittest.main()
