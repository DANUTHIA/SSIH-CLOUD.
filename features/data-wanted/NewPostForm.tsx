"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import type { DatasetTheme } from "../datasets/categories";
import { Input, Textarea, Select, Button, Badge } from "../../components/ui";

type NewPostFormProps = {
  themes: DatasetTheme[];
  categoriesLoading: boolean;
  categoriesError: string;
  newPost: {
    themeId: string;
    subThemeId: string;
    description: string;
    county: string;
    purpose: string;
    timePeriodStart: string;
    timePeriodEnd: string;
    preferredFormats: string[];
  };
  onChange: (field: string, value: any) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
};

const formatOptions = [
  { value: "GeoTIFF", label: "GeoTIFF" },
  { value: "PDF", label: "PDF" },
  { value: "Shapefile", label: "Shapefile" },
  { value: "GeoJSON", label: "GeoJSON" },
  { value: "CSV", label: "CSV" },
  { value: "Excel", label: "Excel" },
  { value: "KML", label: "KML" },
  { value: "GeoPackage", label: "GeoPackage" },
  { value: "IFC", label: "IFC" },
  { value: "LAS", label: "LAS" },
  { value: "LAZ", label: "LAZ" },
];

export default function NewPostForm({ themes, categoriesLoading, categoriesError, newPost, onChange, onSubmit, onCancel }: NewPostFormProps) {
  const selectedTheme = themes.find((theme) => theme.id === newPost.themeId);
  const subThemes = selectedTheme?.subThemes ?? [];

  return (
    <section className="border border-[var(--color-border)] rounded-xl p-5 sm:p-6 bg-[var(--color-surface)]">
      <h2 className="text-lg font-bold text-[var(--color-ink)] text-balance mb-4">Post a new data need</h2>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Theme"
            id="new-post-theme"
            value={newPost.themeId}
            onChange={(e) => {
              onChange("themeId", e.target.value);
              onChange("subThemeId", "");
            }}
            disabled={categoriesLoading || !!categoriesError || themes.length === 0}
            error={categoriesError ? `Could not load categories: ${categoriesError}` : undefined}
            options={[{ value: "", label: categoriesLoading ? "Loading themes..." : categoriesError ? "Themes unavailable" : themes.length ? "Select theme" : "No active themes" }, ...themes.map((theme) => ({ value: theme.id, label: theme.name }))]}
          />
          <Select
            label="Sub-theme"
            id="new-post-sub-theme"
            value={newPost.subThemeId}
            onChange={(e) => onChange("subThemeId", e.target.value)}
            disabled={!newPost.themeId || categoriesLoading || !!categoriesError || subThemes.length === 0}
            error={categoriesError ? `Could not load categories: ${categoriesError}` : undefined}
            options={[{ value: "", label: !newPost.themeId ? "Select a theme first" : categoriesLoading ? "Loading sub-themes..." : categoriesError ? "Sub-themes unavailable" : subThemes.length ? "Select sub-theme" : "No active sub-themes" }, ...subThemes.map((sub) => ({ value: sub.id, label: sub.name }))]}
          />
          <Input
            label="County / location"
            id="new-post-county"
            value={newPost.county}
            onChange={(e) => onChange("county", e.target.value)}
            placeholder="e.g. Kisumu County"
            className="sm:col-span-2"
          />
          <Input
            label="Time period start"
            id="new-post-time-start"
            type="date"
            value={newPost.timePeriodStart}
            onChange={(e) => onChange("timePeriodStart", e.target.value)}
          />
          <Input
            label="Time period end"
            id="new-post-time-end"
            type="date"
            value={newPost.timePeriodEnd}
            onChange={(e) => onChange("timePeriodEnd", e.target.value)}
          />
          <label htmlFor="new-post-formats" className="block text-xs font-semibold text-[var(--color-ink)]/70 sm:col-span-2">
            Preferred formats
            <select
              id="new-post-formats"
              multiple
              value={newPost.preferredFormats}
              onChange={(e) => {
                const selected = Array.from(e.target.selectedOptions).map((o) => o.value);
                onChange("preferredFormats", selected);
              }}
              className="mt-1.5 h-24 w-full rounded-lg border border-[var(--color-pin)]/30 bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/20"
            >
              {formatOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-[var(--color-ink)]/50">Hold Ctrl/Cmd to select multiple</span>
          </label>
          <Textarea
            label="Description"
            id="new-post-description"
            required
            value={newPost.description}
            onChange={(e) => onChange("description", e.target.value)}
            placeholder="What data do you need? Be specific about the area, topic, and any known details."
            className="sm:col-span-2"
          />
          <Textarea
            label="Purpose"
            id="new-post-purpose"
            required
            value={newPost.purpose}
            onChange={(e) => onChange("purpose", e.target.value)}
            placeholder="What will you use this data for?"
            className="sm:col-span-2"
          />
          <div className="flex gap-2">
            <Button type="submit" variant="primary">Post data need</Button>
            <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
          </div>
        </div>
      </form>
    </section>
  );
}