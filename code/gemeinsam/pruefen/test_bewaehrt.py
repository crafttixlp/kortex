"""python pruefen/test_bewaehrt.py"""
import random
import sys
import tempfile
import unittest
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from gesetze import Gesetz                      # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.bewaehrt import Bewaehrt             # noqa: E402
from regelland import Regelland                 # noqa: E402
from test_kern import lebe, zustand             # noqa: E402
from uebungswelt import Welt                    # noqa: E402

AN = dict(uebertragen="an", regeln="bewährt", muster=False, begriffe="")


def lehre(klappt, n=150):
    """Ding hat 'zäh', Werkzeug hat 'kraft'; 'glanz' haben beide und bedeutet nichts."""
    r, u = random.Random(1), Bewaehrt()
    dinge = {f"d{i}": {"zäh": round(r.uniform(0, 8), 2), "glanz": round(r.uniform(0, 8), 2)} for i in range(30)}
    zeug = {f"w{i}": {"kraft": round(r.uniform(0, 5), 2), "glanz": round(r.uniform(0, 8), 2)} for i in range(4)}
    u.sieh({**dinge, **zeug})
    for _ in range(n):
        d, hat = r.choice(sorted(dinge)), [w for w in sorted(zeug) if r.random() < 0.3]
        ok = klappt(dinge[d], [zeug[w] for w in hat])
        u.erlebt(f"tu:{d}", {f"nahe:{d}": 1, **{f"hat:{w}": 1 for w in hat}}, ok, 0)
    u.sieh({"neu_zäh": {"zäh": 7.0, "glanz": 3}, "neu_stark": {"kraft": 7.5, "glanz": 1}, "neu_schwach": {"kraft": 0.5, "glanz": 1}})
    return u


def staerker(d, zeug):
    return any(w["kraft"] >= d["zäh"] for w in zeug)


class Test(unittest.TestCase):
    def test_findet_vergleich_und_wendet_ihn_auf_unbekanntes_an(self):
        u = lehre(staerker)
        self.assertTrue(u.sagt("tu:neu_zäh", "gelingen", {"neu_stark"}).sagt)       # stärker als alles, was es je hatte
        self.assertIn("kraft mindestens so groß ist wie zäh des Dings", " ".join(u.erzaehle()))

    def test_plant_mit_der_regel(self):
        u = lehre(staerker)
        u.preis = {"hat:neu_schwach": 1.0, "hat:neu_stark": 9.0}
        self.assertEqual(u.oeffnet("tu:neu_zäh", {})[0], {"hat:neu_stark": 1})

    def test_wo_nichts_ist_verlaesst_es_sich_auf_nichts(self):
        falsch = 0
        for saat in range(10):
            r = random.Random(f"wurf{saat}")
            wurf = {}
            falsch += bool(lehre(lambda d, z: wurf.setdefault(d["zäh"], r.random() < 0.5)).geprueft(("tu", "gelingen")))
        self.assertLessEqual(falsch, 2)

    def test_falsche_regel_ist_schnell_widerlegt(self):
        u = lehre(staerker)
        for i in range(3):                      # plötzlich nützt Kraft nichts mehr
            u.sieh({f"x{i}": {"zäh": 3.0 + i / 9, "glanz": 2}})
            u.erlebt(f"tu:x{i}", {f"nahe:x{i}": 1, "hat:neu_stark": 1}, False, 0)
        r = u.sagt("tu:neu_zäh", "gelingen", {"neu_stark"})
        self.assertFalse(r and r.sagt)

    def test_eine_vermutung_wird_nicht_an_ihrem_ursprung_geprueft(self):
        u = lehre(staerker, 40)
        for r in u.pool["tu", "gelingen"].values():
            self.assertLessEqual(r.treffer + r.fehler, len(r.dinge))

    def test_ohne_eigenschaften_aendert_sich_nichts(self):
        spuren = []
        for regeln in ("", "bewährt"):
            w = Welt(3)
            g = Gehirn(w.hallo(), [("besiegt:ender_dragon", 1)], 3, Schalter(uebertragen="an", regeln=regeln))
            g.wahrnehmen(w.wahrnehmung())
            spuren.append(lebe(g, w, 300))
        self.assertEqual(*spuren)

    def test_neustart_ergibt_denselben_zustand(self):
        for geht in (False, True):
            with tempfile.TemporaryDirectory() as t:
                w, s = Regelland(5, "vergleich", geht), Schalter(**AN)
                g = Gehirn(w.hallo(), [], 5, s, tagebuch=t + "/a.db")
                g.wahrnehmen(w.wahrnehmung())
                lebe(g, w, 200)
                h = Gehirn(w.hallo(), [], 5, s, tagebuch=t + "/a.db")
                self.assertEqual(zustand(g), zustand(h))
                self.assertEqual(g.uebertragen.erzaehle(), h.uebertragen.erzaehle())
                self.assertEqual(g.entscheide(), h.entscheide())

    def test_kennt_keine_namen(self):
        text = (HIER.parent / "kortex/bewaehrt.py").read_text()
        for wort in ("pickaxe", "stone", "iron", "abbauen", "haerte", "härte", "stoff"):
            self.assertNotIn(wort, text)


if __name__ == "__main__":
    unittest.main()
