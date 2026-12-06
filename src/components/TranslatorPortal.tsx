import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  FileSignature,
  Lock,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../firebase";
import type {
  ActiveCertificationTier,
  JobRecord,
  OrderRecord,
  PricingConfig,
  TranslatorProfile,
  UserAccount,
} from "../types";
import {
  BILATERAL_NDA_TEXT,
  CERTIFICATION_TIERS,
  LANGUAGES,
} from "../data/legalPresets";
import {
  claimJobAtomically,
  deliverCertifiedJob,
  fetchOrderById,
  formatCurrency,
  getTranslatorProfile,
  submitTranslatorApplication,
} from "../services/firestoreService";
import { GlobalLegalLogo } from "./GlobalLegalLogo";

interface TranslatorPortalProps {
  user: UserAccount;
  isAdmin: boolean;
  pricing: PricingConfig;
  initialTier?: ActiveCertificationTier;
  onGoToAdmin?: () => void;
}

const COMMON_PAIRS = [
  "English->Hindi",
  "Hindi->English",
  "English->Marathi",
  "English->Tamil",
  "English->Bengali",
  "English->Spanish",
  "Spanish->English",
  "English->French",
  "French->English",
  "English->German",
  "English->Arabic",
  "English->Mandarin Chinese",
];

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const TranslatorPortal: React.FC<TranslatorPortalProps> = ({
  user,
  isAdmin,
  pricing,
  initialTier = "court_certified",
  onGoToAdmin,
}) => {
  const [profile, setProfile] = useState<TranslatorProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  // Onboarding form state
  const [fullLegalName, setFullLegalName] = useState(user.name);
  const [country, setCountry] = useState(user.country || "India");
  const [tier, setTier] = useState<ActiveCertificationTier>(initialTier);

  useEffect(() => {
    if (!profile) {
      setTier(initialTier);
    }
  }, [initialTier, profile]);
  const [selectedPairs, setSelectedPairs] = useState<string[]>([
    "English->Hindi",
    "English->Spanish",
  ]);
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [kycFileName, setKycFileName] = useState("");
  const [portfolioSummary, setPortfolioSummary] = useState("");
  const [ndaAccepted, setNdaAccepted] = useState(false);
  const [ndaSignatureName, setNdaSignatureName] = useState("");
  const [submittingApp, setSubmittingApp] = useState(false);

  // Live Email OTP state
  const [otpSent, setOtpSent] = useState(false);
  const [otpPreviewCode, setOtpPreviewCode] = useState<string | null>(null);
  const [otpInput, setOtpInput] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);

  // Marketplace live jobs (for APPROVED translators)
  const [openJobs, setOpenJobs] = useState<JobRecord[]>([]);
  const [myJobs, setMyJobs] = useState<JobRecord[]>([]);
  const [claimingJobId, setClaimingJobId] = useState<string | null>(null);

  // Side-by-Side Certification Workspace state
  const [activeJob, setActiveJob] = useState<JobRecord | null>(null);
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [editedTranslation, setEditedTranslation] = useState("");
  const [recheckedAccuracy, setRecheckedAccuracy] = useState<number | null>(null);
  const [recheckStatus, setRecheckStatus] = useState<string>("Certified Ready");
  const [isRechecking, setIsRechecking] = useState(false);
  const [dscPreview, setDscPreview] = useState<{
    dscSignatureHash: string;
    bsaCertificateText: string;
  } | null>(null);
  const [isSigning, setIsSigning] = useState(false);
  const [isDelivering, setIsDelivering] = useState(false);

  const loadProfile = async () => {
    setLoadingProfile(true);
    try {
      const p = await getTranslatorProfile(user.uid);
      setProfile(p);
      if (p) {
        setFullLegalName(p.fullLegalName);
        setCountry(p.country);
        setTier(p.tier);
        setSelectedPairs(p.languagePairs);
        setRegistrationNumber(p.registrationNumber);
        setKycFileName(p.kycFileName);
        setPortfolioSummary(p.portfolioSummary);
        setOtpVerified(p.otpVerified);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load translator profile.");
    } finally {
      setLoadingProfile(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [user.uid]);

  // Live Firestore subscriptions strictly gated on APPROVED translator status
  useEffect(() => {
    if (!profile || profile.verificationStatus !== "APPROVED") return;

    const openQuery = query(
      collection(db, "jobs"),
      where("status", "==", "open"),
      limit(30)
    );
    const myQuery = query(
      collection(db, "jobs"),
      where("assignedTranslatorId", "==", user.uid),
      limit(30)
    );

    const unsubOpen = onSnapshot(
      openQuery,
      (snap) => {
        setOpenJobs(snap.docs.map((d) => d.data() as JobRecord));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, "jobs (open)");
      }
    );

    const unsubMy = onSnapshot(
      myQuery,
      (snap) => {
        setMyJobs(snap.docs.map((d) => d.data() as JobRecord));
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, "jobs (assigned)");
      }
    );

    return () => {
      unsubOpen();
      unsubMy();
    };
  }, [profile?.verificationStatus, user.uid]);

  const handleSendOtp = async () => {
    setErrorMsg(null);
    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send OTP.");
      setOtpSent(true);
      setOtpPreviewCode(data.previewOtp || null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not send verification code.");
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setErrorMsg(null);
    setOtpLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: user.email, code: otpInput }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid OTP code.");
      setOtpVerified(true);
      setOtpPreviewCode(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Verification failed.");
    } finally {
      setOtpLoading(false);
    }
  };

  const toggleLanguagePair = (pair: string) => {
    setSelectedPairs((prev) =>
      prev.includes(pair)
        ? prev.length > 1
          ? prev.filter((p) => p !== pair)
          : prev
        : [...prev, pair].slice(0, 12)
    );
  };

  const handleSubmitOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!otpVerified) {
      setErrorMsg("Complete live Email OTP verification before submitting your credentials.");
      return;
    }
    if (!registrationNumber.trim() || !kycFileName.trim()) {
      setErrorMsg("Enter your KYC registration number and attach your credential/resume filename.");
      return;
    }
    if (!ndaAccepted || ndaSignatureName.trim().toLowerCase() !== fullLegalName.trim().toLowerCase()) {
      setErrorMsg(
        "You must accept the Bilateral NDA and type your exact Full Legal Name as your electronic signature."
      );
      return;
    }

    setSubmittingApp(true);
    try {
      const ndaHash = await sha256Hex(
        `${user.uid}|${fullLegalName}|${registrationNumber}|${BILATERAL_NDA_TEXT}`
      );
      await submitTranslatorApplication({
        userId: user.uid,
        fullLegalName: fullLegalName.trim(),
        email: user.email,
        otpVerified: true,
        country: country.trim(),
        tier,
        languagePairs: selectedPairs,
        registrationNumber: registrationNumber.trim(),
        kycFileName: kycFileName.trim(),
        portfolioSummary: portfolioSummary.trim(),
        ndaAccepted: true,
        ndaHash,
        payoutRatePerWord:
          country.toLowerCase() === "india"
            ? pricing.translatorPayoutInrPerWord
            : pricing.translatorPayoutUsdPerWord,
      });
      await loadProfile();
      setStatusNotice(
        "Application and signed Bilateral NDA submitted. Status is now PENDING_VERIFICATION."
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not submit application.");
    } finally {
      setSubmittingApp(false);
    }
  };

  const handleClaimJob = async (job: JobRecord) => {
    if (!profile) return;
    setErrorMsg(null);
    setStatusNotice(null);
    setClaimingJobId(job.id);
    try {
      await claimJobAtomically(job.id, profile);
      setStatusNotice(
        `Atomic lock acquired on "${job.documentTitle}". Open it in Active Jobs to review and certify.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not claim job.");
    } finally {
      setClaimingJobId(null);
    }
  };

  const handleOpenWorkspace = async (job: JobRecord) => {
    setErrorMsg(null);
    setDscPreview(null);
    setRecheckedAccuracy(null);
    try {
      const order = await fetchOrderById(job.orderId);
      if (!order) {
        setErrorMsg("Associated order document could not be loaded.");
        return;
      }
      setActiveJob(job);
      setActiveOrder(order);
      setEditedTranslation(order.certifiedText || order.aiTranslatedText);
      setRecheckedAccuracy(order.trueAccuracyScore);
      setRecheckStatus(order.certificationReadiness || "Certified Ready");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Access denied to order record.");
    }
  };

  const handleRecheckAccuracy = async () => {
    if (!activeOrder) return;
    setIsRechecking(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/audit-existing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceText: activeOrder.sourceText,
          translatedText: editedTranslation,
          sourceLanguage: activeOrder.sourceLang,
          targetLanguage: activeOrder.targetLang,
          jurisdiction: activeOrder.jurisdiction,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Accuracy check failed.");
      setRecheckedAccuracy(data.audit.trueAccuracyScore);
      setRecheckStatus(data.audit.certificationStatus);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not verify accuracy.");
    } finally {
      setIsRechecking(false);
    }
  };

  const handleGenerateDscAndBsa = async () => {
    if (!activeOrder || !profile) return;
    setErrorMsg(null);
    setIsSigning(true);
    try {
      const res = await fetch("/api/certify/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: activeOrder.id,
          documentTitle: activeOrder.title,
          certifiedText: editedTranslation,
          signerName: profile.fullLegalName,
          tier: profile.tier,
          registrationNumber: profile.registrationNumber,
          sourceLang: activeOrder.sourceLang,
          targetLang: activeOrder.targetLang,
          jurisdiction: activeOrder.jurisdiction,
          trueAccuracyScore: recheckedAccuracy ?? activeOrder.trueAccuracyScore,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not sign certification.");
      setDscPreview({
        dscSignatureHash: data.dscSignatureHash,
        bsaCertificateText: data.bsaCertificateText,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Digital signing failed.");
    } finally {
      setIsSigning(false);
    }
  };

  const handleDeliverCertified = async () => {
    if (!activeJob || !profile || !dscPreview) return;
    setIsDelivering(true);
    setErrorMsg(null);
    try {
      await deliverCertifiedJob({
        job: activeJob,
        translator: profile,
        certifiedText: editedTranslation,
        dscSignatureHash: dscPreview.dscSignatureHash,
        bsaCertificateText: dscPreview.bsaCertificateText,
        trueAccuracyScore: recheckedAccuracy ?? activeOrder?.trueAccuracyScore ?? 98,
        certificationReadiness: "Certified Ready",
      });
      setStatusNotice(
        `Certified translation delivered! Payout of ${formatCurrency(activeJob.payoutAmount, activeJob.payoutCurrency)} credited to your ledger.`
      );
      setActiveJob(null);
      setActiveOrder(null);
      setDscPreview(null);
      await loadProfile();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Delivery failed.");
    } finally {
      setIsDelivering(false);
    }
  };

  if (loadingProfile) {
    return (
      <div className="p-12 text-center text-xs text-slate-500">
        Loading Translator Portal credentials...
      </div>
    );
  }

  // STATE A: ONBOARDING & RECRUITMENT FORM (Not yet applied or Rejected)
  if (!profile || profile.verificationStatus === "REJECTED") {
    const isIndia = country.toLowerCase() === "india";
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
            <div>
              <h1 className="text-xl font-semibold text-slate-900">
                Freelance Legal Translator Onboarding &amp; KYC Verification
              </h1>
              <p className="mt-1 text-xs text-slate-600">
                Join our certified legal translator network. Complete Email OTP verification, submit KYC credentials, and e-sign the Bilateral NDA.
              </p>
            </div>
            <GlobalLegalLogo variant="compact" />
          </div>

          {profile?.verificationStatus === "REJECTED" && (
            <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-md text-xs text-[#B91C1C]">
              <strong>Previous Application Rejected:</strong>{" "}
              {profile.rejectionReason || "Please update your KYC credentials and resubmit."}
            </div>
          )}

          {errorMsg && (
            <div className="mt-4 p-3.5 bg-red-50 border border-red-200 rounded-md text-xs text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmitOnboarding} className="mt-6 space-y-6">
            {/* Step 1: Identity & Live Email OTP */}
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-slate-900">
                01. Identity &amp; Live Email OTP Verification
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Full Legal Name (As on Bar / Court ID)
                  </label>
                  <input
                    type="text"
                    required
                    value={fullLegalName}
                    onChange={(e) => setFullLegalName(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Country / Jurisdiction
                  </label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                  >
                    <option value="India">India (Bar Council / Court Empaneled)</option>
                    <option value="United Kingdom">United Kingdom</option>
                    <option value="United States">United States</option>
                    <option value="Germany">Germany</option>
                    <option value="France">France</option>
                    <option value="United Arab Emirates">United Arab Emirates</option>
                    <option value="Singapore">Singapore</option>
                    <option value="Spain">Spain</option>
                  </select>
                </div>
              </div>

              {/* Email OTP Box */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-md">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs">
                    <Mail className="w-4 h-4 text-[#0B2149]" />
                    <span className="font-medium text-slate-900">{user.email}</span>
                    {otpVerified && (
                      <span className="inline-flex items-center gap-1 text-[#15803D] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Email OTP Verified
                      </span>
                    )}
                  </div>
                  {!otpVerified && (
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={otpLoading}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-[#0B2149] rounded hover:bg-[#133266] cursor-pointer disabled:opacity-50"
                    >
                      {otpSent ? "Resend 6-Digit OTP" : "Send Live Email OTP"}
                    </button>
                  )}
                </div>

                {otpSent && !otpVerified && (
                  <div className="mt-3 pt-3 border-t border-slate-200 space-y-2.5">
                    {otpPreviewCode && (
                      <p className="text-xs text-[#0B2149] font-mono bg-white p-2 rounded border border-slate-200">
                        Verification code issued (preview sandbox):{" "}
                        <strong>{otpPreviewCode}</strong>
                      </p>
                    )}
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value)}
                        placeholder="Enter 6-digit OTP"
                        className="h-9 px-3 text-sm font-mono tracking-widest bg-white border border-slate-200 rounded w-44 focus:outline-none focus:border-[#0B2149]"
                      />
                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        disabled={otpLoading || otpInput.length < 6}
                        className="h-9 px-4 text-xs font-medium text-white bg-[#15803D] rounded hover:bg-green-700 cursor-pointer disabled:opacity-45"
                      >
                        Verify Code
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Step 2: Certification Tier & Mandatory KYC */}
            <div className="space-y-4 pt-5 border-t border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                02. Certification Tier, Language Pairs &amp; Mandatory KYC
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {CERTIFICATION_TIERS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTier(t.id)}
                    className={`p-3.5 text-left rounded-md border transition-colors cursor-pointer ${
                      tier === t.id
                        ? "border-[#0B2149] bg-[#0B2149]/5"
                        : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-900">{t.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{t.badge}</div>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">
                  Verified Legal Language Pairs ({selectedPairs.length} selected)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {COMMON_PAIRS.map((pair) => {
                    const active = selectedPairs.includes(pair);
                    return (
                      <button
                        key={pair}
                        type="button"
                        onClick={() => toggleLanguagePair(pair)}
                        className={`px-2.5 py-1.5 text-xs rounded border transition-colors cursor-pointer ${
                          active
                            ? "bg-[#0B2149] text-white border-[#0B2149]"
                            : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {pair.replace("->", " → ")}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    {isIndia
                      ? "Bar Council Enrollment No. / Court Empanelment ID"
                      : "National ID / Sworn Translator Registration No."}
                  </label>
                  <input
                    type="text"
                    required
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    placeholder={isIndia ? "e.g. MAH/4821/2018 or DHC-EMP-902" : "e.g. SWORN-DE-77412"}
                    className="w-full h-10 px-3 text-sm font-mono bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Attach KYC Document &amp; Legal CV (PDF / DOCX)
                  </label>
                  <input
                    type="file"
                    accept=".pdf,.docx,.png,.jpg,.jpeg"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setKycFileName(f.name);
                    }}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-md file:border file:border-slate-200 file:text-xs file:font-medium file:bg-slate-50 file:text-slate-700 hover:file:bg-slate-100"
                  />
                  {kycFileName && (
                    <p className="mt-1 text-[11px] text-[#15803D] font-mono">
                      Attached: {kycFileName}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Legal Specialization &amp; Portfolio Summary
                </label>
                <textarea
                  rows={3}
                  value={portfolioSummary}
                  onChange={(e) => setPortfolioSummary(e.target.value)}
                  placeholder="Describe your court litigation, corporate M&A, or sworn translation credentials..."
                  className="w-full p-3 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                />
              </div>
            </div>

            {/* Step 3: Automated Bilateral NDA E-Signing */}
            <div className="space-y-4 pt-5 border-t border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                03. Automated Bilateral NDA &amp; Digital Signature Authority
              </h2>
              <pre className="p-4 bg-slate-50 border border-slate-200 rounded-md text-xs font-serif leading-relaxed text-slate-700 whitespace-pre-wrap max-h-48 overflow-y-auto">
                {BILATERAL_NDA_TEXT}
              </pre>

              <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ndaAccepted}
                  onChange={(e) => setNdaAccepted(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-[#0B2149]"
                />
                <span>
                  I accept the Global Legal Translations Bilateral NDA and Translator Terms &amp; Conditions, confirm my KYC credentials are authentic, and authorize Class 3 DSC &amp; Section 63 BSA cryptographic attestation.
                </span>
              </label>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Electronic Signature (Type exact Full Legal Name: &ldquo;{fullLegalName}&rdquo;)
                </label>
                <input
                  type="text"
                  required
                  value={ndaSignatureName}
                  onChange={(e) => setNdaSignatureName(e.target.value)}
                  placeholder={fullLegalName}
                  className="w-full h-10 px-3 text-sm font-serif italic bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#0B2149]"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
              <span className="text-xs text-slate-500">
                Accounts enter PENDING_VERIFICATION until Admin KYC review completes.
              </span>
              <button
                type="submit"
                disabled={submittingApp}
                className="px-5 py-2.5 text-sm font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submittingApp ? "Submitting KYC & NDA..." : "E-Sign NDA & Submit Application"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // STATE B: APPROVAL GATE (PENDING_VERIFICATION OR SUSPENDED)
  if (profile.verificationStatus !== "APPROVED") {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-lg p-8 text-center">
        {profile.verificationStatus === "SUSPENDED" ? (
          <ShieldAlert className="w-10 h-10 text-[#B91C1C] mx-auto" />
        ) : (
          <Clock className="w-10 h-10 text-[#D97706] mx-auto" />
        )}
        <h1 className="mt-4 text-xl font-semibold text-slate-900">
          {profile.verificationStatus === "SUSPENDED"
            ? "Translator Access Suspended"
            : "KYC Verification Pending Admin Approval"}
        </h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          {profile.verificationStatus === "SUSPENDED"
            ? `Your translator privileges have been suspended by an administrator. ${profile.rejectionReason}`
            : "Your Bilateral NDA e-signature and legal credentials have been recorded. Per strict RBAC isolation, open marketplace jobs remain locked until an Admin verifies your registration number."}
        </p>

        <div className="mt-6 p-4 bg-slate-50 border border-slate-200 rounded-md text-left text-xs space-y-1.5 font-mono">
          <div>Applicant: {profile.fullLegalName}</div>
          <div>Tier: {profile.tier.replace("_", " ")}</div>
          <div>Credential No.: {profile.registrationNumber}</div>
          <div>Status: {profile.verificationStatus}</div>
          <div className="truncate">NDA SHA-256: {profile.ndaHash}</div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={loadProfile}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Check Approval Status
          </button>
          {isAdmin && onGoToAdmin && (
            <button
              type="button"
              onClick={onGoToAdmin}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] cursor-pointer"
            >
              Approve in Admin Console →
            </button>
          )}
        </div>
      </div>
    );
  }

  // STATE C: SIDE-BY-SIDE CERTIFICATION WORKSPACE (When editing a claimed job)
  if (activeJob && activeOrder) {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              MTPE Certification Workspace — {activeOrder.title}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span>{activeOrder.sourceLang} → {activeOrder.targetLang}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{activeOrder.wordCount} words</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[#15803D]">
                Payout: {formatCurrency(activeJob.payoutAmount, activeJob.payoutCurrency)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-amber-700">
                Deadline: {new Date(activeJob.deadlineAtMs).toLocaleString()}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRecheckAccuracy}
              disabled={isRechecking}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRechecking ? "animate-spin" : ""}`} />
              {isRechecking
                ? "Re-Auditing..."
                : `Verify Accuracy (${(recheckedAccuracy ?? activeOrder.trueAccuracyScore).toFixed(1)}%)`}
            </button>
            <button
              type="button"
              onClick={handleGenerateDscAndBsa}
              disabled={isSigning}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#2563EB] rounded-md hover:bg-blue-700 cursor-pointer"
            >
              <FileSignature className="w-3.5 h-3.5" />
              {isSigning ? "Generating DSC + BSA §63..." : "Sign Class 3 DSC & BSA §63"}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveJob(null);
                setActiveOrder(null);
                setDscPreview(null);
              }}
              className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Back to Queue
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-4 bg-red-50 border border-red-200 rounded-md text-xs text-[#B91C1C]">
            {errorMsg}
          </div>
        )}

        {/* Side-by-Side Split Editor */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-900">
              Original Client Legal Document ({activeOrder.sourceLang})
            </div>
            <div className="p-5 font-serif text-[15px] leading-7 text-slate-800 whitespace-pre-wrap max-h-[520px] overflow-y-auto">
              {activeOrder.sourceText}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900">
                AI Translation Draft → Certified Legal Editor ({activeOrder.targetLang})
              </span>
              <span className="font-mono text-[#15803D] tabular-nums">
                {recheckStatus} · {(recheckedAccuracy ?? activeOrder.trueAccuracyScore).toFixed(1)}%
              </span>
            </div>
            <div className="p-5">
              <textarea
                value={editedTranslation}
                onChange={(e) => setEditedTranslation(e.target.value)}
                rows={19}
                className="w-full font-serif text-[15px] leading-7 text-slate-900 focus:outline-none resize-y"
              />
            </div>
          </div>
        </div>

        {/* Cryptographic Class 3 DSC + Section 63 BSA 2023 Preview & Final Delivery */}
        {dscPreview && (
          <div className="bg-white border border-[#15803D] rounded-lg p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[#15803D]">
                  <ShieldCheck className="w-4 h-4" />
                  Class 3 DSC (IT Act §2(d)/2(t)) &amp; Section 63 BSA (2023) Certificate Ready
                </div>
                <p className="text-xs font-mono text-slate-600 mt-1">
                  DSC Token: {dscPreview.dscSignatureHash} · Credential: {profile.registrationNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={handleDeliverCertified}
                disabled={isDelivering}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#15803D] hover:bg-green-800 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                {isDelivering
                  ? "Delivering & Crediting Payout..."
                  : `Certify, Deliver & Credit ${formatCurrency(activeJob.payoutAmount, activeJob.payoutCurrency)}`}
              </button>
            </div>
            <pre className="p-4 bg-slate-50 border border-slate-200 rounded text-xs font-mono text-slate-800 whitespace-pre-wrap max-h-64 overflow-y-auto">
              {dscPreview.bsaCertificateText}
            </pre>
          </div>
        )}
      </div>
    );
  }

  // STATE D: VERIFIED TRANSLATOR MARKETPLACE DASHBOARD
  const activeMyJobs = myJobs.filter((j) => j.status !== "completed");
  const completedMyJobs = myJobs.filter((j) => j.status === "completed");

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Freelance Legal Translator Portal
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="text-[#15803D] font-medium">Verified {profile.tier.replace("_", " ")}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{profile.registrationNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{profile.languagePairs.join(", ").replace(/->/g, "→")}</span>
          </div>
        </div>
      </div>

      {statusNotice && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-md text-xs text-[#15803D] flex items-center justify-between gap-3">
          <span>{statusNotice}</span>
          <button type="button" onClick={() => setStatusNotice(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-md text-xs text-[#B91C1C] flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs text-slate-500">Available Open Jobs</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#0B2149] tabular-nums">
            {openJobs.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs text-slate-500">Active Locked Jobs</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#D97706] tabular-nums">
            {activeMyJobs.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs text-slate-500">Completed Certifications</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {profile.completedJobsCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs text-slate-500">Earnings Ledger</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(
              profile.earningsBalance,
              profile.country.toLowerCase() === "india" ? "INR" : "USD"
            )}
          </div>
        </div>
      </div>

      {/* Active Locked Jobs */}
      {activeMyJobs.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Your Active Locked Jobs ({activeMyJobs.length})
            </h2>
            <span className="text-xs text-slate-500">
              Auto-reassignment triggers if SLA deadline expires
            </span>
          </div>
          <div className="divide-y divide-slate-200">
            {activeMyJobs.map((job) => (
              <div
                key={job.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="text-sm font-semibold text-slate-900">{job.documentTitle}</div>
                  <div className="mt-1 text-xs text-slate-500 flex flex-wrap items-center gap-2 font-mono tabular-nums">
                    <span>{job.sourceLang} → {job.targetLang}</span>
                    <span aria-hidden="true">·</span>
                    <span>{job.wordCount} words</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#15803D] font-semibold">
                      Payout: {formatCurrency(job.payoutAmount, job.payoutCurrency)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-700">
                      Due: {new Date(job.deadlineAtMs).toLocaleString()}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenWorkspace(job)}
                  className="px-4 py-2 text-xs font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] whitespace-nowrap cursor-pointer"
                >
                  Open Side-by-Side Editor →
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Open Marketplace Queue (Atomic Locking) */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Open Legal Certification Queue
          </h2>
          <span className="text-xs text-slate-500 inline-flex items-center gap-1">
            <Lock className="w-3 h-3" /> Atomic transaction lock prevents double-claiming
          </span>
        </div>

        {openJobs.length === 0 ? (
          <div className="py-12 px-6 text-center text-xs text-slate-500">
            No open certification jobs in the queue right now. When a customer requests certified human review, it appears here in real time.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-medium text-slate-500">
                  <th className="py-3 px-4">Document &amp; Jurisdiction</th>
                  <th className="py-3 px-4">Languages</th>
                  <th className="py-3 px-4">Required Tier</th>
                  <th className="py-3 px-4">Urgency</th>
                  <th className="py-3 px-4 text-right">Words</th>
                  <th className="py-3 px-4 text-right">Your Payout</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {openJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">{job.documentTitle}</div>
                      <div className="text-[11px] text-slate-500">{job.jurisdiction}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {job.sourceLang} → {job.targetLang}
                    </td>
                    <td className="py-3.5 px-4 capitalize whitespace-nowrap">
                      {job.requiredTier.replace("_", " ")}
                    </td>
                    <td className="py-3.5 px-4 capitalize whitespace-nowrap text-amber-700 font-medium">
                      {job.urgencyTier}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums">
                      {job.wordCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-[#15803D] tabular-nums">
                      {formatCurrency(job.payoutAmount, job.payoutCurrency)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleClaimJob(job)}
                        disabled={claimingJobId === job.id}
                        className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#0B2149] rounded hover:bg-[#133266] transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {claimingJobId === job.id ? "Locking..." : "Accept Job"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Completed History */}
      {completedMyJobs.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 text-sm font-semibold text-slate-900">
            Completed &amp; Paid Certifications ({completedMyJobs.length})
          </div>
          <div className="divide-y divide-slate-200">
            {completedMyJobs.map((job) => (
              <div
                key={job.id}
                className="px-5 py-3 flex items-center justify-between gap-4 text-xs"
              >
                <div>
                  <span className="font-medium text-slate-900">{job.documentTitle}</span>
                  <span className="text-slate-500 ml-2">
                    {job.sourceLang} → {job.targetLang} · {job.wordCount} words
                  </span>
                </div>
                <span className="font-mono font-semibold text-[#15803D] tabular-nums">
                  +{formatCurrency(job.payoutAmount, job.payoutCurrency)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
