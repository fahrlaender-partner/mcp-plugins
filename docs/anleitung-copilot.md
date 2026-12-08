# Anleitung: FPRE MCP-Server und FPRE Tools Skills in Microsoft 365 Copilot

Fahrländer Partner AG, Dezember 2026

Die FPRE Tools in Microsoft 365 Copilot bestehen aus zwei Bausteinen:

- **FPRE MCP-Server**: Die Grundlage. Er stellt die FPRE-Modelle und Daten in Ihrer KI-Anwendung bereit.
- **FPRE Skills**: Hinterlegte Arbeitsanleitungen, die Ihren KI-Assistenten durch Bewertungen und Standortanalysen führen. Sie geben den Abfragen eine klare Struktur und sichern die Qualität der Resultate.

Die FPRE Artefakte, interaktive Oberflächen für Erstellungskosten, Preisspektren und das Diskontierungsmodell, sind nur für Claude verfügbar.

Microsoft 365 Copilot nutzt den FPRE MCP-Server über einen Agenten, der in Copilot Studio erstellt und danach in Copilot Chat und Teams veröffentlicht wird. Es gibt zwei Arten von Agenten, die Wahl bestimmt den Funktionsumfang und die Kosten:

| | Weg A: Agent mit Skills | Weg B: Standard-Agent |
|---|---|---|
| Agent-Typ in Copilot Studio | "Agent" mit Kennzeichnung "Uses Copilot Credits" | "Agent" mit Kennzeichnung "Standard" |
| FPRE Tools (MCP) | ja | ja |
| FPRE Tools Skills (geführte Bewertung, Standortanalyse mit Spider) | ja | nein, Skills werden nicht unterstützt |
| Abrechnung | Copilot Credits, Pay-as-you-go über Azure | für Nutzer mit Microsoft 365 Copilot-Lizenz ohne Zusatzkosten |

FPRE empfiehlt Weg A. Die Skills sorgen dafür, dass der Agent Pflichtangaben erfragt, vor kontingentwirksamen Bewertungen eine Freigabe verlangt, FPRE-Texte kennzeichnet und keine Werte erfindet. Weg B liefert die Tools ohne diese Führung.

## Voraussetzungen

- Microsoft 365 Copilot-Lizenz (zum Beispiel "Microsoft 365 Business Standard with Copilot" oder das Copilot-Add-on) und Zugang zu Copilot Studio `https://copilotstudio.microsoft.com`.
- Power-Platform-Umgebung, in der Sie Agenten anlegen dürfen. Standard ist die Umgebung mit Typ "Default".
- Client ID und Client Secret, die FPRE Ihnen zugestellt hat.
- Für Weg A: Rolle Power Platform Admin oder Global Admin, um Pay-as-you-go einzurichten, und eine Azure-Subscription.
- Für Weg A: die beiden Skill-ZIPs von FPRE, `fpre-tools-skills-bewertung-<version>-copilot.zip` und `fpre-tools-skills-standortanalyse-<version>-copilot.zip`.

FPRE stellt die Dateien als Paket `FPRE-Copilot-<version>.zip` zu. Es enthält diese Anleitung, die beiden Skill-ZIPs und das Agent-Icon `fpre-agent-icon.png`. Das Paket entpacken, die Skill-ZIPs selbst aber nicht: Copilot Studio erwartet sie beim Hochladen als ZIP.

Der FPRE MCP-Server verwendet OAuth 2.0 mit Client ID und Secret. Es findet kein Benutzer-Login statt, die Verbindung wird beim Anlegen des Tools einmal hergestellt.

## Weg A: Agent mit Skills

### Schritt 1: Copilot Credits per Pay-as-you-go freischalten

Agenten dieses Typs verbrauchen Copilot Credits, auch beim Erstellen und Testen. Ohne Credits bricht der Agent mit "You need credits to continue" (Error code EnforcementUsageCredits) ab. Die Microsoft 365 Copilot-Lizenz deckt das nicht ab.

Billing-Plan anlegen:

