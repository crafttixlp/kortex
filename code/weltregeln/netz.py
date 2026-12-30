"""Kleines Netz (zwei Schichten) als Vergleich. Bekommt dieselben Fälle wie der Regelfinder."""
import jax
import jax.numpy as jnp
import numpy as np
import optax


def _netz(p, x, grund):
    for w, b in p[:-1]:
        x = jax.nn.relu(x @ w + b)
    return x @ p[-1][0] + p[-1][1] + grund


_opt = {}


def _lern(abbau):
    if abbau not in _opt:
        o = optax.adamw(1e-3, weight_decay=abbau)

        @jax.jit
        def f(p, s, x, g, y):
            v = jax.grad(lambda p: optax.softmax_cross_entropy_with_integer_labels(_netz(p, x, g), y).mean())(p)
            u, s = o.update(v, s, p)
            return optax.apply_updates(p, u), s
        _opt[abbau] = o, f
    return _opt[abbau]


_wahr = jax.jit(lambda p, x, g: jax.nn.softmax(_netz(p, x, g)))


def lerne(ziehe, ein, aus, saat, schritte, abbau, breit=(128, 64)):
    """ziehe(rng) -> (x, grund, y), ein Stapel fester Größe"""
    ks, g, rng = jax.random.split(jax.random.key(saat), 3), (ein, *breit, aus), np.random.default_rng(saat)
    p = [(jax.random.normal(k, (g[i], g[i + 1])) * np.sqrt(2 / g[i]) * (.1 if i == 2 else 1), jnp.zeros(g[i + 1])) for i, k in enumerate(ks)]
    o, f = _lern(abbau)
    s = o.init(p)
    for _ in range(schritte):
        p, s = f(p, s, *ziehe(rng))
    return p


def wahr(p, x, grund, stapel=16384):
    aus = []
    for i in range(0, len(x), stapel):
        a, g = x[i:i + stapel], grund[i:i + stapel]
        m = stapel - len(a)
        aus.append(np.asarray(_wahr(p, np.pad(a, ((0, m), (0, 0))), np.pad(g, ((0, m), (0, 0)))))[:stapel - m])
    return np.concatenate(aus)
