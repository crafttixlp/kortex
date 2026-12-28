"""python pruefen/test_tipps.py"""
import json
import sys
import tempfile
import unittest
from pathlib import Path

HIER = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(HIER), str(HIER / "pruefen")]
from kortex import Gehirn, Schalter             # noqa: E402
from kortex.tipps import FRIST, VERSUCHE, Tipps         # noqa: E402
from post import oeffne                         # noqa: E402
from raetselwelt import Raetselwelt             # noqa: E402

FERN = [("besiegt:ender_dragon", 1)]


def tipp(rat, h="abbauen:x", braucht=None, nr=1):
    return {"handlung": h, "rat": rat, "braucht": braucht or {}, "nr": nr}


def leben(saat, n, tipps="an", tagebuch=None, rat=None, post=None, g=None, welt=None):
    welt = welt or Raetselwelt(saat, braucht=True, unscharf=True)
    neu = g is None
    g = g or Gehirn(welt.hallo(), FERN, saat, Schalter(gedankenstrom="still", tipps=tipps), tagebuch=tagebuch)
    if neu:
        g.wahrnehmen(welt.wahrnehmung())
    f = post(g) if post else None
    spur = []
    for i in range(n):
        if rat:
            rat(i, g, f)
        h, verb, a = g.entscheide()
        e, er = welt.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, welt.wahrnehmung(), er)
        if f:
            f.uhr = lambda: 1e9 + welt.t / 20
            f.nach(h, e["ok"], er)
        spur.append((h, g.warum))
    return spur, g, f, welt


class Kern(unittest.TestCase):
    def test_ohne_tipp_wie_ohne_schalter(self):
        self.assertEqual(leben(5, 250)[0], leben(5, 250, "")[0])

    def test_richtiges_bleibt_falsches_verschwindet(self):
        t = Tipps()
        t.nimm(tipp("braucht", braucht={"hat:a": 2}), 0)
        t.lerne("abbauen:x", {"hat:a": 1}, False, False, 1, False)
        self.assertEqual(t.alle[1]["versuche"], 0)              # noch nicht wie geraten versucht
        t.lerne("abbauen:x", {"hat:a": 2}, True, False, 2, False)
        self.assertEqual((t.alle[1]["stand"], t.herkunft("abbauen:x"), t.herkunft("abbauen:y")), ("geholfen", "tipp", "selbst"))
        t = Tipps()
        t.nimm(tipp("braucht", braucht={"hat:a": 1}), 0)
        for i in range(VERSUCHE):
            t.lerne("abbauen:x", {"hat:a": 1}, False, False, i, False)
        self.assertEqual((t.alle[1]["stand"], t.offen, len(t.neues)), ("widerlegt", {}, 1))

    def test_lass_das_ruht_und_wird_geprueft(self):
        t = Tipps()
        t.nimm(tipp("lass"), 0)
        self.assertTrue(t.ruht("abbauen:x"))
        t.lerne("warten", {}, True, False, 400, True)
        self.assertFalse(t.ruht("abbauen:x"))
        t.lerne("abbauen:x", {}, False, False, 401, False)      # stimmt noch: doppelt so lange
        t.lerne("warten", {}, True, False, 1100, True)
        self.assertTrue(t.ruht("abbauen:x"))
        t.lerne("abbauen:x", {}, True, False, 1300, False)
        self.assertEqual(t.alle[1]["stand"], "widerlegt")

    def test_verfaellt_und_ersetzt(self):
        t = Tipps()
        t.nimm(tipp("braucht", braucht={"hat:a": 1}), 0)
        self.assertFalse(t.nimm(tipp("lass"), 0))               # gleiche Kennung: schon gehört
        t.nimm(tipp("probier", nr=2), 5)
        self.assertEqual(t.alle[1]["stand"], "ersetzt")
        t.lerne("warten", {}, True, False, FRIST + 6, True)
        self.assertEqual(t.alle[2]["stand"], "verfallen")

    def test_hunger_und_gefahr_gehen_vor(self):
        _, g, _, _ = leben(5, 200)
        g.lage["hunger"] = 0.1
        g.w["ich"]["hunger"] = 0.1
        g.rate(tipp("probier", next(h for h in g._moeglich() if h.startswith("abbauen:"))))
        g.entscheide()
        self.assertFalse(g.warum.startswith("tipp"))

    def test_geben_und_unmoegliches_nimmt_er_nicht(self):
        _, g, _, _ = leben(5, 5)
        self.assertFalse(g.rate(tipp("probier", "geben:dirt")))
        self.assertFalse(g.rate(tipp("probier", "zaubern:dirt")))

    def test_neustart_gleiches_leben(self):
        def rat(i, g, _):
            if i in (60, 150):
                g.rate(tipp("braucht" if i == 60 else "lass", "abbauen:ice" if i == 60 else "abbauen:bedrock", {"hat:ladder": 3} if i == 60 else {}, i))
        with tempfile.TemporaryDirectory() as d:
            _, g, _, welt = leben(1002, 300, tagebuch=d + "/a.db", rat=rat)
            neu = Gehirn(welt.hallo(), FERN, 1002, Schalter(gedankenstrom="still", tipps="an"), tagebuch=d + "/a.db")
            self.assertEqual(neu.tipps.alle, g.tipps.alle)
            self.assertTrue(neu.tipps.alle)
            self.assertEqual(neu.entscheide(), g.entscheide())


