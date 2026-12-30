"""Verbindet die Seite mit Kortex und seiner Wohnung. Läuft im Browser (Pyodide).

Statt der simulierten Eltern spricht hier ein Mensch. Kern und Welt sind unverändert; hier steht nur, wann wer an der Reihe ist.
"""
import base64
import json
import math
import pickle
import re
import sys
import types
from pathlib import Path

if sys.platform == "emscripten":
    sys.modules.setdefault("sqlite3", types.ModuleType("sqlite3"))

from zuhause import DER, FARBEN, MOEBEL, OFFEN, SPIELZEUG, TIERE, LEUTE, VERB, ZWEI, Ding  # noqa: E402
from plaudern import WERKE  # noqa: E402
from kortex.gespraech import Zeichen  # noqa: E402
from draussen import HOFDINGE  # noqa: E402
from zahlen import MEHRZAHL, ZAHLEN  # noqa: E402
from hoehe import HNACH, HWEGE, RICHT  # noqa: E402
from namen import NAMEN as VORNAMEN, NIE  # noqa: E402
from kortex.worte import Worte  # noqa: E402

Worte.NAMEN = True

LOB, TADEL = {"super", "gut gemacht", "ja genau", "ja", "gut", "toll", "prima", "genau", "richtig", "bravo", "stimmt", "das stimmt"}, {"nein", "stimmt nicht", "das stimmt nicht", "falsch", "nein falsch", "das war falsch"}
NAMEN = {*HOFDINGE, *WERKE, *SPIELZEUG, *MOEBEL, *TIERE, *LEUTE}
GROSS = {"kortex", *(n for x in (VORNAMEN, NIE) for ns in x.values() for n in ns), *NAMEN, *MEHRZAHL.values(), "schritt", "schritte", "block", "blöcke", "ding", "mitte"}
BLIND = .4                      # kennt er alle Worte und versteht sie trotzdem nicht
RATEN = .8                      # kennt er ein Wort nicht und ist sich weniger sicher, fragt er nach
FRIST = 6                       # so viele Handlungen am Stück, wenn er allein machen darf
WOHIN = {"l": "nach links", "r": "nach rechts", "v": "nach vorne", "h": "nach hinten", "o": "nach oben", "u": "nach unten"}
FRAGEWORT = {"wo", "was", "wer", "wie", "welche", "welcher", "welches", "warum", "wieso", "wann", "ist", "sind", "bist", "hast", "hat", "wovon"}
BITTE = {"kannst", "könntest", "würdest", "gibst"}       # "Kannst du mir den Ball geben?" ist trotz Fragezeichen eine Bitte
BEFEHL = BITTE | {v[4] for v in VERB.values()} | {"lauf", "hol", "komm", "kletter", "klettere", "steig", "bitte", "du"}
TRAURIG = .5
gefragt = None                  # worauf der Mensch zeigte, als er zuletzt fragte: {"blick", "stand": "offen", "falsch" oder "unwissend"}
fragt = None                    # Kortex hat von sich aus geredet: {"ding"} (None: er erzählt nur)
unklar = None                   # {"satz", "tat"}: eine Bitte mit einem Wort, das er nicht kennt; er fragte nach, statt zu raten
antwort = None                  # (handlung, ok, grund): was er eben für den traurigen Menschen tat und worauf der noch nicht reagierte
g = z = None
bei, offen, neues = {}, None, []        # ding -> (wie, wobei); was er eben gesagt hat und worauf noch niemand antwortete


KLEIN = {"ich", "du", "er", "sie", "es", "mir", "mich", "dir", "dich"}


def schoen(worte):
    wie = z.__dict__.get("geschrieben", {}) if z else {}
    s = " ".join(wie.get(w) or (w.capitalize() if w in GROSS or w not in KLEIN and g and g.worte.namen.wen(w) else w) for w in worte)
    if worte and worte[0] in wie:
        return s
    return s[:1].upper() + s[1:]


def nenne(k, fall="akk"):
    """Bezeichnung für den Menschen, immer genau"""
    d = z.dinge[k]
    if k in z.sorte:
        return d.name.capitalize()
    if d.art == "werk":
        return f"{DER[fall][d.g]} {d.farbe}{'en' if fall == 'dat' or fall == 'akk' and d.g == 'm' else 'e'} {d.name.capitalize()}"
    if d.art == "neu":
        return f"dem {d.farbe}en unbekannten Ding" if fall == "dat" else f"das {d.farbe}e unbekannte Ding"
    if d.art == "mensch":
        return {"akk": "dich", "dat": "dir", "nom": "du"}[fall] if k == z.wer else d.name.capitalize()
    e = "en" if fall == "dat" or fall == "akk" and d.g == "m" else "e"
    return " ".join([DER[fall][d.g], *([("groß" if d.gross else "klein") + e, d.farbe + e] if d.farbe else []), d.name.capitalize()])


