import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  Scale,
  Shield,
  X,
} from "lucide-react";
import {
  auth,
  browserPopupRedirectResolver,
  firebaseOAuthClientId,
  formatAuthError,
  googleProvider,
  isEmbeddedIframe,
  isPopupAuthError,
  registerWithEmailPassword,
  requestPasswordReset,
  resendAccountVerification,
  signInWithEmailPassword,
  signInWithGoogleIdToken,
} from "./firebase";
import type {
  ActiveCertificationTier,
  GlossaryEntry,
  PricingConfig,
  UserAccount,
} from "./types";
import { CERTIFICATION_TIERS, DEFAULT_GLOSSARY } from "./data/legalPresets";
import {
  DEFAULT_PRICING_CONFIG,
  ensureUserAccount,
  getPricingConfig,
} from "./services/firestoreService";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { GlobalLegalLogo } from "./components/GlobalLegalLogo";
import { LandingPage } from "./components/LandingPage";
import { CustomerPortal, type CustomerTab } from "./components/CustomerPortal";
import { TranslatorPortal } from "./components/TranslatorPortal";
import { AdminDashboard } from "./components/AdminDashboard";

type PortalRoute = "landing" | "customer" | "translator" | "admin_login" | "admin";
type AuthModalMode = "customer" | "translator";
type EmailAuthTab = "signin" | "register" | "reset";

const STORAGE_GLOSSARY_KEY = "glt_legal_glossary_v2";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            use_fedcm_for_prompt?: boolean;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              type?: string;
              theme?: string;
              size?: string;
              text?: string;
              shape?: string;
              width?: number;
            }
          ) => void;
        };
      };
    };
  }
}

interface AuthCredentialsFormProps {
  portalLabel: string;
  allowRegistration: boolean;
  email: string;
  password: string;
  fullName: string;
  showPassword: boolean;
  authTab: EmailAuthTab;
  signingIn: boolean;
  syncingProfile: boolean;
  authError: string | null;
  authNotice: string | null;
  showNewTabHelp: boolean;
  embedded: boolean;
  gisReady: boolean;
  gisContainerRef: React.RefObject<HTMLDivElement | null>;
  firebaseUser: FirebaseUser | null;
  userAccount: UserAccount | null;
  isAdmin: boolean;
  isAdminScreen: boolean;
  onEmailChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onFullNameChange: (v: string) => void;
  onToggleShowPassword: () => void;
  onTabChange: (t: EmailAuthTab) => void;
  onEmailSubmit: (e: React.FormEvent) => void;
  onGooglePopupSignIn: () => void;
  onRetryProfileSync: () => void;
  onCheckEmailVerified: () => void;
  onResendVerification: () => void;
  onSignOut: () => void;
  onContinueCustomer?: () => void;
}

