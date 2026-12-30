"""Findet aus Fällen selbst eine geordnete Liste von Wenn-dann-Regeln. Kennt keine Blöcke und keine Wesen.

Ein Fall = lauter Ja/Nein-Merkmale in einer oder mehreren Ansichten (z. B. viermal gedreht) und was herauskam.
Eine Regel gilt, wenn alle ihre Bedingungen in derselben Ansicht zutreffen.
Vermuten: Bedingung für Bedingung dazunehmen, solange das mehr erklärt, als sie zu nennen kostet.
Kürzen: Was nichts beiträgt, fliegt raus. Behalten: nur, was öfter stimmt als nicht und kaum Zufall sein kann.
"""
import math

import numpy as np

HOECHSTENS = 8          # Bedingungen je Regel
STRAHL = 3              # so viele angefangene Vermutungen verfolgt es zugleich


def _treffer(M, bed):
    """M: (fälle, ansichten, merkmale). -> je Fall: gilt die Regel?"""
    return M[:, :, list(bed)].all(2).any(1) if bed else np.ones(len(M), bool)


def _nutzen(p, n, P, N):
    """Wie viele Bits erklärt die Regel (p richtig, n falsch), wenn sonst P zu N gilt?"""
    if not p:
        return 0.0
    q, b = p / (p + n), P / (P + N)
    d = q * math.log2(q / b) + ((1 - q) * math.log2((1 - q) / (1 - b)) if q < 1 and b < 1 else 0)
    return (p + n) * d if q > b else 0.0


def _regel(M, ja):
    P, N = int(ja.sum()), int((~ja).sum())
    preis = math.log2(M.shape[2])
    strahl, best = [((), np.ones(M.shape[:2], bool))], (0.0, ())
    for tiefe in range(1, HOECHSTENS + 1):
        neu = {}
        for bed, lebt in strahl:
            f = np.nonzero(lebt.any(1))[0]
            t = (M[f] & lebt[f][:, :, None]).any(1)                 # (fälle, merkmale)
            p, a = t[ja[f]].sum(0), t.sum(0)
            with np.errstate(divide="ignore", invalid="ignore"):
                q, b = p / np.maximum(a, 1), P / (P + N)
                d = np.where(p > 0, q * np.log2(np.maximum(q, 1e-12) / b), 0) + np.where(q < 1, (1 - q) * np.log2(np.maximum(1 - q, 1e-12) / max(1 - b, 1e-12)), 0)
            wert = np.where(q > b, a * d, 0) - preis * tiefe
            for j in np.argsort(-wert, kind="stable")[:STRAHL]:
                if j not in bed and p[j]:
                    neu.setdefault(tuple(sorted((*bed, int(j)))), (float(wert[j]), bed, int(j), lebt))
        strahl = []
        for b2, (wert, bed, j, lebt) in sorted(neu.items(), key=lambda x: (-x[1][0], x[0]))[:STRAHL]:
            strahl.append((b2, lebt & M[:, :, j]))
            if wert > best[0]:
                best = wert, b2
        if not strahl:
            break
    bed = list(best[1])
    wert = lambda b: (lambda t: _nutzen(int((t & ja).sum()), int((t & ~ja).sum()), P, N) - preis * len(b))(_treffer(M, b))
    while len(bed) > 1:                                             # kürzen
        w, j = max((wert([x for x in bed if x != j]), j) for j in bed)
        if w < wert(bed):
            break
        bed.remove(j)
    return tuple(bed), best[0]


def finde(M, y, sonst, hoechstens=40):
    """-> [(bedingungen, ergebnis, richtig, gilt)] in der Reihenfolge, in der sie gelten; sonst gilt `sonst`"""
    offen, liste = np.ones(len(y), bool), []
    while len(liste) < hoechstens:
        f = np.nonzero(offen)[0]
        kandidaten = []
        for z in np.unique(y[f]):
            ja = y[f] == z
            if z == sonst or ja.all():
                if ja.all():
                    kandidaten = []
                    break
                continue
            bed, wert = _regel(M[f], ja)
            if bed:
                t = _treffer(M[f], bed)
                p, a = int((t & ja).sum()), int(t.sum())
                if p >= 2 and (p + 1) / (a + 2) > 0.5 and p > int((t & (y[f] == sonst)).sum()):
                    kandidaten.append((wert, bed, int(z), p, a, t))
        if not kandidaten:
            break
        _, bed, z, p, a, t = max(kandidaten, key=lambda k: k[0])
        liste.append((bed, z, p, a))
        offen[f[t]] = False
    return liste


def wende_an(liste, M, sonst):
    """-> (vorhersage, nummer der Regel oder -1)"""
    r, wer = np.full(len(M), sonst), np.full(len(M), -1)
    for i, (bed, z, _, _) in enumerate(liste):
        t = (wer < 0) & _treffer(M, bed)
        r[t], wer[t] = z, i
    return r, wer
