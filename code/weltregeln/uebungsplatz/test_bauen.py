"""python test_bauen.py: baut jeden Raum in einem kleinen Raster nach. Läuft beim Bauen nichts aus, fällt nichts von selbst?"""
from bauen import HALB, HOCH, LERN, PRUEF, TIEF, paket, raum

FLUESSIG, FAELLT = {"water", "lava"}, {"sand", "gravel"}


def nachbau(befehle):
    w = {}
    n = lambda t: int(t[1:] or 0)
    for z in befehle:
        t = z.split()
        if t[0] == "setblock":
            w[tuple(map(n, t[1:4]))] = t[4]
        else:
            a, b = tuple(map(n, t[1:4])), tuple(map(n, t[4:7]))
            assert all(i <= j for i, j in zip(a, b)), z
            assert (b[0] - a[0] + 1) * (b[1] - a[1] + 1) * (b[2] - a[2] + 1) <= 32768, z
            for x in range(a[0], b[0] + 1):
                for y in range(a[1], b[1] + 1):
                    for q in range(a[2], b[2] + 1):
                        w[x, y, q] = t[7]
    return w


stand = {}
for nr in range(LERN + PRUEF):
    art, befehle = raum(nr)
    w = nachbau(befehle)
    assert w[0, 0, 0] == w[0, 1, 0] == "air" and w[0, -1, 0] not in FLUESSIG | {"air"}, nr
    for (x, y, z), b in w.items():
        rand = max(abs(x), abs(z)) == HALB + 1 or y in (-TIEF - 1, HOCH + 1)
        assert (b == "bedrock") == rand, (nr, x, y, z, b)
        if b in FLUESSIG:
            assert all(w[x + a, y, z + c] != "air" for a, c in ((1, 0), (-1, 0), (0, 1), (0, -1))) and w[x, y - 1, z] != "air", ("läuft aus", nr, x, y, z)
            anders = (FLUESSIG - {b}).pop()
            assert all(w[x + a, y + d, z + c] != anders for a, d, c in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))), ("trifft sich", nr, x, y, z)
        if b in FAELLT:
            assert w[x, y - 1, z] != "air", ("fällt", nr, x, y, z)
    da = {b for b in w.values() if b in FLUESSIG | FAELLT}
    assert da == {"sand": {"sand"}, "kies": {"gravel"}, "wasser": {"water"}, "lava": {"lava"}, "beides": {"water", "lava"}, "nichts": set()}[art], (nr, art, da)
    stand[art] = stand.get(art, 0) + 1
f = paket()
import re  # noqa: E402
for p, t in f.items():                          # jede gerufene Funktion gibt es; Zeilen mit $(..) beginnen mit $
    for z in t.splitlines():
        if p.endswith(".mcfunction"):
            assert ("$(" in z) == z.startswith("$"), (p, z)
            for ruf in re.findall(r"function uebung:([a-z_]+)(?: |$)", z):
                assert f"data/uebung/function/{ruf}.mcfunction" in f, ruf
print("Räume in Ordnung:", stand)