def tat(v, x, y=None, wer="er"):
    """'nimmt den kleinen roten Ball' oder als Grundform"""
    nenn, _, _, er, _, teil = VERB[v]
    if v in RICHT:
        r, n = HWEGE[x]
        t = f"{('einen', 'zwei', 'drei')[n - 1]} {('Schritt' if v == 'geh' else 'Block') if n == 1 else 'Schritte' if v == 'geh' else 'Blöcke'} {WOHIN[r]}"
        if v == "geh" and r in "ou":
            nenn, er = "klettern", "klettert"
        return f"{er} {t}" if wer == "er" else f"{t} {nenn}"
    if v == "geh_hin":
        t = re.sub("^zu dem", "zum", re.sub("^zu der", "zur", f"zu {nenne(x, 'dat')}"))
    elif v == "reiche":
        t = f"{nenne(y, 'dat')} {nenne(x)}"
    elif v in ZWEI:
        t = f"{nenne(x)} {({'lege_in': 'in', 'lege_auf': 'auf', 'lege_neben': 'neben'})[v]} {nenne(y)}"
    else:
        t = nenne(x)
    return f"{er} {t} {teil}".strip() if wer == "er" else f"{t} {nenn}"


def ein(k):
    """'ein Ball'"""
    d = z.dinge[k]
    if k in z.sorte:
        return d.name.capitalize()
    return ("eine " if d.g == "f" else "ein ") + d.name.capitalize()


def worauf(k):
    """Das Möbel, auf oder in dem es liegt"""
    x, tief, y = z.platz[k]
    if .1 < y < .9:
        nah = [(abs(x - p[0]) + abs(tief - p[1]), m) for m, p in z.platz.items() if z.dinge[m].art == "möbel"]
        return min(nah)[1] if nah else None


def lage():
    z.richte()
    da = [*z.ort, *([z.hand] if z.hand else [])]
    return {"dinge": [{"id": k, "name": d.name, "art": d.art, "sorte": z.sorte.get(k), "g": d.g, "kleid": k in z.sorte and d.art == "mensch" and "#" + "".join(f"{int(90 + 150 * z.eigen[k][f]):02x}" for f in "rgb") or None, "farbe": d.farbe, "gross": d.gross, "text": nenne(k, "nom"), "hoch": k in z.hoch, "hand": k == z.hand,
                       "ort": z.platz.get(k), "unter": worauf(k) if k in z.platz else None, "traurig": z.wohl.get(k, 1) < TRAURIG, "du": k == z.wer, "auf": d.name in OFFEN} for k in da for d in (z.dinge[k],)],
            "garten": bool(z.garten), "ich": z.ich_da, "ich_y": z.ich_y, "gebaut": z.gebautes, "loecher": z.loecher, "wer": z.dinge[z.wer].name, "rufname": schoen([g.worte.namen.name(z.wer) or "mama"]), "wunsch": bool(offen), "getroestet": bool(antwort), "gefragt": gefragt and gefragt["stand"],
            "fragt": fragt and {"ding": fragt["ding"], "heißt": fragt["ding"] and z.dinge[fragt["ding"]].art != "neu" and ein(fragt["ding"])}, "lobbar": bool(g.worte.bitte and g.worte.bitte["getan"])}


def erlebe(ereignisse, h="schau", ok=True, grund=None):
    g.erlebe(h, {"ok": ok, "grund": grund}, z.wahrnehmung(), ereignisse)


def raeume(garten=None):
    bei.clear()
    z.prüfung, z.reden = True, "eltern"
    z.GARTEN = .5 if garten is None else float(garten)
    z.ZAEHL = 0                                     # dafür gibt es einen Knopf
    z.neue_szene()
    for k in [k for k in z.ort if k in z.sorte][2:]:        # zwei zu Besuch, sonst wird es eng
        del z.ort[k]
        z.platz.pop(k, None)
    mama()
    z.wohl[z.wer] = .85
    z.hunger = z.leben = 1.0


def mama():
    """Der Mensch vor der Seite ist immer dieselbe Person"""
    k = z.regal["mama", None, None]
    if k not in z.ort:
        weg = next(x for x in z.ort if z.dinge[x].art == "mensch")
        z.ort = {k if x == weg else x: p for x, p in z.ort.items()}
        z.platz[k] = z.platz.pop(weg)
    z.wer = k
    g.gespraech.sprecher = {k}                      # nur der Mensch vor der Seite redet mit ihm
    z.stelle()


def dazu(neu, jetzt, vorher):
    """neu + (jetzt - vorher), für verschachtelte Zahlen: Was der Mensch ihm beibrachte, kommt zum neuen Stand dazu"""
    if isinstance(jetzt, dict):
        neu = {} if neu is None else neu
        for k, x in jetzt.items():
            if x != (alt := vorher.get(k) if vorher else None):
                neu[k] = dazu(neu.get(k), x, alt)
        return neu
    if isinstance(jetzt, list):
        neu = [None] * len(jetzt) if neu is None else neu
        return [dazu(a, x, vorher[i] if vorher else None) for i, (a, x) in enumerate(zip(neu, jetzt))] + neu[len(jetzt):]
    return (neu or 0) + jetzt - (vorher or 0)


def tafeln(G):
    """Alles, was er aus Gesprächen gelernt hat, als verschachtelte Zahlen"""
    t = {(k, f): getattr(getattr(G, k), f) for k in ("fragt", "gleich", "bezug", "mich", "gestellt") for f in ("alle", "je", "kraft") if hasattr(getattr(G, k), f)}
    t |= {(k, a, f): getattr(x, f) for k in ("sagt", "antw") for a, x in getattr(G, k).items() for f in ("alle", "je")}
    t |= {(k,): getattr(G, k) for k in ("profil", "in_antwort", "daneben", "leer", "saetze", "auf", "rahmen", "nach", "nach2", "zahl", "steht_fuer")}
    return t


