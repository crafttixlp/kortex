"""Rufe und Folgen im Ganzen: Spielchat, Gehirn und Tagebuch zusammen. python pruefen/test_folgen.py"""
import os
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
os.environ.update(BITTEN="ja", ANSAGEN="ja", ZURUFE="ja", HILFE="ja")
from kistenwelt import Kistenwelt               # noqa: E402
from chat.deuten import NETTFRAGE, nett_gemeint
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.steuerung import bewerte            # noqa: E402
from spielchat import Spielchat                 # noqa: E402
from spielchat.auftrag import verstehe          # noqa: E402
from spielchat.bitte import KOMM                # noqa: E402

LE = "crafttixLP"


class Szene:
    def __init__(self, saat=3):
        self.w = Kistenwelt(saat, instinkt=True, unscharf=True, hunger=1, karg=False)
        self.s = Schalter(gedankenstrom="", muster=False, begriffe="", rufe=True, folgen=True, benennen=True)
        self.g = Gehirn(self.w.hallo(), (), saat, self.s)
        self.o, self.buch, self.wo = [], [], [9, 0, 0]
        self.chat = Spielchat(self.g, "Kortex4", lambda **m: self.o.append(m))
        self.chat.hoere({"typ": "online", "namen": [LE, "Kortex3"]})
        self.g.wahrnehmen(self.sicht())

    def sicht(self):
        w = self.w.wahrnehmung()
        x, y, z = w["ich"]["pos"]
        w["wesen"] = [{"id": 1, "art": "player", "wer": LE, "pos": [x + self.wo[0], y, z], "leben": 1}] if self.wo else []
        w["ich"]["leben"] = w["ich"]["hunger"] = self.zustand
        return w
    zustand = 1.0

    def tu(self, *daten, wer=LE):
        h, verb, a = self.g.entscheide()
        er = []
        for d in daten:
            m = {"typ": "ereignis", "art": "von_person", "t": self.w.t + 5, "daten": {"wer": wer, "gemeint": "ich", "nah": True, **d}}
            self.chat.hoere(m)
            er.append(bewerte(m))
            self.g.hoere(m["daten"], m["t"], h)
        self.w.t += 1300
        nach = self.sicht()
        e = {"ok": True, "grund": ""}
        self.buch.append((h, e, nach, er))
        self.g.erlebe(h, e, nach, er)
        return h, verb, a

    def sagt(self, text, **k):
        self.o.clear()
        self.tu({"was": "text", "text": text}, **k)
        return self.o[-1]["text"] if self.o else None


GUT, HIEB = {"was": "text", "text": "gut gemacht"}, {"was": "schaden", "menge": .1}


