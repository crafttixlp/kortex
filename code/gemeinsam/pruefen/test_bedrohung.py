"""python pruefen/test_bedrohung.py"""
import random
import sys
import tempfile
import unittest
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from jagdwelt import KOERPER, Jagdwelt                    # noqa: E402
from kortex import Gehirn, Schalter                       # noqa: E402
from kortex.bedrohung import WEITER, Bedrohung            # noqa: E402
from kortex.steuerung import fuehre_aus                   # noqa: E402


def hallo(hilft=True):
    h = {"hilft": ["bedrohung"]} if hilft else {}
    return {"welt": "probe", "sichtweite": 16, "faehigkeiten": [
        {"name": "lauf", "argumente": [], **h}, {"name": "hau", "argumente": [{"name": "wen", "art": "wesen"}], **h},
        {"name": "tanze", "argumente": []}]}


def sicht(t, wesen=(), leben=1.0, bewaffnet=False):
    return {"typ": "wahrnehmung", "t": t, "ich": {"pos": [0, 0, 0], "leben": leben, "hunger": 1.0, "dimension": "d", "bewaffnet": bewaffnet},
            "inventar": {}, "bloecke": [], "tageszeit": 0.1,
            "wesen": [{"id": a, "art": a, "pos": [d, 0, 0], **({"feind": True} if f else {})} for a, d, f in wesen]}


class Leitung:
    """Spielt die Meldungen des Körpers ab und merkt sich, was gesendet wurde."""
    def __init__(self, *meldungen):
        self.meldungen, self.gesendet = list(meldungen), []

    def lies(self):
        return self.meldungen.pop(0)

    def sende(self, **m):
        self.gesendet.append(m)


