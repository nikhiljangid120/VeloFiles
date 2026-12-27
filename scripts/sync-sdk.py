"""Check a vendored SDK snapshot or update it from a reviewed local Git commit."""
import argparse
import hashlib
import io
import json
from pathlib import Path
import subprocess
import tarfile

root = Path(__file__).resolve().parents[1]
lock = root / "sdk.lock"
plugins = (root / "scripts/package-plugins.ps1").is_file()
tools = {"scripts/plugin-signing.ps1", "scripts/plugin-ui.ps1",
         "scripts/setup-plugin-signing.ps1", "scripts/publish-plugin-registry.ps1"}


def included(name):
    if name in tools:
        return plugins
    if not name.startswith("sdk/"):
        return False
    if plugins:
        return True
    return (name.startswith(("sdk/rust/", "sdk/verification/"))
            or name.endswith((".ts", ".json", "MANIFEST.md")) and name.count("/") == 1)


def destination(name):
    if not included(name) or any(c in name for c in "\\:") or ".." in name.split("/"):
        raise ValueError(name)
    path = (root / name).resolve()
    if not path.is_relative_to(root) or path != root / name:
        raise ValueError(name)
    return path


def digest(data):
    return hashlib.sha256(data.replace(b"\r\n", b"\n")).hexdigest()


def verify(pin):
    for name, expected in pin["files"].items():
        path = destination(name)
        if not path.is_file() or digest(path.read_bytes()) != expected:
            raise SystemExit("SDK drift: " + name)
    tracked = subprocess.check_output(["git", "ls-files", "-co", "--exclude-standard", "--", "sdk", "scripts"], cwd=root).decode().splitlines()
    extra = {name for name in tracked if included(name) and (root / name).exists()} - set(pin["files"])
    if extra:
        raise SystemExit("Unpinned SDK files: " + str(sorted(extra)))
    if pin["version"] != json.loads((root / "sdk/package.json").read_text())["version"]:
        raise SystemExit("Wrong SDK version")
    print("SDK", pin["version"], pin["commit"], len(pin["files"]), "files verified")


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--from-repo", type=Path)
parser.add_argument("--ref", default="HEAD")
args = parser.parse_args()
old = json.loads(lock.read_text()) if lock.exists() else None
if not args.from_repo:
    if not old:
        raise SystemExit("Missing sdk.lock")
    verify(old)
else:
    def git(*cmd):
        return subprocess.check_output(["git", "-C", str(args.from_repo), *cmd])
    commit = git("rev-parse", "--verify", "--end-of-options", args.ref + "^{commit}").decode().strip()
    bundle = git("archive", "--format=tar", commit, "sdk", "scripts")
    with tarfile.open(fileobj=io.BytesIO(bundle), mode="r:") as tar:
        data = {m.name: tar.extractfile(m).read() for m in tar if m.isfile() and included(m.name)}
    package = json.loads(data["sdk/package.json"])
    if package["name"] != "@velofiles/plugin-sdk" or (plugins and not tools <= data.keys()):
        raise SystemExit("Invalid SDK source")
    if old:
        verify(old)
        for name in old["files"].keys() - data.keys():
            destination(name).unlink()
    for name, content in data.items():
        path = destination(name)
        path.parent.mkdir(parents=True, exist_ok=True)
        if not path.exists() or digest(path.read_bytes()) != digest(content):
            path.write_bytes(content)
    pin = {"repository": "shixiaozhong/VeloFiles-SDK", "version": package["version"],
           "commit": commit, "files": {k: digest(v) for k, v in sorted(data.items())}}
    verify(pin)
    lock.write_text(json.dumps(pin, indent=2) + "\n", encoding="utf-8")
