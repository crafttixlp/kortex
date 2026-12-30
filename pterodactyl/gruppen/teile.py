"""Läuft statt start.py, solange Gruppe 1 steht: packt große Tagebücher in Teile unter 3,5 MB (Ordner teile/). Liest nur, ändert keine Tagebücher. Wartet dann auf "stop"."""
import gzip, os, shutil, sqlite3, sys
H = os.path.dirname(os.path.abspath(__file__)); Z = os.path.join(H, "teile")
NR = [n for n in "@NR@".split(",") if n]
try:
    shutil.rmtree(Z, ignore_errors=True); os.makedirs(Z); liste = []
    for n in NR:
        q = os.path.join(H, "gruppe2-daten-2026-12-28-besitz2-ende", "leben.db") if n == "99" else os.path.join(os.path.dirname(H) if os.path.basename(H).startswith("gruppe") else H, "gruppe%s-daten-enge-a%s" % (n[1], n[3]), f"leben{'' if n[5] == '1' else n[5]}.db") if n[0] == "g" else os.path.join(H, "daten", f"leben{'' if n == '1' else n}.db"); k = os.path.join(Z, "k.db")
        a = sqlite3.connect(f"file:{q}?mode=ro", uri=True); b = sqlite3.connect(k); a.backup(b); b.execute("pragma journal_mode=delete"); b.close(); a.close()
        g = os.path.join(Z, "k.gz")
        with open(k, "rb") as f, gzip.open(g, "wb", 6) as o: shutil.copyfileobj(f, o, 1 << 20)
        with open(g, "rb") as f:
            i = 0
            while s := f.read(3_000_000):
                p = f"{n}.{i:02d}"; open(os.path.join(Z, p), "wb").write(s); liste.append(p); i += 1
        os.remove(k); os.remove(g)
    import socket
    with open(os.path.join(Z, "ports.txt"), "w") as f:
        for port in (32551, 45322, 25896, 25897):
            try: socket.create_connection(("167.235.33.224", port), 5).close(); f.write(f"{port} erreichbar\n")
            except OSError as e: f.write(f"{port} {e!r}\n")
    open(os.path.join(Z, "fertig.txt"), "w").write("\n".join(liste) + "\n"); print("[teile] fertig", flush=True)
except Exception as e:
    open(os.path.join(Z, "fehler.txt"), "w").write(repr(e)); print("[teile] Fehler", repr(e), flush=True)
for z in sys.stdin:
    if z.strip() == "stop": break
