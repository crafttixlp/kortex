# g2ein.sh <zip> <sha12> <sicherungsname> [NAME=WERT ...]: neue Fassung nur fuer Gruppe 2
cd /tmp/arbeit; . ./panel.sh; Z=$1; [ "$(sha256sum $Z | cut -c1-12)" = $2 ] || { echo "Pruefsumme falsch"; exit 1; }
rm -rf g2 && mkdir g2 && unzip -qo $Z -d g2 && rm -rf g2/panel g2/start.py.orig; find g2 -name __pycache__ -prune -exec rm -rf {} +
for f in $(find g2 -name '*.js' -not -path '*node_modules*'); do node --check $f || exit 1; done; python3 -I -c "
import sys,pathlib
for p in pathlib.Path('g2').rglob('*.py'): compile(p.read_text(),str(p),'exec')" || exit 1
grep -q "def last_melden" g2/start.py || python3 g/last.py g2/start.py || exit 1; python3 -I -m py_compile g2/start.py || exit 1; rm -rf g2/__pycache__
N="$3"; shift 3
python3 - MC_HOST=167.235.33.224 MC_PORT=45322 EIGENER_SERVER=ja ANZAHL=5 "$@" <<'E'
import sys,re
p='g2/einstellungen.txt'; s=open(p).read()
for a in sys.argv[1:]:
    n,w=a.split('=',1); s,k=re.subn(rf'(?m)^{n}=.*$',f'{n}={w}',s); assert k==1,n
open(p,'w').write(s)
E
(rm -f g2.zip; mkdir -p gz && rm -rf gz/gruppe2 && cp -r g2 gz/gruppe2 && cd gz && zip -qr ../g2.zip gruppe2)
bef(){ curl "${A[@]}" "${J[@]}" -d "{\"command\":\"$1\"}" -w "$1 %{http_code}\n" $P/command; }
n0=$(curl "${A[@]}" "$P/files/contents?file=/daten/gruppen.log" | grep -c 'Gruppe 2 steht'); bef "stop 2"
for i in $(seq 25); do sleep 2; curl "${A[@]}" "$P/files/contents?file=/daten/gruppen.log" -o g.log; [ $(grep -c 'Gruppe 2 steht' g.log) -gt $n0 ] && break; done; tail -1 g.log
[ $(grep -c 'Gruppe 2 steht' g.log) -gt $n0 ] || exit 1
hol kc_ende.log gruppe2/daten
R=$(curl "${A[@]}" "${J[@]}" -d '{"root":"/gruppe2","files":["daten"]}' $P/files/compress | python3 -c "import json,sys;print(json.load(sys.stdin)['attributes']['name'])") || exit 1
curl "${A[@]}" "${J[@]}" -X PUT -w "sicherung %{http_code}\n" -d "{\"root\":\"/\",\"files\":[{\"from\":\"gruppe2/$R\",\"to\":\"sicherung-gruppe2-$N.tar.gz\"}]}" $P/files/rename
schreibe g2.zip g2.zip; curl "${A[@]}" "$P/files/contents?file=/g2.zip" | cmp - g2.zip || exit 1
curl "${A[@]}" "${J[@]}" -d '{"root":"/","file":"g2.zip"}' -w 'entpackt %{http_code}\n' $P/files/decompress; curl "${A[@]}" "${J[@]}" -d '{"root":"/","files":["g2.zip"]}' $P/files/delete
f=0; for x in $(cd g2; find . -type f | sed 's#^\./##'); do curl "${A[@]}" "$P/files/contents?file=/gruppe2/$x" | cmp -s - g2/$x || { echo "anders: $x"; f=1; }; done; echo "Abweichungen $f"; [ $f = 0 ] || exit 1
bef "start 2"; date -u +%T
