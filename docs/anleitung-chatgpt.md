# Anleitung: FPRE Tools in ChatGPT

Fahrländer Partner AG, November 2026

Die Nutzung der FPRE Tools in ChatGPT besteht aus zwei Teilen:

1. **FPRE MCP-Server** `https://mcp.fpre.ch`: liefert die Bewertungs- und Lagetools von Fahrländer Partner (hedonische Marktwerte, DCF, Makro- und Mikrolage, Landwerte, Baukosten, Preisspektren). Die Verbindung braucht die von FPRE zugestellte Client ID und das Client Secret.
2. **Plugin "FPRE Tools Skills"**: enthält die Skills `fpre-bewertung`, `fpre-standortanalyse` und `fpre-diskontierungssatz`, die ChatGPT durch Bewertungen, Standortanalysen und die Herleitung von Diskontierungssätzen führen. Datei `fpre-tools-skills-<version>-chatgpt.zip`. Organisationen können es alternativ aus dem öffentlichen GitHub-Repo `fahrlaender-partner/mcp-plugins` importieren.

Beide Teile sind nötig. Ohne verbundenen MCP-Server findet das Plugin keine Tools. Das Plugin enthält keine Zugangsdaten.

FPRE stellt die Dateien als Paket `FPRE-ChatGPT-<version>.zip` zu. Es enthält diese Anleitung und das Plugin-ZIP. Das Paket entpacken, das Plugin-ZIP selbst aber nicht: ChatGPT erwartet es beim Hochladen als ZIP.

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

## Schritt 2: Plugin "FPRE Tools Skills" installieren

### Variante A: Business oder Enterprise, Admin lädt das ZIP für den Workspace hoch

1. `https://chatgpt.com/admin` öffnen, Workspace wählen, "Plugins" öffnen. Die Seite hat die Form `https://admin.openai.com/workspace/<workspace-id>/plugins`.
2. "Add" und "Upload plugin" wählen, `fpre-tools-skills-<version>-chatgpt.zip` hochladen.
3. Verfügbarkeit für den Workspace setzen. Bei Enterprise lässt sich der Zugriff pro Rolle einschränken.

Bei Enterprise ist die Berechtigung "Upload plugins" standardmässig aus und muss vom Owner aktiviert werden.

Neue Versionen lädt der Admin auf der Detailseite des Plugins mit "Upload new version" hoch.

### Variante B: Business oder Enterprise, Admin importiert aus GitHub

Voraussetzung: ein GitHub-Konto des Admins. Das Repo ist öffentlich, eine Einladung von FPRE ist nicht nötig.

Ausserdem: Das GitHub-Plugin von OpenAI ist im Workspace aktiviert und für die Rolle des Admins freigegeben (Admin console > Plugins > "GitHub" > Enabled, Availability prüfen). Sonst ist "Import marketplace" ausgegraut oder die GitHub-Verbindung meldet "GitHub is disabled by your admin".

1. `https://chatgpt.com/admin` > Plugins > "Add" > "Import marketplace".
2. Repository-URL `https://github.com/fahrlaender-partner/mcp-plugins` eintragen, Pfad und Branch leer lassen, "Import marketplace".
3. Risikohinweis zu Plugins ausserhalb von OpenAI bestätigen, "Continue".
4. "Connect GitHub" > "Continue to GitHub" und mit dem eigenen GitHub-Konto autorisieren.
5. Verfügbarkeit wie in Variante A, Schritt 3.

ChatGPT synchronisiert importierte Marketplaces täglich. Sofort aktualisieren: unter "Marketplaces" den Eintrag wählen und "Sync now" ausführen.

### Variante C: Plus oder Pro, Einzelnutzer

1. `https://chatgpt.com/plugins` öffnen (Seitenleiste > Plugins), "Add" wählen und `fpre-tools-skills-<version>-chatgpt.zip` hochladen.
2. Das Plugin erscheint unter "Personal" und ist in neuen Chats aktiv.

Bei einer neuen Version das Plugin über das Drei-Punkte-Menü aktualisieren oder entfernen und das neue ZIP hochladen.

## Schritt 3: Prüfen

Beispielanfrage: "Bewerte ein Einfamilienhaus an der Bahnhofstrasse 1, 8001 Zürich. Wohnfläche 150 m², Baujahr 2010, guter Zustand, Grundstück 400 m²."

Der Skill `fpre-bewertung` sollte die Pflichtinputs erfragen und vor dem Bewertungsaufruf eine Freigabe verlangen.

## Hinweise

- **Authentifizierung**: Der FPRE MCP-Server verwendet OAuth 2.0 Authorization Code Flow mit PKCE. Es gibt keinen Benutzer-Login, der Server löst Client ID und Secret bei Microsoft Entra ID ein. Refresh-Tokens verwaltet ChatGPT automatisch.
- **Tools werden dynamisch geladen**: Neue oder geänderte Tools des FPRE MCP-Servers erscheinen ohne Neueinrichtung. Der Admin lädt die Toolliste bei Bedarf mit "Refresh" auf der App neu.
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
| "Import marketplace" ausgegraut oder "GitHub is disabled by your admin" | GitHub-Plugin im Workspace aktivieren und für die Rolle des Admins freigeben, siehe Schritt 2, Variante B. |
| Import endet mit "Could not check marketplace import status", kein Marketplace angelegt | Die GitHub-Verbindung fehlt oder ist abgelaufen. Unter `https://github.com/settings/applications` prüfen, welches Konto mit ChatGPT verbunden ist, und die Verbindung neu autorisieren. Repository-URL auf Tippfehler prüfen. |
| "Failed to install plugin" beim Klick auf + bei einem importierten Plugin | Marketplace-Eintrag leer oder veraltet. Admin console > Plugins > Marketplaces > `mcp-plugins` > "Sync now". Hilft das nicht: Marketplace entfernen und erneut importieren, siehe Schritt 2, Variante B. |

Support: support@fpre.ch
