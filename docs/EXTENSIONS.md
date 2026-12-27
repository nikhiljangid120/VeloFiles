# VeloFiles 插件 SDK 2.0

VeloFiles 0.6.2 开始支持 NSH 扩展。文件管理器仍然只展示、安装和卸载一个 `.vfplugin`。应用负责选择文件、授权、设置存储以及插件启停。扩展负责注册界面，Rust Sidecar 负责原生计算和文件处理。

| 类型 | plugin.json | 包内容 |
| --- | --- | --- |
| 原生 | `runtime: sidecar`，保留原有沙箱 | 原生程序 |
| 混合 | `runtime: sidecar`，另有 `ui` 字段 | 原生程序和 `ui.nshpkg` |
| 界面 | `runtime: nsh-extension`，入口为 `ui.nshpkg` | 只有 `ui.nshpkg`，不声明原生权限或服务 |

三种包都需要 `plugin.json`、外层签名 `plugin.sig` 和受信任的发布身份。界面扩展与文件管理器共享虚拟机和存储，拥有宿主权限。AppContainer 只隔离 Rust 子进程。只为经过代码审核的扩展签发证书。禁用会撤销宿主显示的入口和 SDK 操作权限，不能卸载已执行的 JS 模块。扩展在激活时只注册回调，在组件的生命周期内创建和清理订阅、计时器等资源。

## 微内核与扩展生命周期

生产入口不导入插件源码。宿主负责窗口、标签页、目录监听、任务调度、文件事务、授权与签名校验。每个扩展通过 [Features](../sdk/features.ts) 注册业务，在自己的包中管理界面和状态。新增同类插件只需发布插件包。引入新的原生能力或新的宿主接口仍需更新应用。

| 包 | 插件负责 | 使用的宿主能力 |
| --- | --- | --- |
| git-integration | 状态查询、缓存、仓库监听、角标颜色、状态栏和偏好 | 可见目录、焦点、删除前通知、任务通道 |
| ambient-wallpaper | 背景、轮播、透明度和动作回执 | 背景位置、表面色调和文件选择 |
| smart-collections | 虚拟目录、搜索保存、侧栏、编辑器和集合存储 | 虚拟目录提供程序、标签页、目录监听 |
| smart-organize | 规则、计划、预演、自动整理、审计与回放 | 文件事务、目录变化、按插件归属的撤销记录 |
| file-preview-pack | 3D 选项、视口、详情和偏好 | 原生预览解码接口、GPU 画布、快速预览和详情位置 |
| batch-number | 选择排序、编号前缀校验与重命名计划 | 批量重命名事务、清单设置 |
| image-tools | 图片操作和自定义设置 | 选择、原生动作和设置持久化 |
| dev-snippets、export-tree、file-hasher | Rust 动作、清单、双语标签和选项 | 通用清单渲染与动作执行 |

**启停**　默认入口只绑定 SDK 并同步注册。已验证、已启用且构建号匹配后，内核调用一次 `start`，按响应式依赖调用 `sync`。停用、替换和退出时调用 `stop`。目录观察器返回清理函数。每个窗口单独渲染贡献，按注册代次销毁旧组件。扩展自己负责取消异步任务和释放计时器。

**状态和翻译**　Git 和预览插件先读取插件命名空间，再校验旧全局偏好并将缺少的值迁入。旧字段保留供回退。集合和整理规则优先读取插件独立存储，缺少时从旧数据迁入。插件自有文案来自包内 `ui/locales/en.json` 与 `zh.json`，通用文案由 SDK 随包提供。清单声明的名称和选项随插件发布。

**依赖**　两个智能插件把 [共享规则库](../plugins/rules) 分别编入包中，插件之间不直接导入界面和存储。跨插件导入导出通过活动服务查询，合集插件停用后仍可单独整理。生产包不引用测试入口。NSH 无界面运行器使用 [测试注入](../tests/fixtures/plugins.ts)，独立 Windows 测试使用真正的签名包。

## 独立开发和发布

开发者使用导出的 SDK 目录、PowerShell 7、NSH 和 Rust MSVC 工具链。导出时编译签名校验器并复制宿主 ID、扩展 API、公钥和市场配置。导出包不包含宿主源码、私钥或已安装插件。以下示例路径必须尚未存在。

