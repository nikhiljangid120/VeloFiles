#Requires -Version 7.0
# A fresh application identity, publisher, NSH root, storage and install directory.
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path "$PSScriptRoot/..").Path
$token = [guid]::NewGuid().ToString('N')
$stage = Join-Path $repo ".nsh/standalone-host"
$null = New-Item -ItemType Directory -Force -Path $stage
function Invoke-Checked {
  $command, $parameters = $args
  & $command @parameters
  if ($LASTEXITCODE) { throw "$command failed" }
}
Push-Location $stage
try {
  foreach ($name in 'root','release') { Invoke-Checked nsh @('keygen',"$token-$name") }
  Invoke-Checked nsh @('certify','--root',"$token-root.secret",'--key',"$token-release.pub",'--apps','io.github.shixiaozhong.velofiles.*','-o',"$token-release.cert")
  $public = (Get-Content "$token-root.pub" -Raw).Trim()
  $app = Get-Content "$repo/nsh.json" -Raw | ConvertFrom-Json -AsHashtable
  $app.id += ".test$token"
  $app.name = 'PlatformProbe'
  foreach ($key in 'updater','singleInstance','windows','icon') { $app.Remove($key) }
  $app.extensions.roots = @($public)
  $app | ConvertTo-Json -Depth 20 | Set-Content nsh.json -Encoding utf8NoBOM
  Copy-Item "$repo/nsh.lock","$repo/plugin-registry.json" -Destination . -Force
  foreach ($folder in 'src','ext','sdk','plugins','locales','assets') {
    & robocopy "$repo/$folder" "$stage/$folder" /E /XD target .nsh .git /XF *.secret /NFL /NDL /NJH /NJS /NP
    if ($LASTEXITCODE -ge 8) { throw "Copy failed for $folder" }
  }
  ConvertTo-Json -InputObject @($public) | Set-Content ext/plugin-host/official-keys.json -Encoding utf8NoBOM
  (Get-Content "$repo/tests/fixtures/standaloneHost.tsx.in" -Raw).Replace('__TEST_ROOT__',$stage.Replace('\','/')) | Set-Content App.tsx -Encoding utf8NoBOM
  Invoke-Checked nsh @('package','--target','windows')
  $exe = Get-Item .nsh/out/PlatformProbe/PlatformProbe.exe
  $hash = (Get-FileHash $exe.FullName).Hash
  $kit = "$stage/kit-$token"
  Copy-Item "$repo/scripts" -Recurse -Destination . -Force
  & ./scripts/export-plugin-sdk.ps1 -Destination $kit
  $cli = "$kit/sdk/velofiles.ps1"
  $name = "word-" + $token.Substring(0,8)
  $dir = "$stage/$name"
  & $cli create $dir -Name $name
  foreach ($build in 1,2) {
    if ($build -eq 2) {
      $manifest = Get-Content "$dir/plugin.json" -Raw | ConvertFrom-Json
      $manifest.ui.build = 2
      $manifest.version = '1.0.1'
      $manifest | ConvertTo-Json -Depth 20 | Set-Content "$dir/plugin.json" -Encoding utf8NoBOM
      (Get-Content "$dir/ui/messages/en.json" -Raw).Replace('Words','Word count') | Set-Content "$dir/ui/messages/en.json" -Encoding utf8NoBOM
    }
    & $cli dev $dir -KeyFile "$stage/$token-root.secret" -UiKey "$stage/$token-release.secret" -Certificate "$stage/$token-release.cert"
    Copy-Item "$dir/dist/official.$name-windows-x64.vfplugin" "$build.vfplugin" -Force
  }
  $process = Start-Process -FilePath $exe.FullName -WorkingDirectory $exe.DirectoryName -WindowStyle Hidden -PassThru
  if (!$process.WaitForExit(60000)) { $process.Kill(); throw 'Standalone host timed out' }
  $storage = Get-Content -LiteralPath "$env:APPDATA/$($app.id)/storage.json" -Raw | ConvertFrom-Json -AsHashtable
  $result = $storage['standalone.verdict']
  if ($process.ExitCode -or $result -ne 'PASS') { throw "Host returned $($process.ExitCode): $result" }
  if ((Get-FileHash $exe.FullName).Hash -ne $hash) { throw 'The host binary changed' }
  & "$repo/tests/standalone-publication.ps1" -Kit $kit -Directory "$stage/ui-$token" -KeyFile "$stage/$token-root.secret" -UiKey "$stage/$token-release.secret" -Certificate "$stage/$token-release.cert"
  Write-Host "PASS standalone $name, two releases on the same host $hash"
} finally {
  Remove-Item -LiteralPath "$stage/$token-root.secret","$stage/$token-release.secret" -Force -ErrorAction SilentlyContinue
  Pop-Location
}
