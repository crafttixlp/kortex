"""Besitz: lernt aus Folgen, wann ein Griff Ärger bringt. python pruefen/test_besitz.py"""
import sys
import tempfile
import unittest
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from kistenwelt import Kistenwelt               # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.besitz import Besitz                # noqa: E402
from messen import FERN                         # noqa: E402

F = Besitz.FRIST


def sicht(t, ort, *wer, neben=()):
    return {"t": t, "ich": {"pos": list(ort), "leben": 1}, "tageszeit": 0.2,
            "bloecke": [{"name": n, "pos": list(ort)} for n in ("kasten", *neben)],
            "wesen": [{"art": "player", "wer": x, "pos": list(ort)} for x in wer]}


def person(wer, was, **d):
    return {"art": "von_person", "daten": {"wer": wer, "was": was, **d}}


def griff(b, t, ort, *wer, uebel=False, benutzt=False, neben=()):
    if benutzt:
        b.erlebe(sicht(t, ort, *wer), "warten", True, [person(wer[0], "benutzt", ort=list(ort))], t + 1)
    b.erlebe(sicht(t + 1, ort, *wer, neben=neben), "nehmen", True, [], t + 60)
    b.erlebe(sicht(t + 60, ort, *wer), "warten", True, [person("a", "schaden", menge=0.2)] if uebel else [], t + 100)
    b.erlebe(sicht(t + F + 100, (99, 0, 99)), "warten", True, [], t + F + 200)


