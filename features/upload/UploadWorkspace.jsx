"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "../../app/lib/supabase";
import { datasetFormats, documentTypes, licences, subThemes, themes, validateDatasetFile } from "../datasets/catalogue";

const MapDigitizer = dynamic(() => import("../map-viewer/MapDigitizer"), {
  ssr: false,
  loading: () => <div className="flex min-h-[520px] items-center justify-center bg-slate-100 text-slate-500">Loading map digitizer...</div>,
});

const conditionLabels = [
  { key: "identity", label: "Verify requester identity" },
  { key: "organization", label: "Verify requester organization" },
  { key: "payment", label: "Confirm payment" },
  { key: "manual_approval", label: "Manual owner approval" },
];

const priceBands = {
  // Fixed price bands by dataset type (in KES)
  fixed: {
    "GIS Dataset": [500, 1500, 3000],   // low, medium, high coverage
    "Survey Data": [300, 1000, 2000],
    "Report": [200, 800, 1500],
    "Policy Document": [400, 1200, 2500],
    "CIDP": [1000, 3000, 5000],
    "County Spatial Plan": [800, 2500, 4000],
    "Development Plan": [600, 2000, 3500],
    "BIM Model": [2000, 5000, 8000],
    "Other": [300, 1000, 2000],
  },
  // Organizational subscription annual rates (in KES)
  subscription: {
    "small": 15000,   // up to 5 datasets
    "medium": 35000,  // 5-25 datasets
    "large": 75000,   // 25+ datasets
  },
};

const fieldClass = "h-10 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]";
const buttonClass = "rounded bg-[#006194] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#00527c] disabled:cursor-not-allowed disabled:opacity-50";

