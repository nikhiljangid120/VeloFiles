import { legacyPreference } from "../preferences/persistence";
import registry from "../../../plugin-registry.json";
import { batch, signal, Storage } from "nsh";
import { PluginHost } from "plugin-host";
import { logWarn } from "../../logger";
import { type InstalledPlugin, type PluginManifest } from "./types";

interface PersistedPluginPrefs {
  disabledIds?: string[];
  settings?: Record<string, Record<string, string | number | boolean>>;
  migratedIds?: string[];
}

const PLUGINS_STORAGE_KEY = "explorer.plugins.v1";
const _disabledPluginIds = signal<string[]>([]);
const _pluginSettings = signal<Record<string, Record<string, string | number | boolean>>>({});
const _migratedIds = signal<string[]>([]);

export const disabledPluginIds = () => _disabledPluginIds();
export const migratedIds = () => _migratedIds();

export function markReplaced(replacement: string, sources: string[], previous?: { id: string; enabled: boolean }) {
  _migratedIds.update((old) => [...new Set([...old, ...sources])]);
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
    migratedIds: migratedIds(),
    ...Object.fromEntries(registry.migrations.filter((m) => m.legacyFlag && migratedIds().includes(m.from))
      .map((m) => [m.legacyFlag, true])),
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
          const old = registry.migrations.filter((m) => m.legacyFlag &&
            (saved as Record<string, unknown>)[m.legacyFlag] === true).map((m) => m.from);
          _migratedIds.set(Array.from(new Set([...old, ...(Array.isArray(saved.migratedIds)
            ? saved.migratedIds.filter((id) => typeof id === "string") : [])])));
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

export function importPluginPreferences(id: string) {
  const mapping = registry.imports.find((entry) => entry.id === id)?.preferences;
  if (!mapping) return;
  const values: Record<string, string | number | boolean> = {};
  for (const [source, key] of Object.entries(mapping)) {
    if (!key || getSavedPluginSettingValue(id, key) !== undefined) continue;
    const value = legacyPreference(source);
    if (typeof value === "string" || typeof value === "boolean" || typeof value === "number") {
      values[key] = value;
    }
  }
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
