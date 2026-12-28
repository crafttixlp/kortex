"""Selbstbild: Was kann ich, was weiß ich nicht, wie sicher bin ich?

Vor jeder Handlung legt sich Kortex fest (Gelingen, Todesgefahr), danach vergleicht es mit dem, was geschah.
Gemerkt wird der übliche Irrtum: insgesamt, je Kenntnis (nie versucht, nie geklappt, schon geklappt), je Fähigkeit
und je Höhe der Schätzung. Wenig Erfahrung im Genauen heißt: Es gilt das Allgemeinere.
"""
import math

NEU, NIE_GEKLAPPT, BEKANNT = "nie versucht", "nie geklappt", "schon geklappt"
HALT = {"gelingen": 8, "gefahr": 15}        # so viele Versuche braucht es, bis das Genaue halb zählt


def kenntnis(wissen):
    return NEU if wissen is None else BEKANNT if wissen.gut else NIE_GEKLAPPT


class Selbstbild:
    def __init__(self):
        self.irrtum = {}                    # (frage, ...) -> [summe (geschehen - gesagt), anzahl]
        self.bilanz = {}                    # (fähigkeit, kenntnis) -> [versuche, gelungen, gesagt]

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
            r = (s[0] + HALT[frage] * r) / (s[1] + HALT[frage])
        return min(1.0, max(0.0, wert + r))

    def lerne(self, handlung, wissen, gesagt, ok, tot):
        """gesagt: (gelingen, gefahr) vor der eigenen Berichtigung"""
        verb, stand = handlung.partition(":")[0], kenntnis(wissen)
        b = self.bilanz.setdefault((verb, stand), [0, 0, 0.0])
        for i, x in enumerate((1, ok, self.sage("gelingen", handlung, wissen, gesagt[0]))):
            b[i] += x
        for frage, wert, war in (("gelingen", gesagt[0], ok), ("gefahr", gesagt[1], tot)):
            for k in self._pfad(frage, verb, stand, wert):
                s = self.irrtum.setdefault(k, [0.0, 0])
                s[0] += war - wert
                s[1] += 1

    @staticmethod
    def ungewiss(p):
        """1 = völlig offen, ob es klappt; 0 = der Ausgang steht fest"""
        return 4 * p * (1 - p)

    def fakten(self):
        """Das Selbstbild als Fakten fürs Sprechen, je Fähigkeit einer, das am besten Bekannte zuerst.

        urteil: "kann" (ab 90 %), "unsicher", "selten" (unter 50 %), "nie geklappt", "zu wenig probiert" (unter 10 Versuche)
        neigung: "richtig", "überschätzt", "unterschätzt" oder None, wenn es dafür zu wenig weiß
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
            else:
                urteil = "kann" if ok / n >= 0.9 else "unsicher" if ok / n >= 0.5 else "selten"
                d = (ok - gesagt) / n
                neigung = "richtig" if abs(d) < 1 / math.sqrt(n) else "unterschätzt" if d > 0 else "überschätzt"
            o.append({"art": "selbst", "faehigkeit": verb, "urteil": urteil, "klappt": round(ok / n, 2) if n else None,
                      "versuche": n, "fehlschlaege": fehl, "neigung": neigung})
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
