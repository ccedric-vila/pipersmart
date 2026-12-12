param(
    [string]$OutputPath
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$envFiles = @(
    (Join-Path $repoRoot 'backend/config/.env'),
    (Join-Path $repoRoot 'backend-web/config/.env')
)

function Read-DbUri([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) {
        return $null
    }

    foreach ($line in Get-Content -LiteralPath $Path) {
        if ($line -match '^\s*(?:export\s+)?DB_URI\s*=\s*(.*?)\s*$') {
            $value = $Matches[1]
            if ($value.Length -ge 2 -and
                (($value.StartsWith('"') -and $value.EndsWith('"')) -or
                 ($value.StartsWith("'") -and $value.EndsWith("'")))) {
                $value = $value.Substring(1, $value.Length - 2)
            }
            return $value
        }
    }

    return $null
}

$configuredUris = @(
    foreach ($envFile in $envFiles) {
        $uri = Read-DbUri $envFile
        if ($uri) {
            [PSCustomObject]@{ Path = $envFile; Uri = $uri }
        }
    }
)

if ($configuredUris.Count -eq 0) {
    throw 'DB_URI was not found in backend/config/.env or backend-web/config/.env.'
}

$dbUri = $configuredUris[0].Uri
foreach ($configured in ($configuredUris | Select-Object -Skip 1)) {
    if ($configured.Uri -cne $dbUri) {
        throw 'The two backend DB_URI values differ. Confirm which database to export, then align the configuration or run a targeted dump.'
    }
}

$mongodump = Get-Command 'mongodump' -ErrorAction SilentlyContinue
if (-not $mongodump) {
    throw 'mongodump was not found. Install MongoDB Database Tools and ensure mongodump is on PATH.'
}

if (-not $OutputPath) {
    $timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $OutputPath = Join-Path $repoRoot "backups/pipersmart-$timestamp.archive.gz"
} elseif (-not [IO.Path]::IsPathRooted($OutputPath)) {
    $OutputPath = Join-Path $repoRoot $OutputPath
}

$outputDirectory = Split-Path -Parent $OutputPath
New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null

try {
    & $mongodump.Source "--uri=$dbUri" "--archive=$OutputPath" --gzip
    if ($LASTEXITCODE -ne 0) {
        throw "mongodump failed with exit code $LASTEXITCODE."
    }
} finally {
    $dbUri = $null
    $configuredUris = $null
}

Write-Host "MongoDB archive created: $OutputPath"
Write-Host 'Keep this backup private; it may contain personal data and credentials.'