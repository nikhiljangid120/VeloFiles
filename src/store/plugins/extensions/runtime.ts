import { isOfficialId } from "../official";
import app from "../../../../nsh.json";
import { prefsHydrated } from "../../prefs";
import { appInfo } from "nsh";
import { Extensions } from "nsh/extensions";
import { PluginHost } from "plugin-host";
import { logWarn } from "../../../logger";
import { getInstalledPlugin, installedPlugins, pluginsHydrated, pluginsLoaded, refreshInstalledPlugins } from "../registry";
import type { PluginManifest } from "../types";
import { createAPI, registration, restoreRegistration, setReady } from "./registry";

type Factory = (api: ReturnType<typeof createAPI>) => () => void;
let testSources: Record<string, Factory> = {};
export function provideTestSources(sources: Record<string, Factory>) {
  if (!appInfo().development) return;
  testSources = sources;
  // Unit fixtures also exercise plugin domain functions outside mounted windows.
  // Registration alone grants no active capabilities until a verified build is ready.
  for (const activate of Object.values(sources)) activate(createAPI());
}

const prefix = app.id + ".";
const extensionId = (id: string) => prefix + id;
let starting: Promise<void> | undefined;

async function load(manifest: PluginManifest, approval: string) {
  const { id, ui } = manifest;
  if (!ui) return;
  const previous = registration(id);
  const bytes = await PluginHost.readPluginUi(id, approval);
  try {
    const result = await Extensions.install(bytes);
    if (!result.ok || result.id !== extensionId(id) || !registration(id) || registration(id) === previous) {
      throw new Error(String(result.error ?? "Extension did not register: " + id));
    }
    setReady(id, ui.build, manifest);
  } catch (err) {
    restoreRegistration(id, previous);
    // Only the headless test entry provides source factories.
    if (appInfo().development && String(err).includes("the app has no valid host extension configuration")) {
      const activate = testSources[id];
      if (!activate) throw err;
      activate(createAPI());
      setReady(id, ui.build, manifest);
      return;
    }
    throw err;
  }
}

async function remove(id: string) {
  const target = extensionId(id);
  if (Extensions.list().some((e) => e.id === target)) await Extensions.uninstall(target);
  restoreRegistration(id);
  setReady(id);
}

async function start() {
  await Promise.all([pluginsHydrated, prefsHydrated]);
  // Never activate cached UI without its verified official package.
  if (pluginsLoaded()) {
    for (const entry of Extensions.list()) {
      if (!entry.id.startsWith(prefix)) continue;
      const id = entry.id.slice(prefix.length);
      if (!isOfficialId(id) || !getInstalledPlugin(id)?.manifest.ui) await remove(id);
    }
  } else {
    // A failed inventory scan is not evidence that the packages were removed.
    return;
  }
  // NSH owns one VM for all explorer windows. Resolve packages once per process.
  const results = await Extensions.activate(createAPI());
  const list = Extensions.list();
  for (const plugin of installedPlugins()) {
    const { id, manifest, approval } = plugin;
    if (!manifest.ui || !approval) continue;
    try {
      const match = list.find((e) => e.id === extensionId(id));
      if (match?.build === manifest.ui.build && match.version === manifest.version &&
          results.some((r) => r.id === match.id && r.ok) && registration(id)) {
        setReady(id, match.build);
      } else {
        await load(manifest, approval);
      }
      await PluginHost.finishPluginUi(id, approval, true);
    } catch (err) {
      logWarn("plugins", "Failed to activate " + id, err);
      try {
        // A process exit between the directory swap and activation leaves a backup.
        await PluginHost.finishPluginUi(id, approval, null);
        await refreshInstalledPlugins();
        const restored = getInstalledPlugin(id);
        if (restored?.manifest.ui && restored.approval && restored.approval !== approval) {
          const running = Extensions.list().find((e) => e.id === extensionId(id));
          if (running?.build === restored.manifest.ui.build && registration(id)) setReady(id, running.build);
          else await load(restored.manifest, restored.approval);
        }
      } catch (recovery) {
        logWarn("plugins", "Failed to recover " + id, recovery);
      }
    }
  }
}

export function startExtensions() {
  return starting ??= start();
}

// Serialize the two stores, including installs from Quick Look and settings.
let tail: Promise<unknown> = Promise.resolve();
export function withPluginLock<T>(work: () => Promise<T>): Promise<T> {
  const task = tail.then(work);
  tail = task.catch(() => {});
  return task;
}

export async function installWithUI(
  manifest: PluginManifest, commit: () => ReturnType<typeof PluginHost.installPluginArchive>,
) {
  const { id, ui } = manifest;
  const old = getInstalledPlugin(id)?.manifest.ui;
  if (ui || old) await startExtensions();
  const record = await commit();
  if (ui) {
    try {
      await load(manifest, record.approval);
    } catch (err) {
      await PluginHost.finishPluginUi(id, record.approval, false);
      await refreshInstalledPlugins();
      throw err;
    }
    await PluginHost.finishPluginUi(id, record.approval, true);
  } else if (old) {
    await remove(id);
  }
  return record;
}

export async function uninstallWithUI(id: string) {
  const plugin = getInstalledPlugin(id);
  if (plugin?.manifest.ui) {
    await startExtensions();
    await remove(id);
  }
  try {
    await PluginHost.uninstallPlugin(id);
  } catch (err) {
    if (plugin?.manifest.ui && plugin.approval) await load(plugin.manifest, plugin.approval);
    throw err;
  } finally {
    await refreshInstalledPlugins();
  }
}
