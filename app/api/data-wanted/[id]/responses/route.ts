import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { responseType, linkedDatasetId, message } = await req.json();
    
    if (!responseType) {
      return NextResponse.json({ error: "Missing response type" }, { status: 400 });
    }
    
    if (responseType === "link_existing" && !linkedDatasetId) {
      return NextResponse.json({ error: "Linked dataset ID required for link_existing" }, { status: 400 });
    }
    
    if (responseType === "can_provide" && !message) {
      return NextResponse.json({ error: "Message required for can_provide response" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Verify post exists and is open
    const { data: post } = await supabase
      .from("data_wanted_posts")
      .select("id, status, user_id")
      .eq("id", id)
      .single();
    
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    
    if (post.status !== "open") {
      return NextResponse.json({ error: "Post is not open for responses" }, { status: 400 });
    }
    
    // Prevent self-response
    if (post.user_id === user.id) {
      return NextResponse.json({ error: "Cannot respond to your own post" }, { status: 400 });
    }
    
    // Validate linked dataset if provided
    if (linkedDatasetId) {
      const { data: dataset } = await supabase
        .from("platform_datasets")
        .select("id")
        .eq("id", linkedDatasetId)
        .single();
      
      if (!dataset) {
        return NextResponse.json({ error: "Linked dataset not found" }, { status: 404 });
      }
    }
    
    // Create response
    const { data, error } = await supabase
      .from("data_wanted_responses")
      .insert({
        post_id: id,
        responder_id: user.id,
        response_type: responseType,
        linked_dataset_id: linkedDatasetId || null,
        message: message || null,
      })
      .select("*")
      .single();
    
    if (error) throw error;
    
    // If linking existing dataset and post owner accepts, mark post as answered
    if (responseType === "link_existing") {
      await supabase
        .from("data_wanted_posts")
        .update({
          status: "answered",
          answered_dataset_id: linkedDatasetId,
          answered_at: new Date().toISOString(),
          answered_by: user.id,
        })
        .eq("id", id);
      
      // Notify post owner
      await supabase
        .from("notifications")
        .insert({
          user_id: post.user_id,
          type: "search_alert",
          title: "Your Data Wanted post has been answered",
          body: `Someone has provided a dataset that answers your request.`,
          data: { post_id: id, answered_dataset_id: linkedDatasetId },
        });
    }
    
    // Notify post owner of new response
    await supabase
      .from("notifications")
      .insert({
        user_id: post.user_id,
        type: "search_alert",
        title: "New response to your Data Wanted post",
        body: `Someone has responded to your data request.`,
        data: { post_id: id, response_type: responseType },
      });
    
    return NextResponse.json({ success: true, response: data });
    
  } catch (error) {
    console.error("Create Data Wanted response error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}