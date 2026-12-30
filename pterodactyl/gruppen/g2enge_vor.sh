# g2enge_vor.sh: Server 2 fuer ENGE: alte Leben (besitz2-ende) zurueck, R15 wie bei gruppe3 in gruppe2, stand-enge.tar.gz auf beiden Seiten. Alte Ordner bleiben umbenannt liegen
cd /tmp/arbeit; . ./enge_lib.sh; G=0377e8ec; T=5460c53c; X=2026-12-28
liste $G / o | grep -q "^gruppe2-r11 " && { echo "schon gemacht"; exit 1; }
rm -rf gz2; mkdir gz2; cp -r g34/gruppe3 gz2/gruppe2; rm gz2/gruppe2/angehalten; sed -i -E 's/^MC_PORT=.*/MC_PORT=45322/;s/^ENGE=.*/ENGE=/' gz2/gruppe2/einstellungen.txt; diff g34/gruppe3/einstellungen.txt gz2/gruppe2/einstellungen.txt; (cd gz2; zip -qr ../g2r15.zip gruppe2)
um $G gruppe2 gruppe2-r11; schreibe g2r15.zip g2r15.zip; entpacke $G / g2r15.zip; api -d '{"root":"/","files":["g2r15.zip"]}' $P/files/delete
f=0; for x in $(cd gz2/gruppe2; find . -type f -size -3900k | sed 's#^\./##'); do curl "${A[@]}" "$P/files/contents?file=/gruppe2/$x" | cmp -s - gz2/gruppe2/$x || { echo "anders: $x"; f=1; }; done; echo "Abweichungen $f"; [ $f = 0 ] || exit 1
um $G gruppe2-daten-$X-besitz2-ende gruppe2/daten; packe $G /gruppe2 '["daten"]' gruppe2/stand-enge.tar.gz || exit 1
pw $T stop; warte $T offline || exit 1; for d in playerdata stats advancements; do um $T world/$d world/alt-$d-$X-wissen-a12; um $T world/alt-$d-$X-besitz2-ende world/$d; done
packe $T / '["world","world_nether","world_the_end"]' stand-enge.tar.gz || exit 1; liste $T /world/playerdata; liste $G /gruppe2/daten | grep db\ ; date -u +%T
