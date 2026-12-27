import type { Features } from "../../../../sdk/features";
import { computed, signal, type JSX } from "nsh";
import type { FileEntry } from "explorer-fs";
import type { Command, PluginAPI, Render, SettingsPanel, VeloFilesAPI } from "../../../../sdk/velofiles";
import { currentPath, selectedEntries } from "../../tabs";
import { currentWindowId } from "../../windows";
import { getMatchingPluginActions, invokePluginAction } from "../actions";
import { getInstalledPlugin } from "../registry";
import { getResolvedPluginSettings, setPluginSettingValue } from "../settings";
import type { PluginActionContext } from "../types";
import { panelServices } from "./services";

export type Slot = "toolbar" | "sidebar" | "command" | "context";
interface Contributions {
  features: Features;
  id: string;
  generation: number;
  commands: (Command & { slot: Slot; contexts?: PluginActionContext[] })[];
  previews: { extensions: string[]; render: (file: FileEntry) => JSX.Element }[];
  status?: Render;
  settings?: SettingsPanel & { generation: number };
}
let generation = 0;
const registered = signal<Contributions[]>([]);
const ready = signal<Record<string, number>>({});
export const extensionDialog = signal<{
  owner: Contributions;
  window: string;
  title: () => string;
  render: (close: () => void) => JSX.Element;
} | null>(null);
export const closeExtensionDialog = () => extensionDialog.set(null);

export function setReady(id: string, build?: number) {
  ready.update((old) => ({ ...old, [id]: build ?? 0 }));
}
export const activeExtensions = computed(() => registered().filter((owner) => {
  const plugin = getInstalledPlugin(owner.id);
  return plugin?.enabled && plugin.manifest.official && plugin.manifest.ui?.build === ready()[owner.id]
    && !!ready()[owner.id] && (owner.features.available?.() ?? true);
}));

export function visibleCommands(slot: Slot, context?: PluginActionContext) {
  return activeExtensions().flatMap((owner) => owner.commands.filter((item) =>
    item.slot === slot && (!context || item.contexts?.includes(context)) && (item.when?.() ?? true))
    .map((item) => ({ ...item, key: owner.generation + ":" + item.id, owner })));
}

export function previewFor(extension: string) {
  const ext = extension.replace(/^\./, "").toLowerCase();
  for (const owner of activeExtensions()) {
    const preview = owner.previews.find((p) => p.extensions.includes(ext));
    if (preview) return { ...preview, generation: owner.generation };
  }
  return null;
}

export function settingsPanel(id: string) {
  return activeExtensions().find((item) => item.id === id)?.settings;
}

export function registration(id: string) {
  return registered().find((item) => item.id === id);
}
export function restoreRegistration(id: string, previous?: Contributions) {
  registered.update((items) => [...items.filter((item) => item.id !== id), ...(previous ? [previous] : [])]);
}

function register(id: string, setup: (api: PluginAPI) => void) {
  if (!/^official\.[a-z0-9-]+$/.test(id)) throw new Error("Invalid extension owner");
  const owner: Contributions = { id, generation: ++generation, features: {}, commands: [], previews: [] };
  const requireActive = () => {
    const plugin = getInstalledPlugin(id);
    if (!plugin || !activeExtensions().includes(owner)) throw new Error("Inactive extension: " + id);
    return plugin;
  };
  function add(slot: Slot, command: Command, contexts?: PluginActionContext[]) {
    if (!command.id || owner.commands.some((c) => c.slot === slot && c.id === command.id)) {
      throw new Error("Invalid or duplicate command");
    }
    owner.commands.push({ ...command, slot, contexts, run: () => {
      requireActive();
      return command.run();
    } });
  }
  setup({
    contribute(features) { owner.features = features; },
    registerSettings(render, replaces) { owner.settings = { render, replaces, generation: owner.generation }; },
    registerCommand: (c) => add("command", c),
    registerToolbar: (c) => add("toolbar", c),
    registerSidebar: (c) => add("sidebar", c),
    registerContextMenu: (c, contexts) => add("context", c, contexts),
    registerStatusBar(render) { owner.status = render; },
    registerPreview(extensions, render) {
      owner.previews.push({ extensions: extensions.map((ext) => ext.replace(/^\./, "").toLowerCase()), render });
    },
    openDialog(title, render) {
      requireActive();
      extensionDialog.set({ owner, title, render, window: currentWindowId() });
    },
    getSelection() {
      if (!activeExtensions().includes(owner)) return [];
      return selectedEntries().map((entry) => ({ ...entry }));
    },
    getSettings: () => activeExtensions().includes(owner) ? getResolvedPluginSettings(requireActive()) : {},
    settingSchema: () => activeExtensions().includes(owner) ? requireActive().manifest.contributes?.settings ?? [] : [],
    setSetting(key, value) {
      const schema = requireActive().manifest.contributes?.settings?.find((s) => s.key === key);
      if (!schema || (schema.type === "select" ? !schema.options?.some((opt) => opt.value === value)
        : typeof value !== schema.type)) throw new Error("Invalid plugin setting: " + key);
      setPluginSettingValue(id, key, value);
    },
    async invokeAction(actionId) {
      requireActive();
      const entries = selectedEntries();
      const context = !entries.length ? "background" : entries.every((e) => e.isDir) ? "dir" : "file";
      const match = getMatchingPluginActions(context, entries)
        .find((m) => m.plugin.id === id && m.action.id === actionId);
      if (!match) throw new Error("Action unavailable for this selection");
      await invokePluginAction(match, context, entries, currentPath());
    },
  });
  restoreRegistration(id, owner);
  return () => {
    if (registration(id) === owner) restoreRegistration(id);
    if (extensionDialog()?.owner === owner) closeExtensionDialog();
  };
}

export function createAPI(): VeloFilesAPI {
  return { services: panelServices(), register };
}
