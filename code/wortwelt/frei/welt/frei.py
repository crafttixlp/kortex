"""Bitten in ungewohnter Form: Die Tätigkeit steht weit weg, erst kommt das Ding und dann nur "ihn", die Größe steht hinten, oder es wird nur das Ding verlangt.

Die Satzformen (saetze_frei.json) hat ein anderer Verfasser geschrieben, die geheimen zum Prüfen (pruefen/saetze_frei_geheim.json) wieder ein anderer.
"""
import json
from pathlib import Path
from viele import MEHRZAHL
from zahlen import Hof4
from zuhause import DER, FARBEN

FREI2 = json.loads((Path(__file__).parent / "saetze_frei.json").read_text())
FUER = {"er": {"m": "er", "f": "sie", "n": "es"}, "ihn": {"m": "ihn", "f": "sie", "n": "es"}, "ihm": {"m": "ihm", "f": "ihr", "n": "ihm"}}
EIGEN = {**{f + e: ("farbe", f) for f in FARBEN for e in ("e", "en", "er", "es")}, **{w + e: ("gross", w == "groß") for w in ("groß", "klein") for e in ("e", "en", "er", "es")}}


class Hof5(Hof4):
    UNGEWOHNT = .6                     # so oft bitten die Eltern in ungewohnter Form
    BITTEN = .5                         # so oft wird er um etwas gebeten, wenn gerade nichts anderes ist
    VORMACHEN = .8
    PROBE = 0                           # jede fünfte Form wird zurückgehalten, solange noch eingestellt wird

    def gemeint(self, x, satz):
        """Alles, was der Satz mit x auch meinen könnte"""
        d, w = self.dinge[x], satz.split()
        sagt = [EIGEN[a] for a in w if a in EIGEN]
        return [k for k in self.ort if self.dinge[k].name == d.name and all(getattr(self.dinge[k], a) == v or getattr(d, a) != v for a, v in sagt)]

    def _teil(self, k, was):
        d, r = self.dinge[k], self.r
        if was in FUER:
            return FUER[was][d.g]
        if was in ("nom", "akk", "dat"):
            return self.nenne(k, was)
        art, _, fall = was.partition("_")
        if art == "kurz":
            return f"{DER[fall][d.g]} {d.name}" if d.art != "mensch" else self.nenne(k, fall)
        if art == "mehr":
            m = MEHRZAHL[d.name]
            return m if m[-1] in "ns" else m + "n"
        gleiche = [self.dinge[x] for x in self.ort if x != k and self.dinge[x].name == d.name]
        trennt = [w for w, a in (("groß" if d.gross else "klein", "gross"), (d.farbe, "farbe")) if all(getattr(x, a) != getattr(d, a) for x in gleiche)]
        w = r.choice(trennt) if trennt else None
        if not w:
            return f"{DER[fall][d.g]} {'große' if d.gross else 'kleine'}{'n' if fall == 'akk' and d.g == 'm' else ''} {d.farbe}{'en' if fall == 'akk' and d.g == 'm' else 'e'}"
        return f"{DER[fall][d.g]} {w}{'en' if fall == 'akk' and d.g == 'm' else 'e'}"

    def ungewohnt(self, tat, formen):
        """-> satz oder None"""
        v, x, y = tat
        if v not in formen or self.wer in (x, y):
            return None
        d = self.dinge[x]
        gleiche = len([k for k in self.ort if self.dinge[k].name == d.name])
        geht = [f for f in formen[v] if ("_art_" not in f or d.farbe) and ("_mehr_" not in f or d.name in MEHRZAHL and gleiche > 1)]
        if gleiche > 1 and self.r.random() < .5:
            geht = [f for f in geht if "_art_" in f] or geht
        f = self.r.choice(geht)
        for k, n in ((x, "x"), (y, "y")):
            for was in ("nom", "akk", "dat", "kurz_nom", "kurz_akk", "kurz_dat", "art_nom", "art_akk", "mehr_dat", "er", "ihn", "ihm"):
                if f"{{{n}_{was}}}" in f:
                    f = f.replace(f"{{{n}_{was}}}", self._teil(k, was))
        w = f" {f} "
        for lang, kurz in (("zu dem", "zum"), ("zu der", "zur"), ("in das", "ins"), ("an dem", "am"), ("bei dem", "beim"), ("von dem", "vom"), ("auf das", "aufs"), ("in dem", "im")):
            if self.r.random() < .85:
                w = w.replace(f" {lang} ", f" {kurz} ")
        return w.strip()

    def bittsatz(self, tat, formen=None):
        if not formen and self.r.random() < self.UNGEWOHNT:
            u = {v: [f for i, f in enumerate(fs) if not self.PROBE or i % 5] for v, fs in FREI2.items()}
            if s := self.ungewohnt(tat, u):
                return s
        return super().bittsatz(tat, formen)

    def _eltern(self, v, tat):
        r = self.r
        if self.bitte and self.bitte[1] == "tu" and v == "schau" and not self.viel:       # von mehreren Gleichen darf es jedes sein, auf das der Satz passt
            t = self.bitte[0]
            for a in self.getan:
                if a[0] == t[0] and a[1] != t[1] and a[2] == t[2] and a[1] in self.gleich_gut:
                    self.bitte = (a, "tu")
        if not (self.bitte or self.viel or self.frage_offen or self.mengen) and r.random() < self.BITTEN:
            t = self.machbar()
            if t[0] in FREI2 and self.wer not in t[1:]:
                self.bitte, self.getan = (t, "tu"), []
                self.gebeten += 1
                satz = self.bittsatz(t)
                self.gleich_gut = self.gemeint(t[1], satz)
                return self.sage(satz, "bitte")
        if not self.bitte:
            self.gleich_gut = ()
        return super()._eltern(v, tat)

    gleich_gut = ()
