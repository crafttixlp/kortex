"""Zwischenstände: Der nächste Start geht schneller, ändert aber nichts. python pruefen/test_zwischenstand.py"""
import hashlib
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from chat import stile                          # noqa: E402
from kortex import Gehirn, Schalter, Umgang     # noqa: E402
from kortex import zwischenstand as z           # noqa: E402
from personenwelt import Personenwelt           # noqa: E402
from uebungswelt import Welt, server            # noqa: E402

FERN = [("besiegt:ender_dragon", 1)]
SERVER = dict(mitgefuehl=True, rufe=True, folgen=True, benennen=True, uebertragen="an", regeln="bewährt", gedankenstrom="still",
              schmerz=0.0, langeweile=False, muster=False, begriffe="")
AN = {"standard": {}, "server": SERVER, "hand": {**SERVER, "hand": True, "tipps": "an", "sicher": 2400}}


def welt(saat):
    return Personenwelt(saat, instinkt=True, unscharf=True, hunger=1, karg=False)


def lebe(g, w, n, taten=None):
    spur = []
    g.wahrnehmen(w.wahrnehmung())
    for _ in range(n):
        h, verb, a = g.entscheide()
        spur.append((h, g.warum))
        tat = verb, a if verb == "geben" else next(iter(a.values()), None)
        if taten is not None:
            taten.append(tat)
        e, er = w.handle(*tat)
        g.erlebe(h, e, w.wahrnehmung(), er)
    return spur


def leben(pfad, name, n, dann=0, zwischenstand=True):
    """In einem eigenen Programm, wie nach einem echten Neustart. dann: so viele Entscheidungen nach dem Laden
    -> (Zustand gleich nach dem Laden, Summe über die Entscheidungen)"""
    w, taten = welt(1000), Path(pfad + ".taten")
    if dann:                                    # bringt die Welt dorthin, wo er aufhörte
        for tat in json.loads(taten.read_text()):
            w.handle(*tat)
    g = Gehirn(w.hallo(), FERN, 1000, Schalter(**AN[name]), pfad, zwischenstand=zwischenstand)
    if not dann:
        liste = []
        lebe(g, w, n, liste)
        taten.write_text(json.dumps(liste))
        g.beende()
        return
    nr, wissen = g.nr, sorted((h, x.p_ok, x.dauer, sorted(x.voraus.items())) for h, x in g.modell.wissen.items())
    print(json.dumps([nr, hashlib.sha256(repr(wissen).encode()).hexdigest(), hashlib.sha256(repr(lebe(g, w, dann)).encode()).hexdigest()]))


def programm(*args):
    p = subprocess.run([sys.executable, "-c", "import sys; sys.path[:0] = [sys.argv[1]]; from test_zwischenstand import leben; "
                        "leben(*eval(sys.argv[2]))", str(HIER), repr(args)], capture_output=True, text=True,
                       env={**os.environ, "PYTHONHASHSEED": "0"})
    if p.returncode:
        raise AssertionError(p.stderr)
    return p.stdout


