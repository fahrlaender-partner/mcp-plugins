# Baut die Kundenanleitungen aus docs/ als PDF nach dist/.
# Markdown -> HTML mit scripts/md-to-html.js (marked, Vorlage scripts/pdf-template.html im IMBAS-Design),
# HTML -> PDF mit Chrome bzw. Edge im Headless-Modus. Einmalig vorher: npm install.
# Die Schrift Inter kommt von Google Fonts, der Build braucht deshalb Internet.
param(
    [string]$Doc
)

$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$docsDir = Join-Path $repoRoot "docs"
$distDir = Join-Path $repoRoot "dist"
New-Item -ItemType Directory -Force $distDir | Out-Null

# Welche Anleitung unter welchem Namen publiziert wird. Interne Anleitungen stehen nicht in der Liste.
$manuals = @{
    "anleitung-mcp-claude-chatgpt.md"   = "Anleitung MCP Claude und ChatGPT.pdf"
    "anleitung-skill-claude-chatgpt.md" = "Anleitung Skills Claude und ChatGPT.pdf"
    "anleitung-mcp-skill-copilot.md"    = "Anleitung MCP und Skills Copilot.pdf"
}

function Find-Browser {
    $candidates = @(
        "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
        "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
        "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
        "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
    )
    foreach ($candidate in $candidates) {
        if (Test-Path $candidate) { return $candidate }
    }
    throw "Weder Chrome noch Edge gefunden. Einen der beiden Browser installieren."
}

function New-ManualPdf {
    param([string]$MarkdownName, [string]$PdfName)
    $markdownPath = Join-Path $docsDir $MarkdownName
    $htmlPath = Join-Path $distDir ([IO.Path]::ChangeExtension($MarkdownName, ".html"))
    $pdfPath = Join-Path $distDir $PdfName

    node (Join-Path $PSScriptRoot "md-to-html.js") $markdownPath $htmlPath
    if ($LASTEXITCODE -ne 0) { throw "md-to-html.js fehlgeschlagen für $MarkdownName" }

    $htmlUrl = "file:///" + $htmlPath.Replace("\", "/")
    # Eigenes Profil je Aufruf, sonst hängt sich ein zweiter Chrome-Start an den noch laufenden ersten und schreibt kein PDF.
    # Der Startprozess von Chrome kehrt vor dem Schreiben zurück, deshalb auf die Datei warten.
    $profileDir = Join-Path $env:TEMP ("mcp-plugins-pdf-" + [Guid]::NewGuid().ToString("N"))
    $arguments = @("--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=10000", "--user-data-dir=`"$profileDir`"", "--print-to-pdf=`"$pdfPath`"", "`"$htmlUrl`"")
    Start-Process -FilePath $browser -ArgumentList $arguments -Wait -NoNewWindow
    $deadline = (Get-Date).AddSeconds(60)
    while (-not (Test-Path $pdfPath) -and (Get-Date) -lt $deadline) { Start-Sleep -Milliseconds 500 }
    Remove-Item -Recurse -Force $profileDir -ErrorAction SilentlyContinue
    if (-not (Test-Path $pdfPath)) { throw "PDF nicht erzeugt: $pdfPath" }
    Remove-Item -Force $htmlPath
    Write-Host "PDF erstellt: $pdfPath"
}

if (-not (Test-Path (Join-Path $repoRoot "node_modules\marked"))) {
    throw "marked fehlt. Im Repo-Root einmalig 'npm install' ausführen."
}
$browser = Find-Browser

$selected = if ($Doc) { $manuals.GetEnumerator() | Where-Object { $_.Key -eq $Doc } } else { $manuals.GetEnumerator() }
if (-not $selected) { throw "Unbekannte Anleitung '$Doc'. Bekannt: $($manuals.Keys -join ', ')" }
$selected | Sort-Object Key | ForEach-Object { New-ManualPdf -MarkdownName $_.Key -PdfName $_.Value }
