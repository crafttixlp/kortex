# bash alletests.sh <gemeinsam-ordner>: listet nur echte Fehlschläge
cd "$1"; export PYTHONDONTWRITEBYTECODE=1; O=$(mktemp -d)
ls pruefen/test_*.py | xargs -P4 -I{} sh -c 'n=$(basename {}); timeout 500 python3 {} > '$O'/$n 2>&1; r=$?; echo "$n $r" >> '$O'/liste'
echo "$(wc -l < $O/liste) Dateien, $(grep -c " 0$" $O/liste) bestanden"; grep -v " 0$" $O/liste | while read n r; do echo "FEHLT $n"; grep -E "^(FAIL|ERROR)|^[A-Za-z]*Error" $O/$n | cut -c1-200; done
