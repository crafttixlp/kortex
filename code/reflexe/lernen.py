"""Üben: Zwei kleine Netze je Fertigkeit. Die "hand" wählt in jedem Tick eine Bewegung, das "gefuehl"
schätzt, wie gut der Sturz ausgeht. Nach jeder Runde Stürze wird häufiger, was besser lief als erwartet.

Es bekommt keine Regel über Reichweite, Timing oder Wasser, nur Sinne und das Ergebnis (Verfahren: PPO).
Dasselbe Verfahren mit denselben Einstellungen für alle Fertigkeiten.
"""
import json
import numpy as np
from fallwelt import AKTIONEN, SINNE, Fallwelt


class Netz:
    def __init__(self, rng, aus, breit=48):
        g = [len(SINNE), breit, breit, aus]
        self.p = []
        for i, (a, b) in enumerate(zip(g, g[1:])):
            self.p += [rng.normal(0, (2 / a) ** 0.5 * (0.05 if i == 2 else 1), (a, b)).astype(np.float32), np.zeros(b, np.float32)]
        self.m = [np.zeros_like(x) for x in self.p]
        self.s = [np.zeros_like(x) for x in self.p]
        self.k = 0

    def __call__(self, x):
        for i in (0, 2):
            x = np.maximum(0, x @ self.p[i] + self.p[i + 1])
        return x @ self.p[4] + self.p[5]

    def lerne(self, x, steigung, rate):
        """steigung(ausgabe) liefert, wie sich jede Ausgabe ändern soll."""
        h1 = np.maximum(0, x @ self.p[0] + self.p[1])
        h2 = np.maximum(0, h1 @ self.p[2] + self.p[3])
        d = steigung(h2 @ self.p[4] + self.p[5]).astype(np.float32) / len(x)
        e2 = (d @ self.p[4].T) * (h2 > 0)
        e1 = (e2 @ self.p[2].T) * (h1 > 0)
        gr = [x.T @ e1, e1.sum(0), h1.T @ e2, e2.sum(0), h2.T @ d, d.sum(0)]
        stark = max(1.0, sum(float((g * g).sum()) for g in gr) ** 0.5 / 0.5)
        self.k += 1
        for i, g in enumerate(gr):
            g = g / stark
            self.m[i] += 0.1 * (g - self.m[i])
            self.s[i] += 0.001 * (g * g - self.s[i])
            self.p[i] -= rate * (self.m[i] / (1 - 0.9 ** self.k)) / (np.sqrt(self.s[i] / (1 - 0.999 ** self.k)) + 1e-6)

    def kopie(self):
        n = object.__new__(Netz)
        n.p, n.m, n.s, n.k = [x.copy() for x in self.p], [x.copy() for x in self.m], [x.copy() for x in self.s], self.k
        return n


class Reflex:
    def __init__(self, rng):
        self.hand, self.gefuehl = Netz(rng, len(AKTIONEN)), Netz(rng, 1)

    def kopie(self):
        r = object.__new__(Reflex)
        r.hand, r.gefuehl = self.hand.kopie(), self.gefuehl.kopie()
        return r


def anteile(z):
    e = np.exp(z - z.max(1, keepdims=True))
    return e / e.sum(1, keepdims=True)


def spiele(faelle, ding, rng, waehle):
    """Lässt eine Steuerung alle Stürze machen; gibt die Welt am Ende zurück."""
    w = Fallwelt(faelle, ding, rng)
    w.vorhersage = None
    while not w.fertig.all():
        a, v = waehle(w)
        if w.vorhersage is None:
            w.vorhersage = v
        w.schritt(a)
    return w


def geuebt(reflex):
    def f(w):
        x = w.sehe().astype(np.float32)
        return reflex.hand(x).argmax(1), reflex.gefuehl(x)[:, 0]
    return f