1. `https://admin.powerplatform.microsoft.com` öffnen.
2. Links **Licensing**, dann **Billing Plans**.
3. **New billing plan** wählen.
4. Name vergeben, zum Beispiel `PayAsYouGoPlan`.
5. **Azure subscription** wählen, **Resource group** wählen oder neu anlegen.
6. **Meter**: nur **Copilot Studio** anhaken.
7. **Next**. Unter **Select environments** die **Region** wählen und die Umgebung mit Typ "Default" anhaken, **Save**.
8. Der Plan steht zuerst auf "Provisioning". Mit **Refresh list** warten, bis der Status "Active" ist, in der Regel wenige Minuten. Dann in den Plan-Details prüfen, dass unter **Target environments** die Umgebung steht. Fehlt sie: **Edit plan**, Umgebung anhaken, **Save**.

Umgebung auf den Plan verweisen:

1. Im Power Platform Admin Center **Licensing** > **Products** > **Copilot Studio**.
2. Beim Eintrag der Umgebung **Manage capacity** wählen.
3. **Allocate capacity** auf `0` setzen, sofern Ihr Tenant keine vorausbezahlten Credits hat.
4. **Capacity overages**: "Bill to my pay-as-you-go-billing plan" anhaken und den Plan wählen.
5. **Save**.

Kosten: Microsoft rechnet 0.01 USD pro Copilot Credit ab (Stand November 2026, Microsoft-Lizenzleitfaden). Eine Standortanalyse mit zwei Toolaufrufen liegt im Bereich weniger Rappen. Budget-Alarme setzen Sie in der Azure-Subscription.

### Schritt 2: Agent anlegen

1. `https://copilotstudio.microsoft.com` öffnen und oben rechts die Umgebung wählen, die Sie in Schritt 1 freigeschaltet haben.
2. Links **Agents**, dann **New agent**.
3. Im Menü den obersten Eintrag **Agent** mit Kennzeichnung "Uses Copilot Credits" wählen. Nicht "Agent (Standard)" und nicht "Customer conversation agent".
4. Name vergeben, zum Beispiel `FPRE Tools Agent`. Der Agent öffnet sich im Tab **Build**.

### Schritt 3: Instructions

Im Feld **Instructions** eintragen:

```text
Du bist der FPRE Tools Agent von Fahrländer Partner AG.

Dir stehen die FPRE Tools (MCP-Server mcp.fpre.ch) und die Skills fpre-standortanalyse und fpre-bewertung zur Verfügung.

Bei Fragen zu Lage, Standort, Makrolage oder Mikrolage den Skill fpre-standortanalyse laden, bei Bewertungsanfragen den Skill fpre-bewertung. Die Skills bestimmen Workflow, Toolaufrufe und Ausgabeformat.
```

Mehr braucht es nicht. Fachregeln, Schreibweise und Ausgabeformat stehen in den Skills.

### Schritt 4: FPRE Tools als MCP-Tool hinzufügen

1. Im Tab **Build** rechts beim Abschnitt **Tools** auf das Plus-Symbol klicken.
2. Im Dialog **Add a tool** oben rechts **Add** wählen, dann **Model Context Protocol (MCP)**.
3. Im Formular **Add MCP server** eintragen:
   - **Server name**: `FPRE Tools`
   - **Server description**: `FPRE-Daten und -Modelle - MCP Server`
   - **Server URL**: `https://mcp.fpre.ch/`
   - **Authentication**: `OAuth 2.0`
   - **Configuration type**: `Manual`
   - **Client ID**: die von FPRE zugestellte Client ID
   - **Client secret**: das von FPRE zugestellte Secret
   - **Authorization URL**: `https://mcp.fpre.ch/authorize`
   - **Token URL**: `https://mcp.fpre.ch/token`
   - **Refresh token URL**: `https://mcp.fpre.ch/token`
   - **Scopes**: leer lassen
4. **Add**. Copilot Studio stellt die Verbindung her und listet die Tools des FPRE MCP-Servers (unter anderem `efh`, `ewg`, `mwg`, `makrat`, `maktext`, `mikrat`, `miktext`).
5. Toolliste mit **Save** übernehmen. Der Chip "FPRE Tools" erscheint unter **Tools**.

