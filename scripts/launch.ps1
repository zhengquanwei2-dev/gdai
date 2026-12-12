param([switch]$NoBrowser)
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$port = if ($env:PORT) { [int]$env:PORT } else { 4173 }
$previewPort = if ($env:MOSHU_PREVIEW_PORT) { [int]$env:MOSHU_PREVIEW_PORT } else { $port + 1 }
$origin = "http://127.0.0.1:$port"

function Test-Studio {
    $response = $null
    $reader = $null
    try {
        $request = [Net.HttpWebRequest]::Create("$origin/api/health")
        $request.Proxy = $null
        $request.Timeout = 2000
        $request.ReadWriteTimeout = 2000
        $response = $request.GetResponse()
        $reader = [IO.StreamReader]::new($response.GetResponseStream())
        $data = $reader.ReadToEnd() | ConvertFrom-Json
        return ($data.ok -eq $true)
    } catch {
        return $false
    } finally {
        if ($reader) { $reader.Dispose() }
        if ($response) { $response.Close() }
    }
}

function Open-Studio {
    Write-Host "果冻AI is ready at $origin/"
    if (-not $NoBrowser) { Start-Process -FilePath "$origin/" }
}

function Test-Listening([int]$PortNumber) {
    $tcp = [Net.Sockets.TcpClient]::new()
    try {
        $attempt = $tcp.ConnectAsync('127.0.0.1', $PortNumber)
        return ($attempt.Wait(500) -and $tcp.Connected)
    } catch {
        return $false
    } finally { $tcp.Dispose() }
}

function Find-Node {
    $command = Get-Command node.exe -ErrorAction SilentlyContinue
    $paths = @()
    if ($env:MOSHU_NODE) { $paths += $env:MOSHU_NODE }
    if ($command) { $paths += $command.Source }
    $paths += (Join-Path $env:ProgramFiles 'nodejs/node.exe')
    $paths += (Join-Path $env:LOCALAPPDATA 'Programs/CodeArts/resources/bin/runtimes/node/node.exe')
    foreach ($candidate in $paths) {
        if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) { continue }
        $versionString = (& $candidate --version).TrimStart('v').Split('-')[0]
        if ($LASTEXITCODE -eq 0 -and [version]$versionString -ge [version]'22.13.0') {
            return (Resolve-Path -LiteralPath $candidate).Path
        }
    }
    throw 'Install Node.js 22.13 or later with npm, or set MOSHU_NODE to its full executable path.'
}

function Install-Dependencies([string]$Folder, [switch]$IgnoreScripts, [switch]$IncludeDevelopment) {
    Push-Location -LiteralPath $Folder
    try {
        $dependencyScope = if ($IncludeDevelopment) { 'include-dev' } else { 'runtime' }
        @'
const fs = require('node:fs');
const lock = require('./package-lock.json').packages;
const pkg = require('./package.json');
const dependencies = Object.keys({ ...pkg.dependencies, ...(process.argv[2] === 'include-dev' ? pkg.devDependencies : {}) });
for (const name of dependencies) {
    const location = 'node_modules/' + name;
    try {
        const installed = JSON.parse(fs.readFileSync(location + '/package.json', 'utf8'));
        if (installed.version !== lock[location]?.version) process.exit(1);
    } catch { process.exit(1); }
}
'@ | & $node - $dependencyScope
        if ($LASTEXITCODE -ne 0) {
            Write-Host "Installing dependencies in $Folder ..."
            $npm = Join-Path (Split-Path $node) 'npm.cmd'
            if (-not (Test-Path -LiteralPath $npm)) { $npm = (Get-Command npm.cmd -ErrorAction Stop).Source }
            $installArgs = @('ci', '--no-audit', '--no-fund')
            if ($IgnoreScripts) { $installArgs += '--ignore-scripts' }
            if ($IncludeDevelopment) { $installArgs += '--include=dev' }
            & $npm @installArgs
            if ($LASTEXITCODE -ne 0) { throw "npm ci failed in $Folder." }
        }
    } finally { Pop-Location }
}

if ($port -lt 1 -or $port -gt 65535 -or $previewPort -lt 1 -or $previewPort -gt 65535 -or $port -eq $previewPort) {
    throw 'PORT and MOSHU_PREVIEW_PORT must be two distinct valid TCP ports.'
}
if (Test-Studio) { Open-Studio; exit 0 }

$mutex = [Threading.Mutex]::new($false, "Local\MoshuStudioLauncher-$port")
$owned = $false
try {
    try { $owned = $mutex.WaitOne([TimeSpan]::FromMinutes(10)) }
    catch [Threading.AbandonedMutexException] { $owned = $true }
    if (-not $owned) { throw 'Another launcher is still preparing Moshu Studio.' }
    if (Test-Studio) { Open-Studio; exit 0 }
    foreach ($number in @($port,$previewPort)) {
        if (Test-Listening $number) { throw "Local port $number is already in use. Configure a free PORT and MOSHU_PREVIEW_PORT." }
    }
    $node = Find-Node
    $env:Path = (Split-Path $node) + ';' + $env:Path
    $env:MOSHU_NODE = $node
    foreach ($subdir in @('.', 'integrations/images', 'integrations/coding')) { Install-Dependencies (Join-Path $repo $subdir) }
    Install-Dependencies (Join-Path $repo 'integrations/coding-runtime') -IgnoreScripts

    # The browser must never receive half of the new application after a fresh
    # checkout. Built release artifacts are normally included; build only when
    # the application entry is absent, using the lockfile's development tools.
    if (-not (Test-Path -LiteralPath (Join-Path $repo 'public/v2/index.html') -PathType Leaf)) {
        Install-Dependencies $repo -IncludeDevelopment
        $npm = Join-Path (Split-Path $node) 'npm.cmd'
        if (-not (Test-Path -LiteralPath $npm)) { $npm = (Get-Command npm.cmd -ErrorAction Stop).Source }
        Push-Location -LiteralPath $repo
        try {
            & $npm run build:v2
            if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed. Check the output above before starting.' }
        } finally { Pop-Location }
    }

    $data = if ($env:MOSHU_DATA) { $env:MOSHU_DATA } else { Join-Path $env:LOCALAPPDATA 'MoshuStudio' }
    $logDir = Join-Path $data 'logs'
    New-Item -ItemType Directory -Force -Path $logDir | Out-Null
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss-fff'
    $log = Join-Path $logDir "studio-$port-$stamp.log"
    $errorLog = Join-Path $logDir "studio-$port-$stamp.err.log"
    $entry = Join-Path $repo 'server/main.mjs'
    $process = Start-Process -FilePath $node -ArgumentList ('"' + $entry + '"') -WorkingDirectory $repo -WindowStyle Hidden -RedirectStandardOutput $log -RedirectStandardError $errorLog -PassThru
    Write-Host "Starting Moshu Studio (PID $($process.Id)). Logs: $logDir"
    $until = [DateTime]::UtcNow.AddSeconds(45)
    do {
        if ($process.HasExited) { throw "Studio exited with code $($process.ExitCode). See $errorLog" }
        if (Test-Studio) { Open-Studio; exit 0 }
        Start-Sleep -Milliseconds 350
    } while ([DateTime]::UtcNow -lt $until)
    throw "Studio is taking longer to start. See $errorLog and $log, then run the launcher again."
} finally {
    if ($owned) { $mutex.ReleaseMutex() }
    $mutex.Dispose()
}

