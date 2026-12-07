import { NextRequest, NextResponse } from "next/server";
import { searchEquipment } from "@/lib/equipment";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/**
 * Read-only API endpoint (search / filter):
 *   GET /api/equipment/search?q=projector&category=Audio&status=active&available=true
 */
export async function GET(request: NextRequest) {
  const settings = getSettings();
  if (!settings.apiEnabled) {
    return NextResponse.json(
      { error: "The equipment API is currently disabled by the Equipment Coordinator." },
      { status: 503 },
    );
  }

  const { searchParams } = request.nextUrl;
  const q = searchParams.get("q") ?? undefined;
  const category = searchParams.get("category") ?? undefined;
  const status = searchParams.get("status") ?? undefined;
  const availableOnly = searchParams.get("available") === "true" || searchParams.get("available") === "1";

  const items = searchEquipment({ q, category, status, availableOnly });
  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    filters: {
      q: q ?? null,
      category: category ?? null,
      status: status ?? null,
      availableOnly,
    },
    count: items.length,
    equipment: items,
  });
}
