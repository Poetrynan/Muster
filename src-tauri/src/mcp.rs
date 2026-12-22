//! `Muster --mcp`: a Model Context Protocol server on stdio.
//!
//! It serves the snapshot written by the running app (`agent_bridge.rs`) and the course
//! files Muster downloaded, so an MCP client such as Claude Desktop can answer questions
//! about the user's units, deadlines, announcements, grades, exams, timetable, recordings
//! and lecture materials. Every tool is read-only except `refresh_muster`, which only asks
//! the running app to start its normal background sync.
//!
//! Protocol: newline-delimited JSON-RPC 2.0. Nothing but protocol messages may be written
//! to stdout; diagnostics go to stderr.

use crate::agent_bridge::{snapshot_path, DOWNLOAD_PLAN_ARG, SYNC_NOW_ARG};
use crate::local_docs;
use chrono::{DateTime, Datelike, Duration, Local, NaiveDate, NaiveDateTime, TimeZone};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::io::{BufRead, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::OnceLock;

const SERVER_NAME: &str = "muster";
const SUPPORTED_PROTOCOLS: &[&str] = &["2025-06-18", "2025-03-26", "2024-11-05"];

const INSTRUCTIONS: &str = "Muster mirrors the user's Monash University Moodle (units, assessments, \
deadlines, announcements, grades, unit info, Panopto recordings), the Monash student portal \
(exam timetable, Allocate+ class timetable) and the lecture files Muster downloaded. \
Start with muster_overview. Unit arguments accept a unit code such as FIT1045. Data is as of \
Muster's last sync (see lastSync / snapshotWrittenAt); if it is older than about 12 hours and \
the user needs current information, call refresh_muster and check again a few minutes later. \
For lecture content use search_materials, then read_material on the file it returns. To fetch materials that are not on disk yet, call download_materials (it dry-runs by default; pass confirm=true with dry_run=false to download), then poll get_download_status.";

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

pub fn run_stdio() -> i32 {
    let rt = match tokio::runtime::Builder::new_multi_thread()
        .worker_threads(2)
        .enable_all()
        .build()
    {
        Ok(rt) => rt,
        Err(e) => {
            eprintln!("[muster-mcp] failed to start runtime: {e}");
            return 1;
        }
    };
    eprintln!(
        "[muster-mcp] ready; snapshot: {}",
        snapshot_path().display()
    );

    let stdin = std::io::stdin();
    let mut stdout = std::io::stdout();
    for line in stdin.lock().lines() {
        let Ok(line) = line else { break };
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let out = match serde_json::from_str::<Value>(line) {
            Ok(Value::Array(batch)) => {
                let replies: Vec<Value> = batch
                    .into_iter()
                    .filter_map(|m| rt.block_on(handle_message(m)))
                    .collect();
                if replies.is_empty() {
                    None
                } else {
                    Some(Value::Array(replies))
                }
            }
            Ok(msg) => rt.block_on(handle_message(msg)),
            Err(e) => Some(rpc_error(Value::Null, -32700, &format!("parse error: {e}"))),
        };
        if let Some(out) = out {
            let mut text = serde_json::to_string(&out).unwrap_or_default();
            text.push('\n');
            if stdout.write_all(text.as_bytes()).is_err() || stdout.flush().is_err() {
                break;
            }
        }
    }
    0
}

fn rpc_error(id: Value, code: i64, message: &str) -> Value {
    json!({"jsonrpc": "2.0", "id": id, "error": {"code": code, "message": message}})
}

async fn handle_message(msg: Value) -> Option<Value> {
    let method = msg
        .get("method")
        .and_then(Value::as_str)
        .unwrap_or("")
        .to_string();
    let id = msg.get("id").cloned();
    let params = msg.get("params").cloned().unwrap_or(Value::Null);

    // Notifications (no id) never get a reply.
    let id = id?;
    if method.is_empty() {
        // A response to something we never sent; ignore.
        return None;
    }

    let result = match method.as_str() {
        "initialize" => {
            let requested = params
                .get("protocolVersion")
                .and_then(Value::as_str)
                .unwrap_or("");
            let version = if SUPPORTED_PROTOCOLS.contains(&requested) {
                requested
            } else {
                SUPPORTED_PROTOCOLS[0]
            };
            json!({
                "protocolVersion": version,
                "capabilities": {"tools": {"listChanged": false}},
                "serverInfo": {"name": SERVER_NAME, "version": env!("CARGO_PKG_VERSION")},
                "instructions": INSTRUCTIONS,
            })
        }
        "ping" => json!({}),
        "tools/list" => json!({"tools": tool_definitions()}),
        "resources/list" => json!({"resources": []}),
        "resources/templates/list" => json!({"resourceTemplates": []}),
        "prompts/list" => json!({"prompts": []}),
        "tools/call" => {
            let name = params.get("name").and_then(Value::as_str).unwrap_or("");
            let args = params
                .get("arguments")
                .cloned()
                .unwrap_or_else(|| json!({}));
            match call_tool(name, &args).await {
                Ok(v) => json!({
                    "content": [{"type": "text", "text": render(&v)}],
                    "isError": false
                }),
                Err(e) => json!({
                    "content": [{"type": "text", "text": e}],
                    "isError": true
                }),
            }
        }
        _ => {
            return Some(rpc_error(
                id,
                -32601,
                &format!("method not found: {method}"),
            ))
        }
    };
    Some(json!({"jsonrpc": "2.0", "id": id, "result": result}))
}

fn render(v: &Value) -> String {
    match v {
        Value::String(s) => s.clone(),
        other => serde_json::to_string_pretty(other).unwrap_or_default(),
    }
}

// ---------------------------------------------------------------------------
// Tool definitions
// ---------------------------------------------------------------------------

fn unit_prop() -> Value {
    json!({"type": "string", "description": "Unit code (e.g. FIT1045) or part of the unit name."})
}

fn tool(
    name: &str,
    title: &str,
    description: &str,
    properties: Value,
    required: &[&str],
    read_only: bool,
) -> Value {
    json!({
        "name": name,
        "title": title,
        "description": description,
        "inputSchema": {"type": "object", "properties": properties, "required": required},
        "annotations": {"title": title, "readOnlyHint": read_only, "openWorldHint": false}
    })
}

fn tool_definitions() -> Vec<Value> {
    vec![
        tool(
            "muster_overview",
            "Muster overview",
            "Start here. Current units, the next deadlines, today's and tomorrow's classes, upcoming exams, \
             recent announcements and how fresh the synced data is.",
            json!({}),
            &[],
            true,
        ),
        tool(
            "list_units",
            "List units",
            "List the user's Moodle units with code, name, Moodle id and whether each is in the current semester.",
            json!({"include_all": {"type": "boolean", "description": "Include past-semester and hidden units. Default false."}}),
            &[],
            true,
        ),
        tool(
            "get_deadlines",
            "Deadlines",
            "Assessment and quiz deadlines (Moodle assignments plus calendar events), sorted by due time, \
             with submission status and weight where known.",
            json!({
                "days_ahead": {"type": "integer", "description": "How many days ahead to include. Default 14."},
                "days_back": {"type": "integer", "description": "Also include deadlines from this many past days. Default 0."},
                "unit": unit_prop()
            }),
            &[],
            true,
        ),
        tool(
            "get_assessments",
            "Assessments",
            "All assessments of a unit with weight, due date, status and grade. Pass `name` to also get the \
             assessment's full description and marking rubric.",
            json!({
                "unit": unit_prop(),
                "name": {"type": "string", "description": "Part of the assessment name, to get its full brief and rubric."}
            }),
            &["unit"],
            true,
        ),
        tool(
            "get_announcements",
            "Announcements",
            "Unit announcements (newest first) as plain text.",
            json!({
                "unit": unit_prop(),
                "days": {"type": "integer", "description": "Only announcements from the last N days. Default 30."},
                "query": {"type": "string", "description": "Only announcements whose title or text contains this."},
                "limit": {"type": "integer", "description": "Maximum number returned. Default 15."},
                "full_text": {"type": "boolean", "description": "Return full text instead of a 600-character preview. Default false."}
            }),
            &[],
            true,
        ),
        tool(
            "get_grades",
            "Grades",
            "Grades: the Moodle grade overview per unit, released marks per assessment, and the user's WAM setup.",
            json!({"unit": unit_prop()}),
            &[],
            true,
        ),
        tool(
            "get_exams",
            "Exam timetable",
            "The user's exam timetable from the Monash student portal: date, time, venue, seat, duration, instructions.",
            json!({}),
            &[],
            true,
        ),
        tool(
            "get_timetable",
            "Class timetable",
            "Scheduled classes (lectures, workshops, labs, tutorials) from Allocate+ for a date range.",
            json!({
                "start_date": {"type": "string", "description": "YYYY-MM-DD. Default today."},
                "days": {"type": "integer", "description": "Number of days from start_date. Default 7."},
                "unit": unit_prop()
            }),
            &[],
            true,
        ),
        tool(
            "get_unit_info",
            "Unit info",
            "A unit's Moodle information: unit guide sections, weekly schedule, teaching staff contacts, \
             current week, week list and learning objectives.",
            json!({
                "unit": unit_prop(),
                "section": {"type": "string", "description": "Only unit-info / schedule sections whose title contains this."}
            }),
            &["unit"],
            true,
        ),
        tool(
            "list_materials",
            "List materials",
            "A unit's Moodle resources (week by week) and the files Muster has downloaded locally. \
             Downloaded files can be opened with read_material.",
            json!({
                "unit": unit_prop(),
                "week": {"type": "integer", "description": "Only this teaching week."}
            }),
            &["unit"],
            true,
        ),
        tool(
            "search_materials",
            "Search materials",
            "Full-text search across downloaded lecture slides, PDFs, Word files and notebooks. \
             Returns file, page and snippet; also lists matching Moodle resources not downloaded yet.",
            json!({
                "query": {"type": "string", "description": "Words to look for (all must appear on the page)."},
                "unit": unit_prop(),
                "limit": {"type": "integer", "description": "Maximum hits. Default 8, max 30."}
            }),
            &["query"],
            true,
        ),
        tool(
            "read_material",
            "Read material",
            "Extract the text of a downloaded course file (PDF, PPTX, DOCX, IPYNB, MD, TXT, CSV), \
             optionally only a page or slide range.",
            json!({
                "file": {"type": "string", "description": "filePath from list_materials / search_materials, or a file name."},
                "start_page": {"type": "integer"},
                "end_page": {"type": "integer"},
                "max_chars": {"type": "integer", "description": "Default 40000."}
            }),
            &["file"],
            true,
        ),
        tool(
            "get_recordings",
            "Lecture recordings",
            "A unit's Panopto recordings, plus any 5-minute catch-up summaries Muster generated for them.",
            json!({
                "unit": unit_prop(),
                "title": {"type": "string", "description": "Return the full catch-up summary of recordings whose title contains this."}
            }),
            &["unit"],
            true,
        ),
        tool(
            "download_materials",
            "Download materials",
            "Download a unit's Moodle course materials (PDF, PPTX, DOCX, notebooks, etc.) into Muster's \
             local download folder. Defaults to dry_run=true: it returns the matching resources without \
             downloading anything unless `confirm: true` is also passed. Files already on disk are skipped. \
             After starting a download, poll get_download_status to see when it finishes, then use \
             list_materials / search_materials / read_material.",
            json!({
                "unit": unit_prop(),
                "week": {"type": "integer", "description": "Only download resources from this teaching week."},
                "resource_type": {"type": "string", "description": "Only this resource type: pdf | doc | ppt | video | link | folder | other."},
                "query": {"type": "string", "description": "Only resources whose name contains all of these words."},
                "limit": {"type": "integer", "description": "Maximum number of files to include. Default 25, max 200."},
                "dry_run": {"type": "boolean", "description": "If true (default), only list what would be downloaded. Nothing is downloaded."},
                "confirm": {"type": "boolean", "description": "Must be true together with dry_run=false to start the download."}
            }),
            &[],
            false,
        ),
        tool(
            "get_download_status",
            "Download status",
            "Status of the most recent MCP-triggered download plan: queued / downloading / completed, \
             progress and per-file results.",
            json!({}),
            &[],
            true,
        ),
        tool(
            "refresh_muster",
            "Refresh Muster",
            "Ask the Muster app on this computer to sync with Moodle and the student portal now. \
             Takes about 1-3 minutes; then call muster_overview again to see the new lastSync.",
            json!({}),
            &[],
            false,
        ),
    ]
}

// ---------------------------------------------------------------------------
// Tool dispatch
// ---------------------------------------------------------------------------

async fn call_tool(name: &str, args: &Value) -> Result<Value, String> {
    if name == "refresh_muster" {
        return refresh_muster();
    }
    if name == "get_download_status" {
        return Ok(download_status());
    }
    if name == "download_materials" {
        return download_materials(args);
    }
    if name == "read_material" {
        let snap = Snapshot::load().ok();
        return read_material(snap.as_ref(), args).await;
    }
    let snap = Snapshot::load()?;
    match name {
        "muster_overview" => Ok(overview(&snap)),
        "list_units" => Ok(list_units(
            &snap,
            arg_bool(args, "include_all").unwrap_or(false),
        )),
        "get_deadlines" => get_deadlines(&snap, args),
        "get_assessments" => get_assessments(&snap, args),
        "get_announcements" => get_announcements(&snap, args),
        "get_grades" => get_grades(&snap, args),
        "get_exams" => Ok(get_exams(&snap)),
        "get_timetable" => get_timetable(&snap, args),
        "get_unit_info" => get_unit_info(&snap, args),
        "list_materials" => list_materials(&snap, args).await,
        "search_materials" => search_materials(&snap, args).await,
        "get_recordings" => get_recordings(&snap, args),
        _ => Err(format!("Unknown tool: {name}")),
    }
}

fn arg_str<'a>(args: &'a Value, key: &str) -> Option<&'a str> {
    args.get(key)
        .and_then(Value::as_str)
        .map(str::trim)
        .filter(|s| !s.is_empty())
}

