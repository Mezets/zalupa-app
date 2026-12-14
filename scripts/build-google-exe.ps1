# Local developer helper. Reads an official Desktop OAuth JSON downloaded from Google.
# Does not copy or print credentials. Do not commit the downloaded JSON.
param([Parameter(Mandatory=$true)][string]$OAuthJson)
$ErrorActionPreference = 'Stop'
$path = (Resolve-Path -LiteralPath $OAuthJson).Path
$config = Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
$id = [string]$config.installed.client_id
$secret = [string]$config.installed.client_secret
if ($id -notmatch '^[A-Za-z0-9._-]{1,250}\.apps\.googleusercontent\.com$' -or [string]::IsNullOrWhiteSpace($secret) -or $secret.Length -gt 250) {
    throw 'Expected a Google OAuth Desktop app JSON with installed.client_id and installed.client_secret. Do not use a Web client.'
}
$oldId = $env:ZM_YOUTUBE_DESKTOP_CLIENT_ID
$oldSecret = $env:ZM_YOUTUBE_DESKTOP_CLIENT_SECRET
try {
    $env:ZM_YOUTUBE_DESKTOP_CLIENT_ID = $id
    $env:ZM_YOUTUBE_DESKTOP_CLIENT_SECRET = $secret
    & (Join-Path $PSScriptRoot '..\build-exe.bat')
    if ($LASTEXITCODE -ne 0) { throw 'Windows build failed.' }
} finally {
    $env:ZM_YOUTUBE_DESKTOP_CLIENT_ID = $oldId
    $env:ZM_YOUTUBE_DESKTOP_CLIENT_SECRET = $oldSecret
}
