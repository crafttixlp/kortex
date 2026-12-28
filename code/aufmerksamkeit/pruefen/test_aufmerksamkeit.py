"""python pruefen/test_aufmerksamkeit.py"""
import random
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex.aufmerksamkeit import Aufmerksamkeit     # noqa: E402
from plotzwelt import Plotzwelt                      # noqa: E402
from uebungswelt import Welt                         # noqa: E402


def test_enge_und_reflex():
    a = Aufmerksamkeit(random.Random(1))
    a.bemerke(list("abcdef"), 0.0, 1.0)
    assert len(a.buehne) == 3
    assert a.bemerke(list("abcdef"), 0.05, 1.0) == "weg"        # Schmerz zieht von Anfang an


def test_lernt_gefahr_und_gewoehnt_sich():
    a = Aufmerksamkeit(random.Random(1))
    for _ in range(60):
        r = a.bemerke(["egal"], 0.0, 1.0)
        a.lerne(r, 0.0, 0.0, 0.0, False)
    assert a.bemerke(["egal"], 0.0, 1.0) is None
    for _ in range(5):
        a.bemerke(["boese"], 0.0, 1.0)
        a.lerne(None, 0.05, 0.4, 0.0, False)
    assert a.bemerke(["boese", "egal"], 0.0, 1.0) == "weg"


def test_tod_lehrt_nichts():
    a = Aufmerksamkeit(random.Random(1))
    a.bemerke(["x"], 0.0, 1.0)
    vor = dict(a.gefahr), dict(a.gesehen), a.offen, a.reflex
    assert a.lerne(None, 0.05, 1.0, 0.0, True) == 0
    assert vor == (a.gefahr, a.gesehen, a.offen, a.reflex)


def test_abbruch_dreht_handlung_zurueck():
    n = 0
    for saat in range(1000, 1030):
        w = Plotzwelt(saat)
        w.naechstes = w.t + 1
        inv = dict(w.inv)
        ort = w.pos
        _, _, ab = w.handle_wach("erkunden", None, lambda s, schmerz, leben: "weg")
        if ab and not w.tode:
            assert w.pos == ort and w.inv == inv and w.t > 0
            n += 1
    assert n > 10


def test_ohne_vorfall_wie_uebungswelt():
    a, b = Plotzwelt(1001), Welt(1001)
    a.naechstes = 10**9
    for f, x in (("abbauen", "log"), ("erkunden", None), ("angeln", None), ("erkunden", None)) * 20:
        assert a.handle_wach(f, x, None)[0] == b.handle(f, x)[0]
    assert a.wahrnehmung() == b.wahrnehmung()


if __name__ == "__main__":
    for k, f in list(globals().items()):
        if k.startswith("test_"):
            f()
            print("ok", k)