Copilot Studio legt im Hintergrund einen Custom Connector in Ihrer Power-Platform-Umgebung an und zeigt im Tool unter **Redirect URL** eine Adresse der Form `https://global.consent.azure-apim.net/redirect/<connector-id>`. Dieser Host ist beim FPRE MCP-Server bereits freigegeben, es ist kein Schritt bei FPRE nötig.

Verbindung prüfen: Chip "FPRE Tools" anklicken, im Panel **Edit tool** steht unter **Connection** "FPRE Tools" mit grünem Haken. Über **Manage connections** sehen Sie die Verbindung mit Status "Connected".

Authentication umstellen: Im selben Panel **Authentication** von **End user account** auf **Agent author authentication** setzen, **Save**. Damit gilt Ihre Verbindung für alle Nutzer des Agenten. Bei "End user account" müsste jede Person eine eigene Verbindung aufbauen und dafür Leserechte auf dem Custom Connector haben. Der Flow bringt keinen persönlichen Login, die Zugangsdaten sind die Ihres Unternehmens.

Falls der Token-Tausch nach dem Authorize-Schritt fehlschlägt, an support@fpre.ch wenden. FPRE nennt Ihnen einen Wert für **Scopes**, danach das Tool erneut anlegen.

### Schritt 5: Skills hochladen

1. Im Tab **Build** rechts beim Abschnitt **Skills** auf das Plus-Symbol klicken, **Upload a skill** wählen.
2. Im Dialog **Upload a skill** die Datei `fpre-tools-skills-standortanalyse-<version>-copilot.zip` ablegen oder per Klick auswählen.
3. Vorgang mit `fpre-tools-skills-bewertung-<version>-copilot.zip` wiederholen.

Die Skills erscheinen als Chips `fpre-standortanalyse` und `fpre-bewertung`. Die ZIPs enthalten je eine `SKILL.md` mit Namen und Beschreibung im YAML-Kopf, dazu je nach Skill Referenzdateien und das Script für die Spider-Grafik der Mikrolage. Copilot Studio führt das Script selbst aus, es braucht keine Installation.

### Schritt 6: Websuche entfernen

Neue Agenten haben unter **Knowledge** den Eintrag "Search all websites". Er ist eine zweite Quelle für Lageaussagen, die die Skills ausschliessen. Beim Chip "Search all websites" auf das X klicken. Lassen Sie **Work IQ** unter Tools stehen oder entfernen Sie es, für die FPRE Tools spielt es keine Rolle.

### Schritt 7: Testen

1. Oben den Tab **Preview** wählen.
2. Eingeben: "Erstelle eine Standortanalyse für 8003 Zürich."
3. Erwartung: Die Antwort zeigt "Used tool: makrat" und "Used tool: maktext", eine Tabelle mit Makrolagerating aktuell und prospektiv, die Annahme "Nutzung als Mietwohnung", den Hinweis, dass die Makroaussagen für die Ortschaft gelten, und den Vermerk "Zusammengefasst auf Basis des FPRE-Texts".
4. Zweiter Test: "Mikrolage für Bahnhofstrasse 1, 8001 Zürich." Erwartung: Teilratings als Tabelle, Lagebeschreibung und ein Spider-Diagramm als Bild.

Beim ersten Aufruf eines FPRE-Tools kann Copilot Studio die Bestätigung der Verbindung verlangen. Nach **Allow** wird das Tool ausgeführt.

### Schritt 8: Veröffentlichen

1. Im Tab **Build** beim Abschnitt **Channels** auf das Plus-Symbol klicken und **Teams + Microsoft 365** hinzufügen.
2. Chip "Teams + Microsoft 365" anklicken. Der Dialog **Microsoft 365 and Microsoft Teams** hat links vier Seiten:
   - **Availability**: **Microsoft Copilot and Microsoft Teams** (Standard), **Microsoft Copilot only** oder **Microsoft Teams only**. Die Wahl lässt sich nach dem Publish nicht mehr ändern.
   - **About info**: **Short description** (max. 80 Zeichen), **Long description**, **Developer name**, **Website**, **Terms of use**, **Privacy statement**. Die Vorgaben von Microsoft durch die Texte aus dem Anhang ersetzen, sie erscheinen im Agent Store.
   - **Use and share** und **App manifest**: siehe Punkt 4 und 5.
