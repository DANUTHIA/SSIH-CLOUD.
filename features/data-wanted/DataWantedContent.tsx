"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { clearDemoSession, getDemoSession, supabase } from "../../app/lib/supabase";
import WorkspaceShell from "../../components/WorkspaceShell";
import { themes } from "../../features/datasets/catalogue";
import NewPostForm from "./NewPostForm";

type Post = {
  id: string;
  user_id: string;
  theme_id: string | null;
  sub_theme_id: string | null;
  description: string;
  county: string | null;
  spatial_extent: any;
  time_period_start: string | null;
  time_period_end: string | null;
  preferred_formats: string[];
  purpose: string;
  status: "open" | "answered" | "closed" | "expired";
  answered_dataset_id: string | null;
  answered_at: string | null;
  answered_by: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
  renewed_at: string | null;
  renewal_count: number;
  theme: { id: string; name: string } | null;
  sub_theme: { id: string; name: string } | null;
  answered_dataset: { id: string; title: string; format: string; year: number } | null;
};

type Response = {
  id: string;
  post_id: string;
  responder_id: string;
  response_type: "link_existing" | "can_provide" | "message";
  linked_dataset_id: string | null;
  message: string | null;
  created_at: string;
  responder: { user_id: string; full_name: string } | null;
  linked_dataset: { id: string; title: string; format: string } | null;
};

export interface DataWantedContentProps {
  posts: any[];
  postId: string | null;
  onPostCreated: () => void;
  loadPostsList: () => Promise<void>;
}

