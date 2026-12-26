"""Messungen in der Blockwelt: 1) Weltmodell gegen einfache Vergleiche, 2) Vergessen mit und ohne Schlaf, 3) Unsicherheit bei Neuem.
Das Netz sieht je Zelle nur ihre Umgebung (63 Zellen, Abstand hoechstens 3) und sagt vorher, was dort im naechsten Schritt steht.
Weil es fuer jede Zelle gleich ist, funktioniert es in beliebig grossen Welten."""
import json, sys, time
import jax, jax.numpy as jnp, numpy as np, optax
from blockwelt import *

SAATEN = [int(s) for s in (sys.argv[1] if len(sys.argv) > 1 else "0,1,2,3,4").split(",")]
N = int(sys.argv[2]) if len(sys.argv) > 2 else 6000
R = 3
OFF = np.array([(a, b, c) for a in range(-R, R + 1) for b in range(-R, R + 1) for c in range(-R, R + 1) if abs(a) + abs(b) + abs(c) <= R])
MITTE = int(np.where((OFF == 0).all(1))[0][0])


def umgebung(w, a, idx):
    """Block-Nummern und Aktionen (0 keine, 1 abbauen, 2.. setzen) rund um die Zellen idx = (welt, x, y, z)"""
    n, X, Y, Z = w.shape
    h = np.zeros(w.shape, np.int8); h[np.arange(n), a[0][:, 0], a[0][:, 1], a[0][:, 2]] = a[1] + 1
    P = lambda m, v: np.pad(m, ((0, 0), (R, R), (R, R), (R, R)), constant_values=v)
    pw, ph = P(w, K), P(h, 0)  # K = ausserhalb der Welt
    i, x, y, z = idx; o = OFF
    return pw[i[:, None], x[:, None] + o[:, 0] + R, y[:, None] + o[:, 1] + R, z[:, None] + o[:, 2] + R], ph[i[:, None], x[:, None] + o[:, 0] + R, y[:, None] + o[:, 1] + R, z[:, None] + o[:, 2] + R]


def init(key, breit=(128, 64)):
    ks = jax.random.split(key, 3); d = len(OFF) * (2 * K + 1); g = (d, *breit, K)
    return [(jax.random.normal(k, (g[i], g[i + 1])) * np.sqrt(2 / g[i]) * (.1 if i == 2 else 1), jnp.zeros(g[i + 1])) for i, k in enumerate(ks)]


def netz(p, b, h):
    e = jnp.concatenate([jax.nn.one_hot(b, K + 1), jax.nn.one_hot(h - 1, K)], -1).reshape(len(b), -1)
    x = jax.nn.relu(e @ p[0][0] + p[0][1]); x = jax.nn.relu(x @ p[1][0] + p[1][1])
    return x @ p[2][0] + p[2][1] + 4.0 * jax.nn.one_hot(b[:, MITTE], K)  # Grundannahme: meistens aendert sich nichts


opt = optax.adam(1e-3)


@jax.jit
def lern(p, o, b, h, y):
    g = jax.grad(lambda p: optax.softmax_cross_entropy_with_integer_labels(netz(p, b, h), y).mean())(p)
    u, o = opt.update(g, o); return optax.apply_updates(p, u), o


wahr = jax.jit(lambda p, b, h: jax.nn.softmax(netz(p, b, h)))


def vorher(p, w, a, roh=False):
    idx = np.nonzero(np.ones(w.shape, bool)); aus = []
    for s in range(0, len(idx[0]), 65536):
        t = tuple(q[s:s + 65536] for q in idx); b, h = umgebung(w, a, t); m = 65536 - len(b)
        if m: b, h = np.pad(b, ((0, m), (0, 0))), np.pad(h, ((0, m), (0, 0)))
        q = np.asarray(wahr(p, b, h))[:65536 - m]; aus.append(q if roh else q.argmax(-1).astype(np.int8))
    return np.concatenate(aus).reshape(*w.shape, *([K] if roh else []))