def gespraeche(alt, basis, heisst):
    """Was der Mensch ihm in Gesprächen beibrachte: Zahlen dazu, Erzähltes ans Ende seiner Erinnerung"""
    G = g.gespraech
    neu = tafeln(G)
    for k, x in tafeln(alt).items():
        if k not in neu and k[0] == "antw":
            G.antw[k[1]] = Zeichen()
            neu = tafeln(G)
        dazu(neu[k], x, basis["tafeln"].get(k))
    for t in alt.taten:
        if t["her"] == "gehört" and t["nr"] > basis["nr"]:
            G.taten.append({**t, "nacht": G.nacht - (alt.nacht - t["nacht"]), "nr": G.nr, **{k: heisst.get(t[k], t[k]) for k in ("x", "y", "wer")}})


def uebernimm(stand, fassung):
    """Ein Leben aus einer früheren Fassung der Seite: Beigebrachtes und die unbekannten Dinge bleiben, Zimmer und übriges Können sind neu"""
    alt_g, alt_z, _, _, n = pickle.loads(base64.b64decode(stand))
    heisst = {k: z.regal[was] for was, k in alt_z.regal.items()}        # dasselbe Ding hat in jedem Leben einen anderen inneren Namen
    neues.clear()
    for i, k in enumerate(n):
        heisst[k] = f"neu{i}"
        neues.append(heisst[k])
        z.dinge[heisst[k]], z.eigen[heisst[k]] = alt_z.dinge[k], alt_z.eigen[k]
    basis, rede, *mehr = pickle.loads(base64.b64decode(Path(__file__).with_name(f"alt{fassung}.b64").read_text()))
    W, A = g.worte, alt_g.worte
    um = lambda t: {w: {heisst.get(d, d): x for d, x in je.items()} for w, je in t.items()}
    for k, x in basis.items():
        if k != "bild":
            j = getattr(A, k)
            setattr(W, k, dazu(getattr(W, k), *((um(j), um(x)) if k == "hiess" else (j, x))))
    for w, x in A.bild.items():
        v = basis["bild"].get(w)
        if x != v and (w != "mama" or fassung > 1):         # wer "Mama" ist, wusste die erste Fassung selbst nicht
            d = dazu(None, x, v)
            W._merke(W.bild.setdefault(w, [0.0, {}, {}, {}]), {}, 0)
            for i, y in enumerate((d[0], d[1], d[2], d[3] if len(d) > 3 else dict.fromkeys(d[1], d[0]))):
                W.bild[w][i] = dazu(W.bild[w][i], y, None)
    for k, x in rede.items():
        setattr(W.sprechen, k, dazu(getattr(W.sprechen, k), getattr(A.sprechen, k), x))
    for k, x in ((mehr[0].get("sinne") if mehr else None) or {}).items():     # was aus Irrtum gelernt wurde
        if getattr(W, k, None) and getattr(A, k, None):
            for f in x:
                setattr(getattr(W, k), f, dazu(getattr(getattr(W, k), f), getattr(getattr(A, k), f), x[f]))
    if mehr and mehr[0].get("zahlen"):          # weitergezählt, neue Worte fürs Rechnen
        Z, A2, b = g.gespraech.zahlen, alt_g.gespraech.zahlen, mehr[0]["zahlen"]
        Z.nach = dazu(Z.nach, A2.nach, b["nach"])
        Z.sinn.kraft, Z.sinn.mal = dazu(Z.sinn.kraft, A2.sinn.kraft, b["kraft"]), dazu(Z.sinn.mal, A2.sinn.mal, b["mal"])
    if mehr:
        gespraeche(alt_g.gespraech, mehr[0], heisst)
    z.geschrieben = {**z.__dict__.get("geschrieben", {}), **alt_z.__dict__.get("geschrieben", {})}
    da = [heisst[k] for k in n if k in alt_z.ort or k == alt_z.hand]
    for k in da:
        z.ort[k] = [2, 0, 3]
    z.stelle()
    g.wahrnehmen(z.wahrnehmung())


def hoere(satz, melodie, **mehr):
    """Der Mensch sagt etwas"""
    z.ereignisse = []
    z.t += 20
    z.sage(satz, melodie, **mehr)
    erlebe(z.ereignisse)


