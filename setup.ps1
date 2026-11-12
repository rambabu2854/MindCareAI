$ErrorActionPreference = 'Stop'
& node (Join-Path $PSScriptRoot 'setup.cjs')
if ($LASTEXITCODE -ne 0) { throw 'MindCare setup failed. See the error above.' }
