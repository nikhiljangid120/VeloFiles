#Requires -Version 7.0
# A UI-only package can be published for both architectures with no cross-compiler.
param(
  [string]$Namespace = "official",
  [Parameter(Mandatory)][string]$Kit,
  [Parameter(Mandatory)][string]$Directory,
  [Parameter(Mandatory)][string]$KeyFile,
  [Parameter(Mandatory)][string]$UiKey,
  [Parameter(Mandatory)][string]$Certificate
)
$ErrorActionPreference = 'Stop'
$cli = "$Kit/sdk/velofiles.ps1"
& $cli create $Directory -Name ui-counter -Namespace $Namespace
$m = Get-Content "$Directory/plugin.json" -Raw | ConvertFrom-Json -AsHashtable
$m.runtime = 'nsh-extension'
$m.entry = 'ui.nshpkg'
$m.Remove('sandbox')
$m.contributes.Remove('rpc')
$m | ConvertTo-Json -Depth 12 | Set-Content "$Directory/plugin.json" -Encoding utf8NoBOM
@'
import { Text } from "nsh";
import type { VeloFilesAPI } from "./sdk";
export default function activate(api: VeloFilesAPI) {
  return api.register("__NS__.ui-counter", (plugin) => {
    plugin.ui.registerView({
      id: "counter", slot: "statusbar.left",
      render: () => <Text>{String(plugin.workspace.getSelection().length)}</Text>,
    });
  });
}
'@ | ForEach-Object { $_.Replace('__NS__',$Namespace) } | Set-Content "$Directory/ui/Extension.tsx" -Encoding utf8NoBOM
& $cli check $Directory
foreach ($arch in 'x64','arm64') {
  & $cli pack $Directory -Arch $arch -KeyFile $KeyFile -UiKey $UiKey -Certificate $Certificate
}
& $cli publish $Directory
$index = Get-Content "$Directory/dist/plugins-registry.json" -Raw | ConvertFrom-Json -AsHashtable
if ($index.plugins.Count -ne 1 -or $index.plugins[0].id -cne $m.id) { throw 'Invalid standalone release' }
foreach ($arch in 'x64','arm64') {
  $asset = $index.plugins[0].packages["windows-$arch"]
  $digest = (Get-FileHash "$Directory/dist/$Namespace.ui-counter-windows-$arch.vfplugin").Hash
  if ($asset.sha256 -ne $digest -or $asset.url -notlike "*/plugin-ui-counter-v1.0.0/$($asset.assetName)") {
    throw "Invalid standalone release digest or URL for $arch"
  }
}
Write-Host 'PASS signed UI-only release and local two-platform registry'