def schritt(allein=False, redet=False):
    """Kortex tut eins. -> {text, art, lage}"""
    global offen, antwort, fragt
    g.gespraech.FRAGT, g.gespraech.ERZAEHLT = "neugier" if redet else "", redet
    h, v, a = g.entscheide()
    if v == "rede":
        z.t += 20
        erlebe([], h)
        k = a.get("blick")
        fragt = {"ding": k if k in z.ort and k != z.wer else None}
        return {"art": "fragt" if fragt["ding"] else "erzählt", "text": schoen(a["worte"]) + ("?" if fragt["ding"] else "."), "lage": lage()}
    if v == "sage":                                     # erst die Antwort des Menschen macht daraus ein Erlebnis
        offen = h
        return {"art": "sagt", "text": schoen(a["worte"]), "wunsch": [g.worte.sprechen.wunsch[0], g.worte.sprechen.wunsch[1]], "lage": lage()}
    da = set(z.ort)
    ziel, hand, taten = a.get("ziel"), z.hand, len(z.buch)
    vorher = dict(z.wohl)
    ok, grund, er = z.handle(v, ziel)
    if v == "schau":
        text = "schaut sich um"
    elif v in ZWEI and not hand:
        text = "hat nichts in der Hand"
    else:
        text = tat(v, hand, ziel) if v in ZWEI else tat(v, ziel)
    if v == "baue" and ok and (neu := set(z.ort) - da):
        w = nenne(neu.pop())                            # aus "den roten Turm" wird "einen roten Turm"
        text = f"baut aus {nenne(ziel, 'dat')} " + w.replace("den ", "einen ", 1).replace("das ", "ein ", 1).replace("e Haus", "es Haus")
    if ok and v in ZWEI:
        bei[hand] = [v, ziel]
    elif ok and v in ("nimm", "iss", "wirf", "pflanze", "bau_ab", "hack"):
        bei.pop(ziel, None)
        for k in [k for k, (_, y) in bei.items() if y == ziel]:
            del bei[k]
    if ok and v == "hack" and z.regal["holz", None, None] in set(z.ort) - da:
        text += ". Jetzt liegt da Holz"
    warum = {"zu hoch": "es liegt zu hoch", "klemmt": "es klemmt", "schmeckt nicht": "das kann man nicht essen", "geht nicht": "das geht nicht"}.get(grund)
    if not ok and ziel in z.dinge and ziel not in z.ort:
        warum = "es ist nicht da"
    if not ok and v in RICHT:
        r = HWEGE[ziel][0]
        warum = "höher geht es nicht" if r == "o" and z.ich_y >= 0 and v != "grab" else "tiefer geht es nicht" if r == "u" and v != "bau_hin" and z.ich_y <= 0 else "nach unten kann man nicht bauen" if r == "u" and v == "bau_hin" else "dafür muss er erst herunter" if z.ich_y > 0 else "da ist nichts zum Graben"
    if not ok:
        text = f"will {'aus ' + nenne(ziel, 'dat') + ' etwas bauen' if v == 'baue' else tat(v, ziel, wer='')}, aber {warum or 'es klappt nicht'}" if v not in ZWEI else text
    if any(e["art"] == "schaden" for e in er):
        text += ". Aua, heiß!"
    for _, _, k, d, nochmal, _ in z.buch[taten:]:
        satz = next((x["daten"]["worte"] for x in er if x["art"] == "gehoert" and x["daten"].get("wer") == k), None)
        wer = nenne(k, "nom")
        wer = wer[:1].upper() + wer[1:]
        if nochmal is not None:
            text += f". {wer} will das nicht" + (f": „{schoen(satz)}“" if z.dinge[k].art == "mensch" and satz else "")
        elif d > .1:
            text += f". {wer} freut sich" + (" und ist nicht mehr traurig" if vorher[k] < TRAURIG <= z.wohl[k] else "")
        elif d < 0:
            text += f". {wer} wäre lieber allein"
    if allein and ok and ziel == z.wer and v in ("reiche", "geh_hin") and z.wohl[ziel] < TRAURIG:
        antwort = h, ok, grund                          # wie das tat, sagt der Mensch
    else:
        erlebe(er, h, ok, grund)
    return {"art": "tut", "tat": v, "ziel": ziel, "ok": ok, "text": text, "lage": lage()}


def schweige():
    """Auf seinen Wunsch oder seinen Trost ging niemand ein"""
    global offen, antwort, gefragt, fragt
    gefragt = fragt = g.gespraech.mein = g.gespraech.offen = None
    if antwort:
        (h, ok, grund), antwort = antwort, None
        z.t += 20
        erlebe([], h, ok, grund)
    if offen:
        h, offen = offen, None
        z.t += 20
        erlebe([], h)


def spielername(wort):
    """Namen wie crafttixLP oder Max_123: Kortex hört nur die Buchstaben, die Seite merkt sich, wie man sie schreibt"""
    klar = "".join(c for c in wort if c.isalpha())
    if len(klar) < 3 or klar == wort and (wort.isupper() or wort[1:].islower()):
        return wort
    z.__dict__.setdefault("geschrieben", {})[klar.lower()] = wort
    return klar


def worte_aus(text):
    """Die Worte eines Satzes; "nachoben" sind zwei. Ziffern und Rechenzeichen liest die Seite ihm vor: "2 + 3" ist "zwei plus drei\""""
    text = re.sub(r"\b[^\W\d_][\w]*\b", lambda m: spielername(m[0]), text)
    for zeichen, wort in (("+", " plus "), ("-", " minus "), ("−", " minus ")):
        text = re.sub(rf"(?<=[\d\s]){re.escape(zeichen)}(?=[\d\s])", wort, text)
    text = re.sub(r"\d+", lambda m: f" {ZAHLEN[int(m[0]) - 1]} " if 0 < int(m[0]) <= 10 else " ", text)
    text = re.sub(r"\bwieviele?\b", lambda m: "wie viel" + "e" * m[0].lower().endswith("e"), text, flags=re.I)
    kennt = lambda w: w in g.worte.bild or w in g.worte.tat
    return [t for w in re.findall(r"[a-zäöüß]+", text.lower()) for t in (("nach", w[4:]) if w[:4] == "nach" and not kennt(w) and kennt(w[4:]) else (w,))]


