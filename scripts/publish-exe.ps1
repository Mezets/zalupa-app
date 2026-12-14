param([Parameter(Mandatory=$true)][string]$Source)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root 'dist'
$stage = Join-Path ([IO.Path]::GetTempPath()) ('zm-build-' + [Guid]::NewGuid().ToString('N'))
function Retry-File([scriptblock]$Operation) {
    for ($i = 0; $i -lt 6; $i++) {
        try { & $Operation; return } catch {
            if ($i -eq 5) { throw }
            Start-Sleep -Milliseconds 500
        }
    }
}
try {
    if (-not (Test-Path -LiteralPath $Source -PathType Leaf)) { throw 'Скомпилированный EXE не найден.' }
    New-Item -ItemType Directory -Path $stage | Out-Null
    $exe = Join-Path $stage 'ZalupaMusic.exe'
    $zip = Join-Path $stage 'ZalupaMusic.zip'
    Retry-File { Copy-Item -LiteralPath $Source -Destination $exe -Force -ErrorAction Stop }
    Retry-File { Compress-Archive -LiteralPath $exe -DestinationPath $zip -Force -ErrorAction Stop }
    New-Item -ItemType Directory -Path $dist -Force | Out-Null
    # Do not archive the EXE in dist: it might be launched or scanned immediately after publishing.
    Retry-File { Copy-Item -LiteralPath $exe -Destination (Join-Path $dist 'ZalupaMusic.exe') -Force -ErrorAction Stop }
    Retry-File { Copy-Item -LiteralPath $zip -Destination (Join-Path $dist 'ZalupaMusic.zip') -Force -ErrorAction Stop }
    Write-Host 'EXE и ZIP сохранены. Остальные файлы dist не изменены.'
} catch {
    Write-Host ('Не удалось сохранить результат: ' + $_.Exception.Message) -ForegroundColor Red
    Write-Host 'Закройте приложение через трей и программы, использующие файлы dist, затем повторите сборку.'
    exit 1
} finally {
    if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
}
exit 0
