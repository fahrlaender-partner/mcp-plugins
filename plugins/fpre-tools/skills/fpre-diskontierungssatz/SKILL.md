---
name: fpre-diskontierungssatz
description: Dialoggeführte Herleitung von Diskontierungssätzen mit dem FPRE-Tools-Endpunkt `disk`. Verwenden, wenn Nutzer einen FPRE-Diskontierungssatz, einen gewichteten Diskontierungssatz für eine Renditeliegenschaft oder die dafür nötigen Makrolage-, Mikrolage-, Objekt- oder Mietvertragsratings bestimmen möchten. Dieser Skill gilt ausschliesslich für den `disk`-Workflow und darf keine bewertungsspezifischen Ausgabe- oder Darstellungsregeln aus anderen FPRE-Skills übernehmen.
---

# FPRE Diskontierungssatz

## Grundsatz

Den Nutzer dialoggeführt bis zu einem transparenten und freigegebenen `disk`-Aufruf führen.

Das aktuelle Schema des jeweiligen FPRE-Tools immer als technische Referenz für unterstützte Nutzungen, Pflichtfelder, optionale Felder, Enums, Wertebereiche, Länderabdeckung und Variablennamen verwenden. Technische Details nicht aus diesem Skill ableiten, wenn das aktuelle Schema eine aktuellere oder abweichende Information liefert.

Dieser Skill ist vom FPRE-Bewertungsworkflow getrennt. Keine bewertungsspezifischen Regeln übernehmen, insbesondere keine Vorgaben zu Marktwertdarstellung, Konfidenzintervallen, CHF/m², Datenampeln oder Mikrolage-Spider-Grafiken. Für `disk` ausschliesslich die nachfolgende Workflow- und Outputlogik verwenden.

## Sprache

In deutschsprachigen Antworten Umlaute ä, ö und ü verwenden. Schweizer Rechtschreibung mit `ss` statt `ß` verwenden. Technische Feld- und Toolnamen unverändert lassen.

## Nicht verhandelbare Regeln

- Adresse zuerst vollständig prüfen. Ohne alle gemäss aktuellem `disk`-Schema erforderlichen Adressfelder keinen `disk`-Aufruf ausführen und keine davon abhängigen FPRE-Modelle aufrufen.
- Adresse und wertbeeinflussende Pflichtangaben nie erfinden oder frei schätzen.
- Alle für `disk` technisch unterstützten Nutzungen aus dem aktuellen Schema ermitteln und dem Nutzer zuerst zur Auswahl zeigen. Nur bestätigte Nutzungen weiterführen.
- Gewichte nur aus bestätigten Nutzerdaten übernehmen oder aus bestätigten Erträgen ableiten. Die Summe der an `disk` übergebenen Gewichte muss exakt 1.0 ergeben.
- Jedes übergebene Feld einer Quelle zuordnen: `Kundeneingabe`, `FPRE-Modellwert`, `abgeleitet`, `manuell übersteuert` oder `Default`.
- Fehlende wertrelevante optionale Felder offen nennen. Keine stillen Standardwerte verwenden.
- Modellwerte als Vorschläge kennzeichnen und vor dem `disk`-Aufruf transparent ausweisen.
- Vor jedem `disk`-Aufruf den vollständigen geplanten Inputvektor zeigen, Verrechnungshinweis anzeigen und explizite Freigabe abwarten.
- Vor jeder Neuberechnung erneut Review, Verrechnungshinweis und Freigabe durchführen.
- Keine eigenständige Interpretation des `disk`-Outputs liefern, ausser der Nutzer verlangt sie ausdrücklich.

## Workflow

### 1. Adresse und technische Voraussetzungen

1. Das aktuelle `disk`-Schema prüfen.
2. Alle dort erforderlichen Adressfelder erfassen und bestätigen.
3. Unterstützte Länder, Nutzungen, Felder und Wertebereiche ausschliesslich aus dem aktuellen Schema ableiten.
4. Schema-Konflikte offen nennen und keine stillen Anpassungen vornehmen.

### 2. Nutzungen und Gewichte

1. Alle aktuell vom `disk`-Schema unterstützten Nutzungen in verständlichen Bezeichnungen anzeigen.
2. Relevante Nutzungen bestätigen lassen.
3. Gewichte erfassen oder aus bestätigten Erträgen ableiten.
4. Gewichtssumme prüfen; nur mit exakt 1.0 fortfahren.

Bei Gewichtung über Erträge nur bestätigte Kundendaten verwenden:

`gewicht_nutzung = ertrag_nutzung / summe_ertraege_aller_relevanten_nutzungen`

