"""Übertragen: Gelerntes auf Dinge anwenden, die Kortex noch nie erlebt hat.

Der Körper kann zu jedem Ding Eigenschaften melden ("eigenschaften" in der Wahrnehmung: {ding: {eigenschaft: zahl oder text}}).
Welche davon zählen, steht nirgends fest. Kortex lernt es je Fähigkeit aus Paaren von Dingen, die er schon kennt:
Gehen Unterschiede in einer Eigenschaft mit Unterschieden im Ausgang einher, wird sie wichtig. Der Name zählt dabei wie eine
Eigenschaft unter anderen. Ohne gemeldete Eigenschaften ändert sich nichts.

Übertragenes ist nur eine Vermutung: Es ändert das Weltmodell nicht, sperrt nichts ganz, und eigene Erfahrung geht vor.
"""
import math

from .muster import Muster

SCHAERFE = 6.0          # wie schnell Ähnlichkeit mit dem Abstand abnimmt
GRUND = 0.15            # Gewicht jeder Eigenschaft, solange nichts dafür oder dagegen spricht
ZUFALL = 0.3            # ähnlicher müssen zwei Namen mindestens sein, damit es mehr als Zufall ist
PAARE = 15              # so viele Paare braucht es, bis Gelerntes so viel zählt wie das Grundgewicht
HOECHSTENS = 60         # so viele bekannte Dinge vergleicht es je Fähigkeit


def _arg(h):
    return h.partition(":")[2]


