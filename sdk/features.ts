import type { JSX } from "nsh";
import type { DirListing, FileEntry } from "explorer-fs";
import type { FilePreviewResult } from "file-preview";
import type { InstalledPlugin, PaneId } from "./types";
import type { PluginActionContribution } from "../src/store/plugins/types";
import type { Render } from "./velofiles";

export interface FolderProvider {
  prefix: string;
  describe(path: string): {
    title: string; icon: import("../src/ui").IconName; version: number; usesTags: boolean;
    roots: string[]; recursive: boolean;
  };
  list(id: string, hidden: boolean, current: () => boolean): Promise<DirListing>;
  empty(props: { path: string }): JSX.Element;
  banner(props: { path: string; pane: PaneId }): JSX.Element;
  sidebar: Render;
  title(): string;
  label(): string;
  addLabel(): string;
  add(): void;
}

export interface PreviewProvider {
  matches(entry: FileEntry): boolean;
  detailsEnabled(): boolean;
  revision(): unknown;
  options(): { maxBytes?: number; maxTris?: number };
  supports(data?: FilePreviewResult | null): boolean;
  render(props: { data: FilePreviewResult }): JSX.Element;
  compact(props: { data?: FilePreviewResult | null; pending: boolean }): JSX.Element;
  metadata(data?: FilePreviewResult | null): { label: string; value: string }[];
}

interface ActionRequest {
  plugin: InstalledPlugin;
  action: PluginActionContribution;
  entries: FileEntry[];
  currentDir: string;
  settings: Record<string, string | number | boolean>;
}

export interface Features {
  available?(): boolean;
  start?(): void | Promise<void>;
  sync?(background: boolean): void;
  stop?(): void;
  focus?(): void;
  cancelJobs?(): void;
  services?: Record<string, unknown>;
  modals?: [() => unknown, () => void][];
  dialogs?: Render;
  search?: Render;
  background?: Render;
  translucent?(): boolean;
  tint?(): number | undefined;
  overlay?(props: { path: string; iconSize?: number }): JSX.Element;
  banner?(props: { path: string; entries: FileEntry[] }): JSX.Element;
  folder?: FolderProvider;
  preview?: PreviewProvider;
  compareEntries?(left: FileEntry, right: FileEntry): number;
  onAction?(request: ActionRequest): Promise<boolean>;
  onResult?(request: ActionRequest, result: Record<string, unknown>): void;
  beforeDelete?(paths: string[]): Promise<void>;
  invalidate?(path: string): void;
  watches?(): { path: string; recursive: boolean }[];
  changed?(keys: ReadonlySet<string>): void;
  rebound?(paths: string[]): void;
  observeDirectory?(path: string, entries: FileEntry[], channel: string): () => void;
}
