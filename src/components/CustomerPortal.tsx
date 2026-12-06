import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  Clock,
  Copy,
  Download,
  FileCheck2,
  FileText,
  FileUp,
  Lock,
  MessageSquarePlus,
  Mic,
  Package,
  Printer,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type {
  AccuracyFinding,
  ActiveCertificationTier,
  CurrencyCode,
  GlossaryEntry,
  OrderRecord,
  PaymentGateway,
  PricingConfig,
  SupportCaseRecord,
  TranslationDocumentRecord,
  UrgencyTier,
  UserAccount,
} from "../types";
import {
  CERTIFICATION_TIERS,
  JURISDICTIONS,
  LANGUAGES,
  SAMPLE_LEGAL_DOCUMENTS,
  URGENCY_TIERS,
} from "../data/legalPresets";
import {
  calculatePhase1Price,
  calculatePhase2Price,
  createPhase1Order,
  fetchCustomerOrders,
  fetchCustomerSupportCases,
  formatCurrency,
  purgePhase1OrderFiles,
  unlockPhase1OrderPayment,
  updateUserPreferences,
  upgradeOrderToPhase2,
} from "../services/firestoreService";
import { AccuracyReportPanel } from "./AccuracyReportPanel";
import { LiveInterpreterView } from "./LiveInterpreterView";
import { GlossaryView } from "./GlossaryView";
import { PaymentModal } from "./PaymentModal";
import { GlobalLegalLogo } from "./GlobalLegalLogo";
import { CustomerCasesView } from "./CustomerCasesView";
import { formatAuthError } from "../firebase";

async function readJsonSafe(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(
      res.ok
        ? "Received an unexpected response from the translation server."
        : `Server returned status ${res.status}. Please retry in a moment.`
    );
  }
}

interface CustomerPortalProps {
  user: UserAccount;
  pricing: PricingConfig;
  glossary: GlossaryEntry[];
  initialTab?: CustomerTab;
  onUserUpdated: (updated: UserAccount) => void;
  onAddGlossary: (entry: Omit<GlossaryEntry, "id">) => void;
  onRemoveGlossary: (id: string) => void;
  onSwitchToTranslatorApply: () => void;
}

export type CustomerTab = "translate" | "cases" | "orders" | "live" | "glossary";

interface AttachedFile {
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64: string;
  compressedApplied: boolean;
}

function formatCountdown(targetMs: number, nowMs: number): string {
  const diff = Math.max(0, targetMs - nowMs);
  if (diff === 0) return "Expired — ready to purge";
  const hrs = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);
  return `${String(hrs).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`;
}

