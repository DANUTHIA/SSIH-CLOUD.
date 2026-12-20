"use client";

import { useCallback, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import DataWantedContent, { type DataWantedPost } from "@/features/data-wanted/DataWantedContent";

export default function ResearchDataWantedPage() {
  const [posts, setPosts] = useState<DataWantedPost[]>([]);

  const loadPostsList = useCallback(async () => {
    if (!supabase) throw new Error("Data Wanted board unavailable - Supabase not configured.");
    const { data, error } = await supabase
      .from("data_wanted_posts")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    setPosts((data ?? []) as DataWantedPost[]);
  }, []);

  const postId = null;

  return (
    <DataWantedContent
      posts={posts}
      postId={postId}
      onPostCreated={() => {
        void loadPostsList();
      }}
      loadPostsList={loadPostsList}
      embedded
    />
  );
}
