"""python auswerten_verbindungen.py <werte.jsonl>    zweite Messung: nie gehörte Verbindungen"""
import sys

import auswerten as A

t, S, sp = A.t, A.saetze, A.spanne
for wer in ("lehrer", "vorher", "muster", "zaehlen", "schueler2", "schueler3"):
    print(f"{wer:10s}", "  ".join(f"{w} {t(sp(S(wer, 3000, w)))}" for w in ("lage", "ding", "beides bekannt", "beides neu")))
h = lambda nr, gut, text: print(f"{nr}. {'gehalten' if gut else 'VERFEHLT'}: {text}")
N, B = "beides neu", "beides bekannt"
a = sp(S("lehrer", 3000, N))
h(1, a[0] >= .5, f"nie gehörte Verbindungen {t(a)}")
a = sp(S("lehrer", 3000, N), S("vorher", 3000, N))
h(2, a[1] > 0, f"neu minus vorher {t(a)}")
a = sp(S("lehrer", 3000, B), S("vorher", 3000, B))
h(3, a[0] >= -.10, f"bekannte Verbindungen, neu minus vorher {t(a)}")
a = sp(S("lehrer", 3000, N), S("muster", 3000, N))
h(4, a[0] >= -.05, f"nie gehörte Verbindungen, Lehrer minus feste Muster {t(a)}")
a, b = sp(S("lehrer", 3000, "lage")), sp(S("lehrer", 3000, "ding"))
h(5, a[0] >= .65 and b[0] >= .85, f"Lage {t(a)}, Ding {t(b)}")
a, b, c = A.spricht("schueler2", 3000, "ding"), A.spricht("schueler2", 3000, "lage"), sp(S("schueler2", 3000, "beides"))[0] / sp(S("lehrer", 3000, "beides"))[0]
h(6, min(a, b) >= .8 and c >= .7, f"zweiter Kortex: spricht Ding {a:.0%}, Lage {b:.0%}; versteht {c:.0%} von dem, was der erste versteht")
