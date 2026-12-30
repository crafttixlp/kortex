"""Zählt aus, wie Kortex auf dem echten Server lebt und stirbt. Dieselbe Zählung gilt für die Übungswelt `serverwelt.py`.

python pruefen/server_profil.py <server-stand> <einstellen.json> <pruefen.json>
Teilt die Leben einmal zufällig (feste Saat) in eine Hälfte zum Einstellen und eine zum Prüfen. Liest nur.
Grundlage: neue Leben ohne Grundwissen und ohne Versuchsschalter aus `wissen` (R11) und `regeln` (R9), je die erste Spielstunde.
Ausgegeben werden nur Zählungen, keine Namen, kein Chat, keine Orte.
"""
import json
import random
import re
import sqlite3
import statistics as st
import sys
from collections import Counter, defaultdict
from pathlib import Path

STUNDE = 72000                                  # Ticks
SAAT = 20261230
MIT = {"wissen": {f"a{i:02d}": "135" if i in (1, 4, 5, 8, 9, 12) else "24" for i in range(1, 13)},      # diese hatten den Versuch an, zählen also nicht
       "regeln": {"a1": "135", "a2": "24", "a3": "24", "a4": "135"}}
STUFEN = "_planks$|^planks$", "^crafting_table$", "^wooden_pickaxe$", "^cobblestone$", "^stone_pickaxe$", "^furnace$", "^raw_iron$", "^iron_ingot$", "^iron_pickaxe$"
URSACHEN = (("Zombie", "zombie"), ("Drowned", "ertrunkener"), ("Skeleton", "skelett"), ("Spider", "spinne"), ("Creeper", "creeper"), ("Enderman", "enderman"),
            ("Kortex|crafttix", "spieler"), ("Witch|Pufferfish|slain|shot", "anderes_wesen"), ("lava|burn|fire|flames", "feuer"), ("drowned", "ertrinken"), ("fell|ground", "sturz"))


def ursache(meldung):
    return next((u for muster, u in URSACHEN if re.search(muster, meldung)), "sonst")


def todesmeldungen(protokoll):
    """-> {name: {nummer der Handlung: Ursache}}"""
    nr, tote = {}, defaultdict(dict)
    for z in protokoll.read_text("utf-8", errors="replace").splitlines():
        if m := re.match(r"\[(Kortex\d*)\]\s+(\d+) leben ", z):
            nr[m[1]] = int(m[2])
        elif (m := re.match(r"\[(Kortex\d*)\]\s+Todesmeldung: \S+ (.*)", z)) and m[1] in nr:
            tote[m[1]].setdefault(nr[m[1]], ursache(m[2]))
    return tote


def band(x, grenzen):
    return next((f"<{g}" for g in grenzen if x < g), f">={grenzen[-1]}")


def zaehle(erlebnisse, ursachen, dauer=STUNDE):
    """erlebnisse: Einträge wie im Tagebuch. ursachen: {nr: Ursache}.  Starb er schon vor Beginn einer Handlung, steht die Meldung bei der vorigen. -> Zählungen eines Lebens"""
    z, wege, dauern, stufen, ticks = defaultdict(Counter), defaultdict(Counter), defaultdict(list), set(), 0
    for nr, e in erlebnisse:
        t = max(0, min(2400, e["nach"]["t"] - e["vor"]["t"]))
        if ticks + t > dauer:
            break
        ticks += t
        vor, ich, er = e["vor"], e["vor"]["ich"], e["ereignisse"]
        verb, _, arg = e["handlung"].partition(":")
        tot, ok = any(x["art"] == "tod" for x in er), bool(e["ergebnis"]["ok"])
        ok = ok and not tot
        feinde = sum(bool(x.get("feind")) for x in vor.get("wesen") or ())
        leben, hunger, nacht = ich.get("leben") or 0, ich.get("hunger") or 0, (vor.get("tageszeit") or 0) >= 0.54
        m = z["summe"]
        m["handlungen"] += 1
        m["tode"] += tot
        m["gelungen"] += ok
        m["schwach"] += leben < 0.35
        m["hungrig"] += hunger < 0.35
        m["nacht"] += nacht
        m["feinde"] += feinde
        m["feind_da"] += feinde > 0
        m["feinde_mehrere"] += feinde > 1
        m["mitspieler_da"] += any(x["art"] == "player" for x in vor.get("wesen") or ())
        m["schaden_hundertstel"] += round(100 * sum((x["daten"] or {}).get("menge") or 0 for x in er if x["art"] == "schaden"))
        z["getan"][verb] += 1
        z["gelang"][verb] += ok
        z["antrieb"][e.get("bisher") or "keiner"] += 1
        dauern[verb].append(t)
        if not ok:
            wege[verb]["tod" if tot else re.split("[: ]", e["ergebnis"].get("grund") or "?")[0]] += 1
        for name, wert in (("zeit", "nacht" if nacht else "tag"), ("hoehe", band(ich["pos"][1], (0, 48, 62, 80))), ("leben", band(leben, (0.2, 0.35, 0.6, 0.95))), ("feinde", str(min(4, feinde)))):
            z["bei_" + name][wert] += 1
            z["tod_" + name][wert] += tot
        if tot:
            z["tod_ursache"][ursachen.get(nr) or ursachen.get(nr - 1, "unbekannt")] += 1
            z["tod_antrieb"][e.get("bisher") or "keiner"] += 1
            z["tod_handlung"][verb] += 1
        hatte, hat = vor.get("inventar") or {}, e["nach"].get("inventar") or {}
        neu = {arg} if ok and verb == "herstellen" else {x for x in hat if hat[x] > hatte.get(x, 0) and x in ("cobblestone", "raw_iron")} if verb in ("abbauen", "graben", "hinaus") else ()
        stufen |= {i for i, s in enumerate(STUFEN) if any(re.search(s, x) for x in neu)}
    return {"ticks": ticks, "stufen": len(stufen), **{k: dict(v) for k, v in z.items()}, "gruende": {k: dict(v) for k, v in wege.items()}, "dauern": dict(dauern)}


