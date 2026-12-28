"""python pruefen/test_not.py"""
import sys
import tempfile
import unittest
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from kortex import Gehirn, Schalter                       # noqa: E402
from kortex.gedaechtnis import Ortsgedaechtnis            # noqa: E402
from kortex.gegend import Gegend                          # noqa: E402
from kortex.planung import Plan                           # noqa: E402
from kortex.weltmodell import Weltmodell                  # noqa: E402

HALLO = {"welt": "probe", "sichtweite": 16, "faehigkeiten": [
    {"name": "nimm", "argumente": [{"name": "x", "art": "block"}]},
    {"name": "iss", "argumente": [{"name": "x", "art": "gegenstand"}], "hilft": ["hunger"]},
    {"name": "baue", "argumente": [{"name": "x", "art": "gegenstand", "werte": ["a", "b", "c"]}]},
    {"name": "tanze", "argumente": []}]}


def sicht(t, bloecke=(), leben=1.0, hunger=1.0, inventar=None, **mehr):
    return {"typ": "wahrnehmung", "t": t, "ich": {"pos": [0, 0, 0], "leben": leben, "hunger": hunger, "dimension": "d"},
            "inventar": inventar or {}, "bloecke": [{"name": b, "pos": [2, 0, 0]} for b in bloecke], "wesen": [], "tageszeit": 0.1, **mehr}


