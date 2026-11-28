# Anleitung: FPRE Tools Skills in Claude und ChatGPT

Fahrländer Partner AG, November 2026

Die Nutzung der FPRE Tools in Claude und ChatGPT besteht aus zwei Teilen:

1. **FPRE MCP-Server** `https://mcp.fpre.ch`: liefert die Bewertungs- und Lagetools. Die Verbindung braucht die von FPRE zugestellte Client ID und das Client Secret. Einrichtung in der separaten Anleitung "FPRE MCP-Server in Claude und ChatGPT einrichten".
2. **Plugin "FPRE Tools Skills"**: enthält die Skills `fpre-bewertung`, `fpre-standortanalyse` und `fpre-diskontierungssatz`, die Claude und ChatGPT durch Bewertungen, Standortanalysen und die Herleitung von Diskontierungssätzen führen. Das Plugin enthält keine Zugangsdaten. FPRE stellt es als ZIP-Datei zu (`fpre-tools-skills-<version>-claude.zip` für Claude, `fpre-tools-skills-<version>-chatgpt.zip` für ChatGPT). Organisationen können es alternativ aus dem öffentlichen GitHub-Repo `fahrlaender-partner/mcp-plugins` synchronisieren.
3. **Plugin "FPRE Tools Artefakte"**, nur Claude, optional: enthält die Skills `fpre-erstellungskostenservice`, `fpre-preisspektren` und `fpre-diskontierungsmodell-artefakt`. Sie öffnen interaktive Oberflächen als Claude-Artefakt, die ihre Werte direkt über den MCP-Server abrufen. ZIP-Datei `fpre-artefakte-skills-<version>-claude.zip`. ChatGPT kennt diesen Mechanismus nicht.

Die ersten beiden Teile sind nötig. Ohne verbundenen MCP-Server findet das Plugin keine Tools. Diese Anleitung setzt den verbundenen MCP-Server voraus.

## ChatGPT

### Schritt 1: FPRE MCP-Server als App verbinden

Gemäss Anleitung "FPRE MCP-Server in Claude und ChatGPT einrichten", Abschnitt ChatGPT. Admin-URL: `https://chatgpt.com/admin/apps?tab=drafts`.

### Schritt 2: Plugin "FPRE Tools Skills" installieren

**Variante A: Business/Enterprise, Admin lädt das ZIP für den Workspace hoch**

1. `https://chatgpt.com/admin` öffnen, Workspace wählen, "Plugins" öffnen. Die Seite hat die Form `https://admin.openai.com/workspace/<workspace-id>/plugins`.
2. "Add" und "Upload plugin" wählen, `fpre-tools-skills-<version>-chatgpt.zip` hochladen.
3. Verfügbarkeit für den Workspace setzen. Bei Enterprise lässt sich der Zugriff pro Rolle einschränken.

Bei Enterprise ist die Berechtigung "Upload plugins" standardmässig aus und muss vom Owner aktiviert werden.

Neue Versionen lädt der Admin auf der Detailseite des Plugins mit "Upload new version" hoch.

**Variante B: Business/Enterprise, Admin importiert aus GitHub**

Voraussetzung: ein GitHub-Konto des Admins. Das Repo ist öffentlich, eine Einladung von FPRE ist nicht nötig.

Ausserdem: Das GitHub-Plugin von OpenAI ist im Workspace aktiviert und für die Rolle des Admins freigegeben (Admin console > Plugins > "GitHub" > Enabled, Availability prüfen). Sonst ist "Import marketplace" ausgegraut oder die GitHub-Verbindung meldet "GitHub is disabled by your admin".

1. `https://chatgpt.com/admin` > Plugins > "Add" > "Import marketplace".
2. Repository-URL `https://github.com/fahrlaender-partner/mcp-plugins` eintragen, Pfad und Branch leer lassen, "Import marketplace".
3. Risikohinweis zu Plugins ausserhalb von OpenAI bestätigen, "Continue".
4. "Connect GitHub" > "Continue to GitHub" und mit dem bei FPRE gemeldeten GitHub-Konto autorisieren.
5. Verfügbarkeit wie in Variante A, Schritt 3.

