import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { checkInMemoryRateLimit, rateLimitResponse } from "../../../../../app/lib/rate-limit";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// Signed download links are valid for 1 hour
const SIGNED_URL_SECONDS = 3600;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;

    const authHeader = req.headers.get("authorization");
    const anonSupabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } },
    });

    // Authenticate user
    const { data: { user }, error: userError } = await anonSupabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const downloadRateLimit = checkInMemoryRateLimit(`download:user:${user.id}`, { limit: 30, windowMs: 60 * 60 * 1000 });
    if (!downloadRateLimit.allowed) return rateLimitResponse(downloadRateLimit.retryAfter!);

    if (!supabaseServiceKey) {
      console.error("Missing SUPABASE_SERVICE_ROLE_KEY environment variable.");
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Load dataset
    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("*")
      .eq("id", id)
      .single();

    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Dataset not found" }, { status: 404 });
    }

    const isOwner = dataset.owner_id === user.id;

    // Restricted datasets require an active grant OR active subscription for non-owners
    if (dataset.access_level === "restricted" && !isOwner) {
      const now = new Date().toISOString();
      const { data: grant, error: grantError } = await supabase
        .from("dataset_access_grants")
        .select("id")
        .eq("dataset_id", id)
        .eq("grantee_id", user.id)
        .is("revoked_at", null)
        .eq("pending_owner_approval", false)
        .or(`expires_at.is.null,expires_at.gt.${now}`)
        .maybeSingle();

      // Check for active subscription (buyer org -> provider org)
      let hasActiveSubscription = false;
      if (dataset.pricing_model === "subscription") {
        const { data: buyerAuth } = await supabase
          .from("user_authorizations")
          .select("organization_id")
          .eq("user_id", user.id)
          .eq("access_status", "approved")
          .maybeSingle();
        const buyerOrgId = buyerAuth?.organization_id ?? null;
        if (buyerOrgId) {
          // Use owner_organization_id (FK) when available, fallback to owner_organization text for legacy datasets
          let subscriptionQuery = supabase
            .from("organization_subscriptions")
            .select("id, tier")
            .eq("subscriber_org_id", buyerOrgId)
            .eq("status", "active")
            .gte("current_period_end", now);
          
          if (dataset.owner_organization_id) {
            subscriptionQuery = subscriptionQuery.eq("provider_org_id", dataset.owner_organization_id);
          } else {
            // Fallback: join organizations to match by canonical_name
            subscriptionQuery = subscriptionQuery.eq("organizations.canonical_name", dataset.owner_organization);
          }
          
          const { data: subscription } = await subscriptionQuery.maybeSingle();
          
          // Subscription tier gate: rank small=1 medium=2 large=3; fail closed null/unknown
          const tierRank = (tier: string | null): number => {
            if (tier === "small") return 1;
            if (tier === "medium") return 2;
            if (tier === "large") return 3;
            return 0;
          };
          const tierMet = Boolean(subscription && subscription.tier && dataset.subscription_tier && tierRank(subscription.tier) >= tierRank(dataset.subscription_tier));
          
          hasActiveSubscription = Boolean(subscription && tierMet);
        }
      }

      if ((grantError || !grant) && !hasActiveSubscription) {
        return new NextResponse("You do not have an active access grant or subscription for this dataset.", {
          status: 403,
          headers: { "Content-Type": "text/plain" },
        });
      }
    }

    // Return signed URL (1 hour)
    const { data, error } = await supabase.storage
      .from("spatial-uploads")
      .createSignedUrl(dataset.storage_path, SIGNED_URL_SECONDS);

    if (error || !data?.signedUrl) {
      return NextResponse.json({ error: "Could not prepare download link" }, { status: 500 });
    }

    return NextResponse.json({ downloadUrl: data.signedUrl });
  } catch (error) {
    console.error("Download error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
