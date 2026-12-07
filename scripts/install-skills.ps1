param(
    [string]$Target = "global-agents",
    [string]$Skills = "",
    [switch]$Force,
    [switch]$DryRun
)

$ErrorActionPreference = "Stop"
$scriptPath = Join-Path $PSScriptRoot "install-skills.mjs"
$nodeArgs = @($scriptPath, "--target", $Target)

if ($Skills -ne "") {
    $nodeArgs += @("--skills", $Skills)
}
if ($Force) {
    $nodeArgs += "--force"
}
if ($DryRun) {
    $nodeArgs += "--dry-run"
}

& node @nodeArgs
exit $LASTEXITCODE
