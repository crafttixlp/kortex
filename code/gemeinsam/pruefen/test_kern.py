"""python -m unittest discover pruefen   (aus dem Ordner gehirn)"""
import os
import random
import signal
import sqlite3
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from kortex import Gehirn                       # noqa: E402
from kortex.planung import Plan                 # noqa: E402
from kortex.weltmodell import Weltmodell        # noqa: E402
from uebungswelt import Welt, server            # noqa: E402

FERN = [("besiegt:ender_dragon", 1)]


def lebe(g, welt, n):
    spur = []
    for _ in range(n):
        h, verb, a = g.entscheide()
        e, er = welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er)
        spur.append(h)
    return spur


def zustand(g):
    return (g.nr, g.lage, g.besiegt, g.bisher, g.tempo, g.orte.orte, g.neugier.neu, g.neugier.treffer,
            {h: (w.voraus, w.folgen, w.p_ok, w.dauer, w.immer) for h, w in g.modell.wissen.items()})


class Kern(unittest.TestCase):
    def test_werkzeug_wird_gelernt(self):
        m = Weltmodell()
        for vor, ok in (({"nahe:a": 1}, False), ({"nahe:a": 1, "hat:z": 1}, True), ({"hat:z": 1}, False),
                        ({"nahe:a": 1, "hat:z": 1, "hat:m": 3}, True)):
            m.lerne("nimm:a", vor, {"hat:a": 1} if ok else {}, ok, 20, 0)
        self.assertEqual(m.wissen["nimm:a"].voraus, {"nahe:a": 1, "hat:z": 1})

    def test_plan_rueckwaerts(self):
        o = {"hole": ({}, {"hat:x": (1, 2)}, 1, 1), "baue": ({"hat:x": 4}, {"hat:y": (1, 1)}, 1, 1)}
        self.assertEqual(Plan({}, o).schritte("hat:y"), ["baue", "hole"])
        self.assertEqual(Plan({"hat:x": 4}, o).schritte("hat:y"), ["baue"])
        self.assertIsNone(Plan({}, o).schritte("hat:q"))

    def test_keine_minecraft_namen_im_gehirn(self):
        w = Welt(0)
        namen = set(w.rezept) | set(w.abbau) | set(w.gegner) | set(w.essbar) | {"nether", "overworld"}
        for f in (HIER.parent / "kortex").glob("*.py"):
            code = "\n".join(z for z in f.read_text().split('"""')[2::2])
            for n in namen - {"log"}:
                self.assertNotIn(f'"{n}"', code, f.name)

    def test_alte_gespeicherte_zustaende_laden_weiter(self):
        """Sie nennen Klassen beim alten Modulnamen, Schalter stand früher in kortex.gehirn."""
        import pickle
        from kortex import Schalter
        self.assertIs(pickle.loads(b"ckortex.gehirn\nSchalter\n."), Schalter)
        self.assertIs(pickle.loads(b"ckortex.gehirn\nGehirn\n."), Gehirn)

    def test_neustart_gleicher_zustand_und_gleiche_entscheidungen(self):
        with tempfile.TemporaryDirectory() as d:
            w = Welt(3)
            g = Gehirn(w.hallo(), FERN, 3, tagebuch=d + "/a.db")
            g.wahrnehmen(w.wahrnehmung())
            lebe(g, w, 600)
            neu = Gehirn(w.hallo(), FERN, 3, tagebuch=d + "/a.db")
            neu.wahrnehmen(w.wahrnehmung())
            self.assertEqual(zustand(g), zustand(neu))
            self.assertEqual(g.entscheide(), neu.entscheide())
            g.tagebuch.zu()
            neu.tagebuch.zu()

    def test_netz_waechst_nur_wo_die_regel_versagt(self):
        from kortex.netze import WachsendeNetze
        r, n = random.Random(0), WachsendeNetze()
        for _ in range(300):
            x = {"leben": r.random(), "hunger": r.random()}
            n.lerne("eins:a", x, x["hunger"] < 0.7, 0, 0.7, 0)          # hängt vom Hunger ab
            n.lerne("zwei:a", x, r.random() < 0.7, 0, 0.7, 0)           # reiner Zufall
            n.lerne("drei:a", x, True, 0, 0.99, 0)                      # Regel stimmt schon
        self.assertEqual(n.aktiv(), [("eins", "gelingen")])
        self.assertGreater(n.gelingen("eins:a", {"leben": 0.5, "hunger": 0.4}), 0.9)
        self.assertLess(n.gelingen("eins:a", {"leben": 0.5, "hunger": 0.9}), 0.1)

    def test_neustart_mit_netzen(self):
        from kortex import Schalter
        with tempfile.TemporaryDirectory() as d:
            w = Welt(1005, unscharf=True)     # ein Leben, in dem ein Netz wächst (mit sicher verläuft es anders)
            g = Gehirn(w.hallo(), FERN, 1005, Schalter(netze="wachsend", sicher=0), d + "/a.db")
            g.wahrnehmen(w.wahrnehmung())
            lebe(g, w, 1500)
            neu = Gehirn(w.hallo(), FERN, 1005, Schalter(netze="wachsend", sicher=0), d + "/a.db")
            neu.wahrnehmen(w.wahrnehmung())
            self.assertGreater(g.netze.angelegt, 0)
            self.assertEqual(zustand(g), zustand(neu))
            self.assertEqual(g.netze.aktiv(), neu.netze.aktiv())
            self.assertEqual(lebe(g, w, 1), [neu.entscheide()[0]])
            g.tagebuch.zu()
            neu.tagebuch.zu()

    def test_wiederholbar_in_anderem_prozess(self):
        code = ("import sys;sys.path[:0]=sys.argv[1:3];from test_kern import *;w=Welt(4);g=Gehirn(w.hallo(),FERN,4);"
                "g.wahrnehmen(w.wahrnehmung());print(lebe(g,w,800))")
        aus = {subprocess.run([sys.executable, "-c", code, str(HIER), str(HIER.parent)], capture_output=True, check=True,
                              env={**os.environ, "PYTHONHASHSEED": s}).stdout for s in ("1", "2")}
        self.assertEqual(len(aus), 1)

    def gleich_nach_abbruechen(self, d, db, n):
        """Der Zwischenstand, der alle Abbrüche mitgemacht hat, sagt dasselbe wie das ganze Tagebuch."""
        code = ("import sys;sys.path[:0]=sys.argv[1:3];from test_kern import *;from kortex import Schalter;w=Welt(5);"
                "g=Gehirn(w.hallo(),[],0,Schalter(tipps='',uebertragen='',regeln='',personen=False,mitgefuehl=False,schmerz=0.0,"
                "langeweile=False,bedrohung=False,gedankenstrom='',muster=False,begriffe=''),sys.argv[3],zwischenstand=len(sys.argv)>4);"
                "print();import pprint;print(g.nr,hash(pprint.pformat((zustand(g),g.entscheide()))))")
        import shutil
        shutil.copy(db, d + "/voll.db")
        mit, ohne = (subprocess.run([sys.executable, "-c", code, str(HIER), str(HIER.parent), *a], capture_output=True, text=True, check=True,
                                    env={**os.environ, "PYTHONHASHSEED": "0"}).stdout for a in ((db, "mit"), (d + "/voll.db",)))
        self.assertIn("Handlungen geladen", mit)
        self.assertEqual(mit.splitlines()[-1], ohne.splitlines()[-1])
        self.assertTrue(ohne.strip().startswith(f"{n} "))

    def test_100_harte_abbrueche(self):
        with tempfile.TemporaryDirectory() as d:
            welt = Welt(5)
            welt.handlungen = 0
            s = server(welt)
            threading.Thread(target=s.serve_forever, daemon=True).start()
            db, r, gespeichert, verloren = d + "/a.db", random.Random(0), 0, 0
            for runde in range(100):
                p = subprocess.Popen([sys.executable, "-u", "-m", "kortex.steuerung", "--port", str(s.server_address[1]),
                                      "--tagebuch", db], cwd=HIER.parent, stdout=subprocess.PIPE)
                while b" leben " not in (zeile := p.stdout.readline()):     # bis er lebt und handelt
                    self.assertTrue(zeile, f"Runde {runde}: vor der ersten Handlung beendet")
                time.sleep(r.uniform(0, 0.4))
                os.kill(p.pid, signal.SIGKILL)
                p.wait()
                p.stdout.close()
                time.sleep(0.02)
                c = sqlite3.connect(db)
                n, = c.execute("SELECT count(*) FROM erlebnis").fetchone()
                self.assertEqual(c.execute("PRAGMA integrity_check").fetchone()[0], "ok")
                c.close()
                self.assertGreaterEqual(n, gespeichert)
                self.assertLessEqual(welt.handlungen - n - verloren, 1, f"Runde {runde}")
                verloren, gespeichert = welt.handlungen - n, n
            s.shutdown()
            s.server_close()
            self.gleich_nach_abbruechen(d, db, gespeichert)
            print(f"\n100 Abbrüche: {welt.handlungen} Handlungen, {gespeichert} gespeichert, {verloren} liefen beim Abbruch noch")


if __name__ == "__main__":
    unittest.main()
