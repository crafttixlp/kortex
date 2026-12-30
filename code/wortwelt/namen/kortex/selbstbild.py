"""Selbstbild: Was kann ich, was weiß ich nicht, wie sicher bin ich?

Vor jeder Handlung legt sich Kortex fest (Gelingen, Todesgefahr), danach vergleicht es mit dem, was geschah.
Gemerkt wird der übliche Irrtum: insgesamt, je Kenntnis (nie versucht, nie geklappt, schon geklappt), je Fähigkeit
und je Höhe der Schätzung. Wenig Erfahrung im Genauen heißt: Es gilt das Allgemeinere.
Was es über sein Können weiß, verblasst: Körper und Welt ändern sich, dann stimmt das alte Bild nicht mehr.
Dazu merkt es sich, wie oft es in welchem Zustand starb (wenig Leben, gerade verletzt), egal wie harmlos die Handlung aussah.
"""
import math

NEU, NIE_GEKLAPPT, BEKANNT = "nie versucht", "nie geklappt", "schon geklappt"
HALT = {"gelingen": 8, "gefahr": 15}        # so viele Versuche braucht es, bis das Genaue halb zählt

VERBLASSEN = 0.9                            # so viel zählt das Gelingen von früher noch, wenn ein gleicher Fall dazukommt
STUFEN = 0.1, 0.2, 0.4, 0.7                 # Leben: Grenzen der Zustände


def kenntnis(wissen):
    return NEU if wissen is None else BEKANNT if wissen.gut else NIE_GEKLAPPT


