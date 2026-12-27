import { smartCollectionsEnabled } from "./provider";
import {
  smartCollectionDialog,
  closeSmartCollectionDialog,
  pendingDeleteSmartCollection,
  cancelDeleteSmartCollection,
  loadSmartCollections,
  SMART_VIEW_PREFIX,
  smartCollectionForPath,
  smartCollectionsVersion,
  smartCollectionUsesTags,
  executeSmartCollectionQuery,
  openCreateSmartCollectionDialog,
  smartCollections,
  importSmartCollectionsData,
} from "./smartCollections";
import { SmartCollectionDialog } from "./SmartCollectionDialog";
import { smartCollectionDisplayName } from "../../rules/conditions";
import { SmartCollectionBanner } from "./SmartCollectionBanner";
import { SidebarSmartList } from "./SidebarSmartSection";
import { SaveFilter, CollectionEmpty } from "./Views";
import { t } from "./i18n";
import { createPanel } from "./Settings";
import { bindHost } from "../../compat/host";

import type { VeloFilesAPI } from "../../../sdk/velofiles";

export default function activate(api: VeloFilesAPI) {
  bindHost(api.services);
  return api.register("official.smart-collections", (plugin) => {
    plugin.registerSettings(createPanel());
    plugin.services.provide("collections", "1.0.0", { smartCollections, importSmartCollectionsData });
    plugin.contribute({
      available: smartCollectionsEnabled,
      start: loadSmartCollections,
      stop() { closeSmartCollectionDialog(); cancelDeleteSmartCollection(); },
      modals: [[pendingDeleteSmartCollection, cancelDeleteSmartCollection], [smartCollectionDialog, closeSmartCollectionDialog]],
      dialogs: () => <SmartCollectionDialog />,
      search: SaveFilter,
      folder: {
        prefix: SMART_VIEW_PREFIX,
        describe(path) {
          const col = smartCollectionForPath(path);
          return {
            title: col ? smartCollectionDisplayName(col) : t("smartCollections.title"),
            icon: col?.icon ?? "sparkles",
            version: smartCollectionsVersion(), usesTags: smartCollectionUsesTags(col),
            roots: col?.roots ?? [], recursive: !!col?.recursive,
          };
        },
        list: executeSmartCollectionQuery,
        empty: (props) => <CollectionEmpty path={props.path} />,
        banner: (props) => <SmartCollectionBanner path={props.path} pane={props.pane} />,
        sidebar: SidebarSmartList,
        title: () => t("sidebar.smartTab"), label: () => t("sidebar.smartTabLabel"),
        addLabel: () => t("smartCollections.newCollection"),
        add: () => openCreateSmartCollectionDialog(),
      },
    });
  });
}
