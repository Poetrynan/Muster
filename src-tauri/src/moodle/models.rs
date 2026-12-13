use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct User {
    pub id: u64,
    pub username: String,
    pub full_name: String,
    pub email: String,
    pub profile_image: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Course {
    pub id: u64,
    pub short_name: String,
    pub full_name: String,
    pub category: String,
    pub visible: bool,
    /// Portal/hub course (IT Student Portal, MUM Academic Success, Student Hub, etc.):
    /// not an academic course, skipped during sync; the frontend can group them separately.
    #[serde(default)]
    pub is_portal: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Resource {
    pub id: u64,
    /// Course ID the resource belongs to. Required when the Dashboard aggregates across
    /// courses, otherwise identically named resources cannot be traced back to a source.
    pub course_id: u64,
    pub name: String,
    /// The section/week the resource belongs to (e.g. "Week 1 - Why Research Methods?").
    /// Stored structurally so the frontend can group/disambiguate, instead of baking the
    /// section into the `name` string.
    pub section: Option<String>,
    /// Week number extracted from the section label ("Week 1 - Module 1..." -> 1), used by
    /// the frontend to collapse by week.
    pub week_num: Option<u32>,
    pub resource_type: ResourceType,
    pub url: String,
    pub file_size: Option<u64>,
    pub modified_date: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum ResourceType {
    #[serde(rename = "pdf")]
    Pdf,
    #[serde(rename = "doc")]
    Doc,
    #[serde(rename = "ppt")]
    Ppt,
    #[serde(rename = "video")]
    Video,
    #[serde(rename = "link")]
    Link,
    #[serde(rename = "folder")]
    Folder,
    #[serde(rename = "other")]
    Other,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Assignment {
    pub id: u64,
    pub name: String,
    pub course_id: u64,
    pub due_date: Option<String>,
    /// Human-readable due date parsed into RFC3339 ISO ("Monday, 23 March 2026, 9:00 AM" ->
    /// "2026-03-23T09:00:00+00:00"), so the frontend can sort/count down directly.
    pub due_date_iso: Option<String>,
    pub status: AssignmentStatus,
    pub grade: Option<String>,
    pub url: Option<String>,
    /// Assessment kind: regular assignment or quiz. Determined from `modtype_assign` /
    /// `modtype_quiz` in the Assessments section. The frontend uses it to pick icon and layout.
    pub assessment_type: AssessmentType,
    /// Weight percentage, e.g. 25.0 means 25%. Extracted from the activity name "(Weight: 25%)"
    /// or from the weight badge.
    pub weight: Option<f64>,
    /// Assessment category, e.g. "Written" / "Quiz / Test" (Assessments section groups by h1/h2
    /// headings).
    pub category: Option<String>,
    /// Whether a submission status exists (Moodle submissionstatus column is neither "-" nor empty).
    /// false = no submission entry / not trackable; excluded from the frontend progress denominator.
    #[serde(default)]
    pub has_submission_status: bool,
    /// True for an assessment *category* row of the Assessments widget
    /// ("1. Quiz / Test  9%"); its children carry `category_weight` instead.
    #[serde(default)]
    pub is_category: bool,
    /// Weight of the whole category this item belongs to (widget pages only). Children
    /// inherit the full category weight in `weight`, so the grade breakdown must split
    /// this across the category's items rather than summing `weight`.
    #[serde(default)]
    pub category_weight: Option<f64>,
    /// Id of the category row this item belongs to (the row's `data-section`; equals
    /// `id` on the category row itself). Category *names* can repeat — FIT5201 has
    /// "2. Artefact 25%" and "3. Artefact 16%" — so grouping must use this id.
    #[serde(default)]
    pub category_id: Option<u64>,
    /// Maximum score from the gradebook range ("0–13" -> 13), so a bare score can be
    /// converted to a percentage.
    #[serde(default)]
    pub grade_max: Option<f64>,
    /// The assessment's own task description (`#intro` on its Moodle page), as plain text.
    /// Captured while the detail page is already open for the submission status, so it
    /// costs no extra request. Lets the AI Assistant explain requirements from the source.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub description: Option<String>,
    /// Marking rubric shown on the assessment page ("Grading criteria"), if any.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub rubric: Vec<RubricCriterion>,
}

/// One criterion of a Moodle marking rubric, with its levels from lowest to highest.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RubricCriterion {
    pub criterion: String,
    pub levels: Vec<RubricLevel>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RubricLevel {
    pub definition: String,
    /// Score text as shown, e.g. "0 to 14" or "5".
    pub score: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub enum AssignmentStatus {
    #[serde(rename = "pending")]
    Pending,
    #[serde(rename = "submitted")]
    Submitted,
    #[serde(rename = "graded")]
    Graded,
    #[serde(rename = "upcoming")]
    Upcoming,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub enum AssessmentType {
    #[serde(rename = "assignment")]
    Assignment,
    #[serde(rename = "quiz")]
    Quiz,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Announcement {
    pub id: u64,
    pub title: String,
    pub content: String,
    pub author: String,
    pub date: String,
    pub course_id: u64,
    /// Discussion link (mod/forum/discuss.php?d=N); the frontend navigates to it on click.
    pub url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncStatus {
    pub last_sync: Option<String>,
    pub courses_count: u32,
    pub resources_count: u32,
    pub assignments_count: u32,
    pub announcements_count: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoginRequest {
    pub username: String,
    pub password: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LoginResponse {
    pub success: bool,
    pub message: String,
    pub user: Option<User>,
}

/// Course participant (member). Populated after parsing `/user/index.php?id=<courseId>`.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Member {
    pub id: u64,
    pub name: String,
    /// Role list, e.g. ["Teacher"] / ["Tutor"] / ["Student"].
    pub roles: Vec<String>,
    pub picture_url: Option<String>,
    pub profile_url: Option<String>,
}

/// Course contact (teacher/course team). Parsed from the "Contacts" widget on the course
/// page `course/view.php?id=<courseId>`; needs no extra interaction and carries no student
/// privacy risk.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CourseContact {
    pub name: String,
    pub role: String,
    pub email: String,
    pub picture_url: Option<String>,
}

/// Course handbook (Unit Information section, `&section=1`). Turns MST's CMS blocks
/// (Welcome / Synopsis / Outcomes / Approach / Resources) into structured sections for the
/// frontend Unit Info tab, instead of dumping them into the resource list.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UnitInfo {
    pub course_id: u64,
    pub sections: Vec<UnitInfoSection>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UnitInfoSection {
    pub title: String,
    /// Section body (basic HTML preserved; the frontend renders it carefully via
    /// dangerouslySetInnerHTML).
    pub content_html: String,
}

/// Course schedule / key dates (Schedule section, `&section=2`).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Schedule {
    pub course_id: u64,
    pub items: Vec<ScheduleItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScheduleRow {
    /// Table cells of one row; the first row is the header.
    pub cells: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ScheduleItem {
    pub title: String,
    pub content_html: String,
    /// Structured table rows extracted from the content (empty when the section has no table).
    #[serde(default)]
    pub rows: Vec<ScheduleRow>,
}

/// Submission status and feedback of a single assignment. Parsed from the assignment detail
/// page (`mod/assign/view.php?id=<id>`).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SubmissionStatus {
    pub assignment_id: u64,
    pub submitted: bool,
    /// Moodle's own "Grading status" row says the work has been marked. Independent of `grade`:
    /// a unit can release feedback while hiding the score, so this is the authoritative signal
    /// for "已评分" and `grade` only carries the display text when there is one.
    pub graded: bool,
    pub grade: Option<String>,
    pub feedback: Option<String>,
    pub due_date: Option<String>,
}

/// Course recording (Panopto sidebar block). Selectors need calibrating against a runtime dump:
/// in the static highlight view the Panopto block is an LTI/iframe placeholder with no direct
/// links; only the real runtime page carries video links / embed ids.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Recording {
    pub id: u64,
    pub title: String,
    pub url: String,
    pub duration: Option<String>,
}

/// A single row of the gradebook user report page (grade/report/user/index.php):
/// one page holds the grades / ranges / feedback for every assignment in the course.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GradeEntry {
    pub course_id: u64,
    pub item: String,
    pub grade: Option<String>,
    pub range: Option<String>,
    pub feedback: Option<String>,
    pub url: Option<String>,
}

/// Unit Dashboard (`&section=0`): the current-week overview card of an MST course page
/// (week number + title + date range) + learning objectives/topics body + index of all weeks.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UnitDashboard {
    pub course_id: u64,
    pub current_week: Option<UnitWeek>,
    pub weeks: Vec<UnitWeek>,
    /// Current-week detail HTML (Learning Objectives / Topics etc.), rendered by the frontend after sanitizing
    pub overview_html: Option<String>,
    /// Structured learning objectives of the current week (parsed from the focus card).
    pub learning_objectives: Vec<LearningObjective>,
    /// Structured learning-path navigation of the current offering (parsed from the MST focus nav).
    pub learning_nav: Vec<LearningNavItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LearningObjective {
    pub title: String,
    pub description: String,
    pub items: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LearningNavItem {
    /// Moodle section number (from the nav item's target URL).
    pub section: u64,
    /// Week label, e.g. "Week 1"; empty for auxiliary entries like "Additional information and resources".
    pub week_label: String,
    /// Module title, e.g. "Module 2 - Part A | Linear models for regression".
    pub module_title: String,
    pub is_current: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UnitWeek {
    pub num: u32,
    pub title: String,
    pub dates: Option<String>,
}


/// Calendar event (all courses). Parsed from the /calendar/view.php month view (whole month,
/// day granularity) and the upcoming view (next 21 days, with exact timestamps and course ID),
/// merged by event_id.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarEvent {
    pub id: u64,
    /// Course ID. None for events only available from the month view (which carries no course info).
    pub course_id: Option<u64>,
    /// Event component: mod_quiz / mod_assign / core etc.
    pub component: String,
    /// Event type: close / due / open etc.
    pub event_type: String,
    pub title: String,
    /// Unix seconds. upcoming provides exact timestamps; month-view-only events use 00:00 UTC of that day.
    pub timestamp: u64,
    pub url: String,
}

/// Course quiz list (/mod/quiz/index.php?id=<courseId>).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Quiz {
    /// Activity cmid (view.php?id=<cmid>).
    pub id: u64,
    pub course_id: u64,
    pub name: String,
    /// Raw close time text ("Sunday, 16 August 2026, 9:55 PM").
    pub closes: Option<String>,
    /// Close time as RFC3339 (reuses parse_datetime_to_rfc3339; defaults to 23:59 that day when no time is given).
    pub closes_iso: Option<String>,
    /// Assessment category (e.g. "1. Quiz / Test").
    pub section: String,
    pub url: String,
}

/// Cross-course grade overview row (the Unit name | Grade table of /grade/report/overview/index.php).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GradeOverviewRow {
    pub unit: String,
    /// Raw grade text; "-" when not yet graded.
    pub grade: String,
    /// Moodle course id from the row link (`course/user.php?mode=grade&id=…`).
    /// The overview lists every enrolment (past terms, hubs, portals), so the UI
    /// uses this to count only the courses it actually shows.
    #[serde(default)]
    pub course_id: Option<u64>,
}

/// Exam schedule entry from home.student.monash.
/// Exam data from the student portal; refreshes can change dates and locations.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExamSchedule {
    pub id: String,
    #[serde(default)]
    pub start_at: Option<String>,
    #[serde(default)]
    pub end_at: Option<String>,
    #[serde(default)]
    pub timezone: Option<String>,
    pub course_id: Option<u64>,
    pub course_name: String,
    pub course_code: String,
    /// Exam type: "Final", "Supplementary", etc.
    pub exam_type: String,
    /// ISO date string (YYYY-MM-DD).
    pub date: String,
    pub start_time: String,
    pub end_time: String,
    pub location: String,
    pub seat_number: Option<String>,
    pub duration_minutes: Option<u32>,
    pub instructions: Option<String>,
    pub url: Option<String>,
}


/// All tab data of one course, aggregated by the background pre-fetch (part of the full
/// sync) so the course detail page can render every tab instantly from cache — Unit
/// Dashboard (section=0), Unit Info (section=1), Schedule (section=2), Recordings
/// (Panopto block) and Contacts are fetched while the user is still on the Dashboard.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CourseTabData {
    pub course_id: u64,
    pub dashboard: Option<UnitDashboard>,
    pub unit_info: Option<UnitInfo>,
    pub schedule: Option<Schedule>,
    #[serde(default)]
    pub recordings: Vec<Recording>,
    #[serde(default)]
    pub contacts: Vec<CourseContact>,
    /// Tabs that were fetched successfully in this batch ("dashboard", "unitInfo",
    /// "schedule", "recordings", "contacts"). Lets the client tell "fetched, empty"
    /// (replace the cache) from "skipped/failed" (keep the cache).
    #[serde(default)]
    pub loaded_parts: Vec<String>,
}

/// One streamed batch of an in-progress sync (`sync-data-{runId}` event). Course
/// list first, then one batch per finished course. Never finishes the sync on the
/// client: only the final `SyncResult` does.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncPatch {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub courses: Option<Vec<Course>>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub resources: Vec<Resource>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub assignments: Vec<Assignment>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub announcements: Vec<Announcement>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub tabs: Vec<CourseTabData>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub status_updates: Vec<Assignment>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub unchanged_course_ids: Vec<u64>,
    /// courseId -> parts fetched successfully in this batch ("resources", "assignments",
    /// "announcements", plus tab names). An empty list for a part means "not fetched".
    #[serde(skip_serializing_if = "HashMap::is_empty")]
    pub completed: HashMap<u64, Vec<String>>,
}

fn default_true() -> bool {
    true
}

/// Options passed into sync_all to govern incremental fetching and caching.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncOptions {
    /// If true, force full re-fetch of all sections, assessments, and details.
    #[serde(default)]
    pub full_refresh: bool,
    /// Whether to fetch fixed tabs (Unit Info, Schedule, Contacts). Defaults to true.
    #[serde(default = "default_true")]
    pub include_fixed_tabs: bool,
    /// Weeks already cached in client store per course: courseId -> [1, 2, 3, 4]
    #[serde(default)]
    pub cached_weeks: HashMap<u64, Vec<u32>>,
    /// Assessment IDs that are already completed and graded with a final score.
    #[serde(default)]
    pub completed_assignment_ids: Vec<u64>,
    /// Target course IDs to actively scrape. If provided in incremental mode, only these courses
    /// will be fetched (plus any newly discovered courses not in cached_weeks).
    #[serde(default)]
    pub target_course_ids: Option<Vec<u64>>,
    /// Per-course fingerprint from the previous sync (course main-page probe, see
    /// `extract_course_fingerprint`). A course whose probed fingerprint matches the
    /// stored one is skipped entirely except the correctness carve-outs (announcements
    /// + recordings). Absent → the course is always treated as changed.
    #[serde(default)]
    pub fingerprints: HashMap<u64, String>,
    /// Cached assessment items the client wants re-verified on fingerprint hits.
    ///
    /// Submission state lives on each item's detail page + the gradebook, which the
    /// main-page probe cannot see: without this, a submission made after the last
    /// sync is frozen behind the fingerprint skip (user report: submitted work kept
    /// showing "pending" no matter how often they synced). Only not-yet-graded,
    /// trackable (has URL) items are sent; the backend re-probes their detail pages.
    #[serde(default)]
    pub status_recheck: Vec<Assignment>,
    /// Courses missing a semester-fixed tab (unit info / schedule / contacts) in the
    /// client cache. Their fixed tabs are fetched even when `include_fixed_tabs` is
    /// false, so one cached course never hides another course's missing tabs.
    #[serde(default)]
    pub fixed_tab_course_ids: Vec<u64>,
}

impl Default for SyncOptions {
    fn default() -> Self {
        Self {
            full_refresh: false,
            include_fixed_tabs: true,
            cached_weeks: HashMap::new(),
            completed_assignment_ids: Vec::new(),
            target_course_ids: None,
            fingerprints: HashMap::new(),
            status_recheck: Vec::new(),
            fixed_tab_course_ids: Vec::new(),
        }
    }
}

/// Result of `sync_all`. Beyond the fetched data it carries the fingerprint
/// bookkeeping the client persists for the next incremental sync.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncResult {
    pub courses: Vec<Course>,
    pub resources: Vec<Resource>,
    pub assignments: Vec<Assignment>,
    pub announcements: Vec<Announcement>,
    pub tabs: Vec<CourseTabData>,
    /// Courses whose probe matched the stored fingerprint — no course data was
    /// fetched for them; the client keeps its cached copy untouched.
    pub unchanged_course_ids: Vec<u64>,
    /// Updated fingerprints for every probed course (client persists them).
    pub fingerprints: HashMap<u64, String>,
    /// Exact number of Moodle requests this sync consumed (global gate counter
    /// delta) — the baseline metric for the fingerprint-sync design.
    pub requests_used: u64,
    /// Assessment items whose live status/grade differs from the client's cached
    /// copy, discovered by re-probing detail pages on fingerprint-hit courses
    /// (see `SyncOptions.status_recheck`). The client merges them by courseId+id.
    #[serde(default)]
    pub status_updates: Vec<Assignment>,
}

/// A scheduled class session (Lecture / Tutorial / Workshop / Lab) from Monash
/// Allocate+ (via Student Portal `/api/student/userEvents` or Allocate+ `.ics` feed).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClassSession {
    pub id: String,
    pub course_id: Option<u64>,
    pub course_code: String,
    pub course_name: String,
    pub activity_type: String,
    pub activity_group: Option<String>,
    /// Local campus date, `YYYY-MM-DD`.
    pub date: String,
    /// Local start time, `HH:MM`.
    pub start_time: String,
    /// Local end time, `HH:MM`.
    pub end_time: String,
    /// RFC3339 start timestamp.
    pub start_at: String,
    /// RFC3339 end timestamp.
    pub end_at: String,
    pub timezone: Option<String>,
    pub duration_minutes: Option<u32>,
    pub location: String,
    pub campus: Option<String>,
    pub notes: Option<String>,
    /// `"portal"` (Monash Student Portal) or `"ics"` (Allocate+ iCal subscription / import).
    pub source: String,
}

