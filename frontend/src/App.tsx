import { useCallback, useEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  BookOpen,
  Building2,
  Check,
  ChevronDown,
  ClipboardList,
  CreditCard,
  Download,
  HeartHandshake,
  Landmark,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  Moon,
  PieChart,
  PiggyBank,
  RotateCcw,
  Settings,
  Shield,
  SlidersHorizontal,
  Square,
  Sun,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { AccessibilityDrawer } from "./components/AccessibilityDrawer";
import { AccessibleOnboardingModal } from "./components/AccessibleOnboardingModal";
import { GslInterpreterWidget } from "./components/GslInterpreterWidget";
import { LoginScreen } from "./components/LoginScreen";
import { CreditCoverTab } from "./components/entrepreneur/CreditCoverTab";
import { PassportTab } from "./components/entrepreneur/PassportTab";
import { PrivacyTab } from "./components/entrepreneur/PrivacyTab";
import { RecordsTab } from "./components/entrepreneur/RecordsTab";
import { SaveSusuTab } from "./components/entrepreneur/SaveSusuTab";
import { AdminPortal, type AdminSection } from "./components/portals/AdminPortal";
import { DacfPortal } from "./components/portals/DacfPortal";
import { LenderPortal } from "./components/portals/LenderPortal";
import { AccessibilityProvider, useAccessibility } from "./context/AccessibilityContext";
import { usePwaInstall } from "./hooks/usePwaInstall";
import { api } from "./lib/api";
import type { EntrepreneurDashboard, Persona } from "./types/carevia";

type EntrepreneurTab = "passport" | "save" | "records" | "credit" | "privacy";

const ADMIN_NAV_ITEMS: {
  id: AdminSection;
  label: string;
  sub: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: "dashboard", label: "Dashboard", sub: "Ecosystem Summary Metrics & Individual Progress Charts", icon: LayoutDashboard },
  { id: "users", label: "User Management", sub: "Registered Accounts, District/Status Filters, KYC & Roles", icon: Users },
  { id: "partners", label: "Partner Management", sub: "Licensed Lenders, MoMo Providers, DACF Committees & OPDs", icon: Building2 },
  { id: "loans", label: "Loans & Credit", sub: "Portfolio Oversight & 35/25/20/10/10 Explainable Scorecard", icon: CreditCard },
  { id: "savings", label: "Savings", sub: "Partner-Held Individual Goals & Digital Susu / VSLA Pools", icon: PiggyBank },
  { id: "dacf", label: "Disability Fund", sub: "DACF Grant Oversight & Credit Graduation Tracking", icon: Landmark },
  { id: "complaints", label: "Complaints & Support", sub: "SLA Tracking, Escalation, Resolution & Accessible Alerts", icon: MessageSquareWarning },
  { id: "impact", label: "Impact & Reports", sub: "Anonymised Inclusion Breakdowns & Fairness Monitoring", icon: PieChart },
  { id: "content", label: "Content & Accessibility", sub: "EN/Dagbani Translations, GSL Videos & WCAG 2.2 AA/AAA", icon: BookOpen },
  { id: "audit", label: "Audit Logs", sub: "Tamper-Evident Administrative & Consent Action Trail", icon: ClipboardList },
  { id: "settings", label: "Settings", sub: "Locked Ethical, Non-Discrimination & RBAC Guardrails", icon: Settings },
];

function getInitials(name: string): string {
  const parts = name.replace(/^(Dr\.|Mrs\.|Mr\.|Ms\.)\s*/i, "").trim().split(/\s+/);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase();
}

