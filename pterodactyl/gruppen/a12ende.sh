# a12ende.sh: letzten Grundwissen-Abschnitt beenden und ablegen (umbenennen, nichts loeschen)
cd /tmp/arbeit; . ./enge_lib.sh; G=0377e8ec; T=5460c53c; S=/mnt/project-files/kortex/pterodactyl/server-stand/wissen; N=2026-12-28-wissen-a12
n=$(zahl 2); bef "stop 2"; steht 2 $n || exit 1; e=$(date -u +%T); hol kc_ende.log gruppe2/daten; (cd tst; bash st.sh) > st2_ende.txt
packe $G /gruppe2 '["daten"]' sicherung-gruppe2-$N.tar.gz || exit 1; um $G gruppe2/daten gruppe2-daten-$N
mkdir -p $S/a12; cp kc_ende.log $S/a12/konsole.log; cp st2_ende.txt $S/a12/statistik.txt; echo "- a12 Ende $e; Versuch fertig" >> $S/ZEITEN.md; bash auszug2.sh $N $S/a12 | grep db; grep -c raceback $S/a12/konsole.log; cut -c1-40 st2_ende.txt
