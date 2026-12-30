"""Was ein Kortex von anderen hält und was er von ihnen gehört hat, nachgerechnet aus seinem Tagebuch.

Das Mögen rechnet genauso wie kortex/bekannte.py, wahl.py, bitten.py und folgen.py (Folgen.mag). Ändern die sich, hier nachziehen;
pruefen/vergleich_leute.py vergleicht beide an einem echten Tagebuch. Alles bleibt reines JSON, damit es den Neustart übersteht.
"""
import math

FRIST, SCHMERZ, LIEB = 2400, 2.0, 2.0
ZUG, VERGESSEN, ZUG_ALLE, VERGESSEN_ALLE = 4.0, 0.995, 20.0, 0.9998
ENTGEGEN, BITTE_FRIST = 0.15, 1200
LASSEN, GEBEN, ANGREIFEN, VERGEBLICH = "lassen", "geben", "angreifen", "vergeblich"
ERLEBT_MAX, GEHOERT_MAX, LEUTE_MAX, WANDEL_MAX = 12, 8, 30, 8
MERKLICH = 0.03             # so viel muss sich das Mögen ändern, damit es in der Liste steht


def neu():
    # ebenen: Schlüssel -> [Summe, Gewicht]; offen: wer -> [Tat, womit, seit, Wert, wie lange da, was geschah]; leute: wer -> Erlebtes
    return {"ebenen": {}, "offen": {}, "leute": {}, "gehoert": [],
            "folgen": {}, "gebeten": {}, "schont": {}, "davor": ""}     # was er mit Bitten erlebte, offene Bitten, wen er verschont (und wer darum bat)


def _schluessel(o, lage, wer):
    return [(("|".join(k)), k[0] in ("o", "o,lage")) for k in
            (("lage", lage), ("wer", wer), ("o", o), ("o,lage", o, lage), ("o,wer", o, wer), ("o,lage,wer", o, lage, wer), ("wieder",))]


def _schaetze(ebenen, o, lage, wer):
    v = 0.0
    for k, alle in _schluessel(o, lage, wer):
        s, n = ebenen.get(k, (0.0, 0.0))
        v += s / (n + (ZUG_ALLE if alle else ZUG))
    return v


def mag(b, wer):
    """-1 bis 1: tut ihm diese Person gut?"""
    return max(-1.0, min(1.0, LIEB * _schaetze(b["ebenen"], LASSEN, "", wer)))


def _lerne(ebenen, o, lage, wer, wert, sicher=1.0):
    v = 0.0
    for k, alle in _schluessel(o, lage, wer):
        e = ebenen.setdefault(k, [0.0, 0.0])
        f = VERGESSEN_ALLE if alle else VERGESSEN
        e[0] = e[0] * f + sicher * (wert - v)
        e[1] = e[1] * f + sicher
        v += e[0] / (e[1] + (ZUG_ALLE if alle else ZUG))


def _schliesse(b, wer, zeit, spielzeit):
    """Erst zwei Minuten nach einem Erlebnis steht fest, was es wert war. Dann ändert sich, wie er die Person findet."""
    akt, womit, _, wert, da, geschah = b["offen"].pop(wer)
    if akt != VERGEBLICH:
        von = mag(b, wer)
        anteil = min(1.0, max(0.1, da / FRIST))
        _lerne(b["ebenen"], akt, womit, wer, max(-1.0, min(1.0, wert / anteil)), anteil)
        auf, p = mag(b, wer), _person(b, wer)
        if abs(auf - von) >= MERKLICH:
            p["wandel"] = [*p["wandel"], {"von": round(von, 2), "auf": round(auf, 2), "tat": akt, "geschah": geschah, "zeit": zeit, "spielzeit": spielzeit}][-WANDEL_MAX:]


