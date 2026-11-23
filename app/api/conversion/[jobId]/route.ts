import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await params;
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { data: job, error } = await supabase
      .from("conversion_jobs")
      .select("*")
      .eq("id", jobId)
      .single();
    
    if (error || !job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    
    // Verify user owns the job or is dataset owner
    if (job.requested_by !== user.id) {
      const { data: dataset } = await supabase
        .from("platform_datasets")
        .select("owner_id")
        .eq("id", job.dataset_id)
        .single();
      
      if (!dataset || dataset.owner_id !== user.id) {
        return NextResponse.json({ error: "Not authorized" }, { status: 403 });
      }
    }
    
    return NextResponse.json({ job });
    
  } catch (error) {
    console.error("Get conversion job error:", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Internal server error" }, { status: 500 });
  }
}