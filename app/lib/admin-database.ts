export type AdminDatabase = {
  public: {
    Tables: {
      dataset_access_grants: {
        Row: {
          id: string;
          dataset_id: string;
          pending_owner_approval: boolean;
          starts_at: string;
          expires_at: string | null;
          revoked_at: string | null;
        };
        Insert: Partial<AdminDatabase["public"]["Tables"]["dataset_access_grants"]["Row"]>;
        Update: Partial<AdminDatabase["public"]["Tables"]["dataset_access_grants"]["Row"]>;
        Relationships: [];
      };
      dataset_access_requests: {
        Row: {
          id: string;
          dataset_id: string;
          requester_id: string;
          status: string;
        };
        Insert: Partial<AdminDatabase["public"]["Tables"]["dataset_access_requests"]["Row"]>;
        Update: Partial<AdminDatabase["public"]["Tables"]["dataset_access_requests"]["Row"]>;
        Relationships: [];
      };
      dataset_categories: {
        Row: {
          id: string;
          name: string;
          parent_id: string | null;
        };
        Insert: Partial<AdminDatabase["public"]["Tables"]["dataset_categories"]["Row"]>;
        Update: Partial<AdminDatabase["public"]["Tables"]["dataset_categories"]["Row"]>;
        Relationships: [];
      };
      documents: {
        Row: {
          id: string;
          title: string;
          document_type: string;
          jurisdiction_code: string | null;
          classification: string;
          visibility: string;
          owner_organization_id: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<AdminDatabase["public"]["Tables"]["documents"]["Row"]>;
        Update: Partial<AdminDatabase["public"]["Tables"]["documents"]["Row"]>;
        Relationships: [];
      };
      hub_audit_log: {
        Row: {
          id: number;
          action: string;
          resource_type: string;
          resource_id: string | null;
          old_status: string | null;
          new_status: string | null;
          occurred_at: string;
          actor_id: string | null;
        };
        Insert: Partial<AdminDatabase["public"]["Tables"]["hub_audit_log"]["Row"]>;
        Update: Partial<AdminDatabase["public"]["Tables"]["hub_audit_log"]["Row"]>;
        Relationships: [];
      };
      organizations: {
        Row: {
          id: string;
          canonical_name: string;
          verification_status: string;
        };
        Insert: Partial<AdminDatabase["public"]["Tables"]["organizations"]["Row"]>;
        Update: Partial<AdminDatabase["public"]["Tables"]["organizations"]["Row"]>;
        Relationships: [];
      };
      platform_datasets: {
        Row: {
          access_conditions: unknown;
          access_level: string;
          coverage: string | null;
          id: string;
          custom_licence_terms: string | null;
          created_at: string;
          county: string;
          description: string;
          document_type: string;
          extent: unknown;
          file_name: string;
          fixed_price_kes: number | null;
          format: string;
          geom: unknown;
          licence: string | null;
          lineage: unknown;
          owner_id: string;
          owner_organization: string;
          owner_organization_id: string | null;
          preview_assets: unknown;
          storage_path: string;
          publisher: string | null;
          pricing_model: string;
          quality: unknown;
          subscription_tier: string | null;
          title: string;
          theme_id: string | null;
          sub_theme_id: string | null;
          theme: string | null;
          sub_theme: string | null;
          preview_status: string;
          version: string | null;
          year: number;
        };
        Insert: Partial<AdminDatabase["public"]["Tables"]["platform_datasets"]["Row"]>;
        Update: Partial<AdminDatabase["public"]["Tables"]["platform_datasets"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "platform_datasets_theme_id_fkey";
            columns: ["theme_id"];
            isOneToOne: false;
            referencedRelation: "dataset_categories";
            referencedColumns: ["id"];
          },
        ];
      };
      registration_applications: {
        Row: {
          id: string;
          auth_user_id: string;
          portal: string;
          email: string;
          full_name: string;
          institution: string | null;
          program: string | null;
          student_id: string | null;
          study_year: string | null;
          field_of_study: string | null;
          researcher_id: string | null;
          department: string | null;
          research_topic: string | null;
          organization_name: string | null;
          organization_type: string | null;
          organization_registration_number: string | null;
          occupation: string | null;
          role: string | null;
          phone: string | null;
          hq_county: string | null;
          base_county: string | null;
          reason_for_joining: string | null;
          admin_email: string | null;
          status: string;
          review_notes: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          submitted_at: string;
          created_at: string;
          updated_at: string;
          verification_document_path: string | null;
        };
        Insert: Partial<AdminDatabase["public"]["Tables"]["registration_applications"]["Row"]>;
        Update: Partial<AdminDatabase["public"]["Tables"]["registration_applications"]["Row"]>;
        Relationships: [];
      };
      user_authorizations: {
        Row: {
          id: string;
          user_id: string;
          registration_id: string;
          portal: string;
          role: string;
          access_status: string;
          account_category: string;
          is_active: boolean;
          is_platform_admin: boolean;
          granted_by: string | null;
          granted_at: string;
          revoked_at: string | null;
          revoked_reason: string | null;
          last_login_at: string | null;
          created_at: string;
          updated_at: string;
          organization_id: string | null;
          org_role: string | null;
          license_number: string | null;
          license_verified_at: string | null;
          license_expires_at: string | null;
          can_upload: boolean;
          can_publish: boolean;
        };
        Insert: Partial<AdminDatabase["public"]["Tables"]["user_authorizations"]["Row"]>;
        Update: Partial<AdminDatabase["public"]["Tables"]["user_authorizations"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "user_authorizations_registration_id_fkey";
            columns: ["registration_id"];
            isOneToOne: true;
            referencedRelation: "registration_applications";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          id: string;
          dataset_id: string;
          payer_id: string;
          payer_organization_id: string | null;
          amount_kes: number;
          currency: string;
          pricing_model: string;
          status: string;
          mpesa_checkout_request_id: string | null;
          mpesa_receipt_number: string | null;
          mpesa_result_code: string | null;
          mpesa_result_desc: string | null;
          metadata: Record<string, unknown>;
          created_at: string;
          completed_at: string | null;
          refunded_at: string | null;
          refund_reason: string | null;
          refund_status: string;
          refund_reviewed_by: string | null;
          refund_reviewed_at: string | null;
          refund_paid_at: string | null;
        };
        Insert: Partial<AdminDatabase["public"]["Tables"]["payments"]["Row"]>;
        Update: Partial<AdminDatabase["public"]["Tables"]["payments"]["Row"]>;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          type: string;
          title: string;
          body: string;
          data: Record<string, unknown> | null;
          priority: "low" | "normal" | "high";
          read: boolean;
          created_at: string;
        };
        Insert: Partial<AdminDatabase["public"]["Tables"]["notifications"]["Row"]>;
        Update: Partial<AdminDatabase["public"]["Tables"]["notifications"]["Row"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