function CareviaShell() {
  const {
    settings,
    theme,
    isSpeaking,
    t,
    toast,
    dismissToast,
    hydrateFromUser,
    updateSetting,
    toggleTheme,
    sendToGsl,
    speak,
    stopSpeaking,
    announce,
  } = useAccessibility();

  const [personas, setPersonas] = useState<Persona[]>([]);
  const [activePersona, setActivePersona] = useState<Persona | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [dashboard, setDashboard] = useState<EntrepreneurDashboard | null>(null);
  const [activeTab, setActiveTab] = useState<EntrepreneurTab>("passport");
  const [adminSection, setAdminSection] = useState<AdminSection>("dashboard");
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);

  const [showOnboarding, setShowOnboarding] = useState(false);
  const [showA11yDrawer, setShowA11yDrawer] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showAccountMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowAccountMenu(false);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setShowAccountMenu(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onMouseDown);
    };
  }, [showAccountMenu]);

  const { isInstalled, promptInstall } = usePwaInstall();

  const handleInstallApp = useCallback(async () => {
    const result = await promptInstall();
    if (result === "accepted") {
      announce("Carevia Installed", "Carevia has been added as a standalone app on your device.", "success");
    } else if (result === "manual") {
      announce(
        "Install Carevia in Chrome",
        "Click the Install App icon on the right side of Chrome's address bar (or Chrome Menu → Cast, save, and share → Install Carevia).",
        "info"
      );
    }
  }, [announce, promptInstall]);

  const loadPersonas = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    try {
      const list = await api.listPersonas();
      setPersonas(list);
      return list;
    } catch (err) {
      setApiError(
        err instanceof Error
          ? err.message
          : "Could not reach Carevia API on port 8000."
      );
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPersonas();
  }, [loadPersonas]);

  const refreshActiveEntrepreneur = useCallback(async () => {
    if (!activePersona || activePersona.role !== "entrepreneur") return;
    const data = await api.getDashboard(activePersona.id);
    setDashboard(data);
  }, [activePersona]);

  const signInAs = useCallback(
    async (persona: Persona) => {
      if (persona.is_active === false) {
        announce(
          "Account Suspended",
          `${persona.full_name}'s account is currently suspended by Super Admin.`,
          "warning"
        );
        return;
      }
      setActivePersona(persona);
      setIsAuthenticated(true);
      setShowAccountMenu(false);
      hydrateFromUser(persona.id, persona.accessibility);
      setActiveTab("passport");
      setAdminSection("dashboard");

      if (persona.role === "entrepreneur") {
        try {
          const data = await api.getDashboard(persona.id);
          setDashboard(data);
          announce(
            `Signed in as ${persona.full_name}`,
            `Trust Score ${data.trust_passport.score}/100 (${data.trust_passport.band}). Linked ${data.wallet?.provider ?? "MoMo"} balance: GHS ${data.wallet?.simulated_balance.toFixed(2) ?? "0.00"}.`,
            "info",
            persona.accessibility.audio_guide
          );
        } catch (err) {
          setApiError(err instanceof Error ? err.message : "Failed to load account");
        }
      } else {
        setDashboard(null);
        announce(
          `Signed in as ${persona.full_name}`,
          persona.role === "admin"
            ? "Carevia Platform Admin & Fairness Governance Console opened."
            : persona.role === "lender"
              ? "Bonzali Rural Bank underwriting workspace open. Disability fields stripped at API boundary."
              : "Tamale Metropolitan DACF workspace open.",
          "info"
        );
      }
    },
    [announce, hydrateFromUser]
  );

  const handleResetDemo = async () => {
    setIsResetting(true);
    try {
      await api.resetDemo();
      const refreshed = await loadPersonas();
      if (isAuthenticated && activePersona) {
        const same = refreshed.find((u) => u.id === activePersona.id) || refreshed[0];
        if (same) await signInAs(same);
      }
      announce(
        "Demo Environment Reset",
        "All seeded personas, balances, and scores have been restored.",
        "success"
      );
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Could not reset demo");
    } finally {
      setIsResetting(false);
      setShowAccountMenu(false);
    }
  };

  const buildScreenSummary = useCallback(
    (tab: EntrepreneurTab): string => {
      if (!isAuthenticated || !activePersona) {
        return "Carevia sign in screen. Enter your phone number and 4 digit PIN, or select a demo account.";
      }
      if (activePersona.role === "admin") {
        return `${activePersona.full_name}, Carevia Platform Administration and Fairness Governance console.`;
      }
      if (activePersona.role === "lender") {
        return `${activePersona.full_name}, Bonzali Rural Bank underwriting portal. Applicant disability data is redacted at the API layer.`;
      }
      if (activePersona.role === "dacf_officer") {
        return `${activePersona.full_name}, Tamale District Disability Fund portal tracking grant recipients graduating to formal credit.`;
      }
      if (!dashboard) {
        return `Loading ${activePersona.full_name}'s Carevia account.`;
      }

      const p = dashboard.trust_passport;
      const w = dashboard.wallet;
      const cf = p.cashflow_summary;

      switch (tab) {
        case "passport":
          return (
            `Financial Passport for ${activePersona.full_name}. ` +
            `Linked ${w?.provider ?? "Mobile Money"} balance is ${w?.simulated_balance.toFixed(2) ?? "0"} Ghana Cedis. ` +
            `Fair Trust Score ${p.score} out of 100, ${p.band}. Disability weight zero percent. ` +
            `Pre-qualified credit limit up to ${p.max_recommended_loan} Ghana Cedis.`
          );
        case "save": {
          const totalSaved = dashboard.savings_goals.reduce((sum, g) => sum + g.current_amount, 0);
          return (
            `Savings and Digital Susu. Total personal savings ${totalSaved.toFixed(2)} Ghana Cedis across ${dashboard.savings_goals.length} goals. ` +
            `Available ${w?.provider ?? "Mobile Money"} balance is ${w?.simulated_balance.toFixed(2) ?? "0"} Ghana Cedis. ` +
            `${dashboard.susu_groups.length} group-endorsed Digital Susu ledgers available.`
          );
        }
        case "records":
          return (
            `Daily Bookkeeping. Verified Mobile Money inflows and logged sales total ${(cf.verified_momo_inflows + cf.logged_sales).toFixed(0)} Ghana Cedis. ` +
            `Operating expenses ${cf.business_expenses.toFixed(0)} Ghana Cedis. ` +
            `Protected disability access costs ${cf.protected_access_costs.toFixed(0)} Ghana Cedis, excluded from score penalties.`
          );
        case "credit":
          return (
            `Fair Credit and Micro-Insurance. Pre-qualified limit up to ${p.max_recommended_loan} Ghana Cedis, with a safe monthly instalment ceiling of ${p.safe_monthly_instalment.toFixed(0)} Ghana Cedis. ` +
            `You have ${dashboard.loans.length} credit applications and ${dashboard.insurance_policies.length} active micro-insurance policies.`
          );
        case "privacy":
          return (
            `Privacy, Consent and Trusted Assistant. Your disability status is locked private with zero percent credit weight. ` +
            `Trusted assistant permission is set to ${activePersona.trusted_assistant.assistant_permission.replace("_", " ")}.`
          );
      }
    },
    [activePersona, dashboard, isAuthenticated]
  );

  const handleSelectTab = useCallback(
    (nextTab: EntrepreneurTab) => {
      setActiveTab(nextTab);
      const summary = buildScreenSummary(nextTab);
      if (settings.audio_guide) {
        speak(summary, true);
      }
      if (settings.sign_language_mode) {
        sendToGsl(summary);
      }
    },
    [buildScreenSummary, sendToGsl, settings.audio_guide, settings.sign_language_mode, speak]
  );

  const handleReadScreen = useCallback(() => {
    speak(buildScreenSummary(activeTab), true);
  }, [activeTab, buildScreenSummary, speak]);

  const activeA11yCount = [
    settings.audio_guide,
    settings.sign_language_mode,
    settings.high_contrast,
    settings.easy_read,
    settings.text_scale > 100,
    settings.language === "dag",
  ].filter(Boolean).length;

  const tabMeta: Record<EntrepreneurTab, { title: string; sub: string }> = {
    passport: { title: t("tabPassportTitle"), sub: t("tabPassportSub") },
    save: { title: t("tabSaveTitle"), sub: t("tabSaveSub") },
    records: { title: t("tabRecordsTitle"), sub: t("tabRecordsSub") },
    credit: { title: t("tabCreditTitle"), sub: t("tabCreditSub") },
    privacy: { title: t("tabPrivacyTitle"), sub: t("tabPrivacySub") },
  };

  return (
    <>
      {!isAuthenticated || !activePersona ? (
        <LoginScreen
          personas={personas}
          loading={loading}
          error={apiError}
          onLogin={signInAs}
          onOpenRegister={() => setShowOnboarding(true)}
          onOpenAccessibility={() => setShowA11yDrawer(true)}
          onInstallApp={handleInstallApp}
          showInstallButton={!isInstalled}
          onRetry={() => void loadPersonas()}
        />
      ) : (
        <div className="workspace-layout">
          {/* Institutional Left Sidebar (Desktop) */}
          <aside className="sidebar" aria-label="Primary Navigation">
            <div className="sidebar-brand">
              <div className="brand-wordmark">
                <div className="brand-square" aria-hidden="true">
                  <Check size={18} strokeWidth={3} />
                </div>
                <div className="brand-text-group">
                  <span className="brand-title">Carevia</span>
                  <span className="brand-caption">
                    {activePersona.role === "admin"
                      ? "Platform Admin"
                      : activePersona.role === "lender"
                        ? "Partner Bank Portal"
                        : activePersona.role === "dacf_officer"
                          ? "DACF Impact Portal"
                          : "Financial Passport"}
                  </span>
                </div>
              </div>
            </div>

            <span className="sidebar-section-label">
              {activePersona.role === "entrepreneur" ? t("accountSection") : t("workspaceSection")}
            </span>

            <nav className="sidebar-nav">
              {activePersona.role === "entrepreneur" ? (
                <>
                  <button
                    type="button"
                    data-silent-click="true"
                    className={`sidebar-link ${activeTab === "passport" ? "active" : ""}`}
                    onClick={() => handleSelectTab("passport")}
                  >
                    <LayoutDashboard size={17} aria-hidden="true" />
                    <span>{t("navHome")}</span>
                  </button>
                  <button
                    type="button"
                    data-silent-click="true"
                    className={`sidebar-link ${activeTab === "save" ? "active" : ""}`}
                    onClick={() => handleSelectTab("save")}
                  >
                    <PiggyBank size={17} aria-hidden="true" />
                    <span>{t("navSave")}</span>
                  </button>
                  <button
                    type="button"
                    data-silent-click="true"
                    className={`sidebar-link ${activeTab === "records" ? "active" : ""}`}
                    onClick={() => handleSelectTab("records")}
                  >
                    <ClipboardList size={17} aria-hidden="true" />
                    <span>{t("navRecords")}</span>
                  </button>
                  <button
                    type="button"
                    data-silent-click="true"
                    className={`sidebar-link ${activeTab === "credit" ? "active" : ""}`}
                    onClick={() => handleSelectTab("credit")}
                  >
                    <HeartHandshake size={17} aria-hidden="true" />
                    <span>{t("navCredit")}</span>
                  </button>
                  <button
                    type="button"
                    data-silent-click="true"
                    className={`sidebar-link ${activeTab === "privacy" ? "active" : ""}`}
                    onClick={() => handleSelectTab("privacy")}
                  >
                    <Shield size={17} aria-hidden="true" />
                    <span>{t("navPrivacy")}</span>
                  </button>
                </>
              ) : activePersona.role === "admin" ? (
                <>
                  {ADMIN_NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`sidebar-link ${adminSection === item.id ? "active" : ""}`}
                        onClick={() => setAdminSection(item.id)}
                      >
                        <Icon size={17} aria-hidden="true" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </>
              ) : activePersona.role === "lender" ? (
                <button type="button" className="sidebar-link active">
                  <Building2 size={17} aria-hidden="true" />
                  <span>{t("navUnderwriting")}</span>
                </button>
              ) : (
                <button type="button" className="sidebar-link active">
                  <Landmark size={17} aria-hidden="true" />
                  <span>{t("navDacfPipeline")}</span>
                </button>
              )}
            </nav>

            <div className="sidebar-footer">
              <div className="sidebar-user-card">
                <span className="avatar-circle" aria-hidden="true">
                  {getInitials(activePersona.full_name)}
                </span>
                <div className="sidebar-user-meta">
                  <strong>{activePersona.full_name}</strong>
                  <span>{activePersona.district}</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ justifyContent: "flex-start" }}
                onClick={() => {
                  setIsAuthenticated(false);
                  setShowAccountMenu(false);
                }}
              >
                <LogOut size={15} aria-hidden="true" />
                <span>{t("signOutBtn")}</span>
              </button>
            </div>
          </aside>

          {/* Main Workspace Column */}
          <div className="workspace-main-col">
            <header className="topbar">
              <div className="topbar-left">
                <div className="brand-square mobile-brand-only" aria-hidden="true">
                  <Check size={16} strokeWidth={3} />
                </div>
                <div className="page-breadcrumb">
                  <h1 className="page-title-bar">
                    {activePersona.role === "entrepreneur"
                      ? tabMeta[activeTab].title
                      : activePersona.role === "admin"
                        ? `Super Admin · ${ADMIN_NAV_ITEMS.find((i) => i.id === adminSection)?.label ?? "Dashboard"}`
                        : activePersona.role === "lender"
                          ? t("tabLenderTitle")
                          : t("tabDacfTitle")}
                  </h1>
                  <p className="page-sub-bar">
                    {activePersona.role === "entrepreneur"
                      ? tabMeta[activeTab].sub
                      : activePersona.role === "admin"
                        ? (ADMIN_NAV_ITEMS.find((i) => i.id === adminSection)?.sub ?? "Ecosystem Oversight")
                        : activePersona.role === "lender"
                          ? t("tabLenderSub")
                          : t("tabDacfSub")}
                  </p>
                </div>
              </div>

              <div className="topbar-right">
                <button
                  type="button"
                  className="icon-btn"
                  onClick={toggleTheme}
                  aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                  title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                >
                  {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
                </button>

                <button
                  type="button"
                  data-silent-click="true"
                  className={`btn btn-sm ${settings.audio_guide ? "btn-primary" : "btn-ghost"}`}
                  aria-pressed={settings.audio_guide}
                  onClick={() =>
                    updateSetting(
                      "audio_guide",
                      !settings.audio_guide,
                      !settings.audio_guide
                        ? "Voice Guide turned on. Every click, tab, and dashboard balance will now be spoken aloud."
                        : "Voice Guide turned off."
                    )
                  }
                  title="Toggle click-to-voice audio guide across the entire app"
                >
                  {settings.audio_guide ? (
                    <Volume2 size={15} aria-hidden="true" />
                  ) : (
                    <VolumeX size={15} aria-hidden="true" />
                  )}
                  <span>{settings.audio_guide ? t("voiceOn") : t("voiceOff")}</span>
                </button>

                <button
                  type="button"
                  data-silent-click="true"
                  className="btn btn-ghost btn-sm"
                  onClick={() => (isSpeaking ? stopSpeaking() : handleReadScreen())}
                  title={isSpeaking ? t("stopBtn") : t("readView")}
                >
                  {isSpeaking ? (
                    <Square size={14} aria-hidden="true" />
                  ) : (
                    <Volume2 size={15} aria-hidden="true" />
                  )}
                  <span>{isSpeaking ? t("stopBtn") : t("readView")}</span>
                </button>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm a11y-trigger-btn"
                  onClick={() => setShowA11yDrawer(true)}
                >
                  <SlidersHorizontal size={15} aria-hidden="true" />
                  <span>{t("accessibilityBtn")}</span>
                  {activeA11yCount > 0 && (
                    <span className="a11y-active-count">{activeA11yCount}</span>
                  )}
                </button>

                {/* Clean Account Switcher Popover */}
                <div className="account-popover-wrap" ref={accountMenuRef}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowAccountMenu((v) => !v)}
                    aria-expanded={showAccountMenu}
                  >
                    <span className="avatar-circle" style={{ width: 24, height: 24, fontSize: "0.68rem" }}>
                      {getInitials(activePersona.full_name)}
                    </span>
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>

                  {showAccountMenu && (
                    <div className="account-dropdown" role="menu">
                      <div className="account-dropdown-label">{t("switchDemoAccount")}</div>
                      {personas.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className={`account-dropdown-item ${p.id === activePersona.id ? "active" : ""}`}
                          onClick={() => void signInAs(p)}
                        >
                          <div>
                            <div style={{ fontSize: "0.84rem" }}>{p.full_name}</div>
                            <div style={{ fontSize: "0.72rem", color: "var(--ink-500)" }}>
                              {p.role === "admin"
                                ? "Platform Administrator"
                                : p.role === "lender"
                                  ? "Rural Bank Officer"
                                  : p.role === "dacf_officer"
                                    ? "DACF Officer"
                                    : `${p.district} · ${p.business_type}`}
                            </div>
                          </div>
                          {p.id === activePersona.id && <Check size={15} aria-hidden="true" />}
                        </button>
                      ))}

                      <div style={{ borderTop: "1px solid var(--border)", margin: "6px 0" }} />

                      {!isInstalled && (
                        <button
                          type="button"
                          className="account-dropdown-item"
                          onClick={() => {
                            setShowAccountMenu(false);
                            void handleInstallApp();
                          }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "0.82rem" }}>
                            <Download size={15} aria-hidden="true" /> {t("installApp")}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        className="account-dropdown-item"
                        onClick={() => {
                          setShowAccountMenu(false);
                          setShowOnboarding(true);
                        }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "0.82rem" }}>
                          <UserPlus size={15} aria-hidden="true" /> {t("openNewAccount")}
                        </span>
                      </button>

                      <button
                        type="button"
                        className="account-dropdown-item"
                        disabled={isResetting}
                        onClick={handleResetDemo}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "0.82rem" }}>
                          <RotateCcw size={15} aria-hidden="true" />{" "}
                          {isResetting ? t("resetting") : t("resetDemoData")}
                        </span>
                      </button>

                      <button
                        type="button"
                        className="account-dropdown-item"
                        onClick={() => {
                          setIsAuthenticated(false);
                          setShowAccountMenu(false);
                        }}
                      >
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: "0.82rem" }}>
                          <LogOut size={15} aria-hidden="true" /> {t("returnToSignIn")}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </header>

            <main id="main-content" className="workspace-content">
              {(settings.audio_guide || settings.sign_language_mode || settings.easy_read || settings.language === "dag") && (
                <div className="a11y-context-strip" style={{ marginBottom: 18 }} role="region" aria-label={t("activeA11yProfile")}>
                  <div>
                    <strong>{t("activeA11yProfile")}:</strong>{" "}
                    {[
                      settings.audio_guide && t("voiceOn"),
                      settings.sign_language_mode && "GSL",
                      settings.high_contrast && "WCAG AAA",
                      settings.easy_read && t("a11yEasyReadTitle"),
                      settings.text_scale > 100 && `${settings.text_scale}%`,
                      settings.language === "dag" && "Dagbani",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowA11yDrawer(true)}
                  >
                    {t("adjustBtn")}
                  </button>
                </div>
              )}

              {activePersona.role === "entrepreneur" && dashboard ? (
                <>
                  {activeTab === "passport" && (
                    <PassportTab
                      dashboard={dashboard}
                      onRefresh={refreshActiveEntrepreneur}
                      onJumpTab={(tab) => handleSelectTab(tab)}
                    />
                  )}
                  {activeTab === "save" && (
                    <SaveSusuTab dashboard={dashboard} onRefresh={refreshActiveEntrepreneur} />
                  )}
                  {activeTab === "records" && (
                    <RecordsTab dashboard={dashboard} onRefresh={refreshActiveEntrepreneur} />
                  )}
                  {activeTab === "credit" && (
                    <CreditCoverTab dashboard={dashboard} onRefresh={refreshActiveEntrepreneur} />
                  )}
                  {activeTab === "privacy" && (
                    <PrivacyTab dashboard={dashboard} onRefresh={refreshActiveEntrepreneur} />
                  )}
                </>
              ) : activePersona.role === "admin" ? (
                <>
                  <nav className="admin-mobile-nav" aria-label="Super Admin Sections">
                    {ADMIN_NAV_ITEMS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`admin-mobile-chip ${adminSection === item.id ? "active" : ""}`}
                          onClick={() => setAdminSection(item.id)}
                        >
                          <Icon size={14} aria-hidden="true" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </nav>
                  <AdminPortal
                    adminUser={activePersona}
                    activeSection={adminSection}
                    onNavigateSection={setAdminSection}
                    onPersonasChanged={loadPersonas}
                  />
                </>
              ) : activePersona.role === "lender" ? (
                <LenderPortal lenderUser={activePersona} />
              ) : (
                <DacfPortal
                  officerUser={activePersona}
                  entrepreneurs={personas.filter((p) => p.role === "entrepreneur")}
                />
              )}
            </main>
          </div>

          {/* Mobile Bottom Navigation (Smartphone PWA) */}
          {activePersona.role === "entrepreneur" && (
            <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
              <div className="mobile-bottom-inner">
                <button
                  type="button"
                  data-silent-click="true"
                  className={`mobile-nav-btn ${activeTab === "passport" ? "active" : ""}`}
                  onClick={() => handleSelectTab("passport")}
                >
                  <BadgeCheck size={19} aria-hidden="true" />
                  <span>{t("navHome")}</span>
                </button>
                <button
                  type="button"
                  data-silent-click="true"
                  className={`mobile-nav-btn ${activeTab === "save" ? "active" : ""}`}
                  onClick={() => handleSelectTab("save")}
                >
                  <PiggyBank size={19} aria-hidden="true" />
                  <span>{t("navSave")}</span>
                </button>
                <button
                  type="button"
                  data-silent-click="true"
                  className={`mobile-nav-btn ${activeTab === "records" ? "active" : ""}`}
                  onClick={() => handleSelectTab("records")}
                >
                  <ClipboardList size={19} aria-hidden="true" />
                  <span>{t("navRecords")}</span>
                </button>
                <button
                  type="button"
                  data-silent-click="true"
                  className={`mobile-nav-btn ${activeTab === "credit" ? "active" : ""}`}
                  onClick={() => handleSelectTab("credit")}
                >
                  <HeartHandshake size={19} aria-hidden="true" />
                  <span>{t("navCredit")}</span>
                </button>
                <button
                  type="button"
                  data-silent-click="true"
                  className={`mobile-nav-btn ${activeTab === "privacy" ? "active" : ""}`}
                  onClick={() => handleSelectTab("privacy")}
                >
                  <Shield size={19} aria-hidden="true" />
                  <span>{t("navPrivacy")}</span>
                </button>
              </div>
            </nav>
          )}
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className={`toast-banner tone-${toast.tone}`} role="status" aria-live="polite">
          <div>
            <strong>{toast.title}</strong>
            <p>{toast.message}</p>
          </div>
          <button
            type="button"
            className="toast-close"
            onClick={dismissToast}
            aria-label="Dismiss notification"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Native Floating Ghanaian Sign Language (GSL) Interpreter Plugin */}
      <GslInterpreterWidget />

      {showA11yDrawer && (
        <AccessibilityDrawer
          onClose={() => setShowA11yDrawer(false)}
          onReadScreen={handleReadScreen}
        />
      )}

      {showOnboarding && (
        <AccessibleOnboardingModal
          onClose={() => setShowOnboarding(false)}
          onRegistered={async (newUser) => {
            setShowOnboarding(false);
            const list = await loadPersonas();
            const created = list.find((u) => u.id === newUser.id) || newUser;
            await signInAs(created);
          }}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <AccessibilityProvider>
      <CareviaShell />
    </AccessibilityProvider>
  );
}
