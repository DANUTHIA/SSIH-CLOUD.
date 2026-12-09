import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/app/lib/admin-server";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const result = await requireAdmin(request);
  if ("response" in result) return result.response;

  const { userId } = await context.params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(userId)) {
    return NextResponse.json({ error: "Invalid user ID." }, { status: 400 });
  }
  if (userId === result.principal.userId) {
    return NextResponse.json({ error: "Administrators cannot wipe their own content." }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON request body." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Invalid content wipe request." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const confirm = body.confirm === true;
  const contentTypes = body.contentTypes as string[] | undefined;

  if (!confirm) {
    return NextResponse.json({ error: "Confirmation required. Set confirm: true to proceed." }, { status: 400 });
  }

  const validContentTypes = ["datasets", "documents", "messages", "access_requests", "data_requests", "all"];
  const typesToWipe = contentTypes && contentTypes.length > 0
    ? contentTypes.filter(t => validContentTypes.includes(t))
    : ["datasets", "documents", "messages", "access_requests", "data_requests"];

  if (typesToWipe.length === 0) {
    return NextResponse.json({ error: "No valid content types specified." }, { status: 400 });
  }

  const wipeResults: Record<string, { success: boolean; count: number; error?: string }> = {};

  try {
    if (typesToWipe.includes("datasets") || typesToWipe.includes("all")) {
      const { data: datasets, error } = await result.supabase
        .from("platform_datasets")
        .select("id, storage_path")
        .eq("owner_id", userId);

      if (error) {
        wipeResults.datasets = { success: false, count: 0, error: error.message };
      } else if (datasets && datasets.length > 0) {
        const storagePaths = datasets.map(d => d.storage_path).filter(Boolean);
        if (storagePaths.length > 0) {
          await result.supabase.storage.from("spatial-uploads").remove(storagePaths);
        }
        const datasetIds = datasets.map(d => d.id);
        await result.supabase.from("dataset_access_requests").delete().in("dataset_id", datasetIds);
        await result.supabase.from("dataset_access_grants").delete().in("dataset_id", datasetIds);
        await result.supabase.from("payments").delete().in("dataset_id", datasetIds);
        await result.supabase.from("platform_datasets").delete().eq("owner_id", userId);
        wipeResults.datasets = { success: true, count: datasets.length };
      } else {
        wipeResults.datasets = { success: true, count: 0 };
      }
    }

    if (typesToWipe.includes("documents") || typesToWipe.includes("all")) {
      const { data: docs, error } = await result.supabase
        .from("documents")
        .select("id")
        .eq("created_by", userId);

      if (error) {
        wipeResults.documents = { success: false, count: 0, error: error.message };
      } else if (docs && docs.length > 0) {
        const docIds = docs.map(d => d.id);
        await result.supabase.from("document_versions").delete().in("document_id", docIds);
        await result.supabase.from("documents").delete().eq("created_by", userId);
        wipeResults.documents = { success: true, count: docs.length };
      } else {
        wipeResults.documents = { success: true, count: 0 };
      }
    }

    if (typesToWipe.includes("messages") || typesToWipe.includes("all")) {
      const { error } = await result.supabase
        .from("messages")
        .delete()
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`);

      if (error) {
        wipeResults.messages = { success: false, count: 0, error: error.message };
      } else {
        wipeResults.messages = { success: true, count: 0 };
      }
    }

    if (typesToWipe.includes("access_requests") || typesToWipe.includes("all")) {
      const { error } = await result.supabase
        .from("dataset_access_requests")
        .delete()
        .eq("requester_id", userId);

      if (error) {
        wipeResults.access_requests = { success: false, count: 0, error: error.message };
      } else {
        wipeResults.access_requests = { success: true, count: 0 };
      }
    }

    if (typesToWipe.includes("data_requests") || typesToWipe.includes("all")) {
      const { error } = await result.supabase
        .from("data_requests")
        .delete()
        .eq("sender_id", userId);

      if (error) {
        wipeResults.data_requests = { success: false, count: 0, error: error.message };
      } else {
        wipeResults.data_requests = { success: true, count: 0 };
      }
    }

    await result.supabase.from("hub_audit_log").insert({
      actor_id: result.principal.userId,
      action: "content_wipe",
      resource_type: "user_content",
      resource_id: userId,
      new_status: JSON.stringify({ contentTypes: typesToWipe, wiped_by: result.principal.userId }),
    });

    return NextResponse.json({ success: true, results: wipeResults, message: "User content has been wiped." });
  } catch (e) {
    console.error("Admin content wipe failed:", e);
    return NextResponse.json({ error: "Content wipe failed.", details: e instanceof Error ? e.message : "Unknown error" }, { status: 503 });
  }
}