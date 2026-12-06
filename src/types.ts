export type SeverityLevel = "Critical" | "Moderate" | "Minor";
export type ClauseStatus = "Verified" | "Minor Variance" | "Needs Review";
export type CertificationStatus =
  | "Certified Ready"
  | "Counsel Review Recommended"
  | "Revision Required";

export type UserRole = "customer" | "translator" | "admin" | "super_admin";
export type CurrencyCode = "INR" | "USD" | "GBP" | "EUR";
export type CertificationTier = "none" | "certified" | "court_certified" | "advocate";
export type ActiveCertificationTier = "certified" | "court_certified" | "advocate";
export type UrgencyTier = "normal" | "urgent" | "express";
export type PaymentStatus = "free_trial" | "unpaid_preview" | "paid";
export type PaymentGateway = "none" | "razorpay" | "stripe";
export type Phase2Status = "none" | "open" | "assigned" | "in_review" | "delivered";
export type JobStatus = "open" | "assigned" | "in_review" | "completed" | "reassigned";
export type TranslatorVerificationStatus =
  | "PENDING_VERIFICATION"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED";

export interface GlossaryEntry {
  id: string;
  sourceTerm: string;
  targetTerm: string;
  context?: string;
}

export interface TranslatedClause {
  id: string;
  heading: string;
  sourceText: string;
  translatedText: string;
}

export interface DimensionScores {
  obligationFidelity: number;
  terminologyPrecision: number;
  numericEntityIntegrity: number;
  structuralAlignment: number;
  backTranslationConvergence: number;
}

export interface ClauseAudit {
  clauseId: string;
  accuracyScore: number;
  backTranslationExcerpt: string;
  status: ClauseStatus;
  note: string;
}

export interface AccuracyFinding {
  id: string;
  clauseId: string;
  severity: SeverityLevel;
  category: string;
  sourceExcerpt: string;
  translatedExcerpt: string;
  explanation: string;
  suggestedRevision: string;
  applied?: boolean;
}

export interface AccuracyAuditReport {
  trueAccuracyScore: number;
  certificationStatus: CertificationStatus;
  overallSummary: string;
  backTranslatedText: string;
  dimensionScores: DimensionScores;
  clauseAudits: ClauseAudit[];
  findings: AccuracyFinding[];
  auditedAt: string;
}

export interface TranslationDocumentRecord {
  id: string;
  title: string;
  documentType: string;
  sourceLanguage: string;
  targetLanguage: string;
  targetLanguageCode: string;
  jurisdiction: string;
  sourceText: string;
  translatedText: string;
  clauses: TranslatedClause[];
  audit: AccuracyAuditReport;
  tokensUsed?: number;
  cacheHit?: boolean;
  createdAt: string;
  isLiveTranscript?: boolean;
}

export interface UserAccount {
  uid: string;
  role: UserRole;
  name: string;
  email: string;
  country: string;
  currency: CurrencyCode;
  freeTrialWordsUsed: number;
  frequentLanguages: string[];
  status: "active" | "suspended";
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TranslatorProfile {
  userId: string;
  fullLegalName: string;
  email: string;
  otpVerified: boolean;
  country: string;
  tier: ActiveCertificationTier;
  languagePairs: string[];
  registrationNumber: string;
  kycFileName: string;
  portfolioSummary: string;
  ndaAccepted: boolean;
  ndaHash: string;
  ndaSignedAt?: unknown;
  verificationStatus: TranslatorVerificationStatus;
  rejectionReason: string;
  payoutRatePerWord: number;
  earningsBalance: number;
  completedJobsCount: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderRecord {
  id: string;
  customerId: string;
  customerName: string;
  phase: 1 | 2;
  title: string;
  documentType: string;
  originalFileName: string;
  fileSizeBytes: number;
  compressedApplied: boolean;
  sourceLang: string;
  targetLang: string;
  targetLangCode: string;
  jurisdiction: string;
  wordCount: number;
  freeWordsApplied: number;
  currency: CurrencyCode;
  phase1Amount: number;
  phase2Amount: number;
  paymentStatus: PaymentStatus;
  paymentGateway: PaymentGateway;
  paymentReference: string;
  sourceText: string;
  aiTranslatedText: string;
  backTranslatedText: string;
  trueAccuracyScore: number;
  certificationReadiness: string;
  auditSummary: string;
  dimensionScores: DimensionScores;
  clausesCount: number;
  findingsCount: number;
  certificationTier: CertificationTier;
  urgencyTier: UrgencyTier;
  phase2Status: Phase2Status;
  assignedTranslatorId: string;
  assignedTranslatorName: string;
  certifiedText: string;
  dscSignatureHash: string;
  dscSignerName: string;
  dscRegistrationNumber: string;
  bsaCertificateText: string;
  autoDeleteAtMs: number;
  purged: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobRecord {
  id: string;
  orderId: string;
  customerId: string;
  documentTitle: string;
  sourceLang: string;
  targetLang: string;
  jurisdiction: string;
  wordCount: number;
  requiredTier: ActiveCertificationTier;
  urgencyTier: UrgencyTier;
  payoutCurrency: CurrencyCode;
  payoutAmount: number;
  status: JobStatus;
  assignedTranslatorId: string;
  assignedTranslatorName: string;
  lockedAtMs: number;
  deadlineAtMs: number;
  version: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PricingConfig {
  inrPerWord: number;
  inrMinSnippet: number;
  usdPerWord: number;
  usdMinSnippet: number;
  gbpRate: number;
  eurRate: number;
  certifiedMultiplier: number;
  courtCertifiedMultiplier: number;
  advocateMultiplier: number;
  urgentMultiplier: number;
  expressMultiplier: number;
  translatorPayoutInrPerWord: number;
  translatorPayoutUsdPerWord: number;
  updatedAt?: unknown;
}

export interface AuditLogRecord {
  id?: string;
  actorId: string;
  actorRole: UserRole;
  action: string;
  targetId: string;
  languagePair: string;
  tokensUsed: number;
  summary: string;
  timestamp?: unknown;
}

export interface VoiceOption {
  id: string;
  displayName: string;
  description?: string;
  gender?: string;
  accent?: string;
}

export interface LiveTranscriptTurn {
  id: string;
  timestamp: string;
  inputText: string;
  outputText: string;
}

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
}

export type SupportCaseCategory =
  | "Translation Issue"
  | "Court Filing & Certification"
  | "Cross-Border Case"
  | "Accuracy Dispute"
  | "Billing & Vault"
  | "General Legal Assistance";

export type SupportCasePriority = "Standard" | "Priority" | "Urgent";

export type SupportCaseStatus =
  | "open"
  | "in_review"
  | "awaiting_customer"
  | "resolved"
  | "closed";

export interface SupportCaseRecord {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  title: string;
  category: SupportCaseCategory;
  priority: SupportCasePriority;
  originCountry: string;
  destinationCountry: string;
  languagePair: string;
  relatedOrderId: string;
  description: string;
  customerFollowUp: string;
  status: SupportCaseStatus;
  adminResponse: string;
  assignedSpecialist: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
