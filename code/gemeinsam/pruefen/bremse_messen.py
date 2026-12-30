"""Was bremst sein Lernen am meisten? In der Serverwelt wird je ein Engpass künstlich aufgehoben (Obergrenzen, kein Umbau; Hürde in HUERDEN.md).

python pruefen/bremse_messen.py <lehrer ab> <erste saat> <anzahl> <datei.jsonl> [fassung,...] [basis,...]
Der Kern bleibt unverändert, alle Eingriffe geschehen hier. Auswerten: bremse_auswerten.py
Fortsetzbar: Fertige Leben in der Datei werden übersprungen, Lehrer liegen in <datei>.lehrer. KERNE=Zahl der Prozesse.
"""
import copy
import json
import math
import os
import pickle
import random
import sys
from collections import Counter
from multiprocessing import get_context
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from serverwelt_messen import FERN, R11, UNTERBROCHEN, ZWISCHEN  # noqa: E402  (setzt auch den Pfad zum Kern)
import numpy as np                              # noqa: E402
from kortex import Gehirn, Schalter, erleben as kern, netze, oeffner, weltmodell  # noqa: E402
from kortex.gedaechtnis import Ortsgedaechtnis  # noqa: E402
from kortex.gegend import Gegend                # noqa: E402
from kortex.grundwissen import Grundwissen      # noqa: E402
from server_profil import STUNDE, zaehle        # noqa: E402
from serverwelt import FISCHE, GEGNER, Serverwelt  # noqa: E402

NACHPRUEFUNG = {"lage_4": "lage lage_4", "lage_12": "lage lage_12", "lage_48": "lage lage_48", "weglaufen": "weglaufen"}      # zweiter Lauf: wie viel Erfahrung braucht "lage", und ist es mehr als bloßes Weglaufen?
BASEN = {"r11": R11, "heute": {}}               # wie auf dem Server geprüft / Standard des Kerns heute
STUNDEN = 3
FASSUNGEN = {                                   # Eingriffe je Fassung
    "ohne": "", "merken": "merken", "aehnlich": "aehnlich", "mehr": "mehr", "mehr_merken": "mehr merken", "geteilt": "geteilt",
    "alles": "alles weit", "nutzen": "nutzen", "alles_nutzen": "alles weit nutzen", "lage": "lage", "alles_lage": "alles weit lage lagewissen", "vorausschau": "vorausschau",
    "vorausschau_ehrlich": "vorausschau ehrlich", "ziel": "ziel", "alles_ziel": "alles weit ziel"}
FASSUNGEN |= NACHPRUEFUNG
VIEL, WEITER = 10 ** 9, 400                      # Fenster: ganz offen; zehnmal so weit wie üblich (ganz offen rechnet mit 144 Stunden Vorwissen zu lange)
LEHRER = {}


# --- (a) nichts vergessen ---

def merken(fenster=0):
    """Alle Erinnerungsfenster des Kerns offen. Gilt für den ganzen Prozess, deshalb vor jedem Leben neu gesetzt."""
    weltmodell.FENSTER = oeffner.FENSTER = fenster or 40
    netze.FENSTER = max(600, fenster)
    Ortsgedaechtnis.JE_NAME = VIEL if fenster else 12


def nie_vergessen(g, fenster):
    g.modell.vergessen = False
    if g.selbst:
        g.selbst.verblassen = 1.0
    for w in g.modell.wissen.values():          # schon volle Fenster aus dem Vorwissen weiten
        for n in ("gut", "letzte", "verlust"):
            setattr(w, n, type(w.gut)(getattr(w, n), maxlen=fenster))


# --- (b) Ähnliches geschenkt: was er mit einem Ding erlebt, weiß er sofort auch von allen, die in der Welt wirklich gleich sind ---

def klasse(verb, arg):
    if verb in ("benutzen", "gehe_zu", "platzieren", "truhe_fuellen", "ausruesten"):
        return verb
    if verb == "angreifen":
        return "feind" if arg in GEGNER else "fisch" if arg in FISCHE else None
    if verb == "abbauen" and arg not in ("log", "wheat", "gravel"):
        return "erz" if arg.endswith("_ore") or arg in ("stone", "obsidian") else None
    return verb if verb == "essen" else None


