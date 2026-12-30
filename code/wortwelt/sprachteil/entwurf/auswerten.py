"""python pruefen/auswerten.py <datei.jsonl> [variante=bezug ...]   Einheit ist das Universum, Spannen 95 % (Bootstrap)."""
import json
import random
import sys

MASSE = {"meilen": lambda x: x["meilen"], "sieg": lambda x: x["sieg"] is not None, "tode": lambda x: x["tode"],
         "tode_n": lambda x: x["tode_n"], "schritte": lambda x: x["schritte"]}


def lade(datei):
    d = {}
    for z in open(datei):
        x = json.loads(z)
        d.setdefault(x["variante"], {}).setdefault(x["universum"], []).append(x)
    return d


def mittel(d, mass):
    return {u: sum(map(MASSE[mass], xs)) / len(xs) for u, xs in d.items()}


def vergleich(a, b, mass):
    a, b = mittel(a, mass), mittel(b, mass)
    d = [a[u] - b[u] for u in sorted(a.keys() & b.keys())]
    rng = random.Random(1)
    m = sorted(sum(rng.choices(d, k=len(d))) / len(d) for _ in range(10000))
    return sum(d) / len(d), m[250], m[9749], len(d)


if __name__ == "__main__":
    d = lade(sys.argv[1])
    print(f"{'Variante':36s} Welten  Drache  Meilen/12  Tode/1000  Tode/Leben  Handlungen | Lernzeit: Tode  Siege")
    for v, us in sorted(d.items()):
        xs = [x for u in us.values() for x in u]
        m = {k: sum(map(f, xs)) / len(xs) for k, f in MASSE.items()}
        lern = "".join(f"{sum(u[0][k] for u in us.values()) / len(us):8.1f}" for k in ("lern_tode", "lern_siege") if k in xs[0])
        print(f"{v:36s} {len(xs):6d}  {100 * m['sieg']:5.0f}%  {m['meilen']:9.2f}  {m['tode']:9.2f}  {m['tode_n']:10.2f}  {m['schritte']:10.0f} | {lern}")
    for p in sys.argv[2:]:
        a, b = p.split("=")
        print(f"\n{a} minus {b}")
        for k in MASSE:
            x, u, o, n = vergleich(d[a], d[b], k)
            print(f"  {k:9s} {x:+8.2f} [{u:+.2f}, {o:+.2f}]  ({n} Universen)")
