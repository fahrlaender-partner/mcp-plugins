# Anleitung: FPRE MCP-Server in Claude und ChatGPT einrichten

Fahrländer Partner AG, November 2026

Der FPRE MCP-Server `https://mcp.fpre.ch` liefert die Bewertungs- und Lagetools von Fahrländer Partner (hedonische Marktwerte, DCF, Makro- und Mikrolage, Landwerte, Baukosten, Preisspektren) in KI-Clients. Diese Anleitung beschreibt die Verbindung in Claude und ChatGPT. Die FPRE Tools Skills, die Claude und ChatGPT durch Bewertungen und Standortanalysen führen, sind in der separaten Anleitung "Skills in Claude und ChatGPT" beschrieben.

## Voraussetzungen

- Client ID und Client Secret, die FPRE Ihnen zugestellt hat. Die Zugangsdaten gelten für Ihre Organisation und sind vertraulich.
- Claude: Plan Pro, Max, Team oder Enterprise. ChatGPT: Plan Plus, Pro, Business oder Enterprise.
- Für die Einrichtung für eine ganze Organisation: Owner-Rolle (Claude) beziehungsweise Admin-Rolle (ChatGPT).

Es findet kein Login-Dialog statt. Der FPRE MCP-Server prüft Client ID und Secret direkt und stellt die Verbindung her.

## Claude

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

## ChatGPT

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

## Hinweise

- **Authentifizierung**: Der FPRE MCP-Server verwendet OAuth 2.0 Authorization Code Flow mit PKCE. Es gibt keinen Benutzer-Login, der Server löst Client ID und Secret bei Microsoft Entra ID ein. Refresh-Tokens verwalten Claude und ChatGPT automatisch.
- **Tools werden dynamisch geladen**: Neue oder geänderte Tools des FPRE MCP-Servers erscheinen ohne Neueinrichtung. In ChatGPT lädt der Admin die Toolliste bei Bedarf mit "Refresh" auf der App neu.
- **Daten**: Adressen und Objektangaben aus dem Chat gehen an `mcp.fpre.ch`. FPRE speichert pro Aufruf Postleitzahl, Ort, Modell-Inputs und -Resultate für Kontingentabrechnung und Statistik, nicht aber Strasse und Hausnummer. Details: `https://fpre.ch/datenschutzerklaerung/`

## Troubleshooting

| Symptom | Ursache und Lösung |
|---|---|
| Tools werden nicht angezeigt (ChatGPT) | "Connect" der App wiederholen, danach "Publish". |
| "Failed to refresh app actions – Unauthorized" (ChatGPT) | OAuth-Verbindung noch nicht aufgebaut. Zuerst "Connect", dann "Publish" wiederholen. |
| Connector lässt sich nicht verbinden (Claude) | Client ID oder Secret falsch eingetragen. Unter Advanced settings prüfen, Leerzeichen am Anfang und Ende entfernen. |
| 401 Unauthorized beim Tool-Aufruf | Client Secret abgelaufen oder falsch. Neues Secret bei support@fpre.ch anfordern. |
| invalid_redirect_uri | Der Host des KI-Clients ist bei FPRE nicht freigegeben. An support@fpre.ch wenden. |
| Tool-Aufruf liefert "Please provide zip code and city or coordinates" | Die Anfrage enthält keine Postleitzahl und keinen Ort. Beides angeben, für Mikrolage und Bewertungen zusätzlich Strasse und Hausnummer. |

Support: support@fpre.ch
