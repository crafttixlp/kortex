"""Regeln mit Vertrauenskonto, die gemeinsam abstimmen. Kennt weder Dinge noch Wesen.

Vermuten: Immer wenn sich die Zahl der Fälle verdoppelt hat, sucht es mit ../regelfinder.py neue Regeln, je Ausgang für sich, also auch überlappende.
Prüfen:   Jede Regel sagt die Fälle voraus, die NACH ihr kamen. Wer besser ist als bloßes Mitzählen, sammelt Bits auf seinem Konto.
Benutzen: Mitreden darf eine Regel erst ab PROBE Bits. Sinkt das Konto wieder darunter, schweigt sie.
Abstimmen: Alle Regeln, die gerade gelten, verschieben gemeinsam die Aussichten, jede nach ihrem gelernten Gewicht.
           Gelernt wird ein Gewicht nur an Fällen, in denen die Regel galt (Idee: OneLife, Khan u. a. 2025).
"""
import sys
from pathlib import Path

import numpy as np

sys.path.append(str(Path(__file__).resolve().parents[1]))
from regelfinder import _regel, finde           # noqa: E402

PROBE = 3.0             # so viele Bits muss sich eine Regel an neuen Fällen verdienen
ERSTE = 24              # vorher vermutet es nichts
HALB = 2.0              # so viele gedachte Fälle nach dem üblichen Verlauf bekommt jede Regel dazu
ZUEGEL = 0.2            # hält die Gewichte klein
JE_AUSGANG = 6          # Regeln je Ausgang und Suche
PAARE = 40              # so viele einfache Vermutungen (eine oder zwei Bedingungen) je Suche


def _zaehle(y, k):
    return np.bincount(y, minlength=k).astype(float)


