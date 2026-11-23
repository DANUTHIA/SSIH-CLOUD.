import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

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
  try {
    const { datasetId, providerId, subject, initialMessage } = await req.json();
    
    if (!providerId || !initialMessage) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Check if user is student/researcher
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("account_category")
      .eq("user_id", user.id)
      .single();
    
    if (!userAuth || !["student", "researcher"].includes(userAuth.account_category)) {
      return NextResponse.json({ error: "Only students and researchers can start conversations" }, { status: 403 });
    }
    
    // Check if provider exists
    const { data: provider } = await supabase
      .from("user_authorizations")
      .select("user_id")
      .eq("user_id", providerId)
      .single();
    
    if (!provider) {
      return NextResponse.json({ error: "Provider not found" }, { status: 404 });
    }
    
    // Create thread
    const { data: thread, error: threadError } = await supabase
      .from("message_threads")
      .insert({
        dataset_id: datasetId || null,
        student_id: user.id,
        provider_id: providerId,
        subject: subject || (datasetId ? "Question about dataset" : "Data request"),
        status: "open",
      })
      .select("id")
      .single();
    
    if (threadError) throw threadError;
    
    // Send initial message
    await supabase
      .from("messages")
      .insert({
        thread_id: thread.id,
        sender_id: user.id,
        content: initialMessage,
        message_type: "text",
      });
    
    return NextResponse.json({ success: true, threadId: thread.id });
    
  } catch (error) {
    console.error("Create thread error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}