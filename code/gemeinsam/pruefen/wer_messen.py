"""Von wem handelt der Satz? Misst erkannt, falsch gemerkt und verwechselt (Hürden: ../../wer/HUERDEN.md).

python pruefen/wer_messen.py ueben falten.json                     aus sprechen.wer_ueben probe
python pruefen/wer_messen.py geheim <saetze.jsonl> ...               mit sprechen/wer.npz, gegen den heutigen Versteher
"""
import json
import os
import random
import sys
from pathlib import Path

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
sys.path.insert(0, str(Path(__file__).parent.parent))
from sprechen.finder import Finder          # noqa: E402
from sprechen.netz import Netz              # noqa: E402
from sprechen.ueben import trifft           # noqa: E402
from sprechen.verstehen import Versteher    # noqa: E402
from sprechen.wer import Wer                # noqa: E402
from sprechen.woerter import Woerter        # noqa: E402

W = Woerter()


def gleich(f, g):
    return f[0] == g[0] and f[1] == g[1] and (f[2] == g[2] or any(trifft(g[2], t, W) for t in f[2].split() if len(t) > 3))


def alt(v, text):
    x = v.verstehe(text, None)
    return [] if x.art == "frage" else [("ich", f[0], f[1]) for f in x.fakten if f[0] not in ("fühlt", "ist_ein")]


def zaehle(s, fs):
    """-> je Satz: richtige Fakten, davon gefunden, gemerkt, davon falsch, verwechselt, verneinte, davon bejaht gemerkt"""
    g = [tuple(f) for f in s["fakten"]]
    ok = [any(gleich(f, x) for f in fs) for x in g]
    falsch = [f for f in fs if not any(gleich(f, x) for x in g)]
    v = any(f[0] == "ich" and any(x[0] != "ich" and gleich(("", x[1].split("_")[0], f[2]), ("", x[1].split("_")[0], x[2])) for x in g)
            and not any(x[0] == "ich" and x[2] == f[2] for x in g) for f in falsch)
    nein = [x for x in g if x[1].endswith("_nicht")]
    bejaht = sum(any(gleich(f, (x[0], x[1].removesuffix("_nicht"), x[2])) for f in fs) for x in nein)
    return [len(g), sum(ok), len(fs), len(falsch), int(v), len(nein), bejaht]


def zeige(name, zz):
    n = [sum(x) for x in zip(*zz)]
    print(f"{name:22s} Sätze {len(zz):4d} erkannt {n[1] / max(1, n[0]):.3f} ({n[1]}/{n[0]})  falsch gemerkt {n[3] / max(1, n[2]):.3f} ({n[3]}/{n[2]})"
          f"  verwechselt {n[4] / len(zz):.3f} ({n[4]})  verneint als ja {n[6] / max(1, n[5]):.3f} ({n[6]}/{n[5]})", flush=True)


if __name__ == "__main__":
    if sys.argv[1] == "ueben":
        r = json.load(open(sys.argv[2]))
        for ab in (0.3, 0.45, 0.6, 0.7):
            zeige(f"alle ab {ab}", [zaehle(s, [x for x in fs if x[3] >= ab]) for _, o in r for s, fs in o])
        for name, o in r:
            zeige("Schreiber " + name, [zaehle(s, [x for x in fs if x[3] >= Wer.AB]) for s, fs in o])
        for t in ("ich", "andere", "gemischt", "keine"):
            zeige(t, [zaehle(s, [x for x in fs if x[3] >= Wer.AB]) for _, o in r for s, fs in o if s["teil"] == t])
    else:
        saetze = [json.loads(z) for f in sys.argv[2:] for z in open(f, encoding="utf-8")]
        wer, v = Wer.lade(W), Versteher(netz=Netz.lade(), finder=Finder.lade())
        o = [(s["teil"], zaehle(s, wer.fakten(s["text"])), zaehle(s, alt(v, s["text"]))) for s in saetze]
        for t in ("ich", "andere", "gemischt", "keine", "alle"):
            for name, k in (("neu", 1), ("heute", 2)):
                zeige(f"{t} {name}", [x[k] for x in o if t in (x[0], "alle")])
        d, rng = [(x[1][1] - x[2][1], x[1][0]) for x in o if x[0] == "ich"], random.Random(1)
        b = sorted(sum(a for a, _ in q) / sum(c for _, c in q) for q in (rng.choices(d, k=len(d)) for _ in range(4000)))
        print(f"Ich-Sätze, erkannt neu minus heute: {sum(a for a, _ in d) / sum(c for _, c in d):+.3f} [{b[100]:+.3f}, {b[3899]:+.3f}]")
