"""Reines Netz: Vergleichskandidat ohne Regeln, Weltmodell, Planung und Neugier-Klasse.

Q-Lernen (Double-DQN, n Schritte, priorisiertes Wiederholen, Adam, Zielnetz) in numpy.
Q(s,a) = Gewicht(a) * [h(s), 1] + Gewicht_b(a) * phi(s,a), Gewicht(a) = gemeinsam + Verb + Argument + eigenes.
So lernt es über Handlungen hinweg.
Ein zweiter Ausgang gleicher Form sagt voraus, ob eine Handlung gerade gelingt, und lenkt die Wahl. phi beschreibt, wie das Argument gerade zur Lage steht.
Geerbt werden nur Wahrnehmung, Ortsgedächtnis und _moeglich().
"""
import os

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

import numpy as np                              # noqa: E402

from kortex import Gehirn, Schalter             # noqa: E402
from kortex.beduerfnisse import mangel          # noqa: E402
from kortex.merkmale import merkmale            # noqa: E402

STANDARD = dict(
    h1=128, h2=64,              # Netzgröße
    lr=1e-3, gamma=0.95, n=5,   # Lernrate, Abzinsung, n-Schritt
    lern=1, batch=32,           # Lernschritte je Handlung, Stapel
    ziel_alle=200,              # Zielnetz angleichen (in Lernschritten)
    eps0=1.0, eps=0.3, eps_bis=2500,   # Zufallsanteil: Start, Ende, Abklingdauer
    selten=1.0,                 # Zufallswahl bevorzugt selten Versuchtes (Exponent)
    ucb=0.0,                    # Zuschlag ucb/sqrt(Versuche) bei der Wahl
    vorrang=0.6,                # priorisiertes Wiederholen (0 = gleichverteilt)
    k_mangel=1.0, k_tod=1.0, k_ziel=10.0, k_neu=0.1, k_fakt=1.0,   # Belohnung
    k_gewinn=0.0,               # Neugier je Zugewinn eines Fakts, 1/sqrt(wie oft schon)
    temp=1.0,                   # >0: Wahl nach Q per Softmax statt Maximum
    k_fehl=0.0,                 # Abzug für eine misslungene Handlung
    k_ok=0.0, zufall_ok=1.0,    # Gelingens-Vorhersage: Gewicht bei der Wahl, Exponent bei der Zufallswahl
)

SB, MAXA, MAXV, MAXARG, NMAX, F = 384, 192, 16, 128, 128, 8    # feste Breiten
STUFEN = (1, 2, 3, 5, 8)                                        # Mengenstufen für hat:*