class Uebertragen(Muster):
    SCHEU = 3.0         # wie stark vermuteter Schaden abschreckt
    REST = 0.1          # so viel vom Reiz bleibt auch bei der schlimmsten Ahnung
    MUT = 0.5           # so viel vom Reiz eines Versuchs bleibt, wenn Ähnliches nie gelang
    GLAUBE = 2          # so oft scheitert es höchstens selbst, bis es diese Vermutung fallen lässt
    EIFER = 1.5         # so viel kommt dazu, wenn Ähnliches immer gelang
    SELBST = 1.0        # so viele eigene Versuche wiegen so viel wie die Ahnung

    def __init__(self, gleich=False, namen=True):
        super().__init__()
        self.gleich = gleich            # Vergleich: jede Eigenschaft zählt immer gleich viel
        self.namen = namen              # auch Dinge ohne gemeldete Eigenschaften nach dem Namen einschätzen, wie muster.py
        self.eigen = {}                 # ding -> {eigenschaft: wert}
        self.spanne = {}                # eigenschaft -> [kleinster, größter] (logarithmisch)
        self.takt = 0                   # neue Entscheidung: nachsehen, ob es etwas dazugelernt hat
        self.vertraut = ZUFALL          # größte Ähnlichkeit zweier bekannter Namen
        self._gewichte = {}             # (fähigkeit, frage) -> [takt, stand, {eigenschaft: gewicht}]
        self.stand = 0                  # wie oft sich an den Eigenschaften etwas geändert hat
        self._nah = {}                  # (fähigkeit, frage) -> {(ding, ding): nähe}, gilt bis sich die Gewichte ändern
        self.lage = {}                  # jetzige Lage, setzt das Gehirn

    def sieh(self, eigenschaften):
        for ding, e in (eigenschaften or {}).items():
            if self.eigen.get(ding) == e:
                continue
            self.eigen[ding] = dict(e)
            self.stand += 1
            for k, v in e.items():
                if isinstance(v, (int, float)) and not isinstance(v, bool):
                    x = math.log1p(max(0, v))
                    s = self.spanne.setdefault(k, [x, x])
                    s[0], s[1] = min(s[0], x), max(s[1], x)

    def _abstand(self, k, a, b):
        """0 gleich, 1 ganz verschieden"""
        if k == "":
            return 1 - min(1.0, self.aehnlich(a, b) / self.vertraut)
        x, y = self.eigen.get(a, {}).get(k), self.eigen.get(b, {}).get(k)
        if x is None or y is None:
            return 0.0 if x is y else 0.5
        if k in self.spanne and not isinstance(x, str) and not isinstance(y, str):
            u, o = self.spanne[k]
            return min(1.0, abs(math.log1p(max(0, x)) - math.log1p(max(0, y))) / (o - u)) if o > u else 0.0
        return float(x != y)

    # --- Was war bei den bekannten Dingen? ------------------------------------------

    @staticmethod
    def _werkzeug(w):
        """Voraussetzungen, die nicht das Ding selbst sind"""
        return {k: n for k, n in w.voraus.items() if k.startswith("hat:") and _arg(k) != w.arg}

    def _wert(self, frage, w):
        if frage == "gefahr":
            return sum(w.verlust) / len(w.verlust) if w.verlust else 0.0
        return (0.5 if self._werkzeug(w) else 1.0) if w.gut else 0.0

    def _bekannte(self, handlung, wissen):
        """Dinge, mit denen es dieselbe Fähigkeit ernsthaft versucht hat"""
        verb = handlung.partition(":")[0] + ":"
        return [w for h, w in wissen.items() if h.startswith(verb) and h != handlung and w.arg and not w.haelt
                and (w.gut or w.ernsthaft)][-HOECHSTENS:]

    def gewichte(self, handlung, frage, wissen):
        """Wie wichtig ist welche Eigenschaft für diese Frage? {eigenschaft: gewicht}, Summe 1"""
        verb = handlung.partition(":")[0]
        alt = self._gewichte.get((verb, frage))
        if alt and alt[0] == self.takt:
            return alt[2]
        ws = [w for h, w in wissen.items() if h.startswith(verb + ":") and w.arg and not w.haelt and (w.gut or w.ernsthaft)][-HOECHSTENS:]
        stand = len(ws), sum(w.versuche for w in ws), self.stand
        if alt and alt[1] == stand:
            alt[0] = self.takt
            return alt[2]
        for i, w in enumerate(ws):
            for u in ws[:i]:
                self.vertraut = max(self.vertraut, self.aehnlich(w.arg, u.arg))
        arten = {""}
        for w in ws:
            arten.update(self.eigen.get(w.arg, ()))
        arten.update(self.eigen.get(_arg(handlung), ()))
        g = {k: GRUND for k in arten}
        if not self.gleich:
            y = [self._wert(frage, w) for w in ws]
            paare = [(i, j) for i in range(len(ws)) for j in range(i)]
            if paare:
                dy = [abs(y[i] - y[j]) for i, j in paare]
                my = sum(dy) / len(dy)
                sy = math.sqrt(sum((d - my) ** 2 for d in dy))
                glaube = len(paare) / (len(paare) + PAARE)
                for k in sorted(arten) if sy > 1e-9 else ():
                    dx = [self._abstand(k, ws[i].arg, ws[j].arg) for i, j in paare]
                    mx = sum(dx) / len(dx)
                    sx = math.sqrt(sum((d - mx) ** 2 for d in dx))
                    r = sum((a - mx) * (b - my) for a, b in zip(dx, dy)) / (sx * sy) if sx > 1e-9 else 0.0
                    g[k] = (1 - glaube) * GRUND + glaube * max(0.0, r)
        summe = sum(g.values()) or 1.0
        g = {k: v / summe for k, v in g.items()}
        self._gewichte[verb, frage], self._nah[verb, frage] = [self.takt, stand, g], {}
        return g

    def naehe(self, a, b, handlung, frage, wissen):
        merk = self._nah[handlung.partition(":")[0], frage]
        if (a, b) not in merk:
            merk[a, b] = self._naehe(a, b, self._gewichte[handlung.partition(":")[0], frage][2])
        return merk[a, b]

    def _naehe(self, a, b, g):
        return math.exp(-SCHAERFE * sum(v * self._abstand(k, a, b) for k, v in g.items() if v))

    # --- Vermuten ---------------------------------------------------------------------

    def kennt(self, handlung):
        return bool(self.eigen.get(_arg(handlung)))

    def aussicht(self, handlung, versucht, gelungen, sonst, wissen=None):
        """Wie wahrscheinlich gelingt es, nach den Ähnlichen, so ausgerüstet wie jetzt?"""
        if wissen is None or not self.kennt(handlung):
            return super().aussicht(handlung, versucht, gelungen, sonst) if self.namen else sonst
        self.gewichte(handlung, "gelingen", wissen)
        oben, unten = self.ZWEIFEL * sonst, self.ZWEIFEL
        for w in self._bekannte(handlung, wissen):
            s = self.naehe(_arg(handlung), w.arg, handlung, "gelingen", wissen) * 2
            kann = bool(w.gut) and all(self.lage.get(k, 0) >= n for k, n in self._werkzeug(w).items())
            oben, unten = oben + s * kann * w.p_ok, unten + s
        return oben / unten

    def braucht(self, handlung, wissen):
        """Womit gelang es bei den Ähnlichen? -> (was davon jetzt fehlt, aussicht damit) oder None"""
        w = wissen.get(handlung)
        if not self.kennt(handlung) or w and (w.gut or w.ernsthaft > self.GLAUBE):
            return None
        self.gewichte(handlung, "gelingen", wissen)
        fuer, oben, unten = {}, 0.0, self.ZWEIFEL
        for b in self._bekannte(handlung, wissen):
            s = self.naehe(_arg(handlung), b.arg, handlung, "gelingen", wissen) * 2
            unten += s
            if b.gut:
                oben += s * b.p_ok
                k = tuple(sorted(self._werkzeug(b).items()))
                fuer[k] = fuer.get(k, 0.0) + s
        if not fuer:
            return None
        werkzeug = dict(max(fuer, key=lambda k: (fuer[k], k)))
        fehlt = {k: n for k, n in werkzeug.items() if self.lage.get(k, 0) < n}
        if not fehlt or w and any(all(f.get(k, 0) >= n for k, n in werkzeug.items()) for f in w.schlecht):
            return None                 # alles da, oder damit schon gescheitert
        return fehlt, oben / unten

    def zutrauen(self, handlung, neugier, wissen):
        """Um 1: Was nach den Ähnlichen klappen wird, reizt mehr. Greifbares, das nach den Ähnlichen kaum klappen wird, kommt später dran, aber es kommt dran."""
        if not self.kennt(handlung):
            return 1.0
        versucht, gelungen = neugier.verben.get(handlung.partition(":")[0], ((), ()))
        if not versucht:
            return 1.0
        sonst = (len(gelungen) + 1) / (len(versucht) + 1)
        return self.MUT + self.EIFER * self.aussicht(handlung, versucht, gelungen, sonst, wissen)

    def gefahr(self, handlung, wissen, leben, sonst):
        if not self.kennt(handlung):
            return super().gefahr(handlung, wissen, leben, sonst) if self.namen else sonst
        return self._mittel(handlung, wissen, sonst, lambda w: w.risiko(leben))

    def verlust(self, handlung, wissen):
        """Wie viel Leben kostet es vermutlich?"""
        return self._mittel(handlung, wissen, 0.0, lambda w: self._wert("gefahr", w)) if self.kennt(handlung) else 0.0

    def _mittel(self, handlung, wissen, sonst, wert):
        self.gewichte(handlung, "gefahr", wissen)
        oben, unten = 0.5 * sonst, 0.5
        for w in self._bekannte(handlung, wissen):
            s = self.naehe(_arg(handlung), w.arg, handlung, "gefahr", wissen) * 2
            oben, unten = oben + s * wert(w), unten + s
        return oben / unten

    def lust(self, handlung, wissen, leben):
        """0,1..1: So viel vom Reiz bleibt, wenn Ähnliches weh tat. Nach eigenen Versuchen zählt das immer weniger."""
        w = wissen.get(handlung)
        n = w.versuche if w else 0
        fremd = min(1.0, self.verlust(handlung, wissen) / max(leben, 0.05)) * self.SELBST / (n + self.SELBST)
        return max(self.REST, 1 - self.SCHEU * fremd)
