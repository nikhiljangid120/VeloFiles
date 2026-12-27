//! Pairing checks for the signed outer archive and NSH's independently verified package.
use super::{
    APP_ID, MinimalManifest, rename_dir_with_retry, service, trust, validate_plugin_dir,
    validate_plugin_id,
};
use serde::Deserialize;
use std::{fs, path::Path};

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct UiPackage {
    runtime: String,
    entry: String,
    api: String,
    build: u32,
}

// Older descriptors remain readable for migration and downgrade checks only.
pub(super) fn requires_update(m: &MinimalManifest) -> bool {
    m.ui.as_ref().is_some_and(|ui| ui.api != "2.0")
}

pub(super) fn validate(m: &MinimalManifest) -> Result<(), String> {
    if m.runtime == "nsh-extension" {
        if m.ui.is_none()
            || m.entry != "ui.nshpkg"
            || m.sandbox.is_some()
            || !m.permissions.is_empty()
            || m.worker_protocol.is_some()
            || ["actions", "previewers", "virtualFolders"]
                .iter()
                .any(|k| m.contributes.get(k).is_some())
        {
            return Err("A UI-only plugin cannot declare native contributions".into());
        }
        super::compatible_version(&m.version, m.min_app_version.as_deref())?;
    }
    if let Some(ui) = &m.ui {
        if !matches!(m.runtime.as_str(), "nsh-extension" | "sidecar")
            || ui.runtime != "nsh-extension"
            || ui.entry != "ui.nshpkg"
            || !matches!(ui.api.as_str(), "1.0" | "2.0")
            || ui.build == 0
            || (m.runtime == "sidecar" && m.entry.eq_ignore_ascii_case(&ui.entry))
        {
            return Err("Invalid NSH extension descriptor".into());
        }
    }
    Ok(())
}

fn verify_ui(
    bytes: &[u8],
    m: &MinimalManifest,
    trust: &nsh_package::TrustStore,
) -> Result<(), String> {
    let ui = m.ui.as_ref().ok_or("Missing UI descriptor")?;
    // Verify before swapping directories. The engine separately checks runtime
    // capabilities, revocations and the persistent rollback floor on activation.
    let package = trust.verify(bytes, "").map_err(|e| e.to_string())?;
    let extension = package.extension.ok_or("Expected an NSH extension")?;
    if ui.api != "2.0"
        || package.app.id != format!("{APP_ID}.{}", m.id)
        || package.app.version != m.version
        || package.app.build != u64::from(ui.build)
        || extension.host != APP_ID
        || extension.api != nsh_package::ApiVersion::new(2, 0)
    {
        return Err("Extension does not match this plugin release".into());
    }
    Ok(())
}

pub(super) fn package(dir: &Path, m: &MinimalManifest) -> Result<Vec<u8>, String> {
    let file = dir.join("ui.nshpkg");
    if fs::metadata(&file).map_err(|e| e.to_string())?.len() > 16 * 1024 * 1024 {
        return Err("UI package exceeds 16 MiB".into());
    }
    let bytes = fs::read(file).map_err(|e| e.to_string())?;
    let app: serde_json::Value =
        serde_json::from_str(include_str!("../../../nsh.json")).map_err(|e| e.to_string())?;
    let mut roots = nsh_package::TrustStore::new();
    for root in app["extensions"]["roots"]
        .as_array()
        .ok_or("Missing extension roots")?
    {
        roots.add_root(
            nsh_package::PublicKey::from_base64(root.as_str().ok_or("Invalid extension root")?)
                .map_err(|e| e.to_string())?,
        );
    }
    verify_ui(&bytes, m, &roots)?;
    Ok(bytes)
}

fn reviewed(dir: &Path, id: &str, approval: &str) -> Result<MinimalManifest, String> {
    let (m, _) = validate_plugin_dir(dir)?;
    if m.id != id || m.ui.is_none() || trust::inspect(dir, &m, true)?.approval != approval {
        return Err("Plugin changed during UI activation".into());
    }
    Ok(m)
}

pub(super) fn read(root: &Path, id: &str, approval: &str) -> Result<Vec<u8>, String> {
    validate_plugin_id(id)?;
    let dir = root.join(id);
    let m = reviewed(&dir, id, approval)?;
    package(&dir, &m)
}