```powershell
# 在宿主仓库中做一次
./scripts/export-plugin-sdk.ps1 -Destination D:/VeloFilesSDK

# 以下步骤可在独立插件仓库之外执行
$cli = 'D:/VeloFilesSDK/sdk/velofiles.ps1'
$dir = 'D:/word-counter'
& $cli create $dir -Name word-counter
& $cli check $dir
& $cli build $dir -Arch x64
& $cli pack $dir -Arch x64 -KeyFile $publisherKey -UiKey $uiKey -Certificate $uiCert
```

`create` 生成独立的清单、TSX 界面、SDK 源码、设置、双语词典和 Rust worker。首次检查生成 Cargo.lock，应随插件源码提交。`check` 运行 NSH 类型检查和 Rust 测试。`build` 还构建目标平台的 worker。`pack` 编译并签名 UI、签名外层归档，然后验证两层签名。仅对审核过的本地代码使用 `dev` 合并上述三步。发布流水线应将不持有密钥的构建和签名分开。

在设置 → 插件 → 从本地安装中选择 `dist/official.word-counter-windows-x64.vfplugin` 并确认权限。新版本需同时增加 `version` 和 `ui.build`。要生成市场索引片段，安装 arm64 工具链，重复 build 和 pack 并指定 `-Arch arm64`，然后执行 `& $cli publish $dir`。它验证两个归档并写入 `dist/plugins-registry.json`，不会上传或推送任何内容。正式发布时按 `plugin-word-counter-v1.0.0` 的格式发布两个资产，由市场仓库的发布流程合并索引。受信任的仓库和索引分支由 [配置文件](../plugin-registry.json) 指定。换源需要随宿主发布，同一源新增插件无需改宿主。

### SDK 2.0

`api.version` 和清单的 `ui.api` 均为 `2.0`。所有官方插件使用 [SDK 分组接口](../sdk/platform.ts)。宿主只读取旧版 UI 清单来提示更新和阻止降级，不加载旧版界面。升级宿主后请安装相应的新签名包。仅含原生动作的插件无需声明 `ui`。

通过 [definePlugin](../sdk/define.ts) 创建插件上下文。入口用 `extension.activate` 同步注册贡献，各模块从同一个实例的 `extension.api` 访问能力，`extension.ui` 提供控件。设置面板以外的私有设置在 `contributes.privateSettings` 声明类型。使用 `settings.saved` 区分尚未保存的值和默认值。插件仅能通过 `native.request` 访问自己的常驻服务。

Rust 动作共用 [plugin-action](../sdk/rust/plugin-action)，文件和进程请求分别使用 `plugin-io` 和 `plugin-process`。宿主实现由 Cargo 的 `host` 特性启用。运行 `./tests/sdk-isolation.ps1 -Native`，在只复制插件和 SDK 的目录内检查全部界面并测试 Rust 代码。

| 接口 | 行为 |
| --- | --- |
| `ui.registerView` | 见 `VIEW_SLOTS` 的 20 个位置。先按优先级降序，再按插件 ID 和视图 ID 排序。支持响应式 `when` |
| `commands.register / execute` | 用本地命令 ID 或 `official.example:command` 调用可用命令 |
| `events.on` | 订阅工作区、标签页、焦点、主题、语言、文件事件，返回取消函数。停用后停止派发 |
| `storage / settings` | 按插件 ID 保存 JSON 和清单设置，升级保留数据。键长度上限 128，单值最多 1,048,576 个 UTF-16 代码单元 |
| `services.provide / require / resolve` | 提供服务、声明必需依赖、查询可选服务。支持三段数字版本和 ^ 范围。优先最高兼容版本，缺失必需依赖和循环依赖不激活。提供方变更后重新查询 |
| `workspace / window / i18n` | 选择快照、目录、打开标签、通知、当前语言与文案 |
| `tasks / history / fs` | 调度后台任务、查询撤销和重做可用性、凭清单授权的 `fs:read` 列目录 |
| `native.invoke` | 仅适用于 `rpc-v1`。在 `contributes.rpc` 中列出方法。独立 AppContainer 进程从标准输入读取 `{"method":"count","params":{"text":"Hello world"}}`，标准输出返回单个 JSON 值。每次请求和响应各限 1 MiB，超时 100 至 30000 毫秒，默认 5000。无文件句柄、网络权限或隐式选区 |

