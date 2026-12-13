"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/app/lib/supabase";
import DataWantedContent from "@/features/data-wanted/DataWantedContent";

export default function ResearchDataWantedPage() {
  const [posts, setPosts] = useState<any[]>([]);

  const loadPostsList = async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from("data_wanted_posts")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) return;
    setPosts((data ?? []) as any[]);
  };

  useEffect(() => {
    void loadPostsList();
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