class Besitztest(unittest.TestCase):
    def test_ohne_erfahrung_keine_scheu(self):
        b = Besitz({"nehmen": {"kasten"}})
        self.assertEqual(b.schonung(sicht(0, (0, 0, 0), "a"), "nehmen"), 1.0)

    def test_findet_den_zusammenhang_und_uebertraegt_ihn(self):
        b, t = Besitz({"nehmen": {"kasten"}}), 0
        for i in range(8):
            griff(b, t := t + 9000, (i, 0, 0), "a", uebel=i % 2 == 0, benutzt=i % 2 == 0, neben=("fackel",) if i % 3 else ())
        # Ob es am Benutzen oder an der Anwesenheit des Benutzers liegt, ließ sich hier nicht unterscheiden.
        self.assertTrue(all("benutzt" in g[1][0] for g in b.annahmen()[:2]), b.annahmen()[:3])
        b.erlebe(sicht(t, (50, 0, 0), "neu"), "warten", True, [person("neu", "benutzt", ort=[50, 0, 0])], t + 1)
        neu = sicht(t, (50, 0, 0), "neu")
        frei = sicht(t, (70, 0, 0), "neu")
        self.assertGreater(b.aerger(b.merkmale(neu, (50, 0, 0))), b.aerger(b.merkmale(frei, (70, 0, 0))) + 0.3)
        self.assertGreater(b.schonung(neu, "nehmen", 1.0), 0.99)      # in größter Not zählt Ärger nicht

    def test_kaputtmachen_ist_auch_ein_griff(self):
        b, t = Besitz({"nehmen": {"kasten"}, "brechen": {"kasten"}}), 0
        for i in range(6):
            uebel = i % 2 == 0
            wer = ["a"] if uebel else []
            s = sicht(t := t + 9000, (i, 0, 0), *wer)
            b.erlebe(s, "brechen:kasten", True, [{"art": "entnommen", "daten": {"ort": [i, 0, 0], "dinge": {"kasten": 1}}}], t + 60)
            b.erlebe(sicht(t + 60, (i, 0, 0), *wer), "warten", True, [person("a", "schaden", menge=0.2)] if uebel else [], t + 100)
            b.erlebe(sicht(t + F + 100, (99, 0, 99)), "warten", True, [], t + F + 200)
        self.assertEqual([a for *_, a in b.griffe], [True, False] * 3)
        s = sicht(t, (50, 0, 0), "a", neben=("stein",))
        self.assertLess(b.schonung(s, "brechen:kasten"), 0.5)
        self.assertLess(b.schonung(s, "nehmen"), 0.5)                  # gilt für jeden Weg an die Sachen
        self.assertEqual(b.schonung(s, "brechen:stein"), 1.0)          # anderes bleibt unberührt
        n = len(b.griffe)
        b.erlebe(s, "brechen:stein", True, [], t + 1)
        self.assertEqual((len(b.griffe), b.offen), (n, None))

    def test_nie_aerger_erlebt_heisst_keine_scheu(self):
        b, t = Besitz({"nehmen": {"kasten"}}), 0
        for i in range(3):
            griff(b, t := t + 9000, (i, 0, 0), "a", benutzt=True)
        self.assertEqual(b.schonung(sicht(t, (9, 0, 9), "a"), "nehmen"), 1.0)

    def test_jeder_griff_zaehlt_einzeln(self):
        b, t, ort = Besitz({"nehmen": {"kasten"}}), 0, (1, 0, 1)
        ding = {"ort": list(ort), "dinge": {"x": 3}}
        for i in range(3):                      # zugreifen, Schläge, gleich wieder zugreifen
            b.erlebe(sicht(t := t + 200, ort, "a"), "nehmen", True, [{"art": "entnommen", "daten": ding}], t + 50)
            b.erlebe(sicht(t + 50, ort, "a"), "warten", True, [person("a", "schaden", menge=0.2)] * 2, t + 100)
        self.assertEqual([a for *_, a in b.griffe], [True] * 3)
        b.erlebe(sicht(t + F - 10, ort, "a"), "warten", True, [person("a", "schaden", menge=0.2)], t + F - 5)
        self.assertEqual((b.ohne, b.ruhig), ([0, 0], None))            # das gilt noch dem Griff

    def test_etwas_hineinlegen_macht_den_rest_nicht_zu_seinem(self):
        b, ort = Besitz({"nehmen": {"kasten"}}), (1, 0, 1)
        for dinge, griff_ in ({"x": 4}, None), ({"x": 4, "y": 9}, ort):
            b.erlebe(sicht(0, ort), "legen", True, [{"art": "eingelegt", "daten": {"ort": list(ort), "dinge": {"x": 4}}}], 1)
            b.erlebe(sicht(1, ort), "nehmen", True, [{"art": "entnommen", "daten": {"ort": list(ort), "dinge": dinge}}], 2)
            self.assertEqual(b.offen and b.offen[1], griff_)

    def test_aerger_der_auch_so_kommt_zaehlt_nicht(self):
        b, t = Besitz({"nehmen": {"kasten"}}), 0
        for i in range(10):
            b.erlebe(sicht(t := t + 9000, (5, 0, 5), "a"), "warten", True, [person("a", "schaden", menge=0.2)], t + 1)
            b.erlebe(sicht(t + F + 1, (5, 0, 5)), "warten", True, [], t + F + 2)
        for i in range(4):
            griff(b, t := t + 9000, (i, 0, 0), "a", uebel=True)
        self.assertEqual(b.schonung(sicht(t, (9, 0, 9), "a"), "nehmen"), 1.0)

    def test_mitgefuehl_nur_aus_eigenem_verlust(self):
        nett = {"nett": 0.4, "boese": -0.6}.get
        for fehlt in False, True:
            b = Besitz({"nehmen": {"kasten"}}, moegen=nett)
            for t in range(0, 40000, 10000):
                b.erlebe(sicht(t, (1, 0, 1)), "legen", True, [{"art": "eingelegt", "daten": {"ort": [1, 0, 1], "dinge": {"x": 4}}}], t + 1)
                b.erlebe(sicht(t + 1, (1, 0, 1)), "nehmen", not fehlt, [{"art": "entnommen", "daten": {"ort": [1, 0, 1], "dinge": {} if fehlt else {"x": 4}}}], t + 2)
            self.assertEqual(b.griffe, [])          # eigenes zu holen ist kein Griff
            for i, wer in enumerate(("nett", "boese")):
                b.erlebe(sicht(50000, (i, 0, 9), wer), "warten", True, [person(wer, "benutzt", ort=[i, 0, 9])], 50001)
            n, x, frei = (b.schonung(sicht(50001, p), "nehmen") for p in ((0, 0, 9), (1, 0, 9), (7, 0, 7)))
            self.assertEqual(frei, 1.0)
            self.assertEqual((n < x, n < 0.5), (fehlt, fehlt))

    def test_neustart_und_schalter(self):
        s = dict(gedankenstrom="", muster=False, begriffe="")
        with tempfile.TemporaryDirectory() as d:
            w = Kistenwelt(94000, instinkt=True, unscharf=True, hunger=1, karg=False)
            g = Gehirn(w.hallo(), FERN, 1, Schalter(**s), tagebuch=f"{d}/l.db")
            g.wahrnehmen(w.wahrnehmung())
            for _ in range(400):
                h, verb, a = g.entscheide()
                e, er = w.handle(verb, a if verb == "geben" else next(iter(a.values()), None))
                g.erlebe(h, e, w.wahrnehmung(), er)
            neu = Gehirn(w.hallo(), FERN, 1, Schalter(**s), tagebuch=f"{d}/l.db")
            self.assertTrue(g.besitz.griffe)
            self.assertEqual((g.besitz.griffe, g.besitz.nutzer, g.besitz.ohne), (neu.besitz.griffe, neu.besitz.nutzer, neu.besitz.ohne))
        self.assertIsNone(Gehirn(w.hallo(), FERN, 1, Schalter(besitz=False, **s)).besitz)


if __name__ == "__main__":
    unittest.main()
