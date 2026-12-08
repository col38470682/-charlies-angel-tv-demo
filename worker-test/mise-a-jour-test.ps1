$ErrorActionPreference = 'Stop'

Push-Location -LiteralPath $PSScriptRoot
try {
    $config = Get-Content -LiteralPath 'wrangler.toml' -Raw
    if ($config -notmatch '(?m)^name\s*=\s*"charlies-angel-tv-test"\s*$' -or
        $config -notmatch '(?m)^database_name\s*=\s*"charlies-angel-tv-test-db"\s*$') {
        throw 'Ce script attend la configuration du Worker et de la base de test.'
    }
    if (-not (Test-Path -LiteralPath 'dist/server/index.js' -PathType Leaf)) {
        $npm = (Get-Command npm.cmd -ErrorAction Stop).Source
        $node = (Get-Command node.exe -ErrorAction Stop).Source
        & $npm ci
        if ($LASTEXITCODE -ne 0) { throw 'Installation des dépendances échouée.' }
        & $node '.\worker\build.mjs'
        if ($LASTEXITCODE -ne 0) { throw 'Compilation du Worker de test échouée.' }
    }
    $requiredFiles = @('dist/server/index.js', 'drizzle/0061_message_capture_preferences.sql', 'drizzle/0062_account_pages.sql', 'drizzle/0063_message_replies.sql', 'drizzle/0064_live_heart_totals.sql', 'drizzle/0065_live_session_activity.sql', 'drizzle/0066_live_capacity.sql', 'drizzle/0067_disappearing_messages.sql', 'drizzle/0068_multicamera_studio.sql')
    foreach ($path in $requiredFiles) {
        if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Fichier manquant : $path" }
    }
    $npx = (Get-Command npx.cmd -ErrorAction Stop).Source

    & $npx wrangler d1 migrations apply charlies-angel-tv-test-db --remote --config wrangler.toml
    if ($LASTEXITCODE -ne 0) { throw 'La migration D1 a échoué. Déploiement annulé.' }

    & $npx wrangler deploy --keep-vars --config wrangler.toml
    if ($LASTEXITCODE -ne 0) { throw 'Le déploiement du Worker de test a échoué.' }
    Write-Host 'Mise a jour test publiee - Fermeture v2.'
}
finally {
    Pop-Location
}
