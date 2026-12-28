"""Übt die kleinen Netze. Braucht numpy.
python -m sprechen.ueben netz   <ziel.json> <aussagen.jsonl> ...     art und thema
python -m sprechen.ueben finder <ziel.json> <aussagen.jsonl> ...     welches Wort sagt was über die Person
python -m sprechen.ueben fragen <ziel.json> <fragen.jsonl> ...       Absicht einer Frage
"""
import base64
import json
import sys

import numpy as np

from . import finder, netz
from .verstehen import VERB
from .woerter import Woerter


def lerne(zellen, y, gruppen, ein, knoten, saat=0, epochen=40, rate=0.01, schrumpfen=1e-3, stapel=32):
    """zellen: aktive Eingänge je Beispiel, y: Zielnummer je Gruppe, gruppen: Größe jeder Ausgabegruppe"""
    r, n, m = np.random.default_rng(saat), len(zellen), sum(gruppen)
    ab = np.cumsum([0, *gruppen])
    ziel = np.zeros((n, m), np.float32)
    for g in range(len(gruppen)):
        ziel[np.arange(n), ab[g] + y[:, g]] = 1
    p = [r.normal(0, 0.3, (ein, knoten)).astype(np.float32), np.zeros(knoten, np.float32),
         r.normal(0, 0.1, (knoten, m)).astype(np.float32), np.zeros(m, np.float32)]
    g1, g2, t = [np.zeros_like(q) for q in p], [np.zeros_like(q) for q in p], 0
    for _ in range(epochen):
        for teil in np.array_split(r.permutation(n), max(1, n // stapel)):
            xx = np.zeros((len(teil), ein), np.float32)
            for i, j in enumerate(teil):
                xx[i, zellen[j]] = 1 / len(zellen[j]) ** 0.5
            xx *= r.random(xx.shape, np.float32) > 0.2              # Eingänge zufällig weglassen: lernt nicht auswendig
            h = np.tanh(xx @ p[0] + p[1])
            o = h @ p[2] + p[3]
            q = np.concatenate([(e := np.exp(o[:, a:b] - o[:, a:b].max(1, keepdims=True))) / e.sum(1, keepdims=True)
                                for a, b in zip(ab, ab[1:])], 1)
            d = (q - ziel[teil]) / len(teil)
            dh = d @ p[2].T * (1 - h * h)
            grad = [xx.T @ dh + schrumpfen * p[0], dh.sum(0), h.T @ d + schrumpfen * p[2], d.sum(0)]
            t += 1
            for w0, g, a, b in zip(p, grad, g1, g2):
                a += 0.1 * (g - a)
                b += 0.001 * (g * g - b)
                w0 -= rate * (a / (1 - 0.9 ** t)) / (np.sqrt(b / (1 - 0.999 ** t)) + 1e-8)
    d = {}
    for k, q in zip("abcd", p):
        s = float(np.abs(q).max()) / 127 or 1.0
        d[k], d["mass_" + k] = base64.b64encode(np.round(q / s).astype(np.int8).tobytes()).decode(), s
    return d


def uebe_netz(saetze, art="art", thema="thema", saat=0):
    w = Woerter()
    arten, themen = sorted({s[art] for s in saetze}), sorted({s.get(thema) or "" for s in saetze})
    y = np.array([[arten.index(s[art]), themen.index(s.get(thema) or "")] for s in saetze])
    z = [netz.zellen(s["text"], s.get("frage_davor"), w) for s in saetze]
    return {"arten": arten, "themen": themen, **lerne(z, y, [len(arten), len(themen)], netz.EIN, netz.KNOTEN, saat)}


def trifft(wort, wert, w):
    """Steht dieses Wort im Satz für diesen Wert?"""
    if len(wort) < 3:
        return wort == wert
    return wort == wert or w.grund(wort) == w.grund(wert) or VERB.get(wort) == wert or w.tippfehler(wort) == wert or (
        len(wort) > 4 and len(wert) > 4 and (wort[:-2] == wert[:len(wort) - 2] and abs(len(wort) - len(wert)) < 3))


def uebe_finder(saetze, saat=0):
    w, z, y, namen, fehlt = Woerter(), [], [], [""], 0
    for s in saetze:
        st, merk, ziel = finder.stuecke(s["text"]), {}, {}
        for f in s["fakten"]:
            if f[0] == "ist_ein":
                continue
            teile, da = f[1].split(), False
            for i, (x, _) in enumerate(st):
                if i not in ziel and any(trifft(x, t, w) for t in teile if len(t) > 3 or len(teile) == 1):
                    ziel[i], da = f[0], True
            fehlt += not da
        for i in range(len(st)):
            b = ziel.get(i, "")
            if b not in namen:
                namen.append(b)
            z.append(finder.zellen(st, i, s["frage_davor"], w, merk))
            y.append([namen.index(b)])
    print(len(z), "Wörter,", fehlt, "Fakten ohne Wort im Satz")
    return {"namen": namen, **lerne(z, np.array(y), [len(namen)], finder.EIN, finder.KNOTEN, saat, 12, 0.005, 2e-5, 64)}


if __name__ == "__main__":
    s = [json.loads(z) for f in sys.argv[3:] for z in open(f, encoding="utf-8")]
    d = {"netz": uebe_netz, "finder": uebe_finder, "fragen": lambda s: uebe_netz(s, "absicht", "-")}[sys.argv[1]](s)
    with open(sys.argv[2], "w") as f:
        json.dump(d, f)
    print(len(s), "Sätze")
