"""python pruefen/messen_a.py <erste saat> <anzahl> <schritte> <variante,...> [datei]     "~" am Ende: unscharfe Welt, "@": Gefahr hängt von der Lage ab"""
import json
import random
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]
from kortex import Gehirn                                                  # noqa: E402
from kortex.aufmerksamkeit import Aufmerksamkeit, Aus, NurReflex, VolleBuehne  # noqa: E402
from messen import FERN, MEILEN, spanne                                    # noqa: E402
from plotzwelt import Plotzwelt                                            # noqa: E402

GEWINN = 0.15           # so viel zählt ein geschenkter Gegenstand


def baue(name, z):
    if name == "aus":
        return Aus()
    if name == "reflex":
        return NurReflex()
    art, *mehr = name.split("+")
    if art.startswith("voll"):                  # voll, vollalles, vollzufall, voll-ziele, voll-erinnerung, ...
        art, *ohne = art.split("-")
        a = VolleBuehne(z, 99 if art == "vollalles" else 3, "zufall" if art == "vollzufall" else "stark", ohne=ohne)
    else:
        a = Aufmerksamkeit(z, {"alles": 99, "eins": 1}.get(art, 3), "zufall" if art == "zufall" else "stark", art != "fest")
        a.PANIK = art != "ruhig"
    for m in mehr:                              # Einstellen: buehne+DRAN=0.1
        k, v = m.split("=")
        setattr(a, k, int(v) if k == "plaetze" else float(v))
    return a


def leben(auftrag):
    voll, saat, schritte = auftrag
    name = voll.removesuffix("~").removesuffix("@")
    welt = Plotzwelt(saat, lagen="@" in voll, unscharf=voll.endswith("~"))
    g = Gehirn(welt.hallo(), FERN, saat)
    a = baue(name, random.Random(f"a{saat}"))
    g.wahrnehmen(welt.wahrnehmung())
    sieg, verlauf, letzte = None, [], dict(welt.zaehler)
    for i in range(schritte):
        h, verb, arg = g.entscheide()
        lage = verb, "nacht" in g.lage, welt.dim
        merk = {"an": False, "schmerz": 0.0, "r": None}

        def wache(signale, schmerz, leben):
            merk.update(an=True, schmerz=schmerz, r=a.bemerke(signale, schmerz, leben, lage=lage, hunger=welt.hunger, dran=g.dran))
            return merk["r"]
        inv = dict(welt.inv)
        erg, ereignisse, unterbrochen = welt.handle_wach(verb, next(iter(arg.values()), None), wache)
        tot = any(x["art"] == "tod" for x in ereignisse)
        erklaert = 0.0
        if merk["an"]:
            schaden = sum(x["daten"]["menge"] for x in ereignisse if x["art"] == "schaden")
            gewinn = GEWINN if merk["r"] and merk["r"] != "weg" and any(n > inv.get(k, 0) for k, n in welt.inv.items()) else 0.0
            erklaert = a.lerne(merk["r"], merk["schmerz"], schaden, gewinn, tot)
        if unterbrochen:                        # abgebrochen ist nicht gescheitert: über die Handlung nichts lernen
            g.nr += 1
            g.wahrnehmen(welt.wahrnehmung())
        else:
            g.erlebe(h, erg, welt.wahrnehmung(), ereignisse, erklaert)
        if (i + 1) % 500 == 0:
            verlauf.append({**{k: welt.zaehler[k] - letzte[k] for k in letzte}, "offen": round(a.offen, 3)})
            letzte = dict(welt.zaehler)
        if sieg is None and "besiegt:ender_dragon" in welt.erreicht:
            sieg = i + 1
            break
    n = i + 1
    return {"variante": voll, "saat": saat, "meilen": sum(m in welt.erreicht for m in MEILEN), "tode": 1000 * welt.tode / n,
            "sieg": sieg, "schritte": n, **welt.zaehler, "verlauf": verlauf}


if __name__ == "__main__":
    ab, n, schritte = map(int, sys.argv[1:4])
    varianten = sys.argv[4].split(",")
    with Pool() as p:
        r = p.map(leben, [(v, s, schritte) for v in varianten for s in range(ab, ab + n)], chunksize=1)
    nach = {v: [x for x in r if x["variante"] == v] for v in varianten}
    rng = random.Random(1)
    print(f"Saaten {ab}-{ab + n - 1}, höchstens {schritte} Handlungen. Unterschied = {varianten[0]} minus Variante [95 %]")
    print("Variante                Drache Meilen Tode/1000 | je Vorfall: getroffen(von schwer) abbruch umsonst | Meilen, Tode")
    for v, x in nach.items():
        def m(k):
            return sum(y[k] for y in x) / n
        z = (f"{v:24s} {sum(y['sieg'] is not None for y in x):3d}/{n} {m('meilen'):6.2f} {m('tode'):6.2f} | "
             f"{m('getroffen') / m('schwer'):.2f} {m('abbrueche') / m('vorfaelle'):.2f} {m('umsonst') / m('vorfaelle'):.2f} {m('geholt'):5.0f}")
        if v != varianten[0]:
            for k in ("meilen", "tode"):
                z += " | %+.2f [%+.2f, %+.2f]" % spanne([a[k] - b[k] for a, b in zip(nach[varianten[0]], x)], rng)
        print(z)
    if len(sys.argv) > 5:
        Path(sys.argv[5]).write_text("\n".join(json.dumps(x) for x in r) + "\n")
