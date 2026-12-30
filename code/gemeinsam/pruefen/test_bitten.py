"""Bitten: Was jemand im Chat erbittet, gilt für sein Tun. python pruefen/test_bitten.py"""
import os
import sys
import unittest
from pathlib import Path
from unittest import mock

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from kortex.besitz import Besitz                # noqa: E402
from kortex.bitten import Bitten                # noqa: E402
from spielchat import Spielchat                 # noqa: E402
from test_spielchat import welt_und_gehirn      # noqa: E402

LE = "crafttixLP"


def sicht(*wer, kisten=((2, 0, 0),), pos=(0, 0, 0)):
    return {"t": 0, "ich": {"pos": list(pos), "dimension": "o"}, "bloecke": [{"name": "kasten", "pos": list(k)} for k in kisten],
            "wesen": [{"art": "player", "wer": x, "pos": list(pos)} for x in wer]}


def bitte(wer, **b):
    return [{"art": "von_person", "daten": {"wer": wer, "was": "text", "bitte": b}}]


class Leben(unittest.TestCase):
    def setUp(self):
        self.s = Besitz({"nehmen": {"kasten"}})
        self.b = Bitten(self.s)

    def test_nicht_angreifen_bis_es_wieder_erlaubt_ist(self):
        w = sicht("a")
        self.b.erlebe(w, "warten", bitte("a", lass="angreifen", wen="a"), w)
        self.assertTrue(self.b.verwehrt(w, "angreifen:player"))
        self.assertFalse(self.b.verwehrt(sicht("a", "b"), "angreifen:player"))      # b hat nicht gebeten
        self.b.erlebe(w, "warten", bitte("a", darf="angreifen", wen="a"), w)
        self.assertFalse(self.b.verwehrt(w, "angreifen:player"))

    def test_kisten_auch_wenn_er_fort_ist(self):
        w = sicht("a")
        self.s.nutzer[(2, 0, 0)] = {"a": 1}
        self.b.erlebe(w, "warten", bitte("a", lass="nehmen", wen="a"), w)
        allein = sicht(kisten=((2, 0, 0), (5, 0, 0)))
        self.assertTrue(self.b.verwehrt(sicht(), "nehmen"))
        self.assertFalse(self.b.verwehrt(allein, "nehmen"))     # daneben steht eine freie
        self.assertEqual(self.b.nicht_orte(allein), [[2, 0, 0]])

    def test_das_meint_was_er_gerade_tut(self):
        self.assertTrue(self.b.betrifft({"lass": "das"}, "angreifen:player"))
        self.assertFalse(self.b.betrifft({"lass": "das"}, "warten"))

    def test_gestoerter_griff_ist_ein_griff(self):
        w = sicht("a")
        self.s.erlebe(w, "nehmen", False, [{"art": "von_person", "daten": {"wer": "a", "was": "schaden", "menge": 0.3}}], 50)
        self.assertEqual([(o, u) for _, o, u in self.s.griffe], [((2, 0, 0), True)])


class Chat(unittest.TestCase):
    def hoere(self, text, wer=LE, an="ja", **d):
        o, d = [], {"wer": wer, "was": "text", "text": text, "gemeint": "ich", "nah": True, **d}
        with mock.patch.dict(os.environ, {"BITTEN": an, "ANSAGEN": "ja"}):
            c = Spielchat(welt_und_gehirn(3)[1], "Kortex4", lambda **m: o.append(m), sag=self.fail)
            c.hoere({"typ": "online", "namen": [LE, "Kortex3"]})
            c.hoere({"typ": "ereignis", "art": "von_person", "daten": d})
        return d.get("bitte"), o

    def test_saetze(self):
        for t, b in (("kortex4 greif mich nicht an!!", {"lass": "angreifen", "wen": LE}), ("kortex4 hör auf crafttixlp anzugreifen", {"lass": "angreifen", "wen": LE}),
                     ("kortex4 geh weg von meinen kisten", {"lass": "nehmen", "wen": LE}), ("greif kortex3 nicht an", {"lass": "angreifen", "wen": "Kortex3"}),
                     ("greif niemanden an", {"lass": "angreifen", "wen": "*"}), ("du darfst mich wieder angreifen", {"darf": "angreifen", "wen": LE}),
                     ("greif die kuh nicht an", None), ("warum greifst du mich an?", None), ("kannst du mich schlagen?", None), ("ich hab nichts in der kiste", None)):
            self.assertEqual(self.hoere(t)[0], b, t)
        self.assertIsNone(self.hoere("greif mich nicht an", an="")[0])

    def test_auch_untereinander(self):
        self.assertEqual(self.hoere("Kortex4, greif mich bitte nicht an.", "Kortex3")[0], {"lass": "angreifen", "wen": "Kortex3"})
        self.assertIsNone(self.hoere("Kortex2, greif mich bitte nicht an.", "Kortex3", gemeint="offen")[0])


if __name__ == "__main__":
    unittest.main()