fn arg_i64(args: &Value, key: &str) -> Option<i64> {
    match args.get(key)? {
        Value::Number(n) => n.as_i64().or_else(|| n.as_f64().map(|f| f as i64)),
        Value::String(s) => s.trim().parse().ok(),
        _ => None,
    }
}

fn arg_bool(args: &Value, key: &str) -> Option<bool> {
    match args.get(key)? {
        Value::Bool(b) => Some(*b),
        Value::String(s) => Some(matches!(
            s.trim().to_ascii_lowercase().as_str(),
            "true" | "1" | "yes"
        )),
        _ => None,
    }
}

// ---------------------------------------------------------------------------
// Snapshot access
// ---------------------------------------------------------------------------

#[derive(Debug, Clone)]
struct UnitRef {
    id: u64,
    code: String,
    short_name: String,
    full_name: String,
    hidden: bool,
    active: bool,
}

impl UnitRef {
    fn label(&self) -> String {
        if self.code.is_empty() {
            self.short_name.clone()
        } else {
            self.code.clone()
        }
    }
}

struct Snapshot {
    root: Value,
    units: Vec<UnitRef>,
}

impl Snapshot {
    fn load() -> Result<Self, String> {
        let path = snapshot_path();
        let mut last_err = String::new();
        for attempt in 0..3 {
            match std::fs::read(&path) {
                Ok(bytes) => match serde_json::from_slice::<Value>(&bytes) {
                    Ok(root) => return Ok(Self::from_value(root)),
                    Err(e) => last_err = format!("snapshot is not valid JSON: {e}"),
                },
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                    return Err(format!(
                        "No Muster data yet ({} not found). Open Muster, sign in and let it sync once; \
                         it then keeps this file up to date.",
                        path.display()
                    ));
                }
                Err(e) => last_err = e.to_string(),
            }
            // The app may be replacing the file right now; give it a moment.
            std::thread::sleep(std::time::Duration::from_millis(150 * (attempt + 1)));
        }
        Err(format!("Could not read Muster data: {last_err}"))
    }

    fn from_value(root: Value) -> Self {
        let hidden: HashSet<u64> = ids(root.get("hiddenCourseIds"));
        let active: HashSet<u64> = ids(root.get("activeCourseIds"));
        let units = arr(&root, "courses")
            .iter()
            .filter_map(|c| {
                let id = c.get("id").and_then(Value::as_u64)?;
                let short_name = str_of(c, "shortName").to_string();
                let full_name = str_of(c, "fullName").to_string();
                let code = unit_code(&short_name)
                    .or_else(|| unit_code(&full_name))
                    .unwrap_or_default();
                Some(UnitRef {
                    id,
                    code,
                    short_name,
                    full_name,
                    hidden: hidden.contains(&id),
                    // No semester info in the snapshot: treat everything as current.
                    active: active.is_empty() || active.contains(&id),
                })
            })
            .collect();
        Self { root, units }
    }

    fn get(&self, key: &str) -> &Value {
        self.root.get(key).unwrap_or(&Value::Null)
    }

    fn list(&self, key: &str) -> &[Value] {
        arr(&self.root, key)
    }

    /// Per-course record stored as `{ "<courseId>": value }`.
    fn by_course(&self, key: &str, course_id: u64) -> Option<&Value> {
        self.get(key).get(course_id.to_string())
    }

    fn unit(&self, id: u64) -> Option<&UnitRef> {
        self.units.iter().find(|u| u.id == id)
    }

    fn unit_label(&self, id: Option<u64>) -> String {
        id.and_then(|id| self.unit(id))
            .map(UnitRef::label)
            .unwrap_or_default()
    }

    fn current_units(&self) -> Vec<&UnitRef> {
        self.units
            .iter()
            .filter(|u| u.active && !u.hidden)
            .collect()
    }

    /// Resolve a user-supplied unit filter to Moodle course ids.
    fn resolve(&self, query: Option<&str>) -> Result<Option<Vec<&UnitRef>>, String> {
        let Some(q) = query else { return Ok(None) };
        let norm = |s: &str| {
            s.to_ascii_uppercase()
                .chars()
                .filter(|c| c.is_ascii_alphanumeric())
                .collect::<String>()
        };
        let nq = norm(q);
        if nq.is_empty() {
            return Ok(None);
        }
        let exact: Vec<&UnitRef> = self
            .units
            .iter()
            .filter(|u| norm(&u.code) == nq || u.id.to_string() == nq)
            .collect();
        let mut found = if exact.is_empty() {
            self.units
                .iter()
                .filter(|u| norm(&u.short_name).contains(&nq) || norm(&u.full_name).contains(&nq))
                .collect::<Vec<_>>()
        } else {
            exact
        };
        if found.is_empty() {
            let known: Vec<String> = self.current_units().iter().map(|u| u.label()).collect();
            return Err(format!(
                "No unit matches \"{q}\". Current units: {}",
                if known.is_empty() {
                    "(none synced)".to_string()
                } else {
                    known.join(", ")
                }
            ));
        }
        // When a code matches several offerings, prefer the current-semester ones.
        if found.iter().any(|u| u.active && !u.hidden) {
            found.retain(|u| u.active && !u.hidden);
        }
        Ok(Some(found))
    }

    fn download_root(&self) -> PathBuf {
        match self.get("downloadRoot").as_str() {
            Some(p) if !p.trim().is_empty() => PathBuf::from(p),
            _ => local_docs::resolve_download_root(""),
        }
    }

    fn freshness(&self) -> Value {
        let written = str_of(&self.root, "writtenAt");
        let last_sync = str_of(&self.root, "lastSync");
        let now = Local::now();
        let age = parse_time(last_sync)
            .or_else(|| parse_time(written))
            .map(|t| relative(t, now));
        json!({
            "lastSync": fmt_opt(parse_time(last_sync)),
            "lastSyncAge": age,
            "snapshotWrittenAt": fmt_opt(parse_time(written)),
        })
    }
}

