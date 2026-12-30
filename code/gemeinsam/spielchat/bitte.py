"""Bitte: Was soll er laut Chat lassen oder wieder dürfen? Satzbau kommt aus sprechen/ansage.py, hier wird es eine Bitte für kortex/bitten.py.

Nur drei Dinge: jemanden angreifen, aus Kisten nehmen, und "das", was er gerade tut. Alles andere ist None, daran kann er sich noch nicht halten.
"""
import re


def _r(s):
    return re.compile(s, re.I)


# Billige Vorprüfung, damit nicht jeder Satz das Sprechen lädt
KOENNTE = _r(r"nich|nix|\bne[dt]\b|kein|niemand|h[öo]r|lass|\bweg\b|raus|stopp?|schluss|finger|hände|darfst|kannst|aufhören|verschwind|fern")
KISTE = _r(r"(?:kiste|truhe|fass|fässer|sachen|zeug|loot|vorr[aä]t|inventar|items?|kram)\w*$")
SCHLAGEN = r"(?:an(?:zu)?greifen|schlagen|hauen|töten|kämpfen|attackieren)"
DARF = _r(rf"^\W*(?:(?:ok|okay|gut|jetzt|so|also)\W+)*du (?:darfst|kannst)\b(?!.*\b(?:nicht|nix|nichts|kein\w*|nie)\b)(?!.*\?).*?(?:\b(?P<hauen>{SCHLAGEN})\b|\b(?P<kiste>\w*(?:kisten?|truhen?|sachen|zeug))\b.*)")
# Was sprechen/ansage.py noch nicht als Aufforderung erkennt. Fragt oder erzählt jemand, ist es keine Bitte.
HAU_NICHT = _r(rf"^(?!.*\b(?:ich|wir|warum|wieso|wer|wann|hast|hat|haben)\b).*(?:\b(?:nicht|nich|ned|net|niemand\w*|keinen?|aufhören|h[öo]r\w* (?:\w+ )?auf)\b.*\b{SCHLAGEN}\b|\bgreife? .*\b(?:nicht|nich|ned|net|niemand\w*|keinen?|keine \w+)\b.*\ban\b)")
HOEFLICH = _r(r"^\W*(?:kannst|könntest|würdest) du\b")
JEDEN = _r(r"\b(?:niemand\w*|keine[nr]?(?= (?:mehr )?(?:an|schlagen|hauen|angreifen|töten|spieler|menschen|kortex\w*))|alle|jemand\w*|andere\w*|spieler|leute|uns)\b")


def _wen(text, wer, online):
    """Wer verschont werden soll: ein genannter Name, alle, oder wer da bittet"""
    for n in sorted(online, key=len, reverse=True):
        stamm, nr = re.fullmatch(r"(.*?)(\d*)", n).groups()
        if re.search(rf"\b{re.sub('^[kK]', '[kc]', re.escape(stamm))}{'[ _-]?' + nr if nr else ''}\b", text, re.I):
            return n
    return "*" if JEDEN.search(text) and not re.search(r"\bmi(?:ch|r)\b", text, re.I) else wer


def _anderes(text, ansagen):
    """Geht es um ein Tier oder Ding statt um jemanden? "greif die kuh nicht an" """
    if not re.search(r"\bmi(?:ch|r)\b|\b[kc]ortex", text, re.I) and re.search(r"\b(?:ihn|ihm|ihnen|sie|denn?|dem|die|das|dieser?[nms]?) (?!spieler|leute|ander|kortex|zu\b)(?:nicht|nich|ned|\w{4,})", text, re.I) and not JEDEN.search(text):
        return True
    return not re.search(r"\bmi(?:ch|r)\b", text, re.I) and any(
        ansagen._ding(m[1]) or re.match(r"zombie|skelett|spinne|creeper|monster|mob|tier|dorfbewohner|villager", m[1], re.I)
        for m in re.finditer(r"\b(?:d(?:ie|as|en|er|em)|meine?[nrsm]?|eine?[nm]?|keine?[n]?) ([\w-]+)", text, re.I)
        if not JEDEN.search(m[1]) and not re.match(r"(?:kortex|cortex|mehr|an)\w*$", m[1], re.I))


def deute(text, wer, online, ansagen):
    """-> {"lass" oder "darf": "angreifen" | "nehmen" | "das", "wen": Name} oder None"""
    if m := DARF.search(text):
        return {"darf": "angreifen", "wen": _wen(text, wer, online)} if m["hauen"] else {"darf": "nehmen", "wen": wer}
    a = ansagen and ansagen.deute(text)
    if not ansagen or not (a and a.was == "schlagen") and HAU_NICHT.search(text) and ("?" not in text or HOEFLICH.search(text)):
        return {"lass": "angreifen", "wen": _wen(text, wer, online)} if ansagen and not _anderes(text, ansagen) else None
    if not a or a.art != "lassen":
        return None
    kiste = bool(a.ding and KISTE.search(a.ding))
    if a.was in ("schlagen", "ruhe"):
        if a.was == "schlagen" and _anderes(text, ansagen):
            return None
        return {"lass": "angreifen", "wen": _wen(text, wer, online) if a.was == "schlagen" else wer}
    if a.was in ("nehmen", "abbauen", "weg", "satz") and kiste or a.was == "nehmen" and not a.ding:
        return {"lass": "nehmen", "wen": wer}
    return {"lass": "das", "wen": wer} if a.was == "das" or a.was == "weg" and not a.ding else None


KOMM = _r(r"^\W*(?:(?:bitte|jetzt|ok|hey|he|na|so|los|und)\W+)*(?:komme?(?! (?:nicht|schon|klar|drauf|aus|an|drüber|jemand|ich|wir|er|sie)\b)(?: (?:bitte|jetzt|mal|doch|schnell|sofort|kurz|einmal|wieder))*(?: (?:her|hierher|hier her|rüber|zurück|zu mi[rc]h?|zu uns|näher))?(?: (?:zu mir|bitte|jetzt|schnell|her|zurück))*"
          r"|(?:kannst|könntest|würdest|willst|magst|kommst) du (?:(?:bitte|mal|jetzt|kurz|schnell) )*(?:(?:zu mir|zu uns|her|hierher|rüber)(?: kommen)?|herkommen|rüberkommen)(?: bitte)?|(?:come here|hierher))\W*$")


def sagt(will, ja, warum, bitte, wer):
    """Was er wirklich vorhat, nicht mehr. Die Worte sind vorgegeben, die Entscheidung nicht."""
    if will == "komm":
        return "Ich komme zu dir." if ja else {"fort": "Ich sehe dich gerade nicht. Komm du näher, dann versuche ich es.",
                                               "not": "Jetzt nicht, mir geht es gerade nicht gut."}.get(warum, "Nein, ich will gerade nicht zu dir." + (" Du hast mir wehgetan." if warum == "wer" else ""))
    if will == "lass:nehmen":
        was = "nehme nichts aus deinen Kisten"
    else:
        was = "greife " + {wer: "dich nicht", "*": "niemanden"}.get(bitte["wen"], bitte["wen"] + " nicht") + " an"
    return f"Gut, ich {was}." if ja else "Das will ich dir nicht versprechen." + (" Du hast mir wehgetan." if warum == "wer" else "")


def zusage(bitte, wer):
    if bitte["lass"] == "nehmen":
        soll = "nichts aus deinen Kisten nehmen"
    else:
        soll = {wer: "dich nicht", "*": "niemanden"}.get(bitte["wen"], bitte["wen"] + " nicht") + " angreifen"
    return f"Ich habe verstanden: Ich soll {soll}. Daran halte ich mich."
