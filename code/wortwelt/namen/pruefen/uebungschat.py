"""Übungschat: erfundene Nutzer mit verborgenen Vorlieben. Misst, was wirklich gut ankam, nicht was Kortex glaubt.

    python pruefen/uebungschat.py <erste saat> <anzahl> <anlässe> <varianten,...> <datei.jsonl> <stammtisch-assets oder -> [wandel]

wandel: zur Halbzeit ändert der Nutzer seinen Geschmack.
"""
import json
import random
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HIER = Path(__file__).parent
sys.path[:0] = [str(HIER.parent)]
from chat import deuten, stile                      # noqa: E402
from kortex.umgang import Schalter, Umgang          # noqa: E402

ANLASS = {
    "frage": ["Was machst du heute noch?", "Kannst du kochen?", "Wie war dein Tag?"],
    "klage": ["Mir geht's nicht gut", "Bin so müde und gestresst", "Ich kann nicht mehr"],
    "jubel": ["Prüfung bestanden", "Endlich Wochenende", "Hab das Spiel gewonnen"],
    "spott": ["Du nervst", "Du bist so peinlich"],
    "lieb": ["Du bist echt toll", "Hab dich lieb"],
    "": ["Bin grad heimgekommen", "Hab heute Nudeln gemacht", "Es regnet schon wieder"],
}
HAEUFIG = {"frage": 25, "klage": 12, "jubel": 12, "spott": 5, "lieb": 6, "": 40}
# Was Leute im Schnitt mögen. Absichtlich nicht gleich den Startwerten: auch die sind nur geraten.
SCHNITT = {
    "frage": {"kurz": .1, "erzaehlen": .3, "witz": .1, "fragen": -.1},
    "klage": {"trost": .5, "fragen": .2, "kurz": -.3, "erzaehlen": -.2, "witz": -.4, "aufziehen": -.6, "kontra": -.5, "schwaermen": -.4},
    "jubel": {"schwaermen": .4, "fragen": .2, "witz": .1, "kurz": -.2, "kontra": -.4, "trost": -.2},
    "spott": {"witz": .2, "aufziehen": .1, "kontra": 0, "schwaermen": -.3, "kurz": -.1},
    "lieb": {"schwaermen": .3, "trost": .1, "kontra": -.4, "aufziehen": .1},
    "": {"fragen": .2, "witz": .15, "erzaehlen": .1, "trost": -.1},
}


class Nutzer:
    """Zufriedenheit z = Schnitt + eigener Geschmack - Wiederholung - störende Fragen. Die Reaktion verrät z nur ungenau."""

    def __init__(self, saat):
        r = self.r = random.Random(saat)
        self.stil = {s: r.gauss(0, .3) for s in stile.ANSAGE}
        self.eigen = {(l, s): r.gauss(0, .25) for l in ANLASS for s in stile.ANSAGE}
        self.offen = {t: 0 if r.random() < 1 / 3 else r.uniform(.3, .95) for t in stile.THEMEN}  # beantwortet Fragen dazu so oft
        self.ironisch = r.uniform(0, .4)

    def z(self, lage, stil, zuletzt):
        z = SCHNITT[lage].get(stil, 0) + self.stil[stil] + self.eigen[lage, stil] - (.25 if stil in zuletzt else 0)
        return max(-1, min(1, z))

    def reaktion(self, z, r):
        """-> (text oder None, minuten)"""
        y = z + r.gauss(0, .35)
        minuten = r.choice((1, 2, 4, 20) if y > 0 else (2, 20, 90, 800))
        if y > .6:
            return r.choice(["Danke dir", "Du bist echt super", "Hab dich lieb"]), minuten
        if y > .2:
            return r.choice(["haha", "Genau so ist es, das hab ich mir vorhin auch gedacht, als ich unterwegs war, lustig", "Ja stimmt"]), minuten
        if y > -.2:
            return r.choice(["Ja eh", "Kann sein", "Na dann"]), minuten
        if r.random() < self.ironisch:
            return "haha sehr witzig", minuten
        if y > -.6:
            return r.choice(["ok", "aha", "egal"]), minuten
        return r.choice(["Du nervst", "Lass mich in Ruhe", "Du bist so peinlich"]), minuten


class Stammtisch:
    def __init__(self, ordner, saat):
        self.p = subprocess.Popen(["node", str(HIER / "stammtisch_bruecke.js"), ordner, str(saat)], stdin=subprocess.PIPE,
                                  stdout=subprocess.PIPE, text=True)

    def frag(self, **m):
        self.p.stdin.write(json.dumps(m) + "\n")
        self.p.stdin.flush()
        return json.loads(self.p.stdout.readline())


KORTEX = {"kortex": {}, "mit_neugier": {"neugier": True}, "ohne_lernen": {"lernen": False}, "ohne_nachfragen": {"nachfragen": False}}


