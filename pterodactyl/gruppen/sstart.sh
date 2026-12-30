# sstart.sh: Versuch SCHMERZ auf Server 3 und 4 einrichten und starten (Hürde: gemeinsam/HUERDEN.md). versuch.py schaltet danach selbst um.
cd /tmp/arbeit; . ./enge_lib.sh; G=0377e8ec; declare -A MC=([3]=$S3 [4]=$S4) F=([3]=ABBABAABABBABAAB [4]=BAABABBABAABABBA)
for g in 3 4; do s=${MC[$g]}
 [ "$(z $s)" = offline ] || { echo "$s laeuft"; exit 1; }
 liste $G /gruppe$g o | grep -q '^daten ' && { echo "gruppe$g/daten ist noch da"; exit 1; }
 for w in world world_nether world_the_end; do um $s $w alt-vor-schmerz-$w; done; entpacke $s / stand-enge.tar.gz; entpacke $G /gruppe$g stand-enge.tar.gz
 echo "Leben $(liste $G /gruppe$g/daten | grep -c '^leben[2-5]*\.db '), Spieler $(liste $s /world/playerdata | grep -c '\.dat ')"
 curl "${A[@]}" "$P/files/contents?file=/gruppe$g/einstellungen.txt" | sed -E 's/^(ENGE|BALLAST|HINGEHEN|GRUNDWISSEN|BEDROHUNG|REGELN|SCHMERZ)=.*/\1=/' > ee.txt
 grep -q '^SCHMERZ=' ee.txt || printf '\n# Schaden zaehlt beim Planen (Versuch), Nummern; versuch.py stellt das um\nSCHMERZ=\n' >> ee.txt
 grep -E '^(ENGE|BALLAST|SCHMERZ)=' ee.txt | tr '\n' ' '
 echo "{\"schalter\": \"SCHMERZ\", \"A\": \"1,3,5\", \"B\": \"2,4\", \"folge\": \"${F[$g]}\", \"minuten\": 60}" > vj.txt
 schreibe ee.txt gruppe$g/einstellungen.txt; schreibe vj.txt gruppe$g/versuch.json; schreibe start5.py gruppe$g/start_echt.py; schreibe versuch.py gruppe$g/start.py; schreibe koerper-neu.js gruppe$g/minecraft/src/koerper.js
 um $G gruppe$g/angehalten gruppe$g/angehalten-aus; pw $s start; done
for g in 3 4; do warte ${MC[$g]} running || exit 1; done; sleep 15
for g in 3 4; do curl "${A[@]}" "$B/${MC[$g]}/files/contents?file=/logs/latest.log" | grep -E 'Done \(' | cut -c1-80; done
bef "start 3"; sleep 120; bef "start 4"; date -u +%T
