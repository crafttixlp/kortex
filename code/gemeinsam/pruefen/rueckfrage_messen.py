"""Lohnen sich seine Rückfragen? python pruefen/rueckfrage_messen.py g4.jsonl antworten1.jsonl [g3.jsonl, nur zum Lernen]    Hürden: ../../wer/HUERDEN.md"""
import json
import random
import sys

import wer_messen as M
from sprechen import rueckfrage

W = M.Wer.lade(M.W)
lies = lambda p: [json.loads(z) for z in open(p, encoding="utf-8")]


def frage(s, fs):
    """-> (was er sich gleich merkt, Vermutung, was dazu stimmt)"""
    sicher = [f for f in fs if f[3] >= W.AB]
    offen = [f for f in fs if f not in sicher and f[2] not in {x[2] for x in sicher}]
    if not offen:
        return sicher, None, None
    f = max(offen, key=lambda f: f[3])
    q = [tuple(g) for g in s["fakten"] if g[2] == f[2]]
    return sicher, f, next((g for g in q if M.gleich(f, g)), q[0] if q else None)


def lerne(saetze):
    W.antworten, W.SCHUB = [], 10 ** 9
    for s in saetze:
        _, f, g = frage(s, W.fakten(s["text"], W.FRAGT))
        if f:
            W.lerne(s["text"], "", f[:3], g)
    W.uebe()


def pruefe_antworten(leser, faelle):
    arten, gemerkt = {}, 0
    for a in faelle:
        d = leser.deute(a["antwort"], tuple(a["vermutet"]), a["satz"])
        hat = tuple(a["vermutet"]) if d and d[0] == "ja" else d and d[1]
        soll = a["richtig"] and tuple(a["richtig"])
        ok = bool(hat and soll and M.gleich(hat, soll)) or not hat and not soll
        gemerkt += bool(hat) and not ok
        arten.setdefault(a["art"], []).append(ok)
    n = len(faelle)
    print("Antworten verstanden", {k: f"{sum(v)}/{len(v)}" for k, v in arten.items()}, f"alle {sum(map(sum, arten.values())) / n:.3f}, falscher Fakt gemerkt {gemerkt} ({gemerkt / n:.3f})", flush=True)


if len(sys.argv) == 3 and sys.argv[1].endswith(".npz"):           # nur Antworten: netz.npz antworten.jsonl
    pruefe_antworten(rueckfrage.Antwort.lade(W, sys.argv[1]), lies(sys.argv[2]))
    sys.exit()
saetze, r = lies(sys.argv[1]), []
for s in saetze:
    sicher, f, g = frage(s, W.fakten(s["text"], W.FRAGT))
    r.append((s, M.zaehle(s, sicher), M.zaehle(s, sicher + ([(*g, 1.0)] if g else [])), f, g))
for t in ("andere", "gemischt", "ich", "keine", "alle"):
    q = [x for x in r if t in (x[0]["teil"], "alle")]
    M.zeige(t + " ohne Rückfragen", [x[1] for x in q])
    M.zeige(t + " mit Rückfragen", [x[2] for x in q])
    n = [x for x in q if x[3]]
    print(f"{'':22s} Fragen {len(n)}/{len(q)} ({len(n) / len(q):.3f}), unnötig {sum(not x[4] for x in n)}, Vermutung stimmte {sum(bool(x[4]) and M.gleich(x[3], x[4]) for x in n)}")

pruefe_antworten(rueckfrage.Antwort.lade(W), lies(sys.argv[2]))

if len(sys.argv) > 3:
    random.Random(1).shuffle(saetze)
    h, vor, nach, n = len(saetze) // 2, [], [], []
    for uebt, prueft in ((saetze[:h], saetze[h:]), (saetze[h:], saetze[:h])):
        W = M.Wer.lade(M.W)
        vor += [M.zaehle(s, W.fakten(s["text"])) for s in prueft]
        lerne(lies(sys.argv[3]) + uebt)
        nach += [M.zaehle(s, W.fakten(s["text"])) for s in prueft]
        n.append(len(W.antworten))
    M.zeige("vor dem Lernen", vor)
    M.zeige("nach dem Lernen", nach)
    print("gelernt aus Antworten:", n)
