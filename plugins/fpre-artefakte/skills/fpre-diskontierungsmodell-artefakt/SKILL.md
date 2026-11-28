---
name: fpre-diskontierungsmodell-artefakt
description: Erstellt das FPRE-Diskontierungsmodell als interaktives Artefakt im IMBAS-Design, mit Eingabemasken für Standort, Nutzungen und Gewichtung, Herleitung des Objektratings über objrat, Ratingmaske und Diskontierungsübersicht mit Zeile Total Ertrag. Verwenden, wenn jemand das Diskontierungsmodell als Tool, Artefakt, Oberfläche oder App möchte, eine neue Kopie davon braucht oder es anpassen will. Nicht verwenden für eine einzelne Diskontierungsberechnung im Chat, dafür gibt es den Skill fpre-diskontierungssatz.
---

# FPRE-Diskontierungsmodell als Artefakt

## Vorgehen

Die geprüfte Fassung liegt in `assets/fpre-diskontierungsmodell.jsx`. Sie wird unverändert ausgeliefert, nicht neu geschrieben:

1. Datei nach `/mnt/user-data/outputs/fpre-diskontierungsmodell.jsx` kopieren
2. Mit `present_files` zeigen
3. In zwei bis drei Sätzen sagen, was das Artefakt kann und was es braucht

Nur wenn der Nutzer ausdrücklich Änderungen verlangt, wird die Kopie im Ausgabeordner angepasst. Die Vorlage selbst bleibt unberührt.

## Was das Artefakt enthält

Drei bis vier Masken, je nach Wahl beim Objektrating:

1. Diskontierungsmodell, gespeicherte Objekte, Standort, vorhandene Nutzungen, Gewichtung über Gewichte oder Erträge, Wahl zwischen Herleiten und Manuell. Aktion ruft `mikrat` auf.
2. Objektrating, nur bei Herleiten. Baujahr, Energiestandard, Zustand Gebäude, Zustand Ausbau, Ausbaustandard je Nutzung, Nutzbarkeit Wohnen und Geschäft. Aktion ruft `objrat` auf, Überspringen führt weiter ohne Aufruf.
3. Ratings, je Nutzung Mikrolage, Objektrating und Mietvertragsstruktur, vorbelegt und übersteuerbar. Aktion ruft `disk` auf.
4. Diskontierung real, Basissatz und Liegenschaftenzuschlag editierbar, Tabelle mit den Zuschlagsspalten Nutzung, Makro, Mikro, Objekt, Vermietung und Manuell, Zeile Total Ertrag als gewichteter Schnitt, Objekt speichern.

Es werden ausschliesslich Nutzungen mit positivem Gewicht angezeigt. Gewichte werden immer auf 1.0 normiert. Für `mikrat` und `objrat` werden die Gewichte auf die unterstützten Nutzungen umnormiert, weil diese beiden Tools Lager und Parkplätze nicht kennen.

## Technische Eckpunkte

- React mit Tailwind-Grundklassen, keine externen Bibliotheken
- Die FPRE-Aufrufe laufen über `fetch` auf die Anthropic-API mit `mcp_servers` auf `https://mcp.fpre.ch`
- Objektablage über `window.storage` unter dem Schlüssel `fpre-objekte`, pro Person und Artefakt
- Identische Aufrufe werden nicht wiederholt, das gespeicherte Resultat wird weiterverwendet
- Schlägt ein Aufruf fehl, erscheint die vollständige Fehlermeldung und die Werte lassen sich manuell erfassen

## Design

IMBAS-Look: hellblauer Hintergrund, weisse Karten mit Rahmen und nummerierten Abschnitten, dunkelgraue Schrift, blaue Aktionsschaltflächen, Umschalter als Pillen. Keine goldene Schrift, keine Pflichtsterne. Das Logo ist als Schriftzeichen FP RE nachgebildet und kann gegen eine echte SVG-Datei getauscht werden.

## Hinweis für den Nutzer

Das Artefakt braucht ein Claude-Konto mit verbundenem FPRE-Tools-Connector. Erscheint beim ersten Aufruf der Dialog zur Freigabe von Konnektoren, muss FPRE Tools freigegeben werden. Liefert der Server dort keine Werkzeuge, sind die FPRE-Aufrufe aus dem Artefakt heraus nicht möglich und die Werte müssen manuell erfasst werden.
