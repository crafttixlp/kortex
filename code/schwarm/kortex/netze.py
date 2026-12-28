"""Wachsende Netze: Wo die Regeln oft falsch liegen, legt sich das Gehirn ein kleines Netz an.

Je Fähigkeit zwei mögliche Netze: "gelingen" (klappt es?) und "schaden" (wie viel Leben kostet es?).
Alle Handlungen einer Fähigkeit teilen sich das Netz, z. B. alle Gegner bei "angreifen": So reicht wenig Erfahrung.
1. Nach jedem Versuch wird verglichen, was die Regel vorhergesagt hatte und was geschah.
2. Liegt die Regel oft daneben, wird ein Netz mit 3/4 der Erfahrung geübt und am zurückgehaltenen Viertel geprüft.
3. Nur wenn es dort klar besser ist als Regel und Durchschnitt, darf es mitreden.
4. Danach wird weiter verglichen. Wird es schlechter als die Regel, fliegt es raus.
Braucht numpy, sonst nichts.
"""
import os
import zlib

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import numpy as np      # noqa: E402

MINDESTENS = 24         # Versuche, bevor ein Netz in Frage kommt
FENSTER = 600
FEHLER_AB = {"gelingen": 0.04, "schaden": 0.003}    # mittlerer quadrierter Fehler der Regel
GRUND = ("leben", "hunger", "nacht", "ziel_zahl", "ziel_abstand", "ziel_leben", "andere_zahl", "andere_nah")
KNOTEN, EPOCHEN, LERNRATE, SCHRUMPFEN, STIMMEN = 12, 200, 0.03, 0.003, 3


class Netz:
    """Drei winzige Netze mit einer versteckten Schicht, die gemeinsam abstimmen."""

    def __init__(self, x, y, zufall):
        spalten = {k for m in x for k in m}
        a = {k: np.array([m.get(k, 0.0) for m in x]) for k in sorted(spalten)}
        def nutzen(k):
            v = a[k]
            return abs(np.corrcoef(v, y)[0, 1]) if v.std() > 0.05 and y.std() > 0 else 0.0
        extra = sorted((k for k in a if k not in GRUND), key=lambda k: (-nutzen(k), k))[:12]
        self.namen = [k for k in GRUND if k in a and a[k].std() > 0.01] + [k for k in extra if nutzen(k) > 0.1]
        self.mitte = np.array([a[k].mean() for k in self.namen])
        self.breite = np.array([a[k].std() + 0.05 for k in self.namen])
        self._ueben(self._zahlen(x), y, zufall)

    def _zahlen(self, x):
        roh = np.array([[m.get(k, 0.0) for k in self.namen] for m in x]).reshape(len(x), len(self.namen))
        return np.clip((roh - self.mitte) / self.breite, -4, 4)

    def _vor(self, z):
        h = np.tanh(z @ self.p[0] + self.p[1])                          # (stimme, versuch, knoten)
        return h, 1 / (1 + np.exp(-np.clip((h @ self.p[2] + self.p[3])[..., 0], -30, 30)))

    def _ueben(self, z, y, zufall):
        f, m = z.shape[1], np.clip(y.mean(), 0.02, 0.98)
        self.p = [zufall.normal(0, 1 / max(f, 1) ** 0.5, (STIMMEN, f, KNOTEN)), zufall.normal(0, 0.5, (STIMMEN, 1, KNOTEN)),
                  np.zeros((STIMMEN, KNOTEN, 1)), np.full((STIMMEN, 1, 1), np.log(m / (1 - m)))]
        g1, g2 = [np.zeros_like(q) for q in self.p], [np.zeros_like(q) for q in self.p]
        for i in range(1, EPOCHEN + 1):
            h, aus = self._vor(z)
            d = ((aus - y) / len(y))[..., None]                         # Kreuzentropie, auch für Anteile 0..1
            dh = d @ self.p[2].transpose(0, 2, 1) * (1 - h * h)
            grad = [z.T @ dh + SCHRUMPFEN * self.p[0], dh.sum(1, keepdims=True),
                    h.transpose(0, 2, 1) @ d + SCHRUMPFEN * self.p[2], d.sum(1, keepdims=True)]
            for q, g, a, b in zip(self.p, grad, g1, g2):
                a += 0.1 * (g - a)
                b += 0.001 * (g * g - b)
                q -= LERNRATE * (a / (1 - 0.9 ** i)) / (np.sqrt(b / (1 - 0.999 ** i)) + 1e-8)

    def sage(self, x):
        return self._vor(self._zahlen(x))[1].mean(0)