def schenke_aehnliches(g):
    echt = kern.lerne

    def lerne(erfahrung, modell, neugier, netze=None, ort=None):
        echt(erfahrung, modell, neugier, netze, ort)
        h, vor, delta, ok, dauer, verlust, fehlt, neu, x = erfahrung
        verb, _, arg = h.partition(":")
        a = g.faehig.get(verb)
        k = arg and klasse(verb, arg)
        if not k or not a:
            return
        namen = set().union(*g.bekannt.values()) if a["art"] == "ort" else g.bekannt[a["art"]]
        for b in sorted(namen):
            w = modell.wissen.get(f"{verb}:{b}")
            if b == arg or klasse(verb, b) != k or w and w.versuche >= 40:
                continue

            def um(d):
                return d and {p + ":" + (b if n == arg else n) if n else p: v for q, v in d.items() for p, _, n in [q.partition(":")]}
            anders = {q: v for q, v in um(delta).items() if not (verb in ("angreifen", "abbauen") and q.startswith("hat:"))}       # die Beute ist je Art eine andere
            echt((f"{verb}:{b}", um(vor), anders, ok, dauer, verlust, fehlt, neu, x), modell, neugier, None, ort)
    return lerne


# --- (c) mehr erlebt: früheres eigenes Leben oder Erfahrung vieler ---

def zieh_um(g, welt, saat):
    """Dasselbe Gehirn in einer neuen Welt: Es weiß alles, nur Orte und was gerade lief, sind weg."""
    g = copy.deepcopy(g)
    g.saat, g.orte, g.letzter_plan, g.bisher, g.w, g.lage, g.eben_tot = saat, Ortsgedaechtnis(), None, None, None, None, False
    g.orte.nr = g.nr
    g.pech, g.umsonst, g.besiegt, g.erreicht, g.hergegeben = {}, {}, {}, set(), set()
    if g.gegend:
        g.gegend = Gegend(g.s.heimkehr)
    if g.bedrohung:
        g.bedrohung.offen, g.bedrohung.verletzt = [], False
    if g.selbst:
        g.selbst.verletzt = False
    for h, gesehen in g.neugier.gesehen.items():
        if any(ort for _, ort in gesehen):      # die Gegend ist neu, wie in grundwissen.py
            g.neugier.neu[h], g.neugier.gesehen[h] = 1.0, set()
    g.wahrnehmen(welt.wahrnehmung())
    return g


def gib_gefuehl(g, leben):
    """Grundwissen.gib_an gibt nur Weltmodell, Neugier und Netze weiter. Hier auch, woran die Lehrer sich und Angreifer kannten."""
    for zustaende, irrtum, kosten in leben:
        if g.selbst:
            for k, (t, n) in zustaende.items():
                z = g.selbst.zustaende.setdefault(k, [0, 0])
                z[0], z[1] = z[0] + t, z[1] + n
        if g.bedrohung:
            for k, (n, s) in kosten.items():
                z = g.bedrohung.kosten.setdefault(k, [0, 0.0])
                z[0], z[1] = z[0] + n, z[1] + s


# --- (d) Gelerntes besser nutzen ---

def feind(vor):
    p = vor["ich"]["pos"]
    return min(((math.dist(x["pos"], p), x["art"]) for x in vor["wesen"] if x.get("feind")), default=None)


def gefahr_da(vor, verletzt):
    f = feind(vor)
    return bool(f and f[0] < 16 or verletzt or vor["ich"]["leben"] < 0.6)


def auswahl(g, vor, h):
    """Was er jetzt tun könnte: je Fähigkeit das Sinnvollste, dazu, was er tun wollte."""
    geht, da = vor["geht"], {h: 1}
    f = feind(vor)
    for verb in ("fliehen", "hinaus", "graben", "erkunden"):
        if verb not in geht or geht[verb]:
            da[verb] = 1
    for x in geht.get("essen", ()):
        da[f"essen:{x}"] = 1
    if f:
        da[f"angreifen:{f[1]}"] = 1
    if "cow" in geht["angreifen"]:
        da["angreifen:cow"] = 1
    for x in ("cow", "water"):
        if g.orte.naechster(x, vor["ich"].get("dimension"), vor["ich"]["pos"]) and "nahe:" + x not in g.lage:
            da[f"gehe_zu:{x}"] = 1
    return [x for x in da if x == h or x.partition(":")[0] in g.faehig]


