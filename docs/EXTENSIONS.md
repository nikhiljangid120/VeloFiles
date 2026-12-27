# VeloFiles 界面扩展 API 1.0

VeloFiles 0.6.2 开始支持 NSH 扩展。文件管理器仍然只展示、安装和卸载一个 `.vfplugin`。应用负责选择文件、授权、设置存储以及插件启停。扩展负责注册界面，Rust Sidecar 负责原生计算和文件处理。

| 类型 | plugin.json | 包内容 |
| --- | --- | --- |
| 原生 | `runtime: sidecar`，保留原有沙箱 | 原生程序 |
| 混合 | `runtime: sidecar`，另有 `ui` 字段 | 原生程序和 `ui.nshpkg` |
| 界面 | `runtime: nsh-extension`，入口为 `ui.nshpkg` | 只有 `ui.nshpkg`，不声明原生权限或服务 |

三种包都需要 `plugin.json`、外层签名 `plugin.sig` 和官方发布身份。界面扩展与文件管理器共享虚拟机和存储，拥有宿主权限。AppContainer 只隔离 Rust 子进程。只签发经过代码审核的官方扩展。禁用会撤销宿主显示的入口和 SDK 操作权限，不能卸载已执行的 JS 模块。扩展在激活时只注册回调，在组件的生命周期内创建和清理订阅、计时器等资源。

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

**状态和翻译**　Git 和预览插件先读取插件命名空间，再校验旧全局偏好并将缺少的值迁入。旧字段保留供回退。已有的集合和整理规则保留原存储键。插件自有文案来自包内 `ui/locales/en.json` 与 `zh.json`，通用控件复用宿主翻译。清单声明的名称和选项随插件发布。

**依赖**　两个智能插件把 [共享规则库](../plugins/rules) 分别编入包中，插件之间不直接导入界面和存储。跨插件导入导出通过活动服务查询，合集插件停用后仍可单独整理。生产包不引用测试入口。NSH 无界面运行器使用 [测试注入](../tests/fixtures/plugins.ts)，独立 Windows 测试使用真正的签名包。

## 开发

1. 参考 [纯界面示例](../examples/selection-info) 或 [图片工具](../plugins/image-tools/ui/Extension.tsx)，在 `plugins/<name>/ui/` 添加 `Extension.tsx` 和 `nsh.json`。纯界面示例可复制到 `plugins/selection-info`，默认不进入正式目录。
2. 在外层 `plugin.json` 设置 `minAppVersion` 为支持该 API 的版本。嵌套包 ID 是宿主 ID、点和完整插件 ID，例如 `io.github.shixiaozhong.velofiles.official.image-tools`。外层清单保存版本号和正整数 `ui.build`。使用 `./scripts/bump-plugin.ps1 image-tools patch` 同步版本并递增构建号。
3. 使用 [SDK 类型](../sdk/velofiles.ts)。用 `import type` 引入类型。通过 `api.services` 使用宿主控件和通用系统能力，避免把第二份 store、主题或窗口状态打入插件。导出默认激活函数并返回注册清理函数。

```tsx
import type { VeloFilesAPI } from "../../../sdk/velofiles";

export default function activate(api: VeloFilesAPI) {
  return api.register("official.image-tools", (plugin) => {
    plugin.registerCommand({
      id: "webp",
      label: () => api.services.localizedPluginText("Convert to WebP", "转换为 WebP"),
      when: () => plugin.getSelection().length > 0,
      run: () => plugin.invokeAction("convert-webp"),
    });
  });
}
```

| SDK 方法 | 位置和约定 |
| --- | --- |
| `registerSettings(render, replaces?)` | 设置 → 插件。省略第二个参数替换全部通用设置，空数组保留全部，指定键名只替换这些设置项 |
| `registerToolbar` / `registerCommand` | 命令栏按钮或插件命令菜单。每个位置内的命令 ID 必须唯一 |
| `registerSidebar` / `registerStatusBar` | 侧边栏快捷入口或状态栏组件 |
| `registerContextMenu` | 文件列表菜单，指定 `file`、`dir` 或 `background` |
| `registerPreview` | 按扩展名注册空格预览组件，接收当前文件 |
| `openDialog` | 在当前窗口打开弹窗，渲染函数接收关闭回调 |
| `settingSchema` / `getSettings` / `setSetting` | 复用清单定义和现有偏好存储，写入时校验键、类型及选项 |
| `getSelection` / `invokeAction` | 读取选择或按当前选择匹配本插件声明的原生动作，沿用原有宿主调用路径 |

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
