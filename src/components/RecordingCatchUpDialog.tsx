import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button as GlisseButton, Glass } from "glisse";
import {
  AlertCircle,
  BookOpen,
  Check,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
  Square,
  Upload,
  X,
} from "lucide-react";
import { useAppStore } from "../stores/useAppStore";
import { useTranslation } from "../i18n/useTranslation";
import { phase3Copy } from "../lib/phase3Copy";
import {
  buildCatchUpPrompt,
  buildPanoptoJumpUrl,
  extractTimestampAnchors,
  inferRecordingWeek,
} from "../lib/recordingSummary";
import { stripThinking } from "../lib/aiStructured";
import {
  extractLocalFileText,
  fetchPanoptoTranscript,
  generateSummaryStream,
  listLocalCourseFiles,
  openPanoptoViewer,
  parseTranscriptText,
  type PanoptoTranscriptResult,
  type Recording,
} from "../services/api";
import { MarkdownRenderer } from "./ui/MarkdownRenderer";
import { Button } from "./ui/button";
import { showToast } from "./ui/toast";

interface RecordingCatchUpDialogProps {
  open: boolean;
  onClose: () => void;
  courseId: number;
  courseName: string;
  courseCode?: string;
  recording: Recording | null;
}

type PipelineStage = "idle" | "fetching" | "matchingSlides" | "generating" | "done" | "error";

