. ./panel.sh; B=https://panel.tobybytes.at/api/client/servers; Q=ea28575d; S3=a4182227; S4=c604966f
api(){ curl "${A[@]}" "${J[@]}" "$@"; }
z(){ curl "${A[@]}" $B/$1/resources | grep -o '"current_state":"[a-z]*"' | cut -d'"' -f4; }
pw(){ api -d "{\"signal\":\"$2\"}" -w "$1 $2 %{http_code}\n" $B/$1/power; }
warte(){ for i in $(seq 60); do sleep 2; [ "$(z $1)" = $2 ] && return 0; done; echo "$1 nicht $2"; return 1; }
um(){ api -X PUT -w "$1: $2 -> $3 %{http_code}\n" -d "{\"root\":\"/\",\"files\":[{\"from\":\"$2\",\"to\":\"$3\"}]}" $B/$1/files/rename; }
ordner(){ api -d "{\"root\":\"$2\",\"name\":\"$3\"}" $B/$1/files/create-folder; }
liste(){ curl "${A[@]}" "$B/$1/files/list?directory=$2" | python3 -I -c "
import json,sys
for f in json.load(sys.stdin).get('data',[]):
    a=f['attributes']
    if a['is_file']==(sys.argv[1]=='d'): print(a['name'],a['size'])" ${3:-d}; }
packe(){ # server ordner(root) dateienliste-json zielname
 local N; N=$(api -d "{\"root\":\"$2\",\"files\":$3}" $B/$1/files/compress | python3 -I -c "import json,sys;print(json.load(sys.stdin)['attributes']['name'])") || return 1; um $1 "${2#/}/$N" "$4"; }
entpacke(){ api -d "{\"root\":\"$2\",\"file\":\"$3\"}" -w "$1 entpackt %{http_code}\n" $B/$1/files/decompress; }
bef(){ api -d "{\"command\":\"$1\"}" -w "$1 %{http_code}\n" $P/command; }
steht(){ for i in $(seq 40); do sleep 2; [ $(curl "${A[@]}" "$P/files/contents?file=/daten/gruppen.log" | grep -c "Gruppe $1 steht") -gt $2 ] && return 0; done; echo "Gruppe $1 steht nicht"; return 1; }
zahl(){ curl "${A[@]}" "$P/files/contents?file=/daten/gruppen.log" | grep -c "Gruppe $1 steht"; }
