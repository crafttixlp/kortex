# Weltregeln an echten Minecraft-Daten: Hürden (festgelegt am 30.12.2026, vor der Messung)

Daten: zehn Kortexe auf dem Server, 30.12.2026 19:40 bis 22:45 UTC, 18.178 Handlungen, 7.274 geänderte Blöcke. Nicht im Repo.
Gelernt wird an neun Kortexen, geprüft am zehnten, von dem nichts gelernt wurde. Eingerichtet und ausprobiert an Kortex4 und Kortex10; sie werden nicht geprüft, dienen aber beim Lernen mit. Gemessen wird einmal an den acht anderen, gepaart, 95-%-Bootstrapspanne. Die acht Prüfungen teilen sich den größten Teil des Gelernten und dieselbe Welt, die Spannen sind also eher zu eng.
Verfahren unverändert aus `../fremdwelt`: `abstimmung` (Regeln), `liste` (bisheriger Regelfinder), Netz. Neu sind die Tabelle aus dem Startprompt (Handlung, Block, darunter, darüber), `tabelle_nah` (Handlung, Block, Abstand) und bei Wesen „macht weiter wie eben“.
Hauptmaß: Überraschung in Bits, kleiner ist besser. Alle Hürden mit allen Fällen.

**Vorher entfernt: ein Fehler in der Aufzeichnung.** Die Umgebung einer geänderten Zelle wurde erst nach der Änderung angesehen. Durch ein frisches Loch sieht er dahinter, hinter einem frischen Block steht „?“ (hinter Luft 78 statt 17 %, hinter Festem 17 statt 71 %). Das verriet den Ausgang, die Überraschung sank bei Kortex10 auf 0,043 statt 0,096 Bits. Nachbarn, die die Zelle verdecken könnte, zählen deshalb bei keiner Zelle.

1. Griffe: Regeln belegt besser als beide Tabellen.
2. Griffe: Regeln höchstens 0,02 Bits schlechter als das Netz.
3. Wesen: Netz belegt besser als die Tabelle und als „macht weiter“.
4. Ehrlich: Gesagte und wirkliche Sicherheit liegen höchstens 0,05 auseinander (Griffe: Regeln, Wesen: Netz).
5. Griffe: Von den angesagten Änderungen trifft, hochgerechnet auf alle sichtbaren Zellen, mindestens jede fünfte zu. Ruhige Zellen sind nur eine Stichprobe, sonst sähe er zu gut aus.

Folgen: Halten 1, 2 und 4, taugen selbst gefundene Regeln für die Folgen eigener Griffe auch in Minecraft. Hält 5 nicht, darf er damit noch nicht warnen. Hält 3, bleibt es für Wesen beim Netz, sonst reicht dort Zählen.
**Was hier nicht gemessen werden kann:** fließendes Wasser, Lava und fallender Sand. Davon steht fast nichts in den Daten.
