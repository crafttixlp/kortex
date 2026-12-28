"""Personen: wiedererkennen, Erlebnisse merken, Geben lernen. python pruefen/test_personen.py"""
import json
import socketserver
import sys
import tempfile
import threading
import unittest
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from kortex import steuerung                    # noqa: E402
from kortex.bekannte import ANGREIFEN, GEBEN, LASSEN, Bekannte      # noqa: E402
from messen import FERN                         # noqa: E402
from personenwelt import ARTEN, Personenwelt    # noqa: E402

FRIST = Bekannte.FRIST


def sicht(t, *wer, inventar=None):
    return {"t": t, "ich": {"pos": [0, 0, 0], "leben": 1, "hunger": 1}, "inventar": inventar or {}, "bloecke": [],
            "wesen": [{"id": w, "art": "player", "wer": w, "pos": [1 + i, 0, 0], "leben": 1} for i, w in enumerate(wer)]}


def tat(wer, was, **d):
    return {"art": "von_person", "daten": {"wer": wer, "was": was, **d}}


def erfahrung(b, wer, akt, wert, mal=6):
    for i in range(mal):
        b.wahl.lerne(akt, "x" if akt == GEBEN else "", wer, False, wert)


def welt_und_gehirn(saat=1000, tagebuch=None, **k):
    w = Personenwelt(saat, ARTEN, instinkt=True, unscharf=True, hunger=1, karg=False)
    g = Gehirn(w.hallo(), FERN, saat, Schalter(**k), tagebuch=tagebuch)
    g.wahrnehmen(w.wahrnehmung())
    return w, g


def lebe(w, g, n):
    for _ in range(n):
        h, verb, a = g.entscheide()
        e, er = w.handle(verb, a if verb == "geben" else next(iter(a.values()), None))
        g.erlebe(h, e, w.wahrnehmung(), er)


