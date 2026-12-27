# VeloFiles 待办

## 界面改进

- [ ] 更新欢迎引导页面。

## 下次升级 NSH 时复查

截至 2026-12-28，本地和 CI 使用 NSH 0.11.1。下文的 PR 状态只表示上游进度。升级时先确认目标版本包含哪些修复和 API，再逐项停用临时处理，回归通过后再清理代码并勾选。原生文件拖放另见 [Windows 文件拖放](#windows-文件拖放)。

### 应用内拖放（`dragValue` / `onDrop`）

- [ ] [#8517 滚动区外的隐藏目标仍能收到投放](https://github.com/longbridge/nsh/issues/8517)（[PR #8531](https://github.com/longbridge/nsh/pull/8531) 待合并）
  - 现状：[FileColumnsView.tsx](src/components/FileColumnsView.tsx) 用 `createColumnClip` 和 `ColumnDropSurface` 把接收区域限制在可见部分。[TopTabTitleBar.tsx](src/components/TopTabTitleBar.tsx) 按滚动偏移判断标签是否可见，但 `canDrop` 在一次拖动中只询问一次。
  - 验证：横向滚动列视图和标签栏，覆盖完全隐藏、部分可见和拖动中自动滚动。拖到侧栏或详情面板时，隐藏目标不能高亮或接收投放。移除手动裁剪后，保留标签间隙的排序热区。
- [ ] [#8518 按住 Ctrl 或 Shift 时 Esc 未取消拖动](https://github.com/longbridge/nsh/issues/8518)（[PR #8533](https://github.com/longbridge/nsh/pull/8533) 已合并）
  - 现状：[ExplorerKeymaps.tsx](src/app/ExplorerKeymaps.tsx) 单独绑定文件的 Ctrl+Esc 和标签的 Shift+Esc。[fileDrag.ts](src/components/fileDrag.ts) 与 [tabDrag.ts](src/components/tabDrag.ts) 用 `cancelled` 忽略后续事件，直到下次按下鼠标。
  - 验证：在无界面和 Windows 原生测试中分别发送 Esc、Ctrl+Esc、Shift+Esc。确认目标只收到一次离开事件，松手不触发投放，下次拖动正常。再移除额外快捷键和取消标记，保留 Alt+Tab 的原生拖放交接。

### 虚拟列表

- [ ] 复测切换标签、目录和窗格时的滚动位置恢复，评估移除 `scrollToOffset` 重试和 140 ms 保护期。此项独立于已完成的键盘选中项定位（#8520）。
  - NSH 0.11.1 复用列表时，若两个标签的 `contentOffset` 都是 645，在第一个标签手动滚动后切到第二个，列表可能沿用前一个标签的实际位置。混合行高还会引入测量偏差。
  - [FileListView.tsx](src/components/FileListView.tsx) 等目标目录加载后调用 `scrollToOffset`。保存的偏移大于零时，在 0 ms 和 50 ms 各重试一次。恢复后的 140 ms 内暂停保存滚动位置。
  - 升级后先停用重试和保护期，在详情、横向列表和网格中切换标签、目录和窗格，覆盖相同目标偏移和混合行高。确认首个可见项及行内偏移正确，立即手动滚动不会被拉回，选中项定位仍优先，再删除兜底。

### 快捷键和窗口

- [ ] 升级后移除快捷键录制测试的 Linux 模拟（[PR #7692](https://github.com/longbridge/nsh/pull/7692) 已合并）。
  - NSH 0.11.1 的 Windows 无界面驱动未向录制视图派发原始按键事件。[settingsAndLauncher.test.tsx](tests/settingsAndLauncher.test.tsx) 仅在录制用例中指定 `platform: "linux"`，加载、筛选和重置用例已使用 Windows。
  - 本地和 CI 升级后，将录制用例切回 `DESKTOP`，对照 Windows 原生行为验证 Esc 取消、Delete 和 Backspace 单键绑定、冲突替换及新快捷键立即生效。保留[录制组件](src/components/settings/SettingsShortcutsSection.tsx)对单键绑定的处理。

- [ ] [#8521 聚焦 `onTextInput` 视图时，无界面测试与 Windows 的 `notEditing` 行为不同](https://github.com/longbridge/nsh/issues/8521)（[PR #8537](https://github.com/longbridge/nsh/pull/8537) 已合并）
  - 现状：仅无界面测试会触发示例中的 F2。为让文件列表支持中文键入定位和文件快捷键，[FileListView.tsx](src/components/FileListView.tsx) 记录焦点与输入法组字状态，[ExplorerKeymaps.tsx](src/app/ExplorerKeymaps.tsx) 用 `fileKeyWhen` 切换绑定，组字时暂停文件命令。
  - 验证：上游只修复了无界面测试驱动，保留应用的焦点和组字处理。用 `nsh test` 和 `nsh test --target windows` 对照 F2 的 `notEditing` 绑定，聚焦带 `onTextInput` 的视图时应跳过，移除监听后应触发。再测中文选词、重命名、复制及输入框编辑。
- [ ] [#8387 全局快捷键唤起启动器后未获得前台焦点](https://github.com/longbridge/nsh/issues/8387)（[PR #8458](https://github.com/longbridge/nsh/pull/8458) 已合并）
  - 现状：[launcher.ts](src/store/launcher.ts) 的 `ensureLauncherWindowForeground` 调用 [window_focus.rs](ext/os-shell/src/window_focus.rs) 按窗口标题激活。[QuickLauncherModal.tsx](src/components/QuickLauncherModal.tsx) 在 0、24、75、160 ms 重试聚焦。
  - 验证：在包含修复的版本中停用原生兜底和重试。让其他应用保持前台，用全局快捷键首次打开和再次唤起启动器，再从托盘打开。确认首个按键进入搜索框，失焦能关闭且不会抢回焦点。清理时同步检查 [App.tsx](App.tsx) 的调用。

### 本地图片缓存

NSH 0.11.1 已包含 [PR #8002](https://github.com/longbridge/nsh/pull/8002)，重新挂载时会按路径、字节数和修改时间校验本地图片。Windows 独立实验中，保持挂载或只改 URL 查询参数仍显示旧图。以下两项均附有可运行的 Windows 复现。

- [ ] [#8523 同大小、同修改时间的本地图片替换后仍显示旧图](https://github.com/longbridge/nsh/issues/8523)（[PR #8557](https://github.com/longbridge/nsh/pull/8557) 待合并）
  - 现状：[raster.rs](ext/file-preview/src/raster.rs) 记录路径的首个版本，检测到变化后读取完整字节。[rasterSource.ts](src/components/preview/rasterSource.ts) 共享并回收 Blob URL，[listPrefetch.ts](src/components/file-list/listPrefetch.ts) 跳过已变化图片的预取。若路径、字节数和修改时间都不变，`imageRevision` 也不变，可能不会重新调用 `prepareRaster`，Blob 兜底也会漏掉这次替换。
  - 上游拟在桌面端额外检查文件变更时间（Windows `ChangeTime`），无需新增 `Image.invalidate`。应用侧仍需确认手动刷新能触发重新加载。
  - 验证：将红色方块替换为黄色方块，两张 PNG 均为 32×32、154 字节且修改时间相同。升级后分别验证同 URL 首次重新挂载和应用内手动刷新能显示黄色。将 [FileGridList.tsx](src/components/file-list/FileGridList.tsx) 的失败记录改为按版本判断，验证同 URL 的图片修复后能重试。
- [ ] [#8524 Windows 重新挂载后图片已刷新，`onLoad` 仍报告旧尺寸](https://github.com/longbridge/nsh/issues/8524)（[PR #8538](https://github.com/longbridge/nsh/pull/8538) 已合并）
  - 现状：[DetailsPane.tsx](src/components/DetailsPane.tsx) 和 [QuickLookModal.tsx](src/components/QuickLookModal.tsx) 按版本保存 `onLoad` 尺寸。继续使用新 Blob URL。对可识别的版本变化，独立实验中等 `Image.prefetch(url)` 完成再挂载也能得到正确尺寸。
  - 验证：用 160×32 的蓝色长条替换 32×32 的红色方块，同时改变字节数和修改时间。升级后跳过预取，确认首次重新挂载时即使先收到旧尺寸，后台刷新后也能通过后续 `onLoad` 更新到 160×32。再用同尺寸图片替换，确认没有重复回调或淡入。

缩减 Blob 兜底前，在完整应用检查网格、详情和快速预览的像素与尺寸。[现有测试](tests/archivesAndPreview.test.tsx) 用 `failImages` 强制切换来源，不能验证原生像素刷新。保留写入中检测和 PNG 完整性检查，Windows 原生解码器仍可能接受缺少 IEND 的 PNG。

### 暂时保留的拖放逻辑

- [#5649 跨窗口拖放](https://github.com/longbridge/nsh/issues/5649) 只落地了 `DockArea` 标签拖出通知。自定义标签仍由 [tabDrag.ts](src/components/tabDrag.ts) 的 `createWindowTabDrop` 把接收区域扩到多显示器范围。文件由 [dragDrop.ts](src/store/dragDrop.ts) 交给 Windows OLE，按路径和结束后 500 ms 的时间窗识别本应用拖出的文件。
- [PR #5474 应用内拖放](https://github.com/longbridge/nsh/pull/5474) 未保留拖动源的开始和结束事件。[fileDrag.ts](src/components/fileDrag.ts) 用 `leaveTimer` 区分切换目标和结束拖动。文件和标签还在鼠标抬起时分别记录 Ctrl 和 Shift。等上游提供等效事件后再评估移除。

## Windows 文件拖放

### 先验证鼠标指针和操作是否一致

拖动文件时，鼠标箭头旁的「＋」表示复制。跟随鼠标的「移动到…」「复制到…」浮动提示由 VeloFiles 绘制。两者需要分别观察，再对照松手后文件的实际去向。

- [ ] 用临时文件在同一窗口和两个 VeloFiles 窗口之间分别测试。拖到同盘的另一个文件夹，确认提示为「移动到」时，鼠标旁是否仍有「＋」。
- [ ] 让鼠标停在同一个文件夹上，反复按下和松开 Ctrl。记录指针、浮动提示是否同步切换。按住 Ctrl 松开鼠标后立即松开 Ctrl，检查源文件是否保留。
- [ ] 如果确认指针与操作不一致，在 [drag_out.rs](ext/os-shell/src/drag_out.rs) 的 `GiveFeedback` 中验证能否只调整 VeloFiles 窗口之间的光标反馈。拖到其他应用时保留系统默认反馈。

### 接入 NSH 的拖拽事件

[PR #8490](https://github.com/longbridge/nsh/pull/8490) 已合并，提供拖动位置和松手时的修饰键状态。[NSH #5851](https://github.com/longbridge/nsh/issues/5851) 仍开放，原生光标效果与应用选择复制或移动的能力仍需单独验证。

目前原生拖放预览逐帧调用 `OsShell.externalDragPointer()`。Windows 同应用投放使用 [drag_out.rs](ext/os-shell/src/drag_out.rs) 在 `QueryContinueDrag` 收到鼠标抬起时记录的 `controlAtDrop`，无法确认按键时保留源文件并复制。另有 [App.tsx](App.tsx) 安装的窗口钩子，用于从后台窗口起拖时延迟激活。更新拖放事件后保留该钩子，单独验证后台起拖和普通单击激活。

- [ ] 确认包含新 API 的 NSH 版本，升级本地和 CI 后验证 Windows 行为。
- [ ] 在 [FileDragGhost.tsx](src/components/FileDragGhost.tsx) 使用 `onFileDragOver` 更新预览。验证跨窗口、不同显示缩放比例下的位置，以及鼠标静止时 Ctrl 的变化，再移除逐帧轮询。
- [ ] 验证 `onFileDrop` 携带的 `modifiers.control` 与 `controlAtDrop` 在快速松开 Ctrl 和跨窗口投放时是否一致，再评估是否可以移除原生记录。
- [x] 在 [fileOps.test.tsx](tests/fileOps.test.tsx) 覆盖鼠标抬起后松开或按下 Ctrl、延迟投放回调和按键状态缺失。
- [ ] 在 Windows 实机核对下表。按 Esc 取消后，文件应保持原位，浮动提示和目标高亮应消失。

| 拖入普通文件夹的场景 | 预期结果 |
| --- | --- |
| VeloFiles 内同盘拖动，未按 Ctrl | 移动，源目录不再保留文件 |
| VeloFiles 内同盘拖动，松开鼠标时按住 Ctrl | 复制，源文件保留 |
| VeloFiles 内跨盘拖动 | 默认复制，源文件保留 |
| 从系统资源管理器拖入可复制的文件 | 沿用复制策略，源文件保留 |

### 后续评估

- [ ] 评估读取拖拽来源允许的操作（`allowedEffects`）能否改善外部拖入提示。
- [ ] 分别评估 Shift 强制移动、Alt 创建快捷方式和右键拖放菜单。区分悬停预览与实际传输结果，避免在移动成功前向来源报告成功。

## 已完成的虚拟列表优化

两项均使用 NSH 0.11.1 现有接口，已向维护者反馈并关闭。混合行高的 [10 万行专项测试](tests/listVisibility.test.tsx) 已在无界面和 Windows 原生环境通过。

- [x] [#8519 跨屏框选不再从头扫描](https://github.com/longbridge/nsh/issues/8519#issuecomment-8124799650)（`186efea`）
  - [框选逻辑](src/components/file-list/marqueeSelection.tsx) 保留起始行和行内偏移，空白处用行间边界表示，拖动终点按已挂载行的实际位置判断。
  - [单行命中测试](src/components/file-list/listSources.test.tsx) 中，框选索引 90,000 的一行时，应用侧 `at()` 调用从 90,001 次降至 1 次。[跨屏测试](tests/viewsAndTabs.test.tsx) 从第 3 行右侧空白处拖至第 80 行，起始行回收后仍选中 78 项。
- [x] [#8520 键盘选中项就近滚动](https://github.com/longbridge/nsh/issues/8520#issuecomment-8124803374)（`df57120`）
  - 文件列表和快速启动器通过 [listVisibility.ts](src/components/file-list/listVisibility.ts) 跟踪完全可见的行。已完全可见时保持原位，超出范围时用 `scrollToIndex` 对齐相应边缘。跳到未挂载的索引 90,000 后重复定位，视口保持不动。
  - 若没有完全可见的行，默认对齐起始边。单行高于视口时不保证滚动距离最小。