fn arr<'a>(v: &'a Value, key: &str) -> &'a [Value] {
    v.get(key)
        .and_then(Value::as_array)
        .map(Vec::as_slice)
        .unwrap_or(&[])
}

fn str_of<'a>(v: &'a Value, key: &str) -> &'a str {
    v.get(key).and_then(Value::as_str).unwrap_or("")
}

fn ids(v: Option<&Value>) -> HashSet<u64> {
    v.and_then(Value::as_array)
        .map(|a| {
            a.iter()
                .filter_map(|x| {
                    x.as_u64()
                        .or_else(|| x.as_str().and_then(|s| s.parse().ok()))
                })
                .collect()
        })
        .unwrap_or_default()
}

fn unit_code(s: &str) -> Option<String> {
    static RE: OnceLock<regex::Regex> = OnceLock::new();
    let re = RE.get_or_init(|| regex::Regex::new(r"[A-Za-z]{3}\d{4}").unwrap());
    re.find(s).map(|m| m.as_str().to_ascii_uppercase())
}

fn in_units(filter: &Option<Vec<&UnitRef>>, course_id: Option<u64>) -> bool {
    match filter {
        None => true,
        Some(units) => course_id
            .map(|id| units.iter().any(|u| u.id == id))
            .unwrap_or(false),
    }
}

fn course_id_of(v: &Value) -> Option<u64> {
    v.get("courseId").and_then(|c| {
        c.as_u64()
            .or_else(|| c.as_str().and_then(|s| s.parse().ok()))
    })
}

// ---------------------------------------------------------------------------
// Time & text helpers
// ---------------------------------------------------------------------------

fn parse_time(s: &str) -> Option<DateTime<Local>> {
    let s = s.trim();
    if s.is_empty() {
        return None;
    }
    if let Ok(dt) = DateTime::parse_from_rfc3339(s) {
        return Some(dt.with_timezone(&Local));
    }
    if let Ok(secs) = s.parse::<i64>() {
        let secs = if secs > 100_000_000_000 {
            secs / 1000
        } else {
            secs
        };
        return Local.timestamp_opt(secs, 0).single();
    }
    const NAIVE: &[&str] = &[
        "%Y-%m-%dT%H:%M:%S%.f",
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%dT%H:%M",
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d %H:%M",
        "%A, %d %B %Y, %I:%M %p",
        "%A, %e %B %Y, %I:%M %p",
        "%d %B %Y, %I:%M %p",
        "%e %B %Y, %I:%M %p",
        "%A, %d %B %Y, %H:%M",
        "%d %B %Y %H:%M",
    ];
    let cleaned = s.replace('\u{a0}', " ");
    for f in NAIVE {
        if let Ok(n) = NaiveDateTime::parse_from_str(&cleaned, f) {
            return Local.from_local_datetime(&n).earliest();
        }
    }
    for f in ["%Y-%m-%d", "%A, %d %B %Y", "%d %B %Y"] {
        if let Ok(d) = NaiveDate::parse_from_str(&cleaned, f) {
            return Local
                .from_local_datetime(&d.and_hms_opt(0, 0, 0)?)
                .earliest();
        }
    }
    None
}

fn fmt_time(t: DateTime<Local>) -> String {
    t.format("%Y-%m-%d %H:%M %a").to_string()
}

fn fmt_opt(t: Option<DateTime<Local>>) -> Value {
    t.map(|t| Value::String(fmt_time(t))).unwrap_or(Value::Null)
}

fn relative(t: DateTime<Local>, now: DateTime<Local>) -> String {
    let diff = t - now;
    let future = diff.num_seconds() >= 0;
    let d = if future { diff } else { -diff };
    if d.num_minutes() < 1 {
        return "just now".to_string();
    }
    let days = d.num_days();
    let hours = d.num_hours() - days * 24;
    let mins = d.num_minutes() - d.num_hours() * 60;
    let span = if days > 0 {
        format!("{days}d {hours}h")
    } else if d.num_hours() > 0 {
        format!("{hours}h {mins}m")
    } else {
        format!("{}m", d.num_minutes())
    };
    if future {
        format!("in {span}")
    } else {
        format!("{span} ago")
    }
}

