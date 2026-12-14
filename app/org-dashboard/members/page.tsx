"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { Badge, EmptyState, PageHeader, SkeletonText, Table, Tbody, Td, Th, Thead, Tr } from "@/components/ui";

type OrgMember = {
  user_id: string;
  org_role: string | null;
  role: string | null;
  access_status: string;
  is_active: boolean;
  institution_email: string | null;
  institution_name: string | null;
  last_login_at: string | null;
  granted_at: string | null;
};

export default function MembersPage() {
  const { resolving, error, resolution, hasOrganization } = useCurrentOrganization();
  const [members, setMembers] = useState<OrgMember[]>([]);
  const [loadError, setLoadError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const orgId = resolution?.organization?.id ?? null;

  useEffect(() => {
    if (!supabase || !hasOrganization || !orgId) return;

    let active = true;
    const loadMembers = async () => {
      try {
        const { data: rows, error: rowsError } = await supabase!
          .from("user_authorizations")
          .select("user_id, org_role, role, access_status, is_active, institution_email, institution_name, last_login_at, granted_at")
          .eq("organization_id", orgId)
          .order("institution_name", { ascending: true, nullsFirst: false });

        if (rowsError) {
          if (active) { setLoadError(rowsError.message); setLoaded(true); }
          return;
        }

        if (!active) return;
        setMembers((rows ?? []) as OrgMember[]);
      } catch (err) {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : "Failed to load team members.");
      } finally {
        if (active) setLoaded(true);
      }
    };

    void loadMembers();
    return () => { active = false; };
  }, [hasOrganization, orgId]);

  if (resolving || !loaded) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm space-y-4">
        <SkeletonText lines={3} />
      </div>
    );
  }
  if (error) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm text-[var(--color-danger)]">{error}</p>
      </div>
    );
  }
  if (!hasOrganization) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm font-medium text-[var(--color-ink)]">{noOrganizationMessage()}</p>
      </div>
    );
  }
  if (loadError) {
    return (
      <div className="p-8 sm:p-12 mx-auto max-w-sm text-center">
        <p className="text-sm text-[var(--color-danger)]">{loadError}</p>
      </div>
    );
  }

  return (
    <div className="p-6 sm:p-8 mx-auto max-w-7xl space-y-6">
      <PageHeader title="Team Members" description="Members of your organization and their roles." />

      {members.length === 0 ? (
        <EmptyState
          title="No team members"
          description="Membership is managed by platform administrators. Self-service invitations are not available on this portal."
        />
      ) : (
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>Member</Th>
              <Th align="center">Email</Th>
              <Th align="center">Role</Th>
              <Th align="center">Access</Th>
              <Th align="center" nowrap>Last login</Th>
            </Tr>
          </Thead>
          <Tbody>
            {members.map((member) => (
              <Tr key={member.user_id} className="hover:bg-[var(--color-surface-hover)] transition-colors">
                <Td className="font-medium text-[var(--color-ink)] truncate">{member.institution_name ?? "Unknown member"}</Td>
                <Td align="center" className="font-mono text-[var(--color-ink)]/70 text-xs truncate max-w-[26ch]">{member.institution_email ?? member.user_id}</Td>
                <Td align="center">
                  <Badge variant={member.org_role ? "info" : "default"} size="sm">
                    {member.org_role ?? member.role ?? "member"}
                  </Badge>
                </Td>
                <Td align="center">
                  <Badge variant={member.is_active && member.access_status === "approved" ? "success" : "danger"} size="sm">
                    {member.is_active ? member.access_status : "inactive"}
                  </Badge>
                </Td>
                <Td align="center" className="font-mono tabular-nums text-[var(--color-ink)]/70 text-xs">
                  {member.last_login_at ? new Date(member.last_login_at).toLocaleString() : "—"}
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}
    </div>
  );
}