class Brief(unittest.TestCase):
    def test_liest_erwidert_und_meldet(self):
        with tempfile.TemporaryDirectory() as d:
            brief = {"id": 1, "t": 1e9, "art": "ratlos", "worueber": "frage", "handlung": "abbauen:ice", "wichtig": 0.5, "text": "?"}
            Path(d + "/A.jsonl").write_text(json.dumps(brief) + "\n")
            antworten = Path(d + "/A.antworten.jsonl")

            def rat(i, g, f):
                if i in (3, 6, 9, 12):
                    x = {3: "Das ist halt so.", 6: "du brauchst 3 Leitern", 9: "Gibt anderen spielern dirt", 12: "lass das"}[i]
                    with open(antworten, "a") as a:
                        a.write(json.dumps({"id": 1, "t": 1e9 + i, "text": x}) + "\n")
            def briefe():
                return [x for x in map(json.loads, Path(d + "/A.jsonl").read_text().splitlines()) if x["art"] == "tipp"]
            _, g, f, welt = leben(5, 20, rat=rat, post=lambda g: oeffne(d + "/A.jsonl", g, sag=lambda _: None))
            self.assertTrue(f.an)
            self.assertEqual([x["stand"] for x in briefe()], ["unklar", "gehoert", "geben", "gehoert"])
            self.assertIn("3 Leitern", briefe()[1]["text"])
            leben(5, 10, post=lambda g: oeffne(d + "/A.jsonl", g, sag=lambda _: None), g=g, welt=welt)
            self.assertEqual(len(briefe()), 4)                  # nach Neustart nichts doppelt
            g.tipps._ende(g.tipps.offen["abbauen:ice"], "geholfen")
            f._tipps(1e9)
            self.assertIn("geholfen", briefe()[-1]["text"])

    def test_ohne_schalter_erreicht_ihn_kein_rat(self):
        with tempfile.TemporaryDirectory() as d:
            Path(d + "/A.jsonl").write_text(json.dumps({"id": 1, "t": 1e9, "art": "ratlos", "worueber": "x", "handlung": "abbauen:ice"}) + "\n")
            Path(d + "/A.antworten.jsonl").write_text(json.dumps({"id": 1, "t": 1e9, "text": "lass das"}) + "\n")
            _, _, f, _ = leben(5, 30, tipps="", post=lambda g: oeffne(d + "/A.jsonl", g, sag=lambda _: None))
            self.assertTrue(f.an)
            self.assertNotIn('"tipp"', Path(d + "/A.jsonl").read_text())


if __name__ == "__main__":
    unittest.main()
