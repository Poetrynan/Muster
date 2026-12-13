use crate::moodle::models::{ClassSession, ExamSchedule};
use chrono::{NaiveDate, NaiveDateTime, TimeZone, Utc};
use chrono_tz::Tz;
use serde_json::Value;
const ORIGIN: &str = "https://home.student.monash";



fn timezone(data: &Value) -> Result<Tz, String> {
    let location = data["timezoneLocation"].as_str().unwrap_or("");
    if let Ok(tz) = location.parse::<Tz>() { return Ok(tz); }
    match location {
        "Kuala Lumpur" | "Malaysia" => Ok(chrono_tz::Asia::Kuala_Lumpur),
        "Melbourne" => Ok(chrono_tz::Australia::Melbourne),
        "Sydney" => Ok(chrono_tz::Australia::Sydney),
        "Prato" => Ok(chrono_tz::Europe::Rome),
        "Suzhou" => Ok(chrono_tz::Asia::Shanghai),
        "" if data["campus"] == "MA" => Ok(chrono_tz::Asia::Kuala_Lumpur),
        _ => Err(format!("Unsupported portal exam timezone: {location}")),
    }
}

/// Append a redacted line to `%LOCALAPPDATA%/com.poetrynan.muster/logs/portal-diagnostics.log`.
/// Callers pass only error codes and value-free shapes: never tokens, emails or exam data.
fn diagnostics_path() -> Option<std::path::PathBuf> {
    let base = std::env::var_os("LOCALAPPDATA").or_else(|| std::env::var_os("HOME"))?;
    Some(std::path::PathBuf::from(base).join("com.poetrynan.muster").join("logs").join("portal-diagnostics.log"))
}

/// Last `max_lines` lines of the redacted diagnostics log, for the in-app problem report.
pub fn diagnostics_tail(max_lines: usize) -> String {
    let Some(path) = diagnostics_path() else { return String::new() };
    let text = std::fs::read_to_string(path).unwrap_or_default();
    let lines: Vec<&str> = text.lines().collect();
    lines[lines.len().saturating_sub(max_lines)..].join("\n")
}

pub fn diagnostic(message: &str) {
    use std::io::Write;
    eprintln!("[portal] {message}");
    let Some(path) = diagnostics_path() else { return };
    if let Some(dir) = path.parent() { let _ = std::fs::create_dir_all(dir); }
    if std::fs::metadata(&path).is_ok_and(|m| m.len() > 256 * 1024) { let _ = std::fs::remove_file(&path); }
    if let Ok(mut file) = std::fs::OpenOptions::new().create(true).append(true).open(&path) {
        let _ = writeln!(file, "{} {message}", Utc::now().to_rfc3339());
    }
}

/// JSON type name only: diagnostics must never echo portal values.
fn json_kind(value: &Value) -> &'static str {
    match value {
        Value::Null => "null",
        Value::Bool(_) => "bool",
        Value::Number(n) if n.is_i64() || n.is_u64() => "integer",
        Value::Number(_) => "float",
        Value::String(_) => "string",
        Value::Array(_) => "array",
        Value::Object(_) => "object",
    }
}

/// Redacted shape of a time field: its JSON type and, for objects, key names only.
fn time_shape(value: &Value) -> String {
    match value {
        Value::Object(map) => {
            let fields = map.iter().map(|(k, v)| format!("{k}:{}", json_kind(v))).collect::<Vec<_>>().join(",");
            format!("object{{{fields}}}")
        }
        Value::Null => "missing".into(),
        other => json_kind(other).into(),
    }
}

/// Epoch milliseconds. Observed (2026-11-06 diagnostics): the portal API sends
/// integers, but WebView2's native eval callback re-serialises them as floats
/// (`time:float`). Accept a float only when it is an exact integral value within
/// the IEEE-754 safe-integer range; fractional, NaN or out-of-range values fail.
fn epoch_millis(value: &Value) -> Option<i64> {
    if let Some(ms) = value.as_i64() { return Some(ms); }
    let f = value.as_f64()?;
    const SAFE: f64 = 9_007_199_254_740_991.0;
    (f.is_finite() && f.fract() == 0.0 && f.abs() <= SAFE).then_some(f as i64)
}

