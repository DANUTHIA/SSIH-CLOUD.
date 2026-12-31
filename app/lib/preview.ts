export type PreviewPortal = "student" | "researcher" | "professional" | "organization";

export type PreviewState = {
  portal: PreviewPortal;
  organizationId?: string | null;
  organizationName?: string | null;
};

const PREVIEW_COOKIE = "ssih_preview";

export function readPreviewState(): PreviewState | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${PREVIEW_COOKIE}=([^;]*)`));
  if (!match) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(match[1])) as Partial<PreviewState>;
    if (!parsed || typeof parsed.portal !== "string") return null;
    return {
      portal: parsed.portal as PreviewPortal,
      organizationId: parsed.organizationId ?? null,
      organizationName: parsed.organizationName ?? null,
    };
  } catch {
    return null;
  }
}

export function writePreviewState(state: PreviewState) {
  if (typeof document === "undefined") return;
  document.cookie = `${PREVIEW_COOKIE}=${encodeURIComponent(JSON.stringify(state))}; path=/; max-age=43200; samesite=lax`;
}

export function clearPreviewState() {
  if (typeof document === "undefined") return;
  document.cookie = `${PREVIEW_COOKIE}=; path=/; max-age=0; samesite=lax`;
}
