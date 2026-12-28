"""Prüft ballast.py: hergeben nur bei wenig Platz, das Unnützeste zuerst, nie Essen, nichts daraus lernen.  python pruefen/test_ballast.py"""
import sys
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter             # noqa: E402
from messen import FERN                         # noqa: E402
from werkwelt import Werkwelt                   # noqa: E402

HALLO = {"welt": "t", "sichtweite": 16, "faehigkeiten": [
    {"name": "erkunden", "argumente": []},
    {"name": "essen", "argumente": [{"name": "gegenstand", "art": "gegenstand"}], "hilft": ["hunger"]},
    {"name": "bauen", "argumente": [{"name": "gegenstand", "art": "gegenstand"}]},
    {"name": "lassen", "argumente": [{"name": "gegenstand", "art": "gegenstand"}], "hilft": ["platz"]}]}
BRAUCHT = {"bauen": {"barren": {"hat": {"erz": 1}}, "hacke": {"hat": {"barren": 3}}, "ding": {"hat": {"holz": 2}}}}


def lage(t, inv, angebot, essen=()):
    return {"t": t, "ich": {"pos": [0, 0, 0], "leben": 1.0, "hunger": 0.9, "dimension": "d"}, "inventar": inv, "bloecke": [], "wesen": [],
            "geht": {"lassen": list(angebot), "essen": list(essen), "bauen": []}, "braucht": BRAUCHT}


def neu(**k):
    return Gehirn(HALLO, [("besiegt:x", 1)], 1, Schalter(gedankenstrom="", **k))


def test_unnuetzes_zuerst():
    inv = {"erz": 1, "knopf": 5, "holz": 1, "brot": 1}
    g, t = neu(), -99
    for x in ("barren", "ding", "barren", "ding"):      # Bauen bringt ein, was man baut
        g.wahrnehmen(lage(t, {"erz": 9, "holz": 9}, ()))
        g.erlebe("bauen:" + x, {"ok": True}, lage(t + 1, {"erz": 9, "holz": 9, x: 1}, ()))
        t += 9
    g.wahrnehmen(lage(0, inv, inv, ["brot"]))
    assert g.entscheide() == ("lassen:knopf", "lassen", {"gegenstand": "knopf"})
    ohne = {k: n for k, n in inv.items() if k != "knopf"}
    g.wahrnehmen(lage(1, ohne, ohne, ["brot"]))
    assert g.entscheide()[0] == "lassen:holz"   # Erz führt weiter (Barren, Hacke), Holz nur zu einem Ding
    g.wahrnehmen(lage(2, {"brot": 1}, ["brot"], ["brot"]))
    assert g.entscheide()[1] != "lassen"        # Essen behält es


def test_nur_wenn_es_eng_ist():
    inv = {"knopf": 5}
    for g, angebot in ((neu(), ()), (neu(ballast=False), inv)):
        for t in range(40):                     # auch nicht aus Neugier
            g.wahrnehmen(lage(t, inv, angebot))
            h, verb, _ = g.entscheide()
            assert verb != "lassen"
            g.erlebe(h, {"ok": False}, lage(t + 1, inv, angebot))


def test_lernt_nichts_daraus():
    """Hebt es dabei etwas auf, hält es Hergeben nicht für eine Quelle. Hergegebenes sammelt es nicht gleich wieder."""
    g = neu()
    g.wahrnehmen(lage(0, {"knopf": 5}, ["knopf"]))
    g.erlebe("lassen:knopf", {"ok": True}, lage(20, {"holz": 3}, ["holz"]))
    assert not any(h.startswith("lassen") for h in g.modell.wissen) and g.hergegeben == {"knopf"}
    g.erlebe("erkunden", {"ok": False}, lage(40, {}, ()), [{"art": "tod", "daten": {}}])
    assert not g.hergegeben


def folge(welt, schalter):
    g, liste = Gehirn(welt.hallo(), FERN, 5, schalter), []
    g.wahrnehmen(welt.wahrnehmung())
    while welt.t < 24000:
        h, verb, a = g.entscheide()
        e, er = welt.handle(verb, next(iter(a.values()), None))
        liste.append(h)
        g.erlebe(h, e, welt.wahrnehmung(), er)
    return liste


def test_ohne_meldung_unveraendert():
    a, b = (folge(Werkwelt(1003, braucht=True, unscharf=True, kram=40), Schalter(gedankenstrom="", ballast=x)) for x in (True, False))
    assert a == b


def test_welt_nur_bei_wenig_platz():
    w = Werkwelt(1004, braucht=True, unscharf=True, kram=40, enge=True)
    g, mal = Gehirn(w.hallo(), FERN, 1004, Schalter(gedankenstrom="")), 0
    g.wahrnehmen(w.wahrnehmung())
    while w.t < 72000:
        h, verb, a = g.entscheide()
        if verb == "wegwerfen":
            mal += 1
            assert w._belegt() >= 34
        e, er = w.handle(verb, next(iter(a.values()), None))
        g.erlebe(h, e, w.wahrnehmung(), er)
    assert mal and not getattr(w, "verloren", 0)


if __name__ == "__main__":
    for name, f in list(globals().items()):
        if name.startswith("test_"):
            f()
            print("ok", name)
