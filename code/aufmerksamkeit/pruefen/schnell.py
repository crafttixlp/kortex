"""Nur die plötzlichen Ereignisse, ohne das übrige Leben: zum schnellen Einstellen. Kosten je Vorfall (kleiner = besser)."""
import random
import sys
from multiprocessing import Pool

from messen import spanne
from messen_a import GEWINN, baue
from plotzwelt import Plotzwelt


def lauf(auftrag):
    name, saat, n = auftrag
    w = Plotzwelt(saat, lagen="@" in name)
    name = name.removesuffix("@")
    a = baue(name, random.Random(f"a{saat}"))
    k, ab, teile = 0.0, 0, []
    for i in range(n):
        merk = [0.0, None]
        leben = w.p.uniform(0.3, 1)
        verb = w.p.choice(["erkunden", "gehe_zu", "abbauen", "angreifen", "herstellen"])
        lage = verb, w.p.random() < 0.2, "a" if w.p.random() < 0.8 else "b"
        hunger = w.p.uniform(0.3, 1)
        dran = max(w.p.choice([0.02, 0.05]), (1 - leben) ** 3, (1 - hunger) ** 3)

        def wache(s, schmerz, leben):
            merk[:] = schmerz, a.bemerke(s, schmerz, leben, lage=lage, hunger=hunger, dran=dran)
            return merk[1]
        s, r, _ = w._vorfall(wache, leben, verb)
        g = GEWINN if r and r != "weg" and w.sorte[r[1]] == "nutzen" else 0.0
        a.lerne(r, merk[0], s, g, s >= leben)
        k += s + (0.03 + 0.1 * dran) * bool(r) - g + 0.5 * (s >= leben)   # Dringendes abbrechen und Sterben kosten extra
        ab += bool(r)
        if (i + 1) % (n // 4) == 0:
            teile.append((k / (n // 4), ab / (n // 4), a.offen))
            k, ab = 0.0, 0
    return teile


if __name__ == "__main__":
    ab, zahl, n = map(int, sys.argv[1:4])
    namen = sys.argv[4].split(",")
    with Pool() as p:
        r = p.map(lauf, [(v, s, n) for v in namen for s in range(ab, ab + zahl)], chunksize=8)
    for i, v in enumerate(namen):
        x = r[i * zahl:(i + 1) * zahl]
        print(f"{v:44s} {sum(t[0] for y in x for t in y) / zahl / 4:.4f} | " + "  ".join(
            "%.3f/%.2f/%.2f" % tuple(sum(y[q][j] for y in x) / zahl for j in range(3)) for q in range(4)))

    if len(sys.argv) > 5:                       # Vergleich erste Variante minus jede andere, und erstes gegen letztes Viertel
        rng = random.Random(1)
        y = [[sum(t[0] for t in q) / 4 for q in r[i * zahl:(i + 1) * zahl]] for i in range(len(namen))]
        for i in range(1, len(namen)):
            print(f"{namen[0]} minus {namen[i]}: %+.4f [%+.4f, %+.4f]" % spanne([a - b for a, b in zip(y[0], y[i])], rng))
        for j, was in enumerate(("Kosten", "Abbrüche", "Ablenkbarkeit")):
            print(f"{namen[0]} letztes minus erstes Viertel, {was}: %+.4f [%+.4f, %+.4f]" % spanne([q[3][j] - q[0][j] for q in r[:zahl]], rng))