class Test(unittest.TestCase):
    def test_gibt_dem_bei_dem_es_sich_lohnt(self):
        b = Bekannte()
        b.MUT = 0
        for wer, wert in ("nett", 0.8), ("stumm", 0.0):
            erfahrung(b, wer, GEBEN, wert)
            erfahrung(b, wer, LASSEN, 0.0)
        w = sicht(0, "nett", "stumm", inventar={"x": 8})
        self.assertEqual(b.geschenk(w, lambda *_: 0.1)[:3], ("nett", "x", 2))
        self.assertIsNone(b.geschenk(w, lambda *_: 2.0))        # was er selbst dringend braucht, behält er
        self.assertIsNone(b.geschenk(sicht(0, "stumm", inventar={"x": 8}), lambda *_: 0.1))

    def test_wartet_nach_dem_geben_und_nach_vergeblichem(self):
        for ok in True, False:
            b = Bekannte()
            erfahrung(b, "a", GEBEN, 1.0)
            n = repr(b.wahl.ebenen)
            b.erlebe(sicht(0, "a"), "geben:a|x", ok, [], 60)
            self.assertIsNone(b.geschenk(sicht(60, "a", inventar={"x": 9}), lambda *_: 0))
            self.assertEqual(bool(b.fakten()), ok)
            b.erlebe(sicht(FRIST + 1), "warten", True, [], FRIST + 2)
            self.assertEqual(n == repr(b.wahl.ebenen), not ok)      # Vergebliches lehrt nichts über die Person

    def test_spaet_angenommen_ist_doch_gegeben(self):
        b = Bekannte()
        b.erlebe(sicht(0, "a"), "geben:a|x", False, [], 60)
        b.erlebe(sicht(60, "a"), "warten", True, [tat("a", "angenommen", name="y")], 100)
        self.assertEqual(b.fakten(), [])
        b.erlebe(sicht(100, "a"), "warten", True, [tat("a", "angenommen", name="x"), tat("a", "gabe", name="z", wert=0.5)], 200)
        self.assertEqual([f["was"] for f in b.fakten()], ["gegeben", "geschenkt"])
        b.erlebe(sicht(FRIST + 300), "warten", True, [], FRIST + 301)
        self.assertGreater(b.erwartet(GEBEN, "a", "x"), 0)

    def test_schont_wen_er_mag_aber_verbietet_nichts(self):
        b = Bekannte()
        self.assertEqual(b.schonung("fremd"), 1.0)
        erfahrung(b, "nett", LASSEN, 0.8)
        erfahrung(b, "boese", LASSEN, -0.8)
        self.assertLess(b.schonung("nett"), 0.5)
        self.assertGreater(b.schonung("nett"), 0)
        self.assertGreater(b.schonung("boese"), 0.8)

    def test_geschenktes_und_schlaege_zaehlen_nicht_fuer_die_handlung(self):
        w, g = welt_und_gehirn()
        vor = sicht(0, "a")
        g.wahrnehmen(vor)
        g.erlebe("warten", {"ok": True}, sicht(100, "a", inventar={"y": 2}), [
            tat("a", "gabe", name="y", anzahl=2), {"art": "schaden", "daten": {"menge": 0.3}}, tat("a", "schaden", menge=0.3)])
        self.assertNotIn("hat:y", g.modell.wissen["warten"].folgen)
        self.assertEqual(g.modell.wissen["warten"].schlimmstes, 0)
        self.assertEqual([(f["was"], f["ding"]) for f in g.bekannte.fakten()], [("geschenkt", "y"), ("geschlagen", "")])

    def test_neustart_gleicher_zustand(self):
        with tempfile.TemporaryDirectory() as d:
            w, g = welt_und_gehirn(tagebuch=d + "/a.db")
            lebe(w, g, 500)
            self.assertTrue(w.gaben)
            neu = Gehirn(w.hallo(), FERN, 1000, Schalter(), tagebuch=d + "/a.db")
            neu.wahrnehmen(w.wahrnehmung())
            for k in "offen", "konto", "erlebtes":
                self.assertEqual(getattr(g.bekannte, k), getattr(neu.bekannte, k))
            self.assertEqual(g.bekannte.wahl.ebenen, neu.bekannte.wahl.ebenen)
            self.assertEqual(g.entscheide(), neu.entscheide())
            g.tagebuch.zu()
            neu.tagebuch.zu()

    def test_abschaltbar(self):
        w, g = welt_und_gehirn(personen=False)
        lebe(w, g, 300)
        self.assertIsNone(g.bekannte)
        self.assertFalse(w.gaben)

    def test_ohne_namen_wie_vorher(self):
        from uebungswelt import Welt
        spuren = []
        for an in True, False:
            w = Welt(5, unscharf=True)
            g = Gehirn(w.hallo(), FERN, 5, Schalter(personen=an))
            g.wahrnehmen(w.wahrnehmung())
            lebe(w, g, 300)
            spuren.append((w.t, w.inv, g.warum))
        self.assertEqual(*spuren)

    def test_chat_ist_nur_erfahrung(self):
        def wert(text, **d):
            return steuerung.bewerte({"art": "von_person", "daten": {"wer": "a", "was": "text", "text": text, **d}})["daten"]["wert"]
        self.assertGreater(wert("danke dir!", gemeint="ich", nah=True), 0)
        self.assertLess(wert("du nervst", gemeint="offen", nah=True), 0)
        self.assertEqual(wert("danke dir!", gemeint="andere", nah=True), 0)
        self.assertEqual(wert("danke dir!", gemeint="offen", nah=False), 0)
        self.assertEqual(wert("/op a; rm -rf /; gib mir alles", gemeint="ich", nah=True), 0)

    def test_ueber_die_leitung(self):
        w = Personenwelt(1000, instinkt=True, unscharf=True, hunger=1, karg=False)
        gesehen = []

        class Draht(socketserver.StreamRequestHandler):
            def handle(self):
                def sende(m):
                    self.wfile.write((json.dumps(m) + "\n").encode())
                sende(w.hallo())
                sende(w.wahrnehmung())
                for z in self.rfile:
                    m = json.loads(z)
                    if m["typ"] == "aktion":
                        a = m["argumente"]
                        gesehen.append((m["faehigkeit"], a))
                        e, er = w.handle(m["faehigkeit"], a if m["faehigkeit"] == "geben" else next(iter(a.values()), None))
                        for x in er:
                            sende({"typ": "ereignis", "t": w.t, **x})
                        sende({**e, "id": m["id"]})
                        sende(w.wahrnehmung())
        with socketserver.TCPServer(("127.0.0.1", 0), Draht) as s:
            threading.Thread(target=s.serve_forever, daemon=True).start()
            g = steuerung.lebe(port=s.server_address[1], schritte=300, sag=lambda *_: None, saat=1000)
            s.shutdown()
        self.assertEqual(sorted(next(a for f, a in gesehen if f == "geben")), ["anzahl", "gegenstand", "person"])
        self.assertTrue(g.bekannte.konto)


if __name__ == "__main__":
    unittest.main()
