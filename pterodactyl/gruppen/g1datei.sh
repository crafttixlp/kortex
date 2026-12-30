# g1datei.sh <ordner mit Dateien, Pfade wie im Paket> [NAME=WERT ...]: einzelne Dateien und Schalter in Gruppe 1 tauschen, nur Gruppe 1 startet neu. Alte Dateien liegen danach in g1alt/, Sicherung der Leben auf dem Server
cd /tmp/arbeit; . ./enge_lib.sh; D=$1; shift; rm -rf g1alt; mkdir g1alt; L=$(cd $D; find . -type f | sed 's#^\./##')
for x in $L; do mkdir -p g1alt/$(dirname $x); curl "${A[@]}" "$P/files/contents?file=/$x" -o g1alt/$x; case $x in *.js) cp $D/$x pruef.mjs; node --check pruef.mjs || exit 1;; *.py) python3 -I -c "compile(open('$D/$x').read(),'$x','exec')" || exit 1;; esac; done
curl "${A[@]}" "$P/files/contents?file=/einstellungen.txt" -o g1alt/einstellungen.txt; cp g1alt/einstellungen.txt e1.txt
for a in "$@"; do n=${a%%=*}; if grep -q "^$n=" e1.txt; then sed -i "s|^$n=.*|$a|" e1.txt; else printf '\n%s\n' "$a" >> e1.txt; fi; done; diff g1alt/einstellungen.txt e1.txt
k=$(zahl 1); bef "stop 1"; steht 1 $k || exit 1
packe 0377e8ec / '["daten"]' sicherung-daten-g1-$(date -u +%m%d-%H%M).tar.gz
for x in $L; do schreibe $D/$x $x; curl "${A[@]}" "$P/files/contents?file=/$x" | cmp - $D/$x || echo "ANDERS $x"; done; schreibe e1.txt einstellungen.txt; bef "start 1"; date -u +%T
