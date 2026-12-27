import type { SmartCollection } from "../../rules/conditions";
import { extensionService } from "../../../sdk/host";
import { t } from "./i18n";

interface CollectionService {
  smartCollections(): SmartCollection[];
  importSmartCollectionsData(items: unknown[], mode: "merge" | "replace"): number;
}
function collections() {
  return extensionService<CollectionService>("official.smart-collections", "collections");
}
export const smartCollections = () => collections()?.smartCollections() ?? [];
export function importSmartCollectionsData(items: unknown[], mode: "merge" | "replace") {
  const target = collections();
  if (!target) throw new Error(t("tidyRules.transfer.unavailable"));
  return target.importSmartCollectionsData(items, mode);
}
