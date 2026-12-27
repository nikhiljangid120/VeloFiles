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
function Read-Catalog([string]$Dir) {
  $en = Get-Content -LiteralPath "$Dir/locales/en.json" -Raw | ConvertFrom-Json -AsHashtable
  $zh = Get-Content -LiteralPath "$Dir/locales/zh.json" -Raw | ConvertFrom-Json -AsHashtable
  if (Compare-Object @($en.Keys) @($zh.Keys) -CaseSensitive) { throw "Locale key mismatch in $Dir" }
  foreach ($key in $en.Keys) {
    $argsEn = [regex]::Matches($en[$key], '%\{\w+\}').Value | Sort-Object
    $argsZh = [regex]::Matches($zh[$key], '%\{\w+\}').Value | Sort-Object
    if (($argsEn -join ',') -cne ($argsZh -join ',')) { throw "Placeholder mismatch in $Dir ($key)" }
  }
  return $en
}
$map = Join-Path $repo '.nsh/out/bundle.js.map'
if (Test-Path -LiteralPath $map) {
  $sources = (Get-Content -LiteralPath $map -Raw | ConvertFrom-Json -AsHashtable).sources
  foreach ($source in $sources) {
    $path = $source.Replace('\', '/')
    if ($path -match '(^|/)plugins/([^/]+/ui|rules)/|(^|/)tests/fixtures/') {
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
if (!(Test-Path $plugins)) { Write-Host "Verified host dependencies without plugins."; return }
$common = @{}
foreach ($match in [regex]::Matches((Get-Content "$repo/sdk/messages.ts" -Raw), '(?m)^\s*"([^"]+)":')) {
  $common[$match.Groups[1].Value] = $true
}
$dirs = @(Get-ChildItem "$plugins/*/ui" -Directory) + @(Get-ChildItem $plugins -Directory |
  Where-Object { Test-Path "$($_.FullName)/locales" })
foreach ($dir in $dirs) {
  $catalog = @{}
  if (Test-Path "$dir/locales") { $catalog = Read-Catalog $dir.FullName }
  $project = "$($dir.Parent.FullName)/project.json"
  $allowed = @($dir.FullName, (Join-Path $repo sdk))
  if (Test-Path $project) {
    foreach ($library in (Get-Content $project -Raw | ConvertFrom-Json).libraries) {
      if ($library -cnotmatch '^[a-z0-9-]+$') { throw 'Invalid shared library name' }
      $allowed += "$plugins\$library"
      if (Test-Path "$plugins/$library/locales") {
        foreach ($key in (Read-Catalog "$plugins/$library").Keys) { $catalog[$key] = $true }
      }
    }
  }
  foreach ($file in Get-ChildItem $dir.FullName -Recurse -File -Include *.ts,*.tsx -Exclude *.d.ts | Where-Object { $_.FullName -notmatch '[\\/]\.nsh[\\/]' }) {
    Assert-Imports $file @($src)
    $code = Get-Content $file.FullName -Raw
    foreach ($match in [regex]::Matches($code, '(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)["''](?<rel>\.[^"'']+)["'']')) {
      $resolved = [IO.Path]::GetFullPath($match.Groups['rel'].Value, $file.DirectoryName)
      if (!($allowed | Where-Object { $resolved -eq $_ -or $resolved.StartsWith([IO.Path]::GetFullPath($_) + '\', [StringComparison]::OrdinalIgnoreCase) })) {
        throw "Undeclared project dependency in $file ($resolved)"
      }
    }
    Assert-SdkImports $file
    $text = Get-Content -LiteralPath $file.FullName -Raw
    foreach ($match in [regex]::Matches($text, '\bt\("([^"]+)"')) {
      $key = $match.Groups[1].Value
      if ($catalog.Contains($key) -or $common.Contains($key)) { continue }
      throw "Missing translation for $key in $file"
    }
  }
}
Write-Host "Verified extension dependencies and locale keys in $($dirs.Count) modules."
