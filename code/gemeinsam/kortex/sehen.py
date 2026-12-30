"""Sehen: Welches Wort gehört zu welchem Ding, das es sieht? Gelernt aus Sätzen, während Verschiedenes zu sehen ist.

Keine Wortliste: Ein Wort meint das Ding, das fast immer da ist, wenn das Wort fällt, und sonst selten.
Rechnung wie in benennen.py, nur mit dem Gesehenen statt der eigenen Handlung."""
import math

from .benennen import Benennen, staemme


class Sehen(Benennen):
    VERSEHEN = 0.01             # nennt jemand ein Ding, ist es so gut wie immer zu sehen (an Probesaaten eingestellt)
    SICHER = 0.4

    def lerne(self, text, da):
        """da: was es gerade sieht, als Namen der Arten"""
        self.mal += 1
        ws = staemme(text)
        for x in set(da):
            self.alle["ding"][x] = self.alle["ding"].get(x, 0) + 1
            for w in ws:
                p = self.paar.setdefault(w, {})
                p["ding", x] = p.get(("ding", x), 0) + 1
        for w in ws:
            self.wort[w] = self.wort.get(w, 0) + 1

    def meint(self, w):
        """Wie bei Benennen, aber ohne Deckel: Was fast immer zu sehen ist (Gras), sagt über ein Wort fast nichts."""
        p, n = self.paar.get(w) or {}, self.wort.get(w, 0)
        alle = self.alle["ding"]
        o = {}
        for k, da in p.items():
            q = (alle[k[1]] + 0.5) / (self.mal + 1)
            ja = 1 - self.VERSEHEN * (1 - q)
            o[k] = da * math.log(ja / q) + (n - da) * math.log((1 - ja) / (1 - q))
        je = (1 - self.NICHTS) / max(1, len(alle))
        e = {k: je * math.exp(min(60.0, x)) for k, x in o.items()}
        summe = self.NICHTS + sum(e.values())
        return {k: x / summe for k, x in e.items()}

    def welches(self, text):
        """-> (Ding, wie sicher) oder None: nichts herausgehört, oder zweierlei"""
        nein = {}
        for w in staemme(text):
            for (_, x), p in self.meint(w).items():
                nein[x] = nein.get(x, 1.0) * (1 - p)
        o = sorted(((1 - n, x) for x, n in nein.items()), reverse=True)
        if not o or o[0][0] < self.SICHER or len(o) > 1 and o[1][0] >= self.SICHER:
            return None
        return o[0][1], o[0][0]
