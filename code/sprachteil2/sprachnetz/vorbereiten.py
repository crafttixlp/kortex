"""python vorbereiten.py: roh/ -> daten/ (Wortnummern, Wortliste). Klein, ohne Satzzeichen, ein Satz je Zeile."""
import bz2, collections, glob, json, random, re, sys
import numpy as np
WORT = re.compile(r"[a-zäöüß]+")
def saetze():
    for z in bz2.open("roh/deu_sentences.tsv.bz2", "rt", encoding="utf-8"):
        t = z.rstrip("\n").split("\t")
        if len(t) == 3: yield "tatoeba", t[2]
    for f in sorted(glob.glob("roh/cv/server/data/de/*.txt")):
        for z in open(f, encoding="utf-8"): yield "cv", z
    import pyarrow.parquet as pq
    for f in sorted(glob.glob("roh/klexikon-*.parquet")):
        t = pq.read_table(f); sp = [c for c in t.column_names if c == "klexikon_sentences"][0]
        for art in t.column(sp).to_pylist():
            for s in (art if isinstance(art, list) else re.split(r"(?<=[.!?])\s+", art)): yield "klexikon", s
def chat(z):
    """CHAT-Zeile -> Satz: Korrekturen [: x] gelten, Zusätze und Geräusche fallen weg, (e)s -> es"""
    z = re.sub(r"(\S+) \[: ([^\]]+)\]", r"\2", z); z = re.sub(r"\[[^\]]*\]|<|>|\x15.*?\x15", " ", z)
    return " ".join(w.split("@")[0].replace("(", "").replace(")", "") for w in z.split() if not w.startswith(("&", "0", "+", "@")) and "@s" not in w and w not in ("xxx", "yyy", "www"))
def childes():
    for f in sorted(glob.glob("roh/childes/*/**/*.cha", recursive=True)):
        Z = open(f, encoding="utf-8", errors="replace").readlines()
        if any(z.startswith("@Languages") and z.split(":", 1)[1].strip() != "deu" for z in Z): continue      # zweisprachig: weg
        ci = any(z.startswith("@ID") and "|CHI|" in z and "|CI|" in z for z in Z)                           # Kind mit Hörimplantat: nur die Erwachsenen
        for z in Z:
            if z.startswith("*") and not (ci and z.startswith("*CHI")): yield "childes", chat(z.split(":", 1)[1])
S, n = [], collections.Counter()
import os
OUT = os.environ.get('AUS', 'daten')
for q, s in __import__('itertools').chain(saetze(), () if os.environ.get('OHNE_CHILDES') else childes()):
    w = WORT.findall(s.lower())
    if 2 <= len(w) <= 30: S.append(w); n[q] += 1
print("Sätze je Quelle", dict(n), "Wörter", sum(map(len, S)))
oft = collections.Counter(w for s in S for w in s); V = int(sys.argv[1]) if len(sys.argv) > 1 else 32000
worte = ["<s>", "<unk>"] + [w for w, _ in oft.most_common(V - 2)]; nr = {w: i for i, w in enumerate(worte)}
print("Wortliste", len(worte), "deckt", f"{sum(oft[w] for w in worte[2:]) / sum(oft.values()):.1%}")
random.Random(0).shuffle(S); k = max(2000, len(S) // 200)
for name, T in (("val", S[:k]), ("train", S[k:])):
    a = np.fromiter((nr.get(w, 1) for s in T for w in ["<s>", *s]), dtype=np.uint16); a.tofile(f"{OUT}/{name}.bin"); print(name, len(a))
json.dump(worte, open(f"{OUT}/worte.json", "w"), ensure_ascii=False)
