import { mount, Text } from "nsh";
import { Application, Window } from "nsh/desktop";
import { Extensions } from "nsh/extensions";
import { readFile, writeFile } from "fs/promises";

// This small packaged host exercises the real NSH loader, separate from the
// headless UI fixtures. The PowerShell test injects its temporary directory.
const root = "__TEST_ROOT__/";
mount(() => <Window id="probe"><Text>Extension check</Text></Window>);

async function check() {
  const active = new Map<string, number>();
  let generation = 0;
  let migrated = false;
  await Extensions.activate({
    services: {
      getSavedPluginSettingValue: () => undefined,
      legacyPreference: (key: string) => key === "previewModel3dDetail" ? "fast" : undefined,
      adoptPluginSettings: (id: string, values: { detail?: string }) => {
        migrated = id === "official.file-preview-pack" && values.detail === "fast";
      },
    },
    register(id: string, setup: (api: object) => void) {
      const current = ++generation;
      function mark() { active.set(id, current); }
      function contribute(features: {
        start?(): void;
        preview?: { options(): { maxTris?: number } };
        folder?: { title(): string };
      }) {
        if (id === "official.file-preview-pack") {
          features.start?.();
          if (!migrated || features.preview?.options().maxTris !== 150000) {
            throw new Error("Packaged preview did not read and migrate preferences");
          }
        }
        if (id === "official.smart-collections" && !features.folder?.title()) {
          throw new Error("Packaged folder title missing");
        }
        mark();
      }
      setup({ contribute, registerSettings: mark, registerToolbar: mark, registerContextMenu: mark, registerStatusBar: mark });
      return () => { if (active.get(id) === current) active.delete(id); };
    },
  });
  const names = ["batch-number", "image-tools", "git-integration", "file-preview-pack", "smart-collections",
    "smart-organize", "ambient-wallpaper", "selection-info"];
  for (const name of names) {
    const id = "official." + name;
    const result = await Extensions.install(await readFile(root + name + ".nshpkg"));
    if (!result.ok || !active.has(id)) throw new Error(name + " did not activate: " + result.error);
    if (name === "image-tools") {
      const first = active.get(id);
      const upgrade = await Extensions.install(await readFile(root + "upgrade.nshpkg"));
      if (!upgrade.ok || !active.has(id) || first === active.get(id)) throw new Error("Upgrade: " + upgrade.error);
      const bad = await Extensions.install(await readFile(root + "broken.nshpkg"));
      if (bad.ok || !Extensions.list().some((e) => e.id === result.id && e.build === 2)) {
        throw new Error("Failed upgrade did not restore build 2");
      }
    }
    await Extensions.uninstall(result.id);
    if (active.size || Extensions.list().some((e) => e.id === result.id)) throw new Error("Cleanup failed: " + name);
  }
  return "PASS";
}

void check().catch((e) => "FAIL " + String(e))
  .then((s) => writeFile(root + "result.log", s)).finally(() => Application.quit());
