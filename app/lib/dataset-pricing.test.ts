import { describe, expect, it } from "vitest";
import { validateDatasetPricing } from "./dataset-pricing";

const validFixed = {
  accessLevel: "restricted",
  pricingModel: "fixed",
  approvalMode: "manual",
  fixedPriceKes: 10,
  subscriptionTier: "",
};

describe("validateDatasetPricing", () => {
  it("accepts the canonical open, restricted-free, fixed, and subscription combinations", () => {
    expect(validateDatasetPricing({
      accessLevel: "open",
      pricingModel: "free",
      approvalMode: "automatic",
      fixedPriceKes: "",
      subscriptionTier: "",
    })).toBeNull();
    expect(validateDatasetPricing({
      accessLevel: "restricted",
      pricingModel: "free",
      approvalMode: "manual",
      fixedPriceKes: "",
      subscriptionTier: "",
    })).toBeNull();
    expect(validateDatasetPricing(validFixed)).toBeNull();
    expect(validateDatasetPricing({
      accessLevel: "restricted",
      pricingModel: "subscription",
      approvalMode: "automatic",
      fixedPriceKes: "",
      subscriptionTier: "medium",
      ownerOrganizationId: "owner-org",
      ownerAccountCategory: "organization",
    })).toBeNull();
  });

  it("rejects contradictory access, price, approval, and subscription fields", () => {
    expect(validateDatasetPricing({ ...validFixed, accessLevel: "open" })).toContain("Open datasets");
    expect(validateDatasetPricing({ ...validFixed, fixedPriceKes: 0 })).toContain("positive whole number");
    expect(validateDatasetPricing({ ...validFixed, fixedPriceKes: 1.5 })).toContain("positive whole number");
    expect(validateDatasetPricing({
      accessLevel: "restricted",
      pricingModel: "subscription",
      approvalMode: "manual",
      fixedPriceKes: "",
      subscriptionTier: "",
      ownerOrganizationId: "owner-org",
      ownerAccountCategory: "organization",
    })).toContain("subscription tier");
    expect(validateDatasetPricing({
      accessLevel: "restricted",
      pricingModel: "subscription",
      approvalMode: "manual",
      fixedPriceKes: "",
      subscriptionTier: "large",
    })).toContain("organization-owned");
    expect(validateDatasetPricing({
      accessLevel: "restricted",
      pricingModel: "subscription",
      approvalMode: "manual",
      fixedPriceKes: "",
      subscriptionTier: "large",
      ownerOrganizationId: "owner-org",
      ownerAccountCategory: "professional",
    })).toContain("Organization/NGO");
  });
});