ChatGPT synchronisiert importierte Marketplaces täglich. Sofort aktualisieren: unter "Marketplaces" den Eintrag wählen und "Sync now" ausführen.

**Variante C: Plus/Pro, Einzelnutzer**

1. `https://chatgpt.com/plugins` öffnen (Seitenleiste > Plugins), "Add" wählen und `fpre-tools-skills-<version>-chatgpt.zip` hochladen.
2. Das Plugin erscheint unter "Personal" und ist in neuen Chats aktiv.

Bei einer neuen Version das Plugin über das Drei-Punkte-Menü aktualisieren oder entfernen und das neue ZIP hochladen.

### Schritt 3: Prüfen

Beispielanfrage: "Bewerte ein Einfamilienhaus an der Bahnhofstrasse 1, 8001 Zürich. Wohnfläche 150 m², Baujahr 2010, guter Zustand, Grundstück 400 m²."

Der Skill `fpre-bewertung` sollte die Pflichtinputs erfragen und vor dem Bewertungsaufruf eine Freigabe verlangen.

## Claude

Voraussetzung: Pro, Max, Team oder Enterprise. Im Free-Plan sind Plugins nicht verfügbar.

### Schritt 0: Code-Ausführung aktivieren

Claude liest Skills über die Code-Ausführung. Ist sie aus, kennt Claude nur den Skill-Namen und arbeitet nicht nach dem FPRE-Workflow.

1. `https://claude.ai/settings/capabilities` öffnen (Einstellungen > Capabilities).
2. "Code execution and file creation" einschalten. Derselbe Schalter erscheint als Banner unter Customize > Skills ("Turn on").

Bei Team/Enterprise gibt der Owner die Funktion in den Organisationseinstellungen frei, bevor Mitglieder sie einschalten können.

### Schritt 1: FPRE MCP-Server als Connector verbinden

Gemäss Anleitung "FPRE MCP-Server in Claude und ChatGPT einrichten", Abschnitt Claude. Einzelnutzer: `https://claude.ai/settings/connectors`, Organisation: `https://claude.ai/admin-settings/connectors`.

### Schritt 2: Plugin "FPRE Tools Skills" installieren

**Variante A: Team/Enterprise, Owner lädt das ZIP für die Organisation hoch**

1. `https://claude.ai/admin-settings/skills` öffnen (Organization settings > Plugins & skills), "Add" und "Upload a plugin" wählen.
2. `fpre-tools-skills-<version>-claude.zip` hochladen.
3. Im Tab Inventory beim Plugin unter "Default access" die Freigabe setzen: "Installed by default" installiert es bei allen Mitgliedern, "Available to install" zeigt es den Mitgliedern unter Discover.

Voraussetzung: Cowork und Skills sind in den Organisationseinstellungen aktiviert.

Alternativ lädt der Owner das ZIP in seinem eigenen Konto unter Customize > Plugins hoch und gibt es dort mit "Publish to org" für die Organisation frei.

**Variante B: Team/Enterprise, Owner synchronisiert aus GitHub**

Voraussetzung: ein GitHub-Konto des Owners. Das Repo ist öffentlich, eine Einladung von FPRE ist nicht nötig.

1. `https://claude.ai/admin-settings/skills` öffnen, Tab Marketplaces, "Add plugins" und "Sync from GitHub" wählen.
2. GitHub-Konto verbinden, wenn Claude danach fragt.
3. Repository `fahrlaender-partner/mcp-plugins` eintragen.
4. "Sync automatically" eingeschaltet lassen, "Sync" wählen.
5. Freigabe wie in Variante A, Schritt 3.

