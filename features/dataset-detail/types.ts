export type DatasetDetail = {
  id: string;
  title: string;
  document_type: string;
  year: number;
  county: string;
  format: string;
  description: string;
  owner_id: string;
  owner_organization: string;
  owner_organization_id: string | null;
  access_level: "open" | "restricted";
  approval_mode: string;
  access_conditions: Record<string, boolean>;
  file_name: string;
  storage_path: string;
  cover_image_path: string | null;
  version: string | null;
  publisher: string | null;
  preview_assets: unknown;
  preview_status: string;
  extent: unknown;
  licence: string | null;
  custom_licence_terms: string | null;
  quality: {
    positional_accuracy?: string;
    completeness?: string;
    collection_method?: string;
    source_lineage?: string;
    collection_date?: string | null;
  } | null;
  lineage: Array<{
    action: string;
    version?: string;
    publisher?: string;
    date: string;
    method?: string;
    control_points?: number;
    rmse?: number;
    source_crs?: string;
    transform?: string;
  }> | null;
  problem_reports_count: number;
  pricing_model: string;
  fixed_price_kes: number | null;
  subscription_tier: string | null;
  coverage: string | null;
  theme_id: string | null;
  sub_theme_id: string | null;
  tags?: string[] | null;
  created_at?: string;
  lifecycle_state?: string;
};

export type AccessRequest = {
  id: string;
  dataset_id: string;
  status: "pending" | "approved" | "denied";
  requested_format: string;
};

export type RelatedDataset = {
  id: string;
  title: string;
  document_type: string;
  year: number;
  county: string;
  format: string;
  owner_organization: string;
  access_level: "open" | "restricted";
};

export type AccessFlags = {
  hasActiveGrant: boolean;
  hasActiveSubscription: boolean;
};

export type PaymentSnapshot = {
  id: string;
  status: string;
  amount_kes: number;
  mpesa_checkout_request_id: string | null;
  mpesa_receipt_number: string | null;
  mpesa_result_code: string | null;
  mpesa_result_desc: string | null;
  created_at: string;
  refund_status?: string | null;
  metadata: Record<string, unknown>;
};
