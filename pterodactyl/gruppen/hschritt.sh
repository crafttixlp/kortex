# hschritt.sh <fertiger Abschnitt n> [Nummern fuer n+1] [grosse Tagebuecher z. B. 1,2]: Gruppe 1 anhalten, sichern, ablegen, HINGEHEN umstellen, starten. Ohne Nummern: HINGEHEN leer
cd /tmp/arbeit; . ./panel.sh; S=/mnt/project-files/kortex/pterodactyl/server-stand/hingehen; n=$1; w=$2
bef(){ curl "${A[@]}" "${J[@]}" -d "{\"command\":\"$1\"}" -w "$1 %{http_code}\n" $P/command; }
curl "${A[@]}" "$P/files/contents?file=/einstellungen.txt" -o e1.txt; grep -q '^HINGEHEN=' e1.txt || { echo "kein HINGEHEN"; exit 1; }; sed -E "s/^HINGEHEN=.*/HINGEHEN=$w/" e1.txt > e1n.txt
n0=$(curl "${A[@]}" "$P/files/contents?file=/daten/gruppen.log" | grep -c 'Gruppe 1 steht'); bef "stop 1"; e=$(date -u +%T)
for i in $(seq 25); do sleep 2; curl "${A[@]}" "$P/files/contents?file=/daten/gruppen.log" -o g.log; [ $(grep -c 'Gruppe 1 steht' g.log) -gt $n0 ] && break; done; [ $(grep -c 'Gruppe 1 steht' g.log) -gt $n0 ] || { echo "steht nicht"; exit 1; }
hol ka_ende.log; bash stat.sh > stat_ende.txt; sichere 2026-12-28-hingehen-h$n || exit 1
schreibe e1n.txt einstellungen.txt; curl "${A[@]}" "$P/files/contents?file=/einstellungen.txt" | cmp - e1n.txt || exit 1
[ -n "$3" ] && bash teile.sh $3 $S/h$n; [ -n "$OHNESTART" ] || bef "start 1"; t=$(date -u +%T); mkdir -p $S/h$n; cp ka_ende.log $S/h$n/konsole.log; cp stat_ende.txt $S/h$n/statistik.txt
echo "  h$n Ende $e; h$((n+1)) (HINGEHEN=$w): Start $t" >> $S/ZEITEN.md; tail -2 $S/ZEITEN.md; wc -l $S/h$n/konsole.log; grep -c raceback $S/h$n/konsole.log; grep 'Gabe von crafttixLP' $S/h$n/konsole.log | cut -c1-100