def als_handlung(g, h):
    verb, _, arg = h.partition(":")
    a = g.faehig[verb]
    if a is None:
        return h, verb, {}
    ich = g.w["ich"]
    return h, verb, {a["name"]: list(g.orte.naechster(arg, ich.get("dimension"), ich["pos"])) if a["art"] == "ort" else arg}


def eigene_gefahr(g, h):
    """Seine eigene Schätzung: Todesgefahr der Handlung und wie oft er in diesem Zustand mit dieser Fähigkeit starb."""
    p = g.selbst.todesgefahr(g.lage.get("leben", 1), h.partition(":")[0]) if g.selbst else 0
    return max(p, g._gefahr(h), g.modell.ahnung(h, g.lage.get("leben", 1)))


class Lage:
    """Lernt aus denselben Erlebnissen, wie gefährlich eine LAGE ist und wohin jede Fähigkeit von dort führt, statt nur den Schaden der einzelnen Handlung.
    Bewertet wird sein bisheriges Verhalten (Tod in den nächsten rund zwei Minuten), dann wählt er je Lage das Beste."""
    VERBEN = "essen", "fliehen", "hinaus", "graben", "erkunden", "wehren", "jagen", "gehe_zu", "rest"
    ZEIT, HALT, VORTEIL, GENUG, Z = 2400, 10, 0.03, 8, 5 * 4 * 3 * 2

    def __init__(self):
        n, v = self.Z, len(self.VERBEN)
        self.n, self.weiter, self.tot = np.zeros((n, v)), np.zeros((n, v, n)), np.zeros((n, v))
        self.neu, self.q, self.v = 0, None, np.zeros(n)

    @staticmethod
    def zustand(w):
        ich, f = w["ich"], feind(w)
        a = sum(ich["leben"] >= g for g in (0.2, 0.35, 0.6, 0.95))
        b = 0 if not f or f[0] >= 16 else 1 if f[0] >= 9 else 2 if f[0] >= 4 else 3
        c = sum(ich["hunger"] >= g for g in (0.35, 0.9))
        return ((a * 4 + b) * 3 + c) * 2 + bool(w["geht"].get("essen"))

    @classmethod
    def verb(cls, h):
        verb, _, arg = h.partition(":")
        if verb == "angreifen":
            return cls.VERBEN.index("wehren" if arg in GEGNER or arg == "player" else "jagen")
        return cls.VERBEN.index(verb) if verb in cls.VERBEN else len(cls.VERBEN) - 1

    def lerne(self, vor, h, nach, tot):
        s, a = self.zustand(vor), self.verb(h)
        self.n[s, a] += 1
        if tot:
            self.tot[s, a] += 1
        else:
            self.weiter[s, a, self.zustand(nach)] += math.exp(-(nach["t"] - vor["t"]) / self.ZEIT)
        self.neu += 1
        if self.neu >= 50 or self.q is None:
            self.rechne()

    def rechne(self):
        self.neu, n = 0, self.n
        gesamt = np.maximum(n.sum(1), 1e-9)
        grund = self.tot.sum() / max(n.sum(), 1)
        for _ in range(60):                     # Wert seines Verhaltens, seltene Lagen Richtung Durchschnitt
            q = (self.tot + self.weiter @ self.v) / np.maximum(n, 1e-9)
            v = ((q * n).sum(1) + 5 * grund) / (gesamt + 5)
            if np.abs(v - self.v).max() < 1e-4:
                break
            self.v = v
        self.q = (q * n + self.HALT * self.v[:, None]) / (n + self.HALT)

    def waehle(self, vor, h, moeglich):
        if self.q is None:
            return h
        s = self.zustand(vor)
        gut = [(self.q[s, self.verb(x)], x) for x in moeglich if self.n[s, self.verb(x)] >= self.GENUG]
        return min(gut)[1] if gut and min(gut)[0] < self.q[s, self.verb(h)] - self.VORTEIL else h