/// Structured, value-free schema diagnostic for a single exam record.
fn schema_error(index: usize, total: usize, event: &Value, problem: &str) -> String {
    let kind = event["eventKind"].as_str()
        .filter(|k| k.len() <= 32 && k.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-'))
        .unwrap_or("?");
    format!("PORTAL_EXAM_SCHEMA: exam {}/{total} (eventKind={kind}): {problem}; start={}, end={}",
        index + 1, time_shape(&event["start"]), time_shape(&event["end"]))
}

/// A source error is never interpreted as a valid empty timetable. Every failure
/// is a `PORTAL_EXAM_*` data error, distinct from authentication failures.
pub fn parse_portal_exams(value: &Value) -> Result<Vec<ExamSchedule>, String> {
    if value.get("status").and_then(Value::as_u64).is_some_and(|s| s != 200) {
        return Err("PORTAL_RESPONSE_ERROR".into());
    }
    if value["errorFlags"]["exams"].as_i64() != Some(0) {
        return Err("PORTAL_EXAM_UNAVAILABLE".into());
    }
    let events = value["events"].as_array().ok_or("PORTAL_EXAM_SCHEMA: events is not an array")?;
    let exam_events: Vec<&Value> = events.iter().filter(|e| e["eventType"] == "exam").collect();
    let total = exam_events.len();
    let mut exams = Vec::new();
    let mut seen = std::collections::HashSet::new();
    for (index, event) in exam_events.into_iter().enumerate() {
        let fail = |problem: &str| schema_error(index, total, event, problem);
        let start_ms = epoch_millis(&event["start"]["time"]).ok_or_else(|| fail("start.time is not integral epoch ms"))?;
        let end_ms = epoch_millis(&event["end"]["time"]).ok_or_else(|| fail("end.time is not integral epoch ms"))?;
        if end_ms <= start_ms { return Err(fail("end is not after start")); }
        let start = Utc.timestamp_millis_opt(start_ms).single().ok_or_else(|| fail("start.time out of range"))?;
        let end = Utc.timestamp_millis_opt(end_ms).single().ok_or_else(|| fail("end.time out of range"))?;
        let data = &event["data"];
        let tz = timezone(data).map_err(|_| fail("unsupported timezoneLocation"))?;
        let unit = data["unitCode"].as_str().filter(|s| !s.is_empty()).ok_or_else(|| fail("missing data.unitCode"))?;
        let activity = data["activityType"].as_str().unwrap_or("Assessment");
        let id = event["uuid"].as_str().map(str::to_owned).unwrap_or_else(|| format!("{unit}:{start_ms}:{activity}"));
        if !seen.insert(id.clone()) { continue; }
        let location_data = &event["location"]["data"];
        let location = location_data["description"].as_str().map(str::to_owned)
            .or_else(|| location_data.as_array().map(|rooms| rooms.iter().filter_map(|r| {
                r["roomName"].as_str().map(|room| format!("{} {}", r["buildingName"].as_str().unwrap_or(""), room).trim().to_owned())
            }).collect::<Vec<_>>().join(", "))).unwrap_or_default();
        let seat = regex::Regex::new(r"(?i)seat\s*(?:number|no\.?)?\s*:\s*([A-Za-z0-9-]+)").unwrap()
            .captures(&location).map(|c| c[1].to_owned());
        exams.push(ExamSchedule {
            id, course_id: None, course_name: data["unitTitle"].as_str().unwrap_or(unit).into(),
            course_code: unit.into(), exam_type: activity.into(),
            date: start.with_timezone(&tz).format("%Y-%m-%d").to_string(),
            start_time: start.with_timezone(&tz).format("%H:%M").to_string(),
            end_time: end.with_timezone(&tz).format("%H:%M").to_string(),
            start_at: Some(start.to_rfc3339()), end_at: Some(end.to_rfc3339()), timezone: Some(tz.name().into()),
            location, seat_number: seat, duration_minutes: u32::try_from((end_ms - start_ms) / 60_000).ok(),
            instructions: data["notes"].as_str().filter(|s| !s.is_empty()).map(str::to_owned),
            url: Some(format!("{ORIGIN}/")),
        });
    }
    exams.sort_by(|a,b| a.start_at.cmp(&b.start_at));
    Ok(exams)
}

/// Native evaluation keeps refresh credentials out of URLs, DOM events and logs.
async fn snapshot(window: &tauri::WebviewWindow) -> Result<Value, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    let sender = std::sync::Mutex::new(Some(tx));
    window.eval_with_callback(include_str!("student_portal_snapshot.js"), move |raw| {
        if let Some(tx) = sender.lock().unwrap().take() { let _ = tx.send(serde_json::from_str::<Value>(&raw)); }
    }).map_err(|_| "PORTAL_WEBVIEW_ERROR")?;
    tokio::time::timeout(std::time::Duration::from_secs(3), rx).await
        .map_err(|_| "PORTAL_CAPTURE_TIMEOUT")?.map_err(|_| "PORTAL_WEBVIEW_ERROR")?
        .map_err(|_| "PORTAL_CAPTURE_ERROR".into())
}