function splitPreviewThird(text: string): { visible: string; locked: string } {
  const trimmed = text.trim();
  if (trimmed.length < 60) return { visible: trimmed, locked: "" };
  const cut = Math.max(80, Math.floor(trimmed.length / 3));
  const nextSpace = trimmed.indexOf(" ", cut);
  const splitIdx = nextSpace > 0 ? nextSpace : cut;
  return {
    visible: trimmed.slice(0, splitIdx),
    locked: trimmed.slice(splitIdx),
  };
}

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  user,
  pricing,
  glossary,
  initialTab = "translate",
  onUserUpdated,
  onAddGlossary,
  onRemoveGlossary,
  onSwitchToTranslatorApply,
}) => {
  const [activeTab, setActiveTab] = useState<CustomerTab>(initialTab);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [supportCases, setSupportCases] = useState<SupportCaseRecord[]>([]);
  const [loadingCases, setLoadingCases] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Intake form state
  const [sourceText, setSourceText] = useState("");
  const [documentTitle, setDocumentTitle] = useState("");
  const [sourceLanguage, setSourceLanguage] = useState("Auto-Detect");
  const [targetLanguageCode, setTargetLanguageCode] = useState("hi");
  const [jurisdiction, setJurisdiction] = useState(JURISDICTIONS[0]);
  const [attachedFile, setAttachedFile] = useState<AttachedFile | null>(null);
  const [parsingFile, setParsingFile] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Translation & Audit working state
  const [isTranslating, setIsTranslating] = useState(false);
  const [processingStage, setProcessingStage] = useState(0);
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [activeTranslationDetail, setActiveTranslationDetail] =
    useState<TranslationDocumentRecord | null>(null);
  const [isReauditing, setIsReauditing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [outputViewMode, setOutputViewMode] = useState<"document" | "clauses" | "back">(
    "document"
  );

  // Phase 1 Checkout modal
  const [showPhase1Pay, setShowPhase1Pay] = useState(false);

  // Phase 2 Upgrade modal
  const [upgradeTargetOrder, setUpgradeTargetOrder] = useState<OrderRecord | null>(null);
  const [upgradeTier, setUpgradeTier] = useState<ActiveCertificationTier>("court_certified");
  const [upgradeUrgency, setUpgradeUrgency] = useState<UrgencyTier>("normal");
  const [showPhase2Pay, setShowPhase2Pay] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selectedTargetLang =
    LANGUAGES.find((l) => l.code === targetLanguageCode) ?? LANGUAGES[1];

  const loadOrders = async () => {
    setLoadingOrders(true);
    try {
      const list = await fetchCustomerOrders(user.uid);
      const now = Date.now();
      const expired = list.filter(
        (o) => o.phase === 1 && !o.purged && o.autoDeleteAtMs > 0 && o.autoDeleteAtMs <= now
      );

      if (expired.length > 0) {
        await Promise.all(
          expired.map((o) =>
            purgePhase1OrderFiles(o, user.uid, user.role).catch(() => {})
          )
        );
        const expiredIds = new Set(expired.map((o) => o.id));
        setOrders(
          list.map((o) =>
            expiredIds.has(o.id)
              ? {
                  ...o,
                  purged: true,
                  sourceText: "",
                  aiTranslatedText: "",
                  backTranslatedText: "",
                }
              : o
          )
        );
      } else {
        setOrders(list);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load orders.");
    } finally {
      setLoadingOrders(false);
    }
  };

  const loadSupportCases = async () => {
    setLoadingCases(true);
    try {
      const list = await fetchCustomerSupportCases(user.uid);
      setSupportCases(list);
    } catch {
      // Non-blocking on initial mount
    } finally {
      setLoadingCases(false);
    }
  };

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    loadOrders();
    loadSupportCases();
  }, [user.uid]);

  // 1-second timer for 24-hour auto-deletion countdowns & automatic purge when timer hits 0
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const expiredNow = orders.filter(
      (o) => o.phase === 1 && !o.purged && o.autoDeleteAtMs > 0 && o.autoDeleteAtMs <= nowMs
    );
    if (expiredNow.length === 0) return;

    const expiredIds = new Set(expiredNow.map((o) => o.id));
    setOrders((prev) =>
      prev.map((o) =>
        expiredIds.has(o.id)
          ? {
              ...o,
              purged: true,
              sourceText: "",
              aiTranslatedText: "",
              backTranslatedText: "",
            }
          : o
      )
    );
    expiredNow.forEach((o) => {
      void purgePhase1OrderFiles(o, user.uid, user.role).catch(() => {});
    });
  }, [nowMs, orders, user.uid, user.role]);

  const wordCount = sourceText.trim()
    ? sourceText.trim().split(/\s+/).filter(Boolean).length
    : 0;

  const liveEstimate = calculatePhase1Price(
    Math.max(1, wordCount),
    user.freeTrialWordsUsed,
    user.currency,
    pricing
  );

  const handleCurrencyChange = async (nextCurrency: CurrencyCode) => {
    const nextCountry = nextCurrency === "INR" ? "India" : "International";
    onUserUpdated({ ...user, currency: nextCurrency, country: nextCountry });
    await updateUserPreferences(user.uid, {
      currency: nextCurrency,
      country: nextCountry,
    });
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setParsingFile(true);

    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const raw = typeof reader.result === "string" ? reader.result : "";
          resolve(raw.includes(",") ? raw.split(",")[1] : raw);
        };
        reader.onerror = () => reject(new Error("Could not read file."));
        reader.readAsDataURL(file);
      });

      const res = await fetch("/api/parse-document", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileDataBase64: base64,
          fileMimeType: file.type || "application/octet-stream",
          fileName: file.name,
          reportedSizeBytes: file.size,
        }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok) {
        throw new Error(String(data.error || "File validation failed."));
      }

      setAttachedFile({
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        sizeBytes: Number(data.fileSizeBytes) || file.size,
        base64,
        compressedApplied: Boolean(data.compressedApplied),
      });
      if (typeof data.extractedText === "string" && data.extractedText) {
        setSourceText(data.extractedText);
      }
      if (!documentTitle.trim()) {
        setDocumentTitle(file.name.replace(/\.[^.]+$/, ""));
      }
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      setParsingFile(false);
    }
  };

  const handleLoadSample = (sampleId: string) => {
    const sample = SAMPLE_LEGAL_DOCUMENTS.find((s) => s.id === sampleId);
    if (!sample) return;
    setAttachedFile(null);
    setSourceText(sample.content);
    setDocumentTitle(sample.title.split("(")[0].trim());
    setSourceLanguage(sample.sourceLanguage);
    setTargetLanguageCode(sample.recommendedTargetCode);
    setJurisdiction(sample.jurisdiction);
    setErrorMsg(null);
  };

  const handleRunPhase1Translation = async () => {
    if (!sourceText.trim() && !attachedFile) {
      setErrorMsg("Paste legal text or upload a PDF/DOCX document first.");
      return;
    }

    setErrorMsg(null);
    setIsTranslating(true);
    setProcessingStage(1);

    const t1 = window.setTimeout(() => setProcessingStage(2), 3500);
    const t2 = window.setTimeout(() => setProcessingStage(3), 7000);

    try {
      const res = await fetch("/api/translate-and-audit", {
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
      const data = await readJsonSafe(res);
      if (!res.ok) {
        throw new Error(String(data.error || "Translation failed."));
      }

      const translatedRecord = data as unknown as TranslationDocumentRecord;
      const actualWords = Math.max(
        1,
        (translatedRecord.sourceText || sourceText).split(/\s+/).filter(Boolean).length
      );
      const priceCalc = calculatePhase1Price(
        actualWords,
        user.freeTrialWordsUsed,
        user.currency,
        pricing
      );

      const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const draftOrder: Omit<OrderRecord, "createdAt" | "updatedAt"> = {
        id: orderId,
        customerId: user.uid,
        customerName: user.name || user.email.split("@")[0] || "Customer",
        phase: 1,
        title: translatedRecord.title || documentTitle.trim() || "Legal Translation",
        documentType: translatedRecord.documentType || "Legal Instrument",
        originalFileName: attachedFile?.name || "",
        fileSizeBytes: attachedFile?.sizeBytes || (translatedRecord.sourceText || "").length,
        compressedApplied: Boolean(attachedFile?.compressedApplied),
        sourceLang: translatedRecord.sourceLanguage || "English",
        targetLang: translatedRecord.targetLanguage || selectedTargetLang.name,
        targetLangCode: translatedRecord.targetLanguageCode || selectedTargetLang.code,
        jurisdiction: translatedRecord.jurisdiction || jurisdiction,
        wordCount: actualWords,
        freeWordsApplied: priceCalc.freeWordsApplied,
        currency: user.currency,
        phase1Amount: priceCalc.amount,
        phase2Amount: 0,
        paymentStatus: priceCalc.isFreeTrial ? "free_trial" : "unpaid_preview",
        paymentGateway: "none",
        paymentReference: priceCalc.isFreeTrial ? "FREE_TRIAL_200W" : "",
        sourceText: translatedRecord.sourceText || sourceText.trim(),
        aiTranslatedText: translatedRecord.translatedText || "",
        backTranslatedText: translatedRecord.audit?.backTranslatedText || "",
        trueAccuracyScore: translatedRecord.audit?.trueAccuracyScore ?? 0,
        certificationReadiness:
          translatedRecord.audit?.certificationStatus || "Counsel Review Recommended",
        auditSummary: translatedRecord.audit?.overallSummary || "",
        dimensionScores: translatedRecord.audit?.dimensionScores ?? {
          obligationFidelity: 0,
          terminologyPrecision: 0,
          numericEntityIntegrity: 0,
          structuralAlignment: 0,
          backTranslationConvergence: 0,
        },
        clausesCount: translatedRecord.clauses?.length ?? 0,
        findingsCount: translatedRecord.audit?.findings?.length ?? 0,
        certificationTier: "none",
        urgencyTier: "normal",
        phase2Status: "none",
        assignedTranslatorId: "",
        assignedTranslatorName: "",
        certifiedText: "",
        dscSignatureHash: "",
        dscSignerName: "",
        dscRegistrationNumber: "",
        bsaCertificateText: "",
        autoDeleteAtMs: Date.now() + 24 * 60 * 60 * 1000,
        purged: false,
      };

      let savedOrder: OrderRecord = { ...draftOrder };
      try {
        savedOrder = await createPhase1Order(
          draftOrder,
          user.role,
          translatedRecord.tokensUsed ?? 0
        );

        const nextTrialUsed = Math.min(200, user.freeTrialWordsUsed + priceCalc.freeWordsApplied);
        const nextFreq = Array.from(
          new Set([savedOrder.targetLang, ...(user.frequentLanguages || [])])
        ).slice(0, 6);

        await updateUserPreferences(user.uid, {
          freeTrialWordsUsed: nextTrialUsed,
          frequentLanguages: nextFreq,
        });
        onUserUpdated({
          ...user,
          freeTrialWordsUsed: nextTrialUsed,
          frequentLanguages: nextFreq,
        });
      } catch (saveErr) {
        // Still display the finished translation & accuracy report so the user never loses work
        setErrorMsg(
          `Translation completed, but vault sync encountered an issue: ${formatAuthError(saveErr)}`
        );
      }

      setOutputViewMode("document");
      setActiveOrder(savedOrder);
      setActiveTranslationDetail(translatedRecord);
      setOrders((prev) => [savedOrder, ...prev]);
    } catch (err) {
      setErrorMsg(formatAuthError(err));
    } finally {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      setIsTranslating(false);
      setProcessingStage(0);
    }
  };

  const handleUnlockPhase1Success = async (
    gateway: PaymentGateway,
    paymentReference: string
  ) => {
    if (!activeOrder) return;
    await unlockPhase1OrderPayment(activeOrder, gateway, paymentReference, user.role);
    const updated: OrderRecord = {
      ...activeOrder,
      paymentStatus: "paid",
      paymentGateway: gateway,
      paymentReference,
    };
    setActiveOrder(updated);
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    setShowPhase1Pay(false);
  };

  const handlePhase2UpgradePaySuccess = async (
    gateway: PaymentGateway,
    paymentReference: string
  ) => {
    if (!upgradeTargetOrder) return;
    const calc = calculatePhase2Price(
      upgradeTargetOrder.wordCount,
      upgradeTier,
      upgradeUrgency,
      upgradeTargetOrder.currency,
      pricing
    );
    await upgradeOrderToPhase2({
      order: upgradeTargetOrder,
      certificationTier: upgradeTier,
      urgencyTier: upgradeUrgency,
      phase2Amount: calc.clientPrice,
      translatorPayout: calc.translatorPayout,
      deadlineHours: calc.deadlineHours,
      gateway,
      paymentReference,
      actorRole: user.role,
    });
    const updated: OrderRecord = {
      ...upgradeTargetOrder,
      phase: 2,
      phase2Amount: calc.clientPrice,
      paymentStatus: "paid",
      paymentGateway: gateway,
      paymentReference,
      certificationTier: upgradeTier,
      urgencyTier: upgradeUrgency,
      phase2Status: "open",
    };
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    if (activeOrder?.id === updated.id) {
      setActiveOrder(updated);
    }
    setShowPhase2Pay(false);
    setUpgradeTargetOrder(null);
    setActiveTab("orders");
  };

  const handlePurgeOrder = async (order: OrderRecord) => {
    await purgePhase1OrderFiles(order, user.uid, user.role);
    const updated: OrderRecord = {
      ...order,
      purged: true,
      sourceText: "",
      aiTranslatedText: "",
      backTranslatedText: "",
    };
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    if (activeOrder?.id === updated.id) {
      setActiveOrder(updated);
    }
  };

  const handleDownloadFormattedDoc = (order: OrderRecord, includeCertificate = false) => {
    const body = order.certifiedText || order.aiTranslatedText;
    const content = [
      `GLOBAL LEGAL TRANSLATIONS — ${order.phase === 2 && order.phase2Status === "delivered" ? "HUMAN-CERTIFIED LEGAL TRANSLATION" : "VERIFIED AUTOMATED LEGAL TRANSLATION"}`,
      `========================================================================`,
      `Order ID: ${order.id}`,
      `Document Title: ${order.title}`,
      `Language Pair: ${order.sourceLang} -> ${order.targetLang}`,
      `Jurisdiction: ${order.jurisdiction}`,
      `Word Count: ${order.wordCount}`,
      `Verified True Accuracy Score: ${order.trueAccuracyScore.toFixed(1)}% (${order.certificationReadiness})`,
      order.paymentReference ? `Payment Ref: ${order.paymentReference}` : "",
      ``,
      `TRANSLATED LEGAL TEXT`,
      `---------------------`,
      body,
      includeCertificate && order.bsaCertificateText
        ? `\n\n========================================================================\n${order.bsaCertificateText}`
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${order.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${order.phase === 2 && order.phase2Status === "delivered" ? "certified" : "translated"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApplyFinding = (finding: AccuracyFinding) => {
    if (!activeTranslationDetail || !activeOrder || !finding.suggestedRevision) return;
    const updatedText =
      finding.translatedExcerpt &&
      activeOrder.aiTranslatedText.includes(finding.translatedExcerpt)
        ? activeOrder.aiTranslatedText.replace(
            finding.translatedExcerpt,
            finding.suggestedRevision
          )
        : activeOrder.aiTranslatedText;

    setActiveOrder({ ...activeOrder, aiTranslatedText: updatedText });
    setActiveTranslationDetail({
      ...activeTranslationDetail,
      translatedText: updatedText,
      audit: {
        ...activeTranslationDetail.audit,
        findings: activeTranslationDetail.audit.findings.map((f) =>
          f.id === finding.id ? { ...f, applied: true } : f
        ),
      },
    });
  };

  const handleReaudit = async () => {
    if (!activeOrder || !activeTranslationDetail) return;
    setIsReauditing(true);
    try {
      const res = await fetch("/api/audit-existing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText: activeOrder.sourceText,
          translatedText: activeOrder.aiTranslatedText,
          sourceLanguage: activeOrder.sourceLang,
          targetLanguage: activeOrder.targetLang,
          jurisdiction: activeOrder.jurisdiction,
          clauses: activeTranslationDetail.clauses,
          glossary,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Re-audit failed.");
      setActiveTranslationDetail({
        ...activeTranslationDetail,
        audit: data.audit,
      });
      setActiveOrder({
        ...activeOrder,
        trueAccuracyScore: data.audit.trueAccuracyScore,
        certificationReadiness: data.audit.certificationStatus,
        dimensionScores: data.audit.dimensionScores,
        auditSummary: data.audit.overallSummary,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Re-audit failed.");
    } finally {
      setIsReauditing(false);
    }
  };

  const remainingFreeWords = Math.max(0, 200 - user.freeTrialWordsUsed);
  const isLockedPreview = activeOrder?.paymentStatus === "unpaid_preview";

  const upgradeCalc = upgradeTargetOrder
    ? calculatePhase2Price(
        upgradeTargetOrder.wordCount,
        upgradeTier,
        upgradeUrgency,
        upgradeTargetOrder.currency,
        pricing
      )
    : null;

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar inside Customer Portal */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-200/90">
        <div className="flex items-center gap-1 p-1 bg-slate-200/65 rounded-lg overflow-x-auto">
          {(
            [
              { id: "translate", label: "Legal Translator", icon: FileCheck2 },
              {
                id: "cases",
                label: `Cases & Assistance (${supportCases.length})`,
                icon: MessageSquarePlus,
              },
              { id: "orders", label: `My Orders & 24h Vault (${orders.length})`, icon: Package },
              { id: "live", label: "Live Interpreter", icon: Mic },
              { id: "glossary", label: `Legal Glossary (${glossary.length})`, icon: BookOpen },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === t.id
                    ? "bg-white text-[#0B2149] shadow-xs font-semibold"
                    : "text-slate-600 hover:text-[#0B1A33]"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 text-xs">
          <span className="text-slate-500 font-mono tabular-nums whitespace-nowrap">
            Free Trial: <strong className="text-[#0B2149]">{remainingFreeWords}/200</strong> words left
          </span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <select
            aria-label="Billing Currency"
            value={user.currency}
            onChange={(e) => handleCurrencyChange(e.target.value as CurrencyCode)}
            className="h-8 px-2.5 text-xs font-mono bg-white border border-slate-200 rounded-md text-[#0B1A33] focus:outline-none focus:border-[#0B2149]"
          >
            <option value="INR">India (INR ₹)</option>
            <option value="USD">Global (USD $)</option>
            <option value="GBP">UK (GBP £)</option>
            <option value="EUR">EU (EUR €)</option>
          </select>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-md text-xs text-[#B91C1C] flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-700 hover:text-red-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* TAB 1: PHASE 1 AUTOMATED AI TRANSLATOR */}
      {activeTab === "translate" && (
        <>
          {activeOrder ? (
            <div className="space-y-6">
              {/* Print Certification Header */}
              <div className="hidden print:block pb-5 border-b border-slate-300">
                <GlobalLegalLogo variant="certificate" />
              </div>

              {/* Order Status & Actions Strip */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white border border-slate-200/90 rounded-xl p-6">
                <div className="min-w-0">
                  <h2 className="font-serif text-2xl font-semibold text-[#0B1A33] truncate">
                    {activeOrder.title}
                  </h2>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                    <span className="font-medium text-[#0B2149]">
                      {activeOrder.sourceLang} → {activeOrder.targetLang}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{activeOrder.wordCount} words</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums font-medium text-[#15803D]">
                      True Accuracy: {activeOrder.trueAccuracyScore.toFixed(1)}%
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[#B45309]">
                      24h Auto-Delete: {formatCountdown(activeOrder.autoDeleteAtMs, nowMs)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 print:hidden">
                  {isLockedPreview ? (
                    <button
                      type="button"
                      onClick={() => setShowPhase1Pay(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#D97706] rounded-md hover:bg-[#B45309] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      Unlock Full Translation ({formatCurrency(activeOrder.phase1Amount, activeOrder.currency)})
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={async () => {
                          await navigator.clipboard.writeText(activeOrder.aiTranslatedText);
                          setCopied(true);
                          window.setTimeout(() => setCopied(false), 1800);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? "Copied" : "Copy"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadFormattedDoc(activeOrder, true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print PDF
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActiveOrder(null);
                      setActiveTranslationDetail(null);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#0B2149] rounded-md hover:bg-[#133266] cursor-pointer"
                  >
                    New Translation
                  </button>
                </div>
              </div>

              {/* 1-Click Human Certification Upsell Banner */}
              {activeOrder.phase === 1 && (
                <div className="bg-[#0B2149] text-white rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
                  <div className="flex items-start gap-3.5">
                    <Award className="w-5 h-5 text-amber-400 mt-0.5 shrink-0" />
                    <div>
                      <h3 className="font-serif text-base font-semibold">
                        Need Court-Admissible Certification? Upgrade to Human Review
                      </h3>
                      <p className="mt-1 text-xs text-slate-300 max-w-2xl leading-relaxed">
                        Dispatch this exact document to a verified Certified Translator, Court-Certified Linguist, or Bar Council Advocate with Class 3 DSC signing (IT Act §2(d)/2(t)) and a Section 63 BSA 2023 electronic evidence certificate.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUpgradeTargetOrder(activeOrder)}
                    className="px-5 py-2.5 text-xs font-semibold text-[#0B2149] bg-amber-400 hover:bg-amber-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Upgrade to Human Review
                  </button>
                </div>
              )}

              {/* Split Workspace: Translated Output (with 1/3 Preview Lock if Unpaid) + True Accuracy Report */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-7 bg-white border border-slate-200/90 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 bg-[#F6F7F9] border-b border-slate-200/80 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0B1A33]">
                      {isLockedPreview
                        ? "1/3 Unpaid Translation Preview (Remaining 2/3 Locked)"
                        : "Complete Verified Legal Translation"}
                    </span>
                    <span className="font-mono text-slate-500 tabular-nums">
                      {activeOrder.paymentStatus === "free_trial"
                        ? "200-Word Free Trial Applied"
                        : activeOrder.paymentStatus === "paid"
                          ? `Paid · ${activeOrder.paymentGateway.toUpperCase()}`
                          : "Preview Lock Active"}
                    </span>
                  </div>

                  <div className="p-6">
                    {activeOrder.purged ? (
                      <div className="py-12 text-center text-xs text-slate-500">
                        This document was permanently deleted under our 24-hour automatic customer data deletion policy.
                      </div>
                    ) : isLockedPreview ? (
                      (() => {
                        const { visible, locked } = splitPreviewThird(
                          activeOrder.aiTranslatedText
                        );
                        return (
                          <div className="space-y-4">
                            <div className="font-serif text-[15px] leading-7 text-slate-900 whitespace-pre-wrap">
                              {visible}
                            </div>
                            {locked && (
                              <div className="relative">
                                <div
                                  className="font-serif text-[15px] leading-7 text-slate-800 whitespace-pre-wrap blur-[5px] select-none pointer-events-none opacity-65 max-h-72 overflow-hidden"
                                  aria-hidden="true"
                                >
                                  {locked}
                                </div>
                                <div className="absolute inset-0 bg-gradient-to-b from-white/40 via-white/85 to-white flex flex-col items-center justify-center p-6 text-center">
                                  <Lock className="w-6 h-6 text-[#0B2149] mb-2" />
                                  <h3 className="text-sm font-semibold text-slate-900">
                                    Unlock Remaining Two-Thirds &amp; Full Formatted Download
                                  </h3>
                                  <p className="mt-1 text-xs text-slate-600 max-w-sm">
                                    Your document scored{" "}
                                    <strong className="font-mono">
                                      {activeOrder.trueAccuracyScore.toFixed(1)}%
                                    </strong>{" "}
                                    true legal accuracy. Complete instant payment to unlock all{" "}
                                    {activeOrder.wordCount} words immediately.
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() => setShowPhase1Pay(true)}
                                    className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors cursor-pointer"
                                  >
                                    Pay {formatCurrency(activeOrder.phase1Amount, activeOrder.currency)} to Unlock Now
                                    <ArrowRight className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()
                    ) : (
                      <div className="space-y-5">
                        {/* View Switcher for Unlocked Legal Output */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 print:hidden">
                          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                            <button
                              type="button"
                              onClick={() => setOutputViewMode("document")}
                              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                                outputViewMode === "document"
                                  ? "bg-white text-[#0B2149] shadow-xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              Formatted Translation
                            </button>
                            {activeTranslationDetail && activeTranslationDetail.clauses.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setOutputViewMode("clauses")}
                                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                                  outputViewMode === "clauses"
                                    ? "bg-white text-[#0B2149] shadow-xs"
                                    : "text-slate-600 hover:text-slate-900"
                                }`}
                              >
                                Side-by-Side Clauses ({activeTranslationDetail.clauses.length})
                              </button>
                            )}
                            {activeOrder.backTranslatedText && (
                              <button
                                type="button"
                                onClick={() => setOutputViewMode("back")}
                                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                                  outputViewMode === "back"
                                    ? "bg-white text-[#0B2149] shadow-xs"
                                    : "text-slate-600 hover:text-slate-900"
                                }`}
                              >
                                Blind Back-Translation
                              </button>
                            )}
                          </div>
                        </div>

                        {outputViewMode === "clauses" && activeTranslationDetail ? (
                          <div className="divide-y divide-slate-200 border border-slate-200 rounded-md overflow-hidden">
                            {activeTranslationDetail.clauses.map((clause) => {
                              const auditItem = activeTranslationDetail.audit.clauseAudits.find(
                                (ca) => ca.clauseId === clause.id
                              );
                              return (
                                <div key={clause.id} className="p-4 bg-white space-y-2.5">
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="font-semibold text-slate-900">
                                      {clause.heading}
                                    </span>
                                    {auditItem && (
                                      <span className="font-mono text-[#15803D] tabular-nums">
                                        {auditItem.accuracyScore.toFixed(1)}% · {auditItem.status}
                                      </span>
                                    )}
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
                                    <div className="p-3 bg-slate-50 rounded border border-slate-100">
                                      <div className="text-[11px] font-medium text-slate-500 mb-1">
                                        Source ({activeOrder.sourceLang})
                                      </div>
                                      <p className="font-serif text-[13.5px] leading-6 text-slate-700 whitespace-pre-wrap">
                                        {clause.sourceText}
                                      </p>
                                    </div>
                                    <div className="p-3 bg-white rounded border border-slate-200">
                                      <div className="text-[11px] font-medium text-[#0B2149] mb-1">
                                        Translation ({activeOrder.targetLang})
                                      </div>
                                      <p className="font-serif text-[13.5px] leading-6 text-slate-900 whitespace-pre-wrap">
                                        {clause.translatedText}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        ) : outputViewMode === "back" ? (
                          <div className="space-y-2">
                            <p className="text-xs text-slate-500">
                              Independent literal back-translation into {activeOrder.sourceLang}, produced blind to verify that no legal obligations shifted in meaning:
                            </p>
                            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md font-serif text-[15px] leading-7 text-slate-800 whitespace-pre-wrap">
                              {activeOrder.backTranslatedText}
                            </div>
                          </div>
                        ) : (
                          <div className="font-serif text-[15px] leading-7 text-slate-900 whitespace-pre-wrap">
                            {activeOrder.certifiedText || activeOrder.aiTranslatedText}
                          </div>
                        )}

                        {activeOrder.bsaCertificateText && (
                          <div className="pt-6 border-t border-slate-200">
                            <h3 className="text-xs font-semibold text-[#15803D] mb-2">
                              Attached Section 63 BSA (2023) &amp; Class 3 DSC Certificate
                            </h3>
                            <pre className="p-4 bg-slate-50 border border-slate-200 rounded text-xs font-mono whitespace-pre-wrap text-slate-800 leading-relaxed">
                              {activeOrder.bsaCertificateText}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right Column: Forensic True Accuracy Report */}
                <div className="xl:col-span-5">
                  <AccuracyReportPanel
                    audit={
                      activeTranslationDetail?.audit ?? {
                        trueAccuracyScore: activeOrder.trueAccuracyScore,
                        certificationStatus:
                          (activeOrder.certificationReadiness as
                            | "Certified Ready"
                            | "Counsel Review Recommended"
                            | "Revision Required") || "Counsel Review Recommended",
                        overallSummary: activeOrder.auditSummary,
                        backTranslatedText: isLockedPreview
                          ? "Complete payment to inspect full blind back-translation."
                          : activeOrder.backTranslatedText,
                        dimensionScores: activeOrder.dimensionScores,
                        clauseAudits: [],
                        findings: [],
                        auditedAt: new Date().toISOString(),
                      }
                    }
                    sourceLanguage={activeOrder.sourceLang}
                    targetLanguage={activeOrder.targetLang}
                    isReauditing={isReauditing}
                    hasPendingEdits={false}
                    onApplyFinding={handleApplyFinding}
                    onReaudit={handleReaudit}
                    onSelectClause={() => {}}
                  />
                </div>
              </div>
            </div>
          ) : (
            /* Intake Form */
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h1 className="font-serif text-2xl font-semibold text-[#0B1A33]">
                    Legal Document Translation Studio
                  </h1>
                  <p className="mt-1 text-xs text-slate-600">
                    Upload a PDF/DOCX or paste clauses below for immediate translation, blind back-translation accuracy auditing, and automatic 24-hour vault deletion.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-8 space-y-5">
                  {/* Language & Jurisdiction Controls */}
                  <div className="bg-white border border-slate-200/90 rounded-xl p-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Source Language
                        </label>
                        <select
                          value={sourceLanguage}
                          onChange={(e) => setSourceLanguage(e.target.value)}
                          className="w-full h-10 px-3 text-sm bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                        >
                          <option value="Auto-Detect">Auto-Detect</option>
                          {LANGUAGES.map((l) => (
                            <option key={l.code} value={l.name}>
                              {l.name} ({l.nativeName})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Target Language
                        </label>
                        <select
                          value={targetLanguageCode}
                          onChange={(e) => setTargetLanguageCode(e.target.value)}
                          className="w-full h-10 px-3 text-sm bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                        >
                          {LANGUAGES.map((l) => (
                            <option key={l.code} value={l.code}>
                              {l.name} ({l.nativeName})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Jurisdiction
                        </label>
                        <select
                          value={jurisdiction}
                          onChange={(e) => setJurisdiction(e.target.value)}
                          className="w-full h-10 px-3 text-sm bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                        >
                          {JURISDICTIONS.map((j) => (
                            <option key={j} value={j}>
                              {j}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1.5">
                          Document Title
                        </label>
                        <input
                          type="text"
                          value={documentTitle}
                          onChange={(e) => setDocumentTitle(e.target.value)}
                          placeholder="e.g. Board Resolution"
                          className="w-full h-10 px-3 text-sm bg-[#F6F7F9] focus:bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                        />
                      </div>
                    </div>

                    {/* Frequently Used Languages Quick-Picks */}
                    {user.frequentLanguages?.length > 0 && (
                      <div className="mt-3.5 pt-3.5 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>Recent targets:</span>
                        {user.frequentLanguages.map((langName) => {
                          const found = LANGUAGES.find((l) => l.name === langName);
                          if (!found) return null;
                          return (
                            <button
                              key={langName}
                              type="button"
                              onClick={() => setTargetLanguageCode(found.code)}
                              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                                targetLanguageCode === found.code
                                  ? "bg-[#0B2149] text-white font-medium"
                                  : "text-slate-700 bg-slate-100 hover:bg-slate-200/80"
                              }`}
                            >
                              {langName}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Processing or Drag-and-Drop File Upload + Legal Textarea */}
                  {isTranslating ? (
                    <div className="bg-white border border-slate-200/90 rounded-xl p-8">
                      <h2 className="font-serif text-xl font-semibold text-[#0B1A33]">
                        Automated Legal Translation &amp; Forensic Audit Running
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        Zero human access · Encrypted processing · Blind back-translation accuracy verification
                      </p>
                      <div className="mt-6 space-y-3">
                        {[
                          { s: 1, t: "01. Preserving legal clauses & translating document" },
                          { s: 2, t: "02. Running independent blind back-translation" },
                          { s: 3, t: "03. Computing 5-factor true accuracy score & saving to 24h vault" },
                        ].map((row) => (
                          <div
                            key={row.s}
                            className={`p-4 rounded-lg border text-xs flex items-center justify-between transition-colors ${
                              processingStage === row.s
                                ? "border-[#0B2149] bg-[#0B2149]/[0.03] font-medium text-[#0B1A33]"
                                : processingStage > row.s
                                  ? "border-slate-200 text-slate-700"
                                  : "border-slate-100 text-slate-400"
                            }`}
                          >
                            <span>{row.t}</span>
                            <span className="font-mono tabular-nums">
                              {processingStage > row.s
                                ? "Done"
                                : processingStage === row.s
                                  ? "Running..."
                                  : "Queued"}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragOver(true);
                      }}
                      onDragLeave={() => setIsDragOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragOver(false);
                        const dropped = e.dataTransfer.files?.[0];
                        if (dropped) void handleFileUpload(dropped);
                      }}
                      className={`bg-white border rounded-xl overflow-hidden transition-colors ${
                        isDragOver
                          ? "border-[#0B2149] ring-2 ring-[#0B2149]/15"
                          : "border-slate-200/90"
                      }`}
                    >
                      <div className="px-5 py-3.5 bg-[#F6F7F9] border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp"
                            onChange={(e) => handleFileUpload(e.target.files?.[0])}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={parsingFile}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B2149] bg-white border border-slate-300 rounded-md hover:border-[#0B2149] transition-colors cursor-pointer"
                          >
                            <FileUp className="w-3.5 h-3.5" />
                            {parsingFile ? "Verifying File..." : "Upload or Drop PDF / DOCX"}
                          </button>
                          <span className="text-xs text-slate-500">
                            Magic-byte verified · Auto-compression &gt; 500 MB
                          </span>
                        </div>

                        <span className="text-xs font-mono font-medium text-slate-600 tabular-nums">
                          {wordCount.toLocaleString()} words
                        </span>
                      </div>

                      {attachedFile && (
                        <div className="px-5 py-3 bg-[#0B2149]/[0.04] border-b border-slate-200/80 flex items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-2 min-w-0">
                            <FileText className="w-4 h-4 text-[#0B2149] shrink-0" />
                            <span className="font-medium text-[#0B1A33] truncate">
                              {attachedFile.name}
                            </span>
                            <span className="text-slate-500 font-mono tabular-nums">
                              ({(attachedFile.sizeBytes / 1024).toFixed(1)} KB
                              {attachedFile.compressedApplied ? " · Auto-compressed" : ""})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setAttachedFile(null)}
                            className="text-slate-500 hover:text-[#0B1A33] cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}

                      <div className="p-6">
                        <textarea
                          value={sourceText}
                          onChange={(e) => setSourceText(e.target.value)}
                          rows={13}
                          placeholder="Paste legal document clauses or drag and drop a PDF/DOCX contract here. Word count and transparent price calculate automatically..."
                          className="w-full font-serif text-[15.5px] leading-[1.8] text-[#0B1A33] placeholder:text-slate-400 focus:outline-none resize-y"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Column: Instant Price Estimator + Sample Legal Docs */}
                <div className="xl:col-span-4 space-y-5">
                  <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
                    <div className="px-6 py-4 bg-[#0B2149] text-white">
                      <h2 className="font-serif text-base font-semibold">
                        Instant Word-Count &amp; Price Estimate
                      </h2>
                      <p className="text-[11px] text-slate-300 mt-0.5 font-mono tabular-nums">
                        {user.currency === "INR"
                          ? `₹${pricing.inrPerWord.toFixed(2)}/word after 200 free words`
                          : `$${pricing.usdPerWord.toFixed(2)}/word USD base · Zero quotation wait`}
                      </p>
                    </div>
                    <div className="p-6">
                      <div className="space-y-3 text-xs">
                        <div className="flex justify-between">
                          <span className="text-slate-600">Parsed Word Count</span>
                          <span className="font-mono font-medium text-[#0B1A33] tabular-nums">
                            {wordCount.toLocaleString()} words
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">200-Word Free Trial Applied</span>
                          <span className="font-mono font-medium text-[#15803D] tabular-nums">
                            -{wordCount > 0 ? liveEstimate.freeWordsApplied : 0} words
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">Billable Words</span>
                          <span className="font-mono font-medium text-[#0B1A33] tabular-nums">
                            {wordCount > 0 ? liveEstimate.billableWords : 0} words
                          </span>
                        </div>
                        <div className="pt-4 mt-2 border-t border-slate-200 flex items-baseline justify-between">
                          <span className="text-sm font-semibold text-[#0B1A33]">
                            Translation Total
                          </span>
                          <span className="font-mono text-2xl font-semibold text-[#0B2149] tabular-nums">
                            {wordCount === 0
                              ? formatCurrency(0, user.currency)
                              : liveEstimate.isFreeTrial
                                ? "FREE"
                                : formatCurrency(liveEstimate.amount, user.currency)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={handleRunPhase1Translation}
                        disabled={isTranslating || (!sourceText.trim() && !attachedFile)}
                        className="mt-5 w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors disabled:opacity-45 cursor-pointer"
                      >
                        <span>
                          {liveEstimate.isFreeTrial && wordCount > 0
                            ? "Translate Free Now"
                            : "Translate & Preview 1/3"}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <p className="mt-3.5 text-[11px] text-slate-500 leading-relaxed">
                        Zero human involvement. Paid orders show a free 1/3 preview plus full True Accuracy score before Razorpay/Stripe checkout.
                      </p>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200/90 rounded-xl p-6">
                    <h2 className="font-serif text-base font-semibold text-[#0B1A33]">
                      Sample Legal Instruments
                    </h2>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Load a real contract clause to test accuracy auditing immediately
                    </p>
                    <div className="mt-4 divide-y divide-slate-200/80">
                      {SAMPLE_LEGAL_DOCUMENTS.map((sample) => (
                        <button
                          key={sample.id}
                          type="button"
                          onClick={() => handleLoadSample(sample.id)}
                          className="w-full py-3 first:pt-0 last:pb-0 text-left group flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div>
                            <div className="text-xs font-semibold text-[#0B1A33] group-hover:text-[#0B2149]">
                              {sample.title}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {sample.category}
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#0B2149] shrink-0 transition-colors" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200/90 rounded-xl p-6">
                    <h3 className="font-serif text-base font-semibold text-[#0B1A33]">
                      Are you a Sworn Translator or Advocate?
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                      Join our certified legal translator network to earn per-word payouts reviewing and certifying legal translations.
                    </p>
                    <button
                      type="button"
                      onClick={onSwitchToTranslatorApply}
                      className="mt-3.5 inline-flex items-center gap-1 text-xs font-semibold text-[#0B2149] hover:underline cursor-pointer"
                    >
                      Open Translator Portal
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 1B: CUSTOMER CASES & ASSISTANCE DESK */}
      {activeTab === "cases" && (
        <CustomerCasesView
          user={user}
          orders={orders}
          cases={supportCases}
          loading={loadingCases}
          onRefresh={loadSupportCases}
          onCaseCreated={(created) => setSupportCases((prev) => [created, ...prev])}
          onCaseUpdated={(updated) =>
            setSupportCases((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
          }
        />
      )}

      {/* TAB 2: MY ORDERS & 24-HOUR AUTO-DELETION VAULT */}
      {activeTab === "orders" && (
        <div className="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200/80 flex items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#0B1A33]">
                Saved Orders &amp; 24-Hour Auto-Delete Vault
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Automated translation files are saved temporarily and permanently auto-deleted after 24 hours. Certified human deliveries retain your Class 3 DSC and Section 63 BSA certificates.
              </p>
            </div>
            <button
              type="button"
              onClick={loadOrders}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
            >
              Refresh
            </button>
          </div>

          {loadingOrders ? (
            <div className="p-8 text-center text-xs text-slate-500">Loading your orders...</div>
          ) : orders.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-900">No legal translation orders yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Start with your 200-word free trial to see automated AI translation and true accuracy auditing in action.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("translate")}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] cursor-pointer"
              >
                Start First Translation
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-500">
                    <th className="py-3 px-4">Document &amp; Service</th>
                    <th className="py-3 px-4">Language Pair</th>
                    <th className="py-3 px-4 text-right">Accuracy</th>
                    <th className="py-3 px-4">Payment / Status</th>
                    <th className="py-3 px-4">24h Auto-Delete</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{order.title}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                          {order.phase === 2 ? "Certified Review" : "Automated AI"} · {order.wordCount} words
                          {order.certificationTier !== "none"
                            ? ` · ${order.certificationTier.replace("_", " ")}`
                            : ""}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-700">
                        {order.sourceLang} → {order.targetLang}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold tabular-nums text-[#15803D]">
                        {order.trueAccuracyScore.toFixed(1)}%
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {order.phase === 2 ? (
                          <span className="font-medium text-[#0B2149] capitalize">
                            Certified: {order.phase2Status.replace("_", " ")}
                          </span>
                        ) : order.paymentStatus === "free_trial" ? (
                          <span className="text-[#15803D] font-medium">Free Trial Unlocked</span>
                        ) : order.paymentStatus === "paid" ? (
                          <span className="text-[#15803D] font-medium">
                            Paid ({formatCurrency(order.phase1Amount, order.currency)})
                          </span>
                        ) : (
                          <span className="text-[#B45309] font-medium">
                            1/3 Preview Locked ({formatCurrency(order.phase1Amount, order.currency)})
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap font-mono tabular-nums text-slate-600">
                        {order.phase === 2 ? (
                          <span className="text-[#15803D]">Certified Archive</span>
                        ) : order.purged ? (
                          <span className="text-slate-400">Auto-Deleted</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <Clock className="w-3 h-3" />
                            {formatCountdown(order.autoDeleteAtMs, nowMs)}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveOrder(order);
                              setActiveTranslationDetail(null);
                              setActiveTab("translate");
                            }}
                            className="px-2.5 py-1 text-xs font-medium text-[#0B2149] hover:bg-slate-100 rounded cursor-pointer"
                          >
                            Inspect
                          </button>

                          {!order.purged && order.paymentStatus !== "unpaid_preview" && (
                            <button
                              type="button"
                              onClick={() =>
                                handleDownloadFormattedDoc(order, order.phase2Status === "delivered")
                              }
                              className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded hover:bg-slate-50 cursor-pointer"
                            >
                              {order.phase2Status === "delivered"
                                ? "Download Certified + BSA"
                                : "Download"}
                            </button>
                          )}

                          {order.phase === 1 && !order.purged && (
                            <button
                              type="button"
                              onClick={() => setUpgradeTargetOrder(order)}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-[#D97706] hover:bg-[#B45309] rounded cursor-pointer"
                            >
                              Upgrade to Certified
                            </button>
                          )}

                          {order.phase === 1 && !order.purged && (
                            <button
                              type="button"
                              onClick={() => handlePurgeOrder(order)}
                              className="p-1 text-slate-400 hover:text-[#B91C1C] cursor-pointer"
                              title="Delete customer file now"
                              aria-label="Delete customer file now"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: LIVE SPEECH-TO-SPEECH INTERPRETER */}
      {activeTab === "live" && (
        <LiveInterpreterView
          glossary={glossary}
          onOpenAuditedTranscript={async (rec) => {
            const orderId = `ord_live_${Date.now()}`;
            const saved = await createPhase1Order(
              {
                id: orderId,
                customerId: user.uid,
                customerName: user.name,
                phase: 1,
                title: rec.title,
                documentType: rec.documentType,
                originalFileName: "live-session.pcm",
                fileSizeBytes: rec.sourceText.length,
                compressedApplied: false,
                sourceLang: rec.sourceLanguage,
                targetLang: rec.targetLanguage,
                targetLangCode: rec.targetLanguageCode,
                jurisdiction: rec.jurisdiction,
                wordCount: Math.max(1, rec.sourceText.split(/\s+/).length),
                freeWordsApplied: 0,
                currency: user.currency,
                phase1Amount: 0,
                phase2Amount: 0,
                paymentStatus: "free_trial",
                paymentGateway: "none",
                paymentReference: "LIVE_SESSION_AUDIT",
                sourceText: rec.sourceText,
                aiTranslatedText: rec.translatedText,
                backTranslatedText: rec.audit.backTranslatedText,
                trueAccuracyScore: rec.audit.trueAccuracyScore,
                certificationReadiness: rec.audit.certificationStatus,
                auditSummary: rec.audit.overallSummary,
                dimensionScores: rec.audit.dimensionScores,
                clausesCount: rec.clauses.length,
                findingsCount: rec.audit.findings.length,
                certificationTier: "none",
                urgencyTier: "normal",
                phase2Status: "none",
                assignedTranslatorId: "",
                assignedTranslatorName: "",
                certifiedText: "",
                dscSignatureHash: "",
                dscSignerName: "",
                dscRegistrationNumber: "",
                bsaCertificateText: "",
                autoDeleteAtMs: Date.now() + 24 * 60 * 60 * 1000,
                purged: false,
              },
              user.role,
              0
            );
            setOrders((prev) => [saved, ...prev]);
            setActiveOrder(saved);
            setActiveTranslationDetail(rec);
            setActiveTab("translate");
          }}
        />
      )}

      {/* TAB 4: LEGAL GLOSSARY */}
      {activeTab === "glossary" && (
        <GlossaryView
          glossary={glossary}
          onAddEntry={onAddGlossary}
          onRemoveEntry={onRemoveGlossary}
        />
      )}

      {/* PHASE 1 UNLOCK PAYMENT MODAL */}
      {activeOrder && (
        <PaymentModal
          open={showPhase1Pay}
          orderId={activeOrder.id}
          title="Unlock Full Automated Legal Translation"
          subtitle="Instant full access + downloadable formatted translation & accuracy report"
          amount={activeOrder.phase1Amount}
          currency={activeOrder.currency}
          lineItems={[
            { label: "Document", value: activeOrder.title.slice(0, 32) },
            { label: "Total Word Count", value: `${activeOrder.wordCount} words` },
            {
              label: "Free Trial Deducted",
              value: `-${activeOrder.freeWordsApplied} words`,
            },
          ]}
          onClose={() => setShowPhase1Pay(false)}
          onPaymentSuccess={handleUnlockPhase1Success}
        />
      )}

      {/* HUMAN CERTIFICATION UPGRADE CONFIG MODAL */}
      {upgradeTargetOrder && !showPhase2Pay && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Upgrade to Certified Human Review
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {upgradeTargetOrder.title} · {upgradeTargetOrder.wordCount} words ·{" "}
                  {upgradeTargetOrder.sourceLang} → {upgradeTargetOrder.targetLang}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUpgradeTargetOrder(null)}
                className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Certification Tier Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-900 mb-2.5">
                  01. Select Legal Certification Tier
                </label>
                <div className="space-y-2.5">
                  {CERTIFICATION_TIERS.map((tier) => (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setUpgradeTier(tier.id)}
                      className={`w-full p-4 text-left rounded-md border transition-colors cursor-pointer ${
                        upgradeTier === tier.id
                          ? "border-[#0B2149] bg-[#0B2149]/5"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-900">
                          {tier.title}
                        </span>
                        <span className="text-xs font-mono text-[#0B2149]">
                          {tier.badge}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{tier.description}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Urgency Delivery Tier Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-900 mb-2.5">
                  02. Select Turnaround Urgency
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {URGENCY_TIERS.map((urg) => (
                    <button
                      key={urg.id}
                      type="button"
                      onClick={() => setUpgradeUrgency(urg.id)}
                      className={`p-3.5 text-left rounded-md border transition-colors cursor-pointer ${
                        upgradeUrgency === urg.id
                          ? "border-[#0B2149] bg-[#0B2149]/5"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="text-sm font-semibold text-slate-900">{urg.label}</div>
                      <div className="text-xs font-mono text-[#D97706] mt-0.5">
                        {urg.turnaround}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">{urg.description}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Upfront Price Summary */}
              {upgradeCalc && (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500">
                      Mandatory Advance Payment (Escrowed until Certified Delivery)
                    </div>
                    <div className="font-mono text-2xl font-semibold text-[#0B2149] tabular-nums mt-0.5">
                      {formatCurrency(upgradeCalc.clientPrice, upgradeTargetOrder.currency)}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" />
                      Includes Class 3 DSC (IT Act §2(d)/2(t)) &amp; Section 63 BSA 2023 Certificate
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPhase2Pay(true)}
                    className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0B2149] rounded-md hover:bg-[#133266] whitespace-nowrap cursor-pointer"
                  >
                    Proceed to Advance Payment →
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PHASE 2 ADVANCE PAYMENT MODAL */}
      {upgradeTargetOrder && upgradeCalc && (
        <PaymentModal
          open={showPhase2Pay}
          orderId={upgradeTargetOrder.id}
          title="Certified Human Review — Advance Payment"
          subtitle="Dispatches immediately to verified translators with atomic concurrency lock"
          amount={upgradeCalc.clientPrice}
          currency={upgradeTargetOrder.currency}
          lineItems={[
            { label: "Document", value: upgradeTargetOrder.title.slice(0, 32) },
            { label: "Certification Tier", value: upgradeTier.replace("_", " ") },
            { label: "Turnaround SLA", value: `${upgradeUrgency} (${upgradeCalc.deadlineHours}h)` },
          ]}
          onClose={() => setShowPhase2Pay(false)}
          onPaymentSuccess={handlePhase2UpgradePaySuccess}
        />
      )}
    </div>
  );
};
