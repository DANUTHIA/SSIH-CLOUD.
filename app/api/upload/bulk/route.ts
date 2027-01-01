import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { checkInMemoryRateLimit, rateLimitResponse } from "../../../../app/lib/rate-limit";
import { resolveBulkDatasetFormat, validateUploadedFile, MAX_DATASET_BYTES } from "../../../../app/lib/upload-validation";
import { validateDatasetPricing } from "../../../../app/lib/dataset-pricing";
import { datasetFormats, type DatasetFormat } from "@/features/datasets/catalogue";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const authHeader = req.headers.get("authorization");
    
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("account_category, organization_id, access_status, is_active, can_upload, org_role")
      .eq("user_id", user.id)
      .single();
    
    if (!userAuth) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    
    if (
      userAuth.access_status !== "approved"
      || !userAuth.is_active
      || !userAuth.can_upload
      || !["professional", "organization"].includes(userAuth.account_category)
      || (userAuth.account_category === "organization" && !userAuth.organization_id)
      || (userAuth.organization_id && !["admin", "uploader"].includes(userAuth.org_role ?? ""))
    ) {
      return NextResponse.json({ error: "This account is not authorized to upload datasets." }, { status: 403 });
    }

    let ownerOrganization = userAuth.organization_id || "";
    const ownerOrganizationId = userAuth.organization_id || null;
    if (userAuth.organization_id) {
      const { data: org, error: orgError } = await supabase
        .from("organizations")
        .select("canonical_name")
        .eq("id", userAuth.organization_id)
        .single();
      if (orgError || !org?.canonical_name) {
        console.error("Could not resolve uploader organization:", orgError?.message ?? "Organization not found");
        return NextResponse.json({ error: "Could not verify the uploader organization." }, { status: 503 });
      }
      ownerOrganization = org.canonical_name;
    }
    
    const uploadRateLimit = checkInMemoryRateLimit(`upload:user:${user.id}`, { limit: 20, windowMs: 60 * 60 * 1000 });
    if (!uploadRateLimit.allowed) return rateLimitResponse(uploadRateLimit.retryAfter!);
    
    // Parse shared metadata
    const sharedMetadataValue = formData.get("sharedMetadata");
    if (typeof sharedMetadataValue !== "string") {
      return NextResponse.json({ error: "Shared upload metadata is required." }, { status: 400 });
    }
    const sharedMetadata = JSON.parse(sharedMetadataValue);
    const files = formData.getAll("files") as File[];
    const fileOverrides = JSON.parse(formData.get("fileOverrides") as string || "[]");
    
    if (!sharedMetadata || typeof sharedMetadata !== "object" || !Array.isArray(fileOverrides)) {
      return NextResponse.json({ error: "Invalid shared metadata or per-file overrides." }, { status: 400 });
    }
    if (!files.length) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }
    
    const results = [];
    const skipped = [];
    
    // Allowed metadata fields for platform_datasets insert
    const allowedKeys = new Set([
      "title", "documentType", "year", "county", "format", "description",
      "accessLevel", "accessConditions", "version", "publisher",
      "themeId", "subThemeId", "licence", "customLicence", "quality", "tags",
      "pricingModel", "fixedPriceKes", "subscriptionTier", "approvalMode",
      "autoApprovalDuration", "freeCategoryPolicy"
    ]);

type BulkMetadata = {
  title?: string;
  documentType?: string;
  year?: unknown;
  county?: string;
  format?: DatasetFormat;
  description?: string;
  accessLevel?: string;
  accessConditions?: unknown;
  pricingModel?: string;
  fixedPriceKes?: unknown;
  subscriptionTier?: string;
  approvalMode?: string;
  autoApprovalDuration?: string;
  freeCategoryPolicy?: unknown;
  version?: string;
  publisher?: string;
  themeId?: unknown;
  subThemeId?: unknown;
  licence?: string;
  customLicence?: string;
  quality?: unknown;
  tags?: string;
};

const MAX_TAGS = 10;

function parseTags(value: unknown): string[] {
  if (!value || typeof value !== "string") return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of value.split(",")) {
    const tag = raw.trim().toLowerCase();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
    if (result.length >= MAX_TAGS) break;
  }
  return result;
}

