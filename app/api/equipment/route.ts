import { getEquipmentWithAvailability } from "@/lib/equipment";
import { getSettings } from "@/lib/settings";

/**
 * Read-only API endpoint (collection): returns all non-retired equipment
 * with live availability counts, for external integrations like a lobby kiosk.
 */
export async function GET() {
  const settings = await getSettings();
  if (!settings.apiEnabled) {
    return Response.json(
      { error: "The equipment API is currently disabled by the Equipment Coordinator." },
      { status: 503 },
    );
  }

  const items = await getEquipmentWithAvailability();
  return Response.json({
    generatedAt: new Date().toISOString(),
    count: items.length,
    equipment: items,
  });
}
