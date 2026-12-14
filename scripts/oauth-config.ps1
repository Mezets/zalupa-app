# Native-compatible DPAPI storage for the application's OAuth client only (never session tokens).
param([Parameter(Mandatory=$true)][ValidateSet('read','write')][string]$Mode)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Security
$dir = Join-Path ([Environment]::GetFolderPath('ApplicationData')) 'com.zalupamusic.app'
$file = Join-Path $dir 'youtube-oauth-client.dpapi'
$scope = [Security.Cryptography.DataProtectionScope]::CurrentUser
if ($Mode -eq 'read') {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { exit 3 }
    $raw = [Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($file), $null, $scope)
    try { [Console]::Out.Write([Text.Encoding]::UTF8.GetString($raw)) } finally { [Array]::Clear($raw,0,$raw.Length) }
    exit 0
}
$text = [Console]::In.ReadToEnd()
$cfg = $text | ConvertFrom-Json
if ($cfg.client_id -notmatch '^[A-Za-z0-9._-]{1,250}\.apps\.googleusercontent\.com$' -or [string]::IsNullOrWhiteSpace($cfg.client_secret) -or $cfg.client_secret.Length -gt 250) { throw 'Invalid Desktop OAuth client' }
$raw = [Text.Encoding]::UTF8.GetBytes($text)
try { $encrypted = [Security.Cryptography.ProtectedData]::Protect($raw,$null,$scope) } finally { [Array]::Clear($raw,0,$raw.Length) }
[IO.Directory]::CreateDirectory($dir) | Out-Null
$tmp = Join-Path $dir ([Guid]::NewGuid().ToString('N') + '.tmp')
try {
    [IO.File]::WriteAllBytes($tmp,$encrypted)
    if ([IO.File]::Exists($file)) { [IO.File]::Replace($tmp,$file,$null) } else { [IO.File]::Move($tmp,$file) }
} finally { if ([IO.File]::Exists($tmp)) { [IO.File]::Delete($tmp) } }
