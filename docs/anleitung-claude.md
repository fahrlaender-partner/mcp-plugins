# Anleitung: FPRE Tools in Claude

Fahrländer Partner AG, Dezember 2026

Die FPRE Tools in Claude bestehen aus drei Bausteinen:

- **FPRE MCP-Server**: Die Grundlage. Er stellt die FPRE-Modelle und Daten in Ihrer KI-Anwendung bereit.
- **FPRE Skills**: Hinterlegte Arbeitsanleitungen, die Ihren KI-Assistenten durch Bewertungen und Standortanalysen führen. Sie geben den Abfragen eine klare Struktur und sichern die Qualität der Resultate.
- **FPRE Artefakte**: Optional für Claude verfügbar. Interaktive Oberflächen für Erstellungskosten, Preisspektren und das Diskontierungsmodell, die ihre Werte direkt über den MCP-Server abrufen.

MCP-Server und Skills sind nötig. Ohne verbundenen MCP-Server finden Skills und Artefakte keine Tools. Sie enthalten keine Zugangsdaten.

Skills und Artefakte kommen als Plugins "FPRE Tools Skills" und "FPRE Tools Artefakte". Mit der empfohlenen automatischen Synchronisierung bezieht Claude sie direkt von FPRE. Für den manuellen Upload stellt FPRE das Paket `FPRE-Claude-<version>.zip` zu, mit dieser Anleitung und den beiden Plugin-ZIPs. Das Paket entpacken, die Plugin-ZIPs selbst aber nicht: Claude erwartet sie beim Hochladen als ZIP.

## Voraussetzungen

- Client ID und Client Secret, die FPRE Ihnen zugestellt hat. Die Zugangsdaten gelten für Ihre Organisation und sind vertraulich.
- Plan Pro, Max, Team oder Enterprise. Im Free-Plan sind Plugins nicht verfügbar.
- Für die Einrichtung für eine ganze Organisation: Owner-Rolle.

Es findet kein Login-Dialog statt. Der FPRE MCP-Server prüft Client ID und Secret direkt und stellt die Verbindung her.

## Schritt 1: Code-Ausführung aktivieren

Claude liest Skills über die Code-Ausführung. Ist sie aus, kennt Claude nur den Skill-Namen und arbeitet nicht nach dem FPRE-Workflow.

1. `https://claude.ai/settings/capabilities` öffnen (Einstellungen > Capabilities).
2. "Code execution and file creation" einschalten. Derselbe Schalter erscheint als Banner unter Customize > Skills ("Turn on").

Bei Team/Enterprise gibt der Owner die Funktion in den Organisationseinstellungen frei, bevor Mitglieder sie einschalten können.

## Schritt 2: FPRE MCP-Server als Connector verbinden

### Variante A: Team oder Enterprise, Owner richtet den Connector für die Organisation ein

1. `https://claude.ai/admin-settings/connectors` öffnen.
2. "Add custom connector" wählen.
3. Name: `FPRE Tools`
4. Remote MCP server URL: `https://mcp.fpre.ch/`
5. "Advanced settings" aufklappen: OAuth Client ID und OAuth Client Secret von FPRE eintragen.
6. "Add" bestätigen.

Mitglieder verbinden den Connector danach mit einem Klick in ihren eigenen Einstellungen unter `https://claude.ai/settings/connectors`. Zugangsdaten müssen sie nicht eingeben.

### Variante B: Pro oder Max, Einzelnutzer

1. `https://claude.ai/settings/connectors` öffnen.
2. "Add custom connector" wählen.
3. Name `FPRE Tools`, URL `https://mcp.fpre.ch/`.
4. "Advanced settings" aufklappen: OAuth Client ID und OAuth Client Secret von FPRE eintragen.
5. "Add" bestätigen und den Connector mit "Connect" verbinden. Ein Login-Dialog erscheint nicht, die Verbindung wird direkt bestätigt.

### Prüfen

1. Neuen Chat öffnen. Unter dem Plus-Symbol im Eingabefeld muss "FPRE Tools" mit aktivierten Tools erscheinen.
2. Beispielanfrage: "Welches Makrolagerating hat 8001 Zürich für Mietwohnungen?" Claude ruft das Tool `makrat` auf und zeigt die Ratings.