def kopie(welt, zufall):
    w = copy.copy(welt)
    for n in ("inv", "besucht", "benutzt", "erreicht", "ursachen", "gruppen"):
        setattr(w, n, dict(getattr(welt, n)))
    w.gehabt = set(welt.gehabt)
    w.orte = {d: {p: dict(o) for p, o in ps.items()} if d == welt.dim else ps for d, ps in welt.orte.items()}
    w.feinde, w.hier = [dict(f) for f in welt.feinde], [dict(f) for f in welt.hier]
    w.z, w.r = random.Random(zufall.random()), random.Random(zufall.random())
    return w


def vernuenftig(w):
    """So geht es in der Vorausschau nach dem ersten Schritt weiter."""
    if any(f["boese"] and f["ab"] < 14 for f in w.feinde):
        return "fliehen", None
    if w.hunger < 0.9:
        for x in sorted(w.inv.keys() & w.essbar.keys(), key=lambda x: -w.essbar[x]):
            return "essen", x
    if "cow" in w._hier() and w.hunger < 0.9:
        return "angreifen", "cow"
    return "hinaus", None


VERSUCHE, WEIT = 10, 1600


def vorausschau(welt, g, h, moeglich, zufall, ehrlich):
    """Spielt jede Möglichkeit in Kopien der echten Welt durch: So gut könnte er kurzfristig höchstens entscheiden.
    ehrlich: Er kennt die Regeln der Welt, aber nicht, wer es gerade auf ihn abgesehen hat (das sieht man niemandem an)."""
    wert = {}
    for x in moeglich:
        _, verb, a = als_handlung(g, x)
        a = next(iter(a.values()), None)
        s = 0.0
        for _ in range(VERSUCHE):
            w = kopie(welt, zufall)
            if ehrlich:
                for f in w.feinde + w.hier:
                    f["boese"] = zufall.random() < (w.w["zank"] if f["art"] == "player" else w.w["greift_an"][f["art"]])
            tode, ende = w.tode, w.t + WEIT
            w.handle(verb, a)
            while w.t < ende and w.tode == tode:
                w.handle(*vernuenftig(w))
            s += 1 if w.tode > tode else 0.2 * (1 - w.leben)
        wert[x] = s / VERSUCHE
    best = min(wert, key=lambda x: (wert[x], x))
    return best if wert[best] < wert[h] - 0.05 else h


# --- ein Leben ---

