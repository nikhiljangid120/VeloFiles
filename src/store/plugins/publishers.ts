import registry from "../../../plugin-registry.json";

export interface Publisher {
  namespace: string;
  name: string;
  repository: string;
  branch: string;
  keys: string[];
}
const official = { namespace: "official", name: "VeloFiles", repository: registry.repository, branch: registry.branch, keys: [] };
// Only first-party history may reference the previous release repository.
export const previousOfficial = registry.previousRepositories.map(repository => ({ ...official, repository }));
export const publishers: readonly Publisher[] = [official, ...registry.publishers as Publisher[]];

export function publisherFor(id: string) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*\.[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) return;
  const [namespace] = id.split(".");
  return publishers.find((p) => p.namespace === namespace);
}

export function trustedRecord(rec: { id: string; verifiedOfficial: boolean; publisher: string }) {
  const p = publisherFor(rec.id);
  return !!p && (p.namespace === "official" ? rec.verifiedOfficial : !rec.verifiedOfficial && rec.publisher === p.name);
}
export const repositoryUrl = (p: Publisher) => "https://github.com/" + p.repository;
export const indexUrl = (p: Publisher) =>
  "https://raw.githubusercontent.com/" + p.repository + "/" + p.branch + "/plugins-registry.json";
