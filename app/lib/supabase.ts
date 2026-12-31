import { createBrowserClient } from "@supabase/ssr";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const DEMO_LOGIN_ENABLED = process.env.NEXT_PUBLIC_DEMO_LOGIN === "true";

export const DEMO_ACCOUNTS = DEMO_LOGIN_ENABLED
  ? {
      [process.env.DEMO_STUDENT_EMAIL ?? ""]: {
        password: process.env.DEMO_STUDENT_PASSWORD ?? "",
        portal: "student" as "student" | "professional",
        name: "Demo Student",
      },
      [process.env.DEMO_PROFESSIONAL_EMAIL ?? ""]: {
        password: process.env.DEMO_PROFESSIONAL_PASSWORD ?? "",
        portal: "professional" as "student" | "professional",
        name: "Demo Professional",
      },
    }
  : {};

export function getDemoSession() {
  if (typeof window === 'undefined') return null;

  const stored = window.localStorage.getItem('ssih_demo_session');
  if (!stored) return null;

  try {
    return JSON.parse(stored) as { email: string; name: string; portal: 'student' | 'professional' };
  } catch {
    return null;
  }
}

export function setDemoSession(email: string, name: string, portal: 'student' | 'professional') {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    'ssih_demo_session',
    JSON.stringify({ email, name, portal }),
  );
}

export function clearDemoSession() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem('ssih_demo_session');
  window.localStorage.removeItem('ssih_last_signin');
  try {
    document.cookie = 'ssih_preview=; path=/; max-age=0; samesite=lax';
  } catch { /* noop */ }
}

export function resolveDemoLogin(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const account = DEMO_ACCOUNTS[normalizedEmail as keyof typeof DEMO_ACCOUNTS];

  if (!account) return null;
  if (account.password !== password) return null;

  return {
    email: normalizedEmail,
    name: account.name,
    portal: account.portal,
  };
}

export type SignInMethod = 'email' | 'google';
export type SignInPortal = 'student' | 'researcher' | 'professional' | 'organization';

type LastSignIn = { portal: SignInPortal; method: SignInMethod };

const LAST_SIGN_IN_KEY = 'ssih_last_signin';

export function getLastSignIn(): LastSignIn | null {
  if (typeof window === 'undefined') return null;

  const stored = window.localStorage.getItem(LAST_SIGN_IN_KEY);
  if (!stored) return null;

  try {
    const parsed = JSON.parse(stored) as Partial<LastSignIn>;
    const portal = parsed.portal;
    const method = parsed.method;
    const validPortals: SignInPortal[] = ['student', 'researcher', 'professional', 'organization'];
    const validMethods: SignInMethod[] = ['email', 'google'];

    if (!portal || !method) return null;
    if (!validPortals.includes(portal) || !validMethods.includes(method)) return null;

    return { portal, method };
  } catch {
    return null;
  }
}

export function saveLastSignIn(portal: SignInPortal, method: SignInMethod) {
  if (typeof window === 'undefined') return;

  window.localStorage.setItem(LAST_SIGN_IN_KEY, JSON.stringify({ portal, method }));
}

export const supabase = isSupabaseConfigured
  ? createBrowserClient(supabaseUrl, supabaseAnonKey)
  : null;

export function hasVerifiedEmail(
  user: {
    email?: string | null;
    email_confirmed_at?: string | null;
    user_metadata?: Record<string, unknown>;
    app_metadata?: Record<string, unknown>;
  } | null | undefined,
): boolean {
  if (!user?.email) return false;
  if (user.email_confirmed_at) return true;

  const userMetadata = user.user_metadata ?? {};
  const appMetadata = user.app_metadata ?? {};

  if (userMetadata.email_verified === true || userMetadata.email_verified === 'true') {
    return true;
  }

  const provider = typeof appMetadata.provider === 'string' ? appMetadata.provider.toLowerCase() : '';
  const providerFromMetadata = typeof userMetadata.provider === 'string' ? userMetadata.provider.toLowerCase() : '';
  const effectiveProvider = provider || providerFromMetadata;

  return Boolean(effectiveProvider && effectiveProvider !== 'email' && effectiveProvider !== 'anonymous');
}

export async function hasApprovedAccess(userId: string) {
  if (!supabase) return false;

  const { data, error } = await supabase
    .from('user_authorizations')
    .select('access_status, is_active')
    .eq('user_id', userId)
    .maybeSingle();

  return !error && data?.access_status === 'approved' && data.is_active;
}