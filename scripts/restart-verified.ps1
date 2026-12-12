param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$taskEntry = Join-Path $taskRoot 'server/main.mjs'
$taskPort = if ($env:PORT) { [int]$env:PORT } else { 4173 }
$taskBase = "http://127.0.0.1:$taskPort"
try {
    $taskListener = Get-NetTCPConnection -LocalPort $taskPort -State Listen -ErrorAction SilentlyContinue
    if ($taskListener) {
        $taskPids = @($taskListener | Select-Object -ExpandProperty OwningProcess -Unique)
        if ($taskPids.Count -ne 1) { throw 'More than one process owns the port. Nothing was stopped.' }
        $taskProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$($taskPids[0])"
        if (-not $taskProcess.CommandLine.Replace('/', '\').Contains($taskEntry.Replace('/', '\'))) { throw 'This port does not belong to this Moshu installation. Nothing was stopped.' }
        $taskState = Invoke-RestMethod "$taskBase/api/tasks?state=active" -TimeoutSec 10
        if ($taskState.tasks.Count -gt 0 -or $taskState.scheduler.running -gt 0 -or $taskState.scheduler.queued -gt 0) { throw 'Tasks are still running. Wait for them to finish, then restart.' }
        Stop-Process -Id $taskPids[0]
        Wait-Process -Id $taskPids[0] -Timeout 10 -ErrorAction SilentlyContinue
    }
    & (Join-Path $PSScriptRoot 'launch.ps1') -NoBrowser:$NoBrowser
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
