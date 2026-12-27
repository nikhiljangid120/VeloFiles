import { computed } from "nsh";
import type { PluginHost } from "plugin-host";
import registry from "../../../plugin-registry.json";
import { seedCatalog, officialCatalog } from "./catalog";
import { getInstalledPlugin, legacyOfficialIds, refreshInstalledPlugins } from "./registry";
import {
  disabledPluginIds, migratedIds, markReplaced,
  setPluginEnabled,
} from "./settings";
import type { InstalledPlugin } from "./types";

function replacementsFor(id: string) {
  return registry.migrations.filter((m) => m.to === id && legacyOfficialIds().includes(m.from)
    && !migratedIds().includes(m.from)).map((m) => m.from);
}

// Only IDs shipped in the built-in catalog can offer a replacement. Never use
// a name, URL, permission list or any executable contribution from an old manifest.
export const pendingPluginMigrations = computed(() => {
  const ids = new Set(legacyOfficialIds());
  const disabled = new Set(disabledPluginIds());
  const pending = [];
  for (const seed of seedCatalog) {
    if (getInstalledPlugin(seed.id)) continue;
    const sourceId = ids.has(seed.id) ? seed.id : replacementsFor(seed.id)[0];
    if (!sourceId) continue;
    const item = officialCatalog().find((entry) => entry.id === seed.id) ?? seed;
    pending.push({ item, sourceId, wasEnabled: !disabled.has(sourceId) });
  }
  return pending;
});

export function needsPluginMigration(id: string): boolean {
  return pendingPluginMigrations().some(({ item }) => item.id === id);
}

export async function commitPluginInstall(
  id: string,
  commit: () => ReturnType<typeof PluginHost.installPluginArchive>,
): Promise<InstalledPlugin> {
  // Capture the source before the host swaps directories. A concurrent refresh
  // may already see the signed replacement by the time commit returns.
  const migration = pendingPluginMigrations().find(({ item }) => item.id === id);
  const aliases = replacementsFor(id);
  const existing = getInstalledPlugin(id);
  const rec = await commit();
  if (rec.verifiedOfficial && aliases.length) {
    markReplaced(id, aliases, migration && aliases.includes(migration.sourceId)
      ? { id: migration.sourceId, enabled: migration.wasEnabled } : undefined);
  } else if (!migration && !existing) {
    setPluginEnabled(id, true);
  }
  await refreshInstalledPlugins();
  const installed = getInstalledPlugin(id);
  if (!installed) throw new Error(`Plugin “${id}” installed but failed manifest verification.`);
  return installed;
}