fn html_to_text(html: &str) -> String {
    static RES: OnceLock<Vec<(regex::Regex, &'static str)>> = OnceLock::new();
    let res = RES.get_or_init(|| {
        [
            (r"(?is)<(script|style)[^>]*>.*?</(script|style)>", ""),
            (r"(?i)<br\s*/?>", "\n"),
            (r"(?i)<(ul|ol)[^>]*>", "\n"),
            (r"(?i)<li[^>]*>", "• "),
            (
                r"(?i)</(p|div|li|h[1-6]|tr|table|ul|ol|blockquote|section)>",
                "\n",
            ),
            (r"(?i)</t[dh]>", " | "),
            (r"<[^>]+>", ""),
        ]
        .into_iter()
        .map(|(p, r)| (regex::Regex::new(p).unwrap(), r))
        .collect()
    });
    let mut s = html.to_string();
    for (re, rep) in res {
        s = re.replace_all(&s, *rep).into_owned();
    }
    let s = decode_entities(&s);
    let mut out = String::new();
    let mut blank = false;
    for line in s.lines() {
        let line = line.split_whitespace().collect::<Vec<_>>().join(" ");
        if line.is_empty() {
            if !blank && !out.is_empty() {
                out.push('\n');
            }
            blank = true;
        } else {
            out.push_str(&line);
            out.push('\n');
            blank = false;
        }
    }
    out.trim().to_string()
}

fn decode_entities(s: &str) -> String {
    static RE: OnceLock<regex::Regex> = OnceLock::new();
    let re = RE.get_or_init(|| regex::Regex::new(r"&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);").unwrap());
    re.replace_all(s, |c: &regex::Captures| {
        let e = &c[1];
        let ch = if let Some(hex) = e.strip_prefix("#x").or_else(|| e.strip_prefix("#X")) {
            u32::from_str_radix(hex, 16).ok().and_then(char::from_u32)
        } else if let Some(dec) = e.strip_prefix('#') {
            dec.parse().ok().and_then(char::from_u32)
        } else {
            match e {
                "nbsp" => Some(' '),
                "amp" => Some('&'),
                "lt" => Some('<'),
                "gt" => Some('>'),
                "quot" => Some('"'),
                "apos" => Some('\''),
                "ndash" => Some('–'),
                "mdash" => Some('—'),
                "rsquo" | "lsquo" => Some('\''),
                "rdquo" | "ldquo" => Some('"'),
                "hellip" => Some('…'),
                _ => None,
            }
        };
        ch.map(String::from).unwrap_or_else(|| c[0].to_string())
    })
    .into_owned()
}

fn truncate(s: &str, max: usize) -> String {
    if s.chars().count() <= max {
        s.to_string()
    } else {
        let mut t: String = s.chars().take(max).collect();
        t.push_str(" …[truncated]");
        t
    }
}

/// Drop null / empty-string fields so the output stays compact.
fn compact(mut v: Value) -> Value {
    if let Value::Object(map) = &mut v {
        map.retain(|_, x| !(x.is_null() || x.as_str().map(str::is_empty).unwrap_or(false)));
    }
    v
}

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------

fn overview(snap: &Snapshot) -> Value {
    let now = Local::now();
    let units: Vec<Value> = snap
        .current_units()
        .iter()
        .map(|u| {
            let week = snap
                .by_course("unitDashboards", u.id)
                .and_then(|d| d.get("currentWeek"))
                .filter(|w| !w.is_null())
                .map(|w| {
                    format!(
                        "Week {} {}",
                        w.get("num").and_then(Value::as_u64).unwrap_or(0),
                        str_of(w, "title")
                    )
                })
                .map(|s| s.trim().to_string());
            compact(json!({"code": u.label(), "name": u.full_name, "currentWeek": week}))
        })
        .collect();

    let deadlines = collect_deadlines(
        snap,
        &None,
        now - Duration::hours(12),
        now + Duration::days(10),
    );
    let unsubmitted_overdue = collect_deadlines(snap, &None, now - Duration::days(7), now)
        .into_iter()
        .filter(|d| str_of(d, "status") == "pending")
        .collect::<Vec<_>>();

    let tomorrow_end = (now.date_naive() + Duration::days(2))
        .and_hms_opt(0, 0, 0)
        .unwrap();
    let classes: Vec<Value> = timetable_sessions(snap, &None)
        .into_iter()
        .filter(|(t, _)| *t >= now - Duration::hours(1) && t.naive_local() < tomorrow_end)
        .map(|(_, v)| v)
        .collect();

    let exams: Vec<Value> = exam_list(snap)
        .into_iter()
        .filter(|(t, _)| t.map(|t| t > now).unwrap_or(true))
        .take(5)
        .map(|(_, v)| v)
        .collect();

    let read: HashSet<u64> = ids(snap.root.get("readAnnouncementIds"));
    let mut recent = announcement_list(snap, &None);
    recent.retain(|(t, _, _)| t.map(|t| t > now - Duration::days(7)).unwrap_or(false));
    let recent: Vec<Value> = recent
        .into_iter()
        .take(8)
        .map(|(t, a, _)| {
            compact(json!({
                "unit": snap.unit_label(course_id_of(a)),
                "title": str_of(a, "title"),
                "posted": fmt_opt(t),
                "unread": a.get("id").and_then(Value::as_u64).map(|id| !read.contains(&id)),
            }))
        })
        .collect();

    json!({
        "now": fmt_time(now),
        "student": snap.get("student"),
        "dataFreshness": snap.freshness(),
        "currentUnits": units,
        "deadlinesNext10Days": deadlines,
        "pastWeekNotSubmitted": unsubmitted_overdue,
        "classesTodayAndTomorrow": classes,
        "upcomingExams": exams,
        "announcementsLast7Days": recent,
        "downloadFolder": snap.download_root().to_string_lossy(),
    })
}

fn list_units(snap: &Snapshot, include_all: bool) -> Value {
    let units: Vec<Value> = snap
        .units
        .iter()
        .filter(|u| include_all || (u.active && !u.hidden))
        .map(|u| {
            json!({
                "code": u.label(),
                "name": u.full_name,
                "moodleShortName": u.short_name,
                "moodleId": u.id,
                "currentSemester": u.active,
                "hiddenInMuster": u.hidden,
            })
        })
        .collect();
    json!({"units": units, "dataFreshness": snap.freshness()})
}

fn collect_deadlines(
    snap: &Snapshot,
    filter: &Option<Vec<&UnitRef>>,
    from: DateTime<Local>,
    to: DateTime<Local>,
) -> Vec<Value> {
    let now = Local::now();
    let mut items: Vec<(DateTime<Local>, Value)> = Vec::new();
    let mut seen: Vec<(Option<u64>, i64)> = Vec::new();

    for a in snap.list("assignments") {
        if a.get("isCategory")
            .and_then(Value::as_bool)
            .unwrap_or(false)
        {
            continue;
        }
        let cid = course_id_of(a);
        if !in_units(filter, cid) {
            continue;
        }
        let Some(due) =
            parse_time(str_of(a, "dueDateIso")).or_else(|| parse_time(str_of(a, "dueDate")))
        else {
            continue;
        };
        if due < from || due > to {
            continue;
        }
        seen.push((cid, due.timestamp()));
        items.push((
            due,
            compact(json!({
                "unit": snap.unit_label(cid),
                "name": str_of(a, "name"),
                "type": str_of(a, "assessmentType"),
                "due": fmt_time(due),
                "dueIn": relative(due, now),
                "status": str_of(a, "status"),
                "weightPercent": a.get("weight"),
                "grade": a.get("grade"),
                "url": a.get("url"),
            })),
        ));
    }

    for e in snap.list("calendarEvents") {
        let cid = course_id_of(e);
        if !in_units(filter, cid) {
            continue;
        }
        let Some(ts) = e.get("timestamp").and_then(Value::as_i64) else {
            continue;
        };
        let Some(t) = Local.timestamp_opt(ts, 0).single() else {
            continue;
        };
        if t < from || t > to {
            continue;
        }
        // Skip events that duplicate an assignment due at the same time.
        if seen.iter().any(|(c, s)| *c == cid && (s - ts).abs() <= 120) {
            continue;
        }
        items.push((
            t,
            compact(json!({
                "unit": snap.unit_label(cid),
                "name": str_of(e, "title"),
                "type": format!("{} {}", str_of(e, "component"), str_of(e, "eventType")).trim().to_string(),
                "due": fmt_time(t),
                "dueIn": relative(t, now),
                "url": e.get("url"),
                "source": "moodle calendar",
            })),
        ));
    }

    items.sort_by_key(|(t, _)| *t);
    items.into_iter().map(|(_, v)| v).collect()
}

fn get_deadlines(snap: &Snapshot, args: &Value) -> Result<Value, String> {
    let filter = snap.resolve(arg_str(args, "unit"))?;
    let ahead = arg_i64(args, "days_ahead").unwrap_or(14).clamp(0, 400);
    let back = arg_i64(args, "days_back").unwrap_or(0).clamp(0, 400);
    let now = Local::now();
    let from = if back == 0 {
        now - Duration::hours(1)
    } else {
        now - Duration::days(back)
    };
    let items = collect_deadlines(snap, &filter, from, now + Duration::days(ahead));
    Ok(json!({
        "now": fmt_time(now),
        "range": format!("{} → {}", fmt_time(from), fmt_time(now + Duration::days(ahead))),
        "deadlines": items,
        "dataFreshness": snap.freshness(),
    }))
}

fn get_assessments(snap: &Snapshot, args: &Value) -> Result<Value, String> {
    let filter = snap.resolve(arg_str(args, "unit"))?;
    let name = arg_str(args, "name").map(str::to_lowercase);
    let now = Local::now();
    let mut out = Vec::new();
    for a in snap.list("assignments") {
        if !in_units(&filter, course_id_of(a)) {
            continue;
        }
        let title = str_of(a, "name");
        let matched = name.as_deref().map(|n| title.to_lowercase().contains(n));
        if matched == Some(false) {
            continue;
        }
        let due = parse_time(str_of(a, "dueDateIso")).or_else(|| parse_time(str_of(a, "dueDate")));
        let mut v = json!({
            "unit": snap.unit_label(course_id_of(a)),
            "name": title,
            "type": str_of(a, "assessmentType"),
            "category": a.get("category"),
            "isCategoryTotal": a.get("isCategory"),
            "weightPercent": a.get("weight"),
            "categoryWeightPercent": a.get("categoryWeight"),
            "due": fmt_opt(due),
            "dueIn": due.map(|d| relative(d, now)),
            "status": str_of(a, "status"),
            "grade": a.get("grade"),
            "gradeMax": a.get("gradeMax"),
            "url": a.get("url"),
        });
        if matched == Some(true) {
            let desc = html_to_text(str_of(a, "description"));
            v["description"] = Value::String(truncate(&desc, 20_000));
            let rubric: Vec<Value> = arr(a, "rubric")
                .iter()
                .map(|c| {
                    json!({
                        "criterion": html_to_text(str_of(c, "criterion")),
                        "levels": arr(c, "levels").iter().map(|l| compact(json!({
                            "score": l.get("score"),
                            "definition": html_to_text(str_of(l, "definition")),
                        }))).collect::<Vec<_>>(),
                    })
                })
                .collect();
            if !rubric.is_empty() {
                v["rubric"] = Value::Array(rubric);
            }
        } else {
            let has_desc = !str_of(a, "description").is_empty();
            let has_rubric = !arr(a, "rubric").is_empty();
            if has_desc || has_rubric {
                v["detailAvailable"] = json!("pass name to get the full brief/rubric");
            }
        }
        out.push(compact(v));
    }
    if out.is_empty() {
        if let Some(n) = name {
            return Err(format!("No assessment containing \"{n}\" in that unit. Call get_assessments without name to list them."));
        }
    }
    Ok(json!({"assessments": out, "dataFreshness": snap.freshness()}))
}

fn announcement_list<'a>(
    snap: &'a Snapshot,
    filter: &Option<Vec<&UnitRef>>,
) -> Vec<(Option<DateTime<Local>>, &'a Value, String)> {
    let mut list: Vec<(Option<DateTime<Local>>, &Value, String)> = snap
        .list("announcements")
        .iter()
        .filter(|a| in_units(filter, course_id_of(a)))
        .map(|a| {
            (
                parse_time(str_of(a, "date")),
                a,
                html_to_text(str_of(a, "content")),
            )
        })
        .collect();
    // Newest first; undated ones last.
    list.sort_by(|a, b| b.0.cmp(&a.0));
    list
}

