"""Baut das Server-Paket (kortex-pterodactyl.zip) allein aus diesem Repo.

Aufruf:  python3 werkzeuge/paket.py [Ziel.zip]

Aufbau wie die bisherigen Pakete; die Commit-Nummer liegt als COMMIT.txt bei.
"""
import subprocess
import sys
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
# Ordner im Repo -> Ordner im Paket
TEILE = [(f"code/gemeinsam/{n}", f"gehirn/{n}") for n in ("kortex", "sprechen", "post", "chat", "spielchat")] + [
    ("code/uebersetzer/woerter", "gehirn/woerter"), ("code/uebersetzer/uebersetzer", "gehirn/uebersetzer"),
    ("code/minecraft/src", "minecraft/src"), ("code/panel/panel", "panel")]
EINZELN = [("code/minecraft/start.js", "minecraft/start.js"),
           ("code/minecraft/package.json", "minecraft/package.json"),
           ("code/minecraft/package-lock.json", "minecraft/package-lock.json"),
           ("pterodactyl/start.py", "start.py"), ("pterodactyl/einstellungen.txt", "einstellungen.txt")]


def git(*args):
    return subprocess.run(["git", "-C", str(REPO), *args], capture_output=True, text=True, check=True).stdout


def main():
    ziel = Path(sys.argv[1] if len(sys.argv) > 1 else "kortex-pterodactyl.zip")
    bekannt = git("ls-files").splitlines()  # nur Committetes, keine Daten
    inhalt = {nach: REPO / von for von, nach in EINZELN if von in bekannt}
    for von, nach in TEILE:
        for d in bekannt:
            if d.startswith(von + "/") and not d.endswith((".md", ".orig")):
                inhalt[nach + d[len(von):]] = REPO / d
    stand = git("rev-parse", "HEAD").strip() + (" + nicht committete Änderungen" if git("status", "--porcelain", "-uno") else "")
    with zipfile.ZipFile(ziel, "w", zipfile.ZIP_DEFLATED) as z:
        for name, quelle in sorted(inhalt.items()):
            z.write(quelle, name)
        z.writestr("COMMIT.txt", stand + "\n")
    print(f"{ziel}: {len(inhalt)} Dateien, Stand {stand}")


if __name__ == "__main__":
    main()
