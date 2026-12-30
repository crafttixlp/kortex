"""Prüft, dass Sätze über andere nicht beim Sprecher landen (sprechen/wer.py). python pruefen/test_wer.py"""
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).parent.parent))
from chat import stile                           # noqa: E402
from kortex.umgang import Umgang                 # noqa: E402
from sprechen.plaudern import Plauderer          # noqa: E402
from sprechen.rueckfrage import Antwort          # noqa: E402
from sprechen.wer import Wer, stuecke            # noqa: E402
from sprechen.woerter import Woerter             # noqa: E402

ORT = "Mein Bruder wohnt in Graz."


class Fest:
    """Statt des Netzes: feste Fakten je Satz, damit der Test nur das Merken und Antworten prüft"""
    AB = 0.7

    def __init__(self, **saetze):
        self.s = saetze

    def fakten(self, text, ab=None, davor=""):
        f = self.s.get(text.split()[-1].strip(".").lower(), [])
        return [(*x, 1.0) for x in f if x[0] == "ich" or x[0] in (davor + text).lower()]


def test_stuecke():
    assert [x[0] for x in stuecke("Anna sagt, er mag's nicht.")] == ["anna", "sagt", ",", "er", "mag's", "nicht", "."]


def test_merken():
    u = Umgang(stile.hallo())
    p = Plauderer(u, wer=Fest(graz=[("bruder", "wohnt", "graz")], linz=[("bruder", "wohnt", "linz")], wien=[("ich", "wohnt", "wien")]))
    p.nachricht("le", ORT)
    assert not p.fakten("le") and [f[:3] for f in p.ueber_andere("le")] == [("bruder", "wohnt", "graz")]
    assert "Graz" in p.nachricht("le", "Wo wohnt mein Bruder?")
    p.nachricht("le", "Er wohnt jetzt in Linz.")
    assert [f[:3] for f in p.ueber_andere("le")] == [("bruder", "wohnt", "linz")]      # umgezogen, "er" ist der Bruder
    p.nachricht("le", "Ich wohne in Wien.")
    assert [f[:2] for f in p.fakten("le")] == [("wohnt", "wien")]
    assert not p.ueber_andere("ada") and "Linz" not in p.nachricht("ada", "Wo wohnt mein Bruder?")
    p = Plauderer(Umgang(stile.hallo()), wer=Fest(linz=[("bruder", "wohnt", "linz")]))
    p.nachricht("le", "Er wohnt jetzt in Linz.")
    assert not p.ueber_andere("le") and not p.fakten("le")                             # wer ist "er"?


def test_mit_zurufen():
    p = Plauderer(Umgang(stile.hallo()), ansagen=True, zurufe=True, hilfe=True,
                  wer=Fest(graz=[("bruder", "wohnt", "graz")], linz=[("bruder", "wohnt", "linz")]))
    p.nachricht("le", ORT)
    p.nachricht("le", "Wo wohnt mein Bruder?")
    p.nachricht("le", "Er wohnt jetzt in Linz.")                                        # keine Bemerkung zu seinem Satz
    assert [f[:3] for f in p.ueber_andere("le")] == [("bruder", "wohnt", "linz")]
    p.nachricht("le", "Und du?")
    assert p.gedanken[0].startswith("Zuruf"), p.gedanken


class Unsicher:
    """Netz mit fester Sicherheit, merkt sich, was es lernen soll"""
    AB, FRAGT = 0.7, 0.5

    def __init__(self, saetze):
        self.s, self.gelernt = saetze, []

    def fakten(self, text, ab=None, davor=""):
        return [f for f in self.s.get(text.lower().strip(" ."), []) if f[3] >= (ab or self.AB)]

    def lerne(self, *a):
        self.gelernt.append(a)


class Leser:
    def deute(self, antwort, f, satz):
        return {"ja": ("ja", None), "ne mein vater": ("nein", ("vater", *f[1:])), "nein": ("nein", None), "ja und mein bruder mag pizza": ("ja", None)}.get(antwort)


