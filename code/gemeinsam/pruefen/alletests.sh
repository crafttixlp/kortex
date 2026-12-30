# bash alletests.sh <gemeinsam-ordner>: listet nur echte Fehlschläge; Code 1, wenn etwas fehlschlägt oder nichts da ist
cd "$1" || exit 2; export PYTHONDONTWRITEBYTECODE=1; O=$(mktemp -d)
ls pruefen/test_*.py | xargs -P4 -I{} sh -c 'n=$(basename {}); timeout 500 python3 {} > '$O'/$n 2>&1; r=$?; echo "$n $r" >> '$O'/liste'
touch $O/liste; alle=$(wc -l < $O/liste); gut=$(grep -c " 0$" $O/liste)
echo "$alle Dateien, $gut bestanden"; grep -v " 0$" $O/liste | while read n r; do echo "FEHLT $n"; grep -E "^(FAIL|ERROR)|^[A-Za-z]*Error" $O/$n | cut -c1-200; done
[ "$alle" -gt 0 ] && [ "$alle" -eq "$gut" ]
