# FPRE Tools Artefakte

Interaktive Oberflächen von Fahrländer Partner AG als Claude-Artefakte. Jeder Skill liefert eine geprüfte React-Oberfläche unverändert aus, die ihre Werte direkt über den FPRE MCP-Server abruft.

## Voraussetzung

Nur Claude (claude.ai, Desktop). Die Artefakte rufen die FPRE Tools aus dem Artefakt heraus über den Claude-Connector auf. ChatGPT und Microsoft 365 Copilot kennen diesen Mechanismus nicht.

Der FPRE MCP-Server `https://mcp.fpre.ch` muss als Connector im Claude-Konto verbunden sein, mit Client ID und Client Secret, die FPRE lizenzierten Kunden zustellt. Anleitung: https://github.com/fahrlaender-partner/mcp-plugins/blob/main/docs/anleitung-mcp-claude-chatgpt.md

Ohne Connector erscheinen die Masken, der Abruf der Werte bleibt leer.

"Code execution and file creation" muss aktiviert sein (Einstellungen > Capabilities), sonst können die Skills die Artefakt-Dateien nicht bereitstellen.

## Skills

- **fpre-erstellungskostenservice**: Eingabemaske für Baukosten nach eBKP-H mit Gebäudeherleitung, Kostenkennwerten aus dem Baukostenservice und Excel-Export.
- **fpre-preisspektren**: Verteilung von Preisen und Mieten nach Ortschaft, Nutzung und Zimmerzahl als Boxplots, Vergleich bis drei Ortschaften, Export als PDF und Excel.
- **fpre-diskontierungsmodell-artefakt**: Diskontierungsmodell mit Standort, Nutzungen, Objektrating über `objrat`, Ratingmaske und Diskontierungsübersicht.

## Daten

Die Artefakte senden die erfassten Standort- und Objektangaben über den verbundenen Connector an `mcp.fpre.ch`. Gespeicherte Objekte und Versionen liegen im Artefakt-Speicher des Claude-Kontos.

FPRE speichert pro Aufruf Postleitzahl, Ort, Modell-Inputs und -Resultate für Kontingentabrechnung und Statistik. Strasse und Hausnummer werden nicht gespeichert. Details: https://fpre.ch/datenschutzerklaerung/

## Support

support@fpre.ch, https://www.fpre.ch