def lebe(auftrag):
    saat, n, variante, ordner, wandel = auftrag
    u, r, zr = Nutzer(saat), random.Random(f"{saat}/welt"), random.Random(f"{saat}/{variante}")
    k = Umgang(stile.hallo("uebungschat"), saat, Schalter(**KORTEX.get(variante, {}))) if variante in KORTEX or variante == "zufallsfragen" else None
    if variante == "zufallsfragen":
        k.s.nachfragen = False
    st = Stammtisch(ordner, saat) if variante == "stammtisch" else None
    zuletzt, zs, bekannt, gefragt, abgewiesen = [], [], {}, 0, 0
    for i in range(n):
        if wandel and i == n // 2:
            neu = Nutzer(f"{saat}/neu")
            u.stil, u.eigen = neu.stil, neu.eigen
        lage = r.choices(list(HAEUFIG), HAEUFIG.values())[0]
        text, sicht, pause = r.choice(ANLASS[lage]), None, r.uniform(60, 180)
        sicht, thema = deuten.lage(text), None
        darf = sicht not in stile.OHNE_NACHFRAGE
        if k:
            a = k.empfange({"typ": "anlass", "id": str(i), "wer": "n", "lage": sicht, "erlaubt": stile.erlaubt(sicht), "fragen": darf})
            stil, thema = a["wahl"], a["nachfrage"]
            fehlt = [t for t in stile.THEMEN if t not in bekannt]
            if variante == "zufallsfragen" and darf and fehlt and zr.random() < FRAGERATE:
                thema = zr.choice(fehlt)
        elif st:
            stil = st.frag(art="anlass", text=text, min=pause)["stil"]
        elif variante == "orakel":
            stil = max(stile.ANSAGE, key=lambda s: u.z(lage, s, zuletzt))
        else:
            stil = zr.choice(stile.erlaubt(sicht))
        z = u.z(lage, stil, zuletzt)
        antwort = False
        if thema:
            gefragt += 1
            antwort = zr.random() < u.offen[thema]
            z -= .05 if antwort else .2
            abgewiesen += not antwort
        zuletzt = (zuletzt + [stil])[-2:]
        zs.append(z)
        t, minuten = u.reaktion(z, random.Random(f"{saat}/{i}"))
        if k:
            wert, sicher = deuten.rueckmeldung(t, minuten, stil)
            k.empfange({"typ": "rueckmeldung", "id": str(i), "wert": wert, "sicher": sicher})
            if antwort:
                bekannt[thema] = i
                k.empfange({"typ": "wissen", "wer": "n", "thema": thema, "wert": "x", "auf_frage": True})
        elif st:
            st.frag(art="reaktion", text=t, min=minuten)
            if i % 10 == 9:
                st.frag(art="nacht", min=480)
    if st:
        st.p.stdin.close()
        st.p.wait()
    h = min(100, n)
    return {"saat": saat, "variante": variante, "z": sum(zs) / n, "z_ende": sum(zs[-h:]) / h, "z_anfang": sum(zs[:h]) / h,
            "bekannt": len(bekannt), "bekannt_50": sum(i < 50 for i in bekannt.values()), "gefragt": gefragt, "abgewiesen": abgewiesen}


FRAGERATE = 0.07        # so, dass etwa gleich oft gefragt wird wie bei gezielter Neugier

if __name__ == "__main__":
    ab, zahl, n, varianten, datei = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), sys.argv[4].split(","), sys.argv[5]
    ordner, wandel = sys.argv[6], "wandel" in sys.argv[7:]
    with ProcessPoolExecutor() as p:
        werte = list(p.map(lebe, [(s, n, v, ordner, wandel) for s in range(ab, ab + zahl) for v in varianten]))
    Path(datei).write_text("".join(json.dumps(w) + "\n" for w in werte))
    masse = ("z", "z_anfang", "z_ende", "bekannt", "bekannt_50", "gefragt", "abgewiesen")
    print(f"{'':16s}" + "".join(f"{m:>12s}" for m in masse))
    d = {v: [w for w in werte if w["variante"] == v] for v in varianten}
    for v, ws in d.items():
        print(f"{v:16s}" + "".join(f"{sum(w[m] for w in ws) / zahl:12.3f}" for m in masse))
    for v in varianten[1:]:                     # gepaart gegen die erste Variante, 95 % (Bootstrap über Nutzer)
        print(f"\n{varianten[0]} minus {v}")
        for m in masse:
            x = [a[m] - b[m] for a, b in zip(d[varianten[0]], d[v])]
            rng = random.Random(1)
            b = sorted(sum(rng.choices(x, k=zahl)) / zahl for _ in range(4000))
            print(f"  {m:12s}{sum(x) / zahl:+8.3f} [{b[100]:+.3f}, {b[3899]:+.3f}]")
