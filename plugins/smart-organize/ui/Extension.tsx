import { connectCollections } from "./collectionTransfer";
import { tidyEnabled } from "./provider";
import {
  loadTidyRules,
  closeTidyRuleDialog,
  closeTidyDryRunDialog,
  closeSmartRulesTransferDialog,
  cancelDeleteTidyRule,
  pendingDeleteTidyRule,
  tidyRuleDialog,
  tidyDryRunDialog,
  smartRulesTransferDialog,
  tidyRulesVersion,
  autoWatchTargets,
  organizeSelectedFiles,
} from "./tidyRules";
import {
  stopTidyAutoWatch,
  syncTidyAutoWatch,
  resetTidyWatchBaselines,
  notifyTidyWatchedDirChanges,
} from "./tidyWatch";
import { TidyRuleDialog } from "./TidyRuleDialog";
import { TidyDryRunDialog } from "./TidyDryRunDialog";
import { SmartRulesTransferDialog } from "./SmartRulesTransferDialog";
import { TidyFolderBanner } from "./TidyFolderBanner";
import { tidyAutoWatchEnabled } from "./tidySettings";
import { discardPluginHistory } from "../../compat/host";
import { createPanel } from "./Settings";
import { bindHost } from "../../compat/host";

import type { VeloFilesAPI } from "../../../sdk/velofiles";

export default function activate(api: VeloFilesAPI) {
  bindHost(api.services);
  return api.register("official.smart-organize", (plugin) => {
    plugin.registerSettings(createPanel(), []);
    connectCollections(plugin.services);
    plugin.contribute({
      available: tidyEnabled,
      start() { connectCollections(plugin.services); return loadTidyRules(); },
      stop() {
        connectCollections(undefined);
        stopTidyAutoWatch();
        closeTidyRuleDialog();
        closeTidyDryRunDialog();
        closeSmartRulesTransferDialog();
        cancelDeleteTidyRule();
        discardPluginHistory("official.smart-organize");
      },
      modals: [
        [pendingDeleteTidyRule, cancelDeleteTidyRule], [tidyRuleDialog, closeTidyRuleDialog],
        [tidyDryRunDialog, closeTidyDryRunDialog], [smartRulesTransferDialog, closeSmartRulesTransferDialog],
      ],
      dialogs: () => <><TidyRuleDialog /><TidyDryRunDialog /><SmartRulesTransferDialog /></>,
      banner: (props) => <TidyFolderBanner path={props.path} entryKey={props.entries.map((e) =>
        [e.name, e.modifiedMs, e.size].join("|")).join("\0")} />,
      watches() {
        tidyRulesVersion();
        syncTidyAutoWatch();
        return tidyAutoWatchEnabled() ? autoWatchTargets() : [];
      },
      rebound: resetTidyWatchBaselines,
      changed: notifyTidyWatchedDirChanges,
      async onAction({ action, entries, currentDir, settings }) {
        if (action.effect !== "organize") return false;
        await organizeSelectedFiles(entries, currentDir, String(settings.mode));
        return true;
      },
    });
  });
}
