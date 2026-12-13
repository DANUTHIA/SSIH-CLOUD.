import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";

export type OrgResolution = {
  organization: {
    id: string;
    canonical_name: string;
    organization_type: string;
    verification_status: string;
  } | null;
  orgRole: string | null;
  role: string | null;
  accessStatus: string | null;
  isActive: boolean | null;
};

export type OrganizationState = {
  resolving: boolean;
  error: string | null;
  resolution: OrgResolution | null;
  hasOrganization: boolean;
};

export function useCurrentOrganization(): OrganizationState {
  const [resolving, setResolving] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolution, setResolution] = useState<OrgResolution | null>(null);

  useEffect(() => {
    let active = true;

    const resolve = async () => {
      if (!supabase) {
        if (active) {
          setError("Supabase is not configured.");
          setResolving(false);
        }
        return;
      }

      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session?.access_token) {
        if (active) {
          setError("Sign in to continue.");
          setResolving(false);
        }
        return;
      }

      try {
        const response = await fetch("/api/org/resolve", {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        });

        if (!response.ok) {
          if (active) {
            setError(`Unable to resolve organization (${response.status}).`);
            setResolving(false);
          }
          return;
        }

        const payload: OrgResolution = await response.json();
        if (active) {
          setResolution(payload);
          setResolving(false);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to resolve organization.");
          setResolving(false);
        }
      }
    };

    void resolve();
    return () => { active = false; };
  }, []);

  return {
    resolving,
    error,
    resolution,
    hasOrganization: Boolean(resolution?.organization),
  };
}

export function noOrganizationMessage() {
  return "No organization is assigned to this account. Ask an administrator to assign your account to an organization, then refresh.";
}
