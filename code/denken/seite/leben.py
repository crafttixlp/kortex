"""Ein Leben in der Übungswelt neben dem Gespräch. Gemerkt werden nur Saat und Schrittzahl, beim Start wird es nachgespielt.

Dafür müssen Läufe gleich sein: PYTHONHASHSEED=0. Benutzt von der Seite (denken/seite) und vom Paket für zu Hause (lokal).
"""
import json

from kortex import Gehirn, Schalter
from kortex import gehirn as _gehirn
from uebungswelt import Welt


class Erlebtes(list):
    """Tagebuch des Lebens, nur im Arbeitsspeicher. Beim Laden wird das Leben mit derselben Saat noch einmal durchlaufen."""
    def __init__(self, _=None):
        super().__init__()

    def __bool__(self):
        return True

    def beginne(self, welt, grundwissen):
        return welt, grundwissen

    def schreibe(self, nr, e):
        self.append(json.loads(json.dumps(e)))

    def alle(self):
        return iter(list(self))

    def ab(self, nr):
        return self[nr:]


class Leben:
    HOECHSTENS = 1000               # so lang, dass das Durchlaufen beim Laden erträglich bleibt

    def __init__(self, saat):
        self.welt, self.n = Welt(saat, unscharf=True), 0
        self.g = Gehirn(self.welt.hallo(), [("besiegt:ender_dragon", 1)], saat, Schalter(netze="", vorsicht=False, begriffe="", muster=False), tagebuch="im Speicher")
        self.g.wahrnehmen(self.welt.wahrnehmung())

    def lebe(self, n):
        for _ in range(min(n, self.HOECHSTENS - self.n)):
            h, verb, a = self.g.entscheide()
            erg, er = self.welt.handle(verb, next(iter(a.values()), None))
            self.g.erlebe(h, erg, self.welt.wahrnehmung(), er)
            self.n += 1


_gehirn.Tagebuch = Erlebtes


def jetzt(s):
    """Die letzte Handlung als Satz für die Zeile oben"""
    s.lies()
    if not s.lauf:
        return ""
    x = s.lauf[-1]
    return s.tun(x["h"], True) if x["ok"] else f"wollte {s.tun(x['h'])}, hat nicht geklappt"
