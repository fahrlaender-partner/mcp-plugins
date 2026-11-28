---
name: "fpre-erstellungskostenservice"
description: Stellt den Erstellungskostenservice FPRE und PBK als fertiges, interaktives Artefakt bereit, eine Eingabemaske für Baukosten nach eBKP-H mit Anbindung an die FPRE Tools. Diesen Skill immer verwenden, wenn jemand Erstellungskosten, Baukosten, Anlagekosten, Kostenkennwerte, eine Baukostenschätzung, eine Kostenmaske nach eBKP-H oder eine Gebäudeherleitung mit oGF, uGF, Geschosshöhen und Volumen wünscht, ebenso bei Formulierungen wie Baukostenrechner, Kostenservice, PBK, Erstellungskostenservice oder beim Wunsch, Kosten für ein Neubauprojekt in der Schweiz herzuleiten, auch wenn der Begriff Artefakt nicht fällt. Der Skill liefert die geprüfte Oberfläche unverändert aus, er baut sie nicht neu.
---

# Erstellungskostenservice FPRE und PBK

Dieser Skill liefert eine fertige, geprüfte Oberfläche aus. Sie wird **kopiert, nicht neu geschrieben**.

## Wichtigste Regel

Die Datei `assets/erstellungskostenservice.jsx` ist das Ergebnis. Niemals nachbauen, nicht aus dem Gedächtnis rekonstruieren, nicht in Teilen neu formulieren. Ein Neuschreiben kostet unnötig Zeit und Token und weicht vom geprüften Stand ab.

## Ablauf

1. Datei kopieren, ohne sie vorher vollständig zu lesen:

```bash
mkdir -p /mnt/user-data/outputs
cp "<SKILL_VERZEICHNIS>/assets/erstellungskostenservice.jsx" "/mnt/user-data/outputs/Erstellungskostenservice FPRE PBK.jsx"
```

`<SKILL_VERZEICHNIS>` ist der Ordner, in dem diese SKILL.md liegt.

2. Datei mit `present_files` ausgeben, damit sie als Artefakt erscheint.

3. In zwei bis vier Sätzen erklären, was die Oberfläche kann und was sie voraussetzt. Nicht den Code beschreiben.

## Voraussetzung, die genannt werden muss

Das Artefakt ruft die FPRE Tools auf. Dafür braucht die nutzende Person einen eigenen Zugang zum FPRE MCP Server unter `https://mcp.fpre.ch`, eingerichtet als Connector im Claude Konto. Ohne diesen Zugang erscheint die Maske zwar, der Abruf der Kennwerte bleibt aber leer. Darauf einmal hinweisen, ohne es zu wiederholen.

## Was die Oberfläche leistet, für die Erklärung

- Erfassung von Standort über PLZ und Ort, Geschossen, Einheiten, Flächen je Nutzung, Grundstück und Objekteigenschaften
- Zwei Laschen bei den Flächen, globale Erfassung mit GF und GV direkt oder Herleitung der Gebäudegeometrie über das FPRE Gebäudemodell mit Vorschlägen für uGF, GF, Geschosshöhe, GV, Fläche Aussenwand und Bedachung
- Abruf der Kostenkennwerte über den Baukostenservice, Ausweis der Kosten nach eBKP-H von A bis Z
- Alle Ansätze manuell überschreibbar, Einheit je Position wählbar, Referenzwert jederzeit per Klick zurückholbar, Totale rechnen sofort neu
- Umschalter zwischen Bauwerk übergeordnet und Bauwerk im Detail, letzteres erscheint nur mit erfasster Fläche Aussenwand und Bedachung
- Export der Eingaben und der Kostenherleitung als formatierte Excel Datei
- Speichern mehrerer Versionen mit Name und Standort

## Anpassungen

Wünscht die Person Änderungen, erst die kopierte Datei öffnen, dann gezielt die betroffene Stelle ändern. Auch dann wird der Rest der Datei nicht neu geschrieben.

## Wichtig bei Änderungen am Code

Die Zeilen der Kostentabelle werden über die Funktion `kzeile` erzeugt, bewusst als Funktion und nicht als React Komponente. Würde daraus eine innerhalb der Hauptkomponente definierte Komponente, hängt React die Zeile bei jedem Tastendruck neu ein und der Fokus geht nach jeder Ziffer verloren. Diese Konstruktion also nicht verändern.
