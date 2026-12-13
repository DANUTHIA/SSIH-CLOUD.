// Type extensions for new database columns
// Add this to app/lib/database.types.ts or create as app/types/supabase-extensions.d.ts

import type { Database as SupabaseDatabase } from './database.types';

declare module './database.types' {
  interface Tables {
    user_authorizations: {
      Row: SupabaseDatabase['public']['Tables']['user_authorizations']['Row'] & {
        is_platform_admin: boolean;
        admin_2fa_enforced: boolean;
        org_role: 'admin' | 'uploader' | 'member' | null;
        category_verified: boolean;
        category_verified_at: string | null;
        institution_email: string | null;
        institution_name: string | null;
      };
      Insert: SupabaseDatabase['public']['Tables']['user_authorizations']['Insert'] & {
        is_platform_admin?: boolean;
        admin_2fa_enforced?: boolean;
        org_role?: 'admin' | 'uploader' | 'member' | null;
        category_verified?: boolean;
        category_verified_at?: string | null;
        institution_email?: string | null;
        institution_name?: string | null;
      };
      Update: SupabaseDatabase['public']['Tables']['user_authorizations']['Update'] & {
        is_platform_admin?: boolean;
        admin_2fa_enforced?: boolean;
        org_role?: 'admin' | 'uploader' | 'member' | null;
        category_verified?: boolean;
        category_verified_at?: string | null;
        institution_email?: string | null;
        institution_name?: string | null;
      };
    };
    
    organizations: {
      Row: SupabaseDatabase['public']['Tables']['organizations']['Row'] & {
        badge_asset_url: string | null;
        verified_at_admin: string | null;
        verified_by_admin: string | null;
      };
      Insert: SupabaseDatabase['public']['Tables']['organizations']['Insert'] & {
        badge_asset_url?: string | null;
        verified_at_admin?: string | null;
        verified_by_admin?: string | null;
      };
      Update: SupabaseDatabase['public']['Tables']['organizations']['Update'] & {
        badge_asset_url?: string | null;
        verified_at_admin?: string | null;
        verified_by_admin?: string | null;
      };
    };
    
    platform_datasets: {
      Row: SupabaseDatabase['public']['Tables']['platform_datasets']['Row'] & {
        geom: GeoJSON.Geometry | null;
      };
      Insert: SupabaseDatabase['public']['Tables']['platform_datasets']['Insert'] & {
        geom?: GeoJSON.Geometry | null;
      };
      Update: SupabaseDatabase['public']['Tables']['platform_datasets']['Update'] & {
        geom?: GeoJSON.Geometry | null;
      };
    };
    
    organization_subscriptions: {
      Row: {
        id: string;
        organization_id: string;
        stripe_customer_id: string;
        stripe_subscription_id: string | null;
        tier: 'small' | 'medium' | 'large';
        billing_cycle: 'monthly' | 'yearly';
        status: 'active' | 'past_due' | 'canceled' | 'trialing' | 'incomplete';
        current_period_start: string | null;
        current_period_end: string | null;
        cancel_at_period_end: boolean;
        trial_start: string | null;
        trial_end: string | null;
        created_at: string;
        updated_at: string;
      };
      Insert: {
        id?: string;
        organization_id: string;
        stripe_customer_id: string;
        stripe_subscription_id?: string | null;
        tier: 'small' | 'medium' | 'large';
        billing_cycle: 'monthly' | 'yearly';
        status?: 'active' | 'past_due' | 'canceled' | 'trialing' | 'incomplete';
        current_period_start?: string | null;
        current_period_end?: string | null;
        cancel_at_period_end?: boolean;
        trial_start?: string | null;
        trial_end?: string | null;
        created_at?: string;
        updated_at?: string;
      };
      Update: {
        id?: string;
        organization_id?: string;
        stripe_customer_id?: string;
        stripe_subscription_id?: string | null;
        tier?: 'small' | 'medium' | 'large';
        billing_cycle?: 'monthly' | 'yearly';
        status?: 'active' | 'past_due' | 'canceled' | 'trialing' | 'incomplete';
        current_period_start?: string | null;
        current_period_end?: string | null;
        cancel_at_period_end?: boolean;
        trial_start?: string | null;
        trial_end?: string | null;
        updated_at?: string;
      };
    };
  }
}

// Fix for admin login otplib
declare module 'otplib' {
  interface VerifyResult {
    valid: boolean;
    delta: number;
  }
  
  function verify(token: string, secret: string): VerifyResult;
}

// Export missing UI components
declare module '@/components/ui' {
  export * from './CardSection';
  export * from './Select';
  export * from './Input';
  export * from './Textarea';
  export * from './Modal';
  export * from './AlertDialog';
  export * from './Badge';
}