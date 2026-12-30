"""Misst das Gehirn gegen Zufall und mit abgeschalteten Bereichen in der Übungswelt.

python pruefen/messen.py <erste saat> <anzahl> <schritte> [variante,...] [datei]
Endet eine Variante auf "~", läuft sie in der unscharfen Übungswelt. "+v" davor: mit Vorsicht.
"ganz" ist die Fassung ohne Netze und Vorsicht, "wachsend+v" der Kern vor dem Selbstbild, "selbst wagemut" ist Standard.
"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn, Schalter          # noqa: E402
from kortex.beduerfnisse import mangel       # noqa: E402
from kortex.lernen import erfuellt           # noqa: E402
from kortex.selbstbild import kenntnis       # noqa: E402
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
    s = Schalter(vorsicht=basis.endswith("+v"), netze="", selbstbild=False, wagemut=False)
    basis = basis.removesuffix("+v")
    if basis.startswith("selbst"):          # z. B. "selbst wagemut ueben" oder "standard wagemut"
        s = Schalter(selbstbild=True, wagemut="wagemut" in basis, ueben="ueben" in basis)
    if basis.startswith("standard"):
        s = Schalter(selbstbild=False, wagemut="wagemut" in basis, ueben="ueben" in basis)
    s.ruhen = s.notsuche = "neu" in basis   # "selbst wagemut neu": mit Ruhen und Notsuche
    s.satt_genau = "alt" not in basis       # "standard alt": vor der Korrektur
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
    wohl, n, sieg, sagt = 0.0, 0, None, []
    for i in range(schritte):
        if zufall:
            h = zufall.entscheide()
            verb, _, arg = h.partition(":")
            if verb == "gehe_zu":
                arg = g.orte.naechster(arg, welt.dim, welt.pos)
        else:
            h, verb, a = g.entscheide()
            arg = next(iter(a.values()), None)
        voraus, _, p, _ = g.modell.erwarte(h)
        p = p if erfuellt(voraus, g.lage) else 0.0
        q, ris = g._einschaetzen(h, voraus, p)
        roh = g._roh(h, voraus, p)[0]           # dieselbe Lage ohne Selbstbild
        stand = kenntnis(g.modell.wissen.get(h))
        erg, ereignisse = welt.handle(verb, arg)
        sagt.append((stand, q, ris, bool(erg["ok"]), any(x["art"] == "tod" for x in ereignisse), roh))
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
            **({"brier": brier(sagt)} if basis.startswith(("selbst", "standard")) else {}),
            "erreicht": [m for m in MEILEN if m in welt.erreicht]}


def brier(sagt):
    """Summen je Kenntnis: Anzahl, Fehlerquadrat Gelingen, gesagt, geklappt, gesagte Gefahr, Tode, Fehlerquadrat Gefahr, Fehlerquadrat ohne Berichtigung"""
    o = {}
    for stand, q, ris, ok, tot, roh in sagt:
        s = o.setdefault(stand, [0] * 8)
        for i, x in enumerate((1, (q - ok) ** 2, q, ok, ris, tot, (ris - tot) ** 2, (roh - ok) ** 2)):
            s[i] += x
    return o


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
        r = []
        for x in p.imap(leben, [(v, s, schritte) for s in range(ab, ab + n) for v in varianten], chunksize=1):
            r.append(x)
            if len(sys.argv) > 5:           # laufend sichern
                with open(sys.argv[5] + ".teil", "a") as f:
                    f.write(json.dumps(x) + "\n")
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
        z = {}
        for y in x:
            for stand, s in y.get("brier", {}).items():
                z[stand] = [a + b for a, b in zip(z.get(stand, [0] * 8), s)]
        for stand, s in sorted(z.items()):
            print(f"    {stand:15s} n={s[0]:7d} Fehler {s[1] / s[0]:.4f} (unberichtigt {s[7] / s[0]:.4f}) sagt {s[2] / s[0]:.3f} klappt {s[3] / s[0]:.3f}"
                  f" | Gefahr sagt {s[4] / s[0]:.4f} tot {s[5] / s[0]:.4f} Fehler {s[6] / s[0]:.5f}")
    if len(sys.argv) > 5:
        Path(sys.argv[5]).write_text("\n".join(json.dumps(x) for x in r) + "\n")
