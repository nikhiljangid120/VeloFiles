import type { SmartCollection } from "../../rules/conditions";
import type { PluginAPI } from "../../../sdk";
import { t } from "./i18n";

interface CollectionService {
  smartCollections(): SmartCollection[];
  importSmartCollectionsData(items: unknown[], mode: "merge" | "replace"): number;
}
let services: PluginAPI["services"] | undefined;

export function connectCollections(api: PluginAPI["services"] | undefined) {
  services = api;
}

function collections() {
  return services?.resolve<CollectionService>("collections", "^1.0.0");
}
export const smartCollections = () => collections()?.smartCollections() ?? [];
export function importSmartCollectionsData(items: unknown[], mode: "merge" | "replace") {
  const target = collections();
  if (!target) throw new Error(t("tidyRules.transfer.unavailable"));
  return target.importSmartCollectionsData(items, mode);
}
