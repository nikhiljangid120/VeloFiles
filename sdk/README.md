# VeloFiles 插件开发包 2.0

在 Windows x64 安装 PowerShell 7、NSH 0.11.1 和 Rust MSVC 工具链。打开解压目录，在 PowerShell 中执行以下命令。项目目录应为新路径。

```powershell
$cli = (Resolve-Path ./sdk/velofiles.ps1).Path
$dir = 'D:/word-counter'
& $cli create $dir -Name word-counter
& $cli check $dir
& $cli build $dir -Arch x64
```

- 从 `ui/Extension.tsx` 开始，界面、状态和语言资源都在插件项目内。`ui/sdk/platform.ts` 列出命令、事件、插槽和服务接口。
- 界面包使用 `ui.api: "2.0"`，旧版 UI 必须重新迁移、构建并签名。在 `plugin.json` 声明设置与可调用的 RPC 方法。Rust 入口在 `src/main.rs`。计算进程读取标准输入的单次 JSON 请求，将 JSON 结果写入标准输出。
- `check` 会运行类型检查和 Rust 单元测试。将生成的 Cargo.lock 提交到插件仓库。升级时递增外层版本和 `ui.build`，保持 ID 不变。
- 安装需要两层受信任签名。开发包只含公钥。界面在宿主虚拟机中执行，发布者应先审核源代码。签名步骤只在受信任环境中运行。

```powershell
& $cli pack $dir -Arch x64 -KeyFile $publisherKey -UiKey $uiKey -Certificate $uiCert
```

在设置 → 插件 → 从本地安装选择 `dist/*.vfplugin`。本地受信任项目可用 `dev` 合并 build 和 pack。对 arm64 重复构建和打包后，运行 `& $cli publish $dir` 生成本地市场索引片段，发布者自行上传两个架构的归档并更新索引。所有命令均不自动提交或上传。

## 清单与发布

字段和权限见 [MANIFEST.md](./MANIFEST.md)。check 会按 sdk/manifest.schema.json 检查清单。创建独立发布者项目时追加 -Namespace team。宿主需事先批准该命名空间的发布公钥及仓库，UI 还需宿主认可的 NSH 子证书。发布操作只在 dist 生成索引文件，上传由发布者负责。
