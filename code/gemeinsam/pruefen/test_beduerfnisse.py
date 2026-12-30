"""Neue Bedürfnisse: feststecken (enge) und Müdigkeit (muede). python pruefen/test_beduerfnisse.py"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kargwelt import Kargwelt                   # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.enge import FRUEHESTENS, VOLL, Enge  # noqa: E402
from kortex.sicherheit import Sicherheit         # noqa: E402
from muedewelt import muede                     # noqa: E402

HALLO = {"welt": "loch", "faehigkeiten": [{"name": n, "argumente": []} for n in ("hinauf", "hinab", "zappeln")]}


def lage(y, t=0, **inventar):
    return {"t": t, "ich": {"pos": [0, y, 0], "leben": 1, "hunger": 1, "dimension": "overworld"}, "inventar": inventar, "bloecke": [], "wesen": []}


class Gefuehl(unittest.TestCase):
    def test_waechst_nur_ohne_fortschritt(self):
        e = Enge()
        for _ in range(FRUEHESTENS):
            e.lerne(lage(0), "zappeln", lage(0), False)
        self.assertEqual(e.drang(), 0)
        for _ in range(VOLL):
            e.lerne(lage(0), "zappeln", lage(0), False)
        self.assertEqual(e.drang(), 1)
        e.lerne(lage(0), "zappeln", lage(0, stein=1), False)
        self.assertEqual(e.drang(), 0)          # etwas Neues ist Fortschritt
        for _ in range(VOLL):
            e.lerne(lage(0, stein=1), "zappeln", lage(0, stein=2), False)
        self.assertEqual(e.drang(), 1)          # immer mehr vom Gleichen nicht
        e.lerne(lage(0), "hinauf", lage(20), False)
        self.assertEqual(e.drang(), 0)

    def test_hin_und_her_hilft_nicht(self):
        e = Enge()
        for i in range(12):
            e.lerne(lage(0), "hinauf", lage(2), False)
            e.lerne(lage(i % 2 * 3), "pendeln", lage((i + 1) % 2 * 3), False)
        self.assertGreater(e.hilft("hinauf"), 2 * e.hilft("pendeln"))
        self.assertEqual(e.hilft("nie versucht"), 1)

    def test_pendeln_ueber_weite_ist_kein_fortkommen(self):
        e = Enge()
        for i in range(2 * VOLL):
            e.lerne(lage(i % 2 * 20), "pendeln", lage((i + 1) % 2 * 20), False)
        self.assertEqual(e.drang(), 1)
        for _ in range(400):                    # auch langes Ausharren macht den alten Fleck nicht neu
            e.lerne(lage(0), "zappeln", lage(0), False)
            self.assertEqual(e.drang(), 1)

    def test_tod_ist_ein_neubeginn(self):
        e = Enge()
        for _ in range(VOLL):
            e.lerne(lage(0), "zappeln", lage(0), False)
        e.lerne(lage(0), "hinauf", lage(9), True)
        self.assertEqual(e.drang(), 0)
        self.assertNotIn("hinauf", e.wege)


def loch(an, schritte=400):
    """Ein Schacht, 60 tief: hinauf führt 2 Blöcke höher, gilt aber als misslungen. -> Handlungen, bis er 40 höher ist"""
    g, y = Gehirn(HALLO, saat=1, schalter=Schalter(gedankenstrom="", enge=an)), 0
    g.wahrnehmen(lage(y))
    for i in range(schritte):
        h, _, _ = g.entscheide()
        y = max(0, y + {"hinauf": 2, "hinab": -2, "zappeln": 0}[h])
        g.erlebe(h, {"ok": h != "hinauf"}, lage(y, i + 1))
        if y >= 40:
            return i
    return schritte


class ImLoch(unittest.TestCase):
    def test_findet_selbst_hinaus(self):
        self.assertLess(loch(True), 300)
        self.assertEqual(loch(False), 400)      # Gegenprobe: ohne das Gefühl bleibt er drin


class Muede(unittest.TestCase):
    def leben(self, an, tagebuch=None, tage=5, saat=1000):
        welt = muede(Kargwelt)(saat, instinkt=True)
        g = Gehirn(welt.hallo(), saat=saat, schalter=Schalter(gedankenstrom="", muede=an, enge=an), tagebuch=tagebuch)
        g.wahrnehmen(welt.wahrnehmung())
        gruende = set()
        while welt.t < 24000 * tage:
            h, v, a = g.entscheide()
            gruende.add((g.bisher, h))
            e, er = welt.handle(v, next(iter(a.values()), None))
            g.erlebe(h, e, welt.wahrnehmung(), er)
        return g, gruende

    def test_lernt_dass_schlafen_hilft(self):
        g, gruende = self.leben(True)
        self.assertIn("wach", g.modell.wissen["schlafen"].folgen)
        self.assertIn("nacht", g.modell.wissen["schlafen"].voraus)
        self.assertIn(("wach", "schlafen"), gruende)

    def test_aus_heisst_wie_bisher(self):
        g, gruende = self.leben(False, tage=2)
        self.assertNotIn("wach", g.lage)
        self.assertFalse({b for b, _ in gruende} & {"wach", "enge"})

    def test_neustart_setzt_dasselbe_leben_fort(self):
        with tempfile.TemporaryDirectory() as o:
            pfad = str(Path(o) / "leben.db")
            g, _ = self.leben(True, pfad, tage=2)
            g.tagebuch.zu()
            welt = muede(Kargwelt)(1000, instinkt=True)
            g2 = Gehirn(welt.hallo(), saat=1000, schalter=Schalter(gedankenstrom="", muede=True, enge=True), tagebuch=pfad)
            g2.wahrnehmen(g.w)
            self.assertEqual(g.entscheide(), g2.entscheide())
            self.assertEqual(g.enge.seit, g2.enge.seit)


def rote_beeren(schalter, saat, schritte=300):
    """Mini-Welt aus dem Gutachten vom 28.12.2026: warten, blaue Beeren (harmlos), rote (kosten 0,6 Leben), sonst gibt es nichts. -> Tode"""
    hallo = {"welt": "m", "faehigkeiten": [{"name": "warten", "argumente": []}, {"name": "essen", "argumente": [{"name": "x", "art": "gegenstand"}]}]}
    leben, hunger, tode = 1.0, 1.0, 0

    def w(t):
        return {"t": t, "ich": {"pos": [0, 64, 0], "leben": round(leben, 3), "hunger": round(hunger, 3), "dimension": "o"},
                "inventar": {"rot": 50, "blau": 50}, "bloecke": [], "wesen": [], "tageszeit": 0.1}
    g = Gehirn(hallo, [], saat, schalter)
    g.wahrnehmen(w(0))
    for i in range(schritte):
        h, v, _ = g.entscheide()
        er, ok, hunger = [], True, max(0, hunger - 0.02)
        if v == "essen":
            hunger = min(1, hunger + 0.3)
            if h == "essen:rot":
                leben -= 0.6
                er.append({"art": "schaden", "daten": {"menge": 0.6}})
        if hunger <= 0:
            leben -= 0.1
        elif hunger > 0.5:
            leben = min(1, leben + 0.05)
        if leben <= 0:
            ok, leben, hunger, tode = False, 1.0, 1.0, tode + 1
            er.append({"art": "tod", "daten": {}})
        g.erlebe(h, {"ok": ok}, w(100 * (i + 1)), er)
    return tode


class Gutachten(unittest.TestCase):
    def test_nichts_toedliches_aus_langeweile(self):
        self.assertEqual([rote_beeren(Schalter(langeweile=True), s) for s in range(6)], [0] * 6)
        self.assertGreater(rote_beeren(Schalter(langeweile=False), 0), 20)      # Gegenprobe

    def test_schmerz_kostet(self):
        g = Gehirn(HALLO, schalter=Schalter(schmerz=200.0))
        g.wahrnehmen(lage(0))
        self.assertEqual(g._schmerz("hinauf"), 0)
        g.erlebe("hinauf", {"ok": True}, {**lage(1, 1), "ich": {**lage(1)["ich"], "leben": 0.5}}, [{"art": "schaden", "daten": {"menge": 0.5}}])
        self.assertEqual(g._schmerz("hinauf"), 0)               # bei halbem Leben wäre es tödlich, das zählt als Gefahr
        g.wahrnehmen(lage(1, 1))
        self.assertAlmostEqual(g._schmerz("hinauf"), 100)
        g.s.schmerz = 0
        self.assertEqual(g._schmerz("hinauf"), 0)


class Sicher(unittest.TestCase):
    def test_lernt_woran_es_gefahr_merkt(self):
        s, tag = Sicherheit(), {"leben": 1, "hunger": 1}
        nacht = {**tag, "nacht": 1}
        for _ in range(60):
            s.lerne(tag, 64, "warten", 600, 0.0)
            s.lerne(nacht, 64, "warten", 600, 0.15)
        self.assertGreater(s.gefuehl(tag, 64), 0.95)
        self.assertLess(s.gefuehl(nacht, 64), 0.8)
        self.assertEqual(max((z for z in s.gewicht if z[:4] != "tun:" and z != "immer"), key=s.gewicht.get), "nacht")
        self.assertLess(s.gefuehl({**nacht, "leben": 0.3}, 64), s.gefuehl(nacht, 64))

    def test_harmloses_daneben_bleibt_harmlos(self):
        s, a = Sicherheit(), {"leben": 1, "hunger": 1, "nahe:weizen": 1}
        for i in range(200):                    # der Räuber kommt oft, wo Weizen steht; er allein tut weh
            da = i % 2 == 0
            s.lerne({**a, "nahe:raeuber": 1} if da else a if i % 4 == 1 else {"leben": 1, "hunger": 1}, 64, "warten", 600, 0.2 * da)
        self.assertGreater(s.gewicht["nahe:raeuber"], 5 * max(0, s.gewicht["nahe:weizen"]))

    def test_etwas_kann_schuetzen(self):
        s, nacht = Sicherheit(), {"leben": 1, "hunger": 1, "nacht": 1}
        for _ in range(100):
            s.lerne(nacht, 64, "warten", 600, 0.15)
            s.lerne({"leben": 1, "hunger": 1}, 64, "warten", 600, 0)
            s.lerne({**nacht, "nahe:wand": 1}, 64, "warten", 600, 0)
        self.assertGreater(s.gefuehl({**nacht, "nahe:wand": 1}, 64), 0.95)
        self.assertLess(s.gefuehl(nacht, 64), 0.8)

    def test_bleibt_im_schutz(self):
        s = Sicherheit()
        drin, draussen = {"nahe:wand": 1, "sicher": 1.0, "leben": 1}, {"nahe:raeuber": 1, "sicher": 0.4, "leben": 1}
        for _ in range(3):
            s.merke("warten", drin, drin, 100)
            s.merke("gehen", drin, draussen, 100)
        s.merke("bauen", draussen, drin, 100)
        self.assertLess(s.bleiben("gehen", drin, 64), 0.2)
        self.assertGreater(s.bleiben("warten", drin, 64), 2 * s.bleiben("gehen", drin, 64))
        for _ in range(60):
            s.merke("warten", drin, drin, 400)
        self.assertGreater(s.bleiben("gehen", drin, 64), 0.95)      # die Angst klingt ab, dann geht er wieder hinaus

    def test_ruhige_gegend_ist_kein_schutz_vor_verfolgern(self):
        s = Sicherheit()
        gejagt, frei = {"nahe:jaeger": 1, "sicher": 0.4, "leben": 1}, {"sicher": 1.0, "leben": 1}
        self.assertTrue(s.haelt_fern("bauen", {"jaeger"}))          # unversucht: ein Versuch lohnt
        for _ in range(5):
            s.merke("gehen", gejagt, gejagt, 100)
            s.merke("bauen", gejagt, frei, 100)
            s.merke("kaempfen", gejagt, frei, 100, True)            # nach dem Tod ist er auch weg
        self.assertEqual([s.haelt_fern(v, {"jaeger"}) for v in ("gehen", "bauen", "kaempfen")], [False, True, False])

    def test_gewoehnt_sich_an_unabaenderliches(self):
        s = Sicherheit()
        for _ in range(5):
            s.gewoehne(0.5, 0.5, True)
        self.assertLess(s.wach, 0.1)
        for _ in range(30):
            s.gewoehne(0.5, 0.5, False)
        self.assertEqual(s.wach, 1.0)

    def test_neustart_und_aus(self):
        def lebe(sicher, pfad=None):
            welt = muede(Kargwelt)(1001, instinkt=True)
            g = Gehirn(welt.hallo(), saat=1, schalter=Schalter(gedankenstrom="", sicher=sicher), tagebuch=pfad)
            g.wahrnehmen(welt.wahrnehmung())
            while welt.t < 48000:
                h, v, a = g.entscheide()
                e, er = welt.handle(v, next(iter(a.values()), None))
                g.erlebe(h, e, welt.wahrnehmung(), er)
            return g, welt
        with tempfile.TemporaryDirectory() as o:
            g, welt = lebe(2400, str(Path(o) / "leben.db"))
            g.tagebuch.zu()
            neu = Gehirn(welt.hallo(), saat=1, schalter=Schalter(gedankenstrom="", sicher=2400), tagebuch=str(Path(o) / "leben.db"))
            neu.wahrnehmen(g.w)
            self.assertEqual((g.sicherheit.gewicht, g.sicherheit.wach, g.zuflucht, g.entscheide()), (neu.sicherheit.gewicht, neu.sicherheit.wach, neu.zuflucht, neu.entscheide()))
        self.assertNotIn("sicher", lebe(0)[0].lage)


if __name__ == "__main__":
    unittest.main()
