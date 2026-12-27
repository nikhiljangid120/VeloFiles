import { effect, untracked } from "nsh";
import type { FileEntry } from "explorer-fs";
import { logWarn } from "../../../logger";
import { surfaceBackdropTranslucent } from "../../prefs";
import { activeExtensions } from "./registry";

export const features = () => activeExtensions().map((owner) => owner.features);
export const featureFor = (id: string) => activeExtensions().find((owner) => owner.id === id)?.features;
export function extensionService<T>(id: string, name: string) {
  return featureFor(id)?.services?.[name] as T | undefined;
}
export const chromeTranslucent = () => surfaceBackdropTranslucent() || features().some((f) => f.translucent?.());
export const extensionTint = () => features().find((f) => f.tint)?.tint?.();
export const activeModal = () => features().flatMap((f) => f.modals ?? []).find(([open]) => open());
export const folderProviders = () => features().flatMap((f) => f.folder ? [f.folder] : []);
export const folderFor = (path: string) => folderProviders().find((f) => path.startsWith(f.prefix));
export const folderInfo = (path: string) => folderFor(path)?.describe(path);
export const isProviderPath = (path: string) => !!folderFor(path);
export const rendererFor = (entry?: FileEntry | null) =>
  entry ? features().find((f) => f.preview?.matches(entry))?.preview : undefined;
export const beforeDelete = async (paths: string[]) => {
  for (const f of features()) await f.beforeDelete?.(paths);
};

type Owner = ReturnType<typeof activeExtensions>[number];
const running = new Map<Owner, Promise<void>>();
function stop(owner: Owner) {
  running.delete(owner);
  try { owner.features.stop?.(); }
  catch (err) { logWarn(owner.id, "Extension cleanup failed", err); }
}
export function stopFeatures() {
  for (const owner of running.keys()) stop(owner);
}

export function reconcileFeatures(closeTabs?: (prefix: string) => void) {
  const active = activeExtensions();
  untracked(() => {
    for (const owner of running.keys()) {
      if (active.includes(owner)) continue;
      stop(owner);
      const prefix = owner.features.folder?.prefix;
      if (prefix && !active.some((o) => o.features.folder?.prefix === prefix)) closeTabs?.(prefix);
    }
    for (const owner of active) {
      if (running.has(owner)) continue;
      try {
        const started = owner.features.start?.();
        running.set(owner, Promise.resolve(started).catch((err) => logWarn(owner.id, "Extension startup failed", err)));
      } catch (err) { logWarn(owner.id, "Extension startup failed", err); }
    }
  });
  return Promise.all(running.values());
}

export function observeDirectory(channel: () => string, path: () => string, entries: () => FileEntry[]) {
  effect(() => {
    const dispose: (() => void)[] = [];
    for (const f of features()) {
      if (!f.observeDirectory) continue;
      const dir = path();
      if (dir && !dir.includes("://")) dispose.push(f.observeDirectory(dir, entries(), channel()));
    }
    return () => { for (const fn of dispose) fn(); };
  });
}