function isDatasetFormat(value: unknown): value is DatasetFormat {
  return typeof value === "string" && datasetFormats.some(f => f.value === value);
}

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const override = fileOverrides[i] || {};
      
      // Merge shared metadata with per-file override, then filter to allowed keys
      const merged: Record<string, unknown> = { ...sharedMetadata, ...override };
      const metadata: BulkMetadata = {};
      for (const key of allowedKeys) {
        if (key in merged) {
          (metadata as Record<string, unknown>)[key] = merged[key];
        }
      }
      
      // Validate file
      if (!file || file.size === 0) {
        results.push({ file: file.name, success: false, error: "Empty file" });
        continue;
      }

      const overrideFormatValue = override && typeof override === "object" && "format" in override
        ? (override as { format?: unknown }).format
        : undefined;
      const format = resolveBulkDatasetFormat(sharedMetadata.format, overrideFormatValue);
      if (format !== undefined && !isDatasetFormat(format)) {
        results.push({ file: file.name, success: false, error: "Invalid format" });
        continue;
      }
      metadata.format = format;
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const path = `${user.id}/${crypto.randomUUID()}-${safeName}`;
      const validation = validateUploadedFile(file, {
        kind: "dataset",
        format,
        maxBytes: MAX_DATASET_BYTES,
        userId: user.id,
        storagePath: path,
        uploadPath: "bulk",
      });
      if (!validation.ok) {
        results.push({ file: file.name, success: false, error: validation.reason });
        continue;
      }
      
      const accessLevel = metadata.accessLevel;
      if (accessLevel !== undefined && !["open", "restricted"].includes(accessLevel)) {
        results.push({ file: file.name, success: false, error: "Invalid access level" });
        continue;
      }
      const pricingError = validateDatasetPricing({
        accessLevel,
        pricingModel: metadata.pricingModel,
        approvalMode: metadata.approvalMode,
        fixedPriceKes: metadata.fixedPriceKes,
        subscriptionTier: metadata.subscriptionTier,
        ownerOrganizationId,
        ownerAccountCategory: userAuth.account_category,
      });
      if (pricingError) {
        results.push({ file: file.name, success: false, error: pricingError });
        continue;
      }

      // Compute content hash for duplicate detection
      const arrayBuffer = await file.arrayBuffer();
      const contentSha256 = createHash("sha256").update(Buffer.from(arrayBuffer)).digest("hex");
      
      // Skip exact duplicates already owned by this user
      const { data: existing } = await supabase
        .from("platform_datasets")
        .select("id, title")
        .eq("owner_id", user.id)
        .eq("content_sha256", contentSha256)
        .maybeSingle();
      
      if (existing) {
        skipped.push({
          file: file.name,
          datasetId: existing.id,
          datasetTitle: existing.title,
          reason: "duplicate",
        });
        continue;
      }

      // Duplicate title + publisher + year guard (logical duplicate)
      const duplicateTitle = metadata.title?.trim() || file.name;
      const duplicatePublisher = metadata.publisher?.trim() || "";
      const duplicateYear = Number.isFinite(Number(metadata.year)) ? Number(metadata.year) : null;
      if (duplicatePublisher && duplicateYear !== null) {
        const { data: logicalDuplicate } = await supabase
          .from("platform_datasets")
          .select("id, title")
          .eq("owner_id", user.id)
          .eq("title", duplicateTitle)
          .eq("publisher", duplicatePublisher)
          .eq("year", duplicateYear)
          .neq("content_sha256", contentSha256)
          .maybeSingle();
        if (logicalDuplicate) {
          skipped.push({
            file: file.name,
            datasetId: logicalDuplicate.id,
            datasetTitle: logicalDuplicate.title,
            reason: "duplicate",
          });
          continue;
        }
      }
      
      // Upload file
      const { error: uploadError } = await supabase.storage
        .from("spatial-uploads")
        .upload(path, file, { contentType: file.type || undefined, upsert: false });
      
      if (uploadError) {
        results.push({ file: file.name, success: false, error: uploadError.message });
        continue;
      }
      
      // Create dataset record
      const { data: dataset, error: metadataError } = await supabase.from("platform_datasets").insert({
        title: metadata.title?.trim() || file.name,
        document_type: metadata.documentType,
        year: Number(metadata.year),
        county: metadata.county?.trim() || "",
        format,
        description: metadata.description?.trim() || "",
        tags: parseTags(metadata.tags),
        owner_id: user.id,
        owner_organization: ownerOrganization,
        owner_organization_id: ownerOrganizationId,
        access_level: metadata.accessLevel,
        access_conditions: metadata.accessConditions || {},
        approval_mode: metadata.approvalMode,
        auto_approval_duration: metadata.approvalMode === "automatic"
          ? metadata.autoApprovalDuration || "90_days"
          : null,
        free_category_policy: metadata.freeCategoryPolicy || {},
        pricing_model: metadata.pricingModel,
        fixed_price_kes: metadata.pricingModel === "fixed" ? Number(metadata.fixedPriceKes) : null,
        subscription_tier: metadata.pricingModel === "subscription" ? metadata.subscriptionTier : null,
        version: metadata.version?.trim() || "1.0",
        publisher: metadata.publisher?.trim() || "",
        theme_id: metadata.themeId || null,
        sub_theme_id: metadata.subThemeId || null,
        licence: metadata.licence || "",
        custom_licence_terms: metadata.licence === "Custom Terms" ? metadata.customLicence?.trim() : null,
        quality: metadata.quality || {},
        lineage: [{ action: "Uploaded", version: metadata.version?.trim() || "1.0", publisher: metadata.publisher?.trim() || "", date: new Date().toISOString() }],
        file_name: file.name,
        storage_path: path,
        content_sha256: contentSha256,
        file_pending: false,
      }).select("id").single();
      
      if (metadataError) {
        // Cleanup uploaded file
        await supabase.storage.from("spatial-uploads").remove([path]);
        results.push({ file: file.name, success: false, error: metadataError.message });
        continue;
      }
      
      results.push({ file: file.name, success: true, datasetId: dataset.id });
    }
    
    return NextResponse.json({ success: true, results, skipped });
    
  } catch (error) {
    console.error("Bulk upload error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}