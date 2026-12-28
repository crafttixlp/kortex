"""python pruefen/test_frueh.py"""
import sys
import unittest
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent.parent)]
from kortex.bewaehrt import Bewaehrt            # noqa: E402
from kortex.frueh import Frueh                  # noqa: E402

EIGEN = {**{f"holz{i}": {"stoff": "holz", "haerte": 2} for i in range(4)}, **{f"stein{i}": {"stoff": "stein", "haerte": 1 + i} for i in range(8)}}


def sieht(u, faelle):
    u.sieh(EIGEN)
    for d, y in faelle:
        u.lage = {f"nahe:{d}": 1}
        u.beobachte(f"abbauen:{d}", u.lage, y)
    return u


class Test(unittest.TestCase):
    FAELLE = [("holz0", True), ("holz1", True)] + [(f"stein{i}", False) for i in range(5)]

    def test_spricht_frueher(self):
        u, b = sieht(Frueh(), self.FAELLE), sieht(Bewaehrt(), self.FAELLE)
        self.assertIsNone(b.sagt("abbauen:holz2", "gelingen"))
        self.assertTrue(u.sagt("abbauen:holz2", "gelingen").sagt)
        self.assertFalse(u.sagt("abbauen:stein6", "gelingen").sagt)

    def test_schweigt_ohne_zusammenhang(self):
        u = sieht(Frueh(), [("holz0", True), ("holz1", False), ("stein0", True), ("stein1", False), ("stein2", True), ("stein3", False)])
        self.assertIsNone(u.sagt("abbauen:holz2", "gelingen"))

    def test_schweigt_ohne_gegenbeispiel(self):
        u = sieht(Frueh(), [(f"stein{i}", False) for i in range(6)])
        self.assertIsNone(u.sagt("abbauen:holz2", "gelingen"))

    def test_nein_gilt_nicht_fuer_unbekanntes_werkzeug(self):
        u = sieht(Frueh(), self.FAELLE)
        u.sieh({"hacke": {"werkzeug": "stein", "tempo": 2}})
        self.assertIsNone(u.sagt("abbauen:stein6", "gelingen", {"hacke"}))


if __name__ == "__main__":
    unittest.main()