export default function UploadWorkspace() {
  const [userId, setUserId] = useState("");
  const [profileReady, setProfileReady] = useState(false);
  const [organization, setOrganization] = useState("");
  const [format, setFormat] = useState("");
  const [file, setFile] = useState(null);
  const [files, setFiles] = useState([]);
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
  const [scheduledPublishAt, setScheduledPublishAt] = useState("");
  const [metadata, setMetadata] = useState({ title: "", documentType: "", year: String(new Date().getFullYear()), county: "", description: "", version: "1.0", publisher: "", themeId: "", subThemeId: "", licence: "", customLicence: "", positionalAccuracy: "", completeness: "", collectionMethod: "", sourceLineage: "", collectionDate: "" });
  const [uploadStatus, setUploadStatus] = useState("");
  const [ownerDatasets, setOwnerDatasets] = useState([]);
  const [accessRequests, setAccessRequests] = useState([]);
  const [ownerAuditLog, setOwnerAuditLog] = useState([]);
  const [ownerStatus, setOwnerStatus] = useState("");
  const [savingRequestId, setSavingRequestId] = useState("");
  const [ownerChecks, setOwnerChecks] = useState({});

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
        .select("id, action, table_name, record_id, old_data, new_data, user_id, created_at")
        .in("table_name", ["platform_datasets", "dataset_access_requests", "dataset_access_grants", "payments"])
        .order("created_at", { ascending: false })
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

    // Enrich audit log with dataset titles and actor info
    const enrichedAuditLog = await Promise.all((auditLog ?? []).map(async (entry) => {
      let datasetTitle = "Unknown";
      let actorEmail = "Unknown";
      let actorOrganization = "—";

      if (entry.table_name === "platform_datasets" && entry.record_id) {
        const { data: ds } = await supabase
          .from("platform_datasets")
          .select("title, owner_organization")
          .eq("id", entry.record_id)
          .maybeSingle();
        if (ds) {
          datasetTitle = ds.title;
          actorOrganization = ds.owner_organization;
        }
      } else if (entry.table_name === "dataset_access_requests" && entry.record_id) {
        const { data: req } = await supabase
          .from("dataset_access_requests")
          .select("dataset_id, requester_organization")
          .eq("id", entry.record_id)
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
      } else if (entry.table_name === "dataset_access_grants" && entry.record_id) {
        const { data: grant } = await supabase
          .from("dataset_access_grants")
          .select("dataset_id, grantee_id")
          .eq("id", entry.record_id)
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
      } else if (entry.table_name === "payments" && entry.record_id) {
        const { data: pay } = await supabase
          .from("payments")
          .select("dataset_id, payer_id")
          .eq("id", entry.record_id)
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
      const metadataOrganization = user.user_metadata?.organization_name;
      if (typeof metadataOrganization === "string" && metadataOrganization.trim()) {
        setOrganization(metadataOrganization);
      } else {
        const { data: profile, error: profileError } = await supabase
          .from("registration_applications")
          .select("organization_name, full_name")
          .eq("auth_user_id", user.id)
          .maybeSingle();
        if (!active) return;
        if (profileError) {
          setUploadStatus(`Could not load your organization profile: ${profileError.message}`);
        } else {
          setOrganization(profile?.organization_name || profile?.full_name || user.email || "");
        }
      }
      setProfileReady(true);
      void loadOwnerData(user.id);
    };

    void loadProfile();
    return () => { active = false; };
  }, [loadOwnerData]);

  const handleUpload = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!supabase || !userId) {
      setUploadStatus("Sign in with an approved account before uploading.");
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
    const fileError = await validateDatasetFile(file, format);
    if (fileError) {
      setUploadStatus(`File format mismatch: ${fileError}`);
      return;
    }
    if (!organization.trim()) {
      setUploadStatus("Enter the uploader or organization name.");
      return;
    }

    setUploadStatus("Uploading and saving dataset metadata...");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
    const path = `${userId}/${crypto.randomUUID()}-${safeName}`;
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
    
    // Calculate SHA-256 hash for duplicate detection
    setUploadStatus("Calculating file hash for duplicate detection...");
    const arrayBuffer = await file.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest("SHA-256", arrayBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const contentSha256 = hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
    
    // Check for exact duplicate
    const { data: exactDuplicate } = await supabase
      .from("platform_datasets")
      .select("id, title, publisher, year")
      .eq("content_sha256", contentSha256)
      .maybeSingle();
    
    if (exactDuplicate) {
      const confirmed = window.confirm(
        `This file appears to be an exact duplicate of an existing dataset:\n\n` +
        `Title: ${exactDuplicate.title}\n` +
        `Publisher: ${exactDuplicate.publisher}\n` +
        `Year: ${exactDuplicate.year}\n\n` +
        `Are you sure you want to upload this as a separate copy?`
      );
      if (!confirmed) {
        // Clean up uploaded file
        await supabase.storage.from("spatial-uploads").remove([path]);
        setUploadStatus("Upload cancelled - duplicate detected.");
        return;
      }
    }
    
    // Check for potential duplicate (same title, publisher, year)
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
      owner_id: userId,
      owner_organization: organization.trim(),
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
      approval_mode: approvalMode,
      auto_approval_duration: approvalMode === "automatic" ? autoApprovalDuration : null,
      free_category_policy: freeCategoryPolicy,
      content_sha256: contentSha256,
      lifecycle_state: lifecycleState,
      scheduled_publish_at: scheduledPublishAtValue,
    }).select("id").single();
    if (metadataError) {
      const { error: cleanupError } = await supabase.storage.from("spatial-uploads").remove([path]);
      setUploadStatus(cleanupError
        ? `Metadata save failed: ${metadataError.message}. The uploaded file could not be removed: ${cleanupError.message}`
        : `Metadata save failed and the uploaded file was removed: ${metadataError.message}`);
      return;
    }

    setUploadStatus(`Uploaded ${file.name} as ${format}. The dataset is ${accessLevel}. Preview generation started.`);
    setFile(null);
    setFormat("");
    setAccessLevel("restricted");
    setConditions({ identity: false, organization: false, payment: false, manual_approval: true });
    setApprovalMode("manual");
    setAutoApprovalDuration("90_days");
    setFreeCategoryPolicy({ verified_students: false, verified_researchers: false });
    setScheduledPublishAt("");
    setMetadata({ title: "", documentType: "", year: String(new Date().getFullYear()), county: "", description: "", version: "1.0", publisher: "", themeId: "", subThemeId: "", licence: "", customLicence: "", positionalAccuracy: "", completeness: "", collectionMethod: "", sourceLineage: "", collectionDate: "" });
    form.reset();
    // Trigger preview generation
    try {
      const response = await fetch("/api/preview/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ datasetId: newDataset.id, format, filePath: path })
      });
      if (!response.ok) console.warn("Preview generation trigger failed");
    } catch (e) {
      console.warn("Preview generation trigger failed:", e);
    }
    // For IFC files, also extract metadata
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
    
    setUploadStatus("Uploading files in bulk...");
    
    const formData = new FormData();
    formData.append("sharedMetadata", JSON.stringify(metadata));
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
      const failed = result.results?.filter((r) => !r.success).length || 0;
      
      setUploadStatus(`Bulk upload complete: ${successful} successful, ${failed} failed.`);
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

  // Load templates when component mounts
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

    setOwnerStatus(`Access request ${status}.`);
    setSavingRequestId("");
    void loadOwnerData(userId);
  };

  const handleLifecycleChange = async (datasetId, newState) => {
    if (!supabase) return;
    
    // Check if withdrawing - need to handle withdrawal rules
    if (newState === 'withdrawn') {
      const confirmed = window.confirm(
        'Withdrawing this dataset will remove it from search and listings. ' +
        'Existing access grants will continue to work, but no new requests can be made. ' +
        'If withdrawn within 30 days of a purchase, buyers will be offered a refund. ' +
        'Are you sure you want to proceed?'
      );
      if (!confirmed) return;
    }
    
    const updates = { lifecycle_state: newState };
    
    if (newState === 'withdrawn') {
      updates.withdrawal_reason = 'Withdrawn by owner';
      updates.withdrawn_at = new Date().toISOString();
      updates.withdrawn_by = userId;
      
      // Check for purchases within 30 days and notify buyers
      const { data: recentPurchases } = await supabase
        .from("payments")
        .select("payer_id, completed_at")
        .eq("dataset_id", datasetId)
        .eq("status", "completed")
        .gte("completed_at", new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());
      
      if (recentPurchases && recentPurchases.length > 0) {
        updates.withdrawal_notified_buyers = true;
        // In production, would send notifications to buyers about refund eligibility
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

  if (!profileReady) return <div className="p-8 text-sm text-slate-500">Loading uploader workspace...</div>;

  return (
    <div className="mx-auto max-w-[1280px] space-y-5">
      <section className="border border-[#dbe3eb] bg-white p-5 md:p-6">
        <div className="mb-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Dataset intake</p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-[#0b1c30]">Upload a dataset</h1>
          <p className="mt-1 text-sm text-[#526174]">Choose a supported file format first. New datasets are Restricted by default; only the uploader can approve access.</p>
        </div>

        {/* Tab navigation */}
        <div className="mb-5 border-b border-[#dbe3eb]">
          <nav className="flex gap-1" role="tablist" aria-label="Upload mode">
            <button role="tab" aria-selected={activeTab === "single"} onClick={() => setActiveTab("single")} className={`px-4 py-2 text-xs font-semibold rounded-t ${activeTab === "single" ? "bg-[#006194] text-white" : "text-[#334155] hover:bg-white"}`}>Single file</button>
            <button role="tab" aria-selected={activeTab === "bulk"} onClick={() => setActiveTab("bulk")} className={`px-4 py-2 text-xs font-semibold rounded-t ${activeTab === "bulk" ? "bg-[#006194] text-white" : "text-[#334155] hover:bg-white"}`}>Bulk upload</button>
            <button role="tab" aria-selected={activeTab === "templates"} onClick={() => setActiveTab("templates")} className={`px-4 py-2 text-xs font-semibold rounded-t ${activeTab === "templates" ? "bg-[#006194] text-white" : "text-[#334155] hover:bg-white"}`}>Templates</button>
          </nav>
        </div>

{activeTab === "single" && (
            <form onSubmit={handleUpload} className="grid gap-4 md:grid-cols-2">
              <label className="text-xs font-semibold text-[#334155]">1. Select the data format
                <select required value={format} onChange={(event) => { setFormat(event.target.value); setFile(null); }} className={`${fieldClass} mt-2`}>
                  <option value="">Choose a format before selecting a file</option>
                  {datasetFormats.map((item) => <option key={item.value} value={item.value}>{item.value} ({item.extensions.join(", ")})</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-[#334155]">2. Select a matching file
                <input required disabled={!format} type="file" accept={datasetFormats.find((item) => item.value === format)?.extensions.join(",")} onChange={(event) => setFile(event.target.files?.[0] ?? null)} className="mt-2 h-10 w-full rounded border border-[#cbd5e1] bg-white p-1.5 text-xs text-[#475569] file:mr-3 file:rounded-sm file:border-0 file:bg-[#eaf5fb] file:px-3 file:py-2 file:font-semibold file:text-[#00527c] disabled:bg-[#f1f5f9]" />
                {format === "Shapefile" && <span className="mt-1 block font-normal text-[#64748b]">Upload the Shapefile components together in one ZIP archive.</span>}
              </label>

              <label className="text-xs font-semibold text-[#334155]">Title
                <input required maxLength={200} value={metadata.title} onChange={(event) => setMetadata((current) => ({ ...current, title: event.target.value }))} className={`${fieldClass} mt-2`} />
              </label>
              <label className="text-xs font-semibold text-[#334155]">Document type
                <select required value={metadata.documentType} onChange={(event) => setMetadata((current) => ({ ...current, documentType: event.target.value }))} className={`${fieldClass} mt-2`}>
                  <option value="">Choose document type</option>
                  {documentTypes.map((type) => <option key={type}>{type}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-[#334155]">Year
                <input required type="number" min="1800" max="2200" value={metadata.year} onChange={(event) => setMetadata((current) => ({ ...current, year: event.target.value }))} className={`${fieldClass} mt-2`} />
              </label>
              <label className="text-xs font-semibold text-[#334155]">County / location
                <input required maxLength={160} value={metadata.county} onChange={(event) => setMetadata((current) => ({ ...current, county: event.target.value }))} className={`${fieldClass} mt-2`} placeholder="e.g. Kisumu County" />
              </label>
              <label className="text-xs font-semibold text-[#334155]">Theme
                <select required value={metadata.themeId} onChange={(event) => { setMetadata((current) => ({ ...current, themeId: event.target.value, subThemeId: "" })); }} className={`${fieldClass} mt-2`}>
                  <option value="">Select theme</option>
                  {themes.map((theme) => <option key={theme.id} value={theme.id}>{theme.name}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-[#334155]">Sub-theme
                <select value={metadata.subThemeId} onChange={(event) => setMetadata((current) => ({ ...current, subThemeId: event.target.value }))} className={`${fieldClass} mt-2`} disabled={!metadata.themeId}>
                  <option value="">Select sub-theme (optional)</option>
                  {metadata.themeId ? themes.find((t) => t.id === metadata.themeId)?.subThemes.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>) : null}
                </select>
              </label>
              <label className="text-xs font-semibold text-[#334155]">Uploader / organization
                <input required maxLength={200} value={organization} onChange={(event) => setOrganization(event.target.value)} className={`${fieldClass} mt-2`} />
              </label>
              <label className="text-xs font-semibold text-[#334155]">Access level
                <select value={accessLevel} onChange={(event) => setAccessLevel(event.target.value)} className={`${fieldClass} mt-2`}>
                  <option value="restricted">Restricted · approval required</option>
                  <option value="open">Open · public download</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-[#334155] md:col-span-2">Short description
                <textarea required minLength={5} maxLength={2000} value={metadata.description} onChange={(event) => setMetadata((current) => ({ ...current, description: event.target.value }))} className="mt-2 min-h-24 w-full rounded border border-[#cbd5e1] p-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]" placeholder="Describe the dataset and its coverage." />
              </label>

              {accessLevel === "restricted" ? (
                <fieldset className="space-y-2 border border-[#f2d5a5] bg-[#fffaf0] p-4 md:col-span-2">
                  <legend className="px-1 text-xs font-bold text-[#7c4a03]">Access conditions · all unchecked conditions are not required</legend>
                  {conditionLabels.filter(({ key }) => key !== "manual_approval").map(({ key, label }) => (
                    <label key={key} className="flex items-center gap-2 text-xs text-[#334155]">
                      <input type="checkbox" checked={conditions[key]} onChange={(event) => setConditions((current) => ({ ...current, [key]: event.target.checked }))} />
                      {label}
                    </label>
                  ))}
                  <p className="text-xs font-semibold text-[#334155]">Manual owner approval is always required for restricted datasets.</p>
                </fieldset>
              ) : null}

              <div className="mt-4 border border-[#dbe3eb] bg-[#eff8fd] p-4 rounded-md">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Pricing model</p>
                <h3 className="mt-1 text-sm font-bold">Choose how access is granted</h3>
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <label key="free" className={`rounded border px-3 py-2 text-xs font-semibold transition-colors ${conditions.payment === "free" ? "bg-[#006194] text-white border-[#006194]" : "text-[#334155] hover:bg-white"}`}>
                    Free full access
                    <span className="text-[10px] text-slate-500">· Open to all, no payment required</span>
                  </label>
                  <label key="fixed" className={`rounded border px-3 py-2 text-xs font-semibold transition-colors ${conditions.payment === "fixed" ? "bg-[#006194] text-white border-[#006194]" : "text-[#334155] hover:bg-white"}`}>
                    Fixed price per download
                    <span className="text-[10px] text-slate-500">· KES shown before request</span>
                  </label>
                  <label key="subscription" className={`rounded border px-3 py-2 text-xs font-semibold transition-colors ${conditions.payment === "subscription" ? "bg-[#006194] text-white border-[#006194]" : "text-[#334155] hover:bg-white"}`}>
                    Organisational subscription
                    <span className="text-[10px] text-slate-500">· Covers all uploader's datasets</span>
                  </label>
                </div>
              </div>

              {accessLevel === "restricted" && conditions.payment === "fixed" && (
                <div className="mt-4 border border-[#dbe3eb] bg-[#eff8fd] p-4 rounded-md">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Price per download</p>
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <label className="font-semibold text-sm text-[#0f172a]">{metadata.documentType}</label>
                    <select required value={priceTier} onChange={(event) => setPriceTier(event.target.value)} className={fieldClass}>
                      {priceBands.fixed[metadata.documentType] ? priceBands.fixed[metadata.documentType].map((price, i) => (
                        <option key={price} value={price}>{price} KES</option>
                      )) : (
                        <option value="">No band defined</option>
                      )}
                    </select>
                  </div>
                  <p className="mt-2 text-xs text-[#64748b]">
                    Price set above the band will be flagged for platform review.
                  </p>
                </div>
              )}

              {accessLevel === "restricted" && conditions.payment === "subscription" && (
                <div className="mt-4 border border-[#dbe3eb] bg-[#eff8fd] p-4 rounded-md">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Organisational subscription</p>
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <label className="font-semibold text-sm text-[#0f172a]">Tier</label>
                    <select required value={subscriptionTier} onChange={(event) => setSubscriptionTier(event.target.value)} className={fieldClass}>
                      <option value="small">Small · KES 15,000/year</option>
                      <option value="medium">Medium · KES 35,000/year</option>
                      <option value="large">Large · KES 75,000/year</option>
                    </select>
                  </div>
                  <p className="mt-2 text-xs text-[#64748b]">
                    Subscription covers downloads of this uploader's paid datasets while active. Access ends when subscription lapses.
                  </p>
                </div>
              )}

              {/* Auto-approval mode */}
              {accessLevel === "restricted" && conditions.payment !== "free" && (
                <div className="mt-4 border border-[#dbe3eb] bg-[#eff8fd] p-4 rounded-md">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Approval mode</p>
                  <h3 className="mt-1 text-sm font-bold">Choose how access requests are approved</h3>
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <label className={`rounded border px-3 py-2 text-xs font-semibold transition-colors ${approvalMode === "manual" ? "bg-[#006194] text-white border-[#006194]" : "text-[#334155] hover:bg-white"}`}>
                      <input type="radio" name="approvalMode" value="manual" checked={approvalMode === "manual"} onChange={() => setApprovalMode("manual")} className="mr-2" />
                      Manual approval
                      <span className="text-[10px] text-slate-500">· You review every request</span>
                    </label>
                    <label className={`rounded border px-3 py-2 text-xs font-semibold transition-colors ${approvalMode === "automatic" ? "bg-[#006194] text-white border-[#006194]" : "text-[#334155] hover:bg-white"}`}>
                      <input type="radio" name="approvalMode" value="automatic" checked={approvalMode === "automatic"} onChange={() => setApprovalMode("automatic")} className="mr-2" />
                      Automatic on payment
                      <span className="text-[10px] text-slate-500">· Grant access when payment confirmed</span>
                    </label>
                  </div>
                  {approvalMode === "automatic" && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <label className="font-semibold text-sm text-[#0f172a]">Default access duration</label>
                      <select value={autoApprovalDuration} onChange={(e) => setAutoApprovalDuration(e.target.value)} className={fieldClass}>
                        <option value="30_days">30 days</option>
                        <option value="90_days">90 days</option>
                        <option value="1_year">1 year</option>
                        <option value="permanent">Permanent</option>
                      </select>
                    </div>
                  )}
                  <p className="mt-2 text-xs text-[#64748b]">
                    Automatic mode grants access immediately when payment is confirmed. Manual mode requires your review for every request.
                  </p>
                </div>
              )}

              {/* Free-category policy */}
              {accessLevel === "restricted" && (
                <div className="mt-4 border border-[#dbe3eb] bg-[#eff8fd] p-4 rounded-md">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Free full access for verified categories</p>
                  <h3 className="mt-1 text-sm font-bold">Offer free full access (including download) to verified accounts</h3>
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <label className={`flex items-center gap-2 rounded border px-3 py-2 text-xs font-semibold transition-colors ${freeCategoryPolicy.verified_students ? "bg-[#006194] text-white border-[#006194]" : "text-[#334155] hover:bg-white"}`}>
                      <input type="checkbox" checked={freeCategoryPolicy.verified_students} onChange={(e) => setFreeCategoryPolicy({...freeCategoryPolicy, verified_students: e.target.checked})} className="mr-2" />
                      Verified students
                      <span className="text-[10px] text-slate-500">· Free full access for verified student accounts</span>
                    </label>
                    <label className={`flex items-center gap-2 rounded border px-3 py-2 text-xs font-semibold transition-colors ${freeCategoryPolicy.verified_researchers ? "bg-[#006194] text-white border-[#006194]" : "text-[#334155] hover:bg-white"}`}>
                      <input type="checkbox" checked={freeCategoryPolicy.verified_researchers} onChange={(e) => setFreeCategoryPolicy({...freeCategoryPolicy, verified_researchers: e.target.checked})} className="mr-2" />
                      Verified researchers
                      <span className="text-[10px] text-slate-500">· Free full access for verified researcher accounts</span>
                    </label>
                  </div>
                  <p className="mt-2 text-xs text-[#64748b]">
                    When enabled, verified students/researchers get automatic full access (including download) without payment. Unverified accounts in these categories remain preview-only. This is recorded in the audit log as "Automatic — free verified-category access".
                  </p>
                </div>
              )}

              {/* Scheduled publishing */}
              <div className="mt-4 border border-[#dbe3eb] bg-[#eff8fd] p-4 rounded-md">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Scheduled publishing</p>
                <h3 className="mt-1 text-sm font-bold">Set a future publish date</h3>
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <label className="font-semibold text-sm text-[#0f172a]">Publish date & time</label>
                  <input type="datetime-local" value={scheduledPublishAt} onChange={(e) => setScheduledPublishAt(e.target.value)} className={fieldClass} />
                </div>
                <p className="mt-2 text-xs text-[#64748b]">
                  The dataset will be published automatically at the specified time. It will remain in draft state until then.
                </p>
              </div>

              <div className="flex items-center gap-3 md:col-span-2">
                <button type="submit" disabled={!userId || !format} className={buttonClass}>Upload dataset</button>
                {file && format && <span className="text-xs text-[#526174]">Selected {file.name} · {format}</span>}
              </div>
            </form>
          )}

          {uploadStatus && <p className="mt-3 border-l-2 border-[#0284c7] bg-[#f1f8fc] px-3 py-2 text-xs text-[#334155]" role="status">{uploadStatus}</p>}
        </section>

        {/* Bulk upload tab */}
        {activeTab === "bulk" && (
        <section className="border border-[#dbe3eb] bg-white p-5 md:p-6">
          <div className="mb-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Bulk upload</p>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-[#0b1c30]">Upload multiple datasets</h1>
            <p className="mt-1 text-sm text-[#526174]">Select multiple files and apply shared metadata. Per-file overrides can be configured below.</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="text-xs font-semibold text-[#334155]">Shared metadata - applies to all files
              <div className="mt-2 space-y-2">
                <input placeholder="Title prefix (e.g. County Roads - )" value={metadata.title} onChange={(e) => setMetadata({...metadata, title: e.target.value})} className={fieldClass} />
                <select value={metadata.documentType} onChange={(e) => setMetadata({...metadata, documentType: e.target.value})} className={fieldClass}>
                  <option value="">Choose document type</option>
                  {documentTypes.map((type) => <option key={type}>{type}</option>)}
                </select>
                <input type="number" min="1800" max="2200" placeholder="Year" value={metadata.year} onChange={(e) => setMetadata({...metadata, year: e.target.value})} className={fieldClass} />
                <input placeholder="County / location" value={metadata.county} onChange={(e) => setMetadata({...metadata, county: e.target.value})} className={fieldClass} />
                <select value={metadata.themeId} onChange={(e) => setMetadata({...metadata, themeId: e.target.value, subThemeId: ""})} className={fieldClass}>
                  <option value="">Select theme</option>
                  {themes.map((theme) => <option key={theme.id} value={theme.id}>{theme.name}</option>)}
                </select>
                <select value={metadata.subThemeId} onChange={(e) => setMetadata({...metadata, subThemeId: e.target.value})} className={fieldClass} disabled={!metadata.themeId}>
                  <option value="">Select sub-theme (optional)</option>
                  {metadata.themeId ? themes.find((t) => t.id === metadata.themeId)?.subThemes.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>) : null}
                </select>
                <input placeholder="Uploader / organization" value={organization} onChange={(e) => setOrganization(e.target.value)} className={fieldClass} />
                <select value={accessLevel} onChange={(e) => setAccessLevel(e.target.value)} className={fieldClass}>
                  <option value="restricted">Restricted · approval required</option>
                  <option value="open">Open · public download</option>
                </select>
                <select value={metadata.format} onChange={(e) => setMetadata({...metadata, format: e.target.value})} className={fieldClass}>
                  <option value="">Default format (can override per file)</option>
                  {datasetFormats.map((item) => <option key={item.value} value={item.value}>{item.value}</option>)}
                </select>
                <textarea placeholder="Shared description" value={metadata.description} onChange={(e) => setMetadata({...metadata, description: e.target.value})} className="mt-2 min-h-24 w-full rounded border border-[#cbd5e1] p-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]" />
              </div>
            </label>
            
            <label className="text-xs font-semibold text-[#334155]">Files to upload
              <input type="file" multiple onChange={(e) => setBulkFiles(Array.from(e.target.files || []))} className="mt-2 h-10 w-full rounded border border-[#cbd5e1] bg-white p-1.5 text-xs text-[#475569] file:mr-3 file:rounded-sm file:border-0 file:bg-[#eaf5fb] file:px-3 file:py-2 file:font-semibold file:text-[#00527c]" />
              {bulkFiles.length > 0 && (
                <div className="mt-2 space-y-1 max-h-60 overflow-y-auto">
                  {bulkFiles.map((f, i) => (
                    <div key={i} className="flex items-center gap-2 p-2 border border-[#dbe3eb] bg-white rounded text-xs">
                      <span className="font-semibold">{f.name}</span>
                      <span className="text-[#64748b]">({(f.size / 1024 / 1024).toFixed(2)} MB)</span>
                      <select value={fileOverrides[i]?.format || ""} onChange={(e) => setFileOverrides(prev => { const next = [...prev]; next[i] = { ...next[i], format: e.target.value }; return next; })} className="ml-auto h-8 w-40 rounded border border-[#cbd5e1] bg-white px-2 text-xs">
                        <option value="">Use shared format</option>
                        {datasetFormats.map((item) => <option key={item.value} value={item.value}>{item.value}</option>)}
                      </select>
                      <input placeholder="Title override" value={fileOverrides[i]?.title || ""} onChange={(e) => setFileOverrides(prev => { const next = [...prev]; next[i] = { ...next[i], title: e.target.value }; return next; })} className="h-8 w-40 rounded border border-[#cbd5e1] bg-white px-2 text-xs" />
                    </div>
                  ))}
                </div>
              )}
            </label>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <button type="button" onClick={handleBulkUpload} disabled={!userId || bulkFiles.length === 0} className={buttonClass}>Upload {bulkFiles.length} files</button>
            {bulkFiles.length > 0 && <span className="text-xs text-[#526174]">Shared metadata will apply to all files. Per-file overrides shown above.</span>}
          </div>
        </section>
      )}

      {/* Templates tab */}
      {activeTab === "templates" && (
        <section className="border border-[#dbe3eb] bg-white p-5 md:p-6">
          <div className="mb-5 flex justify-between items-center">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Metadata templates</p>
              <h1 className="mt-1 text-xl font-bold tracking-tight text-[#0b1c30]">Saved templates</h1>
              <p className="mt-1 text-sm text-[#526174]">Save and reuse metadata configurations for faster uploads.</p>
            </div>
            <button onClick={() => setShowNewTemplate(true)} className={buttonClass}>New template</button>
          </div>

          {showNewTemplate ? (
            <div className="mb-4 p-4 border border-[#dbe3eb] bg-[#f8fafc] rounded">
              <input placeholder="Template name" value={newTemplateName} onChange={(e) => setNewTemplateName(e.target.value)} className={fieldClass} />
              <div className="mt-2 flex gap-2">
                <button onClick={saveTemplate} className={buttonClass}>Save</button>
                <button onClick={() => setShowNewTemplate(false)} className="rounded border border-[#cbd5e1] px-4 py-2 text-xs font-semibold text-[#475569]">Cancel</button>
              </div>
            </div>
          ) : null}

          {savedTemplates.length === 0 ? (
            <p className="text-sm text-slate-500">No templates saved yet. Create one to speed up future uploads.</p>
          ) : (
            <div className="space-y-2">
              {savedTemplates.map((t) => (
                <div key={t.id} className="flex items-center justify-between p-3 border border-[#dbe3eb] bg-white rounded">
                  <div>
                    <p className="font-semibold text-[#0f172a]">{t.name}</p>
                    <p className="text-xs text-[#64748b}">Type: {t.metadata.documentType} · Format: {t.metadata.format} · Access: {t.metadata.accessLevel}</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => loadTemplate(t.metadata)} className="px-3 py-1 text-xs font-semibold rounded border border-[#006194] text-[#006194] hover:bg-[#eaf5fb]">Use</button>
                    <button onClick={() => deleteTemplate(t.id)} className="px-3 py-1 text-xs font-semibold rounded border border-[#fecaca] text-rose-700 hover:bg-rose-50">Delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {(metadata.documentType === "GIS Dataset" || metadata.documentType === "Survey Data") && (
        <section className="overflow-hidden border border-[#dbe3eb] bg-white">
          <div className="border-b border-[#e2e8f0] p-5 md:p-6">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Spatial review</p>
            <h2 className="mt-1 text-lg font-bold text-[#0b1c30]">Map digitizer</h2>
            <p className="mt-1 text-xs text-[#64748b]">Review spatial context or digitize features for this GIS dataset.</p>
          </div>
          <div className="h-[680px]"><MapDigitizer embedded /></div>
        </section>
      )}

      <section id="owner-access-requests" className="scroll-mt-20 border border-[#dbe3eb] bg-white p-5 md:p-6">
        <div className="mb-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Uploader dashboard</p>
          <h2 className="mt-1 text-lg font-bold text-[#0b1c30]">Your datasets and access requests</h2>
          <p className="mt-1 text-xs text-[#64748b]">Review the requesting organization, dataset format, intended use, and required conditions before deciding.</p>
        </div>
        {ownerStatus && <p role="status" className="mb-4 border-l-2 border-[#0284c7] bg-[#f1f8fc] px-3 py-2 text-xs text-[#334155]">{ownerStatus}</p>}

{ownerDatasets.length > 0 && (
            <div className="mb-6 space-y-2">
              {ownerDatasets.map((dataset) => (
                <div key={dataset.id} className="flex flex-wrap items-center justify-between gap-2 border border-[#e2e8f0] p-3 text-xs">
                  <span className="font-semibold text-[#0f172a]">{dataset.title} · {dataset.document_type} · {dataset.year} · {dataset.county}</span>
                  <span className="font-semibold text-[#00527c]">{dataset.format} · {dataset.access_level}</span>
                  <span className={`px-2 py-1 text-[10px] font-bold uppercase rounded ${dataset.lifecycle_state === 'draft' ? 'border-slate-200 bg-slate-50 text-slate-700' : dataset.lifecycle_state === 'published' ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : dataset.lifecycle_state === 'archived' ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>{dataset.lifecycle_state}</span>
                  <select
                    value={dataset.lifecycle_state}
                    onChange={(e) => handleLifecycleChange(dataset.id, e.target.value)}
                    className="px-2 py-1 text-xs border border-[#cbd5e1] rounded bg-white"
                    disabled={dataset.lifecycle_state === 'withdrawn'}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="archived">Archived</option>
                    <option value="withdrawn">Withdrawn</option>
                  </select>
                </div>
              ))}
            </div>
          )}

        <div className="space-y-3">
          {accessRequests.length === 0 ? <p className="text-sm text-slate-500">No access requests for your datasets yet.</p> : accessRequests.map((request) => {
            const dataset = Array.isArray(request.platform_datasets) ? request.platform_datasets[0] : request.platform_datasets;
            const requirements = dataset?.access_conditions ?? {};
            const checks = ownerChecks[request.id] ?? {};
            const unmet = conditionLabels.some(({ key }) => requirements[key] === true && checks[key] !== true);
            return (
              <article key={request.id} className="border border-[#e2e8f0] p-4 even:bg-[#f8fafc]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 text-xs text-[#334155]">
                    <p className="font-semibold text-[#0f172a]">Requester: {request.requester_organization}</p>
                    <p>Dataset: {dataset?.title ?? "Dataset"} · Format: <strong>{dataset?.format ?? "Unknown"}</strong></p>
                    <p>Requested format: <strong>{request.requested_format}</strong> · {request.requested_format === dataset?.format ? "Compatible" : "Not an exact format match"}</p>
                    <p>Intended use: {request.intended_use}</p>
                    <p className="text-[10px] text-[#64748b]">Request ID {request.id} · {new Date(request.created_at).toLocaleString()}</p>
                  </div>
                  <span className={`rounded border px-2 py-1 text-[10px] font-bold uppercase ${request.status === "pending" ? "border-[#f2d5a5] bg-[#fff8e9] text-[#9a5c00]" : request.status === "approved" ? "border-[#b8e3cc] bg-[#eef9f2] text-[#28704c]" : "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"}`}>{request.status}</span>
                </div>
                {request.status === "pending" && (
                  <div className="mt-4 border-t border-[#e2e8f0] pt-3">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-[#64748b]">Verify required access conditions</p>
                    <div className="mb-3 flex flex-wrap gap-x-5 gap-y-2">
                      {conditionLabels.filter(({ key }) => requirements[key] === true).map(({ key, label }) => (
                        <label key={key} className="flex items-center gap-2 text-xs text-[#334155]">
                          <input type="checkbox" checked={checks[key] === true} onChange={(event) => setOwnerChecks((current) => ({ ...current, [request.id]: { ...checks, [key]: event.target.checked } }))} />
                          {label} confirmed
                        </label>
                      ))}
                      {!conditionLabels.some(({ key }) => requirements[key] === true) && <span className="text-xs text-[#526174]">No additional verification conditions; manual owner approval still applies.</span>}
                    </div>
                    <div className="flex gap-2">
                      <button type="button" disabled={savingRequestId === request.id || unmet} onClick={() => void updateRequestDecision(request, "approved")} className={buttonClass}>Approve access</button>
                      <button type="button" disabled={savingRequestId === request.id} onClick={() => void updateRequestDecision(request, "denied")} className="rounded border border-[#fecaca] bg-white px-4 py-2 text-xs font-semibold text-[#b91c1c] disabled:opacity-50">Deny</button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Audit log section */}
      <section id="owner-audit-log" className="scroll-mt-20 border border-[#dbe3eb] bg-white p-5 md:p-6">
        <div className="mb-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Audit log</p>
          <h2 className="mt-1 text-lg font-bold text-[#0b1c30]">Dataset activity history</h2>
          <p className="mt-1 text-xs text-[#64748b">View all access requests, approvals, denials, revocations, downloads, and licence changes for your datasets.</p>
        </div>
        {ownerAuditLog.length === 0 ? (
          <p className="text-sm text-slate-500">No audit entries yet.</p>
        ) : (
          <div className="space-y-2">
            {ownerAuditLog.map((entry) => (
              <article key={entry.id} className="border border-[#e2e8f0] p-4 even:bg-[#f8fafc]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 text-xs text-[#334155]">
                    <p className="font-semibold text-[#0f172a]">{entry.action_type}</p>
                    <p>Dataset: {entry.dataset_title ?? "Unknown"}</p>
                    <p>User: {entry.actor_email ?? "Unknown"} · Org: {entry.actor_organization ?? "—"}</p>
                    <p className="text-[10px] text-[#64748b]">{new Date(entry.created_at).toLocaleString()}</p>
                  </div>
                  <span className={`rounded border px-2 py-1 text-[10px] font-bold uppercase ${entry.action_type === "download" ? "border-sky-200 bg-sky-50 text-sky-800" : entry.action_type === "approval" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : entry.action_type === "revocation" ? "border-rose-200 bg-rose-50 text-rose-700" : "border-slate-200 bg-slate-50 text-slate-700"}`}>{entry.action_type}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
