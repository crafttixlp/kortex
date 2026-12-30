"""python pruefen/test_worte.py"""
import re
import sys
import tempfile
import unittest
from pathlib import Path

WELT = Path(__file__).resolve().parents[2] / "wortwelt" / "stufe2"
sys.path[:0] = [str(Path(__file__).resolve().parents[1]), str(Path(__file__).resolve().parent), str(WELT / "pruefen"), str(WELT / "welt")]
import kortex.gehirn  # noqa: E402  zuerst: dieser Kern, nicht die Kopie in wortwelt/
import leben  # noqa: E402
import zuhause  # noqa: E402
from kortex.gehirn import Gehirn, Schalter  # noqa: E402


class Test(unittest.TestCase):
    def test_kern_kennt_keine_woerter_der_welt(self):
        text = "\n".join(re.sub(r"#.*", "", re.sub(r'"""[\s\S]*?"""', "", (Path(kortex.gehirn.__file__).parent / f).read_text()))
                         for f in ("worte.py", "sprechen.py"))
        for w in [*zuhause.SPIELZEUG, *zuhause.MOEBEL, *zuhause.TIERE, *zuhause.LEUTE, *zuhause.FARBEN, *zuhause.EINE, *zuhause.ZWEI, "heiß"]:
            self.assertNotIn(f'"{w}"', text)
            self.assertNotIn(f'{w}:', text)

    def test_aus_veraendert_nichts(self):
        self.assertFalse(Schalter().worte)
        z = zuhause.Zuhause(1005)
        self.assertIsNone(Gehirn(z.hallo(), schalter=Schalter(netze="")).worte)

    def test_ohne_gesprochenes_gleich(self):
        """Eine Welt, in der niemand spricht, verläuft mit und ohne Wortlernen gleich."""
        from uebungswelt import Welt
        spuren = []
        for an in (False, True):
            w = Welt(1003)
            g = Gehirn(w.hallo(), saat=3, schalter=Schalter(netze="", worte=an))
            g.wahrnehmen(w.wahrnehmung())
            spur = []
            for _ in range(150):
                h, v, a = g.entscheide()
                arg = next(iter(a.values()), None)
                erg, er = antwort(w, v, arg)
                g.erlebe(h, erg, w.wahrnehmung(), er)
                spur.append(h)
            spuren.append(spur)
        self.assertEqual(*spuren)

    def test_neustart_setzt_dasselbe_leben_fort(self):
        with tempfile.TemporaryDirectory() as d:
            g, z = leben.neu(1006, tagebuch=f"{d}/a.db")
            leben.lebe(g, z, 250)
            g2 = Gehirn(z.hallo(), saat=1006, schalter=g.s, tagebuch=f"{d}/a.db")
            for k in ("bild", "tat", "nicht", "folge", "schmerz", "gelobt", "bitte", "nehmen"):
                self.assertEqual(getattr(g.worte, k), getattr(g2.worte, k), k)
            self.assertEqual(g.entscheide(), g2.entscheide())

    def test_neustart_mit_reden(self):
        """Auch was es beim Sprechen erlebt hat, steht nach dem Neustart wieder da."""
        with tempfile.TemporaryDirectory() as d:
            g, z = leben.neu(1008, tagebuch=f"{d}/a.db", frei=True, nein=True, reden="eltern")
            alt, type(g.worte.sprechen).REIF = type(g.worte.sprechen).REIF, 0.0
            try:
                leben.lebe(g, z, 400)
                g2 = Gehirn(z.hallo(), saat=1008, schalter=g.s, tagebuch=f"{d}/a.db")
                self.assertTrue(g.worte.sprechen.wirkt)
                for k in ("wunsch", "probe", "danach", "zahl", "hilft", "wirkt", "lohnt"):
                    self.assertEqual(getattr(g.worte.sprechen, k), getattr(g2.worte.sprechen, k), k)
                self.assertEqual(g.worte.deutet, g2.worte.deutet)
                self.assertEqual(g.entscheide(), g2.entscheide())
            finally:
                type(g.worte.sprechen).REIF = alt

    def test_sagt_nichts_ohne_eigenen_schalter(self):
        self.assertFalse(Schalter().sagen)
        z = zuhause.Zuhause(1005, reden="eltern")
        self.assertIn("sprache", z.hallo())
        self.assertIsNone(Gehirn(z.hallo(), schalter=Schalter(netze="", worte=True)).worte.sprechen)

    def test_schweigt_wo_es_nicht_sprechen_kann(self):
        z = zuhause.Zuhause(1005)
        self.assertNotIn("sprache", z.hallo())
        self.assertIsNone(leben.neu(1005)[0].worte.sprechen)

    def test_lernt(self):
        neu = []
        for saat in 1007, 1008, 1009:           # ein einzelnes Leben schwankt zu stark
            g, z = leben.neu(saat)
            leben.lebe(g, z, 1500)
            neu.append(leben.pruefe(g, z, saat, 20)["neu"])
        self.assertGreater(sum(neu) / 3, 0.4, neu)


def antwort(w, v, arg):
    r = w.handle(v, arg)
    return r


if __name__ == "__main__":
    unittest.main()
