# Login-Schutz für den Minecraft-Server (AuthMe 5.7.0)
Vom Nutzer am 27.12.2026 erlaubt: Plugin einbauen und Minecraft-Server einmal neu starten, nach dem Scheu-Versuch.
Quelle: Modrinth (authmereloaded), sha512 geprüft. 5.7.0, weil 6.x für 1.21.1 nur als Legacy-Fassung ohne Paper-Kennzeichnung da ist.
1. Kortex-Server stoppen, jar nach /plugins/, config.yml nach /plugins/AuthMe/, Minecraft-Server neu starten.
2. Protokoll prüfen: AuthMe geladen, UnrestrictedName übernommen, keine Fehler.
3. Kortexe starten: alle 10 müssen ohne Login handeln.
4. Nutzer tritt SOFORT bei und setzt sein Passwort selbst mit /register PASSWORT PASSWORT (vorher könnte es ein Fremder unter dem Namen tun). Passwort nie im Chat.
Zurück: jar löschen, neu starten.
Neue Kortexe brauchen einen Eintrag in der Whitelist und in UnrestrictedName.
