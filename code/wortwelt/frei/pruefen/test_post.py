"""python pruefen/test_post.py"""
import json
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
from pathlib import Path

HIER = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HIER), str(HIER / "pruefen")]
from kortex import Gehirn, Schalter             # noqa: E402
from post import oeffne                         # noqa: E402
from post.drang import Drang                    # noqa: E402
from uebungswelt import Welt, server                    # noqa: E402

FERN = [("besiegt:ender_dragon", 1)]


def lebe(ordner, saat, schritte, strom="still", name="A", post=True, uhr=None, vorher=None):
    w = Welt(saat)
    g = Gehirn(w.hallo(), FERN, saat, Schalter(gedankenstrom=strom))
    g.wahrnehmen(w.wahrnehmung())
    f = oeffne(f"{ordner}/{name}.jsonl", g, sag=lambda _: None) if post else None
    if f:
        f.uhr = uhr or (lambda: 1e9 + w.t / 20)
    spur = []
    for i in range(schritte):
        h, verb, a = g.entscheide()
        erg, er = w.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, erg, w.wahrnehmung(), er)
        if vorher:
            vorher(i, f)
        if f:
            f.nach(h, erg["ok"], er)
        spur.append(h)
    return spur, f, g


def lies(pfad):
    return [json.loads(z) for z in Path(pfad).read_text("utf-8").splitlines()]


def stand(d):
    return d.gestillt, d.seit, d.erzaehlt, d.zuletzt, d.gelernt


class Post(unittest.TestCase):
    def test_entscheidet_im_spiel_gleich(self):
        for saat in (5, 6):
            with tempfile.TemporaryDirectory() as d:
                self.assertEqual(lebe(d, saat, 500, "", post=False)[0], lebe(d, saat, 500)[0])

    def test_schreibt_und_macht_nach_neustart_gleich_weiter(self):
        with tempfile.TemporaryDirectory() as d:
            _, f, g = lebe(d, 5, 600)
            briefe = lies(d + "/A.jsonl")
            self.assertTrue(briefe)
            self.assertFalse([b for b in briefe if "nicht übersetzen" in b["text"]])
            Path(d + "/A.antworten.jsonl").write_text(json.dumps({"id": 1, "t": briefe[-1]["t"] + 1, "wert": -1}) + "\n")
            f._lies()
            neu = oeffne(d + "/A.jsonl", g, sag=lambda _: None)
            self.assertEqual((neu.id, neu.art), (f.id, f.art))
            self.assertEqual(json.dumps([list(map(str, x.items())) if isinstance(x, dict) else round(x, 9) for x in stand(neu.drang)][2:]),
                             json.dumps([list(map(str, x.items())) if isinstance(x, dict) else round(x, 9) for x in stand(f.drang)][2:]))

    def test_antworten_aendern_nur_das_schreiben(self):
        k = {"art": "tod", "worueber": "tod", "wichtig": 0.7}
        d = Drang()
        self.assertIsNotNone(d.waehle([k], 0))
        for _ in range(5):
            d.reaktion("tod", -1)
        self.assertIsNone(d.waehle([k], 0))
        self.assertIsNotNone(d.waehle([{**k, "art": "geschafft", "wichtig": 0.95}], 0))
        self.assertIsNotNone(d.waehle([k], 9 * 86400))      # irgendwann versucht er es wieder

    def test_kaputte_dateien_halten_nichts_auf(self):
        with tempfile.TemporaryDirectory() as d:
            Path(d + "/A.antworten.jsonl").write_bytes(b'{"id": "x", "t": 1}\n[1]\nkaputt\n\xff\xfe\n{"id": 999, "t": 5, "wert": 1}\n{"id": 1, "t": "a"}\n{"halb')
            Path(d + "/B.jsonl").write_text('{"id": 1, "t": 1}\n')
            _, f, _ = lebe(d, 5, 300)
            self.assertTrue(f.an)

            def sperre(i, f):                   # mitten im Leben geht das Schreiben nicht mehr
                if i == 50:
                    f.pfad = Path(d + "/gibtsnicht/A.jsonl")
            spur, f, _ = lebe(d, 5, 600, name="C", vorher=sperre)
            self.assertEqual(len(spur), 600)
            self.assertFalse(f.an)

    def test_andere_haben_es_schon_erzaehlt(self):
        k = {"art": "tod", "worueber": "tod", "wichtig": 0.7}
        d = Drang()
        d.geschrieben(k, 0, selbst=False)
        self.assertIsNone(d.waehle([k], 1))
        self.assertIsNotNone(d.waehle([k], 86400))

    def steuerung(self, d, schritte, ordner=HIER):
        w = server(Welt(5))
        threading.Thread(target=w.serve_forever, daemon=True).start()
        r = subprocess.run([sys.executable, "-m", "kortex.steuerung", "--port", str(w.server_address[1]), "--tagebuch", d + "/a.db",
                            "--schritte", str(schritte), "--post", d + "/post/A.jsonl"], cwd=ordner, capture_output=True, text=True, timeout=200)
        w.shutdown()
        w.server_close()
        self.assertEqual(r.returncode, 0, r.stderr[-800:])
        return r.stdout

    def test_ueber_die_steuerung(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertIn("schreibt: ", self.steuerung(d, 600))
            self.assertTrue(lies(d + "/post/A.jsonl"))

    def test_lebt_auch_wenn_die_post_fehlt(self):
        with tempfile.TemporaryDirectory() as d:
            shutil.copytree(HIER / "kortex", d + "/kern/kortex")
            aus = self.steuerung(d, 5, d + "/kern")
            self.assertIn("Post aus: ", aus)
            self.assertIn("     4 leben", aus)


if __name__ == "__main__":
    unittest.main()
