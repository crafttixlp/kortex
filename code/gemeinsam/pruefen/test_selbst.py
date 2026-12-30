"""python pruefen/test_selbst.py   Von sich erzählen: Die Antworten müssen zu dem passen, was im Tagebuch steht."""
import re
import sys
import tempfile
import unittest
from pathlib import Path

HIER = Path(__file__).resolve().parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from chat import stile                              # noqa: E402
from kortex import Gehirn, Schalter, Umgang         # noqa: E402
from sprechen.plaudern import Plauderer             # noqa: E402
from sprechen.selbst import Selbst, zu              # noqa: E402
from uebungswelt import Welt                        # noqa: E402


def leben(saat, schritte, pfad):
    w = Welt(saat)
    g = Gehirn(w.hallo(), [("besiegt:ender_dragon", 1)], saat, Schalter(sicher=0), pfad)       # festes Leben: Die Fragen unten gelten dem, was es darin erlebt hat
    g.tagebuch.db.execute("PRAGMA synchronous=OFF")
    g.wahrnehmen(w.wahrnehmung())
    for _ in range(schritte):
        h, verb, a = g.entscheide()
        erg, er = w.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, erg, w.wahrnehmung(), er)
    return g, w


class SelbstTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.d = tempfile.TemporaryDirectory()
        cls.g, cls.w = leben(1003, 700, cls.d.name + "/a.db")
        cls.s = Selbst(cls.g)

    @classmethod
    def tearDownClass(cls):
        cls.g.tagebuch.zu()
        cls.d.cleanup()

    def test_besitz_stimmt(self):
        for ding, wort in (("bread", "Brot"), ("iron_ingot", "Eisenbarren"), ("log", "Holz")):
            n, a = self.w.inv.get(ding, 0), self.s.sage("besitz", f"hast du {wort}?")
            self.assertTrue(a.startswith("Ja" if n else "Nein"), a)
            if n > 1:
                self.assertIn(str(n), a)

    def test_tode_stimmen(self):
        a = self.s.sage("erlebt", "bist du schon mal gestorben?")
        self.assertEqual(a.startswith("Ja"), self.w.tode > 0, a)
        self.assertEqual(len(self.s.tode), self.w.tode)

    def test_erfindet_nichts(self):
        self.assertIn("noch nichts", self.s.sage("erlebt", "hat dich ein creeper erwischt?"))
        self.assertIn("weiß ich nicht", self.s.sage("gefahr", "ist ein creeper gefährlich?"))
        self.assertIn("„Haus“", self.s.sage("besitz", "hast du ein haus?"))

    def test_genannte_taetigkeit_zaehlt(self):
        """"stein abbauen" darf nicht mit "Stein benutzen kann ich" beantwortet werden"""
        s = Selbst(self.g)
        s.lies()
        s.getan["benutzen:stone"] = s.geklappt["benutzen:stone"] = 3
        for h in ("abbauen:stone", "abbauen:cobblestone"):
            s.getan.pop(h, None)
            s.geklappt.pop(h, None)
        a = s.sage("kann", "kannst du stein abbauen")
        self.assertIn("noch nie probiert", a)
        self.assertNotIn("Ja", a)
        s.getan["abbauen:stone"] = s.geklappt["abbauen:stone"] = 2
        self.assertTrue(s.sage("kann", "stein abbauen").startswith("Ja"))

    def test_verschlagen_oder_neustart_aendert_nichts(self):
        self.assertEqual(self.s.sage("kann_nicht", "was klappt nicht?"), Selbst(self.g).sage("kann_nicht", "was klappt nicht?"))

    def test_gehirn_bleibt_unveraendert(self):
        vorher = (self.g.nr, dict(self.g.lage), self.g.warum)
        for a in "geht jetzt vorhaben erlebt kann kann_nicht warum besitz wie gelernt gefahr personen was_ist meinung".split():
            for t in ("", "zombie?", "wie bekomme ich brot", "?!", "x" * 300):
                self.s.sage(a, t)
        self.assertEqual(vorher, (self.g.nr, dict(self.g.lage), self.g.warum))

    def test_im_gespraech(self):
        p = Plauderer(Umgang(stile.hallo()), gehirn=self.g)
        self.assertRegex(p.nachricht("Le", "was hast du alles dabei?"), r"Ich habe .* dabei")
        self.assertRegex(p.nachricht("Le", "wie macht man brot"), re.compile("weizen", re.I))
        self.assertIn("Gitarre", p.nachricht("Le", "ich spiele gern Gitarre"))

    def test_erster_moment_ohne_leben(self):
        w = Welt(1005)
        g = Gehirn(w.hallo(), [], 1005)
        p = Plauderer(Umgang(stile.hallo()), gehirn=g)
        for t in ("wie gehts?", "was machst du?", "was hast du erlebt?", "hallo", "was kannst du?"):
            self.assertTrue(p.nachricht("Le", t))
        g.wahrnehmen(w.wahrnehmung())
        for t in ("wie gehts?", "was machst du?", "was hast du erlebt?", "hallo", "was kannst du?", "warum?"):
            self.assertTrue(p.nachricht("Le", t))

    def test_wandel_und_lebensgefahr(self):
        x = {"faehigkeit": "abbauen", "urteil": "kann", "klappt": 0.6, "zuletzt": 0.95, "versuche": 80, "neigung": "richtig", "wandel": "besser"}
        a = " ".join(self.s._urteil(x))
        self.assertIn("95 Prozent", a)
        self.assertIn("60 Prozent von 80", a)
        self.assertIn("besser als früher", a)
        echt, lage = self.g.selbst.befinden, dict(self.g.lage)
        try:
            self.g.selbst.befinden = lambda leben: {"urteil": "in Lebensgefahr", "erfahrung": 20, "todesgefahr": 0.15}
            self.g.lage["leben"] = 0.1
            self.assertIn("15 Prozent je Handlung", self.s.sage("geht", "wie gehts?"))
        finally:
            del self.g.selbst.befinden
            self.g.lage.clear()
            self.g.lage.update(lage)
        self.assertEqual(self.g.selbst.befinden, echt)

    def test_zu(self):
        self.assertEqual(zu("einen Zombie angreifen"), "einen Zombie anzugreifen")
        self.assertEqual(zu("schlafen"), "zu schlafen")


if __name__ == "__main__":
    unittest.main()
