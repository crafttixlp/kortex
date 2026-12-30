"""Schalter: eine Liste für Kern, Steuerung und start.py, und das Tagebuch hält fest, was galt."""
import importlib.util
import io
import os
import sqlite3
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from dataclasses import asdict
from pathlib import Path
from unittest import mock

HIER = Path(__file__).resolve().parent
sys.path[:0] = [str(HIER), str(HIER.parent)]
from kortex import Gehirn, Schalter, schalter, steuerung   # noqa: E402
from kortex.gedaechtnis import Tagebuch         # noqa: E402
from kortex.grundwissen import aus_tagebuechern  # noqa: E402
from kortex.zwischenstand import KERN           # noqa: E402
from uebungswelt import Welt                    # noqa: E402

START = HIER.parents[2] / "pterodactyl" / "start.py"


def lade_start():
    spec = importlib.util.spec_from_file_location("start_zum_pruefen", START)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    m.sag = lambda *_: None
    return m


def wirksam(einstellungen, nr=1):
    """Der ganze Weg: einstellungen.txt, start.py, Kommandozeile, Steuerung -> (Schalter, was lebe sonst bekommt)"""
    k = lade_start().Kortex(nr, 1, einstellungen, "/gibt/es/nicht")
    with mock.patch.dict(os.environ, k.env, clear=True), mock.patch.object(steuerung, "lebe") as lebe, \
            mock.patch.object(steuerung.signal, "signal"), redirect_stdout(io.StringIO()):
        steuerung.main(k.befehl()[3:])
    return lebe.call_args.kwargs["schalter"], lebe.call_args.kwargs


class Liste(unittest.TestCase):
    def test_schalter_md_ist_aktuell(self):
        self.assertEqual((HIER.parent / "SCHALTER.md").read_text("utf-8"), schalter.als_text(), "python kortex/schalter.py")

    def test_jeder_schalter_steht_ganz_in_der_liste(self):
        for name, e in schalter.liste().items():
            self.assertTrue(e.get("was"), f"{name}: mit _s(...) anlegen")
            self.assertIn(e["uebung"], (schalter.BESTANDEN, schalter.VERFEHLT, schalter.OFFEN))
            self.assertIn(e["server"], (schalter.BESTANDEN, schalter.VERFEHLT, schalter.OFFEN))
            self.assertLessEqual(set(e["braucht"]), set(schalter.liste()))
        self.assertIs(Schalter, schalter.Schalter)
        self.assertEqual(Schalter.hand, False)      # gespeicherte Zustände ohne dieses Feld finden den Standard an der Klasse

    def test_wirkungslos(self):
        self.assertEqual(schalter.wirkungslos(Schalter(regeln="an")), ["regeln braucht uebertragen"])
        self.assertEqual([schalter.wirkungslos(schalter.profil(p)) for p in schalter.PROFILE], [[], []])


class Server(unittest.TestCase):
    def test_profil_server(self):
        """Was auf Server 1 seit dem 30.12.2026 wirkt. Ändert sich das hier, dann ändert sich dort das Gehirn."""
        soll = dict(personen=True, rufe=True, folgen=True, benennen=True, tipps="an", gedankenstrom="still", bedrohung=False,
                    langeweile=False, schmerz=0.0, muster=False, begriffe="", mitgefuehl=False)
        self.assertEqual(schalter.profil("server"), Schalter(**soll))
        s, rest = wirksam(schalter.PROFILE["server"])
        self.assertEqual(s, schalter.profil("server"))
        self.assertEqual((rest["spielchat"], bool(rest["post"]), rest["einstellungen"]["BITTEN"]), ("Kortex", True, "ja"))
        self.assertEqual(schalter.profil("server", hand=True), Schalter(**soll, hand=True))
        self.assertEqual(schalter.profil("versuch"), Schalter())

    def test_ohne_einstellungen(self):
        s, _ = wirksam({})
        self.assertEqual(s, Schalter(personen=False, gedankenstrom="", bedrohung=False, langeweile=False, schmerz=0.0, muster=False,
                                     begriffe="", mitgefuehl=False))

    def test_nummern(self):
        e = {"BEDROHUNG": "2, 4", "SCHMERZ": "2", "SICHER": "12", "REGELN": "2", "WERKZEUG": "1,2", "TIPPS": "ja"}
        for nr in (1, 2):
            s, _ = wirksam(e, nr)
            self.assertEqual((s.bedrohung, s.schmerz, s.sicher, s.regeln, s.uebertragen, s.tipps),
                             (True, 200.0, 0, "bewährt", "an", "") if nr == 2 else (False, 0.0, 0, "", "", ""))
            self.assertEqual(s, schalter.aus_einstellungen(e, nr))
            k = lade_start().Kortex(nr, 2, e, "/gibt/es/nicht")
            self.assertEqual((k.env["WERKZEUG_MELDEN"], k.env["EIGENSCHAFTEN"]), ("", "ja") if nr == 2 else ("ja", ""))

    def test_gruppen_erben_keine_schalter(self):
        self.assertLessEqual({"RUFE", "FOLGEN", "BENENNEN", "BITTEN", "ELTERN", "BEDROHUNG", "EXTRA", "MITSCHREIBEN", "GRUNDWISSEN"},
                             schalter.umgebungsnamen())


class ImTagebuch(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.db = d.name + "/leben.db"

    def lebe(self, n, **k):
        w = Welt(3)
        g = Gehirn(w.hallo(), (), 3, Schalter(netze="", **k), self.db, einstellungen={"BITTEN": "ja"})
        g.wahrnehmen(w.wahrnehmung())
        for _ in range(n):
            h, f, a = g.entscheide()
            e, er = w.handle(f, next(iter(a.values()), None))
            g.erlebe(h, e, w.wahrnehmung(), er)
        o = g.tagebuch.starts()
        g.tagebuch.zu()
        return o

    def test_haelt_fest_was_galt(self):
        self.assertEqual(self.lebe(0), [])          # nur aufgemacht
        (ab, wann, d), = self.lebe(5)
        self.assertEqual((ab, d["kern"], d["welt"], d["einstellungen"]), (0, KERN, Welt(3).hallo().get("welt"), {"BITTEN": "ja"}))
        self.assertEqual(d["schalter"], asdict(Schalter(netze="")))
        self.assertEqual(len(self.lebe(5)), 1)      # nichts geändert
        o = self.lebe(5, hand=True)
        self.assertEqual([x[0] for x in o], [0, 10])
        self.assertTrue(o[1][2]["schalter"]["hand"])

    def test_lesen_aendert_nichts(self):
        self.lebe(5)
        aus_tagebuechern([self.db])                 # denkt mit anderen Schaltern, lebt aber nicht weiter
        self.assertEqual(len(self.lebe(0, hand=True)), 1)

    def test_altes_tagebuch(self):
        self.lebe(5)
        with sqlite3.connect(self.db) as db:
            db.execute("DROP TABLE start")
        db.close()
        self.assertEqual(self.lebe(0), [])
        self.assertEqual([x[0] for x in self.lebe(3)], [5])

    def test_vergessen_verschiebt_die_nummern(self):
        self.lebe(5)
        self.lebe(5, hand=True)
        t = Tagebuch(self.db)
        nummern = iter(range(10))
        t.loesche(lambda e: next(nummern) in (1, 2, 7))
        self.assertEqual(([x[0] for x in t.starts()], t.anzahl()), ([0, 3], 7))
        t.zu()


if __name__ == "__main__":
    unittest.main()
