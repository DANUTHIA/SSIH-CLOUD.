"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../app/lib/supabase";
import { Card, CardHeader, CardMeta, CardMetaItem, CardActions, Button, Input, Select, Badge, Tag } from "../../../components/ui";

type Category = {
  id: string;
  name: string;
  parent_id: string | null;
  retired: boolean;
  sort_order: number;
  dataset_count: number;
  sub_theme_count: number;
  status?: "approved" | "pending";
  created_by?: string;
  children?: CategoryTree[];
};

type CategoryTree = Category & { children: CategoryTree[] };

type CategoryLoadResult = {
  approved: Category[];
  pending: Category[];
};

async function loadCategories(): Promise<CategoryLoadResult> {
  if (!supabase) throw new Error("Supabase not configured");
  // Approved categories from view (includes counts, excludes retired)
  const { data: approved, error: approvedError } = await supabase
    .from("dataset_categories_with_counts")
    .select("*")
    .order("sort_order");
  if (approvedError) throw new Error(approvedError.message);
  // Pending categories from table directly (not in view)
  const { data: pending, error: pendingError } = await supabase
    .from("dataset_categories")
    .select("id, name, parent_id, retired, sort_order, status, created_by")
    .eq("status", "pending")
    .order("sort_order");
  if (pendingError) throw new Error(pendingError.message);
  return { approved: approved ?? [], pending: (pending ?? []).map((c) => ({ ...c, dataset_count: 0, sub_theme_count: 0 })) };
}

