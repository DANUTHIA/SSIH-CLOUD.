"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../app/lib/supabase";
import { datasetFormats, documentTypes } from "../datasets/catalogue";
import { validateUploadedFile } from "../../app/lib/upload-validation";
import { validateDatasetPricing } from "../../app/lib/dataset-pricing";
import DatasetFormatPicker from "../datasets/DatasetFormatPicker";
import { buildDatasetThemes, loadDatasetCategories } from "../datasets/categories";
import { renderPdfFirstPageToPng } from "../datasets/pdfThumbnail";
import { Card, CardHeader, CardActions, Button, Input, Select, Textarea, Badge, Tag } from "../../components/ui";

const MapDigitizer = dynamic(() => import("../map-viewer/MapDigitizer"), {
  ssr: false,
  loading: () => <div className="flex min-h-[520px] items-center justify-center bg-[#F7F4EC] text-[#0D3C25]/50">Loading map digitizer...</div>,
});

const conditionLabels = [
  { key: "identity", label: "Verify requester identity" },
  { key: "organization", label: "Verify requester organization" },
  { key: "payment", label: "Confirm payment" },
  { key: "manual_approval", label: "Manual owner approval" },
];

function parseTags(value) {
  const seen = new Set();
  const result = [];
  for (const raw of String(value ?? "").split(",")) {
    const tag = raw.trim().toLowerCase();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
    if (result.length >= 10) break;
  }
  return result;
}

