// Exercise the real editor and persistence without downloading a plugin.
import { mount, View } from "nsh";
import { SmartOrganizePluginSettings } from "../../src/components/settings/SmartOrganizePluginSettings";
import { TidyRuleDialog } from "../../src/components/TidyRuleDialog";
import { PathPickerDialog } from "../../src/components/PathPickerDialog";
import { loadTidyRules } from "../../src/store";

mount(() => {
  void loadTidyRules();
  return (
    <View class="flex-1 bg-background p-4">
      <SmartOrganizePluginSettings />
      <TidyRuleDialog />
      <PathPickerDialog />
    </View>
  );
});
