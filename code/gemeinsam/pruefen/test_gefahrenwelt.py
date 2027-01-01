"""Die Gefahrenwelt: gleiche Saat gleiches Leben, Sturz, Ertrinken und Feuer mit richtiger Ursache, das Loch hält ihn fest."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from gefahrenwelt import WERTE, Gefahrenwelt        # noqa: E402
from serverwelt_messen import lebe                  # noqa: E402


def welt(**werte):
    w = Gefahrenwelt(1000, {"pech": {}, "kommen": (0, 0), "mitspieler": 0, "lava": 0, **werte})
    w.hier, w.feinde = [], []
    return w


class Test(unittest.TestCase):
    def test_gleiche_saat_gleiches_leben(self):
        a, b = (lebe((1000, {}, None, 0.3), Welt=Gefahrenwelt) for _ in range(2))
        self.assertEqual(a, b)

    def test_ursachen(self):
        for ursache, w, tu in (("sturz", welt(sturz=1), "dorf_suchen"), ("ertrinken", welt(sturz=0, heraus=0, luft=1), "erkunden"), ("feuer", welt(sturz=0, verbrennt=9), "graben")):
            w.leben, w.loch = 0.01, ursache == "ertrinken"
            if ursache == "feuer":
                w._hier()["lava"] = 99
            e, er = w.handle(tu)
            self.assertEqual((e["grund"], w.ursachen[0], w.leben, w.loch), ("tod", ursache, 1.0, False))
            self.assertIn("tod", [x["art"] for x in er])

    def test_ohne_gefahr_kein_schaden(self):
        w = welt(sturz=0, loch=0)
        for _ in range(200):
            self.assertFalse([x for x in w.handle("erkunden")[1] if x["art"] == "schaden"])

    def test_loch_haelt_fest(self):
        w = welt(heraus=0, luft=0)
        w.loch, ort = True, w.pos
        self.assertEqual([w.handle(f)[0]["ok"] for f in ("erkunden", "dorf_suchen")], [False, False])
        self.assertEqual((w.pos, w.wahrnehmung()["geht"]["hinaus"]), (ort, []))
        w.w = {**w.w, "heraus": 1}
        self.assertTrue(w.handle("erkunden")[0]["ok"])

    def test_nach_dem_graben_im_loch(self):
        w = welt(grube=1, frei=0, ungrabbar=0)
        w.handle("graben")
        self.assertEqual((w.wahrnehmung()["geht"]["graben"], w.wahrnehmung()["geht"]["hinaus"]), ([], [None]))
        w.handle("hinaus")
        self.assertNotIn("graben", w.wahrnehmung()["geht"])

    def test_werte_vollstaendig(self):
        self.assertLessEqual({"sturz", "loch", "lava"}, WERTE.keys())


if __name__ == "__main__":
    unittest.main()