/// Authentication and exam data are separate outcomes: a trusted portal session
/// lets login continue even when the exam payload is unusable.
/// The login window starts hidden. Reveal it only when an SSO page needs the
/// user (login form / MFA seen on two consecutive polls, so auto-posting SAML
/// hops never flash), or after a fallback delay so a stuck page is never invisible.
pub fn reveal_when_interactive<F>(
    window: tauri::WebviewWindow,
    on_reveal: F,
) -> tauri::async_runtime::JoinHandle<()>
where
    F: FnOnce() + Send + 'static,
{
    tauri::async_runtime::spawn(async move {
        let started = tokio::time::Instant::now();
        let mut hits = 0;
        loop {
            tokio::time::sleep(std::time::Duration::from_millis(500)).await;
            if window.url().is_err() || window.is_visible().unwrap_or(true) { return; }
            let needs = snapshot(&window).await.is_ok_and(|s| s["needsInteraction"] == true);
            hits = if needs { hits + 1 } else { 0 };
            if hits >= 2 || started.elapsed() > std::time::Duration::from_secs(15) {
                let _ = window.show();
                let _ = window.set_focus();
                on_reveal();
                return;
            }
        }
    })
}

pub struct PortalCapture {
    pub session: crate::student_portal_session::PortalSession,
    pub exams: Result<Vec<ExamSchedule>, String>,
    pub classes: Result<Vec<ClassSession>, String>,
}

/// Resolve timezone for Allocate+ timetable classes, defaulting gracefully to Melbourne
/// (or Kuala Lumpur for Malaysia campus) when `timezoneLocation` is omitted.
fn class_timezone(data: &Value) -> Tz {
    timezone(data).unwrap_or_else(|_| {
        let campus = data["campus"].as_str().unwrap_or("").to_ascii_uppercase();
        if campus == "MA" || campus.contains("MALAYSIA") {
            chrono_tz::Asia::Kuala_Lumpur
        } else {
            chrono_tz::Australia::Melbourne
        }
    })
}

fn extract_location_string(event: &Value) -> String {
    let location_data = &event["location"]["data"];
    if let Some(desc) = location_data["description"].as_str().filter(|s| !s.trim().is_empty()) {
        return desc.trim().to_owned();
    }
    if let Some(rooms) = location_data.as_array() {
        let joined = rooms
            .iter()
            .filter_map(|r| {
                let room = r["roomName"]
                    .as_str()
                    .or_else(|| r["room"].as_str())
                    .or_else(|| r["name"].as_str())
                    .unwrap_or("")
                    .trim();
                let building = r["buildingName"]
                    .as_str()
                    .or_else(|| r["building"].as_str())
                    .unwrap_or("")
                    .trim();
                let combined = format!("{building} {room}").trim().to_owned();
                (!combined.is_empty()).then_some(combined)
            })
            .collect::<Vec<_>>()
            .join(", ");
        if !joined.is_empty() {
            return joined;
        }
    }
    event["location"]["name"]
        .as_str()
        .or_else(|| event["location"].as_str())
        .unwrap_or("")
        .trim()
        .to_owned()
}

