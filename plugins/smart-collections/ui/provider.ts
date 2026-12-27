import { getInstalledPlugin, activeVirtualFolderProvider } from "../../../sdk/host";
import type { InstalledPlugin } from "../../../sdk/types";
export const OFFICIAL_SMART_COLLECTIONS_PLUGIN_ID = "official.smart-collections";
export const activeSmartCollectionsPlugin = () =>
  activeVirtualFolderProvider(OFFICIAL_SMART_COLLECTIONS_PLUGIN_ID, "smart", "collections-v1");
export const smartCollectionsEnabled = () => activeSmartCollectionsPlugin() !== null;
