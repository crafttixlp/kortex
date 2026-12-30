# eschritt.sh <fertiger Abschnitt 0..4> [Gruppen, Standard "3 4"]: beendet ihn, legt Tagebuecher/Protokolle beiseite (umbenannt, nie geloescht), setzt Leben und Welt auf den Stand vor dem Versuch und startet den naechsten. ENGE nach Tabelle in gemeinsam/HUERDEN.md
cd /tmp/arbeit; . ./enge_lib.sh; G=0377e8ec; n=$1; m=$((n+1)); L=${2:-3 4}; S=/mnt/project-files/kortex/pterodactyl/server-stand/enge; mkdir -p $S
declare -A MC=([2]=5460c53c [3]=$S3 [4]=$S4)
enge(){ case $1$2 in 21|24|32|33|41|44) echo 1,3,5;; *) echo 2,4;; esac; }
if [ $n -gt 0 ]; then for g in $L; do eval z$g=$(zahl $g); bef "stop $g"; done; e=$(date -u +%T); for g in $L; do eval k=\$z$g; steht $g $k || exit 1; echo "  Server $g Abschnitt $n Ende $e" >> $S/ZEITEN.md
  hol k_ende.log gruppe$g/daten; mkdir -p $S/a$n-server$g; cp k_ende.log $S/a$n-server$g/konsole.log; echo "Server $g: $(wc -l < k_ende.log) Zeilen, Traceback $(grep -c Traceback k_ende.log)"; done; fi
for g in $L; do s=${MC[$g]}; pw $s stop; done; for g in $L; do s=${MC[$g]}; warte $s offline || exit 1
 if [ $n -gt 0 ]; then um $G gruppe$g/daten gruppe$g-daten-enge-a$n; fi
 if [ $m -le 4 ]; then t=a$n; [ $n = 0 ] && t=vorher-$(date -u +%H%M)
  for w in world world_nether world_the_end; do um $s $w alt-enge-$t-$w; done; entpacke $s / stand-enge.tar.gz; [ $n = 0 ] && um $G gruppe$g/daten gruppe$g/daten-vorher; entpacke $G /gruppe$g stand-enge.tar.gz
  liste $G /gruppe$g/daten | grep -c '^leben[2-5]*\.db '; liste $s /world/playerdata | grep -c '\.dat '
  w=$(enge $g $m); curl "${A[@]}" "$P/files/contents?file=/gruppe$g/einstellungen.txt" | sed -E "s/^ENGE=.*/ENGE=$w/" > ee.txt; [ $(grep -c "^ENGE=$w$" ee.txt) = 1 ] || exit 1; schreibe ee.txt gruppe$g/einstellungen.txt; pw $s start; fi; done
[ $m -le 4 ] || { echo "Versuch fertig: $L"; exit 0; }
for g in $L; do warte ${MC[$g]} running || exit 1; done; sleep 12
for g in $L; do curl "${A[@]}" "$B/${MC[$g]}/files/contents?file=/logs/latest.log" | grep -E 'Done \(' | cut -c1-80; bef "start $g"; echo "- Server $g Abschnitt $m: ENGE=$(enge $g $m) Start $(date -u +%T)" >> $S/ZEITEN.md; done; tail -4 $S/ZEITEN.md
