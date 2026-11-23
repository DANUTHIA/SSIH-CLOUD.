export type AdminDatabase = {
  public: {
    Tables: {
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
          organization_name: string | null;
          organization_type: string | null;
          occupation: string | null;
          role: string | null;
          phone: string | null;
          verification_document_path: string | null;
          status: string;
          review_notes: string | null;
          reviewed_by: string | null;
          reviewed_at: string | null;
          submitted_at: string;
          created_at: string;
          updated_at: string;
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
          is_active: boolean;
          granted_by: string | null;
          granted_at: string;
          revoked_at: string | null;
          revoked_reason: string | null;
          last_login_at: string | null;
          created_at: string;
          updated_at: string;
          organization_id: string | null;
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
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
