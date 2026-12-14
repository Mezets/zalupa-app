param([ValidateSet('Check','Release')][string]$Mode = 'Check')
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Split-Path -Parent $PSScriptRoot)).TrimEnd('\') + '\'
function Get-ProjectPlayers {
    Get-Process -Name 'zalupamusic' -ErrorAction SilentlyContinue | Where-Object {
        try { $_.Path -and $_.Path.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) } catch { $false }
    }
}
$players = @(Get-ProjectPlayers)
if ($players.Count -eq 0) { Write-Host 'Процесс ZalupaMusic из этой папки не запущен.'; exit 0 }
Write-Host 'ZalupaMusic из этой папки ещё работает:' -ForegroundColor Yellow
$players | ForEach-Object { Write-Host ('  PID {0}: {1}' -f $_.Id, $_.Path) }
Write-Host 'Выберите «Выход» в меню значка ZalupaMusic в трее. Крестик может лишь скрыть окно.'
if ($Mode -eq 'Check') { exit 2 }
$answer = Read-Host 'После полного выхода нажмите Enter. Для принудительного завершения (возможна потеря несохранённых данных) введите STOP'
$remaining = @(Get-ProjectPlayers)
if ($answer -ceq 'STOP') {
    foreach ($p in $remaining) {
        try {
            # Keep the process object/handle; never target another app by a name or PID alone.
            if ($p.Path -and $p.Path.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) {
                Stop-Process -InputObject $p -ErrorAction Stop
                [void]$p.WaitForExit(5000)
            }
        } catch { Write-Warning $_.Exception.Message }
    }
}
if (@(Get-ProjectPlayers).Count -gt 0) { Write-Warning 'Приложение ещё запущено.'; exit 2 }
Write-Host 'Процессы ZalupaMusic из этой папки завершены.'
exit 0
