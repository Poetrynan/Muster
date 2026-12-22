//! Agent bridge: lets an MCP client (Claude Desktop, Cursor, Codex, ...) read Muster's
//! synced data and ask the running app to download course materials.
//!
//! Two halves:
//! - In the running app, the frontend calls `write_agent_snapshot` after every store
//!   change (debounced). The snapshot holds course data only: no API keys, cookies,
//!   session tokens or settings other than the download folder.
//! - `Muster --mcp` (see `mcp.rs`) reads that snapshot plus the downloaded course files
//!   and serves them over the Model Context Protocol on stdio.
//!
//! `Muster --sync-now` asks the running instance to start a background sync.
//! `Muster --download-plan <file>` asks it to run a validated download plan (written by
//! the MCP server; the frontend executes it through the normal download manager).
//! The single-instance plugin forwards the args; if Muster was not running, the new
//! instance starts and the frontend picks the request up via `take_agent_request`.

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

pub const SYNC_NOW_ARG: &str = "--sync-now";
pub const MCP_ARG: &str = "--mcp";
pub const DOWNLOAD_PLAN_ARG: &str = "--download-plan";
pub const SYNC_REQUEST_EVENT: &str = "agent-sync-request";
pub const DOWNLOAD_REQUEST_EVENT: &str = "agent-download-request";

static PENDING_SYNC: AtomicBool = AtomicBool::new(false);
static PENDING_DOWNLOAD_PLAN: Mutex<Option<String>> = Mutex::new(None);

/// `<data dir>/muster/claude-snapshot.json` (same folder as the saved session).
/// Windows: `%APPDATA%\muster`, macOS: `~/Library/Application Support/muster`.
pub fn snapshot_path() -> PathBuf {
    let mut path = dirs::data_dir().unwrap_or_else(|| PathBuf::from("."));
    path.push("muster");
    path.push("claude-snapshot.json");
    path
}

pub fn args_request_sync<I, S>(args: I) -> bool
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    args.into_iter().any(|a| a.as_ref() == SYNC_NOW_ARG)
}

/// Extract the value of `--download-plan <file>` (also accepts `--download-plan=<file>`).
pub fn args_download_plan<I, S>(args: I) -> Option<String>
where
    I: IntoIterator<Item = S>,
    S: AsRef<str>,
{
    let mut iter = args.into_iter().map(|a| a.as_ref().to_string());
    while let Some(a) = iter.next() {
        if a == DOWNLOAD_PLAN_ARG {
            if let Some(v) = iter.next() {
                if !v.trim().is_empty() {
                    return Some(v);
                }
            }
            return None;
        }
        if let Some(v) = a.strip_prefix("--download-plan=") {
            let v = v.trim();
            if !v.is_empty() {
                return Some(v.to_string());
            }
        }
    }
    None
}

pub fn mark_sync_requested() {
    PENDING_SYNC.store(true, Ordering::SeqCst);
}

pub fn mark_download_requested(plan_path: String) {
    if let Ok(mut guard) = PENDING_DOWNLOAD_PLAN.lock() {
        *guard = Some(plan_path);
    }
}

/// Returns true once per pending `--sync-now` request.
#[tauri::command]
pub fn take_agent_sync_request() -> bool {
    PENDING_SYNC.swap(false, Ordering::SeqCst)
}

/// Returns the plan path once per pending `--download-plan` request.
#[tauri::command]
pub fn take_agent_download_request() -> Option<String> {
    PENDING_DOWNLOAD_PLAN
        .lock()
        .ok()
        .and_then(|mut guard| guard.take())
}

