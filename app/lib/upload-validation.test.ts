import { describe, expect, it } from "vitest";
import { resolveBulkDatasetFormat, validateUploadedFile } from "./upload-validation";
import type { DatasetFormat } from "@/features/datasets/catalogue";

function validate(file: File, format: DatasetFormat, uploadPath?: "single" | "bulk", maxBytes?: number) {
  return validateUploadedFile(file, {
    kind: "dataset",
    format,
    uploadPath,
    maxBytes,
    userId: "owner-id",
    storagePath: `owner-id/${file.name}`,
  });
}

describe("dataset upload validation", () => {
  it("uses a non-empty bulk override and falls back to the shared format", () => {
    expect(resolveBulkDatasetFormat("DWG", "STEP")).toBe("STEP");
    expect(resolveBulkDatasetFormat("DWG", "")).toBe("DWG");
    expect(resolveBulkDatasetFormat("DWG", null)).toBe("DWG");
  });

  it("accepts a matching extension and MIME type for a newly supported format", () => {
    const file = new File(["model"], "building.dwg", { type: "image/vnd.dwg" });
    expect(validate(file, "DWG")).toEqual({ ok: true });
  });

  it("rejects a mismatched extension or MIME type", () => {
    const wrongExtension = new File(["data"], "building.txt", { type: "image/vnd.dwg" });
    const wrongMime = new File(["data"], "building.dwg", { type: "text/plain" });
    expect(validate(wrongExtension, "DWG").ok).toBe(false);
    expect(validate(wrongMime, "DWG").ok).toBe(false);
  });

  it("explicitly rejects executable and script extensions", () => {
    const script = new File(["Write-Output blocked"], "payload.ps1", { type: "text/plain" });
    expect(validate(script, "TXT")).toEqual({
      ok: false,
      reason: "Executable or script files are not allowed (.ps1).",
    });
  });

  it("explains the different single and bulk per-file size limits", () => {
    const oversized = new File([new Uint8Array(1024 * 1024 + 1)], "table.csv", { type: "text/csv" });
    const oneMegabyte = 1024 * 1024;
    expect(validate(oversized, "CSV", "single", oneMegabyte)).toEqual({
      ok: false,
      reason: "File exceeds the 1 MB limit for a single dataset upload.",
    });
    expect(validate(oversized, "CSV", "bulk", oneMegabyte)).toEqual({
      ok: false,
      reason: "File exceeds the 1 MB per-file limit for bulk uploads.",
    });
  });
});
