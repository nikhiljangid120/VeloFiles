import { CompactButton } from "../../ui/Button";
import { disabledFade, focusRing, rowFeedback, rowShape, segmentTrack } from "../../ui/chrome";
// Top breadcrumb header and secondary metric/sort/depth/worker control bar for DiskTreeView.
import { computed, Scroll, signal, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import type { DiskNodeView } from "disk-tree";
import { formatBytes } from "../../format";
import { t } from "../../i18n";
import {
  closeDiskTree,
  diskTreeApparentSize,
  diskTreeDepth,
  diskTreeMetric,
  diskTreeShowHidden,
  diskTreeSort,
  diskTreeWorkerPreset,
  getAvailableDiskTreeWorkerPresets,
  openNewTab,
  resolveDiskTreeWorkers,
  resolveEffectiveDiskTreeWorkerPreset,
  setDiskTreeApparentSize,
  setDiskTreeDepth,
  setDiskTreeMetric,
  setDiskTreeShowHidden,
  setDiskTreeSort,
  setDiskTreeWorkerPreset,
  type DiskTreeViewMode,
} from "../../store";
import {
  Button,
  Icon,
  IconButton,
  Menu,
  MenuItem,
  MenuSeparator,
  Separator,
  Text,
  TooltipBubble,
  uiFontScale,
} from "../../ui";
import {
  METRIC_OPTIONS,
  SORT_OPTIONS,
  sortMenuLabel,
  sortShortLabel,
  WORKER_PRESETS,
  workerPresetLabel,
} from "./diskTreeHelpers";

const VIEW_MODES = [
  { id: "analyzer", icon: "chart-pie", label: "diskTree.viewAnalyzer", a11y: "diskTree.viewAnalyzerA11y" },
  { id: "duplicates", icon: "copy", label: "diskTree.viewDuplicates", a11y: "diskTree.viewDuplicatesA11y" },
  { id: "health", icon: "shield", label: "diskTree.viewHealth", a11y: "diskTree.viewHealthA11y" },
] as const;

export function DiskTreeControlsBar(props: {
  rootPath: string;
  focusedPath: string;
  nodeView: DiskNodeView | null;
  canStepUp: boolean;
  cpuCount: number;
  viewMode: DiskTreeViewMode;
  busy?: boolean;
  onSelectViewMode: (mode: DiskTreeViewMode) => void;
  onGoParent: () => void;
  onDrill: (path: string) => void;
  onRescan: () => void;
}) {
  // Use pane width, not window width. Reserve more room for large text without
  // shrinking the hit targets or measuring the labels we just collapsed.
  const barWidth = signal(0);
  const space = computed(() => barWidth() / Math.max(1, uiFontScale()));
  const analyzer = () => props.viewMode === "analyzer";
  // Collapse scan options before shortening the view and metric selectors.
  const compact = computed(() => analyzer() && space() < 1180);
  const iconSort = computed(() => space() < 940);
  const narrow = computed(() => space() < 800);
  const overflow = () => analyzer() && narrow();
  const iconHeader = computed(() => space() < 700);
  const iconMetrics = computed(() => space() < 540);
  const iconWorkers = () => compact() || iconHeader();
  const sortLabel = () => t("diskTree.sortPrefix", { label: sortShortLabel(diskTreeSort(), diskTreeMetric()) });
  const workerLabel = () => t("diskTree.workerShort", {
    preset: workerPresetLabel(resolveEffectiveDiskTreeWorkerPreset(diskTreeWorkerPreset(), props.cpuCount)),
    count: resolveDiskTreeWorkers(diskTreeWorkerPreset(), props.cpuCount),
  });
  const optionsLabel = () => overflow() ? t("diskTree.moreOptions") : t("diskTree.workersA11y");
  const toggles = [
    {
      label: "diskTree.hiddenFiles", a11y: "diskTree.toggleHiddenA11y", icon: "eye-off",
      checked: diskTreeShowHidden, toggle: () => setDiskTreeShowHidden(!diskTreeShowHidden()),
    },
    {
      label: "diskTree.apparentSize", a11y: "diskTree.toggleApparentA11y", icon: "file",
      checked: diskTreeApparentSize, toggle: () => setDiskTreeApparentSize(!diskTreeApparentSize()),
    },
  ] as const;

  return (
    <>
      {/* Top Header & Breadcrumbs */}
      <View class="h-11 shrink-0 flex-row items-center justify-between gap-2 border-b border-border bg-card px-3">
        <View class="flex-1 min-w-0 flex-row items-center gap-1.5">
          <IconButton
            icon="arrow-up"
            size="xs"
            accessibilityLabel={t("diskTree.upToParent")}
            tooltip={t("diskTree.parentFolder")}
            shortcut="Backspace"
            disabled={!props.canStepUp || Boolean(props.busy)}
            onPress={props.onGoParent}
          />
          <Icon name="chart-pie" size={15} tone="primary" />
          <If
            when={(props.nodeView?.breadcrumbs.length ?? 0) > 0}
            else={
              <Text class="truncate font-medium text-foreground">
                {props.rootPath}
              </Text>
            }
          >
            <Scroll
              horizontal
              scrollbar={false}
              fadingEdgeLength={20}
              class="flex-1 min-w-0"
              contentClass="flex-row items-center gap-0.5"
            >
              <Each of={props.nodeView?.breadcrumbs ?? []} key={(c) => c.path}>
                {(crumb, idx) => (
                  <View class="flex-row items-center gap-0.5 shrink-0">
                    <If when={idx() > 0}>
                      <Icon name="chevron-right" size={12} tone="muted" />
                    </If>
                    <BaseButton
                      disabled={Boolean(props.busy)}
                      accessibilityLabel={t("addressBar.navigateTo", { label: crumb().name })}
                      onPress={() => props.onDrill(crumb().path)}
                      style={rowShape()}
                      focusVisibleStyle={focusRing()}
                      class={`h-6 flex-row items-center gap-1 px-1.5 ${rowFeedback()} ${disabledFade()}`}
                    >
                      <Text
                        variant="control" class={`${
                          crumb().path.toLowerCase() === props.focusedPath.toLowerCase()
                            ? "font-semibold text-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        {crumb().name}
                      </Text>
                      <Text variant="caption" class="text-muted-foreground tabular-nums">
                        ({formatBytes(crumb().totalBytes)})
                      </Text>
                    </BaseButton>
                  </View>
                )}
              </Each>
            </Scroll>
          </If>
        </View>

        <View class="shrink-0 flex-row items-center gap-1.5">
          <If when={props.nodeView}>
            {(nv) => {
              const summary = () => t("diskTree.summary", {
                size: formatBytes(nv().totalBytes),
                files: nv().fileCount.toLocaleString(),
                dirs: nv().dirCount.toLocaleString(),
              });
              return (
                <Text
                  variant="detail"
                  class="text-muted-foreground tabular-nums"
                  tooltip={narrow() ? <TooltipBubble label={summary()} /> : undefined}
                >
                  {narrow() ? formatBytes(nv().totalBytes) : summary()}
                </Text>
              );
            }}
          </If>
          <Button
            label={iconHeader() ? undefined : t("diskTree.rescan")}
            accessibilityLabel={t("diskTree.rescan")}
            icon="refresh-cw"
            variant="outline"
            size="xs"
            disabled={Boolean(props.busy)}
            tooltip={t("diskTree.rescanTooltip")}
            shortcut="F5"
            onPress={props.onRescan}
          />
          <Button
            label={iconHeader() ? undefined : t("diskTree.openFolder")}
            accessibilityLabel={t("diskTree.openFolder")}
            tooltip={iconHeader() ? t("diskTree.openFolder") : undefined}
            icon="folder-open"
            variant="outline"
            size="xs"
            onPress={() => openNewTab(props.focusedPath)}
          />
          <IconButton
            icon="x"
            size="xs"
            accessibilityLabel={t("diskTree.closeTab")}
            tooltip={t("diskTree.closeTooltip")}
            onPress={closeDiskTree}
          />
        </View>
      </View>

      {/* Secondary DiskTree Controls (View Mode + Analyzer Metric/Sort/Hidden/Apparent/Depth/Workers) */}
      <View
        onLayout={(e) => barWidth.set(e.bounds.size.width)}
        class="h-9 shrink-0 flex-row items-center justify-between gap-2 border-b border-border bg-background/60 px-3"
      >
        <View class="flex-row items-center gap-2">
          {/* Top-level DiskTree Workspace Mode Switcher */}
          <View style={segmentTrack()} class="flex-row items-center gap-0.5 p-0.5">
            <Each of={VIEW_MODES} key={(mode) => mode.id}>
              {(mode) => {
                const selected = () => props.viewMode === mode().id;
                return (
                  <CompactButton
                    testID={`disk-tree-mode-${mode().id}`}
                    selected={selected()}
                    disabled={Boolean(props.busy)}
                    accessibilityLabel={t(mode().a11y)}
                    tooltip={iconHeader() ? <TooltipBubble label={t(mode().label)} /> : undefined}
                    onPress={() => props.onSelectViewMode(mode().id)}
                    kind="segment"
                    class={iconHeader() ? "size-6 items-center justify-center" : "h-6 flex-row items-center gap-1 px-2"}
                  >
                    <Icon name={mode().icon} size={iconHeader() ? 14 : 12} tone={selected() ? "primary" : "muted"} />
                    <If when={!iconHeader()}>
                      <Text
                        variant="control"
                        class={selected() ? "font-semibold text-foreground" : "font-medium text-muted-foreground"}
                      >
                        {t(mode().label)}
                      </Text>
                    </If>
                  </CompactButton>
                );
              }}
            </Each>
          </View>

          <If when={analyzer()}>
            <>
              <Separator vertical class="mx-0.5" />
              <View style={segmentTrack()} class="flex-row items-center gap-0.5 p-0.5">
                <Each of={METRIC_OPTIONS} key={(m) => m.id}>
                  {(opt) => (
                    <CompactButton
                      selected={diskTreeMetric() === opt().id}
                      disabled={Boolean(props.busy)}
                      accessibilityLabel={t("diskTree.modeA11y", { label: opt().label() })}
                      onPress={() => setDiskTreeMetric(opt().id)}
                      kind="segment"
                      tooltip={iconMetrics() ? <TooltipBubble label={opt().label()} /> : undefined}
                      class={iconMetrics() ? "size-6 items-center justify-center" : "h-6 items-center justify-center px-2.5"}
                    >
                      <If when={iconMetrics()} else={
                        <Text
                          variant="control"
                          class={diskTreeMetric() === opt().id ? "font-semibold text-foreground" : "font-medium text-muted-foreground"}
                        >
                          {opt().label()}
                        </Text>
                      }>
                        <Icon name={opt().id === "size" ? "hard-drive" : "list"} size={14}
                          tone={diskTreeMetric() === opt().id ? "primary" : "muted"} />
                      </If>
                    </CompactButton>
                  )}
                </Each>
              </View>

              <Menu
                align="start"
                trigger={
                  <CompactButton
                    disabled={Boolean(props.busy)}
                    accessibilityLabel={t("diskTree.sortOrderA11y")}
                    tooltip={iconSort() ? <TooltipBubble label={sortLabel()} /> : undefined}
                    class={iconSort() ? "size-6 items-center justify-center border" : "h-6 flex-row items-center gap-1 border px-2"}
                  >
                    <Icon name="arrow-up-down" size={iconSort() ? 14 : 12} tone="muted" />
                    <If when={!iconSort()}>
                      <>
                        <Text class="text-foreground">{sortLabel()}</Text>
                        <Icon name="chevron-down" size={11} tone="muted" />
                      </>
                    </If>
                  </CompactButton>
                }
              >
                <Each of={SORT_OPTIONS} key={(opt) => opt.id}>
                  {(opt) => (
                    <MenuItem
                      label={sortMenuLabel(opt().id, diskTreeMetric())}
                      checked={diskTreeSort() === opt().id}
                      onSelect={() => {
                        if (!props.busy) setDiskTreeSort(opt().id);
                      }}
                    />
                  )}
                </Each>
              </Menu>

              <If when={!overflow()}>
                <Each of={toggles} key={(item) => item.label}>
                  {(item) => (
                    <CompactButton
                      selected={item().checked()}
                      disabled={Boolean(props.busy)}
                      accessibilityLabel={t(item().a11y)}
                      tooltip={compact() ? <TooltipBubble label={t(item().label)} /> : undefined}
                      onPress={item().toggle}
                      class={compact() ? "size-6 items-center justify-center border" : "h-6 flex-row items-center gap-1.5 border px-2"}
                    >
                      <Icon
                        name={!compact() && item().checked() ? "check" : item().icon}
                        size={compact() ? 14 : 12}
                        tone={item().checked() ? "primary" : "muted"}
                      />
                      <If when={!compact()}>
                        <Text class="text-foreground">{t(item().label)}</Text>
                      </If>
                    </CompactButton>
                  )}
                </Each>
              </If>
            </>
          </If>
        </View>

        <View class="flex-row items-center gap-1.5">
          <If when={analyzer()}>
            <View class="h-6 flex-row items-center gap-1 rounded-(--radius) border border-border bg-card px-2">
              <Text variant="detail" class="text-foreground tabular-nums">
                {t("diskTree.depthValue", { depth: diskTreeDepth() })}
              </Text>
              <IconButton
                icon="chevron-down"
                size="xs"
                accessibilityLabel={t("diskTree.decreaseDepthA11y")}
                tooltip={t("diskTree.decreaseDepth")}
                disabled={diskTreeDepth() <= 1 || Boolean(props.busy)}
                onPress={() => setDiskTreeDepth(diskTreeDepth() - 1)}
              />
              <IconButton
                icon="chevron-up"
                size="xs"
                accessibilityLabel={t("diskTree.increaseDepthA11y")}
                tooltip={t("diskTree.increaseDepth")}
                disabled={diskTreeDepth() >= 3 || Boolean(props.busy)}
                onPress={() => setDiskTreeDepth(diskTreeDepth() + 1)}
              />
            </View>
          </If>

          <Menu
            align="end"
            trigger={
              <CompactButton
                disabled={Boolean(props.busy)}
                accessibilityLabel={optionsLabel()}
                tooltip={iconWorkers() ? <TooltipBubble label={overflow() ? optionsLabel() : workerLabel()} /> : undefined}
                class={iconWorkers() ? "size-6 items-center justify-center border" : "h-6 flex-row items-center gap-1.5 border px-2"}
              >
                <Icon name={overflow() ? "more-horizontal" : "cpu"} size={14} tone="muted" />
                <If when={!iconWorkers()}>
                  <>
                    <Text variant="detail" class="text-foreground tabular-nums">{workerLabel()}</Text>
                    <Icon name="chevron-down" size={11} tone="muted" />
                  </>
                </If>
              </CompactButton>
            }
          >
            <If when={overflow()}>
              <>
                <Each of={toggles} key={(item) => item.label}>
                  {(item) => (
                    <MenuItem
                      label={t(item().label)}
                      checked={item().checked()}
                      disabled={Boolean(props.busy)}
                      onSelect={item().toggle}
                    />
                  )}
                </Each>
                <MenuSeparator />
              </>
            </If>
            <View class="flex-row items-center justify-between gap-4 px-2.5 py-1">
              <Text variant="caption" class="font-medium text-muted-foreground">
                {t("diskTree.scanWorkers")}
              </Text>
              <Text variant="caption" class="text-muted-foreground tabular-nums">
                {t("diskTree.cpusBadge", { count: props.cpuCount })}
              </Text>
            </View>
            <MenuSeparator />
            <Each
              of={WORKER_PRESETS.filter((p) =>
                getAvailableDiskTreeWorkerPresets(props.cpuCount).includes(p.id),
              )}
              key={(p) => p.id}
            >
              {(preset) => {
                const count = () => resolveDiskTreeWorkers(preset().id, props.cpuCount);
                const effective = () =>
                  resolveEffectiveDiskTreeWorkerPreset(diskTreeWorkerPreset(), props.cpuCount);
                return (
                  <MenuItem
                    label={preset().label()}
                    shortcut={
                      count() === 1
                        ? t("diskTree.workerCountOne")
                        : t("diskTree.workerCountMany", { count: count() })
                    }
                    checked={effective() === preset().id}
                    onSelect={() => {
                      if (!props.busy) setDiskTreeWorkerPreset(preset().id);
                    }}
                  />
                );
              }}
            </Each>
          </Menu>
        </View>
      </View>
    </>
  );
}
