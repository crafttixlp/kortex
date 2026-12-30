"""Textnetz: ein kleines Wortnetz, gelernt aus offenen Texten (pc-sprachteil2/sprachnetz). Sagt nur, wie gut ein nächstes Wort nach den Wörtern davor klingt. numpy, ohne torch."""
import json, numpy as np

class Textnetz:
    def __init__(self, npz, worte):
        z = np.load(npz); self.L, self.D, self.K = int(z["L"]), int(z["D"]), int(z["K"]); self.z = {k: z[k] for k in z.files}
        self.worte = json.load(open(worte)); self.nr = {w: i for i, w in enumerate(self.worte)}; self._merk = {}

    def _ln(self, x, n):
        m = x.mean(-1, keepdims=True); v = ((x - m) ** 2).mean(-1, keepdims=True)
        return (x - m) / np.sqrt(v + 1e-5) * self.z[n + ".weight"] + self.z[n + ".bias"]

    def _lin(self, x, n):
        return x @ self.z[n + ".weight"].T + self.z[n + ".bias"]

    def _letzte(self, ids):
        z, D, T = self.z, self.D, len(ids); h = z["w.weight"][ids] + z["p.weight"][:T]; H = D // 64
        maske = np.triu(np.full((T, T), -np.inf), 1)
        for b in range(self.L):
            p = f"b.{b}."; q, k, v = self._lin(self._ln(h, p + "n1"), p + "qkv").reshape(T, 3, H, 64).transpose(1, 2, 0, 3)
            a = q @ k.transpose(0, 2, 1) / 8 + maske; a = np.exp(a - a.max(-1, keepdims=True)); a /= a.sum(-1, keepdims=True)
            h = h + self._lin((a @ v).transpose(1, 0, 2).reshape(T, D), p + "o")
            f = self._lin(self._ln(h, p + "n2"), p + "f1"); f = 0.5 * f * (1 + np.tanh(0.7978845608 * (f + 0.044715 * f ** 3)))
            h = h + self._lin(f, p + "f2")
        return self._ln(h[-1], "n")

    def logp(self, davor, kandidaten):
        """log p(wort | davor) für jedes Kandidatenwort; unbekannte Wörter bekommen den Wert von <unk>"""
        ids = tuple([0] + [self.nr.get(w, 1) for w in davor][-(self.K - 1):])
        if ids not in self._merk:
            if len(self._merk) > 20000: self._merk.clear()
            l = self.z["w.weight"] @ self._letzte(list(ids)); l = l - l.max(); self._merk[ids] = l - np.log(np.exp(l).sum())
        l = self._merk[ids]; return np.array([l[self.nr.get(w, 1)] for w in kandidaten])

    def satz(self, worte):
        return sum(self.logp(worte[:i], [w])[0] for i, w in enumerate([*worte, "<s>"]))
