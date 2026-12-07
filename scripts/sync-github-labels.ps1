param(
    [string]$Repo = "",
    [string]$LabelsFile = "",
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$scriptPath = Join-Path $PSScriptRoot "sync-github-labels.mjs"
$nodeArgs = @($scriptPath)

if ($Repo -ne "") {
    $nodeArgs += @("--repo", $Repo)
}
if ($LabelsFile -ne "") {
    $nodeArgs += @("--labels-file", $LabelsFile)
}
if ($DryRun) {
    $nodeArgs += "--dry-run"
}

& node @nodeArgs
exit $LASTEXITCODE
