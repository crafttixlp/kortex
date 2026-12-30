# tholen.sh <Gruppe, muss stehen> <Zielordner>: alle fuenf Tagebuecher einer stehenden Gruppe holen; ihr start.py wird danach genau zurueckgelegt
cd /tmp/arbeit; . ./enge_lib.sh; g=$1; Z=$2; mkdir -p $Z; T=tg$g
curl "${A[@]}" "$P/files/contents?file=/gruppe$g/start.py" -o start-alt$g.py; python3 -I -c "compile(open('start-alt$g.py').read(),'x','exec')" && [ $(stat -c %s start-alt$g.py) -gt 1000 ] || exit 1
sed "s/@NR@/1,2,3,4,5/" teile.py > teile_nr.py; [ "$(liste 0377e8ec /gruppe$g o | grep -c '^teile ')" = 1 ] && um 0377e8ec gruppe$g/teile gruppe$g/teile-alt-$(date -u +%H%M)
schreibe teile_nr.py gruppe$g/start.py; n=$(zahl $g); bef "start $g"; rm -rf $T; mkdir $T
for i in $(seq 150); do sleep 4; curl "${A[@]}" "$P/files/contents?file=/gruppe$g/teile/fertig.txt" -o $T/liste; grep -qE "^5\.[0-9]+$" $T/liste && break; done
bef "stop $g"; steht $g $n; schreibe start-alt$g.py gruppe$g/start.py; curl "${A[@]}" "$P/files/contents?file=/gruppe$g/start.py" | cmp - start-alt$g.py && echo "start.py zurueck" || exit 1
for t in $(grep -E '^[1-5]\.[0-9]+$' $T/liste); do curl "${A[@]}" "$P/files/contents?file=/gruppe$g/teile/$t" -o $T/$t; done
for i in 1 2 3 4 5; do cat $T/$i.?? | gunzip > $T/x.db && cp $T/x.db $Z/Kortex$([ $i = 1 ] || echo $i).db && python3 -I -c "
import sqlite3;a=sqlite3.connect('/tmp/arbeit/$T/x.db');print('Gruppe $g Platz $i',a.execute('pragma integrity_check').fetchone()[0],a.execute('select max(nr) from erlebnis').fetchone()[0])"; done
