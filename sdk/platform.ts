import type { JSX } from "nsh";
import type { DirListing, FileEntry } from "./types";
import type { Command, Render } from "./velofiles";

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type Dispose = () => void;
export const VIEW_SLOTS = [
  "titlebar.left", "titlebar.right", "toolbar.leading", "toolbar.trailing",
  "addressbar.leading", "addressbar.trailing", "sidebar.sections", "sidebar.footer",
  "explorer.header", "explorer.footer", "explorer.overlay", "details.sections",
  "statusbar.left", "statusbar.right", "window.background", "window.dialogs",
  "home.sections", "settings.sections",
] as const;
export type ViewSlot = typeof VIEW_SLOTS[number];
export interface View {
  id: string;
  slot: ViewSlot;
  priority?: number;
  when?: () => boolean;
  render(context: { path?: string; iconSize?: number }): JSX.Element;
}
export interface Events {
  "workspace.selectionChanged": readonly FileEntry[];
  "workspace.directoryChanged": string;
  "workspace.directoriesDirty": readonly string[];
  "tab.activated": string;
  "window.focused": string;
  "theme.changed": string;
  "locale.changed": string;
  "file.created": string;
  "file.renamed": { from: string; to: string };
  "file.deleted": readonly string[];
}
export interface Platform {
  readonly id: string;
  readonly ui: {
    registerView(view: View): void;
    openDialog(title: () => string, render: (close: Dispose) => JSX.Element): void;
    registerSettings(render: Render, replaces?: string[]): void;
  };
  readonly workspace: {
    getSelection(): readonly FileEntry[];
    currentDirectory(): string;
    openTab(path: string): void;
  };
  readonly fs: { readDirectory(path: string, includeHidden?: boolean): Promise<DirListing> };
  readonly history: { canUndo(): boolean; canRedo(): boolean };
  readonly tasks: { run<T>(label: string, work: () => Promise<T>): Promise<T> };
  readonly window: { notify(text: string, error?: boolean): void };
  readonly i18n: { locale(): string; text(en: string, zh?: string): string };
  readonly commands: {
    register(command: Command): void;
    execute(id: string): Promise<void>;
  };
  readonly events: { on<K extends keyof Events>(name: K, handler: (data: Events[K]) => void): Dispose };
  readonly storage: {
    get(key: string): Promise<Json | undefined>;
    set(key: string, value: Json): Promise<void>;
    remove(key: string): Promise<void>;
  };
  readonly settings: {
    read(): Record<string, string | number | boolean>;
    set(key: string, value: string | number | boolean): void;
  };
  readonly native: {
    invoke(method: string, params?: Json, timeoutMs?: number): Promise<Json>;
    runAction(id: string): Promise<void>;
  };
  readonly services: {
    provide(name: string, version: string, implementation: object): void;
    require(name: string, range: string): void;
    resolve<T extends object>(name: string, range: string): T | undefined;
  };
}
