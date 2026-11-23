import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "../../../../app/lib/admin-server";

export async function GET(request: NextRequest) {
  const result = await requireAdmin(request, "approvals");
  if ("response" in result) return result.response;

  return NextResponse.json({
    userId: result.principal.userId,
    email: result.principal.email,
    role: result.principal.role,
    capabilities: result.principal.role === "admin"
      ? ["users:manage", "approvals:review", "analytics:read", "monitoring:read"]
      : ["approvals:review"],
  });
}
