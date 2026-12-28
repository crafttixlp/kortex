"""Grundwissen: gemeinsames Wissen mehrerer Kortexe. Enthält Regeln und Gefahren, keine Orte.

Jeder Kortex schreibt seine Erfahrungen ohne Koordinaten mit (`Gehirn.mitschrift`). Das Grundwissen lernt aus allen
im Wechsel, jede Erfahrung genau einmal. `gib_an` macht daraus das Startwissen eines Kortex. Was von der
eigenen Welt abhängt (Orte, wie neu eine Gegend ist, Besiegte), behält jeder selbst.
"""
import copy
import pickle
from itertools import zip_longest

from .neugier import Neugier, ausgang, vorhersage
from .weltmodell import Weltmodell


class Grundwissen:
    def __init__(self):
        self.modell, self.neugier = Weltmodell(vergessen=False), Neugier()
        self.bekannt, self.tempo, self.erfahrungen = {}, None, 0
        self.ortsgebunden = set()               # Handlungen, deren Neuheit von der Gegend abhängt

    def lerne(self, mitschriften, kortexe=()):
        """mitschriften: je Kortex eine Liste neuer Erfahrungen. Gelernt wird reihum, damit keiner überwiegt."""
        for runde in zip_longest(*mitschriften):
            for e in runde:
                if e is not None:
                    self._eine(*e)
        for g in kortexe:
            for art, namen in g.bekannt.items():
                self.bekannt.setdefault(art, set()).update(namen)
        if kortexe:
            self.tempo = sum(g.tempo for g in kortexe) / len(kortexe)

    def _eine(self, h, vor, delta, ok, dauer, verlust, fehlt, neue_gegend):
        self.erfahrungen += 1
        if neue_gegend:
            self.ortsgebunden.add(h)
        self.neugier.lerne(h, vorhersage(self.modell, h, vor), ausgang(ok, delta))
        self.modell.lerne(h, vor, delta, ok, dauer, verlust, fehlt)

    def gib_an(self, g):
        """Kortex g übernimmt das Grundwissen und behält, was nur für seine Welt gilt."""
        alt, eigen = g.neugier, g.modell.wissen
        g.modell, g.neugier = copy.deepcopy((self.modell, self.neugier))
        g.modell.vergessen = True
        for h, w in g.modell.wissen.items():    # was fehlschlug, bleibt bekannt, aber entmutigt nur durch eigene Fehlschläge
            w.seit = eigen[h].seit if h in eigen else 0
            if not w.gut:
                w.fehler = eigen[h].fehler if h in eigen else 0
                w._auswerten()
        for h in self.ortsgebunden:
            g.neugier.neu[h] = alt.neu.get(h, 1.0)
            g.neugier.gesehen[h] = alt.gesehen.get(h, set())
        for art, namen in self.bekannt.items():
            g.bekannt[art] |= namen
        if self.tempo:
            g.tempo = self.tempo

    def speichern(self, pfad):
        with open(pfad, "wb") as f:
            pickle.dump(self, f)

    @staticmethod
    def laden(pfad):
        """Nur eigene Dateien laden: pickle kann fremden Code ausführen."""
        with open(pfad, "rb") as f:
            return pickle.load(f)