3. **Save**, dann oben rechts **Publish**. Der Agent trägt danach die Kennzeichnung "Published".
4. Chip "Teams + Microsoft 365" erneut anklicken, **Use and share** wählen:
   - **View in Microsoft Copilot** öffnet den Agenten in Copilot Chat und installiert ihn für Sie. Für den eigenen Test und für einzelne Nutzer.
   - **Submit to org catalog** reicht den Agenten für den Agent Store der Organisation ein. Ohne diese Freigabe sehen andere Mitarbeitende den Agenten nicht.
5. Freigabe durch einen Microsoft 365 Admin: `https://admin.microsoft.com` > **Agents** > den eingereichten Agenten öffnen > **Publish**. Der Assistent "Publish new agent" hat vier Seiten:
   - **Select users**: Unter **Host products** stehen Copilot und Teams. **Select users or groups who can install the agent**: **All users** oder **Specific users/groups**. **Select users or groups who will have the agent pre-installed**: mit **All users** erscheint der Agent bei allen ohne Zutun unter **Agents** und im Plus-Menü unter **Chat with agents and skills**, sonst muss jede Person ihn im Agent Store hinzufügen.
   - **Security policy**, **Accept permissions**, **Review and finish**: Vorgaben bestätigen, **Publish**.
   Die Freigabe ist nach wenigen Minuten wirksam.
6. **App manifest** > **Download .zip** liefert das Teams-App-Paket. Nur nötig, wenn ein Admin den Agenten direkt im Teams Admin Center hochladen will, statt über den Org-Katalog.

Nach jeder Änderung am Agenten (Instructions, Skills, Tools) erneut **Publish** ausführen, sonst bleibt in Copilot Chat die alte Version.

### Schritt 9: In Microsoft 365 Copilot verwenden

1. `https://m365.cloud.microsoft/chat` öffnen. Empfohlener Browser: Microsoft Edge oder Google Chrome. In Firefox kann der Tracking-Schutz den Chat blockieren, siehe Troubleshooting.
2. Links **Agents**, den Agenten "FPRE Tools Agent" wählen. Ist er noch nicht installiert: **Agent Store** > Suche nach "FPRE" > **Add**.
3. Anfragen direkt im Chat des Agenten stellen, zum Beispiel "Bewerte ein Einfamilienhaus an der Bahnhofstrasse 1, 8001 Zürich. Wohnfläche 150 m², Baujahr 2010, guter Zustand, Grundstück 400 m²."

Der Agent muss immer explizit angesprochen werden. Im allgemeinen Copilot-Chat greifen die FPRE-Skills nicht von selbst, Microsoft 365 Copilot leitet Anfragen nicht automatisch an Agenten weiter. Zwei Wege:

- Den Agenten unter **Agents** öffnen und dort chatten. Für mehrere Anfragen nacheinander.
- Im allgemeinen Chat die Anfrage mit `@FPRE Tools Agent` beginnen, nach dem @ erscheint die Auswahlliste. Der Rest der Anfrage geht an den Agenten.

Der Agent funktioniert gleich in Microsoft Teams unter **Apps**.

### Updates

- **Neue Skill-Version von FPRE**: In Copilot Studio im Tab **Build** beim Skill-Chip auf "…" und **Replace**, neues ZIP hochladen, danach **Publish**. Die Versionsnummer steht im Dateinamen des ZIPs.
- **Neue oder geänderte FPRE Tools**: siehe Abschnitt "Änderungen am FPRE MCP-Server".
- **Neues Client Secret**: Tool gemäss Schritt 4 neu anlegen, das alte entfernen.

