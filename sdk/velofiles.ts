import type { Features } from "./features";
import type { JSX } from "nsh";
import type { FileEntry } from "explorer-fs";
import type { PanelServices } from "../src/store/plugins/extensions/services";
import type { PluginActionContext, PluginSettingSchema } from "../src/store/plugins/types";

export type Render = () => JSX.Element;
export interface SettingsPanel {
  render: Render;
  /** Omit to replace all schema rows. An empty list keeps all rows. */
  replaces?: string[];
}

export interface Command {
  id: string;
  label: () => string;
  run: () => void | Promise<void>;
  when?: () => boolean;
}

export interface PluginAPI {
  contribute(features: Features): void;
  registerSettings(render: Render, replaces?: string[]): void;
  registerToolbar(command: Command): void;
  registerSidebar(command: Command): void;
  registerStatusBar(render: Render): void;
  registerContextMenu(command: Command, contexts: PluginActionContext[]): void;
  registerPreview(extensions: string[], render: (entry: FileEntry) => JSX.Element): void;
  registerCommand(command: Command): void;
  openDialog(title: () => string, render: (close: () => void) => JSX.Element): void;
  getSelection(): readonly FileEntry[];
  getSettings(): Record<string, string | number | boolean>;
  settingSchema(): readonly PluginSettingSchema[];
  setSetting(key: string, value: string | number | boolean): void;
  invokeAction(id: string): Promise<void>;
}

export interface VeloFilesAPI {
  readonly services: PanelServices;
  /** Register once, synchronously. Return the disposer from the default export. */
  register(id: string, setup: (api: PluginAPI) => void): () => void;
}