def zusammen(leben):
    """Viele Leben -> ein Profil"""
    s, wege, dauern = defaultdict(Counter), defaultdict(Counter), defaultdict(list)
    for x in leben:
        for k, v in x.items():
            if k == "gruende":
                for a, b in v.items():
                    wege[a].update(b)
            elif k == "dauern":
                for a, b in v.items():
                    dauern[a] += b
            elif isinstance(v, dict):
                s[k].update(v)
    m, stunden = s["summe"], sum(x["ticks"] for x in leben) / STUNDE
    n, tode = m["handlungen"], max(1, m["tode"])
    je = {k: round(1000 * v / n, 1) for k, v in s["tod_ursache"].most_common()}
    return {"leben": len(leben), "stunden": round(stunden, 1), "handlungen_je_stunde": round(n / stunden), "tode_je_1000": round(1000 * m["tode"] / n, 2), "tode_je_stunde": round(m["tode"] / stunden, 2),
            "stufen": round(st.mean(x["stufen"] for x in leben), 2), "stufen_je_leben": sorted(x["stufen"] for x in leben), "tode_je_leben": sorted(x["summe"]["tode"] for x in leben),
            "ursachen_je_1000": je,
            "anteil_prozent": {k: round(100 * m[k] / n, 1) for k in ("gelungen", "schwach", "hungrig", "nacht", "feind_da", "feinde_mehrere", "mitspieler_da")},
            "feinde_im_mittel": round(m["feinde"] / n, 2), "schaden_je_handlung": round(m["schaden_hundertstel"] / 100 / n, 3),
            "faehigkeiten": {v: {"anteil": round(100 * a / n, 1), "gelingt": round(100 * s["gelang"][v] / a, 1), "ticks": st.median(dauern[v]), "ticks_mittel": round(st.mean(dauern[v])), "tode_je_1000": round(1000 * s["tod_handlung"][v] / a, 1),
                                 "gruende": {g: round(100 * k / a, 1) for g, k in wege[v].most_common(5)}} for v, a in s["getan"].most_common()},
            "antriebe": {k: {"anteil": round(100 * a / n, 1), "tode_je_1000": round(1000 * s["tod_antrieb"][k] / a, 1)} for k, a in s["antrieb"].most_common()},
            **{"nach_" + d: {k: {"anteil": round(100 * a / n, 1), "tode_je_1000": round(1000 * s["tod_" + d][k] / a, 1), "anteil_tode": round(100 * s["tod_" + d][k] / tode, 1)} for k, a in sorted(s["bei_" + d].items())}
               for d in ("zeit", "hoehe", "leben", "feinde")}}


def tagebuch(datei, grundwissen=False):
    c = sqlite3.connect(f"file:{datei}?mode=ro&immutable=1", uri=True)
    if c.execute("select grundwissen is not null from geburt").fetchone()[0] != grundwissen:
        raise ValueError("Leben mit Grundwissen" if not grundwissen else "Leben ohne Grundwissen")
    for nr, d in c.execute("select nr, daten from erlebnis order by nr"):
        yield nr, json.loads(d)


def dateien(ordner):
    return [(p, versuch) for versuch, plan in MIT.items() for a, an in plan.items() for p in sorted(Path(ordner, versuch, a).glob("Kortex*.db")) if (p.stem[6:] or "1") not in an]


def haelften(ordner):
    alle = dateien(ordner)
    random.Random(SAAT).shuffle(alle)
    return alle[::2], alle[1::2]


def lies(paare):
    return [zaehle(tagebuch(p), todesmeldungen(p.parent / "konsole.log")[p.stem]) for p, _ in paare]


if __name__ == "__main__":
    for paare, ziel in zip(haelften(sys.argv[1]), sys.argv[2:4]):
        Path(ziel).write_text(json.dumps({"versuche": dict(Counter(v for _, v in paare)), **zusammen(lies(paare))}, indent=1, ensure_ascii=False) + "\n", "utf-8")
        print(ziel, len(paare), "Leben")
