import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import type { AccuracyAuditReport, AccuracyFinding, SeverityLevel } from "../types";

interface AccuracyReportPanelProps {
  audit: AccuracyAuditReport;
  sourceLanguage: string;
  targetLanguage: string;
  isReauditing: boolean;
  hasPendingEdits: boolean;
  onApplyFinding: (finding: AccuracyFinding) => void;
  onReaudit: () => void;
  onSelectClause: (clauseId: string) => void;
}

const DIMENSIONS: Array<{
  key: keyof AccuracyAuditReport["dimensionScores"];
  label: string;
  weight: string;
  description: string;
}> = [
  {
    key: "obligationFidelity",
    label: "Obligation & Modal Fidelity",
    weight: "30%",
    description: "Preservation of shall, must, may, negations, and liability scope",
  },
  {
    key: "terminologyPrecision",
    label: "Legal Terminology Precision",
    weight: "25%",
    description: "Terms of art, defined terms, glossary compliance, false cognates",
  },
  {
    key: "numericEntityIntegrity",
    label: "Numeric, Date & Entity Integrity",
    weight: "20%",
    description: "Exact match of figures, currencies, dates, parties, and citations",
  },
  {
    key: "structuralAlignment",
    label: "Structural & Clause Alignment",
    weight: "15%",
    description: "Section numbering, cross-references, and zero omissions",
  },
  {
    key: "backTranslationConvergence",
    label: "Back-Translation Convergence",
    weight: "10%",
    description: "Semantic match with independent blind reverse translation",
  },
];

function getScoreColor(score: number): string {
  if (score >= 94) return "text-[#15803D]";
  if (score >= 85) return "text-[#B45309]";
  return "text-[#B91C1C]";
}

function getStrokeColor(score: number): string {
  if (score >= 94) return "#15803D";
  if (score >= 85) return "#D97706";
  return "#DC2626";
}

function getBarColor(score: number): string {
  if (score >= 94) return "bg-[#15803D]";
  if (score >= 85) return "bg-[#D97706]";
  return "bg-[#DC2626]";
}

function getSeverityMeta(severity: SeverityLevel) {
  switch (severity) {
    case "Critical":
      return {
        textClass: "text-[#B91C1C]",
        icon: ShieldAlert,
        label: "Critical Risk",
      };
    case "Moderate":
      return {
        textClass: "text-[#B45309]",
        icon: AlertTriangle,
        label: "Moderate Review",
      };
    default:
      return {
        textClass: "text-[#475569]",
        icon: CheckCircle2,
        label: "Minor Nuance",
      };
  }
}

