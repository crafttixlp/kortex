"""Garten, neue Dinge und Tätigkeiten beibringen.   PYTHONHASHSEED=0 python draussen_dazu.py <kortex.pkl> <saat> <schritte> <ziel.pkl|-> [alles] [alt]
alles: nichts wird vorenthalten. alt: vorher und nachher auch alles Alte prüfen."""
import copy, json, pickle, random, sys, time
from pathlib import Path
import hoehe_dazu as H, leben, reden
from draussen import HOFDINGE, KOMM, NEUTUN, Draussen, Hof2


GEHEIM = json.loads((Path(__file__).parent / "saetze_echt_geheim.json").read_text())      # Satzformen echter Menschen, die im Üben nicht vorkommen


def pruefe(g0, z0, saat, je=60):
    """Bitten um neue Dinge, neue Tätigkeiten und nie gehörte Paare, ohne Rückmeldung"""
    g, z = copy.deepcopy((g0, z0))
    r = z.r = random.Random(f"garten{saat}")
    z.prüfung, g.worte.sucht = True, False
    e, falsch = {}, []

    def frag(name, t, satz=None):
        wo, ort, platz = copy.deepcopy(g.worte), dict(z.ort), copy.deepcopy(z.platz)
        satz = satz or z.alter_bittsatz(t)
        gut = leben.frage(g, z, satz, t, "")
        m = leben.TEILE.pop()[5]
        g.worte, z.ort, z.platz, z.hand = wo, ort, platz, None
        e.setdefault(name, []).append(gut)
        if not gut:
            falsch.append((name, satz, m[:1] + tuple(z.dinge[x].name if x in z.dinge else x for x in m[1:3])))
    for i in range(je * 20):
        z.neue_szene()
        z.t += 500
        t = z.ausgedacht()
        if t[0] not in NEUTUN and z.dinge[t[1]].name in HOFDINGE and len(e.get("neues ding", ())) < je:
            frag("neues ding", t)
        if (t := z.neutat()) and len(e.get("neue tätigkeit", ())) < je:
            frag("neue tätigkeit", t)
        echt = [t for _ in range(12) if (t := z.ausgedacht())[0] in GEHEIM and (t[0] != "reiche" or t[2] == z.wer)]
        if echt and len(e.get("echte menschen", ())) < je:
            frag("echte menschen", echt[0], z.echte_bitte(GEHEIM, echt[0]))
        if len(e.get("tippfehler", ())) < je and (t := z.ausgedacht()):
            satz = z.alter_bittsatz(t)
            if (tipp := z.vertippt(satz)) != satz:
                frag("tippfehler", t, tipp)
        if len(e.get("komm", ())) < je / 3:
            frag("komm", ("geh_hin", z.wer, None), r.choice(KOMM))
        nie = [(v, z.regal[n, None, None], None) for v, n in sorted(z.NIE_TUN) if (n, None, None) in z.regal and z.regal[n, None, None] in z.ort]
        if nie and len(e.get("nie gehört", ())) < je:
            frag("nie gehört", r.choice(nie))
    return {k: round(sum(x) / len(x), 3) for k, x in e.items()}, falsch


if __name__ == "__main__":
    H.Hof, H.Hoehe = Hof2, Draussen
    pkl, saat, n, ziel, t = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], time.time()
    Hof2.REDEN, Hof2.HOCH = .25, .2
    if "alles" in sys.argv:
        Hof2.NIE_SO, Hof2.NIE = set(), set()
        nie, Hof2.NIE_TUN = Hof2.NIE_TUN, set()
    zeig = lambda *a: print(saat, *a, f"{time.time() - t:.0f}s", flush=True)
    if "alt" in sys.argv:
        if "vor" in sys.argv:
            zeig("vorher", json.dumps(H.alt(*pickle.loads(Path(pkl).read_bytes()), saat), ensure_ascii=False))
    g, z = H.anfang(pkl, saat)
    for i in range(4):
        for _ in range(n // 4):
            reden.schritt(g, z)
        if ziel != "-":
            Path(ziel).write_bytes(pickle.dumps((g, z), 4))
        if "alles" in sys.argv:
            z.NIE_TUN = nie
        e, falsch = pruefe(g, z, saat)
        z.__dict__.pop("NIE_TUN", None)
        zeig((i + 1) * n // 4, json.dumps({**e, **{k: v for k, v in H.pruefe(g, z, saat)[0].items() if k.startswith("richtung")}}, ensure_ascii=False))
    for f in falsch[:30]:
        print("   ", f)
    if "alt" in sys.argv:
        zeig("mit Garten", json.dumps(H.alt(g, z, saat), ensure_ascii=False))
        z.GARTEN = 0
        z.neue_szene()
        g.wahrnehmen(z.wahrnehmung())
        zeig("nachher", json.dumps(H.alt(g, z, saat), ensure_ascii=False))