class Test(unittest.TestCase):
    def leben(self, n, wahl, **k):
        g, t = Gehirn(HALLO, saat=1), 0
        g.wahrnehmen(sicht(t, **k))
        for i in range(n):
            h, tot = wahl(i)
            t += 100
            g.erlebe(h, {"ok": False, "grund": "", "t": t}, sicht(t, **k), [{"art": "tod", "daten": {}}] if tot else [])
        return g, t

    def test_tod_mit_wenig_leben_macht_die_handlung_nicht_toedlich(self):
        g, _ = self.leben(1, lambda i: ("nimm:stamm", True), leben=0.08, bloecke=["stamm"])
        self.assertEqual(g.modell.risiko("nimm:stamm", 0.7), 0)
        self.assertEqual(g.modell.wissen["nimm:stamm"].fehler, 0)
        g, _ = self.leben(1, lambda i: ("nimm:stamm", True), leben=1.0, bloecke=["stamm"])
        self.assertEqual(g.modell.risiko("nimm:stamm", 1.0), 1)

    def test_greifbares_wird_versucht_obwohl_aehnliches_nie_ging(self):
        g, t = self.leben(40, lambda i: (f"nimm:erz{i % 20}", False))
        g.wahrnehmen(sicht(t + 1, bloecke=["stamm"]))
        self.assertIn("nimm:stamm", [self.naechstes(g, t + 2 + i, bloecke=["stamm"]) for i in range(5)])

    def naechstes(self, g, t, **k):
        h = g.entscheide()[0]
        g.erlebe(h, {"ok": False, "grund": "", "t": t}, sicht(t, **k))
        return h

    def test_aussichtsloses_ruht(self):
        g, t = Gehirn(HALLO, saat=1), 0
        g.wahrnehmen(sicht(t))
        hs = [self.naechstes(g, i + 1, bloecke=[f"ort{i}"]) for i in range(200)]     # immer neue Orte
        self.assertLess(hs.count("tanze"), 12)

    def test_koerper_sagt_was_nicht_geht(self):
        g = Gehirn(HALLO, saat=1)
        g.wahrnehmen(sicht(0, geht={"baue": ["b"], "tanze": []}))
        hs = {self.naechstes(g, i + 1, geht={"baue": ["b"], "tanze": []}) for i in range(60)}
        self.assertNotIn("tanze", hs)
        self.assertNotIn("baue:a", hs)
        self.assertIn("baue:b", hs)

    def test_hunger_ohne_mittel_probiert_essbares(self):
        g = Gehirn(HALLO, saat=1)
        g.wahrnehmen(sicht(0, hunger=0.2, inventar={"brot": 1}))
        self.assertEqual(g.entscheide()[0], "iss:brot")

    def test_angeschlagen_nicht_aus_neugier_zu_feinden(self):
        hallo = {**HALLO, "faehigkeiten": [{"name": "schlage", "argumente": [{"name": "x", "art": "wesen"}]}, HALLO["faehigkeiten"][3]]}
        for leben, darf in ((1.0, True), (0.5, False)):
            g, taten = Gehirn(hallo, saat=1, schalter=Schalter(scheu=True)), set()
            for i in range(20):
                w = {**sicht(i * 100, leben=leben), "wesen": [{"id": 1, "art": "wolf", "pos": [2, 0, 0], "leben": 1, "feind": True}]}
                if not i:
                    g.wahrnehmen(w)
                h = g.entscheide()[0]
                taten.add(h)
                g.erlebe(h, {"ok": False, "grund": "", "t": i * 100 + 100}, {**w, "t": i * 100 + 100})
            self.assertEqual("schlage:wolf" in taten, darf)

    def test_geht_nicht_endlos_an_einen_leeren_ort(self):
        """Echter Server, 27.12.2026: 831-mal zum selben Ort, das Gesuchte war nie da."""
        hallo = {**HALLO, "faehigkeiten": [{"name": "gehe_zu", "argumente": [{"name": "ort", "art": "ort"}]}, HALLO["faehigkeiten"][3]]}
        g = Gehirn(hallo, saat=1)
        g.wahrnehmen({**sicht(0), "wesen": [{"id": 1, "art": "wolf", "pos": [40, 0, 0], "leben": 1}]})
        g.erlebe("tanze", {"ok": True, "grund": "", "t": 100}, sicht(100))      # außer Sicht, also gemerkt
        self.assertIn(("d", "wolf"), g.orte.orte)
        g.erlebe("gehe_zu:wolf", {"ok": True, "grund": "", "t": 200}, sicht(200))
        self.assertNotIn(("d", "wolf"), g.orte.orte)

    def test_laesst_was_nichts_aendert(self):
        g = Gehirn(HALLO, saat=1)
        g.wahrnehmen(sicht(0))
        for t in range(100, 1000, 100):
            g.erlebe("tanze", {"ok": True, "grund": "", "t": t}, sicht(t))
        self.assertTrue(g._gesperrt("tanze"))
        g.erlebe("tanze", {"ok": True, "grund": "", "t": 1000}, sicht(1000, bloecke=["stamm"]))
        self.assertFalse(g._gesperrt("tanze"))

    def test_was_zufaellig_daneben_steht_ist_nicht_noetig(self):
        """Echter Server, 27.12.2026: "Holz geht nur neben einem Zombie"."""
        for daneben, ohne, noetig in ((2, 2, False), (6, 6, True)):
            g, t = Gehirn(HALLO, saat=1), 0
            for ok, n in ((True, daneben), (False, ohne)):
                for _ in range(n):
                    t += 100
                    vor = sicht(t, bloecke=["stamm", "pilz"] if ok else ["stamm"])
                    g.wahrnehmen(vor)
                    g.erlebe("nimm:stamm", {"ok": ok, "grund": "", "t": t + 50}, {**vor, "t": t + 50, "inventar": {"stamm": t} if ok else {}})
            self.assertEqual("nahe:pilz" in g.modell.wissen["nimm:stamm"].voraus, noetig)

    def test_koerper_nennt_neue_argumente(self):
        g = Gehirn(HALLO, saat=1)
        g.wahrnehmen(sicht(0, geht={"baue": ["a", "neu"]}))
        self.assertIn("baue:neu", list(g._moeglich()))
        g.wahrnehmen(sicht(1, geht={"baue": []}))
        self.assertEqual(list(g._moeglich()).count("baue:neu"), 1)     # merkt es sich
        self.assertEqual(list(g._moeglich()).count("baue:a"), 1)

    def test_koerper_sperrt_auch_schon_gelungenes(self):
        g = Gehirn(HALLO, saat=1)
        g.wahrnehmen(sicht(0))
        for t in range(100, 600, 100):
            g.erlebe("baue:a", {"ok": True, "grund": "", "t": t}, sicht(t, inventar={"a": t // 100}))
        for t in range(600, 2600, 100):
            w = sicht(t, geht={"baue": ["b"]})
            g.wahrnehmen(w)
            h = g.entscheide()[0]
            self.assertNotEqual(h, "baue:a")
            g.erlebe(h, {"ok": False, "grund": "", "t": t + 50}, sicht(t + 50, geht={"baue": ["b"]}))

    def test_ausgeschlossenes_ohne_weg_zum_material(self):
        """Kortex4 versuchte auf dem Server über 1800-mal Rezepte, für die Material fehlte und zu denen er keinen Weg wusste."""
        rezept = {"baue": {x: {"hat": {"seltenes": 1}} for x in "abc"}}
        for streng in (True, False):
            g, t, unmoeglich = Gehirn(HALLO, saat=1, schalter=Schalter(geht_streng=streng)), 0, 0
            lage = dict(leben=0.05, hunger=0.5, geht={"baue": [], "iss": []}, braucht=rezept)
            g.wahrnehmen(sicht(t, **lage))
            for _ in range(60):
                h, verb, _a = g.entscheide()
                unmoeglich += verb in ("baue", "iss")
                t += 40
                g.erlebe(h, {"ok": False, "grund": "", "t": t}, sicht(t, **lage))
            (self.assertEqual if streng else self.assertGreater)(unmoeglich, 0)

    def test_aelterer_koerper_liest_neues_tagebuch(self):
        """Auf dem Server ging der Rückweg auf eine ältere Fassung nicht: Das Tagebuch kannte Fähigkeiten, die ihr fehlten."""
        neuer = {**HALLO, "faehigkeiten": HALLO["faehigkeiten"] + [{"name": "fuelle", "argumente": [{"name": "x", "art": "gegenstand"}]}]}
        with tempfile.TemporaryDirectory() as d:
            for strom in ("an", "still", ""):
                pfad, t = str(Path(d) / f"leben{strom}.db"), 0
                g = Gehirn(neuer, saat=1, tagebuch=pfad, schalter=Schalter(gedankenstrom=strom))
                g.wahrnehmen(sicht(t, bloecke=["stein"], inventar={"a": 1}))
                for i in range(40):
                    t += 100
                    g.erlebe(("fuelle:a", "baue:b", "nimm:stein")[i % 3], {"ok": i % 4 == 0, "grund": "", "t": t},
                             sicht(t, bloecke=["stein"], inventar={"a": 1 + i % 2}))
                alt = Gehirn(HALLO, saat=1, tagebuch=pfad, schalter=Schalter(gedankenstrom=strom))
                self.assertEqual(alt.nr, 40)
                self.assertFalse(any(h.startswith("fuelle") for h in alt.modell.wissen))
                for _ in range(20):
                    h, verb, _a = alt.entscheide()
                    self.assertNotEqual(verb, "fuelle")
                    t += 100
                    alt.erlebe(h, {"ok": False, "grund": "", "t": t}, sicht(t, bloecke=["stein"]))

    def test_gefaehrliche_hoehe(self):
        """Wo es oft stirbt, geht es nicht aus Neugier hin. Die Richtung ist nicht vorgegeben: Hier ist es oben gefährlich."""
        g = Gegend()

        def ich(y):
            return {"ich": {"pos": [0, y, 0], "dimension": "d"}}
        self.assertEqual(g.lust(ich(60)["ich"], "steige"), 1.0)
        for i in range(200):
            g.lerne(ich(60), "warte", ich(60), False)
            g.lerne(ich(60), "steige", ich(80), False)
            g.lerne(ich(80), "warte", ich(80 if i % 5 else 60), not i % 5)
        self.assertLess(g.lust(ich(60)["ich"], "steige"), 0.5)
        self.assertEqual(g.lust(ich(60)["ich"], "warte"), 1.0)
        self.assertLess(g.lust(ich(60)["ich"], "gehe", (0, 85, 0)), 0.5)
        self.assertEqual(g.lust(ich(80)["ich"], "gehe", (0, 60, 0)), 1.0)
        self.assertEqual((g.richtung(ich(60)["ich"]), g.richtung(ich(80)["ich"])), (0, -1))
        for i in range(10):
            g.lerne(ich(80), "sinke", ich(78), False)
        self.assertGreater(g.drang(ich(80)["ich"], "sinke"), 0.2)       # auch kleine Schritte zählen
        self.assertEqual((g.drang(ich(80)["ich"], "steige"), g.drang(ich(60)["ich"], "sinke")), (0, 0))

    def test_faehrte(self):
        """Ein Tier, das weiterlief, ist nicht weg. Ein Block schon. War es am alten Platz und nichts da, vergisst es ihn."""
        for beweglich, bleibt in ((("kuh",), True), ((), False)):
            o = Ortsgedaechtnis()
            o.sieh([("kuh", (0, 0, 0))], (12, 0, 0), "d", 0, 16, beweglich)
            o.sieh([], (12, 0, 0), "d", 1, 16, beweglich)
            self.assertEqual(o.naechster("kuh", "d", (12, 0, 0)) is not None, bleibt)
        o.sieh([("kuh", (0, 0, 0))], (12, 0, 0), "d", 2, 16, ("kuh",))
        o.sieh([("kuh", (9, 0, 0))], (12, 0, 0), "d", 3, 16, ("kuh",))
        self.assertEqual(list(o.orte["d", "kuh"]), [(9, 0, 0)])        # dieselbe Kuh, nicht zwei
        o.sieh([], (5, 0, 0), "d", 4, 16, ("kuh",))
        self.assertIsNone(o.naechster("kuh", "d", (5, 0, 0)))

    def test_erst_hingehen(self):
        """Der Körper meldet nur, was hier geht. Was woanders klappte, bleibt trotzdem planbar: hingehen, dann tun."""
        hallo = {"welt": "w", "faehigkeiten": [{"name": "erkunden", "argumente": []}, {"name": "gehe_zu", "argumente": [{"name": "o", "art": "ort"}]},
                 {"name": "jage", "argumente": [{"name": "x", "art": "wesen"}]}, {"name": "iss", "argumente": [{"name": "x", "art": "gegenstand"}], "hilft": ["hunger"]}]}

        def w(t, x, kuh, inv, hunger, geht):
            return {"t": t, "ich": {"pos": [x, 0, 0], "leben": 1, "hunger": hunger, "dimension": "d"}, "inventar": inv, "bloecke": [],
                    "wesen": [{"id": "k", "art": "kuh", "pos": [kuh, 0, 0], "leben": 1}] if kuh is not None else [],
                    "tageszeit": 0.2, "geht": {"jage": [], "iss": [], **geht}}
        for an in (0.35, False):
            g, t = Gehirn(hallo, saat=1, schalter=Schalter(gedankenstrom="", hingehen=an, faehrte=True)), 0
            for _ in range(3):
                g.wahrnehmen(w(t, 0, 0, {}, 0.3, {"jage": ["kuh"]}))
                g.erlebe("jage:kuh", {"ok": True, "t": t + 50}, w(t + 50, 0, None, {"fleisch": 1}, 0.3, {"iss": ["fleisch"]}), [])
                g.erlebe("iss:fleisch", {"ok": True, "t": t + 90}, w(t + 90, 0, None, {}, 0.6, {}), [])
                t += 100
            g.wahrnehmen(w(t, 100, 110, {}, 0.2, {"jage": ["kuh"]}))
            g.wahrnehmen(w(t + 10, 60, None, {}, 0.2, {}))
            self.assertIsNone(Plan(g.lage, g._optionen()).schritte("hunger"))
            self.assertEqual(Plan(g.lage, g._optionen(hingehen=True)).schritte("hunger"), ["iss:fleisch", "jage:kuh", "gehe_zu:kuh"])
            if an:
                self.assertEqual((g.entscheide()[0], g.bisher), ("gehe_zu:kuh", "hunger"))

    def test_aufwachen_ist_keine_wirkung(self):
        """Nach dem Tod zeigt die Wahrnehmung manchmal noch den alten Zustand. Satt und gesund macht dann das Aufwachen."""
        for an in (True, False):
            g = Gehirn(HALLO, saat=1, schalter=Schalter(gedankenstrom="", erwachen=an))
            t = 0
            for _ in range(4):
                g.wahrnehmen(sicht(t, bloecke=["stein"], inventar={"a": 1}, leben=0.05))
                g.erlebe("nimm:stein", {"ok": False, "grund": "tod", "t": t + 9}, sicht(t + 9, bloecke=["stein"], leben=0.05), [{"art": "tod", "daten": {}}])
                g.erlebe("nimm:stein", {"ok": True, "t": t + 20}, sicht(t + 20, bloecke=["stein"]), [])
                t += 30
            self.assertEqual("leben" in (g.modell.wissen["nimm:stein"].folgen), not an)

    def test_zufall_beim_hinstellen(self):
        """Kortex6 hob beim Hinstellen einen Stamm auf und hielt das Hinstellen danach für den Weg zu Stämmen."""
        def lerne(m, h, delta, mal=1):
            for _ in range(mal):
                m.lerne(h, {"leben": 1, "hunger": 1}, delta, True, 20, 0.0)
        for pruefen in (True, False):
            m = Weltmodell(folge_pruefen=pruefen)
            lerne(m, "hacke:stamm", {"hat:stamm": 1})           # Hacken bringt etwas ein: ein Mal genügt
            self.assertIn("hat:stamm", m.erwarte("hacke:stamm")[1])
            lerne(m, "stelle:kiste", {"hat:kiste": -1}, 6)
            lerne(m, "stelle:brett", {"hat:brett": -1, "hat:stamm": 1})
            self.assertEqual("hat:stamm" in m.erwarte("stelle:brett")[1], not pruefen)
            lerne(m, "stelle:falle", {"hat:falle": -1, "hat:hase": 1})      # ganz Neues glaubt es sofort
            self.assertIn("hat:hase", m.erwarte("stelle:falle")[1])
            lerne(m, "stelle:brett", {"hat:brett": -1, "hat:stamm": 1}, 2)  # wiederholt es sich, stimmt es wohl
            self.assertIn("hat:stamm", m.erwarte("stelle:brett")[1])

    def test_gescheitertes_ruht(self):
        g, t = Gehirn(HALLO, saat=1), 0
        g.wahrnehmen(sicht(t))

        def scheitere(h, ok=False, **k):
            nonlocal t
            t += 100
            g.erlebe(h, {"ok": ok, "grund": "", "t": t}, sicht(t, **k))
        for _ in range(2):
            scheitere("nimm:stein")
        self.assertFalse(g._ruht("nimm:stein"))
        scheitere("nimm:stein")
        self.assertTrue(g._ruht("nimm:stein"))
        scheitere("tanze", True, bloecke=["stein"])             # jetzt ist da, was fehlte
        self.assertFalse(g._ruht("nimm:stein"))
        scheitere("tanze", True)
        self.assertTrue(g._ruht("nimm:stein"))
        for _ in range(9):
            scheitere("tanze", True)
        self.assertFalse(g._ruht("nimm:stein"))                 # nach einer Weile wieder ein Versuch
        scheitere("nimm:stein")
        for _ in range(9):
            scheitere("tanze", True)
        self.assertTrue(g._ruht("nimm:stein"))                  # jedes Mal länger
        scheitere("nimm:stein", True)
        self.assertFalse(g._ruht("nimm:stein"))

    def test_anderer_ort_wenn_der_weg_scheitert(self):
        o = Ortsgedaechtnis()
        o.sieh([("bank", (5, 0, 0)), ("bank", (9, 0, 0))], (0, 0, 0), "d", 0, 16)
        self.assertEqual(o.naechster("bank", "d", (0, 0, 0)), (5, 0, 0))
        o.meide["d", "bank", (5, 0, 0)] = 2, 10
        self.assertEqual(o.naechster("bank", "d", (0, 0, 0)), (9, 0, 0))
        o.nr = 10
        self.assertEqual(o.naechster("bank", "d", (0, 0, 0)), (5, 0, 0))

    def test_von_wo_es_heimkommt(self):
        ich = lambda y: {"ich": {"pos": [0, y, 0], "dimension": "overworld"}}
        for an in (True, False):
            g = Gegend(an)
            self.assertEqual(g.lust(ich(70)["ich"], "gehe_zu:stein", (0, -20, 0)), 1)
            for _ in range(4):              # Falle: unten lange sicher, aber es kommt nur durch den Tod heraus
                g.lerne(ich(70), "gehe_zu:stein", ich(-20), False)
                for _ in range(80):
                    g.lerne(ich(-20), "graben", ich(-20), False)
                g.lerne(ich(-20), "graben", ich(70), True)
                g.lerne(ich(70), "gehe_zu:kuh", ich(20), False)     # und von hier kommt es immer heim
                g.lerne(ich(20), "gehe_zu:kuh", ich(70), False)
            ohne, falle, heil = (g.lust(ich(70)["ich"], "gehe_zu:x", (0, y, 0)) for y in (70, -20, 20))
            self.assertEqual((ohne, heil), (1, 1))
            self.assertEqual(falle < 0.3, an)
            self.assertEqual(g.lust(ich(-20)["ich"], "gehe_zu:x", (0, 70, 0)), 1)      # hinauf darf es immer


if __name__ == "__main__":
    unittest.main()