def uebe(ding, ziehe_faelle, stuerze, rng, reflex=None, gruppe=1000, bericht=None, tempo=3e-3, mut=0.01):
    """Übt so viele Stürze und behält die Fassung, mit der es beim Üben am besten klappte."""
    r = reflex.kopie() if reflex else Reflex(rng)
    bester, best, gemacht, runde = r.kopie(), -9.0, 0, 0
    while gemacht < stuerze:
        rest = 1 - gemacht / stuerze
        w = Fallwelt(ziehe_faelle(rng, gruppe), ding, rng)
        X, A, P, V, R, D = [], [], [], [], [], []
        while not w.fertig.all():
            x = w.sehe().astype(np.float32)
            p = anteile(r.hand(x))
            a = np.minimum((p.cumsum(1) < rng.random((w.n, 1))).sum(1), len(AKTIONEN) - 1)
            da = ~w.fertig
            _, lohn = w.schritt(a)
            X.append(x); A.append(a); P.append(p[np.arange(w.n), a]); V.append(r.gefuehl(x)[:, 0]); R.append(lohn); D.append(da)
        # Vom Ende her: Was war besser oder schlechter als gefühlt?
        vor = np.zeros(gruppe); naechst = np.zeros(gruppe); G = [None] * len(X)
        for t in range(len(X) - 1, -1, -1):
            weiter = D[t + 1] if t + 1 < len(X) else np.zeros(gruppe, bool)
            vor = R[t] + weiter * naechst - V[t] + 0.95 * weiter * vor
            naechst = V[t]
            G[t] = vor
        D = np.array(D)
        x, a, p, v, g = (np.array(q)[D] for q in (X, A, P, V, G))
        ziel, g = v + g, (g - g.mean()) / (g.std() + 1e-6)
        for _ in range(4):
            for z in np.array_split(rng.permutation(len(a)), max(1, len(a) // 2048)):
                reihe, ai, gi, pi = np.arange(len(z)), a[z], g[z], p[z]

                def hand(aus):
                    q = anteile(aus)
                    v_ = q[reihe, ai] / pi
                    zaehlt = np.where(gi > 0, v_ < 1.2, v_ > 0.8)     # nie zu weit auf einmal ändern
                    d = q * (v_ * gi * zaehlt)[:, None]
                    d[reihe, ai] -= v_ * gi * zaehlt
                    lq = np.log(q + 1e-9)                              # ein wenig Ausprobieren bleibt
                    return d + mut * rest * q * (lq - (q * lq).sum(1, keepdims=True))
                r.hand.lerne(x[z], hand, tempo * (0.1 + 0.9 * rest))
                r.gefuehl.lerne(x[z], lambda aus: aus - ziel[z][:, None], tempo * (0.1 + 0.9 * rest))
        gemacht += gruppe
        runde += 1
        if runde % 10 == 0:                                            # Probe ohne Herumprobieren, zählt als geübt
            q = spiele(ziehe_faelle(rng, 2000), ding, rng, geuebt(r)).lohn().mean()
            gemacht += 2000
            if q >= best:
                bester, best = r.kopie(), q
        if bericht:
            bericht(gemacht, r)
    return bester


def speichere(pfad, reflexe, **mehr):
    """Geübtes als Datei, die der Körper (Node) und jeder neue Kortex lesen kann."""
    d = {"art": "kortex-reflexe", "fassung": 1, "sinne": SINNE, "aktionen": AKTIONEN, **mehr,
         "fertigkeiten": {k: {t: [np.round(x.astype(float), 6).tolist() for x in getattr(r, t).p] for t in ("hand", "gefuehl")}
                          for k, r in reflexe.items()}}
    with open(pfad, "w") as f:
        json.dump(d, f)


def lade(pfad):
    with open(pfad) as f:
        d = json.load(f)
    if d["sinne"] != SINNE or d["aktionen"] != AKTIONEN:
        raise ValueError("Reflexe passen nicht zu diesem Körper")
    reflexe = {}
    for k, teile in d["fertigkeiten"].items():
        reflexe[k] = r = object.__new__(Reflex)
        for t, p in teile.items():
            n = object.__new__(Netz)
            n.p = [np.array(x, np.float32) for x in p]
            n.m, n.s, n.k = [np.zeros_like(x) for x in n.p], [np.zeros_like(x) for x in n.p], 0
            setattr(r, t, n)
    return reflexe
