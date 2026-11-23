"use client";

import { supabase } from "./supabase";

export class AdminApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = "AdminApiError";
  }
}

export async function adminApi<T>(path: string, init?: RequestInit): Promise<T> {
  if (!supabase) {
    throw new AdminApiError(503, "Supabase is not configured.");
  }

  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw new AdminApiError(401, error.message);
  if (!session?.access_token) throw new AdminApiError(401, "Sign in to continue.");

  const response = await fetch(path, {
    ...init,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${session.access_token}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
    cache: "no-store",
  });

  const payload = await response.json().catch(() => null) as { error?: string } | null;
  if (!response.ok) {
    throw new AdminApiError(response.status, payload?.error ?? `Admin request failed (${response.status}).`);
  }

  return payload as T;
}
