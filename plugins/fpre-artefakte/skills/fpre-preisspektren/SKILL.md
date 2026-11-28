---
name: "fpre-preisspektren"
description: Stellt die FPRE-Preisspektren als fertiges, interaktives Artefakt bereit, eine Oberfläche zur Verteilung von Preisen und Mieten nach Ortschaft, Nutzung und Zimmerzahl mit Anbindung an die FPRE Tools. Diesen Skill immer verwenden, wenn jemand Preisspektren, Preisverteilungen, Quantile, Boxplots zu Immobilienpreisen, Preise oder Mieten je Ortschaft, einen Ortsvergleich von Preisniveaus, Transaktions- und Inseratedaten oder eine Auswertung nach Neubau und Altbau wünscht, ebenso bei Formulierungen wie Spektren, Preisbandbreiten, Preisniveau einer Gemeinde oder Verteilung der Preise, auch wenn der Begriff Artefakt nicht fällt. Der Skill liefert die geprüfte Oberfläche unverändert aus, er baut sie nicht neu.
---

# FPRE-Preisspektren

Dieser Skill liefert eine fertige, geprüfte Oberfläche aus. Sie wird **kopiert, nicht neu geschrieben**.

## Wichtigste Regel

Die Datei `assets/preisspektren.jsx` ist das Ergebnis. Niemals nachbauen, nicht aus dem Gedächtnis rekonstruieren, nicht in Teilen neu formulieren. Die Datei ist rund 640 KB gross, davon etwa 520 KB Ortschaftsverzeichnis. Ein Neuschreiben ist aussichtslos, kostet viel Zeit und Token und weicht vom geprüften Stand ab.

## Ablauf

1. Datei kopieren, ohne sie vorher vollständig zu lesen:

```bash
mkdir -p /mnt/user-data/outputs
cp "<SKILL_VERZEICHNIS>/assets/preisspektren.jsx" "/mnt/user-data/outputs/FPRE Preisspektren.jsx"
```

`<SKILL_VERZEICHNIS>` ist der Ordner, in dem diese SKILL.md liegt.

2. Datei mit `present_files` ausgeben, damit sie als Artefakt erscheint.

3. In zwei bis vier Sätzen erklären, was die Oberfläche kann und was sie voraussetzt. Nicht den Code beschreiben.

## Voraussetzung, die genannt werden muss

Das Artefakt ruft die FPRE Tools auf. Dafür braucht die nutzende Person einen eigenen Zugang zum FPRE MCP Server unter `https://mcp.fpre.ch`, eingerichtet als Connector im Claude Konto. Ohne diesen Zugang erscheint die Maske zwar, der Abruf der Spektren bleibt aber leer. Darauf einmal hinweisen, ohne es zu wiederholen.

## Was die Oberfläche leistet, für die Erklärung

- Eingabe über PLZ und Ort, auf Wunsch bis zu drei Ortschaften im Vergleich, Märkte Schweiz und Deutschland
- Postleitzahlvorschlag beim Tippen des Ortsnamens, rein lokal aus dem mitgelieferten Ortschaftsverzeichnis
- Auswahl mehrerer Nutzungen und Zimmerzahlklassen, Darstellung nach Baukategorie, Preisbasis und Datenbasis
- Boxplots der Quantile mit Unter- und Obergrenze, 25- und 75-Prozent-Quantil und Median, Werte im Tooltip
- Gemeinsame Rohdatentabelle, Export der Grafiken als PDF und der Rohdaten als Excel
- Oberfläche in Deutsch, Französisch, Italienisch und Englisch

## Anpassungen

Wünscht die Person Änderungen, erst die kopierte Datei öffnen, dann gezielt die betroffene Stelle ändern. Auch dann wird der Rest der Datei nicht neu geschrieben. Das Ortschaftsverzeichnis am Dateiende nie einlesen, es sprengt den Kontext. Mit `grep` die Zeilennummer der betroffenen Stelle suchen und nur diesen Ausschnitt ansehen.

## Wichtig bei Änderungen am Code

**Auswertung der Tool-Antwort.** Die Werte werden direkt aus dem Block `mcp_tool_result` gelesen, das Modell tippt sie nicht ab. Die Antwort enthält unter `_legende` dieselben Feldnamen mit Beschreibungstexten. Die Funktion `flachSammeln` überspringt deshalb Schlüssel mit führendem Unterstrich, und der zuerst gefundene Wert gewinnt. Wird das verändert, überschreiben die Legendentexte die Zahlen, alle Werte fallen auf null und die App meldet fälschlich, es gebe keine Daten.

**Keine Adressangaben im Regelfall.** Der Endpunkt `spektren` kommt mit PLZ und Ort aus. `street` und `number` werden nur gesendet, wenn die Person das Adressfeld über das kleine Symbol geöffnet und etwas erfasst hat. Eine Strasse ins Blaue mitzuschicken führt zu `Could not enrich location`.

**Gleichzeitigkeit.** `GLEICHZEITIG` steuert, wie viele Abrufe parallel laufen, voreingestellt drei. Bei Ratenbegrenzungen wiederholt `frageModell` den Aufruf mit wachsender Wartezeit. Den Wert nur senken, nie über vier erhöhen.

**Farben der Boxplots.** Die Farbe unterscheidet ausschliesslich Transaktions- und Inseratedaten. Baukategorie und Zimmerzahl stehen in der Achsenbeschriftung, die Ortschaften im Vergleich werden über nummerierte Marken unterschieden. Diese Zuordnung nicht aufweichen.

**Ortschaftsverzeichnis.** `ORTSCHAFT_CH_ROH` und `ORTSCHAFT_DE_ROH` am Dateiende sind getrennt, weil sich die Codepräfixe beider Länder überschneiden. Postleitzahlvorschläge gibt es nur für die Schweiz.
