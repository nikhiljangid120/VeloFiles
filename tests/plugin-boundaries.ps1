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
    if ($path -notmatch '^(?:\.\.?/|nsh(?:/base|/i18n)?$)') {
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
function Add-Keys($Tree, [string]$Prefix, $Index) {
  foreach ($key in $Tree.Keys) {
    $path = $Prefix + $key
    if ($Tree[$key] -is [System.Collections.IDictionary]) { Add-Keys $Tree[$key] "$path." $Index }
    else { $Index[$path] = $true }
  }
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
$common = @{}
Add-Keys (Get-Content "$repo/locales/en.json" -Raw | ConvertFrom-Json -AsHashtable) '' $common
$rules = Read-Catalog "$plugins/rules"
$dirs = @(Get-Item "$plugins/rules") + @(Get-ChildItem "$plugins/*/ui" -Directory)
foreach ($dir in $dirs) {
  $catalog = @{}
  if (Test-Path "$dir/locales") { $catalog = Read-Catalog $dir.FullName }
  $sharesRules = $dir.Name -eq 'rules' -or ($dir.Parent.Name -in 'smart-organize','smart-collections')
  foreach ($file in Get-ChildItem $dir.FullName -Recurse -File -Include *.ts,*.tsx -Exclude *.d.ts | Where-Object { $_.FullName -notmatch '[\\/]\.nsh[\\/]' }) {
    Assert-Imports $file @($src)
    Assert-SdkImports $file
    $text = Get-Content -LiteralPath $file.FullName -Raw
    foreach ($match in [regex]::Matches($text, '\bt\("([^"]+)"')) {
      $key = $match.Groups[1].Value
      if ($catalog.Contains($key) -or $common.Contains($key) -or ($sharesRules -and $rules.Contains($key))) { continue }
      throw "Missing translation for $key in $file"
    }
  }
}
Write-Host "Verified extension dependencies and locale keys in $($dirs.Count) modules."
