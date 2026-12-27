# 插件市场和发布

[官方插件仓库](https://github.com/shixiaozhong/VeloFiles-Plugins) 管理各插件的源码、版本、签名包和 plugin-registry 分支。详见[协议与发布步骤](https://github.com/shixiaozhong/VeloFiles-Plugins/blob/main/docs/PLUGINS.md)和[宿主开发说明](EXTENSIONS.md)。

主程序按 plugin-registry.json 固定发布源。新仓库首次发布会创建索引。迁移时保留旧仓库发布与索引，避免破坏旧客户端。previousRepositories 仅用于官方历史包和新索引不可用时的回退。新旧来源均须通过资产名、版本路径、摘要以及宿主签名校验。切换仓库不改变签名身份。旧客户端仍只访问旧索引，无法自动发现仅发布在新仓库中的版本。

默认源码构建不扫描插件目录。发布时 scripts/snapshot-registry.py 为两个 Windows 架构提供相同的可选市场快照。网络不可用时可使用空索引，格式错误的索引会使构建失败。手动构建可指定 VELOFILES_PLUGIN_REGISTRY 为历史快照的绝对路径，或者运行 python scripts/snapshot-registry.py .nsh/empty.json --offline 生成空快照。开发版可从 .nsh/plugins/catalog.dev.json 读取本地索引。
