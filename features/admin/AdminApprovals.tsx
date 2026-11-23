"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../app/lib/supabase";
import { adminKeys, loadAdminApprovals } from "./admin-queries";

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

  if (isLoading) return <p className="p-6 text-sm text-slate-600">Loading approvals…</p>;
  if (error) return <p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error.message}</p>;
  const applications = data?.applications ?? [];

  return (
    <div className="space-y-5">
      <section>
        <p className="text-xs font-bold uppercase tracking-widest text-sky-800">Administration</p>
        <h2 className="mt-1 text-2xl font-bold">Registration approvals</h2>
        <p className="mt-2 text-sm text-slate-600">Review pending registration applications. Every decision is recorded and the applicant is notified.</p>
      </section>

      {errorMessage && <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{successMessage}</p>}

      <section className="space-y-3">
        {applications.length === 0 && <p className="text-sm text-slate-500">No pending applications.</p>}
        {applications.filter((a) => a.status === "pending").map((app) => (
          <article key={app.id} className="border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 text-sm text-slate-700">
                <p className="font-semibold text-slate-900">{app.full_name}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-sky-800">{app.portal === "student" ? "Student" : "Professional / Organisation"}</p>
                <p>{app.email}</p>
                {app.organization_name && <p>Organisation: {app.organization_name} ({app.organization_type ?? "—"})</p>}
                {app.occupation && <p>Occupation: {app.occupation}</p>}
                <p className="text-[10px] text-slate-500">Submitted {new Date(app.submitted_at).toLocaleString()}</p>
              </div>
              {reviewingId === app.id ? (
                <div className="flex flex-col gap-2 w-full sm:w-auto">
                  <label className="text-xs font-semibold text-slate-700">
                    Review notes
                    <textarea value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none" rows={3} placeholder="Required: reason for approval or rejection" />
                  </label>
                  <div className="flex gap-2">
                    <label className="flex items-center gap-1 text-sm">
                      <input type="radio" name="action" value="approved" checked={reviewAction === "approved"} onChange={() => setReviewAction("approved")} />
                      Approve
                    </label>
                    <label className="flex items-center gap-1 text-sm">
                      <input type="radio" name="action" value="rejected" checked={reviewAction === "rejected"} onChange={() => setReviewAction("rejected")} />
                      Reject
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleReview(app.id)} className="h-9 rounded bg-sky-900 px-3 text-xs font-semibold text-white hover:bg-sky-800">Submit review</button>
                    <button onClick={() => setReviewingId(null)} className="h-9 rounded border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setReviewingId(app.id)} className="h-9 rounded bg-sky-900 px-3 text-xs font-semibold text-white hover:bg-sky-800">Review</button>
              )}
            </div>
            {app.verificationDocumentUrl && !app.verificationDocumentUnavailable && (
              <p className="mt-2 text-xs text-sky-800">Verification document available</p>
            )}
          </article>
        ))}
      </section>
    </div>
  );
}