import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  OrderRecord,
  SupportCaseCategory,
  SupportCasePriority,
  SupportCaseRecord,
  SupportCaseStatus,
  UserAccount,
} from "../types";
import { LANGUAGES } from "../data/legalPresets";
import {
  createSupportCase,
  updateCustomerSupportCase,
} from "../services/firestoreService";
import { CrossBorderTrainScene, GLOBAL_RAIL_STATIONS } from "./CrossBorderTrainScene";

interface CustomerCasesViewProps {
  user: UserAccount;
  orders: OrderRecord[];
  cases: SupportCaseRecord[];
  loading: boolean;
  onRefresh: () => Promise<void>;
  onCaseCreated: (created: SupportCaseRecord) => void;
  onCaseUpdated: (updated: SupportCaseRecord) => void;
}

const CASE_CATEGORIES: SupportCaseCategory[] = [
  "Cross-Border Case",
  "Court Filing & Certification",
  "Translation Issue",
  "Accuracy Dispute",
  "Billing & Vault",
  "General Legal Assistance",
];

const PRIORITIES: SupportCasePriority[] = ["Standard", "Priority", "Urgent"];

const COUNTRY_OPTIONS = Array.from(
  new Set([
    ...GLOBAL_RAIL_STATIONS.map((s) => s.country),
    "Canada",
    "France",
    "Germany",
    "Other Jurisdiction",
  ])
);

function getStatusDisplay(status: SupportCaseStatus): { label: string; className: string } {
  switch (status) {
    case "open":
      return { label: "Open", className: "text-[#0B2149]" };
    case "in_review":
      return { label: "In Specialist Review", className: "text-[#2563EB]" };
    case "awaiting_customer":
      return { label: "Awaiting Your Reply", className: "text-[#B45309]" };
    case "resolved":
      return { label: "Resolved", className: "text-[#15803D]" };
    case "closed":
      return { label: "Closed", className: "text-slate-500" };
  }
}

