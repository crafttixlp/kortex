"""Grundwissen: Was mehrere Kortexe erlebt haben, wird zum Startwissen für neue. Enthält Regeln und Gefahren, keine Orte.

Zusammenlegen:  python -m kortex.grundwissen neu.wissen leben1.db leben2.db ...
Benutzen:       python -m kortex.steuerung --grundwissen neu.wissen ...   (nur für ein neues Leben)

Die Datei enthält die Erfahrungen selbst. Beim Laden wird daraus neu gelernt, reihum aus jedem Leben.
Immer alle Tagebücher zusammenlegen, nicht alte Wissensdateien: Sonst zählt etwas doppelt.
Grundwissen gilt nur für die Welt, aus der es stammt (Feld "welt" im hallo des Körpers).
"""
import copy
import gzip
import json
import sys
from itertools import zip_longest

from .lernen import lerne
from .neugier import Neugier
from .weltmodell import Weltmodell


class Grundwissen:
    def __init__(self, welt, leben, bekannt, tempo, netze=True):
        """leben: je Kortex eine Liste von Erfahrungen (siehe lernen.py)"""
        self.welt, self.leben, self.tempo = welt, leben, tempo
        self.bekannt = {art: sorted(namen) for art, namen in bekannt.items()}
        self.modell, self.neugier, self.netze = Weltmodell(vergessen=False), Neugier(), None
        if netze:
            try:
                from .netze import WachsendeNetze
                self.netze = WachsendeNetze()
            except ImportError:
                pass
        self.ortsgebunden = set()               # Handlungen, deren Neuheit von der Gegend abhängt
        for runde in zip_longest(*leben):       # reihum, damit kein Leben überwiegt
            for e in runde:
                if e is not None:
                    if e[7]:
                        self.ortsgebunden.add(e[0])
                    lerne(e, self.modell, self.neugier, self.netze)

    @classmethod
    def aus(cls, kortexe, **k):
        """Aus Kortexen, die mitgeschrieben haben (Gehirn.mitschrift)."""
        welten = {g.welt for g in kortexe}
        if len(welten) != 1:
            raise ValueError(f"Nur Leben aus derselben Welt zusammenlegen, nicht {sorted(map(str, welten))}")
        bekannt = {}
        for g in kortexe:
            for art, namen in g.bekannt.items():
                bekannt.setdefault(art, set()).update(namen)
        return cls(welten.pop(), [g.mitschrift for g in kortexe], bekannt, sum(g.tempo for g in kortexe) / len(kortexe), **k)

    def gib_an(self, g):
        """Der neue Kortex g startet mit diesem Wissen."""
        if g.welt != self.welt:
            raise ValueError(f"Grundwissen aus {self.welt!r} passt nicht zu {g.welt!r}")
        g.modell, g.neugier = copy.deepcopy((self.modell, self.neugier))
        g.modell.vergessen = True
        for w in g.modell.wissen.values():      # was fehlschlug, bleibt bekannt, aber entmutigt nur durch eigene Fehlschläge
            w.seit = 0
            if not w.gut:
                w.fehler = 0
                w._auswerten()
        for h in self.ortsgebunden:             # die Gegend ist für den Neuen neu
            g.neugier.neu[h], g.neugier.gesehen[h] = 1.0, set()
        if g.netze and self.netze:
            g.netze = copy.deepcopy(self.netze)
            g.netze.saat = g.saat
        for art, namen in self.bekannt.items():
            g.bekannt.setdefault(art, set()).update(namen)
        g.tempo = self.tempo

    def als_bytes(self):
        d = {"welt": self.welt, "tempo": self.tempo, "bekannt": self.bekannt, "leben": self.leben}
        return gzip.compress(json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode(), mtime=0)

    @classmethod
    def aus_bytes(cls, b, **k):
        return cls(**json.loads(gzip.decompress(b)), **k)


def aus_tagebuechern(pfade):
    from .gehirn import Gehirn, Schalter
    kortexe = []
    for p in pfade:
        g = Gehirn({"faehigkeiten": []}, schalter=Schalter(weltmodell=False, netze=""), tagebuch=p, mitschreiben=True)
        g.tagebuch.zu()
        kortexe.append(g)
    return Grundwissen.aus(kortexe)


if __name__ == "__main__":
    if len(sys.argv) < 3 or len(set(sys.argv[2:])) < len(sys.argv[2:]):
        sys.exit(__doc__)
    w = aus_tagebuechern(sys.argv[2:])
    with open(sys.argv[1], "wb") as f:
        f.write(w.als_bytes())
    print(f"{len(w.leben)} Leben, {sum(map(len, w.leben))} Erfahrungen, {len(w.modell.wissen)} Handlungen bekannt, Welt {w.welt}")
