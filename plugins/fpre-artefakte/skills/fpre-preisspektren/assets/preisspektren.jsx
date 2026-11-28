import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import * as XLSX from "xlsx";

/*
╔══════════════════════════════════════════════════════════════════════════════╗
║  FPRE PREISSPEKTREN – Ortsvergleich                                        ║
║                                                                            ║
║  Datenquelle: MCP-Connector "FPRE Tools", Endpunkt `spektren`. Der         ║
║  Endpunkt verlangt eine vollständige Adresse; für die eingegebene PLZ/Ort- ║
║  Kombination wird intern eine Proxyadresse ermittelt und nicht ausgewiesen. ║
║                                                                            ║
║  DARSTELLUNG                                                               ║
║    Farbe kodiert ausschliesslich die Datenbasis (Transaktionen/Inserate).  ║
║    Baukategorie und Zimmerzahl stehen in der Achsenbeschriftung.           ║
║    Im Ortsvergleich stehen die Ortschaften innerhalb einer Gruppe direkt   ║
║    nebeneinander und werden über nummerierte Marken unterschieden. Der     ║
║    Ortsschlüssel steht unter jedem Grafikuntertitel.                        ║
║                                                                            ║
║  MARKT DEUTSCHLAND                                                         ║
║    Nur Inseratedaten, Währung EUR, Ortschaftscode ersetzt durch PLZ,       ║
║    "Bestand" statt "Altbau", "ETW" statt "EWG", "Einzelhandelsfläche"      ║
║    statt "Verkaufsfläche", Preisbasis "EUR" statt "Stückpreise".           ║
╚══════════════════════════════════════════════════════════════════════════════╝
*/

// ═══════════════════════════════════════════════════════════════════════════
// GESTALTUNG
// ═══════════════════════════════════════════════════════════════════════════

const COLORS = {
  seite: "#eef1f6",
  kopf: "#ffffff",
  panel: "#ffffff",
  border: "#e3e8ef",
  linie: "#eceff4",
  grid: "#f1f4f8",
  badge: "#e8eef6",
  whisker: "#c0c8d4",
  whiskerBand: "#e8ecf2",
  median: "#12324f",
  textPrimary: "#1e293b",
  textSecondary: "#5b6b7f",
  textMuted: "#93a1b3",
  accent: "#12324f",
  akzentHell: "#2f5f8f",
  vorschlag: "#8a6d3b",
  pflicht: "#b5831f",
  vorschlagFlaeche: "#fdf8ef",
  vorschlagRand: "#e8dcc4",
};

const BOXFARBEN = { tr: "#2952a3", an: "#9e3a22" };

const MAX_ORTE = 3;

// ═══════════════════════════════════════════════════════════════════════════
// SPRACHEN
//
// Die Oberfläche ist in Deutsch, Französisch, Italienisch und Englisch
// verfügbar. Der Endpunkt wird unverändert mit sprache=3 aufgerufen, da nur
// Zahlenwerte gelesen werden; die Beschriftung entsteht vollständig hier.
// ═══════════════════════════════════════════════════════════════════════════

const SPRACHEN = [
  { code: "de", label: "Deutsch" },
  { code: "fr", label: "Français" },
  { code: "it", label: "Italiano" },
  { code: "en", label: "English" },
];

const LOCALE = { de: "de-CH", fr: "fr-CH", it: "it-CH", en: "en-US" };

const TEXTE = {
  appName: { de: "FPRE-Preisspektren", fr: "Distributions de prix FPRE", it: "Distribuzioni dei prezzi FPRE", en: "FPRE Price Distributions" },
  marktCH: { de: "Markt Schweiz", fr: "Marché suisse", it: "Mercato svizzero", en: "Swiss market" },
  marktDE: { de: "Markt Deutschland", fr: "Marché allemand", it: "Mercato tedesco", en: "German market" },
  seitenTitel: { de: "Verteilung von Preisen und Mieten", fr: "Distribution des prix et des loyers", it: "Distribuzione dei prezzi e dei canoni di locazione", en: "Distribution of prices and rents" },
  seitenUnter: { de: "Ortschaft, Nutzung und Darstellung wählen — für bis zu drei Ortschaften im Vergleich", fr: "Choisir la localité, l'utilisation et l'affichage, pour comparer jusqu'à trois localités", it: "Scegliere località, utilizzo e visualizzazione, per confrontare fino a tre località", en: "Select location, use and display to compare up to three locations" },
  spracheLabel: { de: "Sprache", fr: "Langue", it: "Lingua", en: "Language" },
  vorschlagPlz: { de: "Vorschlag {plz}", fr: "Proposition {plz}", it: "Proposta {plz}", en: "Suggestion {plz}" },
  vorschlagUebernehmen: { de: "Vorgeschlagene Postleitzahl übernehmen", fr: "Reprendre le NPA proposé", it: "Applicare il CAP proposto", en: "Apply the suggested zip code" },
  adresseTitel: { de: "Genaue Adresse angeben", fr: "Saisir l'adresse exacte", it: "Indicare l'indirizzo esatto", en: "Enter the exact address" },
  strasse: { de: "Strasse", fr: "Rue", it: "Via", en: "Street" },
  hausnummer: { de: "Nr.", fr: "N°", it: "N.", en: "No." },

  standort: { de: "Standort", fr: "Emplacement", it: "Ubicazione", en: "Location" },
  standortUnter: { de: "Ortschaft und Markt festlegen", fr: "Définir la localité et le marché", it: "Definire località e mercato", en: "Define location and market" },
  plz: { de: "PLZ", fr: "NPA", it: "CAP", en: "Zip code" },
  ort: { de: "Ort", fr: "Localité", it: "Località", en: "City" },
  land: { de: "Land", fr: "Pays", it: "Paese", en: "Country" },
  schweiz: { de: "Schweiz", fr: "Suisse", it: "Svizzera", en: "Switzerland" },
  deutschland: { de: "Deutschland", fr: "Allemagne", it: "Germania", en: "Germany" },
  vergleichAn: { de: "Mehrere Ortschaften vergleichen", fr: "Comparer plusieurs localités", it: "Confrontare più località", en: "Compare multiple locations" },
  vergleichAus: { de: "Vergleich aufheben", fr: "Annuler la comparaison", it: "Annullare il confronto", en: "Cancel comparison" },
  ortschaftN: { de: "Ortschaft {n}", fr: "Localité {n}", it: "Località {n}", en: "Location {n}" },

  nutzungen: { de: "Nutzungen", fr: "Utilisations", it: "Utilizzi", en: "Uses" },
  nutzungenUnter: { de: "Eine oder mehrere Nutzungen auswählen", fr: "Sélectionner une ou plusieurs utilisations", it: "Selezionare uno o più utilizzi", en: "Select one or more uses" },

  zimmerklassen: { de: "Zimmerzahlklassen", fr: "Classes de nombre de pièces", it: "Classi di numero di locali", en: "Number of rooms classes" },
  zimmerklassenUnter: { de: "Gilt für Eigentumswohnung, Einfamilienhaus und Mietwohnung", fr: "S'applique à la PPE, à la maison individuelle et à l'appartement en location", it: "Vale per appartamento di proprietà, casa unifamiliare e appartamento in affitto", en: "Applies to condominiums, single-family houses and rental apartments" },
  ziKurz: { de: "Zi.", fr: "pces", it: "loc.", en: "rooms" },
  zimmer: { de: "Zimmer", fr: "pièces", it: "locali", en: "rooms" },
  hinweisEinzel: {
    de: "Jede Kombination aus Nutzung und Klasse ist eine eigene Abfrage. In der Grafik erscheinen die Klassen nebeneinander.",
    fr: "Chaque combinaison d'utilisation et de classe constitue une requête distincte. Dans le graphique, les classes apparaissent côte à côte.",
    it: "Ogni combinazione di utilizzo e classe costituisce una richiesta separata. Nel grafico le classi sono visualizzate una accanto all'altra.",
    en: "Each combination of use and class is a separate query. The classes are shown side by side in the chart.",
  },
  hinweisVergleich: {
    de: "Im Ortsvergleich erhält jede Klasse eine eigene Grafik. Jede Kombination aus Ortschaft, Nutzung und Klasse ist eine eigene Abfrage.",
    fr: "Dans la comparaison, chaque classe reçoit son propre graphique. Chaque combinaison de localité, d'utilisation et de classe constitue une requête distincte.",
    it: "Nel confronto ogni classe riceve un grafico proprio. Ogni combinazione di località, utilizzo e classe costituisce una richiesta separata.",
    en: "In the comparison each class gets its own chart. Each combination of location, use and class is a separate query.",
  },

  darstellung: { de: "Darstellung", fr: "Affichage", it: "Visualizzazione", en: "Display" },
  darstellungUnter: { de: "Lässt sich auch nach dem Abruf ändern, ohne neue Abfragen", fr: "Modifiable même après la consultation, sans nouvelle requête", it: "Modificabile anche dopo il recupero dei dati, senza nuove richieste", en: "Can be changed after retrieval without new queries" },
  baukategorie: { de: "Baukategorie", fr: "Catégorie de construction", it: "Categoria di costruzione", en: "Construction category" },
  neubau: { de: "Neubau", fr: "Construction neuve", it: "Nuova costruzione", en: "New construction" },
  altbau: { de: "Altbau", fr: "Ancien bâtiment", it: "Vecchio edificio", en: "Old building" },
  bestand: { de: "Bestand", fr: "Parc existant", it: "Patrimonio esistente", en: "Existing stock" },
  beide: { de: "Beide", fr: "Les deux", it: "Entrambi", en: "Both" },
  preisbasis: { de: "Preisbasis", fr: "Base de prix", it: "Base dei prezzi", en: "Price basis" },
  stueckpreise: { de: "Stückpreise", fr: "Prix par objet", it: "Prezzi per unità", en: "Unit prices" },
  datenbasis: { de: "Datenbasis", fr: "Données de base", it: "Base dei dati", en: "Data basis" },
  transaktionen: { de: "Transaktionen", fr: "Transactions", it: "Transazioni", en: "Transaction data" },
  inserate: { de: "Inserate", fr: "Annonces", it: "Annunci", en: "Offer data" },
  transaktionsdaten: { de: "Transaktionsdaten", fr: "Données de transaction", it: "Dati di transazione", en: "Transaction data" },
  inseratedaten: { de: "Inseratedaten", fr: "Données d'annonces", it: "Dati degli annunci", en: "Offer data" },
  hinweisWohn: {
    de: "Baukategorie und Preisbasis wirken nur auf Wohnnutzungen. {G} erscheinen ohne Baukategorien und stets in {w}/m².",
    fr: "La catégorie de construction et la base de prix ne s'appliquent qu'aux utilisations résidentielles. {G} s'affichent sans catégorie de construction et toujours en {w}/m².",
    it: "Categoria di costruzione e base dei prezzi si applicano solo agli utilizzi residenziali. {G} sono visualizzati senza categorie di costruzione e sempre in {w}/m².",
    en: "Construction category and price basis only apply to residential uses. {G} are shown without construction categories and always in {w}/m².",
  },
  hinweisOhneWohn: {
    de: "{G} werden ohne Baukategorien und stets in {w}/m² gezeigt.",
    fr: "{G} s'affichent sans catégorie de construction et toujours en {w}/m².",
    it: "{G} sono visualizzati senza categorie di costruzione e sempre in {w}/m².",
    en: "{G} are shown without construction categories and always in {w}/m².",
  },
  nurInserateDE: {
    de: " Für Deutschland stehen ausschliesslich Inseratedaten zur Verfügung.",
    fr: " Pour l'Allemagne, seules des données d'annonces sont disponibles.",
    it: " Per la Germania sono disponibili esclusivamente dati degli annunci.",
    en: " For Germany, only offer data is available.",
  },

  abrufen: { de: "Spektren abrufen", fr: "Afficher les distributions", it: "Visualizzare le distribuzioni", en: "Retrieve distributions" },
  laeuft: { de: "Wird abgerufen …", fr: "Chargement …", it: "Caricamento …", en: "Retrieving …" },
  abfrageEine: { de: "1 Abfrage", fr: "1 requête", it: "1 richiesta", en: "1 query" },
  abfragenN: { de: "{n} Abfragen", fr: "{n} requêtes", it: "{n} richieste", en: "{n} queries" },
  ortschaftenN: { de: "{n} Ortschaften", fr: "{n} localités", it: "{n} località", en: "{n} locations" },
  leeren: { de: "Ergebnisse leeren", fr: "Effacer les résultats", it: "Cancellare i risultati", en: "Clear results" },
  phaseAbruf: { de: "Spektren werden abgerufen …", fr: "Chargement des distributions …", it: "Caricamento delle distribuzioni …", en: "Retrieving distributions …" },
  vonN: { de: "{a} von {b}", fr: "{a} sur {b}", it: "{a} di {b}", en: "{a} of {b}" },

  fehlerOrt1: { de: "PLZ und Ort der ersten Ortschaft angeben.", fr: "Indiquer le NPA et la localité de la première localité.", it: "Indicare CAP e località della prima località.", en: "Enter zip code and city of the first location." },
  fehlerOrtN: { de: "Ortschaft {n}: PLZ und Ort müssen beide ausgefüllt sein.", fr: "Localité {n} : le NPA et la localité doivent tous deux être renseignés.", it: "Località {n}: CAP e località devono essere entrambi compilati.", en: "Location {n}: zip code and city must both be filled in." },
  fehlerNutzung: { de: "Mindestens eine Nutzung wählen.", fr: "Sélectionner au moins une utilisation.", it: "Selezionare almeno un utilizzo.", en: "Select at least one use." },
  fehlerZiz: { de: "Mindestens eine Zimmerzahlklasse wählen.", fr: "Sélectionner au moins une classe de nombre de pièces.", it: "Selezionare almeno una classe di numero di locali.", en: "Select at least one number-of-rooms class." },
  ohneErgebnis: { de: "{a} von {b} Abfragen ohne Ergebnis", fr: "{a} requêtes sur {b} sans résultat", it: "{a} richieste su {b} senza risultato", en: "{a} of {b} queries returned no result" },
  keineWerte: { de: "Keine Werte für diese Kombination.", fr: "Aucune valeur pour cette combinaison.", it: "Nessun valore per questa combinazione.", en: "No values for this combination." },
  keineDaten: { de: "Keine Daten erhalten.", fr: "Aucune donnée reçue.", it: "Nessun dato ricevuto.", en: "No data received." },
  dienstFehler: { de: "Dienst nicht erreichbar ({s}).", fr: "Service indisponible ({s}).", it: "Servizio non raggiungibile ({s}).", en: "Service unavailable ({s})." },
  dienstUeberlastet: { de: "Dienst ausgelastet, bitte in einem Moment erneut abrufen.", fr: "Service saturé, veuillez relancer dans un instant.", it: "Servizio sovraccarico, riprovare tra un momento.", en: "Service busy, please retry in a moment." },
  keinJson: { de: "Antwort ohne verwertbares JSON.", fr: "Réponse sans JSON exploitable.", it: "Risposta senza JSON utilizzabile.", en: "Response without usable JSON." },

  herunterladen: { de: "Herunterladen", fr: "Télécharger", it: "Scaricare", en: "Download" },
  pdfBtn: { de: "Grafiken als PDF", fr: "Graphiques en PDF", it: "Grafici in PDF", en: "Charts as PDF" },
  pdfLaeuft: { de: "PDF wird erstellt …", fr: "Création du PDF …", it: "Creazione del PDF …", en: "Creating PDF …" },
  excelBtn: { de: "Rohdaten als Excel", fr: "Données brutes en Excel", it: "Dati grezzi in Excel", en: "Raw data as Excel" },
  exportHinweis: { de: "Beide Exporte folgen der aktuellen Auswahl.", fr: "Les deux exports suivent la sélection actuelle.", it: "Entrambe le esportazioni seguono la selezione attuale.", en: "Both exports follow the current selection." },
  pdfFehler: { de: "PDF-Export nicht möglich: ", fr: "Export PDF impossible : ", it: "Esportazione PDF non possibile: ", en: "PDF export failed: " },
  excelFehler: { de: "Excel-Export nicht möglich: ", fr: "Export Excel impossible : ", it: "Esportazione Excel non possibile: ", en: "Excel export failed: " },
  keineGrafiken: { de: "Keine Grafiken gefunden.", fr: "Aucun graphique trouvé.", it: "Nessun grafico trovato.", en: "No charts found." },

  titelEinzel: {
    de: "Verteilung der {wert} von {plural}, Ortschaft {ort}",
    fr: "Distribution des {wert} des {plural}, localité {ort}",
    it: "Distribuzione dei {wert} di {plural}, località {ort}",
    en: "Distribution of {wert} of {plural}, location {ort}",
  },
  titelVergleich: {
    de: "Verteilung der {wert} von {plural} im Ortsvergleich",
    fr: "Distribution des {wert} des {plural} en comparaison de localités",
    it: "Distribuzione dei {wert} di {plural} nel confronto tra località",
    en: "Distribution of {wert} of {plural} across locations",
  },
  untertitel: { de: "{wert} in {basis}", fr: "{wert} en {basis}", it: "{wert} in {basis}", en: "{wert} in {basis}" },
  nurKat: { de: " · nur {k}", fr: " · {k} uniquement", it: " · solo {k}", en: " · {k} only" },
  nurQuelle: { de: " · nur {q}", fr: " · {q} uniquement", it: " · solo {q}", en: " · {q} only" },
  ortschaftenListe: { de: "Ortschaften: ", fr: "Localités : ", it: "Località: ", en: "Locations: " },
  datenstand: { de: "Datenstand: {q}. Quartal {j}", fr: "État des données : {q}e trimestre {j}", it: "Aggiornamento dati: {q}° trimestre {j}", en: "Data as of: Q{q} {j}" },
  datenstandLeer: { de: "Datenstand: –", fr: "État des données : –", it: "Aggiornamento dati: –", en: "Data as of: –" },

  teuerGuenstig: { de: "teuer / günstig", fr: "cher / avantageux", it: "caro / conveniente", en: "expensive / affordable" },
  median: { de: "Median", fr: "Médiane", it: "Mediana", en: "Median" },
  obergrenze: { de: "Obergrenze (teuer)", fr: "Limite supérieure (cher)", it: "Limite superiore (caro)", en: "Upper bound (expensive)" },
  untergrenze: { de: "Untergrenze (günstig)", fr: "Limite inférieure (avantageux)", it: "Limite inferiore (conveniente)", en: "Lower bound (affordable)" },
  q75: { de: "75%-Quantil", fr: "Quantile 75 %", it: "Quantile 75%", en: "75th percentile" },
  q25: { de: "25%-Quantil", fr: "Quantile 25 %", it: "Quantile 25%", en: "25th percentile" },

  keineWerteAuswahlKurz: { de: "Für diese Auswahl liegen keine Werte vor.", fr: "Aucune valeur pour cette sélection.", it: "Nessun valore per questa selezione.", en: "No values for this selection." },
  keineWerteAuswahl: {
    de: "Für diese Auswahl liegen keine Werte vor. Andere Baukategorie oder Datenbasis wählen.",
    fr: "Aucune valeur pour cette sélection. Choisir une autre catégorie de construction ou base de données.",
    it: "Nessun valore per questa selezione. Scegliere un'altra categoria di costruzione o base dei dati.",
    en: "No values for this selection. Choose another construction category or data basis.",
  },

  rohdatenAn: { de: "Rohdaten anzeigen", fr: "Afficher les données brutes", it: "Mostrare i dati grezzi", en: "Show raw data" },
  rohdatenAus: { de: "Rohdaten ausblenden", fr: "Masquer les données brutes", it: "Nascondere i dati grezzi", en: "Hide raw data" },
  zeilenN: { de: "({n} Zeilen)", fr: "({n} lignes)", it: "({n} righe)", en: "({n} rows)" },
  spOrtschaft: { de: "Ortschaft", fr: "Localité", it: "Località", en: "Location" },
  spNutzung: { de: "Nutzung", fr: "Utilisation", it: "Utilizzo", en: "Use" },
  spZimmerzahl: { de: "Zimmerzahl", fr: "Nombre de pièces", it: "Numero di locali", en: "Number of rooms" },
  spOrtschaftscode: { de: "Ortschaftscode", fr: "Code de localité", it: "Codice località", en: "Location code" },
  spNutzungKurz: { de: "Nutzung (Kurz)", fr: "Utilisation (abrégée)", it: "Utilizzo (abbrev.)", en: "Use (short)" },
  spModell: { de: "Modellversion", fr: "Version du modèle", it: "Versione del modello", en: "Model version" },
  spDatenstand: { de: "Datenstand", fr: "État des données", it: "Aggiornamento dati", en: "Data as of" },
  tabelleExcel: { de: "Diese Tabelle als Excel speichern", fr: "Enregistrer ce tableau en Excel", it: "Salvare questa tabella in Excel", en: "Save this table as Excel" },

  fussAnmerkung: {
    de: "Anmerkung: Im Datensatz sind Objekte mit unterschiedlichen Merkmalen (Baujahr, Flächen, Mikrolage, Ausbaustandard etc.) enthalten.",
    fr: "Remarque : le jeu de données contient des objets aux caractéristiques différentes (année de construction, surfaces, micro-situation, standard d'aménagement, etc.).",
    it: "Nota: il set di dati contiene oggetti con caratteristiche diverse (anno di costruzione, superfici, microposizione, standard di finitura ecc.).",
    en: "Note: the data set contains properties with differing characteristics (year of construction, areas, micro-location, fit-out standard, etc.).",
  },
  fussBaujahr: { de: "{k}: Objekte mit Baujahr vor 2019.", fr: "{k} : objets construits avant 2019.", it: "{k}: oggetti con anno di costruzione precedente al 2019.", en: "{k}: properties built before 2019." },
  fussGewerbe: { de: "Bei {g} wird nicht nach Baukategorien unterschieden.", fr: "Pour {g}, aucune distinction n'est faite entre les catégories de construction.", it: "Per {g} non si distingue tra categorie di costruzione.", en: "No construction categories are distinguished for {g}." },
  fussOrtschaft: {
    de: "Die Spektren gelten für die Ortschaft, nicht für eine einzelne Adresse.",
    fr: "Les distributions valent pour la localité, non pour une adresse précise.",
    it: "Le distribuzioni valgono per la località, non per un singolo indirizzo.",
    en: "The distributions apply to the locality, not to an individual address.",
  },
  quelle: { de: "Quelle: IMBAS Fahrländer Partner", fr: "Source : IMBAS Fahrländer Partner", it: "Fonte: IMBAS Fahrländer Partner", en: "Source: IMBAS Fahrländer Partner" },
  fussKurz: {
    de: "Objekte mit unterschiedlichen Merkmalen (Baujahr, Flächen, Mikrolage, Ausbaustandard).",
    fr: "Objets aux caractéristiques différentes (année de construction, surfaces, micro-situation, standard d'aménagement).",
    it: "Oggetti con caratteristiche diverse (anno di costruzione, superfici, microposizione, standard di finitura).",
    en: "Properties with differing characteristics (year of construction, areas, micro-location, fit-out standard).",
  },

  leerzustand: { de: "PLZ und Ort eingeben, Nutzungen wählen und die Spektren abrufen.", fr: "Saisir le NPA et la localité, choisir les utilisations et afficher les distributions.", it: "Inserire CAP e località, scegliere gli utilizzi e visualizzare le distribuzioni.", en: "Enter zip code and city, select uses and retrieve the distributions." },

  blattRohdaten: { de: "Rohdaten", fr: "Données brutes", it: "Dati grezzi", en: "Raw data" },
  blattAngaben: { de: "Angaben", fr: "Informations", it: "Informazioni", en: "Details" },
  excelTitelEinzel: { de: "Preisspektren – Auswertung", fr: "Distributions de prix – analyse", it: "Distribuzioni dei prezzi – analisi", en: "Price distributions – analysis" },
  excelTitelVergleich: { de: "Preisspektren – Ortsvergleich", fr: "Distributions de prix – comparaison de localités", it: "Distribuzioni dei prezzi – confronto tra località", en: "Price distributions – location comparison" },
  markt: { de: "Markt", fr: "Marché", it: "Mercato", en: "Market" },
  waehrungLabel: { de: "Währung", fr: "Monnaie", it: "Valuta", en: "Currency" },
  keineUnterscheidung: { de: "keine Unterscheidung", fr: "aucune distinction", it: "nessuna distinzione", en: "no distinction" },
  nurWohn: { de: " (nur Wohnnutzungen)", fr: " (utilisations résidentielles uniquement)", it: " (solo utilizzi residenziali)", en: " (residential uses only)" },
  und: { de: " und ", fr: " et ", it: " e ", en: " and " },
  erstelltAm: { de: "Erstellt am", fr: "Créé le", it: "Creato il", en: "Created on" },
  anmerkungLabel: { de: "Anmerkung", fr: "Remarque", it: "Nota", en: "Note" },
  quelleLabel: { de: "Quelle", fr: "Source", it: "Fonte", en: "Source" },
  nurInserateExcel: {
    de: "Inseratedaten (in Deutschland liegen nur Inseratedaten vor)",
    fr: "Données d'annonces (en Allemagne, seules des données d'annonces existent)",
    it: "Dati degli annunci (in Germania esistono solo dati degli annunci)",
    en: "Offer data (only offer data exists in Germany)",
  },
  dateiBasis: { de: "Preisspektren", fr: "Distributions", it: "Distribuzioni", en: "Distributions" },
};

/** Übersetzt einen Schlüssel und setzt Platzhalter der Form {name} ein */
function uebersetze(key, sprache, werte) {
  const eintrag = TEXTE[key];
  let s = (eintrag && (eintrag[sprache] ?? eintrag.de)) ?? key;
  if (werte) for (const [k, v] of Object.entries(werte)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

// ═══════════════════════════════════════════════════════════════════════════
// MARKT- UND NUTZUNGSLOGIK
// ═══════════════════════════════════════════════════════════════════════════

const NUTZ_MAP = {
  2: {
    short: "EWG", shortDE: "ETW", wohnen: true, wert: "werte",
    name: { de: "Eigentumswohnung", fr: "Propriété par étage", it: "Appartamento di proprietà", en: "Condominium" },
    plural: { de: "Eigentumswohnungen", fr: "propriétés par étage", it: "appartamenti di proprietà", en: "condominiums" },
  },
  3: {
    short: "EFH", shortDE: "EFH", wohnen: true, wert: "werte",
    name: { de: "Einfamilienhaus", fr: "Maison individuelle", it: "Casa unifamiliare", en: "Single-family house" },
    plural: { de: "Einfamilienhäusern", fr: "maisons individuelles", it: "case unifamiliari", en: "single-family houses" },
  },
  4: {
    short: "MWG", shortDE: "MWG", wohnen: true, wert: "mieten",
    name: { de: "Mietwohnung", fr: "Appartement en location", it: "Appartamento in affitto", en: "Rental apartment" },
    plural: { de: "Mietwohnungen", fr: "appartements en location", it: "appartamenti in affitto", en: "rental apartments" },
  },
  5: {
    short: "BUE", shortDE: "BUE", wohnen: false, wert: "mieten",
    name: { de: "Bürofläche", fr: "Surface de bureau", it: "Superficie ad uso ufficio", en: "Office space" },
    plural: { de: "Büroflächen", fr: "surfaces de bureau", it: "superfici ad uso ufficio", en: "office spaces" },
  },
  6: {
    short: "VERK", shortDE: "EH", wohnen: false, wert: "mieten",
    name: { de: "Verkaufsfläche", fr: "Surface de vente", it: "Spazio per la vendita al dettaglio", en: "Retail space" },
    plural: { de: "Verkaufsflächen", fr: "surfaces de vente", it: "spazi per la vendita al dettaglio", en: "retail spaces" },
    nameMarktDE: { de: "Einzelhandelsfläche", fr: "Surface de commerce de détail", it: "Superficie di vendita al dettaglio", en: "Retail space" },
    pluralMarktDE: { de: "Einzelhandelsflächen", fr: "surfaces de commerce de détail", it: "superfici di vendita al dettaglio", en: "retail spaces" },
  },
  7: {
    short: "GEW", shortDE: "GEW", wohnen: false, wert: "mieten",
    name: { de: "Gewerbe-/Industriefläche", fr: "Surface artisanale / industrielle", it: "Superficie artigianale / industriale", en: "Commercial / industrial space" },
    plural: { de: "Gewerbe-/Industrieflächen", fr: "surfaces artisanales et industrielles", it: "superfici artigianali e industriali", en: "commercial and industrial spaces" },
  },
};

/** Bezeichnung der Wertart, gross- und kleingeschrieben */
const WERTART = {
  werte: {
    gross: { de: "Preise", fr: "Prix", it: "Prezzi", en: "Prices" },
    klein: { de: "Preise", fr: "prix", it: "prezzi", en: "prices" },
    m2: { de: "Preise pro Quadratmeter", fr: "Prix au mètre carré", it: "Prezzi al metro quadrato", en: "Prices per square metre" },
    stk: { de: "Stückpreise", fr: "Prix par objet", it: "Prezzi per unità", en: "Unit prices" },
  },
  mieten: {
    gross: { de: "Mieten", fr: "Loyers", it: "Canoni di locazione", en: "Rents" },
    klein: { de: "Mieten", fr: "loyers", it: "canoni di locazione", en: "rents" },
    m2: { de: "Mieten pro Quadratmeter", fr: "Loyers au mètre carré", it: "Canoni di locazione al metro quadrato", en: "Rents per square metre" },
    stk: { de: "Stückmieten", fr: "Loyers par objet", it: "Canoni di locazione per unità", en: "Unit rents" },
  },
};

/** Aufzählung der Nutzungen ohne Baukategorien, gross- und kleingeschrieben */
const GEWERBE_TEXT = {
  ch: {
    gross: { de: "Büro, Verkauf und Gewerbe", fr: "Les surfaces de bureau, de vente et artisanales", it: "Uffici, vendita e artigianato", en: "Office, retail and commercial" },
    klein: { de: "Büro, Verkauf und Gewerbe", fr: "les surfaces de bureau, de vente et artisanales", it: "uffici, vendita e artigianato", en: "office, retail and commercial" },
  },
  de: {
    gross: { de: "Büro, Einzelhandel und Gewerbe", fr: "Les surfaces de bureau, de commerce de détail et artisanales", it: "Uffici, commercio al dettaglio e artigianato", en: "Office, retail and commercial" },
    klein: { de: "Büro, Einzelhandel und Gewerbe", fr: "les surfaces de bureau, de commerce de détail et artisanales", it: "uffici, commercio al dettaglio e artigianato", en: "office, retail and commercial" },
  },
};

const DEFAULT_NUTZ = {
  short: "N?", shortDE: "N?", wohnen: false, wert: "werte",
  name: { de: "Unbekannt", fr: "Inconnu", it: "Sconosciuto", en: "Unknown" },
  plural: { de: "Unbekannt", fr: "inconnu", it: "sconosciuto", en: "unknown" },
};

const nutzInfo = (code) => NUTZ_MAP[code] ?? DEFAULT_NUTZ;
const istWohnen = (code) => nutzInfo(code).wohnen;

const istDE = (land) => land === 2;

const nutzShort = (code, land) => (istDE(land) ? nutzInfo(code).shortDE : nutzInfo(code).short);
const nutzName = (code, land, s) => {
  const n = nutzInfo(code);
  const q = istDE(land) && n.nameMarktDE ? n.nameMarktDE : n.name;
  return q[s] ?? q.de;
};
const nutzPlural = (code, land, s) => {
  const n = nutzInfo(code);
  const q = istDE(land) && n.pluralMarktDE ? n.pluralMarktDE : n.plural;
  return q[s] ?? q.de;
};
const wertArt = (code, s, form = "gross") => {
  const w = WERTART[nutzInfo(code).wert] ?? WERTART.werte;
  return w[form][s] ?? w[form].de;
};

/** Bezeichnung der dargestellten Grösse je Preisbasis, etwa "Stückpreise" */
const wertBasis = (code, basis, s) => wertArt(code, s, basis === "stk" ? "stk" : "m2");

const waehrung = (land) => (istDE(land) ? "EUR" : "CHF");
const katLabel = (kat, land, s) =>
  kat === "neubau" ? uebersetze("neubau", s) : uebersetze(istDE(land) ? "bestand" : "altbau", s);
/** Bezeichnung der Preisbasis "je Objekt" im Auswahlschalter */
const stueckLabel = (land, s) => (istDE(land) ? "EUR" : uebersetze("stueckpreise", s));
const gewerbeText = (land, s, form = "gross") => {
  const g = GEWERBE_TEXT[istDE(land) ? "de" : "ch"];
  return g[form][s] ?? g[form].de;
};

const quelleLabel = (q, s) => uebersetze(q === "tr" ? "transaktionsdaten" : "inseratedaten", s);
const quelleKurz = (q, s) => uebersetze(q === "tr" ? "transaktionen" : "inserate", s);

const ZIZ_OPTIONS = [2, 3, 4, 5, 6, 7, 8];
const ZIZ_PLATZHALTER = 3;

const fmt = (v, s = "de") =>
  v == null ? "–" : Math.round(v).toLocaleString(LOCALE[s] ?? "de-CH");
/** Reine Zahlenspanne der Klasse, im Englischen mit Dezimalpunkt */
const zizLabel = (z, s = "de") =>
  s === "en" ? `${z}–${z + 0.5}` : `${z}–${String(z + 0.5).replace(".", ",")}`;
const zizKurz = (z, s = "de") => `${zizLabel(z, s)} ${uebersetze("ziKurz", s)}`;
const zizLabelLang = (z, s = "de") => `${zizLabel(z, s)} ${uebersetze("zimmer", s)}`;

const hasQuantiles = (q) =>
  !!q && q.UG != null && q.Q25 != null && q.M != null && q.Q75 != null && q.OG != null;

/** Sprachcode des Endpunkts: 1=Italienisch, 2=Französisch, 3=Deutsch, 4=Englisch */
const FPRE_SPRACHE = { it: 1, fr: 2, de: 3, en: 4 };

/**
 * Offizieller Ortschaftsname zu einem Ortschaftscode. Die Verzeichnisse stehen
 * am Ende der Datei; fehlt der Code, wird der eingegebene Ort verwendet.
 */
function objortName(objort) {
  return ortschaftEintrag(objort)?.ortsch ?? "";
}

/** Postleitzahl der Ortschaft laut Verzeichnis */
function objortPlz(objort) {
  return ortschaftEintrag(objort)?.plz ?? "";
}

/** Kennung einer Ortschaft: in der Schweiz der Ortschaftscode, in Deutschland die PLZ */
const ortKennung = (land, objort, plz) => {
  if (!istDE(land)) return objort || "";
  const amtlich = objortPlz(objort) || plz;
  return amtlich ? `PLZ: ${amtlich}` : "";
};

// ═══════════════════════════════════════════════════════════════════════════
// NORMALISIERUNG DER TOOL-ANTWORT
// ═══════════════════════════════════════════════════════════════════════════

const leer = () => ({ UG: null, Q25: null, M: null, Q75: null, OG: null });
const zahl = (v) => (typeof v === "number" && isFinite(v) ? v : null);

const toQ = (o) => {
  if (!o) return leer();
  if (Array.isArray(o)) {
    if (o.length < 5) return leer();
    return { UG: zahl(o[0]), Q25: zahl(o[1]), M: zahl(o[2]), Q75: zahl(o[3]), OG: zahl(o[4]) };
  }
  return { UG: zahl(o.UG), Q25: zahl(o.Q25), M: zahl(o.M), Q75: zahl(o.Q75), OG: zahl(o.OG) };
};

function normalizeSpektren(raw) {
  if (raw && raw.M2_N_TR_UG !== undefined) {
    const q = (p) => ({
      UG: zahl(raw[`${p}_UG`]), Q25: zahl(raw[`${p}_25`]), M: zahl(raw[`${p}_M`]),
      Q75: zahl(raw[`${p}_75`]), OG: zahl(raw[`${p}_OG`]),
    });
    return {
      meta: {
        MODVERSOUT: raw.MODVERSOUT ?? "", DATEN_JA: raw.DATEN_JA ?? null, DATEN_QUA: raw.DATEN_QUA ?? null,
        OBJORT: raw.OBJORT ?? "", NUTZ_VERW: raw.NUTZ_VERW ?? null, ZIZ_VERW: raw.ZIZ_VERW ?? null,
        WAEHRUNG: raw.WAEHRUNG ?? "CHF",
      },
      m2: { neubau: { tr: q("M2_N_TR"), an: q("M2_N_AN") }, altbau: { tr: q("M2_A_TR"), an: q("M2_A_AN") } },
      stk: { neubau: { tr: q("STK_N_TR"), an: q("STK_N_AN") }, altbau: { tr: q("STK_A_TR"), an: q("STK_A_AN") } },
    };
  }
  const grp = (g) => ({
    neubau: { tr: toQ(g?.neubau?.tr), an: toQ(g?.neubau?.an) },
    altbau: { tr: toQ(g?.altbau?.tr), an: toQ(g?.altbau?.an) },
  });
  return {
    meta: {
      MODVERSOUT: raw?.meta?.MODVERSOUT ?? "",
      DATEN_JA: raw?.meta?.DATEN_JA ?? null,
      DATEN_QUA: raw?.meta?.DATEN_QUA ?? null,
      OBJORT: raw?.meta?.OBJORT ?? "",
      NUTZ_VERW: raw?.meta?.NUTZ_VERW ?? null,
      ZIZ_VERW: raw?.meta?.ZIZ_VERW ?? null,
      WAEHRUNG: raw?.meta?.WAEHRUNG ?? "CHF",
    },
    m2: grp(raw?.m2),
    stk: grp(raw?.stk),
  };
}

const hatIrgendwas = (d) =>
  [d.m2.neubau.tr, d.m2.neubau.an, d.m2.altbau.tr, d.m2.altbau.an,
   d.stk.neubau.tr, d.stk.neubau.an, d.stk.altbau.tr, d.stk.altbau.an].some(hasQuantiles);

function holeQuantile(data, basis, kat, quelle) {
  if (!data) return leer();
  if (kat === "auto") {
    const n = data[basis].neubau[quelle];
    return hasQuantiles(n) ? n : data[basis].altbau[quelle];
  }
  return data[basis][kat][quelle];
}

// ═══════════════════════════════════════════════════════════════════════════
// DIREKTE AUSWERTUNG DER TOOL-ANTWORT
//
// Die Rohantwort des MCP-Tools liegt bereits in der API-Antwort. Wird sie
// direkt gelesen, muss das Modell die rund vierzig Werte nicht abtippen —
// das spart den grössten Teil der Wartezeit je Abruf.
// ═══════════════════════════════════════════════════════════════════════════

/** Sucht das Rohergebnis des MCP-Tools in den Inhaltsblöcken der Antwort */
function toolRohdaten(content) {
  for (const block of content || []) {
    if (block?.type !== "mcp_tool_result" || block.is_error) continue;
    const inhalt = block.content;
    if (Array.isArray(inhalt)) {
      for (const teil of inhalt) {
        if (typeof teil?.text !== "string") continue;
        try {
          const p = JSON.parse(teil.text);
          return p?.Result ?? p?.result ?? p;
        } catch {
          // kein JSON, nächsten Teil prüfen
        }
      }
    } else if (inhalt && typeof inhalt === "object") {
      return inhalt.Result ?? inhalt.result ?? inhalt;
    }
  }
  return null;
}

/**
 * Sammelt alle Blattwerte eines Objekts unter grossgeschriebenen Schlüsseln.
 * Die Antwort enthält unter `_legende` dieselben Feldnamen mit ihren
 * Beschreibungstexten; solche Blöcke werden übersprungen, und der zuerst
 * gefundene Wert gewinnt, damit kein Text eine Zahl überschreibt.
 */
function flachSammeln(obj, ziel = {}, tiefe = 0) {
  if (!obj || typeof obj !== "object" || tiefe > 4) return ziel;
  for (const [k, v] of Object.entries(obj)) {
    if (String(k).startsWith("_")) continue;
    if (v && typeof v === "object") { flachSammeln(v, ziel, tiefe + 1); continue; }
    const K = String(k).toUpperCase();
    if (ziel[K] === undefined) ziel[K] = v;
  }
  return ziel;
}

const zuZahl = (v) => {
  if (typeof v === "number") return isFinite(v) ? v : null;
  if (typeof v === "string") {
    const n = Number(v.replace(/['\s’]/g, "").replace(",", "."));
    return isFinite(n) ? n : null;
  }
  return null;
};

/**
 * Baut die Quantil-Struktur aus der Rohantwort. Gibt null zurück, wenn das
 * erwartete Feldschema nicht erkennbar ist — dann greift der Modellpfad.
 * Die Endungen der Quantilfelder werden in mehreren Schreibweisen akzeptiert.
 */
function spektrenAusRoh(roh) {
  if (!roh || typeof roh !== "object") return null;
  const f = flachSammeln(roh);

  /** Erste vorhandene Schreibweise einer Feldendung */
  const feld = (praefix, varianten) => {
    for (const v of varianten) {
      const wert = f[`${praefix}_${v}`];
      if (wert !== undefined && wert !== null) return zuZahl(wert);
    }
    return null;
  };
  const q = (p) => ({
    UG: feld(p, ["UG", "MIN", "U"]),
    Q25: feld(p, ["25", "Q25", "P25"]),
    M: feld(p, ["M", "MED", "MEDIAN", "50", "Q50"]),
    Q75: feld(p, ["75", "Q75", "P75"]),
    OG: feld(p, ["OG", "MAX", "O"]),
  });

  const gruppen = ["M2_N_TR", "M2_N_AN", "M2_A_TR", "M2_A_AN", "STK_N_TR", "STK_N_AN", "STK_A_TR", "STK_A_AN"];
  const werte = Object.fromEntries(gruppen.map((g) => [g, q(g)]));
  // Nur verwenden, wenn mindestens ein vollständiger Quantilsatz gelesen wurde
  if (!Object.values(werte).some(hasQuantiles)) return null;

  return {
    meta: {
      MODVERSOUT: f.MODVERSOUT ?? "", DATEN_JA: zuZahl(f.DATEN_JA), DATEN_QUA: zuZahl(f.DATEN_QUA),
      OBJORT: f.OBJORT ?? "", NUTZ_VERW: zuZahl(f.NUTZ_VERW), ZIZ_VERW: zuZahl(f.ZIZ_VERW),
      WAEHRUNG: f.WAEHRUNG ?? "CHF",
    },
    m2: { neubau: { tr: werte.M2_N_TR, an: werte.M2_N_AN }, altbau: { tr: werte.M2_A_TR, an: werte.M2_A_AN } },
    stk: { neubau: { tr: werte.STK_N_TR, an: werte.STK_N_AN }, altbau: { tr: werte.STK_A_TR, an: werte.STK_A_AN } },
  };
}

/** Arbeitet eine Liste mit begrenzter Gleichzeitigkeit ab, Reihenfolge bleibt erhalten */
async function parallel(items, grenze, fn) {
  const out = new Array(items.length);
  let naechsterIndex = 0;
  const arbeiter = async () => {
    for (;;) {
      const idx = naechsterIndex++;
      if (idx >= items.length) return;
      out[idx] = await fn(items[idx], idx);
    }
  };
  await Promise.all(Array.from({ length: Math.min(grenze, items.length) }, arbeiter));
  return out;
}

/** Wie viele Abrufe gleichzeitig laufen dürfen */
const GLEICHZEITIG = 3;
/** Wie oft ein durch Überlastung abgewiesener Aufruf wiederholt wird */
const API_VERSUCHE = 4;

const warte = (ms) => new Promise((r) => setTimeout(r, ms));

/** Kennzeichnet Antworten, die nach kurzem Warten erneut versucht werden sollen */
const wiederholbar = (status) => status === 429 || status === 529 || status >= 500;

/** Fehler, der nicht durch eine andere Proxyadresse behebbar ist */
const endgueltigerFehler = (nachricht) => {
  const e = new Error(nachricht);
  e.endgueltig = true;
  return e;
};

// ═══════════════════════════════════════════════════════════════════════════
// ACHSENSKALIERUNG
// ═══════════════════════════════════════════════════════════════════════════

function niceAxis(minV, maxV) {
  if (!isFinite(minV) || !isFinite(maxV) || maxV <= 0) return { lower: 0, upper: 1, step: 0.25 };
  const span = maxV - minV || maxV * 0.2;
  const abgehoben = minV > span * 0.6;
  let lower = abgehoben ? minV - span * 0.25 : 0;
  let upper = maxV + span * 0.1;
  const rough = (upper - lower) / 5;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const kandidaten = [1, 2, 2.5, 5, 10].map((c) => c * mag);
  const step = kandidaten.find((c) => c >= rough) ?? kandidaten[kandidaten.length - 1];
  lower = Math.max(0, Math.floor(lower / step) * step);
  upper = Math.ceil(upper / step) * step;
  return { lower, upper, step };
}

// ═══════════════════════════════════════════════════════════════════════════
// PDF-ERZEUGUNG (ohne externe Bibliothek)
// ═══════════════════════════════════════════════════════════════════════════

const latin1Bytes = (s) => {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
};

const dataUrlToBytes = (dataUrl) => {
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

function buildPdf(seiten) {
  const A4 = { w: 842, h: 595 };
  const RAND = 32;
  const chunks = [];
  let laenge = 0;
  const offsets = {};

  const push = (data) => {
    const bytes = typeof data === "string" ? latin1Bytes(data) : data;
    chunks.push(bytes);
    laenge += bytes.length;
  };
  const merke = (id) => { offsets[id] = laenge; };

  const anzahl = seiten.length;
  const gesamtObjekte = 2 + anzahl * 3;
  const kids = seiten.map((_, i) => `${3 + i * 3} 0 R`).join(" ");

  push("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
  merke(1);
  push("1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  merke(2);
  push(`2 0 obj\n<< /Type /Pages /Kids [${kids}] /Count ${anzahl} >>\nendobj\n`);

  seiten.forEach((s, i) => {
    const seiteId = 3 + i * 3;
    const inhaltId = seiteId + 1;
    const bildId = seiteId + 2;

    const skala = Math.min((A4.w - 2 * RAND) / s.w, (A4.h - 2 * RAND) / s.h, 1.6);
    const bw = s.w * skala;
    const bh = s.h * skala;
    const bx = (A4.w - bw) / 2;
    const by = (A4.h - bh) / 2;
    const inhalt = `q\n${bw.toFixed(2)} 0 0 ${bh.toFixed(2)} ${bx.toFixed(2)} ${by.toFixed(2)} cm\n/Im0 Do\nQ\n`;

    merke(seiteId);
    push(`${seiteId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] ` +
      `/Resources << /XObject << /Im0 ${bildId} 0 R >> >> /Contents ${inhaltId} 0 R >>\nendobj\n`);

    merke(inhaltId);
    push(`${inhaltId} 0 obj\n<< /Length ${inhalt.length} >>\nstream\n${inhalt}endstream\nendobj\n`);

    merke(bildId);
    push(`${bildId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${s.pxW} /Height ${s.pxH} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${s.jpeg.length} >>\nstream\n`);
    push(s.jpeg);
    push("\nendstream\nendobj\n");
  });

  const xrefStart = laenge;
  push(`xref\n0 ${gesamtObjekte + 1}\n`);
  push("0000000000 65535 f \n");
  for (let id = 1; id <= gesamtObjekte; id++) {
    push(`${String(offsets[id] ?? 0).padStart(10, "0")} 00000 n \n`);
  }
  push(`trailer\n<< /Size ${gesamtObjekte + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  return new Blob(chunks, { type: "application/pdf" });
}

async function chartAufCanvas({ svgEl, titel, untertitel, zusatzzeile, legende, fussnote }) {
  const svgW = Number(svgEl.getAttribute("width"));
  const svgH = Number(svgEl.getAttribute("height"));

  const clone = svgEl.cloneNode(true);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(svgW));
  clone.setAttribute("height", String(svgH));
  clone.setAttribute("style", "font-family: Helvetica, Arial, sans-serif");

  const serialisiert = new XMLSerializer().serializeToString(clone);
  const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(serialisiert);
  const img = await new Promise((res, rej) => {
    const bild = new Image();
    bild.onload = () => res(bild);
    bild.onerror = () => rej(new Error("Grafik konnte nicht gerendert werden."));
    bild.src = url;
  });

  const PAD = 28;
  const cssW = Math.max(svgW + PAD * 2, 560);
  const schrift = "Helvetica, Arial, sans-serif";

  const mess = document.createElement("canvas").getContext("2d");
  const umbruch = (text, groesse, gewicht, maxW) => {
    mess.font = `${gewicht} ${groesse}px ${schrift}`;
    const worte = String(text).split(" ");
    const zeilen = [];
    let aktuell = "";
    for (const w of worte) {
      const test = aktuell ? `${aktuell} ${w}` : w;
      if (mess.measureText(test).width > maxW && aktuell) { zeilen.push(aktuell); aktuell = w; }
      else aktuell = test;
    }
    if (aktuell) zeilen.push(aktuell);
    return zeilen;
  };

  const innenW = cssW - PAD * 2;
  const titelZeilen = umbruch(titel, 17, "bold", innenW);
  const untertitelZeilen = umbruch(untertitel, 13, "600", innenW);
  const zusatzZeilen = zusatzzeile ? umbruch(zusatzzeile, 11, "normal", innenW) : [];

  const titelH = titelZeilen.length * 22;
  const untertitelH = untertitelZeilen.length * 18;
  const zusatzH = zusatzZeilen.length * 15;
  const legendeH = 26;
  const fussH = fussnote ? 32 : 0;
  const cssH = PAD + titelH + untertitelH + zusatzH + 12 + svgH + 8 + legendeH + fussH + PAD * 0.6;

  const SKALA = 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(cssW * SKALA);
  canvas.height = Math.round(cssH * SKALA);
  const ctx = canvas.getContext("2d");
  ctx.scale(SKALA, SKALA);

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, cssW, cssH);

  let y = PAD + 4;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = COLORS.accent;
  ctx.font = `bold 17px ${schrift}`;
  for (const z of titelZeilen) { ctx.fillText(z, PAD, y + 13); y += 22; }

  ctx.fillStyle = COLORS.textPrimary;
  ctx.font = `600 13px ${schrift}`;
  for (const z of untertitelZeilen) { ctx.fillText(z, PAD, y + 11); y += 18; }

  if (zusatzZeilen.length) {
    ctx.fillStyle = COLORS.textSecondary;
    ctx.font = `11px ${schrift}`;
    for (const z of zusatzZeilen) { ctx.fillText(z, PAD, y + 10); y += 15; }
  }

  y += 12;
  ctx.drawImage(img, PAD, y, svgW, svgH);
  y += svgH + 8;

  let lx = PAD;
  const ly = y + 13;
  ctx.font = `12px ${schrift}`;
  for (const item of legende) {
    if (item.type === "line") {
      ctx.fillStyle = COLORS.median;
      ctx.fillRect(lx, ly - 5, 19, 3.2);
      lx += 26;
    } else {
      ctx.fillStyle = item.color;
      ctx.fillRect(lx, ly - 11, 13, 13);
      if (item.rand) { ctx.strokeStyle = COLORS.whisker; ctx.lineWidth = 1; ctx.strokeRect(lx + 0.5, ly - 10.5, 12, 12); }
      lx += 20;
    }
    ctx.fillStyle = COLORS.textSecondary;
    ctx.fillText(item.label, lx, ly);
    lx += ctx.measureText(item.label).width + 22;
  }
  y += legendeH;

  if (fussnote) {
    ctx.fillStyle = COLORS.textMuted;
    ctx.font = `10px ${schrift}`;
    const fz = umbruch(fussnote, 10, "normal", innenW);
    for (const z of fz.slice(0, 2)) { ctx.fillText(z, PAD, y + 10); y += 13; }
  }

  const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
  return { jpeg: dataUrlToBytes(dataUrl), pxW: canvas.width, pxH: canvas.height, w: cssW, h: cssH };
}

const dateiname = (basis, bezeichnung, endung) => {
  const sauber = String(bezeichnung || "Ortschaft").replace(/[^\wäöüÄÖÜéèà-]/g, "_").slice(0, 48);
  const d = new Date();
  const datum = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return `${basis}_${sauber}_${datum}.${endung}`;
};

// ═══════════════════════════════════════════════════════════════════════════
// BOXPLOT
// ═══════════════════════════════════════════════════════════════════════════

const BOX_MAX = 46;
const BOX_MIN = 11;
const INNER_GAP = 13;
const GROUP_GAP = 48;
const KAT_GAP = 76;

function SpektrenBoxplot({ groups, unit, sprache = "de" }) {
  const f = (v) => fmt(v, sprache);
  const containerRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);
  const [containerW, setContainerW] = useState(760);

  useEffect(() => {
    const obs = new ResizeObserver((entries) => {
      for (const e of entries) setContainerW(e.contentRect.width);
    });
    if (containerRef.current) obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, []);

  const visible = groups
    .map((g) => ({ ...g, boxes: g.boxes.filter((b) => hasQuantiles(b.d)) }))
    .filter((g) => g.boxes.length > 0);

  const nG = visible.length;
  const nBoxes = visible.reduce((s, g) => s + g.boxes.length, 0);
  const maxZeilen = Math.max(1, ...visible.map((g) => g.labelLines.length));
  const hatMarken = visible.some((g) => g.boxes.some((b) => b.marke));

  const alleWerte = visible.flatMap((g) => g.boxes.flatMap((b) => [b.d.UG, b.d.OG])).filter((v) => v != null);
  const { lower, upper, step } = niceAxis(
    alleWerte.length ? Math.min(...alleWerte) : 0,
    alleWerte.length ? Math.max(...alleWerte) : 0
  );

  const markenH = hatMarken ? 24 : 0;
  const zusatzUnten = (maxZeilen - 1) * 17 + markenH;
  const PAD = { top: 20, right: 24, bottom: 46 + zusatzUnten, left: 78 };

  const gaps = visible.map((g, i) => (i === 0 ? 0 : g.katBreak ? KAT_GAP : GROUP_GAP));
  const gapsSumme = gaps.reduce((a, b) => a + b, 0);
  const innerGaps = Math.max(nBoxes - nG, 0) * INNER_GAP;

  const verfuegbar = Math.max(containerW, 320) - PAD.left - PAD.right;
  const idealBoxen = nBoxes * BOX_MAX;
  const boxW = idealBoxen + gapsSumme + innerGaps <= verfuegbar
    ? BOX_MAX
    : Math.max(BOX_MIN, (verfuegbar - gapsSumme - innerGaps) / Math.max(nBoxes, 1));

  const inhaltBreite = nBoxes * boxW + gapsSumme + innerGaps;
  const plotW = Math.min(verfuegbar, inhaltBreite + 24);
  const W = plotW + PAD.left + PAD.right;
  const basisH = nBoxes <= 2 ? 300 : nBoxes <= 6 ? 340 : 380;
  const H = basisH + zusatzUnten;
  const plotH = H - PAD.top - PAD.bottom;

  const y = (val) => PAD.top + plotH - ((val - lower) / (upper - lower)) * plotH;

  const yTicks = [];
  for (let v = lower; v <= upper + step * 0.001; v += step) yTicks.push(v);

  const gruppenBreiten = visible.map((g) => g.boxes.length * boxW + (g.boxes.length - 1) * INNER_GAP);
  const startX = PAD.left + (plotW - inhaltBreite) / 2;

  const positionen = [];
  let cursor = startX;
  for (let i = 0; i < visible.length; i++) {
    cursor += gaps[i];
    positionen.push({ start: cursor, breite: gruppenBreiten[i] });
    cursor += gruppenBreiten[i];
  }

  const showTip = (e, label, values) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setTooltip({ x: e.clientX - rect.left, y: e.clientY - rect.top, label, values });
  };

  if (nG === 0) {
    return (
      <div ref={containerRef} style={{ padding: "28px 0", textAlign: "center", color: COLORS.textMuted, fontSize: 12, border: `1px dashed ${COLORS.border}`, borderRadius: 8 }}>
        {uebersetze("keineWerteAuswahlKurz", sprache)}
      </div>
    );
  }

  const capW = Math.min(11, boxW * 0.42);
  const bandW = boxW + Math.min(14, boxW * 0.34);
  const achsenY = PAD.top + plotH;
  const markenY = achsenY + 16;
  const labelY = achsenY + (hatMarken ? 44 : 20);

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%" }}>
      <svg width={W} height={H} style={{ fontFamily: "inherit", display: "block" }}>
        {yTicks.map((v, i) => (
          <g key={i}>
            <line x1={PAD.left} y1={y(v)} x2={PAD.left + plotW} y2={y(v)} stroke={COLORS.grid} strokeWidth={1} />
            <text x={PAD.left - 12} y={y(v) + 4} textAnchor="end" fontSize={11} fill={COLORS.textMuted}>{f(v)}</text>
          </g>
        ))}
        <line x1={PAD.left} y1={y(lower)} x2={PAD.left + plotW} y2={y(lower)} stroke={COLORS.border} strokeWidth={1} />

        {positionen.slice(1).map((p, i) => {
          const idx = i + 1;
          const stark = visible[idx].katBreak;
          return (
            <line key={`sep-${idx}`}
              x1={p.start - gaps[idx] / 2} y1={PAD.top}
              x2={p.start - gaps[idx] / 2} y2={achsenY}
              stroke={stark ? COLORS.whisker : COLORS.border}
              strokeWidth={1}
              strokeDasharray={stark ? undefined : "4 4"} />
          );
        })}

        {visible.map((g, gi) => {
          const pos = positionen[gi];
          const gcx = pos.start + pos.breite / 2;
          return (
            <g key={g.key}>
              {g.boxes.map((b, bi) => {
                const cx = pos.start + bi * (boxW + INNER_GAP) + boxW / 2;
                const d = b.d;
                const x1 = cx - boxW / 2;
                const x2 = cx + boxW / 2;
                const tip = `${g.labelLines.join(" ")} — ${b.label}`;
                return (
                  <g key={b.key}>
                    <rect x={cx - bandW / 2} y={y(d.OG)} width={bandW} height={Math.max(y(d.UG) - y(d.OG), 0)}
                      fill={COLORS.whiskerBand} rx={3} opacity={0.6} />
                    <line x1={cx} y1={y(d.OG)} x2={cx} y2={y(d.Q75)} stroke={COLORS.whisker} strokeWidth={1.5} />
                    <line x1={cx} y1={y(d.Q25)} x2={cx} y2={y(d.UG)} stroke={COLORS.whisker} strokeWidth={1.5} />
                    <line x1={cx - capW} y1={y(d.OG)} x2={cx + capW} y2={y(d.OG)} stroke={COLORS.whisker} strokeWidth={1.5} />
                    <line x1={cx - capW} y1={y(d.UG)} x2={cx + capW} y2={y(d.UG)} stroke={COLORS.whisker} strokeWidth={1.5} />
                    <rect x={x1} y={y(d.Q75)} width={boxW} height={Math.max(y(d.Q25) - y(d.Q75), 1)}
                      fill={b.color} rx={4} opacity={0.9} style={{ cursor: "pointer" }}
                      onMouseEnter={(e) => showTip(e, tip, d)}
                      onMouseMove={(e) => showTip(e, tip, d)}
                      onMouseLeave={() => setTooltip(null)} />
                    <line x1={x1 - 4} y1={y(d.M)} x2={x2 + 4} y2={y(d.M)}
                      stroke={COLORS.median} strokeWidth={3.2} strokeLinecap="round" />
                    {b.marke && (
                      <g>
                        <circle cx={cx} cy={markenY} r={8.5} fill="#fff" stroke={COLORS.akzentHell} strokeWidth={1.2} />
                        <text x={cx} y={markenY + 3.5} textAnchor="middle" fontSize={10} fontWeight={700} fill={COLORS.accent}>
                          {b.marke}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
              <text x={gcx} y={labelY} textAnchor="middle" fontSize={12.5} fill={COLORS.textPrimary}>
                {g.labelLines.map((zeile, li) => (
                  <tspan key={li} x={gcx} dy={li === 0 ? 0 : 17} fontWeight={li === 0 ? 700 : 600}>
                    {zeile}
                  </tspan>
                ))}
              </text>
            </g>
          );
        })}
      </svg>

      {tooltip && (
        <div style={{
          position: "absolute", left: Math.min(tooltip.x + 16, Math.max(W - 250, 0)), top: Math.max(tooltip.y - 20, 0),
          background: "#fff", border: `1px solid ${COLORS.border}`, borderRadius: 10,
          padding: "13px 17px", boxShadow: "0 8px 32px rgba(15,40,70,0.14)",
          fontSize: 12, lineHeight: 1.75, pointerEvents: "none", zIndex: 100, minWidth: 214,
        }}>
          <div style={{ fontWeight: 700, color: COLORS.accent, marginBottom: 6, fontSize: 12.5 }}>{tooltip.label}</div>
          <div style={{ display: "grid", gridTemplateColumns: "auto auto", gap: "2px 18px" }}>
            <span style={{ color: COLORS.textMuted }}>{uebersetze("obergrenze", sprache)}</span><span style={{ fontWeight: 600 }}>{f(tooltip.values.OG)} {unit}</span>
            <span style={{ color: COLORS.textMuted }}>{uebersetze("q75", sprache)}</span><span style={{ fontWeight: 600 }}>{f(tooltip.values.Q75)} {unit}</span>
            <span style={{ color: COLORS.median, fontWeight: 700 }}>▬ {uebersetze("median", sprache)}</span><span style={{ fontWeight: 700, color: COLORS.median }}>{f(tooltip.values.M)} {unit}</span>
            <span style={{ color: COLORS.textMuted }}>{uebersetze("q25", sprache)}</span><span style={{ fontWeight: 600 }}>{f(tooltip.values.Q25)} {unit}</span>
            <span style={{ color: COLORS.textMuted }}>{uebersetze("untergrenze", sprache)}</span><span style={{ fontWeight: 600 }}>{f(tooltip.values.UG)} {unit}</span>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// LEGENDEN
// ═══════════════════════════════════════════════════════════════════════════

function legendeAusQuellen(quellen, s) {
  return [
    { key: "band", type: "rect", color: COLORS.whiskerBand, rand: true, label: uebersetze("teuerGuenstig", s) },
    ...quellen.map((q) => ({ key: q, type: "rect", color: BOXFARBEN[q], label: quelleLabel(q, s) })),
    { key: "median", type: "line", color: COLORS.median, label: uebersetze("median", s) },
  ];
}

function ChartLegend({ items }) {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 22px", padding: "10px 0 2px" }}>
      {items.map((s) => (
        <div key={s.key} style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, color: COLORS.textSecondary }}>
          {s.type === "line"
            ? <div style={{ width: 19, height: 3.2, background: COLORS.median, borderRadius: 2 }} />
            : <div style={{ width: 15, height: 15, background: s.color, borderRadius: 3, border: s.rand ? `1px solid ${COLORS.whisker}` : "none" }} />}
          <span>{s.label}</span>
        </div>
      ))}
    </div>
  );
}

function Marke({ nummer, klein }) {
  const d = klein ? 16 : 19;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", justifyContent: "center",
      width: d, height: d, borderRadius: "50%", border: `1.2px solid ${COLORS.akzentHell}`,
      color: COLORS.accent, fontSize: klein ? 9.5 : 10.5, fontWeight: 700, background: "#fff", flexShrink: 0,
    }}>{nummer}</span>
  );
}

/** Ortsschlüssel: steht unmittelbar unter dem Untertitel jeder Grafik */
function OrtsSchluessel({ orte }) {
  if (!orte || orte.length < 2) return null;
  return (
    <div style={{
      display: "flex", flexWrap: "wrap", gap: "6px 16px", margin: "0 0 10px 0",
      padding: "7px 11px", background: "#f6f8fb", border: `1px solid ${COLORS.linie}`, borderRadius: 8,
    }}>
      {orte.map((o) => (
        <span key={o.nummer} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11.5, color: COLORS.textSecondary }}>
          <Marke nummer={o.nummer} klein />
          <span style={{ fontWeight: 600, color: COLORS.textPrimary }}>{o.name}</span>
          {o.kennung && <span style={{ color: COLORS.textMuted }}>{o.kennung}</span>}
        </span>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// AUSWAHL-LOGIK
// ═══════════════════════════════════════════════════════════════════════════

const katsFuer = (nutz, filter) => {
  if (!istWohnen(nutz)) return ["auto"];
  return filter.bau === "beide" ? ["neubau", "altbau"] : [filter.bau];
};

const quellenAus = (filter, land) => {
  if (istDE(land)) return ["an"];
  return filter.daten === "beide" ? ["tr", "an"] : [filter.daten];
};

const basenFuer = (nutz, filter, land) => {
  const wohnen = istWohnen(nutz);
  const w = waehrung(land);
  const out = [];
  if (!wohnen || filter.preis === "m2" || filter.preis === "beide") out.push({ key: "m2", label: `${w}/m²`, unit: `${w}/m²` });
  if (wohnen && (filter.preis === "stk" || filter.preis === "beide")) out.push({ key: "stk", label: w, unit: w });
  return out;
};

const datenZusatz = (daten, land, s) =>
  istDE(land) || daten === "beide" ? "" : uebersetze("nurQuelle", s, { q: quelleLabel(daten, s) });
const bauZusatz = (bau, wohnen, land, s) =>
  !wohnen || bau === "beide" ? "" : uebersetze("nurKat", s, { k: katLabel(bau, land, s) });

// ═══════════════════════════════════════════════════════════════════════════
// CHART-HÜLLE MIT EXPORT-METADATEN
// ═══════════════════════════════════════════════════════════════════════════

function ChartMitTitel({ titel, untertitel, zusatzzeile, orteSchluessel, groups, unit, legende, fussnote, sprache }) {
  return (
    <div
      data-chart="1"
      data-chart-titel={titel}
      data-chart-untertitel={untertitel}
      data-chart-zusatz={zusatzzeile || ""}
      data-chart-legende={JSON.stringify(legende)}
      data-chart-fussnote={fussnote || ""}
    >
      <h3 style={{ fontSize: 13.5, fontWeight: 700, color: COLORS.textPrimary, margin: "0 0 8px 0" }}>
        {untertitel}
      </h3>
      <OrtsSchluessel orte={orteSchluessel} />
      <SpektrenBoxplot groups={groups} unit={unit} sprache={sprache} />
      <ChartLegend items={legende} />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// ERGEBNISBLOCK PRO NUTZUNG
// ═══════════════════════════════════════════════════════════════════════════

function NutzungsBlock({ nutz, eintraege, orte, filter, land, sprache }) {
  const ni = nutzInfo(nutz);
  const kurz = nutzShort(nutz, land);
  const wohnen = ni.wohnen;
  const mehrere = orte.length > 1;

  const kats = katsFuer(nutz, filter);
  const quellen = quellenAus(filter, land);
  const basen = basenFuer(nutz, filter, land);
  const katImLabel = wohnen && kats.length > 1;

  const index = useMemo(() => {
    const m = new Map();
    for (const e of eintraege) m.set(`${e.ortIdx}|${e.ziz}`, e);
    return m;
  }, [eintraege]);

  const zizListe = useMemo(() => {
    if (!wohnen) return [ZIZ_PLATZHALTER];
    return [...new Set(eintraege.map((e) => e.ziz))].sort((a, b) => a - b);
  }, [eintraege, wohnen]);

  const meta = eintraege[0]?.data?.meta ?? {};

  const orteMitKennung = orte.map((o, i) => {
    const treffer = eintraege.find((e) => e.ortIdx === o.idx);
    const objort = treffer?.data?.meta?.OBJORT;
    const kennung = ortKennung(land, objort, o.zipCode);
    // Der offizielle Ortschaftsname geht der Eingabe vor
    return { ...o, nummer: i + 1, kennung, name: objortName(objort) || o.name };
  });
  const ortText = (o) => (o?.kennung ? `${o.name} (${o.kennung})` : o?.name ?? "");
  const ortListe = orteMitKennung.map((o) => `${mehrere ? `${o.nummer} ` : ""}${ortText(o)}`).join(" · ");

  const blockTitel = mehrere
    ? uebersetze("titelVergleich", sprache, {
        wert: wertArt(nutz, sprache, "klein"), plural: nutzPlural(nutz, land, sprache),
      })
    : uebersetze("titelEinzel", sprache, {
        wert: wertArt(nutz, sprache, "klein"), plural: nutzPlural(nutz, land, sprache),
        ort: ortText(orteMitKennung[0]),
      });
  const zusatzzeile = mehrere ? uebersetze("ortschaftenListe", sprache) + ortListe : "";

  const zusatz = `${bauZusatz(filter.bau, wohnen, land, sprache)}${datenZusatz(filter.daten, land, sprache)}`;
  const legende = legendeAusQuellen(quellen, sprache);

  const fussnote = [
    uebersetze("fussKurz", sprache),
    uebersetze("fussBaujahr", sprache, { k: katLabel("altbau", land, sprache) }),
    uebersetze("fussOrtschaft", sprache),
    uebersetze("quelle", sprache),
  ].join(" ");

  /** Einzelort: Gruppen aus Baukategorie und Zimmerzahlklasse, Boxen nach Datenbasis */
  const chartsEinzel = () => {
    const ortIdx = orte[0].idx;
    return basen.map((b) => {
      const gs = [];
      kats.forEach((kat, ki) => {
        zizListe.forEach((z, zi) => {
          const e = index.get(`${ortIdx}|${z}`);
          let zeile2 = null;
          if (wohnen) {
            zeile2 = katImLabel
              ? `${katLabel(kat, land, sprache)}: ${zizLabel(z, sprache)}`
              : zizLabel(z, sprache);
          }
          gs.push({
            key: `${kat}-${z}`,
            labelLines: zeile2 ? [kurz, zeile2] : [kurz],
            katBreak: ki > 0 && zi === 0,
            boxes: quellen.map((q) => ({
              key: `${kat}-${z}-${q}`,
              label: quelleLabel(q, sprache),
              color: BOXFARBEN[q],
              d: holeQuantile(e?.data, b.key, kat, q),
            })),
          });
        });
      });
      return {
        key: `einzel-${b.key}`,
        untertitel: uebersetze("untertitel", sprache, { wert: wertBasis(nutz, b.key, sprache), basis: b.label }) + zusatz,
        unit: b.unit,
        groups: gs,
      };
    });
  };

  /** Ortsvergleich: je Zimmerzahlklasse eine Grafik, Ortschaften nebeneinander */
  const chartsVergleich = () => {
    const out = [];
    for (const z of zizListe) {
      for (const b of basen) {
        const gs = [];
        kats.forEach((kat, ki) => {
          quellen.forEach((q, qi) => {
            const zeilen = [kat === "auto" ? kurz : katLabel(kat, land, sprache)];
            if (quellen.length > 1) zeilen.push(quelleKurz(q, sprache));
            gs.push({
              key: `${z}-${kat}-${q}`,
              labelLines: zeilen,
              katBreak: ki > 0 && qi === 0,
              boxes: orteMitKennung.map((o) => ({
                key: `${z}-${kat}-${q}-${o.idx}`,
                label: `${o.nummer} ${o.name}`,
                color: BOXFARBEN[q],
                marke: String(o.nummer),
                d: holeQuantile(index.get(`${o.idx}|${z}`)?.data, b.key, kat, q),
              })),
            });
          });
        });
        const zizTeil = wohnen ? ` · ${zizLabelLang(z, sprache)}` : "";
        out.push({
          key: `vgl-${z}-${b.key}`,
          untertitel: uebersetze("untertitel", sprache, { wert: wertBasis(nutz, b.key, sprache), basis: b.label }) + zizTeil + zusatz,
          unit: b.unit,
          groups: gs,
        });
      }
    }
    return out;
  };

  const charts = useMemo(
    () => (mehrere ? chartsVergleich() : chartsEinzel())
      .filter((c) => c.groups.some((g) => g.boxes.some((bx) => hasQuantiles(bx.d)))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mehrere, index, zizListe, filter.bau, filter.preis, filter.daten, land, nutz, orte, sprache]
  );

  return (
    <div style={{
      background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12,
      padding: "22px 26px", marginBottom: 18, boxShadow: "0 1px 2px rgba(15,40,70,0.04)",
    }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
        <h2 style={{ fontSize: 17, fontWeight: 800, color: COLORS.accent, margin: 0, letterSpacing: "-0.015em" }}>
          {blockTitel}
        </h2>
        <div style={{ fontSize: 11, color: COLORS.textMuted, textAlign: "right", flexShrink: 0 }}>
          {meta.DATEN_QUA != null && meta.DATEN_JA != null
            ? uebersetze("datenstand", sprache, { q: meta.DATEN_QUA, j: meta.DATEN_JA })
            : uebersetze("datenstandLeer", sprache)}
          {meta.MODVERSOUT ? <><br /><span style={{ fontSize: 10 }}>{meta.MODVERSOUT}</span></> : null}
        </div>
      </div>

      <div style={{ marginTop: 18 }}>
        {charts.length === 0 && (
          <div style={{ padding: "32px 0", textAlign: "center", color: COLORS.textMuted, fontSize: 13 }}>
            {uebersetze("keineWerteAuswahl", sprache)}
          </div>
        )}

        {charts.map((c, i) => (
          <div key={c.key} style={{
            paddingTop: i === 0 ? 0 : 18,
            borderTop: i === 0 ? "none" : `1px solid ${COLORS.linie}`,
            marginTop: i === 0 ? 0 : 18,
          }}>
            <ChartMitTitel
              titel={blockTitel}
              untertitel={c.untertitel}
              zusatzzeile={zusatzzeile}
              orteSchluessel={mehrere ? orteMitKennung : null}
              groups={c.groups}
              unit={c.unit}
              legende={legende}
              fussnote={fussnote}
              sprache={sprache}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// ROHDATEN
// ═══════════════════════════════════════════════════════════════════════════

function rohdatenZeilen(eintraege, filter, orte, land, sprache) {
  const quellen = quellenAus(filter, land);
  const ortInfo = (idx) => orte.find((o) => o.idx === idx);
  const out = [];
  for (const e of eintraege) {
    if (e.status !== "ok") continue;
    const ni = nutzInfo(e.nutz);
    const meta = e.data.meta;
    const o = ortInfo(e.ortIdx);
    const kats = katsFuer(e.nutz, filter);
    const basen = basenFuer(e.nutz, filter, land);

    for (const b of basen) {
      for (const kat of kats) {
        for (const q of quellen) {
          const d = holeQuantile(e.data, b.key, kat, q);
          if (!hasQuantiles(d)) continue;
          out.push({
            id: `${e.id}-${b.key}-${kat}-${q}`,
            ortIdx: e.ortIdx,
            ortNummer: orte.findIndex((x) => x.idx === e.ortIdx) + 1,
            ortschaft: objortName(meta.OBJORT) || o?.name || "",
            kennung: ortKennung(land, meta.OBJORT, o?.zipCode),
            datenstand: meta.DATEN_QUA != null && meta.DATEN_JA != null
              ? uebersetze("datenstand", sprache, { q: meta.DATEN_QUA, j: meta.DATEN_JA }).replace(/^[^:]*:\s*/, "")
              : "",
            modell: meta.MODVERSOUT || "",
            nutzungKurz: nutzShort(e.nutz, land),
            nutzungLang: nutzName(e.nutz, land, sprache),
            ziz: ni.wohnen ? zizLabelLang(e.ziz, sprache) : "–",
            basis: b.label,
            kategorie: kat === "auto" ? "–" : katLabel(kat, land, sprache),
            quelle: quelleLabel(q, sprache),
            d,
          });
        }
      }
    }
  }
  return out;
}

function RohdatenTabelle({ zeilen, onExcel, mehrere, sprache }) {
  const [offen, setOffen] = useState(false);
  if (zeilen.length === 0) return null;

  const thS = { padding: "9px 10px", borderBottom: `2px solid ${COLORS.border}`, fontWeight: 700, color: COLORS.textSecondary, fontSize: 11, whiteSpace: "nowrap" };
  const tdS = { padding: "6px 10px", textAlign: "right", color: COLORS.textPrimary, borderBottom: `1px solid ${COLORS.linie}`, fontSize: 12, whiteSpace: "nowrap" };
  const tdL = { ...tdS, textAlign: "left" };

  const kopf = [
    ...(mehrere ? [uebersetze("spOrtschaft", sprache)] : []),
    uebersetze("spNutzung", sprache),
    uebersetze("spZimmerzahl", sprache),
    uebersetze("preisbasis", sprache),
    uebersetze("baukategorie", sprache),
    uebersetze("datenbasis", sprache),
    uebersetze("untergrenze", sprache),
    uebersetze("q25", sprache),
    uebersetze("median", sprache),
    uebersetze("q75", sprache),
    uebersetze("obergrenze", sprache),
  ];
  const textSpalten = mehrere ? 6 : 5;

  return (
    <div style={{
      background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12,
      padding: "2px 26px 14px", marginBottom: 20, boxShadow: "0 1px 2px rgba(15,40,70,0.04)",
    }}>
      <button onClick={() => setOffen(!offen)} style={{
        width: "100%", padding: "16px 0", border: "none", background: "transparent",
        display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer",
        fontSize: 13.5, fontWeight: 700, color: COLORS.accent,
      }}>
        <span>
          {uebersetze(offen ? "rohdatenAus" : "rohdatenAn", sprache)}{" "}
          <span style={{ color: COLORS.textMuted, fontWeight: 500 }}>
            {uebersetze("zeilenN", sprache, { n: zeilen.length })}
          </span>
        </span>
        <span style={{ transform: offen ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s", color: COLORS.textSecondary }}>▼</span>
      </button>
      {offen && (
        <>
          <div style={{ overflowX: "auto", marginTop: 2 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
              <thead>
                <tr>{kopf.map((h, i) => <th key={h + i} style={{ ...thS, textAlign: i < textSpalten ? "left" : "right" }}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {zeilen.map((z, i) => (
                  <tr key={z.id} style={{ background: i % 2 === 0 ? "#f8fafc" : "#fff" }}>
                    {mehrere && (
                      <td style={{ ...tdL, fontWeight: 600 }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <Marke nummer={z.ortNummer} klein />
                          {z.ortschaft}
                        </span>
                      </td>
                    )}
                    <td style={{ ...tdL, fontWeight: 600 }}>{z.nutzungKurz}</td>
                    <td style={tdL}>{z.ziz}</td>
                    <td style={tdL}>{z.basis}</td>
                    <td style={tdL}>{z.kategorie}</td>
                    <td style={tdL}>{z.quelle}</td>
                    <td style={tdS}>{fmt(z.d.UG, sprache)}</td>
                    <td style={tdS}>{fmt(z.d.Q25, sprache)}</td>
                    <td style={{ ...tdS, fontWeight: 700 }}>{fmt(z.d.M, sprache)}</td>
                    <td style={tdS}>{fmt(z.d.Q75, sprache)}</td>
                    <td style={tdS}>{fmt(z.d.OG, sprache)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button onClick={onExcel} style={{
            marginTop: 14, padding: "8px 16px", borderRadius: 7, fontSize: 12, fontWeight: 600,
            border: `1px solid ${COLORS.border}`, background: "#fff", color: COLORS.accent, cursor: "pointer",
          }}>{uebersetze("tabelleExcel", sprache)}</button>
        </>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// GESTALTUNGS-BAUSTEINE
// ═══════════════════════════════════════════════════════════════════════════

function FpreLogo({ groesse = 30 }) {
  return (
    <svg width={groesse} height={groesse} viewBox="0 0 100 100" aria-label="FPRE" role="img">
      <text x="0" y="43" fontFamily="'DM Sans', Helvetica, Arial, sans-serif" fontSize="50" fontWeight="800" letterSpacing="-2" fill="#000">FP</text>
      <text x="0" y="96" fontFamily="'DM Sans', Helvetica, Arial, sans-serif" fontSize="50" fontWeight="800" letterSpacing="-2" fill="#000">RE</text>
    </svg>
  );
}

const labelS = { display: "block", fontSize: 12, fontWeight: 600, color: COLORS.textSecondary, marginBottom: 6 };
const labelPflichtS = { ...labelS, color: COLORS.pflicht };

/** Feldbeschriftung; Pflichtfelder stehen in Gold mit Stern */
function Feldlabel({ text, pflicht }) {
  return (
    <label style={pflicht ? labelPflichtS : labelS}>
      {text}{pflicht ? " *" : ""}
    </label>
  );
}
const inputS = {
  width: "100%", padding: "9px 11px", borderRadius: 7, border: `1px solid ${COLORS.border}`,
  fontSize: 13.5, color: COLORS.textPrimary, background: "#fff", outline: "none", boxSizing: "border-box",
  fontFamily: "inherit",
};

function Karte({ nummer, titel, untertitel, pflicht, children }) {
  return (
    <div style={{
      background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12,
      padding: "20px 26px 24px", marginBottom: 16, boxShadow: "0 1px 2px rgba(15,40,70,0.04)",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 11, marginBottom: untertitel ? 4 : 18 }}>
        <span style={{
          width: 24, height: 24, borderRadius: "50%", background: COLORS.badge, color: COLORS.accent,
          fontSize: 12, fontWeight: 700, display: "inline-flex", alignItems: "center", justifyContent: "center",
        }}>{nummer}</span>
        <h2 style={{ fontSize: 15.5, fontWeight: 700, color: COLORS.accent, margin: 0 }}>
          {titel}{pflicht && <span style={{ color: COLORS.pflicht, marginLeft: 4 }}>*</span>}
        </h2>
      </div>
      {untertitel && (
        <div style={{ fontSize: 12, color: COLORS.textMuted, margin: "0 0 18px 35px" }}>{untertitel}</div>
      )}
      {children}
    </div>
  );
}

function Kontrollkasten({ checked, onChange, label, hinweis }) {
  return (
    <label style={{
      display: "flex", alignItems: "center", gap: 9, fontSize: 13.5,
      color: COLORS.textPrimary, cursor: "pointer", padding: "5px 0",
    }}>
      <input type="checkbox" checked={checked} onChange={onChange}
        style={{ width: 15, height: 15, accentColor: COLORS.accent, cursor: "pointer", margin: 0 }} />
      <span>{label}</span>
      {hinweis && <span style={{ fontSize: 11.5, color: COLORS.textMuted }}>{hinweis}</span>}
    </label>
  );
}

/**
 * Blendet unter dem Postleitzahlfeld einen Vorschlag ein, sobald der Ortsname
 * im Ortschaftsverzeichnis eindeutig zugeordnet werden kann und die
 * Postleitzahl noch fehlt. Die Zuordnung erfolgt lokal, ohne Abfrage.
 */
/** Unscheinbares Symbol, das die Felder für Strasse und Nummer ein- und ausblendet */
function AdressSchalter({ offen, umschalten, titel }) {
  return (
    <button type="button" onClick={umschalten} title={titel} aria-label={titel} aria-pressed={offen}
      style={{
        width: 24, height: 24, padding: 0, borderRadius: 6, cursor: "pointer",
        border: `1px solid ${offen ? COLORS.akzentHell : "transparent"}`,
        background: offen ? COLORS.badge : "transparent",
        color: offen ? COLORS.accent : COLORS.textMuted,
        display: "inline-flex", alignItems: "center", justifyContent: "center",
      }}>
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
    </button>
  );
}

function PlzVorschlag({ city, zipCode, land, sprache, uebernehmen }) {
  const vorschlag = useMemo(() => plzVorschlag(city, land), [city, land]);
  const sichtbar = vorschlag && !(zipCode || "").trim();
  // Die Zeile wird immer gestellt, damit das Raster beim Tippen nicht springt
  return (
    <div style={{ height: 20, marginTop: 5, display: "flex", alignItems: "center" }}>
      {sichtbar && (
        <button type="button" onClick={() => uebernehmen(vorschlag)} title={uebersetze("vorschlagUebernehmen", sprache)}
          style={{
            display: "inline-flex", alignItems: "center", gap: 5,
            padding: "2px 8px", borderRadius: 999,
            border: `1px solid ${COLORS.vorschlagRand}`, background: COLORS.vorschlagFlaeche,
            fontFamily: "inherit", fontSize: 11.5, fontWeight: 600, lineHeight: 1.4,
            color: COLORS.vorschlag, cursor: "pointer",
          }}>
          {uebersetze("vorschlagPlz", sprache, { plz: vorschlag })}
        </button>
      )}
    </div>
  );
}

function Segment({ wert, setWert, optionen, deaktiviert }) {
  return (
    <div style={{
      display: "inline-flex", border: `1px solid ${COLORS.border}`, borderRadius: 8,
      overflow: "hidden", background: "#fff", opacity: deaktiviert ? 0.5 : 1,
    }}>
      {optionen.map((o, i) => (
        <button key={o.value} type="button" disabled={deaktiviert}
          onClick={() => setWert(o.value)} style={{
            padding: "8px 15px", fontSize: 12.5, fontWeight: 600, border: "none",
            cursor: deaktiviert ? "not-allowed" : "pointer",
            borderLeft: i === 0 ? "none" : `1px solid ${COLORS.border}`,
            background: wert === o.value ? COLORS.accent : "transparent",
            color: wert === o.value ? "#fff" : COLORS.textSecondary,
            fontFamily: "inherit",
          }}>{o.label}</button>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// HAUPTKOMPONENTE
// ═══════════════════════════════════════════════════════════════════════════

const LEERE_ORTE = [
  { zipCode: "", city: "", street: "", number: "" },
  { zipCode: "", city: "", street: "", number: "" },
  { zipCode: "", city: "", street: "", number: "" },
];

export default function FprePreisspektren() {
  const [orteEingabe, setOrteEingabe] = useState(LEERE_ORTE);
  const [land, setLand] = useState(1);
  const [sprache, setSprache] = useState("de");
  const [vergleichAktiv, setVergleichAktiv] = useState(false);
  const [adresseOffen, setAdresseOffen] = useState(false);

  const [nutzungen, setNutzungen] = useState([]);
  const [zimmerzahlen, setZimmerzahlen] = useState([]);
  const [filter, setFilter] = useState({ bau: "beide", preis: "beide", daten: "beide" });

  const [eintraege, setEintraege] = useState([]);
  const [abgerufeneOrte, setAbgerufeneOrte] = useState([]);
  const [abgerufenesLand, setAbgerufenesLand] = useState(1);
  const [laeuft, setLaeuft] = useState(false);
  const [phase, setPhase] = useState("");
  const [fortschritt, setFortschritt] = useState({ fertig: 0, total: 0 });
  const [formFehler, setFormFehler] = useState(null);
  const [exportFehler, setExportFehler] = useState(null);
  const [pdfLaeuft, setPdfLaeuft] = useState(false);

  /** Ergebnisse je Ortschaft und Kombination, damit Wiederholungen sofort erscheinen */
  const datenCache = useRef(new Map());
  /** "direkt": Werte aus der Rohantwort lesen, "modell": Modell formatiert nach */
  const parseModus = useRef("direkt");
  const ergebnisseRef = useRef(null);

  useEffect(() => {
    const id = "dm-sans-font";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(link);
  }, []);

  /** In Deutschland liegen nur Inseratedaten vor */
  useEffect(() => {
    if (istDE(land)) setFilter((f) => (f.daten === "an" ? f : { ...f, daten: "an" }));
  }, [land]);

  const t = (key, werte) => uebersetze(key, sprache, werte);
  const deutschland = istDE(land);
  const w = waehrung(land);
  const hatWohnnutzung = nutzungen.some(istWohnen);

  const aktiveOrte = useMemo(() => {
    const grenze = vergleichAktiv ? MAX_ORTE : 1;
    return orteEingabe
      .slice(0, grenze)
      .map((o, idx) => ({
        idx, zipCode: o.zipCode.trim(), city: o.city.trim(),
        // Strasse und Nummer wirken nur, solange das Adressfeld geöffnet ist
        street: adresseOffen ? (o.street || "").trim() : "",
        number: adresseOffen ? (o.number || "").trim() : "",
      }))
      .filter((o) => o.zipCode && o.city)
      .map((o) => ({ ...o, name: o.city }));
  }, [orteEingabe, vergleichAktiv, adresseOffen]);

  const kombisProOrt = useMemo(() => {
    const out = [];
    for (const n of [...nutzungen].sort((a, b) => a - b)) {
      if (istWohnen(n)) {
        for (const z of [...zimmerzahlen].sort((a, b) => a - b)) out.push({ nutz: n, ziz: z });
      } else {
        out.push({ nutz: n, ziz: ZIZ_PLATZHALTER });
      }
    }
    return out;
  }, [nutzungen, zimmerzahlen]);

  const anzahlAbfragen = Math.max(aktiveOrte.length, 1) * kombisProOrt.length;

  const setOrtFeld = (idx, feld, wert) =>
    setOrteEingabe((prev) => prev.map((o, i) => (i === idx ? { ...o, [feld]: wert } : o)));

  const toggle = (liste, wert, setter) =>
    setter(liste.includes(wert) ? liste.filter((v) => v !== wert) : [...liste, wert].sort((a, b) => a - b));

  const vergleichUmschalten = () => {
    if (vergleichAktiv) {
      setVergleichAktiv(false);
      setOrteEingabe((prev) => [prev[0], ...LEERE_ORTE.slice(1)]);
    } else {
      setVergleichAktiv(true);
    }
  };

  const validiere = () => {
    const erste = orteEingabe[0];
    if (!erste.zipCode.trim() || !erste.city.trim()) return t("fehlerOrt1");
    if (vergleichAktiv) {
      for (let i = 1; i < MAX_ORTE; i++) {
        const o = orteEingabe[i];
        const teilweise = (o.zipCode.trim() && !o.city.trim()) || (!o.zipCode.trim() && o.city.trim());
        if (teilweise) return t("fehlerOrtN", { n: i + 1 });
      }
    }
    if (nutzungen.length === 0) return t("fehlerNutzung");
    if (hatWohnnutzung && zimmerzahlen.length === 0) return t("fehlerZiz");
    return null;
  };

  /**
   * Ruft die API auf. Wird der Aufruf wegen Überlastung abgewiesen (429) oder
   * scheitert er serverseitig, wird nach einer wachsenden Wartezeit erneut
   * versucht, statt den Fehler sofort als Datenlücke zu melden.
   */
  const frageModell = async (prompt, tools) => {
    const body = { model: "claude-sonnet-4-6", max_tokens: 1000, messages: [{ role: "user", content: prompt }] };
    if (tools?.mcp) body.mcp_servers = [{ type: "url", url: "https://mcp.fpre.ch", name: "fpre-tools" }];
    if (tools?.suche) body.tools = [{ type: "web_search_20250305", name: "web_search" }];

    let letzterStatus = 0;
    for (let versuch = 0; versuch < API_VERSUCHE; versuch++) {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });

      if (res.ok) {
        const json = await res.json();
        const content = json.content || [];
        const text = content.filter((c) => c.type === "text").map((c) => c.text).join("\n").trim();
        return { text, content };
      }

      letzterStatus = res.status;
      if (!wiederholbar(res.status) || versuch === API_VERSUCHE - 1) break;

      // Wartezeit aus dem Antwortkopf übernehmen, sonst verdoppeln
      const kopf = Number(res.headers.get("retry-after"));
      const pause = isFinite(kopf) && kopf > 0
        ? Math.min(kopf * 1000, 15000)
        : Math.min(800 * 2 ** versuch, 8000) + Math.random() * 400;
      await warte(pause);
    }

    throw new Error(
      wiederholbar(letzterStatus)
        ? uebersetze("dienstUeberlastet", sprache)
        : uebersetze("dienstFehler", sprache, { s: letzterStatus })
    );
  };

  const parseJson = (text) => {
    const bereinigt = text.replace(/```json/gi, "").replace(/```/g, "").trim();
    const start = bereinigt.indexOf("{");
    const ende = bereinigt.lastIndexOf("}");
    if (start === -1 || ende === -1) throw new Error(uebersetze("keinJson", sprache));
    return JSON.parse(bereinigt.slice(start, ende + 1));
  };

  /**
   * Ein einzelner Abruf. PLZ und Ort genügen dem Endpunkt, Strasse und
   * Hausnummer entfallen. Die Werte werden direkt aus der Rohantwort gelesen;
   * nur falls deren Schema unerwartet abweicht, formatiert das Modell nach.
   */
  const holeSpektren = useCallback(async (o, kombi) => {
    // Strasse und Nummer nur senden, wenn sie erfasst wurden
    const adresse = o.street
      ? `street="${o.street}", number="${o.number || ""}", `
      : "";
    const kopf = `Rufe das FPRE-Tool "spektren" genau einmal auf mit diesen Parametern:
${adresse}zipCode="${o.zipCode}", city="${o.city}", land=${land}, nutz=${kombi.nutz}, ziz=${kombi.ziz}, sprache=${FPRE_SPRACHE[sprache] ?? 3}` +
      (o.street ? "" : `
Setze street und number nicht, Postleitzahl und Ort genügen.`);

    const jsonAnweisung = `

Gib danach AUSSCHLIESSLICH ein JSON-Objekt aus. Kein Markdown, keine Code-Fences, kein erklärender Text. Struktur exakt so:

{"meta":{"MODVERSOUT":"","DATEN_JA":0,"DATEN_QUA":0,"OBJORT":"","NUTZ_VERW":0,"ZIZ_VERW":0,"WAEHRUNG":"CHF"},"m2":{"neubau":{"tr":[UG,Q25,Median,Q75,OG],"an":[UG,Q25,Median,Q75,OG]},"altbau":{"tr":[...],"an":[...]}},"stk":{"neubau":{"tr":[...],"an":[...]},"altbau":{"tr":[...],"an":[...]}}}

Zuordnung der Felder aus der Tool-Antwort:
- M2_* = Quadratmeterpreise, STK_* = Stückpreise je Objekt
- _N_ = Neubau, _A_ = Altbau; _TR_ = Transaktionsdaten, _AN_ = Angebotsdaten
- Reihenfolge im Array: _UG, _25, _M, _75, _OG
- OBJORT vollständig übernehmen, zum Beispiel "CH-10-000053"
- Den Block _legende ignorieren, er enthält nur Beschreibungstexte

Alle Werte als reine Zahlen. Nicht gelieferte Werte als null. Fehlt eine ganze Gruppe, setze [null,null,null,null,null].
Falls das Tool einen Fehler meldet, gib stattdessen {"error":"kurze Fehlermeldung"} aus.`;

    const direktModus = parseModus.current === "direkt";
    const prompt = direktModus
      ? `${kopf}\n\nDer Toolaufruf ist zwingend. Antworte erst nach dem Aufruf und dann ausschliesslich mit dem Wort OK. Gib keine Zahlen und keine Zusammenfassung aus.`
      : kopf + jsonAnweisung;

    const { text, content } = await frageModell(prompt, { mcp: true });

    // Rohantwort des Tools auswerten
    const roh = spektrenAusRoh(toolRohdaten(content));
    if (roh) {
      parseModus.current = "direkt";
      if (!hatIrgendwas(roh)) throw endgueltigerFehler(uebersetze("keineWerte", sprache));
      return roh;
    }

    // Schema unerwartet: einmalig und dauerhaft auf den Modellpfad wechseln
    if (direktModus) {
      parseModus.current = "modell";
      return holeSpektren(o, kombi);
    }

    const parsed = parseJson(text);
    if (parsed.error) throw new Error(String(parsed.error));
    const data = normalizeSpektren(parsed);
    if (!hatIrgendwas(data)) throw endgueltigerFehler(uebersetze("keineWerte", sprache));
    return data;
  }, [land, sprache]);

  const abrufen = async () => {
    const fehler = validiere();
    setFormFehler(fehler);
    if (fehler) return;

    const orte = aktiveOrte;
    const aufgaben = [];
    for (const o of orte) {
      for (const k of kombisProOrt) {
        aufgaben.push({ o, k, id: `${o.idx}-${k.nutz}-${k.ziz}` });
      }
    }

    setLaeuft(true);
    setExportFehler(null);
    setPhase(t("phaseAbruf"));
    setFortschritt({ fertig: 0, total: aufgaben.length });
    setEintraege([]);
    setAbgerufeneOrte(orte);
    setAbgerufenesLand(land);

    const ergebnisse = new Array(aufgaben.length);
    let fertig = 0;

    await parallel(aufgaben, GLEICHZEITIG, async (a, idx) => {
      const grund = { id: a.id, ortIdx: a.o.idx, nutz: a.k.nutz, ziz: a.k.ziz };
      const cacheKey = `${land}|${a.o.zipCode}|${a.o.city}|${a.o.street}|${a.o.number}|${a.k.nutz}|${a.k.ziz}`;

      let eintrag;
      if (datenCache.current.has(cacheKey)) {
        eintrag = { ...grund, status: "ok", data: datenCache.current.get(cacheKey), error: null };
      } else {
        try {
          const data = await holeSpektren(a.o, a.k);
          datenCache.current.set(cacheKey, data);
          eintrag = { ...grund, status: "ok", data, error: null };
        } catch (err) {
          eintrag = {
            ...grund, status: "fehler", data: null,
            error: err instanceof Error ? err.message : String(err),
          };
        }
      }

      ergebnisse[idx] = eintrag;
      fertig++;
      setEintraege(ergebnisse.filter(Boolean));
      setFortschritt({ fertig, total: aufgaben.length });
      return eintrag;
    });

    setPhase("");
    setLaeuft(false);
  };

  const leeren = () => {
    setEintraege([]);
    setFortschritt({ fertig: 0, total: 0 });
    setFormFehler(null);
    setExportFehler(null);
  };

  const erfolgreiche = eintraege.filter((e) => e.status === "ok");
  const fehlgeschlagene = eintraege.filter((e) => e.status === "fehler");

  const orteMitErgebnis = useMemo(
    () => abgerufeneOrte.filter((o) => erfolgreiche.some((e) => e.ortIdx === o.idx)),
    [abgerufeneOrte, erfolgreiche]
  );
  const mehrere = orteMitErgebnis.length > 1;
  const ergebnisHatWohnen = erfolgreiche.some((e) => istWohnen(e.nutz));

  const nachNutzung = useMemo(() => {
    const map = new Map();
    for (const e of erfolgreiche) {
      if (!map.has(e.nutz)) map.set(e.nutz, []);
      map.get(e.nutz).push(e);
    }
    for (const liste of map.values()) liste.sort((a, b) => a.ziz - b.ziz || a.ortIdx - b.ortIdx);
    return [...map.entries()].sort((a, b) => a[0] - b[0]);
  }, [erfolgreiche]);

  const zeilen = useMemo(
    () => rohdatenZeilen(erfolgreiche, filter, orteMitErgebnis, abgerufenesLand, sprache),
    [erfolgreiche, filter, orteMitErgebnis, abgerufenesLand, sprache]
  );

  const exportBezeichnung = orteMitErgebnis.map((o) => o.name).join("-") || "Ortschaft";

  // ─── EXCEL ───
  const exportExcel = () => {
    setExportFehler(null);
    try {
      const wA = waehrung(abgerufenesLand);
      const kennungSpalte = istDE(abgerufenesLand) ? t("plz") : t("spOrtschaftscode");
      const kopf = [t("spOrtschaft"), kennungSpalte, t("spNutzung"), t("spNutzungKurz"), t("spZimmerzahl"),
        t("preisbasis"), t("baukategorie"), t("datenbasis"), t("untergrenze"), t("q25"), t("median"),
        t("q75"), t("obergrenze"), t("spDatenstand"), t("spModell")];
      const daten = zeilen.map((z) => [
        z.ortschaft, z.kennung.replace(/^PLZ:\s*/, ""), z.nutzungLang, z.nutzungKurz, z.ziz, z.basis,
        z.kategorie, z.quelle, z.d.UG, z.d.Q25, z.d.M, z.d.Q75, z.d.OG, z.datenstand, z.modell,
      ]);
      const ws = XLSX.utils.aoa_to_sheet([kopf, ...daten]);
      ws["!cols"] = [{ wch: 18 }, { wch: 15 }, { wch: 24 }, { wch: 10 }, { wch: 14 }, { wch: 11 },
        { wch: 13 }, { wch: 18 }, { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 13 }, { wch: 13 },
        { wch: 18 }, { wch: 14 }];
      ws["!freeze"] = { xSplit: 0, ySplit: 1 };

      const ortZeilen = orteMitErgebnis.map((o, i) => {
        const treffer = zeilen.find((z) => z.ortIdx === o.idx);
        return [t("ortschaftN", { n: i + 1 }), `${o.zipCode} ${o.name}${treffer?.kennung ? ` (${treffer.kennung})` : ""}`];
      });

      const angaben = [
        [t(mehrere ? "excelTitelVergleich" : "excelTitelEinzel")],
        [],
        ...ortZeilen,
        [t("markt"), t(istDE(abgerufenesLand) ? "deutschland" : "schweiz")],
        [t("waehrungLabel"), wA],
        [t("spDatenstand"), zeilen[0]?.datenstand || ""],
        [t("spModell"), zeilen[0]?.modell || ""],
        [],
        [t("baukategorie"), ergebnisHatWohnen
          ? (filter.bau === "beide"
              ? t("neubau") + t("und") + katLabel("altbau", abgerufenesLand, sprache)
              : katLabel(filter.bau, abgerufenesLand, sprache)) + t("nurWohn")
          : t("keineUnterscheidung")],
        [t("preisbasis"), ergebnisHatWohnen
          ? (filter.preis === "beide"
              ? `${wA}/m²` + t("und") + stueckLabel(abgerufenesLand, sprache)
              : filter.preis === "m2" ? `${wA}/m²` : stueckLabel(abgerufenesLand, sprache)) + t("nurWohn")
          : `${wA}/m²`],
        [t("datenbasis"), istDE(abgerufenesLand)
          ? t("nurInserateExcel")
          : filter.daten === "beide"
            ? quelleLabel("tr", sprache) + t("und") + quelleLabel("an", sprache)
            : quelleLabel(filter.daten, sprache)],
        [],
        [t("anmerkungLabel"), t("fussAnmerkung")],
        ["", t("fussBaujahr", { k: katLabel("altbau", abgerufenesLand, sprache) }) + " " + t("fussOrtschaft")],
        ["", t("fussGewerbe", { g: gewerbeText(abgerufenesLand, sprache, "klein") })],
        [t("quelleLabel"), "IMBAS Fahrländer Partner"],
        [t("erstelltAm"), new Date().toLocaleString(LOCALE[sprache] ?? "de-CH")],
      ];
      const wsA = XLSX.utils.aoa_to_sheet(angaben);
      wsA["!cols"] = [{ wch: 18 }, { wch: 92 }];

      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, t("blattRohdaten"));
      XLSX.utils.book_append_sheet(wb, wsA, t("blattAngaben"));
      XLSX.writeFile(wb, dateiname(t("dateiBasis"), exportBezeichnung, "xlsx"));
    } catch (err) {
      setExportFehler(t("excelFehler") + (err instanceof Error ? err.message : String(err)));
    }
  };

  // ─── PDF ───
  const exportPdf = async () => {
    setExportFehler(null);
    setPdfLaeuft(true);
    try {
      const container = ergebnisseRef.current;
      if (!container) throw new Error(t("keineGrafiken"));
      const bloecke = [...container.querySelectorAll("[data-chart]")];
      if (bloecke.length === 0) throw new Error(t("keineGrafiken"));

      const seiten = (await Promise.all(bloecke.map(async (block) => {
        const svgEl = block.querySelector("svg");
        if (!svgEl) return null;
        let legende = [];
        try { legende = JSON.parse(block.getAttribute("data-chart-legende") || "[]"); } catch { legende = []; }
        return chartAufCanvas({
          svgEl,
          titel: block.getAttribute("data-chart-titel") || "",
          untertitel: block.getAttribute("data-chart-untertitel") || "",
          zusatzzeile: block.getAttribute("data-chart-zusatz") || "",
          legende,
          fussnote: block.getAttribute("data-chart-fussnote") || "",
        });
      }))).filter(Boolean);
      if (seiten.length === 0) throw new Error(t("keineGrafiken"));

      const blob = buildPdf(seiten);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = dateiname(t("dateiBasis"), exportBezeichnung, "pdf");
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      setExportFehler(t("pdfFehler") + (err instanceof Error ? err.message : String(err)));
    } finally {
      setPdfLaeuft(false);
    }
  };

  const aktionButton = {
    padding: "8px 16px", borderRadius: 7, fontSize: 12.5, fontWeight: 600,
    border: `1px solid ${COLORS.border}`, background: "#fff", color: COLORS.accent,
    cursor: "pointer", fontFamily: "inherit",
  };

  const ortName = (idx) => abgerufeneOrte.find((o) => o.idx === idx)?.name ?? `Ortschaft ${idx + 1}`;

  let nr = 0;
  const naechste = () => ++nr;

  return (
    <div style={{ fontFamily: "'DM Sans', sans-serif", background: COLORS.seite, minHeight: "100vh" }}>

      {/* ─── KOPFLEISTE ─── */}
      {/* Die Leiste läuft über die volle Breite, ihr Inhalt bündig zur Inhaltsspalte */}
      <div style={{ background: COLORS.kopf, borderBottom: `1px solid ${COLORS.border}` }}>
        <div style={{
          maxWidth: 900, margin: "0 auto", padding: "13px 20px",
          display: "flex", alignItems: "center", gap: 16,
        }}>
          <FpreLogo groesse={28} />
          <span style={{ fontSize: 14.5, fontWeight: 700, color: COLORS.accent }}>{t("appName")}</span>
          <span style={{ fontSize: 13, color: COLORS.textMuted, marginLeft: 8 }}>
            {t(deutschland ? "marktDE" : "marktCH")}
          </span>
          <select
            aria-label={t("spracheLabel")}
            value={sprache}
            onChange={(e) => setSprache(e.target.value)}
            style={{
              marginLeft: "auto", padding: "6px 10px", borderRadius: 7,
              border: `1px solid ${COLORS.border}`, background: "#fff",
              fontSize: 12.5, fontWeight: 600, color: COLORS.textSecondary,
              fontFamily: "inherit", cursor: "pointer",
            }}>
            {SPRACHEN.map((sp) => <option key={sp.code} value={sp.code}>{sp.label}</option>)}
          </select>
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "28px 20px 48px" }}>

        <div style={{ marginBottom: 22 }}>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: COLORS.accent, margin: "0 0 5px 0", letterSpacing: "-0.02em" }}>
            {t("seitenTitel")}
          </h1>
          <div style={{ fontSize: 13, color: COLORS.textSecondary }}>
            {t("seitenUnter")}
          </div>
        </div>

        {/* ─── STANDORT ─── */}
        <Karte nummer={naechste()} titel={t("standort")} untertitel={t("standortUnter")}>
          {adresseOffen && (
            <div style={{ display: "grid", gridTemplateColumns: "3.2fr 1.3fr", gap: 14, maxWidth: 520, marginBottom: 14 }}>
              <div>
                <Feldlabel text={t("strasse")} />
                <input style={inputS} placeholder={t("strasse")} value={orteEingabe[0].street}
                  onChange={(e) => setOrtFeld(0, "street", e.target.value)} />
              </div>
              <div>
                <Feldlabel text={t("hausnummer")} />
                <input style={inputS} placeholder={t("hausnummer")} value={orteEingabe[0].number}
                  onChange={(e) => setOrtFeld(0, "number", e.target.value)} />
              </div>
            </div>
          )}

          <div style={{ display: "grid", gridTemplateColumns: "1fr 2.2fr 1.3fr", gap: 14, alignItems: "start" }}>
            <div>
              <Feldlabel text={t("plz")} pflicht />
              <input style={inputS} placeholder={deutschland ? "10115" : "5000"} value={orteEingabe[0].zipCode}
                onChange={(e) => setOrtFeld(0, "zipCode", e.target.value)} />
              <PlzVorschlag city={orteEingabe[0].city} zipCode={orteEingabe[0].zipCode}
                land={land} sprache={sprache}
                uebernehmen={(plz) => setOrtFeld(0, "zipCode", plz)} />
            </div>
            <div>
              <Feldlabel text={t("ort")} pflicht />
              <input style={inputS} placeholder={deutschland ? "Berlin" : "Aarau"} value={orteEingabe[0].city}
                onChange={(e) => setOrtFeld(0, "city", e.target.value)} />
            </div>
            <div>
              <Feldlabel text={t("land")} />
              <select style={inputS} value={land} onChange={(e) => setLand(+e.target.value)}>
                <option value={1}>{t("schweiz")}</option>
                <option value={2}>{t("deutschland")}</option>
              </select>
            </div>
          </div>

          {vergleichAktiv && (
            <div style={{ marginTop: 10, display: "grid", gap: 4 }}>
              {[1, 2].map((i) => (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "1fr 2.2fr 1.3fr", gap: 14, alignItems: "start" }}>
                  {adresseOffen && (
                    <div style={{ gridColumn: "1 / 3", display: "grid", gridTemplateColumns: "3.2fr 1.3fr", gap: 14, marginBottom: 2 }}>
                      <input style={inputS} placeholder={t("strasse")} value={orteEingabe[i].street}
                        onChange={(e) => setOrtFeld(i, "street", e.target.value)} />
                      <input style={inputS} placeholder={t("hausnummer")} value={orteEingabe[i].number}
                        onChange={(e) => setOrtFeld(i, "number", e.target.value)} />
                    </div>
                  )}
                  <div>
                    <input style={inputS} placeholder={t("plz")} value={orteEingabe[i].zipCode}
                      onChange={(e) => setOrtFeld(i, "zipCode", e.target.value)} />
                    <PlzVorschlag city={orteEingabe[i].city} zipCode={orteEingabe[i].zipCode}
                      land={land} sprache={sprache}
                      uebernehmen={(plz) => setOrtFeld(i, "zipCode", plz)} />
                  </div>
                  <div>
                    <input style={inputS} placeholder={t("ortschaftN", { n: i + 1 })} value={orteEingabe[i].city}
                      onChange={(e) => setOrtFeld(i, "city", e.target.value)} />
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: COLORS.textMuted, height: 38 }}>
                    <Marke nummer={i + 1} klein />
                    {t("ortschaftN", { n: i + 1 })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
            <button type="button" onClick={vergleichUmschalten} style={{
              padding: "8px 15px", borderRadius: 7, fontSize: 12.5, fontWeight: 600,
              border: `1px dashed ${vergleichAktiv ? COLORS.border : COLORS.akzentHell}`,
              background: "transparent", color: vergleichAktiv ? COLORS.textSecondary : COLORS.akzentHell,
              cursor: "pointer", fontFamily: "inherit",
            }}>
              {t(vergleichAktiv ? "vergleichAus" : "vergleichAn")}
            </button>
            <AdressSchalter offen={adresseOffen} umschalten={() => setAdresseOffen((v) => !v)} titel={t("adresseTitel")} />
          </div>

        </Karte>

        {/* ─── NUTZUNGEN ─── */}
        <Karte nummer={naechste()} titel={t("nutzungen")} untertitel={t("nutzungenUnter")} pflicht>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0 32px" }}>
            {Object.keys(NUTZ_MAP).map((k) => {
              const code = +k;
              return (
                <Kontrollkasten key={k} checked={nutzungen.includes(code)}
                  onChange={() => toggle(nutzungen, code, setNutzungen)}
                  label={nutzName(code, land, sprache)}
                  hinweis={nutzShort(code, land)} />
              );
            })}
          </div>
        </Karte>

        {/* ─── ZIMMERZAHLKLASSEN ─── */}
        {hatWohnnutzung && (
          <Karte nummer={naechste()} titel={t("zimmerklassen")} untertitel={t("zimmerklassenUnter")}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "0 24px" }}>
              {ZIZ_OPTIONS.map((z) => (
                <Kontrollkasten key={z} checked={zimmerzahlen.includes(z)}
                  onChange={() => toggle(zimmerzahlen, z, setZimmerzahlen)}
                  label={zizKurz(z, sprache)} />
              ))}
            </div>
            <div style={{ fontSize: 11.5, color: COLORS.textMuted, marginTop: 10 }}>
              {t(aktiveOrte.length > 1 ? "hinweisVergleich" : "hinweisEinzel")}
            </div>
          </Karte>
        )}

        {/* ─── DARSTELLUNG ─── */}
        {/* Ohne Wohnnutzung bleiben in Deutschland keine Optionen übrig */}
        {(hatWohnnutzung || !deutschland) && (
        <Karte nummer={naechste()} titel={t("darstellung")} untertitel={t("darstellungUnter")}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "20px 36px" }}>
            {hatWohnnutzung && (
              <div>
                <Feldlabel text={t("baukategorie")} />
                <Segment wert={filter.bau} setWert={(v) => setFilter((f) => ({ ...f, bau: v }))}
                  optionen={[
                    { value: "neubau", label: t("neubau") },
                    { value: "altbau", label: katLabel("altbau", land, sprache) },
                    { value: "beide", label: t("beide") },
                  ]} />
              </div>
            )}
            {hatWohnnutzung && (
              <div>
                <Feldlabel text={t("preisbasis")} />
                <Segment wert={filter.preis} setWert={(v) => setFilter((f) => ({ ...f, preis: v }))}
                  optionen={[
                    { value: "m2", label: `${w}/m²` },
                    { value: "stk", label: stueckLabel(land, sprache) },
                    { value: "beide", label: t("beide") },
                  ]} />
              </div>
            )}
            {/* Datenbasis entfällt in Deutschland, da dort nur Inseratedaten vorliegen */}
            {!deutschland && (
              <div>
                <Feldlabel text={t("datenbasis")} />
                <Segment wert={filter.daten}
                  setWert={(v) => setFilter((f) => ({ ...f, daten: v }))}
                  optionen={[
                    { value: "tr", label: t("transaktionen") },
                    { value: "an", label: t("inserate") },
                    { value: "beide", label: t("beide") },
                  ]} />
              </div>
            )}
          </div>
          <div style={{ fontSize: 11.5, color: COLORS.textMuted, marginTop: 14 }}>
            {t(hatWohnnutzung ? "hinweisWohn" : "hinweisOhneWohn", { G: gewerbeText(land, sprache, "gross"), w })}
            {deutschland && t("nurInserateDE")}
          </div>
        </Karte>
        )}

        {/* ─── ABRUF ─── */}
        <div style={{
          background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12,
          padding: "18px 26px", marginBottom: 20, boxShadow: "0 1px 2px rgba(15,40,70,0.04)",
        }}>
          {formFehler && (
            <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, padding: "10px 14px", marginBottom: 14, fontSize: 12.5, color: "#b91c1c" }}>
              {formFehler}
            </div>
          )}
          <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
            <button onClick={abrufen} disabled={laeuft} style={{
              padding: "11px 24px", borderRadius: 8, border: "none", fontWeight: 700, fontSize: 13.5,
              background: laeuft ? COLORS.textMuted : COLORS.accent, color: "#fff",
              cursor: laeuft ? "wait" : "pointer", fontFamily: "inherit",
            }}>
              {t(laeuft ? "laeuft" : "abrufen")}
            </button>
            <span style={{ fontSize: 12.5, color: COLORS.textSecondary }}>
              {anzahlAbfragen === 1 ? t("abfrageEine") : t("abfragenN", { n: anzahlAbfragen })}
              {aktiveOrte.length > 1 ? ` · ${t("ortschaftenN", { n: aktiveOrte.length })}` : ""}
            </span>
            {eintraege.length > 0 && !laeuft && (
              <button onClick={leeren} style={{ ...aktionButton, marginLeft: "auto", color: COLORS.textSecondary }}>
                {t("leeren")}
              </button>
            )}
          </div>
        </div>

        {/* ─── LADEZUSTAND ─── */}
        {laeuft && (
          <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: "16px 26px", marginBottom: 20 }}>
            <div style={{ fontSize: 12.5, fontWeight: 600, color: COLORS.textSecondary, marginBottom: 10 }}>
              {phase} {fortschritt.total > 0 ? t("vonN", { a: fortschritt.fertig, b: fortschritt.total }) : ""}
            </div>
            <div style={{ height: 5, background: COLORS.seite, borderRadius: 999, overflow: "hidden" }}>
              <div style={{
                height: "100%", width: `${fortschritt.total ? (fortschritt.fertig / fortschritt.total) * 100 : 6}%`,
                background: COLORS.akzentHell, borderRadius: 999, transition: "width 0.3s",
              }} />
            </div>
          </div>
        )}

        {/* ─── FEHLER ─── */}
        {fehlgeschlagene.length > 0 && (
          <div style={{ background: "#fff7ed", border: "1px solid #fed7aa", borderRadius: 12, padding: "14px 22px", marginBottom: 20 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: "#9a3412", marginBottom: 6 }}>
              {t("ohneErgebnis", { a: fehlgeschlagene.length, b: eintraege.length })}
            </div>
            {fehlgeschlagene.map((e) => (
              <div key={e.id} style={{ fontSize: 11.5, color: "#9a3412", lineHeight: 1.7 }}>
                {ortName(e.ortIdx)} · {nutzShort(e.nutz, abgerufenesLand)}
                {istWohnen(e.nutz) ? ` · ${zizLabelLang(e.ziz, sprache)}` : ""} — {e.error}
              </div>
            ))}
          </div>
        )}

        {/* ─── EXPORT ─── */}
        {erfolgreiche.length > 0 && (
          <div style={{
            display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
            background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12,
            padding: "13px 22px", marginBottom: 18, boxShadow: "0 1px 2px rgba(15,40,70,0.04)",
          }}>
            <span style={{ fontSize: 12.5, fontWeight: 700, color: COLORS.accent, marginRight: 4 }}>{t("herunterladen")}</span>
            <button onClick={exportPdf} disabled={pdfLaeuft} style={{ ...aktionButton, cursor: pdfLaeuft ? "wait" : "pointer" }}>
              {t(pdfLaeuft ? "pdfLaeuft" : "pdfBtn")}
            </button>
            <button onClick={exportExcel} style={aktionButton}>{t("excelBtn")}</button>
            <span style={{ fontSize: 11, color: COLORS.textMuted, marginLeft: "auto" }}>
              {t("exportHinweis")}
            </span>
          </div>
        )}

        {exportFehler && (
          <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "10px 16px", marginBottom: 18, fontSize: 12.5, color: "#b91c1c" }}>
            {exportFehler}
          </div>
        )}

        {/* ─── ERGEBNISSE ─── */}
        <div ref={ergebnisseRef}>
          {nachNutzung.map(([nutz, liste]) => (
            <NutzungsBlock key={nutz} nutz={nutz} eintraege={liste} orte={orteMitErgebnis}
              filter={filter} land={abgerufenesLand} sprache={sprache} />
          ))}
        </div>

        {/* ─── ROHDATEN ─── */}
        {erfolgreiche.length > 0 && (
          <>
            <RohdatenTabelle zeilen={zeilen} onExcel={exportExcel} mehrere={mehrere} sprache={sprache} />
            <div style={{ fontSize: 11, color: COLORS.textMuted, lineHeight: 1.75, padding: "0 4px" }}>
              {t("fussAnmerkung")}{" "}
              {t("fussBaujahr", { k: katLabel("altbau", abgerufenesLand, sprache) })}{" "}
              {t("fussGewerbe", { g: gewerbeText(abgerufenesLand, sprache, "klein") })}{" "}
              {t("fussOrtschaft")}<br />
              {t("quelle")}
            </div>
          </>
        )}

        {/* ─── LEERZUSTAND ─── */}
        {eintraege.length === 0 && !laeuft && (
          <div style={{
            background: COLORS.panel, border: `1px dashed ${COLORS.border}`, borderRadius: 12,
            padding: "52px 24px", textAlign: "center", color: COLORS.textMuted, fontSize: 13,
          }}>
            {t("leerzustand")}
          </div>
        )}
      </div>
    </div>
  );
}


// ═══════════════════════════════════════════════════════════════════════════
// ORTSCHAFTSVERZEICHNIS
//
// Je Zeile: Ortschaftscode ohne Länderpräfix, Ortschaftsname und Postleitzahl.
// In der Schweiz folgt ein vierter Eintrag nur dort, wo der Name der
// Postleitzahl vom Ortschaftsnamen ohne Klammerzusatz abweicht. In Deutschland
// ist der im Namen geführte Zusatz "(PLZ: …)" entfernt, da die Postleitzahl
// ohnehin als Kennung erscheint. Die Präfixe beider Länder überschneiden sich,
// deshalb sind es zwei getrennte Verzeichnisse.
// ═══════════════════════════════════════════════════════════════════════════

const ORTSCHAFT_CH_ROH = `22-000232|Lausanne|1000
22-000065|Chailly-Sur-Lausanne (Lausanne)|1000
22-000298|Montblesson (Lausanne)|1000
22-000445|Vers-Chez-Les-Blanc (Lausanne)|1000
22-000062|Centre-Ville (Lausanne)|1000
22-000315|Mousquines-Bellevue (Lausanne)|1000
22-000392|Sauvabelin (Lausanne)|1000
22-000394|Sébeillon-Malley (Lausanne)|1000
22-000438|Vallon-Béthusy (Lausanne)|1000
22-000444|Vernand (Lausanne)|1000
22-000469|Vinet-Pontaise (Lausanne)|1000
22-000175|Florimont-Chissiez (Lausanne)|1003
22-000282|Maupas-Valency (Lausanne)|1004
22-000021|Beaulieu-Grey-Boisy (Lausanne)|1005
22-000037|Borde-Bellevaux (Lausanne)|1005
22-000300|Montchoisi (Lausanne)|1006
22-000304|Montoie-Bourdonette (Lausanne)|1006
22-000309|Montriond-Cour (Lausanne)|1006
22-000403|Sous-Gare-Ouchy (Lausanne)|1006
22-000211|Jouxtens-Mézery|1008
22-000363|Prilly|1008
22-000366|Pully|1009
22-000388|Sallaz-Vennes-Séchaud (Lausanne)|1010
22-000039|Bossons-Blécherette (Lausanne)|1018
22-000368|Renens|1020
22-000083|Chavannes-près-Renens|1022
22-000125|Crissier|1023
22-000152|Ecublens|1024
22-000415|Saint-Sulpice|1025|St-Sulpice
22-000138|Denges|1026
22-000147|Echandens|1026
22-000265|Lonay|1027
22-000361|Préverenges|1028
22-000462|Villars-Sainte-Croix|1029|Villars-Ste-Croix
22-000056|Bussigny|1030|Bussigny-près-Lausanne
22-000284|Mex|1031
22-000377|Romanel-sur-Lausanne|1032
22-000093|Cheseaux-sur-Lausanne|1033
22-000044|Boussens|1034
22-000043|Bournens|1035
22-000420|Sullens|1036
22-000163|Etagnières|1037
22-000026|Bercher|1038
22-000146|Echallens|1040
22-000404|Saint-Barthélemy|1040|St-Barthélemy
22-000028|Bettens|1041
22-000032|Bioley-Orjulaz (Assens)|1041
22-000040|Bottens|1041
22-000042|Boulens|1041
22-000048|Bretigny-sur-Morrens|1041
22-000140|Dommartin (Montilliez)|1041
22-000297|Montaubion-Chardonney (Jorat-Menthue)|1041
22-000320|Naz (Montilliez)|1041
22-000339|Oulens-sous-Echallens|1041
22-000352|Peyres-Possens (Montanaire)|1041
22-000354|Poliez-le-Grand (Montilliez)|1041
22-000355|Poliez-Pittet|1041
22-000458|Villars-le-Terroir|1041
22-000012|Assens|1042
22-000275|Malapalud (Assens)|1042
22-000419|Sugnens (Montilliez)|1043
22-000172|Fey|1044
22-000325|Ogens|1045
22-000031|Bioley-Magnoux|1046
22-000385|Rueyres|1046
22-000329|Oppens|1047
22-000240|Le Mont-sur-Lausanne|1052
22-000131|Cugy|1053
22-000313|Morrens|1054
22-000183|Froideville|1055
22-000464|Villars-Tiercelin (Jorat-Menthue)|1058
22-000347|Peney-le-Jorat (Jorat-Menthue)|1059
22-000459|Villars-Mendraz (Jorat-Menthue)|1061
22-000402|Sottens (Jorat-Menthue)|1062
22-000075|Chapelle-sur-Moudon (Montanaire)|1063
22-000279|Martherenges (Montanaire)|1063
22-000153|Epalinges|1066
22-000365|Puidoux|1070
22-000098|Chexbres|1071
22-000372|Rivaz|1071
22-000413|Saint-Saphorin|1071|St-Saphorin
22-000179|Forel|1072
22-000393|Savigny|1073
22-000293|Mollie-Margot (Savigny)|1073
22-000170|Ferlens (Jorat-Mézières)|1076
22-000399|Servion|1077
22-000157|Essertes (Oron)|1078
22-000251|Les Cullayes (Servion)|1080
22-000305|Montpreveyres|1081
22-000111|Corcelles-le-Jorat|1082
22-000286|Mézières (Jorat-Mézières)|1083
22-000060|Carrouge (Jorat-Mézières)|1084
22-000478|Vulliens|1085
22-000379|Ropraz|1088
22-000218|La Croix (Lutry)|1090
22-000200|Grandvaux (Bourg-en-Lavaux)|1091
22-000007|Aran (Bourg-en-Lavaux)|1091
22-000086|Chenaux (Bourg-en-Lavaux)|1091
22-000024|Belmont-sur-Lausanne|1092
22-000216|La Conversion (Lutry)|1093
22-000345|Paudex|1094
22-000274|Lutry|1095
22-000132|Cully (Bourg-en-Lavaux)|1096
22-000431|Treytorrens (Puidoux)|1096
22-000468|Villette (Bourg-en-Lavaux)|1096
22-000371|Riex (Bourg-en-Lavaux)|1097
22-000156|Epesses (Bourg-en-Lavaux)|1098
22-000312|Morges|1110
22-000148|Echichens|1112
22-000414|Saint-Saphorin-sur-Morges (Echichens)|1113|St-Saphorin-sur-Morges
22-000103|Colombier (Echichens)|1114
22-000479|Vullierens|1115
22-000120|Cottens (Hautemorges)|1116
22-000196|Grancy|1117
22-000045|Bremblens|1121
22-000378|Romanel-sur-Morges|1122
22-000001|Aclens|1123
22-000192|Gollion|1124
22-000295|Monnaz (Echichens)|1125
22-000442|Vaux-sur-Morges|1126
22-000101|Clarmont|1127
22-000370|Reverolle (Hautemorges)|1128
22-000427|Tolochenaz|1131
22-000271|Lully|1132
22-000099|Chigny|1134
22-000474|Vufflens-le-Château|1134
22-000136|Denens|1135
22-000058|Bussy-Chardonney (Hautemorges)|1136
22-000400|Sévery (Hautemorges)|1141
22-000343|Pampigny (Hautemorges)|1142
22-000006|Apples (Hautemorges)|1143
22-000017|Ballens|1144
22-000030|Bière|1145
22-000292|Mollens|1146
22-000308|Montricher|1147
22-000264|L'Isle|1148
22-000283|Mauraz|1148
22-000451|Villars-Bozon (L'Isle)|1148
22-000128|Cuarnens|1148
22-000290|Moiry|1148
22-000222|La Praz|1148
22-000302|Mont-la-Ville|1148
22-000082|Chavannes-le-Veyron|1148
22-000291|Mollendruz (Mont-la-Ville)|1148
22-0264.1|Villars Bozon (L'Isle)|1148
22-000027|Berolle|1149
22-000412|Saint-Prex|1162|St-Prex
22-000164|Etoy|1163
22-000050|Buchillon|1164
22-000004|Allaman|1165
22-000351|Perroy|1166
22-000273|Lussy-sur-Morges|1167
22-000461|Villars-sous-Yens|1168
22-000480|Yens|1169
22-000013|Aubonne|1170
22-000041|Bougy-Villars|1172
22-000167|Féchy|1173
22-000301|Montherod (Aubonne)|1174
22-000353|Pizy (Aubonne)|1174
22-000236|Lavigny|1175
22-000410|Saint-Livres|1176|St-Livres
22-000374|Rolle|1180
22-000424|Tartegnin|1180
22-000051|Bugnaux (Essertines-sur-Rolle)|1180
22-000186|Gilly|1182
22-000054|Bursins|1183
22-000270|Luins|1184
22-000470|Vinzel|1184
22-000310|Mont-sur-Rolle|1185
22-000158|Essertines-sur-Rolle|1186
22-000411|Saint-Oyens|1187|St-Oyens
22-000187|Gimel|1188
22-000408|Saint-George|1188|St-George
22-000391|Saubraz|1189
22-000053|Bursinel|1195
22-000145|Dully|1195
22-000246|Le Vernay (Bursins)|1195|Le Vernay (Bursins)
22-000190|Gland|1196
22-000359|Prangins|1197
25-000039|Genève|1200
25-000027|Cité-Centre (Genève)|1200
25-000026|Cité Rive Droite (Genève)|1201
25-000037|Délices-Grottes-Montbrillant (Genève)|1201
25-000062|Pâquis (Genève)|1201
25-000079|Saint-Gervais-Chantepoulet (Genève)|1201|St-Gervais-Chantepoulet
25-000061|ONU (Genève)|1202
25-000070|Pt-Saconnex (Genève)|1202
25-000075|Sécheron (Genève)|1202
25-000014|Bouchet-Moillebeau (Genève)|1203
25-000022|Châtelaine/Saint-Jean (Genève)|1203|Châtelaine/St-Jean
25-000042|Grand-Pré-Vermont (Genève)|1203
25-0022.1|Saint-Jean-Aire (Genève)|1203|St-Jean-Aire
25-000010|Bâtie-Acacias (Genève)|1205
25-000066|Plainpalais (Genève)|1205
25-000018|Champel (Genève)|1206
25-000047|La Cluse (Genève)|1206
25-000055|Les Eaux-Vives (Genève)|1207
25-000038|Florissant-Malagnou (Genève)|1208
25-000031|Cologny|1208
25-000041|Grand-Lancy (Lancy)|1212
25-000051|Lancy|1212
25-000060|Onex|1213
25-000064|Petit-Lancy (Lancy)|1213
25-000034|Cressy (Bernex)|1213|Cressy (Bernex)
25-000083|Vernier|1214
25-000028|Cointrin (Meyrin)|1215
25-000052|Le Grand-Saconnex|1215
25-000059|Meyrin|1217
25-000021|Châtelaine (Vernier)|1219
25-000001|Aïre (Vernier)|1219
25-000054|Les Avanchets (Vernier)|1220
25-000025|Choulex|1222
25-000030|Collonge-Bellerive|1222
25-0030.1|Vésenaz (Collonge-Bellerive)|1222
25-000012|Bernex|1223
25-000023|Chêne-Bougeries|1224
25-000024|Chêne-Bourg|1225
25-000080|Thônex|1225
25-000082|Vandoeuvres|1225
25-000015|Carouge|1227
25-000067|Plan-les-Ouates|1228
25-000088|Conches (Chêne-Bougeries)|1231
25-000032|Confignon|1232
25-000056|Loëx (Bernex)|1233
25-000085|Vessy (Veyrier)|1234
25-000007|Avully|1236
25-000008|Avusy|1236
25-000016|Cartigny|1236
25-000029|Collex-Bossy|1239
25-000071|Puplinge|1241
25-000074|Satigny|1242
25-000069|Presinge|1243
25-000033|Corsier|1246
25-000005|Anières|1247
25-000044|Hermance|1248
25-000043|Gy|1251
25-000058|Meinier|1251
25-000046|Jussy|1254
25-000086|Veyrier|1255
25-000081|Troinex|1256
25-000009|Bardonnex|1257
25-000063|Perly-Certoux|1258
22-000324|Nyon|1260
22-000055|Burtigny|1261
22-000202|Grens|1261
22-000245|Le Vaud|1261
22-000266|Longirod|1261
22-000277|Marchissy|1261
22-000165|Eysins|1262
22-000123|Crassier|1263
22-000405|Saint-Cergue|1264|St-Cergue
22-000144|Duillier|1266
22-000102|Coinsins|1267
22-000449|Vich|1267
22-000022|Begnins|1268
22-000018|Bassins|1269
22-000428|Trélex|1270
22-000189|Givrins|1271
22-000184|Genolier|1272
22-000011|Arzier (Arzier-Le Muids)|1273
22-000241|Le Muids (Arzier-Le Muids)|1273
22-000401|Signy-Avenex|1274
22-000094|Chéserex|1275
22-000188|Gingins|1276
22-000008|Arnex-sur-Nyon|1277
22-000038|Borex|1277
22-000223|La Rippe|1278
22-000035|Bogis-Bossey|1279
22-000079|Chavannes-de-Bogis|1279
25-000073|Russin|1281
25-000036|Dardagny|1283
25-000048|La Plaine (Dardagny)|1283
25-000019|Chancy|1284
25-000077|Soral|1286
25-000050|Laconnex|1287
25-000004|Aire-la-Ville|1288
22-000080|Chavannes-des-Bois|1290
25-000084|Versoix|1290
22-000106|Commugny|1291
25-000068|Pregny-Chambésy|1292
25-000011|Bellevue|1293
25-000040|Genthod|1294
22-000287|Mies|1295
22-000423|Tannay|1295
22-000109|Coppet|1296
22-000181|Founex|1297
25-000017|Céligny|1298
22-000122|Crans|1299|Crans-près-Céligny
22-000473|Vufflens-la-Ville|1302
22-000349|Penthaz|1303
22-000119|Cossonay|1304
22-000139|Dizy|1304
22-000397|Senarclens|1304
22-000005|Allens (Cossonay)|1304
22-000348|Penthalaz|1305
22-000134|Daillens|1306
22-000272|Lussery-Villars|1307
22-000486|La Chaux|1308
22-000150|Eclépens|1312
22-000171|Ferreyres|1313
22-000225|La Sarraz|1315
22-000096|Chevilly|1316
22-000333|Orny|1317
22-000356|Pompaples|1318
22-000009|Arnex-sur-Orbe|1321
22-000127|Croy|1322
22-000375|Romainmôtier-Envy|1323
22-000360|Premier|1324
22-000441|Vaulion|1325
22-000212|Juriens|1326
22-000049|Bretonnières|1329
22-000439|Vallorbe|1337
22-000016|Ballaigues|1338
22-000267|Orient (Le Chenit)|1341
22-000242|Le Pont (L'Abbaye)|1342
22-000249|Les Charbonnières (Le Lieu)|1343
22-000229|L'Abbaye|1344
22-000239|Le Lieu|1345
22-000238|Le Solliat (Le Chenit)|1347
22-000243|Le Sentier (Le Chenit)|1347
22-000330|Orbe|1350
22-000002|Agiez|1352
22-000034|Bofflens|1353
22-000299|Montcherand|1354
22-000230|L'Abergement|1355
22-000398|Sergey|1355
22-000250|Les Clées|1356
22-000263|Lignerolle|1357
22-000435|Valeyres-sous-Rances|1358
22-000020|Bavois|1372
22-000085|Chavornay|1373
22-000114|Corcelles-sur-Chavornay (Chavornay)|1374
22-000350|Penthéréaz|1375
22-000149|Eclagnens (Goumoëns)|1376
22-000194|Goumoens-la-Ville (Goumoëns)|1376
22-000195|Goumoens-le-Jux (Goumoëns)|1376
22-000481|Yverdon-les-Bains|1400
22-000092|Cheseaux-Noréaz|1400
22-000357|Pomy|1400
22-000129|Cuarny|1404
22-000454|Villars-Epeney|1404
22-000126|Cronay|1406
22-000143|Donneloye|1407
22-000193|Gossens (Donneloye)|1407
22-000285|Mézery-près-Donneloye (Donneloye)|1407
22-000358|Prahins (Donneloye)|1408
22-000074|Chanéaz (Montanaire)|1409
22-000115|Correvon (Montanaire)|1410
22-000137|Denezy (Montanaire)|1410
10-000406|Prévondavaux|1410
22-000426|Thierrens (Montanaire)|1410
22-000386|Saint-Cierges (Montanaire)|1410|St-Cierges
22-000203|Gressy (Yverdon-les-Bains)|1412
22-000433|Ursins|1412
22-000436|Valeyres-sous-Ursins|1412
22-000336|Orzens|1413
22-000294|Molondin|1415
22-000135|Démoret|1415
22-000341|Pailly|1416
22-000159|Essertines-sur-Yverdon|1417
22-000154|Epautheyres (Essertines-sur-Yverdon)|1417
22-000471|Vuarrens|1418
22-000173|Fiez|1420
22-000176|Fontaines-sur-Grandson|1421
22-000198|Grandevent|1421
22-000199|Grandson|1422
22-000177|Fontanezier (Tévenon)|1423
22-000376|Romairon (Tévenon)|1423
22-000440|Vaugondry (Tévenon)|1423
22-000453|Villars-Burquin (Tévenon)|1423
22-000036|Bonvillars|1424
22-000070|Champagne|1424
22-000328|Onnens|1425
22-000107|Concise|1426
22-000112|Corcelles-près-Concise|1426
22-000318|Mutrux|1428
22-000364|Provence|1428
22-000185|Giez|1429
22-000331|Orges|1430
22-000322|Novalles|1431
22-000475|Vugelles-La Mothe|1431
22-000025|Belmont-sur-Yverdon|1432
22-000417|Suchy|1433
22-000155|Ependes|1434
22-000160|Essert-Pittet (Chavornay)|1435
22-000068|Chamblon|1436
22-000430|Treycovagnes|1436
22-000421|Suscévaz|1437
22-000280|Mathod|1438
22-000367|Rances|1439
22-000434|Valeyres-sous-Montagny|1441
22-000296|Montagny-près-Yverdon|1442
22-000073|Champvent|1443
22-000161|Essert-sous-Champvent (Champvent)|1443
22-000460|Villars-sous-Champvent (Champvent)|1443
22-000477|Vuiteboeuf|1445
22-000019|Baulmes|1446
22-000407|Ste-Croix (Sainte-Croix)|1450
22-000258|Les Rasses (Bullet)|1452
22-000281|Mauborget|1452
22-000052|Bullet|1453
22-000231|L'Auberson (Sainte-Croix)|1454
22-000010|Arrissoules (Rovray)|1462
22-000482|Yvonand|1462
22-000384|Rovray|1463
22-000081|Chavannes-le-Chêne|1464
22-000088|Chêne-Pâquier|1464
10-000080|Cheyres (Cheyres-Châbles)|1468
10-000135|Estavayer-le-Lac (Estavayer)|1470
10-000305|Lully|1470
10-000039|Bollion (Lully)|1470
10-000444|Seiry (Lully)|1470
10-000071|Châtillon|1473
10-000147|Font (Estavayer)|1473
10-000484|Vers l'Eglise (Estavayer)|1473
10-000061|Châbles (Cheyres-Châbles)|1474
10-000017|Autavaux (Estavayer)|1475
10-000150|Forel (Estavayer)|1475
10-000336|Montbrelloz (Estavayer)|1475
10-000286|Les Planches (Estavayer)|1475
10-000109|Cugy|1482
10-000154|Frasses (Les Montets)|1483
10-000284|Les Montets|1483
10-000487|Vesin (Cugy)|1483
10-000015|Aumont (Les Montets)|1484
10-000173|Granges-de-Vesin (Les Montets)|1484
10-000366|Nuvilly|1485
10-000516|Vuissens (Estavayer)|1486
10-000352|Murist (Estavayer)|1489
10-000152|Franex (Estavayer)|1489
10-000239|La Vounaise (Estavayer)|1489
10-000334|Montborget (Estavayer)|1489
22-000472|Vucherens|1509
22-000314|Moudon|1510
22-000422|Syens|1510
22-000084|Chavannes-sur-Moudon|1512
22-000208|Hermenches|1513
22-000380|Rossenges|1513
22-000059|Bussy-sur-Moudon|1514
22-000321|Neyruz-sur-Moudon (Montanaire)|1515
22-000455|Villars-le-Comte|1515
22-000133|Curtilles|1521
22-000269|Lucens|1522
22-000340|Oulens-sur-Lucens (Lucens)|1522
22-000201|Granges-près-Marnand (Valbroye)|1523
22-000278|Marnand (Valbroye)|1524
22-000207|Henniez|1525
22-000396|Seigneux (Valbroye)|1525
22-000124|Cremin (Lucens)|1526
22-000180|Forel-sur-Lucens (Lucens)|1526
10-000509|Villeneuve (Surpierre)|1527
10-000401|Praratoud (Surpierre)|1528
10-000465|Surpierre|1528
10-000076|Cheiry (Surpierre)|1529
10-000097|Coumin (Surpierre)|1529
22-000346|Payerne|1530
10-000143|Fétigny (Fétigny-Ménières)|1532
10-000320|Ménières (Fétigny-Ménières)|1533
10-000066|Chapelle Broye (Surpierre)|1534
22-000390|Sassel (Valbroye)|1534
22-000104|Combremont-le-Grand (Valbroye)|1535
22-000105|Combremont-le-Petit (Valbroye)|1536
22-000072|Champtauroz|1537
22-000432|Treytorrens|1538
10-000058|Bussy (Estavayer)|1541
10-000345|Morens (Estavayer)|1541
10-000448|Sévaz|1541
10-000428|Rueyres-les-Prés (Estavayer)|1542
22-000197|Grandcour|1543
10-000167|Gletterens|1544
22-000097|Chevroux|1545
22-000429|Trey|1552
10-000072|Châtonnaye|1553
22-000395|Sédeilles (Villarzel)|1554
22-000381|Rossens (Villarzel)|1554
22-000465|Villarzel|1555
22-000113|Corcelles-près-Payerne|1562
10-000114|Dompierre (Belmont-Broye)|1563
10-000113|Domdidier (Belmont-Broye)|1564
22-000288|Missy|1565
10-000480|Vallon|1565
10-000059|Carignan (Vallon)|1565
10-000458|Saint-Aubin|1566|St-Aubin
10-000280|Les Friques (Saint-Aubin)|1566
10-000111|Delley (Delley-Portalban)|1567
10-000396|Portalban Dessous (Delley-Portalban)|1567
10-000395|Portalban (Delley-Portalban)|1568
22-000014|Avenches|1580
22-000326|Oleyres (Avenches)|1580
22-000142|Donatyre (Avenches)|1580
10-000494|Villarepos (Courtepin)|1583
10-000065|Chandossel (Courtepin)|1583
22-000456|Villars-le-Grand (Vully-les-Lacs)|1584
22-000108|Constantine (Vully-les-Lacs)|1585
22-000023|Bellerive (Vully-les-Lacs)|1585
22-000121|Cotterd (Vully-les-Lacs)|1585
22-000387|Salavaux (Vully-les-Lacs)|1585
22-000437|Vallamand (Vully-les-Lacs)|1586
22-000303|Montmagny (Vully-les-Lacs)|1587
22-000130|Cudrefin|1588
22-000064|Chabrey (Vully-les-Lacs)|1589
02-000196|Clavaleyres (Murten)|1595
22-000166|Faoug|1595
22-000259|Les Tavernes (Oron)|1607
22-000260|Les Thioleyres (Oron)|1607
22-000342|Palézieux (Oron)|1607
22-000057|Bussigny-sur-Oron (Oron)|1608
10-000067|Chapelle (Rue)|1608|Chapelle Glâne
22-000091|Chesalles-sur-Oron (Oron)|1608
22-000335|Oron-le-Châtel (Oron)|1608
10-000033|Besencens (Saint-Martin)|1609
10-000144|Fiaugères (Saint-Martin)|1609
10-000461|Saint-Martin|1609|St-Martin
10-000253|Le Jordil (Saint-Martin)|1609
22-000078|Châtillens (Oron)|1610
22-000334|Oron-la-Ville (Oron)|1610
22-000476|Vuibroye (Oron)|1610
10-000247|Le Crêt-p-Semsales (La Verrerie)|1611
22-000151|Ecoteaux (Oron)|1612
22-000276|Maracon|1613
22-000224|La Rogivue (Maracon)|1613
10-000172|Granges (Veveyse)|1614|Granges Veveyse
10-000042|Bossonnens|1615
10-000012|Attalens|1616
10-000413|Remaufens|1617
10-000467|Tatroz (Attalens)|1617
10-000069|Châtel-Saint-Denis|1618|Châtel-St-Denis
10-000285|Les Paccots (Châtel-Saint-Denis)|1619
10-000445|Semsales|1623
10-000231|La Rougève (Semsales)|1623
10-000177|Grattavache (La Verrerie)|1624
10-000410|Progens (La Verrerie)|1624
10-000236|La Verrerie|1624
10-000433|Sâles|1625
10-000318|Maules (Sâles)|1625
10-000420|Romanens (Sâles)|1626
10-000427|Rueyres (Sâles)|1626
10-000472|Treyfayes (Sâles)|1626
10-000482|Vaulruz|1627
10-000512|Vuadens|1628
10-000053|Bulle|1630
10-000414|Riaz|1632
10-000315|Marsens|1633
10-000515|Vuippens (Marsens)|1633
10-000229|La Roche|1634
10-000234|La Tour-de-Trême (Bulle)|1635
10-000283|Les Granges (Bulle)|1635
10-000048|Broc|1636
10-000068|Charmey (Val-de-Charmey)|1637
10-000201|Jaun|1637
10-000347|Morlon|1638
10-000452|Sorens|1642
10-000187|Gumefens (Pont-en-Ogoz)|1643
10-000021|Avry-devant-Pont (Pont-en-Ogoz)|1644
10-000391|Pont-en-Ogoz|1644
10-000244|Le Bry (Pont-en-Ogoz)|1645
10-000118|Echarlens|1646
10-000083|Corbières|1647
10-000191|Hauteville|1648
10-000393|Pont-la-Ville|1649
10-000507|Villarvolard (Corbières)|1651
10-000043|Botterens|1652
10-000492|Villarbeney (Botterens)|1652
10-000070|Châtel-sur-Montsalvens|1653
10-000108|Crésuz|1653
10-000060|Cerniat (Val-de-Charmey)|1654
02-000908|Saanen|1657
02-000154|Büel (Saanen)|1657
02-000643|Mättlen (Saanen)|1657
02-000803|Öy (Saanen)|1657
02-000882|Rüebeldorf (Saanen)|1657
02-000913|Salzwasser (Saanen)|1657
02-000954|Schribery (Saanen)|1657
02-001103|Underbort (Saanen)|1657
22-000382|Rossinière|1658
22-000227|La Tine (Rossinière)|1658
22-000383|Rougemont|1659
22-000174|Flendruz (Rougemont)|1659
22-000077|Château-d'Oex|1660
22-000221|La Lécherette (Château-d'Oex)|1660
22-000255|Les Moulins (Château-d'Oex)|1660
22-000261|L'Etivaz (Château-d'Oex)|1660
10-000258|Le Pâquier|1661
10-000183|Gruyères|1663
10-000125|Epagny (Gruyères)|1663
10-000329|Moléson-Village (Gruyères)|1663
10-000409|Pringy (Gruyères)|1663
10-000132|Estavannens (Bas-Intyamon)|1665
10-000170|Grandvillard|1666
10-000504|Villars-sous-Mont (Bas-Intyamon)|1666
10-000124|Enney (Bas-Intyamon)|1667
10-000295|Lessoc (Haut-Intyamon)|1669
10-000335|Montbovon (Haut-Intyamon)|1669
10-000355|Neirivue (Haut-Intyamon)|1669
10-000192|Haut-Intyamon|1669
10-000292|Les Sciernes d'Albeuve (Haut-Intyamon)|1669
10-000036|Bionnens (Ursy)|1670
10-000129|Esmonts (Ursy)|1670
10-000479|Ursy|1670
10-000013|Auboranges (Rue)|1673
10-000119|Ecublens (Rue)|1673
10-000426|Rue|1673
10-000165|Gillarens (Rue)|1673
10-000411|Promasens (Rue)|1673
10-000489|Villangeaux (Rue)|1673
10-000343|Montet (Ursy)|1674|Montet Glâne
10-000513|Vuarmarens (Ursy)|1674
10-000346|Morlens (Ursy)|1674
10-000037|Blessens (Rue)|1675
10-000348|Mossel (Ursy)|1675
10-000481|Vauderens (Ursy)|1675
10-000073|Chavannes-les-Forts (Siviriez)|1676
10-000408|Prez-vers-Siviriez (Siviriez)|1677
10-000449|Siviriez|1678
10-000490|Villaraboud (Siviriez)|1679
10-000422|Romont|1680
10-000032|Berlens (Mézières)|1680
10-000115|Drognens (Siviriez)|1680
10-000034|Billens (Billens-Hennens)|1681
10-000197|Hennens (Billens-Hennens)|1681
10-000517|Vuisternens-devant-Romont|1681
22-000268|Lovatens|1682
22-000362|Prévonloup|1682
22-000452|Villars-Bramard (Valbroye)|1682
22-000063|Cerniaz (Valbroye)|1682
22-000141|Dompierre|1682
22-000046|Brenles (Lucens)|1683
22-000090|Chesalles-sur-Moudon (Lucens)|1683
22-000389|Sarzens (Lucens)|1683
10-000324|Mézières|1684
10-000497|Villariaz (Vuisternens-devant-Romont)|1685
10-000176|Grangettes|1686
10-000222|La Neirigue (Vuisternens-devant-Romont)|1686
10-000136|Estévenens (Vuisternens-devant-Romont)|1687
10-000221|La Magne (Vuisternens-devant-Romont)|1687
10-000298|Lieffrens (Vuisternens-devant-Romont)|1688
10-000450|Sommentier (Vuisternens-devant-Romont)|1688
10-000245|Le Châtelard|1689
10-000307|Lussy (Villaz)|1690
10-000159|Fuyens (Villaz)|1690
10-000508|Villaz-Saint-Pierre (Villaz)|1690|Villaz-St-Pierre
10-000218|La Fortune (Villorsonnens)|1690
10-000498|Villarimboud (Villaz)|1691
10-000316|Massonnens|1692
10-000075|Chavannes-sous-Orsonnens (Villorsonnens)|1694
10-000496|Villargiroud (Villorsonnens)|1694
10-000502|Villarsiviriaux (Villorsonnens)|1694
10-000510|Villorsonnens|1694
10-000134|Estavayer-le-Gibloux (Gibloux)|1695
10-000252|Le Glèbe (Gibloux)|1695
10-000429|Rueyres-Saint-Laurent (Gibloux)|1695|Rueyres-St-Laurent
10-000499|Villarlod (Gibloux)|1695
10-000500|Villarsel-le-Gibloux (Gibloux)|1695
10-000518|Vuisternens-en-Ogoz (Gibloux)|1696
10-000220|La Joux (Vuisternens-devant-Romont)|1697
10-000278|Les Ecasseys (Vuisternens-devant-Romont)|1697
10-000044|Bouloz (Le Flon)|1699
10-000390|Pont Veveyse (Le Flon)|1699
10-000394|Porsel (Le Flon)|1699
10-000156|Fribourg|1700
10-000014|Auge (Fribourg)|1700
10-000027|Beauregard (Fribourg)|1700
10-000384|Places (Fribourg)|1700
10-000116|Düdingen|1700
10-000505|Villars-sur-Glâne|1700
10-000046|Bourguillon (Fribourg)|1700
10-000476|Uebewil (Düdingen)|1700
10-000205|Jura (Fribourg)|1700
10-0438.1|Chli Schönberg (Tafers)|1700
10-000045|Bourg (Fribourg)|1700
10-000438|Schönberg (Fribourg)|1700
10-000381|Pérolles (Fribourg)|1700
10-000356|Neuveville (Fribourg)|1700
10-000007|Alterswil (Tafers)|1712
10-000466|Tafers|1712
10-000161|Galteren (Tafers)|1712
10-000454|St. Antoni (Tafers)|1713
10-000195|Heitenried|1714
10-000375|Oberschrot (Plaffeien)|1716
10-000385|Plaffeien|1716
10-000369|Ober Plötscha (Plaffeien)|1716
10-000439|Schwarzsee (Plaffeien)|1716
10-000456|St. Ursen|1717
10-000412|Rechthalten|1718
10-000050|Brünisried|1719
10-000528|Zumholz (Plaffeien)|1719
10-000079|Chésopelloz (Corminboeuf)|1720
10-000092|Corminboeuf|1720
10-000090|Cormérod (Misery-Courtion)|1721|Cormérod (Misery-Courtion)
10-000094|Corsalettes (Grolley-Ponthaux)|1721
10-000104|Courtion (Misery-Courtion)|1721
10-000312|Marly|1723
10-000383|Pierrafortscha|1723
10-000501|Villarsel-sur-Marly|1723
10-000257|Le Paquier (Marly)|1723
10-000262|Le Riedelet (Marly)|1723
10-000040|Bonnefontaine (Le Mouret)|1724
10-000130|Essert (Le Mouret)|1724
10-000142|Ferpicloz|1724
10-000256|Le Mouret|1724
10-000344|Montévraz (Le Mouret)|1724
10-000402|Praroman (Le Mouret)|1724
10-000446|Senèdes (Bois-d’Amont)|1724
10-000526|Zénauva (Le Mouret)|1724
10-000374|Oberried (Le Mouret)|1724
10-000171|Grangeneuve (Hauterive)|1725
10-000223|La Pâle (Hauterive)|1725
10-000251|Le Faubourg (Hauterive)|1725
10-000398|Posieux (Hauterive)|1725
10-000137|Farvagny (Gibloux)|1726
10-000139|Farvagny-le-Petit (Gibloux)|1726
10-000180|Grenilles (Gibloux)|1726
10-000397|Posat (Gibloux)|1726
10-000093|Corpataux-Magnedens (Gibloux)|1727
10-000308|Magnedens (Gibloux)|1727
10-000425|Rossens (Gibloux)|1728
10-000126|Ependes (Bois-d’Amont)|1731
10-000009|Arconciel (Bois-d’Amont)|1732
10-000473|Treyvaux|1733
10-000469|Tentlingen|1734
10-000164|Giffers|1735
10-000455|St. Silvester|1736
10-000388|Plasselb|1737
10-000005|Allmet (Plasselb)|1737
02-000238|Eigen (Guggisberg)|1738
02-000265|Eywald (Rüschegg)|1738
02-000438|Hirschhorn (Rüschegg)|1738
02-000510|Kalchstätten (Guggisberg)|1738
02-000551|Kriesbaumen (Guggisberg)|1738
02-000800|Ottenleuebad (Guggisberg)|1738
02-000812|Plötsch (Guggisberg)|1738
02-000915|Sangernboden (Guggisberg)|1738
02-000975|Schwefelbergbad (Rüschegg)|1738
02-000990|Selital (Rüschegg)|1738
10-000357|Neyruz|1740
10-000096|Cottens|1741
10-000019|Autigny|1742
10-000077|Chénens|1744
10-000211|La Brillaz|1745
10-000407|Prez-vers-Noréaz (Prez)|1746
10-000095|Corserey (Prez)|1747
10-000470|Torny-le-Grand (Torny)|1748
10-000326|Middes (Torny)|1749
10-000317|Matran|1753
10-000224|La Pâle (Matran)|1753
10-000020|Avry|1754
10-000022|Avry-sur-Matran (Avry)|1754
10-000086|Corjolens (Avry)|1754
10-000424|Rosé (Avry)|1754
10-000302|Lovens (La Brillaz)|1756
10-000376|Onnens (La Brillaz)|1756
10-000365|Noréaz (Prez)|1757
10-000443|Seedorf (Prez)|1757
10-000166|Givisiez|1762
10-000212|La Chassotte (Givisiez)|1762
10-000174|Granges-Paccot|1763
10-000003|Agy (Granges-Paccot)|1763
10-000181|Grolley (Grolley-Ponthaux)|1772
10-000392|Ponthaux (Grolley-Ponthaux)|1772
10-000362|Nierlet-les-Bois (Grolley-Ponthaux)|1772
10-000268|Léchelles (Belmont-Broye)|1773
10-000430|Russy (Belmont-Broye)|1773
10-000064|Chandon (Belmont-Broye)|1773
10-000331|Montagny|1774
10-000105|Cousset (Montagny)|1774
10-000333|Montagny-les-Monts (Montagny)|1774
10-000495|Villarey (Montagny)|1774
10-000169|Grandsivaz (Montagny)|1775
10-000310|Mannens (Montagny)|1775
10-000016|Autafond (Belfaux)|1782
10-000029|Belfaux (Belfaux)|1782
10-000087|Cormagens (La Sonnaz)|1782
10-000213|La Corbaz (La Sonnaz)|1782
10-000301|Lossy-Formangueires (La Sonnaz)|1782
10-000110|Cutterwil (Belfaux)|1782
10-000151|Formangueires (La Sonnaz)|1782
10-000023|Barberêche (Courtepin)|1783
10-000380|Pensier (Courtepin)|1783
10-000511|Vivy (Courtepin)|1783
10-000103|Courtepin|1784
10-000328|Misery-Courtion|1784
10-000520|Wallenried (Courtepin)|1784
10-000100|Cournillens (Courtepin)|1784|Cournillens (Courtepin)
10-000131|Esserts (Courtepin)|1784
10-000107|Cressier|1785
10-000025|Bas-Vully (Mont-Vully)|1786
10-000259|Le Péage (Mont-Vully)|1786
10-000354|Nant (Mont-Vully)|1786
10-000349|Môtier (Mont-Vully)|1787
22-000317|Mur (Vully-les-Lacs)|1787
10-000404|Praz (Mont-Vully)|1788
10-000193|Haut-Vully (Mont-Vully)|1789
10-000204|Joressent (Mont-Vully)|1789
10-000304|Lugnorre (Mont-Vully)|1789
10-000102|Courtaman (Courtepin)|1791
10-000085|Cordast (Gurmels)|1792
10-000190|Guschelmuth (Gurmels)|1792
10-000210|Kleinguschelmuth (Gurmels)|1792
10-000340|Monterschu (Gurmels)|1792
10-000203|Jeuss (Murten)|1793
10-000435|Salvagny/Salvenach (Murten)|1794
10-000099|Courlevon (Murten)|1795
10-000106|Coussiberlé (Murten)|1795
10-000098|Courgevaux|1796
02-000694|Münchenwiler|1797
22-000447|Vevey|1800
22-000118|Corsier-sur-Vevey|1800
22-000206|Hauteville (Blonay - Saint-Légier)|1800
22-000319|Nant (Corsier-sur-Vevey)|1800
22-000316|Le Mont-Pèlerin (Chardonne)|1801
22-000116|Corseaux|1802
22-000076|Chardonne|1803
22-000210|Jongny|1805
22-000409|Saint-Légier-La Chiésaz (Blonay - Saint-Légier)|1806|St-Légier-La-Chiésaz
22-000033|Blonay (Blonay - Saint-Légier)|1807
22-000253|Les Monts-de-Corsier (Corsier-sur-Vevey)|1808
22-000228|La Tour-de-Peilz|1814
22-000306|Montreux|1815
22-000100|Clarens (Montreux)|1815
22-000047|Brent (Montreux)|1817
22-000178|Fontanivent (Montreux)|1817
22-000448|Veytaux|1820
22-000425|Territet (Montreux)|1820
22-000089|Chernex (Montreux)|1822
22-000191|Glion (Montreux)|1823
22-000061|Caux (Montreux)|1824
22-000450|Villard-sur-Chamby (Montreux)|1832
22-000248|Les Avants (Montreux)|1833
22-000466|Villeneuve|1844
22-000323|Noville|1845
22-000095|Chessel|1846
22-000369|Rennaz|1847
22-000483|Yvorne|1852
22-000373|Roche|1852
22-000262|Leysin|1854
22-000110|Corbeyrier|1856
22-000003|Aigle|1860
22-000332|Ormont-Dessous|1862
22-000215|La Comballaz (Ormont-Dessous)|1862
22-000254|Les Mosses (Ormont-Dessous)|1862
22-000446|Vers-l'Eglise (Ormont-Dessus)|1864
22-000252|Les Diablerets (Ormont-Dessus)|1865
22-000327|Ollon|1866
22-000220|La Forclaz (Ormont-Dessous)|1866
22-000344|Panex (Ollon)|1867
22-000416|Saint-Triphon (Ollon)|1867|St-Triphon
23-000121|Collombey-Muraz|1868
23-000234|Illarsaz (Collombey-Muraz)|1868
23-000312|Les Neyres (Collombey-Muraz)|1868
23-000376|Muraz (Collombey-Muraz)|1868
23-000342|Massongex|1869
23-000369|Monthey|1870
23-000117|Choëx (Monthey)|1871
23-000524|Troistorrents|1872
23-000108|Chenarlier (Troistorrents)|1872
23-000543|Val-d'Illiez|1873
23-000091|Champoussin (Val-d'Illiez)|1873
23-000302|Les Crosets (Val-d'Illiez)|1873
23-000088|Champéry|1874
23-000371|Morgins (Troistorrents)|1875
22-000029|Bex|1880
22-000168|Fenalet-sur-Bex (Bex)|1880
22-000182|Frenières-sur-Bex (Bex)|1880
22-000257|Les Posses (Bex)|1880
22-000256|Les Plans (Bex)|1880
22-000204|Gryon|1882
22-000463|Villars-sur-Ollon (Ollon)|1884
22-000209|Huémoz (Ollon)|1884
22-0463.1|Chesières (Ollon)|1885
23-000501|Saint-Maurice|1890|St-Maurice
23-000160|Epinassey (Saint-Maurice)|1890
23-000354|Mex (Saint-Maurice)|1890
23-000555|Vérossaz|1891
23-000143|Daviaz (Massongex)|1891
22-000234|Lavey-Morcles|1892
22-000233|Lavey-les-Bains (Lavey-Morcles)|1892
22-000311|Morcles (Lavey-Morcles)|1892
23-000571|Vionnaz|1895
23-000578|Vouvry|1896
23-000357|Miex (Vouvry)|1896
23-000416|Port-Valais|1897
23-000063|Bouveret (Port-Valais)|1897
23-000304|Les Evouettes (Port-Valais)|1897
23-000496|Saint-Gingolph|1898|St-Gingolph
23-000345|Mayen (Vionnaz)|1899
23-000518|Torgon (Vionnaz)|1899
23-000169|Evionnaz|1902
23-000122|Collonges|1903
23-000338|Martigny|1904
23-000554|Vernayaz|1904
23-000144|Dorénaz|1905
23-000098|Charrat (Martigny)|1906
23-000466|Saxon|1907
23-000348|Mayens-de-Riddes (Riddes)|1908
23-000436|Riddes|1908
23-000087|Chamoson|1911
23-000324|Leytron|1911
23-000401|Ovronnaz (Leytron)|1911
23-000425|Produit (Leytron)|1911
23-000147|Dugny (Leytron)|1912
23-000364|Montagnon (Leytron)|1912
23-000455|Saillon|1913
23-000236|Isérables|1914
23-000303|La Tzoumaz (Riddes)|1918
23-000520|Trient|1920
23-000339|Martigny-Combe|1921
23-000279|Le Borgeaud (Martigny-Combe)|1921
23-000461|Salvan|1922
23-000305|Les Granges (Salvan)|1922
23-000293|Le Trétien (Salvan)|1923
23-000307|Les Marécottes (Salvan)|1923
23-000184|Finhaut|1925
23-000285|Le Châtelard (Finhaut)|1925
23-000194|Fully|1926
23-000106|Chemin (Val de Bagnes)|1927
23-000166|Etiez (Val de Bagnes)|1927
23-000545|Vens (Val de Bagnes)|1927
23-000431|Ravoire (Martigny-Combe)|1928
23-000064|Bovernier|1932
23-000319|Les Valettes (Bovernier)|1932
23-000126|Conthey|1933
23-000472|Sembrancher|1933
23-000577|Vollèges (Val de Bagnes)|1933
23-000085|Chamoille d'en Haut (Sembrancher)|1933
23-000257|La Garde (Sembrancher)|1933
23-000473|Sensine (Conthey)|1933
23-000078|Bruson (Val de Bagnes)|1934
23-000134|Cotterg (Val de Bagnes)|1934
23-000190|Fontenelle (Val de Bagnes)|1934
23-000284|Le Châble (Val de Bagnes)|1934
23-000310|Les Morgnes (Val de Bagnes)|1934
23-000351|Médières (Val de Bagnes)|1934
23-000363|Montagnier (Val de Bagnes)|1934
23-000570|Villette (Val de Bagnes)|1934
23-000548|Verbier (Val de Bagnes)|1936
23-000400|Orsières|1937
23-000237|Issert (Orsières)|1937
23-000256|La Fouly (Orsières)|1937
23-000299|Les Arlaches (Orsières)|1937
23-000089|Champex (Orsières)|1938
23-000140|Cries (Val de Bagnes)|1941
23-000323|Levron (Val de Bagnes)|1942
23-000325|Liddes|1945
23-000097|Chandonne (Liddes)|1945
23-000115|Chez Petit (Liddes)|1945
23-000145|Dranse (Liddes)|1945
23-000189|Fontaine Dessus (Liddes)|1945
23-000402|Palasuit (Liddes)|1945
23-000446|Rive Haute (Liddes)|1945
23-000566|Vichères (Liddes)|1945
23-000062|Bourg-Saint-Pierre|1946|Bourg-St-Pierre
23-000093|Champsec (Val de Bagnes)|1947
23-000263|La Montoz (Val de Bagnes)|1947
23-000286|Le Fregnoley (Val de Bagnes)|1947
23-000315|Les Places (Val de Bagnes)|1947
23-000419|Prarreyer (Val de Bagnes)|1947
23-000560|Versegères (Val de Bagnes)|1947
23-000186|Fionnay (Val de Bagnes)|1948
23-000333|Lourtier (Val de Bagnes)|1948
23-000463|Sarreyer (Val de Bagnes)|1948
23-000479|Sion|1950
23-000219|Grimisuat|1950
23-000495|Saint-Germain (Savièse)|1950|St-Germain
23-000223|Grugnay (Chamoson)|1955
23-000320|Les Vérines (Chamoson)|1955
23-000503|Saint-Pierre-de-Clages (Chamoson)|1955|St-Pierre-de-Clages
23-000012|Ardon|1957
23-000498|Saint-Léonard|1958|St-Léonard
23-000541|Uvrier (Sion)|1958
23-000553|Vernamiège (Mont-Noble)|1961
23-000464|Savièse|1962
23-000562|Vétroz|1963
23-000146|Drône (Savièse)|1965
23-000215|Granois (Savièse)|1965
23-000399|Ormône (Savièse)|1965
23-000449|Roumaz (Savièse)|1965
23-000456|Saint-Germain (Savièse)|1965
23-0464.1|Les Maretses (Savièse)|1965
23-0464.2|Chandolin (Savièse)|1965
23-000021|Ayent|1966
23-000013|Argnoud (Ayent)|1966
23-000192|Fortunau (Ayent)|1966
23-000265|La Place (Ayent)|1966
23-000335|Luc (Ayent)|1966
23-000467|Saxonne (Ayent)|1966
23-000475|Signèse (Ayent)|1966
23-000504|Saint-Romain (Ayent)|1966|St-Romain
23-000568|Villa (Ayent)|1966
23-000065|Bramois (Sion)|1967
23-000341|Mase (Mont-Noble)|1968
23-000379|Nax (Mont-Noble)|1968
23-000500|Saint-Martin|1969|St-Martin
23-000270|L'A Vieille (Saint-Martin)|1969
23-000326|Liez (Saint-Martin)|1969
23-000506|Suen (Saint-Martin)|1969
23-000523|Trogne (Saint-Martin)|1969
23-000090|Champlan (Grimisuat)|1971
23-0123.1|Coméraz (Grimisuat)|1971
23-000008|Anzère (Ayent)|1972
23-000011|Arbaz|1974
23-000505|Saint-Séverin (Conthey)|1975|St-Séverin
23-000020|Aven (Conthey)|1976
23-000142|Daillon (Conthey)|1976
23-000161|Erde (Conthey)|1976
23-000233|Icogne|1977
23-000297|Lens|1978
23-000563|Vex|1981
23-000229|Hérémence|1982
23-000168|Euseigne (Hérémence)|1982
23-000423|Praz-Jean (Saint-Martin)|1982
23-000170|Evolène|1983
23-000273|Lana (Evolène)|1983
23-000306|Les Haudères (Evolène)|1984
23-000268|La Sage (Evolène)|1985
23-000014|Arolla (Evolène)|1986
23-000336|Mâche (Hérémence)|1987
23-000301|Les Collons (Vex)|1988
23-000515|Thyon (Vex)|1988
23-000460|Salins (Sion)|1991
23-000358|Misériez (Sion)|1991
23-000421|Pravidondaz (Sion)|1991
23-000528|Turin (Sion)|1991
23-000298|Les Agettes (Sion)|1992
23-000269|La Vernaz (Sion)|1992
23-000308|Les Mayens-de-Sion (Sion)|1992|Les Mayens-de-Sion (Les Agettes)
23-000565|Veysonnaz|1993
23-000118|Clèbes (Nendaz)|1993
23-000023|Baar (Nendaz)|1996
23-000032|Basse-Nendaz (Nendaz)|1996
23-000038|Beuson (Nendaz)|1996
23-000041|Bieudron (Nendaz)|1996
23-000076|Brignon (Nendaz)|1996
23-000180|Fey (Nendaz)|1996
23-000454|Saclentz (Nendaz)|1996
23-000227|Haute-Nendaz (Nendaz)|1997
23-000480|Siviez (Nendaz)|1997
24-000096|Neuchâtel|2000
24-000005|Beaux-Arts (Neuchâtel)|2000
24-000036|Draizes-Vauseyon (Neuchâtel)|2000
24-000056|La Coudre (Neuchâtel)|2000
24-000103|Pierre-à-Bot-Acacias (Neuchâtel)|2000
24-000099|Nord (Neuchâtel)|2000
24-000115|Serrières (Neuchâtel)|2000
24-000122|Trois-Portes (Neuchâtel)|2000
24-000002|Alpes (Neuchâtel)|2000
24-000087|Maladière-Mail (Neuchâtel)|2000
24-000089|Monruz (Neuchâtel)|2000
24-000003|Auvernier (Milvignes)|2012
24-000027|Colombier (Milvignes)|2013
24-000011|Boudry|2013
24-000009|Bôle (Milvignes)|2014
24-0011.1|Grandchamp (Boudry)|2015
24-000030|Cortaillod|2016
24-000106|Rochefort|2019
24-000020|Chambrelien (Rochefort)|2019
24-000008|Bevaix (La Grande Béroche)|2022
24-0008.1|Le Châtelard (La Grande Béroche)|2022
24-000048|Gorgier (La Grande Béroche)|2023
24-000116|Saint-Aubin-Sauges (La Grande Béroche)|2024|St-Aubin-Sauges
24-000025|Chez-le-Bart (La Grande Béroche)|2025
24-000046|Fresens (La Grande Béroche)|2027
24-000091|Montalchez (La Grande Béroche)|2027
24-000124|Vaumarcus (La Grande Béroche)|2028
24-000101|Peseux (Neuchâtel)|2034
24-000028|Corcelles-Cormondrèche (Neuchâtel)|2035|Corcelles
24-000094|Montmollin (Val-de-Ruz)|2037
24-000123|Valangin (Neuchâtel)|2042
24-000010|Boudevilliers (Val-de-Ruz)|2043
24-000044|Fontaines (Val-de-Ruz)|2046
24-000043|Fontainemelon (Val-de-Ruz)|2052
24-000075|Les Hauts-Geneveys (Val-de-Ruz)|2052
24-000090|Montagne-de-Cernier (Val-de-Ruz)|2052
24-000019|Cernier (Val-de-Ruz)|2053
24-000024|Chézard-Saint-Martin (Val-de-Ruz)|2054|Chézard-St-Martin
24-000035|Dombresson (Val-de-Ruz)|2054
24-000127|Villiers (Val-de-Ruz)|2057
24-000057|La Joux-du-Plâne (Val-de-Ruz)|2058
24-000067|Le Pâquier (Val-de-Ruz)|2058
24-000038|Engollon (Val-de-Ruz)|2063
24-000041|Fenin-Vilars-Saules (Val-de-Ruz)|2063
24-000040|Fenin (Val-de-Ruz)|2063
24-000108|Saules (Val-de-Ruz)|2063
24-000109|Savagnier (Val-de-Ruz)|2065
24-000023|Chaumont (Neuchâtel)|2067
24-000049|Hauterive (Laténa)|2068
24-000117|Saint-Blaise (Laténa)|2072|St-Blaise
24-000037|Enges (Laténa)|2073
24-000088|Marin-Epagnier (Laténa)|2074
02-000300|Gals|2075
24-000120|Thielle (Laténa)|2075
24-000128|Wavre (Laténa)|2075
24-000029|Cornaux|2087
24-000032|Cressier|2088
24-000013|Brot-Dessous (Rochefort)|2103
24-000097|Noiraigue (Val-de-Travers)|2103
24-000121|Travers (Val-de-Travers)|2105
24-000031|Couvet (Val-de-Travers)|2108
24-000082|Les Ruillères (Val-de-Travers)|2108
24-000095|Môtiers (Val-de-Travers)|2112
24-000012|Boveresse (Val-de-Travers)|2113
24-000042|Fleurier (Val-de-Travers)|2114
24-000016|Buttes (Val-de-Travers)|2115
24-000055|La Côte-aux-Fées|2115
24-000092|Mont-de-Buttes (Val-de-Travers)|2116
24-000118|Saint-Sulpice (Val-de-Travers)|2123|St-Sulpice
24-000083|Les Sagnettes (Val-de-Travers)|2124
24-000085|Les Verrières|2126
24-000070|Les Bayards (Val-de-Travers)|2127
24-000021|Champ-du-Moulin (Rochefort)|2149
24-000074|Les Geneveys-sur-Coffrane (Val-de-Ruz)|2206
24-000026|Coffrane (Val-de-Ruz)|2207
24-000052|La Chaux-de-Fonds|2300
24-000001|Abeilles-Numa Droz (La Chaux-de-Fonds)|2300
24-000004|Beauregard (La Chaux-de-Fonds)|2300
24-000006|Bel-Air (La Chaux-de-Fonds)|2300
24-000033|Crêtets (La Chaux-de-Fonds)|2300
24-000034|Croix-Fédérale (La Chaux-de-Fonds)|2300
24-000100|Olives-Crosettes (La Chaux-de-Fonds)|2300
24-000105|Pouillerel-Postiers-Chevreuils (La Chaux-de-Fonds)|2300
24-000107|Ruche (La Chaux-de-Fonds)|2300
24-000110|Secteur forain est (La Chaux-de-Fonds)|2300
24-000111|Secteur forain nord (La Chaux-de-Fonds)|2300
24-000112|Secteur forain ouest (La Chaux-de-Fonds)|2300
24-000113|Secteur forain sud (La Chaux-de-Fonds)|2300
24-000119|Succès (La Chaux-de-Fonds)|2300
02-000556|La Ferrière|2300
24-000072|Les Eplatures (La Chaux-de-Fonds)|2300
24-000045|Forges-Endroits (La Chaux-de-Fonds)|2300
24-000126|Ville Ancienne (La Chaux-de-Fonds)|2300
24-000017|Centre (La Chaux-de-Fonds)|2300
24-000022|Charrière (La Chaux-de-Fonds)|2300
24-000058|La Sagne|2314
24-000081|Les Ponts-de-Martel|2316
24-000102|Petit-Martel (Les Ponts-de-Martel)|2316
24-000015|Brot-Plamboz|2318
24-000064|La Tourne (Rochefort)|2322|Le Cret-du-Locle
24-000080|Les Planchettes|2325
02-000996|Sonvilier|2333
26-000054|Les Bois|2336
26-000072|Muriaux|2338
26-000051|Le Noirmont|2340
26-000046|La Chaux-des-Breuleux (Les Breuleux)|2345
26-000052|Le Peuchapatte (Muriaux)|2345
26-000055|Les Breuleux|2345
26-000082|Saignelégier|2350
26-000058|Les Pommerats (Saignelégier)|2353
26-000044|Goumois (Saignelégier)|2354
26-000048|Le Bémont|2360
26-000066|Montfaucon|2362
26-000067|Montfavergier (Montfaucon)|2362
26-000056|Les Enfers|2363
26-000088|Saint-Brais|2364|St-Brais
24-000066|Le Locle|2400
24-000053|La Chaux-du-Milieu|2400
24-000068|Le Prevoux (Le Cerneux-Péquignot)|2400|Le Prevoux (Le Cerneux-Péquignot)
24-000050|La Brévine|2406
24-000051|La Chatagne (La Brévine)|2406
24-000061|Le Brouillet (La Brévine)|2406
24-000084|Les Taillères (La Brévine)|2406
24-000062|Le Cerneux-Péquignot|2406
24-000071|Les Brenets (Le Locle)|2416
02-000709|Neustadt Süd/Nouvelle ville sud (Biel/Bienne)|2502
02-000828|Rebberg/Vignoble (Biel/Bienne)|2502
02-000182|Champagne (Biel/Bienne)|2502
02-000030|Altstadt/Vieilleville (Biel/Bienne)|2502
02-000630|Madretsch Nord (Biel/Bienne)|2503
02-000631|Madretsch Süd (Biel/Bienne)|2503
02-000708|Neustadt Nord/Nouvelle ville nord (Biel/Bienne)|2503
02-000086|Biel/Bienne|2504
02-000657|Mett/Mâche (Biel/Bienne)|2504
02-000120|Bözingen/Boujean (Biel/Bienne)|2504
02-001135|Vingelz/Vigneules (Biel/Bienne)|2505
02-001092|Tüscherz-Alfermée (Twann-Tüscherz)|2512
02-000019|Alfermée (Twann-Tüscherz)|2512
02-001093|Twann (Twann-Tüscherz)|2513
02-001016|St. Petersinsel (Twann-Tüscherz)|2513
02-000558|La Neuveville|2514
02-000603|Ligerz|2514
02-000638|Marnin (La Neuveville)|2514
02-000817|Prêles (Plateau de Diesse)|2515
02-000560|Lamboing (Plateau de Diesse)|2516
02-000215|Diesse (Plateau de Diesse)|2517
02-000729|Nods|2518
24-000086|Lignières|2523
24-000065|Le Landeron|2525
02-000626|Magglingen/Macolin (Evilard)|2532
02-000261|Evilard|2533
02-000796|Orvin|2534
02-000597|Les Prés-d'Orvin (Orvin)|2534
02-001129|Vauffelin (Sauge)|2535
02-000294|Frinvillier (Sauge)|2535
02-000810|Plagne (Sauge)|2536
02-000866|Romont|2538
11-000075|Grenchen|2540
11-000215|Staad (Grenchen)|2540
02-000809|Pieterlen|2542
02-000591|Lengnau|2543
11-000024|Bettlach|2544
11-000210|Selzach|2545
02-000794|Orpund|2552
02-000911|Safnern|2553
02-000650|Meinisberg|2554
02-000136|Brügg|2555
02-000935|Scheuren|2556
02-000963|Schwadernau|2556
02-001051|Studen|2557
02-000008|Aegerten|2558
02-000710|Nidau|2560
02-000816|Port|2562
02-000493|Ipsach|2563
02-000072|Bellmund|2564
02-000504|Jens|2565
02-000677|Mörigen|2572
02-001061|Sutz-Lattrigen|2572
02-000384|Hagneck|2575
02-001064|Täuffelen|2575
02-000313|Gerolfingen (Täuffelen)|2575
02-000620|Lüscherz|2576
02-000278|Finsterhennen|2577
02-000994|Siselen|2577
02-000806|Péry (Péry-La Heutte)|2603
02-000557|La Heutte (Péry-La Heutte)|2604
02-000995|Sonceboz-Sombeval|2605
02-000198|Corgémont|2606
02-000200|Cortébert|2607
02-000202|Courtelary|2608
02-001040|Saint-Imier|2610|St-Imier
02-000199|Cormoret|2610
02-000596|Les Pontins (Saint-Imier)|2610
02-000670|Mont-Crosin (Cormoret)|2610
02-000671|Mont-Soleil (Saint-Imier)|2610
02-001133|Villeret|2613
02-000669|Montagne-de-Sonvilier (Sonvilier)|2615
02-000836|Renan|2616
02-001065|Tavannes|2710
02-000070|Bellelay (Saicourt)|2712
02-000586|Le Fuet (Saicourt)|2712
02-000679|Moron (Petit-Val)|2712
02-000912|Saicourt|2713
26-000053|Le Prédame (Les Genevez)|2714
26-000057|Les Genevez|2714
02-000185|Châtelat (Petit-Val)|2715
02-000666|Monible (Petit-Val)|2715
02-000997|Sornetan (Petit-Val)|2716
02-000829|Rebévelier|2717
02-000281|Fornet-Dessous (Petit-Val)|2717
02-0829.1|Cerniers de Rebévelier (Rebévelier)|2717
26-000041|Fornet-Dessus (Lajoux)|2718
26-000047|Lajoux|2718
02-001083|Tramelan|2720
02-000598|Les Reussilles (Tramelan)|2722
02-000672|Mont-Tramelan|2723
02-000617|Loveresse|2732
02-000830|Reconvilier|2732
02-000918|Saules|2732
02-000178|Chaindon (Reconvilier)|2732
02-000667|Montagne de Saules (Saules)|2732
02-000815|Pontenet (Valbirse)|2733
02-000083|Bévilard (Valbirse)|2735
02-000183|Champoz|2735
02-000634|Malleray-Bévilard (Valbirse)|2735
02-000998|Sorvilier|2736
02-000201|Court|2738
02-000681|Moutier|2740
02-000805|Perrefitte|2742
02-000258|Eschert|2743
02-000075|Belprahon|2744
02-000336|Grandval|2745
02-000203|Crémines|2746
02-000197|Corcelles|2747
02-000986|Seehof|2747
02-001000|Souboz (Petit-Val)|2748
02-000595|Les Ecorcheresses (Petit-Val)|2748
02-000859|Roches|2762
02-000406|Hautes Roches (Roches)|2762
26-000034|Delémont|2800
26-000035|Develier|2802
26-000010|Bourrignon|2803
26-000087|Soyhières|2805
26-000004|Bellerive (Delémont)|2805
26-000063|Mettembert|2806
26-000014|Charmoille (La Baroche)|2807
26-000074|Pleigne|2807
26-000071|Movelier|2812
26-000036|Ederswiler|2813
13-000084|Roggenburg|2814
26-000027|Courroux|2822
26-000021|Courcelon (Courroux)|2823
26-000094|Vicques (Val Terbi)|2824
26-000022|Courchapoix|2825
26-000019|Corban (Val Terbi)|2826
26-000062|Mervelier|2827
02-000931|Schelten|2827
26-000070|Montsevelier (Val Terbi)|2828
26-000093|Vermes (Val Terbi)|2829
26-000026|Courrendlin|2830
26-000091|Vellerat (Courrendlin)|2830
26-000017|Choindez (Courrendlin)|2830
26-000077|Rebeuvelier (Courrendlin)|2832
26-000081|Rossemaison|2842
26-000015|Châtillon|2843
26-000031|Courtételle|2852
26-000024|Courfaivre (Haute-Sorne)|2853
26-000003|Bassecourt (Haute-Sorne)|2854
26-000043|Glovelier (Haute-Sorne)|2855
26-000007|Boécourt|2856
26-000090|Undervelier (Haute-Sorne)|2863
26-000086|Soulce (Haute-Sorne)|2864
26-000083|Saulcy|2873
26-000065|Montenol (Clos du Doubs)|2882
26-000089|Sainte-Ursanne (Clos du Doubs)|2882|St-Ursanne
26-000069|Montmelon (Clos du Doubs)|2883
26-000037|Epauvillers (Clos du Doubs)|2885
26-000038|Epiquerez (Clos du Doubs)|2886
26-000085|Soubey|2887
26-000084|Seleute (Clos du Doubs)|2888
26-000073|Ocourt (Clos du Doubs)|2889
26-000076|Porrentruy|2900
26-000040|Fontenais|2902
26-000011|Bressaucourt (Fontenais)|2904
26-000028|Courtedoux|2905
26-000016|Chevenez (Haute-Ajoie)|2906
26-000080|Rocourt (Haute-Ajoie)|2907
26-000045|Grandfontaine|2908
26-000078|Réclère (Haute-Ajoie)|2912
26-000079|Roche-d'Or (Haute-Ajoie)|2912
26-000033|Damvant (Haute-Ajoie)|2914
26-000013|Bure|2915
26-000039|Fahy|2916
26-000023|Courchavon|2922
26-000029|Courtemaîche (Basse-Allaine)|2923
26-000068|Montignez (Basse-Allaine)|2923
26-000012|Buix (Basse-Allaine)|2925
26-000008|Boncourt|2926
26-000018|Coeuve|2932
26-000032|Damphreux (Damphreux-Lugnez)|2933
26-000061|Lugnez (Damphreux-Lugnez)|2933
26-000005|Beurnevésin (Basse-Vendline)|2935
26-000001|Alle|2942
26-000092|Vendlincourt|2943
26-000009|Bonfol (Basse-Vendline)|2944
26-000064|Miécourt (La Baroche)|2946
26-000025|Courgenay|2950
26-000030|Courtemautruy (Courgenay)|2950
26-000020|Cornol|2952
26-000042|Fregiécourt (La Baroche)|2953
26-000075|Pleujouse (La Baroche)|2953
26-000002|Asuel (La Baroche)|2954
02-000247|Engeried (Bern)|3004
02-000272|Felsenau (Bern)|3004
02-000571|Länggasse (Bern)|3004
02-000706|Neufeld (Bern)|3004
02-001018|Stadtbach (Bern)|3004
02-000531|Kirchenfeld (Bern)|3005
02-000952|Schosshalde (Bern)|3005
02-000082|Beundenfeld (Bern)|3006
02-000126|Breitenrain (Bern)|3013
02-000140|Brunnadern (Bern)|3006
02-000360|Gryphenhübeli (Bern)|3006
02-000615|Lorraine (Bern)|3006
02-000699|Murifeld (Bern)|3006
02-000642|Mattenhof (Bern)|3007
02-001176|Weissenbühl (Bern)|3007
02-000458|Holligen (Bern)|3008
02-000665|Monbijou (Bern)|3008
02-000914|Sandrain (Bern)|3008
02-001179|Weissenstein (Bern)|3008
02-000310|Gelbes Quartier (City) (Bern)|3011
02-000359|Grünes Quartier (City) (Bern)|3011
02-000872|Rotes Quartier (City) (Bern)|3011
02-000973|Schwarzes Quartier (City) (Bern)|3011
02-001181|Weisses Quartier (City) (Bern)|3011
02-000682|Muesmatt (Bern)|3012
02-000028|Altenberg (Bern)|3013
02-000127|Breitfeld (Bern)|3013
02-001012|Spitalacker (Bern)|3013
02-001244|Saali (Bern)|3015
02-000159|Bümpliz (Bern)|3018
02-000078|Bern|3019
02-000079|Bethlehem (Bern)|3020
02-000744|Oberbottigen (Bern)|3020
02-001041|Stöckacker (Bern)|3020
02-000846|Riedbach (Bern)|3020
02-000264|Eymatt (Bern)|3032
02-000437|Hinterkappelen (Wohlen bei Bern)|3032
02-000678|Möriswil (Wohlen bei Bern)|3032
02-000748|Oberdettigen (Wohlen bei Bern)|3032
02-000959|Schüpferied (Wohlen bei Bern)|3032
02-001214|Wohlen bei Bern|3033
02-000701|Murzelen (Wohlen bei Bern)|3034
02-000984|Seedorf|3035
02-000042|Aspi (Seedorf)|3035
02-000051|Baggwil (Seedorf)|3035
02-000204|Dampfwil (Seedorf)|3035
02-000242|Elemoos (Seedorf)|3035
02-000291|Frienisberg (Seedorf)|3035
02-000293|Frieswil (Seedorf)|3035
02-000344|Grissenberg (Seedorf)|3035
02-000728|Niggidei (Seedorf)|3035
02-000877|Ruchwil (Seedorf)|3035
02-001109|Unterdorf (Seedorf)|3035
02-000820|Radelfingen|3036
02-000210|Detligen (Radelfingen)|3036
02-000507|Jucher (Radelfingen)|3036
02-000561|Landerswil (Radelfingen)|3036
02-000645|Matzwil (Radelfingen)|3036
02-000774|Oberruntigen (Radelfingen)|3036
02-000791|Oltigen (Radelfingen)|3036
02-000798|Ostermanigen (Radelfingen)|3036
02-000426|Herrenschwanden (Kirchlindach)|3037
02-000533|Kirchlindach|3038
02-000386|Halen (Kirchlindach)|3038
02-000469|Hostale (Kirchlindach)|3038
02-000506|Jetzikofen (Kirchlindach)|3038
02-000766|Oberlindach (Kirchlindach)|3038
02-001071|Thalmatt (Kirchlindach)|3038
02-000649|Meikirch|3042
02-000332|Grächwil (Meikirch)|3042
02-000795|Ortschwaben (Meikirch)|3042
02-001099|Uettligen (Wohlen bei Bern)|3043
02-000488|Innerberg (Wohlen bei Bern)|3044
02-000917|Säriswil (Wohlen bei Bern)|3044
02-001147|Wahlendorf (Meikirch)|3046
02-000129|Bremgarten bei Bern|3047
02-001218|Worblaufen (Ittigen)|3048
02-001237|Zollikofen|3052
02-0693.2|Allmend (Münchenbuchsee)|3052
02-000208|Deisswil bei Münchenbuchsee|3053
02-000212|Diemerswil (Münchenbuchsee)|3053
02-000693|Münchenbuchsee|3053
02-001195|Wiggiswil|3053
02-000451|Hofwil (Münchenbuchsee)|3053
02-000576|Lätti (Rapperswil)|3053
02-000958|Schüpfen|3054
02-000021|Allenwil (Schüpfen)|3054
02-000160|Bundkofen (Schüpfen)|3054
02-000173|Bütschwil (Schüpfen)|3054
02-000180|Chaltberg (Schüpfen)|3054
02-000391|Hard (Schüpfen)|3054
02-000919|Saurenhorn (Schüpfen)|3054
02-000957|Schüpberg (Schüpfen)|3054
02-000965|Schwanden (Schüpfen)|3054
02-001211|Winterswil (Schüpfen)|3054
02-001229|Ziegelried (Schüpfen)|3054
02-000500|Ittigen|3063
02-000111|Bolligen|3065
02-000060|Bantigen (Bolligen)|3065
02-000280|Flugbrunnen (Bolligen)|3065
02-000312|Geristein (Bolligen)|3065
02-000383|Habstetten (Bolligen)|3065
02-000799|Ostermundigen|3066
02-001037|Stettlen|3066
02-000207|Deisswil (Stettlen)|3066
02-000274|Ferenberg (Bolligen)|3066
02-000900|Rüti (Ostermundigen)|3066
02-001130|Vechigen|3067
02-000110|Boll (Vechigen)|3067
02-000209|Dentenberg (Vechigen)|3067
02-000608|Lindental (Vechigen)|3067
02-000610|Littewil (Vechigen)|3067
02-000821|Radelfingen (Vechigen)|3067
02-000993|Sinneringen (Vechigen)|3067
02-000746|Rohrmoos (Oberburg)|3068
02-001128|Utzigen (Vechigen)|3068
02-000369|Gümligen (Muri bei Bern)|3073
02-000698|Muri bei Bern|3074
02-001216|Worb|3075
02-000058|Bangerten (Worb)|3075
02-000843|Ried (Worb)|3075
02-000889|Rüfenacht (Worb)|3075
02-001132|Vielbringen (Worb)|3075
02-000248|Enggistein (Worb)|3077
02-000841|Richigen (Worb)|3078
02-000940|Schlosswil (Grosshöchstetten)|3082
02-001070|Thali (Grosshöchstetten)|3082
02-001085|Trimstein (Münsingen)|3083
02-001004|Spiegel (Köniz)|3084
02-001143|Wabern (Köniz)|3084
02-000374|Gurtendorf (Köniz)|3084
02-000249|Englisberg (Wald)|3086
02-001234|Zimmerwald (Wald)|3086
02-000719|Niedermuhlern|3087
02-000885|Rüeggisberg|3088
02-000419|Helgisried (Rüeggisberg)|3088
02-000747|Oberbütschel (Rüeggisberg)|3088
02-001139|Vorderfultigen (Rüeggisberg)|3088
02-000436|Hinterfultigen (Rüeggisberg)|3089
02-000740|Oberbalm|3096
02-000541|Liebefeld (Köniz)|3097
02-000540|Köniz|3098
02-000939|Schliern b. Köniz (Köniz)|3098
02-000903|Rüti bei Riggisberg (Riggisberg)|3099
02-000696|Münsingen|3110
02-001062|Tägertschi (Münsingen)|3111
02-000033|Ämligen (Münsingen)|3111
02-000025|Allmendingen|3112|Allmendingen bei Bern
02-000876|Rubigen|3113
02-000069|Beitenwil (Rubigen)|3113
02-000538|Kleinhöchstetten (Rubigen)|3113
02-000969|Schwarzbach (Rubigen)|3113
02-000727|Niederwichtrach (Wichtrach)|3114
02-000780|Oberwichtrach (Wichtrach)|3114
02-000314|Gerzensee|3115
02-000910|Sädel (Gerzensee)|3115
02-001069|Thalgut (Gerzensee)|3115
02-000530|Kirchdorf|3116
02-000684|Mühledorf (Kirchdorf)|3116
02-000730|Noflen (Kirchdorf)|3116
02-000522|Kehrsatz|3122
02-000073|Belp|3123
02-000187|Chilchacher (Belp)|3123
02-000848|Riedli (Belp)|3123
02-001131|Vehweid (Belp)|3123
02-000074|Belpberg (Belp)|3124
02-001079|Toffen|3125
02-000409|Hegmatt (Toffen)|3125
02-000311|Gelterfingen (Kirchdorf)|3126
02-000521|Kaufdorf|3126
02-000614|Lohnstorf (Thurnen)|3127
02-000685|Mühlethurnen (Thurnen)|3127
02-000532|Kirchenthurnen (Thurnen)|3128
02-000892|Rümligen (Riggisberg)|3128
02-000399|Hasli (Riggisberg)|3128
02-000852|Riggisberg|3132
02-001052|Studigasse (Riggisberg)|3132
02-001102|Uf Gsteig (Riggisberg)|3132
02-000306|Gasel (Köniz)|3144
02-000654|Mengestorf (Köniz)|3144
02-000936|Schlatt (Köniz)|3144
02-000724|Niederscherli (Köniz)|3145
02-000775|Oberscherli (Köniz)|3145
02-000771|Oberried (Köniz)|3145
02-000664|Mittelhäusern (Köniz)|3147
02-000243|Elisried (Schwarzenburg)|3148
02-000574|Lanzenhäusern (Schwarzenburg)|3148
02-000714|Nidereichi (Schwarzenburg)|3148
02-000757|Obereichi (Schwarzenburg)|3148
02-001032|Steinenbrünnen (Schwarzenburg)|3148
02-000970|Schwarzenburg|3150
02-000635|Mamishaus (Schwarzenburg)|3152
02-000896|Rüschegg|3153
02-000897|Rüschegg Gambach (Rüschegg)|3153
02-000899|Rüschegg-Graben (Rüschegg)|3153
02-000431|Heubach (Rüschegg)|3154
02-000368|Guggisberg|3155
02-000863|Rohrbach (Rüeggisberg)|3155
02-000851|Riffenmatt (Guggisberg)|3156
02-001148|Wahlern (Schwarzenburg)|3157
02-000661|Milken (Schwarzenburg)|3157
02-000849|Riedstätt (Guggisberg)|3159
02-000726|Niederwangen (Köniz)|3172
02-000429|Herzwil (Köniz)|3172
02-000779|Oberwangen (Köniz)|3173
02-000602|Liebewil (Köniz)|3173
02-000704|Neuenegg|3174
02-001075|Thörishaus (Köniz)|3174
02-000385|Hale (Köniz)|3174
02-1075.2|Thörishaus (Neuenegg)|3174
10-000475|Ueberstorf|3175
10-000524|Wünnewil-Flamatt|3175
10-000121|Eggelried (Wünnewil-Flamatt)|3175
10-000122|Elswil (Wünnewil-Flamatt)|3175
10-000146|Flamatt (Wünnewil-Flamatt)|3175
10-000447|Sensebrücke (Wünnewil-Flamatt)|3175
02-000580|Laupen|3177
10-000041|Bösingen|3178
10-000157|Friseneit (Bösingen)|3178
10-000417|Riederberg (Bösingen)|3178
02-000550|Kriechenwil|3179
02-000868|Röseli (Kriechenwil)|3179
02-000944|Schönenbüel (Kriechenwil)|3179
02-000016|Albligen (Schwarzenburg)|3183
10-000437|Schmitten|3185
02-000286|Frauenkappelen|3202
02-000683|Mühleberg|3202
02-000149|Buech (Mühleberg)|3202
02-000174|Buttenried (Mühleberg)|3202
02-000346|Gross Mühleberg (Mühleberg)|3202
02-000646|Mauss (Mühleberg)|3202
02-000754|Oberei (Mühleberg)|3202
02-000894|Rüplisried (Mühleberg)|3202
02-001002|Spengelried (Mühleberg)|3202
02-000020|Allenlüften (Mühleberg)|3203
02-000870|Rosshäusern (Mühleberg)|3204
02-000273|Ferenbalm|3205
02-000084|Biberen (Ferenbalm)|3205
02-000302|Gammen (Ferenbalm)|3205
02-000370|Gümmenen (Mühleberg)|3205
02-000395|Haselhof (Ferenbalm)|3205
02-000537|Kleingümmenen (Ferenbalm)|3205
02-001136|Vogelbuech (Ferenbalm)|3205
10-000519|Wallenbuch (Gurmels)|3206
02-000858|Rizenbach (Ferenbalm)|3206
02-000324|Golaten (Kallnach)|3207
02-001203|Wileroltigen|3207
02-000373|Gurbrü|3208
02-000505|Jerisberg (Ferenbalm)|3208
10-000207|Kerzers|3210
10-000188|Gurmels|3212
10-000209|Kleingurmels (Gurmels)|3212
10-000208|Kleinbösingen|3213
10-000297|Liebistorf (Gurmels)|3213
10-000478|Ulmiz (Gurmels)|3214
10-000052|Büchslen (Murten)|3215
10-000163|Gempenach (Murten)|3215
10-000306|Lurtigen (Murten)|3215
10-000002|Agriswil (Ried bei Kerzers)|3216
10-000416|Ried bei Kerzers|3216
02-000697|Müntschemier|3225
02-001084|Treiten|3226
02-000491|Ins|3232
02-000605|Lindehof (Ins)|3232
02-001090|Tschugg|3233
02-000691|Mullen (Tschugg)|3233
02-001134|Vinelz|3234
02-000929|Schattenwil (Vinelz)|3234
02-000254|Erlach|3235
02-000814|Pont-de-Thielle (Gals)|3235
02-000304|Gampelen|3236
02-000144|Brüttelen|3237
02-000624|Lyss|3250
02-000239|Eigenacher (Lyss)|3250
02-000394|Hardern (Lyss)|3250
02-000895|Ruppoldsried (Rapperswil)|3251
02-001183|Wengi|3251
02-000934|Scheunenberg (Wengi)|3251
02-001163|Waltwil (Wengi)|3251
02-001217|Worben|3252
11-000206|Schnottwil|3253
11-000015|Balm bei Messen (Messen)|3254
11-000145|Messen|3254
02-000827|Rapperswil|3255
02-000095|Bittwil (Rapperswil)|3255
02-000285|Frauchwil (Rapperswil)|3255
02-000462|Holzhüseren (Rapperswil)|3255
02-001137|Vogelsang (Rapperswil)|3255
02-001194|Wierezwil (Rapperswil)|3255
02-001232|Zimlisberg (Rapperswil)|3255
02-000057|Bangerten (Rapperswil)|3256
02-000217|Dieterswil (Rapperswil)|3256
02-000674|Moosaffoltern (Rapperswil)|3256
02-000988|Seewil (Rapperswil)|3256
02-000347|Grossaffoltern|3257
02-000034|Ammerzwil (Grossaffoltern)|3257
02-000181|Chaltenbrünnen (Grossaffoltern)|3257
02-000801|Ottiswil (Grossaffoltern)|3257
02-001141|Vorimholz (Grossaffoltern)|3257
02-001207|Wingarte (Grossaffoltern)|3257
02-000544|Kosthofen (Grossaffoltern)|3262
02-001053|Suberg (Grossaffoltern)|3262
02-000155|Büetigen|3263
02-000214|Diessbach bei Büren|3264
02-000036|Angel (Diessbach bei Büren)|3264
02-000237|Eichi (Diessbach bei Büren)|3264
02-001201|Wiler b. Seedorf (Seedorf)|3266
02-000611|Lobsigen (Seedorf)|3268
02-000001|Aarberg|3270
02-001010|Spins (Aarberg)|3270
02-000251|Epsach|3272
02-001159|Walperswil|3272
02-000318|Gimmiz (Walperswil)|3272
02-000517|Kappelen|3273
02-000738|Ober Werdthof (Kappelen)|3273
02-001185|Werdthof (Kappelen)|3273
02-000156|Bühl|3274
02-000424|Hermrigen|3274
02-000656|Merzligen|3274
02-001015|St. Niklaus (Merzligen)|3274
02-1015.1|St. Niklaus (Merzligen)|3274
10-000353|Murten|3280
10-000179|Greng|3280
10-000323|Meyriez|3280
10-000006|Altavilla (Murten)|3280
10-000055|Burg (Murten)|3280
10-000127|Erli (Murten)|3280
02-000063|Bargen|3282
02-000511|Kallnach|3283
02-000723|Niederried bei Kallnach (Kallnach)|3283
10-000153|Fräschels|3284
10-000160|Galmiz (Murten)|3285
10-000351|Muntelier|3286
02-000170|Busswil bei Büren (Lyss)|3292
02-000221|Dotzigen|3293
02-000163|Büren an der Aare|3294
02-000647|Meienried|3294
02-000901|Rüti bei Büren|3295
02-000038|Arch|3296
02-000600|Leuzigen|3297
02-000781|Oberwil bei Büren|3298
02-000676|Moosseedorf|3302
02-000053|Ballmoos (Jegenstorf)|3303
02-000503|Jegenstorf|3303
02-000695|Münchringen (Jegenstorf)|3303
02-001239|Zuzwil|3303
02-000463|Holzmühle (Jegenstorf)|3303
02-000480|Iffwil|3305
02-000933|Scheunen (Jegenstorf)|3305
02-000260|Etzelkofen (Fraubrunnen)|3306
11-000036|Brunnenthal (Messen)|3307
02-000334|Grafenried (Fraubrunnen)|3308
02-000151|Buechhof (Fraubrunnen)|3308
02-000523|Kernenried|3309
02-001227|Zauggenried (Fraubrunnen)|3309
02-000284|Fraubrunnen|3312
02-000164|Büren zum Hof (Fraubrunnen)|3313
02-000923|Schalunen (Fraubrunnen)|3314
02-000067|Bätterkinden|3315
02-000545|Kräiligen (Bätterkinden)|3315
02-000604|Limpach (Fraubrunnen)|3317
02-000687|Mülchi (Fraubrunnen)|3317
02-000644|Mattstetten|3322
02-000943|Urtenen-Schönbühl|3322|Schönbühl
02-000065|Bäriswil|3323
02-000433|Hindelbank|3324
02-000680|Mötschwil (Hindelbank)|3324
02-000938|Schleumen (Hindelbank)|3324
02-000547|Krauchthal|3325
02-000216|Dieterswald (Krauchthal)|3325
02-000390|Hängelen (Krauchthal)|3325
02-000430|Hettiswil (Krauchthal)|3325
02-000473|Hueb (Krauchthal)|3325
02-001073|Thorberg (Krauchthal)|3325
02-000428|Herzogenbuchsee|3360
02-000720|Niederönz|3362
02-000769|Oberönz (Herzogenbuchsee)|3363
02-000983|Seeberg|3365
02-000337|Grasswil (Seeberg)|3365
02-000081|Bettenhausen|3366
02-000112|Bollodingen (Bettenhausen)|3366
02-000786|Ochlenberg|3367
02-001074|Thörigen|3367
02-000219|Dornegg (Ochlenberg)|3367
02-001013|Spych (Ochlenberg)|3367
02-000100|Bleienbach|3368
02-001167|Wanzwil (Heimenhausen)|3372
02-000413|Heimenhausen|3373
02-000873|Röthenbach bei Herzogenbuchsee (Heimenhausen)|3373
02-001166|Wangenried (Wangen an der Aare)|3374
02-000486|Inkwil|3375
02-000077|Berken|3376
02-000331|Graben|3376
02-001158|Walliswil bei Wangen|3377
02-001165|Wangen an der Aare|3380
02-001157|Walliswil bei Niederbipp|3380
02-000165|Burgdorf|3400
02-000172|Bütikofen (Kirchberg)|3400
02-000417|Heimiswil|3412
02-000512|Kaltacker (Heimiswil)|3413
02-000623|Lützelflüh|3414
02-001233|Oberburg|3414
02-1233.2|Luterbach (Lützelflüh)|3414
02-000396|Hasle bei Burgdorf|3415
02-000886|Rüegsau|3415
02-000397|Hasle-Rüegsau (Hasle bei Burgdorf)|3415
02-000734|Ober Gomerkinden (Hasle bei Burgdorf)|3415
02-000887|Rüegsauschachen (Rüegsau)|3415
02-000921|Schafhausen im Emmental (Hasle bei Burgdorf)|3415
02-001046|Stollen (Hasle bei Burgdorf)|3415
02-001098|Uetige (Hasle bei Burgdorf)|3415
02-000014|Affoltern im Emmental|3416
02-0455.1|Hirsegg (Wynigen)|3416
02-000888|Rüegsbach (Rüegsau)|3418
02-000088|Biembach (Hasle bei Burgdorf)|3419
02-000625|Lyssach|3421
02-000902|Rüti bei Lyssach|3421
02-000529|Kirchberg|3422
02-000881|Rüdtligen-Alchenflüh|3422
02-000257|Ersigen|3423
02-000879|Rudswil (Ersigen)|3423
02-000721|Niederösch (Ersigen)|3424
02-000770|Oberösch (Ersigen)|3424
02-000543|Koppigen|3425
02-001204|Willadingen|3425
02-000787|Oeschberg (Koppigen)|3425
02-001014|St. Niklaus (Koppigen)|3425
02-000007|Aefligen|3426
02-001127|Utzenstorf|3427
02-001202|Wiler bei Utzenstorf|3428
02-000421|Hellsau|3429
02-000441|Höchstetten|3429
02-000325|Goldbach (Hasle bei Burgdorf)|3432
02-000772|Oberried (Lützelflüh)|3433
02-000845|Ried (Rüderswil)|3433
02-000966|Schwanden (Rüderswil)|3433
02-000562|Landiswil|3434
02-000044|Ätzlischwand (Landiswil)|3434
02-000760|Obergoldbach (Landiswil)|3434
02-000581|Lauperswil|3435
02-000564|Längenbach (Lauperswil)|3435
02-000767|Obermatt (Lauperswil)|3435
02-000825|Ramsei (Lützelflüh)|3435
02-001212|Witenbach (Lauperswil)|3435
02-000878|Rüderswil|3436
02-001235|Zollbrück (Rüderswil)|3436|Zollbrück (Rüderswil)
02-1235.1|Kalchmatt Zollbrück (Lauperswil)|3436|Zollbrück
02-0581.1|Chapelimatt (Lauperswil)|3438
02-000826|Ranflüh (Rüderswil)|3439
02-001081|Trachselwald|3452
02-000358|Grünenmatt (Lützelflüh)|3452
02-000416|Heimisbach (Trachselwald)|3453
02-001056|Sumiswald|3454
02-000357|Grünen (Sumiswald)|3455
02-001169|Wasen (Sumiswald)|3457
02-001174|Weier (Affoltern im Emmental)|3462
02-000141|Brunnen (Dürrenroth)|3463
02-000405|Häusernmoos (Affoltern im Emmental)|3463
02-001161|Waltrigen (Dürrenroth)|3463
02-000686|Mühleweg (Walterswil)|3464
02-000941|Schmidigen-Mühleweg (Walterswil)|3464
02-001160|Walterswil|3464
02-001192|Widisberg (Walterswil)|3464
02-000227|Dürrenroth|3465
02-001221|Wynigen|3465
02-000085|Bickigen (Wynigen)|3465
02-000125|Breitenegg (Wynigen)|3465
02-000275|Ferrenberg (Wynigen)|3465
02-000292|Friesenberg (Wynigen)|3465
02-000455|Hohtannen (Wynigen)|3465
02-000890|Rumendingen|3472
02-000018|Alchenstorf|3473
02-000883|Rüedisbach (Wynigen)|3474
02-000423|Hermiswil (Seeberg)|3475
02-000850|Riedtwil (Seeberg)|3475
02-000508|Juchten (Seeberg)|3476
02-000797|Oschwand (Seeberg)|3476
02-001145|Wäckerschwend (Ochlenberg)|3476
02-000542|Konolfingen|3503
02-000186|Cheermatt (Konolfingen)|3503
02-000380|Gysenstein (Konolfingen)|3503
02-000425|Herolfingen (Konolfingen)|3503
02-001123|Ursellen (Konolfingen)|3503
02-000718|Niederhünigen|3504
02-000763|Oberhünigen|3504
02-000349|Grosshöchstetten|3506
02-000778|Oberthal|3506
02-0778.2|Möschberg (Oberthal)|3506
02-000091|Biglen|3507
02-000039|Arni|3508
02-000040|Arnisäge (Arni)|3508
02-000389|Hämlismatt (Arni)|3508
02-001138|Vorder Hämlismatt (Arni)|3508
02-0778.1|Gfell (Oberthal)|3508
02-000289|Freimettigen|3510
02-000408|Häutligen|3510
02-001156|Walkringen|3512
02-000090|Bigenthal (Walkringen)|3513
02-000662|Mirchel|3532
02-001228|Zäziwil|3532
02-000119|Bowil|3533
02-000762|Oberhofen im Emmental (Bowil)|3533
02-000893|Rünkhofen (Bowil)|3533
02-001031|Steinen (Bowil)|3533
02-000991|Signau|3534
02-000056|Bämbrunnen (Signau)|3534
02-000387|Hälischwand (Signau)|3534
02-000956|Schüpbach (Signau)|3535
02-000231|Eggiwil|3536
02-000009|Aeschau (Eggiwil)|3536
02-000705|Neuenschwand (Eggiwil)|3536
02-001087|Trubschachen|3537
02-000339|Grauenstein (Trubschachen)|3537
02-000874|Röthenbach im Emmental|3538
02-000245|Emmenmatt (Lauperswil)|3543
02-000573|Langnau im Emmental|3550
02-000305|Gartegg (Langnau im Emmental)|3550
02-000482|Ilfis (Langnau im Emmental)|3550
02-000759|Oberfrittenbach (Langnau im Emmental)|3551
02-000061|Bärau (Langnau im Emmental)|3552
02-000323|Gohl (Langnau im Emmental)|3553
02-001086|Trub|3555
02-000552|Kröschenbrunnen (Trubschachen)|3555
02-000566|Längengrund (Trub)|3555
02-0566.2|Gummen (Trub)|3555
02-000267|Fankhaus (Trub)|3557
02-001076|Thun|3600
02-000002|Aarefeld (Thun)|3600
02-000146|Buchholz (Thun)|3600
02-000223|Dürrenast (Thun)|3600
02-000453|Hohmad (Thun)|3600
02-000579|Lauenen-Hofstetten-Ried (Thun)|3600
02-000707|Neufeld (Thun)|3600
02-000985|Seefeld (Thun)|3600
02-001186|Westquartier (Thun)|3600
02-000029|Altstadt (Thun)|3600
02-000052|Bälliz-Freienhofgasse (Thun)|3600
02-000593|Lerchenfeld (Thun)|3603
02-000024|Allmendingen (Thun)|3608
02-001028|Steffisburg|3612
02-0319.2|Glättimüli (Heimberg)|3613
02-001116|Unterlangenegg|3614
02-000548|Kreuzweg (Unterlangenegg)|3614
02-000145|Buchholterberg|3615
02-000050|Badhus (Buchholterberg)|3615
02-000066|Bätterich (Buchholterberg)|3615
02-000412|Heimenegg (Buchholterberg)|3615
02-000414|Heimenschwand (Buchholterberg)|3615
02-000637|Marbach (Buchholterberg)|3615
02-001164|Wangelen (Buchholterberg)|3615
02-000765|Oberlangenegg|3616
02-1116.2|Horbe (Unterlangenegg)|3616
02-000266|Fahrni|3617
02-000618|Lueg (Fahrni)|3617
02-001144|Wachseldorn|3618
02-000755|Oberei (Röthenbach im Emmental)|3618
02-001054|Süderen (Röthenbach im Emmental)|3618|Süderen (Röthenbach im Emmental)
02-000253|Eriz|3619
02-000489|Innereriz (Eriz)|3619
02-000464|Homberg|3622
02-000468|Horrenbach-Buchen|3623
02-001067|Teuffenthal|3623
02-0468.2|Huetweid (Horrenbach-Buchen)|3623
02-000327|Goldiwil (Thun)|3624
02-000981|Schwendibach (Steffisburg)|3624
02-000410|Heiligenschwendi|3625
02-000432|Hilterfingen|3626
02-000475|Hünibach (Hilterfingen)|3626
02-000411|Heimberg|3627
02-000158|Bümberg (Heimberg)|3627
02-000525|Kienersrüti (Uttigen)|3628
02-001126|Uttigen|3628
02-000501|Jaberg|3629
02-000528|Kiesen|3629
02-000792|Oppligen|3629
02-000446|Höfen (Stocken-Höfen)|3631
02-000725|Niederstocken (Stocken-Höfen)|3632
02-000777|Oberstocken (Stocken-Höfen)|3632
02-000035|Amsoldingen|3633
02-000299|Galgacher (Amsoldingen)|3633
02-001020|Stäghalte (Amsoldingen)|3633
02-1020.2|Stäghalte (Thierachern)|3633
02-001072|Thierachern|3634
02-000964|Schwand (Thierachern)|3634
02-001146|Wahlen (Thierachern)|3634
02-1072.2|Buuchi (Thierachern)|3634
02-001094|Uebeschi|3635
02-000283|Forst (Forst-Längenbühl)|3636
02-000565|Längenbühl (Forst-Längenbühl)|3636
02-000105|Blumenstein|3638
02-000813|Pohlern|3638
02-001242|Zwieselberg (Reutigen)|3645
02-000378|Gwatt (Thun)|3645
02-000379|Gwattstutz (Spiez)|3645
02-000949|Schoren (Thun)|3645
02-000839|Reutigen|3646
02-001006|Spiez|3646
02-000240|Einigen (Spiez)|3646
02-000484|Im Hani (Reutigen)|3646
02-000761|Oberhofen am Thunersee|3652
02-000427|Herzogenacher (Oberhofen am Thunersee)|3652
02-000569|Längenschachen (Oberhofen am Thunersee)|3652
02-000992|Sigriswil|3653
02-000246|Endorf (Sigriswil)|3653
02-000648|Meiersmaad (Sigriswil)|3653
02-001200|Wiler (Sigriswil)|3653
02-000372|Gunten (Sigriswil)|3654
02-000013|Aeschlen ob Gunten (Sigriswil)|3656
02-000856|Ringoldswil (Sigriswil)|3656
02-001088|Tschingel (Sigriswil)|3656
02-000967|Schwanden (Sigriswil)|3657
02-0967.2|Wolfgruebe (Sigriswil)|3657
02-001096|Uetendorf|3658
02-000655|Merligen (Sigriswil)|3658
02-000989|Seftigen|3661
02-000166|Burgistein|3662
02-000375|Gurzelen|3663
02-000309|Geist (Gurzelen)|3663
02-000736|Ober Gurzelen (Gurzelen)|3663
02-000130|Brenzikofen|3665
02-001172|Wattenwil|3665
02-000107|Boden (Brenzikofen)|3665
02-000356|Grundbach (Wattenwil)|3665
02-000658|Mettlen (Wattenwil)|3665
02-000659|Mettliegge (Wattenwil)|3665
02-001045|Stockeren (Wattenwil)|3665
02-000422|Herbligen|3671
02-000420|Helisbüel (Herbligen)|3671
02-000012|Aeschlen (Oberdiessbach)|3672
02-000749|Oberdiessbach|3672
02-000606|Linden|3673
02-000006|Aebersold (Oberhünigen)|3673
02-000101|Bleiken bei Oberdiessbach (Oberdiessbach)|3674
02-001009|Spiezwiler (Spiez)|3700
02-000465|Hondrich (Spiez)|3702
02-000010|Aeschi bei Spiez|3703
02-000011|Aeschiried (Aeschi bei Spiez)|3703
02-000546|Krattigen|3704
02-000271|Faulensee (Spiez)|3705
02-000590|Leissigen|3706
02-000205|Därligen|3707
02-000833|Reichenbach im Kandertal|3711
02-000244|Emdthal (Aeschi bei Spiez)|3711
02-000524|Kien (Reichenbach im Kandertal)|3711
02-000688|Mülenen (Aeschi bei Spiez)|3711|Mülenen (Aeschi bei Spiez)
02-001030|Steineberg (Reichenbach im Kandertal)|3711
02-0688.1|Mülenen (Reichenbach im Kandertal)|3711
02-000295|Frutigen|3714
02-001184|Wengi b. Frutigen (Reichenbach im Kandertal)|3714
02-001210|Winklen (Frutigen)|3714
02-000005|Adelboden|3715
02-000106|Boden (Adelboden)|3715
02-000515|Kandergrund|3716
02-000099|Blausee-Mitholz (Kandergrund)|3717
02-000516|Kandersteg|3718
02-000926|Scharnachtal (Reichenbach im Kandertal)|3722
02-000527|Kiental (Reichenbach im Kandertal)|3723
02-000842|Ried (Frutigen)|3724
02-000004|Achseten (Frutigen)|3725
02-001206|Wimmis|3752
02-000133|Brodhüsi (Wimmis)|3752
02-000142|Brunni (Wimmis)|3752
02-000398|Hasli (Wimmis)|3752
02-000612|Lochmatte (Wimmis)|3752
02-000751|Oberdorf (Wimmis)|3752
02-001112|Unterdorf (Wimmis)|3752
02-000213|Diemtigen|3753
02-000048|Bächlen (Diemtigen)|3753
02-000250|Entschwil (Diemtigen)|3753
02-000335|Grafestei (Diemtigen)|3753
02-000790|Oey (Diemtigen)|3753
02-001226|Zälgli (Diemtigen)|3753
02-000466|Horboden (Diemtigen)|3755
02-001243|Zwischenflüh (Diemtigen)|3756
02-000341|Grimmialp (Diemtigen)|3757
02-000977|Schwenden (Diemtigen)|3757
02-000256|Erlenbach im Simmental|3758
02-000023|Allmenden (Erlenbach im Simmental)|3758
02-000055|Balzenberg (Erlenbach im Simmental)|3758
02-000575|Latterbach (Erlenbach im Simmental)|3758
02-000855|Ringoldingen (Erlenbach im Simmental)|3758
02-001063|Tal (Erlenbach im Simmental)|3758
02-000206|Därstetten|3763
02-000716|Nidflue (Därstetten)|3763
02-000840|Richenbach (Därstetten)|3763
02-001177|Weissenburg (Därstetten)|3764
02-001178|Weissenburgberg (Därstetten)|3764
02-000782|Oberwil im Simmental|3765
02-000114|Boltigen|3766
02-000259|Eschi (Boltigen)|3766
02-000834|Reidenbach (Boltigen)|3766
02-000972|Schwarzenmatt (Boltigen)|3766
02-001175|Weissenbach (Boltigen)|3766
02-001241|Zweisimmen|3770
02-000351|Grubenwald (Zweisimmen)|3770
02-001225|Zälg (Zweisimmen)|3770
02-000097|Blankenburg (Zweisimmen)|3771
02-001017|St. Stephan|3772
02-000639|Matten (St. Stephan)|3772
02-000592|Lenk|3775
02-000350|Grossi Zälg (Lenk)|3775
02-000789|Oeschseite (Zweisimmen)|3776
02-000909|Saanenmöser (Saanen)|3777
02-000945|Schönried (Saanen)|3778
02-000362|Gstaad (Saanen)|3780
02-001091|Turbach (Saanen)|3781
02-000578|Lauenen|3782
02-000355|Grund b. Gstaad (Saanen)|3783
02-000365|Gsteig|3784
02-000276|Feutersoey (Gsteig)|3784
02-000492|Interlaken|3800
02-000068|Beatenberg|3800
02-000640|Matten bei Interlaken|3800
02-001117|Unterseen|3800
02-000128|Breitlauenen (Gsteigwiler)|3800
02-001011|Spirenwald (Beatenberg)|3800
02-001057|Sundlauenen (Beatenberg)|3800
02-000342|Grindelwald|3801
02-000583|Lauterbrunnen|3801
02-001152|Waldegg (Beatenberg)|3803
02-000382|Habkern|3804
02-000113|Bolsiten (Habkern)|3804
02-000116|Bort (Habkern)|3804
02-000980|Schwendi (Habkern)|3804
02-000328|Goldswil (Ringgenberg)|3805
02-000854|Ringgenberg|3805
02-000115|Bönigen|3806
02-000496|Iseltwald|3807
02-001197|Wilderswil|3812
02-000920|Saxeten|3813
02-000366|Gsteigwiler|3814
02-000371|Gündlischwand|3815
02-001240|Zweilütschinen (Gündlischwand)|3815
02-000622|Lütschental|3816
02-000168|Burglauenen (Grindelwald)|3816
02-000498|Isenfluh (Lauterbrunnen)|3822
02-001182|Wengen (Lauterbrunnen)|3823
02-001027|Stechelberg (Lauterbrunnen)|3824
02-000700|Mürren (Lauterbrunnen)|3825
02-000317|Gimmelwald (Lauterbrunnen)|3826
02-000722|Niederried bei Interlaken|3853
02-000773|Oberried am Brienzersee|3854
02-000131|Brienz|3855
02-000968|Schwanden bei Brienz|3855
02-000047|Axalp (Brienz)|3855
02-000229|Ebligen (Oberried am Brienzersee)|3855
02-000526|Kienholz (Brienz)|3855
02-000132|Brienzwiler|3856
02-000652|Meiringen|3857
02-001029|Stein (Meiringen)|3857
02-000450|Hofstetten bei Brienz|3858
02-000298|Gadmen (Innertkirchen)|3860
02-000928|Schattenhalb|3860
02-000297|Furen (Innertkirchen)|3860
02-000308|Geissholz (Schattenhalb)|3860
02-000869|Rosenlaui (Schattenhalb)|3860
02-000490|Innertkirchen|3862
02-000702|Nessental (Innertkirchen)|3863
02-000377|Guttannen|3864
23-000395|Oberwald (Obergoms)|3864
02-000108|Boden (Guttannen)|3864
23-000075|Brig-Glis|3900
23-000074|Brigerbad (Brig-Glis)|3900
23-000199|Gamsen (Brig-Glis)|3900
23-000440|Ried-Brig|3900
23-000047|Birgisch (Naters)|3901
23-000374|Mund (Naters)|3901
23-000598|Zwischbergen|3901
23-000206|Glis (Brig-Glis)|3902
23-000378|Naters|3904
23-000450|Saas-Almagell|3905|Saas Almagell
23-000452|Saas-Fee|3906|Saas Fee
23-000476|Simplon|3907
23-000451|Saas-Balen|3908|Saas Balen
23-000453|Saas-Grund|3910|Saas Grund
23-000514|Termen|3912
23-000447|Rosswald (Termen)|3913
23-000033|Belalp (Naters)|3914
23-000051|Blatten (Naters)|3914
23-000177|Ferden|3916
23-000241|Kippel|3917
23-000209|Goppenstein (Ferden)|3917
23-000584|Lötschen (Wiler)|3918|Wiler Lötschen
23-000583|Wiler|3918
23-000052|Blatten|3919
23-000593|Zermatt|3920
23-000156|Eisten|3922
23-000157|Embd|3922
23-000488|Stalden|3922
23-000240|Kalpetran (Embd)|3922
23-000517|Törbel|3923
23-000485|St. Niklaus|3924
23-000212|Grächen|3925
23-000228|Herbriggen (St. Niklaus)|3927
23-000427|Randa|3928
23-000511|Täsch|3929
23-000573|Visp|3930
23-000171|Eyholz (Visp)|3930
23-000272|Lalden|3931
23-000574|Visperterminen|3932
23-000490|Staldenried|3933
23-000590|Zeneggen|3934
23-000080|Bürchen|3935
23-000028|Baltschieder|3937
23-000018|Ausserberg|3938
23-000153|Eggerberg|3939
23-000492|Steg (Steg-Hohtenn)|3940
23-000383|Niedergesteln|3942
23-000430|Raron|3942
23-000484|St. German (Raron)|3942
23-000529|Turtig (Raron)|3942
23-000154|Eischoll|3943
23-000538|Unterbäch|3944
23-000068|Bratsch (Gampel-Bratsch)|3945
23-000197|Gampel (Gampel-Bratsch)|3945
23-000159|Engersch (Gampel-Bratsch)|3945
23-000382|Niedergampel (Gampel-Bratsch)|3945
23-000530|Turtmann (Turtmann-Unterems)|3946
23-000221|Gruben (Oberems)|3946
23-000510|Tännu (Turtmann-Unterems)|3946
23-000163|Ergisch|3947
23-000392|Oberems|3948
23-000539|Unterems (Turtmann-Unterems)|3948
23-000231|Hohtenn (Steg-Hohtenn)|3949
23-000001|Agarn|3951
23-000321|Leuk|3951
23-000507|Susten (Leuk)|3952
23-000235|Inden|3953
23-000544|Varen|3953
23-000002|Albinen|3954
23-000322|Leukerbad|3954
23-000226|Guttet-Feschel|3956
23-000179|Feschel (Guttet-Feschel)|3956
23-000165|Erschmatt (Leuk)|3957
23-000474|Sierre|3960
23-000365|Crans-Montana (Crans-Montana)|3960
23-000428|Randogne (Crans-Montana)|3960
23-000055|Bluche (Crans-Montana)|3960
23-000133|Corin-de-la-Crête (Crans-Montana)|3960
23-000331|Loc (Crans-Montana)|3960
23-000367|Montana-Village (Crans-Montana)|3960
23-000388|Niouc (Anniviers)|3960
23-000457|Saint-Luc (Anniviers)|3960
23-000022|Ayer (Anniviers)|3961
23-000095|Chandolin (Anniviers)|3961
23-000218|Grimentz (Anniviers)|3961
23-000497|Saint-Jean (Anniviers)|3961|St-Jean
23-000499|Saint-Luc (Anniviers)|3961|St-Luc
23-000576|Vissoie (Anniviers)|3961
23-000174|Fang (Anniviers)|3961
23-000594|Zinal (Anniviers)|3961
23-000006|Aminona (Crans-Montana)|3963
23-000029|Ban (Crans-Montana)|3963
23-000135|Crans-sur-Sierre (Crans-Montana)|3963|Crans-sur-Sierre (Chermignon)
23-000366|Montana-Vermala (Crans-Montana)|3963
23-000397|Ollon (Crans-Montana)|3963
23-0297.1|La Délége (Lens)|3963
23-000116|Chippis (Chippis)|3965
23-000082|Chalais|3966
23-000432|Réchy (Chalais)|3966
23-000551|Vercorin (Chalais)|3967
23-000564|Veyras (Noble-Contrée)|3968
23-000459|Salgesch|3970
23-000109|Chermignon (Crans-Montana)|3971
23-000111|Chermignon d'en Haut (Crans-Montana)|3971
23-000355|Miège (Noble-Contrée)|3972
23-000361|Mollens (Crans-Montana)|3972
23-000547|Venthône (Noble-Contrée)|3973
23-000390|Noës (Sierre)|3976
23-000214|Granges (Sierre)|3977
23-000187|Flanthey (Lens)|3978
23-000220|Grône|3979
23-000049|Bitsch|3982
23-000048|Bister|3983
23-000183|Filet (Mörel-Filet)|3983
23-000210|Goppisberg (Riederalp)|3983
23-000216|Greich (Riederalp)|3983
23-000370|Mörel (Mörel-Filet)|3983
23-000181|Fiesch|3984
23-000182|Fieschertal|3984
23-000201|Geschinen (Goms)|3985
23-000375|Münster (Goms)|3985
23-000442|Ried-Mörel (Riederalp)|3986
23-000441|Riederalp|3987
23-000393|Obergesteln (Obergoms)|3988
23-000532|Ulrichen (Obergoms)|3988
23-000054|Blitzingen (Goms)|3989
23-000213|Grafschaft (Goms)|3989
23-000387|Niederwald (Goms)|3989
23-000040|Biel (Goms)|3989
23-000445|Ritzingen (Goms)|3989
23-000036|Betten (Bettmeralp)|3991
23-000037|Bettmeralp|3992
23-000217|Grengiols|3993
23-000276|Lax|3994
23-000340|Martisberg (Bettmeralp)|3994
23-000019|Ausserbinn (Ernen)|3995
23-000164|Ernen|3995
23-000373|Mühlebach (Ernen)|3995
23-000493|Steinhaus (Ernen)|3995
23-000043|Binn|3996
23-000034|Bellwald|3997
23-000207|Gluringen (Goms)|3998
23-000433|Reckingen (Goms)|3998
12-000003|Basel|4001
12-000001|Am Ring (Basel)|4051
12-000009|Grossbasel Altstadt (Basel)|4051
12-000012|Innenstadt (Basel)|4051
12-000025|Vorstädte (Basel)|4051
12-000005|Breite (Basel)|4052
12-000022|St. Alban (Basel)|4052
13-000094|St. Jakob (Münchenstein)|4052
12-000010|Gundeldingen (Basel)|4053
12-000002|Bachletten (Basel)|4054
12-000008|Gotthelf (Basel)|4054
12-000013|Iselin (Basel)|4055
12-000024|St. Johann (Basel)|4055
12-000017|Kleinhüningen (Basel)|4056
12-000018|Klybeck (Basel)|4056
12-000014|Kleinbasel Altstadt (Basel)|4057
12-000016|Kleinbasel West (Basel)|4057
12-000007|Clara (Basel)|4058
12-000015|Hirzbrunnen (Basel)|4058
12-000021|Rosental (Basel)|4058
12-000026|Wettstein (Basel)|4058
12-000006|Bruderholz (Basel)|4059
13-000014|Binningen|4101
13-000018|Bottmingen|4103
13-000074|Oberwil|4104
13-000013|Biel-Benken|4105
13-000098|Therwil|4106
13-000034|Ettingen|4107
11-000252|Witterswil|4108
11-000021|Bättwil|4112
11-000066|Hofstetten-Flüh|4112
11-000142|Mariastein (Metzerlen-Mariastein)|4115
11-000146|Metzerlen (Metzerlen-Mariastein)|4116
13-000024|Burg im Leimental|4117
11-000196|Rodersdorf|4118
13-000002|Allschwil|4123
13-000089|Schönenbuch|4124
12-000020|Riehen|4125
12-000004|Bettingen|4126
12-000023|St. Chrischona (Bettingen)|4126
13-000015|Birsfelden|4127
13-000063|Muttenz|4132
13-000091|Schweizerhalle (Muttenz)|4132
13-000007|Augst (Pratteln)|4133
13-000078|Pratteln|4133
13-000062|Münchenstein|4142
11-000050|Dornach|4143
13-000006|Arlesheim|4144
11-000072|Gempen|4145
11-000100|Hochwald|4146
13-000001|Aesch|4147
13-000032|Duggingen|4147
13-000031|Dornachbrugg (Aesch)|4147
13-000077|Pfeffingen|4148
13-000082|Reinach|4153
13-000040|Grellingen|4203
11-000094|Himmelried|4204
11-000219|Steffen (Himmelried)|4204
11-000209|Seewen|4206
13-000019|Bretzwil|4207
11-000164|Nunningen|4208
11-000057|Engi (Nunningen)|4208
11-000195|Roderis (Nunningen)|4208
13-000111|Zwingen|4222
13-000016|Blauen|4223
13-000064|Nenzlingen|4224
13-000020|Brislach|4225
11-000032|Breitenbach|4226
11-000041|Büsserach|4227
11-000060|Erschwil|4228
11-000022|Beinwil|4229
11-000064|Fehren|4232
11-000144|Meltingen|4233
11-000257|Zullwil|4234
13-000052|Laufen|4242
13-000030|Dittingen|4243
13-000085|Röschenz|4244
11-000118|Kleinlützel|4245
11-000169|Ober Huggerwald (Kleinlützel)|4245
13-000103|Wahlen|4246
11-000077|Grindel|4247
11-000020|Bärschwil|4252
11-000236|Vorder Wiler (Bärschwil)|4252
13-000056|Liesberg|4253
13-000073|Oberrüti (Liesberg)|4253
13-000008|Augst|4302
19-000252|Kaiseraugst|4303
13-000039|Giebenach|4304
13-000005|Arisdorf|4305
19-000395|Olsberg|4305
19-000416|Rheinfelden|4310
19-000292|Magden|4312
19-000311|Möhlin|4313
19-000418|Riburg (Möhlin)|4313
19-000613|Zeiningen|4314
19-000624|Zuzgen|4315
19-000206|Hellikon|4316
19-000578|Wegenstetten|4317
19-000321|Mumpf|4322
19-000571|Wallbach|4323
19-000380|Obermumpf|4324
19-000461|Schupfart|4325
19-000487|Stein|4332
19-000322|Münchwilen|4333
19-000477|Sisseln|4334
13-000036|Frenkendorf|4402
13-000057|Liestal|4410
13-000092|Seltisberg|4411
11-000162|Nuglar (Nuglar-St. Pantaleon)|4412
11-000039|Büren|4413
13-000037|Füllinsdorf|4414
13-000053|Lausen|4415
13-000022|Bubendorf|4416
13-000109|Ziefen|4417
13-000081|Reigoldswil|4418
13-000058|Lupsingen|4419
11-0162.1|St. Pantanleon (Nuglar-St. Pantaleon)|4421
13-000043|Hersberg|4423
13-000004|Arboldswil|4424
13-000100|Titterten|4425
13-000054|Lauwil|4426
13-000011|Bennwil|4431
13-000049|Lampenberg|4432
13-000079|Ramlinsburg|4433
13-000045|Hölstein|4434
13-000069|Niederdorf|4435
13-000055|Liedertswil|4436
13-000072|Oberdorf|4436
13-000104|Waldenburg|4437
13-000050|Langenbruck|4438
13-000099|Thürnen|4441
13-000028|Diepflingen|4442
13-000107|Wittinsburg|4443
13-000038|Gelterkinden|4444
13-000087|Rümlingen|4444
13-000060|Mättenberg (Rümlingen)|4444
13-000041|Häfelfingen|4445
13-000023|Buckten|4446
13-000047|Känerkinden|4447
13-000051|Läufelfingen|4448
13-000029|Dietisberg (Diegten)|4448
13-000093|Sissach|4450
13-000106|Wintersingen|4451
13-000046|Itingen|4452
13-000070|Nusshof|4453
13-000110|Zunzgen|4455
13-000097|Tenniken|4456
13-000027|Diegten|4457
13-000033|Eptingen|4458
13-000017|Böckten|4461
13-000083|Rickenbach|4462
13-000025|Buus|4463
13-000059|Maisprach|4464
13-000042|Hemmiken|4465
13-000076|Ormalingen|4466
13-000086|Rothenfluh|4467
11-000117|Kienberg|4468
13-000003|Anwil|4469
13-000096|Tecknau|4492
13-000105|Wenslingen|4493
13-000075|Oltingen|4494
13-000108|Zeglingen|4495
13-000048|Kilchberg|4496
13-000088|Rünenberg|4497
11-000211|Solothurn|4500
11-000023|Bellach|4512
11-000126|Langendorf|4513
11-000133|Lommiswil|4514
11-000175|Oberdorf|4515
11-000201|Rüttenen|4522
11-0201.1|Oberrüttenen (Rüttenen)|4522
11-000161|Niederwil (Riedholz)|4523
11-000014|Balm bei Günsberg|4524
11-000080|Günsberg|4524
11-000016|Balmberg (Balm bei Günsberg)|4524
11-000256|Zuchwil|4528
11-000213|St. Niklaus (Feldbrunnen-St. Niklaus)|4532
11-000065|Feldbrunnen (Feldbrunnen-St. Niklaus)|4532
11-000194|Riedholz|4533
11-000012|Attisholz (Riedholz)|4533
11-000098|Hinteres Riedholz (Riedholz)|4533
11-000067|Flumenthal|4534
11-000109|Hubersdorf|4535
11-000114|Kammersrohr|4535
02-000043|Attiswil|4536
02-001193|Wiedlisbach|4537
02-000741|Oberbipp|4538
02-000269|Farnern|4539
02-000891|Rumisberg|4539
11-000136|Luterbach|4542
11-000047|Deitingen|4543
11-000248|Wilihof (Deitingen)|4543
11-000048|Derendingen|4552
11-000222|Subingen|4553
11-000062|Etziken|4554
11-000111|Hüniken|4554
11-000002|Aeschi|4556
11-000030|Bolken|4556
11-000220|Steinhof (Aeschi)|4556
11-000040|Burgäschi (Aeschi)|4556
11-000106|Horriwil|4557
11-000092|Hersiwil (Drei Höfe)|4558
11-000249|Winistorf (Drei Höfe)|4558
11-000090|Heinrichswil (Drei Höfe)|4558
11-000025|Biberist|4562
11-000073|Gerlafingen|4563
11-000178|Obergerlafingen|4564
02-001230|Zielebach|4564
11-000190|Recherswil|4565
11-000085|Halten (Kriegstetten)|4566
11-000122|Kriegstetten|4566
11-000182|Oekingen (Kriegstetten)|4566
11-000138|Lüterkofen-Ichertswil|4571
11-000112|Ichertswil (Lüterkofen-Ichertswil)|4571
11-000131|Lohn-Ammannsegg|4573
11-000011|Ammansegg (Lohn-Ammannsegg)|4573
11-000135|Lüsslingen (Lüsslingen-Nennigkofen)|4574
11-000154|Nennigkofen (Lüsslingen-Nennigkofen)|4574
11-000226|Tscheppach (Buchegg)|4576
11-000093|Hessigkofen (Buchegg)|4577
11-000026|Bibern (Buchegg)|4578
11-000074|Gossliwil (Buchegg)|4579
11-000123|Küttigkofen (Buchegg)|4581
11-000034|Brügglen (Buchegg)|4582
11-000003|Aetigkofen (Buchegg)|4583
11-000150|Mühledorf (Buchegg)|4583
11-000140|Lüterswil-Gächliwil (Buchegg)|4584
11-000070|Gächliwil (Buchegg)|4584
11-000027|Biezwil|4585
11-000125|Kyburg-Buchegg (Buchegg)|4586
11-000004|Aetingen (Buchegg)|4587
11-000180|Oberramsern (Messen)|4588
11-000231|Unterramsern|4588
11-000033|Brittern (Buchegg)|4588
11-000185|Olten|4600
11-000241|Wangen bei Olten|4612
11-000119|Kleinwangen (Wangen bei Olten)|4612
11-000192|Rickenbach|4613
11-000218|Steckenberg (Rickenbach)|4613
11-000084|Hägendorf|4614
11-000006|Allerheiligenberg (Hägendorf)|4615
11-000115|Kappel|4616
11-000081|Gunzgen|4617
11-000031|Boningen|4618
11-000052|Egerkingen|4622
11-000156|Neuendorf|4623
11-000086|Härkingen|4624
11-000172|Oberbuchsiten|4625
11-000158|Niederbuchsiten|4626
11-000253|Wolfwil|4628
11-000068|Fulenbach|4629
11-000225|Trimbach|4632
11-000087|Hauenstein-Ifenthal|4633
11-000113|Ifenthal (Hauenstein-Ifenthal)|4633
11-000251|Wisen|4634
11-000250|Winznau|4652
11-000179|Obergösgen|4653
11-000134|Lostorf|4654
11-000141|Mahren (Lostorf)|4654
11-000197|Rohr (Stüsslingen)|4655
11-000221|Stüsslingen|4655
11-000216|Starrkirch-Wil|4656
11-000051|Dulliken|4657
11-000046|Däniken|4658
11-000078|Grod (Gretzenbach)|4658
19-000002|Aarburg|4663
19-000393|Oftringen|4665
11-000183|Oensingen|4702
11-000116|Kestenholz|4703
02-000717|Niederbipp|4704
02-001215|Wolfisberg (Niederbipp)|4704
11-000017|Balsthal|4710
11-000127|Laupersdorf|4712
11-000105|Höngen (Laupersdorf)|4712
11-000143|Matzendorf|4713
11-000151|Müli (Matzendorf)|4713
11-000001|Aedermannsdorf|4714
11-000091|Herbetswil|4715
11-000071|Gänsbrunnen (Welschenrohr-Gänsbrunnen)|4716
11-000245|Welschenrohr (Welschenrohr-Gänsbrunnen)|4716
11-000189|Ramiswil (Mümliswil-Ramiswil)|4717
11-000153|Mümliswil (Mümliswil-Ramiswil)|4717
11-000104|Holderbank|4718
19-000618|Zofingen|4800
19-000491|Strengelbach|4802
19-000559|Vordemwald|4803
19-000077|Brittnau|4805
03-000343|Wikon|4806
19-000516|Uerkheim|4812
19-000319|Mühlethal (Zofingen)|4812
19-000333|Neudorf (Uerkheim)|4812
19-000365|Oberdorf (Uerkheim)|4812
19-000071|Bottenwil|4814
19-000427|Rothrist|4852
19-000157|Fleckenhausen (Rothrist)|4852
19-000173|Gfill (Rothrist)|4852
19-000443|Säget (Rothrist)|4852
19-000324|Murgenthal|4853
19-000036|Balzenwil (Murgenthal)|4853
19-000222|Hohwart (Murgenthal)|4853
19-000422|Riken (Murgenthal)|4853
19-000573|Walliswil (Murgenthal)|4853
02-000768|Obermurgenthal (Wynau)|4853
19-000177|Glashütten (Murgenthal)|4856
02-000570|Langenthal|4900
02-000974|Schwarzhäusern|4911
02-000884|Ruefshusen (Schwarzhäusern)|4911
02-000003|Aarwangen|4912
02-000651|Meiniswil (Aarwangen)|4912
02-000059|Bannwil|4913
02-000953|Schriberweid (Bannwil)|4913
02-001025|Stalten (Bannwil)|4913
02-001208|Winkel (Bannwil)|4913
02-000861|Roggwil|4914
02-000135|Brüel (Roggwil)|4914
02-000513|Kaltenherberg (Roggwil)|4914
03-000223|Pfaffnau|4915
03-000273|Schuelerslehn (Pfaffnau)|4915
03-000292|St. Urban (Pfaffnau)|4915
02-001118|Untersteckholz (Langenthal)|4916
02-000191|Chlyrot (Langenthal)|4916
02-000916|Sängi (Langenthal)|4916
02-000171|Busswil bei Melchnau|4917
02-000653|Melchnau|4917
02-000124|Breitacher (Busswil bei Melchnau)|4917
02-000483|Im Gjuch (Melchnau)|4917
02-000835|Reisiswil|4919
02-001077|Thunstetten|4922
02-000175|Bützberg (Thunstetten)|4922
02-000282|Forst (Thunstetten)|4922
02-000443|Hof (Thunstetten)|4922
02-000673|Moos (Thunstetten)|4922
02-001224|Wyssenried (Thunstetten)|4922
02-001220|Wynau|4923
02-000015|Ägerten (Wynau)|4923
02-000776|Obersteckholz (Langenthal)|4924
02-000376|Gutenburg (Madiswil)|4932
02-000616|Lotzwil|4932
02-000904|Rütschelen|4933
02-000076|Berg (Rütschelen)|4933
02-000628|Madiswil|4934
02-000315|Ghürn (Madiswil)|4934
02-000641|Mättenbach (Madiswil)|4934
02-001223|Wyssbach (Madiswil)|4934
02-000589|Leimiswil (Madiswil)|4935
02-000607|Lindenholz (Madiswil)|4935
02-000534|Kleindietwil (Madiswil)|4936
02-000218|Dietwilschynen (Madiswil)|4936
02-001124|Ursenbach|4937
02-000619|Lünschberg (Ursenbach)|4937
02-000907|Ryschberg (Ursenbach)|4937
02-001111|Unterdorf (Ursenbach)|4937
02-000862|Rohrbach|4938
02-000864|Rohrbachgraben|4938
02-000122|Brand (Rohrbach)|4938
02-000999|Sossau (Rohrbach)|4938
02-001080|Toggiburg (Rohrbach)|4938
02-001149|Wald (Rohrbachgraben)|4938
02-000788|Oeschenbach|4943
02-000102|Bleuen (Oeschenbach)|4943
02-000445|Hofen (Ursenbach)|4943
02-001238|Zulligen (Oeschenbach)|4943
02-000046|Auswil|4944
02-000037|Ärbolligen (Auswil)|4944
02-001106|Unter - Auswil (Auswil)|4944
02-000479|Huttwil|4950
02-000252|Eriswil|4952
02-001222|Wyssachen|4954
02-000329|Gondiswil|4955
02-001024|Staldershus (Gondiswil)|4955
19-000001|Aarau|5000
19-0425.2|Telli (Aarau)|5004
11-000058|Eppenberg (Eppenberg-Wöschnau)|5012
11-000207|Schönenwerd|5012
11-000193|Riedbrunnen (Schönenwerd)|5012
11-000254|Wöschnau (Eppenberg-Wöschnau)|5012
11-000160|Niedergösgen|5013
11-000076|Gretzenbach|5014
11-000159|Niedererlinsbach (Erlinsbach)|5015
11-000177|Obererlinsbach (Erlinsbach)|5015
19-000143|Erlinsbach|5017
19-000522|Untererlinsbach (Erlinsbach)|5018
19-000273|Küttigen|5022
19-000426|Rombach (Küttigen)|5022
19-000054|Biberstein|5023
19-000112|Densbüren|5025
19-000024|Asp (Densbüren)|5025
19-000211|Herznach (Herznach-Ueken)|5027
19-000515|Ueken (Herznach-Ueken)|5028
19-000425|Aarau Rohr (Aarau)|5032
19-000083|Buchs|5033
19-000493|Suhr|5034
19-000540|Unterentfelden|5035
19-000369|Oberentfelden|5036
19-000316|Muhen|5037
19-000458|Schöftland|5040
19-000217|Hirschthal|5042
19-000227|Holziken|5043
19-000454|Schlossrued|5044
19-000456|Schmiedrued|5046
19-000246|Innere Schiltwald (Schmiedrued)|5046
19-000567|Walde (Schmiedrued)|5046
19-000482|Staffelbach|5053
19-000605|Wittwil (Staffelbach)|5053
19-000261|Kirchleerau|5054
19-000313|Moosleerau|5054
19-000025|Attelwil (Reitnau)|5056
19-000408|Reitnau|5057
19-000593|Wiliberg|5058
19-000373|Oberhof|5062
19-000609|Wölflinswil|5063
19-000604|Wittnau|5064
19-000159|Frick|5070
19-000392|Oeschgen|5072
19-000174|Gipf-Oberfrick|5073
19-000138|Eiken|5074
19-000231|Hornussen (Böztal)|5075
19-000073|Bözen (Böztal)|5076
19-000139|Elfingen (Böztal)|5077
19-000129|Effingen (Böztal)|5078
19-000101|Chästel (Böztal)|5078
19-000612|Zeihen|5079
19-000354|Oberzeihen (Zeihen)|5079
19-000278|Laufenburg|5080
19-000254|Kaisten|5082
19-000249|Ittenthal (Kaisten)|5083
19-000495|Sulz (Laufenburg)|5084
19-000417|Rheinsulz (Laufenburg)|5084
19-000434|Rupperswil|5102
19-000591|Wildegg (Möriken-Wildegg)|5103
19-000314|Möriken (Möriken-Wildegg)|5103
19-000028|Auenstein|5105
19-000552|Veltheim|5105
19-000450|Schinznach-Dorf (Schinznach)|5107
19-000371|Oberflachs (Schinznach)|5108
19-000509|Thalheim|5112
19-000223|Holderbank|5113
19-000449|Schinznach-Bad (Brugg)|5116
19-000078|Brugg|5200
19-000594|Windisch|5200
19-000204|Hausen|5212
19-000555|Villnachern (Brugg)|5213
19-000518|Umiken (Brugg)|5222
19-000423|Riniken|5223
19-000510|Tiefgrueb (Riniken)|5223
19-000356|Oberbözberg (Bözberg)|5225
19-000514|Überthal (Bözberg)|5225
19-000164|Gallenkirch (Bözberg)|5225
19-000288|Linn (Bözberg)|5225
19-000529|Unterbözberg (Bözberg)|5225
19-000489|Stilli (Villigen)|5233
19-000553|Villigen|5234
19-000431|Rüfenach|5235
19-000214|Hinter Rein (Rüfenach)|5235
19-000560|Vorder Rein (Rüfenach)|5235
19-000411|Remigen|5236
19-000312|Mönthal|5237
19-000018|Ampferen (Mönthal)|5237
19-000059|Birr|5242
19-000291|Lupfig|5242
19-000320|Mülligen|5243
19-000060|Birrhard|5244
19-000188|Habsburg|5245
19-000446|Scherz (Lupfig)|5246
19-000166|Gansingen|5272
19-000165|Galten (Gansingen)|5272
19-000374|Oberhofen (Mettauertal)|5273
19-000307|Mettau (Mettauertal)|5274
19-000144|Etzgen (Mettauertal)|5275
19-000590|Wil (Mettauertal)|5276
19-000232|Hottwil (Mettauertal)|5277
19-000512|Turgi (Baden)|5300
19-000142|Ennetturgi (Untersiggenthal)|5300
19-000557|Vogelsang (Gebenstorf)|5300
19-000548|Untersiggenthal|5301
19-000610|Würenlingen|5301
19-000473|Siggenthal Station (Würenlingen)|5301
19-000140|Endingen|5304
19-000539|Unterendingen (Endingen)|5305
19-000505|Tegerfelden|5306
19-000125|Döttingen|5312
19-000265|Klingnau|5313
19-000072|Böttstein|5314
19-000264|Kleindöttingen (Böttstein)|5314
19-000284|Leuggern|5316
19-000145|Etzwil (Leuggern)|5316
19-000151|Felsenau (Leuggern)|5316
19-000175|Gippingen (Leuggern)|5316
19-000190|Hagenfirst (Leuggern)|5316
19-000451|Schlatt (Leuggern)|5316
19-000212|Hettenschwil (Leuggern)|5317
19-000294|Mandach|5318
19-000267|Koblenz|5322
19-000421|Rietheim (Zurzach)|5323
19-000163|Full-Reuenthal|5324
19-000162|Full (Full-Reuenthal)|5324
19-000280|Leibstadt|5325
19-000466|Schwaderloch|5326
19-000623|Bad Zurzach (Zurzach)|5330
19-000409|Rekingen (Zurzach)|5332
19-000034|Baldingen (Zurzach)|5333
19-000065|Böbikon (Zurzach)|5334
19-000032|Baden|5400
19-000009|Allmend (Baden)|5400
19-000080|Brunnmatt (Baden)|5400
19-000099|Chappelerhof (Baden)|5400
19-000110|Dättwil (Baden)|5400
19-000300|Meierhof (Baden)|5400
19-000323|Münzlishausen (Baden)|5400
19-000438|Rütihof (Baden)|5406
19-000141|Ennetbaden|5408
19-000168|Gebenstorf|5412
19-000058|Birmenstorf|5413
19-000326|Müsle (Birmenstorf)|5413
19-000384|Obersiggenthal|5415
19-000210|Hertenstein (Obersiggenthal)|5415
19-000420|Rieden (Obersiggenthal)|5415
19-000260|Kirchdorf (Obersiggenthal)|5416
19-000134|Ehrendingen|5420
19-000158|Freienwil|5423
19-000457|Schneisingen|5425
19-000282|Lengnau|5426
19-000584|Wettingen|5430
19-000334|Neuenhof|5432
19-000611|Würenlos|5436
19-000156|Fislisbach|5442
19-000338|Niederrohrdorf|5443
19-000228|Holzrüti (Niederrohrdorf)|5443
19-000556|Vogelrüti (Niederrohrdorf)|5443
19-000272|Künten|5444
19-000132|Eggenwil|5445
19-000381|Oberrohrdorf|5452
19-000410|Remetschwil|5453
19-000094|Busslingen (Remetschwil)|5453
19-000470|Sennhof (Remetschwil)|5453
19-000043|Bellikon|5454
19-000475|Siglistorf|5462
19-000602|Wislikofen (Zurzach)|5463
19-000432|Rümikon (Zurzach)|5464
19-000302|Mellikon|5465
19-000253|Kaiserstuhl (Zurzach)|5466
19-000155|Fisibach|5467
19-000240|Hunzenschwil|5502
19-000445|Schafisheim|5503
19-000397|Othmarsingen|5504
19-000079|Brunegg|5505
19-000293|Mägenwil|5506
19-000303|Mellingen|5507
19-000607|Wohlenschwil|5512
19-000191|Hägglingen|5522
19-000499|Tägerig|5522
19-000093|Büschikon (Tägerig)|5522
19-000437|Rüti (Hägglingen)|5522
19-000339|Niederwil|5524
19-000329|Nesselnbach (Niederwil)|5524
19-000178|Gnadental (Niederwil)|5524
19-000154|Fischbach-Göslikon|5525
19-000283|Lenzburg|5600
19-000017|Ammerswil|5600
19-000485|Staufen|5603
19-000207|Hendschiken|5604
19-000124|Dottikon|5605
19-000115|Dintikon|5606
19-000488|Stetten|5608
19-000606|Wohlen|5610
19-000019|Anglikon (Wohlen)|5611
19-000554|Villmergen|5612
19-000213|Hilfikon (Villmergen)|5613
19-000444|Sarmenstorf|5614
19-000147|Fahrwangen|5615
19-000301|Meisterschwanden|5616
19-000507|Tennwil (Meisterschwanden)|5617
19-000052|Bettwil|5618
19-000095|Büttikon|5619
19-000517|Uezwil|5619
19-000076|Bremgarten|5620
19-000622|Zufikon|5621
19-000574|Waltenschwil|5622
19-000070|Boswil|5623
19-000088|Bünzen|5624
19-000569|Waldhäusern (Bünzen)|5624
19-000255|Kallern|5625
19-000350|Ober Niesenberg (Kallern)|5625
19-000483|Staffeln (Bremgarten)|5626
19-000051|Besenbüren|5627
19-000021|Aristau|5628
19-000061|Birri (Aristau)|5628
19-000013|Althäusern (Aristau)|5628
19-000325|Muri|5630
19-000096|Buttwil|5632
19-000306|Merenschwand|5634
19-000419|Rickenbach (Merenschwand)|5634
19-000044|Benzenschwil (Merenschwand)|5636
19-000572|Wallenschwil (Beinwil)|5636
19-000041|Beinwil|5637
19-000170|Geltwil|5637
19-000317|Mühlau|5642
19-000476|Sins|5643
19-000007|Alikon (Sins)|5643
19-000167|Gärischwil (Sins)|5643
19-000224|Holderstock (Sins)|5643
19-000297|Meienberg (Sins)|5643
19-000029|Auw|5644
19-000435|Rüstenschwil (Auw)|5644
19-000004|Aettenschwil (Sins)|5645
19-000003|Abtwil|5646
19-000382|Oberrüti|5647
19-000337|Niederlenz|5702
19-000472|Seon|5703
19-000133|Egliswil|5704
19-000193|Hallwil|5705
19-000069|Boniswil|5706
19-000469|Seengen|5707
19-000062|Birrwil|5708
19-000042|Beinwil am See|5712
19-000183|Gränichen|5722
19-000508|Teufenthal|5723
19-000127|Dürrenäsch|5724
19-000285|Leutwil|5725
19-000543|Unterkulm|5726
19-000376|Oberkulm|5727
19-000180|Gontenschwil|5728
19-000616|Zetzwil|5732
19-000281|Leimbach|5733
19-000407|Reinach|5734
03-000225|Pfeffikon (Rickenbach)|5735
19-000090|Burg (Menziken)|5736
19-000305|Menziken|5737
19-000268|Kölliken|5742
19-000442|Safenwil|5745
11-000240|Walterswil|5746
11-000056|Engelberg (Dulliken)|5746
11-000198|Rothacker (Walterswil)|5746
03-000165|Luzern|6000
03-000021|Baselstrasse-Bernstrasse (Luzern)|6003
03-000035|Bruch–Gibraltar (Luzern)|6003
03-000113|Hirschmatt-Kleinstadt (Luzern)|6003
03-000193|Neustadt-Voltastrasse (Luzern)|6003
03-000214|Obergütsch-Untergütsch (Luzern)|6003
03-000010|Altstadt-Wey (Luzern)|6004
03-000030|Bramberg-St.Karli (Luzern)|6004
03-000116|Hochwacht-Zürichstrasse (Luzern)|6004
03-000139|Kantonsspital-Ibach (Luzern)|6004
03-000168|Maihof-Rotsee (Luzern)|6004
03-000005|Allmend (Luzern)|6005
03-000149|Langensand-Matthof (Luzern)|6005
03-000213|Obergrund-Allmend (Luzern)|6005
03-000297|Sternmatt-Hochrüti (Luzern)|6005
03-000322|Unterlachen-Tribschen (Luzern)|6005
03-000125|Horw|6005
03-000140|Kastanienbaum (Horw)|6005
03-000290|St. Niklausen (Horw)|6005
03-000022|Bellerive-Schlössli (Luzern)|6006
03-000098|Halde-Lützelmatt (Luzern)|6006
03-000166|Dreilinden/Südost (Luzern)|6006
03-000219|Oberseeburg-Rebstock (Luzern)|6006
03-000354|Würzenbach-Schädrüti (Luzern)|6006
03-000338|Wesemlin-Dreilinden (Luzern)|6010
03-000145|Kriens|6010
03-000059|Eichhof (Kriens)|6010
03-000217|Obernau (Kriens)|6012
03-000278|Schwarzenberg|6013
03-000060|Eigenthal (Schwarzenberg)|6013
03-000154|Lifelen (Schwarzenberg)|6013
03-000158|Littau (Luzern)|6014
03-000251|Roten (Luzern)|6014
03-000235|Reussbühl (Luzern)|6015
03-000191|Neuenkirch|6016
03-000103|Hellbühl (Neuenkirch)|6016
03-000174|Mättiwil (Neuenkirch)|6016
03-000258|Ruswil|6017
03-000122|Holz (Ruswil)|6017
03-000043|Buttisholz|6018
03-000287|Soppensee (Buttisholz)|6018
03-000286|Sigigen (Ruswil)|6019
03-000054|Ebikon|6020
03-000062|Emmenbrücke (Emmen)|6020
03-000229|Rathausen (Ebikon)|6020
03-000094|Grosswangen|6022
03-000252|Rothenburg|6023
03-000108|Hildisrieden|6024
03-000190|Neudorf (Beromünster)|6025
03-000226|Rain|6026
03-000245|Römerswil|6027
03-000133|Huwil (Römerswil)|6027
03-000105|Herlisberg (Römerswil)|6028
03-000061|Emmen|6032
03-000037|Buchrain|6033
03-000263|Schachen (Buchrain)|6033
03-000019|Ballwil|6034
03-000136|Inwil|6034
03-000069|Eschenbach|6034
03-000328|Wald (Ballwil)|6034
03-000248|Root|6035
03-000048|Dierikon|6036
03-000089|Gisikon|6038
03-000123|Honau (Root)|6038
19-000114|Dietwil|6042
03-000002|Adligenswil|6043
03-000308|Udligenswil|6044
03-000176|Meggen|6045
07-000018|Hergiswil|6052
06-000001|Alpnach|6053
06-000002|Alpnachstad (Alpnach)|6053
06-000035|Schoried (Alpnach)|6053
06-000034|Sarnen|6056
06-000018|Kägiswil (Sarnen)|6056
06-000023|Kreuzstrasse (Sarnen)|6056
06-000031|Ramersberg (Sarnen)|6060
06-000041|Wilen (Sarnen)|6062
06-000038|Stalden (Sarnen)|6063
06-000011|Foribach (Kerns)|6064
06-000020|Kerns|6064
06-000042|Sand (Kerns)|6064
06-000025|Melchsee-Frutt (Kerns)|6064
06-000037|St. Niklausen (Kerns)|6066
06-000027|Melchtal (Kerns)|6067
06-000033|Sachseln|6072
06-000007|Edisried (Sachseln)|6072
06-000010|Flüeli-Ranft (Sachseln)|6073
06-000012|Giswil|6074
06-000022|Kleinteil (Giswil)|6074
06-000024|Lungern|6078
06-000004|Bürglen (Lungern)|6078
06-000030|Obsee (Lungern)|6078
02-000400|Hasliberg|6083
02-000452|Hohfluh (Hasliberg)|6083
02-001171|Wasserwendi (Hasliberg)|6084
02-000138|Brünig (Hasliberg)|6084
02-000520|Käserstatt (Hasliberg)|6084
02-000401|Hasliberg Goldern (Hasliberg)|6085
02-000402|Hasliberg Reuti (Hasliberg)|6086
03-000169|Malters|6102
03-000012|Ännigen (Malters)|6102
03-000024|Blatten (Malters)|6102
03-000337|Werthenstein|6105
03-000173|Markt (Werthenstein)|6105
03-000262|Schachen (Werthenstein)|6105
03-000353|Wolhusen|6110
03-000051|Doppleschwand|6112
03-000246|Romoos|6113
03-000296|Steinhuserberg (Wolhusen)|6114
03-000180|Menznau|6122
03-000026|Blochwil (Menznau)|6122
03-000082|Geiss (Menznau)|6123
03-000179|Menzberg (Menznau)|6125
03-000347|Willisau Land (Willisau)|6126
03-000046|Daiwil (Willisau)|6126
03-000274|Schülen (Willisau)|6126
03-000348|Willisau Stadt|6130
03-000104|Hergiswil bei Willisau|6133
03-000112|Hintersagen-Hübeli (Hergiswil bei Willisau)|6133
03-000086|Gettnau (Willisau)|6142
03-000220|Ohmstal (Schötz)|6143
03-000195|Niderwil (Schötz)|6143
03-000356|Zell|6144
03-000078|Fischbach|6145
03-000093|Grossdietwil|6146
03-000013|Ärpolingen (Grossdietwil)|6146
03-000007|Altbüron|6147
03-000132|Hüswil (Zell)|6152
03-000310|Ufhusen|6153
03-000163|Luthern|6154
03-000119|Hofstatt (Luthern)|6154
03-000164|Luthernbad (Luthern)|6156
03-000065|Entlebuch|6162
03-000077|Finsterwald b. Entlebuch (Entlebuch)|6162
03-000233|Rengg (Entlebuch)|6162
03-000055|Ebnet (Entlebuch)|6163
03-000100|Hasle|6166
03-000031|Bramboden (Romoos)|6167
03-000275|Schüpfheim|6170
03-000080|Flühli|6173
03-000288|Sörenberg (Flühli)|6174
03-000070|Escholzmatt (Escholzmatt-Marbach)|6182
03-000170|Marbach (Escholzmatt-Marbach)|6196
02-000924|Schangnau|6197
02-000157|Bumbach (Schangnau)|6197
02-001150|Wald (Schangnau)|6197
03-000284|Sempach Station (Neuenkirch)|6203
03-000282|Sempach|6204
03-000057|Eich|6205
03-000129|Hundgellen (Eich)|6205
03-000326|Vogelgsang (Eich)|6205
03-000199|Nottwil|6207
03-000216|Oberkirch|6208
03-000302|Sursee|6210
03-000038|Buchs (Dagmersellen)|6211
03-000066|Eriswil (Knutwil)|6212
03-000138|Kaltbach (Mauensee)|6212
03-000208|Oberdorf (Knutwil)|6212
03-000289|St. Erhard (Knutwil)|6212
03-000346|Wilihof (Triengen)|6213
03-000047|Dieboldswil (Triengen)|6213
03-000097|Gunzwil (Beromünster)|6214
03-000266|Schenkon|6214
03-000015|Bäch (Beromünster)|6214
03-000137|Kagiswil (Beromünster)|6214
03-000159|Locheten (Beromünster)|6214
03-000303|Tann (Beromünster)|6214
03-000304|Tannberg (Schenkon)|6214
03-000330|Waldi (Beromünster)|6214
03-000345|Wili (Beromünster)|6214
03-000351|Wittwil (Beromünster)|6214
03-000357|Zopfenberg (Schenkon)|6214
03-000023|Beromünster|6215
03-000277|Schwarzenbach (Beromünster)|6215
03-000175|Mauensee|6216
03-000144|Kottwil (Ettiswil)|6217
03-000281|Seewagen (Ettiswil)|6217
03-000072|Ettiswil|6218
03-000239|Rickenbach|6221
03-000186|Mullwil (Rickenbach)|6221
03-000198|Niederwil (Rickenbach)|6221
03-000267|Schlierbach|6231
03-000073|Etzelwil (Schlierbach)|6231
03-000340|Wetzwil (Schlierbach)|6231
03-000087|Geuensee|6232
03-000146|Krummbach (Geuensee)|6232
03-000042|Büron|6233
03-000147|Kulmerau (Triengen)|6234
03-000307|Triengen|6234
03-000336|Wellnau (Triengen)|6234
03-000349|Winikon (Triengen)|6235
03-000332|Wauwil|6242
03-000056|Egolzwil|6243
03-000188|Nebikon|6244
03-000053|Ebersecken (Altishofen)|6245
03-000009|Altishofen|6246
03-000272|Schötz|6247
03-000004|Alberswil|6248
03-000045|Dagmersellen|6252
03-000101|Hasli (Dagmersellen)|6252
03-000151|Lätte (Dagmersellen)|6252
03-000309|Uffikon (Dagmersellen)|6253
03-000150|Langnau bei Reiden (Reiden)|6260
03-000230|Reiden|6260
03-000111|Hintermoos (Wikon)|6260
03-000177|Mehlsecken (Reiden)|6260
03-000231|Reidermoos (Reiden)|6260
03-000238|Richenthal (Reiden)|6263
03-000243|Roggliswil|6265
03-000212|Oberebersol (Hohenrain)|6275
03-000221|Ottenhusen (Hohenrain)|6275
03-000121|Hohenrain|6276
03-000153|Lieli (Hohenrain)|6277
03-000141|Kleinwangen (Hohenrain)|6277
03-000115|Hochdorf|6280
03-000323|Urswil (Hochdorf)|6280
03-000018|Baldegg (Hochdorf)|6283
03-000200|Nunwil (Römerswil)|6283
03-000083|Gelfingen (Hitzkirch)|6284
03-000300|Sulz (Hitzkirch)|6284
03-000114|Hitzkirch|6285
03-000234|Retschwil (Hitzkirch)|6285
03-000011|Altwis (Hitzkirch)|6286
03-000003|Aesch|6287
03-000271|Schongau|6288
03-000099|Hämikon (Hitzkirch)|6289
03-000187|Müswangen (Hitzkirch)|6289
03-000067|Ermensee|6294
03-000185|Mosen (Hitzkirch)|6295
09-000057|Zug|6300
09-000058|Choller (Zug)|6300
09-000052|Steinhausen|6312
09-000015|Edlibach (Menzingen)|6313
09-000018|Finstersee (Menzingen)|6313
09-000034|Menzingen|6313
09-000021|Gottschalkenberg (Menzingen)|6313
09-000050|Schwand (Menzingen)|6313
09-000006|Bethlehem (Menzingen)|6313
09-000054|Unterägeri|6314
09-000029|Inwil (Baar)|6314
09-000036|Mittenägeri (Unterägeri)|6314
09-000038|Neuägeri (Unterägeri)|6314
09-000041|Oberägeri|6315
09-000002|Alosen (Oberägeri)|6315
09-000037|Morgarten (Oberägeri)|6315
09-000044|Oberwil (Zug)|6317
09-000055|Walchwil|6318
09-0004.1|Allenwinden (Baar)|6319
09-000010|Cham|6330
09-000011|Chamau (Hünenberg)|6330
09-000012|Chämleten (Hünenberg)|6330
09-000032|Lindencham (Cham)|6330
09-000040|Niederwil (Cham)|6330
09-000027|Hünenberg|6331
09-000022|Hagendorn (Cham)|6332
09-000004|Baar|6340
01-000018|Albisbrunn (Hausen am Albis)|6340
01-000266|Heisch (Hausen am Albis)|6340
01-000287|Hirzwangen (Hausen am Albis)|6340
01-000319|Husertal (Hausen am Albis)|6340
01-000615|Sihlbrugg (Hausen am Albis)|6340
01-000622|Spitzen (Horgen)|6340
01-000660|Türlen (Hausen am Albis)|6340
01-000706|Vollenweid (Hausen am Albis)|6340
01-000775|Zimmerberg (Horgen)|6340
09-0004.2|Sihlbrugg (Baar)|6340|Sihlbrugg (Baar)
09-000046|Risch|6343
09-000005|Berchtwil (Risch)|6343
09-000009|Buonas (Risch)|6343
09-000028|Ibikon (Risch)|6343
09-000047|Rotkreuz (Risch)|6343
09-0027.2|Holzhäusern (Risch)|6343
03-000178|Meierskappel|6344
09-000039|Neuheim|6345
03-000333|Weggis|6353
03-000325|Vitznau|6354
03-000241|Rigi Kaltbad (Weggis)|6356
07-000014|Ennetmoos|6362
07-000040|Stansstad|6362
07-000023|Lewengrueben (Ennetmoos)|6362
07-000037|St. Jakob (Ennetmoos)|6362
07-000013|Ennetbürgen|6363
07-000003|Buochli (Ennetbürgen)|6363
07-000008|Bürgenstock (Ennetbürgen)|6363
07-000015|Fürigen (Stansstad)|6363
07-000028|Obbürgen (Stansstad)|6363
07-000022|Kehrsiten (Stansstad)|6365
07-000039|Stans|6370
07-000030|Oberdorf|6370
07-000035|Rotzberghostatt (Stans)|6370
07-000004|Buochs|6374
07-000001|Beckenried|6375
07-000026|Niederdorf (Beckenried)|6375
07-000012|Emmetten|6376
07-000036|Schöneck (Emmetten)|6376
04-000049|Seelisberg|6377
04-000037|Oberdorf (Seelisberg)|6377
07-000005|Büren (Oberdorf)|6382
07-000006|Büren nid dem Bach (Oberdorf)|6382
07-000010|Dallenwil|6383
07-000027|Niederrickenbach (Oberdorf)|6383
07-000038|Städtli (Dallenwil)|6383
07-000042|Wiesenberg (Dallenwil)|6383
07-000044|Wirzweli (Dallenwil)|6383
07-000045|Wolfenschiessen|6386
07-000033|Oberrickenbach (Wolfenschiessen)|6387
06-000008|Engelberg|6388
06-000013|Grafenort (Engelberg)|6388|Grafenort (Engelberg)
05-000063|Küssnacht|6402
05-000072|Merlischachen (Küssnacht)|6402
03-000092|Greppen|6404
05-000059|Immensee (Küssnacht)|6405
05-000004|Arth|6410
05-000040|Gersau|6410
05-000042|Goldau (Arth)|6410
05-000062|Klösterli (Arth)|6410
05-000098|Rigi Kulm (Arth)|6410
05-000099|Rigi Scheidegg (Gersau)|6410
05-000084|Oberarth (Arth)|6414
05-000122|Steinerberg|6416
05-000104|Sattel|6417
05-000047|Haltikon (Küssnacht)|6417
05-000075|Mostelberg (Sattel)|6417
05-000102|Rothenthurm|6418
05-000022|Dritte Altmatt (Rothenthurm)|6418
05-000151|Zweite Altmatt (Rothenthurm)|6418
05-000121|Steinen|6422
05-000114|Schwyz|6423
05-000117|Seewen (Schwyz)|6423
05-000067|Lauerz|6424
05-000091|Rickenbach (Schwyz)|6432
05-000125|Stoos (Morschach)|6433
05-000058|Illgau|6434
05-000077|Muotathal|6436
05-000013|Bisisthal (Muotathal)|6436
05-000093|Ried (Muotathal)|6436
05-000056|Ibach (Schwyz)|6438
05-000060|Ingenbohl|6440
05-000015|Brunnen (Ingenbohl)|6440
05-000046|Halten (Ingenbohl)|6440
05-000111|Schränggigen (Ingenbohl)|6440
05-000136|Unterschönenbuch (Ingenbohl)|6440
05-000148|Wilen (Ingenbohl)|6440
05-000074|Morschach|6443
05-000095|Riemenstalden|6452
04-000051|Sisikon|6452
04-000019|Flüelen|6454
04-000038|Oberdorf (Flüelen)|6454
04-000062|Usserdorf (Flüelen)|6454
04-000002|Altdorf|6460
04-000060|Unterschächen|6460
04-000035|Gebiet Flüelerstrasse (Altdorf)|6460
04-0035.2|Eggbergen (Altdorf)|6460
04-000032|Isenthal|6461
04-000048|Seedorf|6462
04-0058.2|Bolzbach (Seedorf)|6462
04-000012|Bürglen|6463
04-000027|Gebiet Hartolfingen (Bürglen)|6463
04-000053|Spiringen|6464
04-000059|Urnerboden (Spiringen)|6464
04-000067|Witerschwanden (Spiringen)|6464
04-000007|Bauen (Seedorf)|6466
04-000033|Isleten (Seedorf)|6466
04-000047|Schattdorf|6467
04-000022|Grund (Schattdorf)|6467
04-000044|Rütti (Schattdorf)|6467
04-000058|Acherli (Schattdorf)|6467
04-000006|Attinghausen|6468
04-000026|Haldi bei Schattdorf (Schattdorf)|6469
04-000017|Erstfeld|6472
04-000050|Silenen|6473
04-000015|Dörfli (Silenen)|6473
04-000028|Hinter Bristen (Silenen)|6473
04-0050.2|Öfibach (Silenen)|6473
04-0050.3|Buechen (Silenen)|6473
04-000003|Amsteg (Silenen)|6474
04-0003.2|Amsteg (Gurtnellen)|6474
04-000011|Bristen (Silenen)|6475
04-000024|Gurtnellen|6476
04-000031|Intschi (Gurtnellen)|6476
04-000065|Wassen|6484
04-000034|Meien (Wassen)|6485
04-000020|Göschenen|6487
04-000001|Abfrutt (Göschenen)|6487
04-000025|Gwüest (Göschenen)|6487
04-000004|Andermatt|6490
04-000041|Realp|6491
04-000030|Hospental|6493
21-000029|Bellinzona|6500
21-000086|Carasso (Bellinzona)|6503
21-000154|Giubiasco (Bellinzona)|6512
21-000229|Monte Carasso (Bellinzona)|6513
21-000314|Sementina (Bellinzona)|6514
21-000164|Gudo (Bellinzona)|6515
21-000130|Cugnasco (Cugnasco-Gerra)|6516
21-000149|Gerra (Verzasca)|6516
21-000013|Arbedo-Castione|6517
21-0013.1|Castione (Arbedo-Castione)|6517
21-000160|Gorduno (Bellinzona)|6518
21-000276|Preonzo (Bellinzona)|6523
21-000221|Moleno (Bellinzona)|6524
21-000156|Gnosca (Bellinzona)|6525
21-000185|Lodrino (Riviera)|6526
21-000277|Prosito (Riviera)|6526
21-000072|Camorino (Bellinzona)|6528
21-000194|Lumino|6533
18-000284|Monticello (San Vittore)|6533
18-000394|San Vittore|6534
18-000380|Roveredo|6535
18-000186|Grono|6537
18-000548|Verdabbio (Grono)|6538
18-000329|Piani di Verdabbio (Grono)|6538
18-000081|Castaneda|6540
18-000472|Santa Maria in Calanca|6541|Sta Maria in Calanca
18-000059|Buseno|6542
18-000182|Giova (Buseno)|6542
18-000027|Arvigo (Calanca)|6543
18-000048|Braggio (Calanca)|6544
18-000441|Selma (Calanca)|6545
18-000223|Landarenca (Calanca)|6545
18-000089|Cauco (Calanca)|6546
18-000043|Bodio (Calanca)|6546
18-000470|Santa Domenica (Rossa)|6546|Sta Domenica
18-000029|Augio (Rossa)|6547
18-000377|Rossa|6548
18-000230|Laura (Roveredo)|6549
18-000234|Leggia (Grono)|6556
18-000063|Cama|6557
18-000299|Norantola (Cama)|6557
18-000242|Lostallo|6558
18-000453|Soazza|6562
18-000269|Mesocco|6563
18-000389|S. Bernardino (Mesocco)|6565
21-000165|Indemini (Gambarogno)|6571
21-000197|Magadino (Gambarogno)|6572
21-000282|Quartino (Gambarogno)|6572
21-000356|Vira (Gambarogno)|6574
21-000309|San Nazzaro (Gambarogno)|6575
21-000343|Vairano (Gambarogno)|6575
21-000150|Gerra (Gambarogno)|6576
21-000139|Dirinella (Gambarogno)|6577
21-000285|Ranzo (Gambarogno)|6577
21-000101|Caviano (Gambarogno)|6578
21-000263|Piazzogna (Gambarogno)|6579
21-000261|Pianezzo (Bellinzona)|6582
21-000188|Loro (Bellinzona)|6582
21-000300|Sant'Antonio (Bellinzona)|6583
21-000087|Carena (Bellinzona)|6584
21-000304|Sant'Antonino|6592|S. Antonino
21-000064|Cadenazzo|6593
21-000119|Contone (Gambarogno)|6594
21-000176|Lavertezzo (Verzasca)|6595
21-000287|Gerra (Cugnasco-Gerra)|6595|Riazzino
21-0182.2|Lavertezzo|6595
21-000159|Gordola|6596
21-000001|Agarone (Cugnasco-Gerra)|6597
21-000208|Medoscio (Cugnasco-Gerra)|6597
21-000333|Tenero-Contra|6598
21-000291|Robasacco (Cadenazzo)|6599
21-000182|Locarno|6600
21-000238|Muralto|6600
21-000323|Solduno (Locarno)|6600
21-000228|Monte Brè sopra Locarno (Locarno)|6605
21-000163|Gresso (Onsernone)|6611
21-000234|Mosogno (Onsernone)|6611
21-000248|Onsernone|6611
21-000127|Crana (Onsernone)|6611
21-000018|Ascona|6612
21-000294|Ronco sopra Ascona|6613
21-000271|Porto Ronco (Ronco sopra Ascona)|6613
21-000055|Brissago|6614
21-000170|Isole di Brissago (Brissago)|6614
21-000189|Losone|6616
21-000014|Arcegno (Losone)|6618
21-000122|Corippo (Verzasca)|6631
21-000357|Vogorno (Verzasca)|6632
21-000053|Brione (Verzasca)|6634
21-000144|Frasco (Verzasca)|6636
21-000326|Sonogno (Verzasca)|6637
21-000250|Orselina|6644
21-000054|Brione sopra Minusio|6645
21-000120|Contra (Tenero-Contra)|6646
21-000213|Mergoscia|6647
21-000217|Minusio|6648
21-000332|Tegna (Terre di Pedemonte)|6652
21-000349|Verscio (Terre di Pedemonte)|6653
21-000102|Cavigliano (Terre di Pedemonte)|6654
21-000167|Intragna (Centovalli)|6655
21-000286|Rasa (Centovalli)|6655
21-000346|Verdasio (Centovalli)|6655
21-000157|Golino (Centovalli)|6656
21-000253|Palagnedra (Centovalli)|6657
21-000045|Borgnone (Centovalli)|6658
21-000070|Camedo (Centovalli)|6659
21-000224|Moneto (Centovalli)|6659
21-000020|Auressio (Onsernone)|6661
21-000031|Berzona (Onsernone)|6661
21-000183|Loco (Onsernone)|6661
21-000298|Russo (Onsernone)|6662
21-000329|Spruga (Onsernone)|6663
21-000347|Vergeletto (Onsernone)|6664
21-000022|Avegno (Avegno Gordevio)|6670
21-000158|Gordevio (Avegno Gordevio)|6672
21-000198|Maggia|6673
21-000289|Riveo (Maggia)|6674
21-000325|Someo (Maggia)|6674
21-000106|Cevio|6675
21-000036|Bignasco (Cevio)|6676
21-000021|Aurigeno (Maggia)|6677
21-000218|Moghegno (Maggia)|6677
21-000114|Coglio (Maggia)|6678
21-000155|Giumaglio (Maggia)|6678
21-000184|Lodano (Maggia)|6678
21-000181|Linescio|6682
21-000104|Cerentino|6683
21-000241|Niva (Campo)|6683
21-000076|Campo|6684
21-000111|Cimalmotto (Campo)|6684
21-000048|Bosco/Gurin|6685
21-000100|Cavergno (Cevio)|6690
21-000301|S. Carlo Bavona (Cevio)|6690
21-000057|Brontallo (Lavizzara)|6692
21-000212|Menzonio (Lavizzara)|6692
21-000056|Broglio (Lavizzara)|6693
21-000121|Corino (Cerentino)|6693
21-000274|Prato-Sornico (Lavizzara)|6694
21-000219|Mogno (Lavizzara)|6695
21-000257|Peccia (Lavizzara)|6695
21-000262|Piano di Peccia (Lavizzara)|6695
21-000145|Fusio (Lavizzara)|6696
21-000113|Claro (Bellinzona)|6702
21-000252|Osogna (Riviera)|6703
21-000128|Cresciano (Riviera)|6705
21-000168|Iragna (Riviera)|6707
21-000034|Biasca|6710
21-000202|Malvaglia (Serravalle)|6713
21-000315|Semione (Serravalle)|6714
21-000140|Dongio (Acquarossa)|6715
21-000010|Acquarossa|6716
21-000179|Leontica (Acquarossa)|6716
21-000190|Lottigna (Acquarossa)|6716
21-000011|Aquila (Blenio)|6717
21-000336|Torre (Blenio)|6717
21-000136|Dangio (Blenio)|6717
21-000247|Olivone (Blenio)|6718
21-000074|Camperio (Blenio)|6718
21-000152|Ghirone (Blenio)|6720
21-000075|Campo (Blenio)|6720
21-000191|Ludiano (Serravalle)|6721
21-000235|Motto (Acquarossa)|6721
21-000125|Corzoneso (Acquarossa)|6722
21-000097|Castro (Acquarossa)|6723
21-000205|Marolta (Acquarossa)|6723
21-000278|Prugiasco (Acquarossa)|6723
21-000338|Traversa (Acquarossa)|6723
21-000175|Largario (Acquarossa)|6724
21-000270|Ponto Valentino (Acquarossa)|6724
21-000266|Pollegio|6742
21-000042|Bodio (Giornico)|6743
21-000259|Personico|6744
21-000153|Giornico|6745
21-000067|Calonico (Faido)|6746
21-000108|Chiggiogna (Faido)|6746
21-000109|Chironico (Faido)|6746
21-000177|Lavorgo (Faido)|6746
21-000242|Nivo (Faido)|6746
21-000009|Anzonico (Faido)|6748
21-000098|Cavagnago (Faido)|6749
21-000322|Sobrio (Faido)|6749
21-000068|Calpiogna (Faido)|6760
21-000073|Campello (Faido)|6760
21-000141|Faido|6760
21-000295|Rossura (Faido)|6760
21-000088|Carì (Faido)|6760
21-000220|Molare (Faido)|6760
21-000201|Mairengo (Faido)|6763
21-000251|Osco (Faido)|6763
21-000273|Prato (Quinto)|6772
21-000293|Rodi-Fiesso (Quinto)|6772
21-000135|Dalpe|6774
21-000283|Quinto|6775
21-000008|Ambrì (Quinto)|6775
21-000264|Piotta (Quinto)|6776
21-000345|Varenzo (Quinto)|6777
21-000004|Airolo|6780
21-000028|Bedretto|6781
21-000290|Rivera (Monteceneri)|6802
21-000071|Camignolo (Monteceneri)|6803
21-000040|Bironico (Monteceneri)|6804
21-000215|Mezzovico-Vira|6805
21-000320|Sigirino (Monteceneri)|6806
21-000337|Taverne (Torricella-Taverne)|6807
21-0337.1|Torricella (Torricella-Taverne)|6808
21-000207|Medeglia (Monteceneri)|6809
21-000171|Isone|6810
21-000063|Cadempino|6814
21-000173|Lamone|6814
21-000210|Melide|6815
21-000041|Bissone|6816
21-000204|Maroggia (Val Mara)|6817
21-000209|Melano (Val Mara)|6818
21-000297|Rovio (Val Mara)|6821
21-000015|Arogno|6822
21-000083|Caprino (Lugano)|6823
21-000279|Pugerna (Arogno)|6823
21-000080|Capolago (Mendrisio)|6825
21-000288|Riva San Vitale|6826|Riva S. Vitale
21-000058|Brusino Arsizio|6827
21-000023|Balerna|6828
21-000115|Coldrerio|6828
21-000107|Chiasso|6830
21-000258|Pedrinate (Chiasso)|6832
21-000318|Seseglio (Chiasso)|6832
21-000341|Vacallo|6833
21-000231|Morbio Inferiore|6834
21-000232|Morbio Superiore (Breggia)|6835
21-000059|Bruzella (Breggia)|6837
21-000078|Caneggio (Breggia)|6837
21-000060|Cabbio (Breggia)|6838
21-000237|Muggio (Breggia)|6838
21-000313|Scudellate (Breggia)|6838
21-000306|Sagno (Breggia)|6839
21-000211|Mendrisio|6850
21-000147|Genestrerio (Mendrisio)|6852
21-000046|Boscherina (Novazzano)|6852
21-000180|Ligornetto (Mendrisio)|6853
21-000330|Stabio|6854
21-000303|S. Pietro (Stabio)|6854
21-000284|Rancate (Mendrisio)|6862
21-000032|Besazio (Mendrisio)|6863
21-000017|Arzo (Mendrisio)|6864
21-000340|Tremona (Mendrisio)|6865
21-000214|Meride (Mendrisio)|6866
21-000317|Serpiano (Brusino Arsizio)|6867
21-000308|Salorino (Mendrisio)|6872
21-000324|Somazzo (Mendrisio)|6872
21-000095|Castel San Pietro|6873
21-000123|Corteglia (Castel San Pietro)|6873
21-000090|Casima (Castel San Pietro)|6875
21-000226|Monte (Castel San Pietro)|6875
21-000193|Centro (Lugano)|6883|Centro (Lugano)
21-000244|Novazzano|6883
21-000050|Brè (Lugano)|6900
21-000092|Cassarate (Lugano)|6900
21-000206|Massagno|6900
21-000255|Paradiso|6900
21-000223|Molino Nuovo (Lugano)|6900
21-000187|Loreto (Lugano)|6900
21-000033|Besso (Lugano)|6900
21-000256|Pazzallo (Lugano)|6912
21-000084|Carabbia (Lugano)|6913
21-000089|Carona (Lugano)|6914
21-000254|Pambio-Noranco (Lugano)|6915
21-000161|Grancia|6916
21-000025|Barbengo (Lugano)|6917
21-000143|Figino (Lugano)|6918
21-000085|Carabietta (Collina d'Oro)|6919
21-000352|Vico Morcote|6921
21-000233|Morcote|6922
21-000328|Sorengo|6924
21-000148|Gentilino (Collina d'Oro)|6925
21-000225|Montagnola (Collina d'Oro)|6926
21-000003|Agra (Collina d'Oro)|6927
21-000203|Manno|6928
21-000162|Gravesano|6929
21-000026|Bedano|6930
21-000051|Breganzona (Lugano)|6932
21-000239|Muzzano|6933
21-000038|Bioggio|6934
21-000047|Bosco Luganese (Bioggio)|6935
21-000062|Cademario|6936
21-000052|Breno (Alto Malcantone)|6937
21-000142|Fescoggia (Alto Malcantone)|6938
21-000351|Vezio (Alto Malcantone)|6938
21-000016|Arosio (Alto Malcantone)|6939
21-000236|Mugena (Alto Malcantone)|6939
21-000311|Savosa|6942
21-000350|Vezia|6943
21-000132|Cureglia|6944
21-000249|Origlio|6945
21-000267|Ponte Capriasca|6946
21-000342|Vaglio (Capriasca)|6947
21-000272|Porza|6948
21-000117|Comano|6949
21-000192|Lugaggia (Capriasca)|6950
21-000335|Tesserete (Capriasca)|6950
21-000043|Bogno (Lugano)|6951
21-000116|Colla (Lugano)|6951
21-000126|Cozzo (Lugano)|6951
21-000166|Insone (Lugano)|6951
21-000178|Lelgio (Capriasca)|6951
21-000245|Odogno (Capriasca)|6951
21-000312|Scareglia (Lugano)|6951
21-000321|Signôra (Lugano)|6951
21-000079|Canobbio|6952
21-000037|Bigorio (Capriasca)|6954
21-000307|Sala Capriasca (Capriasca)|6954
21-000066|Cagiallo (Capriasca)|6955
21-000186|Lopagno (Capriasca)|6955
21-000246|Oggio (Capriasca)|6955
21-000296|Roveredo (Capriasca)|6957
21-000035|Bidogno (Capriasca)|6958
21-000124|Corticiasca (Capriasca)|6958
21-000105|Certara (Lugano)|6959
21-000110|Cimadera (Lugano)|6959
21-000134|Curtina (Lugano)|6959
21-000200|Maglio di Colla (Lugano)|6959
21-000260|Piandera Paese (Lugano)|6959
21-000005|Albonago (Lugano)|6962
21-000353|Viganello (Lugano)|6962
21-000131|Cureggia (Lugano)|6963
21-000275|Pregassona (Lugano)|6963
21-000137|Davesco-Soragno (Lugano)|6964
21-000065|Cadro (Lugano)|6965
21-000355|Villa Luganese (Lugano)|6966
21-000327|Sonvico (Lugano)|6967
21-000138|Dino (Lugano)|6967
21-000006|Aldesago (Lugano)|6974
21-000094|Castagnola (Lugano)|6976
21-000146|Gandria (Lugano)|6978
21-000129|Croglio (Tresa)|6980
21-000096|Castelrotto (Tresa)|6980
21-000027|Bedigliora (Lema)|6981
21-000133|Curio (Lema)|6981
21-000024|Banco (Lema)|6981
21-000030|Beride (Tresa)|6981
21-000039|Biogno (Tresa)|6981
21-000044|Bombinasco (Lema)|6981
21-000002|Agno|6982
21-000199|Magliaso|6983
21-000280|Pura|6984
21-000216|Miglieglia (Lema)|6986
21-000243|Novaggio (Lema)|6986
21-000091|Caslano|6987
21-000269|Ponte Tresa (Tresa)|6988
21-000281|Purasca (Tresa)|6989
21-000093|Cassina d'Agno (Agno)|6990
21-000240|Neggio|6991
21-000348|Vernate|6992
21-000112|Cimo (Bioggio)|6992
21-000169|Iseo (Bioggio)|6993
21-000012|Aranno|6994
21-000230|Monteggio (Tresa)|6995
21-000195|Madonna del Piano (Tresa)|6995
21-000222|Molinazzo (Tresa)|6995
21-000268|Ponte Cremenaga (Tresa)|6996
21-000319|Sessa (Tresa)|6997
21-000334|Termine (Tresa)|6998
21-000019|Astano (Lema)|6999
18-000101|Chur|7000
18-000013|Altstadt (Chur)|7000
18-000022|Araschgen (Chur)|7000
18-000201|Industriegebiet (Chur)|7000
18-000210|Kasernenquartier (Chur)|7000
18-000239|Loestrasse - Lürlibad (Chur)|7000
18-000261|Masans (Chur)|7000
18-000367|Rheinquartier II (Chur)|7000
18-000408|Sand (Chur)|7000
18-000366|Rheinquartier I (Chur)|7000
18-000157|Felsberg|7012
18-000143|Domat/Ems|7013
18-000515|Trin|7014
18-000140|Digg (Trin)|7014
18-000517|Trin Statiun (Trin)|7014
18-000499|Tamins|7015
18-000516|Trin Mulin (Trin)|7016
18-000164|Flims|7017
18-000165|Flims Waldhaus (Flims)|7018
18-000159|Fidaz (Flims)|7019
18-000189|Haldenstein (Chur)|7023
18-000254|Maladers (Chur)|7026
18-000062|Calfreisen (Arosa)|7027
18-000085|Castiel (Arosa)|7027
18-000244|Lüen (Arosa)|7027
18-000314|Pagig (Arosa)|7028
18-000469|St. Peter (Arosa)|7028
18-000327|Peist (Arosa)|7029
18-000218|Laax|7031
18-000404|Salums (Laax)|7031
18-000294|Murschetg (Laax)|7032
18-000026|Arosa|7050
18-000203|Innerarosa (Arosa)|7050
18-000275|Molinis (Arosa)|7056
18-000225|Langwies (Arosa)|7057
18-000238|Litzirüti (Arosa)|7058
18-000102|Churwalden|7062
18-000323|Passugg (Churwalden)|7062
18-000344|Praden (Chur)|7063
18-000521|Tschiertschen (Chur)|7064
18-000256|Malix (Churwalden)|7074
18-000319|Parpan (Churwalden)|7076
18-000222|Lain (Vaz/Obervaz)|7077
18-000289|Muldain (Vaz/Obervaz)|7077
18-000538|Valbella (Vaz/Obervaz)|7077
18-000573|Zorten (Vaz/Obervaz)|7077
18-000235|Lenzerheide (Vaz/Obervaz)|7078
18-000546|Vaz/Obervaz|7082
18-000226|Lantsch/Lenz|7083
18-000051|Brienz/Brinzauls (Albula/Alvra)|7084
18-000549|Versam (Safiental)|7104
18-000024|Arezen (Safiental)|7104
18-000504|Tenna (Safiental)|7106
18-000397|Safien (Safiental)|7107
18-000033|Bäch (Safiental)|7107
18-000506|Thalkirch (Safiental)|7109
18-000293|Mura (Safiental)|7109
18-000325|Peiden (Lumnezia)|7110
18-000333|Pitasch (Ilanz/Glion)|7111
18-000148|Duvin (Ilanz/Glion)|7112
18-000071|Camuns (Lumnezia)|7113
18-000488|Surcasti (Lumnezia)|7114
18-000532|Uors (Lumnezia)|7114
18-000466|St. Martin Lugnez (Vals)|7116
18-000505|Tersnaus (Lumnezia)|7116
18-000541|Valendas (Safiental)|7122
18-000054|Brün (Safiental)|7122
18-000076|Carrera (Safiental)|7122
18-000301|Ober Dutjen (Safiental)|7122
18-000087|Castrisch (Ilanz/Glion)|7126
18-000446|Sevgein/Seewis im Oberland (Ilanz/Glion)|7127
18-000123|Curschetta (Ilanz/Glion)|7127
18-000368|Riein (Ilanz/Glion)|7128
18-000198|Ilanz (Ilanz/Glion)|7130
18-000427|Schnaus (Ilanz/Glion)|7130
18-000479|Strada (Ilanz/Glion)|7130
18-000542|Vals|7132
18-000267|Obersaxen-Meierhof (Obersaxen Mundaun)|7133
18-000004|Affeier (Obersaxen Mundaun)|7133
18-000272|Miraniga (Obersaxen Mundaun)|7133
18-000183|Giraniga (Obersaxen Mundaun)|7135
18-000310|Obersaxen Friggahüs (Obersaxen Mundaun)|7136
18-000166|Flond (Obersaxen Mundaun)|7137
18-000489|Surcuolm (Obersaxen Mundaun)|7138
18-000537|Valata (Obersaxen Mundaun)|7138
18-000250|Luven (Ilanz/Glion)|7141
18-000118|Cumbel (Lumnezia)|7142
18-000285|Morissen (Lumnezia)|7143
18-000547|Vella (Lumnezia)|7144
18-000137|Degen (Lumnezia)|7145
18-000384|Rumein (Lumnezia)|7145
18-000545|Vattiz (Lumnezia)|7146
18-000553|Vignogn (Lumnezia)|7147
18-000245|Lumbrein (Lumnezia)|7148
18-000490|Surin (Lumnezia)|7148
18-000561|Vrin (Lumnezia)|7149
18-000111|Cons (Lumnezia)|7149
18-000423|Schluein|7151
18-000400|Sagogn|7152
18-000153|Falera|7153
18-000386|Ruschein (Ilanz/Glion)|7154
18-000219|Ladir (Ilanz/Glion)|7155
18-000332|Pigniu (Ilanz/Glion)|7156
18-000383|Rueun (Ilanz/Glion)|7156
18-000448|Siat (Ilanz/Glion)|7157
18-000563|Waltensburg/Vuorz (Breil/Brigels)|7158
18-000020|Andiast (Breil/Brigels)|7159
18-000050|Breil/Brigels|7162
18-000502|Tavanasa (Breil/Brigels)|7162
18-000128|Danis (Breil/Brigels)|7163
18-000130|Dardin (Breil/Brigels)|7164
18-000518|Trun|7166
18-000570|Zignau (Trun)|7167
18-000422|Schlans (Trun)|7168
18-000484|Sumvitg|7172
18-000339|Plazzas (Sumvitg)|7172
18-000357|Rabius (Sumvitg)|7172
18-000493|Surrein (Tujetsch)|7173
18-000388|S. Benedetg (Sumvitg)|7174
18-000119|Cumpadials (Sumvitg)|7176
18-000141|Disentis/Mustér|7180
18-000524|Tujetsch|7180
18-000090|Cavardiras (Disentis/Mustér)|7182
18-000276|Mompé Medel (Disentis/Mustér)|7183
18-000122|Curaglia (Medel)|7184
18-000002|Acla (Medel)|7185
18-000335|Platta (Obersaxen Mundaun)|7185
18-000439|Segnas (Disentis/Mustér)|7186
18-000065|Camischolas (Tujetsch)|7187
18-000432|Sedrun (Tujetsch)|7188
18-000382|Rueras (Tujetsch)|7189
18-000514|Trimmis|7201
18-000414|Says (Trimmis)|7202
18-000530|Untervaz|7204
18-000572|Zizers|7205
18-000197|Igis (Landquart)|7206
18-000255|Malans|7208
18-000434|Seewis im Prättigau|7212
18-000433|Seewis Dorf (Seewis im Prättigau)|7212
18-000544|Valzeina (Grüsch)|7213
18-000187|Grüsch|7214
18-000435|Seewis-Pardisla (Seewis im Prättigau)|7214
18-000436|Seewis-Schmitten (Seewis im Prättigau)|7214
18-000154|Fanas (Grüsch)|7215
18-000421|Schiers|7220
18-000303|Ober Pusserein (Schiers)|7220
18-000274|Mittel Lunden (Schiers)|7222
18-000251|Luzein|7223
18-000057|Buchen im Prättigau (Luzein)|7223
18-000125|Dalfazza (Luzein)|7223
18-000192|Hinter Lunden (Luzein)|7223
18-000355|Putz (Luzein)|7224
18-000152|Fajauna (Schiers)|7226
18-000476|Stels (Schiers)|7226
18-000429|Schuders (Schiers)|7228
18-000206|Jenaz|7231
18-000345|Pragg-Jenaz (Jenaz)|7231
18-000176|Furna|7232
18-000160|Fideris|7235
18-000480|Strahlegg (Fideris)|7235
18-000215|Küblis|7240
18-000127|Dalvazza (Luzein)|7240
18-000498|Tälfsch (Küblis)|7240
18-000112|Conters im Prättigau|7241
18-000316|Pany (Luzein)|7243
18-000465|St. Antönien Ascharina (Luzein)|7245
18-000464|St. Antönien (Luzein)|7246
18-000395|Saas (Klosters)|7247
18-000214|Klosters (Klosters)|7249
18-000444|Serneus (Klosters)|7249
18-000003|Aeuja (Klosters)|7250
18-000279|Monbiel (Klosters)|7250
18-000212|Klosters Dorf (Klosters)|7252
18-000104|Clavadel (Davos)|7260
18-000134|Davos Dorf (Davos)|7260
18-000135|Davos Platz (Davos)|7260
18-000136|Davos Wolfgang (Davos)|7265
18-000417|Schatzalp (Davos)|7270
18-000169|Frauenkirch (Davos)|7276
18-000184|Glaris (Davos)|7277
18-000280|Monstein (Davos)|7278
18-000224|Landquart|7302
18-000263|Mastrils (Landquart)|7303
18-000162|Fläsch|7304
18-000253|Maienfeld|7304
18-000207|Jenins|7307
17-000029|Bad Ragaz|7310
17-000339|Pfäfers|7310
17-000420|St. Margrethenberg (Pfäfers)|7313
17-000472|Vadura (Pfäfers)|7314
17-000475|Vättis (Pfäfers)|7315
17-000473|Valens (Pfäfers)|7317
17-000474|Vasön (Pfäfers)|7317
17-000390|Sargans|7320
17-000345|Prod (Sargans)|7320
17-000340|Pizol (Vilters-Wangs)|7323
17-000493|Wangs (Vilters-Wangs)|7323
17-0493.2|Maienberg (Vilters-Wangs)|7323
17-000479|Vilters-Wangs|7324
17-000263|Mels|7325
17-000400|Schwendi (Mels)|7325
17-000501|Weisstannen (Mels)|7326
18-000044|Bonaduz|7402
18-000365|Rhäzüns|7403
18-000156|Feldis/Veulden (Domleschg)|7404
18-000378|Rothenbrunnen|7405
18-000511|Trans (Domleschg)|7407
18-000092|Cazis|7408
18-000362|Realta (Cazis)|7408
18-000418|Schauenberg (Cazis)|7408
18-000529|Unterrealta (Cazis)|7408
18-000449|Sils im Domleschg|7411
18-000416|Scharans|7412
18-000177|Fürstenau|7413
18-000178|Fürstenaubruck (Fürstenau)|7413
18-000347|Pratval (Domleschg)|7415
18-000374|Rodels (Domleschg)|7415
18-000009|Almens (Domleschg)|7416
18-000322|Paspels (Domleschg)|7417
18-000525|Tumegl/Tomils (Domleschg)|7418
18-000419|Sched (Domleschg)|7419
18-000353|Purz (Domleschg)|7419
18-000483|Summaprada (Cazis)|7421
18-000501|Tartar (Cazis)|7422
18-000341|Portein (Cazis)|7423
18-000412|Sarn (Cazis)|7423
18-000236|Lescha (Cazis)|7423
18-000349|Präz (Cazis)|7424
18-000126|Dalin (Cazis)|7424
18-000262|Masein|7425
18-000163|Flerden|7426
18-000534|Urmein|7427
18-000079|Casaritsch (Urmein)|7427
18-000311|Oberurmein (Urmein)|7427
18-000520|Tschappina|7428
18-000507|Thusis|7430
18-000376|Rongellen|7430
18-000297|Mutten (Thusis)|7431
18-000308|Obermutten (Thusis)|7431
18-000364|Reischen (Zillis-Reischen)|7432
18-000571|Zillis (Zillis-Reischen)|7432
18-000084|Casti (Muntogna da Schons)|7433
18-000145|Donath (Muntogna da Schons)|7433
18-000324|Farden (Muntogna da Schons)|7433
18-000264|Mathon (Muntogna da Schons)|7433
18-000564|Wergenstein (Muntogna da Schons)|7433
18-000241|Lohn (Muntogna da Schons)|7433
18-000482|Sufers|7434
18-000463|Spluga (Rheinwald)|7435
18-000266|Medels im Rheinwald (Rheinwald)|7436
18-000300|Nufenen (Rheinwald)|7437
18-000194|Hinterrhein (Rheinwald)|7438
18-000018|Andeer|7440
18-000036|Bärenburg (Andeer)|7440
18-000107|Clugin (Andeer)|7442
18-000331|Pignia (Andeer)|7443
18-000031|Ausserferrera (Ferrera)|7444
18-000204|Innerferrera (Ferrera)|7445
18-000032|Avers|7446
18-000070|Campsut-Cröt (Avers)|7446
18-000017|Am Bach (Avers)|7447
18-000209|Juf (Avers)|7448
18-000508|Tiefencastel (Albula/Alvra)|7450
18-000016|Alvaschein (Albula/Alvra)|7451
18-000120|Cunter (Surses)|7452
18-000509|Tinizong (Surses)|7453
18-000375|Rona (Surses)|7454
18-000291|Mulegns (Surses)|7455
18-000259|Marmorera (Surses)|7456
18-000485|Sur (Surses)|7456
18-000042|Bivio (Surses)|7457
18-000278|Mon (Albula/Alvra)|7458
18-000477|Stierva (Albula/Alvra)|7459
18-000413|Savognin (Surses)|7460
18-000403|Salouf (Surses)|7462
18-000372|Riom (Surses)|7463
18-000320|Parsonz (Surses)|7464
18-000487|Surava (Albula/Alvra)|7472
18-000014|Alvaneu (Albula/Alvra)|7473
18-000015|Alvaneu Bad (Albula/Alvra)|7473
18-000161|Filisur (Bergün Filisur)|7477
18-000039|Bergün/Bravuogn (Bergün Filisur)|7482
18-000350|Preda (Bergün Filisur)|7482
18-000481|Stugl/Stuls (Bergün Filisur)|7482
18-000229|Latsch (Bergün Filisur)|7484
18-000426|Schmitten|7493|Schmitten/Ferrera
18-000565|Wiesen (Davos)|7494
18-000208|Jenisberg (Bergün Filisur)|7494
18-000467|St. Moritz|7500
18-000468|St. Moritz Bad|7500
18-000040|Bever|7502
18-000405|Samedan|7503
18-000340|Pontresina|7504
18-000094|Celerina/Schlarigna|7505
18-000096|Champfèr (St. Moritz)|7512
18-000491|Surlej (Silvaplana)|7512
18-000452|Silvaplana|7513
18-000158|Fex-Curtins (Sils im Engadin/Segl)|7514
18-000437|Segl-Baselgia (Sils im Engadin/Segl)|7514
18-000438|Sils/Segl-Maria (Sils im Engadin/Segl)|7514
18-000109|Coltura (Bregaglia)|7516
18-000257|Maloja (Bregaglia)|7516
18-000337|Plaun da Lej (Sils im Engadin/Segl)|7517
18-000216|La Punt-Chamues-ch|7522
18-000252|Madulain|7523
18-000574|Zuoz|7524
18-000415|S-chanf|7525
18-000103|Cinuos-chel (S-chanf)|7526
18-000569|Zernez|7527
18-000049|Brail (Zernez)|7527
18-000522|Tschierv (Val Müstair)|7530
18-000173|Fuldera (Val Müstair)|7533
18-000243|Lü (Val Müstair)|7534
18-000249|Lüsai (Val Müstair)|7534
18-000539|Valchava (Val Müstair)|7535
18-000471|Sta Maria Val Müstair (Val Müstair)|7536
18-000295|Müstair (Val Müstair)|7537
18-000496|Susch (Zernez)|7542
18-000232|Lavin (Zernez)|7543
18-000023|Ardez (Scuol)|7545
18-000188|Guarda (Scuol)|7545
18-000047|Bos-cha (Scuol)|7545
18-000431|Scuol|7550
18-000170|Ftan (Scuol)|7551
18-000172|Ftan Pitschen (Scuol)|7551
18-000500|Tarasp (Scuol)|7552
18-000562|Vulpera (Scuol)|7552
18-000443|Sent (Scuol)|7554
18-000117|Crusch (Scuol)|7554
18-000358|Ramosch (Valsot)|7556
18-000557|Vna (Valsot)|7557
18-000558|Vnà (Valsot)|7557
18-000523|Tschlin (Valsot)|7558
18-000478|Strada (Valsot)|7558
18-000260|Martina (Valsot)|7560
18-000110|Compatsch (Samnaun)|7562
18-000227|Laret (Samnaun)|7562
18-000334|Plan (Samnaun)|7562
18-000359|Ravaisch (Samnaun)|7562
18-000406|Samnaun|7563
18-000552|Vicosoprano (Bregaglia)|7602
18-000078|Casaccia (Bregaglia)|7602
18-000379|Roticcio (Bregaglia)|7602
18-000475|Stampa (Bregaglia)|7604
18-000046|Borgonovo (Bregaglia)|7604
18-000045|Bondo (Bregaglia)|7606
18-000352|Promontogno (Bregaglia)|7606
18-000082|Castasegna (Bregaglia)|7608
18-000454|Soglio (Bregaglia)|7610
18-000342|Poschiavo|7710
18-000010|Alp Grüm (Poschiavo)|7710
18-000073|Canton (Poschiavo)|7710
18-000313|Ospizio Bernina (Poschiavo)|7710
18-000315|Pagnoncini (Poschiavo)|7710
18-000390|S. Carlo (Poschiavo)|7741
18-000217|La Rösa (Poschiavo)|7742
18-000447|Sfazù (Poschiavo)|7742
18-000056|Brusio|7743
18-000270|Miralago (Brusio)|7743
18-000069|Campocologno (Brusio)|7744
18-000237|Li Curt (Poschiavo)|7745
18-000343|Prada (Poschiavo)|7745
18-000233|Le Prese (Poschiavo)|7746
18-000551|Viano (Brusio)|7747
18-000067|Campascio (Brusio)|7748
01-000781|Zürich|8000
01-000115|City (Kr.1) (Zürich)|8000
01-000292|Hochschulen (Kr. 1) (Zürich)|8000
01-000378|Lindenhof (Kr. 1) (Zürich)|8001
01-000527|Rathaus (Kr. 1) (Zürich)|8001
01-000165|Enge (Kr.2) (Zürich)|8002
01-000370|Leimbach (Kr. 2) (Zürich)|8002
01-000768|Wollishofen (Kr. 2) (Zürich)|8002
01-000026|Alt-Wiedikon (Kr. 3) (Zürich)|8003
01-000200|Friesenberg (Kr. 3) (Zürich)|8003
01-000617|Sihlfeld (Kr. 3) (Zürich)|8003
01-000742|Wiedikon (Kr.3) (Zürich)|8003
01-000042|Aussersihl (Kr.4) (Zürich)|8004
01-000256|Hard (Kr. 4) (Zürich)|8004
01-000361|Langstrasse (Kr. 4) (Zürich)|8004
01-000733|Werd (Kr. 4) (Zürich)|8004
01-000169|Escher-Wyss (Kr. 5) (Zürich)|8005
01-000207|Gewerbeschule (Kr. 5) (Zürich)|8005
01-000326|Industrie (Kr.5) (Zürich)|8005
01-000493|Oberstrass (Kr. 6) (Zürich)|8006
01-000698|Unterstrass (Kr. 6) (Zürich)|8006
01-000408|Mühlebach (Kr. 8) (Zürich)|8008
01-000606|Seefeld (Kr. 8) (Zürich)|8008
01-000727|Weinegg (Kr. 8) (Zürich)|8008
01-000425|Neumünster (Kr.7) (Zürich)|8032
01-000764|Wipkingen (Kr.10) (Zürich)|8037
01-000193|Fluntern (Kr. 7) (Zürich)|8044
01-000284|Hirslanden (Kr. 7) (Zürich)|8044
01-000309|Hottingen (Kr. 7) (Zürich)|8044
01-000203|Geeren (Dübendorf)|8044
01-000219|Gockhausen (Dübendorf)|8044
01-000164|Giesshübel (Kr.3) (Zürich)|8045
01-000015|Affoltern (Kr.11) (Zürich)|8046
01-000019|Albisrieden (Kr.9) (Zürich)|8047
01-000025|Altstetten (Kr. 9) (Zürich)|8048
01-000304|Höngg (Kr. 10) (Zürich)|8049
01-000502|Oerlikon (Kr. 11) (Zürich)|8050
01-000605|Seebach (Kr. 11) (Zürich)|8050
01-000286|Hirzenbach (Kr. 12) (Zürich)|8051
01-000568|Saatlen (Kr. 12) (Zürich)|8051
01-000601|Schwamendingen (Kr.12) (Zürich)|8051
01-000766|Witikon (Kr.7) (Zürich)|8053
01-000475|Oberengstringen|8102
01-000691|Unterengstringen|8103
01-000728|Weiningen|8104
01-000529|Regensdorf|8105
01-000725|Watt (Regensdorf)|8105
01-000007|Adlikon (Regensdorf)|8106
01-000093|Buchs|8107
01-000120|Dällikon|8108
01-0691.1|Kloster Fahr (Unterengstringen)|8109
01-000509|Otelfingen|8112
01-000080|Boppelsen|8113
01-000121|Dänikon|8114
01-000322|Hüttikon|8115
01-000178|Fällanden|8117
01-000424|Neuhus (Fällanden)|8117
01-000516|Pfaffenstein (Fällanden)|8117
01-000517|Pfaffhausen (Fällanden)|8118
01-000055|Benglen (Fällanden)|8121
01-000394|Maur|8122
01-000068|Binz (Maur)|8122
01-000664|Uessikon (Maur)|8122
01-000147|Ebmatingen (Maur)|8123
01-000777|Zollikon|8125
01-000613|Sennhof (Zollikon)|8125
01-000776|Zollikerberg (Zollikon)|8125
01-000779|Zumikon|8126
01-000011|Aesch (Maur)|8127|Aesch (Maur)
01-000107|Chaltenstein (Küsnacht)|8127
01-000195|Forch (Küsnacht)|8127|Forch (Küsnacht)
01-000241|Guldenen (Egg)|8127
01-000330|Itschnach (Küsnacht)|8127
01-000376|Limberg (Küsnacht)|8127
01-000423|Neuhaus (Egg)|8127
01-000524|Rällikon (Egg)|8127
01-000582|Scheuren (Maur)|8127
01-000590|Schmalzgrueb (Küsnacht)|8127
01-000719|Wangen (Küsnacht)|8127
01-000765|Wiserholz (Küsnacht)|8127
01-000150|Egg|8132
01-000282|Hinteregg (Egg)|8132
01-000172|Esslingen (Egg)|8133
01-000008|Adliswil|8134
01-000306|Horgen|8135
01-000360|Langnau am Albis|8135
01-000032|Arn (Horgen)|8135
01-000112|Chlausen (Horgen)|8135
01-000407|Morschwand (Horgen)|8135
01-000616|Sihlbrugg Station (Horgen)|8135
01-000618|Sihlwald (Horgen)|8135
01-000650|Thalwil|8136
01-000202|Gattikon (Thalwil)|8136
01-000669|Uitikon|8142
01-000547|Ringlikon (Uitikon)|8142
01-000712|Waldegg (Uitikon)|8142
01-000627|Stallikon|8143
01-000094|Buechenegg (Stallikon)|8143
01-000611|Sellenbüren (Stallikon)|8143
01-000507|Opfikon|8152
01-000216|Glattbrugg (Opfikon)|8152
01-000482|Glattpark (Opfikon)|8152
01-000561|Rümlang|8153
01-000109|Chatzenrüti (Rümlang)|8153
01-000476|Oberglatt|8154
01-000298|Hofstetten (Oberglatt)|8154
01-000432|Niederhasli|8155
01-000259|Hasliberg (Niederhasli)|8155
01-000401|Mettmenhasli (Niederhasli)|8155
01-000415|Nassenwil (Niederhasli)|8155
01-000477|Oberhasli (Niederhasli)|8156
01-000128|Dielsdorf|8157
01-000528|Regensberg|8158
01-000634|Steinmaur|8162
01-000640|Sünikon (Steinmaur)|8162
01-000044|Bachs|8164
01-000495|Oberweningen|8165
01-000587|Schleinikon|8165
01-000594|Schöfflisdorf|8165
01-000118|Dachsleren (Schleinikon)|8165
01-000723|Wasen (Schleinikon)|8165
01-000436|Niederweningen|8166
01-000431|Niederglatt|8172
01-000416|Neerach|8173
01-000453|Ober Neerach (Neerach)|8173
01-000541|Riedt (Neerach)|8173
01-000624|Stadel|8174
01-000521|Raat (Stadel)|8174
01-000600|Schüpfheim (Stadel)|8174
01-000758|Windlach (Stadel)|8175
01-000097|Bülach|8180
01-000168|Eschenmosen (Bülach)|8180
01-000442|Nussbaumen (Bülach)|8180
01-000308|Höri|8181
01-000433|Niederhöri (Höri)|8181
01-000481|Oberhöri (Höri)|8181
01-000291|Hochfelden|8182
01-000043|Bachenbülach|8184
01-000760|Winkel|8185
01-000565|Rüti (Winkel)|8185
01-000604|Seeb (Winkel)|8185
01-000726|Weiach|8187
01-000217|Glattfelden|8192
01-000532|Rheinsfelden (Glattfelden)|8192
01-000579|Schachen (Glattfelden)|8192
01-000782|Zweidlen (Glattfelden)|8192
01-000152|Eglisau|8193
01-000610|Seglingen (Eglisau)|8193
01-000655|Tössriederen (Eglisau)|8193
01-000318|Hüntwangen|8194
01-000724|Wasterkingen|8195
01-000745|Wil|8196
01-000092|Buchenloo (Wil)|8196
01-000320|Hüslihof (Wil)|8196
01-000522|Rafz|8197
01-000619|Solgen (Rafz)|8197
14-000037|Schaffhausen|8200
14-000026|Mühlental (Schaffhausen)|8200
14-000040|Sommerwies (Schaffhausen)|8200
14-000015|Gruben (Schaffhausen)|8200
14-000007|Breite (Schaffhausen)|8200
14-000010|Buchthalen (Schaffhausen)|8203
14-000020|Herblingen (Schaffhausen)|8207
01-000367|Laufen-Uhwiesen|8212
14-000028|Neuhausen am Rheinfall|8212
01-000438|Nohl (Laufen-Uhwiesen)|8212
14-000029|Neunkirch|8213
14-000014|Gächlingen|8214
14-000017|Hallau|8215
14-000031|Oberhallau|8216
14-000049|Wilchingen|8217
14-000047|Unterneuhaus (Wilchingen)|8217
14-000033|Osterfingen (Wilchingen)|8218
14-000046|Trasadingen|8219
14-000005|Beringen|8222
14-000016|Guntmadingen (Beringen)|8223
14-000024|Löhningen|8224
14-000039|Siblingen|8225
14-000038|Schleitheim|8226
14-000004|Beggingen|8228
14-000019|Hemmental (Schaffhausen)|8231
14-000025|Merishausen|8232
14-000002|Bargen|8233
14-000044|Stetten|8234
14-000023|Lohn|8235
14-000012|Büttenhardt|8236
14-000032|Opfertshofen (Thayngen)|8236
14-000013|Dörflingen|8239
14-000027|Neu Dörflingen (Dörflingen)|8239
14-000045|Thayngen|8240
14-000003|Barzheim (Thayngen)|8241
14-000006|Bibern (Thayngen)|8242
14-000022|Hofen (Thayngen)|8242
14-000001|Altdorf (Thayngen)|8243
01-000188|Feuerthalen|8245
01-000363|Langwiesen (Feuerthalen)|8246
01-000194|Flurlingen|8247
20-000391|Unterschlatt (Schlatt)|8252
20-000006|Alt Paradies (Schlatt)|8252
20-000074|Dickihof (Schlatt)|8252
20-000251|Mett-Oberschlatt (Schlatt)|8252
20-000291|Oberschlatt (Schlatt)|8252
20-000075|Diessenhofen|8253
20-000348|St. Katharinental (Diessenhofen)|8253
20-000425|Willisdorf (Diessenhofen)|8253
20-000024|Basadingen (Basadingen-Schlattingen)|8254
20-000328|Schlattingen (Basadingen-Schlattingen)|8255
20-000396|Wagenhausen|8259
20-000104|Etzwilen (Wagenhausen)|8259
20-000206|Kaltenbach (Wagenhausen)|8259
20-000309|Rheinklingen (Wagenhausen)|8259
14-000042|Stein am Rhein|8260
14-000011|Burg (Stein am Rhein)|8260
14-000018|Hemishofen|8261
14-000034|Ramsen|8262
14-000048|Wiesholz (Ramsen)|8262
14-0034.2|Hofenacker (Ramsen)|8262
14-000008|Buch|8263
20-000099|Eschenz|8264
20-000214|Klingenzell (Mammern)|8264
20-000242|Mammern|8265
20-000353|Steckborn|8266
20-000030|Berlingen|8267
20-000323|Salenstein|8268
20-000243|Mannenbach (Salenstein)|8268
20-000119|Fruthwilen (Salenstein)|8269
20-000097|Ermatingen|8272
20-000370|Triboltingen (Ermatingen)|8273
20-000127|Gottlieben|8274
20-000362|Tägerwilen|8274
20-000217|Kreuzlingen|8280
01-000349|Kloten|8302
01-000046|Bänikon (Kloten)|8302
01-000205|Gerlisberg (Kloten)|8302
01-000050|Bassersdorf|8303
01-000045|Baltenswil (Bassersdorf)|8303
01-000714|Wallisellen|8304
01-000130|Dietlikon|8305
01-000721|Wangen-Brüttisellen|8306
01-000088|Brüttisellen (Wangen-Brüttisellen)|8306
01-000073|Bisikon (Illnau-Effretikon)|8307
01-000148|Effretikon (Illnau-Effretikon)|8307
01-000305|Horben (Illnau-Effretikon)|8307
01-000399|Mesikon (Illnau-Effretikon)|8307
01-000484|Oberillnau (Illnau-Effretikon)|8307
01-000515|Ottikon (Illnau-Effretikon)|8307
01-000189|First (Illnau-Effretikon)|8307
01-000017|Agasul (Illnau-Effretikon)|8308
01-000325|Illnau (Illnau-Effretikon)|8308
01-000441|Nürensdorf|8309
01-000071|Birchwil (Nürensdorf)|8309
01-000083|Breite (Nürensdorf)|8309
01-000498|Oberwil (Nürensdorf)|8309
01-000377|Lindau|8310
01-000170|Eschikon (Lindau)|8310
01-000226|Grafstal (Lindau)|8310
01-000339|Kemptthal (Lindau)|8310
01-000348|Kleinikon (Lindau)|8310
01-0123.2|Rossberg (Winterthur)|8310
01-000087|Brütten|8311
01-000762|Winterberg (Lindau)|8312
01-000354|Kyburg (Illnau-Effretikon)|8314
01-000086|Brünggen (Illnau-Effretikon)|8314
01-000643|Tagelswangen (Lindau)|8317
01-000180|Fehraltorf|8320
01-000564|Russikon|8322
01-000243|Gündisau (Russikon)|8322
01-000387|Madetswil (Russikon)|8322
01-000562|Rumlikon (Russikon)|8322
01-000756|Wilhof (Russikon)|8322
01-000518|Pfäffikon|8330
01-000270|Hermatswil (Pfäffikon)|8330
01-000315|Humbel (Pfäffikon)|8330
01-000444|Ober Balm (Pfäffikon)|8330
01-000713|Wallikon (Pfäffikon)|8330
01-000040|Auslikon (Pfäffikon)|8331
01-000290|Hittnau|8335
01-000144|Dürstelen (Hittnau)|8335
01-000257|Hasel (Hittnau)|8335
01-000328|Isikon (Hittnau)|8335
01-000478|Oberhittnau (Hittnau)|8335
01-000595|Schönau (Hittnau)|8335
01-000283|Hinwil|8340
01-000212|Girenbad (Hinwil)|8340
01-000249|Hadlikon (Hinwil)|8340
01-000373|Lenz (Hinwil)|8340
01-000548|Ringwil (Hinwil)|8340
01-000258|Hasenstrick (Dürnten)|8342
01-000473|Oberdürnten (Dürnten)|8342
01-000555|Rothus (Dürnten)|8342
01-000735|Wernetshausen (Hinwil)|8342
01-000048|Bäretswil|8344
01-000064|Bettswil (Bäretswil)|8344
01-000281|Hinterburg (Bäretswil)|8344
01-000427|Neuthal (Bäretswil)|8344
01-000471|Oberdorf (Bäretswil)|8344
01-000722|Wappenswil (Bäretswil)|8344
01-000005|Adetswil (Bäretswil)|8345
01-000161|Elsau|8352
01-000460|Ober Schottikon (Elsau)|8352
01-000526|Räterschen (Elsau)|8352
01-000683|Unter Schottikon (Elsau)|8352
01-000536|Ricketwil (Winterthur)|8352
01-000158|Elgg|8353
01-000127|Dickbuch (Elgg)|8353
01-000244|Gündlikon (Wiesendangen)|8353
01-000314|Huggenberg (Elgg)|8353
01-000375|Liebensberg (Wiesendangen)|8353
01-000631|Stegen (Wiesendangen)|8353
01-000732|Wenzikon (Elgg)|8353
01-000780|Zünikon (Wiesendangen)|8353
01-000297|Hofstetten (Elgg)|8354
20-000001|Aadorf|8355
20-000103|Ettenhausen (Aadorf)|8356
20-000135|Guntershausen (Aadorf)|8357
20-000101|Eschlikon|8360
20-000399|Wallenwil (Eschlikon)|8360
20-0117.2|Holpmishus (Münchwilen)|8360
20-0399.2|Hurnen (Eschlikon)|8360
20-000022|Balterswil (Bichelsee-Balterswil)|8362
20-000196|Ifwil (Bichelsee-Balterswil)|8362
20-000202|Itasle (Bichelsee-Balterswil)|8362
20-000268|Niderhofe (Bichelsee-Balterswil)|8362
20-000034|Bichelsee (Bichelsee-Balterswil)|8363
01-000420|Neubrunn (Turbenthal)|8363
20-000342|Sirnach|8370
20-000055|Büfelden (Sirnach)|8370
20-000062|Busswil (Sirnach)|8370
20-000125|Gloten (Sirnach)|8370
20-000186|Hub (Sirnach)|8370
20-000113|Fischingen|8371
20-000003|Aawil (Fischingen)|8371
20-000054|Buewil (Fischingen)|8371
20-000336|Schurten (Fischingen)|8371
20-000363|Tanegg (Fischingen)|8371
20-000394|Vogelsang (Fischingen)|8371
20-000427|Wis (Fischingen)|8371
20-000180|Horben (Sirnach)|8372
20-000416|Wiezikon (Sirnach)|8372
20-000082|Dussnang (Fischingen)|8374
20-000294|Oberwangen (Fischingen)|8374
20-000020|Au (Fischingen)|8376
01-000763|Winterthur|8400
01-000393|Mattenbach (Winterthur)|8400
01-000625|Stadt (Winterthur)|8400
01-000123|Dättnau (Winterthur)|8400
01-000236|Grüze (Winterthur)|8400
01-000265|Heiligberg (Winterthur)|8400
01-000421|Neuburg (Winterthur)|8400
01-000491|Oberseen (Winterthur)|8400
01-000530|Reutlingen (Winterthur)|8400
01-000589|Schlosstal (Winterthur)|8400
01-000623|Stadel (Winterthur)|8400
01-000145|Deutweg (Winterthur)|8400
01-000552|Rosenberg (Winterthur)|8400
01-000701|Veltheim (Winterthur)|8400
01-0145.2|Gutschick (Winterthur)|8400
01-0145.3|Endliker (Winterthur)|8400
01-0265.2|Lind (Winterthur)|8400
01-0265.3|Altstadt (Winterthur)|8400
01-0265.5|Brühlberg (Winterthur)|8400
01-0265.6|Neuwiesen (Winterthur)|8400
01-0552.2|Blumenau (Winterthur)|8400
01-000499|Oberwinterthur (Winterthur)|8404
01-0263.2|Hegmatten (Winterthur)|8404
01-0263.3|Talacker (Winterthur)|8404
01-0263.4|Guggenbühl (Winterthur)|8404
01-0263.5|Zinzikon (Winterthur)|8404
01-000609|Seen (Winterthur)|8405
01-0612.2|Ganzenbühl (Winterthur)|8405
01-0612.3|Büelwiesen (Winterthur)|8405
01-0612.4|Sonnenberg (Winterthur)|8405
01-0612.5|Waser (Winterthur)|8405
01-0612.6|Waldegg (Winterthur)|8405
01-000324|Iberg (Winterthur)|8405
01-000156|Eidberg (Winterthur)|8405
01-000223|Gotzenwil (Winterthur)|8405
01-000654|Töss (Winterthur)|8406
01-0123.3|Eichliacker (Winterthur)|8406
01-0265.4|Tössfeld (Winterthur)|8406
01-000771|Wülflingen (Winterthur)|8408
01-0421.2|Oberfeld (Winterthur)|8408
01-0421.3|Lindenplatz (Winterthur)|8408
01-0421.4|Weinberg (Winterthur)|8408
01-0421.5|Taggenberg (Winterthur)|8408
01-0421.6|Härti (Winterthur)|8408
01-0421.7|Niederfeld (Winterthur)|8408
01-0421.8|Hardau (Winterthur)|8408
01-000263|Hegi (Winterthur)|8409
01-000009|Aesch (Neftenbach)|8412
01-000317|Hünikon (Neftenbach)|8412
01-000540|Riet (Neftenbach)|8412
01-000417|Neftenbach|8413
01-000091|Buch am Irchel|8414
01-000052|Bebikon (Buch am Irchel)|8414
01-000125|Desibach (Buch am Irchel)|8414
01-000670|Unter Buch (Buch am Irchel)|8414
01-000752|Wiler (Buch am Irchel)|8414
01-000060|Berg am Irchel|8415
01-000227|Gräslikon (Berg am Irchel)|8415
01-000192|Flaach|8416
01-000443|Nussberg (Schlatt)|8418
01-000490|Oberschlatt (Schlatt)|8418
01-000585|Schlatt|8418
01-000716|Waltenstein (Schlatt)|8418
01-000122|Dättlikon|8421
01-000519|Pfungen|8422
01-000162|Embrach|8424
01-000474|Oberembrach|8425
01-000384|Lufingen|8426
01-000039|Augwil (Lufingen)|8426
01-000198|Freienstein-Teufen|8427
01-000551|Rorbas|8427
01-000648|Teufen (Freienstein-Teufen)|8427
01-000754|Wiler (Rorbas)|8427
01-000276|Hettlingen|8442
01-000268|Henggart|8444
01-000117|Dachsen|8447
01-000028|Andelfingen|8450
01-000345|Kleinandelfingen|8451
01-000006|Adlikon (Andelfingen)|8452
01-000124|Dätwil (Andelfingen)|8452
01-000437|Niederwil (Andelfingen)|8452
01-000023|Alten (Kleinandelfingen)|8453
14-000009|Buchberg|8454
14-000036|Rüdlingen|8455
01-000316|Humlikon (Andelfingen)|8457
01-000135|Dorf|8458
01-000704|Volken|8459
01-000391|Marthalen|8460
01-000583|Schilling (Marthalen)|8460
01-000503|Oerlingen (Kleinandelfingen)|8461
01-000531|Rheinau|8462
01-000426|Neurheinau (Rheinau)|8462
01-000056|Benken|8463
01-000159|Ellikon am Rhein (Marthalen)|8464
01-000657|Trüllikon|8465
01-000558|Rudolfingen (Trüllikon)|8465
01-000750|Wildensbuch (Trüllikon)|8465
01-000658|Truttikon|8467
01-000102|Burghof (Ossingen)|8467
01-000215|Gisenhard (Ossingen)|8467
01-000715|Waltalingen (Stammheim)|8468
01-000245|Guntalingen (Stammheim)|8468
01-000119|Dägerlen|8471
01-000047|Bänk (Dägerlen)|8471
01-000057|Berg (Dägerlen)|8471
01-000497|Oberwil (Dägerlen)|8471
01-000567|Rutschwil (Dägerlen)|8471
01-000614|Seuzach|8472
01-000487|Oberohringen (Seuzach)|8472
01-000506|Ohringen (Seuzach)|8472
01-000133|Dinhard|8474
01-000171|Eschlikon (Dinhard)|8474
01-000342|Kirch Dinhard (Dinhard)|8474
01-000707|Vorder Grüt (Dinhard)|8474
01-000731|Welsikon (Dinhard)|8474
01-000508|Ossingen|8475
01-000697|Unterstammheim (Stammheim)|8476
01-000492|Oberstammheim (Stammheim)|8477
01-000751|Wilen bei Neunforn (Stammheim)|8477
01-000649|Thalheim an der Thur|8478
01-000248|Gütighausen (Thalheim an der Thur)|8478
01-000024|Altikon|8479
01-000184|Feldi (Altikon)|8479
01-000673|Unter Herten (Altikon)|8479
01-000612|Sennhof (Winterthur)|8482
01-000773|Zell|8483
01-000035|Au (Zell)|8483
01-000351|Kollbrunn (Zell)|8483
01-000366|Lättenberg (Zell)|8483
01-000448|Ober Langenhard (Zell)|8483
01-000674|Unter Langenhard (Zell)|8483
01-000729|Weisslingen|8484
01-000126|Dettenried (Weisslingen)|8484
01-000372|Lendikon (Weisslingen)|8484
01-000418|Neschwil (Weisslingen)|8484
01-000651|Theilingen (Weisslingen)|8484
01-000545|Rikon (Zell)|8486
01-000525|Rämismühle (Zell)|8487
01-000659|Turbenthal|8488
01-000480|Oberhofen (Turbenthal)|8488
01-000608|Seelmatten (Turbenthal)|8488
01-000749|Wildberg|8489
01-000153|Ehrikon (Wildberg)|8489
01-000748|Wila|8492
01-000037|Au (Wila)|8492
01-000389|Manzenhueb (Wila)|8492
01-000512|Ottenhueb (Wila)|8492
01-000642|Tablat (Turbenthal)|8492
01-000580|Schalchen (Wildberg)|8492
01-000051|Bauma|8493
01-000021|Alt Landenberg (Bauma)|8493
01-000075|Blitterswil (Bauma)|8493
01-000132|Dillhus (Bauma)|8493
01-000333|Juckern (Bauma)|8493
01-000381|Lipperschwändi (Bauma)|8493
01-000572|Saland (Bauma)|8493
01-000584|Schindlet (Bauma)|8493
01-000730|Wellenau (Bauma)|8493
01-000591|Schmidrüti (Turbenthal)|8495
01-000033|Äsch (Fischenthal)|8496
01-000078|Bodmen (Fischenthal)|8496
01-000191|Fischtel (Fischenthal)|8496
01-000374|Lenzen (Fischenthal)|8496
01-000410|Mülibach (Fischenthal)|8496
01-000592|Schmittenbach (Fischenthal)|8496
01-000629|Steg (Fischenthal)|8496
01-000637|Stralegg (Fischenthal)|8496
01-000190|Fischenthal|8497
01-000074|Blattenbach (Wald)|8498
01-000131|Diezikon (Wald)|8498
01-000210|Gibswil (Fischenthal)|8498
01-000246|Güntisberg (Wald)|8498
01-000288|Hischwil (Wald)|8498
01-000289|Hittenberg (Wald)|8498
01-000311|Hubwis (Wald)|8498
01-000332|Jonatal (Wald)|8498
01-000346|Kleinbäretswil (Bäretswil)|8498
01-000543|Riet (Wald)|8498
01-000635|Sternenberg (Bauma)|8499
20-000115|Frauenfeld|8500
20-000056|Bühl (Frauenfeld)|8500
20-000077|Dingenhart (Matzingen)|8500
20-000123|Gerlikon (Frauenfeld)|8500
20-000143|Halingen (Matzingen)|8500
20-000271|Niederwil (Gachnang)|8500
20-000295|Oberwil (Gachnang)|8500
20-000307|Reuti (Thundorf)|8500
20-000316|Rosenhueben (Gachnang)|8500
20-000358|Strass (Gachnang)|8500
20-0358.2|Holiberg (Gachnang)|8500
20-000302|Pfyn|8505
20-000072|Dettighofen (Lengwil)|8505|Dettighofen (Lengwil)
20-0072.1|Dettighofen (Pfyn)|8505
20-000164|Herdern|8506
20-000229|Lanzenneunforn (Herdern)|8506
20-000179|Homburg|8507
20-000182|Hörhausen (Homburg)|8507
20-000322|Salen-Reutenen (Homburg)|8507
20-000133|Gündelhart (Homburg)|8507
20-000306|Reutenen (Homburg)|8507
20-000384|Unter Hörstetten (Homburg)|8508
20-000365|Thundorf|8512
20-000237|Lustdorf (Thundorf)|8512
20-000414|Wetzikon (Thundorf)|8512
20-000038|Bissegg (Amlikon-Bissegg)|8514
20-000011|Amlikon (Amlikon-Bissegg)|8514
20-000023|Bänikon (Amlikon-Bissegg)|8514
20-000111|Fimmelsberg (Amlikon-Bissegg)|8514
20-000207|Kaltenbrunnen (Affeltrangen)|8514
20-000359|Strohwilen (Amlikon-Bissegg)|8514
20-000429|Wolfikon (Amlikon-Bissegg)|8514
20-000002|Aawangen (Aadorf)|8522
20-000154|Häuslenen (Aadorf)|8522
01-000250|Hagenbuch|8523
01-000066|Bewangen (Wiesendangen)|8523
01-000335|Kappel (Hagenbuch)|8523
01-000593|Schneit (Hagenbuch)|8523
20-000375|Uesslingen-Buch|8524
20-000051|Buch bei Frauenfeld (Uesslingen-Buch)|8524
20-000076|Dietingen (Uesslingen-Buch)|8524
20-000199|Iselisberg (Uesslingen-Buch)|8524
20-000371|Trüttlikon (Uesslingen-Buch)|8524
20-000265|Neunforn|8525
20-000107|Farhof (Neunforn)|8525
20-000270|Niederneunforn (Neunforn)|8525
20-000422|Wilen b. Neunforn (Neunforn)|8525
20-000402|Warth-Weiningen|8532
20-000404|Weckingen (Warth-Weiningen)|8532
20-000411|Weiningen (Warth-Weiningen)|8532
20-000195|Hüttwilen|8536
20-000272|Nussbaumen (Hüttwilen)|8537
20-000373|Uerschhausen (Hüttwilen)|8537
01-000743|Wiesendangen|8542
01-000090|Buch (Wiesendangen)|8542
01-000633|Steinegg (Wiesendangen)|8542
01-000062|Bertschikon (Wiesendangen)|8543
01-000242|Gundetswil (Wiesendangen)|8543
20-000209|Kefikon (Gachnang)|8543|Kefikon (Gachnang)
01-0242.2|Kefikon (Wiesendangen)|8543|Kefikon (Wiesendangen)
01-000034|Attikon (Wiesendangen)|8544
01-000278|Hinter Grüt (Rickenbach)|8544
01-000534|Rickenbach|8544
01-000638|Sulz (Rickenbach)|8544
20-000121|Gachnang|8546
20-000200|Islikon (Gachnang)|8546
01-000398|Menzengrüt (Wiesendangen)|8546
20-0209.2|Betelhuuse (Gachnang)|8546
01-000160|Ellikon an der Thur|8548
20-000109|Felben-Wellhausen|8552
20-000147|Harenwilen (Hüttlingen)|8553
20-000194|Hüttlingen|8553
20-000100|Eschikofen (Hüttlingen)|8553
20-000249|Mettendorf (Hüttlingen)|8553
20-000417|Wigoltingen|8554
20-000042|Bonau (Wigoltingen)|8554
20-000122|Gehrau (Wigoltingen)|8554
20-000149|Hasli (Wigoltingen)|8554
20-000225|Langenhart (Müllheim)|8554
20-000393|Ütwilen (Wigoltingen)|8554
20-000259|Müllheim|8555
20-000092|Engwang (Wigoltingen)|8556
20-000197|Illhart (Wigoltingen)|8556
20-000222|Lamperswil (Wigoltingen)|8556
20-000303|Raperswilen|8558
20-000063|Büüre (Raperswilen)|8558
20-000112|Fischbach (Raperswilen)|8558
20-000162|Helsighausen (Raperswilen)|8558
20-000244|Märstetten|8560
20-000007|Altenklingen (Wigoltingen)|8560
20-000041|Boltshausen (Märstetten)|8560
20-000301|Ottoberg (Märstetten)|8561
20-000398|Wäldi|8564
20-000093|Engwilen (Wäldi)|8564
20-000137|Gunterswilen (Wäldi)|8564
20-000151|Hattenhausen (Wäldi)|8564
20-000155|Hefenhausen (Wäldi)|8564
20-000233|Lipperswil (Wäldi)|8564
20-000329|Schmidholz (Wäldi)|8564
20-000346|Sonterswil (Wäldi)|8564
20-000397|Wagerswil (Wigoltingen)|8564
20-000211|Kemmental|8565
20-000090|Engelswilen (Kemmental)|8565
20-000189|Hugelshofen (Kemmental)|8565
20-000296|Oftershausen (Kemmental)|8565
20-000327|Schlatt (Kemmental)|8565
20-000337|Schwaderloh (Kemmental)|8565
20-000366|Tipishuse (Kemmental)|8565
20-000079|Dotnacht (Kemmental)|8566
20-000088|Ellighausen (Kemmental)|8566
20-000234|Lippoldswilen (Kemmental)|8566
20-000266|Neuwilen (Kemmental)|8566
20-000408|Weinfelden|8570
20-000029|Berg|8572
20-000013|Andhausen (Berg)|8572
20-000129|Graltshausen (Berg)|8572
20-000136|Guntershausen (Berg)|8572
20-000009|Altishausen (Kemmental)|8573
20-000341|Siegershausen (Kemmental)|8573
20-000231|Lengwil|8574
20-000198|Illighausen (Lengwil)|8574
20-000060|Bürglen|8575
20-000201|Istighofen (Bürglen)|8575
20-000255|Moos (Bürglen)|8575
20-000248|Mauren (Berg)|8576
20-000334|Schönholzerswilen|8577
20-000139|Hagenbuch (Schönholzerswilen)|8577
20-000141|Hagenwil (Schönholzerswilen)|8577
20-000232|Leutenegg (Schönholzerswilen)|8577
20-000369|Toos (Schönholzerswilen)|8577
20-000012|Amriswil|8580
20-000080|Dozwil|8580
20-000156|Hefenhofen|8580
20-000345|Sommeri|8580
20-000005|Almensberg (Amriswil)|8580
20-000021|Auenhofen (Hefenhofen)|8580
20-000035|Biessenhofen (Amriswil)|8580
20-000047|Brüschwil (Hefenhofen)|8580
20-000069|Chressibuech (Hefenhofen)|8580
20-000140|Hagenwil (Amriswil)|8580
20-000144|Hamisfäld (Hefenhofen)|8580
20-000150|Hatswil (Hefenhofen)|8580
20-000256|Mos (Hefenhofen)|8580
20-000304|Räuchlisberg (Amriswil)|8580
20-000331|Schocherswil (Amriswil)|8581
20-000360|Sulgen|8583
20-000078|Donzhausen (Sulgen)|8583
20-000126|Götighofen (Sulgen)|8583
20-000166|Hessenreuti (Sulgen)|8583
20-000230|Leimbach (Bürglen)|8584
20-000298|Opfershofen (Bürglen)|8584
20-000036|Birwinken|8585
20-000227|Langrickenbach|8585
20-000027|Belzstadel (Langrickenbach)|8585
20-000081|Dünnershaus (Langrickenbach)|8585
20-000085|Eggethof (Langrickenbach)|8585
20-000145|Happerswil (Birwinken)|8585
20-000165|Herrenhof (Langrickenbach)|8585
20-000213|Klarsreuti (Birwinken)|8585
20-000246|Mattwil (Birwinken)|8585
20-000318|Ruetischhuuse (Langrickenbach)|8585
20-000332|Schönenbaumgarten (Langrickenbach)|8585
20-000434|Zuben (Langrickenbach)|8585
20-000096|Erlen|8586
20-000014|Andwil (Birwinken)|8586
20-000017|Äppishuuse (Erlen)|8586
20-000048|Buch (Birwinken)|8586
20-000052|Buchackern (Erlen)|8586
20-000091|Engishofen (Erlen)|8586
20-000094|Ennetaach (Erlen)|8586
20-000159|Heimenhofen (Birwinken)|8586
20-000219|Kümmertshausen (Erlen)|8586
20-000312|Riedt b. Erlen (Erlen)|8586
20-000281|Oberaach (Amriswil)|8587
20-000343|Sitterdorf (Zihlschlacht-Sitterdorf)|8588
20-000239|Lütschwil (Zihlschlacht-Sitterdorf)|8588
20-000313|Riet (Zihlschlacht-Sitterdorf)|8588
20-000418|Wiile (Zihlschlacht-Sitterdorf)|8588
20-000433|Zihlschlacht-Sitterdorf|8589
20-000315|Romanshorn|8590
20-000175|Holz (Romanshorn)|8590
20-000288|Oberhüüsere (Romanshorn)|8590
20-000347|Spitz (Romanshorn)|8590
20-000392|Uttwil|8592
20-000212|Kesswil|8593
20-000138|Güttingen|8594
20-000010|Altnau|8595
20-000261|Münsterlingen|8596
20-000223|Landschlacht (Münsterlingen)|8597
20-000043|Bottighofen|8598
20-000324|Salmsach|8599
20-000106|Fälwis (Salmsach)|8599
20-000190|Hungerbüel (Salmsach)|8599
01-000142|Dübendorf|8600
01-000208|Gfenn (Dübendorf)|8600
01-000271|Hermikon (Dübendorf)|8600
01-000636|Stettbach (Dübendorf)|8600
01-000602|Schwerzenbach|8603
01-000705|Volketswil|8604
01-000341|Kindhausen (Volketswil)|8604
01-000645|Tannenboden (Volketswil)|8604
01-000774|Zimikon (Volketswil)|8604
01-000247|Gutenswil (Volketswil)|8605
01-000228|Greifensee|8606
01-000414|Nänikon (Uster)|8606
01-000736|Werrikon (Uster)|8606
01-000607|Seegräben|8607
01-000003|Aathal (Seegräben)|8607
01-000031|Aretshalden (Seegräben)|8607
01-000082|Brand (Mönchaltorf)|8607
01-000277|Heusberg (Mönchaltorf)|8607
01-000379|Lindhof (Mönchaltorf)|8607
01-000513|Ottenhusen (Seegräben)|8607
01-000569|Sack (Seegräben)|8607
01-000089|Bubikon|8608
01-000357|Landsacher (Bubikon)|8608
01-000466|Ober Wolfhausen (Bubikon)|8608
01-000718|Wändhüslen (Bubikon)|8608
01-000700|Uster|8610
01-000221|Gossau|8614
01-000063|Bertschikon (Gossau)|8614
01-000267|Hellberg (Gossau)|8614
01-000274|Herschmettlen (Gossau)|8614
01-000455|Ober Ottikon (Gossau)|8614
01-000639|Sulzbach (Uster)|8614
01-000199|Freudwil (Uster)|8615
01-000734|Wermatswil (Uster)|8615
01-000539|Riedikon (Uster)|8616
01-000404|Mönchaltorf|8617
01-000504|Oetwil am See|8618
01-000757|Willikon (Oetwil am See)|8618
01-000738|Wetzikon|8620
01-000173|Ettenhausen bei Wetzikon (Wetzikon)|8620
01-000235|Grüt (Gossau)|8624
01-000514|Ottikon (Gossau)|8626
01-000234|Grüningen|8627
01-000331|Itzikon (Grüningen)|8627
01-000566|Rüti|8630|Rüti (ZH)
01-000175|Fägswil (Rüti)|8630
01-000143|Dürnten|8632
01-000644|Tann (Dürnten)|8632
01-000767|Wolfhausen (Bubikon)|8633
01-000303|Hombrechtikon|8634
01-000155|Eichwis (Hombrechtikon)|8634
01-000301|Holgass (Hombrechtikon)|8634
01-000653|Tobel (Hombrechtikon)|8634
01-000666|Uetzikon (Hombrechtikon)|8634
01-0473.2|Breitenmatt (Dürnten)|8635
01-000711|Wald|8636
01-000368|Laupen (Wald)|8637
01-000179|Faltigberg (Wald)|8637
17-000155|Goldingen (Eschenbach)|8638
17-000188|Hintergoldingen (Eschenbach)|8638
17-000323|Oberholz (Eschenbach)|8638
17-000483|Vordersagen (Eschenbach)|8638
17-000351|Rapperswil (Rapperswil-Jona)|8640
05-000035|Freienbach|8640
05-000055|Hurden (Freienbach)|8640
17-000218|Kempraten (Rapperswil-Jona)|8640
05-000071|Lützelau (Freienbach)|8640
05-000133|Ufenau (Freienbach)|8640
05-000134|Unterdorf (Freienbach)|8640
17-000213|Jona (Rapperswil-Jona)|8645
17-000485|Wagen (Rapperswil-Jona)|8646
01-000353|Küsnacht|8700
01-000166|Erlenbach|8703
01-000329|Isler (Erlenbach)|8703
01-000761|Winkel (Erlenbach)|8703
01-000272|Herrliberg|8704
01-000739|Wetzwil (Herrliberg)|8704
01-000397|Meilen|8706
01-000185|Feldmeilen (Meilen)|8706
01-000665|Uetikon am See|8707
01-000229|Grossdorf (Uetikon am See)|8707
01-000343|Kirchbüel (Uetikon am See)|8707
01-000388|Männedorf|8708
01-000626|Stäfa|8712
01-000136|Dorf (Stäfa)|8712
01-000337|Kehlhof (Stäfa)|8712
01-000411|Mutzmalen (Stäfa)|8712
01-000661|Uelikon (Stäfa)|8712
01-000662|Uerikon (Stäfa)|8713
01-000182|Feldbach (Hombrechtikon)|8714
17-000048|Bollingen (Rapperswil-Jona)|8715
17-000396|Schmerikon|8716
17-000033|Benken|8717
17-000389|Sand (Benken)|8717
17-0389.2|Benkner Büchel (Benken)|8717
17-000393|Schänis|8718
17-000093|Dorf (Schänis)|8718
17-000261|Maseltrangen (Schänis)|8718
17-000215|Kaltbrunn|8722
17-000382|Rufi (Schänis)|8723
17-0261.2|Solenberg (Schänis)|8723
17-000117|Ernetschwil (Gommiswald)|8725
17-000149|Gebertingen (Gommiswald)|8725
17-000186|Hinter Schümberg (Gommiswald)|8725
17-000358|Ricken (Gommiswald)|8725
17-000498|Wattwil|9630
17-000359|Ricken (Wattwil)|8726
17-000414|St. Gallenkappel (Eschenbach)|8727
17-000488|Walde (Eschenbach)|8727
17-000470|Uznach|8730
17-000056|Brugg (Uznach)|8730
17-000469|Uznaberg (Uznach)|8730
17-000069|Bürg (Eschenbach)|8732
17-000087|Diemberg (Eschenbach)|8732
17-000122|Fätzikon (Eschenbach)|8732
17-000239|Lenzikon (Eschenbach)|8732
17-000255|Lütschbach (Eschenbach)|8732
17-000292|Neuhaus (Eschenbach)|8732
17-000118|Eschenbach|8733
17-000116|Ermenswil (Eschenbach)|8734
17-000381|Rüeterswil (Eschenbach)|8735
17-000156|Gommiswald|8737
17-000451|Uetliburg (Gommiswald)|8738
17-000360|Rieden (Gommiswald)|8739
17-000394|Schauenberg (Gommiswald)|8739
08-000020|Glarus|8750
08-000049|Riedern (Glarus)|8750
08-000037|Näfels (Glarus Nord)|8752
08-000034|Mollis (Glarus Nord)|8753
08-000038|Netstal (Glarus)|8754
08-000015|Ennenda (Glarus)|8755
08-000016|Enneda-Ennetbühls (Glarus)|8755|Ennetbühls
08-000031|Mitlödi (Glarus Süd)|8756
08-000019|Filzbach (Glarus Nord)|8757
08-000048|Obstalden (Glarus Nord)|8758
08-000036|Mühledorf-Mühletal (Glarus Nord)|8758|Mülital
08-000053|Schwanden (Glarus Süd)|8762
08-000054|Schwändi (Glarus Süd)|8762
08-000055|Sool (Glarus Süd)|8762
08-000014|Engi (Glarus Süd)|8765
08-000065|Engi-Vorderdorf (Glarus Süd)|8765|Vorderdorf
08-000030|Matt (Glarus Süd)|8766
08-000013|Elm (Glarus Süd)|8767
08-000026|Diesbach-Dornhaus (Glarus Süd)|8772|Leuggelbach
08-000039|Nidfurn (Glarus Süd)|8772
08-000021|Haslen (Glarus Süd)|8773
08-000022|Hätzingen (Glarus Süd)|8775
08-000029|Luchsingen (Glarus Süd)|8775
08-000052|Schlatt (Glarus Süd)|8775
08-000005|Betschwanden (Glarus Süd)|8777
08-000009|Diesbach (Glarus Süd)|8777
08-000012|Dornhaus (Glarus Süd)|8777
08-000051|Rüti (Glarus Süd)|8782
08-000027|Linthal (Glarus Süd)|8783
08-000007|Braunwald (Glarus Süd)|8784
01-000340|Kilchberg|8802
01-000563|Rüschlikon|8803
01-000710|Wädenswil|8804
01-000038|Au (Wädenswil)|8804|Au (Wädenswil)
01-000678|Unter Ort (Wädenswil)|8804
01-000533|Richterswil|8805
01-000231|Grüenfeld (Richterswil)|8805
05-000150|Wollerau|8806
05-000006|Bäch (Freienbach)|8806|Bäch (Freienbach)
05-000008|Bächau (Freienbach)|8806
05-000028|Erlen (Wollerau)|8806
05-000050|Hinterbäch (Wollerau)|8806
05-000101|Roos (Wollerau)|8806
05-000088|Pfäffikon (Freienbach)|8808
05-0088.2|Luegeten (Freienbach)|8808
01-000307|Horgenberg (Horgen)|8815
01-000285|Hirzel (Horgen)|8816
01-000597|Schönenberg (Wädenswil)|8824
01-000646|Tanne (Wädenswil)|8824
01-000321|Hütten (Wädenswil)|8825
05-000147|Wilen (Freienbach)|8832
01-000573|Samstagern (Richterswil)|8833
05-000034|Feusisberg|8834
05-000011|Biberbrugg (Feusisberg)|8834
05-000106|Schindellegi (Feusisberg)|8834
05-000027|Einsiedeln|8836
05-000009|Bennau (Einsiedeln)|8836
05-000012|Birchli (Einsiedeln)|8836
05-000026|Egg (Einsiedeln)|8836
05-000053|Horgenberg (Einsiedeln)|8836
05-000107|Schlapprig (Einsiedeln)|8836
05-000108|Schnabelsberg (Einsiedeln)|8836
05-0038.2|Schwyzerbrugg (Einsiedeln)|8836
05-000128|Trachslau (Einsiedeln)|8840
05-000043|Gross (Einsiedeln)|8841
05-000135|Unteriberg|8842
05-000052|Hoch-Ybrig (Oberiberg)|8842
05-000085|Oberiberg|8843
05-000031|Euthal (Einsiedeln)|8844
05-000126|Studen (Unteriberg)|8845
05-000149|Willerzell (Einsiedeln)|8846
05-000002|Alpthal|8849
05-000003|Altendorf|8852
05-000065|Lachen|8853
05-000039|Galgenen|8854
05-000112|Schübelbach|8854
05-000010|Bettnau (Schübelbach)|8854
05-000080|Nuolen (Wangen)|8854
05-000118|Siebnen (Wangen)|8854|Siebnen (Wangen)
05-000143|Wangen|8854
05-0118.1|Siebnen (Schübelbach)|8854|Siebnen (Schübelbach)
05-0118.2|Siebnen (Galgenen)|8854|Siebnen (Galgenen)
05-000132|Tuggen|8856
05-000141|Vorderthal|8857
05-000061|Innerthal|8858
05-000017|Buttikon (Schübelbach)|8863
05-000090|Reichenburg|8864
08-000006|Bilten (Glarus Nord)|8865
08-000040|Niederurnen (Glarus Nord)|8866
08-000068|Ziegelbrücke (Glarus Nord)|8866
08-000047|Oberurnen (Glarus Nord)|8868
17-000499|Weesen|8872
17-000017|Arvenbüel (Amden)|8872
17-000040|Betlis (Amden)|8872
17-000132|Fly (Amden)|8872
17-000013|Amden|8873
08-000035|Mühlehorn (Glarus Nord)|8874
17-000346|Quarten|8877
17-000279|Murg (Quarten)|8877
17-000347|Quinten (Quarten)|8878
17-000341|Pizolpark (Mels)|8879
17-000491|Walenstadt|8880
17-000252|Lüsis (Walenstadt)|8880
17-000447|Tscherlach (Walenstadt)|8881
17-000492|Walenstadtberg (Walenstadt)|8881
17-000466|Unterterzen (Quarten)|8882
17-000334|Oberterzen (Quarten)|8884
17-000269|Mols (Quarten)|8885
17-000256|Mädris-Vermol (Mels)|8886
17-000181|Heiligkreuz (Mels)|8888
17-000343|Plons (Mels)|8889
17-000129|Flums|8890
17-000039|Berschis (Walenstadt)|8892
17-000130|Flums Hochwiese (Flums)|8893
17-000131|Flumserberg (Flums)|8894
17-0130.2|Saxli (Flums)|8894
17-000344|Portels (Flums)|8895
17-000036|Bergheim (Flums)|8896
17-000440|Tannenboden (Flums)|8898
01-000699|Urdorf|8902
01-000072|Birmensdorf|8903
01-000053|Bemer (Birmensdorf)|8903
01-000356|Landikon (Birmensdorf)|8903
01-000549|Risi (Birmensdorf)|8903
01-0549.2|Waldegg (Birmensdorf)|8903
01-000010|Aesch|8904
19-000022|Arni|8905
19-000248|Islisberg|8905
01-000079|Bonstetten|8906
01-000578|Schachen (Bonstetten)|8906
01-000737|Wettswil am Albis|8907
01-000262|Hedingen|8908
01-000016|Affoltern am Albis|8909
01-000187|Ferenbach (Affoltern am Albis)|8909
01-000382|Loh (Affoltern am Albis)|8909
01-000783|Zwillikon (Affoltern am Albis)|8909
01-000544|Rifferswil|8911
01-000500|Obfelden|8912
01-000511|Ottenbach|8913
01-000535|Rickenbach (Ottenbach)|8913
01-000013|Aeugst am Albis|8914
01-000014|Aeugstertal (Aeugst am Albis)|8914
01-000261|Hausen am Albis|8915
19-000250|Jonen|8916
19-000377|Oberlunkhofen|8917
19-000544|Unterlunkhofen|8918
19-000428|Rottenschwil|8919
01-000146|Ebertswil (Hausen am Albis)|8925
01-000336|Kappel am Albis|8926
01-000260|Hauptikon (Kappel am Albis)|8926
01-000412|Näfenhüser (Kappel am Albis)|8926
01-000663|Uerzlikon (Kappel am Albis)|8926
01-000402|Mettmenstetten|8932
01-000116|Dachlissen (Mettmenstetten)|8932
01-000230|Grossholz (Mettmenstetten)|8932
01-000269|Herferswil (Mettmenstetten)|8932
01-000553|Rossau (Mettmenstetten)|8932
01-000392|Maschwanden|8933
01-000350|Knonau|8934
01-000488|Oberrieden|8942
01-000036|Au (Geroldswil)|8951
01-000176|Fahrweid (Weiningen)|8951|Fahrweid (Weiningen)
01-000588|Schlieren|8952
01-000129|Dietikon|8953
01-000206|Geroldswil|8954
01-000505|Oetwil an der Limmat|8955
19-000257|Killwangen|8956
19-000481|Spreitenbach|8957
19-000205|Heitersberg (Spreitenbach)|8957
19-000335|Neuhard (Spreitenbach)|8957
19-000048|Bergdietikon|8962
19-000258|Kindhausen (Bergdietikon)|8962
19-000160|Friedlisberg (Rudolfstetten-Friedlisberg)|8964
19-000429|Rudolfstetten (Rudolfstetten-Friedlisberg)|8964
19-000049|Berikon|8965
19-000200|Hasenberg (Widen)|8965
19-000388|Oberwil-Lieli|8966
19-000586|Widen|8967
17-000410|St. Gallen|9000
17-000353|Rechen (St. Gallen)|9000
17-000436|Südostquartier (St. Gallen)|9000
17-000409|St. Fiden (St. Gallen)|9000
17-000374|Rosenberg (St. Gallen)|9000
17-000303|Nordostquartier (St. Gallen)|9000
17-000231|Lachen (St. Gallen)|9000
17-000212|Innenstadt (St. Gallen)|9000
17-000233|Langgass-Heiligkreuz (St. Gallen)|9008
17-000057|Bruggbach (Wittenbach)|9008
17-000464|Unterlören (Wittenbach)|9008
17-000379|Rotmonten (St. Gallen)|9010
17-000411|St. Gallen Nord (St. Gallen)|9010
17-000415|St. Georgen (St. Gallen)|9011
17-000523|St. Gallen Zentrum (St. Gallen)|9011
17-000365|Riethüsli (St. Gallen)|9012
17-000058|Bruggen (St. Gallen)|9014
17-000412|St. Gallen West (St. Gallen)|9014
17-000513|Winkeln (St. Gallen)|9015
17-000290|Neudorf (St. Gallen)|9016
17-000304|Notkersegg (St. Gallen)|9016
17-000144|Gaiserwald|9030
17-000001|Abtwil (Gaiserwald)|9030
17-000110|Engelburg (Gaiserwald)|9032
17-000463|Untereggen|9033
17-000189|Hinterhof (Untereggen)|9033
17-000104|Eggersriet|9034
15-000013|Grub|9035
17-000163|Grub (Eggersriet)|9036
15-000068|Speicher|9037
15-000069|Speicherschwendi (Speicher)|9037
15-000051|Rehetobel|9038
15-000075|Trogen|9043
15-000006|Bleichi (Trogen)|9043
15-000011|Gfeld (Trogen)|9043
15-000043|Neuschwendi (Trogen)|9043
15-000080|Wald|9044
16-000001|Appenzell|9050
16-000013|Appenzell (Schwende-Rüte)|9050|Appenzell (Rüte)
16-000004|Eggerstanden (Schwende-Rüte)|9050
16-000018|Steinegg (Schwende-Rüte)|9050
16-0011.2|Meisterrüte (Appenzell)|9050
16-0020.2|Appenzell (Schwende-Rüte)|9050|Appenzell (Schwende)
16-000015|Schlatt (Schlatt-Haslen)|9050
16-0007.2|Enggenhütten (Schlatt-Haslen)|9050
15-000045|Niederteufen (Teufen)|9052
15-000073|Teufen|9052
16-000007|Haslen (Schlatt-Haslen)|9054
15-000008|Bühler|9055
15-000010|Gais|9056
16-0014.2|Strahlholz (Schlatt-Haslen)|9056
16-000016|Schwende (Schwende-Rüte)|9057
16-000021|Weissbad (Schwende-Rüte)|9057|Weissbad (Rüte)
16-000020|Wasserauen (Schwende)|9057
16-0021.1|Weissbad (Schwende-Rüte)|9057|Weissbad (Schwende)
16-000002|Brülisau (Schwende-Rüte)|9058
15-000034|Lustmühle (Teufen)|9062
15-000070|Stein|9063
15-000027|Hundwil|9064
15-000020|Herisau|9100
15-000065|Schwänberg (Herisau)|9100
15-000066|Schwellbrunn|9103
15-000081|Waldstatt|9104
15-000048|Ober Waldstatt (Waldstatt)|9104
15-000077|Unter Waldstatt (Waldstatt)|9104
15-000061|Schönengrund|9105
17-000486|Wald (Neckertal)|9105
15-000079|Urnäsch|9107
15-000064|Schwägalp (Hundwil)|9107
16-000005|Gonten|9108
16-000006|Gontenbad (Gonten)|9108
16-000022|Jakobsbad (Gonten)|9108
15-000056|Schachen bei Herisau (Herisau)|9112
17-000083|Degersheim|9113
17-000257|Magdenau (Degersheim)|9113
15-0066.2|Obergampen (Schwellbrunn)|9113
17-000268|Mogelsberg (Neckertal)|9114
17-000198|Hoffeld (Neckertal)|9114
17-000084|Dicken (Neckertal)|9115
17-000520|Wolfertswil (Degersheim)|9116
17-000098|Ebersol (Neckertal)|9122
17-000283|Nassen (Neckertal)|9123
17-000059|Brunnadern (Neckertal)|9125
17-000322|Oberhelfenschwil (Neckertal)|9126
17-000285|Necker (Neckertal)|9126
17-000356|Rennen (Neckertal)|9126
17-000495|Wasserfluh (Neckertal)|9126
17-000508|Wigetshof (Neckertal)|9126
17-000422|St. Peterzell (Neckertal)|9127
17-000158|Gossau|9200
17-000319|Oberdorf (Gossau)|9200
17-000512|Wilen (Gossau)|9200
17-0319.2|Neuchlen (Gossau)|9200
17-000315|Oberbüren|9203
17-000055|Brübach (Oberbüren)|9203
17-000176|Harschwil (Oberbüren)|9203
17-000291|Neudorf (Oberbüren)|9203
17-000301|Niederwil (Oberbüren)|9203
17-000404|Sonnental (Oberbüren)|9203
17-000453|Ufhofen (Oberbüren)|9203
17-0312.2|Hertenberg (Niederbüren)|9203
17-000014|Andwil|9204
17-000490|Waldkirch|9205
17-000371|Ronwil (Waldkirch)|9205
17-000016|Arnegg (Gossau)|9212
17-000313|Oberarnegg (Andwil)|9212
20-000152|Hauptwil-Gottshaus|9213
20-000083|Eberswil (Hauptwil-Gottshaus)|9213
20-000419|Wilen (Hauptwil-Gottshaus)|9213
20-000216|Schönenberg (Kradolf-Schönenberg)|9214
20-000045|Breitenloo (Sulgen)|9214
20-000215|Kradolf (Kradolf-Schönenberg)|9214
20-000057|Buhwil (Kradolf-Schönenberg)|9215
20-000161|Heldswil (Hohentannen)|9216
20-000174|Hohentannen|9216
20-000264|Neukirch (Kradolf-Schönenberg)|9217
20-000037|Bischofszell|9220
20-000142|Halden (Bischofszell)|9223
20-000338|Schweizersholz (Bischofszell)|9223
20-000128|Gottshaus (Hauptwil-Gottshaus)|9225
20-000350|St. Pelagiberg (Hauptwil-Gottshaus)|9225
17-000128|Flawil|9230
17-000010|Alterswil (Flawil)|9230
17-000103|Egg (Flawil)|9230
17-000308|Ober Botsberg (Flawil)|9230
17-000348|Raaschberg (Flawil)|9230
17-0348.2|Sägen (Flawil)|9230
17-0348.3|Grobenetschwil (Flawil)|9230
17-0348.4|Städeli (Flawil)|9230
17-0348.5|Langenetschwil (Flawil)|9230
17-0257.2|Buebental (Degersheim)|9230
17-000070|Burgau (Flawil)|9231
17-000471|Uzwil|9240
17-000126|Felsegg (Uzwil)|9240
17-000297|Niederglatt (Oberuzwil)|9240
17-000433|Stolzenberg (Uzwil)|9240
17-000496|Watt (Oberuzwil)|9240
17-000511|Wilen (Oberuzwil)|9240
17-000335|Oberuzwil|9242
17-000214|Jonschwil|9243
17-000300|Niederuzwil (Uzwil)|9244
17-000296|Niederbüren|9246
17-000282|Mutwil (Niederbüren)|9246
17-000312|Ober Ratenberg (Niederbüren)|9246
17-000184|Henau (Uzwil)|9247
17-000043|Bichwil (Oberuzwil)|9248
17-000004|Algetshausen (Uzwil)|9249
17-000299|Niederstetten (Uzwil)|9249
17-000332|Oberstetten (Uzwil)|9249
17-000518|Wittenbach|9300
17-000227|Kronbühl (Wittenbach)|9300
17-000038|Bernhardzell (Waldkirch)|9304
17-000034|Berg|9305
20-000102|Esserswil (Roggwil)|9306
20-000116|Freidorf (Roggwil)|9306
20-000314|Roggwil|9306
20-000356|Steineloh (Roggwil)|9306
20-000403|Watt (Roggwil)|9306
17-0464.2|Zwingensteinhub (Wittenbach)|9306
17-000169|Häggenschwil|9308
17-000250|Lömmenschwil (Häggenschwil)|9308
17-000278|Muolen|9313
17-000206|Hueb (Muolen)|9313
17-000380|Rotzenwil (Muolen)|9313
17-000514|Winkensteig (Muolen)|9313
20-000087|Egnach|9314
20-000355|Steinebrunn (Egnach)|9314
20-000263|Neukirch (Egnach)|9315
20-000426|Winden (Egnach)|9315
20-000019|Ärdhuuse (Egnach)|9315
20-000018|Arbon|9320
20-000114|Frasnacht (Arbon)|9320
20-000351|Stachen (Arbon)|9320
20-000110|Fetzisloo (Egnach)|9322
20-000226|Langgrüüt (Egnach)|9322
20-000415|Widihorn (Egnach)|9322
20-000053|Buech (Egnach)|9322
17-000430|Steinach|9323
17-000331|Obersteinach (Steinach)|9323
20-000183|Horn|9326
17-000448|Tübach|9327
17-000372|Rorschach|9400
17-000373|Rorschacherberg|9400
17-000119|Eschlen (Rorschacherberg)|9400
17-000194|Hof (Rorschacherberg)|9400
17-000202|Hohriet (Rorschacherberg)|9400
17-000272|Mörschwil|9402
17-000120|Fahrn (Mörschwil)|9402
17-000205|Horchental (Mörschwil)|9402
17-000207|Hueb (Mörschwil)|9402
17-0272.2|Beggetwil (Mörschwil)|9402
17-0272.3|Näppenschwil (Mörschwil)|9402
17-0272.4|Alberenberg (Mörschwil)|9402
17-0272.5|Vorderstaag (Mörschwil)|9402
17-000154|Goldach|9403
17-0194.2|Wartensee (Rorschacherberg)|9404
15-000035|Lutzenberg|9405
15-000025|Hof (Lutzenberg)|9405
15-000074|Tobel (Lutzenberg)|9405
15-000083|Wienacht-Tobel (Lutzenberg)|9405
15-000019|Heiden|9410
15-000067|Schwendi (Heiden)|9410
15-000071|Stöckli (Heiden)|9410
15-000052|Reute|9411
15-000037|Mohren (Reute)|9411
16-000012|Oberegg|9413
16-000017|St. Anton (Oberegg)|9413
15-000024|Hirschberg (Reute)|9414
15-000057|Schachen b. Reute (Reute)|9414
17-000442|Thal|9422
17-000062|Buchen (Thal)|9422
17-000072|Buriet (Thal)|9422
17-000425|Staad (Thal)|9422
17-0072.5|Buechstig (Thal)|9422
17-000008|Altenrhein (Thal)|9423
17-000357|Rheineck|9424
17-000065|Buhof (Rheineck)|9424
17-0072.2|Schueler (Thal)|9425
17-0072.3|Loch (Thal)|9425
17-0072.4|Fuchsloch (Thal)|9425
15-000086|Wolfhalden|9427
15-000023|Hinterlochen (Wolfhalden)|9427
15-000087|Zelg (Wolfhalden)|9427
15-000082|Walzenhausen|9428
15-000028|Lachen (Walzenhausen)|9428
15-000049|Platz (Walzenhausen)|9428
17-000419|St. Margrethen|9430
17-000284|Nebengraben (St. Margrethen)|9430
17-000018|Au|9434
17-000179|Heerbrugg (Au)|9435
17-000031|Balgach|9436
17-000109|Eichholz (Balgach)|9436
17-000260|Marbach|9437
17-000037|Berneck|9442
17-000222|Kobel (Berneck)|9442
16-000003|Büriswilen (Oberegg)|9442
17-000507|Widnau|9443
17-000088|Diepoldsau|9444
17-000397|Schmitter (Diepoldsau)|9444
17-000352|Rebstein|9445
17-000011|Altstätten|9450
17-000251|Lüchingen (Altstätten)|9450
17-000383|Ruppen (Altstätten)|9450
17-0025.2|Warmesberg (Altstätten)|9450
17-000175|Hard (Oberriet)|9451
17-000223|Kobelwald (Oberriet)|9451
17-000225|Kriessern (Oberriet)|9451
17-000271|Moos (Oberriet)|9451
17-000107|Eichberg|9452
17-000187|Hinterforst (Eichberg)|9452
17-000025|Bächis (Altstätten)|9452
17-000270|Montlingen (Oberriet)|9462
17-000326|Oberriet|9462
17-000385|Rüthi|9464
17-000061|Büchel (Rüthi)|9464
17-000193|Hirschensprung (Rüthi)|9464
17-000243|Lienz (Altstätten)|9464
17-000342|Plona (Altstätten)|9464
17-000402|Sennwald|9465
17-000388|Salez (Sennwald)|9465
17-000137|Frümsen (Sennwald)|9467
17-000391|Sax (Sennwald)|9468
17-000167|Haag (Sennwald)|9469
17-000063|Buchs|9470
17-000071|Burgerau (Buchs)|9470
17-000349|Räfis (Buchs)|9470
17-000504|Werdenberg (Grabs)|9470
17-000159|Grabs|9472
17-000160|Grabserberg (Grabs)|9472
17-000145|Gams|9473
17-000147|Gasenzen (Gams)|9473
17-000403|Sevelen|9475
17-000350|Rans (Sevelen)|9475
17-000424|St. Ulrich (Sevelen)|9475
17-000494|Wartau|9476
17-000133|Fontnas (Wartau)|9476
17-000503|Weite (Wartau)|9476
17-000445|Trübbach (Wartau)|9477
17-000023|Azmoos (Wartau)|9478
17-000162|Gretschins (Wartau)|9479
17-000330|Oberschan (Wartau)|9479
17-000509|Wil|9500
20-000044|Braunau|9502
20-000170|Hittingen (Braunau)|9502
20-000287|Oberhuusen (Braunau)|9502
20-000061|Bussnang|9503
20-000228|Lanterswil (Bussnang)|9503
20-000308|Reuti (Bussnang)|9503
20-000354|Stehrenberg (Bussnang)|9503
20-000118|Friltschen (Bussnang)|9504
20-000236|Lommis|9506
20-000357|Stettfurt|9507
20-000208|Kalthäusern (Lommis)|9508
20-000409|Weingarten (Lommis)|9508
17-000054|Bronschhofen (Wil)|9512
17-000262|Maugwil (Wil)|9512
17-000377|Rossrüti (Wil)|9512
17-000446|Trungen (Wil)|9512
20-000430|Wuppenau|9514
20-000185|Hosenruck (Wuppenau)|9515
20-000250|Mettlen (Bussnang)|9517
17-000529|Zuzwil|9523
17-000500|Weieren (Zuzwil)|9523
17-000527|Züberwangen (Zuzwil)|9523
17-000298|Niederhelfenschwil|9525
17-000081|Dägetschwil (Niederhelfenschwil)|9525
17-000090|Dietenwil (Niederhelfenschwil)|9525
17-000114|Enkhüseren (Niederhelfenschwil)|9525
17-000237|Lenggenwil (Niederhelfenschwil)|9525
17-000528|Zuckenriet (Niederhelfenschwil)|9526
20-000310|Rickenbach|9532
17-000220|Kirchberg|9533
17-000003|Albikon (Kirchberg)|9533
17-000009|Altenriet (Kirchberg)|9533
17-000024|Bäbikon (Kirchberg)|9533
17-000068|Buomberg (Kirchberg)|9533
17-000092|Dietschwil (Kirchberg)|9533
17-000148|Gauchen (Kirchberg)|9533
17-000192|Hintersenis (Kirchberg)|9533
17-000281|Müttlingen (Kirchberg)|9533
17-000338|Ötwil (Kirchberg)|9533
17-000384|Rupperswil (Kirchberg)|9533
17-000392|Schalkhusen (Kirchberg)|9533
17-000450|Tüfrüti (Kirchberg)|9533
17-000487|Wald (Kirchberg)|9533
17-000143|Gähwil (Kirchberg)|9534
17-0148.2|Tannen (Kirchberg)|9534
17-0148.3|Längenwis (Kirchberg)|9534
20-000420|Wilen|9535
17-000399|Schwarzenbach (Jonschwil)|9536
20-000260|Münchwilen|9542
20-000117|Freudebärg (Münchwilen)|9542
20-000253|Mezike (Münchwilen)|9542
20-000320|Sädel (Münchwilen)|9542
20-000349|St. Margarethen (Münchwilen)|9543
20-000400|Wängi|9545
20-000015|Anetswil (Wängi)|9546
20-000086|Eggetschbüel (Wängi)|9546
20-000192|Hunzike (Wängi)|9546
20-000380|Under Tuttwil (Wängi)|9546
20-000160|Heitersche (Wängi)|9547
20-000428|Wittenwil (Aadorf)|9547
20-000247|Matzingen|9548
20-000032|Bettwiesen|9553
20-000368|Tobel-Tägerschen|9554
20-000361|Tägerschen (Tobel-Tägerschen)|9554
20-000004|Affeltrangen|9556
20-000431|Zezikon (Affeltrangen)|9556
20-000050|Buch b. Märwil (Affeltrangen)|9562
20-000245|Märwil (Affeltrangen)|9562
20-000283|Oberbussnang (Bussnang)|9565
20-000299|Oppikon (Bussnang)|9565
20-000317|Rothenhausen (Bussnang)|9565
20-000330|Schmidshof (Bussnang)|9565
20-000235|Littenheid (Sirnach)|9573
17-000254|Lütisburg|9601
17-000161|Grämigen (Bütschwil-Ganterschwil)|9601
17-000177|Hasenbach (Bütschwil-Ganterschwil)|9601
17-000219|Kengelbach (Bütschwil-Ganterschwil)|9601
17-000444|Tierhag (Bütschwil-Ganterschwil)|9601
17-000157|Gonzenbach (Lütisburg)|9601
17-000032|Bazenheid (Kirchberg)|9602
17-000280|Müselbach (Kirchberg)|9602
17-000275|Mülau (Lütisburg)|9602
17-000327|Oberrindal (Jonschwil)|9604
17-000465|Unterrindal (Lütisburg)|9604
17-000367|Rindal (Lütisburg)|9604
17-000449|Tufertschwil (Lütisburg)|9604
17-000516|Winzenberg (Lütisburg)|9604
17-0327.1|Oberrindal (Oberuzwil)|9604
17-000076|Bütschwil (Bütschwil-Ganterschwil)|9606
17-000273|Mosnang|9607
17-000146|Ganterschwil (Bütschwil-Ganterschwil)|9608
17-000015|Anzenwil (Bütschwil-Ganterschwil)|9608
17-000022|Äwil (Bütschwil-Ganterschwil)|9608
17-000337|Ötschwil (Bütschwil-Ganterschwil)|9608
17-000097|Dreien (Mosnang)|9612
17-000274|Mühlrüti (Mosnang)|9613
17-000241|Libingen (Mosnang)|9614
17-000091|Dietfurt (Bütschwil-Ganterschwil)|9615
17-000242|Lichtensteig|9620
17-000418|St. Loretto (Lichtensteig)|9620
17-000226|Krinau (Wattwil)|9622
17-000454|Ulisbach (Wattwil)|9631
17-000183|Hemberg (Neckertal)|9633
17-000026|Bächli (Neckertal)|9633
17-000172|Halden (Neckertal)|9633
17-000100|Ebnat-Kappel|9642
17-000229|Krummenau (Nesslau)|9643
17-000286|Nesslau|9650
17-000115|Ennetbühl (Nesslau)|9651
17-000288|Neu St. Johann (Nesslau)|9652
17-000429|Stein (Nesslau)|9655
17-000005|Alt St. Johann (Wildhaus-Alt St. Johann)|9656
17-000467|Unterwasser (Wildhaus-Alt St. Johann)|9657
17-000510|Wildhaus (Wildhaus-Alt St. Johann)|9658`;

const ORTSCHAFT_DE_ROH = `01-000001|Flensburg|24937
01-000002|Flensburg|24939
01-000003|Flensburg|24941
01-000004|Flensburg|24943
01-000005|Flensburg|24944
01-000006|Flensburg|24999
01-000007|Kiel|24103
01-000008|Kiel|24105
01-000009|Kiel|24106
01-000010|Kiel|24107
01-000011|Kiel|24109
01-000012|Kiel|24111
01-000013|Kiel|24113
01-000014|Kiel|24114
01-000015|Kiel|24116
01-000016|Kiel|24118
01-000017|Kiel|24143
01-000018|Kiel|24145
01-000019|Kiel|24146
01-000020|Kiel|24147
01-000021|Kiel|24148
01-000022|Kiel|24149
01-000023|Kiel|24149
01-000024|Kiel|24159
01-000025|Lübeck|23552
01-000026|Lübeck|23554
01-000027|Lübeck|23556
01-000028|Lübeck|23558
01-000029|Lübeck|23560
01-000030|Lübeck|23562
01-000031|Lübeck|23564
01-000032|Lübeck|23566
01-000033|Lübeck|23568
01-000034|Lübeck|23569
01-000035|Lübeck|23570
01-000036|Lübeck|23628
01-000037|Krummesse|23628
01-000038|Lübeck|23847
01-000039|Neumünster|24534
01-000040|Neumünster|24536
01-000041|Neumünster|24537
01-000042|Neumünster|24539
01-000043|Albersdorf|25767
01-000044|Arkebek|25767
01-000045|Averlak|25715
01-000046|Bargenstedt|25704
01-000047|Barkenholm|25791
01-000048|Barlt|25719
01-000049|Bergewöhrden|25779
01-000050|Brickeln|25712
01-000051|Brunsbüttel|25541
01-000052|Brunsbüttel|25541
01-000053|Buchholz|25712
01-000054|Büsum|25761
01-000055|Büsum|25761
01-000056|Büsumer Deichhausen|25761
01-000057|Bunsoh|25767
01-000058|Burg (Dithmarschen)|25712
01-000059|Busenwurth|25719
01-000060|Dellstedt|25786
01-000061|Delve|25788
01-000062|Diekhusen-Fahrstedt|25709
01-000063|Dingen|25715
01-000064|Dörpling|25794
01-000065|Eddelak|25715
01-000066|Eggstedt|25721
01-000067|Elpersbüttel|25704
01-000068|Epenwöhrden|25704
01-000069|Fedderingen|25779
01-000070|Frestedt|25727
01-000071|Friedrichsgabekoog|25764
01-000072|Friedrichskoog|25718
01-000073|Friedrichskoog|0
01-000074|Gaushorn|25782
01-000075|Glüsing|25779
01-000076|Großenrade|25712
01-000077|Groven|25774
01-000078|Gudendorf|25693
01-000079|Hedwigenkoog|25761
01-000080|Heide|25746
01-000081|Hellschen-Heringsand-Unterschaar|25764
01-000082|Helse|25709
01-000083|Hemme|25774
01-000084|Hemmingstedt|25770
01-000085|Hennstedt|25779
01-000086|Hillgroven|25764
01-000087|Hochdonn|25712
01-000088|Hövede|25782
01-000089|Hollingstedt|25788
01-000090|Immenstedt|25767
01-000091|Kaiser-Wilhelm-Koog|25709
01-000092|Kaiser-Wilhelm-Koog|0
01-000093|Karolinenkoog|25774
01-000094|Kleve|25779
01-000095|Krempel|25774
01-000096|Kronprinzenkoog|25709
01-000097|Krumstedt|25727
01-000098|Kuden|25712
01-000099|Lehe|25774
01-000100|Lieth|25770
01-000101|Linden|25791
01-000102|Lohe-Rickelshof|25746
01-000103|Lunden|25774
01-000104|Marne|25709
01-000105|Marnerdeich|25709
01-000106|Meldorf|25704
01-000107|Neuenkirchen|25792
01-000108|Neufelderkoog|25724
01-000109|Neufelderkoog|0
01-000110|Nindorf|25704
01-000111|Norddeich|25764
01-000112|Norderheistedt|25779
01-000113|Norderwöhrden|25746
01-000114|Nordhastedt|25785
01-000115|Odderade|25785
01-000116|Oesterdeichstrich|25761
01-000117|Offenbüttel|25767
01-000118|Osterrade|25767
01-000119|Ostrohe|25746
01-000120|Pahlen|25794
01-000121|Quickborn|25712
01-000122|Ramhusen|25715
01-000123|Rehm-Flehde-Bargen|25776
01-000124|Reinsbüttel|25764
01-000125|Sankt Annen|25776
01-000126|Sankt Michaelisdonn|25693
01-000127|Sarzbüttel|25785
01-000128|Schafstedt|25725
01-000129|Schalkholz|25782
01-000130|Schlichting|25779
01-000131|Neufeld|25724
01-000132|Schmedeswurth|25724
01-000133|Schrum|25782
01-000134|Schülp|25764
01-000135|Stelle-Wittenwurth|25795
01-000136|Strübbel|25792
01-000137|Süderdeich|25764
01-000138|Süderhastedt|25727
01-000139|Wöhrden|25797
01-000140|Tellingstedt|25782
01-000141|Tielenhemme|25794
01-000142|Trennewurth|25693
01-000143|Volsemenhusen|25693
01-000144|Wallen|25788
01-000145|Warwerort|25761
01-000146|Weddingstedt|25795
01-000147|Welmbüttel|25782
01-000148|Wennbüttel|25767
01-000149|Wesselburen|25764
01-000150|Wesselburener Deichhausen|25764
01-000151|Wesselburenerkoog|25764
01-000152|Wesseln|25746
01-000153|Westerborstel|25782
01-000154|Westerdeichstrich|25761
01-000155|Wiemerstedt|25779
01-000156|Windbergen|25729
01-000157|Wolmersdorf|25704
01-000158|Wrohm|25799
01-000159|Nordermeldorf|25704
01-000160|Tensbüttel-Röst|25767
01-000161|Süderdorf|25782
01-000162|Oesterwurth|25764
01-000163|Süderheistedt|25779
01-000164|Albsfelde|23909
01-000165|Alt-Mölln|23881
01-000166|Aumühle|21521
01-000167|Bäk|23909
01-000168|Bälau|23881
01-000169|Basedow|21483
01-000170|Basthorst|21493
01-000171|Behlendorf|23919
01-000172|Berkenthin|23919
01-000173|Besenthal|23899
01-000174|Bliestorf|23847
01-000175|Börnsen|21039
01-000176|Borstorf|23881
01-000177|Breitenfelde|23881
01-000178|Bröthen|21514
01-000179|Brunsmark|23883
01-000180|Brunstorf|21524
01-000181|Buchholz|23911
01-000182|Buchhorst|21481
01-000183|Büchen|21514
01-000184|Dahmker|22946
01-000185|Dalldorf|21483
01-000186|Dassendorf|21521
01-000187|Düchelsdorf|23847
01-000188|Duvensee|23898
01-000189|Einhaus|23911
01-000190|Elmenhorst|21493
01-000191|Escheburg|21039
01-000192|Fitzen|21514
01-000193|Fredeburg|23909
01-000194|Fuhlenhagen|21493
01-000195|Geesthacht|21502
01-000196|Giesensdorf|23909
01-000197|Göldenitz|23919
01-000198|Göttin|21514
01-000199|Grabau|21493
01-000200|Grambek|23883
01-000201|Grinau|23847
01-000202|Groß Boden|23847
01-000203|Groß Disnack|23911
01-000204|Groß Grönau|23627
01-000205|Groß Pampau|21493
01-000206|Groß Sarau|23627
01-000207|Groß Schenkenberg|23860
01-000208|Grove|21493
01-000209|Gudow|23899
01-000210|Gülzow|21483
01-000211|Güster|21514
01-000212|Hamfelde|22929
01-000213|Hamwarde|21502
01-000214|Harmsdorf|23911
01-000215|Havekost|21493
01-000216|Hohenhorn|21526
01-000217|Hollenbek|23883
01-000218|Hornbek|21514
01-000219|Horst|23883
01-000220|Juliusburg|21483
01-000221|Kankelau|21514
01-000222|Kasseburg|22929
01-000223|Kastorf|23847
01-000224|Kittlitz|23911
01-000225|Klein Pampau|21514
01-000226|Klein Zecher|23883
01-000227|Klempau|23628
01-000228|Klinkrade|23898
01-000229|Koberg|23881
01-000230|Köthel|22929
01-000231|Kollow|21527
01-000232|Kröppelshagen-Fahrendorf|21529
01-000233|Krüzen|21483
01-000234|Krukow|21483
01-000235|Lübeck|23628
01-000236|Kuddewörde|22958
01-000237|Kühsen|23898
01-000238|Kulpin|23911
01-000239|Labenz|23898
01-000240|Langenlehsten|21514
01-000241|Lankau|23881
01-000242|Lanze|21483
01-000243|Lauenburg/ Elbe|21481
01-000244|Lehmrade|23883
01-000245|Linau|22959
01-000246|Lüchow|23898
01-000247|Lütau|21483
01-000248|Mechow|23909
01-000249|Möhnsen|21493
01-000250|Mölln|23879
01-000251|Mühlenrade|21493
01-000252|Müssen|21516
01-000253|Mustin|23911
01-000254|Niendorf bei Berkenthin|23919
01-000255|Niendorf/ Stecknitz|23881
01-000256|Nusse|23896
01-000257|Panten|23896
01-000258|Pogeez|23911
01-000259|Ratzeburg|23909
01-000260|Ritzerau|23896
01-000261|Römnitz|23909
01-000262|Rondeshagen|23919
01-000263|Roseburg|21514
01-000264|Sachsenwald (Forstgutsbez.)|21521
01-000265|Sahms|21493
01-000266|Salem|23911
01-000267|Sandesneben|23898
01-000268|Schiphorst|23847
01-000269|Schmilau|23911
01-000270|Schnakenbek|21481
01-000271|Schönberg|22929
01-000272|Schretstaken|21493
01-000273|Schürensöhlen|23847
01-000274|Schulendorf|21516
01-000275|Schwarzenbek|21493
01-000276|Seedorf|23883
01-000277|Siebenbäumen|23847
01-000278|Siebeneichen|21514
01-000279|Sierksrade|23847
01-000280|Sirksfelde|23898
01-000281|Steinhorst|23847
01-000282|Sterley|23883
01-000283|Stubben|23847
01-000284|Talkau|21493
01-000285|Tramm|21516
01-000286|Poggensee|23896
01-000287|Walksfelde|23896
01-000288|Wangelau|21483
01-000289|Wentorf bei Hamburg|21465
01-000290|Wentorf (Amt Sandesneben)|23898
01-000291|Wiershop|21502
01-000292|Witzeeze|21514
01-000293|Wohltorf|21521
01-000294|Woltersdorf|21516
01-000295|Worth|21502
01-000296|Ziethen|23911
01-000297|Achtrup|25917
01-000298|Ahrenshöft|25853
01-000299|Ahrenviöl|25885
01-000300|Ahrenviölfeld|25885
01-000301|Alkersum|25938
01-000302|Almdorf|25821
01-000303|Arlewatt|25860
01-000304|Aventoft|25927
01-000305|Bargum|25842
01-000306|Behrendorf|25850
01-000307|Bohmstedt|25853
01-000308|Bondelum|25850
01-000309|Bordelum|25852
01-000310|Borgsum|25938
01-000311|Bosbüll|25899
01-000312|Braderup|25923
01-000313|Bramstedtlund|25926
01-000314|Bredstedt|25821
01-000315|Breklum|25821
01-000316|Dagebüll|25899
01-000317|Drage|25878
01-000318|Drelsdorf|25853
01-000319|Dunsum|25938
01-000320|Elisabeth-Sophien-Koog|25845
01-000321|Nordstrand|25845
01-000322|Ellhöft|25923
01-000323|Fresendelf|25876
01-000324|Friedrichstadt|25840
01-000325|Friedrich-Wilhelm-Lübke-Koog|25924
01-000326|Garding|25836
01-000327|Garding|25836
01-000328|Goldebek|25862
01-000329|Goldelund|25862
01-000330|Gröde|25869
01-000331|Gröde|25869
01-000332|Grothusenkoog|25836
01-000333|Haselund|25855
01-000334|Hattstedt|25856
01-000335|Wobbenbüll|25856
01-000336|Hattstedtermarsch|25856
01-000337|Högel|25858
01-000338|Hörnum (Sylt)|25997
01-000339|Holm|25923
01-000340|Hallig Hooge|25859
01-000341|Horstedt|25860
01-000342|Hude|25876
01-000343|Humptrup|25923
01-000344|Husum|25813
01-000345|Husum|25813
01-000346|Immenstedt|25885
01-000347|Joldelund|25862
01-000348|Kampen (Sylt)|25999
01-000349|Karlum|25926
01-000350|Katharinenheerd|25836
01-000351|Klanxbüll|25924
01-000352|Klixbüll|25899
01-000353|Koldenbüttel|25840
01-000354|Kolkerheide|25862
01-000355|Kotzenbüll|25832
01-000356|Ladelund|25926
01-000357|Langeneß|25863
01-000358|Langeneß|25863
01-000359|Langenhorn|25842
01-000360|Leck|25917
01-000361|Lexgaard|25923
01-000362|List auf Sylt|25992
01-000363|Löwenstedt|25864
01-000364|Lütjenholm|25842
01-000365|Midlum|25938
01-000366|Mildstedt|25866
01-000367|Nebel|25946
01-000368|Neukirchen|25927
01-000369|Nieblum|25938
01-000370|Niebüll|25899
01-000371|Norddorf auf Amrum|25946
01-000372|Norderfriedrichskoog|25870
01-000373|Norstedt|25884
01-000374|Ockholm|25842
01-000375|Oevenum|25938
01-000376|Oldenswort|25870
01-000377|Oldersbek|25873
01-000378|Olderup|25860
01-000379|Oldsum|25938
01-000380|Ostenfeld (Husum)|25872
01-000381|Osterhever|25836
01-000382|Oster-Ohrstedt|25885
01-000383|Pellworm|25849
01-000384|Poppenbüll|25836
01-000385|Ramstedt|25876
01-000386|Rantrum|25873
01-000387|Reußenköge|25821
01-000388|Risum-Lindholm|25920
01-000389|Rodenäs|25924
01-000390|Sankt Peter-Ording|25826
01-000391|Schwabstedt|25876
01-000392|Schwesing|25813
01-000393|Seeth|25878
01-000394|Simonsberg|25813
01-000395|Sönnebüll|25821
01-000396|Sollwitt|25884
01-000397|Sprakebüll|25917
01-000398|Stadum|25917
01-000399|Stedesand|25920
01-000400|Struckum|25821
01-000401|Süderende|25938
01-000402|Süderhöft|25876
01-000403|Süderlügum|25923
01-000404|Südermarsch|25813
01-000405|Tating|25881
01-000406|Tetenbüll|25882
01-000407|Tinningstedt|25917
01-000408|Tönning|25832
01-000409|Tümlauer Koog|25881
01-000410|Uelvesbüll|25889
01-000411|Uphusum|25923
01-000412|Utersum|25938
01-000413|Viöl|25884
01-000414|Vollerwiek|25836
01-000415|Vollstedt|25821
01-000416|Welt|25836
01-000417|Wenningstedt-Braderup (Sylt)|25996
01-000418|Westerhever|25881
01-000419|Wester-Ohrstedt|25885
01-000420|Westre|25926
01-000421|Winnert|25887
01-000422|Wisch|25876
01-000423|Witsum|25938
01-000424|Wittbek|25872
01-000425|Wittdün auf Amrum|25946
01-000426|Witzwort|25889
01-000427|Wrixum|25938
01-000428|Wyk auf Föhr|25938
01-000429|Wyk auf Föhr|25938
01-000430|Galmsbüll|25899
01-000431|Emmelsbüll-Horsbüll|25924
01-000432|Enge-Sande|25917
01-000433|Sylt|25980
01-000434|Ahrensbök|23623
01-000435|Altenkrempe|23730
01-000436|Bad Schwartau|23611
01-000437|Beschendorf|23738
01-000438|Bosau|23715
01-000439|Dahme|23747
01-000440|Damlos|23738
01-000441|Eutin|23701
01-000442|Göhl|23758
01-000443|Gremersdorf|23758
01-000444|Grömitz|23743
01-000445|Grömitz|23743
01-000446|Großenbrode|23775
01-000447|Großenbrode|23775
01-000448|Grube|23749
01-000449|Harmsdorf|23738
01-000450|Heiligenhafen|23774
01-000451|Heiligenhafen|23774
01-000452|Heringsdorf|23777
01-000453|Kabelhorst|23738
01-000454|Kasseedorf|23717
01-000455|Kellenhusen (Ostsee)|23746
01-000456|Lensahn|23738
01-000457|Malente|23714
01-000458|Manhagen|23738
01-000459|Neukirchen|23779
01-000460|Neukirchen|23779
01-000461|Neustadt in Holstein|23730
01-000462|Neustadt in Holstein|23730
01-000463|Oldenburg in Holstein|23758
01-000464|Ratekau|23626
01-000465|Riepsdorf|23738
01-000466|Schashagen|23730
01-000467|Schönwalde am Bungsberg|23744
01-000468|Sierksdorf|23730
01-000469|Stockelsdorf|23617
01-000470|Süsel|23701
01-000471|Timmendorfer Strand|23669
01-000472|Wangels|23758
01-000473|Scharbeutz|23684
01-000474|Fehmarn|23769
01-000475|Fehmarn|23769
01-000476|Appen|25482
01-000477|Barmstedt|25355
01-000478|Bevern|25355
01-000479|Bilsen|25485
01-000480|Bönningstedt|25474
01-000481|Bokel|25364
01-000482|Bokholt-Hanredder|25335
01-000483|Borstel-Hohenraden|25494
01-000484|Brande-Hörnerkirchen|25364
01-000485|Bullenkuhlen|25355
01-000486|Ellerbek|25474
01-000487|Ellerhoop|25373
01-000488|Elmshorn|25335
01-000489|Groß Nordende|25436
01-000490|Groß Offenseth-Aspern|25355
01-000491|Halstenbek|25469
01-000492|Haselau|25489
01-000493|Haselau|25489
01-000494|Haseldorf|25489
01-000495|Hasloh|25474
01-000496|Heede|25355
01-000497|Heidgraben|25436
01-000498|Heist|25492
01-000499|Helgoland|27498
01-000500|Helgoland|27498
01-000501|Hemdingen|25485
01-000502|Hetlingen|25491
01-000503|Hetlingen|25491
01-000504|Holm|25488
01-000505|Klein Nordende|25336
01-000506|Klein Offenseth-Sparrieshoop|25365
01-000507|Kölln-Reisiek|25337
01-000508|Kummerfeld|25495
01-000509|Seester|25370
01-000510|Langeln|25485
01-000511|Lutzhorn|25355
01-000512|Moorrege|25436
01-000513|Neuendeich|25436
01-000514|Osterhorn|25364
01-000515|Pinneberg|25421
01-000516|Prisdorf|25497
01-000517|Quickborn|25451
01-000518|Raa-Besenbek|25335
01-000519|Rellingen|25462
01-000520|Schenefeld|22869
01-000521|Seestermühe|25371
01-000522|Seestermühe|25377
01-000523|Seeth-Ekholt|25337
01-000524|Tangstedt|25499
01-000525|Tornesch|25436
01-000526|Uetersen|25436
01-000527|Wedel|22880
01-000528|Wedel|22880
01-000529|Westerhorn|25364
01-000530|Ascheberg (Holstein)|24326
01-000531|Barmissen|24245
01-000532|Barsbek|24217
01-000533|Behrensdorf (Ostsee)|24321
01-000534|Belau|24601
01-000535|Bendfeld|24217
01-000536|Blekendorf|24327
01-000537|Bönebüttel|24620
01-000538|Bösdorf|24306
01-000539|Boksee|24220
01-000540|Bothkamp|24250
01-000541|Brodersdorf|24235
01-000542|Dannau|24329
01-000543|Dersau|24326
01-000544|Dobersdorf|24232
01-000545|Dörnick|24326
01-000546|Fahren|24253
01-000547|Fiefbergen|24217
01-000548|Giekau|24321
01-000549|Grebin|24329
01-000550|Großbarkau|24245
01-000551|Großharrie|24625
01-000552|Heikendorf|24226
01-000553|Helmstorf|24321
01-000554|Höhndorf|24217
01-000555|Hohenfelde|24257
01-000556|Hohwacht (Ostsee)|24321
01-000557|Honigsee|24211
01-000558|Kalübbe|24326
01-000559|Kirchbarkau|24245
01-000560|Kirchnüchel|23714
01-000561|Klamp|24321
01-000562|Klein Barkau|24245
01-000563|Högsdorf|24327
01-000564|Kletkamp|24327
01-000565|Köhn|24257
01-000566|Krokau|24217
01-000567|Krummbek|24217
01-000568|Kühren|24211
01-000569|Laboe|24235
01-000570|Laboe|24235
01-000571|Lammershagen|24238
01-000572|Lebrade|24306
01-000573|Lehmkuhlen|24211
01-000574|Löptin|24250
01-000575|Lütjenburg|24321
01-000576|Lutterbek|24235
01-000577|Martensrade|24238
01-000578|Mönkeberg|24248
01-000579|Mucheln|24238
01-000580|Nehmten|24326
01-000581|Nettelsee|24250
01-000582|Panker|24321
01-000583|Passade|24253
01-000584|Plön|24306
01-000585|Pohnsdorf|24211
01-000586|Postfeld|24211
01-000587|Prasdorf|24253
01-000588|Preetz|24211
01-000589|Probsteierhagen|24253
01-000590|Rantzau|24329
01-000591|Rastorf|24211
01-000592|Rathjensdorf|24306
01-000593|Rendswühren|24619
01-000594|Ruhwinkel|24601
01-000595|Schellhorn|24211
01-000596|Schillsdorf|24637
01-000597|Schlesen|24256
01-000598|Schönberg (Holstein)|24217
01-000599|Schönkirchen|24232
01-000600|Schwartbuck|24257
01-000601|Selent|24238
01-000602|Stakendorf|24217
01-000603|Stein|24235
01-000604|Stolpe|24601
01-000605|Stoltenberg|24256
01-000606|Tröndel|24321
01-000607|Tasdorf|24536
01-000608|Wahlstorf|24211
01-000609|Wankendorf|24601
01-000610|Warnau|24250
01-000611|Wendtorf|24235
01-000612|Wendtorf|24235
01-000613|Wisch|24217
01-000614|Wittmoldt|24306
01-000615|Fargau-Pratjau|24256
01-000616|Schwentinental|24223
01-000617|Achterwehr|24239
01-000618|Alt Duvenstedt|24791
01-000619|Altenhof|24340
01-000620|Altenhof|24340
01-000621|Kiel|24161
01-000622|Altenholz|24161
01-000623|Arpsdorf|24634
01-000624|Ascheffel|24358
01-000625|Aukrug|24613
01-000626|Bargstall|24806
01-000627|Bargstedt|24793
01-000628|Barkelsby|24360
01-000629|Beldorf|25557
01-000630|Bendorf|25557
01-000631|Beringstedt|25575
01-000632|Bissee|24582
01-000633|Blumenthal|24241
01-000634|Böhnhusen|24220
01-000635|Bokel|24802
01-000636|Bordesholm|24582
01-000637|Borgdorf-Seedorf|24589
01-000638|Borgstedt|24794
01-000639|Bornholt|25557
01-000640|Bovenau|24796
01-000641|Brammer|24793
01-000642|Bredenbek|24796
01-000643|Breiholz|24797
01-000644|Brekendorf|24811
01-000645|Brinjahe|24816
01-000646|Brodersby|24398
01-000647|Brügge|24582
01-000648|Büdelsdorf|24782
01-000649|Bünsdorf|24794
01-000650|Christiansholm|24799
01-000651|Dänischenhagen|24229
01-000652|Dätgen|24589
01-000653|Damendorf|24361
01-000654|Damp|24351
01-000655|Damp|24351
01-000656|Dörphof|24398
01-000657|Eckernförde|24340
01-000658|Eckernförde|24340
01-000659|Ehndorf|24647
01-000660|Eisendorf|24589
01-000661|Ellerdorf|24589
01-000662|Elsdorf-Westermühlen|24800
01-000663|Embühren|24819
01-000664|Emkendorf|24802
01-000665|Felde|24242
01-000666|Felm|24244
01-000667|Fleckeby|24357
01-000668|Fleckeby|24357
01-000669|Flintbek|24220
01-000670|Fockbek|24787
01-000671|Friedrichsgraben|24799
01-000672|Friedrichsholm|24799
01-000673|Gammelby|24340
01-000674|Gettorf|24214
01-000675|Gnutz|24622
01-000676|Gokels|25557
01-000677|Grauel|24594
01-000678|Grevenkrug|24241
01-000679|Groß Buchwald|24582
01-000680|Groß Vollstedt|24802
01-000681|Groß Wittensee|24361
01-000682|Güby|24357
01-000683|Güby|24357
01-000684|Haale|24819
01-000685|Haby|24361
01-000686|Hamdorf|24805
01-000687|Hamweddel|24816
01-000688|Hanerau-Hademarschen|25557
01-000689|Haßmoor|24790
01-000690|Heinkenborstel|24594
01-000691|Hörsten|24797
01-000692|Hoffeld|24582
01-000693|Hohenwestedt|24594
01-000694|Hohn|24806
01-000695|Holtsee|24363
01-000696|Holzbunge|24361
01-000697|Holzdorf|24364
01-000698|Hütten|24358
01-000699|Hummelfeld|24357
01-000700|Jahrsdorf|24594
01-000701|Jevenstedt|24808
01-000702|Karby|24398
01-000703|Klein Wittensee|24361
01-000704|Königshügel|24799
01-000705|Kosel|24354
01-000706|Kosel|24354
01-000707|Krogaspe|24644
01-000708|Kronshagen|24119
01-000709|Krummwisch|24796
01-000710|Langwedel|24631
01-000711|Lindau|24214
01-000712|Lohe-Föhrden|24806
01-000713|Loop|24644
01-000714|Loose|24366
01-000715|Lütjenwestedt|25585
01-000716|Luhnstedt|24816
01-000717|Goosefeld|24340
01-000718|Meezen|24594
01-000719|Melsdorf|24109
01-000720|Mielkendorf|24247
01-000721|Mörel|24594
01-000722|Molfsee|24113
01-000723|Mühbrook|24582
01-000724|Negenharrie|24625
01-000725|Neudorf-Bornstein|24214
01-000726|Neu Duvenstedt|24794
01-000727|Neuwittenbek|24214
01-000728|Nienborstel|24819
01-000729|Nindorf|24594
01-000730|Noer|24214
01-000731|Nortorf|24589
01-000732|Nübbel|24809
01-000733|Oldenbüttel|25557
01-000734|Oldenhütten|24793
01-000735|Osdorf|24251
01-000736|Ostenfeld (Rendsburg)|24790
01-000737|Osterby|24367
01-000738|Osterrönfeld|24783
01-000739|Osterstedt|25590
01-000740|Ottendorf|24107
01-000741|Owschlag|24811
01-000742|Padenstedt|24634
01-000743|Prinzenmoor|24805
01-000744|Quarnbek|24107
01-000745|Rade b. Hohenwestedt|24594
01-000746|Rade b. Rendsburg|24790
01-000747|Reesdorf|24241
01-000748|Remmels|24594
01-000749|Rendsburg|24768
01-000750|Rickert|24782
01-000751|Rieseby|24354
01-000752|Rieseby|24354
01-000753|Rodenbek|24247
01-000754|Rumohr|24254
01-000755|Schacht-Audorf|24790
01-000756|Schierensee|24241
01-000757|Schinkel|24214
01-000758|Schmalstede|24241
01-000759|Schönbek|24582
01-000760|Schönhorst|24220
01-000761|Schülldorf|24790
01-000762|Schülp b. Nortorf|24589
01-000763|Schülp b. Rendsburg|24813
01-000764|Schwedeneck|24229
01-000765|Seefeld|25557
01-000766|Sehestedt|24814
01-000767|Sören|24241
01-000768|Sophienhamm|24806
01-000769|Stafstedt|24816
01-000770|Steenfeld|25557
01-000771|Strande|24229
01-000772|Tackesdorf|25585
01-000773|Tappendorf|24594
01-000774|Techelsdorf|24220
01-000775|Thaden|25557
01-000776|Thumby|24351
01-000777|Thumby|24351
01-000778|Timmaspe|24644
01-000779|Todenbüttel|24819
01-000780|Tüttendorf|24214
01-000781|Waabs|24369
01-000782|Wapelfeld|24594
01-000783|Warder|24646
01-000784|Wasbek|24647
01-000785|Wattenbek|24582
01-000786|Westensee|24259
01-000787|Westerrönfeld|24784
01-000788|Windeby|24340
01-000789|Winnemark|24398
01-000790|Winnemark|24398
01-000791|Ahlefeld-Bistensee|24358
01-000792|Alt Bennebek|24848
01-000793|Arnis|24399
01-000794|Arnis|24399
01-000795|Bergenhusen|24861
01-000796|Böel|24401
01-000797|Böklund|24860
01-000798|Börm|24863
01-000799|Bollingstedt|24855
01-000800|Borgwedel|24857
01-000801|Borgwedel|24857
01-000802|Brebel|24392
01-000803|Brodersby|24864
01-000804|Brodersby|24864
01-000805|Busdorf|24866
01-000806|Dannewerk|24867
01-000807|Dörpstedt|24869
01-000808|Dollrottfeld|24392
01-000809|Ellingstedt|24870
01-000810|Erfde|24803
01-000811|Fahrdorf|24857
01-000812|Fahrdorf|24857
01-000813|Geltorf|24884
01-000814|Goltoft|24864
01-000815|Goltoft|24864
01-000816|Grödersby|24376
01-000817|Grödersby|24376
01-000818|Groß Rheide|24872
01-000819|Havetoft|24873
01-000820|Hollingstedt|24876
01-000821|Hüsby|24850
01-000822|Idstedt|24879
01-000823|Jagel|24878
01-000824|Jübek|24855
01-000825|Kappeln|24376
01-000826|Kappeln|24376
01-000827|Klappholz|24860
01-000828|Klein Bennebek|24848
01-000829|Klein Rheide|24848
01-000830|Kropp|24848
01-000831|Loit|24888
01-000832|Lottorf|24878
01-000833|Lürschau|24850
01-000834|Meggerdorf|24799
01-000835|Mohrkirch|24405
01-000836|Neuberend|24879
01-000837|Norderbrarup|24392
01-000838|Norderstapel|25879
01-000839|Nottfeld|24392
01-000840|Oersberg|24407
01-000841|Rabenkirchen-Faulück|24407
01-000842|Rabenkirchen-Faulück|24407
01-000843|Rügge|24405
01-000844|Saustrup|24392
01-000845|Schaalby|24882
01-000846|Schaalby|24882
01-000847|Scheggerott|24392
01-000848|Schleswig|24837
01-000849|Schleswig|24837
01-000850|Schnarup-Thumby|24891
01-000851|Schuby|24850
01-000852|Selk|24884
01-000853|Silberstedt|24887
01-000854|Steinfeld|24888
01-000855|Stolk|24890
01-000856|Struxdorf|24891
01-000857|Süderbrarup|24392
01-000858|Süderfahrenstedt|24890
01-000859|Süderstapel|25879
01-000860|Taarstedt|24893
01-000861|Tetenhusen|24817
01-000862|Tielen|24803
01-000863|Tolk|24894
01-000864|Treia|24896
01-000865|Uelsby|24860
01-000866|Ulsnis|24897
01-000867|Ulsnis|24897
01-000868|Wagersrott|24392
01-000869|Wohlde|24899
01-000870|Twedt|24894
01-000871|Nübel|24881
01-000872|Tastrup|24943
01-000873|Ahneby|24996
01-000874|Ausacker|24975
01-000875|Böxlund|24994
01-000876|Dollerup|24989
01-000877|Eggebek|24852
01-000878|Esgrus|24402
01-000879|Gelting|24395
01-000880|Gelting|0
01-000881|Glücksburg (Ostsee)|24960
01-000882|Glücksburg (Ostsee)|24960
01-000883|Großenwiehe|24969
01-000884|Großsolt|24991
01-000885|Grundhof|24977
01-000886|Harrislee|24955
01-000887|Harrislee|24955
01-000888|Hasselberg|24376
01-000889|Hörup|24980
01-000890|Holt|24994
01-000891|Hürup|24975
01-000892|Husby|24975
01-000893|Janneby|24992
01-000894|Jardelund|24994
01-000895|Jerrishoe|24963
01-000896|Jörl|24992
01-000897|Pommerby|24395
01-000898|Kronsgaard|24395
01-000899|Langballig|24977
01-000900|Langballig|24977
01-000901|Langstedt|24852
01-000902|Maasbüll|24975
01-000903|Maasholm|24404
01-000904|Maasholm|24404
01-000905|Medelby|24994
01-000906|Meyn|24980
01-000907|Munkbrarup|24960
01-000908|Munkbrarup|24960
01-000909|Nieby|24395
01-000910|Niesgrau|24395
01-000911|Niesgrau|24395
01-000912|Nordhackstedt|24980
01-000913|Osterby|24994
01-000914|Rabel|24376
01-000915|Rabel|24376
01-000916|Rabenholz|24395
01-000917|Ringsberg|24977
01-000918|Schafflund|24980
01-000919|Sieverstedt|24885
01-000920|Sörup|24966
01-000921|Sollerup|24852
01-000922|Stangheck|24395
01-000923|Steinberg|24972
01-000924|Steinberg|24972
01-000925|Sterup|24996
01-000926|Stoltebüll|24409
01-000927|Süderhackstedt|24992
01-000928|Tarp|24963
01-000929|Wallsbüll|24980
01-000930|Wanderup|24997
01-000931|Wees|24999
01-000932|Weesby|24994
01-000933|Westerholz|24977
01-000934|Westerholz|24977
01-000935|Lindewitt|24969
01-000936|Freienwill|24991
01-000937|Handewitt|24983
01-000938|Oeversee|24988
01-000939|Mittelangeln|24986
01-000940|Steinbergkirche|24972
01-000941|Steinbergkirche|24972
01-000942|Boren|24392
01-000943|Boren|24392
01-000944|Alveslohe|25486
01-000945|Armstedt|24616
01-000946|Bad Bramstedt|24576
01-000947|Bad Segeberg|23795
01-000948|Bahrenhof|23845
01-000949|Bühnsdorf|23845
01-000950|Bark|23826
01-000951|Bebensee|23816
01-000952|Bimöhlen|24576
01-000953|Blunk|23813
01-000954|Boostedt|24598
01-000955|Bornhöved|24619
01-000956|Borstel|24616
01-000957|Buchholz (Forstgutsbez.)|23812
01-000958|Daldorf|24635
01-000959|Damsdorf|23824
01-000960|Dreggers|23845
01-000961|Ellerau|25479
01-000962|Fahrenkrug|23795
01-000963|Föhrden-Barl|25563
01-000964|Fredesdorf|23826
01-000965|Fuhlendorf|24649
01-000966|Geschendorf|23815
01-000967|Glasau|23719
01-000968|Gönnebek|24610
01-000969|Großenaspe|24623
01-000970|Groß Kummerfeld|24626
01-000971|Groß Niendorf|23816
01-000972|Groß Rönnau|23795
01-000973|Hagen|24576
01-000974|Hardebek|24616
01-000975|Hartenholm|24628
01-000976|Hasenkrug|24616
01-000977|Hasenmoor|24640
01-000978|Heidmoor|24632
01-000979|Heidmühlen|24598
01-000980|Henstedt-Ulzburg|24558
01-000981|Hitzhusen|24576
01-000982|Högersdorf|23795
01-000983|Hüttblek|24641
01-000984|Itzstedt|23845
01-000985|Kaltenkirchen|24568
01-000986|Kattendorf|24568
01-000987|Kayhude|23863
01-000988|Kisdorf|24629
01-000989|Klein Gladebrügge|23795
01-000990|Klein Rönnau|23795
01-000991|Krems II|23827
01-000992|Kükels|23829
01-000993|Latendorf|24598
01-000994|Leezen|23816
01-000995|Lentföhrden|24632
01-000996|Mönkloh|24576
01-000997|Mözen|23795
01-000998|Nahe|23866
01-000999|Negernbötel|23795
01-001000|Nehms|23813
01-001001|Neuengörs|23818
01-001002|Neversdorf|23816
01-001003|Norderstedt|22844
01-001004|Norderstedt|22846
01-001005|Norderstedt|22848
01-001006|Norderstedt|22850
01-001007|Norderstedt|22851
01-001008|Nützen|24568
01-001009|Oering|23845
01-001010|Oersdorf|24568
01-001011|Pronstorf|23820
01-001012|Rickling|24635
01-001013|Rohlstorf|23821
01-001014|Schackendorf|23795
01-001015|Schieren|23795
01-001016|Schmalensee|24638
01-001017|Schmalfeld|24640
01-001018|Schwissel|23795
01-001019|Seedorf|23823
01-001020|Seth|23845
01-001021|Sievershütten|24641
01-001022|Stipsdorf|23795
01-001023|Stocksee|24326
01-001024|Strukdorf|23815
01-001025|Struvenhütten|24643
01-001026|Stuvenborn|24641
01-001027|Sülfeld|23867
01-001028|Tarbek|24619
01-001029|Tensfeld|23824
01-001030|Todesfelde|23826
01-001031|Trappenkamp|24610
01-001032|Travenhorst|23827
01-001033|Traventhal|23795
01-001034|Wahlstedt|23812
01-001035|Wakendorf I|23845
01-001036|Wakendorf II|24558
01-001037|Weddelbrook|24576
01-001038|Weede|23795
01-001039|Wensin|23827
01-001040|Westerrade|23815
01-001041|Wiemersdorf|24649
01-001042|Winsen|24568
01-001043|Wittenborn|23829
01-001044|Aasbüttel|25560
01-001045|Aebtissinwisch|25572
01-001046|Agethorst|25560
01-001047|Auufer|25548
01-001048|Bahrenfleth|25569
01-001049|Beidenfleth|25573
01-001050|Bekdorf|25554
01-001051|Bekmünde|25524
01-001052|Besdorf|25584
01-001053|Blomesche Wildnis|25348
01-001054|Bokhorst|25560
01-001055|Borsfleth|25376
01-001056|Borsfleth|25376
01-001057|Breitenberg|25597
01-001058|Breitenburg|25524
01-001059|Brokdorf|25576
01-001060|Brokdorf|25576
01-001061|Brokstedt|24616
01-001062|Büttel|25572
01-001063|Büttel|25572
01-001064|Christinenthal|25593
01-001065|Dägeling|25578
01-001066|Dammfleth|25554
01-001067|Drage|25582
01-001068|Ecklak|25572
01-001069|Elskop|25361
01-001070|Engelbrechtsche Wildnis|25348
01-001071|Fitzbek|25579
01-001072|Glückstadt|25348
01-001073|Glückstadt|25348
01-001074|Grevenkop|25361
01-001075|Gribbohm|25596
01-001076|Hadenfeld|25560
01-001077|Heiligenstedten|25524
01-001078|Heiligenstedtenerkamp|25524
01-001079|Hennstedt|25581
01-001080|Herzhorn|25379
01-001081|Hingstheide|25563
01-001082|Hodorf|25569
01-001083|Hohenaspe|25582
01-001084|Hohenfelde|25358
01-001085|Hohenlockstedt|25551
01-001086|Holstenniendorf|25584
01-001087|Horst (Holstein)|25358
01-001088|Huje|25588
01-001089|Itzehoe|25524
01-001090|Kaaks|25582
01-001091|Kaisborstel|25560
01-001092|Kellinghusen|25548
01-001093|Altenmoor|25335
01-001094|Kiebitzreihe|25368
01-001095|Kleve|25554
01-001096|Kollmoor|25524
01-001097|Krempdorf|25376
01-001098|Krempe|25361
01-001099|Kremperheide|25569
01-001100|Krempermoor|25569
01-001101|Kronsmoor|25597
01-001102|Krummendiek|25554
01-001103|Kudensee|25572
01-001104|Lägerdorf|25566
01-001105|Landrecht|25554
01-001106|Landscheide|25572
01-001107|Lockstedt|25551
01-001108|Lohbarbek|25551
01-001109|Looft|25582
01-001110|Mehlbek|25588
01-001111|Moordiek|25597
01-001112|Moorhusen|25554
01-001113|Mühlenbarbek|25548
01-001114|Münsterdorf|25587
01-001115|Neuenbrook|25578
01-001116|Neuendorf b. Elmshorn|25335
01-001117|Neuendorf b. Elmshorn|25335
01-001118|Bokelrehm|25596
01-001119|Nienbüttel|25596
01-001120|Nortorf|25554
01-001121|Nutteln|25594
01-001122|Oelixdorf|25524
01-001123|Oeschebüttel|25548
01-001124|Oldenborstel|25560
01-001125|Oldendorf|25588
01-001126|Ottenbüttel|25591
01-001127|Peissen|25551
01-001128|Pöschendorf|25560
01-001129|Poyenberg|25581
01-001130|Puls|25560
01-001131|Quarnstedt|25563
01-001132|Rade|25579
01-001133|Reher|25593
01-001134|Rethwisch|25566
01-001135|Rosdorf|25548
01-001136|Sankt Margarethen|25572
01-001137|Sankt Margarethen|25572
01-001138|Sarlhusen|24616
01-001139|Schenefeld|25560
01-001140|Schlotfeld|25551
01-001141|Silzen|25551
01-001142|Sommerland|25358
01-001143|Stördorf|25554
01-001144|Störkathen|25548
01-001145|Süderau|25361
01-001146|Vaale|25594
01-001147|Vaalermoor|25594
01-001148|Wacken|25596
01-001149|Warringholz|25560
01-001150|Westermoor|25597
01-001151|Wewelsfleth|25599
01-001152|Wewelsfleth|25599
01-001153|Wiedenborstel|24613
01-001154|Willenscharen|24616
01-001155|Wilster|25554
01-001156|Winseldorf|25551
01-001157|Wittenbergen|25548
01-001158|Wrist|25563
01-001159|Wulfsmoor|25563
01-001160|Kollmar|25377
01-001161|Kollmar|25377
01-001162|Neuendorf-Sachsenbande|25554
01-001163|Ahrensburg|22926
01-001164|Badendorf|23619
01-001165|Bad Oldesloe|23843
01-001166|Bargfeld-Stegen|23863
01-001167|Bargteheide|22941
01-001168|Barnitz|23858
01-001169|Barsbüttel|22885
01-001170|Braak|22145
01-001171|Delingsdorf|22941
01-001172|Elmenhorst|23869
01-001173|Glinde|21509
01-001174|Grabau|23845
01-001175|Grande|22946
01-001176|Grönwohld|22956
01-001177|Großensee|22946
01-001178|Großhansdorf|22927
01-001179|Hamberge|23619
01-001180|Hamfelde|22929
01-001181|Hammoor|22941
01-001182|Heidekamp|23858
01-001183|Heilshoop|23619
01-001184|Hohenfelde|22946
01-001185|Hoisdorf|22955
01-001186|Jersbek|22941
01-001187|Klein Wesenberg|23860
01-001188|Köthel|22929
01-001189|Lütjensee|22952
01-001190|Meddewade|23847
01-001191|Mönkhagen|23619
01-001192|Neritz|23843
01-001193|Nienwohld|23863
01-001194|Oststeinbek|22113
01-001195|Pölitz|23847
01-001196|Rausdorf|22929
01-001197|Rehhorst|23619
01-001198|Reinbek|21465
01-001199|Reinfeld (Holstein)|23858
01-001200|Rethwisch|23847
01-001201|Rümpel|23843
01-001202|Siek|22962
01-001203|Stapelfeld|22145
01-001204|Tangstedt|22889
01-001205|Todendorf|22965
01-001206|Tremsbüttel|22967
01-001207|Trittau|22946
01-001208|Westerau|23847
01-001209|Witzhave|22969
01-001210|Zarpen|23619
01-001211|Brunsbek|22946
01-001212|Lasbek|23847
01-001213|Ammersbek|22949
01-001214|Steinburg|22964
01-001215|Travenbrück|23843
01-001216|Feldhorst|23858
01-001217|Wesenberg|23858
02-000001|Hamburg|20095
02-000002|Hamburg|20097
02-000003|Hamburg|20099
02-000004|Hamburg|20144
02-000005|Hamburg|20146
02-000006|Hamburg|20148
02-000007|Hamburg|20149
02-000008|Hamburg|20249
02-000009|Hamburg|20251
02-000010|Hamburg|20253
02-000011|Hamburg|20255
02-000012|Hamburg|20257
02-000013|Hamburg|20259
02-000014|Hamburg|20354
02-000015|Hamburg|20355
02-000016|Hamburg|20357
02-000017|Hamburg|20359
02-000018|Hamburg|20457
02-000019|Hamburg|20459
02-000020|Hamburg|20535
02-000021|Hamburg|20537
02-000022|Hamburg|20539
02-000023|Hamburg|21029
02-000024|Hamburg|21031
02-000025|Hamburg|21033
02-000026|Hamburg|21035
02-000027|Hamburg|21037
02-000028|Hamburg|21039
02-000029|Hamburg|21073
02-000030|Hamburg|21075
02-000031|Hamburg|21077
02-000032|Hamburg|21079
02-000033|Hamburg|21107
02-000034|Hamburg|21109
02-000035|Hamburg|21129
02-000036|Hamburg|21147
02-000037|Hamburg|21149
02-000038|Hamburg|22041
02-000039|Hamburg|22043
02-000040|Hamburg|22045
02-000041|Hamburg|22047
02-000042|Hamburg|22049
02-000043|Hamburg|22081
02-000044|Hamburg|22083
02-000045|Hamburg|22085
02-000046|Hamburg|22087
02-000047|Hamburg|22089
02-000048|Hamburg|22111
02-000049|Hamburg|22113
02-000050|Hamburg|22115
02-000051|Hamburg|22117
02-000052|Hamburg|22119
02-000053|Hamburg|22143
02-000054|Hamburg|22145
02-000055|Hamburg|22147
02-000056|Hamburg|22149
02-000057|Hamburg|22159
02-000058|Hamburg|22175
02-000059|Hamburg|22177
02-000060|Hamburg|22179
02-000061|Hamburg|22297
02-000062|Hamburg|22299
02-000063|Hamburg|22301
02-000064|Hamburg|22303
02-000065|Hamburg|22305
02-000066|Hamburg|22307
02-000067|Hamburg|22309
02-000068|Hamburg|22335
02-000069|Hamburg|22337
02-000070|Hamburg|22339
02-000071|Hamburg|22359
02-000072|Hamburg|22391
02-000073|Hamburg|22393
02-000074|Hamburg|22395
02-000075|Hamburg|22397
02-000076|Hamburg|22399
02-000077|Hamburg|22415
02-000078|Hamburg|22417
02-000079|Hamburg|22419
02-000080|Hamburg|22453
02-000081|Hamburg|22455
02-000082|Hamburg|22457
02-000083|Hamburg|22459
02-000084|Hamburg|22523
02-000085|Hamburg|22525
02-000086|Hamburg|22527
02-000087|Hamburg|22529
02-000088|Hamburg|22547
02-000089|Hamburg|22549
02-000090|Hamburg|22559
02-000091|Hamburg|22587
02-000092|Hamburg|22589
02-000093|Hamburg|22605
02-000094|Hamburg|22607
02-000095|Hamburg|22609
02-000096|Hamburg|22761
02-000097|Hamburg|22763
02-000098|Hamburg|22765
02-000099|Hamburg|22767
02-000100|Hamburg|22769
02-000101|Hamburg|27499
02-000102|Hamburg|27499
03-000001|Braunschweig|38100
03-000002|Braunschweig|38102
03-000003|Braunschweig|38104
03-000004|Braunschweig|38106
03-000005|Braunschweig|38108
03-000006|Braunschweig|38110
03-000007|Braunschweig|38112
03-000008|Braunschweig|38114
03-000009|Braunschweig|38116
03-000010|Braunschweig|38118
03-000011|Braunschweig|38120
03-000012|Braunschweig|38122
03-000013|Braunschweig|38124
03-000014|Braunschweig|38126
03-000015|Salzgitter|38226
03-000016|Salzgitter|38228
03-000017|Salzgitter|38229
03-000018|Salzgitter|38239
03-000019|Salzgitter|38259
03-000020|Wolfsburg|38440
03-000021|Wolfsburg|38442
03-000022|Wolfsburg|38444
03-000023|Wolfsburg|38446
03-000024|Wolfsburg|38448
03-000025|Adenbüttel|38528
03-000026|Barwedel|38476
03-000027|Bergfeld|38467
03-000028|Bokensdorf|38556
03-000029|Brome|38465
03-000030|Calberlah|38547
03-000031|Dedelstorf|29386
03-000032|Ehra-Lessien|38468
03-000033|Gifhorn|38518
03-000034|Groß Oesingen|29393
03-000035|Hankensbüttel|29386
03-000036|Hillerse|38543
03-000037|Isenbüttel|38550
03-000038|Jembke|38477
03-000039|Leiferde|38542
03-000040|Meine|38527
03-000041|Meinersen|38536
03-000042|Müden (Aller)|38539
03-000043|Obernholz|29386
03-000044|Osloß|38557
03-000045|Parsau|38470
03-000046|Giebel|38470
03-000047|Ribbesbüttel|38551
03-000048|Rötgesbüttel|38531
03-000049|Rühen|38471
03-000050|Sassenburg|38524
03-000051|Schönewörde|29396
03-000052|Schwülper|38179
03-000053|Sprakensehl|29365
03-000054|Steinhorst|29367
03-000055|Tappenbeck|38479
03-000056|Tiddische|38473
03-000057|Tülau|38474
03-000058|Ummern|29369
03-000059|Vordorf|38533
03-000060|Wagenhoff|38559
03-000061|Wahrenholz|29399
03-000062|Wasbüttel|38553
03-000063|Wesendorf|29392
03-000064|Weyhausen|38554
03-000065|Wittingen|29378
03-000066|Didderse|38530
03-000067|Bad Harzburg|38667
03-000068|Hahausen|38729
03-000069|Langelsheim|38685
03-000070|Liebenburg|38704
03-000071|Lutter am Barenberge|38729
03-000072|Seesen|38723
03-000073|Wallmoden|38729
03-000074|Goslar|38640
03-000075|Goslar|38642
03-000076|Goslar|38642
03-000077|Goslar|38642
03-000078|Goslar|38644
03-000079|Goslar|38667
03-000080|Goslar|38690
03-000081|Clausthal-Zellerfeld|38678
03-000082|Braunlage|38700
03-000083|Harz (Landkreis Goslar)|38707
03-000084|Bahrdorf|38459
03-000085|Beierstedt|38382
03-000086|Danndorf|38461
03-000087|Frellstedt|38373
03-000088|Gevensleben|38384
03-000089|Grafhorst|38462
03-000090|Grasleben|38368
03-000091|Groß Twülpstedt|38464
03-000092|Jerxheim|38381
03-000093|Königslutter am Elm|38154
03-000094|Lehre|38165
03-000095|Mariental|38368
03-000096|Mariental|38368
03-000097|Querenhorst|38368
03-000098|Räbke|38375
03-000099|Rennau|38368
03-000100|Schöningen|38364
03-000101|Süpplingen|38373
03-000102|Süpplingenburg|38376
03-000103|Velpke|38458
03-000104|Warberg|38378
03-000105|Wolsdorf|38379
03-000106|Söllingen|38387
03-000107|Helmstedt|38350
03-000108|Brunsleberfeld|38154
03-000109|Helmstedt|38350
03-000110|Königslutter|38154
03-000111|Schöningen|38364
03-000112|Bad Gandersheim|37581
03-000113|Bodenfelde|37194
03-000114|Dassel|37586
03-000115|Hardegsen|37181
03-000116|Kalefeld|37589
03-000117|Katlenburg-Lindau|37191
03-000118|Moringen|37186
03-000119|Nörten-Hardenberg|37176
03-000120|Northeim|37154
03-000121|Uslar|37170
03-000122|Einbeck|37574
03-000123|Solling (Landkreis Northeim)|37586
03-000124|Edemissen|31234
03-000125|Hohenhameln|31249
03-000126|Lengede|38268
03-000127|Peine|31226
03-000128|Vechelde|38159
03-000129|Wendeburg|38176
03-000130|Ilsede|31246
03-000131|Baddeckenstedt|38271
03-000132|Burgdorf|38272
03-000133|Cramme|38312
03-000134|Cremlingen|38162
03-000135|Dahlum|38170
03-000136|Denkte|38321
03-000137|Dettum|38173
03-000138|Dorstadt|38312
03-000139|Elbe|38274
03-000140|Erkerode|38173
03-000141|Evessen|38173
03-000142|Flöthe|38312
03-000143|Haverlah|38275
03-000144|Hedeper|38322
03-000145|Heere|38277
03-000146|Heiningen|38312
03-000147|Kissenbrück|38324
03-000148|Kneitlingen|38170
03-000149|Ohrum|38312
03-000150|Roklum|38325
03-000151|Schöppenstedt|38170
03-000152|Sehlde|38279
03-000153|Sickte|38173
03-000154|Uehrde|38170
03-000155|Vahlberg|38170
03-000156|Veltheim (Ohe)|38173
03-000157|Winnigstedt|38170
03-000158|Wittmar|38329
03-000159|Wolfenbüttel|38300
03-000160|Wolfenbüttel|38302
03-000161|Wolfenbüttel|38304
03-000162|Wolfenbüttel|38321
03-000163|Wolfenbüttel|38321
03-000164|Börßum|38312
03-000165|Schladen-Werla|38315
03-000166|Remlingen-Semmenstedt|38319
03-000167|Am Großen Rhode|38154
03-000168|Barnstorf-Warle|38170
03-000169|Voigtsdahlum|38170
03-000170|Adelebsen|37139
03-000171|Bad Grund (Harz)|37539
03-000172|Bad Lauterberg im Harz|37431
03-000173|Bad Sachsa|37441
03-000174|Bilshausen|37434
03-000175|Bodensee|37434
03-000176|Bovenden|37120
03-000177|Bühren|37127
03-000178|Dransfeld|37127
03-000179|Duderstadt|37115
03-000180|Ebergötzen|37136
03-000181|Elbingerode|37412
03-000182|Friedland|37133
03-000183|Gieboldehausen|37434
03-000184|Gleichen|37130
03-000185|Göttingen|37079
03-000186|Hann. Münden|34346
03-000187|Hattorf am Harz|37197
03-000188|Herzberg am Harz|37412
03-000189|Hörden am Harz|37412
03-000190|Jühnde|37127
03-000191|Krebeck|37434
03-000192|Landolfshausen|37136
03-000193|Niemetal|37127
03-000194|Obernfeld|37434
03-000195|Osterode am Harz|37520
03-000196|Rhumspringe|37434
03-000197|Rollshausen|37434
03-000198|Rosdorf|37124
03-000199|Rüdershausen|37434
03-000200|Scheden|37127
03-000201|Seeburg|37136
03-000202|Seulingen|37136
03-000203|Staufenberg|34355
03-000204|Waake|37136
03-000205|Wollbrandshausen|37434
03-000206|Wollershausen|37434
03-000207|Wulften am Harz|37199
03-000208|Walkenried|37445
03-000209|Harz (Ldkr. Göttingen)|37520
03-000210|Hannover|30159
03-000211|Hannover|30161
03-000212|Hannover|30163
03-000213|Hannover|30165
03-000214|Hannover|30167
03-000215|Hannover|30169
03-000216|Hannover|30171
03-000217|Hannover|30173
03-000218|Hannover|30175
03-000219|Hannover|30177
03-000220|Hannover|30179
03-000221|Hannover|30419
03-000222|Hannover|30449
03-000223|Hannover|30451
03-000224|Hannover|30453
03-000225|Hannover|30455
03-000226|Hannover|30457
03-000227|Hannover|30459
03-000228|Hannover|30519
03-000229|Hannover|30521
03-000230|Hannover|30539
03-000231|Hannover|30559
03-000232|Hannover|30625
03-000233|Hannover|30627
03-000234|Hannover|30629
03-000235|Hannover|30655
03-000236|Hannover|30657
03-000237|Hannover|30659
03-000238|Hannover|30926
03-000239|Barsinghausen|30890
03-000240|Burgdorf|31303
03-000241|Burgwedel|30938
03-000242|Garbsen|30823
03-000243|Garbsen|30826
03-000244|Garbsen|30827
03-000245|Garbsen|31515
03-000246|Gehrden|30989
03-000247|Hemmingen|30966
03-000248|Isernhagen|30916
03-000249|Laatzen|30880
03-000250|Langenhagen|30669
03-000251|Langenhagen|30851
03-000252|Langenhagen|30853
03-000253|Langenhagen|30855
03-000254|Lehrte|31275
03-000255|Neustadt am Rübenberge|31535
03-000256|Pattensen|30982
03-000257|Ronnenberg|30952
03-000258|Seelze|30926
03-000259|Sehnde|31319
03-000260|Springe|31832
03-000261|Uetze|31311
03-000262|Wedemark|30900
03-000263|Wennigsen (Deister)|30974
03-000264|Wunstorf|31515
03-000265|Affinghausen|27257
03-000266|Asendorf|27330
03-000267|Bahrenborstel|27245
03-000268|Barenburg|27245
03-000269|Barnstorf|49406
03-000270|Barver|49453
03-000271|Bassum|27211
03-000272|Borstel|27246
03-000273|Quernheim|49448
03-000274|Brockum|49448
03-000275|Dickel|49453
03-000276|Diepholz|49356
03-000277|Drebber|49457
03-000278|Drentwede|49406
03-000279|Ehrenburg|27248
03-000280|Eydelstedt|49406
03-000281|Freistatt|27259
03-000282|Hemsloh|49453
03-000283|Hüde|49448
03-000284|Kirchdorf|27245
03-000285|Lembruch|49459
03-000286|Lemförde|49448
03-000287|Maasen|27249
03-000288|Marl|49448
03-000289|Martfeld|27327
03-000290|Mellinghausen|27249
03-000291|Neuenkirchen|27251
03-000292|Rehden|49453
03-000293|Scholen|27251
03-000294|Schwaförden|27252
03-000295|Schwarme|27327
03-000296|Siedenburg|27254
03-000297|Staffhorst|27254
03-000298|Stemshorn|49448
03-000299|Stuhr|28816
03-000300|Sudwalde|27257
03-000301|Sulingen|27232
03-000302|Syke|28857
03-000303|Twistringen|27239
03-000304|Varrel|27259
03-000305|Wagenfeld|31603
03-000306|Wehrbleck|27259
03-000307|Wetschen|49453
03-000308|Weyhe|28844
03-000309|Bruchhausen-Vilsen|27305
03-000310|Aerzen|31855
03-000311|Bad Münder am Deister|31848
03-000312|Bad Pyrmont|31812
03-000313|Coppenbrügge|31863
03-000314|Emmerthal|31860
03-000315|Hameln|31785
03-000316|Hameln|31787
03-000317|Hameln|31789
03-000318|Hameln|31789
03-000319|Hessisch Oldendorf|31840
03-000320|Salzhemmendorf|31020
03-000321|Alfeld (Leine)|31061
03-000322|Algermissen|31191
03-000323|Bad Salzdetfurth|31162
03-000324|Bockenem|31167
03-000325|Hildesheim|31199
03-000326|Diekholzen|31199
03-000327|Eime|31036
03-000328|Elze|31008
03-000329|Giesen|31180
03-000330|Harsum|31177
03-000331|Hildesheim|31134
03-000332|Hildesheim|31135
03-000333|Hildesheim|31137
03-000334|Hildesheim|31139
03-000335|Hildesheim|31141
03-000336|Holle|31188
03-000337|Nordstemmen|31171
03-000338|Sarstedt|31157
03-000339|Schellerten|31174
03-000340|Söhlde|31185
03-000341|Duingen|31089
03-000342|Freden (Leine)|31084
03-000343|Gronau (Leine)|31028
03-000344|Lamspringe|31195
03-000345|Sibbesse|31079
03-000346|Arholzen|37627
03-000347|Bodenwerder|37619
03-000348|Boffzen|37691
03-000349|Brevörde|37647
03-000350|Deensen|37627
03-000351|Delligsen|31073
03-000352|Derental|37691
03-000353|Dielmissen|37633
03-000354|Eimen|37632
03-000355|Eschershausen|37632
03-000356|Fürstenberg|37699
03-000357|Bevern|37639
03-000358|Golmbach|37640
03-000359|Halle|37620
03-000360|Hehlen|37619
03-000361|Heinade|37627
03-000362|Heinsen|37649
03-000363|Heyen|37619
03-000364|Holenberg|37642
03-000365|Holzen|37632
03-000366|Holzminden|37603
03-000367|Kirchbrak|37619
03-000368|Lauenförde|37697
03-000369|Lenne|37627
03-000370|Lüerdissen|37635
03-000371|Negenborn|37643
03-000372|Ottenstein|31868
03-000373|Pegestorf|37619
03-000374|Polle|37647
03-000375|Stadtoldendorf|37627
03-000376|Vahlbruch|37647
03-000377|Wangelnstedt|37627
03-000378|Boffzen|37691
03-000379|Eimen|37632
03-000380|Eschershausen|37632
03-000381|Grünenplan|31073
03-000382|Holzminden|37603
03-000383|Merxhausen|37603
03-000384|Wenzen|31073
03-000385|Balge|31609
03-000386|Binnen|31619
03-000387|Bücken|27333
03-000388|Diepenau|31603
03-000389|Drakenburg|31623
03-000390|Estorf|31629
03-000391|Eystrup|27324
03-000392|Gandesbergen|27324
03-000393|Hämelhausen|27324
03-000394|Hassel (Weser)|27324
03-000395|Haßbergen|31626
03-000396|Heemsen|31622
03-000397|Hilgermissen|27318
03-000398|Hoya|27318
03-000399|Hoyerhagen|27318
03-000400|Husum|31632
03-000401|Landesbergen|31628
03-000402|Leese|31633
03-000403|Liebenau|31618
03-000404|Linsburg|31636
03-000405|Marklohe|31608
03-000406|Nienburg (Weser)|31582
03-000407|Pennigsehl|31621
03-000408|Raddestorf|31604
03-000409|Rehburg-Loccum|31547
03-000410|Rodewald|31637
03-000411|Rohrsen|31627
03-000412|Schweringen|27333
03-000413|Steimbke|31634
03-000414|Steyerberg|31595
03-000415|Stöckse|31638
03-000416|Stolzenau|31592
03-000417|Uchte|31600
03-000418|Warmsen|31606
03-000419|Warpe|27333
03-000420|Wietzen|31613
03-000421|Ahnsen|31708
03-000422|Apelern|31552
03-000423|Auetal|31749
03-000424|Auhagen|31553
03-000425|Bad Eilsen|31707
03-000426|Bad Nenndorf|31542
03-000427|Beckedorf|31699
03-000428|Buchholz|31710
03-000429|Bückeburg|31675
03-000430|Hagenburg|31558
03-000431|Haste|31559
03-000432|Heeßen|31707
03-000433|Helpsen|31691
03-000434|Hespe|31693
03-000435|Heuerßen|31700
03-000436|Hohnhorst|31559
03-000437|Hülsede|31867
03-000438|Lauenau|31867
03-000439|Lauenhagen|31714
03-000440|Lindhorst|31698
03-000441|Lüdersfeld|31702
03-000442|Luhden|31711
03-000443|Meerbeck|31715
03-000444|Messenkamp|31867
03-000445|Niedernwöhren|31712
03-000446|Nienstädt|31688
03-000447|Nordsehl|31717
03-000448|Obernkirchen|31683
03-000449|Pohle|31867
03-000450|Pollhagen|31718
03-000451|Rinteln|31737
03-000452|Rodenberg|31552
03-000453|Sachsenhagen|31553
03-000454|Seggebruch|31691
03-000455|Stadthagen|31655
03-000456|Suthfeld|31555
03-000457|Wiedensahl|31719
03-000458|Wölpinghausen|31556
03-000459|Adelheidsdorf|29352
03-000460|Ahnsbeck|29353
03-000461|Beedenbostel|29355
03-000462|Bergen|29303
03-000463|Bröckel|29356
03-000464|Celle|29221
03-000465|Celle|29223
03-000466|Celle|29225
03-000467|Celle|29227
03-000468|Celle|29229
03-000469|Eicklingen|29358
03-000470|Eldingen|29351
03-000471|Faßberg|29328
03-000472|Hambühren|29313
03-000473|Hohne|29362
03-000474|Lachendorf|29331
03-000475|Langlingen|29364
03-000476|Nienhagen|29336
03-000477|Wathlingen|29339
03-000478|Wienhausen|29342
03-000479|Wietze|29323
03-000480|Winsen (Aller)|29308
03-000481|Eschede|29348
03-000482|Südheide|29320
03-000483|Lohheide|29303
03-000484|Armstorf|21769
03-000485|Belum|21785
03-000486|Belum|21785
03-000487|Bülkau|21782
03-000488|Cuxhaven|27478
03-000489|Hechthausen|21755
03-000490|Hemmoor|21745
03-000491|Hollnseth|21769
03-000492|Ihlienworth|21775
03-000493|Lamstedt|21769
03-000494|Loxstedt|27612
03-000495|Mittelstenahe|21770
03-000496|Neuenkirchen|21763
03-000497|Neuhaus (Oste)|21785
03-000498|Nordleda|21765
03-000499|Oberndorf|21787
03-000500|Odisheim|21775
03-000501|Osten|21756
03-000502|Osterbruch|21762
03-000503|Otterndorf|21762
03-000504|Schiffdorf|27619
03-000505|Steinau|21775
03-000506|Stinstedt|21772
03-000507|Wanna|21776
03-000508|Wingst|21789
03-000509|Beverstedt|27616
03-000510|Hagen im Bremischen|27628
03-000511|Wurster Nordseeküste|27639
03-000512|Geestland|27624
03-000513|Cadenberge|21781
03-000514|Appel|21279
03-000515|Asendorf|21271
03-000516|Bendestorf|21227
03-000517|Brackel|21438
03-000518|Buchholz in der Nordheide|21244
03-000519|Dohren|21255
03-000520|Drage|21423
03-000521|Drestedt|21279
03-000522|Egestorf|21272
03-000523|Eyendorf|21376
03-000524|Garlstorf|21376
03-000525|Garstedt|21441
03-000526|Gödenstorf|21376
03-000527|Halvesbostel|21646
03-000528|Handeloh|21256
03-000529|Hanstedt|21271
03-000530|Harmstorf|21228
03-000531|Heidenau|21258
03-000532|Hollenstedt|21279
03-000533|Jesteburg|21266
03-000534|Kakenstorf|21255
03-000535|Königsmoor|21255
03-000536|Marschacht|21436
03-000537|Marxen|21439
03-000538|Moisburg|21647
03-000539|Neu Wulmstorf|21629
03-000540|Otter|21259
03-000541|Regesbostel|21649
03-000542|Rosengarten|21224
03-000543|Salzhausen|21376
03-000544|Seevetal|21220
03-000545|Stelle|21435
03-000546|Tespe|21395
03-000547|Toppenstedt|21442
03-000548|Tostedt|21255
03-000549|Undeloh|21274
03-000550|Vierhöfen|21444
03-000551|Welle|21261
03-000552|Wenzendorf|21279
03-000553|Winsen (Luhe)|21423
03-000554|Wistedt|21255
03-000555|Wulfsen|21445
03-000556|Bergen an der Dumme|29468
03-000557|Clenze|29459
03-000558|Damnatz|29472
03-000559|Dannenberg (Elbe)|29451
03-000560|Gartow|29471
03-000561|Göhrde|29473
03-000562|Gorleben|29475
03-000563|Gusborn|29476
03-000564|Hitzacker (Elbe)|29456
03-000565|Höhbeck|29478
03-000566|Jameln|29479
03-000567|Karwitz|29481
03-000568|Küsten|29482
03-000569|Langendorf|29484
03-000570|Lemgow|29485
03-000571|Luckau (Wendland)|29487
03-000572|Lübbow|29488
03-000573|Lüchow (Wendland)|29439
03-000574|Neu Darchau|29490
03-000575|Prezelle|29491
03-000576|Schnackenburg|29493
03-000577|Schnega|29465
03-000578|Trebel|29494
03-000579|Waddeweitz|29496
03-000580|Woltersdorf|29497
03-000581|Wustrow (Wendland)|29462
03-000582|Zernien|29499
03-000583|Gartow|29471
03-000584|Göhrde|29473
03-000585|Adendorf|21365
03-000586|Amelinghausen|21385
03-000587|Artlenburg|21380
03-000588|Bardowick|21357
03-000589|Barendorf|21397
03-000590|Barnstedt|21406
03-000591|Barum|21357
03-000592|Betzendorf|21386
03-000593|Bleckede|21354
03-000594|Boitze|21368
03-000595|Brietlingen|21382
03-000596|Dahlem|21368
03-000597|Dahlenburg|21368
03-000598|Deutsch Evern|21407
03-000599|Echem|21379
03-000600|Embsen|21409
03-000601|Handorf|21447
03-000602|Hittbergen|21522
03-000603|Hohnstorf (Elbe)|21522
03-000604|Kirchgellersen|21394
03-000605|Lüdersburg|21379
03-000606|Lüneburg|21335
03-000607|Lüneburg|21339
03-000608|Lüneburg|21337
03-000609|Mechtersen|21358
03-000610|Melbeck|21406
03-000611|Nahrendorf|21369
03-000612|Neetze|21398
03-000613|Oldendorf (Luhe)|21385
03-000614|Radbruch|21449
03-000615|Rehlingen|21385
03-000616|Reinstorf|21400
03-000617|Reppenstedt|21391
03-000618|Rullstorf|21379
03-000619|Scharnebeck|21379
03-000620|Soderstorf|21388
03-000621|Südergellersen|21394
03-000622|Thomasburg|21401
03-000623|Tosterglope|21371
03-000624|Vastorf|21397
03-000625|Vögelsen|21360
03-000626|Wendisch Evern|21403
03-000627|Westergellersen|21394
03-000628|Wittorf|21357
03-000629|Amt Neuhaus|19273
03-000630|Axstedt|27729
03-000631|Grasberg|28879
03-000632|Hambergen|27729
03-000633|Holste|27729
03-000634|Lilienthal|28865
03-000635|Lübberstedt|27729
03-000636|Osterholz-Scharmbeck|27711
03-000637|Ritterhude|27721
03-000638|Schwanewede|28790
03-000639|Vollersode|27729
03-000640|Worpswede|27726
03-000641|Ahausen|27367
03-000642|Alfstedt|27432
03-000643|Anderlingen|27446
03-000644|Basdahl|27432
03-000645|Bötersen|27367
03-000646|Bothel|27386
03-000647|Breddorf|27412
03-000648|Bremervörde|27432
03-000649|Brockel|27386
03-000650|Bülstedt|27412
03-000651|Deinstedt|27446
03-000652|Ebersdorf|27432
03-000653|Elsdorf|27404
03-000654|Farven|27446
03-000655|Fintel|27389
03-000656|Gnarrenburg|27442
03-000657|Groß Meckelsen|27419
03-000658|Gyhum|27404
03-000659|Hamersen|27419
03-000660|Hassendorf|27367
03-000661|Heeslingen|27404
03-000662|Hellwege|27367
03-000663|Helvesiek|27389
03-000664|Hemsbünde|27386
03-000665|Hemslingen|27386
03-000666|Hepstedt|27412
03-000667|Hipstedt|27432
03-000668|Horstedt|27367
03-000669|Kalbe|27419
03-000670|Kirchtimke|27412
03-000671|Kirchwalsede|27386
03-000672|Klein Meckelsen|27419
03-000673|Lauenbrück|27389
03-000674|Lengenbostel|27419
03-000675|Oerel|27432
03-000676|Ostereistedt|27404
03-000677|Reeßum|27367
03-000678|Rhade|27404
03-000679|Rotenburg (Wümme)|27356
03-000680|Sandbostel|27446
03-000681|Scheeßel|27383
03-000682|Seedorf|27404
03-000683|Selsingen|27446
03-000684|Sittensen|27419
03-000685|Sottrum|27367
03-000686|Stemmen|27389
03-000687|Tarmstedt|27412
03-000688|Tiste|27419
03-000689|Vahlde|27389
03-000690|Vierden|27419
03-000691|Visselhövede|27374
03-000692|Vorwerk|27412
03-000693|Westertimke|27412
03-000694|Westerwalsede|27386
03-000695|Wilstedt|27412
03-000696|Wohnste|27419
03-000697|Zeven|27404
03-000698|Ahlden (Aller)|29693
03-000699|Bispingen|29646
03-000700|Böhme|29693
03-000701|Bomlitz|29699
03-000702|Buchholz (Aller)|29690
03-000703|Eickeloh|29693
03-000704|Essel|29690
03-000705|Bad Fallingbostel|29683
03-000706|Frankenfeld|27336
03-000707|Gilten|29690
03-000708|Grethem|29690
03-000709|Hademstorf|29693
03-000710|Häuslingen|27336
03-000711|Hodenhagen|29693
03-000712|Lindwedel|29690
03-000713|Munster|29633
03-000714|Neuenkirchen|29643
03-000715|Rethem (Aller)|27336
03-000716|Schneverdingen|29640
03-000717|Schwarmstedt|29690
03-000718|Soltau|29614
03-000719|Walsrode|29664
03-000720|Wietzendorf|29649
03-000721|Osterheide|29683
03-000722|Agathenburg|21684
03-000723|Ahlerstedt|21702
03-000724|Apensen|21641
03-000725|Balje|21730
03-000726|Balje|21730
03-000727|Bargstedt|21698
03-000728|Beckdorf|21643
03-000729|Bliedersdorf|21640
03-000730|Brest|21698
03-000731|Burweg|21709
03-000732|Buxtehude|21614
03-000733|Deinste|21717
03-000734|Dollern|21739
03-000735|Drochtersen|21706
03-000736|Drochtersen|21706
03-000737|Düdenbüttel|21709
03-000738|Engelschoff|21710
03-000739|Estorf|21727
03-000740|Fredenbeck|21717
03-000741|Freiburg (Elbe)|21729
03-000742|Freiburg (Elbe)|21729
03-000743|Großenwörden|21712
03-000744|Grünendeich|21720
03-000745|Grünendeich|21720
03-000746|Guderhandviertel|21720
03-000747|Hammah|21714
03-000748|Harsefeld|21698
03-000749|Heinbockel|21726
03-000750|Himmelpforten|21709
03-000751|Hollern-Twielenfleth|21723
03-000752|Hollern-Twielenfleth|21723
03-000753|Horneburg|21640
03-000754|Jork|21635
03-000755|Jork|21635
03-000756|Kranenburg|21726
03-000757|Krummendeich|21732
03-000758|Krummendeich|21732
03-000759|Kutenholz|27449
03-000760|Mittelnkirchen|21720
03-000761|Neuenkirchen|21640
03-000762|Nottensdorf|21640
03-000763|Oederquart|21734
03-000764|Oldendorf|21726
03-000765|Sauensiek|21644
03-000766|Stade|21683
03-000767|Stade|21683
03-000768|Steinkirchen|21720
03-000769|Steinkirchen|21723
03-000770|Wischhafen|21737
03-000771|Wischhafen|21737
03-000772|Altenmedingen|29575
03-000773|Bad Bevensen|29549
03-000774|Barum|29576
03-000775|Bienenbüttel|29553
03-000776|Bad Bodenteich|29389
03-000777|Ebstorf|29574
03-000778|Eimke|29578
03-000779|Emmendorf|29579
03-000780|Gerdau|29581
03-000781|Hanstedt|29582
03-000782|Himbergen|29584
03-000783|Jelmstorf|29585
03-000784|Lüder|29394
03-000785|Natendorf|29587
03-000786|Oetzen|29588
03-000787|Rätzlingen|29590
03-000788|Römstedt|29591
03-000789|Rosche|29571
03-000790|Schwienau|29593
03-000791|Soltendieck|29594
03-000792|Stoetze|29597
03-000793|Suderburg|29556
03-000794|Suhlendorf|29562
03-000795|Uelzen|29525
03-000796|Weste|29599
03-000797|Wriedel|29565
03-000798|Wrestedt|29559
03-000799|Achim|28832
03-000800|Blender|27337
03-000801|Dörverden|27313
03-000802|Emtinghausen|27321
03-000803|Kirchlinteln|27308
03-000804|Langwedel|27299
03-000805|Ottersberg|28870
03-000806|Oyten|28876
03-000807|Riede|27339
03-000808|Verden (Aller)|27283
03-000809|Thedinghausen|27321
03-000810|Delmenhorst|27749
03-000811|Delmenhorst|27751
03-000812|Delmenhorst|27753
03-000813|Delmenhorst|27755
03-000814|Emden|26721
03-000815|Emden|26723
03-000816|Emden|26725
03-000817|Oldenburg|26121
03-000818|Oldenburg|26122
03-000819|Oldenburg|26123
03-000820|Oldenburg|26125
03-000821|Oldenburg|26127
03-000822|Oldenburg|26129
03-000823|Oldenburg|26131
03-000824|Oldenburg|26133
03-000825|Oldenburg|26135
03-000826|Osnabrück|49074
03-000827|Osnabrück|49076
03-000828|Osnabrück|49078
03-000829|Osnabrück|49080
03-000830|Osnabrück|49082
03-000831|Osnabrück|49084
03-000832|Osnabrück|49086
03-000833|Osnabrück|49088
03-000834|Osnabrück|49090
03-000835|Osnabrück|49134
03-000836|Osnabrück|49191
03-000837|Wilhelmshaven|26382
03-000838|Wilhelmshaven|26384
03-000839|Wilhelmshaven|26386
03-000840|Wilhelmshaven|26388
03-000841|Wilhelmshaven|26389
03-000842|Wilhelmshaven|26452
03-000843|Apen|26689
03-000844|Bad Zwischenahn|26160
03-000845|Edewecht|26188
03-000846|Rastede|26180
03-000847|Westerstede|26655
03-000848|Wiefelstede|26215
03-000849|Aurich|26607
03-000850|Baltrum|26579
03-000851|Baltrum|26579
03-000852|Berumbur|26524
03-000853|Großefehn|26629
03-000854|Großheide|26532
03-000855|Hage|26524
03-000856|Hagermarsch|26524
03-000857|Halbemond|26524
03-000858|Hinte|26759
03-000859|Ihlow|26632
03-000860|Juist|26571
03-000861|Krummhörn|26736
03-000862|Krummhörn|26736
03-000863|Leezdorf|26529
03-000864|Lütetsburg|26524
03-000865|Marienhafe|26529
03-000866|Norden|26506
03-000867|Norden|26506
03-000868|Norderney|26548
03-000869|Norderney|26548
03-000870|Osteel|26529
03-000871|Rechtsupweg|26529
03-000872|Südbrookmerland|26624
03-000873|Upgant-Schott|26529
03-000874|Wiesmoor|26639
03-000875|Wirdum|26529
03-000876|Dornum|26553
03-000877|Nordseeinsel Memmert|26571
03-000878|Barßel|26676
03-000879|Bösel|26219
03-000880|Cappeln (Oldenburg)|49692
03-000881|Cloppenburg|49661
03-000882|Emstek|49685
03-000883|Essen (Oldenburg)|49632
03-000884|Friesoythe|26169
03-000885|Garrel|49681
03-000886|Lastrup|49688
03-000887|Lindern (Oldenburg)|49699
03-000888|Löningen|49624
03-000889|Molbergen|49696
03-000890|Saterland|26683
03-000891|Andervenne|49832
03-000892|Bawinkel|49844
03-000893|Beesten|49832
03-000894|Bockhorst|26897
03-000895|Börger|26904
03-000896|Breddenberg|26897
03-000897|Dersum|26906
03-000898|Dörpen|26892
03-000899|Dohren|49770
03-000900|Emsbüren|48488
03-000901|Esterwegen|26897
03-000902|Freren|49832
03-000903|Fresenburg|49762
03-000904|Geeste|49744
03-000905|Gersten|49838
03-000906|Groß Berßen|49777
03-000907|Handrup|49838
03-000908|Haren (Ems)|49733
03-000909|Haselünne|49740
03-000910|Heede|26892
03-000911|Herzlake|49770
03-000912|Hilkenbrook|26897
03-000913|Hüven|49751
03-000914|Klein Berßen|49777
03-000915|Kluse|26892
03-000916|Lähden|49774
03-000917|Lahn|49757
03-000918|Langen|49838
03-000919|Lathen|49762
03-000920|Lehe|26892
03-000921|Lengerich|49838
03-000922|Lünne|48480
03-000923|Lingen (Ems)|49808
03-000924|Lingen (Ems)|49809
03-000925|Lingen (Ems)|49811
03-000926|Lorup|26901
03-000927|Lünne|48480
03-000928|Meppen|49716
03-000929|Messingen|49832
03-000930|Neubörger|26909
03-000931|Neulehe|26909
03-000932|Niederlangen|49779
03-000933|Oberlangen|49779
03-000934|Papenburg|26871
03-000935|Rastdorf|26901
03-000936|Renkenberge|49762
03-000937|Rhede (Ems)|26899
03-000938|Salzbergen|48499
03-000939|Schapen|48480
03-000940|Sögel|49751
03-000941|Spahnharrenstätte|49751
03-000942|Spelle|48480
03-000943|Stavern|49777
03-000944|Surwold|26903
03-000945|Sustrum|49762
03-000946|Thuine|49832
03-000947|Twist|49767
03-000948|Vrees|49757
03-000949|Walchum|26907
03-000950|Werlte|49757
03-000951|Werpeloh|49751
03-000952|Wettrup|49838
03-000953|Wippingen|26892
03-000954|Jever|26441
03-000955|Sande|26452
03-000956|Schortens|26419
03-000957|Wangerland|26434
03-000958|Wangerland|26434
03-000959|Wangerooge|26486
03-000960|Wangerooge|26486
03-000961|Bockhorn|26345
03-000962|Varel|26316
03-000963|Zetel|26340
03-000964|Bad Bentheim|48455
03-000965|Emlichheim|49824
03-000966|Engden|48465
03-000967|Esche|49828
03-000968|Georgsdorf|49828
03-000969|Getelo|49843
03-000970|Gölenkamp|49843
03-000971|Halle|49843
03-000972|Hoogstede|49846
03-000973|Isterberg|48465
03-000974|Itterbeck|49847
03-000975|Laar|49824
03-000976|Lage|49828
03-000977|Neuenhaus|49828
03-000978|Nordhorn|48527
03-000979|Nordhorn|48529
03-000980|Nordhorn|48531
03-000981|Ohne|48465
03-000982|Osterwald|49828
03-000983|Quendorf|48465
03-000984|Ringe|49824
03-000985|Samern|48465
03-000986|Uelsen|49843
03-000987|Wielen|49847
03-000988|Wietmarschen|49835
03-000989|Wilsum|49849
03-000990|Schüttorf|48465
03-000991|Borkum|26757
03-000992|Borkum|26757
03-000993|Brinkum|26835
03-000994|Detern|26847
03-000995|Filsum|26849
03-000996|Firrel|26835
03-000997|Hesel|26835
03-000998|Holtland|26835
03-000999|Jemgum|26844
03-001000|Jemgum|26844
03-001001|Leer (Ostfriesland)|26789
03-001002|Moormerland|26802
03-001003|Neukamperfehn|26835
03-001004|Nortmoor|26845
03-001005|Ostrhauderfehn|26842
03-001006|Rhauderfehn|26817
03-001007|Schwerinsdorf|26835
03-001008|Uplengen|26670
03-001009|Weener|26826
03-001010|Westoverledingen|26810
03-001011|Bunde|26831
03-001012|Bunde|26844
03-001013|Insel Lütje Hörn|0
03-001014|Beckeln|27243
03-001015|Colnrade|27243
03-001016|Dötlingen|27801
03-001017|Dünsen|27243
03-001018|Ganderkesee|27777
03-001019|Groß Ippener|27243
03-001020|Großenkneten|26197
03-001021|Harpstedt|27243
03-001022|Hatten|26209
03-001023|Hude (Oldb)|27798
03-001024|Kirchseelte|27243
03-001025|Prinzhöfte|27243
03-001026|Wardenburg|26203
03-001027|Wildeshausen|27793
03-001028|Winkelsett|27243
03-001029|Alfhausen|49594
03-001030|Ankum|49577
03-001031|Bad Essen|49152
03-001032|Bad Iburg|49186
03-001033|Bad Laer|49196
03-001034|Bad Rothenfelde|49214
03-001035|Badbergen|49635
03-001036|Belm|49191
03-001037|Berge|49626
03-001038|Bersenbrück|49593
03-001039|Bippen|49626
03-001040|Bissendorf|49143
03-001041|Bohmte|49163
03-001042|Bramsche|49565
03-001043|Dissen am Teutoburger Wald|49201
03-001044|Eggermühlen|49577
03-001045|Fürstenau|49584
03-001046|Gehrde|49596
03-001047|Georgsmarienhütte|49124
03-001048|Hagen am Teutoburger Wald|49170
03-001049|Hasbergen|49205
03-001050|Hilter am Teutoburger Wald|49176
03-001051|Kettenkamp|49577
03-001052|Melle|49326
03-001053|Menslage|49637
03-001054|Merzen|49586
03-001055|Neuenkirchen|49586
03-001056|Nortrup|49638
03-001057|Ostercappeln|49179
03-001058|Quakenbrück|49610
03-001059|Rieste|49597
03-001060|Voltlage|49599
03-001061|Wallenhorst|49134
03-001062|Glandorf|49219
03-001063|Bakum|49456
03-001064|Damme|49401
03-001065|Dinklage|49413
03-001066|Goldenstedt|49424
03-001067|Holdorf|49451
03-001068|Lohne (Oldenburg)|49393
03-001069|Neuenkirchen-Vörden|49434
03-001070|Steinfeld (Oldenburg)|49439
03-001071|Vechta|49377
03-001072|Visbek|49429
03-001073|Berne|27804
03-001074|Brake (Unterweser)|26919
03-001075|Butjadingen|26969
03-001076|Elsfleth|26931
03-001077|Jade|26349
03-001078|Lemwerder|27809
03-001079|Nordenham|26954
03-001080|Ovelgönne|26939
03-001081|Stadland|26935
03-001082|Blomberg|26487
03-001083|Dunum|26427
03-001084|Esens|26427
03-001085|Eversmeer|26556
03-001086|Friedeburg|26446
03-001087|Holtgast|26427
03-001088|Langeoog|26465
03-001089|Langeoog|26465
03-001090|Moorweg|26427
03-001091|Nenndorf|26556
03-001092|Neuharlingersiel|26427
03-001093|Neuschoo|26487
03-001094|Ochtersum|26489
03-001095|Schweindorf|26556
03-001096|Spiekeroog|26474
03-001097|Spiekeroog|26474
03-001098|Stedesdorf|26427
03-001099|Utarp|26556
03-001100|Werdum|26427
03-001101|Westerholt|26556
03-001102|Wittmund|26409
03-001103|Wittmund|26409
04-000001|Bremerhaven|27568
04-000002|Bremen|28195
04-000003|Bremen|28197
04-000004|Bremen|28199
04-000005|Bremen|28201
04-000006|Bremen|28203
04-000007|Bremen|28205
04-000008|Bremen|28207
04-000009|Bremen|28209
04-000010|Bremen|28211
04-000011|Bremen|28213
04-000012|Bremen|28215
04-000013|Bremen|28217
04-000014|Bremen|28219
04-000015|Bremen|28237
04-000016|Bremen|28239
04-000017|Bremen|28259
04-000018|Bremen|28277
04-000019|Bremen|28279
04-000020|Bremen|28307
04-000021|Bremen|28309
04-000022|Bremen|28325
04-000023|Bremen|28327
04-000024|Bremen|28329
04-000025|Bremen|28355
04-000026|Bremen|28357
04-000027|Bremen|28359
04-000028|Bremen|28717
04-000029|Bremen|28719
04-000030|Bremen|28755
04-000031|Bremen|28755
04-000032|Bremen|28757
04-000033|Bremen|28759
04-000034|Bremen|28777
04-000035|Bremen|28779
04-000036|Bremen|28790
04-000037|Bremen|28876
04-000038|Bremerhaven|26954
04-000039|Bremerhaven|27570
04-000040|Bremerhaven|27572
04-000041|Bremerhaven|27574
04-000042|Bremerhaven|27576
04-000043|Bremerhaven|27578
04-000044|Bremerhaven|27578
04-000045|Bremerhaven|27580
05-000001|Düsseldorf|40210
05-000002|Düsseldorf|40211
05-000003|Düsseldorf|40213
05-000004|Düsseldorf|40215
05-000005|Düsseldorf|40217
05-000006|Düsseldorf|40219
05-000007|Düsseldorf|40221
05-000008|Düsseldorf|40223
05-000009|Düsseldorf|40225
05-000010|Düsseldorf|40227
05-000011|Düsseldorf|40229
05-000012|Düsseldorf|40231
05-000013|Düsseldorf|40233
05-000014|Düsseldorf|40235
05-000015|Düsseldorf|40237
05-000016|Düsseldorf|40239
05-000017|Düsseldorf|40468
05-000018|Düsseldorf|40470
05-000019|Düsseldorf|40472
05-000020|Düsseldorf|40474
05-000021|Düsseldorf|40476
05-000022|Düsseldorf|40477
05-000023|Düsseldorf|40479
05-000024|Düsseldorf|40489
05-000025|Düsseldorf|40545
05-000026|Düsseldorf|40547
05-000027|Düsseldorf|40549
05-000028|Düsseldorf|40589
05-000029|Düsseldorf|40591
05-000030|Düsseldorf|40593
05-000031|Düsseldorf|40595
05-000032|Düsseldorf|40597
05-000033|Düsseldorf|40599
05-000034|Düsseldorf|40625
05-000035|Düsseldorf|40627
05-000036|Düsseldorf|40629
05-000037|Duisburg|47051
05-000038|Duisburg|47053
05-000039|Duisburg|47055
05-000040|Duisburg|47057
05-000041|Duisburg|47058
05-000042|Duisburg|47059
05-000043|Duisburg|47119
05-000044|Duisburg|47137
05-000045|Duisburg|47138
05-000046|Duisburg|47139
05-000047|Duisburg|47166
05-000048|Duisburg|47167
05-000049|Duisburg|47169
05-000050|Duisburg|47178
05-000051|Duisburg|47179
05-000052|Duisburg|47198
05-000053|Duisburg|47199
05-000054|Duisburg|47226
05-000055|Duisburg|47228
05-000056|Duisburg|47229
05-000057|Duisburg|47239
05-000058|Duisburg|47249
05-000059|Duisburg|47259
05-000060|Duisburg|47269
05-000061|Duisburg|47279
05-000062|Essen|45127
05-000063|Essen|45128
05-000064|Essen|45130
05-000065|Essen|45131
05-000066|Essen|45133
05-000067|Essen|45134
05-000068|Essen|45136
05-000069|Essen|45138
05-000070|Essen|45139
05-000071|Essen|45141
05-000072|Essen|45143
05-000073|Essen|45144
05-000074|Essen|45145
05-000075|Essen|45147
05-000076|Essen|45149
05-000077|Essen|45219
05-000078|Essen|45239
05-000079|Essen|45257
05-000080|Essen|45259
05-000081|Essen|45276
05-000082|Essen|45277
05-000083|Essen|45279
05-000084|Essen|45289
05-000085|Essen|45307
05-000086|Essen|45309
05-000087|Essen|45326
05-000088|Essen|45327
05-000089|Essen|45329
05-000090|Essen|45355
05-000091|Essen|45356
05-000092|Essen|45357
05-000093|Essen|45359
05-000094|Krefeld|47798
05-000095|Krefeld|47799
05-000096|Krefeld|47800
05-000097|Krefeld|47802
05-000098|Krefeld|47803
05-000099|Krefeld|47804
05-000100|Krefeld|47805
05-000101|Krefeld|47807
05-000102|Krefeld|47809
05-000103|Krefeld|47829
05-000104|Krefeld|47839
05-000105|Mönchengladbach|41061
05-000106|Mönchengladbach|41063
05-000107|Mönchengladbach|41065
05-000108|Mönchengladbach|41066
05-000109|Mönchengladbach|41068
05-000110|Mönchengladbach|41069
05-000111|Mönchengladbach|41169
05-000112|Mönchengladbach|41179
05-000113|Mönchengladbach|41189
05-000114|Mönchengladbach|41199
05-000115|Mönchengladbach|41236
05-000116|Mönchengladbach|41238
05-000117|Mönchengladbach|41239
05-000118|Mülheim an der Ruhr|45468
05-000119|Mülheim an der Ruhr|45470
05-000120|Mülheim an der Ruhr|45472
05-000121|Mülheim an der Ruhr|45473
05-000122|Mülheim an der Ruhr|45475
05-000123|Mülheim an der Ruhr|45476
05-000124|Mülheim an der Ruhr|45478
05-000125|Mülheim an der Ruhr|45479
05-000126|Mülheim an der Ruhr|45481
05-000127|Oberhausen|46045
05-000128|Oberhausen|46047
05-000129|Oberhausen|46049
05-000130|Oberhausen|46117
05-000131|Oberhausen|46119
05-000132|Oberhausen|46145
05-000133|Oberhausen|46147
05-000134|Oberhausen|46149
05-000135|Remscheid|42853
05-000136|Remscheid|42855
05-000137|Remscheid|42857
05-000138|Remscheid|42859
05-000139|Remscheid|42897
05-000140|Remscheid|42899
05-000141|Solingen|42651
05-000142|Solingen|42653
05-000143|Solingen|42655
05-000144|Solingen|42657
05-000145|Solingen|42659
05-000146|Solingen|42697
05-000147|Solingen|42699
05-000148|Solingen|42719
05-000149|Wuppertal|42103
05-000150|Wuppertal|42105
05-000151|Wuppertal|42107
05-000152|Wuppertal|42109
05-000153|Wuppertal|42111
05-000154|Wuppertal|42113
05-000155|Wuppertal|42115
05-000156|Wuppertal|42117
05-000157|Wuppertal|42119
05-000158|Wuppertal|42275
05-000159|Wuppertal|42277
05-000160|Wuppertal|42279
05-000161|Wuppertal|42281
05-000162|Wuppertal|42283
05-000163|Wuppertal|42285
05-000164|Wuppertal|42287
05-000165|Wuppertal|42289
05-000166|Wuppertal|42327
05-000167|Wuppertal|42329
05-000168|Wuppertal|42349
05-000169|Wuppertal|42369
05-000170|Wuppertal|42389
05-000171|Wuppertal|42399
05-000172|Bedburg-Hau|47551
05-000173|Emmerich am Rhein|46446
05-000174|Geldern|47608
05-000175|Goch|47574
05-000176|Issum|47661
05-000177|Kalkar|47546
05-000178|Kerken|47647
05-000179|Kevelaer|47626
05-000180|Kleve|47533
05-000181|Kranenburg|47559
05-000182|Rees|46459
05-000183|Rheurdt|47509
05-000184|Straelen|47638
05-000185|Uedem|47589
05-000186|Wachtendonk|47669
05-000187|Weeze|47652
05-000188|Erkrath|40699
05-000189|Haan|42781
05-000190|Heiligenhaus|42579
05-000191|Hilden|40721
05-000192|Hilden|40723
05-000193|Hilden|40724
05-000194|Langenfeld (Rheinland)|40764
05-000195|Langenfeld (Rheinland)|40789
05-000196|Mettmann|40822
05-000197|Langenfeld (Rheinland)|40789
05-000198|Monheim am Rhein|40789
05-000199|Ratingen|40878
05-000200|Ratingen|40880
05-000201|Ratingen|40882
05-000202|Ratingen|40883
05-000203|Ratingen|40885
05-000204|Ratingen|42579
05-000205|Velbert|42549
05-000206|Velbert|42551
05-000207|Velbert|42553
05-000208|Velbert|42555
05-000209|Wülfrath|42489
05-000210|Dormagen|41539
05-000211|Dormagen|41540
05-000212|Dormagen|41541
05-000213|Dormagen|41542
05-000214|Grevenbroich|41515
05-000215|Grevenbroich|41516
05-000216|Grevenbroich|41517
05-000217|Jüchen|41363
05-000218|Kaarst|41564
05-000219|Korschenbroich|41352
05-000220|Meerbusch|40667
05-000221|Meerbusch|40668
05-000222|Meerbusch|40670
05-000223|Neuss|41460
05-000224|Neuss|41462
05-000225|Neuss|41464
05-000226|Neuss|41466
05-000227|Neuss|41468
05-000228|Neuss|41469
05-000229|Neuss|41470
05-000230|Neuss|41472
05-000231|Rommerskirchen|41569
05-000232|Brüggen|41379
05-000233|Grefrath|47929
05-000234|Kempen|47906
05-000235|Nettetal|41334
05-000236|Viersen|41334
05-000237|Niederkrüchten|41372
05-000238|Schwalmtal|41366
05-000239|Tönisvorst|47918
05-000240|Viersen|41747
05-000241|Viersen|41748
05-000242|Viersen|41749
05-000243|Viersen|41751
05-000244|Willich|47877
05-000245|Alpen|46519
05-000246|Dinslaken|46535
05-000247|Dinslaken|46537
05-000248|Dinslaken|46539
05-000249|Hamminkeln|46499
05-000250|Hünxe|46569
05-000251|Kamp-Lintfort|47475
05-000252|Moers|47441
05-000253|Moers|47443
05-000254|Moers|47445
05-000255|Moers|47447
05-000256|Neukirchen-Vluyn|47506
05-000257|Rheinberg|47495
05-000258|Schermbeck|46514
05-000259|Sonsbeck|47665
05-000260|Voerde (Niederrhein)|46562
05-000261|Wesel|46483
05-000262|Wesel|46485
05-000263|Wesel|46487
05-000264|Xanten|46509
05-000265|Bonn|53111
05-000266|Bonn|53113
05-000267|Bonn|53115
05-000268|Bonn|53117
05-000269|Bonn|53119
05-000270|Bonn|53121
05-000271|Bonn|53123
05-000272|Bonn|53125
05-000273|Bonn|53127
05-000274|Bonn|53129
05-000275|Bonn|53173
05-000276|Bonn|53175
05-000277|Bonn|53177
05-000278|Bonn|53179
05-000279|Bonn|53225
05-000280|Bonn|53227
05-000281|Bonn|53229
05-000282|Bonn|53639
05-000283|Köln|50667
05-000284|Köln|50668
05-000285|Köln|50670
05-000286|Köln|50672
05-000287|Köln|50674
05-000288|Köln|50676
05-000289|Köln|50677
05-000290|Köln|50678
05-000291|Köln|50679
05-000292|Köln|50733
05-000293|Köln|50735
05-000294|Köln|50737
05-000295|Köln|50739
05-000296|Köln|50765
05-000297|Köln|50767
05-000298|Köln|50769
05-000299|Köln|50823
05-000300|Köln|50825
05-000301|Köln|50827
05-000302|Köln|50829
05-000303|Köln|50858
05-000304|Köln|50859
05-000305|Köln|50931
05-000306|Köln|50933
05-000307|Köln|50935
05-000308|Köln|50937
05-000309|Köln|50939
05-000310|Köln|50968
05-000311|Köln|50969
05-000312|Köln|50996
05-000313|Köln|50997
05-000314|Köln|50999
05-000315|Köln|51061
05-000316|Köln|51063
05-000317|Köln|51065
05-000318|Köln|51067
05-000319|Köln|51069
05-000320|Köln|51103
05-000321|Köln|51105
05-000322|Köln|51107
05-000323|Köln|51109
05-000324|Köln|51143
05-000325|Köln|51145
05-000326|Köln|51147
05-000327|Köln|51149
05-000328|Leverkusen|51371
05-000329|Leverkusen|51373
05-000330|Leverkusen|51375
05-000331|Leverkusen|51377
05-000332|Leverkusen|51379
05-000333|Leverkusen|51381
05-000334|Aachen|52062
05-000335|Aachen|52064
05-000336|Aachen|52066
05-000337|Aachen|52068
05-000338|Aachen|52070
05-000339|Aachen|52072
05-000340|Aachen|52074
05-000341|Aachen|52076
05-000342|Aachen|52078
05-000343|Aachen|52080
05-000344|Aachen|52146
05-000345|Aachen|52159
05-000346|Alsdorf|52477
05-000347|Baesweiler|52499
05-000348|Eschweiler|52249
05-000349|Eschweiler|52457
05-000350|Herzogenrath|52134
05-000351|Monschau|52156
05-000352|Roetgen|52159
05-000353|Simmerath|52152
05-000354|Stolberg (Rhld.)|52222
05-000355|Stolberg (Rhld.)|52223
05-000356|Stolberg (Rhld.)|52224
05-000357|Würselen|52146
05-000358|Aachen|52146
05-000359|Aldenhoven|52457
05-000360|Düren|52349
05-000361|Düren|52351
05-000362|Düren|52353
05-000363|Düren|52355
05-000364|Heimbach|52396
05-000365|Hürtgenwald|52393
05-000366|Inden|52459
05-000367|Jülich|52428
05-000368|Kreuzau|52372
05-000369|Langerwehe|52379
05-000370|Linnich|52441
05-000371|Merzenich|52399
05-000372|Nideggen|52385
05-000373|Niederzier|52382
05-000374|Nörvenich|52388
05-000375|Titz|52445
05-000376|Vettweiß|52391
05-000377|Bedburg|50181
05-000378|Bergheim|50126
05-000379|Bergheim|50127
05-000380|Bergheim|50129
05-000381|Bergheim|50189
05-000382|Brühl|50321
05-000383|Elsdorf|50189
05-000384|Erftstadt|50374
05-000385|Frechen|50226
05-000386|Hürth|50354
05-000387|Kerpen|50169
05-000388|Kerpen|50170
05-000389|Kerpen|50170
05-000390|Kerpen|50171
05-000391|Pulheim|50259
05-000392|Wesseling|50389
05-000393|Bad Münstereifel|53902
05-000394|Blankenheim|53945
05-000395|Dahlem|53949
05-000396|Euskirchen|53879
05-000397|Euskirchen|53881
05-000398|Hellenthal|53940
05-000399|Kall|53925
05-000400|Mechernich|53894
05-000401|Nettersheim|53947
05-000402|Schleiden|53937
05-000403|Weilerswist|53919
05-000404|Zülpich|53909
05-000405|Erkelenz|41812
05-000406|Gangelt|52538
05-000407|Geilenkirchen|52511
05-000408|Heinsberg|52525
05-000409|Hückelhoven|41836
05-000410|Selfkant|52538
05-000411|Übach-Palenberg|52531
05-000412|Waldfeucht|52525
05-000413|Wassenberg|41849
05-000414|Wegberg|41844
05-000415|Bergneustadt|51702
05-000416|Engelskirchen|51766
05-000417|Gummersbach|51643
05-000418|Gummersbach|51645
05-000419|Gummersbach|51647
05-000420|Hückeswagen|42499
05-000421|Lindlar|51789
05-000422|Marienheide|51709
05-000423|Morsbach|51597
05-000424|Nümbrecht|51588
05-000425|Radevormwald|42477
05-000426|Reichshof|51580
05-000427|Waldbröl|51545
05-000428|Wiehl|51674
05-000429|Wipperfürth|51688
05-000430|Bergisch Gladbach|51427
05-000431|Bergisch Gladbach|51429
05-000432|Bergisch Gladbach|51465
05-000433|Bergisch Gladbach|51467
05-000434|Bergisch Gladbach|51469
05-000435|Burscheid|51399
05-000436|Kürten|51515
05-000437|Leichlingen (Rheinland)|42799
05-000438|Odenthal|51519
05-000439|Overath|51491
05-000440|Rösrath|51503
05-000441|Wermelskirchen|42929
05-000442|Alfter|53347
05-000443|Bad Honnef|53604
05-000444|Bornheim|53332
05-000445|Eitorf|53783
05-000446|Hennef (Sieg)|53773
05-000447|Königswinter|53639
05-000448|Lohmar|53797
05-000449|Meckenheim|53340
05-000450|Much|53804
05-000451|Neunkirchen-Seelscheid|53819
05-000452|Niederkassel|53859
05-000453|Rheinbach|53359
05-000454|Ruppichteroth|53809
05-000455|Sankt Augustin|53757
05-000456|Siegburg|53721
05-000457|Swisttal|53913
05-000458|Troisdorf|53840
05-000459|Troisdorf|53842
05-000460|Troisdorf|53844
05-000461|Wachtberg|53343
05-000462|Windeck|51570
05-000463|Bottrop|46236
05-000464|Bottrop|46238
05-000465|Bottrop|46240
05-000466|Bottrop|46242
05-000467|Bottrop|46244
05-000468|Gelsenkirchen|45879
05-000469|Gelsenkirchen|45881
05-000470|Gelsenkirchen|45883
05-000471|Gelsenkirchen|45884
05-000472|Gelsenkirchen|45886
05-000473|Gelsenkirchen|45888
05-000474|Gelsenkirchen|45889
05-000475|Gelsenkirchen|45891
05-000476|Gelsenkirchen|45892
05-000477|Gelsenkirchen|45894
05-000478|Gelsenkirchen|45896
05-000479|Gelsenkirchen|45897
05-000480|Gelsenkirchen|45899
05-000481|Münster|48143
05-000482|Münster|48145
05-000483|Münster|48147
05-000484|Münster|48149
05-000485|Münster|48151
05-000486|Münster|48153
05-000487|Münster|48155
05-000488|Münster|48157
05-000489|Münster|48159
05-000490|Münster|48161
05-000491|Münster|48163
05-000492|Münster|48165
05-000493|Münster|48167
05-000494|Münster|48291
05-000495|Ahaus|48683
05-000496|Bocholt|46395
05-000497|Bocholt|46397
05-000498|Bocholt|46399
05-000499|Borken|46325
05-000500|Gescher|48712
05-000501|Gronau (Westf.)|48599
05-000502|Heek|48619
05-000503|Heiden|46359
05-000504|Isselburg|46419
05-000505|Legden|48739
05-000506|Raesfeld|46348
05-000507|Reken|48734
05-000508|Rhede|46414
05-000509|Schöppingen|48624
05-000510|Stadtlohn|48703
05-000511|Südlohn|46354
05-000512|Velen|46342
05-000513|Vreden|48691
05-000514|Ascheberg|59387
05-000515|Billerbeck|48727
05-000516|Coesfeld|48653
05-000517|Dülmen|48249
05-000518|Havixbeck|48329
05-000519|Lüdinghausen|59348
05-000520|Nordkirchen|59394
05-000521|Nottuln|48301
05-000522|Olfen|59399
05-000523|Rosendahl|48720
05-000524|Senden|48308
05-000525|Castrop-Rauxel|44575
05-000526|Castrop-Rauxel|44577
05-000527|Castrop-Rauxel|44577
05-000528|Castrop-Rauxel|44579
05-000529|Castrop-Rauxel|44581
05-000530|Datteln|45711
05-000531|Dorsten|46282
05-000532|Dorsten|46284
05-000533|Dorsten|46286
05-000534|Gladbeck|45964
05-000535|Gladbeck|45966
05-000536|Gladbeck|45968
05-000537|Haltern am See|45721
05-000538|Herten|45699
05-000539|Herten|45701
05-000540|Marl|45768
05-000541|Marl|45770
05-000542|Marl|45772
05-000543|Oer-Erkenschwick|45739
05-000544|Recklinghausen|45657
05-000545|Recklinghausen|45659
05-000546|Recklinghausen|45661
05-000547|Recklinghausen|45663
05-000548|Recklinghausen|45665
05-000549|Waltrop|45731
05-000550|Altenberge|48341
05-000551|Emsdetten|48282
05-000552|Greven|48268
05-000553|Hörstel|48477
05-000554|Hopsten|48496
05-000555|Horstmar|48612
05-000556|Ibbenbüren|49477
05-000557|Ibbenbüren|49479
05-000558|Ladbergen|49549
05-000559|Laer|48366
05-000560|Lengerich|49525
05-000561|Lienen|49536
05-000562|Lotte|49504
05-000563|Metelen|48629
05-000564|Mettingen|49497
05-000565|Neuenkirchen|48485
05-000566|Nordwalde|48356
05-000567|Ochtrup|48607
05-000568|Recke|49509
05-000569|Rheine|48429
05-000570|Rheine|48431
05-000571|Rheine|48432
05-000572|Saerbeck|48369
05-000573|Steinfurt|48565
05-000574|Tecklenburg|49545
05-000575|Westerkappeln|49492
05-000576|Wettringen|48493
05-000577|Ahlen|59227
05-000578|Ahlen|59229
05-000579|Beckum|59269
05-000580|Beelen|48361
05-000581|Drensteinfurt|48317
05-000582|Ennigerloh|59320
05-000583|Everswinkel|48351
05-000584|Oelde|59302
05-000585|Ostbevern|48346
05-000586|Sassenberg|48336
05-000587|Sendenhorst|48324
05-000588|Telgte|48291
05-000589|Wadersloh|59329
05-000590|Warendorf|48231
05-000591|Bielefeld|33602
05-000592|Bielefeld|33604
05-000593|Bielefeld|33605
05-000594|Bielefeld|33607
05-000595|Bielefeld|33609
05-000596|Bielefeld|33611
05-000597|Bielefeld|33613
05-000598|Bielefeld|33615
05-000599|Bielefeld|33617
05-000600|Bielefeld|33619
05-000601|Bielefeld|33647
05-000602|Bielefeld|33649
05-000603|Bielefeld|33659
05-000604|Bielefeld|33689
05-000605|Bielefeld|33699
05-000606|Bielefeld|33719
05-000607|Bielefeld|33729
05-000608|Bielefeld|33739
05-000609|Borgholzhausen|33829
05-000610|Gütersloh|33330
05-000611|Gütersloh|33332
05-000612|Gütersloh|33334
05-000613|Gütersloh|33335
05-000614|Halle (Westf.)|33790
05-000615|Harsewinkel|33428
05-000616|Herzebrock-Clarholz|33442
05-000617|Langenberg|33449
05-000618|Rheda-Wiedenbrück|33378
05-000619|Rietberg|33397
05-000620|Schloß Holte-Stukenbrock|33758
05-000621|Steinhagen|33803
05-000622|Verl|33415
05-000623|Versmold|33775
05-000624|Werther (Westf.)|33824
05-000625|Bünde|32257
05-000626|Enger|32130
05-000627|Herford|32049
05-000628|Herford|32051
05-000629|Herford|32052
05-000630|Hiddenhausen|32120
05-000631|Kirchlengern|32278
05-000632|Löhne|32584
05-000633|Rödinghausen|32289
05-000634|Spenge|32139
05-000635|Vlotho|32602
05-000636|Bad Driburg|33014
05-000637|Beverungen|37688
05-000638|Borgentreich|34434
05-000639|Brakel|33034
05-000640|Höxter|37671
05-000641|Marienmünster|37696
05-000642|Nieheim|33039
05-000643|Steinheim|32839
05-000644|Warburg|34414
05-000645|Willebadessen|34439
05-000646|Augustdorf|32832
05-000647|Bad Salzuflen|32105
05-000648|Bad Salzuflen|32107
05-000649|Bad Salzuflen|32108
05-000650|Barntrup|32683
05-000651|Blomberg|32825
05-000652|Detmold|32756
05-000653|Detmold|32758
05-000654|Detmold|32760
05-000655|Dörentrup|32694
05-000656|Extertal|32699
05-000657|Horn-Bad Meinberg|32805
05-000658|Kalletal|32689
05-000659|Lage|32791
05-000660|Lemgo|32657
05-000661|Leopoldshöhe|33818
05-000662|Lügde|32676
05-000663|Oerlinghausen|33813
05-000664|Schieder-Schwalenberg|32816
05-000665|Schlangen|33189
05-000666|Bad Oeynhausen|32549
05-000667|Espelkamp|32339
05-000668|Hille|32479
05-000669|Hüllhorst|32609
05-000670|Lübbecke|32312
05-000671|Minden|32423
05-000672|Minden|32425
05-000673|Minden|32427
05-000674|Minden|32429
05-000675|Petershagen|32469
05-000676|Porta Westfalica|32457
05-000677|Preußisch Oldendorf|32361
05-000678|Rahden|31603
05-000679|Stemwede|49448
05-000680|Altenbeken|33184
05-000681|Bad Lippspringe|33175
05-000682|Borchen|33178
05-000683|Büren|33142
05-000684|Delbrück|33129
05-000685|Hövelhof|33161
05-000686|Lichtenau|33165
05-000687|Paderborn|33098
05-000688|Paderborn|33100
05-000689|Paderborn|33102
05-000690|Paderborn|33104
05-000691|Paderborn|33106
05-000692|Salzkotten|33154
05-000693|Bad Wünnenberg|33181
05-000694|Bochum|44787
05-000695|Bochum|44789
05-000696|Bochum|44791
05-000697|Bochum|44793
05-000698|Bochum|44795
05-000699|Bochum|44797
05-000700|Bochum|44799
05-000701|Bochum|44801
05-000702|Bochum|44803
05-000703|Bochum|44805
05-000704|Bochum|44807
05-000705|Bochum|44809
05-000706|Bochum|44866
05-000707|Bochum|44867
05-000708|Bochum|44869
05-000709|Bochum|44879
05-000710|Bochum|44892
05-000711|Bochum|44894
05-000712|Dortmund|44135
05-000713|Dortmund|44137
05-000714|Dortmund|44139
05-000715|Dortmund|44141
05-000716|Dortmund|44143
05-000717|Dortmund|44145
05-000718|Dortmund|44147
05-000719|Dortmund|44149
05-000720|Dortmund|44225
05-000721|Dortmund|44227
05-000722|Dortmund|44229
05-000723|Dortmund|44263
05-000724|Dortmund|44265
05-000725|Dortmund|44267
05-000726|Dortmund|44269
05-000727|Dortmund|44287
05-000728|Dortmund|44289
05-000729|Dortmund|44309
05-000730|Dortmund|44319
05-000731|Dortmund|44328
05-000732|Dortmund|44329
05-000733|Dortmund|44339
05-000734|Dortmund|44357
05-000735|Dortmund|44359
05-000736|Dortmund|44369
05-000737|Dortmund|44379
05-000738|Dortmund|44388
05-000739|Hagen|58089
05-000740|Hagen|58091
05-000741|Hagen|58093
05-000742|Hagen|58095
05-000743|Hagen|58095
05-000744|Hagen|58097
05-000745|Hagen|58099
05-000746|Hagen|58099
05-000747|Hagen|58119
05-000748|Hagen|58135
05-000749|Hamm|59063
05-000750|Hamm|59065
05-000751|Hamm|59067
05-000752|Hamm|59069
05-000753|Hamm|59071
05-000754|Hamm|59073
05-000755|Hamm|59075
05-000756|Hamm|59077
05-000757|Hamm|59192
05-000758|Hamm|59514
05-000759|Herne|44623
05-000760|Herne|44625
05-000761|Herne|44627
05-000762|Herne|44628
05-000763|Herne|44629
05-000764|Herne|44649
05-000765|Herne|44651
05-000766|Herne|44652
05-000767|Herne|44653
05-000768|Breckerfeld|58339
05-000769|Ennepetal|58256
05-000770|Gevelsberg|58285
05-000771|Hattingen|45525
05-000772|Hattingen|45527
05-000773|Hattingen|45529
05-000774|Herdecke|58313
05-000775|Schwelm|58332
05-000776|Sprockhövel|45549
05-000777|Wetter (Ruhr)|58300
05-000778|Witten|58452
05-000779|Witten|58453
05-000780|Witten|58454
05-000781|Witten|58455
05-000782|Witten|58456
05-000783|Arnsberg|59755
05-000784|Arnsberg|59757
05-000785|Arnsberg|59759
05-000786|Arnsberg|59821
05-000787|Arnsberg|59823
05-000788|Bestwig|59909
05-000789|Brilon|59929
05-000790|Eslohe (Sauerland)|59889
05-000791|Hallenberg|59969
05-000792|Marsberg|34431
05-000793|Medebach|59964
05-000794|Meschede|59872
05-000795|Olsberg|59939
05-000796|Schmallenberg|57392
05-000797|Sundern (Sauerland)|59846
05-000798|Winterberg|59955
05-000799|Altena|58762
05-000800|Balve|58802
05-000801|Halver|58553
05-000802|Hemer|58675
05-000803|Herscheid|58849
05-000804|Iserlohn|58636
05-000805|Iserlohn|58638
05-000806|Iserlohn|58640
05-000807|Iserlohn|58642
05-000808|Iserlohn|58644
05-000809|Kierspe|58566
05-000810|Lüdenscheid|58507
05-000811|Lüdenscheid|58509
05-000812|Lüdenscheid|58511
05-000813|Lüdenscheid|58513
05-000814|Lüdenscheid|58515
05-000815|Meinerzhagen|58540
05-000816|Menden (Sauerland)|58706
05-000817|Menden (Sauerland)|58708
05-000818|Menden (Sauerland)|58710
05-000819|Fröndenberg/Ruhr|58730
05-000820|Nachrodt-Wiblingwerde|58769
05-000821|Neuenrade|58809
05-000822|Plettenberg|58840
05-000823|Schalksmühle|58579
05-000824|Werdohl|58791
05-000825|Attendorn|57439
05-000826|Drolshagen|57489
05-000827|Finnentrop|57413
05-000828|Kirchhundem|57399
05-000829|Lennestadt|57368
05-000830|Olpe|57462
05-000831|Wenden|57482
05-000832|Bad Berleburg|57319
05-000833|Burbach|57299
05-000834|Erndtebrück|57339
05-000835|Freudenberg|57258
05-000836|Hilchenbach|57271
05-000837|Kreuztal|57223
05-000838|Bad Laasphe|57334
05-000839|Netphen|57250
05-000840|Neunkirchen|57290
05-000841|Siegen|57072
05-000842|Siegen|57074
05-000843|Siegen|57076
05-000844|Siegen|57078
05-000845|Siegen|57080
05-000846|Wilnsdorf|57234
05-000847|Anröchte|59609
05-000848|Bad Sassendorf|59505
05-000849|Ense|59469
05-000850|Erwitte|59597
05-000851|Geseke|59590
05-000852|Lippetal|59510
05-000853|Lippstadt|59555
05-000854|Lippstadt|59556
05-000855|Lippstadt|59557
05-000856|Lippstadt|59558
05-000857|Möhnesee|59519
05-000858|Rüthen|59602
05-000859|Soest|59494
05-000860|Warstein|59581
05-000861|Welver|59514
05-000862|Werl|59457
05-000863|Wickede (Ruhr)|58739
05-000864|Bergkamen|59192
05-000865|Bönen|59199
05-000866|Fröndenberg/Ruhr|58730
05-000867|Holzwickede|59439
05-000868|Kamen|59174
05-000869|Lünen|44532
05-000870|Lünen|44534
05-000871|Lünen|44536
05-000872|Schwerte|58239
05-000873|Selm|59379
05-000874|Unna|59423
05-000875|Unna|59425
05-000876|Unna|59427
05-000877|Werne|59368
06-000001|Darmstadt|64283
06-000002|Darmstadt|64285
06-000003|Darmstadt|64287
06-000004|Darmstadt|64289
06-000005|Darmstadt|64291
06-000006|Darmstadt|64293
06-000007|Darmstadt|64295
06-000008|Darmstadt|64297
06-000009|Darmstadt|64347
06-000010|Frankfurt am Main|60311
06-000011|Frankfurt am Main|60313
06-000012|Frankfurt am Main|60314
06-000013|Frankfurt am Main|60316
06-000014|Frankfurt am Main|60318
06-000015|Frankfurt am Main|60320
06-000016|Frankfurt am Main|60322
06-000017|Frankfurt am Main|60323
06-000018|Frankfurt am Main|60325
06-000019|Frankfurt am Main|60326
06-000020|Frankfurt am Main|60327
06-000021|Frankfurt am Main|60329
06-000022|Frankfurt am Main|60385
06-000023|Frankfurt am Main|60386
06-000024|Frankfurt am Main|60388
06-000025|Frankfurt am Main|60389
06-000026|Frankfurt am Main|60431
06-000027|Frankfurt am Main|60433
06-000028|Frankfurt am Main|60435
06-000029|Frankfurt am Main|60437
06-000030|Frankfurt am Main|60438
06-000031|Frankfurt am Main|60439
06-000032|Frankfurt am Main|60486
06-000033|Frankfurt am Main|60487
06-000034|Frankfurt am Main|60488
06-000035|Frankfurt am Main|60489
06-000036|Frankfurt am Main|60528
06-000037|Frankfurt am Main|60529
06-000038|Frankfurt am Main|60549
06-000039|Frankfurt am Main|60594
06-000040|Frankfurt am Main|60596
06-000041|Frankfurt am Main|60598
06-000042|Frankfurt am Main|60599
06-000043|Frankfurt am Main|65929
06-000044|Frankfurt am Main|65931
06-000045|Frankfurt am Main|65933
06-000046|Frankfurt am Main|65934
06-000047|Frankfurt am Main|65936
06-000048|Offenbach am Main|63065
06-000049|Offenbach am Main|63067
06-000050|Offenbach am Main|63069
06-000051|Offenbach am Main|63071
06-000052|Offenbach am Main|63073
06-000053|Offenbach am Main|63075
06-000054|Wiesbaden|55246
06-000055|Wiesbaden|55252
06-000056|Wiesbaden|65183
06-000057|Wiesbaden|65185
06-000058|Wiesbaden|65187
06-000059|Wiesbaden|65189
06-000060|Wiesbaden|65191
06-000061|Wiesbaden|65193
06-000062|Wiesbaden|65195
06-000063|Wiesbaden|65197
06-000064|Wiesbaden|65199
06-000065|Wiesbaden|65201
06-000066|Wiesbaden|65203
06-000067|Wiesbaden|65205
06-000068|Wiesbaden|65207
06-000069|Abtsteinach|69518
06-000070|Bensheim|64625
06-000071|Biblis|68647
06-000072|Birkenau|69488
06-000073|Lampertheim|68623
06-000074|Bürstadt|68642
06-000075|Einhausen|64683
06-000076|Fürth|64658
06-000077|Gorxheimertal|69517
06-000078|Grasellenbach|64689
06-000079|Groß-Rohrheim|68649
06-000080|Heppenheim (Bergstraße)|64646
06-000081|Hirschhorn (Neckar)|69434
06-000082|Lautertal (Odenwald)|64686
06-000083|Lindenfels|64678
06-000084|Lorsch|64653
06-000085|Mörlenbach|69509
06-000086|Neckarsteinach|69239
06-000087|Rimbach|64668
06-000088|Viernheim|68519
06-000089|Wald-Michelbach|69483
06-000090|Zwingenberg|64673
06-000091|Michelbuch|69239
06-000092|Alsbach-Hähnlein|64665
06-000093|Babenhausen|64832
06-000094|Bickenbach|64404
06-000095|Dieburg|64807
06-000096|Eppertshausen|64859
06-000097|Erzhausen|64390
06-000098|Fischbachtal|64405
06-000099|Griesheim|64347
06-000100|Groß-Bieberau|64401
06-000101|Groß-Umstadt|64823
06-000102|Groß-Zimmern|64846
06-000103|Messel|64409
06-000104|Modautal|64397
06-000105|Mühltal|64367
06-000106|Münster (Hessen)|64839
06-000107|Ober-Ramstadt|64372
06-000108|Otzberg|64853
06-000109|Pfungstadt|64319
06-000110|Reinheim|64354
06-000111|Roßdorf|64380
06-000112|Schaafheim|64850
06-000113|Seeheim-Jugenheim|64342
06-000114|Weiterstadt|64331
06-000115|Biebesheim am Rhein|64584
06-000116|Bischofsheim|65474
06-000117|Büttelborn|64572
06-000118|Gernsheim|64579
06-000119|Ginsheim-Gustavsburg|65462
06-000120|Groß-Gerau|64521
06-000121|Kelsterbach|65451
06-000122|Mörfelden-Walldorf|64546
06-000123|Nauheim|64569
06-000124|Raunheim|65479
06-000125|Riedstadt|64560
06-000126|Rüsselsheim am Main|65428
06-000127|Stockstadt am Rhein|64589
06-000128|Trebur|65468
06-000129|Bad Homburg v. d. Höhe|61348
06-000130|Bad Homburg v. d. Höhe|61350
06-000131|Bad Homburg v. d. Höhe|61352
06-000132|Bad Homburg v. d. Höhe|61440
06-000133|Friedrichsdorf|61381
06-000134|Glashütten|61479
06-000135|Grävenwiesbach|61279
06-000136|Königstein im Taunus|61462
06-000137|Kronberg im Taunus|61476
06-000138|Neu-Anspach|61267
06-000139|Bad Homburg v. d. Höhe|61440
06-000140|Oberursel (Taunus)|61440
06-000141|Schmitten|61389
06-000142|Steinbach (Taunus)|61449
06-000143|Usingen|61250
06-000144|Wehrheim|61273
06-000145|Weilrod|61276
06-000146|Bad Orb|63619
06-000147|Gutsbezirk Spessart|63628
06-000148|Bad Soden-Salmünster|63628
06-000149|Biebergemünd|63599
06-000150|Birstein|63633
06-000151|Brachttal|63636
06-000152|Bruchköbel|63486
06-000153|Erlensee|63526
06-000154|Flörsbachtal|63639
06-000155|Freigericht|63579
06-000156|Gelnhausen|63571
06-000157|Großkrotzenburg|63538
06-000158|Gründau|63584
06-000159|Hammersbach|63546
06-000160|Hanau|63450
06-000161|Hanau|63452
06-000162|Hanau|63454
06-000163|Hanau|63456
06-000164|Hanau|63457
06-000165|Hasselroth|63594
06-000166|Jossgrund|63637
06-000167|Langenselbold|63505
06-000168|Linsengericht|63589
06-000169|Maintal|63477
06-000170|Neuberg|63543
06-000171|Nidderau|61130
06-000172|Niederdorfelden|61138
06-000173|Rodenbach|63517
06-000174|Ronneburg|63549
06-000175|Schlüchtern|36381
06-000176|Schöneck|61137
06-000177|Sinntal|36391
06-000178|Steinau an der Straße|36396
06-000179|Wächtersbach|63607
06-000180|Bad Soden am Taunus|65812
06-000181|Eppstein|65817
06-000183|Eschborn|65760
06-000184|Flörsheim am Main|65439
06-000185|Hattersheim am Main|65795
06-000186|Hochheim am Main|65239
06-000187|Hofheim am Taunus|65719
06-000188|Kelkheim (Taunus)|65779
06-000189|Kriftel|65830
06-000190|Liederbach am Taunus|65835
06-000191|Schwalbach am Taunus|65824
06-000192|Sulzbach (Taunus)|65843
06-000193|Bad König|64732
06-000194|Beerfelden|64760
06-000195|Brensbach|64395
06-000196|Breuberg|64747
06-000197|Brombachtal|64753
06-000198|Erbach|64711
06-000199|Fränkisch-Crumbach|64407
06-000200|Hesseneck|64760
06-000201|Höchst i. Odw.|64739
06-000202|Lützelbach|64750
06-000203|Michelstadt|64720
06-000204|Mossautal|64756
06-000205|Reichelsheim (Odenwald)|64385
06-000206|Rothenberg|64760
06-000207|Sensbachtal|64760
06-000208|Dietzenbach|63128
06-000209|Dreieich|63303
06-000210|Egelsbach|63329
06-000211|Hainburg|63512
06-000212|Heusenstamm|63150
06-000213|Langen (Hessen)|63225
06-000214|Mainhausen|63533
06-000215|Mühlheim am Main|63165
06-000216|Neu-Isenburg|63263
06-000217|Obertshausen|63179
06-000218|Rodgau|63110
06-000219|Rödermark|63322
06-000220|Seligenstadt|63500
06-000221|Aarbergen|65326
06-000222|Bad Schwalbach|65307
06-000223|Geisenheim|65366
06-000224|Heidenrod|65321
06-000225|Hohenstein|65329
06-000226|Hünstetten|65510
06-000227|Idstein|65510
06-000228|Eltville am Rhein|65343
06-000229|Kiedrich|65399
06-000230|Lorch|65391
06-000231|Niedernhausen|65527
06-000232|Oestrich-Winkel|65375
06-000233|Rüdesheim am Rhein|65385
06-000234|Schlangenbad|65388
06-000235|Taunusstein|65232
06-000236|Waldems|65529
06-000237|Walluf|65396
06-000238|Altenstadt|63674
06-000239|Bad Nauheim|61231
06-000240|Bad Vilbel|61118
06-000241|Büdingen|63654
06-000242|Butzbach|35510
06-000243|Echzell|61209
06-000244|Florstadt|61197
06-000245|Friedberg (Hessen)|61169
06-000246|Gedern|63688
06-000247|Hirzenhain|63697
06-000248|Glauburg|63695
06-000249|Karben|61184
06-000250|Kefenrod|63699
06-000251|Limeshain|63694
06-000252|Münzenberg|35516
06-000253|Nidda|63667
06-000254|Niddatal|61194
06-000255|Ober-Mörlen|61239
06-000256|Ortenberg|63683
06-000257|Ranstadt|63691
06-000258|Reichelsheim (Wetterau)|61203
06-000259|Rockenberg|35519
06-000260|Rosbach v. d. Höhe|61191
06-000261|Wölfersheim|61200
06-000262|Wöllstadt|61206
06-000263|Allendorf (Lumda)|35469
06-000264|Biebertal|35444
06-000265|Buseck|35418
06-000266|Fernwald|35463
06-000267|Gießen|35390
06-000268|Gießen|35392
06-000269|Gießen|35394
06-000270|Gießen|35396
06-000271|Gießen|35398
06-000272|Grünberg|35305
06-000273|Heuchelheim a. d. Lahn|35452
06-000274|Hungen|35410
06-000275|Langgöns|35428
06-000276|Laubach|35321
06-000277|Lich|35423
06-000278|Linden|35440
06-000279|Lollar|35457
06-000280|Pohlheim|35415
06-000281|Rabenau|35466
06-000282|Reiskirchen|35447
06-000283|Staufenberg|35460
06-000284|Wettenberg|35435
06-000285|Aßlar|35614
06-000286|Bischoffen|35649
06-000287|Braunfels|35619
06-000288|Breitscheid|35767
06-000289|Dietzhölztal|35716
06-000290|Dillenburg|35683
06-000291|Driedorf|35759
06-000292|Ehringshausen|35630
06-000293|Eschenburg|35713
06-000294|Greifenstein|35753
06-000295|Haiger|35708
06-000296|Herborn|35745
06-000297|Hohenahr|35644
06-000298|Hüttenberg|35625
06-000299|Lahnau|35633
06-000300|Leun|35638
06-000301|Mittenaar|35756
06-000302|Schöffengrund|35641
06-000303|Siegbach|35768
06-000304|Sinn|35764
06-000305|Solms|35606
06-000306|Waldsolms|35647
06-000307|Wetzlar|35576
06-000308|Wetzlar|35578
06-000309|Wetzlar|35579
06-000310|Wetzlar|35580
06-000311|Wetzlar|35581
06-000312|Wetzlar|35582
06-000313|Wetzlar|35583
06-000314|Wetzlar|35584
06-000315|Wetzlar|35585
06-000316|Wetzlar|35586
06-000317|Wetzlar|35614
06-000318|Beselich|65614
06-000319|Brechen|65611
06-000320|Bad Camberg|65520
06-000321|Dornburg|65599
06-000322|Elbtal|65627
06-000323|Elz|65604
06-000324|Hadamar|65589
06-000325|Hünfelden|65597
06-000326|Limburg a. d. Lahn|65549
06-000327|Löhnberg|35792
06-000328|Mengerskirchen|35794
06-000329|Merenberg|35799
06-000330|Runkel|65594
06-000331|Selters (Taunus)|65618
06-000332|Villmar|65606
06-000333|Waldbrunn (Westerwald)|65620
06-000334|Weilburg|35781
06-000335|Weilmünster|35789
06-000336|Weinbach|35796
06-000337|Amöneburg|35287
06-000338|Steffenberg|35239
06-000339|Angelburg|35719
06-000340|Bad Endbach|35080
06-000341|Biedenkopf|35216
06-000342|Breidenbach|35236
06-000343|Cölbe|35091
06-000344|Dautphetal|35232
06-000345|Ebsdorfergrund|35085
06-000346|Fronhausen|35112
06-000347|Gladenbach|35075
06-000348|Kirchhain|35274
06-000349|Lahntal|35094
06-000350|Lohra|35102
06-000351|Marburg|35037
06-000352|Marburg|35039
06-000353|Marburg|35041
06-000354|Marburg|35043
06-000355|Marburg|35091
06-000356|Münchhausen|35117
06-000357|Neustadt (Hessen)|35279
06-000358|Rauschenberg|35282
06-000359|Stadtallendorf|35260
06-000360|Weimar (Lahn)|35096
06-000361|Wetter (Hessen)|35083
06-000362|Wohratal|35288
06-000363|Alsfeld|36304
06-000364|Antrifttal|36326
06-000365|Feldatal|36325
06-000366|Freiensteinau|36399
06-000367|Gemünden (Felda)|35329
06-000368|Grebenau|36323
06-000369|Grebenhain|36355
06-000370|Herbstein|36358
06-000371|Homberg (Ohm)|35315
06-000372|Kirtorf|36320
06-000373|Lauterbach (Hessen)|36341
06-000374|Lautertal (Vogelsberg)|36369
06-000375|Mücke|35325
06-000376|Romrod|36329
06-000377|Schlitz|36110
06-000378|Schotten|63679
06-000379|Schwalmtal|36318
06-000380|Ulrichstein|35327
06-000381|Wartenberg|36367
06-000382|Kassel|34117
06-000383|Kassel|34119
06-000384|Kassel|34121
06-000385|Kassel|34123
06-000386|Kassel|34125
06-000387|Kassel|34127
06-000388|Kassel|34128
06-000389|Kassel|34130
06-000390|Kassel|34131
06-000391|Kassel|34132
06-000392|Kassel|34134
06-000393|Kassel|34355
06-000394|Bad Salzschlirf|36364
06-000395|Burghaun|36151
06-000396|Dipperz|36160
06-000397|Ebersburg|36157
06-000398|Ehrenberg (Rhön)|36115
06-000399|Eichenzell|36124
06-000400|Eiterfeld|36132
06-000401|Flieden|36103
06-000402|Fulda|36037
06-000403|Fulda|36039
06-000404|Fulda|36041
06-000405|Fulda|36043
06-000406|Gersfeld (Rhön)|36129
06-000407|Großenlüder|36137
06-000408|Hilders|36115
06-000409|Hofbieber|36145
06-000410|Hosenfeld|36154
06-000411|Hünfeld|36088
06-000412|Kalbach|36148
06-000413|Künzell|36093
06-000414|Neuhof|36119
06-000415|Nüsttal|36167
06-000416|Petersberg|36100
06-000417|Poppenhausen (Wasserkuppe)|36163
06-000418|Rasdorf|36169
06-000419|Tann (Rhön)|36142
06-000420|Alheim|36211
06-000421|Bad Hersfeld|36251
06-000422|Bebra|36179
06-000423|Breitenbach a. Herzberg|36287
06-000424|Cornberg|36219
06-000425|Friedewald|36289
06-000426|Hauneck|36282
06-000427|Haunetal|36166
06-000428|Heringen (Werra)|36266
06-000429|Hohenroda|36284
06-000430|Kirchheim|36275
06-000431|Ludwigsau|36251
06-000432|Nentershausen|36214
06-000433|Neuenstein|36286
06-000434|Niederaula|36272
06-000435|Philippsthal (Werra)|36269
06-000436|Ronshausen|36217
06-000437|Rotenburg a. d. Fulda|36199
06-000438|Schenklengsfeld|36277
06-000439|Wildeck|36208
06-000440|Ahnatal|34292
06-000441|Bad Karlshafen|34385
06-000442|Baunatal|34225
06-000443|Breuna|34479
06-000444|Calden|34379
06-000445|Bad Emstal|34308
06-000446|Espenau|34314
06-000447|Fuldabrück|34277
06-000448|Fuldatal|34233
06-000449|Grebenstein|34393
06-000450|Habichtswald|34317
06-000451|Helsa|34298
06-000452|Hofgeismar|34369
06-000453|Immenhausen|34376
06-000454|Kaufungen|34260
06-000455|Liebenau|34396
06-000456|Lohfelden|34253
06-000457|Naumburg|34311
06-000458|Nieste|34329
06-000459|Niestetal|34266
06-000460|Oberweser|34399
06-000461|Wahlsburg|37194
06-000462|Reinhardshagen|34359
06-000463|Schauenburg|34270
06-000464|Söhrewald|34320
06-000465|Trendelburg|34388
06-000466|Vellmar|34246
06-000467|Wolfhagen|34466
06-000468|Zierenberg|34289
06-000469|Gutsbezirk Reinhardswald|34369
06-000470|Borken (Hessen)|34582
06-000471|Edermünde|34295
06-000472|Felsberg|34587
06-000473|Frielendorf|34621
06-000474|Fritzlar|34560
06-000475|Gilserberg|34630
06-000476|Gudensberg|34281
06-000477|Guxhagen|34302
06-000478|Homberg (Efze)|34576
06-000479|Jesberg|34632
06-000480|Knüllwald|34593
06-000481|Körle|34327
06-000482|Malsfeld|34323
06-000483|Melsungen|34212
06-000484|Morschen|34326
06-000485|Neuental|34599
06-000486|Neukirchen|34626
06-000487|Niedenstein|34305
06-000488|Oberaula|36280
06-000489|Ottrau|34633
06-000490|Schrecksbach|34637
06-000491|Schwalmstadt|34613
06-000492|Schwarzenborn|34639
06-000493|Spangenberg|34286
06-000494|Wabern|34590
06-000495|Willingshausen|34628
06-000496|Bad Zwesten|34596
06-000497|Allendorf (Eder)|35108
06-000498|Bad Arolsen|34454
06-000499|Bad Wildungen|34537
06-000500|Battenberg (Eder)|35088
06-000501|Bromskirchen|59969
06-000502|Burgwald|35099
06-000503|Diemelsee|34519
06-000504|Diemelstadt|34474
06-000505|Edertal|34549
06-000506|Frankenau|35110
06-000507|Frankenberg (Eder)|35066
06-000508|Gemünden (Wohra)|35285
06-000509|Haina (Kloster)|35114
06-000510|Hatzfeld (Eder)|35116
06-000511|Korbach|34497
06-000512|Lichtenfels|35104
06-000513|Rosenthal|35119
06-000514|Twistetal|34477
06-000515|Vöhl|34516
06-000516|Volkmarsen|34471
06-000517|Waldeck|34513
06-000518|Willingen (Upland)|34508
06-000519|Bad Sooden-Allendorf|37242
06-000520|Berkatal|37297
06-000521|Eschwege|37269
06-000522|Großalmerode|37247
06-000523|Herleshausen|37293
06-000524|Hessisch Lichtenau|37235
06-000525|Meinhard|37276
06-000526|Meißner|37290
06-000527|Neu-Eichenberg|37249
06-000528|Ringgau|37296
06-000529|Sontra|36205
06-000530|Waldkappel|37284
06-000531|Wanfried|37281
06-000532|Wehretal|37287
06-000533|Weißenborn|37299
06-000534|Witzenhausen|37217
06-000535|Gutsbezirk Kaufunger Wald|37216
07-000001|Koblenz|56068
07-000002|Koblenz|56070
07-000003|Koblenz|56072
07-000004|Koblenz|56073
07-000005|Koblenz|56075
07-000006|Koblenz|56076
07-000007|Koblenz|56077
07-000008|Adenau|53518
07-000009|Ahrbrück|53506
07-000010|Altenahr|53505
07-000011|Antweiler|53533
07-000012|Aremberg|53533
07-000013|Bad Breisig|53498
07-000014|Bad Neuenahr-Ahrweiler|53474
07-000015|Barweiler|53534
07-000016|Bauler|53534
07-000017|Berg|53505
07-000018|Brohl-Lützing|56656
07-000019|Dankerath|53520
07-000020|Dedenbach|53426
07-000021|Dernau|53507
07-000022|Dorsel|53533
07-000023|Eichenbach|53533
07-000024|Fuchshofen|53533
07-000025|Gönnersdorf|53498
07-000026|Harscheid|53520
07-000027|Heckenbach|53506
07-000028|Herschbroich|53518
07-000029|Hönningen|53506
07-000030|Hoffeld|53534
07-000031|Honerath|53518
07-000032|Hümmel|53520
07-000033|Insul|53520
07-000034|Kalenborn|53505
07-000035|Kaltenborn|53520
07-000036|Kesseling|53506
07-000037|Kirchsahr|53505
07-000038|Königsfeld|53426
07-000039|Kottenborn|53518
07-000040|Leimbach|53518
07-000041|Lind|53506
07-000042|Mayschoß|53508
07-000043|Meuspath|53520
07-000044|Müllenbach|53520
07-000045|Müsch|53533
07-000046|Niederdürenbach|56651
07-000047|Niederzissen|56651
07-000048|Nürburg|53520
07-000049|Oberdürenbach|56651
07-000050|Oberzissen|56651
07-000051|Ohlenhard|53520
07-000052|Pomster|53534
07-000053|Quiddelbach|53518
07-000054|Rech|53506
07-000055|Reifferscheid|53520
07-000056|Remagen|53424
07-000057|Rodder|53520
07-000058|Schalkenbach|53426
07-000059|Schuld|53520
07-000060|Senscheid|53520
07-000061|Sierscheid|53520
07-000062|Sinzig|53489
07-000063|Trierscheid|53520
07-000064|Waldorf|53498
07-000065|Wershofen|53520
07-000066|Wiesemscheid|53534
07-000067|Wimbach|53518
07-000068|Winnerath|53520
07-000069|Wirft|53534
07-000070|Grafschaft|53501
07-000071|Brenk|56651
07-000072|Burgbrohl|56659
07-000073|Galenberg|56651
07-000074|Glees|56653
07-000075|Hohenleimbach|56746
07-000076|Spessart|56746
07-000077|Wassenach|56653
07-000078|Wehr|56653
07-000079|Weibern|56745
07-000080|Dümpelfeld|53520
07-000081|Kempenich|56746
07-000082|Almersbach|57610
07-000083|Alsdorf|57518
07-000084|Bachenberg|57610
07-000085|Berzhausen|57632
07-000086|Betzdorf|57518
07-000087|Birkenbeul|57589
07-000088|Birken-Honigsessen|57587
07-000089|Birnbach|57612
07-000090|Bitzen|57539
07-000091|Mittelhof|57537
07-000092|Brachbach|57555
07-000093|Breitscheidt|57539
07-000094|Bruchertseifen|57539
07-000095|Bürdenbach|56593
07-000096|Burglahr|57632
07-000097|Busenhausen|57612
07-000098|Daaden|57567
07-000099|Derschen|57520
07-000100|Dickendorf|57520
07-000101|Eichelhardt|57612
07-000102|Eichen|57632
07-000103|Elben|57580
07-000104|Elkenroth|57578
07-000105|Emmerzhausen|57520
07-000106|Ersfeld|57635
07-000107|Etzbach|57539
07-000108|Eulenberg|57632
07-000109|Fensdorf|57580
07-000110|Fiersbach|57635
07-000111|Flammersfeld|57632
07-000112|Fluterschen|57614
07-000113|Forst|57537
07-000114|Forstmehren|57635
07-000115|Friedewald|57520
07-000116|Friesenhagen|51598
07-000117|Fürthen|57539
07-000118|Gebhardshain|57580
07-000119|Gieleroth|57610
07-000120|Giershausen|57632
07-000121|Grünebach|57520
07-000122|Güllesheim|56593
07-000123|Hamm (Sieg)|57577
07-000124|Harbach|57572
07-000125|Hasselbach|57635
07-000126|Helmenzen|57612
07-000127|Helmeroth|57612
07-000128|Hemmelzen|57612
07-000129|Herdorf|57562
07-000130|Heupelzen|57612
07-000131|Hilgenroth|57612
07-000132|Hirz-Maulsbach|57635
07-000133|Hövels|57537
07-000134|Horhausen (Westerwald)|56593
07-000135|Idelberg|57612
07-000136|Ingelbach|57610
07-000137|Isert|57612
07-000138|Kausen|57520
07-000139|Kescheid|57632
07-000140|Kettenhausen|57612
07-000141|Kircheib|57635
07-000142|Kirchen (Sieg)|57548
07-000143|Kraam|57635
07-000144|Krunkel|56593
07-000145|Malberg|57629
07-000146|Mammelzen|57636
07-000147|Mauden|57520
07-000148|Mehren|57635
07-000149|Michelbach (Westerwald)|57610
07-000150|Molzhain|57520
07-000151|Mudersbach|57555
07-000152|Nauroth|57583
07-000153|Neitersen|57638
07-000154|Niederdreisbach|57520
07-000155|Niederfischbach|57572
07-000156|Niederirsen|57589
07-000157|Niedersteinebach|56593
07-000158|Nisterberg|56472
07-000159|Katzwinkel (Sieg)|57581
07-000160|Obererbach (Westerwald)|57612
07-000161|Oberirsen|57635
07-000162|Oberlahr|57641
07-000163|Obernau|57638
07-000164|Obersteinebach|56593
07-000165|Oberwambach|57614
07-000166|Ölsen|57612
07-000167|Orfgen|57632
07-000168|Peterslahr|57632
07-000169|Pleckhausen|56593
07-000170|Pracht|57589
07-000171|Racksen|57612
07-000172|Reiferscheid|57632
07-000173|Rettersen|57635
07-000174|Rosenheim (Landkreis Altenkirchen)|57520
07-000175|Roth|57539
07-000176|Rott|57632
07-000177|Scheuerfeld|57584
07-000178|Schöneberg|57638
07-000179|Schürdt|57632
07-000180|Schutzbach|57520
07-000181|Seelbach bei Hamm (Sieg)|57577
07-000182|Seelbach (Westerwald)|57632
07-000183|Seifen|57632
07-000184|Selbach (Sieg)|57537
07-000185|Sörth|57636
07-000186|Steinebach/ Sieg|57520
07-000187|Steineroth|57518
07-000188|Stürzelbach|57614
07-000189|Volkerzen|57612
07-000190|Wallmenroth|57584
07-000191|Walterschen|57632
07-000192|Weitefeld|57586
07-000193|Werkhausen|57635
07-000194|Weyerbusch|57635
07-000195|Willroth|56594
07-000196|Wissen|57537
07-000197|Wölmersen|57635
07-000198|Ziegenhain|57632
07-000199|Berod bei Hachenburg|57614
07-000200|Altenkirchen (Westerwald)|57610
07-000201|Abtweiler|55568
07-000202|Allenfeld|55595
07-000203|Altenbamberg|55585
07-000204|Argenschwang|55595
07-000205|Auen|55569
07-000206|Bad Kreuznach|55545
07-000207|Bärenbach|55758
07-000208|Bärweiler|55606
07-000209|Becherbach bei Kirn|55608
07-000210|Becherbach|67827
07-000211|Biebelsheim|55546
07-000212|Bockenau|55595
07-000213|Boos|55595
07-000214|Braunweiler|55595
07-000215|Brauweiler|55606
07-000216|Breitenheim|55592
07-000217|Bretzenheim|55559
07-000218|Burgsponheim|55595
07-000219|Callbach|67829
07-000220|Dalberg|55595
07-000221|Daubach|55566
07-000222|Daxweiler|55442
07-000223|Desloch|55592
07-000224|Dörrebach|55444
07-000225|Dorsheim|55452
07-000226|Duchroth|55585
07-000227|Eckenroth|55444
07-000228|Feilbingert|67824
07-000229|Frei-Laubersheim|55546
07-000230|Fürfeld|55546
07-000231|Gebroth|55595
07-000232|Guldental|55452
07-000233|Gutenberg|55595
07-000234|Hackenheim|55546
07-000235|Hahnenbach|55606
07-000236|Hallgarten|67826
07-000237|Hargesheim|55595
07-000238|Heimweiler|55606
07-000239|Heinzenberg|55606
07-000240|Hennweiler|55619
07-000241|Hergenfeld|55452
07-000242|Hochstätten|55585
07-000243|Hochstetten-Dhaun|55606
07-000244|Horbach|55606
07-000245|Hüffelsheim|55595
07-000246|Hundsbach|55621
07-000247|Ippenschied|55566
07-000248|Jeckenbach|55592
07-000249|Kirn|55606
07-000250|Kirschroth|55566
07-000251|Langenlonsheim|55450
07-000252|Langenthal|55569
07-000253|Laubenheim|55452
07-000254|Lauschied|55568
07-000255|Lettweiler|67823
07-000256|Limbach|55606
07-000257|Löllbach|67744
07-000258|Mandel|55595
07-000259|Martinstein|55627
07-000260|Meckenbach|55606
07-000261|Meddersheim|55566
07-000262|Meisenheim|55590
07-000263|Merxheim|55627
07-000264|Monzingen|55569
07-000265|Münchwald|55595
07-000266|Neu-Bamberg|55546
07-000267|Niederhausen|55585
07-000268|Norheim|55585
07-000269|Nußbaum|55569
07-000270|Oberhausen bei Kirn|55606
07-000271|Oberhausen an der Nahe|55585
07-000272|Oberstreit|55596
07-000273|Odernheim am Glan|55571
07-000274|Otzweiler|55606
07-000275|Pfaffen-Schwabenheim|55546
07-000276|Pleitersheim|55576
07-000277|Raumbach|55592
07-000278|Rehbach|55566
07-000279|Rehborn|55592
07-000280|Reiffelbach|67829
07-000281|Roth|55442
07-000282|Roxheim|55595
07-000283|Rümmelsheim|55452
07-000284|Sankt Katharinen|55595
07-000285|Schloßböckelheim|55596
07-000286|Schmittweiler|67829
07-000287|Schöneberg|55444
07-000288|Schweinschied|67744
07-000289|Schweppenhausen|55444
07-000290|Seesbach|55629
07-000291|Seibersbach|55444
07-000292|Simmertal|55618
07-000293|Sommerloch|55595
07-000294|Spabrücken|55595
07-000295|Spall|55595
07-000296|Sponheim|55595
07-000297|Staudernheim|55568
07-000298|Stromberg|55442
07-000299|Tiefenthal|55546
07-000300|Traisen|55595
07-000301|Volxheim|55546
07-000302|Waldböckelheim|55596
07-000303|Waldlaubersheim|55444
07-000304|Wallhausen|55595
07-000305|Warmsroth|55442
07-000306|Weiler bei Monzingen|55627
07-000307|Weinsheim|55595
07-000308|Weitersborn|55629
07-000309|Windesheim|55452
07-000310|Winterbach|55595
07-000311|Winterburg|55595
07-000312|Rüdesheim|55593
07-000313|Bruschied|55606
07-000314|Kellenbach|55606
07-000315|Königsau|55606
07-000316|Schneppenbach|55608
07-000317|Schwarzerden|55629
07-000318|Bad Sobernheim|55566
07-000319|Abentheuer|55767
07-000320|Achtelsbach|55767
07-000321|Allenbach|55758
07-000322|Asbach|55758
07-000323|Baumholder|55774
07-000324|Bergen|55608
07-000325|Berglangenbach|55776
07-000326|Berschweiler bei Baumholder|55777
07-000327|Berschweiler bei Kirn|55608
07-000328|Birkenfeld|55765
07-000329|Börfink|54422
07-000330|Bollenbach|55624
07-000331|Breitenthal|55758
07-000332|Bruchweiler|55758
07-000333|Brücken|55767
07-000334|Buhlenberg|55767
07-000335|Bundenbach|55626
07-000336|Dambach|55765
07-000337|Dickesbach|55758
07-000338|Dienstweiler|55765
07-000339|Eckersweiler|55777
07-000340|Elchweiler|55765
07-000341|Ellenberg|55765
07-000342|Ellweiler|55765
07-000343|Fischbach|55743
07-000344|Fohren-Linden|55777
07-000345|Frauenberg|55776
07-000346|Gerach|55743
07-000347|Gimbweiler|55767
07-000348|Gösenroth|55624
07-000349|Gollenberg|55767
07-000350|Griebelschied|55608
07-000351|Hahnweiler|55776
07-000352|Hattgenstein|55767
07-000353|Hausen|55608
07-000354|Heimbach|55779
07-000355|Hellertshausen|55758
07-000356|Herborn|55758
07-000357|Herrstein|55756
07-000358|Hintertiefenbach|55743
07-000359|Hoppstädten-Weiersbach|55768
07-000360|Horbruch|55483
07-000361|Hottenbach|55758
07-000362|Idar-Oberstein|55743
07-000363|Kempfeld|55758
07-000364|Kirschweiler|55743
07-000365|Hettenrodt|55758
07-000366|Kronweiler|55767
07-000367|Krummenau|55483
07-000368|Leisel|55767
07-000369|Leitzweiler|55779
07-000370|Mackenrodt|55758
07-000371|Meckenbach|55767
07-000372|Mettweiler|55777
07-000373|Mittelreidenbach|55758
07-000374|Mörschied|55758
07-000375|Niederbrombach|55767
07-000376|Niederhambach|55767
07-000377|Niederhosenbach|55758
07-000378|Niederwörresbach|55758
07-000379|Nohen|55767
07-000380|Oberbrombach|55767
07-000381|Oberhambach|55765
07-000382|Oberhosenbach|55758
07-000383|Oberkirn|55624
07-000384|Oberreidenbach|55758
07-000385|Oberwörresbach|55758
07-000386|Reichenbach|55776
07-000387|Rhaunen|55624
07-000388|Rimsberg|55765
07-000389|Rinzenberg|55767
07-000390|Rötsweiler-Nockenthal|55767
07-000391|Rohrbach|55776
07-000392|Rückweiler|55776
07-000393|Ruschberg|55776
07-000394|Schauren|55758
07-000395|Schmidthachenbach|55758
07-000396|Schmißberg|55765
07-000397|Schwerbach|55624
07-000398|Schwollen|55767
07-000399|Sensweiler|55758
07-000400|Sien|55758
07-000401|Sienhachenbach|55758
07-000402|Siesbach|55767
07-000403|Sonnenberg-Winnenberg|55767
07-000404|Sonnschied|55758
07-000405|Stipshausen|55758
07-000406|Sulzbach|55758
07-000407|Veitsrodt|55758
07-000408|Vollmersbach|55758
07-000409|Weiden|55758
07-000410|Weitersbach|55624
07-000411|Wickenrodt|55758
07-000412|Wilzenberg-Hußweiler|55767
07-000413|Wirschweiler|55758
07-000414|Langweiler|55758
07-000415|Alf|56859
07-000416|Alflen|56828
07-000417|Altlay|56858
07-000418|Altstrimmig|56858
07-000419|Auderath|56766
07-000420|Beilstein|56814
07-000421|Beuren|56825
07-000422|Binningen|56754
07-000423|Blankenrath|56865
07-000424|Brachtendorf|56761
07-000425|Bremm|56814
07-000426|Briedel|56867
07-000427|Brieden|56829
07-000428|Briedern|56820
07-000429|Brohl|56754
07-000430|Bruttig-Fankel|56814
07-000431|Büchel|56823
07-000432|Bullay|56859
07-000433|Cochem|56812
07-000434|Dohr|56812
07-000435|Dünfus|56754
07-000436|Düngenheim|56761
07-000437|Ediger-Eller|56814
07-000438|Ellenz-Poltersdorf|56821
07-000439|Eppenberg|56759
07-000440|Ernst|56814
07-000441|Eulgem|56761
07-000442|Faid|56814
07-000443|Filz|56766
07-000444|Forst (Eifel)|56754
07-000445|Forst (Hunsrück)|56858
07-000446|Gamlen|56761
07-000447|Gevenich|56825
07-000448|Gillenbeuren|56825
07-000449|Greimersburg|56814
07-000450|Hambuch|56761
07-000451|Haserich|56858
07-000452|Hauroth|56761
07-000453|Hesweiler|56865
07-000454|Illerich|56814
07-000455|Kaifenheim|56761
07-000456|Kail|56829
07-000457|Kaisersesch|56759
07-000458|Kalenborn|56759
07-000459|Kliding|56825
07-000460|Klotten|56818
07-000461|Landkern|56814
07-000462|Laubach|56759
07-000463|Lieg|56290
07-000464|Liesenich|56858
07-000465|Lütz|56290
07-000466|Lutzerath|56826
07-000467|Masburg|56761
07-000468|Mesenich|56820
07-000469|Mittelstrimmig|56858
07-000470|Möntenich|56754
07-000471|Grenderich|56858
07-000472|Moritzheim|56865
07-000473|Moselkern|56254
07-000474|Müden (Mosel)|56254
07-000475|Müllenbach|56761
07-000476|Neef|56858
07-000477|Nehren|56820
07-000478|Panzweiler|56865
07-000479|Peterswald-Löffelscheid|56858
07-000480|Pommern|56829
07-000481|Pünderich|56862
07-000482|Reidenhausen|56865
07-000483|Roes|56754
07-000484|Sankt Aldegund|56858
07-000485|Schauren|56865
07-000486|Schmitt|56825
07-000487|Senheim|56820
07-000488|Sosberg|56858
07-000489|Tellig|56858
07-000490|Treis-Karden|56253
07-000491|Ulmen|56766
07-000492|Urmersbach|56761
07-000493|Urschmitt|56825
07-000494|Valwig|56812
07-000495|Wagenhausen|56826
07-000496|Walhausen|56865
07-000497|Weiler|56825
07-000498|Wirfus|56814
07-000499|Wollmerath|56826
07-000500|Zell (Mosel)|56856
07-000501|Zettingen|56761
07-000502|Bad Bertrich|56864
07-000503|Leienkaul|56759
07-000504|Acht|56729
07-000505|Andernach|56626
07-000506|Anschau|56729
07-000507|Arft|56729
07-000508|Baar|56729
07-000509|Bell|56745
07-000510|Bermel|56729
07-000511|Boos|56729
07-000512|Ditscheid|56729
07-000513|Einig|56751
07-000514|Ettringen|56729
07-000515|Gappenach|56294
07-000516|Gering|56751
07-000517|Gierschnach|56294
07-000518|Hausten|56745
07-000519|Herresbach|56729
07-000520|Hirten|56729
07-000521|Kalt|56294
07-000522|Kehrig|56729
07-000523|Kerben|56295
07-000524|Kirchwald|56729
07-000525|Kollig|56751
07-000526|Kottenheim|56736
07-000527|Kretz|56630
07-000528|Kruft|56642
07-000529|Langenfeld|56729
07-000530|Langscheid|56729
07-000531|Lind|56729
07-000532|Lonnig|56295
07-000533|Luxem|56729
07-000534|Mayen|56727
07-000535|Mendig|56743
07-000536|Mertloch|56753
07-000537|Monreal|56729
07-000538|Münk|56729
07-000539|Nachtsheim|56729
07-000540|Naunheim|56753
07-000541|Nickenich|56645
07-000542|Ochtendung|56299
07-000543|Pillig|56753
07-000544|Plaidt|56637
07-000545|Polch|56751
07-000546|Reudelsterz|56727
07-000547|Rieden|56745
07-000548|Rüber|56295
07-000549|Saffig|56648
07-000550|Sankt Johann|56727
07-000551|Siebenbach|56729
07-000552|Thür|56743
07-000553|Trimbs|56753
07-000554|Virneburg|56729
07-000555|Volkesfeld|56745
07-000556|Weiler|56729
07-000557|Welling|56753
07-000558|Welschenbach|56729
07-000559|Wierschem|56294
07-000560|Alken|56332
07-000561|Bassenheim|56220
07-000562|Bendorf|56170
07-000563|Brey|56321
07-000564|Brodenbach|56332
07-000565|Burgen|56332
07-000566|Dieblich|56332
07-000567|Hatzenport|56332
07-000568|Kaltenengers|56220
07-000569|Kettig|56220
07-000570|Kobern-Gondorf|56330
07-000571|Löf|56332
07-000572|Macken|56290
07-000573|Mülheim-Kärlich|56218
07-000574|Niederfell|56332
07-000575|Niederwerth|56179
07-000576|Nörtershausen|56283
07-000577|Oberfell|56332
07-000578|Rhens|56321
07-000579|Sankt Sebastian|56220
07-000580|Spay|56322
07-000581|Urbar|56182
07-000582|Urmitz|56220
07-000583|Vallendar|56179
07-000584|Waldesch|56323
07-000585|Weißenthurm|56575
07-000586|Weitersburg|56191
07-000587|Winningen|56333
07-000588|Wolken|56332
07-000589|Münstermaifeld|56294
07-000590|Lehmen|56332
07-000591|Anhausen|56584
07-000592|Asbach|53567
07-000593|Bad Hönningen|53557
07-000594|Bonefeld|56579
07-000595|Breitscheid|53547
07-000596|Hausen (Wied)|53547
07-000597|Bruchhausen|53572
07-000598|Erpel|53579
07-000599|Dattenberg|53547
07-000600|Datzeroth|56589
07-000601|Dernbach|56307
07-000602|Dierdorf|56269
07-000603|Döttesfeld|56305
07-000604|Dürrholz|56307
07-000605|Ehlscheid|56581
07-000606|Großmaischeid|56276
07-000607|Hammerstein|56598
07-000608|Hanroth|56316
07-000609|Hardert|56579
07-000610|Harschbach|56307
07-000611|Hümmerich|53547
07-000612|Isenburg|56271
07-000613|Kleinmaischeid|56271
07-000614|Kurtscheid|56581
07-000615|Leubsdorf|53547
07-000616|Leutesdorf|56599
07-000617|Linkenbach|56317
07-000618|Linz am Rhein|53545
07-000619|Meinborn|56584
07-000620|Melsbach|56581
07-000621|Neustadt (Wied)|53577
07-000622|Neuwied|56564
07-000623|Neuwied|56566
07-000624|Neuwied|56567
07-000625|Niederbreitbach|56589
07-000626|Niederhofen|56316
07-000627|Niederwambach|57614
07-000628|Oberdreis|57639
07-000629|Oberhonnefeld-Gierend|56587
07-000630|Oberraden|56587
07-000631|Ockenfels|53545
07-000632|Puderbach|56305
07-000633|Ratzert|57614
07-000634|Raubach|56316
07-000635|Rengsdorf|56579
07-000636|Rheinbreitbach|53619
07-000637|Rheinbrohl|56598
07-000638|Rodenbach bei Puderbach|57639
07-000639|Roßbach|53547
07-000640|Rüscheid|56584
07-000641|Sankt Katharinen (Landkreis Neuwied)|53562
07-000642|Stebach|56276
07-000643|Steimel|57614
07-000644|Straßenhaus|56587
07-000645|Thalhausen|56584
07-000646|Unkel|53572
07-000647|Urbach|56317
07-000648|Vettelschoß|53560
07-000649|Waldbreitbach|56588
07-000650|Windhagen|53578
07-000651|Woldert|57614
07-000652|Buchholz (Westerwald)|53567
07-000653|Marienhausen|56269
07-000654|Kasbach-Ohlenberg|53547
07-000655|Alterkülz|56288
07-000656|Altweidelbach|55469
07-000657|Argenthal|55496
07-000658|Badenhard|56291
07-000659|Bärenbach|55483
07-000660|Belg|56858
07-000661|Belgweiler|55469
07-000662|Bell (Hunsrück)|56288
07-000663|Beltheim|56290
07-000664|Benzweiler|55494
07-000665|Bergenhausen|55469
07-000666|Bickenbach|56291
07-000667|Biebern|55471
07-000668|Birkheim|56291
07-000669|Braunshorn|56288
07-000670|Bubach|56288
07-000671|Buch|56290
07-000672|Budenbach|55469
07-000673|Büchenbeuren|55491
07-000674|Damscheid|55432
07-000675|Dichtelbach|55494
07-000676|Dickenschied|55483
07-000677|Dill|55487
07-000678|Dillendorf|55481
07-000679|Dörth|56281
07-000680|Ellern (Hunsrück)|55497
07-000681|Emmelshausen|56281
07-000682|Erbach|55494
07-000683|Fronhofen|55471
07-000684|Gehlweiler|55490
07-000685|Gemünden|55490
07-000686|Gödenroth|56290
07-000687|Gondershausen|56283
07-000688|Hahn|56850
07-000689|Halsenbach|56283
07-000690|Hasselbach|56288
07-000691|Hausbay|56291
07-000692|Hecken|55481
07-000693|Heinzenbach|55483
07-000694|Henau|55490
07-000695|Hirschfeld (Hunsrück)|55483
07-000696|Hollnich|56288
07-000697|Holzbach|55469
07-000698|Horn|55469
07-000699|Hungenroth|56281
07-000700|Kappel|55483
07-000701|Karbach|56281
07-000702|Kastellaun|56288
07-000703|Keidelheim|55471
07-000704|Kirchberg (Hunsrück)|55481
07-000705|Kisselbach|56291
07-000706|Klosterkumbd|55469
07-000707|Kludenbach|55481
07-000708|Korweiler|56288
07-000709|Kratzenburg|56283
07-000710|Külz (Hunsrück)|55471
07-000711|Kümbdchen|55471
07-000712|Laubach|56288
07-000713|Laudert|56291
07-000714|Laufersweiler|55487
07-000715|Lautzenhausen|55483
07-000716|Leiningen|56291
07-000717|Liebshausen|55494
07-000718|Lindenschied|55481
07-000719|Lingerhahn|56291
07-000720|Maisborn|56291
07-000721|Maitzborn|55481
07-000722|Mengerschied|55490
07-000723|Mermuth|56283
07-000724|Metzenhausen|55481
07-000725|Michelbach|56288
07-000726|Mörschbach|55494
07-000727|Mühlpfad|56291
07-000728|Mutterschied|55469
07-000729|Nannhausen|55469
07-000730|Neuerkirch|55471
07-000731|Ney|56283
07-000732|Niederburg|55432
07-000733|Nieder Kostenz|55481
07-000734|Niederkumbd|55469
07-000735|Niedersohren|55487
07-000736|Niedert|56291
07-000737|Niederweiler|55491
07-000738|Norath|56291
07-000739|Ober Kostenz|55481
07-000740|Oberwesel|55430
07-000741|Ohlweiler|55469
07-000742|Oppertshausen|55469
07-000743|Perscheid|55430
07-000744|Pfalzfeld|56291
07-000745|Pleizenhausen|55469
07-000746|Ravengiersburg|55471
07-000747|Raversbeuren|56850
07-000748|Rayerschied|55469
07-000749|Reckershausen|55481
07-000750|Reich|55471
07-000751|Rheinböllen|55494
07-000752|Riegenroth|55469
07-000753|Riesweiler|55499
07-000754|Rödelhausen|56858
07-000755|Rödern|55481
07-000756|Rohrbach|55490
07-000757|Roth|56288
07-000758|Sankt Goar|56329
07-000759|Sargenroth|55471
07-000760|Schlierschied|55483
07-000761|Schnorbach|55497
07-000762|Schönborn|55469
07-000763|Schwall|56281
07-000764|Schwarzen|55481
07-000765|Simmern/ Hunsrück|55469
07-000766|Sohren|55487
07-000767|Sohrschied|55487
07-000768|Spesenroth|56288
07-000769|Steinbach|56291
07-000770|Thörlingen|56291
07-000771|Tiefenbach|55471
07-000772|Todenroth|55481
07-000773|Uhler|56290
07-000774|Unzenberg|55483
07-000775|Urbar|55430
07-000776|Utzenhain|56291
07-000777|Wahlbach|55494
07-000778|Wahlenau|55491
07-000779|Wiebelsheim|56291
07-000780|Womrath|55481
07-000781|Woppenroth|55490
07-000782|Würrich|56858
07-000783|Wüschheim|55471
07-000784|Beulich|56283
07-000785|Dommershausen|56290
07-000786|Mastershausen|56869
07-000787|Morshausen|56283
07-000788|Boppard|56154
07-000789|Lahr|56288
07-000790|Mörsdorf|56290
07-000791|Zilshausen|56288
07-000792|Allendorf|56370
07-000793|Altendiez|65624
07-000794|Attenhausen|56370
07-000795|Auel|56357
07-000796|Aull|65582
07-000797|Bad Ems|56130
07-000798|Becheln|56132
07-000799|Berg|56357
07-000800|Berghausen|56368
07-000801|Berndroth|56370
07-000802|Bettendorf|56355
07-000803|Biebrich|56370
07-000804|Birlenbach|65626
07-000805|Bogel|56357
07-000806|Bornich|56348
07-000807|Bremberg|56370
07-000808|Buch|56357
07-000809|Burgschwalbach|65558
07-000810|Charlottenberg|56379
07-000811|Cramberg|65558
07-000812|Dachsenhausen|56340
07-000813|Dahlheim|56348
07-000814|Dausenau|56132
07-000815|Dessighofen|56357
07-000816|Dienethal|56379
07-000817|Diez|65582
07-000818|Dörnberg|56379
07-000819|Dörscheid|56348
07-000820|Dörsdorf|56370
07-000821|Dornholzhausen|56357
07-000822|Ebertshausen|56370
07-000823|Ehr|56357
07-000824|Eisighofen|56370
07-000825|Endlichhofen|56355
07-000826|Eppenrod|65558
07-000827|Ergeshausen|56368
07-000828|Eschbach|56357
07-000829|Filsen|56341
07-000830|Holzheim|65558
07-000831|Flacht|65558
07-000832|Frücht|56132
07-000833|Geilnau|56379
07-000834|Geisig|56357
07-000835|Gemmerich|56357
07-000836|Gückingen|65558
07-000837|Gutenacker|56370
07-000838|Hahnstätten|65623
07-000839|Hambach|65582
07-000840|Heistenbach|65558
07-000841|Herold|56368
07-000842|Himmighofen|56357
07-000843|Hirschberg|65558
07-000844|Hömberg|56379
07-000845|Holzappel|56379
07-000846|Holzhausen an der Haide|56357
07-000847|Horhausen|56379
07-000848|Hunzel|56355
07-000849|Isselbach|65558
07-000850|Kaltenholzhausen|65558
07-000851|Kamp-Bornhofen|56341
07-000852|Kasdorf|56357
07-000853|Katzenelnbogen|56368
07-000854|Kaub|56349
07-000855|Kehlbach|56355
07-000856|Kemmenau|56132
07-000857|Kestert|56348
07-000858|Klingelbach|56368
07-000859|Kördorf|56370
07-000860|Lahnstein|56112
07-000861|Langenscheid|65558
07-000862|Lautert|56355
07-000863|Lierschied|56357
07-000864|Lipporn|56357
07-000865|Oberneisen|65558
07-000866|Lohrheim|65558
07-000867|Pohl|56357
07-000868|Lollschied|56357
07-000869|Lykershausen|56346
07-000870|Marienfels|56357
07-000871|Miehlen|56357
07-000872|Miellen|56132
07-000873|Misselberg|56377
07-000874|Mittelfischbach|56370
07-000875|Mudershausen|65623
07-000876|Nassau|56377
07-000877|Nastätten|56355
07-000878|Netzbach|65623
07-000879|Niederbachheim|56357
07-000880|Niederneisen|65629
07-000881|Niedertiefenbach|56368
07-000882|Niederwallmenach|56357
07-000883|Nievern|56132
07-000884|Fachbach|56133
07-000885|Nochern|56357
07-000886|Oberbachheim|56355
07-000887|Oberfischbach|56370
07-000888|Obernhof|56379
07-000889|Obertiefenbach|56357
07-000890|Oberwallmenach|56357
07-000891|Oberwies|56379
07-000892|Oelsberg|56357
07-000893|Osterspai|56340
07-000894|Patersberg|56348
07-000895|Hainau|56357
07-000896|Prath|56346
07-000897|Reckenroth|56370
07-000898|Reichenberg|56357
07-000899|Reitzenhain|56357
07-000900|Rettershain|56357
07-000901|Rettert|56370
07-000902|Roth|56368
07-000903|Ruppertshofen|56357
07-000904|Sankt Goarshausen|56346
07-000905|Sauerthal|65391
07-000906|Laurenburg|56379
07-000907|Scheidt|56379
07-000908|Schiesheim|65623
07-000909|Schönborn|56370
07-000910|Schweighausen|56377
07-000911|Seelbach|56377
07-000912|Singhofen|56379
07-000913|Steinsberg|56379
07-000914|Strüth|56357
07-000915|Sulzbach|56379
07-000916|Wasenbach|56370
07-000917|Weidenbach|56355
07-000918|Weisel|56348
07-000919|Welterod|56357
07-000920|Weyer|56357
07-000921|Weinähr|56379
07-000922|Winden|56379
07-000923|Winterwerb|56355
07-000924|Zimmerschied|56379
07-000925|Arzbach|56337
07-000926|Braubach|56338
07-000927|Diethardt|56355
07-000928|Balduinstein|65558
07-000929|Alsbach|56237
07-000930|Bannberscheid|56424
07-000931|Boden|56412
07-000932|Breitenau|56237
07-000933|Caan|56237
07-000934|Daubach|56412
07-000935|Deesen|56237
07-000936|Dernbach (Westerwald)|56428
07-000937|Dreikirchen|56414
07-000938|Ebernhahn|56424
07-000939|Eitelborn|56337
07-000940|Ellenhausen|56242
07-000941|Freilingen|56244
07-000942|Freirachdorf|56244
07-000943|Gackenbach|56412
07-000944|Girod|56412
07-000945|Goddert|56244
07-000946|Görgeshausen|56412
07-000947|Großholbach|56412
07-000948|Hartenfels|56244
07-000949|Heilberscheid|56412
07-000950|Heiligenroth|56412
07-000951|Helferskirchen|56244
07-000952|Herschbach|56249
07-000953|Hilgert|56206
07-000954|Hillscheid|56204
07-000955|Höhr-Grenzhausen|56203
07-000956|Holler|56412
07-000957|Horbach|56412
07-000958|Hübingen|56412
07-000959|Hundsangen|56414
07-000960|Hundsdorf|56235
07-000961|Kadenbach|56337
07-000962|Kammerforst|56206
07-000963|Krümmel|56244
07-000964|Leuterod|56244
07-000965|Marienrachdorf|56242
07-000966|Maroth|56271
07-000967|Maxsain|56244
07-000968|Mogendorf|56424
07-000969|Montabaur|56410
07-000970|Moschheim|56424
07-000971|Nauort|56237
07-000972|Nentershausen|56412
07-000973|Neuhäusel|56335
07-000974|Niederelbert|56412
07-000975|Niedererbach|56412
07-000976|Nomborn|56412
07-000977|Nordhofen|56242
07-000978|Oberelbert|56412
07-000979|Obererbach|56414
07-000980|Oberhaid|56237
07-000981|Ötzingen|56244
07-000982|Quirnbach|56242
07-000983|Ransbach-Baumbach|56235
07-000984|Rückeroth|56244
07-000985|Ruppach-Goldhausen|56412
07-000986|Schenkelberg|56244
07-000987|Selters (Westerwald)|56242
07-000988|Sessenbach|56237
07-000989|Sessenhausen|56244
07-000990|Siershahn|56427
07-000991|Simmern|56337
07-000992|Stahlhofen|56412
07-000993|Staudt|56424
07-000994|Steinefrenz|56414
07-000995|Steinen|56244
07-000996|Untershausen|56412
07-000997|Vielbach|56244
07-000998|Welschneudorf|56412
07-000999|Weroth|56414
07-001000|Wirges|56422
07-001001|Wirscheid|56237
07-001002|Wittgert|56237
07-001003|Wölferlingen|56244
07-001004|Ailertchen|56459
07-001005|Alpenrod|57642
07-001006|Arnshöfen|56244
07-001007|Astert|57627
07-001008|Atzelgift|57629
07-001009|Bad Marienberg (Westerwald)|56470
07-001010|Bellingen|56459
07-001011|Berod bei Wallmerod|56414
07-001012|Berzhahn|56459
07-001013|Bilkheim|56414
07-001014|Bölsberg|57648
07-001015|Borod|57614
07-001016|Brandscheid|56459
07-001017|Bretthausen|56479
07-001018|Dreifelden|57629
07-001019|Dreisbach|56472
07-001020|Elsoff (Westerwald)|56479
07-001021|Enspel|57647
07-001022|Ettinghausen|56244
07-001023|Ewighausen|56244
07-001024|Fehl-Ritzhausen|56472
07-001025|Gehlert|57627
07-001026|Gemünden|56459
07-001027|Giesenhausen|57612
07-001028|Girkenroth|56459
07-001029|Großseifen|56472
07-001030|Guckheim|56459
07-001031|Hachenburg|57627
07-001032|Härtlingen|56459
07-001033|Hahn bei Marienberg|56472
07-001034|Hahn am See|56244
07-001035|Halbs|56457
07-001036|Hardt|56472
07-001037|Hattert|57644
07-001038|Heimborn|57629
07-001039|Hellenhahn-Schellenberg|56479
07-001040|Hergenroth|56457
07-001041|Herschbach (Oberwesterwald)|56414
07-001042|Heuzert|57627
07-001043|Höchstenbach|57629
07-001044|Höhn|56462
07-001045|Hof|56472
07-001046|Homberg|56479
07-001047|Hüblingen|56479
07-001048|Irmtraut|56479
07-001049|Kaden|56459
07-001050|Kirburg|57629
07-001051|Kölbingen|56459
07-001052|Kroppach|57612
07-001053|Kuhnhöfen|56244
07-001054|Kundert|57629
07-001055|Langenbach bei Kirburg|57520
07-001056|Langenhahn|56459
07-001057|Lautzenbrücken|56472
07-001058|Liebenscheid|56479
07-001059|Limbach|57629
07-001060|Linden|57629
07-001061|Lochum|57629
07-001062|Luckenbach|57629
07-001063|Marzhausen|57627
07-001064|Merkelbach|57629
07-001065|Meudt|56414
07-001066|Mörlen|57583
07-001067|Mörsbach|57629
07-001068|Molsberg|56414
07-001069|Mudenbach|57614
07-001070|Mündersbach|56271
07-001071|Müschenbach|57629
07-001072|Neunkhausen|57520
07-001073|Neunkirchen|56479
07-001074|Neustadt/ Westerwald|56479
07-001075|Niederahr|56414
07-001076|Niederroßbach|56479
07-001077|Niedersayn|56244
07-001078|Nister|57645
07-001079|Nisterau|56472
07-001080|Nister-Möhrendorf|56477
07-001081|Nistertal|57647
07-001082|Norken|57629
07-001083|Oberahr|56414
07-001084|Oberrod|56479
07-001085|Oberroßbach|56479
07-001086|Pottum|56459
07-001087|Rehe|56479
07-001088|Rennerod|56477
07-001089|Roßbach|56271
07-001090|Rotenhain|56459
07-001091|Rothenbach|56459
07-001092|Salz|56414
07-001093|Salzburg|56479
07-001094|Seck|56479
07-001095|Stahlhofen am Wiesensee|56459
07-001096|Steinebach an der Wied|57629
07-001097|Stein-Neukirch|56479
07-001098|Stein-Wingert|57629
07-001099|Stockhausen-Illfurth|56472
07-001100|Stockum-Püschen|56459
07-001101|Streithausen|57629
07-001102|Unnau|57648
07-001103|Wahlrod|57614
07-001104|Waigandshain|56477
07-001105|Waldmühlen|56479
07-001106|Wallmerod|56414
07-001107|Weidenhahn|56244
07-001108|Welkenbach|57644
07-001109|Weltersburg|56459
07-001110|Westerburg|56457
07-001111|Westernohe|56479
07-001112|Wied|57629
07-001113|Willingen|56479
07-001114|Willmenrod|56459
07-001115|Winkelbach|57644
07-001116|Winnen|56459
07-001117|Zehnhausen bei Rennerod|56477
07-001118|Zehnhausen bei Wallmerod|56414
07-001119|Elbingen|56459
07-001120|Mähren|56459
07-001121|Trier|54290
07-001122|Trier|54292
07-001123|Trier|54293
07-001124|Trier|54294
07-001125|Trier|54295
07-001126|Trier|54296
07-001127|Altrich|54518
07-001128|Arenrath|54518
07-001129|Bausendorf|54538
07-001130|Bengel|54538
07-001131|Berglicht|54426
07-001132|Bergweiler|54518
07-001133|Bernkastel-Kues|54470
07-001134|Bettenfeld|54533
07-001135|Binsfeld|54518
07-001136|Bruch|54518
07-001137|Burg (Mosel)|56843
07-001138|Burgen|54472
07-001139|Brauneberg|54472
07-001140|Burtscheid|54424
07-001141|Deuselbach|54411
07-001142|Dhronecken|54426
07-001143|Diefenbach|54538
07-001144|Dierfeld|54533
07-001145|Dierscheid|54523
07-001146|Dodenburg|54518
07-001147|Dreis|54518
07-001148|Eckfeld|54531
07-001149|Eisenschmitt|54533
07-001150|Enkirch|56850
07-001151|Erden|54492
07-001152|Esch|54518
07-001153|Etgert|54424
07-001154|Flußbach|54516
07-001155|Gielert|54424
07-001156|Gipperath|54533
07-001157|Gladbach|54518
07-001158|Gornhausen|54472
07-001159|Graach an der Mosel|54470
07-001160|Gräfendhron|54426
07-001161|Greimerath|54533
07-001162|Großlittgen|54534
07-001163|Hasborn|54533
07-001164|Heckenmünster|54518
07-001165|Heidweiler|54518
07-001166|Hetzerath|54523
07-001167|Hilscheid|54426
07-001168|Hochscheid|54472
07-001169|Hontheim|54538
07-001170|Horath|54497
07-001171|Hupperath|54518
07-001172|Immert|54426
07-001173|Karl|54534
07-001174|Kesten|54518
07-001175|Kinderbeuern|54538
07-001176|Kinheim|54538
07-001177|Klausen|54524
07-001178|Kleinich|54483
07-001179|Kommen|54472
07-001180|Kröv|54536
07-001181|Laufeld|54533
07-001182|Lieser|54470
07-001183|Lösnich|54492
07-001184|Longkamp|54472
07-001185|Lückenburg|54424
07-001186|Malborn|54426
07-001187|Manderscheid|54531
07-001188|Maring-Noviand|54484
07-001189|Meerfeld|54531
07-001190|Merschbach|54426
07-001191|Minderlittgen|54518
07-001192|Piesport|54498
07-001193|Monzelfeld|54472
07-001194|Mülheim an der Mosel|54486
07-001195|Musweiler|54534
07-001196|Neumagen-Dhron|54347
07-001197|Neunkirchen|54426
07-001198|Niederöfflingen|54533
07-001199|Niederscheidweiler|54533
07-001200|Oberöfflingen|54533
07-001201|Oberscheidweiler|54533
07-001202|Osann-Monzel|54518
07-001203|Pantenburg|54531
07-001204|Minheim|54518
07-001205|Platten|54518
07-001206|Plein|54518
07-001207|Reil|56861
07-001208|Rivenich|54518
07-001209|Rorodt|54411
07-001210|Salmtal|54528
07-001211|Schladt|54534
07-001212|Schönberg|54426
07-001213|Schwarzenborn|54533
07-001214|Sehlem|54518
07-001215|Starkenburg|56843
07-001216|Talling|54426
07-001217|Thalfang|54424
07-001218|Traben-Trarbach|56841
07-001219|Ürzig|54539
07-001220|Veldenz|54472
07-001221|Wallscheid|54531
07-001222|Willwerscheid|54533
07-001223|Wintrich|54487
07-001224|Wittlich|54516
07-001225|Zeltingen-Rachtig|54492
07-001226|Breit|54426
07-001227|Büdlich|54426
07-001228|Heidenburg|54426
07-001229|Lötzbeuren|56843
07-001230|Irmenach|56843
07-001231|Morbach|54497
07-001232|Landscheid|54526
07-001233|Niersbach|54518
07-001234|Affler|54689
07-001235|Alsdorf|54668
07-001236|Altscheid|54636
07-001237|Ammeldingen an der Our|54675
07-001238|Ammeldingen bei Neuerburg|54673
07-001239|Auw an der Kyll|54664
07-001240|Badem|54657
07-001241|Bauler|54673
07-001242|Baustert|54636
07-001243|Beilingen|54662
07-001244|Berkoth|54673
07-001245|Berscheid|54673
07-001246|Bettingen|54646
07-001247|Bickendorf|54636
07-001248|Biersdorf am See|54636
07-001249|Biesdorf|54675
07-001250|Birtlingen|54634
07-001251|Bitburg|54634
07-001252|Bollendorf|54669
07-001253|Brecht|54636
07-001254|Brimingen|54646
07-001255|Burg|54646
07-001256|Dahlem|54636
07-001257|Dauwelshausen|54673
07-001258|Dockendorf|54636
07-001259|Dudeldorf|54647
07-001260|Echternacherbrück|54668
07-001261|Echtershausen|54636
07-001262|Ehlenz|54636
07-001263|Emmelbaum|54673
07-001264|Enzen|54646
07-001265|Ernzen|54668
07-001266|Eßlingen|54636
07-001267|Etteldorf|54655
07-001268|Feilsdorf|54636
07-001269|Ferschweiler|54668
07-001270|Fischbach-Oberraden|54675
07-001271|Fließem|54636
07-001272|Geichlingen|54675
07-001273|Gemünd|54673
07-001274|Gentingen|54675
07-001275|Gindorf|54657
07-001276|Gondorf|54647
07-001277|Halsdorf|54646
07-001278|Hamm|54636
07-001279|Heilbach|54673
07-001280|Heilenbach|54636
07-001281|Herbstmühle|54673
07-001282|Herforst|54662
07-001283|Brimingen|54646
07-001284|Holsthum|54668
07-001285|Hommerdingen|54675
07-001286|Hosten|54664
07-001287|Hütten|54673
07-001288|Hütterscheid|54636
07-001289|Hüttingen an der Kyll|54636
07-001290|Hüttingen bei Lahr|54675
07-001291|Idenheim|54636
07-001292|Idesheim|54636
07-001293|Ingendorf|54636
07-001294|Irrel|54666
07-001295|Karlshausen|54673
07-001296|Kaschenbach|54668
07-001297|Keppeshausen|54673
07-001298|Körperich|54675
07-001299|Koxhausen|54673
07-001300|Kruchten|54675
07-001301|Kyllburg|54655
07-001302|Kyllburgweiler|54655
07-001303|Lahr|54675
07-001304|Leimbach|54673
07-001305|Ließem|54636
07-001306|Malberg|54655
07-001307|Malbergweich|54655
07-001308|Meckel|54636
07-001309|Menningen|54310
07-001310|Messerich|54636
07-001311|Mettendorf|54675
07-001312|Metterich|54634
07-001313|Minden|54310
07-001314|Mülbach|54636
07-001315|Muxerath|54673
07-001316|Nasingen|54673
07-001317|Nattenheim|54636
07-001318|Neidenbach|54657
07-001319|Neuerburg|54673
07-001320|Niedergeckler|54675
07-001321|Niederraden|54675
07-001322|Niederstedem|54634
07-001323|Niederweiler|54636
07-001324|Niederweis|54668
07-001325|Niehl|54646
07-001326|Nusbaum|54675
07-001327|Obergeckler|54675
07-001328|Oberstedem|54634
07-001329|Oberweiler|54636
07-001330|Oberweis|54636
07-001331|Olsdorf|54646
07-001332|Orsfeld|54655
07-001333|Utscheid|54675
07-001334|Peffingen|54668
07-001335|Philippsheim|54662
07-001336|Pickließem|54647
07-001337|Plascheid|54673
07-001338|Preist|54664
07-001339|Prümzurlay|54668
07-001340|Rittersdorf|54636
07-001341|Rodershausen|54673
07-001342|Röhl|54636
07-001343|Roth an der Our|54675
07-001344|Sankt Thomas|54655
07-001345|Schankweiler|54668
07-001346|Scharfbillig|54636
07-001347|Scheitenkorb|54673
07-001348|Scheuern|54673
07-001349|Schleid|54636
07-001350|Seffern|54636
07-001351|Sefferweich|54636
07-001352|Sevenig bei Neuerburg|54673
07-001353|Sinspelt|54675
07-001354|Speicher|54662
07-001355|Stockem|54646
07-001356|Sülm|54636
07-001357|Trimport|54636
07-001358|Übereisenbach|54689
07-001359|Uppershausen|54673
07-001360|Usch|54655
07-001361|Waldhof-Falkenstein|54673
07-001362|Wallendorf|54675
07-001363|Weidingen|54636
07-001364|Wettlingen|54646
07-001365|Wiersdorf|54636
07-001366|Wilsecker|54655
07-001367|Wolsfeld|54636
07-001368|Zweifelscheid|54673
07-001369|Arzfeld|54687
07-001370|Auw bei Prüm|54597
07-001371|Balesfeld|54597
07-001372|Bleialf|54608
07-001373|Brandscheid|54608
07-001374|Buchet|54608
07-001375|Büdesheim|54610
07-001376|Burbach|54597
07-001377|Dackscheid|54649
07-001378|Dahnen|54689
07-001379|Daleiden|54689
07-001380|Dasburg|54689
07-001381|Dingdorf|54614
07-001382|Eilscheid|54649
07-001383|Eisenach|54298
07-001384|Eschfeld|54619
07-001385|Euscheid|54597
07-001386|Feuerscheid|54597
07-001387|Fleringen|54597
07-001388|Giesdorf|54614
07-001389|Gilzem|54298
07-001390|Weinsheim|54595
07-001391|Gondenbrett|54595
07-001392|Gransdorf|54533
07-001393|Großkampenberg|54619
07-001394|Großlangenfeld|54608
07-001395|Habscheid|54597
07-001396|Hargarten|54649
07-001397|Harspelt|54617
07-001398|Heckhuscheid|54619
07-001399|Heisdorf|54614
07-001400|Herzfeld|54619
07-001401|Irrhausen|54689
07-001402|Jucken|54689
07-001403|Kesfeld|54619
07-001404|Kickeshausen|54689
07-001405|Kinzenburg|54597
07-001406|Kleinlangenfeld|54597
07-001407|Krautscheid|54673
07-001408|Lambertsberg|54649
07-001409|Lascheid|54597
07-001410|Lasel|54612
07-001411|Lauperath|54649
07-001412|Leidenborn|54619
07-001413|Lichtenborn|54619
07-001414|Lierfeld|54597
07-001415|Lünebach|54597
07-001416|Lützkampen|54617
07-001417|Manderscheid|54649
07-001418|Masthorn|54597
07-001419|Matzerath|54597
07-001420|Mauel|54649
07-001421|Merlscheid|54597
07-001422|Mützenich|54608
07-001423|Neuendorf|54597
07-001424|Neuheilenbach|54597
07-001425|Niederlauch|54614
07-001426|Niederpierscheid|54649
07-001427|Nimshuscheid|54612
07-001428|Nimsreuland|54614
07-001429|Oberkail|54533
07-001430|Oberlascheid|54608
07-001431|Oberlauch|54614
07-001432|Oberpierscheid|54649
07-001433|Olmscheid|54689
07-001434|Olzheim|54597
07-001435|Orenhofen|54298
07-001436|Orlenbach|54595
07-001437|Pintesfeld|54649
07-001438|Pittenbach|54595
07-001439|Plütscheid|54597
07-001440|Preischeid|54689
07-001441|Pronsfeld|54597
07-001442|Prüm|54595
07-001443|Reiff|54619
07-001444|Reipeldingen|54689
07-001445|Rommersheim|54597
07-001446|Roscheid|54619
07-001447|Roth bei Prüm|54597
07-001448|Schönecken|54614
07-001449|Schwirzheim|54597
07-001450|Seinsfeld|54655
07-001451|Seiwerath|54597
07-001452|Sellerich|54608
07-001453|Sengerich|54619
07-001454|Sevenig (Our)|54617
07-001455|Spangdahlem|54529
07-001456|Steinborn|54655
07-001457|Strickscheid|54597
07-001458|Wallersheim|54597
07-001459|Watzerath|54595
07-001460|Wawern|54612
07-001461|Waxweiler|54649
07-001462|Winringen|54614
07-001463|Winterscheid|54608
07-001464|Winterspelt|54616
07-001465|Zendscheid|54655
07-001466|Hersdorf|54597
07-001467|Üttfeld|54619
07-001468|Wißmannsdorf|54636
07-001469|Basberg|54578
07-001470|Beinhausen|54552
07-001471|Berlingen|54570
07-001472|Berndorf|54578
07-001473|Betteldorf|54570
07-001474|Birgel|54587
07-001475|Bleckhausen|54570
07-001476|Boxberg|54552
07-001477|Brockscheid|54552
07-001478|Darscheid|54552
07-001479|Demerath|54552
07-001480|Deudesfeld|54570
07-001481|Dockweiler|54552
07-001482|Dohm-Lammersdorf|54576
07-001483|Dreis-Brück|54552
07-001484|Ellscheid|54552
07-001485|Esch|54585
07-001486|Feusdorf|54584
07-001487|Gefell|54552
07-001488|Gerolstein|54568
07-001489|Gillenfeld|54558
07-001490|Gönnersdorf|54584
07-001491|Hillesheim|54576
07-001492|Hinterweiler|54570
07-001493|Hörscheid|54552
07-001494|Hörschhausen|54552
07-001495|Hohenfels-Essingen|54570
07-001496|Immerath|54552
07-001497|Jünkerath|54584
07-001498|Kalenborn-Scheuern|54570
07-001499|Katzwinkel|54552
07-001500|Kerpen (Eifel)|54578
07-001501|Kirchweiler|54570
07-001502|Kradenbach|54552
07-001503|Lissendorf|54587
07-001504|Mehren|54552
07-001505|Meisburg|54570
07-001506|Mückeln|54558
07-001507|Neichen|54552
07-001508|Nerdlen|54552
07-001509|Neroth|54570
07-001510|Niederstadtfeld|54570
07-001511|Oberbettingen|54578
07-001512|Oberehe-Stroheich|54578
07-001513|Oberstadtfeld|54570
07-001514|Pelm|54570
07-001515|Rockeskyll|54570
07-001516|Salm|54570
07-001517|Sarmersbach|54552
07-001518|Saxler|54558
07-001519|Schalkenmehren|54552
07-001520|Schönbach|54552
07-001521|Schutz|54570
07-001522|Steineberg|54552
07-001523|Steiningen|54552
07-001524|Strohn|54558
07-001525|Strotzbüsch|54552
07-001526|Udler|54552
07-001527|Üdersdorf|54552
07-001528|Üxheim|54579
07-001529|Utzerath|54552
07-001530|Wallenborn|54570
07-001531|Walsdorf|54578
07-001532|Weidenbach|54570
07-001533|Wiesbaum|54578
07-001534|Winkel (Eifel)|54558
07-001535|Arbach|56769
07-001536|Bereborn|56769
07-001537|Berenbach|56766
07-001538|Birresborn|54574
07-001539|Bodenbach|53539
07-001540|Bongard|53539
07-001541|Borler|53539
07-001542|Brücktal|53539
07-001543|Densborn|54570
07-001544|Drees|53520
07-001545|Duppach|54597
07-001546|Gelenberg|53539
07-001547|Gunderath|56767
07-001548|Hallschlag|54611
07-001549|Höchstberg|56767
07-001550|Horperath|56766
07-001551|Kaperich|56767
07-001552|Kelberg|53539
07-001553|Kerschenbach|54589
07-001554|Kirsbach|53539
07-001555|Kötterichen|56767
07-001556|Kolverath|56767
07-001557|Kopp|54574
07-001558|Lirstal|56767
07-001559|Mannebach|56769
07-001560|Mosbruch|56767
07-001561|Mürlenbach|54570
07-001562|Nitz|56729
07-001563|Nohn|54578
07-001564|Oberelz|56767
07-001565|Ormont|54597
07-001566|Reimerath|53539
07-001567|Retterath|56769
07-001568|Reuth|54597
07-001569|Sassen|56767
07-001570|Scheid|54611
07-001571|Schüller|54586
07-001572|Stadtkyll|54589
07-001573|Steffeln|54597
07-001574|Uersfeld|56767
07-001575|Ueß|56767
07-001576|Welcherath|53539
07-001577|Daun|54550
07-001578|Aach|54298
07-001579|Ayl|54441
07-001580|Baldringen|54314
07-001581|Bekond|54340
07-001582|Bescheid|54413
07-001583|Beuren (Hochwald)|54413
07-001584|Bonerath|54316
07-001585|Damflos|54413
07-001586|Detzem|54340
07-001587|Ensch|54340
07-001588|Farschweiler|54317
07-001589|Fell|54341
07-001590|Fisch|54439
07-001591|Föhren|54343
07-001592|Franzenheim|54316
07-001593|Freudenburg|54450
07-001594|Geisfeld|54413
07-001595|Greimerath|54314
07-001596|Grimburg|54413
07-001597|Gusenburg|54413
07-001598|Gusterath|54317
07-001599|Gutweiler|54317
07-001600|Heddert|54429
07-001601|Hentern|54314
07-001602|Herl|54317
07-001603|Hermeskeil|54411
07-001604|Hinzenburg|54316
07-001605|Hinzert-Pölert|54421
07-001606|Hockweiler|54316
07-001607|Holzerath|54316
07-001608|Igel|54298
07-001609|Irsch|54451
07-001610|Kanzem|54441
07-001611|Kasel|54317
07-001612|Kastel-Staadt|54441
07-001613|Kell am See|54427
07-001614|Kenn|54344
07-001615|Kirf|54441
07-001616|Klüsserath|54340
07-001617|Köwerich|54340
07-001618|Konz|54329
07-001619|Kordel|54306
07-001620|Korlingen|54317
07-001621|Lampaden|54316
07-001622|Langsur|54308
07-001623|Leiwen|54340
07-001624|Longuich|54340
07-001625|Lorscheid|54317
07-001626|Mandern|54429
07-001627|Mannebach|54441
07-001628|Mehring|54346
07-001629|Mertesdorf|54318
07-001630|Morscheid|54317
07-001631|Naurath (Eifel)|54340
07-001632|Naurath (Wald)|54426
07-001633|Newel|54309
07-001634|Nittel|54453
07-001635|Oberbillig|54331
07-001636|Ockfen|54441
07-001637|Ollmuth|54316
07-001638|Onsdorf|54456
07-001639|Osburg|54317
07-001640|Palzem|54439
07-001641|Paschel|54314
07-001642|Pellingen|54331
07-001643|Pluwig|54316
07-001644|Pölich|54340
07-001645|Ralingen|54310
07-001646|Rascheid|54413
07-001647|Reinsfeld|54421
07-001648|Riol|54340
07-001649|Riveris|54317
07-001650|Saarburg|54439
07-001651|Schillingen|54429
07-001652|Schleich|54340
07-001653|Schoden|54441
07-001654|Schömerich|54314
07-001655|Schöndorf|54316
07-001656|Longen|54338
07-001657|Schweich|54338
07-001658|Serrig|54455
07-001659|Sommerau|54317
07-001660|Taben-Rodt|54441
07-001661|Tawern|54456
07-001662|Temmels|54441
07-001663|Thörnich|54340
07-001664|Thomm|54317
07-001665|Trassem|54441
07-001666|Trierweiler|54311
07-001667|Vierherrenborn|54314
07-001668|Waldrach|54320
07-001669|Waldweiler|54429
07-001670|Wasserliesch|54332
07-001671|Wawern|54441
07-001672|Wellen|54441
07-001673|Wiltingen|54459
07-001674|Wincheringen|54457
07-001675|Zemmer|54313
07-001676|Zerf|54314
07-001677|Neuhütten|54422
07-001678|Züsch|54422
07-001679|Merzkirchen|54439
07-001680|Trittenheim|54349
07-001681|Welschbillig|54298
07-001682|Frankenthal (Pfalz)|67227
07-001683|Kaiserslautern|67655
07-001684|Kaiserslautern|67657
07-001685|Kaiserslautern|67659
07-001686|Kaiserslautern|67661
07-001687|Kaiserslautern|67661
07-001688|Kaiserslautern|67663
07-001689|Ludwigshafen am Rhein|67059
07-001690|Ludwigshafen am Rhein|67061
07-001691|Ludwigshafen am Rhein|67063
07-001692|Ludwigshafen am Rhein|67065
07-001693|Ludwigshafen am Rhein|67067
07-001694|Ludwigshafen am Rhein|67069
07-001695|Ludwigshafen am Rhein|67071
07-001696|Limburgerhof|67112
07-001697|Mainz|55116
07-001698|Mainz|55118
07-001699|Mainz|55120
07-001700|Mainz|55122
07-001701|Mainz|55124
07-001702|Mainz|55126
07-001703|Mainz|55127
07-001704|Mainz|55128
07-001705|Mainz|55129
07-001706|Mainz|55130
07-001707|Mainz|55131
07-001708|Neustadt an der Weinstraße|67433
07-001709|Neustadt an der Weinstraße|67434
07-001710|Neustadt an der Weinstraße|67435
07-001711|Pirmasens|66954
07-001712|Speyer|67166
07-001713|Speyer|67346
07-001714|Worms|67547
07-001715|Worms|67549
07-001716|Worms|67551
07-001717|Worms|67591
07-001718|Zweibrücken|66482
07-001719|Albig|55234
07-001720|Alsheim|67577
07-001721|Alzey|55232
07-001722|Armsheim|55288
07-001723|Bechenheim|55234
07-001724|Bechtheim|67595
07-001725|Bechtolsheim|55234
07-001726|Bermersheim vor der Höhe|55234
07-001727|Bermersheim|67593
07-001728|Biebelnheim|55234
07-001729|Hochborn|55234
07-001730|Bornheim|55237
07-001731|Dintesheim|55234
07-001732|Dittelsheim-Heßloch|67596
07-001733|Eckelsheim|55599
07-001734|Eich|67575
07-001735|Ensheim|55232
07-001736|Eppelsheim|55234
07-001737|Erbes-Büdesheim|55234
07-001738|Esselborn|55234
07-001739|Flörsheim-Dalsheim|67592
07-001740|Flomborn|55234
07-001741|Flonheim|55237
07-001742|Framersheim|55234
07-001743|Freimersheim|55234
07-001744|Frettenheim|67596
07-001745|Gabsheim|55288
07-001746|Gau-Bickelheim|55599
07-001747|Gau-Heppenheim|55234
07-001748|Gau-Odernheim|55239
07-001749|Gau-Weinheim|55578
07-001750|Gimbsheim|67578
07-001751|Gumbsheim|55597
07-001752|Gundersheim|67598
07-001753|Gundheim|67599
07-001754|Hamm am Rhein|67580
07-001755|Hangen-Weisheim|55234
07-001756|Hohen-Sülzen|67591
07-001757|Kettenheim|55234
07-001758|Lonsheim|55237
07-001759|Mauchenheim|67294
07-001760|Mettenheim|67582
07-001761|Mölsheim|67591
07-001762|Mörstadt|67591
07-001763|Monsheim|67590
07-001764|Monzernheim|55234
07-001765|Nack|55234
07-001766|Nieder-Wiesen|55234
07-001767|Ober-Flörsheim|55234
07-001768|Offenheim|55234
07-001769|Offstein|67591
07-001770|Worms|67550
07-001771|Osthofen|67574
07-001772|Partenheim|55288
07-001773|Saulheim|55291
07-001774|Schornsheim|55288
07-001775|Siefersheim|55599
07-001776|Spiesheim|55288
07-001777|Stein-Bockenheim|55599
07-001778|Wonsheim|55599
07-001779|Sulzheim|55286
07-001780|Udenheim|55288
07-001781|Vendersheim|55578
07-001782|Wachenheim|67591
07-001783|Wahlheim|55234
07-001784|Wallertheim|55578
07-001785|Wendelsheim|55234
07-001786|Westhofen|67593
07-001787|Wöllstein|55597
07-001788|Wörrstadt|55286
07-001789|Neuleiningen|67271
07-001790|Altleiningen|67317
07-001791|Bad Dürkheim|67098
07-001792|Kallstadt|67169
07-001793|Herxheim am Berg|67273
07-001794|Battenberg (Pfalz)|67271
07-001795|Bissersheim|67281
07-001796|Bobenheim am Berg|67273
07-001797|Kirchheim an der Weinstraße|67281
07-001798|Bockenheim an der Weinstraße|67278
07-001799|Carlsberg|67316
07-001800|Deidesheim|67146
07-001801|Dirmstein|67246
07-001802|Ebertsheim|67280
07-001803|Ellerstadt|67158
07-001804|Elmstein|67471
07-001805|Erpolzheim|67167
07-001806|Esthal|67472
07-001807|Forst an der Weinstraße|67147
07-001808|Frankeneck|67468
07-001809|Weisenheim am Sand|67256
07-001810|Friedelsheim|67159
07-001811|Gerolsheim|67229
07-001812|Gönnheim|67161
07-001813|Großkarlbach|67229
07-001814|Grünstadt|67269
07-001815|Haßloch|67454
07-001816|Hettenleidelheim|67310
07-001817|Freinsheim|67251
07-001818|Kindenheim|67271
07-001819|Kleinkarlbach|67271
07-001820|Lambrecht (Pfalz)|67466
07-001821|Laumersheim|67229
07-001822|Lindenberg|67473
07-001823|Meckenheim|67149
07-001824|Mertesheim|67271
07-001825|Neidenfels|67468
07-001826|Niederkirchen bei Deidesheim|67150
07-001827|Obersülzen|67271
07-001828|Obrigheim (Pfalz)|67283
07-001829|Quirnheim|67280
07-001830|Ruppertsberg|67152
07-001831|Tiefenthal|67311
07-001832|Wachenheim an der Weinstraße|67157
07-001833|Wattenheim|67319
07-001834|Weidenthal|67475
07-001835|Weisenheim am Berg|67273
07-001836|Dackenheim|67273
07-001837|Albisheim (Pfrimm)|67308
07-001838|Alsenz|67821
07-001839|Bayerfeld-Steckweiler|67822
07-001840|Bennhausen|67808
07-001841|Biedesheim|67308
07-001842|Bischheim|67294
07-001843|Bisterschied|67806
07-001844|Börrstadt|67725
07-001845|Bolanden|67295
07-001846|Breunigweiler|67725
07-001847|Bubenheim|67308
07-001848|Dannenfels|67814
07-001849|Dielkirchen|67811
07-001850|Dörrmoschel|67806
07-001851|Dreisen|67816
07-001852|Einselthum|67308
07-001853|Eisenberg (Pfalz)|67304
07-001854|Falkenstein|67808
07-001855|Finkenbach-Gersweiler|67822
07-001856|Gauersheim|67294
07-001857|Gaugrehweiler|67822
07-001858|Gehrweiler|67724
07-001859|Gerbach|67813
07-001860|Göllheim|67307
07-001861|Gonbach|67724
07-001862|Gundersweiler|67724
07-001863|Höringen|67724
07-001864|Ilbesheim|67294
07-001865|Immesheim|67308
07-001866|Imsbach|67817
07-001867|Imsweiler|67808
07-001868|Jakobsweiler|67814
07-001869|Kalkofen|67822
07-001870|Katzenbach|67806
07-001871|Kerzenheim|67304
07-001872|Kirchheimbolanden|67292
07-001873|Kriegsfeld|67819
07-001874|Lautersheim|67308
07-001875|Lohnsfeld|67727
07-001876|Mannweiler-Cölln|67822
07-001877|Marnheim|67297
07-001878|Mörsfeld|67808
07-001879|Morschheim|67294
07-001880|Münchweiler an der Alsenz|67728
07-001881|Münsterappel|67822
07-001882|Niederhausen an der Appel|67822
07-001883|Niedermoschel|67822
07-001884|Oberhausen an der Appel|67822
07-001885|Obermoschel|67823
07-001886|Oberndorf|67821
07-001887|Oberwiesen|67294
07-001888|Orbis|67294
07-001889|Ottersheim|67308
07-001890|Ramsen|67305
07-001891|Ransweiler|67808
07-001892|Rittersheim|67294
07-001893|Rüssingen|67308
07-001894|Ruppertsecken|67808
07-001895|Sankt Alban|67813
07-001896|Schiersfeld|67823
07-001897|Schönborn|67808
07-001898|Schweisweiler|67808
07-001899|Sippersfeld|67729
07-001900|Sitters|67823
07-001901|Stahlberg|67808
07-001902|Standenbühl|67816
07-001903|Steinbach am Donnersberg|67808
07-001904|Stetten|67294
07-001905|Teschenmoschel|67806
07-001906|Unkenbach|67823
07-001907|Waldgrehweiler|67822
07-001908|Wartenberg-Rohrbach|67681
07-001909|Weitersweiler|67808
07-001910|Winterborn|67822
07-001911|Würzweiler|67808
07-001912|Rathskirchen|67744
07-001913|Reichsthal|67759
07-001914|Seelen|67744
07-001915|Zellertal|67308
07-001916|Rockenhausen|67806
07-001917|Winnweiler|67722
07-001918|Bellheim|76756
07-001919|Berg (Pfalz)|76768
07-001920|Erlenbach bei Kandel|76872
07-001921|Freckenfeld|76872
07-001922|Freisbach|67361
07-001923|Germersheim|76726
07-001924|Hagenbach|76767
07-001925|Hatzenbühl|76770
07-001926|Hördt|76771
07-001927|Jockgrim|76751
07-001928|Kandel|76870
07-001929|Knittelsheim|76879
07-001930|Kuhardt|76773
07-001931|Leimersheim|76774
07-001932|Lingenfeld|67360
07-001933|Lustadt|67363
07-001934|Minfeld|76872
07-001935|Neuburg am Rhein|76776
07-001936|Neupotz|76777
07-001937|Ottersheim bei Landau|76879
07-001938|Rheinzabern|76764
07-001939|Rülzheim|76761
07-001940|Scheibenhardt|76779
07-001941|Schwegenheim|67365
07-001942|Steinweiler|76872
07-001943|Vollmersweiler|76744
07-001944|Weingarten (Pfalz)|67366
07-001945|Westheim (Pfalz)|67368
07-001946|Winden|76872
07-001947|Zeiskam|67378
07-001948|Wörth am Rhein|76744
07-001949|Bann|66851
07-001950|Bruchmühlbach-Miesau|66892
07-001951|Enkenbach-Alsenborn|67677
07-001952|Erzenhausen|67685
07-001953|Eulenbis|67685
07-001954|Fischbach|67693
07-001955|Frankelbach|67737
07-001956|Frankenstein|67468
07-001957|Gerhardsbrunn|66894
07-001958|Hauptstuhl|66851
07-001959|Heiligenmoschel|67699
07-001960|Hirschhorn/ Pfalz|67732
07-001961|Hochspeyer|67691
07-001962|Hütschenhausen|66882
07-001963|Katzweiler|67734
07-001964|Kindsbach|66862
07-001965|Kollweiler|66879
07-001966|Kottweiler-Schwanden|66879
07-001967|Krickenbach|67706
07-001968|Landstuhl|66849
07-001969|Linden|66851
07-001970|Mackenbach|67686
07-001971|Mehlbach|67735
07-001972|Mehlingen|67678
07-001973|Mittelbrunn|66851
07-001974|Neuhemsbach|67680
07-001975|Niederkirchen|67700
07-001976|Niedermohr|66879
07-001977|Oberarnbach|66851
07-001978|Olsbrücken|67737
07-001979|Otterbach|67731
07-001980|Otterberg|67697
07-001981|Queidersbach|66851
07-001982|Ramstein-Miesenbach|66877
07-001983|Rodenbach|67688
07-001984|Schallodenbach|67701
07-001985|Schneckenhausen|67699
07-001986|Schwedelbach|67685
07-001987|Steinwenden|66879
07-001988|Stelzenberg|67705
07-001989|Sulzbachtal|67734
07-001990|Trippstadt|67705
07-001991|Waldleiningen|67693
07-001992|Weilerbach|67685
07-001993|Lambsborn|66894
07-001994|Langwieden|66894
07-001995|Martinshöhe|66894
07-001996|Schopp|67707
07-001997|Sembach|67681
07-001998|Reichenbach-Steegen|66879
07-001999|Adenbach|67742
07-002000|Albessen|66871
07-002001|Altenglan|66885
07-002002|Altenkirchen|66903
07-002003|Aschbach|67753
07-002004|Blaubach|66869
07-002005|Börsborn|66904
07-002006|Bosenbach|66887
07-002007|Breitenbach|66916
07-002008|Brücken (Pfalz)|66904
07-002009|Buborn|67742
07-002010|Cronenberg|67744
07-002011|Deimberg|67742
07-002012|Dennweiler-Frohnbach|66871
07-002013|Dittweiler|66903
07-002014|Dunzweiler|66916
07-002015|Ehweiler|66871
07-002016|Einöllen|67753
07-002017|Elzweiler|66887
07-002018|Erdesbach|66887
07-002019|Eßweiler|67754
07-002020|Etschberg|66871
07-002021|Föckelberg|66887
07-002022|Frohnhofen|66903
07-002023|Ginsweiler|67742
07-002024|Glanbrücken|66887
07-002025|Glan-Münchweiler|66907
07-002026|Gries|66903
07-002027|Grumbach|67745
07-002028|Haschbach am Remigiusberg|66871
07-002029|Hausweiler|67742
07-002030|Hefersweiler|67753
07-002031|Henschtal|66909
07-002032|Heinzenhausen|67742
07-002033|Herchweiler|66871
07-002034|Herren-Sulzbach|67742
07-002035|Herschweiler-Pettersheim|66909
07-002036|Hinzweiler|67756
07-002037|Hohenöllen|67744
07-002038|Homberg|67744
07-002039|Hoppstädten|67744
07-002040|Horschbach|66887
07-002041|Hüffler|66909
07-002042|Jettenbach|66887
07-002043|Kappeln|67744
07-002044|Kirrweiler|67744
07-002045|Körborn|66871
07-002046|Konken|66871
07-002047|Kreimbach-Kaulbach|67757
07-002048|Krottelbach|66909
07-002049|Kusel|66869
07-002050|Langenbach|66909
07-002051|Langweiler|67746
07-002052|Lauterecken|67742
07-002053|Lohnweiler|67744
07-002054|Medard|67744
07-002055|Merzweiler|67746
07-002056|Nanzdietschweiler|66909
07-002057|Nerzweiler|67749
07-002058|Neunkirchen am Potzberg|66887
07-002059|Niederalben|66887
07-002060|Niederstaufenbach|66879
07-002061|Nußbach|67759
07-002062|Oberalben|66871
07-002063|Oberstaufenbach|66879
07-002064|Oberweiler im Tal|67756
07-002065|Oberweiler-Tiefenbach|67752
07-002066|Odenbach|67748
07-002067|Offenbach-Hundheim|67749
07-002068|Ohmbach|66903
07-002069|Pfeffelbach|66871
07-002070|Rammelsbach|66887
07-002071|Rathsweiler|66887
07-002072|Rehweiler|66907
07-002073|Reichweiler|66871
07-002074|Reipoltskirchen|67753
07-002075|Relsberg|67753
07-002076|Rothselberg|67753
07-002077|Ruthweiler|66869
07-002078|Rutsweiler am Glan|66887
07-002079|Rutsweiler an der Lauter|67752
07-002080|Schellweiler|66869
07-002081|Schönenberg-Kübelberg|66901
07-002082|Selchenbach|66871
07-002083|Sankt Julian|66887
07-002084|Steinbach am Glan|66909
07-002085|Thallichtenberg|66871
07-002086|Theisbergstegen|66871
07-002087|Ulmet|66887
07-002088|Unterjeckenbach|67746
07-002089|Wahnwegen|66909
07-002090|Waldmohr|66914
07-002091|Welchweiler|66887
07-002092|Wiesweiler|67744
07-002093|Wolfstein|67752
07-002094|Bedesbach|66885
07-002095|Matzenbach|66909
07-002096|Quirnbach/ Pfalz|66909
07-002097|Böbingen|67482
07-002098|Bad Bergzabern|76887
07-002099|Barbelroth|76889
07-002100|Billigheim-Ingenheim|76831
07-002101|Birkenhördt|76889
07-002102|Gommersheim|67377
07-002103|Böllenborn|76887
07-002104|Bornheim|76879
07-002105|Walsheim|76833
07-002106|Frankweiler|76833
07-002107|Dernbach|76857
07-002108|Dierbach|76889
07-002109|Dörrenbach|76889
07-002110|Edenkoben|67480
07-002111|Rhodt unter Rietburg|76835
07-002112|Flemlingen|76835
07-002113|Eschbach|76831
07-002114|Essingen|76879
07-002115|Eußerthal|76857
07-002116|Albersweiler|76857
07-002117|Siebeldingen|76857
07-002118|Landau in der Pfalz|76829
07-002119|Freimersheim (Pfalz)|67482
07-002120|Böchingen|76833
07-002121|Gleisweiler|76835
07-002122|Gleiszellen-Gleishorbach|76889
07-002123|Göcklingen|76831
07-002124|Gossersweiler-Stein|76857
07-002125|Großfischlingen|67483
07-002126|Burrweiler|76835
07-002127|Hergersweiler|76872
07-002128|Herxheim bei Landau/ Pfalz|76863
07-002129|Herxheimweyher|76863
07-002130|Heuchelheim-Klingen|76831
07-002131|Hochstadt (Pfalz)|76879
07-002132|Impflingen|76831
07-002133|Insheim|76865
07-002134|Kapellen-Drusweiler|76889
07-002135|Kapsweyer|76889
07-002136|Venningen|67482
07-002137|Kleinfischlingen|67483
07-002138|Klingenmünster|76889
07-002139|Knöringen|76833
07-002140|Leinsweiler|76829
07-002141|Ilbesheim bei Landau in der Pfalz|76831
07-002142|Kirrweiler (Pfalz)|67489
07-002143|Münchweiler am Klingbach|76857
07-002144|Niederhorbach|76889
07-002145|Niederotterbach|76889
07-002146|Oberhausen|76887
07-002147|Oberotterbach|76889
07-002148|Oberschlettenbach|76889
07-002149|Offenbach an der Queich|76877
07-002150|Pleisweiler-Oberhofen|76889
07-002151|Ramberg|76857
07-002152|Ranschbach|76829
07-002153|Edesheim|67483
07-002154|Annweiler am Trifels|76855
07-002155|Rinnthal|76857
07-002156|Rohrbach|76865
07-002157|Maikammer|67487
07-002158|Sankt Martin|67487
07-002159|Schweigen-Rechtenbach|76889
07-002160|Schweighofen|76889
07-002161|Silz|76857
07-002162|Steinfeld|76889
07-002163|Altdorf|67482
07-002164|Völkersweiler|76857
07-002165|Vorderweidenthal|76889
07-002166|Waldhambach|76857
07-002167|Waldrohrbach|76857
07-002168|Wernersberg|76857
07-002169|Hainfeld|76835
07-002170|Roschbach|76835
07-002171|Weyher in der Pfalz|76835
07-002172|Birkweiler|76831
07-002173|Altrip|67122
07-002174|Beindersheim|67259
07-002175|Birkenheide|67134
07-002176|Bobenheim-Roxheim|67240
07-002177|Böhl-Iggelheim|67459
07-002178|Dannstadt-Schauernheim|67125
07-002179|Dudenhofen|67373
07-002180|Fußgönheim|67136
07-002181|Großniedesheim|67259
07-002182|Hanhofen|67374
07-002183|Harthausen|67376
07-002184|Heßheim|67258
07-002185|Heuchelheim bei Frankenthal|67259
07-002186|Hochdorf-Assenheim|67126
07-002187|Kleinniedesheim|67259
07-002188|Lambsheim|67245
07-002189|Limburgerhof|67117
07-002190|Maxdorf|67133
07-002191|Mutterstadt|67112
07-002192|Neuhofen|67141
07-002193|Otterstadt|67166
07-002194|Rödersheim-Gronau|67127
07-002195|Römerberg|67354
07-002196|Schifferstadt|67105
07-002197|Waldsee|67165
07-002198|Appenheim|55437
07-002199|Aspisheim|55459
07-002200|Bacharach|55422
07-002201|Badenheim|55576
07-002202|Bingen am Rhein|55411
07-002203|Bodenheim|55294
07-002204|Breitscheid|55422
07-002205|Bubenheim|55270
07-002206|Budenheim|55257
07-002207|Dalheim|55278
07-002208|Dexheim|55278
07-002209|Dienheim|55276
07-002210|Dolgesheim|55278
07-002211|Eimsheim|55278
07-002212|Engelstadt|55270
07-002213|Essenheim|55270
07-002214|Friesenheim|55278
07-002215|Gau-Algesheim|55435
07-002216|Gau-Bischofsheim|55296
07-002217|Gensingen|55457
07-002218|Grolsheim|55459
07-002219|Guntersblum|67583
07-002220|Hahnheim|55278
07-002221|Harxheim|55296
07-002222|Heidesheim am Rhein|55262
07-002223|Hillesheim|67586
07-002224|Horrweiler|55457
07-002225|Ingelheim am Rhein|55218
07-002226|Jugenheim in Rheinhessen|55270
07-002227|Klein-Winternheim|55270
07-002228|Köngernheim|55278
07-002229|Lörzweiler|55296
07-002230|Ludwigshöhe|55278
07-002231|Manubach|55413
07-002232|Mommenheim|55278
07-002233|Münster-Sarmsheim|55424
07-002234|Nackenheim|55299
07-002235|Niederheimbach|55413
07-002236|Nieder-Hilbersheim|55437
07-002237|Nieder-Olm|55268
07-002238|Nierstein|55283
07-002239|Oberdiebach|55413
07-002240|Oberheimbach|55413
07-002241|Ober-Hilbersheim|55437
07-002242|Ober-Olm|55270
07-002243|Ockenheim|55437
07-002244|Oppenheim|55276
07-002245|Sankt Johann|55578
07-002246|Schwabenheim an der Selz|55270
07-002247|Selzen|55278
07-002248|Sörgenloch|55270
07-002249|Sprendlingen|55576
07-002250|Stadecken-Elsheim|55271
07-002251|Trechtingshausen|55413
07-002252|Uelversheim|55278
07-002253|Undenheim|55278
07-002254|Wackernheim|55263
07-002255|Waldalgesheim|55425
07-002256|Weiler bei Bingen|55413
07-002257|Weinolsheim|55278
07-002258|Welgesheim|55576
07-002259|Wintersheim|67587
07-002260|Zornheim|55270
07-002261|Zotzenheim|55576
07-002262|Dorn-Dürkheim|67585
07-002263|Wolfsheim|55578
07-002264|Bobenthal|76891
07-002265|Busenberg|76891
07-002266|Clausen|66978
07-002267|Dahn|66994
07-002268|Darstein|76848
07-002269|Dimbach|76848
07-002270|Donsieders|66978
07-002271|Eppenbrunn|66957
07-002272|Erfweiler|66996
07-002273|Erlenbach bei Dahn|76891
07-002274|Fischbach bei Dahn|66996
07-002275|Geiselberg|67715
07-002276|Hauenstein|76846
07-002277|Heltersberg|67716
07-002278|Hermersberg|66919
07-002279|Herschberg|66919
07-002280|Hettenhausen|66919
07-002281|Hilst|66957
07-002282|Hinterweidenthal|66999
07-002283|Hirschthal|66996
07-002284|Höheinöd|66989
07-002285|Höheischweiler|66989
07-002286|Höhfröschen|66989
07-002287|Horbach|66851
07-002288|Kröppen|66957
07-002289|Leimen|66978
07-002290|Lemberg|66969
07-002291|Ludwigswinkel|66996
07-002292|Lug|76848
07-002293|Merzalben|66978
07-002294|Münchweiler an der Rodalb|66981
07-002295|Niederschlettenbach|76891
07-002296|Nothweiler|76891
07-002297|Nünschweiler|66989
07-002298|Obersimten|66957
07-002299|Petersberg|66989
07-002300|Rodalben|66976
07-002301|Rumbach|76891
07-002302|Ruppertsweiler|66957
07-002303|Saalstadt|66919
07-002304|Schauerberg|66919
07-002305|Schindhard|66996
07-002306|Schmalenberg|67718
07-002307|Schönau (Pfalz)|66996
07-002308|Schwanheim|76848
07-002309|Schweix|66957
07-002310|Spirkelbach|76848
07-002311|Steinalben|66851
07-002312|Thaleischweiler-Fröschen|66987
07-002313|Trulben|66957
07-002314|Vinningen|66957
07-002315|Waldfischbach-Burgalben|67714
07-002316|Weselberg|66919
07-002317|Wilgartswiesen|76848
07-002318|Althornbach|66484
07-002319|Battweiler|66484
07-002320|Bechhofen|66894
07-002321|Biedershausen|66917
07-002322|Bottenbach|66504
07-002323|Contwig|66497
07-002324|Dellfeld|66503
07-002325|Dietrichingen|66484
07-002326|Großbundenbach|66501
07-002327|Großsteinhausen|66484
07-002328|Hornbach|66500
07-002329|Käshofen|66894
07-002330|Kleinbundenbach|66501
07-002331|Kleinsteinhausen|66484
07-002332|Knopp-Labach|66917
07-002333|Krähenberg|66894
07-002334|Maßweiler|66506
07-002335|Mauschbach|66500
07-002336|Obernheim-Kirchenarnbach|66919
07-002337|Reifenberg|66507
07-002338|Riedelberg|66484
07-002339|Rieschweiler-Mühlbach|66509
07-002340|Rosenkopf|66894
07-002341|Schmitshausen|66484
07-002342|Wallhalben|66917
07-002343|Walshausen|66484
07-002344|Wiesbach|66894
07-002345|Winterbach (Pfalz)|66484
07-002346|Bruchweiler-Bärenbach|76891
07-002347|Bundenthal|76891
08-000001|Stuttgart|70173
08-000002|Stuttgart|70174
08-000003|Stuttgart|70176
08-000004|Stuttgart|70178
08-000005|Stuttgart|70180
08-000006|Stuttgart|70182
08-000007|Stuttgart|70184
08-000008|Stuttgart|70186
08-000009|Stuttgart|70188
08-000010|Stuttgart|70190
08-000011|Stuttgart|70191
08-000012|Stuttgart|70192
08-000013|Stuttgart|70193
08-000014|Stuttgart|70195
08-000015|Stuttgart|70197
08-000016|Stuttgart|70199
08-000017|Stuttgart|70327
08-000018|Stuttgart|70329
08-000019|Stuttgart|70372
08-000020|Stuttgart|70374
08-000021|Stuttgart|70376
08-000022|Stuttgart|70378
08-000023|Stuttgart|70435
08-000024|Stuttgart|70437
08-000025|Stuttgart|70439
08-000026|Stuttgart|70469
08-000027|Stuttgart|70499
08-000028|Stuttgart|70563
08-000029|Stuttgart|70565
08-000030|Stuttgart|70567
08-000031|Stuttgart|70569
08-000032|Stuttgart|70597
08-000033|Stuttgart|70599
08-000034|Stuttgart|70619
08-000035|Stuttgart|70629
08-000036|Stuttgart|70839
08-000037|Stuttgart|73760
08-000038|Stuttgart|73760
08-000039|Stuttgart|73765
08-000040|Aidlingen|71134
08-000041|Altdorf|71155
08-000042|Böblingen|71032
08-000043|Bondorf|71149
08-000044|Deckenpfronn|75392
08-000045|Ehningen|71139
08-000046|Gärtringen|71116
08-000047|Gäufelden|71126
08-000048|Herrenberg|71083
08-000049|Hildrizhausen|71157
08-000050|Holzgerlingen|71088
08-000051|Leonberg|71229
08-000052|Magstadt|71106
08-000053|Mötzingen|71159
08-000054|Nufringen|71154
08-000055|Renningen|71272
08-000056|Rutesheim|71277
08-000057|Schönaich|71101
08-000058|Sindelfingen|71063
08-000059|Sindelfingen|71065
08-000060|Sindelfingen|71067
08-000061|Sindelfingen|71069
08-000062|Sindelfingen|71069
08-000063|Steinenbronn|71144
08-000064|Waldenbuch|71111
08-000065|Weil der Stadt|71263
08-000066|Weil im Schönbuch|71093
08-000067|Weissach|71287
08-000068|Jettingen|71131
08-000069|Grafenau|71120
08-000070|Altbach|73776
08-000071|Altdorf|72655
08-000072|Altenriet|72657
08-000073|Baltmannsweiler|73666
08-000074|Bempflingen|72658
08-000075|Beuren|72660
08-000076|Bissingen an der Teck|73266
08-000077|Deizisau|73779
08-000078|Denkendorf|73770
08-000079|Dettingen unter Teck|73265
08-000080|Erkenbrechtsweiler|73268
08-000081|Esslingen am Neckar|73728
08-000082|Esslingen am Neckar|73730
08-000083|Esslingen am Neckar|73732
08-000084|Esslingen am Neckar|73733
08-000085|Esslingen am Neckar|73734
08-000086|Frickenhausen|72636
08-000087|Großbettlingen|72663
08-000088|Hochdorf|73269
08-000089|Holzmaden|73271
08-000090|Kirchheim unter Teck|73230
08-000091|Köngen|73257
08-000092|Kohlberg|72664
08-000093|Lichtenwald|73669
08-000094|Neckartailfingen|72666
08-000095|Neckartenzlingen|72654
08-000096|Neidlingen|73272
08-000097|Neuffen|72639
08-000098|Neuhausen auf den Fildern|73765
08-000099|Notzingen|73274
08-000100|Nürtingen|72622
08-000101|Oberboihingen|72644
08-000102|Ohmden|73275
08-000103|Owen|73277
08-000104|Plochingen|73207
08-000105|Reichenbach an der Fils|73262
08-000106|Schlaitdorf|72667
08-000107|Unterensingen|72669
08-000108|Weilheim an der Teck|73235
08-000109|Wendlingen am Neckar|73240
08-000110|Wernau (Neckar)|73249
08-000111|Wolfschlugen|72649
08-000112|Aichwald|73773
08-000113|Filderstadt|70794
08-000114|Stuttgart|70771
08-000115|Leinfelden-Echterdingen|70771
08-000116|Lenningen|73252
08-000117|Ostfildern|73760
08-000118|Aichtal|72631
08-000119|Adelberg|73099
08-000120|Aichelberg|73101
08-000121|Albershausen|73095
08-000122|Bad Ditzenbach|73342
08-000123|Bad Überkingen|73337
08-000124|Birenbach|73102
08-000125|Böhmenkirch|89558
08-000126|Börtlingen|73104
08-000127|Bad Boll|73087
08-000128|Deggingen|73326
08-000129|Donzdorf|73072
08-000130|Drackenstein|73345
08-000131|Dürnau|73105
08-000132|Ebersbach an der Fils|73061
08-000133|Eislingen/Fils|73054
08-000134|Eschenbach|73107
08-000135|Gammelshausen|73108
08-000136|Geislingen an der Steige|73312
08-000137|Gingen an der Fils|73333
08-000138|Göppingen|73033
08-000139|Göppingen|73035
08-000140|Göppingen|73037
08-000141|Gruibingen|73344
08-000142|Hattenhofen|73110
08-000143|Heiningen|73092
08-000144|Hohenstadt|73345
08-000145|Kuchen|73329
08-000146|Mühlhausen im Täle|73347
08-000147|Ottenbach|73113
08-000148|Rechberghausen|73098
08-000149|Salach|73084
08-000150|Schlat|73114
08-000151|Schlierbach|73278
08-000152|Süßen|73079
08-000153|Uhingen|73066
08-000154|Wäschenbeuren|73116
08-000155|Wangen|73117
08-000156|Wiesensteig|73349
08-000157|Zell unter Aichelberg|73119
08-000158|Lauterstein|73111
08-000159|Affalterbach|71563
08-000160|Asperg|71679
08-000161|Benningen am Neckar|71726
08-000162|Bönnigheim|74357
08-000163|Ditzingen|71254
08-000164|Eberdingen|71735
08-000165|Marbach am Neckar|71672
08-000166|Erdmannhausen|71729
08-000167|Erligheim|74391
08-000168|Freudental|74392
08-000169|Gemmrigheim|74376
08-000170|Gerlingen|70839
08-000171|Großbottwar|71723
08-000172|Hemmingen|71282
08-000173|Besigheim|74354
08-000174|Hessigheim|74394
08-000175|Kirchheim am Neckar|74366
08-000176|Kornwestheim|70806
08-000177|Löchgau|74369
08-000178|Ludwigsburg|71634
08-000179|Ludwigsburg|71636
08-000180|Ludwigsburg|71638
08-000181|Ludwigsburg|71640
08-000182|Ludwigsburg|71642
08-000183|Markgröningen|71706
08-000184|Möglingen|71696
08-000185|Mundelsheim|74395
08-000186|Murr|71711
08-000187|Oberriexingen|71739
08-000188|Oberstenfeld|71720
08-000189|Pleidelsheim|74385
08-000190|Schwieberdingen|71701
08-000191|Sersheim|74372
08-000192|Steinheim an der Murr|71711
08-000193|Tamm|71732
08-000194|Vaihingen an der Enz|71665
08-000195|Walheim|74399
08-000196|Sachsenheim|74343
08-000197|Ingersheim|74379
08-000198|Freiberg am Neckar|71691
08-000199|Bietigheim-Bissingen|74321
08-000200|Korntal-Münchingen|70825
08-000201|Remseck am Neckar|71686
08-000202|Alfdorf|73553
08-000203|Allmersbach im Tal|71573
08-000204|Althütte|71566
08-000205|Auenwald|71549
08-000206|Backnang|71522
08-000207|Burgstetten|71576
08-000208|Fellbach|70736
08-000209|Großerlach|71577
08-000210|Kaisersbach|73667
08-000211|Kirchberg an der Murr|71737
08-000212|Korb|71404
08-000213|Leutenbach|71397
08-000214|Murrhardt|71540
08-000215|Oppenweiler|71570
08-000216|Plüderhausen|73655
08-000217|Rudersberg|73635
08-000218|Schorndorf|73614
08-000219|Schwaikheim|71409
08-000220|Spiegelberg|71579
08-000221|Sulzbach an der Murr|71560
08-000222|Urbach|73660
08-000223|Waiblingen|71332
08-000224|Waiblingen|71334
08-000225|Waiblingen|71336
08-000226|Waiblingen|71404
08-000227|Waiblingen|73663
08-000228|Weissach im Tal|71554
08-000229|Welzheim|73642
08-000230|Winnenden|71364
08-000231|Winterbach|73650
08-000232|Aspach|71546
08-000233|Berglen|73663
08-000234|Remshalden|73630
08-000235|Weinstadt|71384
08-000236|Kernen im Remstal|71394
08-000237|Heilbronn|74072
08-000238|Heilbronn|74074
08-000239|Heilbronn|74076
08-000240|Heilbronn|74078
08-000241|Heilbronn|74080
08-000242|Heilbronn|74081
08-000243|Abstatt|74232
08-000244|Bad Friedrichshall|74177
08-000245|Bad Rappenau|74906
08-000246|Bad Wimpfen|74206
08-000247|Beilstein|71717
08-000248|Brackenheim|74336
08-000249|Cleebronn|74389
08-000250|Eberstadt|74246
08-000251|Ellhofen|74248
08-000252|Eppingen|75031
08-000253|Erlenbach|74235
08-000254|Flein|74223
08-000255|Gemmingen|75050
08-000256|Güglingen|74363
08-000257|Gundelsheim|74831
08-000258|Ilsfeld|74360
08-000259|Ittlingen|74930
08-000260|Jagsthausen|74249
08-000261|Kirchardt|74912
08-000262|Lauffen am Neckar|74348
08-000263|Lehrensteinsfeld|74251
08-000264|Leingarten|74211
08-000265|Löwenstein|74245
08-000266|Massenbachhausen|74252
08-000267|Möckmühl|74219
08-000268|Neckarsulm|74172
08-000269|Neckarwestheim|74382
08-000270|Neudenau|74861
08-000271|Neuenstadt am Kocher|74196
08-000272|Nordheim|74226
08-000273|Oedheim|74229
08-000274|Offenau|74254
08-000275|Pfaffenhofen|74397
08-000276|Roigheim|74255
08-000277|Schwaigern|74193
08-000278|Siegelsbach|74936
08-000279|Talheim|74388
08-000280|Untereisesheim|74257
08-000281|Untergruppenbach|74199
08-000282|Weinsberg|74189
08-000283|Widdern|74259
08-000284|Wüstenrot|71543
08-000285|Zaberfeld|74374
08-000286|Obersulm|74182
08-000287|Hardthausen am Kocher|74239
08-000288|Langenbrettach|74243
08-000289|Bretzfeld|74626
08-000290|Dörzbach|74677
08-000291|Forchtenberg|74670
08-000292|Ingelfingen|74653
08-000293|Krautheim|74238
08-000294|Künzelsau|74653
08-000295|Kupferzell|74635
08-000296|Mulfingen|74673
08-000297|Neuenstein|74632
08-000298|Niedernhall|74676
08-000299|Öhringen|74613
08-000300|Pfedelbach|74629
08-000301|Schöntal|74214
08-000302|Waldenburg|74638
08-000303|Weißbach|74679
08-000304|Zweiflingen|74639
08-000305|Blaufelden|74572
08-000306|Braunsbach|74542
08-000307|Bühlertann|74424
08-000308|Bühlerzell|74426
08-000309|Crailsheim|74564
08-000310|Fichtenberg|74427
08-000311|Gaildorf|74405
08-000312|Gerabronn|74582
08-000313|Ilshofen|74532
08-000314|Kirchberg an der Jagst|74592
08-000315|Langenburg|74595
08-000316|Mainhardt|74535
08-000317|Michelbach an der Bilz|74544
08-000318|Michelfeld|74545
08-000319|Oberrot|74420
08-000320|Obersontheim|74423
08-000321|Rot am See|74585
08-000322|Satteldorf|74589
08-000323|Schrozberg|74575
08-000324|Schwäbisch Hall|74523
08-000325|Sulzbach-Laufen|74429
08-000326|Untermünkheim|74547
08-000327|Vellberg|74541
08-000328|Wallhausen|74599
08-000329|Wolpertshausen|74549
08-000330|Rosengarten|74538
08-000331|Kreßberg|74594
08-000332|Fichtenau|74579
08-000333|Frankenhardt|74586
08-000334|Stimpfach|74597
08-000335|Assamstadt|97959
08-000336|Bad Mergentheim|97980
08-000337|Boxberg|97944
08-000338|Creglingen|97993
08-000339|Freudenberg|97896
08-000340|Großrinderfeld|97950
08-000341|Grünsfeld|97947
08-000342|Igersheim|97999
08-000343|Königheim|97953
08-000344|Külsheim|97900
08-000345|Niederstetten|97996
08-000346|Tauberbischofsheim|97941
08-000347|Weikersheim|97990
08-000348|Werbach|97956
08-000349|Wertheim|97877
08-000350|Wittighausen|97957
08-000351|Ahorn|74744
08-000352|Lauda-Königshofen|97922
08-000353|Dischingen|89561
08-000354|Gerstetten|89547
08-000355|Giengen an der Brenz|89537
08-000356|Heidenheim an der Brenz|89520
08-000357|Herbrechtingen|89542
08-000358|Hermaringen|89568
08-000359|Königsbronn|89551
08-000360|Nattheim|89564
08-000361|Niederstotzingen|89168
08-000362|Sontheim an der Brenz|89567
08-000363|Steinheim am Albuch|89555
08-000364|Abtsgmünd|73453
08-000365|Adelmannsfelden|73486
08-000366|Bartholomä|73566
08-000367|Böbingen an der Rems|73560
08-000368|Bopfingen|73441
08-000369|Durlangen|73568
08-000370|Ellenberg|73488
08-000371|Ellwangen (Jagst)|73479
08-000372|Eschach|73569
08-000373|Essingen|73457
08-000374|Göggingen|73571
08-000375|Gschwend|74417
08-000376|Heubach|73540
08-000377|Heuchlingen|73572
08-000378|Hüttlingen|73460
08-000379|Iggingen|73574
08-000380|Jagstzell|73489
08-000381|Kirchheim am Ries|73467
08-000382|Lauchheim|73466
08-000383|Leinzell|73575
08-000384|Lorch|73547
08-000385|Mögglingen|73563
08-000386|Schwäbisch Gmünd|73527
08-000387|Mutlangen|73557
08-000388|Neresheim|73450
08-000389|Neuler|73491
08-000390|Obergröningen|73569
08-000391|Oberkochen|73447
08-000392|Rosenberg|73494
08-000393|Ruppertshofen|73577
08-000394|Schechingen|73579
08-000395|Schwäbisch Gmünd|73072
08-000396|Schwäbisch Gmünd|73113
08-000397|Schwäbisch Gmünd|73113
08-000398|Schwäbisch Gmünd|73525
08-000399|Spraitbach|73565
08-000400|Stödtlen|73495
08-000401|Täferrot|73527
08-000402|Tannhausen|73497
08-000403|Unterschneidheim|73485
08-000404|Schwäbisch Gmünd|73529
08-000405|Waldstetten|73550
08-000406|Westhausen|73463
08-000407|Wört|73499
08-000408|Aalen|73430
08-000409|Aalen|73431
08-000410|Aalen|73432
08-000411|Aalen|73433
08-000412|Aalen|73434
08-000413|Rainau|73492
08-000414|Baden-Baden|76530
08-000415|Baden-Baden|76532
08-000416|Baden-Baden|76534
08-000417|Baden-Baden|76547
08-000418|Baden-Baden|77815
08-000419|Baden-Baden|77815
08-000420|Karlsruhe|76131
08-000421|Karlsruhe|76133
08-000422|Karlsruhe|76135
08-000423|Karlsruhe|76137
08-000424|Karlsruhe|76139
08-000425|Karlsruhe|76149
08-000426|Karlsruhe|76185
08-000427|Karlsruhe|76187
08-000428|Karlsruhe|76189
08-000429|Karlsruhe|76199
08-000430|Karlsruhe|76227
08-000431|Karlsruhe|76228
08-000432|Karlsruhe|76229
08-000433|Karlsruhe|76275
08-000434|Bretten|75015
08-000435|Bruchsal|76646
08-000436|Ettlingen|76275
08-000437|Forst|76694
08-000438|Gondelsheim|75053
08-000439|Hambrücken|76707
08-000440|Kronau|76709
08-000441|Kürnbach|75057
08-000442|Malsch|76316
08-000443|Marxzell|76359
08-000444|Oberderdingen|75038
08-000445|Östringen|76684
08-000446|Philippsburg|76661
08-000447|Sulzfeld|75056
08-000448|Ubstadt-Weiher|76698
08-000449|Walzbachtal|75045
08-000450|Weingarten (Baden)|76356
08-000451|Zaisenhausen|75059
08-000452|Karlsbad|76307
08-000453|Kraichtal|76703
08-000454|Graben-Neudorf|76676
08-000455|Bad Schönborn|76669
08-000456|Pfinztal|76327
08-000457|Eggenstein-Leopoldshafen|76344
08-000458|Karlsdorf-Neuthard|76689
08-000459|Linkenheim-Hochstetten|76351
08-000460|Waghäusel|68753
08-000461|Oberhausen-Rheinhausen|68794
08-000462|Rheinstetten|76287
08-000463|Stutensee|76297
08-000464|Waldbronn|76337
08-000465|Dettenheim|76706
08-000466|Au am Rhein|76474
08-000467|Bietigheim|76467
08-000468|Bischweier|76476
08-000469|Baden-Baden|77815
08-000470|Bühl|77815
08-000471|Bühlertal|77830
08-000472|Durmersheim|76448
08-000473|Elchesheim-Illingen|76477
08-000474|Forbach|76596
08-000475|Gaggenau|76571
08-000476|Gernsbach|76593
08-000477|Hügelsheim|76549
08-000478|Iffezheim|76473
08-000479|Kuppenheim|76456
08-000480|Lichtenau|77839
08-000481|Loffenau|76597
08-000482|Muggensturm|76461
08-000483|Ötigheim|76470
08-000484|Ottersweier|77833
08-000485|Rastatt|76437
08-000486|Sinzheim|76547
08-000487|Steinmauern|76479
08-000488|Weisenbach|76599
08-000489|Rheinmünster|77836
08-000490|Heidelberg|69115
08-000491|Heidelberg|69117
08-000492|Heidelberg|69118
08-000493|Heidelberg|69120
08-000494|Heidelberg|69121
08-000495|Heidelberg|69123
08-000496|Heidelberg|69124
08-000497|Heidelberg|69126
08-000498|Mannheim|68159
08-000499|Mannheim|68161
08-000500|Mannheim|68163
08-000501|Mannheim|68165
08-000502|Mannheim|68167
08-000503|Mannheim|68169
08-000504|Mannheim|68199
08-000505|Mannheim|68219
08-000506|Mannheim|68229
08-000507|Mannheim|68239
08-000508|Mannheim|68259
08-000509|Mannheim|68305
08-000510|Mannheim|68307
08-000511|Mannheim|68309
08-000512|Adelsheim|74740
08-000513|Aglasterhausen|74858
08-000514|Billigheim|74842
08-000515|Binau|74862
08-000516|Buchen (Odenwald)|74722
08-000517|Fahrenbach|74864
08-000518|Hardheim|74736
08-000519|Haßmersheim|74855
08-000520|Höpfingen|74746
08-000521|Hüffenhardt|74928
08-000522|Limbach|74838
08-000523|Mosbach|74821
08-000524|Mudau|69427
08-000525|Neckargerach|69437
08-000526|Neckarzimmern|74865
08-000527|Neunkirchen|74867
08-000528|Obrigheim|74847
08-000529|Osterburken|74706
08-000530|Rosenberg|74749
08-000531|Seckach|74743
08-000532|Walldürn|74731
08-000533|Zwingenberg|69439
08-000534|Ravenstein|74747
08-000535|Schefflenz|74850
08-000536|Schwarzach|74869
08-000537|Elztal|74834
08-000538|Waldbrunn|69429
08-000539|Altlußheim|68804
08-000540|Bammental|69245
08-000541|Dielheim|69234
08-000542|Dossenheim|69221
08-000543|Eberbach|69412
08-000544|Epfenbach|74925
08-000545|Eppelheim|69214
08-000546|Eschelbronn|74927
08-000547|Gaiberg|69251
08-000548|Heddesbach|69434
08-000549|Heddesheim|68542
08-000550|Heiligkreuzsteinach|69253
08-000551|Hemsbach|69502
08-000552|Hockenheim|68766
08-000553|Ilvesheim|68549
08-000554|Schwetzingen|68723
08-000555|Ketsch|68775
08-000556|Ladenburg|68526
08-000557|Laudenbach|69514
08-000558|Leimen|69181
08-000559|Malsch|69254
08-000560|Mauer|69256
08-000561|Meckesheim|74909
08-000562|Mühlhausen|69242
08-000563|Neckarbischofsheim|74924
08-000564|Neckargemünd|69151
08-000565|Neidenstein|74933
08-000566|Neulußheim|68809
08-000567|Nußloch|69226
08-000568|Oftersheim|68723
08-000569|Plankstadt|68723
08-000570|Rauenberg|69231
08-000571|Reichartshausen|74934
08-000572|Reilingen|68799
08-000573|Sandhausen|69207
08-000574|Schönau|69250
08-000575|Schönbrunn|69436
08-000576|Schriesheim|69198
08-000577|Sinsheim|74889
08-000578|Spechbach|74937
08-000579|Waibstadt|74915
08-000580|Walldorf|69190
08-000581|Weinheim|69469
08-000582|Wiesenbach|69257
08-000583|Wiesloch|69168
08-000584|Wilhelmsfeld|69259
08-000585|Zuzenhausen|74939
08-000586|Angelbachtal|74918
08-000587|St. Leon-Rot|68789
08-000588|Lobbach|74931
08-000589|Edingen-Neckarhausen|68535
08-000590|Brühl|68782
08-000591|Helmstadt-Bargen|74921
08-000592|Hirschberg an der Bergstraße|69493
08-000593|Pforzheim|75172
08-000594|Pforzheim|75173
08-000595|Pforzheim|75175
08-000596|Pforzheim|75177
08-000597|Pforzheim|75179
08-000598|Pforzheim|75180
08-000599|Pforzheim|75181
08-000600|Altensteig|72213
08-000601|Althengstett|75382
08-000602|Bad Liebenzell|75378
08-000603|Dobel|75335
08-000604|Ebhausen|72224
08-000605|Egenhausen|72227
08-000606|Enzklösterle|75337
08-000607|Gechingen|75391
08-000608|Haiterbach|72221
08-000609|Bad Herrenalb|76332
08-000610|Höfen an der Enz|75339
08-000611|Nagold|72202
08-000612|Neubulach|75387
08-000613|Neuweiler|75389
08-000614|Oberreichenbach|75394
08-000615|Ostelsheim|75395
08-000616|Rohrdorf|72229
08-000617|Schömberg|75328
08-000618|Simmersfeld|72226
08-000619|Simmozheim|75397
08-000620|Unterreichenbach|75399
08-000621|Bad Wildbad|75323
08-000622|Wildberg|72218
08-000623|Bad Teinach-Zavelstein|75385
08-000624|Calw|75365
08-000625|Birkenfeld|75217
08-000626|Eisingen|75239
08-000627|Engelsbrand|75331
08-000628|Friolzheim|71292
08-000629|Heimsheim|71296
08-000630|Illingen|75428
08-000631|Ispringen|75228
08-000632|Kieselbronn|75249
08-000633|Knittlingen|75438
08-000634|Maulbronn|75433
08-000635|Mönsheim|71297
08-000636|Mühlacker|75417
08-000637|Neuenbürg|75305
08-000638|Neuhausen|75242
08-000639|Niefern-Öschelbronn|75223
08-000640|Ötisheim|75443
08-000641|Sternenfels|75447
08-000642|Tiefenbronn|75233
08-000643|Wiernsheim|75446
08-000644|Wimsheim|71299
08-000645|Wurmberg|75449
08-000646|Keltern|75210
08-000647|Remchingen|75196
08-000648|Straubenhardt|75334
08-000649|Neulingen|75245
08-000650|Kämpfelbach|75236
08-000651|Ölbronn-Dürrn|75248
08-000652|Königsbach-Stein|75203
08-000653|Alpirsbach|72275
08-000654|Baiersbronn|72270
08-000655|Dornstetten|72280
08-000656|Empfingen|72186
08-000657|Eutingen im Gäu|72184
08-000658|Freudenstadt|72250
08-000659|Glatten|72293
08-000660|Grömbach|72294
08-000661|Horb am Neckar|72160
08-000662|Loßburg|72290
08-000663|Pfalzgrafenweiler|72285
08-000664|Schopfloch|72296
08-000665|Wörnersberg|72299
08-000666|Seewald|72297
08-000667|Waldachtal|72178
08-000668|Bad Rippoldsau-Schapbach|77776
08-000669|Freiburg im Breisgau|79098
08-000670|Freiburg im Breisgau|79102
08-000671|Freiburg im Breisgau|79104
08-000672|Freiburg im Breisgau|79106
08-000673|Freiburg im Breisgau|79108
08-000674|Freiburg im Breisgau|79110
08-000675|Freiburg im Breisgau|79111
08-000676|Freiburg im Breisgau|79112
08-000677|Freiburg im Breisgau|79114
08-000678|Freiburg im Breisgau|79115
08-000679|Freiburg im Breisgau|79117
08-000680|Au|79280
08-000681|Auggen|79424
08-000682|Bad Krozingen|79189
08-000683|Ballrechten-Dottingen|79282
08-000684|Bötzingen|79268
08-000685|Bollschweil|79283
08-000686|Breisach am Rhein|79206
08-000687|Breitnau|79874
08-000688|Buchenbach|79256
08-000689|Buggingen|79426
08-000690|Ebringen|79285
08-000691|Eichstetten am Kaiserstuhl|79356
08-000692|Eisenbach (Hochschwarzwald)|79871
08-000693|Eschbach|79427
08-000694|Feldberg (Schwarzwald)|79868
08-000695|Friedenweiler|79877
08-000696|Glottertal|79286
08-000697|Gottenheim|79288
08-000698|Gundelfingen|79194
08-000699|Hartheim am Rhein|79258
08-000700|Heitersheim|79423
08-000701|Heuweiler|79194
08-000702|Hinterzarten|79856
08-000703|Freiburg im Breisgau|79100
08-000704|Horben|79289
08-000705|Ihringen|79241
08-000706|Kirchzarten|79199
08-000707|Lenzkirch|79853
08-000708|Löffingen|79843
08-000709|Merdingen|79291
08-000710|Merzhausen|79249
08-000711|Müllheim|79379
08-000712|Badenweiler|79410
08-000713|Neuenburg am Rhein|79395
08-000714|Oberried|79254
08-000715|Pfaffenweiler|79292
08-000716|St. Märgen|79274
08-000717|St. Peter|79271
08-000718|Schallstadt|79227
08-000719|Schluchsee|79859
08-000720|Sölden|79294
08-000721|Staufen im Breisgau|79219
08-000722|Stegen|79252
08-000723|Sulzburg|79295
08-000724|Titisee-Neustadt|79822
08-000725|Umkirch|79224
08-000726|Wittnau|79299
08-000727|Münstertal/Schwarzwald|79244
08-000728|Ehrenkirchen|79238
08-000729|March|79232
08-000730|Vogtsburg im Kaiserstuhl|79235
08-000731|Bahlingen am Kaiserstuhl|79353
08-000732|Biederbach|79215
08-000733|Denzlingen|79211
08-000734|Elzach|79215
08-000735|Emmendingen|79312
08-000736|Endingen am Kaiserstuhl|79346
08-000737|Forchheim|79362
08-000738|Gutach im Breisgau|79261
08-000739|Herbolzheim|79336
08-000740|Kenzingen|79341
08-000741|Malterdingen|79364
08-000742|Reute|79276
08-000743|Riegel am Kaiserstuhl|79359
08-000744|Sasbach am Kaiserstuhl|79361
08-000745|Sexau|79350
08-000746|Simonswald|79263
08-000747|Teningen|79331
08-000748|Vörstetten|79279
08-000749|Weisweil|79367
08-000750|Wyhl am Kaiserstuhl|79369
08-000751|Rheinhausen|79365
08-000752|Freiamt|79348
08-000753|Winden im Elztal|79297
08-000754|Waldkirch|79183
08-000755|Achern|77855
08-000756|Appenweier|77767
08-000757|Bad Peterstal-Griesbach|77740
08-000758|Berghaupten|77791
08-000759|Biberach|77781
08-000760|Durbach|77770
08-000761|Ettenheim|77955
08-000762|Ringsheim|77975
08-000763|Fischerbach|77716
08-000764|Friesenheim|77948
08-000765|Gengenbach|77723
08-000766|Gutach (Schwarzwaldbahn)|77793
08-000767|Haslach im Kinzigtal|77716
08-000768|Hausach|77756
08-000769|Hofstetten|77716
08-000770|Hohberg|77749
08-000771|Hornberg|78132
08-000772|Kappelrodeck|77876
08-000773|Kehl|77694
08-000774|Kippenheim|77971
08-000775|Mahlberg|77972
08-000776|Lahr/Schwarzwald|77933
08-000777|Lautenbach|77794
08-000778|Sasbach|77880
08-000779|Lauf|77886
08-000780|Kappel-Grafenhausen|77966
08-000781|Meißenheim|77974
08-000782|Mühlenbach|77796
08-000783|Nordrach|77787
08-000784|Oberharmersbach|77784
08-000785|Oberkirch|77704
08-000786|Oberwolfach|77709
08-000787|Offenburg|77652
08-000788|Offenburg|77654
08-000789|Offenburg|77656
08-000790|Ohlsbach|77797
08-000791|Oppenau|77728
08-000792|Ortenberg|77799
08-000793|Ottenhöfen im Schwarzwald|77883
08-000794|Renchen|77871
08-000795|Rust|77977
08-000796|Sasbachwalden|77887
08-000797|Schuttertal|77978
08-000798|Schutterwald|77746
08-000799|Seebach|77889
08-000800|Seelbach|77960
08-000801|Steinach|77790
08-000802|Willstätt|77731
08-000803|Wolfach|77709
08-000804|Zell am Harmersbach|77736
08-000805|Schwanau|77963
08-000806|Neuried|77743
08-000807|Rheinau|77866
08-000808|Rheinau|77977
08-000809|Aichhalden|78733
08-000810|Bösingen|78662
08-000811|Dietingen|78661
08-000812|Dornhan|72175
08-000813|Dunningen|78655
08-000814|Epfendorf|78736
08-000815|Hardt|78739
08-000816|Lauterbach|78730
08-000817|Oberndorf am Neckar|78727
08-000818|Rottweil|78628
08-000819|Schenkenzell|77773
08-000820|Schiltach|77761
08-000821|Schramberg|78713
08-000822|Sulz am Neckar|72172
08-000823|Villingendorf|78667
08-000824|Vöhringen|72189
08-000825|Wellendingen|78669
08-000826|Zimmern ob Rottweil|78658
08-000827|Fluorn-Winzeln|78737
08-000828|Eschbronn|78664
08-000829|Deißlingen|78652
08-000830|Bad Dürrheim|78073
08-000831|Blumberg|78176
08-000832|Bräunlingen|78199
08-000833|Dauchingen|78083
08-000834|Donaueschingen|78166
08-000835|Furtwangen im Schwarzwald|78120
08-000836|Gütenbach|78148
08-000837|Hüfingen|78183
08-000838|Königsfeld im Schwarzwald|78126
08-000839|Mönchweiler|78087
08-000840|Niedereschach|78078
08-000841|St. Georgen im Schwarzwald|78112
08-000842|Schönwald im Schwarzwald|78141
08-000843|Schonach im Schwarzwald|78136
08-000844|Triberg im Schwarzwald|78098
08-000845|Tuningen|78609
08-000846|Villingen-Schwenningen|78052
08-000847|Unterkirnach|78089
08-000848|Vöhrenbach|78147
08-000849|Villingen-Schwenningen|78048
08-000850|Villingen-Schwenningen|78050
08-000851|Villingen-Schwenningen|78052
08-000852|Villingen-Schwenningen|78054
08-000853|Villingen-Schwenningen|78056
08-000854|Villingen-Schwenningen|78089
08-000855|Villingen-Schwenningen|78112
08-000856|Villingen-Schwenningen|78112
08-000857|Villingen-Schwenningen|78112
08-000858|Villingen-Schwenningen|78147
08-000859|Brigachtal|78086
08-000860|Aldingen|78554
08-000861|Bärenthal|78580
08-000862|Balgheim|78582
08-000863|Böttingen|78583
08-000864|Bubsheim|78585
08-000865|Buchheim|88637
08-000866|Deilingen|78586
08-000867|Denkingen|78588
08-000868|Dürbheim|78589
08-000869|Durchhausen|78591
08-000870|Egesheim|78592
08-000871|Fridingen an der Donau|78567
08-000872|Frittlingen|78665
08-000873|Geisingen|78187
08-000874|Gosheim|78559
08-000875|Gunningen|78594
08-000876|Hausen ob Verena|78595
08-000877|Immendingen|78194
08-000878|Irndorf|78597
08-000879|Königsheim|78598
08-000880|Kolbingen|78600
08-000881|Mahlstetten|78601
08-000882|Mühlheim an der Donau|78570
08-000883|Neuhausen ob Eck|78579
08-000884|Reichenbach am Heuberg|78564
08-000885|Renquishausen|78603
08-000886|Spaichingen|78549
08-000887|Talheim|78607
08-000888|Trossingen|78647
08-000889|Tuttlingen|78532
08-000890|Wehingen|78564
08-000891|Wurmlingen|78573
08-000892|Seitingen-Oberflacht|78606
08-000893|Rietheim-Weilheim|78604
08-000894|Emmingen-Liptingen|78576
08-000895|Aach|78267
08-000896|Allensbach|78476
08-000897|Allensbach|78476
08-000898|Büsingen am Hochrhein|78266
08-000899|Eigeltingen|78253
08-000900|Engen|78234
08-000901|Gaienhofen|78343
08-000902|Gailingen am Hochrhein|78262
08-000903|Gottmadingen|78244
08-000904|Hilzingen|78247
08-000905|Konstanz|78462
08-000906|Konstanz|78464
08-000907|Konstanz|78465
08-000908|Konstanz|78465
08-000909|Konstanz|78467
08-000910|Moos|78345
08-000911|Mühlingen|78357
08-000912|Öhningen|78337
08-000913|Radolfzell am Bodensee|78315
08-000914|Radolfzell am Bodensee|78315
08-000915|Reichenau|78479
08-000916|Reichenau|78479
08-000917|Singen (Hohentwiel)|78224
08-000918|Steißlingen|78256
08-000919|Stockach|78333
08-000920|Tengen|78250
08-000921|Volkertshausen|78269
08-000922|Hohenfels|78355
08-000923|Mühlhausen-Ehingen|78259
08-000924|Bodman-Ludwigshafen|78351
08-000925|Orsingen-Nenzingen|78359
08-000926|Rielasingen-Worblingen|78239
08-000927|Aitern|79677
08-000928|Bad Bellingen|79415
08-000929|Binzen|79589
08-000930|Böllen|79677
08-000931|Efringen-Kirchen|79588
08-000932|Eimeldingen|79591
08-000933|Fischingen|79592
08-000934|Fröhnd|79677
08-000935|Hasel|79686
08-000936|Hausen im Wiesental|79688
08-000937|Inzlingen|79594
08-000938|Kandern|79400
08-000939|Lörrach|79541
08-000940|Maulburg|79689
08-000941|Rheinfelden (Baden)|79618
08-000942|Rümmingen|79595
08-000943|Schallbach|79597
08-000944|Schliengen|79418
08-000945|Schönenberg|79677
08-000946|Schopfheim|79650
08-000947|Schwörstadt|79739
08-000948|Steinen|79585
08-000949|Todtnau|79674
08-000950|Schönau im Schwarzwald|79677
08-000951|Tunau|79677
08-000952|Utzenfeld|79694
08-000953|Weil am Rhein|79576
08-000954|Wembach|79677
08-000955|Wieden|79695
08-000956|Wittlingen|79599
08-000957|Zell im Wiesental|79669
08-000958|Malsburg-Marzell|79429
08-000959|Grenzach-Wyhlen|79639
08-000960|Häg-Ehrsberg|79685
08-000961|Kleines Wiesental|79692
08-000962|Albbruck|79774
08-000963|Bernau im Schwarzwald|79872
08-000964|Bonndorf im Schwarzwald|79848
08-000965|Dachsberg (Südschwarzwald)|79875
08-000966|Dettighofen|79802
08-000967|Dogern|79804
08-000968|Görwihl|79733
08-000969|Grafenhausen|79865
08-000970|Häusern|79837
08-000971|Herrischried|79737
08-000972|Höchenschwand|79862
08-000973|Hohentengen am Hochrhein|79801
08-000974|Ibach|79837
08-000975|Jestetten|79798
08-000976|Klettgau|79771
08-000977|Lauchringen|79787
08-000978|Laufenburg (Baden)|79725
08-000979|Lottstetten|79807
08-000980|Murg|79730
08-000981|Rickenbach|79736
08-000982|Bad Säckingen|79713
08-000983|St. Blasien|79837
08-000984|Stühlingen|79780
08-000985|Todtmoos|79682
08-000986|Wehr|79664
08-000987|Waldshut-Tiengen|79761
08-000988|Weilheim|79809
08-000989|Wutöschingen|79793
08-000990|Eggingen|79805
08-000991|Küssaberg|79790
08-000992|Wutach|79879
08-000993|Ühlingen-Birkendorf|79777
08-000994|Dettingen an der Erms|72581
08-000995|Eningen unter Achalm|72800
08-000996|Gomadingen|72532
08-000997|Grabenstetten|72582
08-000998|Grafenberg|72661
08-000999|Hayingen|72534
08-001000|Hülben|72584
08-001001|Mehrstetten|72537
08-001002|Metzingen|72555
08-001003|Münsingen|72525
08-001004|Pfronstetten|72539
08-001005|Pfullingen|72793
08-001006|Pliezhausen|72124
08-001007|Reutlingen|72124
08-001008|Reutlingen|72138
08-001009|Reutlingen|72555
08-001010|Reutlingen|72585
08-001011|Reutlingen|72760
08-001012|Reutlingen|72762
08-001013|Reutlingen|72764
08-001014|Reutlingen|72766
08-001015|Reutlingen|72768
08-001016|Reutlingen|72770
08-001017|Riederich|72585
08-001018|Trochtelfingen|72818
08-001019|Bad Urach|72574
08-001020|Wannweil|72827
08-001021|Zwiefalten|88529
08-001022|Walddorfhäslach|72141
08-001023|Römerstein|72587
08-001024|Engstingen|72829
08-001025|Hohenstein|72531
08-001026|Sonnenbühl|72820
08-001027|Lichtenstein|72805
08-001028|St. Johann|72813
08-001029|Gutsbezirk Münsingen|72525
08-001030|Bodelshausen|72411
08-001031|Dettenhausen|72135
08-001032|Dußlingen|72144
08-001033|Gomaringen|72810
08-001034|Hirrlingen|72145
08-001035|Kirchentellinsfurt|72138
08-001036|Kusterdingen|72127
08-001037|Mössingen|72116
08-001038|Nehren|72147
08-001039|Ofterdingen|72131
08-001040|Rottenburg am Neckar|72108
08-001041|Tübingen|72070
08-001042|Tübingen|72072
08-001043|Tübingen|72074
08-001044|Tübingen|72076
08-001045|Ammerbuch|72119
08-001046|Neustetten|72149
08-001047|Starzach|72181
08-001048|Balingen|72336
08-001049|Bisingen|72406
08-001050|Bitz|72475
08-001051|Burladingen|72393
08-001052|Dautmergen|72356
08-001053|Dormettingen|72358
08-001054|Dotternhausen|72359
08-001055|Geislingen|72351
08-001056|Grosselfingen|72415
08-001057|Haigerloch|72401
08-001058|Hausen am Tann|72361
08-001059|Hechingen|72379
08-001060|Jungingen|72417
08-001061|Meßstetten|72469
08-001062|Nusplingen|72362
08-001063|Obernheim|72364
08-001064|Rangendingen|72414
08-001065|Ratshausen|72365
08-001066|Rosenfeld|72348
08-001067|Schömberg|72355
08-001068|Straßberg|72479
08-001069|Weilen unter den Rinnen|72367
08-001070|Winterlingen|72474
08-001071|Zimmern unter der Burg|72369
08-001072|Albstadt|72461
08-001073|Ulm|89073
08-001074|Ulm|89075
08-001075|Ulm|89077
08-001076|Ulm|89079
08-001077|Ulm|89081
08-001078|Ulm|89081
08-001079|Allmendingen|89604
08-001080|Altheim|89605
08-001081|Altheim (Alb)|89174
08-001082|Amstetten|73340
08-001083|Asselfingen|89176
08-001084|Ballendorf|89177
08-001085|Beimerstetten|89179
08-001086|Berghülen|89180
08-001087|Bernstadt|89182
08-001088|Blaubeuren|89143
08-001089|Börslingen|89177
08-001090|Breitingen|89183
08-001091|Dietenheim|89165
08-001092|Dornstadt|89160
08-001093|Ehingen (Donau)|89584
08-001094|Emeringen|88499
08-001095|Emerkingen|89607
08-001096|Erbach|89155
08-001097|Griesingen|89608
08-001098|Grundsheim|89613
08-001099|Hausen am Bussen|89597
08-001100|Holzkirch|89183
08-001101|Hüttisheim|89185
08-001102|Illerrieden|89186
08-001103|Laichingen|89150
08-001104|Langenau|89129
08-001105|Lauterach|89584
08-001106|Lonsee|89173
08-001107|Merklingen|89188
08-001108|Munderkingen|89597
08-001109|Neenstetten|89189
08-001110|Nellingen|89191
08-001111|Nerenstetten|89129
08-001112|Oberdischingen|89610
08-001113|Obermarchtal|89611
08-001114|Oberstadion|89613
08-001115|Öllingen|89129
08-001116|Öpfingen|89614
08-001117|Rammingen|89192
08-001118|Rechtenstein|89611
08-001119|Rottenacker|89616
08-001120|Schelklingen|89601
08-001121|Schnürpflingen|89194
08-001122|Setzingen|89129
08-001123|Untermarchtal|89617
08-001124|Unterstadion|89619
08-001125|Unterwachingen|89597
08-001126|Weidenstetten|89197
08-001127|Westerheim|72589
08-001128|Westerstetten|89198
08-001129|Illerkirchberg|89171
08-001130|Staig|89195
08-001131|Heroldstatt|72535
08-001132|Balzheim|88481
08-001133|Blaustein|89134
08-001134|Achstetten|88480
08-001135|Alleshausen|88422
08-001136|Allmannsweiler|88348
08-001137|Altheim|88499
08-001138|Attenweiler|88448
08-001139|Bad Buchau|88422
08-001140|Bad Schussenried|88427
08-001141|Berkheim|88450
08-001142|Betzenweiler|88422
08-001143|Biberach an der Riß|88400
08-001144|Burgrieden|88483
08-001145|Dettingen an der Iller|88451
08-001146|Dürmentingen|88525
08-001147|Dürnau|88422
08-001148|Eberhardzell|88436
08-001149|Erlenmoos|88416
08-001150|Erolzheim|88453
08-001151|Ertingen|88521
08-001152|Hochdorf|88454
08-001153|Ingoldingen|88456
08-001154|Kanzach|88422
08-001155|Kirchberg an der Iller|88486
08-001156|Kirchdorf an der Iller|88457
08-001157|Langenenslingen|88515
08-001158|Laupheim|88471
08-001159|Maselheim|88437
08-001160|Mietingen|88487
08-001161|Mittelbiberach|88441
08-001162|Moosburg|88422
08-001163|Ochsenhausen|88416
08-001164|Oggelshausen|88422
08-001165|Riedlingen|88499
08-001166|Rot an der Rot|88430
08-001167|Schwendi|88477
08-001168|Seekirch|88422
08-001169|Steinhausen an der Rottum|88416
08-001170|Tannheim|88459
08-001171|Tiefenbach|88422
08-001172|Ummendorf|88444
08-001173|Unlingen|88527
08-001174|Uttenweiler|88524
08-001175|Wain|88489
08-001176|Warthausen|88447
08-001177|Schemmerhofen|88433
08-001178|Gutenzell-Hürbel|88484
08-001179|Bermatingen|88697
08-001180|Meersburg|88709
08-001181|Daisendorf|88718
08-001182|Eriskirch|88097
08-001183|Frickingen|88699
08-001184|Friedrichshafen|88045
08-001185|Friedrichshafen|88046
08-001186|Friedrichshafen|88048
08-001187|Hagnau am Bodensee|88709
08-001188|Heiligenberg|88633
08-001189|Immenstaad am Bodensee|88090
08-001190|Kressbronn am Bodensee|88079
08-001191|Langenargen|88085
08-001192|Markdorf|88677
08-001193|Meckenbeuren|88074
08-001194|Neukirch|88099
08-001195|Oberteuringen|88094
08-001196|Überlingen|88662
08-001197|Owingen|88696
08-001198|Salem|88682
08-001199|Sipplingen|78354
08-001200|Stetten|88719
08-001201|Tettnang|88069
08-001202|Uhldingen-Mühlhofen|88690
08-001203|Deggenhausertal|88693
08-001204|Achberg|88147
08-001205|Aichstetten|88317
08-001206|Aitrach|88319
08-001207|Altshausen|88361
08-001208|Amtzell|88279
08-001209|Aulendorf|88326
08-001210|Bad Waldsee|88339
08-001211|Bad Wurzach|88410
08-001212|Baienfurt|88255
08-001213|Baindt|88255
08-001214|Berg|88276
08-001215|Bergatreute|88368
08-001216|Bodnegg|88285
08-001217|Ebenweiler|88370
08-001218|Boms|88361
08-001219|Eichstegen|88361
08-001220|Fleischwangen|88373
08-001221|Grünkraut|88287
08-001222|Hoßkirch|88374
08-001223|Isny im Allgäu|88316
08-001224|Kißlegg|88353
08-001225|Königseggwald|88376
08-001226|Leutkirch im Allgäu|88299
08-001227|Ravensburg|88213
08-001228|Riedhausen|88377
08-001229|Schlier|88281
08-001230|Unterwaldhausen|88379
08-001231|Guggenhausen|88379
08-001232|Vogt|88267
08-001233|Waldburg|88289
08-001234|Wangen im Allgäu|88239
08-001235|Weingarten|88250
08-001236|Wilhelmsdorf|88271
08-001237|Wolfegg|88364
08-001238|Wolpertswende|88284
08-001239|Ebersbach-Musbach|88371
08-001240|Argenbühl|88260
08-001241|Horgenzell|88263
08-001242|Fronreute|88273
08-001243|Beuron|88631
08-001244|Bingen|72511
08-001245|Gammertingen|72501
08-001246|Herbertingen|88518
08-001247|Hettingen|72513
08-001248|Hohentengen|88367
08-001249|Illmensee|88636
08-001250|Inzigkofen|72514
08-001251|Krauchenwies|72505
08-001252|Leibertingen|88637
08-001253|Mengen|88512
08-001254|Meßkirch|88605
08-001255|Neufra|72419
08-001256|Ostrach|88356
08-001257|Pfullendorf|88630
08-001258|Bad Saulgau|88348
08-001259|Scheer|72516
08-001260|Schwenningen|72477
08-001261|Sigmaringen|72488
08-001262|Sigmaringendorf|72517
08-001263|Stetten am kalten Markt|72510
08-001264|Veringenstadt|72519
08-001265|Wald|88639
08-001266|Sauldorf|88605
08-001267|Herdwangen-Schönach|88634
09-000001|Ingolstadt|85049
09-000002|Ingolstadt|85051
09-000003|Ingolstadt|85053
09-000004|Ingolstadt|85055
09-000005|Ingolstadt|85057
09-000006|München|80331
09-000007|München|80333
09-000008|München|80335
09-000009|München|80336
09-000010|München|80337
09-000011|München|80339
09-000012|München|80469
09-000013|München|80538
09-000014|München|80539
09-000015|München|80634
09-000016|München|80636
09-000017|München|80637
09-000018|München|80638
09-000019|München|80639
09-000020|München|80686
09-000021|München|80687
09-000022|München|80689
09-000023|München|80796
09-000024|München|80797
09-000025|München|80799
09-000026|München|80802
09-000027|München|80803
09-000028|München|80804
09-000029|München|80805
09-000030|München|80807
09-000031|München|80809
09-000032|München|80933
09-000033|München|80935
09-000034|München|80937
09-000035|München|80939
09-000036|München|80992
09-000037|München|80993
09-000038|München|80995
09-000039|München|80997
09-000040|München|80999
09-000041|München|81241
09-000042|München|81243
09-000043|München|81245
09-000044|München|81247
09-000045|München|81249
09-000046|München|81369
09-000047|München|81371
09-000048|München|81373
09-000049|München|81375
09-000050|München|81377
09-000051|München|81379
09-000052|München|81475
09-000053|München|81476
09-000054|München|81477
09-000055|München|81479
09-000056|München|81539
09-000057|München|81541
09-000058|München|81543
09-000059|München|81545
09-000060|München|81547
09-000061|München|81549
09-000062|München|81667
09-000063|München|81669
09-000064|München|81671
09-000065|München|81673
09-000066|München|81675
09-000067|München|81677
09-000068|München|81679
09-000069|München|81735
09-000070|München|81737
09-000071|München|81739
09-000072|München|81825
09-000073|München|81827
09-000074|München|81829
09-000075|München|81925
09-000076|München|81927
09-000077|München|81929
09-000078|Rosenheim|83022
09-000079|Rosenheim|83024
09-000080|Rosenheim|83026
09-000081|Altötting|84503
09-000082|Burghausen|84489
09-000083|Burgkirchen a.d.Alz|84508
09-000084|Emmerting|84547
09-000085|Erlbach|84567
09-000086|Feichten a.d.Alz|84550
09-000087|Garching a.d.Alz|84518
09-000088|Haiming|84533
09-000089|Halsbach|84553
09-000090|Kastl|84556
09-000091|Kirchweidach|84558
09-000092|Marktl|84533
09-000093|Mehring|84561
09-000094|Neuötting|84524
09-000095|Perach|84567
09-000096|Pleiskirchen|84568
09-000097|Reischach|84571
09-000098|Stammham|84533
09-000099|Teising|84576
09-000100|Töging a.Inn|84513
09-000101|Tüßling|84577
09-000102|Tyrlaching|84558
09-000103|Unterneukirchen|84579
09-000104|Winhöring|84543
09-000105|Ainring|83404
09-000106|Anger|83454
09-000107|Bad Reichenhall|83435
09-000108|Bayerisch Gmain|83457
09-000109|Berchtesgaden|83471
09-000110|Bischofswiesen|83483
09-000111|Freilassing|83395
09-000112|Laufen|83410
09-000113|Marktschellenberg|83487
09-000114|Piding|83451
09-000115|Ramsau b.Berchtesgaden|83486
09-000116|Saaldorf-Surheim|83416
09-000117|Schneizlreuth|83458
09-000118|Schönau a.Königssee|83471
09-000119|Teisendorf|83317
09-000120|Eck|83471
09-000121|Schellenberger Forst|83471
09-000122|Bad Heilbrunn|83670
09-000123|Bichl|83673
09-000124|Bad Tölz|83646
09-000125|Dietramszell|83623
09-000126|Egling|82544
09-000127|Eurasburg|82547
09-000128|Gaißach|83674
09-000129|Geretsried|82538
09-000130|Greiling|83677
09-000131|Icking|82057
09-000132|Jachenau|83676
09-000133|Kochel a.See|82431
09-000134|Benediktbeuern|83671
09-000135|Königsdorf|82549
09-000136|Lenggries|83661
09-000137|Münsing|82541
09-000138|Reichersbeuern|83677
09-000139|Sachsenkam|83679
09-000140|Schlehdorf|82444
09-000141|Wackersberg|83646
09-000142|Wolfratshausen|82515
09-000143|Pupplinger Au|82544
09-000144|Wolfratshauser Forst|82538
09-000145|Altomünster|85250
09-000146|Bergkirchen|85232
09-000147|Dachau|85221
09-000148|Erdweg|85253
09-000149|Haimhausen|85778
09-000150|Hebertshausen|85241
09-000151|Karlsfeld|85757
09-000152|Markt Indersdorf|85229
09-000153|Odelzhausen|85235
09-000154|Petershausen|85238
09-000155|Pfaffenhofen a.d.Glonn|85235
09-000156|Röhrmoos|85244
09-000157|Schwabhausen|85247
09-000158|Sulzemoos|85254
09-000159|Hilgertshausen-Tandern|86567
09-000160|Vierkirchen|85256
09-000161|Weichs|85258
09-000162|Anzing|85646
09-000163|Aßling|85617
09-000164|Baiern|85625
09-000165|Bruck|85567
09-000166|Ebersberg|85560
09-000167|Egmating|85658
09-000168|Forstinning|85661
09-000169|Frauenneuharting|83553
09-000170|Glonn|85625
09-000171|Grafing b.München|85567
09-000172|Hohenlinden|85664
09-000173|Kirchseeon|85614
09-000174|Markt Schwaben|85570
09-000175|Moosach|85665
09-000176|Oberpframmern|85667
09-000177|Vaterstetten|85598
09-000178|Pliening|85652
09-000179|Poing|85586
09-000180|Emmering|83550
09-000181|Steinhöring|85643
09-000182|Zorneding|85604
09-000183|Anzinger Forst|85560
09-000184|Ebersberger Forst|85560
09-000185|Eglhartinger Forst|85614
09-000186|Adelschlag|85111
09-000187|Altmannstein|93336
09-000188|Beilngries|92339
09-000189|Böhmfeld|85113
09-000190|Buxheim|85114
09-000191|Denkendorf|85095
09-000192|Dollnstein|91795
09-000193|Egweil|85116
09-000194|Eichstätt|85072
09-000195|Eitensheim|85117
09-000196|Gaimersheim|85080
09-000197|Großmehring|85098
09-000198|Hepberg|85120
09-000199|Hitzhofen|85122
09-000200|Kinding|85125
09-000201|Kipfenberg|85110
09-000202|Kösching|85092
09-000203|Lenting|85101
09-000204|Mindelstetten|93349
09-000205|Mörnsheim|91804
09-000206|Nassenfels|85128
09-000207|Oberdolling|85129
09-000208|Pförring|85104
09-000209|Pollenfeld|85131
09-000210|Schernfeld|85132
09-000211|Stammham|85134
09-000212|Titting|85135
09-000213|Walting|85137
09-000214|Wellheim|91809
09-000215|Wettstetten|85139
09-000216|Haunstetter Forst|85125
09-000217|Berglern|85459
09-000218|Bockhorn|85461
09-000219|Buch a.Buchrain|85656
09-000220|Dorfen|84405
09-000221|Eitting|85462
09-000222|Erding|85435
09-000223|Finsing|85464
09-000224|Forstern|85659
09-000225|Fraunberg|85447
09-000226|Hohenpolding|84432
09-000227|Inning a.Holz|84416
09-000228|Isen|84424
09-000229|Kirchberg|84434
09-000230|Langenpreising|85465
09-000231|Lengdorf|84435
09-000232|Moosinning|85452
09-000233|Neuching|85467
09-000234|Oberding|85445
09-000235|Ottenhofen|85570
09-000236|Pastetten|85669
09-000237|Sankt Wolfgang|84427
09-000238|Steinkirchen|84439
09-000239|Taufkirchen (Vils)|84416
09-000240|Walpertskirchen|85469
09-000241|Wartenberg|85456
09-000242|Wörth|85457
09-000243|Allershausen|85391
09-000244|Attenkirchen|85395
09-000245|Au i.d.Hallertau|84072
09-000246|Eching|85386
09-000247|Rudelzhausen|84104
09-000248|Fahrenzhausen|85777
09-000249|Freising|85354
09-000250|Gammelsdorf|85408
09-000251|Haag a.d.Amper|85410
09-000252|Hallbergmoos|85399
09-000253|Hörgertshausen|85413
09-000254|Hohenkammer|85411
09-000255|Kirchdorf a.d.Amper|85414
09-000256|Kranzberg|85402
09-000257|Langenbach|85416
09-000258|Marzling|85417
09-000259|Mauern|85419
09-000260|Moosburg a.d.Isar|85368
09-000261|Nandlstadt|85405
09-000262|Neufahrn b.Freising|85375
09-000263|Paunzhausen|85307
09-000264|Wang|85368
09-000265|Wolfersdorf|85395
09-000266|Zolling|85406
09-000267|Adelshofen|82276
09-000268|Alling|82239
09-000269|Althegnenberg|82278
09-000270|Egenhofen|82281
09-000271|Eichenau|82223
09-000272|Emmering|82275
09-000273|Fürstenfeldbruck|82256
09-000274|Germering|82110
09-000275|Grafrath|82284
09-000276|Gröbenzell|82194
09-000277|Hattenhofen|82285
09-000278|Jesenwang|82287
09-000279|Kottgeisering|82288
09-000280|Landsberied|82290
09-000281|Maisach|82216
09-000282|Mammendorf|82291
09-000283|Mittelstetten|82293
09-000284|Moorenweis|82272
09-000285|Oberschweinbach|82294
09-000286|Olching|82140
09-000287|Puchheim|82178
09-000288|Schöngeising|82296
09-000289|Türkenfeld|82299
09-000290|Bad Kohlgrub|82433
09-000291|Bad Bayersoien|82435
09-000292|Eschenlohe|82438
09-000293|Ettal|82488
09-000294|Farchant|82490
09-000295|Garmisch-Partenkirchen|82467
09-000296|Grainau|82491
09-000297|Großweil|82439
09-000298|Krün|82494
09-000299|Mittenwald|82481
09-000300|Murnau a.Staffelsee|82418
09-000301|Oberammergau|82487
09-000302|Oberau|82496
09-000303|Ohlstadt|82441
09-000304|Riegsee|82418
09-000305|Saulgrub|82442
09-000306|Schwaigen|82445
09-000307|Seehausen a.Staffelsee|82418
09-000308|Spatzenhausen|82447
09-000309|Uffing a.Staffelsee|82449
09-000310|Unterammergau|82497
09-000311|Wallgau|82499
09-000312|Ettaler Forst|82467
09-000313|Apfeldorf|86974
09-000314|Denklingen|86920
09-000315|Dießen am Ammersee|86911
09-000316|Eching am Ammersee|82279
09-000317|Egling a.d.Paar|86492
09-000318|Eresing|86922
09-000319|Finning|86923
09-000320|Fuchstal|86925
09-000321|Geltendorf|82269
09-000322|Greifenberg|86926
09-000323|Hofstetten|86928
09-000324|Hurlach|86857
09-000325|Igling|86859
09-000326|Kaufering|86916
09-000327|Kinsau|86981
09-000328|Landsberg am Lech|86899
09-000329|Obermeitingen|86836
09-000330|Penzing|86929
09-000331|Vilgertshofen|86946
09-000332|Prittriching|86931
09-000333|Reichling|86934
09-000334|Rott|86935
09-000335|Scheuring|86937
09-000336|Schondorf am Ammersee|86938
09-000337|Schwifting|86940
09-000338|Pürgen|86932
09-000339|Thaining|86943
09-000340|Unterdießen|86944
09-000341|Utting am Ammersee|86919
09-000342|Weil|86947
09-000343|Windach|86949
09-000344|Ammersee|82211
09-000345|Bad Wiessee|83707
09-000346|Bayrischzell|83735
09-000347|Fischbachau|83730
09-000348|Gmund a.Tegernsee|83703
09-000349|Hausham|83734
09-000350|Holzkirchen|83607
09-000351|Irschenberg|83737
09-000352|Kreuth|83708
09-000353|Miesbach|83714
09-000354|Otterfing|83624
09-000355|Rottach-Egern|83700
09-000356|Schliersee|83727
09-000357|Tegernsee|83684
09-000358|Valley|83626
09-000359|Waakirchen|83666
09-000360|Warngau|83627
09-000361|Weyarn|83629
09-000362|Ampfing|84539
09-000363|Aschau a.Inn|84544
09-000364|Buchbach|84428
09-000365|Egglkofen|84546
09-000366|Erharting|84513
09-000367|Gars a.Inn|83536
09-000368|Haag i.OB|83527
09-000369|Heldenstein|84431
09-000370|Jettenbach|84555
09-000371|Kirchdorf|83527
09-000372|Kraiburg a.Inn|84559
09-000373|Lohkirchen|84494
09-000374|Maitenbeth|83558
09-000375|Mettenheim|84562
09-000376|Mühldorf a.Inn|84453
09-000377|Neumarkt-Sankt Veit|84494
09-000378|Niederbergkirchen|84494
09-000379|Niedertaufkirchen|84494
09-000380|Oberbergkirchen|84564
09-000381|Oberneukirchen|84565
09-000382|Obertaufkirchen|84419
09-000383|Polling|84570
09-000384|Rattenkirchen|84431
09-000385|Rechtmehring|83562
09-000386|Reichertsheim|84437
09-000387|Schönberg|84573
09-000388|Schwindegg|84419
09-000389|Taufkirchen|84574
09-000390|Unterreit|83567
09-000391|Waldkraiburg|84478
09-000392|Zangberg|84539
09-000393|Mühldorfer Hart|84539
09-000394|Aschheim|85609
09-000395|Baierbrunn|82065
09-000396|Brunnthal|85649
09-000397|Feldkirchen|85622
09-000398|Garching b.München|85748
09-000399|Gräfelfing|82166
09-000400|Grasbrunn|85630
09-000401|Grünwald|82031
09-000402|Haar|85540
09-000403|Höhenkirchen-Siegertsbrunn|85635
09-000404|Hohenbrunn|85662
09-000405|Ismaning|85737
09-000406|Kirchheim b.München|85551
09-000407|Neuried|82061
09-000408|Oberhaching|82041
09-000409|Oberschleißheim|85764
09-000410|Ottobrunn|85521
09-000411|Aying|85653
09-000412|Planegg|82152
09-000413|Pullach i.Isartal|82049
09-000414|Putzbrunn|85640
09-000415|Sauerlach|82054
09-000416|Schäftlarn|82069
09-000417|Straßlach-Dingharting|82064
09-000418|Taufkirchen|82024
09-000419|Neubiberg|85579
09-000420|Unterföhring|85774
09-000421|Unterhaching|82008
09-000422|Unterschleißheim|85716
09-000423|Forstenrieder Park|82061
09-000424|Grünwalder Forst|82064
09-000425|Perlacher Forst|82064
09-000426|Aresing|86561
09-000427|Berg im Gau|86562
09-000428|Bergheim|86673
09-000429|Brunnen|86564
09-000430|Burgheim|86666
09-000431|Ehekirchen|86676
09-000432|Gachenbach|86565
09-000433|Karlshuld|86668
09-000434|Karlskron|85123
09-000435|Langenmosen|86571
09-000436|Neuburg a.d.Donau|86633
09-000437|Oberhausen|86697
09-000438|Rennertshofen|86643
09-000439|Rohrenfels|86701
09-000440|Schrobenhausen|86529
09-000441|Königsmoos|86669
09-000442|Waidhofen|86579
09-000443|Weichering|86706
09-000444|Baar-Ebenhausen|85107
09-000445|Ernsgaden|85119
09-000446|Geisenfeld|85290
09-000447|Gerolsbach|85302
09-000448|Hettenshausen|85276
09-000449|Hohenwart|86558
09-000450|Ilmmünster|85304
09-000451|Jetzendorf|85305
09-000452|Manching|85077
09-000453|Münchsmünster|85126
09-000454|Pfaffenhofen a.d.Ilm|85276
09-000455|Pörnbach|85309
09-000456|Reichertshausen|85293
09-000457|Reichertshofen|85084
09-000458|Rohrbach|85296
09-000459|Scheyern|85298
09-000460|Schweitenkirchen|85301
09-000461|Vohburg a.d.Donau|85088
09-000462|Wolnzach|85283
09-000463|Amerang|83123
09-000464|Aschau i.Chiemgau|83229
09-000465|Babensham|83547
09-000466|Bad Aibling|83043
09-000467|Bernau a.Chiemsee|83233
09-000468|Brannenburg|83098
09-000469|Breitbrunn a.Chiemsee|83254
09-000470|Bruckmühl|83052
09-000471|Chiemsee|83209
09-000472|Edling|83533
09-000473|Eggstätt|83125
09-000474|Eiselfing|83549
09-000475|Bad Endorf|83093
09-000476|Bad Feilnbach|83075
09-000477|Feldkirchen-Westerham|83620
09-000478|Flintsbach a.Inn|83126
09-000479|Frasdorf|83112
09-000480|Griesstätt|83556
09-000481|Großkarolinenfeld|83109
09-000482|Gstadt a.Chiemsee|83257
09-000483|Halfing|83128
09-000484|Schechen|83135
09-000485|Höslwang|83129
09-000486|Kiefersfelden|83088
09-000487|Kolbermoor|83059
09-000488|Neubeuern|83115
09-000489|Nußdorf a.Inn|83131
09-000490|Oberaudorf|83080
09-000491|Pfaffing|83539
09-000492|Prien a.Chiemsee|83209
09-000493|Prutting|83134
09-000494|Ramerberg|83561
09-000495|Raubling|83064
09-000496|Riedering|83083
09-000497|Rimsting|83253
09-000498|Rohrdorf|83101
09-000499|Rott a.Inn|83543
09-000500|Samerberg|83122
09-000501|Schonstett|83137
09-000502|Söchtenau|83139
09-000503|Soyen|83564
09-000504|Stephanskirchen|83071
09-000505|Tuntenhausen|83104
09-000506|Vogtareuth|83569
09-000507|Wasserburg a.Inn|83512
09-000508|Albaching|83544
09-000509|Rotter Forst-Nord|83104
09-000510|Rotter Forst-Süd|83104
09-000511|Berg|82335
09-000512|Andechs|82346
09-000513|Feldafing|82340
09-000514|Gauting|82131
09-000515|Gilching|82205
09-000516|Herrsching a.Ammersee|82211
09-000517|Inning a.Ammersee|82266
09-000518|Krailling|82152
09-000519|Seefeld|82229
09-000520|Pöcking|82343
09-000521|Starnberg|82319
09-000522|Tutzing|82327
09-000523|Weßling|82234
09-000524|Wörthsee|82237
09-000525|Starnberger See|82541
09-000526|Altenmarkt a.d.Alz|83352
09-000527|Bergen|83346
09-000528|Chieming|83339
09-000529|Engelsberg|84549
09-000530|Fridolfing|83413
09-000531|Grabenstätt|83355
09-000532|Grassau|83224
09-000533|Inzell|83334
09-000534|Kienberg|83361
09-000535|Kirchanschöring|83417
09-000536|Marquartstein|83250
09-000537|Nußdorf|83365
09-000538|Obing|83119
09-000539|Palling|83349
09-000540|Petting|83367
09-000541|Pittenhart|83132
09-000542|Reit im Winkl|83242
09-000543|Ruhpolding|83324
09-000544|Schleching|83259
09-000545|Schnaitsee|83530
09-000546|Seeon-Seebruck|83370
09-000547|Siegsdorf|83313
09-000548|Staudach-Egerndach|83224
09-000549|Surberg|83362
09-000550|Tacherting|83342
09-000551|Taching a.See|83373
09-000552|Tittmoning|84529
09-000553|Traunreut|83301
09-000554|Traunstein|83278
09-000555|Trostberg|83308
09-000556|Übersee|83236
09-000557|Unterwössen|83246
09-000558|Vachendorf|83377
09-000559|Waging a.See|83329
09-000560|Wonneberg|83379
09-000561|Chiemsee (See)|83256
09-000562|Waginger See|83329
09-000563|Altenstadt|86972
09-000564|Antdorf|82387
09-000565|Bernbeuren|86975
09-000566|Bernried am Starnberger See|82347
09-000567|Böbing|82389
09-000568|Burggen|86977
09-000569|Eberfing|82390
09-000570|Eglfing|82436
09-000571|Habach|82392
09-000572|Hohenfurch|86978
09-000573|Hohenpeißenberg|82383
09-000574|Huglfing|82386
09-000575|Iffeldorf|82393
09-000576|Ingenried|86980
09-000577|Oberhausen|82386
09-000578|Obersöchering|82395
09-000579|Pähl|82396
09-000580|Peißenberg|82380
09-000581|Peiting|86971
09-000582|Penzberg|82377
09-000583|Polling|82398
09-000584|Prem|86984
09-000585|Raisting|82399
09-000586|Rottenbuch|82401
09-000587|Schongau|86956
09-000588|Schwabbruck|86986
09-000589|Schwabsoien|86987
09-000590|Seeshaupt|82402
09-000591|Sindelsdorf|82404
09-000592|Steingaden|86989
09-000593|Weilheim i.OB|82362
09-000594|Wessobrunn|82405
09-000595|Wielenbach|82407
09-000596|Wildsteig|82409
09-000597|Landshut|84028
09-000598|Landshut|84030
09-000599|Landshut|84032
09-000600|Landshut|84034
09-000601|Landshut|84036
09-000602|Passau|94032
09-000603|Passau|94034
09-000604|Passau|94036
09-000605|Straubing|94315
09-000606|Aholming|94527
09-000607|Auerbach|94530
09-000608|Außernzell|94532
09-000609|Bernried|94505
09-000610|Buchhofen|94533
09-000611|Deggendorf|94469
09-000612|Grafling|94539
09-000613|Grattersdorf|94541
09-000614|Hengersberg|94491
09-000615|Hunding|94551
09-000616|Iggensbach|94547
09-000617|Künzing|94550
09-000618|Lalling|94551
09-000619|Metten|94526
09-000620|Moos|94554
09-000621|Niederalteich|94557
09-000622|Oberpöring|94562
09-000623|Offenberg|94560
09-000624|Osterhofen|94486
09-000625|Otzing|94563
09-000626|Plattling|94447
09-000627|Schaufling|94571
09-000628|Schöllnach|94508
09-000629|Stephansposching|94569
09-000630|Wallerfing|94574
09-000631|Winzer|94577
09-000632|Eppenschlag|94536
09-000633|Freyung|94078
09-000634|Fürsteneck|94142
09-000635|Grafenau|94481
09-000636|Grainet|94143
09-000637|Hinterschmiding|94146
09-000638|Hohenau|94545
09-000639|Innernzell|94548
09-000640|Jandelsbrunn|94118
09-000641|Mauth|94151
09-000642|Neureichenau|94089
09-000643|Perlesreut|94157
09-000644|Philippsreut|94158
09-000645|Ringelai|94160
09-000646|Röhrnbach|94133
09-000647|Saldenburg|94163
09-000648|Sankt Oswald-Riedlhütte|94568
09-000649|Schöfweg|94572
09-000650|Neuschönau|94556
09-000651|Waldhäuserwald|94556
09-000652|Schönberg|94513
09-000653|Spiegelau|94518
09-000654|Thurmansbang|94169
09-000655|Waldkirchen|94065
09-000656|Zenting|94579
09-000657|Annathaler Wald|94151
09-000658|Frauenberger und Duschlberger Wald|94145
09-000659|Graineter Wald|94143
09-000660|Leopoldsreuter Wald|94145
09-000661|Haidmühle|94145
09-000662|Mauther Forst|94151
09-000663|Philippsreuter Wald|94158
09-000664|Pleckensteiner Wald|94089
09-000665|Sankt Oswald|94568
09-000666|Schlichtenberger Wald|94146
09-000667|Schönbrunner Wald|94151
09-000668|Abensberg|93326
09-000669|Aiglsbach|84089
09-000670|Attenhofen|84091
09-000671|Bad Abbach|93077
09-000672|Biburg|93354
09-000673|Essing|93343
09-000674|Hausen|93345
09-000675|Herrngiersdorf|84097
09-000676|Ihrlerstein|93346
09-000677|Kelheim|93309
09-000678|Hienheimer Forst|93309
09-000679|Kirchdorf|93348
09-000680|Langquaid|84085
09-000681|Mainburg|84048
09-000682|Neustadt a.d.Donau|93333
09-000683|Painten|93351
09-000684|Elsendorf|84094
09-000685|Riedenburg|93339
09-000686|Rohr i.NB|93352
09-000687|Saal a.d.Donau|93342
09-000688|Siegenburg|93354
09-000689|Teugn|93356
09-000690|Train|93358
09-000691|Volkenschwand|84106
09-000692|Wildenberg|93359
09-000693|Dürnbucher Forst|93333
09-000694|Frauenforst|93309
09-000695|Hacklberg|93309
09-000696|Adlkofen|84166
09-000697|Aham|84168
09-000698|Altdorf|84032
09-000699|Altfraunhofen|84169
09-000700|Baierbach|84171
09-000701|Bayerbach b.Ergoldsbach|84092
09-000702|Bodenkirchen|84155
09-000703|Buch a.Erlbach|84172
09-000704|Eching|84174
09-000705|Ergolding|84030
09-000706|Ergoldsbach|84061
09-000707|Essenbach|84051
09-000708|Furth|84095
09-000709|Geisenhausen|84144
09-000710|Gerzen|84175
09-000711|Hohenthann|84098
09-000712|Kröning|84178
09-000713|Kumhausen|84036
09-000714|Neufahrn i.NB|84088
09-000715|Neufraunhofen|84181
09-000716|Niederaichbach|84100
09-000717|Obersüßbach|84101
09-000718|Pfeffenhausen|84076
09-000719|Postau|84103
09-000720|Rottenburg a.d.Laaber|84056
09-000721|Schalkham|84175
09-000722|Tiefenbach|84184
09-000723|Velden|84149
09-000724|Vilsbiburg|84137
09-000725|Vilsheim|84186
09-000726|Weihmichl|84107
09-000727|Weng|84187
09-000728|Wörth a.d.Isar|84109
09-000729|Wurmsham|84189
09-000730|Bruckberg|84079
09-000731|Aicha vorm Wald|94529
09-000732|Aidenbach|94501
09-000733|Aldersbach|94501
09-000734|Bad Füssing|94072
09-000735|Beutelsbach|94501
09-000736|Breitenberg|94139
09-000737|Büchlberg|94124
09-000738|Eging a.See|94535
09-000739|Fürstenstein|94538
09-000740|Fürstenzell|94081
09-000741|Bad Griesbach i.Rottal|94086
09-000742|Haarbach|94542
09-000743|Hauzenberg|94051
09-000744|Hofkirchen|94544
09-000745|Hutthurm|94116
09-000746|Kirchham|94148
09-000747|Kößlarn|94149
09-000748|Malching|94094
09-000749|Neuburg a.Inn|94127
09-000750|Neuhaus a.Inn|94152
09-000751|Neukirchen vorm Wald|94154
09-000752|Obernzell|94130
09-000753|Ortenburg|94496
09-000754|Pocking|94060
09-000755|Rotthalmünster|94094
09-000756|Ruderting|94161
09-000757|Ruhstorf a.d.Rott|94099
09-000758|Salzweg|94121
09-000759|Sonnen|94164
09-000760|Tettenweis|94167
09-000761|Thyrnau|94136
09-000762|Tiefenbach|94113
09-000763|Tittling|94104
09-000764|Untergriesbach|94107
09-000765|Vilshofen an der Donau|94474
09-000766|Wegscheid|94110
09-000767|Windorf|94575
09-000768|Witzmannsberg|94104
09-000769|Achslach|94250
09-000770|Arnbruck|93471
09-000771|Bayerisch Eisenstein|94252
09-000772|Bischofsmais|94253
09-000773|Bodenmais|94249
09-000774|Böbrach|94255
09-000775|Drachselsried|94256
09-000776|Frauenau|94258
09-000777|Geiersthal|94244
09-000778|Gotteszell|94239
09-000779|Kirchberg i.Wald|94259
09-000780|Kirchdorf i.Wald|94261
09-000781|Kollnburg|94262
09-000782|Langdorf|94264
09-000783|Lindberg|94227
09-000784|Patersdorf|94265
09-000785|Prackenbach|94267
09-000786|Regen|94209
09-000787|Rinchnach|94269
09-000788|Ruhmannsfelden|94239
09-000789|Teisnach|94244
09-000790|Viechtach|94234
09-000791|Zachenberg|94239
09-000792|Zwiesel|94227
09-000793|Arnstorf|94424
09-000794|Bayerbach|94137
09-000795|Bad Birnbach|84364
09-000796|Dietersburg|84378
09-000797|Eggenfelden|84307
09-000798|Egglham|84385
09-000799|Ering|94140
09-000800|Falkenberg|84326
09-000801|Gangkofen|84140
09-000802|Geratskirchen|84552
09-000803|Hebertsfelden|84332
09-000804|Johanniskirchen|84381
09-000805|Julbach|84387
09-000806|Kirchdorf a.Inn|84375
09-000807|Malgersdorf|84333
09-000808|Massing|84323
09-000809|Mitterskirchen|84335
09-000810|Pfarrkirchen|84347
09-000811|Postmünster|84389
09-000812|Reut|84367
09-000813|Rimbach|84326
09-000814|Roßbach|94439
09-000815|Schönau|84337
09-000816|Simbach a.Inn|84359
09-000817|Stubenberg|94166
09-000818|Tann|84367
09-000819|Triftern|84371
09-000820|Unterdietfurt|84339
09-000821|Wittibreut|84384
09-000822|Wurmannsquick|84329
09-000823|Zeilarn|84367
09-000824|Aholfing|94345
09-000825|Aiterhofen|94330
09-000826|Ascha|94347
09-000827|Atting|94348
09-000828|Bogen|94327
09-000829|Falkenfels|94350
09-000830|Feldkirchen|94351
09-000831|Geiselhöring|94333
09-000832|Haibach|94353
09-000833|Haselbach|94354
09-000834|Hunderdorf|94336
09-000835|Irlbach|94342
09-000836|Kirchroth|94356
09-000837|Konzell|94357
09-000838|Laberweinting|84082
09-000839|Leiblfing|94339
09-000840|Loitzendorf|94359
09-000841|Mallersdorf-Pfaffenberg|84066
09-000842|Mariaposching|94553
09-000843|Mitterfels|94360
09-000844|Neukirchen|94362
09-000845|Niederwinkling|94559
09-000846|Oberschneiding|94363
09-000847|Parkstetten|94365
09-000848|Perasdorf|94366
09-000849|Perkam|94368
09-000850|Rain|94369
09-000851|Rattenberg|94371
09-000852|Rattiszell|94372
09-000853|Salching|94330
09-000854|Sankt Englmar|94379
09-000855|Schwarzach|94374
09-000856|Stallwang|94375
09-000857|Steinach|94377
09-000858|Straßkirchen|94342
09-000859|Wiesenfelden|94344
09-000860|Windberg|94336
09-000861|Dingolfing|84130
09-000862|Eichendorf|94428
09-000863|Frontenhausen|84160
09-000864|Gottfrieding|84177
09-000865|Landau a.d.Isar|94405
09-000866|Loiching|84180
09-000867|Mamming|94437
09-000868|Marklkofen|84163
09-000869|Mengkofen|84152
09-000870|Moosthenning|84164
09-000871|Niederviehbach|84183
09-000872|Pilsting|94431
09-000873|Reisbach|94419
09-000874|Simbach|94436
09-000875|Wallersdorf|94522
09-000876|Amberg|92224
09-000877|Regensburg|93047
09-000878|Regensburg|93049
09-000879|Regensburg|93051
09-000880|Regensburg|93053
09-000881|Regensburg|93055
09-000882|Regensburg|93057
09-000883|Regensburg|93059
09-000884|Weiden i.d.OPf.|92637
09-000885|Ammerthal|92260
09-000886|Auerbach i.d.OPf.|91275
09-000887|Birgland|92262
09-000888|Ebermannsdorf|92263
09-000889|Edelsfeld|92265
09-000890|Ensdorf|92266
09-000891|Freihung|92271
09-000892|Freudenberg|92272
09-000893|Gebenbach|92274
09-000894|Hahnbach|92256
09-000895|Hirschau|92242
09-000896|Hirschbach|92275
09-000897|Hohenburg|92277
09-000898|Illschwang|92278
09-000899|Kastl|92280
09-000900|Königstein|92281
09-000901|Kümmersbruck|92245
09-000902|Etzelwang|92268
09-000903|Neukirchen b.Sulzbach-Rosenberg|92259
09-000904|Poppenricht|92284
09-000905|Rieden|92286
09-000906|Schmidmühlen|92287
09-000907|Schnaittenbach|92253
09-000908|Sulzbach-Rosenberg|92237
09-000909|Ursensollen|92289
09-000910|Vilseck|92249
09-000911|Weigendorf|91249
09-000912|Eichen|92260
09-000913|Arnschwang|93473
09-000914|Arrach|93474
09-000915|Blaibach|93476
09-000916|Cham|93413
09-000917|Chamerau|93466
09-000918|Eschlkam|93458
09-000919|Falkenstein|93167
09-000920|Furth im Wald|93437
09-000921|Gleißenberg|93477
09-000922|Grafenwiesen|93479
09-000923|Hohenwarth|93480
09-000924|Bad Kötzting|93444
09-000925|Lam|93462
09-000926|Michelsneukirchen|93185
09-000927|Miltach|93468
09-000928|Neukirchen b.Hl.Blut|93453
09-000929|Pemfling|93482
09-000930|Pösing|93483
09-000931|Reichenbach|93189
09-000932|Rettenbach|93191
09-000933|Rimbach|93485
09-000934|Roding|93426
09-000935|Rötz|92444
09-000936|Runding|93486
09-000937|Schönthal|93488
09-000938|Schorndorf|93489
09-000939|Stamsried|93491
09-000940|Tiefenbach|93464
09-000941|Traitsching|93455
09-000942|Treffelstein|93492
09-000943|Zell|93199
09-000944|Waffenbrunn|93494
09-000945|Wald|93192
09-000946|Walderbach|93194
09-000947|Waldmünchen|93449
09-000948|Weiding|93495
09-000949|Willmering|93497
09-000950|Zandt|93499
09-000951|Lohberg|93470
09-000952|Berching|92334
09-000953|Berg b.Neumarkt i.d.OPf.|92348
09-000954|Berngau|92361
09-000955|Breitenbrunn|92363
09-000956|Deining|92364
09-000957|Dietfurt a.d.Altmühl|92345
09-000958|Freystadt|92342
09-000959|Hohenfels|92366
09-000960|Lauterhofen|92283
09-000961|Lupburg|92331
09-000962|Mühlhausen|92360
09-000963|Neumarkt i.d.OPf.|92318
09-000964|Parsberg|92331
09-000965|Pilsach|92367
09-000966|Postbauer-Heng|92353
09-000967|Pyrbaum|90602
09-000968|Sengenthal|92369
09-000969|Seubersdorf i.d.OPf.|92358
09-000970|Velburg|92355
09-000971|Altenstadt a.d.Waldnaab|92665
09-000972|Eschenbach i.d.OPf.|92676
09-000973|Eslarn|92693
09-000974|Etzenricht|92694
09-000975|Floß|92685
09-000976|Flossenbürg|92696
09-000977|Georgenberg|92697
09-000978|Grafenwöhr|92655
09-000979|Irchenrieth|92699
09-000980|Kirchendemenreuth|92665
09-000981|Kirchenthumbach|91281
09-000982|Kohlberg|92702
09-000983|Leuchtenberg|92705
09-000984|Luhe-Wildenau|92706
09-000985|Mantel|92708
09-000986|Moosbach|92709
09-000987|Neustadt a.d.Waldnaab|92660
09-000988|Neustadt am Kulm|95514
09-000989|Parkstein|92711
09-000990|Pirk|92712
09-000991|Pleystein|92714
09-000992|Trabitz|92724
09-000993|Pressath|92690
09-000994|Püchersreuth|92715
09-000995|Schirmitz|92718
09-000996|Schlammersdorf|95519
09-000997|Schwarzenbach|92720
09-000998|Speinshart|92676
09-000999|Störnstein|92721
09-001000|Tännesberg|92723
09-001001|Theisseil|92637
09-001002|Vohenstrauß|92648
09-001003|Vorbach|95519
09-001004|Waidhaus|92726
09-001005|Waldthurn|92727
09-001006|Weiherhammer|92729
09-001007|Windischeschenbach|92670
09-001008|Bechtsrieth|92699
09-001009|Heinersreuther Forst|91281
09-001010|Manteler Forst|92708
09-001011|Speinsharter Forst|92676
09-001012|Alteglofsheim|93087
09-001013|Altenthann|93177
09-001014|Aufhausen|93089
09-001015|Bach a.d.Donau|93090
09-001016|Barbing|93092
09-001017|Beratzhausen|93176
09-001018|Bernhardswald|93170
09-001019|Brennberg|93179
09-001020|Brunn|93164
09-001021|Deuerling|93180
09-001022|Donaustauf|93093
09-001023|Duggendorf|93182
09-001024|Hagelstadt|93095
09-001025|Hemau|93155
09-001026|Holzheim a.Forst|93183
09-001027|Kallmünz|93183
09-001028|Köfering|93096
09-001029|Laaber|93164
09-001030|Lappersdorf|93138
09-001031|Mintraching|93098
09-001032|Mötzing|93099
09-001033|Neutraubling|93073
09-001034|Nittendorf|93152
09-001035|Obertraubling|93083
09-001036|Pentling|93080
09-001037|Pettendorf|93186
09-001038|Pfakofen|93101
09-001039|Pfatter|93102
09-001040|Pielenhofen|93188
09-001041|Regenstauf|93128
09-001042|Riekofen|93104
09-001043|Schierling|84069
09-001044|Sinzing|93161
09-001045|Sünching|93104
09-001046|Tegernheim|93105
09-001047|Thalmassing|93107
09-001048|Wenzenbach|93173
09-001049|Wiesent|93109
09-001050|Wörth a.d.Donau|93086
09-001051|Wolfsegg|93195
09-001052|Zeitlarn|93197
09-001053|Forstmühler Forst|93177
09-001054|Kreuther Forst|93170
09-001055|Altendorf|92540
09-001056|Bodenwöhr|92439
09-001057|Bruck i.d.OPf.|92436
09-001058|Burglengenfeld|93133
09-001059|Dieterskirchen|92542
09-001060|Fensterbach|92269
09-001061|Gleiritsch|92723
09-001062|Guteneck|92543
09-001063|Maxhütte-Haidhof|93142
09-001064|Nabburg|92507
09-001065|Neukirchen-Balbini|92445
09-001066|Neunburg vorm Wald|92431
09-001067|Niedermurach|92545
09-001068|Nittenau|93149
09-001069|Wernberg-Köblitz|92533
09-001070|Oberviechtach|92526
09-001071|Pfreimd|92536
09-001072|Schmidgaden|92546
09-001073|Schönsee|92539
09-001074|Schwandorf|92421
09-001075|Schwarzach b.Nabburg|92548
09-001076|Schwarzenfeld|92521
09-001077|Schwarzhofen|92447
09-001078|Stadlern|92549
09-001079|Steinberg am See|92449
09-001080|Stulln|92551
09-001081|Teublitz|93158
09-001082|Teunz|92552
09-001083|Thanstein|92554
09-001084|Trausnitz|92555
09-001085|Wackersdorf|92442
09-001086|Weiding|92557
09-001087|Winklarn|92559
09-001088|Wolferlohe|92421
09-001089|Bärnau|95671
09-001090|Brand|95682
09-001091|Ebnath|95683
09-001092|Erbendorf|92681
09-001093|Falkenberg|95685
09-001094|Friedenfels|95688
09-001095|Fuchsmühl|95689
09-001096|Immenreuth|95505
09-001097|Kastl|95506
09-001098|Kemnath|95478
09-001099|Konnersreuth|95692
09-001100|Krummennaab|92703
09-001101|Kulmain|95508
09-001102|Leonberg|95666
09-001103|Mähring|95695
09-001104|Mitterteich|95666
09-001105|Bad Neualbenreuth|95698
09-001106|Neusorg|95700
09-001107|Pechbrunn|95701
09-001108|Plößberg|95703
09-001109|Pullenreuth|95704
09-001110|Reuth b.Erbendorf|92717
09-001111|Tirschenreuth|95643
09-001112|Waldershof|95679
09-001113|Waldsassen|95652
09-001114|Wiesau|95676
09-001115|Bamberg|96047
09-001116|Bamberg|96049
09-001117|Bamberg|96050
09-001118|Bamberg|96052
09-001119|Bamberg|96129
09-001120|Bayreuth|95444
09-001121|Bayreuth|95445
09-001122|Bayreuth|95447
09-001123|Bayreuth|95448
09-001124|Coburg|96450
09-001125|Hof|95030
09-001126|Altendorf|96146
09-001127|Baunach|96148
09-001128|Bischberg|96120
09-001129|Breitengüßbach|96149
09-001130|Burgebrach|96138
09-001131|Burgwindheim|96154
09-001132|Buttenheim|96155
09-001133|Ebrach|96157
09-001134|Frensdorf|96158
09-001135|Gerach|96161
09-001136|Gundelsheim|96163
09-001137|Hallstadt|96103
09-001138|Heiligenstadt i.OFr.|91332
09-001139|Hirschaid|96114
09-001140|Kemmern|96164
09-001141|Königsfeld|96167
09-001142|Lauter|96169
09-001143|Lisberg|96170
09-001144|Litzendorf|96123
09-001145|Memmelsdorf|96117
09-001146|Oberhaid|96173
09-001147|Pettstadt|96175
09-001148|Pommersfelden|96178
09-001149|Priesendorf|96170
09-001150|Rattelsdorf|96179
09-001151|Reckendorf|96182
09-001152|Scheßlitz|96110
09-001153|Schönbrunn i.Steigerwald|96185
09-001154|Stadelhofen|96187
09-001155|Stegaurach|96135
09-001156|Strullendorf|96129
09-001157|Viereth-Trunstadt|96191
09-001158|Walsdorf|96194
09-001159|Wattendorf|96196
09-001160|Zapfendorf|96199
09-001161|Schlüsselfeld|96132
09-001162|Ebracher Forst|96157
09-001163|Eichwald|96129
09-001164|Geisberger Forst|96129
09-001165|Hauptsmoor|96129
09-001166|Koppenwinder Forst|96157
09-001167|Lindach|96185
09-001168|Semberg|96173
09-001169|Steinachsrangen|96154
09-001170|Winkelhofer Forst|96157
09-001171|Zückshuter Forst|96149
09-001172|Ahorntal|95491
09-001173|Aufseß|91347
09-001174|Bad Berneck i.Fichtelgebirge|95460
09-001175|Betzenstein|91282
09-001176|Bindlach|95463
09-001177|Bischofsgrün|95493
09-001178|Bischofsgrüner Forst|95493
09-001179|Creußen|95473
09-001180|Eckersdorf|95488
09-001181|Emtmannsberg|95517
09-001182|Fichtelberg|95686
09-001183|Gefrees|95482
09-001184|Gesees|95494
09-001185|Glashütten|95496
09-001186|Goldkronach|95497
09-001187|Haag|95473
09-001188|Heinersreuth|95500
09-001189|Hollfeld|96142
09-001190|Hummeltal|95503
09-001191|Kirchenpingarten|95466
09-001192|Mehlmeisel|95694
09-001193|Mistelbach|95511
09-001194|Mistelgau|95490
09-001195|Pegnitz|91257
09-001196|Plankenfels|95515
09-001197|Plech|91287
09-001198|Pottenstein|91278
09-001199|Prebitz|95473
09-001200|Schnabelwaid|91289
09-001201|Seybothenreuth|95517
09-001202|Speichersdorf|95469
09-001203|Waischenfeld|91344
09-001204|Warmensteinach|95485
09-001205|Weidenberg|95466
09-001206|Fichtelberg|95686
09-001207|Forst Neustädtlein a. Forst|95488
09-001208|Glashüttener Forst|95491
09-001209|Goldkronacher Forst|95497
09-001210|Heinersreuther Forst|95488
09-001211|Bayreuth|95488
09-001212|Langweiler Wald|95491
09-001213|Lindenhardter Forst-Nordwest|95491
09-001214|Lindenhardter Forst-Südost|95491
09-001215|Neubauer Forst-Nord|95493
09-001216|Prüll|91278
09-001217|Veldensteiner Forst|91257
09-001218|Waidacher Forst|91278
09-001219|Warmensteinacher Forst-Nord|95485
09-001220|Ahorn|96482
09-001221|Dörfles-Esbach|96487
09-001222|Ebersdorf b.Coburg|96237
09-001223|Großheirath|96269
09-001224|Grub a.Forst|96271
09-001225|Itzgrund|96274
09-001226|Lautertal|96486
09-001227|Meeder|96484
09-001228|Neustadt b.Coburg|96465
09-001229|Niederfüllbach|96489
09-001230|Bad Rodach|96476
09-001231|Rödental|96472
09-001232|Seßlach|96145
09-001233|Sonnefeld|96242
09-001234|Untersiemau|96253
09-001235|Weidhausen b.Coburg|96279
09-001236|Weitramsdorf|96479
09-001237|Callenberger Forst-West|96476
09-001238|Gellnhausen|96476
09-001239|Köllnholz|96476
09-001240|Dormitz|91077
09-001241|Ebermannstadt|91320
09-001242|Effeltrich|91090
09-001243|Eggolsheim|91330
09-001244|Egloffstein|91349
09-001245|Forchheim|91301
09-001246|Gößweinstein|91327
09-001247|Gräfenberg|91322
09-001248|Hallerndorf|91352
09-001249|Hausen|91353
09-001250|Heroldsbach|91336
09-001251|Hetzles|91077
09-001252|Hiltpoltstein|91355
09-001253|Igensdorf|91338
09-001254|Kirchehrenbach|91356
09-001255|Kleinsendelbach|91077
09-001256|Kunreuth|91358
09-001257|Langensendelbach|91094
09-001258|Leutenbach|91359
09-001259|Neunkirchen a.Brand|91077
09-001260|Obertrubach|91286
09-001261|Pinzberg|91361
09-001262|Poxdorf|91099
09-001263|Pretzfeld|91362
09-001264|Unterleinleiter|91364
09-001265|Weilersbach|91365
09-001266|Weißenohe|91367
09-001267|Wiesenthau|91369
09-001268|Wiesenttal|91346
09-001269|Bad Steben|95138
09-001270|Berg|95180
09-001271|Döhlau|95182
09-001272|Feilitzsch|95183
09-001273|Gattendorf|95185
09-001274|Geroldsgrün|95179
09-001275|Geroldsgrüner Forst|95179
09-001276|Helmbrechts|95233
09-001277|Issigau|95188
09-001278|Köditz|95189
09-001279|Konradsreuth|95176
09-001280|Leupoldsgrün|95191
09-001281|Lichtenberg|95192
09-001282|Münchberg|95213
09-001283|Naila|95119
09-001284|Oberkotzau|95145
09-001285|Regnitzlosau|95194
09-001286|Rehau|95111
09-001287|Schauenstein|95197
09-001288|Schwarzenbach a.d.Saale|95126
09-001289|Schwarzenbach a.Wald|95131
09-001290|Selbitz|95152
09-001291|Sparneck|95234
09-001292|Stammbach|95236
09-001293|Töpen|95183
09-001294|Trogen|95183
09-001295|Weißdorf|95237
09-001296|Zell im Fichtelgebirge|95239
09-001297|Forst Schwarzenbach a. Wald|95131
09-001298|Gerlaser Forst|95131
09-001299|Martinlamitzer Forst-Nord|95100
09-001300|Kronach|96317
09-001301|Küps|96328
09-001302|Ludwigsstadt|96337
09-001303|Mitwitz|96268
09-001304|Nordhalben|96365
09-001305|Pressig|96332
09-001306|Reichenbach|96358
09-001307|Schneckenlohe|96277
09-001308|Steinbach a.Wald|96361
09-001309|Steinwiesen|96349
09-001310|Stockheim|96342
09-001311|Tettau|96355
09-001312|Teuschnitz|96358
09-001313|Tschirn|96367
09-001314|Marktrodach|96364
09-001315|Wallenfels|96346
09-001316|Weißenbrunn|96369
09-001317|Wilhelmsthal|96352
09-001318|Birnbaum|96349
09-001319|Langenbacher Forst|96365
09-001320|Grafengehaig|95356
09-001321|Guttenberg|95358
09-001322|Harsdorf|95499
09-001323|Himmelkron|95502
09-001324|Kasendorf|95359
09-001325|Ködnitz|95361
09-001326|Kulmbach|95326
09-001327|Kupferberg|95362
09-001328|Ludwigschorgast|95364
09-001329|Mainleus|95336
09-001330|Marktleugast|95352
09-001331|Marktschorgast|95509
09-001332|Neudrossenfeld|95512
09-001333|Neuenmarkt|95339
09-001334|Presseck|95355
09-001335|Rugendorf|95365
09-001336|Stadtsteinach|95346
09-001337|Thurnau|95349
09-001338|Trebgast|95367
09-001339|Untersteinach|95369
09-001340|Wirsberg|95339
09-001341|Wonsees|96197
09-001342|Altenkunstadt|96264
09-001343|Burgkunstadt|96224
09-001344|Ebensfeld|96250
09-001345|Hochstadt a.Main|96272
09-001346|Lichtenfels|96215
09-001347|Marktgraitz|96257
09-001348|Marktzeuln|96275
09-001349|Michelau i.OFr.|96247
09-001350|Redwitz a.d.Rodach|96257
09-001351|Bad Staffelstein|96231
09-001352|Weismain|96260
09-001353|Breitengüßbacher Forst|96250
09-001354|Neuensorger Forst|96247
09-001355|Bad Alexandersbad|95680
09-001356|Arzberg|95659
09-001357|Höchstädt i.Fichtelgebirge|95186
09-001358|Hohenberg a.d.Eger|95691
09-001359|Kirchenlamitz|95158
09-001360|Marktleuthen|95168
09-001361|Marktredwitz|95615
09-001362|Nagel|95697
09-001363|Röslau|95195
09-001364|Schirnding|95706
09-001365|Schönwald|95173
09-001366|Selb|95100
09-001367|Thiersheim|95707
09-001368|Thierstein|95199
09-001369|Tröstau|95709
09-001370|Weißenstadt|95163
09-001371|Wunsiedel|95632
09-001372|Kaiserhammer Forst-Ost|95199
09-001373|Martinlamitzer Forst-Süd|95100
09-001374|Meierhöfer Seite|95163
09-001375|Neubauer Forst-Süd|95709
09-001376|Tröstauer Forst-Ost|95632
09-001377|Tröstauer Forst-West|95709
09-001378|Vordorfer Forst|95709
09-001379|Weißenstadter Forst-Nord|95163
09-001380|Weißenstadter Forst-Süd|95493
09-001381|Ansbach|91522
09-001382|Erlangen|91052
09-001383|Erlangen|91054
09-001384|Erlangen|91056
09-001385|Erlangen|91058
09-001386|Fürth|90556
09-001387|Fürth|90587
09-001388|Fürth|90762
09-001389|Fürth|90763
09-001390|Fürth|90765
09-001391|Fürth|90766
09-001392|Fürth|90768
09-001393|Nürnberg|90402
09-001394|Nürnberg|90403
09-001395|Nürnberg|90408
09-001396|Nürnberg|90409
09-001397|Nürnberg|90411
09-001398|Nürnberg|90419
09-001399|Nürnberg|90425
09-001400|Nürnberg|90427
09-001401|Nürnberg|90429
09-001402|Nürnberg|90431
09-001403|Nürnberg|90439
09-001404|Nürnberg|90441
09-001405|Nürnberg|90443
09-001406|Nürnberg|90449
09-001407|Nürnberg|90451
09-001408|Nürnberg|90453
09-001409|Nürnberg|90455
09-001410|Nürnberg|90459
09-001411|Nürnberg|90461
09-001412|Nürnberg|90469
09-001413|Nürnberg|90471
09-001414|Nürnberg|90473
09-001415|Nürnberg|90475
09-001416|Nürnberg|90475
09-001417|Nürnberg|90478
09-001418|Nürnberg|90480
09-001419|Nürnberg|90482
09-001420|Nürnberg|90489
09-001421|Nürnberg|90491
09-001422|Schwabach|91126
09-001423|Adelshofen|91587
09-001424|Aurach|91589
09-001425|Bechhofen|91572
09-001426|Bruckberg|91590
09-001427|Buch a.Wald|91592
09-001428|Burgoberbach|91595
09-001429|Burk|91596
09-001430|Colmberg|91598
09-001431|Dentlein a.Forst|91599
09-001432|Diebach|91583
09-001433|Dietenhofen|90599
09-001434|Dinkelsbühl|91550
09-001435|Dombühl|91601
09-001436|Dürrwangen|91602
09-001437|Ehingen|91725
09-001438|Feuchtwangen|91555
09-001439|Flachslanden|91604
09-001440|Gebsattel|91607
09-001441|Gerolfingen|91726
09-001442|Geslau|91608
09-001443|Heilsbronn|91560
09-001444|Herrieden|91567
09-001445|Insingen|91610
09-001446|Langfurth|91731
09-001447|Lehrberg|91611
09-001448|Leutershausen|91578
09-001449|Lichtenau|91586
09-001450|Merkendorf|91732
09-001451|Mitteleschenbach|91734
09-001452|Mönchsroth|91614
09-001453|Neuendettelsau|91564
09-001454|Neusitz|91616
09-001455|Oberdachstetten|91617
09-001456|Gallmersgarten|91605
09-001457|Ohrenbach|91620
09-001458|Ornbau|91737
09-001459|Petersaurach|91580
09-001460|Röckingen|91740
09-001461|Rothenburg ob der Tauber|91541
09-001462|Rügland|91622
09-001463|Sachsen b.Ansbach|91623
09-001464|Schillingsfürst|91583
09-001465|Schnelldorf|91625
09-001466|Schopfloch|91626
09-001467|Steinsfeld|91628
09-001468|Unterschwaningen|91743
09-001469|Wassertrüdingen|91717
09-001470|Weidenbach|91746
09-001471|Weihenzell|91629
09-001472|Weiltingen|91744
09-001473|Wettringen|91631
09-001474|Wieseth|91632
09-001475|Wilburgstetten|91634
09-001476|Windelsbach|91635
09-001477|Windsbach|91575
09-001478|Wittelshofen|91749
09-001479|Wörnitz|91637
09-001480|Wolframs-Eschenbach|91639
09-001481|Unterer Wald|91722
09-001482|Arberg|91722
09-001483|Adelsdorf|91325
09-001484|Aurachtal|91086
09-001485|Baiersdorf|91083
09-001486|Bubenreuth|91088
09-001487|Buckenhof|91054
09-001488|Eckental|90542
09-001489|Gremsdorf|91350
09-001490|Großenseebach|91091
09-001491|Hemhofen|91334
09-001492|Heroldsberg|90562
09-001493|Geschaidt|90562
09-001494|Herzogenaurach|91074
09-001495|Heßdorf|91093
09-001496|Höchstadt a.d.Aisch|91315
09-001497|Kalchreuth|90562
09-001498|Lonnerstadt|91475
09-001499|Marloffstein|91080
09-001500|Möhrendorf|91096
09-001501|Mühlhausen|96172
09-001502|Oberreichenbach|91097
09-001503|Röttenbach|91341
09-001504|Spardorf|91080
09-001505|Uttenreuth|91080
09-001506|Vestenbergsgreuth|91487
09-001507|Wachenroth|96193
09-001508|Weisendorf|91085
09-001509|Birkach|91475
09-001510|Buckenhofer Forst|90562
09-001511|Dormitzer Forst|90562
09-001512|Erlenstegener Forst|90562
09-001513|Forst Tennenlohe|90562
09-001514|Kalchreuther Forst|90562
09-001515|Kraftshofer Forst|90562
09-001516|Mark|91096
09-001517|Neunhofer Forst|90562
09-001518|Ammerndorf|90614
09-001519|Cadolzburg|90556
09-001520|Großhabersdorf|90613
09-001521|Langenzenn|90579
09-001522|Oberasbach|90522
09-001523|Obermichelbach|90587
09-001524|Puschendorf|90617
09-001525|Roßtal|90574
09-001526|Seukendorf|90556
09-001527|Stein|90547
09-001528|Tuchenbach|90587
09-001529|Veitsbronn|90587
09-001530|Wilhermsdorf|91452
09-001531|Zirndorf|90513
09-001532|Alfeld|91236
09-001533|Altdorf b.Nürnberg|90518
09-001534|Burgthann|90559
09-001535|Engelthal|91238
09-001536|Feucht|90537
09-001537|Happurg|91230
09-001538|Hartenstein|91235
09-001539|Henfenfeld|91239
09-001540|Hersbruck|91217
09-001541|Kirchensittenbach|91241
09-001542|Lauf a.d.Pegnitz|91207
09-001543|Leinburg|91227
09-001544|Neuhaus a.d.Pegnitz|91284
09-001545|Neunkirchen a.Sand|91233
09-001546|Offenhausen|91238
09-001547|Ottensoos|91242
09-001548|Pommelsbrunn|91224
09-001549|Reichenschwand|91244
09-001550|Röthenbach a.d.Pegnitz|90552
09-001551|Rückersdorf|90607
09-001552|Schnaittach|91220
09-001553|Schwaig b.Nürnberg|90571
09-001554|Schwarzenbruck|90592
09-001555|Simmelsdorf|91245
09-001556|Velden|91235
09-001557|Vorra|91247
09-001558|Winkelhaid|90610
09-001559|Behringersdorfer Forst|90571
09-001560|Brunn|90475
09-001561|Engelthaler Forst|91238
09-001562|Feuchter Forst|90537
09-001563|Fischbach|90475
09-001564|Forsthof|90475
09-001565|Günthersbühler Forst|91207
09-001566|Haimendorfer Forst|90552
09-001567|Laufamholzer Forst|90475
09-001568|Leinburg|91227
09-001569|Rückersdorfer Forst|90607
09-001570|Schönberg|91207
09-001571|Winkelhaid|90610
09-001572|Zerzabelshofer Forst|90475
09-001573|Bad Windsheim|91438
09-001574|Osing|91438
09-001575|Baudenbach|91460
09-001576|Burgbernheim|91593
09-001577|Burghaslach|96152
09-001578|Dachsbach|91462
09-001579|Diespeck|91456
09-001580|Dietersheim|91463
09-001581|Emskirchen|91448
09-001582|Ergersheim|91465
09-001583|Gerhardshofen|91466
09-001584|Gollhofen|97258
09-001585|Gutenstetten|91468
09-001586|Hagenbüchach|91469
09-001587|Hemmersheim|97258
09-001588|Illesheim|91471
09-001589|Ippesheim|97258
09-001590|Ipsheim|91472
09-001591|Langenfeld|91474
09-001592|Marktbergel|91613
09-001593|Markt Bibart|91477
09-001594|Markt Erlbach|91459
09-001595|Markt Nordheim|91478
09-001596|Markt Taschendorf|91480
09-001597|Münchsteinach|91481
09-001598|Neuhof a.d.Zenn|90616
09-001599|Neustadt a.d.Aisch|91413
09-001600|Oberickelsheim|97258
09-001601|Obernzenn|91619
09-001602|Oberscheinfeld|91483
09-001603|Scheinfeld|91443
09-001604|Simmershofen|97215
09-001605|Sugenheim|91484
09-001606|Trautskirchen|90619
09-001607|Uehlfeld|91486
09-001608|Uffenheim|97215
09-001609|Weigenheim|97215
09-001610|Wilhelmsdorf|91489
09-001611|Abenberg|91183
09-001612|Allersberg|90584
09-001613|Büchenbach|91186
09-001614|Georgensgmünd|91166
09-001615|Greding|91171
09-001616|Heideck|91180
09-001617|Hilpoltstein|91161
09-001618|Kammerstein|91126
09-001619|Schwanstetten|90596
09-001620|Rednitzhembach|91126
09-001621|Röttenbach|91187
09-001622|Rohr|91189
09-001623|Roth|91154
09-001624|Spalt|91174
09-001625|Thalmässing|91177
09-001626|Wendelstein|90530
09-001627|Abenberger Wald|91183
09-001628|Dechenwald|91189
09-001629|Forst Kleinschwarzenlohe|90530
09-001630|Heidenberg|91186
09-001631|Soos|90596
09-001632|Absberg|91720
09-001633|Alesheim|91793
09-001634|Muhr a.See|91735
09-001635|Bergen|91790
09-001636|Burgsalach|91790
09-001637|Dittenheim|91723
09-001638|Ellingen|91792
09-001639|Ettenstatt|91796
09-001640|Gnotzheim|91728
09-001641|Gunzenhausen|91710
09-001642|Haundorf|91729
09-001643|Heidenheim|91719
09-001644|Höttingen|91798
09-001645|Langenaltheim|91799
09-001646|Markt Berolzheim|91801
09-001647|Meinheim|91802
09-001648|Nennslingen|91790
09-001649|Pappenheim|91788
09-001650|Pfofeld|91738
09-001651|Pleinfeld|91785
09-001652|Polsingen|91805
09-001653|Raitenbuch|91790
09-001654|Solnhofen|91807
09-001655|Theilenhofen|91741
09-001656|Treuchtlingen|91757
09-001657|Weißenburg i.Bay.|91781
09-001658|Westheim|91747
09-001659|Aschaffenburg|63739
09-001660|Aschaffenburg|63741
09-001661|Aschaffenburg|63743
09-001662|Schweinfurt|97421
09-001663|Schweinfurt|97422
09-001664|Schweinfurt|97424
09-001665|Schweinfurt|97506
09-001666|Würzburg|97070
09-001667|Würzburg|97072
09-001668|Würzburg|97074
09-001669|Würzburg|97076
09-001670|Würzburg|97078
09-001671|Würzburg|97080
09-001672|Würzburg|97082
09-001673|Würzburg|97084
09-001674|Würzburg|97204
09-001675|Alzenau|63755
09-001676|Bessenbach|63856
09-001677|Blankenbach|63825
09-001678|Karlstein a.Main|63791
09-001679|Geiselbach|63826
09-001680|Glattbach|63864
09-001681|Goldbach|63773
09-001682|Großostheim|63762
09-001683|Haibach|63808
09-001684|Heigenbrücken|63869
09-001685|Heimbuchenthal|63872
09-001686|Heinrichsthal|63871
09-001687|Hösbach|63768
09-001688|Johannesberg|63867
09-001689|Kahl a.Main|63796
09-001690|Kleinkahl|63828
09-001691|Kleinostheim|63801
09-001692|Krombach|63829
09-001693|Laufach|63846
09-001694|Mainaschaff|63814
09-001695|Mespelbrunn|63875
09-001696|Mömbris|63776
09-001697|Rothenbuch|63860
09-001698|Rothenbucher Forst|63860
09-001699|Sailauf|63877
09-001700|Schöllkrippen|63825
09-001701|Sommerkahl|63825
09-001702|Stockstadt a.Main|63811
09-001703|Waldaschaff|63857
09-001704|Westerngrund|63825
09-001705|Dammbach|63874
09-001706|Wiesen|63831
09-001707|Wiesener Forst|63831
09-001708|Forst Hain i. Spessart|63846
09-001709|Heinrichsthaler Forst|97833
09-001710|Huckelheimer Wald|63825
09-001711|Weibersbrunn|63879
09-001712|Rohrbrunner Forst|63879
09-001713|Sailaufer Forst|63877
09-001714|Schöllkrippener Forst|63825
09-001715|Waldaschaffer Forst|63857
09-001716|Aura a.d.Saale|97717
09-001717|Bad Bocklet|97708
09-001718|Bad Brückenau|97769
09-001719|Bad Kissingen|97688
09-001720|Burkardroth|97705
09-001721|Elfershausen|97725
09-001722|Euerdorf|97717
09-001723|Fuchsstadt|97727
09-001724|Geroda|97779
09-001725|Hammelburg|97762
09-001726|Maßbach|97711
09-001727|Motten|97786
09-001728|Münnerstadt|97702
09-001729|Nüdlingen|97720
09-001730|Oberleichtersbach|97789
09-001731|Oberthulba|97723
09-001732|Oerlenbach|97714
09-001733|Ramsthal|97729
09-001734|Rannungen|97517
09-001735|Riedenberg|97792
09-001736|Schondra|97795
09-001737|Sulzthal|97717
09-001738|Thundorf i.UFr.|97711
09-001739|Wartmannsroth|97797
09-001740|Wildflecken|97772
09-001741|Zeitlofs|97799
09-001742|Dreistelzer Forst|97789
09-001743|Forst Detter-Süd|97799
09-001744|Geiersnest-Ost|97795
09-001745|Geiersnest-West|97795
09-001746|Großer Auersberg|97772
09-001747|Kälberberg|97799
09-001748|Mottener Forst-Süd|97772
09-001749|Neuwirtshauser Forst|97797
09-001750|Omerz u. Roter Berg|97797
09-001751|Römershager Forst-Nord|97772
09-001752|Römershager Forst-Ost|97769
09-001753|Roßbacher Forst|97799
09-001754|Waldfensterer Forst|97705
09-001755|Aubstadt|97633
09-001756|Bad Neustadt a.d.Saale|97616
09-001757|Bastheim|97654
09-001758|Bischofsheim a.d.Rhön|97653
09-001759|Fladungen|97650
09-001760|Großbardorf|97633
09-001761|Großeibstadt|97633
09-001762|Hausen|97647
09-001763|Hendungen|97640
09-001764|Herbstadt|97633
09-001765|Heustreu|97618
09-001766|Höchheim|97633
09-001767|Hohenroth|97618
09-001768|Hollstadt|97618
09-001769|Bad Königshofen i.Grabfeld|97631
09-001770|Mellrichstadt|97638
09-001771|Niederlauer|97618
09-001772|Nordheim v.d.Rhön|97647
09-001773|Oberelsbach|97656
09-001774|Oberstreu|97640
09-001775|Ostheim v.d.Rhön|97645
09-001776|Rödelmaier|97618
09-001777|Saal a.d.Saale|97633
09-001778|Salz|97616
09-001779|Sandberg|97657
09-001780|Schönau a.d.Brend|97659
09-001781|Sondheim v.d.Rhön|97647
09-001782|Stockheim|97640
09-001783|Strahlungen|97618
09-001784|Sulzdorf a.d.Lederhecke|97528
09-001785|Sulzfeld|97633
09-001786|Trappstadt|97633
09-001787|Unsleben|97618
09-001788|Willmars|97647
09-001789|Wollbach|97618
09-001790|Wülfershausen a.d.Saale|97618
09-001791|Burglauer|97724
09-001792|Bundorfer Forst|97631
09-001793|Burgwallbacher Forst|97659
09-001794|Forst Schmalwasser-Nord|97657
09-001795|Forst Schmalwasser-Süd|97657
09-001796|Mellrichstadter Forst|97650
09-001797|Steinacher Forst r.d. Saale|97618
09-001798|Sulzfelder Forst|97631
09-001799|Weigler|97640
09-001800|Aidhausen|97491
09-001801|Breitbrunn|96151
09-001802|Bundorf|97494
09-001803|Burgpreppach|97496
09-001804|Ebelsbach|97500
09-001805|Ebern|96106
09-001806|Eltmann|97483
09-001807|Haßfurt|97437
09-001808|Hofheim i.UFr.|97461
09-001809|Riedbach|97519
09-001810|Oberaurach|97514
09-001811|Kirchlauter|96166
09-001812|Knetzgau|97478
09-001813|Königsberg i.Bay.|97486
09-001814|Maroldsweisach|96126
09-001815|Theres|97531
09-001816|Pfarrweisach|96176
09-001817|Rauhenebrach|96181
09-001818|Wustvieler Forst|96181
09-001819|Rentweinsdorf|96184
09-001820|Sand a.Main|97522
09-001821|Stettfeld|96188
09-001822|Untermerzbach|96190
09-001823|Wonfurt|97539
09-001824|Zeil a.Main|97475
09-001825|Ermershausen|96126
09-001826|Abtswind|97355
09-001827|Albertshofen|97320
09-001828|Biebelried|97318
09-001829|Buchbrunn|97320
09-001830|Castell|97355
09-001831|Dettelbach|97337
09-001832|Geiselwind|96160
09-001833|Großlangheim|97320
09-001834|Iphofen|97346
09-001835|Kitzingen|97318
09-001836|Kleinlangheim|97355
09-001837|Mainbernheim|97350
09-001838|Mainstockheim|97320
09-001839|Marktbreit|97340
09-001840|Markt Einersheim|97348
09-001841|Marktsteft|97342
09-001842|Martinsheim|97340
09-001843|Nordheim a.Main|97334
09-001844|Obernbreit|97342
09-001845|Prichsenstadt|97357
09-001846|Rödelsee|97348
09-001847|Rüdenhausen|97355
09-001848|Schwarzach a.Main|97359
09-001849|Segnitz|97340
09-001850|Seinsheim|97342
09-001851|Sommerach|97334
09-001852|Sulzfeld a.Main|97320
09-001853|Volkach|97332
09-001854|Wiesenbronn|97355
09-001855|Wiesentheid|97353
09-001856|Willanzheim|97348
09-001857|Altenbuch|97901
09-001858|Amorbach|63916
09-001859|Bürgstadt|63927
09-001860|Collenberg|97903
09-001861|Dorfprozelten|97904
09-001862|Elsenfeld|63820
09-001863|Erlenbach a.Main|63906
09-001864|Eschau|63863
09-001865|Faulbach|97906
09-001866|Großheubach|63920
09-001867|Großwallstadt|63868
09-001868|Hausen|63840
09-001869|Kirchzell|63931
09-001870|Kleinheubach|63924
09-001871|Kleinwallstadt|63839
09-001872|Klingenberg a.Main|63911
09-001873|Laudenbach|63925
09-001874|Leidersbach|63849
09-001875|Miltenberg|63897
09-001876|Eichenbühl|63928
09-001877|Mömlingen|63853
09-001878|Mönchberg|63933
09-001879|Neunkirchen|63930
09-001880|Niedernberg|63843
09-001881|Obernburg a.Main|63785
09-001882|Röllbach|63934
09-001883|Rüdenau|63924
09-001884|Schneeberg|63936
09-001885|Stadtprozelten|97909
09-001886|Sulzbach a.Main|63834
09-001887|Weilbach|63937
09-001888|Wörth a.Main|63939
09-001889|Forstwald|63820
09-001890|Hohe Wart|63849
09-001891|Arnstein|97450
09-001892|Aura i.Sinngrund|97773
09-001893|Birkenfeld|97834
09-001894|Bischbrunn|97836
09-001895|Burgsinn|97775
09-001896|Erlenbach b.Marktheidenfeld|97837
09-001897|Esselbach|97839
09-001898|Eußenheim|97776
09-001899|Fellen|97778
09-001900|Frammersbach|97833
09-001901|Frammersbacher Forst|97833
09-001902|Gemünden a.Main|97737
09-001903|Gössenheim|97780
09-001904|Gräfendorf|97782
09-001905|Hafenlohr|97840
09-001906|Hasloch|97907
09-001907|Himmelstadt|97267
09-001908|Karbach|97842
09-001909|Karlstadt|97753
09-001910|Karsbach|97783
09-001911|Kreuzwertheim|97892
09-001912|Triefenstein|97855
09-001913|Lohr a.Main|97816
09-001914|Marktheidenfeld|97828
09-001915|Forst Aura|97773
09-001916|Mittelsinn|97785
09-001917|Neuendorf|97788
09-001918|Neuhütten|97843
09-001919|Neustadt a.Main|97845
09-001920|Obersinn|97791
09-001921|Partenstein|97846
09-001922|Rechtenbach|97848
09-001923|Retzstadt|97282
09-001924|Rieneck|97794
09-001925|Roden|97849
09-001926|Rothenfels|97851
09-001927|Schollbrunn|97852
09-001928|Steinfeld|97854
09-001929|Thüngen|97289
09-001930|Urspringen|97857
09-001931|Wiesthal|97859
09-001932|Zellingen|97225
09-001933|Burgjoß|97773
09-001934|Forst Lohrerstraße|97843
09-001935|Fürstl. Löwenstein'scher Park|97836
09-001936|Haurain|97816
09-001937|Herrnwald|97816
09-001938|Langenprozeltener Forst|97816
09-001939|Partensteiner Forst|97859
09-001940|Ruppertshüttener Forst|97816
09-001941|Bergrheinfeld|97493
09-001942|Dingolshausen|97497
09-001943|Dittelbrunn|97456
09-001944|Donnersdorf|97499
09-001945|Euerbach|97502
09-001946|Frankenwinheim|97447
09-001947|Geldersheim|97505
09-001948|Gerolzhofen|97447
09-001949|Gochsheim|97469
09-001950|Grafenrheinfeld|97506
09-001951|Grettstadt|97508
09-001952|Kolitzheim|97509
09-001953|Lülsfeld|97511
09-001954|Michelau i.Steigerwald|97513
09-001955|Niederwerrn|97464
09-001956|Oberschwarzach|97516
09-001957|Poppenhausen|97490
09-001958|Röthlein|97520
09-001959|Schonungen|97453
09-001960|Gädheim|97503
09-001961|Schwanfeld|97523
09-001962|Schwebheim|97525
09-001963|Sennfeld|97526
09-001964|Stadtlauringen|97488
09-001965|Sulzheim|97529
09-001966|Üchtelhausen|97532
09-001967|Waigolshausen|97534
09-001968|Wasserlosen|97535
09-001969|Werneck|97440
09-001970|Wipfeld|97537
09-001971|Bürgerwald|97513
09-001972|Geiersberg|97516
09-001973|Hundelshausen|97513
09-001974|Nonnenkloster|97513
09-001975|Stollbergerforst|97516
09-001976|Vollburg|97513
09-001977|Aub|97239
09-001978|Bergtheim|97241
09-001979|Bieberehren|97243
09-001980|Bütthard|97244
09-001981|Eibelstadt|97246
09-001982|Eisingen|97249
09-001983|Erlabrunn|97250
09-001984|Estenfeld|97230
09-001985|Frickenhausen a.Main|97252
09-001986|Gaukönigshofen|97253
09-001987|Gelchsheim|97255
09-001988|Gerbrunn|97218
09-001989|Geroldshausen|97256
09-001990|Giebelstadt|97232
09-001991|Greußenheim|97259
09-001992|Güntersleben|97261
09-001993|Hausen b.Würzburg|97262
09-001994|Helmstadt|97264
09-001995|Hettstadt|97265
09-001996|Waldbüttelbrunn|97297
09-001997|Höchberg|97204
09-001998|Holzkirchen|97292
09-001999|Kirchheim|97268
09-002000|Kist|97270
09-002001|Kleinrinderfeld|97271
09-002002|Kürnach|97273
09-002003|Margetshöchheim|97276
09-002004|Neubrunn|97277
09-002005|Altertheim|97237
09-002006|Eisenheim|97247
09-002007|Oberpleichfeld|97241
09-002008|Ochsenfurt|97199
09-002009|Prosselsheim|97279
09-002010|Randersacker|97236
09-002011|Reichenberg|97234
09-002012|Remlingen|97280
09-002013|Riedenheim|97283
09-002014|Rimpar|97222
09-002015|Gramschatzer Wald|97222
09-002016|Röttingen|97285
09-002017|Rottendorf|97228
09-002018|Sommerhausen|97286
09-002019|Sonderhofen|97255
09-002020|Tauberrettersheim|97285
09-002021|Theilheim|97288
09-002022|Thüngersheim|97291
09-002023|Uettingen|97292
09-002024|Leinach|97274
09-002025|Unterpleichfeld|97294
09-002026|Veitshöchheim|97209
09-002027|Waldbrunn|97295
09-002028|Winterhausen|97286
09-002029|Zell a.Main|97299
09-002030|Guttenberger Wald|97234
09-002031|Irtenberger Wald|97270
09-002032|Augsburg|86150
09-002033|Augsburg|86152
09-002034|Augsburg|86153
09-002035|Augsburg|86154
09-002036|Augsburg|86156
09-002037|Augsburg|86157
09-002038|Augsburg|86159
09-002039|Augsburg|86161
09-002040|Augsburg|86163
09-002041|Augsburg|86165
09-002042|Augsburg|86167
09-002043|Augsburg|86169
09-002044|Augsburg|86179
09-002045|Augsburg|86199
09-002046|Augsburg|86316
09-002047|Kaufbeuren|87600
09-002048|Kempten (Allgäu)|87435
09-002049|Kempten (Allgäu)|87437
09-002050|Kempten (Allgäu)|87439
09-002051|Memmingen|87700
09-002052|Adelzhausen|86559
09-002053|Affing|86444
09-002054|Aichach|86551
09-002055|Aindling|86447
09-002056|Dasing|86453
09-002057|Eurasburg|86495
09-002058|Friedberg|86316
09-002059|Hollenbach|86568
09-002060|Inchenhofen|86570
09-002061|Kissing|86438
09-002062|Kühbach|86556
09-002063|Merching|86504
09-002064|Mering|86415
09-002065|Obergriesbach|86573
09-002066|Petersdorf|86574
09-002067|Pöttmes|86554
09-002068|Rehling|86508
09-002069|Ried|86510
09-002070|Schiltberg|86576
09-002071|Schmiechen|86511
09-002072|Sielenbach|86577
09-002073|Steindorf|82297
09-002074|Todtenweis|86447
09-002075|Baar (Schwaben)|86674
09-002076|Adelsried|86477
09-002077|Allmannshofen|86695
09-002078|Altenmünster|86450
09-002079|Aystetten|86482
09-002080|Biberbach|86485
09-002081|Bobingen|86399
09-002082|Bonstetten|86486
09-002083|Diedorf|86420
09-002084|Dinkelscherben|86424
09-002085|Ehingen|86678
09-002086|Ellgau|86679
09-002087|Emersacker|86494
09-002088|Fischach|86850
09-002089|Gablingen|86456
09-002090|Gersthofen|86368
09-002091|Gessertshausen|86459
09-002092|Graben|86836
09-002093|Großaitingen|86845
09-002094|Heretsried|86465
09-002095|Hiltenfingen|86856
09-002096|Horgau|86497
09-002097|Kleinaitingen|86507
09-002098|Klosterlechfeld|86836
09-002099|Königsbrunn|86343
09-002100|Kühlenthal|86707
09-002101|Kutzenhausen|86500
09-002102|Langenneufnach|86863
09-002103|Langerringen|86853
09-002104|Langweid a.Lech|86462
09-002105|Meitingen|86405
09-002106|Mickhausen|86866
09-002107|Mittelneufnach|86868
09-002108|Neusäß|86356
09-002109|Nordendorf|86695
09-002110|Oberottmarshausen|86507
09-002111|Scherstetten|86872
09-002112|Schwabmünchen|86830
09-002113|Stadtbergen|86391
09-002114|Thierhaupten|86672
09-002115|Untermeitingen|86836
09-002116|Ustersbach|86514
09-002117|Walkertshofen|86877
09-002118|Wehringen|86517
09-002119|Welden|86465
09-002120|Westendorf|86707
09-002121|Zusmarshausen|86441
09-002122|Schmellerforst|86424
09-002123|Aislingen|89344
09-002124|Bachhagel|89429
09-002125|Bächingen a.d.Brenz|89431
09-002126|Binswangen|86637
09-002127|Bissingen|86657
09-002128|Blindheim|89434
09-002129|Buttenwiesen|86647
09-002130|Dillingen a.d.Donau|89407
09-002131|Glött|89353
09-002132|Gundelfingen a.d.Donau|89423
09-002133|Haunsheim|89437
09-002134|Höchstädt a.d.Donau|89420
09-002135|Holzheim|89438
09-002136|Laugna|86502
09-002137|Lauingen (Donau)|89415
09-002138|Lutzingen|89440
09-002139|Mödingen|89426
09-002140|Finningen|89435
09-002141|Medlingen|89441
09-002142|Schwenningen|89443
09-002143|Syrgenstein|89428
09-002144|Villenbach|86637
09-002145|Wertingen|86637
09-002146|Wittislingen|89426
09-002147|Ziertheim|89446
09-002148|Zöschingen|89447
09-002149|Zusamaltheim|86637
09-002150|Aletshausen|86480
09-002151|Balzhausen|86483
09-002152|Ursberg|86513
09-002153|Breitenthal|86488
09-002154|Bubesheim|89347
09-002155|Bibertal|89346
09-002156|Burgau|89331
09-002157|Burtenbach|89349
09-002158|Deisenhausen|86489
09-002159|Dürrlauingen|89350
09-002160|Ebershausen|86491
09-002161|Ellzee|89352
09-002162|Günzburg|89312
09-002163|Gundremmingen|89355
09-002164|Haldenwang|89356
09-002165|Ichenhausen|89335
09-002166|Jettingen-Scheppach|89343
09-002167|Kammeltal|89358
09-002168|Kötz|89359
09-002169|Krumbach (Schwaben)|86381
09-002170|Landensberg|89361
09-002171|Leipheim|89340
09-002172|Münsterhausen|86505
09-002173|Neuburg a.d.Kammel|86476
09-002174|Aichen|86479
09-002175|Offingen|89362
09-002176|Rettenbach|89364
09-002177|Röfingen|89365
09-002178|Thannhausen|86470
09-002179|Wiesenbach|86519
09-002180|Waldstetten|89367
09-002181|Waltenhausen|86480
09-002182|Winterbach|89368
09-002183|Ziemetshausen|86473
09-002184|Ebershauser-Nattenhauser Wald|86491
09-002185|Winzerwald|86480
09-002186|Altenstadt|89281
09-002187|Bellenberg|89287
09-002188|Buch|89290
09-002189|Holzheim|89291
09-002190|Illertissen|89257
09-002191|Kellmünz a.d.Iller|89293
09-002192|Nersingen|89278
09-002193|Neu-Ulm|89231
09-002194|Neu-Ulm|89233
09-002195|Elchingen|89275
09-002196|Oberroth|89294
09-002197|Osterberg|89296
09-002198|Pfaffenhofen a.d.Roth|89284
09-002199|Roggenburg|89297
09-002200|Senden|89250
09-002201|Unterroth|89299
09-002202|Vöhringen|89269
09-002203|Weißenhorn|89264
09-002204|Auwald|89257
09-002205|Oberroggenburger Wald|89297
09-002206|Stoffenrieder Forst|89297
09-002207|Unterroggenburger Wald|89297
09-002208|Bodolz|88131
09-002209|Gestratz|88167
09-002210|Grünenbach|88167
09-002211|Heimenkirch|88178
09-002212|Hergensweiler|88138
09-002213|Lindau (Bodensee)|88131
09-002214|Lindenberg i.Allgäu|88161
09-002215|Maierhöfen|88167
09-002216|Nonnenhorn|88149
09-002217|Oberreute|88179
09-002218|Opfenbach|88145
09-002219|Röthenbach (Allgäu)|88167
09-002220|Scheidegg|88175
09-002221|Sigmarszell|88138
09-002222|Stiefenhofen|88167
09-002223|Wasserburg (Bodensee)|88142
09-002224|Weiler-Simmerberg|88171
09-002225|Weißensberg|88138
09-002226|Hergatz|88145
09-002227|Aitrang|87648
09-002228|Biessenhofen|87640
09-002229|Baisweil|87650
09-002230|Bidingen|87651
09-002231|Buchloe|86807
09-002232|Eggenthal|87653
09-002233|Eisenberg|87637
09-002234|Friesenried|87654
09-002235|Füssen|87629
09-002236|Germaringen|87656
09-002237|Görisried|87657
09-002238|Hopferau|87659
09-002239|Günzach|87634
09-002240|Irsee|87660
09-002241|Jengen|86860
09-002242|Kaltental|87662
09-002243|Kraftisried|87647
09-002244|Lamerdingen|86862
09-002245|Lechbruck am See|86983
09-002246|Lengenwang|87663
09-002247|Marktoberdorf|87616
09-002248|Mauerstetten|87665
09-002249|Nesselwang|87484
09-002250|Obergünzburg|87634
09-002251|Oberostendorf|86869
09-002252|Osterzell|87662
09-002253|Pforzen|87666
09-002254|Pfronten|87459
09-002255|Rieden am Forggensee|87669
09-002256|Rieden|87668
09-002257|Ronsberg|87671
09-002258|Roßhaupten|87672
09-002259|Ruderatshofen|87674
09-002260|Rückholz|87494
09-002261|Schwangau|87645
09-002262|Seeg|87637
09-002263|Stötten a.Auerberg|87675
09-002264|Stöttwang|87677
09-002265|Halblech|87642
09-002266|Unterthingau|87647
09-002267|Untrasried|87496
09-002268|Waal|86875
09-002269|Wald|87616
09-002270|Westendorf|87679
09-002271|Rettenbach a.Auerberg|87675
09-002272|Amberg|86854
09-002273|Apfeltrach|87742
09-002274|Babenhausen|87727
09-002275|Bad Wörishofen|86825
09-002276|Benningen|87734
09-002277|Böhen|87736
09-002278|Boos|87737
09-002279|Breitenbrunn|87739
09-002280|Buxheim|87740
09-002281|Dirlewang|87742
09-002282|Egg a.d.Günz|87743
09-002283|Eppishausen|87745
09-002284|Erkheim|87746
09-002285|Ettringen|86833
09-002286|Fellheim|87748
09-002287|Bad Grönenbach|87730
09-002288|Hawangen|87749
09-002289|Heimertingen|87751
09-002290|Holzgünz|87752
09-002291|Kirchhaslach|87755
09-002292|Kirchheim i.Schw.|87757
09-002293|Kronburg|87758
09-002294|Lachen|87760
09-002295|Lauben|87761
09-002296|Lautrach|87763
09-002297|Legau|87764
09-002298|Markt Rettenbach|87733
09-002299|Markt Wald|86865
09-002300|Memmingerberg|87766
09-002301|Mindelheim|87719
09-002302|Niederrieden|87767
09-002303|Kammlach|87754
09-002304|Oberrieden|87769
09-002305|Oberschönegg|87770
09-002306|Ottobeuren|87724
09-002307|Pfaffenhausen|87772
09-002308|Pleß|87773
09-002309|Salgen|87775
09-002310|Sontheim|87776
09-002311|Stetten|87778
09-002312|Trunkelsberg|87779
09-002313|Türkheim|86842
09-002314|Tussenhausen|86874
09-002315|Ungerhausen|87781
09-002316|Ungerhauser Wald|87781
09-002317|Unteregg|87782
09-002318|Rammingen|86871
09-002319|Westerheim|87784
09-002320|Wiedergeltingen|86879
09-002321|Winterrieden|87785
09-002322|Wolfertschwenden|87787
09-002323|Woringen|87789
09-002324|Kettershausen|86498
09-002325|Alerheim|86733
09-002326|Amerdingen|86735
09-002327|Asbach-Bäumenheim|86663
09-002328|Auhausen|86736
09-002329|Buchdorf|86675
09-002330|Daiting|86653
09-002331|Deiningen|86738
09-002332|Donauwörth|86609
09-002333|Ederheim|86739
09-002334|Ehingen a.Ries|86741
09-002335|Forheim|86735
09-002336|Fremdingen|86742
09-002337|Fünfstetten|86681
09-002338|Genderkingen|86682
09-002339|Hainsfarth|86744
09-002340|Harburg (Schwaben)|86655
09-002341|Hohenaltheim|86745
09-002342|Holzheim|86684
09-002343|Huisheim|86685
09-002344|Kaisheim|86687
09-002345|Maihingen|86747
09-002346|Marktoffingen|86748
09-002347|Marxheim|86688
09-002348|Megesheim|86750
09-002349|Mertingen|86690
09-002350|Mönchsdeggingen|86751
09-002351|Möttingen|86753
09-002352|Monheim|86653
09-002353|Münster|86692
09-002354|Munningen|86754
09-002355|Niederschönenfeld|86694
09-002356|Riesbürg|73469
09-002357|Nördlingen|86720
09-002358|Oberndorf a.Lech|86698
09-002359|Oettingen i.Bay.|86732
09-002360|Otting|86700
09-002361|Rain|86641
09-002362|Reimlingen|86756
09-002363|Rögling|86703
09-002364|Tagmersheim|86704
09-002365|Tapfheim|86660
09-002366|Wallerstein|86757
09-002367|Wechingen|86759
09-002368|Wemding|86650
09-002369|Wolferstadt|86709
09-002370|Dornstadt-Linkersbaindt|86736
09-002371|Esterholz|86641
09-002372|Altusried|87452
09-002373|Balderschwang|87538
09-002374|Betzigau|87488
09-002375|Blaichach|87544
09-002376|Bolsterlang|87538
09-002377|Buchenberg|87474
09-002378|Burgberg i.Allgäu|87545
09-002379|Dietmannsried|87463
09-002380|Durach|87471
09-002381|Fischen i.Allgäu|87538
09-002382|Haldenwang|87490
09-002383|Bad Hindelang|87541
09-002384|Immenstadt i.Allgäu|87509
09-002385|Lauben|87493
09-002386|Missen-Wilhams|87547
09-002387|Oy-Mittelberg|87466
09-002388|Obermaiselstein|87538
09-002389|Oberstaufen|87534
09-002390|Oberstdorf|87561
09-002391|Ofterschwang|87527
09-002392|Rettenberg|87549
09-002393|Sonthofen|87527
09-002394|Sulzberg|87477
09-002395|Waltenhofen|87448
09-002396|Weitnau|87480
09-002397|Wertach|87497
09-002398|Wiggensbach|87487
09-002399|Wildpoldsried|87499
09-002400|Kempter Wald|87488
10-000001|Saarbrücken|66111
10-000002|Saarbrücken|66113
10-000003|Saarbrücken|66115
10-000004|Saarbrücken|66117
10-000005|Saarbrücken|66119
10-000006|Saarbrücken|66121
10-000007|Saarbrücken|66123
10-000008|Saarbrücken|66125
10-000009|Saarbrücken|66126
10-000010|Saarbrücken|66127
10-000011|Saarbrücken|66128
10-000012|Saarbrücken|66129
10-000013|Saarbrücken|66130
10-000014|Saarbrücken|66131
10-000015|Saarbrücken|66132
10-000016|Saarbrücken|66133
10-000017|Saarbrücken|66292
10-000018|Friedrichsthal|66299
10-000019|Großrosseln|66352
10-000020|Heusweiler|66265
10-000021|Kleinblittersdorf|66271
10-000022|Püttlingen|66346
10-000023|Quierschied|66287
10-000024|Riegelsberg|66292
10-000025|Sulzbach/ Saar|66280
10-000026|Völklingen|66333
10-000027|Beckingen|66701
10-000028|Losheim am See|66679
10-000029|Merzig|66663
10-000030|Mettlach|66693
10-000031|Perl|66706
10-000032|Wadern|66687
10-000033|Weiskirchen|66709
10-000034|Eppelborn|66571
10-000035|Illingen|66557
10-000036|Merchweiler|66589
10-000037|Neunkirchen|66540
10-000038|Ottweiler|66564
10-000039|Schiffweiler|66578
10-000040|Spiesen-Elversberg|66583
10-000041|Dillingen/ Saar|66763
10-000042|Lebach|66822
10-000043|Nalbach|66809
10-000044|Rehlingen-Siersburg|66780
10-000045|Saarlouis|66740
10-000046|Saarwellingen|66793
10-000047|Schmelz|66839
10-000048|Schwalbach|66773
10-000049|Überherrn|66802
10-000050|Wadgassen|66787
10-000051|Wallerfangen|66798
10-000052|Bous|66359
10-000053|Ensdorf|66806
10-000054|Bexbach|66450
10-000055|Blieskastel|66440
10-000056|Gersheim|66453
10-000057|Homburg|66424
10-000058|Kirkel|66459
10-000059|Mandelbachtal|66399
10-000060|St. Ingbert|66386
10-000061|Freisen|66629
10-000062|Marpingen|66646
10-000063|Namborn|66640
10-000064|Nohfelden|66625
10-000065|Nonnweiler|66620
10-000066|Oberthal|66649
10-000067|St. Wendel|66606
10-000068|Tholey|66636
11-000001|Berlin-Mitte|10115
11-000002|Berlin-Mitte|10117
11-000003|Berlin-Mitte|10119
11-000004|Berlin-Mitte|10178
11-000005|Berlin-Mitte|10179
11-000006|Berlin-Friedrichshain-Kreuzberg|10243
11-000007|Berlin-Friedrichshain-Kreuzberg|10245
11-000008|Berlin-Friedrichshain-Kreuzberg|10247
11-000009|Berlin-Friedrichshain-Kreuzberg|10249
11-000010|Berlin-Lichtenberg|10315
11-000011|Berlin-Lichtenberg|10317
11-000012|Berlin-Lichtenberg|10318
11-000013|Berlin-Lichtenberg|10319
11-000014|Berlin-Lichtenberg|10365
11-000015|Berlin-Lichtenberg|10367
11-000016|Berlin-Lichtenberg|10369
11-000017|Berlin-Pankow|10405
11-000018|Berlin-Pankow|10407
11-000019|Berlin-Pankow|10409
11-000020|Berlin-Pankow|10435
11-000021|Berlin-Pankow|10437
11-000022|Berlin-Pankow|10439
11-000023|Berlin-Mitte|10551
11-000024|Berlin-Mitte|10553
11-000025|Berlin-Mitte|10555
11-000026|Berlin-Mitte|10557
11-000027|Berlin-Mitte|10559
11-000028|Berlin-Charlottenburg-Wilmersdorf|10585
11-000029|Berlin-Charlottenburg-Wilmersdorf|10587
11-000030|Berlin-Charlottenburg-Wilmersdorf|10589
11-000031|Berlin-Charlottenburg-Wilmersdorf|10623
11-000032|Berlin-Charlottenburg-Wilmersdorf|10625
11-000033|Berlin-Charlottenburg-Wilmersdorf|10627
11-000034|Berlin-Charlottenburg-Wilmersdorf|10629
11-000035|Berlin-Charlottenburg-Wilmersdorf|10707
11-000036|Berlin-Charlottenburg-Wilmersdorf|10709
11-000037|Berlin-Charlottenburg-Wilmersdorf|10711
11-000038|Berlin-Charlottenburg-Wilmersdorf|10713
11-000039|Berlin-Charlottenburg-Wilmersdorf|10715
11-000040|Berlin-Charlottenburg-Wilmersdorf|10717
11-000041|Berlin-Charlottenburg-Wilmersdorf|10719
11-000042|Berlin-Tempelhof-Schöneberg|10777
11-000043|Berlin-Tempelhof-Schöneberg|10779
11-000044|Berlin-Tempelhof-Schöneberg|10781
11-000045|Berlin-Tempelhof-Schöneberg|10783
11-000046|Berlin-Mitte|10785
11-000047|Berlin-Mitte|10787
11-000048|Berlin-Tempelhof-Schöneberg|10825
11-000049|Berlin-Tempelhof-Schöneberg|10827
11-000050|Berlin-Tempelhof-Schöneberg|10829
11-000051|Berlin-Friedrichshain-Kreuzberg|10961
11-000052|Berlin-Friedrichshain-Kreuzberg|10963
11-000053|Berlin-Friedrichshain-Kreuzberg|10965
11-000054|Berlin-Friedrichshain-Kreuzberg|10967
11-000055|Berlin-Friedrichshain-Kreuzberg|10969
11-000056|Berlin-Friedrichshain-Kreuzberg|10997
11-000057|Berlin-Friedrichshain-Kreuzberg|10999
11-000058|Berlin-Neukölln|12043
11-000059|Berlin-Neukölln|12045
11-000060|Berlin-Neukölln|12047
11-000061|Berlin-Neukölln|12049
11-000062|Berlin-Neukölln|12051
11-000063|Berlin-Neukölln|12053
11-000064|Berlin-Neukölln|12055
11-000065|Berlin-Neukölln|12057
11-000066|Berlin-Neukölln|12059
11-000067|Berlin-Tempelhof-Schöneberg|12099
11-000068|Berlin-Tempelhof-Schöneberg|12101
11-000069|Berlin-Tempelhof-Schöneberg|12103
11-000070|Berlin-Tempelhof-Schöneberg|12105
11-000071|Berlin-Tempelhof-Schöneberg|12107
11-000072|Berlin-Tempelhof-Schöneberg|12109
11-000073|Berlin-Tempelhof-Schöneberg|12157
11-000074|Berlin-Tempelhof-Schöneberg|12159
11-000075|Berlin-Tempelhof-Schöneberg|12161
11-000076|Berlin-Steglitz-Zehlendorf|12163
11-000077|Berlin-Steglitz-Zehlendorf|12165
11-000078|Berlin-Steglitz-Zehlendorf|12167
11-000079|Berlin-Steglitz-Zehlendorf|12169
11-000080|Berlin-Steglitz-Zehlendorf|12203
11-000081|Berlin-Steglitz-Zehlendorf|12205
11-000082|Berlin-Steglitz-Zehlendorf|12207
11-000083|Berlin-Steglitz-Zehlendorf|12209
11-000084|Berlin-Steglitz-Zehlendorf|12247
11-000085|Berlin-Steglitz-Zehlendorf|12249
11-000086|Berlin-Tempelhof-Schöneberg|12277
11-000087|Berlin-Tempelhof-Schöneberg|12279
11-000088|Berlin-Tempelhof-Schöneberg|12305
11-000089|Berlin-Tempelhof-Schöneberg|12307
11-000090|Berlin-Tempelhof-Schöneberg|12309
11-000091|Berlin-Neukölln|12347
11-000092|Berlin-Neukölln|12349
11-000093|Berlin-Neukölln|12351
11-000094|Berlin-Neukölln|12353
11-000095|Berlin-Neukölln|12355
11-000096|Berlin-Neukölln|12357
11-000097|Berlin-Neukölln|12359
11-000098|Berlin-Treptow-Köpenick|12435
11-000099|Berlin-Treptow-Köpenick|12437
11-000100|Berlin-Treptow-Köpenick|12439
11-000101|Berlin-Treptow-Köpenick|12459
11-000102|Berlin-Treptow-Köpenick|12487
11-000103|Berlin-Treptow-Köpenick|12489
11-000104|Berlin-Treptow-Köpenick|12524
11-000105|Berlin-Treptow-Köpenick|12526
11-000106|Berlin-Treptow-Köpenick|12527
11-000107|Berlin-Treptow-Köpenick|12555
11-000108|Berlin-Treptow-Köpenick|12557
11-000109|Berlin-Treptow-Köpenick|12559
11-000110|Berlin-Treptow-Köpenick|12587
11-000111|Berlin-Treptow-Köpenick|12589
11-000112|Berlin-Marzahn-Hellersdorf|12619
11-000113|Berlin-Marzahn-Hellersdorf|12621
11-000114|Berlin-Marzahn-Hellersdorf|12623
11-000115|Berlin-Marzahn-Hellersdorf|12627
11-000116|Berlin-Marzahn-Hellersdorf|12629
11-000117|Berlin-Marzahn-Hellersdorf|12679
11-000118|Berlin-Marzahn-Hellersdorf|12681
11-000119|Berlin-Marzahn-Hellersdorf|12683
11-000120|Berlin-Marzahn-Hellersdorf|12685
11-000121|Berlin-Marzahn-Hellersdorf|12687
11-000122|Berlin-Marzahn-Hellersdorf|12689
11-000123|Berlin-Lichtenberg|13051
11-000124|Berlin-Lichtenberg|13053
11-000125|Berlin-Lichtenberg|13055
11-000126|Berlin-Lichtenberg|13057
11-000127|Berlin-Lichtenberg|13059
11-000128|Berlin-Pankow|13086
11-000129|Berlin-Pankow|13088
11-000130|Berlin-Pankow|13089
11-000131|Berlin-Pankow|13125
11-000132|Berlin-Pankow|13127
11-000133|Berlin-Pankow|13129
11-000134|Berlin-Pankow|13156
11-000135|Berlin-Pankow|13158
11-000136|Berlin-Pankow|13159
11-000137|Berlin-Pankow|13187
11-000138|Berlin-Pankow|13189
11-000139|Berlin-Mitte|13347
11-000140|Berlin-Mitte|13349
11-000141|Berlin-Mitte|13351
11-000142|Berlin-Mitte|13353
11-000143|Berlin-Mitte|13355
11-000144|Berlin-Mitte|13357
11-000145|Berlin-Mitte|13359
11-000146|Berlin-Reinickendorf|13403
11-000147|Berlin-Reinickendorf|13405
11-000148|Berlin-Reinickendorf|13407
11-000149|Berlin-Reinickendorf|13409
11-000150|Berlin-Reinickendorf|13435
11-000151|Berlin-Reinickendorf|13437
11-000152|Berlin-Reinickendorf|13439
11-000153|Berlin-Reinickendorf|13465
11-000154|Berlin-Reinickendorf|13467
11-000155|Berlin-Reinickendorf|13469
11-000156|Berlin-Reinickendorf|13503
11-000157|Berlin-Reinickendorf|13505
11-000158|Berlin-Reinickendorf|13507
11-000159|Berlin-Reinickendorf|13509
11-000160|Berlin-Spandau|13581
11-000161|Berlin-Spandau|13583
11-000162|Berlin-Spandau|13585
11-000163|Berlin-Spandau|13587
11-000164|Berlin-Spandau|13589
11-000165|Berlin-Spandau|13591
11-000166|Berlin-Spandau|13593
11-000167|Berlin-Spandau|13595
11-000168|Berlin-Spandau|13597
11-000169|Berlin-Spandau|13599
11-000170|Berlin-Charlottenburg-Wilmersdorf|13627
11-000171|Berlin-Spandau|13629
11-000172|Berlin-Charlottenburg-Wilmersdorf|14050
11-000173|Berlin-Charlottenburg-Wilmersdorf|14052
11-000174|Berlin-Charlottenburg-Wilmersdorf|14053
11-000175|Berlin-Charlottenburg-Wilmersdorf|14055
11-000176|Berlin-Charlottenburg-Wilmersdorf|14057
11-000177|Berlin-Charlottenburg-Wilmersdorf|14059
11-000178|Berlin-Spandau|14089
11-000179|Berlin-Steglitz-Zehlendorf|14109
11-000180|Berlin-Steglitz-Zehlendorf|14129
11-000181|Berlin-Steglitz-Zehlendorf|14163
11-000182|Berlin-Steglitz-Zehlendorf|14165
11-000183|Berlin-Steglitz-Zehlendorf|14167
11-000184|Berlin-Steglitz-Zehlendorf|14169
11-000185|Berlin-Charlottenburg-Wilmersdorf|14193
11-000186|Berlin-Steglitz-Zehlendorf|14195
11-000187|Berlin-Charlottenburg-Wilmersdorf|14197
11-000188|Berlin-Charlottenburg-Wilmersdorf|14199
12-000001|Brandenburg an der Havel|14770
12-000002|Brandenburg an der Havel|14772
12-000003|Brandenburg an der Havel|14774
12-000004|Brandenburg an der Havel|14776
12-000005|Brandenburg an der Havel|14778
12-000006|Brandenburg an der Havel|14778
12-000007|Cottbus|03042
12-000008|Cottbus|03044
12-000009|Cottbus|03046
12-000010|Cottbus|03048
12-000011|Cottbus|03050
12-000012|Cottbus|03051
12-000013|Cottbus|03052
12-000014|Cottbus|03053
12-000015|Cottbus|03054
12-000016|Cottbus|03055
12-000017|Frankfurt (Oder)|15230
12-000018|Frankfurt (Oder)|15232
12-000019|Frankfurt (Oder)|15234
12-000020|Frankfurt (Oder)|15236
12-000021|Potsdam|14467
12-000022|Potsdam|14469
12-000023|Potsdam|14471
12-000024|Potsdam|14473
12-000025|Potsdam|14476
12-000026|Potsdam|14476
12-000027|Potsdam|14478
12-000028|Potsdam|14480
12-000029|Potsdam|14482
12-000030|Potsdam|14669
12-000031|Ahrensfelde|16356
12-000032|Althüttendorf|16247
12-000033|Bernau bei Berlin|16321
12-000034|Biesenthal|16359
12-000035|Breydin|16230
12-000036|Britz|16230
12-000037|Chorin|16230
12-000038|Eberswalde|16225
12-000039|Friedrichswalde|16247
12-000040|Hohenfinow|16248
12-000041|Joachimsthal|16247
12-000042|Liepe|16248
12-000043|Lunow-Stolzenhagen|16248
12-000044|Marienwerder|16348
12-000045|Melchow|16230
12-000046|Niederfinow|16248
12-000047|Oderberg|16248
12-000048|Panketal|16341
12-000049|Parsteinsee|16248
12-000050|Rüdnitz|16321
12-000051|Schorfheide|16244
12-000052|Sydower Fließ|16230
12-000053|Wandlitz|16348
12-000054|Werneuchen|16356
12-000055|Ziethen|16247
12-000056|Alt Zauche-Wußwerk|15913
12-000057|Bestensee|15741
12-000058|Byhleguhre-Byhlen|15913
12-000059|Drahnsdorf|15938
12-000060|Eichwalde|15732
12-000061|Golßen|15938
12-000062|Groß Köris|15746
12-000063|Halbe|15757
12-000064|Heidesee|15754
12-000065|Heideblick|15926
12-000066|Jamlitz|15868
12-000067|Bersteland|15910
12-000068|Kasel-Golzig|15938
12-000069|Königs Wusterhausen|15713
12-000070|Krausnick-Groß Wasserburg|15910
12-000071|Lieberose|15868
12-000072|Lübben (Spreewald)|15907
12-000073|Luckau|15926
12-000074|Märkisch Buchholz|15748
12-000075|Märkische Heide|15913
12-000076|Mittenwalde|15749
12-000077|Münchehofe|15748
12-000078|Neu Zauche|15913
12-000079|Rietzneuendorf-Staakow|15910
12-000080|Schlepzig|15910
12-000081|Schönefeld|12529
12-000082|Schönwald|15910
12-000083|Schulzendorf|15732
12-000084|Schwerin|15755
12-000085|Schwielochsee|15913
12-000086|Spreewaldheide|15913
12-000087|Steinreich|15938
12-000088|Straupitz|15913
12-000089|Teupitz|15755
12-000090|Unterspreewald|15910
12-000091|Wildau|15745
12-000092|Zeuthen|15738
12-000093|Bad Liebenwerda|04924
12-000094|Crinitz|03246
12-000095|Doberlug-Kirchhain|03253
12-000096|Elsterwerda|04910
12-000097|Falkenberg/Elster|04895
12-000098|Fichtwald|04936
12-000099|Finsterwalde|03238
12-000100|Gorden-Staupitz|03238
12-000101|Gröden|04932
12-000102|Großthiemig|04932
12-000103|Heideland|03238
12-000104|Herzberg (Elster)|04916
12-000105|Hirschfeld|04932
12-000106|Hohenbucko|04936
12-000107|Hohenleipisch|04934
12-000108|Kremitzaue|04936
12-000109|Lebusa|04936
12-000110|Lichterfeld-Schacksdorf|03238
12-000111|Massen-Niederlausitz|03238
12-000112|Merzdorf|04932
12-000113|Mühlberg/Elbe|04895
12-000114|Plessa|04928
12-000115|Röderland|04932
12-000116|Rückersdorf|03238
12-000117|Sallgast|03238
12-000118|Schilda|03253
12-000119|Schlieben|04936
12-000120|Schönborn|03253
12-000121|Schönewalde|04916
12-000122|Schraden|04928
12-000123|Sonnewalde|03249
12-000124|Tröbitz|03253
12-000125|Uebigau-Wahrenbrück|04924
12-000126|Brieselang|14656
12-000127|Dallgow-Döberitz|14624
12-000128|Potsdam|14624
12-000129|Falkensee|14612
12-000130|Friesack|14662
12-000131|Gollenberg|14728
12-000132|Großderschau|16845
12-000133|Havelaue|14715
12-000134|Wiesenaue|14662
12-000135|Ketzin/Havel|14669
12-000136|Kleßen-Görne|14728
12-000137|Kotzen|14715
12-000138|Märkisch Luch|14715
12-000139|Milower Land|14715
12-000140|Mühlenberge|14662
12-000141|Nauen|14641
12-000142|Nennhausen|14715
12-000143|Paulinenaue|14641
12-000144|Pessin|14641
12-000145|Premnitz|14727
12-000146|Rathenow|14712
12-000147|Retzow|14641
12-000148|Rhinow|14728
12-000149|Schönwalde-Glien|14621
12-000150|Seeblick|14715
12-000151|Stechow-Ferchesar|14715
12-000152|Wustermark|14641
12-000153|Alt Tucheband|15328
12-000154|Altlandsberg|15345
12-000155|Bad Freienwalde (Oder)|16259
12-000156|Beiersdorf-Freudenberg|16259
12-000157|Bleyen-Genschmar|15328
12-000158|Bliesdorf|16269
12-000159|Buckow (Märkische Schweiz)|15377
12-000160|Falkenberg|16259
12-000161|Falkenhagen (Mark)|15306
12-000162|Fichtenhöhe|15306
12-000163|Fredersdorf-Vogelsdorf|15370
12-000164|Garzau-Garzin|15345
12-000165|Golzow|15328
12-000166|Gusow-Platkow|15306
12-000167|Heckelberg-Brunow|16259
12-000168|Höhenland|16259
12-000169|Hoppegarten|15366
12-000170|Küstriner Vorland|15328
12-000171|Lebus|15326
12-000172|Letschin|15324
12-000173|Lietzen|15306
12-000174|Lindendorf|15306
12-000175|Märkische Höhe|15377
12-000176|Müncheberg|15374
12-000177|Neuenhagen bei Berlin|15366
12-000178|Neuhardenberg|15320
12-000179|Neulewin|16259
12-000180|Neutrebbin|15320
12-000181|Oberbarnim|15377
12-000182|Oderaue|16259
12-000183|Petershagen/Eggersdorf|15370
12-000184|Podelzig|15326
12-000185|Prötzel|15345
12-000186|Rehfelde|15345
12-000187|Reichenow-Möglin|15345
12-000188|Reitwein|15328
12-000189|Rüdersdorf bei Berlin|15562
12-000190|Seelow|15306
12-000191|Strausberg|15344
12-000192|Treplin|15236
12-000193|Vierlinden|15306
12-000194|Waldsieversdorf|15377
12-000195|Wriezen|16269
12-000196|Zechin|15328
12-000197|Zeschdorf|15326
12-000198|Birkenwerder|16547
12-000199|Fürstenberg/Havel|16798
12-000200|Glienicke/Nordbahn|16548
12-000201|Gransee|16775
12-000202|Großwoltersdorf|16775
12-000203|Hennigsdorf|16761
12-000204|Hohen Neuendorf|16540
12-000205|Kremmen|16766
12-000206|Leegebruch|16767
12-000207|Liebenwalde|16559
12-000208|Löwenberger Land|16775
12-000209|Mühlenbecker Land|16567
12-000210|Oberkrämer|16727
12-000211|Oranienburg|16515
12-000212|Schönermark|16775
12-000213|Sonnenberg|16775
12-000214|Stechlin|16775
12-000215|Velten|16727
12-000216|Zehdenick|16792
12-000217|Altdöbern|03229
12-000218|Bronkow|03205
12-000219|Calau|03205
12-000220|Frauendorf|01945
12-000221|Großkmehlen|01990
12-000222|Großräschen|01983
12-000223|Grünewald|01945
12-000224|Guteborn|01945
12-000225|Hermsdorf|01945
12-000226|Hohenbocka|01945
12-000227|Kroppen|01945
12-000228|Lauchhammer|01979
12-000229|Lindenau|01945
12-000230|Lübbenau/Spreewald|03222
12-000231|Luckaitztal|03229
12-000232|Neu-Seeland|03103
12-000233|Neupetershain|03103
12-000234|Ortrand|01990
12-000235|Ruhland|01945
12-000236|Schipkau|01994
12-000237|Schwarzbach|01945
12-000238|Schwarzheide|01987
12-000239|Senftenberg|01968
12-000240|Tettau|01945
12-000241|Vetschau/Spreewald|03226
12-000242|Bad Saarow|15526
12-000243|Beeskow|15848
12-000244|Berkenbrück|15518
12-000245|Briesen (Mark)|15518
12-000246|Brieskow-Finkenheerd|15295
12-000247|Diensdorf-Radlow|15864
12-000248|Eisenhüttenstadt|15890
12-000249|Erkner|15537
12-000250|Friedland|15848
12-000251|Fürstenwalde/Spree|15517
12-000252|Gosen-Neu Zittau|15537
12-000253|Groß Lindow|15295
12-000254|Grünheide (Mark)|15537
12-000255|Grunow-Dammendorf|15299
12-000256|Jacobsdorf|15236
12-000257|Langewahl|15518
12-000258|Lawitz|15898
12-000259|Mixdorf|15299
12-000260|Müllrose|15299
12-000261|Neißemünde|15898
12-000262|Neuzelle|15898
12-000263|Ragow-Merz|15848
12-000264|Rauen|15518
12-000265|Reichenwalde|15526
12-000266|Rietz-Neuendorf|15848
12-000267|Schlaubetal|15890
12-000268|Schöneiche bei Berlin|15566
12-000269|Siehdichum|15890
12-000270|Spreenhagen|15528
12-000271|Steinhöfel|15518
12-000272|Storkow (Mark)|15859
12-000273|Tauche|15848
12-000274|Vogelsang|15890
12-000275|Wendisch Rietz|15864
12-000276|Wiesenau|15295
12-000277|Woltersdorf|15569
12-000278|Ziltendorf|15295
12-000279|Breddin|16845
12-000280|Dabergotz|16818
12-000281|Dreetz|16845
12-000282|Fehrbellin|16833
12-000283|Heiligengrabe|16909
12-000284|Herzberg (Mark)|16835
12-000285|Kyritz|16866
12-000286|Lindow (Mark)|16835
12-000287|Märkisch Linden|16818
12-000288|Neuruppin|16827
12-000289|Neustadt (Dosse)|16845
12-000290|Rheinsberg|16831
12-000291|Rüthnick|16835
12-000292|Sieversdorf-Hohenofen|16845
12-000293|Storbeck-Frankendorf|16818
12-000294|Stüdenitz-Schönermark|16845
12-000295|Temnitzquell|16818
12-000296|Temnitztal|16845
12-000297|Vielitzsee|16835
12-000298|Walsleben|16818
12-000299|Wittstock/Dosse|16909
12-000300|Wusterhausen/Dosse|16845
12-000301|Zernitz-Lohm|16845
12-000302|Beelitz|14547
12-000303|Beetzsee|14778
12-000304|Beetzseeheide|14778
12-000305|Bad Belzig|14806
12-000306|Bensdorf|14789
12-000307|Borkheide|14822
12-000308|Borkwalde|14822
12-000309|Brück|14822
12-000310|Linthe|14822
12-000311|Buckautal|14793
12-000312|Golzow|14778
12-000313|Görzke|14828
12-000314|Gräben|14793
12-000315|Groß Kreutz (Havel)|14550
12-000316|Havelsee|14798
12-000317|Kleinmachnow|14532
12-000318|Kloster Lehnin|14797
12-000319|Michendorf|14552
12-000320|Mühlenfließ|14822
12-000321|Niemegk|14823
12-000322|Nuthetal|14558
12-000323|Päwesin|14778
12-000324|Planebruch|14822
12-000325|Planetal|14806
12-000326|Rabenstein/Fläming|14823
12-000327|Rosenau|14789
12-000328|Roskow|14778
12-000329|Seddiner See|14554
12-000330|Stahnsdorf|14532
12-000331|Teltow|14513
12-000332|Treuenbrietzen|14929
12-000333|Wenzlow|14778
12-000334|Werder (Havel)|14542
12-000335|Schwielowsee|14548
12-000336|Wiesenburg/Mark|14827
12-000337|Wollin|14778
12-000338|Wusterwitz|14789
12-000339|Ziesar|14793
12-000340|Bad Wilsnack|19336
12-000341|Berge|19348
12-000342|Breese|19322
12-000343|Cumlosen|19322
12-000344|Gerdshagen|16928
12-000345|Groß Pankow (Prignitz)|16928
12-000346|Gülitz-Reetz|19348
12-000347|Gumtow|16866
12-000348|Halenbeck-Rohlsdorf|16945
12-000349|Karstädt|19357
12-000350|Kümmernitztal|16945
12-000351|Lanz|19309
12-000352|Legde/Quitzöbel|19336
12-000353|Lenzen (Elbe)|19309
12-000354|Lenzerwische|19309
12-000355|Marienfließ|16945
12-000356|Meyenburg|16945
12-000357|Perleberg|19348
12-000358|Pirow|19348
12-000359|Plattenburg|19339
12-000360|Pritzwalk|16928
12-000361|Putlitz|16949
12-000362|Rühstädt|19322
12-000363|Triglitz|16949
12-000364|Weisen|19322
12-000365|Wittenberge|19322
12-000366|Briesen|03096
12-000367|Burg (Spreewald)|03096
12-000368|Dissen-Striesow|03096
12-000369|Döbern|03159
12-000370|Drachhausen|03185
12-000371|Drebkau|03116
12-000372|Drehnow|03185
12-000373|Felixsee|03130
12-000374|Forst (Lausitz)|03149
12-000375|Groß Schacksdorf-Simmersdorf|03149
12-000376|Guben|03172
12-000377|Guhrow|03096
12-000378|Heinersbrück|03185
12-000379|Jämlitz-Klein Düben|03130
12-000380|Jänschwalde|03197
12-000381|Kolkwitz|03099
12-000382|Neiße-Malxetal|03159
12-000383|Neuhausen/Spree|03058
12-000384|Peitz|03185
12-000385|Schenkendöbern|03172
12-000386|Schmogrow-Fehrow|03096
12-000387|Spremberg|03130
12-000388|Tauer|03185
12-000389|Teichland|03185
12-000390|Tschernitz|03130
12-000391|Turnow-Preilack|03185
12-000392|Welzow|03119
12-000393|Werben|03096
12-000394|Wiesengrund|03149
12-000395|Am Mellensee|15838
12-000396|Baruth/Mark|15837
12-000397|Blankenfelde-Mahlow|15827
12-000398|Dahme/Mark|15936
12-000399|Dahmetal|15936
12-000400|Großbeeren|14979
12-000401|Ihlow|15936
12-000402|Jüterbog|14913
12-000403|Luckenwalde|14943
12-000404|Ludwigsfelde|14974
12-000405|Niedergörsdorf|14913
12-000406|Niederer Fläming|14913
12-000407|Nuthe-Urstromtal|14947
12-000408|Rangsdorf|15834
12-000409|Trebbin|14959
12-000410|Zossen|15806
12-000411|Angermünde|16278
12-000412|Berkholz-Meyenburg|16306
12-000413|Boitzenburger Land|17268
12-000414|Brüssow|17326
12-000415|Carmzow-Wallmow|17291
12-000416|Casekow|16306
12-000417|Flieth-Stegelitz|17268
12-000418|Gartz (Oder)|16307
12-000419|Gerswalde|17268
12-000420|Göritz|17291
12-000421|Gramzow|17291
12-000422|Grünow|17291
12-000423|Hohenselchow-Groß Pinnow|16306
12-000424|Lychen|17279
12-000425|Mark Landin|16278
12-000426|Mescherin|16307
12-000427|Milmersdorf|17268
12-000428|Mittenwalde|17268
12-000429|Nordwestuckermark|17291
12-000430|Oberuckersee|17291
12-000431|Pinnow|16278
12-000432|Prenzlau|17291
12-000433|Randowtal|17291
12-000434|Schenkenberg|17291
12-000435|Schöneberg|16278
12-000436|Schönfeld|17291
12-000437|Schwedt/Oder|16303
12-000438|Tantow|16307
12-000439|Temmen-Ringenwalde|17268
12-000440|Templin|17268
12-000441|Uckerfelde|17291
12-000442|Uckerland|17337
12-000443|Passow|16306
12-000444|Zichow|16306
13-000001|Rostock|18055
13-000002|Rostock|18057
13-000003|Rostock|18059
13-000004|Rostock|18069
13-000005|Rostock|18106
13-000006|Rostock|18107
13-000007|Rostock|18109
13-000008|Rostock|18119
13-000009|Rostock|18146
13-000010|Rostock|18147
13-000011|Rostock|18181
13-000012|Rostock|18182
13-000013|Rostock|18211
13-000014|Schwerin|19053
13-000015|Schwerin|19055
13-000016|Schwerin|19057
13-000017|Schwerin|19057
13-000018|Schwerin|19059
13-000019|Schwerin|19061
13-000020|Schwerin|19063
13-000021|Schwerin|19069
13-000022|Schwerin|19069
13-000023|Alt Schwerin|17214
13-000024|Altenhagen|17091
13-000025|Altenhof|17209
13-000026|Altentreptow|17087
13-000027|Ankershagen|17219
13-000028|Bartow|17089
13-000029|Basedow|17139
13-000030|Beggerow|17111
13-000031|Beseritz|17039
13-000032|Blankenhof|17039
13-000033|Blankensee|17237
13-000034|Blumenholz|17237
13-000035|Bollewick|17207
13-000036|Borrentin|17111
13-000037|Bredenfelde|17153
13-000038|Breesen|17091
13-000039|Briggow|17153
13-000040|Brunn|17039
13-000041|Buchholz|17209
13-000042|Burg Stargard|17094
13-000043|Burow|17089
13-000044|Bütow|17209
13-000045|Carpin|17237
13-000046|Cölpin|17094
13-000047|Dargun|17159
13-000048|Datzetal|17099
13-000049|Demmin|17109
13-000050|Duckow|17139
13-000051|Faulenrost|17139
13-000052|Feldberger Seenlandschaft|17258
13-000053|Fincken|17209
13-000054|Friedland|17098
13-000055|Fünfseen|17213
13-000056|Galenbeck|17099
13-000057|Genzkow|17099
13-000058|Gielow|17139
13-000059|Gnevkow|17089
13-000060|Godendorf|17237
13-000061|Göhren-Lebbin|17213
13-000062|Golchen|17089
13-000063|Gotthun|17207
13-000064|Grabow-Below|17209
13-000065|Grabowhöfe|17194
13-000066|Grammentin|17153
13-000067|Grapzow|17089
13-000068|Grischow|17089
13-000069|Groß Kelle|17207
13-000070|Groß Miltzow|17349
13-000071|Groß Nemerow|17094
13-000072|Groß Plasten|17192
13-000073|Groß Teetzleben|17091
13-000074|Grünow|17237
13-000075|Gültz|17089
13-000076|Gülzow|17153
13-000077|Hohen Wangelin|17194
13-000078|Hohenbollentin|17111
13-000079|Hohenmocker|17111
13-000080|Hohenzieritz|17237
13-000081|Holldorf|17094
13-000082|Ivenack|17153
13-000083|Jabel|17194
13-000084|Jürgenstorf|17153
13-000085|Kargow|17192
13-000086|Kentzlin|17111
13-000087|Kieve|17209
13-000088|Kittendorf|17153
13-000089|Klein Vielen|17237
13-000090|Kletzin|17111
13-000091|Klink|17192
13-000092|Klocksin|17194
13-000093|Knorrendorf|17091
13-000094|Kratzeburg|17237
13-000095|Kriesow|17091
13-000096|Kublank|17349
13-000097|Kummerow|17139
13-000098|Lärz|17248
13-000099|Leizen|17209
13-000100|Lindenberg|17111
13-000101|Lindetal|17349
13-000102|Ludorf|17207
13-000103|Malchin|17139
13-000104|Malchow|17213
13-000105|Massow|17209
13-000106|Meesiger|17111
13-000107|Melz|17209
13-000108|Mirow|17252
13-000109|Möllenbeck|17237
13-000110|Möllenhagen|17219
13-000111|Mölln|17091
13-000112|Moltzow|17194
13-000113|Neddemin|17039
13-000114|Neetzka|17349
13-000115|Neubrandenburg|17033
13-000116|Neubrandenburg|17034
13-000117|Neubrandenburg|17036
13-000118|Neuenkirchen|17039
13-000119|Neukalen|17154
13-000120|Neustrelitz|17235
13-000121|Neverin|17039
13-000122|Nossendorf|17111
13-000123|Nossentiner Hütte|17214
13-000124|Penkow|17213
13-000125|Penzlin|17217
13-000126|Petersdorf|17348
13-000127|Pragsdorf|17094
13-000128|Priborn|17209
13-000129|Priepert|17255
13-000130|Pripsleben|17091
13-000131|Rechlin|17248
13-000132|Ritzerow|17153
13-000133|Röbel/Müritz|17207
13-000134|Röckwitz|17091
13-000135|Rosenow|17091
13-000136|Sarow|17111
13-000137|Schönbeck|17349
13-000138|Schönfeld|17111
13-000139|Schönhausen|17337
13-000140|Schwarz|17252
13-000141|Siedenbollentin|17089
13-000142|Siedenbrünzow|17111
13-000143|Sietow|17209
13-000144|Silz|17214
13-000145|Sommersdorf|17111
13-000146|Sponholz|17039
13-000147|Staven|17039
13-000148|Stavenhagen|17153
13-000149|Stuer|17209
13-000150|Torgelow am See|17192
13-000151|Trollenhagen|17039
13-000152|Tützpatz|17091
13-000153|Userin|17237
13-000154|Utzedel|17111
13-000155|Varchentin|17192
13-000156|Verchen|17111
13-000157|Vipperow|17209
13-000158|Voigtsdorf|17349
13-000159|Vollrathsruhe|17194
13-000160|Walow|17209
13-000161|Waren (Müritz)|17192
13-000162|Warrenzin|17111
13-000163|Werder|17089
13-000164|Breest|17089
13-000165|Wesenberg|17255
13-000166|Wildberg|17091
13-000167|Woggersin|17039
13-000168|Wokuhl-Dabelow|17237
13-000169|Wolde|17091
13-000170|Woldegk|17348
13-000171|Wredenhagen|17209
13-000172|Wulkenzin|17039
13-000173|Wustrow|17255
13-000174|Zepkow|17209
13-000175|Zettemin|17153
13-000176|Zirzow|17039
13-000177|Zislow|17209
13-000178|Peenehagen|17192
13-000179|Kuckssee|17217
13-000180|Schloen-Dratow|17192
13-000181|Admannshagen-Bargeshagen|18211
13-000182|Alt Bukow|18233
13-000183|Alt Sührkow|17166
13-000184|Altkalen|17179
13-000185|Am Salzhaff|18233
13-000186|Bad Doberan|18209
13-000187|Bartenshagen-Parkentin|18209
13-000188|Bastorf|18230
13-000189|Baumgarten|18249
13-000190|Benitz|18258
13-000191|Bentwisch|18182
13-000192|Bernitt|18246
13-000193|Biendorf|18230
13-000194|Blankenhagen|18182
13-000195|Boddin|17179
13-000196|Börgerende-Rethwisch|18211
13-000197|Bröbberow|18258
13-000198|Bützow|18246
13-000199|Cammin|18195
13-000200|Carinerland|18233
13-000201|Dahmen|17166
13-000202|Dalkendorf|17166
13-000203|Diekhof|18299
13-000204|Dobbin-Linstow|18292
13-000205|Dolgen am See|18299
13-000206|Dreetz|18249
13-000207|Dummerstorf|18196
13-000208|Elmenhorst/Lichtenhagen|18107
13-000209|Finkenthal|17179
13-000210|Gelbensande|18182
13-000211|Glasewitz|18276
13-000212|Gnewitz|18195
13-000213|Gnoien|17179
13-000214|Behren-Lübchin|17179
13-000215|Graal-Müritz|18181
13-000216|Grammow|18195
13-000217|Groß Roge|17166
13-000218|Groß Schwiesow|18276
13-000219|Groß Wokern|17166
13-000220|Groß Wüstenfelde|17168
13-000221|Gülzow-Prüzen|18276
13-000222|Güstrow|18273
13-000223|Gutow|18276
13-000224|Hohen Demzin|17166
13-000225|Hohen Sprenz|18299
13-000226|Hohenfelde|18209
13-000227|Hoppenrade|18292
13-000228|Jördenstorf|17168
13-000229|Jürgenshagen|18246
13-000230|Kassow|18258
13-000231|Kirch Mulsow|18233
13-000232|Klein Belitz|18246
13-000233|Klein Kussewitz|18182
13-000234|Klein Upahl|18276
13-000235|Kritzmow|18198
13-000236|Kröpelin|18236
13-000237|Kuchelmiß|18292
13-000238|Kühlungsborn|18225
13-000239|Kuhs|18276
13-000240|Laage|18299
13-000241|Lalendorf|18279
13-000242|Lambrechtshagen|18069
13-000243|Lelkendorf|17168
13-000244|Lohmen|18276
13-000245|Lühburg|17179
13-000246|Lüssow|18276
13-000247|Mistorf|18276
13-000248|Mönchhagen|18182
13-000249|Mühl Rosin|18276
13-000250|Neubukow|18233
13-000251|Nienhagen|18211
13-000252|Nustrow|18195
13-000253|Papendorf|18059
13-000254|Penzin|18249
13-000255|Plaaz|18276
13-000256|Pölchow|18059
13-000257|Poppendorf|18184
13-000258|Prebberede|17168
13-000259|Reddelich|18209
13-000260|Reimershagen|18276
13-000261|Krakow am See|18292
13-000262|Rerik|18230
13-000263|Rerik|0
13-000264|Retschow|18211
13-000265|Roggentin|18184
13-000266|Rövershagen|18182
13-000267|Rühn|18246
13-000268|Rukieten|18258
13-000269|Sanitz|18190
13-000270|Sarmstorf|18276
13-000271|Satow|18239
13-000272|Schorssow|17166
13-000273|Schwaan|18258
13-000274|Schwasdorf|17168
13-000275|Selpin|18195
13-000276|Stäbelow|18198
13-000277|Steffenshagen|18209
13-000278|Steinhagen|18246
13-000279|Stubbendorf|18195
13-000280|Sukow-Levitzow|17168
13-000281|Tarnow|18249
13-000282|Tessin|18195
13-000283|Teterow|17166
13-000284|Thelkow|18195
13-000285|Thulendorf|18184
13-000286|Broderstorf|18184
13-000287|Thürkow|17168
13-000288|Vorbeck|18258
13-000289|Walkendorf|17179
13-000290|Wardow|18299
13-000291|Warnkenhagen|17168
13-000292|Warnow|18249
13-000293|Wiendorf|18258
13-000294|Wittenbeck|18209
13-000295|Zarnewanz|18195
13-000296|Zehna|18276
13-000297|Zepelin|18246
13-000298|Ziesendorf|18059
13-000299|Ahrenshagen-Daskow|18320
13-000300|Ahrenshoop|18347
13-000301|Altefähr|18573
13-000302|Altenkirchen|18556
13-000303|Altenpleen|18445
13-000304|Baabe|18586
13-000305|Bad Sülze|18334
13-000306|Barth|18356
13-000307|Barth|18356
13-000308|Bergen auf Rügen|18528
13-000309|Binz|18609
13-000310|Born a. Darß|18375
13-000311|Born a. Darß|18375
13-000312|Breege|18556
13-000313|Breege|18556
13-000314|Buschvitz|18528
13-000315|Dettmannsdorf|18334
13-000316|Deyelsdorf|18513
13-000317|Dierhagen|18347
13-000318|Divitz-Spoldershagen|18314
13-000319|Dranske|18556
13-000320|Dranske|18556
13-000321|Drechow|18465
13-000322|Dreschvitz|18573
13-000323|Eixen|18334
13-000324|Elmenhorst|18510
13-000325|Franzburg|18461
13-000326|Fuhlendorf|18356
13-000327|Gager|18586
13-000328|Garz/Rügen|18574
13-000329|Gingst|18569
13-000330|Glewitz|18513
13-000331|Glowe|18551
13-000332|Göhren|18586
13-000333|Grammendorf|18513
13-000334|Gransebieth|18513
13-000335|Gremersdorf-Buchholz|18461
13-000336|Grimmen|18507
13-000337|Groß Kordshagen|18442
13-000338|Groß Mohrdorf|18445
13-000339|Gustow|18574
13-000340|Hugoldsdorf|18465
13-000341|Insel Hiddensee|18565
13-000342|Jakobsdorf|18442
13-000343|Karnin|18469
13-000344|Kenz-Küstrow|18314
13-000345|Klausdorf|18445
13-000346|Kluis|18569
13-000347|Kramerhof|18445
13-000348|Kramerhof|18445
13-000349|Kummerow|18442
13-000350|Lancken-Granitz|18586
13-000351|Lietzow|18528
13-000352|Lindholz|18334
13-000353|Löbnitz|18314
13-000354|Lohme|18551
13-000355|Lüdershagen|18314
13-000356|Lüssow|18442
13-000357|Marlow|18337
13-000358|Middelhagen|18586
13-000359|Millienhagen-Oebelitz|18461
13-000360|Neu Bartelshagen|18442
13-000361|Neuenkirchen|18569
13-000362|Niepars|18442
13-000363|Pantelitz|18442
13-000364|Papenhagen|18510
13-000365|Parchtitz|18528
13-000366|Patzig|18528
13-000367|Poseritz|18574
13-000368|Preetz|18445
13-000369|Prerow|18375
13-000370|Prohn|18445
13-000371|Pruchten|18356
13-000372|Putbus|18581
13-000373|Putbus|18581
13-000374|Putgarten|18556
13-000375|Ralswiek|18528
13-000376|Ralswiek|18528
13-000377|Rambin|18573
13-000378|Rappin|18528
13-000379|Ribnitz-Damgarten|18311
13-000380|Ribnitz-Damgarten|18311
13-000381|Wustrow|18347
13-000382|Richtenberg|18461
13-000383|Saal|18317
13-000384|Sagard|18551
13-000385|Samtens|18573
13-000386|Sassnitz|18546
13-000387|Sassnitz|18546
13-000388|Schaprode|18569
13-000389|Schlemmin|18320
13-000390|Sehlen|18528
13-000391|Sellin|18586
13-000392|Sellin|0
13-000393|Semlow|18334
13-000394|Splietsdorf|18513
13-000395|Steinhagen|18442
13-000396|Stralsund|18435
13-000397|Stralsund|18437
13-000398|Stralsund|18439
13-000399|Stralsund|18439
13-000400|Stralsund|18439
13-000401|Stralsund|18573
13-000402|Stralsund|18573
13-000403|Süderholz|18516
13-000404|Sundhagen|18519
13-000405|Thiessow|18586
13-000406|Trent|18569
13-000407|Tribsees|18465
13-000408|Trinwillershagen|18320
13-000409|Ummanz|18569
13-000410|Velgast|18469
13-000411|Weitenhagen|18461
13-000412|Wendisch Baggendorf|18513
13-000413|Wendorf|18442
13-000414|Wieck a. Darß|18375
13-000415|Wiek|18556
13-000416|Wiek|18556
13-000417|Wittenhagen|18510
13-000418|Zarrendorf|18510
13-000419|Zingst|18374
13-000420|Zirkow|18528
13-000421|Alt Meteln|19069
13-000422|Bad Kleinen|23996
13-000423|Barnekow|23968
13-000424|Benz|23970
13-000425|Bernstorf|23936
13-000426|Bibow|19417
13-000427|Blowatz|23974
13-000428|Bobitz|23996
13-000429|Boiensdorf|23974
13-000430|Boltenhagen|23946
13-000431|Boltenhagen|23946
13-000432|Brüsewitz|19071
13-000433|Carlow|19217
13-000434|Cramonshagen|19071
13-000435|Dalberg-Wendelstorf|19071
13-000436|Damshagen|23948
13-000437|Dassow|23942
13-000438|Dechow|19217
13-000439|Dorf Mecklenburg|23972
13-000440|Dragun|19205
13-000441|Gadebusch|19205
13-000442|Gägelow|23968
13-000443|Glasin|23992
13-000444|Gottesgabe|19209
13-000445|Grambow|19071
13-000446|Grevesmühlen|23936
13-000447|Grieben|23936
13-000448|Groß Molzahn|19217
13-000449|Groß Siemz|23923
13-000450|Groß Stieten|23972
13-000451|Hohen Viecheln|23996
13-000452|Hohenkirchen|23968
13-000453|Hohenkirchen|23968
13-000454|Holdorf|19205
13-000455|Hornstorf|23974
13-000456|Insel Poel|23999
13-000457|Jesendorf|19417
13-000458|Kalkhorst|23942
13-000459|Klein Trebbow|19069
13-000460|Klütz|23948
13-000461|Klütz|23948
13-000462|Kneese|19205
13-000463|Königsfeld|19217
13-000464|Krembz|19205
13-000465|Krusenhagen|23974
13-000466|Lockwisch|23923
13-000467|Lübberstorf|23992
13-000468|Lübow|23972
13-000469|Lübstorf|19069
13-000470|Lüdersdorf|23923
13-000471|Lützow|19205
13-000472|Menzendorf|23923
13-000473|Metelsdorf|23972
13-000474|Mühlen Eichsen|19205
13-000475|Neuburg|23974
13-000476|Neukloster|23992
13-000477|Niendorf|23923
13-000478|Passee|23992
13-000479|Perlin|19209
13-000480|Pingelshagen|19069
13-000481|Plüschow|23936
13-000482|Pokrent|19205
13-000483|Rehna|19217
13-000484|Rieps|19217
13-000485|Roduchelstorf|23923
13-000486|Roggendorf|19205
13-000487|Roggenstorf|23936
13-000488|Rögnitz|19205
13-000489|Rüting|23936
13-000490|Schildetal|19209
13-000491|Schlagsdorf|19217
13-000492|Schönberg|23923
13-000493|Seehof|19069
13-000494|Selmsdorf|23923
13-000495|Testorf-Steinfort|23936
13-000496|Thandorf|19217
13-000497|Upahl|23936
13-000498|Utecht|19217
13-000499|Veelböken|19205
13-000500|Ventschow|19417
13-000501|Warin|19417
13-000502|Warnow|23936
13-000503|Wismar|23970
13-000504|Wismar|23970
13-000505|Zickhusen|19069
13-000506|Zierow|23968
13-000507|Zurow|23992
13-000508|Züsow|23992
13-000509|Wedendorfersee|19217
13-000510|Stepenitztal|23936
13-000511|Ahlbeck|17375
13-000512|Alt Tellin|17129
13-000513|Altwarp|17375
13-000514|Altwarp|17375
13-000515|Altwigshagen|17379
13-000516|Anklam|17389
13-000517|Anklam|17389
13-000518|Bargischow|17398
13-000519|Bandelin|17506
13-000520|Bargischow|17398
13-000521|Behrenhoff|17498
13-000522|Bentzin|17129
13-000523|Benz|17429
13-000524|Bergholz|17321
13-000525|Blankensee|17322
13-000526|Blesewitz|17392
13-000527|Boldekow|17392
13-000528|Boock|17322
13-000529|Brietzig|17309
13-000530|Brünzow|17509
13-000531|Brünzow|17509
13-000532|Bugewitz|17398
13-000533|Bugewitz|17398
13-000534|Buggenhagen|17440
13-000535|Butzow|17392
13-000536|Daberkow|17129
13-000537|Dargelin|17498
13-000538|Dargen|17419
13-000539|Dersekow|17498
13-000540|Diedrichshagen|17498
13-000541|Ducherow|17398
13-000542|Eggesin|17367
13-000543|Fahrenwalde|17309
13-000544|Ferdinandshof|17379
13-000545|Garz|17419
13-000546|Glasow|17322
13-000547|Görmin|17121
13-000548|Grambin|17375
13-000549|Grambin|17375
13-000550|Grambow|17322
13-000551|Greifswald|17489
13-000552|Greifswald|17491
13-000553|Greifswald|17493
13-000554|Greifswald|17493
13-000555|Greifswald|17493
13-000556|Greifswald|17493
13-000557|Greifswald|17493
13-000558|Gribow|17506
13-000559|Groß Kiesow|17495
13-000560|Groß Luckow|17337
13-000561|Groß Polzin|17390
13-000562|Gützkow|17506
13-000563|Hammer a.d. Uecker|17358
13-000564|Hanshagen|17509
13-000565|Heinrichswalde|17379
13-000566|Heringsdorf|17424
13-000567|Hinrichshagen|17498
13-000568|Hintersee|17375
13-000569|Iven|17391
13-000570|Jatznick|17309
13-000571|Kamminke|17419
13-000572|Karlsburg|17495
13-000573|Karlshagen|17449
13-000574|Katzow|17509
13-000575|Kemnitz|17509
13-000576|Klein Bünzow|17390
13-000577|Koblentz|17309
13-000578|Korswandt|17419
13-000579|Koserow|17459
13-000580|Krackow|17329
13-000581|Krien|17391
13-000582|Kröslin|17440
13-000583|Kröslin|17440
13-000584|Kruckow|17129
13-000585|Krugsdorf|17309
13-000586|Krummin|17440
13-000587|Krusenfelde|17391
13-000588|Lassan|17440
13-000589|Leopoldshagen|17375
13-000590|Levenhagen|17498
13-000591|Liepgarten|17375
13-000592|Löcknitz|17321
13-000593|Loddin|17459
13-000594|Loissin|17509
13-000595|Loitz|17121
13-000596|Lubmin|17509
13-000597|Lubmin|17509
13-000598|Lübs|17379
13-000599|Luckow|17375
13-000600|Luckow|17375
13-000601|Lühmannsdorf|17495
13-000602|Lütow|17440
13-000603|Medow|17391
13-000604|Meiersberg|17375
13-000605|Mellenthin|17429
13-000606|Mesekenhagen|17498
13-000607|Mölschow|17449
13-000608|Mönkebude|17375
13-000609|Mönkebude|17375
13-000610|Murchin|17390
13-000611|Murchin|17390
13-000612|Nadrensee|17329
13-000613|Neu Boltenhagen|17509
13-000614|Neu Kosenow|17398
13-000615|Neuenkirchen|17392
13-000616|Neuenkirchen|17498
13-000617|Neuenkirchen|17498
13-000618|Nieden|17309
13-000619|Papendorf|17309
13-000620|Pasewalk|17309
13-000621|Peenemünde|17449
13-000622|Peenemünde|17449
13-000623|Penkun|17328
13-000624|Plöwen|17321
13-000625|Polzow|17309
13-000626|Postlow|17391
13-000627|Pudagla|17429
13-000628|Ramin|17321
13-000629|Rankwitz|17406
13-000630|Rollwitz|17309
13-000631|Rossin|17398
13-000632|Rossow|17322
13-000633|Rothemühl|17379
13-000634|Rothenklempenow|17321
13-000635|Rubenow|17509
13-000636|Rubkow|17390
13-000637|Sarnow|17392
13-000638|Sassen-Trantow|17121
13-000639|Sauzin|17440
13-000640|Schmatzin|17390
13-000641|Schönwalde|17309
13-000642|Spantekow|17392
13-000643|Stolpe an der Peene|17391
13-000644|Stolpe auf Usedom|17406
13-000645|Strasburg (Uckermark)|17335
13-000646|Torgelow|17358
13-000647|Trassenheide|17449
13-000648|Tutow|17129
13-000649|Ückeritz|17459
13-000650|Ückeritz|17459
13-000651|Ueckermünde|17373
13-000652|Ueckermünde|17373
13-000653|Usedom|17406
13-000654|Usedom|17406
13-000655|Viereck|17309
13-000656|Vogelsang-Warsin|17375
13-000657|Vogelsang-Warsin|17375
13-000658|Jarmen|17126
13-000659|Völschow|17129
13-000660|Wackerow|17498
13-000661|Weitenhagen|17498
13-000662|Wilhelmsburg|17379
13-000663|Wolgast|17438
13-000664|Wrangelsburg|17495
13-000665|Wusterhusen|17509
13-000666|Zemitz|17440
13-000667|Zempin|17459
13-000668|Zerrenthin|17309
13-000669|Ziethen|17390
13-000670|Zinnowitz|17454
13-000671|Zirchow|17419
13-000672|Züssow|17495
13-000673|Neetzow-Liepen|17391
13-000674|Alt Krenzlin|19288
13-000675|Alt Zachun|19230
13-000676|Balow|19300
13-000677|Bandenitz|19230
13-000678|Banzkow|19079
13-000679|Barkhagen|19395
13-000680|Barnin|19089
13-000681|Belsch|19230
13-000682|Bengerstorf|19258
13-000683|Besitz|19258
13-000684|Blankenberg|19412
13-000685|Blievenstorf|19306
13-000686|Bobzin|19230
13-000687|Boizenburg/ Elbe|19258
13-000688|Borkow|19406
13-000689|Brahlstorf|19273
13-000690|Brenz|19306
13-000691|Bresegard bei Eldena|19294
13-000692|Bresegard bei Picher|19230
13-000693|Brüel|19412
13-000694|Brunow|19372
13-000695|Ziegendorf|19372
13-000696|Bülow|19089
13-000697|Zölkow|19374
13-000698|Cambs|19067
13-000699|Crivitz|19089
13-000700|Dabel|19406
13-000701|Dambeck|19357
13-000702|Demen|19089
13-000703|Dersenow|19260
13-000704|Dobbertin|19399
13-000705|Dobin am See|19067
13-000706|Dömitz|19303
13-000707|Domsühl|19374
13-000708|Dümmer|19073
13-000709|Eldena|19294
13-000710|Friedrichsruhe|19089
13-000711|Gallin|19258
13-000712|Gallin-Kuppentin|19386
13-000713|Gammelin|19230
13-000714|Gischow|19386
13-000715|Gneven|19065
13-000716|Göhlen|19288
13-000717|Goldberg|19399
13-000718|Gorlosen|19294
13-000719|Milow|19300
13-000720|Grabow|19300
13-000721|Granzin|19386
13-000722|Grebs-Niendorf|19294
13-000723|Gresse|19258
13-000724|Greven|19258
13-000725|Groß Godems|19372
13-000726|Groß Krams|19230
13-000727|Groß Laasch|19288
13-000728|Hagenow|19230
13-000729|Hohen Pritz|19406
13-000730|Holthusen|19075
13-000731|Hoort|19230
13-000732|Hülseburg|19230
13-000733|Karenz|19294
13-000734|Karrenzin|19372
13-000735|Karstädt|19294
13-000736|Kirch Jesar|19230
13-000737|Klein Rogahn|19073
13-000738|Kobrow|19406
13-000739|Kogel|19246
13-000740|Kreien|19386
13-000741|Kremmin|19300
13-000742|Kritzow|19386
13-000743|Kuhlen-Wendorf|19412
13-000744|Kuhstorf|19230
13-000745|Langen Brütz|19067
13-000746|Leezen|19067
13-000747|Leussow|19288
13-000748|Lewitzrand|19374
13-000749|Lübesse|19077
13-000750|Lüblow|19288
13-000751|Lübtheen|19249
13-000752|Lübz|19386
13-000753|Ludwigslust|19288
13-000754|Lüttow-Valluhn|19246
13-000755|Malk Göhren|19294
13-000756|Malliß|19294
13-000757|Marnitz|19376
13-000758|Mestlin|19374
13-000759|Möllenbeck|19300
13-000760|Moraas|19230
13-000761|Muchow|19300
13-000762|Mustin|19406
13-000763|Neu Gülze|19258
13-000764|Neu Kaliß|19294
13-000765|Neu Poserin|19399
13-000766|Neustadt-Glewe|19306
13-000767|Nostorf|19258
13-000768|Pampow|19075
13-000769|Parchim|19370
13-000770|Rom|19372
13-000771|Passow|19386
13-000772|Pätow-Steegen|19230
13-000773|Picher|19230
13-000774|Pinnow|19065
13-000775|Plate|19086
13-000776|Plau am See|19395
13-000777|Prislich|19300
13-000778|Pritzier|19230
13-000779|Raben Steinfeld|19065
13-000780|Rastow|19077
13-000781|Redefin|19230
13-000782|Schossin|19073
13-000783|Schwanheide|19258
13-000784|Setzin|19230
13-000785|Siggelkow|19376
13-000786|Spornitz|19372
13-000787|Sternberg|19406
13-000788|Stolpe|19372
13-000789|Stralendorf|19073
13-000790|Strohkirchen|19230
13-000791|Suckow|19376
13-000792|Sukow|19079
13-000793|Sülstorf|19077
13-000794|Techentin|19399
13-000795|Teldau|19273
13-000796|Tessenow|19376
13-000797|Tessin b. Boizenburg|19258
13-000798|Toddin|19230
13-000799|Tramm|19089
13-000800|Uelitz|19077
13-000801|Vellahn|19260
13-000802|Vielank|19303
13-000803|Warlitz|19230
13-000804|Warlow|19288
13-000805|Warsow|19075
13-000806|Weitendorf|19412
13-000807|Werder|19386
13-000808|Wittenburg|19243
13-000809|Wittendörp|19243
13-000810|Wittenförden|19073
13-000811|Witzin|19406
13-000812|Wöbbelin|19288
13-000813|Zapel|19089
13-000814|Zarrentin am Schaalsee|19246
13-000815|Zierzow|19300
13-000816|Zülow|19073
13-000817|Obere Warnow|19374
13-000818|Gehlsbach|19386
13-000819|Ganzlin|19395
13-000820|Kloster Tempzin|19412
14-000001|Chemnitz|9111
14-000002|Chemnitz|9112
14-000003|Chemnitz|9113
14-000004|Chemnitz|9114
14-000005|Chemnitz|9116
14-000006|Chemnitz|9117
14-000007|Chemnitz|9119
14-000008|Chemnitz|9120
14-000009|Chemnitz|9122
14-000010|Chemnitz|9123
14-000011|Chemnitz|9125
14-000012|Chemnitz|9126
14-000013|Chemnitz|9127
14-000014|Chemnitz|9128
14-000015|Chemnitz|9130
14-000016|Chemnitz|9131
14-000017|Chemnitz|9224
14-000018|Chemnitz|9228
14-000019|Chemnitz|9247
14-000020|Amtsberg|9439
14-000021|Annaberg-Buchholz|9456
14-000022|Aue-Bad Schlema|8280
14-000023|Auerbach|9392
14-000024|Aue-Bad Schlema|8301
14-000025|Bärenstein|9471
14-000026|Bockau|8324
14-000027|Börnichen/Erzgeb.|9437
14-000028|Breitenbrunn/Erzgeb.|8359
14-000029|Burkhardtsdorf|9235
14-000030|Crottendorf|9474
14-000031|Deutschneudorf|9548
14-000032|Drebach|9430
14-000033|Ehrenfriedersdorf|9427
14-000034|Eibenstock|8309
14-000035|Elterlein|9481
14-000036|Gelenau/Erzgeb.|9423
14-000037|Geyer|9468
14-000038|Gornau/Erzgeb.|9573
14-000039|Gornsdorf|9390
14-000040|Großolbersdorf|9432
14-000041|Großrückerswalde|9518
14-000042|Grünhain-Beierfeld|8344
14-000043|Grünhainichen|9579
14-000044|Heidersdorf|9526
14-000045|Hohndorf|9394
14-000046|Jahnsdorf/Erzgeb.|9387
14-000047|Johanngeorgenstadt|8349
14-000048|Jöhstadt|9477
14-000049|Königswalde|9471
14-000050|Lauter-Bernsbach|8315
14-000051|Lößnitz|8294
14-000052|Lugau/Erzgeb.|9385
14-000053|Marienberg|9496
14-000054|Mildenau|9456
14-000055|Neukirchen/Erzgeb.|9221
14-000056|Niederdorf|9366
14-000057|Niederwürschnitz|9399
14-000058|Oberwiesenthal|9484
14-000059|Oelsnitz/Erzgeb.|9376
14-000060|Olbernhau|9526
14-000061|Pockau-Lengefeld|9514
14-000062|Raschau-Markersbach|8352
14-000063|Scheibenberg|9481
14-000064|Schlettau|9487
14-000065|Schneeberg|8289
14-000066|Schönheide|8304
14-000067|Schwarzenberg/Erzgeb.|8340
14-000068|Sehmatal|9465
14-000069|Seiffen/Erzgeb.|9548
14-000070|Stollberg/Erzgeb.|9366
14-000071|Stützengrün|8328
14-000072|Tannenberg|9468
14-000073|Thalheim/Erzgeb.|9380
14-000074|Thermalbad Wiesenbad|9488
14-000075|Thum|9419
14-000076|Wolkenstein|9429
14-000077|Zschopau|9405
14-000078|Zschorlau|8321
14-000079|Zwönitz|8297
14-000080|Altmittweida|9648
14-000081|Augustusburg|9573
14-000082|Bobritzsch-Hilbersdorf|9627
14-000083|Brand-Erbisdorf|9618
14-000084|Burgstädt|9217
14-000085|Claußnitz|9236
14-000086|Döbeln|4720
14-000087|Dorfchemnitz|9619
14-000088|Eppendorf|9575
14-000089|Erlau|9306
14-000090|Flöha|9557
14-000091|Frankenberg/Sa.|9669
14-000092|Frauenstein|9623
14-000093|Freiberg|9599
14-000094|Geringswalde|9326
14-000095|Großhartmannsdorf|9618
14-000096|Großschirma|9603
14-000097|Großweitzschen|4720
14-000098|Hainichen|9661
14-000099|Halsbrücke|9633
14-000100|Hartha|4746
14-000101|Hartmannsdorf|9232
14-000102|Königsfeld|9306
14-000103|Königshain-Wiederau|9306
14-000104|Kriebstein|9648
14-000105|Leisnig|4703
14-000106|Leubsdorf|9573
14-000107|Lichtenau|9244
14-000108|Lichtenberg/Erzgeb.|9638
14-000109|Lunzenau|9328
14-000110|Mittweida|9648
14-000111|Mühlau|9241
14-000112|Mulda/Sa.|9619
14-000113|Neuhausen/Erzgeb.|9544
14-000114|Niederwiesa|9577
14-000115|Oberschöna|9600
14-000116|Oederan|9569
14-000117|Ostrau|4749
14-000118|Penig|9322
14-000119|Rechenberg-Bienenmühle|9623
14-000120|Reinsberg|9629
14-000121|Rochlitz|9306
14-000122|Rossau|9661
14-000123|Roßwein|4741
14-000124|Sayda|9619
14-000125|Seelitz|9306
14-000126|Striegistal|9661
14-000127|Taura|9249
14-000128|Waldheim|4736
14-000129|Wechselburg|9306
14-000130|Weißenborn/Erzgeb.|9600
14-000131|Zettlitz|9306
14-000132|Zschaitz-Ottewig|4720
14-000133|Adorf/Vogtl.|8626
14-000134|Auerbach/Vogtl.|8209
14-000135|Bad Brambach|8648
14-000136|Bad Elster|8645
14-000137|Bergen|8239
14-000138|Bösenbrunn|8606
14-000139|Triebel/Vogtl.|8606
14-000140|Eichigt|8626
14-000141|Ellefeld|8236
14-000142|Elsterberg|7985
14-000143|Falkenstein/Vogtl.|8223
14-000144|Grünbach|8223
14-000145|Heinsdorfergrund|8468
14-000146|Klingenthal|8248
14-000147|Lengenfeld|8485
14-000148|Limbach|8491
14-000149|Markneukirchen|8258
14-000150|Mühlental|8626
14-000151|Muldenhammer|8262
14-000152|Netzschkau|8491
14-000153|Neuensalz|8541
14-000154|Neumark|8496
14-000155|Neustadt/Vogtl.|8223
14-000156|Oelsnitz/Vogtl.|8606
14-000157|Pausa-Mühltroff|7952
14-000158|Plauen|8523
14-000159|Plauen|8525
14-000160|Plauen|8527
14-000161|Plauen|8529
14-000162|Plauen|8541
14-000163|Plauen|8547
14-000164|Pöhl|8543
14-000165|Reichenbach im Vogtland|8468
14-000166|Rodewisch|8228
14-000167|Rosenbach/Vogtl.|8539
14-000168|Schöneck/Vogtl.|8261
14-000169|Steinberg|8237
14-000170|Theuma|8541
14-000171|Tirpersdorf|8606
14-000172|Treuen|8233
14-000173|Weischlitz|8538
14-000174|Werda|8223
14-000175|Bernsdorf|9337
14-000176|Callenberg|9337
14-000177|Crimmitschau|8451
14-000178|Crinitzberg|8147
14-000179|Dennheritz|8393
14-000180|Fraureuth|8427
14-000181|Gersdorf|9355
14-000182|Glauchau|8371
14-000183|Hartenstein|8118
14-000184|Hartmannsdorf b. Kirchberg|8107
14-000185|Hirschfeld|8144
14-000186|Hohenstein-Ernstthal|9337
14-000187|Kirchberg|8107
14-000188|Langenbernsdorf|8428
14-000189|Langenweißbach|8134
14-000190|Lichtenstein/Sa.|9350
14-000191|Lichtentanne|8115
14-000192|Limbach-Oberfrohna|9212
14-000193|Meerane|8393
14-000194|Mülsen|8132
14-000195|Neukirchen/Pleiße|8459
14-000196|Niederfrohna|9243
14-000197|Oberlungwitz|9353
14-000198|Oberwiera|8396
14-000199|Reinsdorf|8141
14-000200|Remse|8373
14-000201|Schönberg|8393
14-000202|St. Egidien|9356
14-000203|Waldenburg|8396
14-000204|Werdau|8412
14-000205|Wildenfels|8134
14-000206|Wilkau-Haßlau|8112
14-000207|Zwickau|8056
14-000208|Zwickau|8058
14-000209|Zwickau|8060
14-000210|Zwickau|8062
14-000211|Zwickau|8064
14-000212|Zwickau|8066
14-000213|Zwickau|8132
14-000214|Dresden|1067
14-000215|Dresden|1069
14-000216|Dresden|1097
14-000217|Dresden|1099
14-000218|Dresden|1108
14-000219|Dresden|1109
14-000220|Dresden|1127
14-000221|Dresden|1129
14-000222|Dresden|1139
14-000223|Dresden|1156
14-000224|Dresden|1157
14-000225|Dresden|1159
14-000226|Dresden|1169
14-000227|Dresden|1187
14-000228|Dresden|1189
14-000229|Dresden|1217
14-000230|Dresden|1219
14-000231|Dresden|1237
14-000232|Dresden|1239
14-000233|Dresden|1257
14-000234|Dresden|1259
14-000235|Dresden|1277
14-000236|Dresden|1279
14-000237|Dresden|1307
14-000238|Dresden|1309
14-000239|Dresden|1324
14-000240|Dresden|1326
14-000241|Dresden|1328
14-000242|Dresden|1465
14-000243|Arnsdorf|1477
14-000244|Bautzen|2625
14-000245|Bernsdorf|2994
14-000246|Bischofswerda|1877
14-000247|Burkau|1906
14-000248|Crostwitz|1920
14-000249|Cunewalde|2733
14-000250|Demitz-Thumitz|1877
14-000251|Doberschau-Gaußig|2633
14-000252|Elsterheide|2979
14-000253|Elstra|1920
14-000254|Frankenthal|1909
14-000255|Göda|2633
14-000256|Großdubrau|2694
14-000257|Großharthau|1909
14-000258|Großnaundorf|1936
14-000259|Großpostwitz/O.L.|2692
14-000260|Großröhrsdorf|1900
14-000261|Haselbachtal|1920
14-000262|Hochkirch|2627
14-000263|Hoyerswerda|2977
14-000264|Kamenz|1917
14-000265|Königsbrück|1936
14-000266|Königswartha|2699
14-000267|Kubschütz|2627
14-000268|Laußnitz|1936
14-000269|Lauta|2991
14-000270|Lichtenberg|1896
14-000271|Lohsa|2999
14-000272|Malschwitz|2694
14-000273|Nebelschütz|1920
14-000274|Neschwitz|2699
14-000275|Neukirch|1936
14-000276|Neukirch/Lausitz|1904
14-000277|Obergurig|2692
14-000278|Ohorn|1896
14-000279|Oßling|1920
14-000280|Ottendorf-Okrilla|1458
14-000281|Panschwitz-Kuckau|1920
14-000282|Pulsnitz|1896
14-000283|Puschwitz|2699
14-000284|Räckelwitz|1920
14-000285|Radeberg|1454
14-000286|Radibor|2627
14-000287|Ralbitz-Rosenthal|1920
14-000288|Rammenau|1877
14-000289|Schirgiswalde-Kirschau|2681
14-000290|Schmölln-Putzkau|1877
14-000291|Kamenz|1920
14-000292|Schwepnitz|1936
14-000293|Sohland a. d. Spree|2689
14-000294|Spreetal|2979
14-000295|Steina|1920
14-000296|Steinigtwolmsdorf|1904
14-000297|Wachau|1454
14-000298|Weißenberg|2627
14-000299|Wilthen|2681
14-000300|Wittichenau|2997
14-000301|Bad Muskau|2953
14-000302|Beiersdorf|2736
14-000303|Bernstadt a. d. Eigen|2748
14-000304|Bertsdorf-Hörnitz|2763
14-000305|Boxberg/O.L.|2943
14-000306|Dürrhennersdorf|2708
14-000307|Ebersbach-Neugersdorf|2730
14-000308|Gablenz|2953
14-000309|Görlitz|2826
14-000310|Görlitz|2827
14-000311|Görlitz|2828
14-000312|Groß Düben|2959
14-000313|Großschönau|2779
14-000314|Großschweidnitz|2708
14-000315|Hähnichen|2923
14-000316|Hainewalde|2779
14-000317|Herrnhut|2747
14-000318|Hohendubrau|2906
14-000319|Horka|2923
14-000320|Jonsdorf|2796
14-000321|Kodersdorf|2923
14-000322|Königshain|2829
14-000323|Kottmar|2708
14-000324|Krauschwitz i.d. O.L.|2957
14-000325|Kreba-Neudorf|2906
14-000326|Lawalde|2708
14-000327|Leutersdorf|2794
14-000328|Löbau|2708
14-000329|Markersdorf|2829
14-000330|Mittelherwigsdorf|2763
14-000331|Mücka|2906
14-000332|Neißeaue|2829
14-000333|Neusalza-Spremberg|2742
14-000334|Niesky|2906
14-000335|Oderwitz|2791
14-000336|Olbersdorf|2785
14-000337|Oppach|2736
14-000338|Ostritz|2899
14-000339|Oybin|2797
14-000340|Quitzdorf am See|2906
14-000341|Reichenbach/O.L.|2894
14-000342|Rietschen|2956
14-000343|Rosenbach|2708
14-000344|Rothenburg/O.L.|2929
14-000345|Schleife|2959
14-000346|Schönau-Berzdorf a. d. Eigen|2899
14-000347|Schönbach|2708
14-000348|Schöpstal|2829
14-000349|Seifhennersdorf|2782
14-000350|Trebendorf|2959
14-000351|Vierkirchen|2894
14-000352|Waldhufen|2906
14-000353|Weißkeißel|2957
14-000354|Weißwasser/O.L.|2943
14-000355|Zittau|2788
14-000356|Coswig|1640
14-000357|Diera-Zehren|1665
14-000358|Ebersbach|1561
14-000359|Glaubitz|1612
14-000360|Gröditz|1609
14-000361|Großenhain|1561
14-000362|Hirschstein|1594
14-000363|Käbschütztal|1665
14-000364|Klipphausen|1665
14-000365|Lampertswalde|1561
14-000366|Lommatzsch|1623
14-000367|Meißen|1662
14-000368|Moritzburg|1468
14-000369|Niederau|1689
14-000370|Nossen|1683
14-000371|Nünchritz|1612
14-000372|Priestewitz|1561
14-000373|Radebeul|1445
14-000374|Radeburg|1471
14-000375|Riesa|1594
14-000376|Röderaue|1609
14-000377|Schönfeld|1561
14-000378|Stauchitz|1594
14-000379|Thiendorf|1561
14-000380|Weinböhla|1689
14-000381|Wülknitz|1609
14-000382|Strehla|1616
14-000383|Zeithain|1619
14-000384|Altenberg|1773
14-000385|Bad Gottleuba-Berggießhübel|1816
14-000386|Bad Schandau|1814
14-000387|Bahretal|1819
14-000388|Bannewitz|1728
14-000389|Dippoldiswalde|1744
14-000390|Dohma|1796
14-000391|Dohna|1809
14-000392|Dorfhain|1738
14-000393|Dürrröhrsdorf-Dittersbach|1833
14-000394|Freital|1705
14-000395|Glashütte|1768
14-000396|Gohrisch|1824
14-000397|Hartmannsdorf-Reichenau|1762
14-000398|Heidenau|1809
14-000399|Hermsdorf/Erzgeb.|1776
14-000400|Hohnstein|1848
14-000401|Klingenberg|1774
14-000402|Königstein/Sächs. Schw.|1824
14-000403|Kreischa|1731
14-000404|Liebstadt|1825
14-000405|Lohmen|1847
14-000406|Müglitztal|1809
14-000407|Neustadt in Sachsen|1844
14-000408|Pirna|1796
14-000409|Rabenau|1734
14-000410|Rathen|1824
14-000411|Rathmannsdorf|1814
14-000412|Reinhardtsdorf-Schöna|1814
14-000413|Rosenthal-Bielatal|1824
14-000414|Sebnitz|1855
14-000415|Stadt Wehlen|1829
14-000416|Stolpen|1833
14-000417|Struppen|1796
14-000418|Tharandt|1737
14-000419|Wilsdruff|1723
14-000420|Leipzig|4103
14-000421|Leipzig|4105
14-000422|Leipzig|4107
14-000423|Leipzig|4109
14-000424|Leipzig|4129
14-000425|Leipzig|4155
14-000426|Leipzig|4157
14-000427|Leipzig|4158
14-000428|Leipzig|4159
14-000429|Leipzig|4177
14-000430|Leipzig|4178
14-000431|Leipzig|4179
14-000432|Leipzig|4205
14-000433|Leipzig|4207
14-000434|Leipzig|4209
14-000435|Leipzig|4229
14-000436|Leipzig|4249
14-000437|Leipzig|4275
14-000438|Leipzig|4277
14-000439|Leipzig|4279
14-000440|Leipzig|4288
14-000441|Leipzig|4289
14-000442|Leipzig|4299
14-000443|Leipzig|4315
14-000444|Leipzig|4316
14-000445|Leipzig|4317
14-000446|Leipzig|4318
14-000447|Leipzig|4319
14-000448|Leipzig|4328
14-000449|Leipzig|4329
14-000450|Leipzig|4347
14-000451|Leipzig|4349
14-000452|Leipzig|4356
14-000453|Leipzig|4357
14-000454|Leipzig|4435
14-000455|Bad Lausick|4651
14-000456|Belgershain|4683
14-000457|Bennewitz|4828
14-000458|Böhlen|4564
14-000459|Borna|4552
14-000460|Borsdorf|4451
14-000461|Brandis|4821
14-000462|Colditz|4680
14-000463|Elstertrebnitz|4523
14-000464|Frohburg|4654
14-000465|Geithain|4643
14-000466|Grimma|4668
14-000467|Groitzsch|4539
14-000468|Großpösna|4463
14-000469|Kitzscher|4567
14-000470|Kohren-Sahlis|4654
14-000471|Lossatal|4808
14-000472|Machern|4827
14-000473|Markkleeberg|4416
14-000474|Markranstädt|4420
14-000475|Naunhof|4683
14-000476|Neukieritzsch|4575
14-000477|Otterwisch|4668
14-000478|Parthenstein|4668
14-000479|Pegau|4523
14-000480|Regis-Breitingen|4565
14-000481|Rötha|4571
14-000482|Thallwitz|4808
14-000483|Trebsen/Mulde|4687
14-000484|Wurzen|4808
14-000485|Zwenkau|4442
14-000486|Arzberg|4886
14-000487|Bad Düben|4849
14-000488|Beilrode|4886
14-000489|Belgern-Schildau|4874
14-000490|Cavertitz|4758
14-000491|Dahlen|4774
14-000492|Delitzsch|4509
14-000493|Doberschütz|4838
14-000494|Dommitzsch|4880
14-000495|Dreiheide|4860
14-000496|Eilenburg|4838
14-000497|Elsnig|4880
14-000498|Jesewitz|4838
14-000499|Krostitz|4509
14-000500|Laußig|4849
14-000501|Liebschützberg|4758
14-000502|Löbnitz|4509
14-000503|Mockrehna|4862
14-000504|Mügeln|4769
14-000505|Naundorf|4769
14-000506|Oschatz|4758
14-000507|Rackwitz|4519
14-000508|Schkeuditz|4435
14-000509|Schönwölkau|4509
14-000510|Taucha|4425
14-000511|Torgau|4860
14-000512|Trossin|4880
14-000513|Wermsdorf|4779
14-000514|Wiedemar|4509
14-000515|Zschepplin|4838
15-000001|Dessau-Roßlau|6842
15-000002|Dessau-Roßlau|6844
15-000003|Dessau-Roßlau|6846
15-000004|Dessau-Roßlau|6847
15-000005|Dessau-Roßlau|6849
15-000006|Dessau-Roßlau|6861
15-000007|Dessau-Roßlau|6862
15-000008|Dessau-Roßlau|6862
15-000009|Dessau-Roßlau|39264
15-000010|Halle (Saale)|6108
15-000011|Halle (Saale)|6110
15-000012|Halle (Saale)|6112
15-000013|Halle (Saale)|6114
15-000014|Halle (Saale)|6116
15-000015|Halle (Saale)|6118
15-000016|Halle (Saale)|6120
15-000017|Halle (Saale)|6122
15-000018|Halle (Saale)|6124
15-000019|Halle (Saale)|6126
15-000020|Halle (Saale)|6128
15-000021|Halle (Saale)|6130
15-000022|Halle (Saale)|6132
15-000023|Magdeburg|39104
15-000024|Magdeburg|39106
15-000025|Magdeburg|39108
15-000026|Magdeburg|39110
15-000027|Magdeburg|39112
15-000028|Magdeburg|39114
15-000029|Magdeburg|39116
15-000030|Magdeburg|39118
15-000031|Magdeburg|39120
15-000032|Magdeburg|39122
15-000033|Magdeburg|39124
15-000034|Magdeburg|39126
15-000035|Magdeburg|39128
15-000036|Magdeburg|39130
15-000037|Apenburg-Winterfeld|38486
15-000038|Arendsee (Altmark)|39619
15-000039|Beetzendorf|38489
15-000040|Dähre|29413
15-000041|Diesdorf|29413
15-000042|Gardelegen|39638
15-000043|Jübar|38489
15-000044|Kalbe (Milde)|39624
15-000045|Klötze|38486
15-000046|Kuhfelde|29416
15-000047|Rohrberg|38489
15-000048|Salzwedel|29410
15-000049|Wallstawe|29413
15-000050|Aken (Elbe)|6385
15-000051|Bitterfeld-Wolfen|6766
15-000052|Köthen (Anhalt)|6366
15-000053|Muldestausee|6774
15-000054|Osternienburger Land|6386
15-000055|Raguhn-Jeßnitz|6779
15-000056|Sandersdorf-Brehna|6792
15-000057|Südliches Anhalt|6369
15-000058|Zerbst/Anhalt|39264
15-000059|Zörbig|6780
15-000060|Altenhausen|39343
15-000061|Am Großen Bruch|39393
15-000062|Angern|39517
15-000063|Ausleben|39393
15-000064|Barleben|39179
15-000065|Beendorf|39343
15-000066|Bülstringen|39345
15-000067|Burgstall|39517
15-000068|Calvörde|39359
15-000069|Colbitz|39326
15-000070|Eilsleben|39365
15-000071|Erxleben|39343
15-000072|Flechtingen|39345
15-000073|Gröningen|39397
15-000074|Westheide|39345
15-000075|Haldensleben|39345
15-000076|Harbke|39365
15-000077|Hohe Börde|39343
15-000078|Hötensleben|39393
15-000079|Ingersleben|39343
15-000080|Kroppenstedt|39397
15-000081|Loitsche-Heinrichsberg|39326
15-000082|Niedere Börde|39326
15-000083|Oebisfelde-Weferlingen|39646
15-000084|Oschersleben (Bode)|39387
15-000085|Rogätz|39326
15-000086|Sommersdorf|39365
15-000087|Sülzetal|39171
15-000088|Ummendorf|39365
15-000089|Völpke|39393
15-000090|Wanzleben-Börde|39164
15-000091|Wefensleben|39365
15-000092|Wolmirstedt|39326
15-000093|Zielitz|39326
15-000094|An der Poststraße|6647
15-000095|Eßleben-Teutleben|99628
15-000096|Meineweh|6721
15-000097|Bad Bibra|6647
15-000098|Balgstädt|6632
15-000099|Droyßig|6722
15-000100|Eckartsberga|6648
15-000101|Elsteraue|6729
15-000102|Finne|6647
15-000103|Finneland|6647
15-000104|Freyburg (Unstrut)|6632
15-000105|Gleina|6632
15-000106|Goseck|6667
15-000107|Gutenborn|6712
15-000108|Hohenmölsen|6679
15-000109|Kaiserpfalz|6642
15-000110|Karsdorf|6638
15-000111|Kretzschau|6712
15-000112|Lanitz-Hassel-Tal|6628
15-000113|Laucha an der Unstrut|6636
15-000114|Lützen|6686
15-000115|Mertendorf|6618
15-000116|Molauer Land|6618
15-000117|Naumburg (Saale)|6618
15-000118|Nebra (Unstrut)|6642
15-000119|Osterfeld|6721
15-000120|Schnaudertal|6712
15-000121|Schönburg|6618
15-000122|Stößen|6667
15-000123|Teuchern|6682
15-000124|Weißenfels|6667
15-000125|Wethau|6618
15-000126|Wetterzeube|6722
15-000127|Zeitz|6712
15-000128|Ballenstedt|6493
15-000129|Blankenburg (Harz)|38889
15-000130|Ditfurt|6484
15-000131|Falkenstein/Harz|6463
15-000132|Groß Quenstedt|38822
15-000133|Halberstadt|38822
15-000134|Harsleben|38829
15-000135|Harzgerode|6493
15-000136|Hedersleben|6458
15-000137|Selke-Aue|6458
15-000138|Huy|38836
15-000139|Ilsenburg (Harz)|38871
15-000140|Nordharz|38871
15-000141|Oberharz am Brocken|38875
15-000142|Osterwieck|38835
15-000143|Quedlinburg|6484
15-000144|Schwanebeck|39397
15-000145|Thale|6502
15-000146|Wegeleben|38828
15-000147|Wernigerode|38855
15-000148|Biederitz|39175
15-000149|Burg|39288
15-000150|Elbe-Parey|39317
15-000151|Genthin|39307
15-000152|Jerichow|39307
15-000153|Gommern|39279
15-000154|Möckern|39291
15-000155|Möser|39291
15-000156|Ahlsdorf|6313
15-000157|Allstedt|6542
15-000158|Arnstein|6456
15-000159|Benndorf|6308
15-000160|Berga|6536
15-000161|Blankenheim|6528
15-000162|Bornstedt|6295
15-000163|Brücken-Hackpfüffel|6528
15-000164|Edersleben|6528
15-000165|Eisleben|6295
15-000166|Gerbstedt|6347
15-000167|Helbra|6311
15-000168|Hergisdorf|6313
15-000169|Hettstedt|6333
15-000170|Kelbra (Kyffhäuser)|6537
15-000171|Klostermansfeld|6308
15-000172|Mansfeld|6343
15-000173|Sangerhausen|6526
15-000174|Seegebiet Mansfelder Land|6317
15-000175|Südharz|6536
15-000176|Wallhausen|6528
15-000177|Wimmelburg|6313
15-000178|Bad Dürrenberg|6231
15-000179|Bad Lauchstädt|6246
15-000180|Barnstädt|6268
15-000181|Braunsbedra|6242
15-000182|Farnstädt|6279
15-000183|Kabelsketal|6184
15-000184|Landsberg|6188
15-000185|Leuna|6237
15-000186|Löbejün-Wettin|6193
15-000187|Merseburg|6217
15-000188|Mücheln (Geiseltal)|6268
15-000189|Nemsdorf-Göhrendorf|6268
15-000190|Obhausen|6268
15-000191|Petersberg|6193
15-000192|Querfurt|6268
15-000193|Salzatal|6198
15-000194|Schkopau|6258
15-000195|Schraplau|6279
15-000196|Steigra|6268
15-000197|Teutschenthal|6179
15-000198|Alsleben (Saale)|6425
15-000199|Aschersleben|6449
15-000200|Barby|39240
15-000201|Bernburg (Saale)|6406
15-000202|Bördeaue|39435
15-000203|Bördeland|39221
15-000204|Börde-Hakel|39448
15-000205|Borne|39435
15-000206|Calbe (Saale)|39240
15-000207|Egeln|39435
15-000208|Giersleben|6449
15-000209|Güsten|39439
15-000210|Hecklingen|39444
15-000211|Ilberstedt|6408
15-000212|Könnern|6420
15-000213|Nienburg (Saale)|6429
15-000214|Plötzkau|6425
15-000215|Schönebeck (Elbe)|39218
15-000216|Seeland|6449
15-000217|Staßfurt|39443
15-000218|Wolmirsleben|39435
15-000219|Aland|39615
15-000220|Altmärkische Höhe|39606
15-000221|Altmärkische Wische|39615
15-000222|Arneburg|39596
15-000223|Bismark (Altmark)|39579
15-000224|Eichstedt (Altmark)|39596
15-000225|Goldbeck|39596
15-000226|Hassel|39596
15-000227|Havelberg|39539
15-000228|Hohenberg-Krusemark|39596
15-000229|Iden|39606
15-000230|Kamern|39524
15-000231|Klietz|39524
15-000232|Osterburg (Altmark)|39606
15-000233|Rochau|39579
15-000234|Sandau (Elbe)|39524
15-000235|Schollene|14715
15-000236|Schönhausen (Elbe)|39524
15-000237|Seehausen (Altmark)|39615
15-000238|Stendal|39576
15-000239|Tangerhütte|39517
15-000240|Tangermünde|39590
15-000241|Werben (Elbe)|39615
15-000242|Wust-Fischbeck|39524
15-000243|Zehrental|39615
15-000244|Annaburg|6925
15-000245|Bad Schmiedeberg|6905
15-000246|Coswig (Anhalt)|6869
15-000247|Gräfenhainichen|6773
15-000248|Jessen (Elster)|6917
15-000249|Kemberg|6901
15-000250|Oranienbaum-Wörlitz|6785
15-000251|Wittenberg|6889
15-000252|Zahna-Elster|6895
16-000001|Erfurt|99084
16-000002|Erfurt|99085
16-000003|Erfurt|99086
16-000004|Erfurt|99087
16-000005|Erfurt|99089
16-000006|Erfurt|99090
16-000007|Erfurt|99091
16-000008|Erfurt|99092
16-000009|Erfurt|99094
16-000010|Erfurt|99095
16-000011|Erfurt|99096
16-000012|Erfurt|99097
16-000013|Erfurt|99098
16-000014|Erfurt|99099
16-000015|Erfurt|99428
16-000016|Gera|7545
16-000017|Gera|7546
16-000018|Gera|7548
16-000019|Gera|7549
16-000020|Gera|7551
16-000021|Gera|7552
16-000022|Gera|7554
16-000023|Gera|7557
16-000024|Jena|7743
16-000025|Jena|7745
16-000026|Jena|7747
16-000027|Jena|7749
16-000028|Jena|7751
16-000029|Jena|7751
16-000030|Jena|7751
16-000031|Jena|7751
16-000032|Suhl|98529
16-000033|Weimar|99423
16-000034|Weimar|99425
16-000035|Weimar|99427
16-000036|Weimar|99428
16-000037|Eisenach|99817
16-000038|Arenshausen|37318
16-000039|Asbach-Sickenberg|37318
16-000040|Mackenrode|37318
16-000041|Teistungen|37339
16-000042|Berlingerode|37339
16-000043|Bernterode (bei Heilbad Heiligenstadt)|37308
16-000044|Birkenfelde|37318
16-000045|Bodenrode-Westhausen|37308
16-000046|Bornhagen|37318
16-000047|Brehme|37339
16-000048|Breitenworbis|37339
16-000049|Büttstedt|37359
16-000050|Buhla|37339
16-000051|Burgwalde|37318
16-000052|Deuna|37355
16-000053|Dieterode|37318
16-000054|Dietzenrode/Vatterode|37318
16-000055|Dingelstädt|37351
16-000056|Ecklingerode|37339
16-000057|Effelder|37359
16-000058|Eichstruth|37318
16-000059|Ferna|37339
16-000060|Freienhagen|37318
16-000061|Fretterode|37318
16-000062|Geisleden|37308
16-000063|Geismar|37308
16-000064|Gerbershausen|37318
16-000065|Gernrode|37339
16-000066|Gerterode|37355
16-000067|Glasehausen|37308
16-000068|Großbartloff|37359
16-000069|Hausen|37327
16-000070|Haynrode|37339
16-000071|Heilbad Heiligenstadt|37308
16-000072|Helmsdorf|37351
16-000073|Heuthen|37308
16-000074|Hohengandern|37318
16-000075|Hohes Kreuz|37308
16-000076|Hundeshagen|37339
16-000077|Kallmerode|37327
16-000078|Kefferhausen|37351
16-000079|Kella|37308
16-000080|Kirchgandern|37318
16-000081|Kirchworbis|37339
16-000082|Kleinbartloff|37355
16-000083|Kreuzebra|37351
16-000084|Krombach|37308
16-000085|Küllstedt|37359
16-000086|Lenterode|37318
16-000087|Lindewerra|37318
16-000088|Lutter|37318
16-000089|Marth|37318
16-000090|Niederorschel|37355
16-000091|Pfaffschwende|37308
16-000092|Reinholterode|37308
16-000093|Röhrig|37318
16-000094|Rohrberg|37318
16-000095|Rustenfelde|37318
16-000096|Schachtebich|37318
16-000097|Schönhagen|37318
16-000098|Schwobfeld|37318
16-000099|Sickerode|37308
16-000100|Silberhausen|37351
16-000101|Steinbach|37308
16-000102|Steinheuterode|37318
16-000103|Tastungen|37339
16-000104|Thalwenden|37318
16-000105|Uder|37318
16-000106|Volkerode|37308
16-000107|Wachstedt|37359
16-000108|Wahlhausen|37318
16-000109|Wehnde|37339
16-000110|Wiesenfeld|37308
16-000111|Wingerode|37327
16-000112|Wüstheuterode|37318
16-000113|Schimberg|37308
16-000114|Leinefelde-Worbis|37339
16-000115|Am Ohmberg|37345
16-000116|Sonnenstein|37345
16-000117|Bleicherode|99752
16-000118|Nordhausen|99762
16-000119|Ellrich|99755
16-000120|Etzelsrode|99735
16-000121|Friedrichsthal|99735
16-000122|Görsbach|99765
16-000123|Großlohra|99759
16-000124|Hainrode/Hainleite|99735
16-000125|Harzungen|99762
16-000126|Herrmannsacker|99762
16-000127|Kehmstedt|99752
16-000128|Kleinbodungen|99752
16-000129|Kleinfurra|99735
16-000130|Kraja|99752
16-000131|Lipprechterode|99752
16-000132|Neustadt/Harz|99762
16-000133|Niedergebra|99759
16-000134|Nohra|99735
16-000135|Nordhausen|99734
16-000136|Sollstedt|99759
16-000137|Urbach|99765
16-000138|Wipperdorf|99752
16-000139|Wolkramshausen|99735
16-000140|Hohenstein|99755
16-000141|Werther|99735
16-000142|Heringen/Helme|99765
16-000143|Harztor|99768
16-000144|Bad Salzungen|36433
16-000145|Barchfeld-Immelborn|36456
16-000146|Berka v. d. Hainich|99826
16-000147|Berka/Werra|99837
16-000148|Bischofroda|99826
16-000149|Brunnhartshausen|36452
16-000150|Zella/Rhön|36452
16-000151|Buttlar|36419
16-000152|Creuzburg|99831
16-000153|Dankmarshausen|99837
16-000154|Dermbach|36466
16-000155|Diedorf/Rhön|36452
16-000156|Dippach|99837
16-000157|Ebenshausen|99826
16-000158|Empfertshausen|36452
16-000159|Bad Salzungen|99819
16-000160|Frankenroda|99826
16-000161|Bad Salzungen|36460
16-000162|Gerstengrund|36419
16-000163|Großensee|99837
16-000164|Hallungen|99826
16-000165|Treffurt|99831
16-000166|Krauthausen|99819
16-000167|Lauterbach|99826
16-000168|Leimbach|36433
16-000169|Marksuhl|99819
16-000170|Mihla|99826
16-000171|Nazza|99826
16-000172|Neidhartshausen|36452
16-000173|Oechsen|36404
16-000174|Ruhla|99842
16-000175|Geisa|36419
16-000176|Schleid|36419
16-000177|Seebach|99846
16-000178|Stadtlengsfeld|36457
16-000179|Bad Salzungen|36469
16-000180|Treffurt|99830
16-000181|Unterbreizbach|36404
16-000182|Urnshausen|36457
16-000183|Vacha|36404
16-000184|Weilar|36457
16-000185|Wiesenthal|36466
16-000186|Wolfsburg-Unkeroda|99819
16-000187|Wutha-Farnroda|99848
16-000188|Moorgrund|36433
16-000189|Gerstungen|99834
16-000190|Hörselberg-Hainich|99820
16-000191|Bad Liebenstein|36448
16-000192|Krayenberggemeinde|36460
16-000193|Kaltennordheim|36452
16-000194|Altengottern|99991
16-000195|Bad Langensalza|99947
16-000196|Bad Tennstedt|99955
16-000197|Ballhausen|99955
16-000198|Blankenburg|99955
16-000199|Bothenheilingen|99947
16-000200|Bruchstedt|99955
16-000201|Dünwald|99976
16-000202|Flarchheim|99986
16-000203|Großengottern|99991
16-000204|Großvargula|99958
16-000205|Haussömmern|99955
16-000206|Herbsleben|99955
16-000207|Heroldishausen|99991
16-000208|Hornsömmern|99955
16-000209|Issersheilingen|99947
16-000210|Kammerforst|99986
16-000211|Kirchheilingen|99947
16-000212|Kleinwelsbach|99947
16-000213|Bad Langensalza|99955
16-000214|Körner|99998
16-000215|Kutzleben|99955
16-000216|Marolterode|99994
16-000217|Mittelsömmern|99955
16-000218|Mühlhausen/Thüringen|99974
16-000219|Mülverstedt|99947
16-000220|Neunheilingen|99947
16-000221|Obermehler|99996
16-000222|Rodeberg|99976
16-000223|Schlotheim|99994
16-000224|Schönstedt|99947
16-000225|Sundhausen|99947
16-000226|Tottleben|99947
16-000227|Urleben|99955
16-000228|Weberstedt|99947
16-000229|Mühlhausen/Thüringen|99998
16-000230|Unstruttal|99976
16-000231|Menteroda|99996
16-000232|Anrode|99976
16-000233|Südeichsfeld|99988
16-000234|Oppershausen|99986
16-000235|Vogtei|99986
16-000236|Abtsbessingen|99713
16-000237|Artern/Unstrut|6556
16-000238|Bad Frankenhausen/Kyffhäuser|6567
16-000239|Bellstedt|99713
16-000240|Borxleben|6556
16-000241|Bretleben|6556
16-000242|Clingen|99718
16-000243|Donndorf|6571
16-000244|Ebeleben|99713
16-000245|Etzleben|6577
16-000246|Freienbessingen|99713
16-000247|Gehofen|6571
16-000248|Gorsleben|6577
16-000249|Greußen|99718
16-000250|Hauteroda|6577
16-000251|Helbedündorf|99713
16-000252|Heldrungen|6577
16-000253|Hemleben|6577
16-000254|Heygendorf|6556
16-000255|Holzsußra|99713
16-000256|Ichstedt|6556
16-000257|Kalbsrieth|6556
16-000258|Mönchpfiffel-Nikolausrieth|6556
16-000259|Nausitz|6571
16-000260|Niederbösa|99718
16-000261|Oberbösa|99718
16-000262|Oberheldrungen|6577
16-000263|Oldisleben|6578
16-000264|Reinsdorf|6556
16-000265|Ringleben|6556
16-000266|Rockstedt|99713
16-000267|Roßleben|6571
16-000268|Sondershausen|99706
16-000269|Thüringenhausen|99713
16-000270|Topfstedt|99718
16-000271|Trebra|99718
16-000272|Voigtstedt|6556
16-000273|Wasserthaleben|99718
16-000274|Westgreußen|99718
16-000275|Wiehe|6571
16-000276|Wolferschwenda|99713
16-000277|Großenehrich|99718
16-000278|Kyffhäuserland|99707
16-000279|Altersbach|98587
16-000280|Aschenhausen|98634
16-000281|Belrieth|98617
16-000282|Zella-Mehlis|98554
16-000283|Bermbach|98587
16-000284|Birx|98634
16-000285|Breitungen/Werra|98597
16-000286|Christes|98547
16-000287|Dillstädt|98530
16-000288|Einhausen|98617
16-000289|Ellingshausen|98617
16-000290|Erbenhausen|98634
16-000291|Fambach|98597
16-000292|Floh-Seligenthal|98593
16-000293|Frankenheim/Rhön|98634
16-000294|Friedelshausen|98634
16-000295|Henneberg|98617
16-000296|Hümpfershausen|98634
16-000297|Kaltensundheim|98634
16-000298|Kaltenwestheim|98634
16-000299|Kühndorf|98547
16-000300|Leutersdorf|98617
16-000301|Mehmels|98634
16-000302|Meiningen|98617
16-000303|Melpers|98634
16-000304|Metzels|98639
16-000305|Neubrunn|98617
16-000306|Oberhof|98559
16-000307|Oberkatz|98634
16-000308|Obermaßfeld-Grimmenthal|98617
16-000309|Oberschönau|98587
16-000310|Oberweid|98634
16-000311|Oepfershausen|98634
16-000312|Rippershausen|98639
16-000313|Ritschenhausen|98617
16-000314|Rohr|98530
16-000315|Rosa|98590
16-000316|Roßdorf|98590
16-000317|Rotterode|98587
16-000318|Schmalkalden|98574
16-000319|Schwallungen|98590
16-000320|Schwarza|98547
16-000321|Schmalkalden|98587
16-000322|Steinbach-Hallenberg|98587
16-000323|Stepfershausen|98617
16-000324|Sülzfeld|98617
16-000325|Brotterode-Trusetal|98596
16-000326|Unterkatz|98634
16-000327|Untermaßfeld|98617
16-000328|Unterschönau|98587
16-000329|Unterweid|98634
16-000330|Utendorf|98617
16-000331|Vachdorf|98617
16-000332|Viernau|98547
16-000333|Wahns|98634
16-000334|Wallbach|98639
16-000335|Walldorf|98639
16-000336|Wasungen|98634
16-000337|Grabfeld|98617
16-000338|Zella-Mehlis|98544
16-000339|Rhönblick|98617
16-000340|Grabfeld|98631
16-000341|Ballstädt|99869
16-000342|Bienstädt|99100
16-000343|Brüheim|99869
16-000344|Bufleben|99869
16-000345|Crawinkel|99330
16-000346|Dachwig|99100
16-000347|Döllstädt|99100
16-000348|Emleben|99869
16-000349|Eschenbergen|99869
16-000350|Leinatal|99894
16-000351|Friedrichroda|99894
16-000352|Friedrichswerth|99869
16-000353|Friemar|99869
16-000354|Georgenthal/Thür. Wald|99887
16-000355|Gierstädt|99100
16-000356|Goldbach|99869
16-000357|Gotha|99867
16-000358|Gräfenhain|99887
16-000359|Großfahner|99100
16-000360|Haina|99869
16-000361|Herrenhof|99887
16-000362|Hochheim|99869
16-000363|Hohenkirchen|99887
16-000364|Luisenthal|99885
16-000365|Molschleben|99869
16-000366|Nottleben|99192
16-000367|Ohrdruf|99885
16-000368|Petriroda|99887
16-000369|Pferdingsleben|99869
16-000370|Remstädt|99869
16-000371|Schwabhausen|99869
16-000372|Sonneborn|99869
16-000373|Waltershausen|99880
16-000374|Bad Tabarz|99891
16-000375|Tambach-Dietharz/Thür. Wald|99897
16-000376|Tonna|99958
16-000377|Tröchtelborn|99869
16-000378|Tüttleben|99869
16-000379|Wangenheim|99869
16-000380|Warza|99869
16-000381|Westhausen|99869
16-000382|Wölfis|99885
16-000383|Zimmernsupra|99100
16-000384|Günthersleben-Wechmar|99869
16-000385|Drei Gleichen|99869
16-000386|Nesse-Apfelstädt|99192
16-000387|Hörsel|99880
16-000388|Alperstedt|99195
16-000389|Andisleben|99189
16-000390|Beichlingen|99625
16-000391|Bilzingsleben|6578
16-000392|Büchel|99638
16-000393|Eckstedt|99195
16-000394|Ellersleben|99628
16-000395|Elxleben|99189
16-000396|Frömmstedt|99638
16-000397|Gangloffsömmern|99634
16-000398|Gebesee|99189
16-000399|Griefstedt|99638
16-000400|Großbrembach|99610
16-000401|Großmölsen|99198
16-000402|Großneuhausen|99625
16-000403|Großrudestedt|99195
16-000404|Günstedt|99631
16-000405|Guthmannshausen|99628
16-000406|Hardisleben|99628
16-000407|Buttstädt|99628
16-000408|Haßleben|99189
16-000409|Henschleben|99634
16-000410|Herrnschwende|99631
16-000411|Kannawurf|6578
16-000412|Kindelbrück|99638
16-000413|Kleinbrembach|99610
16-000414|Kleinmölsen|99198
16-000415|Kleinneuhausen|99625
16-000416|Kölleda|99625
16-000417|Mannstedt|99628
16-000418|Markvippach|99195
16-000419|Nöda|99195
16-000420|Olbersleben|99628
16-000421|Ollendorf|99198
16-000422|Ostramondra|99636
16-000423|Rastenberg|99636
16-000424|Riethgen|99638
16-000425|Riethnordhausen|99195
16-000426|Ringleben|99189
16-000427|Rudersdorf|99628
16-000428|Sömmerda|99625
16-000429|Schloßvippach|99195
16-000430|Schwerstedt|99634
16-000431|Sömmerda|99610
16-000432|Sprötau|99610
16-000433|Straußfurt|99634
16-000434|Udestedt|99198
16-000435|Vogelsberg|99610
16-000436|Walschleben|99189
16-000437|Weißensee|99631
16-000438|Werningshausen|99634
16-000439|Witterda|99189
16-000440|Wundersleben|99610
16-000441|Ahlstädt|98553
16-000442|Bad Colberg-Heldburg|98663
16-000443|Beinerstadt|98660
16-000444|Bischofrod|98553
16-000445|Brünn/Thür.|98673
16-000446|Dingsleben|98646
16-000447|Ehrenberg|98660
16-000448|Eichenberg|98553
16-000449|Eisfeld|98673
16-000450|Gompertshausen|98663
16-000451|Grimmelshausen|98660
16-000452|Grub|98530
16-000453|Hellingen|98663
16-000454|Henfstädt|98660
16-000455|Hildburghausen|98646
16-000456|Kloster Veßra|98660
16-000457|Lengfeld|98660
16-000458|Marisfeld|98530
16-000459|Oberstadt|98530
16-000460|Reurieth|98646
16-000461|Eisfeld|98678
16-000462|Schlechtsart|98663
16-000463|Schleusegrund|98667
16-000464|Schleusingen|98553
16-000465|Schmeheim|98530
16-000466|Schweickershausen|98663
16-000467|St.Bernhard|98660
16-000468|St. Kilian|98553
16-000469|Straufhain|98646
16-000470|Themar|98660
16-000471|Ummerstadt|98663
16-000472|Veilsdorf|98669
16-000473|Westhausen|98663
16-000474|Auengrund|98673
16-000475|Nahetal-Waldau|98553
16-000476|Masserberg|98666
16-000477|Römhild|98630
16-000478|Alkersleben|99310
16-000479|Altenfeld|98701
16-000480|Angelroda|99338
16-000481|Arnstadt|99310
16-000482|Böhlen|98701
16-000483|Bösleben-Wüllersleben|99310
16-000484|Dornheim|99310
16-000485|Geraberg|98716
16-000486|Elgersburg|98716
16-000487|Elleben|99334
16-000488|Elxleben|99334
16-000489|Frankenhain|99330
16-000490|Frauenwald|98711
16-000491|Friedersdorf|98701
16-000492|Suhl|98559
16-000493|Gehren|98708
16-000494|Geschwenda|98716
16-000495|Gillersdorf|98701
16-000496|Gossel|99338
16-000497|Gräfenroda|99330
16-000498|Großbreitenbach|98701
16-000499|Herschdorf|98701
16-000500|Amt Wachsenburg|99334
16-000501|Ilmenau|98693
16-000502|Kirchheim|99334
16-000503|Langewiesen|98704
16-000504|Liebenstein|99330
16-000505|Martinroda|98693
16-000506|Neusiß|99338
16-000507|Neustadt am Rennsteig|98701
16-000508|Osthausen-Wülfershausen|99310
16-000509|Pennewitz|98708
16-000510|Plaue|99338
16-000511|Rockhausen|99102
16-000512|Suhl|98711
16-000513|Stadtilm|99326
16-000514|Stützerbach|98714
16-000515|Wildenspring|98701
16-000516|Wipfratal|99310
16-000517|Witzleben|99310
16-000518|Wolfsberg|98704
16-000519|Ilmtal|99326
16-000520|Apolda|99510
16-000521|Bad Berka|99438
16-000522|Bad Sulza|99518
16-000523|Ballstedt|99439
16-000524|Bechstedtstraß|99428
16-000525|Berlstedt|99439
16-000526|Blankenhain|99444
16-000527|Buchfart|99438
16-000528|Buttelstedt|99439
16-000529|Daasdorf a. Berge|99428
16-000530|Döbritschen|99441
16-000531|Eberstedt|99518
16-000532|Ettersburg|99439
16-000533|Frankendorf|99441
16-000534|Großheringen|99518
16-000535|Großobringen|99439
16-000536|Großschwabhausen|99441
16-000537|Hammerstedt|99441
16-000538|Heichelheim|99439
16-000539|Hetschburg|99438
16-000540|Hohenfelden|99448
16-000541|Hopfgarten|99428
16-000542|Isseroda|99428
16-000543|Kapellendorf|99510
16-000544|Kiliansroda|99441
16-000545|Kleinobringen|99439
16-000546|Kleinschwabhausen|99441
16-000547|Klettbach|99102
16-000548|Ködderitzsch|99518
16-000549|Kranichfeld|99448
16-000550|Krautheim|99439
16-000551|Kromsdorf|99441
16-000552|Lehnstedt|99441
16-000553|Leutenthal|99439
16-000554|Magdala|99441
16-000555|Mechelroda|99441
16-000556|Mellingen|99441
16-000557|Mönchenholzhausen|99198
16-000558|Nauendorf|99448
16-000559|Neumark|99439
16-000560|Niedertrebra|99518
16-000561|Niederzimmern|99428
16-000562|Nohra|99428
16-000563|Obertrebra|99510
16-000564|Oettern|99438
16-000565|Ottstedt a. Berge|99428
16-000566|Ramsla|99439
16-000567|Rannstedt|99518
16-000568|Rittersdorf|99448
16-000569|Rohrbach|99439
16-000570|Sachsenhausen|99439
16-000571|Schmiedehausen|99518
16-000572|Schwerstedt|99439
16-000573|Tonndorf|99438
16-000574|Troistedt|99438
16-000575|Umpferstedt|99441
16-000576|Vippachedelhausen|99439
16-000577|Vollersroda|99438
16-000578|Wiegendorf|99510
16-000579|Wohlsborn|99439
16-000580|Saaleplatte|99510
16-000581|Ilmtal-Weinstraße|99510
16-000582|Bachfeld|96528
16-000583|Föritz|96524
16-000584|Goldisthal|98746
16-000585|Judenbach|96515
16-000586|Lauscha|98724
16-000587|Neuhaus am Rennweg|98724
16-000588|Neuhaus-Schierschnitz|96524
16-000589|Schalkau|96528
16-000590|Sonneberg|96515
16-000591|Steinach|96523
16-000592|Frankenblick|96528
16-000593|Allendorf|7426
16-000594|Altenbeuthen|7338
16-000595|Bad Blankenburg|7422
16-000596|Bechstedt|7426
16-000597|Cursdorf|98744
16-000598|Deesbach|98744
16-000599|Döschnitz|7429
16-000600|Dröbischau|7426
16-000601|Gräfenthal|98743
16-000602|Hohenwarte|7338
16-000603|Unterwellenborn|7334
16-000604|Katzhütte|98746
16-000605|Kaulsdorf|7338
16-000606|Lehesten|7349
16-000607|Lichte|98739
16-000608|Mellenbach-Glasbach|98746
16-000609|Meura|98744
16-000610|Meuselbach-Schwarzmühle|98746
16-000611|Oberhain|7426
16-000612|Oberweißbach/Thür. Wald|98744
16-000613|Piesau|98739
16-000614|Probstzella|7330
16-000615|Reichmannsdorf|98739
16-000616|Rohrbach|7429
16-000617|Rudolstadt|7407
16-000618|Saalfeld/Saale|7318
16-000619|Schmiedefeld|98739
16-000620|Schwarzburg|7427
16-000621|Sitzendorf|7429
16-000622|Unterweißbach|98744
16-000623|Wittgendorf|7318
16-000624|Remda-Teichel|7407
16-000625|Leutenberg|7338
16-000626|Drognitz|7338
16-000627|Saalfelder Höhe|7422
16-000628|Uhlstädt-Kirchhasel|7407
16-000629|Unterwellenborn|7333
16-000630|Königsee-Rottenbach|7426
16-000631|Albersdorf|7646
16-000632|Altenberga|7768
16-000633|Bad Klosterlausnitz|7639
16-000634|Bibra|7768
16-000635|Bobeck|7646
16-000636|Bollberg|7646
16-000637|Bremsnitz|7646
16-000638|Bucha|7751
16-000639|Bürgel|7616
16-000640|Crossen an der Elster|7613
16-000641|Eichenberg|7768
16-000642|Eineborn|7646
16-000643|Eisenberg|7607
16-000644|Frauenprießnitz|7774
16-000645|Freienorla|7768
16-000646|Geisenhain|7646
16-000647|Gneus|7646
16-000648|Gösen|7607
16-000649|Golmsdorf|7751
16-000650|Graitschen b. Bürgel|7616
16-000651|Großbockedra|7646
16-000652|Großeutersdorf|7768
16-000653|Großlöbichau|7751
16-000654|Großpürschütz|7751
16-000655|Gumperda|7768
16-000656|Hainichen|7778
16-000657|Hainspitz|7607
16-000658|Hartmannsdorf|7613
16-000659|Heideland|7613
16-000660|Hermsdorf|7629
16-000661|Hummelshain|7768
16-000662|Jenalöbnitz|7751
16-000663|Kahla|7768
16-000664|Karlsdorf|7646
16-000665|Kleinbockedra|7646
16-000666|Kleinebersdorf|7646
16-000667|Kleineutersdorf|7768
16-000668|Laasdorf|7646
16-000669|Lehesten|7778
16-000670|Lindig|7768
16-000671|Lippersdorf-Erdmannsdorf|7646
16-000672|Löberschütz|7751
16-000673|Mertendorf|7619
16-000674|Meusebach|7646
16-000675|Milda|7751
16-000676|Möckern|7646
16-000677|Mörsdorf|7646
16-000678|Nausnitz|7616
16-000679|Neuengönna|7778
16-000680|Oberbodnitz|7646
16-000681|Orlamünde|7768
16-000682|Ottendorf|7646
16-000683|Petersberg|7616
16-000684|Poxdorf|7616
16-000685|Quirla|7646
16-000686|Rattelsdorf|7646
16-000687|Rauda|7613
16-000688|Rauschwitz|7616
16-000689|Rausdorf|7646
16-000690|Reichenbach|7629
16-000691|Reinstädt|7768
16-000692|Renthendorf|7646
16-000693|Rothenstein|7751
16-000694|Ruttersdorf-Lotschen|7646
16-000695|Scheiditz|7646
16-000696|Schleifreisen|7629
16-000697|Schlöben|7646
16-000698|Schöngleina|7646
16-000699|Schöps|7768
16-000700|Seitenroda|7768
16-000701|Serba|7616
16-000702|St.Gangloff|7629
16-000703|Stadtroda|7646
16-000704|Sulza|7751
16-000705|Tautenburg|7778
16-000706|Tautendorf|7646
16-000707|Tautenhain|7639
16-000708|Thierschneck|7774
16-000709|Tissa|7646
16-000710|Trockenborn-Wolfersdorf|7646
16-000711|Tröbnitz|7646
16-000712|Unterbodnitz|7646
16-000713|Waldeck|7646
16-000714|Walpernhain|7613
16-000715|Waltersdorf|7646
16-000716|Weißbach|7646
16-000717|Weißenborn|7639
16-000718|Wichmar|7774
16-000719|Dornburg-Camburg|7774
16-000720|Zimmern|7778
16-000721|Zöllnitz|7751
16-000722|Schkölen|7619
16-000723|Birkenhügel|7366
16-000724|Blankenberg|7366
16-000725|Blankenstein|7366
16-000726|Bodelwitz|7381
16-000727|Bucha|7389
16-000728|Burgk|7907
16-000729|Schleiz|7924
16-000730|Dittersdorf|7907
16-000731|Döbritz|7381
16-000732|Dreba|7806
16-000733|Dreitzsch|7819
16-000734|Eßbach|7924
16-000735|Geroda|7819
16-000736|Gertewitz|7389
16-000737|Görkwitz|7907
16-000738|Göschitz|7907
16-000739|Gössitz|7389
16-000740|Grobengereuth|7389
16-000741|Harra|7366
16-000742|Gefell|7926
16-000743|Hirschberg|7927
16-000744|Keila|7389
16-000745|Kirschkau|7919
16-000746|Knau|7389
16-000747|Kospoda|7806
16-000748|Langenorla|7381
16-000749|Lausnitz b. Neustadt an der Orla|7806
16-000750|Lemnitz|7819
16-000751|Linda b. Neustadt an der Orla|7819
16-000752|Bad Lobenstein|7356
16-000753|Löhma|7907
16-000754|Miesitz|7819
16-000755|Mittelpöllnitz|7819
16-000756|Moßbach|7907
16-000757|Moxa|7381
16-000758|Neundorf (bei Lobenstein)|7356
16-000759|Neundorf (bei Schleiz)|7924
16-000760|Neustadt an der Orla|7806
16-000761|Nimritz|7381
16-000762|Oberoppurg|7381
16-000763|Oettersdorf|7907
16-000764|Oppurg|7381
16-000765|Paska|7381
16-000766|Peuschen|7389
16-000767|Plothen|7907
16-000768|Pörmitz|7907
16-000769|Pößneck|7381
16-000770|Pottiga|7366
16-000771|Quaschwitz|7389
16-000772|Ranis|7389
16-000773|Rosendorf|7819
16-000774|Schlegel|7366
16-000775|Schleiz|7907
16-000776|Schmieritz|7819
16-000777|Schmorda|7389
16-000778|Schöndorf|7924
16-000779|Seisla|7389
16-000780|Solkwitz|7381
16-000781|Stanau|7806
16-000782|Tegau|7907
16-000783|Tömmelsdorf|7819
16-000784|Triptis|7819
16-000785|Volkmannsdorf|7924
16-000786|Weira|7806
16-000787|Wernburg|7381
16-000788|Wilhelmsdorf|7389
16-000789|Ziegenrück|7924
16-000790|Krölpa|7387
16-000791|Tanna|7922
16-000792|Wurzbach|7343
16-000793|Remptendorf|7368
16-000794|Saalburg-Ebersdorf|7929
16-000795|Bad Köstritz|7586
16-000796|Berga/Elster|7980
16-000797|Bethenhausen|7554
16-000798|Bocka|7589
16-000799|Brahmenau|7554
16-000800|Braunichswalde|7580
16-000801|Caaschwitz|7586
16-000802|Silbitz|7613
16-000803|Crimla|7557
16-000804|Endschütz|7570
16-000805|Gauern|7580
16-000806|Greiz|7973
16-000807|Großenstein|7580
16-000808|Hartmannsdorf|7586
16-000809|Hilbersdorf|7580
16-000810|Hirschfeld|7554
16-000811|Hohenleuben|7958
16-000812|Hundhaupten|7557
16-000813|Kauern|7554
16-000814|Korbußen|7554
16-000815|Kühdorf|7980
16-000816|Langenwetzendorf|7957
16-000817|Langenwolschendorf|7937
16-000818|Lederhose|7589
16-000819|Linda b. Weida|7580
16-000820|Lindenkreuz|7589
16-000821|Münchenbernsdorf|7589
16-000822|Neumühle/Elster|7980
16-000823|Paitzdorf|7580
16-000824|Pölzig|7554
16-000825|Reichstädt|7580
16-000826|Ronneburg|7580
16-000827|Rückersdorf|7580
16-000828|Saara|7589
16-000829|Schwaara|7554
16-000830|Schwarzbach|7589
16-000831|Seelingstädt|7580
16-000832|Teichwitz|7570
16-000833|Weida|7570
16-000834|Weißendorf|7950
16-000835|Wünschendorf/Elster|7570
16-000836|Zedlitz|7557
16-000837|Zeulenroda-Triebes|7937
16-000838|Harth-Pöllnitz|7570
16-000839|Kraftsdorf|7586
16-000840|Auma-Weidatal|7955
16-000841|Mohlsdorf-Teichwolframsdorf|7987
16-000842|Altenburg|4600
16-000843|Nobitz|4603
16-000844|Altkirchen|4626
16-000845|Dobitschen|4626
16-000846|Drogen|4626
16-000847|Fockendorf|4617
16-000848|Frohnsdorf|4618
16-000849|Gerstenberg|4617
16-000850|Göhren|4603
16-000851|Göllnitz|4626
16-000852|Göpfersdorf|4618
16-000853|Gößnitz|4639
16-000854|Haselbach|4617
16-000855|Heukewalde|4626
16-000856|Heyersdorf|4626
16-000857|Jonaswalde|4626
16-000858|Jückelberg|4618
16-000859|Kriebitzsch|4617
16-000860|Langenleuba-Niederhain|4618
16-000861|Löbichau|4626
16-000862|Lödla|4617
16-000863|Lucka|4613
16-000864|Lumpzig|4626
16-000865|Mehna|4626
16-000866|Meuselwitz|4610
16-000867|Monstab|4617
16-000868|Nöbdenitz|4626
16-000869|Ponitz|4639
16-000870|Posterstein|4626
16-000871|Rositz|4617
16-000872|Schmölln|4626
16-000873|Starkenberg|4617
16-000874|Thonhausen|4626
16-000875|Treben|4617
16-000876|Vollmershain|4626
16-000877|Wildenbörten|4626
16-000878|Windischleuba|4603
16-000879|Ziegelheim|4618`;

const zerlegen = (roh) => roh.split("\n").map((zeile) => {
  const [code, ortsch, plz, plzName] = zeile.split("|");
  return { code, ortsch, plz, plzName: plzName || ortsch.replace(/\s*\([^)]*\)\s*$/, "") };
});

const ORTSCHAFT_ZEILEN = zerlegen(ORTSCHAFT_CH_ROH);
const ORTSCHAFT_NAMEN_CH = new Map(ORTSCHAFT_ZEILEN.map((z) => [z.code, z]));
const ORTSCHAFT_NAMEN_DE = new Map(zerlegen(ORTSCHAFT_DE_ROH).map((z) => [z.code, z]));

/** Eintrag zu einem Ortschaftscode, nach Länderpräfix getrennt */
function ortschaftEintrag(objort) {
  const code = String(objort || "");
  if (code.startsWith("DE-")) return ORTSCHAFT_NAMEN_DE.get(code.slice(3)) ?? null;
  if (code.startsWith("CH-")) return ORTSCHAFT_NAMEN_CH.get(code.slice(3)) ?? null;
  return null;
}

/** Vergleichsform eines Ortsnamens: ohne Akzente, Satzzeichen und Grossschreibung */
const normName = (s) =>
  String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim();

/** Suchindex für die Postleitzahlvorschläge, erst beim ersten Vorschlag aufgebaut */
let PLZ_INDEX = null;
function plzIndex() {
  if (PLZ_INDEX) return PLZ_INDEX;
  const exakt = new Map();
  const liste = [];
  const eintragen = (name, plz) => {
    const n = normName(name);
    if (!n) return;
    if (!exakt.has(n)) exakt.set(n, new Set());
    exakt.get(n).add(plz);
    liste.push([n, plz]);
  };
  for (const z of ORTSCHAFT_ZEILEN) {
    eintragen(z.plzName, z.plz);
    eintragen(z.ortsch, z.plz);
    // Ortsteile sind als "Teil (Gemeinde)" geführt; auch der blosse Teil zählt
    const ohneKlammer = z.ortsch.replace(/\s*\([^)]*\)\s*$/, "");
    if (ohneKlammer !== z.ortsch) eintragen(ohneKlammer, z.plz);
  }
  PLZ_INDEX = { exakt, liste };
  return PLZ_INDEX;
}

/**
 * Schlägt eine Postleitzahl zum eingegebenen Ort nach. Es wird nur
 * vorgeschlagen, was eindeutig ist: Eine genaue Namensgleichheit geht vor,
 * sonst zählt ein Namensanfang, sofern alle Treffer dieselbe Postleitzahl
 * haben. Ohne Treffer oder bei Mehrdeutigkeit erscheint kein Vorschlag.
 * Für Deutschland gibt es keine Vorschläge.
 */
function plzVorschlag(ort, land) {
  if (istDE(land)) return "";
  const q = normName(ort || "");
  if (q.length < 3) return "";

  const { exakt, liste } = plzIndex();
  const genau = exakt.get(q);
  if (genau) return genau.size === 1 ? [...genau][0] : "";

  const treffer = new Set();
  for (const [name, plz] of liste) {
    if (name.startsWith(q)) {
      treffer.add(plz);
      if (treffer.size > 1) return "";
    }
  }
  return treffer.size === 1 ? [...treffer][0] : "";
}
