"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { Badge, EmptyState, PageHeader, SkeletonText, Table, Tbody, Td, Th, Thead, Tr } from "@/components/ui";

type OrgMember = {
  user_id: string;
  org_role: string | null;
  account_category: string;
  is_active: boolean;
  created_at: string;
  display_name: string;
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
        const { data: { session }, error: sessionError } = await supabase!.auth.getSession();
        if (sessionError || !session?.access_token) {
          throw new Error("Sign in to continue.");
        }

        const response = await fetch("/api/org/members", {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        });

        if (!response.ok) {
          if (active) { setLoadError(`Failed to load team members (${response.status}).`); setLoaded(true); }
          return;
        }

        const payload = await response.json();
        if (!active) return;
        setMembers(payload.members ?? []);
      } catch (err) {
        if (active) { setLoadError(err instanceof Error ? err.message : "Failed to load team members."); setLoaded(true); }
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
              <Th align="center">Role</Th>
              <Th align="center">Account</Th>
              <Th align="center">Status</Th>
              <Th align="center" nowrap>Joined</Th>
            </Tr>
          </Thead>
          <Tbody>
            {members.map((member) => (
              <Tr key={member.user_id} className="hover:bg-[var(--color-surface-hover)] transition-colors">
                <Td className="font-medium text-[var(--color-ink)] truncate">{member.display_name}</Td>
                <Td align="center">
                  <Badge variant={member.org_role ? "info" : "default"} size="sm">
                    {member.org_role ?? "—"}
                  </Badge>
                </Td>
                <Td align="center">
                  <Badge size="sm">{member.account_category}</Badge>
                </Td>
                <Td align="center">
                  <Badge variant={member.is_active ? "success" : "danger"} size="sm">
                    {member.is_active ? "active" : "inactive"}
                  </Badge>
                </Td>
                <Td align="center" className="font-mono tabular-nums text-[var(--color-ink)]/70 text-xs">
                  {member.created_at ? new Date(member.created_at).toLocaleDateString() : "—"}
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}
    </div>
  );
}