import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const { threadId } = await params;
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Verify user is participant
    const { data: thread } = await supabase
      .from("message_threads")
      .select("id, student_id, provider_id, dataset_id, subject, status")
      .eq("id", threadId)
      .single();
    
    if (!thread || (thread.student_id !== user.id && thread.provider_id !== user.id)) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    
    // Get messages
    const { data: messages, error } = await supabase
      .from("messages")
      .select("id, thread_id, sender_id, content, message_type, linked_dataset_id, created_at, read_at")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: true });
    
    if (error) throw error;
    
    // Mark messages as read
    await supabase
      .from("messages")
      .update({ read_at: new Date().toISOString() })
      .eq("thread_id", threadId)
      .neq("sender_id", user.id)
      .is("read_at", null);
    
    return NextResponse.json({ 
      thread: {
        id: thread.id,
        datasetId: thread.dataset_id,
        subject: thread.subject,
        status: thread.status,
        isStudent: thread.student_id === user.id,
      },
      messages: messages ?? [],
    });
    
  } catch (error) {
    console.error("Get messages error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ threadId: string }> }
) {
  try {
    const { threadId } = await params;
    const { content, messageType, linkedDatasetId } = await req.json();
    
    if (!content?.trim()) {
      return NextResponse.json({ error: "Message content required" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Verify user is participant
    const { data: thread } = await supabase
      .from("message_threads")
      .select("id, student_id, provider_id")
      .eq("id", threadId)
      .single();
    
    if (!thread || (thread.student_id !== user.id && thread.provider_id !== user.id)) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    
    // Send message
    const { data: message, error } = await supabase
      .from("messages")
      .insert({
        thread_id: threadId,
        sender_id: user.id,
        content: content.trim(),
        message_type: messageType || "text",
        linked_dataset_id: linkedDatasetId || null,
      })
      .select("id, thread_id, sender_id, content, message_type, linked_dataset_id, created_at, read_at")
      .single();
    
    if (error) throw error;
    
    // Update thread updated_at
    await supabase
      .from("message_threads")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", threadId);
    
    return NextResponse.json({ success: true, message });
    
  } catch (error) {
    console.error("Send message error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}