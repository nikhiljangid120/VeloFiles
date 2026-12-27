import { extension } from "./plugin";
import { signal } from "nsh";

const _gitStatusEnabled = signal(true);
const _gitLiveWatchEnabled = signal(true);
const _gitExecutablePath = signal("");
const _gitShowCleanBadge = signal(true);
const _gitShowIgnoredBadge = signal(false);
const _gitShowStatusBarBranch = signal(true);
const _gitScanChildRepos = signal(true);
const _gitLocalDrivesOnly = signal(true);
const _gitTimeoutSecs = signal(5);
const _gitMaxChildRepos = signal(64);
const _gitMaxConcurrency = signal(2);

export function restorePreferences() {
  const saved = extension.api.settings.read();
  if (typeof saved.gitStatusEnabled === "boolean") {
    _gitStatusEnabled.set(saved.gitStatusEnabled);
  }
  if (typeof saved.gitLiveWatchEnabled === "boolean") {
    _gitLiveWatchEnabled.set(saved.gitLiveWatchEnabled);
  }
  if (typeof saved.gitExecutablePath === "string") {
    _gitExecutablePath.set(saved.gitExecutablePath.trim());
  }
  if (typeof saved.gitShowCleanBadge === "boolean") {
    _gitShowCleanBadge.set(saved.gitShowCleanBadge);
  }
  if (typeof saved.gitShowIgnoredBadge === "boolean") {
    _gitShowIgnoredBadge.set(saved.gitShowIgnoredBadge);
  }
  if (typeof saved.gitShowStatusBarBranch === "boolean") {
    _gitShowStatusBarBranch.set(saved.gitShowStatusBarBranch);
  }
  if (typeof saved.gitScanChildRepos === "boolean") {
    _gitScanChildRepos.set(saved.gitScanChildRepos);
  }
  if (typeof saved.gitLocalDrivesOnly === "boolean") {
    _gitLocalDrivesOnly.set(saved.gitLocalDrivesOnly);
  }
  if (typeof saved.gitTimeoutSecs === "number" && Number.isFinite(saved.gitTimeoutSecs)) {
    _gitTimeoutSecs.set(Math.max(1, Math.min(60, Math.round(saved.gitTimeoutSecs))));
  }
  if (typeof saved.gitMaxChildRepos === "number" && Number.isFinite(saved.gitMaxChildRepos)) {
    _gitMaxChildRepos.set(Math.max(8, Math.min(256, Math.round(saved.gitMaxChildRepos))));
  }
  if (typeof saved.gitMaxConcurrency === "number" && Number.isFinite(saved.gitMaxConcurrency)) {
    _gitMaxConcurrency.set(Math.max(1, Math.min(4, Math.round(saved.gitMaxConcurrency))));
  }
}

export const gitStatusEnabled = () => _gitStatusEnabled();
export const gitLiveWatchEnabled = () => _gitLiveWatchEnabled();
export const gitExecutablePath = () => _gitExecutablePath();
export const gitShowCleanBadge = () => _gitShowCleanBadge();
export const gitShowIgnoredBadge = () => _gitShowIgnoredBadge();
export const gitShowStatusBarBranch = () => _gitShowStatusBarBranch();
export const gitScanChildRepos = () => _gitScanChildRepos();
export const gitLocalDrivesOnly = () => _gitLocalDrivesOnly();
export const gitTimeoutSecs = () => _gitTimeoutSecs();
export const gitMaxChildRepos = () => _gitMaxChildRepos();
export const gitMaxConcurrency = () => _gitMaxConcurrency();

export function setGitStatusEnabled(enabled: boolean) {
  _gitStatusEnabled.set(enabled);
  extension.api.settings.set("gitStatusEnabled", _gitStatusEnabled());
}

export function setGitLiveWatchEnabled(enabled: boolean) {
  _gitLiveWatchEnabled.set(enabled);
  extension.api.settings.set("gitLiveWatchEnabled", _gitLiveWatchEnabled());
}

export function setGitExecutablePathPref(path: string) {
  _gitExecutablePath.set(path.trim());
  extension.api.settings.set("gitExecutablePath", _gitExecutablePath());
}

export function setGitShowCleanBadge(show: boolean) {
  _gitShowCleanBadge.set(show);
  extension.api.settings.set("gitShowCleanBadge", _gitShowCleanBadge());
}

export function setGitShowIgnoredBadge(show: boolean) {
  _gitShowIgnoredBadge.set(show);
  extension.api.settings.set("gitShowIgnoredBadge", _gitShowIgnoredBadge());
}

export function setGitShowStatusBarBranch(show: boolean) {
  _gitShowStatusBarBranch.set(show);
  extension.api.settings.set("gitShowStatusBarBranch", _gitShowStatusBarBranch());
}

export function setGitScanChildRepos(enabled: boolean) {
  _gitScanChildRepos.set(enabled);
  extension.api.settings.set("gitScanChildRepos", _gitScanChildRepos());
}

export function setGitLocalDrivesOnly(enabled: boolean) {
  _gitLocalDrivesOnly.set(enabled);
  extension.api.settings.set("gitLocalDrivesOnly", _gitLocalDrivesOnly());
}

export function setGitTimeoutSecs(secs: number) {
  _gitTimeoutSecs.set(Math.max(1, Math.min(60, Math.round(secs))));
  extension.api.settings.set("gitTimeoutSecs", _gitTimeoutSecs());
}

export function setGitMaxChildRepos(limit: number) {
  _gitMaxChildRepos.set(Math.max(8, Math.min(256, Math.round(limit))));
  extension.api.settings.set("gitMaxChildRepos", _gitMaxChildRepos());
}

export function setGitMaxConcurrency(workers: number) {
  _gitMaxConcurrency.set(Math.max(1, Math.min(4, Math.round(workers))));
  extension.api.settings.set("gitMaxConcurrency", _gitMaxConcurrency());
}
