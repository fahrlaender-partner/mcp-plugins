# Anleitung: FPRE Tools in ChatGPT

Fahrländer Partner AG, Dezember 2026

Die FPRE Tools in ChatGPT bestehen aus zwei Bausteinen:

- **FPRE MCP-Server**: Die Grundlage. Er stellt die FPRE-Modelle und Daten in Ihrer KI-Anwendung bereit.
- **FPRE Skills**: Hinterlegte Arbeitsanleitungen, die Ihren KI-Assistenten durch Bewertungen und Standortanalysen führen. Sie geben den Abfragen eine klare Struktur und sichern die Qualität der Resultate.

Die FPRE Artefakte, interaktive Oberflächen für Erstellungskosten, Preisspektren und das Diskontierungsmodell, sind nur für Claude verfügbar.

Beide Bausteine sind nötig. Ohne verbundenen MCP-Server finden die Skills keine Tools. Die Skills enthalten keine Zugangsdaten.

Die Skills kommen als Plugin "FPRE Tools Skills". Mit dem empfohlenen Import aus GitHub bezieht ChatGPT es direkt von FPRE. Für den manuellen Upload stellt FPRE das Paket `FPRE-ChatGPT-<version>.zip` zu, mit dieser Anleitung und dem Plugin-ZIP. Das Paket entpacken, das Plugin-ZIP selbst aber nicht: ChatGPT erwartet es beim Hochladen als ZIP.

## Voraussetzungen

- Client ID und Client Secret, die FPRE Ihnen zugestellt hat. Die Zugangsdaten gelten für Ihre Organisation und sind vertraulich.
- Plan Plus, Pro, Business oder Enterprise.
- Für die Einrichtung für einen ganzen Workspace: Admin-Rolle.

Es findet kein Login-Dialog statt. Der FPRE MCP-Server prüft Client ID und Secret direkt und stellt die Verbindung her.

## Schritt 1: FPRE MCP-Server als App verbinden

### Variante A: Business oder Enterprise, Admin richtet die App für den Workspace ein

1. `https://chatgpt.com/admin/apps?tab=drafts` öffnen (Admin console > Apps).
2. "New App" wählen.
3. Server URL: `https://mcp.fpre.ch/`
4. Authentication: OAuth
5. Registration method: User-Defined OAuth Client (unter Advanced Settings)
6. OAuth Client ID: die von FPRE zugestellte Client ID
7. OAuth Client Secret: das von FPRE zugestellte Secret
8. Token endpoint auth method: `client_secret_post`
9. "Connect" ausführen, danach "Publish" für den Workspace.

Hinweis zu OAuth-geschützten Apps: Beim ersten Publish können die Tools noch fehlen, weil die OAuth-Verbindung erst beim ersten Connect aufgebaut wird. Erscheint "Failed to refresh app actions – Unauthorized", zuerst "Connect", dann "Publish" wiederholen.

Mitarbeitende müssen keine Zugangsdaten eingeben. Die App erscheint bei ihnen unter Apps mit der Kennzeichnung "custom".

### Variante B: Plus oder Pro, Einzelnutzer

1. In ChatGPT die Einstellungen öffnen, Bereich "Apps", dort "Developer mode" aktivieren.
2. "Create" beziehungsweise "New App" wählen und dieselben Werte wie in Variante A, Schritte 3 bis 8, eintragen.
3. "Connect" ausführen. Die Zugangsdaten gelten für das eigene Konto.

### Prüfen

1. Neuen Chat öffnen, über das Plus-Symbol die App "FPRE Tools" wählen.
2. Beispielanfrage: "Welches Makrolagerating hat 8001 Zürich für Mietwohnungen?" ChatGPT ruft das Tool `makrat` auf und zeigt die Ratings.

## Schritt 2: Skills installieren

### Empfehlung: automatische Synchronisierung über GitHub (Business oder Enterprise)

Voraussetzung: ein GitHub-Konto des Admins. Das Repo ist öffentlich, eine Einladung von FPRE ist nicht nötig.

Ausserdem: Das GitHub-Plugin von OpenAI ist im Workspace aktiviert und für die Rolle des Admins freigegeben (Admin console > Plugins > "GitHub" > Enabled, Availability prüfen). Sonst ist "Import marketplace" ausgegraut oder die GitHub-Verbindung meldet "GitHub is disabled by your admin".

1. `https://chatgpt.com/admin` > Plugins > "Add" > "Import marketplace".
2. Repository-URL `https://github.com/fahrlaender-partner/mcp-plugins` eintragen, Pfad und Branch leer lassen, "Import marketplace".
3. Risikohinweis zu Plugins ausserhalb von OpenAI bestätigen, "Continue".
4. "Connect GitHub" > "Continue to GitHub" und mit dem eigenen GitHub-Konto autorisieren.
5. Verfügbarkeit für den Workspace setzen. Bei Enterprise lässt sich der Zugriff pro Rolle einschränken.

ChatGPT synchronisiert importierte Marketplaces täglich und übernimmt neue Versionen damit automatisch. Sofort aktualisieren: unter "Marketplaces" den Eintrag wählen und "Sync now" ausführen.

### Alternative A: Business oder Enterprise, Admin lädt das ZIP für den Workspace hoch

1. `https://chatgpt.com/admin` öffnen, Workspace wählen, "Plugins" öffnen. Die Seite hat die Form `https://admin.openai.com/workspace/<workspace-id>/plugins`.
2. "Add" und "Upload plugin" wählen, `fpre-tools-skills-<version>-chatgpt.zip` hochladen.
3. Verfügbarkeit für den Workspace setzen. Bei Enterprise lässt sich der Zugriff pro Rolle einschränken.

