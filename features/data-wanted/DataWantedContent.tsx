"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getDemoSession, supabase } from "../../app/lib/supabase";
import { saveAck, loadAck, clearAck, type AckRecord } from "../../app/lib/ack-store";
import { buildDatasetThemes, loadDatasetCategories, type DatasetCategory } from "../datasets/categories";
import { AckStatus } from "../../components/ui/AckStatus";
import NewPostForm from "./NewPostForm";
import {
  Badge,
  Button,
  Input,
  MetadataList,
  Modal,
  Select,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
  Textarea,
} from "../../components/ui";

export type DataWantedPost = {
  id: string;
  user_id: string;
  theme_id: string | null;
  sub_theme_id: string | null;
  description: string;
  county: string | null;
  spatial_extent: unknown;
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

type Post = DataWantedPost;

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
  posts: DataWantedPost[];
  postId: string | null;
  onPostCreated: () => void;
  loadPostsList: () => Promise<void>;
  embedded?: boolean;
}

const statusBadgeVariant = (status: string) => {
  switch (status) {
    case "open": return "success";
    case "answered": return "info";
    case "closed": return "default";
    case "expired": return "danger";
    default: return "default";
  }
};

const responseTypeBadgeVariant = (type: string) => {
  switch (type) {
    case "link_existing": return "info";
    case "can_provide": return "success";
    case "message": return "warning";
    default: return "default";
  }
};

