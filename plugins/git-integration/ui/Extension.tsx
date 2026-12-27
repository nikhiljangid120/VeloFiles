import { Status } from "./Status";
import { GitStatusBadgeOverlay } from "./GitStatusBadge";
import {
  restorePreferences,
  gitShowIgnoredBadge,
  gitScanChildRepos,
  gitLocalDrivesOnly,
  gitTimeoutSecs,
  gitMaxChildRepos,
  gitMaxConcurrency,
} from "./preferences";
import {
  startGit,
  cleanupGitStatusJobs,
  bumpGitRefreshSeq,
  invalidateGitStatusForDir,
  gitRefreshSeq,
  requestGitStatusForDir,
  cancelGitStatusChannel,
} from "./gitStatus";
import { stopGitWatchers, syncGitWatchers, unwatchGitPaths } from "./gitWatch";
import { createPanel } from "./Settings";
import { bindHost } from "../../../sdk/host";

import type { VeloFilesAPI } from "../../../sdk/velofiles";

export default function activate(api: VeloFilesAPI) {
  bindHost(api.services);
  return api.register("official.git-integration", (plugin) => {
    plugin.registerSettings(createPanel());
    plugin.registerStatusBar(Status);
    plugin.contribute({
      start() { restorePreferences(); startGit(); },
      sync: syncGitWatchers,
      stop() { stopGitWatchers(); cleanupGitStatusJobs(); },
      focus: bumpGitRefreshSeq,
      beforeDelete: unwatchGitPaths,
      invalidate: (path) => invalidateGitStatusForDir(path, { listingWillReload: true }),
      cancelJobs: cleanupGitStatusJobs,
      overlay: (props) => <GitStatusBadgeOverlay path={props.path} iconSize={props.iconSize} />,
      observeDirectory(path, entries, channel) {
        gitShowIgnoredBadge();
        gitScanChildRepos();
        gitLocalDrivesOnly();
        gitTimeoutSecs();
        gitMaxChildRepos();
        gitMaxConcurrency();
        gitRefreshSeq();
        let live = true;
        queueMicrotask(() => {
          if (live) requestGitStatusForDir(path, entries, { channel, force: false });
        });
        return () => { live = false; cancelGitStatusChannel(channel); };
      },
    });
  });
}
