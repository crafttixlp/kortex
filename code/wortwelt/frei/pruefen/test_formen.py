"""python pruefen/test_formen.py"""
import unittest

from test_sprechen import Sprechtest as _S


class Formentest(unittest.TestCase):
    setUp, neu, sag = _S.setUp, _S.neu, _S.sag

    def test_erklaeren_und_anwenden(self):
        self.sag("bei leber dreht sich mir der magen um", "ich meine, ich mag keine leber", "bei austern dreht sich mir der magen um")
        self.assertIn(("mag_nicht", "auster"), [(f[0], self.g.w.grund(f[1])) for f in self.g.fakten("Le")])

    def test_neustart(self):
        self.sag("bei leber dreht sich mir der magen um", "ich meine, ich mag keine leber")
        self.assertEqual(self.neu().formen.v, self.g.formen.v)

    def test_verlernen(self):
        self.sag("bei leber dreht sich mir der magen um", "ich meine, ich mag leber")
        for _ in range(2):
            self.sag("bei austern dreht sich mir der magen um", "nein, das stimmt nicht")
        self.assertIsNone(self.g.formen.verstehe("bei austern dreht sich mir der magen um", "Le"))
        self.assertNotIn("auster", [self.g.w.grund(f[1]) for f in self.g.fakten("Le")])

    def test_etwas_bestimmtes_ist_nicht_gemeint(self):
        self.sag("meine zwillinge halten mich auf trab", "ich meine, ich hab zwillinge")
        self.assertIsNone(self.g.formen.verstehe("die termine halten mich auf trab", "Le"))

    def test_naechster_satz_ist_keine_erklaerung(self):
        self.sag("meine gitarre ist kaputt", "ich spiel gern gitarre")
        self.assertEqual(self.g.formen.v, {})


if __name__ == "__main__":
    unittest.main()
