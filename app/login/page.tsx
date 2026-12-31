"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getDemoSession, getLastSignIn, hasApprovedAccess, resolveDemoLogin, saveLastSignIn, setDemoSession, supabase, DEMO_LOGIN_ENABLED } from "../lib/supabase";
import { writePreviewState } from "../lib/preview";
import { loadAck, clearAck, type AckRecord } from "../lib/ack-store";
import { AckStatus } from "../../components/ui/AckStatus";
import ContinueWithGoogleButton from "../../features/auth/ContinueWithGoogleButton";
import { C2Mark } from "@/components/ui";

const portalConfig = {
  student: {
    label: "Students",
    shortLabel: "Student portal",
    description: "Access teaching resources, approved datasets, and learning-focused spatial tools for academic use.",
    accent: "Academic access",
    destination: "/dashboard",
  },
  professional: {
    label: "Professionals",
    shortLabel: "Professional portal",
    description: "Access secure datasets, manage institutional workflows, and coordinate geospatial exchange requests.",
    accent: "Professional access",
    destination: "/dashboard",
  },
  researcher: {
    label: "Researchers",
    shortLabel: "Research portal",
    description: "Access research datasets, field-study tools, and collaborative spatial analysis.",
    accent: "Research access",
    destination: "/research",
  },
  organization: {
    label: "Organisations & NGOs",
    shortLabel: "Organisation portal",
    description: "Access organisation datasets, project workflows, and partner coordination tools.",
    accent: "Organisation access",
    destination: "/org-dashboard",
  },
} as const;

type Portal = keyof typeof portalConfig;

const PORTAL_LABEL: Record<Portal, string> = {
  student: "Student",
  professional: "Professional",
  researcher: "Researcher",
  organization: "Organization / NGO",
};

function KenyaNodeMapMini({ className = "w-full h-[200px]" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 200"
      fill="none"
      className={className}
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Kenya node network map"
    >
      <rect width="300" height="200" fill="var(--color-ink)" />
      <path d="M30 150c35-20 75-15 115-35 35-18 50-45 95-55 50-12 80 15 130-8" stroke="var(--color-mint)" strokeOpacity="0.3" strokeWidth="1.5" strokeDasharray="6 8" />
      <path d="M25 170c30-15 65-25 100-45 30-15 45-40 85-50 45-12 70 10 115-5" stroke="var(--color-mint)" strokeOpacity="0.2" strokeWidth="1" />
      <path d="M130 80 142 92 138 105 145 115 142 125 148 132 147 145 155 152" stroke="var(--color-pin)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M130 80 142 92 138 105 145 115 142 125 148 132 147 145 155 152" stroke="var(--color-mint)" strokeWidth="0.7" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
      <circle cx="125" cy="75" r="4" fill="var(--color-pin)" stroke="var(--color-cream)" strokeWidth="1" />
      <circle cx="150" cy="140" r="4" fill="var(--color-pin)" stroke="var(--color-cream)" strokeWidth="1" />
      <circle cx="158" cy="185" r="4" fill="var(--color-pin)" stroke="var(--color-cream)" strokeWidth="1" />
      <circle cx="200" cy="100" r="2.5" fill="var(--color-cream)" stroke="var(--color-mint)" strokeWidth="1" />
      <circle cx="90" cy="110" r="2.5" fill="var(--color-cream)" stroke="var(--color-mint)" strokeWidth="1" />
      <circle cx="200" cy="100" r="6" stroke="var(--color-mint)" strokeOpacity="0.4" />
      <circle cx="90" cy="110" r="6" stroke="var(--color-mint)" strokeOpacity="0.4" />
      <circle cx="55" cy="130" r="3" fill="var(--color-mint)" />
      <circle cx="80" cy="50" r="3" fill="var(--color-mint)" />
      <circle cx="175" cy="40" r="3" fill="var(--color-mint)" />
      <circle cx="240" cy="150" r="3" fill="var(--color-mint)" />
      <circle cx="260" cy="75" r="3" fill="var(--color-mint)" />
      <circle cx="190" cy="170" r="3" fill="var(--color-mint)" />
      <circle cx="40" cy="100" r="3" fill="var(--color-mint)" />
      <circle cx="275" cy="125" r="3" fill="var(--color-mint)" />
    </svg>
  );
}

type PreviewOrgOption = { id: string; canonical_name: string };

