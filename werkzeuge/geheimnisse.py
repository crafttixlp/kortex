"""Sucht in allem, was ins Repo käme, nach Zugängen. Aufruf vor jedem Commit:

    python3 werkzeuge/geheimnisse.py

Endet mit Fehler, wenn etwas gefunden wurde. Zeigt nur Ort und Art, nie den Wert.
"""
import re
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
ARTEN = {
    "Pterodactyl-Schlüssel": r"\bptl[ac]_[A-Za-z0-9]{20,}",
    "GitHub-Token": r"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{30,})",
    "API-Schlüssel": r"\b(?:sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|AIza[\w-]{35})",
    "Bearer-Token": r"[Bb]earer\s+[A-Za-z0-9._~+/-]{20,}",
    "Privater Schlüssel": r"-----BEGIN [A-Z ]*PRIVATE KEY",
    "JWT": r"\beyJ[\w-]{10,}\.eyJ[\w-]{10,}",
    "AuthMe-Hash": r"\$SHA\$[0-9a-f]+\$[0-9a-f]{20,}",
    "bcrypt/argon2-Hash": r"\$(?:2[aby]|argon2\w*)\$\S{20,}",
    "Passwort im Klartext": r"(?i)(?:passwor[dt]|storepass|keypass|kennwort|secret|api_?key)[\"']?\s*[:=]\s*[\"']?[A-Za-z0-9!#%&*_.-]{6,}",
}
VERBOTEN = re.compile(r"^(?!vorhandene-projekte/|werkzeuge/).*geheim|pruefer-ablage|EINRICHTUNGSCODE\.txt|\.panel/|\.(?:jks|keystore|db|pem)$")
# Nachgesehen und harmlos: Pfad -> Arten
GEPRUEFT = {
    "code/panel/panel/web/panel.js": {"Passwort im Klartext"},  # nur der Feldname
    "code/panel/pruefen/test_panel.py": {"Passwort im Klartext"},  # Testwert "falsch"
}


def main():
    aus = subprocess.run(["git", "ls-files", "-z", "-co", "--exclude-standard"],
                         cwd=REPO, capture_output=True, check=True).stdout
    funde = 0
    for rel in filter(None, aus.decode().split("\0")):
        datei = REPO / rel
        if not datei.is_file():
            continue
        if VERBOTEN.search(rel):
            print(f"{rel}: darf nicht ins Repo")
            funde += 1
        text = datei.read_bytes().decode("utf-8", "replace")
        for art, muster in ARTEN.items():
            if art in GEPRUEFT.get(rel, ()):
                continue
            for t in re.finditer(muster, text):
                print(f"{rel}:{text.count(chr(10), 0, t.start()) + 1}: {art}")
                funde += 1
    print(f"{funde} Funde")
    return 1 if funde else 0


if __name__ == "__main__":
    sys.exit(main())