/// Read the JSON content of a download plan written by the MCP server. Only files inside
/// Muster's own `mcp-jobs` folder are accepted.
#[tauri::command]
pub async fn read_agent_download_plan(path: String) -> Result<String, String> {
    tokio::task::spawn_blocking(move || {
        let dir = jobs_dir();
        let requested = PathBuf::from(&path);
        let canonical = requested
            .canonicalize()
            .map_err(|e| format!("download plan not found: {e}"))?;
        let canonical_dir = dir.canonicalize().unwrap_or(dir);
        if !Path::new(&canonical).starts_with(&canonical_dir) {
            return Err("download plan must live in Muster's mcp-jobs folder".to_string());
        }
        std::fs::read_to_string(&canonical).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

fn jobs_dir() -> PathBuf {
    let mut dir = dirs::data_dir().unwrap_or_else(|| PathBuf::from("."));
    dir.push("muster");
    dir.push("mcp-jobs");
    dir
}

/// Write the snapshot atomically (temp file + rename) so the MCP reader never sees a
/// half-written file. `download_path` is the user's setting; it is resolved here so the
/// MCP side uses exactly the folder Muster downloads into.
#[tauri::command]
pub async fn write_agent_snapshot(json: String, download_path: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || {
        let mut value: serde_json::Value =
            serde_json::from_str(&json).map_err(|e| format!("invalid snapshot json: {e}"))?;
        let root = crate::local_docs::resolve_download_root(&download_path);
        if let Some(obj) = value.as_object_mut() {
            obj.insert(
                "downloadRoot".into(),
                serde_json::Value::String(root.to_string_lossy().to_string()),
            );
            obj.insert(
                "writtenAt".into(),
                serde_json::Value::String(chrono::Local::now().to_rfc3339()),
            );
        }
        let path = snapshot_path();
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        }
        let tmp = path.with_extension("json.tmp");
        let bytes = serde_json::to_vec(&value).map_err(|e| e.to_string())?;
        std::fs::write(&tmp, bytes).map_err(|e| e.to_string())?;
        std::fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Actual path of the running Muster executable, for the "Connect an AI agent" panel
/// (so the copied config points at the real binary rather than a placeholder).
#[tauri::command]
pub fn get_agent_executable_path() -> Result<String, String> {
    std::env::current_exe()
        .map(|p| p.to_string_lossy().to_string())
        .map_err(|e| e.to_string())
}

/// Write the status of an MCP-triggered download job (`mcp-jobs/status.json`), read by
/// the MCP server's `get_download_status` tool.
#[tauri::command]
pub async fn write_agent_download_status(json: String) -> Result<(), String> {
    tokio::task::spawn_blocking(move || {
        let value: serde_json::Value =
            serde_json::from_str(&json).map_err(|e| format!("invalid status json: {e}"))?;
        let path = status_path();
        if let Some(dir) = path.parent() {
            std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
        }
        let tmp = path.with_extension("json.tmp");
        let bytes = serde_json::to_vec_pretty(&value).map_err(|e| e.to_string())?;
        std::fs::write(&tmp, bytes).map_err(|e| e.to_string())?;
        std::fs::rename(&tmp, &path).map_err(|e| e.to_string())?;
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

fn status_path() -> PathBuf {
    jobs_dir().join("status.json")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn detects_sync_arg() {
        assert!(args_request_sync(["muster.exe", "--sync-now"]));
        assert!(!args_request_sync(["muster.exe"]));
    }

    #[test]
    fn detects_download_plan_arg() {
        assert_eq!(
            args_download_plan(["muster.exe", "--download-plan", "p.json"]),
            Some("p.json".into())
        );
        assert_eq!(
            args_download_plan(["muster.exe", "--download-plan=p.json"]),
            Some("p.json".into())
        );
        assert_eq!(args_download_plan(["muster.exe", "--download-plan"]), None);
        assert_eq!(args_download_plan(["muster.exe"]), None);
    }

    #[test]
    fn pending_flag_is_consumed_once() {
        mark_sync_requested();
        assert!(take_agent_sync_request());
        assert!(!take_agent_sync_request());
    }

    #[test]
    fn pending_download_plan_is_consumed_once() {
        mark_download_requested("plan.json".into());
        assert_eq!(take_agent_download_request().as_deref(), Some("plan.json"));
        assert_eq!(take_agent_download_request(), None);
    }
}