class Akte:
    """Erfahrung und, falls vorhanden, Netz für eine Fähigkeit und eine Frage."""

    def __init__(self):
        self.x, self.y, self.regel = [], [], []
        self.netz, self.rest, self.naechste = None, None, MINDESTENS
        self.probe = []                         # (fehler regel, fehler netz) seit das Netz mitredet


class WachsendeNetze:
    def __init__(self, saat=0, immer=False):
        """immer=True: Netze überall, ohne Auswahl und ohne Prüfung (nur zum Vergleich)."""
        self.saat, self.immer, self.akten = saat, immer, {}
        self.angelegt = self.verworfen = self.entfernt = 0

    @staticmethod
    def _teile(handlung, x):
        verb, _, arg = handlung.partition(":")
        return verb, {**x, "arg:" + arg: 1.0} if arg else x

    def lerne(self, handlung, x, ok, verlust, regel_p, regel_verlust):
        verb, x = self._teile(handlung, x)
        for frage, y, r in (("gelingen", float(ok), regel_p), ("schaden", min(1.0, verlust), regel_verlust)):
            a = self.akten.setdefault((verb, frage), Akte())
            if a.netz:
                a.probe = (a.probe + [((r - y) ** 2, (float(a.netz.sage([x])[0]) - y) ** 2)])[-30:]
                if not self.immer and len(a.probe) >= 12 and sum(n for _, n in a.probe) > sum(q for q, _ in a.probe):
                    a.netz, a.probe, a.naechste = None, [], int(len(a.y) * 1.5) + 1
                    self.entfernt += 1
            a.x.append(x)
            a.y.append(y)
            a.regel.append(r)
            if len(a.y) >= a.naechste:
                self._wachse(verb, frage, a)

    def _wachse(self, verb, frage, a):
        n = len(a.y)
        a.naechste = int(n * 1.3) + 1
        x, y, r = a.x[-FENSTER:], np.array(a.y[-FENSTER:]), np.array(a.regel[-FENSTER:])
        if y.std() == 0 or (not self.immer and not a.netz and ((r - y)[-60:] ** 2).mean() < FEHLER_AB[frage]):
            return                              # die Regel ist gut genug
        zufall = np.random.default_rng([self.saat, n, zlib.crc32(f"{verb}/{frage}".encode())])
        teil = zufall.permutation(len(y)) % 4
        # Reihum zurückhalten: Jeder Versuch wird von einem Netz vorhergesagt, das ihn nie gesehen hat.
        aus = np.zeros(len(y))
        for t in range(4):
            ueb, pr = np.flatnonzero(teil != t), np.flatnonzero(teil == t)
            aus[pr] = Netz([x[i] for i in ueb], y[ueb], zufall).sage([x[i] for i in pr])
        if not self.immer:
            fremd = np.array([y[teil != t].mean() for t in range(4)])[teil]
            fn = (aus - y) ** 2
            for fr in ((r - y) ** 2, (fremd - y) ** 2):
                d = fr - fn
                if d.mean() < 0.1 * fr.mean() or d.mean() < 1.65 * d.std() / len(d) ** 0.5:
                    self.verworfen += 1
                    a.netz, a.probe = None, []
                    return
        self.angelegt += a.netz is None
        a.netz, a.rest = Netz(x, y, zufall), np.sort(y - aus)

    def gelingen(self, handlung, x):
        """-> Wahrscheinlichkeit oder None, wenn hier kein Netz mitredet."""
        verb, x = self._teile(handlung, x)
        a = self.akten.get((verb, "gelingen"))
        return float(a.netz.sage([x])[0]) if a and a.netz else None

    def risiko(self, handlung, x, leben):
        """Anteil der Fälle, in denen der erwartete Schaden plus übliche Abweichung tödlich wäre."""
        verb, x = self._teile(handlung, x)
        a = self.akten.get((verb, "schaden"))
        return float((a.netz.sage([x])[0] + a.rest >= leben).mean()) if a and a.netz else None

    def aktiv(self):
        return sorted(k for k, a in self.akten.items() if a.netz)
