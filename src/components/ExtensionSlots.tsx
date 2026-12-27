import type { ViewSlot } from "../../sdk/platform";
import type { FileEntry } from "explorer-fs";
import { type PaneId, isNonDirectoryPath } from "../store";
import { effect } from "nsh";
import { t } from "../i18n";
import { showNotice } from "../store/actionsCore";
import type { PluginActionContext } from "../store/plugins/types";
import {
  activeExtensions, closeExtensionDialog, extensionDialog, visibleCommands, viewsFor,
} from "../store/plugins/extensions/registry";
import { Button, Dialog, Menu, MenuItem } from "../ui";

async function run(command: ReturnType<typeof visibleCommands>[number]) {
  try {
    await command.run();
  } catch (error) {
    showNotice(error instanceof Error ? error.message : String(error), true);
  }
}

export function ExtensionButtons(props: { slot: "toolbar" | "sidebar" }) {
  return (
    <Each of={visibleCommands(props.slot)} key={(c) => c.key}>
      {(c) => (
        <Button label={c().label()} variant="ghost" size="xs" onPress={() => void run(c())} />
      )}
    </Each>
  );
}

export function ExtensionMenu(props: { context?: PluginActionContext }) {
  return (
    <Each of={visibleCommands(props.context ? "context" : "command", props.context)} key={(c) => c.key}>
      {(c) => <MenuItem label={c().label()} icon="puzzle" onSelect={() => void run(c())} />}
    </Each>
  );
}

export function ExtensionCommands() {
  return (
    <If when={visibleCommands("command").length > 0}>
      <Menu trigger={<Button icon="puzzle" label={t("fileList.pluginActions")} variant="ghost" size="xs" />}>
        <ExtensionMenu />
      </Menu>
    </If>
  );
}

export function ExtensionStatus() {
  return (
    <Each of={activeExtensions().filter((e) => e.status)} key={(e) => e.generation}>
      {(owner) => owner().status!()}
    </Each>
  );
}

export function ExtensionDialog(props: { windowId: string }) {
  const current = () => {
    const dialog = extensionDialog();
    return dialog?.window === props.windowId && activeExtensions().includes(dialog.owner) ? dialog : null;
  };
  effect(() => {
    if (extensionDialog()?.window === props.windowId && !current()) closeExtensionDialog();
  });
  return (
    <If when={current()}>
      {(dialog) => (
        <Dialog open={true} title={dialog().title()} onOpenChange={(open) => { if (!open) closeExtensionDialog(); }}>
          {dialog().render(closeExtensionDialog)}
        </Dialog>
      )}
    </If>
  );
}

export function ExtensionSlot(props: { name: "dialogs" | "background" | "search" }) {
  return (
    <Each of={activeExtensions().filter((e) => e.features[props.name])} key={(e) => e.generation}>
      {(owner) => owner().features[props.name]!()}
    </Each>
  );
}

export function EntryOverlay(props: { path: string; iconSize?: number }) {
  return (
    <>
    <PluginViews slot="explorer.overlay" path={props.path} iconSize={props.iconSize} />
    <Each of={activeExtensions().filter((e) => e.features.overlay)} key={(e) => e.generation}>
      {(owner) => owner().features.overlay!(props)}
    </Each>
    </>
  );
}

export function FolderBanners(props: { path: string; pane: PaneId; entries: FileEntry[] }) {
  return (
    <Each of={activeExtensions().filter(({ features: f }) => f.folder
      ? props.path.startsWith(f.folder.prefix)
      : f.banner && !isNonDirectoryPath(props.path))} key={(e) => e.generation}>
      {(owner) => owner().features.folder
        ? owner().features.folder!.banner(props)
        : owner().features.banner!(props)}
    </Each>
  );
}

export function PluginViews(props: { slot: ViewSlot; path?: string; iconSize?: number }) {
  return (
    <Each of={viewsFor(props.slot)} key={(item) => item.key}>
      {(item) => item().render(props)}
    </Each>
  );
}