### Über neue Versionen informiert werden

Copilot bezieht Skills nur per ZIP-Upload, eine automatische Synchronisierung gibt es nicht. FPRE veröffentlicht jede neue Version unter `https://github.com/fahrlaender-partner/mcp-plugins/releases`. Benachrichtigung einrichten, ein kostenloses GitHub-Konto genügt:

1. `https://github.com/fahrlaender-partner/mcp-plugins` öffnen und mit dem eigenen GitHub-Konto anmelden.
2. Rechts neben dem Namen **mcp-plugins** auf den Pfeil bei **Watch** klicken und **Custom** wählen.
3. Im Dialog "Subscribe to events for fahrlaender-partner/mcp-plugins" **Releases** anhaken, **Apply**.
4. Für die Benachrichtigung per Mail: `https://github.com/settings/notifications` öffnen und unter **Watching** die Option **Email** einschalten.

Ohne GitHub-Konto: den Feed `https://github.com/fahrlaender-partner/mcp-plugins/releases.atom` in einem RSS-Reader abonnieren.

## Weg B: Standard-Agent nur mit FPRE Tools

Dieser Weg entspricht der FPRE-Anleitung vom Juli 2026. Die Oberfläche des Standard-Agenten weicht von Weg A ab. Skills stehen hier nicht zur Verfügung, für Nutzer mit Microsoft 365 Copilot-Lizenz fallen keine Copilot Credits an.

1. `https://copilotstudio.microsoft.com` öffnen, Umgebung wählen, **Agents** > **New agent** > **Agent** mit Kennzeichnung "Standard".
2. Im Agenten den Reiter **Tools** öffnen, **Add a tool** wählen.
3. Im Bereich **Create new** die Option **Model Context Protocol** wählen, dann **New tool**.
4. Serverdaten eintragen:
   - **Server name**: `FPRE Tools`
   - **Server description**: `FPRE-Daten und -Modelle - MCP Server`
   - **Server URL**: `https://mcp.fpre.ch/`
5. Unter **Authentication** eintragen:
   - **Authentifizierungstyp**: `OAuth 2.0`
   - **Identitätsanbieter**: `Generic OAuth 2`
   - **Client ID** und **Client secret**: von FPRE zugestellt
   - **Authorization URL**: `https://mcp.fpre.ch/authorize`
   - **Token URL**: `https://mcp.fpre.ch/token`
   - **Refresh URL**: `https://mcp.fpre.ch/token`
   - **Scope**: leer lassen
6. **Create**. Copilot Studio legt einen Custom Connector in Power Apps an und zeigt die Redirect URL `https://global.consent.azure-apim.net/redirect/<connector-id>`. Der Host ist bei FPRE freigegeben.
7. **Next**, im Dropdown **Connection** den Eintrag **Create new connection** wählen, **Create**. Ein Browserfenster durchläuft den OAuth-Flow ohne Login-Dialog. Die Verbindung zeigt "Connected".
8. **Add and configure** wählen. Die Tools des FPRE MCP-Servers erscheinen in der Toolliste des Agenten.
9. Oben rechts **Test** und eine Beispielanfrage eingeben, etwa "Welches Makrolagerating hat 8001 Zürich für Mietwohnungen?". Beim ersten Toolaufruf die Verbindung mit **Allow** bestätigen.
10. Veröffentlichen wie in Weg A, Schritt 8: Channel **Teams + Microsoft 365** hinzufügen, **Availability** und **About info** ausfüllen, **Publish**, dann **Use and share**.
11. In `https://m365.cloud.microsoft/chat` unter **Agents** den Agenten hinzufügen und beim ersten Aufruf die Verbindung bestätigen.

## Änderungen am FPRE MCP-Server

Gilt für Weg A und Weg B. Copilot Studio übernimmt neue oder geänderte Tools und Toolbeschreibungen des FPRE MCP-Servers automatisch, laut Microsoft innert etwa 12 bis 24 Stunden.

Sofort übernehmen:

