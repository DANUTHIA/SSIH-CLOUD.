import Stripe from "stripe";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AdminDatabase } from "../../app/lib/admin-database";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || "", {
  apiVersion: "2024-04-10",
  typescript: true,
});

interface SubscriptionTier {
  id: string;
  name: string;
  priceMonthly: number;
  priceYearly: number;
  features: string[];
  stripePriceIdMonthly: string;
  stripePriceIdYearly: string;
}

export const SUBSCRIPTION_TIERS: SubscriptionTier[] = [
  {
    id: "small",
    name: "Small Organization",
    priceMonthly: 1500,
    priceYearly: 15000,
    features: ["Up to 5 team members", "10 dataset downloads/month", "Basic analytics", "Email support"],
    stripePriceIdMonthly: process.env.STRIPE_PRICE_SMALL_MONTHLY || "",
    stripePriceIdYearly: process.env.STRIPE_PRICE_SMALL_YEARLY || "",
  },
  {
    id: "medium",
    name: "Medium Organization",
    priceMonthly: 3500,
    priceYearly: 35000,
    features: ["Up to 20 team members", "50 dataset downloads/month", "Advanced analytics", "Priority support", "API access"],
    stripePriceIdMonthly: process.env.STRIPE_PRICE_MEDIUM_MONTHLY || "",
    stripePriceIdYearly: process.env.STRIPE_PRICE_MEDIUM_YEARLY || "",
  },
  {
    id: "large",
    name: "Large Organization",
    priceMonthly: 7500,
    priceYearly: 75000,
    features: ["Unlimited team members", "Unlimited downloads", "Full analytics suite", "24/7 support", "API access", "Custom integrations"],
    stripePriceIdMonthly: process.env.STRIPE_PRICE_LARGE_MONTHLY || "",
    stripePriceIdYearly: process.env.STRIPE_PRICE_LARGE_YEARLY || "",
  },
];

export function getTierById(tierId: string): SubscriptionTier | undefined {
  return SUBSCRIPTION_TIERS.find((t) => t.id === tierId);
}

export async function createStripeCustomer(
  email: string,
  name: string,
  metadata: Record<string, string>
): Promise<Stripe.Customer> {
  return stripe.customers.create({
    email,
    name,
    metadata,
  });
}

export async function createCheckoutSession(
  customerId: string,
  priceId: string,
  successUrl: string,
  cancelUrl: string,
  metadata: Record<string, string>
): Promise<Stripe.Checkout.Session> {
  return stripe.checkout.sessions.create({
    customer: customerId,
    mode: "subscription",
    payment_method_types: ["card"],
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata,
    allow_promotion_codes: true,
    billing_address_collection: "required",
  });
}

export async function createBillingPortalSession(
  customerId: string,
  returnUrl: string
): Promise<Stripe.BillingPortal.Session> {
  return stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
  });
}

export async function getSubscription(subscriptionId: string): Promise<Stripe.Subscription | null> {
  try {
    return await stripe.subscriptions.retrieve(subscriptionId);
  } catch {
    return null;
  }
}

export async function cancelSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
  return stripe.subscriptions.cancel(subscriptionId);
}

export async function updateSubscription(
  subscriptionId: string,
  priceId: string,
  prorationBehavior: "create_prorations" | "none" | "always_invoice" = "create_prorations"
): Promise<Stripe.Subscription> {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  return stripe.subscriptions.update(subscriptionId, {
    items: [{ id: subscription.items.data[0].id, price: priceId }],
    proration_behavior: prorationBehavior,
  });
}

