"use client";

import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../../app/lib/supabase";

type Category = {
  id: string;
  name: string;
  parent_id: string | null;
  retired: boolean;
  sort_order: number;
  dataset_count: number;
  sub_theme_count: number;
  children?: CategoryTree[];
};

type CategoryTree = Category & { children: CategoryTree[] };

async function loadCategories(): Promise<Category[]> {
  if (!supabase) throw new Error("Supabase not configured");
  const { data, error } = await supabase
    .from("dataset_categories_with_counts")
    .select("*")
    .order("sort_order");
  if (error) throw new Error(error.message);
  return data ?? [];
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
  const { data: categories, isLoading, error } = useQuery({ queryKey: ["admin", "categories"], queryFn: loadCategories });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryParent, setNewCategoryParent] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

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

  const themeCategories = categories?.filter((c) => c.parent_id === null) ?? [];
  const subThemeCategories = categories?.filter((c) => c.parent_id !== null) ?? [];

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

  if (isLoading) return <p className="p-6 text-sm text-slate-600">Loading categories…</p>;
  if (error) return <p role="alert" className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error.message}</p>;

  return (
    <div className="space-y-5">
      <section>
        <p className="text-xs font-bold uppercase tracking-widest text-sky-800">Administration</p>
        <h2 className="mt-1 text-2xl font-bold">Category / Theme Management</h2>
        <p className="mt-2 text-sm text-slate-600">Manage the theme tree. Level 1 = Themes, Level 2 = Sub-themes. Retire categories with datasets only after reassignment.</p>
      </section>

      {errorMessage && <p role="alert" className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{successMessage}</p>}

      <section className="rounded border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-bold mb-3">Add new category</h3>
        <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold text-slate-700">
            Name
            <input required value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} className="mt-1 h-10 w-full rounded border border-slate-300 bg-white px-3 text-sm" placeholder="e.g. Roads & Transport" />
          </label>
          <label className="text-xs font-semibold text-slate-700">
            Parent theme (leave empty for Level 1 theme)
            <select value={newCategoryParent ?? ""} onChange={(e) => setNewCategoryParent(e.target.value || null)} className="mt-1 h-10 w-full rounded border border-slate-300 bg-white px-3 text-sm">
              <option value="">— Level 1 Theme —</option>
              {themeCategories.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </label>
          <button type="submit" className="h-10 rounded bg-sky-900 px-4 text-sm font-semibold text-white hover:bg-sky-800">Add category</button>
        </form>
      </section>

      <section className="space-y-4">
        <h3 className="text-sm font-bold">Theme tree</h3>
        {themeCategories.length === 0 && <p className="text-sm text-slate-500">No themes yet. Add your first theme above.</p>}
        {themeCategories.map((theme) => (
          <div key={theme.id} className="border border-slate-200 rounded p-4 bg-slate-50">
            <CategoryNode category={theme} isTheme={true} onEdit={setEditingId} onUpdate={handleUpdate} onRetire={handleRetire} onDelete={handleDelete} editingId={editingId} editName={editName} setEditName={setEditName} allCategories={categories ?? []} />
          </div>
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
            <input value={editName} onChange={(e) => setEditName(e.target.value)} className="flex-1 min-w-[200px] h-9 rounded border border-sky-300 bg-white px-3 text-sm focus:border-sky-500 focus:outline-none" />
            <button onClick={() => onUpdate(category.id, editName.trim())} className="h-9 rounded bg-sky-900 px-3 text-xs font-semibold text-white hover:bg-sky-800">Save</button>
            <button onClick={() => onEdit(null)} className="h-9 rounded border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Cancel</button>
          </>
        ) : (
          <>
            <span className={`font-semibold ${isTheme ? "text-slate-900" : "text-slate-700"}`}>{category.name}</span>
            <span className="text-[10px] font-semibold uppercase text-slate-500">{category.dataset_count} datasets</span>
            {category.sub_theme_count > 0 && <span className="text-[10px] font-semibold uppercase text-sky-700">{category.sub_theme_count} sub-themes</span>}
            {category.retired && <span className="text-[10px] font-semibold uppercase text-amber-700 bg-amber-100 px-2 py-0.5 rounded">Retired</span>}
            <button onClick={() => onEdit(category.id)} className="h-8 rounded border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">Rename</button>
            <button onClick={() => onRetire(category.id, !category.retired, category.dataset_count)} className={`h-8 rounded px-3 text-xs font-semibold ${category.retired ? "border-emerald-300 bg-white text-emerald-700 hover:bg-emerald-50" : "border-amber-300 bg-white text-amber-700 hover:bg-amber-50"}`}>{category.retired ? "Un-retire" : "Retire"}</button>
            <button onClick={() => onDelete(category.id, category.dataset_count)} className="h-8 rounded border border-rose-300 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50">Delete</button>
          </>
        )}
      </div>
      {children.length > 0 && (
        <div className="ml-6 border-l-2 border-slate-200 pl-4 space-y-2">
          {children.map((child) => (
            <CategoryNode key={child.id} category={child} isTheme={false} onEdit={onEdit} onUpdate={onUpdate} onRetire={onRetire} onDelete={onDelete} editingId={editingId} editName={editName} setEditName={setEditName} allCategories={allCategories} />
          ))}
        </div>
      )}
      {!isTheme && children.length === 0 && (
        <button onClick={() => onEdit(category.id)} className="text-xs text-sky-700 hover:underline">Add sub-theme</button>
      )}
    </div>
  );
}