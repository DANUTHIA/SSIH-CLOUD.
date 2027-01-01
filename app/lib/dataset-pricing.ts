export type DatasetPricingInput = {
  accessLevel: unknown;
  pricingModel: unknown;
  approvalMode: unknown;
  fixedPriceKes: unknown;
  subscriptionTier: unknown;
  ownerOrganizationId?: unknown;
  ownerAccountCategory?: unknown;
};

export function validateDatasetPricing(input: DatasetPricingInput): string | null {
  const {
    accessLevel,
    pricingModel,
    approvalMode,
    fixedPriceKes,
    subscriptionTier,
    ownerOrganizationId,
    ownerAccountCategory,
  } = input;

  if (accessLevel !== "open" && accessLevel !== "restricted") {
    return "Choose Open or Restricted access.";
  }
  if (pricingModel !== "free" && pricingModel !== "fixed" && pricingModel !== "subscription") {
    return "Choose Free, Fixed price, or Subscription pricing.";
  }
  if (approvalMode !== "automatic" && approvalMode !== "manual") {
    return "Choose Automatic or Manual owner approval.";
  }

  if (accessLevel === "open") {
    if (pricingModel !== "free" || approvalMode !== "automatic") {
      return "Open datasets must be Free with Automatic approval.";
    }
    if (fixedPriceKes != null && fixedPriceKes !== "") {
      return "Open datasets cannot have a fixed price.";
    }
    if (subscriptionTier != null && subscriptionTier !== "") {
      return "Open datasets cannot require a subscription tier.";
    }
    return null;
  }

  if (pricingModel === "free") {
    if (fixedPriceKes != null && fixedPriceKes !== "") {
      return "Free datasets cannot have a fixed price.";
    }
    if (subscriptionTier != null && subscriptionTier !== "") {
      return "Free datasets cannot require a subscription tier.";
    }
    return null;
  }

  if (pricingModel === "fixed") {
    const price = typeof fixedPriceKes === "number" ? fixedPriceKes : Number(fixedPriceKes);
    if (!Number.isSafeInteger(price) || price <= 0) {
      return "Fixed price must be a positive whole number of KES.";
    }
    if (subscriptionTier != null && subscriptionTier !== "") {
      return "Fixed-price datasets cannot require a subscription tier.";
    }
    return null;
  }

  if (!["small", "medium", "large"].includes(String(subscriptionTier))) {
    return "Choose a subscription tier.";
  }
  if (fixedPriceKes != null && fixedPriceKes !== "") {
    return "Subscription datasets cannot have a fixed price.";
  }
  if (typeof ownerOrganizationId !== "string" || !ownerOrganizationId) {
    return "Subscription pricing requires an organization-owned dataset.";
  }
  if (ownerAccountCategory !== "organization") {
    return "Only Organization/NGO accounts can publish subscription datasets.";
  }
  return null;
}
