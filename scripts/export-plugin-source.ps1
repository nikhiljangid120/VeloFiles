#Requires -Version 7.0
param([Parameter(Mandatory)][ValidatePattern('^[a-z0-9-]+$')][string]$Name,
      [Parameter(Mandatory)][string]$Destination)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path "$PSScriptRoot/..").Path
$project = "$repo/plugins/$Name"
if (!(Test-Path "$project/plugin.json")) { throw "Unknown plugin $Name" }
if (Test-Path $Destination) { throw 'Choose a new directory' }
$null = New-Item -ItemType Directory -Path $Destination
$target = (Resolve-Path $Destination).Path
$folders = @('sdk',"plugins/$Name")
if (Test-Path "$project/project.json") {
  foreach ($lib in (Get-Content "$project/project.json" -Raw | ConvertFrom-Json).libraries) {
    if ($lib -cnotmatch '^[a-z0-9-]+$' -or (Test-Path "$repo/plugins/$lib/plugin.json")) { throw 'Invalid library dependency' }
    $folders += "plugins/$lib"
  }
}
foreach ($folder in $folders) {
  & robocopy "$repo/$folder" "$target/$folder" /E /XD target .nsh .git dist /XF *.secret /NFL /NDL /NJH /NJS /NP
  if ($LASTEXITCODE -ge 8) { throw "Cannot copy $folder" }
}
$ui = "$target/plugins/$Name/ui"
if ((Test-Path "$ui/Extension.tsx") -and !(Test-Path "$ui/tsconfig.json")) {
  '{"extends":"./.nsh/tsconfig.json","include":["**/*.ts","**/*.tsx"]}' |
    Set-Content "$ui/tsconfig.json" -Encoding utf8NoBOM
}
$global:LASTEXITCODE = 0