pub(super) fn discard_backup(root: &Path, id: &str) -> Result<(), String> {
    let backup = root.join(format!("._backup_{id}"));
    if backup.exists() {
        fs::remove_dir_all(backup).map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub(super) fn finish(
    root: &Path,
    id: &str,
    approval: &str,
    success: Option<bool>,
) -> Result<(), String> {
    validate_plugin_id(id)?;
    let dir = root.join(id);
    reviewed(&dir, id, approval)?;
    settle(root, id, success)
}

fn settle(root: &Path, id: &str, success: Option<bool>) -> Result<(), String> {
    let dir = root.join(id);
    if success == Some(true) {
        return discard_backup(root, id);
    }
    let backup = root.join(format!("._backup_{id}"));
    // None is startup recovery. Never delete a previously confirmed install.
    if success.is_none() && !backup.exists() {
        return Ok(());
    }
    service::stop_service(id);
    let scratch = tempfile::tempdir_in(root).map_err(|e| e.to_string())?;
    let rejected = scratch.path().join("rejected");
    rename_dir_with_retry(&dir, &rejected).map_err(|e| e.to_string())?;
    if backup.exists()
        && let Err(err) = rename_dir_with_retry(&backup, &dir)
    {
        rename_dir_with_retry(&rejected, &dir).map_err(|e| e.to_string())?;
        return Err(err.to_string());
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn activation_and_recovery_preserve_only_the_correct_release() {
        let root = tempfile::tempdir().unwrap();
        let root = root.path();
        let id = "official.demo";
        let current = root.join(id);
        let backup = root.join("._backup_official.demo");
        for outcome in [Some(false), None, Some(true)] {
            fs::create_dir(&current).unwrap();
            fs::create_dir(&backup).unwrap();
            fs::write(current.join("version"), "new").unwrap();
            fs::write(backup.join("version"), "old").unwrap();
            settle(root, id, outcome).unwrap();
            let version = if outcome == Some(true) { "new" } else { "old" };
            assert_eq!(
                fs::read_to_string(current.join("version")).unwrap(),
                version
            );
            assert!(!backup.exists());
            settle(root, id, None).unwrap();
            assert!(current.exists());
            settle(root, id, Some(false)).unwrap();
            assert!(!current.exists());
        }
    }

    #[test]
    fn require_matching_ui_and_no_native_access_for_ui_only() {
        let mut manifest = json!({"id":"official.demo","name":"Demo","version":"1.0.0",
            "runtime":"nsh-extension","entry":"ui.nshpkg",
            "ui":{"runtime":"nsh-extension","entry":"ui.nshpkg","api":"2.0","build":3}});
        let m = serde_json::from_value(manifest.clone()).unwrap();
        validate(&m).unwrap();
        use nsh_package::{
            ApiVersion, App, Contents, Extension, SecretKey, TrustStore, build, certify,
        };
        let root = SecretKey::generate().unwrap();
        let leaf = SecretKey::generate().unwrap();
        let app = App {
            id: format!("{APP_ID}.official.demo"),
            name: "Demo".into(),
            version: "1.0.0".into(),
            build: 3,
        };
        let cert = certify(
            &root,
            &leaf.public(),
            std::slice::from_ref(&app.id),
            0,
            4_102_444_800,
        );
        let contents = Contents::new(app, "export default function activate() {}")
            .extension(Extension::new(APP_ID, ApiVersion::new(2, 0)));
        let bytes = build(&contents, &leaf, &cert).unwrap();
        let mut trust = TrustStore::new();
        assert!(verify_ui(&bytes, &m, &trust).is_err());
        trust.add_root(root.public());
        verify_ui(&bytes, &m, &trust).unwrap();
        let mut previous = manifest.clone();
        previous["ui"]["api"] = json!("1.0");
        let previous: MinimalManifest = serde_json::from_value(previous).unwrap();
        assert!(requires_update(&previous));
        assert!(verify_ui(&bytes, &previous, &trust).is_err());
        assert!(verify_ui(&bytes[..16], &m, &trust).is_err());
        manifest["ui"]["build"] = json!(4);
        assert!(
            verify_ui(
                &bytes,
                &serde_json::from_value(manifest.clone()).unwrap(),
                &trust
            )
            .is_err()
        );
        manifest["permissions"] = json!(["fs:read"]);
        assert!(validate(&serde_json::from_value(manifest).unwrap()).is_err());
    }
}