export async function handleStripeWebhook(
  payload: Buffer,
  signature: string,
  supabase: SupabaseClient<AdminDatabase>
): Promise<{ success: boolean; error?: string }> {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || "";
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  } catch (e) {
    return { success: false, error: `Webhook signature verification failed: ${e instanceof Error ? e.message : "Unknown error"}` };
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const customerId = session.customer as string;
        const subscriptionId = session.subscription as string;
        const organizationId = session.metadata?.organizationId;

        if (subscriptionId && organizationId) {
          const subscription = await stripe.subscriptions.retrieve(subscriptionId);
          const priceId = subscription.items.data[0].price.id;

          let tierId = "small";
          for (const tier of Object.values({ small: "small", medium: "medium", large: "large" })) {
            const t = getTierById(tier);
            if (t && (t.stripePriceIdMonthly === priceId || t.stripePriceIdYearly === priceId)) {
              tierId = tier;
              break;
            }
          }

          const periodEnd = new Date(subscription.current_period_end * 1000).toISOString();

          await supabase.from("organization_subscriptions").upsert({
            organization_id: organizationId,
            stripe_customer_id: customerId,
            stripe_subscription_id: subscriptionId,
            tier: tierId,
            status: "active",
            current_period_end: periodEnd,
            updated_at: new Date().toISOString(),
          });
        }
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object as Stripe.Subscription;
        const customerId = subscription.customer as string;
        const subscriptionId = subscription.id;

        const { data: orgSub } = await supabase
          .from("organization_subscriptions")
          .select("organization_id")
          .eq("stripe_subscription_id", subscriptionId)
          .maybeSingle();

        if (orgSub?.organization_id) {
          const priceId = subscription.items.data[0].price.id;
          let tierId = "small";
          for (const tier of Object.values({ small: "small", medium: "medium", large: "large" })) {
            const t = getTierById(tier);
            if (t && (t.stripePriceIdMonthly === priceId || t.stripePriceIdYearly === priceId)) {
              tierId = tier;
              break;
            }
          }

          const periodEnd = new Date(subscription.current_period_end * 1000).toISOString();
          const status = subscription.status === "active" ? "active" : subscription.status === "canceled" ? "canceled" : "past_due";

          await supabase.from("organization_subscriptions").update({
            tier: tierId,
            status,
            current_period_end: periodEnd,
            updated_at: new Date().toISOString(),
          }).eq("organization_id", orgSub.organization_id);
        }
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object as Stripe.Subscription;
        const subscriptionId = subscription.id;

        await supabase.from("organization_subscriptions").update({
          status: "canceled",
          updated_at: new Date().toISOString(),
        }).eq("stripe_subscription_id", subscriptionId);
        break;
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId = invoice.subscription as string;

        if (subscriptionId) {
          await supabase.from("organization_subscriptions").update({
            status: "past_due",
            updated_at: new Date().toISOString(),
          }).eq("stripe_subscription_id", subscriptionId);
        }
        break;
      }

      default:
        console.log(`Unhandled Stripe event type: ${event.type}`);
    }

    return { success: true };
  } catch (e) {
    console.error("Stripe webhook handler error:", e);
    return { success: false, error: e instanceof Error ? e.message : "Webhook handler failed" };
  }
}

export async function createSubscriptionForOrganization(
  supabase: SupabaseClient<AdminDatabase>,
  organizationId: string,
  tierId: string,
  billingCycle: "monthly" | "yearly",
  successUrl: string,
  cancelUrl: string
): Promise<{ url: string } | { error: string }> {
  const tier = getTierById(tierId);
  if (!tier) return { error: "Invalid tier" };

  const priceId = billingCycle === "monthly" ? tier.stripePriceIdMonthly : tier.stripePriceIdYearly;
  if (!priceId) return { error: "Stripe price not configured for this tier" };

  const { data: orgSub } = await supabase
    .from("organization_subscriptions")
    .select("stripe_customer_id")
    .eq("organization_id", organizationId)
    .maybeSingle();

  let customerId = orgSub?.stripe_customer_id;

  if (!customerId) {
    const { data: org } = await supabase
      .from("organizations")
      .select("canonical_name, email")
      .eq("id", organizationId)
      .maybeSingle();

    if (!org?.email) return { error: "Organization email not found" };

    const customer = await createStripeCustomer(org.email, org.canonical_name, {
      organizationId,
    });
    customerId = customer.id;

    await supabase.from("organization_subscriptions").upsert({
      organization_id: organizationId,
      stripe_customer_id: customerId,
    });
  }

  const session = await createCheckoutSession(
    customerId,
    priceId,
    successUrl,
    cancelUrl,
    { organizationId, tierId, billingCycle }
  );

  return { url: session.url! };
}