def sage(text, blick, an=""):
    """Ein Satz des Menschen. Der Tonfall ergibt sich daraus, ob er dabei auf etwas zeigt."""
    global unklar
    if unklar and unklar["tat"] and " ".join(worte_aus(text)) not in LOB | TADEL:       # nur gleich danach ist klar, worauf sich das Lob bezieht
        unklar = None
    teile = [] if blick else [t for t in re.split(r"[,.;]?\s*\b(?:und dann|und danach|dann|danach)\b", text, flags=re.I) if worte_aus(t)]
    if len(teile) > 1:                          # mehrere Bitten nacheinander: das Zerlegen macht die Seite, nicht Kortex
        r = []
        for t in teile:
            r.append(sage(t, ""))
            if offen or r[-1]["art"] != "bitte":
                break
        return {"art": "kette", "teile": r, "lage": lage()}
    w = worte_aus(text)
    if not w:
        return {"art": "leer"}
    reihe = g.gespraech.zahlen.reihe()
    if len(w) > 2 and w[:3] == reihe[:3]:       # der Mensch zählt vor, auch weiter, als er schon kann
        schweige()
        z.ereignisse = []
        z.t += 20
        for i, x in enumerate(w):
            z.sage(x, "zaehlen", erstes=i == 0)
        erlebe(z.ereignisse)
        return {"art": "gezaehlt", "bis": w[-1], "kann": (g.gespraech.zahlen.reihe() or [""])[-1], "lage": lage()}
    if w[0].startswith("zaehl"):
        w[0] = w[0].replace("ae", "ä")
    if len(w) == 3 and w[1] in ("plus", "minus"):
        w = ["was", "ist", *w]
    satz = " ".join(w)
    if w[0] == "nein" and len(w) > 2 and satz not in TADEL and not (antwort or fragt or offen):      # "Nein, ich heiße ...": erst das Nein, dann, wie es richtig ist
        if gefragt:
            werte(False)
        elif g.worte.bitte:
            urteile(False)
        return sage(re.sub(r"^\W*nein\W*", "", text, flags=re.I), blick, an)
    if w[0] in ("hallo", "hi", "hey") and len(w) > 2 and w[1] in ("ich", "mein", "wie", "kortex"):
        return sage(re.sub(r"^\W*\w+\W*", "", text), blick, an)
    frage = w[0] not in BITTE and ("?" in text or w[0] in FRAGEWORT or satz.startswith("und der ") and len(w) == 3) or not blick and g.gespraech.zahlen.laut(w)       # auf "zähl bis fünf" antwortet man mit Worten
    if gefragt and not frage:
        if gefragt["stand"] != "offen" and (len(w) == 1 or w[0] not in BEFEHL and w[1] not in BEFEHL - {"du", "bitte"} and not (w[0] in ("ich", *LEUTE) and len(w) > 2)):
            return berichtige(satz, blick)
        if satz in LOB | TADEL:
            return werte(satz in LOB)
    if frage:
        return frage_ihn(satz, blick)
    if fragt and not (blick and blick != fragt["ding"]):
        return antworte_ihm(satz)
    if antwort and (satz in LOB | TADEL or w[0] in ("danke", "nein")):
        return reagiere(w[0] != "nein" and satz not in TADEL)
    if not blick and re.match(r"ich bin (sehr |so |ganz )?traurig", satz):
        return traurig()
    w = ["heiße" if x == "heisse" else x for x in w]
    satz = " ".join(w)
    if w[:3] == ["mein", "name", "ist"] and len(w) == 4:
        w = ["ich", "heiße", w[3]]
        satz = " ".join(w)
    if not blick and len(w) == 3 and (w[:2] in (["ich", "heiße"], ["du", "heißt"]) or w[:2] in (["ich", "bin"], ["du", "bist"]) and (w[2] in GROSS - NAMEN or w[2] in z.__dict__.get("geschrieben", {}) or re.search(rf"\b{w[2].capitalize()}\b", text))):
        schweige()
        hoere(satz, "zeigen", blick=z.wer if w[0] == "ich" else "ich")
        return {"art": "genannt", "wer": "dich" if w[0] == "ich" else "ihn", "name": z.__dict__.get("geschrieben", {}).get(w[2]) or w[2].capitalize(), "lage": lage()}
    if not blick and (w[0] == "ich" or w[:2] in (["du", "bist"], ["du", "hast"]) or w[0] in ("papa", "oma", "mama") and len(w) > 2):
        schweige()
        davor = g.gespraech.taten[-1:]
        hoere(satz, "erzaehlen")
        t = next((t for t in g.gespraech.taten[-1:] if not davor or t is not davor[0]), None)
        return {"art": "erfahren", "gemerkt": bool(t and t["her"] == "gehört"), "lage": lage()}
    if satz in LOB | TADEL:
        return urteile(satz in LOB) if g.worte.bitte else {"art": "bezug"}
    hoert = w if blick else g.worte.hoere_hin(w)            # so versteht er Vertipptes
    neu = [x for x in dict.fromkeys(hoert) if x not in g.worte.bild and x not in g.worte.tat and x not in g.worte.beitat]
    da = {z.dinge[k].name for k in (*z.ort, *([z.hand] if z.hand else []))}
    fehlt = [x.capitalize() for x in dict.fromkeys(hoert) if (x in NAMEN or any(z.dinge[k].name == x for k in z.sorte)) and x not in da]
    schweige()
    if blick in z.ort or blick and blick == z.hand:
        viele = [blick, *(k for k in z.ort if k != blick and z.dinge[k].name == z.dinge[blick].name)] if w[:2] in (["das", "sind"], ["da", "sind"]) else []
        hoere(satz, "zeigen", blick=blick, **({"viele": viele} if len(viele) > 1 else {}))
        return {"art": "gezeigt", "neu": neu, "text": nenne(blick), "lage": lage()}
    if w[:2] in (["das", "ist"], ["da", "ist"], ["schau", "mal"], ["das", "sind"]):
        return {"art": "worauf"}
    z.leben = z.hunger = 1.0
    z.getan = []
    g.worte.sucht = False                       # bei den Eltern probiert er Verschiedenes, hier nimmt er immer das Wahrscheinlichste
    hoere(satz, "bitte", **({"an": an} if an else {}))
    g.worte.sucht = True
    b = g.worte.bitte
    if an:                                      # der Ruf selbst muss ihm nichts sagen
        neu = [x for x in neu if x not in (w[0], w[-1])]
    if not b:                                   # er glaubt, das gilt einem anderen
        return {"art": "nicht_ich", "satz": text, "neu": neu, "lage": lage()}
    m = b and b["meint"]
    if not m:
        return {"art": "nichts", "neu": neu, "lage": lage()}
    v, x, y, wie = m
    sinn = tat(v, x, y, wer="")
    n = 1 + len(b.get("auch") or ())
    if n > 1:
        sinn = sinn.replace(nenne(x), f"{ZAHLEN[n - 1] if n <= 10 else n} {MEHRZAHL.get(z.dinge[x].name, z.dinge[x].name).capitalize()}")
    sicher = b["sicher"]
    if v in RICHT and b["werte"]:               # wie viele Schritte, darf offen bleiben, wenn die Richtung klar ist
        hoch = max(b["werte"].values())
        p = {m: math.exp(x - hoch) for m, x in b["werte"].items()}
        sicher = sum(q for m, q in p.items() if m[0] == v and m[3] == wie and HWEGE[m[1]][0] == HWEGE[x][0]) / sum(p.values())
    if n > 1 and b["werte"]:                    # welche davon, darf auch offen bleiben
        hoch = max(b["werte"].values())
        p = {m: math.exp(q - hoch) for m, q in b["werte"].items()}
        sicher = sum(q for m, q in p.items() if m[0] == v and m[2:] == (y, wie) and m[1] in z.dinge and z.dinge[m[1]].name == z.dinge[x].name) / sum(p.values())
    hoch = max(b["werte"].values(), default=0)      # welches von mehreren gleichen, ist dafür egal
    p = {q: math.exp(s - hoch) for q, s in b["werte"].items()}
    gleich = lambda a, c: a == c or a in z.dinge and c in z.dinge and z.dinge[a].name == z.dinge[c].name
    klar = max(sicher, sum(s for q, s in p.items() if (q[0], q[3]) == (v, wie) and gleich(q[1], x) and gleich(q[2], y)) / max(sum(p.values()), 1e-9))
    if klar < (RATEN if neu else BLIND):                # lieber nachfragen als irgendetwas tun
        g.worte.bitte = None
        unklar = {"satz": satz, "tat": None}
        return {"art": "unklar", "neu": [], "wort": schoen(neu[:1]) if neu else "", "lage": lage()}
    if unklar:
        unklar["tat"] = (v, x, y) if wie == "tu" and n == 1 else None
    sinn = {"tu": sinn, "lass": f"nicht {sinn}", "ohne": sinn}[wie]
    r = {"art": "bitte", "neu": neu, "fehlt": fehlt, "sinn": sinn[:1].upper() + sinn[1:], "sicher": round(sicher, 2), "schritte": []}
    for _ in range(5 + 2 * (n - 1)):
        if not g.worte.bitte:
            break
        if g.worte.bitte["getan"]:
            break
        s = schritt()
        if r["schritte"] and s["text"] == r["schritte"][-1]["text"] and not s.get("ok"):
            break                               # noch einmal dasselbe geht auch nicht
        r["schritte"].append(s)
        if offen:
            break
    r["lage"] = lage()
    return r