/// Parse Allocate+ class timetable sessions (`eventType == "class"`) from Monash Student Portal
/// `/api/student/userEvents` JSON. Tolerates minor schema variations across AU/MY campuses.
pub fn parse_portal_classes(value: &Value) -> Result<Vec<ClassSession>, String> {
    if value.get("status").and_then(Value::as_u64).is_some_and(|s| s != 200) {
        return Err("PORTAL_RESPONSE_ERROR".into());
    }
    if let Some(flag) = value["errorFlags"]["classes"].as_i64() {
        if flag != 0 {
            return Err("PORTAL_CLASS_UNAVAILABLE".into());
        }
    }
    let events = value["events"]
        .as_array()
        .ok_or("PORTAL_CLASS_SCHEMA: events is not an array")?;
    let mut classes = Vec::new();
    let mut seen = std::collections::HashSet::new();

    for event in events.iter().filter(|e| {
        matches!(e["eventType"].as_str(), Some("class") | Some("timetable"))
    }) {
        let Some(start_ms) = epoch_millis(&event["start"]["time"]) else { continue };
        let Some(end_ms) = epoch_millis(&event["end"]["time"]) else { continue };
        if end_ms <= start_ms { continue; }
        let Some(start) = Utc.timestamp_millis_opt(start_ms).single() else { continue };
        let Some(end) = Utc.timestamp_millis_opt(end_ms).single() else { continue };

        let data = &event["data"];
        let tz = class_timezone(data);
        let unit_code = data["unitCode"]
            .as_str()
            .or_else(|| data["subjectCode"].as_str())
            .or_else(|| data["code"].as_str())
            .unwrap_or("")
            .trim();
        let unit_title = data["unitTitle"]
            .as_str()
            .or_else(|| data["subjectDescription"].as_str())
            .or_else(|| data["title"].as_str())
            .or_else(|| event["title"].as_str())
            .unwrap_or(unit_code)
            .trim();
        if unit_code.is_empty() && unit_title.is_empty() {
            continue;
        }
        let code_display = if unit_code.is_empty() {
            regex::Regex::new(r"\b([A-Z]{3}\d{4})\b")
                .ok()
                .and_then(|re| re.captures(unit_title))
                .map(|c| c[1].to_owned())
                .unwrap_or_else(|| "CLASS".into())
        } else {
            unit_code.to_owned()
        };

        let activity_type = data["activityType"]
            .as_str()
            .or_else(|| data["activityTypeName"].as_str())
            .or_else(|| data["type"].as_str())
            .filter(|s| !s.trim().is_empty())
            .unwrap_or("Class")
            .trim()
            .to_owned();
        let activity_group = data["activityGroupCode"]
            .as_str()
            .or_else(|| data["activityCode"].as_str())
            .or_else(|| data["group"].as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_owned);

        let id = event["uuid"]
            .as_str()
            .filter(|s| !s.is_empty())
            .map(str::to_owned)
            .unwrap_or_else(|| format!("cls:{code_display}:{start_ms}:{activity_type}"));
        if !seen.insert(id.clone()) {
            continue;
        }

        let location = extract_location_string(event);
        let campus = data["campus"]
            .as_str()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_owned);
        let notes = data["notes"]
            .as_str()
            .or_else(|| data["description"].as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_owned);

        let local_start = start.with_timezone(&tz);
        let local_end = end.with_timezone(&tz);
        classes.push(ClassSession {
            id,
            course_id: None,
            course_code: code_display,
            course_name: unit_title.to_owned(),
            activity_type,
            activity_group,
            date: local_start.format("%Y-%m-%d").to_string(),
            start_time: local_start.format("%H:%M").to_string(),
            end_time: local_end.format("%H:%M").to_string(),
            start_at: start.to_rfc3339(),
            end_at: end.to_rfc3339(),
            timezone: Some(tz.name().into()),
            duration_minutes: u32::try_from((end_ms - start_ms) / 60_000).ok(),
            location,
            campus,
            notes,
            source: "portal".into(),
        });
    }

    classes.sort_by(|a, b| a.start_at.cmp(&b.start_at));
    Ok(classes)
}

fn unfold_ics_lines(raw: &str) -> Vec<String> {
    let normalized = raw.trim_start_matches('\u{feff}').replace("\r\n", "\n");
    let mut lines: Vec<String> = Vec::new();
    for line in normalized.lines() {
        if let Some(rest) = line.strip_prefix(' ').or_else(|| line.strip_prefix('\t')) {
            if let Some(last) = lines.last_mut() {
                last.push_str(rest);
                continue;
            }
        }
        lines.push(line.to_owned());
    }
    lines
}

fn unescape_ics_text(raw: &str) -> String {
    raw.replace("\\n", "\n")
        .replace("\\N", "\n")
        .replace("\\,", ",")
        .replace("\\;", ";")
        .replace("\\\\", "\\")
        .trim()
        .to_owned()
}

