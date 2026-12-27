import { View } from "nsh";
import type { VeloFilesAPI } from "../../../sdk/velofiles";

export default function activate(api: VeloFilesAPI) {
  const { Text, localizedPluginText } = api.services;
  return api.register("official.selection-info", (plugin) => {
    const title = () => localizedPluginText("Selection info", "选择信息");
    const summary = () => {
      const count = plugin.getSelection().length;
      return localizedPluginText(count + " selected", "已选 " + count + " 项");
    };
    const command = {
      id: "selection-info",
      label: title,
      run() {
        plugin.openDialog(title, () => (
          <View class="gap-2">
            <Text variant="setting" class="text-foreground">{summary()}</Text>
            <Each of={plugin.getSelection().slice(0, 10)} key={(file) => file.path}>
              {(file) => <Text class="text-muted-foreground">{file().name}</Text>}
            </Each>
          </View>
        ));
      },
    };
    plugin.registerToolbar(command);
    plugin.registerContextMenu(command, ["file", "dir"]);
    plugin.registerStatusBar(() => <Text variant="detail" class="text-muted-foreground">{summary()}</Text>);
  });
}