fn get_announcements(snap: &Snapshot, args: &Value) -> Result<Value, String> {
    let filter = snap.resolve(arg_str(args, "unit"))?;
    let days = arg_i64(args, "days").unwrap_or(30).clamp(1, 2000);
    let limit = arg_i64(args, "limit").unwrap_or(15).clamp(1, 100) as usize;
    let full = arg_bool(args, "full_text").unwrap_or(false);
    let query = arg_str(args, "query").map(str::to_lowercase);
    let cutoff = Local::now() - Duration::days(days);
    let read: HashSet<u64> = ids(snap.root.get("readAnnouncementIds"));

    let items: Vec<Value> = announcement_list(snap, &filter)
        .into_iter()
        .filter(|(t, _, _)| t.map(|t| t >= cutoff).unwrap_or(true))
        .filter(|(_, a, text)| {
            query
                .as_deref()
                .map(|q| {
                    str_of(a, "title").to_lowercase().contains(q) || text.to_lowercase().contains(q)
                })
                .unwrap_or(true)
        })
        .take(limit)
        .map(|(t, a, text)| {
            compact(json!({
                "unit": snap.unit_label(course_id_of(a)),
                "title": str_of(a, "title"),
                "author": str_of(a, "author"),
                "posted": t.map(fmt_time).unwrap_or_else(|| str_of(a, "date").to_string()),
                "unread": a.get("id").and_then(Value::as_u64).map(|id| !read.contains(&id)),
                "text": if full { truncate(&text, 30_000) } else { truncate(&text, 600) },
                "url": a.get("url"),
            }))
        })
        .collect();
    Ok(json!({"announcements": items, "dataFreshness": snap.freshness()}))
}

fn get_grades(snap: &Snapshot, args: &Value) -> Result<Value, String> {
    let filter = snap.resolve(arg_str(args, "unit"))?;
    let overview: Vec<Value> = snap
        .list("gradeOverview")
        .iter()
        .filter(|g| filter.is_none() || in_units(&filter, course_id_of(g)))
        .cloned()
        .collect();
    let mut per_unit: HashMap<String, Vec<Value>> = HashMap::new();
    for a in snap.list("assignments") {
        let cid = course_id_of(a);
        if !in_units(&filter, cid) {
            continue;
        }
        let grade = str_of(a, "grade").trim();
        if grade.is_empty() || grade == "-" {
            continue;
        }
        per_unit
            .entry(snap.unit_label(cid))
            .or_default()
            .push(compact(json!({
                "item": str_of(a, "name"),
                "grade": grade,
                "gradeMax": a.get("gradeMax"),
                "weightPercent": a.get("weight"),
                "isCategoryTotal": a.get("isCategory"),
            })));
    }
    let mut out = json!({
        "gradeOverview": overview,
        "releasedMarks": per_unit,
        "dataFreshness": snap.freshness(),
    });
    if filter.is_none() {
        out["wamSetup"] = snap.get("wamConfig").clone();
    }
    Ok(out)
}

fn exam_list(snap: &Snapshot) -> Vec<(Option<DateTime<Local>>, Value)> {
    let now = Local::now();
    let mut list: Vec<(Option<DateTime<Local>>, Value)> = snap
        .list("exams")
        .iter()
        .map(|e| {
            let start = parse_time(str_of(e, "startAt")).or_else(|| {
                parse_time(&format!("{} {}", str_of(e, "date"), str_of(e, "startTime")))
            });
            (
                start,
                compact(json!({
                    "unit": str_of(e, "courseCode"),
                    "name": str_of(e, "courseName"),
                    "type": str_of(e, "examType"),
                    "date": str_of(e, "date"),
                    "time": format!("{}–{}", str_of(e, "startTime"), str_of(e, "endTime")),
                    "startsIn": start.map(|t| relative(t, now)),
                    "location": str_of(e, "location"),
                    "seat": e.get("seatNumber"),
                    "durationMinutes": e.get("durationMinutes"),
                    "instructions": e.get("instructions").and_then(Value::as_str).map(html_to_text),
                    "url": e.get("url"),
                })),
            )
        })
        .collect();
    list.sort_by(|a, b| match (a.0, b.0) {
        (Some(x), Some(y)) => x.cmp(&y),
        (Some(_), None) => std::cmp::Ordering::Less,
        (None, Some(_)) => std::cmp::Ordering::Greater,
        _ => std::cmp::Ordering::Equal,
    });
    list
}

fn get_exams(snap: &Snapshot) -> Value {
    let exams: Vec<Value> = exam_list(snap).into_iter().map(|(_, v)| v).collect();
    json!({
        "exams": exams,
        "note": if exams.is_empty() { "No exams in the portal data yet (the exam timetable is usually released mid-semester)." } else { "" },
        "fetchedAt": snap.get("examsFetchedAt"),
        "dataFreshness": snap.freshness(),
    })
}

fn timetable_sessions(
    snap: &Snapshot,
    filter: &Option<Vec<&UnitRef>>,
) -> Vec<(DateTime<Local>, Value)> {
    let mut seen: HashSet<(String, String, String)> = HashSet::new();
    let mut list = Vec::new();
    let codes: Option<Vec<String>> = filter
        .as_ref()
        .map(|u| u.iter().map(|u| u.code.clone()).collect());
    for key in ["timetableClasses", "timetableIcsClasses"] {
        for c in snap.list(key) {
            let code = str_of(c, "courseCode").to_ascii_uppercase();
            if let Some(codes) = &codes {
                let by_id = course_id_of(c)
                    .map(|id| filter.as_ref().unwrap().iter().any(|u| u.id == id))
                    .unwrap_or(false);
                if !by_id
                    && !codes
                        .iter()
                        .any(|k| !k.is_empty() && code.contains(k.as_str()))
                {
                    continue;
                }
            }
            let start = parse_time(str_of(c, "startAt")).or_else(|| {
                parse_time(&format!("{} {}", str_of(c, "date"), str_of(c, "startTime")))
            });
            let Some(start) = start else { continue };
            let dedupe = (
                code.clone(),
                str_of(c, "date").to_string(),
                str_of(c, "startTime").to_string(),
            );
            if !seen.insert(dedupe) {
                continue;
            }
            list.push((
                start,
                compact(json!({
                    "unit": str_of(c, "courseCode"),
                    "activity": format!("{} {}", str_of(c, "activityType"), str_of(c, "activityGroup")).trim().to_string(),
                    "day": start.format("%a %Y-%m-%d").to_string(),
                    "time": format!("{}–{}", str_of(c, "startTime"), str_of(c, "endTime")),
                    "location": str_of(c, "location"),
                    "campus": c.get("campus"),
                    "notes": c.get("notes"),
                })),
            ));
        }
    }
    list.sort_by_key(|(t, _)| *t);
    list
}

fn get_timetable(snap: &Snapshot, args: &Value) -> Result<Value, String> {
    let filter = snap.resolve(arg_str(args, "unit"))?;
    let start = match arg_str(args, "start_date") {
        Some(s) => NaiveDate::parse_from_str(s, "%Y-%m-%d")
            .map_err(|_| "start_date must be YYYY-MM-DD".to_string())?,
        None => Local::now().date_naive(),
    };
    let days = arg_i64(args, "days").unwrap_or(7).clamp(1, 120);
    let end = start + Duration::days(days);
    let classes: Vec<Value> = timetable_sessions(snap, &filter)
        .into_iter()
        .filter(|(t, _)| t.date_naive() >= start && t.date_naive() < end)
        .map(|(_, v)| v)
        .collect();
    Ok(json!({
        "from": start.to_string(),
        "toExclusive": end.to_string(),
        "weekday": start.weekday().to_string(),
        "classes": classes,
        "note": if classes.is_empty() { "No classes in this range (or the timetable has not been synced)." } else { "" },
        "dataFreshness": snap.freshness(),
    }))
}

fn single_unit<'a>(snap: &'a Snapshot, args: &Value) -> Result<Vec<&'a UnitRef>, String> {
    snap.resolve(arg_str(args, "unit"))?
        .ok_or_else(|| "Please pass a unit, e.g. FIT1045. Call list_units to see them.".to_string())
}

