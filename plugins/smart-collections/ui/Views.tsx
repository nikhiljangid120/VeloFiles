import { t } from "./i18n";
import {
  IconButton,
  EmptyState,
  Button,
  currentPath,
  searchScope,
  searchQuery,
  isNonDirectoryPath,
} from "../../compat/host";
import {
  openCreateSmartCollectionDialog,
  smartCollectionsDefaultRecursive,
  smartCollectionsMaxDepth,
  smartCollectionForPath,
  smartIdFromPath,
  openEditSmartCollectionDialog,
} from "./smartCollections";
import { smartCollectionsEnabled } from "./provider";
import { nextConditionId } from "../../rules/conditions";
export function SaveFilter() {
  return (
    <If
      when={
        smartCollectionsEnabled() &&
        searchQuery().trim().length > 0 &&
        searchScope() === "folder" &&
        !isNonDirectoryPath(currentPath())
      }
    >
      <IconButton
        testID="save-filter-smart-btn"
        icon="sparkles"
        size="xs"
        tooltip={t("smartCollections.saveFilterTooltip")}
        accessibilityLabel={t("smartCollections.saveFilterTooltip")}
        onPress={() => {
          const q = searchQuery().trim();
          const dir = currentPath();
          openCreateSmartCollectionDialog({
            name: q,
            icon: "sparkles",
            roots: [dir],
            recursive: smartCollectionsDefaultRecursive(),
            maxDepth: smartCollectionsMaxDepth(),
            matchMode: "all",
            conditions: [
              {
                id: nextConditionId(),
                field: "name",
                op: "contains",
                value: q,
                caseSensitive: false,
              },
            ],
          });
        }}
        class="size-5 rounded-full"
      />
    </If>
  );
}

export function CollectionEmpty(props: { path: string }) {
  return (
    <EmptyState
      icon={smartCollectionForPath(props.path)?.icon ?? "sparkles"}
      title={
        smartCollectionForPath(props.path)
          ? t("smartCollections.emptyTitle")
          : t("smartCollections.missingTitle")
      }
      description={
        smartCollectionForPath(props.path)
          ? t("smartCollections.emptyDesc")
          : t("smartCollections.missingDesc")
      }
      action={
        smartIdFromPath(props.path) &&
        smartCollectionForPath(props.path) ? (
          <Button
            label={t("smartCollections.editRules")}
            icon="sliders-horizontal"
            variant="outline"
            size="sm"
            onPress={() =>
              openEditSmartCollectionDialog(
                smartIdFromPath(props.path)!,
              )
            }
          />
        ) : undefined
      }
    />
  );
}
