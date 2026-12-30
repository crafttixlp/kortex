# enge_welt.sh: Welt von Server 1 (nur lesen) auf 3 und 4 kopieren, dazu Spielerdaten von je fuenf Kortexen auf Platz 1-5. Ergebnis: /stand-enge.tar.gz auf 3 und 4. Gruppe 1 muss seit mehr als 5 min stehen. Alte leere Welt wird nur umbenannt
cd /tmp/arbeit; . ./enge_lib.sh; declare -A U; while read n u; do U[$n]=$u; done < <(python3 -I -c "
import json
for x in json.load(open('/tmp/arbeit/s34/wl.json')): print(x['name'],x['uuid'])")
hole(){ # ziel quellpfad zielordner zielname [groesse]: kleine Dateien ueber hier, grosse direkt (files/pull, dort nur wenige je Minute)
 local u c v; for v in 1 2 3 4 5 6 7 8 9; do
  if [ ${5:-0} -lt 3900000 ]; then c=$(curl "${A[@]}" -o w.bin -w '%{http_code}' "$B/$Q/files/contents?file=$2")
   [ $c = 200 ] && c=$(curl "${A[@]}" -H 'Content-Type: application/octet-stream' -o /dev/null -w '%{http_code}' --data-binary @w.bin "$B/$1/files/write?file=$3/$4")
  else u=$(curl "${A[@]}" "$B/$Q/files/download?file=$2" | python3 -I -c "import json,sys;print(json.load(sys.stdin)['attributes']['url'])")
   c=$(python3 -I -c "import json,sys;print(json.dumps(dict(url=sys.argv[1],directory=sys.argv[2],filename=sys.argv[3],foreground=True)))" "$u" "$3" "$4" | api -d @- -w '%{http_code}' -o /dev/null $B/$1/files/pull); fi
  [ "$c" = 204 ] && return 0; [ $v -gt 1 ] && echo "nochmal $2 $c"; [ "$c" = 429 ] && sleep 60 || sleep 10; done; echo "FEHLER $2 $c"; F=1; }
F=0
for s in $S3 $S4; do o=0; [ $s = $S4 ] && o=5; pw $s stop; warte $s offline || exit 1
 for w in world world_nether world_the_end; do um $s $w alt-leer-$(date -u +%H%M)-$w; done
 for d in world world_nether world_the_end; do ordner $s / $d; done; for d in region entities poi data playerdata stats advancements; do ordner $s /world $d; done
 ordner $s /world_nether DIM-1; ordner $s /world_the_end DIM1
 for d in /world /world/region /world/entities /world/poi /world/data /world_nether /world_the_end /world_nether/DIM-1/region /world_nether/DIM-1/entities /world_nether/DIM-1/poi /world_nether/DIM-1/data /world_the_end/DIM1/region /world_the_end/DIM1/entities /world_the_end/DIM1/poi /world_the_end/DIM1/data; do
  case $d in */DIM*/*) ordner $s ${d%/*} ${d##*/} >/dev/null;; esac
  liste $Q $d > l1.txt 2>/dev/null || continue
  while read n g; do [ $n = session.lock ] || hole $s $d/$n $d $n $g; done < l1.txt; liste $s $d > l2.txt; diff <(grep -v session.lock l1.txt | sort) <(sort l2.txt) > l.diff || { echo "Unterschied $s $d"; cat l.diff; }; done
 for i in 1 2 3 4 5; do a=Kortex$((i+o)); [ $a = Kortex1 ] && a=Kortex; b=Kortex$i; [ $i = 1 ] && b=Kortex
  hole $s /world/playerdata/${U[$a]}.dat /world/playerdata ${U[$b]}.dat; hole $s /world/stats/${U[$a]}.json /world/stats ${U[$b]}.json; hole $s /world/advancements/${U[$a]}.json /world/advancements ${U[$b]}.json; done
 liste $s /world/playerdata | wc -l; packe $s / '["world","world_nether","world_the_end"]' ${1:-stand-enge}.tar.gz; done; echo "Fehler $F"; date -u +%T
