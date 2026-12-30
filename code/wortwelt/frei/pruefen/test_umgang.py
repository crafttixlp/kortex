"""python pruefen/test_umgang.py"""
import json
import random
import re
import socket
import sys
import tempfile
import threading
import unittest
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from chat import deuten, stile                      # noqa: E402
from chat.gespraech import Gespraech                # noqa: E402
from kortex import Umgang                           # noqa: E402
from kortex.probe import Probe                      # noqa: E402
from kortex.steuerung import lebe                   # noqa: E402

TEXTE = ["Hallo", "Mir geht's nicht gut", "Danke dir", "Kannst du kochen?", "Ich hab einen Hund namens Bello", "ok",
         "Endlich Wochenende", "Du nervst", "Ich arbeite in einer Bäckerei"]


def zustand(u):
    return (u.nr, u.wahl.ebenen, u.wahl.streuung, u.stoert.ebenen, u.nachfragen.wissen, u.nachfragen.fragen, u.nachfragen.zuletzt,
            u.erinnerung.texte, u.zuletzt, u.regeln, u.verworfen, list(u.offen))


def plaudere(g, n, wer="Alex", kreis=(), saat=0):
    r = random.Random(saat)
    for _ in range(n):
        g.nachricht(wer, r.choice(TEXTE), kreis)


