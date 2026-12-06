import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../firebase";
import type {
  ActiveCertificationTier,
  AuditLogRecord,
  CurrencyCode,
  JobRecord,
  OrderRecord,
  PaymentGateway,
  PricingConfig,
  SupportCaseCategory,
  SupportCasePriority,
  SupportCaseRecord,
  SupportCaseStatus,
  TranslatorProfile,
  TranslatorVerificationStatus,
  UrgencyTier,
  UserAccount,
  UserRole,
} from "../types";

export const BOOTSTRAPPED_SUPER_ADMIN_EMAIL = "warrenmathew2@gmail.com";

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  inrPerWord: 0.7,
  inrMinSnippet: 15,
  usdPerWord: 0.05,
  usdMinSnippet: 1,
  gbpRate: 0.79,
  eurRate: 0.92,
  certifiedMultiplier: 1.6,
  courtCertifiedMultiplier: 2.2,
  advocateMultiplier: 3.0,
  urgentMultiplier: 1.35,
  expressMultiplier: 1.75,
  translatorPayoutInrPerWord: 1.25,
  translatorPayoutUsdPerWord: 0.025,
};

export function clampStr(val: string | undefined | null, maxLen: number): string {
  return (val ?? "").trim().slice(0, maxLen);
}

export function formatCurrency(amount: number, currency: CurrencyCode): string {
  const symbols: Record<CurrencyCode, string> = {
    INR: "₹",
    USD: "$",
    GBP: "£",
    EUR: "€",
  };
  if (currency === "INR") {
    const isWhole = Math.abs(amount - Math.round(amount)) < 0.005;
    return `${symbols[currency]}${isWhole ? Math.round(amount) : amount.toFixed(2)}`;
  }
  return `${symbols[currency]}${amount.toFixed(2)}`;
}

export function calculatePhase1Price(
  wordCount: number,
  freeTrialWordsUsed: number,
  currency: CurrencyCode,
  pricing: PricingConfig
): { freeWordsApplied: number; billableWords: number; amount: number; isFreeTrial: boolean } {
  const remainingFree = Math.max(0, 200 - Math.min(200, freeTrialWordsUsed));
  const freeWordsApplied = Math.min(wordCount, remainingFree);
  const billableWords = Math.max(0, wordCount - freeWordsApplied);

  if (billableWords === 0) {
    return { freeWordsApplied, billableWords: 0, amount: 0, isFreeTrial: true };
  }

  if (currency === "INR") {
    const raw = billableWords * pricing.inrPerWord;
    return {
      freeWordsApplied,
      billableWords,
      amount: Math.max(pricing.inrMinSnippet, Math.round(raw * 100) / 100),
      isFreeTrial: false,
    };
  }

  const usdBase = Math.max(pricing.usdMinSnippet, billableWords * pricing.usdPerWord);
  const fx = currency === "GBP" ? pricing.gbpRate : currency === "EUR" ? pricing.eurRate : 1;
  return {
    freeWordsApplied,
    billableWords,
    amount: Math.round(usdBase * fx * 100) / 100,
    isFreeTrial: false,
  };
}

export function calculatePhase2Price(
  wordCount: number,
  certificationTier: ActiveCertificationTier,
  urgencyTier: UrgencyTier,
  currency: CurrencyCode,
  pricing: PricingConfig
): { clientPrice: number; translatorPayout: number; deadlineHours: number } {
  const tierMult =
    certificationTier === "advocate"
      ? pricing.advocateMultiplier
      : certificationTier === "court_certified"
        ? pricing.courtCertifiedMultiplier
        : pricing.certifiedMultiplier;

  const urgencyMult =
    urgencyTier === "express"
      ? pricing.expressMultiplier
      : urgencyTier === "urgent"
        ? pricing.urgentMultiplier
        : 1;

  const deadlineHours = urgencyTier === "express" ? 4 : urgencyTier === "urgent" ? 12 : 48;

  if (currency === "INR") {
    const base = Math.max(pricing.inrMinSnippet * 2, wordCount * pricing.inrPerWord);
    const clientPrice = Math.round(base * tierMult * urgencyMult);
    const translatorPayout = Math.max(
      150,
      Math.round(wordCount * pricing.translatorPayoutInrPerWord * urgencyMult)
    );
    return { clientPrice, translatorPayout, deadlineHours };
  }

  const fx = currency === "GBP" ? pricing.gbpRate : currency === "EUR" ? pricing.eurRate : 1;
  const baseUsd = Math.max(15, wordCount * pricing.usdPerWord);
  const clientPrice = Math.round(baseUsd * tierMult * urgencyMult * fx * 100) / 100;
  const translatorPayout =
    Math.round(Math.max(8, wordCount * pricing.translatorPayoutUsdPerWord * urgencyMult) * fx * 100) / 100;
  return { clientPrice, translatorPayout, deadlineHours };
}