## Schritt 3: Skills und Artefakte installieren

### Empfehlung: automatische Synchronisierung über GitHub (Team oder Enterprise)

Statt ZIP-Upload bezieht Claude die Plugins direkt aus dem privaten FPRE-Repository `fahrlaender-partner/mcp-plugins-claudesync` und übernimmt neue Versionen automatisch. Voraussetzung: ein GitHub-Konto und die Owner-Rolle in Claude.

1. Den GitHub-Benutzernamen an support@fpre.ch melden, mit dem Vermerk "zuhanden IT". FPRE gewährt Lesezugriff auf `fahrlaender-partner/mcp-plugins-claudesync`.
2. Die Einladung annehmen: Mail von GitHub öffnen und "Accept invitation" klicken, oder `https://github.com/fahrlaender-partner/mcp-plugins-claudesync` aufrufen, dort erscheint der Hinweis.
3. `https://claude.ai/admin-settings/skills` öffnen (Organization settings > Plugins & skills), "Add" und "Sync from GitHub" wählen. Ist noch kein GitHub-Konto verbunden, erscheint zuerst "Connect to GitHub": wählen und bei GitHub bestätigen.
4. Im Dialog "Sync from GitHub":
   - Repository im Auswahlfeld: `fahrlaender-partner/mcp-plugins-claudesync`
   - Marketplace name: vorgeschlagenen Namen übernehmen
   - "Sync automatically" eingeschaltet lassen
   - Default access: "Installed by default" installiert die Plugins bei allen Mitgliedern, "Available to install" zeigt sie unter Discover.
5. "Create" wählen. Unter dem Tab Marketplaces erscheint der Eintrag mit "Synced" und 2 items, im Tab Inventory die Plugins "FPRE Tools Skills" und "FPRE Tools Artefakte".

Voraussetzung: Cowork und Skills sind in den Organisationseinstellungen aktiviert.

### Alternative A: Team oder Enterprise, Owner lädt die ZIPs für die Organisation hoch

1. `https://claude.ai/admin-settings/skills` öffnen (Organization settings > Plugins & skills), "Add" und "Upload a plugin" wählen.
2. `fpre-tools-skills-<version>-claude.zip` hochladen.
3. Optional `fpre-artefakte-skills-<version>-claude.zip` ebenso hochladen.
4. Im Tab Inventory je Plugin unter "Default access" die Freigabe setzen: "Installed by default" installiert es bei allen Mitgliedern, "Available to install" zeigt es den Mitgliedern unter Discover.

Voraussetzung: Cowork und Skills sind in den Organisationseinstellungen aktiviert.

Alternativ lädt der Owner die ZIPs in seinem eigenen Konto unter Customize > Plugins hoch und gibt sie dort mit "Publish to org" für die Organisation frei.

### Alternative B: Pro oder Max, Einzelnutzer

1. `https://claude.ai/settings/plugins` öffnen (Customize > Plugins) und `fpre-tools-skills-<version>-claude.zip` hochladen.
2. Optional `fpre-artefakte-skills-<version>-claude.zip` ebenso hochladen.
3. Die Skills erscheinen unter Customize > Skills und im `/`-Menü des Chats. Sie sind damit auch in Claude Desktop, Mobile, Cowork und Claude Code verfügbar.

### Neue Versionen

Empfehlung: Claude übernimmt neue Versionen automatisch, meist innert Minuten nach der Freigabe durch FPRE. Bei jeder neuen Version erscheint ein informativer Hinweis, siehe Troubleshooting.

Alternativen A und B: Das alte Plugin entfernen und das neue ZIP hochladen, in Alternative A danach die Freigabe nach Punkt 4 erneut setzen. Wie Sie von neuen Versionen erfahren, steht im nächsten Abschnitt.

### Über neue Versionen informiert werden

FPRE veröffentlicht jede neue Version unter `https://github.com/fahrlaender-partner/mcp-plugins/releases`. Benachrichtigung einrichten, ein kostenloses GitHub-Konto genügt:

1. `https://github.com/fahrlaender-partner/mcp-plugins` öffnen und mit dem eigenen GitHub-Konto anmelden.
2. Rechts neben dem Namen **mcp-plugins** auf den Pfeil bei **Watch** klicken und **Custom** wählen.
3. Im Dialog "Subscribe to events for fahrlaender-partner/mcp-plugins" **Releases** anhaken, **Apply**.
4. Für die Benachrichtigung per Mail: `https://github.com/settings/notifications` öffnen und unter **Watching** die Option **Email** einschalten.

