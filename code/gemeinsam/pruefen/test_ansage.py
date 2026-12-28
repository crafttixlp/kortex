"""python pruefen/test_ansage.py"""
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from chat import stile                              # noqa: E402
from kortex import Umgang                           # noqa: E402
from sprechen.netz import Netz                      # noqa: E402
from sprechen.plaudern import Plauderer             # noqa: E402
from sprechen.verstehen import Versteher            # noqa: E402

V = Versteher(netz=Netz.lade())


class Ansagetest(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory()
        self.addCleanup(self.d.cleanup)
        self.p = self.neu()

    def neu(self, **k):
        u = Umgang(stile.hallo(), tagebuch=self.d.name + "/a.db")
        self.addCleanup(u.tagebuch.zu)
        return Plauderer(u, versteher=V, **{"ansagen": True, **k})

    def test_merkt_sich_wem_etwas_gehoert_auch_nach_neustart(self):
        self.assertIn("gehört dir", self.p.nachricht("Le", "das ist meine truhe"))
        self.p = self.neu()
        self.assertIn("gehört dir, das hast du mir gesagt", self.p.nachricht("Le", "wem gehört die truhe?"))
        self.assertIn("gehört Le, das hat Le", self.p.nachricht("Anna", "wem gehört die truhe?"))

    def test_ohne_dass_es_jemand_sagte_weiss_er_es_nicht(self):
        self.assertIn("weiß ich nicht", self.p.nachricht("Le", "wem gehört das haus?"))

    def test_widerspruch_nennt_beide(self):
        self.p.nachricht("Le", "die truhe gehört mir")
        self.p.nachricht("Anna", "die truhe gehört mir")
        self.assertIn("Verschiedenes", self.p.nachricht("Le", "wem gehört die truhe?"))

    def test_bitte_etwas_zu_lassen(self):
        self.assertIn("von deiner Truhe wegbleiben", self.p.nachricht("Le", "geh weg von meiner truhe"))
        self.assertIn("Was genau", self.p.nachricht("Le", "lass das"))
        self.assertIn("merke mir", self.p.nachricht("Le", "du haust immer die schafe"))

    def test_antwort_nein_auf_seine_rueckfrage(self):
        self.p.nachricht("Le", "das ist meine truhe")
        self.assertEqual("In Ordnung.", self.p.nachricht("Le", "nein"))

    def test_aehnliches_bleibt_wie_bisher(self):
        for x in ("das ist mein ernst", "das ist mein bruder", "nimm dir was aus der kiste", "ich geh heute nicht raus"):
            self.assertIsNone(self.p.ansagen.deute(x), x)

    def test_ausgeschaltet(self):
        self.assertNotIn("gehört", self.neu(ansagen=False).nachricht("Le", "das ist meine truhe"))


if __name__ == "__main__":
    unittest.main()