class Selbstbild:
    def __init__(self, verblassen=VERBLASSEN):
        self.verblassen = verblassen        # 1 = nichts verblasst. Tode verblassen nie, dafür sind sie zu selten
        self.zustaende = {}                 # (stufe, verletzt, fähigkeit) und allgemeiner -> [tode, handlungen]
        self.verletzt = False               # hat ihn die letzte Handlung Leben gekostet?
        self.irrtum = {}                    # (frage, ...) -> [summe (geschehen - gesagt), gewicht (beide verblassen), anzahl]
        self.bilanz = {}                    # (fähigkeit, kenntnis) -> [versuche, gelungen, gesagt], alles gleich gezählt
        self.jetzt = {}                     # dasselbe, aber verblassend

    @staticmethod
    def _pfad(frage, verb, stand, wert):
        a = frage, stand
        b = *a, verb
        return a, b, (*b, min(9, int(wert * 10)))

    def sage(self, frage, handlung, wissen, wert):
        """Berichtigt eine Schätzung um den Irrtum, den es von sich kennt."""
        r = 0.0
        for k in self._pfad(frage, handlung.partition(":")[0], kenntnis(wissen), wert):
            s = self.irrtum.get(k)
            if s is None:
                break
            r = (s[2] * s[0] / s[1] + HALT[frage] * r) / (s[2] + HALT[frage])     # wie sicher: alle Fälle, welcher Irrtum: die letzten
        return min(1.0, max(0.0, wert + r))

    def lerne(self, handlung, wissen, gesagt, ok, tot):
        """gesagt: (gelingen, gefahr) vor der eigenen Berichtigung"""
        verb, stand = handlung.partition(":")[0], kenntnis(wissen)
        neu = 1, ok, self.sage("gelingen", handlung, wissen, gesagt[0])
        for wo, rest in ((self.bilanz, 1), (self.jetzt, self.verblassen)):
            b = wo.setdefault((verb, stand), [0, 0, 0.0])
            for i, x in enumerate(neu):
                b[i] = b[i] * rest + x
        for frage, wert, war in (("gelingen", gesagt[0], ok), ("gefahr", gesagt[1], tot)):
            rest = self.verblassen if frage == "gelingen" else 1
            for k in self._pfad(frage, verb, stand, wert):
                s = self.irrtum.setdefault(k, [0.0, 0, 0])
                s[0] = s[0] * rest + war - wert
                s[1] = s[1] * rest + 1
                s[2] += 1

    def _zustand(self, leben, verb):
        stufe = sum(leben >= g for g in STUFEN)
        a = stufe, self.verletzt
        return ((), (stufe,), a) if verb is None else ((), (stufe,), a, (*a, verb))

    def todesgefahr(self, leben, verb=None):
        """So oft starb es bisher in diesem Zustand bei der nächsten Handlung (mit verb: bei dieser Fähigkeit)."""
        p = 0.0
        for k in self._zustand(leben, verb):
            tode, n = self.zustaende.get(k, (0, 0))
            p = (tode + HALT["gefahr"] * p) / (n + HALT["gefahr"])
        return p

    def heikel(self, leben, verb):
        """Um so viel gefährlicher als sonst in diesem Zustand ist gerade diese Fähigkeit.
        Was es in jedem Fall riskiert, zählt nicht: Sonst täte es vor lauter Angst nichts mehr."""
        return max(0.0, self.todesgefahr(leben, verb) - self.todesgefahr(leben))

    def erlebt(self, leben, verb, tot, verlust):
        for k in self._zustand(leben, verb):
            z = self.zustaende.setdefault(k, [0, 0])
            z[0] += tot
            z[1] += 1
        self.verletzt = verlust > 0 and not tot

    def befinden(self, leben):
        """Wie es ihm geht, als Fakt fürs Sprechen."""
        n = self.zustaende.get(self._zustand(leben, None)[-1], (0, 0))[1]
        p = self.todesgefahr(leben)
        return {"art": "befinden", "leben": round(leben, 2), "verletzt": self.verletzt, "todesgefahr": round(p, 3), "erfahrung": n,
                "urteil": "in Lebensgefahr" if p >= 0.05 else "angeschlagen" if leben < 0.7 else "gut"}

    @staticmethod
    def ungewiss(p):
        """1 = völlig offen, ob es klappt; 0 = der Ausgang steht fest"""
        return 4 * p * (1 - p)

    def fakten(self):
        """Das Selbstbild als Fakten fürs Sprechen, je Fähigkeit einer, das am besten Bekannte zuerst.

        urteil: "kann" (ab 90 %), "unsicher", "selten" (unter 50 %), "nie geklappt", "zu wenig probiert" (unter 10 Versuche)
        neigung: "richtig", "überschätzt", "unterschätzt" oder None, wenn es dafür zu wenig weiß
        klappt: Anteil von allen Versuchen; zuletzt: dasselbe, aber Altes verblasst. urteil und neigung gelten für zuletzt
        wandel: "besser", "schlechter" oder None: So viel anders als früher klappt es zuletzt
        klappt und versuche zählen nur Handlungen, die schon einmal gelangen; fehlschlaege die, die noch nie gelangen."""
        o = []
        for verb in sorted({v for v, _ in self.bilanz}):
            n, ok, gesagt = self.bilanz.get((verb, BEKANNT), (0, 0, 0.0))
            v2, ok2, _ = self.bilanz.get((verb, NIE_GEKLAPPT), (0, 0, 0.0))
            v3, ok3, _ = self.bilanz.get((verb, NEU), (0, 0, 0.0))
            fehl, alle = v2 + v3 - ok2 - ok3, n + v2 + v3
            if n < 10:
                urteil = "nie geklappt" if alle >= 10 and not ok + ok2 + ok3 else "zu wenig probiert"
                neigung = None
                wandel, quote = None, ok / n if n else None
            else:
                m, ok_m, gesagt_m = self.jetzt[verb, BEKANNT]
                quote = ok_m / m
                urteil = "kann" if quote >= 0.9 else "unsicher" if quote >= 0.5 else "selten"
                d = (ok_m - gesagt_m) / m
                neigung = "richtig" if abs(d) < 1 / math.sqrt(m) else "unterschätzt" if d > 0 else "überschätzt"
                d = quote - ok / n
                wandel = None if abs(d) < 1 / math.sqrt(m) else "besser" if d > 0 else "schlechter"
            o.append({"art": "selbst", "faehigkeit": verb, "urteil": urteil, "klappt": round(ok / n, 2) if n else None, "zuletzt": None if quote is None else round(quote, 2),
                      "versuche": n, "fehlschlaege": fehl, "neigung": neigung, "wandel": wandel})
        return sorted(o, key=lambda f: -f["versuche"])

    def erzaehle(self):
        """Das Selbstbild in Sätzen, je Fähigkeit nur, was schon geklappt hat."""
        o = []
        for (verb, stand), (n, ok, gesagt) in sorted(self.bilanz.items()):
            if stand != BEKANNT or n < 10:
                continue
            d = (ok - gesagt) / n
            fehler = math.sqrt(max(0.25 / n, 1e-9))
            urteil = "schätze mich dabei richtig ein" if abs(d) < 2 * fehler else (
                "unterschätze mich dabei" if d > 0 else "überschätze mich dabei")
            o.append(f"{verb}: klappt in {100 * ok / n:.0f} % von {n} Versuchen, ich {urteil}")
        return o
