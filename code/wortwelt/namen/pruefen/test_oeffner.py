"""python pruefen/test_oeffner.py"""
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.grundwissen import Grundwissen, aus_tagebuechern    # noqa: E402
from werkwelt import Werkwelt                   # noqa: E402

AUS = dict(gedankenstrom="", muster=False, begriffe="", netze="")
HALLO = {"welt": "t", "faehigkeiten": [{"name": "nimm", "argumente": [{"name": "b", "art": "block"}]},
                                       {"name": "mach", "argumente": [{"name": "g", "art": "gegenstand", "werte": ["haken", "beil"]}]}]}


def sicht(t, geht, inventar=None, bloecke=("fels",), **mehr):
    return {"t": t, "ich": {"pos": [0, 0, 0], "leben": 1, "hunger": 1, "dimension": "d"}, "inventar": inventar or {},
            "bloecke": [{"name": b, "pos": [i, 0, 0]} for i, b in enumerate(bloecke)], "wesen": [], "tageszeit": 0.1, "geht": geht, **mehr}


class Test(unittest.TestCase):
    def lebe(self, mitschreiben=False, **s):
        """Fels geht nur mit haken. Er probiert es nie ohne, sieht es aber."""
        g = Gehirn(HALLO, schalter=Schalter(**AUS, **s), mitschreiben=mitschreiben)
        g.wahrnehmen(sicht(0, {"nimm": []}, {"holz": 1}))
        g.wahrnehmen(sicht(1, {"nimm": ["fels"]}, {"holz": 1, "haken": 1}))
        g.erlebe("nimm:fels", {"ok": True}, sicht(2, {"nimm": ["fels"]}, {"holz": 1, "haken": 1, "stein": 1}))
        g.wahrnehmen(sicht(3, {"nimm": []}, {"holz": 1, "stein": 1}))      # verloren
        return g

    def test_lernt_werkzeug_durch_zusehen(self):
        self.assertEqual(self.lebe().modell.erwarte("nimm:fels")[0].get("hat:haken"), 1)
        self.assertNotIn("hat:holz", self.lebe().modell.erwarte("nimm:fels")[0])
        self.assertNotIn("hat:haken", self.lebe(oeffner=False).modell.erwarte("nimm:fels")[0])

    def test_satt_ist_kein_fehlendes_ding(self):
        """Brot geht satt nicht. Daraus darf nicht werden: Brot essen braucht einen Stock."""
        hallo = {"welt": "t", "faehigkeiten": [{"name": "iss", "argumente": [{"name": "g", "art": "gegenstand"}], "hilft": ["hunger"]}]}
        for hilft in (["hunger"], []):
            hallo["faehigkeiten"][0]["hilft"] = hilft
            g = Gehirn(hallo, schalter=Schalter(**AUS))
            hungrig = sicht(0, {"iss": ["brot"]}, {"brot": 3, "stock": 1})
            hungrig["ich"]["hunger"] = 0.4
            g.wahrnehmen(hungrig)
            g.erlebe("iss:brot", {"ok": True}, sicht(1, {"iss": []}, {"brot": 2, "stock": 1}))
            g.wahrnehmen(sicht(2, {"iss": []}, {"brot": 2}))
            self.assertEqual(g.modell.erwarte("iss:brot")[0], {"hat:brot": 1})

    def test_braucht(self):
        w = sicht(0, {"mach": []}, {"holz": 1}, braucht={"mach": {"beil": {"hat": {"holz": 2}, "nahe": ["bank"]}}})
        for an in (True, False):
            g = Gehirn(HALLO, schalter=Schalter(**AUS, braucht=an))
            g.wahrnehmen(w)
            self.assertEqual(g.modell.erwarte("mach:beil")[0], {"hat:holz": 2, "nahe:bank": 1} if an else {})

    def test_werkzeugsinn_schliesst_aus_dem_namen(self):
        g = self.lebe()
        f = g.modell.oeffner.nuetzlich(g.modell, {"haken", "holz", "stein"})
        self.assertGreater(f("eisen_haken"), 0)
        self.assertEqual(f("eisen_holz"), 0)

    def test_neustart_ergibt_dasselbe(self):
        pfad = os.path.join(tempfile.mkdtemp(), "l.db")
        w = Werkwelt(1003, braucht=True, unscharf=True)
        g = Gehirn(w.hallo(), saat=3, schalter=Schalter(**AUS), tagebuch=pfad)
        g.wahrnehmen(w.wahrnehmung())
        for _ in range(250):
            h, v, a = g.entscheide()
            e, er = w.handle(v, next(iter(a.values()), None))
            g.erlebe(h, e, w.wahrnehmung(), er)
        g2 = Gehirn(w.hallo(), saat=3, schalter=Schalter(**AUS), tagebuch=pfad)
        self.assertEqual(g.entscheide(), g2.entscheide())
        self.assertEqual({h: x.voraus for h, x in g.modell.wissen.items()}, {h: x.voraus for h, x in g2.modell.wissen.items()})

    def test_beobachtetes_kommt_ins_grundwissen(self):
        """Auch aus Tagebüchern und über die Datei. Ein neuer Kortex weiß, wofür er Werkzeug braucht."""
        pfade, kortexe = [], []
        for i in range(2):
            pfade.append(os.path.join(tempfile.mkdtemp(), "l.db"))
            w = Werkwelt(1001 + i, braucht=True, unscharf=True)
            g = Gehirn(w.hallo(), saat=i, schalter=Schalter(**AUS), tagebuch=pfade[-1], mitschreiben=True)
            g.wahrnehmen(w.wahrnehmung())
            for _ in range(350):
                h, v, a = g.entscheide()
                e, er = w.handle(v, next(iter(a.values()), None))
                g.erlebe(h, e, w.wahrnehmung(), er)
            g.tagebuch.zu()
            kortexe.append(g)
        wissen = Grundwissen.aus(kortexe, netze=False)
        datei = Grundwissen.aus_bytes(aus_tagebuechern(pfade).als_bytes(), netze=False)
        self.assertEqual((wissen.gesehen, wissen.bedarf), (datei.gesehen, datei.bedarf))
        self.assertTrue(wissen.gesehen and wissen.bedarf)
        self.assertFalse(any(h.startswith("essen:") for h in wissen.gesehen))
        self.assertTrue(Gehirn(Werkwelt(1009).hallo(), schalter=Schalter(**AUS), grundwissen=datei).modell.bedarf)
        self.assertFalse(Gehirn(Werkwelt(1009).hallo(), schalter=Schalter(**AUS, braucht=False), grundwissen=datei).modell.bedarf)

    def test_neuer_weiss_wofuer_er_werkzeug_braucht(self):
        wissen = Grundwissen.aus([self.lebe(mitschreiben=True)], netze=False)
        for an in (True, False):
            g = Gehirn(HALLO, schalter=Schalter(**AUS, oeffner=an), grundwissen=wissen)
            self.assertEqual("hat:haken" in g.modell.erwarte("nimm:fels")[0], an)


if __name__ == "__main__":
    unittest.main()
