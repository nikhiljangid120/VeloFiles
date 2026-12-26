// Exercise the plugin settings and editor without downloading plugin packages.
import { mount, View } from "nsh";
import { PathPickerDialog } from "../../src/components/PathPickerDialog";
import { SmartCollectionDialog } from "../../src/components/SmartCollectionDialog";
import { AmbientWallpaperPluginSettings } from "../../src/components/settings/AmbientWallpaperPluginSettings";
import { openCreateSmartCollectionDialog } from "../../src/store";
import { Button } from "../../src/ui";

mount(() => (
  <View class="flex-1 bg-background p-4">
    <Button label="Create collection" onPress={() => openCreateSmartCollectionDialog()} />
    <AmbientWallpaperPluginSettings />
    <SmartCollectionDialog />
    <PathPickerDialog />
  </View>
));