class Test(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.db = os.path.join(t.name, "leben.db")

    def kurz(self, n=0, **k):
        """Ein kleines Leben in diesem Programm"""
        w = Welt(3)
        g = Gehirn(w.hallo(), FERN, k.pop("saat", 3), Schalter(**{"netze": "", **k}), self.db, zwischenstand=True)
        self.addCleanup(g.tagebuch.zu)
        if n:
            lebe(g, w, n)
        return g

    def namen(self):
        return [n for n, _ in z.dateien(self.db)]

    def test_gleiche_500_entscheidungen_wie_beim_vollen_nachspielen(self):
        def pruefe(name):
            db = f"{self.db}.{name}"
            programm(db, name, 1230)
            staende = z.dateien(db)
            os.unlink(staende[0][1])                # als wäre er hart beendet worden: 230 fehlen dem Zwischenstand
            kopie = db + "-voll"
            for p in (db, db + ".taten"):
                shutil.copy(p, p.replace(db, kopie))
            return [n for n, _ in staende], programm(db, name, 0, 500), programm(kopie, name, 0, 500, False), z.dateien(kopie)
        with ThreadPoolExecutor() as pool:
            for name, (staende, mit, voll, neben) in zip(AN, pool.map(pruefe, AN)):
                with self.subTest(name):
                    self.assertEqual(staende, [1230, 1000])
                    self.assertIn("1000 Handlungen geladen, 230 nachgespielt", mit)
                    self.assertEqual(json.loads(mit.splitlines()[-1]), json.loads(voll))
                    self.assertEqual(neben, [])     # ohne den Schalter entsteht nichts neben dem Tagebuch

    def test_nur_die_letzten_zwei_bleiben(self):
        g = self.kurz(1600)
        self.assertEqual(self.namen(), [1500, 1000])
        g.beende()
        g.beende()
        self.assertEqual(self.namen(), [1600, 1500])

    def geladen(self, **k):
        neu = self.kurz(**k)
        self.assertEqual(neu.nr, 600)
        self.assertEqual(self.namen()[0], 600)              # danach ist wieder ein guter da
        return neu

    def test_kaputte_und_fremde_dateien_stoeren_nicht(self):
        g = self.kurz(600)
        g.beende()
        (_, neu), (_, alt) = z.dateien(self.db)
        gut, wissen = Path(neu).read_bytes(), {h: w.p_ok for h, w in g.modell.wissen.items()}
        kopf, _, inhalt = gut.partition(b"\n")
        boese = b"cos\nsystem\n(S'touch " + self.db.encode() + b".boese'\ntR."
        gefaelscht = json.dumps({**json.loads(kopf), "inhalt": hashlib.sha256(boese).hexdigest()}).encode()
        for name, b in {"leer": b"", "halb": gut[:len(gut) // 2], "verdreht": gut[:-9] + bytes([gut[-9] ^ 1]) + gut[-8:],
                        "müll": b"\xff\x00" * 99, "fremder Code": gefaelscht + b"\n" + boese}.items():
            for auch_alt in (False, True):
                with self.subTest(name, auch_alt=auch_alt):
                    Path(neu).write_bytes(b)
                    if auch_alt:
                        Path(alt).write_bytes(b)
                    self.assertEqual({h: w.p_ok for h, w in self.geladen().modell.wissen.items()}, wissen)
                    self.assertFalse(os.path.exists(self.db + ".boese"))

    def test_passt_nur_zu_gleichem_kern_schaltern_und_tagebuch(self):
        self.kurz(600).beende()

        def gilt(**k):
            w = Welt(3)
            g = Gehirn(w.hallo(), FERN, k.pop("saat", 3), Schalter(**{"netze": "", **k}), self.db)
            self.addCleanup(g.tagebuch.zu)
            stand = z.Zwischenstand(g.tagebuch, {"hallo": w.hallo(), "saat": g.saat, "fernziele": g.fernziele, "zwischenziele": [],
                                                 "mitschreiben": False}, g.s)
            return stand.lade(g)
        self.assertTrue(gilt())
        self.assertFalse(gilt(ruhen=False))
        self.assertFalse(gilt(saat=4))
        kern, z.KERN = z.KERN, "anders"
        try:
            self.assertFalse(gilt())
        finally:
            z.KERN = kern
        g = self.kurz()
        g.tagebuch.db.execute("UPDATE erlebnis SET daten = daten || ' ' WHERE nr IN (499, 599)")      # ein anderes Leben
        g.tagebuch.db.commit()
        self.assertFalse(gilt())
        g.tagebuch.db.execute("DELETE FROM erlebnis WHERE nr >= 400")       # eine ältere Sicherung
        g.tagebuch.db.commit()
        self.assertFalse(gilt())

    def test_vergessen_loescht_alle_zwischenstaende(self):
        g = self.kurz(600)
        Path(z._nebendatei(self.db)).write_bytes(b"halb geschrieben")
        fremd = Path(self.db.replace("leben.db", "leben2.db") + ".500" + z.ENDUNG)
        fremd.write_bytes(b"")
        g.tagebuch.loesche(lambda e: e["handlung"].startswith("gehe_zu"))
        self.assertEqual(sorted(p.name for p in Path(self.db).parent.glob("*zwischenstand*")), [fremd.name])
        lebe_weiter = g.zwischenstand
        g.beende()                              # im Doppel steckt noch das Alte: Es darf nicht wieder auf die Platte
        self.assertEqual(self.namen(), [])
        self.assertIsNone(lebe_weiter.doppel)

    def test_umgang_vergiss_loescht_sie_auch(self):
        u = Umgang(stile.hallo(), tagebuch=self.db)
        self.addCleanup(u.tagebuch.zu)
        u.empfange({"typ": "text", "wer": "Alex", "text": "hallo"})
        Path(f"{self.db}.1{z.ENDUNG}").write_bytes(b"Alex")
        u.empfange({"typ": "vergiss", "wer": "Alex"})
        self.assertEqual(self.namen(), [])

    def test_volle_platte_haelt_das_leben_nicht_an(self):
        g = self.kurz(400)
        echt, os.replace = os.replace, lambda *a: (_ for _ in ()).throw(OSError("voll"))
        try:
            lebe(g, Welt(3), 200)
        finally:
            os.replace = echt
        self.assertEqual(g.nr, 600)
        self.geladen()

    def test_steuerung_sichert_beim_beenden(self):
        s = server(Welt(5))
        threading.Thread(target=s.serve_forever, daemon=True).start()
        self.addCleanup(s.server_close)
        self.addCleanup(s.shutdown)
        p = subprocess.Popen([sys.executable, "-m", "kortex.steuerung", "--port", str(s.server_address[1]), "--tagebuch", self.db],
                             cwd=HIER.parent, stdout=subprocess.DEVNULL)
        bis = time.time() + 20
        while 0 not in self.namen() and time.time() < bis:
            time.sleep(0.05)
        time.sleep(0.7)
        p.send_signal(signal.SIGTERM)
        self.assertEqual(p.wait(20), 0)
        import sqlite3
        d = sqlite3.connect(self.db)
        n, = d.execute("SELECT count(*) FROM erlebnis").fetchone()
        d.close()
        self.assertGreater(n, 0)
        self.assertEqual(self.namen()[0], n)


if __name__ == "__main__":
    unittest.main()