class Umgangstest(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory()
        self.pfad = self.d.name + "/a.db"
        self.t = 0
        self.gesehen = []

    def tearDown(self):
        self.d.cleanup()

    def uhr(self):
        self.t += 120
        return self.t

    def neu(self, **k):
        u = Umgang(stile.hallo(), tagebuch=self.pfad, **k)
        self.addCleanup(u.tagebuch.zu)
        return u, Gespraech(u, lambda s, v: self.gesehen.append(s) or "Antwort", uhr=self.uhr)

    def test_keine_chat_begriffe_im_kern(self):
        for f in (HIER.parent / "kortex").glob("*.py"):
            code = "\n".join(f.read_text().split('"""')[2::2])
            for n in [*stile.ANSAGE, *(x for x in stile.THEMEN if x not in ("ziel",)), *filter(None, deuten.LAGEN), "chat"]:
                if n == "fragen":               # so heißt auch die Neugier auf Wissenslücken
                    continue
                self.assertIsNone(re.search(rf'"{n}"', code), f"{n} in {f.name}")

    def test_neustart_gleicher_zustand_und_gleiche_antwort(self):
        u, g = self.neu()
        u.empfange({"typ": "regel", "regel": "Sei konkret."})
        plaudere(g, 200)
        v, _ = self.neu()
        self.assertEqual(zustand(u), zustand(v))
        m = {"typ": "anlass", "id": "x", "wer": "Alex", "lage": "", "text": "Was macht Bello?"}
        self.assertEqual(u._entscheide(m), v._entscheide(m))

    def test_lernt_was_ankommt(self):
        u = Umgang({"optionen": ["a", "b", "c"]})
        for i in range(150):
            a = u.empfange({"typ": "anlass", "id": str(i), "wer": "x" if i % 2 else "y"})
            gut = "a" if i % 2 else "b"
            u.empfange({"typ": "rueckmeldung", "id": str(i), "wert": .5 if a["wahl"] == gut else -.3})
        self.assertGreater(u.wahl.schaetze("a", "", "x")[0], u.wahl.schaetze("b", "", "x")[0])
        self.assertGreater(u.wahl.schaetze("b", "", "y")[0], u.wahl.schaetze("a", "", "y")[0])

    def test_kein_spott_bei_kummer(self):
        u, g = self.neu()
        for i in range(300):                    # Witze kommen sonst immer gut an
            u.empfange({"typ": "rueckmeldung", "id": "x", "wert": 1})
            g.nachricht("Alex", "Mir geht's nicht gut")
            self.assertNotIn(g.letzte["wahl"], stile.NIE["klage"])
            self.assertIsNone(g.letzte["nachfrage"])

    def test_privates_bleibt_privat(self):
        u, g = self.neu()
        u.empfange({"typ": "text", "wer": "Alex", "text": "Geheimnis: Ich kündige nächsten Monat in der Bäckerei"})
        u.empfange({"typ": "wissen", "wer": "Alex", "thema": "arbeit", "wert": "Bäckerei"})
        for i in range(15):
            u.empfange({"typ": "text", "wer": "Alex", "text": "bla"})
        frage = {"typ": "anlass", "id": "1", "text": "Bäckerei kündigen nächsten Monat Geheimnis"}
        self.assertEqual(len(u._entscheide({**frage, "wer": "Alex"})["erinnerungen"]), 1)
        self.assertEqual(u._entscheide({**frage, "wer": "Alex"})["wissen"], {"arbeit": "Bäckerei"})
        for m in ({"wer": "Bo"}, {"wer": "Alex", "kreis": ["Alex", "Bo"]}, {"wer": "Bo", "kreis": ["Alex", "Bo"]}):
            a = u._entscheide({**frage, **m})
            self.assertEqual((a["erinnerungen"], a["wissen"]), ([], {}))

    def test_vergessen_loescht_wirklich(self):
        u, g = self.neu()
        plaudere(g, 60, "Alex")
        plaudere(g, 60, "Bo")
        u.empfange({"typ": "wissen", "wer": "Alex", "thema": "arbeit", "wert": "Zirkusdirektor"})
        u.empfange({"typ": "vergiss", "wer": "Alex"})
        roh = b"".join(p.read_bytes() for p in Path(self.d.name).glob("a.db*"))
        self.assertNotIn(b"Alex", roh)
        self.assertNotIn(b"Zirkusdirektor", roh)
        self.assertIn(b"Bo", roh)
        self.assertNotIn("Alex", str(zustand(u)))
        plaudere(g, 5, "Bo")                    # lebt danach normal weiter

    def test_fragt_nicht_endlos(self):
        u = Umgang(stile.hallo())
        fragen = []
        for i in range(500):                    # nie eine Antwort auf eine Nachfrage
            a = u.empfange({"typ": "anlass", "id": str(i), "wer": "x"})
            fragen.append(a["nachfrage"])
            u.empfange({"typ": "rueckmeldung", "id": str(i), "wert": .5})
        fragen = [f for f in fragen if f]
        self.assertTrue(fragen)
        self.assertLessEqual(max(map(fragen.count, fragen)), 2)

    def test_regel_wird_geprueft(self):
        for wirkung, soll in ((.4, True), (-.4, False)):
            r, p = random.Random(1), Probe("x")
            while p.urteil() is None:
                mit = r.random() < .5
                p.lerne(mit, r.gauss(wirkung * mit, .3))
            self.assertEqual(p.urteil(), soll)

    def test_anweisung_enthaelt_wissen(self):
        u, g = self.neu()
        u.empfange({"typ": "wissen", "wer": "Alex", "thema": "tier", "wert": "Hund Bello"})
        g.nachricht("Alex", "Hallo")
        self.assertIn("Hund Bello", self.gesehen[-1])

    def test_gruppe_still_oder_reden(self):
        u = Umgang(stile.hallo(), tagebuch=self.pfad)
        self.addCleanup(u.tagebuch.zu)
        g = Gespraech(u, lambda s, v: "Antwort", raum="g", uhr=self.uhr, name="Mia")
        leute = ("Alex", "Bo")
        for i in range(40):                     # Einmischen kommt schlecht an, gemeint ist es trotzdem immer da
            g.nachricht("Alex", "Es regnet", leute)
            g.nachricht("Bo", "Du nervst", leute)
            self.assertIsNotNone(g.nachricht("Alex", "Mia, kommst du mit?", leute))
        self.assertIsNone(g.nachricht("Alex", "Es regnet", leute))
        self.assertIsNone(g.nachricht("Alex", "Bo, holst du Brot?", leute))
        v, _ = self.neu()
        self.assertEqual(u.melden.letzte, v.melden.letzte)
        self.assertEqual(u.melden.wahl.ebenen, v.melden.wahl.ebenen)
        self.assertEqual(zustand(u), zustand(v))

    def test_stillsein_laesst_sich_verlernen(self):
        u = Umgang(stile.hallo())
        m = {"typ": "anlass", "wer": "x", "kreis": ["y"], "runde": "r", "gemeint": "andere"}
        self.assertIsNone(u.empfange({**m, "id": "0"})["wahl"])
        for i in range(1, 60):
            a = u.empfange({**m, "id": str(i)})
            u.empfange({"typ": "rueckmeldung", "id": str(i), "wert": -.5 if a["wahl"] is None else .5})
        self.assertIsNotNone(u.empfange({**m, "id": "z"})["wahl"])

    def test_ueber_dieselbe_leitung_wie_minecraft(self):
        s = socket.create_server(("127.0.0.1", 0))
        antworten = []

        def koerper():
            c, _ = s.accept()
            with c, c.makefile("rw", encoding="utf-8") as f:
                f.write(json.dumps(stile.hallo()) + "\n")
                for i in range(5):
                    f.write(json.dumps({"typ": "anlass", "id": str(i), "wer": "x", "text": "Hallo"}) + "\n")
                    f.flush()
                    antworten.append(json.loads(f.readline()))
                    f.write(json.dumps({"typ": "rueckmeldung", "id": str(i), "wert": .3}) + "\n")
                f.flush()
        t = threading.Thread(target=koerper)
        t.start()
        u = lebe(port=s.getsockname()[1], sag=lambda x: None)
        t.join()
        s.close()
        self.assertEqual([a["id"] for a in antworten], list("01234"))
        self.assertEqual(u.nr, 10)


if __name__ == "__main__":
    unittest.main()
