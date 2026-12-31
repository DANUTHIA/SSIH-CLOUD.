import { createClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

const DAY_MS = 24 * 60 * 60 * 1000;

function daysSince(timestamp: string | null | undefined): number {
  if (!timestamp) return 0;
  const age = Date.now() - new Date(timestamp).getTime();
  return Math.max(0, Math.floor(age / DAY_MS));
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type");
  if (type !== "registration" && type !== "access-request") {
    return NextResponse.json({ available: false });
  }

  const authHeader = request.headers.get("authorization");
  const anonClient = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: authHeader || "" } } }
  );

  const {
    data: { user },
  } = await anonClient.auth.getUser();
  if (!user) {
    return new NextResponse("Unauthenticated", { status: 401 });
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json({ available: false });
  }

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, serviceRoleKey, {
    auth: { persistSession: false },
  });

  try {
    if (type === "registration") {
      const [countResult, oldestResult] = await Promise.all([
        supabase
          .from("registration_applications")
          .select("id", { count: "exact", head: true })
          .eq("status", "pending"),
        supabase
          .from("registration_applications")
          .select("submitted_at")
          .eq("status", "pending")
          .order("submitted_at", { ascending: true })
          .limit(1),
      ]);
      if (countResult.error || oldestResult.error) {
        return NextResponse.json({ available: false });
      }
      return NextResponse.json({
        available: true,
        pendingCount: countResult.count ?? 0,
        oldestPendingDays: daysSince(oldestResult.data?.[0]?.submitted_at),
      });
    }

    const datasetId = searchParams.get("datasetId");
    let countQuery = supabase
      .from("dataset_access_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");
    let oldestQuery = supabase
      .from("dataset_access_requests")
      .select("created_at")
      .eq("status", "pending")
      .order("created_at", { ascending: true })
      .limit(1);
    if (datasetId) {
      countQuery = countQuery.eq("dataset_id", datasetId);
      oldestQuery = oldestQuery.eq("dataset_id", datasetId);
    }
    const [countResult, oldestResult] = await Promise.all([countQuery, oldestQuery]);
    if (countResult.error || oldestResult.error) {
      return NextResponse.json({ available: false });
    }
    return NextResponse.json({
      available: true,
      pendingCount: countResult.count ?? 0,
      oldestPendingDays: daysSince(oldestResult.data?.[0]?.created_at),
    });
  } catch {
    return NextResponse.json({ available: false });
  }
}