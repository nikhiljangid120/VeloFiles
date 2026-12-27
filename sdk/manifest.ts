export type PluginPermission = "fs:read" | "fs:read-selected" | "fs:write" | "fs:delete" | "git:status"
  | "clipboard:read" | "clipboard:write";
export type PluginRuntime = "sidecar" | "nsh-extension";
export interface PluginUI {
  runtime: "nsh-extension";
  entry: "ui.nshpkg";
  api: "2.0";
  build: number;
}
export type PluginActionContext = "file" | "dir" | "background";
export type PluginActionSelection = "single" | "multiple" | "any";
export type PluginCategory = "preview" | "files" | "media" | "developer" | "automation";

export interface PluginPreviewerContribution {
  id: string;
  extensions: string[];
  priority?: number;
}

export interface PluginActionContribution {
  effect?: string;
  input?: string;
  readClipboard?: boolean;
  id: string;
  title: string;
  titleZh?: string;
  icon?: string;
  contexts?: PluginActionContext[];
  selection?: PluginActionSelection;
  extensions?: string[];
}

export interface PluginSettingOption {
  value: string;
  label: string;
  labelZh?: string;
}

export interface PluginSettingSchema {
  key: string;
  type: "boolean" | "select" | "string" | "number";
  title: string;
  titleZh?: string;
  description?: string;
  descriptionZh?: string;
  default?: string | number | boolean;
  options?: PluginSettingOption[];
}

export const PLUGIN_SANDBOXES = [
  "selected-files-v1", "metadata-v1", "rpc-v1", "transform-v1", "preview-v1",
  "directory-query-v1", "directory-plan-v1", "repository-status-v1",
] as const;
export type PluginSandbox = typeof PLUGIN_SANDBOXES[number];

export interface PluginManifest {
  schemaVersion?: number;
  id: string;
  name: string;
  nameZh?: string;
  version: string;
  beta?: boolean;
  author?: string;
  description?: string;
  descriptionZh?: string;
  icon?: string;
  category?: PluginCategory;
  tags?: string[];
  official?: boolean;
  verifiedPublisher?: string;
  minAppVersion?: string;
  runtime: PluginRuntime;
  ui?: PluginUI;
  workerProtocol?: "framed-v1";
  sandbox?: PluginSandbox;
  entry: string;
  permissions?: PluginPermission[];
  contributes?: {
    rpc?: string[];
    privateSettings?: Record<string, "string" | "number" | "boolean">;
    virtualFolders?: { scheme: string; protocol: string }[];
    previewers?: PluginPreviewerContribution[];
    actions?: PluginActionContribution[];
    settings?: PluginSettingSchema[];
  };
}

export interface InstalledPlugin {
  id: string;
  installDir: string;
  approval?: string;
  manifest: PluginManifest;
  enabled: boolean;
}
