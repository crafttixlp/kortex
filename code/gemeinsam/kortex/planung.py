"""Planung: rechnet im gelernten Weltmodell rückwärts vom Ziel, was jetzt der nächste sinnvolle Schritt ist.

Zuerst werden für jeden Fakt die geschätzten Kosten (Sekunden) bestimmt, ihn zu erreichen,
dann läuft der Plan vom Ziel zur ersten Handlung, deren Voraussetzungen schon erfüllt sind.
Nach jedem Schritt wird neu geplant.
"""
import math

UNENDLICH = float("inf")
RUNDEN = 40


class Plan:
    def __init__(self, lage, optionen, billig_zuerst=True):
        """optionen: {handlung: (voraus, folgen, p_ok, kosten)}"""
        self.lage, self.optionen, self.billig_zuerst = lage, optionen, billig_zuerst
        self.preis, self.weg = {}, {}           # Kosten je Einheit, beste Handlung dafür
        nutzer = {}
        for h, (voraus, _, _, _) in optionen.items():
            for k in voraus:
                nutzer.setdefault(k, set()).add(h)
        offen = set(optionen)
        for _ in range(RUNDEN):
            if not offen:
                break
            weiter = set()
            for h in sorted(offen):
                voraus, folgen, p, kosten = optionen[h]
                c = kosten / max(p, 1e-3) + self.kosten(voraus)
                if c == UNENDLICH:
                    continue
                for k, (pk, menge) in folgen.items():
                    neu = c / (pk * menge)
                    if neu < self.preis.get(k, UNENDLICH) * 0.999:
                        self.preis[k], self.weg[k] = neu, h
                        weiter |= nutzer.get(k, set())
            offen = weiter

    def kosten(self, bedarf, lage=None):
        s, lage = 0.0, self.lage if lage is None else lage
        for k, n in bedarf.items():
            fehlt = n - lage.get(k, 0)
            if fehlt > 0:
                s += self.preis.get(k, UNENDLICH) * fehlt
        return s

    def gesamt(self, ziele, verbraucht):
        """Grober Plan: Was braucht das ganze Vorhaben zusammen, über alle Zwischenschritte? -> {fakt: menge}

        verbraucht: Fakten, die beim Benutzen weniger werden; alles andere (Werkzeug, Orte) reicht einmal."""
        bedarf, habe, offen = {}, dict(self.lage), list(ziele.items())
        for _ in range(500):
            if not offen:
                break
            k, n = offen.pop(0)
            einmal = k not in verbraucht
            if einmal and k in bedarf:
                continue
            bedarf[k] = bedarf.get(k, 0) + n
            fehlt = n - habe.get(k, 0)
            if not einmal:
                habe[k] = max(0, habe.get(k, 0) - n)
            h = self.weg.get(k)
            if fehlt <= 0 or h is None or k.startswith(("nahe:", "in:")) and k in bedarf and bedarf[k] > n:
                continue
            voraus, folgen, _, _ = self.optionen[h]
            p, menge = folgen[k]
            mal = math.ceil(fehlt / max(p * menge, 1e-3) - 1e-9)
            habe[k] = habe.get(k, 0) + (mal * p * menge - fehlt if not einmal else fehlt)
            offen += [(v, m * mal if v in verbraucht else m) for v, m in voraus.items()]
        return bedarf

    def schritte(self, fakt):
        """Kette vom Ziel bis zur ersten ausführbaren Handlung (letzter Eintrag), oder None."""
        h = self.weg.get(fakt)
        return h and self.schritte_zu(h, {fakt})

    def schritte_zu(self, h, besucht=()):
        kette, besucht = [h], set(besucht)
        while True:
            fehlend = [k for k, n in self.optionen[h][0].items() if self.lage.get(k, 0) < n]
            if not fehlend:
                return kette
            # Erst Dinge besorgen, dann die Dimension, zuletzt hingehen: Nähe geht unterwegs verloren.
            rang = {"nahe": 0, "in": 1}
            if self.billig_zuerst:              # sonst läuft er zwischen zwei Zutaten hin und her, weil die ferne immer teurer ist
                fakt = min(fehlend, key=lambda k: (-rang.get(k.partition(":")[0], 2), self.preis.get(k, UNENDLICH), k))
            else:
                fakt = max(fehlend, key=lambda k: (rang.get(k.partition(":")[0], 2),
                                                   min(self.preis.get(k, UNENDLICH), 1e12), k))
            h = self.weg.get(fakt)
            if h is None or fakt in besucht:
                return None
            besucht.add(fakt)
            kette.append(h)


def aufschlag(kosten, risiko):
    """Impulsbremse: gefährliche Handlungen werden teuer."""
    return kosten / (1 - 0.95 * risiko) + 600 * risiko if risiko else kosten


def ist_fertig(lage, ziel):
    return lage.get(ziel[0], 0) >= ziel[1] - 1e-9


def entfernung(a, b):
    return math.dist(a, b)
