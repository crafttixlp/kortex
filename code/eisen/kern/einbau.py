"""Baut oeffner, braucht und werkzeugsinn in einen Kern ein. python einbau.py <ordner mit kortex/>
Bricht ab, ohne etwas zu schreiben, wenn eine Stelle nicht genau einmal da ist."""
import sys
from pathlib import Path

o = Path(sys.argv[1]) / "kortex"
neu = {}


def r(datei, a, b):
    s = neu.get(datei) or (o / datei).read_text()
    if s.count(a) != 1:
        sys.exit(f"{datei}: {s.count(a)}-mal gefunden statt einmal:\n{a}")
    neu[datei] = s.replace(a, b)


W, G = "weltmodell.py", "gehirn.py"
r(W, "        self.zufall_pruefen = zufall_pruefen\n", "        self.zufall_pruefen = zufall_pruefen\n        self.gesehen = None                     # Beobachtung aus oeffner.py: wann es ging und wann nicht\n")
r(W, "        self.voraus = voraus\n", "        if self.gesehen:\n            voraus.update(self.gesehen.erklaere(voraus, \"nahe:\" + self.arg))\n        self.voraus = voraus\n")
r(W, "        self.wissen = {}                        # handlung -> Wissen\n", "        self.wissen = {}                        # handlung -> Wissen\n        self.oeffner = None                     # lernt aus \"geht\", was Handlungen möglich macht\n        self.bedarf = {}                        # handlung -> {fakt: menge}, vom Körper gemeldet (\"braucht\")\n")
r(W, "        w.lerne(vor, delta, ok, dauer, verlust, fehlt, self.vergessen)\n", "        if self.oeffner:\n            w.gesehen = self.oeffner.fall.get(handlung)\n        w.lerne(vor, delta, ok, dauer, verlust, fehlt, self.vergessen)\n")
r(W, "            return w.voraus, w.folgen, w.p_ok, w.dauer\n", "            return self.bedarf.get(handlung, w.voraus), w.folgen, w.p_ok, w.dauer\n")
r(W, "        if w:\n            voraus.update(w.voraus)\n", "        if handlung in self.bedarf:\n            voraus = self.bedarf[handlung]\n            return (voraus, folgen, w.p_ok, w.dauer) if w else (voraus, folgen, 0.3, 100.0)\n        if w:\n            voraus.update(w.voraus)\n")
r(G, "    scheu: bool = False", '''    oeffner: bool = True        # lernt aus dem, was der Körper als möglich meldet, was dafür nötig ist
    braucht: bool = True        # plant mit dem, was der Körper als nötig meldet ("braucht")
    werkzeugsinn: bool = True   # will zuerst haben, was wohl Neues möglich macht (Ähnliches hat schon etwas geöffnet)
    scheu: bool = False''')
r(G, "    SAMMELN = 0.3 ", "    WERKZEUG = 6.0              # so viel mehr reizt, was wohl Neues möglich macht\n    SAMMELN = 0.3 ")
r(G, "            grundwissen.gib_an(self)\n", '''            grundwissen.gib_an(self)
        if self.s.oeffner:
            from .oeffner import Oeffner
            self.modell.oeffner = Oeffner()
''')
r(G, '''            self.oder.ergaenze(self.lage)

    def _sieh''', '''            self.oder.ergaenze(self.lage)
        if self.modell.oeffner:
            self.modell.oeffner.sieh(w, self.lage, self.entdeckt, self.faehig, self.modell)
        if self.s.braucht:
            for verb, dinge in (w.get("braucht") or {}).items():
                for x, b in dinge.items():
                    self.modell.bedarf[f"{verb}:{x}"] = {**{"hat:" + k: n for k, n in (b.get("hat") or {}).items()},
                                                         **{"nahe:" + k: 1 for k in b.get("nahe") or ()}}

    def _sieh''')
r(G, "    def _optionen(self):", '''    def _erwarte(self, h):
        """Wie weltmodell.erwarte, aber was der Körper jetzt als möglich meldet, braucht nichts weiter."""
        voraus, folgen, p, dauer = self.modell.erwarte(h)
        if self.modell.oeffner and voraus:
            verb, _, arg = h.partition(":")
            if arg and arg in (self.w.get("geht") or {}).get(verb, ()):
                voraus = {k: n for k, n in voraus.items() if self.lage.get(k, 0) >= n}
        return voraus, folgen, p, dauer

    def _optionen(self):''')
r(G, "        for h in self._moeglich():\n            voraus, folgen, p, dauer = self.modell.erwarte(h)\n", "        for h in self._moeglich():\n            voraus, folgen, p, dauer = self._erwarte(h)\n")
r(G, "            if w and not w.gut and self.neugier.neues(", "            if w and not w.gut and h not in self.modell.bedarf and self.neugier.neues(")
r(G, '''        for h in moeglich:
            verb, _, arg = h.partition(":")
            voraus, folgen, p, dauer = self.modell.erwarte(h)
''', '''        nuetzlich = self.modell.oeffner.nuetzlich(self.modell, self.bekannt["gegenstand"]) if self.s.werkzeugsinn and self.modell.oeffner and self.w.get("geht") else None
        for h in moeglich:
            verb, _, arg = h.partition(":")
            voraus, folgen, p, dauer = self._erwarte(h)
''')
r(G, "((w := self.modell.wissen.get(h)) and w.gut and (fehlt or not self.s.geht_genau)):", "(((w := self.modell.wissen.get(h)) and w.gut or h in self.modell.bedarf) and (fehlt or not self.s.geht_genau)):")
r(G, "            v = self.neugier.wert(h, jetzt, self.modell, fehlt)\n", '''            v = self.neugier.wert(h, jetzt, self.modell, fehlt)
            if nuetzlich and arg not in self.bekannt["gegenstand"] and "hat:" + arg in folgen:
                v *= 1 + self.WERKZEUG * nuetzlich(arg)
''')
for d, s in neu.items():
    (o / d).write_text(s)
(o / "oeffner.py").write_text((Path(__file__).parent / "oeffner.py").read_text())
print("eingebaut")
