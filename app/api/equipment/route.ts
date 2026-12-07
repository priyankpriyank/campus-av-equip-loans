import { NextResponse } from "next/server";
import { getEquipmentWithAvailability } from "@/lib/equipment";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

/**
 * Read-only API endpoint (collection): returns all non-retired equipment
 * with live availability counts, for external integrations like a lobby kiosk.
 */
export async function GET() {
  const settings = getSettings();
  if (!settings.apiEnabled) {
    return NextResponse.json(
      { error: "The equipment API is currently disabled by the Equipment Coordinator." },
      { status: 503 },
    );
  }

  const items = getEquipmentWithAvailability();
  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    count: items.length,
    equipment: items,
  });
}
