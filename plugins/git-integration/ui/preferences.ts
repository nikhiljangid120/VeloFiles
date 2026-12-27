import { adoptPluginSettings, getSavedPluginSettingValue, setPluginSettingValue, legacyPreference } from "../../../sdk/host";
import { signal } from "nsh";

const ID = "official.git-integration";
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

const preferences = {
  gitStatusEnabled: ["gitStatusEnabled", _gitStatusEnabled],
  gitLiveWatchEnabled: ["gitLiveWatchEnabled", _gitLiveWatchEnabled],
  gitExecutablePath: ["gitExecutablePath", _gitExecutablePath],
  gitShowCleanBadge: ["gitShowCleanBadge", _gitShowCleanBadge],
  gitShowIgnoredBadge: ["gitShowIgnoredBadge", _gitShowIgnoredBadge],
  gitShowStatusBarBranch: ["gitShowStatusBarBranch", _gitShowStatusBarBranch],
  gitScanChildRepos: ["gitScanChildRepos", _gitScanChildRepos],
  gitLocalDrivesOnly: ["gitLocalDrivesOnly", _gitLocalDrivesOnly],
  gitTimeoutSecs: ["gitTimeoutSecs", _gitTimeoutSecs],
  gitMaxChildRepos: ["gitMaxChildRepos", _gitMaxChildRepos],
  gitMaxConcurrency: ["gitMaxConcurrency", _gitMaxConcurrency],
} as const;

export function restorePreferences() {
  const saved: Partial<Record<keyof typeof preferences, unknown>> = {};
  const migrate: Array<keyof typeof preferences> = [];
  for (const legacy of Object.keys(preferences) as Array<keyof typeof preferences>) {
    const [key] = preferences[legacy];
    const value = getSavedPluginSettingValue(ID, key);
    saved[legacy] = value ?? legacyPreference(legacy);
    if (value === undefined && saved[legacy] !== undefined) migrate.push(legacy);
  }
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
  const values: Record<string, string | number | boolean> = {};
  for (const legacy of migrate) {
    const [key, normalized] = preferences[legacy];
    values[key] = normalized();
  }
  adoptPluginSettings(ID, values);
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
  setPluginSettingValue(ID, "gitStatusEnabled", _gitStatusEnabled());
}

export function setGitLiveWatchEnabled(enabled: boolean) {
  _gitLiveWatchEnabled.set(enabled);
  setPluginSettingValue(ID, "gitLiveWatchEnabled", _gitLiveWatchEnabled());
}

export function setGitExecutablePathPref(path: string) {
  _gitExecutablePath.set(path.trim());
  setPluginSettingValue(ID, "gitExecutablePath", _gitExecutablePath());
}

export function setGitShowCleanBadge(show: boolean) {
  _gitShowCleanBadge.set(show);
  setPluginSettingValue(ID, "gitShowCleanBadge", _gitShowCleanBadge());
}

export function setGitShowIgnoredBadge(show: boolean) {
  _gitShowIgnoredBadge.set(show);
  setPluginSettingValue(ID, "gitShowIgnoredBadge", _gitShowIgnoredBadge());
}

export function setGitShowStatusBarBranch(show: boolean) {
  _gitShowStatusBarBranch.set(show);
  setPluginSettingValue(ID, "gitShowStatusBarBranch", _gitShowStatusBarBranch());
}

export function setGitScanChildRepos(enabled: boolean) {
  _gitScanChildRepos.set(enabled);
  setPluginSettingValue(ID, "gitScanChildRepos", _gitScanChildRepos());
}

export function setGitLocalDrivesOnly(enabled: boolean) {
  _gitLocalDrivesOnly.set(enabled);
  setPluginSettingValue(ID, "gitLocalDrivesOnly", _gitLocalDrivesOnly());
}

export function setGitTimeoutSecs(secs: number) {
  _gitTimeoutSecs.set(Math.max(1, Math.min(60, Math.round(secs))));
  setPluginSettingValue(ID, "gitTimeoutSecs", _gitTimeoutSecs());
}

export function setGitMaxChildRepos(limit: number) {
  _gitMaxChildRepos.set(Math.max(8, Math.min(256, Math.round(limit))));
  setPluginSettingValue(ID, "gitMaxChildRepos", _gitMaxChildRepos());
}

export function setGitMaxConcurrency(workers: number) {
  _gitMaxConcurrency.set(Math.max(1, Math.min(4, Math.round(workers))));
  setPluginSettingValue(ID, "gitMaxConcurrency", _gitMaxConcurrency());
}
