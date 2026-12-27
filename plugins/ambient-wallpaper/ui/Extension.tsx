import { Background } from "./Background";
import {
  syncWallpaper,
  wallpaperHasImage,
  wallpaperPluginActive,
  wallpaperSurfaceOpacity,
  cleanupAmbientWallpaperTimers,
} from "./ambientWallpaper";
import { setPluginSettingValue } from "../../compat/host";
import { createPanel } from "./Settings";
import { batch } from "nsh";
import { bindHost } from "../../compat/host";

import type { VeloFilesAPI } from "../../../sdk/velofiles";

export default function activate(api: VeloFilesAPI) {
  bindHost(api.services);
  return api.register("official.ambient-wallpaper", (plugin) => {
    plugin.registerSettings(createPanel());
    plugin.contribute({
      sync: syncWallpaper,
      stop: cleanupAmbientWallpaperTimers,
      background: Background,
      translucent: wallpaperHasImage,
      tint: () => wallpaperPluginActive() ? wallpaperSurfaceOpacity() / 100 : undefined,
      onResult({ plugin, action, entries }, result) {
        const mode = result.wallpaperMode;
        if (action.effect === "wallpaper" && entries.length === 1 &&
            ((mode === "folder" && entries[0].isDir) || (mode === "image" && !entries[0].isDir))) {
          batch(() => {
            setPluginSettingValue(plugin.id, mode === "folder" ? "folderPath" : "imagePath",
              entries[0].path, { persist: false });
            setPluginSettingValue(plugin.id, "sourceMode", mode);
          });
        }
      },
    });
  });
}