1. `https://copilotstudio.microsoft.com` öffnen und den FPRE-Agenten wählen.
2. Im Tab **Build** unter **Tools** den Eintrag **FPRE Tools** bearbeiten und speichern. Copilot Studio baut die Verbindung neu auf und liest die Toolliste erneut ein.

Nicht von FPRE getestet. Quellen: `https://learn.microsoft.com/en-us/microsoft-copilot-studio/agents-experience/tools-add-mcp-server` und `https://learn.microsoft.com/en-us/microsoft-copilot-studio/mcp-troubleshooting`

## Hinweise

- **Authentifizierung**: Der FPRE MCP-Server implementiert OAuth 2.0 Authorization Code Flow mit PKCE. Der Endpunkt `/authorize` leitet ohne Benutzer-Login sofort mit einem Authorization Code zurück, beim Aufruf von `/token` löst der Server Client ID und Secret bei Microsoft Entra ID ein. Refresh-Tokens verwaltet Copilot Studio.
- **Custom Connector und DLP**: Der von Copilot Studio angelegte Connector ist unter `https://make.powerapps.com` > **Custom connectors** sichtbar und unterliegt den Data-Loss-Prevention-Richtlinien Ihrer Organisation. Blockiert eine DLP-Richtlinie Custom Connectors, schlägt die Verbindung fehl.
- **Daten**: Adressen und Objektangaben aus dem Chat gehen an `mcp.fpre.ch`. FPRE speichert pro Aufruf Postleitzahl, Ort, Modell-Inputs und -Resultate für Kontingentabrechnung und Statistik, nicht aber Strasse und Hausnummer. Details: `https://fpre.ch/datenschutzerklaerung/`

## Troubleshooting

| Symptom | Ursache und Lösung |
|---|---|
| "You need credits to continue", Error code EnforcementUsageCredits | Die Umgebung hat keine Copilot Credits. Schritt 1 von Weg A ausführen. Eine Pay-as-you-go-Policy im Microsoft 365 Admin Center reicht nicht, der Billing-Plan muss im Power Platform Admin Center der Umgebung zugeordnet sein. |
| Billing-Plan bleibt auf "Provisioning" | In der Azure-Subscription muss der Resource Provider `Microsoft.PowerPlatform` registriert sein (Azure Portal > Subscription > Resource providers). Danach einige Minuten warten. |
| Agent erscheint nicht im Agent Store von Copilot Chat | Der Agent wurde publiziert, aber nicht freigegeben. Chip "Teams + Microsoft 365" > **Use and share** > **View in Microsoft Copilot** (für sich) oder **Submit to org catalog** und Admin-Freigabe gemäss Schritt 8. |
| Nutzer sehen den Agenten, obwohl er beim Ersteller läuft, nicht | "View in Microsoft Copilot" installiert den Agenten nur für den Ersteller. Andere brauchen die Admin-Freigabe über den Org-Katalog, Schritt 8. |
| Nutzer sehen "Chat with agents and skills" nicht im Plus-Menü | Microsoft 365 Copilot-Lizenz fehlt oder ist noch nicht aktiv (bis 24 Stunden nach Zuweisung), oder der Client hat die Funktion noch nicht erhalten. Abmelden, neu anmelden, `https://m365.cloud.microsoft/chat` im Browser prüfen. |
| Karte "Connect your account, then select Continue" erscheint bei jedem Aufruf erneut, oder Dialog "Connector information unavailable" | Das Tool steht auf **End user account**, der Nutzer hat aber keinen Zugriff auf den Custom Connector. Authentication auf **Agent author authentication** umstellen, Schritt 4, dann **Publish**. Landet ein Nutzer über die Karte in Copilot Studio im Dialog "Tool bearbeiten" mit roter Verbindung: dort nichts ändern und den Dialog schliessen, die Umstellung macht der Ersteller des Agenten. Danach einen neuen Chat beginnen. |
| Fehlermeldung "Da hat etwas nicht geklappt, Clientfehler(/chat): NetworkError when attempting to fetch resource" in Copilot Chat | Firefox blockiert den Aufruf. Schild-Symbol links in der Adresszeile > Schalter **Verbesserter Schutz vor Aktivitätenverfolgung** für `m365.cloud.microsoft` ausschalten. Werbe- und Privacy-Add-ons über das Puzzle-Symbol rechts in der Adresszeile für diese Seite deaktivieren. Seite neu laden. Gegencheck in Edge oder Chrome. |
| Skills greifen im allgemeinen Copilot-Chat nicht | So vorgesehen. Den Agenten unter **Agents** öffnen oder die Anfrage mit `@FPRE Tools Agent` beginnen, Schritt 9. |
| Agent nutzt die Tools, hält sich aber nicht an die Skills | Weg B oder Skills nicht hochgeladen. Nur Agenten mit Kennzeichnung "Uses Copilot Credits" unterstützen Skills. Nach dem Upload **Publish** nicht vergessen. |
| Agent kennt die Skills, aber "Die FPRE-Funktionen sind nicht verfügbar" | MCP-Tool fehlt oder Verbindung ist rot. Chip "FPRE Tools" > **Manage connections** prüfen, bei "Not connected" die Verbindung neu aufbauen. |
| Verbindung schlägt beim ersten Aufbau fehl | Der Custom Connector ist noch nicht vollständig initialisiert. Nach 1 bis 2 Minuten erneut versuchen. |
| Tools werden nicht angezeigt | Tool bearbeiten, damit Copilot Studio die Toolliste neu liest. Falls leer: Verbindungsstatus prüfen. |
| 401 Unauthorized beim Tool-Aufruf | Client Secret abgelaufen oder falsch. Neues Secret bei support@fpre.ch anfordern, Tool neu anlegen. |
| invalid_redirect_uri | Der Redirect-Host Ihrer Power-Platform-Umgebung ist bei FPRE nicht freigegeben. Standardmässig sind `global.consent.azure-apim.net` und `europe.consent.azure-apim.net` freigegeben. Bei anderen Hosts an support@fpre.ch wenden. |
| Tool wird nicht aufgerufen | Im Agenten unter Tools prüfen, dass "FPRE Tools" aktiv ist und unter **Tool permissions** "Allow all" eingeschaltet ist. |
| Antwort auf Englisch oder mit "ß" | Skill fehlt oder wurde nicht geladen. Skills prüfen, Instructions gemäss Schritt 3 setzen. |

