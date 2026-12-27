#Requires -Version 7.0
param([Parameter(Mandatory)][string]$Destination)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path "$PSScriptRoot/..").Path
if (Test-Path -LiteralPath $Destination) { throw "Choose an empty new SDK directory" }
. "$PSScriptRoot/plugin-signing.ps1"
$signer = Build-PluginSigner
$null = New-Item -ItemType Directory -Path "$Destination/scripts","$Destination/ext/plugin-host","$Destination/sdk"
Copy-Item -LiteralPath "$repo/sdk/README.md","$repo/sdk/MANIFEST.md" -Destination $Destination
Copy-Item -LiteralPath $signer,"$repo/plugin-registry.json" -Destination $Destination
Copy-Item -LiteralPath "$repo/ext/plugin-host/official-keys.json" -Destination "$Destination/ext/plugin-host"
foreach ($crate in Get-ChildItem "$repo/sdk/rust" -Directory) {
  $out = New-Item -ItemType Directory -Path "$Destination/sdk/rust/$($crate.Name)"
  Copy-Item -LiteralPath "$($crate.FullName)/src","$($crate.FullName)/Cargo.toml" -Recurse -Destination $out
}
Copy-Item "$repo/sdk/*.ts","$repo/sdk/manifest.schema.json","$repo/sdk/MANIFEST.md","$repo/sdk/package.json","$repo/sdk/velofiles.ps1","$repo/sdk/template" -Recurse -Destination "$Destination/sdk"
Copy-Item "$PSScriptRoot/plugin-signing.ps1","$PSScriptRoot/plugin-ui.ps1","$PSScriptRoot/publish-plugin-registry.ps1" -Destination "$Destination/scripts"
Get-Content "$repo/nsh.json" -Raw | ConvertFrom-Json | Select-Object id,version,extensions |
  ConvertTo-Json -Depth 8 | Set-Content "$Destination/nsh.json" -Encoding utf8NoBOM
