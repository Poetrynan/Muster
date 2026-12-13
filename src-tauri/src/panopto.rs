//! Panopto lecture transcript extraction & compression for 5-minute AI catch-up summaries.
//!
//! Works without downloading large video files:
//! 1. Extracts the Panopto delivery GUID from Monash Panopto Viewer/Embed URLs.
//! 2. Uses a hidden background WebView (sharing the user's existing WebView2/WKWebView
//!    Monash Okta SSO session) to fetch Panopto's native SRT / DeliveryInfo captions.
//! 3. Also parses manually pasted transcripts or imported `.srt` / `.vtt` files via
//!    the exact same timestamp parser and timeline compressor.

use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TranscriptCue {
    pub start_seconds: u32,
    pub timestamp: String,
    pub text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PanoptoTranscriptResult {
    pub delivery_id: Option<String>,
    pub source: String,
    pub cue_count: usize,
    pub duration_seconds: u32,
    pub cues: Vec<TranscriptCue>,
    pub formatted_text: String,
}

pub fn format_timestamp(seconds: u32) -> String {
    let h = seconds / 3600;
    let m = (seconds % 3600) / 60;
    let s = seconds % 60;
    if h > 0 {
        format!("{h:02}:{m:02}:{s:02}")
    } else {
        format!("{m:02}:{s:02}")
    }
}

/// Extract `(origin, delivery_id)` from a Monash Panopto Viewer or Embed URL.
pub fn extract_panopto_delivery_id(raw_url: &str) -> Option<(String, String)> {
    let parsed = url::Url::parse(raw_url.trim()).ok()?;
    if parsed.scheme() != "https" {
        return None;
    }
    let host = parsed.host_str()?.to_ascii_lowercase();
    let is_panopto = host == "panopto.com"
        || host.ends_with(".panopto.com")
        || host.ends_with(".panopto.eu")
        || host.ends_with(".panopto.ap");
    if !is_panopto {
        return None;
    }
    let guid = parsed
        .query_pairs()
        .find(|(k, _)| k.eq_ignore_ascii_case("id") || k.eq_ignore_ascii_case("deliveryid"))
        .map(|(_, v)| v.trim().to_string())
        .filter(|v| {
            !v.is_empty()
                && v.len() <= 80
                && v.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')
        })?;
    let origin = format!("https://{host}");
    Some((origin, guid))
}

fn clean_cue_text(raw: &str) -> String {
    let tag_re = regex::Regex::new(r"<[^>]+>").unwrap();
    let stripped = tag_re.replace_all(raw, "");
    let decoded = stripped
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&apos;", "'")
        .replace("&nbsp;", " ");
    decoded.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn parse_hms_seconds(raw: &str) -> Option<u32> {
    let core = raw.trim().trim_matches(|c| c == '[' || c == ']');
    let without_ms = core.split([',', '.']).next()?;
    let parts: Vec<&str> = without_ms.split(':').collect();
    match parts.as_slice() {
        [m, s] => {
            let mm: u32 = m.trim().parse().ok()?;
            let ss: u32 = s.trim().parse().ok()?;
            Some(mm * 60 + ss)
        }
        [h, m, s] => {
            let hh: u32 = h.trim().parse().ok()?;
            let mm: u32 = m.trim().parse().ok()?;
            let ss: u32 = s.trim().parse().ok()?;
            Some(hh * 3600 + mm * 60 + ss)
        }
        _ => None,
    }
}

/// Parse SRT, WebVTT, or Panopto copied transcript text into timestamped cues.
pub fn parse_srt_or_vtt(raw: &str) -> Vec<TranscriptCue> {
    let text = raw.trim_start_matches('\u{feff}').replace("\r\n", "\n");
    let mut cues: Vec<TranscriptCue> = Vec::new();

    // Mode 1: SRT / VTT cue blocks containing `-->`
    if text.contains("-->") {
        let lines: Vec<&str> = text.lines().collect();
        let mut i = 0;
        while i < lines.len() {
            let line = lines[i].trim();
            if let Some((start_part, _)) = line.split_once("-->") {
                if let Some(secs) = parse_hms_seconds(start_part.trim()) {
                    i += 1;
                    let mut body_parts = Vec::new();
                    while i < lines.len() {
                        let next = lines[i].trim();
                        if next.is_empty() || next.contains("-->") {
                            break;
                        }
                        // Skip pure numeric cue index lines when immediately followed by a range
                        if next.chars().all(|c| c.is_ascii_digit())
                            && lines.get(i + 1).is_some_and(|l| l.contains("-->"))
                        {
                            break;
                        }
                        body_parts.push(next);
                        i += 1;
                    }
                    let cleaned = clean_cue_text(&body_parts.join(" "));
                    if !cleaned.is_empty() {
                        cues.push(TranscriptCue {
                            start_seconds: secs,
                            timestamp: format_timestamp(secs),
                            text: cleaned,
                        });
                    }
                    continue;
                }
            }
            i += 1;
        }
        if !cues.is_empty() {
            return dedup_and_sort_cues(cues);
        }
    }

    // Mode 2: Panopto sidebar copied transcript or timestamped notes
    // Matches standalone timestamp lines ("12:34" / "1:02:15") OR inline ("[12:34] text" / "12:34 text")
    let inline_re =
        regex::Regex::new(r"^\s*\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*(.*)$").unwrap();
    let mut current_sec: Option<u32> = None;
    let mut current_buf: Vec<String> = Vec::new();

    let flush = |sec: &mut Option<u32>, buf: &mut Vec<String>, out: &mut Vec<TranscriptCue>| {
        if let Some(s) = sec.take() {
            let cleaned = clean_cue_text(&buf.join(" "));
            if !cleaned.is_empty() {
                out.push(TranscriptCue {
                    start_seconds: s,
                    timestamp: format_timestamp(s),
                    text: cleaned,
                });
            }
        }
        buf.clear();
    };

    for raw_line in text.lines() {
        let line = raw_line.trim();
        if line.is_empty() {
            continue;
        }
        if let Some(cap) = inline_re.captures(line) {
            if let Some(secs) = parse_hms_seconds(&cap[1]) {
                flush(&mut current_sec, &mut current_buf, &mut cues);
                current_sec = Some(secs);
                let rest = cap[2].trim();
                if !rest.is_empty() {
                    current_buf.push(rest.to_string());
                }
                continue;
            }
        }
        if current_sec.is_some() {
            current_buf.push(line.to_string());
        } else {
            // Plain un-timestamped transcript text: still accept gracefully at 00:00
            current_sec = Some(0);
            current_buf.push(line.to_string());
        }
    }
    flush(&mut current_sec, &mut current_buf, &mut cues);
    dedup_and_sort_cues(cues)
}

/// Parse Panopto `DeliveryInfo.aspx` JSON caption arrays into `TranscriptCue`s.
pub fn parse_panopto_delivery_info(json: &Value) -> Vec<TranscriptCue> {
    let mut cues = Vec::new();
    let candidates = [
        json.pointer("/Delivery/Timestamps").and_then(Value::as_array),
        json.pointer("/Timestamps").and_then(Value::as_array),
        json.pointer("/Delivery/CaptionList").and_then(Value::as_array),
        json.pointer("/Captions").and_then(Value::as_array),
    ];

    for arr in candidates.into_iter().flatten() {
        for item in arr {
            let text_raw = item
                .get("Caption")
                .or_else(|| item.get("caption"))
                .or_else(|| item.get("Text"))
                .or_else(|| item.get("text"))
                .and_then(Value::as_str);
            let time_val = item
                .get("Time")
                .or_else(|| item.get("time"))
                .or_else(|| item.get("StartTime"))
                .or_else(|| item.get("AbsoluteTime"))
                .and_then(|v| v.as_f64().or_else(|| v.as_i64().map(|i| i as f64)));

            if let (Some(raw_txt), Some(t)) = (text_raw, time_val) {
                if !t.is_finite() || t < 0.0 {
                    continue;
                }
                // Skip non-caption slide/object events when EventTargetType is explicitly present and unrelated
                if let Some(kind) = item.get("EventTargetType").and_then(Value::as_str) {
                    let lower = kind.to_ascii_lowercase();
                    if !lower.contains("caption") && !lower.contains("transcript") && !lower.contains("speech") {
                        continue;
                    }
                }
                let cleaned = clean_cue_text(raw_txt);
                if !cleaned.is_empty() {
                    let secs = t.floor() as u32;
                    cues.push(TranscriptCue {
                        start_seconds: secs,
                        timestamp: format_timestamp(secs),
                        text: cleaned,
                    });
                }
            }
        }
        if !cues.is_empty() {
            break;
        }
    }

    dedup_and_sort_cues(cues)
}

fn dedup_and_sort_cues(mut cues: Vec<TranscriptCue>) -> Vec<TranscriptCue> {
    cues.sort_by_key(|c| c.start_seconds);
    let mut out: Vec<TranscriptCue> = Vec::with_capacity(cues.len());
    for cue in cues {
        if let Some(last) = out.last() {
            if last.start_seconds == cue.start_seconds && last.text == cue.text {
                continue;
            }
        }
        out.push(cue);
    }
    out
}

/// Merge short cues into ~60-second timestamped paragraphs and budget evenly across the
/// full lecture timeline so long 2–3h recordings never drop late exam hints.
pub fn compress_transcript_for_ai(cues: &[TranscriptCue], max_chars: usize) -> String {
    if cues.is_empty() {
        return String::new();
    }
    let mut blocks: Vec<(u32, String)> = Vec::new();
    let mut block_start = cues[0].start_seconds;
    let mut buf = String::new();

    for cue in cues {
        let should_split = !buf.is_empty()
            && (cue.start_seconds.saturating_sub(block_start) >= 60 || buf.len() >= 520);
        if should_split {
            blocks.push((block_start, format!("[{}] {}", format_timestamp(block_start), buf.trim())));
            buf.clear();
            block_start = cue.start_seconds;
        }
        if !buf.is_empty() {
            buf.push(' ');
        }
        buf.push_str(&cue.text);
    }
    if !buf.is_empty() {
        blocks.push((block_start, format!("[{}] {}", format_timestamp(block_start), buf.trim())));
    }

    let joined = blocks
        .iter()
        .map(|(_, line)| line.as_str())
        .collect::<Vec<_>>()
        .join("\n");
    if joined.len() <= max_chars || blocks.len() <= 2 {
        return joined.chars().take(max_chars).collect();
    }

    // Evenly sample blocks across the whole recording timeline
    let avg_len = (joined.len() / blocks.len()).max(1);
    let target_count = (max_chars / avg_len).clamp(2, blocks.len());
    let mut sampled = Vec::with_capacity(target_count);
    for idx in 0..target_count {
        let pos = idx * (blocks.len() - 1) / (target_count - 1);
        sampled.push(blocks[pos].1.as_str());
    }
    let result = sampled.join("\n");
    result.chars().take(max_chars).collect()
}

pub fn build_result(
    delivery_id: Option<String>,
    source: &str,
    cues: Vec<TranscriptCue>,
) -> Result<PanoptoTranscriptResult, String> {
    if cues.is_empty() {
        return Err("PANOPTO_NO_CAPTIONS".into());
    }
    let duration_seconds = cues.last().map(|c| c.start_seconds).unwrap_or(0);
    let formatted_text = compress_transcript_for_ai(&cues, 26_000);
    Ok(PanoptoTranscriptResult {
        delivery_id,
        source: source.to_string(),
        cue_count: cues.len(),
        duration_seconds,
        cues,
        formatted_text,
    })
}

async fn eval_json(window: &tauri::WebviewWindow, js: &str) -> Result<Value, String> {
    let (tx, rx) = tokio::sync::oneshot::channel();
    let sender = std::sync::Mutex::new(Some(tx));
    window
        .eval_with_callback(js, move |raw| {
            if let Some(tx) = sender.lock().unwrap().take() {
                let _ = tx.send(serde_json::from_str::<Value>(&raw));
            }
        })
        .map_err(|_| "PANOPTO_WEBVIEW_ERROR".to_string())?;
    tokio::time::timeout(std::time::Duration::from_secs(12), rx)
        .await
        .map_err(|_| "PANOPTO_TIMEOUT".to_string())?
        .map_err(|_| "PANOPTO_WEBVIEW_ERROR".to_string())?
        .map_err(|_| "PANOPTO_PARSE_ERROR".to_string())
}

/// Fetch Panopto native captions silently via a hidden background WebView sharing the
/// app's Monash Okta SSO session. Never pops up an interactive window; returns
/// `PANOPTO_AUTH_REQUIRED` or `PANOPTO_NO_CAPTIONS` cleanly so the UI can fall back.
pub async fn fetch_panopto_transcript(
    app_handle: tauri::AppHandle,
    raw_url: String,
) -> Result<PanoptoTranscriptResult, String> {
    use tauri::webview::WebviewWindowBuilder;
    use tauri::{Manager, WebviewUrl};
    use url::Url;

    const LABEL: &str = "panopto-transcript";
    let (origin, guid) =
        extract_panopto_delivery_id(&raw_url).ok_or_else(|| "PANOPTO_INVALID_URL".to_string())?;
    let target_url: Url = format!("{origin}/Panopto/Pages/Viewer.aspx?id={guid}")
        .parse()
        .map_err(|_| "PANOPTO_INVALID_URL".to_string())?;

    if let Some(existing) = app_handle.get_webview_window(LABEL) {
        let _ = existing.close();
        tokio::time::sleep(std::time::Duration::from_millis(150)).await;
    }

    let webview = WebviewWindowBuilder::new(&app_handle, LABEL, WebviewUrl::External(target_url))
        .title("Muster Panopto Transcript")
        .inner_size(800.0, 600.0)
        .visible(false)
        .initialization_script(include_str!("okta_keep_signed_in.js"))
        .build()
        .map_err(|_| "PANOPTO_WEBVIEW_ERROR".to_string())?;

    let expected_host = Url::parse(&origin)
        .ok()
        .and_then(|u| u.host_str().map(|h| h.to_ascii_lowercase()))
        .unwrap_or_default();

    let result = async {
        // Phase 1: Wait up to 16s for silent Okta SSO to land on Panopto origin
        let deadline = tokio::time::Instant::now() + std::time::Duration::from_secs(16);
        let mut auth_hits = 0u8;
        let mut landed = false;

        while tokio::time::Instant::now() < deadline {
            let current = webview.url().map_err(|_| "PANOPTO_CANCELLED".to_string())?;
            let host = current.host_str().unwrap_or("").to_ascii_lowercase();
            let path = current.path().to_ascii_lowercase();

            if host == expected_host && !path.contains("login") && !path.contains("auth") {
                landed = true;
                break;
            }

            if host.contains("okta.com") || host.contains("microsoftonline.com") || path.contains("login") {
                let probe = eval_json(
                    &webview,
                    r#"(() => ({
                        ready: document.readyState === "complete",
                        needsAuth: !!document.querySelector('input[type="password"], input[name="identifier"], form[data-se="o-form"], [data-se="authenticator-button"]')
                    }))()"#,
                )
                .await
                .ok();
                if probe.is_some_and(|v| v["ready"] == true && v["needsAuth"] == true) {
                    auth_hits += 1;
                    if auth_hits >= 2 {
                        return Err("PANOPTO_AUTH_REQUIRED".to_string());
                    }
                } else {
                    auth_hits = 0;
                }
            }
            tokio::time::sleep(std::time::Duration::from_millis(450)).await;
        }

        if !landed {
            return Err("PANOPTO_AUTH_REQUIRED".to_string());
        }

        // Phase 2: Trigger authenticated in-page fetches for Panopto SRT and DeliveryInfo
        let kick_js = format!(
            r#"(() => {{
                window.__musterPanoptoFetch = {{ done: false, srt: "", deliveryInfo: null, error: "" }};
                const guid = {guid_json};
                (async () => {{
                    try {{
                        for (const u of [
                            `/Panopto/Pages/Transcription/GenerateSRT.ashx?id=${{encodeURIComponent(guid)}}&language=0`,
                            `/Panopto/Pages/Transcription/GenerateSRT.ashx?id=${{encodeURIComponent(guid)}}`
                        ]) {{
                            try {{
                                const r = await fetch(u, {{ credentials: "include" }});
                                if (r.ok) {{
                                    const txt = await r.text();
                                    if (txt && txt.includes("-->")) {{
                                        window.__musterPanoptoFetch.srt = txt;
                                        window.__musterPanoptoFetch.done = true;
                                        return;
                                    }}
                                }}
                            }} catch (_) {{}}
                        }}
                        const body = new URLSearchParams({{
                            deliveryId: guid,
                            invocationId: "",
                            isLiveNotes: "false",
                            refreshAuthCookie: "true",
                            isActiveBroadcast: "false",
                            isEditing: "false",
                            isKollectiveAgentInstalled: "false",
                            isEmbed: "false",
                            responseType: "json",
                            getCaptions: "true"
                        }});
                        const dr = await fetch("/Panopto/Pages/Viewer/DeliveryInfo.aspx", {{
                            method: "POST",
                            credentials: "include",
                            headers: {{ "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8" }},
                            body: body.toString()
                        }});
                        if (dr.ok) {{
                            window.__musterPanoptoFetch.deliveryInfo = await dr.json();
                        }} else {{
                            window.__musterPanoptoFetch.error = `HTTP_${{dr.status}}`;
                        }}
                    }} catch (e) {{
                        window.__musterPanoptoFetch.error = String(e);
                    }} finally {{
                        window.__musterPanoptoFetch.done = true;
                    }}
                }})();
                return {{ started: true }};
            }})()"#,
            guid_json = serde_json::to_string(&guid).unwrap_or_else(|_| "\"\"".into())
        );

        let _ = eval_json(&webview, &kick_js).await?;

        let poll_deadline = tokio::time::Instant::now() + std::time::Duration::from_secs(14);
        while tokio::time::Instant::now() < poll_deadline {
            tokio::time::sleep(std::time::Duration::from_millis(350)).await;
            if let Ok(state) = eval_json(&webview, "(() => window.__musterPanoptoFetch || { done: false })()").await {
                if state["done"] == true {
                    if let Some(srt) = state["srt"].as_str().filter(|s| !s.trim().is_empty()) {
                        let cues = parse_srt_or_vtt(srt);
                        if !cues.is_empty() {
                            return build_result(Some(guid.clone()), "srt", cues);
                        }
                    }
                    if !state["deliveryInfo"].is_null() {
                        if state["deliveryInfo"]["ErrorCode"].as_i64().is_some_and(|c| c == 2) {
                            return Err("PANOPTO_AUTH_REQUIRED".to_string());
                        }
                        let cues = parse_panopto_delivery_info(&state["deliveryInfo"]);
                        if !cues.is_empty() {
                            return build_result(Some(guid.clone()), "deliveryInfo", cues);
                        }
                    }
                    return Err("PANOPTO_NO_CAPTIONS".to_string());
                }
            }
        }
        Err("PANOPTO_TIMEOUT".to_string())
    }
    .await;

    let _ = webview.close();
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn extracts_guid_from_monash_panopto_urls_and_rejects_other_hosts() {
        let (origin, guid) = extract_panopto_delivery_id(
            "https://monash.au.panopto.com/Panopto/Pages/Viewer.aspx?id=f8b1e122-86b4-4f0f-9402-b0d000149f64",
        )
        .unwrap();
        assert_eq!(origin, "https://monash.au.panopto.com");
        assert_eq!(guid, "f8b1e122-86b4-4f0f-9402-b0d000149f64");

        let (_, embed_guid) = extract_panopto_delivery_id(
            "https://monash.au.panopto.com/Panopto/Pages/Embed.aspx?id=abc-123&autoplay=false",
        )
        .unwrap();
        assert_eq!(embed_guid, "abc-123");

        assert!(extract_panopto_delivery_id("https://evil.example.com/Viewer.aspx?id=abc-123").is_none());
        assert!(extract_panopto_delivery_id("http://monash.au.panopto.com/Viewer.aspx?id=abc-123").is_none());
    }

    #[test]
    fn parses_srt_vtt_and_panopto_copied_transcripts() {
        let srt = "1\r\n00:00:05,000 --> 00:00:09,500\r\nWelcome to <b>FIT5201</b>.\r\n\r\n2\r\n00:12:30,200 --> 00:12:35,000\r\nThis derivation WILL be on the final exam!\r\n";
        let cues = parse_srt_or_vtt(srt);
        assert_eq!(cues.len(), 2);
        assert_eq!(cues[0].start_seconds, 5);
        assert_eq!(cues[0].timestamp, "00:05");
        assert_eq!(cues[0].text, "Welcome to FIT5201.");
        assert_eq!(cues[1].start_seconds, 750);
        assert_eq!(cues[1].timestamp, "12:30");

        let copied = "0:15\nGradient descent overview\n1:05:10\nAssignment 2 rubric tip\n";
        let cues2 = parse_srt_or_vtt(copied);
        assert_eq!(cues2.len(), 2);
        assert_eq!(cues2[0].start_seconds, 15);
        assert_eq!(cues2[1].start_seconds, 3910);
        assert_eq!(cues2[1].timestamp, "01:05:10");
    }

    #[test]
    fn parses_panopto_delivery_info_captions_and_skips_slides() {
        let payload = json!({
            "Delivery": {
                "Timestamps": [
                    { "Time": 12.8, "Caption": "Regularization reduces variance.", "EventTargetType": "Captions" },
                    { "Time": 40.0, "Caption": "Slide 2", "EventTargetType": "Primary" },
                    { "Time": 95.2, "Caption": "Check Week 5 lab for bonus marks.", "EventTargetType": "Captions" }
                ]
            }
        });
        let cues = parse_panopto_delivery_info(&payload);
        assert_eq!(cues.len(), 2);
        assert_eq!(cues[0].start_seconds, 12);
        assert_eq!(cues[1].start_seconds, 95);
    }

    #[test]
    fn compresses_long_transcript_evenly_preserving_start_and_end() {
        let cues: Vec<TranscriptCue> = (0..180)
            .map(|m| TranscriptCue {
                start_seconds: m * 60,
                timestamp: format_timestamp(m * 60),
                text: format!("Minute {m} lecture content discussing machine learning theory and examples."),
            })
            .collect();
        let compressed = compress_transcript_for_ai(&cues, 1200);
        assert!(compressed.len() <= 1200);
        assert!(compressed.contains("[00:00]"));
        assert!(compressed.contains("Minute 179") || compressed.contains("[02:59:00]"));
    }
}
