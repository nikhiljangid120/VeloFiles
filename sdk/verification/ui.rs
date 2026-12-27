#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct UiPackage {
    runtime: String,
    entry: String,
    api: String,
    build: u32,
}

// The retired 2.0 development API is inventory-only. Never activate its signed UI.
pub(super) fn requires_update(m: &MinimalManifest) -> bool {
    m.ui.as_ref().is_some_and(|ui| ui.api != "1.0")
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
    if ui.api != "1.0"
        || package.app.id != format!("{APP_ID}.{}", m.id)
        || package.app.version != m.version
        || package.app.build != u64::from(ui.build)
        || extension.host != APP_ID
        || extension.api != nsh_package::ApiVersion::new(1, 0)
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
        serde_json::from_str(include_str!("../../nsh.json")).map_err(|e| e.to_string())?;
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
