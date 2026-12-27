import { getInstalledPlugin, activeVirtualFolderProvider } from "../../compat/host";
import type { InstalledPlugin } from "../../../sdk/types";
export const OFFICIAL_GIT_PLUGIN_ID = "official.git-integration";
/** Returns the active `official.git-integration` plugin record when installed and enabled. */
export function getActiveGitPlugin(): InstalledPlugin | null {
  const found = getInstalledPlugin(OFFICIAL_GIT_PLUGIN_ID);
  return found && found.enabled ? found : null;
}

/** True when the optional `official.git-integration` plugin is installed and enabled. */
export function isGitPluginActive(): boolean {
  return getActiveGitPlugin() !== null;
}