Ohne GitHub-Konto: den Feed `https://github.com/fahrlaender-partner/mcp-plugins/releases.atom` in einem RSS-Reader abonnieren.

## Schritt 4: Prüfen

1. Beispielanfrage: "Bewerte ein Einfamilienhaus an der Bahnhofstrasse 1, 8001 Zürich. Wohnfläche 150 m², Baujahr 2010, guter Zustand, Grundstück 400 m²." Der Skill `fpre-bewertung` sollte die Pflichtinputs erfragen und vor dem Bewertungsaufruf eine Freigabe verlangen.
2. Artefakte: "Öffne die FPRE-Preisspektren." Claude stellt die Oberfläche als Artefakt bereit. Beim ersten Abruf von Werten fragt Claude nach der Freigabe des Connectors "FPRE Tools", diese bestätigen.

## Änderungen am FPRE MCP-Server

Neue oder geänderte Tools und Toolbeschreibungen des FPRE MCP-Servers stehen in Claude sofort zur Verfügung, auch in bereits laufenden Chats. Es ist kein Schritt nötig.

## Hinweise

- **Authentifizierung**: Der FPRE MCP-Server verwendet OAuth 2.0 Authorization Code Flow mit PKCE. Es gibt keinen Benutzer-Login, der Server löst Client ID und Secret bei Microsoft Entra ID ein. Refresh-Tokens verwaltet Claude automatisch.
- **Daten**: Adressen und Objektangaben aus dem Chat gehen an `mcp.fpre.ch`. FPRE speichert pro Aufruf Postleitzahl, Ort, Modell-Inputs und -Resultate für Kontingentabrechnung und Statistik, nicht aber Strasse und Hausnummer. Details: `https://fpre.ch/datenschutzerklaerung/`

## Troubleshooting

| Symptom | Ursache und Lösung |
|---|---|
| Connector lässt sich nicht verbinden | Client ID oder Secret falsch eingetragen. Unter Advanced settings prüfen, Leerzeichen am Anfang und Ende entfernen. |
| 401 Unauthorized beim Tool-Aufruf | Client Secret abgelaufen oder falsch. Neues Secret bei support@fpre.ch anfordern. |
| invalid_redirect_uri | Der Host des KI-Clients ist bei FPRE nicht freigegeben. An support@fpre.ch wenden. |
| Tool-Aufruf liefert "Please provide zip code and city or coordinates" | Die Anfrage enthält keine Postleitzahl und keinen Ort. Beides angeben, für Mikrolage und Bewertungen zusätzlich Strasse und Hausnummer. |
| Skill meldet, der FPRE-Server sei nicht verbunden | Schritt 2 nicht abgeschlossen. |
| Plugin nach dem Upload bei Mitgliedern nicht sichtbar | Default access steht auf "Not available", oder Cowork und Skills sind für die Organisation nicht aktiviert. |
| Repository `mcp-plugins-claudesync` im Dialog "Sync from GitHub" nicht auffindbar | Einladung noch nicht angenommen, oder das in Claude verbundene GitHub-Konto ist nicht das bei FPRE gemeldete. Einladung unter `https://github.com/fahrlaender-partner/mcp-plugins-claudesync` annehmen, sonst support@fpre.ch, Vermerk "zuhanden IT". |
| Meldung "Your GitHub account or the Claude GitHub App can't access fahrlaender-partner/mcp-plugins-claudesync" | Einladung noch nicht angenommen, oder in Claude ist ein anderes GitHub-Konto verbunden als das bei FPRE gemeldete. Einladung annehmen, sonst support@fpre.ch, Vermerk "zuhanden IT". |
| Hinweis "Executable files or settings may differ" | Informativ. Das Plugin enthält ein Script für die Spider-Grafik, Claude meldet dies bei jeder neuen Version. Keine Aktion nötig. |
| Claude fragt nach der Nutzung, ruft andere Tools auf oder liefert keinen Spider | Code-Ausführung ist aus, siehe Schritt 1. |

Support: support@fpre.ch
