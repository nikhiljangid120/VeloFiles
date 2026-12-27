import { getInstalledPlugin, activeVirtualFolderProvider } from "../../compat/host";
import type { InstalledPlugin } from "../../../sdk/types";
export const OFFICIAL_SMART_ORGANIZE_PLUGIN_ID = "official.smart-organize";
export function activeOrganizerPlugin() {
  const plugin = getInstalledPlugin(OFFICIAL_SMART_ORGANIZE_PLUGIN_ID);
  if (!plugin?.enabled || !plugin.manifest.official ||
      !plugin.manifest.permissions?.includes("fs:read") ||
      !plugin.manifest.permissions.includes("fs:write")) return null;
  return plugin;
}

export const tidyEnabled = () => activeOrganizerPlugin() !== null;
