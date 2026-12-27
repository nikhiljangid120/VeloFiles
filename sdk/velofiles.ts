import type { Features } from "./features";
import type { JSX } from "nsh";
import type { FileEntry } from "./types";
import type { Platform } from "./platform";
import type { PluginActionContext, PluginSettingSchema } from "./manifest";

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

export interface PluginAPI extends Platform {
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

/** Only the app project augments the legacy v1 bindings. New extensions use PluginAPI. */
export interface LegacyBindings {}
export interface VeloFilesAPI {
  readonly version: "1.1";
  readonly services: LegacyBindings;
  /** Register once, synchronously. Return the disposer from the default export. */
  register(id: string, setup: (api: PluginAPI) => void): () => void;
}
