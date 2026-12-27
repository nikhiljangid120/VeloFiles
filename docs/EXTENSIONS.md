# VeloFiles 扩展开发

独立开发包、插件模板、签名工具以及 API 文档已迁入 [VeloFiles-SDK](https://github.com/shixiaozhong/VeloFiles-SDK)。官方插件与共享库位于 [VeloFiles-Plugins](https://github.com/shixiaozhong/VeloFiles-Plugins)。SDK 版本由各仓库的 sdk.lock 独立锁定。

## 主程序验证

使用 PowerShell 7、Python 3、NSH 0.11.1 和 Rust MSVC。主程序构建只使用当前检出目录。首次构建仍需获取工具链依赖。

~~~powershell
python scripts/sync-sdk.py
nsh check
nsh build
./tests/core-only.ps1
~~~

sdk/ 是只读的源码快照。要升级，先审核 SDK 提交，然后在当前仓库执行以下操作，提交快照与锁文件的变更。

~~~powershell
python scripts/sync-sdk.py --from-repo D:/VeloFiles-SDK --ref <commit>
python scripts/sync-sdk.py
cargo test --locked --manifest-path ext/plugin-host/Cargo.toml
~~~

主程序只保留 TypeScript 接口、Rust 库和共享校验代码。SDK 的签名器和宿主使用相同的归档、权限和签名检查。NSH 界面扩展与宿主共享虚拟机，仅允许受信任的发布者。Rust Worker 使用 AppContainer。

## 端到端测试

在插件仓库运行 ./tests/test-release.ps1 -Destination .nsh/signed，然后执行 ./tests/integration.ps1 -HostRepo <主程序路径> -SignedStage .nsh/signed。插件源码和临时签名配置只写入隔离测试副本。常规宿主 CI 不需要其他仓库。