export function RecordingCatchUpDialog({
  open,
  onClose,
  courseId,
  courseName,
  courseCode,
  recording,
}: RecordingCatchUpDialogProps) {
  const { lang } = useTranslation();
  const copy = phase3Copy(lang).recording;

  const settings = useAppStore((s) => s.settings);
  const cachedSummary = useAppStore((s) =>
    recording ? s.recordingSummaries[recording.url] : undefined
  );
  const saveRecordingSummary = useAppStore((s) => s.saveRecordingSummary);

  const [stage, setStage] = useState<PipelineStage>("idle");
  const [content, setContent] = useState("");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [matchedSlides, setMatchedSlides] = useState<string[]>([]);
  const [transcriptMeta, setTranscriptMeta] = useState<{
    cueCount: number;
    durationSeconds: number;
    source: string;
  } | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualText, setManualText] = useState("");
  const [copied, setCopied] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const hasAiConfigured = Boolean(
    settings.aiApiKey?.trim() ||
      (settings.aiBaseUrl && /localhost|127\.0\.0\.1/i.test(settings.aiBaseUrl))
  );

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const runSummaryFromTranscript = useCallback(
    async (transcript: PanoptoTranscriptResult, rec: Recording) => {
      if (!hasAiConfigured) {
        setErrorCode(copy.configureAiHint);
        setStage("error");
        return;
      }

      setTranscriptMeta({
        cueCount: transcript.cueCount,
        durationSeconds: transcript.durationSeconds,
        source: transcript.source,
      });

      // Step 2: Match local downloaded slides for the same unit & week (if downloadPath is configured)
      setStage("matchingSlides");
      const slideExcerpts: { fileName: string; excerpt: string }[] = [];
      if (settings.downloadPath?.trim()) {
        try {
          const files = await listLocalCourseFiles(
            settings.downloadPath.trim(),
            courseCode || undefined
          );
          const inferredWeek = inferRecordingWeek(rec.title);
          const candidates = files
            .filter((f) => /\.(pdf|pptx|docx|txt|md)$/i.test(f.fileName))
            .filter((f) => {
              if (!inferredWeek) return true;
              const weekRe = new RegExp(`(?:week|wk|w)\\s*0*${inferredWeek}\\b`, "i");
              return Boolean((f.weekLabel && weekRe.test(f.weekLabel)) || weekRe.test(f.fileName));
            })
            .slice(0, 2);
          for (const f of candidates) {
            try {
              const extracted = await extractLocalFileText(f.filePath, 4500);
              if (extracted.text.trim()) {
                slideExcerpts.push({ fileName: f.fileName, excerpt: extracted.text.trim() });
              }
            } catch {
              /* ignore unreadable local file */
            }
          }
        } catch {
          /* local folder optional */
        }
      }
      setMatchedSlides(slideExcerpts.map((s) => s.fileName));

      // Step 3: Stream structured 5-minute AI catch-up brief
      setStage("generating");
      setContent("");
      setErrorCode(null);
      const controller = new AbortController();
      abortRef.current = controller;

      const prompt = buildCatchUpPrompt({
        courseName,
        recordingTitle: rec.title,
        transcriptText: transcript.formattedText,
        slideExcerpts,
        lang,
      });

      let fullText = "";
      await new Promise<void>((resolve) => {
        void generateSummaryStream(
          prompt,
          settings.aiApiKey || "",
          settings.aiBaseUrl || "",
          settings.aiModel || "",
          "guide",
          {
            signal: controller.signal,
            onChunk: (chunk, thinking) => {
              if (thinking) return;
              fullText += chunk;
              setContent(stripThinking(fullText));
            },
            onDone: () => {
              const cleaned = stripThinking(fullText).trim();
              setContent(cleaned);
              setStage("done");
              saveRecordingSummary({
                recordingUrl: rec.url,
                title: rec.title,
                courseId,
                content: cleaned,
                transcriptSource: transcript.source,
                cueCount: transcript.cueCount,
                durationSeconds: transcript.durationSeconds,
                matchedSlides: slideExcerpts.map((s) => s.fileName),
                updatedAt: new Date().toISOString(),
              });
              resolve();
            },
            onError: (err) => {
              if (!controller.signal.aborted) {
                setErrorCode(err);
                setStage("error");
              } else {
                setStage(fullText ? "done" : "idle");
              }
              resolve();
            },
          }
        );
      });
      abortRef.current = null;
    },
    [
      copy.configureAiHint,
      courseCode,
      courseId,
      courseName,
      hasAiConfigured,
      lang,
      saveRecordingSummary,
      settings.aiApiKey,
      settings.aiBaseUrl,
      settings.aiModel,
      settings.downloadPath,
    ]
  );

  const runAutoPipeline = useCallback(
    async (rec: Recording) => {
      stopGeneration();
      setErrorCode(null);
      setManualOpen(false);
      setStage("fetching");
      try {
        const transcript = await fetchPanoptoTranscript(rec.url);
        await runSummaryFromTranscript(transcript, rec);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorCode(msg);
        setStage("error");
        if (msg.includes("PANOPTO_NO_CAPTIONS") || msg.includes("PANOPTO_AUTH_REQUIRED")) {
          setManualOpen(true);
        }
      }
    },
    [runSummaryFromTranscript, stopGeneration]
  );

  const handleManualSummarize = async () => {
    if (!recording) return;
    if (!manualText.trim()) {
      showToast(copy.noTranscriptError);
      return;
    }
    stopGeneration();
    setErrorCode(null);
    setStage("fetching");
    try {
      const parsed = await parseTranscriptText(manualText);
      setManualOpen(false);
      await runSummaryFromTranscript(parsed, recording);
    } catch (err) {
      setErrorCode(err instanceof Error ? err.message : String(err));
      setStage("error");
    }
  };

  const handleUploadSubtitleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      setManualText(txt);
      setManualOpen(true);
    } catch {
      /* ignore */
    } finally {
      e.target.value = "";
    }
  };

  useEffect(() => {
    if (!open || !recording) return;
    if (cachedSummary) {
      setContent(cachedSummary.content);
      setMatchedSlides(cachedSummary.matchedSlides);
      setTranscriptMeta({
        cueCount: cachedSummary.cueCount,
        durationSeconds: cachedSummary.durationSeconds,
        source: cachedSummary.transcriptSource,
      });
      setErrorCode(null);
      setManualOpen(false);
      setStage("done");
    } else {
      setContent("");
      setMatchedSlides([]);
      setTranscriptMeta(null);
      void runAutoPipeline(recording);
    }
    return () => {
      stopGeneration();
    };
  }, [open, recording?.url]);

  const anchors = useMemo(() => extractTimestampAnchors(content), [content]);

  if (!open || !recording) return null;

  const isAuthError = Boolean(errorCode?.includes("PANOPTO_AUTH_REQUIRED"));
  const isNoCaptions = Boolean(errorCode?.includes("PANOPTO_NO_CAPTIONS"));

  const handleJump = (seconds: number) => {
    const jumpUrl = buildPanoptoJumpUrl(recording.url, seconds);
    void openPanoptoViewer(jumpUrl, recording.title);
  };

  const handleCopy = async () => {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      showToast(copy.copied);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={() => {
        stopGeneration();
        onClose();
      }}
    >
      <div className="w-full max-w-3xl max-h-[86vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <Glass
          variant="regular"
          style={{ borderRadius: 26, padding: 24 }}
          className="flex flex-col max-h-[86vh] overflow-hidden shadow-2xl"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-black/[0.06] dark:border-white/[0.08] shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-300 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </span>
                <h3 className="font-bold text-base text-foreground truncate">{copy.dialogTitle}</h3>
              </div>
              <p className="text-xs font-medium text-foreground/85 mt-1.5 truncate">
                {recording.title}
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{copy.dialogSubtitle}</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full shrink-0"
              onClick={() => {
                stopGeneration();
                onClose();
              }}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>

          {/* Body */}
          <div className="flex-1 min-h-0 overflow-y-auto py-4 space-y-4 pr-1">
            {/* Active progress indicator */}
            {(stage === "fetching" || stage === "matchingSlides") && (
              <div className="rounded-2xl glass-surface p-5 flex items-center gap-3.5">
                <Loader2 className="w-5 h-5 text-primary animate-spin shrink-0" />
                <div className="text-sm font-medium text-foreground">
                  {stage === "fetching" ? copy.stepFetchTranscript : copy.stepMatchSlides}
                </div>
              </div>
            )}

            {/* Metadata pills */}
            {transcriptMeta && (
              <div className="flex items-center gap-2 flex-wrap text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/70 px-3 py-1">
                  <FileText className="w-3 h-3" />
                  {copy.transcriptMeta(
                    transcriptMeta.cueCount,
                    Math.max(1, Math.round(transcriptMeta.durationSeconds / 60)),
                    transcriptMeta.source
                  )}
                </span>
                {matchedSlides.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 text-primary px-3 py-1">
                    <BookOpen className="w-3 h-3" />
                    {copy.matchedSlides(matchedSlides)}
                  </span>
                )}
              </div>
            )}

            {/* Auth / No Captions / Error card */}
            {stage === "error" && errorCode && (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                  <div className="space-y-1 text-xs">
                    <p className="font-semibold text-foreground">
                      {isAuthError
                        ? copy.authRequiredTitle
                        : isNoCaptions
                          ? copy.noCaptionsTitle
                          : errorCode}
                    </p>
                    {(isAuthError || isNoCaptions) && (
                      <p className="text-muted-foreground leading-relaxed">
                        {isAuthError ? copy.authRequiredDesc : copy.noCaptionsDesc}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1.5"
                    onClick={() => void openPanoptoViewer(recording.url, recording.title)}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {copy.openPanoptoAuth}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs gap-1.5"
                    onClick={() => void runAutoPipeline(recording)}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {copy.retryFetch}
                  </Button>
                </div>
              </div>
            )}

            {/* Clickable Panopto Timestamp Jump Bar */}
            {anchors.length > 0 && (
              <div className="rounded-2xl glass-surface p-3.5 space-y-2">
                <p className="text-[11px] font-medium text-muted-foreground flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-primary" />
                  {copy.jumpTip}
                </p>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {anchors.map((a) => (
                    <button
                      key={a.seconds}
                      type="button"
                      title={copy.jumpToMoment(a.label)}
                      onClick={() => handleJump(a.seconds)}
                      className="inline-flex items-center gap-1 rounded-full bg-primary/12 hover:bg-primary/22 text-primary px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      {a.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Streamed AI Markdown Output */}
            {(content || stage === "generating") && (
              <div className="rounded-2xl glass-surface p-5">
                {stage === "generating" && !content ? (
                  <div className="flex items-center gap-2.5 text-sm text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    {copy.stepGenerateAi}
                  </div>
                ) : (
                  <MarkdownRenderer content={content} />
                )}
              </div>
            )}

            {/* Collapsible Manual Transcript / SRT Import */}
            <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] p-3.5 space-y-3">
              <button
                type="button"
                onClick={() => setManualOpen((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                <span>{copy.manualToggle}</span>
                <span>{manualOpen ? "▲" : "▼"}</span>
              </button>
              {manualOpen && (
                <div className="space-y-2.5">
                  <textarea
                    rows={5}
                    value={manualText}
                    onChange={(e) => setManualText(e.target.value)}
                    placeholder={copy.manualPlaceholder}
                    className="w-full rounded-xl border border-border bg-background/80 p-3 text-xs text-foreground leading-relaxed focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <input
                        ref={fileRef}
                        type="file"
                        accept=".srt,.vtt,.txt"
                        className="hidden"
                        onChange={handleUploadSubtitleFile}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs gap-1.5"
                        onClick={() => fileRef.current?.click()}
                      >
                        <Upload className="w-3.5 h-3.5" />
                        {copy.uploadSrtBtn}
                      </Button>
                    </div>
                    <GlisseButton
                      size="sm"
                      variant="filled"
                      disabled={!manualText.trim() || stage === "generating"}
                      onClick={() => void handleManualSummarize()}
                    >
                      {copy.generateFromManual}
                    </GlisseButton>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer actions */}
          <div className="pt-3 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2 flex-wrap shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-xs gap-1.5"
              onClick={() => void openPanoptoViewer(recording.url, recording.title)}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {copy.openPanoptoAuth}
            </Button>

            <div className="flex items-center gap-2">
              {stage === "generating" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs gap-1.5 text-destructive"
                  onClick={stopGeneration}
                >
                  <Square className="w-3 h-3 fill-current" />
                  {copy.stopStream}
                </Button>
              ) : (
                <>
                  {content && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="text-xs gap-1.5"
                      onClick={() => void handleCopy()}
                    >
                      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      {copy.copyNotes}
                    </Button>
                  )}
                  <GlisseButton
                    size="sm"
                    variant="filled"
                    icon={<RefreshCw />}
                    onClick={() => void runAutoPipeline(recording)}
                  >
                    {copy.regenerate}
                  </GlisseButton>
                </>
              )}
            </div>
          </div>
        </Glass>
      </div>
    </div>
  );
}
