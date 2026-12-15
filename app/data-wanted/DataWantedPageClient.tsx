"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { clearDemoSession, getDemoSession, supabase } from "../../app/lib/supabase";
import WorkspaceShell from "../../components/WorkspaceShell";
import { themes } from "../../features/datasets/catalogue";
import DataWantedContent, { DataWantedContentProps } from "../../features/data-wanted/DataWantedContent";
import NewPostForm from "../../features/data-wanted/NewPostForm";
import { Card, Button, Input, Select, Textarea, Badge } from "../../components/ui";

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

export default function DataWantedPageClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const postId = searchParams.get("post");

  const [posts, setPosts] = useState<any[]>([]);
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
  const [userEmail, setUserEmail] = useState("");

  const loadPostsList = async () => {
    if (!supabase) return;

    let query = supabase
      .from("data_wanted_posts")
      .select(`
        *,
        theme:dataset_categories!theme_id(id, name),
        sub_theme:dataset_categories!sub_theme_id(id, name),
        answered_dataset:platform_datasets!answered_dataset_id(id, title, format, year)
      `)
      .eq("status", filters.status)
      .order("created_at", { ascending: false });

    if (filters.county) query = query.ilike("county", `%${filters.county}%`);
    if (filters.themeId) query = query.eq("theme_id", filters.themeId);
    if (filters.keyword) {
      query = query.or(`description.ilike.%${filters.keyword}%,purpose.ilike.%${filters.keyword}%`);
    }

    const { data, error } = await query;
    if (error) {
      setError(`Could not load posts: ${error.message}`);
      return;
    }
    setPosts((data ?? []) as any[]);
  };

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

    void loadPosts();
    return () => { active = false; };
  }, [filters, loadPostsList]);

  const handleCreatePost = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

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

  if (isLoading) {
    return <WorkspaceShell userEmail={userEmail}><div className="p-8 text-[var(--color-ink)]/50">Loading Data Wanted board…</div></WorkspaceShell>;
  }

  return (
    <WorkspaceShell userEmail={userEmail} onSignOut={() => { clearDemoSession(); supabase?.auth.signOut(); router.replace("/login"); }}>
      <main>
        <DataWantedContent
          posts={posts}
          postId={postId}
          onPostCreated={() => { setShowNewPost(false); setStatusMessage("Post created successfully!"); }}
          loadPostsList={loadPostsList}
        />
      </main>
    </WorkspaceShell>
  );
}