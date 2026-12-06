import type { GlossaryEntry, LanguageOption } from "../types";

export const LANGUAGES: LanguageOption[] = [
  // Global Legal Languages
  { code: "en", name: "English", nativeName: "English" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "mr", name: "Marathi", nativeName: "मराठी" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ" },
  { code: "ur", name: "Urdu", nativeName: "اردو" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "zh", name: "Mandarin Chinese", nativeName: "中文" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "ar", name: "Arabic", nativeName: "العربية" },
  { code: "pt", name: "Portuguese", nativeName: "Português" },
  { code: "it", name: "Italian", nativeName: "Italiano" },
  { code: "ko", name: "Korean", nativeName: "한국어" },
  { code: "nl", name: "Dutch", nativeName: "Nederlands" },
  { code: "ru", name: "Russian", nativeName: "Русский" },
];

export const JURISDICTIONS = [
  "India (Supreme Court / High Courts / BSA 2023)",
  "International Commercial Law",
  "United States (Common Law / Delaware)",
  "England & Wales (Common Law)",
  "European Union (Civil Law / GDPR)",
  "Germany (BGB / HGB Civil Code)",
  "France (Code Civil / Commercial)",
  "Spain & Latin America (Civil Law)",
  "UAE & DIFC Commercial Courts",
  "International Arbitration (ICC / SIAC / UNCITRAL)",
  "Immigration, Apostille & Civil Registry",
];

export const CERTIFICATION_TIERS = [
  {
    id: "certified" as const,
    title: "Certified Translator",
    badge: "Notary + Certificate of Accuracy",
    description:
      "Verified legal linguist performing full MTPE review and issuing a signed Certificate of Accuracy supported by a Notary Public stamp.",
    bestFor: "Corporate contracts, immigration filings, HR & academic records",
  },
  {
    id: "court_certified" as const,
    title: "Court-Certified Translator",
    badge: "Sworn Judicial Stamp & Reg. No.",
    description:
      "Empaneled court/sworn translator stamping official court registration numbers with Class 3 DSC and Section 63 BSA electronic evidence certificate.",
    bestFor: "District/High Court pleadings, affidavits, evidentiary exhibits",
  },
  {
    id: "advocate" as const,
    title: "Advocate Translator",
    badge: "Bar Council Enrollment Stamp",
    description:
      "Dual-capacity enrolled Advocate reviewing legal enforceability, stamping Bar Council Enrollment Number, Class 3 DSC, and Section 63 BSA certificate.",
    bestFor: "High-stakes litigation, M&A SPA/SHA, arbitral tribunals & Supreme Court filings",
  },
];

export const URGENCY_TIERS = [
  {
    id: "normal" as const,
    label: "Normal",
    turnaround: "Up to 48 hours",
    description: "Standard certified review queue",
  },
  {
    id: "urgent" as const,
    label: "Urgent",
    turnaround: "Within 12 hours",
    description: "Priority dispatch to verified linguists",
  },
  {
    id: "express" as const,
    label: "Express",
    turnaround: "Within 4 hours",
    description: "Immediate high-priority court-deadline dispatch",
  },
];

export const BILATERAL_NDA_TEXT = `GLOBAL LEGAL TRANSLATIONS — BILATERAL NON-DISCLOSURE & CONFIDENTIALITY AGREEMENT

1. Scope of Confidential Material. All client-uploaded legal instruments, court filings, contracts, personal data, AI-generated drafts, and metadata accessed via the Global Legal Translations Translator Portal constitute strictly confidential and legally privileged material ("Confidential Material").

2. Strict Zero-Retention & Non-Disclosure. Translator shall access Confidential Material solely through the encrypted Global Legal Translations workspace for the specific job atomically assigned to them. Translator shall not download, copy, photograph, retain local copies, share with third parties, or feed Confidential Material into any external or third-party AI tools.

3. Accuracy & Digital Signature Authority. Translator warrants that all stated Bar Council Enrollment Numbers, Court Empanelment IDs, or Sworn Translator credentials are authentic and currently in good standing, and authorizes cryptographic attestation under Section 2(d) & Section 2(t) of the Indian Information Technology Act, 2000 and Section 63 of the Bharatiya Sakshya Adhiniyam (BSA), 2023.

4. Term & Enforcement. Confidentiality obligations survive indefinitely following completion or termination of platform access. Any breach results in immediate account revocation, forfeiture of unpaid balances, and equitable/injunctive relief.`;

export interface SampleLegalDocument {
  id: string;
  title: string;
  category: string;
  sourceLanguage: string;
  recommendedTargetCode: string;
  jurisdiction: string;
  content: string;
}

export const SAMPLE_LEGAL_DOCUMENTS: SampleLegalDocument[] = [
  {
    id: "free-trial-snippet",
    title: "Board Resolution — Authorized Signatory (145 words · Free Trial)",
    category: "Corporate Filing (Free Trial Eligible)",
    sourceLanguage: "English",
    recommendedTargetCode: "hi",
    jurisdiction: "India (Supreme Court / High Courts / BSA 2023)",
    content: `CERTIFIED TRUE COPY OF THE RESOLUTION PASSED AT THE MEETING OF THE BOARD OF DIRECTORS OF MERIDIAN INFRASTRUCTURE PRIVATE LIMITED HELD ON MARCH 18, 2026 AT MUMBAI.

RESOLVED THAT pursuant to Section 179 of the Companies Act, 2013, Ms. Ananya Deshmukh, Chief Financial Officer (DIN: 08451290), be and is hereby authorized on behalf of the Company to execute, sign, seal, and deliver the Master Supply Agreement valued at INR 4,50,00,000 (Rupees Four Crore Fifty Lakh Only) with Horizon Energy Systems GmbH, together with all schedules, undertakings, and ancillary instruments thereto.

RESOLVED FURTHER THAT any two Directors of the Company be and are hereby jointly authorized to file certified extracts of this Resolution with the Registrar of Companies and relevant statutory authorities within thirty (30) calendar days from the date hereof.`,
  },
  {
    id: "nda-mutual",
    title: "Mutual Non-Disclosure Agreement (340 words · Triggers 1/3 Preview Lock)",
    category: "Corporate Confidentiality",
    sourceLanguage: "English",
    recommendedTargetCode: "es",
    jurisdiction: "United States (Common Law / Delaware)",
    content: `MUTUAL NON-DISCLOSURE AGREEMENT

1. Definition of Confidential Information. "Confidential Information" shall mean any non-public technical, financial, commercial, or legal information disclosed by one Party (the "Disclosing Party") to the other Party (the "Receiving Party") on or after March 15, 2026, whether orally, in writing, or electronically, that is designated as confidential or that reasonably ought to be understood as confidential given the nature of the information.

2. Obligations of Confidentiality. The Receiving Party shall hold all Confidential Information in strict confidence using not less than the same degree of care it uses to protect its own confidential information, and in no event less than a reasonable standard of care. The Receiving Party shall not disclose any Confidential Information to any third party without the prior written consent of the Disclosing Party, except to its employees, officers, and legal counsel who have a strict need to know and are bound by written confidentiality obligations no less restrictive than those set forth herein.

3. Limitation and Term. Notwithstanding Section 2, the obligations herein shall not apply to information that becomes generally available to the public through no breach of this Agreement by the Receiving Party. This Agreement shall remain in full force and effect for a period of five (5) years from the Effective Date, provided that obligations regarding Trade Secrets shall survive for so long as such information remains a trade secret under the Delaware Uniform Trade Secrets Act.

4. Remedies and Governing Law. The Parties acknowledge that any unauthorized disclosure may cause irreparable harm for which monetary damages alone would be an inadequate remedy; accordingly, the Disclosing Party may seek injunctive or equitable relief in addition to any remedies at law. This Agreement shall be governed by and construed in accordance with the laws of the State of Delaware, without regard to its conflict-of-laws principles.`,
  },
  {
    id: "indemnity-clause",
    title: "Indemnification & Limitation of Liability (275 words · Commercial SaaS)",
    category: "Commercial SaaS Contract",
    sourceLanguage: "English",
    recommendedTargetCode: "fr",
    jurisdiction: "International Commercial Law",
    content: `ARTICLE 9. INDEMNIFICATION AND LIMITATION OF LIABILITY

9.1 Vendor Indemnification. Subject to Section 9.3, Provider shall defend, indemnify, and hold harmless Customer and its affiliates, officers, and directors from and against any third-party claims, damages, fines, and reasonable attorneys' fees arising directly out of an allegation that Customer's authorized use of the Platform infringes a valid patent, copyright, or trademark registered in the United States, the European Union, or the United Kingdom.

9.2 Exclusion of Consequential Damages. TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, NEITHER PARTY SHALL BE LIABLE TO THE OTHER FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR FOR ANY LOSS OF PROFITS, REVENUE, OR DATA, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES.

9.3 Aggregate Liability Cap. Except for (a) Provider's indemnification obligations under Section 9.1, (b) a Party's breach of its confidentiality obligations under Article 6, or (c) gross negligence or willful misconduct, each Party's aggregate cumulative liability arising out of or relating to this Agreement shall not exceed the greater of USD $250,000 or the total fees paid or payable by Customer during the twelve (12) months immediately preceding the event giving rise to liability.`,
  },
];

export const DEFAULT_GLOSSARY: GlossaryEntry[] = [
  {
    id: "gloss-1",
    sourceTerm: "Indemnify and hold harmless",
    targetTerm: "Indemnizar y mantener indemne",
    context: "Spanish commercial contracts — preserves dual protection duty",
  },
  {
    id: "gloss-2",
    sourceTerm: "Without prejudice",
    targetTerm: "प्रतिकूल प्रभाव डाले बिना (Without prejudice)",
    context: "Indian legal filings — preserves legal reservation of rights",
  },
  {
    id: "gloss-3",
    sourceTerm: "Gross negligence",
    targetTerm: "Faute lourde",
    context: "French civil/commercial equivalence",
  },
  {
    id: "gloss-4",
    sourceTerm: "Liquidated damages",
    targetTerm: "पूर्वनिर्धारित क्षतिपूर्ति",
    context: "Indian Contract Act Section 74 alignment",
  },
];
