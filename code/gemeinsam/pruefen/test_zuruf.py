"""python pruefen/test_zuruf.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from chat import stile                              # noqa: E402
from kortex import Umgang                           # noqa: E402
from sprechen.netz import Netz                      # noqa: E402
from sprechen.plaudern import Plauderer             # noqa: E402
from sprechen.verstehen import Versteher            # noqa: E402

V = Versteher(netz=Netz.lade())


class Zuruftest(unittest.TestCase):
    def setUp(self):
        self.p = Plauderer(Umgang(stile.hallo()), versteher=V, ansagen=True, zurufe=True)

    def frag(self, thema):
        self.p.thema["Le"], self.p.pending = [thema, 0], ("thema", thema)

    def test_und_du_gibt_seine_frage_zurueck(self):
        self.frag("urlaub")
        self.p.nachricht("Le", "nach afrika")
        self.p.thema["Le"] = ["urlaub", 1]
        self.assertIn("Verreist", self.p.nachricht("Le", "und du"))

    def test_antwort_und_rueckfrage_in_einem(self):
        self.frag("essen")
        a = self.p.nachricht("Le", "pizza und du?")
        self.assertIn("Pizza", a)
        self.assertIn("Gegessen habe ich noch nichts", a)

    def test_ohne_thema_fragt_er_nach(self):
        self.assertIn("weiß gerade nicht", self.p.nachricht("Le", "und du?"))

    def test_bemerkung(self):
        self.assertIn("mehr", self.p.nachricht("Le", "das ist sehr interessant"))
        self.assertEqual("In Ordnung.", self.p.nachricht("Le", "nein"))

    def test_aufforderung_wird_erkannt_und_nicht_versprochen(self):
        for x, soll in (("bau dich nach oben", "mich nach oben bauen"), ("stein abbauen", "Stein abbauen"), ("geh zu deiner truhe", "zu meiner Truhe gehen")):
            a = self.p.nachricht("Le", x)
            self.assertIn(f"Ich soll {soll}.", a)
            self.assertIn("tun kann ich das nicht", a)

    def test_antwort_auf_seine_frage_ist_keine_aufforderung(self):
        self.frag("hobby")
        self.assertNotIn("Ich soll", self.p.nachricht("Le", "holz hacken"))

    def test_aufforderung_statt_antwort_auf_seine_frage(self):
        for thema in ("tier", "hobby"):
            self.frag(thema)
            self.assertIn("mich nach oben bauen", self.p.nachricht("Le", "bau dich nach oben"), thema)
        self.frag("tier")
        self.assertIn("Ich soll Stein abbauen", self.p.nachricht("Le", "stein abbauen"))

    def test_antworten_ohne_ich(self):
        for thema, x in (("hobby", "geh gern schwimmen"), ("sport", "spiel fußball im verein"), ("tier", "hab einen hund"), ("arbeit", "arbeite bei der post"), ("essen", "koch meistens selber")):
            self.frag(thema)
            self.assertNotIn("Auf Zuruf", a := self.p.nachricht("Le", x), x)
            self.assertNotIn("Ich soll", a, x)

    def test_aus(self):
        p = Plauderer(Umgang(stile.hallo()), versteher=V, ansagen=True)
        self.assertNotIn("Ich soll", p.nachricht("Le", "bau dich nach oben"))

    def test_beliebiger_text_stuerzt_nicht_ab(self):
        for x in ("", "?", "...", "und", "du", "bau", "komm", "a" * 300, "bitte", "und du und du", "geh geh geh"):
            self.p.nachricht("Le", x)


if __name__ == "__main__":
    unittest.main()
