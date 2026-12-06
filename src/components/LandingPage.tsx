import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Clock,
  Globe2,
  Lock,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import type { PricingConfig } from "../types";
import { LANGUAGES } from "../data/legalPresets";
import { GlobalLegalLogo } from "./GlobalLegalLogo";
import { CrossBorderTrainScene } from "./CrossBorderTrainScene";

interface LandingPageProps {
  pricing: PricingConfig;
  isSignedIn: boolean;
  onStartFreeTrial: () => void;
  onCustomerLogin: () => void;
  onOpenCustomerCases: () => void;
  onOpenTranslatorPortal: () => void;
  onOpenAdminPortal: () => void;
}

interface BlogArticle {
  id: string;
  category: string;
  readTime: string;
  date: string;
  title: string;
  excerpt: string;
  imageSrc: string;
  imageAlt: string;
  body: string[];
}

const LEGAL_BLOGS: BlogArticle[] = [
  {
    id: "first-true-accuracy-platform",
    category: "Platform Architecture",
    readTime: "4 min read",
    date: "March 2026",
    title: "Why We Built the First Legal Translation Platform With True Accuracy Verification",
    excerpt:
      "Traditional agencies take up to two weeks to quote and return a document—and generic AI tools give you zero proof of legal fidelity. Here is how independent blind back-translation sets a new standard.",
    imageSrc: "/src/assets/images/editorial_forensic_audit_1796524500922.jpg",
    imageAlt: "Open bound commercial contracts and silver fountain pen on a dark slate legal conference table",
    body: [
      "Legal translation carries consequences that ordinary text translation never faces. Substituting 'shall' with 'may', altering a limitation period, or dropping a single indemnity carve-out can invalidate an entire commercial agreement or court exhibit.",
      "Global Legal Translations is the first platform engineered from day one to pair instant automated legal translation with an independent forensic accuracy audit. Every translated contract, pleading, or resolution is immediately back-translated blind and audited across five legal dimensions: Obligation Fidelity, Terminology Precision, Numeric & Entity Integrity, Structural Alignment, and Back-Translation Convergence.",
      "Instead of waiting 14 days for manual agency quotations or guessing whether an automated draft is safe to file, counsel and individuals receive an exact true-accuracy score alongside clause-by-clause discrepancy notes in minutes—and can upgrade to a verified human specialist in one click whenever sworn court certification is required.",
    ],
  },
  {
    id: "24-hour-auto-deletion",
    category: "Client Confidentiality",
    readTime: "3 min read",
    date: "March 2026",
    title: "24-Hour Automatic Data Deletion: Protecting Privileged Legal Documents by Default",
    excerpt:
      "Your contracts, affidavits, and personal records should never sit indefinitely on third-party servers. Learn how our 24-hour automatic purge protects every customer file.",
    imageSrc: "/src/assets/images/editorial_data_vault_1796524499434.jpg",
    imageAlt: "Minimalist glass and limestone law archive corridor bathed in natural daylight",
    body: [
      "When law firms, businesses, and individuals upload legal files online, their biggest concern is data retention. Even encrypted files create unnecessary exposure if they remain stored indefinitely long after a filing deadline has passed.",
      "At Global Legal Translations, customer documents processed through our automated legal translation workspace are saved temporarily only so you can review, download, or upgrade them—and are governed by a strict 24-hour automatic deletion timer.",
      "Every customer can see the live 24-hour countdown inside their vault, trigger an immediate permanent purge at any moment, and rest assured that expired source documents and automated outputs are wiped automatically without manual intervention.",
    ],
  },
  {
    id: "choosing-human-certification",
    category: "Court & Regulatory Compliance",
    readTime: "5 min read",
    date: "March 2026",
    title: "Certified, Court-Certified, or Advocate Translation: Which Level Does Your Filing Need?",
    excerpt:
      "Not every document needs the same legal attestation. A plain-English guide to choosing the right certification tier for immigration, commercial contracts, and court submissions.",
    imageSrc: "/src/assets/images/editorial_court_seal_1796524499334.jpg",
    imageAlt: "Brushed brass legal seal beside bound cream cotton legal documents on a deep navy desk",
    body: [
      "Global Legal Translations organizes its verified human legal translator network into three clear tiers so clients and specialists work with complete clarity.",
      "Certified Translators handle business agreements, corporate resolutions, HR documents, and immigration records with a signed Certificate of Accuracy and Notary support. Court-Certified Translators are empaneled judicial linguists authorized to stamp official court registration numbers alongside Class 3 Digital Signature Certificates and Section 63 BSA (2023) compliance records.",
      "For high-stakes litigation, Supreme or High Court filings, and cross-border M&A agreements, our Advocate Translators bring dual Bar Council enrollment and legal-linguistic expertise so every clause remains enforceable across jurisdictions.",
    ],
  },
];

