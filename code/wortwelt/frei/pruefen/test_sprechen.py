"""python pruefen/test_sprechen.py"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from chat import stile                              # noqa: E402
from kortex import Umgang                           # noqa: E402
from sprechen.finder import Finder                  # noqa: E402
from sprechen.netz import Netz                      # noqa: E402
from sprechen.plaudern import Plauderer             # noqa: E402
from sprechen.verstehen import Versteher            # noqa: E402

NETZ, FINDER = Netz.lade(), Finder.lade()


class Sprechtest(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory()
        self.addCleanup(self.d.cleanup)
        self.t = 1e6
        self.g = self.neu()

    def neu(self):
        k = Umgang(stile.hallo(), tagebuch=self.d.name + "/a.db")
        self.addCleanup(k.tagebuch.zu)
        return Plauderer(k, uhr=lambda: self.t, versteher=Versteher(netz=NETZ, finder=FINDER))

    def sag(self, *texte, wer="Le"):
        for x in texte:
            self.t += 60
            a = self.g.nachricht(wer, x)
        return a

    def test_gitarre_ist_kein_haustier(self):
        self.sag("Hallo Kortex", "Ich spiele gern Gitarre")
        self.assertEqual([f[:2] for f in self.g.fakten("Le")], [("mag", "gitarre")])
        self.assertNotIn(("Le", "tier"), self.g.k.nachfragen.wissen)

    def test_lernt_ein_wort_und_behaelt_es(self):
        self.assertIn("Was ist das?", self.sag("hab nen wolpertinger"))
        self.assertIn("Tier", self.sag("ein tier"))
        self.g = self.neu()
        self.assertEqual(self.g.w.kategorien("wolpertinger"), ["tier"])
        self.assertIn("beigebracht", self.sag("was ist ein wolpertinger?"))

    def test_neues_ersetzt_altes(self):
        self.sag("ich wohne in Graz", "ich wohne jetzt in Wien", "ich mag Pizza", "ich mag Pizza nicht")
        self.assertEqual([f[:2] for f in self.g.fakten("Le")], [("wohnt", "wien"), ("mag_nicht", "pizza")])

    def test_kein_scherz_wenn_es_jemandem_schlecht_geht(self):
        for _ in range(20):
            self.sag("mir gehts richtig schlecht")
            self.assertNotIn(self.g.letzte["wahl"], ("witz", "aufziehen", "kontra"))

    def test_andere_personen_getrennt(self):
        self.sag("ich heiße Anna", wer="Anna")
        self.assertIn("noch nicht gesagt", self.sag("wie heiße ich?", wer="Ben"))

    def test_beliebiger_text_stuerzt_nicht_ab(self):
        self.sag("", "?", "...", "12345", "ich", "ist ein", "😂😂", "a" * 500, "mein", "was ist", "ich mag", "<b>hi</b>", "ja ja ja", "nein, ein tier")


if __name__ == "__main__":
    unittest.main()