class Test(unittest.TestCase):
    def test_komm(self):
        for t in ("komm", "komm her", "komm zu mir", "komm bitte zu mir", "kannst du zu mir kommen?", "komm mal her!", "komm jetzt zu mir", "kannst du herkommen", "hierher"):
            self.assertTrue(KOMM.search(t), t)
        for t in ("woher kommst du", "komm nicht her", "ich komme zu dir", "komm schon", "kommst du aus wien", "wann kommst du zu mir", "er soll kommen", "komm wir gehen"):
            self.assertFalse(KOMM.search(t), t)

    def test_freund_und_schlaeger(self):
        s = Szene()
        for _ in range(8):
            s.tu(GUT)
        self.assertEqual(s.sagt("kortex4 komm zu mir"), "Ich komme zu dir.")
        h, verb, a = s.g.entscheide()
        self.assertEqual((h, verb), ("gehe_zu:player", "gehe_zu"))
        self.assertEqual(a["ort"], s.g.w["wesen"][0]["pos"])
        self.assertIn("Gut, ich greife dich nicht an", s.sagt("kortex4 greif mich nicht an"))
        self.assertIn(LE, s.g.bitten.schont)
        for _ in range(12):
            s.tu(HIEB, HIEB)
        self.assertNotIn(LE, s.g.bitten.schont)         # das Versprechen gilt nicht mehr
        nein = [s.sagt("kortex4 greif mich nicht an") for _ in range(4)]
        self.assertGreaterEqual(sum("nicht versprechen. Du hast mir wehgetan" in x for x in nein), 3, nein)

    def test_auftrag(self):
        s = Szene()
        s.w.inv.update(dirt=64)
        for _ in range(8):
            s.tu(GUT)
        s.g.faehig["hinaus"] = None
        d = lambda t: s.chat._plauderer().selbst.ding(t, False)     # noqa: E731
        for t, h in {"bau dich nach oben mit der erde": "hinaus", "oder bau dir eine treppe damit": "hinaus", "komm raus": "hinaus", "gib mir erde": "geben:dirt",
                     "bau die kiste ab": "abbauen:chest", "hol holz": "abbauen:log", "craft eine spitzhacke": "herstellen:wooden_pickaxe", "geh schlafen": "schlafen"}.items():
            self.assertEqual((verstehe(t, s.g, d) or [None])[0], h, t)
        for t in ("hast du eine treppe", "wie baust du eine treppe", "ich baue mir eine treppe", "bau mein haus nicht ab", "hallo", "mach weiter so", "geh weg",
                  "gib nicht auf", "greif kortex3 an", "komm schon", "das ist erde", "was machst du"):
            self.assertIsNone(verstehe(t, s.g, d), t)
        self.assertIn("Gut, ich will mich nach oben arbeiten", s.sagt("kortex4 bau dich nach oben mit der erde"))
        self.assertEqual(s.g.entscheide()[0], "hinaus")
        for _ in range(3):                              # "gelungen", aber keine Stufe höher
            s.tu()
        s.o.clear()
        s.chat.nach("hinaus", True, [])
        self.assertIn("nicht geklappt", s.o[0]["text"])
        self.assertIsNone(s.g.auftrag)
        self.assertIn("Gut, ich will dir", s.sagt("kortex4 gib mir erde"))
        self.assertEqual(s.g.entscheide()[2], {"person": LE, "gegenstand": "dirt", "anzahl": 16})

    def test_neues_wort(self):
        s = Szene()
        for _ in range(8):
            s.tu(GUT)
        s.g.faehig["schaukeln"] = None                  # kann er erst jetzt, niemand gab ihm ein Wort dafür
        self.assertIsNone(s.g.heisst("flonk mal"))
        echt = s.g._entscheide
        for i in range(36):
            if i % 6 == 0:
                s.g._entscheide = lambda: ("schaukeln", "schaukeln", {})
                s.tu({"was": "text", "text": ("du flonkst", "flonk jetzt", "schau du flonkst")[i // 6 % 3]})
                s.g._entscheide = echt
            else:
                s.tu({"was": "text", "text": ("schau mal", "du bist jetzt da", "so ist das")[i % 3]})
        self.assertEqual(s.g.heisst("flonk bitte"), ("schaukeln", True))
        self.assertIsNone(s.g.heisst("schau mal du"))
        self.assertIn("Gut, ich will", s.sagt("kortex4 flonk jetzt"))
        self.assertEqual(s.g.entscheide()[0], "schaukeln")

    def test_nett_gemeint(self):
        for t, w in (("es war nicht nett gemeint", -.5), ("nein", -.5), ("ja war nett gemeint", .4), ("war nur spaß", .4), ("nicht böse gemeint", .4), ("weiß nicht", None),
                     ("nett gemeint war es nicht", -.5), ("komm her", None), ("nein komm her", None), ("war das nett?", None)):
            self.assertEqual(nett_gemeint(t), w, t)
        for antwort, w in (("es war nicht nett gemeint", -.5), ("ja", .4)):
            s = Szene()
            s.sagt("hallo")
            s.tu({"was": "text", "text": "nein"})
            self.assertEqual(s.buch[-1][3][0]["daten"]["wert"], 0)         # ohne die Frage heißt "nein" hier nichts
            s.chat._plauderer().sagte[LE] = "Ich bin nicht sicher, wie du das meinst. " + NETTFRAGE
            s.chat.hoere({"typ": "gesagt", "art": "antwort", "an": LE})
            s.o.clear()
            s.tu({"was": "text", "text": antwort, "gemeint": "offen"})
            d = s.buch[-1][3][0]["daten"]
            self.assertEqual((d["wert"], d["mir"]), (w, True))
            self.assertIn("nicht nett gemeint" if w < 0 else "freut", s.o[-1]["text"])
            s.tu({"was": "text", "text": antwort})                      # nur einmal
            self.assertEqual(s.buch[-1][3][0]["daten"]["wert"], 0)

    def test_geschenk(self):
        s = Szene()
        self.assertIn("noch nichts angekommen", s.sagt("ein geschenk für dich"))
        s.tu({"was": "gabe", "name": "dirt", "anzahl": 64})
        self.assertGreaterEqual(s.buch[-1][3][0]["daten"].get("wert", 0) or s.g.GESTE, .15)
        self.assertIn("Erde", s.sagt("das war ein geschenk die erde"))
        self.assertIn("Danke für das Geschenk", s.sagt("hier ist erde"))

    def test_not_und_fort(self):
        s = Szene()
        for _ in range(8):
            s.tu(GUT)
        s.wo = None
        s.tu()
        self.assertIn("sehe dich gerade nicht", s.sagt("kortex4 komm zu mir"))
        s.wo, s.zustand = [9, 0, 0], .15
        s.tu()
        self.assertIn("Jetzt nicht", s.sagt("kortex4 komm zu mir"))

    def test_stopp_ist_kein_befehl(self):
        s = Szene()
        self.assertIn("weiß ich noch nicht", s.sagt("kortex4 stopp"))
        self.assertFalse(s.g.bitten.schont or s.g.bitten.tabu or s.g.rufe.ruht)
        for _ in range(8):
            s.tu({"was": "text", "text": "stopp"}, *([GUT] if False else []))
        self.assertFalse(s.g.rufe.ruht)                 # ohne Folgen bedeutet es nichts
        for _ in range(12):
            h = s.g.entscheide()[0]
            d = {"wer": LE, "was": "text", "text": "stopp", "gemeint": "ich", "nah": True}
            tat = s.g.hoere({**d, "mir": True, "wert": 0.0}, s.w.t, h)
            s.g.hoere({"wer": LE, **(HIEB if tat == "weiter" else {**GUT, "wert": .3, "mir": True})}, s.w.t + 1, h)
            s.g.rufe.schon = 0
            s.w.t += 1300
        self.assertTrue(s.g.kennt_ruf("Stoppp!", LE))
        self.assertFalse(s.g.kennt_ruf("hallo", LE))

    def test_neustart(self):
        s = Szene()
        for _ in range(4):
            s.tu(GUT)
        for t in ("stopp", "komm zu mir", "greif mich nicht an", "stopp", "schau"):
            s.tu({"was": "text", "text": t}, HIEB)
        s2 = Szene()
        import copy
        for h, e, nach, er in copy.deepcopy(s.buch):
            s2.g._verarbeite({"vor": s2.g.w, "handlung": h, "ergebnis": e, "nach": nach, "ereignisse": er, "bisher": ""})
        for a, b in ((s.g.rufe.faelle, s2.g.rufe.faelle), (s.g.folgen.wahl.ebenen, s2.g.folgen.wahl.ebenen), (s.g.bitten.schont, s2.g.bitten.schont), (s.g.benennen.paar, s2.g.benennen.paar)):
            self.assertEqual(a, b)
        self.assertTrue(s.g.rufe.faelle and s.g.folgen.wahl.ebenen)


if __name__ == "__main__":
    unittest.main()