fn get_unit_info(snap: &Snapshot, args: &Value) -> Result<Value, String> {
    let units = single_unit(snap, args)?;
    let section = arg_str(args, "section").map(str::to_lowercase);
    let wants = |title: &str| {
        section
            .as_deref()
            .map(|s| title.to_lowercase().contains(s))
            .unwrap_or(true)
    };
    let per_section_cap = if section.is_some() { 30_000 } else { 5_000 };

    let mut out = Vec::new();
    for u in units {
        let info: Vec<Value> = snap
            .by_course("unitInfos", u.id)
            .map(|i| arr(i, "sections"))
            .unwrap_or(&[])
            .iter()
            .filter(|s| wants(str_of(s, "title")))
            .map(|s| json!({"title": str_of(s, "title"), "text": truncate(&html_to_text(str_of(s, "contentHtml")), per_section_cap)}))
            .collect();
        let schedule: Vec<Value> = snap
            .by_course("schedules", u.id)
            .map(|s| arr(s, "items"))
            .unwrap_or(&[])
            .iter()
            .filter(|s| wants(str_of(s, "title")))
            .map(|s| {
                let rows: Vec<String> = arr(s, "rows")
                    .iter()
                    .map(|r| {
                        arr(r, "cells")
                            .iter()
                            .filter_map(Value::as_str)
                            .map(html_to_text)
                            .collect::<Vec<_>>()
                            .join(" | ")
                    })
                    .collect();
                let text = if rows.is_empty() {
                    html_to_text(str_of(s, "contentHtml"))
                } else {
                    rows.join("\n")
                };
                json!({"title": str_of(s, "title"), "text": truncate(&text, per_section_cap)})
            })
            .collect();
        let contacts = snap
            .by_course("contacts", u.id)
            .cloned()
            .unwrap_or(Value::Null);
        let dash = snap.by_course("unitDashboards", u.id);
        let mut v = json!({
            "unit": u.label(),
            "name": u.full_name,
            "moodleId": u.id,
            "unitInfo": info,
            "schedule": schedule,
            "contacts": contacts,
        });
        if let Some(d) = dash {
            v["currentWeek"] = d.get("currentWeek").cloned().unwrap_or(Value::Null);
            v["weeks"] = d.get("weeks").cloned().unwrap_or(Value::Null);
            v["learningObjectives"] = d.get("learningObjectives").cloned().unwrap_or(Value::Null);
            if section.is_none() {
                if let Some(h) = d.get("overviewHtml").and_then(Value::as_str) {
                    v["overview"] = Value::String(truncate(&html_to_text(h), 4_000));
                }
            }
        }
        out.push(compact(v));
    }
    Ok(json!({"units": out, "dataFreshness": snap.freshness()}))
}

fn local_course_filter(u: &UnitRef) -> Option<String> {
    if u.code.is_empty() {
        None
    } else {
        Some(u.code.clone())
    }
}

async fn list_materials(snap: &Snapshot, args: &Value) -> Result<Value, String> {
    let units = single_unit(snap, args)?;
    let week = arg_i64(args, "week");
    let root = snap.download_root();
    let mut out = Vec::new();
    for u in units {
        let resources: Vec<Value> = snap
            .list("resources")
            .iter()
            .filter(|r| course_id_of(r) == Some(u.id))
            .filter(|r| match week {
                None => true,
                Some(w) => {
                    r.get("weekNum").and_then(Value::as_i64) == Some(w)
                        || str_of(r, "section")
                            .to_lowercase()
                            .contains(&format!("week {w}"))
                }
            })
            .map(|r| {
                compact(json!({
                    "name": str_of(r, "name"),
                    "section": r.get("section"),
                    "week": r.get("weekNum"),
                    "type": r.get("resourceType"),
                    "url": str_of(r, "url"),
                }))
            })
            .collect();
        let files = local_docs::list_local_course_files(
            root.to_string_lossy().to_string(),
            local_course_filter(u),
        )
        .await
        .unwrap_or_default();
        let files: Vec<Value> = files
            .into_iter()
            .filter(|f| match week {
                None => true,
                Some(w) => {
                    let label = f.week_label.clone().unwrap_or_default().to_lowercase();
                    let digits: String = label.chars().filter(|c| c.is_ascii_digit()).collect();
                    digits == w.to_string()
                        || f.file_name.to_lowercase().contains(&format!("week {w}"))
                }
            })
            .take(300)
            .map(|f| {
                compact(json!({
                    "fileName": f.file_name,
                    "week": f.week_label,
                    "sizeKB": f.size_bytes / 1024,
                    "filePath": f.file_path,
                }))
            })
            .collect();
        out.push(json!({
            "unit": u.label(),
            "moodleResources": resources,
            "downloadedFiles": files,
            "note": if files.is_empty() { "No downloaded files for this unit. In Muster, open the unit and use Download all to make its files readable." } else { "" },
        }));
    }
    Ok(json!({"units": out, "downloadFolder": root.to_string_lossy()}))
}

async fn search_materials(snap: &Snapshot, args: &Value) -> Result<Value, String> {
    let query = arg_str(args, "query")
        .ok_or("query is required")?
        .to_string();
    let filter = snap.resolve(arg_str(args, "unit"))?;
    let limit = arg_i64(args, "limit").unwrap_or(8).clamp(1, 30) as usize;
    let root = snap.download_root().to_string_lossy().to_string();

    let mut hits = Vec::new();
    match &filter {
        None => {
            hits = local_docs::search_local_docs(root.clone(), query.clone(), None, Some(limit))
                .await?;
        }
        Some(units) => {
            for u in units {
                let mut h = local_docs::search_local_docs(
                    root.clone(),
                    query.clone(),
                    local_course_filter(u),
                    Some(limit),
                )
                .await?;
                hits.append(&mut h);
            }
            hits.sort_by(|a, b| b.score.cmp(&a.score));
            hits.truncate(limit);
        }
    }
    let hits: Vec<Value> = hits
        .into_iter()
        .map(|h| {
            compact(json!({
                "unit": h.course_code,
                "fileName": h.file_name,
                "week": h.week_label,
                "page": h.page,
                "snippet": h.snippet,
                "filePath": h.file_path,
            }))
        })
        .collect();

    let terms: Vec<String> = query
        .to_lowercase()
        .split_whitespace()
        .map(str::to_string)
        .collect();
    let not_downloaded: Vec<Value> = snap
        .list("resources")
        .iter()
        .filter(|r| in_units(&filter, course_id_of(r)))
        .filter(|r| {
            let n = str_of(r, "name").to_lowercase();
            !terms.is_empty() && terms.iter().all(|t| n.contains(t))
        })
        .take(10)
        .map(|r| {
            compact(json!({
                "unit": snap.unit_label(course_id_of(r)),
                "name": str_of(r, "name"),
                "section": r.get("section"),
                "url": str_of(r, "url"),
            }))
        })
        .collect();

    Ok(json!({
        "query": query,
        "hits": hits,
        "moodleResourcesWithMatchingName": not_downloaded,
        "note": "Hits come from files Muster has downloaded. Use read_material with filePath (and page) to read more.",
    }))
}

fn within(path: &Path, root: &Path) -> bool {
    match (path.canonicalize(), root.canonicalize()) {
        (Ok(p), Ok(r)) => p.starts_with(r),
        _ => false,
    }
}

async fn read_material(snap: Option<&Snapshot>, args: &Value) -> Result<Value, String> {
    let file = arg_str(args, "file").ok_or("file is required")?;
    let root = snap
        .map(Snapshot::download_root)
        .unwrap_or_else(|| local_docs::resolve_download_root(""));

    let candidate = PathBuf::from(file);
    let path = if candidate.is_absolute() {
        candidate
    } else {
        // A bare or partial file name: find it among downloaded files.
        let files = local_docs::list_local_course_files(root.to_string_lossy().to_string(), None)
            .await
            .unwrap_or_default();
        let lower = file.to_lowercase();
        let exact = files.iter().find(|f| f.file_name.to_lowercase() == lower);
        let partial = || {
            files
                .iter()
                .find(|f| f.file_name.to_lowercase().contains(&lower))
        };
        match exact.or_else(partial) {
            Some(f) => PathBuf::from(&f.file_path),
            None => return Err(format!("No downloaded file named \"{file}\". Use list_materials or search_materials to find it.")),
        }
    };
    if !within(&path, &root) {
        return Err("read_material only opens files inside Muster's download folder.".to_string());
    }

    let max_chars = arg_i64(args, "max_chars")
        .unwrap_or(40_000)
        .clamp(1_000, 200_000) as usize;
    let start = arg_i64(args, "start_page");
    let end = arg_i64(args, "end_page");
    let doc = local_docs::extract_local_file_text(
        path.to_string_lossy().to_string(),
        Some(if start.is_some() || end.is_some() {
            5_000_000
        } else {
            max_chars
        }),
    )
    .await?;

    let text = if start.is_some() || end.is_some() {
        let from = start.unwrap_or(1);
        let to = end.unwrap_or(i64::MAX);
        let selected = select_pages(&doc.text, from, to);
        if selected.is_empty() {
            return Err(format!(
                "Pages {from}–{} are outside this file ({} pages).",
                end.map(|e| e.to_string()).unwrap_or_else(|| "end".into()),
                doc.page_count
            ));
        }
        truncate(&selected, max_chars)
    } else if doc.truncated {
        format!(
            "{}\n…[truncated; pass start_page/end_page to read the rest]",
            doc.text
        )
    } else {
        doc.text
    };

    Ok(json!({
        "fileName": doc.file_name,
        "pages": doc.page_count,
        "filePath": doc.file_path,
        "text": text,
    }))
}