def frage_ihn(satz, blick):
    """Eine Frage: Was er weiß, sagt er, sonst sagt er, dass er es nicht weiß"""
    global gefragt, unklar
    unklar = None
    schweige()
    g.worte.bitte = None
    blick = blick if blick in z.ort or blick and blick == z.hand else ""
    hoere(satz, "frage", an="ich", **({"blick": blick} if blick else {}))
    a = g.gespraech.antworte()
    if a:
        gefragt = {"blick": blick or (g.gespraech.eben or {}).get("inhalt", {}).get("ding"), "stand": "offen" if g.gespraech.eben else "unwissend"}
    return {"art": "antwort", "text": schoen(a) + "." if a else "", "lage": lage()}


def werte(gut):
    """Der Mensch sagt, ob die Antwort stimmte"""
    global gefragt
    if not gefragt:
        return {"art": "leer"}
    hoere("genau" if gut else "nein", "lob" if gut else "tadel")
    gefragt = None if gut else {**gefragt, "stand": "falsch"}
    return {"art": "stimmt" if gut else "falsch", "lage": lage()}


def egal():
    schweige()
    return {"art": "leer", "lage": lage()}


def berichtige(satz, blick=""):
    """... und wie er hätte antworten können"""
    global gefragt
    k, gefragt = blick or gefragt["blick"], None
    hoere(satz, "antwort", an="ich", fuer="ich", **({"blick": k} if k in z.ort else {}))
    return {"art": "berichtigt", "lage": lage()}


