"""Verbindet das Sprechen mit der Seite. Läuft im Browser (Pyodide). Ersetzt ist nur der Speicher des Tagebuchs: Zeilen im Browser."""
import json
import sys
import types

if sys.platform == "emscripten":
    sys.modules.setdefault("sqlite3", types.ModuleType("sqlite3"))

from chat import stile                                  # noqa: E402
from kortex import Umgang                               # noqa: E402
from kortex import umgang as _umgang                    # noqa: E402
from leben import Leben, jetzt                          # noqa: E402
from sprechen import antworten                          # noqa: E402
from sprechen.finder import Finder                      # noqa: E402
from sprechen.netz import Netz                          # noqa: E402
from sprechen.plaudern import Plauderer                 # noqa: E402
from sprechen.verstehen import Versteher                # noqa: E402

WER = "Du"


class Zeilen(list):
    """Eine leere Liste ist auch ein Tagebuch."""
    def __bool__(self):
        return True


class Speicher:
    def __init__(self, zeilen):
        self.zeilen = zeilen

    def beginne(self, welt, grundwissen):
        return welt, grundwissen

    def schreibe(self, nr, erlebnis):
        self.zeilen.append(json.dumps(erlebnis, ensure_ascii=False, separators=(",", ":")))

    def alle(self):
        for z in list(self.zeilen):
            yield json.loads(z)

    def loesche(self, passt):
        self.zeilen[:] = [z for z in self.zeilen if not passt(json.loads(z))]


_umgang.Tagebuch = Speicher
p = netz = finder = leben = None


def rufe(name, *a):
    """Einziger Zugang für die Seite: Name und einfache Werte hinein, JSON heraus."""
    global p, netz, finder, leben
    r = None
    if name == "start":
        netz, finder = netz or Netz.lade(), finder or Finder.lade()
        if leben is None or a[1] != leben[0]:
            leben = a[1], Leben(a[1])
        p = Plauderer(Umgang(stile.hallo(), tagebuch=Zeilen(json.loads(a[0]))), versteher=Versteher(netz=netz, finder=finder), gehirn=leben[1].g)
    elif name == "lebe":
        leben[1].lebe(a[0])
        r = {"n": leben[1].n, "fertig": leben[1].n >= Leben.HOECHSTENS, "jetzt": jetzt(p.selbst)}
    elif name == "schreibe":
        r = {"antwort": p.nachricht(WER, a[0]), "gedanken": p.gedanken}
    elif name == "zeilen":
        r = p.k.tagebuch.zeilen
    elif name == "stand":
        r = {"fakten": [antworten.ueber((b, x), q, p.w) for b, x, q in p.fakten(WER)],
             "woerter": [f"{antworten.gross(w)} = {antworten.gross(k)}" for w, (k, _) in p.gelernt.items()]}
    return json.dumps(r, ensure_ascii=False)
