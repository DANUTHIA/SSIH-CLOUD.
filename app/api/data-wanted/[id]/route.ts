import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data, error } = await supabase
      .from("data_wanted_posts")
      .select(`
        *,
        theme:dataset_categories!theme_id(id, name),
        sub_theme:dataset_categories!sub_theme_id(id, name),
        answered_dataset:platform_datasets!answered_dataset_id(id, title, format, year)
      `)
      .eq("id", id)
      .single();
    
    if (error || !data) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    
    // Get responses
    const { data: responses } = await supabase
      .from("data_wanted_responses")
      .select(`
        *,
        responder:user_authorizations!responder_id(user_id, user_metadata->full_name),
        linked_dataset:platform_datasets!linked_dataset_id(id, title, format)
      `)
      .eq("post_id", id)
      .order("created_at", { ascending: true });
    
    return NextResponse.json({ post: data, responses: responses ?? [] });
    
  } catch (error) {
    console.error("Get Data Wanted post error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { status, description, purpose, answeredDatasetId } = await req.json();
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Get post and verify ownership
    const { data: post } = await supabase
      .from("data_wanted_posts")
      .select("user_id, status")
      .eq("id", id)
      .single();
    
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    
    // Only post owner or admin can update
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("role")
      .eq("user_id", user.id)
      .single();
    
    const isAdmin = userAuth?.role === "admin" || userAuth?.role === "administrator" || userAuth?.role === "super_admin";
    
    if (post.user_id !== user.id && !isAdmin) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    
    const updates: any = { updated_at: new Date().toISOString() };
    if (status) {
      updates.status = status;
      if (status === "answered") {
        updates.answered_at = new Date().toISOString();
        updates.answered_by = user.id;
      }
    }
    if (description) updates.description = description;
    if (purpose) updates.purpose = purpose;
    if (answeredDatasetId) updates.answered_dataset_id = answeredDatasetId;
    
    const { data, error } = await supabase
      .from("data_wanted_posts")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();
    
    if (error) throw error;
    
    // If answered, create notification for responders
    if (status === "answered") {
      const { data: responses } = await supabase
        .from("data_wanted_responses")
        .select("responder_id")
        .eq("post_id", id);
      
      if (responses) {
        await supabase
          .from("notifications")
          .insert(
            responses.map(r => ({
              user_id: r.responder_id,
              type: "search_alert",
              title: "Data Wanted post answered",
              body: `A Data Wanted post you responded to has been marked as answered.`,
              data: { post_id: id, answered_dataset_id: answeredDatasetId }
            }))
          );
      }
    }
    
    return NextResponse.json({ success: true, post: data });
    
  } catch (error) {
    console.error("Update Data Wanted post error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Get post and verify ownership
    const { data: post } = await supabase
      .from("data_wanted_posts")
      .select("user_id")
      .eq("id", id)
      .single();
    
    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("role")
      .eq("user_id", user.id)
      .single();
    
    const isAdmin = userAuth?.role === "admin" || userAuth?.role === "administrator" || userAuth?.role === "super_admin";
    
    if (post.user_id !== user.id && !isAdmin) {
      return NextResponse.json({ error: "Not authorized" }, { status: 403 });
    }
    
    const { error } = await supabase
      .from("data_wanted_posts")
      .delete()
      .eq("id", id);
    
    if (error) throw error;
    
    return NextResponse.json({ success: true, message: "Post deleted" });
    
  } catch (error) {
    console.error("Delete Data Wanted post error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}