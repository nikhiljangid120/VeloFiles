#Requires -Version 7.0
# Keep signed modules out of the production app graph and check bundled translations.
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path "$PSScriptRoot/..").Path
$plugins = Join-Path $repo 'plugins'
$src = Join-Path $repo 'src'
function Assert-Imports([IO.FileInfo]$File, [string[]]$Roots) {
  $code = Get-Content -LiteralPath $File.FullName -Raw
  $pattern = '(?m)(?<!["''])(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["''](?<path>\.[^"'']+)["'']'
  foreach ($match in [regex]::Matches($code, $pattern)) {
    $path = [IO.Path]::GetFullPath($match.Groups['path'].Value, $File.DirectoryName)
    foreach ($root in $Roots) {
      if ($path.StartsWith($root + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
        throw "Disallowed dependency in $File ($path)"
      }
    }
  }
}
function Assert-SdkImports([IO.FileInfo]$File) {
  $code = Get-Content -LiteralPath $File.FullName -Raw
  if ($code -match '\bdeclare\s+module\b') { throw "Module augmentation in $File" }
  $pattern = '(?m)(?<!["''])(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["''](?<path>[@a-zA-Z0-9_.:/~-]+)["'']'
  foreach ($match in [regex]::Matches($code, $pattern)) {
    $path = $match.Groups['path'].Value
    if ($path -notmatch '^(?:\.\.?/|nsh(?:/base)?$)') {
      throw "Unsupported SDK dependency in $File ($path)"
    }
  }
}
$map = Join-Path $repo '.nsh/out/bundle.js.map'
if (Test-Path -LiteralPath $map) {
  $sources = (Get-Content -LiteralPath $map -Raw | ConvertFrom-Json -AsHashtable).sources
  foreach ($source in $sources) {
    $path = $source.Replace('\', '/')
    if ($path -match '(^|/)(plugins/[^/]+/ui|shared/rules)/|(^|/)tests/fixtures/') {
      throw "Production app contains a plugin or test module ($source)"
    }
  }
}

foreach ($file in Get-ChildItem "$repo/sdk/*.ts" -File) {
  Assert-Imports $file @($plugins, $src)
  Assert-SdkImports $file
}
Assert-Imports (Get-Item "$repo/App.tsx") @($plugins)
foreach ($file in Get-ChildItem $src -Recurse -File -Include *.ts,*.tsx -Exclude *.test.ts,*.test.tsx) {
  Assert-Imports $file @($plugins)
}
Write-Host "Verified host and SDK dependencies."