class Vorrat:
    """gesammelte Erlebnisse; zieht Zellen, zur Haelfte solche, in denen sich etwas geaendert hat"""
    def __init__(s, rng, n, art):
        s.w, s.a, s.y = daten(rng, n, art=art); s.anders = np.nonzero(s.w != s.y); s.r = rng
    def zieh(s, n):
        j = s.r.integers(0, len(s.anders[0]), n // 2); f = np.unravel_index(s.r.integers(0, s.w.size, n - n // 2), s.w.shape)
        idx = tuple(np.concatenate([q[j], g]) for q, g in zip(s.anders, f)); b, h = umgebung(s.w, s.a, idx) if len(s.w) < 1 else s.schnell(idx)
        return b, h, s.y[idx].astype(np.int32)
    def schnell(s, idx):
        if not hasattr(s, "pw"):
            h = np.zeros(s.w.shape, np.int8); h[np.arange(len(s.w)), s.a[0][:, 0], s.a[0][:, 1], s.a[0][:, 2]] = s.a[1] + 1
            P = lambda m, v: np.pad(m, ((0, 0), (R, R), (R, R), (R, R)), constant_values=v); s.pw, s.ph = P(s.w, K), P(h, 0)
        i, x, y, z = idx; k = (i[:, None], x[:, None] + OFF[:, 0] + R, y[:, None] + OFF[:, 1] + R, z[:, None] + OFF[:, 2] + R); return s.pw[k], s.ph[k]


def guete(w, y, r):
    """f1 zaehlt nur echte und vorhergesagte Aenderungen; 'alle' ist die truegerische Trefferquote ueber alle Zellen"""
    echt, ges = y != w, r != w; tp = (echt & (r == y)).sum()
    return dict(alle=round(float((r == y).mean()), 4), f1=round(float(2 * tp / max(1, echt.sum() + ges.sum())), 4))


def schluessel(w, a):
    u = np.ones_like(w); u[..., 1:] = w[..., :-1]; o = np.zeros_like(w); o[..., :-1] = w[..., 1:]
    h = np.zeros(w.shape, np.int64); h[np.arange(len(w)), a[0][:, 0], a[0][:, 1], a[0][:, 2]] = a[1] + 1; return w, u, o, h


def tabelle(rng, art, n=4000):
    """einfacher Vergleich: haeufigstes Ergebnis je (Block, darunter, darueber, Aktion hier)"""
    z = np.zeros((K, K, K, K + 1, K), np.int64); w, a, y = daten(rng, n, art=art); np.add.at(z, (*schluessel(w, a), y), 1)
    t = z.argmax(-1); leer = z.sum(-1) == 0; t[leer] = np.broadcast_to(np.arange(K)[:, None, None, None], t.shape)[leer]; return t.astype(np.int8)


def trainiere(p, vorraete, schritte, n=1024):
    o = opt.init(p)
    for _ in range(schritte):
        teile = [v.zieh(int(n * a)) for v, a in vorraete]; p, o = lern(p, o, *(np.concatenate(q) for q in zip(*teile)))
    return p


def pruefe(p, art, n=200, saat=99):
    w, a, y = daten(np.random.default_rng(saat), n, art=art); return guete(w, y, vorher(p, w, a))["f1"]


erg = {"parameter": int(sum(x.size for x in jax.tree.leaves(init(jax.random.key(0))))), "schritte": N, "saaten": {}}; A = []; t0 = time.time()
for s in SAATEN:
    rng = np.random.default_rng(1000 + s); z = {}
    v = Vorrat(rng, 4000, "AB"); t1 = time.time(); p = trainiere(init(jax.random.key(s)), [(v, 1.0)], N); z["sekunden_training"] = round(time.time() - t1)
    tab = tabelle(rng, "AB"); w, a, y = daten(np.random.default_rng(7), 150, (16, 16, 12), "AB")
    z["ein_schritt"] = {"modell": guete(w, y, vorher(p, w, a)), "nichts": guete(w, y, w), "tabelle": guete(w, y, tab[schluessel(w, a)])}
    echt, m1, m2 = w.copy(), w.copy(), w.copy(); r2 = np.random.default_rng(8); z["vorstellung"] = {}
    for t in range(1, 21):
        a = aktionen(r2, echt, "AB"); m1, m2, echt = vorher(p, m1, a), tab[schluessel(m2, a)], schritt(echt, *a)
        if t in (1, 5, 10, 20): n = (echt != w).sum(); z["vorstellung"][t] = [round(float((m1 != echt).sum() / n), 4), round(float((m2 != echt).sum() / n), 4)]
    vA, vB = Vorrat(rng, 3000, "A"), Vorrat(rng, 3000, "B"); kA, kB = Vorrat(rng, 100, "A"), Vorrat(rng, 100, "B")  # k = 100 gemerkte Erlebnisse
    pA = trainiere(init(jax.random.key(50 + s)), [(vA, 1.0)], N); A.append(pA)
    pB = trainiere(pA, [(vB, 1.0)], N); pM = trainiere(pA, [(vB, .75), (kA, .25)], N); pS = trainiere(pB, [(kA, .5), (kB, .5)], N // 5)
    z["vergessen_[A,B]"] = {n: [pruefe(q, "A"), pruefe(q, "B")] for n, q in [("nach_A", pA), ("dann_B_ohne", pB), ("dann_B_mit_wiederholung", pM), ("dann_B_und_danach_schlaf", pS)]}
    erg["saaten"][s] = z; print(s, round(time.time() - t0), json.dumps(z), flush=True)
if len(A) > 1:
    u = {}
    for art in "AB":
        w, a, y = daten(np.random.default_rng(5), 150, art=art); u[art] = np.stack([vorher(q, w, a, True) for q in A]).var(0).sum(-1).mean((1, 2, 3))
    erg["uneinigkeit"] = {"bekannte_welt": float(u["A"].mean()), "neue_welt": float(u["B"].mean()), "trennschaerfe_auc": float((u["B"][:, None] > u["A"][None]).mean())}
erg["sekunden_gesamt"] = round(time.time() - t0); json.dump(erg, open("ergebnis.json", "w"), indent=1); print(json.dumps(erg.get("uneinigkeit")), erg["parameter"], erg["sekunden_gesamt"])
