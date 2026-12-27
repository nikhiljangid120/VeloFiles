import { batch, signal, Storage } from "nsh";
import { PluginHost } from "plugin-host";
import { logWarn } from "../../logger";
import { type InstalledPlugin, type PluginManifest } from "./types";

interface PersistedPluginPrefs {
  disabledIds?: string[];
  settings?: Record<string, Record<string, string | number | boolean>>;
  legacyPreviewReplaced?: boolean;
}

const PLUGINS_STORAGE_KEY = "explorer.plugins.v1";
const _disabledPluginIds = signal<string[]>([]);
const _pluginSettings = signal<Record<string, Record<string, string | number | boolean>>>({});
const _legacyPreviewReplaced = signal(false);

export const disabledPluginIds = () => _disabledPluginIds();
export const legacyPreviewReplaced = () => _legacyPreviewReplaced();

export function markPreviewReplaced(replacement: string, previous?: { id: string; enabled: boolean }) {
  _legacyPreviewReplaced.set(true);
  if (previous) {
    _pluginSettings.update((prev) => ({
      ...prev,
      [replacement]: { ...prev[previous.id], ...prev[replacement] },
    }));
    setPluginEnabled(replacement, previous.enabled);
  } else {
    persistPluginPrefs();
  }
}

function persistPluginPrefs(): void {
  const payload: PersistedPluginPrefs = {
    disabledIds: _disabledPluginIds(),
    settings: _pluginSettings(),
    legacyPreviewReplaced: _legacyPreviewReplaced(),
  };
  void Storage.setItem(PLUGINS_STORAGE_KEY, JSON.stringify(payload)).catch((err) => {
    logWarn("plugins", "Failed to persist plugin preferences", err);
  });
}

export const settingsHydrated: Promise<void> = Storage.getItem(PLUGINS_STORAGE_KEY)
  .then((raw) => {
    if (raw) {
      try {
        const saved = JSON.parse(raw) as PersistedPluginPrefs;
        batch(() => {
          _legacyPreviewReplaced.set(saved.legacyPreviewReplaced === true);
          if (Array.isArray(saved.disabledIds)) {
            _disabledPluginIds.set(
              saved.disabledIds.filter((id): id is string => typeof id === "string"),
            );
          }
          if (saved.settings && typeof saved.settings === "object") {
            _pluginSettings.set(saved.settings);
          }
        });
      } catch {
        // Ignore corrupt saved plugin prefs.
      }
    }
  })
  .catch(() => {});

export function setPluginEnabled(pluginId: string, enabled: boolean): void {
  const cur = new Set(_disabledPluginIds());
  if (enabled) {
    cur.delete(pluginId);
  } else {
    cur.add(pluginId);
    try {
      PluginHost.stopService(pluginId);
    } catch {
      // Non-service plugins have no running daemon.
    }
  }
  _disabledPluginIds.set(Array.from(cur));
  persistPluginPrefs();
}

export function adoptPluginSettings(id: string, values: Record<string, string | number | boolean>) {
  if (!Object.keys(values).length) return;
  _pluginSettings.update((prev) => ({ ...prev, [id]: { ...values, ...prev[id] } }));
  persistPluginPrefs();
}

export function getSavedPluginSettingValue(
  pluginId: string,
  key: string,
): string | number | boolean | undefined {
  return _pluginSettings()[pluginId]?.[key];
}

export function getPluginSettingValue(
  plugin: InstalledPlugin | PluginManifest,
  key: string,
): string | number | boolean | undefined {
  const manifest = "manifest" in plugin ? plugin.manifest : plugin;
  const saved = _pluginSettings()[manifest.id]?.[key];
  if (saved !== undefined) return saved;
  const schema = manifest.contributes?.settings?.find((s) => s.key === key);
  return schema?.default;
}

export function getResolvedPluginSettings(
  plugin: InstalledPlugin | PluginManifest,
): Record<string, string | number | boolean> {
  const manifest = "manifest" in plugin ? plugin.manifest : plugin;
  const out: Record<string, string | number | boolean> = {};
  for (const s of manifest.contributes?.settings ?? []) {
    const v = getPluginSettingValue(manifest, s.key);
    if (v !== undefined) {
      out[s.key] = v;
    }
  }
  return out;
}

export function setPluginSettingValue(
  pluginId: string,
  key: string,
  value: string | number | boolean,
  options: { persist?: boolean } = {},
): void {
  _pluginSettings.update((prev) => ({
    ...prev,
    [pluginId]: {
      ...(prev[pluginId] ?? {}),
      [key]: value,
    },
  }));
  if (options.persist !== false) {
    persistPluginPrefs();
  }
}