`./tests/standalone-plugin.ps1` 在隔离的 Windows 宿主中验证独立开发流程。测试先打包宿主，再随机创建插件，安装两版并验证原生计算、状态保留、停用、启用和卸载。测试使用临时签名身份，不需要正式签名密钥。仓库内新增 UI 插件时，执行 `./scripts/sync-plugin-fixtures.ps1` 更新无界面测试入口。正式宿主不依赖该入口。

## 独立构建与验证

在不含 plugins 目录的工作区，直接运行 nsh check 和 nsh build。主程序需要 src、ext、sdk、assets、locales 及根目录应用配置。首次启动可在空目录索引下浏览文件。自动化命令 ./tests/core-only.ps1 会创建独立副本，检查真实 App.tsx 的依赖并通过桌面测试打开窗口，切换双栏，以及执行重命名、复制、撤销和重做。

插件代码单独使用 ./tests/sdk-isolation.ps1 -Native 检查。运行 ./scripts/export-plugin-source.ps1 smart-organize D:/OrganizerSource 即可导出一个插件、SDK 和 project.json 声明的共享库。智能整理与智能集合各自编译共享规则库，安装时均可单独使用。

## 发布者配置

[plugin-registry.json](../plugin-registry.json) 中的 publishers 数组默认为空。应用维护者可按以下格式固定额外的受信任发布者，每个命名空间仅允许一项。示例中的占位符须替换为已验证的公钥。

    {
      "namespace": "team",
      "name": "Team",
      "keys": ["<Base64 public key>"],
      "repository": "team/extensions",
      "branch": "plugin-registry"
    }

新增受信任发布者需要发布更新后的信任配置。同一发布者新增插件无需修改宿主。用独立 SDK 的 create 命令加 -Namespace team 生成 team.name。外层签名仅接受对应命名空间的固定公钥。UI 模块仍要求宿主认可的 NSH 证书。授权时请考虑 UI 与宿主共享虚拟机。每个远端索引只能提供本命名空间、指定仓库和版本路径下的包。官方包可以声明 migration.preferences、migration.storage 和 migration.replaces，宿主从已验证的包读取迁移声明，优先使用已有的独立存储。

## 扩展能力

清单的唯一结构定义见 [manifest.schema.json](../sdk/manifest.schema.json)，字段参见 [类型和权限表](../sdk/MANIFEST.md)。修改定义后运行 python scripts/generate-plugin-schema.py 同步类型与文档。Rust 在校验安装包时读取内置的同一份定义。

- sandbox 为 capabilities-v1 时在 capabilities 列出传输能力，permissions 授予它们所需的最小权限。多个动作传输共存时为每项动作指定 transport。一个常驻进程最多绑定一种状态服务。rpc-v1 始终保留无文件权限限制。
- 通过 listing 将目录查询参数绑定到插件设置键。通过 settingKeys 明确传给工作进程的选项。图片输出、附属资源和工具配置参见 [原生协议](PLUGINS.md)。
- [MeshView](../sdk/render.ts) 使用宿主分配的 meshId，插件无需知道原生渲染器的注册名称。新文件格式可复用 mesh3d 顶点流协议。引入完全不同的 GPU 管线或系统权限仍需扩展宿主。预览数据与视图按同一优先级和插件 ID 选取。

## 仓库内维护

1. 参考 [纯界面示例](../examples/selection-info) 或 [图片工具](../plugins/image-tools/ui/Extension.tsx)，在 `plugins/<name>/ui/` 添加 `Extension.tsx` 和 `nsh.json`。纯界面示例可复制到 `plugins/selection-info`，默认不进入正式目录。
2. 在外层 `plugin.json` 设置 `minAppVersion` 为支持该 API 的版本。嵌套包 ID 是宿主 ID、点和完整插件 ID，例如 `io.github.shixiaozhong.velofiles.official.image-tools`。外层清单保存版本号和正整数 `ui.build`。使用 `./scripts/bump-plugin.ps1 image-tools patch` 同步版本并递增构建号。
3. 使用 [SDK 类型](../sdk/velofiles.ts)。用 `import type` 引入类型。新插件通过分组接口使用宿主能力，避免把第二份 store、主题或窗口状态打入插件。导出默认激活函数并返回注册清理函数。

