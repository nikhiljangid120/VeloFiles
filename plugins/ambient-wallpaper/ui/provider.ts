import { getInstalledPlugin, activeVirtualFolderProvider } from "../../compat/host";
import type { InstalledPlugin } from "../../../sdk/types";
export const OFFICIAL_AMBIENT_WALLPAPER_PLUGIN_ID = "official.ambient-wallpaper";
/** Returns the active `official.ambient-wallpaper` plugin record when installed and enabled. */
export function getActiveAmbientWallpaperPlugin(): InstalledPlugin | null {
  const found = getInstalledPlugin(OFFICIAL_AMBIENT_WALLPAPER_PLUGIN_ID);
  return found && found.enabled ? found : null;
}

/** True when the optional `official.ambient-wallpaper` plugin is installed and enabled. */
export function isAmbientWallpaperPluginEnabled(): boolean {
  return getActiveAmbientWallpaperPlugin() !== null;
}
