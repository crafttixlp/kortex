"""Elternteil im Ganzen: Satz, Ereignis, Lernen. python pruefen/test_eltern.py"""
import os
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
os.environ["ELTERN"] = "ja"
from kistenwelt import Kistenwelt               # noqa: E402
from kortex import Gehirn, Schalter             # noqa: E402
from spielchat import Spielchat                 # noqa: E402


class Test(unittest.TestCase):
    def setUp(self):
        w = Kistenwelt(3, instinkt=True, unscharf=True, hunger=1, karg=False)
        self.g = Gehirn(w.hallo(), (), 3, Schalter(gedankenstrom="", muster=False, begriffe="", folgen=True, benennen=True))
        self.c = Spielchat(self.g, "Kortex4", lambda **m: None)

    def saetze(self, h, ok=True):
        return [x["daten"]["text"] for _ in range(60) for x in self.c.eltern(h, ok)]

    def test_saetze(self):
        s = self.saetze("abbauen:oak_log")
        self.assertTrue(s and all(x.startswith(("Du", "Jetzt", "Schau")) for x in s), s)
        self.assertTrue(self.saetze("angreifen:sheep"))
        self.assertTrue(self.saetze("erkunden"))
        self.assertEqual([], self.saetze("abbauen:oak_log", False))
        self.assertEqual([], self.saetze("abbauen:gibt_es_nicht"))
        self.assertTrue(self.c.an)
        print(s[0], self.saetze("angreifen:sheep")[0])

    def test_sehen(self):
        w = Kistenwelt(3, instinkt=True, unscharf=True, hunger=1, karg=False).wahrnehmung()
        er = self.c.eltern("warten", True, w)
        self.g.benennen.erlebe("warten", "", er, 0)
        self.assertEqual(1, self.g.benennen.sicht.mal)

    def test_antwort(self):
        welt = Kistenwelt(3, instinkt=True, unscharf=True, hunger=1, karg=False)
        g, o = self.g, []
        g.wahrnehmen(welt.wahrnehmung())
        g.benennen.erlebe("warten", "", [{"art": "eltern_sicht", "daten": {"text": "Da ist ein Schaf.", "da": ["sheep"]}}] * 3 +
                          [{"art": "eltern_sicht", "daten": {"text": "Da ist eine Kuh.", "da": ["cow"]}}] * 3, 0)
        c = Spielchat(g, "Kortex4", lambda **m: o.append(m))
        c.hoere({"typ": "ereignis", "art": "von_person", "daten": {"was": "text", "wer": "crafttixLP", "text": "Kortex4, siehst du ein Schaf?", "gemeint": "ich", "mir": True}})
        print(o)
        self.assertTrue(o[0]["text"].startswith("Nein"), o)
        g.w = {**g.w, "wesen": [{"art": "sheep", "pos": g.w["ich"]["pos"]}]}
        for frage in ["siehst du ein Schaf?"] * 4 + ["siehst du einen Plimo?"]:
            c.hoere({"typ": "ereignis", "art": "von_person", "daten": {"was": "text", "wer": "crafttixLP", "text": "Kortex4, " + frage, "gemeint": "ich", "mir": True}})
        texte = [x["text"] for x in o[1:]]
        print(texte)
        self.assertTrue(all("Schaf" in t and "direkt neben mir" in t for t in texte[:4]), texte)
        self.assertNotIn("Schaf", texte[4])

    def test_aus(self):
        os.environ["ELTERN"] = "nein"
        try:
            self.assertEqual([], self.saetze("erkunden"))
        finally:
            os.environ["ELTERN"] = "ja"


unittest.main()
