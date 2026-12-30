"""Übt "Wer tut oder ist was?" (sprechen/wer.py). Braucht torch und gensim, nur zum Üben, nicht zum Benutzen.

python -m sprechen.wer_ueben gefuehl <deu_sentences.tsv>             Wortgefühl aus Tatoeba zählen (15 min), schreibt wer.npz ohne Netze
python -m sprechen.wer_ueben alles <ordner lernen> [mal netze]       Netze aus allen Sätzen, schreibt sie in wer.npz
python -m sprechen.wer_ueben probe <ordner lernen> [mal netze]       ein Viertel der Schreiber zurückgehalten, schreibt falten.json
Format der Sätze: ../wer/SATZFORMAT.md. Damit er nicht einzelne Wörter auswendig lernt, übt er jeden Satz auch mit
vertauschten Personen und Dingen aus anderen Sätzen.
"""
import json
import random
import re
import sys
from multiprocessing import get_context
from pathlib import Path

import numpy as np
import torch
from torch import nn

from .netz import MUNDART
from .wer import NAMEN, SPRECHER, Wer, stuecke
from .woerter import Woerter

DATEI = Path(__file__).with_name("wer.npz")


def gefuehl(tsv):
    from gensim.models import FastText
    zeilen = open(tsv, encoding="utf-8")
    saetze = [[MUNDART.get(w, w) for w in re.findall(r"[\w'&-]+|[.!?;,:()]", z.split("\t")[2].lower())] for z in zeilen]
    speichere(FastText(saetze, vector_size=80, window=4, min_count=4, sg=1, negative=8, bucket=60000, min_n=3, max_n=5, epochs=6, workers=4, seed=1).wv)


def speichere(wv):
    def klein(a):
        m = np.abs(a).max(1, keepdims=True) / 127 + 1e-9
        return np.round(a / m).astype("int8"), m.astype("float32")
    v, mv = klein(wv.vectors)
    f, mf = klein(wv.vectors_ngrams)
    np.savez_compressed(DATEI, worte=np.array("\n".join(wv.index_to_key)), vektoren=v, mass_v=mv, faecher=f, mass_f=mf, netze=0, kategorien=len(Woerter().start))


def tausche(s, dinge, leute, z):
    """Derselbe Satz mit anderen Personen und Dingen, die in anderen Sätzen dieselbe Rolle hatten"""
    neu = {}
    for wer, b, was in s["fakten"]:
        if wer != SPRECHER and wer not in neu and z.random() < 0.6:
            gleich = [x for x in leute if (x[-1] in "ea") == (wer[-1] in "ea") and x not in s["text"].lower()]
            neu[wer] = z.choice(gleich)
        if was not in neu and z.random() < 0.6 and not re.search(r"(e|st|t)$", was):
            gleich = [x for x in dinge[b.removesuffix("_nicht")] if x[-2:] == was[-2:] or z.random() < 0.3]
            if gleich:
                neu[was] = z.choice(gleich)

    def ersatz(m):
        w = m[0]
        x = neu.get(w.lower())
        return w if x is None else x[:1].upper() + x[1:] if w[0].isupper() else x
    return {"text": re.sub(r"[\w'&-]+", ersatz, s["text"]), "fakten": [[neu.get(a, a), b, neu.get(c, c)] for a, b, c in s["fakten"]]}


class Netz(nn.Module):
    def __init__(self, ein, h=96, drop=0.3):
        super().__init__()
        self.ein, self.d = nn.Linear(ein, 96), nn.Dropout(drop)
        self.g = nn.GRU(96, h, 2, batch_first=True, bidirectional=True, dropout=0.3)
        self.r, self.a, self.b = nn.Linear(2 * h, len(NAMEN)), nn.Linear(2 * h, 64), nn.Linear(2 * h, 64)
        self.abst, self.o = nn.Embedding(25, 64), nn.Linear(64, 3)

    def forward(self, x, l):
        e = nn.utils.rnn.pack_padded_sequence(self.d(torch.tanh(self.ein(self.d(x)))), l, batch_first=True, enforce_sorted=False)
        h = self.d(nn.utils.rnn.pad_packed_sequence(self.g(e)[0], batch_first=True)[0])
        i = torch.arange(h.shape[1])
        weit = (i[:, None] - i[None]).clamp(-11, 11) + 12
        weit[:, 0] = 0
        return self.r(h), self.o(torch.tanh(self.a(h)[:, :, None] + self.b(h)[:, None] + self.abst(weit)[None]))


def ziel(s, wer):
    """Satz -> Eingang, Rolle je Wort, je Wort und Person: -1 egal, 0 nichts, 1 ja, 2 verneint"""
    st = stuecke(s["text"])
    roh = [x[0] for x in st]
    r, p = np.zeros(len(roh) + 1, int), np.full((len(roh) + 1,) * 2, -1.0)
    for a, _, _ in s["fakten"]:
        if a != SPRECHER and a in roh:
            r[roh.index(a) + 1] = 1
    schon = {}
    for a, b, c in s["fakten"]:
        if c not in roh or a != SPRECHER and a not in roh:
            continue
        stellen = [k for k, x in enumerate(roh, 1) if x == c]
        i = next((k for k in stellen if schon.get(k, b) == b), stellen[0])
        schon[i] = b
        if r[i] != 1:
            r[i] = NAMEN.index(b.split("_")[0])
        if p[i, 0] < 0:
            p[i] = 0
        p[i, 0 if a == SPRECHER else roh.index(a) + 1] = 2 if b.endswith("_nicht") else 1
    return wer._eingang(st), r, p