export const CustomerCasesView: React.FC<CustomerCasesViewProps> = ({
  user,
  orders,
  cases,
  loading,
  onRefresh,
  onCaseCreated,
  onCaseUpdated,
}) => {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<SupportCaseCategory>("Cross-Border Case");
  const [priority, setPriority] = useState<SupportCasePriority>("Standard");
  const [originCountry, setOriginCountry] = useState("India");
  const [destinationCountry, setDestinationCountry] = useState("United Kingdom");
  const [sourceLang, setSourceLang] = useState("English");
  const [targetLang, setTargetLang] = useState("Hindi");
  const [relatedOrderId, setRelatedOrderId] = useState("");
  const [description, setDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  // List filter & follow-up state
  const [statusFilter, setStatusFilter] = useState<"all" | SupportCaseStatus>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [editingCaseId, setEditingCaseId] = useState<string | null>(null);
  const [followUpDraft, setFollowUpDraft] = useState("");
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  const filteredCases = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return cases.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.originCountry.toLowerCase().includes(q) ||
        c.destinationCountry.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
      );
    });
  }, [cases, statusFilter, searchTerm]);

  const handleSubmitCase = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormNotice(null);
    setSubmitting(true);
    try {
      const created = await createSupportCase({
        customer: user,
        title,
        category,
        priority,
        originCountry,
        destinationCountry,
        languagePair: `${sourceLang} -> ${targetLang}`,
        relatedOrderId,
        description,
      });
      onCaseCreated(created);
      setTitle("");
      setDescription("");
      setRelatedOrderId("");
      setPriority("Standard");
      setFormNotice(
        `Case ${created.id} logged successfully. Our legal translation specialists will review and reply directly here.`
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not submit your case. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveFollowUp = async (
    targetCase: SupportCaseRecord,
    nextStatus: "open" | "closed"
  ) => {
    setSavingFollowUp(true);
    setFormError(null);
    try {
      const nextFollowUp =
        editingCaseId === targetCase.id ? followUpDraft : targetCase.customerFollowUp;
      await updateCustomerSupportCase({
        supportCase: targetCase,
        customerFollowUp: nextFollowUp,
        priority: targetCase.priority,
        status: nextStatus,
        actorRole: user.role,
      });
      onCaseUpdated({
        ...targetCase,
        customerFollowUp: nextFollowUp,
        status: nextStatus,
      });
      setEditingCaseId(null);
      setFollowUpDraft("");
      setFormNotice(
        nextStatus === "closed"
          ? `Case ${targetCase.id} marked as closed.`
          : `Follow-up note saved to case ${targetCase.id}.`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not update case.");
    } finally {
      setSavingFollowUp(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Moving Cross-Border Express Banner synced to the Customer's Case Route */}
      <CrossBorderTrainScene
        variant="compact"
        originCountry={originCountry}
        destinationCountry={destinationCountry}
        onSelectStation={(station) => {
          if (station.country === originCountry) return;
          setDestinationCountry(station.country);
        }}
      />

      {formError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-xs text-[#B91C1C] flex items-center justify-between gap-3">
          <span>{formError}</span>
          <button
            type="button"
            onClick={() => setFormError(null)}
            className="text-red-700 hover:text-red-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {formNotice && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg text-xs text-[#15803D] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{formNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setFormNotice(null)}
            className="text-green-800 hover:text-green-950 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Submit New Issue / Legal Assistance Case */}
        <div className="xl:col-span-5 bg-white border border-slate-200/90 rounded-xl overflow-hidden">
          <div className="px-6 py-4 bg-[#0B2149] text-white">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-amber-300" />
              <h2 className="font-serif text-lg font-semibold">
                Add a Case or Assistance Issue
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-300">
              Share your cross-border filing need, translation question, or court certification issue for dedicated legal-desk assistance.
            </p>
          </div>

          <form onSubmit={handleSubmitCase} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Case or Issue Title
              </label>
              <input
                type="text"
                required
                minLength={3}
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Power of Attorney Apostille & Hindi-to-English Court Filing"
                className="w-full h-10 px-3 text-sm bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Assistance Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportCaseCategory)}
                  className="w-full h-10 px-3 text-xs bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                >
                  {CASE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Priority Level
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as SupportCasePriority)}
                  className="w-full h-10 px-3 text-xs bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Origin & Destination Countries (synced with moving train above) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Origin Country
                </label>
                <select
                  value={originCountry}
                  onChange={(e) => setOriginCountry(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                >
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Destination Country
                </label>
                <select
                  value={destinationCountry}
                  onChange={(e) => setDestinationCountry(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                >
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Source Language
                </label>
                <select
                  value={sourceLang}
                  onChange={(e) => setSourceLang(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.name}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Target Language
                </label>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.name}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {orders.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Link Existing Translation Order (Optional)
                </label>
                <select
                  value={relatedOrderId}
                  onChange={(e) => setRelatedOrderId(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                >
                  <option value="">No linked order</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.title} ({o.sourceLang} → {o.targetLang})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Case Details &amp; Assistance Needed
              </label>
              <textarea
                required
                minLength={10}
                maxLength={4000}
                rows={5}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your document, target court/embassy deadline, specific clauses or issues you need help with..."
                className="w-full p-3 text-sm bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149] resize-y"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {submitting ? "Submitting Case..." : "Submit Case for Assistance"}
            </button>

            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0B2149] shrink-0" />
              Private to your account &amp; authorized legal compliance officers.
            </p>
          </form>
        </div>

        {/* Right Column: Customer Submitted Cases Tracker */}
        <div className="xl:col-span-7 bg-white border border-slate-200/90 rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#0B1A33]">
                My Cases &amp; Issues ({cases.length})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Track specialist replies, add follow-up facts, or close resolved tickets.
              </p>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 self-start sm:self-auto cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>

          {/* Search & Status Filter Strip */}
          <div className="px-6 py-3.5 bg-[#F6F7F9] border-b border-slate-200/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-200/65 rounded-md overflow-x-auto">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "open", label: "Open" },
                  { id: "in_review", label: "In Review" },
                  { id: "resolved", label: "Resolved" },
                  { id: "closed", label: "Closed" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === tab.id
                      ? "bg-white text-[#0B2149] shadow-xs"
                      : "text-slate-600 hover:text-[#0B1A33]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search cases..."
                className="h-8 w-full sm:w-44 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-xs text-slate-500">
              Loading your submitted cases...
            </div>
          ) : filteredCases.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <p className="font-serif text-base font-medium text-[#0B1A33]">
                {cases.length === 0
                  ? "No cases submitted yet"
                  : "No cases match your current filter"}
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Use the form on the left to submit any translation question, cross-border court requirement, or billing/vault issue.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200/80">
              {filteredCases.map((item) => {
                const statusMeta = getStatusDisplay(item.status);
                const isEditing = editingCaseId === item.id;
                return (
                  <div key={item.id} className="p-6 space-y-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="font-serif text-base font-semibold text-[#0B1A33]">
                          {item.title}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                          <span className="font-medium text-[#0B2149]">
                            {item.originCountry} → {item.destinationCountry}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{item.languagePair}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              item.priority === "Urgent"
                                ? "font-semibold text-[#B91C1C]"
                                : item.priority === "Priority"
                                  ? "font-semibold text-[#B45309]"
                                  : "text-slate-600"
                            }
                          >
                            {item.priority} Priority
                          </span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className={`text-xs font-semibold ${statusMeta.className}`}>
                          {statusMeta.label}
                        </div>
                        <div className="font-mono text-[10.5px] text-slate-400 mt-0.5 tabular-nums">
                          {item.id}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-wrap">
                      {item.description}
                    </p>

                    {item.relatedOrderId && (
                      <div className="text-[11px] font-mono text-slate-500">
                        Linked Order: <span className="text-[#0B2149]">{item.relatedOrderId}</span>
                      </div>
                    )}

                    {item.customerFollowUp && (
                      <div className="p-3.5 bg-[#F6F7F9] border border-slate-200/80 rounded-lg text-xs">
                        <div className="text-[11px] font-semibold text-slate-600 mb-1">
                          Your Follow-Up Details
                        </div>
                        <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">
                          {item.customerFollowUp}
                        </p>
                      </div>
                    )}

                    {item.adminResponse ? (
                      <div className="p-4 bg-[#0B2149]/[0.04] border border-[#0B2149]/15 rounded-lg text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#0B2149]">
                            Legal Assistance Desk Response
                          </span>
                          {item.assignedSpecialist && (
                            <span className="text-[11px] text-slate-500">
                              Specialist: {item.assignedSpecialist}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-800 whitespace-pre-wrap leading-relaxed">
                          {item.adminResponse}
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        Awaiting specialist assignment &amp; response
                      </div>
                    )}

                    {/* Follow-up editor or actions */}
                    {isEditing ? (
                      <div className="pt-2 space-y-2.5">
                        <textarea
                          rows={3}
                          value={followUpDraft}
                          onChange={(e) => setFollowUpDraft(e.target.value)}
                          placeholder="Add additional case details, court reference number, or clarifications..."
                          className="w-full p-3 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0B2149]"
                        />
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCaseId(null);
                              setFollowUpDraft("");
                            }}
                            className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={savingFollowUp}
                            onClick={() => handleSaveFollowUp(item, "open")}
                            className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0B2149] rounded-md hover:bg-[#133266] disabled:opacity-50 cursor-pointer"
                          >
                            {savingFollowUp ? "Saving..." : "Save Follow-Up"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="pt-2 flex flex-wrap items-center gap-3 text-xs">
                        {item.status !== "closed" ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCaseId(item.id);
                                setFollowUpDraft(item.customerFollowUp || "");
                              }}
                              className="font-medium text-[#0B2149] hover:underline cursor-pointer"
                            >
                              {item.customerFollowUp ? "Edit Follow-Up Note" : "Add Follow-Up Note"}
                            </button>
                            <span className="text-slate-300" aria-hidden="true">·</span>
                            <button
                              type="button"
                              disabled={savingFollowUp}
                              onClick={() => handleSaveFollowUp(item, "closed")}
                              className="font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                            >
                              Mark Case Closed
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={savingFollowUp}
                            onClick={() => handleSaveFollowUp(item, "open")}
                            className="font-medium text-[#0B2149] hover:underline cursor-pointer"
                          >
                            Reopen Case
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
      </div>
    </div>
  );
};
