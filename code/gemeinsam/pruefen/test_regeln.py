"""python pruefen/test_regeln.py"""
import unittest

from test_sprechen import Sprechtest as _S
from sprechen.regeln import stuecke


class Regeltest(unittest.TestCase):
    setUp, neu, sag = _S.setUp, _S.neu, _S.sag

    def du(self, t):
        return " ".join(self.g.regeln.sage("du", stuecke(t))[0] or [])

    def test_unbekanntes_verb(self):
        self.assertIn("du flunzt gern im Garten", self.sag("ich flunze gern im garten"))

    def test_lernen_verlernen_neustart(self):
        self.sag("ich blicke, du blickerst")
        self.assertEqual(self.du("ich blicke gern hinaus"), "du blickerst gern hinaus")
        self.sag("ich blicke, du blickst")
        self.assertEqual(self.du("ich blicke gern hinaus"), "du blickst gern hinaus")
        self.g = self.neu()
        self.assertEqual(self.du("ich blicke gern hinaus"), "du blickst gern hinaus")

    def test_zwei_saetze_sind_kein_beispiel(self):
        for t in ("ich mag tee, du auch", "moin, na wie gehts?", "ich bin müde, weil ich arbeite", "ich koche, du isst"):
            self.sag(t)
        self.assertEqual({a: p for a, p in self.g.regeln.eigen.items() if p}, {})

    def test_anderes_verb_ist_keine_beugung(self):
        for t in ("ich mag tee", "sag lieber: du trinkst tee"):
            self.sag(t)
        self.assertNotIn("trinkst", self.du("ich mag kaffee"))

    def test_verb_ist_kein_hobby(self):
        self.sag("ich wart auf den bus")
        self.assertEqual(self.g.fakten("Le"), [])


if __name__ == "__main__":
    unittest.main()