## Anhang: Texte für den Agent Store

Beim Einreichen in den Org-Katalog fragt Copilot Studio nach Beschreibungen und einem Icon.

Icon: Die Datei `fpre-agent-icon.png` (192×192 Pixel) liegt im Paket `FPRE-Copilot-<version>.zip`. Hochladen in Copilot Studio: Agent öffnen > **Overview** > Stift-Symbol bei den Details > **Icon** > **Upload**, danach **Publish**.

Short description (max. 80 Zeichen):

```text
FPRE Immobilienbewertung: hedonische Marktwerte, DCF und Lageratings.
```

Long description:

```text
Die FPRE Tools bringen die Immobilienbewertungs-Methodik von Fahrländer Partner Raumentwicklung direkt in Ihren Arbeitsablauf. Ermitteln Sie hedonische Marktwerte für Einfamilienhäuser, Eigentums- und Mietwohnungen sowie Büro- und Verkaufsflächen, erstellen Sie DCF-Bewertungen und rufen Sie fundierte Makro- und Mikrolage-Ratings für jeden Standort in der Schweiz ab. Weitere Funktionen umfassen Landwerte-Bandbreiten, marktbasierte Baukosten nach BKP und eBKP-H, Preisspektren für Miete und Kauf sowie Objekt- und Zustandsbewertungen. Alle Ergebnisse basieren auf den etablierten Modellen und aktuellen Marktdaten von FPRE. Stellen Sie Ihre Fragen in natürlicher Sprache und erhalten Sie belastbare, nachvollziehbare Bewertungsergebnisse, ohne zwischen Anwendungen zu wechseln. Mehr zu FPRE unter https://www.fpre.ch.
```

Support: support@fpre.ch
