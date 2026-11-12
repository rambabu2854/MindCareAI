$ErrorActionPreference = 'Stop'
& node (Join-Path $PSScriptRoot 'run.cjs')
if ($LASTEXITCODE -ne 0) { throw 'MindCare run failed. See the error above.' }
