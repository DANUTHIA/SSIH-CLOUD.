"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { themes } from "../../features/datasets/catalogue";

type NewPostFormProps = {
  themes: typeof themes;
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

const fieldClass = "mt-1 h-10 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]";

export default function NewPostForm({ themes, newPost, onChange, onSubmit, onCancel }: NewPostFormProps) {
  return (
    <section className="border border-[#dbe3eb] bg-white p-5">
      <h2 className="text-lg font-bold text-[#0b1c30] mb-4">Post a new data need</h2>
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-semibold text-[#334155]">Theme
            <select value={newPost.themeId} onChange={(e) => onChange("themeId", e.target.value)} className={fieldClass}>
              <option value="">Select theme</option>
              {themes.map((theme) => <option key={theme.id} value={theme.id}>{theme.name}</option>)}
            </select>
          </label>
          <label className="text-xs font-semibold text-[#334155]">Sub-theme
            <select value={newPost.subThemeId} onChange={(e) => onChange("subThemeId", e.target.value)} className={fieldClass} disabled={!newPost.themeId}>
              <option value="">Select sub-theme</option>
              {newPost.themeId ? themes.find(t => t.id === newPost.themeId)?.subThemes.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>) : null}
            </select>
          </label>
          <label className="text-xs font-semibold text-[#334155] sm:col-span-2">County / location
            <input value={newPost.county} onChange={(e) => onChange("county", e.target.value)} className={fieldClass} placeholder="e.g. Kisumu County" />
          </label>
          <label className="text-xs font-semibold text-[#334155]">Time period start
            <input type="date" value={newPost.timePeriodStart} onChange={(e) => onChange("timePeriodStart", e.target.value)} className={fieldClass} />
          </label>
          <label className="text-xs font-semibold text-[#334155]">Time period end
            <input type="date" value={newPost.timePeriodEnd} onChange={(e) => onChange("timePeriodEnd", e.target.value)} className={fieldClass} />
          </label>
          <label className="text-xs font-semibold text-[#334155] sm:col-span-2">Preferred formats
            <select multiple value={newPost.preferredFormats} onChange={(e) => {
              const selected = Array.from(e.target.selectedOptions).map(o => o.value);
              onChange("preferredFormats", selected);
            }} className="mt-1 h-24 w-full rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]">
              <option value="GeoTIFF">GeoTIFF</option>
              <option value="PDF">PDF</option>
              <option value="Shapefile">Shapefile</option>
              <option value="GeoJSON">GeoJSON</option>
              <option value="CSV">CSV</option>
              <option value="Excel">Excel</option>
              <option value="KML">KML</option>
              <option value="GeoPackage">GeoPackage</option>
              <option value="IFC">IFC</option>
              <option value="LAS">LAS</option>
              <option value="LAZ">LAZ</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-[#334155] sm:col-span-2">Description
            <textarea required value={newPost.description} onChange={(e) => onChange("description", e.target.value)} className="mt-1 min-h-24 w-full rounded border border-[#cbd5e1] bg-white p-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]" placeholder="What data do you need? Be specific about the area, topic, and any known details." />
          </label>
          <label className="text-xs font-semibold text-[#334155] sm:col-span-2">Purpose
            <textarea required value={newPost.purpose} onChange={(e) => onChange("purpose", e.target.value)} className="mt-1 min-h-20 w-full rounded border border-[#cbd5e1] bg-white p-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]" placeholder="What will you use this data for?" />
          </label>
          <div className="flex gap-2">
            <button type="submit" className="rounded bg-[#006194] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00527c]">Post data need</button>
            <button type="button" onClick={onCancel} className="rounded border border-[#cbd5e1] px-4 py-2 text-xs font-semibold text-[#475569]">Cancel</button>
          </div>
        </div>
      </form>
    </section>
  );
}