async function createCategory(name: string, parentId: string | null, sortOrder: number) {
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("dataset_categories")
    .insert({ name, parent_id: parentId, sort_order: sortOrder })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

async function updateCategory(id: string, updates: { name?: string; retired?: boolean; sort_order?: number }) {
  if (!supabase) throw new Error("Supabase not configured");
  const { error } = await supabase.from("dataset_categories").update(updates).eq("id", id);
  if (error) throw new Error(error.message);
}

async function deleteCategory(id: string) {
  if (!supabase) throw new Error("Supabase not configured");
  const { error } = await supabase.from("dataset_categories").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

async function approveCategory(id: string) {
  if (!supabase) throw new Error("Supabase not configured");
  const { error } = await supabase.from("dataset_categories").update({ status: "approved" }).eq("id", id);
  if (error) throw new Error(error.message);
}

async function mergeCategory(pendingId: string, targetId: string) {
  if (!supabase) throw new Error("Supabase not configured");
  // Reassign datasets from pending to target
  const { error: reassignError } = await supabase
    .from("platform_datasets")
    .update({ theme_id: targetId })
    .eq("theme_id", pendingId);
  if (reassignError) throw new Error(reassignError.message);
  // Delete the pending category
  const { error: deleteError } = await supabase.from("dataset_categories").delete().eq("id", pendingId);
  if (deleteError) throw new Error(deleteError.message);
}

function buildTree(categories: Category[], parentId: string | null = null): CategoryTree[] {
  return categories
    .filter((c) => c.parent_id === parentId)
    .map((c) => ({
      ...c,
      children: buildTree(categories, c.id),
    }));
}

export default function AdminCategories() {
  const queryClient = useQueryClient();
  const { data: categoriesData, isLoading, error } = useQuery({ queryKey: ["admin", "categories"], queryFn: loadCategories });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryParent, setNewCategoryParent] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [mergeTargetId, setMergeTargetId] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: ({ name, parentId, sortOrder }: { name: string; parentId: string | null; sortOrder: number }) => createCategory(name, parentId, sortOrder),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
      setNewCategoryName("");
      setNewCategoryParent(null);
      setSuccessMessage("Category created");
      setTimeout(() => setSuccessMessage(""), 3000);
    },
    onError: (err: Error) => setErrorMessage(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, updates }: { id: string; updates: { name?: string; retired?: boolean; sort_order?: number } }) => updateCategory(id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
      setEditingId(null);
      setSuccessMessage("Category updated");
      setTimeout(() => setSuccessMessage(""), 3000);
    },
    onError: (err: Error) => setErrorMessage(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
      setSuccessMessage("Category deleted");
      setTimeout(() => setSuccessMessage(""), 3000);
    },
    onError: (err: Error) => setErrorMessage(err.message),
  });

  const approveMutation = useMutation({
    mutationFn: approveCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
      setSuccessMessage("Category approved");
      setTimeout(() => setSuccessMessage(""), 3000);
    },
    onError: (err: Error) => setErrorMessage(err.message),
  });

  const mergeMutation = useMutation({
    mutationFn: ({ pendingId, targetId }: { pendingId: string; targetId: string }) => mergeCategory(pendingId, targetId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "categories"] });
      setSuccessMessage("Category merged");
      setTimeout(() => setSuccessMessage(""), 3000);
    },
    onError: (err: Error) => setErrorMessage(err.message),
  });

  const approvedCategories = categoriesData?.approved ?? [];
  const pendingCategories = categoriesData?.pending ?? [];
  // Tag pending with their counts (likely 0)
  const pendingWithCounts = pendingCategories.map((c) => ({ ...c, dataset_count: 0, sub_theme_count: 0 }));
  // Non-pending (approved or legacy without status) for theme tree
  const themeCategories = approvedCategories.filter((c) => c.parent_id === null);
  const subThemeCategories = approvedCategories.filter((c) => c.parent_id !== null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    const parentId = newCategoryParent || null;
    const sortOrder = parentId
      ? subThemeCategories.filter((c) => c.parent_id === parentId).length + 1
      : themeCategories.length + 1;
    createMutation.mutate({ name: newCategoryName.trim(), parentId, sortOrder });
  };

  const handleUpdate = (id: string, name: string) => {
    updateMutation.mutate({ id, updates: { name } });
  };

  const handleRetire = (id: string, retired: boolean, datasetCount: number) => {
    if (retired && datasetCount > 0) {
      if (!window.confirm(`This category has ${datasetCount} datasets. Retiring requires reassignment. Proceed?`)) return;
    }
    updateMutation.mutate({ id, updates: { retired } });
  };

  const handleDelete = (id: string, datasetCount: number) => {
    if (datasetCount > 0) {
      setErrorMessage("Cannot delete category with datasets. Retire it first.");
      return;
    }
    if (!window.confirm("Delete this category permanently?")) return;
    deleteMutation.mutate(id);
  };

  if (isLoading) return <div className="p-6 text-sm text-[var(--color-ink)]/50">Loading categories…</div>;
  if (error) return <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-4 text-sm text-[var(--color-danger)]">{error.message}</p>;

  return (
    <div className="space-y-6">
      <section aria-labelledby="categories-heading">
        <p id="categories-heading" className="sr-only">Category / Theme Management</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] text-balance">Category / Theme Management</h1>
        <p className="mt-2 text-sm text-[var(--color-ink)]/70 text-pretty">Manage the theme tree. Level 1 = Themes, Level 2 = Sub-themes. Retire categories with datasets only after reassignment.</p>
      </section>

      {errorMessage && <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger)]">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded-md border border-[var(--color-success)]/40 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-ink)]">{successMessage}</p>}

      {pendingCategories.length > 0 && (
        <section className="space-y-3" aria-labelledby="pending-heading">
          <h3 id="pending-heading" className="text-sm font-bold text-[var(--color-ink)]">Pending proposals ({pendingCategories.length})</h3>
          <Card className="bg-[var(--color-surface)]">
            <div className="space-y-2 p-4">
              {pendingCategories.map((cat) => (
                <div key={cat.id} className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-md border border-[var(--color-warning)]/30 bg-[var(--color-warning-bg)]">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="font-medium text-[var(--color-ink)] truncate">{cat.name}</span>
                    <Badge variant="warning" size="sm">Pending</Badge>
                    {cat.parent_id && (
                      <span className="text-xs text-[var(--color-ink)]/60">
                        Sub-theme of: {approvedCategories.find((p) => p.id === cat.parent_id)?.name ?? "Unknown"}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="success"
                      size="sm"
                      onClick={() => approveMutation.mutate(cat.id)}
                      disabled={approveMutation.isPending}
                      className="min-h-[44px] h-10"
                    >
                      Approve
                    </Button>
                    <Select
                      label="Merge into"
                      id={`merge-select-${cat.id}`}
                      value={mergeTargetId ?? ""}
                      onChange={(e) => setMergeTargetId(e.target.value || null)}
                      options={[
                        { value: "", label: "Merge into…" },
                        ...themeCategories.map((t) => ({ value: t.id, label: t.name })),
                      ]}
                      aria-label={`Merge ${cat.name} into existing theme`}
                    />
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => mergeTargetId && mergeMutation.mutate({ pendingId: cat.id, targetId: mergeTargetId })}
                      disabled={mergeMutation.isPending || !mergeTargetId}
                      className="min-h-[44px] h-10"
                    >
                      Merge
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </section>
      )}

      <Card className="bg-[var(--color-surface)]">
        <CardHeader title="Add new category" />
        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
          <Input
            label="Name"
            id="new-category-name"
            required
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="e.g. Roads & Transport"
          />
          <Select
            label="Parent theme (leave empty for Level 1 theme)"
            id="new-category-parent"
            value={newCategoryParent ?? ""}
            onChange={(e) => setNewCategoryParent(e.target.value || null)}
            options={[{ value: "", label: "— Level 1 Theme —" }, ...themeCategories.map((t) => ({ value: t.id, label: t.name }))]}
          />
          <CardActions>
            <Button variant="primary" type="submit" className="min-h-[44px] h-10">Add category</Button>
          </CardActions>
        </form>
      </Card>

      <section className="space-y-4">
        <h3 className="text-sm font-bold text-[var(--color-ink)]">Theme tree</h3>
        {themeCategories.length === 0 && <p className="text-sm text-[var(--color-ink)]/60">No themes yet. Add your first theme above.</p>}
        {themeCategories.map((theme) => (
          <Card key={theme.id} className="bg-[var(--color-cream)]">
            <CategoryNode
              category={theme}
              isTheme={true}
              onEdit={setEditingId}
              onUpdate={handleUpdate}
              onRetire={handleRetire}
              onDelete={handleDelete}
              editingId={editingId}
              editName={editName}
              setEditName={setEditName}
              allCategories={approvedCategories}
            />
          </Card>
        ))}
      </section>
    </div>
  );
}

function CategoryNode({ category, isTheme, onEdit, onUpdate, onRetire, onDelete, editingId, editName, setEditName, allCategories }: {
  category: Category;
  isTheme: boolean;
  onEdit: (id: string | null) => void;
  onUpdate: (id: string, name: string) => void;
  onRetire: (id: string, retired: boolean, datasetCount: number) => void;
  onDelete: (id: string, datasetCount: number) => void;
  editingId: string | null;
  editName: string;
  setEditName: (name: string) => void;
  allCategories: Category[];
}) {
  const children = category.children ?? [];
  const isEditing = editingId === category.id;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        {isEditing ? (
          <>
            <Input
              id={`edit-name-${category.id}`}
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="flex-1 min-w-[200px]"
              label=""
            />
            <CardActions>
              <Button variant="primary" size="sm" onClick={() => onUpdate(category.id, editName.trim())} className="min-h-[44px] h-10">Save</Button>
              <Button variant="ghost" size="sm" onClick={() => onEdit(null)} className="min-h-[44px] h-10">Cancel</Button>
            </CardActions>
          </>
        ) : (
          <>
            <span className={`font-semibold ${isTheme ? "text-[var(--color-ink)]" : "text-[var(--color-ink)]/70"}`}>{category.name}</span>
            <Badge variant="info" size="sm">{category.dataset_count} datasets</Badge>
            {category.sub_theme_count > 0 && <Badge variant="info" size="sm">{category.sub_theme_count} sub-themes</Badge>}
            {category.retired && <Badge variant="warning" size="sm">Retired</Badge>}
            <CardActions className="gap-1">
              <Button variant="ghost" size="sm" onClick={() => onEdit(category.id)} className="min-h-[44px] h-10">Rename</Button>
              <Button variant={category.retired ? "success" : "warning"} size="sm" onClick={() => onRetire(category.id, !category.retired, category.dataset_count)} className="min-h-[44px] h-10">
                {category.retired ? "Un-retire" : "Retire"}
              </Button>
              <Button variant="danger" size="sm" onClick={() => onDelete(category.id, category.dataset_count)} className="min-h-[44px] h-10">Delete</Button>
            </CardActions>
          </>
        )}
      </div>
      {children.length > 0 && (
        <div className="ml-6 border-l-2 border-[var(--color-pin)]/20 pl-4 space-y-2">
          {children.map((child) => (
            <CategoryNode key={child.id} category={child} isTheme={false} onEdit={onEdit} onUpdate={onUpdate} onRetire={onRetire} onDelete={onDelete} editingId={editingId} editName={editName} setEditName={setEditName} allCategories={allCategories} />
          ))}
        </div>
      )}
      {!isTheme && children.length === 0 && (
        <Button variant="ghost" size="sm" onClick={() => onEdit(category.id)} className="min-h-[44px] h-10">Add sub-theme</Button>
      )}
    </div>
  );
}