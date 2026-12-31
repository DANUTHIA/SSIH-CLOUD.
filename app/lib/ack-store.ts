export type AckKind = "registration" | "data-wanted" | "access-request";

export interface AckRecord {
  kind: AckKind;
  id: string;
  summary: string;
  receivedAt: string;
  whatNext: string[];
  datasetId?: string;
  expiresAt?: string;
}

const STORAGE_KEYS: Record<AckKind, string> = {
  registration: "ssih_ack_registration",
  "data-wanted": "ssih_ack_data_wanted",
  "access-request": "ssih_ack_access_request",
};

function isRecord(value: unknown): value is AckRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Partial<AckRecord>;
  return (
    typeof record.id === "string" &&
    typeof record.kind === "string" &&
    typeof record.summary === "string" &&
    typeof record.receivedAt === "string" &&
    Array.isArray(record.whatNext)
  );
}

export function saveAck(record: AckRecord): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEYS[record.kind], JSON.stringify(record));
  } catch {
  }
}

export function loadAck(kind: AckKind): AckRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS[kind]);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as unknown;
    if (!isRecord(parsed) || parsed.kind !== kind) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearAck(kind: AckKind): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEYS[kind]);
  } catch {
  }
}