function OrganizationPickerModal({
  onClose,
  onChoose,
}: {
  onClose: () => void;
  onChoose: (org: PreviewOrgOption) => void;
}) {
  const [organizations, setOrganizations] = useState<PreviewOrgOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        if (!supabase) throw new Error("Supabase is not configured.");
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) throw new Error("Sign in to continue.");
        const response = await fetch("/api/preview/organizations", {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        if (!response.ok) throw new Error("Unable to load organizations.");
        const payload = await response.json();
        if (active) {
          setOrganizations(payload.organizations ?? []);
          setLoading(false);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load organizations.");
          setLoading(false);
        }
      }
    })();
    return () => { active = false; };
  }, []);

  const chosen = organizations.find((org) => org.id === selected) ?? null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--color-ink)]/30 p-4" role="dialog" aria-modal="true" aria-labelledby="org-picker-title">
      <div className="w-full max-w-md rounded-2xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-6 shadow-xl">
        <h2 id="org-picker-title" className="text-lg font-bold text-[var(--color-ink)]">Choose an organization to preview</h2>
        <p className="mt-1 text-xs text-[var(--color-ink)]/60">Admin preview only. No organization authorization is created.</p>
        {loading ? (
          <p className="mt-4 text-sm text-[var(--color-ink)]/60">Loading organizations…</p>
        ) : error ? (
          <p role="alert" className="mt-4 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{error}</p>
        ) : organizations.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--color-ink)]/60">No organizations exist yet.</p>
        ) : (
          <label htmlFor="preview-org" className="mt-4 block text-xs font-semibold text-[var(--color-ink)]">
            Organization
            <select
              id="preview-org"
              value={selected}
              onChange={(event) => setSelected(event.target.value)}
              className="mt-1 h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
            >
              <option value="">Select an organization</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>{org.canonical_name}</option>
              ))}
            </select>
          </label>
        )}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            disabled={!chosen}
            onClick={() => { if (chosen) onChoose(chosen); }}
            className="min-h-11 flex-1 rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Open organization dashboard
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 flex-1 rounded-lg border border-[var(--color-pin)]/30 px-4 text-xs font-semibold text-[var(--color-ink)]"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [storedPortal, setStoredPortal] = useState<Portal | null>(null);
  const [lastSignIn, setLastSignIn] = useState<{ portal: Portal; method: 'email' | 'google' } | null>(null);
  const [ackRecord, setAckRecord] = useState<AckRecord | null>(null);
  const [orgPickerOpen, setOrgPickerOpen] = useState(false);
  const [hasInteractedWithPortal, setHasInteractedWithPortal] = useState(false);

  useEffect(() => {
    let active = true;
    const loadLastSignIn = () => {
      const last = getLastSignIn();
      if (!active) return;
      setStoredPortal(last?.portal ?? null);
      setLastSignIn(last);
    };
    void Promise.resolve().then(loadLastSignIn);
    void Promise.resolve().then(() => {
      const storedAck = loadAck("registration");
      if (storedAck && active) setAckRecord(storedAck);
    });
    return () => { active = false; };
  }, []);

  const storedPortalParam = (searchParams.get("portal") as Portal);
  const redirectPath = searchParams.get("redirect");
  const safeRedirect =
    redirectPath && redirectPath.startsWith("/") && !redirectPath.startsWith("//")
      ? redirectPath
      : null;
  const selectedPortal: Portal = storedPortalParam ?? storedPortal ?? "student";
  const portal = portalConfig[selectedPortal];
  const lastPortal = lastSignIn?.portal ?? null;
  const lastMethod = lastSignIn?.method ?? null;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(() => (
    searchParams.get("access") === "pending"
      ? "Your account is awaiting administrative approval. You can sign in after it is approved."
      : ""
  ));
  const [message] = useState(searchParams.get("reset-password") === "success" ? "Your password was reset successfully. Please sign in with your new password." : "");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
      const demoSession = getDemoSession();
      if (demoSession) {
        router.replace(safeRedirect ?? "/dashboard");
        return;
      }

      if (!supabase) return;
      const client = supabase;

      let active = true;
      const getUserAuthorizedPortals = async (userId: string): Promise<{ portals: Portal[]; isPlatformAdmin: boolean }> => {
        const { data } = await client
          .from("user_authorizations")
          .select("portal, access_status, is_active, is_platform_admin")
          .eq("user_id", userId);
        if (!active) return { portals: [], isPlatformAdmin: false };
        const rows = data ?? [];
        return {
          portals: rows
            .filter((row) => row.access_status === "approved" && row.is_active)
            .map((row) => row.portal as Portal)
            .filter(Boolean),
          isPlatformAdmin: rows.some((row) => row.is_platform_admin && row.access_status === "approved" && row.is_active),
        };
      };

      const checkExistingSession = async () => {
        const { data: { user } } = await client.auth.getUser();
        if (!active || !user) return;

        const { portals: authorizedPortals, isPlatformAdmin } = await getUserAuthorizedPortals(user.id);

        // Platform administrators always see the portal picker; no silent redirect
        // so they can choose their preview portal (organization opens picker).
        if (isPlatformAdmin) {
          if (selectedPortal === "organization") {
            setOrgPickerOpen(true);
            return;
          }
          if (hasInteractedWithPortal) {
            writePreviewState({ portal: selectedPortal });
            saveLastSignIn(selectedPortal, "email");
            router.replace(safeRedirect ?? portalConfig[selectedPortal].destination);
            return;
          }
          // Do not redirect platform admin silently; render the picker page
          // so they can switch portal tabs.
          return;
        }

        // Respect the chosen portal if the user has an active authorization for it
        if (authorizedPortals.includes(selectedPortal)) {
          router.replace(safeRedirect ?? portalConfig[selectedPortal].destination);
          return;
        }

        // Chosen portal not authorized: stay on login and name allowed portals
        if (authorizedPortals.length > 0) {
          const allowed = Object.entries(PORTAL_LABEL)
            .filter(([key]) => authorizedPortals.includes(key as Portal))
            .map(([, label]) => label)
            .join(", ");
          setError(
            `This account is authorized for: ${allowed}. Please select one of these portals.`
          );
        } else {
          setError(
            "This account does not have an active authorization. Please contact support."
          );
        }
      };

      void checkExistingSession();
      return () => { active = false; };
    }, [router, selectedPortal, safeRedirect, hasInteractedWithPortal]);

  const handlePortalChange = (portal: Portal) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("portal", portal);
    setHasInteractedWithPortal(true);
    router.replace(`?${params.toString()}`);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");

    if (DEMO_LOGIN_ENABLED) {
      const demoLogin = resolveDemoLogin(email, password);
        if (demoLogin) {
        setDemoSession(demoLogin.email, demoLogin.name, demoLogin.portal);
        saveLastSignIn(demoLogin.portal, 'email');
        setIsSubmitting(false);
        router.replace(safeRedirect ?? portalConfig[demoLogin.portal as Portal].destination);
        return;
      }
    }

    if (!supabase) {
      setError("Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY, or use the demo credentials below.");
      setIsSubmitting(false);
      return;
    }

    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      const message = signInError.message.toLowerCase();

      if (message.includes("invalid api key") || message.includes("api key") || (message.includes("project") && message.includes("not found"))) {
        setError("Supabase configuration is invalid or stale. Check the project URL and anon key in .env.local, then restart the app.");
      } else if (message.includes("invalid login credentials") || message.includes("email or password") || message.includes("invalid credentials")) {
        setError("The email or password is incorrect. Please verify your account details and try again.");
      } else if (message.includes("email not confirmed") || message.includes("email is not confirmed")) {
        setError("Confirm your email using the link we sent before signing in. Check your inbox and spam folder.");
      } else {
        setError(signInError.message);
      }

      setIsSubmitting(false);
      return;
    }

    if (!data.user || !(await hasApprovedAccess(data.user.id))) {
      await supabase.auth.signOut();
      setError("Your account is awaiting administrative approval. You can sign in after it is approved.");
      setIsSubmitting(false);
      return;
    }

    const { data: authDataList } = await supabase
      .from("user_authorizations")
      .select("portal, access_status, is_active, is_platform_admin")
      .eq("user_id", data.user.id);
    const authRows = authDataList ?? [];
    const isPlatformAdmin = authRows.some(
      (row) => row.is_platform_admin && row.access_status === "approved" && row.is_active,
    );
    const authorizedPortals = authRows
      .filter((row) => row.access_status === "approved" && row.is_active)
      .map((row) => row.portal as Portal)
      .filter(Boolean);

    // Platform administrators may preview any portal; organization preview
    // opens the real organizations picker.
    if (isPlatformAdmin) {
      if (selectedPortal === "organization") {
        setOrgPickerOpen(true);
        setIsSubmitting(false);
        return;
      }
      writePreviewState({ portal: selectedPortal });
      saveLastSignIn(selectedPortal, 'email');
      setIsSubmitting(false);
      router.replace(safeRedirect ?? portalConfig[selectedPortal].destination);
      return;
    }

    // Respect chosen portal if authorized; otherwise stay on login naming allowed portals
    if (!authorizedPortals.includes(selectedPortal)) {
      if (authorizedPortals.length > 0) {
        const allowed = Object.entries(PORTAL_LABEL)
          .filter(([key]) => authorizedPortals.includes(key as Portal))
          .map(([, label]) => label)
          .join(", ");
        setError(
          `This account is authorized for: ${allowed}. Please select one of these portals.`
        );
      } else {
        setError(
          "This account does not have an active authorization. Please contact support."
        );
      }
      setIsSubmitting(false);
      return;
    }

    const destination = portalConfig[selectedPortal].destination;
    saveLastSignIn(selectedPortal, 'email');
    router.replace(safeRedirect ?? destination);
  };

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[var(--color-cream)] text-[var(--color-ink)]">
      <header className="relative z-10 flex h-16 items-center justify-between border-b border-[var(--color-pin)]/20 bg-[var(--color-cream)] px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3" aria-label="Sovereign Spatial Intelligence Hub home">
          <C2Mark />
          <span>
            <span className="block text-xs font-bold uppercase tracking-wide">Sovereign Spatial</span>
            <span className="hidden text-xs text-[var(--color-ink)]/60 sm:block">Kenya National GIS Data Mesh</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-pin)]" aria-hidden="true">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-mint)]" /> Secure gateway
          </span>
          <Link
            href="/admin/login"
            className="whitespace-nowrap rounded-lg bg-[var(--color-ink)] px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-[var(--color-cream)] transition-colors hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]"
            aria-label="Admin portal login"
          >
            Admin Login
          </Link>
        </div>
      </header>

      {ackRecord && (
        <div className="relative z-10 mx-auto w-full max-w-xl px-5 pb-2">
          <AckStatus
            record={ackRecord}
            onDismiss={() => {
              clearAck("registration");
              setAckRecord(null);
            }}
          />
        </div>
      )}

      <div className="relative z-10 mx-auto grid min-h-[calc(100vh-4rem)] max-w-5xl items-center gap-10 px-5 pb-10 pt-8 grid-cols-1 md:grid-cols-[1fr_420px] md:px-8 lg:gap-12">
        <section className="max-w-lg pl-0 md:pl-8">
          <h1 className="mt-3 text-3xl font-bold leading-[0.95] tracking-tight sm:text-5xl text-balance">{portal.label}</h1>
          <p className="mt-4 max-w-md text-base leading-6 text-[var(--color-ink)]/70 text-pretty">{portal.description}</p>

          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="rounded border border-[var(--color-mint)]/30 bg-[var(--color-cream)] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[var(--color-pin)]">{portal.accent}</span>
            <div className="flex flex-wrap gap-1" role="tablist" aria-label="Portal selection">
              {(["student", "researcher", "professional", "organization"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  role="tab"
                  aria-selected={selectedPortal === p}
                  onClick={() => handlePortalChange(p)}
                  className={`h-11 px-4 text-sm font-semibold rounded-lg transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] ${
                    selectedPortal === p
                      ? "bg-[var(--color-ink)] text-[var(--color-cream)]"
                      : "bg-[var(--color-surface)] text-[var(--color-ink)]/70 border border-[var(--color-pin)]/20 hover:bg-[var(--color-surface-hover)]"
                  }`}
                >
                  {PORTAL_LABEL[p]}
                  {lastPortal === p && (
                    <span className="ml-2 inline-block rounded border border-current px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide opacity-80">Last used</span>
                  )}
                </button>
              ))}
            </div>
          </div>
          {selectedPortal === "organization" && (
            <p className="mt-2 text-xs text-[var(--color-ink)]/60">NGOs sign in here</p>
          )}
        </section>

        <form onSubmit={handleSubmit} className="w-full rounded-2xl border border-[var(--color-pin)]/20 bg-[var(--color-surface)] p-6 shadow-[0_10px_30px_rgba(13,60,37,0.08)] sm:p-8">
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Sign in to your {PORTAL_LABEL[selectedPortal]} account</h2>
          <p className="mt-2 text-sm text-[var(--color-ink)]/60">Enter your registered email and password.</p>

          <div className="mt-6">
            <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-[var(--color-ink)]/70">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink)]/40 focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
              placeholder={selectedPortal === "student" ? "name@student.ac.ke" : "name@organization.go.ke"}
              aria-describedby="email-hint"
              aria-invalid={!!error}
            />
            <span id="email-hint" className="sr-only">Enter your registered email address</span>
          </div>

          <div className="mt-4">
            <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-[var(--color-ink)]/70">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="h-11 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-mint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-mint)]/20"
              aria-describedby="password-hint"
              aria-invalid={!!error}
            />
            <span id="password-hint" className="sr-only">Enter your password</span>
          </div>

          {!ackRecord && error && (
            <p id="login-error" role="alert" className="mt-4 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{error}</p>
          )}
          {message && (
            <p id="login-message" role="status" className="mt-4 rounded-md border border-[var(--color-mint)]/40 bg-[var(--color-mint)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{message}</p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 h-11 w-full rounded-lg bg-[var(--color-ink)] px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-cream)] transition-colors duration-200 hover:bg-[var(--color-ink)]/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)] disabled:cursor-wait disabled:opacity-60 disabled:hover:bg-[var(--color-ink)]"
          >
            {isSubmitting ? "Signing in..." : `Sign in to ${PORTAL_LABEL[selectedPortal]} portal`}
            {lastMethod === 'email' && (
              <span className="ml-2 inline-block rounded border border-current px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide opacity-80">Last used</span>
            )}
          </button>

          <div className="mt-4 flex items-center gap-3 text-xs uppercase tracking-wide text-[var(--color-ink)]/40" aria-hidden="true">
            <span className="h-px flex-1 bg-[var(--color-pin)]/20" />
            <span>or</span>
            <span className="h-px flex-1 bg-[var(--color-pin)]/20" />
          </div>
          <ContinueWithGoogleButton
            next={safeRedirect ?? undefined}
            lastUsed={lastMethod === 'google'}
            onStart={() => saveLastSignIn(selectedPortal, 'google')}
          />

          <div className="mt-4 flex items-center justify-between border-t border-[var(--color-pin)]/20 pt-4 text-xs text-[var(--color-ink)]/60">
            <span>Need an account?</span>
            <Link href="/signup" className="font-semibold text-[var(--color-pin)] hover:text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Create one</Link>
          </div>
          <div className="mt-2 flex justify-center">
            <Link href="/auth/reset-password" className="font-semibold text-[var(--color-pin)] hover:text-[var(--color-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-mint)]">Forgot password?</Link>
          </div>

          <p className="mt-4 text-xs leading-4 text-[var(--color-ink)]/50">Access is verified by the identity provider and database policies.</p>
        </form>
      </div>
      <KenyaNodeMapMini className="absolute bottom-0 right-0 w-full max-w-xs h-[200px] opacity-30 pointer-events-none md:bottom-10 md:right-10" />
      {orgPickerOpen && (
        <OrganizationPickerModal
          onClose={() => setOrgPickerOpen(false)}
          onChoose={(org) => {
            writePreviewState({ portal: "organization", organizationId: org.id, organizationName: org.canonical_name });
            saveLastSignIn("organization", "email");
            setOrgPickerOpen(false);
            setIsSubmitting(false);
            router.replace(safeRedirect ?? "/org-dashboard");
          }}
        />
      )}
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
    <main className="min-h-dvh bg-[var(--color-cream)] text-[var(--color-ink)]" aria-busy="true">
      <div className="flex min-h-dvh items-center justify-center px-5">
        <div className="w-full max-w-md rounded-lg border border-[var(--color-pin)]/20 bg-[var(--color-surface)] px-6 py-4" aria-hidden="true">
          <span className="sr-only" role="status">Loading portal…</span>
          <div className="h-5 w-2/3 animate-pulse rounded bg-[var(--color-ink)]/10" />
          <div className="mt-4 h-3 w-1/2 animate-pulse rounded bg-[var(--color-ink)]/10" />
          <div className="mt-4 h-11 w-full animate-pulse rounded bg-[var(--color-ink)]/5" />
          <div className="mt-2 h-11 w-full animate-pulse rounded bg-[var(--color-ink)]/5" />
        </div>
      </div>
    </main>
    }>
      <LoginPageContent />
    </Suspense>
  );
}