def _bitten(b, e):
    """Wen er gerade verschont: Das entscheidet, wem ein Angriff galt, wenn mehrere dastehen."""
    t, davor, b["davor"] = e["nach"]["t"], b["davor"], e["handlung"]
    daten = [x["daten"] for x in e["ereignisse"] if x["art"] == "von_person"]
    for d in daten:
        bitte = d.get("bitte")
        if bitte and d.get("folgt") is not False:
            was, wen = bitte.get("lass") or bitte.get("darf"), bitte.get("wen") or d["wer"]
            if was == "das":
                was = next((x for x in map(_art, (e["handlung"], davor)) if x), None)
            if was == ANGREIFEN and bitte.get("lass"):
                b["schont"][wen] = d["wer"]
            elif was == ANGREIFEN and wen == "*":
                b["schont"].clear()
            elif was == ANGREIFEN:
                b["schont"].pop(wen, None)
    for d in daten:
        for wer in [x for x, o in b["gebeten"].items() if not 0 <= t - o[2] <= BITTE_FRIST]:
            _bitte_vorbei(b, wer)
        wert = {"schaden": -(d.get("menge") or 0.01), "gabe": 0.1}.get(d["was"], d.get("wert") or 0.0)
        if wert and d["wer"] in b["gebeten"]:
            b["gebeten"][d["wer"]][3] += math.copysign(0.5 + min(0.5, abs(wert)), wert)
        if d.get("will") and "folgt" in d:
            if d["wer"] in b["gebeten"]:
                _bitte_vorbei(b, d["wer"])
            b["gebeten"][d["wer"]] = [d["will"], "folgen" if d["folgt"] else "nein", t, 0.0]
    for wer in {d["wer"] for d in daten if d["was"] == "schaden"}:
        ja, nein = (_schaetze(b["folgen"], o, "lass:angreifen", wer) for o in ("folgen", "nein"))
        if ENTGEGEN + mag(b, wer) + ja - nein < 0:          # wer ihm wehtut, dem hält er das nicht länger
            b["schont"] = {k: v for k, v in b["schont"].items() if v != wer}


def _bitte_vorbei(b, wer):
    will, tat, _, wert = b["gebeten"].pop(wer)
    _lerne(b["folgen"], tat, will, wer, max(-1.0, min(1.0, wert)))


def _art(handlung):
    verb, _, arg = handlung.partition(":")
    return ANGREIFEN if verb == ANGREIFEN else "nehmen" if verb == "truhe_leeren" or verb == "abbauen" and arg in ("chest", "barrel", "trapped_chest") else None


def _tat(w, handlung, ok, geschont):
    verb, _, arg = handlung.partition(":")
    if verb == GEBEN:
        wer, _, womit = arg.partition("|")
        return GEBEN if ok else VERGEBLICH, wer, womit
    if verb == ANGREIFEN:
        da = [(math.dist(x["pos"], w["ich"]["pos"]), x.get("wer") or "") for x in w.get("wesen") or [] if x["art"] == arg and x.get("wer") not in geschont]
        if da and min(da)[1]:
            return ANGREIFEN, min(da)[1], ""
    return None, None, None


def _person(b, wer):
    if wer not in b["leute"] and len(b["leute"]) >= LEUTE_MAX:
        return {"zahl": {}, "erlebt": [], "wandel": []}                   # wird nicht gemerkt
    return b["leute"].setdefault(wer, {"zahl": {}, "erlebt": [], "wandel": []})


def _merke(b, wer, was, zeit, spielzeit, wert=0.0, **mehr):
    """Dasselbe gleich noch einmal wird gezählt statt neu aufgeschrieben."""
    p = _person(b, wer)
    p["zahl"][was] = p["zahl"].get(was, 0) + 1
    letztes = p["erlebt"][-1] if p["erlebt"] else None
    if letztes and letztes["was"] == was and was != "text" and letztes.get("ding") == mehr.get("ding") and spielzeit - letztes["spielzeit"] < 300:
        letztes.update(mal=letztes["mal"] + 1, zeit=zeit, spielzeit=spielzeit, wert=letztes["wert"] + wert)
        if "anzahl" in mehr:
            letztes["anzahl"] += mehr["anzahl"]
        return
    p["erlebt"] = [*p["erlebt"], {"was": was, "zeit": zeit, "spielzeit": spielzeit, "wert": wert, "mal": 1, **mehr}][-ERLEBT_MAX:]


