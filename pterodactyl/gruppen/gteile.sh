# gteile.sh <Gruppe 3|4, muss stehen> <Kennungen 1,2,.. (eigenes daten/) oder g2a1p1,..> <Zielordner, fuer gXaY je aY-serverX darin>: Tagebuecher ueber eine freie Gruppe holen, waehrend Gruppe 1 weiterlaeuft
cd /tmp/arbeit; . ./enge_lib.sh; g=$1; NR=$2; Z=$3; mkdir -p $Z; L=$(echo $NR | sed 's/.*,//')
curl "${A[@]}" "$P/files/contents?file=/gruppe$g/start.py" | cmp - start4.py || exit 1
[ "$(liste 0377e8ec /gruppe$g o | grep -c '^teile ')" = 1 ] && api -d "{\"root\":\"/gruppe$g\",\"files\":[\"teile\"]}" $P/files/delete
sed "s/@NR@/$NR/" teile.py > teile_nr.py; schreibe teile_nr.py gruppe$g/start.py; n=$(zahl $g); bef "start $g"; rm -rf tg; mkdir tg
for i in $(seq 100); do sleep 4; curl "${A[@]}" "$P/files/contents?file=/gruppe$g/teile/fertig.txt" -o tg/liste; grep -qE "^$L\.[0-9]+$" tg/liste && break; done
bef "stop $g"; steht $g $n; schreibe start4.py gruppe$g/start.py; curl "${A[@]}" "$P/files/contents?file=/gruppe$g/start.py" | cmp - start4.py && echo "start.py zurueck" || exit 1
for t in $(grep -E '^[0-9ga p]+\.[0-9]+$' tg/liste); do curl "${A[@]}" "$P/files/contents?file=/gruppe$g/teile/$t" -o tg/$t; done
for i in ${NR//,/ }; do case $i in g*) p=${i:5:1}; d=$Z/a${i:3:1}-server${i:1:1};; *) p=$i; d=$Z;; esac; mkdir -p $d; z=$d/Kortex$([ $p = 1 ] || echo $p).db; cat tg/$i.?? | gunzip > tg/x.db && cp tg/x.db $z && python3 -I -c "
import sqlite3,sys;a=sqlite3.connect('/tmp/arbeit/tg/x.db');print(sys.argv[1][-24:],a.execute('pragma integrity_check').fetchone()[0],a.execute('select max(nr) from erlebnis').fetchone()[0])" $z; done