```tsx
import type { VeloFilesAPI } from "../../../sdk/velofiles";

export default function activate(api: VeloFilesAPI) {
  return api.register("official.image-tools", (plugin) => {
    plugin.commands.register({
      id: "webp",
      label: () => plugin.i18n.text("Convert to WebP", "转换为 WebP"),
      when: () => plugin.workspace.getSelection().length > 0,
      run: () => plugin.native.runAction("convert-webp"),
    });
  });
}
```

| SDK 方法 | 位置和约定 |
| --- | --- |
| `ui.registerSettings(render, replaces?)` | 设置 → 插件。省略第二个参数替换全部通用设置，空数组保留全部，指定键名只替换这些设置项 |
| `ui.registerToolbar` / `commands.register` | 命令栏按钮或插件命令菜单。每个位置内的命令 ID 必须唯一 |
| `ui.registerSidebar` / `ui.registerView({ slot: "statusbar.left", … })` | 侧边栏快捷入口或状态栏组件 |
| `ui.registerContextMenu` | 文件列表菜单，指定 `file`、`dir` 或 `background` |
| `ui.registerPreview` | 按扩展名注册空格预览组件，接收当前文件 |
| `ui.openDialog` | 在当前窗口打开弹窗，渲染函数接收关闭回调 |
| `settings.schema` / `settings.read` / `settings.set` | 复用清单定义和现有偏好存储，写入时校验键、类型及选项 |
| `workspace.getSelection` / `native.runAction` | 读取选择或按当前选择匹配本插件声明的原生动作，沿用原有宿主调用路径 |

## 信任与发布

外层包仍使用既有的官方插件签名流程。内层使用 NSH 证书和独立发布子密钥。宿主在 `nsh.json` 的 `extensions.roots` 中固定证书根公钥。当前默认使用已有的官方发布者公钥作为根。可以在发布宿主前改用单独的离线 NSH 根公钥。根私钥留在受控签名环境，构建只接收子密钥和证书。切换根必须先更新宿主，新旧证书交接期可以同时固定两把公钥。

在签名环境用 `nsh keygen` 生成发布子密钥，以匹配已固定公钥的 NSH 根签发证书。例如在密钥目录中运行以下命令。

```powershell
nsh keygen ui-release
nsh certify --root ui-root.secret --key ui-release.pub --apps 'io.github.shixiaozhong.velofiles.*' -o ui-release.cert
```

本地通过 `VELOFILES_UI_KEY_FILE`、`VELOFILES_UI_CERT_FILE` 或 `-UiKey`、`-UiCert` 提供文件路径。GitHub 的 Release plugin 工作流读取 `VELOFILES_UI_KEY_B64` 和 `VELOFILES_UI_CERT_B64`，值分别为两个完整文件的 Base64。纯原生插件不需要这两个凭据。CI 独立生成临时根，且只在 CI 检出目录注入测试公钥。

```powershell
nsh check
nsh build
./scripts/package-plugins.ps1 -Plugin image-tools -Arch x64
cargo test --locked --manifest-path ext/plugin-host/Cargo.toml -- --test-threads=1
nsh test tests/extensions.test.tsx tests/pluginUpdates.test.tsx tests/themeControls.test.tsx
./tests/plugin-boundaries.ps1
./tests/plugin-release.ps1
./tests/windows-extensions.ps1
```

## 安装与恢复

宿主先核验外层签名、版本、权限和内层 NSH 证书，再核对 ID、宿主、API、版本、构建号。确认安装后重新验证，替换目录并保留旧目录。激活失败会还原旧目录，首次安装失败则清理新目录。启动时核对实际安装记录和 NSH 运行状态，重新加载缺失的界面并处理尚未确认的升级。NSH 的撤销列表、能力检查和回退限制仍由运行时执行。已写入用户文件的动作无法回滚。

旧的纯原生包继续显示清单设置。需要自定义 UI、动作回调或虚拟目录的旧版本须更新到包含签名扩展的版本。
