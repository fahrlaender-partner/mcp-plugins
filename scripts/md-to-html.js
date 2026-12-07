// Wandelt eine Anleitung aus docs/ in das Druck-HTML für scripts/make-pdf.ps1 um.
// Aufruf: node scripts/md-to-html.js <anleitung.md> <ausgabe.html>
// Der erste H1 wird zum Deckblatt-Titel, die Zeile "Fahrländer Partner AG, <Monat Jahr>" zum Deckblatt-Datum.
// Die Version auf dem Deckblatt kommt aus dem Claude-Manifest von fpre-tools, wie in scripts/pack.ps1.
const fs = require("node:fs");
const path = require("node:path");
const { marked } = require("marked");

const [, , inputPath, outputPath] = process.argv;
if (!inputPath || !outputPath) {
    console.error("Aufruf: node scripts/md-to-html.js <anleitung.md> <ausgabe.html>");
    process.exit(1);
}

const scriptDir = __dirname;
const template = fs.readFileSync(path.join(scriptDir, "pdf-template.html"), "utf8");
const logoPath = path.resolve(scriptDir, "..", "docs", "assets", "fpre-logo.svg");
const manifestPath = path.resolve(scriptDir, "..", "plugins", "fpre-tools", ".claude-plugin", "plugin.json");
const markdown = fs.readFileSync(inputPath, "utf8");
const { version } = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

const { title, date, body } = splitCover(markdown);
const html = template
    .replaceAll("{{title}}", escapeHtml(title))
    .replaceAll("{{date}}", escapeHtml(date))
    .replaceAll("{{version}}", escapeHtml(version))
    .replaceAll("{{logo}}", "file:///" + logoPath.replaceAll("\\", "/"))
    .replace("{{body}}", marked.parse(body, { gfm: true }));

fs.writeFileSync(outputPath, html, "utf8");

function splitCover(source) {
    const lines = source.split(/\r?\n/);
    const titleIndex = lines.findIndex(line => line.startsWith("# "));
    if (titleIndex < 0) throw new Error("Die Anleitung braucht einen H1-Titel.");
    const title = lines[titleIndex].slice(2).replace(/^Anleitung:\s*/, "").trim();

    const dateIndex = lines.findIndex((line, i) => i > titleIndex && /^Fahrländer Partner AG,\s*\S+/.test(line));
    const date = dateIndex >= 0 ? lines[dateIndex].replace(/^Fahrländer Partner AG,\s*/, "").trim() : "";

    const bodyLines = lines.filter((_, i) => i !== titleIndex && i !== dateIndex);
    return { title, date, body: bodyLines.join("\n") };
}

function escapeHtml(text) {
    return text.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}
