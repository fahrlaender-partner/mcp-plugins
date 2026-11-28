# Baut die Plugin-ZIPs für die Verteilung an Kunden nach dist/, für jedes Plugin unter plugins/.
# Der Plugin-Inhalt liegt im ZIP auf oberster Ebene (Manifest im Root), wie ChatGPT und Claude es beim Upload erwarten.
# Ein Plugin ohne Agent-Plugins-Manifest (plugin.json im Plugin-Root) ist nur für Claude gedacht, etwa fpre-artefakte,
# dessen Skills Claude-Artefakte ausliefern. Es erhält nur das Claude-ZIP.
# Microsoft 365 Copilot kennt kein Plugin: je Skill ein ZIP mit SKILL.md im Root, hochgeladen im Copilot-Studio-Agenten
# (Build > Skills > Upload a skill). openai.yaml und SVG sind dort nicht vorgesehen.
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

Get-ChildItem -Directory (Join-Path $repoRoot "plugins") | ForEach-Object { New-PluginZips -Plugin $_ }
