import type { SignedManifest } from "./contracts";
export * from "./contracts";

export interface PluginManifest extends SignedManifest {
  /** Supplied by the host after validating the package. */
  verifiedPublisher?: string;
}

export interface InstalledPlugin {
  id: string;
  installDir: string;
  approval?: string;
  manifest: PluginManifest;
  enabled: boolean;
}
