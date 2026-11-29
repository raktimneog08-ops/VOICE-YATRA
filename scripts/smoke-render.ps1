param(
  [Parameter(Mandatory = $true)]
  [string]$BaseUrl
)

$ErrorActionPreference = 'Stop'
$uri = [Uri]$BaseUrl
if ($uri.Scheme -ne 'https') {
  throw 'Use the HTTPS service URL for the microphone permission check.'
}

$healthClock = [System.Diagnostics.Stopwatch]::StartNew()
$health = Invoke-RestMethod -Uri "$($uri.AbsoluteUri.TrimEnd('/'))/api/health" -Method Get
$healthClock.Stop()
if (-not $health.ok) {
  throw 'GET /api/health did not report ok=true.'
}
$version = Invoke-RestMethod -Uri "$($uri.AbsoluteUri.TrimEnd('/'))/api/version" -Method Get
if ($version.mode -ne 'production' -or -not $version.version -or -not $version.commit) {
  throw 'GET /api/version did not return a production build identity.'
}

Write-Host "Health: ok"
Write-Host "First /api/health response: $([Math]::Round($healthClock.Elapsed.TotalSeconds, 2)) seconds"
Write-Host "Build: v$($version.version) · $($version.commit) · $($version.builtAt)"
Write-Host "Opening $($uri.AbsoluteUri.TrimEnd('/'))/preflight"
Start-Process "$($uri.AbsoluteUri.TrimEnd('/'))/preflight"