export default function DataWantedContent({ posts, postId, onPostCreated, loadPostsList }: DataWantedContentProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [filters, setFilters] = useState({
    status: "open",
    county: "",
    themeId: "",
    keyword: "",
  });
  const [showNewPost, setShowNewPost] = useState(false);
  const [newPost, setNewPost] = useState({
    themeId: "",
    subThemeId: "",
    description: "",
    county: "",
    purpose: "",
    timePeriodStart: "",
    timePeriodEnd: "",
    preferredFormats: [],
  });
  const [activePost, setActivePost] = useState<Post | null>(null);
  const [responses, setResponses] = useState<any[]>([]);
  const [newResponse, setNewResponse] = useState({
    responseType: "can_provide",
    linkedDatasetId: "",
    message: "",
  });
  const [userEmail, setUserEmail] = useState("");

  useEffect(() => {
    let active = true;
    const client = supabase;

    const loadPosts = async () => {
      const demoSession = getDemoSession();
      if (demoSession) {
        if (active) {
          setUserEmail(demoSession.email);
          setIsLoading(false);
        }
        return;
      }

      if (!client) {
        if (active) setError("Data Wanted board unavailable - Supabase not configured.");
        return;
      }

      const { data: { user } } = await client.auth.getUser();
      if (!active) return;
      if (user) {
        setUserEmail(user.email ?? "Authenticated user");
      }

await loadPostsList();
      setIsLoading(false);
    };

    void loadPostsList();
    return () => { active = false; };
  }, [filters, loadPostsList]);

  const loadPostDetails = async (postId: string) => {
    if (!supabase) return;
    const { data: post } = await supabase
      .from("data_wanted_posts")
      .select(`
        *,
        theme:dataset_categories!theme_id(id, name),
        sub_theme:dataset_categories!sub_theme_id(id, name),
        answered_dataset:platform_datasets!answered_dataset_id(id, title, format, year)
      `)
      .eq("id", postId)
      .single();

    if (post) {
      const { data: responses } = await supabase
        .from("data_wanted_responses")
        .select(`
          *,
          responder:user_authorizations!responder_id(user_id, user_metadata->full_name),
          linked_dataset:platform_datasets!linked_dataset_id(id, title, format)
        `)
        .eq("post_id", postId)
        .order("created_at", { ascending: true });
      
      setActivePost(post as Post);
      setResponses((responses ?? []) as any[]);
    }
  };

  const handleCreatePost = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 90);

    const { data, error } = await supabase.from("data_wanted_posts").insert({
      user_id: user.id,
      theme_id: newPost.themeId || null,
      sub_theme_id: newPost.subThemeId || null,
      description: newPost.description,
      county: newPost.county || null,
      purpose: newPost.purpose,
      time_period_start: newPost.timePeriodStart || null,
      time_period_end: newPost.timePeriodEnd || null,
      preferred_formats: newPost.preferredFormats,
      expires_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString(),
    }).select("*").single();

    if (error) {
      setStatusMessage(`Failed to create post: ${error.message}`);
      return;
    }

    setShowNewPost(false);
    setNewPost({ themeId: "", subThemeId: "", description: "", county: "", purpose: "", timePeriodStart: "", timePeriodEnd: "", preferredFormats: [] });
    setStatusMessage("Post created successfully!");
    void loadPostsList();
  };

  const handleResponse = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || !activePost) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase.from("data_wanted_responses").insert({
      post_id: activePost.id,
      responder_id: user.id,
      response_type: newResponse.responseType,
      linked_dataset_id: newResponse.linkedDatasetId || null,
      message: newResponse.message || null,
    }).select("*").single();

    if (error) {
      setStatusMessage(`Failed to respond: ${error.message}`);
      return;
    }

    if (newResponse.responseType === "link_existing" && newResponse.linkedDatasetId) {
      await supabase.from("data_wanted_posts").update({
        status: "answered",
        answered_dataset_id: newResponse.linkedDatasetId,
        answered_at: new Date().toISOString(),
        answered_by: user.id,
      }).eq("id", activePost.id);
    }

    setStatusMessage("Response submitted successfully!");
    setNewResponse({ responseType: "can_provide", linkedDatasetId: "", message: "" });
    await loadPostDetails(activePost.id);
  };

  const handleUpdatePost = async (postId: string, updates: any) => {
    if (!supabase) return;
    
    const { error } = await supabase
      .from("data_wanted_posts")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", postId);
    
    if (error) {
      setStatusMessage(`Failed to update: ${error.message}`);
      return;
    }
    
    await loadPostsList();
    if (activePost?.id === postId) {
      await loadPostDetails(postId);
    }
    setStatusMessage("Post updated successfully!");
  };

  const handleRenew = async (postId: string) => {
    const newExpiry = new Date();
    newExpiry.setDate(newExpiry.getDate() + 90);
    
    await handleUpdatePost(postId, { 
      expires_at: newExpiry.toISOString(),
      renewed_at: new Date().toISOString(),
      renewal_count: (activePost?.renewal_count || 0) + 1,
      status: "open",
    });
    setStatusMessage("Post renewed for 90 days!");
  };

  const handleClose = async (postId: string) => {
    await handleUpdatePost(postId, { status: "closed" });
    setStatusMessage("Post closed.");
  };

  if (isLoading) {
    return <WorkspaceShell userEmail={userEmail}><div className="p-8 text-slate-500">Loading Data Wanted board…</div></WorkspaceShell>;
  }

  const activePostView = activePost ? (
    <div>
      <button onClick={() => { setActivePost(null); setResponses([]); }} className="text-xs text-[#006194] hover:underline">← Back to board</button>
      
      <article className="border border-[#dbe3eb] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[#0b1c30]">{activePost.description}</h2>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded border px-2 py-0.5 text-[#006194] border-[#006194]">{activePost.theme?.name || "No theme"}</span>
              {activePost.sub_theme && <span className="rounded border px-2 py-0.5 text-[#64748b] border-[#cbd5e1]">{activePost.sub_theme.name}</span>}
              <span className="rounded border px-2 py-0.5 text-[#64748b] border-[#cbd5e1]">{activePost.county || "No county"}</span>
              <span className={`rounded border px-2 py-0.5 ${activePost.status === "open" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : activePost.status === "answered" ? "border-sky-200 bg-sky-50 text-sky-700" : "border-slate-200 bg-slate-50 text-slate-700"}`}>{activePost.status}</span>
            </div>
          </div>
          <div className="text-[10px] text-slate-500">Posted {new Date(activePost.created_at).toLocaleDateString()} · Expires {new Date(activePost.expires_at).toLocaleDateString()} · Renewed {activePost.renewal_count} times</div>
        </div>

        <div className="mt-4 border-t border-[#e2e8f0] pt-4">
          <h3 className="text-sm font-bold text-[#0b1c30] mb-2">Purpose</h3>
          <p className="text-sm text-[#526174]">{activePost.purpose}</p>
        </div>

        {activePost.time_period_start || activePost.time_period_end && (
          <div className="mt-4 text-sm text-[#526174]">
            Time period: {activePost.time_period_start && `from ${new Date(activePost.time_period_start).toLocaleDateString()}`} {activePost.time_period_end && `to ${new Date(activePost.time_period_end).toLocaleDateString()}`}
          </div>
        )}

        {activePost.preferred_formats.length > 0 && (
          <div className="mt-4 text-sm text-[#526174]">
            Preferred formats: {activePost.preferred_formats.join(", ")}
          </div>
        )}

        {activePost.status === "answered" && activePost.answered_dataset && (
          <div className="mt-4 p-3 rounded border border-sky-200 bg-sky-50">
            <p className="text-xs font-semibold text-sky-700">Answered with dataset</p>
            <p className="text-sm text-sky-900">{activePost.answered_dataset.title} ({activePost.answered_dataset.format}, {activePost.answered_dataset.year})</p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          {activePost.status === "open" && (
            <button onClick={() => handleRenew(activePost.id)} className="px-3 py-1.5 text-xs font-semibold rounded border border-[#006194] text-[#006194] hover:bg-sky-50">Renew (90 days)</button>
          )}
          {activePost.status === "open" && (
            <button onClick={() => handleClose(activePost.id)} className="px-3 py-1.5 text-xs font-semibold rounded border border-rose-200 text-rose-700 hover:bg-rose-50">Close</button>
          )}
          <button onClick={() => { setActivePost(null); setResponses([]); }} className="px-3 py-1.5 text-xs font-semibold rounded border border-slate-300 text-slate-700 hover:bg-slate-50">Back to board</button>
        </div>

        {responses.length > 0 && (
          <section className="mt-6 border-t border-[#e2e8f0] pt-4">
            <h3 className="text-sm font-bold text-[#0b1c30] mb-3">Responses ({responses.length})</h3>
            <div className="space-y-3">
              {responses.map((resp: any) => {
                return (
                  <div key={resp.id} className="border border-[#dbe3eb] bg-white p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded border ${resp.response_type === "link_existing" ? "border-sky-200 bg-sky-50 text-sky-700" : resp.response_type === "can_provide" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-amber-200 bg-amber-50 text-amber-700"}`}>{resp.response_type}</span>
                      <span className="text-xs text-slate-500">by {resp.responder?.full_name || "Unknown"} · {new Date(resp.created_at).toLocaleString()}</span>
                    </div>
                    {resp.linked_dataset && (
                      <p className="text-sm text-sky-700">Linked dataset: {resp.linked_dataset.title} ({resp.linked_dataset.format})</p>
                    )}
                    {resp.message && <p className="text-sm text-slate-700 mt-1">{resp.message}</p>}
                  </div>
                )
              })}
            </div>
          </section>
        )}

        {activePost.status === "open" && (
          <section className="mt-6 border-t border-[#e2e8f0] pt-4">
            <h3 className="text-sm font-bold text-[#0b1c30] mb-3">Respond to this request</h3>
            <form onSubmit={handleResponse} className="space-y-3">
              <label className="text-xs font-semibold text-[#334155]">Response type
                <select value={newResponse.responseType} onChange={(e) => setNewResponse({...newResponse, responseType: e.target.value})} className="mt-1 h-10 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]">
                  <option value="link_existing">Link existing dataset</option>
                  <option value="can_provide">I can provide this data</option>
                  <option value="message">Send a message</option>
                </select>
              </label>
              {newResponse.responseType === "link_existing" && (
                <label className="text-xs font-semibold text-[#334155]">Link existing dataset
                  <input type="text" value={newResponse.linkedDatasetId} onChange={(e) => setNewResponse({...newResponse, linkedDatasetId: e.target.value})} className="mt-1 h-10 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]" placeholder="Dataset ID or search..." />
                </label>
              )}
              {(newResponse.responseType === "can_provide" || newResponse.responseType === "message") && (
                <label className="text-xs font-semibold text-[#334155]">Message
                  <textarea value={newResponse.message} onChange={(e) => setNewResponse({...newResponse, message: e.target.value})} className="mt-1 min-h-20 w-full rounded border border-[#cbd5e1] bg-white p-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]" placeholder="Describe what you can provide or your message..." />
                </label>
              )}
              <button type="submit" className="rounded bg-[#006194] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00527c]">Submit response</button>
            </form>
          </section>
        )}
      </article>
    </div>
  ) : (
    <section className="space-y-3">
      {posts.length === 0 ? (
        <div className="border border-dashed border-[#cbd5e1] bg-white p-10 text-center">
          <p className="text-sm text-slate-500">No data requests found. Be the first to post a need!</p>
          <button onClick={() => setShowNewPost(true)} className="mt-3 inline-block text-sm font-semibold text-sky-800 underline">Post a data need</button>
        </div>
      ) : (
        posts.map((post) => (
          <article key={post.id} className="border border-[#dbe3eb] bg-white p-4 hover:shadow-sm transition-shadow" onClick={() => loadPostDetails(post.id)}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-bold text-[#0b1c30]">{post.description}</h3>
                  <span className={`rounded border px-2 py-1 text-[10px] font-bold uppercase ${post.status === "open" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : post.status === "answered" ? "border-sky-200 bg-sky-50 text-sky-700" : "border-slate-200 bg-slate-50 text-slate-700"}`}>{post.status}</span>
                </div>
                <p className="mt-1 text-xs text-slate-500">{post.purpose}</p>
                <div className="mt-2 flex flex-wrap gap-2 text-[10px]">
                  {post.theme && <span className="rounded border px-1.5 py-0.5 border-[#006194] text-[#006194]">{post.theme.name}</span>}
                  {post.sub_theme && <span className="rounded border px-1.5 py-0.5 border-[#cbd5e1] text-[#64748b]">{post.sub_theme.name}</span>}
                  <span className="rounded border px-1.5 py-0.5 border-[#cbd5e1] text-[#64748b]">{post.county || "No county"}</span>
                  <span className={`rounded border px-1.5 py-0.5 ${post.status === "open" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : post.status === "answered" ? "border-sky-200 bg-sky-50 text-sky-700" : "border-slate-200 bg-slate-50 text-slate-700"}`}>{post.status}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Posted {new Date(post.created_at).toLocaleDateString()}</span>
                <span>·</span>
                <span>Expires {new Date(post.expires_at).toLocaleDateString()}</span>
                {post.status === "answered" && <span className="text-sky-700 font-semibold">✓ Answered</span>}
              </div>
            </div>
          </article>
        ))
      )}
    </section>
  );

  return (
    <WorkspaceShell userEmail={userEmail} onSignOut={() => { clearDemoSession(); supabase?.auth.signOut(); router.replace("/login"); }}>
      <main>
        {activePostView}
        <section className="flex flex-col justify-between gap-4 border-b border-[#dbe3eb] pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Data Wanted board</p>
            <h1 className="text-2xl font-bold tracking-tight text-[#0b1c30]">Data requests</h1>
            <p className="mt-1 max-w-2xl text-sm text-[#526174]">Post your data needs or browse what others are looking for. Providers can respond with existing datasets or offer to create new data.</p>
          </div>
          <button onClick={() => setShowNewPost(true)} className="rounded bg-[#006194] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#00527c]">Post a data need</button>
        </section>

        {error && <p role="alert" className="border-l-2 border-rose-600 bg-rose-50 px-3 py-2 text-xs text-rose-900">{error}</p>}
        {statusMessage && <p role="status" className="border-l-2 border-[#0284c7] bg-[#f1f8fc] px-3 py-2 text-xs text-[#334155]">{statusMessage}</p>}

        {/* Filters */}
        <section className="grid gap-3 border border-[#dbe3eb] bg-white p-4 sm:grid-cols-4">
          <label className="text-[11px] font-semibold text-[#334155]">Status
            <select value={filters.status} onChange={(e) => setFilters({...filters, status: e.target.value})} className="mt-1 h-10 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]">
              <option value="open">Open</option>
              <option value="answered">Answered</option>
              <option value="closed">Closed</option>
              <option value="expired">Expired</option>
            </select>
          </label>
          <label className="text-[11px] font-semibold text-[#334155]">County
            <input value={filters.county} onChange={(e) => setFilters({...filters, county: e.target.value})} className="mt-1 h-10 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]" placeholder="e.g. Kisumu" />
          </label>
          <label className="text-[11px] font-semibold text-[#334155]">Theme
            <select value={filters.themeId} onChange={(e) => setFilters({...filters, themeId: e.target.value})} className="mt-1 h-10 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]">
              <option value="">All themes</option>
              {themes.map((theme) => <option key={theme.id} value={theme.id}>{theme.name}</option>)}
            </select>
          </label>
          <label className="text-[11px] font-semibold text-[#334155]">Keyword
            <input value={filters.keyword} onChange={(e) => setFilters({...filters, keyword: e.target.value})} className="mt-1 h-10 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]" placeholder="Search description, purpose..." />
          </label>
        </section>

{/* New post form */}
        {showNewPost && (
          <NewPostForm
            themes={themes}
            newPost={newPost}
            onChange={(field, value) => setNewPost(prev => ({ ...prev, [field]: value }))}
            onSubmit={handleCreatePost}
            onCancel={() => setShowNewPost(false)}
          />
        )}
        </main>
      </WorkspaceShell>
    );
  }