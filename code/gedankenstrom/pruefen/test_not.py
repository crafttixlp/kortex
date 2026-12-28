"""python pruefen/test_not.py"""
import sys
import unittest
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from kortex import Gehirn                       # noqa: E402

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


if __name__ == "__main__":
    unittest.main()
