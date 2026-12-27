import { Text, View } from "nsh";
import type { VeloFilesAPI } from "../../../sdk/velofiles";

export default function activate(api: VeloFilesAPI) {
  return api.register("official.selection-info", (plugin) => {
    const title = () => plugin.i18n.text("Selection info", "选择信息");
    const summary = () => {
      const count = plugin.workspace.getSelection().length;
      return plugin.i18n.text(count + " selected", "已选 " + count + " 项");
    };
    const command = {
      id: "selection-info",
      label: title,
      run() {
        plugin.ui.openDialog(title, () => (
          <View class="gap-2">
            <Text class="text-foreground">{summary()}</Text>
            <Each of={plugin.workspace.getSelection().slice(0, 10)} key={(file) => file.path}>
              {(file) => <Text class="text-muted-foreground">{file().name}</Text>}
            </Each>
          </View>
        ));
      },
    };
    plugin.registerToolbar(command);
    plugin.registerContextMenu(command, ["file", "dir"]);
    plugin.registerStatusBar(() => <Text class="text-muted-foreground">{summary()}</Text>);
  });
}