def lebe(basis, eingriffe, saat, stunden=STUNDEN, gehirn=None, lagewissen=None, protokoll=False, mitschreiben=False):
    e = set(eingriffe.split())
    fenster = VIEL if "merken" in e else WEITER if "weit" in e else 0
    merken(fenster)
    s = Schalter(**BASEN[basis])
    welt = Serverwelt(saat, bedrohung=s.bedrohung)
    if gehirn:
        g = zieh_um(gehirn, welt, saat)
    else:
        w = LEHRER.get((basis, "alles")) if "alles" in e else LEHRER.get((basis, "geteilt")) if "geteilt" in e else None
        g = Gehirn(welt.hallo(), FERN, saat, s, zwischenziele=ZWISCHEN, grundwissen=w and w[0], mitschreiben=mitschreiben)
        if w:
            gib_gefuehl(g, w[1])
    if fenster:
        nie_vergessen(g, fenster)
    if "ziel" in e:                             # kennt er einen Weg zum Ziel, geht er ihn: kein Abschweifen, kein Zweifeln, keine Angst davor
        g.ABSCHWEIFEN, g.ZWEIFEL, g.BEREIT = 0.0, 0.0, 1.0
    echt = kern.lerne
    if "aehnlich" in e:
        kern.lerne = schenke_aehnliches(g)
    lage = next((copy.deepcopy(LEHRER[basis, x]) for x in ("lagewissen", "lage_4", "lage_12", "lage_48") if x in e), None) or Lage()
    zufall, geaendert, gefahren = random.Random(f"bremse{saat}"), 0, 0
    vor, eintraege, ende, verletzt, spur, erlebt = welt.wahrnehmung(), [], welt.t + STUNDE * stunden, False, [], Counter()
    g.wahrnehmen(vor)
    try:
        while welt.t < ende:
            h, verb, a = g.entscheide()
            if gefahr_da(vor, verletzt):
                gefahren += 1
                neu = h
                if "nutzen" in e:
                    m = {x: eigene_gefahr(g, x) for x in auswahl(g, vor, h)}
                    best = min(m, key=lambda x: (m[x], x))
                    neu = best if m[best] < m[h] - 0.02 else h
                elif "lage" in e:
                    neu = lage.waehle(vor, h, auswahl(g, vor, h))
                elif "weglaufen" in e:
                    f = feind(vor)
                    neu = "fliehen" if f and f[0] < 9 and "fliehen" in auswahl(g, vor, h) else h
                elif "vorausschau" in e:
                    neu = vorausschau(welt, g, h, auswahl(g, vor, h), zufall, "ehrlich" in e)
                if neu != h:
                    geaendert += 1
                    h, verb, a = als_handlung(g, neu)
                    g.laeuft = h
            if protokoll:
                x = eigene_gefahr(g, h), min(eigene_gefahr(g, x) for x in auswahl(g, vor, h)), float(lage.q[lage.zustand(vor), lage.verb(h)]) if lage.q is not None else 0.0
            bisher = g.bisher
            erg, er = welt.handle(verb, a if len(a) > 1 else next(iter(a.values()), None))
            nach = welt.wahrnehmung()
            tot = any(x["art"] == "tod" for x in er)
            if protokoll:
                u = welt.ursache if tot or welt.getroffen else None
                spur.append((round(x[0], 4), round(x[1], 4), round(x[2], 4), int(tot), int(gefahr_da(vor, verletzt)), erlebt[u] if tot else 0))
                if u:
                    erlebt[u] += 1
            g.erlebe(h, erg, nach, er, UNTERBROCHEN if welt.unterbrochen and not erg["ok"] else None)
            lage.lerne(vor, h, nach, tot)
            eintraege.append((len(eintraege), {"vor": vor, "handlung": h, "ergebnis": erg, "nach": nach, "ereignisse": er, "bisher": bisher}))
            verletzt = welt.getroffen and not tot
            vor = nach
    finally:
        kern.lerne = echt
        merken()
    z = zaehle(eintraege, welt.ursachen, STUNDE * stunden)
    m, je, t = z["summe"], [0] * math.ceil(stunden), 0
    for _, x in eintraege:                      # Tode je Spielstunde: wird er mit der Zeit besser?
        je[min(len(je) - 1, int(t // STUNDE))] += any(y["art"] == "tod" for y in x["ereignisse"])
        t += x["nach"]["t"] - x["vor"]["t"]
    aus = {"tode": m["tode"], "handlungen": m["handlungen"], "stufen": z["stufen"], "je_stunde": je, "hungrig": m["hungrig"], "schwach": m["schwach"], "gelungen": m["gelungen"],
           "gefahren": gefahren, "geaendert": geaendert, "getan": z["getan"], "ursachen": z.get("tod_ursache", {})}
    if protokoll:
        aus["spur"] = spur
    return aus, g, lage


# --- Lehrer und Messung ---

def lehrer(auftrag):
    basis, saat, stunden = auftrag
    _, g, lage = lebe(basis, "", saat, stunden, mitschreiben=True)
    return g, lage


def erfahren(auftrag):
    basis, saat, eingriffe = auftrag
    return lebe(basis, eingriffe, saat, LANG)[1]


LANG, KURZ, VORHER, VIELE = 12, 1, 16, 48       # ein langes Vorleben; zwölf kurze zusammen gleich viel; so viele lange Vorleben; so viele Lehrer für "alles"


def gefuehl(kortexe):
    return [(g.selbst.zustaende if g.selbst else {}, None, g.bedrohung.kosten if g.bedrohung else {}) for g in kortexe]


def vorwissen(k):
    """Gleich mit den Schaltern der Schüler gelernt, sonst täte das jeder Prozess noch einmal."""
    w, m = Grundwissen.aus(k), k[0].modell.einstellungen
    if w.modell.einstellungen != m or w.mit_oeffner != k[0].s.oeffner:
        w._lerne(m, k[0].s.oeffner)
    return w


def lage_aus(paare):
    summe = Lage()
    for _, x in paare:
        summe.n, summe.weiter, summe.tot = summe.n + x.n, summe.weiter + x.weiter, summe.tot + x.tot
    summe.rechne()
    return summe


def Pool():
    return get_context("fork").Pool(int(os.environ.get("KERNE") or os.cpu_count()))      # die Lehrer werden vererbt


def einzeln(auftrag):
    """Ein Lehrer, von der Platte, wenn er schon fertig ist."""
    f, a, datei = auftrag
    if not datei.exists():
        neu = datei.with_suffix(".neu")
        neu.write_bytes(pickle.dumps(f(a)))
        neu.rename(datei)
    return pickle.loads(datei.read_bytes())


def bereite_vor(basen, fassungen, ab, ordner):
    ordner.mkdir(exist_ok=True)
    with Pool() as p:
        def alle(f, auftraege):
            return p.map(einzeln, [(f, a, ordner / ("-".join(map(str, (f.__name__, *a))).replace(" ", "_") + ".pkl")) for a in auftraege], chunksize=1)
        for b in basen:
            if "geteilt" in fassungen:
                k = [g for g, _ in alle(lehrer, [(b, ab + i, KURZ) for i in range(12)])]
                LEHRER[b, "geteilt"] = vorwissen(k), gefuehl(k)
            if any("alles" in f for f in fassungen):
                paare = alle(lehrer, [(b, ab + 100 + i, STUNDEN) for i in range(VIELE)])
                k = [g for g, _ in paare]
                merken(WEITER)
                LEHRER[b, "alles"] = vorwissen(k), gefuehl(k)
                merken()
                LEHRER[b, "lagewissen"] = lage_aus(paare)
            for f in fassungen:
                if f.startswith("lage_"):
                    LEHRER[b, f] = lage_aus(alle(lehrer, [(b, ab + 100 + i, STUNDEN) for i in range(int(f[5:]))]))
            for f in ("mehr", "mehr_merken"):
                if f in fassungen:
                    LEHRER[b, f] = alle(erfahren, [(b, ab + 200 + i, "merken" if "merken" in f else "") for i in range(VORHER)])


def eins(auftrag):
    basis, f, saat, i = auftrag
    aus, _, _ = lebe(basis, FASSUNGEN[f], saat, gehirn=LEHRER[basis, f][i % VORHER] if f.startswith("mehr") else None, protokoll=f == "ohne")
    return {"basis": basis, "fassung": f, "saat": saat, **aus}


if __name__ == "__main__":
    ab, erste, n, datei = int(sys.argv[1]), int(sys.argv[2]), int(sys.argv[3]), Path(sys.argv[4])
    fassungen = sys.argv[5].split(",") if len(sys.argv) > 5 else [f for f in FASSUNGEN if f not in NACHPRUEFUNG]
    basen = sys.argv[6].split(",") if len(sys.argv) > 6 else list(BASEN)
    if "PROBE" in os.environ:
        LANG, VORHER, VIELE = 2, 4, 6
    fertig = set()
    if datei.exists():                          # eine beim Abbruch halb geschriebene Zeile zählt nicht
        zeilen = [z for z in datei.read_text().splitlines(True) if z.endswith("}\n")]
        datei.write_text("".join(zeilen))
        fertig = {(x["basis"], x["fassung"], x["saat"]) for x in map(json.loads, zeilen)}
    auftraege = [(b, f, erste + i, i) for b in basen for i in range(n) for f in fassungen if (b, f, erste + i) not in fertig]
    print(len(fertig), "Leben fertig,", len(auftraege), "offen", flush=True)
    bereite_vor(basen, fassungen, ab, datei.with_suffix(".lehrer"))
    print("Lehrer fertig", flush=True)
    with Pool() as p, open(datei, "a") as aus:
        for x in p.imap_unordered(eins, auftraege, chunksize=1):
            aus.write(json.dumps(x) + "\n")
            aus.flush()
    print("fertig", flush=True)
