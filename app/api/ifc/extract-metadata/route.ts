import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

interface IFCMetadata {
  projectName: string | null;
  authoringApplication: string | null;
  schemaVersion: string | null;
  elementCount: number;
  boundingBox: { min: number[]; max: number[] } | null;
  hasGeoreferencing: boolean;
  siteLocation: { lat: number; lon: number; elevation: number } | null;
}

async function extractIFCMetadata(fileBytes: Uint8Array): Promise<IFCMetadata> {
  // This is a placeholder implementation
  // In production, this would use web-ifc or ifcjs to parse the IFC file
  // For now, we'll return a basic structure
  
  try {
    // Try to extract basic info from the file header
    const text = new TextDecoder("utf-8", { fatal: false }).decode(fileBytes.slice(0, 10000));
    
    // Look for IFC header info
    const projectNameMatch = text.match(/FILE_NAME\([^,]*,[^,]*,[^,]*,[^,]*,['"]([^'"]+)['"]/);
    const schemaMatch = text.match(/FILE_SCHEMA\(['"]([^'"]+)['"]\)/);
    
    return {
      projectName: projectNameMatch ? projectNameMatch[1] : "Unknown Project",
      authoringApplication: null, // Would parse from FILE_DESCRIPTION
      schemaVersion: schemaMatch ? schemaMatch[1] : "IFC2X3",
      elementCount: 0, // Would count entities
      boundingBox: null, // Would compute from geometry
      hasGeoreferencing: text.includes("IfcMapConversion") || text.includes("IfcProjectedCRS"),
      siteLocation: null, // Would extract from IfcSite
    };
  } catch {
    return {
      projectName: "Unknown Project",
      authoringApplication: null,
      schemaVersion: "IFC2X3",
      elementCount: 0,
      boundingBox: null,
      hasGeoreferencing: false,
      siteLocation: null,
    };
  }
}

export async function POST(req: NextRequest) {
  try {
    const { datasetId, filePath } = await req.json();
    
    if (!datasetId || !filePath) {
      return NextResponse.json({ error: "Missing required parameters" }, { status: 400 });
    }
    
    const authHeader = req.headers.get("authorization");
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader || "" } }
    });
    
    // Verify dataset exists
    const { data: dataset, error: datasetError } = await supabase
      .from("platform_datasets")
      .select("id, owner_id, format, storage_path")
      .eq("id", datasetId)
      .single();
    
    if (datasetError || !dataset) {
      return NextResponse.json({ error: "Dataset not found" }, { status: 404 });
    }
    
    if (dataset.format !== "IFC") {
      return NextResponse.json({ error: "Dataset is not an IFC file" }, { status: 400 });
    }
    
    // Authorize: owner or platform admin
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    const { data: userAuth } = await supabase
      .from("user_authorizations")
      .select("is_platform_admin")
      .eq("user_id", user.id)
      .single();
    
    const isAdmin = userAuth?.is_platform_admin === true;
    
    if (dataset.owner_id !== user.id && !isAdmin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    
    // Download the IFC file
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("spatial-uploads")
      .download(filePath);
    
    if (downloadError || !fileData) {
      return NextResponse.json({ error: "Failed to download file" }, { status: 500 });
    }
    
    const arrayBuffer = await fileData.arrayBuffer();
    const fileBytes = new Uint8Array(arrayBuffer);
    
    // Extract metadata
    const metadata = await extractIFCMetadata(fileBytes);
    
    // Update dataset with IFC metadata
    const { error: updateError } = await supabase
      .from("platform_datasets")
      .update({
        ifc_metadata: metadata,
        georeferenced: metadata.hasGeoreferencing,
        extent: metadata.boundingBox ? {
          type: "Polygon",
          coordinates: [[
            [metadata.boundingBox.min[0], metadata.boundingBox.min[1]],
            [metadata.boundingBox.max[0], metadata.boundingBox.min[1]],
            [metadata.boundingBox.max[0], metadata.boundingBox.max[1]],
            [metadata.boundingBox.min[0], metadata.boundingBox.max[1]],
            [metadata.boundingBox.min[0], metadata.boundingBox.min[1]],
          ]]
        } : null,
      })
      .eq("id", datasetId);
    
    if (updateError) {
      console.error("Failed to update IFC metadata:", updateError);
      return NextResponse.json({ error: "Failed to save metadata" }, { status: 500 });
    }
    
    return NextResponse.json({ success: true, metadata });
  } catch (error) {
    console.error("IFC metadata extraction error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}