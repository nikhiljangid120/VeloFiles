import numbering from "../../plugins/batch-number/ui/Extension";
import activate0 from "../../plugins/git-integration/ui/Extension";
import activate1 from "../../plugins/ambient-wallpaper/ui/Extension";
import activate2 from "../../plugins/file-preview-pack/ui/Extension";
import activate3 from "../../plugins/smart-collections/ui/Extension";
import activate4 from "../../plugins/smart-organize/ui/Extension";
import activate5 from "../../plugins/image-tools/ui/Extension";
import { provideTestSources } from "../../src/store/plugins/extensions/runtime";
import { panelServices } from "../../src/store/plugins/extensions/services";
import { bindHost } from "../../sdk/host";
bindHost(panelServices());
provideTestSources({
  "official.batch-number": numbering,
  "official.git-integration": activate0,
  "official.ambient-wallpaper": activate1,
  "official.file-preview-pack": activate2,
  "official.smart-collections": activate3,
  "official.smart-organize": activate4,
  "official.image-tools": activate5,
});
