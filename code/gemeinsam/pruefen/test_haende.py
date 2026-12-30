"""python pruefen/test_haende.py"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from hand_messen import vormachen               # noqa: E402
from handwelt import Handserver, Handwelt                   # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.grundwissen import Grundwissen      # noqa: E402


def neu(welt, saat=1, hallo=None, **k):
    g = Gehirn(hallo or welt.hallo(), [], saat, Schalter(gedankenstrom="", muster=False, begriffe="", hand=True), **k)
    g.wahrnehmen(welt.wahrnehmung())
    return g


def lebe(g, welt, n):
    o = []
    for _ in range(n):
        h, verb, a = g.entscheide()
        o.append(h)
        e, er = welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er)
    return o


class TestHaende(unittest.TestCase):
    def setUp(self):
        self.welt = Handwelt(1003, braucht=True, pech=0)
        (self.griff, self.ding), (self.fund, _) = next((k, v) for k, v in self.welt.wirkung.items() if v[0] == "fund0")
        self.h = ":".join(self.griff)

    def test_merkt_sich_womit(self):
        g = neu(self.welt)
        vormachen(g, self.welt)
        self.assertIn("hat:" + self.fund, g.modell.wissen[f"{self.h}|{self.ding}"].folgen)
        self.assertFalse(g.modell.wissen[f"{self.h}|bone"].gut)
        self.assertEqual(g.modell.erwarte(f"{self.h}|{self.ding}")[0].get("in_hand:" + self.ding), 1)

    def test_nimmt_es_vor_dem_griff_in_die_hand(self):
        g = neu(self.welt)
        vormachen(g, self.welt)
        self.welt._hier()[self.griff[1]] = 9
        self.welt.inv, self.welt.hand = {self.ding: 1, "bone": 1}, "bone"
        g.wahrnehmen(self.welt.wahrnehmung())
        g.fernziele, g.ABSCHWEIFEN, g.ZWEIFEL = [("hat:" + self.fund, 1)], 0, 0
        self.assertEqual(lebe(g, self.welt, 2), ["ausruesten:" + self.ding, self.h])
        self.assertIn(self.fund, self.welt.inv)

    def test_gibt_auf_wenn_ein_bekannter_griff_hier_nicht_geht(self):
        g = neu(self.welt)
        griff = next(f"{v}:{z}" for ((v, z), ding), _ in self.welt.wirkung.items() if ding is None)
        lage = self.welt.wahrnehmung()
        for ok in [True] * 3 + [False] * 9:
            g.wahrnehmen(lage)
            nach = {**lage, "inventar": {**lage["inventar"], **({"fund6": 1} if ok else {})}}
            g.erlebe(griff, {"ok": ok, "grund": "" if ok else "kein_weg", "t": lage["t"] + 20}, {**nach, "t": lage["t"] + 20}, [])
        self.assertTrue(g._ruht(griff) and g._ruht(griff + "|"))
        self.assertNotIn(griff, g._optionen())

    def test_an_den_koerper_geht_kein_strich(self):
        self.assertFalse([h for h in lebe(neu(self.welt), self.welt, 300) if "|" in h])

    def test_neustart_ergibt_dasselbe(self):
        with tempfile.TemporaryDirectory() as d:
            g = neu(self.welt, tagebuch=d + "/x.db")
            lebe(g, self.welt, 200)
            wieder = neu(self.welt, tagebuch=d + "/x.db")
            self.assertEqual({h: (w.voraus, w.folgen) for h, w in g.modell.wissen.items()},
                             {h: (w.voraus, w.folgen) for h, w in wieder.modell.wissen.items()})
            self.assertEqual(g.entscheide(), wieder.entscheide())

    def test_grundwissen_gibt_es_weiter(self):
        g = neu(self.welt, mitschreiben=True)
        vormachen(g, self.welt)
        jung = neu(self.welt, grundwissen=Grundwissen.aus([g]))
        self.assertIn("hat:" + self.fund, jung.modell.wissen[f"{self.h}|{self.ding}"].folgen)

    def test_ohne_meldung_des_koerpers_aendert_sich_nichts(self):
        folgen = []
        for hand in (True, False):
            welt = Handwelt(1003, braucht=True)
            hallo = welt.hallo()
            for f in hallo["faehigkeiten"]:
                for a in f["argumente"]:
                    a.pop("haelt", None)
            g = Gehirn(hallo, [], 1, Schalter(gedankenstrom="", hand=hand))
            g.wahrnehmen({**(w := welt.wahrnehmung()), "ich": {k: v for k, v in w["ich"].items() if k != "hand"}})
            o = []
            for _ in range(200):
                h, verb, a = g.entscheide()
                o.append(h)
                e, er = welt.handle(verb, next(iter(a.values()), None))
                w = welt.wahrnehmung()
                w["ich"].pop("hand")
                g.erlebe(h, e, w, er)
            folgen.append(o)
        self.assertEqual(*folgen)

    def test_vertraegt_sich_mit_allen_bereichen(self):
        for mehr in ({}, dict(uebertragen="an", regeln="bewährt", gedankenstrom="still"), dict(muede=True, sicher=2400, rufe=True, folgen=True, benennen=True)):
            welt = Handserver(1003, bedrohung=True)
            g = Gehirn(welt.hallo(), [("hat:iron_pickaxe", 1)], 1, Schalter(hand=True, **mehr))
            def sehen():
                w = welt.wahrnehmung()
                if "regeln" in mehr:            # Eigenschaften, wie sie der Körper mit EIGENSCHAFTEN=ja meldet
                    w["eigenschaften"] = {x: {"laenge": len(x), "art": x[-3:]} for x in [*welt.inv, *(b["name"] for b in w["bloecke"]), *(x["art"] for x in w["wesen"])]}
                return w
            g.wahrnehmen(sehen())
            for _ in range(400):
                h, verb, a = g.entscheide()
                self.assertFalse(verb in g.haende.verben and "|" in h)
                e, er = welt.handle(verb, next(iter(a.values()), None))
                g.erlebe(h, e, sehen(), er)
            self.assertTrue(any("|" in h for h in g.modell.wissen))

    def test_aeltere_zustaende_kennen_den_bereich_nicht(self):
        g = Gehirn(self.welt.hallo(), [], 1, Schalter(gedankenstrom=""))
        g.wahrnehmen(self.welt.wahrnehmung())
        lebe(g, self.welt, 20)
        del g.haende, g.s.hand
        for w in g.modell.wissen.values():
            del w.haelt
        lebe(g, self.welt, 20)


if __name__ == "__main__":
    unittest.main()