export const AccuracyReportPanel: React.FC<AccuracyReportPanelProps> = ({
  audit,
  sourceLanguage,
  targetLanguage,
  isReauditing,
  hasPendingEdits,
  onApplyFinding,
  onReaudit,
  onSelectClause,
}) => {
  const [severityFilter, setSeverityFilter] = useState<"All" | SeverityLevel>("All");
  const [showBackTranslation, setShowBackTranslation] = useState(false);

  const criticalCount = audit.findings.filter((f) => f.severity === "Critical").length;
  const moderateCount = audit.findings.filter((f) => f.severity === "Moderate").length;
  const minorCount = audit.findings.filter((f) => f.severity === "Minor").length;

  const filteredFindings =
    severityFilter === "All"
      ? audit.findings
      : audit.findings.filter((f) => f.severity === severityFilter);

  const StatusIcon =
    audit.certificationStatus === "Certified Ready"
      ? ShieldCheck
      : audit.certificationStatus === "Counsel Review Recommended"
        ? AlertTriangle
        : ShieldAlert;

  const statusColor =
    audit.certificationStatus === "Certified Ready"
      ? "text-[#15803D]"
      : audit.certificationStatus === "Counsel Review Recommended"
        ? "text-[#B45309]"
        : "text-[#B91C1C]";

  const clampedScore = Math.max(0, Math.min(100, audit.trueAccuracyScore));
  const gaugeRadius = 30;
  const gaugeCircumference = 2 * Math.PI * gaugeRadius;
  const gaugeOffset = gaugeCircumference * (1 - clampedScore / 100);

  return (
    <aside className="bg-white border border-slate-200/90 rounded-xl divide-y divide-slate-200/80 overflow-hidden">
      {/* Primary True Accuracy Readout with Precision Gauge */}
      <div className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative w-[72px] h-[72px] shrink-0" aria-hidden="true">
              <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
                <circle
                  cx="36"
                  cy="36"
                  r={gaugeRadius}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="5"
                />
                <circle
                  cx="36"
                  cy="36"
                  r={gaugeRadius}
                  fill="none"
                  stroke={getStrokeColor(clampedScore)}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={gaugeCircumference}
                  strokeDashoffset={gaugeOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-mono text-xs font-semibold text-[#0B1A33] tabular-nums">
                  {Math.round(clampedScore)}%
                </span>
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-slate-500">
                Verified True Document Accuracy
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span
                  className={`font-mono text-3xl sm:text-4xl font-semibold tracking-tight tabular-nums ${getScoreColor(audit.trueAccuracyScore)}`}
                >
                  {audit.trueAccuracyScore.toFixed(1)}%
                </span>
                <span className="text-xs text-slate-400 font-mono tabular-nums">
                  / 100
                </span>
              </div>
              <div className={`mt-1.5 flex items-center gap-1.5 text-xs font-semibold ${statusColor}`}>
                <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{audit.certificationStatus}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onReaudit}
            disabled={isReauditing}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              hasPendingEdits
                ? "bg-[#0B2149] text-white hover:bg-[#133266]"
                : "border border-slate-200 text-slate-700 hover:bg-slate-50"
            } disabled:opacity-50`}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isReauditing ? "animate-spin" : ""}`} />
            {isReauditing
              ? "Auditing..."
              : hasPendingEdits
                ? "Re-Audit Changes"
                : "Re-Audit"}
          </button>
        </div>

        <p className="mt-4 text-[13.5px] leading-relaxed text-slate-700">
          {audit.overallSummary}
        </p>

        <div className="mt-4 pt-3.5 border-t border-slate-100 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <span>Weighted 5-factor forensic audit</span>
          <span aria-hidden="true">·</span>
          <span>Blind {targetLanguage} → {sourceLanguage} back-translation</span>
        </div>
      </div>

      {/* 5-Dimension Weighted Breakdown */}
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-base font-semibold text-[#0B1A33]">
            Accuracy Dimension Breakdown
          </h3>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            Weighted Score
          </span>
        </div>

        <div className="space-y-4">
          {DIMENSIONS.map((dim) => {
            const value = audit.dimensionScores[dim.key];
            return (
              <div key={dim.key}>
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-800">{dim.label}</span>
                  <div className="flex items-center gap-2 shrink-0 font-mono tabular-nums">
                    <span className="text-slate-400">wt {dim.weight}</span>
                    <span className={`font-semibold ${getScoreColor(value)}`}>
                      {value.toFixed(1)}%
                    </span>
                  </div>
                </div>
                <div className="mt-1.5 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${getBarColor(value)}`}
                    style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-500 leading-snug">
                  {dim.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Discrepancy & Legal Risk Findings */}
      <div className="p-6">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h3 className="font-serif text-base font-semibold text-[#0B1A33]">
            Audit Findings ({audit.findings.length})
          </h3>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
            <span>{criticalCount} Crit</span>
            <span aria-hidden="true">·</span>
            <span>{moderateCount} Mod</span>
            <span aria-hidden="true">·</span>
            <span>{minorCount} Min</span>
          </div>
        </div>

        {audit.findings.length > 0 && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md mb-4">
            {(["All", "Critical", "Moderate", "Minor"] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setSeverityFilter(level)}
                className={`flex-1 px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  severityFilter === level
                    ? "bg-white text-[#0B1A33] shadow-xs"
                    : "text-slate-600 hover:text-[#0B1A33]"
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        )}

        {filteredFindings.length === 0 ? (
          <div className="py-5 text-center text-xs text-slate-500 bg-[#F6F7F9] rounded-lg px-4">
            {audit.findings.length === 0
              ? "No material legal discrepancies detected across audited clauses."
              : `No ${severityFilter.toLowerCase()} findings in this audit.`}
          </div>
        ) : (
          <div className="divide-y divide-slate-200/80">
            {filteredFindings.map((finding) => {
              const sev = getSeverityMeta(finding.severity);
              const SevIcon = sev.icon;
              return (
                <div key={finding.id} className="py-4 first:pt-1 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <div className={`flex items-center gap-1.5 text-xs font-semibold ${sev.textClass}`}>
                      <SevIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{sev.label}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-medium text-slate-600">{finding.category}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectClause(finding.clauseId)}
                      className="text-[11px] font-mono text-[#0B2149] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Inspect {finding.clauseId}
                    </button>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-slate-700">
                    {finding.explanation}
                  </p>

                  {(finding.sourceExcerpt || finding.translatedExcerpt) && (
                    <div className="mt-2.5 space-y-1.5 text-xs bg-[#F6F7F9] p-3.5 rounded-lg border border-slate-200/70">
                      {finding.sourceExcerpt && (
                        <div>
                          <span className="text-[11px] font-medium text-slate-500">
                            Source:{" "}
                          </span>
                          <span className="font-serif text-slate-800">
                            "{finding.sourceExcerpt}"
                          </span>
                        </div>
                      )}
                      {finding.translatedExcerpt && (
                        <div>
                          <span className="text-[11px] font-medium text-slate-500">
                            Current:{" "}
                          </span>
                          <span className="font-serif text-slate-800">
                            "{finding.translatedExcerpt}"
                          </span>
                        </div>
                      )}
                      {finding.suggestedRevision && (
                        <div>
                          <span className="text-[11px] font-medium text-[#15803D]">
                            Suggested:{" "}
                          </span>
                          <span className="font-serif text-[#0B1A33]">
                            "{finding.suggestedRevision}"
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {finding.suggestedRevision && (
                    <div className="mt-2.5 flex justify-end">
                      {finding.applied ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#15803D]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Revision applied — click Re-Audit Changes
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onApplyFinding(finding)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B2149] bg-slate-100 hover:bg-slate-200/80 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Wand2 className="w-3 h-3" />
                          Apply Suggested Revision
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Blind Back-Translation Proof Drawer */}
      <div className="p-6">
        <button
          type="button"
          onClick={() => setShowBackTranslation((prev) => !prev)}
          className="w-full flex items-center justify-between text-left cursor-pointer group"
        >
          <div>
            <h3 className="font-serif text-base font-semibold text-[#0B1A33] group-hover:text-[#0B2149] transition-colors">
              Blind Back-Translation Verification
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Independent reverse translation produced without access to the original
            </p>
          </div>
          {showBackTranslation ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          )}
        </button>

        {showBackTranslation && (
          <div className="mt-4 p-4 bg-[#F6F7F9] border border-slate-200/80 rounded-lg text-sm font-serif leading-relaxed text-slate-800 whitespace-pre-wrap max-h-72 overflow-y-auto">
            {audit.backTranslatedText}
          </div>
        )}
      </div>
    </aside>
  );
};