export default function UploadWorkspace() {
  const [userId, setUserId] = useState("");
  const [profileReady, setProfileReady] = useState(false);
  const [organization, setOrganization] = useState("");
  const [ownerOrganizationId, setOwnerOrganizationId] = useState(null);
  const [ownerAccountCategory, setOwnerAccountCategory] = useState(null);
  const [userOrgRole, setUserOrgRole] = useState(null);
  const [format, setFormat] = useState("");
  const [file, setFile] = useState(null);
  const [files, setFiles] = useState([]);
  const [coverFile, setCoverFile] = useState(null);
  const [coverError, setCoverError] = useState("");
  const [accessLevel, setAccessLevel] = useState("restricted");
  const [activeTab, setActiveTab] = useState("single");
  const [bulkFiles, setBulkFiles] = useState([]);
  const [fileOverrides, setFileOverrides] = useState([]);
  const [savedTemplates, setSavedTemplates] = useState([]);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [conditions, setConditions] = useState({ identity: false, organization: false, payment: false, manual_approval: true });
  const [approvalMode, setApprovalMode] = useState("manual");
  const [autoApprovalDuration, setAutoApprovalDuration] = useState("90_days");
  const [freeCategoryPolicy, setFreeCategoryPolicy] = useState({ verified_students: false, verified_researchers: false });
  const [pricingModel, setPricingModel] = useState(null);
  const [subscriptionTier, setSubscriptionTier] = useState("");
  const [fixedPriceKes, setFixedPriceKes] = useState("");
  const [fixedPriceError, setFixedPriceError] = useState("");
  const [scheduledPublishAt, setScheduledPublishAt] = useState("");
  const [metadata, setMetadata] = useState({ title: "", documentType: "", year: String(new Date().getFullYear()), county: "", format: "", description: "", version: "1.0", publisher: "", themeId: "", themeQuery: "", subThemeId: "", subThemeQuery: "", licence: "", customLicence: "", positionalAccuracy: "", completeness: "", collectionMethod: "", sourceLineage: "", collectionDate: "", tags: "" });
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [uploadStatus, setUploadStatus] = useState("");
  const [ownerDatasets, setOwnerDatasets] = useState([]);
  const [accessRequests, setAccessRequests] = useState([]);
  const [ownerAuditLog, setOwnerAuditLog] = useState([]);
  const [ownerStatus, setOwnerStatus] = useState("");
  const [savingRequestId, setSavingRequestId] = useState("");
  const [ownerChecks, setOwnerChecks] = useState({});

  useEffect(() => {
    let active = true;
    loadDatasetCategories("approved")
      .then((loadedCategories) => {
        if (active) setCategories(loadedCategories);
      })
      .catch((error) => {
        if (active) setCategoriesError(error instanceof Error ? error.message : String(error));
      })
      .finally(() => {
        if (active) setCategoriesLoading(false);
      });
    return () => { active = false; };
  }, []);

  const themes = buildDatasetThemes(categories);
  const selectedTheme = themes.find((theme) => theme.id === metadata.themeId);
  const selectedSubThemes = selectedTheme?.subThemes ?? [];

  const addTag = (tag) => {
    const normalized = String(tag ?? "").trim().toLowerCase();
    if (!normalized) return;
    setMetadata((current) => {
      const next = parseTags(`${current.tags},${normalized}`);
      return { ...current, tags: next.join(", ") };
    });
  };

  const loadOwnerData = useCallback(async (ownerId) => {
    if (!supabase || !ownerId) return;
    const { data: datasets, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("id, title, document_type, year, county, format, access_level, access_conditions, created_at, lifecycle_state")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false });
    if (datasetError) {
      setOwnerStatus(`Could not load your datasets: ${datasetError.message}`);
      return;
    }
    setOwnerDatasets(datasets ?? []);

    if (!datasets?.length) {
      setAccessRequests([]);
      setOwnerAuditLog([]);
      return;
    }

    const [requestsResult, auditResult] = await Promise.all([
      supabase
        .from("dataset_access_requests")
        .select("id, dataset_id, requester_id, requester_organization, requested_format, intended_use, status, condition_checks, created_at, platform_datasets(title, format, access_conditions)")
        .in("dataset_id", datasets.map((dataset) => dataset.id))
        .order("created_at", { ascending: false }),
      supabase
        .from("hub_audit_log")
        .select("id, action, resource_type, resource_id, old_status, new_status, actor_id, occurred_at")
        .in("resource_type", ["platform_datasets", "dataset_access_requests", "dataset_access_grants", "payments"])
        .order("occurred_at", { ascending: false })
        .limit(100),
    ]);

    const requestError = requestsResult.error;
    const requests = requestsResult.data;
    if (requestError) {
      setOwnerStatus(`Could not load access requests: ${requestError.message}`);
      return;
    }

    setAccessRequests(requests ?? []);
    setOwnerChecks((current) => {
      const next = { ...current };
      for (const request of requests ?? []) {
        next[request.id] ??= request.condition_checks ?? {};
      }
      return next;
    });

    const auditError = auditResult.error;
    const auditLog = auditResult.data;
    if (auditError) {
      setOwnerStatus(`Could not load audit log: ${auditError.message}`);
      return;
    }

    const enrichedAuditLog = await Promise.all((auditLog ?? []).map(async (entry) => {
      let datasetTitle = "Unknown";
      let actorEmail = "Unknown";
      let actorOrganization = "—";

      if (entry.resource_type === "platform_datasets" && entry.resource_id) {
        const { data: ds } = await supabase
          .from("platform_datasets")
          .select("title, owner_organization")
          .eq("id", entry.resource_id)
          .maybeSingle();
        if (ds) {
          datasetTitle = ds.title;
          actorOrganization = ds.owner_organization;
        }
      } else if (entry.resource_type === "dataset_access_requests" && entry.resource_id) {
        const { data: req } = await supabase
          .from("dataset_access_requests")
          .select("dataset_id, requester_organization")
          .eq("id", entry.resource_id)
          .maybeSingle();
        if (req) {
          const { data: ds } = await supabase
            .from("platform_datasets")
            .select("title, owner_organization")
            .eq("id", req.dataset_id)
            .maybeSingle();
          if (ds) {
            datasetTitle = ds.title;
            actorOrganization = ds.owner_organization;
          }
          actorOrganization = req.requester_organization;
        }
      } else if (entry.resource_type === "dataset_access_grants" && entry.resource_id) {
        const { data: grant } = await supabase
          .from("dataset_access_grants")
          .select("dataset_id, grantee_id")
          .eq("id", entry.resource_id)
          .maybeSingle();
        if (grant) {
          const { data: ds } = await supabase
            .from("platform_datasets")
            .select("title, owner_organization")
            .eq("id", grant.dataset_id)
            .maybeSingle();
          if (ds) {
            datasetTitle = ds.title;
            actorOrganization = ds.owner_organization;
          }
          const { data: u } = await supabase.auth.admin.getUserById(grant.grantee_id);
          if (u?.user?.email) actorEmail = u.user.email;
        }
      } else if (entry.resource_type === "payments" && entry.resource_id) {
        const { data: pay } = await supabase
          .from("payments")
          .select("dataset_id, payer_id")
          .eq("id", entry.resource_id)
          .maybeSingle();
        if (pay) {
          const { data: ds } = await supabase
            .from("platform_datasets")
            .select("title, owner_organization")
            .eq("id", pay.dataset_id)
            .maybeSingle();
          if (ds) {
            datasetTitle = ds.title;
            actorOrganization = ds.owner_organization;
          }
          const { data: u } = await supabase.auth.admin.getUserById(pay.payer_id);
          if (u?.user?.email) actorEmail = u.user.email;
        }
      }

      return {
        ...entry,
        dataset_title: datasetTitle,
        actor_email: actorEmail,
        actor_organization: actorOrganization,
      };
    }));

    setOwnerAuditLog(enrichedAuditLog);
  }, []);

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      if (!supabase) {
        setUploadStatus("Supabase is not configured. Uploading and access requests are unavailable.");
        setProfileReady(true);
        return;
      }
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (!active) return;
      if (userError) {
        setUploadStatus(`Could not verify your account: ${userError.message}`);
        setProfileReady(true);
        return;
      }
      if (!user) {
        setUploadStatus("Sign in with an approved account to upload datasets and manage requests.");
        setProfileReady(true);
        return;
      }

      setUserId(user.id);
      // Resolve the signed-in user's ACTIVE organization only:
      // user_authorizations filtered to access_status = 'approved' AND is_active = true.
      // Never accept org names from user metadata / registration applications
      // (free text), otherwise another org (e.g. KNBS) can be saved for this uploader.
      const { data: userAuth } = await supabase
        .from("user_authorizations")
        .select("account_category, organization_id, org_role")
        .eq("user_id", user.id)
        .eq("access_status", "approved")
        .eq("is_active", true)
        .maybeSingle();
      if (userAuth?.organization_id) {
        setOwnerOrganizationId(userAuth.organization_id);
        setOwnerAccountCategory(userAuth.account_category);
        setUserOrgRole(userAuth?.org_role ?? null);
        const { data: org } = await supabase
          .from("organizations")
          .select("canonical_name")
          .eq("id", userAuth.organization_id)
          .maybeSingle();
        if (org?.canonical_name) {
          setOrganization(org.canonical_name);
        }
      } else {
        setOwnerOrganizationId(null);
        setOwnerAccountCategory(userAuth?.account_category ?? null);
      }

      setProfileReady(true);
      void loadOwnerData(user.id);
    };

    void loadProfile();
    return () => { active = false; };
  }, [loadOwnerData]);

  const MAX_COVER_BYTES = 5 * 1024 * 1024;

  const validateCover = (file) => {
    if (!file) return null;
    if (!file.type || !file.type.startsWith("image/")) return "Cover must be an image file.";
    if (file.size > MAX_COVER_BYTES) return "Cover image must be under 5 MB.";
    return null;
  };

  const handleCoverChange = (event) => {
    const file = event.target.files?.[0] ?? null;
    const error = validateCover(file);
    if (error) {
      setCoverFile(null);
      setCoverError(error);
      return;
    }
    setCoverFile(file);
    setCoverError("");
  };

  const validateFixedPrice = (value) => {
    const trimmed = String(value ?? "").trim();
    if (trimmed === "") return null;
    const n = Number(trimmed);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) return "Enter a whole KES amount greater than zero.";
    return null;
  };

  const validateFixedPriceField = (value) => {
    const error = validateFixedPrice(value);
    if (error !== null) {
      setFixedPriceError(error);
      return error;
    }
    setFixedPriceError("");
    return "";
  };

  const handleUpload = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!supabase || !userId) {
      setUploadStatus("Sign in with an approved account before uploading.");
      return;
    }
    if (!themes.some((theme) => theme.id === metadata.themeId)) {
      setUploadStatus("Select a valid theme from the list before uploading.");
      return;
    }
    if (metadata.subThemeId && !selectedSubThemes.some((subTheme) => subTheme.id === metadata.subThemeId)) {
      setUploadStatus("Select a sub-theme from the list or clear the sub-theme selection.");
      return;
    }
    if (!format) {
      setUploadStatus("Select the data format before choosing a file.");
      return;
    }
    if (!file) {
      setUploadStatus("Choose a file that matches the selected format.");
      return;
    }
    if (!organization.trim()) {
      setUploadStatus("Enter the uploader or organization name.");
      return;
    }
    if (ownerOrganizationId && userOrgRole !== "admin" && userOrgRole !== "uploader") {
      setUploadStatus(
        "Only org admins and uploaders can save datasets under an organization."
      );
      return;
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = `${userId}/${crypto.randomUUID()}-${safeName}`;
    const validation = validateUploadedFile(file, {
      kind: "dataset",
      format,
      userId,
      storagePath: path,
      uploadPath: "single",
    });
    if (!validation.ok) {
      setUploadStatus(validation.reason);
      return;
    }

    const pricingError = validateDatasetPricing({
      accessLevel,
      pricingModel,
      approvalMode,
      fixedPriceKes,
      subscriptionTier,
      ownerOrganizationId,
      ownerAccountCategory,
    });
    if (pricingError) {
      setUploadStatus(pricingError);
      return;
    }
    if (
      conditions.payment === true
      && (accessLevel === "open" || pricingModel === "free" || pricingModel === "subscription")
    ) {
      setUploadStatus("Payment cannot be a required access condition for open, free, or subscription datasets.");
      return;
    }

    const resolvedPricing = pricingModel;
    const effectiveApprovalMode = approvalMode;
    const effectiveAutoApprovalDuration = effectiveApprovalMode === "automatic" && autoApprovalDuration ? autoApprovalDuration : null;
    if (process.env.NODE_ENV === "development") {
      // Dev-only observability: confirm the selected approval mode is what will be persisted.
      // No secrets or PII in this log.
      console.log("Upload submit: approval_mode =", effectiveApprovalMode);
    }

    setUploadStatus("Uploading and saving dataset metadata...");
    const { error: fileErrorFromStorage } = await supabase.storage
      .from("spatial-uploads")
      .upload(path, file, { contentType: file.type || undefined, upsert: false });
    if (fileErrorFromStorage) {
      const message = fileErrorFromStorage.message.toLowerCase().includes("bucket not found")
        ? "Upload storage is not configured. Apply the dataset interoperability migration and create the spatial-uploads bucket."
        : `File upload failed: ${fileErrorFromStorage.message}`;
      setUploadStatus(message);
      return;
    }

    setUploadStatus("Calculating file hash for duplicate detection...");
    const arrayBuffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const contentSha256 = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");

    const { data: exactDuplicate } = await supabase
      .from("platform_datasets")
      .select("id, title, publisher, year")
      .eq("owner_id", userId)
      .eq("content_sha256", contentSha256)
      .maybeSingle();

    if (exactDuplicate) {
      const confirmed = window.confirm(
        `You already uploaded this file as '${exactDuplicate.title}'. Upload anyway?`
      );
      if (!confirmed) {
        await supabase.storage.from("spatial-uploads").remove([path]);
        setUploadStatus("Upload cancelled - duplicate detected.");
        return;
      }
    }

    const { data: potentialDuplicate } = await supabase
      .from("platform_datasets")
      .select("id, title, publisher, year")
      .eq("title", metadata.title.trim())
      .eq("publisher", metadata.publisher.trim())
      .eq("year", Number(metadata.year))
      .neq("content_sha256", contentSha256)
      .maybeSingle();

    if (potentialDuplicate) {
      const confirmed = window.confirm(
        `A dataset with the same title, publisher, and year already exists:\n\n` +
        `Title: ${potentialDuplicate.title}\n` +
        `Publisher: ${potentialDuplicate.publisher}\n` +
        `Year: ${potentialDuplicate.year}\n\n` +
        `Do you want to continue uploading?`
      );
      if (!confirmed) {
        await supabase.storage.from("spatial-uploads").remove([path]);
        setUploadStatus("Upload cancelled - potential duplicate detected.");
        return;
      }
    }

    const accessConditions = accessLevel === "restricted"
      ? Object.fromEntries(conditionLabels.map(({ key }) => [key, conditions[key]]))
      : {};
    const lifecycleState = scheduledPublishAt ? "draft" : "published";
    const scheduledPublishAtValue = scheduledPublishAt ? new Date(scheduledPublishAt).toISOString() : null;
    const { data: newDataset, error: metadataError } = await supabase.from("platform_datasets").insert({
      title: metadata.title.trim(),
      document_type: metadata.documentType,
      year: Number(metadata.year),
      county: metadata.county.trim(),
      format,
      description: metadata.description.trim(),
      tags: parseTags(metadata.tags),
      owner_id: userId,
      owner_organization: organization.trim(),
      owner_organization_id: ownerOrganizationId,
      access_level: accessLevel,
      access_conditions: accessConditions,
      version: metadata.version.trim(),
      publisher: metadata.publisher.trim(),
      theme_id: metadata.themeId || null,
      sub_theme_id: metadata.subThemeId || null,
      licence: metadata.licence,
      custom_licence_terms: metadata.licence === "Custom Terms" ? metadata.customLicence.trim() : null,
      quality: {
        positional_accuracy: metadata.positionalAccuracy.trim() || "Not stated",
        completeness: metadata.completeness.trim() || "Not stated",
        collection_method: metadata.collectionMethod.trim() || "Not stated",
        source_lineage: metadata.sourceLineage.trim() || "Not stated",
        collection_date: metadata.collectionDate || null,
      },
      lineage: [{ action: "Uploaded", version: metadata.version.trim(), publisher: metadata.publisher.trim(), date: new Date().toISOString() }],
      file_name: file.name,
      storage_path: path,
      approval_mode: effectiveApprovalMode,
      auto_approval_duration: effectiveAutoApprovalDuration,
      free_category_policy: freeCategoryPolicy,
      pricing_model: resolvedPricing,
      fixed_price_kes: resolvedPricing === "fixed" ? Number(fixedPriceKes) : null,
      subscription_tier: resolvedPricing === "subscription" ? subscriptionTier : null,
      content_sha256: contentSha256,
      lifecycle_state: lifecycleState,
      scheduled_publish_at: scheduledPublishAtValue,
    }).select("id").single();
    if (metadataError) {
      console.error("Dataset metadata save failed:", metadataError);
      const { error: cleanupError } = await supabase.storage.from("spatial-uploads").remove([path]);
      setUploadStatus(cleanupError
        ? "Failed to save dataset metadata and the uploaded file could not be removed. Check your access conditions and try again."
        : "Failed to save dataset metadata; the uploaded file was removed. Check your access conditions and try again.");
      return;
    }

    let coverSaved = false;
    if (coverFile) {
      const ext = String(coverFile.name.split(".").pop() ?? "bin").toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
      const coverPath = `${userId}/${newDataset.id}/cover.${ext}`;
      try {
        const { error: coverUploadError } = await supabase.storage
          .from("dataset-previews")
          .upload(coverPath, coverFile, { contentType: coverFile.type || undefined, upsert: true });
        if (coverUploadError) throw coverUploadError;
        const { error: coverUpdateError } = await supabase
          .from("platform_datasets")
          .update({ cover_image_path: coverPath })
          .eq("id", newDataset.id);
        if (coverUpdateError) throw coverUpdateError;
        coverSaved = true;
      } catch (err) {
        console.error("Cover image upload failed:", err);
        setUploadStatus((current) =>
          `${current} Cover image not saved: ${err instanceof Error ? err.message : String(err)}.`,
        );
      }

    }

    let pdfThumbnailReady = false;
    if (format === "PDF") {
      try {
        const thumbBlob = await renderPdfFirstPageToPng(file);
        const thumbnailPath = `${userId}/${newDataset.id}/thumbnail.png`;
        const { error: uploadError } = await supabase.storage
          .from("dataset-previews")
          .upload(thumbnailPath, thumbBlob, { contentType: "image/png", upsert: true });
        if (uploadError) throw uploadError;
        const { error: updateError } = await supabase
          .from("platform_datasets")
          .update({
            preview_assets: { pdf_thumbnail: thumbnailPath, preview_kind: "pdf-thumbnail" },
            preview_status: "ready",
          })
          .eq("id", newDataset.id);
        if (updateError) throw updateError;
        pdfThumbnailReady = true;
      } catch (err) {
        console.error("Client-side PDF thumbnail failed:", err);
      }

    }

    const coverNote = coverSaved ? " Cover image saved." : coverFile ? " Cover image not saved." : "";
    const previewNote = format === "PDF"
      ? pdfThumbnailReady
        ? " First-page preview ready."
        : " PDF preview could not be generated; it can be regenerated from the dataset card."
      : " This format is download-only; no preview was generated.";
    setUploadStatus(`Uploaded ${file.name} as ${format}. The dataset is ${accessLevel}.${coverNote}${previewNote}`);
    setFile(null);
    setCoverFile(null);
    setCoverError("");
    setFormat("");
    setAccessLevel("restricted");
    setConditions({ identity: false, organization: false, payment: false, manual_approval: true });
    setApprovalMode("manual");
    setAutoApprovalDuration("90_days");
    setFreeCategoryPolicy({ verified_students: false, verified_researchers: false });
    setScheduledPublishAt("");
    setPricingModel(null);
    setSubscriptionTier("");
    setFixedPriceKes("");
    setFixedPriceError("");
    setMetadata({ title: "", documentType: "", year: String(new Date().getFullYear()), county: "", format: "", description: "", version: "1.0", publisher: "", themeId: "", themeQuery: "", subThemeId: "", subThemeQuery: "", licence: "", customLicence: "", positionalAccuracy: "", completeness: "", collectionMethod: "", sourceLineage: "", collectionDate: "", tags: "" });
    form.reset();
    if (format === "IFC") {
      try {
        const response = await fetch("/api/ifc/extract-metadata", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ datasetId: newDataset.id, filePath: path })
        });
        if (!response.ok) console.warn("IFC metadata extraction trigger failed");
      } catch (e) {
        console.warn("IFC metadata extraction trigger failed:", e);
      }
    }
    void loadOwnerData(userId);
  };

  const handleBulkUpload = async () => {
    if (!supabase || !userId || bulkFiles.length === 0) return;
    if (!themes.some((theme) => theme.id === metadata.themeId)) {
      setUploadStatus("Select a valid theme from the list before uploading.");
      return;
    }
    if (metadata.subThemeId && !selectedSubThemes.some((subTheme) => subTheme.id === metadata.subThemeId)) {
      setUploadStatus("Select a sub-theme from the list or clear the sub-theme selection.");
      return;
    }

    setUploadStatus("Uploading files in bulk...");

    const formData = new FormData();
    formData.append("sharedMetadata", JSON.stringify({
      ...metadata,
      accessLevel,
      accessConditions: conditions,
      pricingModel,
      fixedPriceKes,
      subscriptionTier,
      approvalMode,
      autoApprovalDuration,
      freeCategoryPolicy,
    }));
    bulkFiles.forEach((f) => formData.append("files", f));
    formData.append("fileOverrides", JSON.stringify(fileOverrides));

    try {
      const response = await fetch("/api/upload/bulk", {
        method: "POST",
        headers: { Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}` },
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        setUploadStatus(`Bulk upload failed: ${result.error || "Unknown error"}`);
        return;
      }

      const successful = result.results?.filter((r) => r.success).length || 0;
      const failedItems = result.results?.filter((r) => !r.success) || [];
      const failed = failedItems.length;
      const skipped = result.skipped || [];
      const skippedNames = skipped.map((s) => s.file).join(", ");
      const failureDetails = failedItems.map((item) => `${item.file}: ${item.error}`).join("; ");

      setUploadStatus(
        `Bulk upload complete: ${successful} successful, ${skipped.length} skipped as duplicates, ${failed} failed.` +
        (skippedNames ? ` Skipped: ${skippedNames}.` : "") +
        (failureDetails ? ` Failed: ${failureDetails}` : "")
      );
      setBulkFiles([]);
      setFileOverrides([]);
      void loadOwnerData(userId);
    } catch (e) {
      setUploadStatus(`Bulk upload failed: ${e instanceof Error ? e.message : "Unknown error"}`);
    }
  };

  const [showNewTemplate, setShowNewTemplate] = useState(false);

  const loadTemplates = async () => {
    if (!supabase) return;
    try {
      const response = await fetch("/api/upload/templates", {
        headers: { Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}` },
      });
      const result = await response.json();
      if (response.ok) setSavedTemplates(result.templates || []);
    } catch (e) {
      console.warn("Failed to load templates:", e);
    }
  };

  const saveTemplate = async () => {
    if (!supabase || !newTemplateName.trim()) return;

    try {
      const response = await fetch("/api/upload/templates", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`
        },
        body: JSON.stringify({ name: newTemplateName, metadata }),
      });

      if (!response.ok) throw new Error("Failed to save template");

      setNewTemplateName("");
      setShowNewTemplate(false);
      void loadTemplates();
    } catch (e) {
      setUploadStatus(`Failed to save template: ${e instanceof Error ? e.message : "Unknown error"}`);
    }
  };

  const loadTemplate = (templateMetadata) => {
    setMetadata(templateMetadata);
    setActiveTab("single");
  };

  const deleteTemplate = async (templateId) => {
    if (!supabase) return;

    try {
      const response = await fetch(`/api/upload/templates?id=${templateId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}` },
      });

      if (!response.ok) throw new Error("Failed to delete template");

      void loadTemplates();
    } catch (e) {
      setUploadStatus(`Failed to delete template: ${e instanceof Error ? e.message : "Unknown error"}`);
    }
  };

  useEffect(() => {
    if (userId) void loadTemplates();
  }, [userId]);

  const updateRequestDecision = async (request, status) => {
    if (!supabase) return;
    const checks = ownerChecks[request.id] ?? {};
    const requirements = request.platform_datasets?.access_conditions ?? {};
    const unmet = conditionLabels
      .filter(({ key }) => requirements[key] === true && checks[key] !== true)
      .map(({ label }) => label);
    if (status === "approved" && unmet.length) {
      setOwnerStatus(`Verify all required conditions before approval: ${unmet.join(", ")}.`);
      return;
    }

    setSavingRequestId(request.id);
    setOwnerStatus(status === "approved" ? "Approving access..." : "Denying access...");
    const { error } = await supabase.from("dataset_access_requests").update({
      status,
      condition_checks: status === "approved" ? checks : request.condition_checks,
      reviewed_at: new Date().toISOString(),
    }).eq("id", request.id).eq("status", "pending");
    if (error) {
      setOwnerStatus(`Could not update the access request: ${error.message}`);
      setSavingRequestId("");
      return;
    }

    if (status === "approved") {
      // Server API with bearer auth + service-role + owner verification; never widens RLS
      const { data: { session } } = await supabase.auth.getSession();
      await fetch(`/api/admin/access-requests/${request.id}/approve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
      });
    }

    setOwnerStatus(`Access request ${status}.`);
    setSavingRequestId("");
    void loadOwnerData(userId);
  };

  const handleLifecycleChange = async (datasetId, newState) => {
    if (!supabase) return;

    if (newState === 'withdrawn') {
      const confirmed = window.confirm(
        'Withdrawing this dataset will remove it from search and listings. ' +
        'Existing access grants will continue to work, but no new requests can be made. ' +
        'If withdrawn within 7 days of a purchase, buyers will be offered a refund. ' +
        'Are you sure you want to proceed?'
      );
      if (!confirmed) return;
    }

    const updates = { lifecycle_state: newState };

    if (newState === 'withdrawn') {
      updates.withdrawal_reason = 'Withdrawn by owner';
      updates.withdrawn_at = new Date().toISOString();
      updates.withdrawn_by = userId;

      const { data: recentPurchases } = await supabase
        .from("payments")
        .select("payer_id, completed_at")
        .eq("dataset_id", datasetId)
        .eq("status", "completed")
        .gte("completed_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

      if (recentPurchases && recentPurchases.length > 0) {
        updates.withdrawal_notified_buyers = true;
      }
    }

    const { error } = await supabase
      .from("platform_datasets")
      .update(updates)
      .eq("id", datasetId)
      .eq("owner_id", userId);

    if (error) {
      setOwnerStatus(`Could not update lifecycle state: ${error.message}`);
      return;
    }

    setOwnerStatus(`Dataset lifecycle updated to ${newState}.`);
    void loadOwnerData(userId);
  };

  if (!profileReady) return <div className="p-8 text-sm text-[#0D3C25]/50">Loading uploader workspace...</div>;

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      <Card>
        <CardHeader
          title="Upload a dataset"
          subtitle="Choose a supported file format first. New datasets are Restricted by default; only the uploader can approve access."
          badge={<Badge variant="info" size="sm">Dataset intake</Badge>}
        />

        <div className="mb-5 border-b border-[#1E7A55]/20">
          <nav className="flex gap-1" role="tablist" aria-label="Upload mode">
            <Button variant={activeTab === "single" ? "primary" : "ghost"} size="sm" role="tab" aria-selected={activeTab === "single"} onClick={() => setActiveTab("single")}>Single file</Button>
            <Button variant={activeTab === "bulk" ? "primary" : "ghost"} size="sm" role="tab" aria-selected={activeTab === "bulk"} onClick={() => setActiveTab("bulk")}>Bulk upload</Button>
            <Button variant={activeTab === "templates" ? "primary" : "ghost"} size="sm" role="tab" aria-selected={activeTab === "templates"} onClick={() => setActiveTab("templates")}>Templates</Button>
          </nav>
        </div>

        {activeTab === "single" && (
          <form onSubmit={handleUpload} className="grid gap-4 md:grid-cols-2">
            <DatasetFormatPicker
              label="1. Select the data format"
              id="upload-format"
              required
              value={format}
              onChange={(value) => { setFormat(value); setFile(null); }}
              placeholder="Choose a format before selecting a file"
              showExtensions
              hint="Search by format or extension. Maximum size: 50 MB per dataset file."
            />
            <Input
              id="upload-file"
              type="file"
              accept={datasetFormats.find((item) => item.value === format)?.extensions.join(",")}
              required
              disabled={!format}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              label="2. Select a matching file"
              hint="Maximum size: 50 MB per file."
              className="w-full cursor-pointer"
            />
            {format === "Shapefile" && <Tag variant="outlined">Upload the Shapefile components together in one ZIP archive.</Tag>}

            <Input
              id="upload-cover"
              type="file"
              accept="image/*"
              onChange={handleCoverChange}
              label="Cover image (optional)"
              className="w-full cursor-pointer"
            />
            {coverError && <p className="mt-1 text-[10px] text-[var(--color-danger)]">{coverError}</p>}

            <Input
              label="Title"
              id="upload-title"
              required
              maxLength={200}
              value={metadata.title}
              onChange={(event) => setMetadata((current) => ({ ...current, title: event.target.value }))}
            />
            <Select
              label="Document type"
              id="upload-document-type"
              required
              value={metadata.documentType}
              onChange={(event) => setMetadata((current) => ({ ...current, documentType: event.target.value }))}
              options={[{ value: "", label: "Choose document type" }, ...documentTypes.map((type) => ({ value: type, label: type }))]}
            />
            <Input
              label="Year"
              id="upload-year"
              type="number"
              min={1800}
              max={2200}
              required
              value={metadata.year}
              onChange={(event) => setMetadata((current) => ({ ...current, year: event.target.value }))}
            />
            <Input
              label="County / location"
              id="upload-county"
              required
              maxLength={160}
              value={metadata.county}
              onChange={(event) => setMetadata((current) => ({ ...current, county: event.target.value }))}
              placeholder="e.g. Kisumu County"
            />
            <ThemePicker
              label="Theme"
              id="upload-theme"
              required
              value={themes.find((theme) => theme.id === metadata.themeId)?.name ?? metadata.themeQuery ?? ""}
              options={themes}
              disabled={categoriesLoading || !!categoriesError}
              hint={categoryPickerHint(categoriesLoading, categoriesError, themes.length, "No active themes available.")}
              parentId={null}
              onChange={(themeQuery) => {
                const theme = themes.find((option) => option.name === themeQuery);
                setMetadata((current) => ({
                  ...current,
                  themeId: theme?.id ?? "",
                  themeQuery: themeQuery === "Other (propose new)" ? "" : themeQuery,
                  subThemeId: "",
                  subThemeQuery: "",
                }));
              }}
              onThemeSelected={({ id, name, category }) => {
                setMetadata((current) => ({
                  ...current,
                  themeId: id,
                  themeQuery: name,
                  subThemeId: "",
                  subThemeQuery: "",
                }));
                if (category) setCategories((current) => current.some((c) => c.id === category.id) ? current : [...current, category]);
                void addTag(name.toLowerCase());
              }}
            />
            <ThemePicker
              label="Sub-theme"
              id="upload-sub-theme"
              value={selectedSubThemes.find((subTheme) => subTheme.id === metadata.subThemeId)?.name ?? metadata.subThemeQuery ?? ""}
              options={selectedSubThemes}
              disabled={!metadata.themeId || categoriesLoading || !!categoriesError || selectedSubThemes.length === 0}
              hint={categoryPickerHint(categoriesLoading, categoriesError, selectedSubThemes.length, metadata.themeId ? "No active sub-themes for this theme." : "Select a theme first.")}
              parentId={metadata.themeId}
              allowOther={!!metadata.themeId}
              onChange={(subThemeQuery) => {
                const subTheme = selectedSubThemes.find((option) => option.name === subThemeQuery);
                setMetadata((current) => ({ ...current, subThemeId: subTheme?.id ?? "", subThemeQuery }));
              }}
              onThemeSelected={({ id, name, category }) => {
                setMetadata((current) => ({ ...current, subThemeId: id, subThemeQuery: name }));
                if (category) setCategories((current) => current.some((c) => c.id === category.id) ? current : [...current, category]);
              }}
            />
            <Input
              label="Uploader / organization"
              id="upload-organization"
              required
              maxLength={200}
              value={organization}
              disabled={Boolean(ownerOrganizationId)}
              onChange={(event) => setOrganization(event.target.value)}
            />
            <Select
              label="Access level"
              id="upload-access-level"
              value={accessLevel}
              onChange={(event) => setAccessLevel(event.target.value)}
              options={[
                { value: "restricted", label: "Restricted · approval required" },
                { value: "open", label: "Open · public download" },
              ]}
            />
            <Textarea
              label="Short description"
              id="upload-description"
              required
              minLength={5}
              maxLength={2000}
              value={metadata.description}
              onChange={(event) => setMetadata((current) => ({ ...current, description: event.target.value }))}
              placeholder="Describe the dataset and its coverage."
              className="md:col-span-2"
            />
            <Input
              label="Tags"
              id="upload-tags"
              value={metadata.tags}
              onChange={(event) => setMetadata((current) => ({ ...current, tags: event.target.value }))}
              placeholder="Comma-separated keywords (max 10)"
              hint="Separate tags with commas. At most 10 tags; tags are matched against search keywords."
              className="md:col-span-2"
            />

            {accessLevel === "restricted" && (
              <Card className="md:col-span-2 border-[#1E7A55]/30">
                <p className="text-xs font-bold text-[var(--color-ink)]/70 mb-2">Access conditions · all unchecked conditions are not required</p>
                <div className="space-y-2">
                  {conditionLabels.filter(({ key }) => key !== "manual_approval").map(({ key, label }) => {
                    const disabled = key === "payment" && pricingModel === "free";
                    return (
                      <label key={key} className={`flex items-center gap-2 text-xs text-[#0D3C25]/70 ${disabled ? "opacity-50" : ""}`}>
                        <input type="checkbox" checked={disabled ? false : conditions[key]} onChange={(event) => setConditions((current) => ({ ...current, [key]: event.target.checked }))} disabled={disabled} className="h-4 w-4 rounded border-[#1E7A55]/30 text-[#0D3C25] focus:ring-2 focus:ring-[#1E7A55]/20" />
                        {label}
                        {disabled && <span className="text-[9px] text-[#0D3C25]/50 ml-1">(not required with free access)</span>}
                      </label>
                    );
                  })}
                  {approvalMode === "manual"
                    ? <p className="text-xs font-semibold text-[#0D3C25]/70">Manual owner approval is required for restricted datasets.</p>
                    : <p className="text-xs font-semibold text-[#1E7A55]/70">Automatic mode: access granted immediately after confirmed payment.</p>}
                </div>
              </Card>
            )}

            <Card className="md:col-span-2">
              <CardHeader title="Pricing model" subtitle="Choose how access is granted" badge={<Badge variant="info" size="sm">Pricing</Badge>} />
              <Select
                label="Pricing model"
                id="upload-pricing-model"
                required
                value={pricingModel ?? ""}
                onChange={(event) => {
                  setPricingModel(event.target.value);
                  if (event.target.value === "free") {
                    setFixedPriceKes("");
                    setFixedPriceError("");
                    setSubscriptionTier("");
                  }
                  if (event.target.value === "fixed") setSubscriptionTier("");
                  if (event.target.value === "subscription") {
                    setFixedPriceKes("");
                    setFixedPriceError("");
                    setSubscriptionTier("small");
                  }
                }}
                options={[
                  { value: "free", label: "Free · no payment required" },
                  { value: "fixed", label: "Fixed price · KES per download" },
                  ...(ownerAccountCategory === "organization"
                    ? [{ value: "subscription", label: "Subscription · organizational access" }]
                    : []),
                ]}
              />
            </Card>

            {accessLevel === "restricted" && pricingModel === "fixed" && (
              <Card>
                <CardHeader title="Fixed price (KES)" badge={<Badge variant="info" size="sm">Pricing</Badge>} />
                <Input
                  label="Price per download"
                  id="upload-fixed-price"
                  type="number"
                  step="1"
                  value={fixedPriceKes}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/[^\d]/g, "");
                    setFixedPriceKes(digits);
                    validateFixedPriceField(digits);
                  }}
                  error={fixedPriceError}
                  placeholder="Whole KES amount"
                />
                <p className="mt-2 text-xs text-[#0D3C25]/50">Whole KES only, greater than zero. Required when pricing is fixed.</p>
              </Card>
            )}

            {accessLevel === "restricted" && pricingModel === "subscription" && (
              <Card>
                <CardHeader title="Organisational subscription" badge={<Badge variant="info" size="sm">Pricing</Badge>} />
                <div className="grid grid-cols-2 gap-2">
                  <label className="font-semibold text-sm text-[#0D3C25]">Tier</label>
                  <Select
                    id="subscription-tier"
                    required
                    value={subscriptionTier}
                    onChange={(event) => setSubscriptionTier(event.target.value)}
                    options={[
                      { value: "small", label: "Small · KES 15,000/year" },
                      { value: "medium", label: "Medium · KES 35,000/year" },
                      { value: "large", label: "Large · KES 75,000/year" },
                    ]}
                  />
                </div>
                <p className="mt-2 text-xs text-[#0D3C25]/50">Subscription covers downloads of paid datasets from this uploader while active. Access ends when subscription lapses.</p>
              </Card>
            )}

            <Card>
              <CardHeader title="Approval mode" subtitle="Choose whether restricted access is immediate or reviewed" badge={<Badge variant="info" size="sm">Approval</Badge>} />
              <div className="grid grid-cols-2 gap-2">
                <Button variant={approvalMode === "manual" ? "primary" : "ghost"} size="sm" onClick={() => setApprovalMode("manual")}>
                  Manual approval
                  <span className="text-[10px] text-[#0D3C25]/50 block">· Owner reviews each restricted access request</span>
                </Button>
                <Button variant={approvalMode === "automatic" ? "primary" : "ghost"} size="sm" onClick={() => setApprovalMode("automatic")}>
                  Automatic approval
                  <span className="text-[10px] text-[#0D3C25]/50 block">· Free access is instant; payments still confirm first</span>
                </Button>
              </div>
              {approvalMode === "automatic" && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <label className="font-semibold text-sm text-[#0D3C25]">Default access duration</label>
                  <Select
                    id="auto-approval-duration"
                    value={autoApprovalDuration}
                    onChange={(e) => setAutoApprovalDuration(e.target.value)}
                    options={[
                      { value: "30_days", label: "30 days" },
                      { value: "90_days", label: "90 days" },
                      { value: "1_year", label: "1 year" },
                      { value: "permanent", label: "Permanent" },
                    ]}
                  />
                </div>
              )}
              <p className="mt-2 text-xs text-[#0D3C25]/50">Open access must use Automatic approval. Restricted free datasets can be Manual or Automatic.</p>
            </Card>

            <Card>
              <CardHeader title="Scheduled publishing" subtitle="Set a future publish date" badge={<Badge variant="info" size="sm">Scheduling</Badge>} />
              <div className="grid grid-cols-2 gap-2">
                <label className="font-semibold text-sm text-[#0D3C25]">Publish date & time</label>
                <Input
                  id="scheduled-publish"
                  type="datetime-local"
                  value={scheduledPublishAt}
                  onChange={(e) => setScheduledPublishAt(e.target.value)}
                  placeholder="Select date and time"
                />
              </div>
              <p className="mt-2 text-xs text-[#0D3C25]/50">The dataset will be published automatically at the specified time. It will remain in draft state until then.</p>
            </Card>

            <CardActions className="md:col-span-2">
              <Button variant="primary" type="submit" disabled={!userId || !format}>Upload dataset</Button>
              {file && format && <Tag variant="outlined">Selected {file.name} · {format}</Tag>}
            </CardActions>
          </form>
        )}

        {uploadStatus && <p role="status" className="rounded-md border border-[#62F8B3]/40 bg-[#62F8B3]/10 px-3 py-2 text-sm text-[#0D3C25]">{uploadStatus}</p>}

        {activeTab === "bulk" && (
          <section className="space-y-5">
            <CardHeader
              title="Upload multiple datasets"
              subtitle="Select multiple files and apply shared metadata. Per-file overrides can be configured below."
              badge={<Badge variant="info" size="sm">Bulk upload</Badge>}
            />

            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader title="Shared metadata - applies to all files" badge={<Badge variant="info" size="sm">Metadata</Badge>} />
                <div className="space-y-2">
                  <Input placeholder="Title prefix (e.g. County Roads - )" value={metadata.title} onChange={(e) => setMetadata({...metadata, title: e.target.value})} />
                  <Select value={metadata.documentType} onChange={(e) => setMetadata({...metadata, documentType: e.target.value})} options={[{ value: "", label: "Choose document type" }, ...documentTypes.map((type) => ({ value: type, label: type }))]} />
                  <Input type="number" min={1800} max={2200} placeholder="Year" value={metadata.year} onChange={(e) => setMetadata({...metadata, year: e.target.value})} />
                  <Input placeholder="County / location" value={metadata.county} onChange={(e) => setMetadata({...metadata, county: e.target.value})} />
                  <ThemePicker
                    label="Theme"
                    id="bulk-upload-theme"
                    required
                    value={themes.find((theme) => theme.id === metadata.themeId)?.name ?? metadata.themeQuery ?? ""}
                    options={themes}
                    disabled={categoriesLoading || !!categoriesError}
                    hint={categoryPickerHint(categoriesLoading, categoriesError, themes.length, "No active themes available.")}
                    parentId={null}
                    onChange={(themeQuery) => {
                      const theme = themes.find((option) => option.name === themeQuery);
                      setMetadata((current) => ({
                        ...current,
                        themeId: theme?.id ?? "",
                        themeQuery: themeQuery === "Other (propose new)" ? "" : themeQuery,
                        subThemeId: "",
                        subThemeQuery: "",
                      }));
                    }}
                    onThemeSelected={({ id, name, category }) => {
                      setMetadata((current) => ({
                        ...current,
                        themeId: id,
                        themeQuery: name,
                        subThemeId: "",
                        subThemeQuery: "",
                      }));
                      if (category) setCategories((current) => current.some((c) => c.id === category.id) ? current : [...current, category]);
                      void addTag(name.toLowerCase());
                    }}
                  />
                  <ThemePicker
                    label="Sub-theme (optional)"
                    id="bulk-upload-sub-theme"
                    value={selectedSubThemes.find((subTheme) => subTheme.id === metadata.subThemeId)?.name ?? metadata.subThemeQuery ?? ""}
                    options={selectedSubThemes}
                    disabled={!metadata.themeId || categoriesLoading || !!categoriesError || selectedSubThemes.length === 0}
                    hint={categoryPickerHint(categoriesLoading, categoriesError, selectedSubThemes.length, metadata.themeId ? "No active sub-themes for this theme." : "Select a theme first.")}
                    parentId={metadata.themeId}
                    allowOther={!!metadata.themeId}
                    onChange={(subThemeQuery) => {
                      const subTheme = selectedSubThemes.find((option) => option.name === subThemeQuery);
                      setMetadata((current) => ({ ...current, subThemeId: subTheme?.id ?? "", subThemeQuery }));
                    }}
                    onThemeSelected={({ id, name, category }) => {
                      setMetadata((current) => ({ ...current, subThemeId: id, subThemeQuery: name }));
                      if (category) setCategories((current) => current.some((c) => c.id === category.id) ? current : [...current, category]);
                    }}
                  />
                  <Input placeholder="Uploader / organization" value={organization} onChange={(e) => setOrganization(e.target.value)} />
                  <Select label="Shared access level" value={accessLevel} onChange={(e) => setAccessLevel(e.target.value)} options={[{ value: "restricted", label: "Restricted" }, { value: "open", label: "Open" }]} />
                  <Select
                    label="Shared pricing model"
                    value={pricingModel ?? ""}
                    onChange={(e) => {
                      setPricingModel(e.target.value);
                      if (e.target.value === "free") {
                        setFixedPriceKes("");
                        setSubscriptionTier("");
                      } else if (e.target.value === "fixed") {
                        setSubscriptionTier("");
                      } else if (e.target.value === "subscription") {
                        setFixedPriceKes("");
                        setSubscriptionTier("");
                      }
                    }}
                    options={[
                      { value: "", label: "Choose pricing" },
                      { value: "free", label: "Free" },
                      { value: "fixed", label: "Fixed price" },
                      ...(ownerAccountCategory === "organization"
                        ? [{ value: "subscription", label: "Subscription" }]
                        : []),
                    ]}
                  />
                  {pricingModel === "fixed" && (
                    <Input
                      label="Shared fixed price (whole KES)"
                      type="number"
                      min="1"
                      step="1"
                      value={fixedPriceKes}
                      onChange={(e) => setFixedPriceKes(e.target.value.replace(/[^\d]/g, ""))}
                    />
                  )}
                  {pricingModel === "subscription" && (
                    <Select
                      label="Shared subscription tier"
                      value={subscriptionTier}
                      onChange={(e) => setSubscriptionTier(e.target.value)}
                      options={[
                        { value: "", label: "Choose tier" },
                        { value: "small", label: "Small · KES 15,000/year" },
                        { value: "medium", label: "Medium · KES 35,000/year" },
                        { value: "large", label: "Large · KES 75,000/year" },
                      ]}
                    />
                  )}
                  <Select
                    label="Shared approval mode"
                    value={approvalMode}
                    onChange={(e) => setApprovalMode(e.target.value)}
                    options={[
                      { value: "manual", label: "Manual" },
                      { value: "automatic", label: "Automatic" },
                    ]}
                  />
                  <DatasetFormatPicker
                    id="bulk-shared-format"
                    label="Shared format"
                    value={metadata.format}
                    onChange={(value) => setMetadata((current) => ({ ...current, format: value }))}
                    placeholder="Default format (can override per file)"
                  />
                  <Textarea placeholder="Shared description" value={metadata.description} onChange={(e) => setMetadata({...metadata, description: e.target.value})} />
                  <Input
                    label="Tags"
                    id="bulk-upload-tags"
                    placeholder="Comma-separated keywords (max 10)"
                    hint="Separate tags with commas. At most 10 tags; tags are matched against search keywords."
                    value={metadata.tags}
                    onChange={(e) => setMetadata({...metadata, tags: e.target.value})}
                  />
                </div>
              </Card>

              <Card>
                <CardHeader title="Files to upload" badge={<Badge variant="info" size="sm">Files</Badge>} />
                <Input type="file" multiple onChange={(e) => setBulkFiles(Array.from(e.target.files || []))} label="" hint="Maximum size: 50 MB per file, not per batch." className="w-full cursor-pointer" />
                {bulkFiles.length > 0 && (
                  <div className="mt-2 space-y-1 max-h-60 overflow-y-auto">
                    {bulkFiles.map((f, i) => (
                      <Card key={i} className="p-2">
                        <div className="flex flex-col sm:flex-row gap-2 text-xs">
                          <span className="font-semibold">{f.name}</span>
                          <span className="text-[#0D3C25]/50">({(f.size / 1024 / 1024).toFixed(2)} MB)</span>
                          <DatasetFormatPicker
                            id={`bulk-format-${i}`}
                            label="Format override"
                            value={fileOverrides[i]?.format || ""}
                            onChange={(value) => setFileOverrides((prev) => {
                              const next = [...prev];
                              next[i] = { ...next[i], format: value };
                              return next;
                            })}
                            placeholder="Use shared format"
                            className="w-full sm:w-52"
                          />
                          <Select
                            label="Access override"
                            value={fileOverrides[i]?.accessLevel || ""}
                            onChange={(e) => setFileOverrides((prev) => {
                              const next = [...prev];
                              next[i] = { ...next[i], accessLevel: e.target.value || undefined };
                              return next;
                            })}
                            options={[
                              { value: "", label: "Use shared access" },
                              { value: "open", label: "Open" },
                              { value: "restricted", label: "Restricted" },
                            ]}
                            className="w-full sm:w-40"
                          />
                          <Select
                            label="Pricing override"
                            value={fileOverrides[i]?.pricingModel || ""}
                            onChange={(e) => setFileOverrides((prev) => {
                              const next = [...prev];
                              next[i] = { ...next[i], pricingModel: e.target.value || undefined };
                              return next;
                            })}
                            options={[
                              { value: "", label: "Use shared pricing" },
                              { value: "free", label: "Free" },
                              { value: "fixed", label: "Fixed price" },
                              ...(ownerAccountCategory === "organization"
                                ? [{ value: "subscription", label: "Subscription" }]
                                : []),
                            ]}
                            className="w-full sm:w-44"
                          />
                          <Input
                            label="Price override (KES)"
                            type="number"
                            min="1"
                            step="1"
                            placeholder="Shared"
                            value={fileOverrides[i]?.fixedPriceKes ?? ""}
                            onChange={(e) => setFileOverrides((prev) => {
                              const next = [...prev];
                              next[i] = { ...next[i], fixedPriceKes: e.target.value.replace(/[^\d]/g, "") || undefined };
                              return next;
                            })}
                            className="w-full sm:w-36"
                          />
                          <Select
                            label="Tier override"
                            value={fileOverrides[i]?.subscriptionTier || ""}
                            onChange={(e) => setFileOverrides((prev) => {
                              const next = [...prev];
                              next[i] = { ...next[i], subscriptionTier: e.target.value || undefined };
                              return next;
                            })}
                            options={[
                              { value: "", label: "Use shared tier" },
                              { value: "small", label: "Small" },
                              { value: "medium", label: "Medium" },
                              { value: "large", label: "Large" },
                            ]}
                            className="w-full sm:w-36"
                          />
                          <Select
                            label="Approval override"
                            value={fileOverrides[i]?.approvalMode || ""}
                            onChange={(e) => setFileOverrides((prev) => {
                              const next = [...prev];
                              next[i] = { ...next[i], approvalMode: e.target.value || undefined };
                              return next;
                            })}
                            options={[
                              { value: "", label: "Use shared mode" },
                              { value: "manual", label: "Manual" },
                              { value: "automatic", label: "Automatic" },
                            ]}
                            className="w-full sm:w-40"
                          />
                          <Input placeholder="Title override" value={fileOverrides[i]?.title || ""} onChange={(e) => setFileOverrides(prev => { const next = [...prev]; next[i] = { ...next[i], title: e.target.value }; return next; })} className="w-full sm:w-40" />
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </Card>
            </div>

            <CardActions>
              <Button variant="primary" onClick={handleBulkUpload} disabled={!userId || bulkFiles.length === 0}>Upload {bulkFiles.length} files</Button>
              {bulkFiles.length > 0 && <Tag variant="outlined">Shared metadata will apply to all files. Per-file overrides shown above.</Tag>}
            </CardActions>
          </section>
        )}

        {activeTab === "templates" && (
          <section className="space-y-5">
            <CardHeader
              title="Saved templates"
              subtitle="Save and reuse metadata configurations for faster uploads."
              badge={<Badge variant="info" size="sm">Metadata templates</Badge>}
            />

            {showNewTemplate ? (
              <Card className="border-[#1E7A55]/20">
                <Input placeholder="Template name" value={newTemplateName} onChange={(e) => setNewTemplateName(e.target.value)} />
                <CardActions>
                  <Button variant="primary" onClick={saveTemplate}>Save</Button>
                  <Button variant="ghost" onClick={() => setShowNewTemplate(false)}>Cancel</Button>
                </CardActions>
              </Card>
            ) : (
              <CardActions>
                <Button variant="primary" onClick={() => setShowNewTemplate(true)}>New template</Button>
              </CardActions>
            )}

            {savedTemplates.length === 0 ? (
              <p className="text-sm text-[#0D3C25]/60">No templates saved yet. Create one to speed up future uploads.</p>
            ) : (
              <div className="space-y-2">
                {savedTemplates.map((t) => (
                  <Card key={t.id} className="p-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-[#0D3C25]">{t.name}</p>
                        <p className="text-xs text-[#0D3C25]/50">Type: {t.metadata.documentType} · Format: {t.metadata.format} · Access: {t.metadata.accessLevel}</p>
                      </div>
                      <CardActions>
                        <Button variant="ghost" size="sm" onClick={() => loadTemplate(t.metadata)}>Use</Button>
                        <Button variant="danger" size="sm" onClick={() => deleteTemplate(t.id)}>Delete</Button>
                      </CardActions>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>
        )}

        {(metadata.documentType === "GIS Dataset" || metadata.documentType === "Survey Data") && (
          <section className="overflow-hidden">
            <CardHeader title="Map digitizer" subtitle="Review spatial context or digitize features for this GIS dataset." badge={<Badge variant="info" size="sm">Spatial review</Badge>} />
            <Card className="h-[680px]"><MapDigitizer embedded /></Card>
          </section>
        )}

        <section id="owner-access-requests" className="space-y-5">
          <CardHeader
            title="Your datasets and access requests"
            subtitle="Review the requesting organization, dataset format, intended use, and required conditions before deciding."
            badge={<Badge variant="info" size="sm">Uploader dashboard</Badge>}
          />
          {ownerStatus && <p role="status" className="rounded-md border border-[#62F8B3]/40 bg-[#62F8B3]/10 px-3 py-2 text-sm text-[#0D3C25]">{ownerStatus}</p>}

          {ownerDatasets.length > 0 && (
            <div className="space-y-2">
              {ownerDatasets.map((dataset) => (
                <Card key={dataset.id} className="p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0D3C25]">{dataset.title} · {dataset.document_type} · {dataset.year} · {dataset.county}</span>
                    <span className="font-semibold text-[#1E7A55]">{dataset.format} · {dataset.access_level}</span>
                    <Badge variant={dataset.lifecycle_state === 'draft' ? "default" : dataset.lifecycle_state === 'published' ? "success" : dataset.lifecycle_state === 'archived' ? "warning" : "danger"} size="sm">{dataset.lifecycle_state}</Badge>
                    <Select
                      id={`lifecycle-${dataset.id}`}
                      label="Lifecycle state"
                      value={dataset.lifecycle_state}
                      onChange={(e) => handleLifecycleChange(dataset.id, e.target.value)}
                      disabled={dataset.lifecycle_state === 'withdrawn'}
                      options={[
                        { value: "draft", label: "Draft" },
                        { value: "published", label: "Published" },
                        { value: "archived", label: "Archived" },
                        { value: "withdrawn", label: "Withdrawn" },
                      ]}
                    />
                  </div>
                </Card>
              ))}
            </div>
          )}

          <div className="space-y-3">
            {accessRequests.length === 0 ? <p className="text-sm text-[#0D3C25]/60">No access requests for your datasets yet.</p> : accessRequests.map((request) => {
              const dataset = Array.isArray(request.platform_datasets) ? request.platform_datasets[0] : request.platform_datasets;
              const requirements = dataset?.access_conditions ?? {};
              const checks = ownerChecks[request.id] ?? {};
              const unmet = conditionLabels.some(({ key }) => requirements[key] === true && checks[key] !== true);
              return (
                <Card key={request.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 text-xs text-[#0D3C25]/70">
                      <p className="font-semibold text-[#0D3C25]">Requester: {request.requester_organization}</p>
                      <p>Dataset: {dataset?.title ?? "Dataset"} · Format: <strong>{dataset?.format ?? "Unknown"}</strong></p>
                      <p>Requested format: <strong>{request.requested_format}</strong> · {request.requested_format === dataset?.format ? "Compatible" : "Not an exact format match"}</p>
                      <p>Intended use: {request.intended_use}</p>
                      <p className="text-[10px] text-[#0D3C25]/50">Request ID {request.id} · {new Date(request.created_at).toLocaleString()}</p>
                    </div>
                    <Badge variant={request.status === "pending" ? "warning" : request.status === "approved" ? "success" : "danger"} size="sm">{request.status}</Badge>
                  </div>
                  {request.status === "pending" && (
                    <div className="mt-4 border-t border-[#1E7A55]/20 pt-3">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-[#0D3C25]/50">Verify required access conditions</p>
                      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-2">
                        {conditionLabels.filter(({ key }) => requirements[key] === true).map(({ key, label }) => (
                          <label key={key} className="flex items-center gap-2 text-xs text-[#0D3C25]/70">
                            <input type="checkbox" checked={checks[key] === true} onChange={(event) => setOwnerChecks((current) => ({ ...current, [request.id]: { ...checks, [key]: event.target.checked } }))} className="h-4 w-4 rounded border-[#1E7A55]/30 text-[#0D3C25] focus:ring-2 focus:ring-[#1E7A55]/20" />
                            {label} confirmed
                          </label>
                        ))}
                        {!conditionLabels.some(({ key }) => requirements[key] === true) && <span className="text-xs text-[#0D3C25]/60">No additional verification conditions; manual owner approval still applies.</span>}
                      </div>
                      <CardActions>
                        <Button variant="primary" disabled={savingRequestId === request.id || unmet} onClick={() => void updateRequestDecision(request, "approved")}>Approve access</Button>
                        <Button variant="danger" disabled={savingRequestId === request.id} onClick={() => void updateRequestDecision(request, "denied")}>Deny</Button>
                      </CardActions>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </section>

        <section id="owner-audit-log" className="space-y-3">
          <CardHeader
            title="Dataset activity history"
            subtitle="View all access requests, approvals, denials, revocations, downloads, and licence changes for your datasets."
            badge={<Badge variant="info" size="sm">Audit log</Badge>}
          />
          {ownerAuditLog.length === 0 ? <p className="text-sm text-[#0D3C25]/60">No audit entries yet.</p> : (
            <div className="space-y-2">
              {ownerAuditLog.map((entry) => (
                <Card key={entry.id} className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1 text-xs text-[#0D3C25]/70">
                      <p className="font-semibold text-[#0D3C25]">{entry.action_type}</p>
                      <p>Dataset: {entry.dataset_title ?? "Unknown"}</p>
                      <p>User: {entry.actor_email ?? "Unknown"} · Org: {entry.actor_organization ?? "—"}</p>
                      <p className="text-[10px] text-[#0D3C25]/50">{new Date(entry.occurred_at).toLocaleString()}</p>
                    </div>
                    <Badge variant={entry.action_type === "download" ? "info" : entry.action_type === "approval" ? "success" : entry.action_type === "revocation" ? "danger" : "default"} size="sm">{entry.action_type}</Badge>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      </Card>
    </div>
  );
}

function categoryPickerHint(isLoading, error, optionCount, emptyMessage) {
  if (isLoading) return "Loading categories...";
  if (error) return `Could not load categories: ${error}`;
  if (optionCount === 0) return emptyMessage;
  return "Start typing to search.";
}

function ThemePicker({
  label,
  id,
  value,
  options,
  onChange,
  onThemeSelected,
  required = false,
  disabled = false,
  hint,
  parentId = null,
  allowOther = true,
}) {
  const [proposing, setProposing] = useState(false);
  const [proposedName, setProposedName] = useState("");
  const [proposeStatus, setProposeStatus] = useState("");
  const listId = `${id}-options`;

  const newItemLabel = /sub-theme/i.test(label) ? "New sub-theme" : "New theme";

  const handleInputChange = (query) => {
    if (query === "Other (propose new)") {
      setProposing(true);
      if (onChange) onChange("");
      return;
    }
    setProposing(false);
    const exact = options.find((option) => option.name === query);
    if (exact && onThemeSelected) {
      onThemeSelected({ id: exact.id, name: exact.name, category: exact });
    }
    if (onChange) onChange(query);
  };

  const handlePropose = async () => {
    const name = proposedName.trim();
    if (!name) {
      setProposeStatus("Enter a name for the new item.");
      return;
    }
    if (!supabase) {
      setProposeStatus("Supabase is not configured.");
      return;
    }
    setProposeStatus("Creating...");
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { data: created, error } = await supabase
        .from("dataset_categories")
        .insert({
          name,
          parent_id: parentId ?? null,
          status: "pending",
          created_by: user?.id ?? null,
          sort_order: options.length + 1,
        })
        .select("id, name")
        .single();
      if (error) throw error;
      setProposing(false);
      setProposedName("");
      setProposeStatus("");
      if (onThemeSelected) onThemeSelected({ id: created.id, name: created.name, category: created });
    } catch (e) {
      setProposeStatus(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <>
      <Input
        label={label}
        id={id}
        value={value}
        onChange={(event) => handleInputChange(event.target.value)}
        list={listId}
        autoComplete="off"
        placeholder="Search categories"
        required={required}
        disabled={disabled || options.length === 0}
        hint={hint}
      />
      <datalist id={listId}>
        {options.map((option) => <option key={option.id} value={option.name} />)}
        {allowOther && <option value="Other (propose new)" />}
      </datalist>
      {proposing && (
        <div className="space-y-2">
          <Input
            label={newItemLabel}
            id={`${id}-new-name`}
            value={proposedName}
            onChange={(event) => setProposedName(event.target.value)}
            placeholder={`Enter a name for the new ${newItemLabel.toLowerCase()}`}
          />
          <Button variant="primary" size="sm" onClick={() => void handlePropose()}>Add</Button>
          {proposeStatus && <p role="alert" className="text-xs text-[var(--color-danger)]">{proposeStatus}</p>}
          <Button variant="ghost" size="sm" onClick={() => { setProposing(false); setProposedName(""); setProposeStatus(""); }}>Cancel</Button>
        </div>
      )}
    </>
  );
}
