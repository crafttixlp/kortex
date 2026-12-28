import json, sys, numpy as np
Z = [json.loads(l) for l in open(sys.argv[1])]
r = np.random.default_rng(0)
def ber(d):
    d = np.array(d, float); b = d[r.integers(len(d), size=(10000, len(d)))].mean(1)
    return f"{d.mean():+.1f} [{np.percentile(b, 2.5):+.1f}, {np.percentile(b, 97.5):+.1f}]"
for k in ("eimer_geuebtes", "eimer_fremd", "eimer_weit", "boot_geuebtes", "boot_fremd", "waehlen"):
    m = {n: np.array([z[k][n] for z in Z]) for n in Z[0][k]}
    print(k, {n: round(v.mean(), 1) for n, v in m.items()})
    ich = "gewaehlt" if k == "waehlen" else "geuebt"
    print("   je Lernendem", m[ich].tolist())
    if "moeglich" in m: print("   Anteil am Möglichen", round(100 * m[ich].mean() / m["moeglich"].mean(), 1), "schlechtester", round(100 * (m[ich] / m["moeglich"]).min(), 1))
    print("   gegen", {n: ber(m[ich] - v) for n, v in m.items() if n not in (ich, "anteil_boot")})
for k in ("eimer_kurve", "boot_kurve"): print(k, {n: round(np.mean([z[k][n] for z in Z]), 1) for n in Z[0][k]})
for k in ("ohne", "auffrischen"):
    d = np.array([np.array(z["behalten"][k]) - z["behalten"]["vorher"] for z in Z]); print("behalten", k, dict(zip(("geuebtes", "fremd", "neu"), map(ber, d.T))), "schlechteste", d.min(0))
print("gefuehl (geschätzt, eingetreten)", np.round(np.mean([z["gefuehl"] for z in Z], 0), 2).tolist())
