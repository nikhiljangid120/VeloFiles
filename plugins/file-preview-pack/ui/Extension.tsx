import {
  restorePreferences,
  previewModel3dDetail,
  previewDetailsPane3d,
  model3dMaxTrisForDetail,
} from "./preferences";
import { is3dModelEntry, CompactPreview, metadata } from "./Preview";
import { Model3dViewer } from "./Model3dViewer";
import { createPanel } from "./Settings";
import { bindHost } from "../../../sdk/host";

import type { VeloFilesAPI } from "../../../sdk/velofiles";

export default function activate(api: VeloFilesAPI) {
  bindHost(api.services);
  return api.register("official.file-preview-pack", (plugin) => {
    plugin.registerSettings(createPanel(), ["detail"]);
    plugin.contribute({
      start: restorePreferences,
      preview: {
        matches: is3dModelEntry,
        detailsEnabled: previewDetailsPane3d,
        revision: previewModel3dDetail,
        options: () => ({ maxBytes: undefined, maxTris: model3dMaxTrisForDetail(previewModel3dDetail()) }),
        render: (props) => <Model3dViewer model={props.data.model3d!} />,
        supports: (data) => data?.mode === "model3d" && !!data.model3d,
        compact: (props) => <CompactPreview data={props.data} pending={props.pending} />,
        metadata,
      },
    });
  });
}