const AuthCredentialsForm: React.FC<AuthCredentialsFormProps> = ({
  portalLabel,
  allowRegistration,
  email,
  password,
  fullName,
  showPassword,
  authTab,
  signingIn,
  syncingProfile,
  authError,
  authNotice,
  showNewTabHelp,
  embedded,
  gisReady,
  gisContainerRef,
  firebaseUser,
  userAccount,
  isAdmin,
  isAdminScreen,
  onEmailChange,
  onPasswordChange,
  onFullNameChange,
  onToggleShowPassword,
  onTabChange,
  onEmailSubmit,
  onGooglePopupSignIn,
  onRetryProfileSync,
  onCheckEmailVerified,
  onResendVerification,
  onSignOut,
  onContinueCustomer,
}) => {
  const needsEmailVerification = Boolean(firebaseUser && !firebaseUser.emailVerified);

  if (needsEmailVerification && firebaseUser) {
    return (
      <div className="space-y-4">
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-md space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
            <Mail className="w-4 h-4" />
            Verify Your Email Address
          </div>
          <p className="text-xs text-amber-800 leading-relaxed">
            We sent a verification link to <strong>{firebaseUser.email}</strong>. Open that link in your inbox, then click the button below to activate your account.
          </p>
        </div>

        {authError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-[#B91C1C]">
            {authError}
          </div>
        )}
        {authNotice && (
          <div className="p-3 bg-green-50 border border-green-200 rounded text-xs text-[#15803D]">
            {authNotice}
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onCheckEmailVerified}
            disabled={syncingProfile}
            className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {syncingProfile ? "Checking verification..." : "I've Verified My Email"}
          </button>

          <button
            type="button"
            onClick={onResendVerification}
            disabled={signingIn}
            className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-xs font-medium text-[#0B2149] border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
          >
            Resend Verification Link
          </button>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Use a different email or sign in with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sign In / Create Account Mode Switch */}
      {allowRegistration && authTab !== "reset" && (
        <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => onTabChange("signin")}
            className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              authTab === "signin"
                ? "bg-white text-[#0B2149] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => onTabChange("register")}
            className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              authTab === "register"
                ? "bg-white text-[#0B2149] shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Create Account
          </button>
        </div>
      )}

      {authError && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-md space-y-2.5">
          <p className="text-xs text-[#B91C1C] leading-relaxed">{authError}</p>
          {(showNewTabHelp || embedded) && typeof window !== "undefined" && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0B2149] bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Open App in New Tab
            </a>
          )}
        </div>
      )}

      {authNotice && (
        <div className="p-3 bg-green-50 border border-green-200 rounded-md text-xs text-[#15803D] leading-relaxed">
          {authNotice}
        </div>
      )}

      {/* Email & Password Form */}
      <form onSubmit={onEmailSubmit} className="space-y-3">
        {authTab === "register" && allowRegistration && (
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Full Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => onFullNameChange(e.target.value)}
              placeholder="e.g., Priya Nair"
              required
              autoComplete="name"
              className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0B2149]"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Email Address
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            placeholder={isAdminScreen ? "admin@globallegaltranslations.com" : "you@example.com"}
            required
            autoComplete="email"
            className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0B2149]"
          />
        </div>

        {authTab !== "reset" && (
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-medium text-slate-700">
                Password
              </label>
              <button
                type="button"
                onClick={() => onTabChange("reset")}
                className="text-[11px] font-medium text-[#2563EB] hover:underline cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => onPasswordChange(e.target.value)}
                placeholder={
                  authTab === "register"
                    ? "Create a password (min. 8 characters)"
                    : "Enter your password"
                }
                required
                minLength={6}
                autoComplete={authTab === "register" ? "new-password" : "current-password"}
                className="w-full h-10 pl-3 pr-10 text-sm bg-white border border-slate-300 rounded-md focus:outline-none focus:border-[#0B2149]"
              />
              <button
                type="button"
                onClick={onToggleShowPassword}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={signingIn || syncingProfile}
          className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-medium text-white bg-[#0B2149] rounded-md hover:bg-[#133266] transition-colors disabled:opacity-50 cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" />
          {signingIn
            ? "Authenticating..."
            : syncingProfile
              ? "Opening workspace..."
              : authTab === "reset"
                ? "Send Password Reset Email"
                : authTab === "register"
                  ? `Create ${portalLabel} Account`
                  : `Sign In to ${portalLabel}`}
        </button>

        {authTab === "reset" && (
          <button
            type="button"
            onClick={() => onTabChange("signin")}
            className="w-full py-1 text-xs font-medium text-slate-600 hover:text-[#0B2149] cursor-pointer"
          >
            Back to Email &amp; Password Sign In
          </button>
        )}
      </form>

      {/* Divider + Google Sign-In */}
      {authTab !== "reset" && (
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] text-slate-400 uppercase tracking-wider">
              or continue with Google
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {firebaseOAuthClientId && (
            <div
              ref={gisContainerRef}
              className={`w-full flex justify-center ${gisReady ? "min-h-[42px]" : "min-h-0"}`}
            />
          )}

          <button
            type="button"
            onClick={onGooglePopupSignIn}
            disabled={signingIn || syncingProfile}
            className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
          >
            {userAccount ? "Switch Google Account" : "Sign In with Google Popup"}
          </button>
        </div>
      )}

      {/* Account Sync Recovery / Non-Admin Notice Controls */}
      {firebaseUser && !userAccount && (
        <button
          type="button"
          onClick={onRetryProfileSync}
          disabled={syncingProfile || signingIn}
          className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-xs font-medium text-[#0B2149] border border-slate-300 rounded-md hover:bg-slate-50 transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry Account Sync ({firebaseUser.email})
        </button>
      )}

      {userAccount && isAdminScreen && !isAdmin && onContinueCustomer && (
        <button
          type="button"
          onClick={onContinueCustomer}
          className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-xs font-medium text-[#0B2149] border border-slate-300 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
        >
          Continue to Customer Portal Instead
        </button>
      )}

      {(firebaseUser || userAccount) && (
        <button
          type="button"
          onClick={onSignOut}
          className="w-full py-1 text-xs font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
        >
          Sign out of {userAccount?.email || firebaseUser?.email}
        </button>
      )}
    </div>
  );
};

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  const [portal, setPortal] = useState<PortalRoute>("landing");
  const [intendedPortal, setIntendedPortal] = useState<PortalRoute>("customer");
  const [customerInitialTab, setCustomerInitialTab] = useState<CustomerTab>("translate");

  // Modal state for Customer Login & Translator Portal (3-tier selector -> login)
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>("customer");
  const [translatorStep, setTranslatorStep] = useState<"choose_tier" | "login">("choose_tier");
  const [selectedTranslatorTier, setSelectedTranslatorTier] =
    useState<ActiveCertificationTier>("court_certified");

  // Email & Password Form State (shared cleanly across Customer, Translator, and Admin portals)
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [fullNameInput, setFullNameInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authTab, setAuthTab] = useState<EmailAuthTab>("signin");

  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [showNewTabHelp, setShowNewTabHelp] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [syncingProfile, setSyncingProfile] = useState(false);
  const [gisReady, setGisReady] = useState(false);

  const intendedPortalRef = useRef<PortalRoute>("customer");
  const portalRef = useRef<PortalRoute>("landing");
  const gisContainerRef = useRef<HTMLDivElement | null>(null);
  const embedded = isEmbeddedIframe();

  useEffect(() => {
    intendedPortalRef.current = intendedPortal;
  }, [intendedPortal]);

  useEffect(() => {
    portalRef.current = portal;
  }, [portal]);

  const [pricing, setPricing] = useState<PricingConfig>(DEFAULT_PRICING_CONFIG);
  const [glossary, setGlossary] = useState<GlossaryEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_GLOSSARY_KEY);
      return saved ? JSON.parse(saved) : DEFAULT_GLOSSARY;
    } catch {
      return DEFAULT_GLOSSARY;
    }
  });

  useEffect(() => {
    getPricingConfig().then(setPricing).catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GLOSSARY_KEY, JSON.stringify(glossary));
    } catch {
      // Ignore storage quota errors
    }
  }, [glossary]);

  const syncSignedInUser = useCallback(
    async (
      fbUser: FirebaseUser,
      options?: { navigateToTarget?: boolean; targetOverride?: PortalRoute }
    ) => {
      if (!fbUser.email) {
        setAuthError(
          "Your account did not include a verified email address. Please sign in with a valid email."
        );
        return;
      }

      if (!fbUser.emailVerified) {
        setUserAccount(null);
        setIsAdmin(false);
        setIsSuperAdmin(false);
        return;
      }

      setSyncingProfile(true);
      setAuthError(null);
      setShowNewTabHelp(false);
      try {
        const result = await ensureUserAccount({
          uid: fbUser.uid,
          email: fbUser.email,
          displayName: fbUser.displayName || fbUser.email.split("@")[0] || "Legal User",
        });

        setUserAccount(result.user);
        setIsAdmin(result.isAdmin);
        setIsSuperAdmin(result.isSuperAdmin);

        const target = options?.targetOverride ?? intendedPortalRef.current;

        if ((target === "admin" || target === "admin_login") && !result.isAdmin) {
          if (options?.navigateToTarget) {
            setAuthError(
              `Signed in as ${result.user.email}, which does not have Admin Console privileges. Sign in with an authorized Admin account or continue to the Customer Portal.`
            );
            setPortal("admin_login");
          } else if (portalRef.current === "admin") {
            setPortal("customer");
          }
          return;
        }

        setShowAuthModal(false);
        if (options?.navigateToTarget) {
          if (target === "admin_login" || target === "admin") {
            setPortal("admin");
          } else if (target === "translator") {
            setPortal("translator");
          } else {
            setPortal("customer");
          }
        } else if (portalRef.current === "admin_login" && result.isAdmin) {
          setPortal("admin");
        }
      } catch (err) {
        setAuthError(formatAuthError(err));
      } finally {
        setSyncingProfile(false);
      }
    },
    []
  );

  // Register onAuthStateChanged once for the lifetime of the app
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setUserAccount(null);
        setIsAdmin(false);
        setIsSuperAdmin(false);
        setAuthReady(true);
        return;
      }

      await syncSignedInUser(fbUser, { navigateToTarget: false });
      setAuthReady(true);
    });
    return unsub;
  }, [syncSignedInUser]);

  // Mount Google Identity Services button whenever an Auth credentials view is visible
  const isAuthFormVisible =
    (showAuthModal &&
      (authModalMode === "customer" || translatorStep === "login") &&
      authTab !== "reset") ||
    (portal === "admin_login" && authTab !== "reset");

  useEffect(() => {
    if (!isAuthFormVisible || !firebaseOAuthClientId) return;

    let cancelled = false;
    let attempts = 0;

    const mountGisButton = () => {
      if (cancelled) return;
      const gsi = window.google?.accounts?.id;
      const container = gisContainerRef.current;
      if (!gsi || !container) {
        if (attempts < 20) {
          attempts += 1;
          window.setTimeout(mountGisButton, 250);
        }
        return;
      }

      try {
        container.innerHTML = "";
        gsi.initialize({
          client_id: firebaseOAuthClientId,
          use_fedcm_for_prompt: true,
          callback: async (response: { credential?: string }) => {
            if (!response.credential) return;
            setAuthError(null);
            setAuthNotice(null);
            setShowNewTabHelp(false);
            setSigningIn(true);
            try {
              const cred = await signInWithGoogleIdToken(response.credential);
              setFirebaseUser(cred.user);
              await syncSignedInUser(cred.user, {
                navigateToTarget: true,
                targetOverride: intendedPortalRef.current,
              });
            } catch (err) {
              setAuthError(formatAuthError(err));
              setShowNewTabHelp(embedded);
            } finally {
              setSigningIn(false);
            }
          },
        });

        gsi.renderButton(container, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          width: Math.min(368, Math.max(260, container.clientWidth || 350)),
        });
        setGisReady(true);
      } catch {
        setGisReady(false);
      }
    };

    mountGisButton();
    return () => {
      cancelled = true;
    };
  }, [isAuthFormVisible, embedded, syncSignedInUser]);

  const resetFormFeedback = () => {
    setAuthError(null);
    setAuthNotice(null);
    setShowNewTabHelp(false);
  };

  // Entry 1: Customer Login
  const handleOpenCustomerLogin = () => {
    resetFormFeedback();
    setCustomerInitialTab("translate");
    intendedPortalRef.current = "customer";
    setIntendedPortal("customer");

    if (userAccount) {
      setPortal("customer");
      return;
    }

    setAuthModalMode("customer");
    setAuthTab("signin");
    setShowAuthModal(true);
  };

  // Entry 1B: Customer Cases & Assistance Desk
  const handleOpenCustomerCases = () => {
    resetFormFeedback();
    setCustomerInitialTab("cases");
    intendedPortalRef.current = "customer";
    setIntendedPortal("customer");

    if (userAccount) {
      setPortal("customer");
      return;
    }

    setAuthModalMode("customer");
    setAuthTab("signin");
    setShowAuthModal(true);
  };

  // Entry 2: Translator Portal (ALWAYS presents the 3 options first!)
  const handleOpenTranslatorPortal = () => {
    resetFormFeedback();
    intendedPortalRef.current = "translator";
    setIntendedPortal("translator");
    setAuthModalMode("translator");
    setTranslatorStep("choose_tier");
    setAuthTab("signin");
    setShowAuthModal(true);
  };

  const handleChooseTranslatorTier = (tierId: ActiveCertificationTier) => {
    resetFormFeedback();
    setSelectedTranslatorTier(tierId);
    intendedPortalRef.current = "translator";
    setIntendedPortal("translator");

    if (userAccount) {
      setShowAuthModal(false);
      setPortal("translator");
      return;
    }

    setTranslatorStep("login");
  };

  // Entry 3: Dedicated Separate Admin Portal
  const handleOpenAdminPortal = () => {
    resetFormFeedback();
    setShowAuthModal(false);
    intendedPortalRef.current = "admin";
    setIntendedPortal("admin");
    setAuthTab("signin");

    if (userAccount && isAdmin) {
      setPortal("admin");
      return;
    }

    if (userAccount && !isAdmin) {
      setAuthError(
        `Currently signed in as ${userAccount.email}, which does not have Admin Console privileges. Sign in below with an authorized Admin account.`
      );
    }
    setPortal("admin_login");
  };

  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (signingIn) return;
    resetFormFeedback();
    setSigningIn(true);

    try {
      if (authTab === "reset") {
        if (!emailInput.trim()) {
          setAuthError("Enter your email address to receive a password reset link.");
          return;
        }
        await requestPasswordReset(emailInput);
        setAuthNotice(
          `Password reset link sent to ${emailInput.trim()}. Check your inbox and return here to sign in.`
        );
        setAuthTab("signin");
        return;
      }

      if (authTab === "register") {
        if (passwordInput.length < 8) {
          setAuthError("Please choose a password with at least 8 characters.");
          return;
        }
        const cred = await registerWithEmailPassword(
          fullNameInput,
          emailInput,
          passwordInput
        );
        setFirebaseUser(cred.user);
        setAuthNotice(
          `Account created for ${cred.user.email}. Please click the verification link sent to your inbox.`
        );
        return;
      }

      const cred = await signInWithEmailPassword(emailInput, passwordInput);
      setFirebaseUser(cred.user);
      if (!cred.user.emailVerified) {
        setAuthNotice("Please verify your email address to unlock your workspace.");
        return;
      }
      await syncSignedInUser(cred.user, {
        navigateToTarget: true,
        targetOverride: intendedPortalRef.current,
      });
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (signingIn) return;
    resetFormFeedback();
    setSigningIn(true);
    try {
      const credential = await signInWithPopup(
        auth,
        googleProvider,
        browserPopupRedirectResolver
      );
      setFirebaseUser(credential.user);
      await syncSignedInUser(credential.user, {
        navigateToTarget: true,
        targetOverride: intendedPortalRef.current,
      });
    } catch (err) {
      setAuthError(formatAuthError(err));
      if (isPopupAuthError(err)) {
        setShowNewTabHelp(true);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleCheckEmailVerified = async () => {
    const activeUser = auth.currentUser ?? firebaseUser;
    if (!activeUser) return;
    resetFormFeedback();
    setSyncingProfile(true);
    try {
      await activeUser.reload();
      await activeUser.getIdToken(true);
      const refreshed = auth.currentUser;
      if (!refreshed || !refreshed.emailVerified) {
        setAuthError(
          "Your email is not marked verified yet. Click the verification link in your inbox, then try again."
        );
        return;
      }
      setFirebaseUser(refreshed);
      await syncSignedInUser(refreshed, {
        navigateToTarget: true,
        targetOverride: intendedPortalRef.current,
      });
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setSyncingProfile(false);
    }
  };

  const handleResendVerification = async () => {
    const activeUser = auth.currentUser ?? firebaseUser;
    if (!activeUser) return;
    resetFormFeedback();
    setSigningIn(true);
    try {
      await resendAccountVerification(activeUser);
      setAuthNotice(`A fresh verification email was sent to ${activeUser.email}.`);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      setSigningIn(false);
    }
  };

  const handleRetryProfileSync = async () => {
    const activeUser = auth.currentUser ?? firebaseUser;
    if (!activeUser) {
      await handleGoogleSignIn();
      return;
    }
    await syncSignedInUser(activeUser, {
      navigateToTarget: true,
      targetOverride: intendedPortalRef.current,
    });
  };

  const handleSignOut = async () => {
    resetFormFeedback();
    await signOut(auth);
    setFirebaseUser(null);
    setUserAccount(null);
    setIsAdmin(false);
    setIsSuperAdmin(false);
    setShowAuthModal(false);
    setPasswordInput("");
    setPortal("landing");
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-center space-y-3">
          <GlobalLegalLogo variant="certificate" />
          <p className="text-xs text-slate-500">Initializing encrypted legal workspace...</p>
        </div>
      </div>
    );
  }

  const activeTranslatorTierMeta =
    CERTIFICATION_TIERS.find((t) => t.id === selectedTranslatorTier) ?? CERTIFICATION_TIERS[1];

  return (
    <>
      {/* DEDICATED SEPARATE ADMIN PORTAL LOGIN SCREEN */}
      {portal === "admin_login" ? (
        <div className="min-h-screen bg-gradient-to-b from-[#071630] via-[#0B2149] to-[#081A3A] flex flex-col">
          <header className="px-6 h-[68px] flex items-center justify-between border-b border-white/10">
            <button
              type="button"
              onClick={() => setPortal("landing")}
              className="inline-flex items-center gap-2 text-xs font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Main Website
            </button>
            <span className="text-xs text-slate-300 font-medium">
              Restricted Executive Console
            </span>
          </header>

          <main className="flex-1 flex items-center justify-center p-6">
            <div className="bg-white border border-slate-200/80 rounded-xl shadow-2xl max-w-md w-full p-8 sm:p-9 space-y-6">
              <div className="text-center space-y-3">
                <div className="flex justify-center">
                  <GlobalLegalLogo variant="certificate" />
                </div>
                <div>
                  <h1 className="font-serif text-xl font-semibold text-[#0B1A33]">
                    Admin &amp; Super Admin Portal
                  </h1>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    Authorized personnel only. Sign in with your Admin email and password or verified Admin Google account.
                  </p>
                </div>
              </div>

              <AuthCredentialsForm
                portalLabel="Admin Portal"
                allowRegistration={false}
                email={emailInput}
                password={passwordInput}
                fullName={fullNameInput}
                showPassword={showPassword}
                authTab={authTab === "register" ? "signin" : authTab}
                signingIn={signingIn}
                syncingProfile={syncingProfile}
                authError={authError}
                authNotice={authNotice}
                showNewTabHelp={showNewTabHelp}
                embedded={embedded}
                gisReady={gisReady}
                gisContainerRef={gisContainerRef}
                firebaseUser={firebaseUser}
                userAccount={userAccount}
                isAdmin={isAdmin}
                isAdminScreen={true}
                onEmailChange={setEmailInput}
                onPasswordChange={setPasswordInput}
                onFullNameChange={setFullNameInput}
                onToggleShowPassword={() => setShowPassword((v) => !v)}
                onTabChange={(t) => {
                  resetFormFeedback();
                  setAuthTab(t);
                }}
                onEmailSubmit={handleEmailAuthSubmit}
                onGooglePopupSignIn={handleGoogleSignIn}
                onRetryProfileSync={handleRetryProfileSync}
                onCheckEmailVerified={handleCheckEmailVerified}
                onResendVerification={handleResendVerification}
                onSignOut={handleSignOut}
                onContinueCustomer={() => {
                  resetFormFeedback();
                  setPortal("customer");
                }}
              />

              <p className="text-[11px] text-slate-500 text-center">
                All Admin sessions and credential verifications are recorded in immutable audit logs.
              </p>
            </div>
          </main>
        </div>
      ) : portal === "landing" || !userAccount ? (
        <LandingPage
          pricing={pricing}
          isSignedIn={Boolean(userAccount)}
          onStartFreeTrial={handleOpenCustomerLogin}
          onCustomerLogin={handleOpenCustomerLogin}
          onOpenCustomerCases={handleOpenCustomerCases}
          onOpenTranslatorPortal={handleOpenTranslatorPortal}
          onOpenAdminPortal={handleOpenAdminPortal}
        />
      ) : (
        <div className="min-h-screen bg-[#F6F7F9] text-[#0B1A33] flex flex-col">
          {/* Role-Separated Portal Top Navigation Bar */}
          <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 print:hidden">
            <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-6">
              <button
                type="button"
                onClick={() => setPortal("landing")}
                className="shrink-0 focus:outline-none cursor-pointer"
                title="Return to Main Website"
              >
                <GlobalLegalLogo variant="compact" />
              </button>

              <nav
                className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto"
                aria-label="Portal switcher"
              >
                <button
                  type="button"
                  onClick={() => setPortal("customer")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    portal === "customer"
                      ? "bg-[#0B2149] text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <FileCheck2 className="w-3.5 h-3.5" />
                  Customer Portal
                </button>
                <button
                  type="button"
                  onClick={() => setPortal("translator")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    portal === "translator"
                      ? "bg-[#0B2149] text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Briefcase className="w-3.5 h-3.5" />
                  Translator Portal
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setPortal("admin")}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      portal === "admin"
                        ? "bg-[#0B2149] text-white"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5" />
                    {isSuperAdmin ? "Super Admin" : "Admin Portal"}
                  </button>
                )}
              </nav>

              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden md:block text-right">
                  <div className="text-xs font-medium text-slate-900 leading-tight">
                    {userAccount.name}
                  </div>
                  <div className="text-[11px] text-slate-500 leading-tight">
                    {userAccount.email}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-7">
            {portal === "customer" && (
              <CustomerPortal
                user={userAccount}
                pricing={pricing}
                glossary={glossary}
                initialTab={customerInitialTab}
                onUserUpdated={setUserAccount}
                onAddGlossary={(entry) =>
                  setGlossary((prev) => [
                    { ...entry, id: `gloss-${Date.now()}` },
                    ...prev,
                  ])
                }
                onRemoveGlossary={(id) =>
                  setGlossary((prev) => prev.filter((g) => g.id !== id))
                }
                onSwitchToTranslatorApply={handleOpenTranslatorPortal}
              />
            )}

            {portal === "translator" && (
              <TranslatorPortal
                user={userAccount}
                isAdmin={isAdmin}
                pricing={pricing}
                initialTier={selectedTranslatorTier}
                onGoToAdmin={isAdmin ? () => setPortal("admin") : undefined}
              />
            )}

            {portal === "admin" && isAdmin && (
              <AdminDashboard
                user={userAccount}
                isSuperAdmin={isSuperAdmin}
                pricing={pricing}
                onPricingUpdated={setPricing}
              />
            )}
          </main>
        </div>
      )}

      {/* CUSTOMER LOGIN & TRANSLATOR 3-OPTION GATEWAY MODAL */}
      {showAuthModal && (
        <div
          className="fixed inset-0 z-50 bg-[#071630]/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowAuthModal(false)}
        >
          <div
            className={`bg-white border border-slate-200/90 rounded-xl shadow-2xl w-full max-h-[92vh] overflow-y-auto ${
              authModalMode === "translator" && translatorStep === "choose_tier"
                ? "max-w-2xl"
                : "max-w-md"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200/80 flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur-sm z-10">
              <GlobalLegalLogo variant="compact" />
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="p-1.5 text-slate-400 hover:text-[#0B1A33] rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* TRANSLATOR PORTAL STEP 1: CHOOSE FROM THE 3 OFFICIAL TRANSLATOR TRACKS */}
            {authModalMode === "translator" && translatorStep === "choose_tier" ? (
              <div className="p-7 space-y-6">
                <div>
                  <p className="text-xs font-semibold text-[#B45309] tracking-wide">
                    Translator Portal
                  </p>
                  <h2 className="mt-1.5 font-serif text-2xl font-semibold text-[#0B1A33]">
                    Select Your Legal Translator Track
                  </h2>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    Choose the certification tier that matches your legal credentials to sign in, complete KYC verification, and accept certified translation assignments.
                  </p>
                </div>

                <div className="space-y-3">
                  {CERTIFICATION_TIERS.map((tier, idx) => {
                    const Icon =
                      tier.id === "advocate"
                        ? Scale
                        : tier.id === "court_certified"
                          ? Award
                          : Briefcase;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => handleChooseTranslatorTier(tier.id)}
                        className="w-full p-5 text-left bg-[#F6F7F9] hover:bg-white border border-slate-200/90 hover:border-[#0B2149] rounded-xl transition-all duration-150 group cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex items-start gap-4">
                            <div className="w-10 h-10 rounded-lg bg-[#0B2149]/8 group-hover:bg-[#0B2149] text-[#0B2149] group-hover:text-white flex items-center justify-center shrink-0 mt-0.5 transition-colors duration-150">
                              <Icon className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                                Option 0{idx + 1} · {tier.badge}
                              </div>
                              <div className="mt-0.5 font-serif text-base font-semibold text-[#0B1A33] group-hover:text-[#0B2149]">
                                {tier.title}
                              </div>
                              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                                {tier.description}
                              </p>
                              <div className="mt-2 text-[11px] text-slate-500">
                                Scope: <span className="text-slate-700 font-medium">{tier.bestFor}</span>
                              </div>
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0B2149] group-hover:translate-x-0.5 transition-all shrink-0 mt-2" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* CUSTOMER LOGIN OR TRANSLATOR STEP 2 LOGIN */
              <div className="p-7 space-y-5">
                {authModalMode === "translator" && (
                  <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
                    <div>
                      <div className="text-[11px] text-slate-500">Selected Translator Track</div>
                      <div className="text-xs font-semibold text-[#0B2149]">
                        {activeTranslatorTierMeta.title} · {activeTranslatorTierMeta.badge}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        resetFormFeedback();
                        setTranslatorStep("choose_tier");
                      }}
                      className="text-xs font-medium text-[#2563EB] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Change Track
                    </button>
                  </div>
                )}

                <div>
                  <h2 className="font-serif text-xl font-semibold text-[#0B1A33]">
                    {authModalMode === "translator"
                      ? `${activeTranslatorTierMeta.title} Sign-In`
                      : "Customer Portal Sign-In"}
                  </h2>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    {authModalMode === "translator"
                      ? "Sign in with your email and password or Google account to complete KYC verification, Email OTP, and NDA e-signing."
                      : "Sign in to claim your 200-word free legal translation trial, view true accuracy reports, and manage your 24-hour auto-deleting vault."}
                  </p>
                </div>

                <AuthCredentialsForm
                  portalLabel={
                    authModalMode === "translator" ? "Translator Portal" : "Customer Portal"
                  }
                  allowRegistration={true}
                  email={emailInput}
                  password={passwordInput}
                  fullName={fullNameInput}
                  showPassword={showPassword}
                  authTab={authTab}
                  signingIn={signingIn}
                  syncingProfile={syncingProfile}
                  authError={authError}
                  authNotice={authNotice}
                  showNewTabHelp={showNewTabHelp}
                  embedded={embedded}
                  gisReady={gisReady}
                  gisContainerRef={gisContainerRef}
                  firebaseUser={firebaseUser}
                  userAccount={userAccount}
                  isAdmin={isAdmin}
                  isAdminScreen={false}
                  onEmailChange={setEmailInput}
                  onPasswordChange={setPasswordInput}
                  onFullNameChange={setFullNameInput}
                  onToggleShowPassword={() => setShowPassword((v) => !v)}
                  onTabChange={(t) => {
                    resetFormFeedback();
                    setAuthTab(t);
                  }}
                  onEmailSubmit={handleEmailAuthSubmit}
                  onGooglePopupSignIn={handleGoogleSignIn}
                  onRetryProfileSync={handleRetryProfileSync}
                  onCheckEmailVerified={handleCheckEmailVerified}
                  onResendVerification={handleResendVerification}
                  onSignOut={handleSignOut}
                />

                <div className="pt-1 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>Customer files auto-delete in 24 hours</span>
                  {embedded && typeof window !== "undefined" && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#2563EB] hover:underline whitespace-nowrap shrink-0"
                    >
                      Open in new tab
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
