"""python pruefen/test_grundwissen.py"""
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from kortex import Gehirn, Schalter                       # noqa: E402
from kortex.grundwissen import Grundwissen, aus_tagebuechern    # noqa: E402
from kortex.weltmodell import Weltmodell        # noqa: E402
from test_kern import FERN, lebe, zustand       # noqa: E402
from uebungswelt import Welt                    # noqa: E402


def regeln(w):
    return {h: (x.versuche, x.voraus, x.folgen, x.p_ok, x.dauer) for h, x in w.modell.wissen.items()}


class Geteilt(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.ordner = tempfile.TemporaryDirectory()
        cls.pfade, cls.kortexe = [], []
        for i in range(2):
            p = f"{cls.ordner.name}/{i}.db"
            w = Welt(1501 + i, unscharf=True, regeln=1500)
            g = Gehirn(w.hallo(), FERN, i, tagebuch=p, mitschreiben=True)
            g.wahrnehmen(w.wahrnehmung())
            lebe(g, w, 400)
            g.tagebuch.zu()
            cls.pfade.append(p)
            cls.kortexe.append(g)
        cls.w = Grundwissen.aus(cls.kortexe)

    @classmethod
    def tearDownClass(cls):
        cls.ordner.cleanup()

    def neuer(self, wissen, **k):
        w = Welt(1509, unscharf=True, regeln=1500)
        g = Gehirn(w.hallo(), FERN, 9, grundwissen=wissen, **k)
        g.wahrnehmen(w.wahrnehmung())
        return g, w

    def test_jede_erfahrung_genau_einmal(self):
        self.assertEqual(sum(x.versuche for x in self.w.modell.wissen.values()), 800)

    def test_aus_tagebuechern_dasselbe(self):
        self.assertEqual(regeln(aus_tagebuechern(self.pfade)), regeln(self.w))

    def test_datei_dasselbe(self):
        subprocess.run([sys.executable, "-m", "kortex.grundwissen", self.ordner.name + "/a.wissen", *self.pfade],
                       cwd=HIER.parent, check=True, capture_output=True)
        self.assertEqual(regeln(Grundwissen.aus_bytes(Path(self.ordner.name, "a.wissen").read_bytes())), regeln(self.w))

    def test_schalter_ueberleben_das_laden(self):
        """Grundwissen ersetzt Modell und Neugier, aber nicht die Einstellungen des neuen Kortex."""
        for schalter in (Schalter(), Schalter(muster=True), Schalter(muster=False, begriffe=""),
                         Schalter(satt_genau=False), Schalter(ruhen=False), Schalter(zufall_pruefen=False)):
            ohne, mit = self.neuer(None, schalter=schalter)[0], self.neuer(self.w, schalter=schalter)[0]
            self.assertTrue(mit.modell.wissen)
            for teil in "modell", "neugier":
                a, b = getattr(ohne, teil), getattr(mit, teil)
                self.assertEqual(a.__dict__.keys(), b.__dict__.keys())
                self.assertIs(type(a.muster), type(b.muster), schalter)
            self.assertIs(mit.modell.muster, mit.neugier.muster)
            for k, v in vars(ohne.modell).items():
                if isinstance(v, bool):
                    self.assertEqual(getattr(mit.modell, k), v, (k, schalter))
            self.assertEqual({w.zufall_pruefen for w in mit.modell.wissen.values()}, {ohne.modell.zufall_pruefen})

    def test_keine_orte(self):
        for h, menge in self.w.neugier.gesehen.items():
            self.assertTrue(all(ort is None for _, ort in menge), h)
        g, _ = self.neuer(self.w)
        self.assertEqual((g.orte.orte, g.besiegt), (self.neuer(None)[0].orte.orte, {}))

    def test_neuer_aendert_grundwissen_nicht(self):
        vorher = regeln(Grundwissen.aus(self.kortexe))
        lebe(*self.neuer(self.w), 150)
        self.assertEqual(vorher, regeln(self.w))

    def test_neustart_mit_grundwissen(self):
        with tempfile.TemporaryDirectory() as d:
            g, w = self.neuer(self.w, tagebuch=d + "/a.db")
            lebe(g, w, 300)
            neu = Gehirn(w.hallo(), FERN, 9, tagebuch=d + "/a.db")      # ohne die Datei noch einmal anzugeben
            neu.wahrnehmen(w.wahrnehmung())
            self.assertEqual(zustand(g), zustand(neu))
            self.assertEqual(g.entscheide(), neu.entscheide())
            g.tagebuch.zu()
            neu.tagebuch.zu()

    def test_nicht_in_eine_andere_welt(self):
        hallo = {**Welt(1509).hallo(), "welt": "minecraft-1.21.1"}
        with tempfile.TemporaryDirectory() as d:
            for k in ({}, {"tagebuch": d + "/a.db"}):
                with self.assertRaises(ValueError):
                    Gehirn(hallo, FERN, 9, grundwissen=self.w, **k)
        fremd = Gehirn(hallo, FERN, 9, mitschreiben=True)
        with self.assertRaises(ValueError):
            Grundwissen.aus([self.kortexe[0], fremd])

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
