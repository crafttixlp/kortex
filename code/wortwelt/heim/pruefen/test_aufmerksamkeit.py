"""python pruefen/test_aufmerksamkeit.py"""
import json
import select
import socket
import sys
import tempfile
import threading
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter                     # noqa: E402
from kortex.aufmerksamkeit import Aufmerksamkeit        # noqa: E402
from kortex.steuerung import lebe                       # noqa: E402
from messen_aufmerksamkeit import schritt               # noqa: E402
from plotzwelt import Plotzwelt                         # noqa: E402
from uebungswelt import Welt                            # noqa: E402


def vorfall(buehne, reaktion=None, schmerz=0.0, schaden=0.0, fund=False):
    return dict(buehne=buehne, reaktion=reaktion, schmerz=schmerz, schaden=schaden, fund=fund)


def zustand(a):
    return dict(a.gefahr), dict(a.nutzen), dict(a.gesehen), a.offen, a.reflex


class Koerper:
    """Kleiner Körper über TCP: Bei jeder Handlung taucht "boese" auf, wer bleibt, wird erst leicht, dann schwer getroffen."""
    def __init__(self, reaktionen):
        self.reaktionen, self.verlangt, self.t = reaktionen, [], 0
        self.s = socket.create_server(("127.0.0.1", 0))
        self.port = self.s.getsockname()[1]
        threading.Thread(target=self.lauf, daemon=True).start()

    def lauf(self):
        c, _ = self.s.accept()
        f = c.makefile("r")

        def sende(typ, **m):
            c.sendall((json.dumps({"typ": typ, **m}) + "\n").encode())

        def blick():
            self.t += 100
            sende("wahrnehmung", t=self.t, ich={"pos": [0, 0, 0], "leben": 1, "hunger": 1, "dimension": "a"},
                  inventar={}, bloecke=[], wesen=[], tageszeit=0)

        def abbruch():
            if select.select([c], [], [], 0.3)[0]:
                assert json.loads(f.readline())["typ"] == "abbruch"
                return True
        sende("hallo", version="0.2", welt="probe", sichtweite=9, reaktionen=self.reaktionen,
              faehigkeiten=[{"name": "warten", "argumente": []}])
        blick()
        for z in f:
            m = json.loads(z)
            self.verlangt.append(m["faehigkeit"])
            ok = True
            if m["faehigkeit"] == "warten":
                sende("ereignis", art="signal", t=self.t, daten={"namen": ["boese"]})
                ok = not abbruch()
                if ok:
                    sende("ereignis", art="schaden", t=self.t, daten={"menge": 0.05})
                    ok = not abbruch()
                if ok:
                    sende("ereignis", art="schaden", t=self.t, daten={"menge": 0.3})
            sende("ergebnis", id=m["id"], ok=ok, grund="" if ok else "abgebrochen", t=self.t)
            blick()


class Pruefung(unittest.TestCase):
    def test_enge_und_reflex(self):
        a = Aufmerksamkeit()
        self.assertEqual(len(a.waehle(list("abcdef"))), 3)
        self.assertEqual(a.reagiere(["a"], 0.05, 1.0), ("weg", None))

    def test_lernt_gefahr_und_gewoehnt_sich(self):
        a = Aufmerksamkeit()
        for _ in range(60):
            a.lerne(vorfall(["egal"]), False)
        self.assertIsNone(a.reagiere(["egal"], 0.0, 1.0))
        for _ in range(5):
            a.lerne(vorfall(["boese"], schmerz=0.05, schaden=0.4), False)
        self.assertEqual(a.reagiere(["boese", "egal"], 0.0, 1.0), ("weg", None))

    def test_tod_lehrt_nichts(self):
        a = Aufmerksamkeit()
        vor = zustand(a)
        self.assertEqual(a.lerne(vorfall(["x"], schmerz=0.05, schaden=1.0), True), 0)
        self.assertEqual(vor, zustand(a))

    def test_ohne_vorfall_wie_uebungswelt(self):
        a, b = Plotzwelt(1001), Welt(1001)
        a.naechstes = 10**9
        for f, x in (("abbauen", "log"), ("erkunden", None), ("angeln", None), ("erkunden", None)) * 20:
            self.assertEqual(a.handle_wach(f, x, None)[0], b.handle(f, x)[0])
        self.assertEqual(a.wahrnehmung(), b.wahrnehmung())

    def test_neustart_behaelt_gelerntes(self):
        with tempfile.TemporaryDirectory() as d:
            w = Plotzwelt(1003)
            g = Gehirn(w.hallo(), [("besiegt:ender_dragon", 1)], 3, tagebuch=d + "/a.db")
            g.wahrnehmen(w.wahrnehmung())
            for _ in range(700):
                schritt(g, w)
            neu = Gehirn(w.hallo(), [("besiegt:ender_dragon", 1)], 3, tagebuch=d + "/a.db")
            neu.wahrnehmen(w.wahrnehmung())
            self.assertGreater(len(g.aufmerksamkeit.gesehen), 5)
            self.assertEqual(zustand(g.aufmerksamkeit), zustand(neu.aufmerksamkeit))
            self.assertEqual((g.nr, g.besiegt, g.tempo), (neu.nr, neu.besiegt, neu.tempo))
            self.assertEqual(g.entscheide(), neu.entscheide())
            g.tagebuch.zu()
            neu.tagebuch.zu()

    def test_ueber_die_leitung(self):
        k = Koerper(["ausweichen", "zuwenden"])
        g = lebe(port=k.port, schritte=12, sag=lambda _: None)
        self.assertNotIn("zuwenden", k.verlangt)        # läuft nicht zu Unbekanntem hin
        self.assertIn("ausweichen", k.verlangt)         # nach dem Schmerz
        self.assertGreater(g.aufmerksamkeit.gefahr["boese"], 0)
        self.assertEqual(g.nr, 12)
        k = Koerper(["ausweichen", "zuwenden"])
        lebe(port=k.port, schritte=3, sag=lambda _: None, schalter=Schalter(nachsehen=True))
        self.assertIn("zuwenden", k.verlangt)

    def test_harmloses_bricht_nichts_ab(self):
        a = Aufmerksamkeit()
        for _ in range(50):
            self.assertIsNone(a.reagiere(a.waehle(["neu", "egal"]), 0.0, 0.05))
            a.lerne(vorfall(["neu", "egal"]), False)

    def test_aus_oder_koerper_kann_es_nicht(self):
        for reaktionen, schalter in ((["ausweichen", "zuwenden"], Schalter(aufmerksamkeit=False)), ([], None)):
            k = Koerper(reaktionen)
            g = lebe(port=k.port, schritte=3, sag=lambda _: None, schalter=schalter)
            self.assertEqual(set(k.verlangt), {"warten"})
            self.assertEqual(g.nr, 3)


if __name__ == "__main__":
    unittest.main()
