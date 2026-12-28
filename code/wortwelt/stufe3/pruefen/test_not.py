"""python pruefen/test_not.py"""
import sys
import unittest
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from kortex import Gehirn, Schalter                       # noqa: E402

HALLO = {"welt": "probe", "sichtweite": 16, "faehigkeiten": [
    {"name": "nimm", "argumente": [{"name": "x", "art": "block"}]},
    {"name": "iss", "argumente": [{"name": "x", "art": "gegenstand"}], "hilft": ["hunger"]},
    {"name": "baue", "argumente": [{"name": "x", "art": "gegenstand", "werte": ["a", "b", "c"]}]},
    {"name": "tanze", "argumente": []}]}


def sicht(t, bloecke=(), leben=1.0, hunger=1.0, inventar=None, **mehr):
    return {"typ": "wahrnehmung", "t": t, "ich": {"pos": [0, 0, 0], "leben": leben, "hunger": hunger, "dimension": "d"},
            "inventar": inventar or {}, "bloecke": [{"name": b, "pos": [2, 0, 0]} for b in bloecke], "wesen": [], "tageszeit": 0.1, **mehr}


class Test(unittest.TestCase):
    def leben(self, n, wahl, **k):
        g, t = Gehirn(HALLO, saat=1), 0
        g.wahrnehmen(sicht(t, **k))
        for i in range(n):
            h, tot = wahl(i)
            t += 100
            g.erlebe(h, {"ok": False, "grund": "", "t": t}, sicht(t, **k), [{"art": "tod", "daten": {}}] if tot else [])
        return g, t

    def test_tod_mit_wenig_leben_macht_die_handlung_nicht_toedlich(self):
        g, _ = self.leben(1, lambda i: ("nimm:stamm", True), leben=0.08, bloecke=["stamm"])
        self.assertEqual(g.modell.risiko("nimm:stamm", 0.7), 0)
        self.assertEqual(g.modell.wissen["nimm:stamm"].fehler, 0)
        g, _ = self.leben(1, lambda i: ("nimm:stamm", True), leben=1.0, bloecke=["stamm"])
        self.assertEqual(g.modell.risiko("nimm:stamm", 1.0), 1)

    def test_greifbares_wird_versucht_obwohl_aehnliches_nie_ging(self):
        g, t = self.leben(40, lambda i: (f"nimm:erz{i % 20}", False))
        g.wahrnehmen(sicht(t + 1, bloecke=["stamm"]))
        self.assertIn("nimm:stamm", [self.naechstes(g, t + 2 + i, bloecke=["stamm"]) for i in range(5)])

    def naechstes(self, g, t, **k):
        h = g.entscheide()[0]
        g.erlebe(h, {"ok": False, "grund": "", "t": t}, sicht(t, **k))
        return h

    def test_aussichtsloses_ruht(self):
        g, t = Gehirn(HALLO, saat=1), 0
        g.wahrnehmen(sicht(t))
        hs = [self.naechstes(g, i + 1, bloecke=[f"ort{i}"]) for i in range(200)]     # immer neue Orte
        self.assertLess(hs.count("tanze"), 12)

    def test_koerper_sagt_was_nicht_geht(self):
        g = Gehirn(HALLO, saat=1)
        g.wahrnehmen(sicht(0, geht={"baue": ["b"], "tanze": []}))
        hs = {self.naechstes(g, i + 1, geht={"baue": ["b"], "tanze": []}) for i in range(60)}
        self.assertNotIn("tanze", hs)
        self.assertNotIn("baue:a", hs)
        self.assertIn("baue:b", hs)

    def test_hunger_ohne_mittel_probiert_essbares(self):
        g = Gehirn(HALLO, saat=1)
        g.wahrnehmen(sicht(0, hunger=0.2, inventar={"brot": 1}))
        self.assertEqual(g.entscheide()[0], "iss:brot")

    def test_angeschlagen_nicht_aus_neugier_zu_feinden(self):
        hallo = {**HALLO, "faehigkeiten": [{"name": "schlage", "argumente": [{"name": "x", "art": "wesen"}]}, HALLO["faehigkeiten"][3]]}
        for leben, darf in ((1.0, True), (0.5, False)):
            g, taten = Gehirn(hallo, saat=1, schalter=Schalter(scheu=True)), set()
            for i in range(20):
                w = {**sicht(i * 100, leben=leben), "wesen": [{"id": 1, "art": "wolf", "pos": [2, 0, 0], "leben": 1, "feind": True}]}
                if not i:
                    g.wahrnehmen(w)
                h = g.entscheide()[0]
                taten.add(h)
                g.erlebe(h, {"ok": False, "grund": "", "t": i * 100 + 100}, {**w, "t": i * 100 + 100})
            self.assertEqual("schlage:wolf" in taten, darf)

    def test_geht_nicht_endlos_an_einen_leeren_ort(self):
        """Echter Server, 27.12.2026: 831-mal zum selben Ort, das Gesuchte war nie da."""
        hallo = {**HALLO, "faehigkeiten": [{"name": "gehe_zu", "argumente": [{"name": "ort", "art": "ort"}]}, HALLO["faehigkeiten"][3]]}
        g = Gehirn(hallo, saat=1)
        g.wahrnehmen({**sicht(0), "wesen": [{"id": 1, "art": "wolf", "pos": [40, 0, 0], "leben": 1}]})
        g.erlebe("tanze", {"ok": True, "grund": "", "t": 100}, sicht(100))      # außer Sicht, also gemerkt
        self.assertIn(("d", "wolf"), g.orte.orte)
        g.erlebe("gehe_zu:wolf", {"ok": True, "grund": "", "t": 200}, sicht(200))
        self.assertNotIn(("d", "wolf"), g.orte.orte)

    def test_laesst_was_nichts_aendert(self):
        g = Gehirn(HALLO, saat=1)
        g.wahrnehmen(sicht(0))
        for t in range(100, 1000, 100):
            g.erlebe("tanze", {"ok": True, "grund": "", "t": t}, sicht(t))
        self.assertTrue(g._gesperrt("tanze"))
        g.erlebe("tanze", {"ok": True, "grund": "", "t": 1000}, sicht(1000, bloecke=["stamm"]))
        self.assertFalse(g._gesperrt("tanze"))

    def test_was_zufaellig_daneben_steht_ist_nicht_noetig(self):
        """Echter Server, 27.12.2026: "Holz geht nur neben einem Zombie"."""
        for daneben, ohne, noetig in ((2, 2, False), (6, 6, True)):
            g, t = Gehirn(HALLO, saat=1), 0
            for ok, n in ((True, daneben), (False, ohne)):
                for _ in range(n):
                    t += 100
                    vor = sicht(t, bloecke=["stamm", "pilz"] if ok else ["stamm"])
                    g.wahrnehmen(vor)
                    g.erlebe("nimm:stamm", {"ok": ok, "grund": "", "t": t + 50}, {**vor, "t": t + 50, "inventar": {"stamm": t} if ok else {}})
            self.assertEqual("nahe:pilz" in g.modell.wissen["nimm:stamm"].voraus, noetig)

    def test_koerper_nennt_neue_argumente(self):
        g = Gehirn(HALLO, saat=1)
        g.wahrnehmen(sicht(0, geht={"baue": ["a", "neu"]}))
        self.assertIn("baue:neu", list(g._moeglich()))
        g.wahrnehmen(sicht(1, geht={"baue": []}))
        self.assertEqual(list(g._moeglich()).count("baue:neu"), 1)     # merkt es sich
        self.assertEqual(list(g._moeglich()).count("baue:a"), 1)

    def test_koerper_sperrt_auch_schon_gelungenes(self):
        g = Gehirn(HALLO, saat=1)
        g.wahrnehmen(sicht(0))
        for t in range(100, 600, 100):
            g.erlebe("baue:a", {"ok": True, "grund": "", "t": t}, sicht(t, inventar={"a": t // 100}))
        for t in range(600, 2600, 100):
            w = sicht(t, geht={"baue": ["b"]})
            g.wahrnehmen(w)
            h = g.entscheide()[0]
            self.assertNotEqual(h, "baue:a")
            g.erlebe(h, {"ok": False, "grund": "", "t": t + 50}, sicht(t + 50, geht={"baue": ["b"]}))


if __name__ == "__main__":
    unittest.main()
