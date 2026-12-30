"""python pruefen/test_uebertragen.py"""
import sys
import tempfile
import unittest
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.uebertragen import Uebertragen      # noqa: E402
from kortex.weltmodell import Weltmodell        # noqa: E402
from neuland import Neuland                     # noqa: E402
from test_kern import lebe, zustand             # noqa: E402
from uebungswelt import Welt                    # noqa: E402

WEICH, HART = {"stoff": "faser", "härte": 2.0}, {"stoff": "mineral", "härte": 3.0}
FARBEN = "rot", "blau"


def erfahren(schaden=0.0):
    """Drei weiche Dinge gehen mit der Hand, drei harte nur mit Werkzeug z. Farben wechseln und bedeuten nichts."""
    m, u, versucht, gelungen = Weltmodell(), Uebertragen(), set(), set()
    for i in range(3):
        for art, eigen in (("w", WEICH), ("h", HART)):
            d = f"{art}{i}"
            u.sieh({d: {**eigen, "farbe": FARBEN[i % 2]}})
            for mit in (False, True):
                ok = art == "w" or mit
                m.lerne(f"nimm:{d}", {f"nahe:{d}": 1, **({"hat:z": 1} if mit else {})}, {f"hat:{d}": 1} if ok else {}, ok, 20,
                        schaden if art == "h" else 0)
            versucht.add(f"nimm:{d}")
            gelungen.add(f"nimm:{d}")
    u.sieh({"neu_w": {**WEICH, "farbe": "blau"}, "neu_h": {**HART, "farbe": "rot"}})
    return m, u, versucht, gelungen


class Test(unittest.TestCase):
    def test_lernt_was_zaehlt(self):
        m, u, _, _ = erfahren()
        g = u.gewichte("nimm:neu_w", "gelingen", m.wissen)
        self.assertGreater(min(g["stoff"], g["härte"]), 5 * g["farbe"])

    def test_ungesehenes_nach_eigenschaften(self):
        m, u, v, g = erfahren()
        self.assertGreater(u.aussicht("nimm:neu_w", v, g, 0.5, m.wissen), 0.7)
        self.assertLess(u.aussicht("nimm:neu_h", v, g, 0.5, m.wissen), 0.4)
        self.assertEqual(u.braucht("nimm:neu_h", m.wissen)[0], {"hat:z": 1})
        self.assertIsNone(u.braucht("nimm:neu_w", m.wissen))
        u.lage, u.takt = {"hat:z": 1}, 1
        self.assertGreater(u.aussicht("nimm:neu_h", v, g, 0.5, m.wissen), 0.6)

    def test_schmerz_uebertraegt_sich_aber_sperrt_nicht(self):
        m, u, _, _ = erfahren(schaden=0.6)
        self.assertGreater(u.lust("nimm:neu_w", m.wissen, 1.0), 0.6)
        self.assertLess(u.lust("nimm:neu_h", m.wissen, 1.0), 0.2)
        self.assertGreater(u.lust("nimm:neu_h", m.wissen, 0.1), 0)

    def test_eigene_erfahrung_geht_vor(self):
        m, u, _, _ = erfahren(schaden=0.6)
        vorher = u.lust("nimm:neu_h", m.wissen, 1.0)
        for i in range(6):                      # es tut nicht weh, und ohne Werkzeug geht es auch
            m.lerne("nimm:neu_h", {"nahe:neu_h": 1}, {"hat:neu_h": 1}, True, 20, 0)
            u.takt += 1
        self.assertGreater(u.lust("nimm:neu_h", m.wissen, 1.0), 3 * vorher)
        self.assertIsNone(u.braucht("nimm:neu_h", m.wissen))
        self.assertEqual(m.erwarte("nimm:neu_h")[0], {})

    def test_vermutung_aendert_das_weltmodell_nicht(self):
        m, u, v, g = erfahren()
        u.aussicht("nimm:neu_h", v, g, 0.5, m.wissen)
        u.braucht("nimm:neu_h", m.wissen)
        self.assertNotIn("nimm:neu_h", m.wissen)

    def test_ohne_eigenschaften_aendert_sich_nichts(self):
        for muster in (True, False):
            spuren = []
            for an in ("", "an"):
                w = Welt(3)
                g = Gehirn(w.hallo(), [("besiegt:ender_dragon", 1)], 3, Schalter(uebertragen=an, muster=muster))
                g.wahrnehmen(w.wahrnehmung())
                spuren.append(lebe(g, w, 300))
            self.assertEqual(*spuren)

    def test_neustart_ergibt_denselben_zustand(self):
        with tempfile.TemporaryDirectory() as t:
            w, s = Neuland(5), Schalter(uebertragen="an", muster=False, begriffe="")
            g = Gehirn(w.hallo(), [], 5, s, tagebuch=t + "/a.db")
            g.wahrnehmen(w.wahrnehmung())
            lebe(g, w, 200)
            h = Gehirn(w.hallo(), [], 5, s, tagebuch=t + "/a.db")
            self.assertEqual(zustand(g), zustand(h))
            self.assertEqual(g.uebertragen.eigen, h.uebertragen.eigen)
            self.assertEqual(g.entscheide(), h.entscheide())


if __name__ == "__main__":
    unittest.main()
