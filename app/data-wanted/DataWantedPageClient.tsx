"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { clearDemoSession, getDemoSession, supabase } from "../../app/lib/supabase";
import WorkspaceShell from "../../components/WorkspaceShell";
import DataWantedContent, { type DataWantedPost } from "../../features/data-wanted/DataWantedContent";

export default function DataWantedPageClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const postId = searchParams.get("post");

  const [posts, setPosts] = useState<DataWantedPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [userEmail, setUserEmail] = useState("");

  const loadPostsList = useCallback(async () => {
    if (!supabase) return;

    const { data, error } = await supabase
      .from("data_wanted_posts")
      .select(`
        *,
        theme:dataset_categories!theme_id(id, name),
        sub_theme:dataset_categories!sub_theme_id(id, name),
        answered_dataset:platform_datasets!answered_dataset_id(id, title, format, year)
      `)
      .eq("status", "open")
      .order("created_at", { ascending: false });

    if (error) throw error;
    setPosts((data ?? []) as DataWantedPost[]);
  }, []);

  useEffect(() => {
    let active = true;
    const loadPosts = async () => {
      const demoSession = getDemoSession();
      if (demoSession) {
        if (active) {
          setUserEmail(demoSession.email);
          setIsLoading(false);
        }
        return;
      }

      if (!supabase) {
        if (active) {
          setLoadError("Data Wanted board unavailable - Supabase not configured.");
          setIsLoading(false);
        }
        return;
      }

      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!active) return;
        if (user) setUserEmail(user.email ?? "Authenticated user");
        await loadPostsList();
      } catch (loadError) {
        if (active) {
          setLoadError(loadError instanceof Error ? loadError.message : "Could not load data requests.");
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadPosts();
    return () => { active = false; };
  }, [loadPostsList]);

  if (isLoading) {
    return (
      <WorkspaceShell userEmail={userEmail}>
        <div className="p-8 text-[var(--color-ink)]/50">Loading Data Wanted board…</div>
      </WorkspaceShell>
    );
  }

  return (
    <WorkspaceShell
      userEmail={userEmail}
      onSignOut={() => {
        clearDemoSession();
        supabase?.auth.signOut();
        router.replace("/login");
      }}
    >
      <main>
        {loadError && (
          <p role="alert" className="mx-4 mt-4 rounded-md border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-3 py-2 text-sm text-[var(--color-danger)]">
            {loadError}
          </p>
        )}
        <DataWantedContent
          posts={posts}
          postId={postId}
          onPostCreated={() => { void loadPostsList(); }}
          loadPostsList={loadPostsList}
        />
      </main>
    </WorkspaceShell>
  );
}
