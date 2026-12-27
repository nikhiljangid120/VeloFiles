# VeloFiles 待办

## Windows 文件拖放

### 先验证鼠标指针和操作是否一致

拖动文件时，鼠标箭头旁的「＋」表示复制。跟随鼠标的「移动到…」「复制到…」浮动提示由 VeloFiles 绘制。两者需要分别观察，再对照松手后文件的实际去向。

- [ ] 用临时文件在同一窗口和两个 VeloFiles 窗口之间分别测试。拖到同盘的另一个文件夹，确认提示为「移动到」时，鼠标旁是否仍有「＋」。
- [ ] 让鼠标停在同一个文件夹上，反复按下和松开 Ctrl。记录指针、浮动提示是否同步切换。按住 Ctrl 松开鼠标后立即松开 Ctrl，检查源文件是否保留。
- [ ] 如果确认指针与操作不一致，在 [drag_out.rs](ext/os-shell/src/drag_out.rs) 的 `GiveFeedback` 中验证能否只调整 VeloFiles 窗口之间的光标反馈。拖到其他应用时保留系统默认反馈。

### 接入 NSH 的拖拽事件

跟踪 [NSH #5851](https://github.com/longbridge/nsh/issues/5851) 和 [PR #8490](https://github.com/longbridge/nsh/pull/8490)。该方案提供拖动位置和按键状态，原生光标效果仍需单独验证。

- [ ] 确认包含新 API 的 NSH 版本，升级本地和 CI 后验证 Windows 行为。
- [ ] 在 [FileDragGhost.tsx](src/components/FileDragGhost.tsx) 使用 `onFileDragOver` 更新预览。验证跨窗口、不同显示缩放比例下的位置，以及鼠标静止时 Ctrl 的变化，再移除逐帧轮询。
- [ ] 从 [externalDrop.ts](src/components/externalDrop.ts) 将 `onFileDrop` 携带的 `modifiers.control` 传给 [actionsTransfer.ts](src/store/actionsTransfer.ts)，避免松手后重新读取 Ctrl 导致复制变成移动。
- [ ] 在 [fileOps.test.tsx](tests/fileOps.test.tsx) 补充回归测试，并在 Windows 实机核对下表。按 Esc 取消后，文件应保持原位，浮动提示和目标高亮应消失。

| 拖入普通文件夹的场景 | 预期结果 |
| --- | --- |
| VeloFiles 内同盘拖动，未按 Ctrl | 移动，源目录不再保留文件 |
| VeloFiles 内同盘拖动，松开鼠标时按住 Ctrl | 复制，源文件保留 |
| VeloFiles 内跨盘拖动 | 默认复制，源文件保留 |
| 从系统资源管理器拖入可复制的文件 | 沿用复制策略，源文件保留 |

### 后续评估

- [ ] 评估读取拖拽来源允许的操作（`allowedEffects`）能否改善外部拖入提示。
- [ ] 分别评估 Shift 强制移动、Alt 创建快捷方式和右键拖放菜单。区分悬停预览与实际传输结果，避免在移动成功前向来源报告成功。