def rueck(**mehr):
    n = Unsicher({"mein bruder wohnt in graz": [("bruder", "wohnt", "graz", 0.6)], "mein vater wohnt in graz": [("vater", "wohnt", "graz", 0.9)],
                  "er mag pizza": [("er", "mag", "pizza", 0.9)], "mein bruder mag pizza": [("bruder", "mag", "pizza", 0.9)], "ich wohne in wien": [("ich", "wohnt", "wien", 0.9)]})
    p = Plauderer(Umgang(stile.hallo()), wer=n, **mehr)
    p.rueck, p.antwort_netz = n, Leser()
    return n, p


def wissen(p):
    return [f[:3] for f in p.ueber_andere("le")]


def test_rueckfrage():
    for mehr in ({}, dict(ansagen=True, zurufe=True, hilfe=True)):
        for antwort, soll in (("ja", [("bruder", "wohnt", "graz")]), ("ne mein vater", [("vater", "wohnt", "graz")]), ("nein", [])):
            n, p = rueck(**mehr)
            a = p.nachricht("le", ORT)
            assert a == "Stimmt das: Dein Bruder wohnt in Graz?" and not wissen(p), a
            assert "?" not in p.nachricht("le", antwort) and wissen(p) == soll, (antwort, wissen(p))
            assert len(n.gelernt) == 1 and n.gelernt[0][3] == (soll[0] if soll else None)
            assert "Stimmt das" not in p.nachricht("le", ORT)               # nicht zweimal dasselbe


def test_ja_mit_mehr():
    _, p = rueck()
    p.nachricht("le", ORT)
    p.nachricht("le", "ja und mein bruder mag pizza")
    assert wissen(p) == [("bruder", "wohnt", "graz"), ("bruder", "mag", "pizza")], wissen(p)


def test_keine_antwort():
    _, p = rueck()
    p.nachricht("le", ORT)
    p.nachricht("le", "Ich wohne in Wien.")
    assert not wissen(p) and p.fakten("le")[0][:2] == ("wohnt", "wien")
    _, p = rueck()
    p.nachricht("le", ORT)
    p.nachricht("ada", "ja")                                                # jemand anderer
    assert not wissen(p)


def test_nein_loescht():
    _, p = rueck()
    p.k.empfange({"typ": "wissen", "wer": "le", "thema": "von:bruder:wohnt:graz", "wert": ORT})
    p.nachricht("le", ORT)
    p.nachricht("le", "ne mein vater")
    assert wissen(p) == [("vater", "wohnt", "graz")], wissen(p)


def test_antworten_lesen():
    if not (w := Wer.lade(Woerter())) or not (a := Antwort.lade(w)):
        return print("ohne numpy oder rueckfrage.npz: Netz nicht geprüft")
    f, s = ("bruder", "wohnt", "graz"), "mein bruder wohnt in graz"
    assert a.deute("jo", f, s) == ("ja", None) and a.deute("nein", f, s) == ("nein", None)
    assert a.deute("ne mein vater", f, s) == ("nein", ("vater", "wohnt", "graz"))
    assert a.deute("nein in linz", f, s) == ("nein", ("bruder", "wohnt", "linz"))
    assert a.deute("was machst du gerade", f, s) is None and a.deute("", f, s) is None


def test_neustart():
    if not (w := Wer.lade(Woerter())) or not Antwort.lade(w):
        return
    with TemporaryDirectory() as d:
        for i in range(2):
            p = Plauderer(Umgang(stile.hallo(), tagebuch=d + "/a.db"), wer=Wer.lade(Woerter()), rueck=True)
            if not i:
                p.unsicher = ("bruder", "wohnt", "graz"), "mein bruder wohnt in graz", ""
                p._frage_nach("le", False)
                p.nachricht("le", "jo")
            assert len(p.rueck.antworten) == 1 and wissen(p) == [("bruder", "wohnt", "graz")]


def test_netz():
    w = Wer.lade(Woerter())
    if not w or not w.netze:
        return print("ohne numpy oder wer.npz: Netz nicht geprüft")
    assert [f[:3] for f in w.fakten(ORT)] == [("bruder", "wohnt", "graz")]
    assert [f[:3] for f in w.fakten("Ich wohne in Graz.")] == [("ich", "wohnt", "graz")]
    assert w.fakten("") == []
    assert [f[:3] for f in w.fakten("Er mag keine Pilze.", davor=ORT)] == [("bruder", "mag_nicht", "pilze")]


if __name__ == "__main__":
    for name, f in list(globals().items()):
        if name.startswith("test_"):
            f()
            print("ok", name)