class Abstimmung:
    def __init__(self, M, y, k, probe=PROBE):
        """M: (fälle, merkmale) in der Reihenfolge, in der sie erlebt wurden; y: Ausgang 0..k-1"""
        self.k, n = k, len(y)
        self.grund = (_zaehle(y, k) + 0.5) / (n + 0.5 * k)
        gesehen, self.regeln = {}, []                                # bedingungen -> ab wann geprüft
        m = ERSTE
        while m <= n * 0.75:
            for bed in self._suche(M[:m], y[:m]):
                gesehen.setdefault(bed, m)
            m *= 2
        self.vermutet = len(gesehen)
        konten = []
        for bed, ab in gesehen.items():
            t = M[:, bed].all(1)
            vorher, danach = t.copy(), t.copy()
            vorher[ab:], danach[:ab] = False, False
            if danach.any():
                p, z = self._sicht(y[vorher]), y[danach]
                stand, konto = _zaehle(y[vorher], k), 0.0            # Fall für Fall, lernt dabei weiter
                g = _zaehle(y[:ab], k) + 0.5
                for a in z:
                    q = (stand + HALB * self.grund) / (stand.sum() + HALB)
                    konto += np.log2(q[a] * g.sum() / g[a])
                    stand[a] += 1
                    g[a] += 1
                if konto >= probe:
                    konten.append((bed, ab, konto, self._sicht(y[t]), int(t.sum())))
        self.regeln = konten
        self.gewicht = np.zeros(len(konten))
        if konten:
            self._wiege(M, y)

    def _sicht(self, y):
        z = _zaehle(y, self.k)
        return (z + HALB * self.grund) / (z.sum() + HALB)

    def _einfach(self, M, y):
        """Alle einzelnen und paarweisen Bedingungen auf einmal: Welche verschieben die Aussichten am meisten? Ob das kein Zufall war, zeigt das Konto."""
        E = M[:, :M.shape[1] // 2].astype(np.float32)
        E = E[:, (da := np.nonzero((E.sum(0) >= 3) & (E.sum(0) < len(y)))[0])]
        Z = np.stack([E[y == z].T @ E[y == z] for z in range(self.k)])          # (ausgang, a, b): wie oft kamen a und b zusammen vor
        n, g = Z.sum(0), (_zaehle(y, self.k) + .5) / (len(y) + .5 * self.k)
        q = (Z + HALB * g[:, None, None]) / (n + HALB)
        nutzen = (Z * np.log2(q / g[:, None, None])).sum(0)
        allein = np.diag(nutzen).copy()
        nutzen = np.triu(np.where(nutzen > np.maximum(allein[:, None], allein) + 1, nutzen, 0), 1) + np.diag(allein)
        for j in np.argsort(-nutzen, axis=None)[:PAARE]:
            a, b = divmod(int(j), len(da))
            if nutzen[a, b] > 1:
                yield tuple(sorted({int(da[a]), int(da[b])}))

    def _suche(self, M, y):
        yield from self._einfach(M, y)
        V = M[:, None]
        for bed, *_ in finde(V, y, int(_zaehle(y, self.k).argmax())):
            yield bed
        for z in np.unique(y):
            offen = np.ones(len(y), bool)
            for _ in range(JE_AUSGANG):
                f = np.nonzero(offen)[0]
                ja = y[f] == z
                if ja.sum() < 2 or ja.all():
                    break
                bed, _ = _regel(V[f], ja)
                if not bed:
                    break
                yield bed
                offen[f[M[f][:, list(bed)].all(1) & ja]] = False     # nur Erklärtes herausnehmen: Regeln dürfen sich überschneiden

    def _aktiv(self, M):
        return np.column_stack([M[:, r[0]].all(1) for r in self.regeln]).astype(np.float32)

    def _wiege(self, M, y):
        """Gewichte so, dass die Vorhersagen neuer Fälle möglichst gut werden (jede Regel nur an Fällen nach ihr)."""
        A = self._aktiv(M)
        ab = np.array([r[1] for r in self.regeln])
        A = A * (np.arange(len(y))[:, None] >= ab)
        f = np.nonzero(A.any(1))[0]
        A, y = A[f], y[f]
        L = np.log(np.array([r[3] for r in self.regeln]) / self.grund)          # (regeln, ausgänge)
        w, m, v = np.full(len(ab), .5), 0.0, 0.0
        eins = np.eye(self.k)[y]
        for i in range(1, 301):
            s = (A * w) @ L + np.log(self.grund)
            p = np.exp(s - s.max(1, keepdims=True))
            p /= p.sum(1, keepdims=True)
            g = (A * ((p - eins) @ L.T)).sum(0) / len(y) + ZUEGEL * w / np.sqrt(len(y))
            m, v = .9 * m + .1 * g, .99 * v + .01 * g * g
            w = np.maximum(0, w - .05 * (m / (1 - .9 ** i)) / (np.sqrt(v / (1 - .99 ** i)) + 1e-8))
        self.gewicht = w

    def wahr(self, M):
        if not self.regeln:
            return np.tile(self.grund, (len(M), 1))
        L = np.log(np.array([r[3] for r in self.regeln]) / self.grund)
        s = (self._aktiv(M) * self.gewicht) @ L + np.log(self.grund)
        p = np.exp(s - s.max(1, keepdims=True))
        return p / p.sum(1, keepdims=True)

    def text(self, fragen, ausgaenge):
        for i in np.argsort([-r[2] for r in self.regeln]):
            bed, ab, konto, p, n = self.regeln[i]
            z = np.argsort(-p)[:2]
            yield f"{' und '.join(fragen[j] for j in bed)}: " + ", ".join(f"{ausgaenge[a]} {p[a]:.0%}" for a in z) + f"  (Konto {konto:.0f} Bits, Gewicht {self.gewicht[i]:.2f}, {n} Fälle)"


class Liste:
    """Zum Vergleich: der bisherige Regelfinder, die erste passende Regel gilt."""
    def __init__(self, M, y, k):
        self.k, self.sonst = k, int(_zaehle(y, k).argmax())
        self.grund = (_zaehle(y, k) + 0.5) / (len(y) + 0.5 * k)
        self.liste = finde(M[:, None], y, self.sonst)
        wer = self._wer(M)
        self.p = np.array([(_zaehle(y[wer == i], k) + HALB * self.grund) / ((wer == i).sum() + HALB) for i in range(len(self.liste) + 1)])

    def _wer(self, M):
        wer = np.full(len(M), len(self.liste))
        for i in range(len(self.liste) - 1, -1, -1):
            wer[M[:, self.liste[i][0]].all(1)] = i
        return wer

    def wahr(self, M):
        return self.p[self._wer(M)]
