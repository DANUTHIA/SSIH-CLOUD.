
const MPESA_CONFIG = {
  consumerKey: process.env.MPESA_CONSUMER_KEY!,
  consumerSecret: process.env.MPESA_CONSUMER_SECRET!,
  shortCode: process.env.MPESA_SHORT_CODE!,
  passKey: process.env.MPESA_PASS_KEY!,
};

export const MPESA_BASE_URL =
  process.env.MPESA_ENVIRONMENT === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";

export function getMpesaAccessToken(): Promise<string> {
  return (async () => {
    const auth = Buffer.from(
      `${MPESA_CONFIG.consumerKey}:${MPESA_CONFIG.consumerSecret}`,
    ).toString("base64");
    const response = await fetch(`${MPESA_BASE_URL}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    if (!response.ok) throw new Error(`M-Pesa access token failed: ${response.status}`);
    const data = (await response.json()) as { access_token: string };
    return data.access_token;
  })();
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

export async function queryStkStatus(checkoutRequestId: string): Promise<StkQueryResult> {
  const accessToken = await getMpesaAccessToken();
  const timestamp = generateNairobiTimestamp();
  const password = generatePassword(timestamp);
  const response = await fetch(`${MPESA_BASE_URL}/mpesa/stkpushquery/v1/query`, {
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
  if (!response.ok) throw new Error(`M-Pesa STK status query failed: ${response.status}`);
  return (await response.json()) as StkQueryResult;
}