def erlebe(b, e, zeit, spielzeit):
    w, handlung, t = e["vor"], e["handlung"], e["nach"]["t"]
    spielzeit = round(spielzeit)
    ok = bool(e["ergebnis"].get("ok")) and not any(x["art"] == "tod" for x in e["ereignisse"])
    offen, da = b["offen"], sorted({x["wer"] for x in w.get("wesen") or [] if x.get("wer")})
    geschont = set(da) if "*" in b["schont"] else set(da) & set(b["schont"])
    _bitten(b, e)
    for wer, o in list(offen.items()):
        if w["t"] - o[2] >= FRIST:
            _schliesse(b, wer, zeit, spielzeit)
    for wer in da:
        offen.setdefault(wer, [LASSEN, "", w["t"], 0.0, 0, {}])
    akt, wer, womit = _tat(w, handlung, ok, geschont)
    if akt:
        alt = offen.get(wer)
        if alt and (alt[0] != LASSEN or w["t"] - alt[2] >= FRIST / 2):
            _schliesse(b, wer, zeit, spielzeit)
        offen[wer] = [akt, womit, w["t"], 0.0, 0, {}]
        if akt != VERGEBLICH:
            _merke(b, wer, "gegeben" if akt == GEBEN else "angegriffen", zeit, spielzeit, ding=womit or None)
    for wer in da:
        offen[wer][4] += t - w["t"]
    for x in e["ereignisse"]:
        if x["art"] != "von_person":
            continue
        d = x["daten"]
        wer, was = d["wer"], d["was"]
        if was == "angenommen":
            if wer in offen and offen[wer][0] == VERGEBLICH and offen[wer][1] == d.get("name"):
                offen[wer] = [GEBEN, d.get("name"), t, 0.0, 0, {}]
                _merke(b, wer, "gegeben", zeit, spielzeit, ding=d.get("name"))
            continue
        if was == "benutzt":
            continue
        wert = -SCHMERZ * (d.get("menge") or 0) if was == "schaden" else d.get("wert") or 0.0
        o = offen.setdefault(wer, [LASSEN, "", t, 0.0, 0, {}])
        o[3] += wert
        art = was if was != "text" else "lob" if wert > 0 else "schimpfen" if wert < 0 else None
        if art:
            o[5][art] = o[5].get(art, 0) + 1
        if was == "gabe":
            _merke(b, wer, "gabe", zeit, spielzeit, wert, ding=d.get("name"), anzahl=d.get("anzahl") or 1)
        elif was == "schaden":
            _merke(b, wer, "schaden", zeit, spielzeit, wert)
        elif was == "text":
            if wert:
                _merke(b, wer, "lob" if wert > 0 else "schimpfen", zeit, spielzeit, wert, text=str(d.get("text") or "")[:200])
            if d.get("gemeint") != "andere":
                # Je Person einzeln begrenzt, sonst verdrängen die anderen Kortexe, was ein Mensch schrieb.
                alt = [g for g in b["gehoert"] if g["wer"] == wer][-GEHOERT_MAX + 1:]
                b["gehoert"] = [*(g for g in b["gehoert"] if g["wer"] != wer), *alt, {
                    "wer": wer, "text": str(d.get("text") or "")[:300], "um": d["um"] / 1000 if d.get("um") else zeit, "wert": wert,
                    "sicher": d.get("gemeint") == "ich", "dabei": handlung,
                    **{n: d[n] for n in ("bitte", "will", "tut", "folgt", "zuruf") if n in d}}][-GEHOERT_MAX * LEUTE_MAX:]


def fuer_seite(b, einer_von_uns):
    """-> (Leute, Gehörtes). Menschen stehen vorne, von den anderen Kortexen nur das Mögen."""
    leute = []
    for wer, p in b["leute"].items():
        mensch = not einer_von_uns(wer)
        leute.append({"wer": wer, "mag": round(mag(b, wer), 2), "mensch": mensch, "zahl": p["zahl"], **({"erlebt": p["erlebt"][::-1], "wandel": p["wandel"][::-1]} if mensch else {})})
    leute.sort(key=lambda p: (not p["mensch"], -p["mag"]))
    return leute, [g for g in b["gehoert"][::-1] if not einer_von_uns(g["wer"])][:8]
