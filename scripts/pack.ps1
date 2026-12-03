# Baut die Plugin-ZIPs für die Verteilung an Kunden nach dist/, für jedes Plugin unter plugins/.
# Der Plugin-Inhalt liegt im ZIP auf oberster Ebene (Manifest im Root), wie ChatGPT und Claude es beim Upload erwarten.
# Ein Plugin ohne Agent-Plugins-Manifest (plugin.json im Plugin-Root) ist nur für Claude gedacht, etwa fpre-artefakte,
# dessen Skills Claude-Artefakte ausliefern. Es erhält nur das Claude-ZIP.
# Microsoft 365 Copilot kennt kein Plugin: je Skill ein ZIP mit SKILL.md im Root, hochgeladen im Copilot-Studio-Agenten
# (Build > Skills > Upload a skill). openai.yaml und SVG sind dort nicht vorgesehen.
# Danach je Client ein Paket FPRE-<Client>-<version>.zip mit Anleitung (PDF aus make-pdf.ps1) und den ZIPs des Clients,
# Copilot zusätzlich mit dem Agent-Icon. Ein GitHub-Release kennt keine Ordner, das Paket ersetzt sie.
# Die Anleitung liegt zusätzlich einzeln als FPRE-Anleitung-<Client>-<version>.pdf in dist/, damit sie am Release
# ohne Download des Pakets lesbar ist. Ohne Leerzeichen im Namen, weil GitHub sie in Asset-Namen durch Punkte ersetzt.
# Fehlt das PDF, weil make-pdf.ps1 nicht lief, wird das Paket mit Warnung übersprungen.
# Compress-Archive wird bewusst nicht verwendet: es schreibt unter Windows PowerShell 5.1 Backslashes in die
# Eintragsnamen, was beim Entpacken auf Linux-Systemen zu kaputten Pfaden führt.

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$repoRoot = Split-Path -Parent $PSScriptRoot
$distDir = Join-Path $repoRoot "dist"
New-Item -ItemType Directory -Force $distDir | Out-Null

function New-Zip {
    param(
        [string]$ZipPath,
        [string]$RootDir,
        [scriptblock]$Include
    )
    Remove-Item -Force $ZipPath -ErrorAction SilentlyContinue
    $zip = [IO.Compression.ZipFile]::Open($ZipPath, [IO.Compression.ZipArchiveMode]::Create)
    try {
        Get-ChildItem -Recurse -File $RootDir | Where-Object $Include | ForEach-Object {
            $entryName = $_.FullName.Substring($RootDir.Length + 1).Replace('\', '/')
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $entryName, [IO.Compression.CompressionLevel]::Optimal) | Out-Null
        }
    }
    finally {
        $zip.Dispose()
    }
    Write-Host "ZIP erstellt: $ZipPath"
}

function New-PluginZips {
    param([IO.DirectoryInfo]$Plugin)
    $pluginDir = $Plugin.FullName
    $version = (Get-Content (Join-Path $pluginDir ".claude-plugin\plugin.json") -Raw -Encoding UTF8 | ConvertFrom-Json).version
    $zipPrefix = Join-Path $distDir "$($Plugin.Name)-skills"

    New-Zip -ZipPath "$zipPrefix-$version-claude.zip" -RootDir $pluginDir -Include { $true }

    $isClaudeOnly = -not (Test-Path (Join-Path $pluginDir "plugin.json"))
    if ($isClaudeOnly) { return }

    # .claude-plugin wäre im ChatGPT-ZIP ein zweites Manifest und führt dort zum Upload-Fehler.
    New-Zip -ZipPath "$zipPrefix-$version-chatgpt.zip" -RootDir $pluginDir -Include { $_.FullName -notlike "$pluginDir\.claude-plugin\*" }

    Get-ChildItem -Directory (Join-Path $pluginDir "skills") | ForEach-Object {
        $skillDir = $_.FullName
        $skillSuffix = $_.Name -replace '^fpre-', ''
        New-Zip -ZipPath "$zipPrefix-$skillSuffix-$version-copilot.zip" -RootDir $skillDir -Include {
            $_.FullName -notlike "$skillDir\agents\*" -and $_.Extension -ne ".svg"
        }
    }
}

function New-ClientPackage {
    param(
        [string]$Client,
        [string]$Version,
        [string[]]$Files
    )
    $missing = @($Files | Where-Object { -not (Test-Path $_) })
    if ($missing) {
        Write-Warning "Paket $Client übersprungen, es fehlt: $($missing -join ', ')"
        return
    }
    $zipPath = Join-Path $distDir "FPRE-$Client-$Version.zip"
    Remove-Item -Force $zipPath -ErrorAction SilentlyContinue
    $zip = [IO.Compression.ZipFile]::Open($zipPath, [IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($file in $Files) {
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $file, (Split-Path -Leaf $file), [IO.Compression.CompressionLevel]::Optimal) | Out-Null
        }
    }
    finally {
        $zip.Dispose()
    }
    Write-Host "Paket erstellt: $zipPath"

    $manualPath = Join-Path $distDir "FPRE-Anleitung-$Client-$Version.pdf"
    Copy-Item -Force $Files[0] $manualPath
    Write-Host "Anleitung erstellt: $manualPath"
}

function Get-ClientZips {
    param([string]$Version, [string]$Client)
    @(Get-ChildItem -File $distDir -Filter "*-$Version-$Client.zip" | ForEach-Object FullName)
}

Get-ChildItem -Directory (Join-Path $repoRoot "plugins") | ForEach-Object { New-PluginZips -Plugin $_ }

$version = (Get-Content (Join-Path $repoRoot "plugins\fpre-tools\.claude-plugin\plugin.json") -Raw -Encoding UTF8 | ConvertFrom-Json).version
$agentIcon = Join-Path $repoRoot "docs\assets\fpre-agent-icon.png"
New-ClientPackage -Client "Claude" -Version $version -Files (@(Join-Path $distDir "Anleitung Claude.pdf") + (Get-ClientZips $version "claude"))
New-ClientPackage -Client "ChatGPT" -Version $version -Files (@(Join-Path $distDir "Anleitung ChatGPT.pdf") + (Get-ClientZips $version "chatgpt"))
New-ClientPackage -Client "Copilot" -Version $version -Files (@(Join-Path $distDir "Anleitung Copilot.pdf") + (Get-ClientZips $version "copilot") + $agentIcon)