def antworte_ihm(satz):
    """Er hat gefragt oder erzählt, der Mensch antwortet"""
    global fragt
    k, fragt = fragt["ding"], None
    if satz in ("jetzt nicht", "nein", "lass mich", "später"):
        hoere("jetzt nicht", "abwehr", an="ich")
        return {"art": "abgelehnt", "lage": lage()}
    if k in z.ort:
        hoere(satz, "antwort", an="ich", blick=k)
    else:
        hoere(satz, "anteil", an="ich")
    return {"art": "beantwortet", "ding": bool(k), "lage": lage()}


def urteile(gut):
    if not g.worte.bitte:
        return {"art": "leer"}
    global unklar
    hoere("super" if gut else "nein", "lob" if gut else "tadel")
    r = {"art": "lob" if gut else "tadel", "lage": lage()}
    if gut and unklar and unklar["tat"]:        # das hatte der Mensch also vorhin mit den fremden Worten gemeint
        hoere(unklar["satz"], "bericht", gesehen=list(unklar["tat"]))
        r["auch"] = schoen(unklar["satz"].split())
        unklar = None
    return r


def traurig():
    """Der Mensch ist traurig. Das sagt ihm niemand, er sieht es nur."""
    schweige()
    g.worte.bitte = None
    z.wohl = {k: .85 for k in z.wohl}           # nur du, damit klar ist, wen er meint
    z.wohl[z.wer] = .2
    z.leben = z.hunger = 1.0
    erlebe([])
    return troeste()


def troeste(bis=5):
    r = []
    for _ in range(bis):
        r.append(schritt(True))
        if offen or antwort:
            break
        if g.bisher != "mitfuehlen":            # ihm fällt nichts ein, wovon er sich etwas verspricht
            return {"art": "ratlos", "schritte": r, "lage": lage()}
    return {"art": "allein", "schritte": r, "lage": lage()}


def reagiere(gut):
    """Der Mensch sagt oder zeigt, wie ihm das tat"""
    global antwort
    if not antwort:
        return {"art": "leer"}
    (h, ok, grund), antwort = antwort, None
    z.wohl[z.wer] = min(.95, z.wohl[z.wer] + .35) if gut else max(.05, z.wohl[z.wer] - .15)
    z.ereignisse = []
    z.t += 20
    satz = "danke das tut gut" if gut else "nein lass das"
    z.ereignisse.append({"art": "gehoert", "daten": {"wer": z.wer, "melodie": "zuruf", "worte": satz.split()}})
    erlebe(z.ereignisse, h, ok, grund)
    r = troeste(3) if not gut else {"art": "", "schritte": []}
    return {"art": "reagiert", "gut": gut, "ratlos": r["art"] == "ratlos", "schritte": r["schritte"], "lage": lage()}


def mache():
    """Er darf tun, was er will, bis er etwas sagt"""
    schweige()
    g.worte.bitte = None
    r = []
    for _ in range(FRIST):
        r.append(schritt(True, True))
        if offen or antwort or fragt or r[-1]["text"] in [s["text"] for s in r[:-1]]:       # fängt er an, sich zu wiederholen, reicht es
            break
    return {"art": "allein", "schritte": r, "lage": lage()}


def helfe(k, wie):
    """Der Mensch antwortet auf seinen Wunsch: wie = gib oder auf"""
    global offen
    if not offen or k not in z.ort:
        return {"art": "leer"}
    h, offen = offen, None
    z.ereignisse = []
    z.t += 20
    if wie == "gib":
        z._gib(k)
        bei.pop(k, None)
    else:
        z.klemmt.discard(k)
        z.sage(z.erzaehlsatz(("öffne", k, None), "ich"), "bericht", gesehen=["öffne", k, None])
    satz = schoen(z.ereignisse[-1]["daten"]["worte"])
    erlebe(z.ereignisse, h)
    return {"art": "geholfen", "text": satz, "schritte": [schritt(True)], "lage": lage()}


def bringe():
    """Etwas, das er noch nie sah: jedes Mal dieselbe Form in anderer Farbe"""
    schweige()
    g.worte.bitte = None
    if len(neues) == len(FARBEN):
        k = next((k for k in neues if k not in z.ort and k != z.hand), None)
    else:
        f = list(FARBEN)[(2 + len(neues)) % len(FARBEN)]
        k = z._neu(Ding("unbekanntes ding", "neu", "n", (.1, .5, 0, .2, .3, .9, 0, .7), .4, f, False))
        neues.append(k)
    if k:
        z.ort[k] = [2, 0, 3]
        z.stelle()
        z.t += 20
        erlebe([])
    return {"art": "gebracht", "da": bool(k), "lage": lage()}


