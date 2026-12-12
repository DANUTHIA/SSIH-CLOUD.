import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  // Admin routes - require platform admin
  if (pathname.startsWith("/admin")) {
    // Admin login page and auth callbacks are unprotected to avoid redirect loops
    if (pathname === "/admin/login" || pathname.startsWith("/admin/auth/")) {
      return supabaseResponse;
    }

    if (!user) {
      const redirectUrl = new URL("/admin/login", request.url);
      redirectUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(redirectUrl);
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
      return NextResponse.redirect(redirectUrl);
    }

    return supabaseResponse;
  }

  // Org dashboard routes - require organization account_category
  if (pathname.startsWith("/org-dashboard")) {
    if (!user) {
      const redirectUrl = new URL("/login", request.url);
      redirectUrl.searchParams.set("redirect", pathname);
      redirectUrl.searchParams.set("portal", "organization");
      return NextResponse.redirect(redirectUrl);
    }

    const { data: authData } = await supabase
      .from("user_authorizations")
      .select("account_category, access_status, is_active")
      .eq("user_id", user.id)
      .maybeSingle();

    if (authData?.account_category !== "organization" || authData?.access_status !== "approved" || !authData?.is_active) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    return supabaseResponse;
  }

  // Research portal routes - require researcher account_category
  if (pathname.startsWith("/research")) {
    if (!user) {
      const redirectUrl = new URL("/login", request.url);
      redirectUrl.searchParams.set("redirect", pathname);
      redirectUrl.searchParams.set("portal", "researcher");
      return NextResponse.redirect(redirectUrl);
    }

    const { data: authData } = await supabase
      .from("user_authorizations")
      .select("account_category, access_status, is_active")
      .eq("user_id", user.id)
      .maybeSingle();

    if (authData?.account_category !== "researcher" || authData?.access_status !== "approved" || !authData?.is_active) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    return supabaseResponse;
  }

  // Main dashboard - redirect based on role
  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) {
    if (!user) {
      const redirectUrl = new URL("/login", request.url);
      redirectUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(redirectUrl);
    }

    const { data: authData } = await supabase
      .from("user_authorizations")
      .select("account_category, role, access_status, is_active, is_platform_admin")
      .eq("user_id", user.id)
      .maybeSingle();

    if (!authData || authData.access_status !== "approved" || !authData.is_active) {
      return NextResponse.redirect(new URL("/login?access=pending", request.url));
    }

    // Redirect to appropriate portal based on account_category
    const targetPath = getTargetPath(authData);
    if (targetPath !== "/dashboard" && pathname === "/dashboard") {
      return NextResponse.redirect(new URL(targetPath, request.url));
    }

    return supabaseResponse;
  }

  // Login page - redirect authenticated users to their portal
  if (pathname === "/login") {
    if (user) {
      const { data: authData } = await supabase
        .from("user_authorizations")
        .select("account_category, role, access_status, is_active, is_platform_admin")
        .eq("user_id", user.id)
        .maybeSingle();

      if (authData?.access_status === "approved" && authData?.is_active) {
        const targetPath = getTargetPath(authData);
        return NextResponse.redirect(new URL(targetPath, request.url));
      }
    }
    return supabaseResponse;
  }

  // Signup page - no redirect needed
  if (pathname === "/signup") {
    return supabaseResponse;
  }

  // Auth callback/complete - handle normally
  if (pathname.startsWith("/auth/")) {
    return supabaseResponse;
  }

  // Public pages - allow access
  const publicPaths = ["/", "/map", "/digitizer", "/search", "/data-wanted", "/terms-and-conditions", "/privacy-policy"];
  if (publicPaths.some(p => pathname === p || pathname.startsWith(p + "/"))) {
    return supabaseResponse;
  }

  return supabaseResponse;
}

function getTargetPath(authData: { account_category: string; role: string; is_platform_admin: boolean }): string {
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
  ],
};