class ReinesNetz(Gehirn):
    def __init__(self, hallo, fernziele=(), saat=0, **einstellung):
        super().__init__(hallo, fernziele, saat, Schalter(weltmodell=False, netze=""))
        c = self.c = {**STANDARD, **einstellung}
        self.rng = r = np.random.default_rng(saat)
        self.namen, self.aktion, self.verben, self.args = {}, {}, {}, {}
        h1, h2 = c["h1"], c["h2"]
        P = 1 + MAXV + MAXARG + MAXA
        self.p = [(r.standard_normal((SB, h1)) * 0.2).astype(np.float32), np.zeros(h1, np.float32),
                  (r.standard_normal((h1, h2)) * (2 / h1) ** 0.5).astype(np.float32), np.zeros(h2, np.float32),
                  np.zeros((P, 2 * (h2 + 1 + F)), np.float32)]    # Q | Gelingen
        self.zp = [x.copy() for x in self.p]                    # Zielnetz
        self.am = [np.zeros_like(x) for x in self.p]
        self.av = [np.zeros_like(x) for x in self.p]
        self.C = np.zeros((MAXA, P), np.float32)                # Handlung -> beteiligte Gewichtszeilen
        cap = 8192
        self.cap, self.voll, self.zeiger, self.schritte = cap, 0, 0, 0
        self.S = np.zeros((cap, SB), np.float32)
        self.S2 = np.zeros((cap, SB), np.float32)
        self.A = np.zeros(cap, np.int64)
        self.PHI = np.zeros((cap, F), np.float32)
        self.R = np.zeros(cap, np.float32)
        self.OK = np.zeros(cap, np.float32)
        self.NEU = np.zeros((cap, max(1, self.c["n"])), np.int64)   # Versuchsarten je Schritt
        self.NEUG = np.zeros((cap, max(1, self.c["n"])), np.float32)
        self.wie_oft = np.zeros(1024)                               # je (Handlung, ok); 0 = leer
        self.gewonnen = {}
        self.G = np.zeros(cap, np.float32)                      # gamma^k, 0 = Ende
        self.IDS2 = np.full((cap, NMAX), -1, np.int64)
        self.PHI2 = np.zeros((cap, NMAX, F), np.float32)
        self.prio = np.zeros(cap)
        self.kette = []                                         # offene n-Schritt-Übergänge
        self.versucht, self.ausgang, self.fakten = {}, {}, set()
        self.geschafft = set()
        self._jetzt = self._gewaehlt = None

    # --- Kodieren ---------------------------------------------------------------

    def _i(self, name):
        i = self.namen.get(name)
        if i is None:
            i = self.namen[name] = len(self.namen) % SB
        return i

    def _zustand(self):
        x = np.zeros(SB, np.float32)
        lage, i = self.lage, self._i
        for k, n in lage.items():
            if k.startswith("hat:"):
                for s in STUFEN:
                    if n >= s:
                        x[i(f"{k}>{s}")] = 1
            elif k.startswith(("nahe:", "in:")):
                x[i(k)] = 1
            elif k.startswith("besiegt:"):
                x[i(k)] = 1
                x[i(k + "#")] = min(n, 8) / 8
        for k, v in merkmale(self.w, lage).items():
            if not k.startswith("hat:"):
                x[i("m:" + k)] = v
        for k in ("leben", "hunger"):
            x[i("fehlt:" + k)] = 2 * (1 - lage.get(k, 1))
        x[i("hungrig")] = lage.get("hungrig", 0)
        return x

    def _nummer(self, h):
        a = self.aktion.get(h)
        if a is None:
            a = self.aktion[h] = len(self.aktion) % MAXA
            verb, _, arg = h.partition(":")
            v = self.verben.setdefault(verb, len(self.verben) % MAXV)
            self.C[a, 0] = self.C[a, 1 + v] = self.C[a, 1 + MAXV + MAXARG + a] = 1
            if arg:
                g = self.args.setdefault(arg, len(self.args) % MAXARG)
                self.C[a, 1 + MAXV + g] = 1
        return a

    def _lagebild(self):
        """-> (zustand, handlungen, nummern, phi)"""
        moeglich = list(self._moeglich())[:NMAX]
        ids = np.array([self._nummer(h) for h in moeglich], np.int64)
        phi = np.zeros((len(moeglich), F), np.float32)
        lage, wesen, ziel = self.lage, {x["art"] for x in self.w.get("wesen") or []}, {}
        for j, h in enumerate(moeglich):
            arg = h.partition(":")[2]
            if not arg:
                continue
            n = lage.get("hat:" + arg, 0)
            phi[j, :5] = ("nahe:" + arg in lage, n > 0, min(n, 8) / 8,
                          "besiegt:" + arg in lage, "in:" + arg in lage)
            if arg in wesen:
                if arg not in ziel:
                    m = merkmale(self.w, lage, arg)
                    ziel[arg] = (m["ziel_zahl"], 1 - m["ziel_abstand"], m["ziel_leben"])
                phi[j, 5:] = ziel[arg]
        return self._zustand(), moeglich, ids, phi

    # --- Netz -------------------------------------------------------------------

    def _rumpf(self, p, S):
        a = np.maximum(S @ p[0] + p[1], 0)
        b = np.maximum(a @ p[2] + p[3], 0)
        z = np.empty((len(S), b.shape[1] + 1), np.float32)
        z[:, :-1], z[:, -1] = b, 1
        return a, b, z

    # --- Entscheiden ------------------------------------------------------------

    def entscheide(self):
        """-> (handlung, fähigkeit, argumente)"""
        c, r = self.c, self.rng
        if self._jetzt is None:
            self._jetzt = self._lagebild()
        s, moeglich, ids, phi = self._jetzt
        z = self._rumpf(self.p, s[None])[2][0]
        W, k = self.C[ids] @ self.p[4], len(z) + F
        q = W[:, :len(z)] @ z + (W[:, len(z):k] * phi).sum(1)
        pok = 1 / (1 + np.exp(-np.clip(W[:, k:k + len(z)] @ z + (W[:, k + len(z):] * phi).sum(1), -20, 20)))
        anzahl = np.array([self.versucht.get(h, 0) for h in moeglich], np.float64)
        eps = c["eps"] + (c["eps0"] - c["eps"]) * max(0.0, 1 - self.nr / c["eps_bis"])
        if r.random() < eps:
            g = (anzahl + 1) ** -c["selten"] * (pok + 0.02) ** c["zufall_ok"]
            j = min(int(np.searchsorted(np.cumsum(g), r.random() * g.sum())), len(moeglich) - 1)
            self.warum = "zufall"
        else:
            wert = q + c["k_ok"] * pok + c["ucb"] / np.sqrt(anzahl + 1) + 1e-6 * r.random(len(q))
            if c["temp"]:
                g = np.exp((wert - wert.max()) / c["temp"])
                j = min(int(np.searchsorted(np.cumsum(g), r.random() * g.sum())), len(q) - 1)
            else:
                j = int(wert.argmax())
            self.warum = f"netz: q={q[j]:.2f}"
        h = moeglich[j]
        self._gewaehlt = (h, s, int(ids[j]), phi[j])
        verb, _, arg = h.partition(":")
        a = self.faehig[verb]
        if a is None:
            return h, verb, {}
        ich = self.w["ich"]
        ziel = list(self.orte.naechster(arg, ich.get("dimension"), ich["pos"])) if a["art"] == "ort" else arg
        return h, verb, {a["name"]: ziel}

    # --- Lernen -----------------------------------------------------------------

    def erlebe(self, handlung, ergebnis, danach, ereignisse=()):
        if self._gewaehlt is None or self._gewaehlt[0] != handlung:     # von außen gewählt
            s, moeglich, ids, phi = self._jetzt or self._lagebild()
            j = moeglich.index(handlung) if handlung in moeglich else 0
            self._gewaehlt = (handlung, s, self._nummer(handlung), phi[j])
        _, s, a, phi = self._gewaehlt
        vorher = mangel(self.lage)
        alt = self.lage
        super().erlebe(handlung, ergebnis, danach, ereignisse)
        tot = any(x["art"] == "tod" for x in ereignisse)
        c = self.c
        self.versucht[handlung] = self.versucht.get(handlung, 0) + 1
        schluessel = handlung, bool(ergebnis["ok"]) and not tot
        nr = self.ausgang.setdefault(schluessel, 1 + len(self.ausgang) % 1023)
        self.wie_oft[nr] += 1
        lohn = -c["k_tod"] if tot else c["k_mangel"] * (vorher - mangel(self.lage))
        lohn -= 0 if ergebnis["ok"] else c["k_fehl"]     # Neugier je Versuch kommt erst beim Lernen dazu
        for k, m in self.lage.items():
            if not tot and m > alt.get(k, 0) and k.startswith(("hat:", "in:", "besiegt:")):
                g = self.gewonnen[k] = self.gewonnen.get(k, 0) + 1
                lohn += c["k_gewinn"] / g ** 0.5
        for k in self.lage:
            if k not in self.fakten and k.startswith(("hat:", "in:", "besiegt:")):
                self.fakten.add(k)
                lohn += c["k_fakt"]
        for f, menge in self.fernziele:
            if f not in self.geschafft and self.lage.get(f, 0) >= menge:
                self.geschafft.add(f)
                lohn += c["k_ziel"]
        self._jetzt = self._lagebild()
        self._gewaehlt = None
        self.kette.append((s, a, phi, lohn, float(schluessel[1]), nr))
        if tot:
            while self.kette:
                self._merke(True)
        elif len(self.kette) >= c["n"]:
            self._merke(False)
        for _ in range(c["lern"]):
            if self.voll >= c["batch"]:
                self._lerne()

    def _merke(self, ende):
        g = self.c["gamma"]
        R = sum(x[3] * g ** i for i, x in enumerate(self.kette))
        k = len(self.kette)
        nrs = [x[5] for x in self.kette]
        s, a, phi, _, ok, _ = self.kette.pop(0)
        s2, _, ids2, phi2 = self._jetzt
        i = self.zeiger
        self.S[i], self.A[i], self.PHI[i], self.R[i], self.S2[i] = s, a, phi, R, s2
        self.OK[i] = ok
        self.NEU[i] = 0
        self.NEU[i, :k] = nrs
        self.NEUG[i] = g ** np.arange(self.NEU.shape[1])
        self.G[i] = 0 if ende else g ** k
        self.IDS2[i] = -1
        self.IDS2[i, :len(ids2)] = ids2
        self.PHI2[i] = 0
        self.PHI2[i, :len(ids2)] = phi2
        self.prio[i] = self.prio[:self.voll].max() if self.voll else 1.0
        self.zeiger = (i + 1) % self.cap
        self.voll = min(self.voll + 1, self.cap)

    def _lerne(self):
        c, B, p = self.c, self.c["batch"], self.p
        summe = np.cumsum(self.prio[:self.voll])
        idx = np.minimum(np.searchsorted(summe, self.rng.random(B) * summe[-1]), self.voll - 1)
        idx[0] = (self.zeiger - 1) % self.cap                   # das Neueste immer mit
        nA = len(self.aktion)
        C = self.C[:nA]
        # Ziel: Online-Netz wählt, Zielnetz bewertet
        ids2 = self.IDS2[idx]
        m = int((ids2 >= 0).sum(1).max())
        ids2, phi2, S2 = ids2[:, :m], self.PHI2[idx, :m], self.S2[idx]
        zeile = np.arange(B)[:, None]

        def alle(netz):
            z = self._rumpf(netz, S2)[2]
            W = C @ netz[4][:, :k]
            return (z @ W[:, :-F].T)[zeile, ids2] + np.einsum("bmf,bmf->bm", phi2, W[ids2, -F:])

        k = p[4].shape[1] // 2
        wahl = np.where(ids2 >= 0, alle(p), -np.inf).argmax(1)
        nr = self.NEU[idx]
        neu = c["k_neu"] * (self.NEUG[idx] * (nr > 0) / np.sqrt(np.maximum(self.wie_oft[nr], 1))).sum(1)
        y = self.R[idx] + neu + self.G[idx] * alle(self.zp)[np.arange(B), wahl]

        S, A, phi = self.S[idx], self.A[idx], self.PHI[idx]
        a, b, z = self._rumpf(p, S)
        W = (C @ p[4])[A]
        Wq, Wo, h = W[:, :k], W[:, k:], z.shape[1]
        fehler = (Wq[:, :h] * z).sum(1) + (Wq[:, h:] * phi).sum(1) - y
        self.prio[idx] = (np.abs(fehler) + 0.01) ** c["vorrang"]
        d = (np.clip(fehler, -1, 1) / B).astype(np.float32)[:, None]
        pok = 1 / (1 + np.exp(-np.clip((Wo[:, :h] * z).sum(1) + (Wo[:, h:] * phi).sum(1), -20, 20)))
        do = ((pok - self.OK[idx]) / B).astype(np.float32)[:, None]
        zphi = np.concatenate((z, phi), 1)
        gW = np.zeros((nA, 2 * k), np.float32)
        np.add.at(gW, A, np.concatenate((d * zphi, do * zphi), 1))
        db = (d * Wq[:, :h - 1] + do * Wo[:, :h - 1]) * (b > 0)
        da = (db @ p[2].T) * (a > 0)
        grad = [S.T @ da, da.sum(0), a.T @ db, db.sum(0), C.T @ gW]

        self.schritte += 1
        t = self.schritte
        schritt = c["lr"] * (1 - 0.999 ** t) ** 0.5 / (1 - 0.9 ** t)
        for x, gr, mo, v in zip(p, grad, self.am, self.av):
            mo *= 0.9
            mo += 0.1 * gr
            v *= 0.999
            v += 0.001 * gr * gr
            x -= schritt * mo / (np.sqrt(v) + 1e-5)
        if t % c["ziel_alle"] == 0:
            for ziel, x in zip(self.zp, p):
                ziel[...] = x
