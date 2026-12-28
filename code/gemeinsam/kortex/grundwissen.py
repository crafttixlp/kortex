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
from .oeffner import Beobachtung, Oeffner, aus_sichten, lege_zusammen
from .weltmodell import SPUERBAR, Weltmodell


class Grundwissen:
    def __init__(self, welt, leben, bekannt, tempo, netze=True, gesehen=None, bedarf=None, varianten=None):
        """leben: je Kortex eine Liste von Erfahrungen (siehe lernen.py)
        gesehen: {handlung: [offen, auf, zu, wechsel]} (siehe oeffner.py), bedarf: gemeldete Rezepte, varianten: alle je gemeldeten"""
        self.welt, self.leben, self.tempo = welt, leben, tempo
        self.bekannt = {art: sorted(namen) for art, namen in bekannt.items()}
        self.mit_netzen, self.gesehen, self.bedarf = netze, gesehen or {}, bedarf or {}
        self.varianten = varianten or {h: [b] for h, b in self.bedarf.items()}
        self._lerne({"tod_zaehlt": False}, True)      # wie ein neuer Kortex mit den üblichen Schaltern

    def _lerne(self, einstellungen, oeffner):
        """einstellungen: wie das Weltmodell lernen soll. Sie gehören dem Kortex, der das Wissen bekommt.
        oeffner: ob er auch aus dem Beobachteten lernt"""
        self.mit_oeffner = oeffner
        self.modell, self.neugier, self.netze = Weltmodell(vergessen=False, **einstellungen), Neugier(), None
        if oeffner and self.gesehen:
            fall = {}
            for h, teile in self.gesehen.items():
                b = fall[h] = Beobachtung()
                b.offen, b.auf, b.zu, b.wechsel = copy.deepcopy(teile)
            self.modell.oeffner = Oeffner(fall)
        if self.mit_netzen:
            try:
                from .netze import WachsendeNetze
                self.netze = WachsendeNetze()
            except ImportError:
                pass
        self.ortsgebunden = set()               # Handlungen, deren Neuheit von der Gegend abhängt
        for runde in zip_longest(*self.leben):       # reihum, damit kein Leben überwiegt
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
        # Ob man satt ist, sagt nichts über fehlende Dinge: Was Hunger stillt, bleibt beim Zusehen außen vor
        satt = {e[0].partition(":")[0] for g in kortexe for e in g.mitschrift if e[3] and e[2].get("hunger", 0) > SPUERBAR}
        fall = lege_zusammen([aus_sichten(g.sichten, satt) for g in kortexe])
        bedarf, varianten = {}, {}
        for g in kortexe:
            bedarf = {**g.modell.bedarf, **bedarf}
            for h, vs in g.modell.varianten.items():
                varianten.setdefault(h, []).extend(b for b in vs if b not in varianten.get(h, ()))
        return cls(welten.pop(), [g.mitschrift for g in kortexe], bekannt, sum(g.tempo for g in kortexe) / len(kortexe),
                   gesehen={h: [b.offen, b.auf, b.zu, b.wechsel] for h, b in fall.items()}, bedarf=bedarf, varianten=varianten, **k)

    def gib_an(self, g):
        """Der neue Kortex g startet mit diesem Wissen."""
        if g.welt != self.welt:
            raise ValueError(f"Grundwissen aus {self.welt!r} passt nicht zu {g.welt!r}")
        if self.modell.einstellungen != g.modell.einstellungen or self.mit_oeffner != g.s.oeffner:
            self._lerne(g.modell.einstellungen, g.s.oeffner)
        muster = g.modell.muster, g.neugier.muster      # gehören dem neuen Kortex, nicht dem Grundwissen
        g.modell, g.neugier = copy.deepcopy((self.modell, self.neugier))
        g.modell.muster, g.neugier.muster = muster
        g.modell.vergessen = True
        for h in [h for h in g.modell.wissen if h.partition(":")[0] not in g.faehig]:      # kann dieser Körper nicht
            del g.modell.wissen[h]
        if g.s.braucht:
            g.modell.bedarf, g.modell.varianten = copy.deepcopy((self.bedarf, self.varianten))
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
        d = {"welt": self.welt, "tempo": self.tempo, "bekannt": self.bekannt, "leben": self.leben,
             "gesehen": self.gesehen, "bedarf": self.bedarf, "varianten": self.varianten}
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