const INDIAN_LANGUAGE_CODES = new Set([
  "hi",
  "mr",
  "ta",
  "te",
  "bn",
  "gu",
  "kn",
  "ml",
  "pa",
  "ur",
]);

type LanguageFilter = "all" | "global" | "indian";

export const LandingPage: React.FC<LandingPageProps> = ({
  pricing,
  isSignedIn,
  onStartFreeTrial,
  onCustomerLogin,
  onOpenCustomerCases,
  onOpenTranslatorPortal,
  onOpenAdminPortal,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedBlogImages, setFailedBlogImages] = useState<Record<string, boolean>>({});
  const [activeArticle, setActiveArticle] = useState<BlogArticle | null>(null);
  const [languageFilter, setLanguageFilter] = useState<LanguageFilter>("all");
  const [languageSearch, setLanguageSearch] = useState("");

  const indianLanguages = useMemo(
    () => LANGUAGES.filter((l) => INDIAN_LANGUAGE_CODES.has(l.code)),
    []
  );
  const globalLanguages = useMemo(
    () => LANGUAGES.filter((l) => !INDIAN_LANGUAGE_CODES.has(l.code)),
    []
  );
  const languagePairCount = LANGUAGES.length * (LANGUAGES.length - 1);

  const visibleLanguages = useMemo(() => {
    const base =
      languageFilter === "indian"
        ? indianLanguages
        : languageFilter === "global"
          ? globalLanguages
          : LANGUAGES;
    const q = languageSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [languageFilter, languageSearch, indianLanguages, globalLanguages]);

  const leadArticle = LEGAL_BLOGS[0];
  const secondaryArticles = LEGAL_BLOGS.slice(1);

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0B1A33] flex flex-col">
      {/* Strict 3-Zone Executive Top Navigation Bar */}
      <header className="bg-white/92 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-6 h-[68px] flex items-center justify-between gap-8">
          <a
            href="#top"
            className="whitespace-nowrap shrink-0 focus:outline-none"
            aria-label="Global Legal Translations Home"
          >
            <GlobalLegalLogo variant="compact" />
          </a>

          <nav
            className="hidden md:flex items-center gap-8 text-[13.5px] font-medium text-slate-600"
            aria-label="Primary navigation"
          >
            <a
              href="#how-to-use"
              className="hover:text-[#0B2149] transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              How It Works
            </a>
            <a
              href="#languages"
              className="hover:text-[#0B2149] transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Languages
            </a>
            <a
              href="#blogs"
              className="hover:text-[#0B2149] transition-colors duration-150 whitespace-nowrap shrink-0"
            >
              Journal
            </a>
            <button
              type="button"
              onClick={onOpenTranslatorPortal}
              className="hover:text-[#0B2149] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Translator Portal
            </button>
            <button
              type="button"
              onClick={onOpenAdminPortal}
              className="hover:text-[#0B2149] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Admin Portal
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onCustomerLogin}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSignedIn ? "Open Portal" : "Customer Login"}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* 1. Editorial Hero & Architectural Introduction */}
        <section className="bg-white border-b border-slate-200/80">
          <div className="max-w-[1280px] mx-auto px-6 pt-14 pb-16 lg:pt-20 lg:pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-semibold text-[#B45309] tracking-wide">
                  First Legal Translation Platform With Forensic Accuracy Verification
                </p>

                <h1 className="mt-4 font-serif text-[clamp(2.4rem,4.1vw,3.65rem)] font-semibold tracking-[-0.025em] leading-[1.06] text-[#0B1A33] text-balance">
                  Instant legal translation, verified for true accuracy, erased in 24 hours.
                </h1>

                <p className="mt-6 text-[15.5px] leading-[1.7] text-slate-600 max-w-xl">
                  Global Legal Translations is the first platform engineered to replace 14-day agency quotation delays with immediate legal translation, independent blind back-translation accuracy scoring, optional sworn human certification, and automatic 24-hour customer data erasure.
                </p>

                <div className="mt-9 flex flex-wrap items-center gap-5">
                  <button
                    type="button"
                    onClick={onStartFreeTrial}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Start 200-Word Free Trial
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <a
                    href="#how-to-use"
                    className="inline-flex items-center gap-1.5 py-2 text-sm font-medium text-[#0B2149] hover:text-[#133266] border-b border-[#0B2149]/30 hover:border-[#0B2149] transition-colors duration-150 whitespace-nowrap shrink-0"
                  >
                    See How It Works
                  </a>
                </div>

                <div className="mt-7 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500">
                  <span>First 200 words translated free</span>
                  <span aria-hidden="true">·</span>
                  <span>Automatic 24-hour deletion</span>
                  <span aria-hidden="true">·</span>
                  <span>Court-admissible certification on demand</span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[340px] lg:min-h-[470px] rounded-xl overflow-hidden border border-slate-200/90 bg-[#0B2149] relative">
                  {!heroImgFailed ? (
                    <img
                      src="/src/assets/images/hero_legal_chambers_1796521032343.jpg"
                      alt="International legal conference chamber with bound contracts prepared for certified translation"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-10 text-white">
                      <Globe2 className="w-10 h-10 text-amber-400 mb-3" />
                      <p className="font-serif text-lg">Global Legal Translations</p>
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#071630]/95 via-[#071630]/65 to-transparent px-7 pb-7 pt-16 text-white">
                    <div className="flex flex-wrap items-end justify-between gap-4">
                      <div className="max-w-md">
                        <p className="text-xs font-medium text-amber-300/95">
                          Built for Law Firms, Enterprises &amp; Individuals
                        </p>
                        <p className="mt-1 font-serif text-base leading-snug text-white">
                          Every document receives an independent 5-factor true accuracy audit before download.
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono text-xl font-semibold text-white tabular-nums">
                          {LANGUAGES.length}
                        </div>
                        <div className="text-[11px] text-slate-300">Legal Languages</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Architectural 4-Column Proof Strip */}
            <div className="mt-14 pt-10 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-0 lg:divide-x lg:divide-slate-200">
              <div className="lg:pr-8">
                <div className="font-mono text-2xl font-semibold text-[#0B2149] tabular-nums">
                  {LANGUAGES.length} Languages
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {languagePairCount}+ bidirectional Indian court and global treaty language pairs.
                </p>
              </div>
              <div className="lg:px-8">
                <div className="font-mono text-2xl font-semibold text-[#0B2149] tabular-nums">
                  200 Words Free
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Test real legal fidelity with zero friction—then ₹{pricing.inrPerWord.toFixed(2)} or ${pricing.usdPerWord.toFixed(2)}/word.
                </p>
              </div>
              <div className="lg:px-8">
                <div className="font-mono text-2xl font-semibold text-[#0B2149] tabular-nums">
                  True Accuracy
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  First platform to run blind reverse-translation verification on every document.
                </p>
              </div>
              <div className="lg:pl-8">
                <div className="font-mono text-2xl font-semibold text-[#0B2149] tabular-nums">
                  24-Hour Erase
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Customer files stay available in your vault for 24 hours, then permanently auto-delete.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 1B. Innovative Interactive Moving Cross-Border Legal Train Showcase */}
        <section className="max-w-[1280px] mx-auto px-6 pt-12 pb-4">
          <CrossBorderTrainScene
            variant="hero"
            onStartTranslation={onStartFreeTrial}
            onOpenCaseDesk={onOpenCustomerCases}
          />
        </section>

        {/* 2. How to Use It — Editorial 4-Step Workflow */}
        <section id="how-to-use" className="max-w-[1280px] mx-auto px-6 py-20 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              <p className="text-xs font-semibold text-[#B45309] tracking-wide">
                How It Works
              </p>
              <h2 className="mt-3 font-serif text-[clamp(1.85rem,3vw,2.5rem)] font-semibold tracking-tight leading-[1.15] text-[#0B1A33]">
                Four deliberate steps from upload to verified filing
              </h2>
              <p className="mt-4 text-[15px] leading-relaxed text-slate-600">
                No email chains, no quotation queues, and no black-box drafts. Sign in to your Customer Portal to translate, audit, certify, and automatically purge your files on your own schedule.
              </p>

              <div className="mt-8 flex items-center gap-4">
                <button
                  type="button"
                  onClick={onCustomerLogin}
                  className="inline-flex items-center gap-2 px-5 py-3 text-xs font-semibold text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors duration-150 whitespace-nowrap cursor-pointer"
                >
                  Open Customer Login
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl divide-y divide-slate-200/80">
              {[
                {
                  step: "01",
                  title: "Upload Your Legal Instrument or Paste Clauses",
                  body: "Drop any PDF, DOCX, or contract excerpt. Source language is detected automatically and your exact word count and transparent total appear immediately—with your first 200 words translated free.",
                },
                {
                  step: "02",
                  title: "Receive Instant Translation & Forensic Accuracy Report",
                  body: "Numbered clauses, recitals, and defined terms stay intact while an independent blind back-translation evaluates Obligation Fidelity, Terminology Precision, Numeric Integrity, Structural Alignment, and Convergence.",
                },
                {
                  step: "03",
                  title: "Upgrade to Sworn Human Certification in One Click",
                  body: "When a court, registry, or counter-party requires sworn attestation, dispatch your document to a Certified Translator, Court-Certified Translator, or Bar Council Advocate with Class 3 DSC and Section 63 BSA compliance.",
                },
                {
                  step: "04",
                  title: "Download Before 24-Hour Automatic Customer Data Deletion",
                  body: "Review, copy, print, or download your saved work inside your encrypted Customer Vault for 24 hours. Once the 24-hour window expires—or whenever you click Purge Now—customer source and output files are wiped permanently.",
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="p-7 sm:p-8 flex items-start gap-6 hover:bg-slate-50/70 transition-colors duration-150"
                >
                  <span className="font-serif text-2xl font-semibold text-[#0B2149]/35 tabular-nums shrink-0 leading-none pt-0.5">
                    {item.step}.
                  </span>
                  <div>
                    <h3 className="text-[15.5px] font-semibold text-[#0B1A33]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">
                      {item.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Interactive Legal Languages Directory — 22 Languages & 462+ Pairs */}
        <section id="languages" className="bg-white border-y border-slate-200/80">
          <div className="max-w-[1280px] mx-auto px-6 py-20 lg:py-24">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 pb-10 border-b border-slate-200">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold text-[#B45309] tracking-wide">
                  Global &amp; Indian Judicial Coverage
                </p>
                <h2 className="mt-3 font-serif text-[clamp(1.85rem,3vw,2.5rem)] font-semibold tracking-tight leading-[1.15] text-[#0B1A33]">
                  We translate across {LANGUAGES.length} legal languages ({languagePairCount}+ pairs)
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
                  Calibrated for statutory drafting across Indian scheduled court languages and major global commercial, arbitration, and civil-law jurisdictions—with automatic source language detection.
                </p>
              </div>

              {/* Interactive Filter & Live Language Search */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  {(
                    [
                      { id: "all", label: `All (${LANGUAGES.length})` },
                      { id: "global", label: `Global (${globalLanguages.length})` },
                      { id: "indian", label: `Indian Courts (${indianLanguages.length})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setLanguageFilter(tab.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                        languageFilter === tab.id
                          ? "bg-white text-[#0B2149] shadow-xs"
                          : "text-slate-600 hover:text-[#0B2149]"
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
                    value={languageSearch}
                    onChange={(e) => setLanguageSearch(e.target.value)}
                    placeholder="Find a language..."
                    aria-label="Filter supported legal languages"
                    className="h-9 w-full sm:w-48 pl-8 pr-3 text-xs bg-[#F6F7F9] border border-slate-200 rounded-md text-[#0B1A33] placeholder:text-slate-400 focus:bg-white focus:border-[#0B2149]"
                  />
                </div>
              </div>
            </div>

            {visibleLanguages.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                No languages matched "{languageSearch}".{" "}
                <button
                  type="button"
                  onClick={() => {
                    setLanguageSearch("");
                    setLanguageFilter("all");
                  }}
                  className="text-[#0B2149] font-medium underline cursor-pointer"
                >
                  Show all {LANGUAGES.length} languages
                </button>
              </div>
            ) : (
              <div className="mt-10 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-6 gap-y-5">
                {visibleLanguages.map((lang) => {
                  const isIndian = INDIAN_LANGUAGE_CODES.has(lang.code);
                  return (
                    <div
                      key={lang.code}
                      className="py-3.5 border-b border-slate-200/80 flex flex-col justify-between"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold text-[#0B1A33]">
                          {lang.name}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 uppercase">
                          {lang.code}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="truncate">{lang.nativeName}</span>
                        <span className="text-[10.5px] text-slate-400 shrink-0">
                          {isIndian ? "India" : "Global"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 4. Legal-Tech Journal — Asymmetric Editorial Blog Showcase */}
        <section id="blogs" className="max-w-[1280px] mx-auto px-6 py-20 lg:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-10 border-b border-slate-200">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#B45309] tracking-wide">
                Legal-Tech Journal
              </p>
              <h2 className="mt-3 font-serif text-[clamp(1.85rem,3vw,2.5rem)] font-semibold tracking-tight leading-[1.15] text-[#0B1A33]">
                Insights &amp; Guides on Verified Legal Translation
              </h2>
              <p className="mt-3 text-[15px] text-slate-600">
                How independent blind back-translation, 24-hour customer data erasure, and tiered human certification work in practice.
              </p>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Lead Featured Story (7 Columns) */}
            <article className="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl overflow-hidden flex flex-col justify-between group">
              <div className="aspect-[16/10] bg-[#0B2149] overflow-hidden relative">
                {!failedBlogImages[leadArticle.id] ? (
                  <img
                    src={leadArticle.imageSrc}
                    alt={leadArticle.imageAlt}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedBlogImages((prev) => ({ ...prev, [leadArticle.id]: true }))
                    }
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 editorial-ease"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white/80">
                    <BookOpen className="w-8 h-8" />
                  </div>
                )}
              </div>

              <div className="p-7 sm:p-8 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-[#B45309]">{leadArticle.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{leadArticle.readTime}</span>
                    <span aria-hidden="true">·</span>
                    <span>{leadArticle.date}</span>
                  </div>
                  <h3 className="mt-3 font-serif text-2xl font-semibold leading-snug text-[#0B1A33] group-hover:text-[#0B2149]">
                    {leadArticle.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    {leadArticle.excerpt}
                  </p>
                </div>

                <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-400">Editorial Brief</span>
                  <button
                    type="button"
                    onClick={() => setActiveArticle(leadArticle)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B2149] hover:text-[#133266] cursor-pointer"
                  >
                    Read Full Article
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </article>

            {/* Companion Stories (5 Columns Stacked) */}
            <div className="lg:col-span-5 flex flex-col gap-8">
              {secondaryArticles.map((post) => (
                <article
                  key={post.id}
                  className="flex-1 bg-white border border-slate-200/90 rounded-xl overflow-hidden flex flex-col sm:flex-row lg:flex-col group"
                >
                  <div className="sm:w-44 lg:w-full aspect-[4/3] lg:aspect-[16/8] bg-[#0B2149] overflow-hidden shrink-0">
                    {!failedBlogImages[post.id] ? (
                      <img
                        src={post.imageSrc}
                        alt={post.imageAlt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedBlogImages((prev) => ({ ...prev, [post.id]: true }))
                        }
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300 editorial-ease"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-white/80">
                        <BookOpen className="w-7 h-7" />
                      </div>
                    )}
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-medium text-[#0B2149]">{post.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{post.readTime}</span>
                      </div>
                      <h3 className="mt-2.5 font-serif text-lg font-semibold leading-snug text-[#0B1A33]">
                        {post.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600 line-clamp-2">
                        {post.excerpt}
                      </p>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="text-slate-400">{post.date}</span>
                      <button
                        type="button"
                        onClick={() => setActiveArticle(post)}
                        className="inline-flex items-center gap-1 font-semibold text-[#0B2149] hover:text-[#133266] cursor-pointer"
                      >
                        Read Article
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Role-Separated Sovereign Navy Portal Access Band */}
        <section className="bg-[#0B2149] text-white">
          <div className="max-w-[1280px] mx-auto px-6 py-20">
            <div className="max-w-2xl pb-12 border-b border-white/12">
              <p className="text-xs font-semibold text-amber-300 tracking-wide">
                Dedicated Role-Separated Access
              </p>
              <h2 className="mt-3 font-serif text-[clamp(1.85rem,3vw,2.5rem)] font-semibold tracking-tight leading-[1.15] text-white">
                Select your portal to sign in securely
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Clients, verified legal linguists, and platform administrators operate in strictly separated portals backed by email-and-password or Google authentication.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-7 rounded-xl bg-white/[0.05] border border-white/12 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-amber-300">Clients &amp; Law Firms</p>
                  <h3 className="mt-2 font-serif text-xl font-semibold text-white">
                    Customer Portal &amp; Case Desk
                  </h3>
                  <p className="mt-2.5 text-[13px] leading-relaxed text-slate-300">
                    Translate documents at ₹{pricing.inrPerWord.toFixed(2)}/word after your 200-word free trial, inspect 5-factor true accuracy reports, and submit legal cases or issues for dedicated assistance.
                  </p>
                </div>
                <div className="mt-7 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={onCustomerLogin}
                    className="w-full py-3 px-4 text-xs font-semibold text-[#0B2149] bg-white rounded-md hover:bg-slate-100 transition-colors duration-150 cursor-pointer"
                  >
                    {isSignedIn ? "Open Customer Portal" : "Customer Login"}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenCustomerCases}
                    className="w-full py-2.5 px-4 text-xs font-medium text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
                  >
                    Submit a Case or Assistance Issue →
                  </button>
                </div>
              </div>

              <div className="p-7 rounded-xl bg-white/[0.05] border border-white/12 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-amber-300">Legal Linguists &amp; Advocates</p>
                  <h3 className="mt-2 font-serif text-xl font-semibold text-white">
                    Translator Portal
                  </h3>
                  <p className="mt-2.5 text-[13px] leading-relaxed text-slate-300">
                    Choose from our three official tracks—Certified Translator, Court-Certified Translator, or Advocate Translator—to verify credentials and certify legal filings.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenTranslatorPortal}
                  className="mt-7 w-full py-3 px-4 text-xs font-semibold text-white bg-white/10 border border-white/20 rounded-md hover:bg-white/15 transition-colors duration-150 cursor-pointer"
                >
                  Open Translator Portal
                </button>
              </div>

              <div className="p-7 rounded-xl bg-white/[0.05] border border-white/12 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-300">Governance &amp; Compliance</p>
                  <h3 className="mt-2 font-serif text-xl font-semibold text-white">
                    Admin Portal
                  </h3>
                  <p className="mt-2.5 text-[13px] leading-relaxed text-slate-300">
                    Separate executive console for translator credential approvals, pricing governance, certification job oversight, and immutable compliance audit logs.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenAdminPortal}
                  className="mt-7 w-full py-3 px-4 text-xs font-semibold text-white bg-transparent border border-white/25 rounded-md hover:bg-white/10 transition-colors duration-150 cursor-pointer"
                >
                  Admin Portal Login
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Authoritative Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-[1280px] mx-auto px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <GlobalLegalLogo variant="compact" />
            <p className="mt-2.5 text-xs text-slate-500 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" /> 24-Hour Automatic Customer Data Deletion
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3 h-3" /> Encrypted Storage
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> IT Act §2(d)/2(t) &amp; BSA 2023 §63
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-slate-600">
            <button
              type="button"
              onClick={onCustomerLogin}
              className="hover:text-[#0B2149] transition-colors cursor-pointer"
            >
              Customer Login
            </button>
            <button
              type="button"
              onClick={onOpenTranslatorPortal}
              className="hover:text-[#0B2149] transition-colors cursor-pointer"
            >
              Translator Portal
            </button>
            <button
              type="button"
              onClick={onOpenAdminPortal}
              className="hover:text-[#0B2149] transition-colors cursor-pointer"
            >
              Admin Portal
            </button>
            <a
              href="https://www.linkedin.com"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#0B2149] transition-colors"
            >
              LinkedIn
            </a>
            <a
              href="https://x.com"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#0B2149] transition-colors"
            >
              X
            </a>
          </div>
        </div>
      </footer>

      {/* Editorial Article Reader Modal */}
      {activeArticle && (
        <div
          className="fixed inset-0 z-50 bg-[#071630]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setActiveArticle(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-sm z-10">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-[#B45309]">{activeArticle.category}</span>
                <span aria-hidden="true">·</span>
                <span>{activeArticle.readTime}</span>
                <span aria-hidden="true">·</span>
                <span>{activeArticle.date}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                className="p-1.5 text-slate-400 hover:text-[#0B1A33] rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close article"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!failedBlogImages[activeArticle.id] && (
              <div className="aspect-[16/8] w-full bg-[#0B2149] overflow-hidden">
                <img
                  src={activeArticle.imageSrc}
                  alt={activeArticle.imageAlt}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            <div className="p-7 sm:p-9 space-y-6">
              <h2 className="font-serif text-2xl sm:text-[26px] font-semibold tracking-tight text-[#0B1A33] leading-snug">
                {activeArticle.title}
              </h2>
              <div className="space-y-4 font-serif text-[16px] leading-[1.8] text-slate-700">
                {activeArticle.body.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
              <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs text-slate-500">
                  Global Legal Translations Journal · {activeArticle.date}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveArticle(null);
                    onStartFreeTrial();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors cursor-pointer"
                >
                  Start 200-Word Free Trial
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
