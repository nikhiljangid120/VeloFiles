import { localizedPluginText } from "../registry";
import {
  Badge,
  Button,
  ContextMenu,
  Dialog,
  EmptyState,
  Field,
  Icon,
  IconButton,
  Input,
  MenuItem,
  MenuSeparator,
  Separator,
  Slider,
  Switch,
  Text,
  TooltipBubble,
  TruncatedText,
} from "../../../ui";
import { Checkbox } from "shadcn-nsh/checkbox";
import { CompactButton } from "../../../ui/Button";
import { FileSystem } from "explorer-fs";
import {
  HOME_VIEW_PATH,
  TAG_COLORS,
  activePathPicker,
  bumpRefreshTick,
  currentPath,
  isNonDirectoryPath,
  navigate,
  openExplorerWindow,
  openNewTab,
  openSettings,
  pickFile,
  pickFolder,
  searchQuery,
  searchScope,
  setPluginSettingValue,
  showNotice,
  tagDef,
  tagsVersion,
} from "../..";
import { Icon as NshIcon } from "nsh-icon";
import { OptionChip, SettingCard, SettingGroupRow, requestSettingsSection } from "../../../components/settings/settingsShared";
import { OsShell } from "os-shell";
import { PluginHost } from "plugin-host";
import { RowCheckMark } from "../../../ui/RowCheckMark";
import { SelectField } from "../../../ui/SelectField";
import {
  activeVirtualFolderProvider,
  getInstalledPlugin,
  getSavedPluginSettingValue,
} from "..";
import {
  addTagToPaths,
  allTaggedRecords,
  clearTagsOnPaths,
  hasTag,
  isTagColor,
  migrateMovedTags,
  removeTagFromPaths,
  tagsForPath,
} from "../../tags";
import { archiveStemName } from "../../../archivePath";
import {
  badgeStyle,
  checkedRow,
  compactPress,
  containerShape,
  focusRing,
  navigationStyle,
  panelStyle,
  rowFeedback,
  rowShape,
  segmentTrack,
} from "../../../ui/chrome";
import { beginOperation } from "../../actionsCore";
import {
  bumpRefreshTickAllWindows,
  bumpTrashVersion,
  getAllTabsStores,
  normalizePathKey,
  refreshGlobalDrives,
} from "../../tabs";
import { colors, parseCssColorToRgba } from "shadcn-nsh/theme";
import { createJobChannels } from "../../jobChannels";
import { batchRenameEntries, discardPluginHistory, pushUndo } from "../../actionsHistory";
import { extensionService } from "./kernel";
import { folderTitleFromPath, formatBytes, formatDate, pathToFileUrl } from "../../../format";
import { invalidateFolderSizesForPaths } from "../../folderSizes";
import { adoptPluginSettings } from "../settings";
import { legacyPreference } from "../../preferences/persistence";
import { localizedQuickAccessLabel, t } from "../../../i18n";
import { logWarn } from "../../../logger";
import { numberedCopyVariant, pathConflict, reservePaths } from "../../pathConflicts";

export function panelServices() {
  return {
    Badge,
    Button,
    Checkbox,
    CompactButton,
    ContextMenu,
    Dialog,
    EmptyState,
    Field,
    FileSystem,
    HOME_VIEW_PATH,
    Icon,
    IconButton,
    Input,
    MenuItem,
    MenuSeparator,
    NshIcon,
    OptionChip,
    OsShell,
    PluginHost,
    RowCheckMark,
    SelectField,
    Separator,
    SettingCard,
    SettingGroupRow,
    Slider,
    Switch,
    TAG_COLORS,
    Text,
    TooltipBubble,
    TruncatedText,
    activePathPicker,
    activeVirtualFolderProvider,
    adoptPluginSettings,
    addTagToPaths,
    allTaggedRecords,
    archiveStemName,
    badgeStyle,
    batchRenameEntries,
    beginOperation,
    bumpRefreshTick,
    bumpRefreshTickAllWindows,
    bumpTrashVersion,
    checkedRow,
    clearTagsOnPaths,
    colors,
    compactPress,
    containerShape,
    createJobChannels,
    currentPath,
    discardPluginHistory,
    extensionService,
    focusRing,
    folderTitleFromPath,
    formatBytes,
    formatDate,
    getAllTabsStores,
    getInstalledPlugin,
    getSavedPluginSettingValue,
    hasTag,
    invalidateFolderSizesForPaths,
    isNonDirectoryPath,
    isTagColor,
    legacyPreference,
    localizedPluginText,
    localizedQuickAccessLabel,
    logWarn,
    migrateMovedTags,
    navigate,
    navigationStyle,
    normalizePathKey,
    numberedCopyVariant,
    openExplorerWindow,
    openNewTab,
    openSettings,
    panelStyle,
    parseCssColorToRgba,
    pathConflict,
    pathToFileUrl,
    pickFile,
    pickFolder,
    pushUndo,
    refreshGlobalDrives,
    removeTagFromPaths,
    requestSettingsSection,
    reservePaths,
    rowFeedback,
    rowShape,
    searchQuery,
    searchScope,
    segmentTrack,
    setPluginSettingValue,
    showNotice,
    t,
    tagDef,
    tagsForPath,
    tagsVersion,
  };
}

export type PanelServices = ReturnType<typeof panelServices>;

// Keep the old call sites type checked without shipping store imports in the public SDK.
declare module "../../../../sdk/velofiles" {
  interface LegacyBindings extends PanelServices {}
}
