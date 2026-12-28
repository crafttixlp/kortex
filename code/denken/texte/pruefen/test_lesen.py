"""python pruefen/test_lesen.py"""
import unittest

from sprechen.lesen import Gelesen
from test_sprechen import Sprechtest as _S

TEXT = "Ich habe gestern Tennis gespielt. Mir gehört das Nashorn, und dem Nashorn geht es gut. Ein Nashorn ist groß. " * 4


class Lesetest(unittest.TestCase):
    setUp, neu, sag = _S.setUp, _S.neu, _S.sag

    def test_text_wird_kein_wissen(self):
        vorher = len(list(self.g.k.tagebuch.alle()))
        g = Gelesen(self.g.w)
        g.lies(TEXT)
        self.g.w.gelesen(g.werte_aus())
        self.assertEqual(self.g.fakten("Le"), [])
        self.assertEqual(len(list(self.g.k.tagebuch.alle())), vorher)

    def test_artikel(self):
        g = Gelesen(self.g.w)
        g.lies(TEXT)
        self.g.w.gelesen(g.werte_aus())
        self.assertEqual(self.g.w.einen("nashorn"), "ein Nashorn")
        self.assertIsNone(self.g.w.einen("tennis"))


if __name__ == "__main__":
    unittest.main()
