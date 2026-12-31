import { getDatasetFormat, type DatasetFormat } from "@/features/datasets/catalogue";

export const MAX_DATASET_BYTES = 50 * 1024 * 1024;
export const MAX_PROOF_BYTES = 10 * 1024 * 1024;
export const MAX_COVER_BYTES = 5 * 1024 * 1024;

const proofExtensions = [".pdf", ".jpg", ".jpeg", ".png"];
const proofContentTypes = ["application/pdf", "image/jpeg", "image/png", "application/octet-stream"];
const coverExtensions = [".jpg", ".jpeg", ".png", ".gif", ".webp"];
const coverContentTypes = ["image/jpeg", "image/png", "image/gif", "image/webp", "application/octet-stream"];

type FileKind = "dataset" | "proof" | "cover";
type DatasetUploadPath = "single" | "bulk";

export type UploadValidationOptions = {
  kind: FileKind;
  format?: DatasetFormat;
  maxBytes?: number;
  userId: string;
  storagePath: string;
  uploadPath?: DatasetUploadPath;
};

export type UploadValidationResult =
  | { ok: true }
  | { ok: false; reason: string };

export function resolveBulkDatasetFormat(sharedFormat: unknown, overrideFormat: unknown): unknown {
  return typeof overrideFormat === "string" && overrideFormat.trim()
    ? overrideFormat
    : sharedFormat;
}

function extensionOf(fileName: string): string | null {
  const parts = fileName.toLowerCase().split(".");
  return parts.length > 1 ? `.${parts.pop()}` : null;
}

const blockedExecutableExtensions = new Set([
  ".ade", ".adp", ".apk", ".app", ".application", ".asp", ".aspx", ".bat", ".bash",
  ".bin", ".cab", ".cgi", ".cmd", ".com", ".cpl", ".cjs", ".dll", ".dmg", ".exe",
  ".fish", ".gadget", ".hta", ".inf", ".ins", ".isp", ".jar", ".js", ".jse",
  ".jsp", ".jspx", ".lua", ".mjs", ".msi", ".msp", ".mst", ".php", ".php3", ".php4",
  ".php5", ".phar", ".pif", ".pkg", ".pl", ".ps1", ".ps1xml", ".ps2", ".ps2xml",
  ".psc1", ".psc2", ".psd1", ".psm1", ".py", ".pyc", ".pyo", ".r", ".rb", ".reg",
  ".rpm", ".scr", ".sh", ".so", ".sys", ".tcl", ".vb", ".vbe", ".vbs", ".ws",
  ".wsc", ".wsf", ".wsh", ".zsh",
]);

function contentTypeMatches(contentType: string, allowed: readonly string[]): boolean {
  const normalized = (contentType || "application/octet-stream").split(";")[0].trim().toLowerCase();
  return allowed.some((type) => type.toLowerCase() === normalized);
}

function sizeLimitMessage(sizeLimit: number, kind: FileKind, uploadPath?: DatasetUploadPath): string {
  const megabytes = Math.ceil(sizeLimit / (1024 * 1024));
  if (kind === "dataset" && uploadPath === "bulk") {
    return `File exceeds the ${megabytes} MB per-file limit for bulk uploads.`;
  }
  if (kind === "dataset") {
    return `File exceeds the ${megabytes} MB limit for a single dataset upload.`;
  }
  return `File exceeds the ${megabytes} MB ${kind} file limit.`;
}

export function validateUploadedFile(file: File, options: UploadValidationOptions): UploadValidationResult {
  const { kind, format, maxBytes, userId, storagePath, uploadPath } = options;

  if (!storagePath.startsWith(`${userId}/`)) {
    return { ok: false, reason: "Storage path must start with the user id." };
  }

  const extension = extensionOf(file.name);
  if (extension && blockedExecutableExtensions.has(extension)) {
    return { ok: false, reason: `Executable or script files are not allowed (${extension}).` };
  }
  const sizeLimit = maxBytes ?? (kind === "proof" ? MAX_PROOF_BYTES : kind === "cover" ? MAX_COVER_BYTES : MAX_DATASET_BYTES);

  if (file.size === 0) return { ok: false, reason: "Empty file." };
  if (file.size > sizeLimit) return { ok: false, reason: sizeLimitMessage(sizeLimit, kind, uploadPath) };

  if (kind === "proof") {
    if (!extension || !proofExtensions.includes(extension)) {
      return { ok: false, reason: `Unsupported proof document extension ${extension ?? "none"} (expected: ${proofExtensions.join(", ")}).` };
    }
    if (!contentTypeMatches(file.type, proofContentTypes)) {
      return { ok: false, reason: `Content type ${file.type || "missing"} does not match proof document extension ${extension}.` };
    }
    return { ok: true };
  }

  if (kind === "cover") {
    if (!extension || !coverExtensions.includes(extension)) {
      return { ok: false, reason: `Unsupported cover image extension ${extension ?? "none"} (expected: ${coverExtensions.join(", ")}).` };
    }
    if (!contentTypeMatches(file.type, coverContentTypes)) {
      return { ok: false, reason: `Content type ${file.type || "missing"} does not match cover image extension ${extension}.` };
    }
    return { ok: true };
  }

  // dataset
  if (!format) return { ok: false, reason: "Format is required." };
  const rule = getDatasetFormat(format);
  if (!rule) return { ok: false, reason: `Unknown format: ${format}` };
  if (!extension || !rule.extensions.includes(extension)) {
    return { ok: false, reason: `File extension ${extension ?? "none"} does not match ${format} (expected: ${rule.extensions.join(", ")}).` };
  }
  if (!contentTypeMatches(file.type, rule.contentTypes)) {
    return { ok: false, reason: `Content type ${file.type || "missing"} does not match extension ${extension} for ${format}.` };
  }
  return { ok: true };
}