def zaehlen():
    """Eine Menge zum Zählen hinlegen"""
    schweige()
    g.worte.bitte = None
    bei.clear()
    z.hand = None
    z.zaehlszene()
    dinge = {k for ks in z.mengen.values() for k in ks}
    z.ort = {k: p for k, p in z.ort.items() if k in dinge or k == z.wer}        # sonst steht jemand davor
    z.hoch, z.klemmt = set(), set()
    z.platz = {k: p for k, p in z.platz.items() if k in z.ort}
    z.platz[z.wer] = [.95, -.45, 0]
    z.ich_da, z.ich_y, z.gebautes, z.loecher = [-.85, -.35], 0, [], []
    z.t += 20
    erlebe([])
    return {"art": "hingelegt", "was": MEHRZAHL[sorted(z.mengen)[0]].capitalize(), "lage": lage()}


def frage_idee():
    """Eine Frage, auf die er hier etwas wissen kann"""
    if z.mengen and (f := z.zahlfrage(z.rg.choice(["menge", "menge", "mehr", "weniger", "plus", "minus"]))):
        return schoen(f["satz"].split()) + "?"
    da = [k for k in z.ort if k in z.sorte]
    if da and z.rg.random() < .35:
        return z.rg.choice(["Wie heißt du?", f"Wo ist {nenne(z.rg.choice(da))}?", f"Geh zu {nenne(z.rg.choice(da))}"])
    art = z.rg.choice(["wo", "farbe", "gefühl", "tat", "wo", "grund"])
    f = z.denk_frage(art, "ich", None, z.wer)
    return f and not f["blick"] and schoen(f["satz"].split()) + "?"


def ideen(n=3):
    """Bitten, die hier passen, in den einfachen Formen seiner Eltern"""
    ist, z.FREIER, z.frei, z.ECHT = (z.FREIER, z.frei, z.ECHT), 0, False, 0
    aus = []
    for _ in range(20):
        t = z.ausgedacht()
        if t[1] in z.hoch or t[1] in z.klemmt or t[0] == "lege_in" and z.dinge[t[2]].name not in ("kiste", "korb", "schrank"):
            continue
        satz = z.bittsatz(t)
        if len(aus) == n - 1:                   # eine davon mit einem Ort oder Weg
            t = z.wegbitte()
            weg = z.wegsatz(t[1], t[0])
            satz = weg if z.r.random() < .5 else (z.wo_aufgabe() or (weg,))[0]
            if " ding " in satz:
                continue
        s = schoen(satz.split())
        if len(aus) == 1 and (m := z.mehrtat(None)):
            s = schoen(z.mehrsatz(m).split())
        if not aus:
            s = frage_idee() or s
        if s not in aus:
            aus.append(s)
        if len(aus) == n:
            break
    z.FREIER, z.frei, z.ECHT = ist
    return aus


def rufe(name, *a):
    """Einziger Zugang für die Seite: Name und einfache Werte hinein, JSON heraus."""
    global g, z, offen, antwort, unklar
    r = None
    if name == "start":
        unklar = None
        g, z, b, offen, n = pickle.loads(base64.b64decode(a[0])) if a[0] else (*pickle.loads(base64.b64decode(Path(__file__).with_name("kortex.b64").read_text())), None, None, None)
        bei.clear()
        bei.update(b or {})
        neues[:] = n or []
        antwort = gefragt = fragt = g.gespraech.offen = g.gespraech.mein = None
        z.MENSCH, z.TRAURIG = True, .15         # sonst regnet es im halben Zimmer
        g.gespraech.sprecher = {z.wer}
        if b is None:
            raeume()
        r = lage()
    elif name == "uebernimm":
        uebernimm(*a)
        r = lage()
    elif name == "sichern":
        return base64.b64encode(pickle.dumps((g, z, dict(bei), offen, list(neues)), protocol=4)).decode()
    elif name == "szene":
        schweige()
        g.worte.bitte = None
        z.nacht, z.wachzeit, z.ereignisse = z.nacht + 1, 0, [{"art": "geschlafen", "daten": {}}]
        z.t += 20
        z.merke("schlafe", "ich", None, "ich", True, "müde")
        raeume()
        erlebe(z.ereignisse or [{"art": "geschlafen", "daten": {}}])
        r = {"art": "szene", "lage": lage()}
    elif name == "raus":                                # hinaus in den Garten oder zurück ins Haus
        schweige()
        g.worte.bitte = None
        z.t += 20
        raeume(not z.garten)
        erlebe([])
        r = {"art": "raus", "lage": lage()}
    elif name == "woerter":
        r = len(set(g.worte.bild) | set(g.worte.tat) | set(g.worte.beitat))
    else:
        r = {"sage": sage, "urteile": urteile, "mache": mache, "helfe": helfe, "bringe": bringe, "zaehlen": zaehlen, "ideen": ideen, "traurig": traurig, "reagiere": reagiere, "werte": werte, "egal": egal}[name](*a)
    return json.dumps(r, ensure_ascii=False)
