"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../app/lib/supabase";
import { adminKeys, loadAdminApprovals } from "./admin-queries";
import { Card, CardHeader, CardMeta, CardMetaItem, CardActions, Button, Input, Textarea, Badge } from "../../components/ui";

type RegistrationApplication = {
  id: string;
  auth_user_id: string;
  portal: string;
  email: string;
  full_name: string;
  organization_name: string | null;
  organization_type: string | null;
  occupation: string | null;
  status: string;
  review_notes: string | null;
  submitted_at: string;
  verificationDocumentUrl: string | null;
  verificationDocumentUnavailable: boolean;
};

export default function AdminApprovals() {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({ queryKey: adminKeys.approvals, queryFn: loadAdminApprovals });
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewAction, setReviewAction] = useState<"approved" | "rejected">("approved");
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const reviewMutation = useMutation({
    mutationFn: async ({ id, status, notes }: { id: string; status: "approved" | "rejected"; notes: string }) => {
      if (!supabase) throw new Error("Supabase not configured");
      const { error } = await supabase
        .from("registration_applications")
        .update({ status, review_notes: notes, reviewed_by: (await supabase.auth.getUser()).data.user?.id, reviewed_at: new Date().toISOString() })
        .eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.approvals });
      queryClient.invalidateQueries({ queryKey: adminKeys.overview });
      setReviewingId(null);
      setReviewNotes("");
      setSuccessMessage("Application reviewed");
      setTimeout(() => setSuccessMessage(""), 3000);
    },
    onError: (err: Error) => setErrorMessage(err.message),
  });

  const handleReview = (id: string) => {
    if (!reviewNotes.trim()) {
      setErrorMessage("Review notes are required");
      return;
    }
    reviewMutation.mutate({ id, status: reviewAction, notes: reviewNotes.trim() });
  };

  if (isLoading) return <div className="p-6 text-sm text-[#0D3C25]/50">Loading approvals…</div>;
  if (error) return <p role="alert" className="rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] p-4 text-sm text-[#EF4444]">{error.message}</p>;
  const applications = data?.applications ?? [];

  return (
    <div className="space-y-5">
      <section>
        <p className="text-xs font-bold uppercase tracking-widest text-[#1E7A55]">Administration</p>
        <h2 className="mt-1 text-2xl font-bold text-[#0D3C25] text-balance">Registration approvals</h2>
        <p className="mt-2 text-sm text-[#0D3C25]/70 text-pretty">Review pending registration applications. Every decision is recorded and the applicant is notified.</p>
      </section>

      {errorMessage && <p role="alert" className="rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] p-3 text-sm text-[#EF4444]">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded-md border border-[#62F8B3]/40 bg-[#62F8B3]/10 p-3 text-sm text-[#0D3C25]">{successMessage}</p>}

      <section className="space-y-3">
        {applications.length === 0 && <p className="text-sm text-[#0D3C25]/60">No pending applications.</p>}
        {applications.filter((a) => a.status === "pending").map((app) => (
          <Card key={app.id}>
            <CardHeader
              title={app.full_name}
              badge={<Badge variant="info" size="sm">{app.portal === "student" ? "Student" : "Professional / Organisation"}</Badge>}
            />
            <CardMeta>
              <CardMetaItem label="Email" value={app.email} />
              {app.organization_name && <CardMetaItem label="Organization" value={`${app.organization_name} (${app.organization_type ?? "—"})`} />}
              {app.occupation && <CardMetaItem label="Occupation" value={app.occupation} />}
              <CardMetaItem label="Submitted" value={new Date(app.submitted_at).toLocaleString()} />
            </CardMeta>

            {reviewingId === app.id ? (
              <Card>
                <Textarea
                  label="Review notes (required)"
                  id={`review-notes-${app.id}`}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Reason for approval or rejection"
                  className="mb-3"
                  rows={3}
                />
                <div className="flex items-center gap-4 mb-3">
                  <label className="flex items-center gap-1 text-sm text-[#0D3C25]/70">
                    <input type="radio" name={`action-${app.id}`} value="approved" checked={reviewAction === "approved"} onChange={() => setReviewAction("approved")} className="text-[#0D3C25] focus:ring-[#62F8B3]" />
                    Approve
                  </label>
                  <label className="flex items-center gap-1 text-sm text-[#0D3C25]/70">
                    <input type="radio" name={`action-${app.id}`} value="rejected" checked={reviewAction === "rejected"} onChange={() => setReviewAction("rejected")} className="text-[#0D3C25] focus:ring-[#62F8B3]" />
                    Reject
                  </label>
                </div>
                <CardActions>
                  <Button variant="primary" onClick={() => handleReview(app.id)}>Submit review</Button>
                  <Button variant="ghost" onClick={() => setReviewingId(null)}>Cancel</Button>
                </CardActions>
              </Card>
            ) : (
              <CardActions>
                <Button variant="primary" size="sm" onClick={() => setReviewingId(app.id)}>Review</Button>
              </CardActions>
            )}

            {app.verificationDocumentUrl ? (
              <Button variant="primary" size="sm" onClick={() => { const url = app.verificationDocumentUrl; if (url) window.open(url, "_blank", "noopener"); }} className="mt-3">
                Open verification document
              </Button>
            ) : app.verificationDocumentUnavailable ? (
              <p role="alert" className="mt-3 rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] p-2 text-xs text-[#EF4444]">Verification document could not be loaded.</p>
            ) : null}
          </Card>
        ))}
      </section>
    </div>
  );
}