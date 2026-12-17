import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { supabase } from "@/app/lib/supabase";
import DatasetPreview from "./DatasetPreview";

describe("dataset preview tiers", () => {
  beforeEach(() => {
    if (!supabase) throw new Error("Supabase test mock is unavailable");
    const storageBucket = supabase.storage.from("dataset-previews");
    vi.mocked(storageBucket.createSignedUrl).mockResolvedValue({
      data: { signedUrl: "https://example.test/pdf-thumbnail.png" },
      error: null,
    });
    vi.mocked(supabase.storage.from).mockReturnValue(storageBucket);
  });

  it("does not present legacy placeholder assets as previews for download-only formats", () => {
    render(
      <DatasetPreview
        datasetId="dataset-id"
        previewAssets={{ thumbnail: "legacy-placeholder.png", preview: "legacy-preview.geojson" }}
        previewStatus="ready"
        format="DWG"
      />,
    );

    expect(screen.getByText("Download-only format")).toBeInTheDocument();
    expect(screen.queryByText("Preview available")).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("displays an existing PDF thumbnail asset without requiring preview metadata", async () => {
    render(
      <DatasetPreview
        datasetId="dataset-id"
        previewAssets={{ pdf_thumbnail: "owner-id/dataset-id/thumbnail.png" }}
        previewStatus="ready"
        format="PDF"
      />,
    );

    const thumbnail = await screen.findByRole("img", { name: "Preview of PDF dataset" });
    await waitFor(() => expect(thumbnail).toHaveAttribute("src", "https://example.test/pdf-thumbnail.png"));
    expect(screen.getByText("Preview available")).toBeInTheDocument();
    expect(screen.queryByText("Preview not available")).not.toBeInTheDocument();
  });
});