Der Marketplace enthält beide Plugins, "FPRE Tools Skills" und "FPRE Tools Artefakte". Die Freigabe nach Schritt 3 von Variante A gilt je Plugin.

Neue Versionen kommen über den automatischen Sync. Manuell holt sie der Owner mit "Re-sync" auf dem Marketplace. FPRE informiert per Mail über neue Versionen.

**Variante C: Pro/Max, Einzelnutzer**

1. `https://claude.ai/settings/plugins` öffnen (Customize > Plugins) und das Plugin-ZIP `fpre-tools-skills-<version>-claude.zip` hochladen.
2. Die Skills erscheinen unter Customize > Skills und im `/`-Menü des Chats. Sie sind damit auch in Claude Desktop, Mobile, Cowork und Claude Code verfügbar.

Bei einer neuen Version das alte Plugin entfernen und das neue ZIP hochladen.

**Plugin "FPRE Tools Artefakte"**

Gleich wie "FPRE Tools Skills" installieren, in Variante A und C mit `fpre-artefakte-skills-<version>-claude.zip`. In Variante B ist es bereits im Marketplace enthalten.

### Schritt 3: Prüfen

Gleiche Beispielanfrage wie bei ChatGPT.

Artefakte: "Öffne die FPRE-Preisspektren." Claude stellt die Oberfläche als Artefakt bereit. Beim ersten Abruf von Werten fragt Claude nach der Freigabe des Connectors "FPRE Tools", diese bestätigen.

## Troubleshooting

| Symptom | Ursache und Lösung |
|---|---|
| Tools werden nicht angezeigt (ChatGPT) | Connect der App wiederholen, danach Publish. |
| "Import marketplace" ausgegraut oder "GitHub is disabled by your admin" (ChatGPT) | GitHub-Plugin im Workspace aktivieren und für die Rolle des Admins freigeben, siehe ChatGPT Variante B. |
| Import endet mit "Could not check marketplace import status", kein Marketplace angelegt (ChatGPT) | Die GitHub-Verbindung fehlt oder ist abgelaufen. Unter `https://github.com/settings/applications` prüfen, welches Konto mit ChatGPT verbunden ist, und die Verbindung neu autorisieren. Repository-URL auf Tippfehler prüfen. |
| "Failed to install plugin" beim Klick auf + bei einem importierten Plugin (ChatGPT) | Marketplace-Eintrag leer oder veraltet. Admin console > Plugins > Marketplaces > `mcp-plugins` > "Sync now". Hilft das nicht: Marketplace entfernen und erneut importieren, siehe ChatGPT Variante B. |
| 401 Unauthorized beim Tool-Aufruf | Client Secret abgelaufen oder falsch. Neues Secret bei support@fpre.ch anfordern. |
| Skill meldet, der FPRE-Server sei nicht verbunden | Schritt 1 nicht abgeschlossen, siehe Anleitung "FPRE MCP-Server in Claude und ChatGPT einrichten". |
| invalid_redirect_uri | Der Host des KI-Clients ist bei FPRE nicht freigegeben. An support@fpre.ch wenden. |
| Plugin nach Upload oder Sync bei Mitgliedern nicht sichtbar (Claude) | Default access steht auf "Not available", oder Cowork und Skills sind für die Organisation nicht aktiviert. |
| "Cannot access repository" beim Sync (Claude) | GitHub-Konto nicht verbunden oder Repository falsch geschrieben. Repository `fahrlaender-partner/mcp-plugins` prüfen, GitHub-Konto neu verbinden. Hilft das nicht: support@fpre.ch. |
| Hinweis "Executable files or settings may differ" nach dem Sync (Claude) | Informativ. Das Plugin enthält ein Script für die Spider-Grafik, Claude meldet dies bei jeder neuen Version. Keine Aktion nötig. |
| Claude (Chat) fragt nach der Nutzung, ruft andere Tools auf oder liefert keinen Spider | Code-Ausführung ist aus, siehe Claude Schritt 0. |

Support: support@fpre.ch