Bei Enterprise ist die Berechtigung "Upload plugins" standardmässig aus und muss vom Owner aktiviert werden.

Neue Versionen lädt der Admin auf der Detailseite des Plugins mit "Upload new version" hoch.

### Alternative B: Plus oder Pro, Einzelnutzer

1. `https://chatgpt.com/plugins` öffnen (Seitenleiste > Plugins), "Add" wählen und `fpre-tools-skills-<version>-chatgpt.zip` hochladen.
2. Das Plugin erscheint unter "Personal" und ist in neuen Chats aktiv.

Bei einer neuen Version das Plugin über das Drei-Punkte-Menü aktualisieren oder entfernen und das neue ZIP hochladen.

### Über neue Versionen informiert werden

Für die Alternativen A und B. FPRE veröffentlicht jede neue Version unter `https://github.com/fahrlaender-partner/mcp-plugins/releases`. Benachrichtigung einrichten, ein kostenloses GitHub-Konto genügt:

1. `https://github.com/fahrlaender-partner/mcp-plugins` öffnen und mit dem eigenen GitHub-Konto anmelden.
2. Rechts neben dem Namen **mcp-plugins** auf den Pfeil bei **Watch** klicken und **Custom** wählen.
3. Im Dialog "Subscribe to events for fahrlaender-partner/mcp-plugins" **Releases** anhaken, **Apply**.
4. Für die Benachrichtigung per Mail: `https://github.com/settings/notifications` öffnen und unter **Watching** die Option **Email** einschalten.

Ohne GitHub-Konto: den Feed `https://github.com/fahrlaender-partner/mcp-plugins/releases.atom` in einem RSS-Reader abonnieren.

## Schritt 3: Prüfen

Beispielanfrage: "Bewerte ein Einfamilienhaus an der Bahnhofstrasse 1, 8001 Zürich. Wohnfläche 150 m², Baujahr 2010, guter Zustand, Grundstück 400 m²."

Der Skill `fpre-bewertung` sollte die Pflichtinputs erfragen und vor dem Bewertungsaufruf eine Freigabe verlangen.

## Änderungen am FPRE MCP-Server

ChatGPT speichert die Tools und Toolbeschreibungen des FPRE MCP-Servers und übernimmt Änderungen nicht von selbst, auch nicht in neuen Chats. Nach einer Änderung lädt der Admin die Toolliste neu:

1. `https://admin.openai.com` öffnen, Workspace wählen, links "Plugins" öffnen. Die Seite hat die Form `https://admin.openai.com/workspace/<workspace-id>/plugins`.
2. Das Plugin "FPRE Tools" öffnen.
3. Im Abschnitt "App" auf "Tools" klicken.
4. Im Dialog "Tools" auf "Refresh" klicken. Die Toolbeschreibungen zeigen danach den neuen Stand. "Save changes" ist nicht nötig, die Änderung gilt sofort für neue Anfragen.

## Hinweise

- **Authentifizierung**: Der FPRE MCP-Server verwendet OAuth 2.0 Authorization Code Flow mit PKCE. Es gibt keinen Benutzer-Login, der Server löst Client ID und Secret bei Microsoft Entra ID ein. Refresh-Tokens verwaltet ChatGPT automatisch.
- **Daten**: Adressen und Objektangaben aus dem Chat gehen an `mcp.fpre.ch`. FPRE speichert pro Aufruf Postleitzahl, Ort, Modell-Inputs und -Resultate für Kontingentabrechnung und Statistik, nicht aber Strasse und Hausnummer. Details: `https://fpre.ch/datenschutzerklaerung/`

## Troubleshooting

| Symptom | Ursache und Lösung |
|---|---|
| Tools werden nicht angezeigt | "Connect" der App wiederholen, danach "Publish". |
| "Failed to refresh app actions – Unauthorized" | OAuth-Verbindung noch nicht aufgebaut. Zuerst "Connect", dann "Publish" wiederholen. |
| 401 Unauthorized beim Tool-Aufruf | Client Secret abgelaufen oder falsch. Neues Secret bei support@fpre.ch anfordern. |
| invalid_redirect_uri | Der Host des KI-Clients ist bei FPRE nicht freigegeben. An support@fpre.ch wenden. |
| Tool-Aufruf liefert "Please provide zip code and city or coordinates" | Die Anfrage enthält keine Postleitzahl und keinen Ort. Beides angeben, für Mikrolage und Bewertungen zusätzlich Strasse und Hausnummer. |
| Skill meldet, der FPRE-Server sei nicht verbunden | Schritt 1 nicht abgeschlossen. |
| "Import marketplace" ausgegraut oder "GitHub is disabled by your admin" | GitHub-Plugin im Workspace aktivieren und für die Rolle des Admins freigeben, siehe Schritt 2, Empfehlung. |
| Import endet mit "Could not check marketplace import status", kein Marketplace angelegt | Die GitHub-Verbindung fehlt oder ist abgelaufen. Unter `https://github.com/settings/applications` prüfen, welches Konto mit ChatGPT verbunden ist, und die Verbindung neu autorisieren. Repository-URL auf Tippfehler prüfen. |
| "Failed to install plugin" beim Klick auf + bei einem importierten Plugin | Marketplace-Eintrag leer oder veraltet. Admin console > Plugins > Marketplaces > `mcp-plugins` > "Sync now". Hilft das nicht: Marketplace entfernen und erneut importieren, siehe Schritt 2, Empfehlung. |

Support: support@fpre.ch