fn parse_ics_datetime(params: &str, value: &str) -> Option<(chrono::DateTime<Utc>, Tz)> {
    let tz: Tz = params
        .split(';')
        .find_map(|p| {
            let (k, v) = p.split_once('=')?;
            if !k.eq_ignore_ascii_case("TZID") { return None; }
            let clean = v.trim().trim_matches('"');
            clean.parse::<Tz>().ok().or_else(|| match clean {
                s if s.contains("Melbourne") || s.contains("AUS Eastern") => Some(chrono_tz::Australia::Melbourne),
                s if s.contains("Kuala") || s.contains("Singapore") || s.contains("Malaysia") => Some(chrono_tz::Asia::Kuala_Lumpur),
                s if s.contains("Sydney") => Some(chrono_tz::Australia::Sydney),
                _ => None,
            })
        })
        .unwrap_or(chrono_tz::Australia::Melbourne);

    let v = value.trim();
    if let Some(utc_str) = v.strip_suffix('Z') {
        let naive = NaiveDateTime::parse_from_str(utc_str, "%Y%m%dT%H%M%S").ok()?;
        return Some((Utc.from_utc_datetime(&naive), tz));
    }
    if let Ok(naive) = NaiveDateTime::parse_from_str(v, "%Y%m%dT%H%M%S") {
        let dt = tz
            .from_local_datetime(&naive)
            .earliest()
            .or_else(|| tz.from_local_datetime(&naive).latest())?;
        return Some((dt.with_timezone(&Utc), tz));
    }
    if let Ok(date) = NaiveDate::parse_from_str(v, "%Y%m%d") {
        let naive = date.and_hms_opt(9, 0, 0)?;
        let dt = tz.from_local_datetime(&naive).earliest()?;
        return Some((dt.with_timezone(&Utc), tz));
    }
    None
}

fn infer_activity_type(text: &str) -> String {
    let lower = text.to_ascii_lowercase();
    for (needle, label) in [
        ("lecture", "Lecture"),
        ("workshop", "Workshop"),
        ("tutorial", "Tutorial"),
        ("applied", "Applied"),
        ("laboratory", "Laboratory"),
        ("lab", "Lab"),
        ("practical", "Practical"),
        ("seminar", "Seminar"),
        ("studio", "Studio"),
        ("consultation", "Consultation"),
    ] {
        if lower.contains(needle) {
            return label.to_owned();
        }
    }
    "Class".to_owned()
}

