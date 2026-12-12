import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { hasVerifiedEmail } from "../../lib/supabase";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next");
  const next =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";

  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        },
      },
    }
  );

  let error: string | null = null;
  let userId: string | null = null;

  if (code) {
    const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
    if (exchangeError) {
      error = exchangeError.message ?? "Could not complete sign-in.";
    }
  }

  if (!error) {
    const { data, error: userError } = await supabase.auth.getUser();
    if (userError || !data?.user) {
      error = userError?.message ?? "The authentication redirect did not return an authenticated account.";
    } else {
      userId = data.user.id;
      if (!hasVerifiedEmail(data.user)) {
        await supabase.auth.signOut();
        error = "A verified email address is required to continue.";
      }
    }
  }

  if (!error && userId) {
    // Admin portal sign-in: only platform admins may complete the /admin flow
    if (next.startsWith("/admin")) {
      const { data: authData, error: authError } = await supabase
        .from("user_authorizations")
        .select("is_platform_admin, access_status, is_active")
        .eq("user_id", userId)
        .maybeSingle();

      if (authError || !authData?.is_platform_admin || authData.access_status !== "approved" || !authData.is_active) {
        await supabase.auth.signOut();
        return NextResponse.redirect(new URL("/admin/login?denied=1", request.url));
      }

      await supabase.from("user_authorizations").update({ last_login_at: new Date().toISOString() }).eq("user_id", userId);
      return NextResponse.redirect(new URL(next, request.url));
    }

    const [authorizationResult, applicationResult] = await Promise.all([
      supabase
        .from("user_authorizations")
        .select("access_status, is_active")
        .eq("user_id", userId)
        .maybeSingle(),
      supabase
        .from("registration_applications")
        .select("status")
        .eq("auth_user_id", userId)
        .maybeSingle(),
    ]);

    if (authorizationResult.error) {
      error = authorizationResult.error.message;
    } else if (applicationResult.error) {
      error = applicationResult.error.message;
    } else {
      const authorization = authorizationResult.data;
      const application = applicationResult.data;
      if (authorization?.access_status === "approved" && authorization.is_active) {
        await supabase.from("user_authorizations").update({ last_login_at: new Date().toISOString() }).eq("user_id", userId);
        return NextResponse.redirect(new URL(next, request.url));
      }
      if (application?.status === "pending") {
        await supabase.auth.signOut();
        return NextResponse.redirect(new URL("/login?access=pending", request.url));
      }
      if (application || authorization) {
        await supabase.auth.signOut();
        error = "This account already has an application or authorization that requires administrator review.";
      } else {
        return NextResponse.redirect(new URL("/auth/complete", request.url));
      }
    }
  }

  const redirectTo = error ? "/login?error=" + encodeURIComponent(error ?? "") : "/login";
  return NextResponse.redirect(new URL(redirectTo, request.url));
}