/// Keep the `[Page N]` / `[Slide N]` blocks of `extract_local_file_text` output within a range.
fn select_pages(text: &str, from: i64, to: i64) -> String {
    static RE: OnceLock<regex::Regex> = OnceLock::new();
    let re = RE.get_or_init(|| regex::Regex::new(r"(?m)^\[(?:Page|Slide) (\d+)\]$").unwrap());
    let marks: Vec<(usize, i64)> = re
        .captures_iter(text)
        .filter_map(|c| Some((c.get(0)?.start(), c[1].parse().ok()?)))
        .collect();
    let mut out = String::new();
    for (i, (pos, n)) in marks.iter().enumerate() {
        if *n < from || *n > to {
            continue;
        }
        let end = marks.get(i + 1).map(|m| m.0).unwrap_or(text.len());
        out.push_str(text[*pos..end].trim_end());
        out.push_str("\n\n");
    }
    out.trim_end().to_string()
}

fn get_recordings(snap: &Snapshot, args: &Value) -> Result<Value, String> {
    let units = single_unit(snap, args)?;
    let title = arg_str(args, "title").map(str::to_lowercase);
    let summaries: Vec<&Value> = snap
        .get("recordingSummaries")
        .as_object()
        .map(|m| m.values().collect())
        .unwrap_or_default();
    let mut out = Vec::new();
    for u in units {
        let recs: Vec<Value> = snap
            .by_course("recordings", u.id)
            .and_then(Value::as_array)
            .map(|a| {
                a.iter()
                    .filter(|r| {
                        title
                            .as_deref()
                            .map(|t| str_of(r, "title").to_lowercase().contains(t))
                            .unwrap_or(true)
                    })
                    .map(|r| {
                        let url = str_of(r, "url");
                        let has_summary =
                            summaries.iter().any(|s| str_of(s, "recordingUrl") == url);
                        compact(json!({
                            "title": str_of(r, "title"),
                            "duration": r.get("duration"),
                            "url": url,
                            "hasCatchUpSummary": has_summary,
                        }))
                    })
                    .collect()
            })
            .unwrap_or_default();
        let sums: Vec<Value> = summaries
            .iter()
            .filter(|s| course_id_of(s) == Some(u.id))
            .filter(|s| title.as_deref().map(|t| str_of(s, "title").to_lowercase().contains(t)).unwrap_or(true))
            .map(|s| {
                let content = str_of(s, "content");
                compact(json!({
                    "title": str_of(s, "title"),
                    "updatedAt": str_of(s, "updatedAt"),
                    "relatedSlides": s.get("matchedSlides"),
                    "summary": if title.is_some() { truncate(content, 40_000) } else { truncate(content, 500) },
                }))
            })
            .collect();
        out.push(json!({"unit": u.label(), "recordings": recs, "catchUpSummaries": sums}));
    }
    Ok(json!({
        "units": out,
        "note": "Catch-up summaries exist only for recordings summarised in Muster. Pass title for a full summary.",
    }))
}

// ---------------------------------------------------------------------------
// Controlled download (MCP -> running Muster instance)
// ---------------------------------------------------------------------------

/// MCP-triggered downloads are written to Muster's data dir, not into the course tree:
/// the running app performs the actual download and records the result here.
fn mcp_job_paths() -> (PathBuf, PathBuf) {
    let mut dir = dirs::data_dir().unwrap_or_else(|| PathBuf::from("."));
    dir.push("muster");
    dir.push("mcp-jobs");
    (dir.join("request.json"), dir.join("status.json"))
}

/// A resource is downloadable only when it points at a real file the app can fetch:
/// Moodle serves resource pages as HTML wrappers (`mod/resource/view.php?redirect=1`)
/// or direct `pluginfile.php` links. Folders, URLs, pages are not downloaded.
fn is_downloadable_resource(r: &Value) -> bool {
    let url = str_of(r, "url").to_lowercase();
    !url.is_empty() && (url.contains("pluginfile.php") || url.contains("mod/resource/view.php"))
}

fn select_download_candidates<'a>(
    snap: &'a Snapshot,
    args: &Value,
) -> Result<Vec<&'a Value>, String> {
    let filter = snap.resolve(arg_str(args, "unit"))?;
    let week = arg_i64(args, "week");
    let rtype = arg_str(args, "resource_type").map(|s| s.to_lowercase());
    let terms: Vec<String> = arg_str(args, "query")
        .map(|q| {
            q.to_lowercase()
                .split_whitespace()
                .map(str::to_string)
                .collect()
        })
        .unwrap_or_default();
    let limit = arg_i64(args, "limit").unwrap_or(25).clamp(1, 200) as usize;

    let mut out = Vec::new();
    for r in snap.list("resources") {
        if !in_units(&filter, course_id_of(r)) {
            continue;
        }
        if !is_downloadable_resource(r) {
            continue;
        }
        if let Some(w) = week {
            let by_num = r.get("weekNum").and_then(Value::as_i64) == Some(w);
            let by_label = str_of(r, "section")
                .to_lowercase()
                .contains(&format!("week {w}"));
            let by_name = str_of(r, "name")
                .to_lowercase()
                .contains(&format!("week {w}"));
            if !(by_num || by_label || by_name) {
                continue;
            }
        }
        if let Some(rt) = &rtype {
            if str_of(r, "resourceType").to_lowercase() != *rt {
                continue;
            }
        }
        if !terms.is_empty() {
            let n = str_of(r, "name").to_lowercase();
            if !terms.iter().all(|t| n.contains(t)) {
                continue;
            }
        }
        out.push(r);
        if out.len() >= limit {
            break;
        }
    }
    Ok(out)
}

fn download_status() -> Value {
    let (_, status_path) = mcp_job_paths();
    match std::fs::read(&status_path) {
        Ok(bytes) => {
            serde_json::from_slice::<Value>(&bytes).unwrap_or_else(|_| json!({"status": "unknown"}))
        }
        Err(_) => json!({
            "status": "idle",
            "message": "No MCP download has been requested in this data folder yet."
        }),
    }
}

/// Write the request file and ask the running Muster instance to execute it.
fn start_download_plan(plan: &Value) -> Result<Value, String> {
    let (request_path, status_path) = mcp_job_paths();
    if let Some(dir) = request_path.parent() {
        std::fs::create_dir_all(dir)
            .map_err(|e| format!("Could not create MCP job folder: {e}"))?;
    }
    let payload = json!({
        "requestId": plan.get("requestId").cloned().unwrap_or(Value::Null),
        "createdAt": Local::now().to_rfc3339(),
        "files": plan.get("files").cloned().unwrap_or_else(|| json!([])),
        "dryRun": false,
    });
    let bytes = serde_json::to_vec_pretty(&payload).map_err(|e| e.to_string())?;
    std::fs::write(&request_path, bytes)
        .map_err(|e| format!("Could not write MCP download request: {e}"))?;
    let queued = json!({
        "requestId": payload.get("requestId"),
        "status": "queued",
        "total": payload["files"].as_array().map(Vec::len).unwrap_or(0),
        "done": 0,
        "skipped": 0,
        "failed": 0,
        "startedAt": null,
        "finishedAt": null,
        "results": [],
        "message": "Requested Muster to download these files.",
    });
    let _ = std::fs::write(
        &status_path,
        serde_json::to_vec_pretty(&queued).unwrap_or_default(),
    );

    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let mut cmd = std::process::Command::new(exe);
    cmd.arg(DOWNLOAD_PLAN_ARG)
        .arg(&request_path)
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const DETACHED_PROCESS: u32 = 0x0000_0008;
        cmd.creation_flags(DETACHED_PROCESS);
    }
    cmd.spawn()
        .map_err(|e| format!("Could not start Muster: {e}"))?;
    Ok(queued)
}

static REQUEST_SEQ: AtomicU64 = AtomicU64::new(0);

