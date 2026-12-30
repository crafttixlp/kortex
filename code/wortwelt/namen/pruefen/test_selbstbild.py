"""python pruefen/test_selbstbild.py"""
import random
import sys
import tempfile
import unittest
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.selbstbild import Selbstbild        # noqa: E402
from kortex.weltmodell import Weltmodell        # noqa: E402
from uebungswelt import Welt                    # noqa: E402

FERN = [("besiegt:ender_dragon", 1)]


class Bekannt:
    gut = [1]


class Test(unittest.TestCase):
    def test_lernt_seinen_irrtum(self):
        s, z = Selbstbild(), random.Random(1)
        self.assertEqual(s.sage("gelingen", "kann:a", Bekannt, 0.9), 0.9)       # ohne Erfahrung bleibt die Schätzung
        for _ in range(300):
            s.lerne("kann:a", Bekannt, (0.9, 0), z.random() < 0.5, False)       # überschätzt sich
            s.lerne("mach:a", Bekannt, (0.5, 0), z.random() < 0.9, False)       # unterschätzt sich
        self.assertAlmostEqual(s.sage("gelingen", "kann:b", Bekannt, 0.9), 0.5, delta=0.1)
        self.assertAlmostEqual(s.sage("gelingen", "mach:b", Bekannt, 0.5), 0.9, delta=0.1)
        f = {x["faehigkeit"]: x for x in s.fakten()}
        self.assertIn(f["kann"]["urteil"], ("unsicher", "selten"))       # klappt etwa jedes zweite Mal
        self.assertEqual((f["kann"]["neigung"], f["mach"]["neigung"]), ("richtig", "richtig"))
        for _ in range(12):
            s.lerne("flieg:a", None, (0.3, 0), False, False)
        s.lerne("tauch:a", None, (0.3, 0), True, False)
        f = {x["faehigkeit"]: x["urteil"] for x in s.fakten()}
        self.assertEqual((f["flieg"], f["tauch"]), ("nie geklappt", "zu wenig probiert"))
        self.assertIn("schätze mich dabei richtig ein", s.erzaehle()[0])

    def test_altes_koennen_verblasst(self):
        alt, neu = Selbstbild(1), Selbstbild()
        for ok, n in ((False, 200), (True, 30)):        # erst klappt es nie, dann ändert sich der Körper
            for s in (alt, neu):
                for _ in range(n):
                    s.lerne("geh:a", Bekannt, (0.5, 0), ok, False)
        self.assertLess(alt.sage("gelingen", "geh:a", Bekannt, 0.5), 0.5)
        self.assertGreater(neu.sage("gelingen", "geh:a", Bekannt, 0.5), 0.8)
        self.assertEqual((neu.fakten()[0]["urteil"], neu.fakten()[0]["wandel"]), ("kann", "besser"))

    def test_weiss_wann_es_heikel_wird(self):
        s = Selbstbild()
        for i in range(400):
            s.erlebt(1.0, "geh", False, 0)
            s.erlebt(0.05, "kaempf", i % 3 == 0, 0)
            s.erlebt(0.05, "iss", False, 0)
        self.assertLess(s.todesgefahr(1.0), 0.02)
        self.assertGreater(s.todesgefahr(0.05), 0.1)
        self.assertGreater(s.heikel(0.05, "kaempf"), 0.1)
        self.assertEqual(s.heikel(0.05, "iss"), 0)       # was es ohnehin riskiert, macht keine Angst
        self.assertEqual((s.befinden(0.05)["urteil"], s.befinden(1.0)["urteil"]), ("in Lebensgefahr", "gut"))

    def test_satt_ist_kein_fehlendes_ding(self):
        m = Weltmodell()
        for hunger, dinge, ok in ((0.5, ("brot", "kohle"), True), (0.99, ("brot",), False), (0.6, ("brot", "kohle"), True)):
            vor = {"hunger": hunger, "leben": 1, **{"hat:" + d: 1 for d in dinge}}
            m.lerne("iss:brot", vor, {"hunger": 0.3, "hat:brot": -1} if ok else {}, ok, 30, 0)
        self.assertEqual(m.wissen["iss:brot"].voraus, {"hat:brot": 1})

    def test_je_groesser_der_wunsch_desto_mehr_wagt_es(self):
        g = Gehirn(Welt(0).hallo(), FERN)
        self.assertLess(g._bereit(0), g._bereit(0.5))
        self.assertLessEqual(g._bereit(1), g.VERBOTEN)

    def test_neustart_gleiches_selbstbild(self):
        s = Schalter(selbstbild=True, wagemut=True, ueben=True)
        with tempfile.TemporaryDirectory() as d:
            w = Welt(1001, unscharf=True)
            g = Gehirn(w.hallo(), FERN, 1, s, tagebuch=d + "/t.db")
            g.wahrnehmen(w.wahrnehmung())
            for _ in range(300):
                h, verb, a = g.entscheide()
                e, er = w.handle(verb, next(iter(a.values()), None))
                g.erlebe(h, e, w.wahrnehmung(), er)
            n = Gehirn(w.hallo(), FERN, 1, s, tagebuch=d + "/t.db")
        self.assertEqual(vars(g.selbst), vars(n.selbst))


if __name__ == "__main__":
    unittest.main()
