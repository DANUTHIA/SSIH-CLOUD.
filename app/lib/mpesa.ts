
const MPESA_CONFIG = {
  consumerKey: process.env.MPESA_CONSUMER_KEY!,
  consumerSecret: process.env.MPESA_CONSUMER_SECRET!,
  shortCode: process.env.MPESA_SHORT_CODE!,
  passKey: process.env.MPESA_PASS_KEY!,
};

export const MPESA_BASE_URL =
  (process.env.MPESA_ENVIRONMENT || "sandbox") === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";

export const MPESA_SHORT_CODE = MPESA_CONFIG.shortCode;

export function getMpesaCallbackUrl(): string {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (!appUrl) {
    throw new Error("STK push failed: NEXT_PUBLIC_APP_URL is not configured.");
  }
  let parsed: URL;
  try {
    parsed = new URL(appUrl);
  } catch {
    throw new Error("STK push failed: NEXT_PUBLIC_APP_URL is not a valid URL.");
  }
  if (
    parsed.protocol !== "https:"
    || parsed.hostname === "localhost"
    || parsed.hostname === "127.0.0.1"
  ) {
    throw new Error("STK push failed: NEXT_PUBLIC_APP_URL must be a public HTTPS URL.");
  }
  return `${parsed.origin}/api/payments/callback`;
}

export type MpesaErrorKind = "auth" | "network" | "api";

export class MpesaError extends Error {
  kind: MpesaErrorKind;
  status: number | null;
  constructor(message: string, kind: MpesaErrorKind, status: number | null = null) {
    super(message);
    this.name = "MpesaError";
    this.kind = kind;
    this.status = status;
  }
}

type CachedToken = { token: string; expiresAt: number };
let cachedToken: CachedToken | null = null;
let inFlightToken: Promise<string> | null = null;

async function fetchMpesaAccessToken(): Promise<string> {
  const auth = Buffer.from(
    `${MPESA_CONFIG.consumerKey}:${MPESA_CONFIG.consumerSecret}`,
  ).toString("base64");
  let response: Response;
  try {
    response = await fetch(`${MPESA_BASE_URL}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${auth}` },
    });
  } catch {
    throw new MpesaError("M-Pesa access token request failed: network error", "network");
  }

  if (!response.ok) {
    const safeDetail = await readSafeErrorDetail(response);
    console.error(`M-Pesa access token failed: ${response.status}${safeDetail ? ` (${safeDetail})` : ""}`);
    throw new MpesaError(`M-Pesa access token failed: ${response.status}`, "auth", response.status);
  }

  const data = (await response.json()) as { access_token?: string; expires_in?: string | number };
  if (!data.access_token) {
    throw new MpesaError("M-Pesa access token missing from response", "auth", response.status);
  }

  const ttlSeconds = Number(data.expires_in);
  const ttlMs = Number.isFinite(ttlSeconds) && ttlSeconds > 0 ? ttlSeconds * 1000 : 55 * 60 * 1000;
  cachedToken = { token: data.access_token, expiresAt: Date.now() + Math.max(ttlMs - 60000, 30000) };
  return data.access_token;
}

async function readSafeErrorDetail(response: Response): Promise<string | null> {
  try {
    const text = await response.text();
    if (!text) return null;
    try {
      const parsed = JSON.parse(text) as { errorMessage?: string; error?: string; error_description?: string };
      const raw = parsed.errorMessage ?? parsed.error_description ?? parsed.error;
      if (raw) return String(raw).slice(0, 200);
    } catch {
      // Non-JSON error bodies are not logged verbatim.
    }
    return null;
  } catch {
    return null;
  }
}

export function getMpesaAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return Promise.resolve(cachedToken.token);
  }
  if (!inFlightToken) {
    inFlightToken = fetchMpesaAccessToken().finally(() => {
      inFlightToken = null;
    });
  }
  return inFlightToken;
}

export function generatePassword(timestamp: string): string {
  const str = `${MPESA_CONFIG.shortCode}${MPESA_CONFIG.passKey}${timestamp}`;
  return Buffer.from(str).toString("base64");
}

export function generateNairobiTimestamp(): string {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const value = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${value("year")}${value("month")}${value("day")}${value("hour")}${value("minute")}${value("second")}`;
}

export function normalizePhone(phone: string | null | undefined): string | null {
  const cleaned = (phone ?? "").replace(/\D/g, "");
  if (!cleaned) return null;
  let normalized = cleaned.startsWith("0") ? "254" + cleaned.slice(1) : cleaned;
  if (normalized.startsWith("7") || normalized.startsWith("1")) normalized = "254" + normalized;
  if (!normalized.startsWith("254")) normalized = "254" + normalized;
  return /^254[71]\d{8}$/.test(normalized) ? normalized : null;
}

export interface StkStatusItem {
  Name: string;
  Value: string;
}

export interface StkQueryResult {
  ResultCode: number;
  ResultDesc?: string;
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResponseCode?: string;
  ResponseMessage?: string;
  CallbackMetadata?: { Item?: StkStatusItem[] };
}

export interface StkPushPayload {
  BusinessShortCode: string;
  Password: string;
  Timestamp: string;
  TransactionType: string;
  Amount: number;
  PartyA: string;
  PartyB: string;
  PhoneNumber: string;
  CallBackURL: string;
  AccountReference: string;
  TransactionDesc: string;
}

export interface StkPushResponse {
  ok: boolean;
  status: number;
  data: {
    CheckoutRequestID?: string;
    CustomerMessage?: string;
    errorMessage?: string;
    errorCode?: string;
    [key: string]: unknown;
  };
}

export async function initiateStkPush(payload: StkPushPayload): Promise<StkPushResponse> {
  const accessToken = await getMpesaAccessToken();
  let response: Response;
  try {
    response = await fetch(`${MPESA_BASE_URL}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new MpesaError("STK push request failed: network error", "network");
  }
  const data = (await response.json().catch(() => ({}))) as StkPushResponse["data"];
  return { ok: response.ok, status: response.status, data };
}

export async function queryStkStatus(checkoutRequestId: string): Promise<StkQueryResult> {
  const accessToken = await getMpesaAccessToken();
  const timestamp = generateNairobiTimestamp();
  const password = generatePassword(timestamp);
  let response: Response;
  try {
    response = await fetch(`${MPESA_BASE_URL}/mpesa/stkpushquery/v1/query`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: MPESA_CONFIG.shortCode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      }),
    });
  } catch {
    throw new MpesaError("M-Pesa STK status query failed: network error", "network");
  }
  if (!response.ok) {
    const safeDetail = await readSafeErrorDetail(response);
    throw new MpesaError(`M-Pesa STK status query failed: ${response.status}${safeDetail ? ` (${safeDetail})` : ""}`, "api", response.status);
  }
  return (await response.json()) as StkQueryResult;
}
