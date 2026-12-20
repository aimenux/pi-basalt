$ErrorActionPreference = 'Stop'

if (-not $IsWindows -and $PSVersionTable.PSEdition -eq 'Core') {
    throw 'This script must run on Windows.'
}

Set-Location (Split-Path -Parent $PSScriptRoot)

npm ci

if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
}

npm run package

exit $LASTEXITCODE
