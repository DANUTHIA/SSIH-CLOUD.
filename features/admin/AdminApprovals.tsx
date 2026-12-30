"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../app/lib/supabase";
import { adminKeys, loadAdminApprovals } from "./admin-queries";
import { Card, CardHeader, CardMeta, CardMetaItem, CardActions, Button, Textarea, Badge } from "../../components/ui";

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

  if (isLoading) return <div className="p-6 text-sm text-[var(--color-ink)]/50">Loading approvals…</div>;
  if (error) return <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-4 text-sm text-[var(--color-danger)]">{error.message}</p>;
  const applications = data?.applications ?? [];

  return (
    <div className="space-y-5">
      <section aria-labelledby="approvals-heading">
        <p id="approvals-heading" className="sr-only">Registration approvals</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] text-balance">Registration approvals</h1>
        <p className="mt-2 text-sm text-[var(--color-ink)]/70 text-pretty">Review pending registration applications. Every decision is recorded and the applicant is notified.</p>
      </section>

      {errorMessage && <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger)]">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded-md border border-[var(--color-success)]/40 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-ink)]">{successMessage}</p>}

      <section className="space-y-3">
        {applications.length === 0 && <p className="text-sm text-[var(--color-ink)]/60">No pending applications.</p>}
        {applications.filter((a) => a.status === "pending").map((app) => (
          <Card key={app.id} className="bg-[var(--color-surface)]">
            <CardHeader
              title={app.full_name}
              badge={<Badge variant="info" size="sm">{app.portal === "student" ? "Student" : app.portal === "researcher" ? "Researcher" : "Professional / Organisation"}</Badge>}
            />
            <CardMeta>
              <CardMetaItem label="Email" value={app.email} />
              {app.portal === "student" && app.institution && <CardMetaItem label="Institution" value={app.institution} />}
              {app.portal === "student" && app.program && <CardMetaItem label="Program" value={app.program} />}
              {app.portal === "student" && app.student_id && <CardMetaItem label="Student ID" value={app.student_id} />}
              {app.portal === "student" && app.study_year && <CardMetaItem label="Year of study" value={app.study_year} />}
              {app.portal === "researcher" && app.institution && <CardMetaItem label="Institution" value={app.institution} />}
              {app.portal === "researcher" && app.field_of_study && <CardMetaItem label="Field of study" value={app.field_of_study} />}
              {app.portal === "researcher" && app.researcher_id && <CardMetaItem label="Researcher ID" value={app.researcher_id} />}
              {app.portal === "researcher" && app.department && <CardMetaItem label="Department" value={app.department} />}
              {app.portal === "researcher" && app.research_topic && <CardMetaItem label="Research topic" value={app.research_topic} />}
              {(app.portal === "professional" || app.portal === "organization") && app.organization_name && <CardMetaItem label="Organization" value={`${app.organization_name} (${app.organization_type ?? "—"})`} />}
              {app.portal === "organization" && app.organization_registration_number && <CardMetaItem label="Registration number" value={app.organization_registration_number} />}
              {app.occupation && <CardMetaItem label="Occupation" value={app.occupation} />}
              {app.role && <CardMetaItem label="Role" value={app.role} />}
              {app.phone && <CardMetaItem label="Phone" value={app.phone} />}
              {app.base_county && <CardMetaItem label="Base county" value={app.base_county} />}
              {app.hq_county && <CardMetaItem label="HQ county" value={app.hq_county} />}
              {app.reason_for_joining && <CardMetaItem label="Reason for joining" value={app.reason_for_joining} />}
              <CardMetaItem label="Submitted" value={new Date(app.submitted_at).toLocaleString()} />
            </CardMeta>

            {reviewingId === app.id ? (
              <div className="space-y-3 pt-3 border-t border-[var(--color-border)]">
                <Textarea
                  label="Review notes (required)"
                  id={`review-notes-${app.id}`}
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  placeholder="Reason for approval or rejection"
                  rows={3}
                />
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1 text-sm text-[var(--color-ink)]/70">
                    <input type="radio" name={`action-${app.id}`} value="approved" checked={reviewAction === "approved"} onChange={() => setReviewAction("approved")} className="h-4 w-4 text-[var(--color-ink)] focus:ring-[var(--color-mint)]" />
                    Approve
                  </label>
                  <label className="flex items-center gap-1 text-sm text-[var(--color-ink)]/70">
                    <input type="radio" name={`action-${app.id}`} value="rejected" checked={reviewAction === "rejected"} onChange={() => setReviewAction("rejected")} className="h-4 w-4 text-[var(--color-ink)] focus:ring-[var(--color-mint)]" />
                    Reject
                  </label>
                </div>
                <CardActions>
                  <Button variant="primary" onClick={() => handleReview(app.id)} className="min-w-[44px] h-10">Submit review</Button>
                  <Button variant="ghost" onClick={() => setReviewingId(null)} className="min-w-[44px] h-10">Cancel</Button>
                </CardActions>
              </div>
            ) : (
              <CardActions>
                <Button variant="primary" size="sm" onClick={() => setReviewingId(app.id)} className="min-w-[44px] h-10">Review</Button>
              </CardActions>
            )}

            {app.verificationDocumentUrl ? (
              <div className="pt-3 border-t border-[var(--color-border)]">
                <Button variant="primary" size="sm" onClick={() => { const url = app.verificationDocumentUrl; if (url) window.open(url, "_blank", "noopener"); }} className="min-w-[44px] h-10">
                  Open verification document
                </Button>
              </div>
            ) : app.verificationDocumentUnavailable ? (
              <p role="alert" className="mt-3 rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-2 text-xs text-[var(--color-danger)]">Verification document could not be loaded.</p>
            ) : null}
          </Card>
        ))}
      </section>
    </div>
  );
}