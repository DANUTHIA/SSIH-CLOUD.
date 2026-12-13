"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import { useCurrentOrganization, noOrganizationMessage } from "@/app/lib/org";
import { Card, CardHeader, Badge } from "@/components/ui";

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

  if (resolving) return <div className="p-8 text-center text-[#0D3C25]/50">Loading team members...</div>;
  if (error) return <div className="p-8 text-center text-red-600">{error}</div>;
  if (!hasOrganization) {
    return (
      <div className="p-8 text-center">
        <p className="text-sm font-medium text-[#0D3C25]">{noOrganizationMessage()}</p>
      </div>
    );
  }
  if (!loaded) return <div className="p-8 text-center text-[#0D3C25]/50">Loading team members...</div>;
  if (loadError) return <div className="p-8 text-center text-red-600">{loadError}</div>;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0D3C25]">Team Members</h1>
          <p className="text-[#0D3C25]/60 mt-1">Members of your organization and their roles.</p>
        </div>
      </header>

      <Card>
        <CardHeader title="Members" badge={<Badge variant="info" size="sm">{members.length}</Badge>} />
        {members.length === 0 ? (
          <div className="border border-dashed border-[#1E7A55]/30 bg-[#F7F4EC] rounded-xl p-12 text-center">
            <p className="text-sm text-[#0D3C25]/70">No team members found for your organization.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#0D3C25]/5 text-xs uppercase tracking-wide text-[#0D3C25]/50">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Access</th>
                  <th className="px-4 py-3">Last login</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1E7A55]/20">
                {members.map((member) => (
                  <tr key={member.user_id} className="bg-[#F7F4EC]">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0D3C25]">{member.institution_name ?? "Unknown member"}</p>
                      <p className="text-xs text-[#0D3C25]/50">{member.institution_email ?? member.user_id}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={member.org_role ? "info" : "default"} size="sm">
                        {member.org_role ?? member.role ?? "member"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={member.is_active && member.access_status === "approved" ? "success" : "danger"} size="sm">
                        {member.is_active ? member.access_status : "inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs text-[#0D3C25]/50">{member.last_login_at ? new Date(member.last_login_at).toLocaleString() : "—"}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="border border-dashed border-[#1E7A55]/30 bg-[#F7F4EC] rounded-xl p-6 text-center">
        <p className="text-sm text-[#0D3C25]/70">Self-service invitations are not available on this portal. Membership is managed by platform administrators.</p>
      </div>
    </div>
  );
}