export default function DataWantedContent({ posts, postId, loadPostsList, embedded = false }: DataWantedContentProps) {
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
  const [categories, setCategories] = useState<DatasetCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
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
  const [responses, setResponses] = useState<Response[]>([]);
  const [newResponse, setNewResponse] = useState({
    responseType: "can_provide",
    linkedDatasetId: "",
    message: "",
  });
  const [userEmail, setUserEmail] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [accountCategory, setAccountCategory] = useState<string | null>(null);
  const [showResponseModal, setShowResponseModal] = useState(false);
  const [ackRecord, setAckRecord] = useState<AckRecord | null>(null);

  useEffect(() => {
    const stored = loadAck("data-wanted");
    if (stored) void Promise.resolve().then(() => setAckRecord(stored));
  }, []);

  const refreshPosts = useCallback(async () => {
    try {
      await loadPostsList();
      setError("");
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load data requests.");
    }
  }, [loadPostsList]);

  useEffect(() => {
    let active = true;
    loadDatasetCategories()
      .then((loadedCategories) => {
        if (active) setCategories(loadedCategories);
      })
      .catch((loadError: unknown) => {
        if (active) setCategoriesError(loadError instanceof Error ? loadError.message : String(loadError));
      })
      .finally(() => {
        if (active) setCategoriesLoading(false);
      });
    return () => { active = false; };
  }, []);

  const themes = buildDatasetThemes(categories);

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
        if (active) {
          setError("Data Wanted board unavailable - Supabase not configured.");
          setIsLoading(false);
        }
        return;
      }

      try {
        const { data: { user }, error: userError } = await client.auth.getUser();
        if (userError) throw userError;
        if (!active) return;
        if (user) {
          setUserEmail(user.email ?? "Authenticated user");
          setCurrentUserId(user.id);
          const { data: authorization } = await client
            .from("user_authorizations")
            .select("account_category")
            .eq("user_id", user.id)
            .maybeSingle();
          if (authorization?.account_category) {
            setAccountCategory(authorization.account_category);
          }
        }
        await refreshPosts();
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load data requests.");
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void loadPosts();
    return () => { active = false; };
  }, [filters, refreshPosts]);

  const loadPostDetails = async (postId: string) => {
    if (!supabase) return;
    try {
      const { data: post, error: postError } = await supabase
        .from("data_wanted_posts")
        .select(`
          *,
          theme:dataset_categories!theme_id(id, name),
          sub_theme:dataset_categories!sub_theme_id(id, name),
          answered_dataset:platform_datasets!answered_dataset_id(id, title, format, year)
        `)
        .eq("id", postId)
        .single();

      if (postError || !post) {
        setError(postError?.message ?? "Could not load post details.");
        return;
      }

      let responseRows: Response[] = [];
      try {
        const { data: responses, error: responsesError } = await supabase
          .from("data_wanted_responses")
          .select(`
            *,
            linked_dataset:platform_datasets!linked_dataset_id(id, title, format)
          `)
          .eq("post_id", postId)
          .order("created_at", { ascending: true });
        if (responsesError) throw responsesError;
        responseRows = (responses ?? []) as unknown as Response[];
      } catch {
        // responses are optional; keep the post detail visible without responses
      }

      setActivePost(post as Post);
      setResponses(responseRows);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load post details.");
    }
  };

  useEffect(() => {
    if (!postId) return;
    const loadDetails = async () => {
      await loadPostDetails(postId);
    };
    void loadDetails();
  }, [postId]);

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
    if (data?.id) {
      const record: AckRecord = {
        kind: "data-wanted",
        id: data.id,
        summary: "Your post was created and is now on the Data Wanted board.",
        receivedAt: new Date().toISOString(),
        whatNext: [
          "Data providers can respond to your request.",
          "You will be notified here when a provider responds.",
          "Renew or close the post from the board at any time.",
        ],
        expiresAt: data.expires_at ?? undefined,
      };
      saveAck(record);
      setAckRecord(record);
    }
    void refreshPosts();
  };

  const handleResponse = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || !activePost) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    if (activePost.user_id === user.id) {
      setStatusMessage("You cannot respond to your own post.");
      return;
    }

    if (accountCategory !== "professional" && accountCategory !== "organization") {
      setStatusMessage("Only data providers can respond to Data Wanted requests.");
      return;
    }

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setStatusMessage("Your session expired. Please sign in again.");
      return;
    }

    const response = await fetch(`/api/data-wanted/${activePost.id}/responses`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({
        responseType: newResponse.responseType,
        linkedDatasetId: newResponse.linkedDatasetId || null,
        message: newResponse.message || null,
      }),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      setStatusMessage(`Failed to respond: ${result.error ?? "Unknown error"}`);
      return;
    }

    setStatusMessage("Response submitted successfully!");
    setNewResponse({ responseType: "can_provide", linkedDatasetId: "", message: "" });
    setShowResponseModal(false);
    await loadPostDetails(activePost.id);
  };

  const handleUpdatePost = async (
    postId: string,
    updates: Partial<Pick<Post, "expires_at" | "renewed_at" | "renewal_count" | "status">>,
  ) => {
    if (!supabase) return;

    const { error } = await supabase
      .from("data_wanted_posts")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", postId);

    if (error) {
      setStatusMessage(`Failed to update: ${error.message}`);
      return;
    }

    await refreshPosts();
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
    return <div className="p-8 text-[var(--color-ink)]/50">Loading Data Wanted board…</div>;
  }

  const fmtDate = (value: string | null) => (value ? new Date(value).toLocaleDateString() : "—");

  const activePostView = activePost ? (
    <div>
      <Button variant="ghost" size="sm" onClick={() => { setActivePost(null); setResponses([]); router.replace("/data-wanted"); }} className="mb-4">
        ← Back to board
      </Button>

      <section className="border border-[var(--color-border)] rounded-xl p-5 sm:p-6 bg-[var(--color-surface)]">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-4">
          <div>
            <h1 className="text-xl font-bold text-[var(--color-ink)] text-balance">{activePost.description}</h1>
            <Badge variant={statusBadgeVariant(activePost.status)} size="sm">{activePost.status}</Badge>
          </div>
        </div>

        <MetadataList layout="dl" items={[
          { label: "Theme", value: activePost.theme?.name || "—" },
          { label: "Sub-theme", value: activePost.sub_theme?.name || "—" },
          { label: "County", value: activePost.county || "No county" },
          { label: "Posted", value: fmtDate(activePost.created_at), variant: "mono" },
          { label: "Expires", value: fmtDate(activePost.expires_at), variant: "mono" },
          { label: "Renewals", value: String(activePost.renewal_count), variant: "mono" },
          { label: "Status", value: <Badge variant={statusBadgeVariant(activePost.status)} size="sm">{activePost.status}</Badge> },
        ]} />

        {activePost.purpose && (
          <section className="mt-6">
            <h2 className="text-sm font-semibold text-[var(--color-ink)] mb-2">Purpose</h2>
            <p className="text-sm text-[var(--color-ink)]/70 text-pretty">{activePost.purpose}</p>
          </section>
        )}

        {(activePost.time_period_start || activePost.time_period_end) && (
          <section className="mt-6">
            <h2 className="text-sm font-semibold text-[var(--color-ink)] mb-2">Time period</h2>
            <p className="text-sm text-[var(--color-ink)]/70">
              {activePost.time_period_start && `from ${new Date(activePost.time_period_start).toLocaleDateString()}`}
              {activePost.time_period_end && ` to ${new Date(activePost.time_period_end).toLocaleDateString()}`}
            </p>
          </section>
        )}

        {activePost.preferred_formats.length > 0 && (
          <section className="mt-6">
            <h2 className="text-sm font-semibold text-[var(--color-ink)] mb-2">Preferred formats</h2>
            <div className="flex flex-wrap gap-1">
              {activePost.preferred_formats.map((fmt) => (
                <Badge key={fmt} variant="default" size="sm">{fmt}</Badge>
              ))}
            </div>
          </section>
        )}

        {activePost.status === "answered" && activePost.answered_dataset && (
          <section className="mt-6 border-t border-[var(--color-border)] pt-4">
            <h2 className="text-sm font-semibold text-[var(--color-ink)] mb-2">Answered with dataset</h2>
            <p className="text-sm font-semibold text-[var(--color-pin)]">{activePost.answered_dataset.title}</p>
            <p className="text-xs text-[var(--color-ink)]/60">({activePost.answered_dataset.format}, {activePost.answered_dataset.year})</p>
          </section>
        )}

        <section className="mt-6 flex flex-wrap gap-2">
          {activePost.status === "open" && (
            <>
              <Button variant="secondary" size="sm" onClick={() => handleRenew(activePost.id)}>Renew (90 days)</Button>
              <Button variant="danger" size="sm" onClick={() => handleClose(activePost.id)}>Close</Button>
            </>
          )}
          <Button variant="ghost" size="sm" onClick={() => { setActivePost(null); setResponses([]); router.replace("/data-wanted"); }}>Back to board</Button>
        </section>

        {responses.length > 0 && (
          <section className="mt-6">
            <h2 className="text-sm font-semibold text-[var(--color-ink)] mb-3">Responses ({responses.length})</h2>
            <div className="space-y-3">
              {responses.map((resp) => (
                <div key={resp.id} className="p-3 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-hover)]">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant={responseTypeBadgeVariant(resp.response_type)} size="sm">{resp.response_type}</Badge>
                    <span className="text-xs text-[var(--color-ink)]/50">by {resp.responder?.full_name || "Unknown"} · {new Date(resp.created_at).toLocaleString()}</span>
                  </div>
                  {resp.linked_dataset && (
                    <p className="text-sm text-[var(--color-pin)]">Linked dataset: {resp.linked_dataset.title} ({resp.linked_dataset.format})</p>
                  )}
                  {resp.message && <p className="text-sm text-[var(--color-ink)]/70 mt-1">{resp.message}</p>}
                </div>
              ))}
            </div>
          </section>
        )}

        {activePost.status === "open" && currentUserId && activePost.user_id !== currentUserId && (accountCategory === "professional" || accountCategory === "organization") && (
          <section className="mt-6">
            <h2 className="text-sm font-semibold text-[var(--color-ink)] mb-3">Respond to this request</h2>
            <Modal
              isOpen={showResponseModal}
              onClose={() => setShowResponseModal(false)}
              title="Submit response"
              description="Choose how you'd like to respond to this data request"
              size="md"
            >
              <form onSubmit={handleResponse} className="space-y-3">
                <Select
                  label="Response type"
                  id="response-type"
                  value={newResponse.responseType}
                  onChange={(e) => setNewResponse({ ...newResponse, responseType: e.target.value })}
                  options={[
                    { value: "link_existing", label: "Link existing dataset" },
                    { value: "can_provide", label: "I can provide this data" },
                    { value: "message", label: "Send a message" },
                  ]}
                />
                {newResponse.responseType === "link_existing" && (
                  <Input
                    label="Link existing dataset"
                    id="response-linked-dataset"
                    value={newResponse.linkedDatasetId}
                    onChange={(e) => setNewResponse({ ...newResponse, linkedDatasetId: e.target.value })}
                    placeholder="Dataset ID or search..."
                  />
                )}
                {(newResponse.responseType === "can_provide" || newResponse.responseType === "message") && (
                  <Textarea
                    label="Message"
                    id="response-message"
                    value={newResponse.message}
                    onChange={(e) => setNewResponse({ ...newResponse, message: e.target.value })}
                    placeholder="Describe what you can provide or your message..."
                    rows={4}
                  />
                )}
                <div className="flex gap-2 mt-2">
                  <Button variant="secondary" type="button" onClick={() => setShowResponseModal(false)}>Cancel</Button>
                  <Button variant="primary" type="submit">Submit response</Button>
                </div>
              </form>
            </Modal>
            <Button variant="secondary" onClick={() => setShowResponseModal(true)}>Respond</Button>
          </section>
        )}
      </section>
    </div>
  ) : (
    <section className="space-y-3">
      {posts.length === 0 && !error ? (
        <section className="border border-dashed border-[var(--color-pin)]/30 rounded-xl p-12 sm:p-16 text-center">
          <p className="text-sm text-[var(--color-ink)]/70">No data requests found. Be the first to post a need!</p>
          <Button variant="ghost" size="sm" onClick={() => setShowNewPost(true)} className="mt-3">Post a data need</Button>
        </section>
      ) : posts.length === 0 ? null : (
        <Table size="sm">
          <Thead>
            <Tr>
              <Th>Description</Th>
              <Th>Theme</Th>
              <Th align="center">County</Th>
              <Th align="center">Status</Th>
              <Th align="center" nowrap>Posted</Th>
              <Th align="center" nowrap>Expires</Th>
            </Tr>
          </Thead>
          <Tbody>
            {posts.map((post) => (
              <Tr key={post.id} onClick={() => loadPostDetails(post.id)} tabIndex={0} role="button" onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); loadPostDetails(post.id); } }} className="cursor-pointer hover:bg-[var(--color-surface-hover)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring-color)] focus-visible:ring-inset">
                <Td className="font-medium text-[var(--color-ink)] truncate max-w-[40ch]">{post.description}</Td>
                <Td className="text-sm text-[var(--color-ink)]/70 truncate max-w-[20ch]">{post.theme?.name || "—"}</Td>
                <Td align="center" className="text-sm text-[var(--color-ink)]/70">{post.county || "—"}</Td>
                <Td align="center">
                  <Badge variant={statusBadgeVariant(post.status)} size="sm">{post.status}</Badge>
                </Td>
                <Td align="center" className="font-mono tabular-nums text-[var(--color-pin)]">{fmtDate(post.created_at)}</Td>
                <Td align="center" className="font-mono tabular-nums text-[var(--color-pin)]">{fmtDate(post.expires_at)}</Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
      )}

      {/* Filters */}
      <section className="mt-6 grid gap-3 border border-[var(--color-border)] p-4 sm:grid-cols-4">
        <Select
          label="Status"
          id="filter-status"
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          options={[
            { value: "open", label: "Open" },
            { value: "answered", label: "Answered" },
            { value: "closed", label: "Closed" },
            { value: "expired", label: "Expired" },
          ]}
        />
        <Input
          label="County"
          id="filter-county"
          value={filters.county}
          onChange={(e) => setFilters({ ...filters, county: e.target.value })}
          placeholder="e.g. Kisumu"
        />
        <Select
          label="Theme"
          id="filter-theme"
          value={filters.themeId}
          onChange={(e) => setFilters({ ...filters, themeId: e.target.value })}
          disabled={categoriesLoading || !!categoriesError || themes.length === 0}
          error={categoriesError ? `Could not load categories: ${categoriesError}` : undefined}
          options={[
            { value: "", label: categoriesLoading ? "Loading themes..." : categoriesError ? "Themes unavailable" : themes.length ? "All themes" : "No active themes" },
            ...themes.map((theme) => ({ value: theme.id, label: theme.name })),
          ]}
        />
        <Input
          label="Keyword"
          id="filter-keyword"
          value={filters.keyword}
          onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
          placeholder="Search description, purpose..."
        />
      </section>

      {/* New post form */}
      {showNewPost && (
        <section className="mt-6 border border-[var(--color-border)] rounded-xl p-5 sm:p-6 bg-[var(--color-surface)]">
          <NewPostForm
            themes={themes}
            categoriesLoading={categoriesLoading}
            categoriesError={categoriesError}
            newPost={newPost}
            onChange={(field, value) => setNewPost((prev) => ({ ...prev, [field]: value }))}
            onSubmit={handleCreatePost}
            onCancel={() => setShowNewPost(false)}
          />
        </section>
      )}
    </section>
  );

  const header = (
    <section className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-[var(--color-border)] pb-4 sm:pb-6 mb-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Data requests</h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--color-ink)]/70 text-pretty">Post your data needs or browse what others are looking for. Providers can respond with existing datasets or offer to create new data.</p>
      </div>
      <Button variant="primary" onClick={() => setShowNewPost(true)}>Post a data need</Button>
    </section>
  );

  void embedded; // shell is provided by the route/layout, not by this content component

  return (
    <>
      {header}
      {error && <p role="alert" className="rounded-md border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}
      {statusMessage && <p role="status" className="rounded-md border border-[var(--color-pin)]/40 bg-[var(--color-pin)]/10 px-3 py-2 text-sm text-[var(--color-ink)]">{statusMessage}</p>}
      {ackRecord && <AckStatus record={ackRecord} onDismiss={() => { clearAck("data-wanted"); setAckRecord(null); }} />}
      {activePostView}
    </>
  );
}
