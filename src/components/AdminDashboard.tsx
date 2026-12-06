import React, { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  DollarSign,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type {
  AuditLogRecord,
  JobRecord,
  OrderRecord,
  PricingConfig,
  SupportCasePriority,
  SupportCaseRecord,
  SupportCaseStatus,
  TranslatorProfile,
  UserAccount,
} from "../types";
import {
  adminReassignJobToQueue,
  adminRespondSupportCase,
  adminVerifyTranslator,
  DEFAULT_PRICING_CONFIG,
  fetchAdminDashboardData,
  formatCurrency,
  grantAdminAccess,
  savePricingConfig,
} from "../services/firestoreService";

interface AdminDashboardProps {
  user: UserAccount;
  isSuperAdmin: boolean;
  pricing: PricingConfig;
  onPricingUpdated: (updated: PricingConfig) => void;
}

type AdminTab = "translators" | "cases" | "jobs" | "pricing" | "audit";

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  isSuperAdmin,
  pricing,
  onPricingUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>("translators");
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [translators, setTranslators] = useState<TranslatorProfile[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [supportCases, setSupportCases] = useState<SupportCaseRecord[]>([]);

  const [respondingCaseId, setRespondingCaseId] = useState<string | null>(null);
  const [caseStatusDraft, setCaseStatusDraft] = useState<SupportCaseStatus>("in_review");
  const [casePriorityDraft, setCasePriorityDraft] = useState<SupportCasePriority>("Standard");
  const [caseSpecialistDraft, setCaseSpecialistDraft] = useState("");
  const [caseResponseDraft, setCaseResponseDraft] = useState("");
  const [savingCaseReply, setSavingCaseReply] = useState(false);

  const [pricingDraft, setPricingDraft] = useState<PricingConfig>(pricing);
  const [savingPricing, setSavingPricing] = useState(false);
  const [logSearch, setLogSearch] = useState("");
  const [rejectingUid, setRejectingUid] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refreshAll = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchAdminDashboardData();
      setUsers(data.users);
      setTranslators(data.translators);
      setOrders(data.orders);
      setJobs(data.jobs);
      setAuditLogs(data.auditLogs);
      setSupportCases(data.supportCases);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load admin telemetry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  useEffect(() => {
    setPricingDraft(pricing);
  }, [pricing]);

  const handleTranslatorDecision = async (
    translatorUid: string,
    status: "APPROVED" | "REJECTED" | "SUSPENDED",
    reason = ""
  ) => {
    setErrorMsg(null);
    try {
      await adminVerifyTranslator({
        translatorUid,
        status,
        rejectionReason: reason,
        adminUid: user.uid,
        adminRole: isSuperAdmin ? "super_admin" : "admin",
      });
      setRejectingUid(null);
      setRejectReason("");
      setNotice(`Translator status updated to ${status}.`);
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Update failed.");
    }
  };

  const handleReassignJob = async (job: JobRecord) => {
    setErrorMsg(null);
    try {
      await adminReassignJobToQueue({
        job,
        adminUid: user.uid,
        adminRole: isSuperAdmin ? "super_admin" : "admin",
      });
      setNotice(`Lock released on job ${job.id}. Re-queued to eligible translators.`);
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Reassignment failed.");
    }
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPricing(true);
    setErrorMsg(null);
    try {
      const clean = {
        inrPerWord: Number(pricingDraft.inrPerWord),
        inrMinSnippet: Number(pricingDraft.inrMinSnippet),
        usdPerWord: Number(pricingDraft.usdPerWord),
        usdMinSnippet: Number(pricingDraft.usdMinSnippet),
        gbpRate: Number(pricingDraft.gbpRate),
        eurRate: Number(pricingDraft.eurRate),
        certifiedMultiplier: Number(pricingDraft.certifiedMultiplier),
        courtCertifiedMultiplier: Number(pricingDraft.courtCertifiedMultiplier),
        advocateMultiplier: Number(pricingDraft.advocateMultiplier),
        urgentMultiplier: Number(pricingDraft.urgentMultiplier),
        expressMultiplier: Number(pricingDraft.expressMultiplier),
        translatorPayoutInrPerWord: Number(pricingDraft.translatorPayoutInrPerWord),
        translatorPayoutUsdPerWord: Number(pricingDraft.translatorPayoutUsdPerWord),
      };
      await savePricingConfig(clean, user.uid, isSuperAdmin ? "super_admin" : "admin");
      onPricingUpdated(clean);
      setNotice("Dynamic pricing & payout rates updated live.");
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save pricing.");
    } finally {
      setSavingPricing(false);
    }
  };

  const handleSaveCaseResponse = async (targetCase: SupportCaseRecord) => {
    setSavingCaseReply(true);
    setErrorMsg(null);
    try {
      await adminRespondSupportCase({
        supportCase: targetCase,
        status: caseStatusDraft,
        priority: casePriorityDraft,
        assignedSpecialist: caseSpecialistDraft || user.name,
        adminResponse: caseResponseDraft,
        adminUid: user.uid,
        adminRole: isSuperAdmin ? "super_admin" : "admin",
      });
      setRespondingCaseId(null);
      setNotice(`Updated customer case ${targetCase.id} (${caseStatusDraft}).`);
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update customer case.");
    } finally {
      setSavingCaseReply(false);
    }
  };

  const handlePromoteAdmin = async (target: UserAccount, level: "admin" | "super_admin") => {
    if (!isSuperAdmin) return;
    setErrorMsg(null);
    try {
      await grantAdminAccess(target, level, user.uid);
      setNotice(`Granted ${level} privileges to ${target.email}.`);
      await refreshAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not grant role.");
    }
  };

  // KPI calculations
  const approvedTranslators = translators.filter((t) => t.verificationStatus === "APPROVED");
  const pendingTranslators = translators.filter(
    (t) => t.verificationStatus === "PENDING_VERIFICATION"
  );
  const suspendedCount =
    translators.filter((t) => t.verificationStatus === "SUSPENDED").length +
    users.filter((u) => u.status === "suspended").length;

  const revenueInr = orders
    .filter((o) => o.currency === "INR" && o.paymentStatus === "paid")
    .reduce((sum, o) => sum + o.phase1Amount + o.phase2Amount, 0);
  const revenueUsd = orders
    .filter((o) => o.currency !== "INR" && o.paymentStatus === "paid")
    .reduce((sum, o) => sum + o.phase1Amount + o.phase2Amount, 0);

  const openJobCount = jobs.filter((j) => j.status === "open").length;
  const activeJobCount = jobs.filter(
    (j) => j.status === "assigned" || j.status === "in_review"
  ).length;
  const completedJobCount = jobs.filter((j) => j.status === "completed").length;

  const totalTokensLogged = auditLogs.reduce((sum, l) => sum + (l.tokensUsed || 0), 0);

  const filteredLogs = auditLogs.filter((l) => {
    const q = logSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.action.toLowerCase().includes(q) ||
      l.summary.toLowerCase().includes(q) ||
      l.languagePair.toLowerCase().includes(q) ||
      l.actorRole.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            {isSuperAdmin ? "Super Admin Operations Console" : "Admin Operations Console"}
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Translator KYC verification, certification job monitoring &amp; failover, live pricing controls, and immutable compliance audit logs.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshAll}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Telemetry
        </button>
      </div>

      {notice && (
        <div className="p-3.5 bg-green-50 border border-green-200 rounded-md text-xs text-[#15803D] flex items-center justify-between">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-md text-xs text-[#B91C1C] flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Real-Time KPI Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">Registered Users</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {users.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {suspendedCount} suspended
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">Verified / Pending Linguists</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#0B2149] tabular-nums">
            {approvedTranslators.length} / {pendingTranslators.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {approvedTranslators.filter((t) => t.tier === "advocate").length} Adv ·{" "}
            {approvedTranslators.filter((t) => t.tier === "court_certified").length} Court
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">Verified Revenue</div>
          <div className="mt-1 font-mono text-xl font-semibold text-[#15803D] tabular-nums">
            ₹{revenueInr.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            Global: ${revenueUsd.toFixed(2)}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">Certification Jobs</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {openJobCount} / {activeJobCount} / {completedJobCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Open · Active · Done</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] text-slate-500">AI Token Volume</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {totalTokensLogged.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
            {orders.length} total orders
          </div>
        </div>
      </div>

      {/* Operational Navigation Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md overflow-x-auto w-fit max-w-full">
        {(
          [
            {
              id: "translators",
              label: `Translator Verification (${pendingTranslators.length} pending)`,
              icon: UserCheck,
            },
            {
              id: "cases",
              label: `Customer Cases (${supportCases.filter((c) => c.status !== "closed").length} open)`,
              icon: MessageSquare,
            },
            { id: "jobs", label: `Job & Escalation Monitor (${jobs.length})`, icon: Activity },
            { id: "pricing", label: "Dynamic Pricing Manager", icon: DollarSign },
            { id: "audit", label: `Immutable Audit Logs (${auditLogs.length})`, icon: ShieldCheck },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? "bg-white text-[#0B2149] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: TRANSLATOR VERIFICATION PANEL */}
      {activeTab === "translators" && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {translators.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              No translator applications submitted yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {translators.map((tr) => (
                <div key={tr.userId} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {tr.fullLegalName}
                      </span>
                      <span className="text-xs text-slate-500">({tr.email})</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span
                        className={`text-xs font-semibold ${
                          tr.verificationStatus === "APPROVED"
                            ? "text-[#15803D]"
                            : tr.verificationStatus === "PENDING_VERIFICATION"
                              ? "text-[#D97706]"
                              : "text-[#B91C1C]"
                        }`}
                      >
                        {tr.verificationStatus}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono">
                      <span>Tier: {tr.tier.replace("_", " ")}</span>
                      <span>·</span>
                      <span>Reg: {tr.registrationNumber}</span>
                      <span>·</span>
                      <span>Country: {tr.country}</span>
                      <span>·</span>
                      <span>KYC File: {tr.kycFileName}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Pairs: {tr.languagePairs.join(", ").replace(/->/g, "→")} · NDA Hash:{" "}
                      <span className="font-mono">{tr.ndaHash.slice(0, 18)}...</span>
                    </div>
                    {tr.portfolioSummary && (
                      <p className="text-xs text-slate-600 max-w-2xl">{tr.portfolioSummary}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {tr.verificationStatus !== "APPROVED" && (
                      <button
                        type="button"
                        onClick={() => handleTranslatorDecision(tr.userId, "APPROVED")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#15803D] rounded hover:bg-green-800 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve
                      </button>
                    )}
                    {tr.verificationStatus === "PENDING_VERIFICATION" && (
                      <button
                        type="button"
                        onClick={() => setRejectingUid(tr.userId)}
                        className="px-3 py-1.5 text-xs font-medium text-[#B91C1C] border border-red-200 rounded hover:bg-red-50 cursor-pointer"
                      >
                        Reject
                      </button>
                    )}
                    {tr.verificationStatus === "APPROVED" && (
                      <button
                        type="button"
                        onClick={() =>
                          handleTranslatorDecision(
                            tr.userId,
                            "SUSPENDED",
                            "Revoked by Admin compliance action."
                          )
                        }
                        className="px-3 py-1.5 text-xs font-medium text-[#B91C1C] border border-red-200 rounded hover:bg-red-50 cursor-pointer"
                      >
                        Suspend / Revoke
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {rejectingUid && (
            <div className="p-4 bg-red-50 border-t border-red-200 flex flex-col sm:flex-row items-center gap-3">
              <input
                type="text"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="Enter rejection reason for applicant..."
                className="flex-1 h-9 px-3 text-xs bg-white border border-red-200 rounded"
              />
              <button
                type="button"
                onClick={() =>
                  handleTranslatorDecision(
                    rejectingUid,
                    "REJECTED",
                    rejectReason || "KYC credentials could not be verified."
                  )
                }
                className="px-4 py-2 text-xs font-medium text-white bg-[#B91C1C] rounded cursor-pointer"
              >
                Confirm Rejection
              </button>
              <button
                type="button"
                onClick={() => setRejectingUid(null)}
                className="px-3 py-2 text-xs text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: JOB & ESCALATION MONITOR */}
      {activeTab === "jobs" && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {jobs.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              No certified human review jobs dispatched yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                    <th className="py-3 px-4">Job / Document</th>
                    <th className="py-3 px-4">Languages &amp; Tier</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Locked Translator</th>
                    <th className="py-3 px-4 text-right">Payout</th>
                    <th className="py-3 px-4 text-right">Override</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {jobs.map((job) => (
                    <tr key={job.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{job.documentTitle}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {job.id} · v{job.version}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {job.sourceLang} → {job.targetLang} ({job.requiredTier.replace("_", " ")})
                      </td>
                      <td className="py-3 px-4 capitalize font-medium whitespace-nowrap">
                        {job.status}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {job.assignedTranslatorName || "Unassigned (Open)"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {formatCurrency(job.payoutAmount, job.payoutCurrency)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {job.status !== "open" && job.status !== "completed" ? (
                          <button
                            type="button"
                            onClick={() => handleReassignJob(job)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#B45309] border border-amber-300 rounded hover:bg-amber-50 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Release Lock &amp; Re-Queue
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DYNAMIC PRICING & RATE MANAGER */}
      {activeTab === "pricing" && (
        <form
          onSubmit={handleSavePricing}
          className="bg-white border border-slate-200 rounded-lg p-6 space-y-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(
              [
                ["inrPerWord", "India Rate (₹ / word)"],
                ["inrMinSnippet", "India Micro-Snippet Min (₹)"],
                ["usdPerWord", "Global Rate ($ / word)"],
                ["usdMinSnippet", "Global Micro-Snippet Min ($)"],
                ["gbpRate", "USD → GBP FX Rate"],
                ["eurRate", "USD → EUR FX Rate"],
                ["certifiedMultiplier", "Tier 1 Certified Multiplier"],
                ["courtCertifiedMultiplier", "Tier 2 Court-Certified Multiplier"],
                ["advocateMultiplier", "Tier 3 Advocate Multiplier"],
                ["urgentMultiplier", "Urgent (12h) Multiplier"],
                ["expressMultiplier", "Express (4h) Multiplier"],
                ["translatorPayoutInrPerWord", "Translator Payout (₹ / word)"],
                ["translatorPayoutUsdPerWord", "Translator Payout ($ / word)"],
              ] as const
            ).map(([field, label]) => (
              <div key={field}>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {label}
                </label>
                <input
                  type="number"
                  step="any"
                  required
                  value={pricingDraft[field]}
                  onChange={(e) =>
                    setPricingDraft((prev) => ({
                      ...prev,
                      [field]: Number(e.target.value),
                    }))
                  }
                  className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                />
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setPricingDraft(DEFAULT_PRICING_CONFIG)}
              className="px-4 py-2 text-xs font-medium text-[#0B2149] border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Reset to Standard ₹0.70/word Default
            </button>
            <button
              type="submit"
              disabled={savingPricing}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0B2149] rounded-md hover:bg-[#133266] cursor-pointer disabled:opacity-50"
            >
              {savingPricing ? "Saving Live Rates..." : "Publish Dynamic Pricing Rates"}
            </button>
          </div>
        </form>
      )}

      {/* TAB 1B: CUSTOMER LEGAL CASES & ASSISTANCE TRIAGE */}
      {activeTab === "cases" && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {supportCases.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500">
              No customer assistance cases submitted yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {supportCases.map((item) => {
                const isEditing = respondingCaseId === item.id;
                return (
                  <div key={item.id} className="p-6 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {item.title}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                          <span className="font-medium text-slate-700">
                            {item.customerName} ({item.customerEmail})
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#0B2149]">
                            {item.originCountry} → {item.destinationCountry}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{item.languagePair}</span>
                        </div>
                      </div>
                      <div className="text-right text-xs">
                        <span className="font-semibold uppercase text-[#0B2149]">
                          {item.status.replace("_", " ")}
                        </span>
                        <div className="text-[11px] text-slate-500">{item.priority} Priority</div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                      {item.description}
                    </p>

                    {item.customerFollowUp && (
                      <div className="p-3 bg-slate-50 border border-slate-200 rounded text-xs text-slate-700">
                        <strong className="text-slate-900">Customer Follow-Up:</strong>{" "}
                        {item.customerFollowUp}
                      </div>
                    )}

                    {isEditing ? (
                      <div className="p-4 bg-[#F6F7F9] border border-slate-200 rounded-lg space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Case Status
                            </label>
                            <select
                              value={caseStatusDraft}
                              onChange={(e) =>
                                setCaseStatusDraft(e.target.value as SupportCaseStatus)
                              }
                              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded"
                            >
                              <option value="open">Open</option>
                              <option value="in_review">In Review</option>
                              <option value="awaiting_customer">Awaiting Customer</option>
                              <option value="resolved">Resolved</option>
                              <option value="closed">Closed</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Priority
                            </label>
                            <select
                              value={casePriorityDraft}
                              onChange={(e) =>
                                setCasePriorityDraft(e.target.value as SupportCasePriority)
                              }
                              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded"
                            >
                              <option value="Standard">Standard</option>
                              <option value="Priority">Priority</option>
                              <option value="Urgent">Urgent</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Assigned Specialist
                            </label>
                            <input
                              type="text"
                              value={caseSpecialistDraft}
                              onChange={(e) => setCaseSpecialistDraft(e.target.value)}
                              placeholder={user.name}
                              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-300 rounded"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 mb-1">
                            Official Response to Customer
                          </label>
                          <textarea
                            rows={3}
                            value={caseResponseDraft}
                            onChange={(e) => setCaseResponseDraft(e.target.value)}
                            placeholder="Write guidance, next steps, or certification confirmation..."
                            className="w-full p-2.5 text-xs bg-white border border-slate-300 rounded"
                          />
                        </div>

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setRespondingCaseId(null)}
                            className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={savingCaseReply}
                            onClick={() => handleSaveCaseResponse(item)}
                            className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0B2149] rounded hover:bg-[#133266] disabled:opacity-50 cursor-pointer"
                          >
                            {savingCaseReply ? "Publishing..." : "Publish Response"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        {item.adminResponse ? (
                          <p className="text-xs text-[#15803D] truncate max-w-xl">
                            Last response: "{item.adminResponse}"
                          </p>
                        ) : (
                          <span className="text-xs text-amber-700">No response sent yet</span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setRespondingCaseId(item.id);
                            setCaseStatusDraft(item.status);
                            setCasePriorityDraft(item.priority);
                            setCaseSpecialistDraft(item.assignedSpecialist || user.name);
                            setCaseResponseDraft(item.adminResponse || "");
                          }}
                          className="px-3.5 py-1.5 text-xs font-medium text-[#0B2149] border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                        >
                          {item.adminResponse ? "Update Response & Status" : "Respond to Case"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: IMMUTABLE AUDIT LOGS + SUPER ADMIN PROVISIONING */}
      {activeTab === "audit" && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="relative max-w-sm w-full">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Filter logs by action, language pair, or role..."
                  className="w-full h-8 pl-8 pr-3 text-xs bg-white border border-slate-200 rounded focus:outline-none focus:border-[#0B2149]"
                />
              </div>
              <span className="text-xs text-slate-500 font-mono">
                Append-only · Tamper-proof Firestore rules
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-medium text-slate-500">
                    <th className="py-2.5 px-4">Action</th>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">Language Pair</th>
                    <th className="py-2.5 px-4 text-right">AI Tokens</th>
                    <th className="py-2.5 px-4">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredLogs.map((log, i) => (
                    <tr key={log.id || i} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-[11px] text-[#0B2149] whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-4 capitalize text-slate-600 whitespace-nowrap">
                        {log.actorRole}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {log.languagePair || "—"}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {log.tokensUsed > 0 ? log.tokensUsed.toLocaleString() : "—"}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">{log.summary}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {isSuperAdmin && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Users className="w-4 h-4 text-[#0B2149]" />
                Super Admin User Role Provisioning
              </div>
              <div className="divide-y divide-slate-200">
                {users.map((u) => (
                  <div
                    key={u.uid}
                    className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
                  >
                    <div>
                      <span className="font-medium text-slate-900">{u.name}</span>
                      <span className="text-slate-500 ml-2">{u.email}</span>
                      <span className="ml-2 font-mono text-[#0B2149]">({u.role})</span>
                    </div>
                    {u.uid !== user.uid && u.role !== "super_admin" && (
                      <button
                        type="button"
                        onClick={() => handlePromoteAdmin(u, "admin")}
                        className="px-3 py-1 text-xs font-medium text-[#0B2149] border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                      >
                        Grant Admin Role
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
