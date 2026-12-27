//! Verify releases with the exact same format, policy and signature checks as the app.
use semver::Version;
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{Read, Seek},
    path::{Component, Path, PathBuf},
};

const APP_ID: &str = env!("VELOFILES_APP_ID");
const OFFICIAL_KEYS: &str = include_str!("../../../official-keys.json");

#[path = "../../verification/policy.rs"]
#[allow(dead_code)]
mod policy;
#[path = "../../verification/trust.rs"]
#[allow(dead_code)]
mod trust;
mod extension {
    use super::{APP_ID, MinimalManifest};
    use serde::Deserialize;
    use std::{fs, path::Path};
    include!("../../verification/ui.rs");
}
mod rpc {
    use super::MinimalManifest;
    use std::collections::BTreeSet;
    include!("../../verification/methods.rs");
}
include!("../../verification/archive.rs");
pub use trust::payload as signing_payload;

#[cfg(test)]
fn make_staging_dir(root: &Path) -> Result<PathBuf, String> {
    tempfile::tempdir_in(root)
        .map(|d| d.keep())
        .map_err(|e| e.to_string())
}

pub fn verify_official_archive(archive: &Path, expected: &str) -> Result<(), String> {
    let scratch = tempfile::tempdir().map_err(|e| e.to_string())?;
    let file = fs::File::open(archive).map_err(|e| e.to_string())?;
    let root = unpack_archive(file, scratch.path())?;
    let (manifest, raw, identity) = validate_release(&root)?;
    if extension::requires_update(&manifest) || !identity.official || raw != expected {
        return Err("Expected a trusted release matching the source plugin.json".into());
    }
    Ok(())
}
