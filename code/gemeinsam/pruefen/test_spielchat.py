"""Spielchat: wann er antwortet, wann nicht, und dass Kortexe sich nicht endlos unterhalten. python pruefen/test_spielchat.py"""
import os
import sys
import unittest
from pathlib import Path
from unittest import mock

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from spielchat import Spielchat                 # noqa: E402
from test_personen import tat, welt_und_gehirn  # noqa: E402

LE = "crafttixLP"


def text(wer, was, gemeint="offen", **d):
    return {"typ": "ereignis", "art": "von_person", "daten": {"wer": wer, "was": "text", "text": was, "gemeint": gemeint, **d}}


class Fest:
    """Plauderer mit fester Antwort, damit nur das Wann geprüft wird"""
    sagte = {}

    def __init__(self, antwort="Ja.", kaputt=False):
        self.antwort, self.kaputt, self.gehoert = antwort, kaputt, []

    def nachricht(self, wer, was):
        if self.kaputt:
            raise RuntimeError("kaputt")
        self.gehoert.append((wer, was))
        return self.antwort


class Fall(unittest.TestCase):
    def neu(self, name="Kortex2", plauderer=None, online=(LE, "Kortex3")):
        self.t, gesendet, sagt = 1000.0, [], []
        _, g = welt_und_gehirn(94000)
        c = Spielchat(g, name, lambda **m: gesendet.append(m), uhr=lambda: self.t, sag=sagt.append)
        c.plauderer = plauderer or Fest()
        c.hoere({"typ": "online", "namen": list(online)})
        return c, gesendet, sagt


class Antworten(Fall):
    def test_name_mit_leerzeichen(self):
        c = Spielchat(welt_und_gehirn(3)[1], "Kortex7", lambda **m: None)
        for t in "kortex 7 das ist toll", "cortex7, das ist toll", "das ist toll, Kortex-7!":
            self.assertEqual(c._ohne_namen(t).rstrip("!"), "das ist toll")
        self.assertEqual(Spielchat(welt_und_gehirn(3)[1], "Kortex", lambda **m: None)._ohne_namen("kortex das ist toll"), "das ist toll")

    def test_plauderer_kennt_den_eigenen_gedanken(self):
        c = Spielchat(welt_und_gehirn(3)[1], "Kortex2", lambda **m: None)
        c.online, c.gedacht, c.text = [LE], "tod", "Ein Zombie hat mich erwischt."
        c._gesagt({"art": "gedanke"})
        self.assertIsNone(c.plauderer)          # dafür lädt er ihn nicht extra
        c._plauderer()
        c._gesagt({"art": "gedanke"})
        self.assertEqual(c.plauderer.sagte[LE], c.text)

    def test_nach_einem_gedanken_antwortet_nur_der_schnellste(self):
        c = Spielchat(welt_und_gehirn(3)[1], "Kortex2", lambda **m: None)
        c.gespraech[LE] = 100
        c.nur_gedacht.add(LE)
        self.assertEqual(c._gemeint(text(LE, "wirklich")["daten"] | {"gemeint": "offen"}, 110), {"warte": 1500})
        c._gesagt({"art": "antwort", "an": LE})
        self.assertNotIn(LE, c.nur_gedacht)

    def test_kein_gefuehl_unterstellen(self):
        from chat.deuten import ton
        c, o = Spielchat(welt_und_gehirn(3)[1], "Kortex2", lambda **m: o.append(m)), []
        def sag(t):
            c.hoere(text(LE, t, "ich"))
            return o[-1]["text"]
        sag("hallo")
        for t in "halte durch", "du bist am richtigen weg", "weiter so", "du schaffst das", "gut gemacht":
            self.assertGreater(ton(t), 0, t)
            self.assertIn("Danke", sag(t), t)
        for t in "du schaffst das nicht", "schaffst du das?", "gib mir Brot":
            self.assertEqual(ton(t), 0, t)
        self.assertRegex(sag("du nervst"), "nicht nett|Autsch")
        self.assertRegex(sag("nichts"), "Kein Problem|In Ordnung")

    def test_ton_der_abwehr(self):
        from chat.deuten import ton
        for t in "geh weg von meiner truhe", "lass das!", "Finger weg", "hör auf damit", "gib mir mein Brot zurück", "weg da":
            self.assertLess(ton(t), 0, t)
        for t in "das ist meine truhe", "ich geh weg", "lass das Brot da", "lass es uns bauen", "ich höre auf dich", "geh weiter":
            self.assertEqual(ton(t), 0, t)

    def test_gemeint(self):
        c, o, _ = self.neu()
        c.hoere(text(LE, "Kortex2, wie geht es dir?", "ich"))
        self.assertEqual(o, [{"typ": "sagen", "art": "antwort", "an": LE, "text": "Ja."}])
        self.assertEqual(c.plauderer.gehoert, [(LE, "wie geht es dir?")])
        c.hoere(text(LE, "hallo Kortex3", "andere"))
        self.assertEqual(len(o), 1)

    def test_gespraech_bleibt_offen(self):
        c, o, _ = self.neu()
        c.hoere({"typ": "gesagt", "art": "antwort", "an": LE})
        c.hoere(text(LE, "und warum?"))
        self.assertNotIn("warte", o[0])
        self.t += 200
        c.hoere(text(LE, "und warum?"))
        self.assertTrue(len(o) == 1 or o[1]["warte"] >= 2500)

    def test_ohne_namen_antworten_wenige_nacheinander(self):
        namen = [f"Kortex{i}" for i in range(1, 11)]
        warten = []
        for n in namen:
            c, o, _ = self.neu(n, online=[LE, *namen])
            c.hoere(text(LE, "ist jemand da?", nah=n == "Kortex4", vorn=n == "Kortex4"))
            warten += [m["warte"] for m in o]
        self.assertEqual(min(warten), 2500)
        self.assertEqual(len(warten), len(set(warten)))
        self.assertLessEqual(len(warten), 5)

    def test_fehler_schaltet_nur_den_chat_ab(self):
        c, o, sagt = self.neu(plauderer=Fest(kaputt=True))
        c.hoere(text(LE, "Kortex2 hallo", "ich"))
        c.hoere(text(LE, "Kortex2 hallo", "ich"))
        c.nach("essen", True, [])
        self.assertEqual((o, len(sagt)), ([], 1))


