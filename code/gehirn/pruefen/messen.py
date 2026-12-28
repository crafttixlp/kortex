"""Misst das Gehirn gegen Zufall und mit abgeschalteten Bereichen in der Übungswelt.

python pruefen/messen.py <erste saat> <anzahl> <schritte> [variante,...] [datei]
Endet eine Variante auf "~", läuft sie in der unscharfen Übungswelt. "+v" davor: mit Vorsicht.
"ganz" ist die Fassung ohne Netze und Vorsicht, "wachsend+v" ist Standard.
"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter          # noqa: E402
from kortex.beduerfnisse import mangel       # noqa: E402
from uebungswelt import Welt                 # noqa: E402

FERN = [("besiegt:ender_dragon", 1)]
MEILEN = ["wooden_pickaxe", "stone_pickaxe", "furnace", "iron_ingot", "iron_pickaxe", "diamond", "obsidian",
          "blaze_rod", "ender_pearl", "ender_eye", "besiegt:villager", "besiegt:ender_dragon"]


class Zufall:
    """Vergleich: wählt gleichverteilt unter allen bekannten Handlungen."""
    def __init__(self, g, klug):
        self.g, self.klug = g, klug
        g._merk = g.entscheide

    def entscheide(self):
        g = self.g
        z = random.Random(f"z{g.saat}/{g.nr}")
        alle = list(g._moeglich())
        if self.klug:   # überspringt, was nach gelerntem Wissen gerade nicht geht
            gut = [h for h in alle if (w := g.modell.wissen.get(h)) is None or
                   (w.gut and all(g.lage.get(k, 0) >= n for k, n in w.voraus.items())) or z.random() < 0.05]
            alle = gut or alle
        return z.choice(alle)


def leben(auftrag):
    name, saat, schritte = auftrag
    voll, unscharf, name = name, name.endswith("~"), name.removesuffix("~")
    hinweis = name.endswith("+fehlt")
    welt = Welt(saat, fehlt_melden=hinweis, unscharf=unscharf)
    basis = name.removesuffix("+fehlt")
    s = Schalter(vorsicht=basis.endswith("+v"), netze="")
    basis = basis.removesuffix("+v")
    if basis in ("wachsend", "immer"):
        s.netze = basis
    if basis.startswith("ohne "):
        setattr(s, basis[5:], False)
    if basis == "reines netz":
        from reines_netz import ReinesNetz
        g = ReinesNetz(welt.hallo(), FERN, saat)
    else:
        g = Gehirn(welt.hallo(), FERN, saat, s)
    zufall = Zufall(g, basis == "zufall klug") if basis.startswith("zufall") else None
    g.wahrnehmen(welt.wahrnehmung())
    wohl, n, sieg = 0.0, 0, None
    for i in range(schritte):
        if zufall:
            h = zufall.entscheide()
            verb, _, arg = h.partition(":")
            if verb == "gehe_zu":
                arg = g.orte.naechster(arg, welt.dim, welt.pos)
        else:
            h, verb, a = g.entscheide()
            arg = next(iter(a.values()), None)
        erg, ereignisse = welt.handle(verb, arg)
        g.erlebe(h, erg, welt.wahrnehmung(), ereignisse)
        wohl += 1 - mangel(g.lage) / 2 ** 0.5
        n += 1
        if sieg is None and "besiegt:ender_dragon" in welt.erreicht:
            sieg = i + 1
            break
    return {"variante": voll, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN),
            "tode": 1000 * welt.tode / n, "wohl": wohl / n, "sieg": sieg, "schritte": n,
            "netze": [g.netze.angelegt, g.netze.verworfen, g.netze.entfernt, len(g.netze.aktiv())] if g.netze else None,
            "aktiv": [":".join(k) for k in g.netze.aktiv()] if g.netze else [],
            "erreicht": [m for m in MEILEN if m in welt.erreicht]}


def spanne(d, rng):
    n = len(d)
    b = sorted(sum(rng.choices(d, k=n)) / n for _ in range(4000))
    return sum(d) / n, b[100], b[3899]


if __name__ == "__main__":
    ab, n, schritte = map(int, sys.argv[1:4])
    varianten = sys.argv[4].split(",") if len(sys.argv) > 4 else [
        "ganz", "ganz+fehlt", "zufall", "zufall klug", "ohne gedaechtnis", "ohne beduerfnisse", "ohne weltmodell",
        "ohne neugier", "ohne planung", "ohne bremse"]
    with Pool() as p:
        r = p.map(leben, [(v, s, schritte) for v in varianten for s in range(ab, ab + n)], chunksize=1)
    nach = {v: [x for x in r if x["variante"] == v] for v in varianten}
    rng = random.Random(1)
    print(f"Saaten {ab}-{ab + n - 1}, höchstens {schritte} Handlungen. Unterschied = Variante minus 'ganz' [95 %]")
    print(f"{'Variante':20s} Drache  Schritte(Median)  Meilensteine/{len(MEILEN)}  Tode/1000  Wohl | Meilensteine            | Tode")
    for v, x in nach.items():
        siege = sorted(y["sieg"] or 10**9 for y in x)
        med = siege[len(siege) // 2]
        def mittel(k):
            return sum(y[k] for y in x) / n
        zeile = f"{v:20s} {sum(y['sieg'] is not None for y in x):3d}/{n}  {med if med < 10**9 else '-':>10}  {mittel('meilen'):12.1f}  {mittel('tode'):12.1f}  {mittel('wohl'):6.2f}"
        if v != varianten[0]:
            for k in ("meilen", "tode"):
                m, a, b = spanne([y[k] - z[k] for y, z in zip(x, nach[varianten[0]])], rng)
                zeile += f" | {m:+6.2f} [{a:+.2f}, {b:+.2f}]"
        print(zeile)
    if len(sys.argv) > 5:
        Path(sys.argv[5]).write_text("\n".join(json.dumps(x) for x in r) + "\n")