def uebe(saetze, saat, wer, runden=20, h=96, drop=0.3, lr=3e-3, stapel=32):
    torch.set_num_threads(1)
    torch.manual_seed(saat)
    z, dinge = random.Random(saat), {}
    leute = sorted({a for s in saetze for a, _, _ in s["fakten"] if a != SPRECHER})
    for s in saetze:
        for _, b, c in s["fakten"]:
            dinge.setdefault(b.removesuffix("_nicht"), []).append(c)
    echt = [ziel(s, wer) for s in saetze]
    net = Netz(echt[0][0].shape[1], h, drop)
    opt = torch.optim.AdamW(net.parameters(), lr, weight_decay=1e-2)
    plan = torch.optim.lr_scheduler.OneCycleLR(opt, lr, total_steps=runden * (2 * len(saetze) // stapel + 1) + 5)
    for _ in range(runden):
        d = echt + [ziel(tausche(s, dinge, leute, z), wer) for s in saetze]
        z.shuffle(d)
        for q in range(0, len(d), stapel):
            b = d[q:q + stapel]
            l = [len(x[1]) for x in b]
            t = max(l)
            x, r, p = torch.zeros(len(b), t, b[0][0].shape[1]), torch.full((len(b), t), -100), torch.full((len(b), t, t), -1.0)
            for i, (v, rolle, paar) in enumerate(b):
                x[i, :l[i]], r[i, :l[i]], p[i, :l[i], :l[i]] = torch.tensor(v), torch.tensor(rolle), torch.tensor(paar, dtype=torch.float)
            ro, pa = net(x, torch.tensor(l))
            m = p >= 0
            verlust = 3 * nn.functional.cross_entropy(ro.flatten(0, 1), r.flatten())
            if m.any():
                verlust = verlust + 4 * nn.functional.cross_entropy(pa[m], p[m].long())
            opt.zero_grad()
            verlust.backward()
            nn.utils.clip_grad_norm_(net.parameters(), 1)
            opt.step()
            plan.step()
    return {k: v.numpy().astype("float16") for k, v in net.state_dict().items()}


def alte(saetze, wer, z=random.Random(5), wie_viele=500):
    """Merkmale alter Beispiele, die er beim Lernen aus Antworten mitübt (Wer.uebe) -> Felder für wer.npz"""
    r, p = [], []
    for s in z.sample(saetze, wie_viele):
        v, rolle, paar = ziel(s, wer)
        m = [wer._merkmale(n, v) for n in wer.netze]
        personen = [0] + [i for i in range(1, len(rolle)) if rolle[i] == 1]
        for i in [i for i in range(1, len(rolle)) if rolle[i]] + z.sample(range(1, len(rolle)), min(3, len(rolle) - 1)):
            r.append(([x[i] for x, _ in m], rolle[i]))
        p += [([y[i, j] for _, y in m], int(paar[i, j])) for i in range(1, len(rolle)) if paar[i, 0] >= 0 for j in personen if j != i]
    d = {"alt/ry": np.array([y for _, y in r], "int8"), "alt/oy": np.array([y for _, y in p], "int8")}
    for k in range(len(wer.netze)):
        d[f"alt/rx{k}"], d[f"alt/ox{k}"] = (np.array([x[k] for x, _ in q], "float16") for q in (r, p))
    return d


def lies(ordner, namen=""):
    return [json.loads(z) for p in sorted(Path(ordner).glob("*.jsonl")) if not namen or p.stem in namen for z in open(p, encoding="utf-8")]


def _eins(a):
    saetze, saat = a
    return uebe(saetze, saat, Wer.lade(Woerter()))


def _netze(gruppen, mal):
    """Je Satzgruppe so viele Netze, alle Kerne zugleich"""
    with get_context("spawn").Pool() as p:
        n = p.map(_eins, [(g, saat) for g in gruppen for saat in range(mal)], 1)
    return [n[i:i + mal] for i in range(0, len(n), mal)]


if __name__ == "__main__":
    was, wo, mal = sys.argv[1], sys.argv[2], int((sys.argv[3:] or [3])[0])
    if was == "gefuehl":
        gefuehl(wo)
    elif was == "alles":
        d = {k: v for k, v in np.load(DATEI).items() if "/" not in k}
        d["netze"] = mal
        for i, n in enumerate(_netze([lies(wo)], mal)[0]):
            d.update({f"{i}/{k}": v for k, v in n.items()})
        np.savez_compressed(DATEI, **d)
        np.savez_compressed(DATEI, **d, **alte(lies(wo), Wer.lade(Woerter())))
    else:
        falten, o = ("ae", "bf", "cg", "dh"), []
        for f, netze in zip(falten, _netze([lies(wo, set("abcdefgh") - set(f)) for f in falten], mal)):
            w = Wer.lade(Woerter())
            w.netze = [{k: v.astype("float32") for k, v in n.items()} for n in netze]
            o.append((f, [(s, w.fakten(s["text"], 0.0)) for s in lies(wo, f)]))
        json.dump(o, open("falten.json", "w"))
