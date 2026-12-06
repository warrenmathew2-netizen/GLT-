import React, { useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  FileText,
  FileUp,
  Printer,
  RotateCcw,
  X,
} from "lucide-react";
import type {
  AccuracyFinding,
  GlossaryEntry,
  TranslationDocumentRecord,
} from "../types";
import {
  JURISDICTIONS,
  LANGUAGES,
  SAMPLE_LEGAL_DOCUMENTS,
} from "../data/legalPresets";
import { AccuracyReportPanel } from "./AccuracyReportPanel";
import { GlobalLegalLogo } from "./GlobalLegalLogo";

interface DocumentTranslatorViewProps {
  activeRecord: TranslationDocumentRecord | null;
  glossary: GlossaryEntry[];
  onRecordCreated: (record: TranslationDocumentRecord) => void;
  onRecordUpdated: (record: TranslationDocumentRecord) => void;
  onClearActive: () => void;
}

interface AttachedFile {
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64: string;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DocumentTranslatorView: React.FC<DocumentTranslatorViewProps> = ({
  activeRecord,
  glossary,
  onRecordCreated,
  onRecordUpdated,
  onClearActive,
}) => {
  const [sourceText, setSourceText] = useState("");
  const [documentTitle, setDocumentTitle] = useState("");
  const [sourceLanguage, setSourceLanguage] = useState("Auto-Detect");
  const [targetLanguageCode, setTargetLanguageCode] = useState("es");
  const [jurisdiction, setJurisdiction] = useState(JURISDICTIONS[0]);
  const [attachedFile, setAttachedFile] = useState<AttachedFile | null>(null);

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStage, setProcessingStage] = useState(0);
  const [isReauditing, setIsReauditing] = useState(false);
  const [hasPendingEdits, setHasPendingEdits] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<"clauses" | "full">("clauses");
  const [highlightedClauseId, setHighlightedClauseId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const clauseRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const selectedTargetLang =
    LANGUAGES.find((l) => l.code === targetLanguageCode) ?? LANGUAGES[1];

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    if (file.size > 15 * 1024 * 1024) {
      setErrorMessage("Maximum file size is 15 MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      setAttachedFile({
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: file.size,
        base64,
      });
      if (!documentTitle.trim()) {
        setDocumentTitle(file.name.replace(/\.[^.]+$/, ""));
      }
    };
    reader.onerror = () => {
      setErrorMessage("Could not read the selected file. Please try again.");
    };
    reader.readAsDataURL(file);
  };

  const handleLoadSample = (sampleId: string) => {
    const sample = SAMPLE_LEGAL_DOCUMENTS.find((s) => s.id === sampleId);
    if (!sample) return;
    setAttachedFile(null);
    setSourceText(sample.content);
    setDocumentTitle(sample.title);
    setSourceLanguage(sample.sourceLanguage);
    setTargetLanguageCode(sample.recommendedTargetCode);
    setJurisdiction(sample.jurisdiction);
    setErrorMessage(null);
  };

  const handleTranslateAndAudit = async () => {
    if (!sourceText.trim() && !attachedFile) {
      setErrorMessage("Paste legal document text or upload a document file first.");
      return;
    }

    setErrorMessage(null);
    setIsProcessing(true);
    setProcessingStage(1);
    setHasPendingEdits(false);

    const stageTimer1 = window.setTimeout(() => setProcessingStage(2), 3800);
    const stageTimer2 = window.setTimeout(() => setProcessingStage(3), 7500);

    try {
      const response = await fetch("/api/translate-and-audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText: sourceText.trim(),
          sourceLanguage,
          targetLanguage: selectedTargetLang.name,
          targetLanguageCode: selectedTargetLang.code,
          jurisdiction,
          documentTitle: documentTitle.trim(),
          glossary,
          fileDataBase64: attachedFile?.base64,
          fileMimeType: attachedFile?.mimeType,
          fileName: attachedFile?.name,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Translation and accuracy verification failed.");
      }

      onRecordCreated(data as TranslationDocumentRecord);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred during translation."
      );
    } finally {
      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);
      setIsProcessing(false);
      setProcessingStage(0);
    }
  };

  const handleClauseEdit = (clauseId: string, newTranslatedText: string) => {
    if (!activeRecord) return;
    const updatedClauses = activeRecord.clauses.map((c) =>
      c.id === clauseId ? { ...c, translatedText: newTranslatedText } : c
    );
    const updatedFullText = updatedClauses
      .map((c) => (c.heading ? `${c.heading}\n${c.translatedText}` : c.translatedText))
      .join("\n\n");

    onRecordUpdated({
      ...activeRecord,
      clauses: updatedClauses,
      translatedText: updatedFullText,
    });
    setHasPendingEdits(true);
  };

  const handleApplyFinding = (finding: AccuracyFinding) => {
    if (!activeRecord || !finding.suggestedRevision) return;

    const updatedClauses = activeRecord.clauses.map((c) => {
      if (c.id !== finding.clauseId) return c;
      if (
        finding.translatedExcerpt &&
        c.translatedText.includes(finding.translatedExcerpt)
      ) {
        return {
          ...c,
          translatedText: c.translatedText.replace(
            finding.translatedExcerpt,
            finding.suggestedRevision
          ),
        };
      }
      return {
        ...c,
        translatedText: `${c.translatedText}\n${finding.suggestedRevision}`,
      };
    });

    const updatedFullText = updatedClauses
      .map((c) => c.translatedText)
      .join("\n\n");

    const updatedFindings = activeRecord.audit.findings.map((f) =>
      f.id === finding.id ? { ...f, applied: true } : f
    );

    onRecordUpdated({
      ...activeRecord,
      clauses: updatedClauses,
      translatedText: updatedFullText,
      audit: {
        ...activeRecord.audit,
        findings: updatedFindings,
      },
    });
    setHasPendingEdits(true);
    handleJumpToClause(finding.clauseId);
  };

  const handleReaudit = async () => {
    if (!activeRecord) return;
    setErrorMessage(null);
    setIsReauditing(true);
    try {
      const response = await fetch("/api/audit-existing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText: activeRecord.sourceText,
          translatedText: activeRecord.translatedText,
          sourceLanguage: activeRecord.sourceLanguage,
          targetLanguage: activeRecord.targetLanguage,
          jurisdiction: activeRecord.jurisdiction,
          clauses: activeRecord.clauses,
          glossary,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not complete re-audit.");
      }
      onRecordUpdated({
        ...activeRecord,
        audit: data.audit,
      });
      setHasPendingEdits(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to re-audit translation."
      );
    } finally {
      setIsReauditing(false);
    }
  };

  const handleJumpToClause = (clauseId: string) => {
    setViewMode("clauses");
    setHighlightedClauseId(clauseId);
    window.setTimeout(() => {
      clauseRefs.current[clauseId]?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 60);
    window.setTimeout(() => {
      setHighlightedClauseId((curr) => (curr === clauseId ? null : curr));
    }, 2400);
  };

  const handleCopyTranslation = async () => {
    if (!activeRecord) return;
    await navigator.clipboard.writeText(activeRecord.translatedText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadReport = () => {
    if (!activeRecord) return;
    const { audit } = activeRecord;
    const lines = [
      `GLOBAL LEGAL TRANSLATIONS — VERIFIED TRANSLATION & ACCURACY REPORT`,
      `===================================================================`,
      `Document Title: ${activeRecord.title}`,
      `Document Type: ${activeRecord.documentType}`,
      `Language Pair: ${activeRecord.sourceLanguage} -> ${activeRecord.targetLanguage}`,
      `Jurisdiction: ${activeRecord.jurisdiction}`,
      `Audited At: ${new Date(audit.auditedAt).toLocaleString()}`,
      ``,
      `TRUE ACCURACY VERIFICATION SUMMARY`,
      `----------------------------------`,
      `True Weighted Accuracy Score: ${audit.trueAccuracyScore.toFixed(1)}%`,
      `Certification Readiness: ${audit.certificationStatus}`,
      `Summary: ${audit.overallSummary}`,
      ``,
      `Dimension Breakdown:`,
      `- Obligation & Modal Fidelity (30%): ${audit.dimensionScores.obligationFidelity.toFixed(1)}%`,
      `- Legal Terminology Precision (25%): ${audit.dimensionScores.terminologyPrecision.toFixed(1)}%`,
      `- Numeric, Date & Entity Integrity (20%): ${audit.dimensionScores.numericEntityIntegrity.toFixed(1)}%`,
      `- Structural & Clause Alignment (15%): ${audit.dimensionScores.structuralAlignment.toFixed(1)}%`,
      `- Blind Back-Translation Convergence (10%): ${audit.dimensionScores.backTranslationConvergence.toFixed(1)}%`,
      ``,
      `TRANSLATED LEGAL DOCUMENT (${activeRecord.targetLanguage.toUpperCase()})`,
      `----------------------------------`,
      activeRecord.translatedText,
      ``,
      `INDEPENDENT BLIND BACK-TRANSLATION (${activeRecord.sourceLanguage.toUpperCase()})`,
      `----------------------------------`,
      audit.backTranslatedText,
      ``,
      `AUDIT FINDINGS (${audit.findings.length})`,
      `----------------------------------`,
      ...audit.findings.map(
        (f, i) =>
          `${i + 1}. [${f.severity}] ${f.category} (${f.clauseId})\n   Source: ${f.sourceExcerpt}\n   Translation: ${f.translatedExcerpt}\n   Analysis: ${f.explanation}\n   Suggested Revision: ${f.suggestedRevision}`
      ),
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeRecord.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-accuracy-report.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // RENDER: Translated & Verified Workbench
  if (activeRecord) {
    const auditByClauseId = new Map(
      activeRecord.audit.clauseAudits.map((ca) => [ca.clauseId, ca])
    );

    return (
      <div className="space-y-6">
        {/* Print-only Certification Header with Logo */}
        <div className="hidden print:block pb-6 border-b border-slate-300">
          <GlobalLegalLogo variant="certificate" />
          <p className="text-center text-xs text-slate-600 mt-2">
            Verified Legal Translation &amp; Forensic Accuracy Certificate
          </p>
        </div>

        {/* Document Metadata & Actions Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-slate-900 truncate">
              {activeRecord.title}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span>{activeRecord.documentType}</span>
              <span aria-hidden="true">·</span>
              <span>
                {activeRecord.sourceLanguage} → {activeRecord.targetLanguage}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeRecord.jurisdiction}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {activeRecord.clauses.length} clauses audited
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 print:hidden">
            <button
              type="button"
              onClick={handleCopyTranslation}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? "Copied" : "Copy Translation"}
            </button>
            <button
              type="button"
              onClick={handleDownloadReport}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Report
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Certificate
            </button>
            <button
              type="button"
              onClick={() => {
                setHasPendingEdits(false);
                onClearActive();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              New Document
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-md text-xs text-[#B91C1C] flex items-center justify-between gap-3">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-red-700 hover:text-red-900 cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Two-Column Split: Parallel Document Editor + True Accuracy Forensic Report */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left / Main Document Pane */}
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50/70">
              <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 rounded-md">
                <button
                  type="button"
                  onClick={() => setViewMode("clauses")}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    viewMode === "clauses"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Parallel Clause Audit
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("full")}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    viewMode === "full"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Full Translated Text
                </button>
              </div>
              <span className="text-xs text-slate-500 hidden sm:inline">
                Edit any translated clause directly, then re-audit
              </span>
            </div>

            {viewMode === "clauses" ? (
              <div className="divide-y divide-slate-200">
                {activeRecord.clauses.map((clause, index) => {
                  const clauseAudit = auditByClauseId.get(clause.id);
                  const score = clauseAudit?.accuracyScore;
                  const isHighlighted = highlightedClauseId === clause.id;
                  const scoreClass =
                    score === undefined
                      ? "text-slate-500"
                      : score >= 95
                        ? "text-[#15803D]"
                        : score >= 88
                          ? "text-[#B45309]"
                          : "text-[#B91C1C]";

                  return (
                    <div
                      key={clause.id}
                      ref={(el) => {
                        clauseRefs.current[clause.id] = el;
                      }}
                      className={`p-5 transition-colors duration-300 ${
                        isHighlighted ? "bg-amber-50/70" : "bg-white"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                            {String(index + 1).padStart(2, "0")}.
                          </span>
                          <h3 className="text-sm font-semibold text-slate-900 truncate">
                            {clause.heading}
                          </h3>
                        </div>

                        {clauseAudit && (
                          <div className="flex items-center gap-2 text-xs shrink-0">
                            <span className={`font-medium ${scoreClass}`}>
                              {clauseAudit.status}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <span className={`font-mono font-semibold tabular-nums ${scoreClass}`}>
                              {clauseAudit.accuracyScore.toFixed(1)}%
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Source Clause */}
                        <div>
                          <div className="text-[11px] font-medium text-slate-500 mb-1.5">
                            Original ({activeRecord.sourceLanguage})
                          </div>
                          <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded text-sm font-serif leading-relaxed text-slate-800 whitespace-pre-wrap">
                            {clause.sourceText}
                          </div>
                        </div>

                        {/* Editable Translated Clause */}
                        <div>
                          <div className="text-[11px] font-medium text-slate-500 mb-1.5">
                            Translation ({activeRecord.targetLanguage})
                          </div>
                          <textarea
                            value={clause.translatedText}
                            onChange={(e) =>
                              handleClauseEdit(clause.id, e.target.value)
                            }
                            rows={Math.max(4, Math.ceil(clause.translatedText.length / 55))}
                            className="w-full p-3.5 bg-white border border-slate-200 rounded text-sm font-serif leading-relaxed text-slate-900 focus:outline-none focus:border-[#0B2149] focus:ring-1 focus:ring-[#0B2149] resize-y"
                            aria-label={`Translated text for ${clause.heading}`}
                          />
                        </div>
                      </div>

                      {clauseAudit && (clauseAudit.note || clauseAudit.backTranslationExcerpt) && (
                        <div className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                          {clauseAudit.note && (
                            <p>
                              <span className="font-medium text-slate-700">Auditor Note: </span>
                              {clauseAudit.note}
                            </p>
                          )}
                          {clauseAudit.backTranslationExcerpt && (
                            <p className="text-slate-500">
                              <span className="font-medium text-slate-600">
                                Blind Back-Translation:{" "}
                              </span>
                              <span className="font-serif italic">
                                "{clauseAudit.backTranslationExcerpt}"
                              </span>
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-6">
                <div className="text-xs text-slate-500 mb-3">
                  Complete Translated Document ({activeRecord.targetLanguage})
                </div>
                <div className="p-6 bg-slate-50 border border-slate-200 rounded font-serif text-[15px] leading-7 text-slate-900 whitespace-pre-wrap">
                  {activeRecord.translatedText}
                </div>
              </div>
            )}
          </div>

          {/* Right Forensic True Accuracy Report */}
          <div className="xl:col-span-5 xl:sticky xl:top-6">
            <AccuracyReportPanel
              audit={activeRecord.audit}
              sourceLanguage={activeRecord.sourceLanguage}
              targetLanguage={activeRecord.targetLanguage}
              isReauditing={isReauditing}
              hasPendingEdits={hasPendingEdits}
              onApplyFinding={handleApplyFinding}
              onReaudit={handleReaudit}
              onSelectClause={handleJumpToClause}
            />
          </div>
        </div>
      </div>
    );
  }

  // RENDER: Document Intake & Translation Setup
  const wordCount = sourceText.trim()
    ? sourceText.trim().split(/\s+/).length
    : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Legal Document Translation &amp; True Accuracy Audit
          </h1>
          <p className="mt-1 text-sm text-slate-600 max-w-2xl">
            Translate contracts, filings, and statutory texts with an independent blind back-translation and 5-factor forensic accuracy verification.
          </p>
        </div>

        <button
          type="button"
          onClick={handleTranslateAndAudit}
          disabled={isProcessing || (!sourceText.trim() && !attachedFile)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{isProcessing ? "Translating & Auditing..." : "Translate & Verify Accuracy"}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {errorMessage && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-md text-xs text-[#B91C1C] flex items-center justify-between gap-3">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-red-700 hover:text-red-900 cursor-pointer"
            aria-label="Dismiss error"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Configuration Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label
              htmlFor="source-lang-select"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Source Language
            </label>
            <select
              id="source-lang-select"
              value={sourceLanguage}
              onChange={(e) => setSourceLanguage(e.target.value)}
              disabled={isProcessing}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-[#0B2149]"
            >
              <option value="Auto-Detect">Auto-Detect Language</option>
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.name}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="target-lang-select"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Target Language
            </label>
            <select
              id="target-lang-select"
              value={targetLanguageCode}
              onChange={(e) => setTargetLanguageCode(e.target.value)}
              disabled={isProcessing}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-[#0B2149]"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.nativeName})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="jurisdiction-select"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Legal Jurisdiction / Framework
            </label>
            <select
              id="jurisdiction-select"
              value={jurisdiction}
              onChange={(e) => setJurisdiction(e.target.value)}
              disabled={isProcessing}
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-[#0B2149]"
            >
              {JURISDICTIONS.map((j) => (
                <option key={j} value={j}>
                  {j}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="doc-title-input"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Document Reference Title
            </label>
            <input
              id="doc-title-input"
              type="text"
              value={documentTitle}
              onChange={(e) => setDocumentTitle(e.target.value)}
              disabled={isProcessing}
              placeholder="e.g. Series B Mutual NDA"
              className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B2149]"
            />
          </div>
        </div>
      </div>

      {/* Processing Progress State */}
      {isProcessing ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8">
          <div className="max-w-xl mx-auto">
            <h2 className="text-base font-semibold text-slate-900">
              Executing Three-Stage Legal Verification Pipeline
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Your document is translated, independently back-translated without access to the original, and audited across five weighted legal dimensions.
            </p>

            <div className="mt-6 space-y-4">
              {[
                {
                  step: 1,
                  title: "01. Precision Legal Translation",
                  detail: `Translating provisions into ${selectedTargetLang.name} under ${jurisdiction}`,
                },
                {
                  step: 2,
                  title: "02. Blind Independent Back-Translation",
                  detail: "Reverse-translating output in isolation to surface semantic drift or omissions",
                },
                {
                  step: 3,
                  title: "03. Forensic True Accuracy Audit",
                  detail: "Scoring obligations, legal terms, numerics, structure, and clause convergence",
                },
              ].map((item) => {
                const isDone = processingStage > item.step;
                const isActive = processingStage === item.step;
                return (
                  <div
                    key={item.step}
                    className={`p-4 rounded-md border transition-colors ${
                      isActive
                        ? "border-[#0B2149] bg-slate-50"
                        : isDone
                          ? "border-slate-200 bg-white"
                          : "border-slate-100 bg-white opacity-60"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-slate-900">
                        {item.title}
                      </span>
                      <span className="text-xs font-mono text-slate-500">
                        {isDone ? "Completed" : isActive ? "In Progress" : "Queued"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{item.detail}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Document Input & Upload Area */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
            {/* Upload Bar */}
            <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
                  onChange={(e) => handleFileChange(e.target.files?.[0])}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  Upload Legal Document
                </button>
                <span className="text-xs text-slate-500">
                  PDF, DOCX, TXT, or scanned contract image
                </span>
              </div>

              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {wordCount.toLocaleString()} words · {glossary.length} glossary terms active
              </span>
            </div>

            {attachedFile && (
              <div className="px-5 py-3 bg-[#0B2149]/5 border-b border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText className="w-4 h-4 text-[#0B2149] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-900 truncate">
                      {attachedFile.name}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                      {formatFileSize(attachedFile.sizeBytes)} · Ready for extraction &amp; translation
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAttachedFile(null)}
                  className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
                  aria-label="Remove attached file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="p-5">
              <label htmlFor="legal-source-textarea" className="sr-only">
                Legal document source text
              </label>
              <textarea
                id="legal-source-textarea"
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                rows={15}
                placeholder="Paste your contract clauses, court filing, statutory excerpt, or legal instrument here — or upload a PDF/DOCX above..."
                className="w-full font-serif text-[15px] leading-7 text-slate-900 placeholder:text-slate-400 focus:outline-none resize-y"
              />
            </div>
          </div>

          {/* Right Sidebar: Sample Legal Instruments & Accuracy Methodology */}
          <div className="xl:col-span-4 space-y-5">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="text-sm font-semibold text-slate-900">
                Sample Legal Instruments
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Load a benchmark legal document to test translation and forensic accuracy scoring.
              </p>

              <div className="mt-4 divide-y divide-slate-200">
                {SAMPLE_LEGAL_DOCUMENTS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => handleLoadSample(sample.id)}
                    className="w-full py-3 first:pt-0 last:pb-0 text-left group cursor-pointer"
                  >
                    <div className="text-sm font-medium text-slate-900 group-hover:text-[#0B2149] transition-colors">
                      {sample.title}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 flex items-center gap-1.5">
                      <span>{sample.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{sample.jurisdiction.split(" ")[0]}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <h2 className="text-sm font-semibold text-slate-900">
                How True Accuracy Is Measured
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Rather than guessing a confidence number, every translated document passes through an independent blind back-translation and a weighted 5-factor legal audit:
              </p>
              <dl className="mt-4 space-y-2.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-700">Obligation &amp; modal verbs</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">30%</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-700">Legal terminology &amp; false cognates</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">25%</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-700">Numbers, dates &amp; named entities</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">20%</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-700">Clause structure &amp; completeness</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">15%</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-slate-700">Blind back-translation convergence</dt>
                  <dd className="font-mono font-medium text-slate-900 tabular-nums">10%</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
