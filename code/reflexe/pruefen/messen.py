from gemein import *
import json, time
s = int(sys.argv[1]); aus = pathlib.Path(sys.argv[2])
rng = np.random.default_rng(s)
def test(f, ding, v, n=4000, saat=172000):
    r = np.random.default_rng(saat); w = spiele(ziehe(r, n, *v), ding, r, f)
    return round(100 * float(heil(w).mean()), 2)
UEB, FREMD, WEIT = (UEB_H, UEB_P, UEB_B), (FREMD_H, FREMD_P, FREMD_B), (WEIT_H, FREMD_P, FREMD_B)
BOOT = ([(12, 16), (24, 32)], [(0, 40)], FREMD_B)
e = {"saat": s}; t0 = time.time(); refl = {}
for ding in ("eimer", "boot"):
    kurve = {}
    def b(g, r):
        for m in (1000, 3000, 10000, 30000, 60000, 100000, 150000):
            if g >= m and str(m) not in kurve: kurve[str(m)] = test(geuebt(r), ding, FREMD if ding == "eimer" else BOOT, 1000)
    refl[ding] = uebe(ding, ueben, 200000, rng, bericht=b)
    e[ding + "_kurve"] = kurve
    # Regeln am Geübten einstellen, wie die Lernenden nach Lohn
    def lohn(f):
        r = np.random.default_rng(s); return spiele(ueben(r, 2000), ding, r, f).lohn().mean()
    zeit = max(range(8, 90, 3), key=lambda k: lohn(zeitregel(k)))
    ab = max(np.arange(.25, 3.2, .25), key=lambda k: lohn(regel(k)))
    p = max((.05, .1, .2, .4, .8), key=lambda k: lohn(zufall(np.random.default_rng(1), k)))
    alle = {"geuebt": geuebt(refl[ding]), "moeglich": moeglich, "zeitregel": zeitregel(zeit), "zufall": zufall(np.random.default_rng(2), p),
            "dauerklick": dauerklick, "abstandsregel": regel(ab)}
    for name, v in (dict(geuebtes=UEB, fremd=FREMD, weit=WEIT) if ding == "eimer" else dict(geuebtes=UEB, fremd=BOOT)).items():
        e[f"{ding}_{name}"] = {k: test(f, ding, v) for k, f in alle.items()}
speichere(aus / f"reflexe-{s}.json", refl)
# Wählen
v = ([(4, 70)], [(0, 40)], ["fest", "halb", "laub", "heiss"] + FREMD_B)
r1, r2 = np.random.default_rng(172001), np.random.default_rng(172001)
we, wb = spiele(ziehe(r1, 6000, *v), "eimer", r1, geuebt(refl["eimer"])), spiele(ziehe(r2, 6000, *v), "boot", r2, geuebt(refl["boot"]))
nimmt = np.where(wb.vorhersage > we.vorhersage, heil(wb), heil(we))
e["waehlen"] = {"gewaehlt": round(100 * nimmt.mean(), 2), "wasser": round(100 * heil(we).mean(), 2), "boot": round(100 * heil(wb).mean(), 2),
                "bestes": round(100 * (heil(we) | heil(wb)).mean(), 2), "anteil_boot": round(100 * (wb.vorhersage > we.vorhersage).mean(), 1)}
e["gefuehl"] = [[round(float(we.vorhersage[m].mean()), 2), round(float(we.lohn()[m].mean()), 2)] for m in np.array_split(np.argsort(we.vorhersage), 5)]
# Behalten
NEU = ([(4, 12)], [(200, 260)], ["fest"])
neu = lambda r, n: {**ziehe(r, n, *NEU), "zittern": ZUEB}
def gemischt(r, n):
    a, b = ueben(r, n * 3 // 10), neu(r, n - n * 3 // 10)
    return {k: np.concatenate([a[k], b[k]]) if k != "zittern" else ZUEB for k in a}
e["behalten"] = {"vorher": [test(geuebt(refl["eimer"]), "eimer", x) for x in (UEB, FREMD, NEU)]}
for name, f in (("ohne", neu), ("auffrischen", gemischt)):
    q = uebe("eimer", f, 60000, rng, reflex=refl["eimer"], tempo=1e-3)
    e["behalten"][name] = [test(geuebt(q), "eimer", x) for x in (UEB, FREMD, NEU)]
e["sekunden"] = round(time.time() - t0)
print(json.dumps(e), flush=True)
