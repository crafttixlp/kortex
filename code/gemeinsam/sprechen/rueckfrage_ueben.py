"""Übt, Antworten auf Rückfragen zu lesen (rueckfrage.py). Braucht torch.

python -m sprechen.rueckfrage_ueben probe|alles <ordner antworten>       Format: ../wer/ANTWORTFORMAT.md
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

from .rueckfrage import ARTEN, ICH, Antwort
from .wer import SPRECHER, Wer, stuecke
from .woerter import Woerter


class Netz(nn.Module):
    def __init__(self, ein, h=64, drop=0.35):
        super().__init__()
        self.ein, self.d, self.o = nn.Linear(ein, 64), nn.Dropout(drop), nn.Linear(2 * h, 3)
        self.k = nn.Linear(2 * h, len(ARTEN))
        self.g = nn.GRU(64, h, 2, batch_first=True, bidirectional=True, dropout=0.3)

    def forward(self, x, l, antwort):
        e = nn.utils.rnn.pack_padded_sequence(self.d(torch.tanh(self.ein(self.d(x)))), l, batch_first=True, enforce_sorted=False)
        h = self.d(nn.utils.rnn.pad_packed_sequence(self.g(e)[0], batch_first=True)[0])
        return self.o(h), self.k(h.masked_fill(~antwort[..., None], -9).max(1)[0])


def ziel(a, leser):
    v, ab, b = leser.eingang(a["satz"], a["vermutet"], a["antwort"])
    y = np.full(len(v), -100)
    y[ab:] = 0
    if a["art"] == "berichtigt":
        for stelle, k in ((0, 1), (2, 2)):
            if (r := a["richtig"][stelle]) != a["vermutet"][stelle]:
                i = next((i for i, x in enumerate(b) if x == r or stelle == 0 and r == SPRECHER and x in ICH), None)
                if i is not None:
                    y[ab + i] = k
    return v, y, ARTEN.index(a["art"])


def tausche(a, leute, dinge, z):
    """Derselbe Fall mit anderen Personen und Dingen"""
    neu, (p, b, w), r = {}, a["vermutet"], a["richtig"]
    for x, vorrat in ((p, leute), (w, dinge[b.split("_")[0]]), *(((r[0], leute), (r[2], dinge[b.split("_")[0]])) if r else ())):
        if x != SPRECHER and x not in neu and z.random() < 0.6:
            neu[x] = z.choice([y for y in vorrat if y not in neu.values()])
    satz, antwort = (re.sub(r"[\w'&-]+", lambda m: neu.get(m[0].lower(), m[0]), a[k]) for k in ("satz", "antwort"))
    um = lambda f: f and [neu.get(f[0], f[0]), f[1], neu.get(f[2], f[2])]
    return {**a, "satz": satz, "antwort": antwort, "vermutet": um(a["vermutet"]), "richtig": um(r)}


def uebe(a):
    faelle, saat, runden = a
    torch.set_num_threads(1)
    torch.manual_seed(saat)
    leser, z = Antwort(Wer.lade(Woerter()), {"netze": 0}), random.Random(saat)
    leute = sorted({f[k][0] for f in faelle for k in ("vermutet", "richtig") if f[k]} - {SPRECHER})
    dinge = {}
    for f in faelle:
        for k in ("vermutet", "richtig"):
            if f[k]:
                dinge.setdefault(f[k][1].split("_")[0], []).append(f[k][2])
    echt = [ziel(f, leser) for f in faelle]
    net = Netz(echt[0][0].shape[1])
    opt = torch.optim.AdamW(net.parameters(), 3e-3, weight_decay=1e-2)
    plan = torch.optim.lr_scheduler.OneCycleLR(opt, 3e-3, total_steps=runden * (2 * len(faelle) // 32 + 1) + 5)
    for _ in range(runden):
        d = echt + [ziel(tausche(f, leute, dinge, z), leser) for f in faelle]
        z.shuffle(d)
        for q in range(0, len(d), 32):
            b = d[q:q + 32]
            l = [len(x[1]) for x in b]
            x, y = torch.zeros(len(b), max(l), b[0][0].shape[1]), torch.full((len(b), max(l)), -100)
            for i, (v, r, _) in enumerate(b):
                x[i, :l[i]], y[i, :l[i]] = torch.tensor(v), torch.tensor(r)
            o, k = net(x, torch.tensor(l), y >= 0)
            verlust = nn.functional.cross_entropy(k, torch.tensor([q[2] for q in b])) + 2 * nn.functional.cross_entropy(o.flatten(0, 1), y.flatten(), weight=torch.tensor([1.0, 3, 3]))
            opt.zero_grad()
            verlust.backward()
            nn.utils.clip_grad_norm_(net.parameters(), 1)
            opt.step()
            plan.step()
    return {k: v.numpy().astype("float16") for k, v in net.state_dict().items()}


def zusammen(netze):
    return {"netze": np.array(len(netze)), **{f"{i}/{k}": v for i, n in enumerate(netze) for k, v in n.items()}}


if __name__ == "__main__":
    alle = {p.stem: [json.loads(z) for z in open(p, encoding="utf-8")] for p in sorted(Path(sys.argv[2]).glob("*.jsonl"))}
    runden = int((sys.argv[3:] or [25])[0])
    mal = int((sys.argv[4:] or [2])[0])
    with get_context("spawn").Pool() as p:
        if sys.argv[1] == "alles":
            np.savez_compressed(Path(__file__).with_name("rueckfrage.npz"), **zusammen(p.map(uebe, [([f for x in alle.values() for f in x], s, runden) for s in range(4)], 1)))
        else:
            netze = p.map(uebe, [([f for k, x in alle.items() if k != aus for f in x], s, runden) for aus in alle for s in range(mal)], 1)
            for i, aus in enumerate(alle):
                np.savez_compressed(f"probe_{aus}.npz", **zusammen(netze[mal * i:mal * (i + 1)]))
