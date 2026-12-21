"use client";

import { useCallback, useEffect, useState } from "react";
import { loadDatasetBookmarks } from "@/app/lib/dataset-bookmarks";

type BookmarkLookup = {
  key: string;
  ids: Set<string>;
  error: string;
};

const emptyBookmarks = new Set<string>();

export function useDatasetBookmarks(datasetIds: string[], userId: string) {
  const datasetIdsKey = datasetIds.join(",");
  const lookupKey = `${userId}:${datasetIdsKey}`;
  const [lookup, setLookup] = useState<BookmarkLookup>({
    key: "",
    ids: emptyBookmarks,
    error: "",
  });

  useEffect(() => {
    let active = true;
    const ids = datasetIdsKey ? datasetIdsKey.split(",") : [];

    if (!userId || ids.length === 0) return () => { active = false; };

    void loadDatasetBookmarks(ids, userId)
      .then((bookmarks) => {
        if (!active) return;
        setLookup({ key: lookupKey, ids: bookmarks, error: "" });
      })
      .catch((cause: unknown) => {
        if (!active) return;
        const message = cause instanceof Error ? cause.message : "Unknown error.";
        console.error("Could not load dataset bookmarks:", cause);
        setLookup({
          key: lookupKey,
          ids: emptyBookmarks,
          error: `Could not load saved dataset status: ${message}`,
        });
      });

    return () => { active = false; };
  }, [datasetIdsKey, lookupKey, userId]);

  const setBookmarkStatus = useCallback((datasetId: string, bookmarked: boolean) => {
    setLookup((current) => {
      const next = new Set(current.ids);
      if (bookmarked) next.add(datasetId);
      else next.delete(datasetId);
      return { key: lookupKey, ids: next, error: current.error };
    });
  }, [lookupKey]);

  const isResolved = lookup.key === lookupKey;
  const hasDatasets = datasetIdsKey.length > 0;
  return {
    bookmarkedIds: isResolved ? lookup.ids : emptyBookmarks,
    bookmarkError: isResolved ? lookup.error : "",
    bookmarkLoading: Boolean(userId && hasDatasets && !isResolved),
    setBookmarkStatus,
  };
}
