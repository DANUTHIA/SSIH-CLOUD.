export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      data_requests: {
        Row: {
          created_at: string
          details: string
          direction: string
          file_path: string | null
          id: number
          kind: string
          recipient: string
          recipient_organization_id: string | null
          recipient_user_id: string | null
          sender_id: string
          status: string
          subject: string
        }
        Insert: {
          created_at?: string
          details: string
          direction: string
          file_path?: string | null
          id?: number
          kind: string
          recipient: string
          recipient_organization_id?: string | null
          recipient_user_id?: string | null
          sender_id: string
          status?: string
          subject: string
        }
        Update: {
          created_at?: string
          details?: string
          direction?: string
          file_path?: string | null
          id?: number
          kind?: string
          recipient?: string
          recipient_organization_id?: string | null
          recipient_user_id?: string | null
          sender_id?: string
          status?: string
          subject?: string
        }
        Relationships: [
          {
            foreignKeyName: "data_requests_recipient_organization_id_fkey"
            columns: ["recipient_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      dataset_access_requests: {
        Row: {
          condition_checks: Json
          created_at: string
          dataset_id: string
          id: string
          intended_use: string
          requested_format: string
          requester_id: string
          requester_organization: string
          reviewed_at: string | null
          status: string
        }
        Insert: {
          condition_checks?: Json
          created_at?: string
          dataset_id: string
          id?: string
          intended_use: string
          requested_format: string
          requester_id: string
          requester_organization: string
          reviewed_at?: string | null
          status?: string
        }
        Update: {
          condition_checks?: Json
          created_at?: string
          dataset_id?: string
          id?: string
          intended_use?: string
          requested_format?: string
          requester_id?: string
          requester_organization?: string
          reviewed_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "dataset_access_requests_dataset_id_fkey"
            columns: ["dataset_id"]
            isOneToOne: false
            referencedRelation: "platform_datasets"
            referencedColumns: ["id"]
          },
        ]
      }
      dataset_categories: {
        Row: {
          created_by: string | null
          id: string
          name: string
          parent_id: string | null
          retired: boolean
          sort_order: number
          status: string
        }
        Insert: {
          created_by?: string | null
          id?: string
          name: string
          parent_id?: string | null
          retired?: boolean
          sort_order?: number
          status?: string
        }
        Update: {
          created_by?: string | null
          id?: string
          name?: string
          parent_id?: string | null
          retired?: boolean
          sort_order?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "dataset_categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "dataset_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      document_versions: {
        Row: {
          calendar_year: number | null
          content_sha256: string
          created_at: string
          document_date: string
          document_id: string
          fiscal_calendar_id: string
          fiscal_year_end: string
          fiscal_year_label: string
          fiscal_year_start: string
          id: string
          published_at: string | null
          source_organization_id: string
          source_reference: string | null
          source_verified_at: string | null
          source_verified_by: string | null
          status: string
          storage_key: string
          supersedes_version_id: string | null
          uploaded_at: string
          uploaded_by: string
          version_label: string | null
          version_number: number
        }
        Insert: {
          calendar_year?: number | null
          content_sha256: string
          created_at?: string
          document_date: string
          document_id: string
          fiscal_calendar_id: string
          fiscal_year_end: string
          fiscal_year_label: string
          fiscal_year_start: string
          id?: string
          published_at?: string | null
          source_organization_id: string
          source_reference?: string | null
          source_verified_at?: string | null
          source_verified_by?: string | null
          status?: string
          storage_key: string
          supersedes_version_id?: string | null
          uploaded_at?: string
          uploaded_by: string
          version_label?: string | null
          version_number: number
        }
        Update: {
          calendar_year?: number | null
          content_sha256?: string
          created_at?: string
          document_date?: string
          document_id?: string
          fiscal_calendar_id?: string
          fiscal_year_end?: string
          fiscal_year_label?: string
          fiscal_year_start?: string
          id?: string
          published_at?: string | null
          source_organization_id?: string
          source_reference?: string | null
          source_verified_at?: string | null
          source_verified_by?: string | null
          status?: string
          storage_key?: string
          supersedes_version_id?: string | null
          uploaded_at?: string
          uploaded_by?: string
          version_label?: string | null
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_versions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_versions_fiscal_calendar_id_fkey"
            columns: ["fiscal_calendar_id"]
            isOneToOne: false
            referencedRelation: "fiscal_calendars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_versions_source_organization_id_fkey"
            columns: ["source_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_versions_supersedes_version_id_fkey"
            columns: ["supersedes_version_id"]
            isOneToOne: false
            referencedRelation: "document_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          classification: string
          created_at: string
          created_by: string
          document_type: string
          id: string
          jurisdiction_code: string | null
          owner_organization_id: string | null
          title: string
          updated_at: string
          visibility: string
        }
        Insert: {
          classification?: string
          created_at?: string
          created_by: string
          document_type: string
          id?: string
          jurisdiction_code?: string | null
          owner_organization_id?: string | null
          title: string
          updated_at?: string
          visibility?: string
        }
        Update: {
          classification?: string
          created_at?: string
          created_by?: string
          document_type?: string
          id?: string
          jurisdiction_code?: string | null
          owner_organization_id?: string | null
          title?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "documents_owner_organization_id_fkey"
            columns: ["owner_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      fiscal_calendars: {
        Row: {
          calendar_name: string
          created_at: string
          fiscal_year_start_day: number
          fiscal_year_start_month: number
          id: string
          jurisdiction_code: string
          organization_id: string | null
          rule_version: string
          timezone_name: string
          valid_from: string
          valid_to: string | null
        }
        Insert: {
          calendar_name: string
          created_at?: string
          fiscal_year_start_day: number
          fiscal_year_start_month: number
          id?: string
          jurisdiction_code: string
          organization_id?: string | null
          rule_version?: string
          timezone_name?: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          calendar_name?: string
          created_at?: string
          fiscal_year_start_day?: number
          fiscal_year_start_month?: number
          id?: string
          jurisdiction_code?: string
          organization_id?: string | null
          rule_version?: string
          timezone_name?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fiscal_calendars_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          id: number
          new_status: string | null
          occurred_at: string
          old_status: string | null
          resource_id: string | null
          resource_type: string
        }
        Insert: {
          action: string
          actor_id?: string | null
          id?: never
          new_status?: string | null
          occurred_at?: string
          old_status?: string | null
          resource_id?: string | null
          resource_type: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          id?: never
          new_status?: string | null
          occurred_at?: string
          old_status?: string | null
          resource_id?: string | null
          resource_type?: string
        }
        Relationships: []
      }
      organization_subscriptions: {
        Row: {
          billing_cycle: string
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          id: string
          organization_id: string
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string | null
          tier: string
          trial_end: string | null
          trial_start: string | null
          updated_at: string
        }
        Insert: {
          billing_cycle: string
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          organization_id: string
          status?: string
          stripe_customer_id: string
          stripe_subscription_id?: string | null
          tier: string
          trial_end?: string | null
          trial_start?: string | null
          updated_at?: string
        }
        Update: {
          billing_cycle?: string
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          id?: string
          organization_id?: string
          status?: string
          stripe_customer_id?: string
          stripe_subscription_id?: string | null
          tier?: string
          trial_end?: string | null
          trial_start?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_subscriptions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          badge_asset_url: string | null
          canonical_name: string
          created_at: string
          id: string
          jurisdiction_code: string | null
          organization_type: string
          updated_at: string
          verification_expires_at: string | null
          verification_status: string
          verified_at: string | null
          verified_at_admin: string | null
          verified_by: string | null
          verified_by_admin: string | null
        }
        Insert: {
          badge_asset_url?: string | null
          canonical_name: string
          created_at?: string
          id?: string
          jurisdiction_code?: string | null
          organization_type: string
          updated_at?: string
          verification_expires_at?: string | null
          verification_status?: string
          verified_at?: string | null
          verified_at_admin?: string | null
          verified_by?: string | null
          verified_by_admin?: string | null
        }
        Update: {
          badge_asset_url?: string | null
          canonical_name?: string
          created_at?: string
          id?: string
          jurisdiction_code?: string | null
          organization_type?: string
          updated_at?: string
          verification_expires_at?: string | null
          verification_status?: string
          verified_at?: string | null
          verified_at_admin?: string | null
          verified_by?: string | null
          verified_by_admin?: string | null
        }
        Relationships: []
      }
      platform_datasets: {
        Row: {
          access_conditions: Json
          access_level: string
          approval_mode: string
          county: string
          created_at: string
          custom_licence_terms: string | null
          description: string
          document_type: string
          extent: Json | null
          file_name: string
          file_pending: boolean
          fixed_price_kes: number | null
          format: string
          free_category_policy: Json
          geom: unknown
          id: string
          licence: string | null
          lifecycle_state: string
          lineage: Json
          owner_id: string
          owner_organization: string
          owner_organization_id: string | null
          preview_enabled: boolean
          preview_status: string
          publisher: string | null
          pricing_model: string
          quality: Json
          scheduled_publish_at: string | null
          source_crs: string | null
          storage_path: string
          content_sha256?: string
          subscription_tier: string | null
          sub_theme: string | null
          sub_theme_id: string | null
          tags: string[] | null
          theme: string | null
          theme_id: string | null
          title: string
          version: string | null
          year: number
        }
        Insert: {
          access_conditions?: Json
          access_level?: string
          approval_mode?: string
          county: string
          created_at?: string
          custom_licence_terms?: string | null
          description: string
          document_type: string
          extent?: Json | null
          file_name: string
          file_pending?: boolean
          fixed_price_kes?: number | null
          format: string
          free_category_policy?: Json
          geom?: unknown
          id?: string
          licence?: string | null
          lifecycle_state?: string
          lineage?: Json
          owner_id: string
          owner_organization: string
          owner_organization_id?: string | null
          preview_enabled?: boolean
          preview_status?: string
          publisher?: string | null
          pricing_model?: string
          quality?: Json
          scheduled_publish_at?: string | null
          source_crs?: string | null
          storage_path: string
          content_sha256?: string
          subscription_tier?: string | null
          sub_theme?: string | null
          sub_theme_id?: string | null
          tags?: string[] | null
          theme?: string | null
          theme_id?: string | null
          title: string
          version?: string | null
          year: number
        }
        Update: {
          access_conditions?: Json
          access_level?: string
          approval_mode?: string
          county?: string
          created_at?: string
          custom_licence_terms?: string | null
          description?: string
          document_type?: string
          extent?: Json | null
          file_name?: string
          file_pending?: boolean
          fixed_price_kes?: number | null
          format?: string
          free_category_policy?: Json
          geom?: unknown
          id?: string
          licence?: string | null
          lifecycle_state?: string
          lineage?: Json
          owner_id?: string
          owner_organization?: string
          owner_organization_id?: string | null
          preview_enabled?: boolean
          preview_status?: string
          publisher?: string | null
          pricing_model?: string
          quality?: Json
          scheduled_publish_at?: string | null
          source_crs?: string | null
          storage_path?: string
          content_sha256?: string
          subscription_tier?: string | null
          sub_theme?: string | null
          sub_theme_id?: string | null
          tags?: string[] | null
          theme?: string | null
          theme_id?: string | null
          title?: string
          version?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "platform_datasets_owner_organization_id_fkey"
            columns: ["owner_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          }
        ]
      }
      registration_applications: {
        Row: {
          admin_access_code: string | null
          admin_email: string | null
          auth_user_id: string
          base_county: string | null
          created_at: string
          department: string | null
          email: string
          field_of_study: string | null
          full_name: string
          hq_county: string | null
          id: string
          institution: string | null
          occupation: string | null
          org_email: string | null
          organization_name: string | null
          organization_registration_number: string | null
          organization_type: string | null
          phone: string | null
          portal: string
          program: string | null
          reason_for_joining: string | null
          research_topic: string | null
          researcher_email: string | null
          researcher_id: string | null
          review_notes: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          role: string | null
          status: string
          student_id: string | null
          study_year: string | null
          submitted_at: string
          updated_at: string
          verification_document_path: string | null
        }
        Insert: {
          admin_access_code?: string | null
          admin_email?: string | null
          auth_user_id: string
          base_county?: string | null
          created_at?: string
          department?: string | null
          email: string
          field_of_study?: string | null
          full_name: string
          hq_county?: string | null
          id?: string
          institution?: string | null
          occupation?: string | null
          org_email?: string | null
          organization_name?: string | null
          organization_registration_number?: string | null
          organization_type?: string | null
          phone?: string | null
          portal: string
          program?: string | null
          reason_for_joining?: string | null
          research_topic?: string | null
          researcher_email?: string | null
          researcher_id?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: string | null
          status?: string
          student_id?: string | null
          study_year?: string | null
          submitted_at?: string
          updated_at?: string
          verification_document_path?: string | null
        }
        Update: {
          admin_access_code?: string | null
          admin_email?: string | null
          auth_user_id?: string
          base_county?: string | null
          created_at?: string
          department?: string | null
          email?: string
          field_of_study?: string | null
          full_name?: string
          hq_county?: string | null
          id?: string
          institution?: string | null
          occupation?: string | null
          org_email?: string | null
          organization_name?: string | null
          organization_registration_number?: string | null
          organization_type?: string | null
          phone?: string | null
          portal?: string
          program?: string | null
          reason_for_joining?: string | null
          research_topic?: string | null
          researcher_email?: string | null
          researcher_id?: string | null
          review_notes?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          role?: string | null
          status?: string
          student_id?: string | null
          study_year?: string | null
          submitted_at?: string
          updated_at?: string
          verification_document_path?: string | null
        }
        Relationships: []
      }
      spatial_ref_sys: {
        Row: {
          auth_name: string | null
          auth_srid: number | null
          proj4text: string | null
          srid: number
          srtext: string | null
        }
        Insert: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid: number
          srtext?: string | null
        }
        Update: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid?: number
          srtext?: string | null
        }
        Relationships: []
      }
      user_authorizations: {
        Row: {
          access_status: string
          account_category: string
          admin_2fa_enforced: boolean
          can_publish: boolean
          can_upload: boolean
          category_verified: boolean
          category_verified_at: string | null
          category_verified_by: string | null
          created_at: string
          granted_at: string
          granted_by: string | null
          id: string
          institution_email: string | null
          institution_name: string | null
          is_active: boolean
          is_platform_admin: boolean
          last_login_at: string | null
          license_expires_at: string | null
          license_number: string | null
          license_verified_at: string | null
          org_role: string | null
          organization_id: string | null
          portal: string
          registration_id: string
          revoked_at: string | null
          revoked_reason: string | null
          role: string
          updated_at: string
          user_id: string
        }
        Insert: {
          access_status?: string
          account_category?: string
          admin_2fa_enforced?: boolean
          can_publish?: boolean
          can_upload?: boolean
          category_verified?: boolean
          category_verified_at?: string | null
          category_verified_by?: string | null
          created_at?: string
          granted_at?: string
          granted_by?: string | null
          id?: string
          institution_email?: string | null
          institution_name?: string | null
          is_active?: boolean
          is_platform_admin?: boolean
          last_login_at?: string | null
          license_expires_at?: string | null
          license_number?: string | null
          license_verified_at?: string | null
          org_role?: string | null
          organization_id?: string | null
          portal: string
          registration_id: string
          revoked_at?: string | null
          revoked_reason?: string | null
          role?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          access_status?: string
          account_category?: string
          admin_2fa_enforced?: boolean
          can_publish?: boolean
          can_upload?: boolean
          category_verified?: boolean
          category_verified_at?: string | null
          category_verified_by?: string | null
          created_at?: string
          granted_at?: string
          granted_by?: string | null
          id?: string
          institution_email?: string | null
          institution_name?: string | null
          is_active?: boolean
          is_platform_admin?: boolean
          last_login_at?: string | null
          license_expires_at?: string | null
          license_number?: string | null
          license_verified_at?: string | null
          org_role?: string | null
          organization_id?: string | null
          portal?: string
          registration_id?: string
          revoked_at?: string | null
          revoked_reason?: string | null
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_authorizations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_authorizations_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registration_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      user_registrations: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          institution: string | null
          occupation: string | null
          organization_name: string | null
          organization_type: string | null
          phone: string | null
          program: string | null
          registration_type: string
          role: string | null
          status: string
          student_id: string | null
          updated_at: string
          user_id: string | null
          verification_document_url: string | null
        }
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id?: string
          institution?: string | null
          occupation?: string | null
          organization_name?: string | null
          organization_type?: string | null
          phone?: string | null
          program?: string | null
          registration_type: string
          role?: string | null
          status?: string
          student_id?: string | null
          updated_at?: string
          user_id?: string | null
          verification_document_url?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          institution?: string | null
          occupation?: string | null
          organization_name?: string | null
          organization_type?: string | null
          phone?: string | null
          program?: string | null
          registration_type?: string
          role?: string | null
          status?: string
          student_id?: string | null
          updated_at?: string
          user_id?: string | null
          verification_document_url?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      approved_user_access: {
        Row: {
          access_status: string | null
          email: string | null
          full_name: string | null
          granted_at: string | null
          id: string | null
          is_active: boolean | null
          last_login_at: string | null
          portal: string | null
          role: string | null
          user_id: string | null
        }
        Relationships: []
      }
      geography_columns: {
        Row: {
          coord_dimension: number | null
          f_geography_column: unknown
          f_table_catalog: unknown
          f_table_name: unknown
          f_table_schema: unknown
          srid: number | null
          type: string | null
        }
        Relationships: []
      }
      geometry_columns: {
        Row: {
          coord_dimension: number | null
          f_geometry_column: unknown
          f_table_catalog: string | null
          f_table_name: unknown
          f_table_schema: unknown
          srid: number | null
          type: string | null
        }
        Insert: {
          coord_dimension?: number | null
          f_geometry_column?: unknown
          f_table_catalog?: string | null
          f_table_name?: unknown
          f_table_schema?: unknown
          srid?: number | null
          type?: string | null
        }
        Update: {
          coord_dimension?: number | null
          f_geometry_column?: unknown
          f_table_catalog?: string | null
          f_table_name?: unknown
          f_table_schema?: unknown
          srid?: number | null
          type?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      _postgis_deprecate: {
        Args: { newname: string; oldname: string; version: string }
        Returns: undefined
      }
      _postgis_index_extent: {
        Args: { col: string; tbl: unknown }
        Returns: unknown
      }
      _postgis_pgsql_version: { Args: never; Returns: string }
      _postgis_scripts_pgsql_version: { Args: never; Returns: string }
      _postgis_selectivity: {
        Args: { att_name: string; geom: unknown; mode?: string; tbl: unknown }
        Returns: number
      }
      _postgis_stats: {
        Args: { ""?: string; att_name: string; tbl: unknown }
        Returns: string
      }
      _st_3dintersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_containsproperly: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_coveredby:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_covers:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_crosses: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_dwithin: {
        Args: {
          geog1: unknown
          geog2: unknown
          tolerance: number
          use_spheroid?: boolean
        }
        Returns: boolean
      }
      _st_equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_intersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_linecrossingdirection: {
        Args: { line1: unknown; line2: unknown }
        Returns: number
      }
      _st_longestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      _st_maxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      _st_orderingequals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_sortablehash: { Args: { geom: unknown }; Returns: number }
      _st_touches: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_voronoi: {
        Args: {
          clip?: unknown
          g1: unknown
          return_polygons?: boolean
          tolerance?: number
        }
        Returns: unknown
      }
      _st_within: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      addauth: { Args: { "": string }; Returns: boolean }
      addgeometrycolumn:
        | {
            Args: {
              catalog_name: string
              column_name: string
              new_dim: number
              new_srid_in: number
              new_type: string
              schema_name: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              new_dim: number
              new_srid: number
              new_type: string
              schema_name: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              new_dim: number
              new_srid: number
              new_type: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
      can_manage_users: { Args: never; Returns: boolean }
      can_moderate_content: { Args: never; Returns: boolean }
      can_publish_spatial_data: { Args: never; Returns: boolean }
      can_read_spatial_document: {
        Args: { target_document_id: string }
        Returns: boolean
      }
      can_upload_spatial_data: { Args: never; Returns: boolean }
      count_datasets_spatial: {
        Args: {
          p_access?: string
          p_county?: string
          p_document_type?: string
          p_format?: string
          p_keyword?: string
          p_organization?: string
          p_publisher?: string
          p_year?: number
          search_geometry: unknown
        }
        Returns: number
      }
      current_authorized_organization_id: { Args: never; Returns: string }
      current_verified_auth_email: { Args: never; Returns: string }
      disablelongtransactions: { Args: never; Returns: string }
      dropgeometrycolumn:
        | {
            Args: {
              catalog_name: string
              column_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | { Args: { column_name: string; table_name: string }; Returns: string }
      dropgeometrytable:
        | {
            Args: {
              catalog_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | { Args: { schema_name: string; table_name: string }; Returns: string }
        | { Args: { table_name: string }; Returns: string }
      enablelongtransactions: { Args: never; Returns: string }
      equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      geometry: { Args: { "": string }; Returns: unknown }
      geometry_above: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_below: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_cmp: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_contained_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_contains_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_distance_box: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_distance_centroid: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_eq: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_ge: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_gt: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_le: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_left: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_lt: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overabove: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overbelow: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overlaps_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overleft: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overright: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_right: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_same: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_same_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_within: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geomfromewkt: { Args: { "": string }; Returns: unknown }
      gettransactionid: { Args: never; Returns: unknown }
      is_active_hub_user: { Args: never; Returns: boolean }
      is_allowlisted_admin_user: { Args: never; Returns: boolean }
      is_authorization_reviewer: { Args: never; Returns: boolean }
      is_platform_admin: { Args: never; Returns: boolean }
      longtransactionsenabled: { Args: never; Returns: boolean }
      populate_geometry_columns:
        | { Args: { tbl_oid: unknown; use_typmod?: boolean }; Returns: number }
        | { Args: { use_typmod?: boolean }; Returns: string }
      postgis_constraint_dims: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: number
      }
      postgis_constraint_srid: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: number
      }
      postgis_constraint_type: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: string
      }
      postgis_extensions_upgrade: { Args: never; Returns: string }
      postgis_full_version: { Args: never; Returns: string }
      postgis_geos_version: { Args: never; Returns: string }
      postgis_lib_build_date: { Args: never; Returns: string }
      postgis_lib_revision: { Args: never; Returns: string }
      postgis_lib_version: { Args: never; Returns: string }
      postgis_libjson_version: { Args: never; Returns: string }
      postgis_liblwgeom_version: { Args: never; Returns: string }
      postgis_libprotobuf_version: { Args: never; Returns: string }
      postgis_libxml_version: { Args: never; Returns: string }
      postgis_proj_version: { Args: never; Returns: string }
      postgis_scripts_build_date: { Args: never; Returns: string }
      postgis_scripts_installed: { Args: never; Returns: string }
      postgis_scripts_released: { Args: never; Returns: string }
      postgis_svn_version: { Args: never; Returns: string }
      postgis_type_name: {
        Args: {
          coord_dimension: number
          geomname: string
          use_new_name?: boolean
        }
        Returns: string
      }
      postgis_version: { Args: never; Returns: string }
      postgis_wagyu_version: { Args: never; Returns: string }
      search_datasets_spatial: {
        Args: {
          p_access?: string
          p_county?: string
          p_document_type?: string
          p_format?: string
          p_keyword?: string
          p_limit?: number
          p_offset?: number
          p_organization?: string
          p_publisher?: string
          p_year?: number
          search_geometry: unknown
        }
        Returns: {
          access_conditions: Json
          access_level: string
          county: string
          custom_licence_terms: string
          description: string
          document_type: string
          extent: Json
          file_name: string
          format: string
          geom: unknown
          id: string
          licence: string
          lineage: Json
          owner_id: string
          owner_organization: string
          preview_assets: Json
          preview_status: string
          problem_reports_count: number
          publisher: string
          quality: Json
          storage_path: string
          title: string
          version: string
          year: number
        }[]
      }
      st_3dclosestpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3ddistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_3dintersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_3dlongestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3dmakebox: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3dmaxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_3dshortestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_addpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_angle:
        | { Args: { line1: unknown; line2: unknown }; Returns: number }
        | {
            Args: { pt1: unknown; pt2: unknown; pt3: unknown; pt4?: unknown }
            Returns: number
          }
      st_area:
        | { Args: { geog: unknown; use_spheroid?: boolean }; Returns: number }
        | { Args: { "": string }; Returns: number }
      st_asencodedpolyline: {
        Args: { geom: unknown; nprecision?: number }
        Returns: string
      }
      st_asewkt: { Args: { "": string }; Returns: string }
      st_asgeojson:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | {
            Args: {
              geom_column?: string
              maxdecimaldigits?: number
              pretty_bool?: boolean
              r: Record<string, unknown>
            }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_asgml:
        | {
            Args: {
              geog: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
            }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
        | {
            Args: {
              geog: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
              version: number
            }
            Returns: string
          }
        | {
            Args: {
              geom: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
              version: number
            }
            Returns: string
          }
      st_askml:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; nprefix?: string }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; nprefix?: string }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_aslatlontext: {
        Args: { geom: unknown; tmpl?: string }
        Returns: string
      }
      st_asmarc21: { Args: { format?: string; geom: unknown }; Returns: string }
      st_asmvtgeom: {
        Args: {
          bounds: unknown
          buffer?: number
          clip_geom?: boolean
          extent?: number
          geom: unknown
        }
        Returns: unknown
      }
      st_assvg:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; rel?: number }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; rel?: number }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_astext: { Args: { "": string }; Returns: string }
      st_astwkb:
        | {
            Args: {
              geom: unknown
              prec?: number
              prec_m?: number
              prec_z?: number
              with_boxes?: boolean
              with_sizes?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              geom: unknown[]
              ids: number[]
              prec?: number
              prec_m?: number
              prec_z?: number
              with_boxes?: boolean
              with_sizes?: boolean
            }
            Returns: string
          }
      st_asx3d: {
        Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
        Returns: string
      }
      st_azimuth:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: number }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
      st_boundingdiagonal: {
        Args: { fits?: boolean; geom: unknown }
        Returns: unknown
      }
      st_buffer:
        | {
            Args: { geom: unknown; options?: string; radius: number }
            Returns: unknown
          }
        | {
            Args: { geom: unknown; quadsegs: number; radius: number }
            Returns: unknown
          }
      st_centroid: { Args: { "": string }; Returns: unknown }
      st_clipbybox2d: {
        Args: { box: unknown; geom: unknown }
        Returns: unknown
      }
      st_closestpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_collect: { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
      st_concavehull: {
        Args: {
          param_allow_holes?: boolean
          param_geom: unknown
          param_pctconvex: number
        }
        Returns: unknown
      }
      st_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_containsproperly: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_coorddim: { Args: { geometry: unknown }; Returns: number }
      st_coveredby:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_covers:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_crosses: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_curvetoline: {
        Args: { flags?: number; geom: unknown; tol?: number; toltype?: number }
        Returns: unknown
      }
      st_delaunaytriangles: {
        Args: { flags?: number; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_difference: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_disjoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_distance:
        | {
            Args: { geog1: unknown; geog2: unknown; use_spheroid?: boolean }
            Returns: number
          }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
      st_distancesphere:
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
        | {
            Args: { geom1: unknown; geom2: unknown; radius: number }
            Returns: number
          }
      st_distancespheroid: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_dwithin: {
        Args: {
          geog1: unknown
          geog2: unknown
          tolerance: number
          use_spheroid?: boolean
        }
        Returns: boolean
      }
      st_equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_expand:
        | { Args: { box: unknown; dx: number; dy: number }; Returns: unknown }
        | {
            Args: { box: unknown; dx: number; dy: number; dz?: number }
            Returns: unknown
          }
        | {
            Args: {
              dm?: number
              dx: number
              dy: number
              dz?: number
              geom: unknown
            }
            Returns: unknown
          }
      st_force3d: { Args: { geom: unknown; zvalue?: number }; Returns: unknown }
      st_force3dm: {
        Args: { geom: unknown; mvalue?: number }
        Returns: unknown
      }
      st_force3dz: {
        Args: { geom: unknown; zvalue?: number }
        Returns: unknown
      }
      st_force4d: {
        Args: { geom: unknown; mvalue?: number; zvalue?: number }
        Returns: unknown
      }
      st_generatepoints:
        | { Args: { area: unknown; npoints: number }; Returns: unknown }
        | {
            Args: { area: unknown; npoints: number; seed: number }
            Returns: unknown
          }
      st_geogfromtext: { Args: { "": string }; Returns: unknown }
      st_geographyfromtext: { Args: { "": string }; Returns: unknown }
      st_geohash:
        | { Args: { geog: unknown; maxchars?: number }; Returns: string }
        | { Args: { geom: unknown; maxchars?: number }; Returns: string }
      st_geomcollfromtext: { Args: { "": string }; Returns: unknown }
      st_geometricmedian: {
        Args: {
          fail_if_not_converged?: boolean
          g: unknown
          max_iter?: number
          tolerance?: number
        }
        Returns: unknown
      }
      st_geometryfromtext: { Args: { "": string }; Returns: unknown }
      st_geomfromewkt: { Args: { "": string }; Returns: unknown }
      st_geomfromgeojson:
        | { Args: { "": Json }; Returns: unknown }
        | { Args: { "": Json }; Returns: unknown }
        | { Args: { "": string }; Returns: unknown }
      st_geomfromgml: { Args: { "": string }; Returns: unknown }
      st_geomfromkml: { Args: { "": string }; Returns: unknown }
      st_geomfrommarc21: { Args: { marc21xml: string }; Returns: unknown }
      st_geomfromtext: { Args: { "": string }; Returns: unknown }
      st_gmltosql: { Args: { "": string }; Returns: unknown }
      st_hasarc: { Args: { geometry: unknown }; Returns: boolean }
      st_hausdorffdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_hexagon: {
        Args: { cell_i: number; cell_j: number; origin?: unknown; size: number }
        Returns: unknown
      }
      st_hexagongrid: {
        Args: { bounds: unknown; size: number }
        Returns: Record<string, unknown>[]
      }
      st_interpolatepoint: {
        Args: { line: unknown; point: unknown }
        Returns: number
      }
      st_intersection: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_intersects:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_isvaliddetail: {
        Args: { flags?: number; geom: unknown }
        Returns: Database["public"]["CompositeTypes"]["valid_detail"]
        SetofOptions: {
          from: "*"
          to: "valid_detail"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      st_length:
        | { Args: { geog: unknown; use_spheroid?: boolean }; Returns: number }
        | { Args: { "": string }; Returns: number }
      st_letters: { Args: { font?: Json; letters: string }; Returns: unknown }
      st_linecrossingdirection: {
        Args: { line1: unknown; line2: unknown }
        Returns: number
      }
      st_linefromencodedpolyline: {
        Args: { nprecision?: number; txtin: string }
        Returns: unknown
      }
      st_linefromtext: { Args: { "": string }; Returns: unknown }
      st_linelocatepoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_linetocurve: { Args: { geometry: unknown }; Returns: unknown }
      st_locatealong: {
        Args: { geometry: unknown; leftrightoffset?: number; measure: number }
        Returns: unknown
      }
      st_locatebetween: {
        Args: {
          frommeasure: number
          geometry: unknown
          leftrightoffset?: number
          tomeasure: number
        }
        Returns: unknown
      }
      st_locatebetweenelevations: {
        Args: { fromelevation: number; geometry: unknown; toelevation: number }
        Returns: unknown
      }
      st_longestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makebox2d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makeline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makevalid: {
        Args: { geom: unknown; params: string }
        Returns: unknown
      }
      st_maxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_minimumboundingcircle: {
        Args: { inputgeom: unknown; segs_per_quarter?: number }
        Returns: unknown
      }
      st_mlinefromtext: { Args: { "": string }; Returns: unknown }
      st_mpointfromtext: { Args: { "": string }; Returns: unknown }
      st_mpolyfromtext: { Args: { "": string }; Returns: unknown }
      st_multilinestringfromtext: { Args: { "": string }; Returns: unknown }
      st_multipointfromtext: { Args: { "": string }; Returns: unknown }
      st_multipolygonfromtext: { Args: { "": string }; Returns: unknown }
      st_node: { Args: { g: unknown }; Returns: unknown }
      st_normalize: { Args: { geom: unknown }; Returns: unknown }
      st_offsetcurve: {
        Args: { distance: number; line: unknown; params?: string }
        Returns: unknown
      }
      st_orderingequals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_perimeter: {
        Args: { geog: unknown; use_spheroid?: boolean }
        Returns: number
      }
      st_pointfromtext: { Args: { "": string }; Returns: unknown }
      st_pointm: {
        Args: {
          mcoordinate: number
          srid?: number
          xcoordinate: number
          ycoordinate: number
        }
        Returns: unknown
      }
      st_pointz: {
        Args: {
          srid?: number
          xcoordinate: number
          ycoordinate: number
          zcoordinate: number
        }
        Returns: unknown
      }
      st_pointzm: {
        Args: {
          mcoordinate: number
          srid?: number
          xcoordinate: number
          ycoordinate: number
          zcoordinate: number
        }
        Returns: unknown
      }
      st_polyfromtext: { Args: { "": string }; Returns: unknown }
      st_polygonfromtext: { Args: { "": string }; Returns: unknown }
      st_project: {
        Args: { azimuth: number; distance: number; geog: unknown }
        Returns: unknown
      }
      st_quantizecoordinates: {
        Args: {
          g: unknown
          prec_m?: number
          prec_x: number
          prec_y?: number
          prec_z?: number
        }
        Returns: unknown
      }
      st_reduceprecision: {
        Args: { geom: unknown; gridsize: number }
        Returns: unknown
      }
      st_relate: { Args: { geom1: unknown; geom2: unknown }; Returns: string }
      st_removerepeatedpoints: {
        Args: { geom: unknown; tolerance?: number }
        Returns: unknown
      }
      st_segmentize: {
        Args: { geog: unknown; max_segment_length: number }
        Returns: unknown
      }
      st_setsrid:
        | { Args: { geog: unknown; srid: number }; Returns: unknown }
        | { Args: { geom: unknown; srid: number }; Returns: unknown }
      st_sharedpaths: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_shortestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_simplifypolygonhull: {
        Args: { geom: unknown; is_outer?: boolean; vertex_fraction: number }
        Returns: unknown
      }
      st_split: { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
      st_square: {
        Args: { cell_i: number; cell_j: number; origin?: unknown; size: number }
        Returns: unknown
      }
      st_squaregrid: {
        Args: { bounds: unknown; size: number }
        Returns: Record<string, unknown>[]
      }
      st_srid:
        | { Args: { geog: unknown }; Returns: number }
        | { Args: { geom: unknown }; Returns: number }
      st_subdivide: {
        Args: { geom: unknown; gridsize?: number; maxvertices?: number }
        Returns: unknown[]
      }
      st_swapordinates: {
        Args: { geom: unknown; ords: unknown }
        Returns: unknown
      }
      st_symdifference: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_symmetricdifference: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_tileenvelope: {
        Args: {
          bounds?: unknown
          margin?: number
          x: number
          y: number
          zoom: number
        }
        Returns: unknown
      }
      st_touches: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_transform:
        | {
            Args: { from_proj: string; geom: unknown; to_proj: string }
            Returns: unknown
          }
        | {
            Args: { from_proj: string; geom: unknown; to_srid: number }
            Returns: unknown
          }
        | { Args: { geom: unknown; to_proj: string }; Returns: unknown }
      st_triangulatepolygon: { Args: { g1: unknown }; Returns: unknown }
      st_union:
        | { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
        | {
            Args: { geom1: unknown; geom2: unknown; gridsize: number }
            Returns: unknown
          }
      st_voronoilines: {
        Args: { extend_to?: unknown; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_voronoipolygons: {
        Args: { extend_to?: unknown; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_within: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_wkbtosql: { Args: { wkb: string }; Returns: unknown }
      st_wkttosql: { Args: { "": string }; Returns: unknown }
      st_wrapx: {
        Args: { geom: unknown; move: number; wrap: number }
        Returns: unknown
      }
      unlockrows: { Args: { "": string }; Returns: number }
      updategeometrysrid: {
        Args: {
          catalogn_name: string
          column_name: string
          new_srid_in: number
          schema_name: string
          table_name: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      geometry_dump: {
        path: number[] | null
        geom: unknown
      }
      valid_detail: {
        valid: boolean | null
        reason: string | null
        location: unknown
      }
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