/// Parse an Allocate+ / standard iCalendar (`.ics`) timetable feed into `ClassSession` records,
/// including simple weekly `RRULE` expansion (`FREQ=WEEKLY` with `COUNT` or `UNTIL`).
pub fn parse_ics_classes(ics_text: &str) -> Result<Vec<ClassSession>, String> {
    if !ics_text.contains("BEGIN:VCALENDAR") && !ics_text.contains("BEGIN:VEVENT") {
        return Err("ICS_INVALID_FORMAT".into());
    }
    let unit_re = regex::Regex::new(r"(?:^|[^A-Za-z0-9])([A-Z]{3}\d{4})(?:[^A-Za-z0-9]|$)").unwrap();
    let lines = unfold_ics_lines(ics_text);
    let mut in_event = false;
    let mut props: Vec<(String, String, String)> = Vec::new();
    let mut classes: Vec<ClassSession> = Vec::new();
    let mut seen = std::collections::HashSet::new();

    for line in lines {
        if line == "BEGIN:VEVENT" {
            in_event = true;
            props.clear();
            continue;
        }
        if line == "END:VEVENT" && in_event {
            in_event = false;
            let find = |name: &str| -> Option<(&str, &str)> {
                props
                    .iter()
                    .find(|(k, _, _)| k.eq_ignore_ascii_case(name))
                    .map(|(_, p, v)| (p.as_str(), v.as_str()))
            };
            let Some((sp, sv)) = find("DTSTART") else { continue };
            let Some((start_utc, tz)) = parse_ics_datetime(sp, sv) else { continue };
            let end_utc = find("DTEND")
                .and_then(|(ep, ev)| parse_ics_datetime(ep, ev).map(|(dt, _)| dt))
                .filter(|end| *end > start_utc)
                .unwrap_or_else(|| start_utc + chrono::Duration::hours(1));

            let summary = find("SUMMARY").map(|(_, v)| unescape_ics_text(v)).unwrap_or_default();
            let location = find("LOCATION").map(|(_, v)| unescape_ics_text(v)).unwrap_or_default();
            let description = find("DESCRIPTION").map(|(_, v)| unescape_ics_text(v)).unwrap_or_default();
            let uid = find("UID").map(|(_, v)| v.trim().to_owned()).unwrap_or_default();

            let combined_meta = format!("{summary} {description}");
            let course_code = unit_re
                .captures(&combined_meta)
                .map(|c| c[1].to_owned())
                .unwrap_or_else(|| summary.split_whitespace().next().unwrap_or("CLASS").to_owned());
            let activity_type = infer_activity_type(&combined_meta);
            let course_name = if summary.is_empty() { course_code.clone() } else { summary.clone() };
            let duration_minutes = u32::try_from((end_utc - start_utc).num_minutes()).ok();

            // Support simple Allocate+ weekly recurrences (capped at 24 weeks)
            let mut occurrences = vec![(start_utc, end_utc)];
            if let Some((_, rrule)) = find("RRULE") {
                let parts: std::collections::HashMap<String, String> = rrule
                    .split(';')
                    .filter_map(|p| {
                        let (k, v) = p.split_once('=')?;
                        Some((k.trim().to_ascii_uppercase(), v.trim().to_owned()))
                    })
                    .collect();
                if parts.get("FREQ").is_some_and(|f| f.eq_ignore_ascii_case("WEEKLY")) {
                    let interval: i64 = parts.get("INTERVAL").and_then(|v| v.parse().ok()).unwrap_or(1).clamp(1, 4);
                    let count: usize = parts.get("COUNT").and_then(|v| v.parse().ok()).unwrap_or(14).clamp(1, 24);
                    let until = parts
                        .get("UNTIL")
                        .and_then(|u| parse_ics_datetime("", u).map(|(dt, _)| dt));
                    for step in 1..count {
                        let delta = chrono::Duration::weeks(interval * step as i64);
                        let next_start = start_utc + delta;
                        if let Some(limit) = until {
                            if next_start > limit {
                                break;
                            }
                        }
                        occurrences.push((next_start, end_utc + delta));
                    }
                }
            }

            for (occ_idx, (s_utc, e_utc)) in occurrences.into_iter().enumerate() {
                let id = if uid.is_empty() {
                    format!("ics:{course_code}:{}:{occ_idx}", s_utc.timestamp())
                } else if occ_idx == 0 {
                    format!("ics:{uid}")
                } else {
                    format!("ics:{uid}#{occ_idx}")
                };
                if !seen.insert(id.clone()) {
                    continue;
                }
                let local_s = s_utc.with_timezone(&tz);
                let local_e = e_utc.with_timezone(&tz);
                classes.push(ClassSession {
                    id,
                    course_id: None,
                    course_code: course_code.clone(),
                    course_name: course_name.clone(),
                    activity_type: activity_type.clone(),
                    activity_group: None,
                    date: local_s.format("%Y-%m-%d").to_string(),
                    start_time: local_s.format("%H:%M").to_string(),
                    end_time: local_e.format("%H:%M").to_string(),
                    start_at: s_utc.to_rfc3339(),
                    end_at: e_utc.to_rfc3339(),
                    timezone: Some(tz.name().into()),
                    duration_minutes,
                    location: location.clone(),
                    campus: None,
                    notes: (!description.is_empty()).then(|| description.clone()),
                    source: "ics".into(),
                });
            }
            continue;
        }
        if in_event {
            if let Some((head, val)) = line.split_once(':') {
                let (key, params) = match head.split_once(';') {
                    Some((k, p)) => (k.trim().to_owned(), p.trim().to_owned()),
                    None => (head.trim().to_owned(), String::new()),
                };
                props.push((key, params, val.to_owned()));
            }
        }
    }

    classes.sort_by(|a, b| a.start_at.cmp(&b.start_at));
    Ok(classes)
}

/// Fetch and parse an Allocate+ `.ics` subscription URL over HTTPS.
pub async fn fetch_ics_timetable(raw_url: &str) -> Result<Vec<ClassSession>, String> {
    let parsed = url::Url::parse(raw_url.trim()).map_err(|_| "ICS_INVALID_URL".to_string())?;
    if parsed.scheme() != "https" {
        return Err("ICS_HTTPS_ONLY".into());
    }
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .build()
        .map_err(|e| format!("ICS_NETWORK_ERROR: {e}"))?;
    let resp = client
        .get(parsed)
        .send()
        .await
        .map_err(|e| format!("ICS_NETWORK_ERROR: {e}"))?;
    if !resp.status().is_success() {
        return Err(format!("ICS_HTTP_{}", resp.status().as_u16()));
    }
    let body = resp
        .text()
        .await
        .map_err(|e| format!("ICS_READ_ERROR: {e}"))?;
    parse_ics_classes(&body)
}

