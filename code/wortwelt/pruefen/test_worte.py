"""python pruefen/test_worte.py"""
import re
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import leben  # noqa: E402
import zuhause  # noqa: E402
from kortex.gehirn import Gehirn, Schalter  # noqa: E402


class Test(unittest.TestCase):
    def test_kern_kennt_keine_woerter_der_welt(self):
        text = "\n".join(re.sub(r"#.*", "", re.sub(r'"""[\s\S]*?"""', "", (Path(leben.__file__).parents[1] / "kortex" / f).read_text()))
                         for f in ("worte.py",))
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

    def test_lernt(self):
        g, z = leben.neu(1007)
        leben.lebe(g, z, 1500)
        e = leben.pruefe(g, z, 1007, 20)
        self.assertGreater(e["neu"], 0.4)


def antwort(w, v, arg):
    r = w.handle(v, arg)
    return r


if __name__ == "__main__":
    unittest.main()
