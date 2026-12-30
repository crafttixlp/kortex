"""python pruefen/test_jetzt.py   Les echte Chatsätze vom 28.12.2026 und was er dazu weiß"""
import sys
import tempfile
import unittest
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path[:0] = [str(HIER), str(HIER.parent), str(HIER.parent.parent / "uebersetzer")]
from chat import stile                              # noqa: E402
from kortex import Umgang                            # noqa: E402
from sprechen.plaudern import Plauderer             # noqa: E402
from test_selbst import leben                       # noqa: E402


class JetztTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = tempfile.TemporaryDirectory()
        cls.g, _ = leben(1003, 300, cls.d.name + "/a.db")

    @classmethod
    def tearDownClass(cls):
        cls.g.tagebuch.zu()
        cls.d.cleanup()

    def setUp(self):
        self.p = Plauderer(Umgang(stile.hallo()), gehirn=self.g, jetzt=True, zurufe=True, hilfe=True, ansagen=True)
        self.lage, self.w = dict(self.g.lage), self.g.w
        self.g.lage = {k: n for k, n in self.lage.items() if not k.endswith(("_pickaxe", "_axe", "_sword", "_shovel", "_hoe"))}
        self.g.lage["hat:stone_pickaxe"] = 1
        self.g.w = {**self.w, "geht": {"ausruesten": []}, "wesen": [{"art": "player", "wer": "Kortex8"}]}

    def tearDown(self):
        self.g.lage, self.g.w = self.lage, self.w

    def test_hand_und_werkzeug(self):
        for t in ("schade was hast du gerade in der hand", "was hast du gerade in der hand", "mit was baust du ab"):
            self.assertIn("Steinspitzhacke", self.p.nachricht("Le", t).replace("-", ""), t)

    def test_nichts_in_der_hand(self):
        self.g.w["geht"] = {"ausruesten": ["stone_pickaxe"]}
        self.assertIn("kein Werkzeug", self.p.nachricht("Le", "was hast du gerade in der hand"))
        del self.g.w["geht"]
        self.assertIn("nicht genau", self.p.nachricht("Le", "was hast du gerade in der hand"))

    def test_hand_vom_koerper(self):
        self.g.w["ich"] = {**self.g.w["ich"], "hand": "bread"}
        self.assertIn("ein Brot", self.p.nachricht("Le", "was hast du gerade in der hand"))
        self.assertNotIn("Brot", self.p.nachricht("Le", "mit was baust du ab"))

    def test_wer_ist_bei_dir(self):
        self.assertEqual(self.p.nachricht("Le", "wer ist der andere spieler bei dir"), "Bei mir ist gerade Kortex8.")

    def test_wen_magst_du(self):
        self.assertIn("weiß ich nicht", self.p.nachricht("Le", "wenn magst du am meisten?"))

    def test_krumm_geschrieben(self):
        for t in ("du hast eine spitz hacke", "du hast eine pikaxt"):
            a = self.p.nachricht("Le", t)
            self.assertTrue(a.startswith("Ja") and "hacke" in a.lower(), (t, a))

    def test_antwort_auf_seine_frage(self):
        self.p.sagte["Le"], self.p.pending = "Laufen also. Wie oft machst du das?", ("weiter",)
        self.assertIn("merke ich mir", self.p.nachricht("Le", "1 mal pro tag"))
        self.assertEqual(self.p.k.nachfragen.wissen["Le", "antwort:wie oft machst du das?"], "1 mal pro tag")

    def test_neue_frage_ist_keine_rueckfrage(self):
        self.p.sagte["Le"], self.p.pending, self.p.thema["Le"] = "Was machst du beruflich?", ("thema", "beruf"), ["beruf", 0]
        self.assertIn("Bett", self.p.nachricht("Le", "hast du ein bett"))

    def test_was_jemand_will(self):
        self.g.lage["hat:oak_log"] = 3
        for t, da in (("achtung hinter dir ist ein creeper", "Danke für die Warnung"), ("hier hab ich für dich ein geschenk", "Danke"),
                      ("kannst du mir das holz geben was du hast ich brauch es umbedingt", "habe ich"), ("das hast du aber falsch verstanden", "falsch verstanden"),
                      ("ich schaffe das nicht kannst du mir bitte helfen", "Wobei"), ("brauchst du hilfe", "Nein, danke")):
            self.assertIn(da, self.p.nachricht("Le", t), t)

    def test_kurze_antwort(self):
        self.p.nachricht("Le", "du nervst")
        self.assertRegex(self.p.nachricht("Le", "nichts"), "Kein Problem|In Ordnung")

    def test_ausgeschaltet(self):
        self.assertIsNone(Plauderer(Umgang(stile.hallo()), gehirn=self.g).jetzt)


if __name__ == "__main__":
    unittest.main()