class Test(unittest.TestCase):
    def test_wer_zaehlt(self):
        b = Bedrohung()
        self.assertEqual(b.angreifer(sicht(0, [("wolf", 3, True), ("spieler", 1, False)])), "wolf")
        self.assertIsNone(b.angreifer(sicht(0, [("wolf", 9, True), ("spieler", 1, False)])))
        b.lerne(sicht(0, [("spieler", 1, False)]), "tanze", ["lauf"], 0.2, False, 100)
        self.assertEqual(b.angreifer(sicht(100, [("spieler", 1, False)])), "spieler")
        b.lerne(sicht(100), "tanze", ["lauf"], 0, False, 200)
        self.assertIsNone(b.angreifer(sicht(200, [("spieler", 1, False)])))

    def test_schuss_aus_der_ferne(self):
        b, w = Bedrohung(), sicht(0, [("schuetze", 12, True)])
        self.assertIsNone(b.angreifer(w))
        b.lerne(w, "tanze", ["lauf"], 0.2, False, 100)
        self.assertEqual(b.angreifer(w), "schuetze")
        self.assertIsNone(b.angreifer(sicht(100, [("schuetze", 20, True), ("spieler", 12, False)])))
        nur_nah = Bedrohung(fern=False)
        nur_nah.lerne(w, "tanze", ["lauf"], 0.2, False, 100)
        self.assertIsNone(nur_nah.angreifer(w))

    def test_lernt_je_gegner_und_lage(self):
        b, z, t = Bedrohung(), random.Random(1), 0
        for _ in range(40):
            for art, waffe, gut in (("lahm", False, "lauf"), ("flink", False, WEITER), ("flink", True, "hau")):
                for r in ("lauf", "hau", WEITER):
                    w = sicht(t, [(art, 2, True)], bewaffnet=waffe)
                    t += 200
                    b.lerne(w, r, ["lauf", "hau"], 0.0 if r == gut else 0.4, False, t)
        for art, waffe, gut in (("lahm", False, "lauf"), ("flink", False, WEITER), ("flink", True, "hau")):
            w = sicht(t, [(art, 2, True)], bewaffnet=waffe)
            self.assertGreater([b.waehle(["lauf", "hau"], art, w, z) for _ in range(20)].count(gut), 15, (art, waffe))

    def test_nur_wenn_der_koerper_sagt_womit(self):
        self.assertIsNone(Gehirn(hallo(False), saat=1).bedrohung)
        self.assertIsNone(Gehirn(hallo(), saat=1, schalter=Schalter(bedrohung=False)).bedrohung)
        g = Gehirn(hallo(), saat=1)
        g.wahrnehmen(sicht(0))
        g.entscheide()
        self.assertNotEqual(g.bisher, "bedrohung")

    def test_neustart_aus_dem_tagebuch(self):
        with tempfile.TemporaryDirectory() as d:
            pfad = str(Path(d) / "leben.db")
            g = Gehirn(hallo(), saat=1, tagebuch=pfad)
            g.wahrnehmen(sicht(0, [("wolf", 2, True)]))
            for i in range(1, 30):
                h, verb, _ = g.entscheide()
                g.erlebe(h, {"ok": True, "grund": "", "t": 100 * i}, sicht(100 * i, [("wolf", 2, True)]),
                         [{"art": "schaden", "daten": {"menge": 0.1}}] if verb != "lauf" else [])
            self.assertTrue(g.bedrohung.kosten)
            neu = Gehirn(hallo(), saat=1, tagebuch=pfad)
            self.assertEqual(neu.bedrohung.kosten, g.bedrohung.kosten)

    def test_angriff_unterbricht(self):
        schlag = {"typ": "ereignis", "art": "schaden", "daten": {"menge": 0.2}, "t": 50}
        ende = {"typ": "ergebnis", "id": "1", "ok": False, "grund": "abgebrochen", "t": 60}
        for wer, erwartet in (([("wolf", 2, True)], True), ([], False)):
            g = Gehirn(hallo(), saat=1)
            g.wahrnehmen(sicht(0, wer))
            l, ereignisse = Leitung(schlag, ende, sicht(60, wer, 0.8)), []
            erg, m, vorfall = fuehre_aus(l, g, "1", "tanze", {}, ereignisse, False)
            self.assertEqual(any(x["typ"] == "abbruch" for x in l.gesendet), erwartet)
            self.assertEqual(bool(vorfall and vorfall["reaktion"]), erwartet)
            if erwartet:                        # die Handlung gilt nicht als gescheitert, der Schaden zählt trotzdem
                g.erlebe("tanze", erg, m, ereignisse, vorfall)
                self.assertEqual(g.modell.erwarte("tanze"), Gehirn(hallo(), saat=1).modell.erwarte("tanze"))
                self.assertTrue(g.bedrohung.verletzt)
        g = Gehirn(hallo(), saat=1)
        g.wahrnehmen(sicht(0, [("wolf", 2, True)]))
        l = Leitung(schlag, ende, sicht(60, (), 0.8))
        fuehre_aus(l, g, "1", "lauf", {}, [], False)
        self.assertFalse(any(x["typ"] == "abbruch" for x in l.gesendet))

    def test_gestoppt_ist_nicht_gescheitert(self):
        g = Gehirn(hallo(), saat=1)
        g.wahrnehmen(sicht(0, ()))
        l = Leitung({"typ": "ergebnis", "id": "1", "ok": False, "grund": "gestoppt", "t": 260}, sicht(260, ()))
        erg, m, vorfall = fuehre_aus(l, g, "1", "tanze", {}, [], False)
        self.assertEqual(vorfall["reaktion"], ("gestoppt", None))
        g.erlebe("tanze", erg, m, [], vorfall)
        self.assertEqual(g.modell.erwarte("tanze"), Gehirn(hallo(), saat=1).modell.erwarte("tanze"))

    def test_fliehen_gelingt_in_der_jagdwelt(self):
        """Die karge Welt macht fliehen zur Sackgasse; das hatte die Messung zuerst wertlos gemacht."""
        for koerper, (steckt, _) in KOERPER.items():
            ok = n = 0
            for saat in range(1000, 1010):
                w = Jagdwelt(saat, koerper=koerper)
                for _ in range(60):
                    if w.da:
                        ok, n = ok + w.handle("fliehen")[0]["ok"], n + 1
                    else:
                        w.handle("erkunden")
            self.assertGreater(n, 20)
            self.assertAlmostEqual(ok / n, 1 - steckt, delta=0.2)


if __name__ == "__main__":
    unittest.main()