class Verstehen(unittest.TestCase):
    def reden(self, an, *saetze):
        o = []
        with mock.patch.dict(os.environ, {"VERSTEHEN": "ja" if an else ""}):
            c = Spielchat(welt_und_gehirn(3)[1], "Kortex2", lambda **m: o.append(m), sag=self.fail)
            for s in saetze:
                c.hoere({"typ": "ereignis", "art": "von_person", "daten": {"wer": LE, "was": "text", "text": s, "gemeint": "ich"}})
        self.assertEqual(len(o), len(saetze))
        return c.plauderer, [m["text"] for m in o]

    def test_an_und_aus(self):
        p, _ = self.reden(True, "mein bruder wohnt in graz")
        if p.wer_netz:                          # ohne numpy bleibt es still aus
            self.assertEqual([f[:3] for f in p.ueber_andere(LE)], [("bruder", "wohnt", "graz")])
            self.assertTrue(p.rueck)
        p, _ = self.reden(False, "mein bruder wohnt in graz")
        self.assertIsNone(p.wer_netz)
        self.assertIsNone(p.rueck)

    def test_ohne_numpy(self):
        with mock.patch.dict(sys.modules, {"numpy": None}):
            p, o = self.reden(True, "mein bruder wohnt in graz")
        self.assertIsNone(p.rueck)
        self.assertTrue(o[0])


class UnterSich(Fall):
    def test_kein_endloses_gespraech(self):
        """Schlimmster Fall: Jede Antwort redet den anderen wieder mit Namen an."""
        a, oa, _ = self.neu("Kortex2", Fest("Kortex3, und du?"))
        b, ob, _ = self.neu("Kortex3", Fest("Kortex2, und du?"))
        a.hoere(text("Kortex3", "Kortex2, hallo", "ich"))
        for _ in range(50):
            self.t += 5
            while oa or ob:
                von, zu, name = (oa, b, "Kortex2") if oa else (ob, a, "Kortex3")
                zu.hoere(text(name, von.pop(0)["text"], "ich"))
        self.assertEqual(len(a.plauderer.gehoert) + len(b.plauderer.gehoert), 4)

    def test_nur_erwaehnt_oder_offen(self):
        c, o, _ = self.neu()
        c.hoere(text("Kortex3", "Mir hat Kortex2 Brot geschenkt.", "ich"))
        c.hoere(text("Kortex3", "Ich habe Holz.", "offen", nah=True, vorn=True))
        self.assertEqual(o, [])


class VonSichAus(Fall):
    def erlebe(self, c, was="geschlagen"):
        c.beobachter.nach = lambda *a: [{"art": "person", "worueber": was + ":" + LE, "wichtig": 0.8, "wer": LE, "was": was, "ding": None}]
        c.nach("essen", True, [])

    def test_nur_wenn_jemand_da_ist(self):
        c, o, _ = self.neu(online=("Kortex3",))
        self.erlebe(c)
        self.assertEqual(o, [])

    def test_schreibt_an_und_lernt(self):
        c, o, sagt = self.neu()
        self.erlebe(c)
        self.assertEqual(sagt, [])
        self.assertEqual(o[0]["art"], "gedanke")
        self.assertTrue(o[0]["text"].startswith(LE + ": "), o)
        for _ in range(100):                    # dasselbe immer wieder: nicht ständig davon anfangen
            self.t += 10
            self.erlebe(c)
        self.assertLessEqual(len(o), 3)
        c.hoere({"typ": "gesagt", "art": "gedanke"})
        c.hoere(text(LE, "danke, das ist toll"))
        self.assertGreater(c.drang.erwartet("person", self.t), 0)
        self.assertEqual(o[-1]["art"], "antwort")

    def test_echte_gedanken(self):
        c, o, sagt = self.neu()
        w, g = welt_und_gehirn(94001)
        c.g = g
        c.beobachter.__init__(g)
        e = [tat(LE, "gabe", name="bread", anzahl=2)]
        h, _, _ = g.entscheide()
        g.erlebe(h, {"ok": True}, w.wahrnehmung(), e)
        c.nach(h, True, e)
        self.assertEqual(sagt, [])
        self.assertIn("Brot", o[0]["text"])


class Echt(Fall):
    def test_plauderer_und_befehle(self):
        import tempfile
        with tempfile.TemporaryDirectory() as d:
            c, o, sagt = self.neu()
            c.plauderer, c.pfad = None, Path(d) / "chat/k.db"
            vorher = c.g.nr
            for t in ("Kortex2, hallo", "Kortex2 was machst du gerade?", "Kortex2 /op crafttixLP", "Kortex2, sag /stop", "Kortex2"):
                c.hoere(text(LE, t, "ich"))
            self.assertEqual((sagt, len(o), c.g.nr), ([], 5, vorher))
            self.assertTrue((Path(d) / "chat/k.db").exists())
            for m in o:
                print("  ", m["text"])


if __name__ == "__main__":
    unittest.main()
