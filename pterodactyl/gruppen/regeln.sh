# regeln.sh <name der alten daten> <nummern> : Gruppe 2 mit neuem Leben und REGELN=<nummern> starten. K aus Umgebung. Nichts wird geloescht, nur umbenannt.
cd /tmp/arbeit; . ./panel.sh; N=$1; T=https://panel.tobybytes.at/api/client/servers/5460c53c
bef(){ curl "${A[@]}" "${J[@]}" -d "{\"command\":\"$1\"}" -w "$1 %{http_code}\n" $P/command; }
mv2(){ curl "${A[@]}" "${J[@]}" -X PUT -w "umbenannt $2 -> $3 %{http_code}\n" -d "{\"root\":\"/\",\"files\":[{\"from\":\"$2\",\"to\":\"$3\"}]}" $1/files/rename; }
pw(){ curl "${A[@]}" "${J[@]}" -d "{\"signal\":\"$1\"}" -w "testserver $1 %{http_code}\n" $T/power; }
st(){ curl "${A[@]}" $T/resources | grep -o '"current_state":"[a-z]*"' | cut -d'"' -f4; }
curl "${A[@]}" "$P/files/contents?file=/gruppe2/einstellungen.txt" -o e2.txt; grep -q '^REGELN=' e2.txt || { echo "kein REGELN"; exit 1; }
sed -E "s/^REGELN=.*/REGELN=$2/;s/^(BESITZ|MITFUEHLEN|WERKZEUG|UEBERTRAGEN|SCHEU|BEDROHUNG|AUFTAUCHEN)=.*/\1=/" e2.txt > e2n.txt
n0=$(curl "${A[@]}" "$P/files/contents?file=/daten/gruppen.log" | grep -c 'Gruppe 2 steht'); bef "stop 2"
for i in $(seq 25); do sleep 2; curl "${A[@]}" "$P/files/contents?file=/daten/gruppen.log" -o g.log; [ $(grep -c 'Gruppe 2 steht' g.log) -gt $n0 ] && break; done
[ $(grep -c 'Gruppe 2 steht' g.log) -gt $n0 ] || { echo "steht nicht"; exit 1; }
hol kc_ende.log gruppe2/daten
R=$(curl "${A[@]}" "${J[@]}" -d '{"root":"/gruppe2","files":["daten"]}' $P/files/compress | python3 -c "import json,sys;print(json.load(sys.stdin)['attributes']['name'])") || exit 1
mv2 $P gruppe2/$R sicherung-gruppe2-$N.tar.gz; (cd tst; bash st.sh) > st2_ende.txt
mv2 $P gruppe2/daten gruppe2-daten-$N; schreibe e2n.txt gruppe2/einstellungen.txt; curl "${A[@]}" "${J[@]}" -d "{\"root\":\"/gruppe2\",\"name\":\"daten\"}" $P/files/create-folder; curl "${A[@]}" "$P/files/contents?file=/gruppe2/einstellungen.txt" | cmp - e2n.txt || exit 1
pw stop; for i in $(seq 40); do sleep 2; [ "$(st)" = offline ] && break; done; [ "$(st)" = offline ] || { echo "Testserver laeuft noch"; exit 1; }
for d in playerdata stats advancements; do mv2 $T world/$d world/alt-$d-$N; done
pw start; for i in $(seq 60); do sleep 3; [ "$(st)" = running ] && break; done; st; sleep 8; curl "${A[@]}" "$T/files/contents?file=/logs/latest.log" | grep -E 'Done|Whitelist' | cut -c1-90
bef "start 2"; date -u +%T
