# FPRE MCP Plugins

Skills von Fahrländer Partner AG für KI-Clients (Claude, ChatGPT, Codex, Microsoft 365 Copilot), die mit dem FPRE MCP-Server `https://mcp.fpre.ch` arbeiten.

Die Skills funktionieren nur mit dem FPRE MCP-Server. Dafür braucht es einen Vertrag über die FPRE Tools und Zugangsdaten (Client ID und Client Secret), die FPRE lizenzierten Kunden zustellt. Dieses Repo enthält keine Zugangsdaten.

## Plugins

| Plugin | Skills | Clients |
|---|---|---|
| FPRE Tools Skills (`plugins/fpre-tools`) | `fpre-bewertung`: geführte Immobilienbewertung. `fpre-standortanalyse`: Makro- und Mikrolage. `fpre-diskontierungssatz`: Herleitung des Diskontierungssatzes. | Claude, ChatGPT, Codex, Microsoft 365 Copilot |
| FPRE Tools Artefakte (`plugins/fpre-artefakte`) | `fpre-erstellungskostenservice`, `fpre-preisspektren`, `fpre-diskontierungsmodell`: interaktive Oberflächen als Claude-Artefakt | nur Claude |

## Installation

Je Client eine Anleitung, sie umfasst den FPRE MCP-Server und die Plugins:

- [Claude](docs/anleitung-claude.md)
- [ChatGPT](docs/anleitung-chatgpt.md)
- [Microsoft 365 Copilot](docs/anleitung-copilot.md)

Unter [Releases](https://github.com/fahrlaender-partner/mcp-plugins/releases) liegt bei der aktuellen Version je Client ein Paket `FPRE-<Client>-<version>.zip` mit der Anleitung als PDF und den ZIP-Dateien zum Hochladen. Die Anleitung liegt dort auch einzeln als `FPRE-Anleitung-<Client>-<version>.pdf`, zum Lesen ohne Download des Pakets. ChatGPT Business/Enterprise kann das Repository `fahrlaender-partner/mcp-plugins` alternativ als Marketplace importieren.

## Lizenz

Proprietär, siehe `LICENSE` im jeweiligen Plugin. Nutzung nur mit gültigem Vertrag über die FPRE Tools.

## Support

support@fpre.ch, https://www.fpre.ch