/// Build the capture from a verified HTTP-200 result. A failed exam parse never
/// advances the ETag, so the next check re-reads the full body.
pub fn capture_from_result(mut session: crate::student_portal_session::PortalSession, result: &Value) -> PortalCapture {
    let exams = parse_portal_exams(result);
    let classes = parse_portal_classes(result);
    session.etag = if exams.is_ok() { result["etag"].as_str().map(str::to_owned) } else { None };
    PortalCapture { session, exams, classes }
}

/// The only interactive auth flow lives in the main login window, before Home.
pub async fn begin_sso(window: &tauri::WebviewWindow) -> Result<PortalCapture, String> {
    let ticket = crate::student_portal_session::epoch();
    let deadline = tokio::time::Instant::now() + std::time::Duration::from_secs(300);
    let mut auth_rejected = false;
    while tokio::time::Instant::now() < deadline {
        crate::student_portal_session::ensure_current(ticket)?;
        if window.url().is_err() { return Err("PORTAL_CANCELLED".into()); }
        if let Ok(state) = snapshot(window).await {
            let result = &state["result"];
            if let Some(status) = result["status"].as_u64() {
                if status == 401 { auth_rejected = true; }
                else if status != 200 {
                    return Err(crate::student_portal_session::classify_response(status as u16, result).into());
                } else {
                    let session: crate::student_portal_session::PortalSession = serde_json::from_value(state["session"].clone())
                        .map_err(|_| "PORTAL_CAPTURE_ERROR")?;
                    crate::student_portal_session::validate_account(&session, &session.email)?;
                    let capture = capture_from_result(session, result);
                    match &capture.exams {
                        Ok(exams) => diagnostic(&format!("sign-in: portal exams parsed ({} records)", exams.len())),
                        Err(error) => diagnostic(&format!("sign-in: portal exam data unusable: {error}")),
                    }
                    match &capture.classes {
                        Ok(classes) => diagnostic(&format!("sign-in: portal classes parsed ({} records)", classes.len())),
                        Err(error) => diagnostic(&format!("sign-in: portal class data unusable: {error}")),
                    }
                    return Ok(capture);
                }
            }
        }
        tokio::time::sleep(std::time::Duration::from_millis(500)).await;
    }
    Err(if auth_rejected { "PORTAL_LOGIN_REQUIRED" } else { "PORTAL_CAPTURE_TIMEOUT" }.into())
}

/// A background check can never open a login window. Auth expiry is handled by
/// the app's unified login screen; a valid ETag can avoid a full response body.
pub async fn fetch_exams(account: &str, has_cache: bool) -> Result<Option<Vec<ExamSchedule>>, String> {
    use crate::student_portal_session as session;
    let ticket = session::epoch();
    let saved = session::load(account)?.ok_or("PORTAL_LOGIN_REQUIRED")?;
    let body = session::renew(account, &saved, ticket, has_cache).await?;
    if body["notModified"] == true { return Ok(None); }
    parse_portal_exams(&body).map(Some)
}

/// Fetch both exams and Allocate+ timetable classes from a single portal renew call
/// so exam refresh and timetable refresh don't double-hit Monash's API.
pub async fn fetch_portal_bundle(
    account: &str,
    has_cache: bool,
) -> Result<Option<(Result<Vec<ExamSchedule>, String>, Result<Vec<ClassSession>, String>)>, String> {
    use crate::student_portal_session as session;
    let ticket = session::epoch();
    let saved = session::load(account)?.ok_or("PORTAL_LOGIN_REQUIRED")?;
    let body = session::renew(account, &saved, ticket, has_cache).await?;
    if body["notModified"] == true { return Ok(None); }
    Ok(Some((parse_portal_exams(&body), parse_portal_classes(&body))))
}

/// Fetch Allocate+ timetable classes from the authenticated Monash Student Portal.
pub async fn fetch_classes(account: &str, has_cache: bool) -> Result<Option<Vec<ClassSession>>, String> {
    use crate::student_portal_session as session;
    let ticket = session::epoch();
    let saved = session::load(account)?.ok_or("PORTAL_LOGIN_REQUIRED")?;
    let body = session::renew(account, &saved, ticket, has_cache).await?;
    if body["notModified"] == true { return Ok(None); }
    parse_portal_classes(&body).map(Some)
}