export async function logAuditEvent(entry: Omit<AuditLogRecord, "id" | "timestamp">) {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const path = `audit_logs/${logId}`;
  try {
    await setDoc(doc(db, "audit_logs", logId), {
      actorId: clampStr(entry.actorId, 128),
      actorRole: entry.actorRole,
      action: clampStr(entry.action, 80),
      targetId: clampStr(entry.targetId, 128),
      languagePair: clampStr(entry.languagePair, 60),
      tokensUsed: Math.max(0, Number(entry.tokensUsed) || 0),
      summary: clampStr(entry.summary, 400) || "Platform activity recorded",
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    // Do not crash UX on secondary telemetry failure, but report structured context
    console.error("Audit log error:", error, path);
  }
}

export async function getPricingConfig(): Promise<PricingConfig> {
  const path = "pricing_config/default";
  try {
    const snap = await getDoc(doc(db, "pricing_config", "default"));
    if (snap.exists()) {
      return snap.data() as PricingConfig;
    }
    return DEFAULT_PRICING_CONFIG;
  } catch {
    return DEFAULT_PRICING_CONFIG;
  }
}

export async function savePricingConfig(
  config: Omit<PricingConfig, "updatedAt">,
  actorId: string,
  actorRole: UserRole
): Promise<void> {
  const path = "pricing_config/default";
  try {
    await setDoc(doc(db, "pricing_config", "default"), {
      ...config,
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent({
      actorId,
      actorRole,
      action: "PRICING_CONFIG_UPDATED",
      targetId: "default",
      languagePair: "ALL",
      tokensUsed: 0,
      summary: `Updated pricing: ₹${config.inrPerWord}/w INR, $${config.usdPerWord}/w USD, payout ₹${config.translatorPayoutInrPerWord}/w`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

const ensureUserInFlight = new Map<
  string,
  Promise<{ user: UserAccount; isAdmin: boolean; isSuperAdmin: boolean }>
>();

export async function ensureUserAccount(params: {
  uid: string;
  email: string;
  displayName: string;
  country?: string;
}): Promise<{ user: UserAccount; isAdmin: boolean; isSuperAdmin: boolean }> {
  const existingPromise = ensureUserInFlight.get(params.uid);
  if (existingPromise) {
    return existingPromise;
  }

  const run = (async () => {
    const path = `users/${params.uid}`;
    try {
      const userRef = doc(db, "users", params.uid);
      const snap = await getDoc(userRef);

      const normalizedEmail = clampStr(params.email, 160);
      const isBootstrappedSuper =
        normalizedEmail.toLowerCase() === BOOTSTRAPPED_SUPER_ADMIN_EMAIL.toLowerCase();

      let adminLevel: "admin" | "super_admin" | null = isBootstrappedSuper
        ? "super_admin"
        : null;

      if (!adminLevel) {
        try {
          const adminSnap = await getDoc(doc(db, "admins", params.uid));
          if (adminSnap.exists()) {
            adminLevel = (adminSnap.data().adminLevel as "admin" | "super_admin") || "admin";
          }
        } catch {
          adminLevel = null;
        }
      }

      if (snap.exists()) {
        const existingUser = snap.data() as UserAccount;
        return {
          user: existingUser,
          isAdmin:
            Boolean(adminLevel) ||
            existingUser.role === "admin" ||
            existingUser.role === "super_admin",
          isSuperAdmin:
            adminLevel === "super_admin" || existingUser.role === "super_admin",
        };
      }

      const defaultCountry = clampStr(params.country || "India", 80) || "India";
      const defaultCurrency: CurrencyCode = defaultCountry === "India" ? "INR" : "USD";
      const safeName =
        clampStr(params.displayName, 120) ||
        clampStr(normalizedEmail.split("@")[0], 120) ||
        "Legal User";

      const newUser: UserAccount = {
        uid: params.uid,
        role: isBootstrappedSuper ? "super_admin" : "customer",
        name: safeName,
        email: normalizedEmail,
        country: defaultCountry,
        currency: defaultCurrency,
        freeTrialWordsUsed: 0,
        frequentLanguages: ["Spanish", "Hindi"],
        status: "active",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(userRef, newUser);
      } catch (writeErr) {
        // Recover cleanly if a concurrent session created the profile milliseconds earlier
        const retrySnap = await getDoc(userRef);
        if (retrySnap.exists()) {
          const recoveredUser = retrySnap.data() as UserAccount;
          return {
            user: recoveredUser,
            isAdmin:
              Boolean(adminLevel) ||
              recoveredUser.role === "admin" ||
              recoveredUser.role === "super_admin",
            isSuperAdmin:
              adminLevel === "super_admin" || recoveredUser.role === "super_admin",
          };
        }
        throw writeErr;
      }

      await logAuditEvent({
        actorId: params.uid,
        actorRole: newUser.role,
        action: "USER_REGISTERED",
        targetId: params.uid,
        languagePair: "",
        tokensUsed: 0,
        summary: `Account created for ${newUser.email} (${newUser.role})`,
      });

      return {
        user: newUser,
        isAdmin: isBootstrappedSuper,
        isSuperAdmin: isBootstrappedSuper,
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  })();

  ensureUserInFlight.set(params.uid, run);
  try {
    return await run;
  } finally {
    ensureUserInFlight.delete(params.uid);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<
    Pick<
      UserAccount,
      "name" | "country" | "currency" | "frequentLanguages" | "freeTrialWordsUsed"
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) clean.name = clampStr(updates.name, 120);
    if (updates.country !== undefined) clean.country = clampStr(updates.country, 80);
    if (updates.currency !== undefined) clean.currency = updates.currency;
    if (updates.frequentLanguages !== undefined) {
      clean.frequentLanguages = updates.frequentLanguages.slice(0, 10);
    }
    if (updates.freeTrialWordsUsed !== undefined) {
      clean.freeTrialWordsUsed = Math.min(200, Math.max(0, updates.freeTrialWordsUsed));
    }
    await updateDoc(doc(db, "users", uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createPhase1Order(
  order: Omit<OrderRecord, "createdAt" | "updatedAt">,
  actorRole: UserRole,
  tokensUsed: number
): Promise<OrderRecord> {
  const path = `orders/${order.id}`;
  const clampScore = (n: number) =>
    Math.max(0, Math.min(100, Number.isFinite(n) ? Math.round(n * 10) / 10 : 0));

  try {
    const payload: OrderRecord = {
      ...order,
      customerName: clampStr(order.customerName, 120) || "Legal Customer",
      title: clampStr(order.title, 180) || "Legal Translation",
      documentType: clampStr(order.documentType, 100) || "Legal Instrument",
      originalFileName: clampStr(order.originalFileName, 200),
      fileSizeBytes: Math.max(0, Math.round(Number(order.fileSizeBytes) || 0)),
      sourceLang: clampStr(order.sourceLang, 60) || "English",
      targetLang: clampStr(order.targetLang, 60) || "Hindi",
      targetLangCode: clampStr(order.targetLangCode, 16) || "hi",
      jurisdiction: clampStr(order.jurisdiction, 120) || "International Commercial Law",
      wordCount: Math.max(1, Math.min(500000, Math.round(Number(order.wordCount) || 1))),
      freeWordsApplied: Math.max(0, Math.min(200, Math.round(Number(order.freeWordsApplied) || 0))),
      phase1Amount: Math.max(0, Number(order.phase1Amount) || 0),
      phase2Amount: Math.max(0, Number(order.phase2Amount) || 0),
      paymentReference: clampStr(order.paymentReference, 120),
      sourceText: (order.sourceText ?? "").slice(0, 118000),
      aiTranslatedText: (order.aiTranslatedText ?? "").slice(0, 148000),
      backTranslatedText: (order.backTranslatedText ?? "").slice(0, 148000),
      trueAccuracyScore: clampScore(order.trueAccuracyScore),
      certificationReadiness: clampStr(order.certificationReadiness, 60) || "Counsel Review Recommended",
      auditSummary: clampStr(order.auditSummary, 1950),
      dimensionScores: {
        obligationFidelity: clampScore(order.dimensionScores?.obligationFidelity ?? 0),
        terminologyPrecision: clampScore(order.dimensionScores?.terminologyPrecision ?? 0),
        numericEntityIntegrity: clampScore(order.dimensionScores?.numericEntityIntegrity ?? 0),
        structuralAlignment: clampScore(order.dimensionScores?.structuralAlignment ?? 0),
        backTranslationConvergence: clampScore(order.dimensionScores?.backTranslationConvergence ?? 0),
      },
      clausesCount: Math.max(0, Math.round(Number(order.clausesCount) || 0)),
      findingsCount: Math.max(0, Math.round(Number(order.findingsCount) || 0)),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, "orders", order.id), payload);
    await logAuditEvent({
      actorId: order.customerId,
      actorRole,
      action: "PHASE1_AI_TRANSLATION_CREATED",
      targetId: order.id,
      languagePair: `${payload.sourceLang}->${payload.targetLang}`,
      tokensUsed,
      summary: `Automated legal translation (${payload.wordCount} words, ${payload.trueAccuracyScore.toFixed(1)}% accuracy, ${payload.paymentStatus})`,
    });
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function unlockPhase1OrderPayment(
  order: OrderRecord,
  gateway: PaymentGateway,
  paymentReference: string,
  actorRole: UserRole
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    await updateDoc(doc(db, "orders", order.id), {
      paymentStatus: "paid",
      paymentGateway: gateway,
      paymentReference: clampStr(paymentReference, 120),
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent({
      actorId: order.customerId,
      actorRole,
      action: "PHASE1_PAYMENT_VERIFIED",
      targetId: order.id,
      languagePair: `${order.sourceLang}->${order.targetLang}`,
      tokensUsed: 0,
      summary: `Unlocked Phase 1 order via ${gateway.toUpperCase()} (${formatCurrency(order.phase1Amount, order.currency)}) ref ${paymentReference}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upgradeOrderToPhase2(params: {
  order: OrderRecord;
  certificationTier: ActiveCertificationTier;
  urgencyTier: UrgencyTier;
  phase2Amount: number;
  translatorPayout: number;
  deadlineHours: number;
  gateway: PaymentGateway;
  paymentReference: string;
  actorRole: UserRole;
}): Promise<string> {
  const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const orderRef = doc(db, "orders", params.order.id);
  const jobRef = doc(db, "jobs", jobId);

  try {
    const batch = writeBatch(db);
    batch.update(orderRef, {
      phase: 2,
      phase2Amount: params.phase2Amount,
      paymentStatus: "paid",
      paymentGateway: params.gateway,
      paymentReference: clampStr(params.paymentReference, 120),
      certificationTier: params.certificationTier,
      urgencyTier: params.urgencyTier,
      phase2Status: "open",
      updatedAt: serverTimestamp(),
    });

    const jobPayload: JobRecord = {
      id: jobId,
      orderId: params.order.id,
      customerId: params.order.customerId,
      documentTitle: clampStr(params.order.title, 180),
      sourceLang: clampStr(params.order.sourceLang, 60),
      targetLang: clampStr(params.order.targetLang, 60),
      jurisdiction: clampStr(params.order.jurisdiction, 120),
      wordCount: params.order.wordCount,
      requiredTier: params.certificationTier,
      urgencyTier: params.urgencyTier,
      payoutCurrency: params.order.currency,
      payoutAmount: params.translatorPayout,
      status: "open",
      assignedTranslatorId: "",
      assignedTranslatorName: "",
      lockedAtMs: 0,
      deadlineAtMs: Date.now() + params.deadlineHours * 3600 * 1000,
      version: 1,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(jobRef, jobPayload);
    await batch.commit();

    await logAuditEvent({
      actorId: params.order.customerId,
      actorRole: params.actorRole,
      action: "PHASE2_CERTIFICATION_ORDERED",
      targetId: jobId,
      languagePair: `${params.order.sourceLang}->${params.order.targetLang}`,
      tokensUsed: 0,
      summary: `Upgraded order ${params.order.id} to Phase 2 (${params.certificationTier}, ${params.urgencyTier}) via ${params.gateway.toUpperCase()} — queued job ${jobId}`,
    });

    return jobId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `jobs/${jobId}`);
  }
}

export async function purgePhase1OrderFiles(
  order: OrderRecord,
  actorId: string,
  actorRole: UserRole
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    await updateDoc(doc(db, "orders", order.id), {
      purged: true,
      sourceText: "",
      aiTranslatedText: "",
      backTranslatedText: "",
      updatedAt: serverTimestamp(),
    });
    await logAuditEvent({
      actorId,
      actorRole,
      action: "PHASE1_24H_FILE_PURGED",
      targetId: order.id,
      languagePair: `${order.sourceLang}->${order.targetLang}`,
      tokensUsed: 0,
      summary: `Permanently purged Phase 1 raw source and temporary AI output for order ${order.id}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getTranslatorProfile(uid: string): Promise<TranslatorProfile | null> {
  const path = `translator_profiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, "translator_profiles", uid));
    return snap.exists() ? (snap.data() as TranslatorProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitTranslatorApplication(
  profile: Omit<
    TranslatorProfile,
    | "verificationStatus"
    | "rejectionReason"
    | "earningsBalance"
    | "completedJobsCount"
    | "ndaSignedAt"
    | "createdAt"
    | "updatedAt"
  >
): Promise<void> {
  const path = `translator_profiles/${profile.userId}`;
  try {
    const ref = doc(db, "translator_profiles", profile.userId);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        fullLegalName: clampStr(profile.fullLegalName, 120),
        country: clampStr(profile.country, 80),
        tier: profile.tier,
        languagePairs: profile.languagePairs.slice(0, 12),
        registrationNumber: clampStr(profile.registrationNumber, 100),
        kycFileName: clampStr(profile.kycFileName, 180),
        portfolioSummary: clampStr(profile.portfolioSummary, 1000),
        verificationStatus: "PENDING_VERIFICATION",
        rejectionReason: "",
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...profile,
        fullLegalName: clampStr(profile.fullLegalName, 120),
        email: clampStr(profile.email, 160),
        country: clampStr(profile.country, 80),
        languagePairs: profile.languagePairs.slice(0, 12),
        registrationNumber: clampStr(profile.registrationNumber, 100),
        kycFileName: clampStr(profile.kycFileName, 180),
        portfolioSummary: clampStr(profile.portfolioSummary, 1000),
        ndaAccepted: true,
        verificationStatus: "PENDING_VERIFICATION",
        rejectionReason: "",
        earningsBalance: 0,
        completedJobsCount: 0,
        ndaSignedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await logAuditEvent({
      actorId: profile.userId,
      actorRole: "customer",
      action: "TRANSLATOR_APPLICATION_SUBMITTED",
      targetId: profile.userId,
      languagePair: profile.languagePairs.slice(0, 2).join(", "),
      tokensUsed: 0,
      summary: `${profile.fullLegalName} applied as ${profile.tier} translator (Reg: ${profile.registrationNumber}, NDA signed)`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Atomic Job Locking via Firestore runTransaction (optimistic concurrency control).
 * Guarantees two translators can NEVER claim the same Phase 2 job simultaneously.
 */
export async function claimJobAtomically(
  jobId: string,
  translator: TranslatorProfile
): Promise<void> {
  const path = `jobs/${jobId}`;
  try {
    await runTransaction(db, async (tx) => {
      const jobRef = doc(db, "jobs", jobId);
      const jobSnap = await tx.get(jobRef);
      if (!jobSnap.exists()) {
        throw new Error("Job no longer exists.");
      }
      const job = jobSnap.data() as JobRecord;
      if (job.status !== "open" || job.assignedTranslatorId !== "") {
        throw new Error(
          "This job was just claimed by another translator. Atomic lock prevented double assignment."
        );
      }

      const orderRef = doc(db, "orders", job.orderId);
      const nowMs = Date.now();
      const deadlineHours =
        job.urgencyTier === "express" ? 4 : job.urgencyTier === "urgent" ? 12 : 48;

      tx.update(orderRef, {
        phase2Status: "assigned",
        assignedTranslatorId: translator.userId,
        assignedTranslatorName: clampStr(translator.fullLegalName, 120),
        updatedAt: serverTimestamp(),
      });

      tx.update(jobRef, {
        status: "assigned",
        assignedTranslatorId: translator.userId,
        assignedTranslatorName: clampStr(translator.fullLegalName, 120),
        lockedAtMs: nowMs,
        deadlineAtMs: nowMs + deadlineHours * 3600 * 1000,
        version: job.version + 1,
        updatedAt: serverTimestamp(),
      });
    });

    await logAuditEvent({
      actorId: translator.userId,
      actorRole: "translator",
      action: "JOB_LOCKED_ATOMICALLY",
      targetId: jobId,
      languagePair: "",
      tokensUsed: 0,
      summary: `Translator ${translator.fullLegalName} acquired atomic lock on job ${jobId}`,
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Atomic lock")) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deliverCertifiedJob(params: {
  job: JobRecord;
  translator: TranslatorProfile;
  certifiedText: string;
  dscSignatureHash: string;
  bsaCertificateText: string;
  trueAccuracyScore: number;
  certificationReadiness: string;
}): Promise<void> {
  const path = `jobs/${params.job.id}`;
  try {
    await runTransaction(db, async (tx) => {
      const jobRef = doc(db, "jobs", params.job.id);
      const orderRef = doc(db, "orders", params.job.orderId);
      const profileRef = doc(db, "translator_profiles", params.translator.userId);

      const jobSnap = await tx.get(jobRef);
      const profileSnap = await tx.get(profileRef);
      if (!jobSnap.exists() || !profileSnap.exists()) {
        throw new Error("Required job or translator profile document not found.");
      }

      const currentJob = jobSnap.data() as JobRecord;
      const currentProfile = profileSnap.data() as TranslatorProfile;
      if (currentJob.status === "completed") {
        throw new Error("This job has already been delivered.");
      }

      tx.update(orderRef, {
        phase2Status: "delivered",
        certifiedText: params.certifiedText.slice(0, 148000),
        dscSignatureHash: clampStr(params.dscSignatureHash, 160),
        dscSignerName: clampStr(params.translator.fullLegalName, 120),
        dscRegistrationNumber: clampStr(params.translator.registrationNumber, 100),
        bsaCertificateText: params.bsaCertificateText.slice(0, 14800),
        trueAccuracyScore: params.trueAccuracyScore,
        certificationReadiness: clampStr(params.certificationReadiness, 60),
        updatedAt: serverTimestamp(),
      });

      tx.update(jobRef, {
        status: "completed",
        version: currentJob.version + 1,
        updatedAt: serverTimestamp(),
      });

      tx.update(profileRef, {
        earningsBalance:
          Math.round((currentProfile.earningsBalance + currentJob.payoutAmount) * 100) / 100,
        completedJobsCount: currentProfile.completedJobsCount + 1,
        updatedAt: serverTimestamp(),
      });
    });

    await logAuditEvent({
      actorId: params.translator.userId,
      actorRole: "translator",
      action: "PHASE2_CERTIFIED_DELIVERED",
      targetId: params.job.orderId,
      languagePair: `${params.job.sourceLang}->${params.job.targetLang}`,
      tokensUsed: 0,
      summary: `Delivered Class 3 DSC + Sec 63 BSA certified translation for order ${params.job.orderId}; credited ${formatCurrency(params.job.payoutAmount, params.job.payoutCurrency)}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminVerifyTranslator(params: {
  translatorUid: string;
  status: TranslatorVerificationStatus;
  rejectionReason?: string;
  payoutRatePerWord?: number;
  adminUid: string;
  adminRole: UserRole;
}): Promise<void> {
  const path = `translator_profiles/${params.translatorUid}`;
  try {
    const batch = writeBatch(db);
    const profileRef = doc(db, "translator_profiles", params.translatorUid);
    const profileUpdate: Record<string, unknown> = {
      verificationStatus: params.status,
      rejectionReason: clampStr(params.rejectionReason, 400),
      updatedAt: serverTimestamp(),
    };
    if (params.payoutRatePerWord !== undefined) {
      profileUpdate.payoutRatePerWord = params.payoutRatePerWord;
    }
    batch.update(profileRef, profileUpdate);

    // Promote user role to translator when approved (unless already admin/super_admin)
    const userRef = doc(db, "users", params.translatorUid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const existingRole = userSnap.data().role as UserRole;
      if (params.status === "APPROVED" && existingRole === "customer") {
        batch.update(userRef, {
          role: "translator",
          updatedAt: serverTimestamp(),
        });
      } else if (params.status === "SUSPENDED" && existingRole === "translator") {
        batch.update(userRef, {
          status: "suspended",
          updatedAt: serverTimestamp(),
        });
      } else if (params.status === "APPROVED") {
        batch.update(userRef, {
          status: "active",
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();

    await logAuditEvent({
      actorId: params.adminUid,
      actorRole: params.adminRole,
      action: `ADMIN_TRANSLATOR_${params.status}`,
      targetId: params.translatorUid,
      languagePair: "",
      tokensUsed: 0,
      summary: `Admin set translator ${params.translatorUid} status to ${params.status}${params.rejectionReason ? `: ${params.rejectionReason}` : ""}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminReassignJobToQueue(params: {
  job: JobRecord;
  adminUid: string;
  adminRole: UserRole;
}): Promise<void> {
  const path = `jobs/${params.job.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, "jobs", params.job.id), {
      status: "open",
      assignedTranslatorId: "",
      assignedTranslatorName: "",
      lockedAtMs: 0,
      deadlineAtMs: Date.now() + 24 * 3600 * 1000,
      version: params.job.version + 1,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, "orders", params.job.orderId), {
      phase2Status: "open",
      assignedTranslatorId: "",
      assignedTranslatorName: "",
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    await logAuditEvent({
      actorId: params.adminUid,
      actorRole: params.adminRole,
      action: "ADMIN_JOB_REASSIGNED",
      targetId: params.job.id,
      languagePair: `${params.job.sourceLang}->${params.job.targetLang}`,
      tokensUsed: 0,
      summary: `Admin released lock and re-queued job ${params.job.id} (previous assignee: ${params.job.assignedTranslatorName || "none"})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchCustomerOrders(uid: string): Promise<OrderRecord[]> {
  const path = "orders";
  try {
    const q = query(
      collection(db, "orders"),
      where("customerId", "==", uid),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrderRecord);
  } catch (error) {
    // Fallback without composite index if index is still building
    try {
      const qFallback = query(
        collection(db, "orders"),
        where("customerId", "==", uid),
        limit(50)
      );
      const snap = await getDocs(qFallback);
      return snap.docs
        .map((d) => d.data() as OrderRecord)
        .sort((a, b) => (b.autoDeleteAtMs || 0) - (a.autoDeleteAtMs || 0));
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, path);
    }
  }
}

export async function fetchOrderById(orderId: string): Promise<OrderRecord | null> {
  const path = `orders/${orderId}`;
  try {
    const snap = await getDoc(doc(db, "orders", orderId));
    return snap.exists() ? (snap.data() as OrderRecord) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAdminDashboardData(): Promise<{
  users: UserAccount[];
  translators: TranslatorProfile[];
  orders: OrderRecord[];
  jobs: JobRecord[];
  auditLogs: AuditLogRecord[];
  supportCases: SupportCaseRecord[];
}> {
  try {
    const [usersSnap, translatorsSnap, ordersSnap, jobsSnap, logsSnap, casesSnap] =
      await Promise.all([
        getDocs(query(collection(db, "users"), limit(100))),
        getDocs(query(collection(db, "translator_profiles"), limit(100))),
        getDocs(query(collection(db, "orders"), limit(100))),
        getDocs(query(collection(db, "jobs"), limit(100))),
        getDocs(query(collection(db, "audit_logs"), limit(100))),
        getDocs(query(collection(db, "support_cases"), limit(100))),
      ]);

    const sortByTimestampDesc = <T extends { updatedAt?: unknown; createdAt?: unknown }>(
      items: T[]
    ): T[] =>
      items.sort((a, b) => {
        const ta =
          (a.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ??
          (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ??
          0;
        const tb =
          (b.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ??
          (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ??
          0;
        return tb - ta;
      });

    return {
      users: usersSnap.docs.map((d) => d.data() as UserAccount),
      translators: translatorsSnap.docs.map((d) => d.data() as TranslatorProfile),
      orders: ordersSnap.docs
        .map((d) => d.data() as OrderRecord)
        .sort((a, b) => (b.autoDeleteAtMs || 0) - (a.autoDeleteAtMs || 0)),
      jobs: jobsSnap.docs
        .map((d) => d.data() as JobRecord)
        .sort((a, b) => (b.deadlineAtMs || 0) - (a.deadlineAtMs || 0)),
      auditLogs: logsSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as AuditLogRecord) }))
        .sort((a, b) => {
          const ta = (a.timestamp as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          const tb = (b.timestamp as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
          return tb - ta;
        }),
      supportCases: sortByTimestampDesc(
        casesSnap.docs.map((d) => d.data() as SupportCaseRecord)
      ),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, "admin_dashboard");
  }
}

export async function createSupportCase(params: {
  customer: UserAccount;
  title: string;
  category: SupportCaseCategory;
  priority: SupportCasePriority;
  originCountry: string;
  destinationCountry: string;
  languagePair: string;
  relatedOrderId?: string;
  description: string;
}): Promise<SupportCaseRecord> {
  const caseId = `case_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `support_cases/${caseId}`;

  const cleanTitle = clampStr(params.title, 160);
  const cleanDesc = clampStr(params.description, 4000);
  if (cleanTitle.length < 3) {
    throw new Error("Please enter a case title of at least 3 characters.");
  }
  if (cleanDesc.length < 10) {
    throw new Error("Please describe your issue or case in at least 10 characters.");
  }

  const record: SupportCaseRecord = {
    id: caseId,
    customerId: params.customer.uid,
    customerName: clampStr(params.customer.name, 120) || "Legal Client",
    customerEmail: clampStr(params.customer.email, 160),
    title: cleanTitle,
    category: params.category,
    priority: params.priority,
    originCountry: clampStr(params.originCountry, 60) || "India",
    destinationCountry: clampStr(params.destinationCountry, 60) || "United Kingdom",
    languagePair: clampStr(params.languagePair, 80) || "English -> Hindi",
    relatedOrderId: clampStr(params.relatedOrderId, 128),
    description: cleanDesc,
    customerFollowUp: "",
    status: "open",
    adminResponse: "",
    assignedSpecialist: "",
  };

  try {
    await setDoc(doc(db, "support_cases", caseId), {
      ...record,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await logAuditEvent({
      actorId: params.customer.uid,
      actorRole: params.customer.role,
      action: "CUSTOMER_CASE_CREATED",
      targetId: caseId,
      languagePair: record.languagePair.slice(0, 60),
      tokensUsed: 0,
      summary: `Customer opened ${record.priority} case (${record.category}): ${record.originCountry} -> ${record.destinationCountry}`,
    });

    return record;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCustomerSupportCases(uid: string): Promise<SupportCaseRecord[]> {
  const path = "support_cases";
  try {
    const q = query(
      collection(db, "support_cases"),
      where("customerId", "==", uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as SupportCaseRecord)
      .sort((a, b) => {
        const ta =
          (a.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ??
          (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ??
          0;
        const tb =
          (b.updatedAt as { toMillis?: () => number } | undefined)?.toMillis?.() ??
          (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ??
          0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateCustomerSupportCase(params: {
  supportCase: SupportCaseRecord;
  customerFollowUp: string;
  priority: SupportCasePriority;
  status: "open" | "closed";
  actorRole: UserRole;
}): Promise<void> {
  const path = `support_cases/${params.supportCase.id}`;
  try {
    await updateDoc(doc(db, "support_cases", params.supportCase.id), {
      customerFollowUp: clampStr(params.customerFollowUp, 2000),
      priority: params.priority,
      status: params.status,
      updatedAt: serverTimestamp(),
    });

    await logAuditEvent({
      actorId: params.supportCase.customerId,
      actorRole: params.actorRole,
      action: "CUSTOMER_CASE_UPDATED",
      targetId: params.supportCase.id,
      languagePair: params.supportCase.languagePair.slice(0, 60),
      tokensUsed: 0,
      summary: `Customer updated case ${params.supportCase.id} (status: ${params.status})`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminRespondSupportCase(params: {
  supportCase: SupportCaseRecord;
  status: SupportCaseStatus;
  adminResponse: string;
  assignedSpecialist: string;
  priority: SupportCasePriority;
  adminUid: string;
  adminRole: UserRole;
}): Promise<void> {
  const path = `support_cases/${params.supportCase.id}`;
  try {
    await updateDoc(doc(db, "support_cases", params.supportCase.id), {
      status: params.status,
      adminResponse: clampStr(params.adminResponse, 3000),
      assignedSpecialist: clampStr(params.assignedSpecialist, 120),
      priority: params.priority,
      updatedAt: serverTimestamp(),
    });

    await logAuditEvent({
      actorId: params.adminUid,
      actorRole: params.adminRole,
      action: "ADMIN_CASE_UPDATED",
      targetId: params.supportCase.id,
      languagePair: params.supportCase.languagePair.slice(0, 60),
      tokensUsed: 0,
      summary: `Admin updated customer case ${params.supportCase.id} to ${params.status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function grantAdminAccess(
  targetUser: UserAccount,
  adminLevel: "admin" | "super_admin",
  superAdminUid: string
): Promise<void> {
  const path = `admins/${targetUser.uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, "admins", targetUser.uid), {
      uid: targetUser.uid,
      email: targetUser.email,
      adminLevel,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, "users", targetUser.uid), {
      role: adminLevel,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    await logAuditEvent({
      actorId: superAdminUid,
      actorRole: "super_admin",
      action: "ADMIN_ROLE_GRANTED",
      targetId: targetUser.uid,
      languagePair: "",
      tokensUsed: 0,
      summary: `Super Admin granted ${adminLevel} privileges to ${targetUser.email}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
