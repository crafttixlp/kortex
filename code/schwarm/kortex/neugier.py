"""Neugier: Geh dorthin, wo es noch Neues gibt UND wo du bisher etwas lernen konntest (Neues x Lernbarkeit²).

Neu ist eine Handlung, wenn sie nie versucht wurde, oder wenn seit den Fehlschlägen etwas Wichtiges
dazugekommen ist (neues Werkzeug, mehr Material).
Lernbar ist sie, wenn das Weltmodell ihren Ausgang meistens richtig vorhersagt. Reiner Zufall wird so langweilig.
"""
from bisect import bisect_right

STUFEN = (1, 2, 3, 4, 6, 8, 12, 16)


def stufe(n):
    return bisect_right(STUFEN, n)


# Fakten als Bits, damit der Vergleich mit allen Fehlschlägen schnell geht: je Fakt 8 Bit, eines je Mengenstufe.
PLATZ = {}                      # fakt -> Stelle seines ersten Bits
ECKEN = [stufe(n) for n in range(17)]


def _bits(fakten):
    """-> (vorhanden, höchste Stufe, alle Stufen), jeweils als Zahl"""
    da = hoch = alle = 0
    for k, v in fakten:
        p = PLATZ.get(k)
        if p is None:
            p = PLATZ[k] = 8 * len(PLATZ)
        s = ECKEN[int(v)] if v < 17 else 8
        da |= 1 << p
        hoch |= 1 << p + s - 1
        alle |= (1 << s) - 1 << p
    return da, hoch, alle


def vorhersage(modell, h, lage):
    voraus, folgen, p, _ = modell.erwarte(h)
    ok = p >= 0.5 and all(lage.get(k, 0) >= n for k, n in voraus.items())
    return ausgang(ok, {k: m for k, (pk, m) in folgen.items() if pk >= 0.5})


def ausgang(ok, delta):
    return ok, frozenset(k for k, v in delta.items() if v > 0 and k.startswith(("hat:", "in:", "besiegt:"))) if ok else None


class Neugier:
    def __init__(self):
        self.treffer = {}       # handlung -> (richtige Vorhersagen, Vorhersagen)
        self.neu = {}           # handlung -> gleitender Anteil neuer Ausgänge
        self.gesehen = {}       # handlung -> schon erlebte Ausgänge
        self._merk = None, None # Bits der jetzigen Lage je Fähigkeit
        self.verben = {}        # fähigkeit -> (versuchte Argumente, davon je gelungen)

    def lerne(self, handlung, erwartet, erlebt, ort=None):
        """ort: das Gebiet, falls es sich geändert hat. Unbekannte Gebiete zählen als neu."""
        v = self.verben.setdefault(handlung.partition(":")[0], (set(), set()))
        v[0].add(handlung)
        if erlebt[0]:
            v[1].add(handlung)
        r, n = self.treffer.get(handlung, (1, 1))
        self.treffer[handlung] = (r + (erwartet == erlebt), n + 1)
        g = self.gesehen.setdefault(handlung, set())
        alt = self.neu.get(handlung, 1.0)
        self.neu[handlung] = alt + 0.3 * (((erlebt, ort) not in g) - alt)
        g.add((erlebt, ort))

    def wert(self, handlung, jetzt, modell, dazu=None):
        """jetzt: mögliche Ursachen in der Lage, in der die Handlung versucht würde."""
        w = modell.wissen.get(handlung)
        if w and w.gut:
            r, n = self.treffer.get(handlung, (1, 1))
            return self.neu.get(handlung, 1.0) * max(0.2, r / n) ** 2
        # Noch nie gelungen: Wie oft gelang die Fähigkeit mit einem anderen Argument?
        versucht, gelungen = self.verben.get(handlung.partition(":")[0], ((), ()))
        aussicht = (len(gelungen) + 1) / (len(versucht) + 1)
        if w is None:
            return aussicht
        return aussicht * (1 - 0.6 ** self.neues(handlung, jetzt, modell, dazu)) / (1 + w.fehler) ** 0.5

    def neues(self, handlung, jetzt, modell, dazu=None):
        """Wie viel Wichtiges ist jetzt da, das bei jedem Fehlschlag fehlte? 0 = genau so schon gescheitert.

        dazu: Fakten, die zusätzlich da wären (gehen vor). jetzt darf zwischen zwei Aufrufen nicht verändert werden."""
        w = modell.wissen[handlung]
        verb, _, arg = handlung.partition(":")
        if self._merk[0] is not jetzt:
            self._merk = jetzt, {}
        wichtig, nur_arg = modell.gewicht(verb)
        mein_ort = "nahe:" + arg

        def zaehlt(k):
            return wichtig is None or k.partition(":")[0] in wichtig
        if verb not in self._merk[1]:
            self._merk[1][verb] = _bits((k, v) for k, v in jetzt.items()
                                        if zaehlt(k) and not (nur_arg and k.startswith("nahe:")))
        da, hoch, _ = self._merk[1][verb]
        mehr = [(k, v) for k, v in (dazu or {}).items() if zaehlt(k) and not (nur_arg and k.startswith("nahe:") and k != mein_ort)]
        if nur_arg and mein_ort in jetzt and zaehlt(mein_ort):
            mehr.append((mein_ort, 1))
        for x in mehr:
            d, o, _ = _bits((x,))
            weg = ~(d * 255)
            da, hoch = da & weg | d, hoch & weg | o
        best = 1e9
        for f in w.schlecht:
            if f.bits is None:
                f.bits = _bits(f.items())
            fehlte = (da & ~f.bits[0]).bit_count()
            if fehlte < best:                   # neu: 1 Punkt, deutlich mehr davon: 0,3
                z = fehlte + 0.3 * ((hoch & ~f.bits[2]).bit_count() - fehlte)
                if z < best:
                    best = z
                    if not z:
                        break
        return best

    @staticmethod
    def sammelwert(fakt, lage, gebraucht):
        """Mehr von etwas zu haben macht alte Fehlschläge wieder spannend; Nützliches zuerst."""
        s = stufe(lage.get(fakt, 0))
        if s >= len(STUFEN):
            return 0
        return 1 / (1 + s) if fakt in gebraucht else 1 / (1 + 2 * s) ** 2
