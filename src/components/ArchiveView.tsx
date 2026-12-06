import React, { useState } from "react";
import { ArrowUpRight, Search, Trash2 } from "lucide-react";
import type { CertificationStatus, TranslationDocumentRecord } from "../types";

interface ArchiveViewProps {
  records: TranslationDocumentRecord[];
  onOpenRecord: (record: TranslationDocumentRecord) => void;
  onDeleteRecord: (id: string) => void;
  onStartNew: () => void;
}

export const ArchiveView: React.FC<ArchiveViewProps> = ({
  records,
  onOpenRecord,
  onDeleteRecord,
  onStartNew,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | CertificationStatus>("All");

  const filtered = records.filter((rec) => {
    const matchesStatus =
      statusFilter === "All" || rec.audit.certificationStatus === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      rec.title.toLowerCase().includes(q) ||
      rec.documentType.toLowerCase().includes(q) ||
      rec.targetLanguage.toLowerCase().includes(q) ||
      rec.jurisdiction.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Verification Archive
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Completed legal translations and audited live transcripts with persisted true accuracy scores.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartNew}
          className="px-4 py-2 text-sm font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Translate New Document
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative max-w-sm w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, language, or jurisdiction..."
            className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B2149]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md overflow-x-auto">
          {(
            [
              "All",
              "Certified Ready",
              "Counsel Review Recommended",
              "Revision Required",
            ] as const
          ).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === status
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* High-Density Data Grid */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-16 px-6 text-center">
            <p className="text-sm font-medium text-slate-900">
              {records.length === 0
                ? "No verified translations archived yet"
                : "No records match your current filter"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {records.length === 0
                ? "Every document you translate and verify is saved automatically to this archive."
                : "Try clearing the search term or switching the certification filter."}
            </p>
            {records.length === 0 && (
              <button
                type="button"
                onClick={onStartNew}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors cursor-pointer"
              >
                Translate First Document
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-4">Document</th>
                  <th className="py-3 px-4">Languages</th>
                  <th className="py-3 px-4">Certification Status</th>
                  <th className="py-3 px-4 text-right">True Accuracy</th>
                  <th className="py-3 px-4 text-right">Findings</th>
                  <th className="py-3 px-4 text-right">Audited</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((rec) => {
                  const score = rec.audit.trueAccuracyScore;
                  const scoreColor =
                    score >= 94
                      ? "text-[#15803D]"
                      : score >= 85
                        ? "text-[#B45309]"
                        : "text-[#B91C1C]";
                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onOpenRecord(rec)}
                          className="text-left group cursor-pointer"
                        >
                          <div className="font-medium text-slate-900 group-hover:text-[#0B2149] transition-colors">
                            {rec.title}
                          </div>
                          <div className="text-xs text-slate-500">
                            {rec.documentType} · {rec.jurisdiction}
                          </div>
                        </button>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {rec.sourceLanguage} → {rec.targetLanguage}
                      </td>
                      <td className={`py-3 px-4 text-xs font-medium whitespace-nowrap ${scoreColor}`}>
                        {rec.audit.certificationStatus}
                      </td>
                      <td className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${scoreColor}`}>
                        {score.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {rec.audit.findings.length}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {new Date(rec.audit.auditedAt).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenRecord(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#0B2149] hover:bg-slate-100 rounded transition-colors cursor-pointer"
                          >
                            Open
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRecord(rec.id)}
                            className="p-1 text-slate-400 hover:text-[#B91C1C] transition-colors cursor-pointer"
                            aria-label={`Delete ${rec.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
