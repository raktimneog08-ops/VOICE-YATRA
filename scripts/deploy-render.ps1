$ErrorActionPreference = 'Stop'

if (-not $env:RENDER_API_KEY) {
  throw 'Set RENDER_API_KEY in this PowerShell session first.'
}
if (-not $env:RENDER_SERVICE_ID) {
  throw 'Set RENDER_SERVICE_ID to the VoiceYatra Render web service ID first.'
}
if (-not (Get-Command render -ErrorAction SilentlyContinue)) {
  throw 'Install and authenticate the Render CLI, then run this command again.'
}

render deploys create $env:RENDER_SERVICE_ID --wait --confirm
if ($LASTEXITCODE -ne 0) {
  throw "Render deploy failed with exit code $LASTEXITCODE."
}
