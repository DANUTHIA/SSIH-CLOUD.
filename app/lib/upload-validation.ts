import type { DatasetFormat } from "@/features/datasets/catalogue";

export const MAX_DATASET_BYTES = 50 * 1024 * 1024;
export const MAX_PROOF_BYTES = 10 * 1024 * 1024;
export const MAX_COVER_BYTES = 5 * 1024 * 1024;

type ExtensionRule = { extensions: string[]; contentTypes: string[] };

const spatialFormatRules: Record<DatasetFormat, ExtensionRule> = {
  GeoTIFF: { extensions: [".tif", ".tiff"], contentTypes: ["image/tiff"] },
  PDF: { extensions: [".pdf"], contentTypes: ["application/pdf"] },
  Shapefile: { extensions: [".zip"], contentTypes: ["application/zip", "application/x-zip-compressed"] },
  GeoJSON: { extensions: [".geojson", ".json"], contentTypes: ["application/geo+json", "application/json"] },
  CSV: { extensions: [".csv"], contentTypes: ["text/csv"] },
  Excel: { extensions: [".xlsx", ".xls"], contentTypes: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.ms-excel"] },
  KML: { extensions: [".kml"], contentTypes: ["application/vnd.google-earth.kml+xml", "application/xml", "text/xml"] },
  GeoPackage: { extensions: [".gpkg"], contentTypes: ["application/geopackage+sqlite3", "application/octet-stream"] },
  ZIP: { extensions: [".zip"], contentTypes: ["application/zip", "application/x-zip-compressed"] },
  IFC: { extensions: [".ifc"], contentTypes: ["model/ifc", "application/octet-stream"] },
  LAS: { extensions: [".las"], contentTypes: ["application/octet-stream", "application/las+zip"] },
  LAZ: { extensions: [".laz"], contentTypes: ["application/octet-stream", "application/las+zip"] },
};

const proofExtensions = [".pdf", ".jpg", ".jpeg", ".png"];
const proofContentTypes = ["application/pdf", "image/jpeg", "image/png"];
const coverContentTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];

type FileKind = "dataset" | "proof" | "cover";

export type UploadValidationOptions = {
  kind: FileKind;
  format?: DatasetFormat;
  maxBytes?: number;
  userId: string;
  storagePath: string;
};

export type UploadValidationResult =
  | { ok: true }
  | { ok: false; reason: string };

function extensionOf(fileName: string): string | null {
  const parts = fileName.toLowerCase().split(".");
  return parts.length > 1 ? `.${parts.pop()}` : null;
}

function contentTypeMatches(extension: string | null, contentType: string, allowed: string[]): boolean {
  if (!extension) return false;
  const normalized = (contentType || "").split(";")[0].trim().toLowerCase();
  return allowed.some((type) => type.toLowerCase() === normalized);
}

export function validateUploadedFile(file: File, options: UploadValidationOptions): UploadValidationResult {
  const { kind, format, maxBytes, userId, storagePath } = options;

  if (!storagePath.startsWith(`${userId}/`)) {
    return { ok: false, reason: "Storage path must start with the user id." };
  }

  const extension = extensionOf(file.name);
  const sizeLimit = maxBytes ?? (kind === "proof" ? MAX_PROOF_BYTES : kind === "cover" ? MAX_COVER_BYTES : MAX_DATASET_BYTES);

  if (file.size === 0) return { ok: false, reason: "Empty file." };
  if (file.size > sizeLimit) return { ok: false, reason: `File exceeds ${Math.floor(sizeLimit / 1024 / 1024)} MB limit.` };

  if (kind === "proof") {
    if (!extension || !proofExtensions.includes(extension)) {
      return { ok: false, reason: `Unsupported proof document extension ${extension ?? "none"} (expected: ${proofExtensions.join(", ")}).` };
    }
    if (!contentTypeMatches(extension, file.type, proofContentTypes)) {
      return { ok: false, reason: `Content type ${file.type || "missing"} does not match proof document extension ${extension}.` };
    }
    return { ok: true };
  }

  if (kind === "cover") {
    if (!extension || !proofExtensions.includes(extension)) {
      return { ok: false, reason: `Unsupported cover image extension ${extension ?? "none"} (expected: ${proofExtensions.join(", ")}).` };
    }
    if (!contentTypeMatches(extension, file.type, coverContentTypes)) {
      return { ok: false, reason: `Content type ${file.type || "missing"} does not match cover image extension ${extension}.` };
    }
    return { ok: true };
  }

  // dataset
  if (!format) return { ok: false, reason: "Format is required." };
  const rule = spatialFormatRules[format];
  if (!rule) return { ok: false, reason: `Unknown format: ${format}` };
  if (!extension || !rule.extensions.includes(extension)) {
    return { ok: false, reason: `File extension ${extension ?? "none"} does not match ${format} (expected: ${rule.extensions.join(", ")}).` };
  }
  if (!contentTypeMatches(extension, file.type, rule.contentTypes)) {
    return { ok: false, reason: `Content type ${file.type || "missing"} does not match extension ${extension} for ${format}.` };
  }
  return { ok: true };
}
