use quick_xml::events::Event;
use quick_xml::Reader;
use regex::Regex;
use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, UNIX_EPOCH};

const MAX_FILE_BYTES: u64 = 50 * 1024 * 1024;
const CHUNK_CHARS: usize = 2500;
const SUPPORTED_EXTS: &[&str] = &["pdf", "pptx", "docx", "ipynb", "md", "txt", "csv"];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalCourseFile {
    pub file_path: String,
    pub file_name: String,
    pub ext: String,
    pub course_code: Option<String>,
    pub week_label: Option<String>,
    pub size_bytes: u64,
    pub modified_ts: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LocalDocHit {
    pub file_path: String,
    pub file_name: String,
    pub course_code: Option<String>,
    pub week_label: Option<String>,
    pub page: u32,
    pub snippet: String,
    pub score: u32,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExtractedLocalDoc {
    pub file_path: String,
    pub file_name: String,
    pub ext: String,
    pub page_count: usize,
    pub truncated: bool,
    pub text: String,
}

#[derive(Debug, Clone)]
struct DocPage {
    page: u32,
    text: String,
}

#[derive(Debug, Clone)]
struct CachedDoc {
    modified_ts: u64,
    size_bytes: u64,
    pages: Vec<DocPage>,
}

static DOC_CACHE: OnceLock<Mutex<HashMap<PathBuf, CachedDoc>>> = OnceLock::new();

fn doc_cache() -> &'static Mutex<HashMap<PathBuf, CachedDoc>> {
    DOC_CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

pub fn resolve_download_root(download_path: &str) -> PathBuf {
    let trimmed = download_path.trim();
    if !trimmed.is_empty() {
        let raw = PathBuf::from(trimmed);
        if raw.is_absolute() {
            return raw;
        }
    }
    dirs::download_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("Muster")
}

fn file_ext_lower(path: &Path) -> Option<String> {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_ascii_lowercase())
}

fn is_supported_ext(ext: &str) -> bool {
    SUPPORTED_EXTS.contains(&ext)
}

fn modified_secs(meta: &fs::Metadata) -> u64 {
    meta.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn normalize_text(input: &str) -> String {
    input
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

fn split_text_into_pages(text: &str, max_chars: usize) -> Vec<DocPage> {
    let mut pages = Vec::new();
    let mut buf = String::new();
    let mut count = 0usize;

    for line in text.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let line_chars = trimmed.chars().count();
        if count > 0 && count + line_chars + 1 > max_chars {
            pages.push(DocPage {
                page: (pages.len() + 1) as u32,
                text: std::mem::take(&mut buf),
            });
            count = 0;
        }
        if line_chars > max_chars {
            if !buf.is_empty() {
                pages.push(DocPage {
                    page: (pages.len() + 1) as u32,
                    text: std::mem::take(&mut buf),
                });
                count = 0;
            }
            let mut chunk = String::new();
            let mut chunk_len = 0usize;
            for ch in trimmed.chars() {
                chunk.push(ch);
                chunk_len += 1;
                if chunk_len >= max_chars {
                    pages.push(DocPage {
                        page: (pages.len() + 1) as u32,
                        text: std::mem::take(&mut chunk),
                    });
                    chunk_len = 0;
                }
            }
            if !chunk.is_empty() {
                buf = chunk;
                count = chunk_len;
            }
            continue;
        }
        if !buf.is_empty() {
            buf.push('\n');
            count += 1;
        }
        buf.push_str(trimmed);
        count += line_chars;
    }

    if !buf.is_empty() {
        pages.push(DocPage {
            page: (pages.len() + 1) as u32,
            text: buf,
        });
    }
    pages
}

fn extract_pdf_pages(path: &Path) -> Result<Vec<DocPage>, String> {
    let owned = path.to_path_buf();
    let res = std::panic::catch_unwind(move || pdf_extract::extract_text_by_pages(&owned))
        .map_err(|_| "PDF parser panicked on file".to_string())?
        .map_err(|e| format!("Failed to read PDF: {e}"))?;

    let mut pages = Vec::new();
    for (idx, raw) in res.into_iter().enumerate() {
        let cleaned = normalize_text(&raw);
        if !cleaned.is_empty() {
            pages.push(DocPage {
                page: (idx + 1) as u32,
                text: cleaned,
            });
        }
    }
    Ok(pages)
}

fn extract_xml_text(xml: &str, text_tag: &[u8], para_tag: &[u8]) -> String {
    let mut reader = Reader::from_str(xml);
    reader.config_mut().trim_text(false);
    let mut out = String::new();
    let mut in_text = false;

    loop {
        match reader.read_event() {
            Ok(Event::Start(e)) => {
                if e.local_name().as_ref() == text_tag {
                    in_text = true;
                }
            }
            Ok(Event::End(e)) => {
                let name = e.local_name();
                if name.as_ref() == text_tag {
                    in_text = false;
                } else if name.as_ref() == para_tag && !out.ends_with('\n') && !out.is_empty() {
                    out.push('\n');
                }
            }
            Ok(Event::Text(e)) => {
                if in_text {
                    if let Ok(t) = e.unescape() {
                        out.push_str(&t);
                    }
                }
            }
            Ok(Event::CData(e)) => {
                if in_text {
                    out.push_str(&String::from_utf8_lossy(&e));
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
    }
    out
}

fn extract_pptx_pages(path: &Path) -> Result<Vec<DocPage>, String> {
    let file = fs::File::open(path).map_err(|e| e.to_string())?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| format!("Invalid PPTX archive: {e}"))?;
    let slide_re = Regex::new(r"^ppt/slides/slide(\d+)\.xml$").unwrap();

    let mut slides: Vec<(u32, String)> = Vec::new();
    for i in 0..archive.len() {
        let Ok(entry) = archive.by_index(i) else {
            continue;
        };
        let name = entry.name().to_string();
        if let Some(caps) = slide_re.captures(&name) {
            if let Ok(num) = caps[1].parse::<u32>() {
                slides.push((num, name));
            }
        }
    }
    slides.sort_by_key(|(num, _)| *num);

    let mut pages = Vec::new();
    for (num, name) in slides {
        let mut entry = archive.by_name(&name).map_err(|e| e.to_string())?;
        let mut xml = String::new();
        entry.read_to_string(&mut xml).map_err(|e| e.to_string())?;
        let text = normalize_text(&extract_xml_text(&xml, b"t", b"p"));
        if !text.is_empty() {
            pages.push(DocPage { page: num, text });
        }
    }
    Ok(pages)
}

fn extract_docx_pages(path: &Path) -> Result<Vec<DocPage>, String> {
    let file = fs::File::open(path).map_err(|e| e.to_string())?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| format!("Invalid DOCX archive: {e}"))?;
    let mut entry = archive
        .by_name("word/document.xml")
        .map_err(|_| "DOCX missing word/document.xml".to_string())?;
    let mut xml = String::new();
    entry.read_to_string(&mut xml).map_err(|e| e.to_string())?;
    let raw = extract_xml_text(&xml, b"t", b"p");
    Ok(split_text_into_pages(&raw, CHUNK_CHARS))
}

fn extract_ipynb_pages(path: &Path) -> Result<Vec<DocPage>, String> {
    let raw = fs::read_to_string(path).map_err(|e| e.to_string())?;
    let json: serde_json::Value = serde_json::from_str(&raw).map_err(|e| format!("Invalid ipynb: {e}"))?;
    let mut combined = String::new();
    if let Some(cells) = json.get("cells").and_then(|v| v.as_array()) {
        for cell in cells {
            let cell_type = cell.get("cell_type").and_then(|v| v.as_str()).unwrap_or("");
            if cell_type != "markdown" && cell_type != "code" && cell_type != "raw" {
                continue;
            }
            let text = match cell.get("source") {
                Some(serde_json::Value::String(s)) => s.clone(),
                Some(serde_json::Value::Array(arr)) => arr
                    .iter()
                    .filter_map(|v| v.as_str())
                    .collect::<Vec<_>>()
                    .join(""),
                _ => continue,
            };
            if !text.trim().is_empty() {
                if !combined.is_empty() {
                    combined.push('\n');
                }
                combined.push_str(text.trim());
            }
        }
    }
    Ok(split_text_into_pages(&combined, CHUNK_CHARS))
}

fn extract_plain_pages(path: &Path) -> Result<Vec<DocPage>, String> {
    let bytes = fs::read(path).map_err(|e| e.to_string())?;
    let text = String::from_utf8_lossy(&bytes);
    Ok(split_text_into_pages(&text, CHUNK_CHARS))
}

fn extract_pages_uncached(path: &Path, ext: &str) -> Result<Vec<DocPage>, String> {
    match ext {
        "pdf" => extract_pdf_pages(path),
        "pptx" => extract_pptx_pages(path),
        "docx" => extract_docx_pages(path),
        "ipynb" => extract_ipynb_pages(path),
        "md" | "txt" | "csv" => extract_plain_pages(path),
        _ => Err(format!("Unsupported file extension: {ext}")),
    }
}

fn get_doc_pages(path: &Path, ext: &str, modified_ts: u64, size_bytes: u64) -> Result<Vec<DocPage>, String> {
    if let Ok(guard) = doc_cache().lock() {
        if let Some(cached) = guard.get(path) {
            if cached.modified_ts == modified_ts && cached.size_bytes == size_bytes {
                return Ok(cached.pages.clone());
            }
        }
    }
    let pages = extract_pages_uncached(path, ext)?;
    if let Ok(mut guard) = doc_cache().lock() {
        if guard.len() > 256 {
            guard.clear();
        }
        guard.insert(
            path.to_path_buf(),
            CachedDoc {
                modified_ts,
                size_bytes,
                pages: pages.clone(),
            },
        );
    }
    Ok(pages)
}

fn infer_course_and_week(root: &Path, file_path: &Path) -> (Option<String>, Option<String>) {
    let Ok(rel) = file_path.strip_prefix(root) else {
        return (None, None);
    };
    let comps: Vec<String> = rel
        .components()
        .filter_map(|c| c.as_os_str().to_str().map(str::to_string))
        .collect();
    // Exclude filename itself
    let dirs = if comps.len() > 1 {
        &comps[..comps.len() - 1]
    } else {
        &[]
    };
    let course_code = dirs.first().cloned();
    let week_label = dirs.get(1).cloned();
    (course_code, week_label)
}

fn collect_files_recursive(root: &Path, dir: &Path, out: &mut Vec<LocalCourseFile>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with('.') {
            continue;
        }
        if path.is_dir() {
            collect_files_recursive(root, &path, out);
            continue;
        }
        let Some(ext) = file_ext_lower(&path) else {
            continue;
        };
        if !is_supported_ext(&ext) {
            continue;
        }
        let Ok(meta) = entry.metadata() else {
            continue;
        };
        let size_bytes = meta.len();
        if size_bytes == 0 || size_bytes > MAX_FILE_BYTES {
            continue;
        }
        let (course_code, week_label) = infer_course_and_week(root, &path);
        out.push(LocalCourseFile {
            file_path: path.to_string_lossy().to_string(),
            file_name: name,
            ext,
            course_code,
            week_label,
            size_bytes,
            modified_ts: modified_secs(&meta),
        });
    }
}

fn matches_course_filter(file: &LocalCourseFile, course_code: Option<&str>) -> bool {
    let Some(filter) = course_code.map(str::trim).filter(|s| !s.is_empty()) else {
        return true;
    };
    let upper = filter.to_ascii_uppercase();
    file.course_code
        .as_deref()
        .map(|c| c.to_ascii_uppercase().contains(&upper))
        .unwrap_or(false)
        || file.file_name.to_ascii_uppercase().contains(&upper)
}

fn make_snippet(text: &str, needle: &str) -> String {
    let lower = text.to_lowercase();
    let byte_idx = lower.find(needle).unwrap_or(0);
    // Walk back/forward ~80 chars on valid UTF-8 boundaries
    let char_pos = text[..byte_idx.min(text.len())].chars().count();
    let chars: Vec<char> = text.chars().collect();
    let start = char_pos.saturating_sub(60);
    let end = (char_pos + 120).min(chars.len());
    let slice: String = chars[start..end].iter().collect();
    let prefix = if start > 0 { "…" } else { "" };
    let suffix = if end < chars.len() { "…" } else { "" };
    format!("{prefix}{}{suffix}", slice.trim())
}

#[tauri::command]
pub async fn list_local_course_files(
    download_path: String,
    course_code: Option<String>,
) -> Result<Vec<LocalCourseFile>, String> {
    tokio::task::spawn_blocking(move || {
        let root = resolve_download_root(&download_path);
        if !root.exists() {
            return Ok(Vec::new());
        }
        let mut files = Vec::new();
        collect_files_recursive(&root, &root, &mut files);
        let filter_ref = course_code.as_deref();
        files.retain(|f| matches_course_filter(f, filter_ref));
        files.sort_by(|a, b| {
            a.course_code
                .cmp(&b.course_code)
                .then_with(|| a.week_label.cmp(&b.week_label))
                .then_with(|| a.file_name.cmp(&b.file_name))
        });
        Ok(files)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn search_local_docs(
    download_path: String,
    query: String,
    course_code: Option<String>,
    limit: Option<usize>,
) -> Result<Vec<LocalDocHit>, String> {
    let trimmed = query.trim().to_string();
    if trimmed.chars().count() < 2 {
        return Ok(Vec::new());
    }
    tokio::task::spawn_blocking(move || {
        let root = resolve_download_root(&download_path);
        if !root.exists() {
            return Ok(Vec::new());
        }
        let mut files = Vec::new();
        collect_files_recursive(&root, &root, &mut files);
        let filter_ref = course_code.as_deref();
        files.retain(|f| matches_course_filter(f, filter_ref));

        let q_lower = trimmed.to_lowercase();
        let terms: Vec<String> = q_lower
            .split_whitespace()
            .filter(|t| !t.is_empty())
            .map(str::to_string)
            .collect();
        if terms.is_empty() {
            return Ok(Vec::new());
        }

        let mut hits: Vec<(u32, u64, LocalDocHit)> = Vec::new();
        for file in files {
            let path = PathBuf::from(&file.file_path);
            let Ok(pages) = get_doc_pages(&path, &file.ext, file.modified_ts, file.size_bytes) else {
                continue;
            };
            let name_lower = file.file_name.to_lowercase();
            let name_bonus: u32 = if name_lower.contains(&q_lower) {
                6
            } else if terms.iter().all(|t| name_lower.contains(t)) {
                3
            } else {
                0
            };

            let mut best_for_file: Option<(u32, LocalDocHit)> = None;
            for page in pages {
                let lower = page.text.to_lowercase();
                if !terms.iter().all(|t| lower.contains(t)) {
                    continue;
                }
                let phrase_bonus = if lower.contains(&q_lower) { 15 } else { 0 };
                let freq_bonus: u32 = terms
                    .iter()
                    .map(|t| lower.matches(t).count().min(5) as u32)
                    .sum();
                let score = (terms.len() as u32) * 10 + phrase_bonus + freq_bonus + name_bonus;
                let anchor = if lower.contains(&q_lower) {
                    q_lower.as_str()
                } else {
                    terms[0].as_str()
                };
                let hit = LocalDocHit {
                    file_path: file.file_path.clone(),
                    file_name: file.file_name.clone(),
                    course_code: file.course_code.clone(),
                    week_label: file.week_label.clone(),
                    page: page.page,
                    snippet: make_snippet(&page.text, anchor),
                    score,
                };
                if best_for_file
                    .as_ref()
                    .map(|(best_score, _)| score > *best_score)
                    .unwrap_or(true)
                {
                    best_for_file = Some((score, hit));
                }
            }
            if let Some((score, hit)) = best_for_file {
                hits.push((score, file.modified_ts, hit));
            }
        }

        hits.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| b.1.cmp(&a.1)));
        let cap = limit.unwrap_or(8).min(30);
        Ok(hits.into_iter().take(cap).map(|(_, _, h)| h).collect())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn extract_local_file_text(
    file_path: String,
    max_chars: Option<usize>,
) -> Result<ExtractedLocalDoc, String> {
    tokio::task::spawn_blocking(move || {
        let path = PathBuf::from(&file_path);
        if !path.is_file() {
            return Err("Selected file does not exist".to_string());
        }
        let ext = file_ext_lower(&path).ok_or_else(|| "Unsupported file type".to_string())?;
        if !is_supported_ext(&ext) {
            return Err(format!("Unsupported file type: .{ext}"));
        }
        let meta = fs::metadata(&path).map_err(|e| e.to_string())?;
        if meta.len() > MAX_FILE_BYTES {
            return Err("File exceeds 50 MB limit".to_string());
        }
        let pages = get_doc_pages(&path, &ext, modified_secs(&meta), meta.len())?;
        let label = if ext == "pptx" { "Slide" } else { "Page" };
        let joined = pages
            .iter()
            .map(|p| format!("[{label} {}]\n{}", p.page, p.text))
            .collect::<Vec<_>>()
            .join("\n\n");

        let budget = max_chars.unwrap_or(28_000).max(500);
        let mut truncated = false;
        let text = if joined.chars().count() > budget {
            truncated = true;
            joined.chars().take(budget).collect::<String>()
        } else {
            joined
        };
        let file_name = path
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("file")
            .to_string();

        Ok(ExtractedLocalDoc {
            file_path,
            file_name,
            ext,
            page_count: pages.len(),
            truncated,
            text,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn write_ics_file(path: String, content: String) -> Result<(), String> {
    let target = PathBuf::from(&path);
    let is_ics = target
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.eq_ignore_ascii_case("ics"))
        .unwrap_or(false);
    if !is_ics {
        return Err("Target file must have a .ics extension".to_string());
    }
    if let Some(parent) = target.parent() {
        if !parent.as_os_str().is_empty() && !parent.exists() {
            fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
    }
    fs::write(&target, content.as_bytes()).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn detect_ollama_models(base_url: Option<String>) -> Result<Vec<String>, String> {
    let raw = base_url
        .unwrap_or_else(|| "http://127.0.0.1:11434".to_string())
        .trim()
        .trim_end_matches('/')
        .to_string();
    let root = raw.strip_suffix("/v1").unwrap_or(&raw).trim_end_matches('/');
    let url = format!("{root}/api/tags");

    let client = reqwest::Client::builder()
        .timeout(Duration::from_millis(2500))
        .build()
        .map_err(|e| e.to_string())?;
    let resp = client
        .get(&url)
        .send()
        .await
        .and_then(reqwest::Response::error_for_status)
        .map_err(|e| format!("Could not reach Ollama at {root}: {e}"))?;
    let payload: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
    let models = payload
        .get("models")
        .and_then(|m| m.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|item| item.get("name").and_then(|n| n.as_str()).map(str::to_string))
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();
    Ok(models)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use zip::write::SimpleFileOptions;

    fn temp_dir(tag: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "muster_local_docs_{tag}_{}",
            std::time::SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir_all(&dir).unwrap();
        dir
    }

    #[tokio::test]
    async fn extracts_and_searches_txt_and_ipynb_with_course_and_week_metadata() {
        let root = temp_dir("search");
        let week_dir = root.join("FIT5201").join("Week 5");
        fs::create_dir_all(&week_dir).unwrap();

        let note = week_dir.join("notes.md");
        fs::write(
            &note,
            "# Lecture 5\nBellman optimality equation solves Markov decision processes.",
        )
        .unwrap();

        let nb = week_dir.join("lab5.ipynb");
        fs::write(
            &nb,
            r###"{"cells":[{"cell_type":"markdown","source":["## Gradient Descent\n","Stochastic gradient updates."]}]}"###,
        )
        .unwrap();

        let files = list_local_course_files(root.to_string_lossy().to_string(), Some("FIT5201".into()))
            .await
            .unwrap();
        assert_eq!(files.len(), 2);
        assert_eq!(files[0].course_code.as_deref(), Some("FIT5201"));
        assert_eq!(files[0].week_label.as_deref(), Some("Week 5"));

        let hits = search_local_docs(
            root.to_string_lossy().to_string(),
            "Bellman equation".into(),
            None,
            Some(5),
        )
        .await
        .unwrap();
        assert_eq!(hits.len(), 1);
        assert_eq!(hits[0].file_name, "notes.md");
        assert_eq!(hits[0].page, 1);
        assert!(hits[0].snippet.contains("Bellman"));

        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn extracts_pptx_slides_and_docx_paragraphs() {
        let root = temp_dir("office");

        let pptx_path = root.join("deck.pptx");
        {
            let f = fs::File::create(&pptx_path).unwrap();
            let mut z = zip::ZipWriter::new(f);
            let opts = SimpleFileOptions::default();
            z.start_file("ppt/slides/slide2.xml", opts).unwrap();
            z.write_all(br#"<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:p><a:r><a:t>Second slide neural net</a:t></a:r></a:p></p:sld>"#).unwrap();
            z.start_file("ppt/slides/slide1.xml", opts).unwrap();
            z.write_all(br#"<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:p><a:r><a:t>First slide intro</a:t></a:r></a:p></p:sld>"#).unwrap();
            z.finish().unwrap();
        }
        let slides = extract_pptx_pages(&pptx_path).unwrap();
        assert_eq!(slides.len(), 2);
        assert_eq!(slides[0].page, 1);
        assert!(slides[0].text.contains("First slide intro"));
        assert_eq!(slides[1].page, 2);
        assert!(slides[1].text.contains("Second slide neural net"));

        let docx_path = root.join("draft.docx");
        {
            let f = fs::File::create(&docx_path).unwrap();
            let mut z = zip::ZipWriter::new(f);
            let opts = SimpleFileOptions::default();
            z.start_file("word/document.xml", opts).unwrap();
            z.write_all(br#"<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Draft paragraph one.</w:t></w:r></w:p><w:p><w:r><w:t>Draft paragraph two.</w:t></w:r></w:p></w:body></w:document>"#).unwrap();
            z.finish().unwrap();
        }
        let docx_pages = extract_docx_pages(&docx_path).unwrap();
        assert_eq!(docx_pages.len(), 1);
        assert!(docx_pages[0].text.contains("Draft paragraph one."));
        assert!(docx_pages[0].text.contains("Draft paragraph two."));

        let _ = fs::remove_dir_all(&root);
    }

    #[tokio::test]
    async fn write_ics_file_enforces_ics_extension() {
        let root = temp_dir("ics");
        let bad = root.join("notes.txt");
        let err = write_ics_file(bad.to_string_lossy().to_string(), "test".into())
            .await
            .unwrap_err();
        assert!(err.contains(".ics"));

        let good = root.join("schedule.ics");
        write_ics_file(good.to_string_lossy().to_string(), "BEGIN:VCALENDAR\r\n".into())
            .await
            .unwrap();
        assert_eq!(fs::read_to_string(&good).unwrap(), "BEGIN:VCALENDAR\r\n");

        let _ = fs::remove_dir_all(&root);
    }
}
