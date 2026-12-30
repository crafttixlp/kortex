"""Bedrohung: Ist ein Angreifer nah, entscheidet Kortex zuerst: weg, wehren oder weitermachen?

Was besser ist, lernt es je Angreifer aus dem Leben, das es in den nächsten Sekunden kostet, erst grob, dann genauer
(bewaffnet? schwach?). Womit es reagieren kann, sagt der Körper: "hilft": ["bedrohung"] bei der Fähigkeit im hallo.
"""
import math

NAH = 6.0               # Blöcke: näher ist ein Feind eine Bedrohung
WEIT = 16.0             # so weit weg darf ein Feind sein, wenn eben etwas weh tat: Pfeile treffen auch aus der Ferne
SCHWACH = 0.4
WEITER = "weiter"


class Bedrohung:
    DAUER = 200         # so viele Ticks lang zählt der Schaden zu einer Reaktion
    GLAUBE = 3          # so viele Erfahrungen wiegt, was allgemeiner gilt
    ERWARTET = 0.15     # angeborene Erwartung: So viel Leben kostet eine Begegnung
    WEITERMACHEN = 0.1  # ... und so viel mehr, wenn es nichts tut
    STREUUNG = 0.1      # so unsicher ist es am Anfang; Unsicheres probiert es eher aus

    def __init__(self, fern=True):
        self.fern = fern        # aus: Feinde zählen nur in der Nähe, auch nach einem Treffer
        self.kosten = {}        # (reaktion, ...) -> [zahl, summe]
        self.offen = []         # [schlüssel, beginn, schaden bisher]
        self.verletzt = False   # hat die letzte Handlung weh getan?

    def angreifer(self, w):
        """-> Art des nächsten Angreifers oder None. Wer kein Feind ist, zählt nur, wenn eben etwas weh tat."""
        ich, best = w["ich"]["pos"], None
        for x in w.get("wesen") or ():
            d = math.dist(x["pos"], ich)
            weit = WEIT if self.fern and self.verletzt and x.get("feind") else NAH
            if d < weit and (x.get("feind") or self.verletzt) and (best is None or (not x.get("feind"), d) < best[0]):
                best = (not x.get("feind"), d), x["art"]
        return best and best[1]

    def arten(self):
        """Wer es schon angegriffen oder bedroht hat."""
        return {k[1] for k in self.kosten if len(k) == 2}

    def jemand_da(self, w):
        """Kann der Schmerz von einem Wesen kommen? Hunger oder ein Sturz unterbricht nichts."""
        return any(math.dist(x["pos"], w["ich"]["pos"]) < (WEIT if self.fern and x.get("feind") else 2 * NAH) for x in w.get("wesen") or ())

    @staticmethod
    def _schluessel(reaktion, art, w):
        ich = w["ich"]
        leben = ich.get("leben")
        return ((reaktion,), (reaktion, art),
                (reaktion, art, bool(ich.get("bewaffnet")), leben is not None and leben < SCHWACH))

    def erwarte(self, reaktion, art, w):
        """-> (verlorenes Leben, Zahl der Erfahrungen mit dieser Art)"""
        wert = self.ERWARTET + (self.WEITERMACHEN if reaktion == WEITER else 0)
        for k in self._schluessel(reaktion, art, w):
            n, summe = self.kosten.get(k, (0, 0.0))
            wert = (summe + self.GLAUBE * wert) / (n + self.GLAUBE)
        return wert, self.kosten.get((reaktion, art), (0,))[0]

    def waehle(self, reaktionen, art, w, zufall):
        """reaktionen: mögliche Fähigkeiten. -> die beste oder WEITER"""
        def wert(r):
            kosten, n = self.erwarte(r, art, w)
            return kosten + zufall.gauss(0, self.STREUUNG / math.sqrt(n + 1))
        return min([*reaktionen, WEITER], key=wert)

    def lerne(self, w0, verb, reaktionen, schaden, tot, t):
        """Nach jeder Handlung, auch ohne Angreifer. w0: Wahrnehmung davor, t: Zeit danach"""
        art = self.angreifer(w0)
        if art:
            r = verb if verb in reaktionen else WEITER
            self.offen.append([self._schluessel(r, art, w0), w0["t"], 0.0])
        for x in self.offen:
            x[2] += schaden
        fertig = [x for x in self.offen if tot or t - x[1] >= self.DAUER]
        self.offen = [] if tot else [x for x in self.offen if t - x[1] < self.DAUER]
        for schluessel, _, summe in fertig:
            for k in schluessel:
                z = self.kosten.setdefault(k, [0, 0.0])
                z[0] += 1
                z[1] += min(1.0, summe)
        self.verletzt = schaden > 0 and not tot
