"""Übt das kleine Netz.  python -m sprechen.ueben <ziel.json> <saetze.jsonl> ...   Braucht numpy."""
import base64
import json
import sys

import numpy as np

from .netz import EIN, KNOTEN, zellen
from .woerter import Woerter


def uebe(saetze, saat=0, epochen=40, rate=0.01, schrumpfen=1e-3):
    w, r = Woerter(), np.random.default_rng(saat)
    arten, themen = sorted({s["art"] for s in saetze}), sorted({s["thema"] or "" for s in saetze})
    x = np.zeros((len(saetze), EIN), np.float32)
    for i, s in enumerate(saetze):
        z = zellen(s["text"], s["frage_davor"], w)
        x[i, z] = 1 / len(z) ** 0.5
    na = len(arten)
    y = np.zeros((len(saetze), na + len(themen)), np.float32)
    for i, s in enumerate(saetze):
        y[i, arten.index(s["art"])] = y[i, na + themen.index(s["thema"] or "")] = 1
    p = [r.normal(0, 0.3, (EIN, KNOTEN)), np.zeros(KNOTEN), r.normal(0, 0.1, (KNOTEN, y.shape[1])), np.zeros(y.shape[1])]
    g1, g2, t = [np.zeros_like(q) for q in p], [np.zeros_like(q) for q in p], 0
    for _ in range(epochen):
        for teil in np.array_split(r.permutation(len(x)), max(1, len(x) // 32)):
            xx = x[teil] * (r.random((len(teil), EIN)) > 0.2)       # Eingänge zufällig weglassen: lernt nicht auswendig
            h = np.tanh(xx @ p[0] + p[1])
            o = h @ p[2] + p[3]
            q = np.concatenate([np.exp(a - a.max(1, keepdims=True)) / np.exp(a - a.max(1, keepdims=True)).sum(1, keepdims=True)
                                for a in (o[:, :na], o[:, na:])], 1)
            d = (q - y[teil]) / len(teil)
            dh = d @ p[2].T * (1 - h * h)
            grad = [xx.T @ dh + schrumpfen * p[0], dh.sum(0), h.T @ d + schrumpfen * p[2], d.sum(0)]
            t += 1
            for w0, g, a, b in zip(p, grad, g1, g2):
                a += 0.1 * (g - a)
                b += 0.001 * (g * g - b)
                w0 -= rate * (a / (1 - 0.9 ** t)) / (np.sqrt(b / (1 - 0.999 ** t)) + 1e-8)
    d = {"arten": arten, "themen": themen}
    for k, q in zip("abcd", p):
        m = float(np.abs(q).max()) / 127 or 1.0
        d[k], d["mass_" + k] = base64.b64encode(np.round(q / m).astype(np.int8).tobytes()).decode(), m
    return d


if __name__ == "__main__":
    s = [json.loads(z) for f in sys.argv[2:] for z in open(f, encoding="utf-8")]
    with open(sys.argv[1], "w") as f:
        json.dump(uebe(s), f)
    print(len(s), "Sätze")
