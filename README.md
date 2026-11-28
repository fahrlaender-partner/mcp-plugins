# FPRE MCP Plugins

Skills von Fahrländer Partner AG für KI-Clients (Claude, ChatGPT, Codex, Microsoft 365 Copilot), die mit dem FPRE MCP-Server `https://mcp.fpre.ch` arbeiten.

Die Skills funktionieren nur mit dem FPRE MCP-Server. Dafür braucht es einen Vertrag über die FPRE Tools und Zugangsdaten (Client ID und Client Secret), die FPRE lizenzierten Kunden zustellt. Dieses Repo enthält keine Zugangsdaten.

## Plugins

| Plugin | Skills | Clients |
|---|---|---|
| FPRE Tools Skills (`plugins/fpre-tools`) | `fpre-bewertung`: geführte Immobilienbewertung. `fpre-standortanalyse`: Makro- und Mikrolage. `fpre-diskontierungssatz`: Herleitung des Diskontierungssatzes. | Claude, ChatGPT, Codex, Microsoft 365 Copilot |
| FPRE Tools Artefakte (`plugins/fpre-artefakte`) | `fpre-erstellungskostenservice`, `fpre-preisspektren`, `fpre-diskontierungsmodell-artefakt`: interaktive Oberflächen als Claude-Artefakt | nur Claude |

## Installation

1. FPRE MCP-Server verbinden: [Anleitung für Claude und ChatGPT](docs/anleitung-mcp-claude-chatgpt.md), [Anleitung für Microsoft 365 Copilot](docs/anleitung-mcp-skill-copilot.md).
2. Plugins installieren: [Anleitung für Claude und ChatGPT](docs/anleitung-skill-claude-chatgpt.md). Für Microsoft 365 Copilot ist es Teil der Copilot-Anleitung.

Die Plugins gibt es auf zwei Wegen:

- **GitHub-Sync** für Claude Team/Enterprise und ChatGPT Business/Enterprise: Repository `fahrlaender-partner/mcp-plugins` als Marketplace hinzufügen.
- **ZIP-Dateien** für alle Pläne: unter [Releases](https://github.com/fahrlaender-partner/mcp-plugins/releases) bei der aktuellen Version unter Assets. Dort liegen auch die Anleitungen als PDF.

## Lizenz

Proprietär, siehe `LICENSE` im jeweiligen Plugin. Nutzung nur mit gültigem Vertrag über die FPRE Tools.

## Support

support@fpre.ch, https://www.fpre.ch
