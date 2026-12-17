import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { requireVerifiedUser } from "../../../../app/lib/auth-server";
import {
  createMessageProvidersAdminClient,
  getApprovedMessageProviderAuthorizations,
} from "../../../../app/lib/message-providers";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { searchParams } = new URL(req.url);
    const datasetId = searchParams.get("datasetId");
    
    let query = supabase
      .from("message_threads")
      .select(`
        id,
        dataset_id,
        student_id,
        provider_id,
        subject,
        status,
        created_at,
        updated_at,
        messages!inner(id, content, sender_id, created_at, read_at, message_type, linked_dataset_id)
      `)
      .or(`student_id.eq.${user.id},provider_id.eq.${user.id}`)
      .order("updated_at", { ascending: false });
    
    if (datasetId) {
      query = query.eq("dataset_id", datasetId);
    }
    
    const { data, error } = await query;
    
    if (error) throw error;
    
    // Format threads with last message and unread count
    const threads = (data ?? []).map((thread: any) => {
      const messages = thread.messages ?? [];
      const lastMessage = messages[messages.length - 1];
      const unreadCount = messages.filter((m: any) => m.sender_id !== user.id && !m.read_at).length;
      
      return {
        id: thread.id,
        datasetId: thread.dataset_id,
        subject: thread.subject,
        status: thread.status,
        createdAt: thread.created_at,
        updatedAt: thread.updated_at,
        lastMessage: lastMessage ? {
          content: lastMessage.content,
          senderId: lastMessage.sender_id,
          createdAt: lastMessage.created_at,
        } : null,
        unreadCount,
        participant: thread.student_id === user.id 
          ? { id: thread.provider_id, role: "provider" }
          : { id: thread.student_id, role: "student" },
      };
    });
    
    return NextResponse.json({ threads });
    
  } catch (error) {
    console.error("Get threads error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const result = await requireVerifiedUser(req);
  if ("response" in result) return result.response;

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return NextResponse.json({ error: "Expected a JSON request body." }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return NextResponse.json({ error: "Invalid conversation details." }, { status: 400 });
  }

  const body = payload as Record<string, unknown>;
  const providerId = typeof body.providerId === "string" ? body.providerId : "";
  const initialMessage = typeof body.initialMessage === "string" ? body.initialMessage.trim() : "";
  const subject = typeof body.subject === "string" ? body.subject.trim() : "";
  const datasetId = typeof body.datasetId === "string" && body.datasetId ? body.datasetId : null;
  if (!providerId || !initialMessage) {
    return NextResponse.json({ error: "Choose a provider and enter an initial message." }, { status: 400 });
  }
  if (initialMessage.length > 10000 || subject.length > 200) {
    return NextResponse.json({ error: "The subject or initial message is too long." }, { status: 400 });
  }
  if (providerId === result.user.id) {
    return NextResponse.json({ error: "You cannot start a conversation with yourself." }, { status: 400 });
  }

  const admin = createMessageProvidersAdminClient();
  if (!admin) {
    console.error("Message thread service client is not configured.");
    return NextResponse.json({ error: "Messaging is temporarily unavailable." }, { status: 503 });
  }

  try {
    const { data: sender, error: senderError } = await admin
      .from("user_authorizations")
      .select("account_category")
      .eq("user_id", result.user.id)
      .maybeSingle();

    if (senderError) throw senderError;
    if (!sender || !["student", "researcher"].includes(sender.account_category)) {
      return NextResponse.json({
        error: "Only student and researcher accounts can start conversations with providers.",
      }, { status: 403 });
    }

    const providers = await getApprovedMessageProviderAuthorizations(admin, providerId);
    if (providers.length === 0) {
      return NextResponse.json({
        error: "This provider is not eligible. Choose an approved professional or organization that owns a dataset.",
      }, { status: 404 });
    }

    let datasetQuery = admin
      .from("platform_datasets")
      .select("id")
      .eq("owner_id", providerId);
    if (datasetId) datasetQuery = datasetQuery.eq("id", datasetId);
    const { data: providerDataset, error: datasetError } = await datasetQuery.limit(1).maybeSingle();
    if (datasetError) throw datasetError;
    if (!providerDataset) {
      return NextResponse.json({
        error: "This provider is not eligible. Choose an approved professional or organization that owns a dataset.",
      }, { status: 404 });
    }

    const authHeader = req.headers.get("authorization");
    const userSupabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } },
    });

    const { data: thread, error: threadError } = await userSupabase
      .from("message_threads")
      .insert({
        dataset_id: datasetId,
        student_id: result.user.id,
        provider_id: providerId,
        subject: subject || (datasetId ? "Question about dataset" : "Data request"),
        status: "open",
      })
      .select("id")
      .single();

    if (threadError) {
      console.error("Create thread insert failed:", threadError.message);
      return NextResponse.json({ error: "Could not create the conversation." }, { status: 503 });
    }

    const { error: messageError } = await userSupabase
      .from("messages")
      .insert({
        thread_id: thread.id,
        sender_id: result.user.id,
        content: initialMessage,
        message_type: "text",
      });

    if (messageError) {
      console.error("Create thread initial message failed:", messageError.message);
      const { error: rollbackError } = await userSupabase
        .from("message_threads")
        .delete()
        .eq("id", thread.id);
      if (rollbackError) console.error("Create thread rollback failed:", rollbackError.message);
      return NextResponse.json({ error: "The conversation was created, but its initial message could not be sent." }, { status: 503 });
    }

    return NextResponse.json({ success: true, threadId: thread.id });
  } catch (error) {
    console.error("Create thread error:", error);
    return NextResponse.json({ error: "Could not validate or create the conversation." }, { status: 503 });
  }
}