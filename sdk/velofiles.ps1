#Requires -Version 7.0
[CmdletBinding()]
param(
  [Parameter(Mandatory,Position=0)][ValidateSet('create','check','build','pack','publish','dev')][string]$Command,
  [Parameter(Mandatory,Position=1)][string]$Directory,
  [ValidatePattern('^[a-z0-9]+(-[a-z0-9]+)*$')][string]$Name,
  [ValidateSet('x64','arm64')][string]$Arch = 'x64',
  [ValidatePattern('^[a-z0-9]+(-[a-z0-9]+)*$')][string]$Namespace = 'official',
  [string]$KeyFile, [string]$UiKey, [string]$Certificate
)
$ErrorActionPreference = 'Stop'
$kit = (Resolve-Path "$PSScriptRoot/..").Path
$app = Get-Content "$kit/nsh.json" -Raw | ConvertFrom-Json
$registry = Get-Content "$kit/plugin-registry.json" -Raw | ConvertFrom-Json
$dir = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Directory)
function Save-Json($Object, $Path) {
  ConvertTo-Json -InputObject $Object -Depth 25 | Set-Content -LiteralPath $Path -Encoding utf8NoBOM
}
function Invoke-Tool {
  $tool, $options = $args
  & $tool @options
  if ($LASTEXITCODE) { throw "$tool failed during $Command" }
}
if ($Command -eq 'create') {
  if (!$Name -or $Name -cne $Name.ToLowerInvariant() -or $Name.Length -gt 48) { throw 'Pass -Name with a short lowercase slug.' }
  if (Test-Path -LiteralPath $dir) { throw "Destination already exists: $dir" }
  $null = New-Item -ItemType Directory -Path "$dir/ui/sdk","$dir/ui/messages","$dir/src"
  Copy-Item "$PSScriptRoot/*.ts" -Destination "$dir/ui/sdk"
  $id = "$Namespace.$Name"
  $author = if ($Namespace -ceq 'official') { 'VeloFiles Official' } else { $Namespace }
  $template = "$PSScriptRoot/template"
  foreach ($path in 'ui/Extension.tsx','ui/messages/en.json','ui/messages/zh.json','Cargo.toml','src/main.rs','.gitignore') {
    (Get-Content -LiteralPath "$template/$path.in" -Raw).Replace('__NAME__',$Name).Replace('__NAMESPACE__',$Namespace) |
      Set-Content -LiteralPath "$dir/$path" -NoNewline -Encoding utf8NoBOM
  }
  Save-Json @{'extends'='./.nsh/tsconfig.json';include=@('**/*.ts','**/*.tsx')} "$dir/ui/tsconfig.json"
  Save-Json @{name=$Name;id="$($app.id).$id";entry='Extension.tsx'} "$dir/ui/nsh.json"
  Save-Json ([ordered]@{
    schemaVersion=1;id=$id;name=$Name;version='1.0.0';author=$author
    description='Count words locally';descriptionZh='本地字数统计';category='files';icon='list'
    official=($Namespace -ceq 'official');minAppVersion=$app.version;runtime='sidecar';sandbox='rpc-v1'
    entry="velofiles-$Name.exe";permissions=@()
    ui=@{runtime='nsh-extension';entry='ui.nshpkg';api=$app.extensions.api;build=1}
    contributes=@{rpc=@('count');settings=@(@{key='prefix';type='string';title='Prefix';titleZh='前缀';default='Σ'})}
  }) "$dir/plugin.json"
  return
}
$manifest = "$dir/plugin.json"
if (!(Get-Content -LiteralPath $manifest -Raw | Test-Json -SchemaFile "$PSScriptRoot/manifest.schema.json")) { throw 'Invalid plugin manifest' }
$m = Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json -AsHashtable
if ($m.id -cnotmatch '^[a-z0-9]+(-[a-z0-9]+)*\.[a-z0-9]+(-[a-z0-9]+)*$' -or $m.version -cnotmatch '^\d+\.\d+\.\d+$') {
  throw 'Invalid plugin ID or version'
}
$namespace, $slug = $m.id.Split('.')
$publisher = if ($namespace -ceq 'official') { $registry } else { $registry.publishers | Where-Object namespace -CEQ $namespace }
if (($m.official -eq $true) -ne ($namespace -ceq 'official')) { throw 'Publisher namespace mismatch' }
if (!$publisher -and $Command -in 'pack','dev','publish') { throw 'Publisher not pinned by this host' }
$native = $m.runtime -eq 'sidecar'
if ($native -and $m.entry -cnotmatch '^[a-zA-Z0-9_-]+\.exe$') { throw 'Expected a single executable name' }
$signer = "$kit/sign_plugin.exe"
$platform = "windows-$Arch"
$target = if ($Arch -eq 'arm64') { 'aarch64-pc-windows-msvc' } else { 'x86_64-pc-windows-msvc' }
$dist = "$dir/dist"
$null = New-Item -ItemType Directory -Path $dist -Force
if ($Command -in 'check','dev','build') {
  Push-Location "$dir/ui"
  try { Invoke-Tool nsh @('check','Extension.tsx') } finally { Pop-Location }
  if ($native) {
    $cargo = @('--manifest-path',"$dir/Cargo.toml")
    if (!(Test-Path "$dir/Cargo.lock")) { Invoke-Tool cargo (@('generate-lockfile') + $cargo) }
    Invoke-Tool cargo (@('test','--locked') + $cargo)
    if ($Command -ne 'check') {
      Invoke-Tool cargo (@('build','--locked','--release','--target',$target,'--target-dir',"$dir/target") + $cargo)
    }
  }
  if ($Command -ne 'dev') { return }
}
if ($Command -in 'pack','dev') {
  if (!$KeyFile -or !$UiKey -or !$Certificate) { throw 'Signing requires -KeyFile, -UiKey and -Certificate.' }
  . "$kit/scripts/plugin-ui.ps1"
  . "$kit/scripts/plugin-signing.ps1"
  $stage = Join-Path "$dir/target" ([guid]::NewGuid().ToString('N'))
  $null = New-Item -ItemType Directory -Path $stage
  Copy-Item -LiteralPath $manifest -Destination $stage
  if ($native) { Copy-Item -LiteralPath "$dir/target/$target/release/$($m.entry)" -Destination $stage }
  New-PluginUiPackage $dir "$stage/ui.nshpkg" $UiKey $Certificate
  $seed = Read-PluginSigningSeed (Resolve-Path -LiteralPath $KeyFile).Path
  $publicKey = Get-PluginPublicKey $signer $seed
  if ($namespace -ceq 'official') { Assert-OfficialPluginKey $publicKey }
  elseif ($publicKey -cnotin $publisher.keys) { throw 'Key not pinned for this publisher' }
  $seed | & $signer --stdin $stage
  if ($LASTEXITCODE) { throw 'Could not sign archive' }
  $archive = "$stage.vfplugin"
  [IO.Compression.ZipFile]::CreateFromDirectory($stage,$archive)
  Invoke-Tool $signer @('--verify',$archive,$manifest)
  Copy-Item -LiteralPath $archive -Destination "$dist/$($m.id)-$platform.vfplugin" -Force
  return
}
# Produce a local registry slice. No credentials, git push or upload here.
$m.packages = @{}
foreach ($p in 'windows-x64','windows-arm64') {
  $asset = "$($m.id)-$p.vfplugin"
  Invoke-Tool $signer @('--verify',"$dist/$asset",$manifest)
  $m.packages[$p] = @{
    assetName=$asset; sha256=(Get-FileHash -LiteralPath "$dist/$asset").Hash.ToLowerInvariant()
    size=(Get-Item -LiteralPath "$dist/$asset").Length
    url="https://github.com/$($publisher.repository)/releases/download/plugin-$slug-v$($m.version)/$asset"
  }
}
$m.actionsCount = @($m.contributes.actions | Where-Object { $_ }).Count
$m.previewersCount = @($m.contributes.previewers | Where-Object { $_ }).Count
$m.extensions = @($m.contributes.previewers.extensions | Where-Object { $_ } | Sort-Object -Unique)
$m.Remove('contributes')
$m.Remove('entry')
Save-Json @{schemaVersion=1;plugins=@($m)} "$dist/plugins-registry.json"
