import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

type CookieOptions = {
  domain?: string;
  path?: string;
  maxAge?: number;
  sameSite?: boolean | "lax" | "strict" | "none";
  secure?: boolean;
  httpOnly?: boolean;
};

export async function middleware(request: NextRequest) {
  const supabaseResponse = NextResponse.next({ request });

  // Supabase may refresh the session during this request; keep every refreshed
  // cookie (with its original options) so it can be written onto whichever
  // response is finally returned — including redirects.
  const refreshedCookies = new Map<string, { name: string; value: string; options: CookieOptions }>();

  const applyRefreshedCookies = (response: NextResponse) => {
    for (const cookie of refreshedCookies.values()) {
      response.cookies.set(cookie.name, cookie.value, cookie.options);
    }
    return response;
  };

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            refreshedCookies.set(name, { name, value, options });
          });
        },
      },
    }
  );

  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data?.user ?? null;
  } catch {
    // An invalid or expired session is treated the same as no session.
    user = null;
  }

  const pathname = request.nextUrl.pathname;

  // Public pages — allow access
  const publicPaths = ["/", "/map", "/digitizer", "/search", "/data-wanted", "/terms-and-conditions", "/privacy-policy"];
  if (publicPaths.some(p => pathname === p || pathname.startsWith(p + "/"))) {
    return applyRefreshedCookies(supabaseResponse);
  }

  // Admin routes — require platform admin
  if (pathname.startsWith("/admin")) {
    if (pathname === "/admin/login" || pathname.startsWith("/admin/auth/")) {
      return applyRefreshedCookies(supabaseResponse);
    }

    if (!user) {
      const redirectUrl = new URL("/admin/login", request.url);
      redirectUrl.searchParams.set("redirect", pathname);
      return applyRefreshedCookies(NextResponse.redirect(redirectUrl));
    }

    const { data: authData } = await supabase
      .from("user_authorizations")
      .select("is_platform_admin, access_status, is_active")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!authData?.is_platform_admin || authData?.access_status !== "approved" || !authData?.is_active) {
      const redirectUrl = new URL("/admin/login", request.url);
      redirectUrl.searchParams.set("redirect", pathname);
      redirectUrl.searchParams.set("denied", "1");
      return applyRefreshedCookies(NextResponse.redirect(redirectUrl));
    }

    return applyRefreshedCookies(supabaseResponse);
  }

  // Org dashboard routes — require organization account_category, or platform admin preview
  if (pathname.startsWith("/org-dashboard")) {
    if (!user) {
      const redirectUrl = new URL("/login", request.url);
      redirectUrl.searchParams.set("redirect", pathname);
      redirectUrl.searchParams.set("portal", "organization");
      return applyRefreshedCookies(NextResponse.redirect(redirectUrl));
    }

    const { data: authData } = await supabase
      .from("user_authorizations")
      .select("account_category, access_status, is_active, is_platform_admin")
      .eq("user_id", user.id)
      .maybeSingle();

    // Platform admin preview: validated server-side from the authorization row.
    const previewCookie = request.cookies.get("ssih_preview");
    const isAdminPreview =
      Boolean(authData?.is_platform_admin) && authData?.access_status === "approved" && Boolean(authData?.is_active) && Boolean(previewCookie);

    if (!isAdminPreview) {
      if (authData?.account_category !== "organization" || authData?.access_status !== "approved" || !authData?.is_active) {
        return applyRefreshedCookies(NextResponse.redirect(new URL("/dashboard", request.url)));
      }
    }

    return applyRefreshedCookies(supabaseResponse);
  }

  // Research portal routes — require researcher account_category, or platform admin preview
  if (pathname.startsWith("/research")) {
    if (!user) {
      const redirectUrl = new URL("/login", request.url);
      redirectUrl.searchParams.set("redirect", pathname);
      redirectUrl.searchParams.set("portal", "researcher");
      return applyRefreshedCookies(NextResponse.redirect(redirectUrl));
    }

    const { data: authData } = await supabase
      .from("user_authorizations")
      .select("account_category, access_status, is_active, is_platform_admin")
      .eq("user_id", user.id)
      .maybeSingle();

    const previewCookie = request.cookies.get("ssih_preview");
    const isAdminPreview =
      Boolean(authData?.is_platform_admin) && authData?.access_status === "approved" && Boolean(authData?.is_active) && Boolean(previewCookie);

    if (!isAdminPreview) {
      if (authData?.account_category !== "researcher" || authData?.access_status !== "approved" || !authData?.is_active) {
        return applyRefreshedCookies(NextResponse.redirect(new URL("/dashboard", request.url)));
      }
    }

    return applyRefreshedCookies(supabaseResponse);
  }

  // Settings, account, messages — require authentication
  if (
    pathname === "/settings" ||
    pathname.startsWith("/settings/") ||
    pathname === "/account" ||
    pathname.startsWith("/account/") ||
    pathname === "/messages" ||
    pathname.startsWith("/messages/")
  ) {
    if (!user) {
      const redirectUrl = new URL("/login", request.url);
      redirectUrl.searchParams.set("redirect", pathname);
      return applyRefreshedCookies(NextResponse.redirect(redirectUrl));
    }
    return applyRefreshedCookies(supabaseResponse);
  }

  // Main dashboard — redirect based on role
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    if (!user) {
      const redirectUrl = new URL("/login", request.url);
      redirectUrl.searchParams.set("redirect", pathname);
      return applyRefreshedCookies(NextResponse.redirect(redirectUrl));
    }

    const { data: authData } = await supabase
      .from("user_authorizations")
      .select("account_category, role, access_status, is_active, is_platform_admin")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!authData || authData.access_status !== "approved" || !authData.is_active) {
      return applyRefreshedCookies(NextResponse.redirect(new URL("/login?access=pending", request.url)));
    }

    const previewCookie = request.cookies.get("ssih_preview");
    const isAdminPreview = Boolean(authData.is_platform_admin) && Boolean(previewCookie);

    const targetPath = getTargetPath(authData);
    if (targetPath !== "/dashboard" && pathname === "/dashboard" && !isAdminPreview) {
      return applyRefreshedCookies(NextResponse.redirect(new URL(targetPath, request.url)));
    }

    return applyRefreshedCookies(supabaseResponse);
  }

  // Login page — redirect authenticated non-admin users to their portal
  if (pathname === "/login") {
    if (user) {
      const { data: authData } = await supabase
        .from("user_authorizations")
        .select("account_category, role, access_status, is_active, is_platform_admin")
        .eq("user_id", user.id)
        .maybeSingle();

      // Platform admins choose their preview portal at the login page;
      // do NOT silently redirect them so the portal picker renders.
      if (!authData?.is_platform_admin) {
        if (authData?.access_status === "approved" && authData?.is_active) {
          const targetPath = getTargetPath(authData);
          return applyRefreshedCookies(NextResponse.redirect(new URL(targetPath, request.url)));
        }
      } else {
        // Platform admin: render the portal picker; no redirect.
      }
    }
    return applyRefreshedCookies(supabaseResponse);
  }

  // Signup page — no redirect needed
  if (pathname === "/signup") {
    return applyRefreshedCookies(supabaseResponse);
  }

  // Auth callback/complete — handle normally
  if (pathname.startsWith("/auth/")) {
    return applyRefreshedCookies(supabaseResponse);
  }

  return applyRefreshedCookies(supabaseResponse);
}

function getTargetPath(authData: {
  account_category: string;
  role: string;
  is_platform_admin: boolean;
}): string {
  if (authData.is_platform_admin) return "/admin";
  switch (authData.account_category) {
    case "administrator":
      return "/admin";
    case "organization":
      return "/org-dashboard";
    case "researcher":
      return "/research";
    case "student":
    case "professional":
    default:
      return "/dashboard";
  }
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/admin/:path*",
    "/org-dashboard/:path*",
    "/research/:path*",
    "/login",
    "/signup",
    "/auth/:path*",
    "/map",
    "/digitizer",
    "/search",
    "/data-wanted",
    "/settings/:path*",
    "/account/:path*",
    "/messages/:path*",
  ],
};