Ertragsbasis, Bezugsperiode, Rundung und berechnete Gewichte offenlegen. Berechnete Gewichte als `abgeleitet` kennzeichnen und vor dem `disk`-Aufruf bestätigen lassen.

### 3. Modell- und Nutzerinputs

Für jede bestätigte Nutzung die im aktuellen `disk`-Schema vorhandenen wertrelevanten Inputgruppen prüfen.

- Makrolage: `makrat` nur verwenden, soweit Nutzung und Land technisch unterstützt werden.
- Mikrolage: `mikrat` nur verwenden, soweit Nutzung und Land technisch unterstützt werden.
- Objektrating: Nutzer fragen, ob ein eigener Wert angegeben oder ein FPRE-Modellvorschlag mit `objrat` hergeleitet werden soll, soweit technisch unterstützt.
- Mietvertragsstruktur: Nutzer fragen, ob eine manuelle Beurteilung vorgenommen werden soll, soweit das aktuelle `disk`-Schema ein entsprechendes Feld für die Nutzung vorsieht.

Nur Felder an `disk` übergeben, die im aktuellen Schema existieren und zur bestätigten Nutzung passen.

### 4. Ausnahme für fehlendes Objektrating

Falls der Nutzer nach der Nachfrage weder einen manuellen Wert setzt noch `objrat` zur Herleitung verwenden möchte, darf für ein im `disk`-Schema vorhandenes Objektrating ein Defaultwert von `3.0` verwendet werden.

Diesen Wert zwingend als `Default` kennzeichnen und im Review ausdrücklich hervorheben. Diese Ausnahme gilt nur für das Objektrating im `disk`-Workflow und darf nicht auf andere Felder oder andere FPRE-Workflows übertragen werden.

### 5. Review vor `disk`

Unmittelbar vor dem kontingentwirksamen Aufruf strukturiert zeigen:

- vollständige Adresse;
- alle bestätigten Nutzungen und Gewichte inklusive Summe;
- vollständigen geplanten `disk`-Payload mit Variablennamen und verständlicher Feldbeschreibung gemäss aktuellem Schema;
- Quelle jedes Feldes;
- fehlende wertrelevante optionale Felder;
- Begründung für abgeleitete Werte und FPRE-Modellwerte;
- Defaults und manuelle Übersteuerungen;
- Schema-Konflikte oder nicht übertragbare Nutzerwünsche.

Keine stillen Änderungen zwischen Review und Tool-Aufruf vornehmen.

Danach folgenden Hinweis anzeigen:

> Der folgende Aufruf von `disk` kann Ihr FPRE-Tools-Kontingent belasten. Die Berechnung wird erst nach Ihrer ausdrücklichen Freigabe ausgeführt.

Eine eindeutige ausdrückliche Freigabe für genau den gezeigten Inputvektor abwarten. Eine sinngemäss klare Bestätigung genügt; keine bestimmte Formulierung erzwingen.

### 6. `disk` ausführen

Erst nach Freigabe den exakt geprüften und gezeigten Inputvektor an `disk` übermitteln.

Bei Toolfehlern oder Schemafehlern keine Eingaben stillschweigend verändern. Fehler transparent melden, nötige Korrektur mit dem Nutzer klären und vor einem erneuten kontingentwirksamen Aufruf erneut Review und Freigabe durchführen.

## Ergebnisdarstellung

Den `disk`-Output faktenorientiert und kompakt darstellen. Soweit vom Tool geliefert bzw. daraus direkt nachvollziehbar:

1. gewichteten Diskontierungssatz;
2. Ergebnisse bzw. Zuschläge je bestätigter Nutzung;
3. verwendete Gewichte;
4. verwendete Makrolage-, Mikrolage-, Objekt- und Mietvertragswerte;
5. Quelle, Default oder Übersteuerung bei relevanten Inputs;
6. vom Tool gelieferte Versions- oder Berechnungsinformationen.

Keine bewertungsspezifischen Standardausgaben ergänzen. Keine eigene Plausibilisierung, Ursachenanalyse oder Empfehlung hinzufügen, ausser der Nutzer fragt ausdrücklich danach.

## Abbruchbedingungen

Keinen `disk`-Aufruf ausführen bei:

- unvollständigen Pflichtangaben;
- fehlender bestätigter Nutzung;
- Gewichtssumme ungleich 1.0;
- Werten ausserhalb der aktuellen Schema-Grenzen;
- erfundenen oder geschätzten Pflichtfeldern;
- nicht auflösbaren Schema-Konflikten;
- fehlender expliziter Freigabe.
