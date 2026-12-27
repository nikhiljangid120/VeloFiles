import type { VeloFilesAPI } from "../../../sdk/velofiles";

export default function activate(api: VeloFilesAPI) {
  return api.register("official.batch-number", (plugin) => {
    plugin.contribute({
      compareEntries: (left, right) => left.name.localeCompare(right.name),
      onResult({ action, entries, plugin }, result) {
        if (action.id !== "number-selected" || !plugin.manifest.permissions?.includes("fs:write")) return;
        const prefixes = result.prefixes;
        if (!Array.isArray(prefixes) || prefixes.length !== entries.length ||
            !prefixes.every((prefix) => typeof prefix === "string" && /^\d{2,20}(?: - |_|\. )$/.test(prefix))) {
          throw new Error(api.services.localizedPluginText("Invalid numbering response", "编号结果无效"));
        }
        const error = api.services.batchRenameEntries(entries.map((entry, i) => ({
          entry, newName: entry.name.startsWith(prefixes[i]) ? entry.name : prefixes[i] + entry.name,
        })));
        if (error) throw new Error(error);
      },
    });
  });
}