fn download_materials(args: &Value) -> Result<Value, String> {
    let snap = Snapshot::load()?;
    let candidates: Vec<&Value> = select_download_candidates(&snap, args)?;
    let dry_run = arg_bool(args, "dry_run").unwrap_or(true);
    let confirm = arg_bool(args, "confirm").unwrap_or(false);

    let files: Vec<Value> = candidates
        .iter()
        .map(|r| {
            compact(json!({
                "unit": snap.unit_label(course_id_of(r)),
                "name": str_of(r, "name"),
                "section": r.get("section"),
                "week": r.get("weekNum"),
                "type": r.get("resourceType"),
                "url": str_of(r, "url"),
            }))
        })
        .collect();

    if dry_run || !confirm {
        return Ok(json!({
            "dryRun": true,
            "confirmRequired": !confirm,
            "matchCount": files.len(),
            "files": files,
            "message": "Nothing was downloaded. Call download_materials again with dry_run=false and confirm=true to start.",
        }));
    }
    if files.is_empty() {
        return Ok(json!({
            "dryRun": false,
            "matchCount": 0,
            "files": [],
            "message": "No downloadable resources matched. Nothing was requested.",
        }));
    }

    let request_id = format!(
        "mcp-{}-{}",
        Local::now().timestamp_millis(),
        REQUEST_SEQ.fetch_add(1, Ordering::Relaxed)
    );
    let plan = json!({
        "requestId": request_id,
        "files": candidates.iter().map(|r| json!({
            "name": str_of(r, "name"),
            "url": str_of(r, "url"),
            "courseId": course_id_of(r),
            "section": r.get("section"),
            "weekNum": r.get("weekNum"),
        })).collect::<Vec<_>>(),
    });
    let status = start_download_plan(&plan)?;
    Ok(json!({
        "dryRun": false,
        "requested": true,
        "matchCount": files.len(),
        "files": files,
        "job": status,
        "message": "Muster was asked to download these files. It starts Muster if it is not running. Poll get_download_status; files land in the normal download folder and are skipped if already on disk.",
    }))
}

fn refresh_muster() -> Result<Value, String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let mut cmd = std::process::Command::new(exe);
    cmd.arg(SYNC_NOW_ARG)
        // The child must never write into this process's stdout (the MCP channel).
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null());
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const DETACHED_PROCESS: u32 = 0x0000_0008;
        cmd.creation_flags(DETACHED_PROCESS);
    }
    cmd.spawn()
        .map_err(|e| format!("Could not start Muster: {e}"))?;
    let before = Snapshot::load()
        .ok()
        .map(|s| s.freshness())
        .unwrap_or(Value::Null);
    Ok(json!({
        "requested": true,
        "message": "Muster was asked to sync now (it starts Muster if it is not running). \
                    A sync usually takes 1-3 minutes; call muster_overview afterwards and check that lastSync changed. \
                    If Muster needs the user to sign in again, the sync waits until they do.",
        "dataFreshnessBefore": before,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn snap() -> Snapshot {
        let now = Local::now();
        Snapshot::from_value(json!({
            "courses": [
                {"id": 11, "shortName": "FIT1045_MA_S2_2026", "fullName": "FIT1045 Introduction to programming", "category": "", "visible": true},
                {"id": 12, "shortName": "ENG1011", "fullName": "ENG1011 Engineering methods", "category": "", "visible": true},
                {"id": 13, "shortName": "FIT1045_S1_2025", "fullName": "FIT1045 old", "category": "", "visible": true}
            ],
            "activeCourseIds": [11, 12],
            "hiddenCourseIds": [],
            "assignments": [
                {"id": 1, "name": "Assignment 1", "courseId": 11, "dueDateIso": (now + Duration::days(2)).to_rfc3339(), "status": "pending", "assessmentType": "assignment", "weight": 20.0, "description": "<p>Write <b>code</b></p>", "rubric": [{"criterion": "Style", "levels": [{"definition": "Good", "score": "5"}]}]},
                {"id": 2, "name": "Quiz 3", "courseId": 12, "dueDateIso": (now + Duration::days(30)).to_rfc3339(), "status": "pending", "assessmentType": "quiz"}
            ],
            "calendarEvents": [
                {"id": 9, "courseId": 11, "component": "mod_assign", "eventType": "due", "title": "Assignment 1 is due", "timestamp": (now + Duration::days(2)).timestamp(), "url": ""},
                {"id": 10, "courseId": 12, "component": "mod_quiz", "eventType": "close", "title": "Weekly quiz closes", "timestamp": (now + Duration::days(1)).timestamp(), "url": ""}
            ],
            "announcements": [
                {"id": 5, "title": "Welcome", "content": "<p>Hello&nbsp;all &amp; welcome</p>", "author": "Lecturer", "date": (now - Duration::days(1)).to_rfc3339(), "courseId": 11}
            ],
            "recordings": {"11": [{"id": 1, "title": "Week 1 lecture", "url": "u1"}]},
            "recordingSummaries": {"u1": {"recordingUrl": "u1", "title": "Week 1 lecture", "courseId": 11, "content": "Summary text", "updatedAt": "x"}}
        }))
    }

    #[test]
    fn resolves_units_preferring_current_semester() {
        let s = snap();
        let r = s.resolve(Some("fit1045")).unwrap().unwrap();
        assert_eq!(r.len(), 1);
        assert_eq!(r[0].id, 11);
        assert!(s.resolve(Some("MTH9999")).is_err());
    }

    #[test]
    fn deadlines_merge_calendar_without_duplicates() {
        let s = snap();
        let now = Local::now();
        let d = collect_deadlines(&s, &None, now, now + Duration::days(14));
        let names: Vec<&str> = d.iter().map(|v| v["name"].as_str().unwrap()).collect();
        assert_eq!(names, vec!["Weekly quiz closes", "Assignment 1"]);
    }

    #[test]
    fn assessment_detail_includes_brief_and_rubric() {
        let s = snap();
        let v = get_assessments(&s, &json!({"unit": "FIT1045", "name": "assignment 1"})).unwrap();
        let a = &v["assessments"][0];
        assert_eq!(a["description"], "Write code");
        assert_eq!(a["rubric"][0]["criterion"], "Style");
    }

    #[test]
    fn html_is_flattened() {
        assert_eq!(
            html_to_text("<p>Hello&nbsp;all &amp; welcome</p><ul><li>a</li><li>b</li></ul>"),
            "Hello all & welcome\n\n• a\n• b"
        );
    }

    #[test]
    fn page_selection() {
        let t = "[Page 1]\none\n\n[Page 2]\ntwo\n\n[Page 3]\nthree";
        assert_eq!(select_pages(t, 2, 3), "[Page 2]\ntwo\n\n[Page 3]\nthree");
    }

    #[test]
    fn parses_moodle_dates() {
        assert!(parse_time("Tuesday, 15 December 2026, 3:04 PM").is_some());
        assert!(parse_time("2026-12-15T10:00:00+08:00").is_some());
    }

    #[tokio::test]
    async fn protocol_handshake_and_list() {
        let init = handle_message(json!({"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18"}})).await.unwrap();
        assert_eq!(init["result"]["protocolVersion"], "2025-06-18");
        assert!(
            handle_message(json!({"jsonrpc":"2.0","method":"notifications/initialized"}))
                .await
                .is_none()
        );
        let list = handle_message(json!({"jsonrpc":"2.0","id":2,"method":"tools/list"}))
            .await
            .unwrap();
        assert!(list["result"]["tools"].as_array().unwrap().len() >= 10);
        let unknown = handle_message(json!({"jsonrpc":"2.0","id":3,"method":"nope"}))
            .await
            .unwrap();
        assert_eq!(unknown["error"]["code"], -32601);
    }

    #[test]
    fn download_candidates_respect_unit_week_and_type() {
        let mut root = snap().root.clone();
        root["resources"] = json!([
            {"id": 1, "courseId": 11, "name": "Week 1 slides", "section": "Week 1", "weekNum": 1, "resourceType": "pdf", "url": "https://x/pluginfile.php/1/slides.pdf"},
            {"id": 2, "courseId": 11, "name": "Week 2 lab", "section": "Week 2", "weekNum": 2, "resourceType": "pdf", "url": "https://x/pluginfile.php/2/lab.pdf"},
            {"id": 3, "courseId": 11, "name": "Week 1 folder", "section": "Week 1", "weekNum": 1, "resourceType": "folder", "url": "https://x/mod/folder/view.php?id=9"},
            {"id": 4, "courseId": 12, "name": "Week 1 notes", "section": "Week 1", "weekNum": 1, "resourceType": "pdf", "url": "https://x/pluginfile.php/4/notes.pdf"}
        ]);
        let s2 = Snapshot::from_value(root);
        let week1 =
            select_download_candidates(&s2, &json!({"unit": "FIT1045", "week": 1})).unwrap();
        assert_eq!(week1.len(), 1);
        assert_eq!(str_of(week1[0], "name"), "Week 1 slides");
        let pdfs = select_download_candidates(&s2, &json!({"resource_type": "pdf"})).unwrap();
        assert_eq!(pdfs.len(), 3);
    }

    #[test]
    fn overview_runs() {
        let v = overview(&snap());
        assert_eq!(v["currentUnits"].as_array().unwrap().len(), 2);
        assert_eq!(v["announcementsLast7Days"][0]["unread"], true);
    }
}
